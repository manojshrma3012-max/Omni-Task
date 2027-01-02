import {TavilySearch} from '@langchain/tavily'
import dotenv from 'dotenv'
dotenv.config({ quiet: true })

export const tool = new TavilySearch({
    tavilyApiKey:process.env.TAVILY_API_KEY!,
    maxResults:3,
    topic:"general"
})

