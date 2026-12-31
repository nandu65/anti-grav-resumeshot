import { cl, ease, live, now, seen, sm, still } from "./helpers";

/**
 * Brings the home page to life: the job match, the sentences, the slider and, where the device can do it, the 3D scenes.
 * `images` maps a picture's name to its address and `go` opens a page of the site. Returns a function that stops everything.
 */
export function startHome(root, { images, go }) {
  const stop = new AbortController(),
    $ = (id) => root.querySelector("#" + id),
    on = (type, fn, options) => window.addEventListener(type, fn, { ...options, signal: stop.signal });
  live.start = performance.now();
  live.dt = 1 / 60;
  live.phone = innerWidth < 820;
  on("resize", () => {
    live.phone = innerWidth < 820;
  });
  on("pointermove", (e) => {
    live.mx = (e.clientX / innerWidth) * 2 - 1;
    live.my = (e.clientY / innerHeight) * 2 - 1;
  });

  // ---------- 2. the job meets the resume
  const CV = [
    "Built the {go-to-market plan} for a new snack in 3 cities",
    "Ran {market research} with 240 shoppers",
    "Grew sales across 45 {dealers} from ₹18 lakh to ₹24 lakh a month",
    "Did {market sizing} and a {financial model} in {Excel}",
  ];
  const R = [
    {
      n: "Brand trainee",
      co: "Hindustan Unilever",
      job: "Own the {go-to-market plan} for two brands, run {market research} and work with {dealers}. You track results in {Excel} and handle {media planning} and {budgeting}.",
      miss: ["media planning", "budgeting"],
      base: 68,
    },
    {
      n: "Consulting analyst",
      co: "Deloitte",
      job: "Help clients enter new markets with {market research}, {market sizing} and clear {Excel} work. You enjoy {case interviews} and lead {client presentations}.",
      miss: ["case interviews", "client presentations"],
      base: 64,
    },
    {
      n: "Finance trainee",
      co: "J.P. Morgan",
      job: "Build a {financial model} in {Excel} for each deal, do {market sizing}, and support {valuation}. You turn the numbers into a clear {pitch deck}.",
      miss: ["valuation", "pitch deck"],
      base: 61,
    },
  ];
  const fill = (s, f) => s.replace(/\{(.+?)\}/g, (_, w) => f(w));
  let r = 0,
    has = new Set(),
    shown = 0,
    goal = 0,
    ts = null;
  const lines = () => {
    const d = $("desk").getBoundingClientRect(),
      o = [],
      x1 = root.querySelector(".jb").getBoundingClientRect().right - d.left,
      x2 = $("rs").getBoundingClientRect().left - d.left;
    if (live.phone) {
      // Boxes are stacked: the lines run down from the job to the resume.
      const y1 = root.querySelector(".jb").getBoundingClientRect().bottom - d.top,
        y2 = $("rs").getBoundingClientRect().top - d.top,
        mid = (y1 + y2) / 2;
      $("ln").innerHTML = [...root.querySelectorAll("#jt .k.on")]
        .map((a) => {
          const b = root.querySelector(`#rs .k[data-w="${a.dataset.w}"]`);
          if (!b) return "";
          const p = a.getBoundingClientRect(),
            q = b.getBoundingClientRect(),
            a1 = p.left + p.width / 2 - d.left,
            b1 = q.left + q.width / 2 - d.left;
          return `<path pathLength="1" d="M${a1} ${y1}C${a1} ${mid} ${b1} ${mid} ${b1} ${y2}"/><circle cx="${a1}" cy="${y1}" r="4"/><circle cx="${b1}" cy="${y2}" r="4"/>`;
        })
        .join("");
      return;
    }
    root.querySelectorAll("#jt .k.on").forEach((a) => {
      const b = root.querySelector(`#rs .k[data-w="${a.dataset.w}"]`);
      if (!b) return;
      const p = a.getBoundingClientRect(),
        q = b.getBoundingClientRect();
      let y1 = p.top + p.height / 2 - d.top;
      while (o.some((l) => Math.abs(l[1] - y1) < 10)) y1 += 13;
      let y2 = q.top + q.height / 2 - d.top;
      while (o.some((l) => Math.abs(l[3] - y2) < 8)) y2 += 11;
      o.push([x1, y1, x2, y2]);
    });
    $("ln").innerHTML = o
      .map(
        ([a, b, c, e]) =>
          `<path pathLength="1" d="M${a} ${b}C${a + (c - a) * 0.55} ${b} ${a + (c - a) * 0.45} ${e} ${c} ${e}"/><circle cx="${a}" cy="${b}" r="5"/><circle cx="${c}" cy="${e}" r="5"/>`,
      )
      .join("");
  };
  const paint = (fresh) => {
    const x = R[r],
      on = (w) => !x.miss.includes(w) || has.has(w),
      k = (w, c = "") => `<span class="k ${c}" data-w="${w}">${w}</span>`;
    $("co").textContent = x.co + ", example job";
    $("jn").textContent = x.n;
    $("jt").innerHTML = fill(x.job, (w) => k(w, on(w) ? "on" : "no"));
    $("rs").innerHTML =
      `<h3>Ananya Varma</h3>MBA, Marketing and Strategy<h4>Internship, work and projects</h4><ul>${CV.map((l) => `<li>${fill(l, (w) => (x.job.includes(`{${w}}`) ? k(w) : w))}</li>`).join("")}</ul><h4>Skills</h4><div class="sk"><span>Pricing</span><span>PowerPoint</span>${[...has].map((w) => k(w, "new")).join("")}</div>`;
    $("ms").innerHTML = x.miss.map((w) => `<button data-w="${w}" aria-pressed="${has.has(w)}">${w}</button>`).join("");
    goal = x.base + has.size * Math.round(24 / x.miss.length);
    lines();
    if (fresh) ts = null;
  };
  root.querySelector(".roles").onclick = (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    r = +b.dataset.i;
    has = new Set();
    shown = 0;
    root.querySelectorAll(".roles button").forEach((x) => x.setAttribute("aria-pressed", x === b));
    paint(true);
  };
  $("ms").onclick = (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    const w = b.dataset.w;
    has.has(w) ? has.delete(w) : has.add(w);
    paint(false);
    [...root.querySelectorAll("#ms button")].find((x) => x.dataset.w === w)?.focus({ preventScroll: true });
  };
  on("resize", lines);
  paint(true);
  const desk = (t) => {
    const d = $("desk").getBoundingClientRect();
    if (d.top > innerHeight * 0.72 || d.bottom < 0) return;
    if (ts === null) ts = t;
    shown += (goal - shown) * ease(0.08);
    if (Math.abs(goal - shown) < 0.6) shown = goal;
    $("n").textContent = Math.round(shown);
    $("m").style.transform = `scaleX(${shown / 100})`;
  };
  const draw = (t) =>
    $("ln")
      .querySelectorAll("path")
      .forEach((p, i) => {
        const e = still ? 1 : ts === null ? 0 : sm((t - ts - 0.15 - i * 0.16) / 0.7);
        p.style.strokeDasharray = "1 1";
        p.style.strokeDashoffset = 1 - e;
        p.nextElementSibling.style.opacity = e > 0 ? 1 : 0;
        p.nextElementSibling.nextElementSibling.style.opacity = e > 0.95 ? 1 : 0;
      });

  // ---------- 3. sentences and the slider
  const fx = [...root.querySelectorAll(".fx")],
    setFx = (x, on) => {
      x.classList.toggle("on", on);
      x.querySelector("button").textContent = on ? "Keep mine" : "Use ours";
    };
  fx.forEach((x) => {
    setFx(x, false);
    x.querySelector("button").onclick = () => setFx(x, !x.classList.contains("on"));
  });
  const watch = new IntersectionObserver(
    (e, o) => {
      if (!e[0].isIntersecting) return;
      o.disconnect();
      fx.forEach((x, i) => setTimeout(() => setFx(x, true), 700 + i * 900));
    },
    { threshold: 0.7 },
  );
  watch.observe($("fx"));
  stop.signal.addEventListener("abort", () => watch.disconnect());
  const sl = $("sl");
  let auto = !still;
  sl.querySelector("input").oninput = (e) => {
    auto = false;
    sl.style.setProperty("--p", e.target.value + "%");
  };
  const slide = (t) => {
    if (auto && seen(sl, 0)) sl.style.setProperty("--p", 50 + Math.sin(t * 0.9) * 22 + "%");
  };

  // Stacked cards: a card taller than the live.phone scrolls to its end before the next one slides over it.
  const cards = [...root.querySelectorAll(".card")],
    pinCards = () => cards.forEach((c, i) => (c.style.top = live.phone ? Math.min(82 + i * 10, innerHeight - c.offsetHeight - 12) + "px" : ""));
  pinCards();
  on("resize", pinCards);
  document.fonts.ready.then(() => {
    pinCards();
    lines();
  });

  let last = 0;
  const jobs = [desk, draw, slide];
  const loop = () => {
    if (stop.signal.aborted) return;
    const t = now();
    live.dt = Math.min(0.1, Math.max(0.001, t - last));
    last = t;
    jobs.forEach((job) => job(t));
    requestAnimationFrame(loop);
  };
  loop();

  // ---------- the 3D scenes, or the simple version where they can't run
  const flat = () => {
    root.classList.add("flat");
    $("strip").innerHTML = ["indian-mba-placement", "harvard-classic", "creative", "ib-consulting", "modern", "teal-left", "executive"]
      .map((n) => `<a href="/tools/resume-builder?template=${n}"><img src="${images[n]}" alt="${n.replace(/-/g, " ")} template"></a>`)
      .join("");
  };
  let started = false,
    off = false;
  const pick = async () => {
    // A phone held sideways is too short for the 3D scenes, so it gets the simple version until it is turned back.
    if (off || (innerHeight < 500 && innerWidth > innerHeight)) return flat();
    root.classList.remove("flat");
    if (started) return;
    started = true;
    try {
      if (/[?&]simple/.test(location.search) || !document.createElement("canvas").getContext("webgl2")) throw 0;
      const { start3d } = await import("./home3d");
      if (!stop.signal.aborted) start3d({ root, $, on, signal: stop.signal, images, go, jobs });
    } catch (e) {
      if (stop.signal.aborted) return;
      off = true;
      if (e) console.warn("3D is off:", e);
      flat();
    }
  };
  on("resize", pick);
  pick();
  return () => stop.abort();
}
