import "dotenv/config";
import express from "express";
import cors from "cors";
import { setMaxListeners } from "events";
import { buildGraph } from "./core/graph/builder";

// Suppress Node's MaxListenersExceededWarning when making parallel LLM requests
setMaxListeners(20);

const app = express();
app.use(cors());
app.use(express.json());

const graph = buildGraph();

app.post("/api/analyze", async (req, res) => {
  const { prUrl } = req.body;
  if (!prUrl) {
    return res.status(400).json({ error: "prUrl is required" });
  }

  // Set up SSE headers
  res.writeHead(200, {
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache",
    "Connection": "keep-alive",
  });

  const sendEvent = (type: string, data: any) => {
    res.write(`event: ${type}\ndata: ${JSON.stringify(data)}\n\n`);
  };

  const initialState = {
    prUrl: prUrl,
    diff: "",
    fileCategories: [],
    findings: [],
    summary: "",
    timeline: []
  } as any;

  try {
    sendEvent("start", { message: "Starting analysis..." });
    
    // Use stream to get updates after each node finishes
    const stream = await graph.stream(initialState);
    let finalState = { ...initialState };

    for await (const chunk of stream) {
      const nodeName = Object.keys(chunk)[0];
      const nodeState = (chunk as any)[nodeName];
      
      // Manually merge delta into our tracked finalState
      if (nodeState.diff) finalState.diff = nodeState.diff;
      if (nodeState.summary) finalState.summary = nodeState.summary;
      if (nodeState.fileCategories) finalState.fileCategories = nodeState.fileCategories;
      if (nodeState.findings) {
        finalState.findings = finalState.findings.concat(nodeState.findings);
      }
      if (nodeState.timeline) {
        finalState.timeline = finalState.timeline.concat(nodeState.timeline);
      }

      sendEvent("node_complete", { node: nodeName, stateUpdate: nodeState });
    }

    sendEvent("complete", { finalState });
  } catch (error: any) {
    console.error("Graph execution failed:", error);
    sendEvent("error", { message: error.message || "Execution failed" });
  } finally {
    res.end();
  }
});
import { generateDetailedExplanation } from "./core/llm/explain";

app.post("/api/explain", async (req, res) => {
  try {
    const finding = req.body;
    if (!finding || !finding.title) {
      return res.status(400).json({ error: "finding is required" });
    }
    console.log(`[Explain API] Generating detailed explanation for: ${finding.title}`);
    const detailedExplanation = await generateDetailedExplanation(finding);
    return res.json(detailedExplanation);
  } catch (error: any) {
    console.error("[Explain API] Error:", error);
    return res.status(500).json({ error: error.message || "Failed to generate explanation" });
  }
});

// Vercel invokes this export. Bind a port only when this file is the local entry
// (`npm run serve`), not when src/index.ts imports it.
export default app;

const isDirectRun =
  !process.env.VERCEL &&
  typeof require !== "undefined" &&
  require.main === module;

if (isDirectRun) {
  const PORT = process.env.PORT || 3001;
  app.listen(PORT, () => {
    console.log(`Server listening on http://localhost:${PORT}`);
  });
}
