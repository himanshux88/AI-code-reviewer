import { AgentState } from "../state";
import { llm } from "../../llm/client";
import { STYLE_PROMPT } from "../../../prompts/style";

/**
 * Node: Style Reviewer
 * 
 * Runs in parallel with other reviewers. Examines the diff specifically for
 * code readability, naming conventions, and style consistency.
 */
export async function styleReviewNode(state: AgentState): Promise<Partial<AgentState>> {
  console.log("[styleReviewNode] Analyzing diff for readability and style...");

  const MAX_LLM_BYTES = 2500;
  const llmDiff = state.diff.length > MAX_LLM_BYTES ? state.diff.substring(0, MAX_LLM_BYTES) + "\n...[TRUNCATED]" : state.diff;
  const prompt = STYLE_PROMPT.replace("{diff}", llmDiff) + "\n\nOutput ONLY a valid JSON array of objects. Each object must have 'title', 'suggestion', 'file' (string or null), 'confidenceScore' (integer 0-100), and 'confidenceReason' (1 sentence explaining why this score was chosen). Do not invent confidence, base it on true certainty. Do not wrap in markdown blocks.";

  const result = await llm.invoke(prompt);
  
  let parsedFindings = [];
  try {
    const text = result.content.toString();
    console.log("[styleReviewNode] Raw LLM output:", text);
    const jsonStr = text.replace(/```json/g, "").replace(/```/g, "").trim();
    parsedFindings = JSON.parse(jsonStr);
  } catch (e) {
    console.error("[styleReviewNode] Failed to parse JSON, returning empty findings.", e);
  }

  const mappedFindings = parsedFindings.map((f: any) => ({
    ...f,
    reviewer: "Style"
  }));

  return { findings: mappedFindings };
}
