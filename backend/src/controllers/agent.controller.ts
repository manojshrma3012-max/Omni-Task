import TryCatch from "../middlewares/TryCatch.js";
import Agent from "../models/agent.model.js";
import type { AuthenticatedRequest, userpayload } from '../middlewares/auth.middleware.js'
import { Types } from "mongoose";
export const createAgent = TryCatch(async(req:AuthenticatedRequest,res)=>{
    const {name,knowledgebase,instructions,tools} = req.body;
    const userid = req.user?._id
    if(!userid || !name || !knowledgebase || !instructions || !tools){
        res.status(400).json({
            message:"All fields are required"
        })
        return
    }
    const agent = await Agent.create({
        userid,
        name,
        knowledgebase,
        instructions,
        tools
    })
    res.status(201).json({
        message:"Agent created successfully",
        agent
    })
})
export const getAgents = TryCatch(async(req:AuthenticatedRequest,res)=>{
    const user = req.user?._id
    if(!user){
        res.status(401).json({
            message:"Unauthorized"
        })
        return
    }
    const agents = await Agent.find({ userid: user }).populate('userid','name email image');
    console.log("Fetched agents:", agents); 
    res.status(200).json({
        agents
    })
})
export const getAgentById = TryCatch(async(req:AuthenticatedRequest,res)=>{
    const agentid = req.params.id;
    const user = req.user?._id
    if(!user){
        res.status(401).json({
            message:"Unauthorized"
        })
        return
    }
    if(typeof agentid !== "string" || !Types.ObjectId.isValid(agentid)){
        res.status(400).json({
            message:"Invalid agent ID"
        })
        return
    }
    const agent = await Agent.findOne({ _id: new Types.ObjectId(agentid), userid: user });
    if(!agent){
        res.status(404).json({
            message:"Agent not found"
        })
        return
    }
    res.status(200).json({
        agent
    })
})
export const updateAgent = TryCatch(async (req: AuthenticatedRequest, res) => {
    const agentid = req.params.id;
    const user = req.user?._id;
    if (!user) {
        res.status(401).json({
            message: "Unauthorized"
        });
        return;
    }
    if (typeof agentid !== "string" || !Types.ObjectId.isValid(agentid)) {
        res.status(400).json({
            message: "Invalid agent ID"
        });
        return;
    }

    const { name, knowledgebase, instructions, tools, isActive } = req.body ?? {};
    const updates: Record<string, unknown> = {};

    if (name !== undefined) {
        if (typeof name !== "string" || !name.trim()) {
            res.status(400).json({ message: "Valid name is required" });
            return;
        }
        updates.name = name.trim();
    }
    if (knowledgebase !== undefined) {
        if (typeof knowledgebase !== "string" || !knowledgebase.trim()) {
            res.status(400).json({ message: "Valid knowledgebase is required" });
            return;
        }
        updates.knowledgebase = knowledgebase;
    }
    if (instructions !== undefined) {
        if (typeof instructions !== "string" || !instructions.trim()) {
            res.status(400).json({ message: "Valid instructions are required" });
            return;
        }
        updates.instructions = instructions;
    }
    if (tools !== undefined) {
        if (!Array.isArray(tools) || !tools.every((t) => typeof t === "string")) {
            res.status(400).json({ message: "tools must be an array of strings" });
            return;
        }
        updates.tools = tools.map((t) => t.trim()).filter(Boolean);
    }
    if (isActive !== undefined) {
        if (typeof isActive !== "boolean") {
            res.status(400).json({ message: "isActive must be a boolean" });
            return;
        }
        updates.isActive = isActive;
    }

    if (Object.keys(updates).length === 0) {
        res.status(400).json({ message: "No valid fields provided for update" });
        return;
    }

    const agent = await Agent.findOneAndUpdate(
        { _id: new Types.ObjectId(agentid), userid: user },
        { $set: updates, $inc: { configVersion: 1 } },
        { new: true, runValidators: true }
    );

    if (!agent) {
        res.status(404).json({
            message: "Agent not found"
        });
        return;
    }

    // Invalidate any cached compiled graph so subsequent requests rebuild with the new config.
    req.app.locals.agentGraphManager?.invalidate(agentid, user);

    res.status(200).json({
        message: "Agent updated successfully",
        agent
    });
});
export const deleteAgent = TryCatch(async(req:AuthenticatedRequest,res)=>{
    const agentid = req.params.id;
    const user = req.user?._id
    if(!user){
        res.status(401).json({
            message:"Unauthorized"
        })
        return
    }
    if(typeof agentid !== "string" || !Types.ObjectId.isValid(agentid)){
        res.status(400).json({
            message:"Invalid agent ID"
        })
        return
    }
    const agent = await Agent.findOneAndDelete({ _id: new Types.ObjectId(agentid), userid: user });
    if(!agent){
        res.status(404).json({
            message:"Agent not found"
        })
        return
    }
    req.app.locals.agentGraphManager?.invalidate(agentid, user);
    res.status(200).json({
        message:"Agent deleted successfully"
    })
})
