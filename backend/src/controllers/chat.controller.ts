
import { type Request, type Response } from "express";
import type { AuthenticatedRequest, userpayload } from '../middlewares/auth.middleware.js'
import TryCatch from "../middlewares/TryCatch.js";
import { HumanMessage } from "@langchain/core/messages";

export const chatController =TryCatch( async (
  req: AuthenticatedRequest,
  res: Response
) => {
  const chatGraph = req.app.locals.chatGraph;

  if (!chatGraph) {
    return res.status(500).json({
      message: "ChatGraph not initialized",
    });
  }
  const convoid = req.user?._id;

  const { message } = req.body;

  if (
    typeof message !== "string" ||
    !message.trim() ||
    typeof convoid !== "string" ||
    !convoid.trim()
  ) {
    return res.status(400).json({
      message: "Valid message and conversation ID are required",
    });
  }

  try {
    const config = {
      configurable: {
        thread_id: convoid,
      },
    };

    const response = await chatGraph.invoke(
      {
        userMessage: message.trim(),
      },
      config
    );

    return res.status(200).json({
      messages: response.messages[response.messages.length - 1].content, // Return only the last message (AI response)
    });

  } catch (error) {
    console.error("Error invoking chat graph:", error);

    return res.status(500).json({
      message: "An error occurred while processing the request",
    });
  }
});

export const AgentChatController = TryCatch(async (
  req: AuthenticatedRequest,
  res: Response
) => {
  const agentGraph = req.app.locals.agentGraph;
  const{ message } = req.body;

  if (!agentGraph) {
    return res.status(500).json({
      message: "AgentGraph not initialized",
    });
  }
  const thread_id = req.user?._id;

  if (
    typeof message !== "string" ||
    !message.trim() ||
    typeof thread_id !== "string" ||
    !thread_id.trim()
  ) {
    return res.status(400).json({
      message: "Valid message and conversation ID are required",
    });
  }
  const config = {
    configurable: {
      thread_id,
    },
  };

  const response = await agentGraph.invoke(
    { messages: [new HumanMessage(message.trim())] },
    config
  );

  return res.status(200).json({
    messages:
      response.messages[response.messages.length - 1].content,
  });
});
