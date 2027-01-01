import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import connectDB from "./config/db.js";
import authRoutes from "./routes/auth.route.js";
import {initializeChatGraph} from "./utils/chatgraph.js";
import {initializeCheckpointer} from './config/checkpointer.js'
import { getMCPTools } from "../mcp/client.js";

dotenv.config();
const app = express();
app.use(cors());
app.use(express.json());
app.use('/api/auth', authRoutes);
app.use('/api/agents', (await import('./routes/agents.routes.js')).default);
app.use('/api/chat', (await import('./routes/chat.routes.js')).default);


const PORT = process.env.PORT || 4000;
app.listen(PORT, async () => {
  console.log(`Server is running on port ${PORT}`);
  await connectDB();
  const checkpointer = await initializeCheckpointer();
  const chatGraph = await initializeChatGraph(checkpointer);
  app.locals.chatGraph = chatGraph;
  console.log("ChatGraph initialized and stored in app.locals.chatGraph");
  const tools = await getMCPTools();
  console.log("MCP tools connected:", tools.map((t) => t))
});