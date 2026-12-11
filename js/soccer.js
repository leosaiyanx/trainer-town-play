// soccer.js — the Soccer Stadium: real 2 v 2 and 3 v 3 matches played with the stick and two buttons.
// The trainer plays with their own Pokémon as teammates. Everything here is self-contained: the stadium is built when a
// match starts and thrown away when it ends. js/game.js only opens the menu (TT.Soccer.menu) and calls TT.Soccer.update each frame.
(function () {
  const TT = window.TT, P = TT.P, W = TT.World, Net = TT.Net, clamp = TT.clamp, rand = TT.rand, pick = TT.pick;
  const $ = id => document.getElementById(id);
  const SC = TT.Soccer = { active: false };
  // the pitch, in its own corner of the world. HL / HW = half length / half width, GW = half the goal mouth, GH = crossbar height
  const CX = 6000, CZ = 0, HL = 20, HW = 12.5, GW = 3.1, GH = 2.5, GD = 2.4, BR = 0.3, PR = 0.55, PL = 2 * HL + 6, PW = 2 * HW + 6;
  SC.C = { x: CX, z: CZ };

  const oldStages = W.buildStages;
  W.buildStages = function (scene) { oldStages(scene); W.STAGES.soccer = { tint: { sky: 0xa8dcff, fog: 0xd4f0ff, hemi: [0xffffff, 0x4a9a5a, 0.74], sun: [0xfff4d8, 0.6], near: 80, far: 300 } }; };

  // who you can play against: [kind (h = person, m = Pokémon), model, name]: the outfield players, striker first, and the goalkeeper
  const TEAMS = {
    rocket: { n: 'Team Rocket', lvl: 'easy', who: [['h', 'jessie', 'Jessie'], ['h', 'james', 'James'], ['m', 'meowth', 'Meowth']], keep: ['m', 'gourgeist', 'Gourgeist'] },
    gym: { n: 'Gym Leaders', lvl: 'normal', who: [['h', 'misty', 'Misty'], ['m', 'staryu', 'Staryu'], ['m', 'psyduck', 'Psyduck']], keep: ['m', 'gyarados', 'Gyarados'] },
    saiyan: { n: 'Saiyan Stars', lvl: 'hard', who: [['h', 'goku', 'Goku'], ['h', 'vegeta', 'Vegeta'], ['h', 'gohan', 'Gohan']], keep: ['h', 'piccolo', 'Piccolo'] }
  };
  const LVL_NAME = { easy: 'Easy', normal: 'Medium', hard: 'Hard' };
  // how good the computer players are
  const DIFFS = {
    easy: { spd: 4.7, spdBall: 3.9, range: 8, err: 0.3, pow: 15, holdMax: 3.4, tackle: 0.5, tkOk: 0.4, steal: 0.3, keepSpd: 4.2, keepDive: 5.0, react: 0.36, keepCatch: 16, reach: 0.25, think: 0.8 },
    normal: { spd: 5.7, spdBall: 4.8, range: 10.5, err: 0.17, pow: 19, holdMax: 2.6, tackle: 1.2, tkOk: 0.65, steal: 0.7, keepSpd: 5.4, keepDive: 7.5, react: 0.2, keepCatch: 21, reach: 0.5, think: 0.5 },
    hard: { spd: 6.5, spdBall: 5.6, range: 13, err: 0.09, pow: 23, holdMax: 2.0, tackle: 2.0, tkOk: 0.85, steal: 1.2, keepSpd: 6.4, keepDive: 9.5, react: 0.1, keepCatch: 25, reach: 0.7, think: 0.3 },
    mate: { spd: 6.1, spdBall: 5.2, range: 9, err: 0.15, pow: 19, holdMax: 1.6, tackle: 1.3, tkOk: 0.7, steal: 0.7, keepSpd: 5.6, keepDive: 8.0, react: 0.18, keepCatch: 22, reach: 0.55, think: 0.4, mate: 1 }
  };
  const HUMAN = { spd: 7.0, spdBall: 6.1 };
  const TEAM_COL = [0x2a8cf0, 0xe8402a];

  // ---------- the stadium ----------
  let scene = null, root = null, dyn = null, M = null;
  function pitchCanvas() {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 704; const x = c.getContext('2d'), kx = 1024 / PL, kz = 704 / PW, X = v => (v + PL / 2) * kx, Z = v => (v + PW / 2) * kz;
    x.fillStyle = '#3f9e4c'; x.fillRect(0, 0, 1024, 704);
    for (let i = -5; i < 5; i++) if (i % 2) { x.fillStyle = '#49ab56'; x.fillRect(X(i * 4), Z(-HW), 4 * kx, 2 * HW * kz); }          // mown stripes
    for (let i = 0; i < 2600; i++) { x.fillStyle = i % 2 ? 'rgba(30,110,50,.16)' : 'rgba(190,240,170,.14)'; x.fillRect(Math.random() * 1024, Math.random() * 704, rand(1, 3), rand(2, 6)); }
    x.strokeStyle = '#ffffff'; x.lineWidth = 4; x.lineJoin = 'round';
    x.strokeRect(X(-HL), Z(-HW), 2 * HL * kx, 2 * HW * kz);
    x.beginPath(); x.moveTo(X(0), Z(-HW)); x.lineTo(X(0), Z(HW)); x.stroke();
    x.beginPath(); x.ellipse(X(0), Z(0), 3.4 * kx, 3.4 * kz, 0, 0, 7); x.stroke();
    x.fillStyle = '#ffffff'; x.beginPath(); x.ellipse(X(0), Z(0), 0.2 * kx, 0.2 * kz, 0, 0, 7); x.fill();
    for (const s of [-1, 1]) {
      x.strokeRect(X(s > 0 ? HL - 5.5 : -HL), Z(-6.4), 5.5 * kx, 12.8 * kz);                       // penalty area
      x.strokeRect(X(s > 0 ? HL - 2 : -HL), Z(-4.4), 2 * kx, 8.8 * kz);                            // goal area
      x.beginPath(); x.ellipse(X(s * (HL - 4)), Z(0), 0.16 * kx, 0.16 * kz, 0, 0, 7); x.fill();
      for (const t of [-1, 1]) { x.beginPath(); x.ellipse(X(s * HL), Z(t * HW), 0.9 * kx, 0.9 * kz, 0, 0, 7); x.stroke(); }          // corner arcs
    }
    return c;
  }
  function netCanvas() { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.strokeStyle = '#ffffff'; x.lineWidth = 3; for (let i = 0; i <= 64; i += 16) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, 64); x.moveTo(0, i); x.lineTo(64, i); x.stroke(); } return c; }
  function ballCanvas() { const c = document.createElement('canvas'); c.width = 128; c.height = 64; const x = c.getContext('2d'); x.fillStyle = '#ffffff'; x.fillRect(0, 0, 128, 64); x.fillStyle = '#20242e'; for (const [u, v, r] of [[16, 32, 9], [48, 14, 8], [48, 50, 8], [80, 32, 9], [112, 14, 8], [112, 50, 8], [0, 6, 7], [64, 60, 6]]) { x.beginPath(); x.arc(u, v, r, 0, 7); x.fill(); } return c; }
  const own = m => { m.material.userData.own = m.geometry.userData.own = true; return m; };
  function build() {
    if (root) return;
    root = new THREE.Group(); root.position.set(CX, 0, CZ); scene.add(root);
    const out = own(new THREE.Mesh(new THREE.PlaneGeometry(460, 460), new THREE.MeshLambertMaterial({ color: 0x5ab464 }))); out.rotation.x = -Math.PI / 2; out.position.y = -0.03; root.add(out);
    const tex = new THREE.CanvasTexture(pitchCanvas()); tex.anisotropy = 4;
    const pm = own(new THREE.Mesh(new THREE.PlaneGeometry(PL, PW), new THREE.MeshLambertMaterial({ map: tex }))); pm.rotation.x = -Math.PI / 2; pm.position.y = 0.012; pm.receiveShadow = true; root.add(pm);
    const g = new THREE.Group(); root.add(g);
    const ADS = [0xe8402a, 0xffd23a, 0x3aa0e8, 0x58c070, 0xf08ab0, 0x9a6ae0, 0xff9a3a, 0x3ad0c8], CROWD = [0xe8402a, 0xffd23a, 0x3aa0e8, 0x58c070, 0xf08ab0, 0x9a6ae0, 0xffffff, 0xff9a3a, 0x2a4a8a], SKIN = [0xf2c9a0, 0xe0a878, 0xb87a50, 0x8a5a3a, 0xf8d8b8];
    // boards all round, with a gap for each goal and bright panels on them
    for (const s of [-1, 1]) { const h = s < 0 ? 0.9 : 0.45; P(g, 'box', 0xf4f6fa, [0, h / 2, s * (HW + 0.75)], [2 * HL + 1.8, h, 0.3]); for (let i = 0; i < 8; i++) P(g, 'box', ADS[(i + (s > 0 ? 3 : 0)) % 8], [-HL + 2.6 + i * 5, h / 2, s * (HW + 0.75) - s * 0.17], [4.6, h * 0.7, 0.04]); }
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const len = HW - GW + 0.6; P(g, 'box', 0xf4f6fa, [sx * (HL + 0.75), 0.4, sz * (GW + len / 2 + 0.15)], [0.3, 0.8, len]); P(g, 'box', ADS[(sx + sz + 4) % 8], [sx * (HL + 0.75) - sx * 0.17, 0.4, sz * (GW + len / 2 + 0.15)], [0.04, 0.55, len - 0.6]); }
    // the goals: white posts and crossbar, a frame behind for the net
    for (const sx of [-1, 1]) { const x = sx * (HL + 0.3);
      for (const sz of [-1, 1]) { P(g, 'cyl', 0xffffff, [x, GH / 2, sz * GW], [0.1, GH, 0.1]); P(g, 'cyl', 0xd8dce4, [x + sx * GD, GH * 0.4, sz * GW], [0.06, GH * 0.8, 0.06]); P(g, 'cyl', 0xd8dce4, [x + sx * GD / 2, GH * 0.9, sz * GW], [0.05, GD + 0.3, 0.05], [0, 0, Math.PI / 2 + sx * 0.2]); }
      P(g, 'cyl', 0xffffff, [x, GH, 0], [0.1, 2 * GW + 0.2, 0.1], [Math.PI / 2, 0, 0]); }
    // the stands on the far side and behind each goal, full of fans
    const fans = (x0, x1, z0, z1, y, n) => { for (let i = 0; i < n; i++) { const k = (i + rand(0.25, 0.75)) / n, x = x0 + (x1 - x0) * k, z = z0 + (z1 - z0) * k; P(g, 'box', pick(CROWD), [x, y + 0.42, z], [0.56, 0.72, 0.42]); P(g, TT.G.sphS, pick(SKIN), [x, y + 1.0, z], 0.25); } };
    for (let i = 0; i < 5; i++) { const z = -(HW + 3.2 + i * 1.7), y = 0.5 + i * 0.95; P(g, 'box', i % 2 ? 0x8a94a8 : 0x9ca6ba, [0, y / 2, z], [2 * HL + 12, y, 1.7]); fans(-HL - 5, HL + 5, z, z, y, 30); }
    P(g, 'box', 0x5a6884, [0, 3.4, -(HW + 12.2)], [2 * HL + 12, 6.8, 0.5]);
    for (let i = 0; i < 9; i++) P(g, 'box', ADS[i % 8], [-HL - 3 + i * 5.75, 5.6, -(HW + 11.9)], [5, 1.5, 0.08]);
    for (const sx of [-1, 1]) for (let i = 0; i < 3; i++) { const x = sx * (HL + GD + 2.6 + i * 1.7), y = 0.5 + i * 0.95; P(g, 'box', i % 2 ? 0x8a94a8 : 0x9ca6ba, [x, y / 2, -1], [1.7, y, 2 * HW + 2]); fans(x, x, -HW - 1.5, HW - 0.5, y, 13); }
    // floodlights, corner flags and green hills far away
    for (const [x, z] of [[-HL - 9, -(HW + 13)], [HL + 9, -(HW + 13)], [-HL - 12, HW + 3], [HL + 12, HW + 3]]) { P(g, 'cyl', 0x8a94a8, [x, 7, z], [0.22, 14, 0.22]); P(g, 'box', 0x5a6884, [x, 14.4, z], [3.2, 1.7, 0.5]); P(g, 'box', TT.glow(0xfff6c8), [x, 14.4, z + 0.3], [2.8, 1.3, 0.1]); }
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { P(g, 'cyl', 0xf4f6fa, [sx * HL, 0.7, sz * HW], [0.04, 1.4, 0.04]); P(g, 'box', 0xe8402a, [sx * HL - sx * 0.22, 1.25, sz * HW], [0.44, 0.3, 0.03]); }
    for (let a = 0; a < 6.28; a += 0.33) { const d = rand(95, 135), r = rand(14, 26); P(g, TT.G.sphM, pick([0x4a9a58, 0x5aae62, 0x3e8a50]), [Math.cos(a) * d, -2, Math.sin(a) * d - 20], [r, rand(9, 20), r]); }
    for (let i = 0; i < 26; i++) { const x = rand(-HL - 30, HL + 30), z = rand(HW + 7, HW + 30), k = rand(0.9, 1.5); if (Math.abs(x) < HL + 15 && z < HW + 12) continue; P(g, 'trunk', 0x7a5234, [x, 0.9 * k, z], [0.3 * k, 1.8 * k, 0.3 * k]); P(g, TT.G.sphM, pick([0x3e9a52, 0x58b464, 0x2f8a4a]), [x, 2.7 * k, z], [1.7 * k, 1.5 * k, 1.7 * k]); }
    const baked = TT.bakeDeep(g); if (baked) { baked.geometry.userData.own = true; baked.castShadow = false; }
    // the nets: see-through, so they are not baked into the rest
    const nt = new THREE.CanvasTexture(netCanvas()); nt.wrapS = nt.wrapT = THREE.RepeatWrapping;
    const nm = new THREE.MeshBasicMaterial({ map: nt, transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false }); nm.userData.own = true;
    const net = (w, h, rep, pos, rot) => { const geo = new THREE.PlaneGeometry(w, h); geo.userData.own = true; const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * rep[0], uv.getY(i) * rep[1]); const m = new THREE.Mesh(geo, nm); m.position.set(pos[0], pos[1], pos[2]); m.rotation.set(rot[0], rot[1], rot[2]); root.add(m); };
    for (const sx of [-1, 1]) { const x = sx * (HL + 0.3); net(2 * GW, GH, [8, 3], [x + sx * GD, GH / 2, 0], [0, Math.PI / 2, 0]); net(GD, 2 * GW, [3, 8], [x + sx * GD / 2, GH, 0], [Math.PI / 2, 0, 0]); for (const sz of [-1, 1]) net(GD, GH, [3, 3], [x + sx * GD / 2, GH / 2, sz * GW], [0, 0, 0]); }
    TT.freeze(root);
  }
  function unbuild(only) {
    for (const o of only ? [only] : [root, dyn]) { if (!o) continue; scene.remove(o); o.traverse(c => { if (c.isSkinnedMesh && c.skeleton) c.skeleton.dispose(); if (c.geometry && c.geometry.userData.own) c.geometry.dispose(); if (c.material && c.material.userData && c.material.userData.own) { if (c.material.map) c.material.map.dispose(); c.material.dispose(); } }); }
    if (only) dyn = null; else root = dyn = null;
  }
  // a soccer session: the stadium stays up from the moment you walk in until you leave, however many matches or lessons you play
  SC.open = function () { scene = TT.scene; hudMake(); build(); SC.active = true; document.body.classList.add('insoccer'); TT.music('arena'); };
  SC.close = function () { if (M) { const m = M; M = null; clearInterval(netIv); m.res({ result: 'quit', my: m.my }); } unbuild(); SC.active = false; if (hudEl) hudEl.className = 'hide'; document.body.classList.remove('insoccer'); };

  // ---------- the screen: score, clock, buttons, the coach's tips ----------
  let hudEl = null; const btn = { shoot: 0, pass: 0, shootT: 0, tapS: 0, tapP: 0 };
  function hudMake() {
    if (hudEl) return;
    hudEl = document.createElement('div'); hudEl.id = 'soccer'; hudEl.className = 'hide';
    hudEl.innerHTML = '<div id="scTop"><b id="scA"></b><span id="scScore">0 – 0</span><b id="scB"></b><i id="scClock"></i></div><button id="scQuit">✕</button><div id="scTip"></div><div id="scBig"></div><div id="scTask"></div>' +
      '<button id="scPass" class="scb">➜<small>Pass</small></button><button id="scShoot" class="scb">⚽<small>Shoot</small></button>';
    document.body.appendChild(hudEl);
    const hold = (id, k) => { const b = $(id); b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); TT.audioInit(); press(k); b.classList.add('down'); }); const up = e => { if (btn[k]) { release(k); } b.classList.remove('down'); }; b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('pointerleave', up); };
    hold('scShoot', 'shoot'); hold('scPass', 'pass');
    $('scQuit').onclick = () => { if (!M || M.phase === 'end') return; if (M.quitAsk && performance.now() - M.quitAsk < 3000) { finish('quit'); } else { M.quitAsk = performance.now(); big('Tap ✕ again to leave', 1.6, 1); } };
    addEventListener('keydown', e => { if (!SC.active || e.repeat) return; if (e.code === 'Space' || e.code === 'KeyJ') { e.preventDefault(); press('shoot'); } else if (e.code === 'KeyK' || e.code === 'ShiftLeft' || e.code === 'KeyE') { e.preventDefault(); press('pass'); } }, true);
    addEventListener('keyup', e => { if (!SC.active) return; if (e.code === 'Space' || e.code === 'KeyJ') release('shoot'); else if (e.code === 'KeyK' || e.code === 'ShiftLeft' || e.code === 'KeyE') release('pass'); }, true);
  }
  function press(k) { if (!M) return; btn[k] = 1; if (k === 'shoot') { btn.shootT = 0; btn.tapS = 1; } else btn.tapP = 1; }
  function release(k) { if (k === 'shoot' && btn.shoot) btn.relS = 1; btn[k] = 0; }
  let bigT = 0, tipT = 0, lastScore = '', lastClock = '', lastLbl = '';
  function big(text, secs, small) { const b = $('scBig'); b.textContent = text; b.className = small ? 'on small' : 'on'; bigT = secs || 1.2; }
  function tip(key, text, force) {
    if (!M || M.noTips && !force) return; const seen = M.tipSeen[key] || 0; if (!force && (seen >= 2 || M.tipCd > 0)) return;
    M.tipSeen[key] = seen + 1; M.tipCd = 7; const el = $('scTip'); el.textContent = '🧢 Coach: ' + text; el.className = 'on'; tipT = 4.2;
  }
  function praise(text) { const el = $('scTip'); el.textContent = text; el.className = 'on good'; tipT = 1.8; }
  function hudTick(dt) {
    if (bigT > 0 && (bigT -= dt) <= 0) $('scBig').className = '';
    if (tipT > 0 && (tipT -= dt) <= 0) $('scTip').className = '';
    const s = M.teams[0].score + ' – ' + M.teams[1].score; if (s !== lastScore) { lastScore = s; $('scScore').textContent = s; }
    const c = M.drill ? '' : M.sudden ? 'Next goal wins!' : Math.floor(Math.max(0, M.clock) / 60) + ':' + String(Math.floor(Math.max(0, M.clock) % 60)).padStart(2, '0'); if (c !== lastClock) { lastClock = c; $('scClock').textContent = c; }
    const me = M.me, has = me && M.ball.owner === me, lbl = has ? 'b' : 'n'; if (lbl !== lastLbl) { lastLbl = lbl; $('scShoot').innerHTML = has ? '⚽<small>Shoot</small>' : '🦵<small>Tackle</small>'; $('scPass').innerHTML = has ? '➜<small>Pass</small>' : '📣<small>Call</small>'; }
    $('scShoot').style.setProperty('--pw', has && btn.shoot ? Math.min(1, btn.shootT / 0.55) : 0);
  }

  // ---------- players ----------
  function addPlayer(sp, i) {
    const p = Object.assign({ i, x: 0, z: 0, vx: 0, vz: 0, h: sp.team ? -1.57 : 1.57, stun: 0, noTake: 0, tackle: 0, tcd: 0, think: 0, hold: 0, call: 0, expect: 0, side: i % 2 ? 1 : -1, sideT: 0, mv: 0, hop: 0, st: { goals: 0, shots: 0, passes: 0, tackles: 0, saves: 0, assists: 0 } }, sp);
    const model = p.kind === 'h' ? TT.human(TT.PEOPLE[p.key] || TT.PEOPLE.kid) : TT.creature(p.key);
    { const h = model.userData.h || 1; model.scale.multiplyScalar(p.kind === 'h' ? 1.3 : clamp(1.95 / h, 0.6, 2.2)); }          // everyone is drawn a little larger than life so they are easy to follow from the stands
    const r = p.root = new THREE.Group(); r.add(model); p.model = model;
    const mine = p.pid && p.pid === myId();
    const ring = new THREE.Mesh(new THREE.RingGeometry(mine ? 0.62 : 0.5, mine ? 0.92 : 0.72, 22), new THREE.MeshBasicMaterial({ color: mine ? 0xffe23a : TEAM_COL[p.team], transparent: true, opacity: 0.9, depthWrite: false })); own(ring); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.05; r.add(ring); p.ring = ring;
    const sh = new THREE.Mesh(TT.G.disc, new THREE.MeshBasicMaterial({ color: 0x103018, transparent: true, opacity: 0.28, depthWrite: false })); sh.material.userData.own = true; sh.rotation.x = -Math.PI / 2; sh.position.y = 0.03; sh.scale.setScalar(0.62); r.add(sh);
    if (p.pid) { const lab = TT.label(mine ? 'YOU' : p.name, mine ? 'rgba(232,168,0,.95)' : p.team ? 'rgba(232,64,42,.9)' : 'rgba(42,140,240,.9)'); lab.position.y = 3.1; r.add(lab); p.lab = lab; }
    dyn.add(r); p.mine = !!mine; p.ai = !p.pid; return p;
  }
  const myId = () => String(Net && Net.id ? Net.id : 'me');
  const mates = p => M.players.filter(q => q.team === p.team && q !== p), opps = p => M.players.filter(q => q.team !== p.team);
  const d2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  function nearestOpp(p, x, z) { let best = null, bd = 1e9; for (const o of M.players) { if (o.team === p.team) continue; const d = Math.hypot(o.x - (x == null ? p.x : x), o.z - (z == null ? p.z : z)); if (d < bd) { bd = d; best = o; } } return { o: best, d: bd }; }
  function laneClear(p, tx, tz, w) { const ax = tx - p.x, az = tz - p.z, L2 = ax * ax + az * az || 1; for (const o of M.players) { if (o.team === p.team) continue; const t = clamp(((o.x - p.x) * ax + (o.z - p.z) * az) / L2, 0, 1); if (Math.hypot(p.x + ax * t - o.x, p.z + az * t - o.z) < w) return false; } return true; }

  // ---------- the ball ----------
  function kick(p, dx, dz, pow, loft, kind) {
    const b = M.ball, L = Math.hypot(dx, dz) || 1; dx /= L; dz /= L;
    b.owner = null; b.x = p.x + dx * (PR + BR + 0.1); b.z = p.z + dz * (PR + BR + 0.1); b.y = 0.05; b.vx = dx * pow; b.vz = dz * pow; b.vy = loft || 0; b.last = p; b.kind = kind; b.kickT = 0; b.safe = 0;
    p.noTake = 0.35; p.hold = 0; p.h = Math.atan2(dx, dz); p.kickA = 0.25; ev(kind === 'shot' ? 'shot' : 'pass');
    if (kind === 'shot') { M.stat[p.team].shots++; p.st.shots++; }
  }
  function give(p) { const b = M.ball, was = b.owner; b.owner = p; b.vx = b.vz = b.vy = 0; b.y = 0; p.hold = 0; p.think = (p.ai ? skill(p).think * rand(0.7, 1.3) : 0); p.expect = 0;
    // a pass that reached a teammate counts for the passer
    if (b.kind === 'pass' && b.last && b.last !== p && b.last.team === p.team) { M.stat[p.team].passes++; b.last.st.passes++; if (b.last.mine) { praise('👏 Nice pass!'); if (M.drill && M.drill.onPass) M.drill.onPass(p); } else if (b.last.pid) ev('nice', b.last.i); b.assist = b.last; } else if (!b.last || b.last.team !== p.team) b.assist = null;
    if (was && was.team !== p.team) { p.st.tackles++; if (p.mine && M.drill && M.drill.onWin) M.drill.onWin(); }
    b.kind = null; b.last = p; }
  const skill = p => M.vs || p.team === M.myTeam ? DIFFS.mate : M.diff;          // your own side's computer players are steady helpers; the other side plays at the level you picked
  function shootDir(p, dx, dz, assist) {            // a shot pointed roughly at the goal is steered inside the posts; where between them is up to the player
    const s = p.team ? -1 : 1, gx = s * HL;
    if (dx * s > 0.2) { const t = (gx - p.x) / dx, zc = p.z + dz * t; if (Math.abs(zc) < GW + assist) { const zt = clamp(zc, -GW + 0.75, GW - 0.75), ax = gx - p.x, az = zt - p.z, L = Math.hypot(ax, az) || 1; return [ax / L, az / L]; } }
    return [dx, dz];
  }
  function passTo(p, m, soft) { const d = d2(p, m), sp = clamp(7.5 + d * 0.95, 10, 20) * (soft ? 0.9 : 1), t = d / sp * 0.8, tx = clamp(m.x + m.vx * t, -HL + 1, HL - 1), tz = clamp(m.z + m.vz * t, -HW + 1, HW - 1); m.expect = 1.6; kick(p, tx - p.x, tz - p.z, sp, d > 13 ? 3.2 : 0.6, 'pass'); }
  function bestMate(p, dx, dz) {              // the teammate the stick points at; with no clear pick, the nearest one
    let best = null, bs = -1e9; for (const m of mates(p)) { const ax = m.x - p.x, az = m.z - p.z, d = Math.hypot(ax, az) || 1, dot = (ax * dx + az * dz) / d, sc = dot * 10 - d * 0.25; if (sc > bs) { bs = sc; best = m; } } return best;
  }
  function steal(p, o) { const b = M.ball; give(p); o.stun = 0.5; o.noTake = 0.9; b.safe = 0.4; ev('steal'); }
  function ballTick(dt) {
    const b = M.ball; b.kickT += dt; if (b.safe > 0) b.safe -= dt;
    if (b.owner) {
      const o = b.owner, fx = Math.sin(o.h), fz = Math.cos(o.h), k = Math.min(1, dt * 16), tx = o.x + fx * (PR + BR + 0.08), tz = o.z + fz * (PR + BR + 0.08);
      b.spin += Math.hypot(tx - b.x, tz - b.z) / BR; b.x += (tx - b.x) * k; b.z += (tz - b.z) * k; b.y = 0; b.vx = o.vx; b.vz = o.vz;
      b.x = clamp(b.x, -HL - 0.15, HL + 0.15); b.z = clamp(b.z, -HW - 0.15, HW + 0.15);
      // an opponent who gets a foot on the ball can win it
      if (b.safe <= 0 && M.phase === 'play') for (const q of M.players) {
        if (q.team === o.team || q.stun > 0) continue; const d = Math.hypot(q.x - b.x, q.z - b.z);
        if (q.tackle > 0 && d < 1.35 && !q.tkDone) { q.tkDone = 1; if (!q.ai || Math.random() < skill(q).tkOk) { steal(q, o); break; } }
        else if (d < 0.78 && Math.random() < (q.ai ? skill(q).steal : 2.6) * dt) { steal(q, o); break; }
      }
      return;
    }
    // loose: it rolls, bounces off the boards and slows down on the grass
    b.vy -= 22 * dt; b.x += b.vx * dt; b.z += b.vz * dt; b.y += b.vy * dt; b.spin += Math.hypot(b.vx, b.vz) * dt / BR;
    if (b.y < 0) { b.y = 0; if (b.vy < -2.5) { b.vy = -b.vy * 0.5; } else b.vy = 0; }
    const fr = Math.exp(-(b.y > 0.05 ? 0.25 : 0.95) * dt); b.vx *= fr; b.vz *= fr;
    if (!b.goal) {
      const inMouth = Math.abs(b.z) < GW - BR * 0.5 && b.y < GH - BR;
      if (Math.abs(b.x) > HL + BR && inMouth) { goal(b.x > 0 ? 0 : 1); }
      else if (Math.abs(b.x) > HL + 0.2 && !inMouth) { if (Math.abs(b.z) < GW + 0.2 && b.y < GH + 0.2 && Math.abs(b.x) < HL + 0.6) ev('post'); b.x = Math.sign(b.x) * (HL + 0.2); b.vx = -b.vx * 0.7; ev('wall'); }
      if (Math.abs(b.z) > HW + 0.2) { b.z = Math.sign(b.z) * (HW + 0.2); b.vz = -b.vz * 0.7; ev('wall'); }
    } else {                                       // in the net
      const lim = HL + GD - 0.1; if (Math.abs(b.x) > lim) { b.x = Math.sign(b.x) * lim; b.vx *= -0.15; } if (Math.abs(b.z) > GW - 0.2) { b.z = Math.sign(b.z) * (GW - 0.2); b.vz *= -0.2; } const f2 = Math.exp(-5 * dt); b.vx *= f2; b.vz *= f2;
    }
    if (b.goal || M.phase !== 'play') return;
    // the first player to reach it takes it; a hard shot is too fast to trap and bounces off instead
    let best = null, bd = 1e9; for (const q of M.players) { if (q.stun > 0 || q.noTake > 0) continue; const d = Math.hypot(q.x - b.x, q.z - b.z); if (d < PR + BR + (q.tackle > 0 ? 0.6 : q.role === 'keep' && b.kind === 'shot' ? 0.22 + skill(q).reach : 0.22) && b.y < (q.role === 'keep' ? 2.4 : 1.3) && d < bd) { bd = d; best = q; } }
    if (best) {
      const q = best, rel = Math.hypot(b.vx - q.vx, b.vz - q.vz), keep = q.role === 'keep', lim = keep ? skill(q).keepCatch : q.ai ? 13.5 : 15.5;
      const toGoal = b.kind === 'shot' && b.last && b.last.team !== q.team;
      if (rel < lim) { if (toGoal) { M.stat[q.team].saves++; q.st.saves++; ev('save', b.last.i); } give(q); }
      else { const nx = (b.x - q.x) / (bd || 1), nz = (b.z - q.z) / (bd || 1), dot = b.vx * nx + b.vz * nz; if (dot < 0) { b.vx = (b.vx - 1.7 * dot * nx) * 0.5; b.vz = (b.vz - 1.7 * dot * nz) * 0.5; b.vy = Math.max(b.vy, 2.5); } q.noTake = 0.3; q.stun = Math.max(q.stun, 0.12); if (toGoal) { M.stat[q.team].saves++; q.st.saves++; ev('save', b.last.i); b.kind = null; } ev('wall'); }
    }
  }
  function goal(team) {
    const b = M.ball, T = M.teams[team]; b.goal = 1; T.score++; M.phase = 'goal'; M.pt = 3.0; M.lastGoal = team;
    const sc = b.last, ownGoal = sc && sc.team !== team; M.scorer = ownGoal ? null : sc;
    if (sc && !ownGoal) { sc.st.goals++; if (b.assist && b.assist !== sc && b.assist.team === team) b.assist.st.assists++; }
    ev('goal', team, ownGoal ? 'Own goal!' : sc ? sc.name : '');
    if (M.drill && M.drill.onGoal) M.drill.onGoal(team);
  }

  // ---------- things that happen (sounds, banners); the host tells the other players about them ----------
  function ev(k, a, b2) { if (M.guest) return; M.evs.push([++M.evN, k, a == null ? 0 : a, b2 || '']); if (M.evs.length > 10) M.evs.shift(); show(k, a, b2); }
  function show(k, a, b2) {
    if (k === 'shot') TT.sfx.hit(); else if (k === 'pass') TT.sfx.shake(); else if (k === 'steal') TT.sfx.throw(); else if (k === 'wall') TT.sfx.blip(); else if (k === 'post') TT.sfx.open(); else if (k === 'save') { TT.sfx.whoosh(); const sh = M.players[a]; if (sh && sh.mine) tip('corner', 'Saved! Aim for the corners, away from the goalkeeper.'); } else if (k === 'nice') { const q = M.players[a]; if (q && q.mine) praise('👏 Nice pass!'); }
    else if (k === 'whistle') { TT.sfx.up(1.1); setTimeout(() => TT.sfx.up(1.1), 160); }
    else if (k === 'goal') { TT.sfx.caught(); TT.sfx.wind(); setTimeout(() => TT.sfx.wind(), 350); big('GOAL!', 2.4); $('scBig').classList.add('goal'); M.shake = 0.5;
      const mineTeam = a === M.myTeam; $('scTask').textContent = (b2 ? b2 + (b2 === 'Own goal!' ? '' : ' scores') + (mineTeam ? '! 🎉' : '.') : ''); $('scTask').className = 'on'; setTimeout(() => { if ($('scTask') && !(M && M.drill)) $('scTask').className = ''; }, 2600);
      confetti(a); }
  }
  let conf = [];
  function confetti(team) { const x0 = (team ? -1 : 1) * (HL - 2); for (let i = 0; i < 36; i++) { const m = P(dyn, 'box', TT.glow(pick([0xffd23a, 0xff6a9a, 0x6ad8ff, 0xffffff, TEAM_COL[team]])), [x0 + rand(-3, 3), rand(1, 3), rand(-4, 4)], [0.18, 0.18, 0.04]); conf.push({ m, vx: rand(-4, 4), vy: rand(6, 12), vz: rand(-4, 4), t: rand(1.6, 2.6) }); } }
  function confTick(dt) { for (let i = conf.length - 1; i >= 0; i--) { const c = conf[i]; c.t -= dt; c.vy -= 14 * dt; c.m.position.x += c.vx * dt; c.m.position.y = Math.max(0.05, c.m.position.y + c.vy * dt); c.m.position.z += c.vz * dt; c.m.rotation.x += dt * 9; c.m.rotation.y += dt * 7; if (c.t <= 0) { dyn.remove(c.m); conf.splice(i, 1); } } }

  // ---------- the computer players ----------
  function teamCtx(T) {
    const b = M.ball, ps = M.players.filter(p => p.team === T), ours = b.owner && b.owner.team === T; let chaser = null, cd = 1e9, hd = 1e9;
    for (const p of ps) { const d = Math.hypot(p.x - b.x, p.z - b.z); if (!p.ai) { hd = Math.min(hd, d); continue; } if (p.role === 'keep' && !(Math.hypot(b.x - (T ? HL : -HL), b.z) < 6 && !b.owner)) continue; if (p.stun > 0) continue; if (d < cd) { cd = d; chaser = p; } }
    if (!ours && chaser) { if (!b.owner && hd < cd - 2) chaser = null; }          // a loose ball nearer to a human teammate is theirs to collect
    return { ours, chaser, humanNear: hd };
  }
  function aiPlayer(p, C, dt) {
    const b = M.ball, D = skill(p), s = p.team ? -1 : 1, ogx = -s * HL, tgx = s * HL; let tx = p.x, tz = p.z, spd = D.spd, slow = 0.7;
    p.think -= dt; p.sideT -= dt;
    if (p.role === 'drill') {                           // the passing lesson: wait for the pass, then stand where the lesson says
      if (b.owner === p) { p.wx = p.wz = 0; return; }
      if (p.expect > 0 || !b.owner && M.me && Math.hypot(b.x - p.x, b.z - p.z) < Math.hypot(b.x - M.me.x, b.z - M.me.z) - 1) { tx = b.x + b.vx * 0.2; tz = b.z + b.vz * 0.2; } else { tx = p.tx; tz = p.tz; }
      const dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz), k = d < 0.2 ? 0 : Math.min(1, d); p.wx = d ? dx / d * spd * k : 0; p.wz = d ? dz / d * spd * k : 0; return;
    }
    if (b.owner === p && p.role === 'keep' && M.drill) { p.wx = p.wz = 0; return; }
    if (b.owner === p) {
      p.hold += dt; spd = D.spdBall; const dg = Math.hypot(tgx - p.x, p.z), nr = nearestOpp(p), keep = p.role === 'keep';
      const hm = mates(p).find(m => m.call > 0);
      if (p.think <= 0 && !keep && (dg < 5 || dg < D.range && laneClear(p, tgx, 0, 0.9))) {                // shoot at the corner the keeper is further from
        const gk = opps(p).reduce((a, o) => Math.abs(o.x - tgx) < Math.abs(a.x - tgx) ? o : a), zt = (gk.z > 0 ? -1 : 1) * (GW - 0.9) * rand(0.6, 1), a = Math.atan2(zt - p.z, tgx - p.x) + rand(-D.err, D.err);
        kick(p, Math.cos(a), Math.sin(a), D.pow * rand(0.9, 1.1), rand(0.5, 3), 'shot'); p.think = 1; return;
      }
      if (p.think <= 0 && (hm || nr.d < 2.4 || p.hold > (keep ? 0.7 : D.holdMax))) {
        let best = null, bs = -3; for (const m of mates(p)) { if (m.role === 'keep' && !keep) continue; if (!laneClear(p, m.x, m.z, 1.5)) continue; const d = d2(p, m); if (d < 3) continue; const sc = s * (m.x - p.x) * 0.45 + Math.min(6, nearestOpp(m).d) * 0.6 + (m.ai ? 0 : D.mate ? 4 : 1.5) + (m.call > 0 ? 8 : 0) - (d > 18 ? 3 : 0); if (sc > bs) { bs = sc; best = m; } }
        if (best) { passTo(p, best); p.think = 0.6; return; }
        if (keep) { kick(p, s * 1, (nr.o && nr.o.z > p.z ? -1 : 1) * 0.5, 19, 6.5, 'pass'); p.think = 0.6; return; }
        p.think = 0.35;
      }
      // dribble at the goal, swerving round the nearest defender
      if (p.think <= 0 && !keep && p.hold > 4.5) { const a = Math.atan2(rand(-GW, GW) - p.z, tgx - p.x); kick(p, Math.cos(a), Math.sin(a), D.pow, 2, dg < 16 ? 'shot' : 'pass'); p.think = 1; return; }
      tx = p.x + s * 5; tz = p.z * 0.75 + clamp(-p.z, -1, 1) * 0.5;
      if (s * p.x > HL - 5.5 && Math.abs(p.z) > 2.5) { tx = s * (HL - 4.5); tz = Math.sign(p.z) * 1.5; }          // at the byline: cut inside toward the goal
      else if (nr.o && nr.d < 4.2 && s * (nr.o.x - p.x) > -0.6) { const sd = Math.abs(p.z - nr.o.z) > 0.3 ? Math.sign(p.z - nr.o.z) : p.side; tz = p.z + sd * 4.5 * (1 - nr.d / 4.2 + 0.3); }
      if (keep) { tx = ogx + s * 2.5; tz = p.z; spd = 2; }
      tz = clamp(tz, -HW + 1.4, HW - 1.4); slow = 1;
    } else if (p.role === 'keep') {
      spd = D.keepSpd; tx = ogx + s * 1.0; tz = clamp(b.z * 0.5, -GW + 0.5, GW - 0.5);
      const toward = -s * b.vx;                         // how fast the ball is coming at this goal
      if (!b.owner && toward > 3) { const t = (ogx - b.x) / b.vx; if (t > 0 && t < 1.7) { const zc = b.z + b.vz * t; if (Math.abs(zc) < GW + 1.2) { if (b.kickT > D.react) { tz = clamp(zc, -GW - 0.2, GW + 0.2); tx = ogx + s * 0.7; spd = D.keepDive; } } } }
      else if (!b.owner && C.chaser === p) { tx = b.x; tz = b.z; spd = D.spd; }
      else if (b.owner && b.owner.team !== p.team && Math.hypot(b.x - ogx, b.z) < 8) { const L = Math.hypot(b.x - ogx, b.z) || 1; tx = ogx + (b.x - ogx) / L * 1.9; tz = b.z / L * 1.9; }          // step out to narrow the angle
    } else if (C.ours && b.owner && b.owner.team === p.team) {
      const o = b.owner;
      if (p.expect > 0) { tx = b.x + b.vx * 0.2; tz = b.z + b.vz * 0.2; }
      else if (p.role === 'back') { tx = clamp(o.x - s * 7, Math.min(ogx + s * 4, ogx + s * 16), Math.max(ogx + s * 4, ogx + s * 16)); tz = o.z * 0.5; }
      else {                                              // get open: ahead of the ball and out to one side
        if (p.sideT <= 0) { p.sideT = 1.4; const a = nearestOpp(p, o.x + s * 7, 6).d, c = nearestOpp(p, o.x + s * 7, -6).d; p.side = Math.abs(o.z) > 4 ? -Math.sign(o.z) : a > c + 1 ? 1 : c > a + 1 ? -1 : p.side; }
        tx = clamp(o.x + s * (p.role === 'fwd' ? 8.5 : 6.5), -HL + 3, HL - 3.5); tz = clamp(p.side * (p.role === 'fwd' ? 5 : 6.5) + o.z * 0.2, -HW + 2, HW - 2);
      }
    } else if (C.chaser === p) {
      const o = b.owner && b.owner.team !== p.team ? b.owner : null;
      if (o) { const gxv = ogx - o.x, gzv = -o.z, L = Math.hypot(gxv, gzv) || 1, d = d2(p, o);
        if (d > 2.4) { tx = o.x + gxv / L * 1.2; tz = o.z + gzv / L * 1.2; } else { tx = b.x; tz = b.z; }                     // get goal-side first, then go for the ball
        if (Math.hypot(p.x - b.x, p.z - b.z) < 1.3 && p.tcd <= 0 && Math.random() < D.tackle * dt) lunge(p);
        if (C.humanNear < 2.2 && d > 2) { tx = o.x + gxv / L * 4.5; tz = o.z + gzv / L * 4.5; }                               // a human teammate is already on the ball: cover behind them
      } else { const lead = Math.min(0.45, Math.hypot(p.x - b.x, p.z - b.z) / 14); tx = b.x + b.vx * lead; tz = b.z + b.vz * lead; }
      slow = 1;
    } else {
      // defending without the ball: stay between the danger and our own goal
      if (p.role === 'fwd') { tx = clamp(b.x * 0.5 + s * 4, -HL + 4, HL - 4); tz = clamp(-Math.sign(b.z || 1) * 4.5, -HW + 2, HW - 2); }
      else if (p.role === 'mid' && M.n > 2 || p.role === 'mid' && C.chaser) {
        let m = null, mv = 1e9; for (const o of opps(p)) { if (o === b.owner) continue; const v = s * o.x; if (v < mv) { mv = v; m = o; } }
        if (m) { tx = m.x + (ogx - m.x) * 0.25; tz = m.z + (0 - m.z) * 0.25; } else { tx = b.x + (ogx - b.x) * 0.5; tz = b.z * 0.5; }
      } else { tx = b.x + (ogx - b.x) * 0.55; tz = b.z * 0.45; if (Math.abs(tx - ogx) < 3.5) tx = ogx + s * 3.5; }
    }
    tx = clamp(tx, -HL + 0.4, HL - 0.4); tz = clamp(tz, -HW + 0.4, HW - 0.4);
    const dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz), k = d < 0.15 ? 0 : Math.min(1, d / slow);
    p.wx = d ? dx / d * spd * k : 0; p.wz = d ? dz / d * spd * k : 0;
  }
  function lunge(p) { p.tackle = 0.28; p.tcd = p.ai ? 1.3 : 0.8; p.tkDone = 0; const fx = Math.sin(p.h), fz = Math.cos(p.h); p.vx = fx * 11; p.vz = fz * 11; ev('lunge'); }

  // ---------- the player holding this device ----------
  function stick() { const I = TT.input || { x: 0, y: 0, keys: {} }, k = I.keys; let x = I.x + (k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0), z = I.y + (k.KeyS || k.ArrowDown ? 1 : 0) - (k.KeyW || k.ArrowUp ? 1 : 0); const m = Math.hypot(x, z); if (m > 1) { x /= m; z /= m; } return [x, z, Math.min(1, m)]; }
  function humanTick(p, dt) {
    const b = M.ball, [ix, iz, mag] = stick(), has = b.owner === p, top = has ? HUMAN.spdBall : HUMAN.spd, on = mag > 0.15;
    p.wx = on ? ix * top : 0; p.wz = on ? iz * top : 0;
    const aim = on ? [ix / mag, iz / mag] : [Math.sin(p.h), Math.cos(p.h)];
    if (M.phase !== 'play') { btn.tapS = btn.tapP = btn.relS = 0; return; }
    if (btn.shoot) { btn.shootT += dt; if (btn.shootT > 0.6) { btn.relS = 1; btn.shoot = 0; } }
    if (has) {
      if (btn.relS) { const pw = clamp(btn.shootT / 0.55, 0, 1), d = shootDir(p, aim[0], aim[1], 3.5); act(p, { t: 'shoot', dx: d[0], dz: d[1], pw: 16.5 + pw * 9, lf: 1 + pw * 4.5 }); }
      else if (btn.tapP) { act(p, { t: 'pass', dx: aim[0], dz: aim[1] }); }
    } else {
      if (btn.tapS && p.tcd <= 0 && p.stun <= 0) act(p, { t: 'tackle' });
      if (btn.tapP) act(p, { t: 'call' });
    }
    btn.tapS = btn.tapP = btn.relS = 0;
  }
  // what a human asked for; on a guest's device it is sent to the host, who does it
  function act(p, a) { if (M.guest) { M.out.push(a); if (a.t === 'tackle') { p.tackle = 0.28; p.tcd = 0.8; const fx = Math.sin(p.h), fz = Math.cos(p.h); p.vx = fx * 11; p.vz = fz * 11; } return; } doAct(p, a); }
  function doAct(p, a) {
    const b = M.ball;
    if (a.t === 'shoot' && b.owner === p) kick(p, a.dx, a.dz, clamp(a.pw, 10, 26), clamp(a.lf, 0, 6), 'shot');
    else if (a.t === 'pass' && b.owner === p) { const m = bestMate(p, a.dx, a.dz); if (m) passTo(p, m); else kick(p, a.dx, a.dz, 13, 0.5, 'pass'); }
    else if (a.t === 'tackle' && b.owner !== p && p.tcd <= 0) lunge(p);
    else if (a.t === 'call') { p.call = 1.2; ev('call', p.i); }
  }

  // ---------- moving everyone ----------
  function movePlayer(p, dt) {
    if (p.stun > 0) p.stun -= dt; if (p.noTake > 0) p.noTake -= dt; if (p.tcd > 0) p.tcd -= dt; if (p.call > 0) p.call -= dt; if (p.expect > 0) p.expect -= dt; if (p.kickA > 0) p.kickA -= dt;
    if (p.tackle > 0) { p.tackle -= dt; if (p.tackle <= 0 && M.ball.owner !== p) p.stun = Math.max(p.stun, p.ai ? 0.55 : 0.22); }
    else { const k = Math.min(1, dt * 9), f = p.stun > 0 ? 0.3 : 1; p.vx += ((p.wx || 0) * f - p.vx) * k; p.vz += ((p.wz || 0) * f - p.vz) * k; }
    p.x = clamp(p.x + p.vx * dt, -HL + 0.2, HL - 0.2); p.z = clamp(p.z + p.vz * dt, -HW + 0.2, HW - 0.2);
    const sp = Math.hypot(p.vx, p.vz); if (sp > 0.6 && p.tackle <= 0) p.h = TT.angLerp(p.h, Math.atan2(p.vx, p.vz), Math.min(1, dt * 12)); p.mv = clamp(sp / 5.2, 0, 1.4);
  }
  function separate() { const ps = M.players; for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) { const a = ps[i], c = ps[j], dx = c.x - a.x, dz = c.z - a.z, d = Math.hypot(dx, dz), min = PR * 1.8; if (d < min && d > 0.001) { const k = (min - d) / d * 0.5, ka = a.remote ? 0 : c.remote ? 2 : 1, kc = c.remote ? 0 : a.remote ? 2 : 1; a.x -= dx * k * ka; a.z -= dz * k * ka; c.x += dx * k * kc; c.z += dz * k * kc; } } }
  function place(t, dt) {
    for (const p of M.players) {
      const r = p.root; if (p.hop > 0) p.hop -= dt; r.position.set(p.x, p.hop > 0 ? Math.abs(Math.sin(p.hop * 9)) * 0.5 : 0, p.z); r.rotation.y = p.h;
      if (p.kind === 'h') TT.animHuman(p.model, t, p.mv); else TT.animCreature(p.model, t, p.mv);
      if (p.mine) { const k = 1 + Math.sin(t * 6) * 0.08; p.ring.scale.set(k, k, 1); }
      if (p.call > 0 && p.lab) p.lab.position.y = 3.1 + Math.sin(t * 20) * 0.12;
    }
    const b = M.ball, o = ballO; o.position.set(b.x, b.y + BR * 1.3, b.z); const mvx = b.vx, mvz = b.vz, L = Math.hypot(mvx, mvz); if (L > 0.05) { o.rotation.set(0, 0, 0); o.rotateOnWorldAxis(AX.set(mvz / L, 0, -mvx / L), b.spin); }
    ballSh.position.set(b.x, 0.035, b.z); const sk = 0.42 * (1 + b.y * 0.25); ballSh.scale.set(sk, sk, 1); ballSh.material.opacity = 0.3 / (1 + b.y * 0.5);
  }
  let ballO = null, ballSh = null; const AX = new THREE.Vector3();

  // ---------- kick-offs and the flow of a match ----------
  const KO = [[-1.3, 0], [-7.5, 4], [-10, -4.5]];
  function kickoff(kTeam, first) {
    const b = M.ball; Object.assign(b, { x: 0, z: 0, y: 0, vx: 0, vz: 0, vy: 0, owner: null, goal: 0, last: null, kind: null, assist: null, kickT: 9, safe: 0 });
    for (const T of [0, 1]) { const ps = M.players.filter(p => p.team === T), s = T ? -1 : 1;
      // the goalkeeper takes the goal; everyone else lines up from the centre circle back
      const order = ps.filter(p => p.role !== 'keep');
      for (const p of ps) if (p.role === 'keep') { p.x = s * (-HL + 1.2); p.z = 0; }
      order.forEach((p, i) => { const sl = KO[Math.min(i, 2)]; let x = sl[0], z = sl[1]; if (i === 0 && T !== kTeam) x = -4.6; p.x = s * x; p.z = z; });
      ps.forEach(p => { p.vx = p.vz = p.wx = p.wz = 0; p.h = s * 1.57; p.stun = p.noTake = p.tackle = p.tcd = p.call = p.expect = 0; p.gest(null); p.rx = p.x; p.rz = p.z; p.rh = p.h; p.rmv = 0; }); }
    M.phase = 'count'; M.pt = first ? 3.2 : 1.8; M.cnt = -1; M.resetN = (M.resetN || 0) + 1;
  }
  function endMatch() {
    if (M.phase === 'end') return; M.phase = 'end'; M.pt = 2.2; ev('whistle'); big('Full time!', 2.2, 1);
    const a = M.teams[M.myTeam].score, c = M.teams[1 - M.myTeam].score; M.result = a > c ? 'win' : a < c ? 'lose' : 'draw';
    for (const p of M.players) if (p.team === (a >= c ? M.myTeam : 1 - M.myTeam)) { p.gest('cheer'); p.hop = 2; }
  }
  function finish(why) {
    if (!M) return; const m = M, out = { result: why === 'quit' ? 'quit' : m.result, a: m.teams[m.myTeam].score, b: m.teams[1 - m.myTeam].score, my: m.my, stat: m.stat[m.myTeam], drill: m.drill ? m.drill.k : null, done: m.drill ? !!m.drill.done : false, n: m.n, opp: m.opp, vs: m.vs, net: m.net, names: [m.teams[m.myTeam].n, m.teams[1 - m.myTeam].n] };
    if (m.net && m.host && why === 'quit') netSend({ k: 'end', m: m.id }); if (m.net && m.guest && why === 'quit' && m.me) netSend({ k: 'bye', m: m.id, to: m.hostId, i: m.me.i }); clearInterval(netIv); netIv = null;
    M = null; conf = []; unbuild(dyn); hudEl.className = 'hide'; btn.shoot = btn.pass = 0;
    m.res(out);
  }

  SC.update = function (dt, t, camera) {
    if (!M) return; const b = M.ball;
    if (M.tipCd > 0) M.tipCd -= dt;
    if (!TT.dialogOpen) {
      if (M.phase === 'count') {
        M.pt -= dt; const n = Math.ceil(M.pt - 0.6); if (n !== M.cnt && !M.guest) { M.cnt = n; if (n > 0) { evShow('cnt', n); } }
        if (M.pt <= 0 && !M.guest) { M.phase = 'play'; evShow('go'); }
      } else if (M.phase === 'goal') { M.pt -= dt; if (M.scorer && M.pt < 2.6 && !M.scorer.cel) { M.scorer.cel = 1; M.scorer.gest('cheer'); M.scorer.hop = 2; }
        if (M.pt <= 0 && !M.guest) { for (const p of M.players) p.cel = 0; $('scBig').classList.remove('goal'); if (M.drill) M.drill.reset(); else if (M.sudden) endMatch(); else kickoff(1 - M.lastGoal); }
      } else if (M.phase === 'end') { M.pt -= dt; if (M.pt <= 0) { finish(); return; } }
      else if (M.phase === 'play' && !M.guest) {
        if (!M.drill && !M.sudden) { M.clock -= dt; if (M.clock <= 0) { if (M.teams[0].score === M.teams[1].score && !M.noSudden) { M.sudden = 1; M.sudT = 60; big('Next goal wins!', 2, 1); ev('whistle'); } else endMatch(); } }
        else if (M.sudden) { M.sudT -= dt; if (M.sudT <= 0) endMatch(); }
      }
      if (M && M.phase !== 'end' || M && M.pt > 0) step(dt, t);
    }
    if (!M) return;
    place(t, dt); confTick(dt); cam(camera, dt); hudTick(dt);
    if (M && M.lost) { TT.toast('The match ended: the connection was lost.'); finish('quit'); }
  };
  function evShow(k, a) { ev(k, a); }
  const show0 = show;
  show = function (k, a, b2) { if (k === 'cnt') { big(String(a), 0.8); TT.sfx.blip(); } else if (k === 'go') { big('Go!', 0.8); TT.sfx.pick(); TT.sfx.up(1.1); } else if (k === 'call') { const p = M.players[a]; if (p) { p.call = 1.2; if (p.team === M.myTeam && !p.mine) praise('📣 ' + p.name + ' wants the ball!'); } TT.sfx.blip(); } else if (k === 'lunge') TT.sfx.whoosh(); else show0(k, a, b2); };
  function step(dt, t) {
    const play = M.phase === 'play', me = M.me;
    if (M.guest) { guestStep(dt); return; }
    const C = [teamCtx(0), teamCtx(1)];
    for (const p of M.players) {
      if (M.phase === 'count' || M.phase === 'end') { p.wx = p.wz = 0; }
      else if (M.phase === 'goal') { p.wx = p.wz = 0; }
      else if (p.mine && !SC.auto) humanTick(p, dt);
      else if (p.remote) { /* moved by their own device */ }
      else aiPlayer(p, C[p.team], dt);
      if (p.remote) { const k = Math.min(1, dt * 14); p.x += (p.rx - p.x) * k; p.z += (p.rz - p.z) * k; p.h = TT.angLerp(p.h, p.rh, k); p.mv = p.rmv; if (p.stun > 0) p.stun -= dt; if (p.noTake > 0) p.noTake -= dt; if (p.tcd > 0) p.tcd -= dt; if (p.call > 0) p.call -= dt; if (p.tackle > 0) p.tackle -= dt; if (p.expect > 0) p.expect -= dt; }
      else movePlayer(p, dt);
    }
    if (me && M.phase !== 'play') { btn.tapS = btn.tapP = btn.relS = 0; }
    separate(); ballTick(dt);
    if (play && me) coach(me, dt);
    if (M.drill && M.drill.tick && play) M.drill.tick(dt);
  }

  // ---------- the coach: short tips at the moment they matter ----------
  function coach(me, dt) {
    const b = M.ball, s = me.team ? -1 : 1, nr = nearestOpp(me);
    if (b.owner === me) { me.holdT = (me.holdT || 0) + dt; const dg = Math.hypot(s * HL - me.x, me.z);
      if (dg < 10 && laneClear(me, s * HL, 0, 0.9)) tip('shoot', 'You are close to the goal. Shoot! Hold the button for more power.');
      else if (me.holdT > 1.2 && nr.d < 2.8 && mates(me).some(m => laneClear(me, m.x, m.z, 1.4))) tip('pass', 'A defender is close. Pass to your teammate!');
    } else { me.holdT = 0;
      if (b.owner && b.owner.team === me.team) { if (d2(me, b.owner) < 4) tip('space', 'Spread out! Run into open space, then tap Call for the ball.'); }
      else if (b.owner) { if (d2(me, b.owner) < 2.2) tip('tackle', 'Tap Tackle to win the ball!'); else if (s * (me.x - b.x) > 7 && s * b.x < 0) tip('defend', 'Get back! Stay between the ball and your own goal.'); }
    }
  }

  // ---------- the camera: from the side, following the ball ----------
  const camS = { x: 0, z: 0, k: 0 };
  function cam(camera, dt) {
    const b = M.ball, me = M.me, asp = camera.aspect, port = asp < 1, wide = port ? 12 : 19;
    const th = Math.tan(camera.fov * Math.PI / 360) * asp, dist = clamp(wide / th, 24, 62), fx = port ? 1 : 0.62, lim = Math.max(0, HL + 3 - wide);
    let tx = clamp(b.x * fx + (me ? me.x * (1 - fx) * 0.6 : 0), -lim, lim), tz = clamp(b.z * 0.22, -3, 3) + 1.6;
    const k = Math.min(1, dt * 3.2); if (!camS.k) { camS.k = 1; camS.x = tx; camS.z = tz; } camS.x += (tx - camS.x) * k; camS.z += (tz - camS.z) * k;
    let sx = 0, sy = 0; if (M.shake > 0) { M.shake -= dt; sx = rand(-1, 1) * M.shake * 0.5; sy = rand(-1, 1) * M.shake * 0.5; }
    const pt = 0.9; camera.position.set(CX + camS.x + sx, Math.sin(pt) * dist + sy, CZ + camS.z + Math.cos(pt) * dist); camera.lookAt(CX + camS.x, 0, CZ + camS.z);
  }

  // ---------- starting a match ----------
  // o: { n: 2|3, opp: 'rocket'|…, len: seconds, drill, spec: [players], names, vs, host, guest, id }
  SC.start = function (o) {
    return new Promise(res => {
      if (!SC.active) SC.open();
      dyn = new THREE.Group(); dyn.position.set(CX, 0, CZ); scene.add(dyn);
      const tex = new THREE.CanvasTexture(ballCanvas());
      ballO = own(new THREE.Mesh(new THREE.SphereGeometry(BR * 1.3, 14, 10), new THREE.MeshLambertMaterial({ map: tex }))); ballO.castShadow = true; dyn.add(ballO);
      ballSh = new THREE.Mesh(TT.G.disc, new THREE.MeshBasicMaterial({ color: 0x103018, transparent: true, opacity: 0.3, depthWrite: false })); ballSh.material.userData.own = true; ballSh.rotation.x = -Math.PI / 2; dyn.add(ballSh);
      const T = TEAMS[o.opp] || TEAMS.rocket;
      M = { n: o.n, opp: o.opp, len: o.len || 180, clock: o.len || 180, phase: 'count', pt: 3, diff: DIFFS[o.lvl || T.lvl] || DIFFS.easy, vs: !!o.vs, net: !!o.net, host: !o.guest, guest: !!o.guest, id: o.id || 0,
        teams: [{ n: o.names[0], score: 0 }, { n: o.names[1], score: 0 }], players: [], ball: { x: 0, z: 0, y: 0, vx: 0, vz: 0, vy: 0, spin: 0, owner: null, kickT: 9, safe: 0 },
        stat: [{ shots: 0, passes: 0, saves: 0 }, { shots: 0, passes: 0, saves: 0 }], evs: [], hostId: o.hostId || '', lastSt: performance.now(), t0: performance.now(), evN: 0, evSeen: 0, out: [], tipSeen: {}, tipCd: 3, noTips: !!o.noTips, noSudden: !!o.noSudden, res, shake: 0 };
      o.spec.forEach((sp, i) => M.players.push(addPlayer(sp, i)));
      if (SC.auto) { const me = M.players.find(p => p.mine); if (me) { me.role = 'fwd'; me.ai = true; } }
      for (const p of M.players) { p.gest = g => { if (p.kind === 'h') p.model.userData.gesture = g; }; p.remote = !!p.pid && !p.mine && !M.guest; }
      M.me = M.players.find(p => p.mine) || null; M.myTeam = M.me ? M.me.team : 0; M.aiTeam = 1 - M.myTeam; M.my = M.me ? M.me.st : { goals: 0, shots: 0, passes: 0, tackles: 0, saves: 0, assists: 0 };
      // jobs for the computer players on each team
      for (const tm of [0, 1]) { const ai = M.players.filter(p => p.team === tm && p.ai && !p.gk && !p.role), jobs = { 3: ['fwd', 'mid', 'back'], 2: M.n >= 3 ? ['mid', 'back'] : ['fwd', 'back'], 1: ['mid'] }[ai.length] || []; ai.forEach((p, i) => { p.role = jobs[i] || 'mid'; }); }
      for (const p of M.players) if (p.gk) p.role = 'keep';
      $('scA').textContent = o.drill ? '🎓 ' + M.teams[1].n : M.teams[0].n; $('scB').textContent = M.teams[1].n; $('scTop').className = o.drill ? 'lesson' : ''; $('scA').style.background = '#2a8cf0'; $('scB').style.background = '#e8402a';
      lastScore = lastClock = lastLbl = null; camS.k = 0; $('scTask').className = ''; $('scTip').className = ''; $('scBig').className = '';
      hudEl.className = ''; TT.wipeTo(0, 0.5, 1, 0x2f8a40);
      if (o.drill) { M.drill = o.drill(M); M.drill.reset(); } else kickoff(0, true);
            if (!M.drill && M.me) { const m = M; setTimeout(() => { if (M === m) tip('how', 'Stick to move. With the ball: Shoot or Pass. Without it: Tackle or Call.', 1); }, 600); setTimeout(() => { if (M === m) tip('dir', M.myTeam ? 'Your team wears the red rings. Score in the goal on the LEFT ⬅' : 'Your team wears the blue rings. Score in the goal on the RIGHT ➜', 1); }, 5200); }
      if (M.net) netStart();
    });
  };

  // ---------- Soccer School: five short lessons ----------
  const say = lines => TT.say(lines.map(t => ['Coach Kiko', t]));
  const task = t => { const e = $('scTask'); e.textContent = t; e.className = 'on'; };
  const cone = (x, z, c) => { const g = new THREE.Group(); P(g, 'cone', TT.glow(c || 0xff8a2a), [0, 0.3, 0], [0.24, 0.6, 0.24]); g.position.set(x, 0, z); dyn.add(g); return g; };
  const free = (p, x, z, h) => { p.x = x; p.z = z; p.vx = p.vz = p.wx = p.wz = 0; p.h = h == null ? 1.57 : h; p.stun = p.noTake = p.tackle = p.tcd = 0; };
  const putBall = (x, z) => Object.assign(M.ball, { x, z, y: 0, vx: 0, vz: 0, vy: 0, owner: null, goal: 0, last: null, kind: null, kickT: 9 });
  const DRILLS = {
    dribble: m => { const gates = [[-10, -5], [-4, 5], [2, -6], [8, 4], [13, -3], [16, 5]], objs = []; const d = { k: 'dribble', n: 0, gates,
      reset() { free(m.me, -16, 0); putBall(-14.6, 0); gates.forEach((g, i) => { const a = cone(g[0], g[1] - 1.5), c = cone(g[0], g[1] + 1.5); const r = P(dyn, 'torus', TT.glow(0xffe23a), [g[0], 0.08, g[1]], [1.1, 1.1, 0.25], [Math.PI / 2, 0, 0]); objs.push([a, c, r]); }); m.phase = 'play'; d.show(); },
      show() { objs.forEach((o, i) => { o[2].visible = i === d.n; }); task('⚽ Dribble through the gates: ' + d.n + ' of ' + gates.length); },
      tick() { const g = gates[d.n]; if (g && m.ball.owner === m.me && Math.hypot(m.me.x - g[0], m.me.z - g[1]) < 1.5) { d.n++; TT.sfx.pick(); praise('✔ Gate ' + d.n + '!'); d.show(); if (d.n >= gates.length) done(d, 'Great close control!'); } } }; return d; },
    pass: m => { const mate = m.players.find(p => p.team === 0 && !p.mine); const d = { k: 'pass', n: 0, t: 0,
      reset() { free(m.me, -6, 0); free(mate, 4, 3, -1.57); putBall(-4.8, 0); m.phase = 'play'; d.show(); mate.tx = 4; mate.tz = 3; },
      show() { task('➜ Pass to ' + mate.name + ': ' + d.n + ' of 5'); },
      onPass() { d.n++; d.show(); d.t = 0; const a = rand(0, 6.28); mate.tx = clamp(m.me.x + Math.cos(a) * 9, -HL + 3, HL - 3); mate.tz = clamp(m.me.z + Math.sin(a) * 7, -HW + 2, HW - 2); if (d.n >= 5) done(d, 'That is teamwork. Pass and move!'); },
      tick(dt) { const b = m.ball; if (b.owner === mate) { d.t += dt; mate.wx = mate.wz = 0; if (d.t > 0.5 && (m.me.call > 0 || d.t > 2.2) && d2(mate, m.me) > 3) { passTo(mate, m.me, 1); d.t = 0; } else if (d.t > 1 && d2(mate, m.me) <= 3) tip('away', 'Move away from ' + mate.name + ' to make room for the pass.'); } } }; mate.role = 'drill'; return d; },
    shoot: m => { const spots = [[5, -4], [7, 3.5], [3, 0], [9, -1], [6, 5]]; const d = { k: 'shoot', n: 0, i: 0,
      reset() { const sp = spots[d.i++ % spots.length]; free(m.me, sp[0] - 1.4, sp[1]); putBall(sp[0], sp[1]); const k = m.players.find(p => p.team === 1); if (k) free(k, HL - 1, 0, -1.57); m.phase = 'play'; d.show(); },
      show() { task('🥅 Score goals: ' + d.n + ' of 3'); },
      onGoal(team) { if (team === 0) { d.n++; d.show(); if (d.n >= 3) done(d, 'What a finish! Low and into the corner.'); } },
      tick(dt) { const b = m.ball, k = m.players.find(p => p.team === 1); if (k && b.owner === k) { d.t = (d.t || 0) + dt; if (d.t > 0.8) { d.t = 0; d.reset(); } } else if (!b.owner && Math.hypot(b.vx, b.vz) < 0.4 && b.x > HL - 6 && b.kickT > 1.5 && b.kickT < 8) d.reset(); } }; return d; },
    defend: m => { const at = m.players.find(p => p.team === 1); const d = { k: 'defend', n: 0,
      reset() { d.lock = 0; free(m.me, -9, 0); free(at, 5, rand(-5, 5), -1.57); putBall(4, at.z); give(at); m.phase = 'play'; d.show(); },
      show() { task('🛡 Win the ball: ' + d.n + ' of 3'); },
      tick() { if (m.ball.owner === m.me && !d.lock) d.onWin(); },
      onWin() { if (d.lock) return; d.lock = 1; d.n++; d.show(); if (d.n >= 3) done(d, 'Strong defending! You stayed goal-side and timed the tackle.'); else setTimeout(() => { if (M === m && !d.done) d.reset(); }, 900); },
      onGoal() { tip('goalside', 'Stay between the ball and your goal, then tackle.', 1); } }; return d; }
  };
  function done(d, text) { d.done = 1; M.phase = 'end'; M.pt = 1.6; M.result = 'win'; big('Well done!', 1.6, 1); TT.sfx.level(); M.doneText = text; for (const p of M.players) if (p.team === 0) { p.gest('cheer'); p.hop = 1.5; } }
  const LESSONS = [
    ['dribble', 'Dribbling', ['Welcome to Soccer School! I am Coach Kiko.', 'Lesson 1 is dribbling. That means running with the ball close to your feet.', 'Use the stick to run into the ball, then take it through each yellow gate.']],
    ['pass', 'Passing', ['Lesson 2 is passing. Soccer is a team game!', 'Point the stick at your teammate and tap Pass.', 'Then run to a new spot and tap Call to ask for the ball back. Pass and move!']],
    ['shoot', 'Shooting', ['Lesson 3 is shooting.', 'Tap Shoot to kick at the goal. Hold the button longer for more power.', 'The goalkeeper guards the middle, so aim for the corners.']],
    ['defend', 'Defending', ['Lesson 4 is defending.', 'Stay between the ball and your own goal. That is called being goal-side.', 'When the attacker gets close, tap Tackle to win the ball.']],
    ['match', 'Practice match', ['Last lesson: a short practice match, two against two.', 'Dribble, pass, shoot and defend. Remember to spread out and help your teammate.', 'Have fun out there!']]];

  // ---------- the menu and the results (js/game.js gives us SC.G: the save, panels and the fade in and out) ----------
  const G = () => SC.G;
  // your side: you, then your own Pokémon in team order; the last one keeps goal
  function myMons(S, n) { const mons = S.party.map(m => m.sp); for (const d of ['eevee', 'psyduck', 'machop', 'pidgey']) if (mons.length < n && mons.indexOf(d) < 0) mons.push(d); return mons.slice(0, n).map(k => ({ kind: 'm', key: k, name: TT.DEX[k] ? TT.DEX[k][0] : 'Friend' })); }
  function mySpec(n, noKeep) { const S = G().S(), mons = myMons(S, n), out = [{ team: 0, kind: 'h', key: S.ch, name: G().name(), pid: myId() }]; for (let i = 0; i < n - 1; i++) out.push(Object.assign({ team: 0 }, mons[i])); if (!noKeep) out.push(Object.assign({ team: 0, gk: 1 }, mons[n - 1])); return out; }
  const oppSpec = (k, n) => TEAMS[k].who.slice(0, n).map(w => ({ team: 1, kind: w[0], key: w[1], name: w[2] })).concat([{ team: 1, kind: TEAMS[k].keep[0], key: TEAMS[k].keep[1], name: TEAMS[k].keep[2], gk: 1 }]);
  const rec = () => { const S = G().S(); return S.soccer || (S.soccer = { n: 2, opp: 'rocket', len: 180, played: 0, won: 0, goals: 0, school: 0, tips: 1 }); };
  SC.menu = function () {
    const R = rec(), peers = family();
    const opt = (grp, v, label, cur) => '<button class="scopt' + (String(cur) === String(v) ? ' on' : '') + '" data-g="' + grp + '" data-v="' + v + '">' + label + '</button>';
    let h = '<h3>⚽ Soccer Stadium <button id="pClose">✕</button></h3><p class="scsub">Real soccer with your Pokémon as teammates. Move with the stick, then shoot, pass and tackle with the two buttons.</p>' +
      '<div class="scrow"><b>Teams</b>' + opt('n', 2, '2 v 2<small>plus goalkeepers</small>', R.n) + opt('n', 3, '3 v 3<small>plus goalkeepers</small>', R.n) + '</div>' +
      '<div class="scrow"><b>Against</b>' + Object.keys(TEAMS).map(k => opt('opp', k, TEAMS[k].n + '<small>' + LVL_NAME[TEAMS[k].lvl] + '</small>', R.opp)).join('') + '</div>' +
      '<div class="scrow"><b>Match</b>' + opt('len', 120, '2 min', R.len) + opt('len', 180, '3 min', R.len) + opt('len', 300, '5 min', R.len) + '</div>' +
      '<button class="opt scgo" id="scGo">▶ Kick off!</button>' +
      '<button class="opt" id="scSchool">🎓 Soccer School<small>' + (R.school >= LESSONS.length ? 'All 5 lessons done. Play them again any time.' : 'Learn to dribble, pass, shoot and defend. Lesson ' + (R.school + 1) + ' of 5') + '</small></button>';
    if (peers.length) h += '<div class="scrow"><b>Family</b><button class="opt half" id="scCoop">🤝 Same team<small>with ' + peers.map(p => p.nm).join(' and ') + '</small></button><button class="opt half" id="scVs">⚔ Against each other</button></div>';
    else h += '<p class="scnote">👫 When someone in the family is playing at the same time, you can invite them here.</p>';
    h += '<p class="scnote">Played ' + R.played + ' · Won ' + R.won + ' · Your goals ' + R.goals + '</p>';
    G().open(h);
    document.querySelectorAll('.scopt').forEach(b => b.onclick = () => { const g = b.dataset.g; R[g] = g === 'opp' ? b.dataset.v : +b.dataset.v; document.querySelectorAll('.scopt[data-g="' + g + '"]').forEach(x => x.classList.toggle('on', x === b)); TT.sfx.blip(); G().save(); });
    $('scGo').onclick = () => playSolo(); $('scSchool').onclick = () => school(R.school >= LESSONS.length ? 0 : R.school);
    if (peers.length) { $('scCoop').onclick = () => invite(false); $('scVs').onclick = () => invite(true); }
  };
  async function playSolo() {
    const R = rec(), S = G().S(); if (!SC.active && !await G().begin()) return;
    const out = await SC.start({ n: R.n, opp: R.opp, len: R.len, names: [G().name(), TEAMS[R.opp].n], spec: mySpec(R.n).concat(oppSpec(R.opp, R.n)), noTips: !R.tips });
    await results(out);
  }
  async function results(out, keepOpen) {
    const R = rec(), S = G().S(); let prize = 0, extra = '';
    if (out.result !== 'quit' && !out.drill) { R.played++; R.goals += out.my.goals; if (out.result === 'win') { R.won++; prize = out.vs ? 3 : out.opp === 'saiyan' ? 8 : out.opp === 'gym' ? 5 : 3; } else if (out.result === 'draw') prize = 1; if (prize) S.balls += prize; }
    await G().finish();
    if (out.result === 'quit') return;
    if (out.drill) return out;
    const my = out.my, st = out.stat, best = my.goals >= 2 ? 'You scored ' + my.goals + ' goals. What a striker!' : my.assists ? 'You set up a goal with your pass. That is an assist!' : my.passes >= 4 ? my.passes + ' good passes. Great teamwork!' : my.tackles >= 3 ? 'You won the ball ' + my.tackles + ' times. Strong defending!' : my.goals ? 'You scored! Keep shooting for the corners.' : 'Keep passing and moving. The goals will come!';
    const TIPS = ['Pass to a teammate before a defender reaches you.', 'After you pass, run into open space and call for the ball.', 'Shoot low and aim for the corners.', 'When the other team has the ball, get between the ball and your goal.', 'Spread out. Two players in the same spot are easy to defend.', 'Look up before you kick. Is a teammate free?', 'A goalkeeper cannot reach both corners. Pick one!'];
    const h = '<h3>' + (out.result === 'win' ? '🏆 You win!' : out.result === 'draw' ? '🤝 A draw!' : '⚽ Good game!') + ' <button id="pClose">✕</button></h3><p class="scfinal"><b>' + out.names[0] + '</b> ' + out.a + ' – ' + out.b + ' <b>' + out.names[1] + '</b></p>' +
      '<div class="scstats"><span>⚽ Your goals<b>' + my.goals + '</b></span><span>➜ Passes<b>' + my.passes + '</b></span><span>🎯 Shots<b>' + my.shots + '</b></span><span>🦵 Tackles<b>' + my.tackles + '</b></span></div>' +
      '<p class="scbest">' + best + '</p>' + (prize ? '<p class="scnote">You got ' + prize + ' Poké Ball' + (prize > 1 ? 's' : '') + '!</p>' : '') + '<p class="sctip">🧢 Coach\'s tip: ' + pick(TIPS) + '</p>' +
      '<button class="opt scgo" id="scAgain">▶ Play again</button><button class="opt" id="scBack">Back to the adventure</button>';
    G().save(); G().hud(); G().open(h); if (out.result === 'win') TT.sfx.win(); else TT.sfx.level();
    $('scAgain').onclick = () => SC.menu(); $('scBack').onclick = () => G().close();
  }
  async function school(i) {
    const R = rec(), S = G().S(); if (!await G().begin()) return;
    for (; i < LESSONS.length; i++) {
      const L = LESSONS[i], k = L[0], mons = mySpec(2, 1); let o;
      if (k === 'match') o = { n: 2, opp: 'rocket', lvl: 'easy', len: 75, names: [G().name(), 'Team Rocket'], spec: mySpec(2).concat(oppSpec('rocket', 2)), noSudden: 1 };
      else { const spec = k === 'dribble' ? [mons[0]] : k === 'pass' ? mons : k === 'shoot' ? [mons[0], { team: 1, kind: 'm', key: 'psyduck', name: 'Psyduck', gk: 1 }] : [mons[0], { team: 1, kind: 'h', key: 'james', name: 'James', role: 'fwd' }];
        o = { n: 2, opp: 'rocket', lvl: 'easy', len: 0, names: ['Soccer School', L[1]], spec, drill: DRILLS[k] }; }
      const pr = SC.start(o); await TT.wait(0.5); await say(L[2]);
      const out = await pr; if (out.result === 'quit') { await G().finish(); return; }
      if (k !== 'match' && !out.done) { i--; continue; }
      if (i + 1 > R.school) R.school = i + 1; G().save();
      if (k === 'match') await TT.say([
        ['Coach Kiko', 'Full time! ' + out.a + ' – ' + out.b + '. You used everything you learned.', 'Full time! You used everything you learned.'],
        ['Coach Kiko', 'You have finished Soccer School. Now try a real match!']
      ]);
      else await say([M0text(k), 'Ready for the next lesson?']);
    }
    const first = !R.grad; R.grad = 1; if (first) S.balls += 10; await G().finish(); G().save(); G().hud();
    TT.sfx.win(); TT.toast(first ? '🎓 Soccer School complete! You got 10 Poké Balls.' : '🎓 Soccer School complete!'); SC.menu();
  }
  const M0text = k => ({ dribble: 'Great close control! Keeping the ball near your feet makes it hard to steal.', pass: 'That is teamwork. The ball moves faster than any player can run.', shoot: 'What a finish! Corners are the hardest place for a goalkeeper to reach.', defend: 'Strong defending! You stayed goal-side and timed your tackle.' }[k] || 'Well done!');

  // ---------- playing with the family ----------
  // One device hosts: it runs the ball, the referee and the computer players, and tells everyone else what happened about 14 times
  // a second. Every other device moves its own player itself (so the stick feels instant) and sends the host where it is and what
  // it kicked. Messages travel through the family room the game already uses.
  let lobby = null, lobbyT = null, netIv = null; const asked = {};
  const netSend = o => { if (Net && Net.on) Net.send(Object.assign({ e: 's' }, o)); };
  const clean = t => String(t || 'Friend').replace(/[<>&"']/g, '').slice(0, 14);
  const r2 = v => Math.round(v * 100) / 100, r1 = v => Math.round(v * 10) / 10;
  function family() { const out = []; if (!Net || !Net.on) return out; for (const id in Net.peers) { const p = Net.peers[id]; if (p && !p.gone && p.d) out.push({ id: String(id), nm: clean(p.nm || p.d.n) }); } return out; }
  function myCard() { const S = G().S(); return { nm: clean(G().name()), ch: S.ch, mons: myMons(S, 3) }; }
  function invite(vs) {
    const R = rec(), me = myCard(); lobby = { id: Math.random().toString(36).slice(2, 8), host: 1, vs: !!vs, n: R.n, opp: R.opp, len: R.len, joined: [] }; lobbyDraw();
    const ping = () => { if (!lobby || !lobby.host) return; if (!$('scLobby')) { cancelLobby(); return; } netSend({ k: 'inv', m: lobby.id, nm: me.nm, n: lobby.n, vs: lobby.vs ? 1 : 0 }); };
    clearInterval(lobbyT); ping(); lobbyT = setInterval(ping, 2000);
  }
  function cancelLobby() { clearInterval(lobbyT); lobbyT = null; if (lobby) { if (lobby.host) netSend({ k: 'cancel', m: lobby.id }); else netSend({ k: 'leave', m: lobby.id, to: lobby.hostId }); } lobby = null; }
  function lobbyDraw() {
    const L = lobby; if (!L) return;
    if (L.host) {
      G().open('<h3>⚽ Family match <button id="pClose">✕</button></h3><div id="scLobby"><p class="scsub">' + (L.vs ? 'Against each other' : 'Same team, against ' + TEAMS[L.opp].n) + ' · ' + L.n + ' v ' + L.n + ' plus goalkeepers</p><p class="scbest">' + (L.joined.length ? '✅ Ready: ' + L.joined.map(j => j.nm).join(', ') : '📨 Invitation sent. Waiting for the family to tap Join…') + '</p><button class="opt scgo" id="scStart"' + (L.joined.length ? '' : ' style="opacity:.45"') + '>▶ Kick off!</button><button class="opt" id="scCancel">Cancel</button></div>');
      $('scStart').onclick = () => { if (lobby && lobby.joined.length) startFamily(); else TT.toast('Nobody has joined yet.'); }; $('scCancel').onclick = () => { cancelLobby(); SC.menu(); };
    } else {
      G().open('<h3>⚽ Family match <button id="pClose">✕</button></h3><div id="scLobby"><p class="scbest">You are in! Waiting for ' + L.hostNm + ' to kick off…</p><button class="opt" id="scCancel">Leave</button></div>');
      $('scCancel').onclick = () => { cancelLobby(); G().close(); };
      clearInterval(lobbyT); lobbyT = setInterval(() => { if (!lobby || lobby.host) return; if (!$('scLobby')) cancelLobby(); else if (performance.now() - lobby.seen > 9000) { cancelLobby(); G().close(); TT.toast('The match was cancelled.'); } }, 1000);
    }
  }
  async function startFamily() {
    const L = lobby, me = myCard(), spec = [], A = [], B = []; clearInterval(lobbyT); lobbyT = null; lobby = null;
    [{ id: myId(), nm: me.nm, ch: me.ch, mons: me.mons }].concat(L.joined).forEach((h, i) => (L.vs && i % 2 ? B : A).push(h));
    // each side: its humans first, then the first human's Pokémon fill the empty places and keep goal
    const fill = (t, hs) => { hs.slice(0, L.n).forEach(h => spec.push({ team: t, kind: 'h', key: h.ch, name: h.nm, pid: h.id })); const mons = hs[0].mons; let k = 0; for (let i = Math.min(hs.length, L.n); i < L.n; i++) spec.push(Object.assign({ team: t }, mons[k++ % mons.length])); spec.push(Object.assign({ team: t, gk: 1 }, mons[k % mons.length])); };
    fill(0, A); if (L.vs) fill(1, B); else oppSpec(L.opp, L.n).forEach(sp => spec.push(sp));
    const o = { n: L.n, opp: L.opp, len: L.len, vs: L.vs ? 1 : 0, lvl: L.vs ? 'normal' : TEAMS[L.opp].lvl, names: L.vs ? [A[0].nm + "'s team", B[0].nm + "'s team"] : ['Trainer Town', TEAMS[L.opp].n], spec, net: 1, id: L.id };
    if (!await G().begin()) return;
    netSend({ k: 'start', m: o.id, o }); setTimeout(() => netSend({ k: 'start', m: o.id, o }), 700);          // sent twice in case the first one is lost
    await results(await SC.start(o));
  }
  function netStart() { clearInterval(netIv); netIv = setInterval(netPump, 70); }
  function toAI(p) { p.pid = null; p.ai = true; p.remote = false; p.role = p.role || 'mid'; if (p.lab) { p.root.remove(p.lab); p.lab = null; } }
  function netPump() {
    const m = M; if (!m || !m.net) { clearInterval(netIv); netIv = null; return; } const now = performance.now();
    if (m.guest) {
      const me = m.me; if (me) netSend({ k: 'in', m: m.id, to: m.hostId, i: me.i, x: r2(me.x), z: r2(me.z), h: r2(me.h), v: r2(me.mv), rn: m.resetN || 0, a: m.out.splice(0, 4) });
      if (now - m.lastSt > 7000 && m.phase !== 'end') m.lost = 1;
      return;
    }
    for (const p of m.players) if (p.remote && now - (p.lastIn || m.t0) > 7000) toAI(p);          // someone dropped out: the computer takes over their player
    const b = m.ball;
    netSend({ k: 'st', m: m.id, c: r1(m.clock), ph: m.phase, pt: r2(m.pt), sd: m.sudden ? 1 : 0, sc: [m.teams[0].score, m.teams[1].score], rn: m.resetN || 0, pz: TT.paused ? 1 : 0,
      b: [r2(b.x), r2(b.z), r2(b.y), r1(b.vx), r1(b.vz), r1(b.vy), b.owner ? b.owner.i : -1, b.goal ? 1 : 0],
      p: m.players.map(p => [r2(p.x), r2(p.z), r2(p.h), r1(p.mv), (p.stun > 0 ? 1 : 0) | (p.hop > 0 ? 2 : 0) | (p.tackle > 0 ? 8 : 0), p.pid ? 1 : 0]), ev: m.evs,
      st: m.phase === 'end' ? m.players.filter(p => p.pid || p.st.goals).map(p => [p.i, p.st]) : 0 });
  }
  function guestSnap(d) {
    const m = M, me = m.me; m.lastSt = performance.now(); m.pz = d.pz; m.clock = d.c; m.sudden = d.sd; m.teams[0].score = d.sc[0]; m.teams[1].score = d.sc[1];
    if (Array.isArray(d.ev)) for (const e of d.ev) if (e[0] > m.evSeen) { m.evSeen = e[0]; show(e[1], e[2], e[3]); }
    const snap = d.rn !== m.resetN; m.resetN = d.rn;
    d.p.forEach((q, i) => { const p = m.players[i]; if (!p) return; p.rx = q[0]; p.rz = q[1]; p.rh = q[2]; p.rmv = q[3];
      if (q[4] & 2 && p.hop <= 0) { p.hop = 1.2; p.gest('cheer'); } if (!q[5] && p.pid && !p.mine) { p.pid = null; if (p.lab) { p.root.remove(p.lab); p.lab = null; } }
      if (p === me) { if (q[4] & 1) p.stun = Math.max(p.stun, 0.25); if (snap || d.ph !== 'play' || Math.hypot(p.x - q[0], p.z - q[1]) > 5) { p.x = q[0]; p.z = q[1]; p.h = q[2]; p.vx = p.vz = 0; } }
      else if (snap) { p.x = q[0]; p.z = q[1]; p.h = q[2]; } if (snap) p.gest(null); });
    const b = m.ball, B = d.b; b.tx = B[0]; b.tz = B[1]; b.ty = B[2]; b.vx = B[3]; b.vz = B[4]; b.vy = B[5]; b.oi = B[6]; b.goal = B[7]; if (snap) { b.x = B[0]; b.z = B[1]; b.y = B[2]; }
    if (d.ph !== m.phase) { m.phase = d.ph; m.pt = d.pt; if (d.ph !== 'goal') $('scBig').classList.remove('goal');
      if (d.ph === 'end') { const a = m.teams[m.myTeam].score, c = m.teams[1 - m.myTeam].score; m.result = a > c ? 'win' : a < c ? 'lose' : 'draw'; } }
    if (d.st && me) for (const e of d.st) if (e[0] === me.i) Object.assign(me.st, e[1]);
  }
  function guestStep(dt) {
    const m = M, me = m.me, b = m.ball, k = Math.min(1, dt * 12);
    b.owner = b.oi >= 0 ? m.players[b.oi] : null;
    for (const p of m.players) {
      if (p === me) { if (m.phase === 'play' && !m.pz) { humanTick(p, dt); movePlayer(p, dt); } else { p.wx = p.wz = p.vx = p.vz = 0; p.mv = 0; btn.tapS = btn.tapP = btn.relS = 0; } continue; }
      if (p.rx == null) continue; p.x += (p.rx - p.x) * k; p.z += (p.rz - p.z) * k; p.h = TT.angLerp(p.h, p.rh, k); p.mv = p.rmv;
    }
    if (b.owner) { const o = b.owner, tx = o.x + Math.sin(o.h) * (PR + BR + 0.08), tz = o.z + Math.cos(o.h) * (PR + BR + 0.08), kk = Math.min(1, dt * 16); b.spin += Math.hypot(tx - b.x, tz - b.z) / BR; b.x += (tx - b.x) * kk; b.z += (tz - b.z) * kk; b.y = 0; }
    else if (b.tx != null) { b.tx += b.vx * dt; b.tz += b.vz * dt; const kk = Math.min(1, dt * 18); b.x += (b.tx - b.x) * kk; b.z += (b.tz - b.z) * kk; b.y += (b.ty - b.y) * kk; b.spin += Math.hypot(b.vx, b.vz) * dt / BR; }
    if (m.pz) { if (bigT <= 0.1) big('⏸ Paused', 0.4, 1); } else if (me && m.phase === 'play') coach(me, dt);
  }
  SC.onNet = function (id, d) {
    id = String(id); const k = d.k;
    if (k === 'st') { if (M && M.guest && d.m === M.id && id === M.hostId) guestSnap(d); return; }
    if (k === 'in') {
      const m = M; if (!m || m.guest || !m.net || d.m !== m.id) return; const p = m.players[d.i | 0]; if (!p || p.pid !== id) return; p.lastIn = performance.now();
      if (d.rn === (m.resetN || 0)) { const nx = clamp(+d.x || 0, -HL, HL), nz = clamp(+d.z || 0, -HW, HW); p.vx = (nx - (p.rx == null ? nx : p.rx)) / 0.07; p.vz = (nz - (p.rz == null ? nz : p.rz)) / 0.07; p.rx = nx; p.rz = nz; p.rh = +d.h || 0; p.rmv = clamp(+d.v || 0, 0, 1.5); }
      if (Array.isArray(d.a) && m.phase === 'play') for (const a of d.a.slice(0, 4)) if (a && typeof a.t === 'string') doAct(p, { t: a.t, dx: +a.dx || 0, dz: +a.dz || 0, pw: +a.pw || 16, lf: +a.lf || 1 });
      return;
    }
    if (k === 'bye') { if (M && !M.guest && d.m === M.id) { const p = M.players[d.i | 0]; if (p && p.pid === id) toAI(p); } return; }
    if (k === 'end') { if (M && M.guest && d.m === M.id && id === M.hostId) { TT.toast('The match ended: the host left.'); finish('quit'); } return; }
    if (!G()) return;
    if (k === 'inv') {
      if (lobby && !lobby.host && lobby.id === d.m) { lobby.seen = performance.now(); return; }
      if (M || SC.active || lobby || asked[d.m] || !G().free()) return; asked[d.m] = 1; const nm = clean(d.nm);
      G().open('<h3>⚽ Soccer! <button id="pClose">✕</button></h3><p class="scbest">' + nm + ' invites you to a family match</p><p class="scsub" style="text-align:center">' + (+d.n === 3 ? '3 v 3' : '2 v 2') + ' · ' + (d.vs ? 'against each other' : 'on the same team') + '</p><button class="opt scgo" id="scJoin">⚽ Join</button><button class="opt" id="scNo">Not now</button>'); TT.sfx.star();
      $('scNo').onclick = () => G().close();
      $('scJoin').onclick = () => { const me = myCard(); lobby = { id: d.m, hostId: id, hostNm: nm, seen: performance.now() }; netSend({ k: 'join', m: d.m, to: id, nm: me.nm, ch: me.ch, mons: me.mons }); lobbyDraw(); };
    } else if (k === 'join') {
      if (!lobby || !lobby.host || d.m !== lobby.id || lobby.joined.some(j => j.id === id) || lobby.joined.length >= 5) return;
      const mons = (Array.isArray(d.mons) ? d.mons : []).filter(q => q && TT.DEX[q.key]).slice(0, 3).map(q => ({ kind: 'm', key: q.key, name: TT.DEX[q.key][0] })); if (!mons.length) mons.push({ kind: 'm', key: 'eevee', name: 'Eevee' });
      lobby.joined.push({ id, nm: clean(d.nm), ch: TT.PEOPLE[d.ch] ? d.ch : 'kid', mons }); TT.sfx.pick(); lobbyDraw();
    } else if (k === 'leave') { if (lobby && lobby.host && d.m === lobby.id) { lobby.joined = lobby.joined.filter(j => j.id !== id); lobbyDraw(); } }
    else if (k === 'cancel') { if (lobby && !lobby.host && lobby.id === d.m) { clearInterval(lobbyT); lobbyT = null; lobby = null; G().close(); TT.toast('The match was cancelled.'); } }
    else if (k === 'start') {
      if (!lobby || lobby.host || lobby.id !== d.m || !d.o || !Array.isArray(d.o.spec)) return; const o = d.o; clearInterval(lobbyT); lobbyT = null; lobby = null;
      if (!o.spec.some(sp => sp.pid === myId())) { G().close(); TT.toast('That match is full. Join the next one!'); return; }
      (async () => { if (!await G().begin()) return; await results(await SC.start(Object.assign({}, o, { guest: 1, net: 1, hostId: id }))); })();
    }
  };
  // test hooks
  SC.dbg = () => M; SC.finish = finish; SC.DRILLS = DRILLS; SC.school = school; SC.playSolo = playSolo;
})();
