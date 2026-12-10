"use client";

import { useState, useEffect } from "react";
import Hero from "@/components/Hero";
import LangGraphVisualizer from "@/components/LangGraphVisualizer";
import ProgressLogs from "@/components/ProgressLogs";
import ResultsDashboard from "@/components/ResultsDashboard";
import FindingCard, { Finding } from "@/components/FindingCard";
import { AnimatePresence, motion } from "framer-motion";
import { Loader2, XCircle, X } from "lucide-react";
import { apiUrl } from "@/lib/api";

export type ExecutionState = "idle" | "running" | "completed" | "error";

export interface LogEntry {
  id: string;
  time: string;
  message: string;
}

export interface NodeStatus {
  id: string;
  name: string;
  status: "pending" | "running" | "completed" | "error";
  timeMs?: number;
  startTime?: number;
  outputPreview?: any;
}

const INITIAL_NODES: NodeStatus[] = [
  { id: "fetchDiffNode", name: "Fetch Diff", status: "pending" },
  { id: "classifyNode", name: "Classify Files", status: "pending" },
  { id: "securityReviewNode", name: "Security Review", status: "pending" },
  { id: "logicReviewNode", name: "Logic Review", status: "pending" },
  { id: "styleReviewNode", name: "Style Review", status: "pending" },
  { id: "aggregateNode", name: "Aggregate Findings", status: "pending" },
];

export default function Home() {
  const [executionState, setExecutionState] = useState<ExecutionState>("idle");
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [nodes, setNodes] = useState<NodeStatus[]>(INITIAL_NODES);
  const [liveFindings, setLiveFindings] = useState<Finding[]>([]);
  const [finalState, setFinalState] = useState<any>(null);
  const [errorMsg, setErrorMsg] = useState<string>("");

  const addLog = (msg: string) => {
    setLogs((prev) => [
      ...prev,
      {
        id: Math.random().toString(36).substring(7),
        time: new Date().toLocaleTimeString(),
        message: msg,
      },
    ]);
  };

  const handleAnalyze = async (prUrl: string) => {
    setExecutionState("running");
    setLogs([]);
    setLiveFindings([]);
    setFinalState(null);
    setErrorMsg("");
    
    const now = Date.now();
    setNodes(INITIAL_NODES.map(n => 
      n.id === "fetchDiffNode" ? { ...n, status: "running", startTime: now } : n
    ));

    try {
      const response = await fetch(apiUrl("/api/analyze"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prUrl }),
      });

      if (!response.body) throw new Error("No response body");

      const reader = response.body.getReader();
      const decoder = new TextDecoder("utf-8");

      let didComplete = false;
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        
        buffer += decoder.decode(value, { stream: true });
        
        let eventEndIndex;
        while ((eventEndIndex = buffer.indexOf("\n\n")) >= 0) {
          const eventChunk = buffer.slice(0, eventEndIndex);
          buffer = buffer.slice(eventEndIndex + 2);
          
          const lines = eventChunk.split("\n");
          let currentEvent = "message";
          let dataStr = "";
          
          for (const line of lines) {
            if (line.startsWith("event: ")) {
              currentEvent = line.slice(7).trim();
            } else if (line.startsWith("data: ")) {
              dataStr = line.slice(6).trim();
            }
          }
          
          if (!dataStr) continue;
          if (dataStr === "[DONE]") {
            break;
          }
          
          let data;
          try {
            data = JSON.parse(dataStr);
          } catch (e) {
            continue;
          }
          
          if (currentEvent === "start") {
            addLog(data.message || "Starting analysis...");
          } else if (currentEvent === "node_complete") {
            const nodeId = data.node;
            const nowMs = Date.now();
            const stateUpdate = data.stateUpdate;
            
            if (stateUpdate?.findings?.length > 0) {
              setLiveFindings(prev => {
                // Prevent duplicate appending by checking if we already have these findings
                const newFindings = stateUpdate.findings.filter((newF: Finding) => 
                  !prev.some(existingF => existingF.title === newF.title && existingF.reviewer === newF.reviewer)
                );
                return [...prev, ...newFindings];
              });
            }

            setNodes(currentNodes => {
              const node = currentNodes.find(n => n.id === nodeId);
              const timeMs = node?.startTime ? nowMs - node.startTime : Math.random() * 1000 + 500;
              
              let nextNodes = [...currentNodes];
              
              nextNodes = nextNodes.map(n => n.id === nodeId ? { 
                ...n, 
                status: "completed", 
                timeMs,
                outputPreview: stateUpdate
              } : n);

              if (nodeId === "fetchDiffNode") {
                nextNodes = nextNodes.map(n => n.id === "classifyNode" ? { ...n, status: "running", startTime: nowMs } : n);
              } else if (nodeId === "classifyNode") {
                nextNodes = nextNodes.map(n => ["securityReviewNode", "logicReviewNode", "styleReviewNode"].includes(n.id) 
                  ? { ...n, status: "running", startTime: nowMs } 
                  : n
                );
              } else if (["securityReviewNode", "logicReviewNode", "styleReviewNode"].includes(nodeId)) {
                const sec = nextNodes.find(n => n.id === "securityReviewNode")?.status;
                const log = nextNodes.find(n => n.id === "logicReviewNode")?.status;
                const sty = nextNodes.find(n => n.id === "styleReviewNode")?.status;
                if (sec === "completed" && log === "completed" && sty === "completed") {
                  nextNodes = nextNodes.map(n => n.id === "aggregateNode" ? { ...n, status: "running", startTime: nowMs } : n);
                }
              }

              return nextNodes;
            });

            addLog(`Completed node: ${nodeId}`);
          } else if (currentEvent === "complete") {
            addLog("Analysis complete.");
            didComplete = true;
            
            // Allow user to see the completed state for a moment before transitioning
            setTimeout(() => {
              setFinalState(data.finalState);
              setExecutionState("completed");
            }, 1000);
          } else if (currentEvent === "error") {
            didComplete = true;
            setErrorMsg(data.message);
            setExecutionState("error");
          }
        }
      }
      
      if (!didComplete) {
        setErrorMsg("Connection to server was lost. Please try again.");
        setExecutionState("error");
      }
    } catch (error: any) {
      setErrorMsg(error.message);
      setExecutionState("error");
    }
  };

  return (
    <main className="min-h-screen w-full overflow-x-hidden bg-background text-white flex flex-col items-center justify-center p-3 sm:p-4">
      <AnimatePresence mode="wait">
        {executionState === "idle" && (
          <motion.div
            key="hero"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20, scale: 0.95 }}
            className="w-full max-w-3xl"
          >
            <Hero onAnalyze={handleAnalyze} />
          </motion.div>
        )}

        {(executionState === "running" || executionState === "error") && (
          <motion.div
            key="processing"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="w-full max-w-[1440px] flex flex-col gap-5 py-4 min-h-screen"
          >
            <div className="flex flex-col items-center justify-center">
              <h2 className="text-2xl font-semibold mb-1">Live Agent Workspace</h2>
              <p className="text-muted flex items-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin text-primary" /> Orchestrating LangGraph analysis...
              </p>
            </div>
            
            <div className="flex flex-col gap-6 flex-1 min-h-0 w-full">
              
              {/* Top Pane: Multi-Agent Graph (Full Width) */}
              <div className="w-full h-[300px] shrink-0 glass rounded-2xl border border-border relative shadow-2xl bg-secondary-background/50 flex flex-col overflow-hidden">
                <LangGraphVisualizer nodes={nodes} />
              </div>

              {/* Bottom Pane: Live Findings Stream (Full Width) */}
              <div className="w-full min-w-0 glass bg-cards/80 border border-border rounded-2xl p-4 flex flex-col shadow-2xl flex-1 min-h-[400px] relative overflow-hidden">
                <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-primary/50 to-transparent animate-pulse" />
                
                <h3 className="text-lg font-bold flex items-center gap-3 mb-4 shrink-0">
                  Live Streaming Findings 
                  <span className="bg-primary/20 text-primary px-3 py-1 rounded-full text-sm font-mono flex items-center gap-2">
                    {liveFindings.length} <div className="w-2 h-2 rounded-full bg-primary animate-ping" />
                  </span>
                </h3>
                
                <div className="flex-1 overflow-y-auto pr-2 space-y-4 custom-scrollbar">
                  <AnimatePresence mode="popLayout">
                    {liveFindings.map((finding, i) => (
                      <motion.div 
                        key={i + finding.title}
                        initial={{ opacity: 0, y: 20, scale: 0.95 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        transition={{ type: "spring", stiffness: 300, damping: 24 }}
                      >
                        <FindingCard finding={finding} prUrl="" />
                      </motion.div>
                    ))}
                  </AnimatePresence>
                  
                  {liveFindings.length === 0 && (
                    <div className="h-full flex flex-col items-center justify-center text-muted gap-4 opacity-50 pt-12">
                      <div className="relative">
                        <Loader2 className="w-10 h-10 animate-spin text-primary" />
                        <div className="absolute inset-0 w-10 h-10 rounded-full border-t-2 border-primary blur-sm animate-spin" />
                      </div>
                      <p className="font-medium tracking-wide">Awaiting agents to yield findings...</p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </motion.div>
        )}

        {executionState === "completed" && finalState && (
          <motion.div
            key="results"
            initial={{ opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            className="w-full max-w-6xl pb-12 px-1"
          >
            <ResultsDashboard state={finalState} onReset={() => setExecutionState("idle")} startTimeMs={nodes[0]?.startTime || Date.now()} />
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {executionState === "error" && errorMsg && (
          <motion.div
            initial={{ opacity: 0, y: 50, x: "-50%" }}
            animate={{ opacity: 1, y: 0, x: "-50%" }}
            exit={{ opacity: 0, y: 50, x: "-50%" }}
            className="fixed bottom-8 left-1/2 z-[100] flex items-center gap-3 bg-cards border border-danger shadow-2xl rounded-xl p-4 w-[90vw] max-w-[600px]"
          >
            <div className="bg-danger/20 p-2 rounded-full text-danger shrink-0">
              <XCircle className="w-5 h-5" />
            </div>
            <div className="flex-1 flex flex-col min-w-0">
              <span className="font-semibold text-danger">Execution Failed</span>
              <span className="text-sm text-muted line-clamp-2" title={errorMsg}>
                {errorMsg}
              </span>
            </div>
            <button
              onClick={() => setExecutionState("idle")}
              className="p-2 hover:bg-white/10 rounded-lg shrink-0 transition-colors"
              title="Dismiss"
            >
              <X className="w-5 h-5 text-muted" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  );
}
