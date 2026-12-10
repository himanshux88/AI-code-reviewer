import { llm } from "./client";
import { z } from "zod";
import { PromptTemplate } from "@langchain/core/prompts";

export const ExplanationSchema = z.object({
  problem: z.string().describe("Why the AI thinks this is dangerous or problematic"),
  impact: z.string().describe("The potential impact if left unaddressed"),
  exampleExploit: z.string().nullable().describe("An example exploit or failure case, or null if not applicable."),
  improvedCode: z.string().describe("The suggested fix as a markdown code snippet"),
  owaspReference: z.string().nullable().describe("Applicable OWASP reference or general best practice link, or null if none applies."),
  confidence: z.enum(["High", "Medium", "Low"]).describe("Confidence level of this finding"),
});

export type DetailedExplanation = z.infer<typeof ExplanationSchema>;

const EXPLAIN_PROMPT = `
You are a Senior Security & Performance Engineer.
A preliminary code review flagged the following issue in a Pull Request:

Title: {title}
File: {file}
Line: {line}
Reviewer Category: {reviewer}
Initial Suggestion: {suggestion}

Your task is to provide a deep, highly detailed explanation of this issue.
Expand on the problem, explain the potential impact, provide an example exploit or edge case (if applicable), give the fully improved code snippet, and cite an OWASP or best practice reference if relevant.

Return the result as a strictly formatted JSON object. Include every schema field. Use null for exampleExploit when no exploit or failure case applies, and null for owaspReference when no relevant reference applies. Do not omit either field.
`;

export async function generateDetailedExplanation(finding: any): Promise<DetailedExplanation> {
  const prompt = PromptTemplate.fromTemplate(EXPLAIN_PROMPT);
  const formattedPrompt = await prompt.format({
    title: finding.title || "Unknown Issue",
    file: finding.file || "Unknown File",
    line: finding.line?.toString() || "Unknown Line",
    reviewer: finding.reviewer || "General Reviewer",
    suggestion: finding.suggestion || "No initial suggestion provided."
  });

  const structuredLlm = llm.withStructuredOutput(ExplanationSchema, { name: "detailed_explanation" });
  const response = await structuredLlm.invoke(formattedPrompt);
  
  return response as DetailedExplanation;
}
