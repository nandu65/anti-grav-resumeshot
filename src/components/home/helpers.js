/** Small shared pieces for the home page's motion. */
export const still = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion:reduce)").matches;

/** What the page is doing right now: pointer from -1 to 1, seconds since the last frame, and whether it's a phone. */
export const live = { mx: 0, my: 0, dt: 1 / 60, phone: false, start: 0 };

export const now = () => (still ? 1 : (performance.now() - live.start) / 1000);
export const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
/** Smooth start and stop. */
export const sm = (x) => {
  x = cl(x);
  return x * x * x * (x * (x * 6 - 15) + 10);
};
export const mix = (a, b, t) => a + (b - a) * t;
export const seen = (el, m = 50) => {
  const r = el.getBoundingClientRect();
  return r.bottom > -m && r.top < innerHeight + m;
};
/** How far a tall section has been scrolled, 0 to 1. */
export const prog = (el) => {
  const r = el.getBoundingClientRect();
  return cl(-r.top / Math.max(1, r.height - innerHeight));
};
/** The same "random" number every time, so the pile always looks the same. */
export const rnd = (i, k) => {
  const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return x - Math.floor(x);
};
/** Counts real time, not frames: same speed on a slow laptop as on a fast one. */
export const ease = (k) => (still ? 1 : 1 - Math.pow(1 - k, live.dt * 60));
