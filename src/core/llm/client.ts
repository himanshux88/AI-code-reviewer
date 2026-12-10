import { ChatOpenAI } from "@langchain/openai";
import { z } from "zod";
import dotenv from "dotenv";

dotenv.config();

/**
 * Simplified LLM Client for the LangGraph MVP.
 * 
 * Uses OpenRouter to avoid rate limits. Ensure process.env.OPENROUTER_API_KEY is set.
 */
export const llm = new ChatOpenAI({
  modelName: "tencent/hy3:free",
  temperature: 0.1,
  apiKey: process.env.OPENROUTER_API_KEY,
  configuration: {
    baseURL: "https://openrouter.ai/api/v1",
  }
});

/**
 * Zod schema matching the MinimalFinding interface in GraphState.
 * We will use this with llm.withStructuredOutput() in our reviewer nodes
 * to guarantee that Gemini returns perfectly formatted JSON.
 */
export const FindingSchema = z.object({
  title: z.string().describe("A short, descriptive title of the issue"),
  suggestion: z.string().describe("Detailed explanation of how to fix the issue"),
  file: z.string().optional().describe("The file path where the issue occurs, if applicable"),
});

export const ReviewOutputSchema = z.object({
  findings: z.array(FindingSchema)
});
