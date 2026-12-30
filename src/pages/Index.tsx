import { Link } from "react-router-dom";
import { useEffect, useState } from "react";
import { ArrowRight, Sparkles, FileText, Target, Zap, CheckCircle2, BarChart3, ShieldCheck, Mail, Layers, GitCompare, Gauge, SlidersHorizontal, Download, Building2, GraduationCap, Lock, RefreshCw, Clock, Users, TrendingUp, ShieldOff, KeyRound, Trash2, Wand2, Trophy, Eye } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Navbar } from "@/components/Navbar";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { ExitIntentPopup } from "@/components/ExitIntentPopup";
import { FloatingResume } from "@/components/FloatingResume";
import { SkillConstellation } from "@/components/SkillConstellation";
import { InteractiveTailorDemo } from "@/components/InteractiveTailorDemo";
import { SpotlightCard } from "@/components/SpotlightCard";
import { TryNow } from "@/components/TryNow";
import { OnboardingTour, shouldAutoStartTour } from "@/components/OnboardingTour";

const Index = () => {
  const [tourOpen, setTourOpen] = useState(false);
  useEffect(() => {
    const start = () => setTourOpen(true);
    window.addEventListener("tour:start", start);
    // Auto-start once for new users, after layout settles
    if (shouldAutoStartTour()) {
      const t = setTimeout(() => setTourOpen(true), 900);
      return () => { clearTimeout(t); window.removeEventListener("tour:start", start); };
    }
    return () => window.removeEventListener("tour:start", start);
  }, []);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#090b0e] text-zinc-800 dark:text-zinc-100 selection:bg-emerald-500/30 selection:text-emerald-700 dark:selection:text-emerald-200 transition-colors duration-300">
      <Navbar />
      <OnboardingTour open={tourOpen} onClose={() => setTourOpen(false)} />

      {/* ================================================================
          HERO SECTION: Split Layout with Ambient Celestial Constellation
          ================================================================ */}
      <section data-tour="hero" className="relative overflow-hidden pt-12 pb-20 md:pt-16 md:pb-28">
        {/* Background Mesh and Constellation Galaxy */}
        <div className="absolute inset-0 bg-radial-gradient from-emerald-100/40 dark:from-emerald-950/20 via-slate-50/90 dark:via-[#090b0e]/90 to-slate-50 dark:to-[#090b0e] pointer-events-none" />
        <SkillConstellation />

        {/* Ambient Top Glow */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[350px] bg-emerald-500/10 rounded-full blur-[120px] pointer-events-none" />

        <div className="container relative z-10 mx-auto px-4 sm:px-6">
          <div className="grid lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            
            {/* Left Column: Hero Value Proposition */}
            <div className="lg:col-span-7 flex flex-col items-start text-left">
              {/* Badge */}
              <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-4 py-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400 mb-6 backdrop-blur-md animate-fade-in shadow-sm">
                <Sparkles className="h-3.5 w-3.5 animate-pulse" />
                <span>AI-Powered ATS Resume Optimization & Builder</span>
              </div>

              {/* Main Headline */}
              <h1 className="font-display text-4xl sm:text-5xl md:text-6xl font-extrabold tracking-tight text-balance leading-[1.12] text-zinc-950 dark:text-white">
                Land more interviews with a{" "}
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-emerald-600 via-teal-500 to-emerald-400 dark:from-emerald-400 dark:via-teal-300 dark:to-emerald-200">
                  resume that fits.
                </span>
              </h1>

              {/* Description */}
              <p className="mt-5 text-base sm:text-lg text-zinc-600 dark:text-zinc-400 max-w-xl leading-relaxed">
                Paste a job description and see how well your resume matches, which keywords are missing, and how to word your real experience better.
              </p>

              {/* Product capability highlights (honest, verifiable capabilities) */}
              <div className="mt-6 flex flex-wrap items-center gap-3">
                <div className="inline-flex items-center gap-2 rounded-full border border-border bg-surface px-3.5 py-1.5 text-xs font-medium text-foreground shadow-sm">
                  <TrendingUp className="h-4 w-4 text-primary" aria-hidden="true" />
                  <span>35 structured templates</span>
                </div>
                <div className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-3.5 py-1.5 text-xs font-medium text-foreground shadow-sm">
                  <ShieldCheck className="h-4 w-4 text-primary" aria-hidden="true" />
                  <span>No invented experience or numbers</span>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="mt-8 flex flex-wrap items-center gap-3.5 w-full sm:w-auto">
                <Button asChild size="lg" className="bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-bold shadow-lg shadow-emerald-500/25 h-12 px-7 text-base rounded-xl cursor-pointer">
                  <Link to="/auth">
                    Tailor My Resume <ArrowRight className="ml-1.5 h-4 w-4" />
                  </Link>
                </Button>
                <Button asChild size="lg" variant="outline" className="h-12 px-7 text-base rounded-xl border-zinc-300 dark:border-white/[0.12] bg-white dark:bg-[#11141b] text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-[#161922] hover:text-zinc-950 dark:hover:text-white cursor-pointer shadow-sm">
                  <Link to="/tools/resume-builder">
                    Build New Resume
                  </Link>
                </Button>
              </div>

              {/* Trust Badges */}
              <div className="mt-8 pt-6 border-t border-zinc-200/80 dark:border-white/[0.06] flex flex-wrap items-center gap-4 text-xs text-zinc-500 dark:text-zinc-400">
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-500 dark:text-emerald-400" /> No credit card required
                </span>
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-500 dark:text-emerald-400" /> 1 Free optimization
                </span>
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-primary" aria-hidden="true" /> Searchable PDF &amp; editable DOCX
                </span>
              </div>
            </div>

            {/* Right Column: Interactive 3D Showcase Card */}
            <div className="lg:col-span-5 relative w-full flex justify-center mt-6 lg:mt-0">
              <FloatingResume />
            </div>

          </div>
        </div>
      </section>

      {/* ================================================================
          INTERACTIVE AI TAILOR SIMULATOR & ATS LIVE ENGINE
          ================================================================ */}
      <InteractiveTailorDemo />

      {/* ================================================================
          ATS SCORE + AI RESUME BUILDER — SIDE BY SIDE PLAYGROUND
          ================================================================ */}
      <section className="relative overflow-hidden border-b border-zinc-200/80 dark:border-white/[0.08] bg-slate-100/60 dark:bg-[#0c0e14] py-16 sm:py-20 transition-colors duration-300">
        {/* Ambient glow effects */}
        <div className="absolute top-1/4 -left-20 w-80 h-80 bg-emerald-500/10 rounded-full blur-[120px] pointer-events-none" />
        <div className="absolute bottom-1/4 -right-20 w-80 h-80 bg-teal-500/10 rounded-full blur-[120px] pointer-events-none" />

        <div className="container mx-auto px-4 sm:px-6 relative z-10">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 lg:gap-8 items-stretch">
            
            {/* Left Card: ATS Score (Try before signup) */}
            <div data-tour="try-now" className="min-w-0 bg-white dark:bg-[#11141b] rounded-2xl border border-zinc-200/90 dark:border-white/[0.1] p-6 sm:p-8 shadow-xl flex flex-col justify-between hover:border-emerald-500/30 transition-all duration-300">
              <TryNow />
            </div>

            {/* Right Card: AI Resume Builder Showcase */}
            <div data-tour="resume-builder" className="min-w-0 rounded-2xl border border-zinc-200/90 dark:border-white/[0.1] bg-white dark:bg-[#11141b] p-6 sm:p-8 shadow-xl flex flex-col justify-between hover:border-emerald-500/30 transition-all duration-300">
              <div>
                {/* Header Badge */}
                <div className="flex items-center justify-between gap-2 mb-5">
                  <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/20 bg-emerald-500/10 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.18em] text-emerald-600 dark:text-emerald-400">
                    <Sparkles className="h-3.5 w-3.5" /> <span>AI Resume Builder</span>
                  </div>
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-zinc-500 dark:text-zinc-400 bg-zinc-100 dark:bg-white/[0.05] border border-zinc-200 dark:border-white/[0.08] px-2.5 py-1 rounded-full">
                    <Clock className="h-3 w-3 text-emerald-500" /> ~3 Mins
                  </span>
                </div>

                <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-zinc-900 dark:text-white leading-tight">
                  Build a recruiter-ready resume in <span className="text-emerald-600 dark:text-emerald-400">3 minutes</span>
                </h2>
                <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                  No existing resume? Pick an ATS-friendly single-column template and let AI refine your real experience into clear, impactful bullet points.
                </p>

                {/* Interactive Mini Resume Showcase Preview (Fictional Example) */}
                <div className="mt-5 rounded-xl border border-zinc-200/90 dark:border-white/[0.08] bg-slate-50 dark:bg-[#161922] p-4 sm:p-5 shadow-inner">
                  {/* Candidate Header preview */}
                  <div className="flex items-center justify-between pb-3 border-b border-zinc-200 dark:border-white/[0.08]">
                    <div>
                      <div className="font-bold text-xs sm:text-sm text-zinc-900 dark:text-zinc-100 flex items-center gap-1.5">
                        Sarah Jenkins <span className="text-[11px] text-zinc-400 font-normal">· Fictional Sample</span>
                      </div>
                      <div className="text-[10px] text-zinc-500 dark:text-zinc-400 font-mono">Stanford Template · Single-Column Layout</div>
                    </div>
                    <div className="inline-flex items-center gap-1 text-[10px] sm:text-xs font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border border-emerald-500/30 px-2 py-0.5 rounded-full">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-ping" /> Sample JD Match
                    </div>
                  </div>

                  {/* AI Bullet Rewrite Before/After */}
                  <div className="mt-3 space-y-2">
                    <div className="rounded-lg bg-white dark:bg-[#10131a] border border-zinc-200/80 dark:border-white/[0.06] p-2.5">
                      <div className="flex items-center justify-between text-[10px] font-semibold text-zinc-400 dark:text-zinc-500 mb-1">
                        <span>BEFORE (RAW DRAFT)</span>
                        <span className="text-rose-500 dark:text-rose-400">Generic</span>
                      </div>
                      <p className="text-[11px] text-zinc-500 dark:text-zinc-400 line-through">
                        "Was responsible for writing React code and I fixed bugs in the backend SQL database."
                      </p>
                    </div>

                    <div className="rounded-lg bg-emerald-500/[0.07] border border-emerald-500/30 p-2.5">
                      <div className="flex items-center justify-between text-[10px] font-bold text-emerald-600 dark:text-emerald-400 mb-1">
                        <span className="flex items-center gap-1"><Wand2 className="h-3 w-3" /> AI SUGGESTION</span>
                        <span className="bg-emerald-500/20 px-1.5 py-0.2 rounded text-[9px]">Same facts</span>
                      </div>
                      <p className="text-[11px] font-medium text-zinc-800 dark:text-zinc-200">
                        "Wrote React code and fixed bugs in the backend SQL database."
                      </p>
                    </div>
                  </div>

                  {/* Template Format Chips */}
                  <div className="mt-3 pt-2.5 border-t border-zinc-200 dark:border-white/[0.06] flex items-center justify-between gap-2">
                    <span className="text-[10px] text-zinc-500 dark:text-zinc-400 font-medium">Layout Styles:</span>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-[9px] bg-white dark:bg-white/[0.08] text-zinc-700 dark:text-zinc-300 border border-zinc-200 dark:border-white/[0.1] px-2 py-0.5 rounded font-medium">✨ Modern Tech</span>
                      <span className="text-[9px] bg-white dark:bg-white/[0.08] text-zinc-700 dark:text-zinc-300 border border-zinc-200 dark:border-white/[0.1] px-2 py-0.5 rounded font-medium">🏛️ Classic Harvard</span>
                      <span className="text-[9px] bg-white dark:bg-white/[0.08] text-zinc-700 dark:text-zinc-300 border border-zinc-200 dark:border-white/[0.1] px-2 py-0.5 rounded font-medium">⚡ Minimal Compact</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Action Footer */}
              <div className="mt-6 pt-5 border-t border-zinc-200/80 dark:border-white/[0.06] flex flex-col sm:flex-row items-center justify-between gap-3">
                <Button asChild size="lg" className="w-full sm:w-auto bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-bold h-11 px-7 text-sm rounded-xl cursor-pointer shadow-md transition-all hover:shadow-[0_0_20px_rgba(16,185,129,0.35)]">
                  <Link to="/tools/resume-builder">
                    Launch Resume Builder <ArrowRight className="ml-1.5 h-4 w-4" />
                  </Link>
                </Button>
                <div className="flex flex-wrap items-center gap-x-3 text-xs text-zinc-500 dark:text-zinc-400">
                  <span className="inline-flex items-center gap-1"><CheckCircle2 className="h-3.5 w-3.5 text-primary" aria-hidden="true" /> Structured Parsing</span>
                  <span className="inline-flex items-center gap-1"><CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" /> 1-Click PDF</span>
                  <span className="inline-flex items-center gap-1"><CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" /> AI Suggestions</span>
                </div>
              </div>
            </div>

          </div>
        </div>
      </section>

      {/* ================================================================
          CORE FEATURES GRID WITH SPOTLIGHT PHYSICS
          ================================================================ */}
      <section className="container mx-auto px-4 sm:px-6 py-20 sm:py-24">
        <div className="text-center max-w-2xl mx-auto mb-14 sm:mb-16">
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/20 bg-emerald-500/10 px-3.5 py-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400 mb-3">
            <Target className="h-3.5 w-3.5" /> Built for Modern ATS Systems
          </div>
          <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-zinc-900 dark:text-white">
            Everything you need to get hired
          </h2>
          <p className="mt-3 text-sm sm:text-base text-zinc-600 dark:text-zinc-400">
            A comprehensive intelligence toolkit to optimize every line of your resume for target roles.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-5 sm:gap-6">
          {[
            { icon: Target, title: "ATS Match Score", desc: "Get an instant 0–100 score showing exactly how well your resume matches the job description." },
            { icon: Zap, title: "AI-Rewritten Bullets", desc: "Clearer, stronger wording for what you really did. We never add numbers or skills you didn't give us." },
            { icon: BarChart3, title: "Missing Keyword Radar", desc: "See which skills, tools, and certifications the job asks for that your resume doesn't show." },
            { icon: FileText, title: "Tailored Summary", desc: "Get a short profile summary for the job, written only from your own resume." },
            { icon: ShieldCheck, title: "Clean PDF & DOCX Export", desc: "Export selectable-text PDF and DOCX templates structured for reliable text extraction across common ATS parsers." },
            { icon: Sparkles, title: "Cross-Industry Adaptation", desc: "From software engineering and data to product, marketing, and operations." },
          ].map(({ icon: Icon, title, desc }) => (
            <SpotlightCard
              key={title}
              className="group p-6 sm:p-7 shadow-md hover:-translate-y-1 transition-all duration-300"
            >
              <div className="h-11 w-11 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 flex items-center justify-center mb-5 group-hover:bg-emerald-500 group-hover:text-slate-950 transition-colors">
                <Icon className="h-5 w-5" />
              </div>
              <h3 className="font-semibold text-lg text-zinc-900 dark:text-white">{title}</h3>
              <p className="mt-2 text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">{desc}</p>
            </SpotlightCard>
          ))}
        </div>
      </section>

      {/* ================================================================
          PRO TOOLKIT SHOWCASE
          ================================================================ */}
      <section className="bg-slate-100/60 dark:bg-[#0c0e14] border-y border-zinc-200/80 dark:border-white/[0.08] py-20 sm:py-24 transition-colors duration-300">
        <div className="container mx-auto px-4 sm:px-6">
          <div className="text-center max-w-2xl mx-auto mb-14">
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/20 bg-emerald-500/10 px-3.5 py-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400 mb-3">
              <Sparkles className="h-3.5 w-3.5" /> All-in-One Platform
            </div>
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-zinc-900 dark:text-white">
              A Complete Job-Search Toolkit
            </h2>
            <p className="mt-3 text-sm text-zinc-600 dark:text-zinc-400">
              Powerful tools designed to elevate your job applications from end to end.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
            {[
              { icon: Wand2, title: "AI Resume Builder", desc: "Build a structured, ATS-compliant resume with AI bullet points in minutes.", tag: "Builder", to: "/tools/resume-builder" },
              { icon: Mail, title: "Cover Letter Generator", desc: "Generate a custom, compelling cover letter matching your resume and JD.", tag: "AI", to: "/tools/cover-letter" },
              { icon: GitCompare, title: "Before / After Diff", desc: "Visualize word-level optimizations and keyword additions clearly.", tag: "Visual", to: "/tools/diff" },
              { icon: Gauge, title: "Keyword Density Meter", desc: "Ensure your resume satisfies ATS search algorithms without keyword stuffing.", tag: "ATS", to: "/tools/keyword-density" },
              { icon: Building2, title: "Company Research Brief", desc: "Instant AI summary of the company culture and interview focus areas.", tag: "Research", to: "/tools/company-brief" },
              { icon: GraduationCap, title: "Skill Gap Analysis", desc: "Pinpoint missing technical credentials and actionable steps to bridge them.", tag: "Growth", to: "/tools/skill-gap" },
              { icon: Trophy, title: "ATS Multi-Compare", desc: "Score and compare multiple resume variations against one job description.", tag: "Compare", to: "/tools/ats-compare" },
              { icon: Eye, title: "6-Second Recruiter View", desc: "Simulate what a human recruiter reads in their initial 6-second scan.", tag: "Recruiter", to: "/tools/recruiter-view" },
            ].map(({ icon: Icon, title, desc, tag, to }) => (
              <Link
                to={to}
                key={title}
                className="group relative rounded-2xl border border-zinc-200/80 dark:border-white/[0.08] bg-white dark:bg-[#11141b] hover:bg-slate-50 dark:hover:bg-[#161922] p-5 shadow-sm hover:border-emerald-500/40 hover:-translate-y-0.5 transition-all duration-300 block"
              >
                <div className="absolute top-4 right-4 text-[10px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 rounded-full px-2 py-0.5">
                  {tag}
                </div>
                <div className="h-10 w-10 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 flex items-center justify-center mb-4 group-hover:bg-emerald-500 group-hover:text-slate-950 transition-colors">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="font-semibold text-sm text-zinc-900 dark:text-white group-hover:text-emerald-600 dark:group-hover:text-emerald-300 transition-colors">{title}</h3>
                <p className="mt-1.5 text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">{desc}</p>
                <div className="mt-3 text-xs font-semibold text-emerald-600 dark:text-emerald-400 opacity-0 group-hover:opacity-100 transition-opacity">
                  Open tool →
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* ================================================================
          PRICING SECTION
          ================================================================ */}
      <section data-tour="pricing" className="container mx-auto px-4 sm:px-6 py-20 sm:py-24">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-zinc-900 dark:text-white">Simple, Fair Pricing</h2>
          <p className="mt-3 text-sm text-zinc-600 dark:text-zinc-400">Start free. Upgrade when you need more scans or AI writing.</p>
        </div>

        <div className="grid md:grid-cols-2 gap-6 max-w-3xl mx-auto">
          {/* Free Tier */}
          <div className="rounded-2xl border border-zinc-200/80 dark:border-white/[0.08] bg-white dark:bg-[#11141b] p-7 shadow-md dark:shadow-lg flex flex-col justify-between">
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">Free Tier</div>
              <div className="mt-2 font-display text-4xl font-bold text-zinc-900 dark:text-white">₹0</div>
              <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">Get started in seconds with zero commitment.</p>
              <ul className="mt-6 space-y-3 text-xs text-zinc-600 dark:text-zinc-300">
                <li className="flex gap-2"><CheckCircle2 className="h-4 w-4 text-emerald-500 dark:text-emerald-400 mt-0.5 shrink-0" /> 1 Free resume optimization</li>
                <li className="flex gap-2"><CheckCircle2 className="h-4 w-4 text-emerald-500 dark:text-emerald-400 mt-0.5 shrink-0" /> ATS match score and first missing keywords</li>
                <li className="flex gap-2"><CheckCircle2 className="h-4 w-4 text-emerald-500 dark:text-emerald-400 mt-0.5 shrink-0" /> Resume builder with every template and downloads</li>
              </ul>
            </div>
            <Button asChild variant="outline" className="w-full mt-8 border-zinc-300 dark:border-white/[0.12] bg-zinc-50 dark:bg-[#161922] text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-[#1f2430] hover:text-zinc-950 dark:hover:text-white shadow-sm">
              <Link to="/auth">Start Free</Link>
            </Button>
          </div>

          {/* Pro Tier */}
          <div className="relative rounded-2xl border-2 border-emerald-500/40 bg-white dark:bg-[#11141b] p-7 shadow-xl dark:shadow-2xl shadow-emerald-500/10 flex flex-col justify-between">
            <div className="absolute -top-3 right-6 rounded-full bg-gradient-to-r from-emerald-500 to-teal-500 text-slate-950 text-xs font-bold px-3 py-1 shadow-md">
              ALL FEATURES
            </div>
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">Pro</div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="font-display text-4xl font-bold text-zinc-900 dark:text-white">₹99</span>
                <span className="text-xs text-zinc-500 dark:text-zinc-400">/ month</span>
              </div>
              <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">For an active job search. Cancel anytime.</p>
              <ul className="mt-6 space-y-3 text-xs text-zinc-600 dark:text-zinc-300">
                <li className="flex gap-2"><CheckCircle2 className="h-4 w-4 text-emerald-500 dark:text-emerald-400 mt-0.5 shrink-0" /> 50 scans a month with AI rewrites</li>
                <li className="flex gap-2"><CheckCircle2 className="h-4 w-4 text-emerald-500 dark:text-emerald-400 mt-0.5 shrink-0" /> Cover letters and company briefs</li>
                <li className="flex gap-2"><CheckCircle2 className="h-4 w-4 text-emerald-500 dark:text-emerald-400 mt-0.5 shrink-0" /> Skill gap analysis</li>
                <li className="flex gap-2"><CheckCircle2 className="h-4 w-4 text-emerald-500 dark:text-emerald-400 mt-0.5 shrink-0" /> Word, text and PDF of tailored resumes</li>
              </ul>
            </div>
            <Button asChild className="w-full mt-8 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-bold shadow-md shadow-emerald-500/20">
              <Link to="/pricing">Unlock Pro for ₹99</Link>
            </Button>
          </div>
        </div>
      </section>

      {/* ================================================================
          FAQ SECTION
          ================================================================ */}
      <section className="container mx-auto px-4 sm:px-6 py-20">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <h2 className="font-display text-3xl font-bold tracking-tight text-zinc-900 dark:text-white">Frequently Asked Questions</h2>
          <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">Everything you need to know about pricing, privacy, and how it works.</p>
        </div>
        <div className="max-w-3xl mx-auto rounded-2xl border border-zinc-200/80 dark:border-white/[0.08] bg-white dark:bg-[#11141b] p-3 sm:p-6 shadow-md dark:shadow-xl">
          <Accordion type="single" collapsible className="w-full">
            {[
              { q: "How does the free plan work?", a: "Sign up and you get 1 free resume optimization — no credit card required. You'll see your ATS score and the first missing keywords. The resume builder and its downloads are free too." },
              { q: "Can I cancel my subscription anytime?", a: "Yes — 100%. Go to Pricing → Manage subscription → Cancel. You keep access till the end of your billing cycle. No cancellation fees." },
              { q: "Is my resume data safe? Do you train AI on it?", a: "Your resume is encrypted when it's sent and stored. We never sell it or train AI models on it. To write suggestions, we send the text to Google's Gemini AI." },
              { q: "Will my resume parse cleanly in ATS software?", a: "Our templates use selectable text, standard section headings, and clean hierarchy to reduce parsing errors across common ATS platforms, though individual employer ATS configurations vary." },
            ].map((f, i) => (
              <AccordionItem key={i} value={`item-${i}`} className="border-zinc-200/80 dark:border-white/[0.08]">
                <AccordionTrigger className="text-left font-semibold text-sm text-zinc-800 dark:text-zinc-200 hover:text-emerald-600 dark:hover:text-emerald-400 px-3">{f.q}</AccordionTrigger>
                <AccordionContent className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed px-3">{f.a}</AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </div>
      </section>

      {/* ================================================================
          FINAL CALL TO ACTION
          ================================================================ */}
      <section className="container mx-auto px-4 sm:px-6 pb-24">
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-emerald-600 to-teal-600 p-10 md:p-14 text-center shadow-2xl shadow-emerald-500/20">
          <div className="relative z-10">
            <h2 className="font-display text-3xl md:text-5xl font-extrabold text-slate-950 tracking-tight">
              Your next interview is one tailor away.
            </h2>
            <p className="mt-4 text-slate-900 font-medium max-w-xl mx-auto text-base">
              Stop sending the same resume to every opening.
            </p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <Button asChild size="lg" className="h-12 px-7 text-base font-bold bg-slate-950 hover:bg-slate-900 text-white shadow-xl rounded-xl cursor-pointer">
                <Link to="/auth">Start Free — 1 Scan on Us <ArrowRight className="ml-1.5 h-4 w-4" /></Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="h-12 px-7 text-base font-semibold bg-white/20 hover:bg-white/30 text-slate-950 border-slate-950/20 rounded-xl cursor-pointer">
                <Link to="/pricing">View Pricing</Link>
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="border-t border-zinc-200/80 dark:border-white/[0.08] bg-white dark:bg-[#090b0e] py-10 text-xs text-zinc-500 transition-colors duration-300">
        <div className="container mx-auto px-4 sm:px-6 flex flex-col md:flex-row items-center justify-between gap-4">
          <div>© {new Date().getFullYear()} ResumeShot AI. Built to help you get hired.</div>
          <nav className="flex flex-wrap gap-x-5 gap-y-2">
            <Link to="/pricing" className="hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors">Pricing</Link>
            <Link to="/terms-of-service" className="hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors">Terms of Service</Link>
            <Link to="/privacy-policy" className="hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors">Privacy Policy</Link>
            <Link to="/refund-policy" className="hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors">Refund Policy</Link>
            <a href="mailto:support.resumeshot@gmail.com" className="hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors">Support</a>
          </nav>
        </div>
      </footer>

      <ExitIntentPopup />
    </div>
  );
};

export default Index;
