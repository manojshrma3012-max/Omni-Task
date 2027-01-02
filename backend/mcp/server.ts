import { McpServer } from "@modelcontextprotocol/server";
import {tool} from './config/tavily.js'
import { serveStdio, StdioServerTransport } from "@modelcontextprotocol/server/stdio";
import { z } from "zod";
const server = new McpServer({
    name: "Omni-Task",
    version: "1.0.0"
})
server.registerTool(
    "web_search",
    {
        description: "Searches the web for current information, tutorials, and news",

        inputSchema: {
            query: z.string().describe("The search query")
        }
    },
    async ({ query }) => {
        try {
            const results = await tool.invoke(query);

            return {
                content: [{
                    type: "text",
                    text: typeof results === "string"
                        ? results
                        : JSON.stringify(results, null, 2)
                }]
            };

        } catch (error) {
            console.error("Web search failed:", error);

            return {
                content: [{
                    type: "text",
                    text: "Web search failed."
                }],
                isError: true
            };
        }
    }
);

const main =async ()=>{
    const transport = new StdioServerTransport()
    await server.connect(transport)
    // Stdio MCP transport reserves stdout for JSON-RPC frames; log to stderr.
    console.error("mcp server started successfully")
}
main().catch((error)=>{
    console.error("mcp server error",error)
    process.exit(1)
})