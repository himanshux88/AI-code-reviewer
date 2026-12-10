import { ChatOpenAI } from "@langchain/openai";
import { z } from "zod";
import dotenv from "dotenv";

dotenv.config();

/**
 * Simplified LLM Client for the LangGraph MVP.
 *
 * Uses OpenRouter. OPENROUTER_API_KEY is required.
 * tencent/hy3:free was removed; set OPENROUTER_MODEL to override.
 * Paid drop-in for the old model: tencent/hy3
 */
const modelName = process.env.OPENROUTER_MODEL || "google/gemma-4-26b-a4b-it:free";

export const llm = new ChatOpenAI({
  modelName,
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
