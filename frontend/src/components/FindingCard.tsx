"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronDown, Code, Copy, ExternalLink, ShieldAlert, Zap, Wand2, FileCode2, AlertTriangle, Target, Bug, BookOpen, Activity, Loader2 } from "lucide-react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { apiUrl } from "@/lib/api";

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export interface Finding {
  title: string;
  file?: string;
  line?: number;
  suggestion: string;
  reviewer: string;
  _computedSeverity?: "Critical" | "High" | "Medium" | "Low" | "Suggestion";
  _computedSeverityScore?: number;
  confidenceScore?: number;
  confidenceReason?: string;
}

interface FindingCardProps {
  finding: Finding;
  prUrl: string;
}

export function computeSeverity(finding: Finding) {
  const r = finding.reviewer.toLowerCase();
  const t = finding.title.toLowerCase();
  
  if (r.includes("security") || t.includes("vulnerab") || t.includes("critical")) return { label: "Critical", score: 4 };
  if (t.includes("error") || t.includes("bug") || t.includes("fail") || t.includes("leak")) return { label: "High", score: 3 };
  if (r.includes("logic") || t.includes("warn")) return { label: "Medium", score: 2 };
  if (r.includes("style") || t.includes("format") || t.includes("lint")) return { label: "Suggestion", score: 0 };
  return { label: "Low", score: 1 };
}

export const getSeverityColor = (score: number) => {
  if (score === 4) return "text-danger border-danger/30 bg-danger/10";
  if (score === 3) return "text-orange-500 border-orange-500/30 bg-orange-500/10";
  if (score === 2) return "text-warning border-warning/30 bg-warning/10";
  if (score === 1) return "text-blue-400 border-blue-400/30 bg-blue-400/10";
  return "text-muted border-border bg-cards";
};

export const getConfidenceStyles = (score: number) => {
  if (score >= 95) return { bg: "bg-success", text: "text-success", border: "border-success/30", fill: "bg-success/10" };
  if (score >= 80) return { bg: "bg-blue-500", text: "text-blue-500", border: "border-blue-500/30", fill: "bg-blue-500/10" };
  if (score >= 60) return { bg: "bg-warning", text: "text-warning", border: "border-warning/30", fill: "bg-warning/10" };
  return { bg: "bg-danger", text: "text-danger", border: "border-danger/30", fill: "bg-danger/10" };
};

export default function FindingCard({ finding, prUrl }: FindingCardProps) {
  const [expanded, setExpanded] = useState(false);
  const [explanation, setExplanation] = useState<any | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  const severity = computeSeverity(finding);

  const getReviewerConfig = (reviewer: string) => {
    switch (reviewer.toLowerCase()) {
      case "security": return { icon: <ShieldAlert className="w-4 h-4" />, color: "text-danger bg-danger/10 border-danger/20" };
      case "logic": return { icon: <Zap className="w-4 h-4" />, color: "text-warning bg-warning/10 border-warning/20" };
      case "style": return { icon: <Wand2 className="w-4 h-4" />, color: "text-primary bg-primary/10 border-primary/20" };
      default: return { icon: <Code className="w-4 h-4" />, color: "text-muted bg-muted/10 border-border" };
    }
  };

  const revConfig = getReviewerConfig(finding.reviewer);

  const toggleExpand = async () => {
    const nextState = !expanded;
    setExpanded(nextState);

    if (nextState && !explanation && !isLoading) {
      setIsLoading(true);
      setError(null);
      try {
        const res = await fetch(apiUrl("/api/explain"), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(finding)
        });
        const responseText = await res.text();
        let data: any = null;
        try {
          data = responseText ? JSON.parse(responseText) : null;
        } catch {
          data = null;
        }

        if (!res.ok) {
          const serverMessage =
            typeof data?.error === "string"
              ? data.error
              : typeof data?.message === "string"
                ? data.message
                : responseText || `Request failed with status ${res.status}`;
          throw new Error(`Explanation failed (${res.status}): ${serverMessage}`);
        }

        if (!data || typeof data !== "object" || !data.problem || !data.impact || !data.improvedCode) {
          throw new Error("The explanation service returned an incomplete response. Please try again.");
        }

        setExplanation(data);
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : "Unable to load explanation. Please try again.");
      } finally {
        setIsLoading(false);
      }
    }
  };

  return (
    <motion.div 
      layout
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="glass w-full min-w-0 rounded-xl overflow-hidden border border-border hover:border-muted/30 transition-colors"
    >
      <div 
        className="w-full min-w-0 p-3 sm:p-4 flex flex-col lg:flex-row lg:items-center gap-3 cursor-pointer select-none group"
        onClick={toggleExpand}
      >
        <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto lg:shrink-0">
          <div className={cn("px-2.5 py-1 rounded-md border text-xs font-semibold flex items-center gap-1.5 uppercase", revConfig.color)}>
            {revConfig.icon}
            {finding.reviewer}
          </div>
          
          <div className={cn("px-2.5 py-1 rounded-md border text-[11px] font-bold uppercase tracking-wider", getSeverityColor(severity.score))}>
            {severity.label}
          </div>
        </div>
        
        <div className="flex-1 min-w-0 w-full flex flex-col gap-2">
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 min-w-0">
            <div className="min-w-0 flex-1">
              <h4 className="font-semibold text-white break-words [overflow-wrap:anywhere]">{finding.title}</h4>
              <div className="flex items-center gap-2 mt-1">
                <FileCode2 className="w-3.5 h-3.5 text-muted" />
                <p className="text-xs text-muted truncate font-mono">{finding.file || "Global"} {finding.line ? `:${finding.line}` : ""}</p>
              </div>
            </div>
            
            {/* Confidence Visualization */}
            {finding.confidenceScore !== undefined && (
              <div 
                className={cn("shrink-0 flex flex-col gap-1.5 p-2 rounded-lg border", getConfidenceStyles(finding.confidenceScore).fill, getConfidenceStyles(finding.confidenceScore).border)}
                title={finding.confidenceReason || "Confidence Score"}
              >
                <div className="flex items-center justify-between gap-3 text-xs font-bold uppercase tracking-wider">
                  <span className="text-muted">Confidence</span>
                  <span className={getConfidenceStyles(finding.confidenceScore).text}>{finding.confidenceScore}%</span>
                </div>
                <div className="w-24 h-1.5 bg-black/40 rounded-full overflow-hidden">
                  <motion.div 
                    initial={{ width: 0 }}
                    animate={{ width: `${finding.confidenceScore}%` }}
                    transition={{ duration: 1, ease: "easeOut" }}
                    className={cn("h-full rounded-full", getConfidenceStyles(finding.confidenceScore).bg)}
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        <motion.div animate={{ rotate: expanded ? 180 : 0 }} className="text-muted hidden sm:block shrink-0">
          <ChevronDown className="w-5 h-5 group-hover:text-white transition-colors" />
        </motion.div>
      </div>

      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="border-t border-border bg-secondary-background/50 overflow-hidden"
          >
            <div className="min-w-0 p-4 sm:p-5 space-y-5">
              
              {/* Lazy Loaded Explanation Section */}
              {isLoading && (
                <div className="flex flex-col gap-4 py-4 animate-pulse">
                  <div className="flex items-center gap-3 text-muted">
                    <Loader2 className="w-5 h-5 animate-spin text-primary" />
                    <span className="text-sm font-medium">AI is deeply analyzing this issue...</span>
                  </div>
                  <div className="h-4 bg-muted/20 rounded w-3/4"></div>
                  <div className="h-4 bg-muted/20 rounded w-5/6"></div>
                  <div className="h-4 bg-muted/20 rounded w-1/2"></div>
                </div>
              )}

              {error && (
                <div className="p-4 rounded-xl bg-danger/10 border border-danger/30 text-danger text-sm flex items-start gap-2 min-w-0">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <p className="min-w-0 break-words [overflow-wrap:anywhere]">{error}</p>
                </div>
              )}

              {explanation && (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
                  
                  {/* Problem & Impact */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="bg-cards border border-border p-4 rounded-xl">
                      <h5 className="text-xs font-bold text-muted uppercase tracking-wider mb-2 flex items-center gap-2">
                        <AlertTriangle className="w-4 h-4 text-warning" /> Problem
                      </h5>
                      <p className="text-sm text-white/90 leading-relaxed break-words [overflow-wrap:anywhere]">{explanation.problem}</p>
                    </div>
                    <div className="bg-cards border border-border p-4 rounded-xl">
                      <h5 className="text-xs font-bold text-muted uppercase tracking-wider mb-2 flex items-center gap-2">
                        <Target className="w-4 h-4 text-danger" /> Potential Impact
                      </h5>
                      <p className="text-sm text-white/90 leading-relaxed break-words [overflow-wrap:anywhere]">{explanation.impact}</p>
                    </div>
                  </div>

                  {/* Exploit (If applicable) */}
                  {explanation.exampleExploit && (
                    <div className="bg-danger/5 border border-danger/20 p-4 rounded-xl">
                      <h5 className="text-xs font-bold text-danger uppercase tracking-wider mb-2 flex items-center gap-2">
                        <Bug className="w-4 h-4" /> Example Exploit
                      </h5>
                      <p className="text-sm text-white/80 font-mono whitespace-pre-wrap break-words [overflow-wrap:anywhere]">{explanation.exampleExploit}</p>
                    </div>
                  )}

                  {/* Improved Code */}
                  <div className="bg-cards border border-border p-4 rounded-xl">
                    <h5 className="text-xs font-bold text-muted uppercase tracking-wider mb-2 flex items-center gap-2">
                      <Code className="w-4 h-4 text-primary" /> Suggested Fix
                    </h5>
                    <pre className="max-w-full text-xs sm:text-sm text-white/90 overflow-x-auto whitespace-pre-wrap break-words p-2 bg-black/30 rounded font-mono border border-white/5">
                      {explanation.improvedCode}
                    </pre>
                  </div>

                  {/* Metadata */}
                  <div className="flex flex-wrap items-center gap-4 text-xs font-medium text-muted">
                    {explanation.owaspReference && (
                      <div className="flex items-center gap-1.5 bg-cards px-3 py-1.5 rounded-lg border border-border">
                        <BookOpen className="w-3.5 h-3.5" />
                        <a href={explanation.owaspReference} target="_blank" rel="noopener noreferrer" className="hover:text-primary transition-colors">
                          OWASP Reference
                        </a>
                      </div>
                    )}
                    <div className="flex items-center gap-1.5 bg-cards px-3 py-1.5 rounded-lg border border-border">
                      <Activity className="w-3.5 h-3.5" />
                      Confidence: <span className="text-white">{explanation.confidence}</span>
                    </div>
                  </div>
                  
                </motion.div>
              )}

              {/* Initial Fast Suggestion (Fallback or supplementary) */}
              {!isLoading && !explanation && (
                <div>
                  <h5 className="text-xs font-bold text-muted uppercase tracking-wider mb-3">Initial Suggestion</h5>
                  <div className="max-w-full min-w-0 bg-cards border border-border rounded-lg p-3 sm:p-4 font-mono text-xs sm:text-sm text-white/90 whitespace-pre-wrap break-words [overflow-wrap:anywhere] leading-relaxed overflow-x-auto">
                    {finding.suggestion}
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-3 pt-4 border-t border-border/50">
                <button 
                  className="px-4 py-2 bg-cards hover:bg-white/5 border border-border rounded-lg text-sm font-medium flex items-center gap-2 transition-colors"
                  onClick={(e) => {
                    e.stopPropagation();
                    navigator.clipboard.writeText(explanation?.improvedCode || finding.suggestion);
                  }}
                >
                  <Copy className="w-4 h-4" /> Copy Fix
                </button>

                <a 
                  href={prUrl} 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="px-4 py-2 bg-cards hover:bg-white/5 border border-border rounded-lg text-sm font-medium flex items-center gap-2 transition-colors"
                  onClick={e => e.stopPropagation()}
                >
                  <ExternalLink className="w-4 h-4" /> View in PR
                </a>
              </div>

              {/* Teach Me: Confidence vs Severity vs Priority */}
              <div className="mt-6 glass p-4 sm:p-5 rounded-2xl border border-primary/30 relative overflow-hidden">
                <div className="absolute top-0 right-0 w-32 h-32 bg-primary/10 rounded-full blur-3xl" />
                <h3 className="text-xl font-bold mb-4 flex items-center gap-2">
                  <Wand2 className="w-5 h-5 text-primary" /> Teach Me: Metrics Explained
                </h3>
                
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-sm text-white/80 relative z-10">
                  <div>
                    <h4 className="font-bold text-white flex items-center gap-2 mb-2"><Activity className="w-4 h-4 text-success" /> Confidence</h4>
                    <p className="leading-relaxed text-muted">
                      How certain the AI is that this is a valid finding and not a false positive. High confidence means the code is clearly broken.
                    </p>
                  </div>
                  <div>
                    <h4 className="font-bold text-white flex items-center gap-2 mb-2"><AlertTriangle className="w-4 h-4 text-warning" /> Severity</h4>
                    <p className="leading-relaxed text-muted">
                      How much damage this issue could cause if left unfixed. A missing semicolon is low severity; a SQL injection is critical severity.
                    </p>
                  </div>
                  <div>
                    <h4 className="font-bold text-white flex items-center gap-2 mb-2"><Target className="w-4 h-4 text-danger" /> Priority</h4>
                    <p className="leading-relaxed text-muted">
                      How urgently the team should address it based on business impact. You might have a high severity issue with low priority if it's in deprecated code.
                    </p>
                  </div>
                </div>
              </div>

            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
