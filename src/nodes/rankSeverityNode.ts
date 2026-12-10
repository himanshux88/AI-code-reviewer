import { GraphState, GraphStateUpdate } from '../core/graph/state';

/**
 * Sorts findings by severity and filters out low confidence ones.
 */
export const rankSeverityNode = async (state: GraphState): Promise<GraphStateUpdate> => {
  const { aggregatedFindings, userPreferences } = state;
  const minConfidence = userPreferences.minConfidence || 0.5;

  const severityWeights: Record<string, number> = {
    'Critical': 5,
    'High': 4,
    'Medium': 3,
    'Low': 2,
    'Suggestion': 1
  };

  const ranked = aggregatedFindings
    .filter(f => f.confidence >= minConfidence)
    .sort((a, b) => {
      return (severityWeights[b.severity] || 0) - (severityWeights[a.severity] || 0);
    });

  return { aggregatedFindings: ranked };
};
