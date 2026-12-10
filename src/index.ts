import "dotenv/config";
import { setMaxListeners } from "events";
import { buildGraph } from "./core/graph/builder";

// Suppress Node's MaxListenersExceededWarning when making parallel LLM requests
setMaxListeners(20);

async function main() {
  console.log("Starting minimal LangGraph MVP...");

  // Compile the workflow
  const graph = buildGraph();

  // Grab the PR URL from the command line arguments (if provided)
  const prUrl = process.argv[2] || "";

  // We start the graph with an empty state. 
  const initialState = {
    prUrl: prUrl,
    diff: "",
    fileCategories: [],
    findings: [],
    summary: ""
  };

  try {
    // Execute the graph
    // We use invoke() to run the graph to completion.
    const finalState = await graph.invoke(initialState);
    
    console.log("\n==============================================");
    console.log("             FINAL PR SUMMARY");
    console.log("==============================================\n");
    console.log(finalState.summary);
    
  } catch (error) {
    console.error("Graph execution failed:", error);
  }
}

main();
