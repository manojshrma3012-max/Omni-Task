
import { MCPAdapter } from "@langchain/mcp-adapters";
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

export const getMCPTools = async () => {
    const tools = await adapter.listTools();

    console.log("MCP tools connected:");
    console.log(tools.map((t) => t.name));

    return tools;
};

export const closeMCP = async () => {
    await adapter.close();
};
