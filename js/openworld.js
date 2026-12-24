'use strict';
// ============================================================
// 새 세계 (레거시 블록 밖) — REGION / CHUNK / LOCAL / DISTANT 계층
//  · 영토 메타(이름 · 지형 · 위협)는 처음 닿을 때 아틀라스에서 결정적으로 만든다 (secMeta)
//  · 영토 상태(둥지 · 보급 · 생존자)도 영토마다 독립 난수열로 만든다 — 저장 시드 + 영토 번호만으로 항상 같다
//  · 지형 오브젝트(바위 · 위험 지대 · 장식 · 랜드마크)는 플레이어 · 요새 주변 영토만 불러오고 멀어지면 내린다
//  · 저장은 "바뀐 것"만: 한 번도 보지 않았고 손대지 않은 영토 상태는 저장하지 않고 다시 만든다
// ============================================================
TERRAINS.sea = { fam: 'sea', gk: 'volcano', name: '바다', col: '#1c3c5c', fx: '바다 — 육상 이동 불가 (선박 · 잠수)', haz: [], obs: [], res: {}, enemy: {}, bld: 0, lm: [], wev: {}, build: { txt: '건설 불가' } };
BIOMES.sea = { name: '바다', ground: ['#1c3c5c', '#16304a'], fx: '해역 — 선박 · 항로 · 잠수', hazard: 'none', enemy: {} };
const OW_SEA_AREAS = [
  { name: '북극해', t: (x, y) => y < 175e3 },
  { name: '북부 해협', t: (x, y) => y < 260e3 && x > 420e3 && x < 610e3 },
  { name: '남부 해구', t: (x, y) => y > 905e3 && x > 520e3 && x < 720e3 },
  { name: '남부 군도해', t: (x, y) => y > 790e3 && x > 380e3 && x < 680e3 },
  { name: '서부 연안해', t: (x, y) => x >= 390e3 && x < 470e3 },
  { name: '동부 심해', t: (x, y) => x >= 585e3 && x < 650e3 && y > 540e3 },
  { name: '중앙 무역해', t: (x, y) => x >= 390e3 && x < 650e3 },
  { name: '서부 외해', t: (x, y) => x < 390e3 },
  { name: '동부 외해', t: () => true },
];
function seaAreaName(x, y) { for (const a of OW_SEA_AREAS) if (a.t(x, y)) return a.name; return '바다'; }
function cityNear(x, y, pad) { for (const c of ATLAS.CITIES) if (d2(x, y, c.x, c.y) < (c.r + (pad || 0)) ** 2) return c; return null; }
// ---------- 영토 메타 ----------
function secMeta(i) {
  const gx = i % GW, gy = (i / GW) | 0, x0 = gx * SECT, y0 = gy * SECT, cx = x0 + SECT / 2, cy = y0 + SECT / 2;
  const h = k => sectorHash(100000 + i, k);
  let land = 0; const lp = [];
  for (const sy of [300, 1000, 1700]) for (const sx of [300, 1000, 1700]) if (!ATLAS.water(x0 + sx, y0 + sy)) { land++; lp.push([x0 + sx, y0 + sy]); }
  if (!land) {
    const d = ATLAS.depth(cx, cy), z = ATLAS.zoneOf(d);
    return { name: seaAreaName(cx, cy), biome: 'sea', terr: 'sea', region: 'sea', owner: 'sea', threat: 0, nests: 0, landmark: 'none', ring: 0, outer: true, open: true, sea: true, depth: Math.round(d), zone: z.id, reg: 'sea' };
  }
  const reg = ATLAS.regionAt(lp[(lp.length / 2) | 0][0], lp[(lp.length / 2) | 0][1]);
  const city = cityNear(cx, cy, 1200);
  let r = h(31), tot = 0; for (const [, w] of reg.terr) tot += w; r *= tot; let terr = reg.terr[0][0]; for (const [k, w] of reg.terr) { if (r < w) { terr = k; break; } r -= w; }
  const biome = TERRAINS[terr].fam;
  let threat = reg.th + (h(15) - 0.5) * 16;
  let nc = Infinity; for (const c of ATLAS.CITIES) nc = Math.min(nc, Math.hypot(cx - c.x, cy - c.y) - c.r);
  if (nc < 30e3) threat *= 0.45 + 0.55 * clamp(nc / 30e3, 0, 1);
  const ld = Math.hypot(Math.max(LOX - cx, cx - LOX - LEGW, 0), Math.max(LOY - cy, cy - LOY - LEGW, 0));
  if (ld < 24e3) threat = Math.max(threat, 40 + 20 * (1 - ld / 24e3)); // 레거시 개척지와 맞닿은 곳은 위험도를 이어 준다
  threat = Math.round(clamp(threat, 4, 95));
  const nests = city ? 0 : land < 4 ? (h(16) < 0.3 ? 1 : 0) : 1 + ((h(16) * (threat > 45 ? 3 : 2)) | 0) + (threat > 70 ? 1 : 0);
  const TN = TERR_NAMES[terr] || OUTER_NAMES[biome];
  const name = city ? `${city.name} ${['중심가', '외곽', '구역'][(h(11) * 3) | 0]}` : TN.a[(h(11) * TN.a.length) | 0] + ' ' + TN.b[(h(12) * TN.b.length) | 0];
  const lmT = TERRAINS[terr].lm || [];
  const landmark = !city && land >= 6 && lmT.length && h(13) < 0.22 ? lmT[(h(14) * lmT.length) | 0] : 'none';
  return { name, biome, terr, region: 'frontier', owner: city ? 'neutral' : 'enemy', threat, nests, landmark, ring: threat > 60 ? 6 : 4, outer: true, open: true, reg: reg.id, city: city ? city.id : null, coast: land < 9, land };
}
// ---------- 영토 상태 ----------
function genOpenSector(i, m) {
  const o = sectorOrigin(i), c = sectorCenter(i);
  if (m.sea) return { owner: 'sea', threat: 0, nests: [], outpost: null, caches: [], survivor: null, site: { x: c.x, y: c.y }, seen: false, cleared: true };
  const rng = mulberry32(((S ? S.seed : 1) ^ Math.imul(100000 + i, 0x9e3779b1)) >>> 0);
  const ok = (x, y, pad) => !ATLAS.water(x, y) && !ATLAS.water(x + pad, y) && !ATLAS.water(x - pad, y) && !ATLAS.water(x, y + pad) && !ATLAS.water(x, y - pad) && !cityNear(x, y, 500) && !owOnRail(x, y, 260) && !(typeof luBlocked === 'function' && luBlocked(i, x, y, pad + 60));
  const s = { owner: m.owner, threat: Math.max(Math.min(m.threat, 4), m.threat - regCalmed(i)), nests: [], outpost: null, caches: [], survivor: null, site: null, seen: false, cleared: m.owner !== 'enemy' };
  const spot = (minD) => {
    for (let k = 0; k < 60; k++) {
      const p = { x: o.x + 260 + rng() * (SECT - 520), y: o.y + 260 + rng() * (SECT - 520) };
      if (!ok(p.x, p.y, 160)) continue;
      if (s.site && d2(p.x, p.y, s.site.x, s.site.y) < minD * minD) continue;
      if (s.nests.some(n => d2(n.x, n.y, p.x, p.y) < 480 * 480)) continue;
      return p;
    }
    return null;
  };
  s.site = spot(0) || (nearestDry(c.x, c.y, SECT / 2) || { x: c.x, y: c.y });
  for (let n = 0; n < m.nests; n++) { const p = spot(450); if (p) s.nests.push({ x: p.x, y: p.y, hp: ENEMIES.nest.hp, alive: true, lvl: 0 }); }
  if (!m.city) for (let k = 0; k < (m.land >= 6 ? 2 : 1); k++) { const p = spot(250); if (p) s.caches.push({ x: p.x, y: p.y, done: false }); }
  if (!m.city && m.land >= 5 && rng() < 0.35) { const p = spot(300); if (p) s.survivor = { x: p.x, y: p.y, state: 'waiting' }; }
  if (!s.nests.length && s.owner === 'enemy') { s.owner = 'neutral'; s.cleared = true; }
  if (typeof siteFix === 'function') siteFix(i, s); // 물 · 선로 · 역 위 거점 자리 고치기
  return s;
}
function owOnRail(x, y, r) { if (typeof railStationHit === 'function' && railStationHit(x, y, r, true)) return true; for (const L of ATLAS.RAILS) { if (L.bb === undefined) { let a = Infinity, b = Infinity, c2 = -Infinity, d = -Infinity; for (const p of L.pts) { a = Math.min(a, p[0]); b = Math.min(b, p[1]); c2 = Math.max(c2, p[0]); d = Math.max(d, p[1]); } L.bb = [a, b, c2, d]; } if (x < L.bb[0] - r || y < L.bb[1] - r || x > L.bb[2] + r || y > L.bb[3] + r) continue; if (ATLAS.nearestOn(L, x, y).d < r) return true; } return false; }
function secS(i) { if (S.sectors[i] === undefined) ensureSector(i); return S.sectors[i]; } // 영토 상태 (없으면 만든다)
function ensureMeta(i) { if (SECTORS[i] === undefined && i >= 0 && i < GW * GH) SECTORS.put(i, secMeta(i)); }
function metaNeighbors(i) { const gx = i % GW, gy = (i / GW) | 0, r = []; if (gx > 0) r.push(i - 1); if (gx < GW - 1) r.push(i + 1); if (gy > 0) r.push(i - GW); if (gy < GH - 1) r.push(i + GW); for (const j of r) ensureMeta(j); return r; }
// 영토를 만든다 (메타는 항상, 상태는 게임이 돌고 있으면)
function ensureSector(i) {
  if (i < 0 || i >= GW * GH) return;
  if (SECTORS[i] === undefined) SECTORS.put(i, secMeta(i));
  if (S && S.sectors && S.sectors[i] === undefined) S.sectors.put(i, genOpenSector(i, SECTORS[i]));
}
// 저장: 보지 않았고 손대지 않은 새 세계 영토 상태는 빼고 (불러올 때 다시 만들어진다)
function owSectorsForSave() {
  const o = {};
  S.sectors.forEach((s, i) => { const m = SECTORS[i]; if (m && m.open && !s.seen && !s.outpost && !s.dirty && !(s.nests.some(n => !n.alive || n.lvl)) && !s.caches.some(c => c.done) && !(s.survivor && s.survivor.state !== 'waiting')) return; o[i] = s; });
  return o;
}

// 가장 가까운 마른 땅 (물에서 시작한 개체 · 이전된 세이브 보정용)
function nearestDry(x, y, maxR) { for (let r = 60; r <= (maxR || 6000); r += 60) for (let k = 0; k < 16; k++) { const a = k / 16 * TAU, px = x + Math.cos(a) * r, py = y + Math.sin(a) * r; if (!ATLAS.water(px, py)) return { x: px, y: py }; } return null; }
// ---------- 지형 스트리밍 (CHUNK LAYER) ----------
const OW = { loaded: new Map(), t: 0, R_ON: 2, R_OFF: 4 };
function owReset() { OW.loaded.clear(); OW.t = 0; }
function owFoci() { const P = pWorld(), f = S.fortress, a = [P.x, P.y]; if (f && !f.carrier) a.push(f.x, f.y); return a; }
function owTick(dt) {
  if (!S || G.dg || !G.hazGrid) return;
  OW.t -= dt; if (OW.t > 0) return; OW.t = 0.35;
  const foc = owFoci(), want = new Set();
  for (let k = 0; k < foc.length; k += 2) {
    const gx = (foc[k] / SECT) | 0, gy = (foc[k + 1] / SECT) | 0;
    for (let dy = -OW.R_ON; dy <= OW.R_ON; dy++) for (let dx = -OW.R_ON; dx <= OW.R_ON; dx++) {
      const x = gx + dx, y = gy + dy; if (x < 0 || y < 0 || x >= GW || y >= GH) continue;
      const i = y * GW + x; if (!(SECTORS[i] && SECTORS[i].legacy)) want.add(i);
    }
  }
  let miss = 0; for (const i of want) if (!OW.loaded.has(i)) miss++;
  let budget = miss > 12 ? 25 : 3; // 순간 이동 · 열차 하차 직후에는 한꺼번에
  for (const i of want) { if (OW.loaded.has(i)) continue; if (budget-- <= 0) break; owLoad(i); }
  for (const i of [...OW.loaded.keys()]) {
    const gx = i % GW, gy = (i / GW) | 0; let near = false;
    for (let k = 0; k < foc.length; k += 2) if (Math.abs(gx - ((foc[k] / SECT) | 0)) <= OW.R_OFF && Math.abs(gy - ((foc[k + 1] / SECT) | 0)) <= OW.R_OFF) { near = true; break; }
    if (!near) owUnload(i);
  }
}
function owLoad(i) {
  ensureSector(i);
  const m = SECTORS[i], s = S.sectors[i], o = sectorOrigin(i), rec = { circ: [], rect: [], haz: [], decor: [], poi: [] };
  OW.loaded.set(i, rec);
  if (m.sea) { bakeRect(o.x, o.y, o.x + SECT, o.y + SECT); return; }
  const rng = mulberry32((S.seed ^ Math.imul(SKEY(i) + 7, 0x85ebca6b)) >>> 0);
  const av = [];
  const avoid = (x, y, r) => av.push([x, y, r]);
  avoid(s.site.x, s.site.y, 280); s.nests.forEach(n => avoid(n.x, n.y, 200)); s.caches.forEach(c => avoid(c.x, c.y, 110));
  if (s.survivor) avoid(s.survivor.x, s.survivor.y, 110); if (s.outpost) avoid(s.outpost.x, s.outpost.y, 200);
  for (const st of S.structs) if (st.home !== 'f' && st.x >= o.x - 100 && st.x < o.x + SECT + 100 && st.y >= o.y - 100 && st.y < o.y + SECT + 100) avoid(st.x, st.y, 60);
  if (S.bases) for (const b of S.bases) if (b.sec === i) avoid(b.x, b.y, 220);
  const f = S.fortress; if (Math.abs(f.x - o.x - SECT / 2) < SECT && Math.abs(f.y - o.y - SECT / 2) < SECT) avoid(f.x, f.y, 300);
  if (typeof regAvoid === 'function') regAvoid(i, avoid); // 지역 이야기의 현장 자리
  const pq = [];
  const fits = (x, y, r, pad) => {
    if (x < o.x + 40 || y < o.y + 40 || x > o.x + SECT - 40 || y > o.y + SECT - 40) return false;
    if (ATLAS.water(x, y) || ATLAS.water(x + r, y) || ATLAS.water(x - r, y) || ATLAS.water(x, y + r) || ATLAS.water(x, y - r)) return false;
    if (cityNear(x, y, 900) || owOnRail(x, y, r + 180)) return false;
    for (const a of av) if (d2(x, y, a[0], a[1]) < (a[2] + r + pad) ** 2) return false;
    for (const c of OBST.grid.query(x, y, r + pad + 260, pq)) {
      if (c.c) { if (d2(x, y, c.x, c.y) < (c.r + r + pad) ** 2) return false; }
      else if (Math.abs(x - c.x) < c.w / 2 + r + pad && Math.abs(y - c.y) < c.h / 2 + r + pad) return false;
    }
    for (const h of rec.haz) if (d2(x, y, h.x, h.y) < (h.r + r + pad) ** 2) return false;
    if (keep.length && luKeepHit(keep, x, y, r + pad)) return false; // 길 · 밭 · 부지 위에는 지형 장애물 없음
    return true;
  };
  const keep = [];
  const place = (n, rmin, rmax, pad, fn) => {
    for (let k = 0; k < n; k++) for (let tries = 0; tries < 20; tries++) {
      const r = rmin + rng() * (rmax - rmin), x = o.x + 140 + rng() * (SECT - 280), y = o.y + 140 + rng() * (SECT - 280);
      if (!fits(x, y, r, pad)) continue;
      fn(x, y, r); break;
    }
  };
  place.at = (x, y, r, pad, fn) => { if (fits(x, y, r, pad)) fn(x, y, r); };
  const circ = (x, y, r, k, lm) => { const ob = addCircleObs(x, y, r, k); ob.sec = i; if (lm) ob.lm = lm; ob.seed = (hash2(x | 0, y | 0) * 1e9) | 0; OBST.grid.add(ob); rec.circ.push(ob); return ob; };
  const hz = k => (x, y, r) => { const hh = { x, y, r, k, ph: rng() * TAU, seed: (rng() * 1e9) | 0, sec: i }; G.haz.push(hh); G.hazGrid.add(hh); rec.haz.push(hh); if (k === 'lava') G.lava.push(hh); };
  if (!m.city && typeof luLoad === 'function') luLoad(i, rec, (x, y, r, pad) => fits(x, y, r, pad), circ, keep); // 토지 이용 (마을 · 농지 · 광산 …) — 지형보다 먼저
  if (!m.city) genTerrSector(m, i, rng, place, hz, circ);
  // 랜드마크 · 지형 탐험 지점
  if (m.landmark && m.landmark !== 'none') { const c = sectorCenter(i), x = c.x + (rng() - 0.5) * 300, y = c.y - 520; if (fits(x, y, 70, 30)) { const p = { k: 'landmark', id: m.landmark, sec: i, x, y, r: 120 }; G.poi.push(p); G.landmarks.push(p); rec.poi.push(p); circ(x, y, 70, 'landmark', m.landmark); } }
  const T = terrOf(i);
  if (!m.city && T.tpoi && TPOI[T.tpoi]) { const r2 = mulberry32((S.seed ^ Math.imul(SKEY(i) + 29, 0x2545f491)) >>> 0); if (r2() < 0.55) { const x = o.x + 330 + r2() * (SECT - 660), y = o.y + 330 + r2() * (SECT - 660); if (!ATLAS.water(x, y)) { const p = { k: 'tpoi', id: 'tp' + SKEY(i), kind: T.tpoi, sec: i, x, y, r: 70 }; G.poi.push(p); rec.poi.push(p); } } }
  // 비충돌 장식 (210 격자)
  for (let gx = o.x; gx < o.x + SECT; gx += 210) for (let gy = o.y; gy < o.y + SECT; gy += 210) {
    if (hash2(gx * 7 + S.seed % 1000, gy * 13) > 0.3) continue;
    const x = gx + hash2(gx, gy + 1) * 190, y = gy + hash2(gx + 1, gy) * 190;
    if (ATLAS.water(x, y) || civInPort(x, y, 40) || (keep.length && luKeepHit(keep, x, y, 10)) || railTrackDist(x, y) < RAIL_HALF + 70 || railStationHit(x, y, 60, true) || (m.city && civRoadSegs(x, y, x, y).some(g => luSegNear(g, x, y).d < g.w / 2 + 60)) || (cityNear(x, y, 12000) && ATLAS.CITIES.some(q => q.berth && Math.hypot(q.berth.x - x, q.berth.y - y) < 1100))) continue; // 선로 · 역 · 도시 길 위에는 잔해(폐차 등)를 두지 않는다
    const d = { x, y, b: biomeAt(x, y), k: Math.floor(hash2(gx + 3, gy + 5) * 4), rot: hash2(gx, gy) * TAU, sec: i };
    G.decor.push(d); G.decorGrid.add(d); rec.decor.push(d);
  }
  if (typeof cityLoadSector === 'function' && m.city) cityLoadSector(i, rec, circ);
  G.mapStale = true;
  bakeRect(o.x - 200, o.y - 200, o.x + SECT + 200, o.y + SECT + 200);
}
function owUnload(i) {
  const rec = OW.loaded.get(i); if (!rec) return; OW.loaded.delete(i);
  const o = sectorOrigin(i);
  if (rec.circ.length) { const set = new Set(rec.circ); OBST.circles = OBST.circles.filter(c => !set.has(c)); for (const c of rec.circ) OBST.grid.remove(c); }
  if (rec.rect.length) { const set = new Set(rec.rect); OBST.rects = OBST.rects.filter(c => !set.has(c)); for (const c of rec.rect) OBST.grid.remove(c); }
  if (rec.haz.length) { const set = new Set(rec.haz); G.haz = G.haz.filter(h => !set.has(h)); G.lava = G.lava.filter(h => !set.has(h)); for (const h of rec.haz) G.hazGrid.remove(h); }
  if (rec.decor.length) { const set = new Set(rec.decor); G.decor = G.decor.filter(d => !set.has(d)); for (const d of rec.decor) G.decorGrid.remove(d); }
  if (rec.poi.length) { const set = new Set(rec.poi); G.poi = G.poi.filter(p => !set.has(p)); G.landmarks = G.landmarks.filter(p => !set.has(p)); }
  if (rec.unload) rec.unload();
  G.mapStale = true;
  bakeRect(o.x - 200, o.y - 200, o.x + SECT + 200, o.y + SECT + 200);
}
// 맵 · 디버그용: 지금 불러온 새 세계 영토 수
function owStats() { return { loaded: OW.loaded.size, sectors: S.sectors.count(), meta: SECTORS.count(), obst: OBST.circles.length + OBST.rects.length, win: [NWX, NWY] }; }
