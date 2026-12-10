// Feature-specific toolkits (LangChain Tools)
import { tool } from '@langchain/core/tools';
import { z } from 'zod';

export const webSearchTool = tool(
  async ({ query }) => { return `Results for ${query}`; },
  {
    name: 'web_search',
    description: 'Search the web for code references',
    schema: z.object({ query: z.string() })
  }
);
