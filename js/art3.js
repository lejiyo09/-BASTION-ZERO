'use strict';
// ============================================================
// 아트 3 — 세부 묘사를 높인 구조물: 얼음 첨탑(고드름) · 심연 결정 · 중계탑 3종 · 무너진 송신탑 · 균열 비석
// 면 분할 음영(빛: 좌상단) · 가장자리 하이라이트 · 받침/부품 디테일
// ============================================================
// 다면체 결정 하나: 왼쪽 면(밝음)·오른쪽 면(어두움)·중앙 능선
function facetShard(g, x, y, w, h, lean, C, small) {
  const tx = x + lean, ty = y - h, mx = x + w * 0.12;
  // 그림자 (오른쪽 아래로)
  g.fillStyle = C.shadow; poly(g, [[x - w, y], [x + w, y], [x + w * 0.6 + h * 0.35, y + h * 0.16], [x - w * 0.2 + h * 0.25, y + h * 0.12]]); g.fill();
  // 왼쪽 면
  g.fillStyle = lg(g, x - w, ty, mx, y, [[0, C.lit0], [1, C.lit1]]); poly(g, [[x - w, y], [tx, ty], [mx, y + 2]]); g.fill();
  // 오른쪽 면
  g.fillStyle = lg(g, mx, ty, x + w, y, [[0, C.dark0], [1, C.dark1]]); poly(g, [[mx, y + 2], [tx, ty], [x + w, y]]); g.fill();
  // 내부 굴절 줄
  g.strokeStyle = C.inner; g.lineWidth = 1; g.beginPath(); g.moveTo(tx - lean * 0.2, ty + h * 0.15); g.lineTo(x - w * 0.35, y - h * 0.15); g.stroke();
  g.beginPath(); g.moveTo(tx + w * 0.1, ty + h * 0.3); g.lineTo(x + w * 0.45, y - h * 0.1); g.stroke();
  // 능선 하이라이트 + 외곽선
  g.strokeStyle = C.edge; g.lineWidth = 1.4; g.beginPath(); g.moveTo(tx, ty); g.lineTo(mx, y + 2); g.stroke();
  g.strokeStyle = C.line; g.lineWidth = 1.2; poly(g, [[x - w, y], [tx, ty], [x + w, y]]); g.stroke();
  if (!small) { g.fillStyle = C.tip; g.beginPath(); g.arc(tx, ty + 2, 1.3, 0, TAU); g.fill(); }
}
const ICE_C = { shadow: 'rgba(40,70,100,0.28)', lit0: '#ffffff', lit1: '#a8dcf2', dark0: '#7cc2e0', dark1: '#2e6a8e', inner: 'rgba(255,255,255,0.55)', edge: 'rgba(255,255,255,0.95)', line: '#24557a', tip: '#ffffff' };
const VOID_C = { shadow: 'rgba(0,0,0,0.45)', lit0: '#f0c8ff', lit1: '#9a50e0', dark0: '#6a2aa8', dark1: '#1e0c30', inner: 'rgba(255,210,255,0.5)', edge: 'rgba(255,230,255,0.9)', line: '#14081e', tip: '#ffe8ff' };
function shardCluster(seed, C, wSz, hSz, n, base) {
  return mk(wSz, hSz, (g) => {
    const rng = mulberry32(seed); g.translate(wSz / 2, base);
    const shards = [];
    for (let i = 0; i < n; i++) { const a = (i / n - 0.5) * 1.6 + (rng() - 0.5) * 0.3, d = rng() * wSz * 0.2; shards.push({ x: Math.sin(a) * wSz * 0.24 + (rng() - 0.5) * d, y: (rng() - 0.5) * 12 + (i % 2 ? 4 : -2), w: 9 + rng() * 9, h: hSz * (0.26 + rng() * 0.4) * (1 - Math.abs(a) * 0.35), lean: (Math.sin(a) * 10) + (rng() - 0.5) * 6 }); }
    shards.sort((a, b) => a.y - b.y);
    // 바닥: 서리/결정 가루
    g.fillStyle = C === ICE_C ? 'rgba(235,248,255,0.85)' : 'rgba(60,20,90,0.7)'; poly(g, noisy(rng, 16, wSz * 0.32, 0.3).map(([a, b]) => [a, b * 0.34 + 4])); g.fill();
    for (const s of shards) facetShard(g, s.x, s.y, s.w, s.h, s.lean, C);
    // 밑동 조각 · 반짝임
    for (let i = 0; i < 4; i++) { const x = (rng() - 0.5) * wSz * 0.55, y = 5 + (rng() - 0.3) * 8; facetShard(g, x, y, 3 + rng() * 3, 6 + rng() * 7, (rng() - 0.5) * 3, C, true); }
    if (C === ICE_C) { g.fillStyle = 'rgba(255,255,255,0.95)'; for (let i = 0; i < 2; i++) { const x = (rng() - 0.5) * wSz * 0.4, y = -hSz * 0.2 - rng() * hSz * 0.25; g.fillRect(x - 0.5, y - 3, 1, 6); g.fillRect(x - 3, y - 0.5, 6, 1); } }
  });
}
function spireSprite(seed) { return shardCluster(seed, ICE_C, 100, 120, 6, 82); }
function crystalSprite(seed) { return shardCluster(seed, VOID_C, 100, 110, 5, 74); }

// ---------- 중계탑 ----------
function relayTower(cols, top) {
  return mk(220, 290, (g) => {
    g.translate(110, 220);
    g.fillStyle = 'rgba(0,0,0,0.42)'; ell(g, 16, 12, 94, 34); g.fill();
    // 육각 받침 (윗면 + 앞쪽 옆면)
    const hex = []; for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; hex.push([Math.cos(a) * 82, Math.sin(a) * 30]); }
    g.fillStyle = cols.side; poly(g, [hex[0], hex[1], hex[2], hex[3], [hex[3][0], hex[3][1] + 12], [hex[2][0], hex[2][1] + 12], [hex[1][0], hex[1][1] + 12], [hex[0][0], hex[0][1] + 12]]); g.fill();
    g.strokeStyle = '#0c0c0c'; g.lineWidth = 2; g.stroke();
    g.fillStyle = lg(g, -80, -30, 80, 30, [[0, cols.top0], [1, cols.top1]]); poly(g, hex); g.fill(); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.12)'; g.lineWidth = 1; poly(g, hex.map(([x, y]) => [x * 0.78, y * 0.78])); g.stroke();
    // 받침 위 장치함·케이블
    for (const s of [-1, 1]) { g.fillStyle = cols.side; g.fillRect(s * 52 - 10, -10, 20, 14); g.fillStyle = cols.top0; g.fillRect(s * 52 - 10, -14, 20, 6); g.strokeStyle = '#111'; g.lineWidth = 1.2; g.strokeRect(s * 52 - 10, -14, 20, 18); g.fillStyle = cols.light; g.fillRect(s * 52 - 4, -7, 3, 3);
      g.strokeStyle = '#1a1a1a'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(s * 42, -4); g.quadraticCurveTo(s * 28, 8, s * 16, -6); g.stroke(); }
    // 지지대
    g.strokeStyle = cols.strut; g.lineWidth = 5; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 38, 4); g.lineTo(s * 12, -74); g.stroke(); }
    g.strokeStyle = 'rgba(255,255,255,0.18)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(-38, 2); g.lineTo(-12, -76); g.stroke();
    // 주탑: 좌(밝)/우(어두) 두 면
    const T = (yy) => 22 - (yy / -150) * 10; // 높이별 반폭
    g.fillStyle = lg(g, -24, 0, 0, 0, [[0, cols.mast1], [1, cols.mast0]]); poly(g, [[-24, 0], [-12, -150], [0, -150], [0, 2]]); g.fill();
    g.fillStyle = lg(g, 0, 0, 24, 0, [[0, cols.mast2], [1, cols.mast3]]); poly(g, [[0, 2], [0, -150], [12, -150], [24, 0]]); g.fill();
    g.strokeStyle = '#0e0e0e'; g.lineWidth = 2; poly(g, [[-24, 0], [-12, -150], [12, -150], [24, 0]]); g.stroke();
    // 마디 · 패널 · 리벳
    for (let i = 0; i < 6; i++) { const y = -10 - i * 24, w = T(y); g.fillStyle = '#c8913a'; g.fillRect(-w - 2, y - 3, w * 2 + 4, 5); g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(-w - 2, y + 2, w * 2 + 4, 2); rivet(g, -w + 3, y - 0.5, 1.4); rivet(g, w - 3, y - 0.5, 1.4); }
    g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 1; for (let i = 0; i < 5; i++) { const y = -22 - i * 24; g.beginPath(); g.moveTo(-T(y) + 4, y + 8); g.lineTo(T(y) - 4, y - 8); g.stroke(); }
    // 신호등
    for (let i = 0; i < 3; i++) { const y = -46 - i * 40; g.fillStyle = cols.light; g.beginPath(); g.arc(-T(y) + 4, y, 2.2, 0, TAU); g.fill(); g.fillStyle = 'rgba(255,255,255,0.7)'; g.beginPath(); g.arc(-T(y) + 3.4, y - 0.6, 0.8, 0, TAU); g.fill(); }
    // 꼭대기 받침
    g.fillStyle = cols.top1; g.beginPath(); g.ellipse(0, -150, 18, 6, 0, 0, TAU); g.fill(); g.strokeStyle = '#111'; g.lineWidth = 1.5; g.stroke();
    top(g);
  });
}
function buildArt3() {
  SPR.relay = {
    city: relayTower({ side: '#26262a', top0: '#5a5a60', top1: '#2e2e34', strut: '#3a3a40', mast0: '#9a9aa2', mast1: '#5a5a62', mast2: '#4a4a52', mast3: '#26262c', light: '#ffd36a' }, g => {
      // 접시 안테나
      g.strokeStyle = '#2a2a2e'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, -150); g.lineTo(0, -166); g.stroke();
      g.fillStyle = lg(g, -34, -190, 34, -160, [[0, '#d8dce0'], [1, '#6a7076']]); g.beginPath(); g.ellipse(0, -176, 34, 14, -0.25, Math.PI, 0); g.closePath(); g.fill(); g.strokeStyle = '#1a1c1e'; g.lineWidth = 2; g.stroke();
      g.strokeStyle = '#4a4e52'; g.lineWidth = 1.5; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 28, -178 + s * 7); g.lineTo(0, -200); g.stroke(); }
      g.fillStyle = '#ffd36a'; g.beginPath(); g.arc(0, -201, 4.5, 0, TAU); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(-1, -202, 1.5, 0, TAU); g.fill();
    }),
    forest: relayTower({ side: '#1e2616', top0: '#4a5a34', top1: '#26301a', strut: '#3a2a18', mast0: '#8aa85a', mast1: '#4e6a30', mast2: '#3e5426', mast3: '#1e2a12', light: '#c8ff7a' }, g => {
      // 뿌리에 감긴 생체 구체
      g.strokeStyle = '#4a3420'; g.lineWidth = 3; for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; g.beginPath(); g.moveTo(Math.cos(a) * 14, -150); g.quadraticCurveTo(Math.cos(a) * 30, -164, Math.cos(a + 0.6) * 20, -184); g.stroke(); }
      g.fillStyle = rg(g, -6, -168, 2, 26, [[0, '#f4ffc8'], [0.45, '#9be15d'], [1, '#2a4a10']]); g.beginPath(); g.arc(0, -164, 24, 0, TAU); g.fill(); g.strokeStyle = '#1a2a0a'; g.lineWidth = 2; g.stroke();
      g.strokeStyle = 'rgba(40,70,20,0.6)'; g.lineWidth = 1.2; for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(0, -164, 8 + i * 4, -0.6 + i, 0.8 + i); g.stroke(); }
      g.fillStyle = 'rgba(255,255,255,0.75)'; g.beginPath(); g.ellipse(-8, -174, 6, 3, -0.5, 0, TAU); g.fill();
      g.fillStyle = '#5a8a2a'; for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; g.beginPath(); g.ellipse(Math.cos(a) * 24, -164 + Math.sin(a) * 24, 5, 2.5, a, 0, TAU); g.fill(); }
    }),
    snow: relayTower({ side: '#34424e', top0: '#9aaab6', top1: '#4a5a68', strut: '#4a5a68', mast0: '#e8f2fa', mast1: '#9ab0c0', mast2: '#7a90a2', mast3: '#3a4c5c', light: '#7fe0ff' }, g => {
      // 관측 돔 + 안테나 + 눈 덮개
      g.fillStyle = lg(g, -30, -184, 30, -150, [[0, '#ffffff'], [1, '#9ab8cc']]); g.beginPath(); g.arc(0, -152, 30, Math.PI, 0); g.closePath(); g.fill(); g.strokeStyle = '#24323e'; g.lineWidth = 2.5; g.stroke();
      g.fillStyle = 'rgba(30,60,90,0.85)'; g.beginPath(); g.arc(0, -152, 30, Math.PI * 1.2, Math.PI * 1.55); g.lineTo(0, -152); g.closePath(); g.fill();
      g.fillStyle = 'rgba(127,224,255,0.6)'; g.fillRect(-20, -166, 7, 3);
      g.strokeStyle = '#34424e'; g.lineWidth = 2; g.beginPath(); g.moveTo(10, -178); g.lineTo(28, -206); g.stroke(); g.fillStyle = '#7fe0ff'; g.beginPath(); g.arc(28, -207, 3.5, 0, TAU); g.fill();
      g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(-6, -180, 18, 5, -0.15, 0, TAU); g.fill();
      g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = 1.5; for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(i * 9, -150); g.lineTo(i * 9 + 1, -142 - Math.abs(i)); g.stroke(); }
    }),
  };
  // 무너진 송신탑: 3면 격자 철골, 꺾인 상단, 늘어진 케이블, 녹
  SPR.lm.tower = mk(240, 260, (g) => {
    g.translate(110, 214);
    g.fillStyle = 'rgba(0,0,0,0.42)'; ell(g, 34, 2, 96, 28); g.fill();
    const legL = (t) => [-52 + t * 40, -t * 150], legR = (t) => [52 - t * 40, -t * 150], legM = (t) => [8 - t * 4, 10 - t * 156];
    const beam = (a, b, w, col) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); };
    // 뒤 다리 + 가새
    for (let i = 0; i < 6; i++) { const t0 = i / 6, t1 = (i + 1) / 6; beam(legR(t0), legM(t1), 1.6, '#3a3a3e'); beam(legM(t0), legR(t1), 1.6, '#3a3a3e'); }
    beam(legR(0), legR(1), 4.5, '#3e3e44'); beam(legM(0), legM(1), 4, '#4a4a50');
    // 앞 다리 + 가새
    for (let i = 0; i < 6; i++) { const t0 = i / 6, t1 = (i + 1) / 6; beam(legL(t0), legM(t1), 2, '#5a5a60'); beam(legM(t0), legL(t1), 2, '#5a5a60'); beam(legL(t1), legR(t1), 2.2, '#4e4e54'); }
    beam(legL(0), legL(1), 5.5, '#6a6a70'); g.strokeStyle = 'rgba(255,255,255,0.22)'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(legL(0)[0] - 1.5, 0); g.lineTo(legL(1)[0] - 1.5, -150); g.stroke();
    // 녹 얼룩
    g.fillStyle = 'rgba(160,80,30,0.5)'; for (const t of [0.1, 0.34, 0.6, 0.8]) { const [x, y] = legL(t); g.beginPath(); g.arc(x, y, 3.5, 0, TAU); g.fill(); }
    // 꺾인 상단부 (옆으로 쓰러짐)
    g.save(); g.translate(legM(1)[0], -150); g.rotate(1.05);
    for (let i = 0; i < 3; i++) { const y = -i * 22; beam([-10, y], [10, y - 22], 1.6, '#5a5a60'); beam([10, y], [-10, y - 22], 1.6, '#5a5a60'); beam([-10, y - 22], [10, y - 22], 2, '#4e4e54'); }
    beam([-10, 0], [-8, -66], 4, '#6a6a70'); beam([10, 0], [8, -66], 4, '#55555a');
    g.fillStyle = '#c8913a'; g.beginPath(); g.arc(0, -72, 6, 0, TAU); g.fill(); g.strokeStyle = '#3a2a10'; g.lineWidth = 1.2; g.stroke();
    g.restore();
    // 꺾인 지점의 찢긴 철판
    g.fillStyle = '#7a7a80'; poly(g, [[-6, -146], [6, -158], [14, -144], [2, -140]]); g.fill(); g.strokeStyle = '#1a1a1e'; g.lineWidth = 1; g.stroke();
    // 늘어진 케이블
    g.strokeStyle = '#121212'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(-30, -60); g.quadraticCurveTo(-70, -10, -96, 2); g.stroke(); g.beginPath(); g.moveTo(-20, -100); g.quadraticCurveTo(-60, -40, -80, -6); g.stroke();
    // 받침 콘크리트 · 잔해
    for (const [x, y] of [legL(0), legR(0), legM(0)]) { g.fillStyle = '#5a5650'; g.fillRect(x - 9, y - 3, 18, 9); g.fillStyle = '#7a766e'; g.fillRect(x - 9, y - 6, 18, 4); g.strokeStyle = '#1a1816'; g.lineWidth = 1; g.strokeRect(x - 9, y - 6, 18, 12); }
    const rng = mulberry32(919); for (let i = 0; i < 8; i++) { const x = 40 + rng() * 70, y = -6 + rng() * 22, s = 3 + rng() * 6; g.fillStyle = 'rgba(0,0,0,0.4)'; g.fillRect(x + 2, y + 2, s * 2, s); g.fillStyle = rng() < 0.5 ? '#5a5a60' : '#6a4a30'; g.fillRect(x, y, s * 2, s); }
  });
  // 균열 비석: 깎인 면 · 금 · 빛나는 룬 · 주변 파편
  SPR.lm.monolith = mk(170, 230, (g) => {
    g.translate(85, 180); const rng = mulberry32(431);
    g.fillStyle = 'rgba(0,0,0,0.5)'; ell(g, 20, 6, 62, 18); g.fill();
    g.fillStyle = 'rgba(194,122,255,0.18)'; ell(g, 0, 2, 54, 14); g.fill();
    const L = [[-36, 0], [-30, -150], [-6, -164]], R = [[-6, -164], [26, -156], [36, 0]];
    g.fillStyle = lg(g, -36, 0, -6, 0, [[0, '#4a3c5c'], [1, '#2e2440']]); poly(g, [[-36, 0], [-30, -150], [-6, -164], [-2, 4]]); g.fill();
    g.fillStyle = lg(g, -2, 0, 36, 0, [[0, '#1e1628'], [1, '#0c0812']]); poly(g, [[-2, 4], [-6, -164], [26, -156], [36, 0]]); g.fill();
    g.strokeStyle = '#06040a'; g.lineWidth = 2.5; poly(g, [...L, ...R.slice(1)]); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.18)'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(-6, -164); g.lineTo(-2, 4); g.stroke();
    // 금
    g.strokeStyle = '#05030a'; g.lineWidth = 2; g.beginPath(); g.moveTo(26, -156); g.lineTo(14, -120); g.lineTo(22, -96); g.lineTo(10, -60); g.stroke();
    g.strokeStyle = 'rgba(214,160,255,0.75)'; g.lineWidth = 0.8; g.stroke();
    // 룬
    g.strokeStyle = 'rgba(214,160,255,0.95)'; g.lineWidth = 1.8;
    for (let i = 0; i < 6; i++) { const y = -136 + i * 22, x = -20 + i * 0.8; g.beginPath(); g.moveTo(x - 6, y); g.lineTo(x + 4, y - 5); g.lineTo(x + 8, y + 3); if (i % 2) { g.moveTo(x - 2, y + 6); g.lineTo(x + 6, y + 6); } g.stroke(); }
    // 파편
    for (let i = 0; i < 7; i++) { const a = rng() * TAU, d = 44 + rng() * 22, x = Math.cos(a) * d, y = Math.sin(a) * d * 0.3 + 4; facetShard(g, x, y, 3 + rng() * 3, 6 + rng() * 9, (rng() - 0.5) * 4, VOID_C, true); }
  });
  SPR.lm.spires = shardCluster(901, ICE_C, 130, 150, 8, 104);
  SPR.lm.skull = skullLandmark();
  SPR.lm.colossus = colossusLandmark();
  SPR.lm.wreck = wreckLandmark();
  SPR.lm.forge = forgeLandmark();
  SPR.lm.deadtree = deadtreeLandmark();
}

// ---------- 거대 짐승 두개골 (화산 랜드마크) ----------
// 위에서 비스듬히 본 시점. 주둥이가 아래(남쪽)를 향하고 아래턱은 재에 반쯤 묻혀 있다.
function skullLandmark() {
  return mk(340, 290, (g) => {
    const rng = mulberry32(6061); g.translate(170, 136);
    // 그림자 · 재 둔덕
    g.fillStyle = 'rgba(0,0,0,0.45)'; ell(g, 16, 40, 150, 70); g.fill();
    g.save(); g.translate(0, 70); g.scale(1, 0.42);
    g.fillStyle = rg(g, 0, 0, 20, 140, [[0, 'rgba(70,60,52,0.95)'], [0.6, 'rgba(48,40,34,0.8)'], [1, 'rgba(30,24,20,0)']]); g.beginPath(); g.arc(0, 0, 140, 0, TAU); g.fill();
    g.fillStyle = rg(g, -14, -20, 4, 100, [[0, 'rgba(150,138,124,0.35)'], [1, 'rgba(150,138,124,0)']]); g.beginPath(); g.arc(-14, -20, 100, 0, TAU); g.fill();
    g.restore();
    // 묻힌 아래턱: 둥근 턱뼈 끝이 재 밖으로 드러남
    for (const s2 of [-1, 1]) {
      const jaw = new Path2D(); jaw.moveTo(s2 * 46, 70); jaw.bezierCurveTo(s2 * 76, 62, s2 * 104, 70, s2 * 118, 90); jaw.bezierCurveTo(s2 * 120, 98, s2 * 110, 102, s2 * 104, 96); jaw.bezierCurveTo(s2 * 92, 84, s2 * 72, 82, s2 * 48, 90); jaw.closePath();
      g.save(); g.translate(3, 5); g.fillStyle = 'rgba(0,0,0,0.4)'; g.fill(jaw); g.restore();
      g.fillStyle = lg(g, 0, 62, 0, 100, [[0, '#e0d2b2'], [0.6, '#a89474'], [1, '#5e4e3a']]); g.fill(jaw);
      g.strokeStyle = '#2a2016'; g.lineWidth = 1.8; g.stroke(jaw);
      g.strokeStyle = 'rgba(255,248,230,0.55)'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(s2 * 52, 71); g.bezierCurveTo(s2 * 78, 65, s2 * 102, 72, s2 * 114, 88); g.stroke();
      for (let k = 0; k < 3; k++) { const x = s2 * (66 + k * 13), y = 70 + k * 2.5; g.fillStyle = lg(g, x, y - 12, x, y, [[0, '#fff2d8'], [1, '#a8946c']]); poly(g, [[x - 3.5, y], [x + s2 * 1, y - 12 + k], [x + 3.5, y]]); g.fill(); g.strokeStyle = '#3a2e20'; g.lineWidth = 1; g.stroke(); }
      // 재가 덮은 안쪽 끝
      g.fillStyle = rg(g, s2 * 50, 88, 2, 22, [[0, 'rgba(62,54,46,0.95)'], [1, 'rgba(62,54,46,0)']]); g.beginPath(); g.arc(s2 * 50, 88, 22, 0, TAU); g.fill();
    }
    // 뿔 (두개골 뒤에서 뻗어 나옴 — 먼저 그린다)
    const horn = (s, broken) => {
      const pts = []; for (let i = 0; i <= 14; i++) { const t = i / 14; pts.push([s * (60 + 104 * t - 18 * t * t), -62 - 54 * Math.sin(t * 2.3) + t * 6]); }
      const n = broken ? 11 : 14;
      for (let i = 0; i < n; i++) {
        const [x0, y0] = pts[i], [x1, y1] = pts[i + 1], w = 17 * (1 - i / 15) + 2.5;
        g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = w + 4; g.beginPath(); g.moveTo(x0 + 4, y0 + 6); g.lineTo(x1 + 4, y1 + 6); g.stroke();
      }
      for (let i = 0; i < n; i++) {
        const [x0, y0] = pts[i], [x1, y1] = pts[i + 1], w = 17 * (1 - i / 15) + 2.5, t = i / 14;
        const c0 = Math.round(52 + t * 120), c1 = Math.round(40 + t * 104), c2 = Math.round(30 + t * 80);
        g.strokeStyle = `rgb(${c0},${c1},${c2})`; g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
        g.strokeStyle = `rgba(255,240,210,${0.12 + t * 0.2})`; g.lineWidth = Math.max(1, w * 0.22); g.beginPath(); g.moveTo(x0 - s * w * 0.2, y0 - w * 0.25); g.lineTo(x1 - s * w * 0.2, y1 - w * 0.25); g.stroke();
        if (i % 2 === 0 && i < n - 1) { const a = Math.atan2(y1 - y0, x1 - x0) + Math.PI / 2; g.strokeStyle = 'rgba(20,12,6,0.45)'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(x0 + Math.cos(a) * w * 0.5, y0 + Math.sin(a) * w * 0.5); g.lineTo(x0 - Math.cos(a) * w * 0.5, y0 - Math.sin(a) * w * 0.5); g.stroke(); }
      }
      if (broken) { const [x, y] = pts[n]; g.fillStyle = '#c8b898'; poly(g, [[x - 5, y - 4], [x + 3, y - 7], [x + 6, y + 2], [x - 2, y + 5]]); g.fill(); g.fillStyle = '#4a3a2a'; g.beginPath(); g.arc(x, y - 1, 2.4, 0, TAU); g.fill(); }
    };
    horn(-1, false); horn(1, true);
    // 두개골 외곽
    const skull = new Path2D();
    skull.moveTo(0, -104);
    skull.bezierCurveTo(56, -106, 92, -78, 98, -34);   // 뒤통수 → 광대
    skull.bezierCurveTo(102, -6, 84, 12, 62, 26);       // 광대 아래
    skull.bezierCurveTo(52, 44, 46, 64, 36, 80);        // 주둥이 옆
    skull.bezierCurveTo(24, 94, -24, 94, -36, 80);      // 주둥이 끝
    skull.bezierCurveTo(-46, 64, -52, 44, -62, 26);
    skull.bezierCurveTo(-84, 12, -102, -6, -98, -34);
    skull.bezierCurveTo(-92, -78, -56, -106, 0, -104);
    g.save(); g.translate(6, 9); g.fillStyle = 'rgba(0,0,0,0.4)'; g.fill(skull); g.restore();
    g.fillStyle = lg(g, -90, -100, 80, 90, [[0, '#efe4ca'], [0.45, '#c8b896'], [1, '#6e5e46']]); g.fill(skull);
    g.save(); g.clip(skull);
    // 가장자리 음영 · 질감
    g.fillStyle = rg(g, -14, -30, 30, 130, [[0, 'rgba(0,0,0,0)'], [0.7, 'rgba(40,28,16,0.05)'], [1, 'rgba(40,28,16,0.55)']]); g.fillRect(-120, -120, 240, 230);
    for (let i = 0; i < 260; i++) { const x = (rng() - 0.5) * 200, y = -104 + rng() * 196; g.fillStyle = rng() < 0.6 ? 'rgba(90,70,48,0.22)' : 'rgba(255,250,235,0.25)'; g.fillRect(x, y, 1 + rng() * 2, 1 + rng() * 1.5); }
    for (let i = 0; i < 7; i++) { const x = (rng() - 0.5) * 150, y = -80 + rng() * 140, r = 8 + rng() * 22; g.fillStyle = rg(g, x, y, 0, r, [[0, 'rgba(110,80,46,0.28)'], [1, 'rgba(0,0,0,0)']]); g.fillRect(x - r, y - r, r * 2, r * 2); }
    // 아래쪽 그을음 (용암 지대의 열)
    g.fillStyle = lg(g, 0, 30, 0, 96, [[0, 'rgba(20,12,8,0)'], [1, 'rgba(20,12,8,0.5)']]); g.fillRect(-120, 30, 240, 70);
    // 정수리 능선
    g.strokeStyle = 'rgba(70,54,36,0.55)'; g.lineWidth = 5; g.beginPath(); g.moveTo(0, -104); g.bezierCurveTo(-3, -80, 3, -60, 0, -36); g.stroke();
    g.strokeStyle = 'rgba(255,248,230,0.55)'; g.lineWidth = 2; g.beginPath(); g.moveTo(-2.5, -102); g.bezierCurveTo(-5, -80, 1, -60, -2.5, -38); g.stroke();
    // 봉합선
    g.strokeStyle = 'rgba(60,44,28,0.55)'; g.lineWidth = 1.2;
    for (const s of [-1, 1]) { g.beginPath(); let x = 0, y = -70; g.moveTo(x, y); for (let k = 0; k < 9; k++) { x += s * 8; y += (k % 2 ? -4 : 4) + 1.6; g.lineTo(x, y); } g.stroke(); }
    g.restore();
    // 눈썹뼈 + 눈구멍
    for (const s of [-1, 1]) {
      const ex = s * 42, ey = -26;
      g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.ellipse(ex + 2, ey + 4, 31, 23, s * 0.35, 0, TAU); g.fill();
      const sock = new Path2D(); sock.moveTo(ex - s * 26, ey - 6); sock.bezierCurveTo(ex - s * 18, ey - 24, ex + s * 20, ey - 22, ex + s * 28, ey + 2); sock.bezierCurveTo(ex + s * 24, ey + 20, ex - s * 4, ey + 24, ex - s * 18, ey + 14); sock.closePath();
      g.fillStyle = rg(g, ex + s * 2, ey + 2, 2, 30, [[0, '#000000'], [0.55, '#0e0805'], [1, '#3a2a1a']]); g.fill(sock);
      g.save(); g.clip(sock); g.globalCompositeOperation = 'lighter'; g.fillStyle = rg(g, ex + s * 4, ey + 6, 0, 14, [[0, 'rgba(255,90,30,0.5)'], [1, 'rgba(255,60,20,0)']]); g.fillRect(ex - 30, ey - 30, 60, 60); g.restore();
      g.strokeStyle = 'rgba(255,245,220,0.5)'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(ex + s * 24, ey + 8); g.bezierCurveTo(ex + s * 16, ey + 22, ex - s * 4, ey + 22, ex - s * 16, ey + 14); g.stroke();
      g.strokeStyle = '#2a1e12'; g.lineWidth = 1.6; g.stroke(sock);
      // 눈썹뼈
      g.strokeStyle = 'rgba(60,44,28,0.6)'; g.lineWidth = 8; g.beginPath(); g.moveTo(ex - s * 28, ey - 10); g.bezierCurveTo(ex - s * 16, ey - 32, ex + s * 20, ey - 30, ex + s * 32, ey - 4); g.stroke();
      g.strokeStyle = '#e8dcc0'; g.lineWidth = 6; g.beginPath(); g.moveTo(ex - s * 28, ey - 13); g.bezierCurveTo(ex - s * 16, ey - 35, ex + s * 20, ey - 33, ex + s * 32, ey - 7); g.stroke();
      g.strokeStyle = 'rgba(255,255,250,0.7)'; g.lineWidth = 2; g.beginPath(); g.moveTo(ex - s * 24, ey - 18); g.bezierCurveTo(ex - s * 14, ey - 36, ex + s * 14, ey - 35, ex + s * 26, ey - 16); g.stroke();
      // 광대 아래 구멍
      g.fillStyle = 'rgba(20,12,6,0.75)'; g.beginPath(); g.ellipse(s * 70, 6, 9, 14, s * -0.5, 0, TAU); g.fill();
    }
    // 콧구멍 (주둥이 위쪽 하트형 구멍)
    for (const s of [-1, 1]) { g.fillStyle = rg(g, s * 9, 44, 1, 14, [[0, '#000'], [1, '#2a1e12']]); g.beginPath(); g.moveTo(0, 32); g.bezierCurveTo(s * 18, 28, s * 20, 50, s * 4, 60); g.lineTo(0, 54); g.closePath(); g.fill(); }
    g.strokeStyle = 'rgba(255,245,220,0.45)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(-16, 54); g.quadraticCurveTo(0, 66, 16, 54); g.stroke();
    // 윗니 (주둥이 둘레) — 송곳니 2개 크게, 일부 부러짐
    const teeth = [[-34, 76, 7, 13], [-26, 84, 6, 10], [-18, 88, 7, 26, 1], [-8, 91, 5, 9], [0, 92, 5, 8, 0, 1], [8, 91, 5, 9], [18, 88, 7, 26, 1], [26, 84, 6, 6, 0, 1], [34, 76, 7, 12]];
    for (const [x, y, w, h, fang, br] of teeth) {
      const hh = br ? h * 0.5 : h;
      g.fillStyle = 'rgba(0,0,0,0.35)'; poly(g, [[x - w + 2, y + 2], [x + 3, y + hh + 4], [x + w + 2, y + 2]]); g.fill();
      g.fillStyle = lg(g, x - w, y, x + w, y + hh, [[0, '#fff6dc'], [0.6, '#d8c49a'], [1, '#8a744e']]);
      if (br) poly(g, [[x - w, y], [x - w * 0.5, y + hh], [x + w * 0.4, y + hh - 2], [x + w, y]]); else poly(g, [[x - w, y], [x + (fang ? (x < 0 ? 2 : -2) : 0), y + hh], [x + w, y]]);
      g.fill(); g.strokeStyle = '#3a2c1a'; g.lineWidth = 1.1; g.stroke();
      if (fang) { g.strokeStyle = 'rgba(255,255,255,0.6)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(x - w * 0.5, y + 3); g.lineTo(x - w * 0.1, y + hh * 0.8); g.stroke(); }
    }
    // 외곽선 · 균열
    g.strokeStyle = '#2a2016'; g.lineWidth = 2.5; g.stroke(skull);
    const crack = (pts) => { g.strokeStyle = 'rgba(30,20,10,0.85)'; g.lineWidth = 2; g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); g.strokeStyle = 'rgba(255,248,230,0.4)'; g.lineWidth = 0.8; g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x + 1.2, y + 1.2) : g.moveTo(x + 1.2, y + 1.2)); g.stroke(); };
    crack([[60, -88], [48, -70], [54, -58], [40, -46]]); crack([[-92, -20], [-78, -16], [-74, -2], [-62, 4]]); crack([[20, -100], [16, -84], [24, -78]]);
    // 큰 균열 사이 용암빛
    g.globalCompositeOperation = 'lighter'; g.strokeStyle = 'rgba(255,110,30,0.35)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(-92, -20); g.lineTo(-78, -16); g.lineTo(-74, -2); g.stroke(); g.globalCompositeOperation = 'source-over';
    // 재 먼지 (위쪽 면에 쌓임)
    g.save(); g.clip(skull); g.fillStyle = 'rgba(120,112,104,0.5)'; for (let i = 0; i < 90; i++) { const x = (rng() - 0.5) * 170, y = -100 + rng() * 70; g.fillRect(x, y, 1.2, 1.2); } g.restore();
    // 주변 파편: 척추뼈 · 돌
    for (const [x, y, a] of [[-128, 40, 0.4], [-112, 58, 0.7], [118, 30, -0.5]]) { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = 'rgba(0,0,0,0.35)'; ell(g, 2, 3, 10, 6); g.fill(); g.fillStyle = lg(g, -9, -6, 9, 6, [[0, '#d8ccb0'], [1, '#7a6a52']]); ell(g, 0, 0, 9, 5.5); g.fill(); g.strokeStyle = '#3a2e20'; g.lineWidth = 1; g.stroke(); g.fillStyle = '#c8b898'; g.fillRect(-2, -10, 4, 6); g.fillRect(-2, 4, 4, 6); g.restore(); }
    for (let i = 0; i < 9; i++) { const a = rng() * TAU, d = 110 + rng() * 34, x = Math.cos(a) * d, y = Math.sin(a) * d * 0.45 + 40, s = 3 + rng() * 5; g.fillStyle = 'rgba(0,0,0,0.4)'; ell(g, x + 1.5, y + 2, s, s * 0.7); g.fill(); g.fillStyle = rng() < 0.5 ? '#3e342c' : '#2a221c'; poly(g, noisy(rng, 6, s, 0.5).map(([p, q]) => [p + x, q + y])); g.fill(); }
  });
}

// ---------- 얼어붙은 거상 (설원): 얼음에 갇힌 고대 기계 거인의 상반신 ----------
function colossusLandmark() {
  return mk(300, 280, (g) => {
    const rng = mulberry32(7171); g.translate(150, 150);
    g.fillStyle = 'rgba(40,64,90,0.35)'; ell(g, 14, 30, 130, 62); g.fill();
    // 눈 둔덕
    g.fillStyle = rg(g, 0, 40, 10, 140, [[0, 'rgba(250,253,255,1)'], [0.7, 'rgba(214,230,244,0.9)'], [1, 'rgba(200,220,236,0)']]); g.save(); g.scale(1, 0.5); g.beginPath(); g.arc(0, 80, 140, 0, TAU); g.fill(); g.restore();
    // 뻗은 팔 (왼쪽, 손가락)
    const metal = (x0, y0, x1, y1) => lg(g, x0, y0, x1, y1, [[0, '#9aa8b4'], [0.5, '#5a6874'], [1, '#2a343e']]);
    g.save(); g.translate(-70, 20); g.rotate(0.5);
    g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(-70, -12, 80, 30);
    g.fillStyle = metal(-70, -14, -70, 14); g.beginPath(); g.roundRect(-74, -14, 80, 28, 8); g.fill(); g.strokeStyle = '#1a2028'; g.lineWidth = 2; g.stroke();
    for (let k = 0; k < 3; k++) { g.fillStyle = '#3a4650'; g.fillRect(-60 + k * 22, -14, 4, 28); }
    for (let f = 0; f < 4; f++) { const a = -0.6 + f * 0.4; g.strokeStyle = '#2a343e'; g.lineWidth = 7; g.beginPath(); g.moveTo(-74, -6 + f * 4); g.lineTo(-74 - Math.cos(a) * 22, -6 + f * 4 + Math.sin(a) * 18); g.stroke(); g.strokeStyle = '#7a8894'; g.lineWidth = 4; g.stroke(); }
    g.fillStyle = '#ffffff'; ell(g, -30, -12, 34, 6); g.fill();
    g.restore();
    // 몸통
    const torso = new Path2D(); torso.moveTo(-62, -20); torso.bezierCurveTo(-64, -60, 64, -60, 62, -20); torso.lineTo(52, 50); torso.bezierCurveTo(30, 70, -30, 70, -52, 50); torso.closePath();
    g.save(); g.translate(6, 8); g.fillStyle = 'rgba(0,0,0,0.3)'; g.fill(torso); g.restore();
    g.fillStyle = metal(-60, -50, 60, 60); g.fill(torso); g.strokeStyle = '#141a20'; g.lineWidth = 2.5; g.stroke(torso);
    g.save(); g.clip(torso);
    g.strokeStyle = 'rgba(10,16,22,0.6)'; g.lineWidth = 2; for (const y of [-8, 18, 42]) { g.beginPath(); g.moveTo(-70, y); g.quadraticCurveTo(0, y + 10, 70, y); g.stroke(); }
    g.beginPath(); g.moveTo(0, -50); g.lineTo(0, 70); g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.14)'; g.fillRect(-60, -50, 50, 120);
    g.restore();
    for (const [x, y] of [[-40, -14], [40, -14], [-34, 12], [34, 12], [-28, 36], [28, 36]]) rivet(g, x, y, 2.4);
    // 가슴 동력핵 (꺼진 빛)
    g.fillStyle = '#10181e'; g.beginPath(); g.arc(0, 4, 16, 0, TAU); g.fill(); g.strokeStyle = '#c8913a'; g.lineWidth = 3; g.stroke();
    g.fillStyle = rg(g, 0, 4, 1, 13, [[0, 'rgba(127,224,255,0.75)'], [1, 'rgba(40,90,120,0.2)']]); g.beginPath(); g.arc(0, 4, 12, 0, TAU); g.fill();
    // 어깨 갑주
    for (const s2 of [-1, 1]) {
      const sh = new Path2D(); sh.ellipse(s2 * 70, -26, 34, 26, s2 * 0.35, 0, TAU);
      g.save(); g.translate(4, 6); g.fillStyle = 'rgba(0,0,0,0.3)'; g.fill(sh); g.restore();
      g.fillStyle = lg(g, s2 * 40, -50, s2 * 100, 0, [[0, '#b0bcc6'], [1, '#3a4652']]); g.fill(sh); g.strokeStyle = '#141a20'; g.lineWidth = 2; g.stroke(sh);
      g.strokeStyle = '#c8913a'; g.lineWidth = 3; g.beginPath(); g.ellipse(s2 * 70, -26, 26, 18, s2 * 0.35, Math.PI * 1.1, Math.PI * 1.9); g.stroke();
      g.fillStyle = '#ffffff'; ell(g, s2 * 66 - 4, -42, 22, 8, s2 * 0.3); g.fill();
    }
    // 머리 (투구 + 시야 슬릿)
    g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.arc(5, -60, 30, 0, TAU); g.fill();
    g.fillStyle = rg(g, -8, -72, 4, 34, [[0, '#c8d2da'], [1, '#3a4652']]); g.beginPath(); g.arc(0, -64, 30, 0, TAU); g.fill(); g.strokeStyle = '#141a20'; g.lineWidth = 2.5; g.stroke();
    g.fillStyle = '#0a1016'; g.beginPath(); g.roundRect(-20, -62, 40, 9, 4); g.fill();
    g.fillStyle = 'rgba(127,224,255,0.55)'; g.fillRect(-16, -59, 9, 3); g.fillRect(7, -59, 9, 3);
    g.fillStyle = '#c8913a'; g.fillRect(-3, -94, 6, 20);
    g.fillStyle = '#ffffff'; ell(g, -6, -84, 20, 8); g.fill();
    // 얼음 껍질 (반투명 다면)
    g.globalAlpha = 0.38;
    for (let i = 0; i < 9; i += 1.5) { const a = -Math.PI + i / 8 * Math.PI, x = Math.cos(a) * 98, y = Math.sin(a) * 70 + 10; facetShard(g, x, y + 30, 14 + rng() * 10, 40 + rng() * 40, -Math.cos(a) * 10, ICE_C, true); }
    g.globalAlpha = 1;
    // 고드름 · 눈 결정
    for (const [x, y] of [[-40, 54], [-20, 60], [20, 60], [40, 54], [60, -6], [-60, -6]]) facetShard(g, x, y + 10, 3, 10 + rng() * 6, 0, ICE_C, true);
    g.fillStyle = 'rgba(255,255,255,0.95)'; for (let i = 0; i < 4; i++) { const x = (rng() - 0.5) * 160, y = -40 + rng() * 100; g.fillRect(x - 0.6, y - 4, 1.2, 8); g.fillRect(x - 4, y - 0.6, 8, 1.2); }
  });
}

// ---------- 추락한 수송선 (착륙 지점) ----------
function wreckLandmark() {
  return mk(330, 230, (g) => {
    const rng = mulberry32(8181); g.translate(165, 112);
    // 끌린 자국 · 그을음
    g.fillStyle = lg(g, -160, 0, 40, 0, [[0, 'rgba(10,6,4,0)'], [1, 'rgba(10,6,4,0.5)']]); g.beginPath(); g.moveTo(-160, -16); g.lineTo(-40, -36); g.lineTo(-40, 40); g.lineTo(-160, 20); g.closePath(); g.fill();
    g.fillStyle = 'rgba(0,0,0,0.45)'; ell(g, 20, 22, 132, 46); g.fill();
    // 부러진 날개 (뒤쪽)
    g.fillStyle = lg(g, 0, -90, 0, -20, [[0, '#5a6066'], [1, '#2e3236']]); poly(g, [[-20, -26], [30, -92], [64, -88], [40, -24]]); g.fill(); g.strokeStyle = '#121416'; g.lineWidth = 2; g.stroke();
    g.strokeStyle = 'rgba(0,0,0,0.4)'; g.lineWidth = 1; for (let k = 1; k < 4; k++) { g.beginPath(); g.moveTo(-20 + k * 15, -26); g.lineTo(30 + k * 9, -92 + k); g.stroke(); }
    g.fillStyle = '#c8913a'; poly(g, [[36, -84], [56, -82], [52, -74], [34, -76]]); g.fill();
    // 동체
    const hull = new Path2D(); hull.moveTo(-122, -6); hull.bezierCurveTo(-110, -36, -60, -40, 60, -34); hull.lineTo(118, -16); hull.bezierCurveTo(136, -6, 136, 10, 118, 20); hull.lineTo(60, 36); hull.bezierCurveTo(-60, 42, -110, 36, -122, 10); hull.closePath();
    g.fillStyle = lg(g, 0, -40, 0, 40, [[0, '#9aa0a6'], [0.35, '#6a7076'], [1, '#2a2e32']]); g.fill(hull);
    g.save(); g.clip(hull);
    g.strokeStyle = 'rgba(10,12,14,0.55)'; g.lineWidth = 1.4; for (let x = -100; x < 120; x += 22) { g.beginPath(); g.moveTo(x, -44); g.lineTo(x + 4, 44); g.stroke(); }
    g.beginPath(); g.moveTo(-130, 4); g.lineTo(140, 2); g.stroke();
    for (let x = -96; x < 110; x += 22) { rivet(g, x + 3, -24, 1.3); rivet(g, x + 4, 22, 1.3); }
    // 찢어진 구멍: 늑골 노출
    g.fillStyle = '#0c0a08'; poly(g, [[-6, -30], [30, -34], [44, -6], [30, 24], [-4, 30], [-16, 4]]); g.fill();
    g.strokeStyle = '#4a4e52'; g.lineWidth = 3; for (let x = 2; x < 40; x += 10) { g.beginPath(); g.moveTo(x, -32); g.quadraticCurveTo(x + 8, 0, x, 28); g.stroke(); }
    g.fillStyle = rg(g, 18, 0, 0, 22, [[0, 'rgba(255,140,40,0.55)'], [1, 'rgba(255,90,20,0)']]); g.fillRect(-10, -26, 56, 52);
    g.fillStyle = 'rgba(20,12,8,0.5)'; g.fillRect(-140, 10, 280, 40);
    g.restore();
    g.strokeStyle = '#121416'; g.lineWidth = 2.5; g.stroke(hull);
    // 찢긴 가장자리
    g.fillStyle = '#7a8086'; for (const [x, y] of [[-6, -30], [30, -34], [44, -6], [30, 24], [-4, 30]]) { poly(g, [[x, y], [x + rng() * 8 - 4, y + (y < 0 ? -8 : 8)], [x + 6, y]]); g.fill(); }
    // 조종석 유리
    g.fillStyle = lg(g, 100, -16, 128, 14, [[0, '#9fe6ff'], [1, '#1e4a5e']]); g.beginPath(); g.moveTo(102, -14); g.bezierCurveTo(124, -12, 130, 8, 104, 14); g.closePath(); g.fill(); g.strokeStyle = '#0c1a22'; g.lineWidth = 2; g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.7)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(108, -10); g.lineTo(116, 4); g.stroke(); g.strokeStyle = '#0c1a22'; g.beginPath(); g.moveTo(104, 0); g.lineTo(122, 2); g.stroke();
    // 엔진
    for (const y of [-22, 22]) { g.fillStyle = lg(g, -140, y - 10, -140, y + 10, [[0, '#8a9096'], [1, '#2a2e32']]); g.beginPath(); g.roundRect(-140, y - 10, 34, 20, 6); g.fill(); g.strokeStyle = '#121416'; g.lineWidth = 2; g.stroke(); g.fillStyle = '#0a0806'; ell(g, -140, y, 4, 8); g.fill(); g.fillStyle = 'rgba(255,120,40,0.4)'; ell(g, -140, y, 2.5, 5); g.fill(); }
    // 표식
    g.fillStyle = '#c8913a'; g.fillRect(-86, -10, 44, 9); g.fillStyle = '#1a1612'; for (let k = 0; k < 4; k++) g.fillRect(-82 + k * 10, -10, 4, 9);
    // 잔해
    for (let i = 0; i < 14; i++) { const x = -150 + rng() * 300, y = 30 + rng() * 40 * (rng() < 0.5 ? 1 : -2.6), w = 4 + rng() * 10, h = 2 + rng() * 5; g.save(); g.translate(x, y); g.rotate(rng() * TAU); g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(-w / 2 + 2, -h / 2 + 2, w, h); g.fillStyle = rng() < 0.7 ? '#6a7076' : '#c8913a'; g.fillRect(-w / 2, -h / 2, w, h); g.restore(); }
  });
}

// ---------- 고대 용광로 ----------
function forgeLandmark() {
  return mk(250, 250, (g) => {
    const rng = mulberry32(9191); g.translate(125, 125);
    g.fillStyle = 'rgba(0,0,0,0.45)'; g.beginPath(); g.ellipse(10, 14, 104, 96, 0, 0, TAU); g.fill();
    // 슬래그 더미
    for (let i = 0; i < 10; i++) { const a = rng() * TAU, d = 92 + rng() * 18, x = Math.cos(a) * d, y = Math.sin(a) * d, s = 6 + rng() * 9; g.fillStyle = 'rgba(0,0,0,0.4)'; ell(g, x + 2, y + 3, s, s * 0.7); g.fill(); g.fillStyle = rng() < 0.5 ? '#2a1e16' : '#3a2a1e'; poly(g, noisy(rng, 7, s, 0.5).map(([p, q]) => [p + x, q + y])); g.fill(); g.fillStyle = 'rgba(255,120,40,0.35)'; g.beginPath(); g.arc(x - s * 0.2, y - s * 0.2, 1.6, 0, TAU); g.fill(); }
    // 돌 외벽 (벽돌 고리)
    g.fillStyle = '#2a1e16'; g.beginPath(); g.arc(0, 0, 92, 0, TAU); g.fill();
    const N = 20; for (let i = 0; i < N; i++) { const a0 = i / N * TAU + 0.02, a1 = (i + 1) / N * TAU - 0.02, t = 52 + (rng() * 30 | 0);
      g.fillStyle = `rgb(${t + 40},${t + 12},${t - 10})`; g.beginPath(); g.arc(0, 0, 90, a0, a1); g.arc(0, 0, 66, a1, a0, true); g.closePath(); g.fill();
      g.fillStyle = 'rgba(255,230,200,0.12)'; g.beginPath(); g.arc(0, 0, 90, a0, a1); g.arc(0, 0, 84, a1, a0, true); g.closePath(); g.fill(); }
    g.strokeStyle = '#120a06'; g.lineWidth = 3; g.beginPath(); g.arc(0, 0, 92, 0, TAU); g.stroke();
    // 철띠 · 리벳
    g.strokeStyle = '#3a3430'; g.lineWidth = 7; g.beginPath(); g.arc(0, 0, 78, 0, TAU); g.stroke();
    g.strokeStyle = 'rgba(200,190,180,0.25)'; g.lineWidth = 1.5; g.beginPath(); g.arc(0, 0, 80, Math.PI * 1.05, Math.PI * 1.7); g.stroke();
    for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; rivet(g, Math.cos(a) * 78, Math.sin(a) * 78, 2.2); }
    // 내벽 그을음
    g.fillStyle = rg(g, 0, 0, 40, 66, [[0, '#1a0a04'], [1, '#2e1a10']]); g.beginPath(); g.arc(0, 0, 66, 0, TAU); g.fill();
    // 쇳물 웅덩이 + 굳은 껍질
    g.fillStyle = rg(g, -6, -6, 2, 54, [[0, '#fff2c0'], [0.3, '#ffb04a'], [0.7, '#e0501a'], [1, '#5a1406']]); g.beginPath(); g.arc(0, 0, 54, 0, TAU); g.fill();
    for (let i = 0; i < 8; i++) { const a = rng() * TAU, d = 18 + rng() * 26, x = Math.cos(a) * d, y = Math.sin(a) * d; g.fillStyle = 'rgba(40,14,6,0.85)'; poly(g, noisy(rng, 7, 5 + rng() * 9, 0.5).map(([p, q]) => [p + x, q + y])); g.fill(); g.strokeStyle = 'rgba(255,200,90,0.6)'; g.lineWidth = 1; g.stroke(); }
    g.strokeStyle = 'rgba(30,10,4,0.7)'; g.lineWidth = 2; for (let i = 0; i < 4; i++) { let x = (rng() - 0.5) * 40, y = (rng() - 0.5) * 40; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 3; k++) { x += (rng() - 0.5) * 24; y += (rng() - 0.5) * 24; g.lineTo(x, y); } g.stroke(); }
    // 쇳물 홈통 (남동쪽으로 흘러내림)
    g.save(); g.rotate(0.7);
    g.fillStyle = '#3a2a1e'; g.fillRect(60, -10, 52, 20); g.strokeStyle = '#120a06'; g.lineWidth = 2; g.strokeRect(60, -10, 52, 20);
    g.fillStyle = lg(g, 60, 0, 112, 0, [[0, '#ffb04a'], [1, '#c2360f']]); g.fillRect(60, -5, 52, 10);
    g.fillStyle = rg(g, 118, 0, 2, 16, [[0, '#ffd27a'], [0.6, '#e0501a'], [1, 'rgba(90,20,6,0)']]); g.beginPath(); g.arc(118, 0, 16, 0, TAU); g.fill();
    g.restore();
    // 굴뚝 (북서쪽) · 풀무관
    g.fillStyle = 'rgba(0,0,0,0.4)'; g.beginPath(); g.arc(-58, -64, 22, 0, TAU); g.fill();
    g.fillStyle = lg(g, -80, -84, -40, -44, [[0, '#6a5a4a'], [1, '#2a2018']]); g.beginPath(); g.arc(-62, -68, 20, 0, TAU); g.fill(); g.strokeStyle = '#120a06'; g.lineWidth = 2; g.stroke();
    g.fillStyle = '#0a0604'; g.beginPath(); g.arc(-62, -68, 12, 0, TAU); g.fill(); g.fillStyle = 'rgba(255,110,30,0.4)'; g.beginPath(); g.arc(-62, -68, 6, 0, TAU); g.fill();
    g.strokeStyle = '#4a3a2c'; g.lineWidth = 8; g.beginPath(); g.moveTo(78, -50); g.quadraticCurveTo(100, -70, 112, -40); g.stroke(); g.strokeStyle = 'rgba(200,170,130,0.3)'; g.lineWidth = 2; g.stroke();
    g.fillStyle = '#5a4030'; g.beginPath(); g.roundRect(100, -48, 18, 26, 4); g.fill(); g.strokeStyle = '#120a06'; g.lineWidth = 1.5; g.stroke();
  });
}

// ---------- 고사한 세계수: 부러진 거대 그루터기 + 뿌리 + 포자 버섯 ----------
function deadtreeLandmark() {
  return mk(300, 300, (g) => {
    const rng = mulberry32(7707); g.translate(150, 150);
    g.fillStyle = 'rgba(0,0,0,0.4)'; ell(g, 10, 14, 118, 100); g.fill();
    // 뿌리: 테이퍼진 곡선 다발
    const root = (a, l, w) => {
      const pts = []; let x = Math.cos(a) * 34, y = Math.sin(a) * 30, ang = a;
      for (let k = 0; k <= 8; k++) { pts.push([x, y, w * Math.pow(1 - k / 9, 0.7)]); ang += (rng() - 0.5) * 0.7; x += Math.cos(ang) * l / 8; y += Math.sin(ang) * l / 8 * 0.85; }
      const L = [], R = [];
      for (let k = 0; k < pts.length; k++) { const [px, py, pw] = pts[k], n = pts[Math.min(k + 1, pts.length - 1)], q = pts[Math.max(k - 1, 0)], dx = n[0] - q[0], dy = n[1] - q[1], d = Math.hypot(dx, dy) || 1; L.push([px - dy / d * pw, py + dx / d * pw]); R.push([px + dy / d * pw, py - dx / d * pw]); }
      const p = new Path2D(); p.moveTo(L[0][0], L[0][1]); for (const q of L) p.lineTo(q[0], q[1]); const e = pts[pts.length - 1]; p.lineTo(e[0], e[1]); for (let k = R.length - 1; k >= 0; k--) p.lineTo(R[k][0], R[k][1]); p.closePath();
      g.save(); g.translate(4, 6); g.fillStyle = 'rgba(0,0,0,0.35)'; g.fill(p); g.restore();
      g.fillStyle = lg(g, 0, 0, Math.cos(a) * l, Math.sin(a) * l, [[0, '#4a3828'], [1, '#2a1e14']]); g.fill(p); g.strokeStyle = '#140c06'; g.lineWidth = 1.6; g.stroke(p);
      g.strokeStyle = 'rgba(200,170,130,0.22)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(L[0][0], L[0][1]); for (const q of L.slice(1, 6)) g.lineTo(q[0], q[1]); g.stroke();
      g.strokeStyle = 'rgba(10,6,2,0.5)'; g.lineWidth = 1; g.beginPath(); for (let k = 1; k < 6; k++) { g.moveTo(pts[k][0], pts[k][1]); g.lineTo(pts[k + 1][0], pts[k + 1][1]); } g.stroke();
      return pts;
    };
    const tips = [];
    for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + rng() * 0.3; tips.push(root(a, 64 + rng() * 44, 15 + rng() * 7)); }
    // 그루터기 몸통 (껍질)
    const trunk = new Path2D(noisy(rng, 14, 50, 0.12).map(([x, y], i) => (i ? 'L' : 'M') + x + ' ' + y * 0.92).join('') + 'Z');
    g.save(); g.translate(6, 9); g.fillStyle = 'rgba(0,0,0,0.45)'; g.fill(trunk); g.restore();
    g.fillStyle = rg(g, -14, -14, 10, 58, [[0, '#6a5038'], [1, '#2a1c12']]); g.fill(trunk); g.strokeStyle = '#140c06'; g.lineWidth = 2.5; g.stroke(trunk);
    g.save(); g.clip(trunk); g.strokeStyle = 'rgba(16,10,4,0.55)'; g.lineWidth = 1.5;
    for (let i = 0; i < 22; i++) { const a = i / 22 * TAU; g.beginPath(); g.moveTo(Math.cos(a) * 36, Math.sin(a) * 33); g.lineTo(Math.cos(a + 0.05) * 54, Math.sin(a + 0.05) * 50); g.stroke(); }
    g.restore();
    // 부러진 단면: 나이테 + 썩은 구멍
    g.fillStyle = rg(g, -4, -6, 4, 38, [[0, '#a8865a'], [0.7, '#7a5a3a'], [1, '#4a3420']]); poly(g, noisy(rng, 12, 38, 0.18).map(([x, y]) => [x, y * 0.9])); g.fill();
    g.strokeStyle = 'rgba(60,38,20,0.55)'; g.lineWidth = 1; for (let r = 6; r < 36; r += 4.5) { g.beginPath(); g.ellipse(2, 0, r, r * 0.88, 0, 0, TAU); g.stroke(); }
    g.fillStyle = '#120a04'; poly(g, noisy(rng, 9, 13, 0.4).map(([x, y]) => [x + 8, y + 4])); g.fill();
    g.fillStyle = 'rgba(170,230,80,0.35)'; g.beginPath(); g.arc(8, 4, 6, 0, TAU); g.fill();
    // 쪼개진 파편 (위로 솟은 날카로운 나무 조각)
    for (let i = 0; i < 7; i++) { const a = rng() * TAU, x = Math.cos(a) * 34, y = Math.sin(a) * 31; g.fillStyle = '#8a6a44'; poly(g, [[x - 4, y], [x + Math.cos(a) * 14, y + Math.sin(a) * 12 - 6], [x + 4, y]]); g.fill(); g.strokeStyle = '#2a1c10'; g.lineWidth = 1; g.stroke(); }
    // 이끼
    for (let i = 0; i < 16; i++) { const a = rng() * TAU, d = 40 + rng() * 14; g.fillStyle = `rgba(${70 + rng() * 40 | 0},${110 + rng() * 40 | 0},40,0.7)`; g.beginPath(); g.arc(Math.cos(a) * d, Math.sin(a) * d * 0.92, 3 + rng() * 4, 0, TAU); g.fill(); }
    // 포자 버섯 (뿌리 위, 발광)
    for (let i = 0; i < 12; i++) { const pts = tips[i % tips.length], p = pts[2 + (rng() * 5 | 0)], x = p[0] + (rng() - 0.5) * 8, y = p[1] + (rng() - 0.5) * 8, s = 3 + rng() * 3.5;
      g.fillStyle = rg(g, x, y, 0, s * 3, [[0, 'rgba(170,240,90,0.35)'], [1, 'rgba(170,240,90,0)']]); g.beginPath(); g.arc(x, y, s * 3, 0, TAU); g.fill();
      g.fillStyle = '#2a3a14'; g.beginPath(); g.arc(x + 1, y + 1.5, s, 0, TAU); g.fill();
      g.fillStyle = rg(g, x - s * 0.3, y - s * 0.3, 0, s, [[0, '#e8ffa0'], [1, '#6aa830']]); g.beginPath(); g.arc(x, y, s, 0, TAU); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.7)'; g.beginPath(); g.arc(x - s * 0.35, y - s * 0.35, s * 0.25, 0, TAU); g.fill(); }
    // 떠다니는 포자
    g.fillStyle = 'rgba(200,255,120,0.75)'; for (let i = 0; i < 14; i++) { g.beginPath(); g.arc((rng() - 0.5) * 240, (rng() - 0.5) * 240, 1 + rng() * 1.2, 0, TAU); g.fill(); }
  });
}
