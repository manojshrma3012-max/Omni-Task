import {MCPAdapter} from '@langchain/mcp-adapters'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const filename = fileURLToPath(import.meta.url)
const dirpath = path.dirname(filename)




const adapter = new MCPAdapter({
    servers: {
        automate: {
            command: "npx",
            args: ["tsx", path.join(dirpath, "server.ts")],
            mode: "legacy"
        }
    }
});