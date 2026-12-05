import { create } from "zustand";
export interface agent  {
    _id:string
    userid:string
    name: string;
    knowledgebase: string;
    instructions: string;
    tools: string[];
    isActive: boolean;
}

interface agentstore {
    agents: agent[] | []
    selectedAgent: agent | null;
    setselectedAgent: (agent: agent) => void;
    setAgents: (agents: agent[]) => void;
    deleteAgent: (agentId: string) => void;
}
export const useagentstore = create<agentstore>((set) => ({
    agents: [],
    selectedAgent: null,
    setselectedAgent: (agent: agent) => set({ selectedAgent: agent }),
    setAgents: (agents) => set({ agents }),
    deleteAgent: (agentId: string) => set((state) => ({
        agents: state.agents.filter((agent) => agent._id !== agentId),
        selectedAgent: state.selectedAgent?._id === agentId ? null : state.selectedAgent
    }))
}));    
