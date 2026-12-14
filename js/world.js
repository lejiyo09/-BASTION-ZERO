'use strict';
// ============================================================
// 세계 — 영속 상태(S), 지역/영토, 월드 시뮬레이션, 습격, 동적 난이도, 저장/로드
// ============================================================
let S = null;    // 저장되는 영속 세계 상태
const G = {      // 실행 중에만 존재하는 상태
  t: 0, enemies: [], projs: [], pickups: [], fx: [], bolts: [], texts: [], patches: [], clouds: [], tele: [],
  eGrid: new Grid(WORLD, 96), sGrid: new Grid(WORLD, 128), tmp: [], tmp2: [],
  lava: [], decor: [], timeScale: 1, paused: true, raid: null, simT: 0, saveT: 0, shake: 0,
  cam: { x: 0, y: 0, z: 1 }, ps: null, beacon: null, build: null, panel: null, channel: null,
  levelOpen: false, boss: null, msgs: [], intel: [], flash: 0,
};

const sectorAt = (x, y) => clamp((y / SECT) | 0, 0, GRID - 1) * GRID + clamp((x / SECT) | 0, 0, GRID - 1);
const sectorCenter = i => ({ x: (i % GRID) * SECT + SECT / 2, y: ((i / GRID) | 0) * SECT + SECT / 2 });
const neighbors = i => { const gx = i % GRID, gy = (i / GRID) | 0, r = []; if (gx > 0) r.push(i - 1); if (gx < GRID - 1) r.push(i + 1); if (gy > 0) r.push(i - GRID); if (gy < GRID - 1) r.push(i + GRID); return r; };
const minutes = () => S.time / 60;

function logEvent(text, kind = 'info') {
  S.log.unshift({ t: Math.floor(S.time), text, kind });
  if (S.log.length > 80) S.log.length = 80;
  notify(text, kind);
}

// ---------- 새 세계 생성 ----------
function newWorld(startWeapon) {
  const seed = (Math.random() * 1e9) | 0, rng = mulberry32(seed);
  const sectors = SECTORS.map((m, i) => {
    const gx = i % GRID, gy = (i / GRID) | 0, x0 = gx * SECT, y0 = gy * SECT;
    const site = m.start ? { x: x0 + 1000 - 650, y: y0 + 1000 + 380 } : { x: x0 + 700 + rng() * 600, y: y0 + 700 + rng() * 600 };
    const s = { owner: m.owner, threat: m.threat, nests: [], outpost: null, caches: [], survivor: null, site, seen: !!m.start, cleared: !!m.start };
    const spot = (minD) => {
      for (let k = 0; k < 60; k++) {
        const p = { x: x0 + 220 + rng() * (SECT - 440), y: y0 + 220 + rng() * (SECT - 440) };
        if (d2(p.x, p.y, site.x, site.y) < minD * minD) continue;
        if (s.nests.some(n => d2(n.x, n.y, p.x, p.y) < 500 * 500)) continue;
        if (d2(p.x, p.y, 3000, 5000) < 450 * 450) continue;
        if (m.lair && d2(p.x, p.y, x0 + 1000, y0 + 1000) < 600 * 600) continue;
        return p;
      }
      return { x: x0 + 300 + rng() * 1400, y: y0 + 300 + rng() * 1400 };
    };
    for (let n = 0; n < m.nests; n++) { const p = spot(450); s.nests.push({ x: p.x, y: p.y, hp: ENEMIES.nest.hp, alive: true, lvl: 0 }); }
    for (let c = 0; c < 2; c++) { const p = spot(250); s.caches.push({ x: p.x, y: p.y, done: false }); }
    if (!m.start && rng() < 0.7) { const p = spot(300); s.survivor = { x: p.x, y: p.y, state: 'waiting' }; }
    return s;
  });
  const fx = 3000, fy = 5000;
  S = {
    v: 1, seed, time: 0, scrap: 140,
    player: { x: fx, y: fy + FORT_HH + 50, hp: 100, lv: 1, xp: 0, weapons: [{ id: startWeapon, lv: 1, evo: false }], passives: {}, traits: {} },
    unlocks: Object.assign({}, START_UNLOCK), relics: [], parts: 0,
    fortress: { x: fx, y: fy, hp: FORT_BASE_HP, up: {}, tx: null, ty: null, crippled: 0 },
    structs: [], nextId: 1,
    sectors, log: [], boss: { dead: false, hp: ENEMIES.boss.hp },
    stats: { kills: 0, deaths: 0, structLost: 0, fortDown: 0, outLost: 0, rescued: 0, lost: 0, playTime: 0 },
    adapt: { sd: 1, pd: 1 }, codex: {}, raidT: 80, ult: 0, phoenixT: 0, help: true,
  };
  // 시작 시설: 요새 전방 기관포 2문
  addStruct('cannon', 0, 0, 'f', 0); addStruct('cannon', 0, 0, 'f', 1);
  logEvent('바스티온이 잿빛 화산지대에 착륙했다. 개척을 시작한다.', 'good');
}

function addStruct(type, x, y, home, slot) {
  const d = STRUCTS[type];
  const s = { id: S.nextId++, type, x, y, hp: d.hp, lv: 1, mod: null, wreck: false, home, slot: slot ?? -1 };
  S.structs.push(s); return s;
}
function structMaxHp(s) {
  let h = STRUCTS[s.type].hp * (1 + 0.35 * (s.lv - 1)) * (G.ps ? G.ps.shp : 1);
  if (s.mod === 'reinforce') h *= 2;
  return h;
}

// ---------- 지형(용암, 장식) — 시드로 재생성, 저장하지 않음 ----------
function genTerrain() {
  const rng = mulberry32(S.seed ^ 0x5f3759df);
  G.lava = []; G.decor = [];
  const avoid = [];
  S.sectors.forEach((s, i) => {
    avoid.push([s.site.x, s.site.y, 260]);
    s.nests.forEach(n => avoid.push([n.x, n.y, 220]));
    s.caches.forEach(c => avoid.push([c.x, c.y, 120]));
    if (s.survivor) avoid.push([s.survivor.x, s.survivor.y, 120]);
    if (SECTORS[i].lair) { const c = sectorCenter(i); avoid.push([c.x, c.y, 450]); }
  });
  avoid.push([3000, 5000, 520]);
  for (let i = 0; i < 9; i++) {
    const c = sectorCenter(i), n = SECTORS[i].start ? 1 : 3 + Math.floor(rng() * 3);
    for (let k = 0; k < n; k++) {
      for (let tries = 0; tries < 30; tries++) {
        const r = 60 + rng() * 120, x = c.x - SECT / 2 + 150 + rng() * (SECT - 300), y = c.y - SECT / 2 + 150 + rng() * (SECT - 300);
        if (avoid.some(([ax, ay, ar]) => d2(x, y, ax, ay) < (ar + r) ** 2)) continue;
        if (G.lava.some(l => d2(x, y, l.x, l.y) < (l.r + r + 40) ** 2)) continue;
        const seed = (rng() * 1e9) | 0;
        G.lava.push({ x, y, r, spr: makeLavaPool(seed, r), ph: rng() * TAU });
        break;
      }
    }
  }
  for (let gx = 0; gx < WORLD; gx += 220) for (let gy = 0; gy < WORLD; gy += 220) {
    const h = hash2(gx * 7 + S.seed % 1000, gy * 13);
    if (h < 0.2) {
      const x = gx + hash2(gx, gy + 1) * 200, y = gy + hash2(gx + 1, gy) * 200;
      if (avoid.some(([ax, ay, ar]) => d2(x, y, ax, ay) < (ar * 0.7) ** 2)) continue;
      if (inLava(x, y, 30)) continue;
      G.decor.push({ x, y, k: Math.floor(hash2(gx + 3, gy + 5) * 6), rot: hash2(gx, gy) * TAU });
    }
  }
}
function inLava(x, y, pad = 0) {
  for (const l of G.lava) if (d2(x, y, l.x, l.y) < (l.r * 0.85 + pad) ** 2) return true;
  return false;
}

// ---------- 저장 / 로드 ----------
function syncForSave() {
  for (const e of G.enemies) if (e.type === 'nest' && e.ref && !e.dead) e.ref.hp = e.hp;
  if (G.boss && !G.boss.dead) S.boss.hp = G.boss.hp;
}
function saveGame(silent) {
  if (!S) return false;
  syncForSave();
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(S, (k, v) => (k[0] === '_' ? undefined : v)));
    if (!silent) G.savedFlash = 2;
    return true;
  } catch (e) { return false; }
}
function loadGame() {
  try {
    const raw = localStorage.getItem(SAVE_KEY); if (!raw) return false;
    const d = JSON.parse(raw); if (!d || d.v !== 1 || !d.sectors) return false;
    S = d; return true;
  } catch (e) { return false; }
}
function hasSave() { try { return !!localStorage.getItem(SAVE_KEY); } catch (e) { return false; } }
function deleteSave() { try { localStorage.removeItem(SAVE_KEY); } catch (e) { } }

// ---------- 플레이어 전력 평가 / 동적 난이도 ----------
function playerPower() {
  const p = S.player;
  const w = p.weapons.reduce((a, x) => a + x.lv + (x.evo ? 4 : 0), 0);
  const st = S.structs.filter(s => !s.wreck).reduce((a, s) => a + (s.type === 'wall' ? 0.2 : s.lv), 0);
  return p.lv * 0.6 + w + st * 0.5 + S.relics.length;
}
function analyzePlayer() {
  const live = S.structs.filter(s => !s.wreck);
  const walls = live.filter(s => s.type === 'wall').length;
  const aa = live.filter(s => STRUCTS[s.type].air && STRUCTS[s.type].dmg).length;
  const turrets = live.filter(s => STRUCTS[s.type].cat === 'atk').length;
  const share = S.adapt.sd / (S.adapt.sd + S.adapt.pd);
  const melee = S.player.weapons.some(w => w.id === 'censer' || w.id === 'scatter');
  return { walls, aa, turrets, share, melee, turretHeavy: share > 0.55 && turrets >= 4 };
}
// 위협 수준 + 플레이어 전략에 따른 적 구성 가중치 (공정성: 각 배수 상한)
function compWeights(threat) {
  const a = analyzePlayer(), intel = [];
  const w = { swarm: 10, brute: 0.6 + threat / 22, spitter: 0.8 + threat / 30, bloater: 0.5 + threat / 35, flyer: threat > 12 ? 0.6 + threat / 40 : 0, burrower: threat > 22 ? 0.5 + threat / 45 : 0 };
  if (a.turretHeavy) { w.brute *= 1.7; w.flyer *= 1.4; intel.push('포탑 의존도 높음 → 공성형 브루트·플라이어 증가'); }
  if (a.walls >= 6) { w.burrower *= 2.2; intel.push(`방벽 ${a.walls}개 감지 → 침투형 버로워 증가`); }
  if (a.aa < 2 && threat > 12) { w.flyer *= 1.8; intel.push('대공 방어 부족 → 비행형 습격 증가'); }
  if (a.melee) { w.spitter *= 1.6; intel.push('근접 전투 스타일 → 원거리 스피터 증가'); }
  if (!intel.length) intel.push('특이한 대응 없음 — 기본 군락 구성');
  G.intel = intel;
  return w;
}
function hpMul(threat) { return 1 + Math.min(1.6, threat / 110 + minutes() / 90); }

// ---------- 월드 시뮬레이션 (5초 간격) ----------
function worldTick() {
  const dtm = 5;
  const fs = sectorAt(S.fortress.x, S.fortress.y);
  S.sectors.forEach((s, i) => {
    const alive = s.nests.filter(n => n.alive).length;
    if (alive > 0) s.threat = Math.min(100, s.threat + 0.12 * alive * dtm / 5 + 0.02);
    else if (s.owner === 'player' && s.outpost && s.outpost.state === 'active') s.threat = Math.max(3, s.threat - 0.4);
    else s.threat = Math.max(2, s.threat - 0.1);
    // 생존자 상실
    if (s.survivor && s.survivor.state === 'waiting' && s.threat >= 92) {
      s.survivor.state = 'lost'; S.stats.lost++;
      logEvent(`${SECTORS[i].name}의 생존자 신호가 끊겼다. (영구 상실)`, 'bad');
    }
    // 거점 생산
    if (s.outpost && s.outpost.state === 'active') S.scrap += 3 * (1 + 0.2 * S.stats.rescued) * G.ps.scrapMul;
  });
  // 군락 확장: 위협이 높은 적 지역은 인접 지역으로 퍼진다
  S.sectors.forEach((s, i) => {
    if (s.owner !== 'enemy' || s.threat < 70 || Math.random() > 0.06) return;
    const cand = neighbors(i).filter(j => {
      const o = S.sectors[j];
      if (o.owner === 'enemy') return false;
      if (o.outpost && o.outpost.state === 'active') return false;
      if (j === fs) return false;
      return true;
    });
    if (!cand.length) return;
    const j = pick(cand), o = S.sectors[j], c = sectorCenter(j);
    let p = null;
    for (let k = 0; k < 20 && !p; k++) { const q = { x: c.x + rand(-700, 700), y: c.y + rand(-700, 700) }; if (!inLava(q.x, q.y, 60) && d2(q.x, q.y, S.player.x, S.player.y) > 900 * 900) p = q; }
    if (!p) return;
    const n = { x: p.x, y: p.y, hp: ENEMIES.nest.hp, alive: true, lvl: 1 };
    o.nests.push(n); o.owner = 'enemy'; o.threat = Math.max(o.threat, 35); o.cleared = false;
    spawnNestEntity(n, j);
    logEvent(`${SECTORS[i].name}의 군락이 ${SECTORS[j].name}(으)로 확장했다!`, 'bad');
  });
  // 적응 데이터 감쇠
  S.adapt.sd *= 0.97; S.adapt.pd *= 0.97;
}

// ---------- 습격 (웨이브) ----------
function raidTargets() {
  const t = [{ kind: 'fort', obj: S.fortress, w: 3, sec: sectorAt(S.fortress.x, S.fortress.y) }];
  S.sectors.forEach((s, i) => {
    if (s.outpost && s.outpost.state === 'active') {
      const th = Math.max(...neighbors(i).map(j => S.sectors[j].owner === 'enemy' ? S.sectors[j].threat : 0), 0);
      if (th > 15) t.push({ kind: 'outpost', obj: s.outpost, w: th / 15, sec: i });
    }
  });
  return t;
}
function updateRaids(dt) {
  S.raidT -= dt;
  if (!G.raid && S.raidT <= 16) {
    const ts = raidTargets(); const ws = {}; ts.forEach((t, i) => ws[i] = t.w);
    const tg = ts[+wpick(ws)];
    // 위협이 가장 높은 인접 적 지역 방향에서 습격
    const nb = neighbors(tg.sec).filter(j => S.sectors[j].owner === 'enemy');
    let ang, th;
    if (nb.length) {
      nb.sort((a, b) => S.sectors[b].threat - S.sectors[a].threat);
      const c = sectorCenter(nb[0]); ang = Math.atan2(c.y - tg.obj.y, c.x - tg.obj.x) + rand(-0.5, 0.5); th = S.sectors[nb[0]].threat;
    } else { ang = rand(0, TAU); th = 15 + minutes(); }
    const size = Math.min(90, Math.round(8 + minutes() * 0.9 + th * 0.18 + playerPower() * 0.35));
    G.raid = { tg, ang, th, size, warn: S.raidT, spawned: 0, t: 0 };
    const where = tg.kind === 'fort' ? '이동 요새' : `${SECTORS[tg.sec].name} 거점`;
    notify(`⚠ 습격 감지: ${where} — ${Math.round(S.raidT)}초 후 약 ${size}개체`, 'warn');
    SFX.play('alarm');
  }
  if (G.raid) {
    const r = G.raid;
    if (S.raidT <= 0) {
      r.t += dt;
      const want = Math.min(r.size, Math.floor(r.t / 7 * r.size) + 1);
      while (r.spawned < want && G.enemies.length < ENEMY_CAP) {
        const w = compWeights(r.th), type = wpick(w);
        const a = r.ang + rand(-0.6, 0.6), d = rand(800, 950);
        const x = clamp(r.tg.obj.x + Math.cos(a) * d, 40, WORLD - 40), y = clamp(r.tg.obj.y + Math.sin(a) * d, 40, WORLD - 40);
        const e = spawnEnemy(type, x, y, r.th);
        if (e) e.goal = r.tg.obj;
        r.spawned++;
      }
      if (r.spawned >= r.size || r.t > 12) {
        G.raid = null;
        S.raidT = Math.max(85, 150 - minutes() * 1.2) + rand(0, 35);
      }
    }
  }
}

// ---------- 영토 ----------
function checkSectorCleared(i) {
  const s = S.sectors[i];
  if (s.nests.some(n => n.alive)) return;
  if (s.owner === 'enemy') {
    s.owner = 'neutral'; s.cleared = true; s.threat = Math.min(s.threat, 20);
    logEvent(`${SECTORS[i].name}의 모든 군락을 제거했다. 거점 부지를 확보할 수 있다.`, 'good');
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
  SFX.play('build');
  logEvent(`${SECTORS[i].name}에 고정 거점을 건설했다. 영토 확보!`, 'good');
  saveGame(true);
}
function outpostDestroyed(i) {
  const s = S.sectors[i]; const o = s.outpost;
  o.state = 'ruined'; o.hp = 0; s.owner = 'enemy'; s.threat = Math.min(100, s.threat + 25); s.cleared = false;
  S.stats.outLost++;
  S.scrap = Math.max(0, S.scrap - 40);
  // 거점 주변 시설 파괴
  for (const st of S.structs) if (!st.wreck && d2(st.x, st.y, o.x, o.y) < 450 * 450 && st.home !== 'f') { st.wreck = true; st.hp = 0; }
  // 폐허 근처에 새 군락
  const a = rand(0, TAU), n = { x: o.x + Math.cos(a) * 320, y: o.y + Math.sin(a) * 320, hp: ENEMIES.nest.hp, alive: true, lvl: 1 };
  s.nests.push(n); spawnNestEntity(n, i);
  logEvent(`${SECTORS[i].name} 거점이 함락되어 폐허가 되었다. 영토 상실, 군락이 자리 잡았다.`, 'bad');
  addFx('boom', o.x, o.y, 160);
  saveGame(true);
}

// ---------- 패배: 영구적 세계 변화 ----------
function playerDowned() {
  const p = S.player, si = sectorAt(p.x, p.y), sec = S.sectors[si];
  if (S.player.traits.phoenix && S.phoenixT <= 0) {
    S.phoenixT = 120; p.hp = G.ps.maxhp * 0.6; p._iframe = 2;
    addFx('nova', p.x, p.y, 220, '#ffb347'); notify('불사의 맹세 발동!', 'good'); return;
  }
  S.stats.deaths++;
  const lost = Math.floor(S.scrap * 0.25);
  S.scrap -= lost;
  sec.threat = Math.min(100, sec.threat + 10);
  // 가장 가까운 군락이 강해진다
  let near = null, nd = 1e12;
  for (const s of S.sectors) for (const n of s.nests) if (n.alive) { const d = d2(n.x, n.y, p.x, p.y); if (d < nd) { nd = d; near = n; } }
  if (near && nd < 2000 * 2000) { near.lvl = Math.min(5, (near.lvl || 0) + 1); near.hp = ENEMIES.nest.hp * (1 + near.lvl * 0.25); const e = G.enemies.find(x => x.ref === near); if (e) { e.maxhp = near.hp; e.hp = near.hp; } }
  logEvent(`개척자 전투 불능 — 고철 ${lost} 손실, ${SECTORS[si].name} 위협 상승${near ? ', 인근 군락 강화' : ''}.`, 'bad');
  p._down = 3.2; p.hp = 0;
  G.flash = 1;
  saveGame(true);
}
function respawnPlayer() {
  const p = S.player, f = S.fortress;
  p.x = f.x; p.y = f.y + FORT_HH + 60; p.hp = G.ps.maxhp; p._down = 0; p._iframe = 2.5;
  // 요새 주변 적을 밀쳐낸다 (부활 직후 연속 사망 방지)
  for (const e of G.enemies) if (!e.still && e.type !== 'boss' && d2(e.x, e.y, p.x, p.y) < 300 * 300) { const a = Math.atan2(e.y - p.y, e.x - p.x); e.x += Math.cos(a) * 220; e.y += Math.sin(a) * 220; }
}
function fortressDown() {
  const f = S.fortress;
  S.stats.fortDown++;
  let n = 0;
  for (const s of S.structs) if (s.home === 'f' && !s.wreck) { s.wreck = true; s.hp = 0; n++; }
  f.hp = fortMaxHp() * 0.25; f.crippled = 120;
  S.sectors.forEach(s => { if (s.owner === 'enemy') s.threat = Math.min(100, s.threat + 5); });
  for (const e of G.enemies) if (!e.still && e.type !== 'boss' && d2(e.x, e.y, f.x, f.y) < 420 * 420) { const a = Math.atan2(e.y - f.y, e.x - f.x); e.x += Math.cos(a) * 260; e.y += Math.sin(a) * 260; hurtEnemy(e, 60, 'bolt', 'f'); }
  addFx('nova', f.x, f.y, 420, '#7fe0ff');
  logEvent(`이동 요새 심각한 피해! 장착 시설 ${n}기 작동 불능, 120초간 기능 저하. 수리가 필요하다.`, 'bad');
  saveGame(true);
}
function fortMaxHp() { return FORT_BASE_HP + 800 * (S.fortress.up.armor || 0) + (S.relics.includes('ancientplate') ? 500 : 0); }
function fortSlotCount() { return 6 + (S.fortress.up.slots ? 2 : 0); }
function fieldLimit() { return FIELD_LIMIT_BASE + 4 * (S.fortress.up.command || 0); }
function fieldCount() { return S.structs.filter(s => s.home !== 'f').length; }
