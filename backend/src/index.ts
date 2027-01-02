import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import connectDB from "./config/db.js";
import authRoutes from "./routes/auth.route.js";
import {initializeChatGraph} from "./utils/chatgraph.js";
import {initializeCheckpointer} from './config/checkpointer.js'
import { getMCPTools } from "../mcp/client.js";
import { initializeAgentGraph } from "./utils/agentgraph.js";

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

    const chatGraph = await initializeChatGraph(checkpointer);

    const tools = await getMCPTools();

    const agentGraph = initializeAgentGraph(
      checkpointer,
      tools
    );

    app.locals.chatGraph = chatGraph;
    app.locals.agentGraph = agentGraph;

    app.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
    });

  } catch (error) {
    console.error("Server initialization failed:", error);
    process.exit(1);
  }
}

startServer();