import { ChatOpenAI } from "@langchain/openai";
import { z } from "zod";
import dotenv from "dotenv";

dotenv.config();

/**
 * OpenRouter client.
 *
 * The default model is a free variant. Free variants share an upstream pool, and
 * a headerless 429 from that pool is not retried by LangChain (it is classified
 * as capacity and thrown immediately). Each request therefore lists other free
 * models so OpenRouter can fail over inside the same call, and this client
 * retries that capacity error itself.
 *
 * OPENROUTER_API_KEY is required.
 * OPENROUTER_MODEL overrides the primary model.
 * OPENROUTER_FALLBACK_MODELS is a comma-separated free-model list tried after it.
 */
const primaryModel = process.env.OPENROUTER_MODEL || "google/gemma-4-26b-a4b-it:free";

const DEFAULT_FALLBACKS = [
  "nvidia/nemotron-3.5-lightning:free",
  "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free",
  "recursive/flint-v1.1:free",
];

function fallbackModels(): string[] {
  const configured = process.env.OPENROUTER_FALLBACK_MODELS;
  const source = configured
    ? configured.split(",").map((model) => model.trim()).filter(Boolean)
    : DEFAULT_FALLBACKS;
  return source.filter((model) => model !== primaryModel);
}

const llmClient = new ChatOpenAI({
  model: primaryModel,
  temperature: 0.1,
  // Capacity 429s are thrown by LangChain before this retry loop runs.
  // Network errors still get one internal retry; capacity retries are below.
  maxRetries: 1,
  apiKey: process.env.OPENROUTER_API_KEY,
  configuration: {
    baseURL: "https://openrouter.ai/api/v1",
  },
  modelKwargs: {
    models: fallbackModels(),
  },
});

const CAPACITY_RETRY_ATTEMPTS = 2;
const REQUEST_GAP_MS = 500;

export function isModelRateLimitError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const err = error as {
    status?: number;
    code?: number | string;
    lc_error_code?: string;
    rateLimitType?: string;
  };
  return (
    err.status === 429 ||
    err.code === 429 ||
    err.lc_error_code === "MODEL_RATE_LIMIT" ||
    err.rateLimitType === "capacity"
  );
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// One in-flight completion at a time. Parallel reviewer nodes otherwise hit
// the same exhausted free pool in the same millisecond.
let requestTail: Promise<void> = Promise.resolve();

function enqueue<T>(task: () => Promise<T>): Promise<T> {
  const run = requestTail.then(task, task);
  requestTail = run.then(
    () => delay(REQUEST_GAP_MS),
    () => delay(REQUEST_GAP_MS)
  );
  return run;
}

async function withCapacityRetry<T>(task: () => Promise<T>): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= CAPACITY_RETRY_ATTEMPTS; attempt++) {
    try {
      return await task();
    } catch (error) {
      lastError = error;
      const canRetry = isModelRateLimitError(error) && attempt < CAPACITY_RETRY_ATTEMPTS;
      if (!canRetry) throw error;
      const waitMs = 1000 * attempt;
      console.warn(
        `[llm] ${primaryModel} is rate-limited upstream (attempt ${attempt}/${CAPACITY_RETRY_ATTEMPTS}). Retrying in ${waitMs}ms.`
      );
      await delay(waitMs);
    }
  }
  throw lastError;
}

const invokeModel = llmClient.invoke.bind(llmClient);
llmClient.invoke = ((input: unknown, options?: unknown) =>
  enqueue(() => withCapacityRetry(() => invokeModel(input as never, options as never)))) as typeof llmClient.invoke;

export const llm = llmClient;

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
