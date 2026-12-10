import "dotenv/config";
import { setMaxListeners } from "events";
import { buildGraph } from "./core/graph/builder";
import app from "./server";

// Vercel auto-detects src/index.ts as the Express entry and bundles it to
// /var/task/index.js. That file must export the app. Do not run the graph here:
// a top-level main() starts a review during cold start and then exits with
// "No exports found".
export default app;

setMaxListeners(20);

async function main() {
  console.log("Starting minimal LangGraph MVP...");

  const graph = buildGraph();
  const prUrl = process.argv[2] || "";

  const initialState = {
    prUrl: prUrl,
    diff: "",
    fileCategories: [],
    findings: [],
    summary: ""
  };

  try {
    const finalState = await graph.invoke(initialState);

    console.log("\n==============================================");
    console.log("             FINAL PR SUMMARY");
    console.log("==============================================\n");
    console.log(finalState.summary);
  } catch (error) {
    console.error("Graph execution failed:", error);
  }
}

const isCli =
  !process.env.VERCEL &&
  typeof require !== "undefined" &&
  require.main === module;
if (isCli) {
  void main();
}
