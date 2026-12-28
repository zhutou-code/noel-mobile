/* The model uses tree-height units: +x right, +y down, +z toward viewer.
 * A 3D particle fir dressed with glass baubles, velvet bows, bells, little
 * wrapped parcels, eight gilded photo frames, a five-point star and LEDs. */
window.makeOrbitTree = function (L, sprites, card, random, dpr) {
  const TAU = Math.PI * 2, PI = Math.PI;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const col = (hex, a = 1) => {
    const n = parseInt(hex.slice(1), 16);
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
  };
  const items = [], anchors = [{ x: 0, y: .001, z: 0, crown: true }];
  function face(v, color, rim, edge) { items.push({ v, color, rim, edge }); }
  const outerR = (t, theta = 0) => {
    const tier = .87 + .17 * ((Math.floor(clamp(t, 0, .96) * 30.01) % 5) / 4);
    return .322 * Math.pow(clamp(t, 0, 1), .97) * tier * (1 + .045 * Math.sin(theta * 3.7 + t * 9));
  };

  /* ── Evergreen brushes: deep green at the base, frosted gold near the tip ── */
  const palettes = {
    deep: ['#0f3b33', '#174c3f', '#216451', '#347d66', '#4c937b', '#71ac90', '#a4ceb0'],
    mid: ['#165243', '#226b55', '#347e65', '#4c967a', '#70b191', '#9bcba4', '#d8dca8'],
    warm: ['#337356', '#4a8c68', '#66a57a', '#89bf8e', '#b4d9a8', '#dedca7', '#ffecb1'],
  };
  const frost = ['#fff2bd', '#ffe29a', '#d9f2e3', '#ffffff'];
  function makeBrush(palette) {
    const tex = document.createElement('canvas'); tex.width = 160; tex.height = 60;
    const g = tex.getContext('2d');
    for (let k = 0; k < 190; k++) {
      const t = Math.sqrt(random()), x = 8 + t * 143, y = 30 + (random() - .5) * 37 * Math.sin(PI * t);
      const side = k % 2 ? 1 : -1;
      g.strokeStyle = random() < .17 ? frost[(random() * frost.length) | 0] : palette[(random() * palette.length) | 0];
      g.lineWidth = .7 + random() * 1.3;
      g.beginPath(); g.moveTo(x, y);
      g.lineTo(x + 4 + 7 * random(), y + side * (2 + 8 * Math.sin(PI * t)) * (.65 + random() * .6));
      g.stroke();
      if (random() < .08) {
        g.fillStyle = 'rgba(255,244,202,.85)';
        g.fillRect(x, y - 1, 1.2 + random() * 1.6, 1.2 + random() * 1.6);
      }
    }
    return tex;
  }
  const brushes = {
    deep: Array.from({ length: 12 }, () => makeBrush(palettes.deep)),
    mid: Array.from({ length: 12 }, () => makeBrush(palettes.mid)),
    warm: Array.from({ length: 12 }, () => makeBrush(palettes.warm)),
  };

  /* ── Bough structure and 3D snow anchors ─────────────────────────────── */
  for (let level = 0; level < 30; level++) {
    const t = (level + 1) / 31, count = Math.floor(9 + 29 * t), tier = .86 + .17 * ((level % 5) / 4);
    for (let j = 0; j < count; j++) {
      const a = TAU * j / count + level * 2.4 + random() * .13;
      const r = .324 * t * tier * (.96 + .08 * random());
      const tx = -Math.sin(a), tz = Math.cos(a);
      const fan = (radius, y, lateral) => [Math.cos(a) * radius + tx * lateral, y, Math.sin(a) * radius + tz * lateral];
      const baseR = r * .15, midR = r * .64, tipR = r * 1.035;
      const baseY = t - .055, midY = t - .018, tipY = t + .033;
      const baseW = r * .055, midW = r * .158, tipW = r * .038;
      face([fan(baseR, baseY, -baseW), fan(midR, midY, -midW), fan(tipR, tipY, -tipW),
            fan(tipR, tipY, tipW), fan(midR, midY, midW), fan(baseR, baseY, baseW)],
            level < 10 ? '#154c3c' : level % 2 ? '#0e3a30' : '#124234');
      face([fan(baseR, baseY - .002, -baseW * .74), fan(midR, midY - .003, -midW * .68), fan(tipR, tipY - .002, 0),
            fan(midR, midY - .003, midW * .68), fan(baseR, baseY - .002, baseW * .74)],
            level < 10 ? '#28664b' : '#1a543f');
      const root = fan(r * .24, t - .05, 0), tip = fan(r * 1.035, t + .003, 0);
      const key = t < .32 ? 'warm' : t < .68 ? 'mid' : 'deep';
      const set = brushes[key];
      items.push({ x: (root[0] + tip[0]) / 2, y: (root[1] + tip[1]) / 2, z: (root[2] + tip[2]) / 2,
        root, tip, brush: set[(random() * set.length) | 0], width: .014 + .047 * t });
      anchors.push({ x: tip[0] * .95, y: tip[1] - .022, z: tip[2] * .95 });
    }
  }

  /* ── Ornament anchors on the outer needles ───────────────────────────── */
  function surface(t, theta, lift = .026) {
    const rr = outerR(t, theta) + lift;
    return [Math.cos(theta) * rr, t, Math.sin(theta) * rr];
  }

  /* Glass baubles: each sits on the cone surface and orbits with the camera. */
  const baublePalettes = [
    { light: '#fff8da', base: '#e4b44a', mid: '#a4721e', dark: '#4b2d0c', accent: '#ffe6a2' },
    { light: '#ffd0c3', base: '#d42d3a', mid: '#851120', dark: '#3b0911', accent: '#ffdc88' },
    { light: '#d8ffe5', base: '#2e9d6c', mid: '#125640', dark: '#05251e', accent: '#f9df93' },
    { light: '#c9f0ff', base: '#2c82b5', mid: '#16466e', dark: '#051c35', accent: '#ffe7a5' },
    { light: '#f2ddff', base: '#9555ab', mid: '#54296f', dark: '#251034', accent: '#ffde9f' },
    { light: '#ffffff', base: '#f1e1c7', mid: '#b9a78a', dark: '#5b4c3c', accent: '#fff0c1' },
    { light: '#fff1c3', base: '#e9a049', mid: '#a35b1c', dark: '#4d2309', accent: '#ffe6a4' },
  ];
  const baubleRows = [[.25, 4, .036], [.335, 4, .040], [.425, 5, .043], [.51, 5, .045],
    [.598, 5, .047], [.68, 5, .046], [.76, 5, .049], [.84, 5, .046], [.91, 4, .043]];
  let bi = 0;
  for (let row = 0; row < baubleRows.length; row++) {
    const [t, n, size] = baubleRows[row];
    for (let j = 0; j < n; j++, bi++) {
      const theta = j * TAU / n + row * .73 + 1.04 + (random() - .5) * .1;
      const xyz = surface(t, theta, .028 + (bi % 3) * .006);
      const pal = baublePalettes[(bi * 3 + row * 2) % baublePalettes.length];
      const s = size * .64 * (j === 0 ? 1.24 : .86 + random() * .26);
      items.push({ kind: 'bauble', x: xyz[0], y: xyz[1], z: xyz[2], theta, size: s,
        pal, pattern: (bi + row) % 4, phase: random() * TAU });
    }
  }

  /* Velvet bows tied at branch tips. */
  const bowDefs = [
    [.30, 2.34, .050], [.43, .88, .056], [.52, 1.52, .060], [.58, 3.92, .047],
    [.69, 2.72, .054], [.76, .26, .045], [.85, 1.08, .052], [.90, 4.95, .045],
  ];
  for (const [t, theta, s] of bowDefs) {
    const xyz = surface(t, theta, .05);
    items.push({ kind: 'bow', x: xyz[0], y: xyz[1], z: xyz[2], theta, size: s * .76, tilt: (random() - .5) * .3 });
  }

  /* Small golden bells with clappers and little red velvet loops. */
  const bellDefs = [[.33, 1.31, .038], [.47, 2.66, .045], [.55, .46, .042],
    [.64, 3.53, .043], [.77, 1.82, .047], [.885, .93, .043]];
  for (const [t, theta, s] of bellDefs) {
    const xyz = surface(t, theta, .045);
    items.push({ kind: 'bell', x: xyz[0], y: xyz[1], z: xyz[2], theta, size: s * .8, tilt: Math.sin(t * 30) * .13 });
  }

  /* Miniature wrapped presents hanging among the branches. */
  const miniGiftDefs = [
    [.40, 2.04, .060, 0], [.49, 1.10, .062, 1], [.58, 2.78, .064, 3],
    [.66, .58, .066, 0], [.73, 4.10, .059, 2], [.82, 1.46, .066, 1], [.865, 3.30, .057, 4],
  ];
  const miniGiftPalettes = [['#b7222f', '#f6d88b'], ['#1c7253', '#f4d68a'], ['#a32737', '#f3d9a0'],
    ['#2f6494', '#f6e6b4'], ['#7b3a70', '#f5d996'], ['#d2a13c', '#a21e2b']];
  for (const [t, theta, s, pal] of miniGiftDefs) {
    const xyz = surface(t, theta, .07);
    items.push({ kind: 'minigift', x: xyz[0], y: xyz[1], z: xyz[2], theta, size: s * .8,
      col: miniGiftPalettes[pal][0], rib: miniGiftPalettes[pal][1] });
  }

  /* Eight gilded photo frames: same IDs as the eight frames inside the globe. */
  const frameDefs = [
    [.245, 1.28, .090], [.31, 2.03, .088], [.39, 2.76, .102], [.455, .67, .096],
    [.535, 1.62, .105], [.61, -.34, .092], [.71, 4.05, .094], [.81, 5.14, .086],
  ];
  for (let id = 0; id < 8; id++) {
    const [t, theta, s] = frameDefs[id], xyz = surface(t, theta, .036);
    items.push({ id, x: xyz[0], y: xyz[1], z: xyz[2], angle: theta, card: true, size: s * .9 });
  }

  const snow = window.makeSnowpack(anchors, random);

  /* ── LED bulbs, sparkle sprites and the crown star ───────────────────── */
  const tape = Array.from({ length: 481 }, (_, i) => {
    const u = i / 480, t = .035 + .927 * u, a = TAU * 4.3 * u + .55, r = .344 * t + .006;
    return [Math.cos(a) * r, t, Math.sin(a) * r];
  });
  // A slow champagne-to-pearl-to-mint iridescence keeps the original colour
  // change while staying in the warm gilded palette of the reference tree.
  const stops = [[255, 248, 225], [255, 224, 155], [255, 194, 142], [255, 238, 197],
    [242, 224, 173], [208, 241, 214], [173, 225, 220], [234, 224, 255], [255, 221, 172]];
  const lut = Array.from({ length: 512 }, (_, i) => {
    const f = i / 512 * stops.length, k = Math.floor(f), u = f - k, e = u * u * (3 - 2 * u);
    return stops[k].map((v, j) => Math.round(v + (stops[(k + 1) % stops.length][j] - v) * e));
  });
  const ledSprites = Array.from({ length: 48 }, (_, idx) => {
    const [r, gg, b] = lut[Math.floor(idx / 48 * 512)];
    const tex = document.createElement('canvas'); tex.width = tex.height = 96;
    const h = tex.getContext('2d');
    const grad = h.createRadialGradient(48, 48, 2, 48, 48, 47);
    grad.addColorStop(0, `rgba(${r},${gg},${b},.55)`); grad.addColorStop(.26, `rgba(${r},${gg},${b},.3)`); grad.addColorStop(1, `rgba(${r},${gg},${b},0)`);
    h.fillStyle = grad; h.fillRect(0, 0, 96, 96);
    const core = h.createRadialGradient(42, 41, 1, 48, 48, 16);
    core.addColorStop(0, '#fffef1'); core.addColorStop(.22, `rgb(${Math.min(255, r + 30)},${Math.min(255, gg + 30)},${Math.min(255, b + 28)})`); core.addColorStop(1, `rgb(${r},${gg},${b})`);
    h.fillStyle = core; h.beginPath(); h.ellipse(48, 48, 13, 11, 0, 0, TAU); h.fill();
    return tex;
  });
  const leds = Array.from({ length: 108 }, (_, i) => {
    const u = (i + .5) / 108, t = .035 + .927 * u, a = TAU * 4.3 * u + .55, r = .344 * t + .006;
    return { p: [Math.cos(a) * r, t, Math.sin(a) * r], u, phase: random() * TAU, pulse: .86 + random() * .14 };
  });

  function makeSparkSprite(hex) {
    const tex = document.createElement('canvas'); tex.width = tex.height = 64;
    const g = tex.getContext('2d'); g.translate(32, 32); g.globalCompositeOperation = 'lighter';
    const halo = g.createRadialGradient(0, 0, 0, 0, 0, 30);
    halo.addColorStop(0, col(hex, .56)); halo.addColorStop(.28, col(hex, .2)); halo.addColorStop(1, col(hex, 0));
    g.fillStyle = halo; g.fillRect(-32, -32, 64, 64);
    const ray = horizontal => {
      const lg = horizontal ? g.createLinearGradient(-23, 0, 23, 0) : g.createLinearGradient(0, -23, 0, 23);
      lg.addColorStop(0, col(hex, 0)); lg.addColorStop(.5, 'rgba(255,252,239,.98)'); lg.addColorStop(1, col(hex, 0));
      g.fillStyle = lg; g.beginPath();
      if (horizontal) { g.moveTo(-23, 0); g.lineTo(0, -2.4); g.lineTo(23, 0); g.lineTo(0, 2.4); }
      else { g.moveTo(0, -23); g.lineTo(2.4, 0); g.lineTo(0, 23); g.lineTo(-2.4, 0); }
      g.closePath(); g.fill();
    };
    ray(true); ray(false);
    g.fillStyle = 'rgba(255,255,244,.96)'; g.beginPath(); g.arc(0, 0, 2.2, 0, TAU); g.fill();
    return tex;
  }
  const sparkCols = ['#fff5dc', '#ffe09b', '#ffcf7e', '#ffedd0', '#a7eed5', '#ffb8b8', '#bbddff', '#a5e2ae'];
  const sparkSprites = sparkCols.map(makeSparkSprite);
  const sparks = [], bigSparks = [], groundSparks = [];
  for (let i = 0; i < 780; i++) {
    const t = Math.sqrt(.0004 + .9996 * random()), theta = random() * TAU;
    const rf = .5 + .57 * Math.pow(random(), .42);
    const r = outerR(t, theta) * rf + (random() < .1 ? .016 : 0);
    const ci = random() < .62 ? (random() * 4) | 0 : 4 + ((random() * 4) | 0);
    sparks.push({ x: Math.cos(theta) * r, y: t + (random() - .5) * .014, z: Math.sin(theta) * r,
      size: .011 + Math.pow(random(), 1.6) * .018, phase: random() * TAU, speed: .7 + random() * 2.3,
      alpha: .55 + random() * .42, sprite: sparkSprites[ci] });
  }
  for (let i = 0; i < 58; i++) {
    const t = .05 + Math.pow(random(), .82) * .91, theta = random() * TAU;
    const r = outerR(t, theta) * (.8 + random() * .25) + .02;
    bigSparks.push({ x: Math.cos(theta) * r, y: t, z: Math.sin(theta) * r,
      size: .030 + random() * .032, phase: random() * TAU, speed: .55 + random() * 1.5,
      alpha: .7 + random() * .3, sprite: sparkSprites[(random() * 4) | 0] });
  }
  for (let i = 0; i < 92; i++) {
    const a = i * 2.39996 + random() * .25, r = .205 + Math.pow(random(), .7) * .19;
    groundSparks.push({ x: Math.cos(a) * r, y: 1.017 + random() * .023 - r * .075, z: Math.sin(a) * r,
      size: .016 + random() * .025, phase: random() * TAU, speed: .6 + random() * 2,
      alpha: .55 + random() * .4, sprite: sparkSprites[(random() * 6) | 0] });
  }

  function makeStarSprite() {
    const c = document.createElement('canvas'); c.width = c.height = 512;
    const g = c.getContext('2d'); g.translate(256, 256); g.globalCompositeOperation = 'lighter';
    const hg = g.createRadialGradient(0, 0, 0, 0, 0, 250);
    hg.addColorStop(0, 'rgba(255,250,226,.9)'); hg.addColorStop(.14, 'rgba(255,231,164,.6)');
    hg.addColorStop(.38, 'rgba(255,196,101,.21)'); hg.addColorStop(.72, 'rgba(255,175,77,.045)'); hg.addColorStop(1, 'rgba(255,165,70,0)');
    g.fillStyle = hg; g.fillRect(-256, -256, 512, 512);
    const ray = (angle, len, wid, alpha) => {
      g.save(); g.rotate(angle);
      const lg = g.createLinearGradient(-len, 0, len, 0);
      lg.addColorStop(0, 'rgba(255,205,123,0)'); lg.addColorStop(.45, `rgba(255,233,179,${alpha})`);
      lg.addColorStop(.5, `rgba(255,249,224,${alpha * 1.35})`); lg.addColorStop(.55, `rgba(255,233,179,${alpha})`); lg.addColorStop(1, 'rgba(255,205,123,0)');
      g.fillStyle = lg; g.beginPath(); g.moveTo(-len, 0); g.lineTo(0, -wid); g.lineTo(len, 0); g.lineTo(0, wid); g.closePath(); g.fill();
      g.restore();
    };
    ray(0, 230, 5.5, .26); ray(PI / 2, 217, 6, .25);
    ray(PI / 4, 196, 3.8, .16); ray(-PI / 4, 196, 3.8, .16);
    ray(PI / 8, 145, 2.5, .1); ray(-PI / 8, 145, 2.5, .1);
    const starPath = (outer, inner) => {
      g.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = -PI / 2 + i * PI / 5, rr = i % 2 ? inner : outer;
        const x = Math.cos(a) * rr, y = Math.sin(a) * rr;
        if (i) g.lineTo(x, y); else g.moveTo(x, y);
      }
      g.closePath();
    };
    starPath(95, 41);
    const sg = g.createRadialGradient(0, -10, 3, 0, 0, 95);
    sg.addColorStop(0, '#fffef5'); sg.addColorStop(.34, '#fff2c1'); sg.addColorStop(.7, '#ffd573'); sg.addColorStop(1, '#f4a93a');
    g.fillStyle = sg; g.shadowColor = 'rgba(255,211,123,.98)'; g.shadowBlur = 34;
    g.lineJoin = 'round'; g.lineWidth = 7; g.strokeStyle = 'rgba(255,226,157,.94)'; g.fill(); g.stroke();
    g.shadowBlur = 0;
    starPath(56, 23); g.fillStyle = 'rgba(255,254,239,.75)'; g.fill();
    g.fillStyle = '#fffef9'; g.beginPath(); g.arc(0, -5, 14, 0, TAU); g.fill();
    return c;
  }
  const starSprite = makeStarSprite();

  /* ── Projection and 2D material painters (used only while baking) ────── */
  const layer = document.createElement('canvas'); layer.width = Math.ceil(L.W * dpr); layer.height = Math.ceil(L.H * dpr);
  const decorLayer = document.createElement('canvas'); decorLayer.width = layer.width; decorLayer.height = layer.height;
  const g = layer.getContext('2d');
  const dg = decorLayer.getContext('2d');
  const frames = [], hits = [];
  let photos = new Map(), hideFrames = false, decorAlpha = 1, parcels = null, last = NaN, c = 1, s = 0;
  function project(x, y, z) {
    const depth = z * c - x * s, k = 1 / (1 - depth * .24);
    return [L.cx + (x * c + z * s) * L.treeH * k,
            L.top + L.treeH * .5 + ((y - .5) * .99 + depth * .12) * L.treeH * k, depth, k];
  }
  const facingOf = theta => Math.sin(theta - Math.atan2(s, c));
  void facingOf;

  function paintBauble(ctx, x, y, r, p, facing, pattern) {
    const vis = clamp(.55 + .45 * facing, .35, 1);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const halo = ctx.createRadialGradient(x, y, 0, x, y, r * 1.9);
    halo.addColorStop(0, col(p.base, .22 * vis)); halo.addColorStop(1, col(p.base, 0));
    ctx.fillStyle = halo; ctx.fillRect(x - r * 2, y - r * 2, r * 4, r * 4);
    ctx.globalCompositeOperation = 'source-over';
    // little antique-gold cap and wire
    ctx.strokeStyle = 'rgba(255,223,166,.72)'; ctx.lineWidth = Math.max(.8, r * .085);
    ctx.beginPath(); ctx.moveTo(x, y - r * 1.62); ctx.lineTo(x, y - r * 1.1); ctx.stroke();
    ctx.fillStyle = '#d9af66'; ctx.fillRect(x - r * .25, y - r * 1.16, r * .5, r * .27);
    ctx.fillStyle = '#ffefc6'; ctx.fillRect(x - r * .17, y - r * 1.11, r * .11, r * .06);
    ctx.fillStyle = '#b68b46'; ctx.fillRect(x - r * .33, y - r * .93, r * .66, r * .12);
    // glass sphere
    const bg = ctx.createRadialGradient(x - r * .38, y - r * .42, r * .03, x + r * .06, y + r * .1, r * 1.12);
    bg.addColorStop(0, p.light); bg.addColorStop(.24, p.base); bg.addColorStop(.64, p.mid); bg.addColorStop(1, p.dark);
    ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
    ctx.save(); ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.clip();
    if (pattern === 1) {
      ctx.strokeStyle = col(p.accent, .72); ctx.lineWidth = r * .15;
      ctx.beginPath(); ctx.ellipse(x, y, r * .96, r * .4, -.2, 0, TAU); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,245,205,.3)'; ctx.lineWidth = r * .05;
      ctx.beginPath(); ctx.ellipse(x, y - r * .06, r * .94, r * .36, -.2, 0, TAU); ctx.stroke();
    } else if (pattern === 2) {
      for (let a = 0; a < 8; a++) {
        const px = x + Math.cos(a * 2.2) * .55 * r, py = y + Math.sin(a * 2.2) * .55 * r;
        ctx.fillStyle = col(p.accent, .75); ctx.beginPath(); ctx.arc(px, py, r * .075, 0, TAU); ctx.fill();
      }
    } else if (pattern === 3) {
      ctx.strokeStyle = col(p.accent, .8); ctx.lineWidth = r * .06;
      for (let k = 0; k < 4; k++) {
        const a = k * PI / 4;
        ctx.beginPath(); ctx.moveTo(x - Math.cos(a) * r * .35, y - Math.sin(a) * r * .35);
        ctx.lineTo(x + Math.cos(a) * r * .35, y + Math.sin(a) * r * .35); ctx.stroke();
      }
    }
    const shade = ctx.createRadialGradient(x - r * .34, y - r * .38, r * .1, x, y, r * 1.05);
    shade.addColorStop(.55, 'rgba(4,12,16,0)'); shade.addColorStop(1, 'rgba(4,12,16,.58)');
    ctx.fillStyle = shade; ctx.fillRect(x - r, y - r, r * 2, r * 2);
    ctx.restore();
    // mirror-like highlight and coloured rim bounce
    ctx.fillStyle = 'rgba(255,252,240,.88)'; ctx.beginPath(); ctx.ellipse(x - r * .36, y - r * .44, r * .22, r * .11, -.58, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,252,240,.52)'; ctx.beginPath(); ctx.ellipse(x - r * .49, y - r * .27, r * .08, r * .045, -.2, 0, TAU); ctx.fill();
    ctx.strokeStyle = col(p.accent, .48); ctx.lineWidth = r * .065; ctx.beginPath(); ctx.arc(x, y, r * .92, .4, 1.35); ctx.stroke();
    ctx.fillStyle = '#fffdf2'; ctx.beginPath(); ctx.arc(x - r * .39, y - r * .44, r * .055, 0, TAU); ctx.fill();
    ctx.restore();
  }

  function paintBow(ctx, s) {
    ctx.save();
    // tails
    ctx.fillStyle = '#7c0e19';
    ctx.beginPath(); ctx.moveTo(-s * .12, 0); ctx.bezierCurveTo(-s * .35, s * .35, -s * .62, s * .65, -s * .55, s * 1.15);
    ctx.bezierCurveTo(-s * .35, s * .91, -s * .02, s * .6, s * .04, s * .18); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(s * .1, 0); ctx.bezierCurveTo(s * .36, s * .36, s * .64, s * .62, s * .61, s * 1.12);
    ctx.bezierCurveTo(s * .36, s * .9, s * .03, s * .58, -s * .03, s * .18); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,126,108,.4)'; ctx.beginPath(); ctx.moveTo(-s * .28, s * .42);
    ctx.quadraticCurveTo(-s * .45, s * .68, -s * .48, s * .94); ctx.quadraticCurveTo(-s * .33, s * .75, -s * .1, s * .45); ctx.closePath(); ctx.fill();
    // loops
    for (const side of [-1, 1]) {
      const lg = ctx.createLinearGradient(side * s * .05, -s * .45, side * s * .95, s * .2);
      lg.addColorStop(0, '#ed3e4a'); lg.addColorStop(.52, '#bf1928'); lg.addColorStop(1, '#6d0b17');
      ctx.fillStyle = lg; ctx.beginPath();
      ctx.moveTo(side * s * .07, -s * .05);
      ctx.bezierCurveTo(side * s * .32, -s * .58, side * s * 1.02, -s * .8, side * s * 1.15, -s * .28);
      ctx.bezierCurveTo(side * s * 1.25, s * .1, side * s * .66, s * .48, side * s * .05, s * .15);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(255,164,146,.55)'; ctx.lineWidth = Math.max(1, s * .035);
      ctx.beginPath(); ctx.moveTo(side * s * .3, -s * .3); ctx.bezierCurveTo(side * s * .62, -s * .54, side * s * .94, -s * .52, side * s * 1.05, -s * .24); ctx.stroke();
      ctx.strokeStyle = 'rgba(77,6,14,.6)'; ctx.lineWidth = Math.max(1, s * .04);
      ctx.beginPath(); ctx.moveTo(side * s * .35, -s * .03); ctx.quadraticCurveTo(side * s * .68, s * .02, side * s * .8, s * .16); ctx.stroke();
    }
    // knot
    const kg = ctx.createRadialGradient(-s * .04, -s * .06, s * .02, 0, s * .02, s * .22);
    kg.addColorStop(0, '#ff6d73'); kg.addColorStop(.55, '#c21b2c'); kg.addColorStop(1, '#7a0b17');
    ctx.fillStyle = kg; ctx.beginPath(); ctx.ellipse(0, s * .02, s * .22, s * .26, -.08, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(255,205,182,.55)'; ctx.lineWidth = Math.max(1, s * .025);
    ctx.beginPath(); ctx.arc(-s * .03, -s * .03, s * .12, PI * 1.05, PI * 1.65); ctx.stroke();
    ctx.restore();
  }

  function paintBell(ctx, x, y, s, facing, tilt) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(tilt); ctx.scale(.35 + .65 * clamp(facing, 0, 1), 1);
    ctx.strokeStyle = '#f6d78f'; ctx.lineWidth = Math.max(1, s * .1);
    ctx.beginPath(); ctx.arc(0, -s * .82, s * .16, 0, TAU); ctx.stroke();
    // bow at the crown
    ctx.strokeStyle = '#cf2733'; ctx.lineWidth = s * .14;
    ctx.beginPath(); ctx.moveTo(-s * .38, -s * .56); ctx.quadraticCurveTo(-s * .52, -s * .92, -s * .16, -s * .66); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(s * .38, -s * .56); ctx.quadraticCurveTo(s * .52, -s * .92, s * .16, -s * .66); ctx.stroke();
    // bell body
    const lg = ctx.createLinearGradient(-s * .8, 0, s * .8, 0);
    lg.addColorStop(0, '#99641f'); lg.addColorStop(.22, '#fff0ba'); lg.addColorStop(.45, '#eab853');
    lg.addColorStop(.7, '#b77b26'); lg.addColorStop(1, '#6e4618');
    ctx.fillStyle = lg; ctx.beginPath(); ctx.moveTo(-s * .2, -s * .66);
    ctx.bezierCurveTo(-s * .34, -s * .32, -s * .42, s * .06, -s * .76, s * .55);
    ctx.quadraticCurveTo(0, s * .84, s * .76, s * .55);
    ctx.bezierCurveTo(s * .42, s * .06, s * .34, -s * .32, s * .2, -s * .66);
    ctx.quadraticCurveTo(0, -s * .52, -s * .2, -s * .66); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(87,48,14,.7)'; ctx.lineWidth = Math.max(.8, s * .055); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,248,210,.65)'; ctx.lineWidth = s * .075;
    ctx.beginPath(); ctx.moveTo(-s * .24, -s * .48); ctx.bezierCurveTo(-s * .4, -s * .1, -s * .5, s * .22, -s * .62, s * .46); ctx.stroke();
    ctx.fillStyle = '#b27a2b'; ctx.beginPath(); ctx.ellipse(0, s * .62, s * .74, s * .17, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(255,238,180,.78)'; ctx.lineWidth = s * .055; ctx.beginPath(); ctx.ellipse(0, s * .64, s * .7, s * .125, 0, 0, PI); ctx.stroke();
    ctx.fillStyle = '#9a6628'; ctx.beginPath(); ctx.arc(0, s * .89, s * .19, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,246,207,.6)'; ctx.beginPath(); ctx.ellipse(-s * .36, -s * .2, s * .085, s * .22, .2, 0, TAU); ctx.fill();
    ctx.restore();
  }

  function paintMiniGift(ctx, o, yaw) {
    const facing = Math.sin(o.theta - yaw);
    if (facing < .14) return;
    const cx = Math.cos(o.theta), cz = Math.sin(o.theta), tx = -cz, tz = cx;
    const rad = Math.hypot(o.x, o.z), w = o.size * .55, h = o.size * .68, dep = o.size * .32;
    const P = (u, v, n) => project(rad * cx + u * tx + n * cx, o.y + v, rad * cz + u * tz + n * cz);
    // cord
    const top = P(0, -h * 1.45, 0); ctx.strokeStyle = 'rgba(255,223,166,.6)'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(top[0], top[1]); ctx.lineTo(top[0], top[1] + 9 * L.treeH / 670); ctx.stroke();
    const A = P(-w, -h, dep), B = P(w, -h, dep), C = P(w, h, dep), D = P(-w, h, dep);
    const A2 = P(-w, -h, -dep), B2 = P(w, -h, -dep), C2 = P(w, h, -dep), D2 = P(-w, h, -dep);
    const polys = [
      [[A2, B2, C2, D2], 'rgba(20,13,16,.9)', 0],
      [[A, A2, D2, D], col(o.col, .62), 0], [[B, B2, C2, C], col(o.col, .7), 0],
      [[A, B, C, D], col(o.col, .95), 1],
      [[A, B, B2, A2], col(o.col, 1.35), 0], [[D, C, C2, D2], col(o.col, 1.15), 0],
    ];
    polys.sort((a, b) => (a[0].reduce((s, p) => s + p[2], 0) / 4) - (b[0].reduce((s, p) => s + p[2], 0) / 4));
    for (const [quad, fill] of polys) {
      ctx.fillStyle = fill; ctx.beginPath(); quad.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath(); ctx.fill();
      if (fill.startsWith('rgba(20')) { ctx.strokeStyle = 'rgba(255,225,169,.3)'; ctx.lineWidth = 1; ctx.stroke(); }
    }
    // pale gold and velvet ribbons across the face seen by the camera
    const lerp2 = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
    const band = [[lerp2(A, B, .42), lerp2(A, B, .58), lerp2(D, C, .58), lerp2(D, C, .42)]];
    band.push([lerp2(A, D, .42), lerp2(B, C, .42), lerp2(B, C, .58), lerp2(A, D, .58)]);
    ctx.fillStyle = o.rib; for (const q of band) { ctx.beginPath(); q.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath(); ctx.fill(); }
    ctx.strokeStyle = 'rgba(255,250,227,.45)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(lerp2(A, B, .46)[0], lerp2(A, B, .46)[1]); ctx.lineTo(lerp2(D, C, .46)[0], lerp2(D, C, .46)[1]); ctx.stroke();
    const ctr = P(0, -h * .55, dep);
    ctx.fillStyle = o.rib; for (const sd of [-1, 1]) { ctx.beginPath(); ctx.ellipse(ctr[0] + sd * w * .27, ctr[1] - h * .12, w * .3, h * .13, sd * .5, 0, TAU); ctx.fill(); }
    ctx.fillStyle = 'rgba(255,245,211,.85)'; ctx.beginPath(); ctx.arc(ctr[0], ctr[1] - h * .12, w * .1, 0, TAU); ctx.fill();
  }

  /* ── Bake all opaque/static objects for the current yaw ──────────────── */
  function bake(yaw) {
    c = Math.cos(yaw); s = Math.sin(yaw);
    for (const surface of [g, dg]) {
      surface.setTransform(dpr, 0, 0, dpr, 0, 0); surface.clearRect(0, 0, L.W, L.H);
      surface.lineCap = 'round'; surface.lineJoin = 'round';
    }
    hits.length = 0;
    for (const o of items) {
      if (o.v) {
        o.q = o.v.map(p => project(...p));
        o.depth = o.q.reduce((sum, p) => sum + p[2], 0) / o.q.length;
      } else {
        o.p = project(o.x, o.y, o.z); o.depth = o.p[2];
      }
    }
    items.sort((a, b) => a.depth - b.depth);
    for (const o of items) {
      if (o.v) {
        g.fillStyle = o.color; g.beginPath(); o.q.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.fill();
        if (o.rim) { g.strokeStyle = 'rgba(255,241,200,.3)'; g.lineWidth = .55; g.stroke(); }
        if (o.edge) { g.strokeStyle = o.edge; g.lineWidth = Math.max(.55, L.treeH * .0007); g.stroke(); }
        continue;
      }
      if (o.card && hideFrames) continue;
      const [x, y, z, k] = o.p, d = (o.size || 0) * L.treeH * k;
      if (o.card) {
        const cg = dg;
        const facing = Math.sin(o.angle - yaw), w = .2 + .8 * Math.abs(facing);
        const rot = .06 * Math.sin(o.angle);
        cg.strokeStyle = 'rgba(244,217,158,.68)'; cg.lineWidth = Math.max(1, L.treeH * .0019);
        cg.beginPath(); cg.moveTo(x, y - d * .96); cg.lineTo(x, y - d * .47); cg.stroke();
        if (facing > 0.02) {
          cg.save(); cg.translate(x, y); cg.rotate(rot); cg.scale(w, 1);
          const n = d * 1.68;
          cg.shadowColor = 'rgba(255,205,122,.55)'; cg.shadowBlur = d * .2;
          cg.drawImage(card, -n / 2, -n / 2, n, n);
          cg.shadowBlur = 0;
          const inset = d * .37, img = photos.get(o.id);
          if (img) cg.drawImage(img, -inset, -inset, inset * 2, inset * 2);
          else {
            cg.fillStyle = '#244e4f'; cg.fillRect(-inset, -inset, inset * 2, inset * 2);
            cg.fillStyle = '#eff0cd'; cg.textAlign = 'center'; cg.textBaseline = 'middle'; cg.font = `${d * .44}px Georgia`;
            cg.fillText('+', 0, d * .01);
          }
          cg.restore();
          hits.push({ id: o.id, x, y, w: w * d, h: d, rot });
        } else {
          cg.save(); cg.translate(x, y); cg.scale(w, 1);
          cg.fillStyle = '#a57c42'; cg.beginPath(); cg.arc(0, 0, d * .5, 0, TAU); cg.fill();
          cg.fillStyle = '#345e5c'; cg.beginPath(); cg.arc(0, 0, d * .36, 0, TAU); cg.fill();
          cg.fillStyle = '#e6c583'; cg.beginPath(); cg.arc(0, 0, d * .12, 0, TAU); cg.fill(); cg.restore();
        }
        continue;
      }
      if (o.kind) {
        const facing = Math.sin(o.theta - yaw);
        if (o.kind === 'bauble') {
          if (facing < -.2) continue;
          paintBauble(dg, x, y, d, o.pal, facing, o.pattern);
        } else if (o.kind === 'bow') {
          if (facing < .08) continue;
          dg.save(); dg.translate(x, y); dg.rotate(o.tilt); dg.scale(.35 + .65 * clamp(facing, 0, 1), 1);
          paintBow(dg, d); dg.restore();
        } else if (o.kind === 'bell') {
          if (facing < .08) continue;
          paintBell(dg, x, y, d, facing, o.tilt);
        } else if (o.kind === 'minigift') {
          paintMiniGift(dg, o, yaw);
        }
        continue;
      }
      if (o.root) {
        const a = project(...o.root), b = project(...o.tip);
        const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy) || 1, width = o.width * L.treeH * k;
        g.save(); g.transform(dx / 160, dy / 160, -dy / len * width / 60, dx / len * width / 60, a[0], a[1]);
        g.drawImage(o.brush, 0, -30); g.restore();
      }
    }
    for (const bulb of leds) bulb.q = project(...bulb.p);
  }

  function bulbs(ctx, time, front) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (const led of leds) {
      const [x, y, z, k] = led.q; if ((z >= 0) !== front) continue;
      if (front && overFrame(x, y, 2)) continue; // keep photos legible under the lights
      const hue = (time / 42 + led.u * .82) % 1, idx = Math.floor(hue * ledSprites.length) % ledSprites.length;
      const d = L.treeH * .0115 * k, pulse = led.pulse * (.94 + .06 * Math.sin(time * .8 + led.phase));
      ctx.globalAlpha = (z >= 0 ? .8 : .23) * pulse;
      ctx.drawImage(ledSprites[idx], x - d * 3.05, y - d * 3.05, d * 6.1, d * 6.1);
    }
    ctx.restore();
  }

  function drawSparkles(ctx, yaw, time) {
    const cc = Math.cos(yaw), ss = Math.sin(yaw);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const drawSet = (set, big) => {
      for (const p of set) {
        const depth = p.z * cc - p.x * ss;
        const k = 1 / (1 - depth * .24);
        const sx = L.cx + (p.x * cc + p.z * ss) * L.treeH * k;
        const sy = L.top + L.treeH * .5 + ((p.y - .5) * .99 + depth * .12) * L.treeH * k;
        if (overFrame(sx, sy, 3)) continue; // let the photographs glow without starlight covering them
        const wave = .5 + .5 * Math.sin(time * p.speed + p.phase);
        const tw = big ? Math.pow(wave, 2.2) : Math.pow(wave, 3.4);
        if (tw < .045) continue;
        const d = p.size * L.treeH * k * (big ? .8 + .35 * wave : .72 + .45 * wave);
        const a = tw * p.alpha * (depth < -.12 ? .34 : 1);
        if (a < .02) continue;
        ctx.globalAlpha = a > 1 ? 1 : a;
        ctx.drawImage(p.sprite, sx - d * .5, sy - d * .5, d, d);
      }
    };
    drawSet(sparks, false); drawSet(bigSparks, true); drawSet(groundSparks, false);
    ctx.restore();
  }

  function drawStar(ctx, time) {
    const pos = project(0, -.038, 0);
    const size = L.treeH * .30 * (1 + .032 * Math.sin(time * 1.15) + .015 * Math.sin(time * .43 + 1.2));
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = .97;
    ctx.drawImage(starSprite, pos[0] - size * .5, pos[1] - size * .5, size, size);
    ctx.restore();
  }

  function draw(ctx, yaw, time, dt = 0, moving = false) {
    c = Math.cos(yaw); s = Math.sin(yaw);
    const bucket = Math.round(yaw * 180 / PI / 2.5) * 2.5;
    if (bucket !== last) { bake(bucket * PI / 180); last = bucket; }
    snow.step(dt, moving); snow.draw(ctx, project, yaw, L, false);
    // warm aura behind the tree (additive)
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const h = project(0, .52, 0), halo = L.treeH * .94;
    ctx.globalAlpha = .115 + .015 * Math.sin(time * .7);
    ctx.drawImage(sprites.warm, h[0] - halo * .5, h[1] - halo * .5, halo, halo);
    ctx.restore();
    if (parcels) parcels.glow(ctx, project, time, false);
    bulbs(ctx, time, false);
    ctx.drawImage(layer, 0, 0, L.W, L.H);
    if (decorAlpha > .004) {
      // Ornaments live on their own sheet so the tree can dissolve them into
      // pure light as the camera pushes through toward the crystal world.
      ctx.save();
      ctx.globalAlpha *= decorAlpha;
      ctx.drawImage(decorLayer, 0, 0, L.W, L.H);
      ctx.restore();
    }
    drawSparkles(ctx, yaw, time);
    bulbs(ctx, time, true);
    drawStar(ctx, time);
    if (parcels) parcels.glow(ctx, project, time, true);
    snow.draw(ctx, project, yaw, L, true);
  }

  draw.frames = () => hits.map(o => ({ ...o }));
  function overFrame(x, y, pad = 0) {
    for (const p of hits) {
      const dx = x - p.x, dy = y - p.y, cc = Math.cos(p.rot), ss = Math.sin(p.rot);
      if (Math.abs(dx * cc + dy * ss) <= p.w / 2 + pad && Math.abs(dy * cc - dx * ss) <= p.h / 2 + pad) return true;
    }
    return false;
  }
  draw.setParcels = p => { parcels = p; if (p) p.build(face); draw.invalidate(); };
  draw.setHideFrames = flag => { if (hideFrames !== flag) { hideFrames = flag; last = NaN; } };
  draw.setDecorAlpha = a => { decorAlpha = clamp(a, 0, 1); };
  draw.project = (x, y, z) => project(x, y, z);
  draw.hitFrame = (x, y) => {
    for (let i = hits.length - 1; i >= 0; i--) {
      const p = hits[i], dx = x - p.x, dy = y - p.y, cc = Math.cos(p.rot), ss = Math.sin(p.rot);
      if (Math.abs(dx * cc + dy * ss) <= p.w / 2 + 2 && Math.abs(dy * cc - dx * ss) <= p.h / 2 + 2) return p.id;
    }
    return null;
  };
  draw.hitTree = (x, y) => {
    const t = (y - L.top) / L.treeH;
    if (t < .025 || t > 1.045) return false;
    const rx = L.R * Math.pow(Math.min(1, t), .93) * 1.06;
    return Math.abs(x - L.cx) <= Math.max(rx, 10);
  };
  draw.setFramePhotos = map => { photos = map; };
  draw.invalidate = () => { last = NaN; };
  draw.shake = (yaw, direction) => snow.shake(yaw, direction);
  draw.stats = () => snow.stats();
  return draw;
};
