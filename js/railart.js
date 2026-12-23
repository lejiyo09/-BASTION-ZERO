'use strict';
// ============================================================
// 철도 그림 · 역 · 탑승 연출 (2026-12)
//  · 선로: 궤간을 넓히고(열차가 커졌다) 자갈 도상 · 침목 · 2단 레일 · 물 위는 트러스 교량
//  · 역: 모든 정류장(도시 · 단독 역)에 승강장 · 캐노피 · 역사 · 역명판 · 가로등 · 대합 의자 · 매표 창구([F])
//  · 열차: 기관차(디젤 장대 후드) + 객차/컨테이너/호퍼/탱크/장갑/정비 차량, 대차 · 연결기 · 전조등 · 배기 연기
//  · 탑승: 지휘관은 둘째 칸(전망 객차)에 앉는다. 카메라는 열차에 붙고 조금 멀어진다. 화면 위에 노선 진행 표시 · 속도선
// 그림만 바뀐다: 시간표 · 노선 위치 공식(civ.js lineSched)은 그대로다.
// ============================================================
const RAIL_G = 26;                 // 레일 반폭 (궤간 / 2)
const TRK = 62;                    // 복선: 선로 중심에서 각 선로까지 (열차는 진행 방향 오른쪽 선로로 달린다)
const CAR_L = 200, CAR_W = 66, CAR_GAP = 214, LOCO_L = 236;
// ---------- 역 목록 (결정적: 노선 정의로부터) ----------
let RAIL_ST = null;
let RAIL_CLOSED = new Set(); // 기존 저장의 플레이어 시설과 겹쳐 폐쇄된 중간역 (railOccNormalize)
function railStations() {
  if (RAIL_ST) return RAIL_ST;
  const m = new Map();
  for (const L of ATLAS.RAILS) L.stops.forEach((s, k) => {
    const p1 = ATLAS.pointAt(L, Math.max(0, L.at[k] - 400)), p2 = ATLAS.pointAt(L, Math.min(L.len, L.at[k] + 400)), rev = Math.hypot(p2.x - p1.x, p2.y - p1.y) < 500, pq = L.at[k] > 400 ? p1 : p2, a = rev ? Math.atan2(s.y - pq.y, s.x - pq.x) : Math.atan2(p2.y - p1.y, p2.x - p1.x); // 되돌아 나오는 노선은 앞뒤 점이 겹치므로 한쪽 점만 쓴다
    let st = m.get(s.id);
    if (!st) { const city = ATLAS.CT[s.id] || null; st = { id: s.id, name: city ? city.name + '역' : s.name, city, way: !!s.way, x: s.x, y: s.y, a, L, at: L.at[k], lines: [] }; m.set(s.id, st); }
    st.lines.push({ L, k, a, at: L.at[k] });
  });
  // 역사 · 승강장 배치는 처음 쓸 때 계산한다 (역 300여 개 — 시작 시간을 늘리지 않게)
  for (const st of m.values()) for (const key of ['side', 'u', 'plat', 'bld', 'kiosk', 'nx', 'ny', 'pl']) Object.defineProperty(st, key, { configurable: true, enumerable: true, get() { railStLayout(st); return st._ly[key]; } });
  return (RAIL_ST = [...m.values()]);
}
const RAIL_BB = new Map();
function railLineBox(L) { let b = RAIL_BB.get(L); if (!b) { let a = Infinity, c = Infinity, d = -Infinity, e = -Infinity; for (const p of L.pts) { a = Math.min(a, p[0]); c = Math.min(c, p[1]); d = Math.max(d, p[0]); e = Math.max(e, p[1]); } RAIL_BB.set(L, b = [a, c, d, e]); } return b; }
function railStLayout(st) {
  if (st._ly) return; const o = st._ly = {};
  {
    const nx = Math.cos(st.a + Math.PI / 2), ny = Math.sin(st.a + Math.PI / 2), tx = Math.cos(st.a), ty = Math.sin(st.a);
    const at = (u, v) => ({ x: st.x + tx * u + nx * v, y: st.y + ty * u + ny * v });
    // 역사 자리: 승강장 옆에서 물 · 다른 선로 · 도시 대로를 피하는 곳 (결정적 탐색)
    let best = null;
    for (const side of [1, -1]) for (let u = 0; u <= 700; u += 140) for (const sg of [1, -1]) {
      const b = at(u * sg, side * 430); if (ATLAS.water(b.x, b.y) || ATLAS.water(at(u * sg, side * 180).x, at(u * sg, side * 180).y)) continue;
      let sc = -u * 0.2;
      for (const L of ATLAS.RAILS) { const bb = railLineBox(L); if (b.x < bb[0] - 400 || b.x > bb[2] + 400 || b.y < bb[1] - 400 || b.y > bb[3] + 400) continue; if (ATLAS.nearestOn(L, b.x, b.y).d < 300) sc -= 900; }
      if (!best || sc > best.sc) best = { sc, side, u: u * sg };
    }
    best = best || { side: 1, u: 0 };
    o.side = best.side; o.u = best.u;
    o.plat = at(best.u * 0.5, best.side * 186);              // 바깥 승강장 중심
    o.bld = at(best.u, best.side * 430);                     // 역사 중심
    o.kiosk = at(best.u, best.side * 290);                   // 매표 창구 (상호작용)
    o.nx = nx * best.side; o.ny = ny * best.side;
    // 승강장 길이: 다른 노선 선로(분기 · 교차)에 닿기 전까지만 (최대 ±900)
    const other = ATLAS.TRACKS.filter(T => !T.lines.includes(st.L.id) && Math.abs(T.a[0] - st.x) < 6000 && Math.abs(T.a[1] - st.y) < 6000);
    const blocked = (u, v) => { const q = at(u, v); if (ATLAS.water(q.x, q.y)) return true; for (const T of other) if (segD2(q.x, q.y, { x: T.a[0], y: T.a[1] }, { x: T.b[0], y: T.b[1] }) < 170 * 170) return true; return false; };
    o.pl = {};
    for (const sd of [1, -1]) { const v = sd * (TRK + RAIL_G + 34 + 65); let lo = 0, hi = 0; while (hi < 900 && !blocked(hi + 100, v)) hi += 100; while (lo > -900 && !blocked(lo - 100, v)) lo -= 100; o.pl[sd] = [lo, hi]; }
  }
}
const railStationAt = id => railStations().find(s => s.id === id) || null;
function railNearStationBld(x, y, r) { for (const st of railStations()) { if (Math.abs(st.x - x) > r + 1200 || Math.abs(st.y - y) > r + 1200) continue; if (d2(x, y, st.bld.x, st.bld.y) < r * r) return true; } return false; }
// 선로망의 끝(한 구간에만 붙은 꼭짓점) = 종착역. a: 선로가 끝나는 방향
let RAIL_TERM = null;
function railTermini() {
  if (RAIL_TERM) return RAIL_TERM;
  const cnt = new Map(), key = p => Math.round(p[0]) + ',' + Math.round(p[1]);
  for (const T of ATLAS.TRACKS) for (const [p, q] of [[T.a, T.b], [T.b, T.a]]) { const k = key(p), e = cnt.get(k); if (e) e.n++; else cnt.set(k, { n: 1, x: p[0], y: p[1], a: Math.atan2(p[1] - q[1], p[0] - q[0]) }); }
  return (RAIL_TERM = [...cnt.values()].filter(e => e.n === 1));
}
// ---------- 선로 ----------
function railDrawTracks(c, v) {
  const lo = G.cam.z * DPR < 0.55, vis = [];
  for (const T of ATLAS.TRACKS) { const a = T.a, b = T.b; if (Math.max(a[0], b[0]) < v.x0 - 160 || Math.min(a[0], b[0]) > v.x1 + 160 || Math.max(a[1], b[1]) < v.y0 - 160 || Math.min(a[1], b[1]) > v.y1 + 160) continue; vis.push(T); }
  c.lineCap = 'round'; c.lineJoin = 'round';
  const segs = (a, b, o, ox, oy) => { seg(a, b, TRK + o, ox, oy); seg(a, b, -TRK + o, ox, oy); };
  const seg = (a, b, o, ox, oy) => { const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L; c.moveTo(a[0] + nx * o + (ox || 0), a[1] + ny * o + (oy || 0)); c.lineTo(b[0] + nx * o + (ox || 0), b[1] + ny * o + (oy || 0)); };
  const wetOf = T => T.wet ?? (T.wet = ATLAS.water((T.a[0] + T.b[0]) / 2, (T.a[1] + T.b[1]) / 2));
  // 층 1: 도상 · 교량 (선로망의 각 구간을 한 번씩 — 여러 노선이 함께 쓰는 구간도 선로는 하나)
  c.strokeStyle = 'rgba(0,0,0,0.3)'; c.lineWidth = 264; c.beginPath(); for (const T of vis) seg(T.a, T.b, 0, 16, 22); c.stroke();
  // 철도 교량 (c4): 물 위 그림자 · 콘크리트 교각(물가름 둥근 끝, 전역 위상 260) · 강철 판형 거더 상판(도상 없는 개상식) · 양쪽 점검 통로 · 난간
  const wv = vis.filter(wetOf);
  if (wv.length) {
    c.save(); c.translate(26, 34); c.strokeStyle = 'rgba(2,10,18,0.35)'; c.lineWidth = 270; c.lineCap = 'butt'; c.beginPath(); for (const T of wv) seg(T.a, T.b, 0); c.stroke(); c.restore();
    const PW = TRK + RAIL_G + 96; // 교각 반길이
    for (const T of wv) { const a = T.a, b = T.b, dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy) || 1, ux = dx / len, uy = dy / len, ang = Math.atan2(uy, ux); let sx = ux, sy = uy; if (sx < -1e-6 || (Math.abs(sx) < 1e-6 && sy < 0)) { sx = -sx; sy = -sy; } const u0 = a[0] * sx + a[1] * sy, dirS = ux * sx + uy * sy > 0 ? 1 : -1;
      for (let t = 0; t < len; t += 4) { const u = u0 + dirS * t; if (((u % 260) + 260) % 260 >= 4) continue; const px = a[0] + ux * t, py = a[1] + uy * t; if (px < v.x0 - 300 || px > v.x1 + 300 || py < v.y0 - 300 || py > v.y1 + 300 || !ATLAS.water(px, py)) continue;
        c.save(); c.translate(px, py); c.rotate(ang);
        c.fillStyle = 'rgba(2,10,18,0.4)'; c.beginPath(); c.roundRect(-20 + 18, -PW + 24, 40, PW * 2, 20); c.fill();       // 교각 그림자
        c.fillStyle = 'rgba(200,230,255,0.18)'; c.beginPath(); c.ellipse(0, -PW - 6, 26, 12, 0, 0, TAU); c.ellipse(0, PW + 6, 26, 12, 0, 0, TAU); c.fill(); // 물살
        c.fillStyle = '#6c675e'; c.beginPath(); c.roundRect(-20, -PW, 40, PW * 2, 20); c.fill();
        c.fillStyle = '#8f897d'; c.beginPath(); c.roundRect(-20, -PW, 14, PW * 2, [20, 0, 0, 20]); c.fill(); c.restore(); } }
    c.lineCap = 'butt';
    c.strokeStyle = '#2c2a28'; c.lineWidth = 232; c.beginPath(); for (const T of wv) seg(T.a, T.b, 0); c.stroke();                 // 가로보 사이 틈 (어두운 물 그늘)
    c.strokeStyle = '#3a3936'; c.lineWidth = 14; c.beginPath(); for (const T of wv) for (const o of [TRK + RAIL_G + 6, TRK - RAIL_G - 6, -TRK + RAIL_G + 6, -TRK - RAIL_G - 6]) seg(T.a, T.b, o); c.stroke(); // 세로보(선로 밑 거더)
    for (const sd of [1, -1]) { c.strokeStyle = '#7a776f'; c.lineWidth = 22; c.beginPath(); for (const T of wv) seg(T.a, T.b, sd * 104); c.stroke(); // 점검 통로 철판
      c.strokeStyle = 'rgba(40,38,34,0.6)'; c.lineWidth = 22; c.setLineDash([3, 9]); c.beginPath(); for (const T of wv) seg(T.a, T.b, sd * 104); c.stroke(); c.setLineDash([]); }
    c.strokeStyle = '#4e5258'; c.lineWidth = 10; c.beginPath(); for (const T of wv) { seg(T.a, T.b, 121); seg(T.a, T.b, -121); } c.stroke();   // 주형(판형 거더) 윗면
    c.strokeStyle = '#9aa0a6'; c.lineWidth = 3; c.beginPath(); for (const T of wv) { seg(T.a, T.b, 124); seg(T.a, T.b, -124); } c.stroke();   // 난간대
    c.lineCap = 'round'; }
  c.strokeStyle = '#5c544a'; c.lineWidth = 236; c.beginPath(); for (const T of vis) if (!wetOf(T)) seg(T.a, T.b, 0); c.stroke();
  c.strokeStyle = 'rgba(140,128,112,0.35)'; c.lineWidth = 84; c.beginPath(); for (const T of vis) if (!wetOf(T)) segs(T.a, T.b, 0); c.stroke();
  // (옛 트러스 지그재그는 c4 판형 거더 교량으로 바뀜)
  // 층 2: 침목
  if (!lo) { c.strokeStyle = '#3e3026'; c.lineWidth = 12; c.lineCap = 'butt'; c.beginPath();
    for (const T of vis) { const a = T.a, b = T.b, dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len; for (let s = 0; s < len; s += 40) { const x = a[0] + dx * s / len, y = a[1] + dy * s / len; if (x < v.x0 - 60 || x > v.x1 + 60 || y < v.y0 - 60 || y > v.y1 + 60) continue; for (const o of [TRK, -TRK]) { c.moveTo(x + nx * (o + 44), y + ny * (o + 44)); c.lineTo(x + nx * (o - 44), y + ny * (o - 44)); } } }
    c.stroke(); c.lineCap = 'round'; }
  // 층 3: 레일 (그림자 · 몸통 · 윗면 광택; 운행 상태 색)
  c.strokeStyle = 'rgba(0,0,0,0.5)'; c.lineWidth = lo ? 6 : 9; c.beginPath(); for (const T of vis) { segs(T.a, T.b, RAIL_G, 2, 3); segs(T.a, T.b, -RAIL_G, 2, 3); } c.stroke();
  c.strokeStyle = '#4a4640'; c.lineWidth = lo ? 5 : 7; c.beginPath(); for (const T of vis) { segs(T.a, T.b, RAIL_G); segs(T.a, T.b, -RAIL_G); } c.stroke();
  if (!lo) for (const col of ['#b4aea2', '#9a7464', '#5a5650']) { c.strokeStyle = col; c.lineWidth = 3; c.beginPath(); for (const T of vis) { const st = T.lines.map(id => S.civ.rail[id].st), cc = st.includes('ok') ? '#b4aea2' : st.includes('damaged') ? '#9a7464' : '#5a5650'; if (cc !== col) continue; segs(T.a, T.b, RAIL_G); segs(T.a, T.b, -RAIL_G); } c.stroke(); }
  // 종착역 끝: 차막이(노랑 · 검정 줄무늬 멈춤 틀) + 흙둔덕 — 선로가 그냥 끊긴 것처럼 보이지 않게
  for (const E of railTermini()) {
    if (E.x < v.x0 - 300 || E.x > v.x1 + 300 || E.y < v.y0 - 300 || E.y > v.y1 + 300) continue;
    c.save(); c.translate(E.x, E.y); c.rotate(E.a);
    c.fillStyle = '#4a3e30'; c.beginPath(); c.ellipse(70, 0, 60, 150, 0, 0, TAU); c.fill(); // 흙둔덕
    c.fillStyle = '#6a5a46'; c.beginPath(); c.ellipse(64, 0, 40, 126, 0, 0, TAU); c.fill();
    for (const o of [TRK, -TRK]) {
      c.fillStyle = '#2a2622'; c.fillRect(-40, o - RAIL_G - 10, 46, RAIL_G * 2 + 20);           // 멈춤 틀 다리
      c.fillStyle = '#e0b020'; c.fillRect(4, o - RAIL_G - 16, 22, RAIL_G * 2 + 32);              // 노란 범퍼 판
      c.fillStyle = '#1e1a16'; for (let k = 0; k < 4; k++) c.fillRect(4, o - RAIL_G - 16 + k * (RAIL_G * 2 + 32) / 4 + 4, 22, 6);
      c.fillStyle = '#d83a2a'; c.beginPath(); c.arc(30, o, 7, 0, TAU); c.fill();                  // 정지 신호등
    }
    c.restore();
  }
  // 파손 구간
  for (const L of ATLAS.RAILS) {
    const q = S.civ.rail[L.id];
    if (q.st === 'damaged') { const p = ATLAS.pointAt(L, q.dmg * L.len); if (p.x > v.x0 - 260 && p.x < v.x1 + 260 && p.y > v.y0 - 260 && p.y < v.y1 + 260) {
      c.fillStyle = '#2a1a14'; c.beginPath(); c.ellipse(p.x, p.y, 130, 90, p.a, 0, TAU); c.fill();
      c.save(); c.translate(p.x, p.y); c.rotate(p.a); c.strokeStyle = '#8a6a5a'; c.lineWidth = 7; for (const o of [RAIL_G, -RAIL_G]) { c.beginPath(); c.moveTo(-150, o); c.quadraticCurveTo(-40, o * 2.6, 10, o * 3.2); c.moveTo(150, o); c.quadraticCurveTo(60, o * -1.2, 30, o * -2.4); c.stroke(); }
      c.restore(); c.strokeStyle = '#ff8a3a'; c.lineWidth = 4; c.setLineDash([12, 8]); c.beginPath(); c.arc(p.x, p.y, 170, 0, TAU); c.stroke(); c.setLineDash([]); } }
  }
}
// ---------- 건널목 (c5): 길이 선로를 건너는 모든 곳 — 선로 사이를 포장판으로 메우고 정지선 · 경보등 · 차단기. 열차가 1.6 km 안에 오면 차단기가 내려온다 ----------
const RAIL_X = new Map(), RAIL_XC = 2000;
function railCrossCell(gx, gy) {
  const key = gy * 1000 + gx; let l = RAIL_X.get(key); if (l) return l; RAIL_X.set(key, l = []);
  const x0 = gx * RAIL_XC, y0 = gy * RAIL_XC, x1 = x0 + RAIL_XC, y1 = y0 + RAIL_XC, tr = ATLAS.TRACKS.filter(T => Math.max(T.a[0], T.b[0]) >= x0 && Math.min(T.a[0], T.b[0]) <= x1 && Math.max(T.a[1], T.b[1]) >= y0 && Math.min(T.a[1], T.b[1]) <= y1); if (!tr.length) return l;
  const roads = luHwQuery(x0, y0, x1, y1).concat(civRoadSegs(x0, y0, x1, y1));
  for (let j = Math.max(0, gy - 1); j <= Math.min(GH - 1, gy + 1); j++) for (let i = Math.max(0, gx - 1); i <= Math.min(GW - 1, gx + 1); i++) if (luZone(j * GW + i) !== 'wild') for (const g of luPlan(j * GW + i).roads) roads.push(luRoadEnd(g, j * GW + i));
  for (const T of tr) for (const g of roads) {
    const rx = T.b[0] - T.a[0], ry = T.b[1] - T.a[1], sx = g.x2 - g.x1, sy = g.y2 - g.y1, D = rx * sy - ry * sx; if (Math.abs(D) < 1e-6) continue;
    const t = ((g.x1 - T.a[0]) * sy - (g.y1 - T.a[1]) * sx) / D, u = ((g.x1 - T.a[0]) * ry - (g.y1 - T.a[1]) * rx) / D; if (t < 0 || t > 1 || u < 0 || u > 1) continue;
    const x = T.a[0] + rx * t, y = T.a[1] + ry * t; if (x < x0 || x >= x1 || y < y0 || y >= y1 || ATLAS.water(x, y)) continue;
    const rl = Math.hypot(rx, ry), sl = Math.hypot(sx, sy), sin = Math.abs(D) / (rl * sl); if (l.some(q => Math.hypot(q.x - x, q.y - y) < 90 && Math.abs(q.dx * sy / sl - q.dy * sx / sl) < 0.2)) continue;
    l.push({ x, y, rx: rx / rl, ry: ry / rl, dx: sx / sl, dy: sy / sl, sin, w: g.w, dirt: g.t === 'dirt', over: g.t === 'hw' && !g.city && g.w >= HW_W && !cityNear(x, y, 1200) && !railStationHit(x, y, 500, true), g });
  }
  return l;
}
function railCrossings(v) { const out = []; for (let gy = Math.floor((v.y0 - 300) / RAIL_XC); gy <= Math.floor((v.y1 + 300) / RAIL_XC); gy++) for (let gx = Math.floor((v.x0 - 300) / RAIL_XC); gx <= Math.floor((v.x1 + 300) / RAIL_XC); gx++) if (gx >= 0 && gy >= 0 && gx < GW && gy < GH) for (const q of railCrossCell(gx, gy)) out.push(q); return out; }
function railDrawCrossings(c, v) {
  const xs = railCrossings(v).filter(X => !X.over); if (!xs.length) return; const tr = []; for (const t of civTrains()) tr.push(ATLAS.pointAt(t.line, t.s)); if (G.ride && !G.ride.sea) tr.push(S.player);
  c.save(); c.lineCap = 'butt';
  for (const X of xs) {
    if (X.x < v.x0 - 400 || X.x > v.x1 + 400 || X.y < v.y0 - 400 || X.y > v.y1 + 400) continue;
    const sin = Math.max(0.3, X.sin), RH = 122, hd = RH / sin, hr = X.w / 2 / sin, P = (a, b) => [X.x + X.dx * a + X.rx * b, X.y + X.dy * a + X.ry * b], poly = (a0, a1, b0, b1) => { c.beginPath(); [[a0, b0], [a1, b0], [a1, b1], [a0, b1]].forEach((q, k) => { const z = P(q[0], q[1]); k ? c.lineTo(z[0], z[1]) : c.moveTo(z[0], z[1]); }); c.closePath(); };
    poly(-hd, hd, -hr - 8, hr + 8); c.fillStyle = X.dirt ? '#5e4c34' : '#55524c'; c.fill(); poly(-hd, hd, -hr, hr); c.fillStyle = X.dirt ? '#6e5a3e' : '#3e3e40'; c.fill();
    const sg = X.dx * -X.ry + X.dy * X.rx >= 0 ? 1 : -1; // 길 방향 부호 → 선로 수직 오프셋
    for (const o of [TRK, -TRK]) { const m = o * sg / sin, h = (RAIL_G + 18) / sin; poly(m - h, m + h, -hr, hr); c.fillStyle = X.dirt ? '#5a4028' : '#77736a'; c.fill(); c.strokeStyle = 'rgba(0,0,0,0.3)'; c.lineWidth = 2; for (let b = -hr + 40; b < hr; b += 40) { const p = P(m - h, b), q = P(m + h, b); c.beginPath(); c.moveTo(p[0], p[1]); c.lineTo(q[0], q[1]); c.stroke(); } // 건널목 포장판
      for (const r of [RAIL_G, -RAIL_G]) { const a = (o + r) * sg / sin, p = P(a, -hr - 8), q = P(a, hr + 8); c.strokeStyle = '#1c1a18'; c.lineWidth = 14; c.beginPath(); c.moveTo(p[0], p[1]); c.lineTo(q[0], q[1]); c.stroke(); c.strokeStyle = '#b4aea2'; c.lineWidth = 4; c.stroke(); } }
    if (X.dirt) continue;
    const near = tr.some(q => Math.abs(q.x - X.x) < 1600 && Math.abs(q.y - X.y) < 1600), nx = -X.dy, ny = X.dx, blink = near && Math.sin(G.t * 9) > 0; X.g8 = clamp((X.g8 || 0) + (near ? 0.03 : -0.03), 0, 1);
    for (const s of [1, -1]) { // 양쪽 진입로: 정지선(오른쪽 차로) · 경보등 기둥 · 차단기
      const a = -s * (hd + hr * Math.sqrt(1 - sin * sin) + 46), W = X.w / 2, bx = X.x + X.dx * a, by = X.y + X.dy * a, side = (f) => [bx - nx * s * f * -1, by - ny * s * f * -1];
      const e0 = side(8), e1 = side(W - 6); c.strokeStyle = '#e8e8e2'; c.lineWidth = 12; c.globalAlpha = 0.85; c.beginPath(); c.moveTo(e0[0], e0[1]); c.lineTo(e1[0], e1[1]); c.stroke(); c.globalAlpha = 1;
      const px = side(W + 26), ux = X.dx * s, uy = X.dy * s, qx = px[0] + ux * 26, qy = px[1] + uy * 26;
      const ga = X.g8 * Math.PI / 2, tx = ux * -Math.cos(ga) - nx * s * Math.sin(ga), ty = uy * -Math.cos(ga) - ny * s * Math.sin(ga), GL = X.w * 0.62;
      c.strokeStyle = 'rgba(0,0,0,0.35)'; c.lineWidth = 9; c.beginPath(); c.moveTo(qx + 7, qy + 10); c.lineTo(qx + tx * GL + 7, qy + ty * GL + 10); c.stroke();
      c.strokeStyle = '#f0ece0'; c.lineWidth = 8; c.beginPath(); c.moveTo(qx, qy); c.lineTo(qx + tx * GL, qy + ty * GL); c.stroke(); c.strokeStyle = '#d02a1e'; c.setLineDash([16, 16]); c.stroke(); c.setLineDash([]);
      c.fillStyle = '#26282c'; c.beginPath(); c.arc(qx, qy, 15, 0, TAU); c.fill(); c.fillStyle = '#e0b020'; c.beginPath(); c.arc(qx, qy, 9, 0, TAU); c.fill();
      for (const k of [1, -1]) { const lx = qx + ux * 22 + nx * k * 13, ly = qy + uy * 22 + ny * k * 13; c.fillStyle = '#181a1c'; c.beginPath(); c.arc(lx, ly, 10, 0, TAU); c.fill(); c.fillStyle = near && (k > 0) === blink ? '#ff3a28' : '#5a1a14'; c.beginPath(); c.arc(lx, ly, 6, 0, TAU); c.fill(); }
    }
  }
  c.restore();
}
// 고속도로는 선로를 고가로 넘는다 (철도와 도로의 교차는 입체화가 원칙 — 철도 설계도서 작성기준). 교각 · 교대 · 상판 · 방호벽 · 차선
function railDrawOverpasses(c, v) {
  for (const X of railCrossings(v)) {
    if (!X.over || X.x < v.x0 - 700 || X.x > v.x1 + 700 || X.y < v.y0 - 700 || X.y > v.y1 + 700) continue;
    const sin = Math.max(0.35, X.sin), H = Math.min(520, 150 / sin + X.w / 2 * Math.sqrt(1 - sin * sin) / sin + 40), W = X.w, a = Math.atan2(X.dy, X.dx);
    c.save(); c.translate(X.x, X.y); c.rotate(a);
    c.fillStyle = 'rgba(0,0,0,0.34)'; c.fillRect(-H + 24, -W / 2 + 6, H * 2 - 30, W + 44);                       // 선로에 지는 그림자
    for (const s of [1, -1]) { c.fillStyle = '#6e6a62'; c.fillRect(s * H - (s > 0 ? 0 : 46), -W / 2 - 26, 46, W + 52); c.fillStyle = '#8c887e'; c.fillRect(s * H - (s > 0 ? 0 : 46), -W / 2 - 26, 46, 8); } // 교대
    c.fillStyle = '#8d8a82'; c.fillRect(-H, -W / 2 - 16, H * 2, W + 32); c.fillStyle = '#3a3a3c'; c.fillRect(-H - 46, -W / 2, H * 2 + 92, W);
    c.fillStyle = 'rgba(0,0,0,0.35)'; for (const s of [1, -1]) c.fillRect(s * H - 3, -W / 2, 6, W);              // 신축 이음
    c.fillStyle = '#d9b43a'; c.globalAlpha = 0.85; c.fillRect(-H - 46, -6.5, H * 2 + 92, 3.5); c.fillRect(-H - 46, 3, H * 2 + 92, 3.5); c.fillStyle = '#e8e8e2'; c.globalAlpha = 0.7;
    for (const o of [W / 4 + 2, -W / 4 - 2]) for (let x = -H - 40; x < H; x += 100) c.fillRect(x, o - 1.5, 40, 3); c.fillRect(-H - 46, W / 2 - 10, H * 2 + 92, 3); c.fillRect(-H - 46, -W / 2 + 7, H * 2 + 92, 3); c.globalAlpha = 1;
    for (const s of [1, -1]) { c.fillStyle = '#5a5852'; c.fillRect(-H - 20, s * (W / 2 + 9) - 8, H * 2 + 40, 16); c.fillStyle = '#c4c0b4'; c.fillRect(-H - 20, s * (W / 2 + 9) - 7, H * 2 + 40, 6); c.fillStyle = '#4a4e54'; for (let x = -H; x <= H; x += 60) c.fillRect(x - 3, s * (W / 2 + 9) - 8, 6, 16); } // 방호벽 · 난간
    c.restore();
  }
}
// ---------- 역 (지면: 승강장) ----------
function railDrawStationsGround(c, v) {
  for (const st of railStations()) {
    if (RAIL_CLOSED.has(st.id)) continue;
    if (st.x < v.x0 - 1400 || st.x > v.x1 + 1400 || st.y < v.y0 - 1400 || st.y > v.y1 + 1400) continue;
    {
      c.save(); c.translate(st.x, st.y); c.rotate(st.a);
      for (const side of [1, -1]) { // 양쪽 승강장 (복선: 방향마다 한 선로) — 다른 노선 선로 앞에서 끊는다
      const [u0, u1] = st.pl[side]; if (u1 - u0 < 400) continue;
      const y0 = side > 0 ? TRK + RAIL_G + 34 : -(TRK + RAIL_G + 34) - 130, Lp = u1 - u0;
      c.save(); c.translate((u0 + u1) / 2, 0);
      c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(-Lp / 2 + 10, y0 + 12, Lp, 130);
      c.fillStyle = '#7e7a72'; c.fillRect(-Lp / 2, y0, Lp, 130);
      c.fillStyle = 'rgba(255,255,255,0.05)'; for (let x = -Lp / 2; x < Lp / 2; x += 60) c.fillRect(x, y0, 2, 130); // 판석 줄눈
      const ey = side > 0 ? y0 : y0 + 130 - 16; // 선로 쪽 가장자리
      c.fillStyle = '#d8b030'; c.fillRect(-Lp / 2, ey, Lp, 8); c.fillStyle = '#b8a888'; c.fillRect(-Lp / 2, ey + (side > 0 ? 8 : -6), Lp, 6); // 안전선 · 점자 블록
      c.fillStyle = '#3a3632'; c.fillRect(-Lp / 2 - 30, y0, 30, 130); c.fillRect(Lp / 2, y0, 30, 130); // 경사로 끝
      // 대합 의자
      for (let x = -Lp / 2 + 160; x < Lp / 2 - 100; x += 320) { const by = side > 0 ? y0 + 86 : y0 + 26; c.fillStyle = '#5a3e2a'; c.fillRect(x, by, 70, 18); c.fillStyle = '#7a5a3a'; c.fillRect(x, by, 70, 5); }
      c.restore(); }
      c.restore();
    }
  }
}
// ---------- 역 (위층: 캐노피 · 역사 · 역명판 · 가로등) ----------
function railDrawStations(c, v) {
  const P = S.player;
  for (const st of railStations()) {
    if (RAIL_CLOSED.has(st.id)) continue;
    if (st.x < v.x0 - 1400 || st.x > v.x1 + 1400 || st.y < v.y0 - 1400 || st.y > v.y1 + 1400) continue;
    const near = d2(P.x, P.y, st.plat.x, st.plat.y) < 900 * 900;
    // 캐노피 (승강장 바깥쪽 절반 — 지휘관이 가까우면 반투명)
    const pr = st.pl[st.side], cw = Math.max(0, Math.min(1240, pr[1] - pr[0] - 200)), cx0 = (pr[0] + pr[1]) / 2;
    c.save(); c.translate(st.x, st.y); c.rotate(st.a); c.translate(cx0, 0);
    const s = st.side, y0 = s > 0 ? TRK + RAIL_G + 34 : -(TRK + RAIL_G + 34) - 130;
    c.globalAlpha = near ? 0.5 : 0.92;
    const cy = s > 0 ? y0 + 50 : y0, ch = 80;
    c.fillStyle = 'rgba(0,0,0,0.3)'; c.fillRect(-cw / 2 + 14, cy + 18, cw, ch);
    c.fillStyle = '#3e4a56'; c.fillRect(-cw / 2, cy, cw, ch);
    c.fillStyle = '#56646f'; for (let x = -cw / 2; x < cw / 2 - 30; x += 62) c.fillRect(x, cy, 30, ch);
    c.fillStyle = 'rgba(255,255,255,0.12)'; c.fillRect(-cw / 2, s > 0 ? cy : cy + ch - 8, cw, 8);
    c.globalAlpha = 1;
    for (let x = -cw / 2 + 60; x <= cw / 2 - 60; x += 280) { c.fillStyle = '#22262a'; c.fillRect(x - 7, cy + ch / 2 - 7, 14, 14); } // 기둥
    // 가로등 + 빛
    for (let x = -cw / 2; x <= cw / 2; x += 420) { const ly = s > 0 ? y0 + 14 : y0 + 116; c.fillStyle = '#2a2a2a'; c.beginPath(); c.arc(x, ly, 7, 0, TAU); c.fill(); c.globalCompositeOperation = 'lighter'; glow(c, x, ly, 70, 'rgba(255,220,150,0.22)'); c.globalCompositeOperation = 'source-over'; c.fillStyle = '#fff0c0'; c.beginPath(); c.arc(x, ly, 4, 0, TAU); c.fill(); }
    // 역명판 (승강장 양 끝 · 가운데)
    for (const x of (cw > 900 ? [-cw / 2 + 120, 0, cw / 2 - 120] : [0])) { const ly = s > 0 ? y0 + 30 : y0 + 84; c.fillStyle = '#0e2a3a'; c.fillRect(x - 90, ly, 180, 18); c.fillStyle = '#e8f4ff'; c.font = 'bold 13px "Noto Sans KR",sans-serif'; c.textAlign = 'center'; c.fillText(st.name, x, ly + 14); }
    c.restore();
    // 역사 (건물)
    const b = st.bld; c.save(); c.translate(b.x, b.y); c.rotate(st.a);
    const W = 560, H = 230;
    c.fillStyle = 'rgba(0,0,0,0.42)'; c.fillRect(-W / 2 + 16, -H / 2 + 20, W, H);
    c.fillStyle = '#6a5a4a'; c.fillRect(-W / 2, -H / 2, W, H);
    // 박공 지붕 (용마루선 · 기와줄)
    c.fillStyle = '#7a4a38'; c.fillRect(-W / 2 - 10, -H / 2 - 10, W + 20, H / 2 + 10); c.fillStyle = '#5e382a'; c.fillRect(-W / 2 - 10, 0, W + 20, H / 2 + 10);
    c.strokeStyle = 'rgba(0,0,0,0.25)'; c.lineWidth = 2; for (let y = -H / 2; y < H / 2 + 10; y += 16) { c.beginPath(); c.moveTo(-W / 2 - 10, y); c.lineTo(W / 2 + 10, y); c.stroke(); }
    c.fillStyle = '#3a2218'; c.fillRect(-W / 2 - 10, -4, W + 20, 8);
    // 시계탑
    c.fillStyle = '#5a4a3e'; c.fillRect(-46, -46, 92, 92); c.fillStyle = '#3a2a20'; c.beginPath(); c.moveTo(-54, -54); c.lineTo(54, -54); c.lineTo(0, -10); c.closePath(); c.fill();
    c.fillStyle = '#f0ead8'; c.beginPath(); c.arc(0, 12, 24, 0, TAU); c.fill(); c.strokeStyle = '#222'; c.lineWidth = 3; c.stroke();
    const hr = (S.time / 60) % 12 / 12 * TAU, mn = (S.time % 60) / 60 * TAU; c.beginPath(); c.moveTo(0, 12); c.lineTo(Math.sin(hr) * 13, 12 - Math.cos(hr) * 13); c.moveTo(0, 12); c.lineTo(Math.sin(mn) * 20, 12 - Math.cos(mn) * 20); c.stroke();
    // 굴뚝 · 환기구
    c.fillStyle = '#4a3a30'; c.fillRect(W / 2 - 80, -H / 2 + 14, 30, 30); c.fillRect(-W / 2 + 50, -H / 2 + 14, 30, 30);
    // 정면 (승강장 쪽): 유리 출입문 · 매표창 불빛
    const fy = -s * H / 2;
    c.fillStyle = 'rgba(255,220,150,0.75)'; for (let x = -W / 2 + 40; x < W / 2 - 40; x += 70) c.fillRect(x, fy - (s > 0 ? 0 : 10), 30, 10);
    c.fillStyle = '#9fc4d0'; c.fillRect(-60, fy - (s > 0 ? 4 : 12), 120, 16);
    // 역명 간판
    c.rotate(0); c.fillStyle = 'rgba(8,20,30,0.92)'; c.fillRect(-150, -s * (H / 2 + 54) - 20, 300, 40); c.strokeStyle = '#9fe6ff'; c.lineWidth = 2; c.strokeRect(-150, -s * (H / 2 + 54) - 20, 300, 40);
    c.fillStyle = '#9fe6ff'; c.font = 'bold 22px "Noto Sans KR",sans-serif'; c.textAlign = 'center'; c.fillText(st.name, 0, -s * (H / 2 + 54) + 8);
    c.restore();
    // 매표 창구 표지
    const k = st.kiosk; c.fillStyle = '#1a2a36'; c.fillRect(k.x - 34, k.y - 14, 68, 28); c.strokeStyle = '#ffd36a'; c.lineWidth = 2; c.strokeRect(k.x - 34, k.y - 14, 68, 28); c.fillStyle = '#ffd36a'; c.font = 'bold 14px "Noto Sans KR",sans-serif'; c.textAlign = 'center'; c.fillText('매표', k.x, k.y + 5);
  }
}
// ---------- 열차 ----------
// 열차의 k번째 칸 위치 (노선 위 거리). 0 = 기관차
// 열차 위치: 노선 위 거리 s 의 점에서 진행 방향 오른쪽 선로로 비킨다 (복선 우측 통행)
function railTrainPt(t, s) { const p = ATLAS.pointAt(t.line, Math.max(0, Math.min(t.line.len, s))), m = p.a + (t.dir < 0 ? Math.PI : 0); return { x: p.x + Math.cos(m + Math.PI / 2) * TRK, y: p.y + Math.sin(m + Math.PI / 2) * TRK, a: m }; }
function railCarS(t, k) { return t.s - t.dir * (k ? LOCO_L / 2 + 12 + (k - 1) * CAR_GAP + CAR_L / 2 : 0); }
function railDrawTrain(c, t, ride) {
  const K = TRAIN_KIND[t.k], n = K.cars, mv = t.stop < 0;
  for (let k = n - 1; k >= 0; k--) {
    const s = railCarS(t, k); if (s < -50 || s > t.line.len + 50) continue;
    const p = railTrainPt(t, s);
    c.save(); c.translate(p.x, p.y); c.rotate(p.a);
    if (k === 0) railDrawLoco(c, t, mv); else railDrawCar(c, t, k, ride && k === 1);
    c.restore();
    if (k === 0 && mv && Math.random() < 0.35 && G.fx && G.fx.length < 600) { const a = p.a; addFx('smoke', p.x - Math.cos(a) * 40 + rand(-6, 6), p.y - Math.sin(a) * 40 + rand(-6, 6), 18, 'rgba(70,66,62,0.55)'); }
  }
}
function railBogies(c, L) { // 대차 (차체 밖으로 살짝 보이는 바퀴)
  c.fillStyle = '#161412';
  for (const x of [-L / 2 + 30, L / 2 - 58]) { c.fillRect(x, -CAR_W / 2 - 5, 28, 6); c.fillRect(x, CAR_W / 2 - 1, 28, 6); }
}
function railDrawLoco(c, t, mv) {
  const L = LOCO_L, W = CAR_W + 4, kc = t.k === 'mil' ? '#4e5a3e' : t.k === 'maint' ? '#d08a2a' : t.k === 'cargo' ? '#7a3a2a' : '#2e4a6a';
  // 전조등 빛
  c.globalCompositeOperation = 'lighter';
  const lg = c.createLinearGradient(L / 2, 0, L / 2 + 520, 0); lg.addColorStop(0, 'rgba(255,240,190,0.32)'); lg.addColorStop(1, 'rgba(255,240,190,0)');
  c.fillStyle = lg; c.beginPath(); c.moveTo(L / 2, -16); c.lineTo(L / 2 + 520, -150); c.lineTo(L / 2 + 520, 150); c.lineTo(L / 2, 16); c.closePath(); c.fill();
  c.globalCompositeOperation = 'source-over';
  c.fillStyle = 'rgba(0,0,0,0.45)'; c.fillRect(-L / 2 + 12, -W / 2 + 16, L, W);
  railBogies(c, L);
  // 차체 · 띠
  c.fillStyle = kc; c.fillRect(-L / 2, -W / 2, L, W);
  c.fillStyle = '#e8c040'; c.fillRect(-L / 2, -W / 2, L, 6); c.fillRect(-L / 2, W / 2 - 6, L, 6);
  // 장대 후드 (가운데 좁은 엔진룸)
  c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(-L / 2 + 14, -W / 2 + 12, L - 80, W - 24);
  c.fillStyle = shade(kc, 18); c.fillRect(-L / 2 + 12, -W / 2 + 10, L - 82, W - 22);
  // 방열 팬 (주행 중 회전)
  for (const fx of [-L / 2 + 44, -L / 2 + 92]) { c.fillStyle = '#222'; c.beginPath(); c.arc(fx, 0, 15, 0, TAU); c.fill(); c.save(); c.translate(fx, 0); c.rotate((mv ? G.t * 14 : 0) + fx); c.strokeStyle = '#5a5a5a'; c.lineWidth = 3; for (let q = 0; q < 4; q++) { c.beginPath(); c.moveTo(0, 0); c.lineTo(13, 0); c.stroke(); c.rotate(TAU / 4); } c.restore(); }
  // 배기통
  c.fillStyle = '#1a1a1a'; c.beginPath(); c.arc(-L / 2 + 140, 0, 8, 0, TAU); c.fill(); c.fillStyle = '#3a3a3a'; c.beginPath(); c.arc(-L / 2 + 140, 0, 4, 0, TAU); c.fill();
  // 운전실 (앞쪽) · 유리창 · 와이퍼
  c.fillStyle = shade(kc, -10); c.fillRect(L / 2 - 66, -W / 2 + 4, 56, W - 8);
  c.fillStyle = '#9fc8d8'; c.fillRect(L / 2 - 18, -W / 2 + 10, 10, W - 20); c.fillStyle = 'rgba(255,255,255,0.5)'; c.fillRect(L / 2 - 16, -W / 2 + 12, 3, 14);
  c.fillStyle = '#9fc8d8'; c.fillRect(L / 2 - 58, -W / 2 + 4, 30, 6); c.fillRect(L / 2 - 58, W / 2 - 10, 30, 6);
  // 코 · 범퍼 · 전조등
  c.fillStyle = '#1e1e1e'; c.fillRect(L / 2 - 8, -W / 2 + 2, 14, W - 4);
  c.fillStyle = '#fff6c8'; c.fillRect(L / 2 + 4, -W / 2 + 8, 5, 10); c.fillRect(L / 2 + 4, W / 2 - 18, 5, 10);
  c.fillStyle = '#ff3a2a'; c.fillRect(-L / 2 - 3, -W / 2 + 8, 4, 8); c.fillRect(-L / 2 - 3, W / 2 - 16, 4, 8);
  c.strokeStyle = '#0c0c0c'; c.lineWidth = 2.5; c.strokeRect(-L / 2, -W / 2, L, W);
  // 차량 번호
  c.fillStyle = '#f0e8d0'; c.font = 'bold 12px monospace'; c.textAlign = 'center'; c.fillText(t.line.id.toUpperCase() + '-' + (t.k === 'pax' ? '1' : t.k === 'cargo' ? '3' : t.k === 'mil' ? '7' : '9') + '0', -L / 2 + 190 - 80, 4);
}
function railDrawCar(c, t, k, seat) {
  const L = CAR_L, W = CAR_W;
  c.fillStyle = 'rgba(0,0,0,0.4)'; c.fillRect(-L / 2 + 12, -W / 2 + 16, L, W);
  railBogies(c, L);
  // 연결기
  c.fillStyle = '#2a2a2a'; c.fillRect(L / 2, -6, 14, 12);
  if (t.k === 'pax') {
    c.fillStyle = '#c8d0d8'; c.fillRect(-L / 2, -W / 2, L, W);
    c.fillStyle = '#2e5a8a'; c.fillRect(-L / 2, -W / 2, L, 7); c.fillRect(-L / 2, W / 2 - 7, L, 7);
    if (seat) { // 전망 객차: 유리 지붕 아래 좌석 (지휘관이 이 칸에 앉는다)
      c.fillStyle = '#3a3e44'; c.fillRect(-L / 2 + 8, -W / 2 + 9, L - 16, W - 18);
      c.fillStyle = '#6a4a3a'; for (let x = -L / 2 + 18; x < L / 2 - 20; x += 30) { c.fillRect(x, -W / 2 + 12, 18, 12); c.fillRect(x, W / 2 - 24, 18, 12); }
      c.fillStyle = 'rgba(160,220,255,0.16)'; c.fillRect(-L / 2 + 8, -W / 2 + 9, L - 16, W - 18);
      c.strokeStyle = 'rgba(200,240,255,0.5)'; c.lineWidth = 2; for (let x = -L / 2 + 50; x < L / 2; x += 50) { c.beginPath(); c.moveTo(x, -W / 2 + 9); c.lineTo(x, W / 2 - 9); c.stroke(); }
    } else {
      c.fillStyle = '#aab4be'; c.fillRect(-L / 2 + 10, -W / 2 + 14, L - 20, W - 28); // 지붕
      c.fillStyle = '#7e8892'; for (const x of [-50, 30]) c.fillRect(x, -12, 34, 24); // 냉방기
      c.fillStyle = 'rgba(255,230,160,0.8)'; for (let x = -L / 2 + 14; x < L / 2 - 14; x += 26) { c.fillRect(x, -W / 2 + 1, 16, 5); c.fillRect(x, W / 2 - 6, 16, 5); }
    }
    c.fillStyle = '#2a2e34'; for (const x of [-L / 2 + 4, L / 2 - 16]) { c.fillRect(x, -W / 2, 12, 4); c.fillRect(x, W / 2 - 4, 12, 4); } // 출입문
  } else if (t.k === 'cargo') {
    const v = (k + t.line.id.charCodeAt(1)) % 3;
    c.fillStyle = '#3a3430'; c.fillRect(-L / 2, -W / 2 + 4, L, W - 8); // 평판
    if (v === 0) { const cols = ['#b4442e', '#2e6a8a', '#c88a2a', '#4a7a3a']; c.fillStyle = cols[k % 4]; c.fillRect(-L / 2 + 6, -W / 2 + 2, L - 12, W - 4); c.strokeStyle = 'rgba(0,0,0,0.3)'; c.lineWidth = 2; for (let x = -L / 2 + 14; x < L / 2 - 6; x += 10) { c.beginPath(); c.moveTo(x, -W / 2 + 4); c.lineTo(x, W / 2 - 4); c.stroke(); } c.fillStyle = 'rgba(255,255,255,0.6)'; c.font = 'bold 11px monospace'; c.textAlign = 'center'; c.fillText('BZ-' + (1000 + k * 37), 0, 4); }
    else if (v === 1) { c.fillStyle = '#5a4a3a'; c.fillRect(-L / 2 + 4, -W / 2 + 2, L - 8, W - 4); c.fillStyle = '#2a2420'; c.fillRect(-L / 2 + 14, -W / 2 + 10, L - 28, W - 20); c.fillStyle = '#6a5a44'; for (let q = 0; q < 18; q++) { c.beginPath(); c.arc(-L / 2 + 22 + (q * 37) % (L - 44), -W / 2 + 16 + (q * 13) % (W - 32), 6, 0, TAU); c.fill(); } }
    else { const g = c.createLinearGradient(0, -W / 2, 0, W / 2); g.addColorStop(0, '#5a5e62'); g.addColorStop(0.4, '#c8ccd0'); g.addColorStop(1, '#3a3e42'); c.fillStyle = g; c.beginPath(); c.roundRect ? c.roundRect(-L / 2 + 6, -W / 2 + 4, L - 12, W - 8, 26) : c.rect(-L / 2 + 6, -W / 2 + 4, L - 12, W - 8); c.fill(); c.fillStyle = '#2a2a2a'; c.beginPath(); c.arc(0, 0, 9, 0, TAU); c.fill(); c.fillStyle = '#e0a020'; c.fillRect(-30, -W / 2 + 6, 60, 4); }
  } else if (t.k === 'mil') {
    c.fillStyle = '#4a5440'; c.beginPath(); c.moveTo(-L / 2, -W / 2 + 6); c.lineTo(-L / 2 + 12, -W / 2); c.lineTo(L / 2 - 12, -W / 2); c.lineTo(L / 2, -W / 2 + 6); c.lineTo(L / 2, W / 2 - 6); c.lineTo(L / 2 - 12, W / 2); c.lineTo(-L / 2 + 12, W / 2); c.lineTo(-L / 2, W / 2 - 6); c.closePath(); c.fill();
    c.fillStyle = '#3a4232'; for (let q = 0; q < 5; q++) c.fillRect(-L / 2 + 16 + q * 38, -W / 2 + 8, 30, W - 16);
    c.fillStyle = '#5e6a4c'; c.beginPath(); c.ellipse(-40, -10, 22, 10, 0.4, 0, TAU); c.ellipse(50, 12, 26, 9, -0.3, 0, TAU); c.fill(); // 위장 무늬
    if (k % 2) { c.fillStyle = '#2e3428'; c.beginPath(); c.arc(0, 0, 20, 0, TAU); c.fill(); c.fillStyle = '#1e221a'; c.fillRect(0, -4, 52, 8); c.strokeStyle = '#0c0c0c'; c.lineWidth = 2; c.stroke(); }
    else { c.fillStyle = '#6a5a3a'; for (let q = 0; q < 6; q++) c.fillRect(-70 + q * 24, -16, 18, 32); }
  } else { // 정비
    c.fillStyle = '#c88a2a'; c.fillRect(-L / 2, -W / 2, L, W); c.fillStyle = '#2a2a2a'; for (let x = -L / 2; x < L / 2; x += 24) c.fillRect(x, -W / 2, 12, 5);
    c.fillStyle = '#4a4a4a'; c.fillRect(-L / 2 + 20, -10, L - 80, 6); c.fillRect(-L / 2 + 20, 4, L - 80, 6); // 예비 레일
    c.fillStyle = '#e0a040'; c.save(); c.translate(L / 2 - 40, 0); c.rotate(Math.sin(G.t * 0.6) * 0.3); c.fillRect(-10, -8, 90, 16); c.fillStyle = '#222'; c.fillRect(70, -4, 14, 8); c.restore(); // 크레인 팔
  }
  c.strokeStyle = '#0c0c0c'; c.lineWidth = 2.5; c.strokeRect(-L / 2, -W / 2, L, W);
}
// shade(hex, d): human.js 의 같은 함수(덧셈 밝기)를 쓴다 — 이름이 겹쳐 bldgart 의 비율 음영을 덮던 중복 정의를 뺐다
// ---------- 탑승 화면 (속도선 · 노선 진행) ----------
function railRideScreen(c) {
  const R = G.ride; if (!R) return;
  const t = civRideVehicle(); if (!t) return;
  const mv = t.stop < 0, L = t.line;
  // 속도선: 진행 반대 방향으로 흐른다
  if (mv) {
    const p = ATLAS.pointAt(L, t.s), a = p.a + (t.dir < 0 ? Math.PI : 0), ca = Math.cos(a), sa = Math.sin(a), sp = R.sea ? 0.5 : 1;
    c.strokeStyle = 'rgba(230,240,255,0.16)'; c.lineWidth = 2; c.beginPath();
    for (let q = 0; q < 34; q++) { const h1 = (q * 7919) % 997 / 997, h2 = (q * 104729) % 991 / 991, ph = ((G.t * 1.6 * sp + h1) % 1); const cx = VW / 2 + (h2 - 0.5) * VW * 1.3 * -sa + (0.5 - ph) * VW * 1.3 * ca, cy = VH / 2 + (h2 - 0.5) * VW * 1.3 * ca + (0.5 - ph) * VW * 1.3 * sa; const ln = 60 + h1 * 120 * sp; c.moveTo(cx, cy); c.lineTo(cx - ca * ln, cy - sa * ln); }
    c.stroke();
  }
  // 노선 진행 막대 — 이번 구간(탄 역 → 내릴 역)만 펼쳐 보이고, 글씨는 겹치지 않을 때만 쓴다 (출발 · 도착 · 다음 역 우선)
  const K = (R.sea ? SHIP_KIND : TRAIN_KIND)[t.k], L0 = 364, R0 = VW - 226, w = Math.min(860, R0 - L0), x0 = L0 + (R0 - L0 - w) / 2, y0 = 116, /* 왼쪽 상태창 · 오른쪽 미니맵 사이 */ spd = R.ch ? R.ch.spd : R.sea ? SHIP_SPD : TRAIN_SPD;
  const ia = R.ch ? R.ch.a : t.dir > 0 ? 0 : L.stops.length - 1, ib = R.ch ? R.ch.b : t.dir > 0 ? L.stops.length - 1 : 0, sa = L.at[ia], sb = L.at[ib], X = s => x0 + 14 + (w - 28) * clamp((s - sa) / ((sb - sa) || 1), 0, 1);
  const lo = Math.min(ia, ib), hi = Math.max(ia, ib), mid = []; for (let k = lo; k <= hi; k++) mid.push(k);
  const nextK = mid.filter(k => (L.at[k] - t.s) * t.dir > 1).sort((a, b) => Math.abs(L.at[a] - t.s) - Math.abs(L.at[b] - t.s))[0] ?? ib, eta = Math.abs(sb - t.s) / spd;
  c.fillStyle = 'rgba(10,14,20,0.92)'; c.fillRect(x0 - 16, y0 - 12, w + 32, 116); c.strokeStyle = '#4a6a8a'; c.lineWidth = 1; c.strokeRect(x0 - 16, y0 - 12, w + 32, 116);
  c.fillStyle = '#ffffff'; c.font = 'bold 17px "Noto Sans KR",sans-serif'; c.textAlign = 'left'; c.fillText(`${L.stops[ia].name} → ${L.stops[ib].name}`, x0, y0 + 9);
  const hw = c.measureText(`${L.stops[ia].name} → ${L.stops[ib].name}`).width; c.font = '13px "Noto Sans KR",sans-serif'; c.fillStyle = '#a8b8c8'; if (hw < w * 0.45) c.fillText(`${L.name} · ${K.name}`, x0 + hw + 12, y0 + 9);
  c.textAlign = 'right'; c.font = 'bold 15px "Noto Sans KR",sans-serif'; c.fillStyle = mv ? '#9fe6ff' : '#ffd36a'; c.fillText(mv ? `도착까지 약 ${Math.ceil(eta)}초${R.storm > 0 ? ' (폭풍)' : ''}` : `${L.stops[t.stop].name} 정차 — ${Math.ceil(t.wait)}초 뒤 출발`, x0 + w, y0 + 9);
  const by = y0 + 52; c.strokeStyle = '#5a6a7a'; c.lineWidth = 5; c.beginPath(); c.moveTo(X(sa), by); c.lineTo(X(sb), by); c.stroke();
  const fx = X(t.s); c.strokeStyle = '#9fe6ff'; c.beginPath(); c.moveTo(X(sa), by); c.lineTo(fx, by); c.stroke();
  for (const k of mid) { const big = k === ia || k === ib || k === nextK; c.fillStyle = k === ib ? '#7cffb0' : k === nextK ? '#ffd36a' : '#c8d4e0'; c.beginPath(); c.arc(X(L.at[k]), by, big ? 7 : 3.5, 0, TAU); c.fill(); }
  const taken = [[], []], order = [ib, ia, nextK, ...mid.filter(k => ATLAS.CT[L.stops[k].id]), ...mid.filter((k, q) => q % 2 === 0), ...mid], seen = new Set();
  for (const k of order) { // 두 줄(위 · 아래)에 빈 자리가 있을 때만 이름을 쓴다
    if (seen.has(k)) continue; seen.add(k); const key = k === ia || k === ib || k === nextK; c.font = `${key ? 'bold 14' : '13'}px "Noto Sans KR",sans-serif`;
    const nm = L.stops[k].name, tw = c.measureText(nm).width, cx = clamp(X(L.at[k]), x0 + tw / 2 - 8, x0 + w - tw / 2 + 8);
    for (const row of [1, 0]) { if (taken[row].some(q => cx - tw / 2 - 12 < q[1] && cx + tw / 2 + 12 > q[0])) continue; taken[row].push([cx - tw / 2, cx + tw / 2]); c.textAlign = 'center'; c.fillStyle = k === ib ? '#7cffb0' : k === nextK ? '#ffd36a' : k === ia ? '#ffffff' : '#c8d4e0'; c.fillText(nm, cx, row ? by + 26 : by - 14); break; }
  }
  c.fillStyle = '#ffffff'; c.beginPath(); c.moveTo(fx + 12, by); c.lineTo(fx - 7, by - 9); c.lineTo(fx - 7, by + 9); c.closePath(); c.fill();
}
// ============================================================
// 선로 · 역 점유 (2026-12-22): 기지 · 시설 · 비콘 · 요새 정박이 선로나 역과 겹치지 않게
//  · 복선 선로 회랑: 선로 중심선에서 RAIL_HALF (레일 + 열차 폭 반)
//  · 역: 승강장 띠(선로 양쪽 ±1000 · 폭 260) + 역사
//  · 기존 저장에서 중간역 자리에 이미 플레이어 시설 · 거점 · 비콘 · 요새가 있으면 그 중간역은 그 세계에서 '폐쇄'된다
//    (열차가 서지 않고 · 그리지 않고 · 승차권 목적지에서 빠진다). 플레이어 것은 옮기거나 지우지 않는다.
// ============================================================
const RAIL_HALF = TRK + RAIL_G + 40, RAIL_IC = 3000;
let RAIL_IDX = null;
function railIdx() {
  if (RAIL_IDX) return RAIL_IDX; RAIL_IDX = new Map();
  for (const T of ATLAS.TRACKS) {
    const x0 = Math.floor((Math.min(T.a[0], T.b[0]) - 400) / RAIL_IC), x1 = Math.floor((Math.max(T.a[0], T.b[0]) + 400) / RAIL_IC), y0 = Math.floor((Math.min(T.a[1], T.b[1]) - 400) / RAIL_IC), y1 = Math.floor((Math.max(T.a[1], T.b[1]) + 400) / RAIL_IC);
    for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) { const k = cy * 1e5 + cx; let l = RAIL_IDX.get(k); if (!l) RAIL_IDX.set(k, l = []); l.push(T); }
  }
  return RAIL_IDX;
}
// 선로 중심선까지 거리 (maxR 보다 멀면 Infinity)
function railTrackDist(x, y) {
  const l = railIdx().get(Math.floor(y / RAIL_IC) * 1e5 + Math.floor(x / RAIL_IC)); if (!l) return Infinity;
  let best = Infinity; for (const T of l) { const d = segD2(x, y, { x: T.a[0], y: T.a[1] }, { x: T.b[0], y: T.b[1] }); if (d < best) best = d; }
  return Math.sqrt(best);
}
// 역 영역 안인가 (승강장 띠 · 역사). all: 폐쇄된 역도 포함
function railStationHit(x, y, r, all) {
  for (const st of railStations()) {
    if (Math.abs(st.x - x) > 1500 + r || Math.abs(st.y - y) > 1500 + r) continue;
    if (!all && railStClosed(st.id)) continue;
    const tx = Math.cos(st.a), ty = Math.sin(st.a), dx = x - st.x, dy = y - st.y, u = dx * tx + dy * ty, v = -dx * ty + dy * tx;
    if (Math.abs(u) < 1000 + r && Math.abs(v) < 260 + r) return st;
    const b = st.bld; if (d2(x, y, b.x, b.y) < (300 + r) ** 2) return st;
  }
  return null;
}
// 설치 검사용: 겹치면 이유, 아니면 null
function railOccupied(x, y, r) {
  if (railTrackDist(x, y) < RAIL_HALF + r) return '선로와 겹친다 (열차가 지나가는 자리)';
  const st = railStationHit(x, y, r); if (st) return st.name + ' 역 구역과 겹친다';
  return null;
}
// ---------- 기존 저장과 겹치는 중간역 폐쇄 ----------

const railStClosed = id => RAIL_CLOSED.has(id);
function railPlayerThings() {
  const out = [];
  for (const s of S.structs || []) if (s.home !== 'f') out.push({ x: s.x, y: s.y, r: STRUCTS[s.type] ? STRUCTS[s.type].r || 20 : 20, n: '시설' });
  if (typeof allBases === 'function') for (const b of allBases(true)) { out.push({ x: b.x, y: b.y, r: typeof BASE_R !== 'undefined' ? BASE_R : 60, n: '거점' }); for (const bc of b.beacons || []) out.push({ x: bc.x, y: bc.y, r: 30, n: '비콘' }); }
  const f = S.fortress; if (f && !f.carrier) out.push({ x: f.x, y: f.y, r: Math.max(FORT_HW, FORT_HH), n: '요새' });
  return out;
}
function railOccNormalize() { RAIL_CLOSED = new Set();
  if (!S || !S.player) return;
  infraMigrate(); // 선로 · 궤도선 · 물 위 거점 · 시설을 옆으로 옮긴다 (아래 중간역 폐쇄 판정보다 먼저)
  const things = railPlayerThings();
  for (const st of railStations()) {
    if (!st.way) continue; // 도시역 · 원래 있던 역은 그대로 (이전 버전부터 있던 자리)
    if (things.some(t => Math.abs(t.x - st.x) < 2200 && Math.abs(t.y - st.y) < 2200 && railStationHit(t.x, t.y, t.r, true) === st)) RAIL_CLOSED.add(st.id);
  }
  // 선로 위에 있던 기존 플레이어 시설 (선로는 이전 버전부터 있었다): 옮기지 않고 한 번 알린다
  const onTrack = things.filter(t => railTrackDist(t.x, t.y) < RAIL_HALF + t.r);
  S.civ = S.civ || {};
  if (onTrack.length && !S.civ.trackWarn) { S.civ.trackWarn = 1; setTimeout(() => logEvent(`선로 위에 있는 기존 ${[...new Set(onTrack.map(t => t.n))].join(' · ')} ${onTrack.length}개 — 그대로 두었다. 새로 지을 때는 선로 · 역 위에 지을 수 없다.`, 'warn'), 1500); }
  if (RAIL_CLOSED.size) console.info('[rail] 기존 시설과 겹쳐 폐쇄된 중간역', [...RAIL_CLOSED]);
}
// ============================================================
// 기반시설 정리 (2026-12-22): 영토 거점 자리(사이트) · 거점 · 시설이 선로(새 철도망 + 레거시 궤도선) · 역 · 물 위에 있지 않게
// ============================================================
// 레거시 개척지 궤도선(links.js)까지 거리 — 정의(가로 직선 ± 흔들림 120)로 보수적으로 계산한다 (시드와 무관 · 새 게임 생성 중에도 같은 값)
function railLegacyDist(x, y) {
  let best = Infinity; for (const k in RAIL_LINES) { const L = RAIL_LINES[k]; if (x < L.st[0] - 400 || x > L.st[2] + 400) continue; best = Math.min(best, Math.max(0, Math.abs(y - L.y) - 120)); } return best;
}
const RAIL_LEG_HALF = RAIL_W / 2 + 40;
function railLegacyStationNear(x, y, r) { for (const k in RAIL_LINES) { const L = RAIL_LINES[k]; if (Math.abs(y - L.y) > 600 + r) continue; for (const sx of L.st) if (d2(x, y, sx, L.y - 120) < (340 + r) ** 2) return { line: k }; } return null; } // 정의 좌표로 (궤도역 poi 가 아직 없을 때도)
// 기존 railOccupied 에 레거시 궤도선 · 궤도역도 포함
const railOccupiedAtlas = railOccupied;
railOccupied = function (x, y, r) {
  const a = railOccupiedAtlas(x, y, r); if (a) return a;
  // 궤도차 폐지(2026-12-22): 옛 궤도선 자리에도 지을 수 있다
  return null;
};
function infraBad(x, y, r, s) {
  if (ATLAS.water(x, y)) return true;
  if (railOccupied(x, y, r)) return true;
  if (s && s.nests && s.nests.some(n => n.alive && d2(x, y, n.x, n.y) < 300 * 300)) return true;
  return false;
}
// (x, y) 가까이에서 문제없는 땅 (box 가 있으면 그 안에서만)
function infraFreeNear(x, y, r, s, box) {
  for (let rad = 120; rad <= 3200; rad += 120) for (let a = 0; a < 20; a++) {
    const t = a / 20 * Math.PI * 2, qx = x + Math.cos(t) * rad, qy = y + Math.sin(t) * rad;
    if (box && (qx < box[0] || qy < box[1] || qx > box[2] || qy > box[3])) continue;
    if (!infraBad(qx, qy, r, s)) return { x: Math.round(qx), y: Math.round(qy) };
  }
  return null;
}
const SITE_R = 150;
function secBox(i) { const o = sectorOrigin(i); return [o.x + 120, o.y + 120, o.x + SECT - 120, o.y + SECT - 120]; }
// 새로 만든 영토의 거점 자리를 고친다 (genSector · genOpenSector 끝에서)
function siteFix(i, s) {
  if (!s || !s.site || s.owner === 'sea') return;
  if (!infraBad(s.site.x, s.site.y, SITE_R, s)) return;
  const q = infraFreeNear(s.site.x, s.site.y, SITE_R, s, secBox(i));
  if (q) s.site = q; else if (ATLAS.water(s.site.x, s.site.y)) s.noSite = true;
}
// 기존 저장: 선로 · 역 · 물 위에 있는 거점 자리 · 거점 · 시설 · 비콘 · 요새를 바로 옆 빈 땅으로 옮긴다 (지우지 않는다)
function infraMigrate() {
  if (!S || !S.sectors) return;
  const moved = { site: 0, outpost: 0, base: 0, struct: 0, beacon: 0, fort: 0 };
  for (const k in S.sectors) {
    const i = +k, s = S.sectors[k]; if (!s || !s.site || s.owner === 'sea') continue;
    const o = s.outpost, atSite = o && Math.abs(o.x - s.site.x) < 2 && Math.abs(o.y - s.site.y) < 2;
    if (infraBad(s.site.x, s.site.y, SITE_R, s)) {
      const q = infraFreeNear(s.site.x, s.site.y, SITE_R, s, secBox(i));
      if (q) { s.site = q; moved.site++; if (atSite) { o.x = q.x; o.y = q.y; moved.outpost++; } }
      else if (ATLAS.water(s.site.x, s.site.y) && !o) s.noSite = true;
    }
    if (o && !atSite && infraBad(o.x, o.y, 66, null)) { const q = infraFreeNear(o.x, o.y, 66, null, secBox(i)); if (q) { o.x = q.x; o.y = q.y; moved.outpost++; } }
  }
  for (const b of S.bases || []) {
    if (b.state !== 'active' && b.state !== 'ruined') continue;
    if (infraBad(b.x, b.y, 66, null)) { const q = infraFreeNear(b.x, b.y, 66, null); if (q) { b.x = q.x; b.y = q.y; moved.base++; } }
    for (const bc of b.beacons || []) if (infraBad(bc.x, bc.y, 30, null)) { const q = infraFreeNear(bc.x, bc.y, 30, null); if (q) { bc.x = q.x; bc.y = q.y; moved.beacon++; } }
  }
  for (const st of S.structs || []) {
    if (st.home === 'f') continue; const r = STRUCTS[st.type] ? STRUCTS[st.type].r || 20 : 20;
    if (railOccupied(st.x, st.y, r)) { const q = infraFreeNear(st.x, st.y, r, null); if (q) { st.x = q.x; st.y = q.y; moved.struct++; } }
  }
  const f = S.fortress; if (f && !f.carrier && !(f.route && f.route.length) && railOccupied(f.x, f.y, Math.max(FORT_HW, FORT_HH))) { const q = fortRailFree(f.x, f.y); if (q) { f.x = q.x; f.y = q.y; moved.fort++; } }
  const n = Object.values(moved).reduce((a, b) => a + b, 0);
  if (n) {
    const txt = [['outpost', '거점'], ['base', '추가 거점'], ['struct', '시설'], ['beacon', '비콘'], ['fort', '요새']].filter(([k]) => moved[k]).map(([k, nm]) => `${nm} ${moved[k]}`).join(' · ');
    setTimeout(() => logEvent(`선로 · 궤도선 위에 있던 ${txt || '거점 자리 ' + moved.site}개를 바로 옆 빈 땅으로 옮겼다 (지운 것 없음).`, 'warn'), 1200);
    if (typeof G !== 'undefined') G.navDirty = true;
  }
  return moved;
}
