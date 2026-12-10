import { GraphState, GraphStateUpdate } from '../core/graph/state';

/**
 * Posts the final summary back to the GitHub PR.
 * In a real scenario, this node transforms absolute lines into diff positions using lineMapping.
 */
export const postReviewNode = async (state: GraphState): Promise<GraphStateUpdate> => {
  const { finalSummary, aggregatedFindings, diffs, prUrl } = state;
  const errors = [];

  try {
    // Compile inline comments for the GitHub API using the line mapping
    const inlineComments = aggregatedFindings
      .filter(f => f.line) // Only inline comments
      .map(f => {
        // Find the corresponding file's line mapping
        const diffData = diffs.find(d => d.file === f.file) as any;
        let position = undefined;

        if (diffData && diffData.lineMapping) {
          position = diffData.lineMapping[f.line!];
        }

        return {
          path: f.file,
          position: position, // The required GitHub patch position
          body: \`**\${f.severity}**: \${f.title}\\n\\n\${f.suggestion}\`
        };
      });

    if (!prUrl) {
      console.log('\\n--- [MOCK GITHUB POST] ---');
      console.log('Main Review Comment:');
      console.log(finalSummary);
      console.log('\\nInline Comments:');
      console.log(JSON.stringify(inlineComments, null, 2));
      console.log('----------------------------\\n');
    } else {
      console.log(\`Posting review to \${prUrl}...\`);
      // await octokit.rest.pulls.createReview({ body: finalSummary, comments: inlineComments })
    }
  } catch (error: any) {
    errors.push({ failedNode: 'postReviewNode', reason: error.message });
  }

  return errors.length > 0 ? { errors, status: 'failed' } : { status: 'completed' };
};
