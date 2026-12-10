// Specific prompt templates required by individual nodes
import { PromptTemplate } from '@langchain/core/prompts';

export const analyzePrompt = PromptTemplate.fromTemplate(
  `Review the following code: {inputCode}`
);
