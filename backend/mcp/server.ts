import { McpServer } from "@modelcontextprotocol/server";
import { serveStdio, StdioServerTransport } from "@modelcontextprotocol/server/stdio";
import { z } from "zod";
const server = new McpServer({
    name: "Omni-Task",
    version: "1.0.0"
})
server.registerTool(
    "add_numbers",
    {
        description: "Add two numbers together",

        inputSchema: z.object{
            query:z.string()
        }
    },
    async ({ query }) => {
       
        return {
            content: [
                {
                    type: "text",
                    text: `The sum is ${result}`
                }
            ]
        };
    }
);

const main =async ()=>{
    const transport = new StdioServerTransport()
    await server.connect(transport)
    console.log("mcp server started successfully")
}
main().catch((error)=>{
    console.error("mcp server error",error)
    process.exit(1)
})