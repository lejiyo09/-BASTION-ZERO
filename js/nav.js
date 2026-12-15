'use strict';
// ============================================================
// 길찾기 · 충돌 — 정적 지형 장애물, 방벽 격자, A* 경로 탐색
// 격자 셀 = NAV(50px). 방벽은 이 격자에 정렬되어 자동 연결된다.
// ============================================================
const NAVN = PHYS / NAV;                     // 640 (실내 공간 포함)
const NAVS = new Uint8Array(NAVN * NAVN);    // 정적: 1 = 통과 불가 지형
const NAVD = new Uint8Array(NAVN * NAVN);    // 결합: 0 빈칸, 1 지형, 2 시설/방벽(파괴 가능), 3 게이트(적만 막힘)
const WALLMAP = new Map();                   // 셀 → 방벽 시설
const OBST = { circles: [], rects: [], grid: new Grid(PHYS, 250) };
const cellX = x => clamp((x / NAV) | 0, 0, NAVN - 1);
const cellC = c => c * NAV + NAV / 2;

function addCircleObs(x, y, r, kind) { const o = { x, y, r, kind, c: true }; OBST.circles.push(o); return o; }
function addRectObs(x, y, w, h, kind) { const o = { x, y, w, h, kind, c: false }; OBST.rects.push(o); return o; }
function bakeStatic() {
  NAVS.fill(0); OBST.grid.clear();
  for (const o of OBST.circles) {
    if (o.off) continue;
    OBST.grid.add(o);
    const r = o.r - 6;
    for (let cy = cellX(o.y - r); cy <= cellX(o.y + r); cy++) for (let cx = cellX(o.x - r); cx <= cellX(o.x + r); cx++)
      if (d2(cellC(cx), cellC(cy), o.x, o.y) < r * r) NAVS[cy * NAVN + cx] = 1;
  }
  for (const o of OBST.rects) {
    OBST.grid.add(o);
    for (let cy = cellX(o.y - o.h / 2 + 8); cy <= cellX(o.y + o.h / 2 - 8); cy++) for (let cx = cellX(o.x - o.w / 2 + 8); cx <= cellX(o.x + o.w / 2 - 8); cx++) NAVS[cy * NAVN + cx] = 1;
  }
  G.navDirty = true;
}
// 시설·방벽·요새 반영
function rebuildNav() {
  NAVD.set(NAVS); WALLMAP.clear();
  if (G.dg) { G.navDirty = false; return; } // 던전: 지상 시설·요새는 반영하지 않는다
  for (const s of S.structs) {
    if (s.wreck) continue;
    const d = STRUCTS[s.type];
    if (d.grid) { const i = cellX(s.y) * NAVN + cellX(s.x); NAVD[i] = d.gate ? 3 : 2; WALLMAP.set(i, s); continue; }
    if (s.home === 'f') continue;
    const r = d.r;
    for (let cy = cellX(s.y - r); cy <= cellX(s.y + r); cy++) for (let cx = cellX(s.x - r); cx <= cellX(s.x + r); cx++)
      if (d2(cellC(cx), cellC(cy), s.x, s.y) < (r + 10) ** 2 && !NAVD[cy * NAVN + cx]) NAVD[cy * NAVN + cx] = 2;
  }
  const f = S.fortress;
  for (let cy = cellX(f.y - FORT_HH); cy <= cellX(f.y + FORT_HH); cy++) for (let cx = cellX(f.x - FORT_HW); cx <= cellX(f.x + FORT_HW); cx++) if (!NAVD[cy * NAVN + cx]) NAVD[cy * NAVN + cx] = 2;
  for (const sec of S.sectors) { const o = sec.outpost; if (o && o.state === 'active') for (let cy = cellX(o.y - 60); cy <= cellX(o.y + 60); cy++) for (let cx = cellX(o.x - 60); cx <= cellX(o.x + 60); cx++) if (!NAVD[cy * NAVN + cx]) NAVD[cy * NAVN + cx] = 2; }
  G.navDirty = false;
}
const navAt = (x, y) => NAVD[cellX(y) * NAVN + cellX(x)];
const wallAt = (x, y) => WALLMAP.get(cellX(y) * NAVN + cellX(x));

// 직선 경로가 막혔는지 (목표 주변 ignore 반경 무시)
function lineBlocked(x0, y0, x1, y1, ignoreR, wallsOk, gateOk) {
  const L = Math.hypot(x1 - x0, y1 - y0), n = Math.ceil(L / 25);
  for (let i = 1; i < n; i++) {
    const x = x0 + (x1 - x0) * i / n, y = y0 + (y1 - y0) * i / n;
    if (ignoreR && d2(x, y, x1, y1) < ignoreR * ignoreR) return false;
    const v = navAt(x, y);
    if (v === 1 || (v && !wallsOk && !(gateOk && v === 3))) return true;
  }
  return false;
}

// ---------- A* ----------
const AS = { g: new Float32Array(NAVN * NAVN), from: new Int32Array(NAVN * NAVN), stamp: new Uint32Array(NAVN * NAVN), closed: new Uint32Array(NAVN * NAVN), gen: 1, heap: [], budget: 0 };
// breakCost: 파괴 가능 셀(방벽 등)을 지나는 비용 (Infinity = 통과 안 함)
// gateOk: 게이트(3)를 빈칸처럼 지난다 (주민·동료)
function findPath(sx, sy, tx, ty, goalR, breakCost, maxNodes, gateOk) {
  const gen = ++AS.gen, N = NAVN;
  const s = cellX(sy) * N + cellX(sx), tcx = cellX(tx), tcy = cellX(ty), gr = Math.max(1, Math.ceil(goalR / NAV));
  const heap = AS.heap; heap.length = 0;
  AS.g[s] = 0; AS.stamp[s] = gen; AS.from[s] = -1;
  const h = (i) => { const dx = Math.abs(i % N - tcx), dy = Math.abs(((i / N) | 0) - tcy); return (dx + dy + (1.414 - 2) * Math.min(dx, dy)); };
  const push = (i, f) => { heap.push([f, i]); let k = heap.length - 1; while (k > 0) { const p = (k - 1) >> 1; if (heap[p][0] <= heap[k][0]) break; [heap[p], heap[k]] = [heap[k], heap[p]]; k = p; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let k = 0; for (;;) { const l = 2 * k + 1, r = l + 1; let m = k; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === k) break; [heap[m], heap[k]] = [heap[k], heap[m]]; k = m; } } return top; };
  push(s, h(s));
  let n = 0, goal = -1;
  while (heap.length && n++ < maxNodes) {
    const [, cur] = pop();
    if (AS.closed[cur] === gen) continue;
    AS.closed[cur] = gen;
    const cx = cur % N, cy = (cur / N) | 0;
    if (Math.abs(cx - tcx) <= gr && Math.abs(cy - tcy) <= gr) { goal = cur; break; }
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      const nx = cx + dx, ny = cy + dy; if (nx < 0 || ny < 0 || nx >= N || ny >= N) continue;
      const ni = ny * N + nx, v0 = NAVD[ni], v = gateOk && v0 === 3 ? 0 : v0;
      if (v === 1) continue;
      if (dx && dy) { const a1 = NAVD[cy * N + nx], a2 = NAVD[ny * N + cx]; if ((a1 && !(gateOk && a1 === 3)) || (a2 && !(gateOk && a2 === 3))) continue; } // 모서리 끼어들기 금지
      let c = dx && dy ? 1.414 : 1;
      if (v >= 2) { if (!isFinite(breakCost)) continue; c += breakCost; }
      const ng = AS.g[cur] + c;
      if (AS.stamp[ni] !== gen || ng < AS.g[ni]) { AS.stamp[ni] = gen; AS.g[ni] = ng; AS.from[ni] = cur; push(ni, ng + h(ni)); }
    }
  }
  if (goal < 0) return null;
  const cells = []; for (let i = goal; i >= 0; i = AS.from[i]) cells.push(i);
  cells.reverse();
  // 경로 단순화(가시선 당기기)
  const pts = [];
  let a = 0;
  while (a < cells.length - 1) {
    let b = Math.min(cells.length - 1, a + 14);
    const ax = cellC(cells[a] % N), ay = cellC((cells[a] / N) | 0);
    while (b > a + 1) { const bx = cellC(cells[b] % N), by = cellC((cells[b] / N) | 0); if (!lineBlocked(ax, ay, bx, by, 0, false, gateOk)) break; b--; }
    pts.push([cellC(cells[b] % N), cellC((cells[b] / N) | 0)]); a = b;
  }
  return pts;
}

// ---------- 충돌 ----------
function pushOutStatic(o, r) {
  const c = OBST.grid.query(o.x, o.y, r + 300, G.tmpO || (G.tmpO = []));
  let hit = false;
  for (const ob of c) {
    if (ob.off) continue;
    if (ob.c) {
      const rr = ob.r + r, dx = o.x - ob.x, dy = o.y - ob.y, dd = dx * dx + dy * dy;
      if (dd < rr * rr) { const l = Math.sqrt(dd) || 1; o.x = ob.x + dx / l * rr; o.y = ob.y + dy / l * rr; hit = true; }
    } else {
      const hw = ob.w / 2, hh = ob.h / 2, nx = clamp(o.x, ob.x - hw, ob.x + hw), ny = clamp(o.y, ob.y - hh, ob.y + hh);
      const dx = o.x - nx, dy = o.y - ny, dd = dx * dx + dy * dy;
      if (dd < r * r) {
        if (dd > 0.01) { const l = Math.sqrt(dd); o.x = nx + dx / l * r; o.y = ny + dy / l * r; }
        else { const ox = hw + r - Math.abs(o.x - ob.x), oy = hh + r - Math.abs(o.y - ob.y); if (ox < oy) o.x += Math.sign(o.x - ob.x || 1) * ox; else o.y += Math.sign(o.y - ob.y || 1) * oy; }
        hit = true;
      }
    }
  }
  return hit;
}
// 방벽(격자 사각형) 충돌. passGate: 게이트 통과 가능 여부(플레이어·주민)
function pushOutWalls(o, r, passGate) {
  let touched = null;
  const x0 = cellX(o.x - r - NAV), x1 = cellX(o.x + r + NAV), y0 = cellX(o.y - r - NAV), y1 = cellX(o.y + r + NAV);
  for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) {
    const w = WALLMAP.get(cy * NAVN + cx); if (!w || w.wreck) continue;
    if (passGate && STRUCTS[w.type].gate) continue;
    const hw = NAV / 2, nx = clamp(o.x, w.x - hw, w.x + hw), ny = clamp(o.y, w.y - hw, w.y + hw);
    const dx = o.x - nx, dy = o.y - ny, dd = dx * dx + dy * dy;
    if (dd < r * r) {
      if (dd > 0.01) { const l = Math.sqrt(dd); o.x = nx + dx / l * r; o.y = ny + dy / l * r; }
      else { const ox = hw + r - Math.abs(o.x - w.x), oy = hw + r - Math.abs(o.y - w.y); if (ox < oy) o.x += Math.sign(o.x - w.x || 1) * ox; else o.y += Math.sign(o.y - w.y || 1) * oy; }
      touched = w;
    }
  }
  return touched;
}
