'use strict';
// ============================================================
// 탈것 내부 공간 (2026-12) — 열차 객차 · 여객선 · 잠수함 선내를 직접 걸어 다니며 대화 · 작업
//  · 열차: 전망 객차(승객 · 좌석) — 식당칸(요리사: 식사 · 회복) — 화물 · 정비칸(차장: 노선 정보, 작업대: 장비 수리 · 무기고)
//  · 열차 작업칸 · 오락칸, 여객선(갑판 · 라운지 · 식당 · 작업실 · 조타실): 강화 · 생산 · 놀이는 cabplay.js
//  · 잠수함: 기관실(선체 응급 수리 · 배터리 충전 · 산소 재순환) — 선원실(동료 대화 · 화물칸) — 조종실(소나 · 항법 · 조종석 복귀)
//  · 창 · 둥근 창으로 바깥(실제 세계 화면)이 보인다: 열차는 계속 노선을 달리고, 잠수함은 그 자리에 멈춰 떠 있다
//  · 대화 내용은 실제 상태에서 나온다(노선 운행 상태 · 도시 상태 · 남은 산소 · 가장 가까운 미발견 해저 지점 방위 등)
//  · 저장하지 않는 일시 상태(G.cab). 승객 소포 의뢰만 S.civ.parcel 에 저장 (하차 역에서 완료)
// ============================================================
const CAB_SPD = 260;
const CAB_TRAIN_CARS = [['view', '전망 객차'], ['dine', '식당칸'], ['work', '작업칸'], ['play', '오락칸'], ['cargo', '화물 · 정비칸']].map(([k, name], i) => ({ k, name, x0: i * 880, x1: i * 880 + 820 }));
function cabLayout(kind) {
  const L = { kind, walk: [], solid: [], objs: [], npcs: [], wins: [], W: 0, H: 260 };
  if (kind === 'train') {
    const CC = CAB_TRAIN_CARS, [c0, c1, c2, c3, c4] = CC, last = CC.length - 1;
    L.W = CC[last].x1;
    for (const [i, c] of CC.entries()) {
      L.walk.push([c.x0 + 12, 12, c.x1 - 12, 248]);
      if (i < last) L.walk.push([c.x1 - 14, 104, CC[i + 1].x0 + 14, 156]);
      for (let x = c.x0 + 40; x < c.x1 - 60; x += 120) { L.wins.push([x, -26, 80, 22]); L.wins.push([x, 264, 80, 22]); }
    }
    for (let x = c0.x0 + 70; x < c0.x1 - 90; x += 115) { L.solid.push([x, 12, 74, 58, 'seat']); L.solid.push([x, 190, 74, 58, 'seat']); }
    L.solid.push([c1.x0 + 40, 12, 320, 62, 'counter']);
    for (const x of [c1.x0 + 440, c1.x0 + 620]) { L.solid.push([x, 184, 100, 64, 'table']); L.solid.push([x, 12, 100, 60, 'table']); }
    // 작업칸: 정밀 조율대 · 이동 작업대 / 오락칸: 사격 연습대 · 카드 탁자
    L.solid.push([c2.x0 + 80, 12, 240, 58, 'bench'], [c2.x0 + 470, 12, 260, 62, 'lathe'], [c2.x0 + 120, 192, 150, 56, 'crate'], [c2.x0 + 540, 192, 180, 56, 'crate']);
    L.solid.push([c3.x0 + 60, 12, 260, 40, 'range'], [c3.x0 + 470, 84, 110, 84, 'cards'], [c3.x0 + 690, 12, 100, 58, 'seat'], [c3.x0 + 690, 190, 100, 58, 'seat']);
    L.solid.push([c4.x0 + 30, 12, 130, 86, 'crate']); L.solid.push([c4.x0 + 30, 162, 130, 86, 'crate']); L.solid.push([c4.x0 + 700, 12, 90, 86, 'boiler']); L.solid.push([c4.x0 + 640, 178, 150, 70, 'crate']);
    L.solid.push([c4.x0 + 290, 12, 240, 58, 'bench']);
    L.objs.push({ id: 'exit', x: c0.x0 + 34, y: 130, r: 70, kind: 'door' }, { id: 'seat', x: c0.x0 + 300, y: 130, r: 80 }, { id: 'cook', x: c1.x0 + 200, y: 100, r: 80 });
    L.objs.push({ id: 'tune', x: c2.x0 + 200, y: 96, r: 90 }, { id: 'prod', x: c2.x0 + 600, y: 100, r: 90 }, { id: 'range', x: c3.x0 + 190, y: 80, r: 90 }, { id: 'cards', x: c3.x0 + 525, y: 190, r: 90 });
    L.objs.push({ id: 'bench', x: c4.x0 + 410, y: 96, r: 90 }, { id: 'conductor', x: c4.x0 + 590, y: 160, r: 70 }, { id: 'boiler', x: c4.x0 + 740, y: 126, r: 80 });
    L.npcs.push({ id: 'cook', x: c1.x0 + 200, y: 92, face: Math.PI / 2, st: 'merchant' }, { id: 'conductor', x: c4.x0 + 590, y: 150, face: Math.PI, st: 'guard' }, { id: 'dealer', x: c3.x0 + 525, y: 62, face: Math.PI / 2, st: 'civ' });
    for (let k = 0; k < 3; k++) { const x = c0.x0 + 107 + k * 230, top = k % 2 === 0; L.npcs.push({ id: 'pax' + k, x, y: top ? 48 : 214, face: top ? Math.PI / 2 : -Math.PI / 2, st: ['civ', 'researcher', 'gatherer'][k], seat: 1 }); L.objs.push({ id: 'pax' + k, x, y: top ? 92 : 170, r: 70 }); }
    L.start = { x: c0.x0 + 90, y: 130 };
  } else if (kind === 'ship') { // 여객선: 후미 갑판(낚시 · 난간) — 라운지 — 식당 · 작업실 — 조타실
    L.W = 2300; L.H = 280;
    L.walk.push([24, 24, 520, 256], [506, 112, 560, 168], [546, 16, 1190, 264], [1176, 112, 1230, 168], [1216, 16, 1860, 264], [1846, 112, 1900, 168], [1886, 40, 2230, 240]);
    for (const x of [600, 760, 920, 1080, 1270, 1430, 1590, 1750]) { L.wins.push([x, -22, 0, 22, 'port']); L.wins.push([x, 280, 0, 22, 'port']); }
    for (const x of [580, 700]) { L.solid.push([x, 16, 84, 58, 'seat']); L.solid.push([x, 206, 84, 58, 'seat']); }
    L.solid.push([60, 40, 90, 60, 'crate'], [330, 190, 110, 56, 'crate'], [870, 90, 120, 90, 'cards'], [1060, 16, 110, 60, 'table'], [1060, 204, 110, 60, 'table']);
    L.solid.push([1250, 16, 240, 60, 'counter'], [1600, 16, 220, 58, 'bench'], [1400, 206, 240, 58, 'lathe'], [2130, 104, 70, 72, 'helm'], [1960, 40, 130, 40, 'chart']);
    L.objs.push({ id: 'exit', x: 470, y: 60, r: 60 }, { id: 'fish', x: 60, y: 160, r: 90 }, { id: 'seat', x: 680, y: 140, r: 70 }, { id: 'cards', x: 930, y: 204, r: 80 }, { id: 'cook', x: 1370, y: 104, r: 80 }, { id: 'tune', x: 1710, y: 100, r: 90 }, { id: 'prod', x: 1520, y: 180, r: 80 }, { id: 'captain', x: 2080, y: 140, r: 90 });
    L.npcs.push({ id: 'cook', x: 1370, y: 94, face: Math.PI / 2, st: 'merchant' }, { id: 'captain', x: 2100, y: 140, face: 0, st: 'guard' }, { id: 'dealer', x: 930, y: 66, face: Math.PI / 2, st: 'civ' });
    for (let k = 0; k < 2; k++) { L.npcs.push({ id: 'pax' + k, x: 622 + k * 120, y: k ? 232 : 48, face: k ? -Math.PI / 2 : Math.PI / 2, st: ['civ', 'gatherer'][k], seat: 1 }); L.objs.push({ id: 'pax' + k, x: 622 + k * 120, y: k ? 186 : 96, r: 55 }); }
    L.start = { x: 430, y: 130 };
  } else {
    L.W = 1600; L.H = 240;
    L.walk.push([40, 28, 1560, 212]);
    L.solid.push([414, 0, 14, 92], [414, 148, 14, 92], [1094, 0, 14, 92], [1094, 148, 14, 92]); // 격벽 (문 틈 y 92~148)
    L.solid.push([70, 70, 150, 100, 'engine']);
    L.solid.push([470, 28, 200, 48, 'bunk'], [720, 28, 200, 48, 'bunk'], [470, 172, 420, 40, 'rack']);
    L.solid.push([1190, 28, 160, 40, 'sonar'], [1470, 84, 70, 72, 'helm'], [1240, 168, 150, 44, 'chart']);
    for (const x of [520, 780, 980, 1230, 1400]) { L.wins.push([x, -22, 0, 22, 'port']); L.wins.push([x, 262, 0, 22, 'port']); }
    L.objs.push({ id: 'helm', x: 1440, y: 120, r: 80 }, { id: 'sonar', x: 1270, y: 100, r: 80 }, { id: 'chart', x: 1315, y: 150, r: 70 },
      { id: 'hull', x: 250, y: 60, r: 80 }, { id: 'battery', x: 250, y: 190, r: 80 }, { id: 'o2', x: 120, y: 196, r: 70 }, { id: 'rack', x: 680, y: 160, r: 90 });
    const crew = (typeof compActive === 'function' ? compActive() : []).slice(0, 2);
    crew.forEach((r, k) => { L.npcs.push({ id: 'crew' + k, x: 560 + k * 300, y: 120, face: k ? Math.PI : 0, st: HUMAN.res[r.job] ? r.job : 'civ', rid: r.id, name: r.name, crew: r }); L.objs.push({ id: 'crew' + k, x: 560 + k * 300, y: 120, r: 70 }); });
    L.start = { x: 1380, y: 120 };
  }
  return L;
}
// ---------- 들어가기 · 나오기 ----------
function cabEnter(kind) {
  if (G.cab) return;
  const P = S.player, threat = kind === 'sub' && G.enemies.some(e => !e.dead && d2(e.x, e.y, P.x, P.y) < 700 * 700);
  if (threat) return notify('근처에 적이 있다 — 지금은 안으로 들어갈 수 없다.', 'warn');
  const L = cabLayout(kind);
  G.cab = { kind, L, x: L.start.x, y: L.start.y, face: 0, mv: false, hp0: P.hp, bubble: null, talk: {}, used: {} };
  G.firing = false; SFX.play('ui');
  notify(kind !== 'sub' ? `${kind === 'ship' ? '선실' : '객차'} 안 — WASD 이동 · [F] 대화 · 작업 · 놀이 · [Enter] 도착까지 건너뛰기 · [Esc] 밖으로` : '잠수함 선내 — 잠수함은 그 자리에 멈춰 떠 있다 · [Esc] 조종석으로', 'info');
}
function cabLeave(why) { if (!G.cab) return; G.cab = null; if (why) notify(why, 'warn'); }
function cabOk(x, y, r) {
  const L = G.cab.L; let inW = false;
  for (const w of L.walk) if (x - r >= w[0] && x + r <= w[2] && y - r >= w[1] && y + r <= w[3]) { inW = true; break; }
  if (!inW) { // 통로 경계: 중심만 통로 안이면 허용 (객차 연결부)
    for (const w of L.walk) if (x >= w[0] && x <= w[2] && y >= w[1] && y <= w[3]) { inW = true; break; }
    if (!inW) return false;
  }
  for (const s of L.solid) if (x + r > s[0] && x - r < s[0] + s[2] && y + r > s[1] && y - r < s[1] + s[3]) return false;
  return true;
}
// updatePlayer 에서 호출: 이동 입력을 객실 안 이동으로 쓴다
function cabMove(mx, my, dt) {
  const C = G.cab; if (G.cabGame) { C.mv = false; return; } C.mv = Math.hypot(mx, my) > 0.1; if (!C.mv) return;
  C.face = Math.atan2(my, mx);
  const nx = C.x + mx * CAB_SPD * dt, ny = C.y + my * CAB_SPD * dt;
  if (cabOk(nx, ny, 14)) { C.x = nx; C.y = ny; } else if (cabOk(nx, C.y, 14)) C.x = nx; else if (cabOk(C.x, ny, 14)) C.y = ny;
}
function cabTick(dt) {
  const C = G.cab; if (!C) return;
  const P = S.player;
  if (C.kind === 'train' && (!G.ride || G.ride.sea)) return cabLeave();
  if (C.kind === 'ship' && !(G.ride && G.ride.sea)) return cabLeave();
  if (C.kind === 'sub' && !(G.dive && G.dive.mode === 'sub')) return cabLeave();
  if (P.hp < C.hp0 - 0.5) return cabLeave(C.kind !== 'sub' ? '공격받았다 — 밖으로 나왔다' : '선체 충격 — 조종석으로 복귀했다');
  C.hp0 = Math.max(C.hp0, P.hp);
  if (C.kind === 'sub' && G.enemies.some(e => !e.dead && d2(e.x, e.y, P.x, P.y) < 520 * 520)) return cabLeave('접근 경보 — 조종석으로 복귀했다'); // 달리는 열차에는 적이 따라붙지 못한다 (피격 시에만 나온다)
  if (C.bubble) { C.bubble.t -= dt; if (C.bubble.t <= 0) C.bubble = null; }
}
function cabSay(npc, text, t) { G.cab.bubble = { npc, text, t: t || 5 }; }
// ---------- 대화 내용 (실제 상태에서) ----------
function cabTrainInfo() {
  const t = civRideVehicle(); if (!t) return null;
  const L = t.line, bad = ATLAS.RAILS.filter(R => S.civ.rail[R.id].st !== 'ok');
  return { t, L, bad };
}
function cabConductorLines() {
  const I = cabTrainInfo(); if (!I) return ['…'];
  const { t, L, bad } = I, out = [];
  out.push(t.stop >= 0 ? `${L.stops[t.stop].name}에 정차 중입니다. ${Math.ceil(t.wait)}초 뒤 출발.` : `다음 역은 ${L.stops[t.next].name}. 약 ${Math.ceil(t.eta)}초 남았습니다.`);
  out.push(`${L.name}은(는) ${L.stops.map(s => s.name).join(' — ')} 구간을 오갑니다. 총연장 약 ${Math.round(L.len / 1000)}km.`);
  const cities = L.stops.map(s => ATLAS.CT[s.id]).filter(Boolean);
  if (cities.length) out.push('노선 위 도시 상황: ' + cities.map(c => `${c.name} 「${CIV_ST_NAME[civCity(c.id).st]}」`).join(', ') + '.');
  out.push(bad.length ? `전 노선 중 ${bad.length}곳이 멈췄거나 손상됐습니다: ${bad.slice(0, 3).map(R => `${R.name}(${S.civ.rail[R.id].st === 'halted' ? '운행 중지' : '손상'})`).join(', ')}${bad.length > 3 ? ' 외' : ''}.` : '오늘은 모든 노선이 정상 운행 중입니다.');
  return out;
}
function cabCaptainLines() {
  const t = civRideVehicle(), P = S.player; if (!t) return ['…']; const W = t.line, R = G.ride, out = [];
  out.push(`${W.stops[t.next].name}까지 약 ${Math.ceil(t.eta)}초. ${R.storm > 0 ? `폭풍 때문에 느립니다 — ${Math.ceil(R.storm)}초쯤 더 갑니다.` : '바다는 잔잔한 편입니다.'}`);
  out.push(`지금 수심은 약 ${Math.round(ATLAS.depth(P.x, P.y))}m. ${ATLAS.depth(P.x, P.y) > 800 ? '깊은 바다에선 비행 군락이 더 많이 붙습니다.' : '여긴 얕아서 안전한 편이죠.'}`);
  const c = ATLAS.CT[W.stops[t.next].id]; if (c) { const q = civCity(c.id); out.push(`${c.name}은(는) 지금 「${CIV_ST_NAME[q.st]}」 상태라고 합니다. 보급 ${Math.round(q.sup)}, 치안 ${Math.round(q.sec)}.`); }
  out.push(`이 배는 ${W.name}을 다닙니다: ${W.stops.map(s => s.name).join(' — ')}.`); return out;
}
function cabPaxLines(k) {
  const I = cabTrainInfo(), out = [];
  const pool = ATLAS.CITIES.filter(c => civCity(c.id).known);
  const c = pool.length ? pool[(k * 7 + Math.floor(S.time / 120)) % pool.length] : null;
  if (c) { const q = civCity(c.id); out.push(`${c.name} 얘기 들었어요? 보급 ${Math.round(q.sup)}, 치안 ${Math.round(q.sec)} — 「${CIV_ST_NAME[q.st]}」 상태래요.`); }
  const dmg = ATLAS.RAILS.find(R => S.civ.rail[R.id].st === 'damaged');
  if (dmg) out.push(`${dmg.name} 파손 구간 아세요? ${S.civ.rail[dmg.id].why}. 고철 120 · 합금 2 정도면 고칠 수 있다던데.`);
  if (I) out.push(`${I.L.name}은 처음 타 봐요. ${I.L.stops[I.L.stops.length - 1].name}까지 가요.`);
  out.push(['창밖 좀 보세요. 저 너머가 다 군락 땅이었대요.', '열차가 다시 다니니까 좀 살 것 같아요.', '요새 지휘관이시죠? 소문 많이 들었어요.'][k % 3]);
  return out;
}
function cabCrewLines(n) {
  const V = G.dive, P = S.player, out = [];
  if (!V) return ['…'];
  out.push(`현재 수심 ${Math.round(V.d || 0)}m · 산소 ${Math.ceil(V.o2)}초 · 동력 ${Math.round(V.pw)} · 선체 ${Math.round(V.hull)}/${Math.round(V.hullm)}.`);
  let best = null; for (const sid of DEEP_SITE_IDS) { const s = ATLAS.SITES[sid]; if (S.deep.found[sid]) continue; const d = Math.hypot(s.x - P.x, s.y - P.y); if (!best || d < best.d) best = { s, d }; }
  if (best) { const a = Math.atan2(best.s.y - P.y, best.s.x - P.x), dir = ['동', '남동', '남', '남서', '서', '북서', '북', '북동'][((Math.round(a / (Math.PI / 4)) % 8) + 8) % 8]; out.push(`아직 못 찾은 해저 지점이 ${dir}쪽 약 ${Math.round(best.d / 1000)}km 거리에 있는 것 같아요. 소나를 한번 쳐 보죠.`); }
  else out.push('알려진 해저 지점은 전부 찾았어요.');
  out.push(V.cargo.length ? `화물칸에 인양물 ${V.cargo.length}개. 부두나 해저 기지에 내리면 정리할게요.` : '화물칸은 아직 비어 있어요.');
  if (n && n.name) out.push(`${n.name}: 여기 있으니까 좀 진정되네요. 밖은 너무 조용해요.`);
  return out;
}
function cabTalk(id, lines) {
  const C = G.cab, k = C.talk[id] || 0, npc = C.L.npcs.find(n => n.id === id) || null;
  const s = lines[k % lines.length]; C.talk[id] = k + 1;
  cabSay(npc, s); logEvent(`${npc && npc.name ? npc.name : id === 'conductor' ? '차장' : id === 'captain' ? '선장' : id === 'cook' ? '요리사' : id.startsWith('crew') ? '선원' : '승객'}: ${s}`, 'info');
}
// ---------- 상호작용 ----------
function cabInteract() {
  const C = G.cab; if (!C) return null;
  let best = null, bd = 1e12; const P = S.player;
  const cand = (o, label, act, hold) => { const dd = d2(o.x, o.y, C.x, C.y); if (dd < o.r * o.r && dd < bd) { bd = dd; best = { x: P.x, y: P.y, label, act, hold }; } };
  for (const o of C.L.objs) {
    if (C.kind !== 'sub') {
      if (o.id === 'exit') cand(o, C.kind === 'ship' ? (G.ride && G.ride.rescue ? '[F] 밖으로 — 구명정 구조!' : '[F] 뱃머리로 나가기') : '[F] 객차 밖으로 (전망 자리)', () => cabLeave());
      else if (o.id === 'seat') cand(o, '[F] 앉아서 쉬기 — 도착까지 건너뛰기', () => civSkip());
      else if (o.id === 'tune') cand(o, '[F] 정밀 조율대 — 총기 · 방어구 강화', () => openPanel('cab', { f: 'tune' }));
      else if (o.id === 'prod') cand(o, `[F] 이동 작업대 — 탄약 · 소모품 생산${(S.civ.prod || []).length ? ` (진행 중 ${S.civ.prod.length})` : ''}`, () => openPanel('cab', { f: 'prod' }));
      else if (o.id === 'range') cand(o, '[F] 사격 연습대', () => cabGameStart('range'));
      else if (o.id === 'cards') cand(o, '[F] 카드 짝 맞추기', () => cabGameStart('cards'));
      else if (o.id === 'fish') cand(o, `[F] 갑판 낚시 (${cabUsed().fish || 0}/3)`, () => cabGameStart('fish'));
      else if (o.id === 'boiler') cand(o, G.ride && G.ride.boost ? '보일러 — 이번 구간은 이미 최고 속도' : '[F] 화부 일 돕기 — 성공하면 열차 속도 +35%', () => { if (!(G.ride && G.ride.boost)) cabGameStart('boiler'); });
      else if (o.id === 'captain') cand(o, '[F] 선장과 이야기 (항로 · 바다 상황)', () => cabTalk('captain', cabCaptainLines()));
      else if (o.id === 'cook') cand(o, '[F] 요리사 — 식당칸 메뉴', () => openPanel('cab', { f: 'cook' }));
      else if (o.id === 'bench') cand(o, '[F] 정비 작업대 — 장비 수리 · 무기고', () => openPanel('cab', { f: 'bench' }));
      else if (o.id === 'conductor') cand(o, '[F] 차장과 이야기 (노선 정보)', () => cabTalk('conductor', cabConductorLines()));
      else if (o.id.startsWith('pax')) cand(o, '[F] 승객과 이야기', () => cabPaxTalk(o.id));
    } else {
      if (o.id === 'helm') cand(o, '[F] 조종석 — 조종으로 돌아가기', () => cabLeave());
      else if (o.id === 'sonar') cand(o, '[F] 소나 콘솔 — 핑 (동력 6)', () => diveSonarPing());
      else if (o.id === 'chart') cand(o, '[F] 항법 탁자 — 해도 확인', () => cabTalk('chart', cabCrewLines(null).slice(1, 2)));
      else if (o.id === 'hull' || o.id === 'battery' || o.id === 'o2' || o.id === 'rack') cand(o, `[F] ${o.id === 'hull' ? '선체 응급 수리' : o.id === 'battery' ? '배터리 충전' : o.id === 'o2' ? '산소 재순환기 정비' : '화물칸 확인'}`, () => openPanel('cab', { f: 'sub' }));
      else if (o.id.startsWith('crew')) { const n = C.L.npcs.find(q => q.id === o.id); cand(o, `[F] ${n ? n.name : '선원'}와(과) 이야기`, () => cabTalk(o.id, cabCrewLines(n))); }
    }
  }
  return best;
}
// 승객: 대화 + 가끔 소포 의뢰 (이 노선의 다른 역에 내리면 완료)
function cabPaxTalk(id) {
  const C = G.cab, I = cabTrainInfo();
  if (I && !S.civ.parcel && !C.used['req' + id] && (C.talk[id] || 0) >= 1) {
    C.used['req' + id] = 1;
    const cand = I.L.stops.filter((s, k) => k !== (I.t.stop >= 0 ? I.t.stop : -1));
    const to = cand[(Math.floor(S.time) + id.charCodeAt(3)) % cand.length], rew = 60 + Math.round(I.L.len / 8000);
    S.civ.parcel = { to: to.id, toName: to.name, line: I.L.name, rew };
    const npc = C.L.npcs.find(n => n.id === id); cabSay(npc, `부탁 하나만요. 이 소포를 ${to.name}에 전해 주실래요? 사례로 고철 ${rew} 드릴게요.`, 6);
    logEvent(`소포 의뢰: ${to.name}에서 내리면 전달 — 고철 ${rew}`, 'info'); saveGame(true); return;
  }
  cabTalk(id, cabPaxLines(+id.slice(3)));
}
function cabParcelCheck(stopId) {
  const p = S.civ && S.civ.parcel; if (!p || p.to !== stopId) return;
  S.scrap += p.rew; S.civ.parcel = null; logEvent(`소포 전달 완료 (${p.toName}) — 고철 +${p.rew}`, 'good'); notify(`소포 전달 — 고철 +${p.rew}`, 'good');
}
// ---------- 패널 ----------
const CAB_MEAL = [{ id: 'meal', name: '든든한 식사', cost: 25, desc: '지휘관 체력 전부 회복 · 함께 탄 부상 동료 회복' }, { id: 'coffee', name: '진한 커피', cost: 10, desc: '내린 뒤 90초 동안 이동 속도 +20%' }];
function cabPanelHtml(d) {
  const pl = cabPlayPanel(d); if (pl) return pl;
  if (d.f === 'cook') {
    let h = '<h3>식당칸 — 요리사</h3><p class="dsc">이동하는 동안 따뜻한 음식을 판다.</p><div class="acts">';
    for (const m of CAB_MEAL) h += `<button data-act="cab:${m.id}" ${S.scrap >= m.cost ? '' : 'disabled'} title="${m.desc}">${m.name} — ${m.desc} <i>${m.cost}</i></button>`;
    return h + '</div>';
  }
  if (d.f === 'bench') {
    const I = S.inv, list = [...I.eq.w, ...(I.eq.a ? [I.eq.a] : []), ...I.bag].filter(it => it && it.dur !== undefined && typeof repairCostItem === 'function' && repairCostItem(it));
    let h = '<h3>화물 · 정비칸 — 작업대</h3><p class="dsc">달리는 열차 안의 작업대. 요새 밖이어도 여기서 장비를 고칠 수 있다(작업 시설 옆 할인 적용).</p>';
    if (!list.length) h += '<p class="dsc">고칠 장비가 없다.</p>';
    for (const it of list) { const c = repairCostItem(it); h += `<div class="row"><span style="color:${itemCol(it)}">${esc(itemName(it))} · 내구 ${Math.round(it.dur)}</span><b><button class="btn sm" data-act="cab:fix" data-v="${it.uid}" ${matOk(c) ? '' : 'disabled'}>수리 (${matTxt(c)})</button></b></div>`; }
    return h + `<div class="acts"><button data-act="cab:armory">무기고 열기 (부품 교체)</button></div>`;
  }
  if (d.f === 'sub') {
    const V = G.dive; if (!V) return '<p>잠수 중이 아니다.</p>';
    const C = G.cab || { used: {} };
    let h = `<h3>잠수함 선내 정비</h3><div class="row"><span>선체</span><b>${Math.round(V.hull)} / ${Math.round(V.hullm)}</b></div><div class="row"><span>동력</span><b>${Math.round(V.pw)} / ${Math.round(V.pwm)}</b></div><div class="row"><span>산소</span><b>${Math.ceil(V.o2)} / ${Math.round(V.o2m)}초</b></div>`;
    h += `<div class="row"><span>화물칸</span><b>${V.cargo.length ? V.cargo.map(x => esc(x.name || x.k || '인양물')).slice(0, 6).join(', ') + (V.cargo.length > 6 ? ' 외' : '') : '비어 있음'}</b></div><div class="acts">`;
    const n = k => C.used[k] || 0;
    h += `<button data-act="cab:hull" ${S.scrap >= 30 && V.hull < V.hullm && n('hull') < 2 ? '' : 'disabled'}>선체 응급 수리 +25% (이번 잠수 ${n('hull')}/2) <i>30</i></button>`;
    h += `<button data-act="cab:battery" ${(S.res.crystal || 0) >= 1 && V.pw < V.pwm && n('battery') < 2 ? '' : 'disabled'}>배터리 충전 +40% — 공명 결정 1 (${n('battery')}/2)</button>`;
    h += `<button data-act="cab:o2" ${(S.res.bio || 0) >= 1 && V.o2 < V.o2m && n('o2') < 1 ? '' : 'disabled'}>산소 재순환기 정비 +30% — 생체 시료 1 (${n('o2')}/1)</button>`;
    return h + '</div><p class="dsc">횟수 제한은 선내 예비 부품 한도다. 해저 기지 · 부두에서 완전히 보급된다.</p>';
  }
  return '';
}
function cabAct(act, v) {
  if (cabPlayAct(act, v)) return;
  const P = S.player, C = G.cab || { used: {} };
  if (act === 'meal') { if (S.scrap < 25) return; S.scrap -= 25; P.hp = G.ps.maxhp; for (const r of compActive ? compActive() : []) if (r.state === 'injured') { r.hp = 100; r.state = 'idle'; } notify('든든하게 먹었다 — 체력 회복', 'good'); SFX.play('level'); }
  else if (act === 'coffee') { if (S.scrap < 10) return; S.scrap -= 10; S.civ.coffee = 1; notify('커피 — 내린 뒤 90초 동안 이동 속도 +20%', 'good'); }
  else if (act === 'fix') { repairItem(+v); }
  else if (act === 'armory') { closePanel(); if (typeof openArmory === 'function') openArmory(); return; }
  else if (act === 'hull') { const V = G.dive; if (!V || S.scrap < 30 || (C.used.hull || 0) >= 2) return; S.scrap -= 30; V.hull = Math.min(V.hullm, V.hull + V.hullm * 0.25); C.used.hull = (C.used.hull || 0) + 1; notify('선체 응급 수리 완료', 'good'); SFX.play('build'); }
  else if (act === 'battery') { const V = G.dive; if (!V || (S.res.crystal || 0) < 1 || (C.used.battery || 0) >= 2) return; S.res.crystal -= 1; V.pw = Math.min(V.pwm, V.pw + V.pwm * 0.4); C.used.battery = (C.used.battery || 0) + 1; notify('배터리 충전 +40%', 'good'); }
  else if (act === 'o2') { const V = G.dive; if (!V || (S.res.bio || 0) < 1 || (C.used.o2 || 0) >= 1) return; S.res.bio -= 1; V.o2 = Math.min(V.o2m, V.o2 + V.o2m * 0.3); C.used.o2 = 1; notify('산소 재순환기 정비 +30%', 'good'); }
  saveGame(true); renderPanel();
}
// 작업대 근처: 수리 할인 · 장소 제한 해제 (craft.js nearStation 이 묻는다)
function cabBench() { const C = G.cab; if (!C || C.kind !== 'train') return null; const o = C.L.objs.find(q => q.id === 'bench'); return o && d2(o.x, o.y, C.x, C.y) < 160 * 160 ? { type: 'workshop', x: S.player.x, y: S.player.y, cab: true } : null; }
// ---------- 그리기 (화면 좌표) ----------
function cabDraw(c) {
  const C = G.cab; if (!C) return;
  const L = C.L, k = clamp(VH / 640, 0.8, 1.5), H = L.H;
  const camx = clamp(C.x, VW / 2 / k - 60, L.W - VW / 2 / k + 60), ox = VW / 2 - camx * k, oy = VH / 2 - H / 2 * k - 10;
  const S2 = (x, y) => [ox + x * k, oy + y * k];
  // 1) 바깥 어둡게 (창 구멍은 남긴다 → 실제 세계가 보인다)
  c.save(); c.beginPath(); c.rect(0, 0, VW, VH);
  for (const w of L.wins) { if (w[4] === 'port') { const [x, y] = S2(w[0], w[1] + 11); c.moveTo(x + 16 * k, y); c.arc(x, y, 16 * k, 0, TAU, true); } else { const [x, y] = S2(w[0], w[1]); c.rect(x + w[2] * k, y, -w[2] * k, w[3] * k); } }
  c.fillStyle = C.kind === 'train' ? '#1a1612' : C.kind === 'ship' ? '#10202c' : '#0c1418'; c.fill('evenodd');
  // 창 유리 · 틀
  for (const w of L.wins) {
    if (w[4] === 'port') { const [x, y] = S2(w[0], w[1] + 11); c.fillStyle = 'rgba(40,120,170,0.18)'; c.beginPath(); c.arc(x, y, 16 * k, 0, TAU); c.fill(); c.strokeStyle = '#a08a5a'; c.lineWidth = 4 * k; c.stroke(); for (let q = 0; q < 6; q++) { const a = q / 6 * TAU; c.fillStyle = '#6a5a3a'; c.beginPath(); c.arc(x + Math.cos(a) * 19 * k, y + Math.sin(a) * 19 * k, 2 * k, 0, TAU); c.fill(); } }
    else { const [x, y] = S2(w[0], w[1]); c.fillStyle = 'rgba(180,210,230,0.1)'; c.fillRect(x, y, w[2] * k, w[3] * k); c.strokeStyle = '#3a3a3a'; c.lineWidth = 3 * k; c.strokeRect(x, y, w[2] * k, w[3] * k); }
  }
  c.translate(ox, oy); c.scale(k, k);
  // 2) 바닥 · 벽
  if (C.kind === 'train') {
    for (const [i, car] of CAB_TRAIN_CARS.entries()) {
      const fl = { view: '#5a4632', dine: '#6a3a2a', work: '#46484c', play: '#2e4a3e', cargo: '#4a4440' }[car.k];
      c.fillStyle = fl; c.fillRect(car.x0, 0, car.x1 - car.x0, H);
      c.strokeStyle = 'rgba(0,0,0,0.18)'; c.lineWidth = 2; for (let x = car.x0; x < car.x1; x += car.k === 'cargo' || car.k === 'work' ? 40 : 24) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, H); c.stroke(); }
      if (car.k === 'dine') { c.fillStyle = 'rgba(255,255,255,0.05)'; for (let x = car.x0; x < car.x1; x += 40) for (let y = (x / 40 % 2) * 40; y < H; y += 80) c.fillRect(x, y, 40, 40); }
      if (car.k === 'view') { c.fillStyle = '#6a2a2a'; c.fillRect(car.x0, 96, car.x1 - car.x0, 68); c.fillStyle = '#8a3a3a'; c.fillRect(car.x0, 100, car.x1 - car.x0, 4); c.fillRect(car.x0, 156, car.x1 - car.x0, 4); } // 통로 카펫
      c.fillStyle = '#2e2a26'; c.fillRect(car.x0, -30, car.x1 - car.x0, 30); c.fillRect(car.x0, H, car.x1 - car.x0, 30); // 벽 (창은 위에서 뚫었다)
      c.fillStyle = '#c8a050'; c.fillRect(car.x0, -4, car.x1 - car.x0, 4); c.fillRect(car.x0, H, car.x1 - car.x0, 4);
      c.fillStyle = 'rgba(255,230,170,0.75)'; c.font = 'bold 15px "Noto Sans KR",sans-serif'; c.textAlign = 'center'; c.fillText(car.name, (car.x0 + car.x1) / 2, H + 22);
      if (i < CAB_TRAIN_CARS.length - 1) { const nx = CAB_TRAIN_CARS[i + 1].x0; c.fillStyle = '#3a3632'; c.fillRect(car.x1, 96, nx - car.x1, 68); c.strokeStyle = '#1a1a1a'; c.lineWidth = 3; for (let x = car.x1 + 6; x < nx; x += 10) { c.beginPath(); c.moveTo(x, 96); c.lineTo(x, 164); c.stroke(); } c.fillStyle = '#1a1612'; c.fillRect(car.x1, 0, nx - car.x1, 96); c.fillRect(car.x1, 164, nx - car.x1, H - 164); }
    }
    // 실내등 (흔들림 — 열차가 달리면)
    const t = civRideVehicle(), mv = t && t.stop < 0;
    c.globalCompositeOperation = 'lighter'; for (let x = 120; x < L.W; x += 240) glow(c, x + (mv ? Math.sin(G.t * 3 + x) * 3 : 0), H / 2, 150, 'rgba(255,220,160,0.07)'); c.globalCompositeOperation = 'source-over';
  } else if (C.kind === 'ship') {
    c.fillStyle = '#e4e8ec'; c.beginPath(); c.moveTo(0, -26); c.lineTo(1960, -26); c.quadraticCurveTo(2260, -10, 2330, H / 2); c.quadraticCurveTo(2260, H + 10, 1960, H + 26); c.lineTo(0, H + 26); c.quadraticCurveTo(-30, H / 2, 0, -26);
    for (const w of L.wins) { c.moveTo(w[0] + 16, w[1] + 11); c.arc(w[0], w[1] + 11, 16, 0, TAU, true); } c.fill('evenodd');
    const room = (x0, x1, y0, y1, col, gap) => { c.fillStyle = col; c.fillRect(x0, y0, x1 - x0, y1 - y0); c.strokeStyle = 'rgba(0,0,0,0.16)'; c.lineWidth = 2; for (let y = y0; y <= y1; y += gap) { c.beginPath(); c.moveTo(x0, y); c.lineTo(x1, y); c.stroke(); } c.strokeStyle = '#8a96a0'; c.lineWidth = 5; c.strokeRect(x0, y0, x1 - x0, y1 - y0); };
    room(12, 534, 12, 268, '#9a7a50', 16); room(534, 1204, 4, 276, '#7a4a3a', 34); room(1204, 1874, 4, 276, '#8a8478', 34); room(1874, 2244, 28, 252, '#4a5660', 28);
    c.fillStyle = '#5a3a2a'; for (const x of [524, 1194, 1864]) c.fillRect(x, 112, 20, 56); // 문
    c.fillStyle = '#2a4a6a'; c.fillRect(560, 100, 290, 80); // 라운지 양탄자
    c.strokeStyle = '#f4f4f0'; c.lineWidth = 4; for (let x = 20; x < 520; x += 40) { c.beginPath(); c.moveTo(x, 4); c.lineTo(x, 18); c.moveTo(x, 262); c.lineTo(x, 276); c.stroke(); } c.strokeRect(12, 8, 510, 264); // 갑판 난간
    c.fillStyle = '#e8a030'; for (const y of [120, 200]) { c.beginPath(); c.arc(26, y, 13, 0, TAU); c.fill(); c.fillStyle = '#f4f4f0'; c.beginPath(); c.arc(26, y, 6, 0, TAU); c.fill(); c.fillStyle = '#e8a030'; } // 구명환
    c.strokeStyle = '#6a4a2a'; c.lineWidth = 4; c.beginPath(); c.moveTo(48, 176); c.lineTo(-40, 150); c.stroke(); // 낚싯대
    c.globalCompositeOperation = 'lighter'; for (let x = 660; x < 2200; x += 260) glow(c, x + Math.sin(G.t * 1.3 + x) * 4, H / 2, 150, 'rgba(255,230,180,0.08)'); c.globalCompositeOperation = 'source-over';
    c.fillStyle = '#24343f'; c.font = 'bold 15px "Noto Sans KR",sans-serif'; c.textAlign = 'center'; c.fillText('후미 갑판', 270, H + 21); c.fillText('라운지', 860, H + 21); c.fillText('식당 · 작업실', 1530, H + 21); c.fillText('조타실', 2010, H + 14);
  } else {
    c.fillStyle = '#2a3236'; c.beginPath(); c.moveTo(60, -24); c.lineTo(1520, -24); c.quadraticCurveTo(1640, H / 2, 1520, H + 24); c.lineTo(60, H + 24); c.quadraticCurveTo(-40, H / 2, 60, -24); c.fill();
    c.fillStyle = '#3e4a50'; c.fillRect(40, 28, 1520, H - 56);
    c.strokeStyle = 'rgba(0,0,0,0.3)'; c.lineWidth = 2; for (let x = 40; x < 1560; x += 30) { c.beginPath(); c.moveTo(x, 28); c.lineTo(x, H - 28); c.stroke(); } // 철판 격자
    c.fillStyle = '#6a5a3a'; for (let x = 60; x < 1560; x += 90) { c.fillRect(x, 26, 8, 8); c.fillRect(x, H - 34, 8, 8); } // 리벳
    c.strokeStyle = '#8a6a3a'; c.lineWidth = 6; c.beginPath(); c.moveTo(40, 40); c.lineTo(1560, 40); c.moveTo(40, H - 40); c.lineTo(1560, H - 40); c.stroke(); // 배관
    const V = G.dive, alarm = V && (V.o2 < V.o2m * 0.2 || V.hull < V.hullm * 0.3);
    c.globalCompositeOperation = 'lighter'; for (let x = 200; x < 1560; x += 300) glow(c, x, H / 2, 140, alarm && (G.t * 2 | 0) % 2 ? 'rgba(255,60,40,0.12)' : 'rgba(120,200,255,0.06)'); c.globalCompositeOperation = 'source-over';
    c.fillStyle = 'rgba(200,230,255,0.7)'; c.font = 'bold 14px "Noto Sans KR",sans-serif'; c.textAlign = 'center';
    c.fillText('기관실', 210, H + 16); c.fillText('선원실 · 화물칸', 760, H + 16); c.fillText('조종실', 1340, H + 16);
  }
  // 3) 가구 · 설비
  for (const s of L.solid) cabDrawSolid(c, s, C);
  // 4) 인물
  for (const n of L.npcs) drawResident(c, { id: n.rid || n.id.charCodeAt(n.id.length - 1) * 13 }, n.x, n.y, n.face, false, n.st);
  const pp = Object.create(S.player); pp.x = C.x; pp.y = C.y; pp._moving = C.mv; pp._lastDir = C.face;
  drawPlayer(c, pp, G.t, C.face);
  // 말풍선
  if (C.bubble) {
    const b = C.bubble, bx = b.npc ? b.npc.x : C.x, by = (b.npc ? b.npc.y : C.y) - 40;
    c.font = '14px "Noto Sans KR",sans-serif'; const lines = cabWrap(c, b.text, 330), w = Math.min(360, Math.max(...lines.map(l => c.measureText(l).width)) + 20), h = lines.length * 18 + 12;
    const x0 = clamp(bx - w / 2, camx - VW / 2 / k + 10, camx + VW / 2 / k - w - 10), y0 = Math.max(-150, by - h);
    c.globalAlpha = Math.min(1, b.t * 2); c.fillStyle = 'rgba(250,246,234,0.96)'; c.fillRect(x0, y0, w, h); c.strokeStyle = '#3a3226'; c.lineWidth = 2; c.strokeRect(x0, y0, w, h);
    c.fillStyle = '#1a1612'; c.textAlign = 'left'; lines.forEach((l, q) => c.fillText(l, x0 + 10, y0 + 20 + q * 18)); c.globalAlpha = 1;
  }
  c.restore();
  // 안내
  c.fillStyle = 'rgba(10,10,10,0.7)'; c.fillRect(VW / 2 - 250, 104, 500, 24); c.fillStyle = '#e8e0c8'; c.font = '13px "Noto Sans KR",sans-serif'; c.textAlign = 'center';
  c.fillText(C.kind !== 'sub' ? `WASD 이동 · [F] 대화 · 작업 · 놀이 · [Esc] 밖으로${G.ride && G.ride.rescue ? '   ⚠ 구명정 발견 — 밖으로 나가 구조!' : ''}` : 'WASD 이동 · [F] 설비 · 대화 · [Esc] 조종석으로', VW / 2, 121);
}
function cabWrap(c, text, w) { const out = []; let line = ''; for (const ch of text) { if (c.measureText(line + ch).width > w && line) { out.push(line); line = ch; } else line += ch; } if (line) out.push(line); return out; }
function cabDrawSolid(c, s, C) {
  const [x, y, w, h, kind] = s;
  c.fillStyle = 'rgba(0,0,0,0.3)'; c.fillRect(x + 4, y + 6, w, h);
  if (kind === 'seat') { c.fillStyle = '#7a2e2e'; c.fillRect(x, y, w, h); c.fillStyle = '#9a3e3a'; c.fillRect(x + 4, y + (y < 100 ? 4 : h - 18), w - 8, 14); c.fillStyle = '#5a1e1e'; c.fillRect(x, y, 6, h); c.fillRect(x + w - 6, y, 6, h); }
  else if (kind === 'counter') { c.fillStyle = '#5a3a22'; c.fillRect(x, y, w, h); c.fillStyle = '#8a6a4a'; c.fillRect(x, y + h - 14, w, 14); c.fillStyle = '#c8c8c8'; c.fillRect(x + 20, y + 10, 50, 26); c.fillStyle = '#e0e0e0'; c.beginPath(); c.arc(x + 120, y + 26, 14, 0, TAU); c.arc(x + 170, y + 26, 14, 0, TAU); c.fill(); c.fillStyle = '#ff7a3a'; c.globalCompositeOperation = 'lighter'; glow(c, x + 45, y + 22, 26, 'rgba(255,140,60,0.35)'); c.globalCompositeOperation = 'source-over'; }
  else if (kind === 'table') { c.fillStyle = '#e8e0d0'; c.fillRect(x, y, w, h); c.fillStyle = '#c8b8a0'; c.fillRect(x, y + h - 6, w, 6); c.fillStyle = '#fff'; c.beginPath(); c.arc(x + 26, y + h / 2, 9, 0, TAU); c.arc(x + w - 26, y + h / 2, 9, 0, TAU); c.fill(); c.fillStyle = '#c84a3a'; c.fillRect(x + w / 2 - 3, y + 8, 6, 14); }
  else if (kind === 'crate') { c.fillStyle = '#7a5a34'; c.fillRect(x, y, w, h); c.strokeStyle = '#4a3418'; c.lineWidth = 4; c.strokeRect(x + 3, y + 3, w - 6, h - 6); c.beginPath(); c.moveTo(x + 3, y + 3); c.lineTo(x + w - 3, y + h - 3); c.stroke(); c.fillStyle = 'rgba(255,255,255,0.5)'; c.font = 'bold 11px monospace'; c.textAlign = 'center'; c.fillText('BZ CARGO', x + w / 2, y + h / 2 + 4); }
  else if (kind === 'bench') { c.fillStyle = '#4a4a4e'; c.fillRect(x, y, w, h); c.fillStyle = '#6a6a70'; c.fillRect(x, y + h - 10, w, 10); c.fillStyle = '#c8913a'; c.fillRect(x + 20, y + 12, 40, 10); c.fillStyle = '#9aa4ae'; c.fillRect(x + 80, y + 8, 60, 18); c.fillStyle = '#3a3a3a'; c.beginPath(); c.arc(x + 190, y + 26, 16, 0, TAU); c.fill(); c.fillStyle = '#ffd36a'; c.fillRect(x + 160, y + 6, 6, 10); }
  else if (kind === 'lathe') { c.fillStyle = '#3a4a44'; c.fillRect(x, y, w, h); c.fillStyle = '#5a7a6a'; c.fillRect(x, y + h - 10, w, 10); c.fillStyle = '#9aa4ae'; c.fillRect(x + 20, y + 16, 90, 12); c.save(); c.translate(x + 130, y + 22); c.rotate((S.civ.prod || []).length ? G.t * 8 : 0); c.fillStyle = '#c8ccd0'; for (let q = 0; q < 4; q++) { c.fillRect(-14, -3, 28, 6); c.rotate(Math.PI / 4); } c.restore(); c.fillStyle = (S.civ.prod || []).length ? '#7cffb0' : '#6a3a3a'; c.fillRect(x + w - 24, y + 10, 12, 12); c.fillStyle = '#c8913a'; for (let q = 0; q < 5; q++) c.fillRect(x + 165 + q * 9, y + 18, 5, 14); }
  else if (kind === 'range') { c.fillStyle = '#2a2a2a'; c.fillRect(x, y, w, h); for (let q = 0; q < 3; q++) { const cx = x + 45 + q * 85; for (const [r, col] of [[15, '#d8402e'], [10, '#f4f0e4'], [5, '#d8402e']]) { c.fillStyle = col; c.beginPath(); c.arc(cx, y + 20, r, 0, TAU); c.fill(); } } }
  else if (kind === 'cards') { c.fillStyle = '#2a6a4a'; c.beginPath(); c.roundRect(x, y, w, h, 18); c.fill(); c.strokeStyle = '#7a4a22'; c.lineWidth = 6; c.stroke(); for (let q = 0; q < 6; q++) { c.fillStyle = q % 2 ? '#8a2a2a' : '#f4ecd8'; c.fillRect(x + 18 + (q % 3) * 26, y + 16 + (q / 3 | 0) * 30, 18, 24); } }
  else if (kind === 'boiler') { c.fillStyle = '#3a3632'; c.fillRect(x, y, w, h); c.fillStyle = '#1a1612'; c.beginPath(); c.arc(x + w / 2, y + h / 2, 28, 0, TAU); c.fill(); c.globalCompositeOperation = 'lighter'; glow(c, x + w / 2, y + h / 2, 40 + Math.sin(G.t * 9) * 4, 'rgba(255,130,40,0.7)'); c.globalCompositeOperation = 'source-over'; c.strokeStyle = '#8a7a5a'; c.lineWidth = 4; c.beginPath(); c.arc(x + w / 2, y + h / 2, 30, 0, TAU); c.stroke(); }
  else if (kind === 'engine') { c.fillStyle = '#5a5048'; c.fillRect(x, y, w, h); c.fillStyle = '#3a342e'; for (let q = 0; q < 4; q++) c.fillRect(x + 12 + q * 34, y + 12, 24, h - 24); c.save(); c.translate(x + w - 22, y + h / 2); c.rotate(G.t * 4); c.strokeStyle = '#8a8a8a'; c.lineWidth = 4; for (let q = 0; q < 3; q++) { c.beginPath(); c.moveTo(0, 0); c.lineTo(16, 0); c.stroke(); c.rotate(TAU / 3); } c.restore(); const V = G.dive; c.fillStyle = V && V.pw < V.pwm * 0.25 ? '#ff4a3a' : '#7cffb0'; c.fillRect(x + 8, y + h - 10, 10, 6); }
  else if (kind === 'bunk') { c.fillStyle = '#4a4e52'; c.fillRect(x, y, w, h); c.fillStyle = '#6a7a8a'; c.fillRect(x + 6, y + 6, w - 40, h - 12); c.fillStyle = '#d8d4c8'; c.fillRect(x + w - 32, y + 8, 26, h - 16); }
  else if (kind === 'rack') { c.fillStyle = '#3a3e42'; c.fillRect(x, y, w, h); const V = G.dive, n = V ? V.cargo.length : 0; for (let q = 0; q < Math.min(14, n); q++) { c.fillStyle = ['#c8913a', '#9aa4ae', '#c27aff', '#9be15d'][q % 4]; c.fillRect(x + 8 + q * 29, y + 8, 22, h - 16); } }
  else if (kind === 'sonar') { c.fillStyle = '#22282c'; c.fillRect(x, y, w, h); c.fillStyle = '#0a2a1a'; c.beginPath(); c.arc(x + w / 2, y + h / 2, 17, 0, TAU); c.fill(); c.strokeStyle = '#3aff8a'; c.lineWidth = 2; c.beginPath(); c.moveTo(x + w / 2, y + h / 2); c.lineTo(x + w / 2 + Math.cos(G.t * 3) * 17, y + h / 2 + Math.sin(G.t * 3) * 17); c.stroke(); if (G.diveSonar) { c.fillStyle = '#3aff8a'; for (const hh of G.diveSonar.hits.slice(0, 8)) { const a = Math.atan2(hh.y - S.player.y, hh.x - S.player.x), r = Math.min(16, hh.d / 6000); c.fillRect(x + w / 2 + Math.cos(a) * r - 1, y + h / 2 + Math.sin(a) * r - 1, 3, 3); } } }
  else if (kind === 'helm') { c.fillStyle = '#2a3034'; c.fillRect(x, y, w, h); c.strokeStyle = '#c8a050'; c.lineWidth = 4; c.beginPath(); c.arc(x + w / 2, y + h / 2, 24, 0, TAU); c.stroke(); for (let q = 0; q < 8; q++) { const a = q / 8 * TAU + G.t * 0.2; c.beginPath(); c.moveTo(x + w / 2 + Math.cos(a) * 24, y + h / 2 + Math.sin(a) * 24); c.lineTo(x + w / 2 + Math.cos(a) * 32, y + h / 2 + Math.sin(a) * 32); c.stroke(); } }
  else if (kind === 'chart') { c.fillStyle = '#5a4a32'; c.fillRect(x, y, w, h); c.fillStyle = '#d8ccaa'; c.fillRect(x + 6, y + 6, w - 12, h - 12); c.strokeStyle = '#6a8aa0'; c.lineWidth = 1.5; for (let q = 0; q < 4; q++) { c.beginPath(); c.arc(x + w / 2 + 10, y + h / 2, 6 + q * 7, 0, TAU); c.stroke(); } c.fillStyle = '#c84a3a'; c.fillRect(x + w / 2 - 20, y + h / 2 - 2, 4, 4); }
  else { c.fillStyle = '#2a3034'; c.fillRect(x, y, w, h); }
}
