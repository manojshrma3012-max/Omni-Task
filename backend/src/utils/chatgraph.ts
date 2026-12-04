
import { ChatGroq } from "@langchain/groq";
import {
  Annotation,
  MessagesAnnotation,
  StateGraph,
  START,
  END,
} from "@langchain/langgraph";

import {
  SystemMessage,
  HumanMessage,
  AIMessage,
} from "@langchain/core/messages";

import dotenv from "dotenv";
import { MongoDBSaver } from "@langchain/langgraph-checkpoint-mongodb";

dotenv.config();

// State
const State = Annotation.Root({
  userMessage: Annotation<string>(),
  ...MessagesAnnotation.spec,
});

type StateSchema = typeof State.State;

// LLM
const llm = new ChatGroq({
  apiKey: process.env.GROQ_API_KEY || "",
  model: "openai/gpt-oss-120b",
  temperature: 0,
  maxRetries: 2,
});

// LLM Node
async function llmNode(
  state: StateSchema
): Promise<Partial<StateSchema>> {

  const conversation = [
    new SystemMessage("You are a helpful AI assistant."),
    ...state.messages,
    new HumanMessage(state.userMessage),
  ];

  const response = await llm.invoke(conversation);

  return {
    messages: [
      new HumanMessage(state.userMessage),
      new AIMessage(response.content.toString()),
    ],
  };
}

// Workflow
const workflow = new StateGraph(State)
  .addNode("llm", llmNode)
  .addEdge(START, "llm")
  .addEdge("llm", END);

// Compile with checkpointer
export function initializeChatGraph(checkpointer: MongoDBSaver) {
  return workflow.compile({
    checkpointer,
  });
}
