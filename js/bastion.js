'use strict';
// ============================================================
// 바스티온 대륙 이동 (W3)
//  · 장거리 행군: 경로가 길면(30k 이상) 행군 모드 — 속도 ×5, 도중 사건(매복 · 고장 · 보급 발견)
//  · 해안: 요새는 물에 들어갈 수 없다 → 바닷가에서 멈춘다. 바다는 BASTION CARRIER 로만 건넌다
//  · BASTION CARRIER: 전용 부두(아르카 항 · 중앙 자유항 · 극광시)에서 적재 → 항해 → 하역
//      요새 시설 · 체력은 그대로 유지, 항해 중 정박 효과 · 건설 · 공명 도약 불가, 습격 · 폭풍 사건
//      일반 여객선 · 화물선 · 열차에는 요새를 실을 수 없다 (civ.js 에서 탑승 대상이 아님)
//  · 정찰 차량: 요새에서 출동, 빠른 이동 · 험지(모래 · 빙판 · 늪) 둔화 없음 · 소량 화물 · 요새 정박지 탐색
//      태오가 동료면 속도 +20% · 탐색 반경 2배
// 저장: S.fortress.carrier (항해 중) · S.veh { x, y, hp, cargo, out } · S.march
// ============================================================
const MARCH_MIN = 30000, MARCH_MUL = 5, CARRIER_SPD = 2500, CARRIER_LOAD = 8;
const CARRIER_COST = { scrap: 300, alloy: 4 };
const CARRIER_PORTS = () => ATLAS.CITIES.filter(c => c.dockB);
// ---------- 장거리 경로 ----------
// 영토 그래프 경로가 너무 멀거나 상한에 걸리면 아틀라스 육상 격자(4000) 경로로 (물은 지나지 않는다)
function fortLongRoute(x0, y0, x1, y1) {
  const pts = ATLAS.gridPath(x0, y0, x1, y1, true); if (!pts || pts.length < 2) return null;
  if (pts.length === 2 && Math.hypot(x1 - x0, y1 - y0) > 8000) return null; // 육로가 없다 (다른 대륙 · 섬)
  const out = pts.map(p => ({ x: p[0], y: p[1] })); out.push({ x: x1, y: y1 });
  for (const p of out) if (ATLAS.water(p.x, p.y)) { const d = nearestDry(p.x, p.y, 3000); if (!d) return null; p.x = d.x; p.y = d.y; }
  return out;
}
function routeLen(r, x, y) { let L = 0, px = x, py = y; for (const p of r) { L += Math.hypot(p.x - px, p.y - py); px = p.x; py = p.y; } return L; }
function fortMarchMul() { const f = S.fortress; return f.march ? MARCH_MUL : 1; }
// 요새 이동 한 걸음 전: 물이면 멈춘다
function fortStepBlocked(nx, ny) {
  if (!ATLAS.water(nx, ny)) return false;
  const f = S.fortress; f.route = []; f.tx = f.ty = null; f.march = false;
  const port = CARRIER_PORTS().sort((a, b) => d2(a.x, a.y, f.x, f.y) - d2(b.x, b.y, f.x, f.y))[0];
  notify(`요새가 해안에서 멈췄다 — 바다는 바스티온 캐리어로만 건넌다 (가까운 전용 부두: ${port.name})`, 'warn');
  return true;
}
// 행군 중 사건 (60~90초마다)
function fortMarchTick(dt) {
  const f = S.fortress; if (!f.march || !f.route.length) return;
  f.mev = (f.mev ?? 70) - dt; if (f.mev > 0) return; f.mev = 60 + Math.random() * 30;
  const r = Math.random(), th = ATLAS.regionAt(f.x, f.y).th;
  if (r < 0.4) { const n = 5 + (th / 10 | 0); for (let k = 0; k < n; k++) { const a = Math.random() * TAU; spawnEnemy(k % 3 ? 'swarm' : 'brute', f.x + Math.cos(a) * 700, f.y + Math.sin(a) * 700, th, false); } notify('행군 중 매복! 군락이 요새를 덮친다', 'warn'); logEvent(`행군 중 매복 (${SECTORS[sectorAt(f.x, f.y)].name})`, 'warn'); }
  else if (r < 0.6) { f.crippled = Math.max(f.crippled, 20); notify('구동계 과열 — 20초 동안 속도 절반', 'warn'); }
  else { const n = 30 + (Math.random() * 50 | 0); S.scrap += n; logEvent(`행군 중 버려진 보급 상자 회수 — 고철 +${n}`, 'good'); }
}
// orderFortress 에서: 경로 길이로 행군 모드 결정
function fortSetMarch() { const f = S.fortress; f.march = f.route.length > 0 && routeLen(f.route, f.x, f.y) > MARCH_MIN; if (f.march) { f.mev = 70; notify('장거리 행군 모드 — 속도 ×5, 정박 효과 없음, 도중 매복 주의', 'info'); } }
// ---------- BASTION CARRIER ----------
function carrierSpot(c) { // 전용 부두: 일반 잔교 옆 해안 (요새가 서는 곳 · 캐리어가 대는 곳)
  const L = civLayout(c), a = L.board.ang, side = a + Math.PI / 2;
  const land = nearestDry(L.board.x + Math.cos(side) * 1400 - Math.cos(a) * 500, L.board.y + Math.sin(side) * 1400 - Math.sin(a) * 500, 4000) || { x: L.board.x, y: L.board.y };
  let t = 0; while (t < 8000 && !ATLAS.water(land.x + Math.cos(a) * t, land.y + Math.sin(a) * t)) t += 50;
  return { land, sea: { x: land.x + Math.cos(a) * (t + 700), y: land.y + Math.sin(a) * (t + 700) }, ang: a };
}
function carrierInteracts(cand) {
  const P = S.player, f = S.fortress;
  if (f.carrier) return;
  for (const c of CARRIER_PORTS()) {
    if (Math.abs(P.x - c.x) > c.r + 6000 || Math.abs(P.y - c.y) > c.r + 6000) continue;
    const sp = carrierSpot(c);
    cand(sp.land.x, sp.land.y, 220, `[F] ${c.name} 바스티온 전용 부두 — 캐리어`, () => openPanel('civ', { c: c.id, f: 'carrier' }));
  }
}
function carrierPanelHtml(c) {
  const f = S.fortress, sp = carrierSpot(c), near = d2(f.x, f.y, sp.land.x, sp.land.y) < 1600 * 1600 && !f.route.length;
  let h = `<h3>${c.name} — 바스티온 전용 부두</h3><p class="dsc">BASTION CARRIER: 요새 전체를 싣고 바다를 건너는 전용 운반선. 요새의 시설 · 장착 포탑 · 체력은 그대로 유지된다. 항해 중에는 정박 효과 · 건설 · 공명 도약을 쓸 수 없고, 갑판 포탑만 싸울 수 있다.</p>`;
  h += `<div class="row"><span>요새 위치</span><b>${near ? '부두에 정박 — 적재 가능' : `부두에서 ${Math.round(Math.hypot(f.x - sp.land.x, f.y - sp.land.y) / 10)}m`}</b></div>`;
  if (!near) h += `<button class="btn" data-act="civ:carrierCall" data-v="${c.id}">요새를 이 부두로 이동</button>`;
  h += `<h4>목적지 (비용: 고철 ${CARRIER_COST.scrap} · 합금 ${CARRIER_COST.alloy})</h4>`;
  for (const d of CARRIER_PORTS()) if (d !== c) {
    const L = Math.hypot(d.x - c.x, d.y - c.y);
    h += `<button class="btn" data-act="civ:carrierGo" data-v="${c.id}|${d.id}" ${near && S.scrap >= CARRIER_COST.scrap && (S.res.alloy || 0) >= CARRIER_COST.alloy ? '' : 'disabled'}>${d.name} (${ATLAS.CONT_NAME[ATLAS.contAt(d.x, d.y)] || '중앙해'}) — 직선 ${Math.round(L / 1000)}k · 약 ${Math.round(L * 1.3 / CARRIER_SPD)}초</button>`;
  }
  h += `<p class="dsc">지휘관도 캐리어에 함께 탄다. 도착하면 하역 후 요새가 전용 부두에 내린다.</p>`;
  return h;
}
function carrierStart(c, d) {
  const f = S.fortress, A = carrierSpot(c), B = carrierSpot(d);
  if (S.scrap < CARRIER_COST.scrap || (S.res.alloy || 0) < CARRIER_COST.alloy) return notify('비용이 부족하다.', 'warn');
  S.scrap -= CARRIER_COST.scrap; S.res.alloy -= CARRIER_COST.alloy;
  const mid = ATLAS.gridPath(c.dock.x, c.dock.y, d.dock.x, d.dock.y, false) || [];
  const pts = [[A.sea.x, A.sea.y], [c.dock.x, c.dock.y]].concat(mid, [[d.dock.x, d.dock.y], [B.sea.x, B.sea.y]]);
  const line = { pts, len: 0 }; for (let k = 1; k < pts.length; k++) line.len += Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]);
  f.carrier = { from: c.id, to: d.id, pts, len: line.len, s: 0, phase: 'load', t: CARRIER_LOAD, ev: 50, storm: 0, home: { x: f.x, y: f.y } };
  f.route = []; f.tx = f.ty = null; f.march = false;
  const P = S.player; G.carrierRide = true; P._iframe = 2;
  logEvent(`바스티온 캐리어 적재 시작: ${c.name} → ${d.name}`, 'info'); radio('lumen', '요새 고정 장치 결속. 적재가 끝나면 출항합니다. 항해 중에는 갑판 포탑만 운용할 수 있습니다.');
  saveGame(true);
}
function carrierLine(K) { if (!K._line) { K._line = { pts: K.pts, len: K.len }; } return K._line; }
function carrierTick(dt) {
  const f = S.fortress, K = f.carrier; if (!K) return;
  const P = S.player, L = carrierLine(K);
  if (K.phase === 'load') { K.t -= dt; const A = ATLAS.pointAt(L, 0); f.x = lerp(K.home.x, A.x, 1 - Math.max(0, K.t) / CARRIER_LOAD); f.y = lerp(K.home.y, A.y, 1 - Math.max(0, K.t) / CARRIER_LOAD); if (K.t <= 0) { K.phase = 'sail'; notify('바스티온 캐리어 출항', 'info'); } }
  else if (K.phase === 'sail') {
    K.storm = Math.max(0, K.storm - dt);
    K.s = Math.min(L.len, K.s + CARRIER_SPD * (K.storm > 0 ? 0.5 : 1) * (K.fast || 1) * dt);
    const p = ATLAS.pointAt(L, K.s); f.x = p.x; f.y = p.y; K.a = p.a;
    K.ev -= dt * (K.fast || 1); if (K.ev <= 0) { K.ev = 50 + Math.random() * 40; carrierEvent(); }
    if (K.s >= L.len) { K.phase = 'unload'; K.t = CARRIER_LOAD; notify('하역 시작', 'info'); }
  } else if (K.phase === 'unload') {
    K.t -= dt; const d = ATLAS.CITIES.find(c => c.id === K.to), B = carrierSpot(d), E = ATLAS.pointAt(L, L.len), k = 1 - Math.max(0, K.t) / CARRIER_LOAD;
    f.x = lerp(E.x, B.land.x, k); f.y = lerp(E.y, B.land.y, k);
    if (K.t <= 0) { f.x = B.land.x; f.y = B.land.y; f.carrier = null; G.carrierRide = false; P.x = f.x; P.y = f.y + FORT_HH + 60; P._lx = undefined; G.navDirty = true; navCheckWindow(); OW.t = 0; logEvent(`바스티온 캐리어 하역 완료 — 요새가 ${d.name}에 상륙했다`, 'good'); radio('lumen', `${d.name} 상륙 완료. 요새 모든 시설 정상.`); saveGame(true); return; }
  }
  if (G.carrierRide) { P.x = f.x; P.y = f.y + FORT_HH * 0.3; }
}
function carrierEvent() {
  const f = S.fortress, K = f.carrier, r = Math.random();
  if (r < 0.35) { K.storm = 30; notify('폭풍 — 캐리어 속도 절반 (30초)', 'warn'); }
  else if (r < 0.75) { const n = 5 + (Math.random() * 5 | 0); for (let k = 0; k < n; k++) { const a = Math.random() * TAU; spawnEnemy('flyer', f.x + Math.cos(a) * 600, f.y + Math.sin(a) * 600, 40, false); } notify('해상 습격! 비행 군락이 캐리어를 덮친다 — 갑판 포탑 응전', 'warn'); S.player._iframe = 0; }
  else { const n = 60 + (Math.random() * 80 | 0); S.scrap += n; logEvent(`표류 화물 인양 — 고철 +${n}`, 'good'); }
}
function carrierInteractRide(cand) {
  const K = S.fortress.carrier, P = S.player; if (!K) return;
  if (K.phase === 'sail') cand(P.x, P.y, 999, `바스티온 캐리어 항해 중 — 남은 거리 ${Math.round((K.len - K.s) / 1000)}k · [F] 빠른 진행 ${K.fast > 1 ? '끄기' : '(×3)'}`, () => { K.fast = K.fast > 1 ? 1 : 3; });
  else cand(P.x, P.y, 999, K.phase === 'load' ? `적재 중… ${Math.ceil(K.t)}초` : `하역 중… ${Math.ceil(K.t)}초`, () => { });
}
function drawCarrier(c, v) {
  const f = S.fortress, K = f.carrier; if (!K || K.phase === 'load' && K.t > CARRIER_LOAD - 0.01) return;
  const L = carrierLine(K), p = K.phase === 'load' ? ATLAS.pointAt(L, 0) : K.phase === 'unload' ? ATLAS.pointAt(L, L.len) : { x: f.x, y: f.y, a: K.a || 0 };
  if (p.x < v.x0 - 900 || p.x > v.x1 + 900 || p.y < v.y0 - 900 || p.y > v.y1 + 900) return;
  c.save(); c.translate(p.x, p.y); c.rotate(p.a || 0);
  c.strokeStyle = 'rgba(220,240,255,0.35)'; c.lineWidth = 10; c.beginPath(); c.moveTo(-430, 0); c.lineTo(-700, -110); c.moveTo(-430, 0); c.lineTo(-700, 110); c.stroke();
  c.fillStyle = 'rgba(0,0,0,0.4)'; c.fillRect(-410, -150, 840, 320);
  c.fillStyle = '#3a4048'; c.beginPath(); c.moveTo(460, 0); c.lineTo(380, -160); c.lineTo(-420, -160); c.lineTo(-420, 160); c.lineTo(380, 160); c.closePath(); c.fill(); c.strokeStyle = '#ffd36a'; c.lineWidth = 6; c.stroke();
  c.fillStyle = '#2a2e34'; c.fillRect(-380, -130, 720, 260);
  c.strokeStyle = 'rgba(255,211,106,0.5)'; c.lineWidth = 3; c.setLineDash([20, 14]); c.strokeRect(-300, -120, 560, 240); c.setLineDash([]);
  c.restore();
}
// ---------- 정찰 차량 ----------
const VEH_SPD = 2.4, VEH_HP = 600;
function vehNormalize() { S.veh = S.veh || { out: false, x: 0, y: 0, hp: VEH_HP, cargo: {} }; S.veh.up = S.veh.up || { armor: 0, gun: 0 }; G.drive = false; }
// 차량 개조: 장갑(내구도 +40%/단계) · 지붕 기관총(피해 +50%/단계 · 사거리 증가)
const VEH_UP = { armor: { name: '장갑판 보강', max: 2, cost: [120, 260], desc: '최대 내구도 +40%' }, gun: { name: '지붕 기관총 개량', max: 2, cost: [100, 240], desc: '피해 +50% · 사거리 +15%' } };
function vehMaxHp() { return VEH_HP * (1 + 0.4 * ((S.veh && S.veh.up && S.veh.up.armor) || 0)); }
function vehGunLv() { return (S.veh && S.veh.up && S.veh.up.gun) || 0; }
function vehTaeo() { return S.colony.residents.some(r => r.special === 'taeo' && r.comp); }
function vehInteracts(cand) {
  const V = S.veh, P = S.player; if (!V || !V.out || G.drive) return;
  cand(V.x, V.y, 120, `[F] 정찰 차량 탑승 (내릴 때 K)`, () => { G.drive = true; P.x = V.x; P.y = V.y; notify('정찰 차량 운전 — 빠른 이동 · 험지 둔화 없음 · [K] 하차', 'info'); });
}
function vehFortHtml() {
  const V = S.veh, ok = S.story.ch >= 1;
  let h = '<h4>정찰 차량</h4>';
  if (!ok) return h + '<p class="dsc">1장(중계 장치 복구)부터 쓸 수 있다.</p>';
  h += `<p class="dsc">요새 대체가 아닌 정찰용 — 빠른 이동(×${VEH_SPD}${vehTaeo() ? ', 태오 동승 +20%' : ''}) · 모래 · 빙판 · 늪 둔화 없음 · 소량 화물(자원 6개) · 주변 요새 정박지 탐색.</p>`;
  h += `<div class="row"><span>상태</span><b>${V.out ? '출동 중' : '격납'} · 내구도 ${Math.round(V.hp)}/${Math.round(vehMaxHp())}</b></div>`;
  h += `<div class="row"><span>무장</span><b>지붕 기관총 Lv.${vehGunLv() + 1} — 운전 중 가까운 적을 자동 사격 · 작은 적은 들이받아 쓰러뜨린다</b></div>`;
  const cg = Object.entries(V.cargo).filter(([, n]) => n > 0).map(([k, n]) => `${RES[k].name} ${n}`).join(', ');
  h += `<div class="row"><span>화물칸</span><b>${cg || '비어 있음'}</b></div><div class="acts">`;
  h += V.out ? `<button data-act="civ:vehRecall">차량 회수 (요새 격납)</button>` : `<button data-act="civ:vehOut" ${V.hp > 0 ? '' : 'disabled'}>정찰 차량 출동</button>`;
  h += `<button data-act="civ:vehUnload" ${cg ? '' : 'disabled'}>화물 내리기 (요새 창고로)</button>`;
  if (V.hp < vehMaxHp()) h += `<button data-act="civ:vehFix" ${S.scrap >= 40 ? '' : 'disabled'}>차량 수리 <i>40</i></button>`;
  h += '</div><h4>차량 개조</h4><div class="acts">';
  for (const k in VEH_UP) { const u = VEH_UP[k], lv = V.up[k] || 0; h += lv >= u.max ? `<button disabled>${u.name} 완료</button>` : `<button data-act="civ:vehUp:${k}" ${S.scrap >= u.cost[lv] ? '' : 'disabled'} title="${u.desc}">${u.name} ${lv + 1}단계 (${u.desc}) <i>${u.cost[lv]}</i></button>`; }
  return h + '</div>';
}
function vehAct(act) {
  const V = S.veh, f = S.fortress, P = S.player;
  if (act === 'vehOut') { V.out = true; V.x = f.x + FORT_HW + 140; V.y = f.y + 40; if (ATLAS.water(V.x, V.y)) { const d = nearestDry(V.x, V.y); if (d) { V.x = d.x; V.y = d.y; } } logEvent('정찰 차량 출동', 'info'); }
  else if (act === 'vehRecall') { V.out = false; if (G.drive) { G.drive = false; } }
  else if (act === 'vehUnload') { for (const k in V.cargo) { S.res[k] = (S.res[k] || 0) + V.cargo[k]; } V.cargo = {}; }
  else if (act === 'vehFix') { if (S.scrap < 40) return; S.scrap -= 40; V.hp = vehMaxHp(); }
  else if (act.startsWith('vehUp:')) { const k = act.slice(6), u = VEH_UP[k], lv = V.up[k] || 0; if (!u || lv >= u.max || S.scrap < u.cost[lv]) return; S.scrap -= u.cost[lv]; V.up[k] = lv + 1; if (k === 'armor') V.hp += VEH_HP * 0.4; notify(`${u.name} ${lv + 1}단계 완료`, 'good'); }
  saveGame(true); renderPanel();
}
function vehToggle() {
  const V = S.veh, P = S.player; if (!V) return;
  if (G.drive) { G.drive = false; V.x = P.x; V.y = P.y; P.x += 70; notify('정찰 차량에서 내렸다', 'info'); return; }
  if (V.out && d2(V.x, V.y, P.x, P.y) < 160 * 160) { G.drive = true; P.x = V.x; P.y = V.y; }
}
// 운전 중: updatePlayer 의 속도 배율 · 험지 무시 · 피해 일부를 차량이 받는다
function vehSpeedMul() { return G.drive ? VEH_SPD * (vehTaeo() ? 1.2 : 1) : 1; }
function vehTick(dt) {
  const V = S.veh; if (!V || !G.drive) return;
  const P = S.player; V.x = P.x; V.y = P.y;
  if (G.dg || G.ib || G.up) { G.drive = false; return; }
  // 자원 줍기: 운전 중 폐허 탐색으로 얻은 자원 일부는 화물칸에 (소량 화물)
  G.vehScanT = (G.vehScanT || 0) - dt;
  const mv = P._moving; if (mv) G.vehOdo = (G.vehOdo || 0) + dt * 60;
  // 지붕 기관총: 가까운 적 자동 사격 (지상 · 공중 모두)
  const lv = vehGunLv(), R = 460 * (1 + lv * 0.15);
  G.vehGunCd = (G.vehGunCd || 0) - dt;
  const tg = nearestEnemy(P.x, P.y, R, e => !e.dead && !e.under && e.type !== 'nest');
  if (tg) {
    const a = Math.atan2(tg.y - P.y, tg.x - P.x); G.vehGunA = G.vehGunA === undefined ? a : G.vehGunA + clamp(angDiff(G.vehGunA, a), -8 * dt, 8 * dt);
    if (G.vehGunCd <= 0 && Math.abs(angDiff(G.vehGunA, a)) < 0.25) {
      G.vehGunCd = 0.2; const mx = P.x + Math.cos(G.vehGunA) * 30, my = P.y + Math.sin(G.vehGunA) * 30;
      hurtEnemy(tg, 13 * (1 + lv * 0.5) * (1 + (S.story.ch || 0) * 0.15), 'phys', 'p', { sx: P.x, sy: P.y });
      G.bolts.push({ pts: [[mx, my], [tg.x + rand(-6, 6), tg.y + rand(-6, 6)]], t: 0.05, col: '#ffe2a0' }); addFx('muzzle', mx, my, 12, '#ffd27a'); if (Math.random() < 0.4) SFX.play('shot');
    }
  } else if (G.vehGunA !== undefined) G.vehGunA += angDiff(G.vehGunA, P._lastDir ?? 0) * Math.min(1, dt * 3);
  // 들이받기: 달리는 중 작은 지상 적을 친다 (차량이 일부 피해를 받는다)
  if (mv) for (const e of queryEnemies(P.x, P.y, 60, G.tmp2).slice()) {
    if (e.dead || e.air || e.under || e.still || isBossE(e) || e.type === 'nest' || ENEMIES[e.type].heavy || (e._ramT || 0) > G.t) continue;
    if (d2(e.x, e.y, P.x, P.y) > (e.r + 40) ** 2) continue;
    e._ramT = G.t + 0.6; const a = P._lastDir ?? 0; e.kbx += Math.cos(a) * 520; e.kby += Math.sin(a) * 520; e.stunT = Math.max(e.stunT || 0, 0.4);
    hurtEnemy(e, 45 * (1 + (S.story.ch || 0) * 0.2), 'phys', 'p', { sx: P.x, sy: P.y }); V.hp = Math.max(1, V.hp - 4); addFx('spark', e.x, e.y, 5, '#ffd27a'); G.shake = Math.max(G.shake, 3);
  }
  // 먼지 · 손상 연기
  if (mv && Math.random() < dt * 14) { const b = (P._lastDir ?? 0) + Math.PI; addFx('smoke', P.x + Math.cos(b) * 40 + rand(-12, 12), P.y + Math.sin(b) * 40 + rand(-12, 12), 14, 'rgba(150,130,100,0.35)'); }
  const hf = V.hp / vehMaxHp();
  if (hf < 0.5 && Math.random() < dt * (hf < 0.25 ? 12 : 5)) addFx('smoke', P.x + rand(-14, 14), P.y - 10, 12, hf < 0.25 ? 'rgba(40,30,25,0.7)' : 'rgba(90,90,90,0.5)');
  if (hf < 0.25 && Math.random() < dt * 6) addFx('spark', P.x + rand(-10, 10), P.y + rand(-10, 10), 4, '#ff9a3a');
}
function vehAbsorb(d) { const V = S.veh; if (!G.drive || !V) return d; const a = d * 0.6; V.hp -= a; if (V.hp <= 0) { V.hp = 0; G.drive = false; V.out = false; notify('정찰 차량 대파 — 요새에서 수리해야 한다', 'warn'); logEvent('정찰 차량 대파', 'warn'); } return d - a; }
// 운전 중 폐허 탐색: 지형 특화 자원 1개를 화물칸에 (최대 6개 — 요새에서 내린다)
function vehCargoAdd(i) {
  const V = S.veh; if (!G.drive || !V) return;
  const n = Object.values(V.cargo).reduce((a, b) => a + b, 0); if (n >= 6) return notifyOnce('vcargo', '정찰 차량 화물칸이 가득 찼다 — 요새에서 내려라', 'info');
  const r = terrOf(i).res || {}, ks = RES_ORDER.filter(k => r[k]), k = ks.length ? ks[(Math.random() * ks.length) | 0] : RES_ORDER[(Math.random() * RES_ORDER.length) | 0];
  V.cargo[k] = (V.cargo[k] || 0) + 1; notify(`차량 화물칸: ${RES[k].name} +1 (${n + 1}/6)`, 'good');
}
// 정박지 탐색: 반경 안에서 요새가 설 수 있는 평지를 찾아 표시
function vehScanDock() {
  const P = S.player, R = vehTaeo() ? 2400 : 1200, found = [];
  for (let k = 0; k < 24 && found.length < 3; k++) { const a = k / 24 * TAU, x = P.x + Math.cos(a) * R * (0.5 + (k % 3) * 0.25), y = P.y + Math.sin(a) * R * (0.5 + (k % 3) * 0.25); if (!inNavWin(x, y) || ATLAS.water(x, y)) continue; const s = findFortSpot(x, y); if (s && Math.hypot(s.x - x, s.y - y) < 300 && !found.some(q => d2(q.x, q.y, s.x, s.y) < 800 * 800)) found.push(s); }
  G.vehDock = found.map(p => ({ ...p, t: 60 }));
  if (found.length) { notify(`요새 정박 가능 지점 ${found.length}곳 표시 (60초)`, 'good'); trackTarget(found[0].x, found[0].y, '정박 가능 지점', false); } else notify('주변에 요새가 설 만한 평지가 없다.', 'info');
}
function drawVehicle(c, v) {
  const V = S.veh; if (!V || !V.out) return;
  const P = S.player, x = G.drive ? P.x : V.x, y = G.drive ? P.y : V.y; if (x < v.x0 - 200 || x > v.x1 + 200 || y < v.y0 - 200 || y > v.y1 + 200) { vehDrawDock(c); return; }
  const a = G.drive ? (P._lastDir ?? 0) : (V.a || 0); if (G.drive) V.a = a;
  const odo = G.vehOdo || 0, hf = V.hp / vehMaxHp(), up = V.up || {};
  // 전조등 (진행 방향 원뿔)
  c.save(); c.translate(x, y); c.rotate(a);
  c.globalCompositeOperation = 'lighter';
  const lg = c.createLinearGradient(40, 0, 300, 0); lg.addColorStop(0, 'rgba(255,240,190,0.22)'); lg.addColorStop(1, 'rgba(255,240,190,0)');
  c.fillStyle = lg; c.beginPath(); c.moveTo(40, -14); c.lineTo(300, -90); c.lineTo(300, 90); c.lineTo(40, 14); c.closePath(); c.fill();
  c.globalCompositeOperation = 'source-over';
  // 그림자
  c.fillStyle = 'rgba(0,0,0,0.4)'; c.beginPath(); c.roundRect ? c.roundRect(-40, -22, 90, 52, 10) : c.rect(-40, -22, 90, 52); c.fill();
  // 바퀴 (주행 거리에 따라 접지면 무늬가 흐른다)
  for (const [wx, wy] of [[-24, -23], [24, -23], [-24, 23], [24, 23]]) {
    c.fillStyle = '#151311'; c.fillRect(wx - 12, wy - 7, 24, 14);
    c.strokeStyle = '#3a3630'; c.lineWidth = 2; for (let k = 0; k < 4; k++) { const tx = wx - 12 + ((k * 6 + odo * 1.5) % 24); c.beginPath(); c.moveTo(tx, wy - 7); c.lineTo(tx, wy + 7); c.stroke(); }
    c.fillStyle = '#5a564e'; c.fillRect(wx - 3, wy - 3, 6, 6);
  }
  // 차체
  c.fillStyle = up.armor ? '#5a6a42' : '#6a7a4a'; c.fillRect(-40, -19, 80, 38);
  c.fillStyle = '#56663c'; c.fillRect(-40, -19, 80, 6); c.fillRect(-40, 13, 80, 6);
  if (up.armor) { c.fillStyle = '#4a5434'; for (let k = 0; k < 2 + up.armor; k++) c.fillRect(-36 + k * 20, -21, 14, 4), c.fillRect(-36 + k * 20, 17, 14, 4); }
  // 전면 범퍼 · 그릴
  c.fillStyle = '#2a2a26'; c.fillRect(38, -17, 7, 34); c.fillStyle = '#4a4a44'; for (let k = -12; k <= 12; k += 6) c.fillRect(39, k - 1, 5, 2);
  // 앞유리 · 운전석
  c.fillStyle = '#9fc4d0'; c.fillRect(14, -14, 10, 28); c.fillStyle = 'rgba(255,255,255,0.45)'; c.fillRect(16, -12, 3, 10);
  // 짐칸 (화물 상자 수만큼)
  c.fillStyle = '#4a5a34'; c.fillRect(-36, -14, 44, 28);
  const n = Object.values(V.cargo).reduce((s, q) => s + q, 0), cols = { scrap: '#c8913a', alloy: '#9aa4ae', crystal: '#c27aff', bio: '#9be15d', fuel: '#e05a3a' };
  let q = 0; for (const k in V.cargo) for (let m = 0; m < V.cargo[k] && q < 6; m++, q++) { const bx = -34 + (q % 3) * 14, by = -12 + ((q / 3) | 0) * 13; c.fillStyle = cols[k] || '#a08060'; c.fillRect(bx, by, 12, 11); c.strokeStyle = '#111'; c.lineWidth = 1; c.strokeRect(bx, by, 12, 11); }
  // 예비 바퀴 · 안테나
  c.fillStyle = '#151311'; c.beginPath(); c.arc(-44, 0, 8, 0, TAU); c.fill();
  c.strokeStyle = '#222'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(-30, 16); c.lineTo(-48 - Math.sin(G.t * 6) * 3, 26); c.stroke();
  c.strokeStyle = '#111'; c.lineWidth = 2; c.strokeRect(-40, -19, 80, 38);
  // 전조등 · 후미등
  c.fillStyle = '#fff3c0'; c.fillRect(42, -15, 4, 6); c.fillRect(42, 9, 4, 6);
  c.fillStyle = G.drive && !P._moving ? '#ff3a2a' : '#7a1a14'; c.fillRect(-42, -16, 3, 6); c.fillRect(-42, 10, 3, 6);
  c.restore();
  // 지붕 기관총 (독립 회전)
  const ga = G.drive && G.vehGunA !== undefined ? G.vehGunA : a;
  c.save(); c.translate(x - Math.cos(a) * 2, y - Math.sin(a) * 2); c.rotate(ga);
  c.fillStyle = '#2e2e2a'; c.beginPath(); c.arc(0, 0, 10, 0, TAU); c.fill(); c.strokeStyle = '#111'; c.lineWidth = 2; c.stroke();
  c.fillStyle = '#3a3a36'; c.fillRect(4, -3, 22 + vehGunLv() * 4, 6); if (vehGunLv() >= 2) c.fillRect(4, -7, 20, 3);
  c.restore();
  // 손상 표시
  if (hf < 0.5) { c.strokeStyle = 'rgba(30,20,10,0.8)'; c.lineWidth = 2; c.beginPath(); c.moveTo(x - 10, y - 8); c.lineTo(x + 2, y); c.lineTo(x - 4, y + 10); c.stroke(); }
  if (!G.drive) { c.fillStyle = '#ffd36a'; c.font = 'bold 12px "Noto Sans KR",sans-serif'; c.textAlign = 'center'; c.fillText('정찰 차량', x, y - 36); }
  vehDrawDock(c);
}
function vehDrawDock(c) { if (G.vehDock) for (const d of G.vehDock) { c.strokeStyle = 'rgba(127,255,176,0.7)'; c.lineWidth = 3; c.setLineDash([10, 8]); c.strokeRect(d.x - FORT_HW, d.y - FORT_HH, FORT_HW * 2, FORT_HH * 2); c.setLineDash([]); } }
// 운전 중 계기판 (화면 우하단)
function vehDrawScreen(c) {
  const V = S.veh; if (!G.drive || !V) return;
  const x0 = VW - 236, y0 = VH - 104, n = Object.values(V.cargo).reduce((s, q) => s + q, 0), hf = V.hp / vehMaxHp();
  c.fillStyle = 'rgba(14,12,8,0.8)'; c.fillRect(x0, y0, 220, 88); c.strokeStyle = '#6a7a4a'; c.lineWidth = 1; c.strokeRect(x0, y0, 220, 88);
  c.fillStyle = '#e8e0c8'; c.font = 'bold 13px "Noto Sans KR",sans-serif'; c.textAlign = 'left'; c.fillText(`정찰 차량 · 기관총 Lv.${vehGunLv() + 1}`, x0 + 10, y0 + 19);
  c.fillStyle = '#a8a090'; c.font = '12px "Noto Sans KR",sans-serif'; c.fillText('내구도', x0 + 10, y0 + 42);
  c.fillStyle = '#2a261e'; c.fillRect(x0 + 58, y0 + 32, 150, 11); c.fillStyle = hf > 0.5 ? '#9be15d' : hf > 0.25 ? '#ffb347' : '#ff5a4a'; c.fillRect(x0 + 58, y0 + 32, 150 * clamp(hf, 0, 1), 11);
  c.fillStyle = '#a8a090'; c.fillText(`화물 ${n}/6`, x0 + 10, y0 + 62);
  for (let k = 0; k < 6; k++) { c.fillStyle = k < n ? '#c8913a' : '#2a261e'; c.fillRect(x0 + 70 + k * 22, y0 + 52, 18, 12); }
  c.fillStyle = '#8a8270'; c.fillText('[K] 하차 · [L] 정박지 탐색', x0 + 10, y0 + 81);
}
function bastionUpdate(dt) { carrierTick(dt); fortMarchTick(dt); vehTick(dt); if (G.vehDock) { for (const d of G.vehDock) d.t -= dt; G.vehDock = G.vehDock.filter(d => d.t > 0); if (!G.vehDock.length) G.vehDock = null; } }
