'use strict';
// ============================================================
// 탐험 연결망 — 변경(바깥 고리) 지역을 잇는 길.
//  · 순환 도로 + 4방향 간선 도로: 위를 걸으면 이동 속도 +25%, 요새는 +30%
//  · 협곡 다리: 간선 도로가 깊은 협곡을 건너는 유일한 통로 (병목 지점)
//  · 북부 · 남부 궤도선: 역을 발견하면 같은 선의 다른 역으로 궤도차 이동
//  · 지하 동굴 3쌍 추가: 세계 반대편 모서리끼리 연결 (기존 터널과 같은 방식)
// 모든 위치는 시드와 고정 좌표로만 정해진다. 중앙 25개 영토의 지형은 건드리지 않는다.
// ============================================================
const ROAD_W = 110, RAIL_W = 60;
TUNNEL_NAME.c = '심층 용암 동굴'; TUNNEL_NAME.d = '고대 하수 수로'; TUNNEL_NAME.e = '결정 동굴 회랑';
TUNNEL_NAME.f = '심연 균열 통로'; TUNNEL_NAME.g = '폐쇄된 지하철 본선';
// 이전 15×15 세계의 영토 번호 (행 * 15 + 열) → S15: 북서 ↔ 남동, 북동 ↔ 남서, 북쪽 끝 ↔ 남쪽 끝
// f, g: 30×30 개척지의 바깥 모서리끼리 잇는 긴 통로
const OUTER_TUNNELS = [['c', S15(1 * 15 + 1), S15(13 * 15 + 13)], ['d', S15(1 * 15 + 13), S15(13 * 15 + 1)], ['e', S15(0 * 15 + 4), S15(14 * 15 + 10)],
                       ['f', LI(2, 2), LI(27, 27)], ['g', LI(27, 2), LI(2, 27)]];
// 레거시 블록 안의 지역 궤도선 (좌표는 레거시 원점 LOX/LOY 기준으로 옮겨진 전역 좌표)
const RAIL_LINES = { n: { name: '북부 궤도선', y: LOY + O15X + 3000, st: [LOX + O15X + 2600, LOX + O15X + 15000, LOX + O15X + 27400], nm: ['서쪽 종착역', '북부 중앙역', '동쪽 종착역'] },
                     s: { name: '남부 궤도선', y: LOY + O15X + 27000, st: [LOX + O15X + 2600, LOX + O15X + 15000, LOX + O15X + 27400], nm: ['서쪽 종착역', '남부 중앙역', '동쪽 종착역'] },
                     fn: { name: '극북 화물선', y: LOY + 3000, st: [LOX + 5000, LOX + 30000, LOX + 55000], nm: ['북서 화물역', '극북 중계역', '북동 화물역'] },
                     fs: { name: '극남 화물선', y: LOY + 57000, st: [LOX + 5000, LOX + 30000, LOX + 55000], nm: ['남서 화물역', '극남 중계역', '남동 화물역'] } };

// 굽은 선: 직선 구간을 잘게 나누고 시드 기반으로 옆으로 흔든다 (양 끝은 고정)
function wobbleLine(pts, step, amp, seed) {
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[i + 1], L = Math.hypot(bx - ax, by - ay), n = Math.max(1, Math.round(L / step));
    const nx = -(by - ay) / L, ny = (bx - ax) / L;
    for (let k = 0; k < n; k++) {
      const t = k / n, w = Math.sin(t * Math.PI) * (Math.sin(t * 7.1 + seed) * 0.6 + Math.sin(t * 17.3 + seed * 2.3) * 0.4) * amp;
      out.push({ x: ax + (bx - ax) * t + nx * w, y: ay + (by - ay) * t + ny * w });
    }
  }
  const l = pts[pts.length - 1]; out.push({ x: l[0], y: l[1] });
  return out;
}
// genPOI 끝에서 호출: 궤도역 · 추가 터널 지점 (전용 난수열)
function genLinkPOI(poi) {
  const rng = mulberry32((S.seed ^ 0x6a09e667) >>> 0);
  for (const [id, a, b] of OUTER_TUNNELS) for (const i of [a, b]) {
    const o = sectorOrigin(i), bp = S.bldPos ? Object.values(S.bldPos) : [];
    let x, y;
    for (let t = 0; t < 30; t++) { x = o.x + 500 + rng() * 1000; y = o.y + 1250 + rng() * 300; if (!bp.some(q => Math.abs(q.x - x) < 380 && Math.abs(q.y - y) < 360) && !poi.some(p => d2(p.x, p.y, x, y) < (p.r + 250) ** 2)) break; }
    // 처음 정해진 위치를 저장해 고정 (건물 위치가 저장된 뒤 다시 계산하면 터널이 옮겨지던 문제)
    S.linkPos = S.linkPos || {}; const lk = id + ':' + i;
    if (S.linkPos[lk]) { x = S.linkPos[lk][0]; y = S.linkPos[lk][1]; } else S.linkPos[lk] = [Math.round(x), Math.round(y)];
    poi.push({ k: 'tunnel', id, sec: i, x, y, r: 90 });
  }
  for (const L in RAIL_LINES) RAIL_LINES[L].st.forEach((x, j) => poi.push({ k: 'rail', id: L + j, line: L, idx: j, sec: sectorAt(x, RAIL_LINES[L].y), x, y: RAIL_LINES[L].y - 120, r: 150 }));
  // 도로 · 궤도 기하 (지형 생성 전에 필요)
  const s = S.seed % 1000;
  // 이전 15×15 세계의 도로는 그 좌표 그대로 (+14000). 간선 끝도 이전 세계 가장자리에 고정 → 협곡 다리 위치 유지
  const A = O15X + 9000, B = O15X + 21000, M = O15X + 15000, E0 = O15X + 260, E1 = O15X + W15 * SECT - 260;
  const FA = 4000, FB = LEGW - 4000; // 개척지 외곽 순환 도로 (레거시 블록 지역 좌표 — 아래에서 전역으로 옮긴다)
  G.roads = [
    wobbleLine([[A, A], [B, A], [B, B], [A, B], [A, A]], 500, 220, s * 0.01),
    wobbleLine([[M, A], [M, E0]], 500, 260, s * 0.02 + 1), wobbleLine([[B, M], [E1, M]], 500, 260, s * 0.02 + 2),
    wobbleLine([[M, B], [M, E1]], 500, 260, s * 0.02 + 3), wobbleLine([[A, M], [E0, M]], 500, 260, s * 0.02 + 4),
    // 개척지: 간선 연장 4개 + 외곽 순환 도로
    wobbleLine([[M, E0], [M, FA]], 500, 260, s * 0.02 + 5), wobbleLine([[E1, M], [FB, M]], 500, 260, s * 0.02 + 6),
    wobbleLine([[M, E1], [M, FB]], 500, 260, s * 0.02 + 7), wobbleLine([[E0, M], [FA, M]], 500, 260, s * 0.02 + 8),
    wobbleLine([[FA, FA], [FB, FA], [FB, FB], [FA, FB], [FA, FA]], 700, 320, s * 0.01 + 9),
  ];
  for (const r of G.roads) for (const q of r) { q.x += LOX; q.y += LOY; }
  G.rails = Object.keys(RAIL_LINES).map(L => ({ line: L, pts: wobbleLine([[RAIL_LINES[L].st[0] - 300, RAIL_LINES[L].y], [RAIL_LINES[L].st[2] + 300, RAIL_LINES[L].y]], 700, 120, s * 0.03 + ({ n: 5, s: 6, fn: 7, fs: 8 }[L])) }));
  // 협곡 다리: 각 간선 도로의 중간 지점
  G.bridges = [];
  for (let k = 1; k <= 4; k++) { const p = G.roads[k], i = Math.floor(p.length / 2), a = p[i], b = p[i + 1]; G.bridges.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, a: Math.atan2(b.y - a.y, b.x - a.x) }); }
  // 빠른 판정용 격자
  G.roadGrid = new Grid(WORLD, 500);
  for (const p of G.roads) for (let i = 0; i < p.length - 1; i++) G.roadGrid.add({ x: (p[i].x + p[i + 1].x) / 2, y: (p[i].y + p[i + 1].y) / 2, a: p[i], b: p[i + 1] });
}
function segD2(px, py, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y, l = dx * dx + dy * dy || 1, t = clamp(((px - a.x) * dx + (py - a.y) * dy) / l, 0, 1);
  return d2(px, py, a.x + dx * t, a.y + dy * t);
}
function onRoad(x, y) {
  if (!G.roadGrid || x > WORLD) return false;
  for (const s of G.roadGrid.query(x, y, 340, G.tmpRd || (G.tmpRd = []))) if (segD2(x, y, s.a, s.b) < (ROAD_W / 2) ** 2) return true;
  return false;
}
// genTerrain 에서 건물·바깥 지형 전에 호출: 도로 · 궤도 통로를 비우고 협곡을 판다
function genLinksTerrain(ctx) {
  const corridor = (pts, r) => { for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 110); for (let k = 0; k < n; k++) ctx.avoid(a.x + (b.x - a.x) * k / n, a.y + (b.y - a.y) * k / n, r); } };
  for (const p of G.roads) corridor(p, ROAD_W / 2 + 50);
  for (const r of G.rails) corridor(r.pts, RAIL_W / 2 + 40);
  for (const p of G.poi) if (p.k === 'rail') ctx.avoid(p.x, p.y + 60, 230);
  // 협곡: 다리와 수직으로 길게, 다리 폭만큼 비운다. 기존 저장의 건물 · 주요 지점은 피한다
  const bp = S.bldPos ? Object.values(S.bldPos) : [];
  for (const br of G.bridges) {
    const nx = -Math.sin(br.a), ny = Math.cos(br.a);
    for (let t = -1000; t <= 1000; t += 90) {
      if (Math.abs(t) < 170) continue;
      const x = br.x + nx * t + Math.cos(br.a) * Math.sin(t * 0.004) * 60, y = br.y + ny * t + Math.sin(br.a) * Math.sin(t * 0.004) * 60, r = 66 + hash2(t, br.x - O15XX) * 26;
      if (ctx.blocked(x, y, r)) continue;
      if (bp.some(b => Math.abs(b.x - x) < 360 && Math.abs(b.y - y) < 330)) continue;
      ctx.circ(x, y, r, 'chasm');
    }
    ctx.avoid(br.x, br.y, 200);
  }
}
// ---------- 궤도역 ----------
function railNormalize() { S.rails = S.rails || {}; }
function legacyRailStations(line) { return G.poi.filter(p => p.k === 'rail' && p.line === line).sort((a, b) => a.idx - b.idx); }
function updateLinks(dt) {
  if (!S.rails) railNormalize();
  const P = S.player; if (G.ib || G.dg || G.up) return;
  G.linkT = (G.linkT || 0) - dt; if (G.linkT > 0) return; G.linkT = 0.5;
  for (const p of G.poi) if (p.k === 'rail' && !S.rails[p.id] && d2(p.x, p.y, P.x, P.y) < 420 * 420) {
    S.rails[p.id] = true;
    const L = RAIL_LINES[p.line];
    logEvent(`궤도역 발견: ${L.name} ${L.nm[p.idx]} — 발견한 다른 역으로 궤도차를 탈 수 있다.`, 'good');
    saveGame(true);
  }
  if (!S.onRoadSeen && onRoad(P.x, P.y)) { S.onRoadSeen = true; notify('옛 간선 도로 — 도로 위에서는 이동 속도 +25%, 요새는 +30%.', 'info'); }
}
function linkInteracts(cand) {
  if (!S.rails) return;
  for (const p of G.poi) if (p.k === 'rail' && S.rails[p.id]) {
    const L = RAIL_LINES[p.line], st = legacyRailStations(p.line).filter(q => q !== p); // 2026-12-22: 반대편 역을 발견하지 않아도 갈 수 있다 (도착하면 발견)
    // 가장 먼 역부터 번갈아 (한 번 탈 때마다 다음 목적지)
    const k = (S.railPick || 0) % st.length, to = st.sort((a, b) => Math.abs(b.idx - p.idx) - Math.abs(a.idx - p.idx))[k];
    cand(p.x, p.y + 40, 110, `[F] 궤도차 — ${L.nm[to.idx]}${S.rails[to.id] ? '' : ' (미발견)'}(으)로 (유지)${st.length > 1 ? ' · [F] 두 번 눌러 목적지 바꾸기' : ''}`, () => {
      if (G.railTap && G.t - G.railTap < 0.4 && st.length > 1) { S.railPick = (S.railPick || 0) + 1; G.railTap = 0; G.channel = null; notify('궤도차 목적지 변경', 'info'); return; }
      G.railTap = G.t;
      startChannel(2, '궤도차 출발 준비…', () => railTravel(to));
    }, true);
  }
}
function railTravel(to) {
  const P = S.player;
  P.x = to.x; P.y = to.y + 130; P._iframe = 1.5; G.cam.x = P.x; G.cam.y = P.y; G.flash = 0.8; SFX.play('dash');
  for (const r of compActive ? compActive() : []) { r._x = P.x + rand(-60, 60); r._y = P.y + rand(30, 70); }
  if (!S.rails[to.id]) { S.rails[to.id] = true; logEvent(`궤도역 발견: ${RAIL_LINES[to.line].name} ${RAIL_LINES[to.line].nm[to.idx]}`, 'good'); }
  logEvent(`궤도차로 이동: ${RAIL_LINES[to.line].nm[to.idx]}`, 'info');
  saveGame(true);
}

// ---------- 그리기 ----------
function strokePoly(c, pts, v, pad) {
  c.beginPath(); let on = false;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i], q = pts[i + 1] || p;
    const vis = Math.max(p.x, q.x) > v.x0 - pad && Math.min(p.x, q.x) < v.x1 + pad && Math.max(p.y, q.y) > v.y0 - pad && Math.min(p.y, q.y) < v.y1 + pad;
    if (vis) { if (!on) c.moveTo(p.x, p.y); else c.lineTo(p.x, p.y); c.lineTo(q.x, q.y); on = true; } else on = false;
  }
  c.stroke();
}
function drawLinks(c, v) {
  if (!G.roads || G.dg || G.ib || G.up) return;
  c.lineCap = 'round'; c.lineJoin = 'round';
  // 도로: 갓길 → 포장 → 차선
  c.strokeStyle = 'rgba(60,52,44,0.55)'; c.lineWidth = ROAD_W + 26; for (const p of G.roads) strokePoly(c, p, v, 200);
  c.strokeStyle = 'rgba(52,50,47,0.84)'; c.lineWidth = ROAD_W; for (const p of G.roads) strokePoly(c, p, v, 200);
  c.strokeStyle = 'rgba(0,0,0,0.18)'; c.lineWidth = ROAD_W - 30; for (const p of G.roads) strokePoly(c, p, v, 200);
  c.strokeStyle = 'rgba(230,200,120,0.38)'; c.lineWidth = 5; c.setLineDash([46, 40]); for (const p of G.roads) strokePoly(c, p, v, 200); c.setLineDash([]);
  // 도로 균열 · 잔해 (시드 고정)
  for (const p of G.roads) for (let i = 0; i < p.length - 1; i++) {
    const a = p[i]; if (a.x < v.x0 - 100 || a.x > v.x1 + 100 || a.y < v.y0 - 100 || a.y > v.y1 + 100) continue;
    const h = hash2(a.x | 0, a.y | 0);
    if (h < 0.45) { c.strokeStyle = 'rgba(15,12,10,0.6)'; c.lineWidth = 2; c.beginPath(); c.moveTo(a.x - 20, a.y - 14); c.lineTo(a.x + 6, a.y + 2); c.lineTo(a.x - 4, a.y + 18); c.stroke(); }
    if (h > 0.8) { c.fillStyle = 'rgba(20,18,16,0.6)'; c.beginPath(); c.ellipse(a.x + 20, a.y - 10, 18, 9, h * 6, 0, TAU); c.fill(); }
  }
  // 궤도: 침목 → 레일 두 줄
  for (const r of G.rails) {
    c.strokeStyle = 'rgba(70,60,50,0.5)'; c.lineWidth = RAIL_W; strokePoly(c, r.pts, v, 200);
    c.strokeStyle = '#4a3624'; c.lineWidth = RAIL_W - 14; c.setLineDash([10, 16]); c.lineCap = 'butt'; strokePoly(c, r.pts, v, 200); c.setLineDash([]);
    c.lineCap = 'round';
    for (const off of [-13, 13]) { c.strokeStyle = '#8a8a90'; c.lineWidth = 4; c.save(); c.translate(0, off); strokePoly(c, r.pts, v, 200); c.restore(); }
  }
  // 궤도역
  for (const p of G.poi) if (p.k === 'rail' && p.x > v.x0 - 300 && p.x < v.x1 + 300 && p.y > v.y0 - 300 && p.y < v.y1 + 300) drawStation(c, p);
}
// 다리는 협곡(장애물) 위에 그려야 하므로 장애물 다음에 호출
function drawBridges(c, v) {
  if (!G.bridges || G.dg || G.ib || G.up) return;
  for (const b of G.bridges) {
    if (b.x < v.x0 - 400 || b.x > v.x1 + 400 || b.y < v.y0 - 400 || b.y > v.y1 + 400) continue;
    c.save(); c.translate(b.x, b.y); c.rotate(b.a);
    const L = 420, W = ROAD_W + 20;
    c.fillStyle = 'rgba(0,0,0,0.45)'; c.fillRect(-L / 2 + 10, -W / 2 + 14, L, W);
    // 철골 트러스
    c.fillStyle = '#5a4a3a'; c.fillRect(-L / 2, -W / 2, L, W);
    c.fillStyle = '#6e5c46'; for (let x = -L / 2 + 6; x < L / 2 - 6; x += 22) c.fillRect(x, -W / 2 + 8, 16, W - 16);
    c.strokeStyle = '#2a2018'; c.lineWidth = 2; c.strokeRect(-L / 2, -W / 2, L, W);
    for (const s of [-1, 1]) {
      c.fillStyle = '#7a6a58'; c.fillRect(-L / 2, s * (W / 2) - 5, L, 10);
      c.strokeStyle = '#3a3026'; c.lineWidth = 3; c.beginPath(); for (let x = -L / 2; x < L / 2; x += 40) { c.moveTo(x, s * W / 2); c.lineTo(x + 20, s * (W / 2 + 10)); c.lineTo(x + 40, s * W / 2); } c.stroke();
    }
    c.restore();
  }
}
function drawStation(c, p) {
  const x = p.x, y = p.y, found = S.rails && S.rails[p.id];
  c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(x - 150, y - 10, 300, 80);
  c.fillStyle = '#5c5850'; c.fillRect(x - 160, y - 20, 320, 70); c.strokeStyle = '#2a2824'; c.lineWidth = 2; c.strokeRect(x - 160, y - 20, 320, 70);
  c.fillStyle = '#e8c040'; c.fillRect(x - 160, y + 44, 320, 5);
  // 역사 지붕
  c.fillStyle = '#3a4a5a'; c.beginPath(); c.moveTo(x - 90, y - 20); c.lineTo(x - 70, y - 70); c.lineTo(x + 70, y - 70); c.lineTo(x + 90, y - 20); c.closePath(); c.fill(); c.stroke();
  c.fillStyle = '#2a3440'; for (let k = -60; k <= 60; k += 20) c.fillRect(x + k - 2, y - 68, 4, 46);
  // 표지판
  c.fillStyle = found ? '#9fe6ff' : '#6a6a6a'; c.fillRect(x - 40, y - 96, 80, 20); c.fillStyle = '#111'; c.font = 'bold 12px "Noto Sans KR",sans-serif'; c.textAlign = 'center'; c.fillText(found ? '역 ●' : '역 ?', x, y - 81);
  // 궤도차
  c.fillStyle = '#6a3a2a'; c.fillRect(x + 100, y + 104, 54, 32); c.fillStyle = '#9a6a3a'; c.fillRect(x + 104, y + 108, 46, 10); c.strokeStyle = '#1e140c'; c.strokeRect(x + 100, y + 104, 54, 32);
  if (found) { c.globalCompositeOperation = 'lighter'; glow(c, x, y - 86, 26 + Math.sin(G.t * 3) * 4, 'rgba(159,230,255,0.4)'); c.globalCompositeOperation = 'source-over'; }
}
function drawLinksOnMap(g, sc) {
  if (!G.roads) return;
  g.lineCap = 'round'; g.lineJoin = 'round';
  const poly = (pts) => { g.beginPath(); g.moveTo(pts[0].x * sc, pts[0].y * sc); for (const p of pts) g.lineTo(p.x * sc, p.y * sc); g.stroke(); };
  g.strokeStyle = 'rgba(210,190,150,0.75)'; g.lineWidth = Math.max(1.5, ROAD_W * sc * 1.3); for (const p of G.roads) poly(p);
  g.strokeStyle = 'rgba(140,140,150,0.9)'; g.lineWidth = Math.max(1, RAIL_W * sc); g.setLineDash([3, 2]); for (const r of G.rails) poly(r.pts); g.setLineDash([]);
  g.fillStyle = '#7a5a3a'; for (const b of G.bridges) g.fillRect(b.x * sc - 3, b.y * sc - 3, 6, 6);
}
function drawRailsOnMapLive(g, sc, R, big, vis) {
  for (const p of G.poi) if (p.k === 'rail') {
    const f = S.rails && S.rails[p.id];
    if (!f && vis && !vis(p.x, p.y)) continue;
    g.fillStyle = f ? '#9fe6ff' : 'rgba(160,160,170,0.6)'; g.fillRect(p.x * sc - 3.5 * R, p.y * sc - 3.5 * R, 7 * R, 7 * R); g.strokeStyle = '#000'; g.lineWidth = 1; g.strokeRect(p.x * sc - 3.5 * R, p.y * sc - 3.5 * R, 7 * R, 7 * R);
    if (big && f) { g.fillStyle = '#9fe6ff'; g.fillText(RAIL_LINES[p.line].nm[p.idx], p.x * sc, p.y * sc - 9); }
  }
}
