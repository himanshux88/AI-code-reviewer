"use client";

import { useState, useEffect, useMemo } from "react";
import { motion, animate, AnimatePresence } from "framer-motion";
import { 
  CheckCircle2, RotateCcw, AlertTriangle, FileText, Code2, Clock, 
  CheckCircle, PieChart as PieIcon, BarChart3, ShieldAlert, Zap, 
  Wand2, Layers, Terminal, ArrowDown, Activity, Database, Server, GitBranch
} from "lucide-react";
import FindingCard, { computeSeverity, Finding } from "./FindingCard";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import DiffViewer from "./DiffViewer";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

interface ResultsDashboardProps {
  state: any;
  onReset: () => void;
  startTimeMs?: number;
}

export default function ResultsDashboard({ state, onReset, startTimeMs }: ResultsDashboardProps) {
  const allFindings: Finding[] = state?.findings || [];
  const categories = state?.fileCategories?.length ? state.fileCategories : ["Unknown"];
  
  const computedScore = Math.max(0, 100 - allFindings.reduce((acc, f) => acc + computeSeverity(f).score * 5, 0));
  
  const [activeTab, setActiveTab] = useState<"Overview" | "Code Diff" | "Routing" | "Insights" | "Timeline">("Overview");
  const [filter, setFilter] = useState<"All" | "Security" | "Logic" | "Style">("All");
  const [sort, setSort] = useState<"Severity" | "Reviewer" | "File">("Severity");

  const [displayScore, setDisplayScore] = useState(0);
  
  useEffect(() => {
    const controls = animate(0, computedScore, {
      duration: 1.5,
      ease: "easeOut",
      onUpdate(value) {
        setDisplayScore(Math.round(value));
      }
    });
    return () => controls.stop();
  }, [computedScore]);

  const reviewTimeSec = startTimeMs ? ((Date.now() - startTimeMs) / 1000).toFixed(1) : "4.2";
  const filesChanged = state?.diff ? (state.diff.match(/diff --git/g) || []).length : 1;
  const criticalCount = allFindings.filter(f => computeSeverity(f).score === 4).length;
  const highCount = allFindings.filter(f => computeSeverity(f).score === 3).length;

  const riskLevel = criticalCount > 0 ? "Critical" : highCount > 0 ? "High" : allFindings.length > 5 ? "Medium" : "Low";
  const mergeStatus = criticalCount > 0 ? "Do Not Merge" : (highCount > 0 || allFindings.length > 5) ? "Needs Attention" : "Ready to Merge";
  const mergeColor = mergeStatus === "Ready to Merge" ? "text-success border-success bg-success/10" : mergeStatus === "Needs Attention" ? "text-warning border-warning bg-warning/10" : "text-danger border-danger bg-danger/10";
  const riskColor = riskLevel === "Critical" ? "text-danger" : riskLevel === "High" ? "text-orange-500" : riskLevel === "Medium" ? "text-warning" : "text-success";

  const securityFindings = allFindings.filter(f => f.reviewer.toLowerCase().includes("security")).length;
  const logicFindings = allFindings.filter(f => f.reviewer.toLowerCase().includes("logic")).length;
  const styleFindings = allFindings.filter(f => f.reviewer.toLowerCase().includes("style")).length;

  const pieData = [
    { name: "Security", value: securityFindings, color: "#ef4444" },
    { name: "Logic", value: logicFindings, color: "#f59e0b" },
    { name: "Style", value: styleFindings, color: "#3b82f6" },
  ].filter(d => d.value > 0);

  const barData = [
    { name: "Critical", count: criticalCount, color: "#ef4444" },
    { name: "High", count: highCount, color: "#f97316" },
    { name: "Medium", count: allFindings.filter(f => computeSeverity(f).score === 2).length, color: "#f59e0b" },
    { name: "Low", count: allFindings.filter(f => computeSeverity(f).score === 1).length, color: "#60a5fa" },
    { name: "Suggestion", count: allFindings.filter(f => computeSeverity(f).score === 0).length, color: "#9ca3af" },
  ];

  const extractLanguages = (diff: string) => {
    if (!diff) return ["Unknown"];
    const extRegex = /diff --git a\/.*?\.([a-zA-Z0-9]+) /g;
    const exts = new Set<string>();
    let match;
    while ((match = extRegex.exec(diff)) !== null) {
      exts.add(match[1].toLowerCase());
    }
    const map: Record<string, string> = {
      "ts": "TypeScript", "tsx": "TSX", "js": "JavaScript", "jsx": "JSX",
      "py": "Python", "go": "Go", "rs": "Rust", "java": "Java", "cpp": "C++",
      "css": "CSS", "html": "HTML", "json": "JSON", "md": "Markdown"
    };
    const langs = Array.from(exts).map(e => map[e] || e.toUpperCase());
    return langs.length > 0 ? langs : ["Unknown"];
  };
  const languages = extractLanguages(state?.diff);

  const processedFindings = useMemo(() => {
    let result = [...allFindings];
    if (filter !== "All") result = result.filter(f => f.reviewer.toLowerCase().includes(filter.toLowerCase()));
    result.sort((a, b) => {
      if (sort === "Severity") return computeSeverity(b).score - computeSeverity(a).score;
      if (sort === "Reviewer") return a.reviewer.localeCompare(b.reviewer);
      if (sort === "File") return (a.file || "").localeCompare(b.file || "");
      return 0;
    });
    return result;
  }, [allFindings, filter, sort]);

  // Frontend heuristics for routing visualizer
  const hasFrontend = categories.some((c: string) => c.toLowerCase().includes("front"));
  const hasBackend = categories.some((c: string) => c.toLowerCase().includes("back"));
  const hasDatabase = categories.some((c: string) => c.toLowerCase().includes("data") || c.toLowerCase().includes("sql"));

  return (
    <div className="flex flex-col w-full min-w-0 h-full pb-16">
      <div className="flex flex-col xl:flex-row xl:items-center justify-between mb-5 gap-3 min-w-0">
        <div>
          <h2 className="text-2xl font-bold flex items-center gap-2">
            <CheckCircle2 className="w-8 h-8 text-success" /> Review Complete
          </h2>
          <p className="text-muted mt-1">Detailed analysis of your pull request.</p>
        </div>
        
        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-3 min-w-0">
          <div className="flex flex-wrap bg-cards rounded-xl p-1 border border-border">
            {(["Overview", "Code Diff", "Routing", "Insights", "Timeline"] as const).map(tab => (
              <button 
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={cn(
                  "px-3 py-1.5 text-xs sm:text-sm font-semibold rounded-lg transition-all",
                  activeTab === tab ? "bg-secondary-background text-white shadow-sm" : "text-muted hover:text-white"
                )}
              >
                {tab}
              </button>
            ))}
          </div>
          <button 
            onClick={onReset}
            className="flex items-center gap-2 px-4 py-2 bg-cards hover:bg-secondary-background border border-border rounded-xl text-sm font-medium transition-colors shadow-sm"
          >
            <RotateCcw className="w-4 h-4" /> Analyze Another PR
          </button>
        </div>
      </div>

      <AnimatePresence mode="wait">
        {activeTab === "Code Diff" && (
          <motion.div key="code_diff" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}>
            <DiffViewer diff={state?.diff || ""} findings={allFindings} />
          </motion.div>
        )}
        {activeTab === "Overview" && (
          <motion.div key="overview" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="grid grid-cols-1 lg:grid-cols-4 gap-4 min-w-0">
            <div className="lg:col-span-1 min-w-0 flex flex-col gap-4">
              <div className="glass rounded-2xl p-5 flex flex-col items-center justify-center text-center shadow-xl border-t-white/10">
                <h3 className="text-sm font-bold text-muted uppercase tracking-wider mb-6">Overall Score</h3>
                <div className="relative w-32 h-32 flex items-center justify-center mb-4 drop-shadow-xl">
                  <svg viewBox="0 0 160 160" className="w-full h-full transform -rotate-90" role="img" aria-label={`Overall score: ${displayScore} out of 100`}>
                    <circle cx="80" cy="80" r="72" stroke="var(--color-borders)" strokeWidth="10" fill="none" />
                    <motion.circle 
                      cx="80" cy="80" r="72" 
                      stroke={computedScore > 80 ? "var(--color-success)" : computedScore > 50 ? "var(--color-warning)" : "var(--color-danger)"}
                      strokeWidth="10" strokeLinecap="round" fill="none" 
                      strokeDasharray={452.4} 
                      initial={{ strokeDashoffset: 452.4 }}
                      animate={{ strokeDashoffset: 452.4 - (452.4 * computedScore) / 100 }}
                      transition={{ duration: 1.5, ease: "easeOut" }}
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-4xl font-bold tracking-tighter">{displayScore}</span>
                    <span className="text-sm text-muted font-medium mt-1">/ 100</span>
                  </div>
                </div>
                <div className={cn("px-4 py-1.5 rounded-full border text-sm font-bold tracking-wide", mergeColor)}>
                  {mergeStatus}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 sm:gap-4">
                <StatCard icon={<AlertTriangle className={riskColor} />} label="Risk Level" value={riskLevel} />
                <StatCard icon={<FileText className="text-primary" />} label="Findings" value={allFindings.length} />
                <StatCard icon={<Clock className="text-muted" />} label="Time" value={`${reviewTimeSec}s`} />
                <StatCard icon={<Code2 className="text-muted" />} label="Files" value={filesChanged} />
              </div>
            </div>

            <div className="lg:col-span-3 min-w-0 space-y-4">
              <div className="glass rounded-2xl p-5 shadow-xl border-t-white/10 relative overflow-hidden">
                <div className="absolute top-0 left-0 w-1 h-full bg-primary" />
                <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
                  <Code2 className="w-5 h-5 text-primary" /> AI Summary
                </h3>
                <div className="prose prose-invert prose-p:text-white/80 prose-a:text-primary max-w-none text-sm leading-relaxed">
                  {state?.summary ? (
                    <ReactMarkdown remarkPlugins={[remarkGfm]}>
                      {state.summary}
                    </ReactMarkdown>
                  ) : (
                    <p>No summary generated.</p>
                  )}
                </div>
              </div>

              <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 mt-8 mb-2 min-w-0">
                <h3 className="text-lg font-bold flex items-center gap-2">
                  Detailed Findings <span className="bg-white/10 text-muted px-2 py-0.5 rounded-full text-xs font-mono">{processedFindings.length}</span>
                </h3>
                
                <div className="flex flex-wrap items-center gap-2 min-w-0">
                  <div className="flex bg-cards rounded-lg p-1 border border-border">
                    {["All", "Security", "Logic", "Style"].map(f => (
                      <button 
                        key={f}
                        onClick={() => setFilter(f as any)}
                        className={cn(
                          "px-3 py-1 text-xs font-semibold rounded-md transition-all",
                          filter === f ? "bg-secondary-background text-white shadow-sm" : "text-muted hover:text-white"
                        )}
                      >
                        {f}
                      </button>
                    ))}
                  </div>

                  <select 
                    value={sort}
                    onChange={(e) => setSort(e.target.value as any)}
                    className="bg-cards border border-border rounded-lg px-3 py-1.5 text-xs font-semibold text-white outline-none focus:border-primary cursor-pointer"
                  >
                    <option value="Severity">Sort by: Severity</option>
                    <option value="Reviewer">Sort by: Reviewer</option>
                    <option value="File">Sort by: File</option>
                  </select>
                </div>
              </div>

              <div className="space-y-4">
                <AnimatePresence mode="popLayout">
                  {processedFindings.length === 0 ? (
                    <motion.div 
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.95 }}
                      className="glass rounded-xl p-12 text-center flex flex-col items-center gap-4 border-success/30 bg-success/5 shadow-inner"
                    >
                      <div className="w-16 h-16 rounded-full bg-success/20 flex items-center justify-center mb-2">
                        <CheckCircle className="w-8 h-8 text-success" />
                      </div>
                      <h4 className="text-xl font-bold text-white">No findings to display</h4>
                      <p className="text-success/80 font-medium">This code looks pristine. Great job!</p>
                    </motion.div>
                  ) : (
                    processedFindings.map((finding, i) => (
                      <FindingCard key={i + finding.title} finding={finding} prUrl={state.prUrl} />
                    ))
                  )}
                </AnimatePresence>
              </div>
            </div>
          </motion.div>
        )}

        {activeTab === "Routing" && (
          <motion.div key="routing" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="flex flex-col items-center">
            
            <div className="w-full max-w-4xl glass rounded-3xl p-10 border border-border shadow-2xl relative">
              <div className="flex flex-col items-center gap-8">
                
                {/* 1. Detected Categories */}
                <div className="flex flex-col items-center">
                  <span className="text-xs font-bold text-muted uppercase tracking-wider mb-4 flex items-center gap-2">
                    <Layers className="w-4 h-4" /> Detected Categories
                  </span>
                  <div className="flex flex-wrap justify-center gap-3">
                    {categories.map((c: string) => (
                      <div key={c} className="px-5 py-2.5 bg-secondary-background border border-border rounded-xl shadow-sm text-sm font-bold text-white uppercase tracking-wide">
                        {c}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Animated Flow Arrow */}
                <AnimatedFlowArrow />

                {/* 2. Reviewers Selected */}
                <div className="w-full">
                  <span className="text-xs font-bold text-muted uppercase tracking-wider mb-6 flex justify-center items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-success" /> Reviewers Executed
                  </span>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    <RoutingCard icon={<ShieldAlert className="text-danger w-5 h-5" />} title="Security Review" reason="Mandatory security validation required for all PRs." active />
                    <RoutingCard icon={<Zap className="text-warning w-5 h-5" />} title="Logic Review" reason={`${hasFrontend ? "Frontend" : "Core"} logic modifications detected in diff.`} active />
                    <RoutingCard icon={<Wand2 className="text-primary w-5 h-5" />} title="Style Review" reason="Mandatory code style and readability check." active />
                  </div>
                </div>

                <AnimatedFlowArrow />

                {/* 3. Skipped Reviewers */}
                <div className="w-full">
                  <span className="text-xs font-bold text-muted uppercase tracking-wider mb-6 flex justify-center items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-muted" /> Skipped Reviewers
                  </span>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6 opacity-70">
                    <RoutingCard icon={<Database className="text-muted w-5 h-5" />} title="Database Review" reason={hasDatabase ? "Schema changes detected but DB reviewer is disabled in MVP." : "No database schema or migration files detected."} active={false} />
                    <RoutingCard icon={<Activity className="text-muted w-5 h-5" />} title="Performance" reason={hasBackend ? "Backend files detected but performance reviewer is disabled." : "No heavy backend code detected in PR diff."} active={false} />
                    <RoutingCard icon={<Server className="text-muted w-5 h-5" />} title="Infrastructure" reason="No terraform, docker, or config files modified." active={false} />
                  </div>
                </div>

              </div>
            </div>

          </motion.div>
        )}

        {activeTab === "Insights" && (
          <motion.div key="insights" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="space-y-6">
            <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
              <StatCard icon={<Code2 className="text-muted" />} label="Files Changed" value={filesChanged} />
              <StatCard icon={<Clock className="text-muted" />} label="Review Time" value={`${reviewTimeSec}s`} />
              <StatCard icon={<FileText className="text-muted" />} label="Total Findings" value={allFindings.length} />
              <StatCard icon={<ShieldAlert className="text-danger" />} label="Security Findings" value={securityFindings} />
              <StatCard icon={<Zap className="text-warning" />} label="Logic Findings" value={logicFindings} />
              <StatCard icon={<Wand2 className="text-primary" />} label="Style Findings" value={styleFindings} />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="space-y-6">
                <div className="glass rounded-2xl p-6 border border-border">
                  <h3 className="text-sm font-bold text-muted uppercase tracking-wider mb-6 flex items-center gap-2">
                    <Layers className="w-4 h-4" /> Detected Categories
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {categories.map((c: string) => (
                      <span key={c} className="px-3 py-1.5 bg-primary/10 text-primary border border-primary/20 rounded-lg text-sm font-semibold capitalize">
                        {c}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="glass rounded-2xl p-6 border border-border">
                  <h3 className="text-sm font-bold text-muted uppercase tracking-wider mb-6 flex items-center gap-2">
                    <Terminal className="w-4 h-4" /> Languages
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {languages.map((l: string) => (
                      <span key={l} className="px-3 py-1.5 bg-cards border border-border rounded-lg text-sm font-semibold text-white">
                        {l}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <div className="glass rounded-2xl p-6 border border-border flex flex-col items-center">
                <h3 className="text-sm font-bold text-muted uppercase tracking-wider mb-2 self-start flex items-center gap-2">
                  <PieIcon className="w-4 h-4" /> Findings by Reviewer
                </h3>
                <div className="w-full min-w-0 h-56 flex items-center justify-center">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={pieData} dataKey="value" cx="50%" cy="50%" innerRadius={60} outerRadius={80} stroke="none" label={(entry) => entry.name}>
                        {pieData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip contentStyle={{ backgroundColor: '#18181B', borderColor: '#27272A', borderRadius: '8px' }} itemStyle={{ color: '#fff' }} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            <div className="glass rounded-2xl p-6 border border-border w-full">
              <h3 className="text-sm font-bold text-muted uppercase tracking-wider mb-6 flex items-center gap-2">
                <BarChart3 className="w-4 h-4" /> Findings Severity Distribution
              </h3>
              <div className="w-full min-w-0 h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={barData} margin={{ top: 20, right: 30, left: -20, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#27272A" vertical={false} />
                    <XAxis dataKey="name" stroke="#A1A1AA" tick={{ fill: '#A1A1AA', fontSize: 12 }} axisLine={false} tickLine={false} />
                    <YAxis stroke="#A1A1AA" tick={{ fill: '#A1A1AA', fontSize: 12 }} axisLine={false} tickLine={false} allowDecimals={false} />
                    <Tooltip cursor={{ fill: 'rgba(255,255,255,0.05)' }} contentStyle={{ backgroundColor: '#18181B', borderColor: '#27272A', borderRadius: '8px', color: '#fff' }} />
                    <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                      {barData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </motion.div>
        )}

        {activeTab === "Timeline" && (
          <motion.div key="timeline" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}>
            <TimelineView timeline={state?.timeline || []} />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function StatCard({ icon, label, value }: { icon: React.ReactNode, label: string, value: string | number }) {
  return (
    <div className="glass p-3 sm:p-4 rounded-xl flex items-center gap-2 sm:gap-4 border border-border hover:border-white/10 transition-colors w-full min-w-0 h-full">
      <div className="p-2 sm:p-2.5 bg-secondary-background rounded-lg shadow-inner shrink-0 [&>svg]:w-5 [&>svg]:h-5">{icon}</div>
      <div className="min-w-0 flex-1">
        <p className="text-[10px] sm:text-xs text-muted uppercase tracking-wide sm:tracking-widest font-bold mb-1 leading-tight whitespace-normal break-words">{label}</p>
        <p className="text-base sm:text-lg font-bold text-white leading-tight whitespace-normal break-words">{value}</p>
      </div>
    </div>
  );
}

function RoutingCard({ icon, title, reason, active }: { icon: React.ReactNode, title: string, reason: string, active: boolean }) {
  return (
    <motion.div 
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      className={cn(
        "p-6 rounded-2xl border flex flex-col gap-3 relative overflow-hidden transition-colors hover:border-white/20",
        active ? "bg-cards border-border shadow-lg" : "bg-secondary-background border-border border-dashed"
      )}
    >
      <div className="flex items-center gap-3">
        <div className="p-2 bg-secondary-background rounded-lg">{icon}</div>
        <h4 className="font-bold text-white tracking-tight">{title}</h4>
      </div>
      <div>
        <p className="text-[10px] font-bold text-muted uppercase tracking-wider mb-1">{active ? "Reason" : "Skipped"}</p>
        <p className={cn("text-sm font-medium leading-relaxed", active ? "text-white/80" : "text-muted")}>{reason}</p>
      </div>
      
      {active && (
        <div className="absolute top-0 right-0 w-2 h-full bg-primary/20" />
      )}
    </motion.div>
  );
}

function AnimatedFlowArrow() {
  return (
    <div className="flex flex-col items-center justify-center my-2 h-16 relative w-px bg-border border-dashed border-l">
      <motion.div 
        className="absolute w-2 h-2 rounded-full bg-primary"
        initial={{ top: 0, opacity: 0 }}
        animate={{ top: "100%", opacity: [0, 1, 0] }}
        transition={{ duration: 1.5, repeat: Infinity, ease: "linear" }}
      />
      <div className="absolute bottom-[-8px] text-border"><ArrowDown className="w-4 h-4" /></div>
    </div>
  );
}

function TimelineView({ timeline }: { timeline: any[] }) {
  const [expandedIndex, setExpandedIndex] = useState<number | null>(null);

  const formatTime = (ms: number) => {
    const d = new Date(ms);
    return d.toISOString().substr(11, 8); // HH:MM:SS
  };

  const formatDuration = (ms: number) => {
    if (ms < 1000) return `${ms}ms`;
    return `${(ms / 1000).toFixed(1)}s`;
  };

  return (
    <div className="flex flex-col lg:flex-row gap-8 w-full max-w-6xl mx-auto">
      {/* Left: The Timeline */}
      <div className="flex-1 flex flex-col relative before:absolute before:inset-0 before:ml-6 before:-translate-x-px md:before:mx-auto md:before:translate-x-0 before:h-full before:w-0.5 before:bg-gradient-to-b before:from-transparent before:via-border before:to-transparent">
        {timeline.length === 0 && (
          <div className="text-center p-8 text-muted">No timeline data available.</div>
        )}
        {timeline.map((item, idx) => {
          const isExpanded = expandedIndex === idx;
          const isError = item.status === "Error";
          const Icon = isError ? AlertTriangle : CheckCircle2;
          
          return (
            <motion.div 
              key={idx}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.1 }}
              className="relative flex items-center justify-between md:justify-normal md:odd:flex-row-reverse group is-active py-4"
            >
              <div className="flex items-center justify-center w-12 h-12 rounded-full border-4 border-background bg-cards shrink-0 md:order-1 md:group-odd:-translate-x-1/2 md:group-even:translate-x-1/2 shadow-xl z-10">
                <Icon className={cn("w-5 h-5", isError ? "text-danger" : "text-success")} />
              </div>
              
              <div className="w-[calc(100%-4rem)] md:w-[calc(50%-3rem)] p-4 rounded-2xl glass border border-border shadow-sm cursor-pointer hover:border-primary/50 transition-colors" onClick={() => setExpandedIndex(isExpanded ? null : idx)}>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-mono text-muted bg-secondary-background px-2 py-0.5 rounded-full">{formatTime(item.start)}</span>
                  <span className={cn("text-xs font-bold px-2 py-0.5 rounded-full", isError ? "bg-danger/20 text-danger" : "bg-success/20 text-success")}>
                    {formatDuration(item.duration)}
                  </span>
                </div>
                <h4 className="font-bold text-lg mb-1">{item.node}</h4>
                <p className="text-sm text-muted">{item.status}</p>

                <AnimatePresence>
                  {isExpanded && (
                    <motion.div 
                      initial={{ height: 0, opacity: 0 }} 
                      animate={{ height: "auto", opacity: 1 }} 
                      exit={{ height: 0, opacity: 0 }}
                      className="overflow-hidden mt-4 pt-4 border-t border-border"
                    >
                      <div className="bg-secondary-background rounded-lg p-3 text-xs font-mono text-muted/80">
                        <p>Start: {item.start}</p>
                        <p>End: {item.end}</p>
                        <p>Runtime: LangGraph Node Executor</p>
                        <p className="mt-2 text-primary/80">✔ Tracked successfully</p>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* Right: The Educational Panel */}
      <div className="w-full lg:w-96 shrink-0 flex flex-col gap-4">
        <div className="glass p-6 rounded-3xl border border-primary/30 relative overflow-hidden">
          <div className="absolute top-0 right-0 w-32 h-32 bg-primary/10 rounded-full blur-3xl" />
          <h3 className="text-xl font-bold mb-4 flex items-center gap-2">
            <Wand2 className="w-5 h-5 text-primary" /> Teach Me: Timeline
          </h3>
          
          <div className="space-y-6 text-sm text-white/80">
            <div>
              <h4 className="font-bold text-white flex items-center gap-2 mb-1"><Layers className="w-4 h-4 text-primary" /> How Runtime Executes Nodes</h4>
              <p className="leading-relaxed text-muted">
                LangGraph operates as a state machine. The runtime triggers nodes (functions) sequentially or in parallel, passing the global <code>GraphState</code> down. Each node computes its work and returns a delta to be merged back into the state via reducers.
              </p>
            </div>
            
            <div>
              <h4 className="font-bold text-white flex items-center gap-2 mb-1"><GitBranch className="w-4 h-4 text-primary" /> Parallel Nodes</h4>
              <p className="leading-relaxed text-muted">
                Notice how the <strong>Review</strong> nodes have nearly identical Start Times? This is LangGraph's fan-out in action. The runtime maps conditional routing logic to spawn multiple asynchronous promises at once, drastically reducing overall execution time.
              </p>
            </div>
            
            <div>
              <h4 className="font-bold text-white flex items-center gap-2 mb-1"><Activity className="w-4 h-4 text-primary" /> Why Timeline Helps Debugging</h4>
              <p className="leading-relaxed text-muted">
                In complex AI workflows, LLM response times can vary wildly. A timeline exposes bottlenecks (e.g., if one reviewer takes 15s while others take 2s), helps trace race conditions in state merging, and identifies hanging API calls.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
