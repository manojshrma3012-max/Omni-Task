
import { ChatGroq } from "@langchain/groq";
import { interrupt } from "@langchain/langgraph";

import {
  Annotation,
  MessagesAnnotation,
  StateGraph,
  START,
  END,
} from "@langchain/langgraph";

import {
  ToolNode,
  toolsCondition,
} from "@langchain/langgraph/prebuilt";

import {
  SystemMessage,
  HumanMessage,
} from "@langchain/core/messages";

import type { StructuredToolInterface } from "@langchain/core/tools";
import type { MongoDBSaver } from "@langchain/langgraph-checkpoint-mongodb";

import dotenv from "dotenv";

dotenv.config();

// ---------------- STATE ----------------

const State = Annotation.Root({
  userMessage: Annotation<string>(),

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

type StateSchema = typeof State.State;

// ---------------- LLM ----------------

const llm = new ChatGroq({
  apiKey: process.env.GROQ_API_KEY || "",
  model: "openai/gpt-oss-120b",
  temperature: 0,
  maxRetries: 2,
});

// ---------------- SYSTEM PROMPT ----------------

function getSystemPrompt() {
  const currentDateTime = new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    dateStyle: "full",
    timeStyle: "long",
  }).format(new Date());

  return `
You are Automate AI, an intelligent personal automation assistant.

Current date and time: ${currentDateTime}
Default timezone: Asia/Kolkata.

Your responsibilities:
- Understand the user's requests.
- Use available tools when required.
- Never fabricate tool results.
- Never claim an action succeeded unless the tool confirms success.
- Ask only when essential information is missing.

CALENDAR RULES:
- Resolve relative dates such as today, tomorrow, and weekdays using the current date.
- Default event duration is 30 minutes unless specified otherwise.
- Infer a concise event title from the user's request.
- Use Asia/Kolkata as the default timezone.

EMAIL RULES:
- Ask for essential missing recipient information.
- Never ask users for passwords or credentials.

TWITTER RULES:
- Draft posts based on the user's intent.
- Do not claim a post was published unless the publishing tool confirms it.

APPROVAL RULES:
- Do not pretend that an action has been approved.
- Follow the application's approval workflow for actions that modify external data.
- Never bypass approval requirements.

Be concise, helpful, and action-oriented.
`;
}

// ---------------- CHAT NODE ----------------

async function chatNode(
  state: StateSchema,
  llmWithTools: ReturnType<typeof llm.bindTools>
): Promise<Partial<StateSchema>> {

  const userMessage = new HumanMessage(state.userMessage);

  const conversation = [
    new SystemMessage(getSystemPrompt()),
    ...state.messages,
    userMessage,
  ];

  const response = await llmWithTools.invoke(conversation);

  return {
    messages: [userMessage, response],
    error: null,
  };
}
 //---------approval tools----------//
 const approvalRequiredTools = new Set([
  "send_email",
  "create_calendar_event",
  "delete_file",
  "publish_tweet",
]);
function routeAfterChat(state: StateSchema) {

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

  const requiresApproval = toolCalls.some(
    (call) => approvalRequiredTools.has(call.name)
  );

  

  return requiresApproval ? "approval" : "tools";
}



async function approvalNode(state: StateSchema) {

  const lastMessage = state.messages.at(-1);

  if (!lastMessage || !("tool_calls" in lastMessage)) {
    return { approved: false };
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
    approved: decision.approved,
  };
}
// ---------------- GRAPH INITIALIZATION ----------------

export function initializeAgentGraph(
  checkpointer: MongoDBSaver,
  tools: StructuredToolInterface[]
) {
  // Give the LLM access to the tool schemas.
  const llmWithTools = llm.bindTools(tools);

  // Give LangGraph the actual tools to execute.
  const toolNode = new ToolNode(tools);

  const workflow = new StateGraph(State)
    .addNode("chatNode", (state) =>
      chatNode(state as StateSchema, llmWithTools), {
        retryPolicy: {
          maxAttempts: 3,
          initialInterval: 1000,
          backoffFactor: 2,
          jitter: true,
        },
      }
    ).addNode("approval", approvalNode)
    .addNode("tools", toolNode)
    .addEdge(START, "chatNode")
    .addConditionalEdges(
      "chatNode",
      routeAfterChat,
      ["tools", "approval", END]
    ).addConditionalEdges(
      "approval",
      (state) => (state.approved ? "tools" : END),
      ["tools", END]
    )
    .addEdge("tools", "chatNode");

  return workflow.compile({
    checkpointer,
  });
}
