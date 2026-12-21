'use strict';
// ============================================================
// 신규 적 6종 — 방패병 · 교란체 · 자폭충 · 포격체 · 군락수호체 · 분열체
// 스프라이트(오른쪽 = 정면)와 전용 행동. 공용 이동·충돌은 entities.js updateEnemies 가 처리한다.
// ============================================================
function buildFoeSprites() {
  // 방패병: 딱정벌레형 몸통 + 정면의 거대한 곡면 키틴 방패
  SPR.shieldbug = mk(60, 60, (g) => {
    g.translate(30, 30);
    drawLegs(g, 3, 13, 7, 0.4, '#1e1a22', 2.4);
    g.fillStyle = rg(g, -6, -4, 2, 16, [[0, '#6c5a7a'], [0.6, '#3a2c44'], [1, '#17111c']]); ell(g, -5, 0, 15, 12); g.fill();
    g.strokeStyle = '#0d0910'; g.lineWidth = 1.6; g.stroke();
    g.strokeStyle = 'rgba(200,170,230,0.3)'; g.lineWidth = 1; g.beginPath(); g.moveTo(-18, 0); g.lineTo(6, 0); g.stroke();
    // 방패 (정면 반원판)
    g.fillStyle = lg(g, 8, -20, 20, 20, [[0, '#b7a6c4'], [0.45, '#6e5c80'], [1, '#2b2034']]);
    g.beginPath(); g.arc(-3, 0, 23, -1.2, 1.2); g.arc(-3, 0, 14, 1.1, -1.1, true); g.closePath(); g.fill();
    g.strokeStyle = '#120c16'; g.lineWidth = 2; g.stroke();
    g.strokeStyle = 'rgba(255,240,255,0.45)'; g.lineWidth = 1.3; g.beginPath(); g.arc(-3, 0, 21, -0.95, -0.2); g.stroke();
    for (const a of [-0.75, 0, 0.75]) { g.fillStyle = '#d9c9e6'; g.beginPath(); g.arc(-3 + Math.cos(a) * 18.5, Math.sin(a) * 18.5, 1.8, 0, TAU); g.fill(); }
    g.fillStyle = '#ffcf5a'; g.beginPath(); g.arc(9, -3, 1.4, 0, TAU); g.arc(9, 3, 1.4, 0, TAU); g.fill();
  });
  // 교란체: 등에 공명 코일을 단 갑각 생물, 청색 발광 촉수
  SPR.disruptor = mk(56, 56, (g) => {
    g.translate(28, 28);
    drawLegs(g, 2, 12, 9, 1.2, '#1a2630', 2);
    g.fillStyle = rg(g, -3, -3, 1, 14, [[0, '#5d7f96'], [0.6, '#2a3d4c'], [1, '#101a22']]); ell(g, -2, 0, 14, 11); g.fill();
    g.strokeStyle = '#081016'; g.lineWidth = 1.6; g.stroke();
    // 코일 3개
    for (let i = 0; i < 3; i++) {
      const x = -10 + i * 8;
      g.fillStyle = '#7a6040'; g.fillRect(x - 2.5, -7, 5, 14);
      g.strokeStyle = '#d8b36a'; g.lineWidth = 1; for (let k = -5; k <= 5; k += 2.5) { g.beginPath(); g.moveTo(x - 2.5, k); g.lineTo(x + 2.5, k + 1); g.stroke(); }
      g.fillStyle = rg(g, x, -8, 0, 4, [[0, '#e8fbff'], [0.5, '#5ad2ff'], [1, 'rgba(40,140,255,0)']]); g.beginPath(); g.arc(x, -8, 4, 0, TAU); g.fill();
    }
    // 촉수 더듬이
    g.strokeStyle = '#5ad2ff'; g.lineWidth = 1.4;
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(10, s * 3); g.quadraticCurveTo(18, s * 10, 23, s * 6); g.stroke(); g.fillStyle = '#c8f4ff'; g.beginPath(); g.arc(23, s * 6, 1.8, 0, TAU); g.fill(); }
    g.fillStyle = '#9ff0ff'; g.beginPath(); g.arc(11, -2, 1.3, 0, TAU); g.arc(11, 2, 1.3, 0, TAU); g.fill();
  });
  // 자폭충: 작은 진드기 + 등의 부풀어 오른 발광 화약낭
  SPR.sapper = mk(46, 46, (g) => {
    g.translate(23, 23);
    drawLegs(g, 3, 10, 5, 0.8, '#2a1a10', 1.8);
    g.fillStyle = rg(g, -3, -3, 1, 12, [[0, '#ffe9a0'], [0.3, '#ff9a2a'], [0.75, '#a3380e'], [1, '#3a1206']]); g.beginPath(); g.arc(-3, 0, 11, 0, TAU); g.fill();
    g.strokeStyle = '#1e0904'; g.lineWidth = 1.5; g.stroke();
    g.strokeStyle = 'rgba(60,20,5,0.7)'; g.lineWidth = 1.1; for (const a of [-0.6, 0.6, 2.2, 3.8]) { g.beginPath(); g.moveTo(-3, 0); g.lineTo(-3 + Math.cos(a) * 10, Math.sin(a) * 10); g.stroke(); }
    g.fillStyle = '#3a2416'; ell(g, 9, 0, 5, 4.5); g.fill(); g.strokeStyle = '#120a05'; g.lineWidth = 1.2; g.stroke();
    g.fillStyle = '#ffde59'; g.beginPath(); g.arc(12, -1.8, 1.1, 0, TAU); g.arc(12, 1.8, 1.1, 0, TAU); g.fill();
  });
  // 포격체: 거대한 게 형태, 등에 석회질 포신
  SPR.artillery = mk(74, 74, (g) => {
    g.translate(37, 37);
    g.fillStyle = 'rgba(0,0,0,0.3)'; ell(g, -2, 3, 24, 20); g.fill();
    drawLegs(g, 3, 19, 9, 0.2, '#25301c', 3);
    g.fillStyle = rg(g, -4, -4, 2, 22, [[0, '#86a456'], [0.55, '#4a5e2a'], [1, '#1c2510']]); ell(g, -3, 0, 21, 17); g.fill();
    g.strokeStyle = '#0e1406'; g.lineWidth = 2; g.stroke();
    // 포신 (위에서 본 원통 + 포구)
    g.fillStyle = lg(g, -16, -7, -16, 7, [[0, '#d6cfae'], [0.5, '#9d9578'], [1, '#5a5442']]); g.fillRect(-18, -6.5, 22, 13);
    g.strokeStyle = '#2a271c'; g.lineWidth = 1.5; g.strokeRect(-18, -6.5, 22, 13);
    for (let k = -14; k < 4; k += 5) { g.beginPath(); g.moveTo(k, -6.5); g.lineTo(k, 6.5); g.stroke(); }
    g.fillStyle = '#20250f'; g.beginPath(); g.arc(4, 0, 6.5, 0, TAU); g.fill();
    g.fillStyle = rg(g, 4, 0, 0, 5, [[0, '#e4ff7a'], [1, 'rgba(120,180,30,0)']]); g.beginPath(); g.arc(4, 0, 5, 0, TAU); g.fill();
    // 집게
    for (const s of [-1, 1]) { g.fillStyle = '#5c7234'; ell(g, 20, s * 13, 7, 4.5, s * 0.5); g.fill(); g.strokeStyle = '#141b08'; g.lineWidth = 1.3; g.stroke(); }
    g.fillStyle = '#ffe25a'; g.beginPath(); g.arc(17, -3, 1.5, 0, TAU); g.arc(17, 3, 1.5, 0, TAU); g.fill();
  });
  // 군락수호체: 붉은 뼈가시로 덮인 거구, 네스트와 같은 살빛
  SPR.nestguard = mk(88, 88, (g) => {
    g.translate(44, 44);
    g.fillStyle = 'rgba(0,0,0,0.38)'; ell(g, -2, 4, 32, 28); g.fill();
    for (const s of [-1, 1]) { g.fillStyle = rg(g, 14, s * 22, 2, 14, [[0, '#7a2a26'], [1, '#2a0d0c']]); ell(g, 14, s * 22, 14, 9, s * 0.35); g.fill(); g.fillStyle = '#e8d6b0'; g.beginPath(); g.moveTo(24, s * 20); g.lineTo(36, s * 26); g.lineTo(24, s * 27); g.fill(); }
    g.fillStyle = rg(g, -4, -4, 3, 30, [[0, '#7c2c28'], [0.55, '#4a1716'], [1, '#1a0707']]); ell(g, -4, 0, 27, 25); g.fill();
    g.strokeStyle = '#0f0404'; g.lineWidth = 2.2; g.stroke();
    const rng = mulberry32(91);
    for (let i = 0; i < 14; i++) {
      const a = rng() * TAU, r = 10 + rng() * 12, x = -4 + Math.cos(a) * r, y = Math.sin(a) * r, L = 6 + rng() * 6;
      g.fillStyle = '#e8d6b0'; g.beginPath(); g.moveTo(x + Math.cos(a + 1.6) * 2.4, y + Math.sin(a + 1.6) * 2.4); g.lineTo(x + Math.cos(a) * L, y + Math.sin(a) * L); g.lineTo(x - Math.cos(a + 1.6) * 2.4, y - Math.sin(a + 1.6) * 2.4); g.fill();
      g.strokeStyle = '#5a3a28'; g.lineWidth = 0.8; g.stroke();
    }
    g.strokeStyle = '#ff5a2a'; g.lineWidth = 1.6; g.shadowColor = '#ff4010'; g.shadowBlur = 6;
    g.beginPath(); g.moveTo(-20, -4); g.lineTo(-10, 2); g.lineTo(-14, 10); g.moveTo(-2, -16); g.lineTo(4, -8); g.stroke(); g.shadowBlur = 0;
    g.fillStyle = rg(g, 18, 0, 1, 10, [[0, '#8a3a30'], [1, '#2a0c0a']]); g.beginPath(); g.arc(17, 0, 10, 0, TAU); g.fill();
    g.fillStyle = '#ff7a3a'; g.beginPath(); g.arc(22, -3.5, 2, 0, TAU); g.arc(22, 3.5, 2, 0, TAU); g.fill();
  });
  // 분열체: 반투명 막 안에 작은 개체 네 마리가 웅크린 덩어리
  SPR.splitter = mk(62, 62, (g) => {
    g.translate(31, 31);
    drawLegs(g, 2, 15, 12, 0.7, '#2a1a24', 2.2);
    g.fillStyle = rg(g, -4, -5, 2, 21, [[0, 'rgba(240,170,200,0.95)'], [0.55, 'rgba(150,60,100,0.92)'], [1, 'rgba(60,20,40,0.95)']]); g.beginPath(); g.arc(0, 0, 19, 0, TAU); g.fill();
    g.strokeStyle = '#1e0812'; g.lineWidth = 1.8; g.stroke();
    for (const [x, y, a] of [[-7, -7, 0.4], [-7, 7, -0.4], [5, -6, 0.2], [5, 6, -0.2]]) {
      g.save(); g.translate(x, y); g.rotate(a);
      g.fillStyle = 'rgba(70,20,30,0.85)'; ell(g, 0, 0, 6, 4); g.fill();
      g.fillStyle = '#ff6a5a'; g.beginPath(); g.arc(4, -1.2, 0.9, 0, TAU); g.arc(4, 1.2, 0.9, 0, TAU); g.fill();
      g.restore();
    }
    g.strokeStyle = 'rgba(255,220,235,0.5)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(-18, 0); g.lineTo(18, 0); g.moveTo(0, -18); g.lineTo(0, 18); g.stroke();
    g.fillStyle = '#ffd0de'; g.beginPath(); g.arc(15, -3, 1.4, 0, TAU); g.arc(15, 3, 1.4, 0, TAU); g.fill();
  });
}

// 방패병 정면 방어 (철갑·폭발·기절 중에는 무시). 피해 배율 반환
function foeShieldMul(e, elem, o) {
  if (o.ap || o.heavyM || e.stunT > 0 || e.frozen > 0) return 1;
  const sx = o.sx ?? S.player.x, sy = o.sy ?? S.player.y;
  if (o.aoe || o.r) return 0.8; // 범위 피해는 방패를 돌아 들어간다
  const a = Math.atan2(sy - e.y, sx - e.x);
  if (Math.abs(angDiff(e.face, a)) < 1.05) { if (Math.random() < 0.2) addFx('spark', e.x + Math.cos(a) * e.r, e.y + Math.sin(a) * e.r, 6, '#e8d6ff'); if (Math.random() < 0.08) addText(e.x, e.y - e.r - 6, '방패', '#cdb8ff', 0.8); return RS('x_pierce') ? 0.45 : 0.25; }
  if (Math.abs(angDiff(e.face + Math.PI, a)) < 0.9) return 1.3;
  return 1;
}
// 네스트: 살아 있는 수호체가 있으면 피해 -60%
function nestGuardMul(e) {
  if (!e.guards) return 1;
  for (const g of e.guards) if (!g.dead && d2(g.x, g.y, e.x, e.y) < 700 * 700) { if (Math.random() < 0.1) addText(e.x, e.y - 60, '수호됨', '#ff9a6a', 0.9); return 0.4; }
  return 1;
}
// 네스트 실체화 시 위협도에 따라 수호체를 붙인다 (한 번만)
function nestGuardSpawn(e, th) {
  if (e.guards || G.dg) return;
  e.guards = [];
  if (th < 28) return;
  let live = 0; for (const o of G.enemies) if (o.type === 'nestguard' && !o.dead) live++;
  if (live >= 6) return; // 한 화면에 수호체가 넘치지 않게
  const n = 1 + ((e.ref && e.ref.lvl) >= 2 || th > 65 ? 1 : 0);
  for (let k = 0; k < n; k++) {
    const a = k / n * TAU + rand(0, 1), m = spawnEnemy('nestguard', e.x + Math.cos(a) * 110, e.y + Math.sin(a) * 110, th, false);
    if (m) { m.guardOf = e; m.home = e; e.guards.push(m); }
  }
}
// 수호체가 너무 멀리 끌려가면 네스트 곁으로 돌아간다. true = 이번 틱은 복귀 이동
function guardLeash(e, t) {
  const n = e.guardOf; if (!n) return false;
  if (n.dead || !G.enemies.includes(n)) { e.guardOf = null; return false; }
  const away = d2(e.x, e.y, n.x, n.y) > 620 * 620, tfar = !t || d2(t.x, t.y, n.x, n.y) > 560 * 560;
  if (!away && !tfar) return false;
  if (d2(e.x, e.y, n.x, n.y) < 150 * 150) { e.wander = e.wander ?? rand(0, TAU); return 'idle'; }
  e.wander = Math.atan2(n.y - e.y, n.x - e.x);
  return true;
}
// 교란체: 반경 안 공격 포탑 사격 정지
function disruptPulse(e, dt) {
  e._jT = (e._jT || 0) - dt; if (e._jT > 0) return;
  e._jT = 0.5; e._jp = 0.45;
  const JR = RS('f_powerdist') ? 180 : 230, JT = RS('f_powerdist') ? 0.45 : 0.75; // 전력 분산 프로토콜 (A3)
  for (const s of G.sGrid.query(e.x, e.y, JR, G.tmp3)) {
    if (s.wreck || STRUCTS[s.type].cat !== 'atk' || d2(s.x, s.y, e.x, e.y) > JR * JR) continue;
    if (!((s._jam || 0) > G.t)) addText(s.x, s.y - 30, '교란!', '#7adcff', 0.85);
    s._jam = Math.max(s._jam || 0, G.t + JT);
  }
}
// 포격체: 착탄 지점 예고 후 곡사 폭발
function artilleryFire(e, t) {
  const x = t.x + rand(-30, 30), y = t.y + rand(-30, 30), R = 78, dmg = e.dmg;
  addFx('smoke', e.x, e.y, 16, 'rgba(180,220,90,0.5)');
  const TT = RS('c_threat') ? 1.8 : 1.35; // 위협 감지 프로토콜 (A3)
  G.tele.push({ k: 'circle', shell: true, x, y, r: R, t: TT, t0: TT, fn: () => {
    addFx('boom', x, y, R, '#b8e04a'); addFx('splat', x, y, 30, '#a6e05a'); SFX.play('boom');
    const P = S.player;
    if (!P._down && d2(P.x, P.y, x, y) < (R + 14) ** 2) hurtPlayer(dmg * 0.7, 'ranged', e);
    for (const s of G.sGrid.query(x, y, R + 30, G.tmp3).slice()) if (!s.wreck && d2(s.x, s.y, x, y) < (R + STRUCTS[s.type].r) ** 2) damageStruct(s, dmg * 1.6, e);
    const f = S.fortress; if (Math.abs(f.x - x) < FORT_HW + R && Math.abs(f.y - y) < FORT_HH + R) damageFortress(dmg * 1.4, e);
    for (const o of allBases()) if (d2(o.x, o.y, x, y) < (R + 66) ** 2) damageOutpost(o, dmg * 1.4, e);
  } });
}
// 자폭충 폭발. boom=true: 스스로 터짐 (시설 큰 피해), false: 사살됨 (주변 적까지 휘말림)
function sapperBlast(e, self) {
  if (e._blown) return; e._blown = true;
  const R = self ? 105 : 85;
  addFx('boom', e.x, e.y, R, '#ff9a2a'); SFX.play('boom'); G.shake = Math.max(G.shake, self ? 7 : 4);
  for (const s of G.sGrid.query(e.x, e.y, R + 30, G.tmp3).slice()) if (!s.wreck && d2(s.x, s.y, e.x, e.y) < (R + STRUCTS[s.type].r) ** 2) damageStruct(s, e.dmg * (self ? (s.type === 'gen' ? 1.6 : 1.1) : 0.4), e);
  const f = S.fortress; if (self && Math.abs(f.x - e.x) < FORT_HW + R && Math.abs(f.y - e.y) < FORT_HH + R) damageFortress(e.dmg * 1.5, e);
  if (self) for (const o of allBases()) if (d2(o.x, o.y, e.x, e.y) < (R + 66) ** 2) damageOutpost(o, e.dmg * 1.5, e);
  const P = S.player; if (!P._down && d2(P.x, P.y, e.x, e.y) < (R + 14) ** 2) hurtPlayer(e.dmg * 0.3, 'melee', e);
  if (!self) queryEnemies(e.x, e.y, R, G.tmp2).slice().forEach(o => { if (o !== e && !o.dead && d2(o.x, o.y, e.x, e.y) < (R + o.r) ** 2) hurtEnemy(o, 60, 'fire', 'p', { sx: e.x, sy: e.y, r: R }); });
}
// 사망 시 특수 처리 (killEnemy 에서 호출)
function foeOnKill(e, elem, src) {
  if (e.type === 'sapper' && !e._blown) sapperBlast(e, false);
  if (e.type === 'splitter') {
    if (elem === 'fire' || e.burnT > 0) { addText(e.x, e.y - 24, '분열 실패', '#ffb36a', 0.9); return; }
    addFx('splat', e.x, e.y, 30, '#d86a9a');
    const th = 20 + (e.elite ? 30 : 0);
    for (let k = 0; k < 4; k++) { const a = k / 4 * TAU + rand(0, 0.6), m = spawnEnemy('swarm', e.x + Math.cos(a) * 18, e.y + Math.sin(a) * 18, th, false); if (m) { m.minion = true; m.kbx = Math.cos(a) * 220; m.kby = Math.sin(a) * 220; if (e.ib) { m.ib = true; m.ibKey = null; } if (e.dg) m.dg = true; } }
  }
}
// 추가 그리기 (drawEnemy 에서 스프라이트 위에)
function drawFoeExtra(c, e) {
  const t = e.type;
  if (t === 'disruptor' && e._jp > 0) {
    const k = 1 - e._jp / 0.45;
    c.strokeStyle = `rgba(90,210,255,${0.5 * (1 - k)})`; c.lineWidth = 3; c.beginPath(); c.arc(e.x, e.y, 30 + k * 200, 0, TAU); c.stroke();
  }
  if (t === 'sapper' && e.fuse > 0) {
    c.globalCompositeOperation = 'lighter'; glow(c, e.x, e.y, 22 + (Math.sin(G.t * 40) > 0 ? 12 : 0), 'rgba(255,160,40,0.8)'); c.globalCompositeOperation = 'source-over';
    c.strokeStyle = 'rgba(255,140,40,0.7)'; c.lineWidth = 2; c.setLineDash([6, 5]); c.beginPath(); c.arc(e.x, e.y, 119, 0, TAU); c.stroke(); c.setLineDash([]); // 폭발 범위 예고 (A4) — 플레이어 판정 반경 105+14
  }
  if (t === 'sapper' && !(e.fuse > 0) && e.target && d2(e.x, e.y, e.target.x, e.target.y) < 320 * 320 && (G.t * 4 | 0) % 2) { c.fillStyle = '#ffb347'; c.font = 'bold 13px "Noto Sans KR",sans-serif'; c.textAlign = 'center'; c.fillText('!', e.x, e.y - e.r - 8); } // 접근 경고
  if (t === 'nestguard' && e.guardOf && !e.guardOf.dead) {
    c.strokeStyle = 'rgba(255,110,60,0.18)'; c.lineWidth = 2; c.setLineDash([6, 8]); c.beginPath(); c.moveTo(e.x, e.y); c.lineTo(e.guardOf.x, e.guardOf.y); c.stroke(); c.setLineDash([]);
  }
}
