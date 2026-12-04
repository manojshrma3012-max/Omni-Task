
import { type Request, type Response } from "express";

export const chatController = async (
  req: Request,
  res: Response
) => {
  const chatGraph = req.app.locals.chatGraph;

  if (!chatGraph) {
    return res.status(500).json({
      message: "ChatGraph not initialized",
    });
  }

  const { message, convoid } = req.body;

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
};
