'use strict';
// ============================================================
// 지형 유형 10종 — TERRAINS(data.js) 의 그림 · 생성 · 효과 · 탐험 지점 · 지형 이벤트
//  · 바깥 영토는 생물군계 계열 안에서 시드 해시로 세부 지형을 정한다 (중앙 25개는 기존 그대로)
//  · 계열 기본 지형(화산 황무지·설산·오염된 삼림·대도시 폐허)은 기존 생성 규칙을 그대로 쓴다
// ============================================================
const NEW_GK = ['desert', 'canyon', 'crystal', 'flooded', 'industrial', 'ancient'];
// 영토 지형 키 · 바닥 텍스처 키 (영토 메타에 캐시 — 새 세계 영토는 처음 물을 때 만들어진다)
function secTerrKey(i) { let m = SECTORS[i]; if (!m) { ensureMeta(i); m = SECTORS[i]; } return m._tk || (m._tk = TERRAINS[m.terr] ? m.terr : TERR_DEFAULT[m.biome] || 'volcanic'); }
function secGk(i) { let m = SECTORS[i]; if (!m) { ensureMeta(i); m = SECTORS[i]; } return m._gk || (m._gk = TERRAINS[secTerrKey(i)].gk); }
function terrOf(i) { return TERRAINS[secTerrKey(i)] || TERRAINS.volcanic; }
function terrAt(x, y) { return terrOf(sectorAt(clamp(x, 0, WORLD - 1), clamp(y, 0, WORLD - 1))); }
function terrKeyAt(x, y) { return secTerrKey(sectorAt(clamp(x, 0, WORLD - 1), clamp(y, 0, WORLD - 1))); }
function isNewTerr(i) { const m = SECTORS[i]; return !!m.outer && secTerrKey(i) !== TERR_DEFAULT[m.biome]; }

// ---------- 바닥 텍스처 · 디테일 · 장식 ----------
function buildTerrainGround() {
  Object.assign(GROUND_BASE, { desert: '#b39660', canyon: '#7a4c34', crystal: '#4e5878', flooded: '#36463a', industrial: '#46423c', ancient: '#46465a' });
  Object.assign(GROUND_TONE, {
    desert: ['rgba(255,236,190,0.22)', 'rgba(110,80,40,0.16)'], canyon: ['rgba(200,130,90,0.16)', 'rgba(30,10,4,0.22)'],
    crystal: ['rgba(170,200,255,0.18)', 'rgba(20,10,50,0.22)'], flooded: ['rgba(110,160,170,0.18)', 'rgba(0,10,8,0.25)'],
    industrial: ['rgba(160,140,110,0.12)', 'rgba(0,0,0,0.25)'], ancient: ['rgba(150,190,200,0.14)', 'rgba(0,0,10,0.22)'],
  });
  for (const k of NEW_GK) if (GROUND_RANK[k] === undefined) { GROUND_RANK[k] = GROUND_ORDER.length; GROUND_ORDER.push(k); }
  const T = GCH;
  const mkT = (b, fn) => { const c = document.createElement('canvas'); c.width = c.height = T; const g = c.getContext('2d'); g.lineCap = 'round'; g.lineJoin = 'round'; fn(g, mulberry32(9100 + b.length * 37 + b.charCodeAt(0))); SPR.gtex[b] = c; };
  mkT('desert', (g, rng) => {
    g.fillStyle = GROUND_BASE.desert; g.fillRect(0, 0, T, T);
    texBlobs(g, T, rng, 30, 60, 180, ['rgba(255,235,180,0.25)', 'rgba(140,100,50,0.18)', 'rgba(220,190,130,0.22)']);
    // 바람결 물결 무늬
    for (let i = 0; i < 46; i++) { const y = rng() * T, x = rng() * T, l = 40 + rng() * 90; wrapAt(T, x, y, l, (px, py) => { g.strokeStyle = 'rgba(120,88,44,0.32)'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(px - l / 2, py); g.quadraticCurveTo(px, py - 6 - rng() * 4, px + l / 2, py + 2); g.stroke(); g.strokeStyle = 'rgba(255,240,200,0.35)'; g.lineWidth = 1; g.beginPath(); g.moveTo(px - l / 2, py - 2); g.quadraticCurveTo(px, py - 8, px + l / 2, py); g.stroke(); }); }
    texGrit(g, T, rng, 2600, ['rgba(255,240,200,0.3)', 'rgba(110,80,40,0.25)', 'rgba(200,160,100,0.3)']);
    texPebbles(g, T, rng, 26, '#8a6a40', 'rgba(255,240,200,0.4)', 2.5);
  });
  mkT('canyon', (g, rng) => {
    g.fillStyle = GROUND_BASE.canyon; g.fillRect(0, 0, T, T);
    texBlobs(g, T, rng, 30, 50, 160, ['rgba(170,96,60,0.24)', 'rgba(40,16,8,0.24)', 'rgba(130,70,40,0.2)']);
    // 지층 띠
    for (let i = 0; i < 14; i++) { const y0 = rng() * T, col = rng() < 0.5 ? 'rgba(40,16,8,0.28)' : 'rgba(210,140,90,0.18)', w = 3 + rng() * 7; for (const oy of [-T, 0, T]) { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); for (let x = -10; x <= T + 10; x += 16) { const y = y0 + oy + Math.sin(x / 70 + i) * 10; x < 0 ? g.moveTo(x, y) : g.lineTo(x, y); } g.stroke(); } }
    texPolys(g, T, rng, 18, 16, 50, ['rgba(150,90,60,0.16)', 'rgba(20,8,4,0.2)'], 0.6);
    texGrit(g, T, rng, 3000, ['rgba(200,140,100,0.22)', 'rgba(20,8,4,0.3)', 'rgba(120,70,44,0.3)']);
    texLines(g, T, rng, 12, 7, 13, [['rgba(14,6,2,0.65)', 2.2], ['rgba(190,120,80,0.3)', 0.7]]);
    texPebbles(g, T, rng, 70, '#4a2a1a', 'rgba(220,160,120,0.35)');
  });
  mkT('crystal', (g, rng) => {
    g.fillStyle = GROUND_BASE.crystal; g.fillRect(0, 0, T, T);
    texBlobs(g, T, rng, 30, 50, 170, ['rgba(140,170,255,0.18)', 'rgba(20,10,40,0.25)', 'rgba(190,140,255,0.14)']);
    texPolys(g, T, rng, 20, 14, 46, ['rgba(180,210,255,0.10)', 'rgba(10,10,30,0.18)'], 0.4);
    texGrit(g, T, rng, 2600, ['rgba(200,220,255,0.25)', 'rgba(10,10,30,0.3)', 'rgba(140,240,255,0.25)']);
    texLines(g, T, rng, 10, 6, 14, [['rgba(10,10,30,0.6)', 2.4], ['rgba(140,230,255,0.55)', 0.9]]);
    // 작은 결정 반짝임
    for (let i = 0; i < 60; i++) { const x = rng() * T, y = rng() * T, s = 1.5 + rng() * 3; wrapAt(T, x, y, s * 3, (px, py) => { g.fillStyle = rng() < 0.5 ? 'rgba(170,240,255,0.8)' : 'rgba(220,170,255,0.75)'; poly(g, [[px, py - s * 2.2], [px + s, py], [px, py + s * 0.6], [px - s, py]]); g.fill(); }); }
  });
  mkT('flooded', (g, rng) => {
    g.fillStyle = GROUND_BASE.flooded; g.fillRect(0, 0, T, T);
    texBlobs(g, T, rng, 26, 50, 150, ['rgba(80,100,60,0.25)', 'rgba(10,16,10,0.28)']);
    // 물웅덩이
    for (let i = 0; i < 16; i++) { const x = rng() * T, y = rng() * T, r = 14 + rng() * 36, sh = smoothPts(noisy(rng, 12, r, 0.5)); wrapAt(T, x, y, r * 1.4, (px, py) => { g.fillStyle = 'rgba(20,40,44,0.6)'; poly(g, sh.map(([a, b]) => [a * 1.15 + px, b * 0.7 * 1.15 + py])); g.fill(); g.fillStyle = 'rgba(60,110,120,0.55)'; poly(g, sh.map(([a, b]) => [a + px, b * 0.7 + py])); g.fill(); g.strokeStyle = 'rgba(200,240,240,0.35)'; g.lineWidth = 1; g.beginPath(); g.ellipse(px - r * 0.2, py - r * 0.15, r * 0.4, r * 0.12, -0.2, 0, TAU); g.stroke(); }); }
    texGrit(g, T, rng, 2400, ['rgba(140,160,100,0.2)', 'rgba(8,12,6,0.3)', 'rgba(90,130,110,0.2)']);
    texLines(g, T, rng, 30, 3, 7, [['rgba(90,130,50,0.7)', 1.4]]);
  });
  mkT('industrial', (g, rng) => {
    g.fillStyle = GROUND_BASE.industrial; g.fillRect(0, 0, T, T);
    // 콘크리트 판
    const S = 128; for (let y = 0; y < T; y += S) for (let x = 0; x < T; x += S) { g.fillStyle = `rgba(${rng() < 0.5 ? '110,104,96' : '40,36,32'},${0.08 + rng() * 0.12})`; g.fillRect(x + 2, y + 2, S - 4, S - 4); }
    g.strokeStyle = 'rgba(14,12,10,0.6)'; g.lineWidth = 2.5; for (let k = 0; k <= T; k += S) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k, T); g.moveTo(0, k); g.lineTo(T, k); g.stroke(); }
    texBlobs(g, T, rng, 22, 20, 80, ['rgba(10,8,6,0.4)', 'rgba(150,70,20,0.18)']); // 기름 · 녹
    texGrit(g, T, rng, 2600, ['rgba(160,150,130,0.18)', 'rgba(8,6,4,0.3)', 'rgba(200,110,40,0.2)']);
    texLines(g, T, rng, 10, 6, 14, [['rgba(8,6,4,0.7)', 2], ['rgba(120,110,100,0.25)', 0.7]]);
    for (let i = 0; i < 3; i++) { const x = rng() * T, y = rng() * T, w = 90 + rng() * 120; for (let k = 0; k < w; k += 22) { g.fillStyle = 'rgba(220,180,40,0.35)'; g.save(); g.translate(x + k, y); g.rotate(0.7); g.fillRect(0, 0, 10, 26); g.restore(); } }
  });
  mkT('ancient', (g, rng) => {
    g.fillStyle = GROUND_BASE.ancient; g.fillRect(0, 0, T, T);
    // 큰 석판
    const S = 64; for (let y = 0; y < T; y += S) for (let x = 0; x < T; x += S) { g.fillStyle = `rgba(${rng() < 0.5 ? '140,140,160' : '20,20,34'},${0.06 + rng() * 0.12})`; g.fillRect(x + 1.5, y + 1.5, S - 3, S - 3); }
    g.strokeStyle = 'rgba(12,12,22,0.55)'; g.lineWidth = 2; for (let k = 0; k <= T; k += S) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k, T); g.moveTo(0, k); g.lineTo(T, k); g.stroke(); }
    texBlobs(g, T, rng, 18, 30, 90, ['rgba(70,110,60,0.25)', 'rgba(10,10,20,0.25)']); // 이끼 · 얼룩
    texGrit(g, T, rng, 2200, ['rgba(180,180,200,0.18)', 'rgba(8,8,16,0.3)']);
    // 희미한 문양 홈 (청록 빛)
    for (let i = 0; i < 6; i++) { const x = (Math.floor(rng() * 8) + 0.5) * S, y = (Math.floor(rng() * 8) + 0.5) * S; g.strokeStyle = 'rgba(10,10,20,0.6)'; g.lineWidth = 3; g.beginPath(); g.arc(x, y, 18, 0, TAU); g.stroke(); g.strokeStyle = 'rgba(110,230,220,0.35)'; g.lineWidth = 1.2; g.beginPath(); g.arc(x, y, 18, 0, TAU); g.moveTo(x - 12, y); g.lineTo(x + 12, y); g.moveTo(x, y - 12); g.lineTo(x, y + 12); g.stroke(); }
    texLines(g, T, rng, 8, 5, 12, [['rgba(8,8,16,0.6)', 1.8]]);
  });
  const sh = (g, x, y, rx, ry, a) => { g.fillStyle = `rgba(0,0,0,${a || 0.35})`; ell(g, x, y, rx, ry); g.fill(); };
  GROUND_DETAIL.desert = [
    (g, x, y, r) => { const R = 30 + r() * 50; g.fillStyle = rg(g, x, y, 0, R, [[0, 'rgba(255,240,200,0.3)'], [1, 'rgba(0,0,0,0)']]); g.fillRect(x - R, y - R, R * 2, R * 2); },
    (g, x, y, r) => { sh(g, x, y + 3, 9, 4); g.strokeStyle = '#e8dcc0'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(x - 10, y); g.quadraticCurveTo(x, y - 6, x + 10, y); g.stroke(); for (let k = -2; k <= 2; k++) { g.beginPath(); g.moveTo(x + k * 4, y - 3); g.lineTo(x + k * 4 + 2, y + 4); g.stroke(); } }, // 뼈
    (g, x, y, r) => { for (let i = 0; i < 4; i++) { const px = x + (r() - 0.5) * 30, py = y + (r() - 0.5) * 20, s = 3 + r() * 5; sh(g, px + 2, py + 2, s, s * 0.6); g.fillStyle = '#9a7a4a'; poly(g, noisy(r, 6, s, 0.4).map(([a, b]) => [a + px, b * 0.7 + py])); g.fill(); } },
  ];
  GROUND_DETAIL.canyon = [
    (g, x, y, r) => { for (let i = 0; i < 6; i++) { const px = x + (r() - 0.5) * 40, py = y + (r() - 0.5) * 26, s = 2 + r() * 6; sh(g, px + 2, py + 2, s, s * 0.6); g.fillStyle = r() < 0.5 ? '#8a5034' : '#5a3020'; poly(g, noisy(r, 6, s, 0.5).map(([a, b]) => [a + px, b * 0.7 + py])); g.fill(); } },
    (g, x, y, r) => { let a = r() * TAU, px = x, py = y; g.strokeStyle = 'rgba(14,6,2,0.8)'; g.lineWidth = 3; g.beginPath(); g.moveTo(px, py); for (let k = 0; k < 6; k++) { a += (r() - 0.5); px += Math.cos(a) * 12; py += Math.sin(a) * 12; g.lineTo(px, py); } g.stroke(); },
  ];
  GROUND_DETAIL.crystal = [
    (g, x, y, r) => { const C = r() < 0.5 ? ICE_C : VOID_C; for (let i = 0; i < 3; i++) facetShard(g, x + (r() - 0.5) * 18, y + (r() - 0.5) * 8, 3 + r() * 3, 7 + r() * 9, (r() - 0.5) * 4, C, true); },
    (g, x, y, r) => { const R = 20 + r() * 30; g.fillStyle = rg(g, x, y, 0, R, [[0, 'rgba(140,220,255,0.25)'], [1, 'rgba(0,0,0,0)']]); g.fillRect(x - R, y - R, R * 2, R * 2); },
  ];
  GROUND_DETAIL.flooded = [
    (g, x, y, r) => { g.strokeStyle = '#5a7a3a'; g.lineWidth = 1.4; for (let k = 0; k < 8; k++) { const a = -Math.PI / 2 + (r() - 0.5) * 1.6, l = 8 + r() * 12; g.beginPath(); g.moveTo(x + (r() - 0.5) * 8, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); } },
    (g, x, y, r) => { const R = 10 + r() * 18; g.fillStyle = 'rgba(50,100,110,0.5)'; ell(g, x, y, R, R * 0.6); g.fill(); g.strokeStyle = 'rgba(220,250,250,0.35)'; g.lineWidth = 1; ell(g, x, y, R * 0.6, R * 0.3); g.stroke(); },
  ];
  GROUND_DETAIL.industrial = [
    (g, x, y, r) => { sh(g, x, y, 14, 8); g.fillStyle = '#3a3632'; g.beginPath(); g.arc(x, y, 12, 0, TAU); g.fill(); g.strokeStyle = '#6a625a'; g.lineWidth = 2; g.stroke(); g.strokeStyle = 'rgba(0,0,0,0.6)'; for (let k = -1; k <= 1; k++) { g.beginPath(); g.moveTo(x - 9, y + k * 5); g.lineTo(x + 9, y + k * 5); g.stroke(); } },
    (g, x, y, r) => { const a = r() * TAU, l = 40 + r() * 40; g.strokeStyle = 'rgba(0,0,0,0.4)'; g.lineWidth = 9; g.beginPath(); g.moveTo(x - Math.cos(a) * l + 2, y - Math.sin(a) * l + 3); g.lineTo(x + Math.cos(a) * l + 2, y + Math.sin(a) * l + 3); g.stroke(); g.strokeStyle = '#6a5a4a'; g.lineWidth = 7; g.beginPath(); g.moveTo(x - Math.cos(a) * l, y - Math.sin(a) * l); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); g.strokeStyle = 'rgba(200,110,40,0.5)'; g.lineWidth = 2; g.stroke(); }, // 파이프
    (g, x, y, r) => { const R = 16 + r() * 24; g.fillStyle = 'rgba(4,4,4,0.5)'; poly(g, smoothPts(noisy(r, 10, R, 0.5)).map(([a, b]) => [a + x, b * 0.6 + y])); g.fill(); g.strokeStyle = 'rgba(120,80,200,0.25)'; g.lineWidth = 1.5; ell(g, x - 3, y - 2, R * 0.5, R * 0.18); g.stroke(); }, // 기름 웅덩이
  ];
  GROUND_DETAIL.ancient = [
    (g, x, y, r) => { sh(g, x, y + 2, 16, 8); g.fillStyle = '#5a5a6e'; g.fillRect(x - 14, y - 6, 28, 12); g.strokeStyle = '#22222e'; g.lineWidth = 2; g.strokeRect(x - 14, y - 6, 28, 12); g.strokeStyle = 'rgba(110,230,220,0.4)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x - 9, y); g.lineTo(x - 3, y - 3); g.lineTo(x + 3, y + 3); g.lineTo(x + 9, y); g.stroke(); }, // 쓰러진 석판
    (g, x, y, r) => { g.fillStyle = 'rgba(70,110,60,0.4)'; poly(g, smoothPts(noisy(r, 10, 12 + r() * 16, 0.6)).map(([a, b]) => [a + x, b * 0.7 + y])); g.fill(); },
  ];
  // 장식 (충돌 없음) — 지형마다 4개
  const D = SPR.decorB;
  const dk = (fn, w = 70, h = 60) => mk(w, h, (g) => { g.translate(w / 2, h / 2); fn(g); });
  D.desert = [
    dk(g => { const rng = mulberry32(3001); sh(g, 3, 6, 26, 10); g.fillStyle = lg(g, -20, -10, 20, 10, [[0, '#d0b078'], [1, '#8a6a3a']]); poly(g, noisy(rng, 12, 22, 0.3).map(([a, b]) => [a, b * 0.5])); g.fill(); }),
    dk(g => { sh(g, 2, 8, 14, 6); g.strokeStyle = '#2e3a1e'; g.lineWidth = 3; for (let k = 0; k < 5; k++) { const a = -Math.PI / 2 + (k - 2) * 0.45; g.beginPath(); g.moveTo(0, 6); g.lineTo(Math.cos(a) * 18, 6 + Math.sin(a) * 18); g.stroke(); } }),
    dk(g => { sh(g, 2, 6, 20, 8); g.strokeStyle = '#ece2c8'; g.lineWidth = 3; g.beginPath(); g.arc(0, 4, 14, Math.PI, TAU); g.stroke(); for (let k = 0; k < 5; k++) { g.beginPath(); g.moveTo(-12 + k * 6, 4); g.lineTo(-12 + k * 6, -6 + Math.abs(k - 2) * 3); g.stroke(); } }),
    dk(g => { sh(g, 3, 5, 22, 8); g.fillStyle = '#6a5a4a'; g.fillRect(-18, -6, 36, 10); g.fillStyle = '#4a3a2a'; g.fillRect(-18, -6, 36, 3); g.fillStyle = 'rgba(210,180,120,0.8)'; poly(g, [[-20, 4], [-6, -2], [10, 4]]); g.fill(); }),
  ];
  D.canyon = [0, 1, 2, 3].map(i => rockSprite(3100 + i, ['#9a6044', '#6a3a24', '#3a1c10', '#1a0c06'], 50 + i * 6));
  D.crystal = [
    shardCluster(3201, ICE_C, 50, 56, 3, 44), shardCluster(3202, VOID_C, 46, 52, 3, 42),
    dk(g => { const R = 16; g.fillStyle = rg(g, 0, 0, 0, R, [[0, 'rgba(150,230,255,0.5)'], [1, 'rgba(0,0,0,0)']]); g.fillRect(-R, -R, R * 2, R * 2); }),
    shardCluster(3203, ICE_C, 40, 44, 2, 36),
  ];
  D.flooded = [
    dk(g => { sh(g, 2, 6, 16, 6); g.strokeStyle = '#6a8a3a'; g.lineWidth = 2; for (let k = 0; k < 9; k++) { const a = -Math.PI / 2 + (k - 4) * 0.2; g.beginPath(); g.moveTo(0, 8); g.quadraticCurveTo(Math.cos(a) * 10, 8 + Math.sin(a) * 10, Math.cos(a) * 22, 8 + Math.sin(a) * 22); g.stroke(); } g.fillStyle = '#6a4a2a'; for (let k = 0; k < 3; k++) { ell(g, -6 + k * 6, -10 - k * 2, 2, 5); g.fill(); } }),
    dk(g => { g.fillStyle = 'rgba(40,80,90,0.6)'; ell(g, 0, 0, 22, 10); g.fill(); g.strokeStyle = 'rgba(220,250,250,0.4)'; g.lineWidth = 1.2; ell(g, 0, 0, 14, 5); g.stroke(); }),
    dk(g => { sh(g, 3, 6, 20, 7); g.fillStyle = '#3a2a1a'; g.save(); g.rotate(0.3); g.fillRect(-22, -4, 44, 8); g.restore(); g.fillStyle = 'rgba(60,110,120,0.5)'; ell(g, 0, 5, 24, 5); g.fill(); }),
    treeSprite(3301, true),
  ];
  D.industrial = [
    dk(g => { sh(g, 3, 6, 14, 7); g.fillStyle = lg(g, -10, -14, 10, 10, [[0, '#8a5a2a'], [1, '#4a2a12']]); g.fillRect(-10, -14, 20, 24); g.strokeStyle = '#2a1a0a'; g.lineWidth = 1.5; g.strokeRect(-10, -14, 20, 24); g.beginPath(); g.moveTo(-10, -6); g.lineTo(10, -6); g.moveTo(-10, 2); g.lineTo(10, 2); g.stroke(); }), // 드럼통
    dk(g => { sh(g, 4, 6, 26, 10); g.fillStyle = '#4a4e52'; g.fillRect(-24, -10, 48, 18); g.fillStyle = '#5e6266'; for (let k = 0; k < 6; k++) g.fillRect(-22 + k * 8, -9, 5, 16); g.strokeStyle = '#1a1c1e'; g.lineWidth = 2; g.strokeRect(-24, -10, 48, 18); }), // 팔레트
    dk(g => { sh(g, 2, 5, 12, 5); g.strokeStyle = '#d0a030'; g.lineWidth = 3; g.beginPath(); g.moveTo(-10, 6); g.lineTo(0, -12); g.lineTo(10, 6); g.closePath(); g.stroke(); g.fillStyle = '#1a1a1a'; g.fillRect(-1, -4, 2, 6); }), // 경고판
    rockSprite(3401, ['#7a7672', '#4e4a46', '#26221e', '#111', null], 46),
  ];
  D.ancient = [
    dk(g => { sh(g, 3, 6, 18, 8); g.fillStyle = lg(g, -10, -24, 10, 8, [[0, '#8a8aa0'], [1, '#3a3a4e']]); g.fillRect(-9, -24, 18, 30); g.strokeStyle = '#1a1a26'; g.lineWidth = 2; g.strokeRect(-9, -24, 18, 30); g.strokeStyle = 'rgba(110,230,220,0.6)'; g.lineWidth = 1.2; g.beginPath(); g.arc(0, -12, 5, 0, TAU); g.stroke(); }, 50, 70), // 비석
    dk(g => { sh(g, 3, 5, 22, 8); g.fillStyle = '#5a5a6e'; poly(g, [[-20, 4], [-14, -8], [10, -10], [20, 2], [6, 8]]); g.fill(); g.strokeStyle = '#22222e'; g.lineWidth = 2; g.stroke(); }),
    dk(g => { g.strokeStyle = 'rgba(110,230,220,0.35)'; g.lineWidth = 2; g.beginPath(); g.arc(0, 0, 18, 0, TAU); g.stroke(); g.beginPath(); g.arc(0, 0, 10, 0, TAU); g.stroke(); }),
    rockSprite(3501, ['#7a7a8e', '#4a4a5e', '#24243a', '#101018', null], 46),
  ];
}

// ---------- 장애물 · 랜드마크 · 위험 지대 그림 ----------
function buildTerrainObstacles() {
  const O = SPR.ob;
  O.mesa = [0, 1, 2].map(i => rockSprite(3600 + i, ['#d8a868', '#a06a38', '#5a3618', '#2a1808', null], 150));
  O.cliff = [0, 1, 2, 3].map(i => rockSprite(3610 + i, ['#a86a48', '#6e3c24', '#3a1c0e', '#180a04', null], 200));
  O.crystalB = [0, 1, 2].map(i => shardCluster(3620 + i, i === 1 ? VOID_C : ICE_C, 100, 116, 5 + i, 80));
  O.reed = [0, 1].map(i => mk(80, 80, (g) => { const rng = mulberry32(3630 + i); g.translate(40, 44); g.fillStyle = 'rgba(0,0,0,0.3)'; ell(g, 4, 6, 26, 14); g.fill(); g.fillStyle = 'rgba(40,80,90,0.55)'; ell(g, 0, 4, 28, 12); g.fill(); for (let k = 0; k < 26; k++) { const x = (rng() - 0.5) * 40, h = 18 + rng() * 22, a = (rng() - 0.5) * 0.5; g.strokeStyle = rng() < 0.5 ? '#6a8a3a' : '#8a9a4a'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, 6); g.quadraticCurveTo(x + a * 10, 6 - h / 2, x + a * 22, 6 - h); g.stroke(); if (rng() < 0.3) { g.fillStyle = '#5a3a1a'; ell(g, x + a * 22, 6 - h, 2.2, 6, a); g.fill(); } } }));
  O.tank = [0, 1].map(i => mk(150, 150, (g) => { const rng = mulberry32(3640 + i); g.translate(75, 75); g.fillStyle = 'rgba(0,0,0,0.45)'; g.beginPath(); g.arc(8, 10, 62, 0, TAU); g.fill();
    g.fillStyle = lg(g, -60, -60, 60, 60, [[0, i ? '#9a9890' : '#8a7a5a'], [0.6, i ? '#5e5c56' : '#5a4a34'], [1, '#2a2620']]); g.beginPath(); g.arc(0, 0, 60, 0, TAU); g.fill(); g.strokeStyle = '#1a1814'; g.lineWidth = 3; g.stroke();
    g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 2; for (const r of [44, 28]) { g.beginPath(); g.arc(0, 0, r, 0, TAU); g.stroke(); }
    for (let k = 0; k < 10; k++) { const a = k / 10 * TAU; g.fillStyle = '#3a3630'; g.beginPath(); g.arc(Math.cos(a) * 52, Math.sin(a) * 52, 2.5, 0, TAU); g.fill(); }
    g.fillStyle = '#2a2622'; g.fillRect(-8, -8, 16, 16); g.fillStyle = 'rgba(200,110,40,0.5)'; for (let k = 0; k < 6; k++) { g.beginPath(); g.ellipse((rng() - 0.5) * 80, (rng() - 0.5) * 80, 6 + rng() * 10, 3 + rng() * 4, rng() * 3, 0, TAU); g.fill(); }
    g.strokeStyle = '#4a4640'; g.lineWidth = 7; g.beginPath(); g.moveTo(40, 40); g.lineTo(70, 66); g.stroke(); g.strokeStyle = '#6a665e'; g.lineWidth = 3; g.stroke(); }));
  O.pillar = [0, 1, 2].map(i => mk(90, 120, (g) => { const rng = mulberry32(3650 + i), broken = i === 2; g.translate(45, 88);
    g.fillStyle = 'rgba(0,0,0,0.4)'; ell(g, 6, 4, 30, 12); g.fill();
    g.fillStyle = '#4a4a5e'; g.fillRect(-26, -6, 52, 12); g.strokeStyle = '#1a1a26'; g.lineWidth = 2; g.strokeRect(-26, -6, 52, 12);
    const H = broken ? 34 : 64; g.fillStyle = lg(g, -16, 0, 16, 0, [[0, '#9a9ab4'], [0.5, '#6a6a84'], [1, '#34344a']]); g.fillRect(-16, -6 - H, 32, H); g.strokeRect(-16, -6 - H, 32, H);
    g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = 1.5; for (let x = -10; x <= 10; x += 7) { g.beginPath(); g.moveTo(x, -6); g.lineTo(x, -6 - H); g.stroke(); }
    if (broken) { g.fillStyle = '#6a6a84'; poly(g, [[-16, -40], [-6, -48], [4, -42], [16, -50], [16, -40]]); g.fill(); }
    else { g.fillStyle = '#5a5a72'; g.fillRect(-22, -6 - H - 10, 44, 10); g.strokeStyle = '#1a1a26'; g.strokeRect(-22, -6 - H - 10, 44, 10); }
    g.strokeStyle = 'rgba(110,230,220,0.7)'; g.lineWidth = 1.5; g.beginPath(); g.arc(0, -6 - H * 0.55, 6, 0, TAU); g.moveTo(0, -6 - H * 0.55 - 10); g.lineTo(0, -6 - H * 0.55 + 10); g.stroke();
    g.fillStyle = 'rgba(70,110,60,0.6)'; for (let k = 0; k < 4; k++) { ell(g, (rng() - 0.5) * 28, -6 - rng() * H, 4 + rng() * 4, 2.5); g.fill(); } }));
  // 랜드마크
  const L = SPR.lm;
  // 관측소: 눈 덮인 돔 · 열린 관측 틈 · 기운 망원경 (2026-12-24d5 — 전에는 그림 없이 막기만 했다)
  L.observatory = mk(240, 230, (g) => { const rng = mulberry32(3650); g.translate(120, 115);
    g.fillStyle = 'rgba(40,60,85,0.35)'; ell(g, 12, 66, 108, 22); g.fill();
    g.fillStyle = lg(g, -90, 0, 90, 0, [[0, '#a4b0ba'], [0.55, '#76838e'], [1, '#3a454f']]); g.fillRect(-90, 2, 180, 68); g.strokeStyle = '#1c242c'; g.lineWidth = 3; g.strokeRect(-90, 2, 180, 68);
    g.strokeStyle = 'rgba(20,28,36,0.35)'; g.lineWidth = 1.5; for (let x = -72; x < 90; x += 18) { g.beginPath(); g.moveTo(x, 4); g.lineTo(x, 68); g.stroke(); }
    for (const x of [-62, -36, 40, 66]) { g.fillStyle = '#10202c'; g.fillRect(x - 7, 22, 14, 20); g.strokeStyle = '#26323c'; g.lineWidth = 2; g.strokeRect(x - 7, 22, 14, 20); }
    g.fillStyle = 'rgba(127,224,255,0.5)'; g.fillRect(35, 25, 4, 14);
    g.fillStyle = '#232c34'; g.fillRect(-14, 32, 28, 38); g.strokeStyle = '#8a98a4'; g.strokeRect(-14, 32, 28, 38); g.beginPath(); g.moveTo(0, 32); g.lineTo(0, 70); g.stroke();
    g.fillStyle = lg(g, -78, -80, 78, 0, [[0, '#eef5fa'], [0.45, '#a9bccb'], [1, '#4c5c6a']]); g.beginPath(); g.arc(0, 4, 78, Math.PI, 0); g.closePath(); g.fill(); g.strokeStyle = '#1c242c'; g.lineWidth = 3; g.stroke();
    g.strokeStyle = 'rgba(30,42,54,0.35)'; g.lineWidth = 1.5; for (const k of [0.3, 0.62, 0.86]) { g.beginPath(); g.ellipse(0, 4, 78 * k, 78, 0, Math.PI, 0); g.stroke(); }
    g.fillStyle = '#0c141c'; poly(g, [[8, 0], [30, 0], [40, -66], [24, -73]]); g.fill(); g.strokeStyle = '#1c242c'; g.lineWidth = 2; g.stroke();
    g.save(); g.translate(24, -34); g.rotate(0.5); g.fillStyle = lg(g, -9, 0, 9, 0, [[0, '#c2ccd4'], [1, '#4a5660']]); g.fillRect(-9, -62, 18, 66); g.strokeRect(-9, -62, 18, 66); g.fillStyle = '#7fe0ff'; ell(g, 0, -62, 8, 3); g.fill(); g.restore();
    g.fillStyle = '#ffffff'; poly(g, smoothPts([[-70, -26], [-52, -56], [-22, -72], [4, -74], [-2, -58], [-22, -52], [-34, -34], [-54, -30]])); g.fill();
    for (let k = 0; k < 11; k++) { ell(g, -88 + k * 17.5, 3 + rng() * 3, 11, 4 + rng() * 2); g.fill(); }
    for (let k = 0; k < 8; k++) { ell(g, -92 + k * 27, 71 + rng() * 3, 15, 5); g.fill(); } });
  L.arch = mk(260, 200, (g) => { const rng = mulberry32(3700); g.translate(130, 150);
    g.fillStyle = 'rgba(0,0,0,0.35)'; ell(g, 14, 10, 120, 30); g.fill();
    const col = (x) => { g.fillStyle = lg(g, x - 26, 0, x + 26, 0, [[0, '#e0b070'], [0.6, '#a86c38'], [1, '#5a3418']]); poly(g, noisy(rng, 10, 1, 0.2).map(([a, b], k) => [x + a * 28, -k * 0 + b * 6]).concat([[x + 26, -120], [x - 24, -124]])); g.fill(); };
    g.fillStyle = lg(g, -110, 0, -60, 0, [[0, '#e0b070'], [1, '#6a4220']]); poly(g, [[-110, 0], [-60, 0], [-56, -110], [-104, -120]]); g.fill();
    g.fillStyle = lg(g, 60, 0, 110, 0, [[0, '#c89058'], [1, '#5a3418']]); poly(g, [[60, 0], [112, 0], [104, -116], [58, -108]]); g.fill();
    g.fillStyle = lg(g, 0, -150, 0, -96, [[0, '#f0c488'], [1, '#8a5428']]); g.beginPath(); g.moveTo(-108, -110); g.quadraticCurveTo(0, -170, 108, -112); g.lineTo(104, -92); g.quadraticCurveTo(0, -128, -104, -92); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(60,30,10,0.45)'; g.lineWidth = 2; for (let k = 0; k < 8; k++) { const y = -10 - k * 14; g.beginPath(); g.moveTo(-108, y); g.lineTo(-58, y - 2); g.moveTo(60, y); g.lineTo(110, y + 2); g.stroke(); }
    g.strokeStyle = '#3a200c'; g.lineWidth = 3; g.beginPath(); g.moveTo(-110, 0); g.lineTo(-104, -120); g.moveTo(112, 0); g.lineTo(104, -116); g.stroke(); });
  L.geode = mk(240, 220, (g) => { g.translate(120, 170); g.fillStyle = 'rgba(0,0,0,0.4)'; ell(g, 10, 8, 100, 30); g.fill();
    g.fillStyle = lg(g, -90, -80, 90, 0, [[0, '#6a6a7a'], [1, '#2a2a36']]); g.beginPath(); g.ellipse(0, -40, 96, 64, 0, 0, TAU); g.fill(); g.strokeStyle = '#14141c'; g.lineWidth = 3; g.stroke();
    g.fillStyle = 'rgba(30,10,50,0.9)'; g.beginPath(); g.ellipse(0, -44, 70, 44, 0, 0, TAU); g.fill();
    for (let k = 0; k < 9; k++) facetShard(g, -50 + k * 12, -14 - (k % 3) * 6, 7, 30 + (k % 4) * 12, (k - 4) * 2, k % 2 ? VOID_C : ICE_C);
    g.globalCompositeOperation = 'lighter'; g.fillStyle = rg(g, 0, -50, 0, 80, [[0, 'rgba(150,200,255,0.4)'], [1, 'rgba(0,0,0,0)']]); g.fillRect(-90, -130, 180, 120); g.globalCompositeOperation = 'source-over'; });
  L.dam = mk(300, 170, (g) => { g.translate(150, 120); g.fillStyle = 'rgba(0,0,0,0.4)'; g.fillRect(-140, 6, 290, 22);
    g.fillStyle = lg(g, 0, -90, 0, 10, [[0, '#9a968e'], [1, '#4a4842']]); poly(g, [[-140, 10], [-136, -80], [-30, -84], [-10, -40], [10, -86], [136, -80], [140, 10]]); g.fill(); g.strokeStyle = '#1e1c18'; g.lineWidth = 3; g.stroke();
    g.strokeStyle = 'rgba(0,0,0,0.3)'; g.lineWidth = 2; for (let x = -120; x <= 120; x += 30) { g.beginPath(); g.moveTo(x, -78); g.lineTo(x, 8); g.stroke(); }
    g.fillStyle = 'rgba(70,130,150,0.85)'; poly(g, [[-30, -40], [-10, -40], [10, -60], [18, 10], [-36, 10]]); g.fill(); g.strokeStyle = 'rgba(230,250,255,0.7)'; g.lineWidth = 1.5; for (let k = 0; k < 4; k++) { g.beginPath(); g.moveTo(-24 + k * 10, -36); g.lineTo(-30 + k * 12, 8); g.stroke(); }
    g.fillStyle = 'rgba(60,110,120,0.6)'; ell(g, -10, 18, 70, 12); g.fill(); });
  L.stacks = mk(200, 280, (g) => { g.translate(100, 240); g.fillStyle = 'rgba(0,0,0,0.4)'; ell(g, 10, 6, 80, 22); g.fill();
    g.fillStyle = '#4a4440'; g.fillRect(-80, -50, 160, 56); g.strokeStyle = '#1a1614'; g.lineWidth = 3; g.strokeRect(-80, -50, 160, 56);
    for (const [x, h] of [[-46, 190], [0, 220], [46, 170]]) { g.fillStyle = lg(g, x - 14, 0, x + 14, 0, [[0, '#8a7a6a'], [0.5, '#6a5a4c'], [1, '#2e2620']]); poly(g, [[x - 16, -50], [x - 11, -50 - h], [x + 11, -50 - h], [x + 16, -50]]); g.fill(); g.stroke(); g.fillStyle = '#c8402a'; for (let y = -50 - h + 14; y < -60; y += 40) g.fillRect(x - 12, y, 24, 8); g.fillStyle = '#1a1614'; ell(g, x, -50 - h, 11, 4); g.fill(); }
    g.fillStyle = 'rgba(90,86,80,0.5)'; for (let k = 0; k < 6; k++) { g.beginPath(); g.arc(-10 + k * 14, -290 + k * 4 + 20, 14 + k * 3, 0, TAU); g.fill(); } });
  L.gate = mk(240, 240, (g) => { g.translate(120, 190); g.fillStyle = 'rgba(0,0,0,0.4)'; ell(g, 10, 8, 100, 26); g.fill();
    g.fillStyle = '#3a3a4e'; g.fillRect(-100, -10, 200, 20); g.strokeStyle = '#14141e'; g.lineWidth = 3; g.strokeRect(-100, -10, 200, 20);
    g.lineWidth = 26; g.strokeStyle = '#5a5a74'; g.beginPath(); g.arc(0, -80, 74, 0, TAU); g.stroke(); g.lineWidth = 3; g.strokeStyle = '#14141e'; g.beginPath(); g.arc(0, -80, 87, 0, TAU); g.stroke(); g.beginPath(); g.arc(0, -80, 61, 0, TAU); g.stroke();
    g.strokeStyle = 'rgba(110,230,220,0.9)'; g.lineWidth = 2; for (let k = 0; k < 12; k++) { const a = k / 12 * TAU; g.beginPath(); g.moveTo(Math.cos(a) * 66, -80 + Math.sin(a) * 66); g.lineTo(Math.cos(a) * 82, -80 + Math.sin(a) * 82); g.stroke(); }
    g.globalCompositeOperation = 'lighter'; g.fillStyle = rg(g, 0, -80, 0, 60, [[0, 'rgba(110,230,220,0.45)'], [1, 'rgba(0,0,0,0)']]); g.beginPath(); g.arc(0, -80, 60, 0, TAU); g.fill(); g.globalCompositeOperation = 'source-over'; });
}
// 새 위험 지대 그림 (art2 hazSprite 에서 호출)
function terrHazSprite(k, seed, r) {
  return mk1(r * 2 + 30, r * 2 + 30, (g) => {
    const rng = mulberry32(seed); g.translate(r + 15, r + 15);
    const sh = smoothPts(noisy(rng, 22, r, 0.3));
    if (k === 'sand') {
      g.fillStyle = 'rgba(120,90,50,0.3)'; poly(g, sh.map(([x, y]) => [x * 1.08 + 3, y * 1.08 + 4])); g.fill();
      g.fillStyle = rg(g, -r * 0.2, -r * 0.2, 2, r, [[0, 'rgba(240,214,160,0.95)'], [1, 'rgba(190,150,90,0.85)']]); poly(g, sh); g.fill();
      g.save(); poly(g, sh); g.clip(); for (let i = 0; i < 16; i++) { const y = -r + i * r / 8; g.strokeStyle = 'rgba(130,96,50,0.45)'; g.lineWidth = 2; g.beginPath(); g.moveTo(-r, y); for (let x = -r; x <= r; x += 12) g.lineTo(x, y + Math.sin(x / 14 + i) * 4); g.stroke(); } g.restore();
    } else if (k === 'water') {
      g.fillStyle = 'rgba(30,50,40,0.6)'; poly(g, sh.map(([x, y]) => [x * 1.1, y * 1.1])); g.fill();
      g.fillStyle = rg(g, 0, 0, 2, r, [[0, 'rgba(14,40,56,0.97)'], [0.6, 'rgba(28,70,86,0.95)'], [1, 'rgba(60,110,120,0.85)']]); poly(g, sh); g.fill();
      g.strokeStyle = 'rgba(200,240,250,0.35)'; g.lineWidth = 1.4; for (let i = 0; i < 9; i++) { const x = (rng() - 0.5) * r, y = (rng() - 0.5) * r * 0.8; g.beginPath(); g.ellipse(x, y, 8 + rng() * 16, 2 + rng() * 2, 0, 0, TAU); g.stroke(); }
      g.strokeStyle = 'rgba(160,200,190,0.5)'; g.lineWidth = 2.5; poly(g, sh); g.stroke();
    } else if (k === 'acid') {
      g.fillStyle = 'rgba(20,20,10,0.7)'; poly(g, sh.map(([x, y]) => [x * 1.12, y * 1.12])); g.fill();
      g.fillStyle = rg(g, 0, 0, 2, r, [[0, 'rgba(220,250,60,0.95)'], [0.6, 'rgba(140,190,30,0.9)'], [1, 'rgba(70,90,20,0.8)']]); poly(g, sh); g.fill();
      for (let i = 0; i < 12; i++) { g.strokeStyle = 'rgba(250,255,180,0.6)'; g.lineWidth = 1; g.beginPath(); g.arc((rng() - 0.5) * r * 1.2, (rng() - 0.5) * r * 1.2, 2 + rng() * 5, 0, TAU); g.stroke(); }
    } else if (k === 'shard') {
      g.fillStyle = 'rgba(30,20,60,0.5)'; poly(g, sh); g.fill();
      for (let i = 0; i < Math.round(r / 5); i++) { const a = rng() * TAU, d = rng() * r * 0.85; facetShard(g, Math.cos(a) * d, Math.sin(a) * d * 0.8 + 6, 3 + rng() * 4, 8 + rng() * 14, (rng() - 0.5) * 6, rng() < 0.5 ? ICE_C : VOID_C, true); }
    } else if (k === 'field') {
      g.strokeStyle = 'rgba(110,230,220,0.6)'; g.lineWidth = 3; g.beginPath(); g.arc(0, 0, r * 0.95, 0, TAU); g.stroke();
      g.lineWidth = 1.5; g.beginPath(); g.arc(0, 0, r * 0.7, 0, TAU); g.stroke();
      g.fillStyle = 'rgba(110,230,220,0.08)'; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill();
      for (let k2 = 0; k2 < 8; k2++) { const a = k2 / 8 * TAU; g.fillStyle = '#4a4a5e'; g.fillRect(Math.cos(a) * r * 0.95 - 6, Math.sin(a) * r * 0.95 - 6, 12, 12); g.fillStyle = 'rgba(110,230,220,0.8)'; g.fillRect(Math.cos(a) * r * 0.95 - 2, Math.sin(a) * r * 0.95 - 2, 4, 4); }
    }
  });
}
function buildTerrainArt() { buildTerrainGround(); buildTerrainObstacles(); }
// 장애물 그리기 (main.js 입체 장애물 반복에서 기본 종류가 아니면 호출)
function drawTerrObs(c, o) {
  const sd = o.seed || 0, S2 = SPR.ob[o.kind]; if (!S2) return;
  if (o.kind === 'mesa') spr(c, S2[sd % 3], o.x, o.y, (sd % 628) / 100, o.r / 62);
  else if (o.kind === 'cliff') spr(c, S2[sd % 4], o.x, o.y, (sd % 628) / 100, o.r / 84);
  else if (o.kind === 'crystalB') spr(c, S2[sd % 3], o.x, o.y - o.r * 0.4, 0, o.r / 34);
  else if (o.kind === 'reed') spr(c, S2[sd % 2], o.x, o.y - 4, 0, o.r / 30);
  else if (o.kind === 'tank') spr(c, S2[sd % 2], o.x, o.y, 0, o.r / 60);
  else if (o.kind === 'pillar') spr(c, S2[sd % 3], o.x, o.y - o.r * 0.9, 0, o.r / 30);
}

// ---------- 생성: 새 지형 영토 (world.js biomeSector 에서 호출) ----------
function genTerrSector(m, i, rng, place, hz, circ) {
  const T = TERRAINS[secTerrKey(i)], o = sectorOrigin(i), far = m.ring >= 3 ? 1 : 0;
  if (secTerrKey(i) === 'canyon') {
    // 협곡: 영토를 가로지르는 절벽 두 줄 (가운데 고개)
    for (let L = 0; L < 2; L++) {
      const horiz = rng() < 0.5, base = 520 + L * 900 + (rng() - 0.5) * 200, gap = 400 + rng() * 1200;
      for (let t = 120; t <= SECT - 120; t += 88) {
        if (Math.abs(t - gap) < 190) continue;
        const across = Math.sin(t / 260 + L * 2) * 90 + (rng() - 0.5) * 40, r = 62 + rng() * 34;
        const x = horiz ? o.x + t : o.x + base + across, y = horiz ? o.y + base + across : o.y + t;
        place.at(x, y, r, 30, (x2, y2, r2) => circ(x2, y2, r2, 'cliff'));
      }
    }
  }
  if (secTerrKey(i) === 'flooded') {
    // 깊은 물: 중심은 통과 불가(보이지 않는 장애물) · 가장자리 얕은 물(둔화)
    place(4 + far, 140, 230, 60, (x, y, r) => { hz('water')(x, y, r); circ(x, y, r * 0.62, 'pond'); });
  }
  for (const [k, n, r0, r1] of T.haz) if (!(k === 'water' && secTerrKey(i) === 'flooded')) place(n + far, r0, r1, 50, hz(k));
  for (const [k, n, r0, r1] of T.obs) {
    if (k === 'bldg') continue;
    if (k === 'cliff') { place(Math.max(2, n - 6), r0, r1, 60, (x, y, r) => circ(x, y, r, 'cliff')); continue; }
    place(n, r0, r1, 60, (x, y, r) => circ(x, y, r, k));
  }
}

// ---------- 효과 ----------
// 시설 체력 보정 (structMaxHp 에서)
function terrHpMul(s) { const b = terrAt(s.x, s.y).build || {}; return STRUCTS[s.type].cat === 'wall' ? (b.whp || 1) * (b.shp && !b.whp ? 1 : 1) : (b.shp || 1); }
// 발전기 용량 보정 (computePower 에서)
function terrGenBonus(s) { return (terrAt(s.x, s.y).build || {}).gen || 0; }
// 플레이어 위험 지대 효과: { slow, dmg, poison, note }
const TERR_HAZ_FX = {
  sand: { slow: 0.8, note: '모래 언덕 — 이동 둔화' },
  water: { slow: 0.68, note: '물 — 이동 둔화' },
  acid: { slow: 0.9, dmg: 5, note: '화학 폐수! 산성 피해' },
  shard: { slow: 0.85, dmg: 3, note: '결정 가시밭 — 이동 둔화 · 베임 피해' },
  field: { slow: 1, note: '고대 방어장 — 군락 개체에게만 피해를 준다' },
};
// 적 위험 지대 피해 (초당)
const TERR_HAZ_ENEMY = { acid: 7, field: 14, shard: 3 };
// 지형별 몬스터 구성 (compWeights 에서 계열 가중치에 추가로 곱한다)
function terrEnemyMul(w, sec) { const T = terrOf(sec); for (const k in T.enemy) w[k] = (w[k] || 0.25) * T.enemy[k]; }
// 기지 특화 자원 (5초마다)
function terrBaseYield(sec) {
  const T = terrOf(sec), r = T.res || {}, o = S.sectors[sec].outpost; if (!o) return;
  o._ry = o._ry || {};
  for (const k in r) {
    if (k === 'scrap') { S.scrap += r[k] * G.ps.scrapMul; continue; }
    o._ry[k] = (o._ry[k] || 0) + r[k]; if (o._ry[k] >= 1) { const n = Math.floor(o._ry[k]); o._ry[k] -= n; S.res[k] = (S.res[k] || 0) + n; }
  }
}
function terrYieldTxt(sec) { const r = terrOf(sec).res || {}, nm = { scrap: '고철', alloy: '합금', crystal: '결정', bio: '생체 시료' }; return Object.keys(r).map(k => `${nm[k]} ${k === 'scrap' ? '+' + r[k] : '+' + (r[k] * 12).toFixed(1) + '/분'}`).join(' · ') || '없음'; }

// ---------- 지형 고유 탐험 지점 ----------
const TPOI = {
  vent:      { name: '분기공 광맥',      act: '광맥 채굴',    rew: { alloy: 4, scrap: 60 }, lore: '분기공 주변 암석에 금속 결정이 맺혀 있다. 열이 식기 전에 떼어 냈다.' },
  buried:    { name: '모래에 묻힌 화물칸', act: '모래 파내기', rew: { scrap: 140, alloy: 2 }, loot: 'mil', lore: '개척단 수송 열차의 화물칸이 모래에 반쯤 묻혀 있었다. 봉인 표식은 "긴급 보급".' },
  nest_cave: { name: '절벽 동굴',        act: '동굴 탐색',    rew: { scrap: 90, bio: 4 }, amb: ['swarm', 'swarm', 'spitter', 'burrower'], lore: '동굴 안쪽은 군락의 알집이었다. 무언가가 깨어났다.' },
  frozen:    { name: '얼어붙은 탈출정',  act: '얼음 깨기',    rew: { scrap: 80, crystal: 2 }, loot: 'lab', lore: '탈출정 안의 기록: "공명망이 꺼지자 기온이 떨어지기 시작했다."' },
  geode:     { name: '거대 정동',        act: '결정 채취',    rew: { crystal: 8 }, lore: '정동 안의 결정이 맥박처럼 빛난다. 공명망과 같은 주파수다.' },
  spore:     { name: '포자 낭',          act: '시료 채취',    rew: { bio: 8 }, lore: '포자 낭은 아직 살아 있다. 시료를 담는 동안 낭이 천천히 수축했다.' },
  sunken:    { name: '가라앉은 보급 상자', act: '인양',        rew: { scrap: 100, bio: 3 }, loot: 'bio', lore: '물에 잠긴 마을의 보급 상자. 안쪽은 의외로 말라 있었다.' },
  vault:     { name: '은행 금고',        act: '금고 해체',    rew: { scrap: 220 }, loot: 'mil', lore: '금고 안에는 돈 대신 무기와 탄약이 쌓여 있었다. 마지막 사용자의 선택이었다.' },
  control:   { name: '공장 제어실',      act: '제어 기록 복구', rew: { alloy: 6, scrap: 60 }, lore: '제어 기록: "생산 라인 3번, 정체불명의 주문 — 공명 증폭 코일 4000개."' },
  terminal:  { name: '고대 단말기',      act: '문양 해독',    rew: { crystal: 5, parts: 1 }, amb: ['disruptor', 'splitter'], lore: '문양은 인간의 것이 아니다. 하지만 LUMEN 은 그 일부를 읽어 냈다: "망은 우리가 먼저 엮었다."' },
};
function genTerrPOI(poi) {
  forSectors((m, i) => {
    const T = terrOf(i); if (!m.outer || !T.tpoi || !TPOI[T.tpoi]) return;
    const key = SKEY(i), rng = mulberry32((S.seed ^ Math.imul(key + 29, 0x2545f491)) >>> 0), o = sectorOrigin(i);
    if (rng() > 0.7) return; // 일부 영토만
    poi.push({ k: 'tpoi', id: 'tp' + key, kind: T.tpoi, sec: i, x: o.x + 330 + rng() * (SECT - 660), y: o.y + 330 + rng() * (SECT - 660), r: 70 });
  });
}
function tpoiInteracts(cand) {
  if (G.dg || G.ib || G.up) return;
  S.tpoi = S.tpoi || {};
  const P = S.player;
  for (const p of G.poi) {
    if (p.k !== 'tpoi' || S.tpoi[p.id] || Math.abs(p.x - P.x) > 200 || Math.abs(p.y - P.y) > 200) continue;
    const D = TPOI[p.kind];
    cand(p.x, p.y, 90, `[F] ${D.name} — ${D.act} (유지)`, () => startChannel(2, `${D.act} 중…`, () => tpoiDone(p)), true);
  }
}
function tpoiDone(p) {
  const D = TPOI[p.kind]; S.tpoi[p.id] = true;
  const nm = { scrap: '고철', alloy: '합금', crystal: '결정', bio: '생체 시료', parts: '고대 부품' }, got = [];
  for (const k in D.rew) { const v = D.rew[k]; if (k === 'scrap') S.scrap += Math.round(v * (PK('golddune') ? 1.08 : 1)); else if (k === 'parts') S.parts = (S.parts || 0) + v; else S.res[k] = (S.res[k] || 0) + v; got.push(`${nm[k]} ${v}`); }
  if (D.loot && typeof rollLoot === 'function') { const it = rollLoot(D.loot, { luck: 1 }); if (it) { spill([it], p.x, p.y + 30); got.push('물건 1점'); } }
  if (D.amb) { const th = Math.max(20, S.sectors[p.sec].threat); for (let k = 0; k < 6; k++) { const a = rand(0, TAU); spawnEnemy(pick(D.amb), p.x + Math.cos(a) * 320, p.y + Math.sin(a) * 320, th, k === 0); } notify('매복이다!', 'warn'); }
  jDoc(D.name + ' · ' + SECTORS[p.sec].name, D.lore, terrOf(p.sec).name);
  addFx('ring', p.x, p.y, 60, '#ffd36a'); SFX.play('level'); traceTake(p.x, p.y);
  logEvent(`${D.name}: ${got.join(', ')}`, 'good');
  saveGame(true);
}
const TPOI_SPR = {};
function tpoiSprite(kind) {
  if (TPOI_SPR[kind]) return TPOI_SPR[kind];
  return TPOI_SPR[kind] = mk(90, 80, (g) => {
    const rng = mulberry32(kind.length * 977 + kind.charCodeAt(0)); g.translate(45, 50);
    g.fillStyle = 'rgba(0,0,0,0.4)'; ell(g, 4, 6, 34, 12); g.fill();
    const box = (w, h, c1, c2) => { g.fillStyle = lg(g, 0, -h, 0, 0, [[0, c1], [1, c2]]); g.fillRect(-w / 2, -h, w, h); g.strokeStyle = '#14110e'; g.lineWidth = 2; g.strokeRect(-w / 2, -h, w, h); };
    switch (kind) {
      case 'vent': g.fillStyle = '#2a1e18'; ell(g, 0, 0, 30, 14); g.fill(); g.fillStyle = rg(g, 0, 0, 0, 22, [[0, '#ffd070'], [0.5, '#ff6a20'], [1, 'rgba(120,20,0,0)']]); ell(g, 0, 0, 22, 9); g.fill(); facetShard(g, -16, 2, 5, 16, -2, { ...VOID_C, lit0: '#ffe0a0', lit1: '#c88040', dark0: '#8a5020', dark1: '#3a1a08' }); break;
      case 'buried': g.fillStyle = '#c8a46a'; ell(g, 0, 2, 38, 14); g.fill(); g.save(); g.rotate(-0.15); box(54, 26, '#6a5a44', '#3a3024'); g.fillStyle = '#c8402a'; g.fillRect(-27, -26, 54, 5); g.restore(); g.fillStyle = '#d8b478'; poly(g, [[-40, 4], [-20, -10], [0, 0], [20, -6], [40, 6]]); g.fill(); break;
      case 'nest_cave': g.fillStyle = '#5a3020'; poly(g, [[-38, 6], [-30, -30], [0, -44], [30, -30], [38, 6]]); g.fill(); g.fillStyle = '#0a0604'; ell(g, 0, -4, 20, 22); g.fill(); g.fillStyle = 'rgba(160,220,80,0.5)'; for (let k = 0; k < 4; k++) { g.beginPath(); g.arc(-8 + k * 5, 2, 3, 0, TAU); g.fill(); } break;
      case 'frozen': g.save(); g.rotate(0.2); box(52, 22, '#8a9aa8', '#4a5a66'); g.restore(); g.fillStyle = 'rgba(220,240,255,0.7)'; poly(g, noisy(rng, 10, 30, 0.4).map(([a, b]) => [a, b * 0.5 - 8])); g.fill(); break;
      case 'geode': g.fillStyle = '#4a4a58'; ell(g, 0, -10, 30, 22); g.fill(); g.fillStyle = '#1a0a2a'; ell(g, 0, -10, 20, 14); g.fill(); for (let k = 0; k < 5; k++) facetShard(g, -12 + k * 6, -2, 3, 10 + k % 2 * 6, 0, k % 2 ? VOID_C : ICE_C, true); break;
      case 'spore': for (let k = 0; k < 3; k++) { g.fillStyle = rg(g, -12 + k * 12, -14, 2, 16, [[0, '#e0f0a0'], [0.6, '#8aaa40'], [1, '#3a4a18']]); g.beginPath(); g.arc(-12 + k * 12, -12 - (k % 2) * 6, 13, 0, TAU); g.fill(); } break;
      case 'sunken': g.fillStyle = 'rgba(40,80,90,0.8)'; ell(g, 0, 0, 38, 14); g.fill(); g.save(); g.rotate(0.3); box(40, 18, '#5a4a30', '#3a2a18'); g.restore(); g.strokeStyle = 'rgba(220,250,250,0.5)'; g.lineWidth = 1.5; ell(g, 0, 2, 30, 8); g.stroke(); break;
      case 'vault': box(48, 44, '#7a7a80', '#3a3a40'); g.fillStyle = '#2a2a2e'; g.beginPath(); g.arc(0, -22, 13, 0, TAU); g.fill(); g.strokeStyle = '#c8b060'; g.lineWidth = 2; g.beginPath(); g.arc(0, -22, 13, 0, TAU); g.stroke(); for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2; g.beginPath(); g.moveTo(0, -22); g.lineTo(Math.cos(a) * 11, -22 + Math.sin(a) * 11); g.stroke(); } break;
      case 'control': box(50, 30, '#5a5650', '#2e2a26'); g.fillStyle = '#0a1a10'; g.fillRect(-20, -26, 40, 14); g.fillStyle = 'rgba(120,255,140,0.7)'; for (let k = 0; k < 4; k++) g.fillRect(-16 + k * 9, -22, 5, 2); g.fillStyle = '#c8402a'; g.beginPath(); g.arc(14, -6, 3, 0, TAU); g.fill(); break;
      case 'terminal': box(30, 52, '#7a7a94', '#34344a'); g.strokeStyle = 'rgba(110,230,220,0.9)'; g.lineWidth = 1.6; g.beginPath(); g.arc(0, -32, 8, 0, TAU); g.moveTo(-8, -16); g.lineTo(8, -16); g.moveTo(0, -24); g.lineTo(0, -8); g.stroke(); break;
    }
  });
}
function drawTerrPOI(c, v) {
  if (G.dg || G.ib || G.up || !G.poi) return;
  S.tpoi = S.tpoi || {};
  for (const p of G.poi) {
    if (p.k !== 'tpoi' || S.tpoi[p.id] || p.x < v.x0 - 80 || p.x > v.x1 + 80 || p.y < v.y0 - 80 || p.y > v.y1 + 80) continue;
    spr(c, tpoiSprite(p.kind), p.x, p.y - 10);
    c.globalCompositeOperation = 'lighter'; glow(c, p.x, p.y - 14, 34, `rgba(255,211,106,${0.1 + Math.sin(G.t * 3 + p.x) * 0.06})`); c.globalCompositeOperation = 'source-over';
  }
}

// ---------- 지형 고유 세계 이벤트: 모래폭풍 · 수위 상승 · 고대 파수체 ----------
Object.assign(WEV, {
  sandstorm: { name: '모래폭풍', col: '#e0b870', life: 110, w: 1.4, only: ['desert', 'canyon'] },
  flood:     { name: '수위 상승', col: '#6ac0d0', life: 150, w: 1.4, only: ['flooded'] },
  relic:     { name: '고대 파수체 각성', col: '#6ee6dc', life: 300, w: 1.2, only: ['ancient'] },
});
const TERR_WEV_MSG = {
  sandstorm: (ev, where) => `${where}에 모래폭풍이 몰려온다. 폭풍 안에서는 시야가 좁아지고 이동이 둔해진다 — 지나간 자리에 묻혀 있던 물자가 드러난다.`,
  flood: (ev, where) => `${where} 수위 상승! 물이 차오르는 구역에 떠오른 보급 상자를 건져라.`,
  relic: (ev, where) => `${where}의 고대 구조물에서 거대한 반응 — 고대 파수체가 깨어났다. 쓰러뜨리면 고대 유물을 얻는다.`,
};
function terrWevMake(k) {
  const p = wevSpot(700, 1800); if (!p) return null;
  const ev = { k, x: p.x, y: p.y, sec: p.sec };
  if (k === 'sandstorm') { const a = rand(0, TAU); ev.vx = Math.cos(a) * 34; ev.vy = Math.sin(a) * 34; ev.R = 620; ev.spawnT = 6; ev.drops = 0; }
  if (k === 'flood') { ev.R = 520; ev.crate = true; ev.spawnT = 8; }
  if (k === 'relic') { ev.spawned = false; ev.eid = null; }
  return ev;
}
WEV_FN.sandstorm = (ev, dt, P) => {
  ev.x = clamp(ev.x + ev.vx * dt, 400, WORLD - 400); ev.y = clamp(ev.y + ev.vy * dt, 400, WORLD - 400);
  ev.spawnT -= dt;
  if (ev.spawnT <= 0 && wevNear(ev, ev.R + 600)) { ev.spawnT = 9; const th = Math.max(20, S.sectors[sectorAt(ev.x, ev.y)].threat); for (let k = 0; k < 3; k++) { const a = rand(0, TAU), d = rand(0, ev.R * 0.8); spawnEnemy(k ? 'burrower' : 'swarm', ev.x + Math.cos(a) * d, ev.y + Math.sin(a) * d, th, false); } }
  // 폭풍이 지나간 자리: 묻혀 있던 고철
  ev._dT = (ev._dT || 0) - dt; if (ev._dT <= 0 && ev.drops < 8) { ev._dT = 12; ev.drops++; const a = rand(0, TAU), d = rand(ev.R * 0.3, ev.R * 0.9), x = ev.x - ev.vx * 6 + Math.cos(a) * d, y = ev.y - ev.vy * 6 + Math.sin(a) * d; if (navAt(x, y) === 0) dropPickup('scrap', x, y, 25); }
};
WEV_FN.flood = (ev, dt, P) => {
  ev.spawnT -= dt;
  if (ev.spawnT <= 0 && wevNear(ev, ev.R + 500)) { ev.spawnT = 14; const th = Math.max(20, S.sectors[ev.sec].threat); for (let k = 0; k < 3; k++) { const a = rand(0, TAU); spawnEnemy(k ? 'bloater' : 'sapper', ev.x + Math.cos(a) * ev.R, ev.y + Math.sin(a) * ev.R, th, false); } }
};
WEV_FN.relic = (ev, dt, P) => {
  if (!ev.spawned) {
    if (!wevNear(ev, 1300)) return;
    const th = Math.max(35, S.sectors[ev.sec].threat), e = spawnEnemy('nestguard', ev.x, ev.y, th + 10, true);
    if (!e) return; e.maxhp *= 2.5; e.hp = e.maxhp; e.wname = '고대 파수체'; e.relicEv = ev.id; ev.spawned = true; ev._e = e;
    for (let k = 0; k < 4; k++) { const a = k / 4 * TAU; const m = spawnEnemy('disruptor', ev.x + Math.cos(a) * 160, ev.y + Math.sin(a) * 160, th, false); }
    return;
  }
  const e = ev._e || G.enemies.find(x => x.relicEv === ev.id);
  if (!e) { // 불러온 직후: 다시 깨운다
    if (wevNear(ev, 1300)) ev.spawned = false; return;
  }
  ev._e = e; ev.x = e.x; ev.y = e.y;
  if (e.dead) {
    const own = Object.keys(RELICS).filter(r => !S.relics.includes(r));
    let txt = '고대 파수체를 쓰러뜨렸다! ';
    if (own.length) { const r = pick(own); S.relics.push(r); refreshStats(); txt += `유물 「${RELICS[r].name}」 획득.`; } else { S.parts = (S.parts || 0) + 2; txt += '고대 부품 2 획득.'; }
    S.res.crystal = (S.res.crystal || 0) + 6;
    wevEnd(ev, true, txt);
  }
};
WEV_EXPIRE.sandstorm = (ev) => wevEnd(ev, true, '모래폭풍이 지나갔다.');
WEV_EXPIRE.flood = (ev) => wevEnd(ev, false, ev.crate ? '물이 빠지며 보급 상자가 떠내려갔다.' : null);
WEV_EXPIRE.relic = (ev) => { if (ev._e && !ev._e.dead) ev._e.dead = true; wevEnd(ev, false, '고대 파수체가 다시 잠들었다.'); };
function terrWevInteracts(cand) {
  for (const ev of S.wev.list) if (ev.k === 'flood' && ev.crate && !ev.dead) cand(ev.x, ev.y, 90, '[F] 떠오른 보급 상자 인양 (유지)', () => startChannel(1.6, '인양 중…', () => { ev.crate = false; S.res.bio = (S.res.bio || 0) + 5; S.scrap += 120; const it = rollLoot('bio', { luck: 1 }); if (it) spill([it], ev.x, ev.y + 30); wevEnd(ev, true, '보급 상자 인양: 고철 120, 생체 시료 5, 물건 1점'); }), true);
}
function drawTerrWev(c, ev) {
  if (ev.k === 'sandstorm') {
    const g = c.createRadialGradient(ev.x, ev.y, ev.R * 0.2, ev.x, ev.y, ev.R); g.addColorStop(0, 'rgba(210,170,100,0.38)'); g.addColorStop(0.75, 'rgba(200,160,90,0.25)'); g.addColorStop(1, 'rgba(200,160,90,0)');
    c.fillStyle = g; c.beginPath(); c.arc(ev.x, ev.y, ev.R, 0, TAU); c.fill();
    c.strokeStyle = 'rgba(240,210,150,0.35)'; c.lineWidth = 2; for (let k = 0; k < 14; k++) { const a = G.t * 0.8 + k * 0.45, r = ev.R * (0.3 + (k % 5) * 0.14); c.beginPath(); c.arc(ev.x, ev.y, r, a, a + 0.6); c.stroke(); }
  } else if (ev.k === 'flood') {
    const R = ev.R * (0.9 + Math.sin(G.t * 0.7) * 0.05);
    c.fillStyle = 'rgba(40,100,120,0.35)'; c.beginPath(); c.arc(ev.x, ev.y, R, 0, TAU); c.fill();
    c.strokeStyle = 'rgba(200,240,250,0.4)'; c.lineWidth = 2; c.beginPath(); c.arc(ev.x, ev.y, R, 0, TAU); c.stroke();
    if (ev.crate) { spr(c, tpoiSprite('sunken'), ev.x, ev.y - 10 + Math.sin(G.t * 2) * 3); }
  } else if (ev.k === 'relic' && !ev.spawned) {
    c.strokeStyle = `rgba(110,230,220,${0.4 + Math.sin(G.t * 3) * 0.2})`; c.lineWidth = 3; c.beginPath(); c.arc(ev.x, ev.y, 90, 0, TAU); c.stroke();
  }
}
// 플레이어 위치 효과 (모래폭풍 · 수위 상승): 이동 배율
function terrWevSlow(P) {
  let m = 1; if (!S.wev) return m;
  for (const ev of S.wev.list) { if (ev.dead) continue; if ((ev.k === 'sandstorm' || ev.k === 'flood') && d2(P.x, P.y, ev.x, ev.y) < ev.R * ev.R) m *= ev.k === 'sandstorm' ? 0.85 : 0.75; }
  return m;
}
