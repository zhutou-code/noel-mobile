/*
 * 360° physical snow for the procedural tree in orbit.js.
 * Coordinates are tree-height units, +y points down. Deposits are attached
 * in tree-local coordinates; every falling particle and detached clump lives
 * in a separate, nonrotating world frame.
 *
 * window.makeSnowpack(anchors, random) -> { step, shake, draw, stats }
 * anchor: { x, y, z, crown? } (tree-local branch tips)
 * draw(ctx, project, yaw, L, front) is called for both depth halves.
 */
window.makeSnowpack = function makeSnowpack(anchors, random = Math.random) {
  const TAU = Math.PI * 2;
  const flakes = [];
  const clumps = [];
  const powder = [];
  let wave = [];
  let solidBudget=0, dustBudget=0;
  const solidLimit=1200, dustLimit=3600;
  const source = Array.isArray(anchors) ? anchors : [];
  const rand = typeof random === 'function' ? random : Math.random;
  let yaw = 0;
  let emitDebt = 0;
  let clock = 0;
  let released = 0;
  let releasedMass = 0;
  let capVersion = 1;
  let capCacheW = 0, capCacheH = 0;
  const capCache = new Map();
  const CACHE_STEP = Math.PI / 60; // 3° yaw buckets

  const caps = source.map((a, i) => {
    const x = Number(a.x) || 0;
    const y = Number(a.y) || 0;
    const z = Number(a.z) || 0;
    const r = Math.hypot(x, z);
    const crown = Boolean(a.crown) || (i === 0 && r < 0.025);
    return {
      x, y, z,
      crown,
      mass: 0,
      count: 0,
      revision: 0,
      // Snow follows the branch from trunk toward its radial tip.
      axisX: r > 1e-5 ? x / r : 1,
      axisZ: r > 1e-5 ? z / r : 0,
      tangentX: r > 1e-5 ? -z / r : 0,
      tangentZ: r > 1e-5 ? x / r : 1,
      phase: rand() * TAU,
      grainSeed: (rand() * 10000) | 0,
      variant: (rand() * 5) | 0,
      footprint: crown ? 0.018 : 0.0075 + 0.0035 * Math.max(0, y),
      orbit: Math.atan2(z, x),
    };
  });

  if (caps.length) {
    let highest = caps[0];
    for (const cap of caps) if (cap.y < highest.y) highest = cap;
    highest.crown = true;
  }
  const crownCaps = caps.filter((cap) => cap.crown);
  const upper = caps.filter((cap) => cap.crown || cap.y < 0.36);
  const collisionCell = 0.043;
  const collisionGrid = new Map();
  const gridKey = (x, z) => `${Math.floor(x / collisionCell)}:${Math.floor(z / collisionCell)}`;
  for (const cap of caps) {
    const k = gridKey(cap.x, cap.z);
    if (!collisionGrid.has(k)) collisionGrid.set(k, []);
    collisionGrid.get(k).push(cap);
  }

  // Initial frost is intentionally sparse: the visible snow should look like
  // a few old deposits, not a pre-painted white tree. Keep it radial so every
  // side has a chance to catch a cap before fresh snow starts falling.
  for (let octant = 0; octant < 8; octant++) {
    const candidates = caps.filter((cap) => {
      const a = ((cap.orbit % TAU) + TAU) % TAU;
      return Math.floor(a / (TAU / 8)) === octant && !cap.crown;
    });
    if (!candidates.length) continue;
    const wanted = candidates.length < 10
      ? (rand() < 0.34 ? 1 : 0)
      : Math.max(1, Math.ceil(candidates.length * (0.02 + rand() * 0.03)));
    for (let n = 0; n < wanted; n++) {
      const cap = candidates[Math.floor(rand() * candidates.length)];
      if (!cap.count) {
        cap.count = 1;
        cap.mass = 0.28 + rand() * 0.42;
      }
    }
  }
  for (const cap of crownCaps) {
    cap.count = Math.max(1, cap.count);
    cap.mass = Math.max(cap.mass, 0.55 + rand() * 0.2);
  }

  const capHeight = (cap) => {
    const fullness = Math.min(1.45, Math.sqrt(Math.max(0, cap.mass)));
    return (cap.crown ? 0.0045 : 0.002) + fullness * (cap.crown ? 0.013 : 0.008);
  };
  const capLength = (cap) => {
    const fullness = Math.min(1.5, Math.sqrt(Math.max(0, cap.mass)));
    return cap.footprint + fullness * (cap.crown ? 0.05 : 0.037);
  };
  const capWidth = (cap) => cap.crown ? 0.012 + Math.min(0.014, Math.sqrt(cap.mass)*0.012) : 0.0035 + Math.min(0.011, Math.sqrt(cap.mass)*0.009);

  // Tree projection uses x'=x cos(yaw)+z sin(yaw),
  // z'=z cos(yaw)-x sin(yaw). This is its exact inverse helper.
  function localToWorld(x, z, angle) {
    const c = Math.cos(angle), s = Math.sin(angle);
    return [x * c + z * s, z * c - x * s];
  }
  function worldToLocal(x, z, angle) {
    const c = Math.cos(angle), s = Math.sin(angle);
    return [x * c - z * s, z * c + x * s];
  }

  const MAX_FLAKES = 200;
  function spawnFlake(prime = false) {
    if (!caps.length || flakes.length >= MAX_FLAKES) return;
    const crownTarget = crownCaps.length && rand() < 0.14;
    const chosen = crownTarget
      ? crownCaps[(rand() * crownCaps.length) | 0]
      : (upper.length && rand() < 0.42
        ? upper[(rand() * upper.length) | 0]
        : caps[(rand() * caps.length) | 0]);
    const target = rand() < 0.76 || chosen.crown ? chosen : null;
    const vx = (rand() - 0.5) * 0.022;
    const vz = (rand() - 0.5) * 0.022;
    const vy = 0.16 + rand() * 0.095;
    let x, y, z;
    if (target) {
      const distance = 0.045 + rand() * 0.135;
      const time = (Math.sqrt(vy * vy + 2 * 0.42 * distance) - vy) / 0.42;
      const [wx, wz] = localToWorld(target.x, target.z, yaw);
      const along = (rand() - 0.5) * target.footprint * 0.8;
      const across = (rand() - 0.5) * target.footprint * 0.7;
      x = wx - vx * time + target.axisX * along + target.tangentX * across;
      z = wz - vz * time + target.axisZ * along + target.tangentZ * across;
      y = target.y - distance;
    } else {
      x = (rand() - 0.5) * 0.82;
      z = (rand() - 0.5) * 0.82;
      y = prime ? rand() * 1.1 - 0.08 : -0.18 - rand() * 0.18;
    }
    flakes.push({ x, y, z, vx, vy, vz, r: 0.0012 + rand() * 0.0022, phase: rand() * TAU, age: 0 });
  }

  function sweptCap(flake, ox, oy, oz) {
    const [ax, az] = worldToLocal(ox, oz, yaw);
    const [bx, bz] = worldToLocal(flake.x, flake.z, yaw);
    const dy = flake.y - oy;
    if (dy <= 0) return null;
    const loX = Math.floor((Math.min(ax, bx) - 0.055) / collisionCell);
    const hiX = Math.floor((Math.max(ax, bx) + 0.055) / collisionCell);
    const loZ = Math.floor((Math.min(az, bz) - 0.055) / collisionCell);
    const hiZ = Math.floor((Math.max(az, bz) + 0.055) / collisionCell);
    let hit = null, earliest = Infinity;
    for (let ix = loX; ix <= hiX; ix++) {
      for (let iz = loZ; iz <= hiZ; iz++) {
        const list = collisionGrid.get(`${ix}:${iz}`);
        if (!list) continue;
        for (const cap of list) {
          const r = cap.count ? capWidth(cap) : cap.footprint;
          const surfaceY = cap.y - (cap.count ? capHeight(cap) : 0.004);
          const t = (surfaceY - flake.r - oy) / dy;
          if (t < 0 || t > 1 || t >= earliest) continue;
          const dx = ax + (bx - ax) * t - cap.x;
          const dz = az + (bz - az) * t - cap.z;
          // Branch-aligned catch area stays finite even with no accumulated snow.
          const reach = Math.max(cap.footprint, r) + flake.r + 0.003;
          const along = dx * cap.axisX + dz * cap.axisZ;
          const across = dx * cap.tangentX + dz * cap.tangentZ;
          if (Math.abs(along) <= reach * 1.72 && Math.abs(across) <= reach * 1.14) {
            hit = cap;
            earliest = t;
          }
        }
      }
    }
    return hit;
  }

  function step(dt, moving) {
    if (!(dt > 0 && Number.isFinite(dt))) return;
    dt = Math.min(0.1, dt);
    clock += dt;
    while(wave.length && wave[wave.length-1].at<=clock){const event=wave.pop();release(event.cap,event.sign);}
    if (caps.length && !moving) {
      emitDebt += dt * 12;
      const births = Math.min(6, Math.floor(emitDebt));
      emitDebt -= births;
      for (let i = 0; i < births; i++) spawnFlake();
    } else {
      emitDebt = Math.min(emitDebt, 0.4);
    }

    for (let i = flakes.length - 1; i >= 0; i--) {
      const f = flakes[i];
      const ox = f.x, oy = f.y, oz = f.z;
      f.age += dt;
      f.x += f.vx * dt;
      f.z += f.vz * dt;
      f.y += f.vy * dt + 0.21 * dt * dt;
      f.vy += 0.42 * dt;
      const cap = moving || wave.length ? null : sweptCap(f, ox, oy, oz);
      if (cap) {
        cap.mass = Math.min(3.8, cap.mass + 0.065 + f.r * 15);
        cap.count++;
        cap.revision=++capVersion;
        flakes.splice(i, 1);
      } else if (f.y > 1.3 || f.age > 5.5) {
        flakes.splice(i, 1);
      }
    }

    for (let i = clumps.length - 1; i >= 0; i--) {
      const d = clumps[i];
      d.age += dt;
      d.vy += 0.82 * dt;
      d.vx *= Math.exp(-0.1 * dt);
      d.vz *= Math.exp(-0.1 * dt);
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.z += d.vz * dt;
      d.spin += d.spinV * dt;
      if (d.y > 1.44 || d.age > 3.9) clumps.splice(i, 1);
    }
    for (let i = powder.length - 1; i >= 0; i--) {
      const p = powder[i];
      p.age += dt;
      p.vy += 0.105 * dt;
      p.vx *= Math.exp(-0.18 * dt);
      p.vz *= Math.exp(-0.18 * dt);
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      if (p.y > 1.5 || p.age > p.life) powder.splice(i, 1);
    }
  }

  function release(cap,sign) {
      if(!cap.count)return;
      const amount = cap.mass;
      const localX = cap.x, localZ = cap.z;
      const [x, z] = localToWorld(localX, localZ, yaw);
      const len = Math.hypot(x, z) || 1;
      const ux = x / len, uz = z / len;
      const tx = -uz, tz = ux;
      const size = Math.max(0.016, capLength(cap) * (0.55 + rand() * 0.7));
      // A very unequal distribution reads as a snow clod plus crumbled edge,
      // not a necklace of repeated same-sized spheres.
      const pieceCount = Math.min(solidBudget,1 + (amount > 0.7 ? 1 : 0) + (amount > 1.5 && rand() < 0.72 ? 1 : 0) + (rand() < 0.18 ? 1 : 0));
      solidBudget-=pieceCount;
      const coarseShare=pieceCount?.7:0,first=pieceCount===1?1:.56+.18*rand();
      for (let n = 0; n < pieceCount; n++) {
        const share = coarseShare*(n===0?first:(1-first)/(pieceCount-1));
        const offset = size * (rand() - 0.5) * 0.52;
        const tangent = size * (rand() - 0.5) * 0.7;
        const r = size * (n === 0 ? 0.36 + rand() * 0.22 : 0.17 + rand() * 0.2);
        clumps.push({
          x: x + ux * offset + tx * tangent,
          y: cap.y - capHeight(cap) * (0.42 + rand() * 0.5),
          z: z + uz * offset + tz * tangent,
          vx: sign * (tx * (0.11 + rand() * 0.17) + ux * (0.035 + rand() * 0.14)) + (rand() - 0.5) * 0.06,
          vz: sign * (tz * (0.11 + rand() * 0.17) + uz * (0.035 + rand() * 0.14)) + (rand() - 0.5) * 0.06,
          vy: -0.045 - rand() * 0.19,
          r,
          mass: amount * share,
          phase: rand() * TAU,
          spin: rand() * TAU,
          spinV: (rand() - 0.5) * 4,
          age: 0,
          life:3.9 + rand() * .8,
          variant: (cap.variant + n + ((rand() * 4) | 0)) % 5,
        });
      }
      // Many tiny, low-mass crystals fan outward across the full circumference.
      const sprayCount = Math.min(dustBudget, 5 + Math.ceil(amount*4) + ((rand()*5)|0));
      dustBudget-=sprayCount;
      const aperture = 0.6 + rand() * 0.75;
      const startAngle = rand() * TAU;
      for (let n = 0; n < sprayCount; n++) {
        const angleAround = startAngle + (rand() - 0.5) * aperture;
        const lateral = 0.2 + rand() * 0.42;
        const outward = 0.08 + rand() * 0.25;
        const speed = 0.06 + rand() * 0.31;
        const r = 0.00042 + Math.pow(rand(), 2.3) * 0.0019;
        powder.push({
          x: x + ux * (rand() - 0.5) * size + tx * (rand() - 0.5) * size,
          y: cap.y - capHeight(cap) * (0.25 + rand() * 0.65),
          z: z + uz * (rand() - 0.5) * size + tz * (rand() - 0.5) * size,
          vx: sign * (tx * lateral + ux * outward) + Math.cos(angleAround) * speed,
          vz: sign * (tz * lateral + uz * outward) + Math.sin(angleAround) * speed,
          vy: -0.085 - rand() * 0.22,
          r,
          mass:amount*(1-coarseShare)/sprayCount,
          phase: rand() * TAU,
          life: 2.4 + rand() * 4.9,
          tint: rand(),
          age: 0,
        });
      }
      released += cap.count;
      releasedMass += amount;
      cap.count = 0;
      cap.mass = 0;
      cap.revision=++capVersion;
  }
  function shake(angle,direction){
    yaw=Number.isFinite(angle)?angle:yaw;
    if(wave.length)return 0;
    const loaded=caps.filter(c=>c.count);
    if(!loaded.length)return 0;
    const sign=direction<0?-1:1;
    // All branch sites participate; keep space for one solid + several dust
    // particles per site even if another shake was triggered moments ago.
    const solids=Math.min(solidLimit,loaded.length*4),dust=Math.min(dustLimit,loaded.length*14);
    clumps.splice(0,Math.max(0,clumps.length+solids-solidLimit));
    powder.splice(0,Math.max(0,powder.length+dust-dustLimit));
    solidBudget=solids;dustBudget=dust;
    wave=loaded.map(cap=>({cap,sign,at:clock+.014+.09*cap.y+.05*(.5+.5*Math.sin(cap.orbit-yaw))+.024*rand()})).sort((a,b)=>b.at-a.at);
    const firstEvent=wave.pop();release(firstEvent.cap,sign);
    emitDebt=0;return loaded.length;
  }

  function depthVisible(depth, front) {
    return front ? depth >= 0 : depth < 0;
  }

  /*
   * One cap is a real low-poly mound aligned with its branch's radial axis.
   * Every vertex is projected from XYZ, so the silhouette, top, end facets,
   * and side faces turn in true perspective rather than facing the camera.
   */
  function drawCap(ctx, project, cap, L, renderYaw = yaw) {
    const length = capLength(cap);
    const width = capWidth(cap);
    const height = capHeight(cap);
    const cx = cap.x, cy = cap.y, cz = cap.z;
    const ax = cap.axisX, az = cap.axisZ, tx = cap.tangentX, tz = cap.tangentZ;
    const along = [-1, -0.56, -0.12, 0.48, 1];
    const across = [-1, -0.46, 0.42, 1];
    const grid = [];
    const wave = (u, v) => {
      const edge = Math.max(0, 1 - u * u) * Math.max(0, 1 - v * v);
      const uneven = 0.76 + 0.19 * Math.sin(u * 7.1 + cap.phase) + 0.1 * Math.cos(v * 8.3 - cap.phase * 1.7);
      return Math.sqrt(edge) * Math.max(0.38, uneven);
    };
    for (let i = 0; i < along.length; i++) {
      grid[i] = [];
      for (let j = 0; j < across.length; j++) {
        const u = along[i], v = across[j], shape = wave(u, v);
        const taper=(.27+.73*Math.sqrt(1-u*u))*(.92+.08*Math.cos(5*u+cap.phase));
        const x = cx + ax * u * length + tx * v * width*taper;
        const z = cz + az * u * length + tz * v * width*taper;
        const y = cy - 0.002 - shape * height;
        const projected=project(x, y, z);
        projected.world=[x,y,z]; grid[i][j] = projected;
      }
    }
    // Soft blue underside shadow conforms to branch direction and is itself 3D.
    const outer = grid.map(row=>row[0]).concat(grid.map(row=>row[across.length-1]).reverse());
    const center = project(cx, cy + 0.001, cz);
    if (!ctx || typeof ctx.save !== 'function') return;
    ctx.save();
    ctx.globalAlpha = 0.92;
    ctx.fillStyle = '#112b4a';
    ctx.beginPath();
    outer.forEach((p, i) => { if (i) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); });
    ctx.closePath();
    ctx.fill();
    // Faceted underside-to-edge transition.
    for (let i = 0; i < outer.length; i++) {
      const a = outer[i], b = outer[(i + 1) % outer.length];
      ctx.fillStyle = i % 2 ? '#8caec8' : '#6e94b4';
      ctx.beginPath(); ctx.moveTo(center[0], center[1]); ctx.lineTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.closePath(); ctx.fill();
    }
    // Triangulated upper surface with irregular lobes and directional facets.
    const light = [-0.25, -0.86, 0.44];
    for (let i = 0; i < along.length - 1; i++) {
      for (let j = 0; j < across.length - 1; j++) {
        const a = grid[i][j], b = grid[i + 1][j], c = grid[i + 1][j + 1], d = grid[i][j + 1];
        for (const tri of [[a, b, c], [a, c, d]]) {
          const [p,q,r]=tri.map(v=>v.world);
          const ux=q[0]-p[0],uy=q[1]-p[1],uz=q[2]-p[2];
          const vx=r[0]-p[0],vy=r[1]-p[1],vz=r[2]-p[2];
          let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
          const norm = Math.hypot(nx, ny, nz) || 1; nx /= norm; ny /= norm; nz /= norm;
          const [wx,wz]=localToWorld(nx,nz,renderYaw);
          const shade = Math.max(0, Math.min(1, wx * light[0] + ny * light[1] + wz * light[2]));
          const lum = Math.round(192 + shade * 63);
          ctx.fillStyle = `rgb(${lum},${Math.min(255, lum + 1)},${Math.min(255, lum + 5)})`;
          ctx.strokeStyle = ctx.fillStyle;
          ctx.lineWidth = Math.max(0.55, L.treeH * 0.00065);
          ctx.beginPath(); ctx.moveTo(tri[0][0], tri[0][1]); ctx.lineTo(tri[1][0], tri[1][1]); ctx.lineTo(tri[2][0], tri[2][1]); ctx.closePath(); ctx.fill(); ctx.stroke();
        }
      }
    }
    // Irregular, soft snow lip highlight.
    ctx.lineWidth = Math.max(0.7, L.treeH * 0.00085);
    ctx.strokeStyle = 'rgba(255,255,255,.88)';
    ctx.beginPath();
    for (let i = 0; i < along.length; i++) {
      const p = grid[i][0];
      if (i) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]);
    }
    ctx.stroke();
    ctx.restore();
  }

  function drawClump(ctx, project, clump, angle, L) {
    const c = Math.cos(angle), s = Math.sin(angle);
    const r = clump.r;
    const rings = [
      { y: 0.34, f: 0.63 },
      { y: -0.18, f: 1 },
      { y: -0.69, f: 0.57 },
    ];
    const segments = 7;
    const mesh = rings.map((ring, ri) => {
      const out = [];
      for (let i = 0; i < segments; i++) {
        const a = TAU * i / segments + clump.spin + ri * 0.19;
        const wx = clump.x + Math.cos(a) * r * ring.f * (0.78 + 0.34 * Math.sin(clump.phase + i * 2.1));
        const wz = clump.z + Math.sin(a) * r * ring.f * (0.8 + 0.31 * Math.cos(clump.phase * 0.7 + i));
        const wy = clump.y + r * ring.y * (0.76 + 0.3 * Math.cos(a * 2 + clump.phase));
        const [lx, lz] = worldToLocal(wx, wz, angle);
        out.push(project(lx, wy, lz));
      }
      return out;
    });
    const alpha = Math.min(1, (clump.life - clump.age) * 0.9);
    ctx.save(); ctx.globalAlpha = alpha;
    // Navy underside prevents detached powder from looking like flat confetti.
    for (let i = 0; i < segments; i++) {
      const n = (i + 1) % segments;
      for (let k = 0; k < 2; k++) {
        const a = mesh[k][i], b = mesh[k][n], d = mesh[k + 1][n], e = mesh[k + 1][i];
        ctx.fillStyle = k ? '#c7dced' : (i % 2 ? '#9db8d0' : '#eff8ff');
        ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(d[0], d[1]); ctx.lineTo(e[0], e[1]); ctx.closePath(); ctx.fill();
      }
    }
    ctx.restore();
  }

  // A cap mesh is independent of pixels between deposits. Cache complete
  // front/back static layers at 3° yaw resolution and rebuild only when a
  // snow event changes cap mass/count or the yaw enters another bucket.
  function getCapLayer(project, renderYaw, L, side, dpr) {
    const bucket = ((Math.round(renderYaw / CACHE_STEP)%120)+120)%120;
    dpr = dpr || L.dpr || 1;
    if (!capCacheW || capCacheW !== L.W || capCacheH !== L.H || capCacheDpr !== dpr) {
      capCache.clear();
      capCacheW = L.W;
      capCacheH = L.H;
      capCacheDpr = dpr;
    }
    const key = `${bucket}:${side}`;
    let entry = capCache.get(key);
    if (entry && entry.version===capVersion) {
      entry.used = ++cacheClock;
      return entry.canvas;
    }
    const canvas = entry?.canvas || document.createElement('canvas');
    if (!entry) {
      canvas.width = Math.max(1, Math.ceil(L.W * dpr));
      canvas.height = Math.max(1, Math.ceil(L.H * dpr));
    }
    const g = canvas.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const angle = bucket * CACHE_STEP;
    const cs=Math.cos(angle-renderYaw),sn=Math.sin(angle-renderYaw);
    const atBucket=(x,y,z)=>project(x*cs+z*sn,y,z*cs-x*sn);
    const sideFront = side === 1;
    const visibleCaps = [];
    // Update only the damaged rectangle when a new flake changes a cap.
    // Replay neighbours inside it in painter order; unaffected branches are
    // neither triangulated nor repainted. Envelope includes the OLD silhouette
    // even if shake() has cleared a previously large deposit to zero.
    const pad=Math.ceil(L.treeH*.14)+3;
    let x0=L.W,y0=L.H,x1=0,y1=0;
    if(entry){for(const cap of caps){if(cap.revision<=entry.version)continue;
      const p=atBucket(cap.x,cap.y,cap.z);if((p[2]>=0)!==sideFront)continue;
      x0=Math.min(x0,p[0]-pad);y0=Math.min(y0,p[1]-pad);
      x1=Math.max(x1,p[0]+pad);y1=Math.max(y1,p[1]+pad);
    }
      if(x0>=x1||y0>=y1){entry.version=capVersion;entry.used=++cacheClock;return canvas;}
      x0=Math.floor(x0);y0=Math.floor(y0);x1=Math.ceil(x1);y1=Math.ceil(y1);
      g.save();g.beginPath();g.rect(x0,y0,x1-x0,y1-y0);g.clip();g.clearRect(x0,y0,x1-x0,y1-y0);
    }
    for (const cap of caps) {
      if (!cap.count) continue;
      const p = atBucket(cap.x, cap.y, cap.z);
      if(entry&&(p[0]+pad<x0||p[0]-pad>x1||p[1]+pad<y0||p[1]-pad>y1))continue;
      if ((p[2] >= 0) === sideFront) visibleCaps.push({ cap, depth: p[2] });
    }
    visibleCaps.sort((a, b) => a.depth - b.depth);
    for (const item of visibleCaps) drawCap(g, atBucket, item.cap, L, angle);
    if(entry)g.restore();
    capCache.set(key, { canvas, version:capVersion, used: ++cacheClock });
    if (capCache.size > 8) {
      let oldestKey = null, oldest = Infinity;
      for (const [k, value] of capCache) {
        if (value.used < oldest) { oldest = value.used; oldestKey = k; }
      }
      if (oldestKey !== null) capCache.delete(oldestKey);
    }
    return canvas;
  }
  let capCacheDpr = 0;
  let cacheClock = 0;

  function draw(ctx, project, angle, L, front) {
    if (typeof project !== 'function' || !L) return;
    yaw = Number.isFinite(angle) ? angle : yaw;
    const isFront = Boolean(front);
    const side = isFront ? 1 : -1;
    const visible = [];
    const cos = Math.cos(yaw), sin = Math.sin(yaw);
    const add = (o, kind) => {
      const free = kind !== 0;
      const p = free ? project(o.x * cos - o.z * sin, o.y, o.z * cos + o.x * sin) : project(o.x, o.y, o.z);
      if ((p[2] >= 0) === isFront) visible.push({ o, kind, p, depth: p[2] });
    };
    for (const f of flakes) add(f, 2);
    for (const p of powder) add(p, 3);
    for (const d of clumps) add(d, 1);
    visible.sort((a, b) => a.depth - b.depth);
    const capLayer = getCapLayer(project, yaw, L, side, L.dpr || 1);
    ctx.save();
    ctx.globalCompositeOperation = 'source-over';
    if (isFront) ctx.drawImage(capLayer, 0, 0, L.W, L.H);
    for (const item of visible) {
      const { o, kind, p } = item;
      const scale = L.treeH * (p[3] || 1);
      if (kind === 2) {
        const r = Math.max(0.7, o.r * scale);
        ctx.globalAlpha = 0.72 + 0.18 * Math.sin(clock * 2 + o.phase);
        ctx.fillStyle = p[2] < 0 ? '#bdcedc' : '#f4faff';
        ctx.beginPath(); ctx.ellipse(p[0], p[1], r, r * (0.68 + 0.16 * Math.sin(clock + o.phase)), o.phase, 0, TAU); ctx.fill();
      } else if (kind === 3) {
        const r = Math.max(0.42, o.r * scale);
        const fade = Math.max(0, Math.min(1, (o.life - o.age) * 1.5));
        ctx.globalAlpha = fade * (0.38 + 0.56 * (1 - o.tint));
        ctx.fillStyle = o.tint > 0.72 ? '#fffefa' : o.tint > 0.4 ? '#e4f2ff' : '#afcce4';
        ctx.beginPath(); ctx.ellipse(p[0], p[1], r, r * (0.42 + 0.28 * Math.sin(o.phase + clock * 3)), o.phase, 0, TAU); ctx.fill();
        if (r > 1.3) {
          ctx.globalAlpha *= 0.6; ctx.strokeStyle = ctx.fillStyle; ctx.lineWidth = Math.max(0.4, r * 0.22);
          ctx.beginPath(); ctx.moveTo(p[0] - r * 1.7, p[1]); ctx.lineTo(p[0] + r * 1.7, p[1]); ctx.stroke();
        }
      } else if (kind === 1) {
        drawClump(ctx, project, o, yaw, L);
      }
    }
    if (!isFront) {ctx.globalAlpha=1;ctx.drawImage(capLayer, 0, 0, L.W, L.H);}
    ctx.restore();
  }

  function stats() {
    const octants = Array(8).fill(0);
    let settled = 0, mass = 0;
    for (const cap of caps) {
      settled += cap.count;
      mass += cap.mass;
      if (cap.count) octants[Math.floor((((cap.orbit % TAU) + TAU) % TAU) / (TAU / 8)) % 8]++;
    }
    return {
      settled,
      released,
      settledMass: Math.round(mass * 1000) / 1000,
      releasedMass: Math.round(releasedMass * 1000) / 1000,
      active: clumps.length, pending:wave.length,
      powder: powder.length,
      flakes: flakes.length,
      crownSettled: crownCaps.reduce((n, cap) => n + cap.count, 0),
      octants,
    };
  }

  return { step, shake, draw, stats };
};
