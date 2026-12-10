import "dotenv/config";
import express from "express";
import cors from "cors";
import { setMaxListeners } from "events";
import { buildGraph } from "./core/graph/builder";
import { generateDetailedExplanation } from "./core/llm/explain";

// Parallel LangChain requests can attach more than the default number of
// abort listeners. Keep Node's warning threshold high enough for this graph.
setMaxListeners(20);

const app = express();

const configuredOrigins = (process.env.CORS_ORIGINS || process.env.FRONTEND_URL || "")
  .split(",")
  .map((origin) => origin.trim().replace(/\/$/, ""))
  .filter(Boolean);

const localOrigins =
  process.env.NODE_ENV === "production"
    ? []
    : ["http://localhost:3002", "http://127.0.0.1:3002"];

const allowedOrigins = new Set([...configuredOrigins, ...localOrigins]);

app.use(
  cors({
    origin: (origin, callback) => {
      // Requests from server-to-server clients and local tools have no Origin.
      if (!origin || allowedOrigins.has(origin)) {
        return callback(null, true);
      }
      return callback(null, false);
    },
  })
);
app.use(express.json({ limit: "1mb" }));

const graph = buildGraph();

app.get("/health", (_req, res) => {
  res.status(200).json({ status: "ok", service: "ai-code-reviewer-api" });
});

app.post("/api/analyze", async (req, res) => {
  const { prUrl } = req.body;
  if (!prUrl) {
    return res.status(400).json({ error: "prUrl is required" });
  }

  // Keep the response open while LangGraph emits progress events.
  res.writeHead(200, {
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache, no-transform",
    Connection: "keep-alive",
    "X-Accel-Buffering": "no",
  });

  const sendEvent = (type: string, data: unknown) => {
    res.write(`event: ${type}\ndata: ${JSON.stringify(data)}\n\n`);
  };

  const initialState = {
    prUrl,
    diff: "",
    fileCategories: [],
    findings: [],
    summary: "",
    timeline: [],
  } as any;

  try {
    sendEvent("start", { message: "Starting analysis..." });

    const stream = await graph.stream(initialState);
    let finalState = { ...initialState };

    for await (const chunk of stream) {
      const nodeName = Object.keys(chunk)[0];
      const nodeState = (chunk as any)[nodeName];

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
  } catch (error: unknown) {
    console.error("Graph execution failed:", error);
    const message = error instanceof Error ? error.message : "Execution failed";
    sendEvent("error", { message });
  } finally {
    res.end();
  }
});

app.post("/api/explain", async (req, res) => {
  try {
    const finding = req.body;
    if (!finding || !finding.title) {
      return res.status(400).json({ error: "finding is required" });
    }

    console.log(`[Explain API] Generating detailed explanation for: ${finding.title}`);
    const detailedExplanation = await generateDetailedExplanation(finding);
    return res.json(detailedExplanation);
  } catch (error: unknown) {
    console.error("[Explain API] Error:", error);
    const message = error instanceof Error ? error.message : "Failed to generate explanation";
    return res.status(500).json({ error: message });
  }
});

// Vercel detects this exported Express app from src/server.ts.
// The listener is only started for local Node execution.
export default app;

const isDirectRun =
  !process.env.VERCEL &&
  typeof require !== "undefined" &&
  require.main === module;

if (isDirectRun) {
  const port = Number(process.env.PORT) || 3001;
  app.listen(port, () => {
    console.log(`Server listening on http://localhost:${port}`);
  });
}
