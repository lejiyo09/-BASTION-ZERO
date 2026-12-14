'use strict';
// ============================================================
// 아트 2 — 확장 세계: 생물군계 지형, 장애물, 랜드마크, 신규 시설, 모듈 방벽(자동 연결),
// 수호자·공명 첨탑·ORPHEUS 방어기, 기록 장치, 커서. 모두 절차적으로 미리 그려 캐시한다.
// ============================================================
// 1배 해상도 캔버스 (지형 타일처럼 크고 많은 것)
function mk1(w, h, fn) { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.lineJoin = 'round'; g.lineCap = 'round'; fn(g, w, h); c.w = w; c.h = h; c.lo = c; return c; }

const BIOME_TILE = {
  volcano: { base: '#2e2520', blobs: ['rgba(78,62,50,0.2)', 'rgba(18,14,12,0.2)'], grit: ['rgba(120,105,92,0.18)', 'rgba(10,8,6,0.25)', 'rgba(255,120,40,0.18)'], crack: 'rgba(255,100,30,0.35)', pebble: ['#1a1512', '#5a4e45'] },
  snow:    { base: '#a9b5bf', blobs: ['rgba(240,248,255,0.35)', 'rgba(110,130,150,0.22)'], grit: ['rgba(255,255,255,0.4)', 'rgba(90,110,130,0.18)', 'rgba(170,220,255,0.25)'], crack: 'rgba(120,170,210,0.35)', pebble: ['#6a7884', '#c8d2da'] },
  forest:  { base: '#26301d', blobs: ['rgba(70,90,40,0.28)', 'rgba(10,16,8,0.25)'], grit: ['rgba(120,150,70,0.2)', 'rgba(8,12,6,0.3)', 'rgba(170,220,80,0.15)'], crack: 'rgba(160,220,80,0.18)', pebble: ['#141a0e', '#4a5a34'] },
  city:    { base: '#3a3a3c', blobs: ['rgba(90,90,95,0.25)', 'rgba(15,15,18,0.25)'], grit: ['rgba(150,150,155,0.16)', 'rgba(10,10,12,0.25)', 'rgba(200,140,60,0.12)'], crack: 'rgba(20,20,22,0.7)', pebble: ['#1c1c1e', '#6a6a6e'] },
  abyss:   { base: '#1c1226', blobs: ['rgba(120,60,170,0.22)', 'rgba(5,2,10,0.3)'], grit: ['rgba(194,122,255,0.18)', 'rgba(5,2,8,0.3)', 'rgba(255,90,200,0.15)'], crack: 'rgba(194,122,255,0.45)', pebble: ['#0c0712', '#3a2650'] },
};
function buildBiomeTiles() {
  SPR.btiles = {};
  for (const b in BIOME_TILE) {
    const T = BIOME_TILE[b]; SPR.btiles[b] = [];
    for (let v = 0; v < 3; v++) SPR.btiles[b].push(mk1(TILE, TILE, (g) => {
      const rng = mulberry32(5000 + v * 91 + b.length * 13);
      g.fillStyle = T.base; g.fillRect(0, 0, TILE, TILE);
      for (let i = 0; i < 22; i++) {
        const x = rng() * TILE, y = rng() * TILE, r = 20 + rng() * 70, col = T.blobs[rng() < 0.5 ? 0 : 1];
        for (const ox of [-TILE, 0, TILE]) for (const oy of [-TILE, 0, TILE]) { g.fillStyle = rg(g, x + ox, y + oy, 0, r, [[0, col], [1, 'rgba(0,0,0,0)']]); g.fillRect(x + ox - r, y + oy - r, r * 2, r * 2); }
      }
      for (let i = 0; i < 1100; i++) { const c = rng(); g.fillStyle = c < 0.5 ? T.grit[0] : c < 0.9 ? T.grit[1] : T.grit[2]; g.fillRect(rng() * TILE, rng() * TILE, 1 + rng() * 1.5, 1 + rng() * 1.5); }
      const nc = 1 + Math.floor(rng() * 3);
      for (let c = 0; c < nc; c++) {
        let x = rng() * TILE, y = rng() * TILE, a = rng() * TAU; g.beginPath(); g.moveTo(x, y);
        for (let k = 0; k < 9; k++) { a += (rng() - 0.5) * 1.2; x += Math.cos(a) * 14; y += Math.sin(a) * 14; g.lineTo(x, y); }
        g.strokeStyle = b === 'snow' ? 'rgba(80,100,120,0.35)' : 'rgba(8,5,4,0.7)'; g.lineWidth = 2.2; g.stroke();
        g.strokeStyle = T.crack; g.lineWidth = 0.9; g.stroke();
      }
      if (b === 'city') { g.strokeStyle = 'rgba(15,15,18,0.45)'; g.lineWidth = 2; for (let k = 0; k < 3; k++) { const y = rng() * TILE; g.beginPath(); g.moveTo(0, y); g.lineTo(TILE, y + (rng() - 0.5) * 20); g.stroke(); } g.strokeStyle = 'rgba(220,190,80,0.25)'; g.setLineDash([18, 14]); g.beginPath(); g.moveTo(0, TILE / 2); g.lineTo(TILE, TILE / 2); g.stroke(); g.setLineDash([]); }
      for (let i = 0; i < 16; i++) { const x = rng() * TILE, y = rng() * TILE, r = 1.5 + rng() * 3.5; g.fillStyle = T.pebble[0]; ell(g, x + 0.8, y + 1, r, r * 0.75); g.fill(); g.fillStyle = T.pebble[1]; ell(g, x, y, r, r * 0.75); g.fill(); }
    }));
  }
}

// ---------- 장애물 ----------
function rockSprite(seed, cols, sz) {
  return mk(sz, sz, (g) => {
    const rng = mulberry32(seed); g.translate(sz / 2, sz / 2); const R = sz * 0.42;
    g.fillStyle = 'rgba(0,0,0,0.45)'; poly(g, noisy(rng, 11, R, 0.3).map(([x, y]) => [x + 6, y + 9])); g.fill();
    const sh = noisy(rng, 11, R, 0.3);
    g.fillStyle = lg(g, -R, -R, R, R, [[0, cols[0]], [0.55, cols[1]], [1, cols[2]]]); poly(g, sh); g.fill();
    g.strokeStyle = cols[3]; g.lineWidth = 2.5; g.stroke();
    // 면 분할
    g.strokeStyle = 'rgba(0,0,0,0.3)'; g.lineWidth = 1.5;
    for (let i = 0; i < 4; i++) { const a = rng() * TAU; g.beginPath(); g.moveTo(Math.cos(a) * R * 0.2, Math.sin(a) * R * 0.2); g.lineTo(Math.cos(a) * R * 0.9, Math.sin(a) * R * 0.9); g.stroke(); }
    g.fillStyle = 'rgba(255,255,255,0.12)'; poly(g, sh.map(([x, y]) => [x * 0.55 - R * 0.18, y * 0.55 - R * 0.2])); g.fill();
    if (cols[4]) { g.fillStyle = cols[4]; poly(g, sh.slice(6, 11).concat([[0, -R * 0.1]]).map(([x, y]) => [x * 0.95, y * 0.95])); g.fill(); } // 눈 덮임
  });
}
function treeSprite(seed, dead) {
  return mk(110, 110, (g) => {
    const rng = mulberry32(seed); g.translate(55, 55);
    g.fillStyle = 'rgba(0,0,0,0.4)'; ell(g, 8, 10, 40, 34); g.fill();
    if (dead) {
      g.strokeStyle = '#3a2c22'; g.lineWidth = 7; for (let i = 0; i < 6; i++) { const a = rng() * TAU, l = 25 + rng() * 22; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(Math.cos(a + 0.4) * l * 0.5, Math.sin(a + 0.4) * l * 0.5, Math.cos(a) * l, Math.sin(a) * l); g.stroke(); }
      g.fillStyle = '#2a1f18'; g.beginPath(); g.arc(0, 0, 10, 0, TAU); g.fill();
      return;
    }
    for (let k = 0; k < 3; k++) {
      const r = 36 - k * 9, ox = (rng() - 0.5) * 8 - k * 2, oy = (rng() - 0.5) * 8 - k * 3;
      g.fillStyle = rg(g, ox - r * 0.3, oy - r * 0.3, 2, r, [[0, k === 2 ? '#6e8a3a' : '#4a6228'], [1, k === 0 ? '#1a2410' : '#2c3c18']]);
      poly(g, noisy(rng, 14, r, 0.28).map(([x, y]) => [x + ox, y + oy])); g.fill();
    }
    g.fillStyle = 'rgba(170,230,80,0.35)'; for (let i = 0; i < 6; i++) { g.beginPath(); g.arc((rng() - 0.5) * 40, (rng() - 0.5) * 40, 2 + rng() * 2, 0, TAU); g.fill(); }
  });
}
function spireSprite(seed) {
  return mk(100, 120, (g) => {
    const rng = mulberry32(seed); g.translate(50, 80);
    g.fillStyle = 'rgba(30,50,70,0.35)'; ell(g, 10, 6, 36, 16); g.fill();
    for (let i = 0; i < 5; i++) {
      const x = (rng() - 0.5) * 40, h = 30 + rng() * 45, w = 7 + rng() * 7;
      g.fillStyle = lg(g, x - w, 0, x + w, 0, [[0, '#e9fbff'], [0.5, '#9fd6ee'], [1, '#3a7090']]); poly(g, [[x - w, 4], [x - w * 0.2, -h], [x + w, 4]]); g.fill();
      g.strokeStyle = '#2a5a78'; g.lineWidth = 1.4; g.stroke();
      g.strokeStyle = 'rgba(255,255,255,0.7)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x - w * 0.2, -h); g.lineTo(x - w * 0.5, 0); g.stroke();
    }
  });
}
function crystalSprite(seed) {
  return mk(100, 110, (g) => {
    const rng = mulberry32(seed); g.translate(50, 70);
    g.fillStyle = 'rgba(0,0,0,0.45)'; ell(g, 6, 6, 34, 14); g.fill();
    for (let i = 0; i < 5; i++) {
      const x = (rng() - 0.5) * 40, h = 26 + rng() * 40, w = 6 + rng() * 6, a = (rng() - 0.5) * 0.5;
      g.save(); g.translate(x, 0); g.rotate(a);
      g.fillStyle = lg(g, -w, 0, w, 0, [[0, '#2a1838'], [0.5, '#a05ae0'], [1, '#160c20']]); poly(g, [[-w, 0], [0, -h], [w, 0], [0, 6]]); g.fill();
      g.strokeStyle = '#e0b0ff'; g.globalAlpha = 0.6; g.lineWidth = 1; g.beginPath(); g.moveTo(0, -h); g.lineTo(0, 4); g.stroke(); g.globalAlpha = 1;
      g.restore();
    }
  });
}
function buildingSprite(seed) {
  return mk(200, 200, (g) => {
    const rng = mulberry32(seed);
    g.fillStyle = '#2a2a2e'; g.fillRect(0, 0, 200, 200);
    g.fillStyle = lg(g, 0, 0, 200, 200, [[0, '#5a5a5e'], [1, '#2e2e32']]); g.fillRect(8, 8, 184, 184);
    g.strokeStyle = '#151517'; g.lineWidth = 6; g.strokeRect(3, 3, 194, 194);
    // 옥상 구조물
    for (let i = 0; i < 4; i++) { const x = 20 + rng() * 130, y = 20 + rng() * 130, w = 18 + rng() * 30, h = 18 + rng() * 30; g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(x + 4, y + 5, w, h); g.fillStyle = rng() < 0.5 ? '#6e6e72' : '#4a4038'; g.fillRect(x, y, w, h); g.strokeStyle = '#1a1a1c'; g.lineWidth = 2; g.strokeRect(x, y, w, h); }
    // 붕괴 구멍
    g.fillStyle = '#121214'; poly(g, noisy(rng, 9, 24 + rng() * 14, 0.5).map(([x, y]) => [x + 60 + rng() * 80, y + 60 + rng() * 80])); g.fill();
    g.strokeStyle = 'rgba(200,120,60,0.35)'; g.lineWidth = 2; for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(rng() * 200, rng() * 200); g.lineTo(rng() * 200, rng() * 200); g.stroke(); }
    g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(8, 160, 184, 32);
  });
}
function chasmSprite(seed) {
  return mk(220, 220, (g) => {
    const rng = mulberry32(seed); g.translate(110, 110);
    g.fillStyle = 'rgba(40,10,60,0.5)'; poly(g, noisy(rng, 16, 100, 0.25)); g.fill();
    g.fillStyle = rg(g, 0, 0, 5, 90, [[0, '#000'], [0.6, '#0a0412'], [1, '#2a1240']]); poly(g, noisy(rng, 16, 88, 0.22)); g.fill();
    g.strokeStyle = 'rgba(194,122,255,0.5)'; g.lineWidth = 2; g.stroke();
  });
}
function hazSprite(k, seed, r) {
  if (k === 'lava') return makeLavaPool(seed, r);
  return mk1(r * 2 + 30, r * 2 + 30, (g) => {
    const rng = mulberry32(seed); g.translate(r + 15, r + 15);
    const sh = noisy(rng, 22, r, 0.3);
    if (k === 'ice') {
      g.fillStyle = rg(g, -r * 0.2, -r * 0.2, 2, r, [[0, 'rgba(235,250,255,0.85)'], [0.7, 'rgba(160,215,240,0.7)'], [1, 'rgba(120,180,215,0.55)']]); poly(g, sh); g.fill();
      g.strokeStyle = 'rgba(255,255,255,0.7)'; g.lineWidth = 1.2;
      for (let i = 0; i < 8; i++) { let x = (rng() - 0.5) * r, y = (rng() - 0.5) * r; g.beginPath(); g.moveTo(x, y); for (let j = 0; j < 3; j++) { x += (rng() - 0.5) * r * 0.5; y += (rng() - 0.5) * r * 0.5; g.lineTo(x, y); } g.stroke(); }
    } else {
      g.fillStyle = rg(g, 0, 0, 2, r, [[0, 'rgba(90,120,30,0.9)'], [0.7, 'rgba(60,80,20,0.85)'], [1, 'rgba(30,40,10,0.6)']]); poly(g, sh); g.fill();
      for (let i = 0; i < 14; i++) { g.fillStyle = `rgba(190,240,90,${0.2 + rng() * 0.3})`; g.beginPath(); g.arc((rng() - 0.5) * r * 1.4, (rng() - 0.5) * r * 1.4, 2 + rng() * 5, 0, TAU); g.fill(); }
    }
  });
}
function buildObstacleSprites() {
  SPR.ob = {
    ridge: [0, 1, 2, 3].map(i => rockSprite(700 + i, ['#6a5d52', '#3e342c', '#1e1814', '#120e0b'], 200)),
    ridgeS: [0, 1, 2, 3].map(i => rockSprite(710 + i, ['#9aa8b4', '#5e6a76', '#2e3640', '#1a2026', '#eef6fc'], 200)),
    ridgeF: [0, 1, 2, 3].map(i => rockSprite(720 + i, ['#5a6248', '#363a28', '#1a1c12', '#0e100a'], 200)),
    ridgeC: [0, 1, 2, 3].map(i => rockSprite(730 + i, ['#6e6e72', '#444448', '#202024', '#111'], 200)),
    rock: [0, 1, 2].map(i => rockSprite(740 + i, ['#5a4c42', '#342a24', '#1a1512', '#0f0c0a'], 130)),
    tree: [0, 1, 2, 3].map(i => treeSprite(800 + i, i === 3)),
    spire: [0, 1, 2].map(i => spireSprite(820 + i)),
    crystal: [0, 1].map(i => crystalSprite(840 + i)),
    rubble: [0, 1].map(i => rockSprite(850 + i, ['#77736c', '#4a4640', '#25221e', '#111', null], 110)),
    bldg: [0, 1, 2, 3].map(i => buildingSprite(860 + i)),
    chasm: [0, 1, 2].map(i => chasmSprite(880 + i)),
  };
}

// ---------- 랜드마크 · 스토리 오브젝트 ----------
function buildLandmarkSprites() {
  SPR.lm = {};
  SPR.lm.colossus = mk(260, 260, (g) => { g.translate(130, 140); g.fillStyle = 'rgba(30,50,70,0.4)'; ell(g, 14, 18, 110, 60); g.fill();
    g.fillStyle = lg(g, -80, -80, 80, 80, [[0, '#d8e4ec'], [1, '#6a7a88']]); ell(g, 0, 0, 70, 52); g.fill(); g.strokeStyle = '#34424e'; g.lineWidth = 3; g.stroke();
    for (const s of [-1, 1]) { g.fillStyle = '#8a9aa6'; ell(g, s * 78, -10, 26, 40, s * 0.4); g.fill(); g.stroke(); }
    g.fillStyle = '#5a6a76'; g.beginPath(); g.arc(0, -56, 28, 0, TAU); g.fill(); g.stroke(); g.fillStyle = '#7fe0ff'; g.globalAlpha = 0.6; g.fillRect(-14, -62, 28, 6); g.globalAlpha = 1;
    g.fillStyle = 'rgba(255,255,255,0.7)'; ell(g, -20, -20, 30, 14); g.fill(); });
  SPR.lm.spires = spireSprite(901);
  SPR.lm.deadtree = mk(260, 260, (g) => { g.translate(130, 130); const rng = mulberry32(77); g.fillStyle = 'rgba(0,0,0,0.4)'; ell(g, 12, 14, 100, 80); g.fill();
    g.strokeStyle = '#2a1f18'; for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + rng() * 0.3, l = 70 + rng() * 50; g.lineWidth = 14 - i * 0.6; g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(Math.cos(a + 0.5) * l * 0.4, Math.sin(a + 0.5) * l * 0.4, Math.cos(a - 0.3) * l * 0.7, Math.sin(a - 0.3) * l * 0.7, Math.cos(a) * l, Math.sin(a) * l); g.stroke(); }
    g.fillStyle = rg(g, 0, 0, 4, 40, [[0, '#5a4030'], [1, '#1a120c']]); g.beginPath(); g.arc(0, 0, 36, 0, TAU); g.fill();
    g.fillStyle = 'rgba(170,230,80,0.5)'; for (let i = 0; i < 12; i++) { g.beginPath(); g.arc((rng() - 0.5) * 200, (rng() - 0.5) * 200, 3, 0, TAU); g.fill(); } });
  SPR.lm.monolith = mk(160, 220, (g) => { g.translate(80, 170); g.fillStyle = 'rgba(0,0,0,0.5)'; ell(g, 16, 6, 60, 20); g.fill();
    g.fillStyle = lg(g, -40, 0, 40, 0, [[0, '#1a1420'], [0.5, '#3a2e48'], [1, '#0c0810']]); poly(g, [[-36, 0], [-28, -150], [26, -158], [36, 0]]); g.fill(); g.strokeStyle = '#c27aff'; g.lineWidth = 2; g.stroke();
    g.strokeStyle = 'rgba(194,122,255,0.8)'; g.lineWidth = 2; for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(-14, -130 + i * 24); g.lineTo(12, -126 + i * 24); g.stroke(); } });
  SPR.lm.tower = mk(220, 240, (g) => { g.translate(110, 200); g.fillStyle = 'rgba(0,0,0,0.45)'; ell(g, 30, 0, 90, 30); g.fill();
    g.strokeStyle = '#4a4a4e'; g.lineWidth = 6; g.beginPath(); g.moveTo(-50, 0); g.lineTo(-6, -170); g.lineTo(50, 0); g.moveTo(-36, -50); g.lineTo(36, -50); g.moveTo(-24, -100); g.lineTo(24, -100); g.stroke();
    g.lineWidth = 3; g.strokeStyle = '#2a2a2e'; g.beginPath(); g.moveTo(-36, -50); g.lineTo(24, -100); g.moveTo(36, -50); g.lineTo(-24, -100); g.stroke();
    g.fillStyle = '#c8913a'; g.beginPath(); g.arc(-6, -172, 10, 0, TAU); g.fill(); g.fillStyle = '#3a3a3e'; poly(g, [[-60, 10], [-20, -30], [10, 6]]); g.fill(); });
  SPR.lm.skull = mk(240, 200, (g) => { g.translate(120, 100); g.fillStyle = 'rgba(0,0,0,0.4)'; ell(g, 10, 14, 100, 66); g.fill();
    g.fillStyle = lg(g, -90, -60, 90, 60, [[0, '#e6dcc4'], [1, '#8a7c62']]); ell(g, 0, 0, 92, 62); g.fill(); g.strokeStyle = '#3a3020'; g.lineWidth = 3; g.stroke();
    g.fillStyle = '#1a120c'; ell(g, -34, -10, 20, 16); g.fill(); ell(g, 34, -10, 20, 16); g.fill(); ell(g, 0, 28, 10, 14); g.fill();
    g.fillStyle = '#e6dcc4'; for (let i = -3; i <= 3; i++) { poly(g, [[i * 12 - 5, 44], [i * 12, 62], [i * 12 + 5, 44]]); g.fill(); }
    g.strokeStyle = '#cdbd9c'; g.lineWidth = 8; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 70, -40); g.quadraticCurveTo(s * 120, -80, s * 100, -96); g.stroke(); } });
  SPR.lm.forge = mk(220, 220, (g) => { g.translate(110, 110); g.fillStyle = 'rgba(0,0,0,0.45)'; g.beginPath(); g.arc(10, 12, 86, 0, TAU); g.fill();
    g.fillStyle = lg(g, -80, -80, 80, 80, [[0, '#6a4a2a'], [1, '#2a1a0c']]); g.beginPath(); g.arc(0, 0, 80, 0, TAU); g.fill(); g.strokeStyle = '#140a04'; g.lineWidth = 4; g.stroke();
    g.fillStyle = rg(g, 0, 0, 4, 44, [[0, '#ffe2a0'], [0.4, '#ff7a2a'], [1, '#3a0a02']]); g.beginPath(); g.arc(0, 0, 44, 0, TAU); g.fill();
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; g.fillStyle = '#4a3420'; g.fillRect(Math.cos(a) * 66 - 8, Math.sin(a) * 66 - 8, 16, 16); rivet(g, Math.cos(a) * 66, Math.sin(a) * 66, 3); } });
  SPR.lm.wreck = mk(280, 200, (g) => { g.translate(140, 100); g.fillStyle = 'rgba(0,0,0,0.45)'; ell(g, 14, 18, 120, 50); g.fill();
    g.fillStyle = lg(g, -120, -40, 120, 40, [[0, '#6a6e72'], [1, '#2a2c2e']]); poly(g, [[-120, -10], [-80, -38], [90, -30], [124, 0], [90, 30], [-80, 36]]); g.fill(); g.strokeStyle = '#141516'; g.lineWidth = 3; g.stroke();
    g.fillStyle = '#1a1a1a'; poly(g, [[10, -30], [40, -10], [20, 30], [-10, 20]]); g.fill(); g.fillStyle = 'rgba(255,120,40,0.5)'; g.beginPath(); g.arc(20, 0, 10, 0, TAU); g.fill();
    g.fillStyle = '#c8913a'; g.fillRect(-90, -6, 40, 12); });
  // 중계 장치 (3종)
  const relay = (cols, top) => mk(220, 260, (g) => { g.translate(110, 190);
    g.fillStyle = 'rgba(0,0,0,0.45)'; ell(g, 14, 8, 90, 34); g.fill();
    const hex = []; for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; hex.push([Math.cos(a) * 80, Math.sin(a) * 30]); }
    g.fillStyle = cols[0]; poly(g, hex); g.fill(); g.strokeStyle = '#111'; g.lineWidth = 3; g.stroke();
    g.fillStyle = lg(g, -24, 0, 24, 0, [[0, cols[1]], [0.5, cols[2]], [1, cols[1]]]); poly(g, [[-24, 0], [-14, -140], [14, -140], [24, 0]]); g.fill(); g.stroke();
    for (let i = 0; i < 5; i++) { g.fillStyle = '#c8913a'; g.fillRect(-20 + i * 1.5, -20 - i * 26, 40 - i * 3, 5); }
    top(g); });
  SPR.relay = {
    city: relay(['#3a3a3e', '#4a4a50', '#8a8a92'], g => { g.strokeStyle = '#9aa2a8'; g.lineWidth = 3; g.beginPath(); g.arc(0, -150, 26, Math.PI, 0); g.stroke(); g.beginPath(); g.arc(0, -150, 40, Math.PI * 1.1, -0.1); g.stroke(); g.fillStyle = '#ffd36a'; g.beginPath(); g.arc(0, -150, 9, 0, TAU); g.fill(); }),
    forest: relay(['#2a3420', '#3a4a2a', '#7a9a4a'], g => { g.fillStyle = rg(g, 0, -156, 4, 30, [[0, '#e8ffb0'], [0.5, '#9be15d'], [1, '#2a4a10']]); g.beginPath(); g.arc(0, -156, 28, 0, TAU); g.fill(); g.strokeStyle = '#1a2a0a'; g.lineWidth = 2; g.stroke(); }),
    snow: relay(['#4a5a68', '#6a7a88', '#c8d8e4'], g => { g.fillStyle = '#e8f6ff'; g.beginPath(); g.arc(0, -150, 30, Math.PI, 0); g.closePath(); g.fill(); g.strokeStyle = '#34424e'; g.lineWidth = 3; g.stroke(); g.strokeStyle = '#7fe0ff'; g.beginPath(); g.moveTo(0, -150); g.lineTo(26, -186); g.stroke(); }),
  };
  SPR.record = mk(50, 50, (g) => { g.translate(25, 25); g.fillStyle = 'rgba(0,0,0,0.4)'; ell(g, 3, 5, 16, 10); g.fill();
    g.fillStyle = lg(g, -14, -10, 14, 10, [[0, '#8a7a5a'], [1, '#3a2e1c']]); g.fillRect(-14, -10, 28, 20); g.strokeStyle = '#1a120a'; g.lineWidth = 2; g.strokeRect(-14, -10, 28, 20);
    g.fillStyle = '#132a33'; g.fillRect(-9, -6, 18, 9); g.fillStyle = '#7fe0ff'; g.fillRect(-7, -4, 10, 2); g.fillRect(-7, 0, 6, 2); g.strokeStyle = '#9aa2a8'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(10, -10); g.lineTo(14, -22); g.stroke(); });
  SPR.tunnel = mk(150, 120, (g) => { g.translate(75, 66); g.fillStyle = 'rgba(0,0,0,0.4)'; ell(g, 6, 18, 66, 30); g.fill();
    g.fillStyle = '#4a3a2c'; g.beginPath(); g.arc(0, 10, 58, Math.PI, 0); g.lineTo(58, 30); g.lineTo(-58, 30); g.closePath(); g.fill(); g.strokeStyle = '#1a120a'; g.lineWidth = 3; g.stroke();
    g.fillStyle = '#050302'; g.beginPath(); g.arc(0, 18, 38, Math.PI, 0); g.lineTo(38, 30); g.lineTo(-38, 30); g.closePath(); g.fill();
    g.strokeStyle = '#7a5a3a'; g.lineWidth = 7; g.beginPath(); g.moveTo(-44, 30); g.lineTo(-44, -14); g.lineTo(44, -14); g.lineTo(44, 30); g.stroke(); });
  SPR.scanner = mk(70, 60, (g) => { g.translate(35, 34); g.fillStyle = 'rgba(0,0,0,0.4)'; ell(g, 4, 8, 26, 12); g.fill();
    g.fillStyle = '#5a646c'; g.beginPath(); g.arc(0, 0, 18, Math.PI * 1.1, -0.1); g.closePath(); g.fill(); g.strokeStyle = '#1a1e22'; g.lineWidth = 2; g.stroke();
    g.strokeStyle = '#c8913a'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 14); g.stroke(); g.fillStyle = '#7fe0ff'; g.beginPath(); g.arc(0, -4, 4, 0, TAU); g.fill(); });
}

// ---------- 신규 시설 ----------
function buildStructSprites2() {
  SPR.h_sniper = mk(80, 36, (g) => { g.translate(24, 18);
    g.fillStyle = '#25292d'; g.fillRect(6, -3, 48, 6); g.fillStyle = '#c8913a'; g.fillRect(50, -4, 6, 8); g.fillRect(20, -5, 4, 10);
    g.fillStyle = rg(g, -2, -3, 1, 12, [[0, '#9aa6ae'], [1, '#2e343a']]); g.beginPath(); g.arc(0, 0, 11, 0, TAU); g.fill(); g.strokeStyle = '#111'; g.lineWidth = 1.5; g.stroke();
    g.fillStyle = '#132a33'; g.fillRect(-2, -9, 12, 5); g.fillStyle = '#7fe0ff'; g.fillRect(8, -8, 3, 3); });
  SPR.h_flak = mk(60, 50, (g) => { g.translate(24, 25);
    g.fillStyle = '#25292d'; for (const y of [-10, -3.5, 3.5, 10]) g.fillRect(6, y - 2, 26, 4);
    g.fillStyle = rg(g, -2, -3, 1, 14, [[0, '#9a9480'], [1, '#34302a']]); g.beginPath(); g.arc(0, 0, 13, 0, TAU); g.fill(); g.strokeStyle = '#121110'; g.lineWidth = 1.6; g.stroke();
    g.fillStyle = '#d9a85a'; g.fillRect(-8, -3, 6, 6); rivet(g, 5, -7); rivet(g, 5, 7); });
  SPR.mineLayer = mk(60, 60, (g) => { g.translate(30, 30);
    g.fillStyle = lg(g, -18, -14, 18, 14, [[0, '#6a6458'], [1, '#2e2a24']]); g.fillRect(-18, -14, 36, 28); g.strokeStyle = '#111'; g.lineWidth = 2; g.strokeRect(-18, -14, 36, 28);
    g.fillStyle = '#c8913a'; for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(-10 + i * 10, 0, 4, 0, TAU); g.fill(); } g.fillStyle = '#e0503a'; g.beginPath(); g.arc(12, -9, 2.5, 0, TAU); g.fill(); });
  SPR.mine = mk(20, 20, (g) => { g.translate(10, 10); g.fillStyle = '#2e2a24'; g.beginPath(); g.arc(0, 0, 6, 0, TAU); g.fill(); g.strokeStyle = '#8a7a5a'; g.lineWidth = 1.2; g.stroke(); g.fillStyle = '#e0503a'; g.beginPath(); g.arc(0, 0, 1.8, 0, TAU); g.fill(); });
  SPR.decoy = mk(56, 70, (g) => { g.translate(28, 50);
    g.fillStyle = '#4a3a2a'; g.fillRect(-3, -40, 6, 40); g.fillStyle = '#6b2f1e'; poly(g, [[-16, -36], [16, -36], [12, -14], [-12, -14]]); g.fill(); g.strokeStyle = '#1a0d09'; g.lineWidth = 1.5; g.stroke();
    g.fillStyle = '#c4a46a'; g.beginPath(); g.arc(0, -42, 8, 0, TAU); g.fill(); g.stroke(); g.fillStyle = '#ff5a3a'; g.beginPath(); g.arc(0, -42, 3, 0, TAU); g.fill(); });
  SPR.shieldGen = mk(60, 70, (g) => { g.translate(30, 44);
    g.fillStyle = '#34404a'; poly(g, [[-16, 6], [16, 6], [10, -16], [-10, -16]]); g.fill(); g.strokeStyle = '#0d151c'; g.lineWidth = 1.5; g.stroke();
    g.fillStyle = rg(g, -3, -28, 1, 14, [[0, '#ffffff'], [0.5, '#8fb8ff'], [1, '#2a3a7a']]); g.beginPath(); g.arc(0, -26, 12, 0, TAU); g.fill(); g.strokeStyle = '#1a2440'; g.stroke();
    g.strokeStyle = '#c8913a'; g.lineWidth = 2.5; g.beginPath(); g.arc(0, -26, 16, 2.4, 0.7, true); g.stroke(); });
  SPR.repairBay = mk(64, 64, (g) => { g.translate(32, 32);
    g.fillStyle = lg(g, -22, -22, 22, 22, [[0, '#6a6e5e'], [1, '#2a2e24']]); g.fillRect(-22, -18, 44, 36); g.strokeStyle = '#111'; g.lineWidth = 2; g.strokeRect(-22, -18, 44, 36);
    g.fillStyle = '#e8e0c8'; g.fillRect(-4, -12, 8, 24); g.fillRect(-12, -4, 24, 8); g.fillStyle = '#3a9a4a'; g.fillRect(-3, -11, 6, 22); g.fillRect(-11, -3, 22, 6); });
  SPR.drone = mk(24, 24, (g) => { g.translate(12, 12); g.fillStyle = '#c8913a'; g.beginPath(); g.arc(0, 0, 5, 0, TAU); g.fill(); g.strokeStyle = '#2a1a08'; g.lineWidth = 1; g.stroke(); g.strokeStyle = '#8a9aa6'; g.lineWidth = 1.5; for (const [x, y] of [[-8, -8], [8, -8], [-8, 8], [8, 8]]) { g.beginPath(); g.moveTo(0, 0); g.lineTo(x, y); g.stroke(); g.beginPath(); g.arc(x, y, 3, 0, TAU); g.stroke(); } });
}

// ---------- 모듈 방벽: 연결 마스크(N1 E2 S4 W8)별 스프라이트 ----------
const WALL_STYLE = {
  wall:  { body: ['#7a6f63', '#3a332d'], plate: ['#6b7178', '#33383d'], trim: '#c8913a' },
  wallR: { body: ['#8a8478', '#40392f'], plate: ['#7d858e', '#3c4249'], trim: '#ffd36a' },
  wallE: { body: ['#5a6670', '#2a3138'], plate: ['#4a5a66', '#222a31'], trim: '#7fe0ff' },
  gate:  { body: ['#7a6f63', '#3a332d'], plate: ['#8a5a2a', '#4a2a10'], trim: '#c8913a' },
};
function buildWallSprites() {
  SPR.walls = {};
  for (const t in WALL_STYLE) {
    const st = WALL_STYLE[t]; SPR.walls[t] = [];
    for (let m = 0; m < 16; m++) SPR.walls[t].push(mk(60, 60, (g) => {
      g.translate(30, 30);
      const H = 25, core = t === 'wallR' ? 17 : 15;
      // 그림자
      g.fillStyle = 'rgba(0,0,0,0.4)'; g.fillRect(-core + 4, -core + 6, core * 2, core * 2);
      const arms = [[0, -1, 1], [1, 0, 2], [0, 1, 4], [-1, 0, 8]];
      // 연결 부재
      for (const [dx, dy, bit] of arms) {
        if (!(m & bit)) continue;
        const w = t === 'wallR' ? 22 : 18;
        const x = dx ? (dx > 0 ? 0 : -H - 1) : -w / 2, y = dy ? (dy > 0 ? 0 : -H - 1) : -w / 2, ww = dx ? H + 1 : w, hh = dy ? H + 1 : w;
        g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(x + 3, y + 5, ww, hh);
        g.fillStyle = lg(g, x, y, x + ww, y + hh, [[0, st.body[0]], [1, st.body[1]]]); g.fillRect(x, y, ww, hh);
        g.strokeStyle = '#151210'; g.lineWidth = 2; g.strokeRect(x, y, ww, hh);
        g.strokeStyle = 'rgba(255,255,255,0.12)'; g.lineWidth = 1; g.beginPath(); if (dx) { g.moveTo(x, y + 4); g.lineTo(x + ww, y + 4); } else { g.moveTo(x + 4, y); g.lineTo(x + 4, y + hh); } g.stroke();
        if (t === 'wallE') { g.strokeStyle = 'rgba(127,224,255,0.75)'; g.lineWidth = 1.6; g.beginPath(); if (dx) { g.moveTo(x, 0); for (let k = 1; k <= 4; k++) g.lineTo(x + ww * k / 4, (k % 2 ? -3 : 3)); } else { g.moveTo(0, y); for (let k = 1; k <= 4; k++) g.lineTo((k % 2 ? -3 : 3), y + hh * k / 4); } g.stroke(); }
      }
      // 기둥
      g.fillStyle = lg(g, -core, -core, core, core, [[0, st.body[0]], [1, st.body[1]]]); g.fillRect(-core, -core, core * 2, core * 2);
      g.strokeStyle = '#151210'; g.lineWidth = 2.2; g.strokeRect(-core, -core, core * 2, core * 2);
      g.fillStyle = lg(g, -10, -10, 10, 10, [[0, st.plate[0]], [1, st.plate[1]]]); g.fillRect(-core + 5, -core + 5, core * 2 - 10, core * 2 - 10);
      for (const [x, y] of [[-core + 3, -core + 3], [core - 3, -core + 3], [-core + 3, core - 3], [core - 3, core - 3]]) rivet(g, x, y, 1.7);
      if (t === 'gate') { g.fillStyle = st.trim; g.fillRect(-core + 5, -2, core * 2 - 10, 4); g.fillStyle = '#2a1a08'; g.fillRect(-2, -core + 5, 4, core * 2 - 10); }
      if (t === 'wallE') { g.fillStyle = rg(g, 0, 0, 1, 7, [[0, '#e8fbff'], [1, 'rgba(127,224,255,0)']]); g.beginPath(); g.arc(0, 0, 7, 0, TAU); g.fill(); }
      if (t === 'wallR') { g.strokeStyle = st.trim; g.lineWidth = 2; g.strokeRect(-core + 2, -core + 2, core * 2 - 4, core * 2 - 4); }
    }));
  }
  // 손상 단계 균열
  SPR.cracks = [1, 2].map(lv => mk(60, 60, (g) => { g.translate(30, 30); const rng = mulberry32(lv * 31); g.strokeStyle = 'rgba(10,6,4,0.85)'; g.lineWidth = 1.6;
    for (let i = 0; i < lv * 3; i++) { let x = (rng() - 0.5) * 24, y = (rng() - 0.5) * 24; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 3; k++) { x += (rng() - 0.5) * 14; y += (rng() - 0.5) * 14; g.lineTo(x, y); } g.stroke(); }
    if (lv === 2) { g.fillStyle = 'rgba(255,110,40,0.5)'; g.beginPath(); g.arc((rng() - 0.5) * 16, (rng() - 0.5) * 16, 3, 0, TAU); g.fill(); } }));
}
function wallMask(s) {
  const cx = cellX(s.x), cy = cellX(s.y); let m = 0;
  const has = (x, y) => { const w = WALLMAP.get(y * NAVN + x); return w && !w.wreck; };
  if (has(cx, cy - 1)) m |= 1; if (has(cx + 1, cy)) m |= 2; if (has(cx, cy + 1)) m |= 4; if (has(cx - 1, cy)) m |= 8;
  return m;
}

// ---------- 수호자 · 첨탑 · 방어기 ----------
function buildBossSprites2() {
  SPR.guard = {};
  SPR.guard.echo = mk(170, 170, (g) => { g.translate(85, 85); g.fillStyle = 'rgba(0,0,0,0.4)'; ell(g, 6, 10, 70, 60); g.fill();
    for (const s of [-1, 1]) { g.fillStyle = '#3a4a5a'; ell(g, 10, s * 50, 30, 16, s * 0.3); g.fill(); g.strokeStyle = '#7fe0ff'; g.lineWidth = 2; g.stroke(); }
    g.fillStyle = rg(g, -10, -10, 5, 60, [[0, '#8aa6c0'], [1, '#1e2a38']]); ell(g, 0, 0, 58, 48); g.fill(); g.strokeStyle = '#0a1018'; g.lineWidth = 3; g.stroke();
    g.strokeStyle = 'rgba(127,224,255,0.8)'; g.lineWidth = 2.5; for (let r = 16; r < 50; r += 12) { g.beginPath(); g.arc(0, 0, r, -0.8, 0.8); g.stroke(); }
    g.fillStyle = '#e8fbff'; g.beginPath(); g.arc(40, 0, 9, 0, TAU); g.fill(); });
  SPR.guard.plague = mk(170, 170, (g) => { g.translate(85, 85); const rng = mulberry32(55); g.fillStyle = 'rgba(0,0,0,0.4)'; ell(g, 6, 10, 70, 62); g.fill();
    g.fillStyle = rg(g, -10, -10, 5, 64, [[0, '#9ab04a'], [0.6, '#4a5a1a'], [1, '#1a2208']]); poly(g, noisy(rng, 18, 60, 0.25)); g.fill(); g.strokeStyle = '#0e1404'; g.lineWidth = 3; g.stroke();
    for (let i = 0; i < 9; i++) { const a = rng() * TAU, d = rng() * 40; g.fillStyle = 'rgba(200,255,90,0.6)'; g.beginPath(); g.arc(Math.cos(a) * d, Math.sin(a) * d, 5 + rng() * 6, 0, TAU); g.fill(); g.strokeStyle = '#2a3a08'; g.lineWidth = 1.5; g.stroke(); }
    g.fillStyle = '#ff5a3a'; g.beginPath(); g.arc(44, -8, 4, 0, TAU); g.arc(44, 8, 4, 0, TAU); g.fill(); });
  SPR.guard.iron = mk(170, 170, (g) => { g.translate(85, 85); g.fillStyle = 'rgba(0,0,0,0.45)'; g.fillRect(-52, -46, 110, 100);
    for (const s of [-1, 1]) { g.fillStyle = '#2a2c2e'; g.fillRect(-50, s * 44 - 10, 100, 20); for (let i = 0; i < 8; i++) { g.fillStyle = '#4a4c4e'; g.fillRect(-48 + i * 12.5, s * 44 - 9, 8, 18); } }
    g.fillStyle = lg(g, -40, -36, 40, 36, [[0, '#a09a8a'], [1, '#3a3630']]); g.fillRect(-40, -34, 80, 68); g.strokeStyle = '#111'; g.lineWidth = 3; g.strokeRect(-40, -34, 80, 68);
    g.fillStyle = '#ffb347'; g.fillRect(-30, -6, 60, 12); g.fillStyle = '#25292d'; g.fillRect(30, -18, 34, 8); g.fillRect(30, 10, 34, 8);
    g.fillStyle = '#ff3a3a'; g.beginPath(); g.arc(20, 0, 6, 0, TAU); g.fill(); });
  SPR.pylon = mk(110, 170, (g) => { g.translate(55, 130); g.fillStyle = 'rgba(0,0,0,0.5)'; ell(g, 8, 4, 44, 16); g.fill();
    g.fillStyle = lg(g, -30, 0, 30, 0, [[0, '#1a1024'], [0.5, '#4a3266'], [1, '#100818']]); poly(g, [[-30, 0], [-12, -110], [12, -110], [30, 0]]); g.fill(); g.strokeStyle = '#c27aff'; g.lineWidth = 2; g.stroke();
    g.fillStyle = rg(g, 0, -116, 2, 18, [[0, '#ffe0ff'], [0.5, '#c27aff'], [1, 'rgba(120,40,200,0)']]); g.beginPath(); g.arc(0, -116, 18, 0, TAU); g.fill(); });
  SPR.core = mk(260, 260, (g) => { g.translate(130, 130); g.fillStyle = 'rgba(0,0,0,0.5)'; g.beginPath(); g.arc(10, 14, 110, 0, TAU); g.fill();
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; g.save(); g.rotate(a); g.fillStyle = lg(g, 60, -18, 120, 18, [[0, '#3a3440'], [1, '#141018']]); poly(g, [[60, -22], [116, -12], [116, 12], [60, 22]]); g.fill(); g.strokeStyle = '#ff5a7a'; g.lineWidth = 2; g.stroke(); g.restore(); }
    g.fillStyle = lg(g, -80, -80, 80, 80, [[0, '#5a5060'], [1, '#18141c']]); g.beginPath(); g.arc(0, 0, 76, 0, TAU); g.fill(); g.strokeStyle = '#0a080c'; g.lineWidth = 4; g.stroke();
    g.fillStyle = rg(g, 0, 0, 4, 46, [[0, '#ffffff'], [0.3, '#ff5a7a'], [0.7, '#7a1a3a'], [1, '#1a0410']]); g.beginPath(); g.arc(0, 0, 46, 0, TAU); g.fill();
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; rivet(g, Math.cos(a) * 64, Math.sin(a) * 64, 3); } });
}

// ---------- 커서 (설정: 크기·고대비·시스템 커서) ----------
const CURSOR = {};
function buildCursors(size, hc) {
  const kinds = ['default', 'aim', 'ok', 'bad', 'interact'];
  const mkc = (kind, px) => {
    const c = document.createElement('canvas'); c.width = c.height = px; const g = c.getContext('2d'); const s = px / 32; g.scale(s, s);
    g.lineJoin = 'round'; g.lineCap = 'round';
    const out = hc ? '#000' : 'rgba(0,0,0,0.9)', fill = hc ? '#fff' : '#ffd36a', ow = hc ? 4.5 : 3.5;
    const stroke2 = (fn, col, w) => { g.strokeStyle = out; g.lineWidth = w + ow; fn(); g.stroke(); g.strokeStyle = col; g.lineWidth = w; fn(); g.stroke(); };
    g.shadowColor = 'rgba(0,0,0,0.6)'; g.shadowBlur = 3; g.shadowOffsetY = 1;
    if (kind === 'default') {
      const path = () => { g.beginPath(); g.moveTo(3, 3); g.lineTo(3, 25); g.lineTo(9, 19.5); g.lineTo(13.5, 28.5); g.lineTo(17.5, 26.5); g.lineTo(13, 17.5); g.lineTo(21, 17.5); g.closePath(); };
      path(); g.fillStyle = out; g.lineWidth = ow + 1; g.strokeStyle = out; g.stroke(); g.shadowBlur = 0; path(); g.fillStyle = fill; g.fill();
    } else if (kind === 'aim') {
      const col = hc ? '#fff' : '#ffe9b0';
      stroke2(() => { g.beginPath(); g.arc(16, 16, 8, 0, TAU); }, col, 2);
      g.shadowBlur = 0;
      for (const [x0, y0, x1, y1] of [[16, 1.5, 16, 7], [16, 25, 16, 30.5], [1.5, 16, 7, 16], [25, 16, 30.5, 16]]) stroke2(() => { g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); }, col, 2);
      g.fillStyle = hc ? '#ff3a3a' : '#ff7a2a'; g.beginPath(); g.arc(16, 16, 2, 0, TAU); g.fill(); g.strokeStyle = out; g.lineWidth = 1; g.stroke();
    } else if (kind === 'ok' || kind === 'bad' || kind === 'interact') {
      const col = kind === 'ok' ? (hc ? '#5f5' : '#8fe08a') : kind === 'bad' ? (hc ? '#f33' : '#ff6a50') : (hc ? '#ff0' : '#ffd36a');
      for (const [x, y, dx, dy] of [[3, 3, 1, 1], [29, 3, -1, 1], [3, 29, 1, -1], [29, 29, -1, -1]]) stroke2(() => { g.beginPath(); g.moveTo(x, y + dy * 7); g.lineTo(x, y); g.lineTo(x + dx * 7, y); }, col, 2.6);
      g.shadowBlur = 0;
      if (kind === 'bad') stroke2(() => { g.beginPath(); g.moveTo(11, 11); g.lineTo(21, 21); g.moveTo(21, 11); g.lineTo(11, 21); }, col, 2.6);
      else if (kind === 'ok') stroke2(() => { g.beginPath(); g.moveTo(16, 11); g.lineTo(16, 21); g.moveTo(11, 16); g.lineTo(21, 16); }, col, 2.4);
      else stroke2(() => { g.beginPath(); g.arc(16, 16, 4.5, 0, TAU); }, col, 2.4);
    }
    return c.toDataURL();
  };
  for (const k of kinds) {
    const u1 = mkc(k, size), u2 = mkc(k, size * 2), hs = k === 'default' ? Math.round(3 * size / 32) : Math.round(size / 2);
    const fb = { default: 'default', aim: 'crosshair', ok: 'copy', bad: 'not-allowed', interact: 'pointer' }[k];
    CURSOR[k] = `url("${u1}") ${hs} ${hs}, ${fb}`;
    CURSOR[k + '2x'] = `-webkit-image-set(url("${u1}") 1x, url("${u2}") 2x) ${hs} ${hs}, ${fb}`;
    CURSOR[k + 'sys'] = fb;
  }
}

function buildAllArt2() { buildBiomeTiles(); buildObstacleSprites(); buildLandmarkSprites(); buildStructSprites2(); buildWallSprites(); buildBossSprites2(); }
