'use strict';
// ============================================================
// 동료 · 지휘 휠 — 주민을 동료로 데려가 함께 싸우고, 지휘 휠(G 길게 / 휠 클릭)로 명령한다
// ============================================================
const COMP_MAX = 2;
const COMP_SKILL = {
  engineer:   { name: '긴급 포탑',   cd: 60, desc: '동료 위치에 40초간 작동하는 임시 기관포를 세운다 (해린: 2기).' },
  guard:      { name: '제압 사격',   cd: 25, desc: '지정 지점으로 탄막을 퍼붓는다.' },
  medic:      { name: '응급 치료',   cd: 60, desc: '지휘관 체력 50% 회복, 동료 전원 완전 회복.' },
  scout:      { name: '표적 지정',   cd: 30, desc: '지정 지점 반경 420의 적이 10초간 받는 피해 +30%, 주변 안개 제거 (태오: 현재 영토 전체).' },
  gatherer:   { name: '고철 회수',   cd: 20, desc: '반경 650 안의 떨어진 고철·탄약을 모두 끌어온다.' },
  researcher: { name: '약점 분석',   cd: 40, desc: '지정 지점 반경 380의 적이 8초간 받는 피해 +20%, 분석한 정예마다 생체 시료 +1.' },
};
const WHEEL = [
  { id: 'follow', name: '따라와',     key: '1', desc: '동료가 지휘관 곁을 따른다.' },
  { id: 'hold',   name: '이 지점 사수', key: '2', desc: '동료가 지정 지점을 지킨다.' },
  { id: 'attack', name: '공격 명령',   key: '3', desc: '동료가 지정 지점으로 돌격하고, 시설도 그 지점을 우선 공격한다(비콘).' },
  { id: 'skill',  name: '동료 기술',   key: '4', desc: '모든 동료가 지정 지점에 기술을 쓴다.' },
  { id: 'rally',  name: '집결',       key: '5', desc: '멀리 있거나 회복을 마친 동료를 무전으로 불러 곁으로 합류시킨다.' },
  { id: 'repair', name: '긴급 수리',   key: '6', desc: '20초간 근처(900) 기술자 주민이 지정 지점 주변 시설을 우선 수리한다.' },
  { id: 'shelter', name: '대피 경보',  key: '7', desc: '30초간 전투원을 뺀 모든 주민이 기지로 대피한다. 다시 누르면 해제.' },
  { id: 'fort',   name: '요새 호출',   key: '8', desc: '요새가 지휘관 근처의 정박 가능한 곳으로 이동한다.' },
];

function compList() { return S.colony.residents.filter(r => r.comp); }
function compActive() { return compList().filter(r => r.state !== 'injured' && r.state !== 'healing' && r.state !== 'expedition'); }
function compMaxHp(r) { return 100 + 25 * (r.lv - 1); }
function commandNormalize() { S.cmd = Object.assign({ mode: 'follow', x: 0, y: 0 }, S.cmd || {}); for (const r of S.colony.residents) r.skT = r.skT || 0; }
function toggleCompanion(r) {
  if (r.comp) { r.comp = false; r._x = undefined; notify(`${r.name}이(가) 동행을 마치고 ${homeName(r.home)}(으)로 돌아간다.`, 'info'); return; }
  if (compList().length >= COMP_MAX) { notify(`동료는 최대 ${COMP_MAX}명까지 데려갈 수 있다.`, 'warn'); return; }
  if (r.state === 'expedition') { notify('원정 중인 주민은 데려갈 수 없다.', 'warn'); return; }
  r.comp = true; r.skT = r.skT || 0;
  const P = S.player; r._x = P.x + rand(-40, 40); r._y = P.y + 50; if (G.ib || G.up) indoorPut(r, compList().length - 1);
  notify(`${r.name}(${JOBS[r.job].name})이(가) 동료로 합류했다 — 기술: ${COMP_SKILL[r.job].name}`, 'good');
  if (r.special === 'harin') radio('harin', '좋아요, 같이 가요. 망가진 건 제가 고칠게요.');
  if (r.special === 'taeo') radio('taeo', '길은 내가 안다. 뒤처지지 마.');
}

// ---------- 실내 (건물 · 지하 통로) 위치 ----------
// 실내에서는 동료 · 인솔 주민을 벽이나 바깥의 빈 공간이 아니라 지휘관과 이어진 바닥에만 둔다.
function indoorGrid() {
  if (G.ib) { const F = G.ib.F; return { ox: F.ox, oy: F.oy, W: F.W, H: F.H, cs: IB_CELL, open: (x, y) => F.g[y * F.W + x] === 0 || (F.g[y * F.W + x] === 2 && x > 0 && y > 0 && x < F.W - 1 && y < F.H - 1), door: (x, y) => F.g[y * F.W + x] === 2 }; }
  if (G.up) { const U = G.up; return { ox: U.ox, oy: U.oy, W: U.W, H: U.H, cs: UP_CELL, open: (x, y) => upCellOpen(U.g[y * U.W + x], upGk(x, y)), door: () => false }; }
  return null;
}
function indoorOk(x, y) { const g = indoorGrid(); if (!g) return true; const cx = Math.floor((x - g.ox) / g.cs), cy = Math.floor((y - g.oy) / g.cs); return cx >= 0 && cy >= 0 && cx < g.W && cy < g.H && g.open(cx, cy); }
function indoorSpot(n) { // 지휘관이 선 칸에서 문을 넘지 않고 걸어갈 수 있는 n 번째 빈 칸
  const g = indoorGrid(), P = S.player; if (!g) return { x: P.x, y: P.y };
  const c0 = clamp(Math.floor((P.x - g.ox) / g.cs), 0, g.W - 1), r0 = clamp(Math.floor((P.y - g.oy) / g.cs), 0, g.H - 1), q = [r0 * g.W + c0], seen = new Set(q); let k = 0;
  for (let h = 0; h < q.length && h < 160; h++) {
    const x = q[h] % g.W, y = (q[h] / g.W) | 0;
    if (h && !g.door(x, y)) { const o = { x: g.ox + (x + 0.5) * g.cs, y: g.oy + (y + 0.5) * g.cs }; if (!pushOutStatic(o, 9) && k++ >= n) return o; }
    for (const [dx, dy] of [[0, -1], [-1, 0], [1, 0], [0, 1]]) { const nx = x + dx, ny = y + dy, j = ny * g.W + nx; if (nx < 0 || ny < 0 || nx >= g.W || ny >= g.H || seen.has(j) || !g.open(nx, ny) || g.door(nx, ny)) continue; seen.add(j); q.push(j); }
  }
  return { x: P.x, y: P.y };
}
function indoorPut(r, n) { const c = indoorSpot(n || 0); r._x = c.x; r._y = c.y; r._path = null; r._pt = null; r._stuck = 0; r._side = 0; r._farT = 0; }
function indoorGather() { let n = 0; for (const r of S.colony.residents) if (r.escort || (r.comp && r.state !== 'injured' && r.state !== 'healing' && r.state !== 'expedition')) indoorPut(r, n++); }
function indoorKeep(r, dt, n) { // 매 프레임: 벽 속 · 바깥이면 즉시, 막혀서 3초 넘게 떨어져 있으면 지휘관 곁으로
  if (!G.ib && !G.up) return; const P = S.player;
  r._farT = d2(r._x, r._y, P.x, P.y) > 330 * 330 ? (r._farT || 0) + dt : 0;
  if (!indoorOk(r._x, r._y) || r._farT > 3) indoorPut(r, n);
}

// ---------- 동료 행동 (updateColony 에서 호출) ----------
function updateCompanion(r, dt, idx) {
  const P = S.player, mh = compMaxHp(r), cmd = S.cmd.mode !== 'follow' && !G.dg && (S.cmd.x > WORLD) !== !!(G.ib || G.up) ? { mode: 'follow' } : S.cmd; // 실내 ↔ 지상: 다른 쪽에 찍은 지점 명령은 그동안 따라오기로 본다
  if ((G.ib || G.up) && r._x < WORLD) indoorPut(r, idx);
  r.state = 'companion'; r.skT = Math.max(0, (r.skT || 0) - dt);
  if (r.hp < mh) r.hp = Math.min(mh, r.hp + (r._fight > 0 ? 0.5 : 3) * dt);
  r._fight = Math.max(0, (r._fight || 0) - dt);
  // 순간이동한 지휘관을 따라잡기 (빠른 이동·지하 통로·귀환)
  if (cmd.mode === 'follow' && !P._down && d2(r._x, r._y, P.x, P.y) > 1300 * 1300) { r._x = P.x + rand(-50, 50); r._y = P.y + 60; addFx('ring', r._x, r._y, 30, '#7fe0ff'); }
  // 이동 목표
  let gx, gy, stop = 14;
  const side = idx === 0 ? -1 : 1;
  if (cmd.mode === 'follow' || P._down) { const a = (P._aim ?? 0) + Math.PI + side * 0.8; gx = P.x + Math.cos(a) * 70; gy = P.y + Math.sin(a) * 70; stop = 26; }
  else { gx = cmd.x + side * 34; gy = cmd.y + 20; }
  // 직업별 행동
  const job = r.job, sk = skillMul(r);
  let busy = false;
  if (job === 'engineer') {
    let tg = null, worst = 0.9;
    for (const s of G.sGrid.query(r._x, r._y, 260, G.tmp3)) { if (s.wreck || s.home === 'f') continue; const f = s.hp / structMaxHp(s); if (f < worst) { worst = f; tg = s; } }
    if (tg) { busy = true; if (moveTo(r, tg.x, tg.y + 26, dt, 26, 1.3)) { tg.hp = Math.min(structMaxHp(tg), tg.hp + 18 * sk * dt); giveXp(r, dt * 0.4); if (Math.random() < dt * 5) addFx('spark', tg.x + rand(-10, 10), tg.y - 12, 4, '#ffd27a'); } }
  } else if (job === 'medic') {
    if (!P._down && P.hp < G.ps.maxhp && d2(P.x, P.y, r._x, r._y) < 260 * 260) { P.hp = Math.min(G.ps.maxhp, P.hp + 4 * sk * dt); if (Math.random() < dt * 2) addFx('ring', P.x, P.y, 20, '#9fffb0'); }
    for (const o of compActive()) if (o !== r && o.hp < compMaxHp(o) && d2(o._x, o._y, r._x, r._y) < 200 * 200) o.hp = Math.min(compMaxHp(o), o.hp + 4 * sk * dt);
  } else if (job === 'gatherer') {
    for (const p of G.pickups) if (!p.mag && d2(p.x, p.y, r._x, r._y) < 170 * 170) p.mag = true;
  }
  // 사격 (모든 동료)
  const range = job === 'guard' ? 340 : job === 'scout' ? 380 : 280;
  const e = nearestEnemy(r._x, r._y, range, x => !x.under && !x.still);
  if (e) {
    r._fight = 3; r._face = Math.atan2(e.y - r._y, e.x - r._x);
    if (r._cd <= 0) {
      const dmg = (job === 'guard' ? 17 : job === 'scout' ? 12 : 8) * sk * crewScale();
      r._cd = job === 'guard' ? 0.55 : job === 'scout' ? 0.8 : 0.9;
      const a = r._face + rand(-0.04, 0.04);
      proj({ kind: 'bullet', x: r._x + Math.cos(a) * 12, y: r._y + Math.sin(a) * 12, vx: Math.cos(a) * 980, vy: Math.sin(a) * 980, r: 4, dmg, elem: 'phys', src: 'c', life: 0.45, cby: r.id });
      SFX.play('shot', { x: r._x, y: r._y });
    }
  }
  // 공격 명령: 지점 주변 적에게 접근
  if (!busy && cmd.mode === 'attack') { const t = nearestEnemy(cmd.x, cmd.y, 420, x => !x.under && !x.still); if (t && d2(t.x, t.y, r._x, r._y) > (range * 0.7) ** 2) { gx = t.x; gy = t.y; stop = range * 0.6; } }
  if (!busy) moveTo(r, gx, gy, dt, stop, d2(gx, gy, r._x, r._y) > 260 * 260 ? 1.9 : 1.2);
  indoorKeep(r, dt, idx);
  if (!r._mv && e) r._face = Math.atan2(e.y - r._y, e.x - r._x);
}
// 동료가 받는 접촉 피해 → 쓰러지면 기지로 후송(사망 없음)
function companionDown(r) {
  const h = homePos(r.home); r._x = h.x; r._y = h.y; r.state = 'injured'; r.injT = 45; r.hp = 0;
  notify(`동료 ${r.name}이(가) 쓰러져 ${homeName(r.home)}(으)로 후송되었다. 회복하면 다시 합류한다.`, 'bad');
  logEvent(`동료 ${r.name} 후송 — ${SECTORS[sectorAt(S.player.x, S.player.y)].name}`, 'bad');
}

// ---------- 동료 기술 ----------
function useCompSkill(r, x, y) {
  if (r.skT > 0) return false;
  const SK = COMP_SKILL[r.job], P = S.player;
  if (r.job === 'engineer' && G.dg) { notify('지하에서는 임시 포탑을 세울 수 없다.', 'warn'); return false; }
  if (r.job === 'engineer') {
    const n = r.special === 'harin' ? 2 : 1; let made = 0;
    for (let k = 0; k < 10 && made < n; k++) { const a = rand(0, TAU), px = r._x + Math.cos(a) * rand(40, 90), py = r._y + Math.sin(a) * rand(40, 90); if (navAt(px, py) !== 0 || hazAt(px, py, 20)) continue; const s = addStruct('cannon', px, py, 'field', -1); s.temp = true; s.tempT = 40; s.free = true; s.hp = structMaxHp(s); addFx('ring', px, py, 40, '#ffd36a'); made++; }
    if (!made) { notify('포탑을 세울 빈 땅이 없다.', 'warn'); return false; }
  } else if (r.job === 'guard') {
    const a0 = Math.atan2(y - r._y, x - r._x);
    for (let k = 0; k < 14; k++) setTimeoutGame(k * 0.07, () => { const a = a0 + rand(-0.18, 0.18); proj({ kind: 'bullet', x: r._x, y: r._y, vx: Math.cos(a) * 1050, vy: Math.sin(a) * 1050, r: 5, dmg: 24 * skillMul(r), elem: 'phys', src: 'c', life: 0.6, pierce: 2 }); SFX.play('shot', { x: r._x, y: r._y }); });
  } else if (r.job === 'medic') {
    P.hp = Math.min(G.ps.maxhp, P.hp + G.ps.maxhp * 0.5); for (const o of compActive()) o.hp = compMaxHp(o);
    addFx('nova', P.x, P.y, 140, '#9fffb0');
  } else if (r.job === 'scout') {
    for (const e of queryEnemies(x, y, 420, G.tmp2)) if (!e.dead && d2(e.x, e.y, x, y) < 420 * 420) e.markT = G.t + 10;
    revealCircle(x, y, 900); if (r.special === 'taeo') revealSector(sectorAt(P.x, P.y));
    addFx('ring', x, y, 420, '#9be15d');
  } else if (r.job === 'gatherer') {
    let n = 0; for (const p of G.pickups) if (d2(p.x, p.y, P.x, P.y) < 650 * 650) { p.mag = true; n++; }
    addFx('ring', P.x, P.y, 650, '#c8913a'); if (!n) notify('주변에 떨어진 자원이 없다.', 'info');
  } else if (r.job === 'researcher') {
    let bio = 0; for (const e of queryEnemies(x, y, 380, G.tmp2)) if (!e.dead && d2(e.x, e.y, x, y) < 380 * 380) { e.weakT = G.t + 8; if (e.elite) bio++; }
    if (bio) addRes('bio', bio, r._x, r._y);
    addFx('ring', x, y, 380, '#c27aff');
  }
  r.skT = SK.cd * (r.special ? 0.85 : 1); giveXp(r, 8);
  addText(r._x, r._y - 24, SK.name, JOBS[r.job].col, 1);
  return true;
}
function compDamageMul(e) { let m = 1; if (e.markT > G.t) m *= 1.3; if (e.weakT > G.t) m *= 1.2; return m; }

// ---------- 지휘 휠 ----------
function wheelAvail(id) {
  const act = compActive();
  if ((id === 'follow' || id === 'hold' || id === 'attack') && !act.length) return '동료 없음 — 주민 화면(C)에서 데려가기';
  if (id === 'skill') { if (!act.length) return '동료 없음'; if (act.every(r => r.skT > 0)) return '재사용 대기 ' + Math.ceil(Math.min(...act.map(r => r.skT))) + '초'; }
  if (id === 'rally' && !compList().length) return '동료 없음';
  if (id === 'repair' && !S.colony.residents.some(r => r.job === 'engineer' && !r.comp)) return '기술자 주민 없음';
  if (G.dg && (id === 'fort' || id === 'repair' || id === 'shelter' || id === 'rally')) return '던전 안에서는 불가';
  if (id === 'fort') { if (S.fortress.crippled > 0) return '요새 기능 저하'; if (S.story.ch === 0) return '프롤로그 중'; }
  return '';
}
function openWheel() {
  if (!S || G.title || anyModal() || S.player._down) return;
  const w = screenToWorld(INPUT.mx, INPUT.my);
  G.wheel = { cx: INPUT.mx, cy: INPUT.my, wx: w.x, wy: w.y, sel: -1, t: 0 };
  SFX.play('pick');
}
function wheelHover() {
  const W = G.wheel; if (!W) return -1;
  const dx = INPUT.mx - W.cx, dy = INPUT.my - W.cy; if (dx * dx + dy * dy < 40 * 40) return -1;
  let a = Math.atan2(dy, dx) + Math.PI / 2 + Math.PI / WHEEL.length; a = ((a % TAU) + TAU) % TAU;
  return Math.floor(a / (TAU / WHEEL.length)) % WHEEL.length;
}
function closeWheel(exec, forceIdx) {
  const W = G.wheel; if (!W) return;
  const i = forceIdx ?? wheelHover(); G.wheel = null;
  if (exec && i >= 0) execCommand(WHEEL[i].id, W.wx, W.wy);
}
function execCommand(id, x, y) {
  const why = wheelAvail(id); if (why) { notify(`${WHEEL.find(o => o.id === id).name}: ${why}`, 'warn'); return; }
  const P = S.player, cmd = S.cmd;
  if (id === 'follow') { cmd.mode = 'follow'; notify('동료: 따라간다.', 'info'); }
  if (id === 'hold') { cmd.mode = 'hold'; cmd.x = x; cmd.y = y; notify('동료: 지정 지점 사수.', 'info'); }
  if (id === 'attack') { cmd.mode = 'attack'; cmd.x = x; cmd.y = y; placeBeacon(x, y); notify('동료: 지정 지점 공격! 시설도 이 지점을 우선 공격한다.', 'info'); }
  if (id === 'skill') { let n = 0; for (const r of compActive()) if (useCompSkill(r, x, y)) n++; if (!n) return; }
  if (id === 'rally') {
    let n = 0; cmd.mode = 'follow';
    for (const r of compList()) { if (r.state === 'injured' || r.state === 'healing') continue; if (d2(r._x, r._y, P.x, P.y) > 500 * 500) { r._x = P.x + rand(-50, 50); r._y = P.y + 60; addFx('ring', r._x, r._y, 30, '#7fe0ff'); n++; } }
    notify(n ? `동료 ${n}명이 무전을 받고 합류했다.` : '동료가 모두 곁에 있다.', 'info');
  }
  if (id === 'repair') { G.repOrder = { x, y, t: 20 }; notify('긴급 수리 명령 — 기술자들이 지정 지점으로 향한다.', 'info'); }
  if (id === 'shelter') { G.shelterT = G.shelterT > 0 ? 0 : 30; notify(G.shelterT > 0 ? '대피 경보 — 주민들이 기지로 대피한다 (30초).' : '대피 경보 해제.', G.shelterT > 0 ? 'warn' : 'info'); }
  if (id === 'fort') { const t = findFortSpot(P.x, P.y + 260); if (orderFortress(t.x, t.y)) notify('요새가 지휘관 쪽으로 이동을 시작했다.', 'info'); }
  addFx('ring', x, y, 50, '#9fe6ff'); SFX.play('build');
}
function updateCommand(dt) {
  if (G.repOrder) { G.repOrder.t -= dt; if (G.repOrder.t <= 0) G.repOrder = null; }
  if (G.shelterT > 0) G.shelterT -= dt;
  if (S.cmd.mode !== 'follow' && !compActive().length) S.cmd.mode = 'follow';
}
// 긴급 수리 명령 대상 (기술자 직업 함수에서 사용)
function repairOrderTarget(r, h) {
  const o = G.repOrder; if (!o || d2(o.x, o.y, r._x, r._y) > 900 * 900) return null;
  let best = null, worst = 0.999;
  for (const s of S.structs) { if (s.wreck || d2(s.x, s.y, o.x, o.y) > 420 * 420) continue; const f = s.hp / structMaxHp(s); if (f < worst) { worst = f; best = s; } }
  return best;
}

// ---------- 그리기 ----------
function drawCommandWorld(c) {
  const cmd = S.cmd;
  if (cmd.mode !== 'follow' && compActive().length) {
    const col = cmd.mode === 'attack' ? '#ff7a5a' : '#9fe6ff';
    c.strokeStyle = col; c.lineWidth = 2; c.setLineDash([6, 6]); c.beginPath(); c.arc(cmd.x, cmd.y, 46, 0, TAU); c.stroke(); c.setLineDash([]);
    c.fillStyle = '#2a2420'; c.fillRect(cmd.x - 1.5, cmd.y - 34, 3, 34); c.fillStyle = col; poly(c, [[cmd.x + 1.5, cmd.y - 34], [cmd.x + 20, cmd.y - 28], [cmd.x + 1.5, cmd.y - 22]]); c.fill();
  }
  if (G.repOrder) { c.strokeStyle = 'rgba(255,211,106,0.6)'; c.lineWidth = 2; c.setLineDash([4, 8]); c.beginPath(); c.arc(G.repOrder.x, G.repOrder.y, 420, 0, TAU); c.stroke(); c.setLineDash([]); }
  for (const e of G.enemies) if (!e.dead && (e.markT > G.t || e.weakT > G.t)) { c.strokeStyle = e.markT > G.t ? '#9be15d' : '#c27aff'; c.lineWidth = 2; const R = e.r + 8; c.beginPath(); for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + G.t * 2; c.moveTo(e.x + Math.cos(a) * R, e.y + Math.sin(a) * R); c.lineTo(e.x + Math.cos(a) * (R + 7), e.y + Math.sin(a) * (R + 7)); } c.stroke(); }
}
function drawWheel(c) {
  const W = G.wheel; if (!W) return;
  W.t += 0.016; const k = Math.min(1, W.t * 8), R0 = 46 * k, R1 = 150 * k, n = WHEEL.length, hov = wheelHover();
  c.save(); c.translate(W.cx, W.cy);
  c.fillStyle = 'rgba(5,4,3,0.55)'; c.beginPath(); c.arc(0, 0, R1 + 8, 0, TAU); c.fill();
  for (let i = 0; i < n; i++) {
    const a0 = -Math.PI / 2 - Math.PI / n + i * TAU / n, a1 = a0 + TAU / n, why = wheelAvail(WHEEL[i].id), on = i === hov;
    c.beginPath(); c.arc(0, 0, R1, a0 + 0.02, a1 - 0.02); c.arc(0, 0, R0, a1 - 0.02, a0 + 0.02, true); c.closePath();
    c.fillStyle = on ? (why ? 'rgba(90,40,30,0.95)' : 'rgba(120,86,30,0.95)') : 'rgba(30,22,16,0.92)'; c.fill();
    c.strokeStyle = on ? '#ffd36a' : '#5c4a35'; c.lineWidth = on ? 2.5 : 1.2; c.stroke();
    const am = (a0 + a1) / 2, tx = Math.cos(am) * (R0 + R1) / 2, ty = Math.sin(am) * (R0 + R1) / 2;
    c.textAlign = 'center'; c.fillStyle = why ? '#7a6a5a' : '#efe4d2'; c.font = 'bold 13px "Noto Sans KR",sans-serif'; c.fillText(WHEEL[i].name, tx, ty + 2);
    c.fillStyle = why ? '#5a4a3a' : '#ffd36a'; c.font = 'bold 10px "Noto Sans KR",sans-serif'; c.fillText(WHEEL[i].key, tx, ty - 13);
  }
  c.fillStyle = '#1a1410'; c.beginPath(); c.arc(0, 0, R0 - 4, 0, TAU); c.fill(); c.strokeStyle = '#c8913a'; c.lineWidth = 2; c.stroke();
  c.fillStyle = '#ffd36a'; c.font = 'bold 12px "Noto Sans KR",sans-serif'; c.textAlign = 'center'; c.fillText('지휘', 0, 4);
  c.restore();
  // 설명
  if (hov >= 0) {
    const o = WHEEL[hov], why = wheelAvail(o.id), txt = why ? `${o.name} — ${why}` : `${o.name} — ${o.desc}`;
    c.font = '13px "Noto Sans KR",sans-serif'; const w = c.measureText(txt).width + 20, y = W.cy - R1 - 24 > 30 ? W.cy - R1 - 24 : W.cy + R1 + 26, x = clamp(W.cx, w / 2 + 6, VW - w / 2 - 6);
    c.fillStyle = 'rgba(18,13,10,0.95)'; c.fillRect(x - w / 2, y - 16, w, 26); c.strokeStyle = why ? '#6a2a20' : '#c8913a'; c.lineWidth = 1; c.strokeRect(x - w / 2, y - 16, w, 26);
    c.fillStyle = why ? '#ffb0a0' : '#efe4d2'; c.textAlign = 'center'; c.fillText(txt, x, y + 2);
  }
}
// HUD: 동료 상태
function renderCompHud() {
  const box = $('comps'); if (!box) return;
  const L = compList();
  const h = L.map(r => { const hurt = r.state === 'injured' || r.state === 'healing', f = hurt ? 0 : r.hp / compMaxHp(r), sk = COMP_SKILL[r.job];
    return `<div class="comp"><b style="color:${JOBS[r.job].col}">${esc(r.name)}</b><small>${JOBS[r.job].name} Lv${r.lv}</small><div class="bar"><i style="width:${f * 100}%;background:${hurt ? '#555' : 'linear-gradient(#9fffb0,#2a8a4a)'}"></i><span>${hurt ? '후송 · 회복 ' + Math.ceil(r.injT) + 's' : Math.ceil(r.hp)}</span></div><em>${sk.name} ${r.skT > 0 ? Math.ceil(r.skT) + 's' : '준비'}</em></div>`; }).join('');
  const mode = L.length ? `<div class="cmode">명령: ${{ follow: '따라와', hold: '사수', attack: '공격' }[S.cmd.mode]} · [G] 지휘 휠</div>` : '';
  const out = h + mode;
  if (box._h !== out) { box._h = out; box.innerHTML = out; }
  box.style.display = L.length ? 'flex' : 'none';
}
