import { ChatGroq } from "@langchain/groq"
import {  MessagesValue, type GraphNode, StateGraph, START, END } from "@langchain/langgraph";
import dotenv from "dotenv";
import { MongoDBSaver } from "@langchain/langgraph-checkpoint-mongodb";
dotenv.config();
import { Annotation } from "@langchain/langgraph";
const State = Annotation.Root({
  userMessage: Annotation<string>(),
  aiResponse: Annotation<string>(),
  messages: Annotation<string[]>({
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
async function llmNode(state: StateSchema) {
  const response = await llm.invoke(state.userMessage);
  return {
    aiResponse: response.content.toString(),
    messages: [
      `Human: ${state.userMessage}`,
      `AI: ${response.content}`,
    ],
  };
}
const workflow = new StateGraph(State)
  .addNode("llm", llmNode)
  .addEdge(START, "llm")
  .addEdge("llm", END);
  const chatGraph = workflow.compile();

chatGraph.invoke({
  userMessage: "Hello, how are you?",
}).then((result) => {
    console.log("AI Response:", result.aiResponse);
    console.log("Messages:", result.messages);
}).catch((error) => {
    console.error("Error during chat graph invocation:", error);
});