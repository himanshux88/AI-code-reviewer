import { GraphState, GraphStateUpdate } from '../core/graph/state';

export const errorRecoveryNode = async (state: GraphState): Promise<GraphStateUpdate> => {
  const { errors } = state;
  
  // Here we would analyze the errors to decide the next step.
  // For simplicity, if we have any errors, we just compile them into the final report and fail.
  
  const errorReport = \`### System Errors Encountered\\n\\n\` + 
    errors.map(e => \`- **\${e.failedNode}**: \${e.reason}\`).join('\\n');

  return { 
    finalReport: errorReport,
    status: 'failed'
  };
};
