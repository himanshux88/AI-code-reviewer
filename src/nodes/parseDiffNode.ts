import { GraphState, GraphStateUpdate } from '../core/graph/state';

/**
 * Node 2: Parse Diff Node
 * Purpose: Takes a raw unified diff string and splits it into individual
 * file patches. Additionally, it calculates the 'absolute line to patch position'
 * mapping required by the GitHub API for posting inline review comments.
 */
export const parseDiffNode = async (state: GraphState): Promise<GraphStateUpdate> => {
  const { diffs } = state;
  const errors: { failedNode: string; reason: string }[] = [];

  try {
    if (diffs.length !== 1 || diffs[0].file !== 'raw_patch') {
      throw new Error('Expected raw patch in diffs array');
    }

    const rawPatch = diffs[0].patch;
    // We add lineMapping to the payload shape, even if not explicitly in state.ts Annotation typing
    const parsedDiffs: { file: string; patch: string; category: string; lineMapping?: Record<number, number> }[] = [];

    const fileChunks = rawPatch.split('diff --git');
    
    for (const chunk of fileChunks) {
      if (!chunk.trim()) continue;

      const match = chunk.match(/a\/(.*?)\\s+b\\//);
      const filename = match ? match[1] : 'unknown_file';
      const patch = \`diff --git\${chunk}\`;

      // Calculate absolute line -> github diff position mapping
      const lineMapping: Record<number, number> = {};
      let currentAbsoluteLine = 0;
      let diffPosition = 0; // Position is 1-indexed from the first @@ line in the patch
      let inHunk = false;

      // Extract the actual patch body after the file headers
      const patchLines = patch.split('\\n');
      let hunkStartIdx = patchLines.findIndex(l => l.startsWith('@@'));
      
      if (hunkStartIdx !== -1) {
        for (let i = hunkStartIdx; i < patchLines.length; i++) {
          const line = patchLines[i];
          diffPosition++; // GitHub position increments for every line in the hunk
          
          if (line.startsWith('@@')) {
            inHunk = true;
            const matchParams = line.match(/\\+([0-9]+)/);
            if (matchParams) currentAbsoluteLine = parseInt(matchParams[1], 10);
            continue;
          }
          
          if (inHunk) {
            if (line.startsWith('+')) {
              lineMapping[currentAbsoluteLine] = diffPosition;
              currentAbsoluteLine++;
            } else if (line.startsWith(' ')) {
              lineMapping[currentAbsoluteLine] = diffPosition;
              currentAbsoluteLine++;
            }
            // Deletions '-' do not advance the new absolute line counter
          }
        }
      }

      parsedDiffs.push({
        file: filename,
        patch,
        category: 'unclassified',
        lineMapping
      });
    }

    return { diffs: parsedDiffs as any };

  } catch (error: any) {
    errors.push({ failedNode: 'parseDiffNode', reason: error.message });
    return { errors };
  }
};
