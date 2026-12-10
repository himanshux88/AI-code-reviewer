// Zod schemas for structured LLM outputs
import { z } from 'zod';

export const AnalysisOutputSchema = z.object({
  issuesFound: z.number(),
  summary: z.string(),
});
