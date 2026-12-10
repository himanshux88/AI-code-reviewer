import { GraphState, GraphStateUpdate, Finding } from '../core/graph/state';

/**
 * Merges all finding arrays from parallel nodes and deduplicates them.
 */
export const aggregateFindingsNode = async (state: GraphState): Promise<GraphStateUpdate> => {
  const { 
    staticAnalysisResults, 
    securityReview, 
    logicReview, 
    styleReview, 
    performanceReview, 
    bestPracticesReview 
  } = state;

  // Combine all findings
  const allFindings = [
    ...staticAnalysisResults,
    ...securityReview,
    ...logicReview,
    ...styleReview,
    ...performanceReview,
    ...bestPracticesReview
  ];

  // Basic deduplication based on file + line + severity
  const uniqueFindings = new Map<string, Finding>();
  for (const finding of allFindings) {
    const key = `${finding.file}:${finding.line || 0}:${finding.severity}`;
    // In a real scenario, you could use an LLM here to semantically deduplicate
    if (!uniqueFindings.has(key) || finding.confidence > uniqueFindings.get(key)!.confidence) {
      uniqueFindings.set(key, finding);
    }
  }

  return { aggregatedFindings: Array.from(uniqueFindings.values()) };
};
