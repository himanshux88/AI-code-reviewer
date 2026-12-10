"use client";

import React, { useState, useMemo } from "react";
import gitdiffParser from "gitdiff-parser";
import { Finding, computeSeverity, getSeverityColor } from "./FindingCard";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronDown, ChevronRight, FileCode2, MessageSquareWarning } from "lucide-react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

import Prism from "prismjs";
import "prismjs/themes/prism-tomorrow.css";

interface DiffViewerProps {
  diff: string;
  findings: Finding[];
}

export default function DiffViewer({ diff, findings }: DiffViewerProps) {
  const files = useMemo(() => {
    try {
      return gitdiffParser.parse(diff);
    } catch (e) {
      console.error("Failed to parse diff:", e);
      return [];
    }
  }, [diff]);

  if (!files || files.length === 0) {
    return (
      <div className="p-8 text-center text-muted">
        No valid diff data available to display.
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6 w-full font-sans">
      {files.map((file, idx) => (
        <DiffFileViewer key={idx} file={file} findings={findings} />
      ))}
    </div>
  );
}

function DiffFileViewer({ file, findings }: { file: any; findings: Finding[] }) {
  const [isExpanded, setIsExpanded] = useState(true);

  const fileFindings = findings.filter(f => {
    if (!f.file) return false;
    const cleanFileName = file.newPath || file.oldPath;
    return cleanFileName.includes(f.file) || f.file.includes(cleanFileName);
  });

  return (
    <div className="glass bg-cards border border-border rounded-xl overflow-hidden shadow-sm">
      <div 
        className="sticky top-0 z-20 flex items-center justify-between px-4 py-3 bg-cards/95 backdrop-blur-md border-b border-border cursor-pointer hover:bg-secondary-background/50 transition-colors"
        onClick={() => setIsExpanded(!isExpanded)}
      >
        <div className="flex items-center gap-3">
          <span className="text-muted">
            {isExpanded ? <ChevronDown className="w-5 h-5" /> : <ChevronRight className="w-5 h-5" />}
          </span>
          <FileCode2 className="w-5 h-5 text-primary" />
          <span className="font-semibold text-sm truncate max-w-[300px] lg:max-w-[500px]">
            {file.newPath || file.oldPath}
          </span>
        </div>
        <div className="flex items-center gap-4 text-xs font-mono">
          <span className="text-success">+{file.insertions || 0}</span>
          <span className="text-danger">-{file.deletions || 0}</span>
          {fileFindings.length > 0 && (
            <span className="bg-primary/20 text-primary px-2 py-1 rounded-full flex items-center gap-1">
              <MessageSquareWarning className="w-3 h-3" />
              {fileFindings.length}
            </span>
          )}
        </div>
      </div>

      <AnimatePresence initial={false}>
        {isExpanded && (
          <motion.div
            initial={{ height: 0 }}
            animate={{ height: "auto" }}
            exit={{ height: 0 }}
            className="overflow-hidden"
          >
            <div className="overflow-x-auto bg-[#0d1117] text-sm font-mono leading-relaxed pb-4 pt-2">
              {file.hunks.map((hunk: any, hunkIdx: number) => (
                <DiffHunk 
                  key={hunkIdx} 
                  hunk={hunk} 
                  fileFindings={fileFindings} 
                />
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function DiffHunk({ hunk, fileFindings }: { hunk: any; fileFindings: Finding[] }) {
  return (
    <div className="flex flex-col">
      <div className="px-4 py-1.5 bg-[#161b22] text-[#8b949e] border-y border-[#30363d]/50 select-none text-xs font-semibold mb-2">
        {hunk.content}
      </div>

      {hunk.changes.map((change: any, lineIdx: number) => {
        const contentStr = change.content.slice(1).trim();
        // Since AI doesn't give us exact line numbers, we do a fuzzy match of the line text
        const matchedFindings = contentStr.length > 8 ? fileFindings.filter(f => 
          f.suggestion.includes(contentStr) ||
          f.title.includes(contentStr)
        ) : [];

        // Fallback: If this is the very first line of the hunk and we have findings, just attach them all here so they don't get lost
        const fallbackFindings = (lineIdx === 0 && hunk.changes.length > 0 && matchedFindings.length === 0) 
          ? fileFindings 
          : matchedFindings;

        return (
          <DiffLine 
            key={lineIdx} 
            change={change} 
            matchedFindings={fallbackFindings} 
          />
        );
      })}
    </div>
  );
}

function DiffLine({ change, matchedFindings }: { change: any, matchedFindings: Finding[] }) {
  const isInsert = change.isInsert;
  const isDelete = change.isDelete;
  const isNormal = change.isNormal;

  let bgClass = "bg-transparent";
  if (isInsert) bgClass = "bg-[#2ea043]/10 hover:bg-[#2ea043]/20";
  if (isDelete) bgClass = "bg-[#f85149]/10 hover:bg-[#f85149]/20";

  let numClass = "text-[#6e7681]";
  
  const [showComment, setShowComment] = useState(false);

  const rawCode = change.content.substring(1);
  let highlightedCode = rawCode;
  try {
    highlightedCode = Prism.highlight(rawCode, Prism.languages.javascript, 'javascript');
  } catch (e) {
    // fallback
  }

  return (
    <div className="flex flex-col relative group">
      <div className={`flex w-full relative ${bgClass}`}>
        <div className={`w-12 shrink-0 text-right pr-2 py-0.5 select-none border-r border-[#30363d] ${numClass}`}>
          {!isInsert ? change.oldLineNumber : ""}
        </div>
        
        <div className={`w-12 shrink-0 text-right pr-2 py-0.5 select-none border-r border-[#30363d] ${numClass}`}>
          {!isDelete ? change.newLineNumber : ""}
        </div>
        
        <div className="w-6 shrink-0 text-center py-0.5 select-none text-[#6e7681]">
          {isInsert ? "+" : isDelete ? "-" : " "}
        </div>
        
        <div className="flex-1 whitespace-pre-wrap break-all py-0.5 pl-2 pr-8 relative">
          <span dangerouslySetInnerHTML={{ __html: highlightedCode || " " }} />
          
          {matchedFindings.length > 0 && (
            <div 
              className="absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer z-10"
              onClick={() => setShowComment(!showComment)}
            >
              <span className="bg-primary text-white text-[10px] font-bold px-2 py-0.5 rounded shadow-lg animate-pulse hover:animate-none hover:scale-110 transition-transform flex items-center gap-1">
                <MessageSquareWarning className="w-3 h-3" /> {matchedFindings.length} AI Note{matchedFindings.length > 1 ? 's' : ''}
              </span>
            </div>
          )}
        </div>
      </div>

      <AnimatePresence>
        {showComment && matchedFindings.length > 0 && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden bg-[#0d1117]"
          >
            <div className="mx-16 my-2 p-4 bg-cards border border-border rounded-xl shadow-2xl flex flex-col gap-3">
              {matchedFindings.map((f, i) => (
                <div key={i} className="flex flex-col gap-1 border-b border-border/50 pb-3 last:border-0 last:pb-0">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded text-xs font-bold uppercase tracking-wider bg-primary/20 text-primary">
                      {f.reviewer}
                    </span>
                    <span className={`px-2 py-0.5 rounded text-xs font-bold uppercase tracking-wider ${getSeverityColor(computeSeverity(f).score)}`}>
                      {computeSeverity(f).label}
                    </span>
                    <span className="font-semibold text-sm">{f.title}</span>
                  </div>
                  <p className="text-sm text-muted">{f.suggestion}</p>
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
