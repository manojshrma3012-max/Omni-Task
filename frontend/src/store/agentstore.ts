import { create } from "zustand";
export interface agent  {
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
    setselcedAgent: (agent: agent) => void;
    setagent: (agent: agent) => void;
}
export const useagentstore = create<agentstore>((set) => ({
    agents: [],
    selectedAgent: null,
    setselcedAgent: (agent: agent) => set({ selectedAgent: agent }),
    setagent: (agent: agent) => set((state) => ({ agents: [...state.agents, agent] }))
}));    
