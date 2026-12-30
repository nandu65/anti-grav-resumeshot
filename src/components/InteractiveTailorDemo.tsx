import { useState, useEffect } from "react";
import { Sparkles, CheckCircle2, ArrowRight, Zap, Target, TrendingUp, ShieldCheck, Flame } from "lucide-react";
import { Button } from "@/components/ui/button";

interface DemoRole {
  id: string;
  role: string;
  color: string;
  initialScore: number;
  tailoredScore: number;
  beforeBullet: string;
  afterBullet: string;
  addedKeywords: string[];
}

// Made-up examples. Each rewrite keeps to what the original line says, like the real tool.
const DEMO_ROLES: DemoRole[] = [
  {
    id: "sde",
    role: "Frontend Engineer",
    color: "#3B82F6",
    initialScore: 58,
    tailoredScore: 71,
    beforeBullet: "Worked on website frontend using React and fixed some performance bugs on checkout pages.",
    afterBullet: "Built website frontend features in React and fixed performance bugs on the checkout pages.",
    addedKeywords: ["React", "Frontend", "Performance", "Checkout"],
  },
  {
    id: "pm",
    role: "Product Manager",
    color: "#FC8019",
    initialScore: 55,
    tailoredScore: 68,
    beforeBullet: "Was responsible for product roadmap for food delivery app and helped engineering teams with sprints.",
    afterBullet: "Managed the product roadmap for a food delivery app and supported engineering teams through sprints.",
    addedKeywords: ["Product roadmap", "Engineering teams", "Sprints"],
  },
  {
    id: "data",
    role: "Data Analyst",
    color: "#10B981",
    initialScore: 61,
    tailoredScore: 73,
    beforeBullet: "Did weekly sales reports in Excel, also used SQL for getting the data.",
    afterBullet: "Prepared weekly sales reports in Excel, using SQL to extract the data.",
    addedKeywords: ["SQL", "Excel", "Sales reports"],
  },
];

export function InteractiveTailorDemo() {
  const [selectedRole, setSelectedRole] = useState<DemoRole>(DEMO_ROLES[0]);
  const [isTailoring, setIsTailoring] = useState(false);
  const [displayScore, setDisplayScore] = useState(DEMO_ROLES[0].tailoredScore);
  const [activeTab, setActiveTab] = useState<"after" | "diff" | "before">("after");

  const handleRoleSelect = (role: DemoRole) => {
    if (role.id === selectedRole.id) return;
    setIsTailoring(true);
    setSelectedRole(role);
    setDisplayScore(role.initialScore);

    // Animate score roll
    const start = role.initialScore;
    const end = role.tailoredScore;
    const duration = 650;
    const startTime = performance.now();

    const animate = (currentTime: number) => {
      const elapsed = currentTime - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const ease = 1 - Math.pow(1 - progress, 3);
      const current = Math.round(start + (end - start) * ease);
      setDisplayScore(current);

      if (progress < 1) {
        requestAnimationFrame(animate);
      } else {
        setIsTailoring(false);
      }
    };
    requestAnimationFrame(animate);
  };

  return (
    <div className="relative w-full rounded-3xl border border-zinc-200/80 dark:border-white/[0.12] bg-white/95 dark:bg-[#0d1017]/95 p-6 sm:p-8 shadow-xl dark:shadow-2xl backdrop-blur-2xl overflow-hidden transition-colors duration-300">
      {/* Background aurora ambient lights */}
      <div className="absolute top-0 right-1/4 w-96 h-96 bg-emerald-500/10 rounded-full blur-[100px] pointer-events-none" />
      <div className="absolute bottom-0 left-1/4 w-80 h-80 bg-teal-500/10 rounded-full blur-[90px] pointer-events-none" />

      {/* Top Header & Role Selector */}
      <div className="relative z-10 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6 pb-6 border-b border-zinc-200/80 dark:border-white/[0.08]">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400 mb-2">
            <Flame className="h-3.5 w-3.5" /> Example
          </div>
          <h3 className="font-display text-xl sm:text-2xl font-extrabold text-zinc-900 dark:text-white">
            Same facts, clearer wording
          </h3>
          <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 mt-1">
            Pick a role to see how a line can be reworded without adding anything you didn't do.
          </p>
        </div>

        {/* Target Role Pills */}
        <div className="flex flex-wrap items-center gap-2 p-1.5 rounded-2xl bg-zinc-100 dark:bg-[#161922] border border-zinc-200/80 dark:border-white/[0.06]">
          {DEMO_ROLES.map((r) => {
            const isSelected = r.id === selectedRole.id;
            return (
              <button
                key={r.id}
                type="button"
                onClick={() => handleRoleSelect(r)}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  isSelected
                    ? "bg-gradient-to-r from-emerald-500 to-teal-500 text-slate-950 shadow-md shadow-emerald-500/20 scale-[1.02]"
                    : "text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-200/60 dark:hover:bg-white/5"
                }`}
              >
                <span
                  className="h-2 w-2 rounded-full shrink-0"
                  style={{ backgroundColor: isSelected ? "#022c22" : r.color }}
                />
                <span>{r.role}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Interactive Stage Grid */}
      <div className="relative z-10 grid lg:grid-cols-12 gap-6 mt-6 items-stretch">
        {/* Left Column: Live ATS Match Gauge & Keywords (4 cols) */}
        <div className="lg:col-span-4 rounded-2xl border border-zinc-200/80 dark:border-white/[0.08] bg-slate-50/80 dark:bg-[#11141b] p-5 flex flex-col justify-between shadow-md dark:shadow-lg">
          <div>
            <div className="flex items-center justify-between text-xs text-zinc-600 dark:text-zinc-400 mb-4">
              <span className="font-semibold uppercase tracking-wider text-[11px]">Example score</span>
              <span className="text-emerald-600 dark:text-emerald-400 font-bold flex items-center gap-1 font-mono">
                <Zap className="h-3 w-3" /> {selectedRole.initialScore} → {selectedRole.tailoredScore}
              </span>
            </div>

            {/* Circular Gauge */}
            <div className="flex items-center gap-4 p-4 rounded-xl bg-white dark:bg-[#161922] border border-zinc-200/80 dark:border-white/[0.06] mb-5 shadow-sm">
              <div className="relative h-20 w-20 shrink-0">
                <svg viewBox="0 0 100 100" className="h-20 w-20 -rotate-90">
                  <circle cx="50" cy="50" r="42" fill="none" stroke="currentColor" className="text-zinc-200 dark:text-zinc-800" strokeWidth="8" />
                  <circle
                    cx="50"
                    cy="50"
                    r="42"
                    fill="none"
                    stroke="#10b981"
                    strokeWidth="8"
                    strokeLinecap="round"
                    strokeDasharray={`${(displayScore / 100) * 2 * Math.PI * 42} ${2 * Math.PI * 42}`}
                    className="transition-all duration-300"
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-2xl font-black text-zinc-900 dark:text-white font-mono">{displayScore}</span>
                  <span className="text-[9px] text-zinc-500 dark:text-zinc-400 font-mono -mt-1">/ 100</span>
                </div>
              </div>

              <div>
                <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 block">
                  Example only
                </span>
                <span className="text-[11px] text-zinc-600 dark:text-zinc-400 block mt-0.5">Target: {selectedRole.role}</span>
              </div>
            </div>

            {/* Matched Keywords Radar */}
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-600 dark:text-zinc-400 mb-2 flex items-center justify-between">
                <span>Job keywords in this line</span>
                <span className="text-emerald-600 dark:text-emerald-400 font-mono text-[10px]">{selectedRole.addedKeywords.length} found</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {selectedRole.addedKeywords.map((kw, i) => (
                  <span
                    key={kw}
                    className="inline-flex items-center gap-1 text-[11px] px-2.5 py-1 rounded-lg bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25 font-mono animate-in fade-in zoom-in-95 duration-300"
                    style={{ animationDelay: `${i * 100}ms` }}
                  >
                    <CheckCircle2 className="h-3 w-3 text-emerald-500 dark:text-emerald-400" />
                    {kw}
                  </span>
                ))}
              </div>
            </div>
          </div>

          <div className="pt-4 mt-4 border-t border-zinc-200/80 dark:border-white/[0.06] flex items-center gap-2 text-xs text-zinc-600 dark:text-zinc-400">
            <ShieldCheck className="h-4 w-4 text-emerald-500 dark:text-emerald-400 shrink-0" />
            <span>Structured single-column layout for clean ATS text extraction</span>
          </div>
        </div>

        {/* Right Column: Bullet Point Transformation & Interactive Diff View (8 cols) */}
        <div className="lg:col-span-8 rounded-2xl border border-zinc-200/80 dark:border-white/[0.08] bg-slate-50/80 dark:bg-[#11141b] p-5 sm:p-6 flex flex-col justify-between shadow-md dark:shadow-lg">
          <div>
            {/* View Switcher Tabs */}
            <div className="flex items-center justify-between pb-4 border-b border-zinc-200/80 dark:border-white/[0.06] mb-4">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-emerald-500 dark:text-emerald-400" />
                <span className="font-bold text-sm text-zinc-900 dark:text-zinc-100">Experience Bullet Transformation</span>
              </div>
              <div className="flex items-center gap-1 bg-zinc-200/70 dark:bg-[#161922] p-1 rounded-xl border border-zinc-200/80 dark:border-white/[0.06]">
                <button
                  type="button"
                  onClick={() => setActiveTab("after")}
                  className={`px-3 py-1 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                    activeTab === "after" ? "bg-emerald-500 text-slate-950 shadow-sm" : "text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white"
                  }`}
                >
                  Tailored (AI)
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab("diff")}
                  className={`px-3 py-1 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                    activeTab === "diff" ? "bg-emerald-500 text-slate-950 shadow-sm" : "text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white"
                  }`}
                >
                  Before vs After
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab("before")}
                  className={`px-3 py-1 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                    activeTab === "before" ? "bg-emerald-500 text-slate-950 shadow-sm" : "text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white"
                  }`}
                >
                  Original
                </button>
              </div>
            </div>

            {/* Bullet Display Box */}
            <div className="min-h-[160px] flex flex-col justify-center">
              {activeTab === "after" && (
                <div className="p-4 rounded-xl bg-white dark:bg-[#161922] border border-emerald-500/30 text-zinc-900 dark:text-zinc-100 text-sm sm:text-base leading-relaxed animate-in fade-in duration-300 shadow-sm">
                  <div className="flex items-start gap-2.5">
                    <span className="h-5 w-5 rounded-full bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0 mt-0.5 font-bold text-xs">
                      ✓
                    </span>
                    <div>
                      <p className="font-medium text-zinc-900 dark:text-zinc-100">{selectedRole.afterBullet}</p>
                      <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold">
                        <span className="px-2 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/20">Same facts</span>
                        <span className="px-2 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/20">Clear action verbs</span>
                        <span className="px-2 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/20">No invented numbers</span>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {activeTab === "before" && (
                <div className="p-4 rounded-xl bg-white dark:bg-[#161922] border border-red-500/20 text-zinc-500 dark:text-zinc-400 text-sm sm:text-base leading-relaxed animate-in fade-in duration-300 shadow-sm">
                  <div className="flex items-start gap-2.5">
                    <span className="h-5 w-5 rounded-full bg-red-500/20 text-red-500 dark:text-red-400 flex items-center justify-center shrink-0 mt-0.5 font-bold text-xs">
                      ✕
                    </span>
                    <div>
                      <p className="line-through opacity-75">{selectedRole.beforeBullet}</p>
                      <div className="mt-3 text-[11px] text-red-500 dark:text-red-400 font-semibold">
                        Vague wording • The main work is hard to spot
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {activeTab === "diff" && (
                <div className="space-y-3 animate-in fade-in duration-300">
                  <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/20 border border-red-500/20 text-xs text-red-700 dark:text-red-300 flex items-start gap-2">
                    <span className="font-bold shrink-0 text-red-500 dark:text-red-400">- BEFORE:</span>
                    <span className="line-through">{selectedRole.beforeBullet}</span>
                  </div>
                  <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-500/30 text-xs text-emerald-800 dark:text-emerald-200 flex items-start gap-2">
                    <span className="font-bold shrink-0 text-emerald-600 dark:text-emerald-400">+ AFTER:</span>
                    <span>{selectedRole.afterBullet}</span>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Bottom Callout & Quick Launch */}
          <div className="pt-4 mt-4 border-t border-zinc-200/80 dark:border-white/[0.06] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div className="text-xs text-zinc-600 dark:text-zinc-400">
              Try it with your own resume.
            </div>
            <Button asChild size="sm" className="bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-bold rounded-xl h-9 px-5 cursor-pointer">
              <a href="/tools/resume-builder">
                Open the Resume Builder <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
              </a>
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
