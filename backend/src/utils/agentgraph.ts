
import { ChatGroq } from "@langchain/groq";
import {
  Annotation,
  MessagesAnnotation,
  StateGraph,
  START,
  END,
} from "@langchain/langgraph";
import {ToolNode, toolsCondition} from "@langchain/langgraph/prebuilt"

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
const toolnode = new ToolNode([])

// LLM Node
const chatnode = async()=>{

}
const actionapproval = async()=>{

}
const routing = (state:StateSchema)=>{

}
const routeapproved = (state:StateSchema)=>{

}
 

// Workflow
const workflow = new StateGraph(State)
  .addNode("chatNode", chatnode)
  .addNode("toolnode",toolnode)
  .addNode("actionapproval",actionapproval)
  .addEdge("__start__","chatNode")
  .addConditionalEdges("chatNode",routing) 
  .addEdge("toolnode","chatNode")
  .addConditionalEdges("actionapproval",routeapproved)


// Compile with checkpointer
export function initializeChatGraph2(checkpointer: MongoDBSaver) {
  return workflow.compile({
    checkpointer,
  });
}
