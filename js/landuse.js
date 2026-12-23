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
const LU_ZONE_NAME = { power: '발전소 지대', urban: '도심', town: '역 마을', suburb: '교외 주택가', farm: '농지', mine: '광산', industrial: '산업단지', outpost: '관측 기지', ruins: '고대 유적', wild: '황야' };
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
// 3×3 영토 덩어리 산업 용도 (간선과 무관 — 간선망이 이 덩어리들로도 길을 낸다)
//  산업단지: 도시 교외 바깥 6~30 km, 공업 · 대도시권 · 평지(오염 · 사막 · 침수 포함) 덩어리 일부 (실제 국가 · 일반 산업단지처럼 도시 근교 · 간선변)
//  발전소: 바닷가 덩어리 일부 (실제 화력 · 원자력 발전소처럼 냉각수를 쓰는 해안)
const LU_CK = new Map();
function luClusterKind(i) {
  const gx = i % GW, gy = (i / GW) | 0, ck = Math.floor(gy / 3) * 1000 + Math.floor(gx / 3); if (LU_CK.has(ck)) return LU_CK.get(ck);
  const ci = Math.min(GH - 1, Math.floor(gy / 3) * 3 + 1) * GW + Math.min(GW - 1, Math.floor(gx / 3) * 3 + 1), c = sectorCenter(ci), key = secTerrKey(ci), cl = k => sectorHash(320000 + k * 7919 + ck, 1);
  let r = null;
  if (!ATLAS.water(c.x, c.y) && !luLegacy(c.x, c.y, 2000) && key !== 'crystal' && key !== 'abyss') {
    const cd = luCityDist(c.x, c.y), uR = luUrbanR(cd.c), flat = key === 'industrial' || key === 'metro' || key === 'blight' || key === 'desert' || key === 'flooded';
    const coast = [[3000, 0], [-3000, 0], [0, 3000], [0, -3000]].some(([dx, dy]) => ATLAS.water(c.x + dx, c.y + dy));
    if (coast && cd.d > uR + 4000 && cl(7) < 0.16) r = 'power';
    else if (flat && cd.d > uR + 6000 && cd.d < uR + 30000 && cl(6) < (cd.c.kind === 'industry' ? 0.55 : 0.28)) r = 'industrial';
    else if (key === 'industrial' && cl(1) < 0.2) r = 'mine';
    else if ((key === 'volcanic' || key === 'canyon') && cl(3) < (key === 'volcanic' ? 0.32 : 0.36)) r = 'mine';
    else if (key === 'desert' && cl(3) < 0.22) r = 'mine';
    else if (key === 'snowpeak' && cl(3) < 0.18) r = 'mine';
  }
  LU_CK.set(ck, r); return r;
}
// 광산 영토(지형 덩어리 값만 — 간선과 무관): luZone 의 광산 판정과 같은 식
function luMineSecWet(i) { return false; }
function luMineSec(i) {
  const key = secTerrKey(i), gx = i % GW, gy = (i / GW) | 0, cl = k => sectorHash(320000 + k * 7919 + Math.floor(gy / 3) * 1000 + Math.floor(gx / 3), 1), h1 = sectorHash(300000 + i, 1);
  switch (key) { case 'industrial': return cl(1) < 0.2; case 'desert': return cl(3) < 0.22 && h1 < 0.92; case 'volcanic': return cl(3) < 0.32 && h1 < 0.92; case 'canyon': case 'crystal': return cl(3) < 0.36 && h1 < 0.92; case 'snowpeak': return cl(3) < 0.18 && h1 < 0.9; }
  return false;
}
function luZone(i) {
  ensureMeta(i); const m = SECTORS[i];
  if (!m || !m.open || m.sea || m.city || (m.land || 0) < 6) return 'wild';
  const c = sectorCenter(i), h = k => sectorHash(300000 + i, k), key = secTerrKey(i), gx0 = i % GW, gy0 = (i / GW) | 0;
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
  if (key !== 'crystal' && key !== 'abyss') { luHighways(); const o = sectorOrigin(i); const v = LU_CROSS_SEC.get(i); if (v === 2 || (v === 1 && h(4) < 0.55)) return 'town'; } // 면 소재지(2)는 항상 마을, 국도 교차로(1)는 55%
  // 3×3 영토 덩어리 단위 값 — 농지대 · 광산 지구가 조각나지 않고 넓게 이어진다
  const gx = i % GW, gy = (i / GW) | 0, cl = (k, n) => sectorHash(320000 + k * 7919 + Math.floor(gy / (n || 3)) * 1000 + Math.floor(gx / (n || 3)), 1);
  const farmable = key === 'blight' || key === 'flooded' || key === 'desert' || key === 'metro' || key === 'industrial';
  { const k = luClusterKind(i); if (k === 'industrial') return h(1) < 0.9 ? k : 'wild'; if (k === 'power') { const cg = (Math.floor(gy0 / 3) * 3 + 1) * GW + Math.floor(gx0 / 3) * 3 + 1; return i === cg ? 'power' : h(1) < 0.35 ? 'industrial' : 'wild'; } } // 발전소는 덩어리마다 하나 (둘레는 관련 공장) // 발전소 · 산업단지 덩어리
  // 도시 둘레 농지대: 교외 바깥 12 km (실제 도시 근교 농업처럼)
  if (farmable && cd.d < uR + 18000 && h(5) < 0.97) return 'farm';
  switch (key) {
    case 'industrial': return cl(1) < 0.2 && !luMineSecWet(i) ? 'mine' : h(1) < 0.45 ? 'industrial' : 'wild';
    case 'metro': { const gx = i % GW, gy = (i / GW) | 0, cl = sectorHash(310000 + ((gy >> 2) * 1000 + (gx >> 2)), 1); // 4×4 영토 덩어리로 묶어 조각나지 않은 시가지
      return cl < 0.62 ? (h(1) < 0.9 ? 'urban' : 'industrial') : h(1) < 0.55 ? 'suburb' : h(1) < 0.75 ? 'industrial' : 'wild'; }
    case 'blight': return cl(2) < 0.6 ? 'farm' : 'wild';
    case 'flooded': return cl(2) < 0.55 ? 'farm' : 'wild';
    case 'desert': return cl(3) < 0.22 && h(1) < 0.92 ? 'mine' : cl(2) < 0.3 ? 'farm' : 'wild';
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
const LU_EDGE_Z = new Set(['farm', 'mine', 'industrial', 'power', 'depot', 'ruins', 'outpost', 'suburb', 'town']); // 영토 경계 60 은 비워 이웃의 연결로가 지나간다
let LU_HW = null, LU_CROSS = [], LU_CROSS_SEC = new Map();
function luLegacy(x, y, pad) { pad = pad || 0; return x > LOX - pad && x < LOX + LEGW + pad && y > LOY - pad && y < LOY + LEGW + pad; }
function luHighways() {
  if (LU_HW) return LU_HW;
  // 대한민국 도로망을 본뜬 계층 (2026-12-22c1)
  //  ① 고속도로(폭 150): 도시 · 주요 역끼리 — 상대 이웃 그래프(RNG)로 고른 간선만. 남북 · 동서 축처럼 큰 도시를 차례로 꿴다
  //  ② 국도(폭 110): 모든 역 마을 · 면 소재지(빈 땅을 약 26 km 간격으로 채운 마을)끼리 RNG, 최대 42 km
  //  경로는 4 km 격자 칸 위 최단 경로(산 · 물 회피) — 모든 도로가 같은 칸 그래프를 쓰므로 겹치는 구간은 한 도로로 합쳐지고,
  //  만나는 곳은 그대로 교차로가 된다(나란히 겹친 두 길 · 끊긴 이음새 없음). 선로 칸은 비싸게(따로 달린다).
  const PR = ATLAS.PR, PN = ATLAS.PN, rail = new Set(), road = new Map(), node = new Map();
  for (const L of ATLAS.RAILS) for (const n of L.nodes) rail.add(n.ci);
  const cost = ci => rail.has(ci) ? 4 : road.has(ci) ? 0.4 : 1;
  const nodeOf = (ci, fix) => { let n = node.get(ci); if (!n) { n = { ci, x: (ci % PN) * PR + PR / 2, y: ((ci / PN) | 0) * PR + PR / 2, nb: new Map(), fix: false }; node.set(ci, n); } if (fix && !n.fix) { n.x = fix.x; n.y = fix.y; n.fix = true; } return n; };
  // 육지 덩어리 (8방향) — 다른 섬 · 대륙끼리는 길을 찾지 않는다
  const comp = new Int32Array(PN * PN).fill(-1); { let id = 0; for (let s0 = 0; s0 < PN * PN; s0++) { if (comp[s0] >= 0 || ATLAS.water((s0 % PN) * PR + PR / 2, ((s0 / PN) | 0) * PR + PR / 2)) continue; const st = [s0]; comp[s0] = id; while (st.length) { const u = st.pop(), ux = u % PN, uy = (u / PN) | 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const nx = ux + dx, ny = uy + dy; if (nx < 0 || ny < 0 || nx >= PN || ny >= PN) continue; const v = ny * PN + nx; if (comp[v] >= 0 || ATLAS.water(nx * PR + PR / 2, ny * PR + PR / 2)) continue; comp[v] = id; st.push(v); } } id++; } }
  const cellOf = p => clamp(Math.floor(p.y / PR), 0, PN - 1) * PN + clamp(Math.floor(p.x / PR), 0, PN - 1);
  const compOf = p => { const c0 = cellOf(p); if (comp[c0] >= 0) return comp[c0]; const cx = c0 % PN, cy = (c0 / PN) | 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const v = (cy + dy) * PN + cx + dx; if (v >= 0 && v < PN * PN && comp[v] >= 0) return comp[v]; } return -1; };
  // 마을(노드)
  const major = ATLAS.CITIES.map(c => ({ x: c.x, y: c.y, m: 1 })).concat(Object.values(ATLAS.STOP_PT).map(q => ({ x: q.x, y: q.y, m: 1 })));
  const towns = major.slice();
  const far = (x, y, r) => towns.every(t => Math.abs(t.x - x) > r || Math.abs(t.y - y) > r || Math.hypot(t.x - x, t.y - y) > r);
  if (typeof railStations === 'function') for (const st of railStations()) if (!st.city && far(st.x, st.y, 6000)) towns.push({ x: st.x, y: st.y, st: 1 });
  // 면 소재지(지방도 마을): 빈 땅을 약 15 km 간격으로 채운다 (다른 마을 8 km 안이면 생략)
  const VS = 15000, VN = Math.ceil(WORLD / VS), villages = [];
  const tb = new Map(), TB = 20000, tkey = (x, y) => Math.floor(y / TB) * 1000 + Math.floor(x / TB), tadd = t => { const k = tkey(t.x, t.y); (tb.get(k) || tb.set(k, []).get(k)).push(t); };
  const tnear = (x, y, r) => { const out = []; const g0 = Math.floor((x - r) / TB), g1 = Math.floor((x + r) / TB), h0 = Math.floor((y - r) / TB), h1 = Math.floor((y + r) / TB); for (let gy = h0; gy <= h1; gy++) for (let gx = g0; gx <= g1; gx++) { const l = tb.get(gy * 1000 + gx); if (l) for (const t of l) if (Math.abs(t.x - x) <= r && Math.abs(t.y - y) <= r) out.push(t); } return out; };
  for (const t of towns) tadd(t);
  for (let gy = 0; gy < VN; gy++) for (let gx = 0; gx < VN; gx++) { const k = gy * 1000 + gx, x = (gx + 0.2 + sectorHash(500000 + k, 1) * 0.6) * VS, y = (gy + 0.2 + sectorHash(500000 + k, 2) * 0.6) * VS; if (ATLAS.water(x, y) || luLegacy(x, y, 4000) || cityNear(x, y, 3000) || tnear(x, y, 8000).some(t => Math.hypot(t.x - x, t.y - y) < 8000)) continue; const v = { x, y, v: 1 }; towns.push(v); villages.push(v); tadd(v); }
  // 광산 · 산업단지 · 발전소 덩어리마다 진입 마을(노드) — 국도 · 지방도가 그곳까지 들어간다
  for (let cy = 0; cy < Math.ceil(GH / 3); cy++) for (let cx = 0; cx < Math.ceil(GW / 3); cx++) { const ck = cy * 1000 + cx, clv = k => sectorHash(320000 + k * 7919 + ck, 1), ci0 = Math.min(GH - 1, cy * 3 + 1) * GW + Math.min(GW - 1, cx * 3 + 1); let ci = luClusterKind(ci0) ? ci0 : -1;
    if (ci < 0 && (clv(1) < 0.2 || clv(3) < 0.36)) for (let q = 0; q < 9 && ci < 0; q++) { const sx = cx * 3 + q % 3, sy = cy * 3 + ((q / 3) | 0); if (sx < GW && sy < GH && luMineSec(sy * GW + sx)) ci = sy * GW + sx; } // 덩어리 값이 광산 문턱 밖이면 9칸을 보지 않는다
    if (ci < 0) continue; const c = sectorCenter(ci); if (ATLAS.water(c.x, c.y)) continue; if (ATLAS.water(c.x, c.y) || cityNear(c.x, c.y, 2000) || tnear(c.x, c.y, 3000).some(t => Math.hypot(t.x - c.x, t.y - c.y) < 3000)) continue; const v = { x: c.x + 330, y: c.y + 330, v: 1, ind: 1 }; towns.push(v); tadd(v); }
  for (const t of towns) t.c = compOf(t);
  // 상대 이웃 그래프(RNG): a-b 는 둘 다에 더 가까운 제3의 마을이 없을 때만 잇는다 — 그물(삼각망) 대신 실제 도로망처럼 성긴 길
  const rng = (set, maxD, near) => { const out = []; for (const A of set) for (const B of (near ? near(A.x, A.y, maxD) : set)) { if (B === A || (B.x < A.x || (B.x === A.x && B.y <= A.y)) || A.c < 0 || A.c !== B.c) continue; const d = Math.hypot(A.x - B.x, A.y - B.y); if (d > maxD) continue; let ok = true; for (const C of (near ? near((A.x + B.x) / 2, (A.y + B.y) / 2, d) : set)) { if (C === A || C === B || Math.abs(C.x - A.x) > d || Math.abs(C.y - A.y) > d) continue; if (Math.max(Math.hypot(C.x - A.x, C.y - A.y), Math.hypot(C.x - B.x, C.y - B.y)) < d) { ok = false; break; } } if (ok) out.push([A, B, d]); } return out.sort((p, q) => p[2] - q[2]); };
  // 짧은 길은 곧은 선을 칸으로 그린 경로(평지일 때), 아니면 지형을 피하는 최단 경로
  const BW = 40, bufG = new Float32Array(BW * BW), bufF = new Int32Array(BW * BW), bufC = new Uint8Array(BW * BW), cellE = new Map();
  const eOf = ci => { let e = cellE.get(ci); if (e === undefined) { e = ATLAS.rawE((ci % PN) * PR + PR / 2, ((ci / PN) | 0) * PR + PR / 2); cellE.set(ci, e); } return e; };
  const straight = (A, B) => { const a = [clamp(Math.floor(A.x / PR), 0, PN - 1), clamp(Math.floor(A.y / PR), 0, PN - 1)], b = [clamp(Math.floor(B.x / PR), 0, PN - 1), clamp(Math.floor(B.y / PR), 0, PN - 1)], n = Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1])), out = []; for (let k = 0; k <= n; k++) { const cx = Math.round(a[0] + (b[0] - a[0]) * k / (n || 1)), cy = Math.round(a[1] + (b[1] - a[1]) * k / (n || 1)), ci = cy * PN + cx; if (comp[ci] < 0 || rail.has(ci) && k > 0 && k < n) return null; if (eOf(ci) > 0.62) return null; if (out[out.length - 1] !== ci) out.push(ci); } return out; };
  // 짧은 길 전용 A*: 두 점을 둘러싼 상자(±5칸) 안에서만, 버퍼 재사용 (전역 gridPath 보다 수십 배 가볍다)
  const local = (A, B) => {
    const ax = clamp(Math.floor(A.x / PR), 0, PN - 1), ay = clamp(Math.floor(A.y / PR), 0, PN - 1), bx = clamp(Math.floor(B.x / PR), 0, PN - 1), by = clamp(Math.floor(B.y / PR), 0, PN - 1);
    const x0 = Math.max(0, Math.min(ax, bx) - 5), y0 = Math.max(0, Math.min(ay, by) - 5), w = Math.min(PN, Math.max(ax, bx) + 6) - x0, h = Math.min(PN, Math.max(ay, by) + 6) - y0; if (w > BW || h > BW) return null;
    bufG.fill(Infinity, 0, w * h); bufF.fill(-1, 0, w * h); bufC.fill(0, 0, w * h);
    const si = (ay - y0) * w + ax - x0, ti = (by - y0) * w + bx - x0; bufG[si] = 0; const heap = [[0, si]];
    while (heap.length) { let m = 0; for (let k = 1; k < heap.length; k++) if (heap[k][0] < heap[m][0]) m = k; const [, u] = heap[m]; heap[m] = heap[heap.length - 1]; heap.pop(); if (bufC[u]) continue; bufC[u] = 1; if (u === ti) break;
      const ux = u % w, uy = (u / w) | 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { if (!dx && !dy) continue; const nx = ux + dx, ny = uy + dy; if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue; const v = ny * w + nx; if (bufC[v]) continue; const gci = (ny + y0) * PN + nx + x0; if (comp[gci] < 0 && v !== ti) continue; const e = eOf(gci), c = (1 + Math.max(0, e - 0.55) * 8) * cost(gci), ng = bufG[u] + c * (dx && dy ? 1.414 : 1); if (ng < bufG[v]) { bufG[v] = ng; bufF[v] = u; heap.push([ng + Math.hypot(nx - (bx - x0), ny - (by - y0)), v]); } } }
    if (bufF[ti] < 0 && si !== ti) return null; const out = []; for (let v = ti; v >= 0 && v !== si; v = bufF[v]) out.push(((v / w) | 0) + y0 === 0 && false ? 0 : (((v / w) | 0) + y0) * PN + (v % w) + x0); out.push((ay) * PN + ax); return out.reverse();
  };
  const route = (A, B, w, d) => { const cells = (d < 26000 && straight(A, B)) || (d < 60000 && local(A, B)) || ATLAS.gridPath(A.x, A.y, B.x, B.y, true, cost, true); if (!cells || cells.length < 2) return; for (let q = 0; q < cells.length; q++) { const n = nodeOf(cells[q], q === 0 ? A : q === cells.length - 1 ? B : null); road.set(cells[q], Math.max(road.get(cells[q]) || 0, w)); if (q) { const m = node.get(cells[q - 1]); if (m !== n) { m.nb.set(n, Math.max(m.nb.get(n) || 0, w)); n.nb.set(m, Math.max(n.nb.get(m) || 0, w)); } } } };
  for (const [A, B, d] of rng(major, 260000)) route(A, B, HW_W, 1e9);          // 고속도로
  for (const [A, B, d] of rng(towns, 34000, tnear)) route(A, B, A.v && B.v ? 90 : 110, d); // 국도(110) · 지방도(90)
  // 끊긴 도로 덩어리 잇기 (c2): 국도 RNG 는 34 km 안 마을끼리만 이어서 외딴 마을 무리가 따로 놀았다 → 같은 땅덩이의 가장 큰 망에 가장 가까운 두 점으로 잇는다
  for (let pass = 0; pass < 6; pass++) {
    const ns = [...node.values()], cid = new Map(), size = []; let c = 0;
    for (const n of ns) if (!cid.has(n)) { const st = [n]; cid.set(n, c); let z = 0; while (st.length) { const u = st.pop(); z++; for (const v of u.nb.keys()) if (!cid.has(v)) { cid.set(v, c); st.push(v); } } size.push(z); c++; }
    if (c <= 1) break;
    const main = new Map(); for (const n of ns) { const k = ATLAS.contAt(n.x, n.y), id = cid.get(n); if (!main.has(k) || size[id] > size[main.get(k)]) main.set(k, id); }
    const bigId = size.indexOf(Math.max(...size)), G2 = new Map(); for (const n of ns) { const k = Math.floor(n.y / 20000) * 100 + Math.floor(n.x / 20000); (G2.get(k) || G2.set(k, []).get(k)).push(n); }
    const groups = new Map(); for (const n of ns) { const id = cid.get(n); (groups.get(id) || groups.set(id, []).get(id)).push(n); }
    let did = 0;
    for (const [id, mem] of groups) { const k0 = ATLAS.contAt(mem[0].x, mem[0].y); if (id === main.get(k0) && (k0 !== 'sea' || id === bigId)) continue;
      let best = null; for (const a of mem) { const gx = Math.floor(a.x / 20000), gy = Math.floor(a.y / 20000); for (let r = 0; r <= 3 && !(best && best.d < r * 20000 - 20000); r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue; const l = G2.get((gy + dy) * 100 + gx + dx); if (l) for (const b of l) { if (cid.get(b) === id) continue; const d = Math.hypot(a.x - b.x, a.y - b.y); if (!best || d < best.d) best = { a, b, d }; } } }
      if (best && best.d < 70000) { const n0 = node.size; route(best.a, best.b, 110, best.d); if (node.size >= n0) did++; } }
    if (!did) break;
  }
  // 평활 (차수 2 · 비고정 노드만, 물로 들어가면 되돌림) — 굽이가 부드러운 곡선이 된다
  const free = [...node.values()].filter(n => !n.fix && n.nb.size === 2);
  for (let it = 0; it < 8; it++) { const nx = free.map(n => { const [u, v] = [...n.nb.keys()]; return [(u.x + n.x * 2 + v.x) / 4, (u.y + n.y * 2 + v.y) / 4]; }); free.forEach((n, k) => { if (!ATLAS.water(nx[k][0], nx[k][1])) { n.x = nx[k][0]; n.y = nx[k][1]; } }); }
  const segs = [], seen = new Set(), CS = 4000, grid = new Map();
  // 역 승강장 둘레(역 중심 600 안)는 비운다 — 역 배치(레이아웃)를 미리 계산하지 않도록 거리로만 판단
  const stG = new Map(); if (typeof railStations === 'function') for (const st of railStations()) { const k = Math.floor(st.y / 2000) * 1000 + Math.floor(st.x / 2000); (stG.get(k) || stG.set(k, []).get(k)).push(st); }
  const nearSt = (x, y) => { const gx = Math.floor(x / 2000), gy = Math.floor(y / 2000); for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const l = stG.get((gy + dy) * 1000 + gx + dx); if (l) for (const st of l) if (Math.abs(st.x - x) < 1800 && Math.abs(st.y - y) < 1800) return Math.abs(st.x - x) < 600 && Math.abs(st.y - y) < 600 || railStationHit(x, y, HW_W / 2 + 20, true); } return false; }; // 역 건물 · 승강장 · 광장 실제 넓이로 자른다 (역이 차도를 덮지 않게)
  const bad = (x, y) => luLegacy(x, y, 1500) || cityNear(x, y, 300) || nearSt(x, y);
  // 역 앞길 (c2): 역 한가운데 놓인 길 노드는 역 건물 앞(광장 바깥)으로 옮기고, 선로 반대편으로 가는 길은 승강장 끝 건널목으로 돌아간다 → 길이 역에서 끊기지 않는다
  const stOf = new Map();
  for (const n of node.values()) { const st = typeof railStationHit === 'function' && railStationHit(n.x, n.y, HW_W / 2 + 20, true); if (!st || !st.bld) continue;
    const tx = Math.cos(st.a), ty = Math.sin(st.a), bv = -(st.bld.x - st.x) * ty + (st.bld.y - st.y) * tx, sg = bv >= 0 ? 1 : -1, vf = sg * (Math.abs(bv) + 300 + HW_W / 2 + 60);
    const fx = st.x - ty * vf, fy = st.y + tx * vf; if (ATLAS.water(fx, fy)) continue; n.x = fx; n.y = fy; stOf.set(n, { st, tx, ty, vf }); }
  const viaOf = (n, m) => { const q = stOf.get(n); if (!q) return null; const { st, tx, ty, vf } = q, u = (m.x - st.x) * tx + (m.y - st.y) * ty, v = -(m.x - st.x) * ty + (m.y - st.y) * tx; if (v * vf > 0 && Math.abs(v) > 260 + HW_W) return null; const sgn = u >= 0 ? 1 : -1, cu = sgn * (1000 + HW_W + 200); return { x: st.x + tx * cu - ty * vf, y: st.y + ty * cu + tx * vf }; };
  // 선로와의 관계 (c5): 길 노드가 선로에 붙어 있으면 340 밖으로 밀고, 비스듬히(30° 미만) 건너는 곳은 직각으로 꺾어 건넌다
  const TG = new Map(), TC = 2000; for (const T of ATLAS.TRACKS) { const x0 = Math.floor((Math.min(T.a[0], T.b[0]) - 400) / TC), x1 = Math.floor((Math.max(T.a[0], T.b[0]) + 400) / TC), y0 = Math.floor((Math.min(T.a[1], T.b[1]) - 400) / TC), y1 = Math.floor((Math.max(T.a[1], T.b[1]) + 400) / TC); for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const k = y * 1000 + x; (TG.get(k) || TG.set(k, []).get(k)).push(T); } }
  const trackNear = (x, y) => { let b = null; for (const T of TG.get(Math.floor(y / TC) * 1000 + Math.floor(x / TC)) || []) { const dx = T.b[0] - T.a[0], dy = T.b[1] - T.a[1], L2 = dx * dx + dy * dy || 1, t = clamp(((x - T.a[0]) * dx + (y - T.a[1]) * dy) / L2, 0, 1), px = T.a[0] + dx * t, py = T.a[1] + dy * t, d = Math.hypot(x - px, y - py); if (!b || d < b.d) b = { d, px, py, ux: dx / Math.sqrt(L2), uy: dy / Math.sqrt(L2) }; } return b; };
  for (const n of node.values()) { if (stOf.has(n)) continue; const q = trackNear(n.x, n.y); if (!q || q.d > 340) continue; let best = null; const s0 = (n.x - q.px) * -q.uy + (n.y - q.py) * q.ux >= 0 ? 1 : -1;
    for (const s of [s0, -s0]) { const x = q.px - q.uy * s * 360, y = q.py + q.ux * s * 360, z = trackNear(x, y); if (ATLAS.water(x, y) || (z && z.d < 330)) continue; best = { x, y }; break; } if (best) { n.x = best.x; n.y = best.y; } }
  const square = (a, b) => { // 비스듬한 교차를 직각 건널목으로: a → 선로 옆 → 직각 횡단 → b
    const len = Math.hypot(b.x - a.x, b.y - a.y), ux = (b.x - a.x) / (len || 1), uy = (b.y - a.y) / (len || 1), k = Math.ceil(len / 60); let p = null;
    for (let j = 0; j <= k; j++) { const x = a.x + (b.x - a.x) * j / k, y = a.y + (b.y - a.y) * j / k, q = trackNear(x, y); if (!q || q.d > 260) { p = null; continue; } const sd = (x - q.px) * -q.uy + (y - q.py) * q.ux >= 0 ? 1 : -1;
      if (p !== null && p !== sd && Math.abs(ux * q.uy - uy * q.ux) < 0.62) { const V = s => ({ x: q.px - q.uy * s * 380, y: q.py + q.ux * s * 380 }), A = V(p), B = V(sd); if (!ATLAS.water(A.x, A.y) && !ATLAS.water(B.x, B.y)) return [A, B]; return []; } p = sd; }
    return []; };
  const edges = []; for (const n of node.values()) for (const [m, w] of n.nb) {
    const key = n.ci < m.ci ? n.ci + ':' + m.ci : m.ci + ':' + n.ci; if (seen.has(key)) continue; seen.add(key);
    const a = viaOf(n, m), b = viaOf(m, n), pts = [n]; if (a) pts.push(a); if (b) pts.push(b); pts.push(m); for (let i = 1; i < pts.length; i++) { const q = [pts[i - 1], ...square(pts[i - 1], pts[i]), pts[i]]; for (let j = 1; j < q.length; j++) edges.push([q[j - 1], q[j], w]); } }
  for (const [n, m, w] of edges) {
    // 칸 사이 구간을 잘게 나눠 도시 · 레거시 · 역 부분은 빼고 그린다 (c2: 물 위는 다리로 이어 그린다 — civOnDeck 로 걸어 건널 수 있다) (빠지는 끝은 도시 대로 · 역 광장으로 이어진다)
    const L = Math.hypot(m.x - n.x, m.y - n.y), k = Math.max(1, Math.ceil(L / 500)), ok = [];
    for (let j = 0; j <= k; j++) ok.push(!bad(n.x + (m.x - n.x) * j / k, n.y + (m.y - n.y) * j / k));
    for (let j = 0; j < k; j++) { if (!ok[j] || !ok[j + 1] || bad(n.x + (m.x - n.x) * (j + 0.5) / k, n.y + (m.y - n.y) * (j + 0.5) / k)) continue; const x1 = n.x + (m.x - n.x) * j / k, y1 = n.y + (m.y - n.y) * j / k, x2 = n.x + (m.x - n.x) * (j + 1) / k, y2 = n.y + (m.y - n.y) * (j + 1) / k; segs.push({ x1, y1, x2, y2, w, t: 'hw', a: Math.atan2(y2 - y1, x2 - x1) }); }
  }
  // 물가 · 역 · 도시 앞에서 잘려 남은 짧은 토막(이어진 길이 1.5 km 미만)은 지운다
  { const key = (x, y) => Math.round(x / 4) + ',' + Math.round(y / 4), adj = new Map(); segs.forEach((g, k) => { for (const q of [key(g.x1, g.y1), key(g.x2, g.y2)]) (adj.get(q) || adj.set(q, []).get(q)).push(k); });
    const comp2 = new Int32Array(segs.length).fill(-1), len = []; let id = 0;
    for (let k = 0; k < segs.length; k++) { if (comp2[k] >= 0) continue; let L = 0; const st = [k]; comp2[k] = id; while (st.length) { const u = st.pop(), g = segs[u]; L += Math.hypot(g.x2 - g.x1, g.y2 - g.y1); for (const q of [key(g.x1, g.y1), key(g.x2, g.y2)]) for (const v of adj.get(q)) if (comp2[v] < 0) { comp2[v] = id; st.push(v); } } len.push(L); id++; }
    const keepSeg = segs.filter((g, k) => len[comp2[k]] >= 1500); segs.length = 0; for (const g of keepSeg) segs.push(g); }
  // 면 소재지 · 국도 교차로 = 교차로 마을 후보 (도시 · 레거시 근처 제외)
  LU_CROSS_SEC = new Map(); for (const v of villages) LU_CROSS_SEC.set(sectorIdx(v.x, v.y), 2);
  for (const n of node.values()) if (n.nb.size >= 3 && !cityNear(n.x, n.y, 6000) && !luLegacy(n.x, n.y, 3000)) { const k = sectorIdx(n.x, n.y); if (!LU_CROSS_SEC.has(k)) LU_CROSS_SEC.set(k, 1); }
  LU_CROSS = villages.concat([...node.values()].filter(n => n.nb.size >= 3 && !cityNear(n.x, n.y, 6000) && !luLegacy(n.x, n.y, 3000)).map(n => ({ x: n.x, y: n.y })));
  // 항구 (c6): 국도가 안벽 밑을 지나가지 않게 항만 도로에서 끊고, 옆으로 빠지는 쪽은 안벽을 돌아 항만 도로 끝에 잇는다
  for (const c of ATLAS.CITIES) { if (!c.port || !c.berth) continue; const Q = civPortGeo(c), side = [];
    for (let k = segs.length - 1; k >= 0; k--) { const g = segs[k]; if (Math.abs(g.x1 - Q.x) > 3000 || Math.abs(g.y1 - Q.y) > 3000) continue; const r = civPortCut(Q, g); if (!r) continue; segs.splice(k, 1, ...r.parts); for (const p of r.cuts) if (Q.uv(p[0], p[1])[0] > PORT_RD + 6) side.push([p, g.w]); }
    for (const [p, w] of side) { const s = Q.uv(p[0], p[1])[1] < 0 ? -1 : 1, e = Q.at(PORT_RD, s < 0 ? -Q.r0 : Q.r1), L = Math.hypot(e[0] - p[0], e[1] - p[1]), n = Math.ceil(L / 60); let dry = L > 1; for (let k = 0; k <= n && dry; k++) if (ATLAS.water(p[0] + (e[0] - p[0]) * k / n, p[1] + (e[1] - p[1]) * k / n)) dry = false; if (dry) segs.push({ x1: p[0], y1: p[1], x2: e[0], y2: e[1], w, t: 'hw', a: Math.atan2(e[1] - p[1], e[0] - p[0]) }); } }
  segs.forEach((g, idx) => { const a0 = Math.floor((Math.min(g.x1, g.x2) - 300) / CS), a1 = Math.floor((Math.max(g.x1, g.x2) + 300) / CS), b0 = Math.floor((Math.min(g.y1, g.y2) - 300) / CS), b1 = Math.floor((Math.max(g.y1, g.y2) + 300) / CS); for (let gy = b0; gy <= b1; gy++) for (let gx = a0; gx <= a1; gx++) { const kk = gy * 1000 + gx; let l = grid.get(kk); if (!l) grid.set(kk, l = []); l.push(idx); } });
  return (LU_HW = { segs, grid, CS, nodes: node });
}
function luHwQuery(x0, y0, x1, y1) {
  const H = luHighways(), out = new Set();
  for (let gy = Math.floor(y0 / H.CS); gy <= Math.floor(y1 / H.CS); gy++) for (let gx = Math.floor(x0 / H.CS); gx <= Math.floor(x1 / H.CS); gx++) { const l = H.grid.get(gy * 1000 + gx); if (l) for (const k of l) out.add(H.segs[k]); }
  return [...out];
}
function luSegNear(g, x, y) { const dx = g.x2 - g.x1, dy = g.y2 - g.y1, L2 = dx * dx + dy * dy || 1, t = clamp(((x - g.x1) * dx + (y - g.y1) * dy) / L2, 0, 1), px = g.x1 + dx * t, py = g.y1 + dy * t; return { x: px, y: py, d: Math.hypot(x - px, y - py) }; }
function luHwNearest(x, y, maxD) { let best = null; for (const g of luHwQuery(x - maxD, y - maxD, x + maxD, y + maxD)) { const q = luSegNear(g, x, y); if (q.d < maxD && (!best || q.d < best.d)) { best = q; q.g = g; } } return best; }
// 막다른 길 정리: 끝이 다른 길 · 간선 · 도시 · 부지(마당 · 광산 · 농가) · 이웃 영토의 길(경계)에 닿지 않으면
// 마지막 교차로 · 마지막 건물 앞까지 잘라낸다. 아무 데도 닿지 않고 건물도 없는 토막은 지운다 (빈 땅에 끝나는 둥근 끝이 없게)
const k2 = x => (x * 7919) | 0;
function luTrimDeadEnds(P, i, o, hwRoads) {
  const R = P.roads; if (!R.length) return;
  const areas = P.dec.filter(d => d.t === 'yard' || d.t === 'pit' || d.t === 'farmyard');
  const touch = (g, x, y) => {
    { const h = luHwNearest(x, y, HW_W / 2 + g.w / 2 + 20); if (h && h.d < (h.g ? h.g.w : 110) / 2 + g.w / 2 + 20) return true; }
    if (R.some(h => h !== g && luSegNear(h, x, y).d < h.w / 2 + g.w / 2 + 12)) return true;
    if (cityNear(x, y, 500)) return true;
    { const j = sectorIdx(clamp(x, 0, WORLD - 1), clamp(y, 0, WORLD - 1)); if (j !== i && luZone(j) === 'urban') return true; } // 시가지 바둑판 길에 닿았다
    if (areas.some(d => Math.abs(d.x - x) < d.w / 2 + 70 && Math.abs(d.y - y) < d.h / 2 + 70)) return true;
    const e = 6; if (x < o.x + e || x > o.x + SECT - e || y < o.y + e || y > o.y + SECT - e) { const j = sectorIdx(clamp(x + (x < o.x + e ? -10 : x > o.x + SECT - e ? 10 : 0), 0, WORLD - 1), clamp(y + (y < o.y + e ? -10 : y > o.y + SECT - e ? 10 : 0), 0, WORLD - 1)); if (j !== i && luZone(j) !== 'wild') return true; }
    return false;
  };
  for (let pass = 0; pass < 3; pass++) {
    let changed = false;
    for (const g of R.slice()) {
      if (g.dead) continue;
      const L = Math.hypot(g.x2 - g.x1, g.y2 - g.y1); if (L < 1) { g.dead = true; changed = true; continue; }
      const ux = (g.x2 - g.x1) / L, uy = (g.y2 - g.y1) / L, at = t => [g.x1 + ux * t, g.y1 + uy * t];
      const ok0 = touch(g, g.x1, g.y1), ok1 = touch(g, g.x2, g.y2); if (ok0 && ok1) continue;
      // 이 길 위에서 붙잡는 지점: 다른 길과 만나는 곳 · 길가 건물 앞
      const keep = [];
      for (let t = 0; t <= L; t += 20) { const [x, y] = at(t); if (luHwNearest(x, y, 55 + g.w / 2) || R.some(h => h !== g && !h.dead && luSegNear(h, x, y).d < h.w / 2 + g.w / 2)) keep.push(t); }
      for (const b of P.bld) { const T = BTYPES[b.type], t = (b.x - g.x1) * ux + (b.y - g.y1) * uy, px = g.x1 + ux * t, py = g.y1 + uy * t; if (t > -100 && t < L + 100 && Math.abs(b.x - px) < T.w / 2 + g.w / 2 + 140 && Math.abs(b.y - py) < T.h / 2 + g.w / 2 + 140) { keep.push(clamp(t - T.w / 2 - 30, 0, L), clamp(t + T.w / 2 + 30, 0, L)); } }
      for (const d of P.dec) if ((d.t === 'field' || d.t === 'yard' || d.t === 'farmyard' || d.t === 'park') && d.w !== undefined) { const t = (d.x - g.x1) * ux + (d.y - g.y1) * uy, px = g.x1 + ux * t, py = g.y1 + uy * t; if (Math.abs(d.x - px) < d.w / 2 + g.w / 2 + 40 && Math.abs(d.y - py) < d.h / 2 + g.w / 2 + 40) keep.push(clamp(t - (Math.abs(ux) > 0.7 ? d.w : d.h) / 2, 0, L), clamp(t + (Math.abs(ux) > 0.7 ? d.w : d.h) / 2, 0, L)); } // 밭 · 마당 진입
      if (!keep.length) { g.dead = true; changed = true; continue; }
      const t0 = ok0 ? 0 : Math.max(0, Math.min(...keep) - g.w / 2), t1 = ok1 ? L : Math.min(L, Math.max(...keep) + g.w / 2);
      if (t1 - t0 < 60) { g.dead = true; changed = true; continue; }
      if (t0 > 1 || t1 < L - 1) { const [a, b] = at(t0), [c, d] = at(t1); g.x1 = a; g.y1 = b; g.x2 = c; g.y2 = d; changed = true; }
    }
    if (!changed) break;
  }
  if (R.some(g => g.dead)) { P.roads = R.filter(g => !g.dead); P.dec = P.dec.filter(d => !d.dead); P.keep = P.keep.filter(k => !(k.seg && k.seg.dead)); }
}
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
  const baseOk = (x, y) => luDry(x, y, 25) && !cityNear(x, y, 200) && !luLegacy(x, y) && !(typeof railStationHit === 'function' && railStationHit(x, y, 55, true)); // 길 폭 절반 + 여유
  const hwNear = (x, y) => !!luHwNearest(x, y, HW_W / 2 + 60);
  const roadOk = (x, y) => baseOk(x, y) && !hwNear(x, y); // 작은 길은 간선 위 · 옆을 달리지 않는다 (만나기만 한다)
  // 연결로는 자기 영토와 황야만 지난다 (다른 마을 · 농지의 건물 · 밭을 가로지르지 않게 — 이웃은 자기 연결로가 있다)
  const lineOk = (x1, y1, x2, y2) => { const L = Math.hypot(x2 - x1, y2 - y1), n = Math.max(1, Math.ceil(L / 60)); for (let k = 0; k <= n; k++) { const x = x1 + (x2 - x1) * k / n, y = y1 + (y2 - y1) * k / n; if (!roadOk(x, y)) return false; if (P.bld.some(b => Math.abs(b.x - x) < BTYPES[b.type].w / 2 + 50 && Math.abs(b.y - y) < BTYPES[b.type].h / 2 + 60)) return false; if (k === n) continue; const j = sectorIdx(x, y); if (j !== i && luZone(j) !== 'wild') return false; } return true; };
  const pushRoad = (x1, y1, x2, y2, w, t) => { const g = { t, x1, y1, x2, y2, w }; P.dec.push(g); P.roads.push(g); P.keep.push({ seg: g }); return g; };
  // 골목: 기준점(ax, ay)을 품은 마른 땅 구간만 남긴다 (토막 나지 않는다). 너무 짧으면 버린다
  const hwRoads = luHwQuery(o.x - 600, o.y - 600, o.x + SECT + 600, o.y + SECT + 600);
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
    // 간선과 나란히(20° 안) 450 안쪽을 달리는 골목은 만들지 않는다 — 간선 옆에 붙은 평행 도로 · U자 끝이 생기지 않게
    { const ang = Math.atan2(y2 - y1, x2 - x1); let par = 0, tot = 0; for (let k = a; k <= b; k += 4) { tot++; const [px, py] = P_(k); for (const h of hwRoads) { let da = Math.abs(ang - h.a) % Math.PI; if (da > Math.PI / 2) da = Math.PI - da; if (da < 0.35 && luSegNear(h, px, py).d < 450) { par++; break; } } } if (tot && par / tot > 0.25) return null; }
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
    const H = luHwNearest(ax, ay, 6000) || { x: ax + 1, y: ay + 1, d: 1e9 }; if (H.d < HW_W / 2 + 10) return H;
    const tries = [], lx0 = Math.round(ax / LANE) * LANE, ly0 = Math.round(ay / LANE) * LANE, sx = Math.sign(H.x - ax) || 1, sy = Math.sign(H.y - ay) || 1;
    for (const [vert, dir, edge] of [[true, sy], [false, sx], [true, -sy], [false, -sx], [true, sy, 1], [false, sx, 1], [true, -sy, 1], [false, -sx, 1]]) { const lx = edge ? Math.round(ax / SECT) * SECT : lx0, ly = edge ? Math.round(ay / SECT) * SECT : ly0;
      const x0 = vert ? lx : ax, y0 = vert ? ay : ly, edgeLane = vert ? Math.abs(x0 % SECT) < 1 : Math.abs(y0 % SECT) < 1; if (!lineOk(ax, ay, x0, y0)) continue;
      // 자기 영토의 길과 나란히 겹치면 안 된다 (진입로 시작 40 · 차선 시작 150 이후로 검사)
      const own = (x, y) => P.roads.some(g => { const gv = Math.abs(g.x2 - g.x1) < 1, gh = Math.abs(g.y2 - g.y1) < 1; if (vert ? gh : gv) return false; /* 직각으로 건너는 길 = 교차로 */ if (vert ? gv && Math.abs(g.x1 - x0) < 2 : gh && Math.abs(g.y1 - y0) < 2) return false; /* 같은 선 = 이어지는 길 */ return luSegNear(g, x, y).d < g.w / 2 + CW / 2 + 30; });
      let clash = false; { const Ls = Math.hypot(x0 - ax, y0 - ay); for (let d = 40; d < Ls && !clash; d += 30) if (own(ax + (x0 - ax) * d / Ls, ay + (y0 - ay) * d / Ls)) clash = true; }
      if (clash) continue;
      let hit = null; for (let d = 50; d <= 6000; d += 50) { const x = vert ? x0 : x0 + dir * d, y = vert ? y0 + dir * d : y0; if (luHwNearest(x, y, HW_W / 2)) { hit = { x, y, d }; break; } const j = sectorIdx(x, y); if (j !== i) { const zj = luZone(j); if (zj === 'urban') { hit = { x, y, d }; break; } if (zj !== 'wild' && !(LU_EDGE_Z.has(zj) && edgeLane)) break; } if (!baseOk(x, y) || (d > 150 && own(x, y))) break; if (hwNear(x, y) && !luHwNearest(x + (vert ? 0 : dir * 120), y + (vert ? dir * 120 : 0), HW_W / 2)) break; }
      if (hit) tries.push({ x0, y0, hit, L: hit.d + Math.abs(x0 - ax) + Math.abs(y0 - ay) });
    }
    if (!tries.length) return null;
    tries.sort((p, q) => p.L - q.L); const T = tries[0];
    if (Math.hypot(T.x0 - ax, T.y0 - ay) > 5) pushRoad(ax, ay, T.x0, T.y0, CW, 'street');
    pushRoad(T.x0, T.y0, T.hit.x, T.hit.y, CW, 'street'); return T.hit;
  };
  const roadHit = (x, y, w, h, pad) => P.roads.some(g => luSegRect(g, x, y, w, h, pad)) || hwRoads.some(g => luSegRect(g, x, y, w, h, pad));
  const areaHit = (x, y, w, h, pad, yardOk) => P.dec.some(d => d.w !== undefined && d.x !== undefined && d.t !== 'street' && d.t !== 'dirt' && d.t !== 'soil' && d.t !== 'trees' && d.t !== 'canal' && !(yardOk && d.t === 'yard') && Math.abs(d.x - x) < (d.w + w) / 2 + pad && Math.abs(d.y - y) < (d.h + h) / 2 + pad);
  const bldHit = (x, y, w, h, pad) => P.bld.some(b => Math.abs(b.x - x) < (BTYPES[b.type].w + w) / 2 + pad && Math.abs(b.y - y) < (BTYPES[b.type].h + h) / 2 + 40 + pad);
  const dryRect = (x, y, w, h) => [[0, 0], [-1, -1], [1, -1], [-1, 1], [1, 1], [0, -1], [0, 1], [-1, 0], [1, 0]].every(([a, b]) => luFree(x + a * w / 2, y + b * h / 2, 20));
  const EDGE = LU_EDGE_Z.has(zone) ? 55 : 0, boxIn = (x, y, w, h) => x - w / 2 > o.x + EDGE && x + w / 2 < o.x + SECT - EDGE && y - h / 2 > o.y + EDGE && y + h / 2 < o.y + SECT - EDGE;
  const lot = (type, x, y) => {
    const T = BTYPES[type]; if (!T || !inS(x, y, Math.max(T.w, T.h) / 2 + 20) || (EDGE && !boxIn(x, y + 20, T.w, T.h + 40))) return false;
    if (!dryRect(x, y + 10, T.w, T.h + 40) || bldHit(x, y, T.w, T.h, 26) || roadHit(x, y, T.w, T.h, 8) || areaHit(x, y, T.w, T.h, 16, true)) return false;
    P.bld.push({ type, x: Math.round(x), y: Math.round(y), k: P.bld.length }); return true;
  };
  const rect = (t, x, y, w, h, extra) => {
    if (!inS(x, y, Math.min(w, h) / 2 - 1) || (EDGE && !boxIn(x, y, w, h)) || !dryRect(x, y, w, h) || roadHit(x, y, w, h, 10) || bldHit(x, y, w, h, 20) || areaHit(x, y, w, h, extra && extra.pad !== undefined ? extra.pad : 14, false)) return false;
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
    // 농지대: 공용 차선 위 농로 격자(가로 두 줄 + 서쪽 경계 세로 한 줄) — 이웃 농지 영토의 농로 · 밭과 그대로 이어진다.
    // 바닥 전체가 경작지 흙(물 · 도시 제외), 구획은 두렁으로만 나뉜 밭으로 가득, 같은 작물은 여러 필지에 걸쳐 이어진다.
    // 서쪽 농로를 따라 방풍림, 남쪽 농로를 따라 용수로, 한 구획에 농가 마당(집 · 창고 · 사일로 · 건초).
    const B = SECT / 3, sd0 = (rng() * 1e9) | 0;
    const cropsBy = { flooded: ['paddy', 'paddy', 'paddy', 'veg'], desert: ['orchard', 'dry', 'dry', 'grain', 'green'], blight: ['grain', 'grain', 'veg', 'orchard', 'green', 'dry'] }, crops = cropsBy[key] || ['grain', 'grain', 'veg', 'orchard', 'green'];
    const soil = []; for (let yy = o.y; yy < o.y + SECT; yy += 100) { let run = null; for (let xx = o.x; xx < o.x + SECT; xx += 100) { const ok = !ATLAS.water(xx + 50, yy + 50) && !cityNear(xx + 50, yy + 50, 150) && !luLegacy(xx + 50, yy + 50); if (ok) { if (run) run[2] = xx + 100; else run = [xx, yy, xx + 100]; } else if (run) { soil.push(run); run = null; } } if (run) soil.push(run); }
    if (soil.length) P.dec.push({ t: 'soil', runs: soil, x: c.x, y: c.y, w: SECT, h: SECT, s: sd0 });
    const hs = [1, 2].map(k => street(o.x, o.y + k * B, o.x + SECT, o.y + k * B, 60, 'dirt', c.x, o.y + k * B));
    const vs = street(o.x, o.y, o.x, o.y + SECT, 60, 'dirt', o.x, c.y);
    const main = hs.find(Boolean) || vs;
    if (main) {
      connect(main.x1 === main.x2 ? main.x1 : c.x, main.y1 === main.y2 ? main.y1 : c.y);
      // 방풍림 (서쪽 농로 동쪽 가)
      if (vs) { const pts = []; for (let yy = Math.min(vs.y1, vs.y2) + 20; yy < Math.max(vs.y1, vs.y2) - 20; yy += 34) { if ([1, 2].some(k => Math.abs(yy - (o.y + k * B)) < 60)) continue; const tx = o.x + 30 + 18; if (roadOk(tx, yy) && luFree(tx, yy, 16)) pts.push([tx, yy, 12 + rng() * 6]); } if (pts.length) P.dec.push({ t: 'trees', pts, x: o.x + 48, y: c.y, w: 40, h: SECT, s: sd0 + 7 }); }
      // 용수로 (남쪽 농로 아래)
      if (hs[1] && (key === 'flooded' || rng() < 0.6)) { const cy = o.y + 2 * B + 30 + 12, runs = []; let r0 = null; for (let xx = o.x + 60; xx <= o.x + SECT; xx += 40) { const ok = luDry(xx, cy, 8) && !hwNear(xx, cy); if (ok) { if (r0) r0[1] = xx; else r0 = [xx, xx]; } else if (r0) { if (r0[1] - r0[0] > 80) runs.push(r0); r0 = null; } } if (r0 && r0[1] - r0[0] > 80) runs.push(r0); if (runs.length) P.dec.push({ t: 'canal', runs, cy, x: c.x, y: cy, w: SECT, h: 14 }); }
      const fk = (rng() * 3) | 0;
      const bands = [[o.y, o.y + B], [o.y + B, o.y + 2 * B], [o.y + 2 * B, o.y + SECT]];
      bands.forEach(([ya, yb], bi) => {
        const top = ya + (bi > 0 ? (bi === 2 ? 30 + 26 : 30 + 14) : 60), bot = yb - (bi < 2 ? 30 + 14 : 60), dep = bot - top;
        if (bi === fk && hs[Math.min(bi, 1)]) {
          const road = hs[Math.min(bi, 1)], n0 = P.bld.length; alongLots(road, { house: 1 }, 1); alongLots(road, { garage: 1 }, 1);
          const nb = P.bld.slice(n0); if (nb.length) { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const q of nb) { const T = BTYPES[q.type]; x0 = Math.min(x0, q.x - T.w / 2); x1 = Math.max(x1, q.x + T.w / 2); y0 = Math.min(y0, q.y - T.h / 2); y1 = Math.max(y1, q.y + T.h / 2 + 40); }
            x0 -= 50; x1 += 150; y0 -= 40; y1 += 10;
            for (const g of P.roads.concat(hwRoads)) { if (!luSegRect(g, (x0 + x1) / 2, (y0 + y1) / 2, x1 - x0, y1 - y0, 0)) continue; const e = g.w / 2 + 6; // 마당이 길 위로 넘어가지 않게 길 가장자리까지 깎는다
              if (Math.abs(g.y2 - g.y1) < 1) { if (g.y1 >= (y0 + y1) / 2) y1 = Math.min(y1, g.y1 - e); else y0 = Math.max(y0, g.y1 + e); } else if (Math.abs(g.x2 - g.x1) < 1) { if (g.x1 >= (x0 + x1) / 2) x1 = Math.min(x1, g.x1 - e); else x0 = Math.max(x0, g.x1 + e); } }
            const yx = (x0 + x1) / 2, yy = (y0 + y1) / 2; if (x1 - x0 > 200 && y1 - y0 > 140 && !P.roads.concat(hwRoads).some(g => luSegRect(g, yx, yy, x1 - x0, y1 - y0, 0))) P.dec.push({ t: 'farmyard', x: yx, y: yy, w: x1 - x0, h: y1 - y0, s: sd0 + 3 }); P.keep.push({ x: yx, y: yy, w: x1 - x0, h: y1 - y0 });
            const sx = x1 - 55, sy = y0 + 60; if (luFree(sx, sy, 40) && !bldHit(sx, sy, 80, 80, 4)) P.obs.push({ x: sx, y: sy, r: 34, kind: 'tank' }); } // 사일로
        }
        let x = o.x + 30 + 40, crop = crops[(rng() * crops.length) | 0], left = 0, sd = (rng() * 1e9) | 0;
        while (x < o.x + SECT - 150) {
          if (left-- <= 0) { crop = crops[(rng() * crops.length) | 0]; left = 1 + ((rng() * 3) | 0); sd = (rng() * 1e9) | 0; }
          const w = Math.min(o.x + SECT - 58 - x, 260 + rng() * 200), cx = x + w / 2;
          const F = (fx, fy, fw, fh, k) => rect('field', fx, fy, fw, fh, { crop, s: sd + k, rot: 1, pad: 2 });
          if (!F(cx, top + dep / 2, w, dep, x | 0)) { // 물가 · 건물 옆: 위아래 반쪽 → 그래도 안 되면 네 조각
            for (const [fy, fh] of [[top + dep / 4 - 4, dep / 2 - 8], [top + dep * 3 / 4 + 4, dep / 2 - 8]]) if (!F(cx, fy, w, fh, fy | 0)) { F(cx - w / 4 - 3, fy, w / 2 - 6, fh, 7); F(cx + w / 4 + 3, fy, w / 2 - 6, fh, 9); }
          }
          x += w + 10; // 두렁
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
        connect(yx + dx * 320, yy + dy * 230) || connect(yx - dy * 320, yy - dx * 230) || connect(yx + dy * 320, yy + dx * 230); // 선광 부지 바깥쪽(구덩이 반대편)에서 큰길로
        lot('garage', yx - 130, yy - 50) || lot('garage', yx + 130, yy - 50); lot('power', yx + 110, yy + 40) || lot(rng() < 0.5 ? 'bunker' : 'comms', yx + 150, yy + 60);
        // 컨베이어(구덩이 가장자리 → 선광장) · 광석 더미 · 침전지(광미 댐)
        P.dec.push({ t: 'conveyor', x1: px + dx * R * 0.55, y1: py + dy * R * 0.4, x2: yx - dx * 200 + dy * 120, y2: yy - dy * 150 + dx * 110, w: 22, s: 1, deco: 1 });
        for (let k = 0; k < 3; k++) { const sx = yx + dy * (k - 1) * 120 + dx * 180, sy = yy + dx * (k - 1) * 110 + dy * 140; if (!bldHit(sx, sy, 90, 90, 6) && !roadHit(sx, sy, 90, 90, 4)) P.dec.push({ t: 'ore', x: sx, y: sy, w: 90, h: 90, s: (rng() * 1e9) | 0, col: crystal ? 1 : 0 }); }
        { const tx = px - dx * (R + 420), ty = py - dy * (R * 0.75 + 380); rect('pond', tx, ty, 560, 380, { s: (rng() * 1e9) | 0 }); }
        break;
      }
      for (let k = 0; k < 9; k++) { const q = pits[k % pits.length], a = rng() * TAU, d = q.R + 140 + rng() * 220, x = q.x + Math.cos(a) * d, y = q.y + Math.sin(a) * d * 0.8, r = 46 + rng() * 40; if (inS(x, y, r + 75) && luFree(x, y, r) && !roadHit(x, y, r * 2, r * 2, 10) && !areaHit(x, y, r * 2, r * 2, 10, false) && !bldHit(x, y, r * 2, r * 2, 10)) P.obs.push({ x, y, r, kind: crystal ? 'crystalB' : 'rock' }); }
    }
  } else if (zone === 'industrial') {
    // 산업단지: 영토 1/3 차선 위 단지 도로(가로 1 · 세로 1, 폭 100) → 네 구획마다 담장 친 공장 부지
    //  공장 · 정비고 · 주차장 건물 + 저장 탱크 무리 · 굴뚝 · 컨테이너 야적장 (실제 산업단지 구획처럼)
    const B = SECT / 3, sd0 = (rng() * 1e9) | 0, vk = rng() < 0.5 ? 1 : 2;
    const hs = street(o.x + 55, o.y + B * 2, o.x + SECT - 55, o.y + B * 2, 100, 'street', c.x, o.y + B * 2);
    const vs = street(o.x + vk * B, o.y + 55, o.x + vk * B, o.y + SECT - 55, 100, 'street', o.x + vk * B, c.y);
    const main = hs || vs;
    if (main) {
      connect(main === hs ? c.x : o.x + vk * B, main === hs ? o.y + B * 2 : c.y);
      const xs = [[o.x + 60, o.x + vk * B - 60], [o.x + vk * B + 60, o.x + SECT - 60]], ys = [[o.y + 60, o.y + B * 2 - 60], [o.y + B * 2 + 60, o.y + SECT - 60]];
      for (const [x0, x1] of xs) for (const [y0, y1] of ys) {
        const w = x1 - x0, h = y1 - y0; if (w < 380 || h < 300) continue;
        const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, kind = rng();
        if (!rect('yard', cx, cy, w, h, { s: (rng() * 1e9) | 0, fence: true }) && !rect('yard', cx, cy, w * 0.8, h * 0.8, { s: (rng() * 1e9) | 0, fence: true })) continue;
        const Y = P.dec[P.dec.length - 1], gx0 = Y.x - Y.w / 2, gy0 = Y.y - Y.h / 2;
        // 문(아래쪽)이 단지 도로를 보도록 위쪽 줄에 건물
        let bx = gx0 + 230; const n0 = P.bld.length;
        for (const t of kind < 0.6 ? ['factory', 'factory', 'garage'] : ['factory', 'parking', 'power']) { const T = BTYPES[t]; if (bx + T.w / 2 > gx0 + Y.w - 30) break; if (lot(t, bx, gy0 + T.h / 2 + 30)) bx += T.w + 50; else bx += 120; }
        // 아래쪽: 탱크 무리 · 컨테이너 · 굴뚝
        const ly = gy0 + Y.h - 110;
        if (kind < 0.35) { for (let k = 0; k < 6; k++) { const x = gx0 + 80 + k * 110; if (x > gx0 + Y.w - 70) break; if (luFree(x, ly, 50) && !bldHit(x, ly, 100, 100, 6)) P.obs.push({ x, y: ly, r: 46, kind: 'tank' }); } }
        else { const cw = Math.min(Y.w - 120, 520); if (!bldHit(gx0 + 60 + cw / 2, ly, cw, 150, 6)) P.dec.push({ t: 'containers', x: gx0 + 60 + cw / 2, y: ly, w: cw, h: 150, s: (rng() * 1e9) | 0 }); }
        if (P.bld.length === n0) { const k = P.dec.indexOf(Y); P.dec.splice(k, 1); P.keep = P.keep.filter(q => !(q.x === Y.x && q.y === Y.y && q.w === Y.w)); continue; } // 건물 없는 빈 부지는 두지 않는다
        if (P.bld.length > n0 && rng() < 0.7) { const x = gx0 + Y.w - 80, y = gy0 + Y.h - 100; if (!bldHit(x, y, 90, 90, 4)) { P.dec.push({ t: 'stack', x, y, w: 70, h: 70, s: sd0 + k2(x) }); P.obs.push({ x, y, r: 30, kind: 'struct' }); } }
      }
    }
  } else if (zone === 'power') {
    // 발전소 지대(해안 화력 발전소): 진입로 → 담장 친 발전소 부지 — 터빈동(발전 건물) 2 · 냉각탑 2 · 굴뚝 · 변전소(개폐소) · 저탄장, 송전탑 줄
    const B = SECT / 3, vk = rng() < 0.5 ? 1 : 2;
    const g0 = street(o.x + 55, o.y + B * 2, o.x + SECT - 55, o.y + B * 2, 100, 'street', c.x, o.y + B * 2) || street(o.x + vk * B, o.y + 55, o.x + vk * B, o.y + SECT - 55, 100, 'street', o.x + vk * B, c.y);
    if (g0) {
      const hz = g0.y1 === g0.y2; connect(hz ? c.x : g0.x1, hz ? g0.y1 : c.y);
      const cx = hz ? c.x : (g0.x1 < c.x ? g0.x1 + 760 : g0.x1 - 760), cy = hz ? g0.y1 - 520 : c.y;
      if (rect('yard', cx, cy, 1300, 860, { s: (rng() * 1e9) | 0, fence: true }) || rect('yard', cx, cy, 1000, 700, { s: (rng() * 1e9) | 0, fence: true })) {
        const Y = P.dec[P.dec.length - 1], x0 = Y.x - Y.w / 2, y0 = Y.y - Y.h / 2;
        lot('power', x0 + 240, y0 + Y.h - 190) ; lot('power', x0 + 690, y0 + Y.h - 190) || lot('factory', x0 + 690, y0 + Y.h - 200);
        for (const [fx, r] of [[0.18, 150], [0.47, 150]]) { const x = x0 + Y.w * fx + 60, y = y0 + 190; if (bldHit(x, y, r * 2, r * 2, 6)) continue; P.dec.push({ t: 'cooling', x, y, w: r * 2, h: r * 2, s: (rng() * 1e9) | 0 }); P.obs.push({ x, y, r: r - 10, kind: 'struct' }); }
        { const x = x0 + Y.w * 0.72, y = y0 + 150; if (!bldHit(x, y, 90, 90, 6)) { P.dec.push({ t: 'stack', x, y, w: 90, h: 90, s: 7 }); P.obs.push({ x, y, r: 40, kind: 'struct' }); } }
        if (!bldHit(x0 + Y.w - 170, y0 + Y.h / 2, 260, Y.h - 120, 6)) P.dec.push({ t: 'switch', x: x0 + Y.w - 170, y: y0 + Y.h / 2, w: 260, h: Y.h - 120, s: (rng() * 1e9) | 0 });
        if (!bldHit(x0 + Y.w * 0.72, y0 + Y.h * 0.55, 220, 160, 6)) P.dec.push({ t: 'coal', x: x0 + Y.w * 0.72, y: y0 + Y.h * 0.55, w: 220, h: 160, s: (rng() * 1e9) | 0 });
        // 송전탑: 변전소에서 영토 끝까지 한 줄 (간선 · 다른 길 위는 건너뜀)
        const pts = [], dir = Y.x < c.x ? -1 : 1, py = y0 + Y.h / 2; for (let x = x0 + Y.w - 40; x > o.x + 60 && x < o.x + SECT - 60; x += 260) { if (Math.abs(x - (x0 + Y.w - 170)) < 160) continue; if (!luFree(x, py, 24) || P.roads.some(g => luSegNear(g, x, py).d < g.w / 2 + 30) || luHwNearest(x, py, 120)) continue; if (x > x0 - 20 && x < x0 + Y.w + 20) continue; pts.push([x, py]); }
        if (pts.length) P.dec.push({ t: 'pylons', pts, y: py, x: c.x, w: SECT, h: 60 });
      }
    }
  } else if (zone === 'outpost' || zone === 'ruins') {
    const A = anchor(c.x + (rng() - 0.5) * 500, c.y + (rng() - 0.5) * 500);
    if (A && rect('yard', A.x, A.y, 760, 560, { s: (rng() * 1e9) | 0, fence: true })) {
      connect(A.x, A.y + 280);
      const mix = zone === 'outpost' ? ['comms', 'lab', 'bunker'] : ['lab', 'bunker'];
      lot(mix[0], A.x - 170, A.y - 90); lot(mix[1], A.x + 190, A.y - 70); if (mix[2]) lot(mix[2], A.x, A.y + 150);
    }
  }
  luTrimDeadEnds(P, i, o, hwRoads);
  luPortClear(P, i);
  return P;
}
// 항구 자리 비우기 (c6): 시가지 길은 항만 도로까지만 온다. 안벽과 겹치는 건물은 짓지 않는다 (번호 q.k 는 그대로 — 다른 건물의 수색 기록이 밀리지 않는다)
function luPortClear(P, i) {
  const c = sectorCenter(i), q0 = civPortAt(c.x, c.y, 5000); if (!q0) return;
  const Q = civPortGeo(q0.c), cut = []; for (const g of P.roads) { const k = civPortCut(Q, g); if (k) cut.push([g, k.parts]); }
  for (const [g, parts] of cut) for (const arr of [P.roads, P.dec]) { const k = arr.indexOf(g); if (k >= 0) arr.splice(k, 1, ...parts); }
  const inP = (x, y, w, h) => [[0, 0], [-1, -1], [1, -1], [-1, 1], [1, 1], [0, 1], [0, -1], [1, 0], [-1, 0]].some(([a, b]) => civInPort(x + a * w / 2, y + b * h / 2, 40)) || q0.L.roads.some(r => { const g = { x1: r.pts[0][0], y1: r.pts[0][1], x2: r.pts[1][0], y2: r.pts[1][1], w: r.w }; return luSegRect(g, x, y, w, h, 8); }); // 안벽 · 항만 도로 · 시내 진입로
  for (const q of P.bld) { const T = BTYPES[q.type]; if (inP(q.x, q.y, T.w, T.h + 40)) q.off = true; }
  P.obs = P.obs.filter(q => !inP(q.x, q.y, q.r * 2, q.r * 2)); for (const r of civRoadSegs(c.x - SECT, c.y - SECT, c.x + SECT, c.y + SECT)) P.keep.push({ seg: r });
}
// 교차로를 지나쳐 짧게 삐져나온 도로 끝 정리 (c6): 이웃 영토의 길까지 보고, 너머에 이어지는 길이 없으면 마지막 교차로에서 끝낸다. 바다 앞에서는 더 멀리서도 물러난다
function luRoadEnd(d, i) {
  if (d._fx) return d._fx; if (d.t !== 'street') return (d._fx = d);
  const gx = i % GW, gy = (i / GW) | 0, all = [], pad = 400, bx = [Math.min(d.x1, d.x2) - pad, Math.min(d.y1, d.y2) - pad, Math.max(d.x1, d.x2) + pad, Math.max(d.y1, d.y2) + pad], blds = [];
  for (let y = Math.max(0, gy - 1); y <= Math.min(GH - 1, gy + 1); y++) for (let x = Math.max(0, gx - 1); x <= Math.min(GW - 1, gx + 1); x++) { const j = y * GW + x; if (luZone(j) === 'wild') continue; const P = luPlan(j); for (const g of P.roads) if (g !== d && Math.max(g.x1, g.x2) > bx[0] && Math.min(g.x1, g.x2) < bx[2] && Math.max(g.y1, g.y2) > bx[1] && Math.min(g.y1, g.y2) < bx[3]) all.push(g); for (const b of P.bld) if (!b.off) blds.push(b); }
  for (const g of luHwQuery(...bx)) all.push(g); for (const g of civRoadSegs(...bx)) all.push(g);
  const L = Math.hypot(d.x2 - d.x1, d.y2 - d.y1); if (L < 120) return (d._fx = d); const ux = (d.x2 - d.x1) / L, uy = (d.y2 - d.y1) / L, xs = [];
  for (const e of all) { const ex = e.x2 - e.x1, ey = e.y2 - e.y1, el = Math.hypot(ex, ey) || 1, D = ux * ey - uy * ex; if (Math.abs(D) / el < 0.25) continue; const t = ((e.x1 - d.x1) * ey - (e.y1 - d.y1) * ex) / D, s = ((e.x1 - d.x1) * uy - (e.y1 - d.y1) * ux) / D; if (s * el < -e.w / 2 - 6 || (s - 1) * el > e.w / 2 + 6) continue; xs.push(t); }
  const end = sg => { // sg 1: 끝점 2, -1: 끝점 1 → 새 끝 위치 t
    const T = sg > 0 ? L : 0, x = d.x1 + ux * T, y = d.y1 + uy * T, bxp = x + ux * sg * 40, byp = y + uy * sg * 40;
    if (all.some(e => luSegNear(e, bxp, byp).d < 20) || xs.some(t => Math.abs(t - T) < 6)) return T; // 이어지거나 교차로에서 정확히 끝난다
    if (cityNear(x, y, 300)) return T;
    const cs = xs.map(t => sg > 0 ? t : t).filter(t => t > 100 && t < L - 100 || (sg > 0 ? t > 100 && t < L : t > 0 && t < L - 100)); if (!cs.length) return T;
    const t = sg > 0 ? Math.max(...cs) : Math.min(...cs), over = Math.abs(T - t); let sea = false; for (let k = 0; k <= 400 && !sea; k += 50) sea = ATLAS.water(x + ux * sg * k, y + uy * sg * k);
    if (over > (sea ? 700 : 320)) return T;
    if (!sea && blds.some(b => { const W = BTYPES[b.type], s = (b.x - d.x1) * ux + (b.y - d.y1) * uy, o = Math.abs(-(b.x - d.x1) * uy + (b.y - d.y1) * ux); return o < W.h / 2 + d.w / 2 + 140 && (sg > 0 ? s > t + 60 && s < L + 60 : s < t - 60 && s > -60); })) return T; // 길가에 건물이 있으면 둔다
    return t; };
  const t0 = end(-1), t1 = end(1); if ((t0 === 0 && t1 === L) || t1 - t0 < 100) return (d._fx = d);
  return (d._fx = { ...d, x1: d.x1 + ux * t0, y1: d.y1 + uy * t0, x2: d.x1 + ux * t1, y2: d.y1 + uy * t1 });
}
// ---------- 영토를 불러올 때 (owLoad 에서 지형보다 먼저) ----------
function luLoad(i, rec, fits, circ, keep) {
  const o = sectorOrigin(i); for (const g of luHwQuery(o.x - 200, o.y - 200, o.x + SECT + 200, o.y + SECT + 200)) keep.push({ seg: g }); // 간선 위에는 지형 장애물 없음
  // 이웃 영토의 연결로가 이 영토를 지나가면 그 위도 비운다 (바위 · 풀숲이 길을 막지 않게)
  { const gx = i % GW, gy = (i / GW) | 0; for (let y = Math.max(0, gy - 3); y <= Math.min(GH - 1, gy + 3); y++) for (let x = Math.max(0, gx - 3); x <= Math.min(GW - 1, gx + 3); x++) { const j = y * GW + x; if (j === i || luZone(j) === 'wild') continue; for (const g of luPlan(j).roads) if (Math.max(g.x1, g.x2) + g.w > o.x && Math.min(g.x1, g.x2) - g.w < o.x + SECT && Math.max(g.y1, g.y2) + g.w > o.y && Math.min(g.y1, g.y2) - g.w < o.y + SECT) keep.push({ seg: g }); } }
  { const c = sectorCenter(i), q = civPortAt(c.x, c.y, 4000); if (q) { const Q = civPortGeo(q.c), seg = (a, b, w) => keep.push({ seg: { x1: a[0], y1: a[1], x2: b[0], y2: b[1], w } }); seg(Q.at(-150, -730), Q.at(-150, 730), 420); seg(Q.at(0, 0), Q.at(Q.len, 0), 220); for (const r of civRoadSegs(o.x - 200, o.y - 200, o.x + SECT + 200, o.y + SECT + 200)) keep.push({ seg: r }); } } // 안벽 · 잔교 · 항만 도로 위에는 바위가 없다
  const P = luPlan(i); if (P.zone === 'wild') return;
  const list = [];
  for (const q of P.bld) {
    if (q.off) continue;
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
const LU_CROP = { green: ['#5a4a34', '#dfe6e4', '#a8b8b0'], grain: ['#8a7a3a', '#9c8a44', '#6e6430'], veg: ['#3e5a2a', '#4f6e32', '#2f4622'], orchard: ['#3a4a26', '#24351a', '#4a5a30'], dry: ['#7a6a46', '#8a7a52', '#5e5236'], paddy: ['#3a5a52', '#4a6e5a', '#2c463e'] };
function luBake(g, x0, y0) {
  const x1 = x0 + GCH, y1 = y0 + GCH, inB = d => { const b = d.x1 !== undefined ? [Math.min(d.x1, d.x2) - d.w, Math.min(d.y1, d.y2) - d.w, Math.max(d.x1, d.x2) + d.w, Math.max(d.y1, d.y2) + d.w] : [d.x - d.w / 2 - 20, d.y - d.h / 2 - 20, d.x + d.w / 2 + 20, d.y + d.h / 2 + 20]; return !(b[2] < x0 || b[0] > x1 || b[3] < y0 || b[1] > y1); };
  const snowAt = (x, y) => { const k = secTerrKey(sectorIdx(x, y)); return k === 'snowpeak' || k === 'crystal'; };
  const s0 = sectorIdx(x0, y0), s1 = sectorIdx(x1, y1), gx0 = s0 % GW, gy0 = (s0 / GW) | 0, gx1 = s1 % GW, gy1 = (s1 / GW) | 0;
  const areas = [], roads = [];
  for (let gy = Math.max(0, gy0 - 3); gy <= Math.min(GH - 1, gy1 + 3); gy++) for (let gx = Math.max(0, gx0 - 3); gx <= Math.min(GW - 1, gx1 + 3); gx++) {
    const near = gx >= gx0 && gx <= gx1 && gy >= gy0 && gy <= gy1; // 연결로만 이웃 영토 밖으로 나간다
    const P = luPlan(gy * GW + gx); if (P.zone === 'wild') continue;
    for (const d of P.dec) { if (!inB(d)) continue; if (d.x1 !== undefined && !d.deco) roads.push(luRoadEnd(d, gy * GW + gx)); else if (near) areas.push(d); }
  }
  for (const d of areas) luDraw(g, d, snowAt(d.x, d.y));
  for (const d of luHwQuery(x0 - 200, y0 - 200, x1 + 200, y1 + 200)) if (inB(d)) roads.push(d);
  for (const d of civRoadSegs(x0 - 200, y0 - 200, x1 + 200, y1 + 200)) roads.push(d); // 도시 도로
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
  // 다리 (c2): 물 위를 지나는 포장도로 — 물 위 그림자 · 교각 · 콘크리트 상판 · 양쪽 난간
  const wetAt = (x, y) => ATLAS.water(x, y), brOf = d => { if (d._br === undefined) { const L = Math.hypot(d.x2 - d.x1, d.y2 - d.y1), k = Math.max(2, Math.ceil(L / 120)); let w = 0; for (let j = 0; j <= k; j++) if (wetAt(d.x1 + (d.x2 - d.x1) * j / k, d.y1 + (d.y2 - d.y1) * j / k)) w++; d._br = w > 0 ? 1 : 0; } return d._br; };
  const bridges = paved.filter(brOf);
  if (bridges.length) {
    g.lineCap = 'butt'; g.globalAlpha = 0.32; pass(bridges, () => '#06121c', d => d.w + 46); g.globalAlpha = 1; // 물 위 그림자는 아래 오프셋으로
    g.save(); g.translate(16, 22); g.globalAlpha = 0.28; pass(bridges, () => '#041018', d => d.w + 40); g.restore(); g.globalAlpha = 1;
    for (const d of bridges) { // 교각: 진행 방향으로 180 마다(전역 위상) 물 위에만, 상판 양옆으로 비죽 나오게
      const L = Math.hypot(d.x2 - d.x1, d.y2 - d.y1); if (L < 1) continue; let ux = (d.x2 - d.x1) / L, uy = (d.y2 - d.y1) / L; const a = Math.atan2(uy, ux); let sx = ux, sy = uy; if (sx < -1e-6 || (Math.abs(sx) < 1e-6 && sy < 0)) { sx = -sx; sy = -sy; }
      const u0 = d.x1 * sx + d.y1 * sy, dirS = ux * sx + uy * sy > 0 ? 1 : -1, P = 180;
      for (let t = 0; t <= L; t += 4) { const u = u0 + dirS * t; if (((u % P) + P) % P >= 4) continue; const px = d.x1 + ux * t, py = d.y1 + uy * t; if (!wetAt(px, py)) continue;
        g.save(); g.translate(px, py); g.rotate(a); g.globalAlpha = 0.4; g.fillStyle = '#041018'; g.fillRect(-14 + 10, -(d.w / 2 + 34) + 14, 28, d.w + 68);
        g.globalAlpha = 1; g.fillStyle = '#5e5b55'; g.fillRect(-14, -(d.w / 2 + 34), 28, d.w + 68); g.fillStyle = '#8a867c'; g.fillRect(-14, -(d.w / 2 + 34), 28, 8); g.fillRect(-14, d.w / 2 + 26, 28, 8);
        g.fillStyle = '#3a3834'; g.fillRect(8, -(d.w / 2 + 34), 6, d.w + 68); g.restore(); } }
    pass(bridges, () => '#4a4842', d => d.w + 34); pass(bridges, () => '#8d8a82', d => d.w + 26); // 상판 테두리 · 연석
    g.lineCap = 'round'; }
  pass(paved, d => brOf(d) ? '#8d8a82' : sn.get(d) ? '#8a9098' : '#6a665c', d => d.w + 22); // 보도 (다리 위는 콘크리트 연석)
  pass(paved, () => '#26262a', d => d.w + 3);                        // 가장자리 선 (합친 바깥 테두리만 남는다)
  pass(paved, d => sn.get(d) ? '#5c6068' : '#3a3a3c', d => d.w - 3); // 포장면
  // 노면 표시 (대한민국 기준): 중앙선 노란색 — 고속도로 · 국도는 노란 겹실선, 골목은 노란 점선 / 차선 흰 점선 / 길가장자리 흰 실선
  //  방향을 정규화한 전역 위상으로 끊어 그려 같은 선 위 도로는 선이 정확히 이어진다. 다른 방향 도로 안(교차로)은 비운다
  const crossOf = new Map(), crossFor = d => { let c = crossOf.get(d); if (c) return c; const ang = Math.atan2(d.y2 - d.y1, d.x2 - d.x1); c = paved.filter(e => { if (e === d) return false; let da = Math.abs(ang - Math.atan2(e.y2 - e.y1, e.x2 - e.x1)) % Math.PI; if (da > Math.PI / 2) da = Math.PI - da; return da > 0.3 && !(Math.max(e.x1, e.x2) + e.w < Math.min(d.x1, d.x2) || Math.min(e.x1, e.x2) - e.w > Math.max(d.x1, d.x2) || Math.max(e.y1, e.y2) + e.w < Math.min(d.y1, d.y2) || Math.min(e.y1, e.y2) - e.w > Math.max(d.y1, d.y2)); }); crossOf.set(d, c); return c; };
  const mark = (list, off, on, per) => { // off: 중심에서 수직 거리(정규화 방향 기준), on/per: 점선(per 0 = 실선)
    for (const d of list) {
      let ux = d.x2 - d.x1, uy = d.y2 - d.y1; const Ln = Math.hypot(ux, uy); if (Ln < 1) continue; ux /= Ln; uy /= Ln; if (ux < -1e-6 || (Math.abs(ux) < 1e-6 && uy < 0)) { ux = -ux; uy = -uy; }
      const o = typeof off === 'function' ? off(d) : off, nx = -uy * o, ny = ux * o, cross = crossFor(d), fx = (d.x2 - d.x1) / Ln, fy = (d.y2 - d.y1) / Ln, dirS = fx * ux + fy * uy > 0 ? 1 : -1, u0 = d.x1 * ux + d.y1 * uy;
      for (let t = 0; t < Ln; ) {
        let step, onNow = true;
        if (per) { const u = u0 + dirS * t, ph = ((u % per) + per) % per; onNow = ph < on; const rem = dirS > 0 ? (onNow ? on - ph : per - ph) : (onNow ? ph || on : ph - on || per - on); step = Math.min(Ln - t, Math.max(1, rem)); }
        else step = Math.min(Ln - t, 40);
        if (onNow) { const ax = d.x1 + fx * t + nx, ay = d.y1 + fy * t + ny, bx = d.x1 + fx * (t + step) + nx, by = d.y1 + fy * (t + step) + ny, mx = (ax + bx) / 2, my = (ay + by) / 2;
          if (!cross.some(e => luSegNear(e, mx, my).d < e.w / 2 + 6)) { g.moveTo(ax, ay); g.lineTo(bx, by); } }
        t += step;
      }
    }
  };
  const big = paved.filter(d => d.t === 'hw'), hwy = big.filter(d => d.w >= HW_W), small = paved.filter(d => d.t !== 'hw');
  g.lineCap = 'butt';
  g.globalAlpha = 0.85; g.strokeStyle = '#d9b43a'; g.lineWidth = 3.5; g.beginPath(); mark(big, 5, 0, 0); mark(big, -5, 0, 0); g.stroke(); // 노란 겹실선
  g.globalAlpha = 0.7; g.lineWidth = 4; g.beginPath(); mark(small, 0, 36, 66); g.stroke();                                           // 골목 노란 점선
  g.globalAlpha = 0.7; g.strokeStyle = '#e8e8e2'; g.lineWidth = 3; g.beginPath(); mark(hwy, d => d.w / 4 + 2, 40, 100); mark(hwy, d => -d.w / 4 - 2, 40, 100); g.stroke(); // 차선 흰 점선 (편도 2차로)
  g.globalAlpha = 0.6; g.lineWidth = 3; g.beginPath(); mark(big, d => d.w / 2 - 9, 0, 0); mark(big, d => -d.w / 2 + 9, 0, 0); g.stroke(); // 길가장자리 흰 실선
  { // 막다른 끝 (c5): 아무 길에도 닿지 않는 끝은 둥글게 끝내지 않고 방호 울타리 · 볼라드로 막는다
    g.globalAlpha = 1; for (const d of paved) { if (d.t === 'hw' || d.w < 60) continue; const L = Math.hypot(d.x2 - d.x1, d.y2 - d.y1); if (L < 1) continue;
      for (const s of [1, -1]) { const x = s > 0 ? d.x2 : d.x1, y = s > 0 ? d.y2 : d.y1; const vx = (d.x2 - d.x1) / L * s, vy = (d.y2 - d.y1) / L * s; if (roads.some(e => { if (e === d || luSegNear(e, x, y).d >= e.w / 2 + d.w / 2 + 14) return false; const el = Math.hypot(e.x2 - e.x1, e.y2 - e.y1) || 1; if (Math.abs((e.x2 - e.x1) * vy - (e.y2 - e.y1) * vx) / el > 0.25) return true; return Math.max((e.x1 - x) * vx + (e.y1 - y) * vy, (e.x2 - x) * vx + (e.y2 - y) * vy) > 20; })) continue; /* 같은 줄에 겹친 길은 더 이어질 때만 이어진 것으로 본다 */
        g.save(); g.translate(x, y); g.rotate(Math.atan2(d.y2 - d.y1, d.x2 - d.x1) + (s > 0 ? 0 : Math.PI)); const W = d.w;
        g.fillStyle = '#6a665c'; g.fillRect(0, -W / 2 - 11, W / 2 + 12, W + 22); g.fillStyle = '#3a3a3c'; g.fillRect(-2, -W / 2 + 1, W / 2 - 2, W - 2);
        g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(W / 2 - 6, -W / 2 + 4, 14, W); g.fillStyle = '#e0b020'; g.fillRect(W / 2 - 12, -W / 2, 12, W); g.fillStyle = '#1e1a16'; for (let q = -W / 2 + 6; q < W / 2; q += 24) g.fillRect(W / 2 - 12, q, 12, 12);
        g.fillStyle = '#c84030'; for (const q of [-W / 2 + 5, W / 2 - 5]) { g.beginPath(); g.arc(W / 2 - 24, q, 7, 0, TAU); g.fill(); } g.restore(); } } }
  if (bridges.length) { // 다리 난간: 아래 그림자 · 철제 난간대 · 기둥(전역 위상 60 마다)
    const ST = 40, wetMask = d => { if (d._bm) return d._bm; const L = Math.hypot(d.x2 - d.x1, d.y2 - d.y1), n = Math.max(1, Math.ceil(L / ST)), w = []; for (let j = 0; j <= n; j++) w.push(wetAt(d.x1 + (d.x2 - d.x1) * j / n, d.y1 + (d.y2 - d.y1) * j / n)); const m = w.map((_, j) => w.slice(Math.max(0, j - 4), j + 5).some(Boolean)); return (d._bm = m); }; // 물 위 + 양끝 160 (교대) 에만 난간
    const rail = (o) => { for (const d of bridges) { const L = Math.hypot(d.x2 - d.x1, d.y2 - d.y1); if (L < 1) continue; const ux = (d.x2 - d.x1) / L, uy = (d.y2 - d.y1) / L, nx = -uy * o(d), ny = ux * o(d), m = wetMask(d), n = m.length - 1;
      for (let j = 0; j < n; j++) if (m[j] && m[j + 1]) { const t0 = L * j / n, t1 = L * (j + 1) / n; g.moveTo(d.x1 + ux * t0 + nx, d.y1 + uy * t0 + ny); g.lineTo(d.x1 + ux * t1 + nx, d.y1 + uy * t1 + ny); } } };
    const sides = [d => d.w / 2 + 12, d => -d.w / 2 - 12];
    g.globalAlpha = 0.45; g.strokeStyle = '#000'; g.lineWidth = 9; g.beginPath(); for (const o of sides) rail(d => o(d) + 3); g.stroke();
    g.globalAlpha = 1; g.strokeStyle = '#3c4046'; g.lineWidth = 7; g.beginPath(); for (const o of sides) rail(o); g.stroke();
    g.strokeStyle = '#b8bcc0'; g.lineWidth = 3; g.beginPath(); for (const o of sides) rail(o); g.stroke();
    g.fillStyle = '#2a2d32'; for (const d of bridges) { const L = Math.hypot(d.x2 - d.x1, d.y2 - d.y1); if (L < 1) continue; const ux = (d.x2 - d.x1) / L, uy = (d.y2 - d.y1) / L; let sx = ux, sy = uy; if (sx < -1e-6 || (Math.abs(sx) < 1e-6 && sy < 0)) { sx = -sx; sy = -sy; } const u0 = d.x1 * sx + d.y1 * sy, dirS = ux * sx + uy * sy > 0 ? 1 : -1;
      const m = wetMask(d), n = m.length - 1; for (let t = 0; t <= L; t += 3) { const u = u0 + dirS * t; if (((u % 60) + 60) % 60 >= 3 || !m[Math.round(t / L * n)]) continue; for (const o of sides) { const v = o(d); g.fillRect(d.x1 + ux * t - uy * v - 4, d.y1 + uy * t + ux * v - 4, 8, 8); } } } }
  g.restore();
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
  } else if (d.t === 'soil') { // 경작지 바닥: 물 · 도시를 뺀 칸만 — 밭 사이 두렁 · 길섶까지 같은 흙
    const r = mulberry32(d.s); g.globalAlpha = 0.92; g.fillStyle = snow ? '#a2a6a8' : '#54452f';
    for (const [x0, y0, x1] of d.runs) g.fillRect(x0, y0, x1 - x0, 100);
    g.globalAlpha = 0.18; for (let k = 0; k < 90; k++) { const q = d.runs[(r() * d.runs.length) | 0], px = q[0] + r() * (q[2] - q[0]), py = q[1] + r() * 100; g.fillStyle = r() < 0.5 ? '#2e2418' : '#7a6646'; g.beginPath(); g.ellipse(px, py, 20 + r() * 40, 8 + r() * 16, r() * 3, 0, TAU); g.fill(); }
  } else if (d.t === 'trees') { // 방풍림
    for (const [x, y, rr] of d.pts) { g.globalAlpha = 0.35; g.fillStyle = '#000'; g.beginPath(); g.arc(x + 6, y + 8, rr + 2, 0, TAU); g.fill(); }
    for (const [x, y, rr] of d.pts) { g.globalAlpha = 1; g.fillStyle = snow ? '#7e9088' : '#2c4222'; g.beginPath(); g.arc(x, y, rr + 2, 0, TAU); g.fill(); g.fillStyle = snow ? '#c8d4d0' : '#3e5a2c'; g.beginPath(); g.arc(x - 2, y - 3, rr * 0.75, 0, TAU); g.fill(); g.fillStyle = snow ? '#eef2f0' : '#557a3a'; g.beginPath(); g.arc(x - 4, y - 6, rr * 0.35, 0, TAU); g.fill(); }
  } else if (d.t === 'canal') { // 용수로
    for (const [x0, x1] of d.runs) { g.globalAlpha = 1; g.fillStyle = '#3a2e20'; g.fillRect(x0, d.cy - 9, x1 - x0, 18); g.fillStyle = snow ? '#c8dce4' : '#3a6a7a'; g.fillRect(x0, d.cy - 6, x1 - x0, 12); g.globalAlpha = 0.5; g.fillStyle = '#9ad0e0'; for (let xx = x0 + 10; xx < x1 - 20; xx += 46) g.fillRect(xx, d.cy - 3, 18, 2); }
  } else if (d.t === 'farmyard') { // 농가 마당: 다진 흙 · 건초 더미 · 울타리
    const r = mulberry32(d.s), x = d.x - d.w / 2, y = d.y - d.h / 2;
    g.globalAlpha = 0.95; g.fillStyle = snow ? '#b0b2b0' : '#7a6448'; g.fillRect(x, y, d.w, d.h);
    g.globalAlpha = 0.25; for (let k = 0; k < 14; k++) { g.fillStyle = r() < 0.5 ? '#3e3020' : '#9a8460'; g.beginPath(); g.ellipse(x + r() * d.w, y + r() * d.h, 14 + r() * 24, 6 + r() * 10, r() * 3, 0, TAU); g.fill(); }
    for (let k = 0; k < 4; k++) { const hx = x + d.w - 30 - (k % 2) * 34, hy = y + d.h - 40 - ((k / 2) | 0) * 34; g.globalAlpha = 0.4; g.fillStyle = '#000'; g.beginPath(); g.arc(hx + 4, hy + 5, 15, 0, TAU); g.fill(); g.globalAlpha = 1; g.fillStyle = snow ? '#e4e0d0' : '#c8a84a'; g.beginPath(); g.arc(hx, hy, 14, 0, TAU); g.fill(); g.strokeStyle = '#8a6e2a'; g.lineWidth = 2; g.beginPath(); g.arc(hx, hy, 8, 0, TAU); g.stroke(); }
    g.globalAlpha = 0.9; g.strokeStyle = '#4a3622'; g.lineWidth = 4; g.strokeRect(x, y, d.w, d.h); g.fillStyle = '#4a3622'; for (let xx = x; xx <= x + d.w; xx += 40) { g.fillRect(xx - 3, y - 3, 6, 6); g.fillRect(xx - 3, y + d.h - 3, 6, 6); }
  } else if (d.t === 'field') {
    const C = LU_CROP[d.crop] || LU_CROP.veg, r = mulberry32(d.s), x = d.x - d.w / 2, y = d.y - d.h / 2, W = d.w, H = d.h;
    // 바탕 (길이 방향으로 살짝 짙어졌다 옅어지는 색)
    g.globalAlpha = 1; const gr = g.createLinearGradient(x, y, x, y + H); gr.addColorStop(0, snow ? '#a8aeae' : C[0]); gr.addColorStop(0.5, snow ? '#b6bcbc' : C[1]); gr.addColorStop(1, snow ? '#a0a6a6' : C[0]); g.fillStyle = gr; g.fillRect(x, y, W, H);
    if (d.crop === 'grain') { // 밀 · 보리: 촘촘한 이랑 + 바람 자국
      g.globalAlpha = 0.45; g.strokeStyle = snow ? '#8e9494' : C[2]; g.lineWidth = 2; g.beginPath(); for (let xx = x + 6; xx < x + W - 3; xx += 9) { g.moveTo(xx, y + 4); g.lineTo(xx, y + H - 4); } g.stroke();
      g.globalAlpha = 0.16; g.fillStyle = '#f0e0a0'; for (let k = 0; k < W * H / 30000; k++) { g.beginPath(); g.ellipse(x + 30 + r() * (W - 60), y + 30 + r() * (H - 60), 30 + r() * 50, 10 + r() * 14, 0.4, 0, TAU); g.fill(); }
    } else if (d.crop === 'veg') { // 채소: 고랑 + 줄마다 포기
      g.globalAlpha = 0.55; g.strokeStyle = '#3a2a1a'; g.lineWidth = 5; g.beginPath(); for (let xx = x + 10; xx < x + W - 4; xx += 20) { g.moveTo(xx, y + 6); g.lineTo(xx, y + H - 6); } g.stroke();
      g.globalAlpha = 0.95; for (let xx = x + 20; xx < x + W - 8; xx += 20) for (let yy = y + 14; yy < y + H - 10; yy += 16) { g.fillStyle = snow ? '#d8e0dc' : (r() < 0.5 ? C[1] : C[2]); g.beginPath(); g.arc(xx, yy, 5 + r() * 1.5, 0, TAU); g.fill(); }
    } else if (d.crop === 'orchard') { // 과수원: 줄 맞춘 나무 + 그늘 + 열매
      g.globalAlpha = 0.5; g.fillStyle = '#3a2e1e'; g.fillRect(x, y, W, H);
      for (let yy = y + 28; yy < y + H - 18; yy += 50) for (let xx = x + 28; xx < x + W - 18; xx += 50) { g.globalAlpha = 0.35; g.fillStyle = '#000'; g.beginPath(); g.arc(xx + 5, yy + 7, 18, 0, TAU); g.fill(); g.globalAlpha = 1; g.fillStyle = snow ? '#8a9a94' : C[1]; g.beginPath(); g.arc(xx, yy, 17, 0, TAU); g.fill(); g.fillStyle = snow ? '#dfe6e2' : C[2]; g.beginPath(); g.arc(xx - 4, yy - 5, 9, 0, TAU); g.fill(); if (!snow && r() < 0.6) { g.fillStyle = r() < 0.5 ? '#c8402a' : '#e0a030'; for (let f = 0; f < 3; f++) { g.beginPath(); g.arc(xx - 9 + r() * 18, yy - 9 + r() * 18, 2.2, 0, TAU); g.fill(); } } }
    } else if (d.crop === 'paddy') { // 논: 물 + 볏모 줄 + 반사
      g.globalAlpha = 0.85; g.fillStyle = snow ? '#c8d8de' : '#3e6670'; g.fillRect(x + 6, y + 6, W - 12, H - 12);
      g.globalAlpha = 0.25; g.fillStyle = '#cfe8f0'; for (let k = 0; k < 4; k++) g.fillRect(x + 20 + r() * (W - 80), y + 20 + r() * (H - 40), 40 + r() * 40, 3);
      g.globalAlpha = 0.9; g.fillStyle = snow ? '#9aa8a4' : '#6a9a4a'; for (let yy = y + 16; yy < y + H - 10; yy += 16) for (let xx = x + 14; xx < x + W - 10; xx += 16) g.fillRect(xx - 1.5, yy - 3, 3, 6);
    } else if (d.crop === 'green') { // 비닐하우스 줄
      for (let xx = x + 10; xx + 52 < x + W - 4; xx += 66) { g.globalAlpha = 0.35; g.fillStyle = '#000'; g.fillRect(xx + 5, y + 12, 52, H - 20); g.globalAlpha = 0.85; g.fillStyle = snow ? '#f0f4f4' : '#d6e2de'; g.fillRect(xx, y + 8, 52, H - 20); g.globalAlpha = 0.5; g.fillStyle = '#ffffff'; g.fillRect(xx + 8, y + 8, 10, H - 20); g.strokeStyle = '#8a9a94'; g.lineWidth = 1.5; g.beginPath(); for (let yy = y + 20; yy < y + H - 14; yy += 24) { g.moveTo(xx, yy); g.lineTo(xx + 52, yy); } g.stroke(); }
    } else { // 건조 작물 · 갈아엎은 밭
      g.globalAlpha = 0.5; for (let xx = x + 6, k = 0; xx < x + W - 3; xx += 8, k++) { g.fillStyle = k % 2 ? '#3e3222' : '#8a7652'; g.fillRect(xx, y + 4, 4, H - 8); }
      g.globalAlpha = 0.8; g.fillStyle = snow ? '#c0c4c4' : C[2]; for (let k = 0; k < W * H / 3500; k++) { g.beginPath(); g.arc(x + 8 + r() * (W - 16), y + 8 + r() * (H - 16), 2 + r() * 3, 0, TAU); g.fill(); }
    }
    // 두렁 (흙둑) — 점선 울타리 대신
    g.globalAlpha = 0.9; g.strokeStyle = snow ? '#b8bcbc' : '#6a5438'; g.lineWidth = 6; g.strokeRect(x - 2, y - 2, W + 4, H + 4); g.globalAlpha = 0.35; g.strokeStyle = '#2a2014'; g.lineWidth = 1.5; g.strokeRect(x + 1, y + 1, W - 2, H - 2);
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
  } else if (d.t === 'pit') { // 노천 광산: 계단식 벤치 · 나선형 운반로 · 바닥 물웅덩이 · 덤프트럭 · 굴착기
    const r = mulberry32(d.s), cols = d.crystal ? ['#6a7090', '#5e6686', '#525a7a', '#464e6e', '#3a4262', '#2e3656'] : ['#7a6a54', '#6c5c48', '#5e4f3d', '#504233', '#43362a', '#362b21'], N = cols.length, rx = d.w / 2, ry = d.h / 2;
    g.globalAlpha = 0.5; g.fillStyle = '#2a2218'; g.beginPath(); g.ellipse(d.x + 10, d.y + 14, rx + 16, ry + 14, 0, 0, TAU); g.fill();
    for (let k = 0; k < N; k++) { const f = 1 - k * 0.15, cy = d.y + k * 8; g.globalAlpha = 1; g.fillStyle = cols[k]; g.beginPath(); g.ellipse(d.x, cy, rx * f, ry * f, 0, 0, TAU); g.fill();
      g.globalAlpha = 0.55; g.strokeStyle = d.crystal ? '#b8c8f0' : '#9a8466'; g.lineWidth = 4; g.beginPath(); g.ellipse(d.x, cy - 2, rx * f - 2, ry * f - 2, 0, Math.PI * 1.05, Math.PI * 1.95); g.stroke(); // 벤치 윗면 빛
      g.globalAlpha = 0.35; g.strokeStyle = '#1a140e'; g.lineWidth = 3; g.beginPath(); g.ellipse(d.x, cy + 2, rx * f, ry * f, 0, Math.PI * 0.05, Math.PI * 0.95); g.stroke();
      g.globalAlpha = 0.22; g.fillStyle = '#1e1810'; for (let q = 0; q < 10; q++) { const a = r() * TAU; g.beginPath(); g.ellipse(d.x + Math.cos(a) * rx * f * 0.92, cy + Math.sin(a) * ry * f * 0.92, 6 + r() * 8, 3 + r() * 4, a, 0, TAU); g.fill(); } }
    // 나선형 운반로 (가장자리에서 바닥까지 감겨 내려간다)
    g.globalAlpha = 0.85; g.strokeStyle = d.crystal ? '#8a92b4' : '#9a8668'; g.lineWidth = 20; g.lineCap = 'round'; g.beginPath();
    const a0 = r() * TAU; for (let t = 0; t <= 1.001; t += 0.02) { const f = 1 - t * 0.78, a = a0 + t * Math.PI * 2.6, x = d.x + Math.cos(a) * rx * f * 0.93, y = d.y + t * N * 8 + Math.sin(a) * ry * f * 0.93; t ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke();
    g.globalAlpha = 0.35; g.strokeStyle = '#2a2016'; g.lineWidth = 3; g.setLineDash([10, 10]); g.stroke(); g.setLineDash([]);
    // 바닥: 고인 물
    g.globalAlpha = 0.85; g.fillStyle = d.crystal ? '#5a8ab8' : '#3e5a5a'; g.beginPath(); g.ellipse(d.x + rx * 0.05, d.y + N * 8, rx * 0.16, ry * 0.14, 0, 0, TAU); g.fill(); g.globalAlpha = 0.35; g.fillStyle = '#cfe8f0'; g.fillRect(d.x - rx * 0.06, d.y + N * 8 - 4, rx * 0.12, 3);
    if (d.crystal) { g.globalAlpha = 0.85; for (let k = 0; k < 16; k++) { const a = r() * TAU, rr = 0.3 + r() * 0.5; g.fillStyle = r() < 0.5 ? '#9fd8ff' : '#c4a8ff'; const x = d.x + Math.cos(a) * rx * rr, y = d.y + Math.sin(a) * ry * rr; g.beginPath(); g.moveTo(x, y - 14); g.lineTo(x + 7, y); g.lineTo(x, y + 7); g.lineTo(x - 7, y); g.closePath(); g.fill(); } }
    // 덤프트럭 · 굴착기
    for (let k = 0; k < 3; k++) { const t = 0.2 + k * 0.28, f = 1 - t * 0.78, a = a0 + t * Math.PI * 2.6, x = d.x + Math.cos(a) * rx * f * 0.93, y = d.y + t * N * 8 + Math.sin(a) * ry * f * 0.93; g.save(); g.translate(x, y); g.rotate(a + Math.PI / 2); g.globalAlpha = 0.4; g.fillStyle = '#000'; g.fillRect(-15, -9, 34, 22); g.globalAlpha = 1; g.fillStyle = '#d8a020'; g.fillRect(-18, -11, 26, 22); g.fillStyle = '#6a5a3a'; g.fillRect(-15, -8, 20, 16); g.fillStyle = '#c89018'; g.fillRect(9, -9, 10, 18); g.fillStyle = '#2a3a4a'; g.fillRect(12, -6, 5, 12); g.restore(); }
    { const x = d.x - rx * 0.12, y = d.y + N * 8 - ry * 0.12; g.globalAlpha = 1; g.fillStyle = '#e0a828'; g.fillRect(x - 14, y - 12, 28, 24); g.fillStyle = '#2a2a2a'; g.fillRect(x - 18, y - 14, 36, 5); g.fillRect(x - 18, y + 9, 36, 5); g.strokeStyle = '#c89018'; g.lineWidth = 6; g.beginPath(); g.moveTo(x + 6, y); g.lineTo(x + 34, y - 18); g.lineTo(x + 48, y - 4); g.stroke(); g.fillStyle = '#5a5a5a'; g.fillRect(x + 42, y - 8, 12, 12); }
  } else if (d.t === 'conveyor') { // 벨트 컨베이어 (받침대 + 벨트 + 광석)
    const L = Math.hypot(d.x2 - d.x1, d.y2 - d.y1), a = Math.atan2(d.y2 - d.y1, d.x2 - d.x1); g.save(); g.translate(d.x1, d.y1); g.rotate(a);
    g.globalAlpha = 0.4; g.fillStyle = '#000'; g.fillRect(6, -6, L, 26); g.globalAlpha = 1; g.fillStyle = '#4a4a4e'; for (let x = 10; x < L; x += 60) g.fillRect(x, -16, 8, 32);
    g.fillStyle = '#6a6e74'; g.fillRect(0, -11, L, 22); g.fillStyle = '#2a2a2c'; g.fillRect(0, -7, L, 14); g.fillStyle = snow ? '#c8ccd0' : '#7a6248'; for (let x = 8; x < L - 8; x += 22) g.fillRect(x, -4, 12, 8); g.restore();
  } else if (d.t === 'ore') { // 광석 더미 (원뿔)
    const gr = g.createRadialGradient(d.x - d.w * 0.15, d.y - d.h * 0.15, 4, d.x, d.y, d.w / 2); gr.addColorStop(0, d.col ? '#a8b8e8' : '#9a8a6a'); gr.addColorStop(1, d.col ? '#46507a' : '#4a3e2c');
    g.globalAlpha = 0.4; g.fillStyle = '#000'; g.beginPath(); g.arc(d.x + 8, d.y + 10, d.w / 2, 0, TAU); g.fill(); g.globalAlpha = 1; g.fillStyle = gr; g.beginPath(); g.arc(d.x, d.y, d.w / 2, 0, TAU); g.fill();
  } else if (d.t === 'pond') { // 침전지(광미 댐): 흙둑 + 탁한 물
    const x = d.x - d.w / 2, y = d.y - d.h / 2; g.globalAlpha = 1; g.fillStyle = '#5a4a36'; g.beginPath(); g.roundRect(x, y, d.w, d.h, 60); g.fill(); g.fillStyle = snow ? '#c8d8de' : '#7a8a6a'; g.beginPath(); g.roundRect(x + 22, y + 22, d.w - 44, d.h - 44, 44); g.fill(); g.globalAlpha = 0.35; g.fillStyle = '#c8d0a0'; g.beginPath(); g.roundRect(x + 40, y + d.h * 0.55, d.w * 0.5, d.h * 0.25, 30); g.fill();
  } else if (d.t === 'containers') { // 컨테이너 야적장 (2단 쌓기)
    const r = mulberry32(d.s), cs = ['#a8402a', '#2a5a8a', '#3a7a4a', '#c88a2a', '#6a6e74', '#8a2a3a'], x0 = d.x - d.w / 2, y0 = d.y - d.h / 2;
    g.globalAlpha = 1; for (let row = 0; row < 2; row++) for (let x = x0; x + 120 <= x0 + d.w; x += 128) { if (r() < 0.12) continue; const y = y0 + row * 72, col = cs[(r() * cs.length) | 0]; g.globalAlpha = 0.4; g.fillStyle = '#000'; g.fillRect(x + 5, y + 7, 120, 60); g.globalAlpha = 1; g.fillStyle = col; g.fillRect(x, y, 120, 60); g.fillStyle = 'rgba(0,0,0,0.22)'; for (let k = 6; k < 120; k += 10) g.fillRect(x + k, y + 3, 3, 54); g.fillStyle = 'rgba(255,255,255,0.15)'; g.fillRect(x, y, 120, 5); if (r() < 0.4) { g.fillStyle = cs[(r() * cs.length) | 0]; g.fillRect(x + 4, y + 4, 112, 52); g.fillStyle = 'rgba(255,255,255,0.18)'; g.fillRect(x + 4, y + 4, 112, 6); } }
  } else if (d.t === 'stack') { // 굴뚝 (적백 줄무늬 꼭대기 + 연기)
    const R = d.w / 2; g.globalAlpha = 0.45; g.fillStyle = '#000'; g.beginPath(); g.ellipse(d.x + R * 1.6, d.y + R * 1.2, R * 2.2, R * 0.9, 0.5, 0, TAU); g.fill();
    g.globalAlpha = 1; g.fillStyle = '#8a8a86'; g.beginPath(); g.arc(d.x, d.y, R, 0, TAU); g.fill(); g.strokeStyle = '#c8302a'; g.lineWidth = R * 0.35; g.beginPath(); g.arc(d.x, d.y, R * 0.8, 0, TAU); g.stroke(); g.strokeStyle = '#e8e8e4'; g.lineWidth = R * 0.18; g.beginPath(); g.arc(d.x, d.y, R * 0.55, 0, TAU); g.stroke(); g.fillStyle = '#1a1a1a'; g.beginPath(); g.arc(d.x, d.y, R * 0.42, 0, TAU); g.fill();
    g.globalAlpha = 0.18; g.fillStyle = '#d8d8d8'; for (let k = 1; k < 5; k++) { g.beginPath(); g.arc(d.x + k * R * 0.9, d.y - k * R * 0.5, R * (0.5 + k * 0.25), 0, TAU); g.fill(); }
  } else if (d.t === 'cooling') { // 냉각탑 (쌍곡면 — 위에서 본 둥근 테 + 안쪽 그늘 + 수증기)
    const R = d.w / 2; g.globalAlpha = 0.45; g.fillStyle = '#000'; g.beginPath(); g.arc(d.x + 18, d.y + 22, R, 0, TAU); g.fill();
    const gr = g.createRadialGradient(d.x - R * 0.3, d.y - R * 0.3, R * 0.2, d.x, d.y, R); gr.addColorStop(0, '#d8d6d0'); gr.addColorStop(1, '#8a8882'); g.globalAlpha = 1; g.fillStyle = gr; g.beginPath(); g.arc(d.x, d.y, R, 0, TAU); g.fill();
    g.fillStyle = '#3a3a3c'; g.beginPath(); g.arc(d.x, d.y, R * 0.74, 0, TAU); g.fill(); g.fillStyle = '#26282a'; g.beginPath(); g.arc(d.x + R * 0.1, d.y + R * 0.1, R * 0.6, 0, TAU); g.fill();
    g.globalAlpha = 0.28; g.fillStyle = '#f4f6f8'; for (let k = 0; k < 7; k++) { const a = k * 0.9; g.beginPath(); g.arc(d.x + Math.cos(a) * R * 0.3, d.y + Math.sin(a) * R * 0.3, R * 0.45, 0, TAU); g.fill(); }
  } else if (d.t === 'switch') { // 변전소(개폐소): 자갈 바닥 + 변압기 줄 + 철골 + 전선
    const r = mulberry32(d.s), x0 = d.x - d.w / 2, y0 = d.y - d.h / 2; g.globalAlpha = 1; g.fillStyle = '#7a7a74'; g.fillRect(x0, y0, d.w, d.h); g.globalAlpha = 0.3; g.fillStyle = '#4a4a46'; for (let k = 0; k < 40; k++) g.fillRect(x0 + r() * d.w, y0 + r() * d.h, 4, 4);
    g.globalAlpha = 1; for (let y = y0 + 50; y < y0 + d.h - 30; y += 90) { for (let x = x0 + 40; x < x0 + d.w - 30; x += 70) { g.fillStyle = '#4a5a52'; g.fillRect(x - 16, y - 20, 32, 40); g.fillStyle = '#6a7a72'; g.fillRect(x - 12, y - 16, 24, 6); g.fillStyle = '#c8c8c0'; for (let q = -1; q <= 1; q++) g.fillRect(x + q * 9 - 2, y - 26, 4, 8); } g.strokeStyle = '#2a2a2a'; g.lineWidth = 1.5; for (let q = -1; q <= 1; q++) { g.beginPath(); g.moveTo(x0 + 10, y - 22 + q * 9); g.lineTo(x0 + d.w - 10, y - 22 + q * 9); g.stroke(); } }
    g.strokeStyle = '#c8b020'; g.lineWidth = 4; g.setLineDash([16, 10]); g.strokeRect(x0 + 2, y0 + 2, d.w - 4, d.h - 4); g.setLineDash([]);
  } else if (d.t === 'coal') { // 저탄장
    const r = mulberry32(d.s); g.globalAlpha = 1; g.fillStyle = '#1e1e20'; g.beginPath(); g.ellipse(d.x, d.y, d.w / 2, d.h / 2, 0, 0, TAU); g.fill(); g.fillStyle = '#3a3a3e'; for (let k = 0; k < 30; k++) { const a = r() * TAU, rr = r(); g.beginPath(); g.arc(d.x + Math.cos(a) * d.w / 2 * rr * 0.9, d.y + Math.sin(a) * d.h / 2 * rr * 0.9, 3 + r() * 5, 0, TAU); g.fill(); }
  } else if (d.t === 'pylons') { // 송전탑 줄 (철탑 발판 + 전선 3가닥)
    g.globalAlpha = 0.85; g.strokeStyle = '#2a2a2c'; g.lineWidth = 1.5; for (const q of [-14, 0, 14]) { g.beginPath(); d.pts.forEach(([x, y], k) => k ? g.lineTo(x, y + q) : g.moveTo(x, y + q)); g.stroke(); }
    for (const [x, y] of d.pts) { g.globalAlpha = 0.35; g.fillStyle = '#000'; g.fillRect(x - 12, y - 8, 30, 30); g.globalAlpha = 1; g.strokeStyle = '#8a8c90'; g.lineWidth = 3; g.strokeRect(x - 16, y - 16, 32, 32); g.beginPath(); g.moveTo(x - 16, y - 16); g.lineTo(x + 16, y + 16); g.moveTo(x + 16, y - 16); g.lineTo(x - 16, y + 16); g.stroke(); g.fillStyle = '#6a6c70'; g.fillRect(x - 4, y - 22, 8, 44); }
  }
  g.restore();
}
// 지형 장애물 · 풀숲이 길 · 밭 · 부지에 생기지 않게 (owLoad 의 fits · 장식에서)
function luKeepHit(keep, x, y, r) { for (const q of keep) { if (q.seg) { if (luSegRect(q.seg, x, y, r * 2, r * 2, 0)) return true; } else if (Math.abs(x - q.x) < q.w / 2 + r && Math.abs(y - q.y) < q.h / 2 + r) return true; } return false; }
// 새로 만드는 영토의 군락 · 상자 · 생존자 · 거점 자리가 계획된 건물 · 광산 위에 생기지 않게 (genOpenSector 에서)
function luBlocked(i, x, y, pad) {
  const P = luPlan(i); if (P.zone === 'wild') return false;
  for (const q of P.bld) { if (q.off) continue; const T = BTYPES[q.type]; if (Math.abs(x - q.x) < T.w / 2 + pad && Math.abs(y - q.y) < T.h / 2 + 40 + pad) return true; }
  for (const d of P.dec) if (d.t === 'pit' && Math.abs(x - d.x) < d.w / 2 + pad && Math.abs(y - d.y) < d.h / 2 + pad) return true;
  return false;
}
// 지도 표시용: 영토 이름 옆에 쓰임새 (영토 정보 · 지도 선택)
function luZoneName(i) { const z = luPlan(i).zone; if (z === 'wild') return ''; if (z === 'urban' || z === 'suburb') { const c = sectorCenter(i), cd = luCityDist(c.x, c.y); if (cd.d < luUrbanR(cd.c) + 6000) return `${cd.c.name} ${z === 'urban' ? '시가지' : '교외'}`; } return LU_ZONE_NAME[z]; }
