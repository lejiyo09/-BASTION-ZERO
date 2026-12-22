'use strict';
// ============================================================
// 지형 바닥 — 512px 청크 단위로 미리 구워 그린다.
//  · 생물군계 경계: 부드러운 노이즈로 휜 경계(4px 해상도 마스크) + 위층 지형의 그림자 턱
//  · 512px 무이음 텍스처 + 월드 좌표에 고정된 디테일(얼룩·잔해·이끼·눈더미…)로 반복감 제거
//  · 지형별 전용 장식 스프라이트
// ============================================================
const GCH = 512, GCN = Math.ceil(WORLD / GCH), GMS = 4, GMN = GCH / GMS + 1;
const GROUND_RANK = { abyss: 0, volcano: 1, city: 2, forest: 3, snow: 4 };
const GROUND_ORDER = ['abyss', 'volcano', 'city', 'forest', 'snow'];
const GROUND_BASE = { abyss: '#1a1024', volcano: '#2a211c', city: '#36363a', forest: '#232c1a', snow: '#b4c0ca' };

// ---------- 노이즈 ----------
function vnoise(x, y, s) {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), k = s * 1013;
  const a = hash2(ix + k, iy - k), b = hash2(ix + 1 + k, iy - k), c = hash2(ix + k, iy + 1 - k), d = hash2(ix + 1 + k, iy + 1 - k);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
// 시각용 생물군계: 영토 경계를 큰 굴곡(±230) + 잔물결(±28)로 휘게 한다
function groundBiome(x0, y0) {
  const x = x0 - CORE_OXX, y = y0 - CORE_OXY; // 중앙(이전 세계) 원점 기준 노이즈 — 이전 버전과 같은 경계
  const wx = x0 + (vnoise(x / 760, y / 760, 1) - 0.5) * 300 + (vnoise(x / 230, y / 230, 3) - 0.5) * 130 + (vnoise(x / 46, y / 46, 5) - 0.5) * 34;
  const wy = y0 + (vnoise(x / 760, y / 760, 2) - 0.5) * 300 + (vnoise(x / 230, y / 230, 4) - 0.5) * 130 + (vnoise(x / 46, y / 46, 6) - 0.5) * 34;
  const gk = secGk(sectorIdx(clamp(wx, 0, WORLD - 1), clamp(wy, 0, WORLD - 1)));
  return gk === 'sea' ? GROUND_SEA_UNDER : gk;
}

// ---------- 512 무이음 텍스처 ----------
function smoothPts(p) { const o = []; for (let k = 0; k < 2; k++) { o.length = 0; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; o.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]); } p = o.slice(); } return p; }
function wrapAt(T, x, y, r, fn) { for (const ox of [-T, 0, T]) for (const oy of [-T, 0, T]) { if (x + ox + r < 0 || x + ox - r > T || y + oy + r < 0 || y + oy - r > T) continue; fn(x + ox, y + oy); } }
function texBlobs(g, T, rng, n, rmin, rmax, cols) { for (let i = 0; i < n; i++) { const x = rng() * T, y = rng() * T, r = rmin + rng() * (rmax - rmin), col = cols[(rng() * cols.length) | 0]; wrapAt(T, x, y, r, (px, py) => { g.fillStyle = rg(g, px, py, 0, r, [[0, col], [1, 'rgba(0,0,0,0)']]); g.fillRect(px - r, py - r, r * 2, r * 2); }); } }
function texGrit(g, T, rng, n, cols, smax) { for (let i = 0; i < n; i++) { g.fillStyle = cols[(rng() * cols.length) | 0]; const s = 0.8 + rng() * (smax || 1.6); g.fillRect(rng() * T, rng() * T, s, s); } }
function texPolys(g, T, rng, n, rmin, rmax, cols, jit) { for (let i = 0; i < n; i++) { const x = rng() * T, y = rng() * T, r = rmin + rng() * (rmax - rmin), sh = smoothPts(noisy(rng, 10, r, jit || 0.5)), col = cols[(rng() * cols.length) | 0]; wrapAt(T, x, y, r * 1.3, (px, py) => { g.fillStyle = col; poly(g, sh.map(([a, b]) => [a + px, b + py])); g.fill(); }); } }
function texLines(g, T, rng, n, seg, len, styles) {
  for (let i = 0; i < n; i++) {
    let x = rng() * T, y = rng() * T, a = rng() * TAU; const pts = [[x, y]];
    for (let k = 0; k < seg; k++) { a += (rng() - 0.5) * 1.1; x += Math.cos(a) * len; y += Math.sin(a) * len; pts.push([x, y]); }
    const ext = seg * len;
    wrapAt(T, pts[0][0], pts[0][1], ext, (px, py) => { const dx = px - pts[0][0], dy = py - pts[0][1]; for (const [col, w] of styles) { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); pts.forEach(([qx, qy], j) => j ? g.lineTo(qx + dx, qy + dy) : g.moveTo(qx + dx, qy + dy)); g.stroke(); } });
  }
}
function texPebbles(g, T, rng, n, dark, light, rmax) {
  for (let i = 0; i < n; i++) { const x = rng() * T, y = rng() * T, r = 1.4 + rng() * (rmax || 3.5); wrapAt(T, x, y, r + 2, (px, py) => { g.fillStyle = 'rgba(0,0,0,0.35)'; ell(g, px + 1, py + 1.3, r, r * 0.75); g.fill(); g.fillStyle = dark; ell(g, px, py, r, r * 0.75); g.fill(); g.fillStyle = light; ell(g, px - r * 0.25, py - r * 0.25, r * 0.55, r * 0.4); g.fill(); }); }
}
function buildGroundTextures() {
  const T = GCH; SPR.gtex = {};
  const mkT = (b, fn) => { const c = document.createElement('canvas'); c.width = c.height = T; const g = c.getContext('2d'); g.lineCap = 'round'; g.lineJoin = 'round'; fn(g, mulberry32(7700 + b.length * 31 + b.charCodeAt(0))); SPR.gtex[b] = c; };
  mkT('volcano', (g, rng) => {
    g.fillStyle = GROUND_BASE.volcano; g.fillRect(0, 0, T, T);
    texBlobs(g, T, rng, 34, 50, 160, ['rgba(84,66,52,0.22)', 'rgba(10,7,6,0.26)', 'rgba(60,44,36,0.2)']);
    texPolys(g, T, rng, 16, 18, 60, ['rgba(120,108,98,0.10)', 'rgba(14,10,8,0.18)'], 0.6);
    texGrit(g, T, rng, 3200, ['rgba(130,114,100,0.2)', 'rgba(8,6,5,0.3)', 'rgba(70,58,50,0.3)', 'rgba(255,120,40,0.14)']);
    texLines(g, T, rng, 16, 8, 13, [['rgba(6,4,3,0.75)', 2.6], ['rgba(90,74,62,0.35)', 0.8]]);
    texLines(g, T, rng, 4, 7, 12, [['rgba(6,3,2,0.8)', 2.8], ['rgba(255,110,30,0.45)', 1], ['rgba(255,210,120,0.5)', 0.4]]);
    texPebbles(g, T, rng, 60, '#3e342d', 'rgba(150,130,112,0.4)');
  });
  mkT('snow', (g, rng) => {
    g.fillStyle = GROUND_BASE.snow; g.fillRect(0, 0, T, T);
    texBlobs(g, T, rng, 34, 50, 170, ['rgba(248,252,255,0.38)', 'rgba(118,142,168,0.20)', 'rgba(220,235,248,0.3)']);
    // 바람에 쓸린 결
    for (let i = 0; i < 90; i++) { const x = rng() * T, y = rng() * T, l = 24 + rng() * 80, w = 1.5 + rng() * 3.5, lt = rng() < 0.6; wrapAt(T, x, y, l, (px, py) => { g.fillStyle = lt ? 'rgba(255,255,255,0.16)' : 'rgba(100,125,150,0.07)'; ell(g, px, py, l, w * 0.6, -0.32 + (rng() - 0.5) * 0.1); g.fill(); }); }
    texLines(g, T, rng, 10, 6, 16, [['rgba(110,135,160,0.22)', 3], ['rgba(255,255,255,0.4)', 1]]);
    texGrit(g, T, rng, 900, ['rgba(255,255,255,0.85)', 'rgba(255,255,255,0.5)', 'rgba(190,230,255,0.7)', 'rgba(100,120,140,0.25)'], 1.2);
    texPebbles(g, T, rng, 14, '#5a6670', 'rgba(255,255,255,0.7)', 3);
  });
  mkT('forest', (g, rng) => {
    g.fillStyle = GROUND_BASE.forest; g.fillRect(0, 0, T, T);
    texBlobs(g, T, rng, 34, 50, 160, ['rgba(70,96,40,0.3)', 'rgba(8,12,6,0.3)', 'rgba(52,40,24,0.25)']);
    texPolys(g, T, rng, 22, 16, 46, ['rgba(74,104,40,0.22)', 'rgba(96,130,52,0.14)', 'rgba(40,30,18,0.22)'], 0.6);
    // 낙엽
    const leaf = ['#5a4a22', '#6e5a2a', '#3e4e20', '#7a6030', '#2e3a18', '#4a5a26'];
    for (let i = 0; i < 1400; i++) { const x = rng() * T, y = rng() * T, r = 1.4 + rng() * 2.4, a = rng() * TAU, col = leaf[(rng() * leaf.length) | 0]; g.globalAlpha = 0.55 + rng() * 0.4; g.fillStyle = col; ell(g, x, y, r, r * 0.45, a); g.fill(); }
    g.globalAlpha = 1;
    // 풀포기
    for (let i = 0; i < 160; i++) { const x = rng() * T, y = rng() * T, n = 4 + (rng() * 4 | 0), c = rng() < 0.5 ? 'rgba(110,150,60,0.75)' : 'rgba(70,104,40,0.8)'; g.strokeStyle = c; g.lineWidth = 1.1; for (let k = 0; k < n; k++) { const a = -Math.PI / 2 + (rng() - 0.5) * 1.8, l = 4 + rng() * 6; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + 1, y + Math.sin(a) * l * 0.5, x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); } }
    texLines(g, T, rng, 22, 3, 7, [['rgba(50,36,20,0.7)', 1.4]]);
    texGrit(g, T, rng, 1400, ['rgba(130,160,80,0.2)', 'rgba(6,10,4,0.35)', 'rgba(170,220,80,0.14)']);
  });
  mkT('city', (g, rng) => {
    g.fillStyle = GROUND_BASE.city; g.fillRect(0, 0, T, T);
    // 콘크리트 판
    const P = 128;
    for (let y = 0; y < T; y += P) for (let x = 0; x < T; x += P) {
      const t = 50 + (rng() * 16 | 0), w = rng() < 0.12;
      g.fillStyle = `rgb(${t},${t},${t + 3})`; g.fillRect(x + 1.5, y + 1.5, P - 3, P - 3);
      if (w) { g.fillStyle = 'rgba(20,20,22,0.35)'; g.fillRect(x + 1.5, y + 1.5, P - 3, P - 3); }
    }
    texBlobs(g, T, rng, 30, 40, 140, ['rgba(110,110,116,0.16)', 'rgba(10,10,12,0.28)', 'rgba(90,70,50,0.14)']);
    g.strokeStyle = 'rgba(14,14,16,0.9)'; g.lineWidth = 3; for (let k = 0; k <= T; k += P) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k, T); g.stroke(); g.beginPath(); g.moveTo(0, k); g.lineTo(T, k); g.stroke(); }
    g.strokeStyle = 'rgba(120,120,126,0.18)'; g.lineWidth = 1; for (let k = 0; k <= T; k += P) { g.beginPath(); g.moveTo(k + 2, 0); g.lineTo(k + 2, T); g.stroke(); g.beginPath(); g.moveTo(0, k + 2); g.lineTo(T, k + 2); g.stroke(); }
    texLines(g, T, rng, 18, 5, 12, [['rgba(10,10,12,0.75)', 2], ['rgba(130,130,136,0.18)', 0.7]]);
    for (let i = 0; i < 9; i++) { const x = rng() * T, y = rng() * T, r = 14 + rng() * 34; wrapAt(T, x, y, r, (px, py) => { g.fillStyle = rg(g, px, py, 0, r, [[0, 'rgba(8,8,10,0.45)'], [0.7, 'rgba(20,18,24,0.25)'], [1, 'rgba(0,0,0,0)']]); g.fillRect(px - r, py - r, r * 2, r * 2); }); }
    for (let i = 0; i < 8; i++) { const x = rng() * T, y = rng() * T, r = 8 + rng() * 18; wrapAt(T, x, y, r, (px, py) => { g.fillStyle = rg(g, px, py, 0, r, [[0, 'rgba(150,70,24,0.3)'], [1, 'rgba(0,0,0,0)']]); g.fillRect(px - r, py - r, r * 2, r * 2); }); }
    // 지워진 도로 표시
    g.fillStyle = 'rgba(220,190,80,0.22)'; for (let x = 10; x < T; x += 48) g.fillRect(x, T / 2 - 3, 26, 5);
    texGrit(g, T, rng, 2600, ['rgba(160,160,166,0.16)', 'rgba(8,8,10,0.3)', 'rgba(200,140,60,0.1)']);
    texPolys(g, T, rng, 50, 2, 5, ['#4e4e52', '#2a2a2c', '#5e554a'], 0.6);
  });
  mkT('abyss', (g, rng) => {
    g.fillStyle = GROUND_BASE.abyss; g.fillRect(0, 0, T, T);
    texBlobs(g, T, rng, 32, 50, 160, ['rgba(110,56,160,0.22)', 'rgba(4,2,8,0.32)', 'rgba(60,20,80,0.25)']);
    texPolys(g, T, rng, 30, 14, 44, ['rgba(70,40,100,0.25)', 'rgba(8,4,14,0.35)', 'rgba(140,90,190,0.10)'], 0.35);
    texLines(g, T, rng, 12, 8, 14, [['rgba(194,122,255,0.10)', 7], ['rgba(194,122,255,0.4)', 2], ['rgba(240,210,255,0.6)', 0.6]]);
    texGrit(g, T, rng, 1800, ['rgba(194,122,255,0.22)', 'rgba(3,1,6,0.35)', 'rgba(255,90,200,0.18)']);
  });
  for (const b in SPR.gtex) G['gpat_' + b] = null;
}

// ---------- 월드 고정 디테일 ----------
function gdShadow(g, x, y, rx, ry, a) { g.fillStyle = `rgba(0,0,0,${a || 0.3})`; ell(g, x + 2, y + 3, rx, ry); g.fill(); }
const GROUND_DETAIL = {
  volcano: [
    (g, x, y, r) => { const R = 30 + r() * 50; g.fillStyle = rg(g, x, y, 0, R, [[0, 'rgba(8,5,4,0.5)'], [0.6, 'rgba(20,12,8,0.25)'], [1, 'rgba(0,0,0,0)']]); g.fillRect(x - R, y - R, R * 2, R * 2); },
    (g, x, y, r) => { let a = r() * TAU, px = x, py = y; const pts = [[px, py]]; for (let k = 0; k < 7; k++) { a += (r() - 0.5) * 1.2; px += Math.cos(a) * 12; py += Math.sin(a) * 12; pts.push([px, py]); } for (const [c, w] of [['rgba(4,2,1,0.85)', 4], ['rgba(255,100,30,0.45)', 1.6], ['rgba(255,220,140,0.55)', 0.6]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); pts.forEach(([qx, qy], i) => i ? g.lineTo(qx, qy) : g.moveTo(qx, qy)); g.stroke(); } },
    (g, x, y, r) => { g.fillStyle = 'rgba(150,140,130,0.11)'; poly(g, smoothPts(noisy(r, 10, 26 + r() * 30, 0.6)).map(([a, b]) => [a + x, b * 0.7 + y])); g.fill(); },
    (g, x, y, r) => { for (let i = 0; i < 4 + r() * 4; i++) { const px = x + (r() - 0.5) * 34, py = y + (r() - 0.5) * 22, s = 2 + r() * 5; gdShadow(g, px, py, s, s * 0.7, 0.4); g.fillStyle = r() < 0.5 ? '#3a302a' : '#2a221d'; poly(g, noisy(r, 6, s, 0.5).map(([a, b]) => [a + px, b + py])); g.fill(); g.fillStyle = 'rgba(160,140,120,0.35)'; ell(g, px - s * 0.3, py - s * 0.3, s * 0.4, s * 0.25); g.fill(); } },
    (g, x, y, r) => { for (let i = 0; i < 3; i++) { const px = x + (r() - 0.5) * 20, py = y + (r() - 0.5) * 14, s = 3 + r() * 4; g.fillStyle = '#0e0a10'; poly(g, [[px - s, py + s * 0.5], [px, py - s * 1.3], [px + s, py + s * 0.4]]); g.fill(); g.strokeStyle = 'rgba(200,170,255,0.35)'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(px, py - s * 1.3); g.lineTo(px - s * 0.4, py + s * 0.3); g.stroke(); } },
  ],
  snow: [
    (g, x, y, r) => { const l = 22 + r() * 34, w = 7 + r() * 8, a = -0.3 + (r() - 0.5) * 0.3; g.fillStyle = 'rgba(90,115,145,0.1)'; ell(g, x + 2, y + 4, l, w, a); g.fill(); g.fillStyle = rg(g, x - l * 0.2, y - w * 0.4, 2, l, [[0, 'rgba(255,255,255,0.6)'], [1, 'rgba(220,236,250,0.0)']]); ell(g, x, y, l, w, a); g.fill(); },
    (g, x, y, r) => { const R = 16 + r() * 24; g.fillStyle = 'rgba(180,225,250,0.32)'; poly(g, noisy(r, 9, R, 0.35).map(([a, b]) => [a + x, b * 0.6 + y])); g.fill(); g.strokeStyle = 'rgba(255,255,255,0.75)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(x - R * 0.5, y - 2); g.lineTo(x + R * 0.2, y - R * 0.3); g.stroke(); },
    (g, x, y, r) => { g.strokeStyle = 'rgba(60,54,48,0.8)'; g.lineWidth = 1.2; for (let k = 0; k < 6; k++) { const a = -Math.PI / 2 + (r() - 0.5) * 2, l = 6 + r() * 9; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); } g.fillStyle = 'rgba(255,255,255,0.8)'; ell(g, x, y + 1, 6, 3); g.fill(); },
    (g, x, y, r) => { const s = 5 + r() * 7; gdShadow(g, x, y, s, s * 0.7, 0.25); g.fillStyle = '#4e5a64'; poly(g, noisy(r, 7, s, 0.4).map(([a, b]) => [a + x, b + y])); g.fill(); g.fillStyle = '#f4f9ff'; poly(g, noisy(r, 7, s * 0.85, 0.3).map(([a, b]) => [a + x - 1, b * 0.55 + y - s * 0.35])); g.fill(); },
  ],
  forest: [
    (g, x, y, r) => { const R = 18 + r() * 26; g.fillStyle = 'rgba(80,120,40,0.4)'; poly(g, smoothPts(noisy(r, 11, R, 0.55)).map(([a, b]) => [a + x, b * 0.8 + y])); g.fill(); g.fillStyle = 'rgba(130,175,70,0.26)'; poly(g, smoothPts(noisy(r, 9, R * 0.55, 0.5)).map(([a, b]) => [a + x - 3, b * 0.8 + y - 3])); g.fill(); },
    (g, x, y, r) => { const n = 6 + (r() * 3 | 0); for (let k = 0; k < n; k++) { const a = k / n * TAU + r() * 0.3, l = 10 + r() * 8; g.strokeStyle = k % 2 ? '#3e6424' : '#507a2c'; g.lineWidth = 2.2; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a + 0.3) * l * 0.6, y + Math.sin(a + 0.3) * l * 0.6, x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); } g.fillStyle = '#2a3a18'; g.beginPath(); g.arc(x, y, 2, 0, TAU); g.fill(); },
    (g, x, y, r) => { for (let i = 0; i < 3 + r() * 3; i++) { const px = x + (r() - 0.5) * 18, py = y + (r() - 0.5) * 12, s = 2.2 + r() * 2.4, red = r() < 0.4; gdShadow(g, px, py, s, s * 0.6, 0.35); g.fillStyle = red ? '#b8442a' : '#d8c8a0'; g.beginPath(); g.arc(px, py, s, 0, TAU); g.fill(); g.fillStyle = red ? 'rgba(255,230,200,0.8)' : 'rgba(255,255,255,0.5)'; g.beginPath(); g.arc(px - s * 0.3, py - s * 0.3, s * 0.35, 0, TAU); g.fill(); } },
    (g, x, y, r) => { let a = r() * TAU, px = x, py = y, w = 5; for (let k = 0; k < 5; k++) { const nx = px + Math.cos(a) * 11, ny = py + Math.sin(a) * 11; g.strokeStyle = 'rgba(20,14,8,0.5)'; g.lineWidth = w + 1.5; g.beginPath(); g.moveTo(px + 1, py + 2); g.lineTo(nx + 1, ny + 2); g.stroke(); g.strokeStyle = '#4a3420'; g.lineWidth = w; g.beginPath(); g.moveTo(px, py); g.lineTo(nx, ny); g.stroke(); px = nx; py = ny; a += (r() - 0.5) * 0.8; w = Math.max(1.2, w - 0.9); } },
  ],
  city: [
    (g, x, y, r) => { for (let i = 0; i < 6 + r() * 6; i++) { const px = x + (r() - 0.5) * 40, py = y + (r() - 0.5) * 26, s = 2 + r() * 6; gdShadow(g, px, py, s, s * 0.7, 0.4); g.fillStyle = ['#6a6a6e', '#55555a', '#7a6e60', '#4a4a4e'][(r() * 4) | 0]; poly(g, noisy(r, 5, s, 0.6).map(([a, b]) => [a + px, b + py])); g.fill(); } },
    (g, x, y, r) => { g.strokeStyle = 'rgba(8,8,10,0.85)'; g.lineWidth = 2; for (let k = 0; k < 4; k++) { let a = r() * TAU, px = x, py = y; g.beginPath(); g.moveTo(px, py); for (let j = 0; j < 4; j++) { a += (r() - 0.5) * 1; px += Math.cos(a) * 9; py += Math.sin(a) * 9; g.lineTo(px, py); } g.stroke(); } },
    (g, x, y, r) => { gdShadow(g, x, y, 15, 15, 0.3); g.fillStyle = '#2a2a2c'; g.beginPath(); g.arc(x, y, 14, 0, TAU); g.fill(); g.strokeStyle = '#5a5a5e'; g.lineWidth = 2.5; g.stroke(); g.strokeStyle = 'rgba(120,120,126,0.5)'; g.lineWidth = 1; for (let k = -2; k <= 2; k++) { g.beginPath(); g.moveTo(x - 10, y + k * 4); g.lineTo(x + 10, y + k * 4); g.stroke(); } g.fillStyle = 'rgba(160,80,30,0.35)'; ell(g, x + 4, y + 4, 6, 4); g.fill(); },
    (g, x, y, r) => { const a = r() * TAU, c = Math.cos(a), s = Math.sin(a), l = 40 + r() * 40; g.strokeStyle = 'rgba(10,10,12,0.4)'; g.lineWidth = 4; for (const o of [-9, 9]) { g.beginPath(); g.moveTo(x - c * l - s * o, y - s * l + c * o); g.quadraticCurveTo(x - s * o + s * 10, y + c * o - c * 10, x + c * l - s * o, y + s * l + c * o); g.stroke(); } },
    (g, x, y, r) => { g.strokeStyle = 'rgba(90,130,50,0.85)'; g.lineWidth = 1.2; for (let k = 0; k < 7; k++) { const a = -Math.PI / 2 + (r() - 0.5) * 2.2, l = 4 + r() * 7; g.beginPath(); g.moveTo(x + (r() - 0.5) * 6, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); } },
  ],
  abyss: [
    (g, x, y, r) => { let a = r() * TAU, px = x, py = y; const pts = [[px, py]]; for (let k = 0; k < 8; k++) { a += (r() - 0.5) * 1.1; px += Math.cos(a) * 13; py += Math.sin(a) * 13; pts.push([px, py]); } for (const [c, w] of [['rgba(194,122,255,0.12)', 9], ['rgba(194,122,255,0.45)', 2.4], ['rgba(250,220,255,0.7)', 0.8]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); pts.forEach(([qx, qy], i) => i ? g.lineTo(qx, qy) : g.moveTo(qx, qy)); g.stroke(); } },
    (g, x, y, r) => { for (let i = 0; i < 3 + r() * 3; i++) { const px = x + (r() - 0.5) * 22, py = y + (r() - 0.5) * 14, h = 5 + r() * 9, w = 2 + r() * 2.5; g.fillStyle = 'rgba(0,0,0,0.4)'; poly(g, [[px - w + 3, py + 2], [px + 5, py - h * 0.4 + 3], [px + w + 3, py + 2]]); g.fill(); g.fillStyle = lg(g, px - w, 0, px + w, 0, [[0, '#3a2050'], [0.5, '#b070f0'], [1, '#20102c']]); poly(g, [[px - w, py], [px, py - h], [px + w, py]]); g.fill(); } },
    (g, x, y, r) => { const R = 14 + r() * 20; g.fillStyle = rg(g, x, y, 0, R, [[0, 'rgba(0,0,0,0.85)'], [0.75, 'rgba(20,6,30,0.6)'], [1, 'rgba(0,0,0,0)']]); g.fillRect(x - R, y - R, R * 2, R * 2); g.strokeStyle = 'rgba(194,122,255,0.35)'; g.lineWidth = 1.2; g.beginPath(); g.ellipse(x, y, R * 0.7, R * 0.5, 0, 0, TAU); g.stroke(); },
    (g, x, y, r) => { for (let i = 0; i < 8; i++) { const px = x + (r() - 0.5) * 40, py = y + (r() - 0.5) * 30; g.fillStyle = 'rgba(255,120,220,0.18)'; g.beginPath(); g.arc(px, py, 4, 0, TAU); g.fill(); g.fillStyle = 'rgba(255,200,250,0.8)'; g.beginPath(); g.arc(px, py, 1.1, 0, TAU); g.fill(); } },
  ],
};
const GROUND_TONE = { volcano: ['rgba(110,84,64,0.16)', 'rgba(0,0,0,0.2)'], snow: ['rgba(255,255,255,0.28)', 'rgba(70,100,130,0.16)'], forest: ['rgba(90,120,50,0.18)', 'rgba(0,0,0,0.22)'], city: ['rgba(140,140,146,0.12)', 'rgba(0,0,0,0.2)'], abyss: ['rgba(150,80,200,0.14)', 'rgba(0,0,0,0.25)'] };
function chunkDetails(cx, cy) {
  const rng = mulberry32((cx * 7919 + cy * 104729 + 12345) >>> 0), out = [];
  for (let i = 0; i < 6; i++) { const x = (cx + rng()) * GCH, y = (cy + rng()) * GCH; out.push({ tone: true, x, y, R: 120 + rng() * 220, lt: rng() < 0.5, s: (rng() * 1e9) | 0 }); }
  for (let i = 0; i < 26; i++) { const x = (cx + rng()) * GCH, y = (cy + rng()) * GCH; out.push({ x, y, k: rng(), s: (rng() * 1e9) | 0 }); }
  return out;
}

// ---------- 청크 굽기 ----------
const GCACHE = new Map(), GPOOL = [];
const gmA = new Float32Array(GMN * GMN), gmB = new Float32Array(GMN * GMN);
let gMask = null, gMaskX = null, gTmp = null, gTmpX = null;
const GCACHE_MAX = 44;
function groundPat(g, b) { return g.createPattern(SPR.gtex[b], 'repeat'); }
function bakeChunk(cx, cy) {
  const x0 = cx * GCH, y0 = cy * GCH;
  const cv = GPOOL.pop() || (() => { const c = document.createElement('canvas'); c.width = c.height = GCH; return c; })();
  const g = cv.getContext('2d');
  // 4px 표본으로 생물군계 등급 계산
  const N = GMN, ranks = new Uint8Array(N * N); let mn = 9, mx = -1;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const r = GROUND_RANK[groundBiome(x0 + i * GMS, y0 + j * GMS)]; ranks[j * N + i] = r; if (r < mn) mn = r; if (r > mx) mx = r; }
  g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
  g.fillStyle = groundPat(g, GROUND_ORDER[mn]); g.fillRect(0, 0, GCH, GCH);
  if (mx > mn) {
    if (!gMask) { gMask = document.createElement('canvas'); gMask.width = gMask.height = N; gMaskX = gMask.getContext('2d'); gTmp = document.createElement('canvas'); gTmp.width = gTmp.height = GCH; gTmpX = gTmp.getContext('2d'); }
    const img = gMaskX.createImageData(N, N), d = img.data;
    for (let r = mn + 1; r <= mx; r++) {
      let any = false;
      for (let k = 0; k < N * N; k++) { const on = ranks[k] >= r; gmA[k] = on ? 1 : 0; if (on) any = true; }
      if (any) { // 3탭 가로·세로 흐림 → 계단 없는 경계
        for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = j * N + i; gmB[k] = (gmA[k - (i > 0)] + gmA[k] * 2 + gmA[k + (i < N - 1)]) * 0.25; }
        for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = j * N + i; const v = (gmB[k - (j > 0) * N] + gmB[k] * 2 + gmB[k + (j < N - 1) * N]) * 0.25; d[k * 4 + 3] = Math.round(clamp((v - 0.5) * 1.6 + 0.5, 0, 1) * 255); }
      }
      if (!any) continue;
      gMaskX.putImageData(img, 0, 0);
      const b = GROUND_ORDER[r];
      // 그림자 턱 (위층 지형이 살짝 올라와 보이게)
      gTmpX.globalCompositeOperation = 'source-over'; gTmpX.clearRect(0, 0, GCH, GCH);
      gTmpX.imageSmoothingEnabled = true; gTmpX.drawImage(gMask, -GMS / 2 + 3, -GMS / 2 + 5, N * GMS, N * GMS);
      gTmpX.globalCompositeOperation = 'source-in'; gTmpX.fillStyle = b === 'snow' ? 'rgba(40,60,85,0.38)' : 'rgba(0,0,0,0.42)'; gTmpX.fillRect(0, 0, GCH, GCH);
      g.drawImage(gTmp, 0, 0);
      // 지형층
      gTmpX.globalCompositeOperation = 'source-over'; gTmpX.clearRect(0, 0, GCH, GCH);
      gTmpX.fillStyle = groundPat(gTmpX, b); gTmpX.fillRect(0, 0, GCH, GCH);
      gTmpX.globalCompositeOperation = 'destination-in'; gTmpX.drawImage(gMask, -GMS / 2, -GMS / 2, N * GMS, N * GMS);
      g.drawImage(gTmp, 0, 0);
    }
  }
  // 월드 고정 디테일 (이웃 청크의 것도 경계를 넘어 그린다)
  const wet = bakeWater(g, x0, y0);
  g.save(); g.translate(-x0, -y0); g.lineCap = 'round'; g.lineJoin = 'round';
  for (let pass = 0; pass < 2; pass++) for (let ny = cy - 1; ny <= cy + 1; ny++) for (let nx = cx - 1; nx <= cx + 1; nx++) {
    if (nx < 0 || ny < 0 || nx >= GCN || ny >= GCN) continue;
    for (const it of chunkDetails(nx, ny)) {
      if (!!it.tone !== (pass === 0)) continue;
      const R = it.tone ? it.R : 70;
      if (it.x + R < x0 || it.x - R > x0 + GCH || it.y + R < y0 || it.y - R > y0 + GCH) continue;
      if (wet && ATLAS.elev(it.x, it.y) < 0.02) continue;
      const b = groundBiome(it.x, it.y);
      if (it.tone) { const col = GROUND_TONE[b][it.lt ? 0 : 1]; g.fillStyle = rg(g, it.x, it.y, 0, it.R, [[0, col], [1, 'rgba(0,0,0,0)']]); g.fillRect(it.x - it.R, it.y - it.R, it.R * 2, it.R * 2); continue; }
      const set = GROUND_DETAIL[b]; set[Math.floor(it.k * set.length)](g, it.x, it.y, mulberry32(it.s));
    }
  }
  if (typeof luBake === 'function') luBake(g, x0, y0); // 토지 이용 바닥 (길 · 밭 · 광산 · 부지)
  g.restore();
  return cv;
}
// ---------- 바다 · 해안 ----------
// 청크에 물이 닿으면 4px 표본으로 물 마스크를 만들어 얕은 물(밝음) → 깊은 물(어두움) + 파도 거품 띠를 그린다.
// 바다 영토만 있는 청크는 표본 없이 통째로 칠한다. 반환: 물이 있었는지
const GROUND_SEA_UNDER = 'volcano';
let wMask, wMaskX, wTmp, wTmpX;
function bakeWater(g, x0, y0) {
  const ms = [[x0, y0], [x0 + GCH, y0], [x0, y0 + GCH], [x0 + GCH, y0 + GCH]].map(([x, y]) => { const i = sectorIdx(Math.min(x, WORLD - 1), Math.min(y, WORLD - 1)); ensureMeta(i); return SECTORS[i]; });
  if (ms.every(m => !m.sea && !m.coast)) return false;
  const N = GMN, A = new Float32Array(N * N); let any = false, all = true;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const e = ATLAS.elev(x0 + i * GMS, y0 + j * GMS); A[j * N + i] = e; if (e <= 0.02) any = true; if (e > 0) all = false; }
  if (!any) return false;
  if (!wMask) { wMask = document.createElement('canvas'); wMask.width = wMask.height = N; wMaskX = wMask.getContext('2d'); wTmp = document.createElement('canvas'); wTmp.width = wTmp.height = GCH; wTmpX = wTmp.getContext('2d'); }
  const layer = (thr, soft, fill) => {
    const img = wMaskX.createImageData(N, N), d = img.data;
    for (let k = 0; k < N * N; k++) d[k * 4 + 3] = Math.round(clamp((thr - A[k]) / soft + 0.5, 0, 1) * 255);
    wMaskX.putImageData(img, 0, 0);
    wTmpX.globalCompositeOperation = 'source-over'; wTmpX.clearRect(0, 0, GCH, GCH); fill(wTmpX);
    wTmpX.globalCompositeOperation = 'destination-in'; wTmpX.imageSmoothingEnabled = true; wTmpX.drawImage(wMask, -GMS / 2, -GMS / 2, N * GMS, N * GMS);
    g.drawImage(wTmp, 0, 0);
  };
  const flat = c => x => { x.fillStyle = c; x.fillRect(0, 0, GCH, GCH); };
  if (!all) { layer(0.02, 0.006, flat('rgba(196,178,132,0.55)')); layer(0.008, 0.004, flat('rgba(235,240,235,0.55)')); } // 모래톱 · 거품
  layer(0, 0.003, x => { // 물: 깊이에 따라 색
    const img = x.createImageData(GCH / 8, GCH / 8), d = img.data, M = GCH / 8;
    for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) { const e = A[Math.min(N - 1, j * 2) * N + Math.min(N - 1, i * 2)], t = clamp(-e / 0.12, 0, 1), k = (j * M + i) * 4; d[k] = 58 - 44 * t; d[k + 1] = 120 - 78 * t; d[k + 2] = 140 - 60 * t; d[k + 3] = 255; }
    x.putImageData(img, 0, 0); x.imageSmoothingEnabled = true; x.drawImage(x.canvas, 0, 0, M, M, 0, 0, GCH, GCH);
    const r = mulberry32((x0 * 31 + y0 * 17) | 0); x.strokeStyle = 'rgba(200,230,255,0.10)'; x.lineWidth = 2; // 잔물결
    for (let k = 0; k < 26; k++) { const px = r() * GCH, py = r() * GCH, L = 14 + r() * 26; x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(px + L / 2, py - 4, px + L, py); x.stroke(); }
  });
  return true;
}
function chunkGet(cx, cy, allowBake) {
  const key = cy * GCN + cx; let c = GCACHE.get(key);
  if (c) { GCACHE.delete(key); GCACHE.set(key, c); return c; }
  if (!allowBake) return null;
  c = bakeChunk(cx, cy); GCACHE.set(key, c);
  while (GCACHE.size > GCACHE_MAX) { const k = GCACHE.keys().next().value; GPOOL.push(GCACHE.get(k)); GCACHE.delete(k); }
  return c;
}
function groundReset() { for (const c of GCACHE.values()) GPOOL.push(c); GCACHE.clear(); }
// 화면에 보이는 청크를 그린다. 새로 굽는 것은 프레임당 제한(순간이동 직후엔 한꺼번에)
function drawGround(c, v) {
  const cx0 = Math.max(0, Math.floor(v.x0 / GCH)), cx1 = Math.min(GCN - 1, Math.floor(v.x1 / GCH));
  const cy0 = Math.max(0, Math.floor(v.y0 / GCH)), cy1 = Math.min(GCN - 1, Math.floor(v.y1 / GCH));
  let missing = 0;
  for (let cy = cy0; cy <= cy1; cy++) for (let cx = cx0; cx <= cx1; cx++) if (!GCACHE.has(cy * GCN + cx)) missing++;
  let budget = missing > 3 ? 99 : 1;
  c.imageSmoothingEnabled = true;
  for (let cy = cy0; cy <= cy1; cy++) for (let cx = cx0; cx <= cx1; cx++) {
    const had = GCACHE.has(cy * GCN + cx), ch = chunkGet(cx, cy, budget > 0);
    if (!had && ch) budget--;
    if (ch) { c.drawImage(ch, cx * GCH, cy * GCH, GCH + 0.6, GCH + 0.6); }
    else { c.fillStyle = ATLAS.elev((cx + 0.5) * GCH, (cy + 0.5) * GCH) < 0 ? '#244e68' : GROUND_BASE[groundBiome((cx + 0.5) * GCH, (cy + 0.5) * GCH)]; c.fillRect(cx * GCH, cy * GCH, GCH + 0.6, GCH + 0.6); }
  }
  // 미리 굽기: 시야 바로 바깥 한 줄 (프레임당 최대 1개, 이번 프레임에 구운 게 없을 때만)
  if (!missing) {
    G.gPreT = (G.gPreT || 0) + 1; if (G.gPreT % 3) return;
    for (let cy = cy0 - 1; cy <= cy1 + 1; cy++) for (let cx = cx0 - 1; cx <= cx1 + 1; cx++) {
      if (cx < 0 || cy < 0 || cx >= GCN || cy >= GCN || GCACHE.has(cy * GCN + cx)) continue;
      if (GCACHE.size >= GCACHE_MAX - 2) return;
      chunkGet(cx, cy, true); return;
    }
  }
}

// ---------- 지형별 장식 (충돌 없음) ----------
function buildBiomeDecor() {
  const D = SPR.decorB = { volcano: [], snow: [], forest: [], city: [], abyss: [] };
  const sh = (g, x, y, rx, ry, a) => { g.fillStyle = `rgba(0,0,0,${a || 0.4})`; ell(g, x, y, rx, ry); g.fill(); };
  // 화산: 바위 무더기 · 흑요석 첨탑 · 재 분기공 · 그을린 늑골
  D.volcano.push(SPR.decor[0], SPR.decor[4]);
  D.volcano.push(mk(80, 70, (g) => { g.translate(40, 36); const rng = mulberry32(41);
    sh(g, 3, 5, 30, 20, 0.35);
    g.fillStyle = lg(g, -28, -20, 28, 20, [[0, '#4a3c32'], [1, '#1e1814']]); poly(g, noisy(rng, 14, 27, 0.25).map(([a, b]) => [a, b * 0.72])); g.fill(); g.strokeStyle = '#100c0a'; g.lineWidth = 2; g.stroke();
    g.fillStyle = '#0a0605'; ell(g, 0, 0, 13, 9); g.fill();
    g.fillStyle = rg(g, 0, 0, 0, 12, [[0, 'rgba(255,200,90,0.95)'], [0.5, 'rgba(255,100,30,0.7)'], [1, 'rgba(120,20,0,0)']]); ell(g, 0, 0, 12, 8); g.fill();
    g.fillStyle = 'rgba(200,190,180,0.25)'; for (let i = 0; i < 8; i++) { const a = rng() * TAU; g.beginPath(); g.arc(Math.cos(a) * 20, Math.sin(a) * 14, 1.5 + rng() * 2, 0, TAU); g.fill(); }
  }));
  D.volcano.push(mk(90, 70, (g) => { g.translate(45, 35);
    g.strokeStyle = 'rgba(0,0,0,0.4)'; g.lineWidth = 6; g.beginPath(); g.moveTo(-36, 3); g.lineTo(40, 3); g.stroke();
    g.strokeStyle = '#8a7a64'; g.lineWidth = 5; g.beginPath(); g.moveTo(-38, 0); g.lineTo(38, 0); g.stroke();
    for (let i = -3; i <= 3; i++) for (const s of [-1, 1]) { g.lineWidth = 3.2; g.strokeStyle = i % 2 ? '#7a6a54' : '#9a8a72'; g.beginPath(); g.moveTo(i * 10, 0); g.quadraticCurveTo(i * 10 + s * 4, s * 22, i * 12 + 6, s * 28); g.stroke(); }
    g.fillStyle = 'rgba(20,12,8,0.5)'; for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(-30 + i * 15, (i % 2 ? 6 : -6), 4, 0, TAU); g.fill(); }
  }));
  // 설원: 눈더미 바위 · 얼어붙은 덤불 · 얼음 덩어리 · 눈 덮인 늑골
  D.snow.push(mk(84, 70, (g) => { g.translate(42, 38); const rng = mulberry32(51);
    sh(g, 4, 6, 32, 18, 0.22);
    for (let i = 0; i < 3; i++) { const x = (rng() - 0.5) * 34, y = (rng() - 0.5) * 16, r = 9 + rng() * 9; g.fillStyle = lg(g, x - r, y - r, x + r, y + r, [[0, '#7a8894'], [1, '#2e3842']]); poly(g, noisy(rng, 8, r, 0.35).map(([a, b]) => [a + x, b + y])); g.fill(); g.strokeStyle = '#1e262e'; g.lineWidth = 1.4; g.stroke(); }
    g.fillStyle = lg(g, 0, -20, 0, 10, [[0, '#ffffff'], [1, '#c8dcec']]); poly(g, noisy(rng, 14, 30, 0.2).map(([a, b]) => [a, b * 0.42 - 6])); g.fill();
    g.strokeStyle = 'rgba(120,150,180,0.5)'; g.lineWidth = 1.2; g.beginPath(); g.ellipse(0, -2, 26, 9, 0, 0.2, Math.PI - 0.2); g.stroke();
  }));
  D.snow.push(mk(70, 70, (g) => { g.translate(35, 35); const rng = mulberry32(53);
    sh(g, 3, 4, 20, 13, 0.22);
    g.strokeStyle = '#3a302a'; for (let i = 0; i < 9; i++) { const a = rng() * TAU, l = 14 + rng() * 14; g.lineWidth = 2.4; g.beginPath(); g.moveTo(0, 0); const mx = Math.cos(a) * l * 0.55, my = Math.sin(a) * l * 0.55; g.lineTo(mx, my); g.lineTo(Math.cos(a) * l, Math.sin(a) * l); g.stroke(); g.lineWidth = 1.2; g.beginPath(); g.moveTo(mx, my); g.lineTo(mx + Math.cos(a + 0.7) * 7, my + Math.sin(a + 0.7) * 7); g.stroke(); }
    g.strokeStyle = 'rgba(255,255,255,0.85)'; g.lineWidth = 1.2; for (let i = 0; i < 9; i++) { const a = rng() * TAU, l = 10 + rng() * 12; g.beginPath(); g.moveTo(Math.cos(a) * l * 0.4 - 1, Math.sin(a) * l * 0.4 - 1); g.lineTo(Math.cos(a) * l - 1, Math.sin(a) * l - 1); g.stroke(); }
    g.fillStyle = '#f4f9ff'; ell(g, 0, 2, 9, 5); g.fill();
  }));
  D.snow.push(mk(80, 70, (g) => { g.translate(40, 38); const rng = mulberry32(57);
    sh(g, 4, 6, 28, 15, 0.2);
    for (let i = 0; i < 4; i++) { const x = (rng() - 0.5) * 36, y = (rng() - 0.5) * 18, r = 7 + rng() * 9; g.fillStyle = lg(g, x - r, y - r, x + r, y + r, [[0, 'rgba(240,252,255,0.95)'], [0.5, 'rgba(160,215,240,0.9)'], [1, 'rgba(70,130,170,0.9)']]); poly(g, noisy(rng, 5, r, 0.4).map(([a, b]) => [a + x, b + y])); g.fill(); g.strokeStyle = 'rgba(40,90,130,0.8)'; g.lineWidth = 1.2; g.stroke(); g.strokeStyle = 'rgba(255,255,255,0.9)'; g.beginPath(); g.moveTo(x - r * 0.5, y - r * 0.2); g.lineTo(x + r * 0.1, y - r * 0.6); g.stroke(); }
  }));
  D.snow.push(mk(90, 70, (g) => { g.translate(45, 35);
    g.strokeStyle = '#b8ac98'; g.lineWidth = 5; g.beginPath(); g.moveTo(-38, 0); g.lineTo(38, 0); g.stroke();
    for (let i = -3; i <= 3; i++) for (const s of [-1, 1]) { g.lineWidth = 3.2; g.beginPath(); g.moveTo(i * 10, 0); g.quadraticCurveTo(i * 10 + s * 4, s * 22, i * 12 + 6, s * 28); g.stroke(); }
    g.fillStyle = 'rgba(255,255,255,0.92)'; for (let i = -3; i <= 3; i++) { ell(g, i * 11 + 2, -14, 6, 3); g.fill(); } ell(g, -8, 2, 22, 5); g.fill();
  }));
  // 숲: 쓰러진 통나무 · 버섯 무리 · 고사리 덤불 · 이끼 그루터기
  D.forest.push(mk(110, 50, (g) => { g.translate(55, 25); const rng = mulberry32(61);
    sh(g, 3, 7, 46, 10, 0.4);
    g.fillStyle = lg(g, 0, -11, 0, 11, [[0, '#7a5a38'], [0.5, '#5a3e24'], [1, '#2e1e10']]); g.beginPath(); g.roundRect(-46, -10, 92, 20, 9); g.fill(); g.strokeStyle = '#1a1008'; g.lineWidth = 1.6; g.stroke();
    g.strokeStyle = 'rgba(20,12,6,0.5)'; g.lineWidth = 1; for (let i = 0; i < 6; i++) { const y = -7 + i * 3; g.beginPath(); g.moveTo(-40 + rng() * 10, y); g.lineTo(30 + rng() * 10, y + (rng() - 0.5) * 2); g.stroke(); }
    g.fillStyle = '#c8a878'; ell(g, 44, 0, 5, 9.5); g.fill(); g.strokeStyle = '#7a5a38'; g.beginPath(); g.ellipse(44, 0, 3, 6, 0, 0, TAU); g.stroke();
    g.fillStyle = 'rgba(100,150,50,0.85)'; for (let i = 0; i < 6; i++) { poly(g, noisy(rng, 7, 4 + rng() * 5, 0.5).map(([a, b]) => [a - 30 + i * 12, b - 8 + rng() * 4])); g.fill(); }
  }));
  D.forest.push(mk(60, 50, (g) => { g.translate(30, 28); const rng = mulberry32(63);
    for (let i = 0; i < 6; i++) { const x = (rng() - 0.5) * 30, y = (rng() - 0.5) * 18, r = 3.5 + rng() * 5, glowy = rng() < 0.3; sh(g, x + 2, y + 3, r, r * 0.6, 0.4); g.fillStyle = glowy ? '#9be15d' : rng() < 0.5 ? '#c0502e' : '#d8c49a'; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); g.strokeStyle = 'rgba(30,16,8,0.6)'; g.lineWidth = 1; g.stroke(); g.fillStyle = 'rgba(255,245,220,0.7)'; for (let k = 0; k < 3; k++) { g.beginPath(); g.arc(x + (rng() - 0.5) * r, y + (rng() - 0.5) * r, 0.9, 0, TAU); g.fill(); } }
  }));
  D.forest.push(mk(80, 80, (g) => { g.translate(40, 40); const rng = mulberry32(67);
    sh(g, 3, 4, 26, 20, 0.35);
    for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + rng() * 0.3, l = 22 + rng() * 10; g.strokeStyle = i % 2 ? '#3a5e22' : '#4e7a2c'; g.lineWidth = 2.6; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(Math.cos(a + 0.25) * l * 0.6, Math.sin(a + 0.25) * l * 0.6, Math.cos(a) * l, Math.sin(a) * l); g.stroke();
      g.lineWidth = 1.3; for (let k = 3; k < 9; k++) { const t = k / 9, px = Math.cos(a) * l * t, py = Math.sin(a) * l * t, w = (1 - t) * 6 + 2; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(px, py); g.lineTo(px + Math.cos(a + s * 1.2) * w, py + Math.sin(a + s * 1.2) * w); g.stroke(); } } }
    g.fillStyle = '#2a3a18'; g.beginPath(); g.arc(0, 0, 3, 0, TAU); g.fill();
  }));
  D.forest.push(mk(70, 70, (g) => { g.translate(35, 35); const rng = mulberry32(69);
    sh(g, 4, 5, 22, 18, 0.4);
    g.strokeStyle = '#3a2614'; g.lineWidth = 4; for (let i = 0; i < 5; i++) { const a = rng() * TAU; g.beginPath(); g.moveTo(Math.cos(a) * 12, Math.sin(a) * 12); g.quadraticCurveTo(Math.cos(a + 0.3) * 20, Math.sin(a + 0.3) * 20, Math.cos(a) * 27, Math.sin(a) * 27); g.stroke(); }
    g.fillStyle = lg(g, -16, -16, 16, 16, [[0, '#7a5a38'], [1, '#3a2614']]); g.beginPath(); g.arc(0, 0, 16, 0, TAU); g.fill(); g.strokeStyle = '#1a1008'; g.lineWidth = 1.6; g.stroke();
    g.fillStyle = '#b89870'; g.beginPath(); g.arc(-1, -1, 12, 0, TAU); g.fill(); g.strokeStyle = 'rgba(90,60,30,0.7)'; g.lineWidth = 1; for (let r = 3; r < 12; r += 3) { g.beginPath(); g.arc(-1, -1, r, 0, TAU); g.stroke(); }
    g.fillStyle = 'rgba(90,140,50,0.9)'; poly(g, noisy(rng, 9, 8, 0.5).map(([a, b]) => [a + 7, b + 6])); g.fill();
  }));
  // 도시: 콘크리트 잔해+철근 · 차량 잔해 · 쓰러진 가로등 · 방호벽 조각
  D.city.push(mk(90, 70, (g) => { g.translate(45, 38); const rng = mulberry32(71);
    for (let i = 0; i < 6; i++) { const x = (rng() - 0.5) * 50, y = (rng() - 0.5) * 24, w = 10 + rng() * 16, h = 8 + rng() * 12, a = (rng() - 0.5) * 0.8; g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = 'rgba(0,0,0,0.4)'; g.fillRect(-w / 2 + 3, -h / 2 + 4, w, h); g.fillStyle = lg(g, -w / 2, -h / 2, w / 2, h / 2, [[0, '#8a8a8e'], [1, '#4a4a4e']]); g.fillRect(-w / 2, -h / 2, w, h); g.strokeStyle = '#222'; g.lineWidth = 1.2; g.strokeRect(-w / 2, -h / 2, w, h); g.restore(); }
    g.strokeStyle = '#6a4228'; g.lineWidth = 2; for (let i = 0; i < 4; i++) { const x = (rng() - 0.5) * 40, y = (rng() - 0.5) * 20; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rng() - 0.5) * 30, y - 8 - rng() * 12); g.stroke(); }
  }));
  D.city.push(mk(110, 70, (g) => { g.translate(55, 35);
    g.fillStyle = 'rgba(0,0,0,0.45)'; g.beginPath(); g.roundRect(-40, -18, 86, 42, 10); g.fill();
    g.fillStyle = lg(g, 0, -20, 0, 20, [[0, '#8a4a2a'], [0.5, '#6a3a22'], [1, '#3a2014']]); g.beginPath(); g.roundRect(-44, -20, 86, 40, 10); g.fill(); g.strokeStyle = '#1a0c06'; g.lineWidth = 2; g.stroke();
    g.fillStyle = '#1a1a1c'; g.beginPath(); g.roundRect(-22, -14, 34, 28, 5); g.fill();
    g.fillStyle = 'rgba(120,160,180,0.35)'; g.fillRect(-20, -12, 8, 24); g.fillRect(4, -12, 6, 24);
    g.fillStyle = 'rgba(200,110,50,0.5)'; for (let i = 0; i < 7; i++) { g.beginPath(); g.arc(-38 + i * 12, (i % 2 ? 14 : -14), 3 + (i % 3), 0, TAU); g.fill(); }
    g.fillStyle = '#111'; for (const [x, y] of [[-30, -22], [24, -22], [-30, 20], [24, 20]]) g.fillRect(x, y - 2, 12, 4);
  }));
  D.city.push(mk(110, 40, (g) => { g.translate(55, 20);
    g.strokeStyle = 'rgba(0,0,0,0.45)'; g.lineWidth = 6; g.beginPath(); g.moveTo(-44, 4); g.lineTo(36, 4); g.stroke();
    g.strokeStyle = '#4a5058'; g.lineWidth = 5; g.beginPath(); g.moveTo(-46, 0); g.lineTo(34, 0); g.stroke();
    g.strokeStyle = '#6a7078'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(-46, -1.5); g.lineTo(34, -1.5); g.stroke();
    g.fillStyle = '#2a2e32'; g.beginPath(); g.roundRect(30, -8, 18, 16, 4); g.fill(); g.fillStyle = '#c8b070'; g.fillRect(44, -5, 4, 10);
    g.fillStyle = 'rgba(220,230,240,0.5)'; for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(52 + (i % 2) * 4, -6 + i * 4, 1.5, 0, TAU); g.fill(); }
    g.fillStyle = '#3a3e44'; g.fillRect(-50, -6, 8, 12);
  }));
  D.city.push(mk(90, 50, (g) => { g.translate(45, 25);
    for (const [x, a] of [[-18, -0.15], [16, 0.25]]) { g.save(); g.translate(x, 0); g.rotate(a); g.fillStyle = 'rgba(0,0,0,0.4)'; g.fillRect(-15, -5, 34, 16); g.fillStyle = lg(g, 0, -8, 0, 8, [[0, '#b8b4aa'], [1, '#6a665e']]); g.fillRect(-17, -8, 34, 16); g.strokeStyle = '#2a2824'; g.lineWidth = 1.4; g.strokeRect(-17, -8, 34, 16); g.fillStyle = 'rgba(220,60,40,0.75)'; for (let k = -14; k < 14; k += 8) { g.beginPath(); g.moveTo(k, -8); g.lineTo(k + 4, -8); g.lineTo(k + 8, 8); g.lineTo(k + 4, 8); g.fill(); } g.restore(); }
  }));
  // 심연: 결정 무리 · 꿈틀대는 촉수 · 공허 웅덩이 · 흑요석 첨탑
  D.abyss.push(mk(70, 80, (g) => { g.translate(35, 52); const rng = mulberry32(81);
    sh(g, 4, 4, 24, 9, 0.45);
    for (let i = 0; i < 6; i++) { const x = (rng() - 0.5) * 34, h = 14 + rng() * 26, w = 4 + rng() * 4, a = (rng() - 0.5) * 0.6; g.save(); g.translate(x, 0); g.rotate(a); g.fillStyle = lg(g, -w, 0, w, 0, [[0, '#2a1838'], [0.5, '#c080ff'], [1, '#160c20']]); poly(g, [[-w, 0], [0, -h], [w, 0], [0, 4]]); g.fill(); g.strokeStyle = 'rgba(240,210,255,0.7)'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(0, -h); g.lineTo(0, 3); g.stroke(); g.restore(); }
  }));
  D.abyss.push(mk(80, 80, (g) => { g.translate(40, 40); const rng = mulberry32(83);
    for (let i = 0; i < 4; i++) { let a = rng() * TAU, x = 0, y = 0, w = 6; for (let k = 0; k < 7; k++) { const nx = x + Math.cos(a) * 5, ny = y + Math.sin(a) * 5; g.strokeStyle = 'rgba(0,0,0,0.4)'; g.lineWidth = w + 1.5; g.beginPath(); g.moveTo(x + 1, y + 2); g.lineTo(nx + 1, ny + 2); g.stroke(); g.strokeStyle = k % 2 ? '#4a2058' : '#5a2a6a'; g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke(); x = nx; y = ny; a += (rng() - 0.5) * 1.2; w = Math.max(1, w - 0.8); } g.fillStyle = '#ff7ad0'; g.beginPath(); g.arc(x, y, 1.6, 0, TAU); g.fill(); }
    g.fillStyle = '#2a1030'; g.beginPath(); g.arc(0, 0, 6, 0, TAU); g.fill();
  }));
  D.abyss.push(mk(80, 60, (g) => { g.translate(40, 30); const rng = mulberry32(87);
    g.fillStyle = '#0a0610'; poly(g, noisy(rng, 14, 28, 0.3).map(([a, b]) => [a, b * 0.62])); g.fill();
    g.fillStyle = rg(g, 0, 0, 2, 24, [[0, 'rgba(0,0,0,1)'], [0.7, 'rgba(40,10,60,0.9)'], [1, 'rgba(120,60,170,0.5)']]); poly(g, noisy(rng, 14, 24, 0.25).map(([a, b]) => [a, b * 0.6])); g.fill();
    g.strokeStyle = 'rgba(194,122,255,0.55)'; g.lineWidth = 1.4; g.beginPath(); g.ellipse(0, 0, 22, 13, 0, 0, TAU); g.stroke();
  }));
  D.abyss.push(SPR.decor[4]);
}

// 영토 색조: 영토당 4×4 픽셀 저해상도 캔버스를 확대해 그려 경계가 넓게 번지게 한다 (1초마다 갱신)
function drawTerritoryTint(c) {
  const R = 4;
  const N = NAVWIN / SECT; // 길찾기 창 안만 (32×32 영토)
  if (!G.tintCv) { G.tintCv = document.createElement('canvas'); G.tintCv.width = G.tintCv.height = N * R; G.tintT = 0; }
  if (G.t >= G.tintT || G.tintW !== NWX + ',' + NWY) {
    G.tintT = G.t + 1; G.tintW = NWX + ',' + NWY; const g = G.tintCv.getContext('2d'); g.clearRect(0, 0, N * R, N * R);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const wx = NWX + x * SECT, wy = NWY + y * SECT; if (wx < 0 || wy < 0 || wx >= WORLD || wy >= WORLD) continue; const s = S.sectors[sectorIdx(wx, wy)]; if (!s || s.owner === 'sea' || s.owner === 'neutral') continue; g.fillStyle = s.owner === 'player' ? 'rgba(80,150,230,0.07)' : `rgba(120,10,0,${0.025 + s.threat / 1400})`; g.fillRect(x * R, y * R, R, R); }
  }
  c.imageSmoothingEnabled = true; c.drawImage(G.tintCv, NWX, NWY, NAVWIN, NAVWIN);
}
