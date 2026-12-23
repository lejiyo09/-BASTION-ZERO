'use strict';
// ============================================================
// 정착민 — 구조한 생존자는 실제로 기지에서 움직이며 일하는 주민이 된다.
// 직업: 기술자(수리) · 수집가(고철) · 전투원(방어 사격, 내부 키 guard) · 정찰병(원정 파견) · 의무병(치료)
// (연구원 직업은 연구소 시스템과 함께 다음 단계에서 추가한다)
// ============================================================
const JOBS = {
  engineer: { name: '기술자', col: '#ffb347', desc: '거주 기지 주변의 손상된 시설·방벽·요새·거점을 직접 걸어가 수리하고, 부서진 시설은 고철(직접 재건 비용의 절반)을 들여 다시 세운다.' },
  gatherer: { name: '수집가', col: '#c8913a', desc: '기지 주변에서 고철을 모으고, 근처에 떨어진 고철을 회수한다.' },
  guard:    { name: '전투원', col: '#e0503a', desc: '기지 주변을 순찰하며 접근한 적을 사격한다. 비상시 앞으로 나선다.' },
  scout:    { name: '정찰병', col: '#9be15d', desc: '원정 탭에서 다른 영토로 파견한다. 돌아오면 그 영토의 지도와 정보를 공개한다.' },
  medic:    { name: '의무병', col: '#f0f0f0', desc: '부상당한 주민의 회복을 3배 빠르게 하고, 근처의 지휘관을 치료한다.' },
};
const JOB_ORDER = ['engineer', 'guard', 'gatherer', 'medic', 'scout'];
const JOB_WANT = { engineer: 2, guard: 2, gatherer: 1.5, medic: 1, scout: 1 };
const STATE_NAME = { companion: '동행 중', idle: '정상', work: '작업 중', expedition: '원정 중', injured: '부상', healing: '치료 중', rest: '휴식 중', shelter: '대피 중', escort: '따라오는 중', move: '기지 이동 중' };
const NAMES = ['민서', '도겸', '가람', '세온', '하율', '루이', '진', '보라', '시안', '윤재', '나래', '케이', '단비', '이안', '소담', '마루', '한별', '유진', '로하', '아린'];

function initColony() {
  S.colony = { residents: [], auto: true, nextId: 1, scouts: [] };
  // 이전 버전 저장: 구조한 생존자 수만큼 주민으로 복원 (첫 번째는 해린)
  const n = S.stats.rescued || 0;
  for (let i = 0; i < n; i++) i === 0 && S.story && S.story.flags.harin ? addResident('harin', 'engineer', '해린', true) : addResident(null, null, null, true);
}
function colonyNormalize() {
  const C = S.colony; C.scouts = C.scouts || []; C.nextId = C.nextId || 1;
  for (const r of C.residents) { r.lv = r.lv || 1; r.xp = r.xp || 0; r.hp = r.hp ?? 100; r.state = r.state || 'idle'; if (r.home !== 'f' && !(S.sectors[r.home] && S.sectors[r.home].outpost && S.sectors[r.home].outpost.state === 'active')) r.home = 'f'; }
}
function homeSlots(home) { return home === 'f' ? 6 + 3 * (S.fortress.up.bay || 0) : 3 + 2 * (S.bases ? S.bases.filter(b => b.sec === home && b.state === 'active').length : 0); }
function homeCount(home) { return S.colony.residents.filter(r => r.home === home && !r.escort).length; }
function homePos(home) {
  if (home === 'f') return { x: S.fortress.x, y: S.fortress.y + FORT_HH + 40 };
  const o = S.sectors[home].outpost; return { x: o.x, y: o.y + 80 };
}
function homeName(home) { return home === 'f' ? '이동 요새' : SECTORS[home].name + ' 거점'; }
function autoJob() {
  const C = S.colony, cnt = {};
  for (const j of JOB_ORDER) cnt[j] = 0;
  for (const r of C.residents) cnt[r.job]++;
  let best = 'engineer', bv = -Infinity;
  for (const j of JOB_ORDER) { const v = JOB_WANT[j] - cnt[j] / Math.max(1, C.residents.length / 4); if (v > bv) { bv = v; best = j; } }
  return best;
}
function addResident(special, job, name, silent) {
  const C = S.colony;
  // 빈 숙소 슬롯이 있는 기지 (요새 우선)
  let home = 'f';
  if (homeCount('f') >= homeSlots('f')) { const i = S.sectors.findIndex(s => s.outpost && s.outpost.state === 'active' && homeCount(S.sectors.indexOf(s)) < homeSlots(S.sectors.indexOf(s))); if (i >= 0) home = i; }
  const used = new Set(C.residents.map(r => r.name));
  const nm = name && !used.has(name) ? name : (NAMES.find(n => !used.has(n)) || '주민 ' + C.nextId);
  const r = { id: C.nextId++, name: nm, job: job || (C.auto ? autoJob() : 'gatherer'), lv: special === 'taeo' ? 3 : special === 'harin' ? 2 : 1, xp: 0, hp: 100, state: 'idle', home, special: special || null };
  C.residents.push(r);
  if (!silent) logEvent(`${nm}이(가) 주민으로 합류했다 — ${JOBS[r.job].name} · ${homeName(home)}`, 'good');
  return r;
}
const skillMul = r => 1 + 0.18 * (r.lv - 1);
function giveXp(r, v) { r.xp += v; const need = 70 * r.lv; if (r.lv < 5 && r.xp >= need) { r.xp -= need; r.lv++; notify(`${r.name}의 ${JOBS[r.job].name} 숙련도가 ${r.lv}이 되었다.`, 'good'); } }
function colonyRepairBonus() { let n = 0; for (const r of S.colony.residents) if (r.home === 'f' && r.job === 'engineer' && (r.state === 'idle' || r.state === 'work')) n += 1.5 * skillMul(r); return n; }

// ---------- 정찰 원정 ----------
function scoutTime(r, sec) { const h = homePos(r.home), c = sectorCenter(sec); return (25 + dist(h.x, h.y, c.x, c.y) / 110) * (r.special === 'taeo' ? 0.6 : 1) * (RS('deepscan') ? 0.7 : 1) * (PK('frostridge') ? 0.92 : 1) / (1 + 0.1 * (r.lv - 1)); }
function dispatchScout(r, sec) {
  if (r.job !== 'scout' || r.state === 'expedition' || r.state === 'injured') return;
  const t = scoutTime(r, sec);
  r.state = 'expedition';
  S.colony.scouts.push({ rid: r.id, sec, t, t0: t });
  notify(`${r.name} → ${SECTORS[sec].name} 정찰 출발 (약 ${Math.round(t)}초)`, 'info');
}
function scoutReturn(sc) {
  const r = S.colony.residents.find(x => x.id === sc.rid); if (!r) return;
  const s = S.sectors[sc.sec];
  revealSector(sc.sec);
  const alive = s.nests.filter(n => n.alive).length, caches = s.caches.filter(c => !c.done).length;
  const extra = [];
  if (s.survivor && s.survivor.state === 'waiting') extra.push('생존자 신호');
  for (const p of G.poi) if (p.sec === sc.sec && p.k === 'tunnel' && !S.tunnels[p.id] && (r.special === 'taeo' || Math.random() < 0.5)) { S.tunnels[p.id] = true; buildSectorGraph(); extra.push(TUNNEL_NAME[p.id]); }
  for (const p of G.poi) if (p.sec === sc.sec && p.k === 'landmark') S.landmarksSeen[p.sec] = true;
  for (const p of G.poi) if (p.sec === sc.sec && p.k === 'dungeon' && !S.dungeon.found[p.id] && (r.special === 'taeo' || Math.random() < 0.6)) { S.dungeon.found[p.id] = true; extra.push('숨겨진 던전 입구'); }
  giveXp(r, 40);
  const risk = SECTORS[sc.sec].core ? 0.6 : s.threat / 220;
  if (Math.random() < risk) { r.state = 'injured'; r.injT = 50; r.hp = 0; logEvent(`정찰 보고(${r.name}, 부상 귀환): ${SECTORS[sc.sec].name} — 군락 ${alive} · 폐허 ${caches}${extra.length ? ' · ' + extra.join(', ') : ''}`, 'warn'); }
  else { r.state = 'idle'; logEvent(`정찰 보고(${r.name}): ${SECTORS[sc.sec].name} — 군락 ${alive} · 폐허 ${caches} · 위협 ${Math.round(s.threat)}${extra.length ? ' · ' + extra.join(', ') : ''}`, 'good'); }
  const h = homePos(r.home); r._x = h.x; r._y = h.y;
}

// ---------- 주민 행동 ----------
function updateColony(dt) {
  const C = S.colony, P = S.player;
  G.resPathB = 4; // 프레임당 경로 탐색 횟수 제한
  if (!G.dg) for (let i = C.scouts.length - 1; i >= 0; i--) { const sc = C.scouts[i]; sc.t -= dt; if (sc.t <= 0) { C.scouts.splice(i, 1); scoutReturn(sc); } }
  const medics = {};
  for (const r of C.residents) if (r.job === 'medic' && (r.state === 'idle' || r.state === 'work')) medics[r.home] = (medics[r.home] || 0) + skillMul(r);
  let compIdx = 0;
  for (const r of C.residents) {
    if (r.state === 'expedition') continue;
    if (G.dg && !r.escort && !(r.comp && r.state !== 'injured' && r.state !== 'healing')) continue; // 던전: 동행 동료 · 인솔 주민만 움직인다
    if (r.escort) { updateEscort(r, dt); continue; } // 건물 · 던전 안까지 따라온다 // 구조된 주민: 지휘관을 따라다니다 기지에 도착하면 배치
    const h = homePos(r.home);
    if (r.state === 'move' && !r.comp && r._x !== undefined) { if (walkHome(r, h, dt)) continue; }
    if (r.comp && r._x === undefined) { r._x = P.x + rand(-40, 40); r._y = P.y + 50; }
    else if (!r.comp && (r._x === undefined || d2(r._x, r._y, h.x, h.y) > 1500 * 1500)) { r._x = h.x + rand(-40, 40); r._y = h.y + rand(-20, 20); }
    r._t = (r._t || 0) - dt; r._cd = Math.max(0, (r._cd || 0) - dt);
    // 부상 → 기지에서 회복 (의무병이 있으면 치료 중, 3배 빠름)
    if (r.state === 'injured' || r.state === 'healing') {
      const m = medics[r.home] || 0;
      r.state = m > 0 ? 'healing' : 'injured';
      r.injT -= dt * (m > 0 ? 3 * m : 1) * (RS('medicine') ? 2 : 1);
      moveTo(r, h.x, h.y, dt, 60);
      if (r.injT <= 0) { r.state = 'idle'; r.hp = 100; notify(`${r.name}이(가) 회복했다.`, 'good'); }
      continue;
    }
    // 피격: 적과 닿으면 체력 감소 → 0 이면 부상 (사망 없음)
    const near = G.eGrid.query(r._x, r._y, 40, G.tmp3);
    for (const e of near) if (!e.dead && !e.air && !e.under && !e.still && d2(e.x, e.y, r._x, r._y) < (e.r + 10) ** 2) { r.hp -= e.dmg * (r.comp ? 0.8 : 1.2) * dt; if (r.comp) r._fight = 3; if (r.hp <= 0) { if (r.comp) companionDown(r); else { r.state = 'injured'; r.injT = 60; r.hp = 0; notify(`${r.name}이(가) 부상당했다! 기지로 후퇴한다.`, 'bad'); } } break; }
    if (r.state === 'injured') continue;
    if (r.comp) { updateCompanion(r, dt, compIdx++); continue; }
    // 비상: 거주 기지가 습격 대상이고 습격이 진행 중이면 전투원 외에는 대피
    const raidHere = G.raid && S.raidT <= 0 && ((r.home === 'f' && G.raid.tg.kind === 'fort') || (G.raid.tg.kind === 'outpost' && G.raid.tg.sec === r.home));
    if ((raidHere || G.shelterT > 0) && r.job !== 'guard') { r.state = 'shelter'; moveTo(r, h.x, h.y, dt, 30, 1.5); continue; }
    if (r.state === 'shelter') r.state = 'idle';
    // 휴식: 일정 시간 일하면 잠시 쉰다
    r.work = (r.work || 0);
    if (r.state === 'rest') { r.restT -= dt; moveTo(r, h.x, h.y, dt, 50); if (r.restT <= 0) r.state = 'idle'; continue; }
    if (r.work > 110) { r.work = 0; r.state = 'rest'; r.restT = 14; continue; }
    JOB_FN[r.job](r, h, dt, medics);
  }
}
// 주민·동료 이동: 직선이 막히면 A* 경로(게이트 통과, 시설·방벽 우회)를 따라가고,
// 끼이면 경로를 다시 찾거나 옆으로 비켜 선다. 서로 겹치지 않게 살짝 밀어낸다.
function moveTo(r, x, y, dt, stop, mul) {
  const dx0 = x - r._x, dy0 = y - r._y, l0 = Math.hypot(dx0, dy0);
  r._mv = false;
  if (l0 <= (stop || 8)) { r._path = null; return true; }
  // 경로 갱신: 목표가 바뀌었거나, 주기가 지났거나, 끼였을 때 (프레임당 계산 횟수 제한)
  const tgMoved = !r._pt || d2(r._pt.x, r._pt.y, x, y) > 48 * 48;
  r._pT = (r._pT || 0) - dt;
  if ((tgMoved || r._pT <= 0 || r._stuck > 0.8) && (G.resPathB === undefined || G.resPathB > 0)) {
    r._pT = rand(1.6, 2.4); r._pt = { x, y };
    if (l0 > 40 && lineBlocked(r._x, r._y, x, y, (stop || 8) + 20, false, true)) {
      if (G.resPathB !== undefined) G.resPathB--;
      const pts = findPath(r._x, r._y, x, y, Math.max(60, (stop || 8) + 30), Infinity, 2500, true) || findPath(r._x, r._y, x, y, Math.max(60, (stop || 8) + 30), 30, 2500, true);
      r._path = pts && pts.length ? pts.map(p => ({ x: p[0], y: p[1] })) : null;
      if (r._path) r._path[r._path.length - 1] = { x, y };
    } else r._path = null;
    if (r._stuck > 0.8) { r._stuck = 0; if (!r._path) r._side = rand(0.8, 1.4) * (Math.random() < 0.5 ? -1 : 1); }
  }
  // 다음 경유점
  let wx = x, wy = y;
  if (r._path) {
    while (r._path.length > 1 && d2(r._x, r._y, r._path[0].x, r._path[0].y) < 22 * 22) r._path.shift();
    // 다음 다음 점이 보이면 바로 건너뛴다 (부드러운 코너)
    if (r._path.length > 1 && !lineBlocked(r._x, r._y, r._path[1].x, r._path[1].y, 0, false, true)) r._path.shift();
    wx = r._path[0].x; wy = r._path[0].y;
  }
  let dx = wx - r._x, dy = wy - r._y, l = Math.hypot(dx, dy) || 1;
  // 끼였을 때 잠깐 옆으로 비켜 걷기
  if (r._side) { const a = Math.atan2(dy, dx) + r._side; dx = Math.cos(a) * l; dy = Math.sin(a) * l; r._sideT = (r._sideT || 0.6) - dt; if (r._sideT <= 0) { r._side = 0; r._sideT = 0; } }
  const sp = 95 * (mul || 1), step = Math.min(r._path ? l : l0, sp * dt);
  const ox = r._x, oy = r._y;
  r._x += dx / l * step; r._y += dy / l * step;
  // 다른 주민과 겹치지 않게
  for (const q of S.colony.residents) {
    if (q === r || q._x === undefined || q.state === 'expedition') continue;
    const ex = r._x - q._x, ey = r._y - q._y, dd = ex * ex + ey * ey;
    if (dd < 18 * 18 && dd > 0.01) { const k = (18 - Math.sqrt(dd)) * 0.5 / Math.sqrt(dd); r._x += ex * k; r._y += ey * k; }
  }
  const o = { x: r._x, y: r._y }; pushOutStatic(o, 8); pushOutWalls(o, 8, true); r._x = o.x; r._y = o.y;
  // 방향은 부드럽게 돌린다
  const fa = Math.atan2(r._y - oy, r._x - ox);
  if (r._face === undefined) r._face = fa; else { let df = fa - r._face; while (df > Math.PI) df -= TAU; while (df < -Math.PI) df += TAU; r._face += df * Math.min(1, dt * 12); }
  r._mv = true;
  // 끼임 감지: 이동하려 했는데 거의 못 움직였다
  const moved = Math.hypot(r._x - ox, r._y - oy);
  r._stuck = moved < step * 0.25 ? (r._stuck || 0) + dt : Math.max(0, (r._stuck || 0) - dt * 0.5);
  return false;
}
function wander(r, h, dt, R) {
  if (!r._wp || r._t <= 0) { const a = rand(0, TAU), d = rand(60, R); r._wp = { x: h.x + Math.cos(a) * d, y: h.y + Math.sin(a) * d }; r._t = rand(3, 7); }
  moveTo(r, r._wp.x, r._wp.y, dt, 10, 0.6);
}
// ---------- 구조 주민 인솔 · 기지 이동 ----------
// 구조한 주민은 바로 배치되지 않고 지휘관을 따라온다. 빈 숙소가 있는 기지(요새·거점) 가까이 가면 그 기지에 정착한다.
function residentHomes() { return ['f'].concat(S.sectors.map((s, i) => i).filter(i => S.sectors[i].outpost && S.sectors[i].outpost.state === 'active')); }
function startEscort(r, from) {
  const P = S.player;
  r.escort = { from: from ?? null, left: from == null };
  r.state = 'escort'; r._tg = null; r._path = null; r._atLab = false;
  if (r._x === undefined || from == null) { r._x = P.x + rand(-40, 40); r._y = P.y + 60; }
  if (r.comp && typeof toggleCompanion === 'function') toggleCompanion(r);
  if (typeof tipShow === 'function') tipShow('escort');
}
function updateEscort(r, dt) {
  const P = S.player, E = r.escort;
  // 길이 막혀 6초 넘게 떨어져 있으면 (잠긴 문 · 좁은 틈 등) 지휘관 곁으로 따라붙는다
  r._farT = r._x !== undefined && d2(r._x, r._y, P.x, P.y) > 320 * 320 ? (r._farT || 0) + dt : 0;
  if (r._x === undefined || d2(r._x, r._y, P.x, P.y) > 1600 * 1600 || r._farT > 6) {
    r._farT = 0; // 귀환 신호 · 건물/던전 출입 · 층 이동으로 멀어지면 곁으로 따라붙는다
    let x = P.x + rand(-50, 50), y = P.y + 70;
    const c = G.ib ? ibFreeCell(x, y, true, false) : G.dg ? dgFreeSpot(x, y, false, 24) : null;
    if (c) { x = c.x; y = c.y; }
    r._x = x; r._y = y; r._path = null; r._pt = null;
  }
  const esc = S.colony.residents.filter(q => q.escort), k = esc.indexOf(r);
  const a = (P._face ?? Math.PI / 2) + Math.PI + (k - (esc.length - 1) / 2) * 0.5;
  r.state = 'escort';
  moveTo(r, P.x + Math.cos(a) * 70, P.y + Math.sin(a) * 70, dt, 30, d2(r._x, r._y, P.x, P.y) > 300 * 300 ? 1.6 : 1.25);
  indoorKeep(r, dt, k);
  if (!r._mv) r._face = Math.atan2(P.y - r._y, P.x - r._x);
  escortFight(r, dt);
  // 출발한 기지에서 충분히 멀어져야 다른 기지 배치 대상이 된다
  if (!E.left && E.from != null) { const hp = homePos(E.from); if (d2(r._x, r._y, hp.x, hp.y) > 800 * 800) E.left = true; }
  E.chk = (E.chk || 0) - dt; if (E.chk > 0 || G.ib || G.dg || G.up) return; E.chk = 0.5;
  for (const h of residentHomes()) {
    if (!E.left && String(h) === String(E.from)) continue;
    const hp = homePos(h);
    if (d2(P.x, P.y, hp.x, hp.y) > 420 * 420 || d2(r._x, r._y, hp.x, hp.y) > 560 * 560) continue;
    if (homeCount(h) >= homeSlots(h)) { if (E.full !== String(h)) { E.full = String(h); notify(`${homeName(h)} 숙소가 가득 찼다 (${homeCount(h)}/${homeSlots(h)}) — ${r.name}은(는) 계속 따라온다.`, 'warn'); } continue; }
    r.home = h; delete r.escort; r.state = 'idle'; r._path = null; r._tg = null;
    addFx('ring', r._x, r._y, 40, '#9fffb0'); addText(r._x, r._y - 26, `${homeName(h)} 배치`, '#9fffb0', 1.4);
    logEvent(`${r.name}이(가) ${homeName(h)}에 정착했다 — ${JOBS[r.job].name}. [C] 주민 화면에서 다른 기지로 옮길 수 있다.`, 'good');
    SFX.play('level'); saveGame(true);
    return;
  }
}
// 인솔 중에도 싸울 수 있는 주민은 함께 싸운다: 경비병은 정식 사격, 정찰병·그 밖의 직업은 호신용 사격, 의무병은 지휘관 치료 우선
const ESCORT_GUN = { guard: { dmg: 11, cd: 0.75, R: 340 }, scout: { dmg: 8, cd: 0.85, R: 320 }, def: { dmg: 5, cd: 1.1, R: 280 } };
function escortFight(r, dt) {
  const P = S.player; r._cd = Math.max(0, (r._cd || 0) - dt);
  if (r.job === 'medic' && !P._down && P.hp < G.ps.maxhp && d2(P.x, P.y, r._x, r._y) < 220 * 220) {
    P.hp = Math.min(G.ps.maxhp, P.hp + 3.5 * skillMul(r) * dt); giveXp(r, dt * 0.3);
    if (Math.random() < dt * 3) addFx('ring', P.x, P.y, 20, '#9fffb0');
    return;
  }
  const W = ESCORT_GUN[r.job] || ESCORT_GUN.def;
  const e = nearestEnemy(r._x, r._y, W.R, x => !x.under && !x.dorm);
  if (!e) return;
  r._face = Math.atan2(e.y - r._y, e.x - r._x);
  if (r._cd > 0 || lineBlocked(r._x, r._y, e.x, e.y, 0, true)) return;
  r._cd = W.cd * rand(0.9, 1.1); const a = r._face + rand(-0.05, 0.05);
  proj({ kind: 'bullet', x: r._x + Math.cos(a) * 10, y: r._y + Math.sin(a) * 10, vx: Math.cos(a) * 950, vy: Math.sin(a) * 950, r: 4, dmg: W.dmg * skillMul(r), elem: 'phys', src: 's', life: 0.4 });
  SFX.play('shot', { x: r._x, y: r._y }); giveXp(r, 0.4);
}
// 다른 기지로 이동: 영토 경로(관문)를 따라 걸어간다
function walkHome(r, h, dt) {
  if (!r._wr || r._wrK !== String(r.home)) { r._wrK = String(r.home); r._wr = routeBetween(r._x, r._y, h.x, h.y, true) || [{ x: h.x, y: h.y }]; }
  while (r._wr.length > 1 && d2(r._x, r._y, r._wr[0].x, r._wr[0].y) < 60 * 60) r._wr.shift();
  const w = r._wr[0];
  if (moveTo(r, w.x, w.y, dt, r._wr.length > 1 ? 40 : 60, 1.3) && r._wr.length <= 1) { r.state = 'idle'; r._wr = null; logEvent(`${r.name}이(가) ${homeName(r.home)}에 도착했다.`, 'info'); return false; }
  r.work = 0;
  return true;
}

// ---------- 기술자 재건 ----------
const REBUILD_T = 10; // 초 (기술 숙련도로 단축)
function rebuildCost(s) { return Math.ceil(repairCost(s) * 0.5); }
// 시설 옆 설 자리: 방벽 사이에 끼인 시설이면 비어 있는 쪽을 고른다 (주민 쪽에 가까운 칸 우선)
function approachPt(r, t) {
  if (r._ap && r._ap.t === t) return r._ap;
  let best = null, bd = Infinity;
  const tryPt = (x, y, bonus) => { const v = navAt(x, y); if (v === 1 || v === 2) return; const d = d2(x, y, r._x, r._y) + bonus; if (d < bd) { bd = d; best = { x, y }; } };
  if (STRUCTS[t.type].grid) {
    // 방벽: 이웃 칸 중심 (상하좌우 우선)
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (dx || dy) tryPt(t.x + dx * NAV, t.y + dy * NAV, dx && dy ? 4000 : 0);
  } else {
    const R = STRUCTS[t.type].r + 22;
    for (let k = 0; k < 12; k++) { const a = k / 12 * TAU; tryPt(t.x + Math.cos(a) * R, t.y + Math.sin(a) * R, k === 3 ? -2500 : 0); }
  }
  r._ap = Object.assign(best || { x: t.x, y: t.y + 40 }, { t });
  return r._ap;
}
function wreckTarget(r, h) {
  let best = null, bd = Infinity;
  for (const s of S.structs) {
    if (!s.wreck || s.temp) continue;
    if (s.home === 'f' ? r.home !== 'f' : d2(s.x, s.y, h.x, h.y) > 650 * 650) continue;
    if (s.rbNo && s.rbNo > G.t) continue; // 고철이 모자라 잠시 미룸
    if (!s.rbp && S.scrap < rebuildCost(s)) { s.rbNo = G.t + 15; continue; }
    // 다른 기술자가 이미 맡은 곳은 피한다 (한 곳에 몰리지 않게)
    if (S.colony.residents.some(q => q !== r && q._tg === s)) continue;
    const d = d2(s.x, s.y, r._x, r._y) + (s.rbt ? -1e6 : 0); // 진행 중인 재건 우선
    if (d < bd) { bd = d; best = s; }
  }
  return best;
}
function engineerRebuild(r, t, dt) {
  const ap = t.home === 'f' ? { x: t.x, y: t.y + 30 } : approachPt(r, t);
  r.state = 'work';
  if (!moveTo(r, ap.x, ap.y, dt, 24)) return;
  if (!t.rbp) { // 도착하면 비용 지불
    const c = rebuildCost(t);
    if (S.scrap < c) { t.rbNo = G.t + 15; r._tg = null; return; }
    S.scrap -= c; t.rbp = c; t.rbt = 0;
    addText(t.x, t.y - 30, `재건 시작 −${c} 고철`, '#ffb347', 1.2);
  }
  t.rbt = (t.rbt || 0) + dt * skillMul(r);
  r.work += dt; giveXp(r, dt * 0.6); r._face = Math.atan2(t.y - r._y, t.x - r._x);
  if (Math.random() < dt * 5) addFx('spark', t.x + rand(-14, 14), t.y - rand(4, 24), 4, '#ffd27a');
  if (t.rbt >= REBUILD_T) {
    t.wreck = false; t.hp = structMaxHp(t) * 0.5; delete t.rbt; delete t.rbp; delete t.rbNo;
    if (STRUCTS[t.type].grid || STRUCTS[t.type].cat === 'wall') G.navDirty = true;
    addFx('ring', t.x, t.y, 40, '#9fffb0'); addText(t.x, t.y - 34, `${STRUCTS[t.type].name} 재건 완료`, '#9fffb0', 1.4);
    logEvent(`${r.name}이(가) ${STRUCTS[t.type].name}을(를) 재건했다.`, 'good');
    r._tg = null; G.pwT = 0;
  }
}
const JOB_FN = {
  engineer(r, h, dt) {
    // 가장 손상이 심한 대상 (기지 반경 650)
    const keep = r._tg && r._tg.wreck && S.structs.includes(r._tg); // 재건 중인 대상은 끝까지 맡는다
    if (!keep && (!r._tg || r._t <= 0)) {
      r._t = 1.5; r._tg = repairOrderTarget(r, h); let worst = r._tg ? -1 : 0.98;
      if (worst >= 0) for (const s of S.structs) { if (s.wreck || s.home === 'f') continue; if (d2(s.x, s.y, h.x, h.y) > 650 * 650) continue; const f = s.hp / structMaxHp(s); if (f < worst) { worst = f; r._tg = s; } }
      const f = S.fortress; if (r.home === 'f' && f.hp / fortMaxHp() < worst) { r._tg = f; worst = f.hp / fortMaxHp(); }
      if (r.home !== 'f' && worst >= 0) { const o = S.sectors[r.home].outpost; if (o.hp / OUTPOST_HP < worst) r._tg = o; }
      // 급한 수리가 없으면 부서진 시설을 다시 세운다 (고철 소모 — 직접 재건 비용의 절반)
      if (worst > 0.6 || !r._tg) { const w = wreckTarget(r, h); if (w) r._tg = w; }
    }
    const t = r._tg;
    if (!t) { r.state = 'idle'; wander(r, h, dt, 160); return; }
    if (t.wreck !== undefined && !S.structs.includes(t)) { r._tg = null; return; } // 철거된 시설
    if (t.wreck) { engineerRebuild(r, t, dt); return; }
    const isF = t === S.fortress, ap = isF || t.state ? null : approachPt(r, t), tx = ap ? ap.x : t.x, ty = ap ? ap.y : isF ? t.y + FORT_HH + 20 : t.y + 26;
    r.state = 'work';
    if (moveTo(r, tx, ty, dt, isF ? 30 : 24)) {
      const amt = 12 * skillMul(r) * dt;
      if (isF) t.hp = Math.min(fortMaxHp(), t.hp + amt * 2);
      else if (t.state) t.hp = Math.min(OUTPOST_HP, t.hp + amt * 2);
      else { t.hp = Math.min(structMaxHp(t), t.hp + amt); if (t.hp >= structMaxHp(t) - 0.5) r._tg = null; }
      r.work += dt; giveXp(r, dt * 0.5);
      if (Math.random() < dt * 4) addFx('spark', tx + rand(-10, 10), ty - 20, 4, '#ffd27a');
    }
  },
  gatherer(r, h, dt) {
    // 떨어진 고철 회수
    let pk = null, pd = 240 * 240;
    for (const p of G.pickups) if (p.k === 'scrap' && !p.mag) { const d = d2(p.x, p.y, r._x, r._y); if (d < pd && d2(p.x, p.y, h.x, h.y) < 600 * 600) { pd = d; pk = p; } }
    r.state = 'work';
    if (pk) { if (moveTo(r, pk.x, pk.y, dt, 14)) { S.scrap += pk.v; G.pickups.splice(G.pickups.indexOf(pk), 1); addText(r._x, r._y - 18, '+' + Math.round(pk.v), '#ffd36a', 0.7); giveXp(r, 1); } r.work += dt; return; }
    wander(r, h, dt, 420);
    r._g = (r._g || 0) + dt; r.work += dt;
    if (r._g >= 8) { r._g = 0; const v = 1.5 * skillMul(r); S.scrap += v; addText(r._x, r._y - 18, '+' + v.toFixed(1), '#c8913a', 0.65); giveXp(r, 3); }
  },
  guard(r, h, dt) {
    const e = nearestEnemy(r._x, r._y, 320, x => !x.under);
    if (e) {
      r.state = 'work'; r._face = Math.atan2(e.y - r._y, e.x - r._x);
      if (d2(e.x, e.y, r._x, r._y) > 220 * 220 && d2(r._x, r._y, h.x, h.y) < 500 * 500) moveTo(r, e.x, e.y, dt, 200);
      if (r._cd <= 0) {
        r._cd = 0.75; const a = r._face;
        proj({ kind: 'bullet', x: r._x + Math.cos(a) * 10, y: r._y + Math.sin(a) * 10, vx: Math.cos(a) * 950, vy: Math.sin(a) * 950, r: 4, dmg: 11 * skillMul(r), elem: 'phys', src: 's', life: 0.4 });
        SFX.play('shot', { x: r._x, y: r._y }); giveXp(r, 0.6); r.work += 0.4;
      }
      return;
    }
    r.state = 'idle';
    // 순찰
    r._pa = (r._pa ?? rand(0, TAU)) + dt * 0.25;
    moveTo(r, h.x + Math.cos(r._pa) * 240, h.y - 40 + Math.sin(r._pa) * 170, dt, 12, 0.55);
    r.work += dt * 0.3;
  },
  medic(r, h, dt) {
    const P = S.player;
    const hurt = S.colony.residents.some(x => x.home === r.home && (x.state === 'injured' || x.state === 'healing'));
    r.state = hurt ? 'work' : 'idle';
    if (!P._down && P.hp < G.ps.maxhp && d2(P.x, P.y, h.x, h.y) < 500 * 500) {
      r.state = 'work';
      if (moveTo(r, P.x - 26, P.y + 14, dt, 40)) { P.hp = Math.min(G.ps.maxhp, P.hp + 5 * skillMul(r) * dt); giveXp(r, dt * 0.4); if (Math.random() < dt * 3) addFx('ring', P.x, P.y, 20, '#9fffb0'); }
      r.work += dt; return;
    }
    wander(r, h, dt, 120);
    if (hurt) { r.work += dt; giveXp(r, dt * 0.3); }
  },
  scout(r, h, dt) { r.state = 'idle'; wander(r, h, dt, 200); },
};

// ---------- 그리기 ----------
function drawResidents(c, v) {
  for (const r of S.colony.residents) {
    if (r.state === 'expedition' || r._x === undefined) continue;
    if (G.dg && !r.escort && !(r.comp && r.state !== 'injured' && r.state !== 'healing')) continue;
    if (r._x < v.x0 - 30 || r._x > v.x1 + 30 || r._y < v.y0 - 30 || r._y > v.y1 + 30) continue;
    const x = r._x, y = r._y, col = JOBS[r.job].col, hurt = r.state === 'injured' || r.state === 'healing';
    if (r._face === undefined) r._face = Math.PI / 2;
    drawResident(c, r, x, y, r._face, !!r._mv, HUMAN.res[r.job] ? r.job : 'civ', hurt ? 0.75 : 0);
    // 직업 표식 (작은 색 점) · 특수 인물 이름
    c.fillStyle = col; c.strokeStyle = '#000'; c.lineWidth = 1; c.beginPath(); c.arc(x, y - 14, 2.2, 0, TAU); c.fill(); c.stroke();
    if (r.comp && !hurt) { c.strokeStyle = 'rgba(127,224,255,0.75)'; c.lineWidth = 1.5; c.beginPath(); c.ellipse(x, y + 4, 13, 7, 0, 0, TAU); c.stroke(); const mh = compMaxHp(r); if (r.hp < mh) { c.fillStyle = '#000'; c.fillRect(x - 12, y + 13, 24, 3); c.fillStyle = '#7cd67c'; c.fillRect(x - 12, y + 13, 24 * r.hp / mh, 3); } }
    if (r.escort) { c.strokeStyle = 'rgba(255,211,106,0.8)'; c.lineWidth = 1.5; c.setLineDash([4, 3]); c.beginPath(); c.ellipse(x, y + 4, 13, 7, 0, 0, TAU); c.stroke(); c.setLineDash([]); }
    if (r.special || r.comp || r.escort) { c.font = 'bold 10px "Noto Sans KR",sans-serif'; c.textAlign = 'center'; c.lineWidth = 3; c.strokeStyle = 'rgba(0,0,0,0.8)'; c.strokeText(r.name, x, y - 19); c.fillStyle = col; c.fillText(r.name, x, y - 19); }
    if (hurt) { c.fillStyle = '#fff'; c.fillRect(x + 6, y - 20, 8, 8); c.fillStyle = '#e0303a'; c.fillRect(x + 9, y - 19, 2, 6); c.fillRect(x + 7, y - 17, 6, 2); }
    else if (r.state === 'rest') { c.fillStyle = '#9fd8ff'; c.font = 'bold 9px sans-serif'; c.textAlign = 'center'; c.fillText('z', x + 8, y - 16 - Math.sin(G.t * 3) * 2); }
  }
}
