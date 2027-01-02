import assert from "node:assert/strict";
import { MemorySaver } from "@langchain/langgraph";
import { AIMessage, HumanMessage, ToolMessage } from "@langchain/core/messages";
import type { BaseMessage } from "@langchain/core/messages";
import { DynamicStructuredTool } from "@langchain/core/tools";
import type { MongoDBSaver } from "@langchain/langgraph-checkpoint-mongodb";
import { z } from "zod";
import {
  AgentGraphManager,
  createAgentGraphManager,
  filterToolsForAgent,
  normalizeToolName,
} from "../src/utils/agentGraphManager.js";
import { initializeAgentGraph } from "../src/utils/agentgraph.js";
import { AgentChatController } from "../src/controllers/chat.controller.js";
import { updateAgent, deleteAgent } from "../src/controllers/agent.controller.js";
import Agent from "../src/models/agent.model.js";

function createDeferred<T>() {
  let resolve!: (value: T | PromiseLike<T>) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function createMockRes() {
  const res = {
    statusCode: 200,
    body: undefined as unknown,
    status(code: number) {
      this.statusCode = code;
      return this;
    },
    json(payload: unknown) {
      this.body = payload;
      return this;
    },
  };
  return res;
}

function makeFakeLLM(options: {
  name: string;
  onBind?: (tools: string[]) => void;
  respond?: (messages: BaseMessage[], boundTools: string[]) => AIMessage;
}) {
  let boundTools: string[] = [];
  return {
    bindTools(tools: { name: string }[]) {
      boundTools = tools.map((t) => t.name);
      options.onBind?.(boundTools);
      return {
        async invoke(messages: BaseMessage[]) {
          if (options.respond) {
            return options.respond(messages, boundTools);
          }
          const sys = messages[0]?.content?.toString() ?? "";
          return new AIMessage(`[${options.name}] tools=${boundTools.join(",")} sysLen=${sys.length}`);
        },
      };
    },
    async invoke(messages: BaseMessage[]) {
      if (options.respond) {
        return options.respond(messages, boundTools);
      }
      const sys = messages[0]?.content?.toString() ?? "";
      return new AIMessage(`[${options.name}] tools=none sysLen=${sys.length}`);
    },
  };
}

const USER_A = "507f1f77bcf86cd799439011";
const USER_B = "507f1f77bcf86cd799439022";
const AGENT_A_ID = "507f1f77bcf86cd7994390a1";
const AGENT_B_ID = "507f1f77bcf86cd7994390b2";

const webSearchTool = new DynamicStructuredTool({
  name: "web_search",
  description: "Search the web",
  schema: z.object({ query: z.string() }),
  func: async ({ query }) => `SEARCH_RESULT:${query}`,
});

const calendarTool = new DynamicStructuredTool({
  name: "create_calendar_event",
  description: "Create a calendar event",
  schema: z.object({ title: z.string() }),
  func: async ({ title }) => `EVENT_CREATED:${title}`,
});

async function runTests() {
  // 1. Tool normalization & filtering
  assert.equal(normalizeToolName("web-search"), "web_search");
  assert.equal(normalizeToolName(" Web_Search "), "web_search");

  const filtered = filterToolsForAgent(
    [webSearchTool, calendarTool],
    ["web-search", "calculator"],
    AGENT_A_ID
  );
  assert.deepEqual(
    filtered.map((t) => t.name),
    ["web_search"]
  );
  console.log("PASS 1: Tool normalization and missing-tool filtering");

  // 2. Two agents with different instructions and tools + tool loopback has no duplicate HumanMessage
  const checkpointer = new MemorySaver() as unknown as MongoDBSaver;
  const boundToolsByAgent = new Map<string, string[]>();
  const systemPromptsSeen: string[] = [];
  let agentAHumanCountsOnLoop: number[] = [];

  const managerTwoAgents = createAgentGraphManager({
    checkpointer,
    getTools: async () => [webSearchTool, calendarTool],
    buildGraph: (opts) => {
      const isResearch = opts.instructions.includes("RESEARCHER");
      const label = isResearch ? "RESEARCHER" : "WRITER";
      const llm = makeFakeLLM({
        name: label,
        onBind: (tools) => boundToolsByAgent.set(label, tools),
        respond: (messages, boundTools) => {
          systemPromptsSeen.push(messages[0]?.content?.toString() ?? "");
          const hasToolResult = messages.some((m) => ToolMessage.isInstance(m));
          const humanMessages = messages.filter((m) => HumanMessage.isInstance(m));
          if (isResearch && !hasToolResult) {
            return new AIMessage({
              content: "",
              tool_calls: [
                {
                  id: "call_1",
                  name: "web_search",
                  args: { query: "langgraph" },
                },
              ],
            });
          }
          if (isResearch && hasToolResult) {
            agentAHumanCountsOnLoop.push(humanMessages.length);
          }
          const lastTool = messages.filter((m) => ToolMessage.isInstance(m)).at(-1);
          return new AIMessage(
            `${label} | tools=[${boundTools.join(",")}] | humanCount=${humanMessages.length} | tool=${lastTool?.content ?? "none"}`
          );
        },
      });

      return initializeAgentGraph({
        ...opts,
        llm,
      });
    },
  });

  const agentA = {
    _id: AGENT_A_ID,
    userid: USER_A,
    instructions: "You are RESEARCHER.",
    knowledgebase: "KB_ALPHA",
    tools: ["web-search", "calculator"],
    configVersion: 1,
    updatedAt: new Date("2027-01-01T00:00:00.000Z"),
  };

  const agentB = {
    _id: AGENT_B_ID,
    userid: USER_A,
    instructions: "You are WRITER.",
    knowledgebase: "KB_BETA",
    tools: [],
    configVersion: 1,
    updatedAt: new Date("2027-01-01T00:00:00.000Z"),
  };

  const graphA = await managerTwoAgents.getOrCreateGraph(agentA);
  const graphB = await managerTwoAgents.getOrCreateGraph(agentB);

  assert.notEqual(graphA, graphB);
  assert.deepEqual(boundToolsByAgent.get("RESEARCHER"), ["web_search"]);
  assert.equal(boundToolsByAgent.has("WRITER"), false, "Zero-tool agent must skip bindTools");

  const resA = await graphA.invoke(
    { userMessage: "Find info about LangGraph" },
    { configurable: { thread_id: `${USER_A}:${AGENT_A_ID}:t1` } }
  );
  assert.match(String(resA.messages.at(-1)?.content), /RESEARCHER/);
  assert.match(String(resA.messages.at(-1)?.content), /SEARCH_RESULT:langgraph/);
  assert.deepEqual(agentAHumanCountsOnLoop, [1], "Tool loopback must not duplicate HumanMessage");
  assert.ok(systemPromptsSeen.some((s) => s.includes("KB_ALPHA") && s.includes("RESEARCHER")));

  const resB = await graphB.invoke(
    { userMessage: "Draft a bio" },
    { configurable: { thread_id: `${USER_A}:${AGENT_B_ID}:t1` } }
  );
  assert.match(String(resB.messages.at(-1)?.content), /WRITER/);
  assert.match(String(resB.messages.at(-1)?.content), /tools=\[\]/);
  assert.ok(systemPromptsSeen.some((s) => s.includes("KB_BETA") && s.includes("WRITER")));
  console.log("PASS 2: Two agents with distinct instructions/tools and clean tool loopback");

  // 3. Multiple conversations using the same compiled graph
  const graphAAgain = await managerTwoAgents.getOrCreateGraph(agentA);
  assert.equal(graphA, graphAAgain, "Same compiled graph must be reused");

  await graphB.invoke(
    { userMessage: "Remember SECRET_CONV_1" },
    { configurable: { thread_id: `${USER_A}:${AGENT_B_ID}:conv-1` } }
  );
  const conv1Turn2 = await graphB.invoke(
    { userMessage: "Second message in conv-1" },
    { configurable: { thread_id: `${USER_A}:${AGENT_B_ID}:conv-1` } }
  );
  const conv2Turn1 = await graphB.invoke(
    { userMessage: "Hello from conv-2" },
    { configurable: { thread_id: `${USER_A}:${AGENT_B_ID}:conv-2` } }
  );
  assert.match(String(conv1Turn2.messages.at(-1)?.content), /humanCount=2/);
  assert.match(String(conv2Turn1.messages.at(-1)?.content), /humanCount=1/);
  console.log("PASS 3: Multiple isolated conversations on the same compiled graph");

  // 4. Simultaneous requests for a newly initialized agent (Promise caching) + error eviction
  const slowTools = createDeferred<DynamicStructuredTool[]>();
  let toolFetchCount = 0;
  let buildCount = 0;
  let shouldFailOnce = false;

  const raceManager = new AgentGraphManager({
    checkpointer,
    getTools: async () => {
      toolFetchCount += 1;
      if (shouldFailOnce) {
        shouldFailOnce = false;
        throw new Error("MCP connection failed");
      }
      if (toolFetchCount === 1) {
        return slowTools.promise;
      }
      return [webSearchTool];
    },
    buildGraph: (opts) => {
      buildCount += 1;
      return initializeAgentGraph({
        ...opts,
        llm: makeFakeLLM({ name: `build_${buildCount}` }),
      });
    },
  });

  const concurrentPromises = Array.from({ length: 5 }, () =>
    raceManager.getOrCreateGraph(agentA)
  );
  await new Promise((r) => setTimeout(r, 15));
  assert.equal(toolFetchCount, 1, "Concurrent calls must trigger only one tool fetch");
  slowTools.resolve([webSearchTool]);

  const resolvedGraphs = await Promise.all(concurrentPromises);
  assert.equal(buildCount, 1, "Concurrent calls must compile graph only once");
  for (const g of resolvedGraphs) {
    assert.equal(g, resolvedGraphs[0], "All concurrent callers must share the same graph");
  }

  // Test rejection eviction and recovery
  const failAgent = { ...agentA, _id: "507f1f77bcf86cd7994390f9" };
  shouldFailOnce = true;
  await assert.rejects(() => raceManager.getOrCreateGraph(failAgent), /MCP connection failed/);
  assert.equal(raceManager.has(failAgent._id, USER_A), false, "Rejected promise must be evicted");
  const recovered = await raceManager.getOrCreateGraph(failAgent);
  assert.ok(recovered, "Retry after failure must succeed");
  assert.equal(raceManager.has(failAgent._id, USER_A), true);
  console.log("PASS 4: Single-flight Promise caching and failed-init eviction");

  // 5. Updating instructions/tools & stale-graph race protection
  const outOfBandUpdated = {
    ...agentA,
    instructions: "You are UPDATED RESEARCHER.",
    tools: ["web_search", "create_calendar_event"],
    configVersion: 2,
    updatedAt: new Date("2027-01-02T00:00:00.000Z"),
  };
  const graphV1 = await managerTwoAgents.getOrCreateGraph(agentA);
  const graphV2 = await managerTwoAgents.getOrCreateGraph(outOfBandUpdated);
  assert.notEqual(graphV1, graphV2, "Version/config change must rebuild graph without manual invalidate");

  // Stale in-flight v1 resolving AFTER v2 must NOT overwrite v2
  const v1Build = createDeferred<ReturnType<typeof initializeAgentGraph>>();
  const v2Build = createDeferred<ReturnType<typeof initializeAgentGraph>>();
  const staleManager = new AgentGraphManager({
    checkpointer,
    getTools: async () => [webSearchTool],
    buildGraph: (opts) => {
      if (opts.instructions === "v1") return v1Build.promise;
      if (opts.instructions === "v2") return v2Build.promise;
      return initializeAgentGraph({ ...opts, llm: makeFakeLLM({ name: "fallback" }) });
    },
  });

  const baseAgent = {
    _id: "507f1f77bcf86cd7994390c3",
    userid: USER_A,
    instructions: "v1",
    tools: ["web_search"],
    configVersion: 1,
  };
  const v2Agent = {
    ...baseAgent,
    instructions: "v2",
    configVersion: 2,
  };

  const pV1 = staleManager.getOrCreateGraph(baseAgent);
  const pV2 = staleManager.getOrCreateGraph(v2Agent);
  const gV2 = initializeAgentGraph({
    checkpointer,
    tools: [webSearchTool],
    instructions: "v2",
    llm: makeFakeLLM({ name: "v2" }),
  });
  const gV1 = initializeAgentGraph({
    checkpointer,
    tools: [webSearchTool],
    instructions: "v1",
    llm: makeFakeLLM({ name: "v1" }),
  });
  v2Build.resolve(gV2);
  await pV2;
  v1Build.resolve(gV1);
  await pV1;
  assert.equal(await staleManager.getOrCreateGraph(v2Agent), gV2, "Late v1 resolve must not overwrite v2");

  // Stale in-flight v1 rejecting AFTER v2 must NOT delete v2
  const v1Fail = createDeferred<ReturnType<typeof initializeAgentGraph>>();
  const rejectRaceManager = new AgentGraphManager({
    checkpointer,
    getTools: async () => [webSearchTool],
    buildGraph: (opts) => {
      if (opts.instructions === "v1") return v1Fail.promise;
      return gV2;
    },
  });
  const pFailV1 = rejectRaceManager.getOrCreateGraph(baseAgent);
  const pGoodV2 = rejectRaceManager.getOrCreateGraph(v2Agent);
  await pGoodV2;
  v1Fail.reject(new Error("stale v1 failed"));
  await assert.rejects(() => pFailV1, /stale v1 failed/);
  assert.equal(rejectRaceManager.has(v2Agent._id, USER_A), true, "Late v1 reject must not evict v2");
  console.log("PASS 5: Config versioning and concurrent stale-init race protection");

  // 6. Cross-user isolation, inactive check, updateAgent/deleteAgent invalidation, interrupt handling
  const sameAgentDifferentUser = await managerTwoAgents.getOrCreateGraph({
    ...agentA,
    userid: USER_B,
  });
  assert.notEqual(graphA, sameAgentDifferentUser, "Different users must not share cache entries");

  // Mock Agent model queries to test controller authorization and invalidation
  const originalFindOne = Agent.findOne;
  const originalFindOneAndUpdate = Agent.findOneAndUpdate;
  const originalFindOneAndDelete = Agent.findOneAndDelete;

  try {
    const dbRecord = {
      ...agentA,
      isActive: true,
      configVersion: 1,
    };

    (Agent as unknown as { findOne: unknown }).findOne = async (query: {
      _id: { toString(): string };
      userid: { toString(): string };
    }) => {
      if (
        query._id.toString() === dbRecord._id &&
        query.userid.toString() === dbRecord.userid
      ) {
        return dbRecord;
      }
      return null;
    };

    const app = {
      locals: {
        agentGraphManager: managerTwoAgents,
      },
    };

    // User B trying to access User A's agent -> 404
    const resCrossUser = createMockRes();
    await AgentChatController(
      {
        app,
        user: { _id: USER_B, name: "B", email: "b@test.com", image: "" },
        body: { message: "hello", agentid: AGENT_A_ID },
      } as never,
      resCrossUser as never,
      (() => {}) as never
    );
    assert.equal(resCrossUser.statusCode, 404);

    // Invalid agent ID -> 400
    const resBadId = createMockRes();
    await AgentChatController(
      {
        app,
        user: { _id: USER_A, name: "A", email: "a@test.com", image: "" },
        body: { message: "hello", agentid: "not-an-object-id" },
      } as never,
      resBadId as never,
      (() => {}) as never
    );
    assert.equal(resBadId.statusCode, 400);

    // Hijacked threadId belonging to another user -> 400
    const resBadThread = createMockRes();
    await AgentChatController(
      {
        app,
        user: { _id: USER_A, name: "A", email: "a@test.com", image: "" },
        body: {
          message: "hello",
          agentid: AGENT_A_ID,
          threadId: `${USER_B}:${AGENT_A_ID}:stolen`,
        },
      } as never,
      resBadThread as never,
      (() => {}) as never
    );
    assert.equal(resBadThread.statusCode, 400);

    // Inactive agent -> 403
    dbRecord.isActive = false;
    const resInactive = createMockRes();
    await AgentChatController(
      {
        app,
        user: { _id: USER_A, name: "A", email: "a@test.com", image: "" },
        body: { message: "hello", agentid: AGENT_A_ID },
      } as never,
      resInactive as never,
      (() => {}) as never
    );
    assert.equal(resInactive.statusCode, 403);

    // Active agent chat succeeds and returns unique scoped threadId
    dbRecord.isActive = true;
    const resOk1 = createMockRes();
    await AgentChatController(
      {
        app,
        user: { _id: USER_A, name: "A", email: "a@test.com", image: "" },
        body: { message: "hello 1", agentid: AGENT_A_ID },
      } as never,
      resOk1 as never,
      (() => {}) as never
    );
    const resOk2 = createMockRes();
    await AgentChatController(
      {
        app,
        user: { _id: USER_A, name: "A", email: "a@test.com", image: "" },
        body: { message: "hello 2", agentid: AGENT_A_ID },
      } as never,
      resOk2 as never,
      (() => {}) as never
    );
    assert.equal(resOk1.statusCode, 200);
    assert.equal(resOk2.statusCode, 200);
    const body1 = resOk1.body as { threadId: string; messages: string };
    const body2 = resOk2.body as { threadId: string; messages: string };
    assert.notEqual(body1.threadId, body2.threadId, "Each new chat must get a unique threadId");
    assert.ok(body1.threadId.startsWith(`${USER_A}:${AGENT_A_ID}:`));

    // updateAgent bumps configVersion and invalidates cache
    let sawInc = false;
    (Agent as unknown as { findOneAndUpdate: unknown }).findOneAndUpdate = async (
      _query: unknown,
      update: { $set: Record<string, unknown>; $inc: { configVersion: number } }
    ) => {
      sawInc = update.$inc?.configVersion === 1;
      dbRecord.instructions = String(update.$set.instructions ?? dbRecord.instructions);
      dbRecord.configVersion += 1;
      return dbRecord;
    };

    assert.equal(managerTwoAgents.has(AGENT_A_ID, USER_A), true);
    const resUpdate = createMockRes();
    await updateAgent(
      {
        app,
        params: { id: AGENT_A_ID },
        user: { _id: USER_A, name: "A", email: "a@test.com", image: "" },
        body: { instructions: "New instructions after PATCH" },
      } as never,
      resUpdate as never,
      (() => {}) as never
    );
    assert.equal(resUpdate.statusCode, 200);
    assert.equal(sawInc, true, "updateAgent must atomically increment configVersion");
    assert.equal(managerTwoAgents.has(AGENT_A_ID, USER_A), false, "updateAgent must invalidate cache");

    // Re-populate then deleteAgent invalidates cache
    await managerTwoAgents.getOrCreateGraph(dbRecord);
    assert.equal(managerTwoAgents.has(AGENT_A_ID, USER_A), true);
    (Agent as unknown as { findOneAndDelete: unknown }).findOneAndDelete = async () => dbRecord;
    const resDelete = createMockRes();
    await deleteAgent(
      {
        app,
        params: { id: AGENT_A_ID },
        user: { _id: USER_A, name: "A", email: "a@test.com", image: "" },
      } as never,
      resDelete as never,
      (() => {}) as never
    );
    assert.equal(resDelete.statusCode, 200);
    assert.equal(managerTwoAgents.has(AGENT_A_ID, USER_A), false, "deleteAgent must invalidate cache");

    // Approval interrupt tool returns structured requiresApproval response
    const interruptManager = createAgentGraphManager({
      checkpointer,
      getTools: async () => [calendarTool],
      buildGraph: (opts) =>
        initializeAgentGraph({
          ...opts,
          llm: makeFakeLLM({
            name: "CAL",
            respond: () =>
              new AIMessage({
                content: "",
                tool_calls: [
                  {
                    id: "cal_1",
                    name: "create_calendar_event",
                    args: { title: "Standup" },
                  },
                ],
              }),
          }),
        }),
    });
    dbRecord.tools = ["create_calendar_event"];
    const resInterrupt = createMockRes();
    await AgentChatController(
      {
        app: { locals: { agentGraphManager: interruptManager } },
        user: { _id: USER_A, name: "A", email: "a@test.com", image: "" },
        body: { message: "Book standup", agentid: AGENT_A_ID },
      } as never,
      resInterrupt as never,
      (() => {}) as never
    );
    assert.equal(resInterrupt.statusCode, 200);
    const interruptBody = resInterrupt.body as { requiresApproval?: boolean; interrupts?: unknown[] };
    assert.equal(interruptBody.requiresApproval, true);
    assert.ok(Array.isArray(interruptBody.interrupts) && interruptBody.interrupts.length > 0);
  } finally {
    (Agent as unknown as { findOne: unknown }).findOne = originalFindOne;
    (Agent as unknown as { findOneAndUpdate: unknown }).findOneAndUpdate = originalFindOneAndUpdate;
    (Agent as unknown as { findOneAndDelete: unknown }).findOneAndDelete = originalFindOneAndDelete;
  }

  console.log("PASS 6: Cross-user isolation, inactive check, update/delete invalidation, and interrupt handling");
  console.log("ALL TESTS PASSED");
}

runTests().catch((error) => {
  console.error("TEST FAILED:", error);
  process.exit(1);
});
