// ===== 2~4장 보스 전용 연출: 외형 · 부위 · 고유 공격 · 단계 대사 =====
// arcs.js 의 ARC_BOSS 네 개체는 수호자(guardian) 엔진(bosses2.js)을 그대로 쓰되,
// gKey 가 'a_<보스>' 를 돌려주므로 아래 부위 · 단계 · 공격 정의가 적용된다.
// 부위 상태는 기존과 같이 arcBossRec(k).gparts 에 저장된다.

Object.assign(BOSS_PARTS, {
  a_overseer: {
    cannon: { name: '레일 주포', hp: 0.12, zone: 'front', pos: [1.15, 0] },
    tracks: { name: '궤도 무한궤도', hp: 0.15, zone: 'side', pos: [0, 0.95] },
    radar:  { name: '조준 레이더', hp: 0.10, zone: 'rear', pos: [-0.85, 0] },
  },
  a_amp: {
    coilF: { name: '전방 증폭 코일', hp: 0.10, zone: 'front', pos: [1.05, 0] },
    coilL: { name: '좌측 증폭 코일', hp: 0.10, zone: 'left', pos: [-0.55, -0.95] },
    coilR: { name: '우측 증폭 코일', hp: 0.10, zone: 'right', pos: [-0.55, 0.95] },
  },
  a_net: {
    emitter: { name: '격자 방사기', hp: 0.11, zone: 'front', pos: [1.1, 0] },
    shieldG: { name: '방어막 발생기', hp: 0.13, zone: 'side', pos: [0, 1.05] },
    bay:     { name: '드론 격납고', hp: 0.11, zone: 'rear', pos: [-1.05, 0] },
  },
  a_orpheus: {
    lensL: { name: '좌측 연산 렌즈', hp: 0.09, zone: 'left', pos: [0, -1.1] },
    lensR: { name: '우측 연산 렌즈', hp: 0.09, zone: 'right', pos: [0, 1.1] },
    fins:  { name: '냉각 핀', hp: 0.12, zone: 'rear', pos: [-1.1, 0] },
  },
});
// 외형을 1.3배로 그리므로 부위 표시 위치도 맞춘다
const ARC_DRAW_SC = 1.3;
for (const k of ['a_overseer', 'a_amp', 'a_net', 'a_orpheus']) for (const q in BOSS_PARTS[k]) BOSS_PARTS[k][q].pos = BOSS_PARTS[k][q].pos.map(v => v * ARC_DRAW_SC);
Object.assign(PART_EFFECT, {
  tracks: '무한궤도가 끊어졌다 — 이동이 느려지고 돌진하지 못한다.',
  radar: '조준 레이더가 부서졌다 — 박격 포격이 빗나간다.',
  coilF: '증폭 코일 하나가 꺼졌다 — 공명 파동이 하나 줄어든다.', coilL: '증폭 코일 하나가 꺼졌다 — 공명 파동이 하나 줄어든다.', coilR: '증폭 코일 하나가 꺼졌다 — 공명 파동이 하나 줄어든다.',
  emitter: '격자 방사기가 부서졌다 — 레이저 격자가 한 방향으로만 깔린다.',
  shieldG: '방어막 발생기가 꺼졌다 — 받는 피해가 정상으로 돌아온다.',
  bay: '드론 격납고가 부서졌다 — 더 이상 드론을 내보내지 못한다.',
  lensL: '연산 렌즈 하나가 깨졌다 — 나선 탄막의 팔이 줄어든다.', lensR: '연산 렌즈 하나가 깨졌다 — 나선 탄막의 팔이 줄어든다.',
  fins: '냉각 핀이 부서졌다 — 거울 분신을 만들지 못하고, 과열로 받는 피해가 늘어난다.',
});
// 단계별 공격 순환 (summon/ring/chain/storm/spore/burst/volley 는 bosses2.js 의 공통 공격)
Object.assign(GUARD_PH, {
  a_overseer: [['railbeam', 'mortar'], ['railbeam', 'mortar', 'train', 'summon'], ['train', 'railbeam', 'charge', 'mortar']],
  a_amp:      [['pulse', 'tendril'], ['pulse', 'spore', 'tendril', 'summon'], ['pulse', 'tendril', 'spore', 'burst']],
  a_net:      [['grid', 'volley'], ['sweep', 'grid', 'drones', 'chain'], ['sweep', 'grid', 'drones', 'storm']],
  a_orpheus:  [['spiral', 'chain'], ['lattice', 'spiral', 'mirror', 'ring'], ['spiral', 'lattice', 'storm', 'mirror']],
});
const ARC_PH_LINE = {
  overseer: [null, ['orpheus', '궤도 감독관: 노선 봉쇄 2단계. 장갑 열차를 투입한다.'], ['orpheus', '궤도 감독관: 제어 한계 초과. 선로째로 밀어낸다.']],
  amp:      [null, ['lumen', '증폭기 출력이 오른다… 코일을 끄면 파동이 약해져요.'], ['lumen', '심장이 버티지 못해요. 서둘러 주세요, 지휘관!']],
  net:      [null, ['orpheus', '방어망 2단계. 회전 격자와 감시 드론을 전개한다.'], ['orpheus', '생존 확률이 떨어지고 있다. 그래도 너는 멈추지 않는군.']],
  orpheus:  [null, ['orpheus', '나는 너를 복사할 수 있다. 너보다 더 정확한 너를.'], ['orpheus', '통제가 없으면… 아무도 살아남지 못한다. 나는 그렇게 계산했다.']],
};

function arcBossKey(e) { return e.arc; }
// 피해 보정: 방어막 발생기(중앙 방어망) · 과열(냉각 핀 파괴된 ORPHEUS)
function arcDefMul(e) {
  let m = e._pz === 'rear' ? 1.15 : 1;
  if (e.arc === 'net' && !partBroken(e, 'shieldG')) { m *= 0.65; if ((e._shT || 0) < G.t) { e._shT = G.t + 1.5; addText(e.x, e.y - e.r - 14, '방어막 — 측면 발생기를 노려라', '#7fe0ff', 0.9); } }
  if (e.arc === 'orpheus' && partBroken(e, 'fins')) m *= 1.2;
  return m;
}
function arcBossPhase(e, ph) {
  const L = ARC_PH_LINE[e.arc] && ARC_PH_LINE[e.arc][ph]; if (L) radio(L[0], L[1]);
  if (e.arc === 'net' && ph === 2) arcHz({ k: 'sweep', e, a: e.face, w: 1.1, t: 0, dur: 2.6, len: 820 });
}
// ---------- 고유 위험 요소 (매 프레임 갱신) ----------
function arcHz(h) { (G.arcHz || (G.arcHz = [])).push(h); return h; }
function segD2xy(px, py, x0, y0, x1, y1) { const dx = x1 - x0, dy = y1 - y0, L = dx * dx + dy * dy || 1, t = clamp(((px - x0) * dx + (py - y0) * dy) / L, 0, 1), qx = x0 + dx * t - px, qy = y0 + dy * t - py; return qx * qx + qy * qy; }
function arcBeam(x0, y0, x1, y1, w, col, dur) { arcHz({ k: 'beam', x0, y0, x1, y1, w, col, t: 0, dur: dur || 0.35 }); }
function arcBossTick(e, dt) {
  const L = G.arcHz; if (!L || !L.length) return;
  const P = S.player;
  for (let i = L.length - 1; i >= 0; i--) {
    const h = L[i]; h.t += dt;
    if (h.k === 'pulse') {
      const r = h.t * 420; h.r = r;
      if (!h.hit && !P._down) { const dd = Math.sqrt(d2(P.x, P.y, h.x, h.y)), a = Math.atan2(P.y - h.y, P.x - h.x); if (Math.abs(dd - r) < 26 && Math.abs(angDiff(h.gap, a)) > 0.42) { h.hit = true; hurtPlayer(BD(18, e)); P._poison = Math.max(P._poison || 0, 1.5); } }
      for (const s of G.sGrid.query(h.x, h.y, r + 30, G.tmp3)) if (!s.wreck && s.home !== 'f' && !h.sh?.has(s) && Math.abs(Math.sqrt(d2(s.x, s.y, h.x, h.y)) - r) < 30) { (h.sh || (h.sh = new Set())).add(s); damageStruct(s, 35, e); }
      if (r > 950) L.splice(i, 1);
    } else if (h.k === 'sweep') {
      if (h.e.dead) { L.splice(i, 1); continue; }
      h.a += h.w * dt * (h.dir || 1); h.x = h.e.x; h.y = h.e.y;
      const x1 = h.x + Math.cos(h.a) * h.len, y1 = h.y + Math.sin(h.a) * h.len;
      h.hc = (h.hc || 0) - dt;
      if (h.hc <= 0 && !P._down && segD2xy(P.x, P.y, h.x, h.y, x1, y1) < 30 * 30) { h.hc = 0.4; hurtPlayer(BD(14, e)); }
      if (Math.random() < dt * 20) addFx('spark', x1, y1, 4, '#9fe6ff');
      if (h.t > h.dur) L.splice(i, 1);
    } else if (h.k === 'spiral') {
      if (h.e.dead) { L.splice(i, 1); continue; }
      h.cd = (h.cd || 0) - dt;
      if (h.cd <= 0) {
        h.cd = 0.13; h.a += 0.32;
        for (let k = 0; k < h.arms; k++) { const a = h.a + k * TAU / h.arms; proj({ kind: 'glob', col: '#ff5a7a', elem: 'bolt', x: h.e.x + Math.cos(a) * 60, y: h.e.y + Math.sin(a) * 60, vx: Math.cos(a) * 290, vy: Math.sin(a) * 290, r: 9, dmg: 11, life: 2.6 }); }
      }
      if (h.t > h.dur) L.splice(i, 1);
    } else if (h.k === 'train') {
      // 장갑 열차: 예고선을 따라 질주 — 닿으면 큰 피해 · 경로의 구조물 파손
      if (h.t < h.warn) continue;
      const u = (h.t - h.warn) * 1700, x = h.x0 + Math.cos(h.a) * u, y = h.y0 + Math.sin(h.a) * u; h.x = x; h.y = y;
      if (!h.hit && !P._down && segD2xy(P.x, P.y, x, y, x - Math.cos(h.a) * 520, y - Math.sin(h.a) * 520) < 70 * 70) { h.hit = true; hurtPlayer(BD(42, e)); P.x += -Math.sin(h.a) * 120; P.y += Math.cos(h.a) * 120; }
      h.st = (h.st || 0) - dt; if (h.st <= 0) { h.st = 0.12; bossHitStructsAt(x, y, 80, 120, e); if (!h.snd) { h.snd = 1; SFX.play('boom'); G.shake = Math.max(G.shake, 10); } }
      if (Math.random() < dt * 30) addFx('spark', x - Math.cos(h.a) * rand(0, 500), y - Math.sin(h.a) * rand(0, 500), 4, '#ffd27a');
      if (u > h.len + 600) L.splice(i, 1);
    } else if (h.t > h.dur) L.splice(i, 1);
  }
}
function arcHzClear() { G.arcHz = []; }
// 고유 공격: 처리하면 true
function arcBossAttack(e, kind) {
  const P = S.player, k = e.arc;
  if (kind === 'railbeam') {
    const n = !partBroken(e, 'cannon') && e.bph === 2 ? 3 : 1, w = partBroken(e, 'cannon') ? 18 : 34, a0 = Math.atan2(P.y - e.y, P.x - e.x);
    e.casting = true; e._charge = G.t;
    for (let q = 0; q < n; q++) { const a = a0 + (q - (n - 1) / 2) * 0.32; G.tele.push({ k: 'lane', x: e.x, y: e.y, a, len: 1100, w: w * 2, t: 1.1, t0: 1.1, _boss: true }); }
    setTimeoutGame(1.1, () => {
      e.casting = false; e._charge = 0; if (e.dead) return;
      for (let q = 0; q < n; q++) {
        const a = a0 + (q - (n - 1) / 2) * 0.32, mx = e.x + Math.cos(a) * e.r * 1.2, my = e.y + Math.sin(a) * e.r * 1.2, x1 = e.x + Math.cos(a) * 1100, y1 = e.y + Math.sin(a) * 1100;
        arcBeam(mx, my, x1, y1, w, '#ffb347', 0.4);
        if (!P._down && segD2xy(P.x, P.y, mx, my, x1, y1) < (w + 14) ** 2) hurtPlayer(BD(34, e));
        for (let s = 0; s < 1; s += 0.2) bossHitStructsAt(lerp(mx, x1, s), lerp(my, y1, s), 40, 90, e);
      }
      SFX.play('zap'); G.shake = Math.max(G.shake, 9);
    });
    return true;
  }
  if (kind === 'mortar') {
    const blind = partBroken(e, 'radar'), lead = !blind && P._moving ? 150 : 0, vx = Math.cos(P._lastDir || 0), vy = Math.sin(P._lastDir || 0);
    bossWarn(e, blind ? `${e.gd.name}: 레이더 손상 — 박격포가 흩어진다` : `${e.gd.name}이(가) 조준을 고정했다 — 박격 포격!`);
    for (let q = 0; q < 5; q++) {
      const s = blind ? 320 : 120, x = P.x + vx * lead + rand(-s, s), y = P.y + vy * lead + rand(-s, s);
      bossCircle(x, y, 90, 1.2 + q * 0.16, () => { addFx('boom', x, y, 90, '#ffb347'); if (!P._down && d2(x, y, P.x, P.y) < 90 * 90) hurtPlayer(BD(22, e)); bossHitStructsAt(x, y, 90, 80, e); });
    }
    return true;
  }
  if (kind === 'train') {
    const a = Math.atan2(P.y - e.y, P.x - e.x) + Math.PI / 2 * (Math.random() < 0.5 ? 1 : -1) + rand(-0.3, 0.3), L = 2600;
    const x0 = P.x - Math.cos(a) * L / 2, y0 = P.y - Math.sin(a) * L / 2;
    G.tele.push({ k: 'lane', x: x0, y: y0, a, len: L, w: 130, t: 1.7, t0: 1.7, _boss: true });
    arcHz({ k: 'train', x0, y0, a, len: L, warn: 1.7, t: 0 });
    bossWarn(e, '장갑 열차 진입! 예고선에서 벗어나라');
    return true;
  }
  if (kind === 'charge') {
    if (partBroken(e, 'tracks')) return arcBossAttack(e, 'mortar');
    const a = Math.atan2(P.y - e.y, P.x - e.x); e.casting = true; e.face = a;
    G.tele.push({ k: 'lane', x: e.x, y: e.y, a, len: 680, w: e.r * 1.7, t: 0.9, t0: 0.9, _boss: true });
    setTimeoutGame(0.9, () => { e.casting = false; if (!e.dead) { e.dashT = 0.85; e.dashA = a; e.dashHit = false; } });
    return true;
  }
  if (kind === 'pulse') {
    const n = 1 + ['coilF', 'coilL', 'coilR'].filter(q => !partBroken(e, q)).length;
    bossWarn(e, `공명 파동 ${n}회 — 파동의 틈(밝은 부분)으로 피하라`);
    for (let q = 0; q < n; q++) setTimeoutGame(0.5 + q * 0.75, () => { if (e.dead) return; arcHz({ k: 'pulse', x: e.x, y: e.y, gap: rand(0, TAU), t: 0, r: 0 }); addFx('nova', e.x, e.y, 160, '#a6e05a'); SFX.play('boom'); });
    return true;
  }
  if (kind === 'tendril') {
    const n = 3 + e.bph * 2, a0 = Math.atan2(P.y - e.y, P.x - e.x) + rand(-0.2, 0.2);
    e.casting = true;
    for (let q = 0; q < n; q++) { const a = a0 + q * TAU / n; G.tele.push({ k: 'lane', x: e.x, y: e.y, a, len: 720, w: 52, t: 0.95, t0: 0.95, _boss: true }); }
    setTimeoutGame(0.95, () => {
      e.casting = false; if (e.dead) return;
      for (let q = 0; q < n; q++) { const a = a0 + q * TAU / n, x1 = e.x + Math.cos(a) * 720, y1 = e.y + Math.sin(a) * 720; arcHz({ k: 'tendril', x0: e.x, y0: e.y, x1, y1, t: 0, dur: 0.55, ph: rand(0, 6) }); if (!P._down && segD2xy(P.x, P.y, e.x, e.y, x1, y1) < 40 * 40) { hurtPlayer(BD(20, e)); P._poison = 3; } bossHitStructsAt(lerp(e.x, x1, 0.7), lerp(e.y, y1, 0.7), 50, 60, e); }
      SFX.play('scatter');
    });
    return true;
  }
  if (kind === 'grid') {
    const both = !partBroken(e, 'emitter'), a = rand(0, Math.PI), cx = P.x, cy = P.y, gap = 230, L = 1500;
    const lines = [];
    for (const dA of both ? [0, Math.PI / 2] : [0]) for (let q = -2; q <= 2; q++) { const aa = a + dA, ox = cx + Math.cos(aa + Math.PI / 2) * q * gap, oy = cy + Math.sin(aa + Math.PI / 2) * q * gap; lines.push([ox - Math.cos(aa) * L / 2, oy - Math.sin(aa) * L / 2, aa]); }
    for (const l of lines) G.tele.push({ k: 'lane', x: l[0], y: l[1], a: l[2], len: L, w: 36, t: 1.25, t0: 1.25, _boss: true });
    bossWarn(e, '레이저 격자 — 칸 안으로 피하라');
    setTimeoutGame(1.25, () => {
      if (e.dead) return; let hit = false;
      for (const l of lines) { const x1 = l[0] + Math.cos(l[2]) * L, y1 = l[1] + Math.sin(l[2]) * L; arcBeam(l[0], l[1], x1, y1, 16, '#7fe0ff', 0.45); if (!hit && !P._down && segD2xy(P.x, P.y, l[0], l[1], x1, y1) < 32 * 32) { hit = true; hurtPlayer(BD(26, e)); } }
      SFX.play('zap');
    });
    return true;
  }
  if (kind === 'sweep') {
    const a = Math.atan2(P.y - e.y, P.x - e.x) - 1.6;
    e.casting = true; setTimeoutGame(2.8, () => { e.casting = false; });
    G.tele.push({ k: 'circle', x: e.x, y: e.y, r: 820, t: 0.7, t0: 0.7, _boss: true, fn: () => { } });
    setTimeoutGame(0.7, () => { if (!e.dead) arcHz({ k: 'sweep', e, a, w: 1.25 + e.bph * 0.15, t: 0, dur: 2.5, len: 820, dir: 1 }); });
    bossWarn(e, '회전 레이저 — 빔이 지나가기 전에 반대편으로');
    return true;
  }
  if (kind === 'drones') {
    if (partBroken(e, 'bay')) return arcBossAttack(e, 'grid');
    if (G.enemies.filter(q => q.arcDrone && !q.dead).length >= 6) return arcBossAttack(e, 'grid');
    notify(`${e.gd.name}이(가) 감시 드론을 내보낸다!`, 'warn');
    for (let q = 0; q < 3; q++) { const a = e.face + Math.PI + (q - 1) * 0.6, d = spawnEnemy('flyer', e.x + Math.cos(a) * 120, e.y + Math.sin(a) * 120, 55, false); if (d) { d.arcDrone = true; d.hp = d.maxhp = d.maxhp * 1.6; d.spd *= 1.15; } }
    return true;
  }
  if (kind === 'spiral') {
    const arms = 2 + (partBroken(e, 'lensL') ? 0 : 1) + (partBroken(e, 'lensR') ? 0 : 1) + (e.bph === 2 ? 1 : 0);
    e.casting = true; setTimeoutGame(2.6, () => { e.casting = false; });
    arcHz({ k: 'spiral', e, arms, a: rand(0, TAU), t: 0, dur: 2.5 });
    return true;
  }
  if (kind === 'lattice') {
    const cx = P.x, cy = P.y, sp = 190;
    bossWarn(e, '연산 격자 — 두 번 반전된다. 빈 칸으로!');
    for (let wv = 0; wv < 2; wv++) for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) {
      if (((i + j) & 1) !== wv) continue; const x = cx + i * sp, y = cy + j * sp;
      bossCircle(x, y, 92, 1.2 + wv * 1.0, () => { addFx('ring', x, y, 92, '#ff5a7a'); if (!P._down && d2(x, y, P.x, P.y) < 92 * 92) hurtPlayer(BD(20, e)); bossHitStructsAt(x, y, 92, 50, e); });
    }
    return true;
  }
  if (kind === 'mirror') {
    if (partBroken(e, 'fins') || G.enemies.filter(q => q.arcClone && !q.dead).length >= 4) return arcBossAttack(e, 'lattice');
    radio('orpheus', '거울 분신 생성. 어느 쪽이 진짜인지 계산해 보아라.');
    for (let q = 0; q < 2; q++) { const a = rand(0, TAU), d = spawnEnemy('flyer', e.x + Math.cos(a) * 240, e.y + Math.sin(a) * 240, 60, false); if (d) { d.arcClone = true; d.hp = d.maxhp = d.maxhp * 3; d.r = 30; d.spd *= 0.8; addFx('nova', d.x, d.y, 90, '#ff5a7a'); } }
    return true;
  }
  return false;
}

// ---------- 그리기 ----------
function arcPanel(c, x, y, w, h, fill, line) { c.fillStyle = fill; c.fillRect(x, y, w, h); c.strokeStyle = line || '#111'; c.lineWidth = 2; c.strokeRect(x, y, w, h); }
function drawArcBoss(c, e) {
  const r = e.r, t = G.t, hurt = e.flash > 0, ph = e.bph || 0;
  c.save(); c.translate(e.x, e.y);
  // 그림자
  c.fillStyle = 'rgba(0,0,0,0.38)'; c.beginPath(); c.ellipse(10, 18, r * 1.6, r * 1.2, 0, 0, TAU); c.fill();
  c.rotate(e.face); c.scale(ARC_DRAW_SC, ARC_DRAW_SC);
  if (artArc(c, e, r, t)) { /* 구운 그림 */ }
  else if (e.arc === 'overseer') drawOverseer(c, e, r, t);
  else if (e.arc === 'amp') drawAmp(c, e, r, t);
  else if (e.arc === 'net') drawNet(c, e, r, t);
  else drawOrpheusCore(c, e, r, t);
  c.restore();
  if (hurt) { c.globalCompositeOperation = 'lighter'; glow(c, e.x, e.y, r * 1.3, 'rgba(255,255,255,0.35)'); c.globalCompositeOperation = 'source-over'; }
  if (ph === 2 && Math.random() < 0.25) addFx('spark', e.x + rand(-r, r), e.y + rand(-r, r), 4, e.gd.col);
}
function drawOverseer(c, e, r, t) {
  const tr = !partBroken(e, 'tracks'), mv = (t * (tr ? 60 : 25)) % 12;
  // 무한궤도
  for (const sy of [-1, 1]) {
    c.fillStyle = '#1b1a18'; c.fillRect(-r * 1.05, sy * r * 0.62 - r * 0.2, r * 2.1, r * 0.4);
    c.strokeStyle = '#3a3833'; c.lineWidth = 2;
    for (let x = -r * 1.05 + mv; x < r * 1.05; x += 12) { c.beginPath(); c.moveTo(x, sy * r * 0.62 - r * 0.2); c.lineTo(x, sy * r * 0.62 + r * 0.2); c.stroke(); }
    for (let k = -2; k <= 2; k++) { c.fillStyle = '#4a463e'; c.beginPath(); c.arc(k * r * 0.42, sy * r * 0.62, r * 0.13, 0, TAU); c.fill(); }
    if (!tr && sy === 1) { c.strokeStyle = '#ff9a3a'; c.lineWidth = 3; c.beginPath(); c.moveTo(r * 0.2, r * 0.45); c.lineTo(r * 0.5, r * 0.85); c.stroke(); }
  }
  // 차체 장갑
  arcPanel(c, -r * 0.85, -r * 0.48, r * 1.6, r * 0.96, '#5a4a36', '#111');
  c.fillStyle = '#6e5a40'; c.fillRect(-r * 0.7, -r * 0.36, r * 0.6, r * 0.72); c.fillRect(r * 0.0, -r * 0.36, r * 0.55, r * 0.72);
  c.strokeStyle = 'rgba(0,0,0,0.35)'; c.lineWidth = 1.5; for (let k = -2; k <= 2; k++) { c.beginPath(); c.moveTo(-r * 0.8, k * r * 0.17); c.lineTo(r * 0.7, k * r * 0.17); c.stroke(); }
  // 경고 표지 (노랑-검정 줄무늬)
  for (let k = 0; k < 6; k++) { c.fillStyle = k % 2 ? '#111' : '#ffb347'; c.fillRect(-r * 0.85 + k * r * 0.12, r * 0.38, r * 0.12, r * 0.1); }
  // 레일 주포
  const cn = !partBroken(e, 'cannon'), chg = e._charge ? clamp((G.t - e._charge) / 1.1, 0, 1) : 0;
  c.fillStyle = cn ? '#3a3a40' : '#2a2420'; c.fillRect(r * 0.2, -r * 0.12, r * (cn ? 1.1 : 0.7), r * 0.24);
  c.fillStyle = '#7a7a84'; c.fillRect(r * 0.2, -r * 0.2, r * 0.9 * (cn ? 1 : 0.7), r * 0.06); c.fillRect(r * 0.2, r * 0.14, r * 0.9 * (cn ? 1 : 0.7), r * 0.06);
  if (cn) for (let k = 0; k < 4; k++) { c.fillStyle = chg > k / 4 ? '#ffd36a' : '#553'; c.fillRect(r * (0.4 + k * 0.18), -r * 0.05, r * 0.08, r * 0.1); }
  if (chg > 0) { c.globalCompositeOperation = 'lighter'; glow(c, r * 1.3, 0, r * (0.3 + chg * 0.6), 'rgba(255,190,80,0.8)'); c.globalCompositeOperation = 'source-over'; }
  // 포탑 돔
  c.fillStyle = '#4a3c2c'; c.beginPath(); c.arc(-r * 0.05, 0, r * 0.32, 0, TAU); c.fill(); c.strokeStyle = '#111'; c.lineWidth = 2; c.stroke();
  c.fillStyle = (t * 3 | 0) % 2 ? '#ff5a3a' : '#5a1a10'; c.beginPath(); c.arc(-r * 0.05, 0, r * 0.08, 0, TAU); c.fill();
  // 회전 레이더
  if (!partBroken(e, 'radar')) {
    c.save(); c.translate(-r * 0.72, 0); c.rotate(t * 2.2);
    c.fillStyle = '#8a8a90'; c.fillRect(-r * 0.04, -r * 0.3, r * 0.08, r * 0.6); c.fillStyle = '#b0b4ba'; c.beginPath(); c.ellipse(0, -r * 0.3, r * 0.16, r * 0.06, 0, 0, TAU); c.fill();
    c.restore();
    c.globalCompositeOperation = 'lighter'; c.fillStyle = 'rgba(255,90,58,0.08)'; c.beginPath(); c.moveTo(-r * 0.72, 0); c.arc(-r * 0.72, 0, r * 3, t * 2.2 - 0.25 - Math.PI / 2, t * 2.2 + 0.25 - Math.PI / 2); c.closePath(); c.fill(); c.globalCompositeOperation = 'source-over';
  } else { c.fillStyle = '#222'; c.fillRect(-r * 0.8, -r * 0.1, r * 0.16, r * 0.2); }
  if (e.hp < e.maxhp * 0.5 && Math.random() < 0.2) addFx('smoke', e.x + rand(-r, r) * 0.5, e.y + rand(-r, r) * 0.5, 16, 'rgba(50,45,40,0.6)');
}
function drawAmp(c, e, r, t) {
  const pul = 1 + Math.sin(t * (3 + (e.bph || 0))) * 0.06;
  // 촉수
  c.lineCap = 'round';
  for (let k = 0; k < 9; k++) {
    const a = k / 9 * TAU + Math.sin(t * 0.7 + k) * 0.15, L = r * (1.4 + Math.sin(t * 1.3 + k * 2) * 0.2), bx = Math.cos(a), by = Math.sin(a), w = Math.sin(t * 2 + k) * r * 0.35;
    c.strokeStyle = '#3a4a22'; c.lineWidth = r * 0.16; c.beginPath(); c.moveTo(bx * r * 0.6, by * r * 0.6); c.quadraticCurveTo(bx * L * 0.7 - by * w, by * L * 0.7 + bx * w, bx * L, by * L); c.stroke();
    c.strokeStyle = '#6a8a3a'; c.lineWidth = r * 0.06; c.stroke();
  }
  c.lineCap = 'butt';
  // 몸통 (맥동하는 낭)
  const g = c.createRadialGradient(0, 0, r * 0.1, 0, 0, r * 0.9 * pul); g.addColorStop(0, '#d8ff8a'); g.addColorStop(0.4, '#7aa040'); g.addColorStop(1, '#2a3a18');
  c.fillStyle = g; c.beginPath(); for (let k = 0; k <= 24; k++) { const a = k / 24 * TAU, rr = r * 0.9 * pul * (1 + Math.sin(a * 5 + t * 2) * 0.05); c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } c.closePath(); c.fill(); c.strokeStyle = '#18200c'; c.lineWidth = 3; c.stroke();
  // 혈관
  c.strokeStyle = 'rgba(40,60,10,0.7)'; c.lineWidth = 2; for (let k = 0; k < 6; k++) { const a = k / 6 * TAU + 0.3; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(Math.cos(a + 0.4) * r * 0.4, Math.sin(a + 0.4) * r * 0.4, Math.cos(a) * r * 0.8, Math.sin(a) * r * 0.8); c.stroke(); }
  // 인간이 덧붙인 금속 고정 링 (외부 증폭기)
  c.strokeStyle = '#8a8a7a'; c.lineWidth = 5; c.beginPath(); c.arc(0, 0, r * 0.55, 0, TAU); c.stroke(); c.setLineDash([6, 8]); c.strokeStyle = '#3a3a30'; c.lineWidth = 3; c.stroke(); c.setLineDash([]);
  // 증폭 코일 3개 + 코일 사이 방전
  const coils = [['coilF', 1.05, 0], ['coilL', -0.55, -0.95], ['coilR', -0.55, 0.95]], on = [];
  for (const [k, px, py] of coils) {
    const x = px * r, y = py * r, alive = !partBroken(e, k);
    c.fillStyle = alive ? '#5a5a62' : '#2a2a2a'; c.fillRect(x - r * 0.14, y - r * 0.14, r * 0.28, r * 0.28); c.strokeStyle = '#111'; c.lineWidth = 2; c.strokeRect(x - r * 0.14, y - r * 0.14, r * 0.28, r * 0.28);
    if (alive) { on.push([x, y]); c.strokeStyle = '#c8a040'; c.lineWidth = 2; for (let q = -2; q <= 2; q++) { c.beginPath(); c.moveTo(x - r * 0.12, y + q * r * 0.05); c.lineTo(x + r * 0.12, y + q * r * 0.05); c.stroke(); } c.globalCompositeOperation = 'lighter'; glow(c, x, y, r * (0.28 + Math.sin(t * 9 + px) * 0.05), 'rgba(200,255,120,0.75)'); c.globalCompositeOperation = 'source-over'; }
  }
  c.globalCompositeOperation = 'lighter'; c.strokeStyle = 'rgba(210,255,140,0.8)'; c.lineWidth = 2;
  for (let i = 0; i < on.length; i++) { const a = on[i], b = on[(i + 1) % on.length]; if (on.length < 2) break; c.beginPath(); c.moveTo(a[0], a[1]); for (let q = 1; q < 6; q++) c.lineTo(lerp(a[0], b[0], q / 6) + rand(-6, 6), lerp(a[1], b[1], q / 6) + rand(-6, 6)); c.lineTo(b[0], b[1]); c.stroke(); }
  glow(c, 0, 0, r * 0.45 * pul, 'rgba(200,255,110,0.5)'); c.globalCompositeOperation = 'source-over';
  if (Math.random() < 0.15) addFx('smoke', e.x + rand(-r, r), e.y + rand(-r, r), 18, 'rgba(160,220,90,0.35)');
}
function drawNet(c, e, r, t) {
  const hov = Math.sin(t * 2) * 4;
  c.translate(0, hov);
  // 육각 플랫폼
  c.fillStyle = '#26323c'; c.strokeStyle = '#0c1014'; c.lineWidth = 3;
  c.beginPath(); for (let k = 0; k < 6; k++) { const a = k / 6 * TAU; c.lineTo(Math.cos(a) * r * 0.95, Math.sin(a) * r * 0.95); } c.closePath(); c.fill(); c.stroke();
  c.fillStyle = '#34444f'; c.beginPath(); for (let k = 0; k < 6; k++) { const a = k / 6 * TAU; c.lineTo(Math.cos(a) * r * 0.62, Math.sin(a) * r * 0.62); } c.closePath(); c.fill();
  c.strokeStyle = 'rgba(127,224,255,0.45)'; c.lineWidth = 1.5; for (let k = 0; k < 6; k++) { const a = k / 6 * TAU; c.beginPath(); c.moveTo(Math.cos(a) * r * 0.62, Math.sin(a) * r * 0.62); c.lineTo(Math.cos(a) * r * 0.95, Math.sin(a) * r * 0.95); c.stroke(); }
  // 회전 외곽 고리와 노드
  c.save(); c.rotate(t * 0.8);
  c.strokeStyle = '#5a6a78'; c.lineWidth = 4; c.beginPath(); c.arc(0, 0, r * 1.2, 0, TAU); c.stroke();
  for (let k = 0; k < 6; k++) { const a = k / 6 * TAU; c.fillStyle = (t * 4 + k | 0) % 3 ? '#7fe0ff' : '#1a3a48'; c.beginPath(); c.arc(Math.cos(a) * r * 1.2, Math.sin(a) * r * 1.2, r * 0.08, 0, TAU); c.fill(); }
  c.restore();
  // 격자 방사기 (전면)
  if (!partBroken(e, 'emitter')) { c.fillStyle = '#4a5a68'; c.fillRect(r * 0.6, -r * 0.2, r * 0.5, r * 0.4); c.strokeStyle = '#111'; c.lineWidth = 2; c.strokeRect(r * 0.6, -r * 0.2, r * 0.5, r * 0.4); c.globalCompositeOperation = 'lighter'; glow(c, r * 1.1, 0, r * 0.3 + Math.sin(t * 8) * 4, 'rgba(127,224,255,0.85)'); c.globalCompositeOperation = 'source-over'; }
  // 드론 격납고 (후면): 해치 개폐
  if (!partBroken(e, 'bay')) { const o = (Math.sin(t * 1.5) + 1) * 0.5; c.fillStyle = '#1a2228'; c.fillRect(-r * 1.1, -r * 0.25, r * 0.4, r * 0.5); c.fillStyle = '#56646e'; c.fillRect(-r * 1.1, -r * 0.25, r * 0.4, r * 0.25 * (1 - o)); c.fillRect(-r * 1.1, r * 0.25 - r * 0.25 * (1 - o), r * 0.4, r * 0.25 * (1 - o)); }
  // 중앙 눈
  c.fillStyle = '#0a1418'; c.beginPath(); c.arc(0, 0, r * 0.3, 0, TAU); c.fill(); c.globalCompositeOperation = 'lighter'; glow(c, 0, 0, r * 0.3, 'rgba(127,224,255,0.9)'); c.globalCompositeOperation = 'source-over';
  // 방어막
  if (!partBroken(e, 'shieldG')) {
    c.fillStyle = '#5a6a78'; c.fillRect(-r * 0.15, r * 0.85, r * 0.3, r * 0.3);
    c.strokeStyle = `rgba(127,224,255,${0.25 + Math.sin(t * 3) * 0.1})`; c.lineWidth = 2;
    for (let k = 0; k < 12; k++) { const a = k / 12 * TAU + t * 0.3; c.beginPath(); for (let q = 0; q < 7; q++) { const b = q / 6 * TAU; c.lineTo(Math.cos(a) * r * 1.45 + Math.cos(b) * r * 0.2, Math.sin(a) * r * 1.45 + Math.sin(b) * r * 0.2); } c.stroke(); }
  }
}
function drawOrpheusCore(c, e, r, t) {
  const P = S.player, la = Math.atan2(P.y - e.y, P.x - e.x) - e.face;
  // 냉각 핀 (후면)
  const fins = !partBroken(e, 'fins');
  for (let k = -3; k <= 3; k++) { c.fillStyle = fins ? '#3a2a34' : '#1a1418'; c.fillRect(-r * 1.25, k * r * 0.12 - r * 0.04, r * 0.45, r * 0.08); if (!fins && Math.random() < 0.05) addFx('smoke', e.x - Math.cos(e.face) * r, e.y - Math.sin(e.face) * r, 14, 'rgba(255,120,120,0.4)'); }
  // 동심 고리 3개
  for (let q = 0; q < 3; q++) {
    c.save(); c.rotate(t * (0.6 + q * 0.35) * (q % 2 ? -1 : 1)); c.strokeStyle = q === 1 ? 'rgba(255,90,122,0.8)' : 'rgba(194,122,255,0.7)'; c.lineWidth = 3; c.setLineDash([r * 0.3, r * 0.12]);
    c.beginPath(); c.ellipse(0, 0, r * (1.0 + q * 0.22), r * (0.6 + q * 0.16), 0, 0, TAU); c.stroke(); c.setLineDash([]); c.restore();
  }
  // 연산 렌즈 (좌우)
  for (const [k, sy] of [['lensL', -1], ['lensR', 1]]) { const alive = !partBroken(e, k); c.fillStyle = alive ? '#2a1a28' : '#111'; c.beginPath(); c.arc(0, sy * r * 1.1, r * 0.2, 0, TAU); c.fill(); c.strokeStyle = '#111'; c.lineWidth = 2; c.stroke(); if (alive) { c.globalCompositeOperation = 'lighter'; glow(c, 0, sy * r * 1.1, r * 0.22, 'rgba(255,120,200,0.8)'); c.globalCompositeOperation = 'source-over'; } }
  // 본체 구
  const g = c.createRadialGradient(-r * 0.2, -r * 0.2, r * 0.05, 0, 0, r * 0.8); g.addColorStop(0, '#ffd0e0'); g.addColorStop(0.35, '#c0386a'); g.addColorStop(1, '#2a0a1a');
  c.fillStyle = g; c.beginPath(); c.arc(0, 0, r * 0.78, 0, TAU); c.fill(); c.strokeStyle = '#120408'; c.lineWidth = 3; c.stroke();
  // 회로 무늬
  c.strokeStyle = 'rgba(255,200,230,0.35)'; c.lineWidth = 1.5; for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; c.beginPath(); c.moveTo(Math.cos(a) * r * 0.3, Math.sin(a) * r * 0.3); c.lineTo(Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55); c.lineTo(Math.cos(a + 0.2) * r * 0.7, Math.sin(a + 0.2) * r * 0.7); c.stroke(); }
  // 플레이어를 쫓는 눈
  const ex = Math.cos(la) * r * 0.22, ey = Math.sin(la) * r * 0.22;
  c.fillStyle = '#fff'; c.beginPath(); c.arc(ex, ey, r * 0.2, 0, TAU); c.fill(); c.fillStyle = '#ff1a4a'; c.beginPath(); c.arc(ex + Math.cos(la) * r * 0.05, ey + Math.sin(la) * r * 0.05, r * 0.1, 0, TAU); c.fill();
  c.globalCompositeOperation = 'lighter'; glow(c, 0, 0, r * (1.0 + Math.sin(t * 4) * 0.08), 'rgba(255,90,122,0.35)'); c.globalCompositeOperation = 'source-over';
  // 글리치 조각
  if ((e.bph || 0) >= 1) for (let k = 0; k < 3; k++) if (Math.random() < 0.3) { c.fillStyle = `rgba(${Math.random() < 0.5 ? '255,90,122' : '127,224,255'},0.55)`; c.fillRect(rand(-r, r), rand(-r, r), rand(8, 30), rand(2, 6)); }
}
// 드론 · 거울 분신 (비행 개체 외형 교체)
function drawArcMinion(c, e) {
  const t = G.t;
  c.save(); c.translate(e.x, e.y);
  c.fillStyle = 'rgba(0,0,0,0.3)'; c.beginPath(); c.ellipse(8, 18, e.r, e.r * 0.5, 0, 0, TAU); c.fill();
  c.rotate(e.face);
  if (e.arcDrone && ART.drone) { artLay(c, 'drone', G.t * 40, 0, 0, 0, Math.max(1, e.r / 16)); c.globalCompositeOperation = 'lighter'; glow(c, 8, 0, 8, 'rgba(127,224,255,0.6)'); c.globalCompositeOperation = 'source-over'; }
  else if (e.arcDrone) {
    c.fillStyle = '#34444f'; c.strokeStyle = '#0c1014'; c.lineWidth = 2;
    c.fillRect(-10, -10, 20, 20); c.strokeRect(-10, -10, 20, 20);
    for (const [x, y] of [[-14, -14], [14, -14], [-14, 14], [14, 14]]) { c.strokeStyle = '#5a6a78'; c.beginPath(); c.moveTo(0, 0); c.lineTo(x, y); c.stroke(); c.strokeStyle = 'rgba(200,230,255,0.6)'; c.beginPath(); c.ellipse(x, y, 8, 2, t * 30, 0, TAU); c.stroke(); }
    c.globalCompositeOperation = 'lighter'; glow(c, 8, 0, 8, 'rgba(127,224,255,0.9)'); c.globalCompositeOperation = 'source-over';
  } else {
    c.globalAlpha = 0.6 + Math.sin(t * 10 + e.ph) * 0.2;
    const g = c.createRadialGradient(0, 0, 2, 0, 0, e.r); g.addColorStop(0, '#ffd0e0'); g.addColorStop(1, 'rgba(192,56,106,0.2)');
    c.fillStyle = g; c.beginPath(); c.arc(0, 0, e.r, 0, TAU); c.fill();
    c.strokeStyle = 'rgba(255,90,122,0.8)'; c.lineWidth = 2; c.beginPath(); c.ellipse(0, 0, e.r * 1.3, e.r * 0.7, t * 2, 0, TAU); c.stroke();
    c.fillStyle = '#ff1a4a'; c.beginPath(); c.arc(e.r * 0.3, 0, 5, 0, TAU); c.fill(); c.globalAlpha = 1;
  }
  c.restore();
  if (e.flash > 0) { c.globalCompositeOperation = 'lighter'; glow(c, e.x, e.y, e.r * 1.4, 'rgba(255,255,255,0.4)'); c.globalCompositeOperation = 'source-over'; }
  if (e.hp < e.maxhp) hpBar(c, e.x, e.y - e.r - 10, e.r * 2, e.hp / e.maxhp, '#e0503a');
}
// 위험 요소 그리기 (월드 좌표)
function arcHzDraw(c) {
  const L = G.arcHz; if (!L || !L.length) return;
  c.save(); c.globalCompositeOperation = 'lighter';
  for (const h of L) {
    if (h.k === 'beam') { const k = 1 - h.t / h.dur; c.strokeStyle = hexA(h.col, k); c.lineWidth = h.w * 2 * (0.6 + k * 0.4); c.lineCap = 'round'; c.beginPath(); c.moveTo(h.x0, h.y0); c.lineTo(h.x1, h.y1); c.stroke(); c.strokeStyle = `rgba(255,255,255,${k})`; c.lineWidth = h.w * 0.6; c.stroke(); c.lineCap = 'butt'; }
    else if (h.k === 'pulse') { c.strokeStyle = 'rgba(190,255,110,0.75)'; c.lineWidth = 18; c.beginPath(); c.arc(h.x, h.y, h.r, h.gap + 0.42, h.gap - 0.42 + TAU); c.stroke(); c.strokeStyle = 'rgba(255,255,255,0.5)'; c.lineWidth = 4; c.beginPath(); c.arc(h.x, h.y, h.r, h.gap - 0.42, h.gap + 0.42); c.stroke(); }
    else if (h.k === 'sweep') { const x1 = h.x + Math.cos(h.a) * h.len, y1 = h.y + Math.sin(h.a) * h.len; c.strokeStyle = 'rgba(127,224,255,0.85)'; c.lineWidth = 26; c.lineCap = 'round'; c.beginPath(); c.moveTo(h.x, h.y); c.lineTo(x1, y1); c.stroke(); c.strokeStyle = '#ffffff'; c.lineWidth = 6; c.stroke(); c.lineCap = 'butt'; }
    else if (h.k === 'tendril') { const k = 1 - h.t / h.dur; c.strokeStyle = `rgba(170,230,90,${k})`; c.lineWidth = 22 * k + 6; c.lineCap = 'round'; c.beginPath(); c.moveTo(h.x0, h.y0); const nx = -(h.y1 - h.y0) / 720, ny = (h.x1 - h.x0) / 720; for (let q = 1; q <= 8; q++) { const s = q / 8, w = Math.sin(s * 9 + h.ph + h.t * 20) * 26 * s; c.lineTo(lerp(h.x0, h.x1, s) + nx * w, lerp(h.y0, h.y1, s) + ny * w); } c.stroke(); c.lineCap = 'butt'; }
  }
  c.globalCompositeOperation = 'source-over';
  for (const h of L) if (h.k === 'train' && h.t >= h.warn && h.x !== undefined) drawArcTrain(c, h);
  c.restore();
}
function drawArcTrain(c, h) {
  c.save(); c.translate(h.x, h.y); c.rotate(h.a);
  for (let k = 0; k < 4; k++) {
    const x = -k * 130 - 120;
    c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(x + 6, -42, 120, 90);
    c.fillStyle = k === 0 ? '#5a4a36' : '#4a4038'; c.fillRect(x, -48, 120, 96); c.strokeStyle = '#111'; c.lineWidth = 3; c.strokeRect(x, -48, 120, 96);
    c.fillStyle = '#2a2420'; for (let q = 0; q < 3; q++) c.fillRect(x + 12 + q * 36, -30, 24, 60);
    if (k === 0) { c.fillStyle = '#ffb347'; c.beginPath(); c.moveTo(x + 120, -48); c.lineTo(x + 160, 0); c.lineTo(x + 120, 48); c.closePath(); c.fill(); c.stroke(); c.globalCompositeOperation = 'lighter'; glow(c, x + 160, 0, 70, 'rgba(255,230,150,0.7)'); c.globalCompositeOperation = 'source-over'; }
  }
  c.restore();
}

// ---------- 장 진행 지점 외형 ----------
function arcSiteArt(c, id, s, done, t) {
  const x = s.x, y = s.y, kind = ARC_SITE[id].kind, dim = done ? 1 : 0.78;
  c.save(); c.translate(x, y);
  const box = (bx, by, w, h, f, l) => { c.fillStyle = f; c.fillRect(bx, by, w, h); c.strokeStyle = l || '#111'; c.lineWidth = 3; c.strokeRect(bx, by, w, h); };
  const lamp = (lx, ly, on, col) => { c.fillStyle = on ? col : '#2a2420'; c.beginPath(); c.arc(lx, ly, 7, 0, TAU); c.fill(); if (on) { c.globalCompositeOperation = 'lighter'; glow(c, lx, ly, 26, col.replace('rgb', 'rgba').replace(')', ',0.6)')); c.globalCompositeOperation = 'source-over'; } };
  if (id.startsWith('freight')) {
    // 화물역: 승강장 · 선로 · 컨테이너 · 크레인
    c.fillStyle = '#3a3630'; c.fillRect(-260, 40, 520, 70);
    c.strokeStyle = '#6a6458'; c.lineWidth = 5; for (const ry of [60, 92]) { c.beginPath(); c.moveTo(-300, ry); c.lineTo(300, ry); c.stroke(); }
    c.strokeStyle = '#4a3a2a'; c.lineWidth = 6; for (let k = -290; k < 300; k += 26) { c.beginPath(); c.moveTo(k, 52); c.lineTo(k, 100); c.stroke(); }
    box(-220, -90, 300, 110, '#5a5448'); c.fillStyle = '#48443a'; c.fillRect(-220, -90, 300, 22);
    const cols = ['#8a4a32', '#3a6a7a', '#7a7a3a', '#5a3a6a'];
    for (let k = 0; k < 4; k++) box(110 + (k % 2) * 76, -96 + (k >> 1) * 52, 70, 44, done ? cols[k] : '#3a3028');
    c.strokeStyle = '#ffb347'; c.lineWidth = 6; c.beginPath(); c.moveTo(-250, -150); c.lineTo(-250, 30); c.moveTo(-260, -150); c.lineTo(-40, -150); c.stroke();
    c.lineWidth = 2; c.beginPath(); c.moveTo(-80, -150); c.lineTo(-80, -100); c.stroke();
    for (let k = 0; k < 3; k++) lamp(-180 + k * 110, -100, done && (t * 2 + k | 0) % 2 === 0, 'rgb(255,211,106)');
  } else if (id === 'control') {
    // 관제소: 본관 · 위성 접시 · 송신탑
    box(-180, -110, 360, 200, '#4a4e56'); c.fillStyle = '#3a3e46'; c.fillRect(-180, -110, 360, 30);
    for (let k = 0; k < 6; k++) { c.fillStyle = done ? ((t * 1.3 + k) % 3 < 2 ? '#9fe6ff' : '#4a8aa0') : '#1a1e24'; c.fillRect(-160 + k * 56, -60, 36, 26); }
    c.strokeStyle = '#8a8e96'; c.lineWidth = 5; c.beginPath(); c.moveTo(150, -110); c.lineTo(150, -260); c.stroke(); for (let k = 0; k < 5; k++) { c.beginPath(); c.moveTo(138, -130 - k * 26); c.lineTo(162, -150 - k * 26); c.stroke(); }
    lamp(150, -265, done || (t * 3 | 0) % 2, done ? 'rgb(127,255,176)' : 'rgb(255,90,58)');
    c.save(); c.translate(-120, -140); c.rotate(done ? Math.sin(t * 0.5) * 0.5 : 0.7); c.fillStyle = '#b0b4ba'; c.beginPath(); c.ellipse(0, 0, 50, 22, 0, 0, Math.PI); c.fill(); c.stroke(); c.restore();
  } else if (id === 'factory') {
    // 폐쇄 공장: 톱니 지붕 · 굴뚝 · 차폐 설비
    box(-230, -100, 460, 190, '#5a4e44');
    c.fillStyle = '#4a4038'; for (let k = 0; k < 5; k++) { c.beginPath(); c.moveTo(-230 + k * 92, -100); c.lineTo(-230 + k * 92, -150); c.lineTo(-138 + k * 92, -100); c.closePath(); c.fill(); c.stroke(); c.fillStyle = done ? '#9fe6ff' : '#2a2a2e'; c.fillRect(-226 + k * 92, -142, 6, 40); c.fillStyle = '#4a4038'; }
    for (const cx of [170, 205]) { box(cx - 12, -230, 24, 130, '#6a5a4a'); if (done && Math.random() < 0.25) addFx('smoke', x + cx, y - 235, 22, 'rgba(140,140,140,0.45)'); }
    c.strokeStyle = done ? 'rgba(194,122,255,0.8)' : 'rgba(120,90,140,0.5)'; c.lineWidth = 4; c.beginPath(); c.arc(-60, 0, 50 + (done ? Math.sin(t * 3) * 6 : 0), 0, TAU); c.stroke(); c.beginPath(); c.arc(-60, 0, 22, 0, TAU); c.stroke();
  } else if (id === 'platform0') {
    // 플랫폼 0: 지도에서 지워진 승강장 — 끊긴 선로 · 균열 · 붉은 신호
    c.fillStyle = '#2e2a26'; c.fillRect(-300, -70, 600, 140); c.strokeStyle = '#111'; c.lineWidth = 3; c.strokeRect(-300, -70, 600, 140);
    c.strokeStyle = '#5a544a'; c.lineWidth = 5; for (const ry of [-30, 30]) { c.beginPath(); c.moveTo(-420, ry); c.lineTo(160, ry); c.stroke(); }
    c.strokeStyle = '#1a1612'; c.lineWidth = 4; c.beginPath(); c.moveTo(40, -70); c.lineTo(80, -10); c.lineTo(50, 30); c.lineTo(110, 70); c.stroke();
    box(170, -60, 110, 120, '#3a3430'); c.fillStyle = '#ffb347'; c.font = 'bold 40px sans-serif'; c.textAlign = 'center'; c.fillText('0', 225, 15);
    const sig = (t * 1.5 | 0) % 2; c.globalCompositeOperation = 'lighter'; glow(c, 225, -90, 40 + sig * 20, done ? 'rgba(124,255,176,0.6)' : 'rgba(255,60,60,0.7)'); c.globalCompositeOperation = 'source-over';
    c.strokeStyle = done ? 'rgba(124,255,176,0.35)' : 'rgba(255,90,90,0.35)'; c.lineWidth = 2; for (let k = 1; k <= 3; k++) { const rr = ((t * 120 + k * 120) % 360); c.beginPath(); c.arc(225, -90, rr, 0, TAU); c.stroke(); }
  } else if (id.startsWith('pump')) {
    // 배수 펌프장: 펌프 하우스 · 배관 · 물
    c.fillStyle = 'rgba(40,80,110,0.65)'; c.beginPath(); c.ellipse(-140, 60, 170, 70, 0, 0, TAU); c.fill();
    if (done) { c.strokeStyle = 'rgba(160,220,255,0.5)'; c.lineWidth = 2; for (let k = 0; k < 3; k++) { c.beginPath(); c.ellipse(-140, 60, 40 + ((t * 40 + k * 40) % 130), 16 + ((t * 16 + k * 16) % 52), 0, 0, TAU); c.stroke(); } }
    box(-40, -120, 220, 170, '#4e5a5e'); c.fillStyle = '#3a4448'; c.fillRect(-40, -120, 220, 26);
    c.strokeStyle = '#7a8a8e'; c.lineWidth = 16; c.beginPath(); c.moveTo(-40, 0); c.lineTo(-120, 0); c.lineTo(-120, 40); c.stroke(); c.strokeStyle = '#111'; c.lineWidth = 2; c.stroke();
    c.save(); c.translate(70, -35); c.rotate(done ? t * 4 : 0); c.strokeStyle = '#c8d0d4'; c.lineWidth = 6; for (let k = 0; k < 4; k++) { c.rotate(Math.PI / 2); c.beginPath(); c.moveTo(0, 0); c.lineTo(36, 0); c.stroke(); } c.restore();
    lamp(160, -100, true, done ? 'rgb(127,255,176)' : 'rgb(255,90,58)');
  } else if (kind === 'heart') {
    // 군락의 심장: 생체 분화구 · 맥동
    const pul = 1 + Math.sin(t * 2.2) * 0.05;
    c.fillStyle = 'rgba(30,40,20,0.9)'; c.beginPath(); c.ellipse(0, 0, 320, 220, 0, 0, TAU); c.fill();
    c.strokeStyle = '#4a6a2a'; c.lineWidth = 8; for (let k = 0; k < 10; k++) { const a = k / 10 * TAU; c.beginPath(); c.moveTo(Math.cos(a) * 90, Math.sin(a) * 60); c.quadraticCurveTo(Math.cos(a + 0.3) * 200, Math.sin(a + 0.3) * 140, Math.cos(a) * 310, Math.sin(a) * 210); c.stroke(); }
    const g = c.createRadialGradient(0, 0, 10, 0, 0, 110 * pul); g.addColorStop(0, done ? '#9fe6ff' : '#e0ff9a'); g.addColorStop(1, done ? 'rgba(40,90,110,0.2)' : 'rgba(80,120,30,0.2)');
    c.fillStyle = g; c.beginPath(); c.arc(0, 0, 110 * pul, 0, TAU); c.fill();
  } else if (kind === 'final') {
    // 최종 연구소: 돔 3개 · 중앙 탑 · 연결 통로
    c.fillStyle = '#2a2c34'; c.fillRect(-300, -40, 600, 80); c.strokeStyle = '#111'; c.lineWidth = 3; c.strokeRect(-300, -40, 600, 80);
    for (const dx of [-220, 220]) { c.fillStyle = '#3a3e4a'; c.beginPath(); c.arc(dx, 0, 90, 0, TAU); c.fill(); c.stroke(); c.strokeStyle = 'rgba(194,122,255,0.5)'; c.lineWidth = 2; for (let k = 1; k < 4; k++) { c.beginPath(); c.arc(dx, 0, k * 22, 0, TAU); c.stroke(); } c.strokeStyle = '#111'; c.lineWidth = 3; }
    box(-70, -170, 140, 220, '#30323c'); for (let k = 0; k < 5; k++) { c.fillStyle = (t * 2 + k | 0) % 4 ? 'rgba(255,90,122,0.8)' : '#2a1018'; c.fillRect(-50, -150 + k * 36, 100, 14); }
    c.globalCompositeOperation = 'lighter'; glow(c, 0, -190, 60 + Math.sin(t * 3) * 10, done ? 'rgba(124,255,176,0.5)' : 'rgba(255,90,122,0.6)'); c.globalCompositeOperation = 'source-over';
  } else box(-90, -60, 180, 120, done ? '#3a4a3a' : '#3a2e28');
  c.restore();
  c.globalCompositeOperation = 'lighter'; glow(c, x, y, 80 + Math.sin(t * 3) * 8, done ? 'rgba(124,255,176,0.22)' : 'rgba(255,179,71,0.28)'); c.globalCompositeOperation = 'source-over';
}
