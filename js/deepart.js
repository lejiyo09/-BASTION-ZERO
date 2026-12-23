'use strict';
// ============================================================
// DEEP SEA 연출 — 해저 지형 장식 · 해양 생물 · 잠수정 · 해저 지점 외형 · 어둠과 조명
//   모든 장식은 좌표 해시로 결정적으로 만든다(저장 없음). 잠수 중에만 그린다.
// ============================================================
function dh(x, y, s) { let h = (x * 374761393 + y * 668265263 + (s || 0) * 2147483647) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; }
const DEEP_DCACHE = new Map();
function deepDepthAt(x, y) {
  const k = ((x / 400) | 0) * 100003 + ((y / 400) | 0); let d = DEEP_DCACHE.get(k);
  if (d === undefined) { if (DEEP_DCACHE.size > 6000) DEEP_DCACHE.clear(); d = ATLAS.water(x, y) ? ATLAS.depth(x, y) : -1; DEEP_DCACHE.set(k, d); }
  return d;
}
const DEEP_TINT = { coast: 'rgba(70,120,110,0.42)', shelf: 'rgba(40,90,90,0.5)', deep: 'rgba(10,32,56,0.62)', abyssal: 'rgba(6,12,28,0.72)', trench: 'rgba(16,6,28,0.78)' };
const DEEP_FLOOR = { coast: '#8a8a6a', shelf: '#5a6a58', deep: '#2a3a44', abyssal: '#1a1e2a', trench: '#1e1428' };

// ---------- 해저 바닥 (개체 아래) ----------
function diveDrawFloor(c, v) {
  const V = G.dive; if (!V) return;
  const t = G.t, zid = V.z ? V.z.id : 'coast';
  c.fillStyle = DEEP_TINT[zid]; c.fillRect(v.x0, v.y0, v.x1 - v.x0, v.y1 - v.y0);
  // 얕은 곳: 물결 빛 무늬
  if (zid === 'coast' || zid === 'shelf') {
    c.save(); c.globalCompositeOperation = 'lighter'; c.strokeStyle = `rgba(160,230,220,${zid === 'coast' ? 0.07 : 0.04})`; c.lineWidth = 6;
    const g0 = Math.floor(v.y0 / 140) * 140;
    for (let y = g0; y < v.y1; y += 140) { c.beginPath(); for (let x = v.x0 - 40; x < v.x1 + 40; x += 40) c.lineTo(x, y + Math.sin(x * 0.012 + t * 1.4 + y) * 22 + Math.sin(x * 0.031 - t) * 9); c.stroke(); }
    c.restore();
  }
  // 장식 격자
  const CS = 190, x0 = Math.floor(v.x0 / CS) - 1, x1 = Math.ceil(v.x1 / CS) + 1, y0 = Math.floor(v.y0 / CS) - 1, y1 = Math.ceil(v.y1 / CS) + 1;
  for (let gy = y0; gy <= y1; gy++) for (let gx = x0; gx <= x1; gx++) {
    const h = dh(gx, gy, 7); if (h > 0.62) continue;
    const x = gx * CS + dh(gx, gy, 1) * CS, y = gy * CS + dh(gx, gy, 2) * CS, d = deepDepthAt(x, y); if (d < 0) continue;
    const z = ATLAS.zoneOf(d).id, r = dh(gx, gy, 3), sz = 0.6 + dh(gx, gy, 4) * 0.9;
    deepDecor(c, x, y, z, r, sz, t, gx, gy);
  }
  // 물고기 떼 · 해파리 (결정적 궤도 — 플레이어를 피한다)
  const FS = 1400, P = S.player;
  for (let gy = Math.floor(v.y0 / FS) - 1; gy <= Math.ceil(v.y1 / FS); gy++) for (let gx = Math.floor(v.x0 / FS) - 1; gx <= Math.ceil(v.x1 / FS); gx++) {
    const h = dh(gx, gy, 11); if (h > 0.7) continue;
    const ax = gx * FS + FS / 2, ay = gy * FS + FS / 2, d = deepDepthAt(ax, ay); if (d < 0) continue;
    const z = ATLAS.zoneOf(d).id, w = 0.12 + h * 0.15, R = 300 + h * 260;
    let cx = ax + Math.cos(t * w + h * 9) * R, cy = ay + Math.sin(t * w * 1.3 + h * 5) * R * 0.6;
    const dx = cx - P.x, dy = cy - P.y, dd = Math.hypot(dx, dy) || 1; if (dd < 320) { cx += dx / dd * (320 - dd) * 1.4; cy += dy / dd * (320 - dd) * 1.4; }
    if (cx < v.x0 - 200 || cx > v.x1 + 200 || cy < v.y0 - 200 || cy > v.y1 + 200) continue;
    const dir = Math.atan2(Math.cos(t * w * 1.3 + h * 5) * 1.3 * 0.6, -Math.sin(t * w + h * 9));
    if (z === 'coast' || z === 'shelf' || (z === 'deep' && h < 0.3)) deepFishSchool(c, cx, cy, dir, h, t, z);
    else deepJelly(c, cx, cy, h, t, z);
  }
  // 바다 눈 (부유 입자)
  const MS = 110; c.fillStyle = zid === 'coast' ? 'rgba(220,240,230,0.25)' : 'rgba(210,225,235,0.32)';
  for (let gy = Math.floor(v.y0 / MS); gy <= Math.ceil(v.y1 / MS); gy++) for (let gx = Math.floor(v.x0 / MS); gx <= Math.ceil(v.x1 / MS); gx++) {
    const px = gx * MS + dh(gx, gy, 21) * MS + Math.sin(t * 0.5 + gx) * 8, py = gy * MS + ((dh(gx, gy, 22) * MS + t * (6 + dh(gx, gy, 23) * 10)) % MS);
    c.fillRect(px, py, 2, 2);
  }
  // 플레이어 기포
  if (Math.random() < 0.5) { const bx = P.x + rand(-6, 6), by = P.y - (V.mode === 'sub' ? 0 : 14); G.diveBub = G.diveBub || []; if (G.diveBub.length < 60) G.diveBub.push({ x: bx, y: by, t: 0, w: rand(0, 6) }); }
  if (V.mode === 'sub' && P._moving && Math.random() < 0.9) { const a = (P._lastDir ?? 0) + Math.PI; G.diveBub = G.diveBub || []; if (G.diveBub.length < 90) G.diveBub.push({ x: P.x + Math.cos(a) * 92 + rand(-8, 8), y: P.y + Math.sin(a) * 92 + rand(-8, 8), t: 0, w: rand(0, 6) }); }
  if (G.diveBub) {
    c.strokeStyle = 'rgba(220,245,255,0.55)'; c.lineWidth = 1.5;
    for (let i = G.diveBub.length - 1; i >= 0; i--) { const b = G.diveBub[i]; b.t += 1 / 60; if (b.t > 1.6) { G.diveBub.splice(i, 1); continue; } c.beginPath(); c.arc(b.x + Math.sin(b.t * 6 + b.w) * 4, b.y - b.t * 70, 2 + b.t * 2, 0, TAU); c.stroke(); }
  }
}
function deepDecor(c, x, y, z, r, sz, t, gx, gy) {
  if (z === 'coast' || z === 'shelf') {
    if (r < 0.28) { // 다시마
      const n = 2 + ((r * 20) | 0) % 3; c.lineCap = 'round';
      for (let k = 0; k < n; k++) { const bx = x + k * 14, L = (60 + r * 200) * sz; c.strokeStyle = k % 2 ? '#3a6a3a' : '#4a7a3a'; c.lineWidth = 6; c.beginPath(); c.moveTo(bx, y); for (let q = 1; q <= 5; q++) c.lineTo(bx + Math.sin(t * 1.3 + q * 0.7 + gx + k) * q * 4, y - L * q / 5); c.stroke(); }
      c.lineCap = 'butt';
    } else if (r < 0.42) { // 산호
      const cols = ['#e07a6a', '#e0a05a', '#c86ac8', '#7ac8c8'], col = cols[(r * 100 | 0) % 4];
      c.strokeStyle = col; c.lineWidth = 5 * sz; c.lineCap = 'round';
      const br = (a, L, d, px, py) => { if (d > 3) return; const ex = px + Math.cos(a) * L, ey = py + Math.sin(a) * L; c.beginPath(); c.moveTo(px, py); c.lineTo(ex, ey); c.stroke(); br(a - 0.5, L * 0.7, d + 1, ex, ey); br(a + 0.45, L * 0.7, d + 1, ex, ey); };
      br(-Math.PI / 2, 26 * sz, 0, x, y); c.lineCap = 'butt';
    } else if (r < 0.62) { // 바위
      c.fillStyle = z === 'coast' ? '#6a6a5a' : '#4a5a52'; c.beginPath(); c.ellipse(x, y, 30 * sz, 20 * sz, r * 3, 0, TAU); c.fill(); c.fillStyle = 'rgba(255,255,255,0.08)'; c.beginPath(); c.ellipse(x - 6 * sz, y - 6 * sz, 14 * sz, 8 * sz, r * 3, 0, TAU); c.fill();
    } else if (r < 0.75) { // 해초 무리
      c.strokeStyle = '#5a8a4a'; c.lineWidth = 2; for (let k = 0; k < 7; k++) { const bx = x + (k - 3) * 6; c.beginPath(); c.moveTo(bx, y); c.quadraticCurveTo(bx + Math.sin(t * 2 + k) * 6, y - 14, bx + Math.sin(t * 2 + k) * 10, y - 26 * sz); c.stroke(); }
    } else if (r < 0.85) { // 조개 · 불가사리
      if (r < 0.8) { c.fillStyle = '#e0c8a0'; c.beginPath(); c.arc(x, y, 7, Math.PI, 0); c.fill(); c.strokeStyle = '#a08860'; c.lineWidth = 1; for (let k = 0; k < 4; k++) { c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(Math.PI + k * 0.8 + 0.4) * 7, y + Math.sin(Math.PI + k * 0.8 + 0.4) * 7); c.stroke(); } }
      else { c.fillStyle = '#e07a4a'; c.beginPath(); for (let k = 0; k < 10; k++) { const a = k / 10 * TAU, rr = k % 2 ? 4 : 11; c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } c.closePath(); c.fill(); }
    } else { // 가라앉은 잔해
      c.save(); c.translate(x, y); c.rotate(r * 6); c.fillStyle = '#5a4a3a'; c.fillRect(-30 * sz, -8, 60 * sz, 16); c.strokeStyle = '#3a2a1a'; c.lineWidth = 2; c.strokeRect(-30 * sz, -8, 60 * sz, 16); c.fillStyle = 'rgba(120,160,90,0.5)'; c.fillRect(-30 * sz, -8, 20 * sz, 6); c.restore();
    }
    return;
  }
  if (z === 'deep') {
    if (r < 0.3) { // 해면 · 관벌레
      c.fillStyle = '#8a7a5a'; for (let k = 0; k < 4; k++) { const bx = x + (k - 1.5) * 10, h = (18 + k * 7) * sz; c.fillRect(bx - 3, y - h, 6, h); c.fillStyle = k % 2 ? '#e05a4a' : '#ff7a5a'; c.beginPath(); c.arc(bx, y - h, 5 + Math.sin(t * 3 + k) * 1.5, 0, TAU); c.fill(); c.fillStyle = '#8a7a5a'; }
    } else if (r < 0.5) { // 심해 바위
      c.fillStyle = '#26323a'; c.beginPath(); c.ellipse(x, y, 34 * sz, 22 * sz, r * 4, 0, TAU); c.fill(); c.strokeStyle = '#1a2228'; c.lineWidth = 2; c.stroke();
    } else if (r < 0.66) { // 발광 말미잘
      for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; c.strokeStyle = 'rgba(127,224,255,0.7)'; c.lineWidth = 2; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a + Math.sin(t + k) * 0.2) * 16 * sz, y + Math.sin(a + Math.sin(t + k) * 0.2) * 16 * sz); c.stroke(); }
      c.globalCompositeOperation = 'lighter'; glow(c, x, y, 24 * sz + Math.sin(t * 2 + r * 9) * 4, 'rgba(90,200,255,0.55)'); c.globalCompositeOperation = 'source-over';
    } else if (r < 0.74) { // 고래 뼈 (낙하 생태계)
      c.strokeStyle = '#c8c0a8'; c.lineWidth = 5; c.beginPath(); c.moveTo(x - 60, y); c.lineTo(x + 60, y); c.stroke(); c.lineWidth = 3; for (let k = -4; k <= 4; k++) { c.beginPath(); c.moveTo(x + k * 13, y); c.quadraticCurveTo(x + k * 13 + 6, y - 18, x + k * 13, y - 30 * (1 - Math.abs(k) / 6)); c.stroke(); }
    }
    return;
  }
  if (z === 'abyssal') {
    if (r < 0.25) { // 굴뚝 분출구 (작은 흑연)
      c.fillStyle = '#1a1614'; c.beginPath(); c.moveTo(x - 14, y); c.lineTo(x - 5, y - 40 * sz); c.lineTo(x + 5, y - 40 * sz); c.lineTo(x + 14, y); c.closePath(); c.fill();
      c.globalCompositeOperation = 'lighter'; glow(c, x, y - 40 * sz, 14, 'rgba(255,120,60,0.45)'); c.globalCompositeOperation = 'source-over';
      if (Math.random() < 0.04) addFx('smoke', x, y - 44 * sz, 10, 'rgba(60,50,50,0.5)');
    } else if (r < 0.45) { // 발광 생물 점
      c.globalCompositeOperation = 'lighter'; for (let k = 0; k < 5; k++) glow(c, x + Math.cos(k * 1.7 + r) * 30, y + Math.sin(k * 2.3) * 20, 6 + Math.sin(t * 3 + k) * 2, k % 2 ? 'rgba(127,255,200,0.6)' : 'rgba(127,180,255,0.6)'); c.globalCompositeOperation = 'source-over';
    } else if (r < 0.6) { c.fillStyle = '#141a24'; c.beginPath(); c.ellipse(x, y, 40 * sz, 26 * sz, r * 4, 0, TAU); c.fill(); }
    return;
  }
  // 해구: 공명 결정 기둥
  if (r < 0.35) {
    c.fillStyle = '#2a1a3a'; c.beginPath(); c.moveTo(x - 10 * sz, y); c.lineTo(x, y - 60 * sz); c.lineTo(x + 10 * sz, y); c.closePath(); c.fill();
    c.strokeStyle = 'rgba(194,122,255,0.8)'; c.lineWidth = 1.5; c.stroke();
    c.globalCompositeOperation = 'lighter'; glow(c, x, y - 30 * sz, 22 + Math.sin(t * 2 + r * 20) * 6, 'rgba(194,122,255,0.45)'); c.globalCompositeOperation = 'source-over';
  } else if (r < 0.55) { c.fillStyle = '#100a18'; c.beginPath(); c.ellipse(x, y, 50 * sz, 20 * sz, r * 4, 0, TAU); c.fill(); }
}
function deepFishSchool(c, cx, cy, dir, h, t, z) {
  const n = 8 + ((h * 40) | 0) % 8, col = z === 'deep' ? '#8aa0b8' : ['#e0c06a', '#9ac8e0', '#c8d0d8'][(h * 30 | 0) % 3];
  c.fillStyle = col;
  for (let k = 0; k < n; k++) {
    const ox = Math.cos(k * 2.4 + h * 10) * (20 + (k * 13) % 50) + Math.sin(t * 2 + k) * 6, oy = Math.sin(k * 3.1 + h * 7) * (14 + (k * 7) % 34) + Math.cos(t * 2.3 + k) * 5;
    const x = cx + ox, y = cy + oy, wag = Math.sin(t * 14 + k) * 0.35;
    c.save(); c.translate(x, y); c.rotate(dir);
    c.beginPath(); c.ellipse(0, 0, 9, 3.5, 0, 0, TAU); c.fill();
    c.beginPath(); c.moveTo(-7, 0); c.lineTo(-14, -4 + wag * 6); c.lineTo(-14, 4 + wag * 6); c.closePath(); c.fill();
    c.restore();
  }
}
function deepJelly(c, cx, cy, h, t, z) {
  const n = 2 + ((h * 10) | 0) % 3, col = z === 'trench' ? '194,122,255' : z === 'abyssal' ? '127,255,200' : '127,200,255';
  for (let k = 0; k < n; k++) {
    const x = cx + (k - 1) * 70, y = cy + Math.sin(t * 0.8 + k * 2) * 30, p = 1 + Math.sin(t * 2.5 + k) * 0.15;
    c.fillStyle = `rgba(${col},0.35)`; c.beginPath(); c.ellipse(x, y, 16 * p, 11 / p, 0, Math.PI, 0); c.fill();
    c.strokeStyle = `rgba(${col},0.4)`; c.lineWidth = 1.5; for (let q = -2; q <= 2; q++) { c.beginPath(); c.moveTo(x + q * 5, y); c.quadraticCurveTo(x + q * 5 + Math.sin(t * 2 + q) * 5, y + 18, x + q * 6, y + 34); c.stroke(); }
    c.globalCompositeOperation = 'lighter'; glow(c, x, y - 3, 20, `rgba(${col},0.4)`); c.globalCompositeOperation = 'source-over';
  }
}

// ---------- 잠수정 ----------
function diveDrawSub(c) {
  // 심해 잠수정 (2026-12 재작업): 길이 약 1.8배 · 압력 선체 판재 · 아크릴 관측 돔(조종사 실루엣) · 함교탑(잠망경 · 항해등)
  //  · 수평타/수직타 · 측면 추진기(벡터) · 덕트 프로펠러 · 집게팔 2개 · 밸러스트 탱크 · 선체 번호 · 손상 · 거품 항적
  const V = G.dive, P = S.player, ab = V.gear === 'abyss', t = G.t, a = P._lastDir ?? 0, pw = V.pw > 0, hf = V.hull / (V.hullm || 1), mv = P._moving && pw;
  const K = 1.75; // 그림 배율
  c.save(); c.translate(P.x, P.y); c.rotate(a); c.scale(K, K);
  const hullA = ab ? '#d8a840' : '#e8c860', hullB = ab ? '#9a7424' : '#b8963a', hullC = ab ? '#4a3410' : '#6a5420';
  // 해저에 비친 그림자
  c.fillStyle = 'rgba(0,0,0,0.28)'; c.beginPath(); c.ellipse(8, 16, 66, 24, 0, 0, TAU); c.fill();
  // 밸러스트 탱크 (선체 양옆 원통)
  for (const sy of [-21, 21]) { const g = c.createLinearGradient(0, sy - 7, 0, sy + 7); g.addColorStop(0, '#5a6066'); g.addColorStop(0.5, '#9aa2a8'); g.addColorStop(1, '#3a4046'); c.fillStyle = g; c.beginPath(); c.roundRect ? c.roundRect(-40, sy - 6, 66, 12, 6) : c.rect(-40, sy - 6, 66, 12); c.fill(); c.strokeStyle = '#1a1a1a'; c.lineWidth = 1.2; c.stroke(); c.strokeStyle = 'rgba(0,0,0,0.3)'; for (let x = -30; x < 24; x += 12) { c.beginPath(); c.moveTo(x, sy - 6); c.lineTo(x, sy + 6); c.stroke(); } }
  // 수평타 (선미) · 수직타
  c.fillStyle = hullC; c.strokeStyle = '#111'; c.lineWidth = 1.5;
  for (const sg of [-1, 1]) { c.beginPath(); c.moveTo(-44, 14 * sg); c.lineTo(-62, 34 * sg); c.lineTo(-70, 34 * sg); c.lineTo(-62, 12 * sg); c.closePath(); c.fill(); c.stroke(); }
  c.fillStyle = hullB; c.beginPath(); c.moveTo(-50, -3); c.lineTo(-72, -2); c.lineTo(-72, 2); c.lineTo(-50, 3); c.closePath(); c.fill(); c.stroke();
  // 선수 수평타
  for (const sg of [-1, 1]) { c.fillStyle = hullC; c.beginPath(); c.moveTo(26, 18 * sg); c.lineTo(16, 32 * sg); c.lineTo(10, 32 * sg); c.lineTo(14, 18 * sg); c.closePath(); c.fill(); c.stroke(); }
  // 압력 선체
  const g = c.createLinearGradient(0, -24, 0, 24); g.addColorStop(0, hullA); g.addColorStop(0.35, hullB); g.addColorStop(1, hullC);
  c.fillStyle = g; c.beginPath(); c.moveTo(-56, 0); c.bezierCurveTo(-56, -22, -20, -24, 20, -22); c.bezierCurveTo(46, -20, 58, -12, 60, 0); c.bezierCurveTo(58, 12, 46, 20, 20, 22); c.bezierCurveTo(-20, 24, -56, 22, -56, 0); c.closePath(); c.fill();
  c.strokeStyle = '#0e0e0e'; c.lineWidth = 2.2; c.stroke();
  // 판재 이음매 · 리벳
  c.save(); c.clip(); c.strokeStyle = 'rgba(0,0,0,0.28)'; c.lineWidth = 1;
  for (const x of [-38, -20, -2, 16, 34]) { c.beginPath(); c.moveTo(x, -26); c.lineTo(x, 26); c.stroke(); }
  c.beginPath(); c.moveTo(-60, -9); c.lineTo(62, -9); c.moveTo(-60, 9); c.lineTo(62, 9); c.stroke();
  c.fillStyle = 'rgba(0,0,0,0.35)'; for (let x = -46; x < 50; x += 6) { c.fillRect(x, -9.6, 1.3, 1.3); c.fillRect(x, 8.4, 1.3, 1.3); }
  c.fillStyle = 'rgba(255,255,255,0.22)'; c.beginPath(); c.ellipse(4, -14, 40, 4, 0, 0, TAU); c.fill(); // 윗면 반사광
  // 경고 줄무늬 (선미)
  c.fillStyle = 'rgba(20,20,20,0.6)'; for (let k = 0; k < 4; k++) { c.beginPath(); c.moveTo(-54 + k * 6, -20); c.lineTo(-50 + k * 6, -20); c.lineTo(-58 + k * 6, 20); c.lineTo(-62 + k * 6, 20); c.closePath(); c.fill(); }
  c.restore();
  if (ab) { c.fillStyle = '#111'; for (let k = 0; k < 6; k++) c.fillRect(-30 + k * 9, -23, 5, 3); if (S.deep.gear.shield) { c.strokeStyle = `rgba(194,122,255,${0.5 + Math.sin(t * 4) * 0.2})`; c.lineWidth = 1.5; c.beginPath(); c.ellipse(0, 0, 70, 32, 0, 0, TAU); c.stroke(); } }
  // 선체 번호
  c.fillStyle = 'rgba(20,20,20,0.75)'; c.font = 'bold 6px monospace'; c.textAlign = 'center'; c.fillText(ab ? 'BZ-DSV 2' : 'BZ-DSV 1', -24, 18);
  // 함교탑 (위에서 본 유선형 탑) · 잠망경 · 안테나 · 항해등
  const sg2 = c.createLinearGradient(0, -9, 0, 9); sg2.addColorStop(0, hullA); sg2.addColorStop(1, hullC);
  c.fillStyle = sg2; c.beginPath(); c.moveTo(-22, 0); c.bezierCurveTo(-22, -9, 0, -10, 8, -6); c.lineTo(12, 0); c.lineTo(8, 6); c.bezierCurveTo(0, 10, -22, 9, -22, 0); c.fill(); c.strokeStyle = '#111'; c.lineWidth = 1.5; c.stroke();
  c.fillStyle = '#2a2a2a'; c.beginPath(); c.arc(-2, 0, 2.6, 0, TAU); c.fill(); c.strokeStyle = '#444'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(-12, 0); c.lineTo(-30, 0); c.stroke();
  const blink = (t * 1.5 % 1) < 0.15; c.fillStyle = blink ? '#ff4a3a' : '#5a1a14'; c.beginPath(); c.arc(-18, -6, 1.8, 0, TAU); c.fill(); c.fillStyle = blink ? '#4aff8a' : '#144a24'; c.beginPath(); c.arc(-18, 6, 1.8, 0, TAU); c.fill();
  // 아크릴 관측 돔 (안에 조종석 불빛 · 조종사)
  const dg = c.createRadialGradient(46, -3, 1, 44, 0, 15); dg.addColorStop(0, pw ? 'rgba(220,245,255,0.95)' : 'rgba(60,90,110,0.9)'); dg.addColorStop(0.6, pw ? 'rgba(110,200,240,0.75)' : 'rgba(30,60,80,0.85)'); dg.addColorStop(1, 'rgba(20,50,70,0.9)');
  c.fillStyle = dg; c.beginPath(); c.ellipse(44, 0, 15, 14, 0, -Math.PI / 2, Math.PI / 2); c.lineTo(36, 14); c.lineTo(36, -14); c.closePath(); c.fill(); c.strokeStyle = '#222'; c.lineWidth = 2; c.stroke();
  c.fillStyle = 'rgba(30,24,20,0.8)'; c.beginPath(); c.arc(42, 0, 4.5, 0, TAU); c.fill(); c.fillStyle = 'rgba(255,211,106,0.8)'; c.fillRect(38, -2, 2, 4); // 조종사 · 계기
  c.fillStyle = 'rgba(255,255,255,0.6)'; c.beginPath(); c.ellipse(48, -6, 4, 2, -0.5, 0, TAU); c.fill();
  // 집게팔 2개 (화물 수집 · 관절 움직임)
  for (const sg of [-1, 1]) {
    const w = Math.sin(t * 1.6 + sg) * 0.25 + (V.cargo.length ? 0.1 : 0);
    c.save(); c.translate(52, 11 * sg); c.rotate(0.35 * sg + w * sg); c.strokeStyle = '#4a4a4a'; c.lineWidth = 3; c.beginPath(); c.moveTo(0, 0); c.lineTo(10, 0); c.stroke();
    c.translate(10, 0); c.rotate(-0.6 * sg); c.lineWidth = 2.4; c.beginPath(); c.moveTo(0, 0); c.lineTo(9, 0); c.stroke();
    c.strokeStyle = '#ffb347'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(9, 0); c.lineTo(13, -2 - Math.abs(w) * 4); c.moveTo(9, 0); c.lineTo(13, 2 + Math.abs(w) * 4); c.stroke();
    c.fillStyle = '#2a2a2a'; c.beginPath(); c.arc(0, 0, 2, 0, TAU); c.fill(); c.restore();
  }
  // 탐조등 (선수 양쪽)
  c.fillStyle = pw ? '#fff6c8' : '#444'; c.beginPath(); c.arc(54, -15, 3, 0, TAU); c.arc(54, 15, 3, 0, TAU); c.fill();
  // 측면 추진기 (진행 방향에 따라 기울어짐)
  for (const sg of [-1, 1]) { c.save(); c.translate(-14, 27 * sg); c.rotate(mv ? Math.sin(t * 2) * 0.15 : 0); c.fillStyle = '#3a3e42'; c.fillRect(-7, -4, 14, 8); c.strokeStyle = '#111'; c.lineWidth = 1; c.strokeRect(-7, -4, 14, 8); c.fillStyle = mv ? '#9fe6ff' : '#2a4a5a'; c.fillRect(-9, -2, 2, 4); c.restore(); }
  // 덕트 프로펠러 (덮개 + 회전 날개)
  c.fillStyle = '#2e3236'; c.beginPath(); c.ellipse(-62, 0, 6, 13, 0, 0, TAU); c.fill(); c.strokeStyle = '#111'; c.lineWidth = 1.5; c.stroke();
  const sp = mv ? t * 34 : t * 3; c.fillStyle = '#b0b0b0';
  for (let k = 0; k < 4; k++) { const ang = sp + k * TAU / 4; c.beginPath(); c.ellipse(-64, Math.sin(ang) * 9, 2, Math.abs(Math.cos(ang)) * 8 + 1.5, 0, 0, TAU); c.fill(); }
  c.fillStyle = '#ffd36a'; c.beginPath(); c.arc(-64, 0, 2, 0, TAU); c.fill();
  // 선체 손상
  if (hf < 0.5) { c.strokeStyle = 'rgba(20,10,5,0.85)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(-20, -16); c.lineTo(-10, -6); c.lineTo(-16, 4); c.stroke(); c.fillStyle = 'rgba(40,20,10,0.5)'; c.beginPath(); c.ellipse(-14, -6, 8, 5, 0.4, 0, TAU); c.fill(); if (hf < 0.25) { c.beginPath(); c.moveTo(14, 8); c.lineTo(24, 18); c.lineTo(20, 4); c.stroke(); } }
  c.restore();
  // 거품 항적 · 손상 스파크 · 누수 거품
  if (mv && Math.random() < 0.7) { const bx = P.x - Math.cos(a) * 66 * K + rand(-6, 6), by = P.y - Math.sin(a) * 66 * K + rand(-6, 6); addFx('smoke', bx, by, 6 + Math.random() * 5, 'rgba(210,240,255,0.5)'); }
  if (Math.random() < 0.08) addFx('smoke', P.x + rand(-40, 40), P.y - 20, 4, 'rgba(210,240,255,0.4)');
  if (hf < 0.35 && Math.random() < 0.3) addFx('spark', P.x + rand(-50, 50), P.y + rand(-20, 20), 4, '#9fe6ff');
  if (hf < 0.5 && Math.random() < 0.25) addFx('smoke', P.x + rand(-30, 30), P.y + rand(-20, 20), 5, 'rgba(200,230,255,0.55)');
  // 전방 탐조등 빛줄기 (두 줄기)
  if (pw) { c.save(); c.globalCompositeOperation = 'lighter'; c.translate(P.x, P.y); c.rotate(a);
    for (const sg of [-1, 1]) { const lg = c.createLinearGradient(95, 0, 620, 0); lg.addColorStop(0, 'rgba(255,250,210,0.24)'); lg.addColorStop(1, 'rgba(255,250,210,0)'); c.fillStyle = lg; c.beginPath(); c.moveTo(95, 26 * sg - 6); c.lineTo(620, 26 * sg + 150 * sg - 110); c.lineTo(620, 26 * sg + 150 * sg + 40 * sg); c.lineTo(95, 26 * sg + 6); c.closePath(); c.fill(); }
    c.restore(); }
}
// 잠수부(잠수 장비 · 잠수복): 플레이어 위에 산소통 · 부력 조끼 · 헬멧/마스크 · 오리발 · 헤드램프 · 호흡 거품
function diveDrawDiver(c) {
  const V = G.dive; if (!V || V.mode === 'sub') return;
  const P = S.player, a = P._lastDir ?? 0, suit = V.gear === 'suit', t = G.t, kick = Math.sin(t * (P._moving ? 10 : 2.5));
  c.save(); c.translate(P.x, P.y); c.rotate(a); c.scale(1.3, 1.3);
  // 오리발 (발차기)
  c.fillStyle = suit ? '#2a2a2a' : '#1a3a5a';
  for (const sg of [-1, 1]) { const k = kick * 3 * sg; c.beginPath(); c.moveTo(-14, 4 * sg); c.lineTo(-31, 9 * sg + k); c.lineTo(-30, 2 * sg + k * 0.5); c.closePath(); c.fill(); c.strokeStyle = '#ffd36a'; c.lineWidth = 0.8; c.stroke(); }
  // 산소통 (쌍통 · 밸브)
  for (const sy of suit ? [-4, 4] : [0]) { const g = c.createLinearGradient(0, sy - 3.5, 0, sy + 3.5); g.addColorStop(0, suit ? '#e8c860' : '#c8d4e0'); g.addColorStop(1, suit ? '#8a6a20' : '#6a7a8a'); c.fillStyle = g; c.beginPath(); c.roundRect ? c.roundRect(-19, sy - 3.5, 15, 7, 3.5) : c.rect(-19, sy - 3.5, 15, 7); c.fill(); c.strokeStyle = '#111'; c.lineWidth = 1; c.stroke(); }
  c.fillStyle = '#3a3a3a'; c.fillRect(-21, -1.5, 3, 3);
  // 부력 조끼
  c.fillStyle = suit ? '#3a3a40' : '#2a4a6a'; c.beginPath(); c.ellipse(-3, 0, 8, 10, 0, 0, TAU); c.fill(); c.strokeStyle = '#111'; c.lineWidth = 1; c.stroke();
  c.fillStyle = '#ffb347'; c.fillRect(-6, -9, 2, 4); c.fillRect(-6, 5, 2, 4);
  // 헬멧 (잠수복: 놋쇠 헬멧 · 둥근 창 3개 / 기본: 마스크)
  if (suit) { c.fillStyle = '#c8963a'; c.beginPath(); c.arc(7, 0, 9, 0, TAU); c.fill(); c.strokeStyle = '#5a3a10'; c.lineWidth = 1.5; c.stroke(); c.fillStyle = '#7fd8ff'; c.beginPath(); c.arc(12, 0, 3.6, 0, TAU); c.arc(7, -6, 2, 0, TAU); c.arc(7, 6, 2, 0, TAU); c.fill(); c.strokeStyle = '#8a6a20'; c.lineWidth = 1; c.stroke(); c.fillStyle = '#fff6c8'; c.fillRect(14, -1, 3, 2); }
  else { c.fillStyle = '#3a4a5a'; c.beginPath(); c.arc(6, 0, 6.5, 0, TAU); c.fill(); c.strokeStyle = '#111'; c.lineWidth = 1; c.stroke(); c.fillStyle = '#7fd8ff'; c.beginPath(); c.ellipse(9.5, 0, 2.5, 4.5, 0, 0, TAU); c.fill(); c.strokeStyle = '#1a1a1a'; c.beginPath(); c.moveTo(4, 5); c.quadraticCurveTo(-4, 9, -10, 3); c.stroke(); }
  c.restore();
  // 호흡 거품 (일정 간격으로 떠오른다)
  if ((t * 1.2 % 1) < 0.05 && Math.random() < 0.8) for (let k = 0; k < 3; k++) addFx('smoke', P.x + Math.cos(a) * 10 + rand(-4, 4), P.y + Math.sin(a) * 10 - k * 6, 3 + k, 'rgba(220,245,255,0.6)');
  if (suit) { c.save(); c.globalCompositeOperation = 'lighter'; c.translate(P.x, P.y); c.rotate(a); const lg = c.createLinearGradient(20, 0, 320, 0); lg.addColorStop(0, 'rgba(255,250,210,0.24)'); lg.addColorStop(1, 'rgba(255,250,210,0)'); c.fillStyle = lg; c.beginPath(); c.moveTo(20, -6); c.lineTo(320, -85); c.lineTo(320, 85); c.lineTo(20, 6); c.closePath(); c.fill(); c.restore(); }
}

// ---------- 해저 지점 외형 ----------
function diveDrawSite(c, sid, s) {
  const t = G.t;
  c.save(); c.lineWidth = 3; c.strokeStyle = 'rgba(20,30,36,0.9)';
  if (sid === 'sunkcity') {
    // 무너진 고층 건물 · 창문 · 도로 · 해저 케이블
    c.fillStyle = 'rgba(70,74,70,0.95)'; c.fillRect(s.x - 1100, s.y + 520, 2200, 90); c.strokeStyle = 'rgba(220,210,120,0.5)'; c.setLineDash([40, 30]); c.beginPath(); c.moveTo(s.x - 1100, s.y + 565); c.lineTo(s.x + 1100, s.y + 565); c.stroke(); c.setLineDash([]);
    for (let k = 0; k < 14; k++) {
      const x = s.x + ((k * 397) % 1800) - 900, y = s.y + ((k * 613) % 1400) - 700, w = 120 + (k * 53) % 160, h = 90 + (k * 71) % 140, tilt = ((k * 37) % 7 - 3) * 0.04;
      c.save(); c.translate(x + w / 2, y + h / 2); c.rotate(tilt);
      c.fillStyle = k % 3 ? 'rgba(58,72,76,0.95)' : 'rgba(76,80,70,0.95)'; c.fillRect(-w / 2, -h / 2, w, h); c.strokeStyle = '#141c20'; c.lineWidth = 3; c.strokeRect(-w / 2, -h / 2, w, h);
      for (let wy = -h / 2 + 12; wy < h / 2 - 14; wy += 22) for (let wx = -w / 2 + 10; wx < w / 2 - 14; wx += 22) { const lit = dh(k, wx * 7 + wy, 3) < 0.06 && (t * 0.7 + wx) % 3 < 1.5; c.fillStyle = lit ? 'rgba(255,230,150,0.9)' : 'rgba(10,20,24,0.85)'; c.fillRect(wx, wy, 12, 12); }
      c.fillStyle = 'rgba(90,130,80,0.6)'; c.fillRect(-w / 2, -h / 2, w, 8); // 지붕의 해조류
      if (k % 4 === 0) { c.strokeStyle = 'rgba(30,24,20,0.9)'; c.lineWidth = 3; c.beginPath(); c.moveTo(-w / 4, -h / 2); c.lineTo(0, -h / 6); c.lineTo(-w / 6, h / 4); c.stroke(); }
      c.restore();
    }
    // 뒤집힌 자동차
    for (let k = 0; k < 4; k++) { const x = s.x - 700 + k * 380, y = s.y + 560 + (k % 2 ? 20 : -16); c.save(); c.translate(x, y); c.rotate(k * 0.7); c.fillStyle = ['#7a3a2a', '#3a5a7a', '#8a8a7a', '#5a6a3a'][k]; c.fillRect(-26, -12, 52, 24); c.fillStyle = '#111'; c.fillRect(-20, -15, 10, 4); c.fillRect(10, -15, 10, 4); c.fillRect(-20, 11, 10, 4); c.fillRect(10, 11, 10, 4); c.restore(); }
    // 도로 표지판
    c.fillStyle = '#2a5a3a'; c.fillRect(s.x - 46, s.y - 30, 92, 40); c.strokeStyle = '#ddd'; c.lineWidth = 2; c.strokeRect(s.x - 42, s.y - 26, 84, 32); c.fillStyle = '#888'; c.fillRect(s.x - 3, s.y + 10, 6, 40);
    c.strokeStyle = 'rgba(60,60,60,0.9)'; c.lineWidth = 8; c.beginPath(); c.moveTo(s.x - 700, s.y + 420); c.bezierCurveTo(s.x - 1400, s.y + 900, s.x - 1900, s.y + 1300, s.x - 2600, s.y + 1800); c.stroke();
  } else if (sid === 'deepobs') {
    // 해저 관측소: 갈비뼈 돔 · 깨진 패널 · 안테나 · 깜박이는 전등
    c.fillStyle = 'rgba(40,52,60,0.96)'; c.fillRect(s.x - 320, s.y - 10, 640, 60); c.strokeStyle = '#0c1418'; c.strokeRect(s.x - 320, s.y - 10, 640, 60);
    c.fillStyle = 'rgba(56,76,88,0.95)'; c.beginPath(); c.arc(s.x, s.y, 260, Math.PI, 0); c.closePath(); c.fill(); c.stroke();
    c.strokeStyle = 'rgba(120,150,160,0.7)'; c.lineWidth = 3; for (let k = 1; k < 8; k++) { const a = Math.PI + k * Math.PI / 8; c.beginPath(); c.moveTo(s.x, s.y); c.lineTo(s.x + Math.cos(a) * 260, s.y + Math.sin(a) * 260); c.stroke(); } for (const rr of [90, 170]) { c.beginPath(); c.arc(s.x, s.y, rr, Math.PI, 0); c.stroke(); }
    for (let k = 0; k < 7; k++) { const a = Math.PI + (k + 0.5) * Math.PI / 7, rr = 215; c.fillStyle = k === 2 ? 'rgba(10,14,18,0.95)' : 'rgba(100,170,200,0.35)'; c.beginPath(); c.arc(s.x + Math.cos(a) * rr, s.y + Math.sin(a) * rr, 18, 0, TAU); c.fill(); }
    c.strokeStyle = '#0a0e12'; c.lineWidth = 3; c.beginPath(); c.moveTo(s.x - 130, s.y - 210); c.lineTo(s.x - 100, s.y - 160); c.lineTo(s.x - 140, s.y - 120); c.stroke(); // 깨진 부분
    c.strokeStyle = '#8a9aa0'; c.lineWidth = 4; c.beginPath(); c.moveTo(s.x + 180, s.y - 180); c.lineTo(s.x + 240, s.y - 330); c.stroke(); c.beginPath(); c.arc(s.x + 240, s.y - 330, 10, 0, TAU); c.stroke();
    if ((t * 1.5 | 0) % 2) { c.globalCompositeOperation = 'lighter'; glow(c, s.x, s.y - 120, 46, 'rgba(255,240,180,0.7)'); glow(c, s.x + 240, s.y - 330, 20, 'rgba(255,90,58,0.7)'); c.globalCompositeOperation = 'source-over'; }
    c.strokeStyle = 'rgba(60,60,60,0.9)'; c.lineWidth = 8; c.beginPath(); c.moveTo(s.x - 320, s.y + 20); c.lineTo(s.x - 900, s.y - 200); c.stroke();
  } else if (sid === 'convoy') {
    // 침몰한 화물선 세 척: 선체 갈비뼈 · 갑판 · 흩어진 컨테이너
    for (let k = -1; k <= 1; k++) {
      c.save(); c.translate(s.x + k * 520, s.y + k * 80); c.rotate(0.3 * k);
      c.fillStyle = 'rgba(70,52,40,0.95)'; c.beginPath(); c.moveTo(-230, -50); c.lineTo(190, -50); c.lineTo(240, 0); c.lineTo(190, 50); c.lineTo(-230, 50); c.closePath(); c.fill(); c.strokeStyle = '#1a120c'; c.lineWidth = 3; c.stroke();
      c.strokeStyle = 'rgba(30,20,14,0.8)'; c.lineWidth = 2; for (let q = -200; q < 180; q += 28) { c.beginPath(); c.moveTo(q, -50); c.lineTo(q, 50); c.stroke(); }
      c.fillStyle = 'rgba(90,80,70,0.95)'; c.fillRect(-200, -24, 70, 48); c.strokeRect(-200, -24, 70, 48);
      c.fillStyle = 'rgba(20,14,10,0.9)'; c.beginPath(); c.ellipse(60, 10, 40, 20, 0.4, 0, TAU); c.fill(); // 선체의 구멍
      c.strokeStyle = '#3a2a1a'; c.lineWidth = 5; c.beginPath(); c.moveTo(-60, 0); c.lineTo(-60 + (k + 2) * 30, -120); c.stroke(); // 부러진 돛대
      c.restore();
    }
    const cols = ['#8a4a32', '#3a6a7a', '#7a7a3a', '#5a3a6a', '#6a6a6a'];
    for (let k = 0; k < 9; k++) { const x = s.x + ((k * 431) % 1500) - 750, y = s.y + ((k * 277) % 500) - 250 + 160; c.save(); c.translate(x, y); c.rotate(k * 0.9); c.fillStyle = cols[k % 5]; c.fillRect(-36, -16, 72, 32); c.strokeStyle = 'rgba(0,0,0,0.6)'; c.lineWidth = 2; c.strokeRect(-36, -16, 72, 32); for (let q = -28; q < 36; q += 10) { c.beginPath(); c.moveTo(q, -16); c.lineTo(q, 16); c.stroke(); } c.restore(); }
  } else if (sid === 'vents') {
    // 열수 분출공: 굴뚝 · 열기 · 관벌레 · 변형 군락
    for (let k = 0; k < 5; k++) {
      const x = s.x + (k - 2) * 160, y = s.y + ((k * 97) % 120) - 60, h = 100 + (k * 37) % 60;
      c.fillStyle = 'rgba(30,24,22,0.98)'; c.beginPath(); c.moveTo(x - 55, y + 40); c.lineTo(x - 18, y - h); c.lineTo(x + 18, y - h); c.lineTo(x + 55, y + 40); c.closePath(); c.fill(); c.strokeStyle = '#0a0806'; c.lineWidth = 3; c.stroke();
      c.fillStyle = 'rgba(200,120,60,0.6)'; c.fillRect(x - 10, y - h, 20, 6);
      c.globalCompositeOperation = 'lighter'; glow(c, x, y - h, 34 + Math.sin(t * 5 + k) * 6, 'rgba(255,140,60,0.55)'); c.globalCompositeOperation = 'source-over';
      if (Math.random() < 0.35) addFx('smoke', x + rand(-6, 6), y - h - 6, 16, 'rgba(40,36,34,0.6)');
      for (let q = 0; q < 5; q++) { const tx = x - 60 + q * 30, ty = y + 50; c.fillStyle = '#e8e0d0'; c.fillRect(tx - 2, ty - 24, 4, 24); c.fillStyle = '#e03a3a'; c.beginPath(); c.arc(tx, ty - 24, 4 + Math.sin(t * 4 + q) * 1, 0, TAU); c.fill(); }
    }
    c.fillStyle = 'rgba(170,80,60,0.6)'; for (let k = 0; k < 12; k++) { const a = k / 12 * TAU, rr = 330 + (k % 3) * 30; c.beginPath(); c.arc(s.x + Math.cos(a) * rr, s.y + Math.sin(a) * rr * 0.6, 16 + (k % 4) * 4, 0, TAU); c.fill(); }
  } else if (sid === 'blacktrench') {
    // 검은 해구: 절벽 단면 · 세 개의 원이 새겨진 외벽 · 공명 기둥
    const g = c.createLinearGradient(0, s.y - 220, 0, s.y + 220); g.addColorStop(0, 'rgba(30,24,40,0.95)'); g.addColorStop(0.5, 'rgba(2,0,6,1)'); g.addColorStop(1, 'rgba(30,24,40,0.95)');
    c.fillStyle = g; c.fillRect(s.x - 1100, s.y - 220, 2200, 440);
    c.strokeStyle = 'rgba(80,60,100,0.8)'; c.lineWidth = 3; for (const sy of [-1, 1]) { c.beginPath(); for (let x = -1100; x <= 1100; x += 60) c.lineTo(s.x + x, s.y + sy * (200 + Math.sin(x * 0.03) * 20)); c.stroke(); }
    c.fillStyle = 'rgba(40,36,50,0.98)'; c.fillRect(s.x - 260, s.y - 150, 520, 300); c.strokeStyle = 'rgba(120,100,140,0.9)'; c.strokeRect(s.x - 260, s.y - 150, 520, 300);
    c.strokeStyle = 'rgba(80,70,96,0.8)'; c.lineWidth = 2; for (let k = -240; k < 260; k += 40) { c.beginPath(); c.moveTo(s.x + k, s.y - 150); c.lineTo(s.x + k, s.y + 150); c.stroke(); }
    const pl = 0.6 + Math.sin(t * 1.6) * 0.3;
    c.strokeStyle = `rgba(194,122,255,${pl})`; c.lineWidth = 6; for (const dx of [-110, 0, 110]) { c.beginPath(); c.arc(s.x + dx, s.y, 70, 0, TAU); c.stroke(); }
    c.globalCompositeOperation = 'lighter'; for (const dx of [-110, 0, 110]) glow(c, s.x + dx, s.y, 90, `rgba(194,122,255,${0.25 * pl})`); c.globalCompositeOperation = 'source-over';
    for (let k = 0; k < 6; k++) { const x = s.x - 900 + k * 360, y = s.y + (k % 2 ? 170 : -170); c.fillStyle = '#1a1028'; c.beginPath(); c.moveTo(x - 16, y); c.lineTo(x, y - 90 * (k % 2 ? -1 : 1)); c.lineTo(x + 16, y); c.closePath(); c.fill(); c.strokeStyle = 'rgba(194,122,255,0.7)'; c.lineWidth = 2; c.stroke(); }
  }
  c.fillStyle = '#cfefff'; c.font = 'bold 16px "Noto Sans KR",sans-serif'; c.textAlign = 'center'; c.strokeStyle = 'rgba(0,0,0,0.8)'; c.lineWidth = 4; const lbl = `${s.name} · ${s.depth}m`; c.strokeText(lbl, s.x, s.y - 320); c.fillText(lbl, s.x, s.y - 320);
  c.restore();
}
// ---------- 해저 기지 ----------
function diveDrawOutpost(c, o) {
  const mods = Object.keys(o.m), t = G.t;
  // 연결 통로
  c.strokeStyle = '#3a5060'; c.lineWidth = 18; mods.forEach((k, q) => { const a = q / mods.length * TAU - Math.PI / 2; c.beginPath(); c.moveTo(o.x, o.y); c.lineTo(o.x + Math.cos(a) * 120, o.y + Math.sin(a) * 120); c.stroke(); });
  c.strokeStyle = 'rgba(159,230,255,0.35)'; c.lineWidth = 2; mods.forEach((k, q) => { const a = q / mods.length * TAU - Math.PI / 2; c.beginPath(); c.moveTo(o.x, o.y); c.lineTo(o.x + Math.cos(a) * 120, o.y + Math.sin(a) * 120); c.stroke(); });
  // 본체 (압력 차폐실)
  const g = c.createRadialGradient(o.x - 20, o.y - 20, 10, o.x, o.y, 84); g.addColorStop(0, '#5a7a8a'); g.addColorStop(1, '#22323e');
  c.fillStyle = g; c.strokeStyle = '#9fe6ff'; c.lineWidth = 3; c.beginPath(); c.arc(o.x, o.y, 80, 0, TAU); c.fill(); c.stroke();
  for (let k = 0; k < 8; k++) { const a = k / 8 * TAU + 0.2; c.fillStyle = (t * 0.8 + k) % 4 < 3 ? 'rgba(255,230,150,0.85)' : 'rgba(60,60,40,0.8)'; c.beginPath(); c.arc(o.x + Math.cos(a) * 58, o.y + Math.sin(a) * 58, 6, 0, TAU); c.fill(); }
  c.fillStyle = '#1a2630'; c.beginPath(); c.arc(o.x, o.y, 26, 0, TAU); c.fill(); c.strokeStyle = '#9fe6ff'; c.lineWidth = 2; c.stroke();
  // 모듈
  mods.forEach((k, q) => {
    const a = q / mods.length * TAU - Math.PI / 2, x = o.x + Math.cos(a) * 120, y = o.y + Math.sin(a) * 120;
    c.fillStyle = k === 'press' ? '#4a6a80' : k === 'lab' ? '#4a3a60' : k === 'o2' ? '#2a5a60' : '#3a5060'; c.strokeStyle = '#9fe6ff'; c.lineWidth = 2;
    c.beginPath(); c.arc(x, y, 34, 0, TAU); c.fill(); c.stroke();
    if (k === 'sonar') { c.strokeStyle = `rgba(127,255,176,${0.6 - ((t % 2) / 2) * 0.6})`; c.beginPath(); c.arc(x, y, 34 + (t % 2) * 40, 0, TAU); c.stroke(); }
    if (k === 'o2' && Math.random() < 0.2) (G.diveBub = G.diveBub || []).push({ x: x + rand(-10, 10), y: y - 20, t: 0, w: rand(0, 6) });
    if (k === 'buoy') { c.strokeStyle = '#888'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 30, y - 60); c.stroke(); c.fillStyle = '#ff6a3a'; c.beginPath(); c.arc(x + 30, y - 60, 7, 0, TAU); c.fill(); }
    c.fillStyle = '#cfefff'; c.font = '11px "Noto Sans KR",sans-serif'; c.textAlign = 'center'; c.fillText(DEEP_MOD[k].name, x, y + 4);
  });
  c.globalCompositeOperation = 'lighter'; glow(c, o.x, o.y, 40 + Math.sin(t * 2) * 6, 'rgba(127,224,255,0.4)'); c.globalCompositeOperation = 'source-over';
  c.fillStyle = '#cfefff'; c.font = 'bold 13px "Noto Sans KR",sans-serif'; c.textAlign = 'center'; c.fillText(diveOutName(o), o.x, o.y - 170);
}

// ---------- 심해 생물 (군락 비행 개체를 해저 생물로 바꾼 것) ----------
// shelf: 뱀장어(빠르고 약함) · deep: 아귀(유인등) · 해파리(느림 · 전기) · abyssal: 대왕오징어(돌진) · trench: 공명 개체(단단함)
const DEEP_FOE = {
  eel:    { name: '변이 뱀장어', spd: 1.35, hp: 0.8 },
  angler: { name: '심해 아귀', spd: 1.0, hp: 1.3 },
  jelly:  { name: '방전 해파리', spd: 0.45, hp: 1.6 },
  squid:  { name: '심연 오징어', spd: 0.9, hp: 1.8 },
  reso:   { name: '공명 개체', spd: 0.85, hp: 2.4 },
};
function deepFoeSkin(e, zid) {
  const k = zid === 'shelf' || zid === 'coast' ? 'eel' : zid === 'deep' ? (Math.random() < 0.6 ? 'angler' : 'jelly') : zid === 'abyssal' ? (Math.random() < 0.5 ? 'squid' : 'angler') : 'reso';
  const d = DEEP_FOE[k]; e.deepK = k; e.spd *= d.spd; e.hp *= d.hp; e.maxhp *= d.hp; e.ph = rand(0, TAU);
  if (k === 'squid') e.r = 22; if (k === 'reso') e.r = 20;
  return e;
}
function deepFoeTick(dt) {
  const P = S.player;
  for (const e of G.enemies) {
    if (!e.deepK || e.dead) continue;
    if (e.deepK === 'jelly' && d2(e.x, e.y, P.x, P.y) < 110 * 110) { e._zT = (e._zT || 0) - dt; if (e._zT <= 0) { e._zT = 1.2; hurtPlayer(6, 'hazard'); G.bolts.push(mkBolt(e.x, e.y, P.x, P.y, '#9fe6ff')); SFX.play('zap'); } }
    if (e.deepK === 'squid') { e._dT = (e._dT || rand(2, 4)) - dt; if (e._dT <= 0) { e._dT = rand(3, 5); const a = Math.atan2(P.y - e.y, P.x - e.x); e.kbx += Math.cos(a) * 700; e.kby += Math.sin(a) * 700; addFx('smoke', e.x, e.y, 26, 'rgba(10,10,20,0.75)'); } }
  }
}
function deepFoeClear() { for (const e of G.enemies) if (e.deepK && !e.dead) e.dead = true; }
function drawDeepFoe(c, e) {
  const t = G.t, k = e.deepK, baked = artDeep(c, e);
  c.save(); c.translate(e.x, e.y); c.rotate(e.face);
  if (baked) { /* 구운 그림 */ }
  else if (k === 'eel') {
    c.strokeStyle = '#3a5a3a'; c.lineWidth = 9; c.lineCap = 'round'; c.beginPath();
    for (let q = 0; q <= 8; q++) { const x = 18 - q * 6, y = Math.sin(t * 10 + e.ph - q * 0.8) * q * 1.4; q ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke();
    c.strokeStyle = '#6a8a4a'; c.lineWidth = 3; c.stroke(); c.lineCap = 'butt';
    c.fillStyle = '#ffd36a'; c.beginPath(); c.arc(16, -3, 2, 0, TAU); c.fill();
  } else if (k === 'angler') {
    c.fillStyle = '#2a2a34'; c.beginPath(); c.ellipse(0, 0, 18, 14, 0, 0, TAU); c.fill(); c.strokeStyle = '#0a0a10'; c.lineWidth = 2; c.stroke();
    c.fillStyle = '#e8e0d0'; for (let q = -3; q <= 3; q++) { c.beginPath(); c.moveTo(14, q * 3); c.lineTo(20, q * 3 + 1.5); c.lineTo(14, q * 3 + 3); c.fill(); }
    c.fillStyle = '#2a2a34'; c.beginPath(); c.moveTo(-16, 0); c.lineTo(-28, -9 + Math.sin(t * 8) * 3); c.lineTo(-28, 9 + Math.sin(t * 8) * 3); c.closePath(); c.fill();
    c.strokeStyle = '#4a4a54'; c.lineWidth = 1.5; const lx = 26 + Math.sin(t * 2 + e.ph) * 3, ly = -14 + Math.cos(t * 2) * 3; c.beginPath(); c.moveTo(6, -10); c.quadraticCurveTo(16, -26, lx, ly); c.stroke();
    c.globalCompositeOperation = 'lighter'; glow(c, lx, ly, 16 + Math.sin(t * 5 + e.ph) * 4, 'rgba(180,255,220,0.9)'); c.globalCompositeOperation = 'source-over';
    c.fillStyle = '#ff5a3a'; c.beginPath(); c.arc(8, -6, 2.5, 0, TAU); c.fill();
  } else if (k === 'jelly') {
    c.rotate(-e.face - Math.PI / 2 * 0); const p = 1 + Math.sin(t * 3 + e.ph) * 0.15;
    c.fillStyle = 'rgba(127,200,255,0.45)'; c.beginPath(); c.ellipse(0, 0, 18 * p, 13 / p, 0, Math.PI, 0); c.fill(); c.strokeStyle = 'rgba(200,240,255,0.7)'; c.lineWidth = 1.5; c.stroke();
    for (let q = -3; q <= 3; q++) { c.beginPath(); c.moveTo(q * 5, 0); c.quadraticCurveTo(q * 5 + Math.sin(t * 3 + q) * 6, 16, q * 6, 30 + Math.sin(t * 2 + q) * 4); c.stroke(); }
    c.globalCompositeOperation = 'lighter'; glow(c, 0, -4, 26, 'rgba(127,200,255,0.55)'); if (Math.random() < 0.08) glow(c, 0, 0, 60, 'rgba(200,240,255,0.5)'); c.globalCompositeOperation = 'source-over';
  } else if (k === 'squid') {
    c.fillStyle = '#7a2a3a'; c.beginPath(); c.ellipse(8, 0, 22, 11, 0, 0, TAU); c.fill(); c.strokeStyle = '#2a0a10'; c.lineWidth = 2; c.stroke();
    c.beginPath(); c.moveTo(28, 0); c.lineTo(20, -12); c.lineTo(20, 12); c.closePath(); c.fill();
    c.strokeStyle = '#9a3a4a'; c.lineWidth = 3; c.lineCap = 'round'; for (let q = 0; q < 6; q++) { const oy = (q - 2.5) * 4; c.beginPath(); c.moveTo(-12, oy); c.quadraticCurveTo(-24, oy + Math.sin(t * 6 + q) * 6, -36 - (q % 2) * 6, oy * 1.6 + Math.sin(t * 5 + q) * 5); c.stroke(); } c.lineCap = 'butt';
    c.fillStyle = '#ffe08a'; c.beginPath(); c.arc(0, -6, 3, 0, TAU); c.arc(0, 6, 3, 0, TAU); c.fill();
  } else {
    c.rotate(t * 0.8); c.fillStyle = '#2a1a3a'; c.beginPath(); for (let q = 0; q < 6; q++) { const a = q / 6 * TAU, rr = q % 2 ? 12 : 22; c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } c.closePath(); c.fill(); c.strokeStyle = 'rgba(194,122,255,0.9)'; c.lineWidth = 2; c.stroke();
    c.globalCompositeOperation = 'lighter'; glow(c, 0, 0, 22 + Math.sin(t * 4 + e.ph) * 5, 'rgba(194,122,255,0.6)'); c.globalCompositeOperation = 'source-over';
  }
  c.restore();
  if (e.flash > 0) { c.globalCompositeOperation = 'lighter'; glow(c, e.x, e.y, e.r * 1.5, 'rgba(255,255,255,0.45)'); c.globalCompositeOperation = 'source-over'; }
  if (e.hp < e.maxhp) hpBar(c, e.x, e.y - e.r - 12, e.r * 1.8, e.hp / e.maxhp, '#e0503a');
}

// ---------- 어둠 · 조명 (반 해상도 오프스크린에 그려 겹친다) ----------
function diveDarkness(c, sx, sy, rad, dark, cone) {
  const W = Math.ceil(VW / 2), H = Math.ceil(VH / 2);
  let cv = G._darkCv; if (!cv) { cv = G._darkCv = document.createElement('canvas'); }
  if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
  const g = cv.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, W, H);
  g.fillStyle = `rgba(0,8,20,${dark})`; g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = 'destination-out';
  const x = sx / 2, y = sy / 2, r = rad / 2;
  const rg = g.createRadialGradient(x, y, r * 0.2, x, y, r); rg.addColorStop(0, 'rgba(0,0,0,0.9)'); rg.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = rg; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
  if (cone) {
    const L = cone.len / 2, a = cone.a, w = cone.w;
    const lg = g.createRadialGradient(x, y, 0, x, y, L); lg.addColorStop(0, 'rgba(0,0,0,0.95)'); lg.addColorStop(0.7, 'rgba(0,0,0,0.55)'); lg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = lg; g.beginPath(); g.moveTo(x, y); g.arc(x, y, L, a - w, a + w); g.closePath(); g.fill();
  }
  // 발광 지점: 해저 기지 · 소나 반응 지점은 어둠 속에서도 희미하게 보인다
  const z = G.cam.z;
  for (const o of S.deep.outs) { const ox = (VW / 2 + (o.x - G.cam.x) * z) / 2, oy = (VH / 2 + (o.y - G.cam.y) * z) / 2; if (ox < -100 || ox > W + 100 || oy < -100 || oy > H + 100) continue; const og = g.createRadialGradient(ox, oy, 0, ox, oy, 110 * z); og.addColorStop(0, 'rgba(0,0,0,0.7)'); og.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = og; g.beginPath(); g.arc(ox, oy, 110 * z, 0, TAU); g.fill(); }
  c.drawImage(cv, 0, 0, VW, VH);
}
