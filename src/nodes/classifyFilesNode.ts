import { GraphState, GraphStateUpdate } from '../core/graph/state';

/**
 * Node 3: Classify Files Node
 * Purpose: Categorizes files into domains (Frontend, Backend, Database, Config, etc.)
 * based on file paths and extensions. This allows downstream nodes to filter 
 * which files they care about or use domain-specific prompts.
 */
export const classifyFilesNode = async (state: GraphState): Promise<GraphStateUpdate> => {
  const { diffs } = state;
  const errors: { failedNode: string; reason: string }[] = [];

  try {
    const classifiedDiffs = diffs.map(diff => {
      // Very simple heuristic-based classification
      let category = 'Unknown';
      const file = diff.file.toLowerCase();

      if (file.endsWith('.tsx') || file.endsWith('.jsx') || file.includes('components/')) {
        category = 'Frontend';
      } else if (file.endsWith('.css') || file.endsWith('.scss')) {
        category = 'Styling';
      } else if (file.includes('backend/') || file.includes('api/') || file.endsWith('controller.ts')) {
        category = 'Backend';
      } else if (file.endsWith('.sql') || file.endsWith('.prisma') || file.includes('schema')) {
        category = 'Database';
      } else if (file.endsWith('.json') || file.endsWith('.yml') || file.endsWith('.yaml') || file.includes('config')) {
        category = 'Config';
      } else if (file.endsWith('.ts') || file.endsWith('.js')) {
        category = 'General Logic';
      }

      return {
        ...diff,
        category
      };
    });

    return { diffs: classifiedDiffs };

  } catch (error: any) {
    errors.push({ failedNode: 'classifyFilesNode', reason: error.message });
    return { errors };
  }
};
