import { ChatGroq } from "@langchain/groq"
import {  MessagesValue, type GraphNode, StateGraph, START, END } from "@langchain/langgraph";
import dotenv from "dotenv";
import { MongoDBSaver } from "@langchain/langgraph-checkpoint-mongodb";
dotenv.config();
import { Annotation,MessagesAnnotation } from "@langchain/langgraph";

import {
  BaseMessage,
  SystemMessage,
  HumanMessage,
  AIMessage,
} from "@langchain/core/messages";
const State = Annotation.Root({
  userMessage: Annotation<string>(),
  aiResponse: Annotation<string>(),
  messages: Annotation<BaseMessage[]>({
    reducer: (current, update) => [...current, ...update],
    default: () => [],
  }),
});

type StateSchema = typeof State.State;

const llm = new ChatGroq({
    apiKey: process.env.GROQ_API_KEY || "",
    model: "openai/gpt-oss-120b",
    temperature: 0,
    maxRetries: 2,
}) 
async function llmNode(state: typeof State.State) {

  const conversation = [
    new SystemMessage(
      "You are a helpful AI assistant."
    ),

    ...state.messages,

    new HumanMessage(state.userMessage),
  ].join("\n");

  const response = await llm.invoke(conversation);

  const aiResponse = response.content.toString();

  return {
    aiResponse,

    messages: [
      new HumanMessage(state.userMessage),
      new AIMessage(aiResponse),
    ],
  };
}
const workflow = new StateGraph(State)
  .addNode("llm", llmNode)
  .addEdge(START, "llm")
  .addEdge("llm", END);
 

export function initializeChatGraph(checkpointer: MongoDBSaver) {
  return workflow.compile({
    checkpointer,
  });
}