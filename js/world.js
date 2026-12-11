// world.js — the starting town. Everything static is baked into a few vertex-coloured meshes.
(function () {
  const TT = window.TT, P = TT.P, rand = TT.rand, pick = TT.pick;
  const S = 160, HALF = 80, LIM = 56, WHITE = 0xffffff;
  const W = TT.World = { colliders: [], LIM, pickups: [], anim: [] };
  const shade = (c, k) => new THREE.Color(c).multiplyScalar(k).getHex();
  const grp = (parent, x, y, z) => { const g = new THREE.Group(); g.position.set(x || 0, y || 0, z || 0); parent.add(g); return g; };
  function prune(n) { for (const c of n.children.slice()) { if (c.isMesh || c.isSprite) continue; prune(c); if (!c.children.length) n.remove(c); } }
  const chunks = {};
  // Scenery is baked in 18-unit tiles; tiles belong to an area so a whole area can be switched off when nobody is there.
  const areaOf = (x, z) => z > 300 ? 'stage' : x > 54 && (z < -60 || x > 64) ? 'world' : z < -66 ? 'city' : 'town';
  W.areas = {};
  const chunk = (x, z) => { const k = Math.floor((x + 1600) / 18) + '_' + Math.floor((z + 1600) / 18); if (!chunks[k]) { chunks[k] = new THREE.Group(); chunks[k].userData.area = areaOf(x, z); } return chunks[k]; };
  W.showAreas = (x, z, battle, title) => {
    const A = W.areas, on = title ? { town: 1, city: 1 } : battle === 2 ? {} : battle ? { stage: 1 } : { town: z > -112 && x < 104, city: z < -22 && x < 104, world: x > 12 };
    for (const k in A) { const v = !!on[k]; if (A[k].visible !== v) A[k].visible = v; }
    if (W.wwLand) W.wwLand.visible = title || !!on.world;
  };
  // After building: anything the world's own animations never move gets its matrices worked out once and is then skipped every frame.
  W.freezeStatic = (scene, keep) => {
    const rec = o => [o.position.x, o.position.y, o.position.z, o.quaternion.x, o.quaternion.y, o.quaternion.z, o.quaternion.w, o.scale.x, o.scale.y, o.scale.z];
    const snap = new Map(), moved = new Set(), busy = new Set(), fake = { position: new THREE.Vector3() };
    scene.traverse(o => snap.set(o, rec(o)));
    try {
      for (const [t, x, z] of [[3.71, 9, -4], [17.3, -31, 22], [40.9, 120, -90], [0, 0, 0]]) {
        fake.position.set(x, 12, z + 12); W.update(t, fake, null, 0);
        scene.traverse(o => { const a = snap.get(o), b = rec(o); let ch = !a; if (a) for (let i = 0; i < 10; i++) if (Math.abs(a[i] - b[i]) > 1e-9) { ch = true; break; } if (ch) { moved.add(o); for (let q = o.parent; q; q = q.parent) busy.add(q); } });
      }
    } catch (e) { console.warn('freezeStatic', e); return 0; }
    let n = 0;
    scene.updateMatrixWorld(true);
    // a container that stays put but holds moving things keeps its own matrix fixed (so it stops forcing its still children to update)
    const walk = o => { if (moved.has(o) || o.userData.live) return; if (!busy.has(o)) { TT.freeze(o); n++; return; } o.matrixAutoUpdate = false; for (const c of o.children) walk(c); };
    for (const c of scene.children) if (!keep.has(c)) walk(c);
    return n;
  };

  W.h = () => 0; W.gy = () => 0;      // ground height; the Wide World (world2.js) replaces this with hills
  W.POND = { x: 32, z: 24, r: 9 };
  W.FIRE = { x: 5, z: 27 };
  W.NEST = { x: -49, z: 41 };
  W.CENTER = { x: -18, z: -4.6 };
  W.STARSPOT = { x: 47, z: 33 };
  W.ARENA = { x: 0, z: 400 };
  W.zones = [
    { name: 'West Meadow', x: -40, z: 30, r: 14, n: 4, lv: [2, 4], pool: ['pidgey', 'pidgey', 'rattata', 'rattata', 'caterpie', 'caterpie', 'oddish'] },
    { name: 'Sunny Grove', x: 40, z: -32, r: 12, n: 3, lv: [4, 6], pool: ['bulbasaur', 'charmander', 'oddish', 'eevee', 'pidgey'] },
    { name: 'North Field', x: -40, z: -36, r: 11, n: 3, lv: [3, 5], pool: ['rattata', 'caterpie', 'pidgey', 'charmander', 'oddish'] },
    { name: 'Pond', x: 32, z: 24, r: 12.5, ring: 10.3, n: 2, lv: [3, 5], pool: ['psyduck', 'psyduck', 'squirtle'] },
    { name: 'City Park', x: -32, z: -124, r: 13, n: 5, lv: [6, 9], pool: ['growlithe', 'jigglypuff', 'machop', 'magnemite', 'fuecoco', 'quaxly'] }
  ];
  const CITY = W.CITY = { x: 0, z: -124, hw: 54, z0: -177, z1: -70 };
  W.NURSE2 = { x: -7, z: -117 };
  const BALLS = [[6, -80], [-10, -94], [28, -100], [-44, -100], [-30, -112], [14, -124], [44, -124], [-12, -148], [30, -148], [-34, -168], [10, -158], [6, -8], [-9, 7], [22, -3], [-25, -3], [-6, -22], [10, 20], [-20, 26], [24, 12], [44, -20], [-46, -30], [-34, 38], [42, 6], [-50, 8], [18, -40], [-3, 44]];
  // x, z, w, d, wall, roof, door, twoStorey
  const HOUSES = [[14, -12, 8, 6.5, 0xfff1d6, 0xd9583a, 0x3f7ac0, 0], [28, -12, 8, 6.5, 0xe9f4ff, 0x4a7fd0, 0xc04a4a, 1], [-33, -12, 8, 6.5, 0xfff7cf, 0x4f9e58, 0x8a5a3a, 0],
  [-15, 15, 8, 6.5, 0xffe6e6, 0x8a62d0, 0x3f8a6a, 1], [15, 13, 8, 6.5, 0xeefbe8, 0xe09a30, 0x3f6ac0, 0], [-29, 13, 8, 6.5, 0xf5ecff, 0xc8486a, 0x7a5234, 0]];
  const PATHS = [[0, -80, 0, 50, 5], [-50, 0, 50, 0, 5], [-18, 0, -18, -5, 4], [0, 24, 5, 24, 3], [22, 0, 30, 13, 3.5], [-50, 0, -42, 18, 3.5], [50, 0, 42, -22, 3.5], [-18, -22, -38, -30, 3], [0, -22, -18, -22, 3]];

  // Paint into the existing maps while they are being built. No extra ground meshes or passes.
  const TAU = Math.PI * 2;
  function spot(ctx, x, y, w, h, color, inner = 0) {
    ctx.save(); ctx.translate(x, y); ctx.scale(w, h);
    const g = ctx.createRadialGradient(0, 0, inner, 0, 0, 1);
    g.addColorStop(0, color); g.addColorStop(1, 'transparent');
    ctx.fillStyle = g; ctx.fillRect(-1, -1, 2, 2); ctx.restore();
  }
  function lawn(ctx, base) {
    const s = ctx.canvas.width, area = s * s / (2048 * 2048);
    ctx.fillStyle = base; ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 310 * area; i++) {
      const r = rand(48, 172);
      spot(ctx, rand(0, s), rand(0, s), r, r * 0.82, i % 2 ? 'rgba(229,245,126,.4)' : 'rgba(18,144,132,.38)');
    }
    // Group related strokes into a single path. Forked blades, tiny daisies and patches of clover.
    const ink = ['rgba(24,134,100,.34)', 'rgba(219,249,146,.50)', 'rgba(45,166,114,.38)'];
    for (const tint of ink) {
      ctx.fillStyle = tint;
      const step = 256;
      for (let X = 0; X < s; X += step) for (let Y = 0; Y < s; Y += step) {
        ctx.beginPath();
        for (let i = 0; i < 55; i++) {
          const x = X + rand(0, step), y = Y + rand(0, step), r = rand(2.8, 6);
          ctx.moveTo(x - r, y - r * 0.7); ctx.lineTo(x, y - r * 0.36); ctx.lineTo(x + r * 0.6, y - r);
          ctx.lineTo(x + 0.8, y); ctx.lineTo(x - 1.4, y);
        }
        ctx.fill();
      }
    }
    for (let i = 0; i < 900 * area; i++) {
      const x = rand(0, s), y = rand(0, s);
      ctx.fillStyle = i % 3 ? '#b0df78' : '#fff3b0';
      ctx.fillRect(x, y, 3, 2); ctx.fillRect(x - 3, y + 3, 2, 2); ctx.fillRect(x + 4, y + 4, 2, 2);
    }
  }
  function plaza(ctx, x, z, k) {
    ctx.save(); ctx.translate(x, z); ctx.scale(k, k); ctx.lineCap = 'butt';
    const disc = (r, color) => {
      ctx.fillStyle = color; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
    };
    const polygon = (color, ...points) => {
      ctx.beginPath(); ctx.moveTo(points[0], points[1]);
      for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
      ctx.fillStyle = color; ctx.fill();
    };
    const repeat = (n, draw) => {
      ctx.save();
      for (let i = 0; i < n; i++) { draw(i); ctx.rotate(TAU / n); }
      ctx.restore();
    };
    // Stagger joints between courses. Keep a warm cream border between the jade inlay and lawn.
    const stone = ['#f8dfb3', '#ffeac4', '#f9d9ad', '#ffe7bd', '#f7d7a7', '#ffeac4', '#ffe2af'];
    disc(10.05, '#af795b'); disc(9.94, '#ffedce'); disc(9.79, '#c89a79');
    for (const [r, w, n] of [[9.41, 0.67, 44], [8.47, 1.03, 36], [7.28, 1.18, 32], [6.01, 1.14, 28], [4.82, 1.04, 22]]) {
      ctx.save(); ctx.rotate(Math.PI / n); ctx.lineWidth = w;
      repeat(n, i => {
        ctx.strokeStyle = stone[(i + n) % stone.length];
        ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU / n - 0.095 / r); ctx.stroke();
      }); ctx.restore();
    }
    const ring = (radius, width, color) => {
      ctx.lineWidth = width; ctx.strokeStyle = color; ctx.beginPath(); ctx.arc(0, 0, radius, 0, TAU); ctx.stroke();
    };
    ring(8.76, 0.74, '#fff6ce'); ring(8.76, 0.55, '#237982'); ring(8.76, 0.29, '#56bfb1');
    repeat(40, i => {
      if (i % 5) polygon('#fff3be', 8.76, -0.18, 8.92, 0, 8.76, 0.18, 8.6, 0);
      else {
        polygon('#fff3be', 8.14, 0, 8.76, -0.55, 9.38, 0, 8.76, 0.55);
        polygon('#e0774d', 8.35, 0, 8.76, -0.31, 9.17, 0, 8.76, 0.31);
      }
    });
    // Two-tone compass needles under the fountain, alternating long and short.
    repeat(8, i => {
      const r = i % 2 ? 6.25 : 7.8;
      polygon('#b58155', 2.9, -1.56, r + 0.29, 0, 2.9, 1.56);
      polygon('#fff7d3', 3, -1.38, r + 0.1, 0, 3, 1.38);
      polygon('#f4b950', 3.06, -1.15, r - 0.3, 0, 3.06, 0);
      polygon('#dc8052', 3.06, 1.15, r - 0.3, 0, 3.06, 0);
      ctx.save(); ctx.rotate(Math.PI / 8);
      polygon('#fff9dd', 5.62, 0, 6.63, -0.65, 7.64, 0, 6.63, 0.65);
      polygon('#339091', 5.78, 0, 6.63, -0.49, 7.48, 0, 6.63, 0.49);
      polygon('#6bcbb3', 5.78, 0, 6.63, -0.49, 7.48, 0); ctx.restore();
    });
    disc(3.74, '#fff5ce'); disc(3.57, '#277982'); disc(3.35, '#52b3ae'); disc(3.05, '#ffdb82');
    spot(ctx, -0.28, -0.42, 3.74, 3.65, 'rgba(40,43,79,.47)', 0.64);
    repeat(4, () => {
      ctx.save(); ctx.rotate(Math.PI / 4);
      spot(ctx, 8.29, 0, 0.76, 1.38, 'rgba(56,36,67,.35)', 0.2); ctx.restore();
    });
    repeat(8, () => {
      ctx.save(); ctx.rotate(Math.PI / 8);
      spot(ctx, 10.8, 0, 1, 1, 'rgba(35,54,63,.42)', 0.42); ctx.restore();
    });
    ctx.restore();
  }
  function groundTexture() {
    const c = document.createElement('canvas'); c.width = c.height = 2048;
    const x = c.getContext('2d'), k = 2048 / S, px = v => (v + HALF) * k;
    lawn(x, '#7dce87');
    for (const z of W.zones) if (!z.ring) {
      const g = x.createRadialGradient(px(z.x), px(z.z), z.r * k * 0.8, px(z.x), px(z.z), z.r * k * 1.04); g.addColorStop(0, '#378f69'); g.addColorStop(1, 'rgba(55,143,105,0)');
      x.fillStyle = g; x.beginPath(); x.arc(px(z.x), px(z.z), z.r * k * 1.05, 0, 7); x.fill();
      for (let i = 0; i < 500; i++) { const a = Math.random() * 7, r = Math.sqrt(Math.random()) * z.r; x.fillStyle = i % 2 ? '#237d5a' : '#5cb66b'; x.fillRect(px(z.x + Math.cos(a) * r) - 2, px(z.z + Math.sin(a) * r) - 6, 4, 12); }
    }
    const p = W.POND;
    let g = x.createRadialGradient(px(p.x), px(p.z), p.r * k, px(p.x), px(p.z), (p.r + 3) * k);
    g.addColorStop(0, '#d5a477'); g.addColorStop(0.26, '#ffe3af'); g.addColorStop(0.68, '#efce95'); g.addColorStop(1, 'rgba(239,220,166,0)');
    x.fillStyle = g; x.beginPath(); x.arc(px(p.x), px(p.z), (p.r + 3) * k, 0, TAU); x.fill();
    for (let i = 0; i < 200; i++) {
      const a = rand(0, TAU), r = p.r + rand(0.2, 2.5);
      x.fillStyle = i % 3 ? 'rgba(255,248,210,.62)' : 'rgba(182,114,88,.27)';
      x.beginPath(); x.ellipse(px(p.x + r * Math.cos(a)), px(p.z + r * Math.sin(a)), rand(0.9, 2.5), 1.1, a, 0, TAU); x.fill();
    }
    const paths = PATHS.concat(HOUSES.map(h => [h[0], h[1] + h[3] / 2, h[0], h[1] > 0 ? h[1] + h[3] / 2 + 3 : 0, 2.4]));
    x.lineCap = 'round';
    for (const [extra, color] of [[1, '#70ad74'], [0.72, '#bc895d'], [0.5, '#fff1c9'], [0, '#f1ce9c']]) {
      x.strokeStyle = color;
      for (const q of paths) {
        x.lineWidth = (q[4] + extra) * k; x.beginPath(); x.moveTo(px(q[0]), px(q[1])); x.lineTo(px(q[2]), px(q[3])); x.stroke();
      }
    }
    for (let i = 0; i < 1900; i++) {
      const a = paths[i % paths.length], t = Math.random(), w = a[4] * 0.42;
      x.fillStyle = i % 3 ? 'rgba(196,128,86,.28)' : 'rgba(255,249,211,.65)';
      x.beginPath(); x.ellipse(px(a[0] + (a[2] - a[0]) * t + rand(-w, w)), px(a[1] + (a[3] - a[1]) * t + rand(-w, w)), rand(2, 6), rand(1, 3), 0, 0, TAU); x.fill();
    }
    plaza(x, px(0), px(0), k);
    g = x.createRadialGradient(px(W.FIRE.x), px(W.FIRE.z), 0, px(W.FIRE.x), px(W.FIRE.z), 5 * k); g.addColorStop(0, '#b89468'); g.addColorStop(0.7, '#d8b888'); g.addColorStop(1, 'rgba(216,184,136,0)');
    x.fillStyle = g; x.beginPath(); x.arc(px(W.FIRE.x), px(W.FIRE.z), 5 * k, 0, 7); x.fill();
    const t = new THREE.CanvasTexture(c); t.anisotropy = 4; W.groundCanvas = c; W.groundTex = t; return t;
  }
  // Chalk lines and sunlit marks under the two starting positions, shared by the outdoor arenas.
  function arenaLines(ctx, size, kind) {
    const u = ctx.canvas.width / size, ink = kind === 'hideout' ? '#ff9565' : '#fffadc';
    ctx.save(); ctx.translate(ctx.canvas.width / 2, ctx.canvas.height / 2); ctx.scale(u, u);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    function ring(x, w, h, width, color) {
      ctx.strokeStyle = color; ctx.lineWidth = width;
      ctx.beginPath(); ctx.ellipse(x, 0, w, h, 0, 0, TAU); ctx.stroke();
    }
    spot(ctx, 0, -0.4, 11.4, 7.1, 'rgba(255,244,175,.23)', 0.26);
    ring(0, 11, 6.8, 0.65, 'rgba(35,82,92,.30)');
    ring(0, 11, 6.8, 0.28, ink);
    ctx.setLineDash([0.3, 0.52]); ring(0, 10.48, 6.25, 0.15, ink); ctx.setLineDash([]);
    for (const side of [-1, 1]) {
      const sx = side * 2.4;
      spot(ctx, sx, 0, 1.6, 1.6, 'rgba(255,250,179,.31)', 0.56);
      ring(sx, 1.38, 1.38, 0.095, 'rgba(255,252,214,.8)');
      spot(ctx, sx - 0.045, -0.045, 0.68, 0.56, 'rgba(24,53,76,.45)', 0.23);
      ctx.strokeStyle = 'rgba(255,251,225,.72)'; ctx.lineWidth = 0.16;
      ctx.beginPath(); ctx.moveTo(0, side * 1.24); ctx.lineTo(0, side * 6.73); ctx.stroke();
    }
    spot(ctx, -4.75, -0.95, 0.63, 0.49, 'rgba(27,49,70,.39)', 0.23);
    ring(0, 0.73, 0.73, 0.15, ink);
    ctx.fillStyle = ink; ctx.beginPath();
    for (let i = 0; i < 4; i++) { ctx.lineTo(0, -1.02); ctx.lineTo(0.22, -0.22); ctx.rotate(Math.PI / 2); }
    ctx.fill(); ctx.restore();
  }
  function arenaTexture() {
    const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d');
    lawn(x, '#60be82');
    spot(x, 250, 264, 167, 92, 'rgba(208,233,117,.58)', 0.28);
    // Cool dappled shade around the tree line, keeping the middle clear for the combatants.
    for (let i = 0; i < 18; i++) {
      spot(x, 104 + 18 * i, 170 + 7 * Math.sin(i), 25, 42, 'rgba(18,84,89,.5)', 0.18);
      spot(x, 97 + 18 * i, 324 + 8 * Math.cos(i), 24, 28, 'rgba(12,103,90,.3)');
    }
    for (let i = 0; i < 64; i++) {
      const a = rand(0, TAU), d = rand(1.08, 1.22);
      const px = 256 + Math.cos(a) * 94 * d, py = 256 + Math.sin(a) * 58 * d;
      x.fillStyle = i % 3 ? '#d6ed7f' : '#ffedb5'; x.fillRect(px, py, 1.7, 1.7);
    }
    arenaLines(x, 60, 'meadow'); return new THREE.CanvasTexture(c);
  }
  // A shared watercolour wash. Only the glints and ripples on its surface need to move.
  let waterPaint;
  function pool(parent, x, y, z, r) {
    if (!waterPaint) {
      const c = document.createElement('canvas'); c.width = c.height = 256;
      const ctx = c.getContext('2d'), depth = ctx.createRadialGradient(115, 92, 4, 128, 128, 127);
      for (const [stop, color] of [[0, '#1481af'], [0.54, '#20b6c9'], [0.83, '#56ddcf'], [0.98, '#9bf4dc'], [1, '#d0fff2']]) depth.addColorStop(stop, color);
      ctx.fillStyle = depth; ctx.fillRect(0, 0, 256, 256);
      ctx.lineCap = 'round';
      for (let i = 0; i < 190; i++) {
        const x0 = rand(0, 256), y0 = rand(0, 256), w = rand(2, 15);
        ctx.strokeStyle = i % 4 ? 'rgba(200,255,248,.35)' : 'rgba(14,124,174,.25)';
        ctx.lineWidth = rand(0.6, 2.8);
        ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(x0 + w / 2, y0 - 2.2, x0 + w, y0); ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(239,255,249,.8)'; ctx.lineWidth = 1.4;
      for (let i = 0; i < 14; i++) {
        const a = i * TAU / 14;
        ctx.beginPath(); ctx.arc(128, 128, 119, a, a + rand(0.08, 0.34)); ctx.stroke();
      }
      waterPaint = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c) });
    }
    return P(parent, 'disc', waterPaint, [x, y, z], r, [-Math.PI / 2, 0, 0]);
  }

  // ---------- props ----------
  const GREENS = [0x3baf7b, 0x61bf76, 0x2e9977, 0x88d16f, 0x41ab88], PINES = [0x228273, 0x30926d, 0x296f65], PINKS = [0xffa5ad, 0xffc7bb, 0xe9809b];
  // Bake a warm crown and a cool underside into each leaf cluster. Only one source geometry per tint.
  const canopy = new Map();
  function leaves(tint) {
    if (canopy.has(tint)) return canopy.get(tint);
    const geo = TT.G.ico.clone(), p = geo.attributes.position, colors = new Float32Array(p.count * 3);
    const lo = new THREE.Color(tint).multiplyScalar(0.73), hi = new THREE.Color(tint).lerp(new THREE.Color(0xffef94), 0.24);
    lo.b += 0.085;
    const c = new THREE.Color();
    for (let i = 0; i < p.count; i++) c.copy(lo).lerp(hi, 0.5 + 0.5 * p.getY(i)).toArray(colors, i * 3);
    geo.setAttribute('vc', new THREE.BufferAttribute(colors, 3)); canopy.set(tint, geo); return geo;
  }
  W.trees = [];
  function tree(x, z, k, kind, solid) {
    if (solid) W.colliders.push({ x, z, r: 0.55 });
    // A blossom trunk behind the cottage wall used to poke through its window.
    if (kind === 'blossom' && HOUSES.some(h => Math.abs(x - h[0]) < h[2] / 2 && Math.abs(z - h[1]) < h[3] / 2)) return;
    W.trees.push([x, z, k, kind]);
    const g = grp(chunk(x, z), x, W.h(x, z), z); g.rotation.y = rand(0, 6.28);
    if (kind === 'pine') {
      P(g, 'trunk', 0x7a5234, [0, 0.7 * k, 0], [0.26 * k, 1.4 * k, 0.26 * k]);
      const c = pick(PINES); for (let i = 0; i < 3; i++) P(g, 'cone8', i === 2 ? shade(c, 1.18) : c, [0, (1.9 + i * 1.05) * k, 0], [(1.55 - i * 0.38) * k, 1.8 * k, (1.55 - i * 0.38) * k], [0, i, 0]);
    } else {
      P(g, 'trunk', 0x8a5a3a, [0, 0.95 * k, 0], [0.3 * k, 1.9 * k, 0.3 * k]);
      P(g, 'trunk', 0x8a5a3a, [0.35 * k, 1.9 * k, 0.1 * k], [0.12 * k, 0.9 * k, 0.12 * k], [0, 0, -0.8]);
      const c = kind === 'blossom' ? PINKS : GREENS;
      for (const b of [[0, 3.0, 0, 1.5], [0.95, 2.5, 0.3, 1.05], [-0.85, 2.6, -0.4, 1.1], [0.1, 3.95, -0.1, 1.0], [-0.2, 2.5, 0.9, 0.95]]) {
        const tint = pick(c);
        P(g, leaves(tint), tint, [b[0] * k, b[1] * k, b[2] * k], b[3] * k, [rand(-0.15, 0.15), rand(0, 3), rand(-0.15, 0.15)]);
      }
    }
  }
  function bush(x, z, k, berry) {
    const g = grp(chunk(x, z), x, W.h(x, z), z);
    for (let i = 0; i < 3; i++) P(g, 'ico', pick(GREENS), [rand(-0.4, 0.4) * k, rand(0.3, 0.5) * k, rand(-0.3, 0.3) * k], rand(0.45, 0.65) * k, [rand(0, 3), rand(0, 3), 0]);
    if (berry) for (let i = 0; i < 4; i++) P(g, 'sph', berry, [rand(-0.5, 0.5) * k, rand(0.4, 0.8) * k, rand(0.2, 0.5) * k], 0.09);
  }
  function rock(x, z, k) { const g = grp(chunk(x, z), x, W.h(x, z), z); P(g, 'rock', pick([0x9a9aa4, 0x8a8a96, 0xa8a8b0]), [0, 0.25 * k, 0], [k * rand(0.5, 0.8), k * rand(0.35, 0.55), k * rand(0.45, 0.7)], [rand(0, 3), rand(0, 3), 0]); }
  function flowers(x, z, n, spread) {
    const g = grp(chunk(x, z), x, W.h(x, z), z);
    for (let i = 0; i < n; i++) { const fx = rand(-spread, spread), fz = rand(-spread, spread), c = pick([0xff6a8a, 0xffe060, 0xffffff, 0xb08af0, 0xff9a4a]); P(g, 'cyl', 0x4aa84a, [fx, 0.12, fz], [0.015, 0.24, 0.015]); P(g, 'sph', c, [fx, 0.26, fz], [0.08, 0.05, 0.08]); P(g, 'sph', 0xffd23c, [fx, 0.29, fz], 0.03); }
  }
  function lamp(x, z) {
    const g = grp(chunk(x, z), x, W.h(x, z), z);
    P(g, 'cyl', 0x3a4050, [0, 0.15, 0], [0.16, 0.3, 0.16]); P(g, 'cyl', 0x3a4050, [0, 1.5, 0], [0.055, 2.7, 0.055]); P(g, 'box', 0x3a4050, [0, 2.95, 0], [0.4, 0.06, 0.4]); P(g, 'pyr', 0x3a4050, [0, 3.5, 0], [0.34, 0.25, 0.34], [0, 0.785, 0]);
    P(g, 'sph', TT.glow(0xfff0a8), [0, 3.2, 0], 0.17);
    W.colliders.push({ x, z, r: 0.25 });
  }
  function bench(x, z, ry) {
    const g = grp(chunk(x, z), x, W.h(x, z), z); g.rotation.y = ry;
    for (let i = 0; i < 3; i++) P(g, 'box', i === 1 ? 0xdd8a52 : 0xf1a768, [0, 0.45, (i - 1) * 0.18], [1.79, 0.085, 0.163]);
    for (const y of [0.7, 0.93]) P(g, 'box', 0xe69854, [0, y, -0.24], [1.79, 0.18, 0.07]);
    for (const s of [1, -1]) {
      P(g, 'box', 0x345463, [s * 0.7, 0.22, 0], [0.09, 0.45, 0.45]);
      P(g, 'box', 0x345463, [s * 0.7, 0.7, -0.24], [0.1, 0.76, 0.1]);
      P(g, 'sphT', 0xffcc63, [s * 0.7, 1.09, -0.24], 0.069);
    }
    W.colliders.push({ x, z, r: 0.75 });
  }
  function sign(scene, x, z, text) {
    const g = grp(scene, x, W.h(x, z), z);
    P(g, 'cyl', 0x7a5234, [0, 0.6, 0], [0.07, 1.2, 0.07]); P(g, 'box', 0xd8b070, [0, 1.3, 0], [1.9, 0.7, 0.1]); P(g, 'box', 0x7a5234, [0, 1.3, -0.02], [2.02, 0.82, 0.08]);
    TT.bakeDeep(g);
    const l = TT.label(text, 'rgba(0,0,0,0)'); l.material.depthTest = true; l.position.set(0, 1.3, 0.14); l.scale.set(2.2, 0.55, 1); g.add(l);
    l.material.color.setHex(0x5a3a1a);
    W.colliders.push({ x, z, r: 0.4 });
  }
  const smokes = [];
  W.occ = [];
  // buildings fade when the player walks behind them (camera looks from the south)
  function occ(mesh, x, z, w, d, h) { if (!mesh) return; mesh.material = TT.vmat.clone(); W.occ.push({ m: mesh, x, z, w, d, h, o: 1 }); }
  function house(scene, x, z, w, d, wall, roof, door, tall) {
    const g = grp(scene, x, 0, z), H = tall ? 5 : 3.1, B = 0.4, f = d / 2, wood = 0x7a5234;
    P(g, 'box', 0xa4a4ae, [0, B / 2, 0], [w + 0.25, B, d + 0.25]);
    P(g, 'box', wall, [0, B + H / 2, 0], [w, H, d]);
    for (const sx of [1, -1]) for (const sz of [1, -1]) P(g, 'box', wood, [sx * w / 2, B + H / 2, sz * f], [0.24, H, 0.24]);
    P(g, 'box', wood, [0, B + H - 0.1, f], [w, 0.22, 0.14]); P(g, 'box', wood, [0, B + 0.1, f], [w, 0.2, 0.14]);
    if (tall) P(g, 'box', wood, [0, B + 2.55, f], [w, 0.2, 0.14]);
    // gable + roof slabs
    const half = (d + 1.3) / 2, rh = 2.3, ang = Math.atan2(rh, half), L = Math.hypot(rh, half) + 0.15;
    P(g, 'prism', wall, [0, B + H, 0], [w, rh * (d / (d + 1.3)), d]);
    for (const s of [1, -1]) { P(g, 'box', roof, [0, B + H + rh / 2 + 0.06, s * half / 2], [w + 1.1, 0.2, L], [s * ang, 0, 0]); P(g, 'box', shade(roof, 0.82), [0, B + H + 0.03, s * (half - 0.02)], [w + 1.14, 0.16, 0.14]); }
    for (let i = 1; i < 4; i++) for (const s of [1, -1]) P(g, 'box', shade(roof, 0.9), [0, B + H + rh * (1 - i / 4) + 0.17, s * half * i / 4], [w + 1.12, 0.05, 0.1], [s * ang, 0, 0]);
    P(g, 'box', shade(roof, 0.8), [0, B + H + rh + 0.1, 0], [w + 1.16, 0.2, 0.36]);
    for (const s of [1, -1]) P(g, 'sph', 0xfff7e0, [s * (w / 2 + 0.01), B + H + 0.9, 0], [0.05, 0.42, 0.42]);
    // chimney
    const cx = w * 0.27, cz = -d * 0.22, cy = B + H + rh;
    P(g, 'box', 0xb0553c, [cx, cy - 0.3, cz], [0.75, 1.9, 0.75]); P(g, 'box', 0x8a8a94, [cx, cy + 0.7, cz], [0.95, 0.16, 0.95]);
    smokes.push([x + cx, cy + 0.9, z + cz]);
    // door
    P(g, 'box', WHITE, [0, B + 1.15, f + 0.04], [1.55, 2.35, 0.12]); P(g, 'box', door, [0, B + 1.08, f + 0.09], [1.18, 2.1, 0.1]);
    P(g, 'box', 0xbfe8ff, [0, B + 1.65, f + 0.13], [0.6, 0.5, 0.05]); P(g, 'sph', 0xf2c230, [0.42, B + 1.05, f + 0.17], 0.07);
    P(g, 'box', 0xb8b8c2, [0, 0.13, f + 0.65], [2, 0.26, 1.1]); P(g, 'box', 0xc8c8d0, [0, 0.3, f + 0.4], [1.7, 0.2, 0.6]);
    P(g, 'box', roof, [0, B + 2.62, f + 0.5], [2.1, 0.12, 1.05], [0.28, 0, 0]);
    for (const s of [1, -1]) P(g, 'box', wood, [s * 0.95, B + 2.3, f + 0.5], [0.08, 0.08, 0.95], [0.5, 0, 0]);
    P(g, 'sph', TT.glow(0xfff0a8), [1.15, B + 2.0, f + 0.2], 0.11);
    // windows
    const win = (wx, wy, ww, wh) => {
      P(g, 'box', WHITE, [wx, wy, f + 0.04], [ww + 0.25, wh + 0.25, 0.12]); P(g, 'box', 0x83cee7, [wx, wy, f + 0.08], [ww, wh, 0.1]);
      P(g, 'box', 0xd8f2ff, [wx - ww * 0.2, wy + wh * 0.18, f + 0.135], [ww * 0.3, wh * 0.4, 0.02], [0, 0, 0.5]);
      P(g, 'box', WHITE, [wx, wy, f + 0.14], [ww, 0.07, 0.04]); P(g, 'box', WHITE, [wx, wy, f + 0.14], [0.07, wh, 0.04]);
      for (const s of [1, -1]) P(g, 'box', door, [wx + s * (ww / 2 + 0.28), wy, f + 0.08], [0.32, wh + 0.2, 0.08]);
    };
    for (const s of [1, -1]) {
      win(s * w * 0.3, B + 1.75, 1.2, 1.15);
      const bx = s * w * 0.3; P(g, 'box', wood, [bx, B + 0.95, f + 0.22], [1.6, 0.26, 0.34]);
      for (let i = 0; i < 5; i++) { P(g, 'sph', pick([0xff6a8a, 0xffe060, 0xffffff, 0xb08af0]), [bx - 0.6 + i * 0.3, B + 1.16, f + 0.24], 0.11); P(g, 'sph', 0x4aa84a, [bx - 0.45 + i * 0.3, B + 1.1, f + 0.2], 0.1); }
      P(g, 'box', WHITE, [s * (w / 2 + 0.03), B + 1.75, 0], [0.1, 1.3, 1.5]); P(g, 'box', 0x83cee7, [s * (w / 2 + 0.06), B + 1.75, 0], [0.1, 1.05, 1.25]);
    }
    if (tall) for (const q of [-0.3, 0, 0.3]) win(q * w, B + 3.75, 1.0, 1.0);
    // mailbox + bushes
    P(g, 'cyl', wood, [w / 2 - 0.4, 0.5, f + 2.2], [0.06, 1, 0.06]); P(g, 'box', 0xe8402a, [w / 2 - 0.4, 1.05, f + 2.2], [0.3, 0.26, 0.45]);
    occ(TT.bakeDeep(g), x, z, w + 1.2, d + 1.4, B + H + 2.6);
    bush(x - w * 0.42, z + f + 0.9, 0.9, null); bush(x + w * 0.44, z + f + 0.8, 0.8, 0xe8402a);
    W.colliders.push({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2 });
  }

  const topGeo = new THREE.SphereGeometry(1, 14, 7, 0, Math.PI * 2, 0, Math.PI / 2);
  TT.ballModel = s => {
    const g = new THREE.Group();
    P(g, 'sph', WHITE, [0, 0, 0], 0.98); P(g, topGeo, 0xe8402a, [0, 0, 0], 1);
    P(g, 'cyl', 0x23324a, [0, 0, 0], [1.02, 0.12, 1.02]); P(g, 'cyl', 0x23324a, [0, 0, 0.94], [0.3, 0.12, 0.3], [1.57, 0, 0]); P(g, 'sph', WHITE, [0, 0, 0.98], 0.2);
    TT.bakeNode(g, true); g.scale.setScalar(s || 0.25); return g;
  };
  TT.starBall = (n, s) => {
    const g = new THREE.Group();
    P(g, 'sph', new THREE.MeshToonMaterial({ color: 0xffa51f, emissive: 0x7a3a00, gradientMap: TT.grad }), [0, 0, 0], 1);
    P(g, 'sph', new THREE.MeshBasicMaterial({ color: 0xffe9a0, transparent: true, opacity: 0.6 }), [-0.35, 0.4, 0.75], [0.3, 0.2, 0.1]);
    for (let i = 0; i < n; i++) { const a = i / n * 6.283, r = n === 1 ? 0 : 0.36; for (const z of [0.9, -0.9]) P(g, 'sph', TT.glow(0xe01818), [Math.cos(a) * r, Math.sin(a) * r, z], 0.13); }
    g.scale.setScalar(s || 0.32); return g;
  };
  TT.eggModel = () => {
    const g = new THREE.Group();
    P(g, 'sph', 0xfff3dc, [0, 0.3, 0], [0.23, 0.31, 0.23]);
    for (const p of [[0.12, 0.38, 0.17], [-0.15, 0.25, 0.14], [0.02, 0.18, 0.21], [-0.05, 0.5, 0.13], [0.16, 0.2, -0.12], [-0.14, 0.42, -0.12], [0.0, 0.3, -0.21]]) P(g, 'sph', pick([0x6ac8e0, 0xf58ab0, 0x8adc6a]), p, [0.055, 0.065, 0.03]);
    TT.bakeNode(g, true); return g;
  };

  W.build = function* (scene) {
    // ---- sky, clouds, far hills (follow the camera) ----
    const sg = new THREE.SphereGeometry(380, 24, 12), sc = [], top = new THREE.Color(0x428be6), hor = new THREE.Color(0xfff3d9), middle = new THREE.Color(0x78d9f5), tmp = new THREE.Color();
    for (let i = 0; i < sg.attributes.position.count; i++) { const y = sg.attributes.position.getY(i) / 380; tmp.copy(hor).lerp(middle, Math.min(1, Math.max(0, y) * 3.9)).lerp(top, Math.pow(Math.max(0, y), 1.3)); sc.push(tmp.r, tmp.g, tmp.b); }
    sg.setAttribute('color', new THREE.Float32BufferAttribute(sc, 3));
    const back = W.back = new THREE.Group(); scene.add(back);
    back.add(new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false })));
    // Height washes keep the skyline soft, even with shadows disabled. Open peaks and low
    // detail hills use fewer triangles than the original solid cones and spheres.
    const hazy = color => new THREE.MeshBasicMaterial({ color, fog: false, vertexColors: true });
    const peak = new THREE.ConeGeometry(1, 1, 9, 3, true);
    const hill = new THREE.SphereGeometry(1, 12, 7);
    for (const geo of [peak, hill]) {
      const p = geo.attributes.position, colors = new Float32Array(p.count * 3);
      for (let i = 0; i < p.count; i++) {
        const h = p.getY(i);
        if (geo === peak) {
          const y = h === 0.5 ? 1 : h > 0 ? 0.77 + Math.sin(i * TAU / 3) * 0.055 : h > -0.5 ? 0.67 + Math.sin((i - 10) * TAU / 3) * 0.055 : 0;
          const v = (1 - y) / (0.5 - h || 1);
          p.setXYZ(i, p.getX(i) * v, y - 0.5, p.getZ(i) * v);
          tmp.setHex(h > 0 ? 0xfff8ec : h > -0.5 ? 0x86accb : 0xc4e9e2);
        } else tmp.setHex(0xb0ddd0).lerp(new THREE.Color(0x6db7ae), Math.max(0, h));
        tmp.toArray(colors, i * 3);
      }
      geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    }
    for (let i = 0; i < 16; i++) {
      const a = i / 16 * TAU + rand(-0.1, 0.1), r = rand(230, 270);
      P(back, peak, hazy(pick([0xe9efff, 0xfcfbff, 0xdfe7ff])), [Math.cos(a) * r, 26, Math.sin(a) * r],
        [rand(45, 75), rand(60, 105), rand(45, 75)]);
    }
    for (let i = 0; i < 22; i++) {
      const a = i / 22 * TAU + rand(-0.1, 0.1), r = rand(150, 185);
      P(back, hill, hazy(pick([0xe1fff0, 0xfffdee, 0xe4f3ff])), [Math.cos(a) * r, -4, Math.sin(a) * r],
        [rand(40, 70), rand(18, 34), rand(40, 70)]);
    }
    const clouds = W.clouds = new THREE.Group(); back.add(clouds);
    const cloudPaint = hazy(0xffffff);
    for (let i = 0; i < 11; i++) {
      const a = i / 11 * TAU + rand(-0.2, 0.2), r = rand(140, 240);
      const g = grp(clouds, Math.cos(a) * r, rand(41, 88), Math.sin(a) * r), k = rand(7, 13);
      for (let j = 0; j < 5; j++) P(g, 'sphM', 0xfffcf0, [(j - 2) * k * 0.8, rand(-0.1, 0.25) * k, rand(-0.3, 0.3) * k], [k * rand(0.8, 1.2), k * rand(0.5, 0.7), k * rand(0.7, 1)]);
      const mesh = TT.bakeDeep(g);
      mesh.material = cloudPaint; mesh.castShadow = false;
      const { color, position } = mesh.geometry.attributes;
      for (let j = 0; j < color.count; j++) {
        const h = TT.clamp(0.55 + position.getY(j) / k, 0, 1);
        color.setXYZ(j, 0.81 + 0.19 * h, 0.91 + 0.09 * h, 1 - 0.045 * h);
      }
    }
    // ---- ground ----
    // Cut out the City road where it enters the north gate. Keep the lawn's
    // original texture coordinates so the paths still line up with the buildings.
    const cityHalf = 56, gate = -CITY.z - cityHalf;
    const outline = [[-HALF, -HALF], [HALF, -HALF], [HALF, HALF], [cityHalf, HALF],
      [cityHalf, gate], [-cityHalf, gate], [-cityHalf, HALF], [-HALF, HALF]];
    const townFloor = new THREE.ShapeGeometry(new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y))));
    const { position, uv } = townFloor.attributes;
    for (let i = 0; i < position.count; i++) uv.setXY(i, position.getX(i) / S + 0.5, position.getY(i) / S + 0.5);
    const gm = new THREE.Mesh(townFloor, new THREE.MeshLambertMaterial({ map: groundTexture() }));
    gm.rotation.x = -Math.PI / 2; gm.receiveShadow = true; scene.add(gm);
    const outer = new THREE.Mesh(new THREE.PlaneGeometry(700, 700), new THREE.MeshLambertMaterial({ color: 0x6fbe82 }));
    outer.rotation.x = -Math.PI / 2; outer.position.y = -0.8; scene.add(outer);

    yield 'Building houses';
    // ---- buildings ----
    for (const h of HOUSES) house(scene, ...h);
    { // Poke Center
      const g = grp(scene, -18, 0, -10);
      P(g, 'box', 0xa4a4ae, [0, 0.2, 0], [10.3, 0.4, 8.3]); P(g, 'box', 0xfafafa, [0, 2.2, 0], [10, 3.6, 8]);
      P(g, 'box', 0xe2382e, [0, 1.0, 4.03], [10.04, 0.5, 0.06]); P(g, 'box', 0xe2382e, [0, 4.3, 0], [10.9, 0.7, 8.9]); P(g, 'cyl', 0xe2382e, [0, 4.7, 0], [5.2, 0.9, 4.2]); P(g, 'cyl', 0xfafafa, [0, 5.2, 0], [3.4, 0.25, 2.7]);
      P(g, 'box', 0x5a6a7a, [0, 1.6, 4.04], [2.7, 2.6, 0.12]); for (const s of [1, -1]) P(g, 'box', 0xa8e4ff, [s * 0.62, 1.55, 4.1], [1.1, 2.3, 0.06]);
      P(g, 'box', 0xe2382e, [0, 3.15, 4.6], [3.4, 0.16, 1.3]); for (const s of [1, -1]) P(g, 'cyl', 0xd8d8e0, [s * 1.5, 1.75, 5.1], [0.09, 2.7, 0.09]);
      for (const s of [1, -1]) { P(g, 'box', 0x5a6a7a, [s * 3.4, 2.3, 4.03], [2.1, 1.5, 0.1]); P(g, 'box', 0xa8e4ff, [s * 3.4, 2.3, 4.07], [1.85, 1.25, 0.08]); P(g, 'box', 0xfafafa, [s * 3.4, 2.3, 4.12], [0.07, 1.25, 0.04]); P(g, 'box', 0xc89b5a, [s * 3.4, 0.65, 4.4], [2, 0.5, 0.5]); for (let i = 0; i < 4; i++) P(g, 'ico', pick(GREENS), [s * 3.4 - 0.7 + i * 0.47, 1.05, 4.4], 0.3); }
      P(g, 'box', 0xb8b8c2, [0, 0.2, 4.7], [3.2, 0.4, 1.4]);
      occ(TT.bakeDeep(g), -18, -10, 11, 9, 5.8);
      const b = TT.ballModel(0.85); b.position.set(0, 4.15, 4.45); g.add(b);
      W.colliders.push({ x0: -23, x1: -13, z0: -14, z1: -6 });
      sign(scene, -13.5, -4.4, 'Poké Center');
    }
    { // Lab
      const g = grp(scene, 0, 0, -31);
      P(g, 'box', 0xa4a4ae, [0, 0.2, 0], [15.3, 0.4, 9.3]); P(g, 'box', 0xeef2f6, [0, 2.4, 0], [15, 4, 9]);
      P(g, 'box', 0x5a7ab8, [0, 4.6, 0], [15.8, 0.5, 9.8]); P(g, 'box', 0xeef2f6, [0, 5.0, 0], [14, 0.4, 8]);
      P(g, 'cyl', 0xdfe6ee, [-3.5, 5.6, -0.5], [2.6, 1, 2.6]); P(g, 'sph', 0x8ab8e8, [-3.5, 6.1, -0.5], [2.5, 2.1, 2.5]); P(g, 'box', 0x3a4a6a, [-3.5, 7.4, 0.6], [0.7, 1.6, 2.4], [0.7, 0, 0]);
      P(g, 'cyl', 0xeef2f6, [5.6, 3.6, -1], [1.6, 7.2, 1.6]); P(g, 'cone', 0x5a7ab8, [5.6, 8.2, -1], [2, 2.2, 2]); P(g, 'cyl', 0x8a8a94, [5.6, 9.8, -1], [0.04, 1.4, 0.04]); P(g, 'sph', 0xe2382e, [5.6, 10.5, -1], 0.14);
      for (const y of [2.2, 4.4, 6]) P(g, 'box', 0xa8e4ff, [5.6, y, 0.58], [0.8, 0.9, 0.1]);
      P(g, 'box', 0x5a6a7a, [0, 1.6, 4.54], [2.3, 2.6, 0.12]); P(g, 'box', 0x6a5a48, [0, 1.5, 4.6], [1.9, 2.3, 0.08]); P(g, 'sph', 0xf2c230, [0.7, 1.5, 4.68], 0.08);
      P(g, 'box', 0x5a7ab8, [0, 3.1, 5], [3, 0.14, 1.1]); for (const s of [1, -1]) P(g, 'cyl', 0xd8d8e0, [s * 1.3, 1.7, 5.4], [0.09, 2.7, 0.09]);
      for (const s of [1, -1]) for (const q of [2.9, 5.6]) { if (s > 0 && q > 5) continue; P(g, 'box', 0x5a6a7a, [s * q, 2.5, 4.53], [2, 1.9, 0.1]); P(g, 'box', 0xa8e4ff, [s * q, 2.5, 4.57], [1.75, 1.65, 0.08]); P(g, 'box', 0xeef2f6, [s * q, 2.5, 4.62], [1.75, 0.07, 0.04]); P(g, 'box', 0xeef2f6, [s * q, 2.5, 4.62], [0.07, 1.65, 0.04]); }
      P(g, 'box', 0xb8b8c2, [0, 0.13, 5.4], [3.6, 0.26, 1.8]); P(g, 'box', 0xc8c8d0, [0, 0.3, 5.0], [3, 0.2, 1]);
      occ(TT.bakeDeep(g), 0, -31, 16, 10, 9);
      W.colliders.push({ x0: -7.5, x1: 7.5, z0: -35.5, z1: -26.5 });
      sign(scene, -4.5, -24.5, 'Pokémon Lab');
    }
    { // fountain
      const g = grp(scene), ivory = 0xfff0d5, amber = 0xffbe57, jade = 0x36acb0;
      const drum = new THREE.CylinderGeometry(1, 1, 1, 24);
      const tier = (radius, y, height, color) => P(g, drum, color, [0, y, 0], [radius, height, radius]);
      tier(2.75, 0.09, 0.18, 0xdba37b); tier(2.58, 0.33, 0.39, jade);
      tier(2.62, 0.24, 0.075, amber); tier(2.62, 0.5, 0.06, amber); tier(2.72, 0.61, 0.16, ivory);
      tier(0.59, 0.79, 0.2, ivory); tier(0.41, 1.08, 0.51, jade); tier(0.46, 0.93, 0.08, amber);
      P(g, TT.taper(1.04, 0.44, 0.25), 0xffd7a7, [0, 1.36, 0]);
      tier(1.15, 1.53, 0.15, ivory); tier(0.22, 1.9, 0.74, jade); tier(0.29, 1.73, 0.1, amber);
      tier(0.4, 2.25, 0.12, ivory); tier(0.36, 2.34, 0.07, amber);
      // One parabolic jet, repeated around the rim and baked into the stonework.
      const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(0.83, 1.61, 0), new THREE.Vector3(1.47, 2.8, 0), new THREE.Vector3(2.11, 0.71, 0));
      const jet = new THREE.TubeGeometry(curve, 10, 0.038, 4, false), paths = [];
      for (let i = 0; i < 8; i++) {
        const a = (i + 0.5) * TAU / 8, dx = Math.cos(a), dz = Math.sin(a);
        P(g, jet, 0x8df3ff, [0, 0, 0], 1, [0, -a, 0]);
        P(g, 'sphS', amber, [dx * 2.56, 0.72, dz * 2.56], 0.145);
        P(g, 'sphS', 0xd5fffd, [dx * 2.11, 0.71, dz * 2.11], [0.17, 0.08, 0.17]);
        paths.push([dx, dz]);
      }
      TT.bakeDeep(g);
      pool(g, 0, 0.708, 0, 2.36); pool(g, 0, 1.615, 0, 0.98);
      const b = TT.ballModel(0.5); b.position.y = 2.83; g.add(b);
      // Moving highlights and rebounds share a single draw call.
      const sparkle = document.createElement('canvas'); sparkle.width = sparkle.height = 32;
      const ink = sparkle.getContext('2d'); spot(ink, 16, 16, 16, 16, '#e8ffff', 0.36);
      const drops = new THREE.BufferGeometry(), data = new Float32Array(paths.length * 5 * 3);
      drops.setAttribute('position', new THREE.BufferAttribute(data, 3));
      const spray = new THREE.Points(drops, new THREE.PointsMaterial({ size: 0.34, map: new THREE.CanvasTexture(sparkle), transparent: true, depthWrite: false }));
      drops.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.25, 0), 2.8); g.add(spray);
      const v = new THREE.Vector3();
      W.anim.push(t => {
        b.rotation.y = t * 0.76;
        for (let i = 0; i < paths.length; i++) {
          const [dx, dz] = paths[i];
          for (let j = 0; j < 5; j++) {
            const q = (t * 1.28 + i * 0.37 + j * 0.4) % 1, o = (5 * i + j) * 3;
            if (j < 3) {
              curve.getPoint(q, v); data[o] = v.x * dx; data[o + 1] = v.y; data[o + 2] = v.x * dz;
            } else {
              const side = (j === 3 ? 1 : -1) * 0.17 * q;
              data[o] = 2.11 * dx - side * dz; data[o + 1] = 0.71 + 0.9 * q * (1 - q); data[o + 2] = 2.11 * dz + side * dx;
            }
          }
        }
        drops.attributes.position.needsUpdate = true;
      });
      W.colliders.push({ x: 0, z: 0, r: 2.8 });
      for (let i = 0; i < 4; i++) { const a = i * 1.5708 + 0.785; bench(Math.cos(a) * 8.3, Math.sin(a) * 8.3, Math.atan2(-Math.cos(a), -Math.sin(a))); }
    }
    { // market stall
      const x = 6.4, z = -10, g = grp(chunk(x, z), x, 0, z);
      P(g, 'box', 0xb8804a, [0, 0.55, 0], [3, 1.1, 1.3]); for (const sx of [1, -1]) for (const sz of [1, -1]) P(g, 'cyl', 0x7a5234, [sx * 1.45, 1.5, sz * 0.62], [0.06, 3, 0.06]);
      for (let i = 0; i < 6; i++) P(g, 'box', i % 2 ? 0xe2382e : WHITE, [-1.25 + i * 0.5, 3.0, 0.1], [0.5, 0.08, 1.9], [0.25, 0, 0]);
      for (let i = 0; i < 3; i++) { P(g, 'box', 0x9a6a3a, [-0.9 + i * 0.9, 1.2, 0.1], [0.7, 0.22, 0.7]); for (let j = 0; j < 5; j++) P(g, 'sph', [0xe8402a, 0xf2c230, 0x6a8ae0][i], [-0.9 + i * 0.9 + rand(-0.22, 0.22), 1.38, 0.1 + rand(-0.22, 0.22)], 0.11); }
      W.colliders.push({ x0: x - 1.6, x1: x + 1.6, z0: z - 0.8, z1: z + 0.8 });
    }
    { // pond
      const p = W.POND;
      pool(scene, p.x, 0.04, p.z, p.r);
      const rings = [], rgeo = new THREE.RingGeometry(0.946, 1, 28);
      for (let i = 0; i < 4; i++) {
        const r = P(scene, rgeo, new THREE.MeshBasicMaterial({ color: 0xf3ffef, transparent: true, depthWrite: false }),
          [p.x + rand(-4.5, 4.5), 0.059, p.z + rand(-4.5, 4.5)], 1, [-Math.PI / 2, 0, 0]);
        rings.push(r);
      }
      const glints = [], shine = new THREE.Shape();
      shine.moveTo(0, 1); shine.quadraticCurveTo(0.11, 0.11, 1, 0); shine.quadraticCurveTo(0.11, -0.11, 0, -1);
      shine.quadraticCurveTo(-0.11, -0.11, -1, 0); shine.quadraticCurveTo(-0.11, 0.11, 0, 1);
      const star = new THREE.ShapeGeometry(shine, 4);
      for (let i = 0; i < 7; i++) glints.push(P(scene, star, TT.glow(0xfffee1),
        [p.x + rand(-6, 6), 0.06, p.z + rand(-5.5, 5.5)], 0.1, [-Math.PI / 2, 0, 0]));
      W.anim.push(t => {
        rings.forEach((r, i) => {
          const f = (t * 0.32 + i * 0.25) % 1;
          r.scale.setScalar(0.16 + f * 2.2); r.material.opacity = 0.85 * Math.sin(Math.PI * f) * (1 - f);
        });
        glints.forEach((s, i) => {
          const f = Math.max(0, Math.sin(t * 2.3 + i * 4.4));
          s.scale.set(0.09 + f * 0.31, 0.028 + f * f * 0.54, 1);
        });
      });
      const pad = new THREE.CircleGeometry(1, 16, 0.18, TAU - 0.32);
      for (let i = 0; i < 7; i++) {
        const a = i * 0.95, r = rand(2, 7), g = grp(chunk(p.x, p.z), p.x + Math.cos(a) * r, 0, p.z + Math.sin(a) * r);
        g.rotation.y = -a;
        P(g, pad, 0x237b71, [0, 0.063, 0], 0.63, [-Math.PI / 2, 0, 0]);
        P(g, pad, 0x85d86a, [0, 0.081, 0], 0.56, [-Math.PI / 2, 0, 0]);
        if (i % 2) {
          for (let j = 0; j < 6; j++) {
            const b = j * TAU / 6;
            P(g, 'sphT', j % 2 ? 0xff8bb1 : 0xffc9d9, [Math.cos(b) * 0.13, 0.15, Math.sin(b) * 0.13], [0.11, 0.115, 0.11]);
          }
          P(g, 'sphT', 0xffdc5e, [0, 0.246, 0], 0.092);
        }
      }
      const sand = W.groundCanvas.getContext('2d');
      sand.save(); sand.scale(sand.canvas.width / S, sand.canvas.height / S); sand.translate(HALF, HALF);
      spot(sand, p.x - 8.75, p.z - 0.15, 2.95, 1.56, 'rgba(68,56,68,.4)', 0.5);
      for (let i = 0; i < 26; i++) {
        const a = i / 26 * TAU + rand(-0.08, 0.08); if (Math.abs(a - Math.PI) < 0.35) continue;
        const r = p.r + rand(0.1, 0.9);
        if (i % 3 === 0) {
          const x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r, s = rand(0.5, 1);
          rock(x, z, s); spot(sand, x - 0.09, z - 0.1, s * 0.97, s * 0.83, 'rgba(69,58,77,.48)', 0.25);
        } else {
          const g = grp(chunk(p.x, p.z), p.x + Math.cos(a) * (r - 0.5), 0, p.z + Math.sin(a) * (r - 0.5));
          spot(sand, g.position.x - 0.08, g.position.z - 0.11, 0.72, 0.55, 'rgba(78,103,65,.47)', 0.22);
          for (let j = 0; j < 4; j++) {
            const h = rand(0.8, 1.5), rx = rand(-0.25, 0.25), rz = rand(-0.25, 0.25);
            P(g, 'cyl', 0x5aa84a, [rx, h / 2, rz], [0.025, h, 0.025], [rand(-0.1, 0.1), 0, rand(-0.1, 0.1)]);
            if (j % 2) P(g, 'cyl', 0x7a5234, [rx, h, rz], [0.05, 0.28, 0.05]);
          }
        }
      }
      sand.restore();
      const dk = grp(chunk(p.x - 8.5, p.z), p.x - 8.5, 0, p.z);
      for (let i = 0; i < 9; i++) P(dk, 'box', i % 2 ? 0xb08050 : 0xa87646, [-2.1 + i * 0.52, 0.32, 0], [0.48, 0.1, 1.7]);
      for (const sx of [-2, 0, 2]) for (const sz of [1, -1]) P(dk, 'cyl', 0x7a5234, [sx, 0.25, sz * 0.8], [0.1, 0.9, 0.1]);
      W.colliders.push({ x: p.x, z: p.z, r: p.r - 0.3, pond: 1 });
      sign(scene, 23, 14, 'Pond');
    }
    { // campfire + tent
      const f = W.FIRE, g = grp(scene, f.x, 0, f.z);
      for (let i = 0; i < 9; i++) P(g, 'rock', pick([0x9a9aa4, 0x8a8a96]), [Math.cos(i * 0.7) * 0.78, 0.12, Math.sin(i * 0.7) * 0.78], [0.22, 0.16, 0.2], [i, i, 0]);
      for (let i = 0; i < 3; i++) P(g, 'cyl', 0x6a4226, [0, 0.16, 0], [0.09, 1.15, 0.09], [1.3, i * 2.1, 0]);
      TT.bakeDeep(g);
      const fl = P(g, 'cone', TT.glow(0xff7a1a), [0, 0.62, 0], [0.4, 1, 0.4]), fl2 = P(g, 'cone', TT.glow(0xffe060), [0, 0.46, 0], [0.23, 0.6, 0.23]);
      const sparks = []; for (let i = 0; i < 5; i++) sparks.push(P(g, 'sph', TT.glow(0xffc040), [0, 0, 0], 0.045));
      W.anim.push(t => { fl.scale.y = 1 + Math.sin(t * 13) * 0.18; fl2.scale.y = 0.6 + Math.sin(t * 17 + 1) * 0.14; fl.rotation.y = t * 3; sparks.forEach((s, i) => { const k = (t * 0.6 + i * 0.2) % 1; s.position.set(Math.sin(i * 2.4 + k * 3) * 0.3, 0.6 + k * 2, Math.cos(i * 1.7 + k * 2) * 0.3); s.scale.setScalar(0.05 * (1 - k)); }); });
      const tx = f.x + 4.5, tz = f.z + 2, tg = grp(chunk(tx, tz), tx, 0, tz); tg.rotation.y = -0.6;
      P(tg, 'prism', 0xe8a030, [0, 0, 0], [3.4, 2.1, 3]); P(tg, 'prism', 0x7a4a2a, [0.02, 0, 0], [3.42, 1.5, 1.5]); P(tg, 'box', 0xf5e6b8, [0, 2.08, 0], [3.5, 0.08, 0.16]);
      W.colliders.push({ x: f.x, z: f.z, r: 0.95 }, { x: tx, z: tz, r: 1.9 });
      for (const a of [2.2, 3.6]) { const lg = grp(chunk(f.x, f.z), f.x + Math.cos(a) * 2.3, 0, f.z + Math.sin(a) * 2.3); lg.rotation.y = -a + 1.57; P(lg, 'cyl', 0x9a6a3a, [0, 0.24, 0], [0.25, 1.6, 0.25], [0, 0, 1.57]); for (const s of [1, -1]) P(lg, 'cyl', 0xe0b880, [s * 0.81, 0.24, 0], [0.2, 0.02, 0.2], [0, 0, 1.57]); }
      sign(scene, 1.5, 24.5, 'Campfire');
    }
    { // nest
      const n = W.NEST, g = grp(chunk(n.x, n.z), n.x, 0, n.z);
      for (let i = 0; i < 14; i++) P(g, 'cyl', i % 2 ? 0x9a7a4a : 0xb89058, [Math.cos(i * 0.45) * 0.72, 0.13 + (i % 3) * 0.05, Math.sin(i * 0.45) * 0.72], [0.07, 0.75, 0.07], [1.5, -i * 0.45, 0.2]);
      P(g, 'cyl', 0xc8a868, [0, 0.07, 0], [0.7, 0.12, 0.7]);
    }
    { // north gate
      const g = grp(scene, 0, 0, -57);
      for (const s of [1, -1]) { P(g, 'box', 0xcfcfd8, [s * 4.2, 2.2, 0], [1.4, 4.4, 1.4]); P(g, 'box', 0xb8b8c2, [s * 4.2, 0.3, 0], [1.8, 0.6, 1.8]); P(g, 'pyr', 0x5a7ab8, [s * 4.2, 5.1, 0], [1.3, 1.4, 1.3], [0, 0.785, 0]); }
      P(g, 'box', 0x5a7ab8, [0, 4.5, 0], [8.6, 0.7, 0.9]); P(g, 'box', 0xfff7e0, [0, 4.5, 0.48], [5, 0.45, 0.05]);
      for (const s of [1, -1]) P(g, 'cyl', 0x8a8a94, [s * 3.3, 0.6, 0.5], [0.09, 1.2, 0.09]);
      TT.bakeDeep(g);
      const bar = W.gateBar = grp(scene, 0, 0, -57);
      for (let i = 0; i < 6; i++) P(bar, 'box', i % 2 ? 0xe2382e : 0xffd23c, [-2.75 + i * 1.1, 1.05, 0.5], [1.1, 0.24, 0.2]);
      TT.bakeDeep(bar);
      const l = TT.label('THE CITY', 'rgba(0,0,0,0)'); l.material.depthTest = true; l.material.color.setHex(0x2a3a6a); l.position.set(0, 4.5, 0.6); l.scale.set(4.4, 1.1, 1); g.add(l);
      W.gateCol = { x0: -4.6, x1: 4.6, z0: -58.6, z1: -56.4 }; W.colliders.push(W.gateCol);
      sign(scene, -5.4, -52, 'To the City ➜');
    }

    yield 'Planting trees and flowers';
    // ---- lamps, planters, fence ----
    for (const v of [-42, -26, 26, 42]) { lamp(v, 3.6); lamp(-3.6, v); }
    for (let i = 0; i < 8; i++) {
      const a = i * 0.785 + 0.39, x = Math.cos(a) * 10.8, z = Math.sin(a) * 10.8;
      if (Math.abs(x) < 3.5 || Math.abs(z) < 3.5) continue;
      const g = grp(chunk(x, z), x, 0, z);
      P(g, TT.taper(0.57, 0.4, 0.5), 0x349794, [0, 0.25, 0]);
      P(g, 'cyl', 0xffbe57, [0, 0.36, 0], [0.55, 0.055, 0.55]);
      P(g, 'cyl', 0xffedcd, [0, 0.5, 0], [0.61, 0.115, 0.61]);
      P(g, 'ico', 0x479661, [0, 0.57, 0], [0.54, 0.29, 0.54]);
      for (let j = 0; j < 6; j++) {
        const col = [0xff6986, 0xfff4dc, 0xffa859, 0xff7183, 0xfff4dc, 0xff7197][j];
        const ang = j * TAU / 5, r = j === 5 ? 0 : 0.365;
        const flower = grp(g, r * Math.cos(ang), j === 5 ? 0.895 : 0.74, r * Math.sin(ang));
        flower.rotation.order = 'YXZ'; flower.rotation.y = Math.PI / 2 - ang; flower.rotation.x = j === 5 ? 0.15 : 0.78;
        for (let l = 0; l < 5; l++) P(flower, 'sphT', col, [Math.cos(l * TAU / 5) * 0.11, 0, Math.sin(l * TAU / 5) * 0.11], [0.101, 0.063, 0.101]);
        P(flower, 'sphT', 0xffd144, [0, 0.054, 0], 0.082);
      }
      W.colliders.push({ x, z, r: 0.7 });
    }
    const F = LIM + 1.4;
    for (let i = -F; i <= F + 0.01; i += 2.4) for (const [x, z, ry] of [[i, -F, 0], [i, F, 0], [-F, i, 1.5708], [F, i, 1.5708]]) {
      if (z === -F && Math.abs(x) < 5.2) continue;
      const g = grp(chunk(x, z), x, 0, z); g.rotation.y = ry;
      P(g, 'box', 0xd8b070, [0, 0.6, 0], [0.2, 1.2, 0.2]); P(g, 'pyr', 0xd8b070, [0, 1.3, 0], [0.16, 0.2, 0.16], [0, 0.785, 0]);
      if (i + 2.4 <= F + 0.01) { P(g, 'box', 0xe8c890, [1.2, 0.85, 0], [2.4, 0.13, 0.09]); P(g, 'box', 0xe8c890, [1.2, 0.45, 0], [2.4, 0.13, 0.09]); }
    }

    // ---- trees, bushes, rocks, flowers ----
    const free = (x, z, m) => {
      if (Math.abs(x) < 4.5 + m && Math.abs(z) < 58) return false; if (Math.abs(z) < 4.5 + m && Math.abs(x) < 54) return false;
      if (Math.hypot(x, z) < 15) return false;
      for (const c of W.colliders) { if (c.r != null) { if (Math.hypot(x - c.x, z - c.z) < c.r + 2.5 + m) return false; } else if (x > c.x0 - 2.5 - m && x < c.x1 + 2.5 + m && z > c.z0 - 2.5 - m && z < c.z1 + 5 + m) return false; }
      for (const zn of W.zones) if (Math.hypot(x - zn.x, z - zn.z) < zn.r - 2) return false;
      if (Math.hypot(x - W.FIRE.x, z - W.FIRE.z) < 8) return false;
      if (Math.hypot(x - W.STARSPOT.x, z - W.STARSPOT.z) < 2.5) return false;
      for (const q of PATHS) { const dx = q[2] - q[0], dz = q[3] - q[1], t = TT.clamp(((x - q[0]) * dx + (z - q[1]) * dz) / (dx * dx + dz * dz), 0, 1); if (Math.hypot(x - q[0] - dx * t, z - q[1] - dz * t) < q[4] / 2 + 1.5 + m) return false; }
      return true;
    };
    for (const [x, z] of [[11, 11], [-11, 11], [11, -11.5], [-11, -11], [6, -18], [-6, 18]]) { tree(x, z, 0.85, 'blossom', true); }
    for (let i = 0; i < 80; i++) { const x = rand(-54, 54), z = rand(-54, 54); if (free(x, z, 0)) tree(x, z, rand(0.75, 1.05), Math.random() < 0.3 ? 'pine' : 'leaf', true); }
    for (const a of [0.3, 1.5, 4.8, 5.6]) tree(W.STARSPOT.x + Math.cos(a) * 3.2, W.STARSPOT.z + Math.sin(a) * 3.2, 1.15, 'leaf', true);
    for (let r = 0; r < 3; r++) for (let i = -70; i <= 70; i += 4.4) {
      const o = LIM + 4.5 + r * 4.6, j = () => rand(-1.3, 1.3);
      for (const [x, z] of [[i + j(), -o + j()], [i + j(), o + j()], [-o + j(), i + j()], [o + j(), i + j()]]) { if (z < -LIM && Math.abs(x) < 6) continue; tree(x, z, rand(1.1, 1.7), Math.random() < 0.55 ? 'pine' : 'leaf'); }
    }
    for (let i = 0; i < 60; i++) { const x = rand(-55, 55), z = rand(-55, 55); if (free(x, z, -0.8)) { if (i % 3) bush(x, z, rand(0.7, 1.2), i % 4 ? null : pick([0xe8402a, 0x6a8ae0])); else rock(x, z, rand(0.6, 1.3)); } }
    for (let i = 0; i < 90; i++) { const x = rand(-55, 55), z = rand(-55, 55); if (free(x, z, -1.6)) flowers(x, z, 5, 0.9); }
    for (const z of W.zones) if (!z.ring && !z.noGrass) for (let i = 0; i < 150; i++) {
      const a = Math.random() * 7, r = Math.sqrt(Math.random()) * (z.r - 0.5), x = z.x + Math.cos(a) * r, zz = z.z + Math.sin(a) * r, g = grp(chunk(x, zz), x, W.h(x, zz), zz), c = pick([0x24885f, 0x58a96a, 0x327e50]);
      for (let j = 0; j < 3; j++) P(g, 'pyr', c, [rand(-0.2, 0.2), 0.32, rand(-0.2, 0.2)], [0.13, rand(0.55, 0.85), 0.13], [rand(-0.25, 0.25), rand(0, 3), rand(-0.25, 0.25)]);
    }
    // arena scenery
    const A = W.ARENA;
    const ar = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshLambertMaterial({ map: arenaTexture() })); ar.rotation.x = -Math.PI / 2; ar.position.set(A.x, 0.02, A.z); ar.receiveShadow = true; scene.add(ar);
    for (let i = 0; i < 13; i++) tree(A.x - 16 + i * 2.7 + rand(-0.5, 0.5), A.z - 8 - rand(0, 4), rand(1, 1.5), i % 3 ? 'leaf' : 'pine');
    for (let i = 0; i < 10; i++) {
      const x = A.x + rand(-11, 11), z = A.z - rand(5, 7);
      if (i % 2) bush(x, z, rand(0.7, 1.1), i % 4 === 1 ? 0xe8402a : null); else rock(x, z, rand(0.6, 1.2));
      const a = i * TAU / 10 + rand(-0.12, 0.12);
      flowers(A.x + 9.2 * Math.cos(a), A.z + 5.46 * Math.sin(a), 4, 0.7);
    }
    yield 'Building the City';
    buildCity(scene);
    if (W.buildWorld) { yield 'Exploring the Wide World'; yield* W.buildWorld(scene); }
    if (W.buildStages) { yield 'Setting up battle stages'; W.buildStages(scene); }
    yield 'Growing grass';

    // extra ground detail: little grass tufts and pebbles everywhere that is open lawn
    for (let i = 0; i < 700; i++) {
      const x = rand(-56, 56), z = rand(-56, 56); if (!free(x, z, -2.2)) continue;
      const g = grp(chunk(x, z), x, 0, z), c = pick([0x4cb17a, 0x87cb6e, 0x47ab75]);
      if (i % 9 === 0) P(g, 'rock', 0xb4b4bc, [0, 0.05, 0], [rand(0.1, 0.2), 0.08, rand(0.1, 0.18)], [0, rand(0, 3), 0]);
      else for (let j = 0; j < 3; j++) P(g, 'pyr', c, [rand(-0.15, 0.15), 0.14, rand(-0.15, 0.15)], [0.06, rand(0.25, 0.42), 0.06], [rand(-0.35, 0.35), rand(0, 3), rand(-0.35, 0.35)]);
    }
    yield 'Polishing everything';
    for (const k in chunks) { const ch = chunks[k], ak = ch.userData.area, ar = W.areas[ak] || (W.areas[ak] = new THREE.Group()); if (!ar.parent) scene.add(ar); ar.add(ch); const m = TT.bakeDeep(ch); if (m) m.material = TT.swayMat; prune(ch); TT.freeze(ch); }

    // soft shadows painted into the ground under trees and buildings (free on slow tablets)
    {
      const x = W.groundCanvas.getContext('2d'), k = 2048 / S, px = v => (v + HALF) * k;
      for (const t of W.trees) { if (Math.abs(t[0]) > 78 || Math.abs(t[1]) > 78) continue; const X = px(t[0] - 0.55 * t[2]), Y = px(t[1] - 0.65 * t[2]), R = 2.4 * t[2] * k, g = x.createRadialGradient(X, Y, R * 0.15, X, Y, R); g.addColorStop(0, 'rgba(20,62,36,.38)'); g.addColorStop(1, 'rgba(20,62,36,0)'); x.fillStyle = g; x.fillRect(X - R, Y - R, R * 2, R * 2); }
      const rects = HOUSES.map(h => [h[0], h[1], h[2] + 1.1, h[3] + 1.3]).concat([[-18, -10, 11, 9], [0, -31, 16, 10]]);
      x.fillStyle = 'rgba(20,55,34,.07)';
      for (const r of rects) for (let i = 0; i < 6; i++) { const e = i * 0.28; x.beginPath(); (x.roundRect ? x.roundRect(px(r[0] - r[2] / 2 - 0.9 - e), px(r[1] - r[3] / 2 - 1.2 - e), (r[2] + e * 2) * k, (r[3] + e * 2) * k, 10) : x.rect(px(r[0] - r[2] / 2 - 0.9 - e), px(r[1] - r[3] / 2 - 1.2 - e), (r[2] + e * 2) * k, (r[3] + e * 2) * k)); x.fill(); }
      W.groundTex.needsUpdate = true;
    }
    // sun
    { const sm = new THREE.MeshBasicMaterial({ color: 0xfff4c0, fog: false }), hm = new THREE.MeshBasicMaterial({ color: 0xfff4c0, fog: false, transparent: true, opacity: 0.22, depthWrite: false }); P(W.back, 'sph', sm, [130, 250, 170], 14); P(W.back, 'sph', hm, [130, 250, 170], 26); P(W.back, 'sph', hm, [130, 250, 170], 40); }
    // butterflies
    {
      const bf = [];
      for (let i = 0; i < 9; i++) {
        const g = new THREE.Group(), c = new THREE.MeshBasicMaterial({ color: pick([0xffd23c, 0xff8ab0, 0x8ad8ff, 0xffffff, 0xffa040]), side: THREE.DoubleSide }), w = [];
        for (const s of [1, -1]) { const pv = new THREE.Group(); const m = new THREE.Mesh(TT.G.disc, c); m.scale.set(0.13, 0.17, 1); m.position.x = s * 0.12; m.rotation.x = -1.57; pv.add(m); g.add(pv); w.push(pv); }
        scene.add(g); bf.push({ g, w, hx: rand(-45, 45), hz: rand(-45, 45), p: rand(0, 6), r: rand(2, 5) });
      }
      W.anim.push(t => { for (const b of bf) { const a = t * 0.35 + b.p, x = b.hx + Math.sin(a) * b.r + Math.sin(a * 2.3) * 1.2, z = b.hz + Math.cos(a * 1.3) * b.r; b.g.rotation.y = Math.atan2(x - b.g.position.x, z - b.g.position.z); b.g.position.set(x, 1 + Math.sin(t * 1.7 + b.p) * 0.45, z); const f = Math.sin(t * 22 + b.p) * 1.0; b.w[0].rotation.z = f; b.w[1].rotation.z = -f; } });
    }

    // chimney smoke
    const sm = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, depthWrite: false }), puffs = [];
    smokes.filter((s, i) => i % 2 === 0).forEach(s => { for (let i = 0; i < 4; i++) puffs.push({ m: P(scene, 'sphS', sm, s, 0.3), s, o: i / 4 }); });
    W.anim.push(t => { for (const p of puffs) { const k = (t * 0.22 + p.o) % 1; p.m.position.set(p.s[0] + k * 1.6 + Math.sin(k * 5 + p.o * 9) * 0.25, p.s[1] + k * 3.4, p.s[2]); p.m.scale.setScalar(0.25 + k * 0.75); } });

    // pickups
    for (const b of BALLS) { const o = TT.ballModel(0.26); o.position.set(b[0], 0.5, b[1]); scene.add(o); W.pickups.push({ o, x: b[0], z: b[1], t: 0 }); }
    W.anim.push(t => { for (const p of W.pickups) { p.o.rotation.y = t * 2; p.o.position.y = (p.y0 || 0) + 0.55 + Math.sin(t * 3 + p.x) * 0.12; } });
  };

  // ================= THE CITY =================
  W.buildings = [];
  function cityTexture() {
    const c = document.createElement('canvas'); c.width = c.height = 1024; const x = c.getContext('2d'), k = 1024 / 112, px = v => (v + 56) * k, pz = v => (v + 180) * k;
    x.fillStyle = '#80cb89'; x.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 5000; i++) { x.fillStyle = i % 2 ? 'rgba(60,150,60,.4)' : 'rgba(170,235,120,.4)'; x.fillRect(Math.random() * 1024, Math.random() * 1024, 2, rand(4, 8)); }
    const zn = W.zones.find(q => q.name === 'City Park'); let g = x.createRadialGradient(px(zn.x), pz(zn.z), zn.r * k * 0.8, px(zn.x), pz(zn.z), zn.r * k * 1.05); g.addColorStop(0, '#378f69'); g.addColorStop(1, 'rgba(55,143,105,0)'); x.fillStyle = g; x.beginPath(); x.arc(px(zn.x), pz(zn.z), zn.r * k * 1.06, 0, 7); x.fill();
    for (const b of W.buildings) { x.fillStyle = '#d8d8de'; x.fillRect(px(b[0] - b[2] / 2 - 1.2), pz(b[1] - b[3] / 2 - 1.2), (b[2] + 2.4) * k, (b[3] + 4) * k); }
    const roads = [[0, -68, 0, -164, 8], [-52, -100, 52, -100, 7], [-52, -148, 52, -148, 7]];
    x.lineCap = 'butt';
    for (const pass of [0, 1]) for (const r of roads) { x.strokeStyle = pass ? '#65778b' : '#d8d8de'; x.lineWidth = (r[4] + (pass ? 0 : 3.4)) * k; x.beginPath(); x.moveTo(px(r[0]), pz(r[1])); x.lineTo(px(r[2]), pz(r[3])); x.stroke(); }
    x.strokeStyle = '#f2e9a8'; x.lineWidth = 3; x.setLineDash([18, 16]); for (const r of roads) { x.beginPath(); x.moveTo(px(r[0]), pz(r[1])); x.lineTo(px(r[2]), pz(r[3])); x.stroke(); } x.setLineDash([]);
    x.fillStyle = '#f4f4f4'; for (const cz of [-100, -148]) for (const s of [1, -1]) for (let i = -3; i <= 3; i++) { x.fillRect(px(i * 1.05) - 3, pz(cz + s * 5.2) - 9, 6, 18); x.fillRect(px(s * 5.6) - 9, pz(cz + i * 0.9) - 3, 18, 6); }
    x.fillStyle = '#c8bca0'; x.beginPath(); x.arc(px(0), pz(-124), 12.4 * k, 0, 7); x.fill(); x.fillStyle = '#efe4c8'; x.beginPath(); x.arc(px(0), pz(-124), 11.8 * k, 0, 7); x.fill();
    x.strokeStyle = '#d6c8a4'; x.lineWidth = 3; for (const r of [4, 7, 10]) { x.beginPath(); x.arc(px(0), pz(-124), r * k, 0, 7); x.stroke(); } for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283; x.beginPath(); x.moveTo(px(Math.cos(a) * 4), pz(-124 + Math.sin(a) * 4)); x.lineTo(px(Math.cos(a) * 11.8), pz(-124 + Math.sin(a) * 11.8)); x.stroke(); }
    x.strokeStyle = '#ecd49c'; x.lineWidth = 3 * k; x.lineCap = 'round'; x.beginPath(); x.moveTo(px(-12), pz(-124)); x.lineTo(px(-19), pz(-124)); x.stroke();
    W.cityCanvas = c; const t = new THREE.CanvasTexture(c); t.anisotropy = 4; W.cityTex = t; return t;
  }
  function building(scene, x, z, w, d, h, col, o) {
    o = o || {}; const g = grp(scene, x, 0, z), f = d / 2, sh = shade(col, 0.82);
    P(g, 'box', 0x9a9aa4, [0, 0.15, 0], [w + 0.3, 0.3, d + 0.3]); P(g, 'box', col, [0, 0.3 + h / 2, 0], [w, h, d]);
    P(g, 'box', o.shop || sh, [0, 1.65, f + 0.02], [w - 0.3, 2.7, 0.1]);
    P(g, 'box', 0x5a6a7a, [-w * 0.22, 1.55, f + 0.06], [w * 0.4, 1.9, 0.08]); P(g, 'box', 0xa8e4ff, [-w * 0.22, 1.55, f + 0.1], [w * 0.4 - 0.25, 1.65, 0.06]);
    P(g, 'box', 0x5a6a7a, [w * 0.25, 1.4, f + 0.06], [1.6, 2.3, 0.08]); P(g, 'box', 0xa8e4ff, [w * 0.25, 1.35, f + 0.1], [1.3, 2.0, 0.06]); P(g, 'box', 0xb8b8c2, [w * 0.25, 0.2, f + 0.6], [2, 0.3, 1]);
    const n = 6, aw = (w - 0.6) / n; for (let i = 0; i < n; i++) P(g, 'box', i % 2 ? (o.aw || 0xe2382e) : WHITE, [-w / 2 + 0.3 + (i + 0.5) * aw, 3.15, f + 0.65], [aw, 0.08, 1.4], [0.3, 0, 0]);
    const floors = Math.max(0, Math.floor((h - 3.4) / 2.6)), cols = Math.max(2, Math.floor(w / 2.7));
    for (let fl = 0; fl < floors; fl++) for (let c = 0; c < cols; c++) { const wx = -w / 2 + (c + 0.5) * w / cols, wy = 4.9 + fl * 2.6; P(g, 'box', WHITE, [wx, wy, f + 0.03], [1.35, 1.55, 0.1]); P(g, 'box', (fl + c) % 3 ? 0x83cee7 : 0xffe9a0, [wx, wy, f + 0.07], [1.1, 1.3, 0.08]); P(g, 'box', sh, [wx, wy - 0.85, f + 0.12], [1.5, 0.12, 0.2]); }
    for (let fl = 0; fl < floors; fl++) for (const s of [1, -1]) P(g, 'box', 0x83cee7, [s * (w / 2 + 0.03), 4.9 + fl * 2.6, 0], [0.08, 1.3, d * 0.5]);
    P(g, 'box', sh, [0, 0.3 + h + 0.2, 0], [w + 0.35, 0.4, d + 0.35]); P(g, 'box', 0x8a8a94, [w * 0.2, 0.3 + h + 0.85, -d * 0.15], [1.7, 0.9, 1.3]);
    if (o.tank) { P(g, 'cyl', 0x9a6a3a, [-w * 0.22, 0.3 + h + 1.3, 0], [0.9, 1.6, 0.9]); P(g, 'cone', 0x7a5234, [-w * 0.22, 0.3 + h + 2.4, 0], [1, 0.7, 1]); }
    if (o.x) o.x(g, f, h);
    occ(TT.bakeDeep(g), x, z, w + 0.4, d + 0.4, h + 1.2);
    if (o.sign) { const l = TT.label(o.sign, 'rgba(35,50,74,.92)'); l.material.depthTest = true; l.position.set(0, 4.05, f + 1.5); l.scale.set(4, 1, 1); g.add(l); }
    W.colliders.push({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2 }); 
  }
  function buildCity(scene) {
    const B = [[18, -88, 10, 8, 4.6, 0xe9f4ff, { sign: 'Poké Mart', aw: 0x3a8ad8, shop: 0x3a8ad8 }], [36, -88, 9, 8, 8.6, 0xf6d8c0, { tank: 1 }], [-20, -87, 10, 8, 9, 0xd8e8c8, {}], [-38, -88, 9, 8, 6.2, 0xf0d0d8, { aw: 0x9a6ae0 }],
    [20, -113, 9, 8, 8.6, 0xcfe0f4, { aw: 0x2a9a6a }], [38, -113, 9, 8, 11.2, 0xf4e8c0, { tank: 1 }], [22, -136, 10, 8, 6.2, 0xf8d8b0, { aw: 0xf08030 }], [38, -137, 9, 8, 9, 0xd8d0f0, {}],
    [-22, -160, 10, 8, 8.6, 0xf4d0c0, { tank: 1 }], [-40, -161, 9, 8, 6.2, 0xcff0e8, { aw: 0x2a9ab8 }], [26, -160, 9, 8, 6.2, 0xf0e0b8, {}], [43, -162, 8, 8, 9, 0xe0d0c8, { aw: 0xc8486a }]];
    for (const b of B) W.buildings.push(b);
    W.buildings.push([0, -171, 20, 10, 7, 0xf6e8d0, {}]);
    const gm = new THREE.Mesh(new THREE.PlaneGeometry(112, 112), new THREE.MeshLambertMaterial({ map: cityTexture() })); gm.rotation.x = -Math.PI / 2; gm.position.set(0, 0, CITY.z); gm.receiveShadow = true; scene.add(gm);
    for (const b of B) building(scene, ...b);
    building(scene, 0, -171, 20, 10, 7, 0xf6e8d0, { sign: 'CITY GYM', aw: 0xf08030, shop: 0xf08030, x: (g, f, h) => { P(g, 'cyl', 0xf08030, [0, h + 1.2, 0], [7, 1.4, 4.2]); P(g, 'sph', 0x6ac8f8, [0, h + 1.9, 0], [5, 2.4, 3]); for (const s of [1, -1]) { P(g, 'cyl', 0xe2e2ea, [s * 4, 2.2, f + 1.2], [0.35, 4.4, 0.35]); P(g, 'sph', 0x6ac8f8, [s * 4, 4.8, f + 1.2], 0.6); } P(g, 'box', 0xf08030, [0, 4.5, f + 1.2], [9, 0.5, 0.5]); } });
    { const b = TT.ballModel(0.9); b.position.set(0, 6.3, -171 + 5.3); scene.add(b); }
    sign(scene, 11.5, -81, 'Free Poké Balls'); sign(scene, -17.5, -121.5, 'City Park'); sign(scene, 5.6, -74, 'The City');
    { // clock tower plaza
      const g = grp(scene, 0, 0, -124);
      P(g, 'box', 0xc8c8d2, [0, 0.4, 0], [3.2, 0.8, 3.2]); P(g, 'box', 0xe8dcc0, [0, 4.6, 0], [1.8, 7.6, 1.8]); P(g, 'box', 0x8a5a3a, [0, 8.7, 0], [2.3, 1.9, 2.3]); P(g, 'pyr', 0x4a7fd0, [0, 10.6, 0], [1.9, 2, 1.9], [0, 0.785, 0]);
      for (const q of [[0, 1.17, 0], [0, -1.17, Math.PI], [1.17, 0, 1.57], [-1.17, 0, -1.57]]) { P(g, 'cyl', WHITE, [q[0], 8.7, q[1]], [0.75, 0.06, 0.75], [1.57, 0, q[2] === 0 || q[2] === Math.PI ? 0 : 1.57]); }
      P(g, 'box', 0x22222a, [0.0, 8.9, 1.22], [0.07, 0.5, 0.03]); P(g, 'box', 0x22222a, [0.17, 8.7, 1.22], [0.36, 0.07, 0.03]);
      TT.bakeDeep(g); W.colliders.push({ x: 0, z: -124, r: 2.4 });
      for (let i = 0; i < 4; i++) { const a = i * 1.5708 + 0.785; bench(Math.cos(a) * 8.6, -124 + Math.sin(a) * 8.6, Math.atan2(-Math.cos(a), -Math.sin(a))); tree(Math.cos(a) * 13.4, -124 + Math.sin(a) * 13.4, 0.9, 'blossom', true); }
    }
    for (const z of [-78, -90, -110, -138, -158]) for (const s of [1, -1]) { lamp(s * 5.3, z); if (z !== -90) tree(s * 7.2, z - 5, 0.8, 'leaf', true); }
    for (const x of [-40, -24, 24, 40]) { lamp(x, -95.4); lamp(x, -143.4); }
    const cfree = (x, z, m) => {
      if (Math.abs(x) < 7 + m || Math.abs(z + 100) < 6 + m || Math.abs(z + 148) < 6 + m || Math.hypot(x, z + 124) < 15 + m) return false;
      for (const c of W.colliders) { if (c.r != null) { if (Math.hypot(x - c.x, z - c.z) < c.r + 2 + m) return false; } else if (x > c.x0 - 2 - m && x < c.x1 + 2 + m && z > c.z0 - 2 - m && z < c.z1 + 4.5 + m) return false; }
      return true;
    };
    for (let i = 0; i < 60; i++) { const x = rand(-52, 52), z = rand(-175, -72), inPark = Math.hypot(x + 32, z + 124) < 12; if (!inPark && cfree(x, z, 0)) tree(x, z, rand(0.75, 1), Math.random() < 0.25 ? 'pine' : 'leaf', true); }
    for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; if (Math.abs(a) < 0.4 || a > 5.9) continue; tree(-32 + Math.cos(a) * 14.6, -124 + Math.sin(a) * 14.6, 0.95, i % 3 ? 'leaf' : 'blossom', true); }
    for (let i = 0; i < 50; i++) { const x = rand(-52, 52), z = rand(-175, -72); if (cfree(x, z, -0.8)) { if (i % 3) bush(x, z, rand(0.7, 1.1), i % 4 ? null : 0xe8402a); else flowers(x, z, 5, 0.9); } }
    for (let r = 0; r < 2; r++) for (let i = -60; i <= 60; i += 4.6) { const o = 58 + r * 4.4; for (const [x, z] of [[-o + rand(-1, 1), -124 + i * 0.95], [o + rand(-1, 1), -124 + i * 0.95], [i, -181 - r * 4.4 + rand(-1, 1)]]) { if (x > 50 && Math.abs(z + 100) < 6.5) continue; tree(x, z, rand(1.1, 1.6), Math.random() < 0.6 ? 'pine' : 'leaf'); } }
    for (const s of [1, -1]) for (let z = -59; z > -70; z -= 2.4) { const g = grp(chunk(s * 4.6, z), s * 4.6, 0, z); P(g, 'box', 0xd8b070, [0, 0.6, 0], [0.2, 1.2, 0.2]); P(g, 'box', 0xe8c890, [0, 0.85, -1.2], [0.09, 0.13, 2.4]); P(g, 'box', 0xe8c890, [0, 0.45, -1.2], [0.09, 0.13, 2.4]); }
  }

  // colliders are bucketed into a grid so checks stay cheap as the world grows
  let grid = null, gridN = -1, stamp = 0; const GC = 12;
  function gridGet() {
    if (grid && gridN === W.colliders.length) return grid;
    grid = new Map(); gridN = W.colliders.length;
    for (const c of W.colliders) {
      const b = c.r != null ? [c.x - c.r, c.z - c.r, c.x + c.r, c.z + c.r] : [c.x0, c.z0, c.x1, c.z1];
      for (let i = Math.floor(b[0] / GC); i <= Math.floor(b[2] / GC); i++) for (let j = Math.floor(b[1] / GC); j <= Math.floor(b[3] / GC); j++) { const k = i * 100000 + j; let l = grid.get(k); if (!l) grid.set(k, l = []); l.push(c); }
    }
    return grid;
  }
  // push a circle (x,z,r) out of every collider; returns [x,z]
  W.collide = function (x, z, r) {
    const gd = gridGet(); stamp++;
    for (let i = Math.floor((x - r) / GC); i <= Math.floor((x + r) / GC); i++) for (let j = Math.floor((z - r) / GC); j <= Math.floor((z + r) / GC); j++) {
      const l = gd.get(i * 100000 + j); if (!l) continue;
      for (const c of l) {
        if (c._s === stamp) continue; c._s = stamp;
        if (c.r != null) {
          const dx = x - c.x, dz = z - c.z, d = Math.hypot(dx, dz), m = c.r + r;
          if (d < m && d > 0.0001) { x = c.x + dx / d * m; z = c.z + dz / d * m; }
        } else if (x > c.x0 - r && x < c.x1 + r && z > c.z0 - r && z < c.z1 + r) {
          const l2 = x - (c.x0 - r), rr = (c.x1 + r) - x, t = z - (c.z0 - r), b = (c.z1 + r) - z, mn = Math.min(l2, rr, t, b);
          if (mn === l2) x = c.x0 - r; else if (mn === rr) x = c.x1 + r; else if (mn === t) z = c.z0 - r; else z = c.z1 + r;
        }
      }
    }
    if (W.wwCollide && x > CITY.hw && (z < -60 || x > 64)) return W.wwCollide(x, z, r);
    // walkable land: the town square, a short road through the gate, and the City
    if (z >= -LIM) return [TT.clamp(x, -LIM, LIM), Math.min(z, LIM)];
    if (z > CITY.z1) { if (Math.abs(x) <= 3.6) return [x, z]; return z > -63 ? [TT.clamp(x, -LIM, LIM), -LIM] : [TT.clamp(x, -CITY.hw, CITY.hw), CITY.z1]; }
    return [TT.clamp(x, -CITY.hw, CITY.hw), Math.max(z, CITY.z0)];
  };
  W.setGate = open => { W.gateBar.visible = !open; const i = W.colliders.indexOf(W.gateCol); if (open && i >= 0) W.colliders.splice(i, 1); if (!open && i < 0) W.colliders.push(W.gateCol); };
  W.blocked = (x, z, r) => { const p = W.collide(x, z, r); return Math.abs(p[0] - x) > 0.01 || Math.abs(p[1] - z) > 0.01; };
  W.update = (t, cam, px, pz) => {
    W.px = px; W.pz = pz;
    for (const f of W.anim) f(t);
    if (cam) { W.back.position.set(cam.position.x, 0, cam.position.z); W.clouds.rotation.y = t * 0.004; }
    for (const b of W.occ) {
      const gap = b.z - b.d / 2 - pz, hit = px != null && Math.abs(px - b.x) < b.w / 2 + 1 && gap > -0.5 && gap < b.h * 0.95;
      const o = b.o + ((hit ? 0.2 : 1) - b.o) * 0.16;
      if (Math.abs(o - b.o) > 0.001) { b.o = o; b.m.material.opacity = o; const tr = o < 0.98; if (b.m.material.transparent !== tr) { b.m.material.transparent = tr; b.m.material.needsUpdate = true; } }
    }
  };

  W.HOUSES = HOUSES;
  // Build only the surround. A full plane just below the map can share its depth
  // on mobile GPUs. The four quads share the map edges without covering the ground.
  // West/east reach lets neighbouring surrounds meet without overlapping either.
  function groundBorder(size, mapSize, west = size / 2, east = size / 2) {
    const r = size / 2, m = mapSize / 2, geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute([
      -west, -r, 0, east, -r, 0, east, r, 0, -west, r, 0,
      -m, -m, 0, m, -m, 0, m, m, 0, -m, m, 0
    ], 3));
    const faces = [];
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      faces.push(i, j, j + 4, i, j + 4, i + 4);
    }
    geo.setIndex(faces); geo.computeVertexNormals();
    return geo;
  }
  W.H = { groundBorder, lawn, spot, arenaLines, grp, chunk, tree, bush, rock, flowers, lamp, bench, sign, occ, shade };
  // places shown on the map: name, x, z, icon, note, [walk-to x, z]
  W.PLACES = [
    ['Pokémon Lab', 0, -31, '🔬', 'Professor Oak works here.', 0, -24],
    ['Poké Center', -18, -10, '🏥', 'Nurse Joy heals your Pokémon for free.', -18, -3.5],
    ['Fountain Plaza', 0, 0, '⛲', 'The middle of town.', 0, 5],
    ['Market', 6.4, -10, '🍎', 'Fresh berries!', 6.4, -7.5],
    ['West Meadow', -40, 30, '🌿', 'Tall grass: Pidgey, Rattata, Caterpie, Oddish.', -40, 30],
    ['Sunny Grove', 40, -32, '🌳', 'Tall grass: Bulbasaur, Charmander, Eevee.', 40, -32],
    ['North Field', -40, -36, '🌾', 'Tall grass: Rattata, Caterpie, Pidgey.', -40, -36],
    ['Pond', 32, 24, '🎣', 'Psyduck and Squirtle live on the shore.', 21, 17],
    ['Campfire', 5, 27, '🔥', 'Carry an egg here to warm it up.', 3, 23.5],
    ['Egg Nest', -49, 41, '🥚', 'A mystery egg appears here.', -47.5, 39.5],
    ['City Gate', 0, -56, '🚧', 'The road to the City.', 0, -50]
  ];
  W.CITY_PLACES = [
    ['City Gym', 0, -171, '🏟', 'Leader Misty and her Water Pokémon.', 0, -161],
    ['Poké Mart', 18, -88, '🛒', 'Free Poké Balls for young trainers.', 19, -80.5],
    ['City Park', -32, -124, '🌳', 'Growlithe, Jigglypuff, Machop, Magnemite, Fuecoco, Quaxly.', -19, -124],
    ['Clock Plaza', 0, -124, '🕰', 'Gohan hangs out here.', 3, -117],
    ['Nurse Joy', -7, -117, '🏥', 'She heals your Pokémon here too.', -6, -115],
    ['Town Gate', 0, -70, '🚧', 'The road back to Trainer Town.', 0, -73]
  ];

  // townsfolk: [key, model, name, x, z, wanderRadius, lines]
  W.NPCS = [
    ['prof', 'prof', 'Professor Oak', 3.5, -24, 2, []],
    ['nurse', 'nurse', 'Nurse Joy', -16.2, -4.4, 0, []],
    ['guard', 'guard', 'Officer Gus', 3.2, -53, 0, ["Halt! Only trainers who finished Professor Oak's mission may enter the City.", "Catch 3 kinds of Pokémon and show the Professor first.", "I heard seven Dragon Balls are hidden across the world. Three of them are right here in town!"]],
    ['mom', 'mom', 'Mrs. Rosa', 12, -4.5, 4, ["Welcome to Trainer Town, sweetie!", "If your Pokémon get tired, visit Nurse Joy at the Poké Center. The red roof!", "Look for red-and-white Poké Balls on the ground. You need them to catch Pokémon."]],
    ['grandpa', 'grandpa', 'Grandpa Sol', -10, 5, 5, ["Back in my day we walked through tall grass uphill both ways!", "Wild Pokémon live in the dark green tall grass. Walk up to one to battle it.", "Here's a secret: make a wild Pokémon's HP small BEFORE you throw a ball. It's much easier to catch!"]],
    ['kid', 'kid', 'Max', 7, 9, 6, ["Did you know? Water beats Fire, Fire beats Grass, and Grass beats Water!", "Electric moves are super strong against Water and Flying Pokémon!", "When your Pokémon wins battles it levels up. Some Pokémon even EVOLVE!"]],
    ['girl', 'girl', 'Mia', -6, -9, 6, ["I saw a mysterious egg in a nest! It's in the far corner of the West Meadow.", "Eggs need to be warm to hatch. I bet the campfire would work!", "I wonder what Pokémon is inside an egg? It's always a surprise!"]],
    ['fisher', 'fisher', 'Fisher Finn', 21.5, 21, 0, ["Shhh... the Psyduck get a headache when it's loud.", "Squirtle and Psyduck live around this pond.", "Something shiny is hiding in the trees behind the pond... I can't reach it."]],
    ['gohan', 'gohan', 'Gohan', 5, -119, 0, []],
    ['misty', 'misty', 'Leader Misty', 0, -162.6, 0, []],
    ['clerk', 'clerk', 'Clerk Kim', 20.5, -82.2, 0, []],
    ['nurse', 'nurse', 'Nurse Joy', -7, -117, 0, []],
    ['lady', 'lady', 'Ms. Bloom', -13, -93, 3, ["Welcome to the City! It's much bigger than Trainer Town.", "The Poké Mart gives free Poké Balls to young trainers. Look for the blue awning!", "City Park is full of Pokémon you won't find in town."]],
    ['biz', 'biz', 'Mr. Tanaka', 11, -134, 3, ["I'm late for work! Oh, a trainer? Good luck at the Gym.", "Leader Misty uses Water Pokémon. Grass and Electric moves are super effective!", "The Gym is the big building at the very end of the avenue."]],
    ['kid', 'kid', 'Leo', -16, -126, 2, ["I saw a Growlithe in the park! It's a Fire puppy!", "Jigglypuff sings so sweetly. It makes me sleepy.", "Machop is a Fighting type. Fighting moves are strong against Normal Pokémon!"]],
    ['girl', 'girl', 'Zoe', 9, -113, 3, ["Did you see the boy with the spiky hair in the plaza? He can fly!", "His name is Gohan. He says his dad is the strongest fighter in the world!", "I heard Gohan has a legendary Pokémon. So cool!"]],
    ['grandpa', 'grandpa', 'Ranger Rex', -30, -141, 2, ["I look after City Park. Be kind to the Pokémon!", "Magnemite float around the park. Electric moves don't hurt them much.", "Beyond the City is the Wide World. They say Goku trains there with a legendary dragon."]],
    ['hiker', 'hiker', 'Hiker Hank', 9, 30, 2, ["Ahh, nothing like a warm campfire.", "Carry an egg close to this fire and it will warm right up!", "Watch out for Team Rocket! They're always trying to steal Pokémon. But they always lose. Ha!"]]
  ];
  W.PETS = [['growlithe', 'Growlithe', 8, -112, 5, 'Growl! Growlithe! (It wags its tail.)'], ['jigglypuff', 'Jigglypuff', -10, -131, 4, 'Jiggly! Puff! (It hums a little song.)'], ['eevee', 'Eevee', -4, 6, 6, 'Vee! Eevee! (It wags its fluffy tail.)'], ['psyduck', 'Psyduck', 26, 15.5, 3, 'Psy...? Psy-yi-yi! (It holds its head.)'], ['pidgey', 'Pidgey', 5, -15, 7, 'Pidgey! Pidge! (It flaps happily.)'], ['bulbasaur', 'Bulbasaur', -22, 4, 5, 'Bulba! Bulbasaur! (It smiles at you.)'], ['squirtle', 'Squirtle', 14, 4, 5, 'Squirtle squirt! (It gives you a thumbs up.)']];
})();
