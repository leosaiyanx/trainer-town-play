// world8.js — the Ninja Lagoon: a quiet island with a lily pond full of Froakie, a bamboo grove where Riolu train, and the Mega Tower.
// Like the planets, its scenery is only built while a trainer is there (W.lgLoad / W.lgUnload). Anyone can fly there from the World Map.
(function () {
  const TT = window.TT, P = TT.P, rand = TT.rand, pick = TT.pick, W = TT.World;
  const { grp } = W.H;
  const LG = W.LAGOON = { x0: 3946, x1: 4054, z0: -154, z1: -46, cx: 4000, cz: -100, spawn: [3963, -63] };
  const K = W.LG = { GATE: { x: 3966, z: -66 }, SENSEI: { x: 3972, z: -70 }, POND: { x: 3988, z: -114, r: 10 }, TOWER: { x: 4026, z: -120 }, KEEPER: { x: 4027.8, z: -112 }, GROVE: { x: 4036, z: -68 } };
  const wwP = W.wwCollide;
  W.wwCollide = (x, z, r) => x < 3500 ? wwP(x, z, r) : [TT.clamp(x, LG.x0 + 2, LG.x1 - 2), TT.clamp(z, LG.z0 + 2, LG.z1 - 2)];
  const stP = W.stageAt; W.stageAt = (x, z) => x > 3500 ? 'lagoonB' : stP(x, z);

  W.zones.push(
    { name: 'Lily Lagoon', noGrass: 1, lazy: 'lagoon', x: K.POND.x, z: K.POND.z, r: 17, ring: 11.5, n: 5, lv: [8, 12], pool: ['froakie', 'froakie', 'froakie', 'frogadier', 'poliwag', 'psyduck', 'poliwhirl'], rare: ['greninja', 0.12] },
    { name: 'Bamboo Grove', noGrass: 1, lazy: 'lagoon', x: K.GROVE.x, z: K.GROVE.z, r: 11, n: 4, lv: [9, 13], pool: ['riolu', 'riolu', 'machop', 'treecko', 'pidgeotto', 'eevee'], rare: ['lucario', 0.15] });
  W.LG_NPCS = [['lgsensei', 'grandpa', 'Sensei Hanzo', K.SENSEI.x, K.SENSEI.z, 0, []], ['twkeeper', 'ninja', 'Tower Keeper', K.KEEPER.x, K.KEEPER.z, 0, []]];
  W.LG_PLACES = [
    ['Red Gate', K.GATE.x, K.GATE.z, '⛩️', 'Where trainers land. Sensei Hanzo rests tired Pokémon here.', LG.spawn[0], LG.spawn[1]],
    ['Lily Lagoon', K.POND.x, K.POND.z, '🐸', 'Froakie, Frogadier, Poliwag and Psyduck. Sometimes a Greninja!', K.POND.x - 14, K.POND.z + 4],
    ['Mega Tower', K.TOWER.x, K.TOWER.z, '🗼', 'Eight levels of trainers. Mega Stones are the prizes.', K.KEEPER.x - 1.4, K.KEEPER.z + 2.2],
    ['Bamboo Grove', K.GROVE.x, K.GROVE.z, '🎋', 'Riolu, Machop and Treecko. Sometimes a Lucario!', K.GROVE.x, K.GROVE.z]];

  W.lgCanvasGet = () => {
    if (W.lgCanvas) return W.lgCanvas;
    const c = W.lgCanvas = document.createElement('canvas'); c.width = c.height = 1024; const x = c.getContext('2d'), k = 1024 / 108, X = v => (v - LG.x0) * k, Z = v => (v - LG.z0) * k;
    x.fillStyle = '#6cc46a'; x.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 240; i++) { const X0 = Math.random() * 1024, Y0 = Math.random() * 1024, R = rand(30, 110), g = x.createRadialGradient(X0, Y0, 0, X0, Y0, R); g.addColorStop(0, i % 2 ? 'rgba(70,160,90,.4)' : 'rgba(150,220,130,.4)'); g.addColorStop(1, 'rgba(108,196,106,0)'); x.fillStyle = g; x.fillRect(X0 - R, Y0 - R, R * 2, R * 2); }
    for (let i = 0; i < 4200; i++) { x.fillStyle = i % 3 ? 'rgba(50,130,70,.3)' : 'rgba(210,240,170,.45)'; x.beginPath(); x.ellipse(Math.random() * 1024, Math.random() * 1024, rand(1, 4), rand(1, 3), rand(0, 3), 0, 7); x.fill(); }
    { const g = x.createRadialGradient(X(K.GROVE.x), Z(K.GROVE.z), 4 * k, X(K.GROVE.x), Z(K.GROVE.z), 12 * k); g.addColorStop(0, 'rgba(46,120,70,.85)'); g.addColorStop(1, 'rgba(46,120,70,0)'); x.fillStyle = g; x.beginPath(); x.arc(X(K.GROVE.x), Z(K.GROVE.z), 12 * k, 0, 7); x.fill(); }
    { const Q = K.POND, g = x.createRadialGradient(X(Q.x), Z(Q.z), Q.r * k, X(Q.x), Z(Q.z), 18 * k); g.addColorStop(0, 'rgba(240,226,170,.95)'); g.addColorStop(0.35, 'rgba(160,214,150,.8)'); g.addColorStop(1, 'rgba(120,200,120,0)'); x.fillStyle = g; x.beginPath(); x.arc(X(Q.x), Z(Q.z), 18 * k, 0, 7); x.fill();       // sandy shore, then reeds
      x.fillStyle = '#3fa6ea'; x.beginPath(); x.arc(X(Q.x), Z(Q.z), Q.r * k, 0, 7); x.fill(); x.strokeStyle = '#cdeeff'; x.lineWidth = 4; x.stroke(); }
    const trail = (pts, w) => { for (const [lw, col] of [[w * k + 8, 'rgba(60,110,60,.4)'], [w * k, '#ecd9a8']]) { x.strokeStyle = col; x.lineWidth = lw; x.lineJoin = x.lineCap = 'round'; x.beginPath(); pts.forEach((q, j) => j ? x.lineTo(X(q[0]), Z(q[1])) : x.moveTo(X(q[0]), Z(q[1]))); x.stroke(); } };
    trail([[3963, -63], [3974, -74], [3996, -90], [4014, -100], [4026, -109]], 3.4); trail([[3996, -90], [3982, -98]], 2.6); trail([[3996, -90], [4018, -78], [4030, -72]], 2.6);
    { const T = K.TOWER; x.fillStyle = '#d8d2c4'; x.beginPath(); x.arc(X(T.x), Z(T.z), 11 * k, 0, 7); x.fill(); x.strokeStyle = '#a89c88'; x.lineWidth = 5; x.stroke(); x.strokeStyle = '#c8402a'; x.lineWidth = 4; x.beginPath(); x.arc(X(T.x), Z(T.z), 8.4 * k, 0, 7); x.stroke(); }
    return c;
  };

  let root = null, mine = [];
  const solid = (x, z, r) => { const c = { x, z, r }; W.colliders.push(c); mine.push(c); };
  const clear = (x, z, list, d) => list.every(q => Math.hypot(q[0] - x, q[1] - z) > (q[2] || d));
  W.lgOn = () => !!root;
  W.lgLoad = scene => {
    if (root) return;
    root = new THREE.Group(); scene.add(root);
    const tiles = {}, tile = (x, z) => { const k = Math.floor(x / 27) + '_' + Math.floor(z / 27); return tiles[k] || (tiles[k] = grp(root, 0, 0, 0)); }, at = (x, z) => grp(tile(x, z), x, 0, z);
    { const out = new THREE.Mesh(W.H.groundBorder(520, 108), new THREE.MeshLambertMaterial({ color: 0x4aa6dc })); out.material.userData.own = out.geometry.userData.own = true; out.rotation.x = -Math.PI / 2; out.position.set(LG.cx, 0.016, LG.cz); root.add(out);          // sea all round
      const tex = new THREE.CanvasTexture(W.lgCanvasGet()); tex.anisotropy = 4; const gm = new THREE.Mesh(new THREE.PlaneGeometry(108, 108), new THREE.MeshLambertMaterial({ map: tex })); gm.material.userData.own = gm.geometry.userData.own = true; gm.rotation.x = -Math.PI / 2; gm.position.set(LG.cx, 0.016, LG.cz); gm.receiveShadow = true; root.add(gm); }
    const Q = K.POND, T = K.TOWER;
    const keep = [[LG.spawn[0], LG.spawn[1], 7], [K.GATE.x, K.GATE.z, 5], [K.SENSEI.x, K.SENSEI.z, 4], [Q.x, Q.z, 19], [T.x, T.z, 13], [K.KEEPER.x, K.KEEPER.z, 5], [K.GROVE.x, K.GROVE.z, 4], [3974, -74, 4], [3996, -90, 5], [4014, -100, 4], [4018, -78, 4], [4030, -72, 4], [3982, -98, 4]];
    // the lily pond: water you cannot walk on, with lily pads and pink flowers
    { const g = at(Q.x, Q.z); P(g, 'cyl', 0x3fa6ea, [0, 0.03, 0], [Q.r, 0.05, Q.r]); solid(Q.x, Q.z, Q.r - 0.7);
      for (let i = 0; i < 16; i++) { const a = rand(0, 6.283), d = Math.sqrt(Math.random()) * (Q.r - 1.4), s = rand(0.5, 1.0); P(g, 'cyl', pick([0x3aa860, 0x58c070]), [Math.cos(a) * d, 0.075, Math.sin(a) * d], [s, 0.03, s]); if (i % 3 === 0) P(g, 'sph', pick([0xf08ab0, 0xfff0f6]), [Math.cos(a) * d, 0.2, Math.sin(a) * d], [0.2, 0.16, 0.2]); }
      for (let i = 0; i < 30; i++) { const a = i / 30 * 6.283 + rand(-0.08, 0.08), d = Q.r + rand(0.2, 1.0); P(g, 'cone8', pick([0x4aa858, 0x6cc070]), [Math.cos(a) * d, 0.5, Math.sin(a) * d], [0.07, rand(0.8, 1.3), 0.07], [rand(-0.15, 0.15), 0, rand(-0.15, 0.15)]); } }       // reeds on the bank
    // bamboo, thickest in the grove
    const bamboo = (x, z, n) => { const g = at(x, z); for (let i = 0; i < n; i++) { const dx = rand(-0.7, 0.7), dz = rand(-0.7, 0.7), h = rand(4, 7.5), c = pick([0x58a84a, 0x6cba56, 0x4a983e]); P(g, 'cyl', c, [dx, h / 2, dz], [0.09, h, 0.09], [rand(-0.05, 0.05), 0, rand(-0.05, 0.05)]); for (let j = 0; j < 3; j++) P(g, 'cone8', 0x7cd060, [dx + rand(-0.4, 0.4), h - 0.4 - j * 0.9, dz + rand(-0.4, 0.4)], [0.5, 0.5, 0.5], [rand(-0.5, 0.5), rand(0, 3), rand(-0.5, 0.5)]); } solid(x, z, 0.7); };
    for (let i = 0; i < 26; i++) { const a = rand(0, 6.283), d = rand(11.5, 19), x = K.GROVE.x + Math.cos(a) * d, z = K.GROVE.z + Math.sin(a) * d; if (x > LG.x0 + 3 && x < LG.x1 - 3 && z > LG.z0 + 3 && z < LG.z1 - 3 && clear(x, z, keep, 4)) bamboo(x, z, 3); }
    for (let i = 0; i < 46; i++) { const x = rand(LG.x0 + 3, LG.x1 - 3), z = rand(LG.z0 + 3, LG.z1 - 3); if (clear(x, z, keep, 5)) bamboo(x, z, 2 + (i % 2)); }
    for (let i = 0; i < 40; i++) { const x = rand(LG.x0 + 3, LG.x1 - 3), z = rand(LG.z0 + 3, LG.z1 - 3); if (!clear(x, z, keep, 4)) continue; const g = at(x, z); if (i % 2) { P(g, 'rock', pick([0x8a9298, 0xa0a8ae, 0x70787e]), [0, 0.25, 0], [rand(0.4, 0.9), rand(0.3, 0.6), rand(0.4, 0.9)], [rand(0, 3), rand(0, 3), 0]); solid(x, z, 0.55); }
      else { const k2 = rand(0.9, 1.4); P(g, 'trunk', 0x7a5234, [0, 0.9 * k2, 0], [0.22 * k2, 1.8 * k2, 0.22 * k2]); P(g, 'sph', pick([0xf7a8c8, 0xffc4dc, 0xf08ab0]), [0, 2.5 * k2, 0], [1.5 * k2, 1.2 * k2, 1.5 * k2]); solid(x, z, 0.45); } }        // rocks and cherry trees
    for (let a = 0; a < 6.28; a += 0.3) { const d = rand(70, 92), x = LG.cx + Math.cos(a) * d, z = LG.cz + Math.sin(a) * d, g = at(x, z), r = rand(9, 16), h = rand(8, 20); P(g, 'sph', pick([0x4a9a58, 0x5aae62, 0x3e8a50]), [0, 0, 0], [r, h, r]); }          // green islets out at sea
    // the red gate at the landing place, and stone lanterns along the path
    { const g = at(K.GATE.x, K.GATE.z); g.rotation.y = 0.75; for (const s of [1, -1]) { P(g, 'cyl', 0xd2362a, [s * 2, 2, 0], [0.22, 4, 0.22]); solid(K.GATE.x + s * 1.45, K.GATE.z - s * 1.4, 0.4); } P(g, 'box', 0xd2362a, [0, 3.4, 0], [5, 0.3, 0.34]); P(g, 'box', 0x2a2a30, [0, 4.15, 0], [5.8, 0.34, 0.5]); P(g, 'box', 0xd2362a, [0, 3.78, 0], [0.34, 0.5, 0.3]); }
    for (const [lx, lz] of [[3978, -79], [3990, -84.5], [4003, -96.5], [4018, -105.5], [4010, -80], [3987, -97]]) { const g = at(lx, lz); P(g, 'cyl', 0x9a9ea6, [0, 0.5, 0], [0.16, 1.0, 0.16]); P(g, 'box', 0x9a9ea6, [0, 1.1, 0], [0.5, 0.12, 0.5]); P(g, 'box', TT.glow(0xffd070), [0, 1.36, 0], [0.34, 0.36, 0.34]); P(g, 'cone8', 0x6a6e78, [0, 1.76, 0], [0.5, 0.4, 0.5]); solid(lx, lz, 0.35); }
    // the Mega Tower: five tiers with swept roofs, a dark door on the south side and a rainbow light on top
    { const g = at(T.x, T.z); let y = 0; P(g, 'cyl', 0xb8b0a0, [0, 0.2, 0], [6.4, 0.4, 6.4]);
      for (let i = 0; i < 5; i++) {
        const w = 4.6 - i * 0.62, h = 3.0 - i * 0.14, mid = y + h / 2 + 0.4;
        // The wall fits between the red pillars. Coincident outer faces shimmered on turns.
        P(g, 'box', 0xf2ead8, [0, mid, 0], [2 * (w - 0.3), h, w * 2]);
        for (const s of [1, -1]) P(g, 'box', 0xc8402a, [s * (w - 0.15), mid, 0], [0.3, h, w * 2 + 0.06]);
        // Split the first floor window around the door instead of layering glass behind it.
        const windowWidth = w * 0.9, windowY = y + h * 0.62 + 0.4;
        if (i === 0) {
          const side = (windowWidth - 1.9) / 2;
          for (const s of [1, -1]) P(g, 'box', 0x3a4a78, [s * (0.95 + side / 2), windowY, w + 0.03], [side, h * 0.34, 0.06]);
        } else P(g, 'box', 0x3a4a78, [0, windowY, w + 0.03], [windowWidth, h * 0.34, 0.06]);
        y += h;
        P(g, 'cone8', i % 2 ? 0x34408a : 0x2c3670, [0, y + 0.75, 0], [w + 1.5, 0.9, w + 1.5], [0, 0.39, 0]);
        P(g, 'cyl', 0xc8402a, [0, y + 0.42, 0], [w + 1.25, 0.14, w + 1.25]);
        y += 0.5;
      }
      P(g, 'cyl', 0xd8a020, [0, y + 1.3, 0], [0.12, 1.8, 0.12]); P(g, 'sph', TT.glow(0xff7ab0), [0, y + 2.4, 0], 0.55); P(g, 'sph', TT.glow(0x6ad8ff), [0, y + 1.6, 0], 0.3); P(g, 'sph', TT.glow(0xffd23a), [0, y + 3.1, 0], 0.26);
      P(g, 'box', 0x2a2a30, [0, 1.6, 4.62], [1.9, 2.5, 0.12]); P(g, 'box', 0xd8a020, [0, 2.95, 4.64], [2.2, 0.2, 0.12]); for (const s of [1, -1]) P(g, 'sph', TT.glow(0xffd070), [s * 1.5, 2.2, 4.75], 0.22); solid(T.x, T.z, 6.0); }
    // lily flowers and clover where the wild Pokémon live
    for (const zn of W.zones) if (zn.x > 3500) for (let i = 0; i < 70; i++) { const a = Math.random() * 7, r = (zn.ring || 0) + Math.sqrt(Math.random()) * (zn.r - (zn.ring || 0) - 0.5), x = zn.x + Math.cos(a) * r, z = zn.z + Math.sin(a) * r, g = at(x, z); if (i % 3) P(g, 'cone8', pick([0x3e9a52, 0x58b464, 0x2f8a4a]), [0, 0.22, 0], [0.09, rand(0.35, 0.6), 0.09], [rand(-0.3, 0.3), 0, rand(-0.3, 0.3)]); else P(g, 'sph', pick([0xf7a8c8, 0xfff6c0, 0xc8e8ff]), [0, 0.26, 0], [0.12, 0.12, 0.12]); }
    for (const k in tiles) { const m = TT.bakeDeep(tiles[k]); if (m) { m.material = TT.swayMat; m.geometry.userData.own = true; m.castShadow = false; } }
    TT.freeze(root);
  };
  W.lgUnload = scene => {
    if (!root) return;
    scene.remove(root); root.traverse(o => { if (o.geometry && o.geometry.userData.own) o.geometry.dispose(); if (o.material && o.material.userData && o.material.userData.own) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); } });
    for (const c of mine) { const i = W.colliders.indexOf(c); if (i >= 0) W.colliders.splice(i, 1); }
    mine = []; root = null;
  };

  const oldStages = W.buildStages;
  W.buildStages = function (scene) {
    oldStages(scene);
    const ST = W.STAGES, base = ST.meadow;
    ST.lgArea = { tint: { sky: 0x9adcf4, fog: 0xc4ecf4, hemi: [0xf0fff4, 0x4a8a5a, 0.66], sun: [0xfff4d8, 0.55], near: 60, far: 210 } };
    ST.lagoonB = { x: base.x, z: base.z, key: 'lagoonB', tint: { sky: 0x9adcf4, fog: 0xc4ecf4, hemi: [0xf0fff4, 0x4a8a5a, 0.66], sun: [0xfff4d8, 0.6], near: 60, far: 260 } };
    ST.towerB = { x: (ST.plateau || base).x, z: (ST.plateau || base).z, key: 'towerB', tint: { sky: 0x4a3a78, fog: 0x3a2e60, hemi: [0xd8c8ff, 0x3a2a50, 0.6], sun: [0xffe0b0, 0.55], near: 50, far: 220 } };          // inside the tower: lamplight and purple shadows
  };
})();
