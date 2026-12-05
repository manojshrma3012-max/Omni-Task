
import { useState } from "react";
import {createAgent} from '../utils/agents'
import {
  ArrowLeft,
  Bot,
  Workflow,
  Calculator,
  Search,
} from "lucide-react";

import { Link, useNavigate } from "react-router-dom";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";

const darkpanel =
  "border border-white/10 bg-white/[0.04] shadow-[0_0_35px_rgba(99,102,241,0.15),inset_0_1px_rgba(99,102,241,0.12)] backdrop-blur-xl";

const fieldcls =
  "rounded-xl border-white/10 bg-white/[0.04] text-sm text-white backdrop-blur-xl placeholder:text-zinc-500 focus-visible:border-white/25 focus-visible:ring-0";

const availabletools = [
  {
    id: "calculator",
    name: "Calculator",
    description: "Performs mathematical operations",
    icon: Calculator,
  },
  {
    id: "web-search",
    name: "Web Search",
    description: "Search for information on the web",
    icon: Search,
  },
];

const CreateAgents = ({ fetchAgents }: { fetchAgents: () => Promise<void> }) => {
  const navigate = useNavigate()

  // Form states
  const [name, setName] = useState("");
  const [instructions, setInstructions] = useState("");
  const [knowledgeBase, setKnowledgeBase] = useState("");

  // Selected tools state
  const [selectedTools, setSelectedTools] = useState<string[]>([]);

  // Handle tool selection
  const handleToolChange = (toolId: string) => {
    setSelectedTools((prev) =>
      prev.includes(toolId)
        ? prev.filter((id) => id !== toolId)
        : [...prev, toolId]
    );
  };

  // Dummy form submission
  const handleSubmit =async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    const agentData = {
      name,
      instructions,
      knowledgebase:knowledgeBase,
      tools: selectedTools,
    };
    const agent = await createAgent(agentData)
    await fetchAgents();
    console.log(agent)
    console.log("Agent Data:", agentData);
    navigate('/agents')
  };

  return (
    <div className="relative min-h-dvh overflow-hidden bg-[#080B16] text-white">

      {/* Ambient Background */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_55%_45%_at_50%_0%,rgba(99,102,241,0.12),transparent_75%)]"
      />

      <div className="relative z-10">

        {/* Header */}
        <header className="flex h-16 items-center justify-between border-b border-slate-800/70 px-4 sm:px-6">

          <Link to="/" className="flex items-center gap-2.5">
            <span className="grid size-8 place-items-center rounded-lg bg-white text-zinc-900">
              <Workflow size={17} />
            </span>
            <span className="text-sm font-semibold tracking-tight">
              Omni-Task
            </span>
          </Link>

          <Link
            to="/"
            className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.05] px-3 py-2 text-sm text-zinc-300 transition hover:bg-white/10 hover:text-white"
          >
            <ArrowLeft size={14} />
            <span>Back to chat</span>
          </Link>

        </header>

        {/* Main Content */}
        <main className="mx-auto w-full max-w-2xl px-5 pb-12 pt-10 sm:px-8 sm:pt-14">

          {/* Page Heading */}
          <div className="mb-9">
            <div className="mb-5 grid size-14 place-items-center rounded-2xl border border-indigo-400/20 bg-gradient-to-br from-indigo-500/20 to-violet-500/10 text-indigo-400 shadow-[0_0_35px_rgba(99,102,241,0.15)]">
              <Bot size={26} strokeWidth={1.7} />
            </div>

            <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
              Create An Agent
            </h1>
            <p className="mt-2 text-sm text-zinc-400">
              Configure your AI agent and define what it can do.
            </p>
          </div>
          {/* Agent Form */}
          <form
            onSubmit={handleSubmit}
            className={`space-y-7 rounded-3xl p-5 sm:p-7 ${darkpanel}`}
          >

            {/* Basic Information */}
            <section className="space-y-5">

              {/* Agent Name */}
              <div>
                <label
                  htmlFor="agent-name"
                  className="mb-2 block text-xs font-medium text-zinc-300"
                >
                  Agent Name
                </label>

                <Input
                  id="agent-name"
                  name="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Research Assistant"
                  maxLength={100}
                  required
                  className={`h-11 ${fieldcls}`}
                />
              </div>

              {/* Instructions */}
              <div>
                <label
                  htmlFor="instructions"
                  className="mb-2 block text-xs font-medium text-zinc-300"
                >
                  Instructions
                </label>

                <Textarea
                  id="instructions"
                  name="instructions"
                  value={instructions}
                  onChange={(e) => setInstructions(e.target.value)}
                  placeholder="Describe what your agent should do, its role, and how it should respond..."
                  maxLength={2000}
                  required
                  className={`${fieldcls} min-h-32 resize-y`}
                />
              </div>

              {/* Knowledge Base */}
              <div>
                <label
                  htmlFor="knowledge-base"
                  className="mb-2 block text-xs font-medium text-zinc-300"
                >
                  Knowledge Base
                  <span className="ml-2 text-zinc-500">
                    (Optional)
                  </span>
                </label>

                <Textarea
                  id="knowledge-base"
                  name="knowledgeBase"
                  value={knowledgeBase}
                  onChange={(e) => setKnowledgeBase(e.target.value)}
                  placeholder="Add additional context or knowledge for your agent..."
                  maxLength={5000}
                  className={`${fieldcls} min-h-28 resize-y`}
                />
              </div>

            </section>

            {/* Available Tools */}
            <section className="space-y-4">

              <div>
                <h2 className="text-sm font-semibold text-zinc-200">
                  Available Tools
                </h2>

                <p className="mt-1 text-xs text-zinc-500">
                  Select the tools your agent can access.
                </p>
              </div>

              <div className="grid gap-3">

                {availabletools.map((tool) => {
                  const Icon = tool.icon;

                  return (
                    <label
                      key={tool.id}
                      className="flex cursor-pointer items-center gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-4 transition hover:border-indigo-400/30 hover:bg-white/[0.06]"
                    >
                      <input
                        type="checkbox"
                        name="tools"
                        value={tool.id}
                        checked={selectedTools.includes(tool.id)}
                        onChange={() => handleToolChange(tool.id)}
                        className="size-4 accent-indigo-500"
                      />
                      <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-indigo-400/20 bg-indigo-500/10 text-indigo-400">
                        <Icon size={19} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-medium text-zinc-200">
                          {tool.name}
                        </span>

                        <span className="mt-1 block text-xs text-zinc-500">
                          {tool.description}
                        </span>
                      </span>
                    </label>
                  );
                })}

              </div>

            </section>

            {/* Submit */}
            <div className="flex justify-end border-t border-white/10 pt-5">

              <Button
                type="submit"
                className="h-11 rounded-xl bg-indigo-600 px-6 text-sm font-medium text-white transition hover:bg-indigo-500"
              >
                <Bot size={16} className="mr-2" />
                Create Agent
              </Button>

            </div>

          </form>

        </main>
      </div>
    </div>
  );
};

export default CreateAgents;
