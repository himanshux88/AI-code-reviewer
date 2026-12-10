import { GraphState, GraphStateUpdate, Finding } from '../core/graph/state';

/**
 * Node 4: Static Analysis Node
 * Purpose: Runs deterministic tooling (like ESLint, TSC) and formats their
 * outputs into our uniform Zod FindingSchema. Runs in parallel with LLMs.
 */
export const staticAnalysisNode = async (state: GraphState): Promise<GraphStateUpdate> => {
  const { diffs } = state;
  const staticAnalysisResults: Finding[] = [];
  const errors: { failedNode: string; reason: string }[] = [];

  try {
    // Iterate through diffs and run fast local linters.
    // We mock finding a syntax error to demonstrate the Finding output structure.
    for (const diff of diffs) {
      if (diff.category === 'Frontend' || diff.category === 'General Logic') {
        // Mocking a linter finding
        if (diff.patch.includes('console.log')) {
          staticAnalysisResults.push({
            title: 'No console.log allowed',
            severity: 'Low',
            confidence: 1.0, // Linters are highly confident
            file: diff.file,
            line: 4, // Mock line
            suggestion: 'Remove console.log statements before committing to production.'
          });
        }
      }
    }
  } catch (error: any) {
    errors.push({ failedNode: 'staticAnalysisNode', reason: error.message });
  }

  if (errors.length > 0) {
    return { staticAnalysisResults, errors };
  }

  return { staticAnalysisResults };
};
