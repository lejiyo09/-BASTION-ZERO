'use strict';
// ============================================================
// 문명 — 도시 12곳 · 철도 · 해상 항로 (W2)
//  · 도시는 플레이어가 오기 전부터 있다: 배치(건물 · 도로 · 시설)는 도시 번호 시드로 항상 같게 만든다
//  · DISTANT SIM: 도시 보급 · 치안 · 상태(안정/경계/고립/위기), 노선 상태(정상/손상/운행 중지), 열차 · 배 위치는 시간표 공식
//  · LOCAL SIM: 플레이어 가까운 도시의 주민 · 경비대만 실체화, 가까운 열차 · 배만 그린다
//  · 탑승은 순간 이동이 아니다: 플레이어가 열차 · 배와 함께 노선을 따라 실제로 이동한다
// 저장: S.civ = { city:{id:{sup,sec,st,known,visits}}, rail:{id:{st,dmg,why,rep}}, cargo, req:{id:{…}}, ride }
// ============================================================
const CIV_ST_NAME = { stable: '안정', alert: '경계', isolated: '고립', crisis: '위기' };
const CIV_ST_COL = { stable: '#7cffb0', alert: '#ffd36a', isolated: '#ff9a4a', crisis: '#ff4a4a' };
const CIV_FAC = {
  hq:        { name: '행정청', col: '#5a6a8a', sign: '#9fc4ff', w: 420, h: 300 },
  market:    { name: '시장', col: '#8a5a2a', sign: '#ffcf7a', w: 380, h: 260 },
  hospital:  { name: '병원', col: '#c8c4bc', sign: '#ff6a6a', w: 360, h: 280 },
  guard:     { name: '방위대 초소', col: '#4a5058', sign: '#e0503a', w: 260, h: 220 },
  power:     { name: '발전소', col: '#5a4a3a', sign: '#ffe27a', w: 340, h: 300 },
  factory:   { name: '공장', col: '#4e4436', sign: '#c8a070', w: 460, h: 320 },
  warehouse: { name: '물류 창고', col: '#5e5040', sign: '#e0b070', w: 420, h: 260 },
  lab:       { name: '연구소', col: '#4a4060', sign: '#c8a0ff', w: 320, h: 260 },
  greenhouse:{ name: '온실', col: '#3a5a3a', sign: '#9fe07a', w: 380, h: 240 },
};
const CIV_BASE_FAC = ['hq', 'market', 'hospital', 'guard', 'guard', 'power', 'warehouse', 'lab']; // 모든 도시 기본 시설
const TRAIN_SPD = 1800, SHIP_SPD = 6000, TRAIN_DWELL = 18, SHIP_DWELL = 15; // 단위/초 · 정차 초 (2026-12-22: 배 2400→6000 · 정박 25→15 — 대양 횡단이 몇 분씩 걸리던 것을 줄였다)
const TRAIN_KIND = { pax: { name: '여객 열차', col: '#c8d4e0', cars: 5 }, cargo: { name: '화물 열차', col: '#8a6a4a', cars: 8 }, mil: { name: '군용 열차', col: '#5a6448', cars: 4 }, maint: { name: '정비 열차', col: '#e0a040', cars: 2 } };
// 여객선은 시간표 없이 바로 출항한다 (2026-12-22): 부두에서 행선지를 고르면 그 자리에서 떠나고, 한 항해는 SHIP_MAX_T 초를 넘지 않는다 (먼 항로는 그만큼 빨리 간다). 운임 없음.
// 시간표대로 다니는 배(civShips)는 바다 위 교통으로 계속 보인다.
const SHIP_MAX_T = 110;
function seaDests(cid) { // 이 항구에서 곧장 갈 수 있는 항구 (여객 항로 위 모든 항구)
  const out = [];
  for (const W of ATLAS.SEAWAYS) { if (!W.kinds.some(k => k !== 'cargo')) continue; const a = W.stops.findIndex(s => s.id === cid); if (a < 0) continue; W.stops.forEach((s, b) => { if (b !== a && !out.some(o => o.to === s.id)) { const d = Math.abs(W.at[b] - W.at[a]); out.push({ W, a, b, to: s.id, name: s.name, d, t: Math.ceil(d / shipCharterSpd(d)) }); } }); }
  return out;
}
function shipCharterSpd(d) { return Math.max(SHIP_SPD, d / SHIP_MAX_T) * (regPicked('isles', 'A') ? 1.15 : 1); }
// 열차도 기다리지 않는다 (2026-12-22): 승차권을 사면 그 역에 바로 열차가 서고, 타는 즉시 출발해 목적지(환승역)까지 중간 정차 없이 간다. 한 구간 최대 TRAIN_MAX_T 초.
const TRAIN_MAX_T = 150;
function trainCharterSpd(d) { return Math.max(TRAIN_SPD, d / TRAIN_MAX_T) * (PK('redcanyon') ? 1.2 : 1); }
function civRail(L, a, b) {
  const d = Math.abs(L.at[b] - L.at[a]);
  vehPark(); S.civ.ride = G.ride = { id: 'charter', sea: false, line: L.id, k: 'pax', ev: 0, storm: 0, start: S.time, ch: { a, b, s0: L.at[a], s1: L.at[b], p: 0, d, spd: trainCharterSpd(d) } };
  const P = S.player; P._iframe = 2; SFX.play('dash');
  for (const r of compActive ? compActive() : []) r._ride = true;
  logEvent(`${L.name} 열차 출발: ${railStName(L.stops[a].id)} → ${railStName(L.stops[b].id)} (약 ${Math.ceil(d / G.ride.ch.spd)}초)`, 'info');
}
function civSail(W, a, b) {
  const d = Math.abs(W.at[b] - W.at[a]);
  vehPark(); S.civ.ride = G.ride = { id: 'charter', sea: true, line: W.id, k: 'pax', ev: 25 + Math.random() * 25, storm: 0, start: S.time, ch: { a, b, s0: W.at[a], s1: W.at[b], p: 0, d, spd: shipCharterSpd(d) } };
  const P = S.player; P._iframe = 2; SFX.play('dash');
  for (const r of compActive ? compActive() : []) r._ride = true;
  logEvent(`${W.name} 여객선 출항: ${W.stops[a].name} → ${W.stops[b].name} (약 ${Math.ceil(d / G.ride.ch.spd)}초)`, 'info');
}
const SHIP_KIND = { pax: { name: '여객선', col: '#d8dce0', L: 260 }, cargo: { name: '화물선', col: '#8a5a3a', L: 340 }, ice: { name: '쇄빙선', col: '#c84a3a', L: 240 } };

function civNormalize() {
  const C = S.civ = S.civ || {};
  C.city = C.city || {}; C.rail = C.rail || {}; C.req = C.req || {};
  for (const c of ATLAS.CITIES) { const q = C.city[c.id] = C.city[c.id] || {}; if (q.sup === undefined) { const h = sectorHash(7000 + c.k, 3); q.sup = 55 + h * 35; q.sec = 60 + sectorHash(7000 + c.k, 5) * 30; q.st = 'stable'; q.known = 0; q.visits = 0; } }
  for (const L of ATLAS.RAILS) { const q = C.rail[L.id] = C.rail[L.id] || {}; if (!q.st) { q.st = L.st; q.dmg = L.dmg ?? null; q.why = L.why || ''; q.rep = 0; } }
  // 옛 승차권(없어진 노선 · 배 구간이 섞인 표)은 여기서 지우지 않는다 — civTripTick 이 운임을 돌려주고 무효로 한다
  C.ride = null; // 탑승 상태는 저장하지 않는다 (불러오면 마지막 역 근처에서 시작)
  for (const c of ATLAS.CITIES) civUpdateState(c, true);
}
const civCity = id => S.civ.city[id];
function cityState(id) { return S.civ && S.civ.city[id] ? S.civ.city[id].st : null; }
// ---------- 도시 배치 (결정적) ----------
const CIV_LAY = new Map();
function civRot(c, a, u, v) { return { x: c.x + Math.cos(a) * u - Math.sin(a) * v, y: c.y + Math.sin(a) * u + Math.cos(a) * v }; }
function civRailNear(x, y, r) { for (const L of ATLAS.RAILS) if (ATLAS.nearestOn(L, x, y).d < r) return true; return false; }
function civLayout(c) {
  let L = CIV_LAY.get(c.id); if (L) return L;
  // c5 다시 짜기: 전에는 임의 각도의 십자 대로가 역 한가운데를 뚫고 지나갔다. 이제 역 · 선로에 나란한 격자 도로다
  //  · 선로와 나란한 길은 역 앞(±850)부터, 가로지르는 길은 승강장 끝 바깥(±1500)부터 1.5 km 간격
  //  · 물 · 역 · 선로를 비스듬히(40° 미만) 지나는 마디는 놓지 않고, 막다른 마디는 지운다. 바깥은 간선 도로 끝과 잇는다
  const rng = mulberry32(0xc17 + c.k * 7919), R = c.r, a0 = 0; rng();
  L = { c, a0, bld: [], fac: [], roads: [], nodes: [], gates: [], walls: [] };
  const st = railStations().find(s => s.id === c.id), vert = st ? Math.abs(Math.sin(st.a)) > 0.7 : false, A = [-4500, -3000, -1500, 1500, 3000, 4500], B = [-3850, -2350, -850, 850, 2350, 3850], us = vert ? B : A, vs = vert ? A : B;
  if (c.port && c.berth) { const ang = Math.atan2(c.berth.y - c.y, c.berth.x - c.x); L.board = { x: c.shore.x - Math.cos(ang) * 140, y: c.shore.y - Math.sin(ang) * 140, ang }; L.pierEnd = { x: c.berth.x, y: c.berth.y }; L.pierLen = Math.hypot(L.pierEnd.x - L.board.x, L.pierEnd.y - L.board.y); }
  const tracks = ATLAS.TRACKS.filter(T => Math.abs(T.a[0] - c.x) < R + 14000 && Math.abs(T.a[1] - c.y) < R + 14000);
  const free = (x0, y0, x1, y1, w) => { // 이 직선 길을 놓아도 되는가
    const len = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.ceil(len / 60)), dx = (x1 - x0) / (len || 1), dy = (y1 - y0) / (len || 1);
    for (let k = 0; k <= n; k++) { const x = x0 + (x1 - x0) * k / n, y = y0 + (y1 - y0) * k / n; if (ATLAS.water(x, y) || (k % 2 === 0 && railStationHit(x, y, w / 2 + 20, true))) return false;
      for (const T of tracks) { const tx = T.b[0] - T.a[0], ty = T.b[1] - T.a[1], tl = Math.hypot(tx, ty) || 1; if (Math.abs(tx * dy - ty * dx) / tl > 0.64) continue; if (segD2xy(x, y, T.a[0], T.a[1], T.b[0], T.b[1]) < (150 + w / 2) ** 2) return false; } }
    return true; };
  const N = new Map(), nk = (i, j) => i * 10 + j, wOf = (i, k) => k === 2 || k === 3 ? 150 : 110;
  us.forEach((u, i) => vs.forEach((v, j) => { if (Math.hypot(u, v) < R * 0.97 && !ATLAS.water(c.x + u, c.y + v)) N.set(nk(i, j), { x: c.x + u, y: c.y + v, e: new Map(), keep: 0 }); }));
  const join = (a, b, w) => { if (a && b && free(a.x, a.y, b.x, b.y, w)) { a.e.set(b, w); b.e.set(a, w); } };
  us.forEach((u, i) => vs.forEach((v, j) => { join(N.get(nk(i, j)), N.get(nk(i + 1, j)), wOf(0, j)); join(N.get(nk(i, j)), N.get(nk(i, j + 1)), wOf(1, i)); }));
  // 간선 도로 끝(도시 밖에서 잘린 곳) · 부두를 가장 가까운 교차로와 잇는다
  const link = (p, w) => { const cs = [...N.values()].filter(n => n.e.size).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y)); for (const n of cs.slice(0, 14)) if (free(p.x, p.y, n.x, n.y, w)) { n.keep = 1; L.roads.push({ pts: [[p.x, p.y], [n.x, n.y]], w }); return true; } return false; };
  { const ends = new Map(), far = R + 1300; for (const g of luHwQuery(c.x - far, c.y - far, c.x + far, c.y + far)) for (const [x, y] of [[g.x1, g.y1], [g.x2, g.y2]]) { const k = Math.round(x / 4) + ',' + Math.round(y / 4), e = ends.get(k); if (e) e.n++; else ends.set(k, { x, y, n: 1, w: g.w }); }
    L.hwEnds = [...ends.values()].filter(e => e.n === 1 && Math.hypot(e.x - c.x, e.y - c.y) < far); L.unlinked = L.hwEnds.filter(e => !link(e, Math.max(110, Math.min(150, e.w)))).length; }
  for (let again = true; again;) { again = false; for (const n of N.values()) if (n.e.size === 1 && !n.keep) { const m = [...n.e.keys()][0]; m.e.delete(n); n.e.clear(); again = true; } }
  { const seen = new Set(); for (const n of N.values()) { seen.add(n); for (const [m, w] of n.e) if (!seen.has(m)) L.roads.push({ pts: [[n.x, n.y], [m.x, m.y]], w }); } }
  if (L.board) { // 항만 도로 (c6): 안벽 뒤를 나란히 달리는 길 — 시내 진입로와 시가지 길이 여기서 만난다. 안벽 안으로는 짧은 진입로 하나만
    const Q = civPortGeo(c), G0 = Q.at(PORT_RD, 0), onRd = (x, y) => { const [u, v] = Q.uv(x, y); return Math.abs(u - PORT_RD) < 6 && v > -Q.r0 - 6 && v < Q.r1 + 6; };
    // 도시 격자 길도 항만 도로에서 끊는다. 옆으로 빠지는 쪽은 안벽을 돌아 항만 도로 끝에 잇는다
    let on = false; const add = []; L.roads = L.roads.flatMap(r => { const [a, b] = r.pts, k = civPortCut(Q, { x1: a[0], y1: a[1], x2: b[0], y2: b[1], w: r.w }); if (!k) return [r]; for (const q of k.cuts) { const [u, v] = Q.uv(q[0], q[1]); if (u < PORT_RD + 6) { on = true; continue; } const e = Q.at(PORT_RD, v < 0 ? -Q.r0 : Q.r1); if (free(q[0], q[1], e[0], e[1], r.w)) { add.push({ pts: [q, e], w: r.w }); on = true; } } return k.parts.map(s => ({ pts: [[s.x1, s.y1], [s.x2, s.y2]], w: r.w })); }); L.roads.push(...add);
    L.portLinked = on || luHwQuery(G0[0] - 900, G0[1] - 900, G0[0] + 900, G0[1] + 900).some(g => onRd(g.x1, g.y1) || onRd(g.x2, g.y2)) || link({ x: G0[0], y: G0[1] }, 120); // 국도가 항만 도로에 바로 닿으면 따로 진입로를 내지 않는다
    if (Q.r0 + Q.r1 > 200) L.roads.push({ pts: [Q.at(PORT_RD, -Q.r0), Q.at(PORT_RD, Q.r1)], w: 110 });
    L.roads.push({ pts: [G0, Q.at(-300, 0)], w: 120 }); }
  // 길 위 이동 지점 (주민 · 경비대)
  for (const r of L.roads) { const [p, q] = r.pts, len = Math.hypot(q[0] - p[0], q[1] - p[1]); for (let t = 0; t <= len; t += 300) { const x = p[0] + (q[0] - p[0]) * t / len, y = p[1] + (q[1] - p[1]) * t / len; if (!ATLAS.water(x, y) && Math.hypot(x - c.x, y - c.y) < R) L.nodes.push({ x, y }); } }
  if (!L.nodes.length) L.nodes.push({ x: c.x, y: c.y });
  const roadD = (x, y, pad) => L.roads.some(r => segD2xy(x, y, r.pts[0][0], r.pts[0][1], r.pts[1][0], r.pts[1][1]) < (r.w / 2 + pad) ** 2);
  // 필지: 구획마다 420 간격 (길 · 역 · 선로 · 물 · 부두를 피한다)
  const lots = [], mids = g => [g[0] - 750].concat(g.slice(1).map((q, k) => (q + g[k]) / 2), [g[g.length - 1] + 750]), off = [-420, 0, 420];
  for (const mu of mids(us)) for (const mv of mids(vs)) for (const du of off) for (const dv of off) {
    const jx = (rng() - 0.5) * 36, jy = (rng() - 0.5) * 36, x = c.x + mu + du + jx, y = c.y + mv + dv + jy, rr = Math.hypot(x - c.x, y - c.y); if (rr > R * 0.95) continue;
    if (L.board && Math.hypot(x - L.pierEnd.x, y - L.pierEnd.y) < 900) continue;
    if (ATLAS.water(x, y) || ATLAS.water(x + 200, y) || ATLAS.water(x - 200, y) || ATLAS.water(x, y + 200) || ATLAS.water(x, y - 200)) continue;
    if (roadD(x, y, 185) || railTrackDist(x, y) < 330 || railStationHit(x, y, 190, true)) continue;
    if (L.board && Math.hypot(x - L.board.x, y - L.board.y) < 1000) continue;
    if (lots.some(q => Math.abs(q.x - x) < 370 && Math.abs(q.y - y) < 350)) continue;
    lots.push({ x, y, d: rr });
  }
  lots.sort((p, q) => p.d - q.d);
  // 시설: 중심에 가까운 필지부터 (행정 · 시장 · 병원이 광장 곁), 경비 초소는 바깥 쪽
  const want = CIV_BASE_FAC.concat((c.fac || []).filter(k => CIV_FAC[k] && !CIV_BASE_FAC.includes(k)));
  if (!want.includes('factory') && (c.kind === 'industry' || c.kind === 'metro')) want.push('factory');
  const used = new Set();
  for (const k of want) {
    let pick = -1;
    if (k === 'guard') { let best = -1; for (let q = lots.length - 1; q >= 0; q--) if (!used.has(q) && lots[q].d < R * 0.85) { best = q; break; } pick = best; if (L.fac.some(f => f.k === 'guard')) { for (let q = lots.length - 1; q >= 0; q--) if (!used.has(q) && lots[q].d < R * 0.85 && L.fac.every(f => d2(f.x, f.y, lots[q].x, lots[q].y) > (R * 0.8) ** 2)) { pick = q; break; } } }
    else for (let q = 0; q < lots.length; q++) if (!used.has(q)) { pick = q; break; }
    if (pick < 0) continue; used.add(pick);
    const F = CIV_FAC[k], p = lots[pick];
    const b = { x: p.x, y: p.y, w: F.w * 0.8, h: F.h * 0.8, k, v: (rng() * 4) | 0, roof: F.col };
    L.bld.push(b); L.fac.push({ k, x: p.x, y: p.y + b.h / 2 + 70, b, id: c.id + ':' + k + ':' + L.fac.filter(f => f.k === k).length });
  }
  // 나머지 필지: 주거 · 상가 (인구에 비례해 채움)
  const fill = clamp(c.pop / 20000, 0.35, 0.95);
  lots.forEach((p, q) => { if (used.has(q) || rng() > fill) return; const w = 170 + rng() * 150, h = 150 + rng() * 140; L.bld.push({ x: p.x, y: p.y, w, h, k: 'house', v: (rng() * 4) | 0, roof: ['#6a4a3a', '#5a5a62', '#7a5a42', '#4a5a5a'][(rng() * 4) | 0], lit: rng() }); });
  // 방벽: 바깥 고리에 짧은 마디, 대로 · 부두 길 · 철도 자리는 성문
  if ((c.fac || []).includes('wall')) for (let k = 0; k < 64; k++) {
    const t = k / 64 * TAU, x = c.x + Math.cos(t) * R, y = c.y + Math.sin(t) * R;
    if (ATLAS.water(x, y) || (L.board && segD2(x, y, L.board, L.pierEnd) < 1000 * 1000)) continue; // 부두 앞은 방벽을 비운다
    const gate = roadD(x, y, 230) || civRailNear(x, y, 360);
    if (gate) { L.gates.push({ x, y }); continue; }
    L.walls.push({ x, y, a: t + Math.PI / 2, w: TAU * R / 64 * 0.86, h: 60 });
  }
  CIV_LAY.set(c.id, L); return L;
}
// 도시 도로 마디 (지면 굽기 · 건널목 · 장식 제외에 쓴다)
// 항구 좌표 (c6): u = 바다 쪽, v = 해안선 방향. 안벽 u -320~20 · |v| 730, 잔교 폭 140, 접안 머리 u len-120~len+120 · |v| 240
const PORT_RD = -400;
const PORT_GEO = new Map();
function civPortGeo(c) { // 도시 배치(civLayout)보다 먼저 쓸 수 있게 항구 위치만으로 계산한다
  let Q = PORT_GEO.get(c.id); if (Q) return Q;
  const ang = Math.atan2(c.berth.y - c.y, c.berth.x - c.x), ca = Math.cos(ang), sa = Math.sin(ang), x = c.shore.x - ca * 140, y = c.shore.y - sa * 140, at = (u, v) => [x + ca * u - sa * v, y + sa * u + ca * v];
  const tr = ATLAS.TRACKS.filter(T => Math.min(T.a[0], T.b[0]) < x + 1500 && Math.max(T.a[0], T.b[0]) > x - 1500 && Math.min(T.a[1], T.b[1]) < y + 1500 && Math.max(T.a[1], T.b[1]) > y - 1500);
  const reach = s => { let v = 0; while (v < 840) { const q = at(PORT_RD, s * (v + 60)), e = at(PORT_RD + 90, s * (v + 60)); if (ATLAS.water(q[0], q[1]) || ATLAS.water(e[0], e[1]) || railStationHit(q[0], q[1], 80, true) || tr.some(T => segD2xy(q[0], q[1], T.a[0], T.a[1], T.b[0], T.b[1]) < 200 * 200)) break; v += 60; } return v; };
  Q = { ang, x, y, at, uv: (px, py) => [(px - x) * ca + (py - y) * sa, -(px - x) * sa + (py - y) * ca], len: Math.hypot(c.berth.x - x, c.berth.y - y), r0: reach(-1), r1: reach(1) }; PORT_GEO.set(c.id, Q); return Q;
}
// 길 g 에서 항구 자리(u PORT_RD~len+700, |v|<850)를 잘라낸 나머지. 닿지 않으면 null
function civPortCut(Q, g) {
  const [a, b] = Q.uv(g.x1, g.y1), [d, e] = Q.uv(g.x2, g.y2), du = d - a, dv = e - b, U1 = Q.len + 700, V = 850; let t0 = 0, t1 = 1;
  for (const [p, q] of [[-du, a - PORT_RD], [du, U1 - a], [-dv, b + V], [dv, V - b]]) { if (Math.abs(p) < 1e-9) { if (q < 0) return null; continue; } const r = q / p; if (p < 0) t0 = Math.max(t0, r); else t1 = Math.min(t1, r); }
  if (t0 >= t1) return null;
  const X = t => [g.x1 + (g.x2 - g.x1) * t, g.y1 + (g.y2 - g.y1) * t], L = Math.hypot(du, dv), parts = [], cuts = [];
  if (t0 > 0) { cuts.push(X(t0)); if (t0 * L > 60) parts.push([X(0), X(t0)]); } if (t1 < 1) { cuts.push(X(t1)); if ((1 - t1) * L > 60) parts.push([X(t1), X(1)]); }
  return { cuts, parts: parts.map(([s, f]) => ({ ...g, x1: s[0], y1: s[1], x2: f[0], y2: f[1] })) };
}
function civPortAt(x, y, far) { for (const c of ATLAS.CITIES) { if (!c.port || !c.berth || Math.abs(x - c.berth.x) > far || Math.abs(y - c.berth.y) > far) continue; const L = civLayout(c); if (!L.board) continue; const dx = x - L.board.x, dy = y - L.board.y, ca = Math.cos(L.board.ang), sa = Math.sin(L.board.ang); return { c, L, u: dx * ca + dy * sa, v: -dx * sa + dy * ca }; } return null; }
function civInPort(x, y, pad = 0) { const q = civPortAt(x, y, 2200); return !!q && q.u > PORT_RD - pad && q.u < q.L.pierLen + 130 + pad && Math.abs(q.v) < 740 + pad; }
function civRoadSegs(x0, y0, x1, y1) {
  const out = []; for (const c of ATLAS.CITIES) { const far = c.r + (c.port ? 14000 : 2000); if (c.x + far < x0 || c.x - far > x1 || c.y + far < y0 || c.y - far > y1) continue; const L = civLayout(c);
    if (!L.segs) L.segs = L.roads.map(r => ({ x1: r.pts[0][0], y1: r.pts[0][1], x2: r.pts[1][0], y2: r.pts[1][1], w: r.w, t: r.w >= 150 ? 'hw' : 'street', city: true }));
    for (const g of L.segs) if (Math.max(g.x1, g.x2) + g.w > x0 && Math.min(g.x1, g.x2) - g.w < x1 && Math.max(g.y1, g.y2) + g.w > y0 && Math.min(g.y1, g.y2) - g.w < y1) out.push(g); }
  return out;
}
// 영토를 불러올 때 그 영토에 걸친 건물 · 방벽을 충돌체로 넣는다 (openworld.js owLoad 에서)
function cityLoadSector(i, rec) {
  const m = SECTORS[i], c = ATLAS.CITIES.find(q => q.id === m.city); if (!c) return;
  const L = civLayout(c), o = sectorOrigin(i), inS = (x, y) => x >= o.x && x < o.x + SECT && y >= o.y && y < o.y + SECT;
  for (const b of L.bld) if (inS(b.x, b.y)) { const ob = addRectObs(b.x, b.y, b.w, b.h, 'cbld'); ob.cb = b; ob.sec = i; OBST.grid.add(ob); rec.rect.push(ob); }
  for (const w of L.walls) if (inS(w.x, w.y)) { const ob = addCircleObs(w.x, w.y, 70, 'cwall'); ob.cw = w; ob.sec = i; OBST.grid.add(ob); rec.circ.push(ob); }
}
// ---------- 상태 시뮬레이션 (DISTANT SIM) ----------
function civLinks(c) { // 지금 움직이는 연결: 정상 철도 + (항구면) 항로
  const out = [];
  for (const L of ATLAS.RAILS) if (L.stops.some(s => s.id === c.id) && S.civ.rail[L.id].st === 'ok') out.push({ k: 'rail', id: L.id, name: L.name });
  if (c.port) for (const W of ATLAS.SEAWAYS) if (W.stops.some(s => s.id === c.id)) out.push({ k: 'sea', id: W.id, name: W.name });
  return out;
}
function civUpdateState(c, silent) {
  const q = civCity(c.id), links = civLinks(c);
  const st = q.sup < 25 || q.sec < 25 ? 'crisis' : !links.length ? 'isolated' : q.sup < 55 || q.sec < 55 ? 'alert' : 'stable';
  if (st !== q.st) { const was = q.st; q.st = st; if (!silent && q.known) logEvent(`${c.name}: ${CIV_ST_NAME[was]} → ${CIV_ST_NAME[st]}${st === 'crisis' ? ' — 보급 · 치안 붕괴 직전' : st === 'isolated' ? ' — 모든 교통이 끊겼다' : ''}`, st === 'stable' ? 'good' : 'warn'); }
}
function civTick(dt) {
  if (!S.civ) civNormalize();
  G.civT = (G.civT || 0) - dt; if (G.civT > 0) return; G.civT = 4;
  for (const c of ATLAS.CITIES) {
    const q = civCity(c.id), links = civLinks(c), reg = ATLAS.REGIONS.find(r => r.id === c.reg);
    q.sup = clamp(q.sup + links.length * 0.9 - 1.1 - (q.st === 'crisis' ? 0.3 : 0), 0, 100);
    q.sec = clamp(q.sec + 0.7 - (reg ? reg.th : 30) / 90, 0, 100);
    if (Math.random() < (reg ? reg.th : 30) / 9000) { q.sec = Math.max(0, q.sec - 14); if (q.known) logEvent(`${c.name} 외곽에 군락 습격 — 치안 하락`, 'warn'); }
    q.sec = Math.max(q.sec, regSecFloor(c.id));
    civUpdateState(c);
  }
  // 노선: 위험 권역 정상 노선이 드물게 손상, 손상 노선은 양끝 도시가 위기가 아니면 정비 열차가 천천히 복구
  for (const L of ATLAS.RAILS) {
    const q = S.civ.rail[L.id];
    if (q.st === 'ok' && !(S.story.final === 'B' || S.story.final === 'D') && !regRailSafe(L)) { const mid = ATLAS.pointAt(L, L.len / 2), th = ATLAS.regionAt(mid.x, mid.y).th; if (Math.random() < th / 60000) { q.st = 'damaged'; q.dmg = 0.2 + Math.random() * 0.6; q.why = '군락 습격으로 선로 파손'; q.rep = 0; if (L.stops.some(s => s.id && civCity(s.id) && civCity(s.id).known)) logEvent(`${L.name} 선로 파손 — 운행 중단 (지도에서 파손 구간 확인)`, 'warn'); } }
    else if (q.st === 'damaged' && L.kinds.includes('maint') && L.stops.every(s => !civCity(s.id) || civCity(s.id).st !== 'crisis')) { q.rep += 0.35; if (q.rep >= 100) civRepairLine(L, true); }
  }
}
function civRepairLine(L, auto) {
  const q = S.civ.rail[L.id]; q.st = 'ok'; q.dmg = null; q.why = ''; q.rep = 0;
  for (const s of L.stops) if (civCity(s.id)) civCity(s.id).sup = Math.min(100, civCity(s.id).sup + 10);
  logEvent(`${L.name} 운행 재개${auto ? ' — 정비 열차가 선로를 복구했다' : ' — 지휘관이 파손 구간을 복구했다'}`, 'good');
  for (const c of ATLAS.CITIES) civUpdateState(c);
}
// ---------- 시간표 (열차 · 배 위치는 공식으로 — 멀리 있는 것은 그리지 않을 뿐 항상 같은 곳에 있다) ----------
// 노선 위를 정류장마다 dwell 초 쉬며 끝까지 갔다가 되돌아온다. 반환: { s(노선 위 거리), dir, stop(정차 중이면 정류장 번호) }
// 정차 시간: 정류장마다 다를 수 있다 (중간역은 짧게). 순방향은 0..n-2, 역방향은 n-1..1 에서 정차한다.
const WAY_DWELL = 7;
function lineSched(line, spd, dwell, off) {
  const legs = line.at, n = legs.length, run = line.len / spd, dw = k => { const q = line.stops[k]; return q && q.way ? (railStClosed(q.id) ? 0 : WAY_DWELL) : dwell; };
  let fw = run, rv = run; for (let k = 0; k < n - 1; k++) { fw += dw(k); rv += dw(n - 1 - k); }
  const cyc = fw + rv;
  let t = ((S.time + off) % cyc + cyc) % cyc, dir = 1;
  if (t >= fw) { t -= fw; dir = -1; }
  const at = dir > 0 ? legs : legs.map(a => line.len - a).reverse();
  for (let k = 0; k < n - 1; k++) {
    const si = dir > 0 ? k : n - 1 - k, d = dw(si);
    if (t < d) return { s: dir > 0 ? at[k] : line.len - at[k], dir, stop: si, wait: d - t };
    t -= d; const seg = (at[k + 1] - at[k]) / spd;
    if (t < seg) { const s = at[k] + t * spd; return { s: dir > 0 ? s : line.len - s, dir, stop: -1, next: dir > 0 ? k + 1 : n - 2 - k, eta: seg - t }; }
    t -= seg;
  }
  return { s: dir > 0 ? line.len : 0, dir, stop: dir > 0 ? n - 1 : 0, wait: 0 };
}
function civTrains() { // 지금 운행 중인 열차 (노선 상태 반영)
  const out = [];
  for (const L of ATLAS.RAILS) {
    const q = S.civ.rail[L.id]; if (q.st === 'halted') continue;
    L.kinds.forEach((k, j) => {
      if (q.st === 'damaged' && k !== 'maint') return;
      const off = sectorHash(8000 + j, L.id.charCodeAt(2)) * 4000 + j * 977;
      const sc = lineSched(L, TRAIN_SPD * (k === 'cargo' ? 0.8 : k === 'maint' ? 0.6 : 1), TRAIN_DWELL, off);
      if (q.st === 'damaged') { const cut = q.dmg * L.len; if (sc.s > cut - 300) sc.s = cut - 300; } // 정비 열차는 파손 지점까지만
      out.push({ id: L.id + ':' + k, line: L, k, ...sc });
    });
  }
  return out;
}
function civShips() {
  const out = [];
  for (const W of ATLAS.SEAWAYS) W.kinds.forEach((k, j) => {
    const off = sectorHash(8500 + j, W.id.charCodeAt(1)) * 9000 + j * 1733;
    out.push({ id: W.id + ':' + k, line: W, k, ...lineSched(W, SHIP_SPD * (k === 'cargo' ? 0.75 : 1), SHIP_DWELL, off) });
  });
  return out;
}
// ---------- 가까운 도시 · 주민 (LOCAL SIM) ----------
function civPierCity(x, y) { for (const c of ATLAS.CITIES) { if (!c.port || Math.abs(c.x - x) > 15000 || Math.abs(c.y - y) > 15000) continue; const L = civLayout(c); if (L.pierEnd && d2(x, y, L.pierEnd.x, L.pierEnd.y) < 500 * 500) return c; } return null; }
function civNearCity(x, y, pad) { for (const c of ATLAS.CITIES) if (d2(x, y, c.x, c.y) < (c.r + (pad || 0)) ** 2) return c; return null; }
function civLocal(dt) {
  if (G.dg || G.ib || G.up) return;
  const P = pWorld(), c = civNearCity(P.x, P.y, 2500);
  if (!c) { if (G.civN) G.civN = null; return; }
  const q = civCity(c.id);
  if (!q.known || (G.civN && G.civN.c !== c)) { if (!q.known) { q.known = 1; S.atlasKnown = S.atlasKnown || {}; S.atlasKnown[c.id] = 1; logEvent(`도시 발견: ${c.name} — ${c.desc}`, 'good'); radio('lumen', `${c.name}. 인구 약 ${c.pop.toLocaleString()}명, 현재 상태 「${CIV_ST_NAME[q.st]}」. 시설을 이용할 수 있습니다.`); } }
  if (!G.civN || G.civN.c !== c) {
    const L = civLayout(c), rng = mulberry32(c.k * 131 + 7), n = clamp(Math.round(c.pop / 700), 8, 28), list = [];
    q.visits++;
    for (let k = 0; k < n; k++) { const p = L.nodes[(rng() * L.nodes.length) | 0], guard = k < 3 + (q.sec > 50 ? 2 : 0); list.push({ id: 300 + c.k * 40 + k, x: p.x + rand(-40, 40), y: p.y + rand(-40, 40), tx: p.x, ty: p.y, guard, face: 0, cd: 0, wait: rng() * 3 }); }
    G.civN = { c, list };
  }
  const L = civLayout(c), hostile = [];
  for (const n of G.civN.list) {
    // 경비대: 가까운 적을 쏜다 (도시 방어 — 실제 피해)
    if (n.guard) {
      n.cd -= dt;
      if (n.cd <= 0) { n.cd = 0.9; const es = queryEnemies(n.x, n.y, 520, hostile).filter(e => !e.dead && !e.air && e.type !== 'nest' && d2(e.x, e.y, n.x, n.y) < 520 * 520); if (es.length) { const e = es[0], a = Math.atan2(e.y - n.y, e.x - n.x); n.face = a; proj({ kind: 'bullet', x: n.x, y: n.y - 10, vx: Math.cos(a) * 950, vy: Math.sin(a) * 950, r: 4, dmg: 14, elem: 'phys', src: 's', life: 0.6 }); n.shoot = 0.15; continue; } }
    }
    n.shoot = Math.max(0, (n.shoot || 0) - dt);
    if (n.wait > 0) { n.wait -= dt; n.mv = false; continue; }
    const dx = n.tx - n.x, dy = n.ty - n.y, d = Math.hypot(dx, dy);
    if (d < 20) { const near = L.nodes.filter(p => d2(p.x, p.y, n.x, n.y) < 520 * 520 && d2(p.x, p.y, n.x, n.y) > 60 * 60); const p = near.length ? near[(Math.random() * near.length) | 0] : L.nodes[(Math.random() * L.nodes.length) | 0]; n.tx = p.x + rand(-30, 30); n.ty = p.y + rand(-30, 30); n.wait = Math.random() < 0.4 ? 1 + Math.random() * 4 : 0; continue; }
    const sp = (n.guard ? 70 : 55) * dt; n.x += dx / d * sp; n.y += dy / d * sp; n.face = Math.atan2(dy, dx); n.mv = true;
  }
}
// ---------- 상호작용 ----------
function civInteracts(cand) {
  if (G.ride) { civRideInteract(cand); return; }
  const P = S.player, c = civNearCity(P.x, P.y, 1500) || civPierCity(P.x, P.y);
  // 손상 구간 수리 (어느 도시 밖이든)
  // 역 매표 창구 (도시 역 · 단독 역 모두)
  for (const st of railStations()) if (!railStClosed(st.id) && Math.abs(st.x - P.x) < 1600 && Math.abs(st.y - P.y) < 1600 && Math.abs(st.kiosk.x - P.x) < 400 && Math.abs(st.kiosk.y - P.y) < 400) cand(st.kiosk.x, st.kiosk.y, 220, `[F] ${st.name} — 승차권 · 바로 출발`, () => openPanel('civ', { c: st.city ? st.city.id : null, st: st.id, f: 'station' }));
  for (const L of ATLAS.RAILS) { const q = S.civ.rail[L.id]; if (q.st !== 'damaged') continue; const p = ATLAS.pointAt(L, q.dmg * L.len); if (d2(p.x, p.y, P.x, P.y) < 300 * 300) cand(p.x, p.y, 260, `[F] ${L.name} 파손 구간 복구 (유지 · 고철 120 · 합금 2)`, () => { if (S.scrap < 120 || (S.res.alloy || 0) < 2) return notify('고철 120 · 합금 2 가 필요하다.', 'warn'); startChannel(4, '선로 복구 중…', () => { S.scrap -= 120; S.res.alloy -= 2; civRepairLine(L, false); saveGame(true); }); }, true); }
  if (!c) return;
  const L = civLayout(c), q = civCity(c.id);
  for (const f of L.fac) cand(f.x, f.y, 110, `[F] ${c.name} ${CIV_FAC[f.k].name}`, () => openPanel('civ', { c: c.id, f: f.k }));
  // 역 (도시 중심 광장)
  if (L.board) cand(L.pierEnd.x, L.pierEnd.y, 200, `[F] ${c.name} 부두 — 출항 시간 · 승선`, () => openPanel('civ', { c: c.id, f: 'dock' }));
}
// 정류장 정보: 이 도시에 서는 열차 · 배와 도착 예정
function civStopInfo(c, sea) {
  const out = [], list = sea ? civShips() : civTrains();
  for (const t of list) {
    const k = t.line.stops.findIndex(s => s.id === c.id); if (k < 0) continue;
    const here = t.stop === k;
    // 도착까지 남은 시간 (시간표를 앞으로 굴려 찾는다 — 최대 한 주기)
    let eta = 0;
    if (!here) { const spd = sea ? SHIP_SPD : TRAIN_SPD; eta = Math.abs(t.line.at[k] - t.s) / (spd * (t.k === 'cargo' ? 0.8 : t.k === 'maint' ? 0.6 : 1)); if ((t.dir > 0 && t.line.at[k] < t.s) || (t.dir < 0 && t.line.at[k] > t.s)) eta += (t.dir > 0 ? (t.line.len - t.s) + (t.line.len - t.line.at[k]) : t.s + t.line.at[k]) / (sea ? SHIP_SPD : TRAIN_SPD) - Math.abs(t.line.at[k] - t.s) / (sea ? SHIP_SPD : TRAIN_SPD); eta += (sea ? SHIP_DWELL : TRAIN_DWELL) * 1.5; }
    const nextStop = here ? (t.dir > 0 ? (k < t.line.stops.length - 1 ? t.line.stops[k + 1] : t.line.stops[k - 1]) : (k > 0 ? t.line.stops[k - 1] : t.line.stops[k + 1])) : null;
    out.push({ t, k, here, eta: Math.round(eta), wait: here ? Math.round(t.wait) : 0, to: nextStop });
  }
  return out.sort((a, b) => (b.here - a.here) || a.eta - b.eta);
}
function civPanelHtml(d) {
  if (d.st && !d.c) return railStationPanelHtml(d.st);
  const c = ATLAS.CITIES.find(q => q.id === d.c), q = civCity(c.id), f = d.f, links = civLinks(c);
  if (f === 'carrier') return carrierPanelHtml(c);
  let h = `<h3>${c.name} — ${f === 'station' ? '역' : f === 'dock' ? '부두' : CIV_FAC[f].name}</h3><p class="dsc">${c.desc}</p>
    <div class="row"><span>상태</span><b style="color:${CIV_ST_COL[q.st]}">${CIV_ST_NAME[q.st]}</b></div>
    <div class="row"><span>보급 · 치안</span><b>${Math.round(q.sup)} · ${Math.round(q.sec)}</b></div>`;
  const crisis = q.st === 'crisis', mul = crisis ? 1.6 : q.st === 'isolated' ? 1.35 : q.st === 'alert' ? 1.15 : 1;
  if (f === 'hq') {
    h += `<div class="row"><span>인구</span><b>${c.pop.toLocaleString()}</b></div><div class="row"><span>특산</span><b>${c.spec}</b></div>
      <div class="row"><span>운행 중 연결</span><b>${links.map(l => l.name).join(', ') || '없음 (고립)'}</b></div><h4>물자 요청</h4>`;
    const r = civRequest(c);
    h += r ? `<p>${RES[r.k].name} ${r.n}개를 보내 주면 고철 ${r.rew}을 지급한다. (보급 +${r.sup})</p><button class="btn" data-act="civ:req" data-v="${c.id}" ${(S.res[r.k] || 0) >= r.n ? '' : 'disabled'}>${RES[r.k].name} ${r.n} 납품 (보유 ${Math.floor(S.res[r.k] || 0)})</button>` : '<p class="dsc">지금은 요청이 없다.</p>';
  } else if (f === 'market' || f === 'greenhouse') {
    h += `<p class="dsc">가격은 도시 상태를 따른다${mul > 1 ? ` (현재 ×${mul})` : ''}. 이 도시 특산 자원은 싸다.</p><table class="ctab"><tr><th>자원</th><th>보유</th><th>구매</th><th>판매</th></tr>`;
    for (const k of RES_ORDER) { const p = civPrice(c, k); h += `<tr><td><b style="color:${RES[k].col}">${RES[k].name}</b></td><td>${Math.floor(S.res[k] || 0)}</td><td><button class="btn sm" data-act="civ:buy" data-v="${c.id}|${k}" ${S.scrap >= p.buy ? '' : 'disabled'}>1개 ${p.buy}</button></td><td><button class="btn sm" data-act="civ:sell" data-v="${c.id}|${k}" ${(S.res[k] || 0) >= 1 ? '' : 'disabled'}>1개 +${p.sell}</button></td></tr>`; }
    h += '</table>';
  } else if (f === 'hospital') {
    const cost = crisis ? 0 : q.st === 'stable' ? 0 : 25;
    h += `<p>${crisis ? '의료 물자가 바닥났다 — 생체 시료 1개를 내면 치료해 준다.' : `치료${cost ? ` (고철 ${cost})` : ' (무료)'} — 지휘관 체력 · 부상 동료 회복.`}</p><button class="btn" data-act="civ:heal" data-v="${c.id}">치료받기</button>`;
  } else if (f === 'guard') {
    h += `<p>${q.sec < 60 ? '외곽에 군락이 몰려 있다. 방위대와 함께 막아 주면 치안이 크게 오른다.' : '치안 양호. 방위대가 순찰 중이다.'}</p><button class="btn" data-act="civ:defend" data-v="${c.id}" ${q.sec < 60 && !G.civDef ? '' : 'disabled'}>방위 지원 (군락 무리 출현)</button>`;
  } else if (f === 'power') {
    h += crisis || q.sup < 40 ? `<p>발전 설비가 멈추기 직전이다.</p><button class="btn" data-act="civ:power" data-v="${c.id}" ${(S.res.alloy || 0) >= 2 ? '' : 'disabled'}>설비 수리 (합금 2) — 보급 +15 · 치안 +10</button>` : '<p class="dsc">발전소 정상 가동 중.</p>';
  } else if (f === 'factory') {
    h += `<p>고철을 맡기면 합금으로 제련해 준다.</p><button class="btn" data-act="civ:smelt" data-v="${c.id}" ${S.scrap >= Math.round(55 * mul) ? '' : 'disabled'}>고철 ${Math.round(55 * mul)} → 합금 1</button>`;
  } else if (f === 'warehouse') {
    const cg = S.civ.cargo;
    if (cg && cg.to === c.id) h += `<p>화물 「${cg.name}」 도착 확인.</p><button class="btn" data-act="civ:deliver" data-v="${c.id}">화물 인도 — 고철 ${cg.rew}</button>`;
    else if (cg) h += `<p class="dsc">운송 중인 화물: ${cg.name} → ${ATLAS.CITIES.find(x => x.id === cg.to).name}</p>`;
    else { const dst = civCargoDest(c); h += dst ? `<p>${dst.name}(으)로 가는 화물이 있다. 열차 · 배로 옮겨도 된다.</p><button class="btn" data-act="civ:cargo" data-v="${c.id}|${dst.id}">화물 맡기 (${dst.name}, 보수 고철 ${civCargoRew(c, dst)})</button>` : '<p class="dsc">보낼 화물이 없다.</p>'; }
  } else if (f === 'lab') {
    h += `<p>도시 관측 자료와 교환 — 주변 지역의 지형 · 도시 위치를 지도에 기록한다.</p><button class="btn" data-act="civ:survey" data-v="${c.id}" ${S.scrap >= 40 ? '' : 'disabled'}>관측 자료 받기 (고철 40)</button>`;
  } else if (f === 'station' || f === 'dock') {
    const sea = f === 'dock';
    if (sea) { const ds = seaDests(c.id); h += `<h4>바로 출항 <small>대기 · 운임 없음 · 한 항해 최대 2분</small></h4>` + (ds.length ? ds.map(o => `<button class="btn" data-act="civ:sail" data-v="${o.W.id}|${o.a}|${o.b}">⛴ ${esc(o.name)} — ${esc(o.W.name)} · 약 ${o.t}초</button>`).join('') : '<p class="dsc">이 부두에서 떠나는 여객 항로가 없다.</p>'); }
    else h += civStationRows(c, sea);
    if (!sea && railStationAt(c.id)) h += railTripHtml(c.id);
    if (sea && c.port) h += deepDockHtml(c);
    if (sea && c.dockB) h += `<p class="dsc">바스티온 전용 부두 — 요새는 일반 여객선 · 화물선에 실을 수 없다 (바스티온 캐리어: 3단계 작업).</p>`;
    h += sea ? `<p class="dsc">고르면 바로 배가 떠나 항로를 따라 실제로 이동하고, 도착 항구 부두에서 내린다. 항해 중 [F] 선실로 들어가기 · [Enter] 도착까지 건너뛰기.</p>` : `<p class="dsc">목적지를 골라 승차권을 사면 바로 열차가 서고 타는 즉시 출발한다.</p>`;
  }
  return h;
}
// 단독 역 (도시 밖): 시간표 · 탑승만
function railStationPanelHtml(id) {
  const st = railStationAt(id); if (!st) return '<p>역 정보 없음</p>';
  let h = `<h3>${st.name}</h3><p class="dsc">${st.lines.map(l => l.L.name).join(' · ')} 정차역</p>`;
  h += civStationRows({ id: st.id }, false);
  h += railTripHtml(st.id);
  return h + `<p class="dsc">목적지를 골라 승차권을 사면 바로 열차가 서고, 타는 즉시 출발해 선로를 따라 실제로 이동한다. 목적지 · 환승역에서 자동으로 내리고, 환승도 기다리지 않는다.</p>`;
}
function civStationRows(c, sea) {
  let h = '';
  const info = sea ? civStopInfo(c, sea) : []; // 열차는 시간표 · 대기 없음 — 승차권을 사면 바로 탄다
  for (const r of info) {
    const nm = (sea ? SHIP_KIND : TRAIN_KIND)[r.t.k].name, pax = r.t.k === 'pax' || (sea && r.t.k !== 'cargo') || r.t.k === 'mil';
    h += `<div class="row"><span>${r.t.line.name} · ${nm}</span><b>${r.here ? `정차 중 — ${r.wait}초 뒤 출발 (${r.to ? r.to.name + ' 방면' : ''})` : `도착까지 약 ${r.eta}초`}</b></div>`;
    if (r.here && pax) h += `<button class="btn" data-act="civ:board" data-v="${r.t.id}">${nm} 탑승 → ${r.to ? r.to.name : ''}</button>`;
  }
  if (!sea) for (const R of ATLAS.RAILS.filter(R => R.stops.some(s => s.id === c.id))) { const st = S.civ.rail[R.id]; if (st.st !== 'ok') h += `<p class="dsc" style="color:#ff9a4a">${R.name}: ${st.st === 'halted' ? '운행 중지' : '손상'} — ${st.why}${st.st === 'damaged' ? ` (복구 ${Math.round(st.rep)}% · 파손 구간을 직접 고칠 수 있다)` : ''}</p>`; }
  return h;
}
function civPrice(c, k) { const q = civCity(c.id), mul = q.st === 'crisis' ? 1.6 : q.st === 'isolated' ? 1.35 : q.st === 'alert' ? 1.15 : 1, spec = c.res && c.res[k] ? 0.75 : 1; return { buy: Math.round(RES_PRICE[k][0] * mul * spec * regBuyMul(c.id)), sell: perkSell(Math.round(RES_PRICE[k][1] * (q.st === 'crisis' ? 1.4 : 1) * (spec < 1 ? 0.8 : 1.1))) }; }
function civRequest(c) {
  const q = civCity(c.id); if (q.st === 'stable') return null;
  let r = S.civ.req[c.id]; if (r) return r;
  const k = RES_ORDER[(c.k + Math.floor(S.time / 600)) % RES_ORDER.length];
  return (S.civ.req[c.id] = { k, n: q.st === 'crisis' ? 4 : 3, rew: q.st === 'crisis' ? 160 : 100, sup: q.st === 'crisis' ? 30 : 20 });
}
function civCargoDest(c) { const ok = ATLAS.CITIES.filter(x => x !== c && (ATLAS.RAILS.some(L => S.civ.rail[L.id].st === 'ok' && L.stops.some(s => s.id === c.id) && L.stops.some(s => s.id === x.id)) || (c.port && x.port && ATLAS.SEAWAYS.some(W => W.stops.some(s => s.id === c.id) && W.stops.some(s => s.id === x.id))))); return ok.length ? ok[(Math.floor(S.time / 300) + c.k) % ok.length] : null; }
function civCargoRew(a, b) { return Math.round(60 + Math.hypot(a.x - b.x, a.y - b.y) / 2500); }
function civAct(act, v) {
  if (act.startsWith('veh')) return vehAct(act);
  if (act.startsWith('deep')) return deepAct(act, v);
  if (act === 'arcShield') return arcShieldUse();
  if (act === 'tripBuy') { const [a, b] = v.split('|'); railTripBuy(a, b); renderPanel(); return; }
  if (act === 'tripCancel') { railTripCancel(); renderPanel(); return; }
  if (act === 'tripWait') { G.tripWait = G.tripWait ? 0 : 1; renderPanel(); return; }
  if (act === 'carrierGo') { const [a, b] = v.split('|'); carrierStart(ATLAS.CITIES.find(c => c.id === a), ATLAS.CITIES.find(c => c.id === b)); closePanel(); return; }
  if (act === 'carrierCall') { const sp = carrierSpot(ATLAS.CITIES.find(c => c.id === v)); if (orderFortress(sp.land.x, sp.land.y)) notify('요새가 전용 부두로 이동한다.', 'info'); closePanel(); return; }
  const [cid, arg] = String(v).split('|'), c = ATLAS.CITIES.find(q => q.id === cid), q = c && civCity(c.id);
  if (act === 'buy') { const p = civPrice(c, arg); if (S.scrap < p.buy) return; S.scrap -= p.buy; S.res[arg] = (S.res[arg] || 0) + 1; q.sup = Math.max(0, q.sup - 0.5); }
  else if (act === 'sell') { if ((S.res[arg] || 0) < 1) return; const p = civPrice(c, arg); S.res[arg] -= 1; S.scrap += p.sell; q.sup = Math.min(100, q.sup + 1); }
  else if (act === 'req') { const r = civRequest(c); if (!r || (S.res[r.k] || 0) < r.n) return; S.res[r.k] -= r.n; S.scrap += r.rew; q.sup = Math.min(100, q.sup + r.sup); delete S.civ.req[c.id]; arcHook('req'); logEvent(`${c.name} 물자 요청 완료 — 고철 +${r.rew}`, 'good'); civUpdateState(c); }
  else if (act === 'heal') {
    const P = S.player, crisis = q.st === 'crisis', cost = crisis ? 0 : q.st === 'stable' ? 0 : 25;
    if (crisis) { if ((S.res.bio || 0) < 1) return notify('생체 시료 1개가 필요하다.', 'warn'); S.res.bio -= 1; } else { if (S.scrap < cost) return notify('고철이 부족하다.', 'warn'); S.scrap -= cost; }
    P.hp = G.ps.maxhp; P._poison = 0; for (const r of S.colony.residents) if ((r.state === 'injured' || r.state === 'healing') && (r.comp || r.escort)) { r.hp = 100; r.state = 'idle'; }
    notify(`${c.name} 병원에서 치료를 받았다.`, 'good'); SFX.play('level');
  }
  else if (act === 'defend') { civStartDefense(c); closePanel(); return; }
  else if (act === 'power') { if ((S.res.alloy || 0) < 2) return; S.res.alloy -= 2; q.sup = Math.min(100, q.sup + 15); q.sec = Math.min(100, q.sec + 10); logEvent(`${c.name} 발전소 수리 — 보급 · 치안 회복`, 'good'); civUpdateState(c); }
  else if (act === 'smelt') { const mul = q.st === 'crisis' ? 1.6 : q.st === 'isolated' ? 1.35 : q.st === 'alert' ? 1.15 : 1, p = Math.round(55 * mul); if (S.scrap < p) return; S.scrap -= p; S.res.alloy = (S.res.alloy || 0) + 1; }
  else if (act === 'cargo') { const d = ATLAS.CITIES.find(x => x.id === arg); S.civ.cargo = { from: c.id, to: d.id, name: `${c.spec.split(' · ')[0]} 상자`, rew: civCargoRew(c, d) }; logEvent(`화물 인수: ${c.name} → ${d.name}`, 'info'); }
  else if (act === 'deliver') { const cg = S.civ.cargo; if (!cg || cg.to !== c.id) return; S.scrap += cg.rew; q.sup = Math.min(100, q.sup + 8); const fq = civCity(cg.from); if (fq) fq.sup = Math.min(100, fq.sup + 4); S.civ.cargo = null; logEvent(`화물 인도 완료 (${c.name}) — 고철 +${cg.rew}`, 'good'); civUpdateState(c); }
  else if (act === 'survey') { if (S.scrap < 40) return; S.scrap -= 40; for (let a = 0; a < 24; a++) for (let r = 0; r <= 24000; r += 3000) { const x = c.x + Math.cos(a / 24 * TAU) * r, y = c.y + Math.sin(a / 24 * TAU) * r; if (x > 0 && y > 0 && x < WORLD && y < WORLD) revealSector(sectorIdx(x, y)); } S.atlasKnown = S.atlasKnown || {}; for (const o of ATLAS.CITIES) if (ATLAS.contAt(o.x, o.y) === ATLAS.contAt(c.x, c.y)) S.atlasKnown[o.id] = 1; G.fogWDirty = true; fogWinRedraw(); logEvent(`${c.name} 연구소 관측 자료: 주변 지형과 같은 대륙의 도시 위치를 지도에 기록했다.`, 'good'); }
  else if (act === 'sail') { if (G.ride) return; const [wid, a, b] = v.split('|'), W = ATLAS.SEAWAYS.find(x => x.id === wid); if (W) civSail(W, +a, +b); closePanel(); return; }
  else if (act === 'board') { const t = civTrains().concat(civShips()).find(x => x.id === v); if (t) civBoard(t); closePanel(); return; }
  saveGame(true); renderPanel();
}
// 방위 지원: 도시 바깥에서 군락 무리가 몰려온다 → 다 잡으면 치안 +35
function civStartDefense(c) {
  const a = Math.random() * TAU, x = c.x + Math.cos(a) * (c.r + 900), y = c.y + Math.sin(a) * (c.r + 900), list = [];
  const th = (ATLAS.REGIONS.find(r => r.id === c.reg) || { th: 30 }).th;
  for (let k = 0; k < 9 + (th / 8 | 0); k++) { const e = spawnEnemy(k % 4 === 3 ? 'brute' : k % 3 === 2 ? 'spitter' : 'swarm', x + rand(-200, 200), y + rand(-200, 200), th, false); if (e) { e._civT = { x: c.x, y: c.y }; list.push(e); } }
  G.civDef = { c, list, t: 180 }; notify(`${c.name} 방위 지원 — 군락 무리 출현 (지도 · 화면 가장자리 표시)`, 'warn'); trackTarget(x, y, `${c.name} 방위`, false);
}
function civDefenseTick(dt) {
  const D = G.civDef; if (!D) return;
  D.t -= dt; const live = D.list.filter(e => !e.dead && G.enemies.includes(e));
  if (!live.length) { const q = civCity(D.c.id); q.sec = Math.min(100, q.sec + 35); S.scrap += 60; logEvent(`${D.c.name} 방위 성공 — 치안 +35 · 고철 +60`, 'good'); G.civDef = null; civUpdateState(D.c); saveGame(true); }
  else if (D.t <= 0) { logEvent(`${D.c.name} 방위 지원 시간 초과 — 남은 무리는 흩어졌다`, 'warn'); G.civDef = null; }
}
// ---------- 탑승 ----------
function civBoard(t) {
  const sea = !!t.line.stops[0] && ATLAS.SEAWAYS.includes(t.line);
  vehPark(); S.civ.ride = G.ride = { id: t.id, sea, line: t.line.id, k: t.k, ev: 40 + Math.random() * 30, storm: 0, start: S.time };
  const P = S.player; P._iframe = 2; SFX.play('dash');
  for (const r of compActive ? compActive() : []) r._ride = true;
  logEvent(`${t.line.name} ${(sea ? SHIP_KIND : TRAIN_KIND)[t.k].name} 탑승`, 'info');
}
function civRideVehicle() {
  const R = G.ride; if (!R) return null;
  if (R.ch) { const W = (R.sea ? ATLAS.SEAWAYS : ATLAS.RAILS).find(x => x.id === R.line); if (!W) return null; const c = R.ch, dir = c.s1 >= c.s0 ? 1 : -1, p = Math.min(c.p, c.d), done = c.p >= c.d; return { id: 'charter', line: W, k: 'pax', s: c.s0 + dir * p, dir, stop: done ? c.b : -1, next: c.b, eta: (c.d - p) / c.spd, wait: 0 }; }
  return (R.sea ? civShips() : civTrains()).find(x => x.id === R.id) || null; }
function civRidePos() {
  const t = civRideVehicle(); if (!t) return null;
  if (!G.ride.sea) { const p = railTrainPt(t, railCarS(t, 1)); return { x: p.x, y: p.y, a: p.a, t }; } // 열차: 둘째 칸(전망 객차) 좌석
  const p = ATLAS.pointAt(t.line, t.s); return { x: p.x, y: p.y, a: p.a + (t.dir < 0 ? Math.PI : 0), t };
}
function civRideInteract(cand) {
  const t = civRideVehicle(), P = S.player; if (!t) return;
  if (G.ride.rescue) { cand(P.x, P.y, 999, `[F] 구명정 구조 (${Math.ceil(G.ride.rescue.t)}초)`, () => { G.ride.rescue = null; const r = addResident(null, null, null, true); logEvent(`해상 구조: ${r.name} (${JOBS[r.job].name}) — 요새로 합류했다`, 'good'); SFX.play('level'); }); return; }
  if (t.stop >= 0) cand(P.x, P.y, 999, `[F] ${t.line.stops[t.stop].name}에서 내리기 (${Math.ceil(t.wait)}초 뒤 출발)`, () => civAlight(t.line.stops[t.stop]));
  else if (!G.ride.sea) cand(P.x, P.y, 999, `[F] 객차 안으로 들어가기 (식당 · 작업칸 · 오락칸 · 정비칸)`, () => cabEnter('train'));
  else cand(P.x, P.y, 999, `[F] 선실로 들어가기 (라운지 · 식당 · 작업실 · 조타실 · 갑판 낚시)`, () => cabEnter('ship'));
}
// 건너뛰기 (2026-12-23 c5, 빠른 진행 ×3 대체): 남은 구간을 바로 지나 도착한다. 남은 시간만큼 세계 시간과 이동 중 생산도 함께 흐른다.
function civSkipLeg() {
  const R = G.ride, t = civRideVehicle(); if (!t) return 0;
  let left = 0;
  if (R.ch) { left = Math.max(0, R.ch.d - R.ch.p) / R.ch.spd; R.ch.p = R.ch.d; }
  else if (t.stop < 0) left = Math.max(0, t.eta) + 0.2; // 시간표대로 다니는 배: 다음 정류장까지
  S.time += left; R.storm = 0; R.rescue = null; if (typeof cabProdTick === 'function') cabProdTick(left);
  return left;
}
function civSkipOk() {
  if (S.fortress.carrier && G.carrierRide) return S.fortress.carrier.phase !== 'unload';
  const R = G.ride; if (!R) return false; const t = civRideVehicle(); return !!t && t.stop < 0;
}
function civSkip() {
  if (!civSkipOk() || G.cabGame) return;
  const P = S.player; if (G.enemies.some(e => !e.dead && d2(e.x, e.y, P.x, P.y) < 700 * 700)) return notify('습격받는 중에는 건너뛸 수 없다 — 먼저 물리쳐라.', 'warn');
  if (G.panel) closePanel(); G.skipFx = 0.7; SFX.play('dash');
  if (!G.ride) return carrierSkip();
  G.tripSkip = S.civ.trip ? 1 : 0; const n = civSkipLeg(); notify(`도착까지 건너뛰었다 (약 ${Math.ceil(n)}초 경과)`, 'info');
}
// 탑승 중 화면 아래 [건너뛰기] 단추 · 화면 전환 어둠
function civSkipUi() {
  let b = $('rideskip'); if (!b) { b = document.createElement('button'); b.id = 'rideskip'; b.className = 'btn'; b.textContent = '⏭ 도착까지 건너뛰기 [Enter]'; b.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);bottom:300px;z-index:30;display:none'; b.onclick = () => { b.blur(); civSkip(); }; document.body.appendChild(b); }
  const on = civSkipOk() && !G.panel && !G.cabGame && !anyModal() && !G.invOpen && !G.armOpen && !G.craftOpen; const at = G.cab ? 'cab' : 'out'; if (b._at !== at) { b._at = at; b.style.top = G.cab ? '136px' : 'auto'; b.style.bottom = G.cab ? 'auto' : '300px'; }
  if (b._on !== on) { b._on = on; b.style.display = on ? 'block' : 'none'; }
}
function civAlight(stop) {
  const R = G.ride; if (!R) return;
  const P = S.player, c = ATLAS.CITIES.find(x => x.id === stop.id);
  const rst = !R.sea && railStationAt(stop.id); let p = rst ? { x: rst.kiosk.x, y: rst.kiosk.y } : { x: stop.x, y: stop.y + 160 };
  if (R.sea && c) { const L = civLayout(c); if (L.board) p = { x: L.pierEnd.x, y: L.pierEnd.y }; }
  if (ATLAS.water(p.x, p.y)) p = nearestDry(p.x, p.y) || p;
  P.x = p.x; P.y = p.y; P._lx = undefined; P._iframe = 1.5;
  for (const r of compActive ? compActive() : []) { r._ride = false; r._x = P.x + rand(-60, 60); r._y = P.y + rand(30, 70); }
  logEvent(`${stop.name} 하차`, 'info'); G.cab = null; cabParcelCheck(stop.id); if (S.civ.coffee) { S.civ.coffee = 0; P._hasteT = 90; } if (S.civ.sharp) { S.civ.sharp = 0; P._sharpT = 120; }
  S.civ.ride = G.ride = null; navCheckWindow(); OW.t = 0; saveGame(true);
}
// 탑승 중 매 프레임: 이동 · 종점 하차 · 항해 사건
function civRideTick(dt) {
  const R = G.ride; if (!R) return;
  const t = civRideVehicle(); if (!t) { const P = S.player; const p = nearestDry(P.x, P.y) || P; P.x = p.x; P.y = p.y; S.civ.ride = G.ride = null; notify('운행이 중단되어 가까운 곳에 내렸다.', 'warn'); return; }
  if (R.ch) { R.ch.p += dt * R.ch.spd * (R.storm > 0 ? 0.6 : 1); if (t.stop >= 0 && !R.trip) { civAlight(t.line.stops[t.stop]); return; } } // 바로 출항한 배: 도착하면 내린다 (승차권 구간은 civTripTick 이)
  const end = !R.ch && (t.stop === 0 || t.stop === t.line.stops.length - 1);
  if (end && !R.trip && S.time - R.start > (R.sea ? SHIP_DWELL : TRAIN_DWELL) + 5) { civAlight(t.line.stops[t.stop]); return; } // 종점 도착 (승차권 승차는 civTripTick 이 내린다)
  if (R.sea && t.stop < 0) { // 항해 사건
    R.storm = Math.max(0, R.storm - dt);
    R.ev -= dt; if (R.ev <= 0) { R.ev = 45 + Math.random() * 40; civVoyageEvent(t); }
  }
  if (R.rescue) { R.rescue.t -= dt; if (R.rescue.t <= 0) R.rescue = null; }
}
function civVoyageEvent(t) {
  const P = S.player, R = G.ride, r = R.ch ? 0.3 + Math.random() * 0.7 : Math.random(), th = ATLAS.depth(P.x, P.y) > 800 ? 1.3 : 1;
  if (r < 0.3) { R.storm = 25; notify('폭풍 — 배가 느려졌다 (25초)', 'warn'); G.flash = 0.3; }
  else if (r < 0.55) { const n = 3 + (Math.random() * 3 * th | 0); for (let k = 0; k < n; k++) spawnEnemy('flyer', P.x + rand(-500, 500), P.y + rand(-500, 500), 30, false); notify('해상 습격! 비행 군락이 갑판에 내려앉는다', 'warn'); P._iframe = 0; }
  else if (r < 0.75) { R.rescue = { t: G.cab ? 25 : 12 }; notify(G.cab ? '조난 신호 — 표류하는 구명정 발견! 25초 안에 밖으로 나가 [F] 로 구조' : '조난 신호 — 표류하는 구명정 발견! [F] 로 12초 안에 구조', 'info'); }
  else { const n = 40 + (Math.random() * 60 | 0); S.scrap += n; const k = RES_ORDER[(Math.random() * RES_ORDER.length) | 0]; S.res[k] = (S.res[k] || 0) + 1; logEvent(`난파선 잔해 인양 — 고철 +${n}, ${RES[k].name} +1`, 'good'); }
}
// ---------- 그리기 ----------
// 항구 (2026-12-22c1): 콘크리트 안벽 · 잔교(계선주 · 방현재 · 조명) · T자 접안 머리 · 컨테이너 야적장 · 갠트리 크레인 · 방파제와 등대(오른쪽 빨강 · 왼쪽 하양) · 정박한 어선
function civDrawPort(c, C, L) {
  const ax = L.board.x, ay = L.board.y, bx = L.pierEnd.x, by = L.pierEnd.y, ang = Math.atan2(by - ay, bx - ax), len = Math.hypot(bx - ax, by - ay), r = mulberry32(0x9017 + C.k * 31);
  const ca = Math.cos(ang), sa = Math.sin(ang), wet = (u, v) => ATLAS.water(ax + ca * u - sa * v, ay + sa * u + ca * v); // 지역 좌표 → 실제 물인가
  if (!L.portWet) { L.portWet = {}; L.portWetN = {}; for (const sd of [1, -1]) { let last = -1, n = 0; for (let x = 140; x < len + 300; x += 34) if (wet(x, sd * 560)) { last = x; n++; } L.portWet[sd] = last; L.portWetN[sd] = n; } }
  c.save(); c.translate(ax, ay); c.rotate(ang); // 이제 +x = 바다 쪽, y = 해안선 방향
  // 방파제 (테트라포드 줄) + 등대
  for (const sd of [1, -1]) { const off = sd * 560, end = L.portWet[sd]; if (end < 0 || L.portWetN[sd] < 8) continue; // 물 위에만 (육지 위 방파제 · 등대 없음)
    for (let x = 140; x <= end; x += 34) { if (!wet(x, off)) continue; c.fillStyle = '#6a6a66'; c.fillRect(x - 17, off - 50, 35, 100); c.fillStyle = '#8a8a84'; c.fillRect(x - 17, off - 34, 35, 68); c.fillStyle = '#9a9a92'; for (const q of [-44, 44]) { c.beginPath(); c.arc(x + (q > 0 ? 17 : 0), off + q, 15, 0, TAU); c.fill(); } }
    const lx = end; c.fillStyle = 'rgba(0,0,0,0.35)'; c.beginPath(); c.arc(lx + 10, off + 12, 40, 0, TAU); c.fill(); c.fillStyle = sd > 0 ? '#c83a2a' : '#f0f0ec'; c.beginPath(); c.arc(lx, off, 38, 0, TAU); c.fill(); c.fillStyle = sd > 0 ? '#f0f0ec' : '#c83a2a'; c.beginPath(); c.arc(lx, off, 22, 0, TAU); c.fill(); c.fillStyle = '#ffe680'; c.beginPath(); c.arc(lx, off, 9, 0, TAU); c.fill();
    c.globalAlpha = 0.18 + Math.sin(G.t * 2 + sd) * 0.1; c.fillStyle = '#ffe680'; c.beginPath(); c.arc(lx, off, 90, 0, TAU); c.fill(); c.globalAlpha = 1; }
  // 안벽 (해안 쪽 콘크리트 부두) + 컨테이너 야적장 + 크레인
  c.fillStyle = 'rgba(0,0,0,0.3)'; c.fillRect(-300, -720, 330, 1460); c.fillStyle = '#8c8a84'; c.fillRect(-320, -730, 340, 1460); c.fillStyle = '#a4a29a'; c.fillRect(-320, -730, 340, 14); c.fillStyle = '#d8b030'; c.fillRect(8, -730, 8, 1460);
  c.strokeStyle = 'rgba(0,0,0,0.12)'; c.lineWidth = 2; for (let y = -720; y < 730; y += 80) { c.beginPath(); c.moveTo(-320, y); c.lineTo(20, y); c.stroke(); }
  const cs = ['#a8402a', '#2a5a8a', '#3a7a4a', '#c88a2a', '#6a6e74', '#8a2a3a'];
  for (const y0 of [-680, 260]) for (let row = 0; row < 3; row++) for (let k = 0; k < 4; k++) { if (r() < 0.15) continue; const x = -300 + row * 64, y = y0 + k * 104; c.fillStyle = 'rgba(0,0,0,0.3)'; c.fillRect(x + 4, y + 5, 58, 98); c.fillStyle = cs[(r() * cs.length) | 0]; c.fillRect(x, y, 58, 98); c.fillStyle = 'rgba(0,0,0,0.2)'; for (let q = 4; q < 98; q += 9) c.fillRect(x + 3, y + q, 52, 3); }
  for (const y of [-300, 120]) { // 갠트리 크레인 (레일 위 다리 4 + 바다 쪽으로 뻗은 붐)
    c.strokeStyle = '#3a3a3a'; c.lineWidth = 4; for (const x of [-120, -40]) { c.beginPath(); c.moveTo(x, -730); c.lineTo(x, 730); c.stroke(); }
    c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(-120, y + 14, 260, 90); c.fillStyle = '#d8a020'; c.fillRect(-130, y, 24, 90); c.fillRect(-50, y, 24, 90); c.fillRect(-140, y + 30, 300, 26); c.fillStyle = '#b88a18'; c.fillRect(-140, y + 38, 300, 8); c.fillStyle = '#3a3a3a'; c.fillRect(60, y + 26, 40, 34); c.strokeStyle = '#222'; c.lineWidth = 2; c.beginPath(); c.moveTo(80, y + 60); c.lineTo(80, y + 90); c.stroke(); }
  // 잔교 (콘크리트, 양옆 방현재 · 계선주 · 조명)
  c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(0, -62, len + 20, 140); c.fillStyle = '#7e7c76'; c.fillRect(0, -70, len, 140); c.fillStyle = '#96948c'; c.fillRect(0, -70, len, 10);
  c.strokeStyle = 'rgba(0,0,0,0.15)'; c.lineWidth = 2; for (let x = 60; x < len; x += 60) { c.beginPath(); c.moveTo(x, -70); c.lineTo(x, 70); c.stroke(); }
  c.fillStyle = '#d8b030'; c.fillRect(0, -66, len, 5); c.fillRect(0, 61, len, 5);
  for (let x = 50; x < len - 20; x += 90) { c.fillStyle = '#1a1a1a'; for (const q of [-78, 70]) c.fillRect(x - 10, q, 20, 8); c.fillStyle = '#2a2a2a'; for (const q of [-56, 56]) { c.beginPath(); c.arc(x, q, 7, 0, TAU); c.fill(); } }
  for (let x = 120; x < len; x += 280) { c.fillStyle = '#4a4a4a'; c.fillRect(x - 4, -4, 8, 8); c.globalAlpha = 0.16; c.fillStyle = '#fff2b0'; c.beginPath(); c.arc(x, 0, 70, 0, TAU); c.fill(); c.globalAlpha = 1; }
  // T자 접안 머리
  c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(len - 110, -230, 240, 470); c.fillStyle = '#7e7c76'; c.fillRect(len - 120, -240, 240, 480); c.fillStyle = '#d8b030'; c.fillRect(len + 112, -240, 8, 480);
  c.fillStyle = '#1a1a1a'; for (let y = -220; y < 230; y += 70) c.fillRect(len + 120, y, 10, 26); c.fillStyle = '#2a2a2a'; for (let y = -200; y < 230; y += 100) { c.beginPath(); c.arc(len + 96, y, 9, 0, TAU); c.fill(); }
  // 정박한 어선 (잔교 양옆)
  for (let k = 0; k < 4; k++) { const x = 200 + k * (len - 360) / 3, sd = k % 2 ? 1 : -1, y = sd * 128; if (x > len - 150) break; if (!wet(x, y) || !wet(x - 70, y) || !wet(x + 60, y)) continue; c.save(); c.translate(x, y); c.fillStyle = 'rgba(0,0,0,0.3)'; c.beginPath(); c.ellipse(6, 8, 74, 26, 0, 0, TAU); c.fill(); c.fillStyle = k % 3 ? '#e8e4dc' : '#3a6a9a'; c.beginPath(); c.moveTo(-70, -20); c.lineTo(50, -20); c.quadraticCurveTo(80, 0, 50, 20); c.lineTo(-70, 20); c.closePath(); c.fill(); c.strokeStyle = '#2a2a2a'; c.lineWidth = 2; c.stroke(); c.fillStyle = '#c84a2a'; c.fillRect(-70, -20, 120, 5); c.fillStyle = '#5a6a7a'; c.fillRect(-40, -12, 36, 24); c.fillStyle = '#9ad0e8'; c.fillRect(-36, -8, 10, 16); c.restore(); }
  c.restore();
}
function civDrawGround(c, v) { // 도로 · 광장 · 부두 · 철로 (지면)
  if (G.dg || G.ib || G.up) return;
  for (const C of ATLAS.CITIES) {
    if (!C.port || !C.berth) continue; // 부두는 도시 중심에서 11 km 까지 떨어져 있다 — 도시가 아니라 부두 자리로 화면 안인지 본다
    const far = 1700; if (C.berth.x + far < v.x0 || C.berth.x - far > v.x1 || C.berth.y + far < v.y0 || C.berth.y - far > v.y1) continue;
    const L = civLayout(C);
    // 도시 도로는 지면 청크에 굽는다 (landuse.js luBake — 간선 도로와 한 도로로 이어진다)
    if (L.board) civDrawPort(c, C, L);
  }
  railDrawTracks(c, v); railDrawCrossings(c, v); railDrawStationsGround(c, v);
}
function civDraw(c, v) { // 건물 · 방벽 · 시설 표지 · 주민 · 열차 · 배
  if (G.dg || G.ib || G.up) return;
  const obs = OBST.grid.query((v.x0 + v.x1) / 2, (v.y0 + v.y1) / 2, Math.max(v.x1 - v.x0, v.y1 - v.y0) / 2 + 400, G.tmpCv || (G.tmpCv = []));
  for (const o of obs) {
    if (o.kind === 'cwall') { const w = o.cw; c.save(); c.translate(w.x, w.y); c.rotate(w.a); const W = w.w, H = w.h; c.fillStyle = 'rgba(0,0,0,0.4)'; c.fillRect(-W / 2 + 6, -H / 2 + 8, W, H); // 어두운 바닥에서도 성벽이 또렷하게: 그림자 · 테두리 · 흉벽
      c.fillStyle = '#57514a'; c.fillRect(-W / 2, -H / 2, W, H); c.fillStyle = '#6e675e'; c.fillRect(-W / 2 + 6, -H / 2 + 14, W - 12, H - 28); c.fillStyle = '#8a8276'; for (let k = -W / 2 + 4; k < W / 2 - 14; k += 30) { c.fillRect(k, -H / 2 + 2, 18, 10); c.fillRect(k, H / 2 - 12, 18, 10); }
      c.strokeStyle = '#1c1916'; c.lineWidth = 3; c.strokeRect(-W / 2, -H / 2, W, H); c.restore(); continue; }
    if (o.kind !== 'cbld') continue;
    const b = o.cb; if (b.x + b.w / 2 < v.x0 || b.x - b.w / 2 > v.x1 || b.y + b.h / 2 < v.y0 - 40 || b.y - b.h / 2 > v.y1) continue;
    const x = b.x - b.w / 2, y = b.y - b.h / 2;
    c.fillStyle = 'rgba(0,0,0,0.38)'; c.fillRect(x + 12, y + 16, b.w, b.h);
    c.fillStyle = b.roof; c.fillRect(x, y, b.w, b.h);
    c.fillStyle = 'rgba(255,255,255,0.08)'; c.fillRect(x, y, b.w, b.h * 0.18);
    c.strokeStyle = 'rgba(0,0,0,0.5)'; c.lineWidth = 3; c.strokeRect(x, y, b.w, b.h);
    c.fillStyle = 'rgba(0,0,0,0.25)'; for (let k = 1; k < 3; k++) c.fillRect(x + b.w * k / 3 - 2, y + 6, 4, b.h - 12);
    if (b.k !== 'house' || b.lit > 0.5) { c.fillStyle = b.k === 'house' ? 'rgba(255,214,140,0.55)' : 'rgba(255,230,170,0.7)'; for (let k = 0; k < 4; k++) c.fillRect(x + 14 + k * (b.w - 40) / 3, y + b.h - 20, 12, 8); }
    if (b.k !== 'house') { const F = CIV_FAC[b.k]; c.fillStyle = 'rgba(0,0,0,0.7)'; c.fillRect(b.x - 70, b.y + b.h / 2 - 4, 140, 26); c.fillStyle = F.sign; c.font = 'bold 15px "Noto Sans KR",sans-serif'; c.textAlign = 'center'; c.fillText(F.name, b.x, b.y + b.h / 2 + 15); }
  }
  // 역 · 부두 표지
  for (const C of ATLAS.CITIES) {
    if (!C.port || !C.berth || Math.abs(C.berth.x - (v.x0 + v.x1) / 2) > 6000 || Math.abs(C.berth.y - (v.y0 + v.y1) / 2) > 6000) continue;
    const L = civLayout(C);
    if (L.board && L.board.x > v.x0 - 200 && L.board.x < v.x1 + 200 && L.board.y > v.y0 - 200 && L.board.y < v.y1 + 200) { c.fillStyle = 'rgba(0,0,0,0.7)'; c.fillRect(L.board.x - 80, L.board.y - 70, 160, 28); c.fillStyle = '#7fd8ff'; c.font = 'bold 16px "Noto Sans KR",sans-serif'; c.textAlign = 'center'; c.fillText(`${C.name} 부두`, L.board.x, L.board.y - 50); }
  }
  // 주민 · 경비대
  if (G.civN) for (const n of G.civN.list) { if (n.x < v.x0 - 30 || n.x > v.x1 + 30 || n.y < v.y0 - 30 || n.y > v.y1 + 30) continue; drawResident(c, n, n.x, n.y, n.face, n.mv, n.guard ? 'guard' : 'civ'); if (n.shoot > 0) { c.fillStyle = '#fff2b0'; c.beginPath(); c.arc(n.x + Math.cos(n.face) * 16, n.y + Math.sin(n.face) * 16 - 8, 4, 0, TAU); c.fill(); } }
  // 열차 (보이는 것만)
  railDrawStations(c, v);
  const _ovp = () => railDrawOverpasses(c, v);
  for (const t of civTrains()) { const p = ATLAS.pointAt(t.line, t.s); if (p.x < v.x0 - 2200 || p.x > v.x1 + 2200 || p.y < v.y0 - 2200 || p.y > v.y1 + 2200) continue; railDrawTrain(c, t, G.ride && G.ride.id === t.id); }
  if (G.ride && G.ride.ch) { const t = civRideVehicle(); if (t) { if (G.ride.sea) civDrawShip(c, t, ATLAS.pointAt(t.line, t.s)); else railDrawTrain(c, t, true); } }
  _ovp(); // 고속도로 고가는 열차 위에 그린다
  for (const t of civShips()) { const p = ATLAS.pointAt(t.line, t.s); if (p.x < v.x0 - 600 || p.x > v.x1 + 600 || p.y < v.y0 - 600 || p.y > v.y1 + 600) continue; civDrawShip(c, t, p); }
}
// 배 자세 (c6): 항구에 다가가면 접안 머리와 나란히 돌아 옆구리를 댄다. 서 있을 때는 물살이 없다
function civShipPose(t, p) {
  let a = p.a + (t.dir < 0 ? Math.PI : 0), x = p.x, y = p.y, k = 0; const at = t.line.at; let bi = 0; for (let i = 1; i < at.length; i++) if (Math.abs(at[i] - t.s) < Math.abs(at[bi] - t.s)) bi = i;
  const st = t.line.stops[bi], C = st && ATLAS.CT[st.id], d = Math.abs(at[bi] - t.s); if (C && C.berth && C.moor && d < 2200) { k = 1 - d / 2200; k = k * k * (3 - 2 * k); const o = Math.atan2(C.moor.y - C.berth.y, C.moor.x - C.berth.x); let da = Math.atan2(Math.sin(o + Math.PI / 2 - a), Math.cos(o + Math.PI / 2 - a)); if (Math.abs(da) > Math.PI / 2) da -= Math.sign(da) * Math.PI; a += da * k; const sh = Math.hypot(C.moor.x - C.berth.x, C.moor.y - C.berth.y) - 188; x -= Math.cos(o) * sh * k; y -= Math.sin(o) * sh * k; }
  return { x, y, a, k };
}
function civDrawShip(c, t, p0) {
  const p = civShipPose(t, p0), K = SHIP_KIND[t.k], a = p.a, Lh = K.L;
  c.save(); c.translate(p.x, p.y); c.rotate(a);
  if (!(t.stop >= 0) && p.k < 0.9) { c.strokeStyle = `rgba(220,240,255,${(0.35 * (1 - p.k)).toFixed(3)})`; c.lineWidth = 6; c.beginPath(); c.moveTo(-Lh / 2 - 10, 0); c.lineTo(-Lh / 2 - 160, -40); c.moveTo(-Lh / 2 - 10, 0); c.lineTo(-Lh / 2 - 160, 40); c.stroke(); }
  c.fillStyle = 'rgba(0,0,0,0.35)'; c.beginPath(); c.ellipse(8, 10, Lh / 2, 46, 0, 0, TAU); c.fill();
  c.fillStyle = K.col; c.beginPath(); c.moveTo(Lh / 2, 0); c.quadraticCurveTo(Lh / 4, -48, -Lh / 2, -42); c.lineTo(-Lh / 2, 42); c.quadraticCurveTo(Lh / 4, 48, Lh / 2, 0); c.fill(); c.strokeStyle = '#1a1a1a'; c.lineWidth = 3; c.stroke();
  c.fillStyle = '#4a4440'; c.fillRect(-Lh / 4, -24, Lh / 3, 48); c.fillStyle = 'rgba(255,230,160,0.6)'; for (let w = 0; w < 4; w++) c.fillRect(-Lh / 4 + 8 + w * 18, -16, 8, 6);
  c.restore();
}
function drawTransitOnMap(g, sc, tier, big, R) {
  if (tier > 2 && !big) return;
  for (const t of civTrains()) { const p = ATLAS.pointAt(t.line, t.s); g.fillStyle = TRAIN_KIND[t.k].col; g.fillRect(p.x * sc - 2.5 * R, p.y * sc - 2.5 * R, 5 * R, 5 * R); g.strokeStyle = '#000'; g.strokeRect(p.x * sc - 2.5 * R, p.y * sc - 2.5 * R, 5 * R, 5 * R); }
  if (G.ride && G.ride.ch) { const t = civRideVehicle(); if (t) { const p = ATLAS.pointAt(t.line, t.s); g.fillStyle = '#ff9ad8'; g.beginPath(); g.arc(p.x * sc, p.y * sc, 4 * R, 0, TAU); g.fill(); g.strokeStyle = '#000'; g.stroke(); } }
  for (const t of civShips()) { const p = ATLAS.pointAt(t.line, t.s); g.fillStyle = '#e8f4ff'; g.beginPath(); g.arc(p.x * sc, p.y * sc, 3 * R, 0, TAU); g.fill(); g.strokeStyle = '#000'; g.stroke(); }
  for (const L of ATLAS.RAILS) { const q = S.civ.rail[L.id]; if (q.st !== 'damaged') continue; const p = ATLAS.pointAt(L, q.dmg * L.len); g.strokeStyle = '#ff8a3a'; g.lineWidth = 2; g.beginPath(); g.moveTo(p.x * sc - 5, p.y * sc - 5); g.lineTo(p.x * sc + 5, p.y * sc + 5); g.moveTo(p.x * sc + 5, p.y * sc - 5); g.lineTo(p.x * sc - 5, p.y * sc + 5); g.stroke(); g.lineWidth = 1; }
}
// 잔교 위는 물이어도 걸을 수 있다
// 물 위에 그려진 길 = 다리 (2026-12-22c1): 도시 대로 · 국도/고속도로 · 철로가 물 칸 위로 그려진 곳은 걸어서 지날 수 있다
// (전에는 길이 그려져 있어도 아래가 물 칸이면 막혀 '투명벽'이 되었다)
function civOnDeck(x, y) {
  if (civOnPier(x, y)) return true;
  for (const c of ATLAS.CITIES) { if (Math.abs(x - c.x) > c.r + 300 || Math.abs(y - c.y) > c.r + 300) continue; const L = civLayout(c);
    for (const r of L.roads) { const h = r.w / 2 + 6; for (let k = 1; k < r.pts.length; k++) if (segD2xy(x, y, r.pts[k - 1][0], r.pts[k - 1][1], r.pts[k][0], r.pts[k][1]) < h * h) return true; } }
  if (typeof luHwNearest === 'function' && LU_HW) { const q = luHwNearest(x, y, 120); if (q && q.d < q.g.w / 2 + 6) return true; }
  if (typeof railTrackDist === 'function' && railTrackDist(x, y) < RAIL_HALF) return true;
  return false;
}
function civOnPier(x, y) { const q = civPortAt(x, y, 1700); if (!q) return false; const u = q.u, v = Math.abs(q.v), n = q.L.pierLen; return (u > -320 && u < 16 && v < 728) || (u >= 0 && u <= n && v < 66) || (u > n - 118 && u < n + 114 && v < 236); } // 그려진 안벽 · 잔교 · 접안 머리 그대로 (c6 — 전에는 접안 머리 대부분이 막혀 있었다)
// 주 루프에서 (main.js update)
function civUpdate(dt) { if (!S.civ) civNormalize(); civTick(dt); civRideTick(dt); civTripTick(dt); civSkipUi(); if (G.ride) cabProdTick(dt); G.skipFx = Math.max(0, (G.skipFx || 0) - dt); if (!S.civ.trip) G.tripSkip = 0; if (!G.ride) civLocal(dt); civDefenseTick(dt); }
// ============================================================
// 목적지 승차권 (2026-12-22)
//  · 어느 역에서든 철도망의 모든 역(발견하지 않은 역 포함)을 목적지로 고를 수 있다.
//  · 경로는 운행 중인 여객/군용 열차 노선만 쓴다 (손상 · 운행 중지 노선 제외). 환승이 있으면 환승역에서 내려 다음 열차를 기다린다.
//  · 표가 있으면: 출발역에서 바로 승차, 목적지(또는 환승역)에서 자동 하차. [Enter] 로 도착까지 건너뛴다.
//  · 저장: S.civ.trip = { dest, legs:[{line, from, to}], fare } — 탑승 자체는 저장하지 않는다(불러오면 지금 구간의 출발역에서 다시 기다린다).
// ============================================================
const TRIP_XFER = 90; // 환승 벌점(초): 갈아타기를 줄이는 쪽을 고른다
function railPaxLine(L) { const q = S.civ.rail[L.id]; return q && q.st === 'ok' && L.kinds.some(k => k === 'pax' || k === 'mil'); }
// 승차권은 철도만 (2026-12-23 c5): 배로 갈아타는 구간은 팔지 않는다. 바다 건너는 부두에서 직접 배를 고른다.
const tripLine = id => ATLAS.RAILS.find(x => x.id === id) || null;
// 이 역에서 열차만으로 갈 수 있는 역 전부 (운행 중인 여객 노선 · 환승 포함)
function railReach(fromId) {
  const seen = new Set([fromId]), q = [fromId], lines = ATLAS.RAILS.filter(railPaxLine), used = new Set();
  while (q.length) { const id = q.pop(); if (id !== fromId && railStClosed(id)) continue; for (const L of lines) if (!used.has(L) && L.stops.some(s => s.id === id)) { used.add(L); for (const s of L.stops) if (!seen.has(s.id)) { seen.add(s.id); q.push(s.id); } } }
  return seen;
}
function railTripPlan(fromId, toId) {
  if (fromId === toId || railStClosed(toId)) return null;
  const adj = new Map(); // 역 id → [{to, line, w}]
  for (const L of ATLAS.RAILS) {
    if (!railPaxLine(L)) continue;
    for (let k = 1; k < L.stops.length; k++) {
      const a = L.stops[k - 1].id, b = L.stops[k].id, w = (L.at[k] - L.at[k - 1]) / TRAIN_SPD; // 중간 정차 없음
      (adj.get(a) || adj.set(a, []).get(a)).push({ to: b, line: L.id, w }); (adj.get(b) || adj.set(b, []).get(b)).push({ to: a, line: L.id, w });
    }
  }
  // 상태 = 역|노선 (환승 벌점을 정확히 세려고)
  const dist = new Map(), prev = new Map(), heap = [];
  const push = (d, key) => { heap.push([d, key]); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => { const top = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; let i = 0; for (;;) { const a = 2 * i + 1, b = a + 1; let m = i; if (a < heap.length && heap[a][0] < heap[m][0]) m = a; if (b < heap.length && heap[b][0] < heap[m][0]) m = b; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
  const s0 = fromId + '|'; dist.set(s0, 0); push(0, s0); let goal = null;
  while (heap.length) {
    const [d, key] = pop(); if (d > dist.get(key)) continue;
    const [id, line] = key.split('|'); if (id === toId) { goal = key; break; }
    for (const e of adj.get(id) || []) {
      if (line && line !== e.line && railStClosed(id)) continue; // 폐쇄된 역에서는 갈아탈 수 없다
      const nk = e.to + '|' + e.line, nd = d + e.w + (line && line !== e.line ? TRIP_XFER : 0);
      if (nd < (dist.has(nk) ? dist.get(nk) : Infinity)) { dist.set(nk, nd); prev.set(nk, key); push(nd, nk); }
    }
  }
  if (!goal) return null;
  const path = []; for (let k = goal; k; k = prev.get(k)) path.push(k.split('|')); path.reverse(); // [[id, line]...] (첫 칸 line 비어 있음)
  const legs = [];
  for (let i = 1; i < path.length; i++) { const [id, line] = path[i]; const last = legs[legs.length - 1]; if (last && last.line === line) last.to = id; else legs.push({ line, from: path[i - 1][0], to: id }); }
  return { legs, t: Math.round(dist.get(goal)) };
}
function railTripFare(plan) { let d = 0; for (const g of plan.legs) { const L = tripLine(g.line), a = L.stops.findIndex(s => s.id === g.from), b = L.stops.findIndex(s => s.id === g.to); d += Math.abs(L.at[b] - L.at[a]); } return 5 + Math.round(d / 25000); }
const railStName = id => { const st = railStationAt(id); return st ? st.name : ATLAS.CT[id] ? ATLAS.CT[id].name : id; };
function railTripBuy(fromId, toId) {
  const plan = railTripPlan(fromId, toId); if (!plan) return notify('그 역까지 가는 운행 노선이 없다 (손상 · 운행 중지 구간).', 'warn');
  const fare = railTripFare(plan); if (S.scrap < fare) return notify(`운임 고철 ${fare}이 필요하다.`, 'warn');
  S.scrap -= fare; S.civ.trip = { dest: toId, legs: plan.legs, fare, nv: RAIL_NET_VER }; G.tripWait = 0;
  logEvent(`승차권: ${railStName(fromId)} → ${railStName(toId)} (${plan.legs.length > 1 ? '환승 ' + (plan.legs.length - 1) + '회' : '직통'} · 고철 ${fare})`, 'info'); SFX.play('build');
}
function railTripCancel() { if (!S.civ.trip) return; S.civ.trip = null; G.tripWait = 0; G.tripSkip = 0; if (G.ride) G.ride.trip = 0; notify('승차권을 취소했다 (운임은 돌려받지 못한다).', 'info'); }
const RAIL_NET_VER = 3; // 철도망 판 (c2: 한국식 선로 재배치, c3: 분기기 곡선 — 중간역 @w 번호 · 위치가 바뀜)
function railTripLegInfo(g) { const L = tripLine(g.line); if (!L) return null; return { L, fi: L.stops.findIndex(s => s.id === g.from), ti: L.stops.findIndex(s => s.id === g.to) }; }
// 다음 맞는 방향 열차가 출발역에 설 때까지 남은 시간 (시간표를 앞으로 굴려 찾는다)
function railTripNextWait(g) {
  return 0; // 기다림 없음 (2026-12-22)
}
// 출발 정류장 근처인가: 단독 역은 역 반경, 도시는 도시 안(역 · 부두 어디서든 — 같은 도시 안 환승)
function tripNearStart(g, I) {
  const P = S.player, c = ATLAS.CT[g.from];
  const st = railStationAt(g.from); if (st && Math.abs(st.x - P.x) < 1500 && Math.abs(st.y - P.y) < 1500) return true;
  if (!c) return false;
  if (Math.hypot(P.x - c.x, P.y - c.y) < (c.r || 3000) + 2500) return true;
  const L = civLayout(c); return !!(L.pierEnd && Math.hypot(P.x - L.pierEnd.x, P.y - L.pierEnd.y) < 2500); // 부두에서 내린 직후 (부두가 도시 밖으로 길게 나간 항구)
}
function civTripTick(dt) {
  const T = S.civ.trip; if (!T) return;
  if (!T.legs || !T.legs.length) { S.civ.trip = null; return; }
  const g = T.legs[0], I = railTripLegInfo(g);
  if (!I || I.fi < 0 || I.ti < 0 || T.legs.some(q => { const J = railTripLegInfo(q); return !J || J.fi < 0 || J.ti < 0; }) || ((T.nv || 1) < RAIL_NET_VER && (String(T.dest).startsWith('@w') || T.legs.some(q => String(q.from).startsWith('@w') || String(q.to).startsWith('@w'))))) { // 선로 개편(c2) 등으로 역 · 노선이 바뀐 옛 승차권: 운임을 돌려준다
    const back = Math.max(0, T.fare | 0); S.civ.trip = null; if (back) S.scrap += back; notify(`철도망이 바뀌어 승차권이 무효가 되었다${back ? ` — 운임 고철 ${back} 환불` : ''}.`, 'warn'); return; }
  if (G.ride) {
    const R = G.ride; if (R.line !== g.line) return; // 다른 탈것에 탄 중이면 상관하지 않는다
    const t = civRideVehicle(); if (!t) return; R.trip = 1;
    if (t.stop === I.ti) {
      const stop = I.L.stops[I.ti]; T.legs.shift(); civAlight(stop);
      if (!T.legs.length) { S.civ.trip = null; G.tripSkip = 0; logEvent(`목적지 도착: ${stop.name}`, 'good'); SFX.play('level'); radio('lumen', `${stop.name}에 도착했습니다, 지휘관.`); }
      else { const n = railTripLegInfo(T.legs[0]); notify(`환승: ${stop.name}에서 ${n ? n.L.name : ''} 열차로 갈아탄다 (자동 승차)`, 'info'); }
    }
    return;
  }
  // 출발역(항구) 근처가 아니면 아무것도 하지 않는다
  if (!tripNearStart(g, I)) { G.tripWait = 0; return; }
  // 기다림 없음: 출발역(항구)에 있으면 그 자리에서 바로 타고 출발한다
  if (G.panel && G.panel.kind === 'civ') closePanel();
  civRail(I.L, I.fi, I.ti); G.ride.trip = 1;
  if (G.tripSkip) { civSkipLeg(); return; } // 건너뛰는 중: 환승한 열차도 바로 도착
  notify(`${I.L.name} 열차 바로 출발 → ${railStName(I.L.stops[I.ti].id)}${T.legs.length > 1 ? ' (환승 ' + (T.legs.length - 1) + '회)' : ''}`, 'good'); return;
}
function railTripHtml(here) {
  const T = S.civ.trip;
  if (T) {
    const g = T.legs[0], w = !G.ride && g.from === here ? railTripNextWait(g) : null;
    let h = `<h4>승차권 — ${esc(railStName(T.dest))}행</h4>`;
    h += T.legs.map((q, i) => `<div class="row"><span>${i === 0 ? '▶ ' : ''}${esc((tripLine(q.line) || {}).name || q.line)}</span><b>${esc(railStName(q.from))} → ${esc(railStName(q.to))}</b></div>`).join('');
    if (!G.ride) h += `<p class="dsc">지금 구간의 출발지는 ${esc(railStName(g.from))}이다. 그곳(도시면 도시 안 어디든)에 있으면 바로 타고 출발한다.</p>`;
    return h + `<button class="btn" data-act="civ:tripCancel">승차권 취소</button>`;
  }
  const reach = railReach(here), sts = railStations().filter(s => !railStClosed(s.id) && reach.has(s.id)), d = G.panel && G.panel.data, dest = d && d.dest;
  const grp = [['도시역', sts.filter(s => s.city)], ['주요 역', sts.filter(s => !s.city && !s.way)], ['중간역', sts.filter(s => s.way)]];
  let h = `<h4>목적지 승차권 <small>열차만으로 갈 수 있는 역 · 미발견 역 포함</small></h4><select data-sel="dest" style="max-width:100%"><option value="">— 도착역 선택 (${sts.length - 1}개 역) —</option>`;
  for (const [n, list] of grp) h += `<optgroup label="${n}">${list.filter(s => s.id !== here).sort((a, b) => a.name.localeCompare(b.name, 'ko')).map(s => `<option value="${s.id}"${s.id === dest ? ' selected' : ''}>${esc(s.name)}${G.fogS && !S.fogAll && !G.fogS.has(sectorIdx(s.x, s.y)) ? ' (미발견)' : ''}</option>`).join('')}</optgroup>`;
  h += `</select>`;
  if (dest) {
    const plan = railTripPlan(here, dest);
    if (!plan) h += `<p class="dsc" style="color:#ff9a4a">이 역에서 그 역까지 운행 중인 여객 노선이 없다 (손상 · 운행 중지 구간을 지나야 한다).</p>`;
    else { const fare = railTripFare(plan); h += plan.legs.map(q => `<div class="row"><span>${esc((tripLine(q.line) || {}).name || q.line)}</span><b>${esc(railStName(q.from))} → ${esc(railStName(q.to))}</b></div>`).join('') + `<p class="dsc">${plan.legs.length > 1 ? '환승 ' + (plan.legs.length - 1) + '회 · ' : '직통 · '}승차 시간 약 ${Math.ceil(plan.t / 60)}분 — 사면 바로 탄다. 객차 안에서 할 일을 하거나 [Enter] 로 도착까지 건너뛸 수 있다.</p><button class="btn" data-act="civ:tripBuy" data-v="${here}|${dest}" ${S.scrap >= fare ? '' : 'disabled'}>승차권 사고 바로 출발 — 고철 ${fare}</button>`; }
  }
  return h;
}
