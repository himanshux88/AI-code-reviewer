import { GraphState, GraphStateUpdate } from '../core/graph/state';

/**
 * In LangGraph, this node itself might just be a no-op that the graph pauses BEFORE executing,
 * or pauses inside. We will return state as-is, the pause happens at the orchestration layer.
 */
export const humanApprovalNode = async (state: GraphState): Promise<GraphStateUpdate> => {
  // Execution is paused here by LangGraph checkpointer interrupt
  console.log('--- WAITING FOR HUMAN APPROVAL ---');
  return { status: 'completed' };
};
