import { Link } from "react-router-dom";
import { useEffect, useState } from "react";
import { ArrowRight, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Navbar } from "@/components/Navbar";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { ExitIntentPopup } from "@/components/ExitIntentPopup";
import { InteractiveTailorDemo } from "@/components/InteractiveTailorDemo";
import { SampleResume } from "@/components/SampleResume";
import { TryNow } from "@/components/TryNow";
import { Logo } from "@/components/Logo";
import { freeResumes, resumes, useFreeResumeLimit } from "@/lib/resumeAccess";
import { FREE_TRACKED_JOBS, PACK_PRICE, PRO_PRICE, RESUME_CHECKS } from "@/lib/prices";
import { OnboardingTour, shouldAutoStartTour } from "@/components/OnboardingTour";

const TOOLS = [
  { title: "Cover letter", desc: "A letter for the job, written from your own resume.", to: "/tools/cover-letter" },
  { title: "Skill gaps", desc: "What the job asks for that you don't have yet, and how to learn it.", to: "/tools/skill-gap" },
  { title: "Company brief", desc: "A short read on the company before an interview.", to: "/tools/company-brief" },
  { title: "Keyword check", desc: "How often each job keyword shows up in your resume.", to: "/tools/keyword-density" },
  { title: "Compare resumes", desc: "Score several versions against one job.", to: "/tools/ats-compare" },
  { title: "Before and after", desc: "Every word that changed between two versions.", to: "/tools/diff" },
  { title: "Recruiter view", desc: "What stands out in a six-second look.", to: "/tools/recruiter-view" },
  { title: "Application tracker", desc: "Every job you applied to, and what happens next.", to: "/applications" },
];

const TEMPLATES = [
  { name: "Modern Professional", src: "/templates/a.webp" },
  { name: "Classic ATS-Optimized", src: "/templates/b.webp" },
  { name: "Compact Density", src: "/templates/c.webp" },
];

const Tick = ({ children }: { children: React.ReactNode }) => (
  <li className="flex gap-3"><Check className="mt-0.5 h-5 w-5 shrink-0 text-leaf" aria-hidden="true" /> <span>{children}</span></li>
);

const Index = () => {
  const [tourOpen, setTourOpen] = useState(false);
  const freeLimit = useFreeResumeLimit();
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
    <div className="min-h-screen bg-card text-foreground">
      <Navbar onForest />
      <OnboardingTour open={tourOpen} onClose={() => setTourOpen(false)} />

      <section data-tour="hero" className="overflow-hidden bg-forest text-white">
        <div className="container grid gap-x-14 gap-y-12 pt-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.08fr)] lg:pt-16">
          <div className="lg:pb-24 lg:pt-6">
            <h1 className="max-w-[11em] font-display text-[clamp(2.6rem,5.2vw,4.4rem)] font-bold leading-[1.03]">See what your resume is missing.</h1>
            <p className="mt-6 max-w-[34em] text-[1.15rem] leading-relaxed text-white/80">
              Add your resume and the job you want. We highlight what matches, show what doesn't, and help you word your real experience better.
            </p>
            <div data-tour="try-now" className="mt-9"><TryNow /></div>
          </div>
          <div className="relative mx-auto h-[400px] w-full max-w-[600px] sm:h-[520px] lg:mx-0 lg:h-auto lg:min-h-[760px]">
            <div className="absolute inset-x-0 top-0">
              <SampleResume className="min-h-[760px] text-[11px] shadow-elegant sm:text-[14px]" />
            </div>
            <div className="absolute right-0 top-[318px] hidden w-[190px] rounded-[8px] bg-white p-3.5 text-sm leading-snug text-[#13211c] shadow-elegant sm:top-[400px] sm:block sm:w-[220px] lg:-right-3 lg:top-[478px]">
              <div className="font-semibold">Matches the job</div>
              Power BI is asked for, and you have it.
            </div>
            <div className="absolute bottom-6 left-0 w-[200px] rounded-[8px] bg-[#ffe9dc] p-3.5 text-sm leading-snug text-[#13211c] shadow-elegant sm:w-[215px] lg:-left-8 lg:bottom-6">
              <div className="font-semibold text-[#b23a0b]">Not found: A/B testing</div>
              Add it only if you've done it.
            </div>
          </div>
        </div>
      </section>

      <section className="container py-20 lg:py-28">
        <h2 className="max-w-[18em] font-display text-[clamp(1.8rem,3.2vw,2.6rem)] font-bold leading-tight">Same facts, clearer wording</h2>
        <p className="mb-8 mt-3 max-w-[38em] text-[1.05rem] leading-relaxed text-muted-foreground">
          We reword the lines you already wrote. We never add a skill, a job or a number you didn't give us.
        </p>
        <InteractiveTailorDemo />
      </section>

      <section data-tour="resume-builder" className="bg-background">
        <div className="container grid items-center gap-x-16 gap-y-10 py-20 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)] lg:py-28">
          <div>
            <h2 className="font-display text-[clamp(1.8rem,3.2vw,2.6rem)] font-bold leading-tight">No resume yet? Build one.</h2>
            <p className="mt-4 text-[1.05rem] leading-relaxed text-muted-foreground">
              Fill in one section at a time and watch the page take shape. Pick from 35 templates and change fonts, spacing and colour as you go.
            </p>
            <ul className="mt-6 space-y-3">
              <Tick>Download as PDF or Word</Tick>
              <Tick>Real text that hiring software can read</Tick>
              <Tick>{freeLimit > 0 ? `Free to build, and your first ${freeLimit === 1 ? "PDF is" : `${freeLimit} PDFs are`} free too` : "Free to build, with every template"}</Tick>
            </ul>
            <Button asChild size="lg" className="mt-8"><Link to="/tools/resume-builder">Open the builder</Link></Button>
          </div>
          <div className="grid grid-cols-3 gap-3 sm:gap-6">
            {TEMPLATES.map((t) => (
              <Link key={t.src} to="/tools/resume-builder" className="group block">
                <img src={t.src} alt={`${t.name} resume template`} width={480} height={679} loading="lazy" className="w-full bg-white shadow-md transition-transform duration-200 group-hover:-translate-y-1" />
                <span className="mt-3 block text-sm font-semibold group-hover:underline">{t.name}</span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="container py-20 lg:py-28">
        <h2 className="font-display text-[clamp(1.8rem,3.2vw,2.6rem)] font-bold leading-tight">For the rest of the job hunt</h2>
        <div className="mt-8 grid gap-x-10 sm:grid-cols-2 lg:grid-cols-4">
          {TOOLS.map((t) => (
            <Link key={t.to} to={t.to} className="group border-t border-border py-6">
              <h3 className="flex items-center gap-1.5 text-lg font-semibold group-hover:text-leaf">
                {t.title} <ArrowRight className="h-4 w-4 opacity-0 transition-opacity group-hover:opacity-100" aria-hidden="true" />
              </h3>
              <p className="mt-1.5 leading-relaxed text-muted-foreground">{t.desc}</p>
            </Link>
          ))}
        </div>
      </section>

      <section data-tour="pricing" className="bg-background">
        <div className="container py-20 lg:py-28">
          <h2 className="font-display text-[clamp(1.8rem,3.2vw,2.6rem)] font-bold leading-tight">Start free. Pay when you're applying.</h2>
          <div className="mt-10 grid gap-5 md:grid-cols-3">
            <div className="flex flex-col rounded-lg bg-card p-7 lg:p-9">
              <h3 className="text-xl font-semibold">Free</h3>
              <div className="mt-2 font-display text-[3rem] font-bold leading-none">₹0</div>
              <ul className="mb-8 mt-7 space-y-3">
                <Tick>Build and preview with every template</Tick>
                {freeLimit > 0 && <Tick>{resumes(freeLimit)} as PDF</Tick>}
                <Tick>1 job check a month</Tick>
                <Tick>Track {FREE_TRACKED_JOBS} jobs</Tick>
              </ul>
              <Button asChild variant="outline" size="lg" className="mt-auto w-full"><Link to="/tools/resume-builder">Start building</Link></Button>
            </div>
            <div className="flex flex-col rounded-lg bg-card p-7 lg:p-9">
              <h3 className="text-xl font-semibold">One resume</h3>
              <div className="mt-2 font-display text-[3rem] font-bold leading-none">₹49<span className="ml-2 text-lg font-medium text-muted-foreground">once</span></div>
              <ul className="mb-8 mt-7 space-y-3">
                <Tick>One more resume as PDF and Word</Tick>
                <Tick>AI polish and {RESUME_CHECKS} job checks</Tick>
                <Tick>No autopay</Tick>
              </ul>
              <Button asChild variant="outline" size="lg" className="mt-auto w-full"><Link to="/pricing">Get one resume</Link></Button>
            </div>
            <div className="flex flex-col rounded-lg bg-forest p-7 text-white lg:p-9">
              <h3 className="text-xl font-semibold">Pro</h3>
              <div className="mt-2 font-display text-[3rem] font-bold leading-none">{PRO_PRICE}<span className="ml-2 text-lg font-medium text-white/75">a month</span></div>
              <ul className="mb-8 mt-7 space-y-3 [&_svg]:text-mark">
                <Tick>Unlimited resumes as PDF and Word</Tick>
                <Tick>50 job checks a month with AI rewrites</Tick>
                <Tick>Cover letters, company briefs and skill gaps</Tick>
                <Tick>Unlimited job tracker and recruiter views</Tick>
                <Tick>Or {PACK_PRICE} for 3 months, no autopay</Tick>
              </ul>
              <Button asChild variant="mark" size="lg" className="mt-auto w-full"><Link to="/pricing">Get Pro</Link></Button>
            </div>
          </div>
        </div>
      </section>

      <section className="container grid gap-x-16 gap-y-8 py-20 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:py-28">
        <h2 className="font-display text-[clamp(1.8rem,3.2vw,2.6rem)] font-bold leading-tight">Questions people ask</h2>
        <Accordion type="single" collapsible className="w-full border-t border-border">
          {[
            { q: "How does the free plan work?", a: `Building a resume is free, with every template. Sign in and you get ${freeLimit > 0 ? `${freeResumes(freeLimit)} as PDF and ` : ""}1 job check a month, with no card needed. The free ones are counted per person and per device.` },
            { q: "Do I have to subscribe?", a: "No. ₹49 is a single payment for one more resume, as PDF and Word, with AI polish and 3 job checks. If you're applying to many jobs, Pro is ₹149 a month, or ₹349 once for 3 months without autopay." },
            { q: "Can I cancel my subscription anytime?", a: "Yes. Monthly Pro is the only plan that renews. Open Plan and pricing from your account menu and choose Cancel subscription. You keep access until the end of your billing cycle, and there is no fee." },
            { q: "Is my resume data safe? Do you train AI on it?", a: "Your resume is encrypted when it's sent and stored. We never sell it or train AI models on it. To write suggestions, we send the text to Google's Gemini AI." },
            { q: "Will my resume parse cleanly in ATS software?", a: "Our templates use selectable text, standard section headings, and clean hierarchy to reduce parsing errors across common ATS platforms, though individual employer ATS configurations vary." },
          ].map((f, i) => (
            <AccordionItem key={i} value={`item-${i}`}>
              <AccordionTrigger className="py-5 text-left text-lg font-semibold hover:no-underline">{f.q}</AccordionTrigger>
              <AccordionContent className="max-w-[42em] text-base leading-relaxed text-muted-foreground">{f.a}</AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </section>

      <footer className="bg-forest text-white">
        <div className="container flex flex-wrap items-center justify-between gap-6 border-b border-white/15 py-14">
          <p className="font-display text-[clamp(1.6rem,3vw,2.3rem)] font-bold leading-tight tracking-tight">Check your resume before you send it.</p>
          <Button asChild variant="mark" size="lg"><Link to="/auth">Get started</Link></Button>
        </div>
        <div className="container flex flex-col gap-5 py-8 text-sm text-white/75 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2"><span className="text-white"><Logo onForest /></span> © {new Date().getFullYear()}</div>
          <nav aria-label="Footer" className="flex flex-wrap gap-x-6 gap-y-3">
            <Link to="/pricing" className="hover:text-white">Pricing</Link>
            <Link to="/terms-of-service" className="hover:text-white">Terms of Service</Link>
            <Link to="/privacy-policy" className="hover:text-white">Privacy Policy</Link>
            <Link to="/refund-policy" className="hover:text-white">Refund Policy</Link>
            <a href="mailto:support.resumeshot@gmail.com" className="hover:text-white">Support</a>
          </nav>
        </div>
      </footer>

      <ExitIntentPopup />
    </div>
  );
};

export default Index;
