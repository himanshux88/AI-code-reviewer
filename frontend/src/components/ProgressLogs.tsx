"use client";

import { LogEntry } from "@/app/page";
import { useEffect, useRef } from "react";
import { Terminal } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

interface ProgressLogsProps {
  logs: LogEntry[];
}

export default function ProgressLogs({ logs }: ProgressLogsProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom
  useEffect(() => {
    if (containerRef.current) {
      containerRef.current.scrollTop = containerRef.current.scrollHeight;
    }
  }, [logs]);

  return (
    <div className="glass rounded-2xl p-6 h-full min-h-[400px] flex flex-col font-mono text-sm shadow-xl">
      <div className="flex items-center gap-2 mb-4 pb-4 border-b border-border">
        <Terminal className="w-4 h-4 text-muted" />
        <span className="text-muted font-semibold tracking-wider text-xs">TERMINAL</span>
        <div className="ml-auto flex gap-1.5">
          <div className="w-3 h-3 rounded-full bg-danger/50" />
          <div className="w-3 h-3 rounded-full bg-warning/50" />
          <div className="w-3 h-3 rounded-full bg-success/50" />
        </div>
      </div>

      <div 
        ref={containerRef}
        className="flex-1 overflow-y-auto space-y-2 pr-2 scrollbar-thin scrollbar-thumb-border scrollbar-track-transparent"
      >
        <AnimatePresence initial={false}>
          {logs.map((log) => (
            <motion.div
              key={log.id}
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              className="flex gap-4 group"
            >
              <span className="text-muted/40 shrink-0">{log.time}</span>
              <span className="text-muted group-hover:text-white transition-colors">
                {log.message}
              </span>
            </motion.div>
          ))}
          
          {logs.length > 0 && (
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="flex gap-4 mt-2"
            >
              <span className="text-muted/40 shrink-0">{new Date().toLocaleTimeString()}</span>
              <span className="text-primary animate-pulse">_</span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
