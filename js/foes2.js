'use strict';
// ============================================================
// 몬스터 전술 확장 — 수치가 아니라 행동으로 강해진다.
//  신규 3종: 방벽충(아군 보호 탱커) · 치유충(치유·가속 지원) · 증식충(시간이 지날수록 개체 증가)
//  집단 전술: 스웜 포위·측면 · 원거리형 좌우 이동 · 브루트 호위 돌격 · 동료 추격 · 둥지 근처 강화
//  정예 변종 5종: 장갑 · 광폭 · 지휘 · 가시 · 포탑 파괴 — 외형·패턴·보상이 다르다
// ============================================================
Object.assign(ENEMIES, {
  bulwark: { name: '방벽충', hp: 260, spd: 48, dmg: 14, r: 23, xp: 10, scrap: 3, target: 'player', heavy: true, desc: '주변 아군에게 키틴 방어막을 씌운다 (방어막 안 아군 피해 -45%). 방벽충을 먼저 쓰러뜨리거나 무리에서 떼어 내라.' },
  healer:  { name: '치유충', hp: 60, spd: 72, dmg: 5, r: 15, xp: 8, scrap: 2.5, target: 'player', stand: 340, desc: '무리 뒤에서 아군을 치유하고 가속시킨다. 다가가면 물러난다 — 저격·관통·돌진으로 우선 처치.' },
  brood:   { name: '증식충', hp: 150, spd: 34, dmg: 10, r: 21, xp: 9, scrap: 3, target: 'player', desc: '살아 있는 동안 스웜을 계속 낳고, 오래 두면 스스로 분열한다. 방치할수록 수가 불어난다.' },
});
const ELITE_KINDS = {
  armored:   { name: '장갑', col: '#b8c4cc', desc: '물리 피해 -50% — 화염·전격·냉기·폭발로 공략' },
  berserk:   { name: '광폭', col: '#ff5a3a', desc: '체력이 절반 이하가 되면 빨라지고 공격이 잦아진다' },
  commander: { name: '지휘', col: '#ffd36a', desc: '호위를 이끌고, 주변 아군의 이동·공격을 강화한다' },
  spiker:    { name: '가시', col: '#c27aff', desc: '예고 후 주변에 가시 폭발을 일으킨다' },
  breaker:   { name: '포탑 파괴', col: '#ffb347', desc: '포탑과 시설을 노리고 시설 피해 3배' },
};

// ---------- 스프라이트 ----------
function buildFoe2Sprites() {
  // 방벽충: 넓적한 등껍질 판을 겹쳐 진 거대 갑각충, 등판 사이로 청록 결정 발광
  SPR.bulwark = mk(68, 68, (g) => {
    g.translate(34, 34);
    drawLegs(g, 3, 16, 9, 0.6, '#1c2226', 3);
    g.fillStyle = rg(g, -4, -4, 2, 22, [[0, '#6a7e86'], [0.6, '#34444c'], [1, '#141c20']]); ell(g, -2, 0, 21, 17); g.fill();
    g.strokeStyle = '#0a1012'; g.lineWidth = 2; g.stroke();
    for (let i = 0; i < 4; i++) { const x = -15 + i * 9; g.fillStyle = i % 2 ? '#56686e' : '#4a5c62'; g.beginPath(); g.ellipse(x, 0, 6, 15 - Math.abs(i - 1.5) * 2, 0, 0, TAU); g.fill(); g.strokeStyle = '#121a1e'; g.lineWidth = 1.2; g.stroke(); }
    g.fillStyle = 'rgba(120,240,220,0.8)'; for (const [x, y] of [[-10, -9], [-1, 9], [8, -7]]) { g.beginPath(); g.arc(x, y, 2.2, 0, TAU); g.fill(); }
    g.fillStyle = '#2a363a'; ell(g, 17, 0, 8, 10); g.fill(); g.strokeStyle = '#0a1012'; g.lineWidth = 1.5; g.stroke();
    g.fillStyle = '#8ff0e0'; g.beginPath(); g.arc(21, -4, 1.6, 0, TAU); g.arc(21, 4, 1.6, 0, TAU); g.fill();
  });
  // 치유충: 반투명한 주머니 몸통 안에 초록 체액, 긴 촉수 두 가닥
  SPR.healer = mk(50, 50, (g) => {
    g.translate(25, 25);
    drawLegs(g, 2, 10, 8, 1.4, '#1a2a1a', 1.6);
    g.fillStyle = rg(g, -3, -3, 1, 13, [[0, 'rgba(200,255,190,0.95)'], [0.5, 'rgba(90,190,90,0.85)'], [1, 'rgba(20,60,30,0.9)']]); ell(g, -2, 0, 13, 11); g.fill();
    g.strokeStyle = '#0e2a12'; g.lineWidth = 1.4; g.stroke();
    g.fillStyle = 'rgba(230,255,200,0.7)'; for (const [x, y, r] of [[-6, -3, 3], [0, 4, 2.4], [-1, -6, 1.8]]) { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
    g.strokeStyle = '#7aff8a'; g.lineWidth = 1.3; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(9, s * 3); g.bezierCurveTo(16, s * 12, 20, s * 2, 23, s * 9); g.stroke(); g.fillStyle = '#d8ffcf'; g.beginPath(); g.arc(23, s * 9, 2, 0, TAU); g.fill(); }
    g.fillStyle = '#eaffea'; g.beginPath(); g.arc(10, -2, 1.3, 0, TAU); g.arc(10, 2, 1.3, 0, TAU); g.fill();
  });
  // 증식충: 알주머니를 잔뜩 매단 부푼 몸통
  SPR.brood = mk(62, 62, (g) => {
    g.translate(31, 31);
    drawLegs(g, 3, 13, 8, 0.2, '#2a1a22', 2.4);
    g.fillStyle = rg(g, -4, -2, 2, 20, [[0, '#a6627a'], [0.6, '#5e2e44'], [1, '#22101a']]); ell(g, -3, 0, 19, 15); g.fill();
    g.strokeStyle = '#140810'; g.lineWidth = 1.8; g.stroke();
    for (const [x, y, r] of [[-12, -8, 5], [-4, -11, 4.5], [5, -9, 4], [-13, 7, 4.5], [-4, 10, 5], [5, 8, 4]]) { g.fillStyle = rg(g, x - 1, y - 1, 0, r, [[0, '#ffe6a0'], [0.6, '#d8a050'], [1, '#7a4a20']]); g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); g.strokeStyle = 'rgba(40,20,10,0.6)'; g.lineWidth = 1; g.stroke(); }
    g.fillStyle = '#3a1a28'; ell(g, 15, 0, 7, 8); g.fill();
    g.fillStyle = '#ffcf5a'; g.beginPath(); g.arc(19, -3, 1.5, 0, TAU); g.arc(19, 3, 1.5, 0, TAU); g.fill();
  });
}

// ---------- 생성 시 ----------
function foeOnSpawn(e, forceK) {
  e.flankS = Math.random() < 0.5 ? -1 : 1;
  if (e.type === 'brood') { e.brT = 4; e.fisT = 26; e.kids = 0; }
  if (!e.elite || e.warden) return;
  const d = ENEMIES[e.type], melee = !d.ranged && !d.air && e.type !== 'sapper';
  const pool = ['armored', 'berserk', 'commander', 'spiker'].concat(melee ? ['breaker'] : []);
  e.eliteK = forceK || pool[(Math.random() * pool.length) | 0];
  if (e.eliteK === 'armored') { e.spd *= 0.85; }
  if (e.eliteK === 'commander' && !G.dg && G.enemies.length < ENEMY_CAP - 10) {
    timers.push({ t: 0.05, fn: () => { if (e.dead) return; const nE = paceProgress() >= 2 ? 4 : 3; e.escorts = []; for (let k = 0; k < nE; k++) { const a = k / nE * TAU, x = spawnEnemy(k === 2 ? 'shieldbug' : 'swarm', e.x + Math.cos(a) * 50, e.y + Math.sin(a) * 50, 30, false); if (x) { x.escort = e; e.escorts.push(x); if (e.goal) x.goal = e.goal; } } } });
  }
  if (e.eliteK === 'spiker') e.spkT = 3;
}

// ---------- 표적 선택 보정 ----------
// pickTarget 앞단에서 호출. 값을 돌려주면 그 표적을 쓴다.
function foeTarget(e, d) {
  if (G.lures && G.lures.length) return null;
  const P = S.player;
  // 포탑 파괴 정예: 가까운 포탑 · 시설을 먼저 노린다
  if (e.eliteK === 'breaker' && !G.dg && !e.ib) { let best = null, bd = 900 * 900; for (const s of G.sGrid.query(e.x, e.y, 900, G.tmp3)) { if (s.wreck || s.home === 'f') continue; const cat = STRUCTS[s.type].cat; if (cat === 'wall') continue; const dd = d2(e.x, e.y, s.x, s.y) * (cat === 'atk' ? 0.6 : 1); if (dd < bd) { bd = dd; best = s; } } if (best) return best; }
  { const ct = comboTarget(e); if (ct) return ct; } // A4 조합 습격 역할
  // 호위: 지휘 정예를 따라 같은 표적을 친다
  if (e.escort && !e.escort.dead && e.escort.target) return e.escort.target;
  if (d.target !== 'player' || G.dg || e.ib) return null;
  // 스웜 · 분열체: 시설을 부수는 브루트 곁에 있으면 함께 돌격 (돌파구를 따라 들어간다)
  if ((e.type === 'swarm' || e.type === 'splitter') && !e.goal) {
    for (const o of G.eGrid.query(e.x, e.y, 300, G.tmp2)) if (o.type === 'brute' && !o.dead && o.target && o.target !== P && o.target.type && d2(o.x, o.y, e.x, e.y) < 300 * 300) return o.target;
  }
  // 동료 추격: 플레이어보다 훨씬 가까운 동료가 있으면 그쪽을 문다
  if ((e.type === 'swarm' || e.type === 'burrower' || e.type === 'brood') && typeof compActive === 'function') {
    const dp = P._down ? 1e12 : d2(e.x, e.y, P.x, P.y);
    for (const r of compActive()) { const dc = d2(e.x, e.y, r._x, r._y); if (dc < 300 * 300 && dc < dp * 0.45) return compProxy(r); }
  }
  return null;
}
function compProxy(r) {
  if (!r._tgt) { r._tgt = { cp: r }; Object.defineProperty(r._tgt, 'x', { get: () => r._x }); Object.defineProperty(r._tgt, 'y', { get: () => r._y }); Object.defineProperty(r._tgt, 'wreck', { get: () => !r.comp || r.state === 'injured' || r.state === 'healing' || r.state === 'expedition' }); }
  return r._tgt;
}

// ---------- 이동 목표 보정 (포위 · 측면) ----------
function foeAim(e, t, gx, gy) {
  if (gx !== t.x || gy !== t.y) return null; // 경로 탐색 중에는 그대로
  const dist = Math.hypot(t.x - e.x, t.y - e.y);
  if ((e.type === 'swarm' || e.type === 'splitter' || e.type === 'brood') && dist > 70 && dist < 440 && (t === S.player || t.cp)) {
    // 표적 주변을 돌아 측면 · 후방으로 파고든다 → 무리 전체가 포위 형태가 된다
    const a = Math.atan2(e.y - t.y, e.x - t.x) + e.flankS * (dist > 180 ? 0.38 : 0.18);
    const rr = Math.max(30, dist * 0.5);
    return [t.x + Math.cos(a) * rr, t.y + Math.sin(a) * rr];
  }
  if (e.type === 'healer') {
    // 치유충: 가장 가까운 아군 무리의 뒤쪽(표적 반대편)에 선다
    let cx = 0, cy = 0, n = 0;
    for (const o of G.eGrid.query(e.x, e.y, 360, G.tmp2)) if (o !== e && !o.dead && !o.still && o.type !== 'healer') { cx += o.x; cy += o.y; n++; }
    if (n) { cx /= n; cy /= n; const a = Math.atan2(cy - t.y, cx - t.x); return [cx + Math.cos(a) * 110, cy + Math.sin(a) * 110]; }
  }
  if (e.type === 'bulwark' && dist > 120) {
    // 방벽충: 아군과 표적 사이 앞줄에 선다
    let cx = 0, cy = 0, n = 0;
    for (const o of G.eGrid.query(e.x, e.y, 320, G.tmp2)) if (o !== e && !o.dead && !o.still) { cx += o.x; cy += o.y; n++; }
    if (n >= 2) { cx /= n; cy /= n; const a = Math.atan2(t.y - cy, t.x - cx); return [cx + Math.cos(a) * 90, cy + Math.sin(a) * 90]; }
  }
  return null;
}
// 원거리형: 사거리 안에서 멈추지 않고 옆으로 움직인다 (조준 회피 · 엄폐 활용)
function foeStrafe(e, dt) {
  e.strT = (e.strT || rand(1.5, 3)) - dt; if (e.strT <= 0) { e.strT = rand(1.5, 3); e.flankS = -e.flankS; }
  const a = e.face + e.flankS * Math.PI / 2, sp = e.spd * 0.55;
  return [Math.cos(a) * sp, Math.sin(a) * sp];
}

// ---------- 매 프레임 특수 행동 ----------
function foeUpdate(e, dt, t) {
  const P = S.player;
  if (e._cmdT > 0) e._cmdT -= dt; if (e._domeT > 0) e._domeT -= dt; if (e._hasteT > 0) e._hasteT -= dt;
  // 둥지 근처 강화 (1초마다 확인)
  e.nbT = (e.nbT || rand(0, 1)) - dt;
  if (e.nbT <= 0) { e.nbT = 1; e.nestB = false; if (!G.dg && !e.ib) for (const o of G.eGrid.query(e.x, e.y, 520, G.tmp2)) if (o.type === 'nest' && !o.dead) { e.nestB = true; break; } }
  if (e.type === 'healer') {
    e.hlT = (e.hlT || 1) - dt;
    if (e.hlT <= 0) { e.hlT = 1.2; let n = 0;
      for (const o of G.eGrid.query(e.x, e.y, 200, G.tmp2)) if (o !== e && !o.dead && !o.still && !o.warden && o.type !== 'boss' && d2(o.x, o.y, e.x, e.y) < 200 * 200) { if (o.hp < o.maxhp) { o.hp = Math.min(o.maxhp, o.hp + o.maxhp * 0.06); n++; } o._hasteT = 1.4; }
      e._pulse = n ? 0.5 : 0.25; }
    if (e._pulse > 0) e._pulse -= dt;
  } else if (e.type === 'bulwark') {
    e.dmT = (e.dmT || 0) - dt;
    if (e.dmT <= 0) { e.dmT = 0.4; e._domeN = 0; for (const o of G.eGrid.query(e.x, e.y, 160, G.tmp2)) if (o !== e && !o.dead && d2(o.x, o.y, e.x, e.y) < 160 * 160) { o._domeT = 0.5; e._domeN++; } }
  } else if (e.type === 'brood') {
    e.brT -= dt; e.fisT -= dt;
    if (e.brT <= 0) { e.brT = 7; if (e.kids < 10 && G.enemies.length < ENEMY_CAP - 20) for (let k = 0; k < 2; k++) { const a = rand(0, TAU), c = spawnEnemy('swarm', e.x + Math.cos(a) * 26, e.y + Math.sin(a) * 26, 25, false); if (c) { e.kids++; c.goal = e.goal; c.dg = e.dg; c.ib = e.ib; addFx('burst', c.x, c.y, 14, '#d8a050'); } } }
    if (e.fisT <= 0) { e.fisT = 30;
      let near = 0; for (const o of G.eGrid.query(e.x, e.y, 700, G.tmp2)) if (o.type === 'brood' && !o.dead) near++;
      if (near < 4 && G.enemies.length < ENEMY_CAP - 20) { const c = spawnEnemy('brood', e.x + 30, e.y + 20, 30, false); if (c) { c.goal = e.goal; c.dg = e.dg; c.ib = e.ib; addFx('ring', e.x, e.y, 50, '#d8a050'); addText(e.x, e.y - 30, '분열!', '#ffcf5a', 1.2); } } }
  }
  if (!e.eliteK) return;
  if (e.eliteK === 'berserk' && !e.zerkW && e.hp < e.maxhp * 0.7) { e.zerkW = true; addText(e.x, e.y - e.r - 10, '격앙 — 곧 광폭', '#ff9a6a', 1.2); }
  if (e.eliteK === 'armored' && !e.crack && e.hp < e.maxhp * 0.4) { e.crack = true; addFx('spark', e.x, e.y, 10, '#d8e0e6'); addText(e.x, e.y - e.r - 10, '장갑 균열!', '#d8e0e6', 1.3); }
  if (e.eliteK === 'berserk' && !e.zerk && e.hp < e.maxhp * 0.5) { e.zerk = true; e.spd *= 1.55; addText(e.x, e.y - e.r - 10, '광폭!', '#ff5a3a', 1.3); }
  if (e.eliteK === 'commander') { e.cmT = (e.cmT || 0) - dt; if (e.cmT <= 0) { e.cmT = 0.5; for (const o of G.eGrid.query(e.x, e.y, 280, G.tmp2)) if (o !== e && !o.dead) o._cmdT = 0.7; } }
  if (e.eliteK === 'spiker' && t) {
    e.spkT -= dt;
    if (e.spkT <= 0 && d2(e.x, e.y, t.x, t.y) < 260 * 260) {
      e.spkT = 5.5; const x = e.x, y = e.y, dmg = e.dmg * 0.9;
      G.tele.push({ k: 'circle', x, y, r: 160, t: 1.0, t0: 1.0, fn: () => {
        if (e.dead) return; addFx('nova', x, y, 160, '#c27aff');
        if (!P._down && d2(P.x, P.y, x, y) < 160 * 160) hurtPlayer(dmg, 'melee', e); // 예고 원과 같은 반경
        for (const s of G.sGrid.query(x, y, 170, G.tmp3)) if (!s.wreck && d2(s.x, s.y, x, y) < (160 + STRUCTS[s.type].r * 0.5) ** 2) damageStruct(s, dmg * 1.5, e);
      } });
    }
  }
}
function foeSpeedMul(e) { return (e.nestB ? 1.12 : 1) * (e._cmdT > 0 ? 1.15 : 1) * (e._hasteT > 0 ? 1.15 : 1); }
function foeDmgMul(e, victim) { return (e._cmdT > 0 ? 1.2 : 1) * (e.eliteK === 'breaker' && victim !== S.player ? 3 : 1) * (e.zerk ? 1.15 : 1); }
function foeAtkCd(e, cd) { return e.zerk ? cd * 0.6 : cd; }
// 받는 피해 배율
function foeDefMul(e, elem) {
  let m = 1;
  if (e._domeT > 0 && e.type !== 'bulwark') m *= RS('x_pierce') ? 0.7 : 0.55;
  if (e.nestB) m *= 0.88;
  if (e.eliteK === 'armored') m *= (elem === 'phys' || !elem) ? (e.crack ? 0.75 : 0.5) : 1.1; // 속성 공격 · 균열 뒤 물리가 유효
  return m;
}
// 정예 처치 보상: 변종별 재료
function foeEliteReward(e) {
  const k = e.eliteK; if (!k) return;
  const r = { armored: { alloy: 3 }, breaker: { alloy: 4 }, spiker: { crystal: 3 }, berserk: { bio: 3 }, commander: { alloy: 2, crystal: 2 } }[k];
  for (const q in r) addRes(q, r[q]);
  if ((k === 'commander' || k === 'breaker') && Math.random() < 0.35) { S.parts = (S.parts || 0) + 1; addText(e.x, e.y - 30, '강화 부품 +1', '#ffd36a', 1.4); }
}
function eliteLootKind(e) { return { armored: 'arm', berserk: 'wpn', commander: 'bp', spiker: 'mod', breaker: 'tmod' }[e.eliteK]; }

// ---------- 그리기 ----------
function drawFoe2Extra(c, e) {
  const t = e.type;
  if (t === 'healer' && e._pulse > 0) { c.strokeStyle = `rgba(122,255,138,${e._pulse})`; c.lineWidth = 2; c.beginPath(); c.arc(e.x, e.y, 200 * (1 - e._pulse), 0, TAU); c.stroke(); }
  if (t === 'bulwark' && e._domeN) { c.fillStyle = `rgba(120,240,220,${0.07 + Math.sin(G.t * 3) * 0.02})`; c.strokeStyle = 'rgba(140,250,230,0.4)'; c.lineWidth = 2; c.beginPath(); c.arc(e.x, e.y, 160, 0, TAU); c.fill(); c.stroke(); }
  if (e._domeT > 0 && t !== 'bulwark') { c.strokeStyle = 'rgba(140,250,230,0.55)'; c.lineWidth = 1.5; c.beginPath(); c.arc(e.x, e.y, e.r + 3, 0, TAU); c.stroke(); }
  if (e.nestB && Math.random() < 0.05) addFx('ember', e.x + rand(-e.r, e.r), e.y + rand(-e.r, e.r), 2, '#ff6a3a');
  if (!e.eliteK) return;
  const K = ELITE_KINDS[e.eliteK], R = e.r + 8;
  switch (e.eliteK) {
    case 'armored': c.strokeStyle = e.crack ? '#8a6a5a' : '#b8c4cc'; c.lineWidth = e.crack ? 3 : 5; for (let k = 0; k < (e.crack ? 2 : 4); k++) { const a = k * TAU / 4 + e.face + 0.4; c.beginPath(); c.arc(e.x, e.y, R - 2, a, a + 0.9); c.stroke(); } break;
    case 'berserk': if (e.zerkW && !e.zerk) { c.strokeStyle = `rgba(255,120,60,${0.35 + 0.35 * Math.sin(G.t * 10)})`; c.lineWidth = 2; c.beginPath(); c.arc(e.x, e.y, R + 10, 0, TAU); c.stroke(); } if (e.zerk) { c.globalCompositeOperation = 'lighter'; glow(c, e.x, e.y, e.r * 1.6 + Math.sin(G.t * 12) * 4, 'rgba(255,60,30,0.5)'); c.globalCompositeOperation = 'source-over'; } c.strokeStyle = '#ff5a3a'; c.lineWidth = 2; for (let k = 0; k < 6; k++) { const a = k * TAU / 6 + G.t * 2; c.beginPath(); c.moveTo(e.x + Math.cos(a) * R, e.y + Math.sin(a) * R); c.lineTo(e.x + Math.cos(a) * (R + 7), e.y + Math.sin(a) * (R + 7)); c.stroke(); } break;
    case 'commander': c.fillStyle = '#ffd36a'; c.beginPath(); c.moveTo(e.x - 10, e.y - R - 4); c.lineTo(e.x - 6, e.y - R - 14); c.lineTo(e.x, e.y - R - 6); c.lineTo(e.x + 6, e.y - R - 14); c.lineTo(e.x + 10, e.y - R - 4); c.closePath(); c.fill(); c.strokeStyle = 'rgba(255,211,106,0.15)'; c.lineWidth = 2; c.setLineDash([4, 10]); c.beginPath(); c.arc(e.x, e.y, 280, 0, TAU); c.stroke(); c.setLineDash([]); if (e.escorts) { c.strokeStyle = 'rgba(255,211,106,0.35)'; c.lineWidth = 1.2; for (const x of e.escorts) if (!x.dead && d2(x.x, x.y, e.x, e.y) < 400 * 400) { c.beginPath(); c.moveTo(e.x, e.y); c.lineTo(x.x, x.y); c.stroke(); } } break;
    case 'spiker': c.fillStyle = '#c27aff'; for (let k = 0; k < 8; k++) { const a = k * TAU / 8 + e.face; c.beginPath(); c.moveTo(e.x + Math.cos(a - 0.12) * (R - 4), e.y + Math.sin(a - 0.12) * (R - 4)); c.lineTo(e.x + Math.cos(a) * (R + 9), e.y + Math.sin(a) * (R + 9)); c.lineTo(e.x + Math.cos(a + 0.12) * (R - 4), e.y + Math.sin(a + 0.12) * (R - 4)); c.fill(); } break;
    case 'breaker': c.save(); c.translate(e.x + Math.cos(e.face) * e.r, e.y + Math.sin(e.face) * e.r); c.rotate(e.face); c.fillStyle = '#ffb347'; c.beginPath(); c.moveTo(0, -7); c.lineTo(16, 0); c.lineTo(0, 7); c.closePath(); c.fill(); c.strokeStyle = '#1a1208'; c.lineWidth = 1.5; for (let k = 0; k < 3; k++) { c.beginPath(); c.moveTo(3 + k * 4, -5 + k * 1.5); c.lineTo(5 + k * 4, 5 - k * 1.5); c.stroke(); } c.restore();
      { const tg = e.target; if (tg && tg !== S.player && tg.type && STRUCTS[tg.type] && !tg.wreck && d2(tg.x, tg.y, e.x, e.y) < 900 * 900) { c.strokeStyle = 'rgba(255,179,71,0.45)'; c.lineWidth = 1.5; c.setLineDash([8, 6]); c.beginPath(); c.moveTo(e.x, e.y); c.lineTo(tg.x, tg.y); c.stroke(); c.setLineDash([]); const rr = (STRUCTS[tg.type].r || 20) + 8 + Math.sin(G.t * 6) * 2; c.strokeStyle = '#ffb347'; c.lineWidth = 2; c.beginPath(); c.arc(tg.x, tg.y, rr, 0, TAU); c.stroke(); c.fillStyle = '#ffb347'; c.font = 'bold 12px "Noto Sans KR",sans-serif'; c.textAlign = 'center'; c.fillText('표적', tg.x, tg.y - rr - 4); } }
      break;
  }
  c.font = 'bold 10px "Noto Sans KR",sans-serif'; c.textAlign = 'center'; c.lineWidth = 3; c.strokeStyle = 'rgba(0,0,0,0.8)'; c.strokeText(K.name, e.x, e.y + e.r + 16); c.fillStyle = K.col; c.fillText(K.name, e.x, e.y + e.r + 16);
}
