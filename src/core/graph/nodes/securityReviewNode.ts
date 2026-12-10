import { AgentState } from "../state";
import { llm } from "../../llm/client";
import { SECURITY_PROMPT } from "../../../prompts/security";

/**
 * Node: Security Reviewer
 * 
 * Runs in parallel with other reviewers. Examines the diff specifically for
 * security vulnerabilities.
 */
export async function securityReviewNode(state: AgentState): Promise<Partial<AgentState>> {
  console.log("[securityReviewNode] Analyzing diff for vulnerabilities...");

  const MAX_LLM_BYTES = 2500;
  const llmDiff = state.diff.length > MAX_LLM_BYTES ? state.diff.substring(0, MAX_LLM_BYTES) + "\n...[TRUNCATED]" : state.diff;
  const prompt = SECURITY_PROMPT.replace("{diff}", llmDiff) + "\n\nOutput ONLY a valid JSON array of objects. Each object must have 'title', 'suggestion', 'file' (string or null), 'confidenceScore' (integer 0-100), and 'confidenceReason' (1 sentence explaining why this score was chosen). Do not invent confidence, base it on true certainty. Do not wrap in markdown blocks.";

  const result = await llm.invoke(prompt);
  
  let parsedFindings = [];
  try {
    const text = result.content.toString();
    console.log("[securityReviewNode] Raw LLM output:", text);
    const jsonStr = text.replace(/```json/g, "").replace(/```/g, "").trim();
    parsedFindings = JSON.parse(jsonStr);
  } catch (e) {
    console.error("[securityReviewNode] Failed to parse JSON, returning empty findings.", e);
  }

  // Tag each finding with the reviewer name before sending it to the global state
  const mappedFindings = parsedFindings.map((f: any) => ({
    ...f,
    reviewer: "Security"
  }));

  // LangGraph's reducer will array.concat() these findings with any other parallel node's findings!
  return { findings: mappedFindings };
}
