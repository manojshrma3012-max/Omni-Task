
import { ChatGroq } from "@langchain/groq";
import {
  Annotation,
  MessagesAnnotation,
  StateGraph,
  NodeError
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
  
  error: Annotation<string | null>({
    value: (_current, update) => update,
    default: () => null,
  }),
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

async function handleChatError(
  state: StateSchema,
  error: NodeError
) {
  console.error(error.error);

  return {
    error: "AI service is temporarily unavailable.",
  };
}

// LLM Node
async function chatnode(
  state: StateSchema
): Promise<Partial<StateSchema>> {

  try {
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
      error: null,
    };

  } catch (error: unknown) {

    console.error("Chatnode failed:", error);

    throw error;
  }
}
const actionapproval = async()=>{

}
const routing = (state:StateSchema)=>{

}
const routeapproved = (state:StateSchema)=>{

}
 

// Workflow
const workflow = new StateGraph(State)
  .addNode("chatNode", chatnode,{
    retryPolicy:{
        maxAttempts:3,
        initialInterval:1000,
        backoffFactor:2,
        jitter:true
    },
    errorHandler:handleChatError
  })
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
