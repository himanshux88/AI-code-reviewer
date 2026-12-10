"use client";

import { useState } from "react";
import { ArrowRight, ShieldCheck, Zap, Code2, GitMerge } from "lucide-react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

interface HeroProps {
  onAnalyze: (url: string) => void;
}

export default function Hero({ onAnalyze }: HeroProps) {
  const [url, setUrl] = useState("");

  const isValidUrl = (url: string) => {
    return /^https:\/\/github\.com\/[^/]+\/[^/]+\/pull\/\d+$/.test(url);
  };

  const valid = isValidUrl(url);
  const showError = url.length > 0 && !valid;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (valid) {
      onAnalyze(url);
    }
  };

  return (
    <div className="flex flex-col items-center justify-center text-center space-y-6 py-8">
      <div className="space-y-3">
        <h1 className="text-3xl sm:text-4xl md:text-5xl font-semibold tracking-tight">
          AI Code <span className="text-primary">Reviewer</span>
        </h1>
        <p className="text-sm sm:text-base text-muted max-w-2xl mx-auto">
          Review any GitHub Pull Request in seconds using AI. <br />
          Powered by LangGraph.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="w-full max-w-2xl relative group">
        <div className="absolute inset-0 bg-primary/20 rounded-2xl blur-xl group-hover:bg-primary/30 transition-all opacity-50" />
        <div className="relative glass p-2 rounded-2xl flex items-center shadow-2xl">
          <input
            type="text"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://github.com/vercel/next.js/pull/12345"
            className="flex-1 bg-transparent border-none outline-none px-4 py-3 text-sm sm:text-base placeholder:text-muted/50 w-full"
          />
          <button
            type="submit"
            disabled={!valid}
            className={cn(
              "px-5 py-2.5 rounded-xl text-sm font-medium flex items-center gap-2 transition-all duration-300",
              valid 
                ? "bg-primary hover:bg-primary/90 text-white shadow-lg shadow-primary/25 cursor-pointer" 
                : "bg-cards text-muted cursor-not-allowed"
            )}
          >
            Analyze <ArrowRight className="w-5 h-5" />
          </button>
        </div>
        {showError && (
          <p className="absolute -bottom-8 left-4 text-danger text-sm font-medium">
            Invalid GitHub Pull Request URL
          </p>
        )}
      </form>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 w-full pt-5">
        <FeatureCard icon={<ShieldCheck className="w-5 h-5 text-success" />} title="Security Review" />
        <FeatureCard icon={<Zap className="w-5 h-5 text-warning" />} title="Logic Review" />
        <FeatureCard icon={<Code2 className="w-5 h-5 text-primary" />} title="Style Review" />
        <FeatureCard icon={<GitMerge className="w-5 h-5 text-white" />} title="Parallel Execution" />
      </div>
    </div>
  );
}

function FeatureCard({ icon, title }: { icon: React.ReactNode, title: string }) {
  return (
    <div className="glass rounded-xl p-3 flex items-center justify-center gap-2 hover:bg-secondary-background/50 transition-colors">
      {icon}
      <span className="text-sm font-medium">{title}</span>
    </div>
  );
}
