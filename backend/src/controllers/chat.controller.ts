
import crypto from "node:crypto";
import { type Response } from "express";
import { Types } from "mongoose";
import type { AuthenticatedRequest } from "../middlewares/auth.middleware.js";
import TryCatch from "../middlewares/TryCatch.js";
import Agent from "../models/agent.model.js";

function resolveAgentThreadId(
  userId: string,
  agentId: string,
  rawConversationId: unknown
): { threadId?: string; error?: string } {
  const prefix = `${userId}:${agentId}:`;

  if (rawConversationId === undefined || rawConversationId === null || rawConversationId === "") {
    return { threadId: `${prefix}${crypto.randomUUID()}` };
  }

  if (typeof rawConversationId !== "string" || !rawConversationId.trim()) {
    return { error: "conversationId/threadId must be a non-empty string" };
  }

  const trimmed = rawConversationId.trim();

  // If the client sent back a scoped threadId, verify it belongs to this user & agent.
  if (trimmed.includes(":")) {
    if (!trimmed.startsWith(prefix) || trimmed.length <= prefix.length) {
      return { error: "Invalid threadId for this user and agent" };
    }
    return { threadId: trimmed };
  }

  return { threadId: `${prefix}${trimmed}` };
}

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

    const lastMessage = response.messages.at(-1);

    return res.status(200).json({
      messages: lastMessage?.content ?? "", // Return only the last message (AI response)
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
  const agentGraphManager = req.app.locals.agentGraphManager;

  if (!agentGraphManager) {
    return res.status(500).json({
      message: "AgentGraphManager not initialized",
    });
  }

  const userId = req.user?._id;
  if (typeof userId !== "string" || !Types.ObjectId.isValid(userId)) {
    return res.status(401).json({
      message: "Unauthorized",
    });
  }

  const { message, agentid, conversationId, threadId } = req.body ?? {};

  if (typeof message !== "string" || !message.trim()) {
    return res.status(400).json({
      message: "A valid non-empty message is required",
    });
  }

  if (typeof agentid !== "string" || !Types.ObjectId.isValid(agentid)) {
    return res.status(400).json({
      message: "A valid agent ID is required",
    });
  }

  const resolvedThread = resolveAgentThreadId(
    userId,
    agentid,
    threadId ?? conversationId
  );

  if (resolvedThread.error || !resolvedThread.threadId) {
    return res.status(400).json({
      message: resolvedThread.error ?? "Invalid thread ID",
    });
  }

  const existingAgent = await Agent.findOne({
    _id: new Types.ObjectId(agentid),
    userid: new Types.ObjectId(userId),
  });

  if (!existingAgent) {
    return res.status(404).json({
      message: "Agent not found",
    });
  }

  if (!existingAgent.isActive) {
    return res.status(403).json({
      message: "Agent is inactive",
    });
  }

  try {
    const agentGraph = await agentGraphManager.getOrCreateGraph(existingAgent);

    const config = {
      configurable: {
        thread_id: resolvedThread.threadId,
      },
    };

    const response = await agentGraph.invoke(
      { userMessage: message.trim() },
      config
    );

    const interruptPayload =
      response && typeof response === "object" && "__interrupt__" in response
        ? (response as { __interrupt__?: unknown }).__interrupt__
        : undefined;

    if (Array.isArray(interruptPayload) && interruptPayload.length > 0) {
      return res.status(200).json({
        requiresApproval: true,
        interrupts: interruptPayload,
        threadId: resolvedThread.threadId,
        agentId: agentid,
      });
    }

    const lastMessage = response.messages.at(-1);

    return res.status(200).json({
      messages: lastMessage?.content ?? "",
      threadId: resolvedThread.threadId,
      agentId: agentid,
    });
  } catch (error) {
    console.error("Error invoking agent graph:", error);

    return res.status(500).json({
      message: "An error occurred while processing the agent request",
    });
  }
});
