import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import connectDB from "./config/db.js";
import authRoutes from "./routes/auth.route.js";
import { initializeChatGraph } from "./utils/chatgraph.js";
import {
  initializeCheckpointer,
  closeCheckpointer,
} from "./config/checkpointer.js";
import { closeMCP, getMCPTools } from "../mcp/client.js";
import { createAgentGraphManager } from "./utils/agentGraphManager.js";

dotenv.config();
const app = express();
app.use(cors());
app.use(express.json());
app.use('/api/auth', authRoutes);
app.use('/api/agents', (await import('./routes/agents.routes.js')).default);
app.use('/api/chat', (await import('./routes/chat.routes.js')).default);


const PORT = process.env.PORT || 4000;
async function startServer() {
  try {
    await connectDB();

    const checkpointer = await initializeCheckpointer();

    const chatGraph = initializeChatGraph(checkpointer);

    // Lazily builds and caches per-agent graphs on first request.
    const agentGraphManager = createAgentGraphManager({
      checkpointer,
      getTools: getMCPTools,
    });

    app.locals.checkpointer = checkpointer;
    app.locals.chatGraph = chatGraph;
    app.locals.agentGraphManager = agentGraphManager;

    const server = app.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
    });

    const shutdown = async (signal: string) => {
      console.log(`Received ${signal}, shutting down gracefully...`);
      server.close(async () => {
        try {
          agentGraphManager.clear();
          await Promise.allSettled([closeMCP(), closeCheckpointer()]);
        } finally {
          process.exit(0);
        }
      });
    };

    process.once("SIGINT", () => void shutdown("SIGINT"));
    process.once("SIGTERM", () => void shutdown("SIGTERM"));

  } catch (error) {
    console.error("Server initialization failed:", error);
    process.exit(1);
  }
}

startServer();