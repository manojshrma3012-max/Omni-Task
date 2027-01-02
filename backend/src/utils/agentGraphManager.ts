import crypto from "node:crypto";
import type { StructuredToolInterface } from "@langchain/core/tools";
import type { MongoDBSaver } from "@langchain/langgraph-checkpoint-mongodb";
import { getMCPTools } from "../../mcp/client.js";
import {
  initializeAgentGraph,
  type CompiledAgentGraph,
  type InitializeAgentGraphOptions,
} from "./agentgraph.js";

export interface AgentGraphConfig {
  _id: string | { toString(): string };
  userid: string | { toString(): string };
  instructions: string;
  knowledgebase?: string;
  tools: string[];
  configVersion?: number;
  updatedAt?: Date;
}

export type ToolResolver = (
  userId: string
) => Promise<StructuredToolInterface[]>;

export type GraphBuilder = (
  options: InitializeAgentGraphOptions
) => CompiledAgentGraph | Promise<CompiledAgentGraph>;

export interface AgentGraphManagerOptions {
  checkpointer: MongoDBSaver;
  getTools?: ToolResolver;
  buildGraph?: GraphBuilder;
}

interface CacheEntry {
  fingerprint: string;
  configVersion: number;
  promise: Promise<CompiledAgentGraph>;
}

/**
 * Normalize tool identifiers so frontend IDs like "web-search" match
 * MCP tool names like "web_search" consistently.
 */
export function normalizeToolName(name: string): string {
  return name.trim().toLowerCase().replace(/-/g, "_");
}

function toIdString(id: string | { toString(): string }): string {
  return typeof id === "string" ? id : id.toString();
}

export function computeConfigFingerprint(agent: AgentGraphConfig): string {
  const userId = toIdString(agent.userid);
  const configVersion = agent.configVersion ?? 1;
  const normalizedTools = Array.from(
    new Set((agent.tools ?? []).map(normalizeToolName).filter(Boolean))
  ).sort();

  const payload = JSON.stringify({
    userId,
    configVersion,
    instructions: agent.instructions ?? "",
    knowledgebase: agent.knowledgebase ?? "",
    tools: normalizedTools,
    updatedAt: agent.updatedAt ? agent.updatedAt.toISOString() : null,
  });

  return crypto.createHash("sha256").update(payload).digest("hex");
}

export function filterToolsForAgent(
  availableTools: StructuredToolInterface[],
  assignedToolNames: string[],
  agentId: string
): StructuredToolInterface[] {
  const assignedNormalized = new Set(
    (assignedToolNames ?? []).map(normalizeToolName).filter(Boolean)
  );

  if (assignedNormalized.size === 0) {
    return [];
  }

  const matched = availableTools.filter((tool) =>
    assignedNormalized.has(normalizeToolName(tool.name))
  );

  const matchedNormalized = new Set(
    matched.map((tool) => normalizeToolName(tool.name))
  );

  const missingTools = Array.from(assignedNormalized).filter(
    (name) => !matchedNormalized.has(name)
  );

  if (missingTools.length > 0) {
    console.warn(
      `[AgentGraphManager] Agent ${agentId} requested unavailable MCP tool(s): ${missingTools.join(", ")}`
    );
  }

  return matched;
}

export class AgentGraphManager {
  private readonly checkpointer: MongoDBSaver;
  private readonly getTools: ToolResolver;
  private readonly buildGraph: GraphBuilder;
  private readonly cache = new Map<string, CacheEntry>();

  constructor({
    checkpointer,
    getTools = getMCPTools,
    buildGraph = initializeAgentGraph,
  }: AgentGraphManagerOptions) {
    this.checkpointer = checkpointer;
    this.getTools = getTools;
    this.buildGraph = buildGraph;
  }

  private getCacheKey(userId: string, agentId: string): string {
    return `${userId}:${agentId}`;
  }

  getOrCreateGraph(agent: AgentGraphConfig): Promise<CompiledAgentGraph> {
    const userId = toIdString(agent.userid);
    const agentId = toIdString(agent._id);
    const configVersion = agent.configVersion ?? 1;
    const cacheKey = this.getCacheKey(userId, agentId);
    const fingerprint = computeConfigFingerprint(agent);

    const existing = this.cache.get(cacheKey);
    if (existing && existing.fingerprint === fingerprint) {
      return existing.promise;
    }

    // Start and store the initialization promise synchronously before any await
    // so concurrent requests share the exact same in-flight compilation.
    const initPromise: Promise<CompiledAgentGraph> = Promise.resolve()
      .then(async () => {
        const availableTools = await this.getTools(userId);
        const selectedTools = filterToolsForAgent(
          availableTools,
          agent.tools ?? [],
          agentId
        );

        const graphOptions: InitializeAgentGraphOptions = {
          checkpointer: this.checkpointer,
          tools: selectedTools,
          instructions: agent.instructions,
          ...(agent.knowledgebase !== undefined
            ? { knowledgebase: agent.knowledgebase }
            : {}),
        };

        return await this.buildGraph(graphOptions);
      })
      .catch((error) => {
        // Evict only if this promise is still the active entry, preventing a
        // late failure from a stale config from deleting a newer valid entry.
        const current = this.cache.get(cacheKey);
        if (current && current.promise === initPromise) {
          this.cache.delete(cacheKey);
        }
        throw error;
      });

    this.cache.set(cacheKey, {
      fingerprint,
      configVersion,
      promise: initPromise,
    });

    return initPromise;
  }

  invalidate(agentId: string, userId?: string): boolean {
    if (userId) {
      return this.cache.delete(this.getCacheKey(userId, agentId));
    }

    let removed = false;
    const suffix = `:${agentId}`;
    for (const key of Array.from(this.cache.keys())) {
      if (key.endsWith(suffix)) {
        this.cache.delete(key);
        removed = true;
      }
    }
    return removed;
  }

  has(agentId: string, userId?: string): boolean {
    if (userId) {
      return this.cache.has(this.getCacheKey(userId, agentId));
    }
    const suffix = `:${agentId}`;
    for (const key of this.cache.keys()) {
      if (key.endsWith(suffix)) {
        return true;
      }
    }
    return false;
  }

  clear(): void {
    this.cache.clear();
  }

  getStats(): { size: number; keys: string[] } {
    return {
      size: this.cache.size,
      keys: Array.from(this.cache.keys()),
    };
  }
}

export function createAgentGraphManager(
  options: AgentGraphManagerOptions
): AgentGraphManager {
  return new AgentGraphManager(options);
}
