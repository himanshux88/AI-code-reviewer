import { GraphState, GraphStateUpdate } from '../core/graph/state';

/**
 * Generates the final human-readable markdown summary from structured findings.
 */
export const generateSummaryNode = async (state: GraphState): Promise<GraphStateUpdate> => {
  const { aggregatedFindings, errors } = state;

  let report = '# AI Code Review Summary\n\n';

  if (errors.length > 0) {
    report += `> [!WARNING]\n> Encountered ${errors.length} system errors during review.\n\n`;
  }

  if (aggregatedFindings.length === 0) {
    report += '✅ No issues found! Your code looks great.\n';
    return { finalSummary: report };
  }

  const critical = aggregatedFindings.filter(f => ['Critical', 'High'].includes(f.severity));
  const other = aggregatedFindings.filter(f => !['Critical', 'High'].includes(f.severity));

  if (critical.length > 0) {
    report += '## 🚨 Critical & High Priority Issues\n\n';
    critical.forEach(f => {
      report += `### ${f.title} (${f.severity})\n`;
      report += `- **File:** `${f.file}`${f.line ? `:**${f.line}` : ''}\n`;
      report += `- **Confidence:** ${(f.confidence * 100).toFixed(0)}%\n\n`;
      report += `**Suggestion:**\n${f.suggestion}\n\n---\n\n`;
    });
  }

  if (other.length > 0) {
    report += '## 💡 General Findings & Suggestions\n\n';
    other.forEach(f => {
      report += `- **[${f.severity}] ${f.title}** (`${f.file}`): ${f.suggestion}\n`;
    });
  }

  return { finalSummary: report, status: 'approval_required' };
};
