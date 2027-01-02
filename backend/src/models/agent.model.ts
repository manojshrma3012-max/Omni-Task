import {Schema,Document} from 'mongoose';
import mongoose from 'mongoose';
export interface IAgent extends Document {
    userid: mongoose.Types.ObjectId;
    name: string;
    knowledgebase: string;
    instructions: string;
    tools: string[];
    isActive: boolean;
    configVersion: number;
    createdAt?: Date;
    updatedAt?: Date;
}

const agentSchema = new Schema<IAgent>({
    userid:{
        type:mongoose.Schema.Types.ObjectId,
        ref:'User',
         required:true
    },
    name: { type: String, required: true, trim: true },
    knowledgebase: { type: String, required: true },
    instructions: { type: String, required: true },
    tools:[
        {
            type: String,
            trim:true
        }
    ],
    isActive: { type: Boolean, default: true },
    configVersion: { type: Number, default: 1, min: 1 },
    
   
},{
    timestamps: true,
});
const Agent = mongoose.model<IAgent>('Agent', agentSchema);
export default Agent;