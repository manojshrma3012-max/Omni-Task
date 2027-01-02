import type { MongoDBSaver } from "@langchain/langgraph-checkpoint-mongodb";
import type { initializeChatGraph } from "../utils/chatgraph.js";
import type { AgentGraphManager } from "../utils/agentGraphManager.js";

declare global {
  namespace Express {
    interface Locals {
      checkpointer?: MongoDBSaver;
      chatGraph?: ReturnType<typeof initializeChatGraph>;
      agentGraphManager?: AgentGraphManager;
    }
  }
}

export {};
