import { AgentState } from "../state";
import { llm } from "../../llm/client";
import { LOGIC_PROMPT } from "../../../prompts/logic";

/**
 * Node: Logic Reviewer
 * 
 * Runs in parallel with other reviewers. Examines the diff specifically for
 * business logic errors, edge cases, and functional bugs.
 */
export async function logicReviewNode(state: AgentState): Promise<Partial<AgentState>> {
  console.log("[logicReviewNode] Analyzing diff for functional bugs...");

  const MAX_LLM_BYTES = 2500;
  const llmDiff = state.diff.length > MAX_LLM_BYTES ? state.diff.substring(0, MAX_LLM_BYTES) + "\n...[TRUNCATED]" : state.diff;
  const prompt = LOGIC_PROMPT.replace("{diff}", llmDiff) + "\n\nOutput ONLY a valid JSON array of objects. Each object must have 'title', 'suggestion', 'file' (string or null), 'confidenceScore' (integer 0-100), and 'confidenceReason' (1 sentence explaining why this score was chosen). Do not invent confidence, base it on true certainty. Do not wrap in markdown blocks.";

  const result = await llm.invoke(prompt);
  
  let parsedFindings = [];
  try {
    const text = result.content.toString();
    console.log("[logicReviewNode] Raw LLM output:", text);
    // Strip markdown blocks if they exist
    const jsonStr = text.replace(/```json/g, "").replace(/```/g, "").trim();
    parsedFindings = JSON.parse(jsonStr);
  } catch (e) {
    console.error("[logicReviewNode] Failed to parse JSON, returning empty findings.", e);
  }

  const mappedFindings = parsedFindings.map((f: any) => ({
    ...f,
    reviewer: "Logic"
  }));

  return { findings: mappedFindings };
}
