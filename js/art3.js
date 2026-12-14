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
}
