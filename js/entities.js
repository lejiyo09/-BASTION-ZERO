'use strict';
// ============================================================
// 엔티티 — 플레이어, 무기, 적 AI, 시설, 투사체, 속성 상호작용
// ============================================================

// ---------- 플레이어 능력치 ----------
function refreshStats() {
  const p = S.player.passives, R = id => S.relics.includes(id);
  G.ps = {
    maxhp: 100 + 20 * (p.armor || 0),
    speed: 215 * (1 + 0.08 * (p.speed || 0)) * (R('compass') ? 1.1 : 1),
    magnet: 120 * (1 + 0.3 * (p.magnet || 0)) * (R('compass') ? 1.2 : 1) * (1 + 0.4 * (S.fortress.up.magnet || 0)),
    cdr: Math.pow(0.93, p.cdr || 0),
    dmg: 1 + 0.1 * (p.dmg || 0),
    sdmg: 1 + 0.12 * (p.eng || 0),
    shp: 1 + 0.1 * (p.eng || 0),
    beaconR: 220 * (1 + 0.15 * (p.cmd || 0)) * (R('lens') ? 1.25 : 1) * (1 + 0.15 * (S.fortress.up.command || 0)),
    beaconB: 0.25 + 0.1 * (p.cmd || 0),
    scrapMul: 1 + 0.15 * (p.salv || 0),
    fireMul: (1 + 0.12 * (p.heat || 0)) * (R('emberheart') ? 1.25 : 1),
    burnExtra: 0.5 * (p.heat || 0),
    chain: R('stormcell') ? 1 : 0,
    frostMul: R('frostcore') ? 1.3 : 1,
  };
  if (typeof applyResearchStats === 'function') applyResearchStats(G.ps);
  if (typeof applyEquipStats === 'function') applyEquipStats(G.ps);
}
const mainElem = () => { const w = S.inv && (S.inv.eq.w[S.inv.hand] || S.inv.eq.w[0] || S.inv.eq.w[1]); return WEAPONS[w ? w.b : S.player.weapons[0].id].elem; };
const hasStruct = t => S.structs.some(s => s.type === t && !s.wreck);

// ---------- 적 생성 ----------
function spawnEnemy(type, x, y, threat, elite) {
  const BIG = type === 'nest' || type === 'boss' || type === 'guardian' || type === 'pylon' || type === 'core';
  if (G.enemies.length >= ENEMY_CAP && !BIG) return null;
  const d = ENEMIES[type];
  if (elite === undefined) elite = !BIG && Math.random() < threat / 380;
  const hm = BIG && type !== 'nest' ? 1 : hpMul(threat) * (elite ? 4 : 1);
  const e = {
    type, x, y, vx: 0, vy: 0, hp: d.hp * hm, maxhp: d.hp * hm, r: d.r * (elite ? 1.35 : 1), spd: d.spd * rand(0.9, 1.1) * (elite ? 0.92 : 1),
    dmg: d.dmg * (1 + threat / 200) * (elite ? 1.6 : 1), air: !!d.air, elite, dead: false, face: rand(0, TAU), ph: rand(0, TAU),
    atkCd: rand(0, 1), retarget: rand(0, 0.5), target: null, goal: null, burnT: 0, burnD: 0, chill: 0, frozen: 0, flash: 0, kbx: 0, kby: 0,
    under: type === 'burrower', shootCd: rand(1, 2.5), home: null, still: !!d.still, path: null, pi: 0, pathT: rand(0, 0.6),
  };
  if (elite) notifyOnce('elite', '정예 개체 출현!', 'warn');
  G.enemies.push(e);
  if (!BIG) foeOnSpawn(e);
  S.codex[type] = S.codex[type] || { seen: 0, kills: 0 }; S.codex[type].seen++;
  return e;
}
// 군락은 플레이어·요새·거점 근처 영토에서만 실체(적 개체)로 존재한다 (스트리밍). 먼 군락은 데이터로만 남는다.
const NEST_ON = 3000, NEST_OFF = 3800;
function nestFocus() {
  const P = S.player, f = S.fortress, a = [P.x, P.y, f.x, f.y];
  for (const s of S.sectors) if (s.outpost && s.outpost.state === 'active') a.push(s.outpost.x, s.outpost.y);
  return a;
}
function nearFocus(x, y, R, foc) { for (let k = 0; k < foc.length; k += 2) if (Math.abs(x - foc[k]) < R && Math.abs(y - foc[k + 1]) < R) return true; return false; }
function spawnNestEntity(n, sec, force) {
  if (n._e && !n._e.dead && G.enemies.includes(n._e)) return n._e;
  if (!force && !G.dg && !nearFocus(n.x, n.y, NEST_ON, nestFocus())) return null; // 멀면 나중에 다가갈 때 생긴다
  const e = spawnEnemy('nest', n.x, n.y, S.sectors[sec].threat, false);
  e.ref = n; e.sec = sec; e.maxhp = ENEMIES.nest.hp * (1 + (n.lvl || 0) * 0.25); e.hp = Math.min(n.hp, e.maxhp); e.spawnT = rand(1, 3); e.burstT = 0;
  n._e = e;
  return e;
}
function spawnAllNests() { G.nestStreamT = 0; streamNests(0, true); }
function streamNests(dt, now) {
  if (G.dg) return;
  G.nestStreamT = (G.nestStreamT || 0) - dt; if (G.nestStreamT > 0 && !now) return; G.nestStreamT = 1;
  const foc = nestFocus();
  // 멀어진 군락 개체는 상태(체력)를 데이터에 돌려주고 내린다
  for (let i = G.enemies.length - 1; i >= 0; i--) {
    const e = G.enemies[i];
    if (e.type !== 'nest' || e.dead || !e.ref || nearFocus(e.x, e.y, NEST_OFF, foc)) continue;
    e.ref.hp = e.hp; e.ref._e = null; G.enemies.splice(i, 1);
    if (e.guards) for (const g of e.guards) if (!g.dead) g.dead = true; // 수호체도 함께 데이터로 내려간다 (다시 다가가면 새로 붙는다)
  }
  // 가까워진 군락은 실체화
  S.sectors.forEach((s, i) => { for (const n of s.nests) if (n.alive && !(n._e && G.enemies.includes(n._e)) && nearFocus(n.x, n.y, NEST_ON, foc)) spawnNestEntity(n, i, true); });
}

// ---------- 피해 / 속성 상호작용 ----------
function hurtEnemy(e, dmg, elem, src, o) {
  if (e.dead || e.under) return;
  o = o || {};
  if (e.dgInv > 0) { if (Math.random() < 0.2) addText(e.x, e.y - e.r, '무적', '#ffffff', 0.8); return; }
  if (e.type === 'core' && e.shielded) { if (Math.random() < 0.2) addText(e.x, e.y - e.r, '방어막', '#c27aff', 0.9); return; }
  let m = (e.vulnT > 0 && e.warden ? 1.7 : 1) * foeDefMul(e, elem);
  const bio = SECTORS[sectorAt(e.x, e.y)].biome;
  if (elem === 'fire') m *= G.ps.fireMul * (bio === 'volcano' ? 1.15 : bio === 'snow' ? 0.85 : 1);
  if (o && o.oc) m *= 1.25;
  if (src === 'p') m *= G.ps.dmg;
  if (src === 's') m *= G.ps.sdmg;
  if (e.markT || e.weakT) m *= compDamageMul(e);
  if (RS('elitebane') && (e.elite || e.type === 'brute' || e.type === 'guardian' || e.type === 'boss')) m *= 1.18;
  if (RS('abyss') && (e.type === 'core' || e.type === 'pylon')) m *= 1.4;
  if (e.corrT > 0) m *= e.corrM || 1.35;                       // 부식(산성 웅덩이 · 부식성 박격포)
  if (src === 's' && e.tmark > 0) m *= e.tmarkM || 1.25;       // 표적 지휘탑 표식
  const st = o.st || (src === 's' ? G.curStruct : null);
  if (st && st.tm === 't_ap' && (e.elite || ENEMIES[e.type].heavy || e.type === 'boss' || e.type === 'guardian')) m *= 1.4;
  if (o.heavyM && (e.elite || ENEMIES[e.type].heavy || e.type === 'boss' || e.type === 'guardian')) m *= o.heavyM;
  // 얼음 + 화염 = 열충격, 얼음 + 물리 = 파쇄
  if (e.frozen > 0) {
    if (elem === 'fire') { m *= 2.5; e.frozen = 0; addText(e.x, e.y - e.r - 10, '열충격!', '#ffb36a', 1.1); }
    else if (elem === 'phys') {
      m *= 1.8;
      if (o.shatter || hasShardFrost(e)) { e.frozen = 0; addText(e.x, e.y - e.r - 10, '파쇄!', '#bdf0ff', 1.1); shardBurst(e.x, e.y, 45 * (G.ps.sdmg)); }
    }
  }
  // 보스 장갑: 전면 피해 70% 감소, 기절 중에는 약점 노출(1.8배)
  if (e.type === 'boss') {
    if (e.stun > 0) m *= 1.8;
    else if (o.ap) m *= 0.85;   // 철갑 · 레일: 전면 장갑 무시
    else {
      const sx = o.sx ?? S.player.x, sy = o.sy ?? S.player.y;
      const a = Math.atan2(sy - e.y, sx - e.x);
      if (Math.abs(angDiff(e.face, a)) < 1.25) { m *= 0.3; if (Math.random() < 0.15) addFx('spark', e.x + Math.cos(a) * e.r, e.y + Math.sin(a) * e.r, 6, '#fff'); }
      else if (Math.abs(angDiff(e.face + Math.PI, a)) < 0.9) m *= 1.5;
    }
  }
  if (e.type === 'shieldbug') m *= foeShieldMul(e, elem, o);
  if (e.type === 'nest' && e.guards) m *= nestGuardMul(e);
  const dd = dmg * m;
  e.hp -= dd; e.flash = 0.08;
  if (src === 's' || src === 'f') S.adapt.sd += dd; else S.adapt.pd += dd;
  if (elem === 'fire' && o.burn !== false) { e.burnT = 2.5 + G.ps.burnExtra; e.burnD = Math.max(e.burnD, (o.burnD || dmg * 0.4) * (ENEMIES[e.type].fireproof ? 0.4 : 1)); }
  if (elem === 'ice') addChill(e, (o.chill || 20) * (bio === 'snow' ? 1.25 : 1));
  if (st && st.tm === 't_cryo' && !e.dead) addChill(e, 12);
  if (o.chillA) addChill(e, o.chillA);
  if (o.kb && !ENEMIES[e.type].heavy && !e.still) { const a = Math.atan2(e.y - (o.sy ?? S.player.y), e.x - (o.sx ?? S.player.x)); e.kbx += Math.cos(a) * o.kb; e.kby += Math.sin(a) * o.kb; }
  if (dd >= 8 || Math.random() < 0.25) addText(e.x + rand(-6, 6), e.y - e.r, Math.round(dd), ELEM[elem] ? ELEM[elem].color : '#fff', dd > 80 ? 1.25 : 0.85);
  if (e.hp <= 0) killEnemy(e, elem, src, o);
}
function hasShardFrost(e) {
  for (const s of S.structs) if (s.type === 'frost' && s.mod === 'shard' && !s.wreck && d2(s.x, s.y, e.x, e.y) < 260 * 260) return true;
  return false;
}
function addChill(e, amt) {
  if (e.type === 'boss' || e.still || e.type === 'guardian') { e.chill = Math.min(60, e.chill + amt * 0.3); return; }
  e.chill += amt;
  if (e.chill >= 100) { e.chill = 0; e.frozen = e.elite ? 0.8 : 1.5; }
}
function shardBurst(x, y, dmg) {
  addFx('ring', x, y, 70, '#bdf0ff');
  for (let i = 0; i < 8; i++) addFx('spark', x, y, 10, '#e8fbff');
  queryEnemies(x, y, 75, G.tmp2).forEach(o => { if (!o.dead && d2(o.x, o.y, x, y) < (75 + o.r) ** 2) hurtEnemy(o, dmg, 'ice', 's', { chill: 25 }); });
}
function killEnemy(e, elem, src, o) {
  e.dead = true;
  const d = ENEMIES[e.type];
  S.stats.kills++;
  S.codex[e.type] = S.codex[e.type] || { seen: 0, kills: 0 }; S.codex[e.type].kills++;
  industryOnKill(e);
  S.ult = Math.min(100, S.ult + (e.type === 'nest' ? 15 : e.elite ? 4 : 1));
  // 드롭
  const xp = d.xp * (e.elite ? 5 : 1);
  if (e.type === 'nest' || e.type === 'boss' || e.type === 'guardian' || e.type === 'pylon' || e.type === 'core') { for (let i = 0; i < 12; i++) dropPickup('xp', e.x + rand(-40, 40), e.y + rand(-40, 40), xp / 12); }
  else dropPickup('xp', e.x, e.y, xp);
  let sc = d.scrap * (e.elite ? 6 : 1) * (src === 's' && S.player.traits.scraprain ? 1.5 : 1);
  while (sc > 0) { if (sc >= 1 || Math.random() < sc) dropPickup('scrap', e.x + rand(-14, 14), e.y + rand(-14, 14), Math.min(sc, 5) >= 1 ? Math.min(Math.floor(sc), 5) : 1); sc -= 5; }
  addFx('die', e.x, e.y, e.r, e.type === 'bloater' ? '#b9e04a' : '#ff8a3d');
  // 블로터: 독구름 / 화염+독 = 독성 폭발
  if (e.type === 'bloater') {
    if (e.burnT > 0 || elem === 'fire') {
      addText(e.x, e.y - 30, '독성 폭발!', '#c6ff6a', 1.3); addFx('boom', e.x, e.y, 130, '#9be15d'); SFX.play('boom');
      queryEnemies(e.x, e.y, 140, G.tmp2).slice().forEach(x => { if (x !== e && !x.dead && d2(x.x, x.y, e.x, e.y) < (130 + x.r) ** 2) hurtEnemy(x, 90 + e.maxhp * 0.4, 'poison', src); });
    } else G.clouds.push({ x: e.x, y: e.y, r: 85, t: 5 });
  }
  if (o && o.chainKill && S.player.traits.chainreact) chainLightning(e.x, e.y, 2, 20, 'p', null);
  foeOnKill(e, elem, src);
  if (e.type === 'nest') nestKilled(e);
  if (e.ib) ibOnKill(e);
  if (e.type === 'boss') bossKilled(e);
  if (e.type === 'guardian') guardianKilled(e);
  if (e.type === 'core') coreKilled(e);
  if (e.type === 'pylon') { S.story.pylons[e.pi] = 0; addFx('boom', e.x, e.y, 180, '#c27aff'); logEvent(`공명 첨탑 파괴 (${S.story.pylons.filter(h => h > 0).length}기 남음)`, 'good'); if (!S.story.pylons.some(h => h > 0)) radio('lumen', '모든 첨탑 정지! 방어기의 방어막이 사라졌습니다!'); }
  storyHook('kill', e);
  if (e.elite && Math.random() < 0.3) dropPickup('scrap', e.x, e.y, 25);
  if (typeof enemyLoot === 'function' && S.inv && !(e.type === 'swarm' && e.minion)) enemyLoot(e, src);
}
function nestKilled(e) {
  e.ref.alive = false; e.ref.hp = 0;
  SFX.play('boom'); addFx('boom', e.x, e.y, 150, '#ff6a2a'); G.shake = Math.max(G.shake, 10);
  const s = S.sectors[e.sec]; s.threat = Math.max(0, s.threat - 12);
  for (let i = 0; i < 6; i++) dropPickup('scrap', e.x + rand(-50, 50), e.y + rand(-50, 50), 5);
  logEvent(`${SECTORS[e.sec].name}의 네스트를 파괴했다.`, 'good');
  checkSectorCleared(e.sec);
}

// ---------- 공용 쿼리 ----------
function queryEnemies(x, y, r, out) { return G.eGrid.query(x, y, r + 70, out); }
function nearestEnemy(x, y, r, filter) {
  let best = null, bd = r * r;
  const c = queryEnemies(x, y, r, G.tmp);
  for (const e of c) {
    if (e.dead || e.under) continue;
    if (filter && !filter(e)) continue;
    const dd = d2(x, y, e.x, e.y); if (dd < bd) { bd = dd; best = e; }
  }
  return best;
}
function nearestN(x, y, r, n) {
  const c = queryEnemies(x, y, r, G.tmp).filter(e => !e.dead && !e.under && d2(x, y, e.x, e.y) < r * r);
  c.sort((a, b) => d2(x, y, a.x, a.y) - d2(x, y, b.x, b.y));
  return c.slice(0, n);
}

// ---------- 번개 연쇄 (번개 + 금속: 방벽을 통해 전도) ----------
function chainLightning(x, y, n, dmg, src, first, opt) {
  opt = opt || {};
  const hit = new Set(); let cx = x, cy = y, cur = first;
  const range = 170, relay = opt.conduct ? 260 : 190;
  if (SECTORS[sectorAt(x, y)].biome === 'city') n += 1; // 폐허 도시: 금속 잔해로 연쇄 +1
  if (cur) { G.bolts.push(mkBolt(x, y, cur.x, cur.y, opt.col)); hurtEnemy(cur, dmg, 'bolt', src, { chainKill: true, sx: x, sy: y }); hit.add(cur); cx = cur.x; cy = cur.y; }
  for (let k = 0; k < n; k++) {
    let nx = nearestEnemy(cx, cy, range, e => !hit.has(e));
    let viaWall = null;
    if (!nx) {
      // 방벽 전도
      let bw = null, bd = relay * relay;
      for (const s of G.sGrid.query(cx, cy, relay + 60, G.tmp3)) if (STRUCTS[s.type].cat === 'wall' && !s.wreck && !hit.has(s)) { const dd = d2(cx, cy, s.x, s.y); if (dd < bd) { bd = dd; bw = s; } }
      if (bw) { hit.add(bw); const n2 = nearestEnemy(bw.x, bw.y, relay, e => !hit.has(e)); if (n2) { viaWall = bw; nx = n2; } }
    }
    if (!nx) break;
    if (viaWall) {
      G.bolts.push(mkBolt(cx, cy, viaWall.x, viaWall.y, '#d6f6ff')); G.bolts.push(mkBolt(viaWall.x, viaWall.y, nx.x, nx.y, '#d6f6ff'));
      addFx('spark', viaWall.x, viaWall.y, 8, '#bff');
      const wm = (opt.conduct ? 1.6 : 1.2) * (viaWall.type === 'wallE' ? (viaWall.mod === 'pylon' ? 1.8 : 1.4) : 1);
      hurtEnemy(nx, dmg * wm, 'bolt', src, { chainKill: true, sx: viaWall.x, sy: viaWall.y });
    } else {
      G.bolts.push(mkBolt(cx, cy, nx.x, nx.y, opt.col));
      hurtEnemy(nx, dmg, 'bolt', src, { chainKill: true, sx: cx, sy: cy });
    }
    hit.add(nx); cx = nx.x; cy = nx.y; dmg *= 0.9;
  }
}
function mkBolt(x0, y0, x1, y1, col) {
  const pts = [[x0, y0]], n = Math.max(3, Math.floor(dist(x0, y0, x1, y1) / 22));
  const nxv = -(y1 - y0), nyv = x1 - x0, L = Math.hypot(nxv, nyv) || 1;
  for (let i = 1; i < n; i++) { const t = i / n, j = rand(-12, 12); pts.push([lerp(x0, x1, t) + nxv / L * j, lerp(y0, y1, t) + nyv / L * j]); }
  pts.push([x1, y1]);
  return { pts, t: 0.16, col: col || '#9fe6ff' };
}
function lightningStrike(x, y, dmg, r, src) {
  G.bolts.push(mkBolt(x + rand(-40, 40), y - 420, x, y, '#e8fbff'));
  G.bolts.push(mkBolt(x + rand(-40, 40), y - 420, x, y, '#8fe0ff'));
  addFx('ring', x, y, r, '#bff'); addFx('flashc', x, y, r * 1.4, '#9fe6ff');
  queryEnemies(x, y, r, G.tmp2).slice().forEach(e => { if (!e.dead && d2(e.x, e.y, x, y) < (r + e.r) ** 2) hurtEnemy(e, dmg, 'bolt', src, { sx: x, sy: y }); });
  SFX.play('zap');
}
function explode(x, y, r, dmg, elem, src, opt) {
  addFx('boom', x, y, r, elem === 'fire' ? '#ff7a2a' : '#ffcf7a');
  SFX.play('boom');
  queryEnemies(x, y, r, G.tmp2).slice().forEach(e => {
    if (e.dead || (e.air && opt && opt.ground)) return;
    if (d2(e.x, e.y, x, y) < (r + e.r) ** 2) hurtEnemy(e, dmg, elem, src, Object.assign({ sx: x, sy: y, aoe: true }, opt));
  });
}

// ---------- 투사체 ----------
function proj(o) { o.life = o.life ?? 1.2; o.hit = null; G.projs.push(o); return o; }
function updateProjs(dt) {
  const P = S.player;
  for (let i = G.projs.length - 1; i >= 0; i--) {
    const b = G.projs[i];
    b.life -= dt;
    if (b.kind === 'shell') { // 곡사 포탄
      b.t += dt;
      if (b.t >= b.dur) {
        G.curStruct = b.st || null;
        explode(b.tx, b.ty, b.splash, b.dmg, b.elem, b.src || 's', { ground: true, burn: true, st: b.st });
        if (b.onLand) b.onLand(b);
        G.curStruct = null;
        if (b.cluster) for (let k = 0; k < 4; k++) { const a = k / 4 * TAU + rand(0, 1); setTimeoutGame(0.15 + k * 0.08, () => explode(b.tx + Math.cos(a) * 70, b.ty + Math.sin(a) * 70, 50, b.dmg * 0.4, 'phys', 's', { ground: true })); }
        if (b.incend) G.patches.push({ x: b.tx, y: b.ty, r: 70, t: 4, dps: 22, src: 's' });
        G.projs.splice(i, 1);
      }
      continue;
    }
    if (b.kind === 'glob') { // 적 독액
      b.x += b.vx * dt; b.y += b.vy * dt;
      let done = b.life <= 0;
      if (!done && !P._down && d2(b.x, b.y, P.x, P.y) < (14 + b.r) ** 2) { const pois = !b.elem || b.elem === 'poison'; hurtPlayer(b.dmg, pois ? 'poison' : 'ranged'); if (pois && !(G.ps.fx && G.ps.fx.bio) && !((P._antiT || 0) > 0)) P._poison = 3; done = true; }
      if (!done && navAt(b.x, b.y) === 1 && !b.col) done = true;
      if (!done) {
        const s = structAtPoint(b.x, b.y, 8);
        if (s) { damageStruct(s, b.dmg * 1.2, null); done = true; }
      }
      if (done) { addFx('splat', b.x, b.y, 18, b.col || '#a6e05a'); G.projs.splice(i, 1); }
      continue;
    }
    if (b.kind === 'flak') {
      b.x += b.vx * dt; b.y += b.vy * dt;
      if (b.life <= 0) {
        addFx('ring', b.x, b.y, b.splash, '#ffd27a'); addFx('spark', b.x, b.y, 6, '#ffe2a0');
        queryEnemies(b.x, b.y, b.splash, G.tmp2).slice().forEach(e => { if (!e.dead && e.air && d2(e.x, e.y, b.x, b.y) < (b.splash + e.r) ** 2) hurtEnemy(e, b.dmg, 'phys', 's', { sx: b.x, sy: b.y, oc: b.oc }); });
        G.projs.splice(i, 1);
      }
      continue;
    }
    if (b.homing && b.homing.dead === false) {
      const a = Math.atan2(b.homing.y - b.y, b.homing.x - b.x), sp = Math.hypot(b.vx, b.vy);
      b.vx = lerp(b.vx, Math.cos(a) * sp, Math.min(1, dt * 12)); b.vy = lerp(b.vy, Math.sin(a) * sp, Math.min(1, dt * 12));
    }
    b.x += b.vx * dt; b.y += b.vy * dt;
    let remove = b.life <= 0;
    if (!remove) {
      const c = queryEnemies(b.x, b.y, b.r, G.tmp);
      for (const e of c) {
        if (e.dead || e.under || (e.air && b.ground)) continue;
        if (b.hit && b.hit.has(e)) continue;
        if (d2(b.x, b.y, e.x, e.y) > (e.r + b.r) ** 2) continue;
        let dmg = b.dmg;
        // 약점 사격: 탄이 적 중심선 가까이 지나가면 (머리·핵) 추가 피해
        if (b.weak) { const sp = Math.hypot(b.vx, b.vy) || 1, perp = Math.abs((e.x - b.x) * b.vy - (e.y - b.y) * b.vx) / sp; if (perp < e.r * b.wz) { dmg *= b.weak; addText(e.x, e.y - e.r - 14, '약점!', '#ffe14a', 1); } }
        if (b.st) G.curStruct = b.st;
        hurtEnemy(e, dmg, b.elem, b.src, { kb: b.kb, shatter: b.shatter, sx: b.x - b.vx * 0.05, sy: b.y - b.vy * 0.05, burnD: b.burnD, oc: b.oc, ap: b.ap, heavyM: b.heavyM, chillA: b.chillA, st: b.st });
        if (b.st) G.curStruct = null;
        if (b.crit && Math.random() < 0.5) addText(e.x + 10, e.y - e.r - 4, '치명타', '#ff9a4a', 0.8);
        if (b.leech && Math.random() < b.leech) { P.hp = Math.min(G.ps.maxhp, P.hp + 3); }
        if (b.onHit) b.onHit(b, e);
        if (b.splash) explode(b.x, b.y, b.splash, b.dmg * 0.5, b.elem, b.src);
        if (b.pierce > 0) { b.pierce--; (b.hit = b.hit || new Set()).add(e); }
        else { remove = true; break; }
      }
      if (!remove && b.src === 'p' && b.kind !== 'spear' && navAt(b.x, b.y) === 1) remove = true; // 지형에 막힘
      if (!remove && G.ib && b.src === 'p' && ibProjHit(b)) remove = true; // 실내 폭발 드럼통
    }
    if (remove) G.projs.splice(i, 1);
  }
}
// 게임 시간 기준 지연 실행
const timers = [];
function setTimeoutGame(t, fn) { timers.push({ t, fn }); }
function updateTimers(dt) { for (let i = timers.length - 1; i >= 0; i--) { timers[i].t -= dt; if (timers[i].t <= 0) { const f = timers[i].fn; timers.splice(i, 1); f(); } } }

// ---------- 무기 ----------
const WEAPON_FN = {
  spear(w, dt, P) {
    w._t = (w._t || 0) - dt;
    if (w._t <= 0) {
      const n = w.lv >= 4 ? 2 : 1, ts = nearestN(P.x, P.y, 440, n);
      if (ts.length) {
        w._t = (1.15 - 0.06 * w.lv) * G.ps.cdr;
        const chains = Math.floor((w.lv + 1) / 2) + G.ps.chain + (w.evo ? 1 : 0), dmg = 16 + 7 * w.lv;
        for (const t of ts) {
          const a = Math.atan2(t.y - P.y, t.x - P.x);
          proj({ kind: 'spear', x: P.x, y: P.y, vx: Math.cos(a) * 950, vy: Math.sin(a) * 950, r: 8, dmg, elem: 'bolt', src: 'p', life: 0.7, homing: t,
            onHit: (b, e) => chainLightning(e.x, e.y, chains, dmg * 0.7, 'p', null) });
        }
        SFX.play('zap');
      }
    }
    if (w.evo) {
      w._e = (w._e || 2) - dt;
      if (w._e <= 0) {
        w._e = 3.6 * G.ps.cdr;
        const ts = nearestN(P.x, P.y, 520, 12); for (let k = 0; k < Math.min(5, ts.length); k++) { const t = ts.splice(randi(0, ts.length - 1), 1)[0]; lightningStrike(t.x, t.y, 110 + 10 * w.lv, 75, 'p'); }
      }
    }
  },
  scatter(w, dt, P) {
    w._t = (w._t || 0) - dt;
    // 총기류: 자동 사격 없음 — 좌클릭을 누르고 있는 동안만 마우스 방향으로 발사
    if (w._t > 0 || !G.firing || G.build || G.channel) return;
    w._t = (0.95 - 0.05 * w.lv) * G.ps.cdr;
    const mw = screenToWorld(INPUT.mx, INPUT.my), a = Math.atan2(mw.y - P.y, mw.x - P.x);
    P._aim = a;
    const n = 5 + w.lv;
    for (let i = 0; i < n; i++) {
      const aa = a + (i / (n - 1) - 0.5) * 0.6 + rand(-0.04, 0.04), sp = rand(640, 760);
      proj({ kind: 'pellet', x: P.x + Math.cos(a) * 16, y: P.y + Math.sin(a) * 16, vx: Math.cos(aa) * sp, vy: Math.sin(aa) * sp, r: 5, dmg: 8 + 3 * w.lv, elem: 'phys', src: 'p', life: 0.42, kb: 70, pierce: w.evo ? 3 : 0, shatter: w.evo });
    }
    addFx('muzzle', P.x + Math.cos(a) * 22, P.y + Math.sin(a) * 22, 22, '#ffd27a', a);
    G.shake = Math.max(G.shake, 2.5); SFX.play('scatter');
  },
  censer(w, dt, P) {
    const n = 2 + Math.floor(w.lv / 2) + (w.evo ? 2 : 0), R = 85 + 6 * w.lv, orbR = w.evo ? 19 : 14;
    w._a = (w._a || 0) + dt * 2.8;
    w._orbs = w._orbs || []; w._orbs.length = n;
    let boost = 1;
    if (w.evo) for (const s of S.structs) if (s.type === 'gen' && !s.wreck && d2(s.x, s.y, P.x, P.y) < 300 * 300) { boost = 1.4; break; }
    const dmg = (9 + 4 * w.lv) * boost;
    w._p = (w._p || 0) - dt;
    const drop = w.evo && w._p <= 0; if (drop) w._p = 1.2;
    for (let i = 0; i < n; i++) {
      const ang = w._a + i * TAU / n, ox = P.x + Math.cos(ang) * R, oy = P.y + Math.sin(ang) * R;
      w._orbs[i] = [ox, oy, orbR];
      if (drop) G.patches.push({ x: ox, y: oy, r: 42, t: 2.6, dps: 16 + 3 * w.lv, src: 'p' });
      const c = queryEnemies(ox, oy, orbR, G.tmp);
      for (const e of c) {
        if (e.dead || e.under || d2(ox, oy, e.x, e.y) > (orbR + e.r) ** 2) continue;
        if ((e._hc || 0) > G.t) continue;
        e._hc = G.t + 0.35;
        hurtEnemy(e, dmg, 'fire', 'p', { kb: 25, sx: P.x, sy: P.y, burnD: dmg * 0.45 });
      }
    }
  },
};

// ---------- 플레이어 ----------
function hurtPlayer(d, kind, src) {
  const P = S.player;
  if (P._down || (P._iframe || 0) > 0 || (P._dash || 0) > 0) return false;
  if (S.inv) { d = armorDamage(d, kind || 'hazard', src); if (d <= 0) return false; }
  if (P._useT > 0 && d > 6) { P._useT = 0; P._useFn = null; notify('피격 — 회복품 사용이 끊겼다.', 'warn'); }
  P.hp -= d; P._iframe = 0.3; P._hurt = 0.25; G.shake = Math.max(G.shake, 5); SFX.play('hurt');
  if (G.channel && G.channel.tough) { G.channel.t = Math.min(G.channel.t0, G.channel.t + 0.25); } // 던전 장치 조작: 맞으면 지연만
  else if (G.channel) { G.channel = null; notify('작업이 중단되었다.', 'warn'); }
  if (P.hp <= 0) playerDowned();
  return true;
}
function updatePlayer(dt) {
  const P = S.player, ps = G.ps;
  if (P._down > 0) { P._down -= dt; if (P._down <= 0) respawnPlayer(); return; }
  P._iframe = Math.max(0, (P._iframe || 0) - dt); P._hurt = Math.max(0, (P._hurt || 0) - dt);
  P._dashCd = Math.max(0, (P._dashCd || 0) - dt); P._qCd = Math.max(0, (P._qCd || 0) - dt);
  S.phoenixT = Math.max(0, S.phoenixT - dt);
  let mx = 0, my = 0; const K = INPUT.keys;
  if (K.KeyW || K.ArrowUp) my -= 1; if (K.KeyS || K.ArrowDown) my += 1; if (K.KeyA || K.ArrowLeft) mx -= 1; if (K.KeyD || K.ArrowRight) mx += 1;
  const l = Math.hypot(mx, my); if (l > 1) { mx /= l; my /= l; }
  P._moving = l > 0.1;
  const hz = hazAt(P.x, P.y);
  const bogFree = ps.fx && ps.fx.bio;
  let sp = ps.speed * (onRoad(P.x, P.y) ? 1.25 : 1) * (P._poison > 0 ? 0.85 : 1) * (hz && hz.k === 'ice' ? 0.78 : hz && hz.k === 'bog' && !bogFree ? 0.7 : hz && TERR_HAZ_FX[hz.k] ? TERR_HAZ_FX[hz.k].slow : 1) * terrWevSlow(P) * (G.dg ? dgSlowMul(P) : 1) * ((P._chillT || 0) > 0 ? 0.7 : 1);
  if (P._chillT > 0) P._chillT -= dt;
  sp *= ((P._gunSlowT || 0) > 0 ? 0.82 : 1) * ((P._stimT || 0) > 0 ? 1.25 : 1) * ((P._hasteT || 0) > 0 ? 1.2 : 1) * ((P._useT || 0) > 0 ? 0.6 : 1);
  P._hasteT = Math.max(0, (P._hasteT || 0) - dt);
  if (P._dash > 0) { P._dash -= dt; sp = 820; mx = P._dx; my = P._dy; if (Math.random() < 0.8) addFx('smoke', P.x, P.y, 10, 'rgba(200,190,170,0.5)'); }
  P.x = clamp(P.x + mx * sp * dt, 20, (G.ib ? PHYS : WORLD) - 20); P.y = clamp(P.y + my * sp * dt, 20, WORLD - 20);
  if (P._moving) P._lastDir = Math.atan2(my, mx);
  // 조준
  const mw = screenToWorld(INPUT.mx, INPUT.my);
  P._aim = G.mouseAim ? Math.atan2(mw.y - P.y, mw.x - P.x) : (P._lastDir ?? -Math.PI / 2);
  // 충돌: 시설, 요새, 거점
  collide(P, 14, 'player');
  // 환경 피해: 용암 · 독성 늪 · 빙판
  if (hz && !(P._dash > 0)) {
    P._lavaT = (P._lavaT || 0) - dt;
    if (P._lavaT <= 0) {
      if (hz.k === 'lava') { P._lavaT = 0.4; hurtPlayer(7, 'hazard'); notifyOnce('lava', '용암 위에 서 있다! 화상 피해', 'warn'); }
      else if (hz.k === 'bog') { P._lavaT = 0.5; if (!S.story.flags.ecoTruth && !bogFree) P._poison = Math.max(P._poison || 0, 1.2); notifyOnce('bog', '독성 늪 — 이동 둔화' + (S.story.flags.ecoTruth ? '' : ' · 중독'), 'warn'); }
      else if (hz.k === 'ice') { P._lavaT = 1; notifyOnce('ice', '빙판 — 이동 둔화', 'info'); }
      else if (TERR_HAZ_FX[hz.k]) { const fx = TERR_HAZ_FX[hz.k]; P._lavaT = 0.5; if (fx.dmg) hurtPlayer(fx.dmg, 'hazard'); notifyOnce('hz' + hz.k, fx.note, fx.dmg ? 'warn' : 'info'); }
    }
  }
  // 독
  if (P._poison > 0) { P._poison -= dt; P._pt = (P._pt || 0) - dt; if (P._pt <= 0) { P._pt = 0.5; P.hp -= 2.5; if (P.hp <= 0) playerDowned(); } }
  if (!bogFree) for (const c of G.clouds) if (d2(P.x, P.y, c.x, c.y) < c.r * c.r) P._poison = Math.max(P._poison || 0, 1);
  // 무기 · 장비 (활성 무기 2칸 · 회복품 · 투척 · 장판)
  if (S.inv) updateEquipment(dt, P); else for (const w of P.weapons) WEAPON_FN[w.id](w, dt, P);
  P.hp = Math.min(P.hp, ps.maxhp);
}
function doDash() {
  const P = S.player; if (P._down || P._dashCd > 0) return;
  const a = P._moving ? P._lastDir : P._aim;
  P._dx = Math.cos(a); P._dy = Math.sin(a); P._dash = 0.17; P._dashCd = 1.1 * G.ps.cdr * (G.ps.dashCdM || 1); SFX.play('dash');
  P._dashBuffT = 2; if (G.ps.dashShield) P._shield = Math.min(80, (P._shield || 0) + G.ps.dashShield);
}
function doNova() {
  const P = S.player; if (P._down || P._qCd > 0) return;
  P._qCd = 9 * G.ps.cdr;
  const el = mainElem(), col = ELEM[el].color, r = 170;
  addFx('nova', P.x, P.y, r, col); SFX.play('nova'); G.shake = Math.max(G.shake, 6);
  const dmg = 40 + 6 * P.lv;
  queryEnemies(P.x, P.y, r, G.tmp2).slice().forEach(e => {
    if (e.dead || d2(e.x, e.y, P.x, P.y) > (r + e.r) ** 2) return;
    hurtEnemy(e, dmg, el, 'p', { kb: 260, burnD: dmg * 0.3 });
    if (el === 'bolt') G.bolts.push(mkBolt(P.x, P.y, e.x, e.y));
  });
  for (const p of G.projs) if (p.kind === 'glob' && d2(p.x, p.y, P.x, P.y) < r * r) p.life = 0;
}
function doUltimate() {
  const P = S.player, f = S.fortress;
  if (P._down || S.ult < 100) return;
  if (G.dg) { notify('지하에는 요새 포격이 닿지 않는다.', 'warn'); return; }
  if (f.crippled > 0) { notify('요새 기능 저하 중 — 일제 포격 불가', 'warn'); return; }
  S.ult = 0;
  const ts = nearestN(P.x, P.y, 700, 34);
  notify('요새 일제 포격!', 'good'); SFX.play('alarm');
  if (!ts.length) { for (let i = 0; i < 12; i++) ts.push({ x: P.x + rand(-400, 400), y: P.y + rand(-400, 400) }); }
  ts.forEach((t, i) => {
    const tx = t.x, ty = t.y;
    proj({ kind: 'shell', x: f.x, y: f.y - 20, tx, ty, t: -i * 0.06, dur: 0.85, dmg: 160 + 12 * P.lv, splash: 95, elem: mainElem() === 'fire' ? 'fire' : 'phys', ult: true });
  });
}
function placeBeacon(x, y) {
  const P = S.player;
  if (d2(x, y, P.x, P.y) > 600 * 600) { const a = Math.atan2(y - P.y, x - P.x); x = P.x + Math.cos(a) * 600; y = P.y + Math.sin(a) * 600; }
  G.beacon = { x, y, t: 0, pulse: 0 };
  addFx('ring', x, y, G.ps.beaconR, ELEM[mainElem()].color); SFX.play('build');
}

// ---------- 시설 ----------
function structAtPoint(x, y, pad) {
  const c = G.sGrid.query(x, y, 40 + pad, G.tmp2);
  for (const s of c) if (!s.wreck && d2(x, y, s.x, s.y) < (STRUCTS[s.type].r + pad) ** 2) return s;
  return null;
}
// 방어막 생성기 흡수
function shieldAbsorb(x, y, d, attacker) {
  for (const g of G.shields || []) {
    if (g.wreck || !(g._sp > 0)) continue;
    const r = STRUCTS.shield.range + (g.lv - 1) * 20;
    if (d2(g.x, g.y, x, y) > r * r) continue;
    const a = Math.min(g._sp, d); g._sp -= a; d -= a; g._sh = 0.25;
    if (g.mod === 'reflect' && attacker && !attacker.dead && attacker.hp !== undefined && attacker.type) hurtEnemy(attacker, a * 0.3, 'bolt', 's', { sx: g.x, sy: g.y });
    if (d <= 0) return 0;
  }
  return d;
}
function damageStruct(s, d, attacker) {
  if (s.wreck) return;
  const def = STRUCTS[s.type];
  d = shieldAbsorb(s.x, s.y, d, attacker);
  if (d <= 0) return;
  const arm = (def.armor || 0) + (def.cat === 'wall' && RS('wallres') ? 0.1 : 0); if (arm) d *= 1 - arm;
  s.hp -= d; s._hit = 0.15;
  // 전기 방벽 반격
  if (s.type === 'wallE' && s._pw && attacker && attacker.type && !attacker.dead && (s._zap || 0) <= G.t) {
    s._zap = G.t + 0.6;
    const dm = 25 * (s.mod === 'pylon' ? 2 : 1) * (1 + 0.3 * (s.lv - 1));
    G.bolts.push(mkBolt(s.x, s.y, attacker.x, attacker.y, '#bff'));
    hurtEnemy(attacker, dm, 'bolt', 's', { sx: s.x, sy: s.y });
    if (s.mod === 'arc') chainLightning(attacker.x, attacker.y, 2, dm * 0.7, 's', null);
  }
  if (s.hp <= 0) {
    s.hp = 0; s.wreck = true; S.stats.structLost++; s._rb = 0;
    addFx('boom', s.x, s.y, 60); SFX.play('break');
    if (def.cat === 'wall') G.navDirty = true;
    if (s.type === 'decoy' && s.mod === 'boom') explode(s.x, s.y, 160, 300, 'fire', 's');
    if (s.type === 'pwrcore') pwrcoreBlast(s);
    if (s.temp) { S.structs.splice(S.structs.indexOf(s), 1); return; }
    notifyOnce('wreck' + s.id, `${def.name} 파괴됨 — 수리 전까지 작동하지 않는다`, 'bad');
  }
}
// ---------- 동력망: 발전기마다 용량을 가까운 시설부터 배분 ----------
function computePower() {
  const live = S.structs.filter(s => !s.wreck && !s.offline);
  for (const s of live) { s._pw = 0; s._oc = false; s._bw = false; }
  const f = S.fortress;
  // 요새 동력로: 장착 시설에 용량 10
  if (f.up.power && !f.crippled) { let cap = 10; for (const s of live) if (s.home === 'f' && STRUCTS[s.type].energy && cap >= sEnergy(s)) { cap -= sEnergy(s); s._pw = 2; } }
  const gens = live.filter(s => s.type === 'gen' || s.type === 'pwrcore');
  G.powerUse = 0; G.powerCap = 0;
  for (const g of gens) {
    const core = g.type === 'pwrcore';
    let cap = core ? pwrcoreCap(g) : (g.mod === 'amp' ? 10 : STRUCTS.gen.cap) + (g.lv - 1) * 2 + (RS('rescoil') ? 2 : 0) + terrGenBonus(g); G.powerCap += cap;
    const r = core ? pwrcoreRange(g) : STRUCTS.gen.range * (g.mod === 'amp' ? 1.25 : 1);
    const want = live.filter(s => !s._pw && !s.off && s !== g && sEnergy(s) > 0 && d2(g.x, g.y, s.x, s.y) < r * r).sort((a, b) => d2(g.x, g.y, a.x, a.y) - d2(g.x, g.y, b.x, b.y));
    for (const s of want) { const e = sEnergy(s); if (cap < e) continue; cap -= e; s._pw = 1; s._oc = g.mod === 'overcharge' || g.mod === 'overdrive'; s._gen = g; G.powerUse += e; }
    g._load = (core ? pwrcoreCap(g) : (g.mod === 'amp' ? 10 : STRUCTS.gen.cap) + (g.lv - 1) * 2 + (RS('rescoil') ? 2 : 0) + terrGenBonus(g)) - cap;
  }
  // 보루형 강화 방벽: 인접 포탑 피해 +20%
  for (const w of live) if (w.type === 'wallR' && w.mod === 'bulwark') for (const s of live) if (STRUCTS[s.type].cat === 'atk' && d2(w.x, w.y, s.x, s.y) < 120 * 120) s._bw = true;
  G.shields = live.filter(s => s.type === 'shield');
}
function isPowered(s) { return s._pw || 0; }
function beaconLink(s) { return G.beacon && d2(s.x, s.y, G.beacon.x, G.beacon.y) < 650 * 650; }
function turretTarget(s, range, air, mode) {
  const bl = beaconLink(s);
  let best = null, bd = 1e12;
  const c = queryEnemies(s.x, s.y, range, G.tmp);
  for (const e of c) {
    if (e.dead || e.under || (e.air && !air) || (mode === 'air' && !e.air)) continue;
    const dd = d2(s.x, s.y, e.x, e.y);
    if (dd > (range + e.r) ** 2) continue;
    let score = dd;
    if (bl && d2(e.x, e.y, G.beacon.x, G.beacon.y) < G.ps.beaconR ** 2) score -= 1e7;
    if (e.type === 'boss' || e.type === 'guardian') score -= 2e5;
    if (mode === 'heavy') score = -e.maxhp * (e.elite ? 3 : 1) - (bl && d2(e.x, e.y, G.beacon.x, G.beacon.y) < G.ps.beaconR ** 2 ? 1e7 : 0) + dd * 0.001;
    if (e.type === 'core' && e.shielded) score += 1e8;
    if (e.tmark > 0) score -= 5e6;   // 표적 지휘탑이 지정한 적 우선
    if (score < bd) { bd = score; best = e; }
  }
  return best;
}
const STRUCT_FN = {
  cannon(s, dt, d, rate, dm, bl) {
    const t = turretTarget(s, d.range + (s.lv - 1) * 20, true); if (!t) return;
    s._aim = Math.atan2(t.y - s.y, t.x - s.x);
    if (s._cd > 0) return;
    s._cd = d.rate / rate / (s.mod === 'rapid' ? 1.6 : 1);
    const el = bl ? mainElem() : 'phys';
    const side = (s._side = -(s._side || 1));
    const ox = s.x + Math.cos(s._aim) * 20 + Math.cos(s._aim + Math.PI / 2) * 5 * side, oy = s.y + Math.sin(s._aim) * 20 + Math.sin(s._aim + Math.PI / 2) * 5 * side;
    proj({ kind: 'bullet', x: ox, y: oy, vx: Math.cos(s._aim) * 1100, vy: Math.sin(s._aim) * 1100, r: 4, dmg: d.dmg * dm, elem: el, src: 's', life: 0.45, splash: s.mod === 'burst' ? 45 : 0, oc: s._oc,
      onHit: el === 'bolt' ? (b, e) => chainLightning(e.x, e.y, 1, b.dmg * 0.6, 's', null) : null, burnD: el === 'fire' ? 6 : undefined });
    addFx('muzzle', ox, oy, 10, '#ffd27a', s._aim); SFX.play('shot');
  },
  tesla(s, dt, d, rate, dm, bl) {
    if (s._cd > 0) return;
    const t = turretTarget(s, d.range + (s.lv - 1) * 15, true); if (!t) return;
    s._cd = d.rate / rate;
    let chains = d.chains + (s.lv - 1) + (s.mod === 'overload' ? 3 : 0) + G.ps.chain;
    if (bl && mainElem() === 'bolt') chains += 2;
    const sp = S.player.weapons.find(w => w.id === 'spear' && w.evo);
    if (sp && d2(s.x, s.y, S.player.x, S.player.y) < 520 * 520) chains += 2;
    chainLightning(s.x, s.y - 26, chains, d.dmg * dm, 's', t, { conduct: s.mod === 'conduct' });
    SFX.play('zap');
  },
  mortar(s, dt, d, rate, dm, bl) {
    if (s._cd > 0) return;
    const t = turretTarget(s, d.range + (s.lv - 1) * 30, false); if (!t) return;
    if (d2(s.x, s.y, t.x, t.y) < d.minRange ** 2) return;
    s._aim = Math.atan2(t.y - s.y, t.x - s.x);
    s._cd = d.rate / rate;
    const tx = t.x + t.vx * 0.9, ty = t.y + t.vy * 0.9;
    const el = s.mod === 'incend' || (bl && mainElem() === 'fire') ? 'fire' : 'phys';
    proj({ kind: 'shell', x: s.x, y: s.y, tx, ty, t: 0, dur: 0.9, dmg: d.dmg * dm, splash: (d.splash + (s.lv - 1) * 10) * (s.mod === 'wide' ? 1.6 : 1), elem: el, cluster: s.mod === 'cluster', incend: s.mod === 'incend' });
    addFx('muzzle', s.x + Math.cos(s._aim) * 26, s.y + Math.sin(s._aim) * 26, 20, '#ffd27a', s._aim); addFx('smoke', s.x, s.y, 16, 'rgba(160,150,140,0.5)');
    SFX.play('boom');
  },
  sniper(s, dt, d, rate, dm) {
    const range = d.range + (s.lv - 1) * 40;
    const t = turretTarget(s, range, true, 'heavy'); if (!t) return;
    s._aim = Math.atan2(t.y - s.y, t.x - s.x);
    if (s._cd > 0) return;
    s._cd = d.rate / rate;
    let dmg = d.dmg * dm;
    const crit = s.mod === 'crit' && Math.random() < 0.35; if (crit) dmg *= 3;
    const heavy = e => e.elite || e.type === 'boss' || e.type === 'guardian' || e.type === 'brute' || e.type === 'core' || e.type === 'pylon';
    const ex = s.x + Math.cos(s._aim) * range, ey = s.y + Math.sin(s._aim) * range;
    if (s.mod === 'pierce') {
      // 직선 관통
      for (const e of G.enemies) { if (e.dead || e.under) continue; const px = e.x - s.x, py = e.y - s.y, along = px * Math.cos(s._aim) + py * Math.sin(s._aim); if (along < 0 || along > range) continue; const perp = Math.abs(-px * Math.sin(s._aim) + py * Math.cos(s._aim)); if (perp < e.r + 6) hurtEnemy(e, dmg * (s.mod === 'hunter' && heavy(e) ? 2.2 : 1), 'phys', 's', { sx: s.x, sy: s.y, oc: s._oc }); }
      G.fx.push({ k: 'trail', x: s.x, y: s.y, x2: ex, y2: ey, t: 0.25, t0: 0.25, col: '#ffe2a0' });
    } else {
      hurtEnemy(t, dmg * (s.mod === 'hunter' && heavy(t) ? 2.2 : 1), 'phys', 's', { sx: s.x, sy: s.y, oc: s._oc });
      G.fx.push({ k: 'trail', x: s.x + Math.cos(s._aim) * 26, y: s.y + Math.sin(s._aim) * 26, x2: t.x, y2: t.y, t: 0.2, t0: 0.2, col: crit ? '#ff7a5a' : '#ffe2a0' });
    }
    if (crit) addText(t.x, t.y - t.r - 18, '치명타!', '#ff9a6a', 1.2);
    addFx('muzzle', s.x + Math.cos(s._aim) * 30, s.y + Math.sin(s._aim) * 30, 16, '#ffd27a', s._aim);
    SFX.play('scatter');
  },
  flak(s, dt, d, rate, dm) {
    const t = turretTarget(s, d.range + (s.lv - 1) * 25, true, 'air'); if (!t) return;
    s._aim = Math.atan2(t.y - s.y, t.x - s.x);
    if (s._cd > 0) return;
    if (s.mod === 'missile') {
      s._cd = d.rate * 2.6 / rate;
      proj({ kind: 'bullet', x: s.x, y: s.y, vx: Math.cos(s._aim) * 520, vy: Math.sin(s._aim) * 520, r: 6, dmg: d.dmg * 2.5 * dm, elem: 'phys', src: 's', life: 1.4, homing: t, splash: 40, oc: s._oc });
    } else {
      s._cd = d.rate / rate;
      const lead = 0.35, tx = t.x + t.vx * lead, ty = t.y + t.vy * lead, L = dist(s.x, s.y, tx, ty), sp = 900;
      const a = Math.atan2(ty - s.y, tx - s.x);
      proj({ kind: 'flak', x: s.x, y: s.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: L / sp, dmg: d.dmg * dm, splash: 60 * (s.mod === 'scatter' ? 1.7 : 1), oc: s._oc });
    }
    addFx('muzzle', s.x + Math.cos(s._aim) * 22, s.y + Math.sin(s._aim) * 22, 12, '#ffd27a', s._aim); SFX.play('shot');
  },
  frost(s, dt, d, rate, dm, bl) {
    if (s._cd > 0) return;
    s._cd = d.rate / rate;
    const r = d.range + (s.lv - 1) * 15, amt = 16 * (s.mod === 'deep' ? 1.7 : 1) * G.ps.frostMul * (1 + 0.2 * (s.lv - 1));
    let any = false;
    queryEnemies(s.x, s.y, r, G.tmp).forEach(e => { if (!e.dead && !e.under && d2(e.x, e.y, s.x, s.y) < (r + e.r) ** 2) { addChill(e, amt); if (bl) hurtEnemy(e, 6 * dm, 'ice', 's'); any = true; } });
    if (any) s._pulse = 0.4;
  },
  flame(s, dt, d, rate, dm, bl) {
    const range = d.range + (s.mod === 'wide' ? 30 : 0) + (s.lv - 1) * 10;
    const t = turretTarget(s, range, false); if (!t) { s._firing = false; return; }
    s._aim = Math.atan2(t.y - s.y, t.x - s.x); s._firing = true;
    if (s._cd > 0) return;
    s._cd = d.rate / rate;
    const cone = s.mod === 'wide' ? 0.7 : 0.35;
    queryEnemies(s.x, s.y, range, G.tmp).forEach(e => {
      if (e.dead || e.under || e.air) return;
      if (d2(e.x, e.y, s.x, s.y) > (range + e.r) ** 2) return;
      if (Math.abs(angDiff(s._aim, Math.atan2(e.y - s.y, e.x - s.x))) > cone) return;
      hurtEnemy(e, d.dmg * dm, 'fire', 's', { burnD: (s.mod === 'napalm' ? 16 : 8) * dm, sx: s.x, sy: s.y, oc: s._oc });
    });
    for (let k = 0; k < 2; k++) { const a = s._aim + rand(-cone, cone) * 0.8, sp = rand(300, 420); G.fx.push({ k: 'flame', x: s.x + Math.cos(s._aim) * 22, y: s.y + Math.sin(s._aim) * 22, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, t: range / sp, t0: range / sp, r: 8 }); }
  },
  mine(s, dt, d, rate, dm) {
    // 최대 6개의 지뢰를 범위 안 빈 땅에 매설
    s._mines = s._mines || [];
    s._mines = s._mines.filter(m => !m.gone);
    if (s._cd > 0 || s._mines.length >= 6 + (s.lv - 1)) return;
    s._cd = d.rate / rate;
    for (let k = 0; k < 8; k++) {
      const a = rand(0, TAU), r = rand(50, d.range), x = s.x + Math.cos(a) * r, y = s.y + Math.sin(a) * r;
      if (navAt(x, y) !== 0 || hazAt(x, y, 10)) continue;
      const m = { x, y, owner: s, dmg: 70 * dm, frost: s.mod === 'frost', cluster: s.mod === 'cluster', arm: 0.8 };
      s._mines.push(m); G.mines.push(m); break;
    }
  },
  decoy(s, dt, d, rate, dm) {
    if (s.mod !== 'shock' || s._cd > 0) return;
    s._cd = 1.5;
    queryEnemies(s.x, s.y, 150, G.tmp).slice(0, 6).forEach(e => { if (!e.dead && !e.under && d2(e.x, e.y, s.x, s.y) < 150 * 150) { G.bolts.push(mkBolt(s.x, s.y - 20, e.x, e.y, '#bff')); hurtEnemy(e, 20 * dm, 'bolt', 's'); } });
  },
  shield(s, dt, d, rate) {
    const cap = 450 * (s.mod === 'big' ? 1.8 : 1) * (1 + 0.3 * (s.lv - 1)) * (s._pw ? 1 : 0.4);
    s._cap = cap;
    s._sp = Math.min(cap, (s._sp ?? cap) + 30 * (s._pw ? 1 : 0.4) * (1 + 0.2 * (s.lv - 1)) * dt);
    s._sh = Math.max(0, (s._sh || 0) - dt);
  },
  repair(s, dt, d, rate) {
    const n = 2 + (s.mod === 'drones' ? 2 : 0) + (s.lv - 1), R = d.range + (s.lv - 1) * 30;
    s._dr = s._dr || [];
    while (s._dr.length < n) s._dr.push({ x: s.x, y: s.y - 20, tg: null, a: rand(0, TAU) });
    s._dr.length = n;
    const heal = 18 * (s._pw ? 1.35 : 1) * (1 + 0.25 * (s.lv - 1));
    s._t = (s._t || 0) - dt;
    if (s._t <= 0) {
      s._t = 1;
      // 손상된 대상 목록 (드론마다 서로 다른 대상)
      const tg = [];
      for (const o of G.sGrid.query(s.x, s.y, R, G.tmp2)) if (o !== s && d2(o.x, o.y, s.x, s.y) < R * R && (o.wreck ? s.mod === 'rebuild' : o.hp < structMaxHp(o) - 1)) tg.push(o);
      const f = S.fortress; if (d2(f.x, f.y, s.x, s.y) < (R + 100) ** 2 && f.hp < fortMaxHp()) tg.push(f);
      for (const sec of S.sectors) { const o = sec.outpost; if (o && o.state === 'active' && o.hp < OUTPOST_HP && d2(o.x, o.y, s.x, s.y) < (R + 60) ** 2) tg.push(o); }
      tg.sort((a, b) => frac(a) - frac(b));
      s._dr.forEach((dr, i) => { dr.tg = tg.length ? tg[i % tg.length] : null; });
    }
    for (const dr of s._dr) {
      const t = dr.tg, tx = t ? t.x : s.x + Math.cos(G.t + dr.a) * 30, ty = t ? t.y - 20 : s.y - 26 + Math.sin(G.t * 2 + dr.a) * 8;
      const dx = tx - dr.x, dy = ty - dr.y, l = Math.hypot(dx, dy);
      if (l > 6) { dr.x += dx / l * Math.min(l, 260 * dt); dr.y += dy / l * Math.min(l, 260 * dt); }
      dr.work = false;
      if (t && l < 30) {
        dr.work = true;
        if (t === S.fortress) t.hp = Math.min(fortMaxHp(), t.hp + heal * 2 * dt);
        else if (t.state) t.hp = Math.min(OUTPOST_HP, t.hp + heal * 2 * dt);
        else if (t.wreck) { t._rb = (t._rb || 0) + dt; if (t._rb >= 12) { t.wreck = false; t.hp = structMaxHp(t) * 0.4; t._rb = 0; dr.tg = null; addFx('ring', t.x, t.y, 40, '#9fffb0'); if (STRUCTS[t.type].cat === 'wall') G.navDirty = true; } }
        else t.hp = Math.min(structMaxHp(t), t.hp + heal * dt);
      }
    }
  },
  gen() { },
  wall() { }, gate() { }, wallE() { },
  wallR(s, dt) { if (s.mod === 'selfrepair') s.hp = Math.min(structMaxHp(s), s.hp + structMaxHp(s) * 0.015 * dt); },
};
function frac(o) { return o === S.fortress ? o.hp / fortMaxHp() : o.state ? o.hp / OUTPOST_HP : o.wreck ? 0.5 : o.hp / structMaxHp(o); }
function updateMines(dt) {
  for (let i = G.mines.length - 1; i >= 0; i--) {
    const m = G.mines[i];
    if (m.gone || m.owner.wreck || !S.structs.includes(m.owner)) { m.gone = true; G.mines.splice(i, 1); continue; }
    if (m.fly && m.fly.t < 1) { m.fly.t = Math.min(1, m.fly.t + dt * 2.2); }
    if (m.arm > 0) { m.arm -= dt; continue; }
    const e = nearestEnemy(m.x, m.y, 30, x => !x.air && !x.still);
    if (!e) continue;
    m.gone = true; G.mines.splice(i, 1);
    explode(m.x, m.y, 75, m.dmg, m.frost ? 'ice' : 'phys', 's', { ground: true, chill: 70 });
    if (m.shock) for (const o of queryEnemies(m.x, m.y, 90, G.tmp2).slice()) if (!o.dead && d2(o.x, o.y, m.x, m.y) < 90 * 90) { stunE(o, 0.8); chainLightning(o.x, o.y, 1, m.dmg * 0.3, 's', null); }
    if (m.cluster) for (let k = 0; k < 3; k++) { const a = k / 3 * TAU; setTimeoutGame(0.2 + k * 0.08, () => explode(m.x + Math.cos(a) * 60, m.y + Math.sin(a) * 60, 45, m.dmg * 0.4, 'phys', 's', { ground: true })); }
  }
}
function updateStructs(dt) {
  const f = S.fortress;
  const slotsOK = fortSlotCount();
  G.pwT = (G.pwT || 0) - dt; if (G.pwT <= 0) { G.pwT = 0.5; computePower(); }
  for (let i = S.structs.length - 1; i >= 0; i--) {
    const s = S.structs[i];
    if (s.home === 'f') { const sl = FORT_SLOTS[s.slot]; s.x = f.x + sl.x; s.y = f.y + sl.y; }
    if (s.temp) { s.tempT -= dt; if (s.tempT <= 0) { S.structs.splice(i, 1); addFx('smoke', s.x, s.y, 20, 'rgba(120,110,100,0.6)'); notifyOnce('tempgone', '임시 구조물이 수명을 다해 해체되었다.', 'info'); if (STRUCTS[s.type].cat === 'wall') G.navDirty = true; continue; } }
    if (s.wreck || s.offline) continue;
    if (s.home === 'f' && s.slot >= slotsOK) continue;
    s._cd = (s._cd || 0) - dt; s._hit = Math.max(0, (s._hit || 0) - dt); s._pulse = Math.max(0, (s._pulse || 0) - dt);
    const d = STRUCTS[s.type];
    // 설원: 동력 없는 시설 공격 속도 -15%
    const cold = !s._pw && d.energy > 0 && SECTORS[sectorAt(s.x, s.y)].biome === 'snow' ? 0.85 : 1;
    const rate = (s._pw === 2 ? 1.6 : s._pw ? 1.35 : 1) * (1 + 0.15 * (s.lv - 1)) * (f.crippled > 0 && s.home === 'f' ? 0.5 : 1) * cold;
    const bl = beaconLink(s);
    const dm = (1 + 0.3 * (s.lv - 1)) * (bl ? 1 + G.ps.beaconB : 1) * (s._bw ? 1.2 : 1);
    const rate2 = rate * (G.ps.srate || 1) * (s.tm === 't_cap' && s._pw ? 1.25 : 1) * ((s._cmdB || 0) > G.t ? 1.15 : 1);
    if (s.tm === 't_rep') s.hp = Math.min(structMaxHp(s), s.hp + structMaxHp(s) * 0.015 * dt);
    if ((s._jam || 0) > G.t && d.cat === 'atk') { if (Math.random() < 0.05) addFx('spark', s.x + rand(-12, 12), s.y - 20, 6, '#7adcff'); continue; }
    G.curStruct = s;
    STRUCT_FN[s.type](s, dt, sDef(s), rate2, dm, bl);
    G.curStruct = null;
    if (S.player.traits.fieldfix) s.hp = Math.min(structMaxHp(s), s.hp + structMaxHp(s) * 0.01 * dt);
  }
  updateMines(dt);
  // 거점 자체 방어포
  S.sectors.forEach(sec => {
    const o = sec.outpost; if (!o || o.state !== 'active') return;
    o._cd = (o._cd || 0) - dt;
    if (o._cd > 0) return;
    const t = nearestEnemy(o.x, o.y, 280); if (!t) return;
    o._cd = 0.5; o._aim = Math.atan2(t.y - o.y, t.x - o.x);
    proj({ kind: 'bullet', x: o.x, y: o.y - 30, vx: Math.cos(o._aim) * 1000, vy: Math.sin(o._aim) * 1000, r: 4, dmg: 12 * G.ps.sdmg, elem: 'phys', src: 's', life: 0.4 });
  });
}

// ---------- 충돌 (지형 · 방벽 · 시설 · 요새 · 거점) ----------
// mode: 'player'(게이트 통과) / 'enemy'
function collide(o, r, mode) {
  pushOutStatic(o, r);
  let touched = pushOutWalls(o, r, mode === 'player');
  const c = G.sGrid.query(o.x, o.y, r + 40, G.tmp2);
  for (const s of c) {
    if (s.wreck || s.home === 'f' || STRUCTS[s.type].grid) continue;
    const rr = STRUCTS[s.type].r + r, dx = o.x - s.x, dy = o.y - s.y, dd = dx * dx + dy * dy;
    if (dd < rr * rr) { const dl = Math.sqrt(dd) || 1; o.x = s.x + dx / dl * rr; o.y = s.y + dy / dl * rr; touched = touched || s; }
  }
  if (G.dg) return touched;
  const f = S.fortress, hw = FORT_HW + r * 0.8, hh = FORT_HH + r * 0.8, dx = o.x - f.x, dy = o.y - f.y;
  if (Math.abs(dx) < hw && Math.abs(dy) < hh) {
    const ox = hw - Math.abs(dx), oy = hh - Math.abs(dy);
    if (ox < oy) o.x = f.x + Math.sign(dx || 1) * hw; else o.y = f.y + Math.sign(dy || 1) * hh;
    touched = touched || f;
  }
  for (const sec of S.sectors) {
    const op = sec.outpost; if (!op || op.state !== 'active') continue;
    const rr = 66 + r, ddx = o.x - op.x, ddy = o.y - op.y, dd = ddx * ddx + ddy * ddy;
    if (dd < rr * rr) { const dl = Math.sqrt(dd) || 1; o.x = op.x + ddx / dl * rr; o.y = op.y + ddy / dl * rr; touched = touched || op; }
  }
  o.x = clamp(o.x, 10, PHYS - 10); o.y = clamp(o.y, 10, WORLD - 10);
  return touched;
}
const pushOutOfSolids = (o, r) => collide(o, r, 'enemy');

// ---------- 적 AI ----------
function pickTarget(e) {
  const d = ENEMIES[e.type], P = S.player, f = S.fortress;
  const pAlive = !P._down;
  // 유인 신호탄: 범위 안의 지상 적은 신호탄으로 몰려든다 (보스 제외)
  if (G.lures.length && !e.air && e.type !== 'boss' && !e.still) for (const l of G.lures) if (d2(l.x, l.y, e.x, e.y) < l.r * l.r) { l.lure = true; return l; }
  { const ft = foeTarget(e, d); if (ft) return ft; }
  if (G.dg || e.ib) return pAlive ? P : null;
  const distP = pAlive ? d2(e.x, e.y, P.x, P.y) : 1e12;
  // 유인 장치: 범위 안의 지상 적은 유인 장치를 우선 공격
  if (!e.air && !e.under && e.type !== 'boss' && e.type !== 'guardian') {
    for (const s of G.sGrid.query(e.x, e.y, 340, G.tmp3)) if (s.type === 'decoy' && !s.wreck && d2(s.x, s.y, e.x, e.y) < STRUCTS.decoy.range ** 2) return s;
  }
  if (e.goal && !(e.goal.state === 'ruined')) {
    if ((d.target === 'player') && distP < 260 * 260) return P;
    if (d.target === 'struct' || d.target === 'power' || d.target === 'rear') { const t = roleTarget(e, d.target, 700); if (t) return t; }
    return e.goal;
  }
  if (d.target === 'player') {
    if (pAlive && distP < 1400 * 1400) return P;
    return d2(e.x, e.y, f.x, f.y) < 1500 * 1500 ? f : null;
  }
  const t = roleTarget(e, d.target, 1100);
  if (t) return t;
  if (pAlive && distP < 1200 * 1200) return P;
  return null;
}
function roleTarget(e, role, range) {
  let best = null, bd = range * range;
  const consider = (o, w) => { const dd = d2(e.x, e.y, o.x, o.y) * w; if (dd < bd) { bd = dd; best = o; } };
  for (const s of G.sGrid.query(e.x, e.y, range, G.tmp3)) {
    if (s.wreck) continue;
    const wall = STRUCTS[s.type].cat === 'wall';
    if (role === 'struct') consider(s, wall ? 1.6 : 1);
    else if (role === 'power') consider(s, s.type === 'gen' ? 0.3 : 1.2);
    else if (role === 'rear') consider(s, s.type === 'gen' ? 0.4 : wall ? 99 : 1.3);
  }
  const f = S.fortress;
  consider(f, role === 'struct' ? 0.9 : 1.1);
  for (const sec of S.sectors) if (sec.outpost && sec.outpost.state === 'active') consider(sec.outpost, role === 'rear' ? 0.6 : 1);
  return best;
}
function targetRadius(t) {
  if (t === S.player) return 14;
  if (t.lure) return 8;
  if (t.wevHp) return 50;
  if (t === S.fortress) return 0;
  if (t.state) return 66;
  return STRUCTS[t.type] ? STRUCTS[t.type].r : 20;
}
function dealDamageTo(t, dmg, e) {
  if (t.lure) return;
  if (t.cp) { const r = t.cp; r.hp -= dmg * 0.5; r._fight = 3; if (r.hp <= 0) companionDown(r); return; } // 동료 (접촉 피해와 별도로 공격 한 번)
  if (t.wevHp) { wevDamage(t, dmg); return; }
  if (e && e.jamT > 0) dmg *= 0.7;   // 음파 교란
  if (t === S.player) hurtPlayer(dmg, e && ENEMIES[e.type].ranged ? 'ranged' : 'melee', e);
  else if (t === S.fortress) damageFortress(dmg, e);
  else if (t.state) damageOutpost(t, dmg, e);
  else damageStruct(t, dmg, e);
}
function damageFortress(d, attacker) {
  const f = S.fortress;
  d = shieldAbsorb(f.x, f.y, d, attacker);
  if (fortDocked()) d *= 0.7;
  if (f.shield > 0) { const a = Math.min(f.shield, d); f.shield -= a; d -= a; }
  if (d <= 0) return;
  f.hp -= d; f._hit = 0.2;
  if (f._warnT === undefined || G.t - f._warnT > 8) { f._warnT = G.t; notify('이동 요새가 공격받고 있다!', 'warn'); pushEvent('fortatk', '이동 요새 피격', f.x, f.y, 10); }
  if (f.hp <= 0) fortressDown();
}
function damageOutpost(o, d, attacker) {
  if (o.state !== 'active') return;
  d = shieldAbsorb(o.x, o.y, d, attacker); if (d <= 0) return;
  o.hp -= d; o._hit = 0.2; o._hitT = G.t;
  if (o._warnT === undefined || G.t - o._warnT > 10) { o._warnT = G.t; const i = S.sectors.findIndex(s => s.outpost === o); notify(`${SECTORS[i].name} 거점이 공격받고 있다!`, 'warn'); pushEvent('oatk' + i, `${SECTORS[i].name} 거점 피격`, o.x, o.y, 12); }
  if (o.hp <= 0 && !proGuardOutpost(o)) outpostDestroyed(S.sectors.findIndex(s => s.outpost === o));
}
function fortressContact(e, t, pad) {
  const f = S.fortress; if (G.dg) return false;
  return Math.abs(e.x - f.x) < FORT_HW + e.r + pad && Math.abs(e.y - f.y) < FORT_HH + e.r + pad;
}
// 길찾기: 직선이 막히면 A* (프레임당 예산 제한). 브루트는 방벽을 부수는 길을 선호한다.
function steer(e, t, dt) {
  e.pathT -= dt;
  if (e.pathT <= 0) {
    e.pathT = rand(0.9, 1.5);
    const tr = t === S.fortress ? FORT_HW + 30 : targetRadius(t) + 20;
    if (lineBlocked(e.x, e.y, t.x, t.y, tr + 20, false)) {
      if (G.pathBudget > 0) { G.pathBudget--; e.path = findPath(e.x, e.y, t.x, t.y, tr, e.type === 'brute' ? 3 : 22, 2600); e.pi = 0; }
      else e.pathT = 0.15;
    } else e.path = null;
  }
  if (e.path) {
    while (e.pi < e.path.length && d2(e.x, e.y, e.path[e.pi][0], e.path[e.pi][1]) < 34 * 34) e.pi++;
    if (e.pi < e.path.length) return e.path[e.pi];
    e.path = null;
  }
  return null;
}
function updateEnemies(dt0) {
  const P = S.player, nearby = G.tmp;
  G.pathBudget = 8;
  for (let i = G.enemies.length - 1; i >= 0; i--) {
    const e = G.enemies[i];
    if (e.dead) { G.enemies.splice(i, 1); continue; }
    // 거리 기반 LOD: 멀리 있는 적은 낮은 빈도로 갱신
    let dt = dt0;
    const far = !e.goal && d2(e.x, e.y, P.x, P.y) > 1700 * 1700 && d2(e.x, e.y, S.fortress.x, S.fortress.y) > 1500 * 1500;
    if (far) { e._acc = (e._acc || 0) + dt0; if (e._acc < 0.25) continue; dt = e._acc; e._acc = 0; }
    const d = ENEMIES[e.type];
    e.flash -= dt; e.ph += dt * 8;
    if (e.burnT > 0) { e.burnT -= dt; e.hp -= e.burnD * dt; if (Math.random() < 0.15) addFx('ember', e.x + rand(-e.r, e.r), e.y + rand(-e.r, e.r), 3, '#ff8a2a'); if (e.hp <= 0) { killEnemy(e, 'fire', 'p'); continue; } if (e.burnT <= 0) e.burnD = 0; }
    e.chill = Math.max(0, e.chill - 18 * dt);
    // 상태 이상 (장비 · 신규 포탑)
    if (e.corrT > 0) e.corrT -= dt; if (e.jamT > 0) e.jamT -= dt; if (e.noAtkT > 0) e.noAtkT -= dt; if (e.tmark > 0) e.tmark -= dt;
    if (e.voidT > 0) { e.voidT -= dt; if (e.voidT <= 0) e.voidN = 0; }
    if (e.slowT > 0) { e.slowT -= dt; if (e.slowT <= 0) e.slowF = 1; }
    if (e.grounded > 0) e.grounded -= dt;
    if (e.frozen > 0) { e.frozen -= dt; continue; }
    if (e.stunT > 0) { e.stunT -= dt; e.kbx *= 0.9; e.kby *= 0.9; e.x += e.kbx * dt; e.y += e.kby * dt; continue; }
    if (e.dorm) continue; // 실내: 잠든 개체
    if (e.type === 'nest') { updateNest(e, dt); continue; }
    if (e.type === 'boss') { updateBoss(e, dt); continue; }
    if (e.type === 'guardian') { updateGuardian(e, dt); continue; }
    if (e.type === 'pylon') { updatePylon(e, dt); continue; }
    if (e.type === 'core') { updateCore(e, dt); continue; }
    if (!e.air && !e.under && !d.fireproof) { const hz = hazAt(e.x, e.y); if (hz && (hz.k === 'lava' || TERR_HAZ_ENEMY[hz.k])) { e.hp -= (hz.k === 'lava' ? 12 : TERR_HAZ_ENEMY[hz.k]) * dt; if (e.hp <= 0) { killEnemy(e, hz.k === 'lava' ? 'fire' : 'phys', 'env'); continue; } } }
    for (const p of G.patches) if (!e.air && d2(e.x, e.y, p.x, p.y) < p.r * p.r) { e.hp -= p.dps * dt * G.ps.fireMul; e.burnT = Math.max(e.burnT, 1); e.burnD = Math.max(e.burnD, 4); if (e.hp <= 0) { killEnemy(e, 'fire', p.src); break; } }
    if (e.dead) continue;
    e.retarget -= dt;
    if (e.retarget <= 0 || !e.target || e.target.wreck || (e.target === P && P._down) || e.target.state === 'ruined') { e.retarget = 0.6; const nt = pickTarget(e); if (nt !== e.target) e.path = null; e.target = nt; }
    let t = e.target;
    let leash = e.guardOf ? guardLeash(e, t) : false;
    if (leash) t = null;
    const slow = 1 - Math.min(e.chill, 100) / 100 * 0.55;
    foeUpdate(e, dt, t);
    let sp = e.spd * slow * (e.slowT > 0 ? (e.slowF || 1) : 1) * (e.pinT > 0 ? 0 : 1) * foeSpeedMul(e);
    if (e.pinT > 0) e.pinT -= dt;
    let dx = 0, dy = 0, dd = 0;
    if (t) {
      let gx = t.x, gy = t.y;
      if (!e.air && !e.under) { const wp = steer(e, t, dt); if (wp) { gx = wp[0]; gy = wp[1]; } }
      let aimed = false;
      if (!e.under && !far) { const fa = foeAim(e, t, gx, gy); if (fa) { gx = fa[0]; gy = fa[1]; aimed = true; } }
      dx = gx - e.x; dy = gy - e.y; dd = Math.hypot(dx, dy) || 1;
      e.face = Math.atan2(dy, dx);
      if (gx !== t.x) dd = aimed ? Math.max(dd, 60) : Math.max(dd, 400); // 경유점 이동 중에는 원거리형도 계속 전진
    } else {
      if (!e.wander || Math.random() < 0.01) e.wander = rand(0, TAU);
      dx = Math.cos(e.wander); dy = Math.sin(e.wander); dd = 1; sp *= leash === true ? 0.9 : 0.35; e.face = e.wander;
    }
    let move = 1;
    const tdist = t ? Math.hypot(t.x - e.x, t.y - e.y) : 0;
    if (d.stand && t) { if (tdist < d.stand * 0.7) move = -0.6; else if (tdist < d.stand) move = 0; }
    if (e.type === 'disruptor') { if (e._jp > 0) e._jp -= dt; if (t && tdist < 300) disruptPulse(e, dt); }
    if (e.fuse > 0) { move = 0; e.fuse -= dt; if (e.fuse <= 0) { sapperBlast(e, true); e.dead = true; continue; } }
    if (d.lob && t) {
      const want = d.ranged * 0.85;
      if (tdist < want * 0.6) move = -0.6; else if (tdist < want) move = 0;
      e.shootCd -= dt;
      if (tdist < d.ranged + 40 && e.shootCd <= 0 && !(e.noAtkT > 0) && !(t === P && inSmoke(P.x, P.y))) { e.shootCd = rand(3.6, 4.6); artilleryFire(e, t); }
    } else if (d.ranged && t) {
      const want = d.ranged * 0.85;
      if (tdist < want * 0.7) move = -0.7; else if (tdist < want) move = 0;
      e.shootCd -= dt;
      if (tdist < d.ranged + 40 && e.shootCd <= 0 && !(e.noAtkT > 0) && !(t === P && inSmoke(P.x, P.y)) && !lineBlocked(e.x, e.y, t.x, t.y, 0, true)) {
        e.shootCd = rand(2.0, 2.8);
        const lead = t === P ? 0.25 : 0, tx = t.x + (t === P && P._moving ? Math.cos(P._lastDir) * G.ps.speed * lead : 0), ty = t.y + (t === P && P._moving ? Math.sin(P._lastDir) * G.ps.speed * lead : 0);
        const a = Math.atan2(ty - e.y, tx - e.x);
        proj({ kind: 'glob', x: e.x + Math.cos(a) * 14, y: e.y + Math.sin(a) * 14, vx: Math.cos(a) * 300, vy: Math.sin(a) * 300, r: 7, dmg: e.dmg, life: 1.6 });
      }
    }
    if (e.under) {
      sp = e.spd * 1.1;
      if (Math.random() < 0.5 && !far) G.fx.push({ k: 'dust', x: e.x + rand(-8, 8), y: e.y + rand(-8, 8), t: 1.2, t0: 1.2, r: rand(4, 9) });
      if (t && tdist < targetRadius(t) + (t === S.fortress ? FORT_HW : 0) + 50 && navAt(e.x, e.y) !== 1) { e.under = false; addFx('burst', e.x, e.y, 40, '#a37a54'); G.shake = Math.max(G.shake, 3); }
    }
    let vx = dx / dd * sp * move, vy = dy / dd * sp * move;
    if (d.ranged && t && move === 0 && !far && !d.lob && e.type !== 'healer') { const sv = foeStrafe(e, dt); vx += sv[0] * slow; vy += sv[1] * slow; }
    if (!e.under && !far) {
      const c = G.eGrid.query(e.x, e.y, e.r * 2 + 30, nearby);
      let n = 0;
      for (let k = 0; k < c.length && n < 8; k++) {
        const o = c[k]; if (o === e || o.dead || o.air !== e.air || o.under) continue;
        const rr = e.r + o.r, ox = e.x - o.x, oy = e.y - o.y, od = ox * ox + oy * oy;
        if (od < rr * rr && od > 0.01) { const l = Math.sqrt(od), ff = (rr - l) / rr; const w = o.still || o.type === 'boss' ? 2 : 0.5; vx += ox / l * ff * 120 * w; vy += oy / l * ff * 120 * w; n++; }
      }
    }
    e.vx = vx; e.vy = vy;
    e.x += (vx + e.kbx) * dt; e.y += (vy + e.kby) * dt;
    e.kbx *= Math.pow(0.02, dt); e.kby *= Math.pow(0.02, dt);
    e.x = clamp(e.x, 10, PHYS - 10); e.y = clamp(e.y, 10, WORLD - 10);
    let blocker = null;
    if (!e.air && !e.under) blocker = collide(e, e.r, 'enemy');
    e.atkCd -= dt;
    if (e.under || d.ranged) { if (d.ranged && blocker && e.atkCd <= 0) { e.atkCd = 1; dealDamageTo(blocker, e.dmg * 0.5, e); } continue; }
    let victim = null;
    if (t) {
      if (t === S.fortress) { if (fortressContact(e, t, 6)) victim = t; }
      else if (tdist < e.r + targetRadius(t) + 6) victim = t;
    }
    if (!victim && blocker) victim = blocker;
    if (victim && e.type === 'sapper') { if (!(e.fuse > 0)) { e.fuse = 0.7; addText(e.x, e.y - 22, '점화!', '#ffb347', 1); } victim = null; }
    if (victim && e.atkCd <= 0 && !(e.noAtkT > 0)) {
      e.atkCd = foeAtkCd(e, e.type === 'brute' ? 1.3 : 0.8);
      const mult = (victim !== P && d.siege ? d.siege : 1) * foeDmgMul(e, victim);
      dealDamageTo(victim, e.dmg * mult, e);
      e.lunge = 0.15;
      if (e.type === 'brute') { G.shake = Math.max(G.shake, victim === P ? 6 : 2); addFx('burst', (e.x + victim.x) / 2, (e.y + victim.y) / 2, 20, '#d9c6a0'); }
    }
    if (blocker && blocker.type && STRUCTS[blocker.type] && STRUCTS[blocker.type].cat === 'wall') wallContact(e, blocker, dt);
    if (blocker && blocker.mod === 'spikes') { e.hp -= 18 * dt; if (e.hp <= 0) killEnemy(e, 'phys', 's'); }
    if (e.lunge > 0) e.lunge -= dt;
  }
}

// ---------- 네스트 ----------
function updateNest(e, dt) {
  const P = S.player, sec = S.sectors[e.sec];
  const th = sec.threat + (e.ref.lvl || 0) * 10;
  e.pulse = (e.pulse || 0) + dt;
  const near = !P._down && d2(e.x, e.y, P.x, P.y) < 1300 * 1300;
  const fortNear = d2(e.x, e.y, S.fortress.x, S.fortress.y) < 1300 * 1300;
  e.burstT -= dt;
  if (e.hp < e.maxhp && e.burstT <= 0 && near) { e.burstT = 5; for (let k = 0; k < 3; k++) spawnFromNest(e, th, true); }
  if (near && !e.guards) nestGuardSpawn(e, th); // 플레이어가 다가오면 수호체가 깨어난다
  if (!near && !fortNear) { e.hp = Math.min(e.maxhp, e.hp + 3 * dt); return; }
  e.spawnT -= dt;
  if (e.spawnT <= 0) {
    e.spawnT = clamp(5.5 - th / 28, 2.2, 5.5);
    const n = 2 + Math.floor(th / 22) + (e.ref.lvl || 0);
    for (let k = 0; k < n; k++) spawnFromNest(e, th);
  }
}
function spawnFromNest(e, th, defender) {
  if (G.enemies.length >= ENEMY_CAP) return;
  const w = compWeights(th, e.sec);
  const type = defender ? (Math.random() < 0.6 ? 'swarm' : wpick(w)) : wpick(w);
  const a = rand(0, TAU), x = e.x + Math.cos(a) * 60, y = e.y + Math.sin(a) * 60;
  const m = spawnEnemy(type, x, y, th);
  if (m) { m.home = e; addFx('burst', x, y, 16, '#6e2420'); }
}

// ---------- 보스: 파쇄자 ----------
function spawnBoss() {
  const c = sectorCenter(LAIR_SECTOR);
  const e = spawnEnemy('boss', c.x, c.y, 50, false);
  e.hp = S.boss.hp; e.maxhp = ENEMIES.boss.hp; e.state = 'walk'; e.st = 2; e.stun = 0; e.summoned = false;
  G.boss = e;
  SFX.play('roar'); G.shake = 14;
  notify('⚠ 보스 출현: 파쇄자 — 전면 장갑은 공격을 막는다. 돌진을 벽·시설에 부딪히게 해 약점을 노출시켜라!', 'warn');
}
function updateBoss(e, dt) {
  const P = S.player, f = S.fortress;
  e.stun = Math.max(0, e.stun - dt);
  if (e.stun > 0) { e.state = 'walk'; e.st = Math.max(e.st, 0.6); return; }
  const fortNear = d2(e.x, e.y, f.x, f.y) < 1000 * 1000;
  const t = !P._down ? P : f;
  const tgt = fortNear && Math.random() < 0.002 ? f : t;
  e.target = e.target && Math.random() > 0.004 ? e.target : tgt;
  const tt = e.target, dx = tt.x - e.x, dy = tt.y - e.y, dd = Math.hypot(dx, dy) || 1;
  const enr = e.hp < e.maxhp * 0.5 ? 1.25 : 1;
  if (!e.summoned && e.hp < e.maxhp * 0.5) { e.summoned = true; for (let k = 0; k < 14; k++) { const m = spawnEnemy(k % 3 ? 'swarm' : 'brute', e.x + rand(-120, 120), e.y + rand(-120, 120), 50); } notify('파쇄자가 격노했다! 무리를 불러낸다.', 'warn'); SFX.play('roar'); }
  e.st -= dt;
  switch (e.state) {
    case 'walk': {
      const want = Math.atan2(dy, dx); e.face += clamp(angDiff(e.face, want), -1.6 * dt, 1.6 * dt);
      if (dd > 140) { e.x += Math.cos(e.face) * e.spd * enr * dt; e.y += Math.sin(e.face) * e.spd * enr * dt; }
      pushBossSolids(e, false);
      if (e.st <= 0) {
        if (dd < 230) { e.state = 'slamT'; e.st = 0.9; G.tele.push({ k: 'circle', x: e.x, y: e.y, r: 210, t: 0.9, t0: 0.9 }); }
        else if (dd < 800) { e.state = 'chargeT'; e.st = 1.1; e.face = Math.atan2(dy, dx); G.tele.push({ k: 'lane', x: e.x, y: e.y, a: e.face, len: 720, w: e.r * 1.8, t: 1.1, t0: 1.1 }); SFX.play('roar'); }
        else e.st = 1;
      }
      // 근접 접촉 피해
      if (!P._down && d2(e.x, e.y, P.x, P.y) < (e.r + 16) ** 2) { if (hurtPlayer(10)) P._iframe = 0.6; }
      break;
    }
    case 'chargeT': if (e.st <= 0) { e.state = 'charge'; e.st = 0.95; e.hitP = false; } break;
    case 'charge': {
      const sp = 760 * enr; e.x += Math.cos(e.face) * sp * dt; e.y += Math.sin(e.face) * sp * dt;
      e.x = clamp(e.x, 80, PHYS - 80); e.y = clamp(e.y, 80, WORLD - 80);
      if (Math.random() < 0.6) addFx('smoke', e.x - Math.cos(e.face) * 50, e.y - Math.sin(e.face) * 50, 22, 'rgba(120,100,80,0.5)');
      if (!e.hitP && !P._down && d2(e.x, e.y, P.x, P.y) < (e.r + 18) ** 2) { e.hitP = true; hurtPlayer(38); P.x += Math.cos(e.face) * 80; P.y += Math.sin(e.face) * 80; }
      const hit = pushBossSolids(e, true);
      if (hit) {
        e.state = 'walk'; e.st = 3; e.stun = 2.8; G.shake = 16; SFX.play('boom');
        addFx('boom', e.x + Math.cos(e.face) * e.r, e.y + Math.sin(e.face) * e.r, 110, '#ffd27a');
        addText(e.x, e.y - 90, '약점 노출!', '#ffd36a', 1.5);
      } else if (e.st <= 0) { e.state = 'walk'; e.st = 1.6; e.stun = 0.9; }
      break;
    }
    case 'slamT': if (e.st <= 0) {
      e.state = 'walk'; e.st = 2.2; G.shake = 12; SFX.play('boom');
      addFx('nova', e.x, e.y, 210, '#ff8a3d');
      if (!P._down && d2(e.x, e.y, P.x, P.y) < 210 * 210) hurtPlayer(30);
      for (const s of S.structs) if (!s.wreck && d2(s.x, s.y, e.x, e.y) < 230 * 230) damageStruct(s, 140, e);
      if (fortressContact(e, f, 120)) damageFortress(160);
    } break;
  }
}
function pushBossSolids(e, charging) {
  let hit = null;
  for (const s of S.structs) {
    if (s.wreck || s.home === 'f') continue;
    const rr = e.r + STRUCTS[s.type].r;
    if (d2(e.x, e.y, s.x, s.y) < rr * rr) {
      if (charging) { damageStruct(s, STRUCTS[s.type].cat === 'wall' ? 260 : 200, e); hit = s; }
      const a = Math.atan2(e.y - s.y, e.x - s.x); e.x = s.x + Math.cos(a) * rr; e.y = s.y + Math.sin(a) * rr;
    }
  }
  const f = S.fortress;
  if (Math.abs(e.x - f.x) < FORT_HW + e.r && Math.abs(e.y - f.y) < FORT_HH + e.r) {
    if (charging) { damageFortress(280); hit = f; }
    const dx = e.x - f.x, dy = e.y - f.y, ox = FORT_HW + e.r - Math.abs(dx), oy = FORT_HH + e.r - Math.abs(dy);
    if (ox < oy) e.x += Math.sign(dx || 1) * ox; else e.y += Math.sign(dy || 1) * oy;
  }
  if (pushOutStatic(e, e.r * 0.75) && charging) hit = hit || { rock: true }; // 바위·산맥에 부딪혀도 기절
  return hit;
}
function bossKilled(e) {
  S.boss.dead = true; S.boss.hp = 0; G.boss = null;
  G.shake = 20; SFX.play('roar');
  for (let i = 0; i < 30; i++) dropPickup('scrap', e.x + rand(-90, 90), e.y + rand(-90, 90), 8);
  S.unlocks.flame = true; S.parts++;
  const avail = Object.keys(RELICS).filter(r => !S.relics.includes(r));
  if (avail.length) { const r = pick(avail); S.relics.push(r); refreshStats(); }
  S.sectors[LAIR_SECTOR].threat = Math.max(0, S.sectors[LAIR_SECTOR].threat - 30);
  logEvent('파쇄자를 쓰러뜨렸다! 화염 포탑 설계도, 요새 강화 부품, 유물을 획득했다.', 'good');
  saveGame(true);
}
function updateBossSpawn() {
  if (S.boss.dead || G.boss) return;
  const c = sectorCenter(LAIR_SECTOR), P = S.player;
  if (!P._down && d2(P.x, P.y, c.x, c.y) < 950 * 950) spawnBoss();
}
function checkBossLeash() {
  const e = G.boss; if (!e || e.dead) return;
  const P = S.player;
  if (d2(e.x, e.y, P.x, P.y) > 2200 * 2200 && d2(e.x, e.y, S.fortress.x, S.fortress.y) > 2200 * 2200) {
    S.boss.hp = Math.min(e.maxhp, e.hp + e.maxhp * 0.2); e.dead = true; G.boss = null;
    notify('파쇄자가 둥지로 물러났다.', 'info');
  }
}

// ---------- 픽업 ----------
function dropPickup(k, x, y, v) {
  if (G.pickups.length > 500) { // 과다 시 가장 가까운 동종에 병합
    if (k === 'xp' || k === 'scrap') for (const p of G.pickups) if (p.k === k && d2(p.x, p.y, x, y) < 200 * 200) { p.v += v; return; }
  }
  G.pickups.push({ k, x, y, v, t: 0, vx: rand(-60, 60), vy: rand(-60, 60) });
}
function updatePickups(dt) {
  const P = S.player, m = G.ps.magnet;
  for (let i = G.pickups.length - 1; i >= 0; i--) {
    const p = G.pickups[i]; p.t += dt;
    p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.9; p.vy *= 0.9;
    if (P._down) continue;
    const dd = d2(p.x, p.y, P.x, P.y);
    if (p.k === 'item') { // 장비는 끌려오지 않는다 — 직접 걸어가 줍는다 (가방이 차 있으면 3초 뒤 재시도)
      if (dd < 30 * 30 && !(p.full && G.t - p.full < 3) && pickupItem(p)) G.pickups.splice(i, 1);
      continue;
    }
    if (dd < m * m || p.mag) {
      p.mag = true;
      const a = Math.atan2(P.y - p.y, P.x - p.x), sp = 520 + p.t * 60;
      p.x += Math.cos(a) * sp * dt; p.y += Math.sin(a) * sp * dt;
    }
    if (dd < 22 * 22) {
      if (p.k === 'xp') gainXp(p.v);
      else if (p.k === 'ammo') { S.inv.ammo[p.a] += p.v; addText(P.x, P.y - 28, `+${p.v} ${AMMO[p.a].name}`, AMMO[p.a].col, 0.8); refreshAmmoHud(); }
      else { const v = p.v * G.ps.scrapMul; S.scrap += v; addText(P.x, P.y - 28, '+' + Math.round(v) + ' 고철', '#ffd36a', 0.8); }
      SFX.play('pick');
      G.pickups.splice(i, 1);
    }
  }
}
function gainXp(v) {
  const P = S.player; P.xp += v;
  while (P.xp >= xpNeed(P.lv)) { P.xp -= xpNeed(P.lv); P.lv++; G.pendingLv = (G.pendingLv || 0) + 1; }
}

// ---------- 효과 ----------
function addFx(k, x, y, r, col, a) {
  if (G.fx.length > 900) return;
  if (k === 'die') { for (let i = 0; i < 6; i++) G.fx.push({ k: 'gib', x, y, vx: rand(-160, 160), vy: rand(-160, 160), t: 0.5, t0: 0.5, r: rand(2, 4), col }); G.fx.push({ k: 'ring', x, y, r: r * 1.6, t: 0.25, t0: 0.25, col }); return; }
  if (k === 'boom') { G.fx.push({ k: 'boom', x, y, r, t: 0.45, t0: 0.45, col: col || '#ffcf7a' }); for (let i = 0; i < 8; i++) G.fx.push({ k: 'smoke', x: x + rand(-r, r) * 0.5, y: y + rand(-r, r) * 0.5, vx: rand(-30, 30), vy: rand(-50, -10), t: 1.2, t0: 1.2, r: r * 0.35, col: 'rgba(60,50,45,0.6)' }); G.shake = Math.max(G.shake, r / 25); return; }
  if (k === 'spark' || k === 'ember') { G.fx.push({ k: 'spark', x, y, vx: rand(-200, 200), vy: rand(-200, 200), t: 0.3, t0: 0.3, r: 2, col }); return; }
  if (k === 'smoke') { G.fx.push({ k, x, y, vx: rand(-20, 20), vy: rand(-40, -10), t: 0.9, t0: 0.9, r, col }); return; }
  G.fx.push({ k, x, y, r, t: k === 'nova' ? 0.5 : k === 'muzzle' ? 0.07 : 0.35, t0: k === 'nova' ? 0.5 : k === 'muzzle' ? 0.07 : 0.35, col, a });
}
function updateFx(dt) {
  if (G.fx.length > 1000) G.fx.splice(0, G.fx.length - 1000);
  for (let i = G.fx.length - 1; i >= 0; i--) {
    const f = G.fx[i]; f.t -= dt;
    if (f.vx !== undefined) { f.x += f.vx * dt; f.y += f.vy * dt; if (f.k === 'gib') { f.vx *= 0.9; f.vy *= 0.9; } }
    if (f.t <= 0) G.fx.splice(i, 1);
  }
  for (let i = G.bolts.length - 1; i >= 0; i--) { G.bolts[i].t -= dt; if (G.bolts[i].t <= 0) G.bolts.splice(i, 1); }
  for (let i = G.texts.length - 1; i >= 0; i--) { const t = G.texts[i]; t.t -= dt; t.y -= 30 * dt; if (t.t <= 0) G.texts.splice(i, 1); }
  for (let i = G.patches.length - 1; i >= 0; i--) { G.patches[i].t -= dt; if (G.patches[i].t <= 0) G.patches.splice(i, 1); }
  for (let i = G.clouds.length - 1; i >= 0; i--) { G.clouds[i].t -= dt; if (G.clouds[i].t <= 0) G.clouds.splice(i, 1); }
  for (let i = G.tele.length - 1; i >= 0; i--) { const t = G.tele[i]; t.t -= dt; if (t.t <= 0) { G.tele.splice(i, 1); if (t.fn) t.fn(); } }
}
function addText(x, y, s, col, sc) {
  if (G.texts.length > 70) G.texts.shift();
  G.texts.push({ x, y, s: String(s), col, sc: sc || 1, t: 0.7 });
}
