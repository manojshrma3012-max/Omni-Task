
import { ChatGroq } from "@langchain/groq";
import { interrupt } from "@langchain/langgraph";

import {
  Annotation,
  MessagesAnnotation,
  StateGraph,
  START,
  END,
} from "@langchain/langgraph";

import { ToolNode } from "@langchain/langgraph/prebuilt";

import {
  SystemMessage,
  HumanMessage,
} from "@langchain/core/messages";

import type { BaseMessage } from "@langchain/core/messages";
import type { StructuredToolInterface } from "@langchain/core/tools";
import type { MongoDBSaver } from "@langchain/langgraph-checkpoint-mongodb";

// ---------------- STATE ----------------

export const AgentState = Annotation.Root({
  userMessage: Annotation<string>({
    reducer: (_current, update) => update,
    default: () => "",
  }),

  error: Annotation<string | null>({
    reducer: (_current, update) => update,
    default: () => null,
  }),

  approvalRequired: Annotation<boolean>({
    reducer: (_current, update) => update,
    default: () => false,
  }),

  approved: Annotation<boolean | null>({
    reducer: (_current, update) => update,
    default: () => null,
  }),

  ...MessagesAnnotation.spec,
});

export type AgentStateSchema = typeof AgentState.State;

// ---------------- LLM ----------------

type InvokableModel = {
  invoke(input: BaseMessage[]): Promise<BaseMessage>;
};

export type InvokableChatModel = InvokableModel & {
  bindTools?: (tools: StructuredToolInterface[]) => InvokableModel;
};

export interface InitializeAgentGraphOptions {
  checkpointer: MongoDBSaver;
  tools: StructuredToolInterface[];
  instructions: string;
  knowledgebase?: string;
  llm?: InvokableChatModel;
}

function createDefaultLLM(): ChatGroq {
  return new ChatGroq({
    apiKey: process.env.GROQ_API_KEY || "",
    model: "openai/gpt-oss-120b",
    temperature: 0,
    maxRetries: 2,
  });
}

// ---------------- SYSTEM PROMPT ----------------

function getSystemPrompt(
  instructions: string,
  knowledgebase: string | undefined,
  availableToolNames: string[]
): string {
  const currentDateTime = new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    dateStyle: "full",
    timeStyle: "long",
  }).format(new Date());

  const toolsSummary =
    availableToolNames.length > 0
      ? `Available tools: ${availableToolNames.join(", ")}.`
      : "No external tools are enabled for this agent.";

  const knowledgeSection =
    knowledgebase && knowledgebase.trim().length > 0
      ? `\n\nKNOWLEDGE BASE:\n${knowledgebase.trim()}`
      : "";

  return `
Current date and time: ${currentDateTime}
Default timezone: Asia/Kolkata.
${toolsSummary}

AGENT INSTRUCTIONS:
${instructions.trim()}${knowledgeSection}

GENERAL RULES:
- Follow the agent instructions above strictly.
- Use only the tools assigned to you when required.
- Never fabricate tool results or claim an action succeeded unless the tool confirms it.
- Never ask users for passwords or credentials.
- Follow the application's approval workflow for actions that modify external data.
- Never bypass approval requirements.
- Ask only when essential information is missing.
- Be concise, helpful, and action-oriented.
`.trim();
}

// ---------------- CHAT NODE ----------------

async function chatNode(
  state: AgentStateSchema,
  llmWithTools: InvokableModel,
  instructions: string,
  knowledgebase: string | undefined,
  availableToolNames: string[]
): Promise<Partial<AgentStateSchema>> {
  const pendingText = state.userMessage.trim();
  const incomingMessages: BaseMessage[] = pendingText
    ? [new HumanMessage(pendingText)]
    : [];

  const conversation: BaseMessage[] = [
    new SystemMessage(
      getSystemPrompt(instructions, knowledgebase, availableToolNames)
    ),
    ...state.messages,
    ...incomingMessages,
  ];

  const response = await llmWithTools.invoke(conversation);

  // Clear userMessage after consuming it so tool-call loopbacks never duplicate it.
  return {
    messages: [...incomingMessages, response],
    userMessage: "",
    error: null,
  };
}

// ---------------- APPROVAL TOOLS ----------------

const approvalRequiredTools = new Set([
  "send_email",
  "create_calendar_event",
  "delete_file",
  "publish_tweet",
]);

function routeAfterChat(state: AgentStateSchema) {
  const lastMessage = state.messages.at(-1);

  if (!lastMessage || !("tool_calls" in lastMessage)) {
    return END;
  }

  const toolCalls = Array.isArray(lastMessage.tool_calls)
    ? lastMessage.tool_calls
    : [];

  if (toolCalls.length === 0) {
    return END;
  }

  const requiresApproval = toolCalls.some((call) =>
    approvalRequiredTools.has(call.name)
  );

  return requiresApproval ? "approval" : "tools";
}

async function approvalNode(state: AgentStateSchema) {
  const lastMessage = state.messages.at(-1);

  if (!lastMessage || !("tool_calls" in lastMessage)) {
    return { approved: false, approvalRequired: false };
  }

  const toolCalls = Array.isArray(lastMessage.tool_calls)
    ? lastMessage.tool_calls
    : [];

  const decision = interrupt({
    type: "approval_required",
    message: "The following actions require approval.",
    actions: toolCalls.map((call) => ({
      name: call.name,
      args: call.args,
      id: call.id,
    })),
  });

  return {
    approved: Boolean(decision?.approved),
    approvalRequired: false,
  };
}

// ---------------- GRAPH INITIALIZATION ----------------

export function initializeAgentGraph({
  checkpointer,
  tools,
  instructions,
  knowledgebase,
  llm,
}: InitializeAgentGraphOptions) {
  const baseLlm: InvokableChatModel = llm ?? createDefaultLLM();
  const availableToolNames = tools.map((t) => t.name);

  const retryPolicy = {
    maxAttempts: 3,
    initialInterval: 1000,
    backoffFactor: 2,
    jitter: true,
  };

  if (tools.length === 0) {
    const workflow = new StateGraph(AgentState)
      .addNode(
        "chatNode",
        (state) =>
          chatNode(
            state as AgentStateSchema,
            baseLlm,
            instructions,
            knowledgebase,
            availableToolNames
          ),
        { retryPolicy }
      )
      .addEdge(START, "chatNode")
      .addEdge("chatNode", END);

    return workflow.compile({
      checkpointer,
    });
  }

  // Bind only the tools assigned to this agent.
  const llmWithTools =
    typeof baseLlm.bindTools === "function"
      ? baseLlm.bindTools(tools)
      : baseLlm;

  const toolNode = new ToolNode(tools);

  const workflow = new StateGraph(AgentState)
    .addNode(
      "chatNode",
      (state) =>
        chatNode(
          state as AgentStateSchema,
          llmWithTools,
          instructions,
          knowledgebase,
          availableToolNames
        ),
      { retryPolicy }
    )
    .addNode("approval", approvalNode)
    .addNode("tools", toolNode)
    .addEdge(START, "chatNode")
    .addConditionalEdges("chatNode", routeAfterChat, [
      "tools",
      "approval",
      END,
    ])
    .addConditionalEdges(
      "approval",
      (state) => (state.approved ? "tools" : END),
      ["tools", END]
    )
    .addEdge("tools", "chatNode");

  return workflow.compile({
    checkpointer,
  });
}

export type CompiledAgentGraph = ReturnType<typeof initializeAgentGraph>;
