// ===== 월드 보스 리워크: 단계 · 부위 파괴 · 예고된 구조물 공격 =====
// 파쇄자(entities.js 의 boss)와 세 수호자(story.js 의 guardian)에 적용한다.
// 부위 상태는 저장된다: S.boss.parts / S.story.relays[k].gparts

// 부위 정의 — hp 는 파쇄자는 절대값, 수호자는 최대 체력 비율. zone: 피격 방향(front/side/left/right/rear/windup)
const BOSS_PARTS = {
  boss: {
    armor: { name: '전면 장갑', hp: 2600, zone: 'front', pos: [46, 0] },
    claws: { name: '집게',     hp: 1400, zone: 'windup', pos: [92, 0] },
    legs:  { name: '다리',     hp: 1800, zone: 'side', pos: [0, 74] },
  },
  echo: {
    antL: { name: '좌측 공명판', hp: 0.13, zone: 'left', pos: [0, -1] },
    antR: { name: '우측 공명판', hp: 0.13, zone: 'right', pos: [0, 1] },
  },
  plague: {
    mouth: { name: '토출구', hp: 0.12, zone: 'front', pos: [0.9, 0] },
    sacs:  { name: '포자낭', hp: 0.14, zone: 'rear', pos: [-0.9, 0] },
  },
  iron: {
    cannon: { name: '포신', hp: 0.12, zone: 'front', pos: [1, 0] },
    legs:   { name: '보행 다리', hp: 0.16, zone: 'side', pos: [0, 1] },
  },
};
const PART_EFFECT = {
  armor: '전면 장갑이 깨졌다! 정면 공격이 그대로 들어간다.',
  claws: '집게가 부러졌다! 내려찍기 범위와 피해가 줄어든다.',
  legs: '다리가 부서졌다! 이동과 돌진이 느려진다.',
  antL: '공명판 하나가 부서졌다 — 탄막이 약해진다.', antR: '공명판 하나가 부서졌다 — 탄막이 약해진다.',
  mouth: '토출구가 막혔다 — 산탄을 쏘지 못한다.', sacs: '포자낭이 터졌다 — 포자 폭격이 약해진다.',
  cannon: '포신이 휘었다 — 포격 수가 절반으로 줄어든다.',
};
// 수호자 단계별 공격 순환
const GUARD_PH = {
  echo:   [['ring', 'volley'], ['chain', 'volley', 'ring', 'summon'], ['storm', 'chain', 'volley', 'ring']],
  plague: [['barrage', 'volley'], ['spore', 'barrage', 'volley', 'summon'], ['spore', 'burst', 'barrage', 'volley']],
  iron:   [['volley', 'barrage'], ['artillery', 'volley', 'ring', 'summon'], ['dash', 'artillery', 'barrage', 'volley']],
};
const GUARD_PH_NAME = ['탐색', '구조물 공격', '폭주'];
const BOSS_PH_NAME = ['장갑 단계', '장갑 파괴 · 공성', '격노'];

function bossFam(e) { return { boss: 'mil', echo: 'lab', plague: 'bio', iron: 'mil', queen: 'bio' }[e.arc ? e.arcG : gKey(e)] || 'mil'; }
function gKey(e) { return e.type === 'boss' ? 'boss' : e.type === 'queen' ? 'queen' : e.arc ? 'a_' + e.arc : e.arcG || RELAYS[e.gk].guardian; }
function partMax(e, k) { const d = BOSS_PARTS[gKey(e)][k]; return d.hp < 1 ? d.hp * e.maxhp : d.hp; }
function partBroken(e, k) { return !e.parts || !(e.parts[k] > 0); }
// 부위 초기화 (저장된 상태가 있으면 이어서)
function bossInitParts(e, saved) {
  const def = BOSS_PARTS[gKey(e)]; e.parts = {};
  for (const k in def) e.parts[k] = saved && saved[k] !== undefined ? saved[k] : partMax(e, k);
  e.bph = 0; e.phInv = 0; e.atkQ = 0;
}

// ---------- 피해 보정 (hurtEnemy 에서 호출) ----------
function bossDefMul(e, o, dmg) {
  if (e.phInv > 0) { if (Math.random() < 0.2) addText(e.x, e.y - e.r, '단계 전환', '#ffffff', 0.8); e._pz = null; return 0; }
  const P = S.player, sx = o.sx ?? P.x, sy = o.sy ?? P.y, a = Math.atan2(sy - e.y, sx - e.x), df = angDiff(e.face, a), rel = Math.abs(df);
  e._pz = rel < 1.2 ? 'front' : rel > 2.3 ? 'rear' : df > 0 ? 'right' : 'left'; e._praw = dmg; e._pap = !!o.ap;
  if (e.type === 'queen') return (e.stun > 0 ? 1.5 : 1) * (e._pz === 'front' && !partBroken(e, 'carapace') ? 0.6 : e._pz === 'rear' ? 1.2 : 1);
  if (e.arc) return arcDefMul(e);
  if (e.type !== 'boss') return e._pz === 'rear' ? 1.15 : 1;
  const armored = !partBroken(e, 'armor');
  if (e.stun > 0) return e._pz === 'rear' ? 2.2 : 1.8;            // 기절: 후방 핵 치명
  if (e._pz === 'front') {
    if (!armored) return 1;
    if (o.ap) return 0.85;
    if (Math.random() < 0.15) addFx('spark', e.x + Math.cos(a) * e.r, e.y + Math.sin(a) * e.r, 6, '#fff');
    return 0.3;
  }
  return e._pz === 'rear' ? 1.5 : 1;
}
// 피해 적용 직후: 부위 손상 · 장갑 단계 체력 하한
function bossAfterHit(e, dd) {
  const z = e._pz; e._pz = null; if (!z || !e.parts) return;
  const def = BOSS_PARTS[gKey(e)];
  for (const k in def) {
    if (partBroken(e, k)) continue;
    const pz = def[k].zone; let pd = 0;
    if (k === 'armor') pd = z === 'front' ? (e.stun > 0 ? dd * 0.6 : e._praw * (e._pap ? 0.8 : 0.55)) : 0;
    else if (pz === 'windup') pd = z === 'front' && (e.state === 'chargeT' || e.state === 'slamT' || e.state === 'siegeT') ? dd * 0.7 : 0;
    else if (pz === 'side') pd = z === 'left' || z === 'right' ? dd * 0.45 : 0;
    else if (pz === z) pd = dd * 0.5;
    if (pd > 0) { e.parts[k] -= pd; if (e.parts[k] <= 0) bossPartBreak(e, k); }
  }
  // 장갑이 남아 있는 동안 파쇄자는 체력 55% 아래로 내려가지 않는다 (장갑부터 부숴야 한다)
  if (e.type === 'boss' && !partBroken(e, 'armor') && e.hp < e.maxhp * 0.55) {
    e.hp = e.maxhp * 0.55; if ((e._floorT || 0) < G.t) { e._floorT = G.t + 2; addText(e.x, e.y - e.r - 20, '장갑이 버틴다 — 장갑부터 부숴라', '#ffd36a', 1.1); }
  }
}
function bossPartBreak(e, k) {
  e.parts[k] = 0;
  const def = BOSS_PARTS[gKey(e)][k], fam = bossFam(e);
  const wp = bossPartWorld(e, k);
  addFx('boom', wp.x, wp.y, 90, '#ffd27a'); addText(wp.x, wp.y - 30, def.name + ' 파괴!', '#ffd36a', 1.5);
  G.shake = Math.max(G.shake, 12); SFX.play('break');
  notify(`부위 파괴: ${def.name} — ${PART_EFFECT[k] || ''}`, 'good');
  // 부위 파괴 보상: 고철 + 부위별 전리품
  for (let i = 0; i < 6; i++) dropPickup('scrap', wp.x + rand(-40, 40), wp.y + rand(-40, 40), 6);
  const it = k === 'armor' || k === 'legs' ? rollLoot(fam, { kind: 'arm', minR: 1, luck: 0.4 }) : k === 'claws' || k === 'cannon' || k === 'mouth' ? rollLoot(fam, { w: { tmod: 2, mod: 1 } }) : rollLoot(fam, { w: { mod: 2, tmod: 1, bp: 0.5 } });
  spill([it], wp.x, wp.y);
  S.parts = (S.parts || 0) + (k === 'armor' ? 1 : 0);
  if (e.type === 'boss') {
    if (k === 'armor') { e.stun = Math.max(e.stun, 3); e.state = 'walk'; e.st = 3; SFX.play('roar'); }
    if (k === 'claws' && e.state === 'slamT') { e.state = 'walk'; e.st = 2; e.stun = Math.max(e.stun, 1.5); G.tele = G.tele.filter(t => !t._boss); }
  }
  bossSyncSave(e);
}
function bossPartWorld(e, k) {
  const d = BOSS_PARTS[gKey(e)][k], s = e.type === 'boss' ? 1 : e.r;
  let [px, py] = d.pos; px *= s; py *= s;
  const c = Math.cos(e.face), sn = Math.sin(e.face);
  return { x: e.x + px * c - py * sn, y: e.y + px * sn + py * c };
}
function bossSyncSave(e) {
  if (e.type === 'boss') S.boss.parts = Object.assign({}, e.parts);
  else if (e.type === 'queen') S.queen.parts = Object.assign({}, e.parts);
  else if (e.arc) arcBossRec(e.arc).gparts = Object.assign({}, e.parts);
  else if (e.gk) S.story.relays[e.gk].gparts = Object.assign({}, e.parts);
}
function bossAllBroken(e) { return e.parts && Object.keys(e.parts).every(k => !(e.parts[k] > 0)); }
// 처치 보너스: 모든 부위를 부수고 쓰러뜨리면 추가 고급 보상
function bossKillBonus(e) {
  musOnce('win');
  if (!bossAllBroken(e)) { logEvent('부위를 모두 파괴하고 쓰러뜨리면 추가 보상을 얻는다.', 'info'); return; }
  const fam = bossFam(e);
  spill([rollLoot(fam, { kind: Math.random() < 0.5 ? 'wpn' : 'arm', minR: 3, luck: 1 }), rollLoot(fam, { kind: 'bp' })], e.x, e.y);
  S.parts = (S.parts || 0) + 1;
  logEvent('완전 해체 보상 — 모든 부위를 파괴하고 쓰러뜨렸다! 최상급 장비와 강화 부품을 추가로 얻었다.', 'good');
}

// ---------- 구조물 표적 선택 (비콘 · 포탑 · 발전기 · 방벽) ----------
function bossStructPicks(e, R, n) {
  const out = [];
  if (G.beacon && !(G.beacon.jamT > 0) && d2(e.x, e.y, G.beacon.x, G.beacon.y) < R * R) out.push({ x: G.beacon.x, y: G.beacon.y, name: '비콘', beacon: true, sc: 6 });
  if (S.bases) for (const bc of allBaseBeacons()) if (bc.active && !(bc.jamT > 0) && d2(e.x, e.y, bc.x, bc.y) < R * R) out.push({ x: bc.x, y: bc.y, name: '거점 비콘', bcn: bc, sc: 5.5 });
  for (const s of G.sGrid.query(e.x, e.y, R, G.tmp3)) {
    if (s.wreck || s.home === 'f') continue;
    const dd = Math.sqrt(d2(s.x, s.y, e.x, e.y)); if (dd > R) continue;
    const cat = STRUCTS[s.type].cat;
    const sc = (s.type === 'gen' ? 5 : cat === 'atk' ? 4.5 : cat === 'def' ? 4 : cat === 'sup' ? 3 : cat === 'wall' ? 1.5 : 2) + (s.lv || 1) * 0.2 - dd / R;
    out.push({ x: s.x, y: s.y, name: STRUCTS[s.type].name, s, sc });
  }
  out.sort((a, b) => b.sc - a.sc);
  return out.slice(0, n);
}
function bossHitStructsAt(x, y, r, dmg, e) {
  for (const s of G.sGrid.query(x, y, r + 30, G.tmp3)) if (!s.wreck && s.home !== 'f' && d2(s.x, s.y, x, y) < (r + 20) ** 2) damageStruct(s, dmg, e);
  if (G.beacon && d2(G.beacon.x, G.beacon.y, x, y) < r * r) jamBeacon(8);
  if (S.bases) for (const bc of allBaseBeacons()) if (d2(bc.x, bc.y, x, y) < r * r) jamBaseBeacon(bc, 8);
  if (!G.dg && fortressContact({ x, y, r }, S.fortress, 0)) damageFortress(dmg * 0.6, e);
}
// 비콘 교란: 일정 시간 포탑 연결이 끊긴다 (비콘 자체는 남는다)
function jamBeacon(t) {
  if (!G.beacon) return;
  G.beacon.jamT = Math.max(G.beacon.jamT || 0, t);
  addFx('ring', G.beacon.x, G.beacon.y, 120, '#ff5a3a'); addText(G.beacon.x, G.beacon.y - 40, `비콘 교란 ${t}초`, '#ff8a5a', 1.2);
  notify(`비콘이 교란됐다 — ${t}초 동안 포탑 연결 해제`, 'warn');
}
function bossWarn(e, txt) {
  if ((e._warnT || 0) > G.t) return; e._warnT = G.t + 2.5;
  notify('⚠ ' + txt, 'warn');
}
function bossCircle(x, y, r, t, fn) { G.tele.push({ k: 'circle', x, y, r, t, t0: t, fn, _boss: true }); }

// ---------- 파쇄자 ----------
function bossPhaseOf(e) { return partBroken(e, 'armor') ? (e.hp < e.maxhp * 0.3 ? 2 : 1) : 0; }
function updateBoss(e, dt) {
  const P = S.player, f = S.fortress;
  if (!e.parts) bossInitParts(e, S.boss.parts || (S.boss.hp < ENEMIES.boss.hp * 0.55 ? { armor: 0 } : null));
  e.stun = Math.max(0, e.stun - dt); e.phInv = Math.max(0, e.phInv - dt);
  // 단계 전환
  const ph = bossPhaseOf(e);
  if (ph > e.bph) {
    e.bph = ph;
    if (ph === 1) { notify('파쇄자 2단계 — 장갑을 잃고 공성 태세로 전환한다. 포탑 · 발전기를 노린다!', 'warn'); }
    if (ph === 2) {
      e.phInv = 1.2; e.stun = 0; e.state = 'walk'; e.st = 1.2; G.shake = 18; SFX.play('roar');
      notify('파쇄자 3단계 — 격노! 무리를 불러내고 땅을 가른다.', 'warn');
      if (!e.summoned) { e.summoned = true; for (let k = 0; k < 14; k++) spawnEnemy(k % 3 ? 'swarm' : 'brute', e.x + rand(-140, 140), e.y + rand(-140, 140), 50); }
    }
  }
  if (e.stun > 0) { e.state = 'walk'; e.st = Math.max(e.st, 0.6); return; }
  const fortNear = d2(e.x, e.y, f.x, f.y) < 1000 * 1000;
  const t = !P._down ? P : f;
  const tgt = fortNear && Math.random() < 0.002 ? f : t;
  e.target = e.target && !e.target.wreck && Math.random() > 0.004 ? e.target : tgt;
  const tt = e.target, dx = tt.x - e.x, dy = tt.y - e.y, dd = Math.hypot(dx, dy) || 1;
  const legs = partBroken(e, 'legs') ? 0.7 : 1, claws = partBroken(e, 'claws');
  const enr = (e.bph === 2 ? 1.3 : e.bph === 1 ? 1.1 : 1) * legs;
  e.st -= dt;
  switch (e.state) {
    case 'walk': {
      const want = Math.atan2(dy, dx); e.face += clamp(angDiff(e.face, want), -1.6 * dt, 1.6 * dt);
      if (dd > 140) { e.x += Math.cos(e.face) * e.spd * enr * dt; e.y += Math.sin(e.face) * e.spd * enr * dt; }
      pushBossSolids(e, false);
      if (e.st <= 0) bossChoose(e, dx, dy, dd, claws);
      if (!P._down && d2(e.x, e.y, P.x, P.y) < (e.r + 16) ** 2) { if (hurtPlayer(BD(10, e))) P._iframe = 0.6; }
      break;
    }
    case 'chargeT': case 'siegeT': if (e.st <= 0) { e.state = 'charge'; e.st = 0.95 * (legs < 1 ? 0.75 : 1); e.hitP = false; } break;
    case 'charge': {
      const sp = 760 * enr; e.x += Math.cos(e.face) * sp * dt; e.y += Math.sin(e.face) * sp * dt;
      e.x = clamp(e.x, 80, PHYS - 80); e.y = clamp(e.y, 80, WORLD - 80);
      if (Math.random() < 0.6) addFx('smoke', e.x - Math.cos(e.face) * 50, e.y - Math.sin(e.face) * 50, 22, 'rgba(120,100,80,0.5)');
      if (!e.hitP && !P._down && d2(e.x, e.y, P.x, P.y) < (e.r + 18) ** 2) { e.hitP = true; hurtPlayer(BD(38, e)); P.x += Math.cos(e.face) * 80; P.y += Math.sin(e.face) * 80; }
      if (e.bph === 2 && Math.random() < dt * 6) { const x = e.x, y = e.y; bossCircle(x, y, 70, 0.9, () => { addFx('boom', x, y, 70, '#ff8a3d'); if (!P._down && d2(x, y, P.x, P.y) < 70 * 70) hurtPlayer(BD(16, e)); }); }
      const hit = pushBossSolids(e, true);
      if (hit) {
        e.state = 'walk'; e.st = 3; e.stun = 2.8; G.shake = 16; SFX.play('boom');
        addFx('boom', e.x + Math.cos(e.face) * e.r, e.y + Math.sin(e.face) * e.r, 110, '#ffd27a');
        addText(e.x, e.y - 90, '약점 노출!', '#ffd36a', 1.5);
        // 장애물 충돌은 전면 장갑을 크게 깎는다 (벽 유도 → 장갑 파괴)
        if (!partBroken(e, 'armor')) { e.parts.armor -= partMax(e, 'armor') * 0.3; addText(e.x, e.y - 112, '장갑 균열', '#ffb36a', 1.2); if (e.parts.armor <= 0) bossPartBreak(e, 'armor'); else bossSyncSave(e); }
      } else if (e.st <= 0) { e.state = 'walk'; e.st = 1.6; e.stun = 0.9; }
      break;
    }
    case 'slamT': if (e.st <= 0) {
      const R = claws ? 150 : 210, dm = claws ? 0.6 : 1;
      e.state = 'walk'; e.st = 2.2; G.shake = 12; SFX.play('boom');
      addFx('nova', e.x, e.y, R, '#ff8a3d');
      if (!P._down && d2(e.x, e.y, P.x, P.y) < R * R) hurtPlayer(BD(30, e) * dm);
      for (const s of S.structs) if (!s.wreck && d2(s.x, s.y, e.x, e.y) < (R + 20) ** 2) damageStruct(s, 140 * dm, e);
      if (fortressContact(e, f, 120)) damageFortress(160 * dm);
    } break;
  }
}
function bossChoose(e, dx, dy, dd, claws) {
  const R = claws ? 150 : 210;
  // 2단계 이상: 공성 — 주변 포탑 · 발전기 · 비콘을 예고 후 노린다
  if (e.bph >= 1 && (e.atkQ++ % 3 === 1)) {
    const pk = bossStructPicks(e, 900, 1)[0];
    if (pk) {
      bossWarn(e, `파쇄자가 ${pk.name}을(를) 노린다! 돌진 경로에서 비켜라`);
      e.state = 'siegeT'; e.st = 1.6; e.face = Math.atan2(pk.y - e.y, pk.x - e.x);
      const len = Math.min(900, Math.hypot(pk.x - e.x, pk.y - e.y) + 120);
      G.tele.push({ k: 'lane', x: e.x, y: e.y, a: e.face, len, w: e.r * 1.8, t: 1.6, t0: 1.6, _boss: true }); SFX.play('roar');
      if (pk.beacon) { const x = pk.x, y = pk.y; bossCircle(x, y, 110, 1.6, () => jamBeacon(8)); }
      if (pk.bcn) { const bc = pk.bcn; bossCircle(bc.x, bc.y, 110, 1.6, () => jamBaseBeacon(bc, 8)); }
      return;
    }
  }
  if (e.bph >= 1 && dd > 260 && e.atkQ % 3 === 2) { bossRocks(e); e.st = 2.2; return; }
  if (e.bph === 2 && dd < 700 && e.atkQ % 4 === 0) { bossFissure(e, Math.atan2(dy, dx)); e.st = 2.4; e.atkQ++; return; }
  if (dd < 230) { e.state = 'slamT'; e.st = 0.9; G.tele.push({ k: 'circle', x: e.x, y: e.y, r: R, t: 0.9, t0: 0.9, _boss: true }); }
  else if (dd < 800) { e.state = 'chargeT'; e.st = 1.1; e.face = Math.atan2(dy, dx); G.tele.push({ k: 'lane', x: e.x, y: e.y, a: e.face, len: 720, w: e.r * 1.8, t: 1.1, t0: 1.1, _boss: true }); SFX.play('roar'); }
  else e.st = 1;
}
// 바위 투척: 플레이어 + 가까운 구조물 2곳에 예고 후 낙하
function bossRocks(e) {
  const P = S.player, pts = [{ x: P.x, y: P.y }].concat(bossStructPicks(e, 800, 2));
  if (pts.length > 1) bossWarn(e, '파쇄자가 바위를 던진다 — 구조물에 낙석 예고!');
  pts.forEach((p, i) => {
    const x = p.x + rand(-30, 30), y = p.y + rand(-30, 30), t = 1.3 + i * 0.2;
    bossCircle(x, y, 95, t, () => {
      addFx('boom', x, y, 95, '#c9a27a'); G.shake = Math.max(G.shake, 8);
      if (!P._down && d2(x, y, P.x, P.y) < 95 * 95) hurtPlayer(BD(26, e));
      bossHitStructsAt(x, y, 95, 130, e);
    });
  });
  addFx('ring', e.x, e.y, 90, '#c9a27a');
}
// 지면 균열: 플레이어 방향으로 연속 폭발 (3단계)
function bossFissure(e, a) {
  const P = S.player;
  for (let k = 1; k <= 6; k++) {
    const x = e.x + Math.cos(a) * k * 120, y = e.y + Math.sin(a) * k * 120;
    bossCircle(x, y, 80, 0.7 + k * 0.14, () => {
      addFx('boom', x, y, 80, '#ff6a2a');
      if (!P._down && d2(x, y, P.x, P.y) < 80 * 80) hurtPlayer(BD(28, e));
      bossHitStructsAt(x, y, 80, 90, e);
    });
  }
  SFX.play('roar'); G.shake = Math.max(G.shake, 8);
}

// ---------- 수호자 ----------
function guardPhaseOf(e) { return e.hp > e.maxhp * 0.66 ? 0 : e.hp > e.maxhp * 0.33 ? 1 : 2; }
function updateGuardian(e, dt) {
  const P = S.player, gd = e.gd, p = e.arc ? e.arcAt : poiOf('relay', e.gk), r = e.arc ? arcBossRec(e.arc) : S.story.relays[e.gk];
  if (!e.parts) { bossInitParts(e, r.gparts); e.bph = guardPhaseOf(e); }
  // 이탈: 플레이어가 멀어지면 체력 · 부위를 보존하고 물러난다
  if (e.arc && (P._down || d2(P.x, P.y, p.x, p.y) > 2600 * 2600)) { arcBossLeft(e); return; }
  if (P._down || d2(P.x, P.y, p.x, p.y) > 2300 * 2300) { r.ghp = e.hp; r.st = 'weak'; bossSyncSave(e); e.dead = true; G.guardian = null; notify(`${gd.name}이(가) 중계 장치로 물러났다.`, 'info'); return; }
  e.phInv = Math.max(0, e.phInv - dt);
  if (e.arc) arcBossTick(e, dt);
  const ph = guardPhaseOf(e);
  if (ph > e.bph) {
    e.bph = ph; e.phInv = 1.0; e.atkT = 1.6; e.ai = 0; G.shake = 14; SFX.play('roar');
    addFx('nova', e.x, e.y, 220, gd.col);
    notify(`${gd.name} ${ph + 1}단계 — ${ph === 1 ? '구조물 · 비콘을 노리는 공격이 추가된다' : '폭주! 공격이 빨라진다'}`, 'warn');
    if (e.arc) arcBossPhase(e, ph);
  }
  if (e.dashT > 0) { guardDash(e, dt); return; }
  const dx = P.x - e.x, dy = P.y - e.y, dd = Math.hypot(dx, dy) || 1;
  // 회전 속도 제한: 옆 · 뒤로 돌아가면 측면 부위를 노릴 수 있다 (시전 중에는 회전하지 않는다)
  if (!e.casting) e.face += clamp(angDiff(e.face, Math.atan2(dy, dx)), -1.3 * dt, 1.3 * dt);
  const legs = (gKey(e) === 'iron' && partBroken(e, 'legs')) || (gKey(e) === 'a_overseer' && partBroken(e, 'tracks')) ? 0.65 : 1;
  if (dd > 180 && !e.casting) { e.x += dx / dd * e.spd * legs * dt; e.y += dy / dd * e.spd * legs * dt; pushOutStatic(e, e.r * 0.8); pushOutWalls(e, e.r * 0.8, false); }
  if (!P._down && d2(e.x, e.y, P.x, P.y) < (e.r + 16) ** 2) { if (hurtPlayer(BD(12, e))) P._iframe = 0.6; }
  for (const s of G.sGrid.query(e.x, e.y, e.r + 40, G.tmp2)) if (!s.wreck && s.home !== 'f' && d2(s.x, s.y, e.x, e.y) < (e.r + STRUCTS[s.type].r) ** 2) damageStruct(s, 60 * dt);
  e.atkT -= dt;
  if (e.atkT <= 0 && e.phInv <= 0) {
    e.atkT = [3.2, 2.7, 2.1][e.bph];
    const list = GUARD_PH[gKey(e)][e.bph];
    guardianAttack(e, list[e.ai++ % list.length]);
  }
}
function guardianAttack(e, kind) {
  const P = S.player, col = ELEM[e.gd.elem].color, gk = gKey(e);
  if (e.arc && arcBossAttack(e, kind)) return;
  if (kind === 'summon') { if (e.summoned && e.bph < 2) kind = 'ring'; else e.summoned = true; }
  if (kind === 'volley') {
    // 부위에 따라 탄 수가 줄어든다
    let n = 5;
    if (gk === 'echo') n -= (partBroken(e, 'antL') ? 2 : 0) + (partBroken(e, 'antR') ? 2 : 0);
    if (gk === 'plague' && partBroken(e, 'mouth')) n = 0;
    if (gk === 'iron' && partBroken(e, 'cannon')) n = 3;
    if (n <= 0) { kind = 'ring'; }
    else {
      const a0 = Math.atan2(P.y - e.y, P.x - e.x), h = (n - 1) / 2;
      for (let k = -h; k <= h; k++) G.tele.push({ k: 'lane', x: e.x, y: e.y, a: a0 + k * 0.22, len: 620, w: 26, t: 0.8, t0: 0.8 });
      e.casting = true;
      setTimeoutGame(0.8, () => { e.casting = false; if (e.dead) return; for (let k = -h; k <= h; k++) { const a = a0 + k * 0.22; proj({ kind: 'glob', col, x: e.x + Math.cos(a) * e.r, y: e.y + Math.sin(a) * e.r, vx: Math.cos(a) * 520, vy: Math.sin(a) * 520, r: 10, dmg: 15, life: 1.3, elem: e.gd.elem }); } SFX.play('scatter'); });
      return;
    }
  }
  if (kind === 'barrage') {
    const n = gk === 'plague' && partBroken(e, 'sacs') ? 2 : gk === 'iron' && partBroken(e, 'cannon') ? 3 : 5;
    for (let k = 0; k < n; k++) {
      const x = P.x + rand(-230, 230), y = P.y + rand(-230, 230), r = 95;
      bossCircle(x, y, r, 1.1 + k * 0.1, () => {
        addFx('boom', x, y, r, col);
        if (!P._down && d2(x, y, P.x, P.y) < r * r) { hurtPlayer(BD(24, e)); if (e.gd.elem === 'poison') P._poison = 3; }
        for (const s of G.sGrid.query(x, y, r + 30, G.tmp2)) if (!s.wreck && d2(s.x, s.y, x, y) < (r + 20) ** 2) damageStruct(s, 70);
      });
    }
  } else if (kind === 'ring') {
    const r = 280;
    e.casting = true;
    bossCircle(e.x, e.y, r, 1.0, () => {
      e.casting = false; addFx('nova', e.x, e.y, r, col); G.shake = Math.max(G.shake, 10); SFX.play('boom');
      if (!P._down && d2(e.x, e.y, P.x, P.y) < r * r) { hurtPlayer(BD(26, e)); const a = Math.atan2(P.y - e.y, P.x - e.x); P.x += Math.cos(a) * 90; P.y += Math.sin(a) * 90; }
    });
  } else if (kind === 'summon') {
    notify(`${e.gd.name}이(가) 하수인을 부른다!`, 'warn');
    const types = e.gd.elem === 'poison' ? ['bloater', 'spitter', 'swarm'] : e.gd.elem === 'bolt' ? ['flyer', 'swarm'] : ['brute', 'swarm'];
    for (let k = 0; k < 7; k++) { const a = rand(0, TAU); spawnEnemy(pick(types), e.x + Math.cos(a) * 140, e.y + Math.sin(a) * 140, 50); }
    addFx('ring', e.x, e.y, 160, col);
  } else if (kind === 'chain') {
    // 잔향 거신: 포탑 · 발전기 · 비콘에 낙뢰 예고 (+ 플레이어)
    const nA = (partBroken(e, 'antL') ? 0 : 2) + (partBroken(e, 'antR') ? 0 : 2);
    const pts = bossStructPicks(e, 760, Math.max(1, nA));
    if (pts.length) bossWarn(e, `${e.gd.name}이(가) ${pts.map(p => p.name).slice(0, 2).join(' · ')}에 낙뢰를 모은다!`);
    pts.push({ x: P.x, y: P.y, pl: true });
    pts.forEach((p, i) => {
      const x = p.x, y = p.y;
      bossCircle(x, y, 75, 1.2 + i * 0.12, () => {
        if (e.dead) return;
        G.bolts.push(mkBolt(e.x, e.y - e.r, x, y, col)); addFx('ring', x, y, 75, col); SFX.play('zap');
        if (!P._down && d2(x, y, P.x, P.y) < 75 * 75) hurtPlayer(BD(22, e));
        bossHitStructsAt(x, y, 75, 110, e);
      });
    });
  } else if (kind === 'storm') {
    for (let k = 0; k < 9; k++) {
      const a = rand(0, TAU), rr = rand(60, 320), x = P.x + Math.cos(a) * rr, y = P.y + Math.sin(a) * rr;
      bossCircle(x, y, 80, 0.9 + k * 0.15, () => { G.bolts.push(mkBolt(x, y - 260, x, y, col)); addFx('ring', x, y, 80, col); if (!P._down && d2(x, y, P.x, P.y) < 80 * 80) hurtPlayer(BD(18, e)); bossHitStructsAt(x, y, 80, 60, e); });
    }
  } else if (kind === 'spore') {
    // 역병 모체: 구조물 · 플레이어에 포자 구름 (포자낭 파괴 시 약화)
    const weak = partBroken(e, 'sacs'), pts = bossStructPicks(e, 760, weak ? 1 : 3);
    if (pts.length) bossWarn(e, `${e.gd.name}이(가) ${pts[0].name} 쪽으로 포자를 뿜는다!`);
    pts.push({ x: P.x, y: P.y });
    pts.forEach((p, i) => {
      const x = p.x, y = p.y;
      bossCircle(x, y, 100, 1.3 + i * 0.15, () => {
        addFx('boom', x, y, 100, col); G.clouds.push({ x, y, r: 100, t: weak ? 3 : 6 });
        if (!P._down && d2(x, y, P.x, P.y) < 100 * 100) { hurtPlayer(BD(14, e)); P._poison = 3; }
        bossHitStructsAt(x, y, 100, weak ? 50 : 95, e);
      });
    });
  } else if (kind === 'burst') {
    guardianAttack(e, 'ring');
    for (let k = 0; k < 3; k++) { const a = rand(0, TAU); spawnEnemy('bloater', e.x + Math.cos(a) * 160, e.y + Math.sin(a) * 160, 50); }
  } else if (kind === 'artillery') {
    // 감시자 7호: 포탑 진지 · 발전기 · 비콘 포격
    const n = partBroken(e, 'cannon') ? 2 : 4, pts = bossStructPicks(e, 900, n);
    if (!pts.length) { guardianAttack(e, 'barrage'); return; }
    bossWarn(e, `${e.gd.name}이(가) ${pts[0].name}을(를) 포격한다! 수리 준비`);
    pts.forEach((p, i) => {
      const x = p.x + rand(-20, 20), y = p.y + rand(-20, 20);
      bossCircle(x, y, 100, 1.5 + i * 0.2, () => {
        addFx('boom', x, y, 100, col); SFX.play('boom'); G.shake = Math.max(G.shake, 6);
        if (!P._down && d2(x, y, P.x, P.y) < 100 * 100) hurtPlayer(BD(26, e));
        bossHitStructsAt(x, y, 100, 150, e);
      });
    });
  } else if (kind === 'dash') {
    if (partBroken(e, 'legs')) { guardianAttack(e, 'artillery'); return; }
    const a = Math.atan2(P.y - e.y, P.x - e.x);
    e.casting = true; e.face = a;
    G.tele.push({ k: 'lane', x: e.x, y: e.y, a, len: 620, w: e.r * 1.6, t: 0.9, t0: 0.9, _boss: true });
    setTimeoutGame(0.9, () => { e.casting = false; if (!e.dead) { e.dashT = 0.8; e.dashA = a; e.dashHit = false; } });
  }
}
function guardDash(e, dt) {
  const P = S.player; e.dashT -= dt;
  e.x += Math.cos(e.dashA) * 760 * dt; e.y += Math.sin(e.dashA) * 760 * dt;
  if (Math.random() < 0.6) addFx('smoke', e.x, e.y, 20, 'rgba(120,100,80,0.5)');
  if (!e.dashHit && !P._down && d2(e.x, e.y, P.x, P.y) < (e.r + 18) ** 2) { e.dashHit = true; hurtPlayer(BD(30, e)); }
  for (const s of G.sGrid.query(e.x, e.y, e.r + 40, G.tmp2)) if (!s.wreck && s.home !== 'f' && d2(s.x, s.y, e.x, e.y) < (e.r + STRUCTS[s.type].r) ** 2) damageStruct(s, 120, e);
  if (pushOutStatic(e, e.r * 0.8) || pushOutWalls(e, e.r * 0.8, false)) { e.dashT = 0; addFx('boom', e.x, e.y, 80, '#ffd27a'); G.shake = Math.max(G.shake, 10); }
}

// ---------- 표시 ----------
function drawBossParts(c, e) {
  if (!e.parts) return;
  const def = BOSS_PARTS[gKey(e)];
  for (const k in def) {
    const p = bossPartWorld(e, k), fr = Math.max(0, e.parts[k]) / partMax(e, k);
    if (fr <= 0) {
      // 파괴된 부위: 불꽃 · 균열
      if (Math.random() < 0.3) addFx('spark', p.x + rand(-10, 10), p.y + rand(-10, 10), 5, '#ffb36a');
      c.strokeStyle = 'rgba(40,20,10,0.8)'; c.lineWidth = 3; c.beginPath(); c.moveTo(p.x - 12, p.y - 10); c.lineTo(p.x + 2, p.y); c.lineTo(p.x - 6, p.y + 12); c.stroke();
      continue;
    }
    // 남은 부위: 내구도 호
    c.strokeStyle = 'rgba(0,0,0,0.6)'; c.lineWidth = 5; c.beginPath(); c.arc(p.x, p.y, 14, 0, TAU); c.stroke();
    c.strokeStyle = fr > 0.5 ? '#ffd36a' : fr > 0.25 ? '#ff9a3a' : '#ff4a2a'; c.lineWidth = 3; c.beginPath(); c.arc(p.x, p.y, 14, -Math.PI / 2, -Math.PI / 2 + TAU * fr); c.stroke();
  }
  if (e.type === 'boss' && partBroken(e, 'armor')) {
    // 장갑이 사라진 전면: 붉은 핵 노출
    const x = e.x + Math.cos(e.face) * 40, y = e.y + Math.sin(e.face) * 40;
    c.globalCompositeOperation = 'lighter'; glow(c, x, y, 26 + Math.sin(G.t * 6) * 4, 'rgba(255,90,40,0.55)'); c.globalCompositeOperation = 'source-over';
  }
  if (e.phInv > 0) { c.strokeStyle = `rgba(255,255,255,${0.4 + Math.sin(G.t * 20) * 0.3})`; c.lineWidth = 4; c.beginPath(); c.arc(e.x, e.y, e.r + 16, 0, TAU); c.stroke(); }
}
function drawBeaconJam(c) {
  const b = G.beacon; if (!b || !(b.jamT > 0)) return;
  c.strokeStyle = `rgba(255,90,58,${0.5 + Math.sin(G.t * 12) * 0.3})`; c.lineWidth = 3; c.setLineDash([5, 5]);
  c.beginPath(); c.arc(b.x, b.y, 46, 0, TAU); c.stroke(); c.setLineDash([]);
  c.fillStyle = '#ff8a5a'; c.font = 'bold 12px sans-serif'; c.textAlign = 'center'; c.fillText(`교란 ${Math.ceil(b.jamT)}`, b.x, b.y - 52);
}
function bossHudText(e) {
  const n = e.type === 'boss' ? BOSS_PH_NAME : e.type === 'queen' ? QUEEN_PH_NAME : GUARD_PH_NAME;
  const def = BOSS_PARTS[gKey(e)], parts = e.parts ? Object.keys(def).map(k => `${def[k].name} ${e.parts[k] > 0 ? Math.ceil(e.parts[k] / partMax(e, k) * 100) + '%' : '파괴'}`).join(' · ') : '';
  const st = e.phInv > 0 ? ' · 단계 전환 중' : e.type === 'queen' ? (e.under ? ' · 땅속 이동 — 붉은 원에서 솟구친다' : e.air ? ' · 비행 중 — 대공 공격만 닿는다' : e.stun > 0 ? ' · 무방비!' : '') : e.type === 'boss' && e.stun > 0 ? ' · 약점 노출!' : e.type === 'boss' && !partBroken(e, 'armor') ? ' · 정면 장갑(벽에 돌진 유도)' : '';
  return `${(e.bph || 0) + 1}/3 ${n[e.bph || 0]}${st} | ${parts}`;
}
