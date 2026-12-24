'use strict';
// ============================================================
// 길찾기 · 충돌 — 정적 지형 장애물, 방벽 격자, A* 경로 탐색
// 격자 셀 = NAV(50px). 방벽은 이 격자에 정렬되어 자동 연결된다.
// ============================================================
// 1,000,000 세계 전체를 격자로 들고 있을 수 없으므로 길찾기 격자는 플레이어 주변 64000×64000 "창"만 다룬다.
// 창 원점(NWX, NWY)은 플레이어가 창 가장자리에 가까워지면 옮겨지고 그때 정적 지형을 다시 굽는다.
// 창 오른쪽에 건물 내부 띠(x WORLD~WORLD+2000, 40칸)를 덧붙인다 — 실내는 창과 같은 세로 원점을 쓴다.
// 창 밖 좌표는 navAt 0(빈칸)으로 본다: 창 밖은 추상 시뮬레이션만 돈다.
const NAVWIN = 64000, NAVN = NAVWIN / NAV, NAVIC = 2000 / NAV, NAVC = NAVN + NAVIC; // 1280 + 40 열
let NWX = LOX - 2000, NWY = LOY - 2000;            // 창 원점 (레거시 블록 전체가 들어가게 시작)
const NAVS = new Uint8Array(NAVC * NAVN);          // 정적: 1 = 통과 불가 지형(바다 포함)
const NAVD = new Uint8Array(NAVC * NAVN);          // 결합: 0 빈칸, 1 지형, 2 시설/방벽(파괴 가능), 3 게이트(적만 막힘)
const NAVW = new Uint8Array(NAVC * NAVN);          // 물: 1 = 바다/호수 (플레이어 · 적 · 주민의 이동 제한)
const WALLMAP = new Map();                         // 셀 → 방벽 시설
const OBST = { circles: [], rects: [], grid: new Grid(PHYS, 250) };
const cellX = x => x >= WORLD ? NAVN + clamp(((x - WORLD) / NAV) | 0, 0, NAVIC - 1) : clamp(((x - NWX) / NAV) | 0, 0, NAVN - 1);
const cellY = y => clamp(((y - NWY) / NAV) | 0, 0, NAVN - 1);
const cellCX = c => c >= NAVN ? WORLD + (c - NAVN) * NAV + NAV / 2 : NWX + c * NAV + NAV / 2;
const cellCY = c => NWY + c * NAV + NAV / 2;
const inNavWin = (x, y) => (x >= WORLD ? x < PHYS : (x >= NWX && x < NWX + NAVWIN)) && y >= NWY && y < NWY + NAVWIN;
const navIdx = (x, y) => cellY(y) * NAVC + cellX(x);

function addCircleObs(x, y, r, kind) { const o = { x, y, r, kind, c: true }; OBST.circles.push(o); return o; }
function addRectObs(x, y, w, h, kind) { const o = { x, y, w, h, kind, c: false }; OBST.rects.push(o); return o; }
// ---------- 충돌 모양 ----------
// o.r 은 배치 간격용 반지름이고, 실제로 막는 모양은 그림의 밑동에 맞춘다 (전에는 원 그대로 막아서 그림 아래 빈 땅이 '투명벽'이 되었다).
// 값은 [종류, dx, dy, 반폭, 반높이(, 각도)] — 'e' 타원 · 'b' 사각형. OBC 는 o.r 배율, LMC(랜드마크)는 px.
const OBC = {
  spire: [['e', 0, 0.2, 0.85, 0.27]], crystalB: [['e', 0, 0.2, 0.78, 0.25]], crystal: [['e', 0, 0.2, 0.85, 0.27]],
  pillar: [['b', 0, 0.1, 0.86, 0.2]], reed: [], // 갈대는 헤치고 지나간다
};
const LMC = {
  colossus: [['e', 0, 30, 74, 44]], spires: [['e', 0, -12, 46, 16]], deadtree: [['e', 0, 0, 62, 60]], monolith: [['e', 2, 12, 42, 18]],
  tower: [['b', -20, 34, 48, 10]], skull: [['e', 0, -14, 84, 60], ['e', 0, 58, 92, 20]], forge: [['e', 0, 0, 86, 86]], wreck: [['e', -2, 0, 122, 32]],
  geode: [['e', 0, 18, 92, 60]], observatory: [['b', 0, 40, 88, 30]], stacks: [['b', 0, 76, 78, 26]], dam: [['b', 0, 12, 136, 28]],
  gate: [['b', 0, 70, 98, 10]], arch: [['b', -86, 38, 25, 13], ['b', 86, 38, 26, 13]],
};
function colOf(o) {
  if (o.col !== undefined) return o.col;
  const w = o.cw, T = o.lm ? LMC[o.lm] : OBC[o.kind], k = o.lm ? 1 : o.r;
  const mkS = (t, dx, dy, hw, hh, a) => ({ e: t === 'e', x: o.x + dx, y: o.y + dy, hw, hh, c: Math.cos(a || 0), s: Math.sin(a || 0), R: t === 'e' ? Math.max(hw, hh) : Math.hypot(hw, hh) });
  return (o.col = !o.c ? null : w ? [mkS('b', 0, 0, w.w / 2, w.h / 2, w.a)] : T ? T.map(q => mkS(q[0], q[1] * k, q[2] * k, q[3] * k, q[4] * k)) : null);
}
// 모양 하나에서 o 를 반지름 r 만큼 밀어낸다
function colPush(q, o, r) {
  const dx = o.x - q.x, dy = o.y - q.y; if (dx * dx + dy * dy > (q.R + r) * (q.R + r)) return false;
  let u = dx * q.c + dy * q.s, v = dy * q.c - dx * q.s;
  if (q.e) {
    const a = q.hw + r, b = q.hh + r, l = Math.hypot(u / a, v / b); if (l >= 1) return false;
    if (l < 1e-4) { u = 0; v = b; } else { // 가장자리의 법선 방향으로 밀어 낸다 (납작한 타원에서도 미끄러지듯)
      const nx = u / (a * a), ny = v / (b * b), n = Math.hypot(nx, ny), ex = nx / n, ey = ny / n, A = ex * ex / (a * a) + ey * ey / (b * b), B = u * ex / (a * a) + v * ey / (b * b), t = (-B + Math.sqrt(Math.max(0, B * B - A * (l * l - 1)))) / A; u += ex * t; v += ey * t; }
  } else {
    const nx = clamp(u, -q.hw, q.hw), ny = clamp(v, -q.hh, q.hh), ex = u - nx, ey = v - ny, dd = ex * ex + ey * ey; if (dd >= r * r) return false;
    if (dd > 0.01) { const l = Math.sqrt(dd); u = nx + ex / l * r; v = ny + ey / l * r; }
    else { const ox = q.hw + r - Math.abs(u), oy = q.hh + r - Math.abs(v); if (ox < oy) u += Math.sign(u || 1) * ox; else v += Math.sign(v || 1) * oy; }
  }
  o.x = q.x + u * q.c - v * q.s; o.y = q.y + u * q.s + v * q.c; return true;
}
function stampObs(o) {
  if (o.off) return;
  const col = colOf(o);
  if (col) {
    for (const q of col) {
      if (q.x + q.R < NWX || q.x - q.R > NWX + NAVWIN && q.x < WORLD || q.y + q.R < NWY || q.y - q.R > NWY + NAVWIN) continue;
      const m = q.e ? 4 : 12; // 얇은 모양도 칸 중심을 놓치지 않게
      for (let cy = cellY(q.y - q.R - m); cy <= cellY(q.y + q.R + m); cy++) for (let cx = cellX(q.x - q.R - m); cx <= cellX(q.x + q.R + m); cx++) {
        const dx = cellCX(cx) - q.x, dy = cellCY(cy) - q.y, u = dx * q.c + dy * q.s, v = dy * q.c - dx * q.s;
        if (q.e ? (u / (q.hw + m)) ** 2 + (v / (q.hh + m)) ** 2 < 1 : Math.abs(u) < q.hw + m && Math.abs(v) < q.hh + m) NAVS[cy * NAVC + cx] = 1;
      }
    }
    return;
  }
  if (o.c) {
    const r = o.r - 6; if (o.x + r < NWX || o.x - r > NWX + NAVWIN && o.x < WORLD || o.y + r < NWY || o.y - r > NWY + NAVWIN) return;
    for (let cy = cellY(o.y - r); cy <= cellY(o.y + r); cy++) for (let cx = cellX(o.x - r); cx <= cellX(o.x + r); cx++)
      if (d2(cellCX(cx), cellCY(cy), o.x, o.y) < r * r) NAVS[cy * NAVC + cx] = 1;
  } else {
    if (o.x + o.w / 2 < NWX || (o.x - o.w / 2 > NWX + NAVWIN && o.x < WORLD) || o.y + o.h / 2 < NWY || o.y - o.h / 2 > NWY + NAVWIN) return;
    for (let cy = cellY(o.y - o.h / 2 + 8); cy <= cellY(o.y + o.h / 2 - 8); cy++) for (let cx = cellX(o.x - o.w / 2 + 8); cx <= cellX(o.x + o.w / 2 - 8); cx++) NAVS[cy * NAVC + cx] = 1;
  }
}
// 물 굽기: 영토 단위로 확실한 육지/바다를 먼저 가르고, 해안 영토만 칸마다 아틀라스를 본다
function stampWater(cx0, cy0, cx1, cy1) {
  if (G.dg || typeof ATLAS === 'undefined') return;
  const x0 = NWX + cx0 * NAV, y0 = NWY + cy0 * NAV, x1 = NWX + (cx1 + 1) * NAV, y1 = NWY + (cy1 + 1) * NAV;
  for (let sy = Math.floor(y0 / SECT) * SECT; sy < y1; sy += SECT) for (let sx = Math.floor(x0 / SECT) * SECT; sx < x1; sx += SECT) {
    if (sx < 0 || sy < 0 || sx >= WORLD || sy >= WORLD) continue;
    let mn = 9, mx = -9; for (const [ox, oy] of [[0, 0], [SECT, 0], [0, SECT], [SECT, SECT], [SECT / 2, SECT / 2]]) { const e = ATLAS.rawE(sx + ox, sy + oy); if (e < mn) mn = e; if (e > mx) mx = e; }
    if (mn > 0.17) continue; // 확실한 육지
    const ax = Math.max(cx0, cellX(sx)), bx = Math.min(cx1, cellX(sx + SECT - 1)), ay = Math.max(cy0, cellY(sy)), by = Math.min(cy1, cellY(sy + SECT - 1));
    const allW = mx < -0.17;
    for (let cy = ay; cy <= by; cy++) for (let cx = ax; cx <= bx; cx++) {
      if (allW || ATLAS.water(cellCX(cx), cellCY(cy))) { const i = cy * NAVC + cx; NAVS[i] = 1; NAVW[i] = 1; }
    }
  }
}
function bakeStatic() {
  NAVS.fill(0); NAVW.fill(0); OBST.grid.clear();
  for (const o of OBST.circles) { if (o.off) continue; OBST.grid.add(o); stampObs(o); }
  for (const o of OBST.rects) { OBST.grid.add(o); stampObs(o); }
  stampWater(0, 0, NAVN - 1, NAVN - 1);
  for (let cy = 0; cy < NAVN; cy++) NAVS[cy * NAVC + NAVN] = 1; // 실내 띠의 첫 열은 막아 창과 이어지지 않게
  G.navDirty = true;
}
// 일부 영역만 다시 굽기 (영토 지형을 불러오거나 내릴 때). 장애물은 OBST.grid 에 이미 들어 있어야 한다
function bakeRect(x0, y0, x1, y1) {
  if (x1 < NWX || x0 > NWX + NAVWIN || y1 < NWY || y0 > NWY + NAVWIN) return;
  const cx0 = cellX(Math.max(x0, NWX)), cx1 = cellX(Math.min(x1, NWX + NAVWIN - 1)), cy0 = cellY(y0), cy1 = cellY(y1);
  for (let cy = cy0; cy <= cy1; cy++) for (let cx = cx0; cx <= cx1; cx++) { NAVS[cy * NAVC + cx] = 0; NAVW[cy * NAVC + cx] = 0; }
  const q = OBST.grid.query((x0 + x1) / 2, (y0 + y1) / 2, Math.max(x1 - x0, y1 - y0) / 2 + 600, G.tmpBk || (G.tmpBk = []));
  for (const o of q) stampObs(o);
  stampWater(cx0, cy0, cx1, cy1);
  G.navDirty = true;
}
// 창 옮기기: 레거시 블록 안이면 블록 전체가 들어가는 고정 창, 밖이면 플레이어 중심(영토 단위 정렬)
function navWinFor(x, y) {
  if (x >= LOX - 4000 && x < LOX + LEGW + 4000 && y >= LOY - 4000 && y < LOY + LEGW + 4000) return [LOX - 2000, LOY - 2000];
  return [clamp(Math.round((x - NAVWIN / 2) / SECT) * SECT, -SECT * 4, WORLD - NAVWIN + SECT * 4), clamp(Math.round((y - NAVWIN / 2) / SECT) * SECT, -SECT * 4, WORLD - NAVWIN + SECT * 4)];
}
function navSetWindow(ox, oy) {
  if (ox === NWX && oy === NWY) return false;
  NWX = ox; NWY = oy;
  bakeStatic(); rebuildNav();
  if (typeof fogWinRedraw === 'function') fogWinRedraw();
  return true;
}
function navCheckWindow() {
  if (G.dg || G.ib || G.up || !S) return;
  const P = S.player, m = 14000;
  const inLeg = P.x >= LOX - 4000 && P.x < LOX + LEGW + 4000 && P.y >= LOY - 4000 && P.y < LOY + LEGW + 4000;
  const legWin = NWX === LOX - 2000 && NWY === LOY - 2000;
  if (inLeg ? !legWin : (P.x < NWX + m || P.x > NWX + NAVWIN - m || P.y < NWY + m || P.y > NWY + NAVWIN - m || legWin)) {
    const [ox, oy] = navWinFor(P.x, P.y); navSetWindow(ox, oy);
  }
}
// 시설·방벽·요새 반영
function rebuildNav() {
  NAVD.set(NAVS); WALLMAP.clear();
  if (G.dg) { G.navDirty = false; return; } // 던전: 지상 시설·요새는 반영하지 않는다
  for (const s of S.structs) {
    if (s.wreck || !inNavWin(s.x, s.y)) continue;
    const d = STRUCTS[s.type];
    if (d.grid) { const i = navIdx(s.x, s.y); NAVD[i] = d.gate ? 3 : 2; WALLMAP.set(i, s); continue; }
    if (s.home === 'f') continue;
    const r = d.r;
    for (let cy = cellY(s.y - r); cy <= cellY(s.y + r); cy++) for (let cx = cellX(s.x - r); cx <= cellX(s.x + r); cx++)
      if (d2(cellCX(cx), cellCY(cy), s.x, s.y) < (r + 10) ** 2 && !NAVD[cy * NAVC + cx]) NAVD[cy * NAVC + cx] = 2;
  }
  const f = S.fortress;
  if (inNavWin(f.x, f.y) && !f.carrier) for (let cy = cellY(f.y - FORT_HH); cy <= cellY(f.y + FORT_HH); cy++) for (let cx = cellX(f.x - FORT_HW); cx <= cellX(f.x + FORT_HW); cx++) if (!NAVD[cy * NAVC + cx]) NAVD[cy * NAVC + cx] = 2;
  for (const sec of S.sectors) { const o = sec.outpost; if (o && o.state === 'active' && inNavWin(o.x, o.y)) for (let cy = cellY(o.y - 60); cy <= cellY(o.y + 60); cy++) for (let cx = cellX(o.x - 60); cx <= cellX(o.x + 60); cx++) if (!NAVD[cy * NAVC + cx]) NAVD[cy * NAVC + cx] = 2; }
  G.navDirty = false;
}
const navAt = (x, y) => inNavWin(x, y) ? NAVD[navIdx(x, y)] : 0;
const wallAt = (x, y) => inNavWin(x, y) ? WALLMAP.get(navIdx(x, y)) : undefined;
// 물인가 (창 안은 구운 격자, 밖은 아틀라스). 던전·실내에는 물이 없다
const waterAt = (x, y) => { if (G.dg || x >= WORLD) return false; return inNavWin(x, y) ? NAVW[navIdx(x, y)] === 1 : ATLAS.water(x, y); };

// 걸을 때의 물 판정: 50px 칸은 계단 모양이라 그려진 물가와 35px 까지 어긋난다 → 물가 칸에서는 그려진 해안선(ATLAS)을 그대로 본다
function wetAt(x, y) {
  if (G.dg || x >= WORLD) return false; if (!inNavWin(x, y)) return ATLAS.water(x, y);
  const cx = cellX(x), cy = cellY(y), i = cy * NAVC + cx, w = NAVW[i];
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const X = cx + dx, Y = cy + dy; if (X < 0 || Y < 0 || X >= NAVN || Y >= NAVN) continue; if (NAVW[Y * NAVC + X] !== w) return ATLAS.water(x, y); }
  return w === 1;
}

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
const AS = { g: new Float32Array(NAVC * NAVN), from: new Int32Array(NAVC * NAVN), stamp: new Uint32Array(NAVC * NAVN), closed: new Uint32Array(NAVC * NAVN), gen: 1, heap: [], budget: 0 };
// breakCost: 파괴 가능 셀(방벽 등)을 지나는 비용 (Infinity = 통과 안 함)
// gateOk: 게이트(3)를 빈칸처럼 지난다 (주민·동료)
function findPath(sx, sy, tx, ty, goalR, breakCost, maxNodes, gateOk) {
  if (!inNavWin(sx, sy) || !inNavWin(tx, ty)) return null; // 창 밖: 길찾기 없음 (호출자는 직선 이동으로 대체)
  const gen = ++AS.gen, N = NAVC;
  const s = cellY(sy) * N + cellX(sx), tcx = cellX(tx), tcy = cellY(ty), gr = Math.max(1, Math.ceil(goalR / NAV));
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
      const nx = cx + dx, ny = cy + dy; if (nx < 0 || ny < 0 || nx >= N || ny >= NAVN) continue;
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
    const ax = cellCX(cells[a] % N), ay = cellCY((cells[a] / N) | 0);
    while (b > a + 1) { const bx = cellCX(cells[b] % N), by = cellCY((cells[b] / N) | 0); if (!lineBlocked(ax, ay, bx, by, 0, false, gateOk)) break; b--; }
    pts.push([cellCX(cells[b] % N), cellCY((cells[b] / N) | 0)]); a = b;
  }
  return pts;
}

// ---------- 충돌 ----------
function pushOutStatic(o, r) {
  const c = OBST.grid.query(o.x, o.y, r + 300, G.tmpO || (G.tmpO = []));
  let hit = false;
  for (const ob of c) {
    if (ob.off) continue;
    const col = colOf(ob); if (col) { for (const q of col) if (colPush(q, o, r)) hit = true; continue; }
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
  if (!inNavWin(o.x, o.y)) return null;
  const x0 = cellX(o.x - r - NAV), x1 = cellX(o.x + r + NAV), y0 = cellY(o.y - r - NAV), y1 = cellY(o.y + r + NAV);
  for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) {
    const w = WALLMAP.get(cy * NAVC + cx); if (!w || w.wreck) continue;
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
