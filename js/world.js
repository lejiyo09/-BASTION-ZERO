'use strict';
// ============================================================
// 세계 — 영속 상태(S), 하나의 연속 월드 생성, 안개, 경로, 시뮬레이션, 습격, 저장/로드(v1→v2 변환)
// ============================================================
let S = null;    // 저장되는 영속 세계 상태
const G = {      // 실행 중에만 존재하는 상태
  t: 0, enemies: [], projs: [], pickups: [], fx: [], bolts: [], texts: [], patches: [], clouds: [], tele: [], mines: [], drones: [], zones: [], thrown: [], lures: [], tethers: [], chakrams: [],
  eGrid: new Grid(WORLD, 96), sGrid: new Grid(WORLD, 128), tmp: [], tmp2: [], tmp3: [],
  lava: [], haz: [], decor: [], landmarks: [], poi: [], timeScale: 1, paused: true, raid: null, simT: 0, saveT: 0, shake: 0,
  cam: { x: 0, y: 0, z: 1 }, ps: null, beacon: null, build: null, panel: null, channel: null,
  levelOpen: false, boss: null, guardian: null, msgs: [], intel: [], flash: 0, events: [], navDirty: true,
};

const sectorAt = (x, y) => clamp((y / SECT) | 0, 0, GH - 1) * GW + clamp((x / SECT) | 0, 0, GW - 1);
const sectorCenter = i => ({ x: (i % GW) * SECT + SECT / 2, y: ((i / GW) | 0) * SECT + SECT / 2 });
const sectorOrigin = i => ({ x: (i % GW) * SECT, y: ((i / GW) | 0) * SECT });
const neighbors = i => { const gx = i % GW, gy = (i / GW) | 0, r = []; if (gx > 0) r.push(i - 1); if (gx < GW - 1) r.push(i + 1); if (gy > 0) r.push(i - GW); if (gy < GH - 1) r.push(i + GW); return r; };
const minutes = () => S.time / 60;
const CORE_C = sectorCenter(CORE_SECTOR);
const CHASM_R = 820;
const CHASM_GAPS = { city: 0, forest: Math.PI, snow: -Math.PI / 2 }; // 중계 장치 방향으로 열린다

function logEvent(text, kind = 'info') {
  S.log.unshift({ t: Math.floor(S.time), text, kind });
  if (S.log.length > 120) S.log.length = 120;
  notify(text, kind);
}
// 세계 사건 (HUD 의 [WORLD EVENT])
function pushEvent(key, text, x, y, life) {
  const ex = G.events.find(e => e.key === key);
  if (ex) { ex.text = text; ex.x = x; ex.y = y; ex.until = G.t + (life || 60); return; }
  G.events.push({ key, text, x, y, until: G.t + (life || 60), t: G.t });
}
function topEvent() {
  G.events = G.events.filter(e => e.until > G.t);
  if (G.raid) { const r = G.raid; return { key: 'raid', text: S.raidT > 0 ? `습격 접근 — ${r.where} · ${Math.ceil(S.raidT)}초` : `습격 진행 중 — ${r.where}`, x: r.tg.obj.x, y: r.tg.obj.y }; }
  return G.events.length ? G.events[G.events.length - 1] : null;
}

// ---------- 영토 데이터 생성 (시드 기반) ----------
function genSector(i, rng, m) {
  const o = sectorOrigin(i), x0 = o.x, y0 = o.y;
  const site = m.start ? { x: x0 + 350, y: y0 + 1380 } : { x: x0 + 600 + rng() * 800, y: y0 + 600 + rng() * 800 };
  const s = { owner: m.owner, threat: m.threat, nests: [], outpost: null, caches: [], survivor: null, site, seen: !!m.start, cleared: !!m.start };
  const c = sectorCenter(i);
  const spot = (minD) => {
    for (let k = 0; k < 80; k++) {
      const p = { x: x0 + 260 + rng() * (SECT - 520), y: y0 + 260 + rng() * (SECT - 520) };
      if (d2(p.x, p.y, site.x, site.y) < minD * minD) continue;
      if (s.nests.some(n => d2(n.x, n.y, p.x, p.y) < 480 * 480)) continue;
      if ((m.relay || m.lair || m.start || m.core) && d2(p.x, p.y, c.x, c.y) < 560 * 560) continue;
      if (d2(p.x, p.y, c.x, c.y - 520) < 260 * 260) continue; // 랜드마크 자리
      return p;
    }
    return { x: x0 + 300 + rng() * 1400, y: y0 + 300 + rng() * 1400 };
  };
  for (let n = 0; n < m.nests; n++) { const p = spot(450); s.nests.push({ x: p.x, y: p.y, hp: ENEMIES.nest.hp, alive: true, lvl: 0 }); }
  if (!m.core) for (let k = 0; k < 2; k++) { const p = spot(250); s.caches.push({ x: p.x, y: p.y, done: false }); }
  if (!m.start && !m.core && rng() < 0.6) { const p = spot(300); s.survivor = { x: p.x, y: p.y, state: 'waiting' }; }
  return s;
}

// ---------- 새 세계 ----------
function newWorld(startWeapon) {
  const seed = (Math.random() * 1e9) | 0, rng = mulberry32(seed);
  const sectors = SECTORS.map((m, i) => genSector(i, rng, m));
  const c = sectorCenter(START_SECTOR);
  S = {
    v: SAVE_VERSION, seed, time: 0, scrap: 140,
    player: { x: c.x, y: c.y + FORT_HH + 50, hp: 100, lv: 1, xp: 0, weapons: [{ id: startWeapon, lv: 1, evo: false }], passives: {}, traits: {} },
    unlocks: Object.assign({}, START_UNLOCK), relics: [], parts: 0,
    fortress: { x: c.x, y: c.y, hp: FORT_BASE_HP, up: {}, tx: null, ty: null, crippled: 0, route: [] },
    structs: [], nextId: 1,
    sectors, log: [], boss: { dead: false, hp: ENEMIES.boss.hp },
    stats: { kills: 0, deaths: 0, structLost: 0, fortDown: 0, outLost: 0, rescued: 0, lost: 0, playTime: 0 },
    adapt: { sd: 1, pd: 1 }, codex: {}, raidT: 150, ult: 0, phoenixT: 0, help: true,
    fog: '', tunnels: {}, landmarksSeen: {}, track: null, recallT: 0,
  };
  // 시작 시설: 요새 전방 기관포 2문 (프롤로그에서 가동)
  addStruct('cannon', 0, 0, 'f', 0); addStruct('cannon', 0, 0, 'f', 1);
  initStory(true); initColony(); industryNormalize(); commandNormalize(); merchantNormalize(); dungeonNormalize(); invNormalize(); craftNormalize();
  S.log.unshift({ t: 0, text: '바스티온 제로가 착륙 지점에서 정지 상태로 깨어났다.', kind: 'info' });
}

function addStruct(type, x, y, home, slot) {
  const d = STRUCTS[type];
  const s = { id: S.nextId++, type, x, y, hp: d.hp, lv: 1, mod: null, wreck: false, home, slot: slot ?? -1 };
  S.structs.push(s); G.navDirty = true; return s;
}
function structMaxHp(s) {
  const d = STRUCTS[s.type];
  let h = d.hp * (1 + 0.35 * (s.lv - 1)) * (G.ps ? G.ps.shp : 1);
  if (s.mod === 'reinforce') h *= 2;
  if (d.cat === 'wall') h *= (1 + 0.2 * (S.fortress.up.wallwork || 0) + 0.1 * (S.fortress.up.command || 0)) * (RS('wallres') ? 1.25 : 1);
  return h;
}

// ---------- 세계 지형 생성: 산맥 · 균열 · 생물군계 장애물 · 위험 지대 · 랜드마크 ----------
function biomeAt(x, y) {
  // 시각용 경계(바닥 청크와 동일한 노이즈 굴곡)
  return groundBiome(x, y);
}
function ridgeInfo(a, b) { for (const r of RIDGES) if ((r[0] === a && r[1] === b) || (r[0] === b && r[1] === a)) return r; return null; }
// 두 이웃 영토 경계 위의 점 (t: 경계 중앙 기준 오프셋)
function boundaryPoint(a, b, off) {
  const lo = Math.min(a, b), hi = Math.max(a, b), o = sectorOrigin(lo);
  if (hi === lo + 1) return { x: o.x + SECT, y: o.y + SECT / 2 + off };
  return { x: o.x + SECT / 2 + off, y: o.y + SECT };
}
// POI: 시드로만 정해지는 고정 위치(동적 상태에 의존하지 않음)
function genPOI() {
  const rng = mulberry32(S.seed ^ 0x2c1b3c6d);
  const poi = [];
  SECTORS.forEach((m, i) => {
    const c = sectorCenter(i);
    if (m.landmark && m.landmark !== 'none' && !m.relay) poi.push({ k: 'landmark', id: m.landmark, sec: i, x: c.x + (rng() - 0.5) * 300, y: c.y - 520, r: 120 });
    if (m.relay) poi.push({ k: 'relay', id: m.relay, sec: i, x: c.x, y: c.y, r: 150 });
    if (m.tunnel) { const o = sectorOrigin(i); poi.push({ k: 'tunnel', id: m.tunnel, sec: i, x: o.x + 300 + rng() * 1400, y: o.y + 1550 + rng() * 200, r: 90 }); }
  });
  const st = sectorOrigin(START_SECTOR);
  poi.push({ k: 'scanner', sec: START_SECTOR, x: st.x + 1620, y: st.y + 520, r: 80 });
  for (const ls of LOCAL_STORIES) ls.recs.forEach((rec, j) => {
    const o = sectorOrigin(rec.sec);
    poi.push({ k: 'record', id: ls.id + ':' + j, story: ls.id, idx: j, sec: rec.sec, x: o.x + 350 + rng() * 1300, y: o.y + 350 + rng() * 1300, r: 70 });
  });
  genDungeonPOI(poi);
  G.poi = poi;
}
function genTerrain() {
  OBST.circles.length = 0; OBST.rects.length = 0;
  G.haz = []; G.lava = []; G.decor = []; G.landmarks = [];
  genPOI();
  const rng = mulberry32(S.seed ^ 0x5f3759df);
  // 피해야 할 영역(정적 POI + 현재 상태의 오브젝트: 제거만 하므로 안정적)
  const avoid = [];
  for (const p of G.poi) avoid.push([p.x, p.y, p.r + 60]);
  S.sectors.forEach((s, i) => {
    avoid.push([s.site.x, s.site.y, 280]);
    s.nests.forEach(n => avoid.push([n.x, n.y, 200]));
    s.caches.forEach(c => avoid.push([c.x, c.y, 110]));
    if (s.survivor) avoid.push([s.survivor.x, s.survivor.y, 110]);
    if (s.outpost) avoid.push([s.outpost.x, s.outpost.y, 200]);
    if (SECTORS[i].lair || SECTORS[i].start || SECTORS[i].relay) { const c = sectorCenter(i); avoid.push([c.x, c.y, 520]); }
  });
  for (const s of S.structs) if (s.home !== 'f') avoid.push([s.x, s.y, 60]);
  avoid.push([S.fortress.x, S.fortress.y, 300]);
  for (const r of S.story && S.story.extraCaches || []) avoid.push([r.x, r.y, 110]);
  const blocked = (x, y, r) => avoid.some(([ax, ay, ar]) => d2(x, y, ax, ay) < (ar + r) ** 2);
  // 1) 산맥
  for (const [a, b, passes] of RIDGES) {
    const lo = Math.min(a, b), hi = Math.max(a, b), o = sectorOrigin(lo), vert = hi === lo + 1;
    const passPts = (passes || []).map(off => boundaryPoint(a, b, off));
    for (let t = -40; t <= SECT + 40; t += 92) {
      const across = (rng() - 0.5) * 90, r = 72 + rng() * 48;
      const x = vert ? o.x + SECT + across : o.x + t, y = vert ? o.y + t : o.y + SECT + across;
      if (passPts.some(p => d2(x, y, p.x, p.y) < 230 * 230)) continue;
      addCircleObs(x, y, r, 'ridge');
    }
  }
  // 2) 심연 균열 (핵 주변 고리). 세 방향의 봉인 구간은 중계 장치 3개 복구 후 열린다
  const nC = Math.round(TAU * CHASM_R / 105);
  for (let k = 0; k < nC; k++) {
    const a = k / nC * TAU, x = CORE_C.x + Math.cos(a) * CHASM_R, y = CORE_C.y + Math.sin(a) * CHASM_R;
    const o = addCircleObs(x, y, 82 + rng() * 22, 'chasm');
    for (const g in CHASM_GAPS) if (Math.abs(angDiff(a, CHASM_GAPS[g])) < 0.15) { o.seal = g; o.off = !!(S.story && S.story.coreOpen); }
  }
  // 3) 생물군계별 장애물 + 위험 지대
  SECTORS.forEach((m, i) => {
    const o = sectorOrigin(i);
    const place = (n, rmin, rmax, pad, fn) => {
      for (let k = 0; k < n; k++) for (let tries = 0; tries < 25; tries++) {
        const r = rmin + rng() * (rmax - rmin), x = o.x + 140 + rng() * (SECT - 280), y = o.y + 140 + rng() * (SECT - 280);
        if (blocked(x, y, r + pad)) continue;
        if (m.core && d2(x, y, CORE_C.x, CORE_C.y) < (CHASM_R + 180) ** 2) continue;
        if (OBST.circles.some(c => d2(x, y, c.x, c.y) < (c.r + r + pad) ** 2)) continue;
        if (OBST.rects.some(c => Math.abs(x - c.x) < c.w / 2 + r + pad && Math.abs(y - c.y) < c.h / 2 + r + pad)) continue;
        if (G.haz.some(h => d2(x, y, h.x, h.y) < (h.r + r + pad) ** 2)) continue;
        fn(x, y, r); break;
      }
    };
    const hz = (k) => (x, y, r) => { const h = { x, y, r, k, ph: rng() * TAU, seed: (rng() * 1e9) | 0 }; G.haz.push(h); if (k === 'lava') G.lava.push(h); };
    switch (m.biome) {
      case 'volcano':
        place(m.start ? 1 : 3 + Math.floor(rng() * 3), 60, 170, 50, hz('lava'));
        place(m.start ? 2 : 6, 38, 66, 70, (x, y, r) => addCircleObs(x, y, r, 'rock'));
        break;
      case 'snow':
        place(3, 90, 190, 50, hz('ice'));
        place(9, 34, 62, 80, (x, y, r) => addCircleObs(x, y, r, 'spire'));
        break;
      case 'forest':
        place(3, 90, 170, 50, hz('bog'));
        place(30, 24, 40, 55, (x, y, r) => addCircleObs(x, y, r, 'tree'));
        break;
      case 'city':
        place(10, 60, 120, 90, (x, y, r) => { const w = r * 2 * (0.8 + rng() * 0.8), h = r * 2 * (0.8 + rng() * 0.8); const ob = addRectObs(x, y, w, h, 'bldg'); ob.v = (rng() * 4) | 0; ob.hgt = 20 + rng() * 40; });
        place(4, 30, 50, 60, (x, y, r) => addCircleObs(x, y, r, 'rubble'));
        break;
      case 'abyss':
        place(6, 40, 70, 80, (x, y, r) => addCircleObs(x, y, r, 'crystal'));
        break;
    }
  });
  // 4) 랜드마크 (거대한 실루엣 + 충돌)
  for (const p of G.poi) if (p.k === 'landmark') { G.landmarks.push(p); addCircleObs(p.x, p.y, 70, 'landmark'); }
  // 5) 비충돌 장식
  for (let gx = 0; gx < WORLD; gx += 210) for (let gy = 0; gy < WORLD; gy += 210) {
    if (hash2(gx * 7 + S.seed % 1000, gy * 13) > 0.3) continue;
    const x = gx + hash2(gx, gy + 1) * 190, y = gy + hash2(gx + 1, gy) * 190;
    if (blocked(x, y, -40)) continue;
    G.decor.push({ x, y, b: biomeAt(x, y), k: Math.floor(hash2(gx + 3, gy + 5) * 4), rot: hash2(gx, gy) * TAU });
  }
  for (const c of OBST.circles) c.seed = (hash2(c.x | 0, c.y | 0) * 1e9) | 0;
  bakeStatic();
  buildSectorGraph();
}
function hazAt(x, y, pad = 0) {
  for (const h of G.haz) { const r = h.r * 0.85 + pad; if (Math.abs(x - h.x) < r && Math.abs(y - h.y) < r && d2(x, y, h.x, h.y) < r * r) return h; }
  return null;
}
function inLava(x, y, pad = 0) { const h = hazAt(x, y, pad); return !!h && h.k === 'lava'; }
function openChasm() {
  for (const c of OBST.circles) if (c.seal) c.off = true;
  bakeStatic(); buildSectorGraph();
}

// ---------- 영토 연결 그래프 (고개 · 터널 · 균열 통로) ----------
let SGRAPH = [];
function buildSectorGraph() {
  SGRAPH = SECTORS.map(() => []);
  const coreOpen = S.story && S.story.coreOpen;
  for (let i = 0; i < SECTORS.length; i++) for (const j of neighbors(i)) {
    if (j < i) continue;
    if (i === CORE_SECTOR || j === CORE_SECTOR) {
      const other = i === CORE_SECTOR ? j : i;
      if (!coreOpen || other === START_SECTOR - 5 /*17: 균열 남쪽은 열리지 않음*/) continue;
    }
    const r = ridgeInfo(i, j);
    let pts;
    if (!r) pts = [boundaryPoint(i, j, 0)];
    else if (!r[2]) continue;
    else pts = r[2].map(off => boundaryPoint(i, j, off));
    for (const p of pts) { SGRAPH[i].push({ to: j, p }); SGRAPH[j].push({ to: i, p }); }
  }
  // 터널 (발견한 경우)
  for (const t in TUNNEL_NAME) {
    if (!S.tunnels[t]) continue;
    const ends = G.poi.filter(p => p.k === 'tunnel' && p.id === t);
    if (ends.length !== 2) continue;
    SGRAPH[ends[0].sec].push({ to: ends[1].sec, p: ends[0], tunnel: ends[1] });
    SGRAPH[ends[1].sec].push({ to: ends[0].sec, p: ends[1], tunnel: ends[0] });
  }
}
// 두 지점 사이의 영토 단위 경로(다익스트라). 경유점 배열을 돌려준다. noTunnel: 요새용
function routeBetween(x0, y0, x1, y1, noTunnel) {
  const s = sectorAt(x0, y0), t = sectorAt(x1, y1);
  if (s === t) return [{ x: x1, y: y1 }];
  const N = SECTORS.length, dist_ = new Array(N).fill(Infinity), prev = new Array(N).fill(null), pos = new Array(N).fill(null), done = new Array(N).fill(false);
  dist_[s] = 0; pos[s] = { x: x0, y: y0 };
  for (;;) {
    let u = -1, best = Infinity;
    for (let i = 0; i < N; i++) if (!done[i] && dist_[i] < best) { best = dist_[i]; u = i; }
    if (u < 0 || u === t) break;
    done[u] = true;
    for (const e of SGRAPH[u]) {
      if (noTunnel && e.tunnel) continue;
      const exit = e.tunnel ? e.tunnel : e.p;
      const c = dist_[u] + dist(pos[u].x, pos[u].y, e.p.x, e.p.y) + (e.tunnel ? 200 : 0);
      if (c < dist_[e.to]) { dist_[e.to] = c; prev[e.to] = { from: u, e }; pos[e.to] = { x: exit.x, y: exit.y }; }
    }
  }
  if (!prev[t]) return null;
  const pts = [{ x: x1, y: y1 }];
  for (let v = t; prev[v]; v = prev[v].from) { const e = prev[v].e; if (e.tunnel) pts.push({ x: e.tunnel.x, y: e.tunnel.y, tunnelExit: true }); pts.push({ x: e.p.x, y: e.p.y, tunnel: !!e.tunnel }); }
  return pts.reverse();
}
function routeLength(pts, x0, y0) { let L = 0, px = x0, py = y0; for (const p of pts) { if (!p.tunnelExit) L += dist(px, py, p.x, p.y); px = p.x; py = p.y; } return L; }

// ---------- 전장의 안개 ----------
const FOGN = 40, FOGC = WORLD / FOGN;
G.fog = new Uint8Array(FOGN * FOGN);
function fogLoad() { G.fog.fill(0); const s = S.fog || ''; for (let i = 0; i < s.length && i < G.fog.length; i++) G.fog[i] = s.charCodeAt(i) === 49 ? 1 : 0; G.fogDirty = true; }
function fogSave() { let s = ''; for (let i = 0; i < G.fog.length; i++) s += G.fog[i] ? '1' : '0'; S.fog = s; }
function revealCircle(x, y, r) {
  let ch = false;
  const x0 = clamp(((x - r) / FOGC) | 0, 0, FOGN - 1), x1 = clamp(((x + r) / FOGC) | 0, 0, FOGN - 1), y0 = clamp(((y - r) / FOGC) | 0, 0, FOGN - 1), y1 = clamp(((y + r) / FOGC) | 0, 0, FOGN - 1);
  for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) {
    const i = cy * FOGN + cx; if (G.fog[i]) continue;
    if (d2((cx + 0.5) * FOGC, (cy + 0.5) * FOGC, x, y) < (r + FOGC * 0.5) ** 2) { G.fog[i] = 1; ch = true; S.sectors[sectorAt((cx + 0.5) * FOGC, (cy + 0.5) * FOGC)].seen = true; }
  }
  if (ch) G.fogDirty = true;
  return ch;
}
function revealSector(i) { const o = sectorOrigin(i); for (let y = 0; y < SECT; y += FOGC) for (let x = 0; x < SECT; x += FOGC) revealCircle(o.x + x + FOGC / 2, o.y + y + FOGC / 2, 10); S.sectors[i].seen = true; }
const fogged = (x, y) => !G.fog[clamp((y / FOGC) | 0, 0, FOGN - 1) * FOGN + clamp((x / FOGC) | 0, 0, FOGN - 1)];
function scanRadius() { return (900 + 250 * ((S.story && S.story.scan) || 0)) * (RS('deepscan') ? 1.5 : 1); }
function updateFog(dt) {
  G.fogT = (G.fogT || 0) - dt; if (G.fogT > 0) return; G.fogT = 0.3;
  const P = S.player;
  revealCircle(P.x, P.y, 650);
  if (S.story && S.story.flags.scanner) revealCircle(S.fortress.x, S.fortress.y, scanRadius());
  for (const s of S.sectors) if (s.outpost && s.outpost.state === 'active') revealCircle(s.outpost.x, s.outpost.y, 600);
  // 랜드마크·터널 발견
  for (const p of G.poi) {
    if (p.k === 'landmark' && !S.landmarksSeen[p.sec] && d2(p.x, p.y, P.x, P.y) < 700 * 700) { S.landmarksSeen[p.sec] = true; logEvent(`랜드마크 발견: ${LANDMARK_NAME[p.id] || p.id} (${SECTORS[p.sec].name})`, 'good'); }
    if (p.k === 'tunnel' && !S.tunnels[p.id] && d2(p.x, p.y, P.x, P.y) < 260 * 260) { S.tunnels[p.id] = true; buildSectorGraph(); logEvent(`숨겨진 통로 발견: ${TUNNEL_NAME[p.id]} — 지하로 연결된 다른 출구가 있다.`, 'good'); }
  }
}
const LANDMARK_NAME = { colossus: '얼어붙은 거상', spires: '서리 첨탑군', observatory: '관측소', deadtree: '고사한 세계수', monolith: '균열 비석', tower: '무너진 송신탑', skull: '거대 짐승 두개골', forge: '고대 용광로', wreck: '추락한 수송선' };

// ---------- 저장 / 로드 ----------
function syncForSave() {
  for (const e of G.enemies) if (e.type === 'nest' && e.ref && !e.dead) e.ref.hp = e.hp;
  if (G.boss && !G.boss.dead) S.boss.hp = G.boss.hp;
  if (typeof syncStoryForSave === 'function') syncStoryForSave();
  fogSave();
  // 바닥에 떨어진 장비는 저장해 두었다가 불러올 때 되살린다 (던전 안의 것은 제외)
  if (S.inv && !G.dg) S.ground = G.pickups.filter(p => p.k === 'item').slice(-60).map(p => ({ x: Math.round(p.x), y: Math.round(p.y), item: p.item }));
}
function saveGame(silent) {
  if (!S) return false;
  syncForSave();
  // 던전 안에서 저장하면 위치는 던전 입구로 기록된다 (던전 진행 상황은 저장되지 않음)
  const P = S.player, keep = G.dg ? [P.x, P.y, S.track] : null;
  if (keep) { const en = dungeonPoi(G.dg.id); P.x = en.x; P.y = en.y + 90; S.track = G.dgStash ? G.dgStash.track : null; }
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(S, (k, v) => (k[0] === '_' ? undefined : v)));
    if (keep) { P.x = keep[0]; P.y = keep[1]; S.track = keep[2]; }
    if (!silent) G.savedFlash = 2;
    return true;
  } catch (e) { if (keep) { P.x = keep[0]; P.y = keep[1]; S.track = keep[2]; } return false; }
}
function loadGame() {
  try {
    const raw = localStorage.getItem(SAVE_KEY); if (!raw) return false;
    let d = JSON.parse(raw); if (!d || !d.sectors) return false;
    if (d.v === 1) { // 이전 버전 저장: 백업 후 변환 (원본은 별도 키에 보존)
      try { localStorage.setItem(SAVE_KEY + '_v1_backup', raw); } catch (e) { }
      d = migrateV1(d);
    }
    if (d.v !== SAVE_VERSION) return false;
    S = d; normalizeSave(); return true;
  } catch (e) { console.error(e); return false; }
}
function hasSave() { try { return !!localStorage.getItem(SAVE_KEY); } catch (e) { return false; } }
function deleteSave() { try { localStorage.removeItem(SAVE_KEY); } catch (e) { } }
// v1(3×3, 6000px) → v2(5×5, 10000px): 기존 9개 영토를 그대로 옮기고 새 영토를 시드로 생성
function migrateV1(d) {
  const rng = mulberry32((d.seed || 1) ^ 0x1234567);
  const shift = (old) => { const n = OLD_SECTOR_TO_NEW[old], oo = { x: (old % 3) * SECT, y: ((old / 3) | 0) * SECT }, no = sectorOrigin(n); return { dx: no.x - oo.x, dy: no.y - oo.y }; };
  const oldAt = (x, y) => clamp((y / SECT) | 0, 0, 2) * 3 + clamp((x / SECT) | 0, 0, 2);
  const mv = (o) => { if (!o) return; const s = shift(oldAt(o.x, o.y)); o.x += s.dx; o.y += s.dy; };
  const sectors = SECTORS.map((m, i) => {
    if (m.old !== undefined && d.sectors[m.old]) {
      const os = d.sectors[m.old], s = shift(m.old);
      const p = q => q && (q.x += s.dx, q.y += s.dy);
      p(os.site); os.nests.forEach(p); os.caches.forEach(p); p(os.survivor); p(os.outpost);
      return os;
    }
    return genSector(i, rng, m);
  });
  const f = d.fortress; mv(f); f.tx = f.ty = null; f.route = [];
  mv(d.player);
  for (const s of d.structs) {
    if (s.home === 'f') continue;
    mv(s);
    if (s.mod === 'repair' && s.type === 'gen') s.mod = 'overcharge';
    if (s.type === 'wall') { s.x = cellC(cellX(s.x)); s.y = cellC(cellX(s.y)); }
  }
  // 같은 칸의 방벽 중복 제거(비용 환불)
  const seen = new Set();
  d.structs = d.structs.filter(s => { if (s.type !== 'wall' || s.home === 'f') return true; const k = cellX(s.x) + ',' + cellX(s.y); if (seen.has(k)) { d.scrap += STRUCTS.wall.cost; return false; } seen.add(k); return true; });
  d.sectors = sectors;
  d.v = SAVE_VERSION;
  d.unlocks = Object.assign({}, START_UNLOCK, d.unlocks);
  d.fog = ''; d.tunnels = {}; d.landmarksSeen = {}; d.track = null; d.recallT = 0;
  d._migrated = true;
  d.log.unshift({ t: Math.floor(d.time), text: '세계가 확장되었다: 영토 9 → 25. 기존 영토·시설·기록은 그대로 보존되었다.', kind: 'good' });
  return d;
}
// 누락 필드 보정 (구버전·부분 저장 대비)
function normalizeSave() {
  merchantNormalize(); dungeonNormalize();
  S.fortress.route = S.fortress.route || [];
  S.tunnels = S.tunnels || {}; S.landmarksSeen = S.landmarksSeen || {};
  S.recallT = S.recallT || 0;
  if (!S.story) initStory(false);
  if (!S.colony) initColony();
  storyNormalize(); colonyNormalize(); industryNormalize(); commandNormalize();
  invNormalize(); craftNormalize();
}

// ---------- 플레이어 전력 평가 / 동적 난이도 ----------
function playerPower() {
  const p = S.player;
  const w = S.inv ? S.inv.eq.w.filter(Boolean).reduce((a, it) => { const m = mastery(it.b); return a + m.lv + (m.evo ? 4 : 0) + it.r; }, 0) : p.weapons.reduce((a, x) => a + x.lv + (x.evo ? 4 : 0), 0);
  const st = S.structs.filter(s => !s.wreck).reduce((a, s) => a + (STRUCTS[s.type].cat === 'wall' ? 0.15 : STRUCTS[s.type].cat === 'prod' ? 0.3 : s.lv), 0);
  return p.lv * 0.6 + w + st * 0.45 + S.relics.length;
}
function analyzePlayer() {
  const live = S.structs.filter(s => !s.wreck);
  const walls = live.filter(s => STRUCTS[s.type].cat === 'wall').length;
  const aa = live.filter(s => STRUCTS[s.type].air && STRUCTS[s.type].dmg).length;
  const turrets = live.filter(s => STRUCTS[s.type].cat === 'atk').length;
  const share = S.adapt.sd / (S.adapt.sd + S.adapt.pd);
  const melee = S.inv ? S.inv.eq.w.some(w => w && ['censer', 'scatter', 'thorns', 'bell'].includes(w.b)) : S.player.weapons.some(w => w.id === 'censer' || w.id === 'scatter');
  return { walls, aa, turrets, share, melee, turretHeavy: share > 0.55 && turrets >= 4 };
}
// 위협 + 생물군계 + 플레이어 전략에 따른 적 구성 (공정성: 배수 상한)
function compWeights(threat, sec) {
  const a = analyzePlayer(), intel = [];
  const w = { swarm: 10, brute: 0.6 + threat / 22, spitter: 0.8 + threat / 30, bloater: 0.5 + threat / 35, flyer: threat > 12 ? 0.6 + threat / 40 : 0, burrower: threat > 22 ? 0.5 + threat / 45 : 0 };
  if (sec !== undefined) { const bm = BIOMES[SECTORS[sec].biome].enemy; for (const k in bm) w[k] = (w[k] || 0.3) * bm[k]; }
  if (a.turretHeavy) { w.brute *= 1.7; w.flyer *= 1.4; intel.push('포탑 의존도 높음 → 공성형 브루트·플라이어 증가'); }
  if (a.walls >= 10) { w.burrower *= 2.2; w.brute *= 1.3; intel.push(`방벽 ${a.walls}개 감지 → 침투형 버로워·공성형 증가`); }
  if (a.aa < 2 && threat > 12) { w.flyer *= 1.8; intel.push('대공 방어 부족 → 비행형 습격 증가'); }
  if (a.melee) { w.spitter *= 1.6; intel.push('근접 전투 스타일 → 원거리 스피터 증가'); }
  if (!intel.length) intel.push('특이한 대응 없음 — 기본 군락 구성');
  if (S.story && S.story.flags.ecoTruth) intel.push(`정밀 분석: 스웜 ${w.swarm.toFixed(1)} · 브루트 ${w.brute.toFixed(1)} · 플라이어 ${w.flyer.toFixed(1)} · 버로워 ${w.burrower.toFixed(1)} · 스피터 ${w.spitter.toFixed(1)}`);
  G.intel = intel;
  return w;
}
function hpMul(threat) { return 1 + Math.min(1.8, threat / 110 + minutes() / 100); }

// ---------- 월드 시뮬레이션 (5초 간격) ----------
function worldTick() {
  const fs = sectorAt(S.fortress.x, S.fortress.y);
  const growth = (S.story.faction === 'seal' ? 0.75 : 1) * (S.story.ending === 'B' ? 1.15 : 1) * (S.story.ending === 'A' ? 0.6 : 1);
  S.sectors.forEach((s, i) => {
    if (i === CORE_SECTOR) return;
    const alive = s.nests.filter(n => n.alive).length;
    if (alive > 0) s.threat = Math.min(S.story.ending === 'A' ? 60 : 100, s.threat + (0.12 * alive + 0.02) * growth);
    else if (s.owner === 'player' && s.outpost && s.outpost.state === 'active') s.threat = Math.max(3, s.threat - 0.4);
    else s.threat = Math.max(2, s.threat - 0.1);
    if (s.survivor && s.survivor.state === 'waiting' && s.threat >= 92 && !s.survivor.story) {
      s.survivor.state = 'lost'; S.stats.lost++;
      logEvent(`${SECTORS[i].name}의 생존자 신호가 끊겼다. (영구 상실)`, 'bad');
    } else if (s.survivor && s.survivor.state === 'waiting' && s.threat >= 80) pushEvent('sv' + i, `${SECTORS[i].name} 생존자 신호 약화`, s.survivor.x, s.survivor.y, 30);
    if (s.outpost && s.outpost.state === 'active') S.scrap += 3 * (1 + 0.2 * S.stats.rescued) * G.ps.scrapMul * (S.story.faction === 'ember' ? 1.25 : 1);
  });
  // 군락 확장 (공존 엔딩 이후에는 아군 영토로 확장하지 않는다)
  S.sectors.forEach((s, i) => {
    if (i === CORE_SECTOR || s.owner !== 'enemy' || s.threat < 70 || Math.random() > 0.06 * growth) return;
    const cand = SGRAPH[i].map(e => e.to).filter(j => {
      const o = S.sectors[j];
      if (j === CORE_SECTOR || o.owner === 'enemy' || j === fs) return false;
      if (o.outpost && o.outpost.state === 'active') return false;
      if (S.story.ending === 'C' && o.owner === 'player') return false;
      return true;
    });
    if (!cand.length) return;
    const j = pick(cand), o = S.sectors[j], c = sectorCenter(j);
    let p = null;
    for (let k = 0; k < 30 && !p; k++) { const q = { x: c.x + rand(-700, 700), y: c.y + rand(-700, 700) }; if (!hazAt(q.x, q.y, 60) && navAt(q.x, q.y) === 0 && navAt(q.x + 60, q.y) === 0 && d2(q.x, q.y, S.player.x, S.player.y) > 900 * 900) p = q; }
    if (!p) return;
    const n = { x: p.x, y: p.y, hp: ENEMIES.nest.hp, alive: true, lvl: 1 };
    o.nests.push(n); o.owner = 'enemy'; o.threat = Math.max(o.threat, 35); o.cleared = false;
    spawnNestEntity(n, j);
    logEvent(`${SECTORS[i].name}의 군락이 ${SECTORS[j].name}(으)로 확장했다!`, 'bad');
    pushEvent('exp' + j, `군락 확장: ${SECTORS[j].name}`, n.x, n.y, 90);
  });
  S.adapt.sd *= 0.97; S.adapt.pd *= 0.97;
}

// ---------- 습격 ----------
function raidTargets() {
  const fsec = sectorAt(S.fortress.x, S.fortress.y);
  const t = [{ kind: 'fort', obj: S.fortress, w: 3, sec: fsec }];
  S.sectors.forEach((s, i) => {
    if (s.outpost && s.outpost.state === 'active') {
      const th = Math.max(0, ...SGRAPH[i].map(e => S.sectors[e.to].owner === 'enemy' ? S.sectors[e.to].threat : 0));
      if (th > 15) t.push({ kind: 'outpost', obj: s.outpost, w: th / 15, sec: i });
    }
  });
  return t;
}
function raidSpawnPoint(tg, ang) {
  for (let k = 0; k < 20; k++) {
    const a = ang + rand(-0.6, 0.6), d = rand(780, 950);
    const x = clamp(tg.obj.x + Math.cos(a) * d, 60, WORLD - 60), y = clamp(tg.obj.y + Math.sin(a) * d, 60, WORLD - 60);
    if (navAt(x, y) === 0 && !hazAt(x, y, 20)) return { x, y };
  }
  return null;
}
function updateRaids(dt) {
  if (S.story.ch === 0) return; // 프롤로그 중에는 습격 없음 (튜토리얼 전투가 대신함)
  S.raidT -= dt;
  if (!G.raid && S.raidT <= 16) {
    const ts = raidTargets(); const ws = {}; ts.forEach((t, i) => ws[i] = t.w);
    const tg = ts[+wpick(ws)];
    const nb = SGRAPH[tg.sec].map(e => e.to).filter(j => S.sectors[j].owner === 'enemy' && j !== CORE_SECTOR);
    let ang, th, from = tg.sec;
    if (nb.length) { nb.sort((a, b) => S.sectors[b].threat - S.sectors[a].threat); from = nb[0]; const c = sectorCenter(nb[0]); ang = Math.atan2(c.y - tg.obj.y, c.x - tg.obj.x); th = S.sectors[nb[0]].threat; }
    else { ang = rand(0, TAU); th = 15 + minutes(); }
    let size = Math.min(95, Math.round(8 + minutes() * 0.8 + th * 0.18 + playerPower() * 0.35));
    if (S.story.ending === 'C') size = Math.round(size * 0.7);
    if (S.story.offensive) size = Math.round(size * 1.3);
    const where = tg.kind === 'fort' ? '이동 요새' : `${SECTORS[tg.sec].name} 거점`;
    G.raid = { tg, ang, th, size, spawned: 0, t: 0, from, where, orph: !!S.story.offensive };
    notify(`⚠ 습격 감지: ${where} — ${Math.round(S.raidT)}초 후 약 ${size}개체${G.raid.orph ? ' (ORPHEUS 공세)' : ''}`, 'warn');
    SFX.play('alarm');
  }
  if (G.raid) {
    const r = G.raid;
    if (S.raidT <= 0) {
      r.t += dt;
      const want = Math.min(r.size, Math.floor(r.t / 7 * r.size) + 1);
      while (r.spawned < want && G.enemies.length < ENEMY_CAP) {
        const p = raidSpawnPoint(r.tg, r.ang); r.spawned++;
        if (!p) continue;
        const type = wpick(compWeights(r.th, r.from));
        const e = spawnEnemy(type, p.x, p.y, r.th);
        if (e) { e.goal = r.tg.obj; if (r.orph) e.orph = true; }
      }
      if (r.spawned >= r.size || r.t > 12) {
        G.raid = null;
        S.raidT = (S.story.offensive ? 70 : Math.max(85, 150 - minutes() * 1.2)) + rand(0, 35);
      }
    }
  }
}

// ---------- 영토 · 거점 ----------
function checkSectorCleared(i) {
  const s = S.sectors[i];
  if (s.nests.some(n => n.alive)) return;
  if (s.owner === 'enemy') {
    s.owner = 'neutral'; s.cleared = true; s.threat = Math.min(s.threat, 20);
    logEvent(`${SECTORS[i].name}의 모든 군락을 제거했다. 거점 부지를 확보할 수 있다.`, 'good');
    storyHook('sectorCleared', i);
    saveGame(true);
  }
}
function buildOutpost(i) {
  const s = S.sectors[i];
  const cost = s.outpost && s.outpost.state === 'ruined' ? OUTPOST_REBUILD : OUTPOST_COST;
  if (s.nests.some(n => n.alive)) { notify('이 지역에는 아직 군락이 남아 있다.', 'warn'); return; }
  if (S.scrap < cost) { notify(`고철이 부족하다 (${cost} 필요)`, 'warn'); return; }
  S.scrap -= cost;
  s.outpost = { x: s.site.x, y: s.site.y, hp: OUTPOST_HP, state: 'active' };
  s.owner = 'player'; s.threat = Math.min(s.threat, 10);
  SFX.play('build'); G.navDirty = true;
  logEvent(`${SECTORS[i].name}에 고정 거점을 건설했다. 영토 확보!`, 'good');
  storyHook('outpost', i);
  saveGame(true);
}
function outpostDestroyed(i) {
  const s = S.sectors[i]; const o = s.outpost;
  o.state = 'ruined'; o.hp = 0; s.owner = 'enemy'; s.threat = Math.min(100, s.threat + 25); s.cleared = false;
  S.stats.outLost++;
  S.scrap = Math.max(0, S.scrap - 40);
  for (const st of S.structs) if (!st.wreck && d2(st.x, st.y, o.x, o.y) < 450 * 450 && st.home !== 'f') { st.wreck = true; st.hp = 0; }
  for (const r of S.colony.residents) if (r.home === i) { r.home = 'f'; r.state = 'injured'; r.injT = 60; r._x = S.fortress.x; r._y = S.fortress.y; }
  const a = rand(0, TAU), n = { x: o.x + Math.cos(a) * 320, y: o.y + Math.sin(a) * 320, hp: ENEMIES.nest.hp, alive: true, lvl: 1 };
  s.nests.push(n); spawnNestEntity(n, i);
  G.navDirty = true;
  logEvent(`${SECTORS[i].name} 거점이 함락되어 폐허가 되었다. 영토 상실, 주민은 요새로 후퇴했다.`, 'bad');
  addFx('boom', o.x, o.y, 160);
  saveGame(true);
}

// ---------- 거점 네트워크: 귀환 · 빠른 이동 ----------
// 안전 거점 목록 (요새 + 가동 중인 거점)
function safeNodes() {
  const f = S.fortress, n = [{ kind: 'fort', x: f.x, y: f.y + FORT_HH + 60, name: '이동 요새', sec: sectorAt(f.x, f.y) }];
  S.sectors.forEach((s, i) => { if (s.outpost && s.outpost.state === 'active') n.push({ kind: 'outpost', i, x: s.outpost.x, y: s.outpost.y + 100, name: SECTORS[i].name + ' 거점', sec: i, o: s.outpost }); });
  return n;
}
// 아군 영토(또는 요새가 있는 영토)를 따라 이어져 있는가
function nodesConnected(a, b) {
  if (S.story.ending === 'B') return true; // 재구축: 공명망으로 모든 거점 연결
  const fs = sectorAt(S.fortress.x, S.fortress.y);
  const ok = i => S.sectors[i].owner === 'player' || i === fs;
  if (!ok(a.sec) || !ok(b.sec)) return false;
  const seen = new Set([a.sec]), q = [a.sec];
  while (q.length) { const u = q.shift(); if (u === b.sec) return true; for (const e of SGRAPH[u]) if (!seen.has(e.to) && ok(e.to)) { seen.add(e.to); q.push(e.to); } }
  return false;
}
function nodeBlocked(n) {
  if (n.kind === 'outpost' && n.o._hitT && G.t - n.o._hitT < 8) return '공격받는 중';
  if (n.kind === 'fort' && S.fortress.crippled > 0) return '요새 기능 저하';
  const P = S.player;
  if (nearestEnemy(n.x, n.y, 300, e => !e.still)) return '주변에 적';
  return null;
}
function travelTo(n) {
  const P = S.player;
  P.x = n.x; P.y = n.y; P._iframe = 1.5; G.cam.x = P.x; G.cam.y = P.y; G.flash = 0.6;
  addFx('ring', P.x, P.y, 80, '#7fe0ff'); SFX.play('build');
  notify(`${n.name}(으)로 이동했다.`, 'good');
}
function nearestSafeNode(x, y) {
  let best = null, bd = Infinity;
  for (const n of safeNodes()) { const d = d2(x, y, n.x, n.y); if (d < bd) { bd = d; best = n; } }
  return best;
}

// ---------- 패배: 영구적 세계 변화 ----------
function playerDowned() {
  const p = S.player, si = sectorAt(p.x, p.y), sec = S.sectors[si];
  if (S.player.traits.phoenix && S.phoenixT <= 0) {
    S.phoenixT = 120; p.hp = G.ps.maxhp * 0.6; p._iframe = 2;
    addFx('nova', p.x, p.y, 220, '#ffb347'); notify('불사의 맹세 발동!', 'good'); return;
  }
  if ((p._reviveT || 0) > 0) { p._reviveT = 0; p.hp = G.ps.maxhp * 0.5; p._iframe = 2; addFx('nova', p.x, p.y, 160, '#ff5a7a'); notify('긴급 소생 주사 발동 — 그 자리에서 일어났다!', 'good'); return; }
  const dropN = S.inv ? onDownedLoot(p.x, p.y) : 0;
  if (G.dg) { const en = dungeonPoi(G.dg.id); G.dgExitReq = 'down'; p.x = en.x; p.y = en.y + 90; } // 던전: 입구 기준으로 처리하고 프레임 끝에 귀환
  S.stats.deaths++;
  const lost = Math.floor(S.scrap * 0.25);
  S.scrap -= lost;
  sec.threat = Math.min(100, sec.threat + 10);
  let near = null, nd = 1e12;
  for (const s of S.sectors) for (const n of s.nests) if (n.alive) { const d = d2(n.x, n.y, p.x, p.y); if (d < nd) { nd = d; near = n; } }
  if (near && nd < 2000 * 2000) { near.lvl = Math.min(5, (near.lvl || 0) + 1); near.hp = ENEMIES.nest.hp * (1 + near.lvl * 0.25); const e = G.enemies.find(x => x.ref === near); if (e) { e.maxhp = near.hp; e.hp = near.hp; } }
  const node = nearestSafeNode(p.x, p.y);
  logEvent(`지휘관 전투 불능 — 고철 ${lost} 손실, ${SECTORS[si].name} 위협 상승${near ? ', 인근 군락 강화' : ''}${dropN ? `, 미반출 전리품 ${dropN}개를 쓰러진 자리에 남김(20분 안에 회수)` : ''}. 장착 장비 내구도 -25. ${node.name}(으)로 후송.`, 'bad');
  p._down = 3.2; p.hp = 0; p._respawn = node;
  G.flash = 1; G.channel = null;
  saveGame(true);
}
function respawnPlayer() {
  const p = S.player, n = p._respawn || nearestSafeNode(p.x, p.y);
  p.x = n.x; p.y = n.y; p.hp = G.ps.maxhp; p._down = 0; p._iframe = 2.5; p._respawn = null;
  for (const e of G.enemies) if (!e.still && e.type !== 'boss' && !e.guard && d2(e.x, e.y, p.x, p.y) < 300 * 300) { const a = Math.atan2(e.y - p.y, e.x - p.x); e.x += Math.cos(a) * 220; e.y += Math.sin(a) * 220; }
}
function fortressDown() {
  const f = S.fortress;
  S.stats.fortDown++;
  let n = 0;
  for (const s of S.structs) if (s.home === 'f' && !s.wreck) { s.wreck = true; s.hp = 0; n++; }
  f.hp = fortMaxHp() * 0.25; f.crippled = 120; f.route = []; f.tx = f.ty = null;
  S.sectors.forEach(s => { if (s.owner === 'enemy') s.threat = Math.min(100, s.threat + 5); });
  for (const e of G.enemies) if (!e.still && e.type !== 'boss' && d2(e.x, e.y, f.x, f.y) < 420 * 420) { const a = Math.atan2(e.y - f.y, e.x - f.x); e.x += Math.cos(a) * 260; e.y += Math.sin(a) * 260; hurtEnemy(e, 60, 'bolt', 'f'); }
  addFx('nova', f.x, f.y, 420, '#7fe0ff');
  logEvent(`이동 요새 심각한 피해! 장착 시설 ${n}기 작동 불능, 120초간 기능 저하. 수리가 필요하다.`, 'bad');
  saveGame(true);
}
function fortMaxHp() { return Math.round((FORT_BASE_HP + 800 * (S.fortress.up.armor || 0) + (S.relics.includes('ancientplate') ? 500 : 0)) * (RS('fortdrive') ? 1.15 : 1)); }
function fortSlotCount() { return 6 + (S.fortress.up.slots ? 2 : 0); }
function activeOutposts() { let n = 0; for (const s of S.sectors) if (s.outpost && s.outpost.state === 'active') n++; return n; }
function fieldLimit() { return Infinity; } // 야전 시설(포탑) 개수 제한 없음 — 고철과 동력이 실질적 제한
function wallLimit() { return Infinity; } // 방벽 개수 제한 없음 — 고철이 실질적 제한
function fieldCount() { return S.structs.filter(s => s.home !== 'f' && STRUCTS[s.type].cat !== 'wall' && !s.temp).length; }
function wallCount() { return S.structs.filter(s => STRUCTS[s.type].cat === 'wall').length; }
function tempCount() { return S.structs.filter(s => s.temp).length; }

// ---------- 요새: 이동 · 정박 ----------
function orderFortress(x, y) {
  const f = S.fortress;
  const r = routeBetween(f.x, f.y, x, y, true);
  if (!r) { notify('요새가 갈 수 있는 경로가 없다 (산맥·균열로 막힘).', 'warn'); return false; }
  f.route = r.map(p => ({ x: clamp(p.x, 200, WORLD - 200), y: clamp(p.y, 200, WORLD - 200) }));
  f.tx = x; f.ty = y;
  return true;
}
const fortDocked = () => !S.fortress.route.length;
function updateFortress(dt) {
  const f = S.fortress;
  if (f.route.length) {
    const sp = 48 * (1 + 0.35 * (f.up.engine || 0)) * (f.crippled > 0 ? 0.5 : 1) * (RS('fortdrive') ? 1.3 : 1);
    const t = f.route[0], dx = t.x - f.x, dy = t.y - f.y, l = Math.hypot(dx, dy);
    if (l < 6) { f.route.shift(); if (!f.route.length) { f.tx = f.ty = null; notify(`요새가 ${SECTORS[sectorAt(f.x, f.y)].name}에 정박했다.`, 'good'); G.navDirty = true; storyHook('fortArrive', sectorAt(f.x, f.y)); saveGame(true); } }
    else {
      f.x += dx / l * Math.min(l, sp * dt); f.y += dy / l * Math.min(l, sp * dt);
      G.fortMoveT = (G.fortMoveT || 0) - dt; if (G.fortMoveT <= 0) { G.fortMoveT = 1; G.navDirty = true; }
      if (Math.random() < 0.3) G.fx.push({ k: 'dust', x: f.x + rand(-110, 110), y: f.y + 95, t: 1, t0: 1, r: rand(6, 14) });
    }
  }
  if (Math.random() < dt * 6) { const n = 2 + (f.up.engine || 0); const i = randi(0, n - 1); G.fx.push({ k: 'smoke', x: f.x + (i - (n - 1) / 2) * 24, y: f.y + 78, vx: rand(-10, 10), vy: rand(-40, -20), t: 2, t0: 2, r: rand(8, 14), col: 'rgba(70,65,60,0.5)' }); }
  // 정박 효과: 자동 수리 3배, 주변 플레이어 회복
  const dock = fortDocked();
  const crew = colonyRepairBonus();
  if (f.hp > 0) f.hp = Math.min(fortMaxHp(), f.hp + (1 + crew) * (dock ? 3 : 1) * dt);
  if (f.up.aegis) f.shield = Math.min(600, (f.shield || 0) + 25 * dt);
  f.crippled = Math.max(0, f.crippled - dt);
  const P = S.player;
  if (dock && !P._down && d2(P.x, P.y, f.x, f.y) < 350 * 350) P.hp = Math.min(G.ps.maxhp, P.hp + 6 * dt);
  for (const s of S.sectors) { const o = s.outpost; if (o && o.state === 'active' && !P._down && d2(P.x, P.y, o.x, o.y) < 250 * 250) P.hp = Math.min(G.ps.maxhp, P.hp + 4 * dt); }
}
