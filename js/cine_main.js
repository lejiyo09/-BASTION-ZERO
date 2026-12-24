'use strict';
// ============================================================
// 본편 시네마틱 — 프롤로그 · 1~4장 · 결말 4종(후일담). 그림은 전부 여기서 실시간으로 그린다.
//  대사는 storydata.js(원문) 또는 이미 게임에 있던 무전 · 기록만 쓴다. 새 대사를 지어내지 않는다.
//  언제 나오는지 · 저장 · 다시 보기는 mainstory.js
// ============================================================
const CM = (() => {
  const X = PX, r = X.r.bind(X), p = X.p.bind(X), l = X.l.bind(X), c = X.c.bind(X), e = X.e.bind(X);
  const fl = (t, i) => 0.75 + 0.25 * Math.sin(t * 9 + i) * Math.sin(t * 5.3 + i * 2), on = (t, s) => (t * (s || 1) | 0) % 2 === 0;
  // ---------- 인물 ----------
  const P = {
    cmd: { coat: '#34363e', hat: '#3e464c', scarf: '#8a2a1c', hair: '#1c1a1a', rim: '#ffb870' }, harin: { coat: '#a8642c', hair: '#5a3018', longhair: 1, belt: '#2a1a10', rim: '#ffc890' },
    taeo: { coat: '#5a6a3a', hat: '#46502e', bag: '#3a3020', rim: '#c8e09a' }, ivel: { coat: '#c4bca6', hair: '#a8a498', long: 1, scarf: '#4a4640', rim: '#e8e0c8' },
    seojin: { coat: '#4a3a30', hair: '#1a1614', scarf: '#c8642a', belt: '#2a2018', rim: '#ff9a50' }, old: { coat: '#d8dce0', hair: '#2a2420', pants: '#3a4048', long: 1 },
  };
  const man = (g, k, x, y, t, o) => X.man(g, x, y, t, Object.assign({}, P[k], o)), bust = (g, k, x, y, s, t, o) => X.bust(g, x, y, s, t, Object.assign({}, P[k], o));
  // ---------- 대사 ----------
  const line = (at, L) => { const o = []; for (const [w, tx] of L) { for (const s of tx[0] === '(' ? [tx] : regSplit(tx)) { o.push([at, w ? CHARACTERS[w].name : '', s, w && CHARACTERS[w].col]); at += cineRead(s) + 0.4; } at += 0.35; } return o; };
  const T = (id, a, b) => MAIN_TALK[id].slice(a, b), nar = (tx, a, b) => regSplit(tx).slice(a, b).map(s => ['', s]);
  // ---------- 지능체 ----------
  // LUMEN: 푸른 고리 눈 (a = 밝기, o.shut = 봉인 셔터 0~1)
  const lumen = (g, x, y, s, a, t, o) => {
    o = o || {}; const rgb = o.rgb || '127,224,255'; if (a > 0) X.glow(g, x, y, s * 2.6, rgb, 0.32 * a * fl(t, 1)); g.lineWidth = Math.max(1, s * 0.05);
    for (let i = 0; i < 3; i++) { const R = s * (1 - i * 0.24), q = t * (0.25 + i * 0.2) * (i & 1 ? -1 : 1); g.strokeStyle = `rgba(${rgb},${(0.25 + 0.6 * a) * (o.dim || 1)})`; for (let k = 0; k < 3 + i; k++) { const w = TAU / (3 + i); g.beginPath(); g.arc(x, y, R, q + k * w, q + k * w + w * (0.45 + 0.35 * a)); g.stroke(); } }
    c(g, x, y, s * 0.24 * (0.4 + 0.6 * a), `rgba(${a > 0.5 ? '232,250,255' : rgb},${0.2 + 0.8 * a})`); for (let k = 0; k < 24; k++) { const q = k / 24 * TAU; r(g, x + Math.cos(q) * s * 1.16 | 0, y + Math.sin(q) * s * 1.16 | 0, 1, 1, `rgba(${rgb},${0.15 + 0.5 * a})`); }
    if (o.shut) { const h = s * 1.35 * o.shut; r(g, x - s * 1.4, y - s * 1.35, s * 2.8, h, '#0a0d12'); r(g, x - s * 1.4, y + s * 1.35 - h, s * 2.8, h, '#0a0d12'); r(g, x - s * 1.4, y - s * 1.35 + h - 1, s * 2.8, 1, '#3a5a68'); r(g, x - s * 1.4, y + s * 1.35 - h, s * 2.8, 1, '#3a5a68'); }
  };
  // ORPHEUS: 붉은 세로 눈과 겹겹의 톱니 고리
  const orph = (g, x, y, s, a, t, o) => {
    o = o || {}; const v = o.stop ? 0 : 1; X.glow(g, x, y, s * 3, '255,60,90', 0.34 * a * fl(t, 3));
    for (let i = 0; i < 4; i++) { const R = s * (1.7 - i * 0.24), n = 10 + i * 4, q = t * (0.12 + i * 0.07) * (i & 1 ? -1 : 1) * v; g.strokeStyle = i & 1 ? '#2e1218' : '#45202a'; g.lineWidth = s * 0.15; for (let k = 0; k < n; k++) { const w = TAU / n, d = o.fall ? o.fall * o.fall * 90 * (0.3 + X.n(77)[(k * 7 + i) & 255]) : 0; g.beginPath(); g.arc(x, y + d, R, q + k * w, q + k * w + w * 0.66); g.stroke(); } }
    c(g, x, y, s * 0.8, '#12060a'); g.strokeStyle = `rgba(255,70,100,${0.25 + 0.6 * a})`; g.lineWidth = 1; g.beginPath(); g.arc(x, y, s * 0.8, 0, TAU); g.stroke();
    const h = s * 0.62 * (0.06 + 0.94 * a); p(g, `rgba(255,80,110,${0.35 + 0.65 * a})`, [x, y - h, x + s * 0.2, y, x, y + h, x - s * 0.2, y]); p(g, `rgba(255,220,225,${a})`, [x, y - h * 0.7, x + s * 0.06, y, x, y + h * 0.7, x - s * 0.06, y]);
  };
  // ---------- 공간 ----------
  const wall = (g, y0, y1, col, seed) => { r(g, -90, y0, 580, y1 - y0, col); const a = X.n(seed); for (let i = 0; i < 80; i++) r(g, a[i] * 560 - 80 | 0, y0 + a[i + 70] * (y1 - y0) | 0, 3 + a[i + 140 & 255] * 18 | 0, 1, i & 1 ? 'rgba(0,0,0,0.24)' : 'rgba(255,255,255,0.04)'); };
  // 요새 함교: lit 0~1, win(g) 창밖
  const bridge = (g, t, lit, win) => {
    X.par(0.25); if (win) win(g); else { X.sky(g, [[0, '#0c0d14'], [0.6, '#2a2026'], [1, '#4a2c22']]); X.par(0.25); X.ridge(g, 4, 118, 26, 0.02, '#120f14'); X.glow(g, 260, 110, 70, '255,110,60', 0.28); }
    X.par(0.8); const m = '#1c1f25'; r(g, -80, -20, 560, 54, m); r(g, -80, 112, 560, 140, '#171a1f'); for (const x of [-30, 58, 146, 234, 322, 410]) { r(g, x, 30, 10, 86, m); r(g, x, 30, 2, 86, '#2e333b'); } r(g, -80, 32, 560, 2, '#343a44'); r(g, -80, 112, 560, 3, '#39404a'); for (let i = 0; i < 26; i++) r(g, -70 + i * 21, 6 + (i * 13 % 20), 14, 2, '#262a32');
    if (lit > 0) for (let i = 0; i < 5; i++) { const x = 20 + i * 88; r(g, x, 22, 26, 3, `rgba(255,214,150,${lit * fl(t, i)})`); X.glow(g, x + 13, 26, 40, '255,190,120', 0.2 * lit); }
    X.par(1); r(g, -80, 150, 560, 90, '#0f1114'); r(g, -80, 150, 560, 1, '#2c323a'); for (let i = 0; i < 8; i++) { const x = -40 + i * 62; p(g, '#23272e', [x, 150, x + 5, 126, x + 49, 126, x + 54, 150]); r(g, x + 5, 126, 44, 2, '#3e4650'); for (let k = 0; k < 7; k++) { const a = X.n(19)[(i * 7 + k) & 255]; r(g, x + 9 + k * 5, 132 + (k % 3) * 5, 3, 2, lit > a * 0.9 && on(t + a * 9, 1 + a * 3) ? ['#ffb347', '#7fe0ff', '#9be15d', '#ff6a5a'][(a * 40 | 0) & 3] : '#12151a'); } }
  };
  const screen = (g, x, y, w, h, col) => { r(g, x - 3, y - 3, w + 6, h + 6, '#2a2f37'); r(g, x - 3, y - 3, w + 6, 1, '#4a525e'); r(g, x, y, w, h, col || '#05090d'); for (let i = 0; i < h; i += 3) r(g, x, y + i, w, 1, 'rgba(255,255,255,0.025)'); };
  // 과거 연구시설 / 폐허: k = 0 폐허 · 1 과거 (같은 구도라 겹쳐서 바뀐다). 큰 고리는 LUMEN 눈과 같은 자리
  const lab = (g, t, k, o) => {
    o = o || {}; const mix = (a, b) => `rgb(${a.map((v, i) => cineLerp(v, b[i], k) | 0)})`; X.par(0.5); r(g, -90, -40, 580, 300, mix([12, 14, 18], [70, 84, 96])); for (let i = 0; i < 13; i++) { r(g, -80 + i * 44, 0, 40, 150, mix([16, 19, 24], [92, 108, 120])); r(g, -80 + i * 44, 0, 40, 1, mix([30, 34, 40], [150, 168, 178])); }
    if (o.red) r(g, -90, -40, 580, 300, `rgba(200,20,30,${0.28 * o.red * (0.5 + 0.5 * Math.sin(t * 5))})`);
    X.par(0.8); c(g, 192, 84, 66, mix([8, 9, 12], [24, 34, 46])); for (let i = 0; i < 4; i++) { g.strokeStyle = i & 1 ? mix([26, 29, 34], [130, 150, 164]) : mix([18, 20, 25], [90, 108, 122]); g.lineWidth = 5; g.beginPath(); g.arc(192, 84, 70 - i * 7, i, i + TAU * (k > 0.4 ? 1 : 0.72)); g.stroke(); }
    if (k > 0.02) lumen(g, 192, 84, 40, k * (1 - (o.shut || 0)), t, { shut: o.shut, dim: k }); for (const x of [96, 288]) { r(g, x - 5, -20, 10, 172, mix([22, 25, 30], [120, 136, 146])); r(g, x - 5, -20, 2, 172, 'rgba(255,255,255,0.08)'); }
    if (k > 0.3) for (let i = 0; i < 4; i++) { r(g, 30 + i * 96, 10, 44, 3, `rgba(240,250,255,${k})`); X.glow(g, 52 + i * 96, 12, 50, '200,230,255', 0.16 * k); }
    X.par(1); r(g, -90, 152, 580, 100, mix([10, 11, 13], [52, 62, 70])); r(g, -90, 152, 580, 2, mix([30, 32, 36], [150, 166, 176])); for (let i = 0; i < 7; i++) { const x = 4 + i * 60 - (i > 3 ? 14 : 0); if (Math.abs(x + 20 - 192) < 36) continue; r(g, x, 138, 40, 20, mix([20, 22, 26], [98, 112, 122])); r(g, x + 4, 128, 32, 11, k > 0.4 ? (o.red ? '#5a1a20' : '#12384a') : '#07090b'); if (k > 0.4) for (let q = 0; q < 4; q++) r(g, x + 7, 130 + q * 2, 8 + X.n(12)[(i * 5 + q + (t * 3 | 0)) & 255] * 18, 1, o.red ? '#ff7a70' : '#8fe0ff'); }
    if (k < 0.6) { g.globalAlpha = 1 - k; for (let i = 0; i < 14; i++) { const a = X.n(9); r(g, a[i] * 380, 154 + a[i + 9] * 40, 4 + a[i + 20] * 14, 3, '#1a1d22'); } l(g, '#22262c', 2, [120, -20, 128, 40, 118, 90]); l(g, '#22262c', 2, [262, -20, 256, 60]); g.globalAlpha = 1; }
  };
  const fort = (g, x, y, s, t, o) => X.fort(g, x, y, s, t, o);
  const night = (g, t, warm) => { X.sky(g, [[0, '#0a0b12'], [0.55, '#1e1a22'], [0.8, warm ? '#5a3024' : '#2a2a34'], [1, '#141014']]); X.stars(g, 40, t, 90); };
  const ground = (g, y, a, b, s) => X.land(g, y, a || '#2a2624', b || '#0c0a0a', s || 6);
  // 세계 지도: 게임 안 실제 지형 · 도시 · 선로를 비스듬히 본 밤 풍경
  let MAPC = null; const mapImg = () => { if (MAPC) return MAPC; const w = 192, h = 120, q = MAPC = document.createElement('canvas'); q.width = w; q.height = h; const z = q.getContext('2d'), im = z.createImageData(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const X0 = (x + 0.5) / w * WORLD, Y0 = (y + 0.5) / h * WORLD, wa = ATLAS.water(X0, Y0), n = X.n(3)[(x * 31 + y * 57) & 255] * 6, k = (y * w + x) * 4, cl = wa ? [9, 13, 22] : [26 + n, 28 + n, 32 + n]; im.data[k] = cl[0]; im.data[k + 1] = cl[1]; im.data[k + 2] = cl[2]; im.data[k + 3] = 255; } z.putImageData(im, 0, 0); return q; };
  const mp = (x, y) => [x / WORLD * 384, 6 + y / WORLD * 216];
  // o.net(i,n) → 선 밝기, o.node → 도시 밝기, o.rgb
  const world = (g, t, o) => {
    X.par(1); r(g, -200, -200, 900, 700, '#070a12'); g.imageSmoothingEnabled = false; g.drawImage(mapImg(), 0, 6, 384, 216); const rgb = o.rgb || '255,190,110';
    ATLAS.RAILS.forEach((L, i) => { const a = o.net(i, ATLAS.RAILS.length); if (a <= 0.02) return; g.strokeStyle = `rgba(${o.alt && i & 1 ? o.alt : rgb},${a * 0.75})`; g.lineWidth = 1; g.beginPath(); const st = Math.max(1, L.pts.length / 40 | 0); for (let k = 0; k < L.pts.length; k += st) { const q = mp(L.pts[k].x ?? L.pts[k][0], L.pts[k].y ?? L.pts[k][1]); k ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]); } g.stroke(); if (o.run && a > 0.4) { const q0 = L.pts[Math.floor(((t * 0.07 + i * 0.37) % 1) * (L.pts.length - 1))], q = mp(q0.x ?? q0[0], q0.y ?? q0[1]); r(g, q[0] | 0, q[1] | 0, 2, 2, '#fff2d0'); } });
    ATLAS.CITIES.forEach((q, i) => { const a = (o.node || o.net)(i, ATLAS.CITIES.length), z = mp(q.x, q.y); if (a <= 0.02) { r(g, z[0] | 0, z[1] | 0, 1, 1, '#3a3e48'); return; } X.glow(g, z[0], z[1], 9, o.alt && i & 1 ? o.alt : rgb, 0.55 * a * fl(t, i)); r(g, z[0] | 0, z[1] | 0, 2, 2, `rgba(255,240,210,${a})`); });
  };
  const heart = (g, x, y, s, t, k) => { // k: 0 뛰는 중 · 'stable' · 'broken'
    const dead = k === 'broken', b = dead ? 0 : Math.max(0, Math.sin(t * (k ? 1.7 : 3.1))) ** 6 * (k ? 0.05 : 0.1), q = s * (1 + b) * (dead ? 0.86 : 1), C = dead ? ['#1a1518', '#241c20', '#2e2428'] : k ? ['#1c3a34', '#2c5a4c', '#4a8a70'] : ['#3a1428', '#64203c', '#96345a'], rgb = k ? '120,230,180' : '230,60,120';
    const a = X.n(83); g.lineCap = 'round'; for (let i = 0; i < 18; i++) { const an = i / 18 * TAU + a[i], w = 7 - i % 4, L = 150 + a[i + 30] * 130; g.strokeStyle = C[i % 2]; g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(an) * L * 0.5 + a[i + 60] * 40 - 20, y + Math.sin(an) * L * 0.4, x + Math.cos(an + 0.3) * L, y + Math.sin(an + 0.3) * L * 0.8); g.stroke(); if (!dead) { const u = (t * 0.35 + a[i + 90]) % 1; X.glow(g, x + Math.cos(an + 0.3 * u) * L * u, y + Math.sin(an + 0.3 * u) * L * u * 0.8, 7, rgb, 0.4 * (1 - u)); } }
    if (!dead) X.glow(g, x, y, q * 2.4, rgb, 0.3 + b * 3); for (const [dx, dy, a1, b1, ci] of [[0, 0, 1, 1.12, 0], [-0.32, -0.3, 0.62, 0.66, 1], [0.34, -0.22, 0.56, 0.7, 1], [0.02, 0.32, 0.62, 0.66, 1], [-0.24, -0.36, 0.3, 0.34, 2], [0.3, 0.04, 0.24, 0.36, 2]]) e(g, x + dx * q, y + dy * q, a1 * q, b1 * q, C[ci]); g.strokeStyle = dead ? '#120e10' : k ? '#8ae0b8' : '#e06a94'; g.lineWidth = 1; for (let i = 0; i < 7; i++) { const an = -2.4 + i * 0.75; g.beginPath(); g.moveTo(x, y + q * 0.2); g.quadraticCurveTo(x + Math.cos(an) * q * 0.6, y + Math.sin(an) * q * 0.2, x + Math.cos(an) * q * 0.9, y + Math.sin(an) * q * 0.95); g.stroke(); }
  };
  const aurora = (g, t, a, C) => { X.par(0.12); for (let i = 0; i < 3; i++) for (let x = -30; x < 420; x += 4) { const v = X.nz(20 + i, x * 0.02 + t * 0.12 + i * 9), y = 14 + i * 13 + v * 34, h = 34 + X.nz(40 + i, x * 0.09 + t * 0.5) * 46, q = g.createLinearGradient(0, y, 0, y + h); q.addColorStop(0, 'rgba(0,0,0,0)'); q.addColorStop(0.3, `rgba(${(C || ['90,240,170', '110,180,255', '190,110,240'])[i]},${0.26 * a})`); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(x, y, 4, h); } };
  const labOut = (g, x, y, s, t, lit) => { g.save(); g.translate(x, y); g.scale(s, s); const a = '#181c26', b = '#262c38'; p(g, a, [-70, 0, -58, -26, 58, -26, 70, 0]); g.fillStyle = b; g.beginPath(); g.arc(0, -26, 34, Math.PI, 0); g.fill(); r(g, -2, -86, 4, 28, b); r(g, -48, -58, 9, 34, a); r(g, 38, -68, 8, 44, a); for (let i = 0; i < 11; i++) r(g, -52 + i * 10, -16, 5, 3, lit && i % 3 ? `rgba(255,70,90,${fl(t, i)})` : '#0c0f16'); r(g, -7, -14, 14, 14, lit ? '#3a0e18' : '#0a0c12'); g.restore(); if (lit) { X.glow(g, x, y - 86 * s, 26 * s, '255,60,90', 0.8 * fl(t, 2)); X.glow(g, x, y - 8 * s, 30 * s, '255,60,90', 0.4); } };
  const tower = (g, x, y, s, t, a, rgb) => { g.save(); g.translate(x, y); g.scale(s, s); p(g, '#1c1e24', [-14, 0, -4, -92, 4, -92, 14, 0]); for (let i = 0; i < 6; i++) l(g, '#343944', 1, [-13 + i * 1.7, -i * 15, 11 - i * 1.7, -(i + 1) * 15]); r(g, -9, -100, 18, 9, '#2a2e36'); r(g, -1, -116, 2, 17, '#2a2e36'); g.restore(); if (a > 0) { X.glow(g, x, y - 112 * s, 40 * s, rgb || '127,224,255', 0.8 * a * fl(t, x)); c(g, x, y - 112 * s, 2, '#fff'); } };
  const lampP = (g, x, y, t, rgb, a) => { r(g, x - 2, y - 6, 4, 6, '#2a2620'); r(g, x - 1, y - 5, 2, 3, `rgba(${rgb},${a ?? 1})`); X.glow(g, x, y - 4, 16, rgb, 0.6 * (a ?? 1) * fl(t, x)); };
  const beacon6 = (g, x, y, t, i, a) => { r(g, x - 3, y - 11, 6, 11, '#4a4434'); r(g, x - 3, y - 11, 6, 1, '#7a705a'); r(g, x - 1, y - 16, 2, 5, '#2e2a22'); const b = Math.sin(t * 2.4 + i * 1.05) > 0.55 ? a : a * 0.15; r(g, x - 1, y - 17, 2, 2, `rgba(255,120,80,${0.3 + b})`); X.glow(g, x, y - 16, 15, '255,110,70', 0.75 * b); };
  // 설계도: k = 그려진 정도
  const plan = (g, x, y, w, h, k, t) => { r(g, x, y, w, h, '#1c3a52'); r(g, x, y, w, 1, '#3a6a88'); for (let i = 8; i < w; i += 12) r(g, x + i, y, 1, h, 'rgba(255,255,255,0.05)'); for (let i = 8; i < h; i += 12) r(g, x, y + i, w, 1, 'rgba(255,255,255,0.05)'); g.save(); g.beginPath(); g.rect(x, y, w * k, h); g.clip(); const W = 'rgba(210,235,250,0.85)', cx = x + w * 0.36, cy = y + h * 0.66, s = w / 190; l(g, W, 1, [cx - 52 * s, cy, cx - 46 * s, cy - 18 * s, cx + 46 * s, cy - 18 * s, cx + 52 * s, cy, cx - 52 * s, cy]); l(g, W, 1, [cx - 40 * s, cy - 18 * s, cx - 40 * s, cy - 32 * s, cx + 38 * s, cy - 32 * s, cx + 38 * s, cy - 18 * s]); l(g, W, 1, [cx - 22 * s, cy - 32 * s, cx - 22 * s, cy - 46 * s, cx + 14 * s, cy - 46 * s, cx + 14 * s, cy - 32 * s]); for (const q of [-38, -14, 14, 38]) l(g, W, 1, [cx + q * s, cy, cx + (q - 5) * s, cy + 16 * s, cx + (q + 6) * s, cy + 16 * s, cx + q * s, cy]); const fx = x + w * 0.83; l(g, W, 1, [fx - 14 * s, cy + 14 * s, fx - 14 * s, cy - 16 * s, fx + 14 * s, cy - 16 * s, fx + 14 * s, cy + 14 * s, fx - 14 * s, cy + 14 * s]); for (const q of [-8, 4]) l(g, W, 1, [fx + q * s, cy - 16 * s, fx + q * s, cy - 34 * s, fx + (q + 5) * s, cy - 34 * s, fx + (q + 5) * s, cy - 16 * s]); g.setLineDash([3, 3]); l(g, 'rgba(255,190,110,0.9)', 1, [cx + 52 * s, cy - 8 * s, fx - 14 * s, cy - 8 * s]); g.setLineDash([]); for (let i = 0; i < 5; i++) r(g, x + 8, y + 7 + i * 4, 18 + X.n(15)[i] * 30, 1, 'rgba(210,235,250,0.5)'); g.restore(); };
  const train = (g, x, y, n, t, c1) => { for (let i = 0; i < n; i++) { const q = x - i * 46; r(g, q, y - 15, 43, 13, i ? c1 || '#3a3430' : '#4a3a30'); r(g, q, y - 15, 43, 1, 'rgba(255,255,255,0.14)'); r(g, q + 3, y - 2, 37, 2, '#121114'); if (!i) { r(g, q + 28, y - 21, 13, 7, '#4a3a30'); X.beam(g, q + 44, y - 9, 0.04, 0.14, 90, '255,226,170', 0.4); } else for (let k = 0; k < 5; k++) r(g, q + 5 + k * 7, y - 11, 4, 4, (i + k) % 4 ? '#e8b060' : '#1c1a1c'); } };
  const lampBoard = (g, x, y, n, k, t) => { for (let i = 0; i < n; i++) { const a = X.n(14)[i] < k; r(g, x + (i % 9) * 9, y + (i / 9 | 0) * 8, 5, 4, a ? '#ffb860' : '#1a1816'); if (a) X.glow(g, x + (i % 9) * 9 + 2, y + (i / 9 | 0) * 8 + 2, 8, '255,170,90', 0.35 * fl(t, i)); } };
  const swamp = (g, t, o) => { o = o || {}; X.sky(g, [[0, '#0a1014'], [0.6, '#18242a'], [1, '#0a1012']]); X.par(0.3); X.ridge(g, 14, 128, 36, 0.03, '#121c1e'); for (let i = 0; i < 12; i++) { const x = -40 + i * 42, h = 60 + X.n(8)[i] * 60; r(g, x, 140 - h, 3, h, '#0e1618'); l(g, '#0e1618', 1, [x + 1, 140 - h * 0.7, x + 14, 140 - h * 0.9]); } X.par(0.8); X.sea(g, 146, t * 0.4, '#1a282a', '#070c0e', 'rgba(160,220,210,0.16)'); X.fog(g, t, 150, 'rgba(110,150,150,0.16)', 6); X.par(1); };
  // 네 풍경이 이어진 파노라마: a = 켜진 정도 (등대 · 공장 · 수로 · 철도)
  const pano = (g, t, a) => {
    X.sky(g, a > 0.5 ? [[0, '#141826'], [0.6, '#4a3c44'], [0.8, '#a06a48'], [1, '#2a2020']] : [[0, '#07080e'], [0.7, '#14161e'], [1, '#0a0a0e']]); X.stars(g, a > 0.5 ? 12 : 46, t, 80); X.par(0.4); X.ridge(g, 24, 146, 40, 0.015, a > 0.5 ? '#2a2430' : '#0e1016', -200, 700); X.par(1);
    X.sea(g, 168, t, a > 0.5 ? '#2a3644' : '#0c121a', '#080c12', a > 0.5 ? 'rgba(255,200,140,0.25)' : 'rgba(150,170,190,0.1)'); p(g, '#17161a', [-160, 176, 30, 160, 60, 176, 60, 260, -160, 260]); ground(g, 178, a > 0.5 ? '#2c2624' : '#121215', '#08080a', 9);
    p(g, '#4a4a4e', [14, 164, 17, 104, 27, 104, 30, 164]); r(g, 14, 96, 16, 9, '#2a2a2e'); if (a > 0.5) { X.beam(g, 22, 100, Math.sin(t * 0.5) * 0.5 + 0.1, 0.11, 240, '255,236,180', 0.5); X.glow(g, 22, 100, 24, '255,230,170', 0.9); }
    X.bld(g, 92, 178, 58, 34, '#26262c', { win: (i, j) => a > 0.5 && (i + j) % 3 ? '#f0a850' : null }); for (const x of [98, 114, 130]) { r(g, x, 112, 7, 34, '#202026'); if (a > 0.5) X.smoke(g, x + 3, 112, t + x, '#4a4244', 5, 46, 20); }
    p(g, a > 0.5 ? '#3a5a68' : '#121519', [176, 178, 250, 178, 262, 230, 150, 230]); if (a > 0.5) for (let i = 0; i < 12; i++) r(g, 172 + X.n(4)[i] * 74, 180 + ((t * 14 + i * 9) % 36), 9, 1, 'rgba(200,235,245,0.5)'); r(g, 168, 176, 4, 40, '#26262c'); r(g, 252, 176, 4, 40, '#26262c');
    for (let i = 0; i < 6; i++) r(g, 270 + i * 34, 152, 5, 30, '#1c1c21'); r(g, 262, 149, 230, 4, '#2c2c33'); if (a > 0.5) train(g, 236 + (t * 22) % 300, 149, 3, t); if (a <= 0.5) { r(g, 118, 160, 3, 4, '#c88a48'); X.glow(g, 119, 162, 14, '255,170,90', 0.5 * fl(t, 1)); }
  };
  const doorDawn = (g, t, k) => { X.glow(g, 192, 120, 120 * k + 1, '255,220,170', 0.4 * k); r(g, 192 - 46 * k, 40, 92 * k, 112, '#e8b880'); r(g, 192 - 46 * k, 96, 92 * k, 56, '#b8805a'); };
  return { X, r, p, l, c, e, P, man, bust, line, T, nar, fl, on, lumen, orph, wall, bridge, screen, lab, fort, night, ground, world, mp, heart, aurora, labOut, tower, lampP, beacon6, plan, train, lampBoard, swamp, pano, doorDawn };
})();
