import { AgentState } from "../state";

/**
 * Node 2: Classify Diff
 * 
 * This node scans the raw string diff to figure out what types of files were changed.
 * Based on this classification, LangGraph's conditional edges will later decide
 * which parallel reviewers to wake up and run.
 */
export async function classifyNode(state: AgentState): Promise<Partial<AgentState>> {
  const categories = new Set<string>();
  
  // A very simple heuristic to demonstrate routing logic in LangGraph.
  // We scan the diff text for file extensions.
  if (state.diff.includes(".tsx") || state.diff.includes(".jsx") || state.diff.includes(".css")) {
    categories.add("frontend");
  }
  
  if (state.diff.includes(".ts") || state.diff.includes(".js") || state.diff.includes(".py") || state.diff.includes(".go")) {
    // If it's a TS/JS file that isn't TSX/JSX, we assume it's backend/logic for this MVP
    categories.add("backend");
  }

  if (state.diff.includes("schema.prisma") || state.diff.includes(".sql")) {
    categories.add("database");
  }
  
  // Fallback if nothing matched
  if (categories.size === 0) {
    categories.add("unknown");
  }

  const fileCategories = Array.from(categories);
  console.log(`[classifyNode] Detected categories: ${fileCategories.join(", ")}`);
  
  // Return the new categories to be merged into GraphState
  return {
    fileCategories
  };
}
