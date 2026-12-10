"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { NodeStatus } from "@/app/page";
import { CheckCircle2, CircleDashed, Loader2, XCircle, X } from "lucide-react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

interface VisualizerProps {
  nodes: NodeStatus[];
}

export default function LangGraphVisualizer({ nodes }: VisualizerProps) {
  const [selectedNode, setSelectedNode] = useState<NodeStatus | null>(null);

  const nodeMap = new Map(nodes.map(n => [n.id, n]));
  const fetchDiff = nodeMap.get("fetchDiffNode");
  const classify = nodeMap.get("classifyNode");
  const security = nodeMap.get("securityReviewNode");
  const logic = nodeMap.get("logicReviewNode");
  const style = nodeMap.get("styleReviewNode");
  const aggregate = nodeMap.get("aggregateNode");

  // A generic "summary" node just to show the final block in the UI
  const summaryNode: NodeStatus = {
    id: "summaryNode",
    name: "Summary",
    status: aggregate?.status === "completed" ? "completed" : "pending"
  };

  return (
    <div className="glass rounded-2xl w-full h-full min-h-0 min-w-0 flex relative overflow-hidden">
      
      {/* Graph Area */}
      <div className={cn(
        "p-3 sm:p-4 flex-1 min-w-0 flex flex-col items-center justify-center relative transition-all duration-500 overflow-auto",
        selectedNode ? "lg:pr-[400px]" : ""
      )}>
        <div className="flex flex-col lg:flex-row items-center justify-center w-max min-w-full py-2">
          
          {/* Start Section */}
          <div className="flex flex-col lg:flex-row items-center">
            <GraphNode node={{ id: "start", name: "GitHub PR", status: fetchDiff?.status === "pending" ? "pending" : "completed" }} onClick={() => {}} />
            <Edge active={fetchDiff?.status === "completed" || fetchDiff?.status === "running"} />
            <GraphNode node={fetchDiff!} onClick={() => setSelectedNode(fetchDiff!)} />
            <Edge active={classify?.status === "completed" || classify?.status === "running"} />
            <GraphNode node={classify!} onClick={() => setSelectedNode(classify!)} />
          </div>

          {/* DESKTOP PARALLEL BLOCK (Horizontal Layout) */}
          <div className="hidden lg:flex items-center">
            
            {/* Fan-Out Curve */}
            <div className="relative w-16 h-[200px] flex items-center justify-center -mx-1">
              <svg className="absolute inset-0 w-full h-full" preserveAspectRatio="none" viewBox="0 0 100 100">
                <path d="M 0 50 C 40 50, 60 16, 100 16" fill="none" stroke={security?.status !== "pending" ? "var(--color-primary)" : "var(--color-borders)"} strokeWidth="2" strokeDasharray="6 6" vectorEffect="non-scaling-stroke" className="transition-colors duration-500" />
                <path d="M 0 50 C 40 50, 60 50, 100 50" fill="none" stroke={logic?.status !== "pending" ? "var(--color-primary)" : "var(--color-borders)"} strokeWidth="2" strokeDasharray="6 6" vectorEffect="non-scaling-stroke" className="transition-colors duration-500" />
                <path d="M 0 50 C 40 50, 60 84, 100 84" fill="none" stroke={style?.status !== "pending" ? "var(--color-primary)" : "var(--color-borders)"} strokeWidth="2" strokeDasharray="6 6" vectorEffect="non-scaling-stroke" className="transition-colors duration-500" />
              </svg>
            </div>
            
            {/* Nodes Column */}
            <div className="flex flex-col gap-6 relative z-10">
              <GraphNode node={security!} onClick={() => setSelectedNode(security!)} />
              <GraphNode node={logic!} onClick={() => setSelectedNode(logic!)} />
              <GraphNode node={style!} onClick={() => setSelectedNode(style!)} />
            </div>

            {/* Fan-In Curve */}
            <div className="relative w-16 h-[200px] flex items-center justify-center -mx-1">
              <svg className="absolute inset-0 w-full h-full" preserveAspectRatio="none" viewBox="0 0 100 100">
                <path d="M 0 16 C 40 16, 60 50, 100 50" fill="none" stroke={aggregate?.status !== "pending" ? "var(--color-primary)" : "var(--color-borders)"} strokeWidth="2" strokeDasharray="6 6" vectorEffect="non-scaling-stroke" className="transition-colors duration-500" />
                <path d="M 0 50 C 40 50, 60 50, 100 50" fill="none" stroke={aggregate?.status !== "pending" ? "var(--color-primary)" : "var(--color-borders)"} strokeWidth="2" strokeDasharray="6 6" vectorEffect="non-scaling-stroke" className="transition-colors duration-500" />
                <path d="M 0 84 C 40 84, 60 50, 100 50" fill="none" stroke={aggregate?.status !== "pending" ? "var(--color-primary)" : "var(--color-borders)"} strokeWidth="2" strokeDasharray="6 6" vectorEffect="non-scaling-stroke" className="transition-colors duration-500" />
              </svg>
            </div>
          </div>

          {/* MOBILE PARALLEL BLOCK (Vertical Layout) */}
          <div className="flex lg:hidden flex-col items-center">
            <Edge active={security?.status !== "pending"} />
            
            <div className="flex flex-col items-stretch">
              {/* Top Bracket */}
              <div className={cn(
                "h-6 border-x border-t rounded-t-xl mx-[60px] transition-colors duration-500",
                security?.status !== "pending" ? "border-primary" : "border-border border-dashed"
              )} />
              
              {/* Nodes Row */}
              <div className="flex flex-row gap-4">
                <div className="flex flex-col items-center">
                  <div className={cn("h-6 w-px transition-colors duration-500", security?.status !== "pending" ? "bg-primary" : "bg-border border-dashed border-l")} />
                  <GraphNode node={security!} onClick={() => setSelectedNode(security!)} />
                  <div className={cn("h-6 w-px transition-colors duration-500", aggregate?.status !== "pending" ? "bg-primary" : "bg-border border-dashed border-l")} />
                </div>
                <div className="flex flex-col items-center">
                  <div className={cn("h-6 w-px transition-colors duration-500", logic?.status !== "pending" ? "bg-primary" : "bg-border border-dashed border-l")} />
                  <GraphNode node={logic!} onClick={() => setSelectedNode(logic!)} />
                  <div className={cn("h-6 w-px transition-colors duration-500", aggregate?.status !== "pending" ? "bg-primary" : "bg-border border-dashed border-l")} />
                </div>
                <div className="flex flex-col items-center">
                  <div className={cn("h-6 w-px transition-colors duration-500", style?.status !== "pending" ? "bg-primary" : "bg-border border-dashed border-l")} />
                  <GraphNode node={style!} onClick={() => setSelectedNode(style!)} />
                  <div className={cn("h-6 w-px transition-colors duration-500", aggregate?.status !== "pending" ? "bg-primary" : "bg-border border-dashed border-l")} />
                </div>
              </div>

              {/* Bottom Bracket */}
              <div className={cn(
                "h-6 border-x border-b rounded-b-xl mx-[60px] transition-colors duration-500",
                aggregate?.status !== "pending" ? "border-primary" : "border-border border-dashed"
              )} />
            </div>

            <Edge active={aggregate?.status !== "pending"} />
          </div>

          {/* End Section */}
          <div className="flex flex-col lg:flex-row items-center">
            <GraphNode node={aggregate!} onClick={() => setSelectedNode(aggregate!)} />
            <Edge active={aggregate?.status === "completed"} />
            <GraphNode node={summaryNode} onClick={() => {}} />
          </div>

        </div>
      </div>

      {/* Side Panel */}
      <AnimatePresence>
        {selectedNode && (
          <motion.div 
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", damping: 25, stiffness: 200 }}
            className="absolute top-0 right-0 h-full w-full max-w-[360px] border-l border-border bg-secondary-background/95 backdrop-blur-xl z-20 flex flex-col shadow-2xl"
          >
            <div className="p-6 border-b border-border flex items-center justify-between">
              <h3 className="font-semibold text-lg">{selectedNode.name}</h3>
              <button 
                onClick={() => setSelectedNode(null)}
                className="p-2 hover:bg-white/5 rounded-full transition-colors"
              >
                <X className="w-5 h-5 text-muted" />
              </button>
            </div>
            
            <div className="p-6 overflow-y-auto flex-1 space-y-6">
              
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-cards p-4 rounded-xl border border-border">
                  <span className="text-xs text-muted uppercase font-semibold">Status</span>
                  <div className="mt-1 capitalize flex items-center gap-2 font-medium">
                    {selectedNode.status === "completed" && <CheckCircle2 className="w-4 h-4 text-success" />}
                    {selectedNode.status === "running" && <Loader2 className="w-4 h-4 text-primary animate-spin" />}
                    {selectedNode.status === "pending" && <CircleDashed className="w-4 h-4 text-muted" />}
                    {selectedNode.status === "error" && <XCircle className="w-4 h-4 text-danger" />}
                    {selectedNode.status}
                  </div>
                </div>
                <div className="bg-cards p-4 rounded-xl border border-border">
                  <span className="text-xs text-muted uppercase font-semibold">Duration</span>
                  <div className="mt-1 font-medium font-mono text-white">
                    {selectedNode.timeMs ? `${(selectedNode.timeMs / 1000).toFixed(2)} sec` : "-"}
                  </div>
                </div>
              </div>

              <div>
                <span className="text-xs text-muted uppercase font-semibold block mb-2">Output Preview</span>
                <div className="bg-cards border border-border rounded-xl p-4 overflow-x-auto">
                  {selectedNode.outputPreview ? (
                    <pre className="text-xs font-mono text-white/80 whitespace-pre-wrap">
                      {JSON.stringify(selectedNode.outputPreview, null, 2)}
                    </pre>
                  ) : (
                    <p className="text-sm text-muted">No output generated yet.</p>
                  )}
                </div>
              </div>

            </div>
          </motion.div>
        )}
      </AnimatePresence>

    </div>
  );
}

function GraphNode({ node, onClick }: { node: NodeStatus, onClick: () => void }) {
  const { name, status, timeMs } = node;
  const isCompleted = status === "completed";
  const isRunning = status === "running";
  const isError = status === "error";

  return (
    <motion.button 
      layout
      onClick={onClick}
      initial={{ scale: 0.9, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      className={cn(
        "relative px-5 py-3 rounded-xl border flex flex-col items-center justify-center gap-1 min-w-[112px] transition-all duration-300 shadow-sm cursor-pointer hover:border-primary/50 group",
        isCompleted ? "bg-success/10 border-success/30 text-success shadow-success/20" :
        isRunning ? "bg-primary/10 border-primary/30 text-primary shadow-primary/20" :
        isError ? "bg-danger/10 border-danger/30 text-danger shadow-danger/20" :
        "bg-cards border-border text-muted hover:text-white"
      )}
    >
      <div className="flex items-center gap-2">
        {isCompleted && <CheckCircle2 className="w-4 h-4" />}
        {isRunning && <Loader2 className="w-4 h-4 animate-spin" />}
        {isError && <XCircle className="w-4 h-4" />}
        {status === "pending" && <CircleDashed className="w-4 h-4 opacity-50" />}
        <span className="font-medium text-sm whitespace-nowrap">{name}</span>
      </div>

      {timeMs && (
        <span className={cn(
          "text-xs font-mono tracking-tight",
          isCompleted ? "text-success/70" : "text-muted"
        )}>
          {(timeMs / 1000).toFixed(1)} sec
        </span>
      )}

      {/* Glow effect when running */}
      {isRunning && (
        <motion.div
          layoutId={`glow-${node.id}`}
          className="absolute inset-0 rounded-xl bg-primary/10 blur-md -z-10 animate-pulse"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        />
      )}
    </motion.button>
  );
}

function Edge({ active }: { active: boolean }) {
  // Uses responsive utility classes to switch between vertical (mobile) and horizontal (desktop)
  return (
    <div className="relative flex items-center justify-center">
      <div className={cn(
        "lg:hidden w-px h-8 transition-colors duration-500", // Mobile: vertical line
        active ? "bg-primary" : "bg-border border-dashed border"
      )} />
      <div className={cn(
        "hidden lg:block h-px w-8 transition-colors duration-500", // Desktop: horizontal line
        active ? "bg-primary" : "bg-border border-dashed border"
      )} />
      
      {active && (
        <>
          <motion.div 
            className="lg:hidden absolute bg-white w-full top-0"
            initial={{ height: "0%" }}
            animate={{ height: "100%" }}
            transition={{ duration: 1, repeat: Infinity }}
          />
          <motion.div 
            className="hidden lg:block absolute bg-white h-full left-0"
            initial={{ width: "0%" }}
            animate={{ width: "100%" }}
            transition={{ duration: 1, repeat: Infinity }}
          />
        </>
      )}
    </div>
  );
}
