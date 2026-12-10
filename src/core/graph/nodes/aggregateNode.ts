import { AgentState } from "../state";
import { isModelRateLimitError, llm } from "../../llm/client";

/**
 * Node: Aggregate Findings
 * 
 * Runs after all parallel reviewers have completed (Fan-in).
 * Takes the massive array of findings and asks the LLM to write a 
 * friendly, cohesive Markdown summary for the pull request.
 */
function rateLimitedReviewers(state: AgentState): string[] {
  return state.timeline.filter((metric) => metric.status === "Rate limited").map((metric) => metric.node);
}

function summaryFromFindings(state: AgentState): string {
  const limited = rateLimitedReviewers(state);
  const limitedNote = limited.length
    ? `\n\n${limited.join(", ")} did not finish because the free model pool was rate-limited. Run the review again in a minute for those sections.`
    : "";

  if (state.findings.length === 0) {
    if (limited.length) {
      return `The review could not reach a model. ${limited.join(", ")} hit an upstream rate limit on the free OpenRouter pool. Wait a minute and run the review again.`;
    }
    return "Looks good to me! No issues found.";
  }

  const lines = state.findings.map((finding) =>
    `- **[${finding.reviewer}] ${finding.title}**${finding.file ? ` (\`${finding.file}\`)` : ""}\n  ${finding.suggestion}`
  );
  return `## Review findings\n\n${lines.join("\n\n")}${limitedNote}`;
}

export async function aggregateNode(state: AgentState): Promise<Partial<AgentState>> {
  console.log(`[aggregateNode] Aggregating ${state.findings.length} findings into a final summary...`);

  if (state.findings.length === 0) {
    return { summary: summaryFromFindings(state) };
  }

  // Format the structured findings into a string to inject into the prompt
  const findingsText = state.findings.map(f => `
- [${f.reviewer}] ${f.title} (File: ${f.file || 'unknown'})
  Suggestion: ${f.suggestion}
  `).join("\n");

  const prompt = `
You are the Lead Code Reviewer. 
Your parallel AI sub-agents have just finished reviewing a code diff.
Here are their findings:

${findingsText}

Your job is to synthesize these findings into a polished, highly professional, and encouraging "FINAL PR SUMMARY" markdown document.

Follow these strict formatting rules:
1. Start with a friendly, welcoming greeting thanking the author for the pull request.
2. Group the issues logically by category (e.g., Security, Logic, Style) using beautiful Markdown headers (like ### 🛡️ Security or ### 🧠 Logic).
3. Under each category, format each finding as a clear bullet point or sub-section, bolding the file name and the core issue.
4. If a finding is marked as 'Security', emphasize its importance.
5. Provide the 'Suggestion' clearly so the author knows exactly what to fix.
6. End with an encouraging closing statement.
7. Do NOT output raw JSON. Output only the final formatted Markdown.
  `;

  // We use standard invoke() here since we want a free-flowing markdown string, not structured JSON.
  try {
    const result = await llm.invoke(prompt);
    const limited = rateLimitedReviewers(state);
    const limitedNote = limited.length
      ? `\n\n---\n_${limited.join(", ")} did not finish because the free model pool was rate-limited. Run the review again in a minute for those sections._`
      : "";
    return {
      summary: result.content.toString() + limitedNote
    };
  } catch (error) {
    if (!isModelRateLimitError(error)) throw error;
    console.warn("[aggregateNode] Summary model was rate-limited. Returning findings directly.");
    return { summary: summaryFromFindings(state) };
  }
}
