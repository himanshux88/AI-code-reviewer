// Standardized node for handling human interrupts/approvals
import { GraphState } from '../core/graph/state';

export const humanInLoopNode = async (state: GraphState): Promise<Partial<GraphState>> => {
  // Pause execution and wait for human input
  return state;
};
