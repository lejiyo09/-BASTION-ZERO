'use strict';
// ============================================================
// 투사체 충돌 — 길찾기 격자(NAVS)와 분리된 탄환 전용 차폐 판정.
// 예전에는 탄이 navAt(x,y)===1 칸에 들어가면 사라졌다. NAVS 에는 바다·호수가 "통과 불가"로 구워지고
// 갈대·잔해 같은 낮은 장애물도 50px 칸 전체를 막으므로, 물 위나 갈대밭 너머로 쏜 탄이 허공에서 사라졌다.
// 이제 탄은 장애물 자체(원·사각형)와 "직전 위치 → 현재 위치" 선분으로 맞대어 판정한다.
//   · 장애물 종류마다 차폐 규칙(PROJ_COVER): 2 = 단단한 엄폐(탄 정지), 1 = 낮은 엄폐(피해 감쇠 후 통과), 0 = 통과
//   · 장애물별 개별 덮어쓰기: o.blocksProjectiles(true/false) · o.projRes(0~1) · o.off(열린 문 등)
//   · 큰 장애물(긴 벽·도시 건물)도 놓치지 않도록, OBST.grid 에 들어가는 순간 차지하는 모든 칸에 따로 등록한다.
// ============================================================
const PROJ_COVER = {
  // 단단한 엄폐 — rf: 충돌 반경 배율(원), 판정이 그림보다 약간 작게
  rock: { b: 2, rf: 0.85 }, mesa: { b: 2, rf: 0.9 }, cliff: { b: 2, rf: 0.9 }, spire: { b: 2, rf: 0.85 },
  crystalB: { b: 2, rf: 0.85 }, crystal: { b: 2, rf: 0.8 }, pillar: { b: 2, rf: 0.9 }, bldg: { b: 2, rf: 1 },
  tank: { b: 2, rf: 0.9 }, ridge: { b: 2, rf: 0.85 }, cbld: { b: 2, rf: 1 }, cwall: { b: 2, rf: 0.8 },
  dwall: { b: 2, rf: 1 }, dpillar: { b: 2, rf: 0.9 }, ddoor: { b: 2, rf: 1 }, iwall: { b: 2, rf: 1 }, idoor: { b: 2, rf: 1 },
  house: { b: 2, rf: 1 }, landmark: { b: 2, rf: 0.9 },   // 실내로 들어가는 건물 외벽 · 기념물
  tree: { b: 2, rf: 0.4 },        // 나무는 줄기만 막는다 (잎 너머로는 쏠 수 있음)
  // 낮은 엄폐 — res: 한 번 지날 때 줄어드는 피해 비율
  rubble: { b: 1, res: 0.2 }, ifurn: { b: 1, res: 0.25 }, dprop: { b: 1, res: 0.25 },
  // 통과
  reed: { b: 0 }, chasm: { b: 0 }, pond: { b: 0 },   // 갈대 · 균열(낮은 지면) · 연못/물웅덩이
};
// 투사체 종류별 관통력: 낮은 엄폐를 무시하는가 · 낮은 엄폐 감쇠 배율
const PROJ_PEN = {
  bullet: { soft: 1 }, pellet: { soft: 1.6 }, slug: { soft: 0 }, snipe: { soft: 0 }, harpoon: { soft: 0 },
  rail: { soft: 0 }, glob: { soft: 0, softStop: false }, spear: { soft: 0 },
};
function projCover(o) {
  if (o.off) return null;
  const d = PROJ_COVER[o.kind] || { b: 2, rf: 1 };
  if (o.blocksProjectiles === false) return null;
  if (o.blocksProjectiles === true && d.b < 2) return { b: 2, rf: 1 };
  if (o.projRes != null) return { b: 1, res: o.projRes };
  return d.b ? d : null;
}

// ---------- 탄환 전용 공간 격자 (장애물이 걸친 모든 칸에 등록) ----------
const PCELL = 250, PCN = Math.ceil(PHYS / PCELL);
const PGRID = new Map();
let PG_STAMP = 1;
function pgCells(o, fn) {
  const col = colOf(o); if (col) { const seen = new Set(); for (const q of col) for (let cy = clamp(((q.y - q.R) / PCELL) | 0, 0, PCN - 1); cy <= clamp(((q.y + q.R) / PCELL) | 0, 0, PCN - 1); cy++) for (let cx = clamp(((q.x - q.R) / PCELL) | 0, 0, PCN - 1); cx <= clamp(((q.x + q.R) / PCELL) | 0, 0, PCN - 1); cx++) seen.add(cy * PCN + cx); seen.forEach(k => fn(k)); return; }
  const hw = o.c ? o.r : o.w / 2, hh = o.c ? o.r : o.h / 2;
  const x0 = clamp(((o.x - hw) / PCELL) | 0, 0, PCN - 1), x1 = clamp(((o.x + hw) / PCELL) | 0, 0, PCN - 1);
  const y0 = clamp(((o.y - hh) / PCELL) | 0, 0, PCN - 1), y1 = clamp(((o.y + hh) / PCELL) | 0, 0, PCN - 1);
  for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) fn(cy * PCN + cx);
}
function pgAdd(o) {
  if (o._pg) return;
  o._pg = true;
  pgCells(o, k => { let c = PGRID.get(k); if (!c) PGRID.set(k, c = []); c.push(o); });
}
function pgRemove(o) {
  if (!o._pg) return;
  o._pg = false;
  pgCells(o, k => { const c = PGRID.get(k); if (!c) return; const i = c.indexOf(o); if (i >= 0) c.splice(i, 1); if (!c.length) PGRID.delete(k); });
}
function pgClear() { for (const c of PGRID.values()) for (const o of c) o._pg = false; PGRID.clear(); }
// OBST.grid 를 쓰는 모든 경로(굽기 · 영토 불러오기/내리기 · 도시 · 던전 · 실내)가 그대로 탄환 격자도 갱신하게 한다
(function hookObstGrid() {
  const g = OBST.grid, add = g.add.bind(g), remove = g.remove.bind(g), clear = g.clear.bind(g);
  g.add = o => { add(o); pgAdd(o); };
  g.remove = o => { remove(o); pgRemove(o); };
  g.clear = () => { clear(); pgClear(); };
})();
const PQ = [];
function pgQuerySeg(x0, y0, x1, y1, pad) {
  PQ.length = 0; const st = ++PG_STAMP;
  const ax = clamp(((Math.min(x0, x1) - pad) / PCELL) | 0, 0, PCN - 1), bx = clamp(((Math.max(x0, x1) + pad) / PCELL) | 0, 0, PCN - 1);
  const ay = clamp(((Math.min(y0, y1) - pad) / PCELL) | 0, 0, PCN - 1), by = clamp(((Math.max(y0, y1) + pad) / PCELL) | 0, 0, PCN - 1);
  for (let cy = ay; cy <= by; cy++) for (let cx = ax; cx <= bx; cx++) {
    const c = PGRID.get(cy * PCN + cx); if (!c) continue;
    for (const o of c) if (o._ps !== st) { o._ps = st; PQ.push(o); }
  }
  return PQ;
}

// ---------- 선분 판정 ----------
// 선분 P0→P1 과 원(cx,cy,r)의 첫 진입 t (0~1), 없으면 -1. 시작점이 이미 안이면 0.
function segCircleT(x0, y0, x1, y1, cx, cy, r) {
  const dx = x1 - x0, dy = y1 - y0, fx = x0 - cx, fy = y0 - cy;
  const c = fx * fx + fy * fy - r * r;
  if (c <= 0) return 0;
  const a = dx * dx + dy * dy; if (a < 1e-9) return -1;
  const b = 2 * (fx * dx + fy * dy), disc = b * b - 4 * a * c;
  if (disc < 0) return -1;
  const t = (-b - Math.sqrt(disc)) / (2 * a);
  return t >= 0 && t <= 1 ? t : -1;
}
// 선분과 축 정렬 사각형(중심 cx,cy · 반폭 hw,hh)의 첫 진입 t (Liang–Barsky)
function segRectT(x0, y0, x1, y1, cx, cy, hw, hh) {
  const dx = x1 - x0, dy = y1 - y0;
  let t0 = 0, t1 = 1;
  const p = [-dx, dx, -dy, dy], q = [x0 - (cx - hw), (cx + hw) - x0, y0 - (cy - hh), (cy + hh) - y0];
  for (let i = 0; i < 4; i++) {
    if (p[i] === 0) { if (q[i] < 0) return -1; continue; }
    const r = q[i] / p[i];
    if (p[i] < 0) { if (r > t1) return -1; if (r > t0) t0 = r; }
    else { if (r < t0) return -1; if (r < t1) t1 = r; }
  }
  return t0;
}
// pr: 투사체 반지름(캡슐 판정). 원은 반지름에, 사각형은 반폭에 더한다
function obsSegT(o, x0, y0, x1, y1, cv, pr) {
  pr = pr || 0;
  const col = colOf(o);
  if (col) { // 그림 밑동에 맞춘 모양 (nav.js) — 이동 충돌과 같은 모양으로 막는다
    let best = -1;
    for (const q of col) {
      const L = (x, y) => [(x - q.x) * q.c + (y - q.y) * q.s, (y - q.y) * q.c - (x - q.x) * q.s], a = L(x0, y0), b = L(x1, y1), hw = q.hw + pr, hh = q.hh + pr;
      const t = q.e ? segCircleT(a[0] / hw, a[1] / hh, b[0] / hw, b[1] / hh, 0, 0, 1) : segRectT(a[0], a[1], b[0], b[1], 0, 0, hw, hh);
      if (t >= 0 && (best < 0 || t < best)) best = t;
    }
    return best;
  }
  return o.c ? segCircleT(x0, y0, x1, y1, o.x, o.y, o.r * (cv.rf || 1) + pr) : segRectT(x0, y0, x1, y1, o.x, o.y, o.w / 2 + pr, o.h / 2 + pr);
}
// 단단한 엄폐에 처음 닿는 t. 없으면 2 (=막히지 않음). out.o 에 맞은 장애물
const PHIT = { o: null };
function projHardT(x0, y0, x1, y1, pr) {
  PHIT.o = null;
  let best = 2;
  for (const o of pgQuerySeg(x0, y0, x1, y1, 4 + (pr || 0))) {
    const cv = projCover(o); if (!cv || cv.b < 2) continue;
    const t = obsSegT(o, x0, y0, x1, y1, cv, pr);
    if (t >= 0 && t < best) { best = t; PHIT.o = o; }
  }
  return best;
}
// 선분이 지나는 낮은 엄폐들 (감쇠용). 한 탄이 같은 엄폐를 두 번 감쇠받지 않게 b._sc 에 기록
function projSoftPass(b, x0, y0, x1, y1, tMax) {
  const pen = PROJ_PEN[b.kind] || PROJ_PEN.bullet;
  if (!pen.soft) return;
  for (const o of pgQuerySeg(x0, y0, x1, y1, 4)) {
    const cv = projCover(o); if (!cv || cv.b !== 1) continue;
    if (b._sc && b._sc.has(o)) continue;
    const t = obsSegT(o, x0, y0, x1, y1, cv);
    if (t < 0 || t > tMax) continue;
    (b._sc || (b._sc = new Set())).add(o);
    b.dmg *= Math.max(0.2, 1 - cv.res * pen.soft);
  }
}
// 광선(레일)용: 시작점에서 길이 L 안에서 단단한 엄폐까지의 거리
function projRayLen(x, y, a, L) {
  const ex = x + Math.cos(a) * L, ey = y + Math.sin(a) * L;
  // 긴 광선은 잘게 나눠 격자 질의 범위를 줄인다
  const step = 600;
  for (let s = 0; s < L; s += step) {
    const e = Math.min(L, s + step);
    const ax = x + Math.cos(a) * s, ay = y + Math.sin(a) * s, bx = x + Math.cos(a) * e, by = y + Math.sin(a) * e;
    const t = projHardT(ax, ay, bx, by);
    if (t <= 1) return s + t * (e - s);
  }
  return L;
}
// 점이 단단한 엄폐 안인가 (적 투사체 생성 위치 확인 등)
function projPointBlocked(x, y) { return projHardT(x, y, x + 0.01, y) <= 1; }
// 맞은 자리 효과
function projImpactFx(x, y, o) {
  const k = o && o.kind;
  const col = k === 'tree' ? '#a07a4a' : (k === 'crystal' || k === 'crystalB') ? '#9fe6ff' : (k === 'iwall' || k === 'dwall' || k === 'cbld' || k === 'bldg') ? '#d8d0c0' : '#c8b89a';
  addFx('spark', x, y, 5, col);
}
