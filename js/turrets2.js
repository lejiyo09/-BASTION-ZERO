'use strict';
// ============================================================
// 신규 방어 시설 10종 — 설계도로만 해금 (adv: 강화에 결정·생체 재료 필요, 설치에 재료 필요)
// 유도 로켓 포대 · 프리즘 광선탑 · 전투 드론 격납탑 · 작살 구속탑 · 부식성 박격포
// 지진 충격탑 · 자동 지뢰 살포기 · 음파 교란탑 · 자동 정비탑 · 표적 지휘탑
// ============================================================
Object.assign(STRUCTS, {
  rocket: { name: '유도 로켓 포대', cat: 'atk', adv: true, cost: 120, mat: { alloy: 3 }, hp: 280, r: 22, range: 520, rate: 2.6, dmg: 44, elem: 'phys', air: true, slot: true, energy: 2,
    role: '다중 유도 · 대형 집중', desc: '체력이 큰 적을 우선 노려 유도 로켓 4발을 쏜다. 공중 공격 가능.',
    mods: [{ id: 'multi', name: '다중 표적 전문화', desc: '소형 로켓 8발이 서로 다른 적을 각각 추적' }, { id: 'warhead', name: '대형 탄두 전문화', desc: '거대 로켓 1발: 피해 4.5배, 폭발 110, 보스·수호자 최우선' }] },
  prism: { name: '프리즘 광선탑', cat: 'atk', adv: true, cost: 110, mat: { crystal: 3 }, hp: 240, r: 20, range: 330, rate: 1, dmg: 16, elem: 'abyss', air: true, slot: true, energy: 2,
    role: '지속 광선 · 누적 피해', desc: '한 대상에게 광선을 계속 쏘며, 같은 대상을 오래 비출수록 피해가 최대 5배까지 오른다.',
    mods: [{ id: 'focus', name: '집중 광선', desc: '누적 속도 2배, 최대 7배' }, { id: 'split', name: '분할 광선', desc: '광선 3줄로 3명 동시 공격 (누적 최대 2배)' }] },
  dronebay: { name: '전투 드론 격납탑', cat: 'atk', adv: true, cost: 130, mat: { alloy: 3, crystal: 1 }, hp: 260, r: 22, range: 460, rate: 1, dmg: 9, elem: 'phys', air: true, slot: false, energy: 2,
    role: '기동형 드론 공격', desc: '전투 드론 3기가 출격해 범위 안 적을 쫓아가며 사격한다. 방벽 너머도 공격한다.',
    mods: [{ id: 'swarm', name: '다수 경량 드론', desc: '경량 드론 6기 (빠르고 약함)' }, { id: 'gunship', name: '소수 중화기 드론', desc: '중화기 드론 2기: 로켓으로 광역 피해' }] },
  harpoon: { name: '작살 구속탑', cat: 'def', adv: true, cost: 90, mat: { alloy: 2 }, hp: 300, r: 21, range: 400, rate: 3.0, dmg: 40, elem: 'phys', air: false, slot: true, energy: 1,
    role: '대형 적 제어', desc: '작살로 대형 적을 우선 붙잡는다. 일반 적은 고정, 대형 적은 70% 둔화.',
    mods: [{ id: 'heavy', name: '중량 구속', desc: '대형 적·수호자도 1.5초 완전 고정, 피해 2배' }, { id: 'conduct', name: '전도 케이블', desc: '케이블로 붙잡힌 적에게 0.5초마다 번개(연쇄 2)' }] },
  acid: { name: '부식성 박격포', cat: 'atk', adv: true, cost: 100, mat: { bio: 3 }, hp: 280, r: 22, range: 480, minRange: 110, rate: 3.4, dmg: 34, elem: 'poison', air: false, slot: true, energy: 1,
    role: '장갑 약화 · 산성 지대', desc: '산성 포탄이 떨어진 자리에 웅덩이가 생긴다. 웅덩이 안 적은 모든 피해를 35% 더 받는다.',
    mods: [{ id: 'armor', name: '장갑 부식', desc: '부식 피해 증가 +60%, 웅덩이를 나와도 4초 유지' }, { id: 'pool', name: '지속 산성 지대', desc: '웅덩이 범위 +60%, 지속 2배' }] },
  quake: { name: '지진 충격탑', cat: 'def', adv: true, cost: 110, mat: { alloy: 3 }, hp: 340, r: 22, range: 200, rate: 3.0, dmg: 38, elem: 'phys', air: false, slot: false, energy: 2,
    role: '광역 지면 충격 · 군집 제어', desc: '주기적으로 땅을 내려쳐 주변 지상 적에게 피해, 기절 0.4초, 넉백.',
    mods: [{ id: 'wide', name: '광역 충격파', desc: '충격 범위 300' }, { id: 'fissure', name: '지면 균열', desc: '가장 밀집한 방향으로 길이 420 균열: 추가 피해 + 2초 둔화' }] },
  minelayer: { name: '자동 지뢰 살포기', cat: 'def', adv: true, cost: 90, mat: { alloy: 2 }, hp: 240, r: 21, range: 430, rate: 2.2, dmg: 70, elem: 'phys', air: false, slot: false, energy: 1,
    role: '진입로 예측 지뢰', desc: '다가오는 지상 적의 이동 경로를 예측해 앞에 지뢰를 쏘아 깐다 (최대 10개).',
    mods: [{ id: 'cluster', name: '분열 지뢰', desc: '폭발 후 자탄 3발' }, { id: 'shock', name: '감전 지뢰', desc: '폭발이 번개 연쇄 3 + 기절 1초' }] },
  sonic: { name: '음파 교란탑', cat: 'def', adv: true, cost: 80, mat: { crystal: 2 }, hp: 240, r: 20, range: 260, rate: 1.2, elem: 'phys', air: true, slot: true, energy: 1,
    role: '감속 · 공격 방해', desc: '음파로 범위 안 적을 35% 느리게 하고 공격 피해를 30% 낮춘다.',
    mods: [{ id: 'slow', name: '감속 파동', desc: '둔화 60%' }, { id: 'disrupt', name: '공격 방해', desc: '세 번째 파동마다 1.2초간 공격 불가, 원거리 적 사격 지연' }] },
  mender: { name: '자동 정비탑', cat: 'sup', adv: true, cost: 90, mat: { alloy: 2, bio: 1 }, hp: 260, r: 20, range: 260, slot: true, energy: 1,
    role: '광역 동시 수리', desc: '1초마다 범위 안 모든 손상된 시설·방벽을 최대 체력의 2%씩 동시에 수리한다 (정비소 드론은 하나씩).',
    mods: [{ id: 'multi', name: '다중 수리', desc: '범위 +50%, 요새·거점도 수리' }, { id: 'emergency', name: '긴급 복구', desc: '체력 30% 이하 시설을 즉시 40% 회복 (시설마다 12초)' }] },
  command: { name: '표적 지휘탑', cat: 'sup', adv: true, cost: 110, mat: { crystal: 3 }, hp: 260, r: 21, range: 600, slot: false, energy: 2,
    role: '표식 · 포탑 연계', desc: '위협적인 적 2명에게 표식: 시설이 주는 피해 +25%, 모든 포탑이 표식 대상을 우선 공격.',
    mods: [{ id: 'elite', name: '엘리트 집중 표식', desc: '가장 강한 적 1명, 시설 피해 +50%' }, { id: 'share', name: '다중 표적 공유', desc: '표식 4명(+20%), 반경 400 안 포탑 공격 속도 +15%' }] },
});
const ADV_ORDER = ['rocket', 'prism', 'dronebay', 'harpoon', 'acid', 'quake', 'minelayer', 'sonic', 'mender', 'command'];
for (const k of ADV_ORDER) KEY_LABEL[k] = 'O';

// ---------- 동작 ----------
const ang = (s, t) => Math.atan2(t.y - s.y, t.x - s.x);
Object.assign(STRUCT_FN, {
  rocket(s, dt, d, rate, dm) {
    if (s._cd > 0) return;
    const R = d.range + (s.lv - 1) * 25, t = turretTarget(s, R, true, 'heavy'); if (!t) return;
    s._aim = ang(s, t); s._cd = d.rate / rate * (s.mod === 'warhead' ? 1.3 : 1);
    const fire = (tg, o) => { const a = ang(s, tg) + rand(-0.5, 0.5); proj(Object.assign({ kind: 'rocket', x: s.x, y: s.y, vx: Math.cos(a) * 360, vy: Math.sin(a) * 360, r: 6, dmg: d.dmg * dm, elem: 'phys', src: 's', life: 2.6, homing: tg, splash: 50, st: s }, o)); };
    if (s.mod === 'warhead') { let tg = t; for (const e of G.enemies) if (!e.dead && (e.type === 'boss' || e.type === 'guardian') && d2(e.x, e.y, s.x, s.y) < R * R) tg = e; fire(tg, { big: true, dmg: d.dmg * dm * 4.5, splash: 110, r: 9 }); }
    else if (s.mod === 'multi') { const ts = nearestN(s.x, s.y, R, 8); for (let k = 0; k < 8; k++) setTimeoutGame(k * 0.06, () => fire(ts.length ? ts[k % ts.length] : t, { dmg: d.dmg * dm * 0.6, splash: 40, r: 4 })); }
    else for (let k = 0; k < 4; k++) setTimeoutGame(k * 0.1, () => fire(t, {}));
    SFX.play('shot');
  },
  prism(s, dt, d, rate, dm) {
    const R = d.range + (s.lv - 1) * 20, split = s.mod === 'split';
    let ts = [];
    if (split) ts = nearestN(s.x, s.y, R, 3);
    else { if (!s._tg || s._tg.dead || s._tg.under || d2(s._tg.x, s._tg.y, s.x, s.y) > (R + 20) ** 2) { s._tg = turretTarget(s, R, true); s._ramp = 0; } if (s._tg) ts = [s._tg]; }
    s._beams = ts; if (!ts.length) { s._ramp = Math.max(0, (s._ramp || 0) - dt * 2); return; }
    s._aim = ang(s, ts[0]);
    const maxR = split ? 1 : s.mod === 'focus' ? 6 : 4;
    s._ramp = Math.min(maxR, (s._ramp || 0) + dt * (s.mod === 'focus' ? 1.2 : 0.6));
    s._tick = (s._tick || 0) - dt; if (s._tick > 0) return; s._tick = 0.12;
    for (const t of ts) hurtEnemy(t, d.dmg * dm * rate * (1 + s._ramp) * 0.12, 'abyss', 's', { sx: s.x, sy: s.y });
  },
  dronebay(s, dt, d, rate, dm) {
    const n = s.mod === 'swarm' ? 6 : s.mod === 'gunship' ? 2 : 3, R = d.range + (s.lv - 1) * 25;
    s._dr = s._dr || []; while (s._dr.length < n) s._dr.push({ x: s.x, y: s.y, cd: rand(0, 1), ph: rand(0, TAU), a: 0 }); s._dr.length = n;
    const heavy = s.mod === 'gunship', sp = s.mod === 'swarm' ? 320 : heavy ? 170 : 240;
    s._sc = (s._sc || 0) - dt; if (s._sc <= 0) { s._sc = 0.5; s._tgs = nearestN(s.x, s.y, R, n); }
    s._dr.forEach((dr, i) => {
      const t = s._tgs && s._tgs.length ? s._tgs[i % s._tgs.length] : null; dr.ph += dt * 2.5; dr.cd -= dt * rate;
      let gx, gy; if (t && !t.dead) { gx = t.x + Math.cos(dr.ph + i) * (heavy ? 140 : 90); gy = t.y + Math.sin(dr.ph + i) * (heavy ? 140 : 90); } else { gx = s.x + Math.cos(dr.ph + i * 2) * 40; gy = s.y + Math.sin(dr.ph + i * 2) * 40 - 10; }
      const a = Math.atan2(gy - dr.y, gx - dr.x), dd = Math.hypot(gx - dr.x, gy - dr.y); const m = Math.min(dd, sp * dt); dr.x += Math.cos(a) * m; dr.y += Math.sin(a) * m;
      if (t && !t.dead) { dr.a = Math.atan2(t.y - dr.y, t.x - dr.x);
        if (dr.cd <= 0 && d2(dr.x, dr.y, t.x, t.y) < 260 * 260) {
          if (heavy) { dr.cd = 1.4; proj({ kind: 'rocket', x: dr.x, y: dr.y, vx: Math.cos(dr.a) * 380, vy: Math.sin(dr.a) * 380, r: 5, dmg: d.dmg * dm * 3.5, elem: 'phys', src: 's', life: 1.4, homing: t, splash: 45, st: s }); }
          else { dr.cd = s.mod === 'swarm' ? 0.55 : 0.4; proj({ kind: 'bullet', x: dr.x, y: dr.y, vx: Math.cos(dr.a) * 1000, vy: Math.sin(dr.a) * 1000, r: 3, dmg: d.dmg * dm * (s.mod === 'swarm' ? 0.6 : 1), elem: 'phys', src: 's', life: 0.3, st: s }); }
        } } else dr.a += dt * 3;
    });
  },
  harpoon(s, dt, d, rate, dm) {
    if (s._cd > 0) return;
    const t = turretTarget(s, d.range + (s.lv - 1) * 20, false, 'heavy'); if (!t) return;
    s._aim = ang(s, t); s._cd = d.rate / rate;
    const hv = s.mod === 'heavy';
    proj({ kind: 'harpoon', x: s.x, y: s.y, vx: Math.cos(s._aim) * 1100, vy: Math.sin(s._aim) * 1100, r: 7, dmg: d.dmg * dm * (hv && (ENEMIES[t.type].heavy || t.type === 'guardian') ? 2 : 1), elem: 'phys', src: 's', life: 0.5, st: s,
      onHit: (b, e) => { if (hv && (ENEMIES[e.type].heavy || e.type === 'guardian') && e.type !== 'boss') e.pinT = Math.max(e.pinT || 0, 1.5); else pinE(e, 2); if (s.mod === 'conduct') e.condT = 3; G.tethers.push({ e, t: hv ? 2 : 2, s }); } });
    SFX.play('shot');
  },
  acid(s, dt, d, rate, dm) {
    if (s._cd > 0) return;
    const R = d.range + (s.lv - 1) * 25, list = enemiesIn(s.x, s.y, R, e => !e.air && d2(e.x, e.y, s.x, s.y) > d.minRange ** 2); if (!list.length) return;
    const t = densest(list, 100); s._aim = ang(s, t); s._cd = d.rate / rate;
    const pool = s.mod === 'pool', ar = s.mod === 'armor', tx = t.x + (t.vx || 0) * 0.6, ty = t.y + (t.vy || 0) * 0.6;
    proj({ kind: 'shell', src: 's', st: s, acid: true, x: s.x, y: s.y, tx, ty, t: 0, dur: 0.9, splash: 60, dmg: d.dmg * dm, elem: 'poison', life: 9,
      onLand: b => G.zones.push({ k: 'acid', x: b.tx, y: b.ty, r: 80 * (pool ? 1.6 : 1), t: 4 * (pool ? 2 : 1), t0: 4 * (pool ? 2 : 1), dps: d.dmg * dm * 0.3, src: 's', corrM: ar ? 1.6 : 1.35, linger: ar ? 4 : 0.5 }) });
    SFX.play('shot');
  },
  quake(s, dt, d, rate, dm) {
    if (s._cd > 0) return;
    const R = (s.mod === 'wide' ? 300 : d.range) + (s.lv - 1) * 15, list = enemiesIn(s.x, s.y, R, e => !e.air); if (!list.length) return;
    s._cd = d.rate / rate;
    for (const e of list) { hurtEnemy(e, d.dmg * dm, 'phys', 's', { kb: 70, sx: s.x, sy: s.y }); stunE(e, 0.4); }
    G.zones.push({ k: 'quake', x: s.x, y: s.y, r: R, t: 0.5, t0: 0.5 }); G.shake = Math.max(G.shake, 3);
    if (s.mod === 'fissure') {
      const far = enemiesIn(s.x, s.y, 420, e => !e.air); const c = densest(far.length ? far : list, 140), a = ang(s, c), L = 420;
      for (const e of enemiesIn(s.x, s.y, L, e => !e.air)) { const px = e.x - s.x, py = e.y - s.y, al = px * Math.cos(a) + py * Math.sin(a); if (al < 0 || al > L || Math.abs(-px * Math.sin(a) + py * Math.cos(a)) > e.r + 26) continue; hurtEnemy(e, d.dmg * dm * 1.2, 'phys', 's'); e.slowT = 2; e.slowF = Math.min(e.slowF || 1, 0.5); }
      G.zones.push({ k: 'crack', x: s.x, y: s.y, a, len: L, t: 1.4, t0: 1.4 });
    }
    SFX.play('boom');
  },
  minelayer(s, dt, d, rate, dm) {
    if (s._cd > 0) return;
    const own = G.mines.filter(m => m.owner === s).length; if (own >= 10) return;
    const R = d.range + (s.lv - 1) * 20, list = enemiesIn(s.x, s.y, R + 200, e => !e.air && !e.still); if (!list.length) return;
    let t = list[0]; for (const e of list) if (d2(e.x, e.y, s.x, s.y) < d2(t.x, t.y, s.x, s.y)) t = e;
    s._cd = d.rate / rate;
    let px = t.x + (t.vx || 0) * 1.3, py = t.y + (t.vy || 0) * 1.3; const dd = Math.hypot(px - s.x, py - s.y); if (dd > R) { px = s.x + (px - s.x) / dd * R; py = s.y + (py - s.y) / dd * R; }
    if (navAt(px, py) === 1) return;
    G.mines.push({ x: px, y: py, arm: 0.6, dmg: d.dmg * dm, cluster: s.mod === 'cluster', shock: s.mod === 'shock', owner: s, fly: { sx: s.x, sy: s.y, t: 0 } });
    SFX.play('dash');
  },
  sonic(s, dt, d, rate, dm) {
    if (s._cd > 0) return;
    const R = d.range + (s.lv - 1) * 20, list = enemiesIn(s.x, s.y, R); s._cd = d.rate / rate; if (!list.length) return;
    s._pn = (s._pn || 0) + 1; const dis = s.mod === 'disrupt' && s._pn % 3 === 0;
    for (const e of list) { e.slowT = Math.max(e.slowT || 0, 1.5); e.slowF = Math.min(e.slowF || 1, s.mod === 'slow' ? 0.4 : 0.65); e.jamT = 1.5; if (dis && e.type !== 'boss') { e.noAtkT = 1.2; e.shootCd = Math.max(e.shootCd || 0, 1.5); } }
    G.zones.push({ k: 'sonic', x: s.x, y: s.y, r: R, t: 0.6, t0: 0.6, dis });
  },
  mender(s, dt, d, rate, dm) {
    s._cd2 = (s._cd2 || 0) - dt; if (s._cd2 > 0) return; s._cd2 = 1;
    const R = d.range * (s.mod === 'multi' ? 1.5 : 1) + (s.lv - 1) * 20, k = 0.02 * (1 + 0.25 * (s.lv - 1)) * (s._pw ? 1.25 : 1);
    let n = 0;
    for (const o of G.sGrid.query(s.x, s.y, R, G.tmp2)) {
      if (o.wreck || d2(o.x, o.y, s.x, s.y) > R * R) continue; const m = structMaxHp(o); if (o.hp >= m) continue;
      if (s.mod === 'emergency' && o.hp < m * 0.3 && (o._emT || 0) < G.t) { o._emT = G.t + 12; o.hp = Math.min(m, o.hp + m * 0.4); addFx('ring', o.x, o.y, 40, '#7cd67c'); addText(o.x, o.y - 30, '긴급 복구', '#7cd67c', 0.9); }
      o.hp = Math.min(m, o.hp + m * k); n++;
    }
    if (s.mod === 'multi') { const f = S.fortress; if (d2(f.x, f.y, s.x, s.y) < (R + 120) ** 2) f.hp = Math.min(fortMaxHp(), f.hp + fortMaxHp() * 0.005); for (const sec of S.sectors) { const o = sec.outpost; if (o && o.state === 'active' && d2(o.x, o.y, s.x, s.y) < R * R) o.hp = Math.min(OUTPOST_HP, o.hp + OUTPOST_HP * 0.01); } }
    if (n) G.zones.push({ k: 'mend', x: s.x, y: s.y, r: R, t: 0.6, t0: 0.6 });
  },
  command(s, dt, d, rate, dm) {
    s._cd2 = (s._cd2 || 0) - dt; if (s._cd2 > 0) return; s._cd2 = 0.5;
    const R = d.range + (s.lv - 1) * 40, n = s.mod === 'elite' ? 1 : s.mod === 'share' ? 4 : 2, M = s.mod === 'elite' ? 1.5 : s.mod === 'share' ? 1.2 : 1.25;
    const list = enemiesIn(s.x, s.y, R).sort((a, b) => threatScore(b) - threatScore(a)).slice(0, n);
    for (const e of list) { e.tmark = 1.1; e.tmarkM = Math.max(e.tmarkM && e.tmark > 0 ? e.tmarkM : 1, M); }
    s._marks = list;
    if (s.mod === 'share') for (const o of G.sGrid.query(s.x, s.y, 400, G.tmp2)) if (STRUCTS[o.type].cat === 'atk' && d2(o.x, o.y, s.x, s.y) < 400 * 400) o._cmdB = G.t + 0.8;
  },
});
function threatScore(e) { return (e.type === 'boss' || e.type === 'guardian' ? 1e6 : 0) + (e.elite ? 1e5 : 0) + (ENEMIES[e.type].heavy ? 5e4 : 0) + e.maxhp; }

// ---------- 그림 ----------
function buildTurretArt() {
  const metal = (g, x0, y0, x1, y1) => lg(g, x0, y0, x1, y1, [[0, '#9aa4ac'], [0.5, '#5a646c'], [1, '#2a3036']]);
  // 회전 포탑 머리 (오른쪽이 정면)
  SPR.h_rocket = mk(56, 50, (g) => { g.translate(22, 25);
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.roundRect(-14, -16, 36, 36, 6); g.fill();
    g.fillStyle = metal(g, -16, -18, 18, 18); g.beginPath(); g.roundRect(-16, -18, 34, 36, 6); g.fill(); g.strokeStyle = '#141a20'; g.lineWidth = 2; g.stroke();
    for (const [x, y] of [[-6, -9], [8, -9], [-6, 9], [8, 9]]) { g.fillStyle = '#1a1e22'; g.beginPath(); g.arc(x, y, 6, 0, TAU); g.fill(); g.fillStyle = rg(g, x + 1, y, 0, 5, [[0, '#ffe2a0'], [0.4, '#e0602a'], [1, '#3a1a0a']]); g.beginPath(); g.arc(x + 1, y, 4, 0, TAU); g.fill(); g.fillStyle = '#c8c8c8'; poly(g, [[x + 2, y - 2], [x + 6, y], [x + 2, y + 2]]); g.fill(); }
    g.fillStyle = '#c8913a'; g.fillRect(-16, -2, 34, 4); rivet(g, -12, 0, 1.6); });
  SPR.h_prism = mk(50, 50, (g) => { g.translate(22, 25);
    g.fillStyle = metal(g, -14, -14, 14, 14); g.beginPath(); g.arc(0, 0, 14, 0, TAU); g.fill(); g.strokeStyle = '#141a20'; g.lineWidth = 2; g.stroke();
    g.strokeStyle = '#4a3a6a'; g.lineWidth = 6; g.beginPath(); g.moveTo(4, 0); g.lineTo(18, 0); g.stroke();
    g.fillStyle = lg(g, 10, -10, 24, 10, [[0, '#f0d8ff'], [0.5, '#c27aff'], [1, '#5a2a9a']]); poly(g, [[12, 0], [20, -9], [26, 0], [20, 9]]); g.fill(); g.strokeStyle = '#2a1a4a'; g.lineWidth = 1.2; g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.8)'; g.lineWidth = 1; g.beginPath(); g.moveTo(15, -1); g.lineTo(20, -6); g.stroke();
    g.fillStyle = '#c27aff'; g.beginPath(); g.arc(-4, 0, 4, 0, TAU); g.fill(); });
  SPR.h_harpoon = mk(62, 44, (g) => { g.translate(22, 22);
    g.fillStyle = metal(g, -14, -12, 14, 12); g.beginPath(); g.roundRect(-14, -12, 26, 24, 5); g.fill(); g.strokeStyle = '#141a20'; g.lineWidth = 2; g.stroke();
    g.fillStyle = '#3a3e42'; g.fillRect(6, -4, 22, 8); g.strokeStyle = '#111'; g.lineWidth = 1.2; g.strokeRect(6, -4, 22, 8);
    g.fillStyle = '#d8dce0'; poly(g, [[28, -7], [38, 0], [28, 7], [31, 0]]); g.fill(); g.strokeStyle = '#333'; g.stroke();
    g.strokeStyle = '#c8913a'; g.lineWidth = 2; g.beginPath(); g.arc(-4, 0, 7, 0, TAU); g.stroke(); g.strokeStyle = '#6a5030'; g.lineWidth = 1; for (let k = 0; k < 3; k++) { g.beginPath(); g.arc(-4, 0, 3 + k * 1.5, 0, TAU); g.stroke(); } });
  SPR.h_acid = mk(54, 50, (g) => { g.translate(22, 25);
    g.fillStyle = metal(g, -15, -15, 15, 15); g.beginPath(); g.arc(0, 0, 15, 0, TAU); g.fill(); g.strokeStyle = '#141a20'; g.lineWidth = 2; g.stroke();
    g.fillStyle = '#3a4a2a'; g.beginPath(); g.roundRect(2, -8, 22, 16, 4); g.fill(); g.strokeStyle = '#111'; g.lineWidth = 1.5; g.stroke();
    g.fillStyle = '#0a1006'; g.beginPath(); g.ellipse(24, 0, 3, 7, 0, 0, TAU); g.fill();
    g.fillStyle = rg(g, -4, -4, 0, 9, [[0, '#e8ffa0'], [0.6, '#7ac830'], [1, '#2a4a10']]); g.beginPath(); g.arc(-4, 0, 8, 0, TAU); g.fill(); g.strokeStyle = '#1a2a08'; g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.6)'; g.beginPath(); g.arc(-6, -3, 2, 0, TAU); g.fill(); });
  // 고정형 (회전 없음)
  const pad = (g, r, c0, c1) => { g.fillStyle = 'rgba(0,0,0,0.4)'; g.beginPath(); g.arc(2, 4, r, 0, TAU); g.fill(); g.fillStyle = lg(g, -r, -r, r, r, [[0, c0], [1, c1]]); g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill(); g.strokeStyle = '#121010'; g.lineWidth = 2; g.stroke(); };
  SPR.dronebay = mk(64, 70, (g) => { g.translate(32, 38); pad(g, 24, '#5a6068', '#22262a');
    g.fillStyle = '#1a1e22'; g.beginPath(); g.arc(0, 0, 15, 0, TAU); g.fill(); g.strokeStyle = '#ffd36a'; g.lineWidth = 2; g.setLineDash([4, 4]); g.beginPath(); g.arc(0, 0, 15, 0, TAU); g.stroke(); g.setLineDash([]);
    g.fillStyle = '#ffd36a'; g.font = 'bold 12px sans-serif'; g.textAlign = 'center'; g.fillText('H', 0, 4);
    for (let k = 0; k < 4; k++) { const a = k / 4 * TAU + 0.785; g.fillStyle = '#7fe0ff'; g.beginPath(); g.arc(Math.cos(a) * 20, Math.sin(a) * 20, 2.5, 0, TAU); g.fill(); }
    g.fillStyle = metal(g, -6, -30, 6, -14); g.fillRect(-4, -32, 8, 16); g.strokeStyle = '#111'; g.lineWidth = 1; g.strokeRect(-4, -32, 8, 16); g.fillStyle = '#ff6a50'; g.beginPath(); g.arc(0, -33, 2.5, 0, TAU); g.fill(); });
  SPR.cdrone = mk(30, 30, (g) => { g.translate(15, 15);
    g.strokeStyle = '#2a3036'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(-9, -9); g.lineTo(9, 9); g.moveTo(9, -9); g.lineTo(-9, 9); g.stroke();
    for (const [x, y] of [[-9, -9], [9, -9], [-9, 9], [9, 9]]) { g.fillStyle = 'rgba(200,210,220,0.35)'; g.beginPath(); g.arc(x, y, 5, 0, TAU); g.fill(); }
    g.fillStyle = metal(g, -6, -5, 6, 5); g.beginPath(); g.roundRect(-6, -5, 12, 10, 3); g.fill(); g.strokeStyle = '#111'; g.lineWidth = 1; g.stroke();
    g.fillStyle = '#ff6a50'; g.fillRect(4, -1.5, 5, 3); });
  SPR.quake = mk(64, 70, (g) => { g.translate(32, 38); pad(g, 25, '#6a5a48', '#2a2018');
    for (let k = 0; k < 6; k++) { const a = k / 6 * TAU; g.strokeStyle = 'rgba(20,12,6,0.7)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(Math.cos(a) * 14, Math.sin(a) * 14); g.lineTo(Math.cos(a + 0.2) * 24, Math.sin(a + 0.2) * 24); g.stroke(); }
    g.fillStyle = metal(g, -12, -34, 12, 0); g.beginPath(); g.roundRect(-11, -30, 22, 30, 4); g.fill(); g.strokeStyle = '#141a20'; g.lineWidth = 2; g.stroke();
    g.fillStyle = lg(g, -15, -8, 15, 8, [[0, '#8a7a5a'], [1, '#3a3020']]); g.beginPath(); g.roundRect(-15, -6, 30, 14, 3); g.fill(); g.stroke();
    g.fillStyle = '#ffb347'; g.fillRect(-11, -22, 22, 3); g.fillRect(-11, -14, 22, 3); g.fillStyle = '#1a1410'; for (let k = 0; k < 4; k++) { g.fillRect(-9 + k * 6, -22, 3, 3); g.fillRect(-6 + k * 6, -14, 3, 3); } });
  SPR.minelayer2 = mk(64, 64, (g) => { g.translate(32, 34); pad(g, 22, '#5a5a48', '#22221a');
    g.fillStyle = '#2a2a22'; g.beginPath(); g.arc(0, 0, 13, 0, TAU); g.fill();
    for (let k = 0; k < 6; k++) { const a = k / 6 * TAU; g.fillStyle = '#4a4a3a'; g.beginPath(); g.arc(Math.cos(a) * 9, Math.sin(a) * 9, 4, 0, TAU); g.fill(); g.fillStyle = '#ff6a50'; g.beginPath(); g.arc(Math.cos(a) * 9, Math.sin(a) * 9, 1.5, 0, TAU); g.fill(); }
    g.strokeStyle = '#3a3e42'; g.lineWidth = 6; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -24); g.stroke(); g.strokeStyle = '#7a7e82'; g.lineWidth = 2; g.stroke();
    g.fillStyle = '#c8913a'; g.beginPath(); g.arc(0, 0, 4, 0, TAU); g.fill(); });
  SPR.sonic = mk(60, 76, (g) => { g.translate(30, 46); pad(g, 20, '#4a5060', '#1a1e28');
    g.fillStyle = metal(g, -4, -40, 4, 0); g.fillRect(-3, -36, 6, 36);
    for (let k = 0; k < 3; k++) { g.strokeStyle = `rgba(127,224,255,${0.9 - k * 0.25})`; g.lineWidth = 2.5; g.beginPath(); g.arc(0, -36, 7 + k * 5, Math.PI * 1.15, Math.PI * 1.85); g.stroke(); g.beginPath(); g.arc(0, -36, 7 + k * 5, Math.PI * 0.15, Math.PI * 0.85); g.stroke(); }
    g.fillStyle = lg(g, -9, -44, 9, -28, [[0, '#d8e0e8'], [1, '#4a5260']]); g.beginPath(); g.ellipse(0, -36, 7, 9, 0, 0, TAU); g.fill(); g.strokeStyle = '#141a20'; g.lineWidth = 1.5; g.stroke(); });
  SPR.mender = mk(60, 66, (g) => { g.translate(30, 36); pad(g, 21, '#4a6050', '#1a2a20');
    g.fillStyle = metal(g, -8, -28, 8, 0); g.beginPath(); g.roundRect(-7, -26, 14, 26, 3); g.fill(); g.strokeStyle = '#111'; g.lineWidth = 1.5; g.stroke();
    g.fillStyle = '#7cd67c'; g.fillRect(-2, -22, 4, 12); g.fillRect(-6, -18, 12, 4);
    g.strokeStyle = '#c8913a'; g.lineWidth = 3; g.beginPath(); g.moveTo(-14, -4); g.lineTo(-20, -14); g.moveTo(14, -4); g.lineTo(20, -14); g.stroke();
    g.fillStyle = '#ffd36a'; g.beginPath(); g.arc(-20, -14, 2.5, 0, TAU); g.arc(20, -14, 2.5, 0, TAU); g.fill(); });
  SPR.command = mk(60, 84, (g) => { g.translate(30, 54); pad(g, 21, '#5a4a40', '#221a14');
    g.strokeStyle = '#3a3e42'; g.lineWidth = 4; g.beginPath(); g.moveTo(-10, 8); g.lineTo(0, -44); g.lineTo(10, 8); g.stroke(); g.strokeStyle = '#7a7e82'; g.lineWidth = 1.5; g.stroke();
    g.fillStyle = '#ff5a5a'; g.beginPath(); g.arc(0, -46, 4, 0, TAU); g.fill();
    g.strokeStyle = '#ff5a5a'; g.lineWidth = 1.5; g.beginPath(); g.arc(0, -10, 9, 0, TAU); g.moveTo(-13, -10); g.lineTo(-5, -10); g.moveTo(5, -10); g.lineTo(13, -10); g.moveTo(0, -23); g.lineTo(0, -15); g.moveTo(0, -5); g.lineTo(0, 3); g.stroke(); });
  // 작업 시설 4종
  const plate = (g, r) => { g.fillStyle = 'rgba(0,0,0,0.4)'; g.beginPath(); g.roundRect(-r + 2, -r + 4, r * 2, r * 2, 6); g.fill(); g.fillStyle = lg(g, -r, -r, r, r, [[0, '#5a5048'], [1, '#2a2420']]); g.beginPath(); g.roundRect(-r, -r, r * 2, r * 2, 6); g.fill(); g.strokeStyle = '#121010'; g.lineWidth = 2; g.stroke(); for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) rivet(g, x * (r - 4), y * (r - 4), 1.6); };
  SPR.p_workshop = mk(66, 70, (g) => { g.translate(33, 38); plate(g, 25);
    g.fillStyle = lg(g, -18, -6, 18, 10, [[0, '#7a6a5a'], [1, '#3a2e24']]); g.fillRect(-19, -4, 38, 14); g.strokeStyle = '#140c06'; g.lineWidth = 1.5; g.strokeRect(-19, -4, 38, 14);
    g.fillStyle = '#2a2e32'; g.fillRect(-14, -2, 18, 5); g.fillStyle = '#c8913a'; g.fillRect(-14, 4, 18, 2);
    g.strokeStyle = '#3a3e42'; g.lineWidth = 4; g.beginPath(); g.moveTo(12, 10); g.lineTo(12, -18); g.lineTo(-2, -22); g.stroke(); g.strokeStyle = '#7a7e82'; g.lineWidth = 1.5; g.stroke();
    g.fillStyle = '#ffd36a'; g.beginPath(); g.arc(-2, -22, 3, 0, TAU); g.fill();
    g.fillStyle = '#9aa4ac'; poly(g, [[-16, -12], [-4, -16], [-2, -12], [-14, -8]]); g.fill(); });
  SPR.p_modbench = mk(64, 66, (g) => { g.translate(32, 34); plate(g, 23);
    g.fillStyle = '#2a3036'; g.beginPath(); g.roundRect(-17, -12, 34, 24, 4); g.fill(); g.strokeStyle = '#111'; g.lineWidth = 1.5; g.stroke();
    g.fillStyle = '#7fe0ff'; g.globalAlpha = 0.85; g.beginPath(); g.roundRect(-13, -8, 16, 16, 2); g.fill(); g.globalAlpha = 1;
    g.strokeStyle = '#0c2a33'; g.lineWidth = 1; for (let k = 0; k < 3; k++) { g.beginPath(); g.moveTo(-11, -4 + k * 5); g.lineTo(1, -4 + k * 5); g.stroke(); }
    g.fillStyle = '#c27aff'; g.beginPath(); g.arc(10, -4, 4, 0, TAU); g.fill(); g.fillStyle = '#ffd36a'; g.beginPath(); g.arc(10, 6, 3, 0, TAU); g.fill(); });
  SPR.p_assembler = mk(68, 70, (g) => { g.translate(34, 38); plate(g, 26);
    g.fillStyle = '#1e2226'; g.fillRect(-22, -3, 44, 10); g.fillStyle = '#4a4e52'; for (let k = 0; k < 7; k++) g.fillRect(-21 + k * 6.4, -2, 3, 8);
    for (let k = 0; k < 3; k++) { g.fillStyle = ['#9be15d', '#ff7a5a', '#7fe0ff'][k]; g.fillRect(-16 + k * 12, -1, 6, 6); }
    g.strokeStyle = '#3a3e42'; g.lineWidth = 3.5; g.beginPath(); g.moveTo(-14, -20); g.lineTo(-8, -8); g.moveTo(14, -20); g.lineTo(8, -8); g.stroke();
    g.fillStyle = '#c8913a'; g.fillRect(-20, -24, 40, 5); });
  SPR.p_ammofab = mk(64, 70, (g) => { g.translate(32, 38); plate(g, 24);
    g.fillStyle = lg(g, -18, -18, 18, 0, [[0, '#6a5a3a'], [1, '#2a2010']]); g.beginPath(); g.roundRect(-18, -16, 22, 26, 3); g.fill(); g.strokeStyle = '#140c06'; g.lineWidth = 1.5; g.stroke();
    for (let k = 0; k < 4; k++) { g.fillStyle = '#c8913a'; g.fillRect(-15 + k * 5, -12, 3, 9); g.fillStyle = '#e0b060'; g.beginPath(); g.arc(-13.5 + k * 5, -12, 1.6, Math.PI, 0); g.fill(); }
    g.fillStyle = '#3a3e42'; g.fillRect(8, -20, 9, 30); g.strokeStyle = '#111'; g.strokeRect(8, -20, 9, 30); g.fillStyle = '#ff6a50'; g.fillRect(9, -14, 7, 3); });
  for (const k of CRAFT_ORDER) SPR[k] = SPR['p_' + k];
  Object.assign(HEAD, {
    rocket: { s: 'h_rocket', px: 22, py: 25, rot: true }, prism: { s: 'h_prism', px: 22, py: 25, rot: true }, harpoon: { s: 'h_harpoon', px: 22, py: 22, rot: true }, acid: { s: 'h_acid', px: 22, py: 25, rot: true },
    dronebay: { s: 'dronebay', px: 32, py: 38 }, quake: { s: 'quake', px: 32, py: 38 }, minelayer: { s: 'minelayer2', px: 32, py: 34 }, sonic: { s: 'sonic', px: 30, py: 46 }, mender: { s: 'mender', px: 30, py: 36 }, command: { s: 'command', px: 30, py: 54 },
    workshop: { s: 'p_workshop', nobase: true }, modbench: { s: 'p_modbench', nobase: true }, assembler: { s: 'p_assembler', nobase: true }, ammofab: { s: 'p_ammofab', nobase: true },
  });
  Object.assign(SUP, { dronebay: 1, quake: 1, minelayer: 1, sonic: 1, mender: 1, command: 1 });
  SPR.minelayer = SPR.minelayer2;
}
// 시설 위 효과 (drawStruct 에서 호출)
function drawAdvStruct(c, s) {
  c.globalCompositeOperation = 'lighter';
  if (s.type === 'prism' && s._beams) for (const t of s._beams) { if (t.dead) continue; const w = 2 + (s._ramp || 0) * 1.2; c.strokeStyle = `rgba(194,122,255,${0.35 + (s._ramp || 0) * 0.1})`; c.lineWidth = w * 2.2; c.beginPath(); c.moveTo(s.x + Math.cos(s._aim) * 20, s.y + Math.sin(s._aim) * 20); c.lineTo(t.x, t.y); c.stroke(); c.strokeStyle = '#fff'; c.lineWidth = Math.max(1, w * 0.5); c.stroke(); glow(c, t.x, t.y, 14 + w * 2, 'rgba(194,122,255,0.6)'); }
  if (s.type === 'command' && s._marks) { c.strokeStyle = 'rgba(255,90,90,0.35)'; c.lineWidth = 1.5; c.setLineDash([6, 8]); for (const e of s._marks) if (!e.dead) { c.beginPath(); c.moveTo(s.x, s.y - 46); c.lineTo(e.x, e.y); c.stroke(); } c.setLineDash([]); glow(c, s.x, s.y - 46, 10 + Math.sin(G.t * 6) * 3, 'rgba(255,90,90,0.7)'); }
  if (s.type === 'sonic') glow(c, s.x, s.y - 36, 10 + Math.sin(G.t * 5 + s.id) * 2, 'rgba(127,224,255,0.45)');
  c.globalCompositeOperation = 'source-over';
  if (FAC_ORDER.includes(s.type)) drawFacilityFx(c, s);
  if (s.type === 'dronebay' && s._dr) for (const dr of s._dr) { spr(c, SPR.cdrone, dr.x, dr.y, dr.a, s.mod === 'gunship' ? 1.35 : s.mod === 'swarm' ? 0.75 : 1); }
  if (s.tm) { c.fillStyle = '#c27aff'; c.beginPath(); c.moveTo(s.x + 20, s.y - 24); c.lineTo(s.x + 25, s.y - 19); c.lineTo(s.x + 20, s.y - 14); c.lineTo(s.x + 15, s.y - 19); c.closePath(); c.fill(); c.strokeStyle = '#000'; c.lineWidth = 1; c.stroke(); }
  if (STRUCTS[s.type].cat === 'prod' && s._starve) { c.fillStyle = '#ffb347'; c.font = 'bold 11px "Noto Sans KR",sans-serif'; c.textAlign = 'center'; c.fillText('재료 부족', s.x, s.y + 38); }
}
