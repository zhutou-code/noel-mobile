/* ─────────────────────────────────────────────────────────────
   Noël 2026 · 星光圣诞树
   A dependency-free Canvas 2D scene. Everything — sky, moon, pines,
   thousands of tree lights, silk ribbons, numbered frames, gifts,
   snowfall and wishes — is drawn procedurally in this file.
   ───────────────────────────────────────────────────────────── */

(() => {
  "use strict";

  const TAU = Math.PI * 2;
  const canvas = document.getElementById("scene");
  const ctx = canvas.getContext("2d", { alpha: false });
  const root = document.querySelector(".experience");
  const resetView = document.getElementById("resetView");
  const azimuth = document.getElementById("azimuth");
  const statusEl = document.getElementById("sceneStatus");
  const worldExitEl = document.getElementById("worldExit");
  const worldHintEl = document.getElementById("worldHint");
  const reducedQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

  /* ── Small utilities ─────────────────────────────────────── */

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smoothstep = (a, b, x) => {
    const t = clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  };
  const rand = (a = 1, b = 0) => b + Math.random() * (a - b);

  function mulberry32(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const rgbCache = new Map();
  function rgb(hex) {
    let c = rgbCache.get(hex);
    if (!c) {
      const n = parseInt(hex.slice(1), 16);
      c = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
      rgbCache.set(hex, c);
    }
    return c;
  }
  function rgba(hex, alpha = 1) {
    const [r, g, b] = rgb(hex);
    return `rgba(${r},${g},${b},${alpha})`;
  }
  function shade(hex, factor, alpha = 1) {
    const [r, g, b] = rgb(hex);
    return `rgba(${Math.round(clamp(r * factor, 0, 255))},${Math.round(clamp(g * factor, 0, 255))},${Math.round(clamp(b * factor, 0, 255))},${alpha})`;
  }

  function rr(g, x, y, w, h, r) {
    const rad = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
    g.beginPath();
    g.moveTo(x + rad, y);
    g.arcTo(x + w, y, x + w, y + h, rad);
    g.arcTo(x + w, y + h, x, y + h, rad);
    g.arcTo(x, y + h, x, y, rad);
    g.arcTo(x, y, x + w, y, rad);
    g.closePath();
  }

  function createSurface(w, h, scale) {
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(w * scale));
    c.height = Math.max(1, Math.round(h * scale));
    const g = c.getContext("2d");
    g.setTransform(scale, 0, 0, scale, 0, 0);
    g.imageSmoothingEnabled = true;
    g.imageSmoothingQuality = "high";
    return { canvas: c, ctx: g, w, h, scale };
  }

  /* Centre-anchored, additive-friendly sprite draw. */
  function paint(g, sprite, cx, cy, w, h, alpha) {
    if (alpha <= 0.002) return;
    g.globalAlpha = alpha > 1 ? 1 : alpha;
    g.drawImage(sprite, cx - w * 0.5, cy - h * 0.5, w, h);
    g.globalAlpha = 1;
  }

  /* ── Scene state ─────────────────────────────────────────── */

  const S = {
    W: 0,
    H: 0,
    dpr: 1,
    reduced: reducedQuery.matches,
    visible: !document.hidden,
    time: 0,
    last: 0,
    layout: null,
    bgPad: 38,
    bgLayer: null,
    meadow: null,
    framePhotos: new Map(),
    tree: null,
    orbitTree: null,
    yaw: 0,
    yawVelocity: 0,
    isDragging: false,
    dragPointerId: null,
    dragLastX: 0,
    dragLastTime: 0,
    movedSinceDown: false,
    shakeTriggered: false,
    dragStartX: 0,
    dragStartY: 0,
    tapTimer: 0,
    tapOrigin: null,
    inspectAngle: NaN,
    twinkleStars: [],
    snow: [],
    motes: [],
    fireflies: [],
    mists: [],
    starDust: [],
    bursts: [],
    rings: [],
    wishes: [],
    starFlash: 0,
    treeOffset: { x: 0, y: 0 },
    pickedFrame: null,
    gestureControl: null,
    crystal: null,
    insideWorld: false,
    worldMix: 0,
    worldDrag: null,
    transitionBuf: null,
    worldUiShown: false,
    pointer: { x: 0, y: 0, tx: 0, ty: 0, gx: 0, gy: 0, fine: false, inside: false },
    lastTrail: 0,
  };

  const SPR = {};

  /* ── Sprites ─────────────────────────────────────────────── */

  function makeGlow(stops, size = 128) {
    const c = document.createElement("canvas");
    c.width = c.height = size;
    const g = c.getContext("2d");
    const half = size * 0.5;
    const grad = g.createRadialGradient(half, half, 0, half, half, half);
    for (const [at, color] of stops) grad.addColorStop(at, color);
    g.fillStyle = grad;
    g.fillRect(0, 0, size, size);
    return c;
  }

  function makeSpark() {
    const size = 96;
    const c = document.createElement("canvas");
    c.width = c.height = size;
    const g = c.getContext("2d");
    g.translate(size / 2, size / 2);
    g.globalCompositeOperation = "lighter";
    const halo = g.createRadialGradient(0, 0, 0, 0, 0, 46);
    halo.addColorStop(0, "rgba(255,246,219,.82)");
    halo.addColorStop(0.22, "rgba(255,223,160,.34)");
    halo.addColorStop(1, "rgba(255,206,123,0)");
    g.fillStyle = halo;
    g.fillRect(-48, -48, 96, 96);
    const ray = (horizontal) => {
      const grad = horizontal
        ? g.createLinearGradient(-41, 0, 41, 0)
        : g.createLinearGradient(0, -41, 0, 41);
      grad.addColorStop(0, "rgba(255,223,158,0)");
      grad.addColorStop(0.26, "rgba(255,231,183,.3)");
      grad.addColorStop(0.5, "rgba(255,253,241,1)");
      grad.addColorStop(0.74, "rgba(255,231,183,.3)");
      grad.addColorStop(1, "rgba(255,223,158,0)");
      g.fillStyle = grad;
      g.beginPath();
      if (horizontal) {
        g.moveTo(-41, 0);
        g.lineTo(0, -3.2);
        g.lineTo(41, 0);
        g.lineTo(0, 3.2);
      } else {
        g.moveTo(0, -41);
        g.lineTo(3.2, 0);
        g.lineTo(0, 41);
        g.lineTo(-3.2, 0);
      }
      g.closePath();
      g.fill();
    };
    ray(true);
    ray(false);
    g.fillStyle = "rgba(255,253,241,.98)";
    g.beginPath();
    g.arc(0, 0, 3.8, 0, TAU);
    g.fill();
    return c;
  }

  function makeStarCore() {
    const size = 512;
    const c = document.createElement("canvas");
    c.width = c.height = size;
    const g = c.getContext("2d");
    g.translate(size / 2, size / 2);
    g.globalCompositeOperation = "lighter";

    const halo = g.createRadialGradient(0, 0, 0, 0, 0, 250);
    halo.addColorStop(0, "rgba(255,245,215,.42)");
    halo.addColorStop(0.08, "rgba(255,232,173,.26)");
    halo.addColorStop(0.23, "rgba(255,205,119,.09)");
    halo.addColorStop(0.52, "rgba(255,176,84,.025)");
    halo.addColorStop(1, "rgba(255,165,72,0)");
    g.fillStyle = halo;
    g.fillRect(-256, -256, 512, 512);

    const ray = (angle, halfLen, halfWidth, strength = 1) => {
      g.save();
      g.rotate(angle);
      const grad = g.createLinearGradient(-halfLen, 0, halfLen, 0);
      grad.addColorStop(0, "rgba(255,204,118,0)");
      grad.addColorStop(0.16, `rgba(255,220,149,${0.12 * strength})`);
      grad.addColorStop(0.4, `rgba(255,238,192,${0.6 * strength})`);
      grad.addColorStop(0.5, `rgba(255,252,238,${0.96 * strength})`);
      grad.addColorStop(0.6, `rgba(255,238,194,${0.6 * strength})`);
      grad.addColorStop(0.84, `rgba(255,215,140,${0.12 * strength})`);
      grad.addColorStop(1, "rgba(255,205,120,0)");
      g.fillStyle = grad;
      g.beginPath();
      g.moveTo(-halfLen, 0);
      g.lineTo(0, -halfWidth);
      g.lineTo(halfLen, 0);
      g.lineTo(0, halfWidth);
      g.closePath();
      g.fill();
      g.fillStyle = `rgba(255,252,239,${0.76 * strength})`;
      g.beginPath();
      g.ellipse(0, 0, halfLen * 0.34, halfWidth * 0.3, 0, 0, TAU);
      g.fill();
      g.restore();
    };

    ray(-Math.PI / 2, 186, 8.5);
    ray(0, 134, 6.2);
    ray(Math.PI / 4, 150, 5.1);
    ray(-Math.PI / 4, 139, 4.7);
    ray(Math.PI / 8, 67, 2.1, 0.6);
    ray(-Math.PI / 8, 70, 2.1, 0.6);
    ray((Math.PI * 3) / 8, 57, 2, 0.55);
    ray((-Math.PI * 3) / 8, 59, 2, 0.55);

    const starPath = (outer, inner) => {
      g.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / 4;
        const r = i % 2 === 0 ? outer : inner;
        const x = Math.cos(a) * r;
        const y = Math.sin(a) * r;
        if (i === 0) g.moveTo(x, y);
        else g.lineTo(x, y);
      }
      g.closePath();
    };

    starPath(67, 17);
    const coreGrad = g.createRadialGradient(0, 0, 0, 0, 0, 70);
    coreGrad.addColorStop(0, "#ffffff");
    coreGrad.addColorStop(0.3, "#fff6d8");
    coreGrad.addColorStop(0.64, "#ffe0a0");
    coreGrad.addColorStop(1, "#ffbb59");
    g.fillStyle = coreGrad;
    g.shadowColor = "rgba(255,222,146,.95)";
    g.shadowBlur = 26;
    g.fill();
    g.shadowBlur = 0;
    g.strokeStyle = "rgba(255,253,241,.85)";
    g.lineWidth = 1.1;
    g.stroke();

    starPath(34, 8);
    g.fillStyle = "rgba(255,255,255,.9)";
    g.fill();

    return c;
  }

  function buildSprites() {
    SPR.white = makeGlow([
      [0, "rgba(255,255,255,1)"],
      [0.14, "rgba(247,251,255,.94)"],
      [0.34, "rgba(190,223,255,.42)"],
      [0.64, "rgba(112,165,255,.1)"],
      [1, "rgba(80,130,255,0)"],
    ]);
    SPR.warm = makeGlow([
      [0, "rgba(255,252,238,1)"],
      [0.14, "rgba(255,240,200,.92)"],
      [0.36, "rgba(255,210,133,.43)"],
      [0.7, "rgba(255,174,80,.09)"],
      [1, "rgba(255,158,65,0)"],
    ]);
    SPR.gold = makeGlow([
      [0, "rgba(255,246,209,1)"],
      [0.17, "rgba(255,222,146,.88)"],
      [0.4, "rgba(246,178,82,.38)"],
      [0.74, "rgba(224,144,63,.075)"],
      [1, "rgba(215,130,55,0)"],
    ]);
    SPR.mint = makeGlow([
      [0, "rgba(231,255,247,1)"],
      [0.2, "rgba(146,242,211,.78)"],
      [0.48, "rgba(72,193,176,.26)"],
      [0.8, "rgba(48,144,160,.055)"],
      [1, "rgba(40,124,160,0)"],
    ]);
    SPR.teal = makeGlow([
      [0, "rgba(197,255,246,1)"],
      [0.2, "rgba(91,218,211,.62)"],
      [0.55, "rgba(38,118,161,.18)"],
      [1, "rgba(30,82,155,0)"],
    ]);
    SPR.blue = makeGlow([
      [0, "rgba(242,249,255,1)"],
      [0.2, "rgba(158,209,255,.66)"],
      [0.52, "rgba(84,133,216,.2)"],
      [1, "rgba(65,92,195,0)"],
    ]);
    SPR.violet = makeGlow([
      [0, "rgba(244,233,255,1)"],
      [0.22, "rgba(183,153,241,.56)"],
      [0.54, "rgba(97,82,188,.17)"],
      [1, "rgba(72,55,160,0)"],
    ]);
    SPR.shadow = makeGlow([
      [0, "rgba(0,4,14,.72)"],
      [0.42, "rgba(0,5,17,.38)"],
      [1, "rgba(0,5,17,0)"],
    ]);
    SPR.spark = makeSpark();
    SPR.starCore = makeStarCore();
  }

  /* ── Layout ──────────────────────────────────────────────── */

  function computeLayout(W, H) {
    const portrait = W < H * 1.02;
    const phone = portrait && W < 640;
    // With the title block gone, phones can give the star and crown more of
    // the sky. Short phones keep extra clearance for the compact top controls.
    const base = H * (phone ? 0.85 : portrait ? 0.845 : 0.86);
    const topLimit = H * (phone ? (H < 700 ? 0.16 : 0.085) : 0.115);
    const treeH = Math.min(base - topLimit, H * 0.8,
      W * (phone ? 1.36 : W < 640 ? 1.25 : portrait ? 1.33 : 1.12));
    const R = treeH * 0.335;
    const cx = W * 0.5;
    const top = base - treeH;
    const horizon = base - treeH * 0.565;
    const moonR = clamp(Math.min(W, H) * 0.043, 20, 54);
    const moonX = W * (portrait ? 0.835 : 0.86);
    const moonY = Math.max(moonR * 2.15, H * 0.145);
    const giftSpan = Math.min(R * 1.16, W * 0.215);
    const giftUnit = R * (W < 640 ? 0.7 : 0.96);
    const giftYScale = clamp(giftUnit / (R * 0.94), 0.7, 1.04);
    const k = clamp(Math.min(W, H) / 900, 0.62, 1.25);
    return {
      W, H, portrait, base, top, treeH, R, cx, horizon, moonX, moonY, moonR,
      giftSpan, giftUnit, giftYScale, k,
      sparkSize: treeH * 0.33,
      globeX: cx,
      globeY: H * (portrait ? 0.52 : 0.52),
      globeR: Math.min(W*(portrait?.40:.34),H*.36),
      starX: cx,
      starY: top - treeH * 0.025,
    };
  }

  /* ── Background ──────────────────────────────────────────── */

  function drawPine(g, x, baseY, h, tone, seed) {
    const rnd = mulberry32(seed);
    const w = h * 0.52;
    if (h > 50) {
      g.save();
      g.globalAlpha = 0.36;
      g.fillStyle = "#020813";
      g.beginPath();
      g.ellipse(x, baseY + h * 0.012, w * 0.78, Math.max(3, h * 0.032), 0, 0, TAU);
      g.fill();
      g.restore();
    }

    g.fillStyle = tone > 0.2 ? "#0b1d31" : "#061426";
    rr(g, x - w * 0.04, baseY - h * 0.16, w * 0.08, h * 0.19, 2);
    g.fill();

    const cTop = tone >= 0.2 ? "#113149" : tone >= -0.1 ? "#0c263f" : "#091e36";
    const cBot = tone >= 0.2 ? "#06182d" : tone >= -0.1 ? "#06152a" : "#051225";
    const halfs = [0.1, 0.2, 0.3, 0.4, 0.51];
    const tops = [0, 0.16, 0.32, 0.48, 0.64];
    const bots = [0.36, 0.54, 0.73, 0.91, 1.02];
    const baseTop = baseY - h;

    for (let k = 0; k < 5; k++) {
      const ay = baseTop + tops[k] * h;
      const by = baseTop + bots[k] * h;
      const hw = w * halfs[k];
      const vh = by - ay;

      g.beginPath();
      g.moveTo(x, ay);
      g.bezierCurveTo(x - hw * 0.26, ay + vh * 0.34, x - hw * 0.72, by - vh * 0.26, x - hw, by);
      g.quadraticCurveTo(x - hw * 0.56, by - vh * 0.075, x - hw * 0.08, by - vh * 0.065);
      g.quadraticCurveTo(x + hw * 0.38, by + vh * 0.018, x + hw * 0.48, by - vh * 0.045);
      g.quadraticCurveTo(x + hw * 0.76, by - vh * 0.02, x + hw, by);
      g.bezierCurveTo(x + hw * 0.72, by - vh * 0.26, x + hw * 0.26, ay + vh * 0.34, x, ay);
      g.closePath();

      const pg = g.createLinearGradient(0, ay, 0, by);
      pg.addColorStop(0, cTop);
      pg.addColorStop(1, cBot);
      g.fillStyle = pg;
      g.fill();

      g.save();
      g.lineCap = "round";
      g.strokeStyle = "rgba(154,196,229,.24)";
      g.lineWidth = Math.max(0.85, h * 0.0075);
      g.beginPath();
      g.moveTo(x - hw * 0.95, by - Math.max(1, h * 0.008));
      g.quadraticCurveTo(x - hw * 0.58, by - vh * 0.07, x - hw * 0.1, by - vh * 0.064);
      g.stroke();

      g.strokeStyle = `rgba(193,222,244,${0.13 + clamp(tone, 0, 1) * 0.2})`;
      g.lineWidth = Math.max(0.7, h * 0.0055);
      g.beginPath();
      g.moveTo(x + hw * 0.32, by - vh * 0.035);
      g.quadraticCurveTo(x + hw * 0.67, by - vh * 0.025, x + hw * 0.94, by - Math.max(0.5, h * 0.003));
      g.stroke();
      g.restore();

      if (k < 4 && h > 90) {
        // A few quiet needle flecks break up the matte silhouette.
        g.fillStyle = "rgba(127,177,207,.09)";
        for (let i = 0; i < 3; i++) {
          const fx = x + (rnd() * 2 - 1) * hw * 0.62;
          const fy = ay + vh * (0.48 + rnd() * 0.36);
          g.fillRect(fx, fy, 1 + rnd(), 1 + rnd());
        }
      }
    }
  }

  const PINE_SPECS = [
    // Distant treeline
    { x: 0.033, by: -0.012, h: 0.07, tone: -0.9 },
    { x: 0.09, by: -0.006, h: 0.06, tone: -0.8 },
    { x: 0.158, by: -0.015, h: 0.072, tone: -0.9 },
    { x: 0.255, by: -0.01, h: 0.058, tone: -0.9 },
    { x: 0.715, by: -0.008, h: 0.058, tone: -0.9 },
    { x: 0.775, by: -0.014, h: 0.068, tone: -0.9 },
    { x: 0.92, by: -0.015, h: 0.072, tone: -0.9 },
    { x: 0.976, by: -0.005, h: 0.062, tone: -0.8 },
    // Left grove
    { x: 0.08, by: 0.015, h: 0.145, tone: -0.3 },
    { x: 0.205, by: 0.02, h: 0.15, tone: -0.2 },
    { x: 0.052, by: 0.08, h: 0.205, tone: 0.15 },
    { x: 0.148, by: 0.063, h: 0.235, tone: 0.45 },
    { x: 0.228, by: 0.078, h: 0.2, tone: 0.3 },
    { x: 0.035, by: 0.17, h: 0.22, tone: 0.1 },
    { x: 0.1, by: 0.178, h: 0.24, tone: 0.45 },
    { x: 0.195, by: 0.2, h: 0.21, tone: 0.3 },
    // Right grove
    { x: 0.955, by: 0.06, h: 0.18, tone: -0.25 },
    { x: 0.885, by: 0.072, h: 0.2, tone: -0.15 },
    { x: 0.815, by: 0.045, h: 0.16, tone: -0.35 },
    { x: 0.745, by: 0.035, h: 0.13, tone: -0.45 },
    { x: 0.962, by: 0.185, h: 0.26, tone: 0.3 },
    { x: 0.875, by: 0.155, h: 0.25, tone: 0.1 },
    { x: 0.805, by: 0.13, h: 0.18, tone: -0.1 },
    { x: 0.992, by: 0.105, h: 0.2, tone: -0.2 },
  ];

  function buildBackground(L, pad) {
    const surf = createSurface(L.W + pad * 2, L.H + pad * 2, S.dpr);
    const g = surf.ctx;
    const { W, H, horizon, cx, top, base, R, treeH, moonX, moonY, moonR } = L;
    g.translate(pad, pad);
    g.lineCap = "round";
    g.lineJoin = "round";

    const rnd = mulberry32(20261225);

    // Deep winter sky
    const sky = g.createLinearGradient(0, -pad, 0, H);
    sky.addColorStop(0, "#010308");
    sky.addColorStop(0.2, "#030813");
    sky.addColorStop(0.46, "#071326");
    sky.addColorStop(0.64, "#0a1d33");
    sky.addColorStop(0.75, "#0b2036");
    sky.addColorStop(0.86, "#061426");
    sky.addColorStop(1, "#020812");
    g.fillStyle = sky;
    g.fillRect(-pad, -pad, W + pad * 2, H + pad * 2);

    // Luminous atmosphere
    g.save();
    g.globalCompositeOperation = "lighter";
    paint(g, SPR.blue, W * 0.8, horizon - H * 0.1, W * 0.62, H * 0.38, 0.13);
    paint(g, SPR.blue, W * 0.08, horizon - H * 0.04, W * 0.42, H * 0.3, 0.08);
    paint(g, SPR.teal, W * 0.42, horizon + H * 0.05, W * 0.7, H * 0.29, 0.09);
    paint(g, SPR.violet, W * 0.9, horizon + H * 0.08, W * 0.38, H * 0.25, 0.08);
    paint(g, SPR.warm, cx, top + treeH * 0.43, R * 3.1, R * 3.0, 0.22);
    paint(g, SPR.gold, cx, top + treeH * 0.74, R * 2.4, R * 2.1, 0.11);
    g.restore();

    // A faint river of stars
    g.save();
    g.globalCompositeOperation = "lighter";
    for (let i = 0; i < 24; i++) {
      const u = rnd();
      const x = lerp(W * 0.02, W * 0.97, u);
      const y = lerp(H * 0.025, horizon * 0.9, u) + (rnd() - 0.5) * H * 0.16;
      const s = H * (0.12 + rnd() * 0.19);
      paint(g, rnd() < 0.55 ? SPR.blue : SPR.violet, x, y, s, s * (0.5 + rnd() * 0.4), 0.028 + rnd() * 0.026);
    }
    g.restore();

    // Static stars
    const starColors = ["#dbeaff", "#f6f4eb", "#ffe6b3", "#b9d6ff", "#ffffff"];
    for (let i = 0; i < 390; i++) {
      const x = rnd() * (W + pad * 2) - pad;
      const y = Math.pow(rnd(), 1.32) * (horizon * 0.96) - 14;
      const dm = Math.hypot(x - moonX, y - moonY);
      if (dm < moonR * 2.7 && rnd() < 0.75) continue;
      const bright = rnd();
      const isBig = bright > 0.935;
      const radius = isBig ? 1.3 + rnd() * 1.15 : 0.4 + Math.pow(rnd(), 2.7) * 0.95;
      const fade = 1 - clamp(y / (horizon * 1.8), 0, 0.7);
      const alpha = (isBig ? 0.82 : 0.24 + rnd() * 0.56) * fade;
      const color = starColors[(rnd() * starColors.length) | 0];
      g.fillStyle = rgba(color, clamp(alpha, 0, 0.95));
      g.beginPath();
      g.arc(x, y, radius, 0, TAU);
      g.fill();
      if (isBig) {
        g.save();
        g.globalCompositeOperation = "lighter";
        paint(g, rnd() < 0.5 ? SPR.white : SPR.blue, x, y, radius * 11, radius * 11, alpha * 0.52);
        g.strokeStyle = `rgba(222,237,255,${alpha * 0.48})`;
        g.lineWidth = 0.7;
        g.beginPath();
        g.moveTo(x - radius * 4.6, y);
        g.lineTo(x + radius * 4.6, y);
        g.moveTo(x, y - radius * 4.6);
        g.lineTo(x, y + radius * 4.6);
        g.stroke();
        g.restore();
      }
    }

    // Moon & its frosty halo
    g.save();
    g.globalCompositeOperation = "lighter";
    paint(g, SPR.white, moonX, moonY, moonR * 8.2, moonR * 8.2, 0.27);
    paint(g, SPR.blue, moonX, moonY, moonR * 4.5, moonR * 4.5, 0.46);
    g.restore();

    const mo = g.createRadialGradient(moonX, moonY, moonR * 0.92, moonX, moonY, moonR * 2.35);
    mo.addColorStop(0, "rgba(232,243,238,.28)");
    mo.addColorStop(0.28, "rgba(178,210,235,.12)");
    mo.addColorStop(1, "rgba(130,170,220,0)");
    g.fillStyle = mo;
    g.beginPath();
    g.arc(moonX, moonY, moonR * 2.35, 0, TAU);
    g.fill();

    g.save();
    g.beginPath();
    g.arc(moonX, moonY, moonR, 0, TAU);
    g.clip();
    const md = g.createRadialGradient(
      moonX - moonR * 0.34, moonY - moonR * 0.38, moonR * 0.08,
      moonX, moonY, moonR * 1.06
    );
    md.addColorStop(0, "#fffef5");
    md.addColorStop(0.52, "#eff1e3");
    md.addColorStop(0.84, "#d5dfdc");
    md.addColorStop(1, "#b8cad5");
    g.fillStyle = md;
    g.fillRect(moonX - moonR, moonY - moonR, moonR * 2, moonR * 2);
    const craters = [
      [-0.24, -0.25, 0.22], [0.26, -0.08, 0.14], [0.4, 0.3, 0.18],
      [-0.12, 0.38, 0.2], [-0.44, 0.16, 0.11], [0.02, -0.55, 0.09],
    ];
    for (const [ux, uy, ur] of craters) {
      const cg = g.createRadialGradient(
        moonX + ux * moonR - ur * moonR * 0.25,
        moonY + uy * moonR - ur * moonR * 0.25,
        0,
        moonX + ux * moonR,
        moonY + uy * moonR,
        ur * moonR
      );
      cg.addColorStop(0, "rgba(126,152,168,.18)");
      cg.addColorStop(0.72, "rgba(142,165,177,.1)");
      cg.addColorStop(1, "rgba(142,165,177,0)");
      g.fillStyle = cg;
      g.beginPath();
      g.arc(moonX + ux * moonR, moonY + uy * moonR, ur * moonR, 0, TAU);
      g.fill();
    }
    g.restore();

    g.strokeStyle = "rgba(255,250,232,.42)";
    g.lineWidth = 1.2;
    g.beginPath();
    g.arc(moonX, moonY, moonR - 0.6, 0, TAU);
    g.stroke();

    // Two feather-light veils drifting across the moon
    g.save();
    g.globalCompositeOperation = "lighter";
    paint(g, SPR.blue, moonX - moonR * 0.8, moonY + moonR * 0.58, moonR * 5.4, moonR * 0.82, 0.1);
    paint(g, SPR.white, moonX + moonR * 0.75, moonY - moonR * 0.46, moonR * 4.0, moonR * 0.55, 0.08);
    g.restore();

    // Layered snow ridges
    const ridgeA = (x) =>
      horizon - H * 0.012 + H * 0.022 * Math.sin((x / W) * 4.8 + 0.6) + H * 0.008 * Math.sin((x / W) * 10.7 + 2.1);
    const ridgeB = (x) =>
      horizon + H * 0.036 + H * 0.022 * Math.sin((x / W) * 3.9 - 1.15) + H * 0.008 * Math.sin((x / W) * 8.4 + 0.5);
    const ridgeC = (x) =>
      horizon + H * 0.078 + H * 0.028 * Math.sin((x / W) * 2.85 - 0.7) + H * 0.008 * Math.sin((x / W) * 7.4 + 2.0);

    const fillRidge = (fn, fill, topLine) => {
      g.beginPath();
      g.moveTo(-pad, H + pad);
      g.lineTo(-pad, fn(-pad));
      for (let x = -pad + 16; x <= W + pad + 16; x += 16) g.lineTo(x, fn(x));
      g.lineTo(W + pad, H + pad);
      g.closePath();
      g.fillStyle = fill;
      g.fill();
      if (topLine) {
        g.beginPath();
        g.moveTo(-pad, fn(-pad));
        for (let x = -pad + 16; x <= W + pad + 16; x += 16) g.lineTo(x, fn(x));
        g.strokeStyle = topLine;
        g.lineWidth = 1.1;
        g.stroke();
      }
    };

    const farFill = g.createLinearGradient(0, horizon - H * 0.04, 0, horizon + H * 0.13);
    farFill.addColorStop(0, "#081a30");
    farFill.addColorStop(1, "#061428");
    fillRidge(ridgeA, farFill, "rgba(130,178,219,.11)");

    const midFill = g.createLinearGradient(0, horizon, 0, horizon + H * 0.17);
    midFill.addColorStop(0, "#06162b");
    midFill.addColorStop(1, "#040f20");
    fillRidge(ridgeB, midFill, "rgba(120,170,212,.08)");

    const groundFill = g.createLinearGradient(0, horizon + H * 0.05, 0, H + pad);
    groundFill.addColorStop(0, "#0b203d");
    groundFill.addColorStop(0.34, "#07162e");
    groundFill.addColorStop(0.68, "#040e21");
    groundFill.addColorStop(1, "#020812");
    fillRidge(ridgeC, groundFill, "rgba(135,182,222,.1)");

    // Pines are anchored to the snowfield, sorted back to front.
    const pines = PINE_SPECS.map((p, i) => ({
      ...p,
      seed: 101 + i,
      bx: p.x * W,
      baseY: ridgeC(p.x * W) + Math.max(0.008, p.by + 0.022) * H,
    }));
    pines.sort((a, b) => a.baseY - b.baseY);
    for (const p of pines) drawPine(g, p.bx, p.baseY, p.h * H, p.tone, p.seed);

    // Colour pooling in the snow
    g.save();
    g.globalCompositeOperation = "lighter";
    paint(g, SPR.teal, W * 0.055, horizon + H * 0.155, W * 0.42, H * 0.16, 0.29);
    paint(g, SPR.blue, W * 0.23, horizon + H * 0.24, W * 0.32, H * 0.1, 0.18);
    paint(g, SPR.violet, W * 0.9, horizon + H * 0.23, W * 0.42, H * 0.15, 0.24);
    paint(g, SPR.teal, W * 0.88, horizon + H * 0.13, W * 0.28, H * 0.11, 0.17);
    paint(g, SPR.warm, cx, base + H * 0.02, R * 3.8, R * 1.45, 0.33);
    paint(g, SPR.gold, cx, base - H * 0.015, R * 2.6, R * 1.15, 0.28);
    paint(g, SPR.blue, W * 0.1, H * 0.94, W * 0.35, H * 0.09, 0.13);
    paint(g, SPR.blue, W * 0.9, H * 0.95, W * 0.35, H * 0.09, 0.15);
    g.restore();

    // Snow glints scattered across the field
    for (let i = 0; i < 120; i++) {
      const x = rnd() * W;
      const y = horizon + H * 0.09 + Math.pow(rnd(), 0.75) * H * 0.42;
      const a = 0.08 + rnd() * 0.26;
      const r = 0.5 + rnd() * 1.1;
      g.fillStyle = `rgba(205,231,255,${a})`;
      g.beginPath();
      g.arc(x, y, r, 0, TAU);
      g.fill();
    }

    return surf;
  }

  /* ── Tree geometry ───────────────────────────────────────── */

  function paintCard(g, s) {
    const h = s / 2;

    g.save();
    g.shadowColor = "rgba(1,7,18,.62)";
    g.shadowBlur = s * 0.16;
    g.shadowOffsetY = s * 0.07;
    rr(g, -h, -h, s, s, s * 0.045);
    g.fillStyle = "#b68b4b";
    g.fill();
    g.restore();

    const fg = g.createLinearGradient(-h, -h, h, h);
    fg.addColorStop(0, "#fff2c4");
    fg.addColorStop(0.22, "#e5c07b");
    fg.addColorStop(0.5, "#c6984d");
    fg.addColorStop(0.78, "#edcf8c");
    fg.addColorStop(1, "#b78642");
    rr(g, -h, -h, s, s, s * 0.045);
    g.fillStyle = fg;
    g.fill();

    g.strokeStyle = "rgba(255,252,228,.66)";
    g.lineWidth = s * 0.017;
    rr(g, -h + s * 0.055, -h + s * 0.055, s - s * 0.11, s - s * 0.11, s * 0.025);
    g.stroke();
    g.strokeStyle = "rgba(78,50,20,.4)";
    g.lineWidth = s * 0.012;
    rr(g, -h + s * 0.09, -h + s * 0.09, s - s * 0.18, s - s * 0.18, s * 0.016);
    g.stroke();

    const inset = s * 0.118;
    const rw = s - inset * 2;
    g.save();
    rr(g, -h + inset, -h + inset, rw, rw, s * 0.014);
    g.clip();
    const pg = g.createLinearGradient(-h, -h, h, h);
    pg.addColorStop(0, "#8ad0b6");
    pg.addColorStop(0.36, "#479d8b");
    pg.addColorStop(0.72, "#1b7070");
    pg.addColorStop(1, "#0e4c55");
    g.fillStyle = pg;
    g.fillRect(-h, -h, s, s);

    const rg = g.createRadialGradient(-h * 0.42, -h * 0.38, 0, -h * 0.42, -h * 0.38, s * 0.9);
    rg.addColorStop(0, "rgba(214,247,227,.52)");
    rg.addColorStop(0.45, "rgba(146,218,194,.14)");
    rg.addColorStop(1, "rgba(6,55,60,0)");
    g.fillStyle = rg;
    g.fillRect(-h, -h, s, s);

    g.save();
    g.rotate(-0.45);
    g.fillStyle = "rgba(255,255,255,.065)";
    g.fillRect(-s * 0.15, -s, s * 0.22, s * 2);
    g.fillStyle = "rgba(255,255,255,.04)";
    g.fillRect(s * 0.1, -s, s * 0.08, s * 2);
    g.restore();

    g.strokeStyle = "rgba(230,255,241,.055)";
    g.lineWidth = Math.max(0.7, s * 0.009);
    for (let i = -4; i <= 4; i++) {
      g.beginPath();
      g.moveTo(-h, i * s * 0.09);
      g.lineTo(h, i * s * 0.09 + s * 0.08);
      g.stroke();
    }

    g.strokeStyle = "rgba(4,42,47,.55)";
    g.lineWidth = s * 0.055;
    rr(g, -h + inset, -h + inset, rw, rw, s * 0.014);
    g.stroke();
    g.strokeStyle = "rgba(255,255,255,.16)";
    g.lineWidth = s * 0.014;
    rr(g, -h + inset + s * 0.022, -h + inset + s * 0.022, rw - s * 0.044, rw - s * 0.044, s * 0.01);
    g.stroke();
    g.restore();

    g.save();
    g.font = `italic 700 ${s * 0.6}px "Palatino Linotype","Book Antiqua",Palatino,Georgia,serif`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.shadowColor = "rgba(4,36,40,.82)";
    g.shadowBlur = s * 0.065;
    g.shadowOffsetY = s * 0.032;
    const tg = g.createLinearGradient(0, -s * 0.26, 0, s * 0.3);
    tg.addColorStop(0, "#fff5c2");
    tg.addColorStop(0.35, "#efcb70");
    tg.addColorStop(0.68, "#c8943e");
    tg.addColorStop(1, "#f2d38b");
    g.fillStyle = tg;
    g.fillText("2", s * 0.005, s * 0.04);
    g.shadowColor = "transparent";
    g.lineWidth = s * 0.008;
    g.strokeStyle = "rgba(255,249,216,.38)";
    g.strokeText("2", s * 0.005, s * 0.04);
    g.restore();

    g.strokeStyle = "rgba(255,245,211,.35)";
    g.lineWidth = s * 0.012;
    rr(g, -h + s * 0.018, -h + s * 0.018, s - s * 0.036, s - s * 0.036, s * 0.034);
    g.stroke();

    // Tiny glints at opposite corners
    g.save();
    g.translate(-h + s * 0.16, -h + s * 0.16);
    g.fillStyle = "rgba(255,250,222,.72)";
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      const px = Math.cos(a) * s * 0.036;
      const py = Math.sin(a) * s * 0.036;
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(px * 0.28 + Math.cos(a + 1.57) * s * 0.009, py * 0.28 + Math.sin(a + 1.57) * s * 0.009);
      g.lineTo(px, py);
      g.lineTo(px * 0.28 - Math.cos(a + 1.57) * s * 0.009, py * 0.28 - Math.sin(a + 1.57) * s * 0.009);
      g.closePath();
      g.fill();
    }
    g.restore();
  }

  function buildCardSprite(s) {
    const pad = s * 0.34;
    const cssSize = s + pad * 2;
    const scale = clamp(Math.max(S.dpr * 1.3, 1.5), 1.5, 2.5);
    const c = document.createElement("canvas");
    c.width = Math.ceil(cssSize * scale);
    c.height = Math.ceil(cssSize * scale);
    const g = c.getContext("2d");
    g.setTransform(scale, 0, 0, scale, c.width / 2, c.height / 2);
    g.imageSmoothingEnabled = true;
    g.imageSmoothingQuality = "high";
    paintCard(g, s);
    return { canvas: c, cssSize };
  }

  function buildTwinkleStars(L) {
    const rnd = mulberry32(8493);
    const arr = [];
    const scale = clamp(L.H / 900, 0.72, 1.18);
    for (let i = 0; i < 46; i++) {
      const x = rnd() * L.W;
      const y = L.H * (0.025 + rnd() * 0.55);
      if (y > L.horizon - 18) continue;
      if (Math.hypot(x - L.moonX, y - L.moonY) < L.moonR * 3.2) continue;
      const big = i < 9;
      arr.push({
        x, y,
        d: (big ? 17 + rnd() * 15 : 7 + rnd() * 9) * scale,
        alpha: (big ? 0.56 : 0.28) + rnd() * 0.34,
        phase: rnd() * TAU,
        speed: 0.55 + rnd() * 1.6,
        sprite: big ? SPR.spark : rnd() < 0.5 ? SPR.white : SPR.spark,
      });
    }
    return arr;
  }

  function initSnow(L) {
    const rnd = mulberry32(2671);
    S.snow = [];
    const n = Math.round(clamp((L.W * L.H) / 5200, 72, 190) * (S.reduced ? 0.6 : 1));
    const hFactor = clamp(L.H / 900, 0.75, 1.3);
    for (let i = 0; i < n; i++) {
      const front = rnd() < 0.28;
      const z = front ? 0.58 + Math.pow(rnd(), 0.8) * 0.42 : Math.pow(rnd(), 1.5) * 0.56;
      let d = front ? (5 + z * 21) * hFactor : (1.7 + z * 5.8) * hFactor;
      if (front && rnd() < 0.18) d *= 1.5;
      S.snow.push({
        x: rnd() * (L.W + 140) - 70,
        y: rnd() * (L.H + 80) - 40,
        vx: front ? -10 - z * 18 : -4 - z * 9,
        vy: front ? 26 + z * 33 : 10 + z * 20,
        d,
        alpha: front ? 0.3 + rnd() * 0.32 : 0.2 + rnd() * 0.3,
        front,
        phase: rnd() * TAU,
        sway: (front ? 9 : 3) + z * (front ? 13 : 7),
        swaySpeed: 0.35 + rnd() * 0.65,
      });
    }
  }

  function initMotes(L) {
    const rnd = mulberry32(9312);
    const n = Math.round(28 * clamp(L.R / 224, 0.65, 1.2));
    S.motes = [];
    for (let i = 0; i < n; i++) {
      const t = 0.15 + rnd() * 0.8;
      const theta = rnd() * TAU;
      const rad = (0.15 + rnd() * 0.8) * (L.R * t) + rnd() * L.R * 0.09;
      S.motes.push({
        x: L.cx + Math.cos(theta) * rad,
        y: L.top + t * L.treeH,
        vy: 7 + rnd() * 16,
        d: (5 + Math.pow(rnd(), 1.5) * 9) * clamp(L.treeH / 670, 0.8, 1.2),
        alpha: 0.45 + rnd() * 0.4,
        phase: rnd() * TAU,
        speed: 0.6 + rnd() * 1.2,
      });
    }
  }

  function initFireflies(L) {
    const rnd = mulberry32(8244);
    S.fireflies = [];
    const n = 10;
    for (let i = 0; i < n; i++) {
      const side = i % 2 === 0 ? 1 : -1;
      S.fireflies.push({
        x: L.cx + side * L.R * (1.04 + rnd() * 0.68),
        y: L.base - L.R * 0.1 + (rnd() - 0.15) * L.R * 0.92,
        rx: 16 + rnd() * 34,
        ry: 8 + rnd() * 22,
        speed: 0.12 + rnd() * 0.22,
        phase: rnd() * TAU,
        d: (9 + rnd() * 9) * clamp(L.H / 900, 0.8, 1.15),
        alpha: 0.35 + rnd() * 0.35,
        sprite: rnd() < 0.55 ? SPR.teal : rnd() < 0.5 ? SPR.gold : SPR.blue,
      });
    }
  }

  function initMists(L) {
    const { W, H, cx, horizon, base, R } = L;
    S.mists = [
      { x: W * 0.055, y: horizon + H * 0.145, w: W * 0.35, h: H * 0.085, color: "teal", alpha: 0.26, phase: 0.2, speed: 0.12, front: false },
      { x: W * 0.29, y: horizon + H * 0.21, w: W * 0.24, h: H * 0.06, color: "blue", alpha: 0.18, phase: 2, speed: 0.1, front: false },
      { x: W * 0.92, y: horizon + H * 0.185, w: W * 0.34, h: H * 0.085, color: "teal", alpha: 0.25, phase: 4, speed: 0.11, front: false },
      { x: W * 0.86, y: horizon + H * 0.265, w: W * 0.27, h: H * 0.06, color: "violet", alpha: 0.21, phase: 5.1, speed: 0.085, front: false },
      { x: cx - R * 1.12, y: base + H * 0.004, w: R * 1.25, h: R * 0.42, color: "gold", alpha: 0.25, phase: 1.2, speed: 0.1, front: false },
      { x: cx + R * 1.15, y: base + H * 0.012, w: R * 1.25, h: R * 0.4, color: "violet", alpha: 0.19, phase: 3.3, speed: 0.085, front: false },
      { x: cx - R * 0.2, y: base + H * 0.085, w: R * 2.6, h: R * 0.34, color: "gold", alpha: 0.16, phase: 2.8, speed: 0.07, front: false },
      { x: W * 0.52, y: horizon + H * 0.07, w: W * 0.54, h: H * 0.07, color: "blue", alpha: 0.17, phase: 1.7, speed: 0.06, front: true },
      { x: W * 0.075, y: base + H * 0.055, w: R * 1.3, h: R * 0.24, color: "teal", alpha: 0.14, phase: 0.5, speed: 0.09, front: true },
      { x: W * 0.93, y: base + H * 0.075, w: R * 1.35, h: R * 0.26, color: "violet", alpha: 0.15, phase: 3.6, speed: 0.085, front: true },
    ];
  }

  function initStarDust(L) {
    const rnd = mulberry32(7342);
    S.starDust = [];
    const scale = clamp(L.treeH / 670, 0.8, 1.2);
    for (let i = 0; i < 8; i++) {
      const ang = rnd() * TAU;
      const dist = L.R * (0.28 + rnd() * 0.54);
      S.starDust.push({
        dx: Math.cos(ang) * dist,
        dy: Math.sin(ang) * dist * 0.8,
        d: (7 + rnd() * 11) * scale,
        alpha: 0.5 + rnd() * 0.35,
        phase: rnd() * TAU,
        speed: 1.2 + rnd() * 2.1,
      });
    }
  }

  /* ── Per-frame ambient motion ────────────────────────────── */

  function updateAmbient(mt) {
    const L = S.layout;
    if (!L) return;
    for (const p of S.snow) {
      p.y += p.vy * mt;
      p.x += p.vx * mt;
      if (p.y > L.H + 70) {
        p.y = -55 - Math.random() * 25;
        p.x = Math.random() * (L.W + 140) - 70;
      }
      if (p.x < -82) p.x += L.W + 164;
      else if (p.x > L.W + 82) p.x -= L.W + 164;
    }
    for (const m of S.motes) {
      m.y -= m.vy * mt;
      if (m.y < L.top - 6) {
        m.y = L.base + L.R * 0.12;
        const a = Math.random() * TAU;
        const r = Math.random() * L.R * 0.85;
        m.x = L.cx + Math.cos(a) * r;
      }
    }
  }

  /* ── Drawing passes ──────────────────────────────────────── */

  function drawTwinkleStars() {
    const t = S.time;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (const st of S.twinkleStars) {
      const w = 0.5 + 0.5 * Math.sin(t * st.speed + st.phase);
      if (w < 0.18) continue;
      const a = st.alpha * (0.22 + 0.78 * w);
      ctx.globalAlpha = clamp(a, 0, 1);
      const d = st.d * (0.86 + w * 0.28);
      ctx.drawImage(st.sprite, st.x - d * 0.5, st.y - d * 0.5, d, d);
    }
    ctx.restore();
  }

  function drawMist(front) {
    const t = S.time;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (const m of S.mists) {
      if (m.front !== front) continue;
      const x = m.x + Math.sin(t * m.speed + m.phase) * S.layout.W * 0.028;
      const y = m.y + Math.sin(t * m.speed * 0.7 + m.phase * 1.2) * S.layout.H * 0.005;
      const w = m.w * (0.97 + 0.03 * Math.sin(t * m.speed * 0.8 + m.phase));
      const a = m.alpha * (0.82 + 0.18 * Math.sin(t * m.speed * 1.3 + m.phase + 0.7));
      paint(ctx, SPR[m.color], x, y, w, m.h, a);
    }
    ctx.restore();
  }

  function drawSnow(front) {
    const t = S.time;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (const p of S.snow) {
      if (p.front !== front) continue;
      const x = p.x + Math.sin(t * p.swaySpeed + p.phase) * p.sway;
      ctx.globalAlpha = p.alpha;
      ctx.drawImage(SPR.white, x - p.d * 0.5, p.y - p.d * 0.5, p.d, p.d);
    }
    ctx.restore();
  }

  function drawMotes() {
    const t = S.time;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (const m of S.motes) {
      const wave = 0.5 + 0.5 * Math.sin(t * m.speed * 1.25 + m.phase);
      const a = m.alpha * (0.28 + 0.72 * Math.pow(wave, 2));
      if (a < 0.025) continue;
      ctx.globalAlpha = clamp(a, 0, 1);
      ctx.drawImage(SPR.gold, m.x - m.d * 0.5, m.y - m.d * 0.5, m.d, m.d);
    }
    ctx.restore();
  }

  function drawFireflies() {
    const t = S.time;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (const f of S.fireflies) {
      const x = f.x + Math.cos(t * f.speed + f.phase) * f.rx;
      const y = f.y + Math.sin(t * f.speed * 0.8 + f.phase * 1.6) * f.ry;
      const wave = 0.5 + 0.5 * Math.sin(t * f.speed * 3 + f.phase * 2.7);
      const a = f.alpha * (0.12 + 0.88 * Math.pow(wave, 2));
      if (a < 0.02) continue;
      ctx.globalAlpha = clamp(a, 0, 1);
      ctx.drawImage(f.sprite, x - f.d * 0.5, y - f.d * 0.5, f.d, f.d);
    }
    ctx.restore();
  }

  /* ── Wishes, bursts and pointer dust ─────────────────────── */

  function spawnBurst(x, y, opts = {}) {
    const count = opts.count ?? 30;
    const power = opts.power ?? 1;
    const colors = opts.colors ?? ["warm", "white", "gold", "mint"];
    const n = S.reduced ? Math.max(6, Math.round(count * 0.35)) : count;
    const pSpeed = S.reduced ? power * 0.55 : power;
    for (let i = 0; i < n; i++) {
      const ang = Math.random() * TAU;
      const sp = (32 + Math.random() * 175) * pSpeed;
      const life = 0.65 + Math.random() * 1.15;
      const star = Math.random() < 0.42;
      const size = 0.85 + Math.random() * 0.9;
      S.bursts.push({
        x, y,
        vx: Math.cos(ang) * sp,
        vy: Math.sin(ang) * sp - 8,
        life, maxLife: life,
        size0: (star ? 8 : 6) * size,
        size1: (star ? 12 : 19) * size,
        sprite: SPR[colors[(Math.random() * colors.length) | 0]],
        kind: star ? "spark" : "orb",
        rot: Math.random() * TAU,
        spin: (Math.random() - 0.5) * 3.2,
        grav: 20 + Math.random() * 26,
        drag: 1.4,
      });
    }
    if (opts.ring !== false && !S.reduced) {
      S.rings.push({
        x, y, life: 0.65, maxLife: 0.65,
        r0: 12, r1: 92, alpha: 0.42,
        color: "255,233,184", width: 1.4,
      });
    }
    if (S.bursts.length > 420) S.bursts.splice(0, S.bursts.length - 420);
  }

  function addPointerDust(x, y) {
    if (S.reduced || S.bursts.length > 300) return;
    const life = 0.55 + Math.random() * 0.35;
    S.bursts.push({
      x: x + (Math.random() - 0.5) * 7,
      y: y + (Math.random() - 0.5) * 7,
      vx: (Math.random() - 0.5) * 16,
      vy: -2 - Math.random() * 11,
      life, maxLife: life,
      size0: 4 + Math.random() * 4,
      size1: 2.2,
      sprite: Math.random() < 0.55 ? SPR.gold : SPR.warm,
      kind: "orb",
      rot: 0, spin: 0, grav: -5, drag: 1.2,
    });
  }

  function launchWish(x, y) {
    const L = S.layout;
    if (!L) return;
    spawnBurst(x, y, {
      count: S.reduced ? 9 : 28,
      power: 1,
      colors: ["warm", "white", "gold", "mint"],
      ring: true,
    });
    S.wishes.push({
      sx: x, sy: y, t: 0,
      dur: S.reduced ? 1.05 : 1.45,
      phase: Math.random() * TAU,
      trailTick: 0,
    });
    if (S.wishes.length > 6) S.wishes.shift();
    statusEl.textContent = "心愿正在飞向树梢。";
  }

  function spawnStarBurst(tx, ty) {
    const L = S.layout;
    S.starFlash = Math.min(1.3, S.starFlash + 1);
    spawnBurst(tx, ty, {
      count: 26, power: 0.85,
      colors: ["warm", "gold", "white"],
      ring: false,
    });
    if (!S.reduced) {
      S.rings.push({
        x: tx, y: ty, life: 0.95, maxLife: 0.95,
        r0: L.R * 0.3, r1: L.R * 1.34,
        alpha: 0.44, color: "255,231,176", width: 1.3,
      });
    }
  }

  function wishPoint(w, tx, ty) {
    const e = w.t < 0.5 ? 2 * w.t * w.t : 1 - Math.pow(-2 * w.t + 2, 2) / 2;
    const qx = w.sx + (tx - w.sx) * 0.18;
    const qy = Math.min(w.sy, ty) - S.layout.H * 0.16;
    const mt = 1 - e;
    const arc = Math.sin(e * Math.PI);
    return {
      x: mt * mt * w.sx + 2 * mt * e * qx + e * e * tx + Math.sin(e * Math.PI * 2 + w.phase) * 14 * arc,
      y: mt * mt * w.sy + 2 * mt * e * qy + e * e * ty,
    };
  }

  function updateEffects(dt) {
    for (const b of S.bursts) {
      b.life -= dt;
      if (b.life <= 0) continue;
      const drag = Math.exp(-b.drag * dt);
      b.vx *= drag;
      b.vy = b.vy * Math.exp(-b.drag * 0.72 * dt) + b.grav * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.rot += b.spin * dt;
    }
    if (S.bursts.length) S.bursts = S.bursts.filter((b) => b.life > 0);

    for (const r of S.rings) r.life -= dt;
    if (S.rings.length) S.rings = S.rings.filter((r) => r.life > 0);

    const L = S.layout;
    const tx = L.starX + S.treeOffset.x;
    const ty = L.starY + S.treeOffset.y;
    let arrived = false;
    for (const w of S.wishes) {
      w.t += dt / w.dur;
      if (w.t >= 1) arrived = true;
    }
    if (arrived) {
      S.wishes = S.wishes.filter((w) => w.t < 1);
      spawnStarBurst(tx, ty);
      statusEl.textContent = "心愿已经抵达星星。";
    }

    S.starFlash *= Math.exp(-dt * 1.8);
    if (S.starFlash < 0.004) S.starFlash = 0;
  }

  function drawRingsAndBursts() {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (const r of S.rings) {
      const q = 1 - r.life / r.maxLife;
      const radius = r.r0 + (r.r1 - r.r0) * (1 - Math.pow(1 - q, 2.4));
      const a = r.alpha * Math.pow(1 - q, 1.6);
      ctx.strokeStyle = `rgba(${r.color},${a})`;
      ctx.lineWidth = r.width * (1 - q * 0.45);
      ctx.beginPath();
      ctx.arc(r.x, r.y, radius, 0, TAU);
      ctx.stroke();
    }
    for (const p of S.bursts) {
      const q = clamp(p.life / p.maxLife, 0, 1);
      const e = 1 - Math.pow(q, 1.6);
      const d = lerp(p.size0, p.size1, e);
      const a = clamp(Math.min(1, (1 - q) * 8) * Math.pow(q, 0.72) * 0.96, 0, 1);
      if (a <= 0.008) continue;
      ctx.globalAlpha = a;
      if (p.kind === "spark") {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.drawImage(p.sprite, -d * 0.5, -d * 0.5, d, d);
        ctx.restore();
      } else {
        ctx.drawImage(p.sprite, p.x - d * 0.5, p.y - d * 0.5, d, d);
      }
    }
    ctx.restore();
  }

  function drawWishes() {
    if (!S.wishes.length) return;
    const L = S.layout;
    const tx = L.starX + S.treeOffset.x;
    const ty = L.starY + S.treeOffset.y;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (const w of S.wishes) {
      const p = wishPoint(w, tx, ty);
      if (w.t > 0.035 && w.t < 0.95) {
        w.trailTick++;
        if (w.trailTick % 2 === 0 && S.bursts.length < 400) {
          const life = 0.55 + Math.random() * 0.35;
          S.bursts.push({
            x: p.x + (Math.random() - 0.5) * 6,
            y: p.y + (Math.random() - 0.5) * 6,
            vx: (Math.random() - 0.5) * 16,
            vy: 10 + Math.random() * 20,
            life, maxLife: life,
            size0: 7 + Math.random() * 5,
            size1: 2.8,
            sprite: Math.random() < 0.5 ? SPR.warm : SPR.gold,
            kind: "orb", rot: 0, spin: 0, grav: -7, drag: 1.5,
          });
        }
      }
      const fl = 0.82 + 0.18 * Math.sin(S.time * 12 + w.phase);
      paint(ctx, SPR.warm, p.x, p.y, 66 * fl, 66 * fl, 0.62);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(S.time * 1.4 + w.phase);
      const d = 25 * fl;
      ctx.drawImage(SPR.spark, -d * 0.5, -d * 0.5, d, d);
      ctx.restore();
    }
    ctx.restore();
  }

  function drawPointerGlow() {
    const p = S.pointer;
    if (!p.fine || !p.inside || S.reduced) return;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    paint(ctx, SPR.warm, p.gx, p.gy, 146, 146, 0.075);
    ctx.globalAlpha = 0.48;
    ctx.drawImage(SPR.spark, p.gx - 11, p.gy - 11, 22, 22);
    ctx.restore();
  }

  /* ── Frame ───────────────────────────────────────────────── */

  function drawOutsideScene(offX, offY, dt, interiorFade = 0) {
    const L = S.layout;
    const W = L.W, H = L.H;
    const k = L.k;
    const fade = clamp(interiorFade, 0, 1);
    const bgX = -S.pointer.x * 10 * k;
    const bgY = -S.pointer.y * 4 * k;
    // Cached night scene (with a small bleed for parallax)
    ctx.drawImage(S.bgLayer.canvas, -S.bgPad + bgX, -S.bgPad + bgY, S.bgLayer.w, S.bgLayer.h);
    if (S.meadow) S.meadow(ctx, S.time, S.reduced);

    // Background atmosphere, twinkling stars and far snow
    ctx.save();
    ctx.translate(bgX, bgY);
    drawTwinkleStars();
    drawMist(false);
    ctx.restore();

    // As the camera pushes through the tree, the blue snowfield settles into
    // the same nocturne that holds the globe. This is drawn behind the boughs
    // so the tree never flickers or clears during the transition.
    if (fade > 0) {
      ctx.save();
      ctx.fillStyle = `rgba(2,8,20,${fade})`;
      ctx.fillRect(-W, -H, W * 3, H * 3);
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = fade;
      paint(ctx, SPR.gold, W / 2, H * .5, W * .36, H * .4, .2);
      paint(ctx, SPR.blue, W / 2, H * .48, W * .45, H * .36, .16);
      ctx.restore();
    }

    // The tree and everything anchored to it
    ctx.save();
    ctx.translate(offX, offY);
      const rotating = (S.isDragging && S.movedSinceDown) || Math.abs(S.yawVelocity) > .006 || performance.now()<(S.gestureMotionUntil||0);
    S.orbitTree.setFramePhotos?.(S.framePhotos);
    if (fade > 0) ctx.globalAlpha = 1 - .42 * fade;
    S.orbitTree(ctx, S.yaw, S.time, dt, rotating);
    const angle = ((Math.round(S.yaw*180/Math.PI)%360)+360)%360;
    if(S.inspectAngle!==angle){azimuth.textContent=String(angle).padStart(3,'0')+'°'; S.inspectAngle=angle;}
    if (fade <= 0) {
      drawMist(true);
      drawFireflies();
      drawMotes();
    }
    ctx.restore();

    // Near snow, energy from wishes, then the faint cursor halo
    ctx.save();
    ctx.translate(S.pointer.x * 13 * k, S.pointer.y * 5 * k);
    ctx.restore();
    if (fade <= 0) {
      drawRingsAndBursts();
      drawWishes();
      drawPointerGlow();
    }

    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
  }

  function worldVignette(alpha = 1) {
    const W = S.layout.W, H = S.layout.H;
    const vg = ctx.createRadialGradient(W/2, H*.5, Math.min(H*.27, W*.3),
      W/2, H*.5, Math.max(W*.62, H*.53));
    vg.addColorStop(0, "rgba(2,7,16,0)");
    vg.addColorStop(.68, `rgba(2,7,16,${.18 * alpha})`);
    vg.addColorStop(1, `rgba(2,7,16,${.84 * alpha})`);
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, W, H);
  }

  function drawWorldBoughs(alpha) {
    if (!(alpha > 0) || !S.crystal || S.crystal.selected() != null) return;
    const W = S.layout.W, H = S.layout.H;
    const R = S.crystal.bounds?.radius || Math.min(W*.455, H*.39);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, W, H);
    ctx.arc(W/2, H*.5, R*.9, 0, TAU, true);
    ctx.clip("evenodd");
    ctx.translate(W/2, H*.5);
    ctx.scale(3.25, 3.25);
    ctx.translate(-W/2, -H*.5);
    ctx.globalAlpha = alpha;
    S.orbitTree(ctx, S.yaw, S.time, 0, false);
    ctx.restore();
  }

  function drawInsideWorld(dt) {
    const L = S.layout, W=L.W, H=L.H;
    const moving = Boolean(S.worldDrag?.moved) || Math.abs(S.yawVelocity) > .006;
    ctx.fillStyle = "#020814";
    ctx.fillRect(0, 0, W, H);
    // The boughs become the walls of the inner world. Glows are authored in
    // the zoomed space so the push-in and the settled globe match seamlessly.
    ctx.save();
    ctx.translate(W/2, H*.5);
    ctx.scale(2.65, 2.65);
    ctx.translate(-W/2, -H*.5);
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    paint(ctx, SPR.gold, W/2, H*.5, W*.36, H*.4, .2);
    paint(ctx, SPR.blue, W/2, H*.48, W*.45, H*.36, .16);
    ctx.restore();
    ctx.globalAlpha = .58;
    S.orbitTree.setFramePhotos?.(S.framePhotos);
    S.orbitTree(ctx, S.yaw, S.time, dt, moving);
    ctx.restore();
    worldVignette(1);
    if (S.crystal) S.crystal.draw(ctx, S.time, dt, S.reduced, S.yaw);
    // Close boughs frame the globe. Snow step is skipped (dt=0) so the same
    // live flakes are never advanced twice.
    drawWorldBoughs(.26);
    const wAngle=((Math.round(S.yaw*180/Math.PI)%360)+360)%360;
    if(S.inspectAngle!==wAngle){azimuth.textContent=String(wAngle).padStart(3,"0")+"°";S.inspectAngle=wAngle;}
  }

  function easeInOutCubic(t) {
    return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }

  // A short radial zoom blur made from the already-rendered frame. It is a
  // single off-screen copy, so the real 3D scene is still drawn only once.
  function drawZoomEcho(cx, cy, W, H, strength) {
    if (S.reduced || strength <= 0) return;
    if (!S.transitionBuf || S.transitionBuf.width !== canvas.width || S.transitionBuf.height !== canvas.height) {
      const c = document.createElement("canvas");
      c.width = canvas.width; c.height = canvas.height;
      S.transitionBuf = c;
    }
    const bctx = S.transitionBuf.getContext("2d");
    bctx.setTransform(1, 0, 0, 1, 0, 0);
    bctx.globalAlpha = 1;
    bctx.globalCompositeOperation = "copy";
    bctx.drawImage(canvas, 0, 0);
    bctx.globalCompositeOperation = "source-over";
    ctx.save();
    ctx.setTransform(S.dpr, 0, 0, S.dpr, 0, 0);
    ctx.globalCompositeOperation = "lighter";
    for (const [scale, a] of [[1.025, .16], [1.062, .085], [1.11, .042]]) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(scale, scale);
      ctx.translate(-cx, -cy);
      ctx.globalAlpha = strength * a;
      ctx.drawImage(S.transitionBuf, 0, 0, S.transitionBuf.width, S.transitionBuf.height, 0, 0, W, H);
      ctx.restore();
    }
    ctx.restore();
  }

  function drawWorldTransition(offX, offY, dt, p) {
    const L = S.layout, W=L.W, H=L.H, cx=W/2, cy=H*.5;
    // The push uses a gentle in-out curve: slow departure, quickest travel as
    // we cross the boughs, then a soft landing exactly at the inner-world zoom.
    const zp = easeInOutCubic(clamp(p / .78, 0, 1));
    const zoom = 1 + 1.65 * Math.pow(zp, 1.18);
    const fade = smoothstep(.5, .78, p);
    ctx.fillStyle = "#020611";
    ctx.fillRect(0, 0, W, H);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(zoom, zoom);
    ctx.translate(-cx, -cy);
    drawOutsideScene(offX * (1 - fade), offY * (1 - fade), dt, fade);
    ctx.restore();

    const echo = S.reduced ? 0 : Math.sin(Math.PI * clamp((p - .045) / .67, 0, 1));
    if (echo > .01) drawZoomEcho(cx, cy, W, H, echo);
    if (fade > 0) worldVignette(fade);

    if (S.crystal) {
      const qa = smoothstep(.16, .6, p);
      const gp = clamp((p - .06) / .72, 0, 1);
      const gs = S.reduced ? 1 : .58 + .42 * (1 - Math.pow(1 - gp, 2.6));
      if (qa > 0) {
        ctx.save();
        ctx.globalAlpha = qa;
        ctx.translate(cx, cy);
        ctx.scale(gs, gs);
        ctx.translate(-cx, -cy);
        S.crystal.draw(ctx, S.time, dt, S.reduced, S.yaw);
        ctx.restore();
        const ring = Math.sin(Math.PI * clamp((p - .1) / .71, 0, 1));
        if (ring > .01) {
          const R = (S.crystal.bounds?.radius || Math.min(W*.455, H*.39)) * gs;
          ctx.save();
          ctx.globalCompositeOperation = "lighter";
          const rg = ctx.createRadialGradient(cx, cy, R*.74, cx, cy, R*1.3);
          rg.addColorStop(0, "rgba(255,232,183,0)");
          rg.addColorStop(.78, `rgba(255,223,154,${.15 * ring})`);
          rg.addColorStop(.9, `rgba(180,235,255,${.08 * ring})`);
          rg.addColorStop(1, "rgba(160,220,255,0)");
          ctx.fillStyle = rg;
          ctx.beginPath();
          ctx.arc(cx, cy, R*1.3, 0, TAU);
          ctx.fill();
          ctx.restore();
        }
      }
    }
    if (fade > 0) drawWorldBoughs(.26 * smoothstep(.54, .78, p));

    if (!S.reduced) {
      const env = Math.sin(Math.PI * clamp((p - .06) / .72, 0, 1));
      if (env > .01) {
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        for (let i = 0; i < 30; i++) {
          const ang = i * 2.39996 + .67 + Math.sin(i * 1.7) * .13;
          const u = (i * .119 + p * 1.15) % 1;
          const rr = Math.max(W, H) * (.07 + .56 * u);
          const a = env * Math.pow(1 - u, 1.7) * .8;
          if (a < .02) continue;
          ctx.globalAlpha = a;
          ctx.fillStyle = i % 4 === 0 ? "#fff1c2" : i % 4 === 1 ? "#ffe0a3" : "#cdeaff";
          const d = (1 + u * 3.4) * (i % 5 === 0 ? 1.7 : 1);
          ctx.beginPath();
          ctx.arc(cx + Math.cos(ang) * rr, cy + Math.sin(ang) * rr * .68, d * .5, 0, TAU);
          ctx.fill();
        }
        ctx.restore();
      }
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
  }

  function render(offX, offY, dt) {
    const W = S.layout.W, H = S.layout.H;
    ctx.setTransform(S.dpr, 0, 0, S.dpr, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
    const p = clamp(S.worldMix, 0, 1);
    if (p <= .002) {
      drawOutsideScene(offX, offY, dt);
      return;
    }
    // From here the push-in has landed exactly on the inner camera, so the
    // final settle is drawn by the same function as the resting world.
    if (p >= .82) {
      drawInsideWorld(dt);
      return;
    }
    drawWorldTransition(offX, offY, dt, p);
  }

  function frame(now) {
    if (!S.visible) {
      S.last = now;
      requestAnimationFrame(frame);
      return;
    }
    if (!S.last) S.last = now;
    const rawDt = (now - S.last) / 1000;
    let dt = rawDt;
    S.last = now;
    if (!(dt > 0)) dt = 1 / 60;
    dt = Math.min(dt, 0.05);
    const L = S.layout;
    if (!L) {
      requestAnimationFrame(frame);
      return;
    }

    const motion = S.reduced ? 0.16 : 1;
    const mt = dt * motion;
    S.time += dt;
    const wt=S.insideWorld?1:0;
    const wdt=Math.min(.3,rawDt>0?rawDt:dt);
    const worldDur=S.reduced?.55:(S.insideWorld?1.35:1.05);
    S.worldMix=clamp(S.worldMix+Math.sign(wt-S.worldMix)*wdt/worldDur,0,1);
    S.orbitTree?.setHideFrames?.(S.worldMix>.74);
    S.orbitTree?.setDecorAlpha?.(1-smoothstep(.6,.78,S.worldMix));
    if(S.insideWorld&&S.worldMix>=.82&&!S.worldUiShown){
      S.worldUiShown=true;
      worldExitEl.classList.add("is-visible");
      if(!worldHintEl.textContent)worldHintEl.textContent="水晶球内部 · 点击漂浮相框查看拍立得 · 左右滑动环视";
      if(statusEl.textContent.startsWith("正在穿过"))statusEl.textContent="已进入树中的水晶球世界。";
    }
    if(!S.insideWorld&&S.worldMix<=.002&&S.crystal?.isInside())S.crystal.exit();

    if (!S.isDragging) {
      S.yaw += S.yawVelocity * dt;
      S.yawVelocity *= Math.exp(-dt * (S.reduced ? 7 : 2.4));
      if (Math.abs(S.yawVelocity) < 0.006) S.yawVelocity = 0;
    }

    const pf = 1 - Math.exp(-dt * (S.reduced ? 7 : 4.5));
    S.pointer.x += (S.pointer.tx - S.pointer.x) * pf;
    S.pointer.y += (S.pointer.ty - S.pointer.y) * pf;

    const px = S.reduced ? 0 : S.pointer.x;
    const py = S.reduced ? 0 : S.pointer.y;
    const offX = px * 8 * L.k;
    const offY = py * 4 * L.k;
    S.treeOffset.x = offX;
    S.treeOffset.y = offY;

    updateAmbient(mt);
    updateEffects(dt);
    render(offX, offY, dt * (S.reduced ? .65 : 1));
    requestAnimationFrame(frame);
  }

  /* ── Setup ───────────────────────────────────────────────── */

  function initScene() {
    const restoredYaw=S.yaw;
    const rect = root.getBoundingClientRect();
    const W = Math.max(1, Math.round(rect.width));
    const H = Math.max(1, Math.round(rect.height));
    S.W = W;
    S.H = H;

    const rawDpr = window.devicePixelRatio || 1;
    let dpr = Math.min(rawDpr, 2);
    const pxBudget = 6_500_000;
    if (W * H * dpr * dpr > pxBudget) dpr = Math.sqrt(pxBudget / (W * H));
    dpr = Math.max(0.75, Math.min(rawDpr, dpr));
    S.dpr = dpr;

    canvas.width = Math.max(1, Math.round(W * dpr));
    canvas.height = Math.max(1, Math.round(H * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";

    const L = computeLayout(W, H);
    S.layout = L;
    S.reduced = reducedQuery.matches;
    S.pointer.tx = 0;
    S.pointer.ty = 0;
    S.pointer.x = 0;
    S.pointer.y = 0;

    S.bgLayer = buildBackground(L, S.bgPad);
    S.meadow = window.makeMeadow ? window.makeMeadow(L, mulberry32(20261223)) : null;
    S.orbitTree = window.makeOrbitTree(L, SPR, buildCardSprite(80).canvas, mulberry32(20261224), S.dpr);
    S.orbitTree.setParcels(window.makeParcels(L,mulberry32(20261222)));
    S.orbitTree.setFramePhotos(S.framePhotos);
    S.crystal=window.makeCrystalWorld?window.makeCrystalWorld(L,()=>S.framePhotos):null;
    if(S.insideWorld||S.worldMix>0)S.crystal?.enter();
    S.orbitTree.setHideFrames?.(S.worldMix>.74);
    S.orbitTree.setDecorAlpha?.(1-smoothstep(.6,.78,S.worldMix));
    if(S.crystal&&!S.insideWorld&&S.worldMix<=.002){
      S.crystal.enter();S.crystal.draw(ctx,0,.016,true,0);S.crystal.exit();
    }
    S.transitionBuf=null;
    S.yaw=restoredYaw;
    // Keep the old snow-plume painter from being mistaken for tree cover;
    // the volumetric tree module owns all branch snow and shedding now.
    S.yawVelocity = 0;
    S.isDragging = false;
    S.dragPointerId = null;
    S.twinkleStars = buildTwinkleStars(L);
    initSnow(L);
    initMotes(L);
    initFireflies(L);
    initMists(L);
    initStarDust(L);

    S.bursts.length = 0;
    S.rings.length = 0;
    S.wishes.length = 0;
    S.starFlash = 0;
    S.treeOffset.x = 0;
    S.treeOffset.y = 0;
    S.last = performance.now();
  }

  let resizeTimer = 0;
  function scheduleInit() {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(initScene, 120);
  }

  function resetPointer() {
    S.pointer.tx = 0;
    S.pointer.ty = 0;
    S.pointer.inside = false;
  }

  function onPointerMove(e) {
    if (e.pointerType === "touch" && !S.isDragging) return;
    const L = S.layout;
    if (!L) return;
    S.pointer.fine = e.pointerType !== "touch";
    S.pointer.inside = true;
    S.pointer.gx = e.clientX;
    S.pointer.gy = e.clientY;
    S.pointer.tx = clamp((e.clientX / L.W) * 2 - 1, -1, 1);
    S.pointer.ty = clamp((e.clientY / L.H) * 2 - 1, -1, 1);
    if (S.isDragging && e.pointerId === S.dragPointerId) {
      const now = performance.now();
      const dx = e.clientX - S.dragLastX;
      const elapsed = Math.max(1, now - S.dragLastTime);
      if (Math.abs(e.clientX - S.dragStartX) + Math.abs(e.clientY - S.dragStartY) > 7) S.movedSinceDown = true;
      if (!S.movedSinceDown) return;
      const delta = dx / Math.max(240, L.R * 1.8) * Math.PI;
      if (!S.shakeTriggered && Math.abs(delta)>0) {
        S.orbitTree.shake(S.yaw, Math.sign(dx) || 1);
        S.shakeTriggered = true;
      }
      S.yaw += delta;
      S.yawVelocity = S.reduced ? 0 : clamp(delta * 1000 / elapsed, -3, 3);
      S.dragLastX = e.clientX;
      S.dragLastTime = now;
      S.inspectAngle = NaN;
    }
  }

  function finishDrag(e, cancelled = false) {
    if (!S.isDragging || (e && e.pointerId !== S.dragPointerId)) return;
    const moved = S.movedSinceDown;
    if (cancelled || performance.now()-S.dragLastTime>80) S.yawVelocity=0;
    S.isDragging = false;
    S.dragPointerId = null;
    canvas.classList.remove("is-dragging");
    if (e && canvas.hasPointerCapture && canvas.hasPointerCapture(e.pointerId)) {
      try { canvas.releasePointerCapture(e.pointerId); } catch (err) { /* noop */ }
    }
    if (!cancelled && !moved && e && S.pickedFrame == null) {
      const now = performance.now();
      if (S.tapTimer && S.tapOrigin && now - S.tapOrigin.time < 340 && Math.hypot(e.clientX - S.tapOrigin.x, e.clientY - S.tapOrigin.y) < 32) {
        clearTimeout(S.tapTimer);
        S.tapTimer = 0;
        S.tapOrigin = null;
        S.yaw = 0;
        S.yawVelocity = 0;
        statusEl.textContent = "圣诞树视角已复位。";
      } else {
        clearTimeout(S.tapTimer);
        S.tapOrigin = { x: e.clientX, y: e.clientY, time: now };
        S.tapTimer = setTimeout(() => {
          if (S.tapOrigin) launchWish(S.tapOrigin.x, S.tapOrigin.y);
          S.tapTimer = 0;
          S.tapOrigin = null;
        }, 285);
      }
    } else if (moved) {
      clearTimeout(S.tapTimer);
      S.tapTimer = 0;
      S.tapOrigin = null;
      statusEl.textContent = "树梢的雪已抖落；树停稳后会重新积雪。";
    }
  }

  function bindEvents() {
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    document.documentElement.addEventListener("mouseleave", resetPointer);
    window.addEventListener("blur", resetPointer);
    window.addEventListener("resize", scheduleInit, { passive: true });
    const worldExit=document.getElementById('worldExit'),photoDismiss=document.getElementById('photoDismiss'),worldHint=document.getElementById('worldHint');
    const enterWorld=()=>{if(S.insideWorld)return;clearTimeout(S.tapTimer);S.tapTimer=0;S.tapOrigin=null;S.insideWorld=true;S.worldUiShown=false;S.yawVelocity=0;S.inspectAngle=NaN;S.worldMix=Math.max(S.worldMix,.001);S.crystal?.enter();root.classList.add('world-mode');photoDismiss.classList.remove('is-visible');worldHint.textContent='';statusEl.textContent='正在穿过圣诞树，进入树中的水晶球世界。';};
    const exitWorld=()=>{if(!S.insideWorld)return;S.crystal?.closePhoto();S.insideWorld=false;S.worldUiShown=false;S.worldDrag=null;S.inspectAngle=NaN;root.classList.remove('world-mode','photo-open');worldExit.classList.remove('is-visible');photoDismiss.classList.remove('is-visible');worldHint.textContent='';statusEl.textContent='已回到圣诞树外。';};
    worldExit.addEventListener('click',exitWorld);photoDismiss.addEventListener('click',()=>{S.crystal?.closePhoto();photoDismiss.classList.remove('is-visible');root.classList.remove('photo-open');});
    canvas.addEventListener('pointerdown',e=>{if(!S.insideWorld)return;S.worldDrag={id:e.pointerId,x:e.clientX,y:e.clientY,sx:e.clientX,sy:e.clientY,moved:false};try{canvas.setPointerCapture(e.pointerId);}catch{}e.stopPropagation();},true);
    canvas.addEventListener('pointermove',e=>{if(!S.insideWorld||!S.worldDrag||S.worldDrag.id!==e.pointerId)return;const dx=e.clientX-S.worldDrag.x;S.worldDrag.x=e.clientX;S.worldDrag.y=e.clientY;if(Math.hypot(e.clientX-S.worldDrag.sx,e.clientY-S.worldDrag.sy)>9)S.worldDrag.moved=true;if(S.worldDrag.moved){S.yaw+=dx*.008;S.inspectAngle=NaN;}e.stopPropagation();},true);
    canvas.addEventListener('pointerup',e=>{if(!S.insideWorld||!S.worldDrag||S.worldDrag.id!==e.pointerId)return;const d=S.worldDrag;S.worldDrag=null;try{canvas.releasePointerCapture(e.pointerId);}catch{}if(!d.moved){const hit=S.crystal?.hit(e.clientX,e.clientY);if(hit!=null){S.crystal.select(hit);photoDismiss.classList.add('is-visible');root.classList.add('photo-open');statusEl.textContent='相框已脱离轨道，飞到眼前。';}else if(S.crystal?.selected()!=null){S.crystal.closePhoto();photoDismiss.classList.remove('is-visible');root.classList.remove('photo-open');statusEl.textContent='相框已回到轨道。';}}e.stopPropagation();},true);
    canvas.addEventListener('pointercancel',e=>{if(S.insideWorld){S.worldDrag=null;}},true);

    const gestureButton=document.getElementById("gestureToggle"),gesturePanel=document.getElementById("gesturePanel"),gestureStatus=document.getElementById("gestureStatus");
    const photoInput = document.getElementById("framePhotoInput");
    let pendingFrame = null;
    if(window.makeGestureControl){
      S.gestureControl=window.makeGestureControl({canvas,status:gestureStatus,onSwipe:(direction,speed,dxFraction,first)=>{
        if(S.isDragging)return;
        if(S.insideWorld){S.yaw+=dxFraction*Math.PI*1.25;S.yawVelocity=0;S.inspectAngle=NaN;return;}
        const gain=S.W*Math.PI/Math.max(240,S.layout.R*1.8);
        if(first){S.orbitTree.shake(S.yaw,Math.sign(dxFraction));statusEl.textContent="双指滑动，枝头的雪抖落了。";}
        S.yaw+=dxFraction*gain;S.yawVelocity=0;S.inspectAngle=NaN;
        S.gestureMotionUntil=performance.now()+200;
      },onTap:(nx,ny)=>{
        if(S.isDragging)return;
        if(S.insideWorld){const hit=S.crystal?.hit(nx*S.W,ny*S.H);if(hit!=null){S.crystal.select(hit);photoDismiss.classList.add('is-visible');root.classList.add('photo-open');}else if(S.crystal?.selected()!=null){S.crystal.closePhoto();photoDismiss.classList.remove('is-visible');root.classList.remove('photo-open');}return;}
        launchWish(nx*S.W,ny*S.H);
      },onStop:()=>{S.gestureMotionUntil=0;gestureButton.setAttribute("aria-pressed","false");gestureButton.textContent="开启手势";gesturePanel.hidden=true;}});
      gestureButton.addEventListener("click",async()=>{
        if(gestureButton.getAttribute('aria-pressed')==='true'){S.gestureControl.stop();return;}
        gesturePanel.hidden=false;gestureButton.setAttribute('aria-pressed','true');gestureButton.textContent='关闭手势';
        const ok=await S.gestureControl.start();if(!ok&&!gesturePanel.hidden){gestureButton.setAttribute('aria-pressed','false');gestureButton.textContent='重试手势';}
      });
      document.addEventListener("visibilitychange",()=>{if(document.hidden&&S.gestureControl?.isRunning())S.gestureControl.stop();});
    }

    canvas.addEventListener("pointerdown", (e) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      if (e.target !== canvas || S.isDragging || !e.isPrimary || S.insideWorld) return;
      S.pickedFrame = null;
      S.isDragging = true;
      S.dragPointerId = e.pointerId;
      S.dragStartX = S.dragLastX = e.clientX;
      S.dragStartY = e.clientY;
      S.dragLastTime = performance.now();
      S.movedSinceDown = false;
      S.shakeTriggered = false;
      S.yawVelocity = 0;
      canvas.classList.add("is-dragging");
      try { canvas.setPointerCapture(e.pointerId); } catch {}
      if (e.pointerType !== "touch") {
        S.pointer.fine = true;
        S.pointer.inside = true;
        S.pointer.gx = e.clientX;
        S.pointer.gy = e.clientY;
      }
    });
    canvas.addEventListener("pointerup", (e) => finishDrag(e, false));
    canvas.addEventListener("pointercancel", (e) => finishDrag(e, true));
    canvas.addEventListener("lostpointercapture", (e) => finishDrag(e,true));

    canvas.addEventListener("keydown", (e) => {
      if(e.key==='Escape'&&S.insideWorld){if(S.crystal?.selected()!=null){S.crystal.closePhoto();photoDismiss.classList.remove('is-visible');root.classList.remove('photo-open');}else exitWorld();return;}
      if (["Home","ArrowLeft","ArrowRight"].includes(e.key)) {
        e.preventDefault(); S.yawVelocity=0;
        S.yaw=e.key==="Home"?0:S.yaw+(e.key==="ArrowRight"?1:-1)*Math.PI/12;
      }
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        const L = S.layout;
        if (L) launchWish(L.W * 0.5, L.H * 0.58);
      }
    });

    resetView.addEventListener("click", () => { S.orbitTree.shake(S.yaw,1);S.yaw=0;S.yawVelocity=0;statusEl.textContent="已回到正面。"; });

    canvas.addEventListener("click", (e) => {
      if (S.insideWorld || e.target !== canvas || S.movedSinceDown) return;
      const hit=S.orbitTree.hitFrame(e.clientX-S.treeOffset.x,e.clientY-S.treeOffset.y);
      if(hit!=null){
        S.pickedFrame=hit;
        clearTimeout(S.tapTimer); S.tapTimer=0; S.tapOrigin=null;
        pendingFrame=hit;photoInput.value="";photoInput.click();
        e.stopPropagation();
        return;
      }
      if(S.orbitTree.hitTree(e.clientX-S.treeOffset.x,e.clientY-S.treeOffset.y)){
        clearTimeout(S.tapTimer); S.tapTimer=0; S.tapOrigin=null;
        enterWorld();
      }
    });
    photoInput.addEventListener("change",async()=>{
      const file=photoInput.files?.[0],slot=pendingFrame;if(!file||slot==null)return;
      if(!file.type.startsWith("image/")){statusEl.textContent="请选择图片文件。";return;}
      if(file.size>12*1024*1024){statusEl.textContent="照片请小于 12 MB。";return;}
      const image=new Image();image.decoding="async";
      image.onload=async()=>{
        const c=document.createElement("canvas"),size=512;c.width=size;c.height=size;const g=c.getContext("2d");
        const side=Math.min(image.naturalWidth,image.naturalHeight),sx=(image.naturalWidth-side)/2,sy=(image.naturalHeight-side)/2;
        g.drawImage(image,sx,sy,side,side,0,0,size,size);URL.revokeObjectURL(image.src);
        const data=c.toDataURL("image/webp",.88);S.framePhotos.set(slot,c);S.orbitTree.invalidate();
        try{await window.photoStore.put(`frame-${slot}`,data);statusEl.textContent=`第 ${slot+1} 个相框已放入照片，并保存在本机。`;}
        catch{statusEl.textContent=`第 ${slot+1} 个相框已放入照片；浏览器未能持久保存。`;}
      };
      image.onerror=()=>{URL.revokeObjectURL(image.src);statusEl.textContent="这张图片无法打开。";};image.src=URL.createObjectURL(file);
    });

    document.addEventListener("visibilitychange", () => {
      S.visible = !document.hidden;
      if (S.visible) S.last = performance.now();
    });

    const onMotionChange = () => {
      S.reduced = reducedQuery.matches;
      initScene();
    };
    if (typeof reducedQuery.addEventListener === "function") {
      reducedQuery.addEventListener("change", onMotionChange);
    } else if (typeof reducedQuery.addListener === "function") {
      reducedQuery.addListener(onMotionChange);
    }
  }

  /* ── Boot ────────────────────────────────────────────────── */

  buildSprites();
  window.photoStore.list().then(async keys=>{
    for(const key of keys){
      if(!/^frame-[0-7]$/.test(key))continue;
      const id=Number(key.slice(6)),src=await window.photoStore.get(key),img=new Image();img.src=src;
      await img.decode();S.framePhotos.set(id,img);
    }
    S.orbitTree?.invalidate();
  }).catch(()=>{});
  initScene();
  bindEvents();
  requestAnimationFrame(frame);
})();
