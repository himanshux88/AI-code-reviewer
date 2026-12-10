import { z } from 'zod';

// Zod schema for environment variables
export const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  GOOGLE_API_KEY: z.string().min(1),
  DATABASE_URL: z.string().url().optional(),
});

export const env = envSchema.parse(process.env);
