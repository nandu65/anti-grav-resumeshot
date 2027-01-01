import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { cl, ease, live, mix, prog, rnd, seen, sm, still } from "./helpers";

/** The resume rising out of the pile, then the templates, tools and prices, which share one stage. */
export function start3d({ root, $, on, signal, images, go, jobs }) {
  const stages = [],
    run = (job) => jobs.push((t) => root.classList.contains("flat") || job(t));
  signal.addEventListener("abort", () =>
    stages.forEach(({ r }) => {
      r.dispose();
      r.forceContextLoss();
    }),
  );

  // On a phone the browser's own bars cover part of the page: this is the height that is always in view.
  const hero = root.querySelector(".beat"),
    inView = () => (live.phone && hero.offsetHeight) || innerHeight;

  // ---------- paper and cards
  const TL = new THREE.TextureLoader(),
    cache = {};
  const tex = (n) => {
    const k = n;
    if (cache[k]) return cache[k];
    // Phones get the big pictures at half size, to save memory.
    const t = TL.load(images[n], (x) => {
      const m = x.image,
        w = 1000;
      if (!live.phone || m.width <= w) return;
      const c = document.createElement("canvas");
      c.width = w;
      c.height = Math.round((m.height * w) / m.width);
      const g = c.getContext("2d");
      g.imageSmoothingQuality = "high";
      g.drawImage(m, 0, 0, c.width, c.height);
      x.image = c;
      x.needsUpdate = true;
    });
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 16;
    return (cache[k] = t);
  };
  // Ink stays black: no shine on the paper, and the picture is sampled a little sharper than usual.
  const ink = (m, u, back) => {
    const at = back ? "vec2(1. - vMapUv.x, vMapUv.y)" : "vMapUv";
    m.onBeforeCompile = (s) => {
      if (u) Object.assign(s.uniforms, u);
      s.fragmentShader =
        (u ? "uniform sampler2D uMark; uniform float uBeam, uAll;\n" : "") +
        s.fragmentShader
          .replace(
            "#include <map_fragment>",
            "#ifdef USE_MAP\nvec4 paper = texture2D(map, " +
              at +
              ", -.8);\n" +
              (u
                ? "float dy = vMapUv.y - uBeam; paper = mix(paper, texture2D(uMark, vMapUv, -.8), max(uAll, step(0., dy))); paper.rgb = mix(paper.rgb, paper.rgb * vec3(1., .86, .2), smoothstep(.16, 0., dy) * step(0., dy) * .75); paper.rgb = mix(paper.rgb, vec3(.03, .42, .26), step(abs(dy), .0035));\n"
                : "") +
              "paper.rgb = pow(paper.rgb, vec3(1.5)); diffuseColor *= paper;\n#endif",
          )
          .replace(
            "#include <lights_physical_fragment>",
            "#include <lights_physical_fragment>\nmaterial.specularColor = vec3(0.); material.specularF90 = 0.;",
          );
    };
    m.customProgramCacheKey = () => (u ? "scan" : back ? "back" : "ink");
    return m;
  };
  class Sheet extends THREE.Group {
    constructor(f, b, seg = 18, tint = 0xffffff, scan) {
      super();
      const g = (this.g = new THREE.PlaneGeometry(1, 1.414, seg, Math.round(seg * 1.4)));
      this.b0 = g.attributes.position.array.slice();
      const M = (n, side, fl) =>
        ink(new THREE.MeshStandardMaterial({ map: n ? tex(n, fl) : null, color: n ? tint : 0xf2f4f3, roughness: 1, side }), fl ? null : scan, fl);
      this.f = new THREE.Mesh(g, M(f, THREE.FrontSide, false));
      this.k = new THREE.Mesh(g, M(b, THREE.BackSide, true));
      [this.f, this.k].forEach((m) => {
        m.castShadow = m.receiveShadow = true;
        this.add(m);
      });
      this.kk = null;
    }
    bend(k, a = 0.6) {
      if (this.kk !== null && Math.abs(this.kk - k) < 0.002) return;
      this.kk = k;
      const p = this.g.attributes.position,
        b = this.b0,
        c = Math.cos(a),
        s = Math.sin(a);
      for (let i = 0; i < p.count; i++) {
        const x = b[i * 3],
          y = b[i * 3 + 1],
          d = x * c + y * s;
        let u = 0,
          z = 0;
        if (Math.abs(k) > 0.001) {
          u = Math.sin(d * k) / k - d;
          z = (1 - Math.cos(d * k)) / k;
        }
        p.setXYZ(i, x + c * u, y + s * u, z);
      }
      p.needsUpdate = true;
      this.g.computeVertexNormals();
    }
    show(back, n) {
      const m = (back ? this.k : this.f).material;
      m.map = tex(n, !!back);
      m.needsUpdate = true;
    }
  }
  const rr = (w, h, r) => {
    const s = new THREE.Shape(),
      x = -w / 2,
      y = -h / 2;
    s.moveTo(x + r, y);
    s.lineTo(x + w - r, y);
    s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0);
    s.lineTo(x + w, y + h - r);
    s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2);
    s.lineTo(x + r, y + h);
    s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI);
    s.lineTo(x, y + r);
    s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5);
    return s;
  };
  const slab = (w, h, n, { d = 0.07, r = 0.07, c = 0xffffff } = {}) => {
    const g = new THREE.Group(),
      b = 0.014,
      e = new THREE.ExtrudeGeometry(rr(w - b * 2, h - b * 2, r), {
        depth: d,
        bevelEnabled: true,
        bevelSize: b,
        bevelThickness: b,
        bevelSegments: 4,
        curveSegments: 14,
      });
    e.translate(0, 0, -d / 2);
    const m = new THREE.Mesh(e, new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.38, clearcoat: 0.5, clearcoatRoughness: 0.35 }));
    const f = new THREE.ShapeGeometry(rr(w - b * 2.4, h - b * 2.4, r), 14),
      p = f.attributes.position,
      v = f.attributes.uv;
    for (let i = 0; i < p.count; i++) v.setXY(i, p.getX(i) / w + 0.5, p.getY(i) / h + 0.5);
    const q = new THREE.Mesh(f, ink(new THREE.MeshStandardMaterial({ map: tex(n, false), roughness: 1, color: 0xf6f6f6 })));
    q.position.z = d / 2 + b + 0.0015;
    m.castShadow = q.receiveShadow = m.receiveShadow = true;
    g.add(m, q);
    return g;
  };
  const stage = (cv, fov, map) => {
    const r = new THREE.WebGLRenderer({ canvas: cv, alpha: true, antialias: true });
    r.setPixelRatio(Math.min(Math.max(devicePixelRatio, 1.5), 2));
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    const s = new THREE.Scene(),
      c = new THREE.PerspectiveCamera(fov, 1, 0.1, 90),
      l = new THREE.DirectionalLight(0xffffff, 2);
    l.castShadow = true;
    l.shadow.mapSize.set(map, map);
    Object.assign(l.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 0.5, far: 24 });
    l.shadow.radius = 6;
    l.shadow.bias = -0.0007;
    l.shadow.normalBias = 0.025;
    s.add(l);
    let was = "";
    const fit = () => {
      const w = cv.clientWidth,
        h = cv.clientHeight,
        see = Math.min(h, live.phone ? inView() : h),
        k = w + "x" + h + "x" + see + "x" + r.getPixelRatio();
      if (k === was) return;
      was = k;
      r.setSize(w, h, false);
      // The scene is centred in the part in view, and carries on below it for when the bars slide away.
      c.aspect = w / see;
      if (see < h) c.setViewOffset(w, see, 0, 0, w, h);
      else c.clearViewOffset();
      c.updateProjectionMatrix();
    };
    fit();
    on("resize", fit);
    const view = { r, s, c, l, fit };
    stages.push(view);
    return view;
  };

  // ---------- 1. the pile
  const film = $("a"),
    B = [...root.querySelectorAll(".beat")],
    cue = $("cue"),
    G = stage($("p"), 35, live.phone ? 1024 : 1536),
    N = 54,
    P = [];
  G.l.intensity = 2.4;
  G.l.position.set(-3, 6, 4);
  G.s.add(new THREE.HemisphereLight(0xffffff, 0xb7d3c6, 1.8));
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.ShadowMaterial({ color: 0x03130d, opacity: 0.5 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  G.s.add(floor);
  ["harvard-classic", "classic", "indian-mba-placement", "before", "ib-consulting"].forEach((n, k, U) => {
    for (let i = k; i < N; i += 5) {
      const s = new Sheet(U[k], U[k], 5, 0xcfdcd5);
      s.bend((rnd(i, 1) - 0.5) * 0.35, rnd(i, 2) * 3);
      G.s.add(s);
      P[i] = s;
    }
  });
  const beam = { uMark: { value: tex("me", false) }, uBeam: { value: 2 }, uAll: { value: still ? 1 : 0 } },
    me = new Sheet("plain", "report", 26, 0xffffff, beam),
    say = $("scan");
  let said = "";
  G.s.add(me);
  const chips = [
    ["gtm", 1.18, [1.32, 1.2, 1.3]],
    ["score", 1.32, [-1.42, 0.62, 1.35], 1.4],
    ["research", 1.4, [1.5, 0.66, 1.1]],
    ["excel", 0.67, [1.12, 0.14, 1.7]],
    ["sizing", 1.24, [-1.3, -0.3, 1.7]],
  ].map(([n, w, at, h = 0.35], i) => {
    const o = slab(w, h, n, { c: n === "score" ? 0xffffff : 0xffe14d, d: 0.1, r: 0.08 });
    o.at = at;
    o.i = i;
    G.s.add(o);
    return o;
  });
  let pf = null;
  const pile = (t) => {
    if (!seen(film, 0)) return;
    const g = prog(film);
    pf = pf === null || still ? g : pf + (g - pf) * ease(0.12);
    const p = pf,
      ox = live.phone ? 0 : 1.2,
      oy = live.phone ? -1.72 : -1.5,
      sc = live.phone ? (inView() < 700 ? 0.56 : inView() < 790 ? 0.66 : 0.74) : 1.1;
    G.c.position.set(0, 0.75, 6.4);
    G.c.lookAt(0, 0, 0);
    floor.position.y = oy - 0.01;
    const out = sm(p / 0.6);
    P.forEach((s, i) => {
      const e = sm(cl(out * 1.7 - (1 - i / N) * 0.7)),
        a = rnd(i, 3) * 6.28 + e * 2.4,
        R = 2 + rnd(i, 4) * 3.4,
        y = oy + i * 0.0165;
      s.position.set(
        ox * (1 - e) + (rnd(i, 5) - 0.5) * 0.2 * (1 - e) + Math.cos(a) * R * e,
        mix(y, -1.6 + rnd(i, 6) * 5.6 + e * 1.6, e) + Math.sin(t + i) * 0.04 * e,
        (rnd(i, 7) - 0.5) * 0.16 * (1 - e) + (Math.sin(a) * 2 - 2.2) * e + 0.1,
      );
      s.rotation.set(
        (-Math.PI / 2) * (1 - e) + (rnd(i, 8) * 5 + t * 0.25) * e,
        (rnd(i, 9) * 5 + t * 0.2) * e,
        (rnd(i, 10) - 0.5) * 0.75 + e * rnd(i, 11) * 3,
      );
      s.scale.setScalar(sc * (1 - 0.999 * sm((p - 0.5) / 0.3) * (rnd(i, 12) > 0.35 ? 1 : 0)));
    });
    // It rises out, then turns right round once: the score is printed on its back.
    const e = sm(p / 0.74),
      rise = still ? 1 : sm(t / 1.5),
      top = oy + N * 0.0165;
    me.position.set(
      mix(ox, 0, e),
      mix(mix(top + 0.03, live.phone ? -0.42 : 0.36, rise), live.phone ? 0.46 : 0.42, e) + Math.sin(t * 1.15) * 0.04,
      mix(mix(0.1, 0.5, rise), live.phone ? 0.7 : 1.2, e),
    );
    me.rotation.set(
      mix(-Math.PI / 2, -0.1, rise) + live.my * 0.05,
      mix(mix(0, -0.36, rise), 0, e) + sm((p - 0.12) / 0.58) * Math.PI * 2 + Math.sin(t * 0.8) * 0.08 * rise + live.mx * 0.1,
      mix(0.1, 0.07, rise) * (1 - e),
    );
    me.scale.setScalar(mix(sc * (live.phone ? 1.12 : 1.2), live.phone ? 1 : 1.22, e));
    me.bend(0.2 + Math.sin(t * 1.3) * 0.08 + (1 - rise) * 0.2, 0.6);
    chips.forEach((o) => {
      const q = sm((p - 0.68 - o.i * 0.035) / 0.12);
      o.visible = q > 0.01;
      const at = live.phone
        ? [
            [0.36, -0.1, 1.5],
            [-0.37, -0.34, 1.5],
            [0.34, -0.27, 1.55],
            [0.36, -0.44, 1.5],
            [0.35, -0.61, 1.5],
          ][o.i]
        : o.at;
      o.scale.setScalar(q * (live.phone ? 0.42 : 0.84) + 0.001);
      o.position.set(
        at[0] * mix(0.3, 1, q) + live.mx * (live.phone ? 0 : 0.08),
        at[1] + Math.sin(t * 1.1 + o.i * 2) * (live.phone ? 0.015 : 0.05),
        at[2],
      );
      o.rotation.set(-live.my * 0.15, live.mx * 0.25 + Math.sin(t * 0.8 + o.i) * 0.12, [0.07, 0.04, -0.05, 0.08, -0.06][o.i]);
    });
    // The scan: a line reads down the page and marks the words the job asked for, again as the pile clears, then every few seconds.
    if (!still) {
      const c = (t - 1.6) / 2.2,
        q = c < 1 ? c : p > 0.5 && p < 0.74 ? (p - 0.5) / 0.2 : p < 0.2 ? ((t - 1.6) % 8) / 2.2 : 2;
      beam.uBeam.value = q < 0 ? 2 : mix(1.02, -0.2, Math.min(q, 1));
      if (c >= 1) beam.uAll.value = 1;
    }
    const line = beam.uAll.value ? "Found 6 of the 8 words this job asks for" : "Reading the resume against the job";
    if (line !== said) say.textContent = said = line;
    say.style.opacity = sm((t - 1.2) / 0.5) * cl(1 - p * (live.phone ? 14 : 6));
    B[0].style.opacity = cl(1 - p * 4.5);
    B[0].style.visibility = p < 0.22 ? "visible" : "hidden";
    B[0].style.transform = `translateY(${-p * (live.phone ? 120 : 240)}px)`;
    const o = cl((p - 0.66) * 7);
    B[1].style.opacity = o;
    B[1].style.visibility = o > 0.02 ? "visible" : "hidden";
    cue.style.opacity = cl(1 - p * 12);
    G.r.render(G.s, G.c);
  };

  run(pile);

  // The second stage loads its pictures only when the visitor gets near it.
  const startZone = () => {
    // ---------- 4. templates, tools and prices share one stage
    const cv = $("c"),
      Z = stage(cv, 32, live.phone ? 1024 : 2048),
      scene = Z.s,
      cam = Z.c;
    Z.l.intensity = 1.2;
    Z.l.position.set(-3.5, 6, 7);
    scene.environment = new THREE.PMREMGenerator(Z.r).fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = 0.62;
    cam.position.z = 8;
    const secs = [...root.querySelectorAll("[data-s]")];
    let T = [];
    const tops = () => (T = secs.map((s) => s.getBoundingClientRect().top + scrollY));
    tops();
    on("resize", tops);
    on("load", tops);
    document.fonts.ready.then(() => {
      tops();
    });
    const raw = () => {
      const y = scrollY,
        n = T.length;
      for (let i = n - 1; i >= 0; i--) if (y >= T[i] - 1) return i === n - 1 ? i : i + cl((y - T[i]) / (T[i + 1] - T[i]));
      return 0;
    };
    let pv = null;
    const TT = [
      ["indian-mba-placement", "Indian MBA Placement"],
      ["creative", "Creative Indigo"],
      ["harvard-classic", "Harvard-Style"],
      ["modern", "Modern Professional"],
      ["ib-consulting", "Investment Banking"],
      ["photo-header", "Header Slate"],
      ["ivy-league", "Ivy League"],
      ["teal-left", "Teal Split Sidebar"],
      ["executive", "Executive Serif"],
      ["sidebar-dark", "Dark Sidebar Pro"],
      ["classic", "Classic"],
      ["banner-photo", "Navy Banner"],
      ["elegant", "Warm Editorial"],
      ["timeline", "Timeline Rail"],
    ];
    const items = [],
      M = 42,
      sp = [];
    let focus = null,
      fo = 0,
      spin = 0,
      sv = 0,
      moved = 0,
      pd = null,
      hot = null,
      over = false;
    const own = (e) => e.target === cv,
      ray = new THREE.Raycaster(),
      mp = new THREE.Vector2(9, 9);
    const aim = (e) => {
        const b = cv.getBoundingClientRect();
        mp.set(((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2);
      },
      touch = (e) => e.pointerType === "touch";
    on("pointermove", (e) => {
      over = own(e) && !touch(e);
      aim(e);
      if (pd !== null) {
        const d = e.clientX - pd;
        pd = e.clientX;
        moved += Math.abs(d);
        sv = d * (live.phone ? 0.007 : 0.0035);
        spin += sv;
      }
    });
    on("pointerdown", (e) => {
      if (own(e)) {
        pd = e.clientX;
        moved = 0;
      }
    });
    on("pointerup", () => (pd = null));
    on("pointercancel", () => (pd = null));
    const find = () => {
      if (!over) return null;
      ray.setFromCamera(mp, cam);
      const inPages = raw() < 1.55;
      for (const h of ray.intersectObjects(
        items.filter((i) => i.o.visible && (i.href || inPages)).map((i) => i.o),
        true,
      )) {
        let o = h.object;
        while (o && !o.userData.it) o = o.parent;
        if (o) return o.userData.it;
      }
      return null;
    };
    cv.addEventListener("click", (e) => {
      if (moved > (live.phone ? 12 : 6)) return;
      const was = over;
      over = true;
      aim(e);
      const done = () => (over = was);
      let i = find();
      // A click in the thin gap between two pages picks the nearest one.
      if (!i && !focus) {
        const x = mp.x,
          y = mp.y;
        for (const px of [18, 36, 54]) {
          for (let k = 0; k < 8 && !i; k++) {
            mp.set(x + (Math.cos(k * 0.785) * px * 2) / cv.clientWidth, y + (Math.sin(k * 0.785) * px * 2) / cv.clientHeight);
            i = find();
          }
          if (i) break;
        }
        mp.set(x, y);
      }
      done();
      if (!i) {
        if (focus) back();
        return;
      }
      if (i.href) go(i.href);
      else focus === i ? back() : pull(i);
    });
    const pk = $("pk"),
      looks = [
        ["indian-mba-placement", "#1e40af"],
        ["harvard-classic", "#111"],
        ["modern", "#05603f"],
        ["creative", "#5b2be0"],
        ["teal-left", "#0d8074"],
        ["executive", "#8a3a12"],
      ];
    const label = () => {
      $("use").href = "/tools/resume-builder?template=" + focus.look;
      const n = TT.find((x) => x[0] === focus.look);
      $("pn").textContent = n[1];
      $("sw")
        .querySelectorAll("button")
        .forEach((b) => b.setAttribute("aria-pressed", b.dataset.l === focus.look));
    };
    $("sw").innerHTML = looks
      .map(
        ([l, c]) =>
          `<button data-l="${l}" style="--c:${c}" aria-pressed="false">${TT.find((x) => x[0] === l)[1]
            .replace("Indian ", "")
            .replace("Professional", "Pro")
            .replace("Split ", "")}</button>`,
      )
      .join("");
    $("sw").onclick = (e) => {
      const b = e.target.closest("button");
      if (!b || !focus || b.dataset.l === focus.look) return;
      focus.look = b.dataset.l;
      focus.turn++;
      focus.o.show(focus.turn % 2, focus.look + "_hd");
      label();
    };
    let ls = scrollY;
    const pull = (i) => {
        focus = i;
        tex(i.look + "_hd", false);
        setTimeout(() => {
          if (focus === i) i.o.show(i.turn % 2, i.look + "_hd");
        }, 250);
        ls = scrollY;
        pk.classList.add("on");
        root.classList.add("fo");
        label();
      },
      back = () => {
        if (focus) {
          const f = focus;
          setTimeout(() => {
            if (focus !== f) {
              f.o.show(0, f.look);
              f.o.show(1, f.look);
            }
          }, 700);
        }
        focus = null;
        pk.classList.remove("on");
        root.classList.remove("fo");
      };
    $("bk").onclick = back;
    on("keydown", (e) => e.key === "Escape" && back());
    on(
      "scroll",
      () => {
        if (focus && Math.abs(scrollY - ls) > 120) back();
      },
      { passive: true },
    );
    const put = (o, x) => {
      const it = { o, h: 0, ph: items.length * 1.7, ...x };
      o.userData.it = it;
      scene.add(o);
      items.push(it);
      return it;
    };
    for (let i = 0; i < M; i++) {
      const [l] = TT[i % 14],
        s = new Sheet(l, l, 8, 0xf6f6f6);
      s.bend(0.5, 0);
      sp.push(put(s, { i, look: l, turn: 0, tc: 0, f: 0, lift: 0.5 }));
    }
    const TOOLS = [
      ["cover", "tools/cover-letter"],
      ["skill", "tools/skill-gap"],
      ["brief", "tools/company-brief"],
      ["keyword", "tools/keyword-density"],
      ["compare", "tools/ats-compare"],
      ["diff", "tools/diff"],
      ["recruiter", "tools/recruiter-view"],
      ["tracker", "applications"],
    ];
    const ring = TOOLS.map(([n, h], i) =>
      put(slab(1.3, 1.5, n, { d: 0.1, r: 0.05, c: [1, 4, 7].includes(i) ? 0xe2ede7 : 0xffffff }), { i, href: "/" + h, lift: 0.7 }),
    );
    // Where every page goes: the spiral, a room around you, out of the way for the tools, then falling behind the prices.
    // The room has no end: a column that leaves on one side comes back on the other, out of sight.
    const around = (a, all) => a - Math.round(a / all) * all;
    const F0 = [
      (i, t) => {
        const a = i * 0.74 + t * 0.22 + spin * 2;
        return [1.62 + Math.sin(a) * 1.5, (i - (M - 1) / 2) * 0.175, -0.75 + Math.cos(a) * 1.5, 0.05, a, 0.08, 0.82];
      },
      (i, t) => {
        const q = i % 3,
          c = Math.floor(i / 3),
          a = around((c - 6.5) * 0.232 + Math.sin(t * 0.14) * 0.16 + spin * 0.5, 14 * 0.232);
        return [Math.sin(a) * 4.7, 0.3 - q * 1.42 + (c % 2) * 0.12, 3.6 - Math.cos(a) * 5.2, 0, -a, 0, 0.92];
      },
      (i, t) => {
        const a = i * 2.4,
          q = 8.5 + (i % 7) * 0.6;
        return [Math.cos(a) * q, Math.sin(a) * q * 0.7, -3 - (i % 5) * 1.2, a, a * 0.7 + t * 0.15, a, 0.9];
      },
      (i, t) => {
        const g = i % 2 ? 1 : -1;
        return [
          g * (4.7 + (i % 3) * 0.75),
          ((i * 0.47 + t * 0.22) % 10) - 5,
          -3 - (i % 4) * 0.5,
          0.1,
          -g * 0.5 + Math.sin(t * 0.5 + i) * 0.3,
          g * 0.08,
          0.95,
        ];
      },
    ];
    // The same four places, sized for a live.phone.
    const F1 = [
      (i, t) => {
        const a = i * 0.74 + t * 0.22 + spin * 2;
        return [Math.sin(a) * 0.7, (i - (M - 1) / 2) * 0.15 - 0.35, -0.2 + Math.cos(a) * 0.7, 0.05, a, 0.08, 0.52];
      },
      (i, t) => {
        // Ten full columns; the two pages left over wait out of sight.
        if (i > 39) return [0, 12, -3, 0, 0, 0, 0.76];
        const q = i % 4,
          c = Math.floor(i / 4),
          a = around((c - 4.5) * 0.19 + Math.sin(t * 0.16) * 0.42 + spin * 0.5, 10 * 0.19);
        return [Math.sin(a) * 4.7, 1.2 - q * 1.16 + (c % 2) * 0.1, 3.4 - Math.cos(a) * 5.2, 0, -a, 0, 0.76];
      },
      (i, t) => {
        const a = i * 2.4,
          q = 6 + (i % 7) * 0.6;
        return [Math.cos(a) * q, Math.sin(a) * q, -3 - (i % 5) * 1.2, a, a * 0.7 + t * 0.15, a, 0.9];
      },
      (i, t) => {
        const g = i % 2 ? 1 : -1;
        return [
          g * (0.75 + (i % 3) * 0.3),
          ((i * 0.47 + t * 0.22) % 10) - 5,
          -4 - (i % 4) * 0.4,
          0.1,
          -g * 0.5 + Math.sin(t * 0.5 + i) * 0.3,
          g * 0.08,
          0.8,
        ];
      },
    ];
    // Where a picked page stands on a phone: between the top bar and the sheet of choices.
    const spot = () => {
      const H = inView(),
        see = 2 * 5 * Math.tan((16 * Math.PI) / 180),
        top = 84,
        room = innerHeight - top - pk.offsetHeight - 30;
      return { s: Math.min(((room / H) * see) / 1.414, ((see * innerWidth) / H) * 0.84), y: (0.5 - (top + room / 2) / H) * see };
    };
    const V = new THREE.Vector3();
    let px = 0,
      py = 0;
    const show = (t) => {
      const F = live.phone ? F1 : F0;
      if (!seen(zone, 0)) {
        if (focus) back();
        return;
      }
      const rp = raw();
      pv = pv === null || still ? rp : pv + (rp - pv) * ease(0.11);
      const p = pv;
      px += (live.mx - px) * ease(0.06);
      py += (live.my - py) * ease(0.06);
      if (pd === null) {
        sv *= Math.pow(0.95, live.dt * 60);
        spin += sv;
      }
      hot = find();
      cv.style.cursor = hot ? "pointer" : pd !== null ? "grabbing" : rp < 2.6 ? "grab" : "";
      secs.forEach((s, i) => {
        const c = s.querySelector(".st");
        if (c) c.style.opacity = 1 - sm((rp - i - 0.26) / 0.2);
      });
      const n = F.length - 1,
        i = Math.min(n - 1, Math.floor(p)),
        e = sm((p - i - 0.3) / 0.32);
      fo += ((focus ? 1 : 0) - fo) * ease(0.07);
      sp.forEach((s, j) => {
        const l = ((j % 14) / 14) * 0.18,
          ee = sm((e - l) / 0.82),
          a = F[i](j, t),
          b = F[i + 1](j, t),
          v = a.map((x, k) => mix(x, b[k], ee));
        s.f += ((focus === s ? 1 : 0) - s.f) * ease(0.09);
        s.tc += (s.turn - s.tc) * ease(0.09);
        s.h += ((hot === s && focus !== s ? 1 : 0) - s.h) * ease(0.12);
        v[2] -= fo * 3.2 * (1 - s.f);
        const f = s.f;
        if (f > 0.002) {
          const at = live.phone ? spot() : null,
            g = [
              at ? 0 : -1.12,
              at ? at.y : -0.2,
              at ? 3 : 3.2,
              -py * 0.1,
              Math.round(v[4] / 6.283) * 6.283 + Math.sin(t * 0.8) * 0.1 + px * 0.25,
              0,
              at ? at.s : 1.42,
            ];
          for (let k = 0; k < 7; k++) v[k] = mix(v[k], g[k], f);
        }
        const o = s.o;
        o.position.set(v[0], v[1] + Math.sin(t * 0.9 + s.ph) * 0.03, v[2]);
        o.rotation.set(v[3], v[4] + s.tc * Math.PI, v[5]);
        o.scale.setScalar(v[6]);
        o.bend(mix(i === 0 ? mix(-0.55, 0.25, ee) : 0.25, 0.14, f), 0);
        lift(s);
      });
      const q = p < 1 ? 0 : p < 2 ? sm((p - 1.3) / 0.6) : 1 - sm((p - 2.32) / 0.6);
      ring.forEach((c, j) => {
        const a = (j / 8) * 6.283 + t * 0.16 + spin * 1.4 + (1 - q) * 2.4,
          k = live.phone ? 1.2 : 2.75;
        c.h += ((hot === c ? 1 : 0) - c.h) * ease(0.12);
        c.o.visible = q > 0.01;
        c.o.position.set(
          Math.sin(a) * k,
          (live.phone ? -0.35 : -0.5) + Math.sin(t * 0.8 + j) * 0.05 - (1 - q) * 5,
          (live.phone ? 0.1 : -0.55) + Math.cos(a) * k * 0.8,
        );
        c.o.rotation.set(0.03, Math.cos(a) < -0.15 ? a + Math.PI : a, 0);
        c.o.scale.setScalar(live.phone ? 0.74 : 1.14);
        lift(c);
      });
      cam.position.x = px * 0.32;
      cam.position.y = -py * 0.2;
      cam.lookAt(px * 0.08, 0, 0);
      Z.r.render(scene, cam);
    };
    const lift = (it) => {
      if (it.h < 0.002) return;
      const o = it.o;
      V.set(0, 0, 8)
        .sub(o.position)
        .normalize()
        .multiplyScalar(it.h * it.lift);
      o.position.add(V);
      o.rotation.x *= 1 - it.h * 0.8;
      o.rotation.y = mix(o.rotation.y, Math.round(o.rotation.y / 6.28319) * 6.28319, it.h * 0.75);
      o.rotation.z *= 1 - it.h;
    };
    root.querySelectorAll(".tilt").forEach((c) => {
      c.onpointermove = (e) => {
        if (touch(e)) return;
        const b = c.getBoundingClientRect(),
          x = (e.clientX - b.left) / b.width - 0.5,
          y = (e.clientY - b.top) / b.height - 0.5;
        c.style.transform = `perspective(1200px) translateZ(26px) rotateX(${-y * 7}deg) rotateY(${x * 9}deg)`;
      };
      c.onpointerleave = () => (c.style.transform = "");
    });

    run(show);
  };
  const zone = $("zone");
  let zoneOn = false;
  run(() => {
    if (zoneOn || !seen(zone, innerHeight * 2.5)) return;
    zoneOn = true;
    startZone();
  });

  // If a laptop struggles, draw slightly fewer pixels instead of stuttering.
  let slow = 0;
  run(() => {
    if (live.dt > 0.024 && live.dt < 0.1) slow++;
    else slow = Math.max(0, slow - 1);
    if (slow <= 50) return;
    slow = 0;
    for (const { r, fit } of stages) {
      const x = r.getPixelRatio();
      if (x > 1) {
        r.setPixelRatio(Math.max(1, x - 0.25));
        fit();
      }
    }
  });
}
