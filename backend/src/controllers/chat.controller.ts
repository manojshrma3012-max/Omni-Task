
import {type Request, type Response } from "express";
export const chatController = async(req: Request, res: Response)=>{
    const chatGraph = req.app.locals.chatGraph;
    if(!chatGraph){
        res.status(500).json({
            message:"ChatGraph not initialized"
        })
        return
    }
    const {message,convoid} = req.body;
    if(!message || !convoid){
        res.status(400).json({
            message:"Message and conversation ID are required"
        })
        return
    }
    try{
        const config = {
            configurable :{
                thread_id:convoid
            }
        }
        const response = await chatGraph.invoke({
           userMessage: message,
        },config)
        res.json(response)
    } catch (error) {
        console.error("Error occurred while invoking chat graph:", error);
        res.status(500).json({
            message:"An error occurred while processing the request"
        })
    }
}