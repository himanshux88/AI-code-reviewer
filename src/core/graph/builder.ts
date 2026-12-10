import { StateGraph, START, END } from "@langchain/langgraph";
import { isModelRateLimitError } from "../llm/client";
import { GraphState, AgentState } from "./state";
import { fetchDiffNode } from "./nodes/fetchDiffNode";
import { classifyNode } from "./nodes/classifyNode";
import { securityReviewNode } from "./nodes/securityReviewNode";
import { logicReviewNode } from "./nodes/logicReviewNode";
import { styleReviewNode } from "./nodes/styleReviewNode";
import { aggregateNode } from "./nodes/aggregateNode";

/**
 * Conditional router that decides which parallel nodes to wake up.
 * Returning an array of node names triggers them to run in parallel!
 */
function routeReviewers(state: AgentState): string[] {
  const nodesToRun: string[] = [];

  // Always run security, style, and logic for this MVP demo
  nodesToRun.push("securityReviewNode");
  nodesToRun.push("styleReviewNode");
  nodesToRun.push("logicReviewNode");

  console.log(`[Router] Routing to: ${nodesToRun.join(", ")}`);
  return nodesToRun;
}

/**
 * Higher-order function to wrap a node and record its execution timeline metrics.
 */
const REVIEW_NODES = new Set(["Security Review", "Logic Review", "Style Review"]);

function isAbortError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const err = error as { name?: string; message?: string };
  return err.name === "AbortError" || /aborted/i.test(err.message ?? "");
}

function withTimeline(nodeName: string, nodeFn: (state: AgentState) => Promise<Partial<AgentState>>) {
  return async (state: AgentState): Promise<Partial<AgentState>> => {
    const start = Date.now();
    try {
      const result = await nodeFn(state);
      const end = Date.now();
      const metric = {
        node: nodeName,
        start,
        end,
        duration: end - start,
        status: "Completed"
      };
      
      const currentTimeline = result.timeline || [];
      return { ...result, timeline: currentTimeline.concat(metric) };
    } catch (error) {
      const end = Date.now();
      console.error(`[${nodeName}] Node failed after ${end - start}ms.`, error);
      // A thrown reviewer cancels the other in-flight reviewers. Keep a rate
      // limit on one node from aborting the rest of the graph.
      if (REVIEW_NODES.has(nodeName) && (isModelRateLimitError(error) || isAbortError(error))) {
        return {
          findings: [],
          timeline: [{
            node: nodeName,
            start,
            end,
            duration: end - start,
            status: "Rate limited"
          }]
        };
      }
      throw error;
    }
  };
}

/**
 * Builds and compiles the LangGraph workflow.
 */
export function buildGraph() {
  console.log("[GraphBuilder] Building LangGraph...");

  // 1. Initialize the graph with our custom state definition
  const builder = new StateGraph(GraphState) as any;

  // 2. Add all nodes to the graph (wrapped with timeline metrics)
  builder.addNode("fetchDiffNode", withTimeline("Fetch PR", fetchDiffNode));
  builder.addNode("classifyNode", withTimeline("Classify Diff", classifyNode));
  builder.addNode("securityReviewNode", withTimeline("Security Review", securityReviewNode));
  builder.addNode("logicReviewNode", withTimeline("Logic Review", logicReviewNode));
  builder.addNode("styleReviewNode", withTimeline("Style Review", styleReviewNode));
  builder.addNode("aggregateNode", withTimeline("Aggregation", aggregateNode));

  // 3. Define the linear flow at the start
  builder.addEdge(START, "fetchDiffNode");
  builder.addEdge("fetchDiffNode", "classifyNode");

  // 4. Define the Fan-Out using a conditional edge
  builder.addConditionalEdges(
    "classifyNode",
    routeReviewers,
    // Provide a mapping of the returned strings to the actual node names
    {
      securityReviewNode: "securityReviewNode",
      logicReviewNode: "logicReviewNode",
      styleReviewNode: "styleReviewNode"
    }
  );

  // 5. Define the Fan-In (all parallel nodes merge back into aggregateNode)
  // LangGraph handles the synchronization automatically. It waits for all 
  // active upstream nodes to finish before triggering aggregateNode.
  builder.addEdge("securityReviewNode", "aggregateNode");
  builder.addEdge("logicReviewNode", "aggregateNode");
  builder.addEdge("styleReviewNode", "aggregateNode");

  // 6. Finish the graph
  builder.addEdge("aggregateNode", END);

  // Compile the graph into an executable workflow
  return builder.compile();
}
