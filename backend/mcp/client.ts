
import { MCPAdapter } from "@langchain/mcp-adapters";
import type { DynamicStructuredTool } from "@langchain/core/tools";
import path from "node:path";
import { fileURLToPath } from "node:url";

const filename = fileURLToPath(import.meta.url);
const dirpath = path.dirname(filename);

const adapter = new MCPAdapter({
    servers: {
        automate: {
            transport: "stdio",
            command: "npx",
            args: ["-y", "tsx", path.join(dirpath, "server.ts")],
            mode: "legacy"
        }
    }
});

let cachedToolsPromise: Promise<DynamicStructuredTool[]> | null = null;

/**
 * Fetch available MCP tools with single-flight Promise caching.
 *
 * NOTE: Currently all MCP tools are global (single stdio server using
 * server-level TAVILY_API_KEY). The optional `_userId` parameter is the
 * boundary for future user-specific MCP servers/credentials so callers
 * do not need to assume global access.
 */
export const getMCPTools = async (
    _userId?: string
): Promise<DynamicStructuredTool[]> => {
    if (!cachedToolsPromise) {
        const discoveryPromise: Promise<DynamicStructuredTool[]> = adapter
            .listTools()
            .then((tools) => {
                console.log("MCP tools connected:");
                console.log(tools.map((t) => t.name));
                return tools;
            })
            .catch((error) => {
                // Only evict this exact failed promise so retries can recover.
                if (cachedToolsPromise === discoveryPromise) {
                    cachedToolsPromise = null;
                }
                throw error;
            });

        cachedToolsPromise = discoveryPromise;
    }

    return cachedToolsPromise;
};

export const closeMCP = async (): Promise<void> => {
    cachedToolsPromise = null;
    await adapter.close();
};
