// ===== 신규 보스: 균열 여왕 (미개척 변경 북동부 산란지) =====
// 1단계 「산란」: 알주머니가 남아 있는 동안 알을 낳아 무리를 불린다 · 산성 침 · 도약
// 2단계 「땅굴 습격」: 땅속으로 파고들어 포탑 · 발전기 · 비콘 밑에서 솟구친다 (예고 원 표시, 솟구친 직후 무방비)
// 3단계 「비상」: 날개가 남아 있으면 날아올라 산성 폭탄을 떨어뜨린다 (대공 포탑만 맞힐 수 있다). 날개를 부수면 지상 격노.
// 저장: S.queen = { dead, hp, parts }

const QUEEN = { hp: 15000 };
const QUEEN_PH_NAME = ['산란', '땅굴 습격', '비상'];
BOSS_PARTS.queen = {
  carapace: { name: '머리 갑각', hp: 2400, zone: 'front', pos: [60, 0] },
  sacL:     { name: '좌측 알주머니', hp: 1500, zone: 'left', pos: [-45, -52] },
  sacR:     { name: '우측 알주머니', hp: 1500, zone: 'right', pos: [-45, 52] },
  wings:    { name: '날개',     hp: 1800, zone: 'rear', pos: [-95, 0] },
};
Object.assign(PART_EFFECT, {
  carapace: '머리 갑각이 깨졌다! 정면 피해 감소가 사라진다.',
  sacL: '알주머니 하나가 터졌다 — 산란 수가 줄어든다.', sacR: '알주머니 하나가 터졌다 — 산란 수가 줄어든다.',
  wings: '날개가 찢어졌다! 더 이상 날지 못한다 — 대신 지상에서 격노한다.',
});
function isBossE(e) { return e.type === 'boss' || e.type === 'guardian' || e.type === 'queen'; }

let QUEEN_SEC = null;
function queenSector() {
  if (QUEEN_SEC !== null) return QUEEN_SEC;
  let best = -1, bt = -1;
  SECTORS.forEach((m, i) => { if (!m.frontier) return; const gx = m.li % LGN, gy = m.li / LGN | 0; if (gx < 23 || gx > 27 || gy < 2 || gy > 6) return; if (m.threat > bt) { bt = m.threat; best = i; } });
  return (QUEEN_SEC = best);
}
function queenNormalize() { S.queen = S.queen || { dead: false, hp: QUEEN.hp, parts: null }; }
function queenSpot() {
  if (G.qSpot) return G.qSpot;
  const c = sectorCenter(queenSector());
  for (let r = 0; r < 900; r += 60) for (let k = 0; k < 12; k++) {
    const a = k / 12 * TAU, x = c.x + Math.cos(a) * r, y = c.y + Math.sin(a) * r;
    if (navAt(x, y) === 0 && navAt(x + 80, y) === 0 && navAt(x - 80, y) === 0 && !hazAt(x, y, 90)) return (G.qSpot = { x, y });
  }
  return (G.qSpot = c);
}
function updateQueenSpawn() {
  if (G.dg || G.ib || G.up) return;
  queenNormalize();
  if (S.queen.dead) return;
  const P = S.player, c = queenSpot();
  if (G.queen) {
    const e = G.queen;
    if (e.dead) { G.queen = null; return; }
    S.queen.hp = e.hp;
    // 이탈: 산란지에서 멀어지면 물러나 일부 회복
    if (d2(P.x, P.y, c.x, c.y) > 2600 * 2600 || P._down) {
      S.queen.hp = Math.min(e.maxhp, e.hp + e.maxhp * 0.15); bossSyncSave(e); e.dead = true; G.queen = null;
      notify('균열 여왕이 산란지로 물러났다.', 'info');
    }
    return;
  }
  if (!P._down && d2(P.x, P.y, c.x, c.y) < 1100 * 1100) spawnQueen();
  else if (!P._down && d2(P.x, P.y, c.x, c.y) < 2200 * 2200 && !S.queen.seen) {
    S.queen.seen = true; pushEvent('queen', '균열 여왕의 산란지 — 거대한 개체의 기척', c.x, c.y, 60);
    notify('땅이 울린다… 균열 여왕의 산란지가 가깝다.', 'warn');
  }
}
function spawnQueen() {
  const c = queenSpot();
  const e = spawnEnemy('queen', c.x, c.y, 90, false);
  e.maxhp = QUEEN.hp; e.hp = S.queen.hp > 0 ? Math.min(S.queen.hp, e.maxhp) : e.maxhp;
  e.state = 'walk'; e.st = 1.5; e.stun = 0; e.atkT = 2.5; e.ai = 0; e.face = Math.atan2(S.player.y - e.y, S.player.x - e.x);
  bossInitParts(e, S.queen.parts); e.bph = queenPhaseOf(e);
  G.queen = e;
  G.shake = 16; SFX.play('roar');
  notify('⚠ 보스 출현: 균열 여왕 — 옆구리의 알주머니를 터뜨려 산란을 막아라!', 'warn');
}
function queenPhaseOf(e) { return e.hp > e.maxhp * 0.66 ? 0 : e.hp > e.maxhp * 0.33 ? 1 : 2; }
function queenCanFly(e) { return !partBroken(e, 'wings'); }
function updateQueen(e, dt) {
  const P = S.player;
  if (!e.parts) bossInitParts(e, S.queen.parts);
  e.phInv = Math.max(0, e.phInv - dt); e.stun = Math.max(0, (e.stun || 0) - dt);
  const ph = queenPhaseOf(e);
  if (ph > e.bph) {
    e.bph = ph; e.phInv = 1.2; e.atkT = 1.8; e.ai = 0; G.shake = 16; SFX.play('roar'); addFx('nova', e.x, e.y, 240, '#b4ff6a');
    if (e.under) queenErupt(e);
    notify(ph === 1 ? '균열 여왕 2단계 — 땅속으로 파고들어 포탑 · 발전기 밑에서 솟구친다! 붉은 원을 주시하라' : queenCanFly(e) ? '균열 여왕 3단계 — 날아오른다! 대공 포탑이 필요하다 (날개를 부수면 추락)' : '균열 여왕 3단계 — 날개를 잃고 격노한다!', 'warn');
  }
  if (e.state === 'burrow') { queenBurrowMove(e, dt); return; }
  if (e.state === 'surface') { e.st -= dt; if (e.st <= 0) queenErupt(e); return; }
  if (e.state === 'fly') { queenFly(e, dt); return; }
  if (e.stun > 0) return;
  const dx = P.x - e.x, dy = P.y - e.y, dd = Math.hypot(dx, dy) || 1;
  if (!e.casting) e.face += clamp(angDiff(e.face, Math.atan2(dy, dx)), -1.5 * dt, 1.5 * dt);
  const enr = ph === 2 && !queenCanFly(e) ? 1.35 : 1;
  if (dd > 170 && !e.casting) { e.x += Math.cos(e.face) * 62 * enr * dt; e.y += Math.sin(e.face) * 62 * enr * dt; pushOutStatic(e, e.r * 0.8); pushOutWalls(e, e.r * 0.8, false); }
  if (!P._down && d2(e.x, e.y, P.x, P.y) < (e.r + 16) ** 2) { if (hurtPlayer(BD(12, e))) P._iframe = 0.6; }
  for (const s of G.sGrid.query(e.x, e.y, e.r + 40, G.tmp2)) if (!s.wreck && s.home !== 'f' && d2(s.x, s.y, e.x, e.y) < (e.r + STRUCTS[s.type].r) ** 2) damageStruct(s, 70 * dt, e);
  e.atkT -= dt;
  if (e.atkT <= 0 && e.phInv <= 0) {
    const list = ph === 0 ? ['spit', 'eggs', 'leap'] : ph === 1 ? ['burrow', 'spit', 'eggs', 'burrow', 'leap'] : queenCanFly(e) ? ['fly', 'spit', 'burrow'] : ['burrow', 'eggs', 'spit', 'leap'];
    e.atkT = [3.0, 2.6, queenCanFly(e) ? 2.6 : 1.9][ph];
    queenAttack(e, list[e.ai++ % list.length]);
  }
}
function queenAttack(e, k) {
  const P = S.player;
  if (k === 'eggs') {
    const n = (partBroken(e, 'sacL') ? 0 : 2) + (partBroken(e, 'sacR') ? 0 : 2);
    if (!n) { k = 'spit'; }
    else {
      for (let i = 0; i < n; i++) {
        const a = e.face + Math.PI + rand(-1.2, 1.2), x = e.x + Math.cos(a) * rand(100, 170), y = e.y + Math.sin(a) * rand(100, 170);
        bossCircle(x, y, 50, 1.8, () => { if (G.queen !== e) return; addFx('die', x, y, 40, '#b4ff6a'); for (let j = 0; j < 3; j++) spawnEnemy(i === 0 && n === 4 ? 'brood' : 'swarm', x + rand(-20, 20), y + rand(-20, 20), 80); });
      }
      addText(e.x, e.y - e.r - 20, '산란!', '#b4ff6a', 1.2);
      return;
    }
  }
  if (k === 'spit') {
    const a0 = Math.atan2(P.y - e.y, P.x - e.x);
    e.casting = true;
    for (let i = -1; i <= 1; i++) G.tele.push({ k: 'lane', x: e.x, y: e.y, a: a0 + i * 0.3, len: 640, w: 30, t: 0.8, t0: 0.8 });
    setTimeoutGame(0.8, () => { e.casting = false; if (e.dead) return; for (let i = -1; i <= 1; i++) { const a = a0 + i * 0.3; proj({ kind: 'glob', col: '#b4ff6a', x: e.x + Math.cos(a) * e.r, y: e.y + Math.sin(a) * e.r, vx: Math.cos(a) * 540, vy: Math.sin(a) * 540, r: 12, dmg: 18, life: 1.25, elem: 'poison' }); } SFX.play('scatter'); });
  } else if (k === 'leap') {
    const x = P.x, y = P.y; e.casting = true;
    bossCircle(x, y, 140, 1.1, () => {
      e.casting = false; if (e.dead || e.state !== 'walk') return;
      e.x = x; e.y = y; pushOutStatic(e, e.r * 0.8); addFx('nova', x, y, 140, '#b4ff6a'); G.shake = Math.max(G.shake, 10); SFX.play('boom');
      if (!P._down && d2(x, y, P.x, P.y) < 140 * 140) hurtPlayer(BD(30, e));
      bossHitStructsAt(x, y, 140, 120, e);
    });
  } else if (k === 'burrow') {
    // 표적: 포탑 · 발전기 · 비콘 우선, 없으면 플레이어
    const pk = bossStructPicks(e, 1100, 1)[0];
    const tg = pk || { x: P.x, y: P.y, name: '지휘관', pl: true };
    if (pk) bossWarn(e, `균열 여왕이 땅속으로 사라졌다 — ${pk.name} 밑으로 파고든다!`); else notify('균열 여왕이 땅속으로 사라졌다!', 'warn');
    e.state = 'burrow'; e.under = true; e.bTg = tg; e.st = 4; addFx('boom', e.x, e.y, 110, '#8a6a4a');
  } else if (k === 'fly') {
    e.state = 'fly'; e.air = true; e.st = 7; e.flyA = Math.atan2(e.y - P.y, e.x - P.x); e.bombT = 0.6;
    addFx('ring', e.x, e.y, 160, '#b4ff6a'); SFX.play('roar');
  }
}
function queenBurrowMove(e, dt) {
  const t = e.bTg.pl ? S.player : e.bTg, dx = t.x - e.x, dy = t.y - e.y, dd = Math.hypot(dx, dy) || 1;
  e.st -= dt;
  if (Math.random() < 0.5) addFx('smoke', e.x + rand(-20, 20), e.y + rand(-20, 20), 18, 'rgba(120,95,70,0.5)');
  if (dd > 30 && e.st > 0) { const sp = Math.min(dd, 430 * dt); e.x += dx / dd * sp; e.y += dy / dd * sp; return; }
  // 도착: 1.2초 예고 후 솟구친다
  e.state = 'surface'; e.st = 1.2;
  G.tele.push({ k: 'circle', x: e.x, y: e.y, r: 150, t: 1.2, t0: 1.2, _boss: true });
}
function queenErupt(e) {
  const P = S.player;
  e.under = false; e.state = 'walk'; e.stun = 1.6; e.atkT = Math.max(e.atkT, 2.2);
  addFx('nova', e.x, e.y, 150, '#c9a27a'); addFx('boom', e.x, e.y, 120, '#b4ff6a'); G.shake = Math.max(G.shake, 14); SFX.play('boom');
  if (!P._down && d2(e.x, e.y, P.x, P.y) < 150 * 150) hurtPlayer(BD(34, e));
  bossHitStructsAt(e.x, e.y, 150, 210, e);
  pushOutStatic(e, e.r * 0.8);
  addText(e.x, e.y - e.r - 24, '무방비!', '#ffd36a', 1.3);
}
function queenFly(e, dt) {
  const P = S.player;
  e.st -= dt;
  if (!queenCanFly(e) || e.st <= 0) { queenLand(e); return; }
  // 플레이어 주위를 선회하며 산성 폭탄 투하
  e.flyA += dt * 0.9;
  const tx = P.x + Math.cos(e.flyA) * 320, ty = P.y + Math.sin(e.flyA) * 320, dx = tx - e.x, dy = ty - e.y, dd = Math.hypot(dx, dy) || 1;
  const sp = Math.min(dd, 300 * dt); e.x += dx / dd * sp; e.y += dy / dd * sp; e.face = Math.atan2(dy, dx);
  e.bombT -= dt;
  if (e.bombT <= 0) {
    e.bombT = 0.55;
    const pk = Math.random() < 0.35 ? bossStructPicks(e, 600, 1)[0] : null;
    const x = (pk ? pk.x : P.x) + rand(-50, 50), y = (pk ? pk.y : P.y) + rand(-50, 50);
    bossCircle(x, y, 75, 0.9, () => {
      addFx('boom', x, y, 75, '#b4ff6a'); G.clouds.push({ x, y, r: 70, t: 3.5 });
      if (!P._down && d2(x, y, P.x, P.y) < 75 * 75) { hurtPlayer(BD(16, e)); P._poison = 2; }
      bossHitStructsAt(x, y, 75, 70, e);
    });
  }
}
function queenLand(e) {
  const P = S.player;
  e.air = false; e.state = 'walk'; e.atkT = 1.4;
  const x = e.x, y = e.y;
  bossCircle(x, y, 170, 0.7, () => { addFx('nova', x, y, 170, '#b4ff6a'); G.shake = Math.max(G.shake, 10); if (!P._down && d2(x, y, P.x, P.y) < 170 * 170) hurtPlayer(BD(26, e)); bossHitStructsAt(x, y, 170, 120, e); });
  if (!queenCanFly(e)) { e.stun = 2.5; addText(e.x, e.y - e.r - 24, '추락!', '#ffd36a', 1.4); }
}
function queenKilled(e) {
  const first = !S.queen.dead;
  S.queen.dead = true; S.queen.hp = 0; G.queen = null;
  G.shake = 22; SFX.play('roar'); addFx('nova', e.x, e.y, 300, '#b4ff6a');
  for (let i = 0; i < 36; i++) dropPickup('scrap', e.x + rand(-110, 110), e.y + rand(-110, 110), 8);
  matGive({ crystal: 8, bio: 6 }); addText(e.x, e.y - 90, '+8 공명 결정 · +6 생체 시료 (연구 재료)', '#c27aff', 2);
  // 고유 보상: 생체 계열 최상급 무기 · 방어구, 미등록 설계도, 유물, 생체 시료
  const bps = ['struct:dronebay', 'struct:acid', 'wpn:benelli', 'med:ampoule'];
  giveCrystal(6, e.x, e.y, '균열 여왕 처치');
  const items = [rollLoot('bio', { kind: 'wpn', minR: 3, luck: 1 }), rollLoot('bio', { kind: 'arm', minR: 3, luck: 1 }), newItem('bp', bps.find(b => !bpKnown(b)) || pick(bps))];
  spill(items, e.x, e.y); dropAmmo(e.x, e.y, 'bio'); dropAmmo(e.x + 30, e.y, 'lab');
  S.res.bio = (S.res.bio || 0) + 40; S.parts = (S.parts || 0) + 2;
  const avail = Object.keys(RELICS).filter(r => !S.relics.includes(r));
  if (avail.length && first) { S.relics.push(pick(avail)); refreshStats(); }
  bossKillBonus(e);
  // 변경 북동부 일대의 위협 감소
  const qs = queenSector(), qx = qs % GW, qy = qs / GW | 0;
  S.sectors.forEach((s, i) => { const gx = i % GW, gy = i / GW | 0; const dd = Math.max(Math.abs(gx - qx), Math.abs(gy - qy)); if (dd <= 2) s.threat = Math.max(5, s.threat - (dd <= 1 ? 10 : 5)); }); // 감소폭 축소 (25 → 10/5)
  jDoc('균열 여왕의 산란지', '변경 북동부의 거대 산란 개체. 알주머니로 무리를 불리고, 땅속을 파고들어 거점의 발밑을 무너뜨렸다. 여왕이 쓰러지자 일대의 군락이 눈에 띄게 잠잠해졌다.', SECTORS[qs].name);
  logEvent('균열 여왕을 쓰러뜨렸다! 최상급 생체 장비 · 설계도 · 유물 · 생체 시료 40을 획득했다. 변경 북동부의 위협이 조금 줄었다.', 'good');
  saveGame(true);
}

// ---------- 그리기 ----------
function drawQueen(c, e) {
  const t = G.t, P = e.parts || {};
  if (e.under) {
    c.fillStyle = 'rgba(90,70,50,0.85)'; c.beginPath(); c.ellipse(e.x, e.y, 46, 30, e.face, 0, TAU); c.fill();
    c.strokeStyle = 'rgba(40,28,18,0.9)'; c.lineWidth = 3; for (let k = 0; k < 5; k++) { const a = k * 1.26 + t; c.beginPath(); c.moveTo(e.x, e.y); c.lineTo(e.x + Math.cos(a) * 52, e.y + Math.sin(a) * 34); c.stroke(); }
    return;
  }
  const lift = e.air ? 46 + Math.sin(t * 4) * 6 : 0;
  if (e.air) { c.fillStyle = 'rgba(0,0,0,0.3)'; c.beginPath(); c.ellipse(e.x, e.y + 20, 90, 50, 0, 0, TAU); c.fill(); }
  c.save(); c.translate(e.x, e.y - lift); c.rotate(e.face);
  if (!artQueen(c, e, t)) {
  // 다리 4쌍
  c.lineCap = 'round';
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) {
    const bx = 20 - i * 22, sw = Math.sin(t * (e.air ? 3 : 9) + i * 1.3 + (s > 0 ? Math.PI : 0)) * (e.air ? 4 : 10);
    c.strokeStyle = '#1a0f1c'; c.lineWidth = 9; c.beginPath(); c.moveTo(bx, s * 24); c.lineTo(bx + 8 + sw, s * 62); c.lineTo(bx - 4 + sw, s * 86); c.stroke();
    c.strokeStyle = '#4b2f52'; c.lineWidth = 5; c.stroke();
  }
  // 날개 (남아 있을 때)
  if (P.wings > 0) {
    const fl = e.air ? Math.sin(t * 22) * 0.35 : 0.1;
    c.fillStyle = 'rgba(200,255,190,0.22)'; c.strokeStyle = 'rgba(200,255,190,0.55)'; c.lineWidth = 1.5;
    for (const s of [-1, 1]) { c.save(); c.translate(-10, s * 18); c.rotate(s * (0.5 + fl)); c.beginPath(); c.ellipse(-60, 0, 70, 22, 0, 0, TAU); c.fill(); c.stroke(); c.restore(); }
  }
  // 복부
  const ab = c.createRadialGradient(-60, -10, 8, -60, 0, 70); ab.addColorStop(0, '#6a3f70'); ab.addColorStop(0.6, '#3a1f40'); ab.addColorStop(1, '#170a1a');
  c.fillStyle = ab; c.beginPath(); c.ellipse(-60, 0, 62, 46, 0, 0, TAU); c.fill(); c.strokeStyle = '#0b050c'; c.lineWidth = 3; c.stroke();
  c.strokeStyle = 'rgba(180,255,106,0.35)'; c.lineWidth = 2; for (let k = 0; k < 4; k++) { c.beginPath(); c.ellipse(-60 - k * 12 + 18, 0, 8, 40 - k * 5, 0, -1.3, 1.3); c.stroke(); }
  // 알주머니
  for (const [k, s] of [['sacL', -1], ['sacR', 1]]) {
    if (P[k] > 0) { c.globalCompositeOperation = 'lighter'; glow(c, -45, s * 52, 22 + Math.sin(t * 5 + s) * 3, 'rgba(180,255,106,0.55)'); c.globalCompositeOperation = 'source-over'; c.fillStyle = '#9be15d'; c.beginPath(); c.ellipse(-45, s * 52, 18, 14, 0, 0, TAU); c.fill(); c.strokeStyle = '#2a4a10'; c.lineWidth = 2; c.stroke(); }
    else { c.fillStyle = '#2a1a20'; c.beginPath(); c.ellipse(-45, s * 50, 14, 9, 0, 0, TAU); c.fill(); }
  }
  // 흉부 · 머리
  c.fillStyle = '#3b2442'; c.beginPath(); c.ellipse(8, 0, 34, 30, 0, 0, TAU); c.fill(); c.strokeStyle = '#0b050c'; c.lineWidth = 2; c.stroke();
  c.fillStyle = '#2a1830'; c.beginPath(); c.ellipse(48, 0, 26, 24, 0, 0, TAU); c.fill(); c.stroke();
  if (P.carapace > 0) { c.fillStyle = '#7d7488'; c.beginPath(); c.ellipse(52, 0, 24, 26, 0, -1.3, 1.3); c.lineTo(40, 0); c.closePath(); c.fill(); c.strokeStyle = '#1a141e'; c.lineWidth = 2; c.stroke(); }
  // 큰턱 · 눈
  c.fillStyle = '#1a0f1c'; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(66, s * 12); c.quadraticCurveTo(96, s * (16 + Math.sin(t * 6) * 4), 90, s * 2); c.quadraticCurveTo(80, s * 10, 68, s * 6); c.fill(); }
  c.fillStyle = '#ff4a6a'; for (const s of [-1, 1]) { c.beginPath(); c.arc(56, s * 9, 3.2, 0, TAU); c.fill(); }
  }
  if (e.flash > 0) { c.globalCompositeOperation = 'lighter'; c.fillStyle = 'rgba(255,255,255,0.25)'; c.beginPath(); c.ellipse(-20, 0, 100, 50, 0, 0, TAU); c.fill(); c.globalCompositeOperation = 'source-over'; }
  c.restore();
  if (e.stun > 0) for (let i = 0; i < 4; i++) { const a = t * 4 + i * TAU / 4; c.fillStyle = '#ffd36a'; c.beginPath(); c.arc(e.x + Math.cos(a) * 40, e.y - 90 + Math.sin(a) * 10, 4, 0, TAU); c.fill(); }
  drawBossParts(c, e);
}
