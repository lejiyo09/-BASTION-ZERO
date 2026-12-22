'use strict';
// ============================================================
// 토지 이용 (2026-12-22) — 열린 세계 영토마다 실제 지도처럼 쓰임새를 정한다
//  · 역 마을: 역 앞 큰길 + 골목 격자, 길가에 상점 · 주택 · 정비소 · 아파트 (실제 역전 마을 구조)
//  · 교외: 도시 가장자리의 주택가 격자
//  · 농지: 반듯한 경작지 구획(밭 · 논 · 과수원) + 농로 + 농가 · 창고
//  · 광산: 계단식 노천광 + 폐석 더미 + 운반로 + 정비소 · 발전소 · 화약고
//  · 공업지: 포장된 공장 부지 + 저장 탱크 + 공장 · 발전소
//  · 관측 기지(설원) · 고대 유적(고대 시설 지대)
// 배치는 영토 번호로 결정된다(같은 세계 = 같은 마을). 바닥 그림(길 · 밭 · 광산)은 지형 청크에 함께 구워 매 프레임 비용이 없다.
// 건물은 기존 진입 가능 건물(BTYPES · 실내 · 수색 상태 S.bld)을 그대로 쓴다. 플레이어 시설 · 거점 · 군락 · 물 · 선로 위에는 짓지 않는다.
// ============================================================
const LU_ZONE_NAME = { urban: '도심', town: '역 마을', suburb: '교외 주택가', farm: '농지', mine: '광산', industrial: '공업 지대', outpost: '관측 기지', ruins: '고대 유적', wild: '황야' };
const LU_PLAN = new Map();
let LU_ST = null; // 영토 번호 → 그 영토 안의 중간역
function luStations() {
  if (LU_ST) return LU_ST; LU_ST = new Map();
  if (typeof railStations !== 'function') return LU_ST;
  for (const st of railStations()) if (!st.city) LU_ST.set(sectorIdx(st.x, st.y), st);
  return LU_ST;
}
function luRng(i, k) { return mulberry32((Math.imul(i + 7717 * (k || 1), 0x9e3779b1) ^ 0x5bd1e995) >>> 0); }
function luCityDist(x, y) { let best = Infinity, bc = null; for (const c of ATLAS.CITIES) { const d = Math.hypot(c.x - x, c.y - y) - c.r; if (d < best) { best = d; bc = c; } } return { d: best, c: bc }; }
function luDry(x, y, pad) { if (ATLAS.water(x, y)) return false; if (pad) for (const [dx, dy] of [[pad, 0], [-pad, 0], [0, pad], [0, -pad]]) if (ATLAS.water(x + dx, y + dy)) return false; return true; }
function luFree(x, y, r) { return luDry(x, y, r) && !cityNear(x, y, 700) && !owOnRail(x, y, r + 120); }
// 영토의 쓰임새
// 도시 가장자리에서 시가지가 이어지는 거리: 3 km + √인구×100 (철혈시 약 19 km · 잔향시 약 16 km · 아르카 약 12.5 km · 소항구 약 6 km)
function luUrbanR(c) { return 3000 + Math.sqrt(c.pop || 1000) * 100; }
// 간선 도로와 무관하게 정해지는 시가지 여부 (간선이 시가지를 가로지르지 않게 — 시가지 안은 바둑판 길이 대신한다)
const LU_UB = new Map();
function luUrbanBase(i) {
  if (LU_UB.has(i)) return LU_UB.get(i); let v = false;
  ensureMeta(i); const m = SECTORS[i];
  if (m && m.open && !m.sea && !m.city && (m.land || 0) >= 6) { const c = sectorCenter(i), cd = luCityDist(c.x, c.y); if (cd.d < luUrbanR(cd.c)) v = true; else if (secTerrKey(i) === 'metro') { const gx = i % GW, gy = (i / GW) | 0; v = sectorHash(310000 + ((gy >> 2) * 1000 + (gx >> 2)), 1) < 0.62 && sectorHash(300000 + i, 1) < 0.9; } }
  LU_UB.set(i, v); return v;
}
function luZone(i) {
  ensureMeta(i); const m = SECTORS[i];
  if (!m || !m.open || m.sea || m.city || (m.land || 0) < 6) return 'wild';
  const c = sectorCenter(i), h = k => sectorHash(300000 + i, k), key = secTerrKey(i);
  const st = luStations().get(i);
  const cd = luCityDist(c.x, c.y);
  // 도시 바깥 시가지: 인구가 많을수록 넓다 (luUrbanR), 그 바깥 6 km 는 교외(공업 도시는 공업 지대)
  const uR = luUrbanR(cd.c);
  if (cd.d < uR) return 'urban';
  if (cd.d < uR + 6000) return cd.c.kind === 'industry' ? (h(3) < 0.6 ? 'industrial' : 'suburb') : 'suburb';
  if (luUrbanBase(i)) return 'urban'; // 대도시 폐허 시가지 덩어리 (간선이 피해 가는 곳과 같게)
  if (st && key !== 'crystal' && key !== 'abyss') return 'town';
  // 간선 도로가 지나가는 살 만한 땅에는 길가 마을 (실제 국도변 마을처럼)
  if (key !== 'crystal' && key !== 'abyss' && h(2) < 0.12 && luHwNearest(c.x, c.y, 700)) return 'town';
  // 국도 교차점이 든 영토 — 교차로 마을
  if (key !== 'crystal' && key !== 'abyss') { luHighways(); const o = sectorOrigin(i); if (LU_CROSS.some(n => n.x >= o.x && n.x < o.x + SECT && n.y >= o.y && n.y < o.y + SECT) && h(4) < 0.55) return 'town'; }
  // 3×3 영토 덩어리 단위 값 — 농지대 · 광산 지구가 조각나지 않고 넓게 이어진다
  const gx = i % GW, gy = (i / GW) | 0, cl = (k, n) => sectorHash(320000 + k * 7919 + Math.floor(gy / (n || 3)) * 1000 + Math.floor(gx / (n || 3)), 1);
  const farmable = key === 'blight' || key === 'flooded' || key === 'desert' || key === 'metro' || key === 'industrial';
  // 도시 둘레 농지대: 교외 바깥 12 km (실제 도시 근교 농업처럼)
  if (farmable && cd.d < uR + 18000 && h(5) < 0.85) return 'farm';
  switch (key) {
    case 'industrial': return cl(1) < 0.2 ? 'mine' : h(1) < 0.45 ? 'industrial' : 'wild';
    case 'metro': { const gx = i % GW, gy = (i / GW) | 0, cl = sectorHash(310000 + ((gy >> 2) * 1000 + (gx >> 2)), 1); // 4×4 영토 덩어리로 묶어 조각나지 않은 시가지
      return cl < 0.62 ? (h(1) < 0.9 ? 'urban' : 'industrial') : h(1) < 0.55 ? 'suburb' : h(1) < 0.75 ? 'industrial' : 'wild'; }
    case 'blight': return cl(2) < 0.6 && h(1) < 0.92 ? 'farm' : 'wild';
    case 'flooded': return cl(2) < 0.55 && h(1) < 0.92 ? 'farm' : 'wild';
    case 'desert': return cl(3) < 0.22 && h(1) < 0.92 ? 'mine' : cl(2) < 0.3 && h(1) < 0.9 ? 'farm' : 'wild';
    case 'volcanic': return cl(3) < 0.32 && h(1) < 0.92 ? 'mine' : 'wild';
    case 'canyon': return cl(3) < 0.36 && h(1) < 0.92 ? 'mine' : 'wild';
    case 'crystal': return cl(3) < 0.36 && h(1) < 0.92 ? 'mine' : 'wild';
    case 'snowpeak': return cl(3) < 0.18 && h(1) < 0.9 ? 'mine' : h(1) < 0.08 ? 'outpost' : 'wild';
    case 'ancient': return h(1) < 0.35 ? 'ruins' : 'wild';
  }
  return 'wild';
}
// ============================================================
// 1단계 — 간선 도로망: 도시 · 주요 역을 잇는 큰 도로 (세계 전체, 한 번 계산)
//  철도처럼 하나의 그래프다: 같은 4 km 칸을 지나는 도로는 같은 도로를 함께 쓴다(합류 · 분기).
//  선로 칸은 비싸게 해서 선로와 나란히 따로 달리고, 도시 안(도시는 자체 대로가 있다) · 레거시 개척지 · 물 위는 그리지 않는다.
// ============================================================
const HW_W = 150;
let LU_HW = null, LU_CROSS = [];
function luLegacy(x, y, pad) { pad = pad || 0; return x > LOX - pad && x < LOX + LEGW + pad && y > LOY - pad && y < LOY + LEGW + pad; }
function luHighways() {
  if (LU_HW) return LU_HW;
  const PR = ATLAS.PR, PN = ATLAS.PN, rail = new Set(), road = new Set(), node = new Map();
  for (const L of ATLAS.RAILS) for (const n of L.nodes) rail.add(n.ci);
  const cost = ci => rail.has(ci) ? 3.5 : road.has(ci) ? 0.5 : 1;
  const nodeOf = (ci, fix) => { let n = node.get(ci); if (!n) { n = { ci, x: (ci % PN) * PR + PR / 2, y: ((ci / PN) | 0) * PR + PR / 2, nb: new Set(), fix: false }; node.set(ci, n); } if (fix) { n.x = fix.x; n.y = fix.y; n.fix = true; } return n; };
  const pairs = new Set();
  for (const L of ATLAS.RAILS) {
    const st = L.stops.filter(q => !q.way);
    for (let k = 1; k < st.length; k++) {
      const A = st[k - 1], B = st[k], key = [A.id, B.id].sort().join('|'); if (pairs.has(key)) continue; pairs.add(key);
      const cells = ATLAS.gridPath(A.x, A.y, B.x, B.y, true, cost, true); if (!cells || cells.length < 2) continue;
      for (let q = 0; q < cells.length; q++) { const n = nodeOf(cells[q], q === 0 ? A : q === cells.length - 1 ? B : null); road.add(cells[q]); if (q) { const m = node.get(cells[q - 1]); if (m !== n) { m.nb.add(n); n.nb.add(m); } } }
    }
  }
  // 평활 (차수 2 · 비고정 노드만, 물로 들어가면 되돌림)
  const free = [...node.values()].filter(n => !n.fix && n.nb.size === 2);
  for (let it = 0; it < 6; it++) { const nx = free.map(n => { const [u, v] = [...n.nb]; return [(u.x + n.x * 2 + v.x) / 4, (u.y + n.y * 2 + v.y) / 4]; }); free.forEach((n, k) => { if (!ATLAS.water(nx[k][0], nx[k][1])) { n.x = nx[k][0]; n.y = nx[k][1]; } }); }
  const segs = [], seen = new Set(), CS = 4000, grid = new Map();
  // 역 승강장 둘레(역 중심 600 안)는 비운다 — 역 배치(레이아웃)를 미리 계산하지 않도록 거리로만 판단
  const stG = new Map(); if (typeof railStations === 'function') for (const st of railStations()) { const k = Math.floor(st.y / 2000) * 1000 + Math.floor(st.x / 2000); (stG.get(k) || stG.set(k, []).get(k)).push(st); }
  const nearSt = (x, y) => { const gx = Math.floor(x / 2000), gy = Math.floor(y / 2000); for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const l = stG.get((gy + dy) * 1000 + gx + dx); if (l) for (const st of l) if (Math.abs(st.x - x) < 600 && Math.abs(st.y - y) < 600) return true; } return false; };
  const bad = (x, y) => ATLAS.water(x, y) || luLegacy(x, y, 1500) || cityNear(x, y, 300) || nearSt(x, y) || luUrbanBase(sectorIdx(clamp(x, 0, WORLD - 1), clamp(y, 0, WORLD - 1)));
  // 겹침 방지: 이미 놓인 간선과 거의 나란히(25° 안) 320 안쪽을 달리는 구간은 놓지 않는다 (교차는 허용)
  const bg = new Map(), put = (x1, y1, x2, y2, w) => {
    const mx = (x1 + x2) / 2, my = (y1 + y2) / 2, a = Math.atan2(y2 - y1, x2 - x1), gx = Math.floor(mx / 1000), gy = Math.floor(my / 1000);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const l = bg.get((gy + dy) * 2000 + gx + dx); if (l) for (const g of l) { let da = Math.abs(a - g.a) % Math.PI; if (da > Math.PI / 2) da = Math.PI - da; if (da < 0.44 && luSegNear(g, mx, my).d < 320) return; } }
    const g = { x1, y1, x2, y2, w, t: 'hw', a }; segs.push(g); const k = gy * 2000 + gx; (bg.get(k) || bg.set(k, []).get(k)).push(g);
  };
  for (const n of node.values()) for (const m of n.nb) {
    const key = n.ci < m.ci ? n.ci + ':' + m.ci : m.ci + ':' + n.ci; if (seen.has(key)) continue; seen.add(key);
    // 칸 사이 구간을 잘게 나눠 물 · 도시 · 레거시 부분은 빼고 그린다
    const L = Math.hypot(m.x - n.x, m.y - n.y), k = Math.max(1, Math.ceil(L / 500));
    for (let j = 0; j < k; j++) { const x1 = n.x + (m.x - n.x) * j / k, y1 = n.y + (m.y - n.y) * j / k, x2 = n.x + (m.x - n.x) * (j + 1) / k, y2 = n.y + (m.y - n.y) * (j + 1) / k; if (bad((x1 + x2) / 2, (y1 + y2) / 2) || bad(x1, y1) || bad(x2, y2)) continue; put(x1, y1, x2, y2, HW_W); }
  }
  // 국도망: 약 22 km 간격 격자 교차점(지형에 맞게 흔든 자리)을 곧은 길로 잇는다 — 물을 건너는 구간은 만들지 않는다
  const LS = 22000, LN = Math.ceil(WORLD / LS), lat = new Map();
  const nodeAt = (gx, gy) => { const k = gy * 1000 + gx; if (lat.has(k)) return lat.get(k); const h = sectorHash(500000 + k, 1), h2 = sectorHash(500000 + k, 2); let x = (gx + 0.5) * LS + (h - 0.5) * LS * 0.5, y = (gy + 0.5) * LS + (h2 - 0.5) * LS * 0.5; let v = null; if (gx >= 0 && gy >= 0 && gx < LN && gy < LN) { if (ATLAS.water(x, y)) { for (const [dx, dy] of [[3000, 0], [-3000, 0], [0, 3000], [0, -3000], [6000, 0], [-6000, 0], [0, 6000], [0, -6000]]) if (!ATLAS.water(x + dx, y + dy)) { x += dx; y += dy; break; } } if (!ATLAS.water(x, y) && !luLegacy(x, y, 3000) && !cityNear(x, y, 1500)) v = { x, y, gx, gy }; } lat.set(k, v); return v; };
  const clearLine = (a, b) => { const L = Math.hypot(b.x - a.x, b.y - a.y), n = Math.ceil(L / 400); for (let k = 0; k <= n; k++) if (ATLAS.water(a.x + (b.x - a.x) * k / n, a.y + (b.y - a.y) * k / n)) return false; return true; };
  const addLine = (a, b, w) => { const L = Math.hypot(b.x - a.x, b.y - a.y), k = Math.max(1, Math.ceil(L / 900)), ok = []; for (let j = 0; j <= k; j++) ok.push(!bad(a.x + (b.x - a.x) * j / k, a.y + (b.y - a.y) * j / k)); for (let j = 0; j < k; j++) { if (!ok[j] || !ok[j + 1]) continue; put(a.x + (b.x - a.x) * j / k, a.y + (b.y - a.y) * j / k, a.x + (b.x - a.x) * (j + 1) / k, a.y + (b.y - a.y) * (j + 1) / k, w); } }; // 꼭짓점 판정을 한 번씩만
  const nodes = [];
  for (let gy = 0; gy < LN; gy++) for (let gx = 0; gx < LN; gx++) {
    const a = nodeAt(gx, gy); if (!a) continue; nodes.push(a);
    for (const [dx, dy] of [[1, 0], [0, 1]]) { const b = nodeAt(gx + dx, gy + dy); if (b && clearLine(a, b)) addLine(a, b, 120); }
    if (sectorHash(500000 + gy * 1000 + gx, 3) < 0.2) { const b = nodeAt(gx + 1, gy + 1); if (b && clearLine(a, b)) addLine(a, b, 120); }
  }
  // 도시 · 주요 역은 가장 가까운 국도 교차점 둘과 잇는다
  for (const p of ATLAS.CITIES.map(c => ({ x: c.x, y: c.y })).concat(Object.values(ATLAS.STOP_PT))) {
    const near = nodes.filter(n => Math.abs(n.x - p.x) < 30000 && Math.abs(n.y - p.y) < 30000).sort((u, v) => Math.hypot(u.x - p.x, u.y - p.y) - Math.hypot(v.x - p.x, v.y - p.y)).slice(0, 2);
    for (const n of near) if (clearLine(p, n)) addLine(p, n, 120);
  }
  LU_CROSS = nodes;
  segs.forEach((g, idx) => { const a0 = Math.floor((Math.min(g.x1, g.x2) - 300) / CS), a1 = Math.floor((Math.max(g.x1, g.x2) + 300) / CS), b0 = Math.floor((Math.min(g.y1, g.y2) - 300) / CS), b1 = Math.floor((Math.max(g.y1, g.y2) + 300) / CS); for (let gy = b0; gy <= b1; gy++) for (let gx = a0; gx <= a1; gx++) { const kk = gy * 1000 + gx; let l = grid.get(kk); if (!l) grid.set(kk, l = []); l.push(idx); } });
  return (LU_HW = { segs, grid, CS });
}
function luHwQuery(x0, y0, x1, y1) {
  const H = luHighways(), out = new Set();
  for (let gy = Math.floor(y0 / H.CS); gy <= Math.floor(y1 / H.CS); gy++) for (let gx = Math.floor(x0 / H.CS); gx <= Math.floor(x1 / H.CS); gx++) { const l = H.grid.get(gy * 1000 + gx); if (l) for (const k of l) out.add(H.segs[k]); }
  return [...out];
}
function luSegNear(g, x, y) { const dx = g.x2 - g.x1, dy = g.y2 - g.y1, L2 = dx * dx + dy * dy || 1, t = clamp(((x - g.x1) * dx + (y - g.y1) * dy) / L2, 0, 1), px = g.x1 + dx * t, py = g.y1 + dy * t; return { x: px, y: py, d: Math.hypot(x - px, y - py) }; }
function luHwNearest(x, y, maxD) { let best = null; for (const g of luHwQuery(x - maxD, y - maxD, x + maxD, y + maxD)) { const q = luSegNear(g, x, y); if (q.d < maxD && (!best || q.d < best.d)) best = q; } return best; }
// 도로(폭 있는 선분)가 사각형(중심 x,y · w×h)과 겹치는가
function luSegRect(g, x, y, w, h, pad) {
  const hx = w / 2 + g.w / 2 + pad, hy = h / 2 + g.w / 2 + pad;
  if (Math.max(g.x1, g.x2) < x - hx || Math.min(g.x1, g.x2) > x + hx || Math.max(g.y1, g.y2) < y - hy || Math.min(g.y1, g.y2) > y + hy) return false;
  const L = Math.hypot(g.x2 - g.x1, g.y2 - g.y1), n = Math.max(1, Math.ceil(L / 25));
  for (let k = 0; k <= n; k++) { const px = g.x1 + (g.x2 - g.x1) * k / n, py = g.y1 + (g.y2 - g.y1) * k / n; if (Math.abs(px - x) < hx && Math.abs(py - y) < hy) return true; }
  return false;
}
// ============================================================
// 2단계 + 3단계 — 영토별 계획 (순수 함수 — 저장 데이터와 무관)
//  ② 쓰임새에 맞는 작은 도로: 간선에서 갈라지는 연결로(ㄱ자) → 마을 큰길 · 골목 / 도심 바둑판 / 농로 / 광산 운반로
//  ③ 그 도로를 따라 건물 · 밭 · 부지. 어떤 도로 · 선로 · 물 · 다른 건물 · 밭과도 겹치지 않는다
// ============================================================
function luPlan(i) {
  let P = LU_PLAN.get(i); if (P) return P;
  const zone = luZone(i), o = sectorOrigin(i), c = sectorCenter(i), rng = luRng(i, 1), key = secTerrKey(i);
  P = { zone, key, dec: [], bld: [], obs: [], keep: [], roads: [] }; LU_PLAN.set(i, P);
  if (zone === 'wild') return P;
  const inS = (x, y, m) => x > o.x + m && x < o.x + SECT - m && y > o.y + m && y < o.y + SECT - m;
  const baseOk = (x, y) => luDry(x, y, 25) && !cityNear(x, y, 200) && !luLegacy(x, y) && !(typeof railStationHit === 'function' && railStationHit(x, y, 30, true));
  const hwNear = (x, y) => !!luHwNearest(x, y, HW_W / 2 + 60);
  const roadOk = (x, y) => baseOk(x, y) && !hwNear(x, y); // 작은 길은 간선 위 · 옆을 달리지 않는다 (만나기만 한다)
  // 연결로는 자기 영토와 황야만 지난다 (다른 마을 · 농지의 건물 · 밭을 가로지르지 않게 — 이웃은 자기 연결로가 있다)
  const lineOk = (x1, y1, x2, y2) => { const L = Math.hypot(x2 - x1, y2 - y1), n = Math.max(1, Math.ceil(L / 60)); for (let k = 0; k <= n; k++) { const x = x1 + (x2 - x1) * k / n, y = y1 + (y2 - y1) * k / n; if (!roadOk(x, y)) return false; const j = sectorIdx(x, y); if (j !== i && luZone(j) !== 'wild') return false; } return true; };
  const pushRoad = (x1, y1, x2, y2, w, t) => { const g = { t, x1, y1, x2, y2, w }; P.dec.push(g); P.roads.push(g); P.keep.push({ seg: g }); return g; };
  // 골목: 기준점(ax, ay)을 품은 마른 땅 구간만 남긴다 (토막 나지 않는다). 너무 짧으면 버린다
  const street = (x1, y1, x2, y2, w, t, ax, ay) => {
    const L = Math.hypot(x2 - x1, y2 - y1), n = Math.max(1, Math.ceil(L / 60)), ok = []; for (let k = 0; k <= n; k++) ok.push(roadOk(x1 + (x2 - x1) * k / n, y1 + (y2 - y1) * k / n));
    let k0 = Math.round(clamp(ax === undefined ? 0.5 : (Math.abs(x2 - x1) > Math.abs(y2 - y1) ? (ax - x1) / (x2 - x1 || 1) : (ay - y1) / (y2 - y1 || 1)), 0, 1) * n);
    if (!ok[k0]) { let f = -1; for (let d = 1; d <= n && f < 0; d++) { if (k0 + d <= n && ok[k0 + d]) f = k0 + d; else if (k0 - d >= 0 && ok[k0 - d]) f = k0 - d; } if (f < 0) return null; k0 = f; }
    let a = k0, b = k0; while (a > 0 && ok[a - 1]) a--; while (b < n && ok[b + 1]) b++;
    // 간선 때문에 끊긴 끝은 간선에 닿을 때까지 이어 T자 교차로로 (최대 2칸)
    const P_ = k => [x1 + (x2 - x1) * k / n, y1 + (y2 - y1) * k / n];
    for (let s = 0; s < 2 && a > 0 && hwNear(...P_(a - 1)) && baseOk(...P_(a - 1)); s++) a--;
    for (let s = 0; s < 2 && b < n && hwNear(...P_(b + 1)) && baseOk(...P_(b + 1)); s++) b++;
    if ((b - a) * L / n < 240) return null;
    return pushRoad(x1 + (x2 - x1) * a / n, y1 + (y2 - y1) * a / n, x1 + (x2 - x1) * b / n, y1 + (y2 - y1) * b / n, w, t || 'street');
  };
  // 연결로: 기준점에서 가장 가까운 간선까지 ㄱ자(가로 → 세로 또는 세로 → 가로). 막히면 곧은 길, 그것도 막히면 연결 없음
  // 연결로: 전역 차선(영토 1/3 간격 — 도심 바둑판과 같은 선) 위로만 달려 가장 가까운 간선과 만난다.
  //  이웃 영토의 연결로도 같은 차선을 쓰므로 나란히 겹치지 않고 하나로 합쳐진다. 짧은 진입로(차선까지) + 차선 한 줄.
  const LANE = SECT / 3, CW = 90;
  const connect = (ax0, ay0) => {
    const starts = [[ax0, ay0]]; if (P.roads[0]) { const g = P.roads[0]; starts.push([g.x1, g.y1], [g.x2, g.y2]); } // 기준점이 막히면 큰길 양 끝에서
    for (const [ax, ay] of starts) { const r = connect1(ax, ay); if (r) return r; }
    return null;
  };
  const connect1 = (ax, ay) => {
    const H = luHwNearest(ax, ay, 9000); if (!H) return null; if (H.d < HW_W / 2 + 10) return H;
    const tries = [], lx = Math.round(ax / LANE) * LANE, ly = Math.round(ay / LANE) * LANE, sx = Math.sign(H.x - ax) || 1, sy = Math.sign(H.y - ay) || 1;
    for (const [vert, dir] of [[true, sy], [false, sx], [true, -sy], [false, -sx]]) {
      const x0 = vert ? lx : ax, y0 = vert ? ay : ly; if (!lineOk(ax, ay, x0, y0)) continue;
      // 자기 영토의 길과 나란히 겹치면 안 된다 (진입로 시작 40 · 차선 시작 150 이후로 검사)
      const own = (x, y) => P.roads.some(g => luSegNear(g, x, y).d < g.w / 2 + CW / 2 + 30);
      let clash = false; { const Ls = Math.hypot(x0 - ax, y0 - ay); for (let d = 40; d < Ls && !clash; d += 30) if (own(ax + (x0 - ax) * d / Ls, ay + (y0 - ay) * d / Ls)) clash = true; }
      if (clash) continue;
      let hit = null; for (let d = 50; d <= 9000; d += 50) { const x = vert ? x0 : x0 + dir * d, y = vert ? y0 + dir * d : y0; if (luHwNearest(x, y, HW_W / 2)) { hit = { x, y, d }; break; } if (!baseOk(x, y) || (d > 150 && own(x, y))) break; if (hwNear(x, y) && !luHwNearest(x + (vert ? 0 : dir * 120), y + (vert ? dir * 120 : 0), HW_W / 2)) break; const j = sectorIdx(x, y); if (j !== i && luZone(j) !== 'wild') break; }
      if (hit) tries.push({ x0, y0, hit, L: hit.d + Math.abs(x0 - ax) + Math.abs(y0 - ay) });
    }
    if (!tries.length) return null;
    tries.sort((p, q) => p.L - q.L); const T = tries[0];
    if (Math.hypot(T.x0 - ax, T.y0 - ay) > 5) pushRoad(ax, ay, T.x0, T.y0, CW, 'street');
    pushRoad(T.x0, T.y0, T.hit.x, T.hit.y, CW, 'street'); return T.hit;
  };
  const hwRoads = luHwQuery(o.x - 300, o.y - 300, o.x + SECT + 300, o.y + SECT + 300);
  const roadHit = (x, y, w, h, pad) => P.roads.some(g => luSegRect(g, x, y, w, h, pad)) || hwRoads.some(g => luSegRect(g, x, y, w, h, pad));
  const areaHit = (x, y, w, h, pad, yardOk) => P.dec.some(d => d.w !== undefined && d.x !== undefined && d.t !== 'street' && d.t !== 'dirt' && !(yardOk && d.t === 'yard') && Math.abs(d.x - x) < (d.w + w) / 2 + pad && Math.abs(d.y - y) < (d.h + h) / 2 + pad);
  const bldHit = (x, y, w, h, pad) => P.bld.some(b => Math.abs(b.x - x) < (BTYPES[b.type].w + w) / 2 + pad && Math.abs(b.y - y) < (BTYPES[b.type].h + h) / 2 + 40 + pad);
  const dryRect = (x, y, w, h) => [[0, 0], [-1, -1], [1, -1], [-1, 1], [1, 1], [0, -1], [0, 1], [-1, 0], [1, 0]].every(([a, b]) => luFree(x + a * w / 2, y + b * h / 2, 20));
  const lot = (type, x, y) => {
    const T = BTYPES[type]; if (!T || !inS(x, y, Math.max(T.w, T.h) / 2 + 20)) return false;
    if (!dryRect(x, y + 10, T.w, T.h + 40) || bldHit(x, y, T.w, T.h, 26) || roadHit(x, y, T.w, T.h, 8) || areaHit(x, y, T.w, T.h, 16, true)) return false;
    P.bld.push({ type, x: Math.round(x), y: Math.round(y), k: P.bld.length }); return true;
  };
  const rect = (t, x, y, w, h, extra) => {
    if (!inS(x, y, Math.min(w, h) / 2 - 1) || !dryRect(x, y, w, h) || roadHit(x, y, w, h, 10) || bldHit(x, y, w, h, 20) || areaHit(x, y, w, h, 14, false)) return false;
    P.dec.push(Object.assign({ t, x, y, w, h }, extra || {})); P.keep.push({ x, y, w, h }); return true;
  };
  const pick = w => { let s = 0; for (const k in w) s += w[k]; let r = rng() * s; for (const k in w) { r -= w[k]; if (r <= 0) return k; } return Object.keys(w)[0]; };
  // 도로 g(가로 또는 세로)를 따라 양쪽 길가에 건물 — 문(아래쪽)이 길을 보도록 북쪽 · 서쪽 줄을 먼저
  const alongLots = (g, mix, max) => {
    if (!g) return 0; const horiz = Math.abs(g.x2 - g.x1) >= Math.abs(g.y2 - g.y1); let n = 0;
    const a0 = horiz ? Math.min(g.x1, g.x2) : Math.min(g.y1, g.y2), a1 = horiz ? Math.max(g.x1, g.x2) : Math.max(g.y1, g.y2), s = horiz ? g.y1 : g.x1;
    for (const side of [-1, 1]) for (let a = a0 + 30; a < a1 - 30 && n < max;) {
      const type = pick(mix), T = BTYPES[type], half = horiz ? T.w / 2 : T.h / 2;
      const off = horiz ? g.w / 2 + 30 + T.h / 2 + (side > 0 ? 24 : 0) : g.w / 2 + 30 + T.w / 2;
      const x = horiz ? a + half : s + side * off, y = horiz ? s + side * off : a + half;
      if (lot(type, x, y)) { n++; a += half * 2 + 40 + rng() * 50; } else a += 70;
    }
    return n;
  };
  const anchor = (x, y) => { if (roadOk(x, y) && inS(x, y, 300)) return { x, y }; for (let r = 150; r < 900; r += 150) for (let k = 0; k < 12; k++) { const qx = x + Math.cos(k / 12 * TAU) * r, qy = y + Math.sin(k / 12 * TAU) * r; if (roadOk(qx, qy) && inS(qx, qy, 300)) return { x: qx, y: qy }; } return null; };
  const paved = zone === 'urban' || zone === 'town' || zone === 'suburb' || zone === 'industrial';
  if (zone === 'urban') {
    // 도심: 전역 바둑판 — 영토 하나에 3×3 블록(약 667), 영토 경계는 대로(100)·안쪽은 골목(76). 이웃 도심과 길이 이어진다
    // 블록마다 건물 최대 4채(네 귀퉁이) 또는 큰 건물 1채 — 촘촘한 시가지
    const isU = j => j >= 0 && j < GW * GH && luZone(j) === 'urban', gx = i % GW, eastU = gx < GW - 1 && isU(i + 1), southU = isU(i + GW), B = SECT / 3;
    const A = { x: o.x + B, y: o.y + B };
    for (const k of [0, 1, 2, 3]) { if (k === 3 && eastU) continue; street(o.x + k * B, o.y, o.x + k * B, o.y + SECT, k % 3 ? 76 : 100, 'street', o.x + k * B, A.y); }
    for (const k of [0, 1, 2, 3]) { if (k === 3 && southU) continue; street(o.x, o.y + k * B, o.x + SECT, o.y + k * B, k % 3 ? 76 : 100, 'street', A.x, o.y + k * B); }
    connect(A.x, A.y);
    const big = { apartment: 3, hospital: 1, lab: 0.6, parking: 1.4, power: 0.3, armory: 0.3 }, small = { shop: 4, house: 2.4, apartment: 2, comms: 0.8, garage: 1.2, bunker: 0.3 };
    for (let by = 0; by < 3; by++) for (let bx = 0; bx < 3; bx++) {
      const x0 = o.x + bx * B, y0 = o.y + by * B, cx = x0 + B / 2, cy = y0 + B / 2, r = rng();
      if (r < 0.06) { rect('park', cx, cy, B - 150, B - 150, { s: (rng() * 1e9) | 0 }); continue; }
      if (r < 0.26) { const t = pick(big), T = BTYPES[t]; if (lot(t, cx, y0 + B - 52 - 34 - T.h / 2)) continue; }
      for (const [qx, qy] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) { // 아래 줄(문이 남쪽 길) 먼저
        for (let tr = 0; tr < 3; tr++) { const t = tr < 2 ? pick(small) : 'shop', T = BTYPES[t];
          const x = qx < 0 ? x0 + 52 + 16 + T.w / 2 : x0 + B - 52 - 16 - T.w / 2, y = qy > 0 ? y0 + B - 52 - 34 - T.h / 2 : y0 + 52 + 16 + T.h / 2;
          if (lot(t, x, y)) break; }
      }
    }
  } else if (zone === 'town' || zone === 'suburb') {
    // 역 마을: 역 앞(역사 쪽) 큰길이 선로와 나란히, 골목은 큰길에 직각. 교외: 큰길 + 나란한 둘째 길 + 골목
    const st = luStations().get(i); let horiz = rng() < 0.5, A = { x: c.x + (rng() - 0.5) * 400, y: c.y + (rng() - 0.5) * 400 };
    if (st) { horiz = Math.abs(Math.cos(st.a)) >= Math.abs(Math.sin(st.a)); const side = st.side || 1, nx = Math.cos(st.a + Math.PI / 2) * side, ny = Math.sin(st.a + Math.PI / 2) * side; A = { x: st.x + nx * 650, y: st.y + ny * 650 }; P.st = st.id; }
    A = anchor(clamp(A.x, o.x + 320, o.x + SECT - 320), clamp(A.y, o.y + 320, o.y + SECT - 320));
    // 큰길을 공용 차선 위에 둔다 — 연결로가 같은 선으로 곧게 이어져 한 도로가 된다
    if (A) { const Ln = SECT / 3, sx = horiz ? A.x : Math.round((A.x - o.x) / Ln) * Ln + o.x, sy = horiz ? Math.round((A.y - o.y) / Ln) * Ln + o.y : A.y; if (sx > o.x + 200 && sx < o.x + SECT - 200 && sy > o.y + 200 && sy < o.y + SECT - 200 && roadOk(sx, sy)) A = { x: sx, y: sy }; }
    if (A) {
      const half = zone === 'town' ? 700 : 820, mix = zone === 'town' ? { shop: 3, house: 3, garage: 1.4, apartment: 1.2, hospital: 0.4, comms: 0.4 } : { house: 5, apartment: 1.6, shop: 1.2, garage: 0.6, parking: 0.3 };
      const main = horiz ? street(A.x - half, A.y, A.x + half, A.y, CW, 'street', A.x, A.y) : street(A.x, A.y - half, A.x, A.y + half, CW, 'street', A.x, A.y);
      if (main) {
        connect(A.x, A.y);
        const sides = []; for (const d of [-420, 420]) { const g = horiz ? street(A.x + d, A.y - 520, A.x + d, A.y + 520, 76, 'street', A.x + d, A.y) : street(A.x - 520, A.y + d, A.x + 520, A.y + d, 76, 'street', A.x, A.y + d); if (g) sides.push(g); }
        let second = null; if (zone === 'suburb') { const d = (horiz ? (A.y < c.y ? 1 : -1) : (A.x < c.x ? 1 : -1)) * 520; second = horiz ? street(A.x - half + 200, A.y + d, A.x + half - 200, A.y + d, 80, 'street', A.x, A.y + d) : street(A.x + d, A.y - half + 200, A.x + d, A.y + half - 200, 80, 'street', A.x + d, A.y); }
        let n = alongLots(main, mix, 8); if (second) n += alongLots(second, mix, 10 - n); for (const g of sides) n += alongLots(g, mix, Math.max(0, 12 - n));
        for (let k = 0; k < 3; k++) rect('field', o.x + 250 + rng() * (SECT - 500), o.y + 250 + rng() * (SECT - 500), 180 + rng() * 120, 140 + rng() * 80, { crop: key === 'flooded' ? 'paddy' : 'veg', s: (rng() * 1e9) | 0 });
      }
    }
  } else if (zone === 'farm') {
    // 농지대: 공용 차선 위 농로 격자(가로 두 줄 + 서쪽 경계 세로 한 줄) — 이웃 농지 영토의 농로와 그대로 이어진다.
    // 농로 사이 구획을 반듯한 밭으로 가득 채우고, 한 구획에는 농가 · 창고.
    const B = SECT / 3, crops = key === 'flooded' ? ['paddy', 'paddy', 'veg', 'paddy'] : key === 'desert' ? ['orchard', 'dry', 'dry', 'veg'] : ['grain', 'veg', 'orchard', 'grain', 'grain'];
    const hs = [1, 2].map(k => street(o.x, o.y + k * B, o.x + SECT, o.y + k * B, 60, 'dirt', c.x, o.y + k * B));
    const vs = street(o.x, o.y, o.x, o.y + SECT, 60, 'dirt', o.x, c.y);
    const main = hs.find(Boolean) || vs;
    if (main) {
      connect(main.x1 === main.x2 ? main.x1 : c.x, main.y1 === main.y2 ? main.y1 : c.y);
      const fk = (rng() * 3) | 0; let farm = 0;
      // 구획: 가로 띠 3개(차선 사이), 서쪽 세로 농로 옆은 비운다
      const bands = [[o.y, o.y + B], [o.y + B, o.y + 2 * B], [o.y + 2 * B, o.y + SECT]];
      bands.forEach(([ya, yb], bi) => {
        const top = ya + (bi > 0 ? 30 + 22 : 22), bot = yb - (bi < 2 ? 30 + 22 : 22), dep = bot - top;
        if (bi === fk && hs[Math.min(bi, 1)] && !farm) farm = alongLots(hs[Math.min(bi, 1)], { house: 1 }, 1) + alongLots(hs[Math.min(bi, 1)], { garage: 1 }, 1);
        for (let x = o.x + 30 + 22; x < o.x + SECT - 120;) {
          const w = Math.min(o.x + SECT - 18 - x, 240 + rng() * 220), cx = x + w / 2, crop = crops[(rng() * crops.length) | 0], sd = (rng() * 1e9) | 0;
          if (!rect('field', cx, top + dep / 2, w, dep, { crop, s: sd, rot: 1 })) { // 막히면(도로 · 건물 · 물) 위아래 반쪽씩
            rect('field', cx, top + dep / 4 - 6, w, dep / 2 - 12, { crop, s: sd, rot: 1 }); rect('field', cx, top + dep * 3 / 4 + 6, w, dep / 2 - 12, { crop, s: sd + 1, rot: 1 });
          }
          x += w + 18;
        }
      });
    }
  } else if (zone === 'mine') {
    // 광산 지구: 큰 노천 구덩이(최대 두 개) + 선광 부지(건물) + 운반로 + 폐석 더미
    const crystal = key === 'crystal' || key === 'snowpeak', pits = [];
    const tryPit = (R0, n) => { let px = c.x + (rng() - 0.5) * 600, py = c.y + (rng() - 0.5) * 600, R = R0; for (let t = 0; t < n; t++) { if (inS(px, py, R + 40) && dryRect(px, py, R * 2, R * 1.5) && !roadHit(px, py, R * 2, R * 1.5, 30) && !pits.some(q => Math.abs(q.x - px) < q.R + R + 120 && Math.abs(q.y - py) < (q.R + R) * 0.75 + 120)) return { x: px, y: py, R }; px = o.x + 200 + R + rng() * (SECT - 400 - 2 * R); py = o.y + 200 + R * 0.75 + rng() * (SECT - 400 - 1.5 * R); R = Math.max(260, R * 0.93); } return null; };
    const p1 = tryPit(560 + rng() * 220, 14); if (p1) pits.push(p1);
    const p2 = p1 && tryPit(300 + rng() * 160, 10); if (p2) pits.push(p2);
    for (const q of pits) { P.dec.push({ t: 'pit', x: q.x, y: q.y, w: q.R * 2, h: q.R * 1.5, crystal, s: (rng() * 1e9) | 0 }); P.keep.push({ x: q.x, y: q.y, w: q.R * 2 + 60, h: q.R * 1.5 + 60 }); }
    if (p1) {
      const { x: px, y: py, R } = p1;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const yx = px + dx * (R + 360), yy = py + dy * (R * 0.75 + 320);
        if (!rect('yard', yx, yy, 620, 440, { s: (rng() * 1e9) | 0 }) && !rect('yard', yx, yy, 520, 380, { s: (rng() * 1e9) | 0 })) continue;
        pushRoad(px + dx * R * 0.7, py + dy * R * 0.5, yx - dx * 260, yy - dy * 190, 60, 'dirt');
        if (p2) pushRoad(p2.x, p2.y + p2.R * 0.75 * (p2.y < yy ? 1 : -1) * 0.7, yx, yy + (p2.y < yy ? -190 : 190), 60, 'dirt');
        connect(yx, yy + 190);
        lot('garage', yx - 130, yy - 50) || lot('garage', yx + 130, yy - 50); lot('power', yx + 110, yy + 40) || lot(rng() < 0.5 ? 'bunker' : 'comms', yx + 150, yy + 60);
        break;
      }
      for (let k = 0; k < 9; k++) { const q = pits[k % pits.length], a = rng() * TAU, d = q.R + 140 + rng() * 220, x = q.x + Math.cos(a) * d, y = q.y + Math.sin(a) * d * 0.8, r = 46 + rng() * 40; if (inS(x, y, r + 20) && luFree(x, y, r) && !roadHit(x, y, r * 2, r * 2, 10) && !areaHit(x, y, r * 2, r * 2, 10, false) && !bldHit(x, y, r * 2, r * 2, 10)) P.obs.push({ x, y, r, kind: crystal ? 'crystalB' : 'rock' }); }
    }
  } else if (zone === 'industrial') {
    const A = anchor(c.x + (rng() - 0.5) * 300, c.y + (rng() - 0.5) * 300);
    if (A && (rect('yard', A.x, A.y, 1200, 860, { s: (rng() * 1e9) | 0 }) || rect('yard', A.x, A.y, 860, 640, { s: (rng() * 1e9) | 0 }))) {
      const Y = P.dec[P.dec.length - 1], sy = Y.y + Y.h / 2 + 70;
      const g = street(Y.x - Y.w / 2 - 100, sy, Y.x + Y.w / 2 + 100, sy, 100, 'street', Y.x, sy); if (g) connect(Y.x, sy);
      lot('factory', Y.x - Y.w / 4, Y.y - Y.h / 4); lot('factory', Y.x + Y.w / 4, Y.y - Y.h / 4); lot('power', Y.x - Y.w / 4, Y.y + Y.h / 5) || lot('garage', Y.x - Y.w / 4, Y.y + Y.h / 5); lot('garage', Y.x + Y.w / 4, Y.y + Y.h / 5);
      for (let k = 0; k < 4; k++) { const x = Y.x - Y.w / 2 + 70 + k * 120, y = Y.y + Y.h / 2 - 60; if (luFree(x, y, 50) && !bldHit(x, y, 100, 100, 6)) P.obs.push({ x, y, r: 46, kind: 'tank' }); }
    }
  } else if (zone === 'outpost' || zone === 'ruins') {
    const A = anchor(c.x + (rng() - 0.5) * 500, c.y + (rng() - 0.5) * 500);
    if (A && rect('yard', A.x, A.y, 760, 560, { s: (rng() * 1e9) | 0, fence: true })) {
      connect(A.x, A.y + 280);
      const mix = zone === 'outpost' ? ['comms', 'lab', 'bunker'] : ['lab', 'bunker'];
      lot(mix[0], A.x - 170, A.y - 90); lot(mix[1], A.x + 190, A.y - 70); if (mix[2]) lot(mix[2], A.x, A.y + 150);
    }
  }
  return P;
}
// ---------- 영토를 불러올 때 (owLoad 에서 지형보다 먼저) ----------
function luLoad(i, rec, fits, circ, keep) {
  const o = sectorOrigin(i); for (const g of luHwQuery(o.x - 200, o.y - 200, o.x + SECT + 200, o.y + SECT + 200)) keep.push({ seg: g }); // 간선 위에는 지형 장애물 없음
  const P = luPlan(i); if (P.zone === 'wild') return;
  const list = [];
  for (const q of P.bld) {
    const T = BTYPES[q.type], id = `ow${i}_${q.k}`;
    const hw = T.w / 2 - 12, hh = T.h / 2 - 12; // 건물 사각형 위 9점으로 검사 (원으로 보면 옆 건물과 너무 떨어져야 한다)
    if (![[0, 0], [-hw, -hh], [hw, -hh], [-hw, hh], [hw, hh], [0, -hh], [0, hh], [-hw, 0], [hw, 0], [0, T.h / 2 + 18]].every(([dx, dy]) => fits(q.x + dx, q.y + dy, 8, 4))) continue; // 플레이어 시설 · 거점 · 군락 · 상자 자리는 비운다
    const ob = addRectObs(q.x, q.y, T.w - 10, T.h - 14, 'house'); ob.bid = id; ob.sec = i; OBST.grid.add(ob); rec.rect.push(ob);
    const rr = luRng(i, 50 + q.k), vr = rr(), fl = T.fl[0] + Math.floor(vr * (T.fl[1] - T.fl[0] + 1));
    const b = { k: 'bldg', id, type: q.type, sec: i, x: q.x, y: q.y, w: T.w, h: T.h, r: Math.hypot(T.w, T.h) / 2, floors: fl, basement: T.base >= 1 || rr() < T.base, v: (vr * 4) | 0, door: { x: q.x, y: q.y + T.h / 2 + 18 }, ow: true };
    list.push(b);
  }
  for (const q of P.obs) if (fits(q.x, q.y, q.r, 6)) circ(q.x, q.y, q.r, q.kind);
  for (const k of P.keep) keep.push(k); // 이 뒤로 지형 장애물 · 위험 지대 · 풀숲은 길 · 밭 · 부지 위에 생기지 않는다
  if (list.length) {
    const ids = new Set(list.map(b => b.id)); G.bldgs = (G.bldgs || []).filter(b => !ids.has(b.id)).concat(list); G.bldIndex = G.bldIndex || {}; for (const b of list) G.bldIndex[b.id] = b; // 같은 건물이 두 번 들어가지 않게
    const prev = rec.unload; rec.unload = () => { if (prev) prev(); const cur = G.ib && G.ib.b, set = new Set(list.filter(b => b !== cur)); G.bldgs = (G.bldgs || []).filter(b => !set.has(b)); for (const b of set) if (G.bldIndex) delete G.bldIndex[b.id]; }; // 들어가 있는 건물만 남긴다
  }
}
// ---------- 지형 청크 굽기 (bakeChunk 에서) ----------
const LU_CROP = { grain: ['#8a7a3a', '#9c8a44', '#6e6430'], veg: ['#3e5a2a', '#4f6e32', '#2f4622'], orchard: ['#3a4a26', '#24351a', '#4a5a30'], dry: ['#7a6a46', '#8a7a52', '#5e5236'], paddy: ['#3a5a52', '#4a6e5a', '#2c463e'] };
function luBake(g, x0, y0) {
  const x1 = x0 + GCH, y1 = y0 + GCH, inB = d => { const b = d.x1 !== undefined ? [Math.min(d.x1, d.x2) - d.w, Math.min(d.y1, d.y2) - d.w, Math.max(d.x1, d.x2) + d.w, Math.max(d.y1, d.y2) + d.w] : [d.x - d.w / 2 - 20, d.y - d.h / 2 - 20, d.x + d.w / 2 + 20, d.y + d.h / 2 + 20]; return !(b[2] < x0 || b[0] > x1 || b[3] < y0 || b[1] > y1); };
  const snowAt = (x, y) => { const k = secTerrKey(sectorIdx(x, y)); return k === 'snowpeak' || k === 'crystal'; };
  const s0 = sectorIdx(x0, y0), s1 = sectorIdx(x1, y1), gx0 = s0 % GW, gy0 = (s0 / GW) | 0, gx1 = s1 % GW, gy1 = (s1 / GW) | 0;
  const areas = [], roads = [];
  for (let gy = Math.max(0, gy0 - 3); gy <= Math.min(GH - 1, gy1 + 3); gy++) for (let gx = Math.max(0, gx0 - 3); gx <= Math.min(GW - 1, gx1 + 3); gx++) {
    const near = gx >= gx0 && gx <= gx1 && gy >= gy0 && gy <= gy1; // 연결로만 이웃 영토 밖으로 나간다
    const P = luPlan(gy * GW + gx); if (P.zone === 'wild') continue;
    for (const d of P.dec) { if (!inB(d)) continue; if (d.x1 !== undefined) roads.push(d); else if (near) areas.push(d); }
  }
  for (const d of areas) luDraw(g, d, snowAt(d.x, d.y));
  for (const d of luHwQuery(x0 - 200, y0 - 200, x1 + 200, y1 + 200)) if (inB(d)) roads.push(d);
  luDrawRoads(g, roads, snowAt);
}
// 도로는 겹으로 그린다: 모든 도로의 같은 층을 한꺼번에 칠하므로 겹치거나 만나는 곳에 경계선이 남지 않고 한 도로처럼 이어진다.
//  흙길 → 보도 → 가장자리 선 → 포장면 → 중앙선(전역 위상 · 교차로 안은 비움)
function luDrawRoads(g, roads, snowAt) {
  if (!roads.length) return;
  const sn = new Map(); for (const d of roads) sn.set(d, snowAt((d.x1 + d.x2) / 2, (d.y1 + d.y2) / 2));
  const paved = roads.filter(d => d.t !== 'dirt'), dirt = roads.filter(d => d.t === 'dirt');
  g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
  const pass = (list, col, wd) => { for (const d of list) { g.strokeStyle = col(d); g.lineWidth = wd(d); g.beginPath(); g.moveTo(d.x1, d.y1); g.lineTo(d.x2, d.y2); g.stroke(); } };
  pass(dirt, d => sn.get(d) ? '#8c9094' : '#4e3e2a', d => d.w + 8);   // 흙길 가장자리
  pass(dirt, d => sn.get(d) ? '#a8acb0' : '#6e5a3e', d => d.w);
  pass(paved, d => sn.get(d) ? '#8a9098' : '#6a665c', d => d.w + 22); // 보도
  pass(paved, () => '#26262a', d => d.w + 3);                        // 가장자리 선 (합친 바깥 테두리만 남는다)
  pass(paved, d => sn.get(d) ? '#5c6068' : '#3a3a3c', d => d.w - 3); // 포장면
  // 중앙선: 방향을 정규화한 전역 위상으로 끊어 그려 같은 선 위 도로는 점선이 정확히 겹친다. 다른 방향 도로 안(교차로)은 비운다
  g.globalAlpha = 0.7; g.strokeStyle = '#c8b060'; g.lineWidth = 4; g.lineCap = 'butt'; g.beginPath();
  for (const d of paved) {
    let ux = d.x2 - d.x1, uy = d.y2 - d.y1; const Ln = Math.hypot(ux, uy); if (Ln < 1) continue; ux /= Ln; uy /= Ln; if (ux < -1e-6 || (Math.abs(ux) < 1e-6 && uy < 0)) { ux = -ux; uy = -uy; }
    const ang = Math.atan2(uy, ux), cross = paved.filter(e => { if (e === d) return false; let da = Math.abs(ang - Math.atan2(e.y2 - e.y1, e.x2 - e.x1)) % Math.PI; if (da > Math.PI / 2) da = Math.PI - da; return da > 0.3 && !(Math.max(e.x1, e.x2) + e.w < Math.min(d.x1, d.x2) || Math.min(e.x1, e.x2) - e.w > Math.max(d.x1, d.x2) || Math.max(e.y1, e.y2) + e.w < Math.min(d.y1, d.y2) || Math.min(e.y1, e.y2) - e.w > Math.max(d.y1, d.y2)); });
    const sx = d.x1, sy = d.y1, dirS = (d.x2 - d.x1) * ux + (d.y2 - d.y1) * uy > 0 ? 1 : -1, u0 = sx * ux + sy * uy;
    for (let t = 0; t < Ln; ) { // t = 시작점에서 거리
      const u = u0 + dirS * t, ph = ((u % 66) + 66) % 66, on = ph < 36, rem = dirS > 0 ? (on ? 36 - ph : 66 - ph) : (on ? ph || 36 : ph - 36 || 30), step = Math.min(Ln - t, Math.max(1, rem));
      if (on) { const ax = sx + (d.x2 - d.x1) / Ln * t, ay = sy + (d.y2 - d.y1) / Ln * t, bx = sx + (d.x2 - d.x1) / Ln * (t + step), by = sy + (d.y2 - d.y1) / Ln * (t + step), mx = (ax + bx) / 2, my = (ay + by) / 2;
        if (!cross.some(e => luSegNear(e, mx, my).d < e.w / 2 + 10)) { g.moveTo(ax, ay); g.lineTo(bx, by); } }
      t += step;
    }
  }
  g.stroke(); g.restore();
}
function luDraw(g, d, snow) {
  g.save();
  if (d.t === 'street' || d.t === 'dirt' || d.t === 'hw') {
    const st = d.t !== 'dirt';
    g.lineCap = 'round';
    if (st) { g.strokeStyle = snow ? '#8a9098' : '#6a665c'; g.lineWidth = d.w + 22; g.beginPath(); g.moveTo(d.x1, d.y1); g.lineTo(d.x2, d.y2); g.stroke(); } // 보도
    g.strokeStyle = st ? (snow ? '#5c6068' : '#3a3a3c') : (snow ? '#a8acb0' : '#6e5a3e'); g.globalAlpha = st ? 1 : 0.85; g.lineWidth = d.w; g.beginPath(); g.moveTo(d.x1, d.y1); g.lineTo(d.x2, d.y2); g.stroke();
    if (st) { g.globalAlpha = 0.7; g.strokeStyle = '#c8b060'; g.lineWidth = 4; g.setLineDash([36, 30]); g.beginPath(); g.moveTo(d.x1, d.y1); g.lineTo(d.x2, d.y2); g.stroke(); g.setLineDash([]);
      g.globalAlpha = 0.25; g.strokeStyle = '#000'; g.lineWidth = 2; for (const s of [-1, 1]) { const L = Math.hypot(d.x2 - d.x1, d.y2 - d.y1) || 1, nx = -(d.y2 - d.y1) / L * s * d.w / 2, ny = (d.x2 - d.x1) / L * s * d.w / 2; g.beginPath(); g.moveTo(d.x1 + nx, d.y1 + ny); g.lineTo(d.x2 + nx, d.y2 + ny); g.stroke(); } }
    else { g.globalAlpha = 0.35; g.strokeStyle = '#3e3020'; g.lineWidth = 6; const L = Math.hypot(d.x2 - d.x1, d.y2 - d.y1) || 1, nx = -(d.y2 - d.y1) / L * d.w * 0.22, ny = (d.x2 - d.x1) / L * d.w * 0.22; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(d.x1 + nx * s, d.y1 + ny * s); g.lineTo(d.x2 + nx * s, d.y2 + ny * s); g.stroke(); } } // 바퀴 자국
  } else if (d.t === 'field') {
    const C = LU_CROP[d.crop] || LU_CROP.veg, r = mulberry32(d.s), x = d.x - d.w / 2, y = d.y - d.h / 2;
    g.fillStyle = snow ? '#9aa0a0' : C[0]; g.globalAlpha = 0.9; g.fillRect(x, y, d.w, d.h);
    g.globalAlpha = 0.6;
    if (d.crop === 'orchard') { for (let yy = y + 30; yy < y + d.h - 20; yy += 54) for (let xx = x + 30; xx < x + d.w - 20; xx += 54) { g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.arc(xx + 4, yy + 5, 17, 0, TAU); g.fill(); g.fillStyle = C[1 + ((r() * 2) | 0)]; g.beginPath(); g.arc(xx, yy, 16 + r() * 4, 0, TAU); g.fill(); } }
    else if (d.crop === 'paddy') { g.fillStyle = 'rgba(120,170,180,0.35)'; g.fillRect(x + 8, y + 8, d.w - 16, d.h - 16); g.strokeStyle = '#4a3a26'; g.lineWidth = 7; g.globalAlpha = 0.8; g.strokeRect(x + 3, y + 3, d.w - 6, d.h - 6); g.fillStyle = C[1]; g.globalAlpha = 0.7; for (let yy = y + 20; yy < y + d.h - 12; yy += 22) for (let xx = x + 18; xx < x + d.w - 12; xx += 22) g.fillRect(xx, yy, 4, 7); }
    else { g.strokeStyle = C[d.crop === 'dry' ? 2 : 1]; g.lineWidth = d.crop === 'grain' ? 5 : 9; const vert = d.rot ? 0 : 1; if (vert) for (let xx = x + 12; xx < x + d.w - 6; xx += 18) { g.beginPath(); g.moveTo(xx, y + 6); g.lineTo(xx, y + d.h - 6); g.stroke(); } else for (let yy = y + 12; yy < y + d.h - 6; yy += 18) { g.beginPath(); g.moveTo(x + 6, yy); g.lineTo(x + d.w - 6, yy); g.stroke(); }
      if (d.crop !== 'grain') { g.fillStyle = C[2]; for (let k = 0; k < d.w * d.h / 2600; k++) { g.beginPath(); g.arc(x + 8 + r() * (d.w - 16), y + 8 + r() * (d.h - 16), 3 + r() * 4, 0, TAU); g.fill(); } } }
    // 울타리 · 두렁
    g.globalAlpha = 0.85; g.strokeStyle = '#3a2c1c'; g.lineWidth = 3; g.setLineDash([14, 8]); g.strokeRect(x, y, d.w, d.h); g.setLineDash([]);
  } else if (d.t === 'yard') {
    const r = mulberry32(d.s), x = d.x - d.w / 2, y = d.y - d.h / 2;
    g.fillStyle = snow ? '#7e848a' : '#57544e'; g.globalAlpha = 0.92; g.fillRect(x, y, d.w, d.h);
    g.globalAlpha = 0.25; g.strokeStyle = '#000'; g.lineWidth = 1.5; for (let xx = x + 60; xx < x + d.w; xx += 60) { g.beginPath(); g.moveTo(xx, y); g.lineTo(xx, y + d.h); g.stroke(); } for (let yy = y + 60; yy < y + d.h; yy += 60) { g.beginPath(); g.moveTo(x, yy); g.lineTo(x + d.w, yy); g.stroke(); }
    g.globalAlpha = 0.3; for (let k = 0; k < d.w * d.h / 40000; k++) { g.fillStyle = r() < 0.5 ? '#2a2622' : '#6a4a2a'; g.beginPath(); g.ellipse(x + r() * d.w, y + r() * d.h, 10 + r() * 26, 6 + r() * 14, r() * 3, 0, TAU); g.fill(); }
    if (d.fence) { g.globalAlpha = 0.9; g.strokeStyle = '#2a2a2a'; g.lineWidth = 4; g.setLineDash([10, 6]); g.strokeRect(x - 6, y - 6, d.w + 12, d.h + 12); g.setLineDash([]); }
  } else if (d.t === 'park') {
    const r = mulberry32(d.s), x = d.x - d.w / 2, y = d.y - d.h / 2;
    g.globalAlpha = 0.9; g.fillStyle = snow ? '#9aa4a8' : '#3c4e2c'; g.fillRect(x, y, d.w, d.h);
    g.strokeStyle = '#7a7466'; g.lineWidth = 16; g.globalAlpha = 0.8; g.beginPath(); g.moveTo(x, d.y); g.lineTo(x + d.w, d.y); g.moveTo(d.x, y); g.lineTo(d.x, y + d.h); g.stroke();
    for (let k = 0; k < 10; k++) { const px = x + 30 + r() * (d.w - 60), py = y + 30 + r() * (d.h - 60); if (Math.abs(px - d.x) < 24 || Math.abs(py - d.y) < 24) continue; g.globalAlpha = 0.35; g.fillStyle = '#000'; g.beginPath(); g.arc(px + 5, py + 6, 22, 0, TAU); g.fill(); g.globalAlpha = 0.85; g.fillStyle = r() < 0.5 ? '#2e4422' : '#3e5a2a'; g.beginPath(); g.arc(px, py, 20 + r() * 6, 0, TAU); g.fill(); }
  } else if (d.t === 'pit') {
    const r = mulberry32(d.s), cols = d.crystal ? ['#6a7090', '#56607e', '#44506c', '#323c58', '#26304a'] : ['#6a5a48', '#58493a', '#47392d', '#372c22', '#2a2119'];
    for (let k = 0; k < 5; k++) { const f = 1 - k * 0.18; g.globalAlpha = 0.95; g.fillStyle = cols[k]; g.beginPath(); g.ellipse(d.x, d.y + k * 6, d.w / 2 * f, d.h / 2 * f, 0, 0, TAU); g.fill(); g.globalAlpha = 0.4; g.strokeStyle = d.crystal ? '#a8b8e0' : '#8a7458'; g.lineWidth = 3; g.stroke(); }
    if (d.crystal) { g.globalAlpha = 0.8; for (let k = 0; k < 14; k++) { const a = r() * TAU, rr = r() * 0.55; g.fillStyle = r() < 0.5 ? '#9fd8ff' : '#c4a8ff'; const x = d.x + Math.cos(a) * d.w / 2 * rr, y = d.y + Math.sin(a) * d.h / 2 * rr; g.beginPath(); g.moveTo(x, y - 12); g.lineTo(x + 6, y); g.lineTo(x, y + 6); g.lineTo(x - 6, y); g.closePath(); g.fill(); } }
    g.globalAlpha = 0.5; g.fillStyle = '#1a1410'; g.beginPath(); g.ellipse(d.x, d.y + 30, d.w * 0.09, d.h * 0.08, 0, 0, TAU); g.fill(); // 갱구
  }
  g.restore();
}
// 지형 장애물 · 풀숲이 길 · 밭 · 부지에 생기지 않게 (owLoad 의 fits · 장식에서)
function luKeepHit(keep, x, y, r) { for (const q of keep) { if (q.seg) { if (luSegRect(q.seg, x, y, r * 2, r * 2, 0)) return true; } else if (Math.abs(x - q.x) < q.w / 2 + r && Math.abs(y - q.y) < q.h / 2 + r) return true; } return false; }
// 새로 만드는 영토의 군락 · 상자 · 생존자 · 거점 자리가 계획된 건물 · 광산 위에 생기지 않게 (genOpenSector 에서)
function luBlocked(i, x, y, pad) {
  const P = luPlan(i); if (P.zone === 'wild') return false;
  for (const q of P.bld) { const T = BTYPES[q.type]; if (Math.abs(x - q.x) < T.w / 2 + pad && Math.abs(y - q.y) < T.h / 2 + 40 + pad) return true; }
  for (const d of P.dec) if (d.t === 'pit' && Math.abs(x - d.x) < d.w / 2 + pad && Math.abs(y - d.y) < d.h / 2 + pad) return true;
  return false;
}
// 지도 표시용: 영토 이름 옆에 쓰임새 (영토 정보 · 지도 선택)
function luZoneName(i) { const z = luPlan(i).zone; if (z === 'wild') return ''; if (z === 'urban' || z === 'suburb') { const c = sectorCenter(i), cd = luCityDist(c.x, c.y); if (cd.d < luUrbanR(cd.c) + 6000) return `${cd.c.name} ${z === 'urban' ? '시가지' : '교외'}`; } return LU_ZONE_NAME[z]; }
