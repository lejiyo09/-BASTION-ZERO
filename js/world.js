'use strict';
// ============================================================
// 세계 — 영속 상태(S), 하나의 연속 월드 생성, 안개, 경로, 시뮬레이션, 습격, 저장/로드(v1→v2 변환)
// ============================================================
let S = null;    // 저장되는 영속 세계 상태
const G = {      // 실행 중에만 존재하는 상태
  t: 0, enemies: [], projs: [], pickups: [], fx: [], bolts: [], texts: [], patches: [], clouds: [], tele: [], mines: [], drones: [], zones: [], thrown: [], lures: [], tethers: [],
  eGrid: new Grid(PHYS, 96), sGrid: new Grid(PHYS, 128), tmp: [], tmp2: [], tmp3: [],
  lava: [], haz: [], decor: [], landmarks: [], poi: [], timeScale: 1, paused: true, raid: null, simT: 0, saveT: 0, shake: 0,
  cam: { x: 0, y: 0, z: 1 }, ps: null, beacon: null, build: null, panel: null, channel: null,
  boss: null, guardian: null, msgs: [], intel: [], flash: 0, events: [], navDirty: true,
};

// 영토 번호. 처음 닿는 영토는 이 자리에서 아틀라스로 만들어진다 (지연 생성 — js/openworld.js)
const sectorAt = (x, y) => { const i = clamp((y / SECT) | 0, 0, GH - 1) * GW + clamp((x / SECT) | 0, 0, GW - 1); if (SECTORS[i] === undefined || (S && S.sectors && S.sectors[i] === undefined)) ensureSector(i); return i; };
const sectorIdx = (x, y) => clamp((y / SECT) | 0, 0, GH - 1) * GW + clamp((x / SECT) | 0, 0, GW - 1); // 만들지 않고 번호만
const sectorCenter = i => ({ x: (i % GW) * SECT + SECT / 2, y: ((i / GW) | 0) * SECT + SECT / 2 });
const sectorOrigin = i => ({ x: (i % GW) * SECT, y: ((i / GW) | 0) * SECT });
const neighbors = i => { const gx = i % GW, gy = (i / GW) | 0, r = []; if (gx > 0) r.push(i - 1); if (gx < GW - 1) r.push(i + 1); if (gy > 0) r.push(i - GW); if (gy < GH - 1) r.push(i + GW); for (const j of r) if (SECTORS[j] === undefined || (S && S.sectors && S.sectors[j] === undefined)) ensureSector(j); return r; };
const minutes = () => S.time / 60;
// 플레이어의 '세계 위치' — 건물 안에 있으면 들어간 입구
const pWorld = () => (G.ib ? G.ib.back : G.up ? G.up.back : S.player);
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
  const dl = ddEventLine(); if (dl) return dl;
  if (G.events.length) return G.events[G.events.length - 1];
  if (S.pace && S.pace.grace > 0 && S.story.ch >= 1) return { key: 'grace', text: `초반 유예 — 기지 습격까지 약 ${Math.ceil((S.pace.grace + RAID_WARN + 10) / 60)}분 · 탐험하고 장비를 모아라`, x: S.fortress.x, y: S.fortress.y };
  return null;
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
  if (typeof siteFix === 'function') siteFix(i, s); // 궤도선 · 물 위 거점 자리 고치기 (난수 소비 순서는 그대로)
  return s;
}

// ---------- 새 세계 ----------
function newWorld(startWeapon) {
  const seed = (Math.random() * 1e9) | 0, rng = mulberry32(seed);
  const sectors = makeSecStore(); for (let li = 0; li < LGN * LGN; li++) { const i = LIi(li); sectors.put(i, genSector(i, rng, SECTORS[i])); } // 레거시 블록 (이전과 같은 난수열)
  const c = sectorCenter(START_SECTOR);
  S = {
    v: SAVE_VERSION, seed, time: 0, scrap: 140,
    player: { x: c.x, y: c.y + FORT_HH + 50, hp: 100, weapons: [{ id: startWeapon, lv: 1, evo: false }], passives: {}, traits: {} },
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
  initStory(true); initColony(); civNormalize(); vehNormalize(true); deepNormalize(); G.carrierRide = false; industryNormalize(); commandNormalize(); merchantNormalize(); wevNormalize(); railNormalize(); railOccNormalize(); dungeonNormalize(); invNormalize(); craftNormalize(); growthNormalize();
  S.log.unshift({ t: 0, text: '바스티온 제로가 착륙 지점에서 정지 상태로 깨어났다.', kind: 'info' });
}

function addStruct(type, x, y, home, slot) {
  const d = STRUCTS[type];
  const s = { id: S.nextId++, type, x, y, hp: d.hp, lv: 1, mod: null, wreck: false, home, slot: slot ?? -1 };
  if (S.research) { s.lv = rStructLv(type); s.hp = structMaxHp(s); } // 연구로 얻은 구조 등급은 새 시설에도 그대로
  S.structs.push(s); G.navDirty = true; return s;
}
function structMaxHp(s) {
  const d = STRUCTS[s.type];
  let h = d.hp * (1 + 0.35 * (s.lv - 1)) * (G.ps ? G.ps.shp : 1);
  if (s.mod === 'reinforce') h *= 2;
  if (s.home !== 'f' && typeof terrHpMul === 'function') h *= terrHpMul(s);
  if (d.cat === 'wall') h *= (1 + 0.2 * (S.fortress.up.wallwork || 0) + 0.1 * (S.fortress.up.command || 0)) * (RS('wallres') ? 1.25 : 1) * (PK('highland') ? 1.1 : 1);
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
// 중앙 25개 영토는 이전 버전과 같은 난수 순서로 만들어 위치가 그대로 유지된다. 바깥 영토는 별도 난수열.
function genPOI() {
  const rng = mulberry32(S.seed ^ 0x2c1b3c6d);
  const poi = [];
  const secPOI = (m, i, rng) => {
    const c = sectorCenter(i);
    if (m.landmark && m.landmark !== 'none' && !m.relay) poi.push({ k: 'landmark', id: m.landmark, sec: i, x: c.x + (rng() - 0.5) * 300, y: c.y - 520, r: 120 });
    if (m.relay) poi.push({ k: 'relay', id: m.relay, sec: i, x: c.x, y: c.y, r: 150 });
    if (m.tunnel) { const o = sectorOrigin(i); poi.push({ k: 'tunnel', id: m.tunnel, sec: i, x: o.x + 300 + rng() * 1400, y: o.y + 1550 + rng() * 200, r: 90 }); }
  };
  for (const i of CORE_IDX) secPOI(SECTORS[i], i, rng);
  const st = sectorOrigin(START_SECTOR);
  poi.push({ k: 'scanner', sec: START_SECTOR, x: st.x + 1620, y: st.y + 520, r: 80 });
  for (const ls of LOCAL_STORIES) ls.recs.forEach((rec, j) => {
    const o = sectorOrigin(rec.sec);
    poi.push({ k: 'record', id: ls.id + ':' + j, story: ls.id, idx: j, sec: rec.sec, x: o.x + 350 + rng() * 1300, y: o.y + 350 + rng() * 1300, r: 70 });
  });
  genDungeonPOI(poi);
  genLinkPOI(poi);
  genUnderpassPOI(poi);
  genTerrPOI(poi);
  forSectors((m, i) => { if (m.outer) secPOI(m, i, mulberry32((S.seed ^ Math.imul(SKEY(i) + 1, 0x9e3779b1)) >>> 0)); });
  G.poi = poi;
}
function genTerrain() {
  OBST.circles.length = 0; OBST.rects.length = 0;
  G.haz = []; G.lava = []; G.decor = []; G.landmarks = [];
  G.hazGrid = new Grid(WORLD, 500); G.decorGrid = new Grid(WORLD, 500);
  genPOI();
  const rng = mulberry32(S.seed ^ 0x5f3759df);
  // 피해야 할 영역(정적 POI + 현재 상태의 오브젝트: 제거만 하므로 안정적). 격자에 넣어 빠르게 검사한다.
  // 중앙 영역은 이전 버전과 같은 결과가 나오도록 중앙 영역의 것만으로 검사한다.
  const isCore = i => SECTORS[i] && SECTORS[i].c25 !== undefined;
  const AV = new Grid(WORLD, 500), AVC = new Grid(WORLD, 500);
  const av = (x, y, r, core) => { const o = { x, y, r }; AV.add(o); if (core) AVC.add(o); };
  for (const p of G.poi) av(p.x, p.y, p.r + 60, isCore(p.sec) && p.k !== 'bldg');
  S.sectors.forEach((s, i) => {
    if (!SECTORS[i].legacy) return; // 레거시 블록만 (새 세계 영토는 openworld.js 가 따로 만든다)
    const k = isCore(i);
    av(s.site.x, s.site.y, 280, k);
    s.nests.forEach(n => av(n.x, n.y, 200, k));
    s.caches.forEach(c => av(c.x, c.y, 110, k));
    if (s.survivor) av(s.survivor.x, s.survivor.y, 110, k);
    if (s.outpost) av(s.outpost.x, s.outpost.y, 200, k);
    if (SECTORS[i].lair || SECTORS[i].start || SECTORS[i].relay) { const c = sectorCenter(i); av(c.x, c.y, 520, k); }
  });
  for (const s of S.structs) if (s.home !== 'f') av(s.x, s.y, 60, true);
  av(S.fortress.x, S.fortress.y, 300, true);
  for (const r of S.story && S.story.extraCaches || []) av(r.x, r.y, 110, true);
  const tq = [];
  const blockedIn = (grid) => (x, y, r) => { for (const a of grid.query(x, y, r + 560, tq)) if (d2(x, y, a.x, a.y) < (a.r + r) ** 2) return true; return false; };
  const blocked = blockedIn(AV), blockedCore = blockedIn(AVC);
  // 배치 검사용 장애물 격자 (원·사각형·위험 지대)
  const PG = new Grid(WORLD, 400), pq = [];
  const circ = (x, y, r, k) => { const o = addCircleObs(x, y, r, k); PG.add(o); return o; };
  const rect = (x, y, w, h, k) => { const o = addRectObs(x, y, w, h, k); PG.add(o); return o; };
  // 1) 산맥
  for (const [a, b, passes] of RIDGES) {
    const lo = Math.min(a, b), hi = Math.max(a, b), o = sectorOrigin(lo), vert = hi === lo + 1;
    const passPts = (passes || []).map(off => boundaryPoint(a, b, off));
    for (let t = -40; t <= SECT + 40; t += 92) {
      const across = (rng() - 0.5) * 90, r = 72 + rng() * 48;
      const x = vert ? o.x + SECT + across : o.x + t, y = vert ? o.y + t : o.y + SECT + across;
      if (passPts.some(p => d2(x, y, p.x, p.y) < 230 * 230)) continue;
      circ(x, y, r, 'ridge');
    }
  }
  // 2) 심연 균열 (핵 주변 고리). 세 방향의 봉인 구간은 중계 장치 3개 복구 후 열린다
  const nC = Math.round(TAU * CHASM_R / 105);
  for (let k = 0; k < nC; k++) {
    const a = k / nC * TAU, x = CORE_C.x + Math.cos(a) * CHASM_R, y = CORE_C.y + Math.sin(a) * CHASM_R;
    const o = circ(x, y, 82 + rng() * 22, 'chasm');
    for (const g in CHASM_GAPS) if (Math.abs(angDiff(a, CHASM_GAPS[g])) < 0.15) { o.seal = g; o.off = !!(S.story && S.story.coreOpen); }
  }
  // 3) 생물군계별 장애물 + 위험 지대 (중앙 25개 → 이전과 같은 난수열, 바깥 → 영토별 난수열)
  const biomeSector = (m, i, rng, blk) => {
    const o = sectorOrigin(i);
    const fits = (x, y, r, pad) => {
      if (blk(x, y, r + pad)) return false;
      if (m.core && d2(x, y, CORE_C.x, CORE_C.y) < (CHASM_R + 180) ** 2) return false;
      for (const c of PG.query(x, y, r + pad + 220, pq)) {
        if (c.k) { if (d2(x, y, c.x, c.y) < (c.r + r + pad) ** 2) return false; }
        else if (c.c) { if (d2(x, y, c.x, c.y) < (c.r + r + pad) ** 2) return false; }
        else if (Math.abs(x - c.x) < c.w / 2 + r + pad && Math.abs(y - c.y) < c.h / 2 + r + pad) return false;
      }
      return true;
    };
    const place = (n, rmin, rmax, pad, fn) => {
      for (let k = 0; k < n; k++) for (let tries = 0; tries < 25; tries++) {
        const r = rmin + rng() * (rmax - rmin), x = o.x + 140 + rng() * (SECT - 280), y = o.y + 140 + rng() * (SECT - 280);
        if (!fits(x, y, r, pad)) continue;
        fn(x, y, r); break;
      }
    };
    place.at = (x, y, r, pad, fn) => { if (fits(x, y, r, pad)) fn(x, y, r); };
    const hz = (k) => (x, y, r) => { const h = { x, y, r, k, ph: rng() * TAU, seed: (rng() * 1e9) | 0 }; G.haz.push(h); G.hazGrid.add(h); PG.add(h); if (k === 'lava') G.lava.push(h); };
    const far = m.ring >= 3 ? 1 : 0;
    if (isNewTerr(i)) { genTerrSector(m, i, rng, place, hz, circ); return; }
    switch (m.biome) {
      case 'volcano':
        place(m.start ? 1 : 3 + Math.floor(rng() * 3) + far, 60, 170, 50, hz('lava'));
        place(m.start ? 2 : 6, 38, 66, 70, (x, y, r) => circ(x, y, r, 'rock'));
        break;
      case 'snow':
        place(3 + far, 90, 190, 50, hz('ice'));
        place(9, 34, 62, 80, (x, y, r) => circ(x, y, r, 'spire'));
        break;
      case 'forest':
        place(3 + far, 90, 170, 50, hz('bog'));
        place(30, 24, 40, 55, (x, y, r) => circ(x, y, r, 'tree'));
        break;
      case 'city':
        place(m.outer ? 7 : 10, 60, 120, 90, (x, y, r) => { const w = r * 2 * (0.8 + rng() * 0.8), h = r * 2 * (0.8 + rng() * 0.8); const ob = rect(x, y, w, h, 'bldg'); ob.v = (rng() * 4) | 0; ob.hgt = 20 + rng() * 40; });
        place(4, 30, 50, 60, (x, y, r) => circ(x, y, r, 'rubble'));
        break;
      case 'abyss':
        place(6, 40, 70, 80, (x, y, r) => circ(x, y, r, 'crystal'));
        break;
    }
  };
  for (const i of CORE_IDX) biomeSector(SECTORS[i], i, rng, blockedCore);
  // 3.5) 진입 가능한 건물 (위치는 처음 정해진 뒤 저장되어 고정). 중앙은 기존 지형 사이에, 바깥은 지형보다 먼저 자리를 잡는다
  const freeAt = (x, y, w, h) => {
    const R = Math.max(w, h) / 2 + 30;
    if (blocked(x, y, R) || blocked(x, y + h / 2 + 50, 60)) return false;
    for (const c of PG.query(x, y, R + 240, pq)) {
      if (c.c || c.k) { const nx = clamp(c.x, x - w / 2 - 30, x + w / 2 + 30), ny = clamp(c.y, y - h / 2 - 30, y + h / 2 + 90); if (d2(nx, ny, c.x, c.y) < c.r * c.r) return false; }
      else if (Math.abs(x - c.x) < (w + c.w) / 2 + 60 && Math.abs(y - c.y) < (h + c.h) / 2 + 60) return false;
    }
    if (m_coreChasm(x, y, R)) return false;
    return true;
  };
  const m_coreChasm = (x, y, R) => d2(x, y, CORE_C.x, CORE_C.y) < (CHASM_R + 260 + R) ** 2;
  genLinksTerrain({ avoid: (x, y, r) => av(x, y, r, false), blocked, circ });
  genBuildings({ free: freeAt, rect, avoid: (x, y, r) => av(x, y, r, false) });
  forSectors((m, i) => { if (m.outer) biomeSector(m, i, mulberry32((S.seed ^ Math.imul(SKEY(i) + 7, 0x85ebca6b)) >>> 0), blocked); });
  // 4) 랜드마크 (거대한 실루엣 + 충돌)
  //    길 위에 선 것(세계마다 10곳쯤)은 길 옆 빈 자리로 옮긴다 — 도로 · 궤도를 막지 않게
  const lineD = (x, y) => { let m = 1e9; for (const L of G.roads.concat(G.rails.map(r => r.pts))) for (let i = 1; i < L.length; i++) if (Math.abs(L[i].x - x) < 1500 && Math.abs(L[i].y - y) < 1500) m = Math.min(m, segD2(x, y, L[i - 1], L[i])); return Math.sqrt(m); };
  const lmMove = p => {
    if (lineD(p.x, p.y) > ROAD_W / 2 + 110) return; const o = sectorOrigin(p.sec);
    for (const gap of [130, 75]) for (let r = 180; r <= 1300; r += 60) for (let k = 0; k < 20; k++) {
      const a = k / 20 * TAU, x = p.x + Math.cos(a) * r, y = p.y + Math.sin(a) * r; if (x < o.x + 160 || y < o.y + 160 || x > o.x + SECT - 160 || y > o.y + SECT - 160 || lineD(x, y) < ROAD_W / 2 + 160) continue;
      if (AV.query(x, y, 720, tq).some(q => (q.x !== p.x || q.y !== p.y) && !(q.r === ROAD_W / 2 + 50 || q.r === RAIL_W / 2 + 40) && d2(x, y, q.x, q.y) < (q.r + gap) ** 2)) continue;
      if (PG.query(x, y, 440, pq).some(c => c.c || c.k ? d2(x, y, c.x, c.y) < (c.r + gap) ** 2 : Math.abs(x - c.x) < c.w / 2 + gap && Math.abs(y - c.y) < c.h / 2 + gap)) continue;
      if ((S.bases || []).some(q => d2(x, y, q.x, q.y) < 320 * 320)) continue;
      p.x = x; p.y = y; return;
    }
  };
  for (const p of G.poi) if (p.k === 'landmark') { lmMove(p); G.landmarks.push(p); circ(p.x, p.y, 70, 'landmark').lm = p.id; }
  // 5) 비충돌 장식 (중앙 영역 원점 기준 210 격자 — 이전 버전과 같은 배치)
  const D0 = -Math.ceil(CORE_OX / 210) * 210;
  for (let gx = D0; gx < LEGW - CORE_OX; gx += 210) for (let gy = D0; gy < LEGW - CORE_OX; gy += 210) {
    if (hash2(gx * 7 + S.seed % 1000, gy * 13) > 0.3) continue;
    const x = CORE_OXX + gx + hash2(gx, gy + 1) * 190, y = CORE_OXY + gy + hash2(gx + 1, gy) * 190;
    if (x < LOX || y < LOY || x >= LOX + LEGW || y >= LOY + LEGW) continue;
    if (blocked(x, y, -40)) continue;
    const d = { x, y, b: biomeAt(x, y), k: Math.floor(hash2(gx + 3, gy + 5) * 4), rot: hash2(gx, gy) * TAU };
    G.decor.push(d); G.decorGrid.add(d);
  }
  for (const c of OBST.circles) c.seed = (hash2(c.x | 0, c.y | 0) * 1e9) | 0;
  if (typeof owReset === 'function') owReset(); // 새 세계 영토 지형은 플레이어 주변만 스트리밍
  { const [ox, oy] = navWinFor(pWorld().x, pWorld().y); NWX = ox; NWY = oy; }
  bakeStatic();
  buildSectorGraph();
  G.mapBase = null; // 지도 지형층 다시 굽기
}
function hazAt(x, y, pad = 0) {
  if (!G.hazGrid) return null;
  for (const h of G.hazGrid.query(x, y, 200 + pad, G.tmpHz || (G.tmpHz = []))) { const r = h.r * 0.85 + pad; if (Math.abs(x - h.x) < r && Math.abs(y - h.y) < r && d2(x, y, h.x, h.y) < r * r) return h; }
  return null;
}
function inLava(x, y, pad = 0) { const h = hazAt(x, y, pad); return !!h && h.k === 'lava'; }
function openChasm() {
  for (const c of OBST.circles) if (c.seal) c.off = true;
  bakeStatic(); buildSectorGraph();
}

// ---------- 영토 연결 그래프 (고개 · 터널 · 균열 통로) ----------
// 레거시 블록 안 연결은 산맥 · 고개 · 균열 · 터널 규칙(이전과 같음)으로 미리 만든다.
// 새 세계 영토는 처음 물어볼 때 계산한다: 두 영토가 모두 바다가 아니고 경계 위에 육지 통로가 있으면 연결.
const SGC = new Map(), LEGE = new Map();
const SGRAPH = new Proxy({}, { get(t, k) { const i = +k; return Number.isInteger(i) ? sgEdges(i) : t[k]; } });
function sgEdges(i) {
  let e = SGC.get(i); if (e) return e;
  ensureMeta(i); // 경로 계산은 메타만 쓴다 (영토 상태는 만들지 않는다)
  const m = SECTORS[i]; e = m.legacy ? (LEGE.get(i) || []).slice() : [];
  if (!m.sea) for (const j of metaNeighbors(i)) {
    const mj = SECTORS[j]; if (mj.sea || (m.legacy && mj.legacy)) continue;
    const ci = sectorCenter(i), cj = sectorCenter(j);
    for (const off of [0, -500, 500, -850, 850]) { const p = boundaryPoint(i, j, off); if (!ATLAS.water(p.x, p.y) && !ATLAS.water(p.x + (ci.x - p.x) * 0.25, p.y + (ci.y - p.y) * 0.25) && !ATLAS.water(p.x + (cj.x - p.x) * 0.25, p.y + (cj.y - p.y) * 0.25)) { e.push({ to: j, p }); break; } }
  }
  for (const q of seaEdgesFrom(i)) e.push(q); // 항구: 여객 항로로 건너편 항구까지 (배 탑승)
  SGC.set(i, e); return e;
}
// ---------- 대륙 · 섬 구분 (바다 건너 안내용) ----------
// 4000 단위 격자에서 육지 칸을 이어 붙여 번호를 매긴다 (처음 한 번, 약 6만 칸).
const LM_R = 4000; let LM_ID = null, LM_N = 0;
function landId(x, y) {
  const N = Math.ceil(WORLD / LM_R);
  if (!LM_ID) {
    LM_ID = new Int32Array(N * N).fill(-1); const dry = new Uint8Array(N * N);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) dry[j * N + i] = ATLAS.water(i * LM_R + LM_R / 2, j * LM_R + LM_R / 2) ? 0 : 1;
    const st = [];
    for (let k = 0; k < N * N; k++) {
      if (!dry[k] || LM_ID[k] >= 0) continue; const id = LM_N++; LM_ID[k] = id; st.push(k);
      while (st.length) { const q = st.pop(), qi = q % N, qj = (q / N) | 0;
        for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const ni = qi + di, nj = qj + dj; if (ni < 0 || nj < 0 || ni >= N || nj >= N) continue; const n = nj * N + ni; if (dry[n] && LM_ID[n] < 0) { LM_ID[n] = id; st.push(n); } } }
    }
  }
  const ci = clamp((x / LM_R) | 0, 0, N - 1), cj = clamp((y / LM_R) | 0, 0, N - 1);
  if (LM_ID[cj * N + ci] >= 0) return LM_ID[cj * N + ci];
  for (let r = 1; r <= 2; r++) for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) { const ni = ci + di, nj = cj + dj; if (ni < 0 || nj < 0 || ni >= N || nj >= N) continue; const v = LM_ID[nj * N + ni]; if (v >= 0) return v; }
  return -1;
}
// 다른 대륙 · 섬의 목표: 출발지와 같은 땅의 항구 → (여객 항로) → … → 목표와 같은 땅의 항구 → 목표.
// 항구 사이 계획은 작은 그래프(다익스트라), 첫 항구까지는 육지 경로로 잇는다. 갈 수 있는 항구가 없으면 null.
function seaPlan(x0, y0, x1, y1) {
  const a = landId(x0, y0), b = landId(x1, y1); if (a < 0 || b < 0 || a === b) return null;
  seaEdgesFrom(-1); if (!SEA_EDGES || !SEA_EDGES.size) return null;
  const nodes = new Map(); // key: 도시 영토 → { lm, p(부두), edges }
  for (const [sa, list] of SEA_EDGES) for (const e of list) { if (!nodes.has(sa)) nodes.set(sa, { lm: e.fromLm, p: e.p, edges: [] }); nodes.get(sa).edges.push(e); }
  const dist_ = new Map(), prev = new Map(), done = new Set(), q = [];
  for (const [k, n] of nodes) if (n.lm === a) { const d = Math.hypot(n.p.x - x0, n.p.y - y0) * 1.3; dist_.set(k, d); q.push(k); }
  let best = null, bestD = Infinity;
  while (q.length) {
    q.sort((u, v) => dist_.get(v) - dist_.get(u)); const u = q.pop(); if (done.has(u)) continue; done.add(u);
    const n = nodes.get(u), du = dist_.get(u);
    for (const e of n.edges) {
      const to = nodes.get(e.to), lmTo = e.toLm;
      const c = du + e.cost;
      if (lmTo === b) { const tot = c + Math.hypot(e.exit.x - x1, e.exit.y - y1) * 1.3; if (tot < bestD) { bestD = tot; best = { u, e }; } }
      if (to && c < (dist_.has(e.to) ? dist_.get(e.to) : Infinity)) { dist_.set(e.to, c); prev.set(e.to, { from: u, e }); q.push(e.to); }
    }
  }
  if (!best) return null;
  const legs = [best.e]; for (let v = best.u; prev.has(v); v = prev.get(v).from) legs.unshift(prev.get(v).e);
  return legs;
}
// 바다 계획 → 안내 경유점: (첫 항구까지 육지 경로) + 항구마다 [승선 부두, 도착 부두] + 목표
function seaRoute(x0, y0, x1, y1, legs) {
  const e0 = legs[0], land = routeBetween(x0, y0, e0.p.x, e0.p.y, false, 3000, true) || [{ x: e0.p.x, y: e0.p.y }];
  const pts = land.slice(0, -1);
  for (const e of legs) { pts.push({ x: e.p.x, y: e.p.y, sea: e.sea }); pts.push({ x: e.exit.x, y: e.exit.y, seaExit: e.sea }); }
  pts.push({ x: x1, y: y1 }); return pts;
}
// 항로 간선: 사람이 탈 수 있는 배(화물 전용 제외)가 다니는 항로의 두 항구를 잇는다.
// 출발점 p = 출발 항구 부두 끝(승선 지점), exit = 도착 항구 부두 끝. 비용 = 항로 거리 + 대기 4000.
let SEA_EDGES = null;
function seaEdgesFrom(i) {
  if (typeof civLayout !== 'function' || !ATLAS.SEAWAYS) return [];
  if (!SEA_EDGES) {
    SEA_EDGES = new Map();
    const pier = id => { const c = ATLAS.CITIES.find(q => q.id === id); if (!c) return null; const L = civLayout(c); return L && L.pierEnd ? { c, x: L.pierEnd.x, y: L.pierEnd.y } : null; };
    for (const W of ATLAS.SEAWAYS) {
      if (!W.kinds.some(k => k !== 'cargo')) continue;
      for (let a = 0; a < W.stops.length; a++) for (let b = 0; b < W.stops.length; b++) {
        if (a === b) continue;
        const A = pier(W.stops[a].id), B = pier(W.stops[b].id); if (!A || !B) continue;
        const sa = sectorIdx(A.c.x, A.c.y), sb = sectorIdx(B.c.x, B.c.y); if (sa === sb) continue;
        const len = Math.abs(W.at[b] - W.at[a]);
        if (!SEA_EDGES.has(sa)) SEA_EDGES.set(sa, []);
        const list = SEA_EDGES.get(sa), old = list.find(q => q.to === sb);
        if (old && old.cost <= len + 4000) continue;
        if (old) list.splice(list.indexOf(old), 1);
        list.push({ to: sb, p: { x: A.x, y: A.y }, exit: { x: B.x, y: B.y }, sea: { line: W.name, from: A.c.name, to: B.c.name }, cost: len + 4000, fromLm: landId(A.c.x, A.c.y), toLm: landId(B.c.x, B.c.y) });
      }
    }
  }
  return i < 0 ? [] : SEA_EDGES.get(i) || [];
}
function buildSectorGraph() {
  SGC.clear(); LEGE.clear();
  const coreOpen = S.story && S.story.coreOpen;
  for (let li = 0; li < LGN * LGN; li++) {
    const i = LIi(li); if (!LEGE.has(i)) LEGE.set(i, []);
    for (const j of neighbors(i)) {
      if (j < i || !SECTORS[j].legacy) continue;
      if (!LEGE.has(j)) LEGE.set(j, []);
      if (i === CORE_SECTOR || j === CORE_SECTOR) {
        const other = i === CORE_SECTOR ? j : i;
        if (!coreOpen || other === START_SECTOR - GW /*SIGNAL: 균열 남쪽은 열리지 않음*/) continue;
      }
      const r = ridgeInfo(i, j);
      let pts;
      if (!r) pts = [boundaryPoint(i, j, 0)];
      else if (!r[2]) continue;
      else pts = r[2].map(off => boundaryPoint(i, j, off));
      for (const p of pts) { LEGE.get(i).push({ to: j, p }); LEGE.get(j).push({ to: i, p }); }
    }
  }
  // 터널 (발견한 경우)
  for (const t in TUNNEL_NAME) {
    if (!S.tunnels[t]) continue;
    const ends = G.poi.filter(p => p.k === 'tunnel' && p.id === t);
    if (ends.length !== 2) continue;
    LEGE.get(ends[0].sec).push({ to: ends[1].sec, p: ends[0], tunnel: ends[1] });
    LEGE.get(ends[1].sec).push({ to: ends[0].sec, p: ends[1], tunnel: ends[0] });
  }
}
// 두 지점 사이의 영토 단위 경로(다익스트라). 경유점 배열을 돌려준다. noTunnel: 요새용
// partial: 상한 안에 닿지 못하면 목표에 가장 가까이 간 곳까지의 경로 + 목표 (먼 목표 안내용)
function routeBetween(x0, y0, x1, y1, noTunnel, maxN, partial) {
  const s = sectorIdx(x0, y0), t = sectorIdx(x1, y1); ensureMeta(s); ensureMeta(t);
  if (s === t) return [{ x: x1, y: y1 }];
  // A* (영토 단위, 휴리스틱 = 직선 거리). 25만 칸 배열 대신 Map 을 쓴다 — 탐색한 칸만 만든다
  const dist_ = new Map(), prev = new Map(), pos = new Map(), done = new Set();
  dist_.set(s, 0); pos.set(s, { x: x0, y: y0 });
  const H = (x, y) => Math.hypot(x - x1, y - y1);
  const hp = [[H(x0, y0), s]], hpush = (d, i) => { hp.push([d, i]); let k = hp.length - 1; while (k > 0) { const p = (k - 1) >> 1; if (hp[p][0] <= hp[k][0]) break; [hp[p], hp[k]] = [hp[k], hp[p]]; k = p; } };
  const hpop = () => { const top = hp[0], last = hp.pop(); if (hp.length) { hp[0] = last; let k = 0; for (;;) { const l = 2 * k + 1, r = l + 1; let m = k; if (l < hp.length && hp[l][0] < hp[m][0]) m = l; if (r < hp.length && hp[r][0] < hp[m][0]) m = r; if (m === k) break; [hp[m], hp[k]] = [hp[k], hp[m]]; k = m; } } return top; };
  let n = 0, best = s, bestH = H(x0, y0); const cap = maxN || 60000;
  for (;;) {
    if (!hp.length || n++ > cap) break;
    const u = hpop()[1];
    if (done.has(u)) continue;
    if (u === t) break;
    done.add(u);
    if (partial) { const q = pos.get(u), h = H(q.x, q.y); if (h < bestH) { bestH = h; best = u; } }
    const pu = pos.get(u), du = dist_.get(u);
    for (const e of SGRAPH[u]) {
      if (noTunnel && (e.tunnel || e.sea)) continue; // 요새는 지하 통로 · 여객선을 쓸 수 없다
      const exit = e.tunnel ? e.tunnel : e.exit ? e.exit : e.p;
      const c = du + dist(pu.x, pu.y, e.p.x, e.p.y) + (e.tunnel ? 200 : 0) + (e.cost || 0);
      if (c < (dist_.has(e.to) ? dist_.get(e.to) : Infinity)) { dist_.set(e.to, c); prev.set(e.to, { from: u, e }); pos.set(e.to, { x: exit.x, y: exit.y }); hpush(c + H(exit.x, exit.y), e.to); }
    }
  }
  let end = t;
  if (!prev.has(t)) { if (!partial || best === s) return null; end = best; }
  const pts = [{ x: x1, y: y1 }];
  for (let v = end; prev.has(v); v = prev.get(v).from) { const e = prev.get(v).e; if (e.tunnel) pts.push({ x: e.tunnel.x, y: e.tunnel.y, tunnelExit: true }); if (e.sea) pts.push({ x: e.exit.x, y: e.exit.y, seaExit: e.sea }); pts.push({ x: e.p.x, y: e.p.y, tunnel: !!e.tunnel, sea: e.sea || null }); }
  return pts.reverse();
}
// ---------- 경로 안내 (내비게이션) ----------
// 영토 단위 경로(관문·지하 통로)는 목표·영토가 바뀔 때만 다시 계산하고,
// 가까운 구간은 지형 격자 A* 로 건물·바위·강을 돌아가는 실제 길을 보여 준다.
function guideUpdate(tr, rdt) {
  const P = S.player, g = G.guide = G.guide || {};
  if (!tr || tr.x === undefined) { G.guide = null; G.trRoute = null; return null; }
  const ps = sectorAt(P.x, P.y), key = Math.round(tr.x) + ',' + Math.round(tr.y);
  g.t = (g.t || 0) - rdt; g.lt = (g.lt || 0) - rdt;
  const sailing = G.ride && G.ride.sea && g.far && g.key === key && g.viaSea; // 항해 중: 바다 위에서는 다시 계산하지 않는다 (도착 항구까지 유지)
  if (!sailing && (g.key !== key || g.ps !== ps || g.t <= 0 || !g.far)) { g.key = key; g.ps = ps; const fr = Math.max(Math.abs(tr.x - P.x), Math.abs(tr.y - P.y)) > 60 * SECT; g.t = fr ? 6 : 3; let rt = fr ? routeBetween(P.x, P.y, tr.x, tr.y, false, 3000, true) : routeBetween(P.x, P.y, tr.x, tr.y); const sp = (!rt || !rt.some(q => q.sea)) && seaPlan(P.x, P.y, tr.x, tr.y); if (sp) rt = seaRoute(P.x, P.y, tr.x, tr.y, sp); g.noRoute = !rt; g.far = rt || [{ x: tr.x, y: tr.y }]; g.viaTunnel = !!rt && rt.some(p => p.tunnel); g.viaSea = !!rt && rt.some(p => p.sea); g.lt = 0; }
  // 다음 경유점까지 지형 경로 (0.5초마다 또는 많이 움직였을 때)
  const wp = g.far[0], moved = !g.lp || d2(P.x, P.y, g.lx, g.ly) > 120 * 120;
  if ((g.lt <= 0 || moved) && wp) {
    g.lt = 0.5; g.lx = P.x; g.ly = P.y;
    const dd = dist(P.x, P.y, wp.x, wp.y);
    g.local = null;
    if (dd > 120 && dd < 2400 && lineBlocked(P.x, P.y, wp.x, wp.y, 0, false)) {
      const pts = findPath(P.x, P.y, wp.x, wp.y, 60, 40, 6000);
      if (pts && pts.length) g.local = pts.map(p => ({ x: p[0], y: p[1] }));
    }
    g.lp = true;
  }
  // 이미 지나친 경유점은 버린다
  while (g.far.length > 1 && d2(P.x, P.y, g.far[0].x, g.far[0].y) < (g.far[0].sea ? 260 : 140) ** 2 && !g.far[0].tunnel && !(g.far[0].sea && !G.ride)) g.far.shift();
  if (g.far.length > 1 && g.far[0].sea && G.ride && G.ride.sea) g.far.shift(); // 배에 올랐다: 다음은 도착 항구
  // 다음 할 일 (HUD): 승선 항구로 가기 / 배 타고 이동 중
  const nx = g.far[0], fs = g.far.find(q => q.sea); g.seaHint = nx && !nx.sea && !nx.seaExit && fs ? `${fs.sea.from} 부두로 이동 → ${fs.sea.to}행 배 (${fs.sea.line})` : nx && nx.sea ? `${nx.sea.from} 부두에서 ${nx.sea.to}행 배 승선 (${nx.sea.line})` : nx && nx.seaExit ? (G.ride && G.ride.sea ? `배로 이동 중 — ${nx.seaExit.to}에서 하선` : `${nx.seaExit.to} 항구로 (배)`) : null;
  G.trRoute = (g.local ? g.local.slice(0, -1) : []).concat(g.far);
  g.len = routeLength(G.trRoute, P.x, P.y);
  return G.trRoute;
}
// 화면 밖 목표: 가장자리 화살표 + 거리
function drawGuideArrow(c) {
  const tr = navTarget(); if (!tr || tr.x === undefined || !G.trRoute || G.dg || G.ib || G.up || S.player._down > 0) return;
  const v = viewRect(); if (tr.x > v.x0 && tr.x < v.x1 && tr.y > v.y0 && tr.y < v.y1) return;
  // 화면 밖으로 나가는 첫 경로 지점 방향
  let tx = tr.x, ty = tr.y; for (const p of G.trRoute) { if (p.x < v.x0 || p.x > v.x1 || p.y < v.y0 || p.y > v.y1) { tx = p.x; ty = p.y; break; } }
  const sx = (tx - G.cam.x) * G.cam.z + VW / 2, sy = (ty - G.cam.y) * G.cam.z + VH / 2, cx = VW / 2, cy = VH / 2, a = Math.atan2(sy - cy, sx - cx);
  const m = 70, kx = (VW / 2 - m) / Math.max(1e-3, Math.abs(Math.cos(a))), ky = (VH / 2 - m) / Math.max(1e-3, Math.abs(Math.sin(a))), k = Math.min(kx, ky);
  const x = cx + Math.cos(a) * k, y = cy + Math.sin(a) * k, pulse = 1 + Math.sin(G.t * 5) * 0.08;
  c.save(); c.translate(x, y);
  c.rotate(a); c.scale(pulse, pulse); c.fillStyle = 'rgba(10,30,40,0.75)'; c.strokeStyle = '#9fe6ff'; c.lineWidth = 2;
  c.beginPath(); c.moveTo(22, 0); c.lineTo(-10, -14); c.lineTo(-4, 0); c.lineTo(-10, 14); c.closePath(); c.fill(); c.stroke();
  c.setTransform(1, 0, 0, 1, 0, 0); c.restore();
  const dm = Math.round(((G.guide && G.guide.len) || dist(S.player.x, S.player.y, tr.x, tr.y)) / 10);
  const lab = `${S.track ? (S.track.label || '추적') : '목표'} ${dm}m`;
  c.font = 'bold 13px "Noto Sans KR",sans-serif'; c.textAlign = 'center'; const w = c.measureText(lab).width + 12;
  const lx = clamp(x - Math.cos(a) * 34, w / 2 + 4, VW - w / 2 - 4), ly = clamp(y - Math.sin(a) * 34, 14, VH - 14);
  c.fillStyle = 'rgba(10,20,26,0.8)'; c.fillRect(lx - w / 2, ly - 10, w, 20); c.fillStyle = '#bff2ff'; c.fillText(lab, lx, ly + 5);
}
function routeLength(pts, x0, y0) { let L = 0, px = x0, py = y0; for (const p of pts) { if (!p.tunnelExit) L += dist(px, py, p.x, p.y); px = p.x; py = p.y; } return L; }

// ---------- 전장의 안개 ----------
// 영토마다 8×8 칸(250 단위) 비트로 기억한다 (1,000,000 세계 전체 격자를 들고 있지 않는다).
// 다 밝혀진 영토는 FOG_FULL. 화면용 안개 그림은 길찾기 창(64000²)만큼만 256×256 캔버스로 유지한다.
const FOGC = 250, FOGK = SECT / FOGC, FOG_FULL = 1, FOGWN = NAVWIN / FOGC;
G.fogS = new Map();
function fogLoad() {
  G.fogS.clear(); const f = S.fog;
  if (f && typeof f === 'object') for (const k in f) { const v = f[k]; if (v === 'F') G.fogS.set(+k, FOG_FULL); else if (typeof v === 'string' && v.length === 16) { const b = new Uint8Array(64); for (let q = 0; q < 16; q++) { const h = parseInt(v[q], 16); for (let t = 0; t < 4; t++) b[q * 4 + t] = (h >> t) & 1; } G.fogS.set(+k, b); } }
  G.fogDirty = true; G.fogWDirty = true; if (typeof fogWinRedraw === 'function') fogWinRedraw();
}
function fogSave() {
  const o = {};
  for (const [k, v] of G.fogS) { if (v === FOG_FULL) { o[k] = 'F'; continue; } let s = ''; for (let q = 0; q < 16; q++) s += ((v[q * 4] | v[q * 4 + 1] << 1 | v[q * 4 + 2] << 2 | v[q * 4 + 3] << 3)).toString(16); o[k] = s; }
  S.fog = o;
}
const fogBit = (x, y) => (((y % SECT) / FOGC) | 0) * FOGK + (((x % SECT) / FOGC) | 0);
function fogSetCell(x, y) { // 칸 하나 밝히기. 바뀌면 true
  const i = sectorIdx(x, y); let v = G.fogS.get(i);
  if (v === FOG_FULL) return false;
  if (!v) { v = new Uint8Array(64); G.fogS.set(i, v); G.fogWDirty = true; }
  const b = fogBit(x, y); if (v[b]) return false;
  v[b] = 1; let all = true; for (let q = 0; q < 64; q++) if (!v[q]) { all = false; break; }
  if (all) G.fogS.set(i, FOG_FULL);
  if (S.sectors[i] === undefined) ensureSector(i); S.sectors[i].seen = true;
  if (G.fogWin && x >= NWX && y >= NWY && x < NWX + NAVWIN && y < NWY + NAVWIN) G.fogWinX.clearRect(((x - NWX) / FOGC) | 0, ((y - NWY) / FOGC) | 0, 1, 1);
  return true;
}
function revealCircle(x, y, r) {
  let ch = false;
  const x0 = Math.max(0, Math.floor((x - r) / FOGC)), x1 = Math.min(WORLD / FOGC - 1, Math.floor((x + r) / FOGC)), y0 = Math.max(0, Math.floor((y - r) / FOGC)), y1 = Math.min(WORLD / FOGC - 1, Math.floor((y + r) / FOGC));
  for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) {
    const px = (cx + 0.5) * FOGC, py = (cy + 0.5) * FOGC;
    if (d2(px, py, x, y) < (r + FOGC * 0.5) ** 2 && fogSetCell(px, py)) ch = true;
  }
  if (ch) G.fogDirty = true;
  return ch;
}
function revealSector(i) { if (S.sectors[i] === undefined) ensureSector(i); if (!G.fogS.has(i)) G.fogWDirty = true; G.fogS.set(i, FOG_FULL); S.sectors[i].seen = true; G.fogDirty = true; if (G.fogWin) { const o = sectorOrigin(i); if (o.x >= NWX && o.y >= NWY && o.x < NWX + NAVWIN && o.y < NWY + NAVWIN) G.fogWinX.clearRect((o.x - NWX) / FOGC, (o.y - NWY) / FOGC, FOGK, FOGK); } }
const fogged = (x, y) => { if (x < 0 || y < 0 || x >= WORLD || y >= WORLD) return true; if (S.fogAll) return false; const v = G.fogS.get(sectorIdx(x, y)); if (!v) return true; if (v === FOG_FULL) return false; return !v[fogBit(x, y)]; };
const sectorKnown = i => !!S.fogAll || G.fogS.has(i); // S.fogAll: 관리자 「전 지도 공개」 (관리자 슬롯에만 저장)
// 화면 안개: 창 크기 캔버스(1px = 250 단위)
function fogWinRedraw() {
  if (typeof document === 'undefined') return;
  if (!G.fogWin) { G.fogWin = document.createElement('canvas'); G.fogWin.width = G.fogWin.height = FOGWN; G.fogWinX = G.fogWin.getContext('2d'); }
  const g = G.fogWinX; g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, FOGWN, FOGWN); g.fillStyle = 'rgba(8,6,10,0.92)'; if (S.fogAll) return; g.fillRect(0, 0, FOGWN, FOGWN);
  for (let sy = NWY; sy < NWY + NAVWIN; sy += SECT) for (let sx = NWX; sx < NWX + NAVWIN; sx += SECT) {
    if (sx < 0 || sy < 0 || sx >= WORLD || sy >= WORLD) continue;
    const v = G.fogS.get(sectorIdx(sx, sy)); if (!v) continue;
    const px = (sx - NWX) / FOGC, py = (sy - NWY) / FOGC;
    if (v === FOG_FULL) { g.clearRect(px, py, FOGK, FOGK); continue; }
    for (let q = 0; q < 64; q++) if (v[q]) g.clearRect(px + q % FOGK, py + ((q / FOGK) | 0), 1, 1);
  }
}
function fogCanvas() { if (!G.fogWin) fogWinRedraw(); return G.fogWin; }
function scanRadius() { return (900 + 250 * ((S.story && S.story.scan) || 0)) * (RS('deepscan') ? 1.5 : 1) * regScanMul(); }
function updateFog(dt) {
  G.fogT = (G.fogT || 0) - dt; if (G.fogT > 0) return; G.fogT = 0.3;
  const P = S.player;
  if (!G.ib && !G.up) revealCircle(P.x, P.y, PK('westcity') ? 715 : 650);
  if (S.story && S.story.flags.scanner) revealCircle(S.fortress.x, S.fortress.y, scanRadius());
  for (const s of S.sectors) if (s.outpost && s.outpost.state === 'active') revealCircle(s.outpost.x, s.outpost.y, 600);
  // 랜드마크·터널 발견
  for (const p of G.poi) {
    if (p.k === 'landmark' && !S.landmarksSeen[p.sec] && d2(p.x, p.y, P.x, P.y) < 700 * 700) { S.landmarksSeen[p.sec] = true; logEvent(`랜드마크 발견: ${LANDMARK_NAME[p.id] || p.id} (${SECTORS[p.sec].name})`, 'good'); }
    if (p.k === 'tunnel' && !S.tunnels[p.id] && d2(p.x, p.y, P.x, P.y) < 260 * 260) { S.tunnels[p.id] = true; buildSectorGraph(); logEvent(`숨겨진 통로 발견: ${TUNNEL_NAME[p.id]} — 지하로 연결된 다른 출구가 있다.`, 'good'); }
  }
}
const LANDMARK_NAME = { arch: '바람이 깎은 석문', geode: '거대 공명 정동', dam: '무너진 댐', stacks: '세 개의 굴뚝', gate: '고대 고리문', colossus: '얼어붙은 거상', spires: '서리 첨탑군', observatory: '관측소', deadtree: '고사한 세계수', monolith: '균열 비석', tower: '무너진 송신탑', skull: '거대 짐승 두개골', forge: '고대 용광로', wreck: '추락한 수송선' };

// ---------- 저장 / 로드 ----------
function syncForSave() {
  for (const e of G.enemies) if (e.type === 'nest' && e.ref && !e.dead) e.ref.hp = e.hp;
  if (G.boss && !G.boss.dead) S.boss.hp = G.boss.hp;
  if (typeof syncStoryForSave === 'function') syncStoryForSave();
  fogSave();
  // 바닥에 떨어진 장비는 저장해 두었다가 불러올 때 되살린다 (던전 안의 것은 제외)
  if (S.inv && !G.dg) S.ground = G.pickups.filter(p => p.k === 'item' && p.x < WORLD).slice(-60).map(p => ({ x: Math.round(p.x), y: Math.round(p.y), item: p.item, own: p.own ? 1 : undefined }));
}
function saveGame(silent) {
  if (!S) return false;
  syncForSave();
  // 던전 안에서 저장하면 위치는 던전 입구로 기록된다 (던전 진행 상황은 저장되지 않음)
  // 건물 안에서 저장하면 위치는 들어간 입구로 기록된다 (건물 탐색 상태는 따로 영구 저장)
  const P = S.player, keep = G.dg || G.ib || G.up ? [P.x, P.y, S.track] : null;
  if (keep && G.dg) { const en = dungeonPoi(G.dg.id); P.x = en.x; P.y = en.y + 90; S.track = G.dgStash ? G.dgStash.track : null; }
  else if (keep && G.up) { upSyncSave(); P.x = G.up.back.x; P.y = G.up.back.y; } // 지하: 지상 위치는 걸은 만큼 움직인 지점, 지하 좌표는 S.up.cur
  else if (keep) { P.x = G.ib.back.x; P.y = G.ib.back.y; }
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(S, function (k, v) { if (k[0] === '_') return undefined; if (k === 'sectors' && this === S) return owSectorsForSave(); return v; }));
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
    if (d.v === 2) { // 5×5 → 15×15: 백업 후 변환. v 가 3 이 되므로 두 번 변환되지 않는다
      try { if (!localStorage.getItem(SAVE_KEY + '_v2_backup')) localStorage.setItem(SAVE_KEY + '_v2_backup', raw); } catch (e) { }
      d = migrateV2(d);
    }
    if (d.v === 3) { // 15×15 → 30×30: 백업 후 변환
      try { if (!localStorage.getItem(SAVE_KEY + '_v3_backup')) localStorage.setItem(SAVE_KEY + '_v3_backup', raw); } catch (e) { }
      d = migrateV3(d);
    }
    if (d.v === 4) { // 30×30 → 1,000,000 세계: 백업 후 변환 (실패하면 원본 그대로 두고 불러오지 않는다)
      try { if (!localStorage.getItem(SAVE_KEY + '_v4_backup')) localStorage.setItem(SAVE_KEY + '_v4_backup', raw); } catch (e) { }
      d = migrateV4(d);
    }
    if (d.v === 5) { // 총기 개편: 백업 후 버전만 올리고, 총 변환은 invNormalize → faNormalizeInv 가 한다 (같은 저장에 다시 해도 결과 동일)
      try { if (!localStorage.getItem(SAVE_KEY + '_v5_backup')) localStorage.setItem(SAVE_KEY + '_v5_backup', raw); } catch (e) { }
      d.v = 6; d.faMigrated = true;
    }
    if (d.v !== SAVE_VERSION) return false;
    d.sectors = secStoreFrom(d.sectors);
    d.sectors.forEach((s, i) => ensureMeta(i)); // 저장된 새 세계 영토의 메타
    S = d; normalizeSave(); return true;
  } catch (e) { console.error(e); return false; }
}
function hasSave() { try { return !!localStorage.getItem(SAVE_KEY); } catch (e) { return false; } }
function deleteSave() { try { localStorage.removeItem(SAVE_KEY); } catch (e) { } }
// v1(3×3, 6000px) → v2(5×5, 10000px): 기존 9개 영토를 그대로 옮기고 새 영토를 시드로 생성 (결과는 v2 좌표계)
function migrateV1(d) {
  const rng = mulberry32((d.seed || 1) ^ 0x1234567);
  const o5 = n => ({ x: (n % 5) * SECT, y: ((n / 5) | 0) * SECT });
  const shift = (old) => { const n = OLD_SECTOR_TO_NEW[old], oo = { x: (old % 3) * SECT, y: ((old / 3) | 0) * SECT }, no = o5(n); return { dx: no.x - oo.x, dy: no.y - oo.y }; };
  const oldAt = (x, y) => clamp((y / SECT) | 0, 0, 2) * 3 + clamp((x / SECT) | 0, 0, 2);
  const mv = (o) => { if (!o) return; const s = shift(oldAt(o.x, o.y)); o.x += s.dx; o.y += s.dy; };
  const sectors = CORE25.map((m, k) => {
    if (m.old !== undefined && d.sectors[m.old]) {
      const os = d.sectors[m.old], s = shift(m.old);
      const p = q => q && (q.x += s.dx, q.y += s.dy);
      p(os.site); os.nests.forEach(p); os.caches.forEach(p); p(os.survivor); p(os.outpost);
      return os;
    }
    // 새 영토는 v3 좌표로 만들어지므로 v2 좌표로 되돌려 둔다 (이어서 v2→v3 변환이 다시 옮긴다)
    const ns = genSector(SI(k), rng, m), p = q => q && (q.x -= CORE_OXX, q.y -= CORE_OXY);
    p(ns.site); ns.nests.forEach(p); ns.caches.forEach(p); p(ns.survivor); p(ns.outpost);
    return ns;
  });
  const f = d.fortress; mv(f); f.tx = f.ty = null; f.route = [];
  mv(d.player);
  for (const s of d.structs) {
    if (s.home === 'f') continue;
    mv(s);
    if (s.mod === 'repair' && s.type === 'gen') s.mod = 'overcharge';
    if (s.type === 'wall') { s.x = Math.floor(s.x / NAV) * NAV + NAV / 2; s.y = Math.floor(s.y / NAV) * NAV + NAV / 2; }
  }
  // 같은 칸의 방벽 중복 제거(비용 환불)
  const seen = new Set();
  d.structs = d.structs.filter(s => { if (s.type !== 'wall' || s.home === 'f') return true; const k = Math.floor(s.x / NAV) + ',' + Math.floor(s.y / NAV); if (seen.has(k)) { d.scrap += STRUCTS.wall.cost; return false; } seen.add(k); return true; });
  d.sectors = sectors;
  d.v = 2;
  d.unlocks = Object.assign({}, START_UNLOCK, d.unlocks);
  d.fog = ''; d.tunnels = {}; d.landmarksSeen = {}; d.track = null; d.recallT = 0;
  d._migrated = true;
  d.log.unshift({ t: Math.floor(d.time), text: '세계가 확장되었다: 영토 9 → 25. 기존 영토·시설·기록은 그대로 보존되었다.', kind: 'good' });
  return d;
}
// v2(5×5, 10000px) → v3(15×15, 30000px): 이전 세계 전체를 그 중앙 5×5 로 옮긴다 (모든 좌표 +10000, 영토 번호 k → v3 번호)
// 결과는 v3 좌표계. 이어서 migrateV3 가 30×30 으로 옮긴다 (바깥 영토는 그때 생성된다)
function migrateV2(d) {
  const OFF = 5 * SECT, SI3 = k => (((k / 5) | 0) + 5) * 15 + (k % 5) + 5;
  const mv = o => { if (o && typeof o.x === 'number' && typeof o.y === 'number') { o.x += OFF; o.y += OFF; } };
  const mvList = a => { if (Array.isArray(a)) a.forEach(mv); };
  const remap = k => (typeof k === 'number' && k >= 0 && k < 25) ? SI3(k) : k;
  // 영토: 이전 25개만 v3 자리에 둔다 (나머지는 migrateV3 에서 생성)
  const old = d.sectors || [], sec = new Array(225).fill(null);
  old.forEach((s, k) => { if (!s) return; mv(s.site); mvList(s.nests); mvList(s.caches); mv(s.survivor); mv(s.outpost); sec[SI3(k)] = s; });
  d.sectors = sec;
  // 플레이어 · 요새 · 시설
  mv(d.player);
  const f = d.fortress; mv(f); if (f.tx != null) { f.tx += OFF; f.ty += OFF; } mvList(f.route);
  for (const s of d.structs || []) mv(s);
  // 주민 · 정찰 · 지휘
  if (d.colony) {
    for (const r of d.colony.residents || []) { r.home = r.home === 'f' ? 'f' : remap(r.home); mv(r); }
    for (const sc of d.colony.scouts || []) sc.sec = remap(sc.sec);
  }
  if (d.cmd) mv(d.cmd);
  // 상단 · 추적 · 바닥 아이템 · 전리품 가방 · 스토리 오브젝트
  if (d.merchant) { d.merchant.sec = remap(d.merchant.sec); mv(d.merchant); }
  mv(d.track); mvList(d.ground); mvList(d.lootBags);
  if (d.story) { mvList(d.story.extraCaches); }
  // 랜드마크 발견 기록 (영토 번호 키)
  if (d.landmarksSeen) { const n = {}; for (const k in d.landmarksSeen) n[remap(+k)] = d.landmarksSeen[k]; d.landmarksSeen = n; }
  // 안개: 40×40(250px) → 120×120 의 중앙
  if (d.fog && d.fog.length === 1600) {
    const N = 120, a = new Array(N * N).fill('0');
    for (let y = 0; y < 40; y++) for (let x = 0; x < 40; x++) a[(y + 40) * N + x + 40] = d.fog[y * 40 + x];
    d.fog = a.join('');
  } else d.fog = '';
  d.v = 3;
  d._migrated = true;
  d.log = d.log || [];
  d.log.unshift({ t: Math.floor(d.time || 0), text: '세계가 확장되었다: 영토 25 → 225 (15×15). 기존 세계는 중앙에 그대로 보존되었다.', kind: 'good' });
  return d;
}
// v3(15×15, 30000px) → v4(30×30, 60000px): 15×15 세계 전체를 중앙(칸 7~21)으로 옮긴다.
// 모든 바깥 세계 좌표 +14000, 영토 번호 j → S15(j). 저장된 영토 상태(둥지·보급·기지·생존자)는 그대로, 새 개척지 675칸만 생성한다.
// 장비 · 가방 · 연구 · 설계도 · 동료 · 비콘 등 좌표가 없는 데이터는 손대지 않는다.
function migrateV3(d) {
  const OFF = O15X, OLDW = W15 * SECT;
  const seen = new Set();
  // 좌표 객체 하나 (바깥 세계 범위에 있는 것만)
  const mv = o => { if (o && typeof o.x === 'number' && typeof o.y === 'number' && !seen.has(o) && o.x >= -50 && o.x <= OLDW + 50 && o.y >= -50 && o.y <= OLDW + 50) { seen.add(o); o.x += OFF; o.y += OFF; } };
  // 하위 트리 전체에서 {x, y} 를 찾아 옮긴다 (tx/ty 쌍도)
  const deep = (o, depth = 0) => {
    if (!o || typeof o !== 'object' || depth > 6) return;
    if (Array.isArray(o)) { for (const v of o) deep(v, depth + 1); return; }
    mv(o);
    if (typeof o.tx === 'number' && typeof o.ty === 'number') { o.tx += OFF; o.ty += OFF; }
    for (const k in o) if (o[k] && typeof o[k] === 'object') deep(o[k], depth + 1);
  };
  const remap = j => (typeof j === 'number' && j >= 0 && j < 225) ? S15L(j) : j; // 결과는 v4 (30×30 지역 번호 · 지역 좌표) — 이어서 migrateV4 가 새 세계로 옮긴다
  // 영토 (새로 만든 영토는 이미 전역 좌표라 _g 표시 — migrateV4 가 다시 옮기지 않는다)
  const rng = mulberry32(((d.seed || 1) ^ 0x3c6ef372) >>> 0), old = d.sectors || [];
  d.sectors = [];
  for (let li = 0; li < LGN * LGN; li++) {
    const i = LIi(li), m = SECTORS[i], s = m.k15 !== undefined ? old[m.k15] : null;
    if (s) { deep(s); d.sectors.push(s); continue; }
    const ns = genSector(i, rng, m); ns._g = true; d.sectors.push(ns);
  }
  // 바깥 세계 좌표를 가진 모든 하위 트리
  deep(d.player); deep(d.fortress); deep(d.structs); deep(d.cmd); deep(d.merchant); deep(d.track);
  deep(d.ground); deep(d.lootBags); deep(d.story); deep(d.wev); deep(d.colony);
  if (d.bldPos) for (const k in d.bldPos) mv(d.bldPos[k]);
  // 영토 번호 참조
  if (d.colony) {
    for (const r of d.colony.residents || []) if (r.home !== 'f') r.home = remap(r.home);
    for (const sc of d.colony.scouts || []) sc.sec = remap(sc.sec);
  }
  if (d.merchant) d.merchant.sec = remap(d.merchant.sec);
  if (d.wev) for (const e of d.wev.list || []) { e.sec = remap(e.sec); e.from = remap(e.from); e.to = remap(e.to); }
  if (d.story && typeof d.story.baseSec === 'number') d.story.baseSec = remap(d.story.baseSec);
  if (d.landmarksSeen) { const n = {}; for (const k in d.landmarksSeen) n[remap(+k)] = d.landmarksSeen[k]; d.landmarksSeen = n; }
  // 안개: 120×120 → 240×240 의 칸 56~175
  if (d.fog && d.fog.length === 14400) {
    const N = 240, a = new Array(N * N).fill('0'), o = OFF / FOGC;
    for (let y = 0; y < 120; y++) for (let x = 0; x < 120; x++) a[(y + o) * N + x + o] = d.fog[y * 120 + x];
    d.fog = a.join('');
  } else d.fog = '';
  d.v = 4;
  d._migrated = true;
  d.log = d.log || [];
  d.log.unshift({ t: Math.floor(d.time || 0), text: '세계가 확장되었다: 영토 225 → 900 (30×30). 기존 세계는 중앙에 그대로 보존되었고, 바깥으로 미개척 변경이 열렸다.', kind: 'good' });
  return d;
}
// v4(30×30, 60000) → v5(500×500, 1,000,000): 이전 세계 전체를 에스카르 남부 착륙 개척지(LOX, LOY)에 그대로 옮긴다.
//  · 좌표: 이전 세계 범위(0~60000)에 있는 모든 {x,y} · tx/ty · [x,y](linkPos) 에 +LOX/+LOY
//  · 영토 번호: 지역 번호 li → 전역 번호 LIi(li) (값 · 객체 키 · 'id:번호' 키 모두)
//  · 영토 상태 배열 → 희소 객체 { 전역 번호: 상태 } · 안개 240×240 문자열 → 영토별 8×8 비트
//  · 장비 · 가방 · 연구 · 설계도 · 이야기 진행 · 1장 선택 · 설정은 좌표가 없으므로 손대지 않는다
function migrateV4(d) {
  const OLDW = LGN * SECT, seen = new Set();
  const inOld = (x, y) => x >= -60 && x <= OLDW + 60 && y >= -60 && y <= OLDW + 60;
  const mv = o => { if (o && typeof o.x === 'number' && typeof o.y === 'number' && !seen.has(o) && !o._g && inOld(o.x, o.y)) { seen.add(o); o.x += LOX; o.y += LOY; } };
  const deep = (o, depth = 0) => {
    if (!o || typeof o !== 'object' || depth > 7 || o._g) return;
    if (Array.isArray(o)) { if (o.length === 2 && typeof o[0] === 'number' && typeof o[1] === 'number') return; for (const v of o) deep(v, depth + 1); return; }
    mv(o);
    if (typeof o.tx === 'number' && typeof o.ty === 'number' && inOld(o.tx, o.ty)) { o.tx += LOX; o.ty += LOY; }
    for (const k in o) if (k !== 'item' && k !== 'inv' && o[k] && typeof o[k] === 'object') deep(o[k], depth + 1);
  };
  const N0 = LGN * LGN, remap = j => (typeof j === 'number' && j >= 0 && j < N0) ? LIi(j) : j;
  const remapKeys = o => { if (!o || typeof o !== 'object') return o; const n = {}; for (const k in o) n[/^\d+$/.test(k) ? remap(+k) : k] = o[k]; return n; };
  // 영토 상태
  const old = Array.isArray(d.sectors) ? d.sectors : [], ns = {};
  old.forEach((s, li) => { if (!s) return; deep(s); delete s._g; if (s.outpost) { if (typeof s.outpost.sec === 'number') s.outpost.sec = remap(s.outpost.sec); } ns[LIi(li)] = s; });
  d.sectors = ns;
  // 좌표를 가진 모든 하위 트리 (inv 의 아이템은 좌표가 없다)
  deep(d.player); deep(d.fortress); deep(d.structs); deep(d.cmd); deep(d.merchant); deep(d.track);
  deep(d.ground); deep(d.lootBags); deep(d.story); deep(d.wev); deep(d.colony); deep(d.dungeon); deep(d.bases); deep(d.recruit); deep(d.dd); deep(d.queen); deep(d.bldPos);
  if (d.fortress && Array.isArray(d.fortress.route)) d.fortress.route = []; // 경로는 다시 계산
  if (d.linkPos) { const n = {}; for (const k in d.linkPos) { const v = d.linkPos[k], m = /^(.*):(\d+)$/.exec(k); const nk = m ? m[1] + ':' + remap(+m[2]) : k; n[nk] = Array.isArray(v) && inOld(v[0], v[1]) ? [v[0] + LOX, v[1] + LOY] : v; } d.linkPos = n; }
  // 영토 번호 참조
  if (d.colony) { for (const r of d.colony.residents || []) if (r.home !== 'f') r.home = remap(r.home); for (const sc of d.colony.scouts || []) sc.sec = remap(sc.sec); }
  if (d.merchant) d.merchant.sec = remap(d.merchant.sec);
  if (d.wev) for (const e of d.wev.list || []) { e.sec = remap(e.sec); e.from = remap(e.from); e.to = remap(e.to); }
  if (d.story && typeof d.story.baseSec === 'number') d.story.baseSec = remap(d.story.baseSec);
  d.landmarksSeen = remapKeys(d.landmarksSeen);
  if (d.dd) { d.dd.neg = remapKeys(d.dd.neg); d.dd.nc = remapKeys(d.dd.nc); if (d.dd.off) { d.dd.off.src = remap(d.dd.off.src); if (d.dd.off.tg) d.dd.off.tg.sec = remap(d.dd.off.tg.sec); } }
  if (d.dungeon && d.dungeon.pos) for (const k in d.dungeon.pos) { const p = d.dungeon.pos[k]; if (p) p.sec = remap(p.sec); }
  for (const b of d.bases || []) b.sec = remap(b.sec);
  if (d.recruit) { for (const k of ['firstOutpostBuilt', 'recruitmentClaimed', 'recruitmentGenerated']) d.recruit[k] = remapKeys(d.recruit[k]); for (const w of d.recruit.walkers || []) w.sec = remap(w.sec); }
  // 안개: 240×240 (1칸 250) → 영토별 8×8
  const fo = {};
  if (typeof d.fog === 'string' && d.fog.length === 240 * 240) {
    for (let li = 0; li < N0; li++) {
      const gx = li % LGN, gy = (li / LGN) | 0; let any = 0, all = 1, hex = '';
      for (let q = 0; q < 16; q++) { let nib = 0; for (let t = 0; t < 4; t++) { const b = q * 4 + t, cx = b % 8, cy = (b / 8) | 0; const on = d.fog[(gy * 8 + cy) * 240 + gx * 8 + cx] === '1' ? 1 : 0; nib |= on << t; any |= on; if (!on) all = 0; } hex += nib.toString(16); }
      if (any) fo[LIi(li)] = all ? 'F' : hex;
    }
  }
  d.fog = fo;
  d.v = 5;
  d._migrated = true;
  d.log = d.log || [];
  d.log.unshift({ t: Math.floor(d.time || 0), text: '세계 재구축: 이전 세계(30×30)는 에스카르 대륙 남부의 착륙 개척지로 그대로 보존되었다. 그 바깥으로 두 대륙과 중앙해가 열렸다.', kind: 'good' });
  return d;
}
// 누락 필드 보정 (구버전·부분 저장 대비)
function normalizeSave() {
  merchantNormalize(); wevNormalize(); railNormalize(); railOccNormalize(); dungeonNormalize();
  S.fortress.route = S.fortress.route || [];
  S.tunnels = S.tunnels || {}; S.landmarksSeen = S.landmarksSeen || {};
  S.recallT = S.recallT || 0;
  if (!S.story) initStory(false);
  if (!S.colony) initColony();
  storyNormalize(); colonyNormalize(); industryNormalize(); commandNormalize();
  invNormalize(); craftNormalize(); ddNormalize(); queenNormalize(); basesNormalize(); recruitNormalize(true); paceNormalize(); growthNormalize();
  civNormalize(); vehNormalize(); deepNormalize(); G.carrierRide = !!S.fortress.carrier; if (S.fortress.carrier) G.carrierRide = true;
  for (const k in START_UNLOCK) S.unlocks[k] = true; // 기본 시설(기관포·방벽·게이트·발전기)은 설계도 없이 항상 사용 가능
}

// ---------- 플레이어 전력 평가 / 동적 난이도 ----------
function playerPower() {
  const p = S.player;
  const w = S.inv.eq.w.filter(Boolean).reduce((a, it) => { const m = mastery(it.b); return a + m.lv + (m.evo ? 4 : 0) + it.r; }, 0);
  const st = S.structs.filter(s => !s.wreck).reduce((a, s) => a + (STRUCTS[s.type].cat === 'wall' ? 0.15 : STRUCTS[s.type].cat === 'prod' ? 0.3 : s.lv), 0);
  return w + st * 0.45 + S.relics.length;
}
function analyzePlayer() {
  const live = S.structs.filter(s => !s.wreck);
  const walls = live.filter(s => STRUCTS[s.type].cat === 'wall').length;
  const aa = live.filter(s => STRUCTS[s.type].air && STRUCTS[s.type].dmg).length;
  const turrets = live.filter(s => STRUCTS[s.type].cat === 'atk').length;
  const share = S.adapt.sd / (S.adapt.sd + S.adapt.pd);
  const melee = S.inv ? S.inv.eq.w.some(w => w && isGun(w) && ['scatter', 'rem870'].includes(w.b)) : S.player.weapons.some(w => w.id === 'scatter');
  return { walls, aa, turrets, share, melee, turretHeavy: share > 0.55 && turrets >= 4 };
}
// 위협 + 생물군계 + 플레이어 전략에 따른 적 구성 (공정성: 배수 상한)
function compWeights(threat, sec) {
  const a = analyzePlayer(), intel = [];
  const w = { swarm: 10, brute: 0.6 + threat / 22, spitter: threat > 15 ? 0.2 + threat / 110 : 0, bloater: 0.5 + threat / 35, flyer: threat > 12 ? 0.6 + threat / 40 : 0, burrower: threat > 22 ? 0.5 + threat / 45 : 0 };
  w.shieldbug = threat > 14 ? 0.4 + threat / 45 : 0;
  w.splitter = threat > 18 ? 0.3 + threat / 50 : 0;
  w.sapper = threat > 24 ? 0.25 + threat / 60 : 0;
  w.disruptor = threat > 26 ? 0.2 + threat / 70 : 0;
  w.artillery = threat > 32 ? 0.2 + threat / 70 : 0;
  w.brood = threat > 20 ? 0.2 + threat / 90 : 0;     // 증식충: 방치하면 수가 불어난다
  w.healer = threat > 30 ? 0.15 + threat / 110 : 0;  // 치유충: 무리 뒤에서 지원
  w.bulwark = threat > 38 ? 0.15 + threat / 110 : 0; // 방벽충: 무리를 보호하는 탱커
  if (sec !== undefined) { const bm = BIOMES[SECTORS[sec].biome].enemy; for (const k in bm) w[k] = (w[k] || 0.3) * bm[k]; terrEnemyMul(w, sec); }
  if (typeof paceGate === 'function') paceGate(w);
  const base = Object.assign({}, w);
  if (a.turretHeavy) { w.brute *= 1.7; w.flyer *= 1.4; intel.push('포탑 의존도 높음 → 공성형 브루트·플라이어 증가'); }
  if (a.turretHeavy && w.disruptor) { w.disruptor *= 2.2; intel.push('포탑 화력 의존 → 교란체 증가'); }
  if (a.walls >= 10 && w.artillery) { w.artillery *= 1.8; w.sapper *= 1.4; intel.push('방벽 방어 → 곡사 포격체·자폭충 증가'); }
  if (!a.melee && w.shieldbug) w.shieldbug *= 1.3;
  if (a.walls >= 10) { w.burrower *= 2.2; w.brute *= 1.3; intel.push(`방벽 ${a.walls}개 감지 → 침투형 버로워·공성형 증가`); }
  if (a.aa < 2 && threat > 12) { w.flyer *= 1.8; intel.push('대공 방어 부족 → 비행형 습격 증가'); }
  if (a.melee) { w.spitter *= 1.25; intel.push('근접 전투 스타일 → 원거리 스피터 소폭 증가'); }
  if (a.turretHeavy && w.bulwark) { w.bulwark *= 1.6; w.healer *= 1.4; intel.push('포탑 화력 집중 → 방벽충·치유충이 무리를 보호'); }
  // 하드 카운터 방지: 전략 대응은 기본 구성의 2.2배를 넘지 않는다
  let capped = false; for (const k in w) if (base[k] > 0 && w[k] > base[k] * 2.2) { w[k] = base[k] * 2.2; capped = true; }
  if (capped) intel.push('대응 상한 적용 — 한 가지 전략을 완전히 봉쇄하는 구성은 나오지 않는다');
  if (!intel.length) intel.push('특이한 대응 없음 — 기본 군락 구성');
  if (S.story && S.story.flags.ecoTruth) intel.push(`정밀 분석: 스웜 ${w.swarm.toFixed(1)} · 브루트 ${w.brute.toFixed(1)} · 플라이어 ${w.flyer.toFixed(1)} · 버로워 ${w.burrower.toFixed(1)} · 스피터 ${w.spitter.toFixed(1)}`);
  G.intel = intel;
  return w;
}
// 체력 배율: 초반 8분은 시간 가산 없음, 위협 가산도 완만 (난이도는 숫자 · 조합 · 전술로)
function hpMul(threat) { return 1 + Math.min(1.8, threat / 125 + Math.max(0, minutes() - 8) / 95); }

function storyTier() { const st = S.story; return !st ? 0 : st.arc ? st.arc.n : st.final ? 5 : Math.min(2, st.ch || 0); }
function threatCeil(s, i) { const D = typeof SECTORS !== 'undefined' && SECTORS[i]; if (s.th0 === undefined) s.th0 = D && D.threat !== undefined ? D.threat : Math.min(60, s.threat); return Math.min(100, s.th0 + 10 + storyTier() * 8); }
// ---------- 월드 시뮬레이션 (5초 간격) ----------
function worldTick() {
  const fs = sectorAt(S.fortress.x, S.fortress.y);
  const growth = (S.story.faction === 'seal' ? 0.75 : 1) * (S.story.ending === 'B' ? 1.15 : 1) * (S.story.ending === 'A' ? 0.6 : 1);
  S.sectors.forEach((s, i) => {
    if (i === CORE_SECTOR) return;
    const alive = s.nests.filter(n => n.alive).length;
    if (alive > 0) {
      // 자연 증가 상한 (c4): 예전엔 네스트 3개 영토가 10분 만에 위협 100 에 닿아, 1장 중계 지역이 도착 전부터 최대 난이도였다.
      // 자연 증가는 [기본 위협 + 10 + 진행 단계 × 8] 까지만. 그 위는 사망 · 대이동 · 거점 함락 같은 사건으로만 오르고, 천천히 상한으로 돌아온다.
      const top = S.story.ending === 'A' || S.story.final === 'A' ? 60 : S.story.final === 'D' ? 80 : 100;
      const ceil = Math.min(top, threatCeil(s, i));
      if (s.threat < ceil) s.threat = Math.min(ceil, s.threat + (0.12 * alive + 0.02) * growth * regGrowth(i));
      else if (s.threat > ceil) s.threat = Math.max(ceil, s.threat - 0.3);
    }
    else if (s.owner === 'player' && s.outpost && s.outpost.state === 'active') s.threat = Math.max(3, s.threat - 0.4);
    else s.threat = Math.max(2, s.threat - 0.1);
    // 생존자 상실은 이미 알려진(탐사한) 영토에서만 일어난다 — 모르는 사이에 사라지지 않는다
    if (s.survivor && s.survivor.state === 'waiting' && s.seen && s.threat >= 92 && !s.survivor.story) {
      s.survivor.state = 'lost'; S.stats.lost++;
      logEvent(`${SECTORS[i].name}의 생존자 신호가 끊겼다. (영구 상실)`, 'bad');
    } else if (s.survivor && s.survivor.state === 'waiting' && s.seen && s.threat >= 80) pushEvent('sv' + i, `${SECTORS[i].name} 생존자 신호 약화`, s.survivor.x, s.survivor.y, 30);
    if (s.outpost && s.outpost.state === 'active') { S.scrap += 3 * (1 + 0.2 * S.stats.rescued) * G.ps.scrapMul * (S.story.faction === 'ember' ? 1.25 : 1); terrBaseYield(S.sectors.indexOf(s)); }
  });
  // 군락 확장 (공존 엔딩 이후에는 아군 영토로 확장하지 않는다)
  S.sectors.forEach((s, i) => {
    if (i === CORE_SECTOR || s.owner !== 'enemy' || s.threat < 70 || Math.random() > 0.06 * growth) return;
    const cand = SGRAPH[i].map(e => e.to).filter(j => {
      const o = secS(j);
      if (j === CORE_SECTOR || o.owner === 'enemy' || o.owner === 'sea' || SECTORS[j].city || j === fs) return false;
      if (o.outpost && o.outpost.state === 'active') return false;
      if (S.story.ending === 'C' && o.owner === 'player') return false;
      if (typeof proBase === 'function' && S.story && S.story.ch === 0) { const b = S.sectors[proBase()], q = b.outpost || b.site, c = sectorCenter(j); if (q && d2(c.x, c.y, q.x, q.y) < (SECT * 1.5) ** 2) return false; } // 프롤로그 기지 옆 확장 금지 (c4)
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
  if (S.bases) basesTick();
  ddTick();
}

// ---------- 습격 ----------
function raidTargets() {
  const fsec = sectorAt(S.fortress.x, S.fortress.y);
  const t = [{ kind: 'fort', obj: S.fortress, w: 3, sec: fsec }];
  S.sectors.forEach((s, i) => {
    if (s.outpost && s.outpost.state === 'active') {
      const th = Math.max(0, ...SGRAPH[i].map(e => secS(e.to).owner === 'enemy' ? secS(e.to).threat : 0));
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
  G._piT = (G._piT || 0) - dt; if (G._piT <= 0) { G._piT = 0.5; paceTick(); }
  // 기지 정상화 후 유예: 대규모 기지 습격 없음 (필드 몬스터 · 지역 이벤트는 그대로)
  const pc = paceNormalize();
  if (pc.grace > 0) {
    if (G.dg) return;
    pc.grace -= dt;
    if (pc.grace <= 0) { pc.grace = 0; S.raidT = Math.max(S.raidT, RAID_WARN + 10); logEvent('초반 유예가 끝났다. 이제 군락이 기지를 노리고 습격해 온다 — 습격 전에는 경고가 뜬다.', 'warn'); }
    return;
  }
  if (S.shieldT > 0) { S.shieldT -= dt; if (!G.raid) { if (S.raidT < RAID_WARN + 30) S.raidT = RAID_WARN + 30; return; } } // 차폐 프로토콜: 새 습격 없음
  S.raidT -= dt;
  if (!G.raid && S.raidT <= regRaidWarn()) {
    if (S.raidT < 45) S.raidT = 45; // 불러온 직후 등: 최소 경고 시간
    const ts = raidTargets(); const ws = {}; ts.forEach((t, i) => ws[i] = t.w);
    const tg = ts[+wpick(ws)];
    const nb = SGRAPH[tg.sec].map(e => e.to).filter(j => secS(j).owner === 'enemy' && j !== CORE_SECTOR);
    let ang, th, from = tg.sec;
    if (nb.length) { nb.sort((a, b) => S.sectors[b].threat - S.sectors[a].threat); from = nb[0]; const c = sectorCenter(nb[0]); ang = Math.atan2(c.y - tg.obj.y, c.x - tg.obj.x); th = S.sectors[nb[0]].threat; }
    else { ang = rand(0, TAU); th = 15 + minutes(); }
    const size = paceRaidSize(th);
    const where = tg.kind === 'fort' ? '이동 요새' : `${SECTORS[tg.sec].name} 거점`;
    const cw = compWeights(th, from), comp = raidCombos(paceComposition(size, cw), cw, size);
    G.raid = { tg, ang, th, size, spawned: 0, t: 0, from, where, orph: !!S.story.offensive, q: comp.list, split: comp.split, id: (pc.raids || 0) + 1 };
    notify(`⚠ 습격 감지: ${where} — ${Math.round(S.raidT)}초 후 약 ${size}개체${G.raid.orph ? ' (ORPHEUS 공세)' : ''}`, 'warn');
    if (comp.combos && comp.combos.length) logEvent(`정찰: 이번 습격에 조합 무리가 섞여 있다 — ${comp.combos.join(' · ')}`, 'warn');
    SFX.play('alarm');
  }
  if (G.raid) {
    const r = G.raid;
    if (S.raidT <= 0) {
      r.t += dt;
      if (!r.q) r.q = []; // 구버전 상태
      // 1파: 일반 적 (약 6초에 걸쳐) → 12초 뒤 2파: 특수 적이 섞인 후속 무리. 동시 개체 수 제한
      const wave2 = r.t >= 12;
      const want = Math.min(r.size, wave2 ? r.split + Math.floor((r.t - 12) / 8 * (r.size - r.split)) + 1 : Math.min(r.split, Math.floor(r.t / 6 * r.split) + 1));
      let live = -1;
      while (r.spawned < want && r.q.length && G.enemies.length < ENEMY_CAP) {
        if (live < 0) live = G.enemies.filter(e => !e.dead && e.raidId === r.id).length;
        if (live >= RAID_LIVE) break;
        const p = raidSpawnPoint(r.tg, r.ang);
        if (!p) { r.spawned++; r.q.shift(); continue; }
        let type = r.q.shift(), cb = null; r.spawned++;
        if (type.indexOf('@') > 0) [type, cb] = type.split('@');
        const e = spawnEnemy(type, p.x, p.y, r.th);
        if (e) { e.goal = r.tg.obj; e.raidId = r.id; live++; if (r.orph) e.orph = true; if (cb) comboOnSpawn(e, cb, r); }
      }
      if (r.spawned === r.split && r.split < r.size && !r.w2n) { r.w2n = true; if (r.size - r.split > 0) notify(`습격 후속 무리 접근 — ${r.where}`, 'warn'); }
      if (!r.q.length || r.t > 120) {
        G.raid = null; pc.raids = (pc.raids || 0) + 1;
        S.raidT = paceRaidInterval();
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
  s.outpost = { id: 'O' + i, sec: i, x: s.site.x, y: s.site.y, hp: OUTPOST_HP, state: 'active' };
  s.owner = 'player'; s.threat = Math.min(s.threat, 10);
  SFX.play('build'); G.navDirty = true;
  logEvent(`${SECTORS[i].name}에 고정 거점을 건설했다. 영토 확보!`, 'good');
  storyHook('outpost', i);
  if (typeof recruitOnBase === 'function') recruitOnBase(s.outpost);
  saveGame(true);
}
function outpostDestroyed(i) {
  const s = S.sectors[i]; const o = s.outpost;
  o.state = 'ruined'; o.hp = 0; s.owner = 'enemy'; s.threat = Math.min(100, s.threat + 25); s.cleared = false;
  S.stats.outLost++;
  S.scrap = Math.max(0, S.scrap - 40);
  for (const st of S.structs) if (!st.wreck && d2(st.x, st.y, o.x, o.y) < 450 * 450 && st.home !== 'f') { st.wreck = true; st.hp = 0; }
  const promoted = promoteBase(i);
  evacuateResidents(i);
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
  // 자유 건설한 추가 거점 (같은 영토의 2호 이후)
  if (S.bases) for (const b of S.bases) if (b.state === 'active') n.push({ kind: 'base', id: b.id, x: b.x, y: b.y + 100, name: baseName(b), sec: b.sec, o: b });
  return n;
}
// 아군 영토(또는 요새가 있는 영토)를 따라 이어져 있는가
function nodesConnected(a, b) {
  if (S.story.ending === 'B') return true; // 재구축: 공명망으로 모든 거점 연결
  const fs = sectorAt(S.fortress.x, S.fortress.y);
  const ok = i => (S.sectors[i] && S.sectors[i].owner === 'player') || i === fs;
  if (!ok(a.sec) || !ok(b.sec)) return false;
  const seen = new Set([a.sec]), q = [a.sec];
  while (q.length) { const u = q.shift(); if (u === b.sec) return true; for (const e of SGRAPH[u]) if (!seen.has(e.to) && ok(e.to)) { seen.add(e.to); q.push(e.to); } }
  return false;
}
function nodeBlocked(n) {
  if (n.o && n.o._hitT && G.t - n.o._hitT < 8) return '공격받는 중';
  if (n.kind === 'fort' && S.fortress.crippled > 0) return '요새 기능 저하';
  const P = S.player;
  if (nearestEnemy(n.x, n.y, 300, e => !e.still)) return '주변에 적';
  return null;
}
function travelTo(n) {
  if (G.ride || G.carrierRide) return notify('탑승 중에는 빠른 이동을 할 수 없다.', 'warn');
  if (G.dive) return notify('잠수 중에는 빠른 이동을 할 수 없다.', 'warn');
  if (G.ib) leaveBuilding(true);
  if (G.up) upLeave(G.up.from, 'force');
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
  const p = S.player; let si = sectorAt(p.x, p.y), sec = S.sectors[si];
  if (hasTrait('phoenix') && S.phoenixT <= 0) {
    S.phoenixT = 120; p.hp = G.ps.maxhp * 0.6; p._iframe = 2;
    addFx('nova', p.x, p.y, 220, '#ffb347'); notify('불사의 맹세 발동!', 'good'); return;
  }
  if ((p._reviveT || 0) > 0) { p._reviveT = 0; p.hp = G.ps.maxhp * 0.5; p._iframe = 2; addFx('nova', p.x, p.y, 160, '#ff5a7a'); notify('긴급 소생 주사 발동 — 그 자리에서 일어났다!', 'good'); return; }
  if (G.ib) { G.ibExitReq = 'down'; p.x = G.ib.back.x; p.y = G.ib.back.y; }
  if (G.up) { const en = G.up.ends[G.up.from] || G.up.ends.A; G.upExitReq = 'down'; p.x = en.x; p.y = en.y + 80; } // 지하: 들어온 출입구 기준으로 처리하고 프레임 끝에 지상으로 // 건물 안: 입구 기준으로 처리하고 프레임 끝에 밖으로
  si = sectorAt(p.x, p.y); sec = S.sectors[si];
  const dropN = S.inv ? onDownedLoot(p.x, p.y) : 0;
  if (G.dg) { const en = dungeonPoi(G.dg.id); G.dgExitReq = 'down'; p.x = en.x; p.y = en.y + 90; } // 던전: 입구 기준으로 처리하고 프레임 끝에 귀환
  S.stats.deaths++;
  const lost = Math.floor(S.scrap * 0.25);
  S.scrap -= lost;
  // 사망 대가 (c4): 같은 영토는 10분에 한 번만 위협 상승 · 군락 강화 — 연속 사망으로 위협 100 · 군락 5단계까지 치솟는 악순환 방지
  S.deathEsc = S.deathEsc || {}; const escOk = !(S.time - (S.deathEsc[si] ?? -1e9) < 600); if (escOk) { S.deathEsc[si] = S.time; sec.threat = Math.min(100, sec.threat + 10); }
  let near = null, nd = 1e12;
  if (escOk) for (const s of S.sectors) for (const n of s.nests) if (n.alive) { const d = d2(n.x, n.y, p.x, p.y); if (d < nd) { nd = d; near = n; } }
  if (near && nd < 2000 * 2000) { near.lvl = Math.min(5, (near.lvl || 0) + 1); near.hp = ENEMIES.nest.hp * (1 + near.lvl * 0.25); const e = G.enemies.find(x => x.ref === near); if (e) { e.maxhp = near.hp; e.hp = near.hp; } }
  const node = nearestSafeNode(p.x, p.y);
  logEvent(`지휘관 전투 불능 — 고철 ${lost} 손실, ${SECTORS[si].name} ${escOk ? '위협 상승' : '위협 유지(10분 안 재사망)'}${near ? ', 인근 군락 강화' : ''}${dropN ? `, 미반출 전리품 ${dropN}개를 쓰러진 자리에 남김(20분 안에 회수)` : ''}. 장착 장비 내구도 -25. ${node.name}(으)로 후송.`, 'bad');
  p._down = RESPAWN_T; p.hp = 0; p._respawn = node;
  G.flash = 1; G.channel = null;
  saveGame(true);
}
const RESPAWN_T = 0.6; // 쓰러진 뒤 가장 가까운 기지에서 일어나기까지 (c6 — 전에는 3.2초)
function respawnPlayer() {
  const p = S.player, n = p._respawn || nearestSafeNode(p.x, p.y);
  if (G.ride) { G.ride = null; G.cab = null; } G.carrierRide = !!(S.fortress.carrier && n.kind === 'fort'); G.drive = false; // 타고 있던 것에서 내려야 기지로 간다
  const dry = ATLAS.water(n.x, n.y) && !civOnDeck(n.x, n.y) && n.kind !== 'fort' ? nearestDry(n.x, n.y, 1500) : null;
  p.x = dry ? dry.x : n.x; p.y = dry ? dry.y : n.y; p.hp = G.ps.maxhp; p._down = 0; p._iframe = 2.5; p._respawn = null;
  G.cam.x = p.x; G.cam.y = p.y; notify(`${n.name}에서 다시 일어났다.`, 'info');
  for (const e of G.enemies) if (!e.still && e.type !== 'boss' && !e.guard && d2(e.x, e.y, p.x, p.y) < 300 * 300) { const a = Math.atan2(e.y - p.y, e.x - p.x); e.x += Math.cos(a) * 220; e.y += Math.sin(a) * 220; }
  saveGame(true); // 쓰러진 자리가 아니라 기지에서 이어지게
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
function activeOutposts() { return allBases().length; }
function fieldLimit() { return Infinity; } // 야전 시설(포탑) 개수 제한 없음 — 고철과 동력이 실질적 제한
function wallLimit() { return Infinity; } // 방벽 개수 제한 없음 — 고철이 실질적 제한
function fieldCount() { return S.structs.filter(s => s.home !== 'f' && STRUCTS[s.type].cat !== 'wall' && !s.temp).length; }
function wallCount() { return S.structs.filter(s => STRUCTS[s.type].cat === 'wall').length; }
function tempCount() { return S.structs.filter(s => s.temp).length; }

// ---------- 요새: 이동 · 정박 ----------
function orderFortress(x, y) {
  const f = S.fortress;
  if (f.carrier) { notify('요새는 지금 바스티온 캐리어 위에 있다.', 'warn'); return false; }
  // 정박 지점이 선로 · 역 위면 가장 가까운 비어 있는 땅으로 옮긴다 (요새가 선로를 막고 서지 않게)
  if (railOccupied(x, y, Math.max(FORT_HW, FORT_HH))) { const q = fortRailFree(x, y); if (q) { x = q.x; y = q.y; notify('정박 지점이 선로 · 역 위라 바로 옆 빈 땅으로 옮겼다.', 'info'); } }
  const far = Math.max(Math.abs(x - f.x), Math.abs(y - f.y)) > 60 * SECT;
  let r = far ? null : routeBetween(f.x, f.y, x, y, true, 20000);
  if (!r && (far || !inLegacy(x, y))) r = fortLongRoute(f.x, f.y, x, y); // 먼 곳 · 새 세계: 아틀라스 육로
  if (!r) { notify(ATLAS.contAt(x, y) !== ATLAS.contAt(f.x, f.y) ? '바다 건너 — 바스티온 캐리어(전용 부두)로만 갈 수 있다.' : '요새가 갈 수 있는 경로가 없다 (산맥·균열로 막힘).', 'warn'); return false; }
  f.route = r.map(p => ({ x: clamp(p.x, 200, WORLD - 200), y: clamp(p.y, 200, WORLD - 200) }));
  f.tx = x; f.ty = y;
  fortSetMarch();
  return true;
}
function fortRailFree(x, y) { const R = Math.max(FORT_HW, FORT_HH); for (let r = 150; r <= 2400; r += 150) for (let a = 0; a < 16; a++) { const t = a / 16 * Math.PI * 2, qx = x + Math.cos(t) * r, qy = y + Math.sin(t) * r; if (!ATLAS.water(qx, qy) && !railOccupied(qx, qy, R)) return { x: qx, y: qy }; } return null; }
const fortDocked = () => !S.fortress.route.length;
function updateFortress(dt) {
  const f = S.fortress;
  if (f.carrier) return; // 캐리어 위 (bastion.js carrierTick 이 위치를 정한다)
  if (f.route.length) {
    const sp = fortMarchMul() * 48 * (onRoad(f.x, f.y) ? 1.3 : 1) * (1 + 0.35 * (f.up.engine || 0)) * (f.crippled > 0 ? 0.5 : 1) * (RS('fortdrive') ? 1.3 : 1) * (PK('arctic') ? 1.08 : 1);
    const t = f.route[0], dx = t.x - f.x, dy = t.y - f.y, l = Math.hypot(dx, dy);
    if (l < 6) { f.route.shift(); if (!f.route.length) { f.tx = f.ty = null; f.march = false; notify(`요새가 ${SECTORS[sectorAt(f.x, f.y)].name}에 정박했다.`, 'good'); G.navDirty = true; storyHook('fortArrive', sectorAt(f.x, f.y)); saveGame(true); } }
    else {
      const nx = f.x + dx / l * Math.min(l, sp * dt), ny = f.y + dy / l * Math.min(l, sp * dt);
      if (!fortStepBlocked(nx, ny)) { f.x = nx; f.y = ny; }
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
  for (const o of allBases()) if (String(o.id)[0] === 'O' && !P._down && d2(P.x, P.y, o.x, o.y) < 250 * 250) P.hp = Math.min(G.ps.maxhp, P.hp + 4 * dt);
}
