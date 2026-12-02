
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeft,
  Bot,
  Workflow,
  Plus,
  Search,
  Calculator,
  Globe,
  RefreshCw,
  AlertCircle,
  ArrowUpRight,
  Wrench,
  Sparkles,
  Trash2,
} from "lucide-react";

import { deleteAgent, getAgents } from "@/utils/agents";

interface Agent {
  _id?: string;
  name: string;
  knowledgebase: string;
  tools: string[];
  instructions: string;
}

// Tool Icons
const toolIcons: Record<string, typeof Calculator> = {
  calculator: Calculator,
  "web-search": Globe,
};

// Shared Styles
const glassPanel =
  "border border-white/10 bg-white/[0.04] shadow-[0_0_35px_rgba(99,102,241,0.08)] backdrop-blur-xl";

const Agents = () => {
  const [agents, setAgents] = useState<Agent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Fetch Agents
  const fetchAgents = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const response = await getAgents();
      console.log(response)

      // Assuming API returns an array of agents
      setAgents(response);
    } catch (err) {
      console.error("Error fetching agents:", err);
      setError("Unable to load your agents. Please try again.");
    } finally {
      setLoading(false);
    }
  }, []);
  const deleteagent = useCallback(async (agentId: string) => {
  try {
    setLoading(true);
    await deleteAgent(agentId);
    setError("");

    await fetchAgents();

  } catch (err) {
    setError("Unable to delete the agent. Please try again.");
  } finally {
    setLoading(false);
  }
}, [fetchAgents]);

  useEffect(() => {
    fetchAgents();
  }, [fetchAgents]);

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
            Back to chat
          </Link>

        </header>

        {/* Main Content */}
        <main className="mx-auto w-full max-w-6xl px-5 pb-16 pt-10 sm:px-8 sm:pt-14">

          {/* Page Heading */}
          <div className="mb-10 flex flex-col justify-between gap-6 sm:flex-row sm:items-end">

            <div>
              <div className="mb-4 flex items-center gap-2">
                <span className="grid size-10 place-items-center rounded-xl border border-indigo-400/20 bg-indigo-500/10 text-indigo-400">
                  <Bot size={21} />
                </span>

                <span className="text-xs font-medium uppercase tracking-[0.2em] text-indigo-300">
                  Workspace
                </span>
              </div>

              <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
                Your Agents
              </h1>

              <p className="mt-2 max-w-lg text-sm leading-6 text-zinc-400">
                Manage your AI agents, explore their capabilities, and
                build intelligent workflows.
              </p>
            </div>

            <Link
              to="/agent/new"
              className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 text-sm font-medium text-white shadow-lg shadow-indigo-500/20 transition hover:bg-indigo-500"
            >
              <Plus size={17} />
              Create Agent
            </Link>

          </div>

          {/* Stats */}
          <div className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-3">

            <div className={`rounded-2xl p-5 ${glassPanel}`}>
              <div className="mb-3 flex items-center justify-between">
                <span className="text-sm text-zinc-400">
                  Total Agents
                </span>
                <Bot size={19} className="text-indigo-400" />
              </div>

              <p className="text-2xl font-semibold tabular-nums">
                {loading ? "--" : agents.length}
              </p>
            </div>

            <div className={`rounded-2xl p-5 ${glassPanel}`}>
              <div className="mb-3 flex items-center justify-between">
                <span className="text-sm text-zinc-400">
                  Available Tools
                </span>
                <Wrench size={19} className="text-violet-400" />
              </div>

              <p className="text-2xl font-semibold tabular-nums">
                {loading
                  ? "--"
                  : new Set(agents.flatMap((agent) => agent.tools || [])).size}
              </p>
            </div>

            <div className={`rounded-2xl p-5 ${glassPanel}`}>
              <div className="mb-3 flex items-center justify-between">
                <span className="text-sm text-zinc-400">
                  Workspace
                </span>
                <Sparkles size={19} className="text-cyan-400" />
              </div>

              <p className="text-sm font-semibold text-emerald-400">
                Ready to build
              </p>
            </div>

          </div>

          {/* Agents Section Header */}
          <div className="mb-5 flex items-center justify-between">

            <div>
              <h2 className="text-lg font-semibold">
                All Agents
              </h2>

              <p className="mt-1 text-xs text-zinc-500">
                Your collection of intelligent assistants
              </p>
            </div>

            <button
              onClick={fetchAgents}
              disabled={loading}
              className="flex items-center gap-2 rounded-lg border border-white/10 bg-white/[0.04] px-3 py-2 text-xs text-zinc-300 transition hover:bg-white/10 disabled:opacity-50"
            >
              <RefreshCw
                size={14}
                className={loading ? "animate-spin" : ""}
              />
              Refresh
            </button>

          </div>

          {/* Loading State */}
          {loading && (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3].map((item) => (
                <div
                  key={item}
                  className={`animate-pulse rounded-2xl p-5 ${glassPanel}`}
                >
                  <div className="mb-5 size-11 rounded-xl bg-white/10" />
                  <div className="mb-3 h-4 w-1/2 rounded bg-white/10" />
                  <div className="mb-2 h-3 w-full rounded bg-white/5" />
                  <div className="h-3 w-3/4 rounded bg-white/5" />
                  <div className="mt-6 h-8 w-24 rounded-lg bg-white/10" />
                </div>
              ))}
            </div>
          )}

          {/* Error State */}
          {!loading && error && (
            <div className={`rounded-2xl p-8 text-center ${glassPanel}`}>
              <AlertCircle
                size={30}
                className="mx-auto mb-3 text-red-400"
              />

              <h3 className="font-semibold">
                Something went wrong
              </h3>

              <p className="mt-2 text-sm text-zinc-400">
                {error}
              </p>

              <button
                onClick={fetchAgents}
                className="mt-5 rounded-xl bg-indigo-600 px-5 py-2 text-sm font-medium hover:bg-indigo-500"
              >
                Try Again
              </button>
            </div>
          )}

          {/* Empty State */}
          {!loading && !error && agents.length === 0 && (
            <div className={`rounded-3xl px-6 py-16 text-center ${glassPanel}`}>

              <div className="mx-auto mb-5 grid size-16 place-items-center rounded-2xl border border-indigo-400/20 bg-indigo-500/10 text-indigo-400">
                <Bot size={30} />
              </div>

              <h3 className="text-lg font-semibold">
                No agents yet
              </h3>

              <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-zinc-400">
                You haven't created any AI agents yet. Start by creating
                your first intelligent assistant.
              </p>

              <Link
                to="/create-agent"
                className="mt-6 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-medium transition hover:bg-indigo-500"
              >
                <Plus size={16} />
                Create your first agent
              </Link>

            </div>
          )}

          {/* Agents Grid */}
          {!loading && !error && agents.length > 0 && (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">

              {agents.map((agent, index) => (

                <div
                  key={agent._id || index}
                  className={`group flex flex-col rounded-2xl p-5 transition duration-300 hover:-translate-y-1 hover:border-indigo-400/30 hover:bg-white/[0.06] ${glassPanel}`}
                >

                  {/* Card Header */}
                 {/* Card Header */}
<div className="mb-5 flex items-start justify-between">

  <div className="grid size-11 place-items-center rounded-xl border border-indigo-400/20 bg-indigo-500/10 text-indigo-400 transition group-hover:bg-indigo-500/20">
    <Bot size={22} />
  </div>

  <div className="flex items-center gap-2">

    <span className="rounded-full border border-emerald-400/20 bg-emerald-400/10 px-2.5 py-1 text-[10px] font-medium text-emerald-400">
      Configured
    </span>

    <button
      type="button"
      onClick={() => agent._id && deleteagent(agent._id)}
      disabled={loading}
      className="grid size-8 place-items-center rounded-lg border border-red-400/20 bg-red-400/5 text-red-400 transition hover:bg-red-500/20 hover:text-red-300 disabled:opacity-50"
      title="Delete Agent"
    >
      <Trash2 size={15} />
    </button>

  </div>

</div>

                  {/* Agent Information */}
                  <h3 className="text-base font-semibold tracking-tight text-white">
                    {agent.name}
                  </h3>

                  <p className="mt-2 line-clamp-3 min-h-[60px] text-sm leading-5 text-zinc-400">
                    {agent.instructions || "No instructions provided."}
                  </p>

                  {/* Tools */}
                  <div className="mt-5 border-t border-white/10 pt-4">

                    <div className="mb-3 flex items-center gap-2 text-xs font-medium text-zinc-400">
                      <Wrench size={13} />
                      Enabled Tools
                    </div>

                    <div className="flex flex-wrap gap-2">

                      {agent.tools?.length > 0 ? (
                        agent.tools.map((tool) => {
                          const Icon = toolIcons[tool] || Wrench;

                          return (
                            <span
                              key={tool}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1.5 text-xs text-zinc-300"
                            >
                              <Icon size={12} />
                              {tool}
                            </span>
                          );
                        })
                      ) : (
                        <span className="text-xs text-zinc-500">
                          No tools enabled
                        </span>
                      )}

                    </div>
                  </div>

                  {/* Footer */}
                  <div className="mt-auto flex items-center justify-between border-t border-white/10 pt-4 mt-5">

                    <span className="text-xs text-zinc-500">
                      AI Assistant
                    </span>

                    <button
                      type="button"
                      className="flex items-center gap-1.5 text-xs font-medium text-indigo-400 transition hover:text-indigo-300"
                      onClick={() => console.log("Selected agent:", agent)}
                    >
                      View Agent
                      <ArrowUpRight size={14} />
                    </button>

                  </div>

                </div>

              ))}

            </div>
          )}

        </main>
      </div>
    </div>
  );
};

export default Agents;
