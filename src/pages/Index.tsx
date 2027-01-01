import type { CSSProperties, MouseEvent } from "react";
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ExitIntentPopup } from "@/components/ExitIntentPopup";
import { Logo } from "@/components/Logo";
import { AskQuery, supportLink } from "@/components/Support";
import { OnboardingTour, shouldAutoStartTour } from "@/components/OnboardingTour";
import { CheckDialog } from "@/components/home/CheckDialog";
import { HomeBar } from "@/components/home/HomeBar";
import { startHome } from "@/components/home/homePage";
import "@/components/home/home.css";
import { useAuth } from "@/hooks/useAuth";
import { FREE_TRACKED_JOBS, MAX_CHECKS, MAX_NAMES, MAX_PACK_PRICE, MAX_PRICE, PACK_PRICE, PRO_CHECKS, PRO_NAMES, PRO_POLISHES, PRO_PRICE, RESUME_CHECKS, RESUME_PRICE } from "@/lib/prices";
import { resumes, useFreeResumeLimit } from "@/lib/resumeAccess";

/** Every picture the page uses, by name: "me", "modern", "modern_hd" and so on. */
const IMAGES: Record<string, string> = Object.fromEntries(
  Object.entries(import.meta.glob<string>("../assets/home/*.webp", { eager: true, query: "?url", import: "default" }))
    .map(([path, url]) => [path.split("/").pop()!.replace(".webp", ""), url]),
);

/**
 * The home page. The words are here; homePage.js moves things and fills the job match, home3d.js draws the 3D scenes.
 * Links are plain, and one click handler opens them without reloading the site.
 */
const Index = () => {
  const root = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const { user } = useAuth();
  const free = useFreeResumeLimit();
  const [checking, setChecking] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);

  const go = useRef(navigate);
  go.current = navigate;
  useEffect(() => startHome(root.current!, { images: IMAGES, go: (path) => go.current(path) }), []);

  useEffect(() => {
    const start = () => setTourOpen(true);
    window.addEventListener("tour:start", start);
    // For someone who just signed up or asked for the tour, after the page settles
    const wait = shouldAutoStartTour() ? setTimeout(start, 900) : undefined;
    return () => { clearTimeout(wait); window.removeEventListener("tour:start", start); };
  }, []);

  const check = () => (user ? navigate("/dashboard") : setChecking(true));
  const onClick = (e: MouseEvent) => {
    if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const link = (e.target as Element).closest?.("a");
    const to = link?.getAttribute("href");
    if (!link || !to?.startsWith("/")) return;
    e.preventDefault();
    if (link.hasAttribute("data-check")) check();
    else navigate(to);
  };

  return (
    <div ref={root} className="hp" onClick={onClick}>
      <HomeBar user={user} />
      <main>
        <section className="film" id="a">
          <div className="pin">
            <canvas id="p" role="img" aria-label="One resume rising out of a tall pile of paper"></canvas>
            <div className="beat">
              <div className="w">
                <div data-tour="hero">
                  <h1>Be the one they pull from the pile.</h1>
                  <p className="lead">Made for MBA students facing placements. We scan your resume against the job, show you what's missing, and help you say it better.</p>
                  <div className="cta">
                    <a className="btn y" href="/auth" data-check>Check my resume</a>
                    <a className="btn g" href="/tools/resume-builder">Build a new one</a>
                  </div>
                  <p className="note">Free to start. No card needed.</p>
                </div>
              </div>
            </div>
            <img className="still" src={IMAGES.me} alt="Resume with matching words marked in yellow" />
            <div className="beat m">
              <div className="w">
                <div>
                  <h2>Yours says what the job asked for.</h2>
                  <p className="lead">Every highlight is a word from the job that's already true about you.</p>
                </div>
              </div>
            </div>
            <p className="scan" id="scan"></p>
            <span className="cue" id="cue">Scroll to clear the pile</span>
          </div>
        </section>
        <section className="match" id="match">
          <div className="w">
            <div className="hd" data-tour="try-now">
              <h2>See the match before they do</h2>
              <p className="lead">One MBA resume, three placement roles. Pick a role, then tap what's true and see the score move.</p>
              <div className="roles" role="group" aria-label="Example job">
                <button type="button" data-i="0" aria-pressed="true">Brand<span> trainee</span></button><button type="button" data-i="1" aria-pressed="false">Consulting<span> analyst</span></button><button type="button" data-i="2" aria-pressed="false">Finance<span> trainee</span></button>
              </div>
            </div>
            <div className="desk" id="desk">
              <svg aria-hidden="true" id="ln"></svg>
              <div className="box jb">
                <small id="co"></small>
                <h3 id="jn"></h3>
                <p id="jt"></p>
                <div className="key">
                  <span>On the resume</span><span>Missing</span>
                </div>
              </div>
              <div className="box rs" id="rs"></div>
              <div className="box sc" aria-live="polite">
                <div className="n" id="n">0</div>
                <div className="m">
                  <i id="m"></i>
                </div>
                <p>Not on the resume yet. Tap what's true:</p>
                <div id="ms"></div>
                <small>Example score, out of 100</small>
              </div>
            </div>
            <div className="cta" style={{ justifyContent: "center" }}>
              <a className="btn" href="/auth" data-check>Try it with my resume</a>
              <a className="btn o" href="/tools/resume-builder">I don't have one yet</a>
            </div>
          </div>
        </section>
        <section className="stk">
          <div className="w">
            <div className="card c1" style={{ "--i": 0 } as CSSProperties}>
              <div>
                <h2>Same facts, better said</h2>
                <p className="lead">We never add a job, a skill or a number you didn't give us. Take our wording or keep yours.</p>
                <a className="btn y" href="/auth" data-check>Fix my sentences</a>
              </div>
              <div className="fixes" id="fx">
                <div className="fx">
                  <div>
                    <span className="old">Was part of making the go-to-market plan for a snack launch in 3 cities</span><span className="nw"><b>Helped build the go-to-market plan for a snack launch in 3 cities</b></span>
                  </div>
                  <button type="button">Use ours</button>
                </div>
                <div className="fx">
                  <div>
                    <span className="old">Handled 45 dealers, monthly sales went from ₹18 lakh to ₹24 lakh</span><span className="nw"><b>Grew monthly sales across 45 dealers from ₹18 lakh to ₹24 lakh</b></span>
                  </div>
                  <button type="button">Use ours</button>
                </div>
                <div className="fx">
                  <div>
                    <span className="old">Was in charge of the case competition, 60 teams came</span><span className="nw"><b>Led a case competition with 60 teams</b></span>
                  </div>
                  <button type="button">Use ours</button>
                </div>
              </div>
            </div>
            <div className="card c2" style={{ "--i": 1 } as CSSProperties}>
              <div>
                <h2>Drag to see the difference</h2>
                <p className="lead">On the left, what most of us write. On the right, the same person and the same facts, in the job's own words where they're true.</p>
                <a className="btn" href="/auth" data-check>See mine</a>
              </div>
              <div className="sl" id="sl">
                <img src={IMAGES.before} alt="Resume before" /><img className="a" src={IMAGES.me} alt="Resume after" /><i><svg width="28" height="20" viewBox="0 0 28 20" fill="none" stroke="#fff" strokeWidth="2.4" aria-hidden="true"><path d="M9 3l-6 7 6 7M19 3l6 7-6 7" /></svg></i><b>Before</b><b className="r">After</b><input type="range" min="4" max="96" defaultValue="50" aria-label="Compare before and after" />
              </div>
            </div>
            <div className="card c3" style={{ "--i": 2 } as CSSProperties}>
              <div>
                <h2>Track every placement</h2>
                <p className="lead">Keep every company and role in one place, from saved to interview.</p>
                <a className="btn" href="/applications">Open the tracker</a>
              </div>
              <div className="trk">
                <div>
                  <h3 className="h4">Saved</h3>
                  <a href="/applications">J.P. Morgan<small>Finance trainee</small></a>
                  <a href="/applications">Amazon<small>Operations trainee</small></a>
                </div>
                <div>
                  <h3 className="h4">Applied</h3>
                  <a href="/applications">Infosys<small>Business analyst</small></a>
                  <a href="/applications">HUL<small>Brand trainee</small></a>
                  <a href="/applications">ICICI Bank<small>Relationship trainee</small></a>
                </div>
                <div>
                  <h3 className="h4">Interview</h3>
                  <a className="hot" href="/applications">Deloitte<small>Consulting analyst</small></a>
                </div>
              </div>
            </div>
          </div>
        </section>
        <div className="zone" id="zone">
          <div className="cw">
            <canvas id="c" aria-hidden="true"></canvas>
          </div>
          <section data-s="" id="templates">
            <div className="st">
              <div className="w">
                <div className="tx" data-tour="resume-builder">
                  <h2 style={{ fontSize: "clamp(2.7rem,3.9vw,4rem)" }}>Find the one that looks like you</h2>
                  <p className="lead">MBA placement, consulting and banking formats, and more. Pull one out and change its look. Your words stay the same.</p>
                  <div className="cta">
                    <a className="btn y" href="/tools/resume-builder">Open the builder</a>
                  </div>
                  <p className="note"><span className="mouse">Drag to turn. Click any page to pull it out.</span><span className="tap">Swipe to turn. Tap any page to pull it out.</span></p>
                  <div className="strip" id="strip"></div>
                  <p></p>
                </div>
              </div>
            </div>
          </section>
          <section data-s="">
            <div className="st t">
              <div className="w">
                <div className="tx">
                  <h2>Step inside and look around</h2>
                  <p className="lead"><span className="mouse">Click any page to try it on.</span><span className="tap">Swipe to look around. Tap any page to try it on.</span></p>
                </div>
              </div>
              <ul className="facts">
                <li><b>35</b>templates, with <br />MBA placement formats</li>
                <li><b>0</b>words to retype <br />when you switch</li>
                {free > 0 ? <li><b>{free}</b>{free === 1 ? "resume" : "resumes"} as PDF, <br />free</li> : <li><b>₹0</b>to build and <br />preview</li>}
              </ul>
            </div>
          </section>
          <section data-s="" id="tools">
            <div className="st t">
              <div className="w">
                <div className="tx">
                  <h2>Eight more ways to get ready</h2>
                  <p className="lead"><span className="mouse">Point at a card to bring it forward. Click to open it.</span><span className="tap">Swipe to turn. Tap a card to open it.</span></p>
                  <nav className="sr" aria-label="Tools">
                    <a href="/tools/cover-letter">Cover letter</a>
                    <a href="/tools/skill-gap">Skill gaps</a>
                    <a href="/tools/company-brief">Company brief</a>
                    <a href="/tools/keyword-density">Keyword check</a>
                    <a href="/tools/ats-compare">Compare resumes</a>
                    <a href="/tools/diff">Before and after</a>
                    <a href="/tools/recruiter-view">Recruiter view</a>
                    <a href="/applications">Application tracker</a>
                  </nav>
                </div>
              </div>
            </div>
          </section>
          <section className="price" data-s="" id="price">
            <div className="w">
              <h2>Start free. Pay only when you need more.</h2>
              <div className="pg" data-tour="pricing">
                <div className="pc solid tilt">
                  <h3>Free</h3>
                  <b>₹0</b>
                  <p className="for">{free > 0 ? `Your first ${free === 1 ? "resume" : resumes(free)}, with every template.` : "Build and preview with every template."}</p>
                  <ul>
                    {free > 0 && <li>{resumes(free)} as PDF</li>}
                    <li>1 resume check a month</li>
                    <li>1 AI polish and 1 recruiter view</li>
                    <li>Try the AI rewrite and skill gap plan once</li>
                    <li>Track {FREE_TRACKED_JOBS} jobs</li>
                  </ul>
                  <a className="btn o" href="/tools/resume-builder">Start building</a>
                </div>
                <div className="pc solid tilt">
                  <h3>One more resume</h3>
                  <b>{RESUME_PRICE} <i>once</i></b>
                  <p className="for">{free > 0 ? `Used your ${free === 1 ? "free one" : `${free} free ones`}? Add ${free === 2 ? "a third" : "another"}. ` : ""}As many versions as you need, same quality as Free.</p>
                  <ul>
                    <li>1 extra resume as PDF</li>
                    <li>AI polish for that resume</li>
                    <li>{RESUME_CHECKS} resume checks with the full report</li>
                  </ul>
                  <a className="btn o" href="/pricing">Add one resume</a>
                </div>
                <div className="pc p solid tilt">
                  <h3>Pro</h3>
                  <b>{PRO_PRICE} <i>a month</i></b>
                  <p className="for">For placement season, when every company needs its own version.</p>
                  <ul>
                    <li>Download your resume as PDF, no limit</li>
                    <li>Resumes for {PRO_NAMES} people a month</li>
                    <li>{PRO_CHECKS} resume checks a month, with rewrites</li>
                    <li>Cover letters, skill gaps and company briefs</li>
                    <li>Or {PACK_PRICE} for 3 months, no autopay</li>
                  </ul>
                  <a className="btn" href="/pricing">Get Pro</a>
                </div>
                <div className="pc solid tilt">
                  <h3>Max</h3>
                  <b>{MAX_PRICE} <i>a month</i></b>
                  <p className="for">Everything in Pro, plus a Word file you can edit yourself.</p>
                  <ul>
                    <li>Word and PDF downloads</li>
                    <li>Resumes for {MAX_NAMES} people a month</li>
                    <li>{MAX_CHECKS} resume checks, and twice the AI tools</li>
                    <li>Or {MAX_PACK_PRICE} for 3 months, no autopay</li>
                  </ul>
                  <a className="btn o" href="/pricing?plan=max">Get Max</a>
                </div>
              </div>
              <p className="more"><a className="btn g solid" href="/pricing">Compare everything</a></p>
            </div>
          </section>
        </div>
        <aside className="pick solid" id="pk" aria-live="polite">
          <h2 id="pn"></h2>
          <p>{free > 0 ? `Free to build and preview, and your first ${free === 1 ? "resume downloads" : `${free} resumes download`} as PDF for free.` : "Free to build and preview."}</p>
          <h3>Try another look</h3>
          <div className="sw" id="sw"></div>
          <div className="cta">
            <a className="btn" id="use" href="/tools/resume-builder">Use this one</a>
            <button type="button" className="btn o" id="bk">Put it back</button>
          </div>
        </aside>
      </main>
      <footer className="end">
        <div className="w">
          <div className="ec">
            <div>
              <h2>Your placement resume starts here</h2>
              <p className="lead">Start from a template, or bring the resume you already have.</p>
              <div className="cta">
                <a className="btn" href="/tools/resume-builder">Open the builder</a>
                <a className="btn o" href="/auth" data-check>Check my resume</a>
              </div>
            </div>
            <div id="faq">
              <details><summary>What do I get for free?</summary><p>{free > 0 ? `${resumes(free)} as PDF, ` : "The builder with every template, "}1 resume check a month, 1 AI polish, 1 recruiter view and {FREE_TRACKED_JOBS} tracked jobs. You can also try the AI rewrite, comparing resumes and a skill gap plan once each. No card needed. Free resumes are counted per person and per device.</p></details>
              <details><summary>Is the {RESUME_PRICE} resume better than the free ones?</summary><p>No. The templates and PDF quality are the same. {RESUME_PRICE} adds one more resume{free > 0 ? ` after your ${free === 1 ? "free one" : `${free} free ones`}` : ""}, plus AI polish for that resume and {RESUME_CHECKS} resume checks.</p></details>
              <details><summary>What does Pro include?</summary><p>You can edit and download your resume as often as you like, and make resumes for up to {PRO_NAMES} people a month, including you. You also get {PRO_CHECKS} resume checks with rewrites, {PRO_POLISHES} AI polishes, cover letters, skill gaps and company briefs. It's {PRO_PRICE} a month, or {PACK_PRICE} for 3 months.</p></details>
              <details><summary>Can I download a Word file?</summary><p>Yes, with Max. It's {MAX_PRICE} a month, or {MAX_PACK_PRICE} for 3 months, and has everything in Pro with higher limits. Every plan downloads PDF.</p></details>
              <details><summary>Will it add things I haven't done?</summary><p>No. It rewords what you wrote to fit the job. If a skill is missing, we show it to you and you decide whether it's true.</p></details>
              <details><summary>Can I use the resume I already have?</summary><p>Yes. Bring in a PDF or Word file and we fill in the sections for you. Check them once, then edit as you like.</p></details>
              <details><summary>Does it work on my phone?</summary><p>Yes, you can write, design and download on a phone. A laptop gives you more room.</p></details>
              <details><summary>I paid, but my plan hasn't changed. What now?</summary><p>Please don't pay again. Wait a few minutes and refresh the page. If it still hasn't changed, write to us from your account's email with the date of the payment.</p></details>
              <details><summary>Can I get a refund?</summary><p>Yes, within 24 hours of paying, if you haven't used what you bought. Double charges are always refunded in full. See the <a href="/refund-policy">refund policy</a> for the details.</p></details>
              <details><summary>Can I cancel anytime?</summary><p>Yes. You keep Pro or Max until the end of the month you paid for. The {RESUME_PRICE} resume and the 3-month packs never renew.</p></details>
              <details><summary>Is my resume safe?</summary><p>It's encrypted when it's sent and stored. We never sell it or train AI models on it. To write suggestions, we send the text to a secure AI service.</p></details>
              <AskQuery className="ask" />
            </div>
          </div>
          <div className="ft">
            <span className="lg"><Logo className="h-9" /></span>
            <nav aria-label="Footer">
              <a href="/pricing">Pricing</a>
              <a href="/terms-of-service">Terms</a>
              <a href="/privacy-policy">Privacy</a>
              <a href="/refund-policy">Refunds</a>
              <a {...supportLink()}>Support</a>
            </nav>
          </div>
          <p className="fine">Company names and jobs on this page are examples. ResumeShot is not linked to these companies.</p>
        </div>
      </footer>
      <OnboardingTour open={tourOpen} onClose={() => setTourOpen(false)} onCheck={check} />
      <CheckDialog open={checking} onOpenChange={setChecking} />
      <ExitIntentPopup />
    </div>
  );
};

export default Index;
