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
    K.s = Math.min(L.len, K.s + CARRIER_SPD * (K.storm > 0 ? 0.5 : 1) * dt);
    const p = ATLAS.pointAt(L, K.s); f.x = p.x; f.y = p.y; K.a = p.a;
    K.ev -= dt; if (K.ev <= 0) { K.ev = 50 + Math.random() * 40; carrierEvent(); }
    if (K.s >= L.len) { K.phase = 'unload'; K.t = CARRIER_LOAD; notify('하역 시작', 'info'); }
  } else if (K.phase === 'unload') {
    K.t -= dt; const d = ATLAS.CITIES.find(c => c.id === K.to), B = carrierSpot(d), E = ATLAS.pointAt(L, L.len), k = 1 - Math.max(0, K.t) / CARRIER_LOAD;
    f.x = lerp(E.x, B.land.x, k); f.y = lerp(E.y, B.land.y, k);
    if (K.t <= 0) { f.x = B.land.x; f.y = B.land.y; f.carrier = null; if (G.carrierRide) { P.x = f.x; P.y = f.y + FORT_HH + 60; } G.carrierRide = false; /* 항해 중 쓰러져 다른 기지에 있으면 끌고 오지 않는다 */ P._lx = undefined; G.navDirty = true; navCheckWindow(); OW.t = 0; logEvent(`바스티온 캐리어 하역 완료 — 요새가 ${d.name}에 상륙했다`, 'good'); radio('lumen', `${d.name} 상륙 완료. 요새 모든 시설 정상.`); saveGame(true); return; }
  }
  if (G.carrierRide) { P.x = f.x; P.y = f.y + FORT_HH * 0.3; }
}
function carrierEvent() {
  const f = S.fortress, K = f.carrier, r = Math.random();
  if (r < 0.35) { K.storm = 30; notify('폭풍 — 캐리어 속도 절반 (30초)', 'warn'); }
  else if (r < 0.75) { const n = 5 + (Math.random() * 5 | 0); for (let k = 0; k < n; k++) { const a = Math.random() * TAU; spawnEnemy('flyer', f.x + Math.cos(a) * 600, f.y + Math.sin(a) * 600, 40, false); } notify('해상 습격! 비행 군락이 캐리어를 덮친다 — 갑판 포탑 응전', 'warn'); S.player._iframe = 0; }
  else { const n = 60 + (Math.random() * 80 | 0); S.scrap += n; logEvent(`표류 화물 인양 — 고철 +${n}`, 'good'); }
}
// 건너뛰기: 남은 항해를 바로 끝내고 하역한다 (적재 중이면 적재도)
function carrierSkip() {
  const K = S.fortress.carrier; if (!K || K.phase === 'unload') return; const L = carrierLine(K), left = (K.phase === 'load' ? Math.max(0, K.t) : 0) + (L.len - K.s) / CARRIER_SPD;
  K.s = L.len; K.phase = 'unload'; K.t = 0.05; K.storm = 0; S.time += left; notify(`상륙까지 건너뛰었다 (약 ${Math.ceil(left)}초 경과)`, 'info');
}
function carrierInteractRide(cand) {
  const K = S.fortress.carrier, P = S.player; if (!K) return;
  if (K.phase === 'sail') cand(P.x, P.y, 999, `바스티온 캐리어 항해 중 — 남은 거리 ${Math.round((K.len - K.s) / 1000)}k · [F] 도착까지 건너뛰기`, () => civSkip());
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
// 이동수단 단계 (2026-12): 자전거는 기본 지급. 나머지는 설계도를 얻어 요새에서 개발한다.
//  설계도 출처: 1장 완료 보상(아직 없는 것 중 첫 번째) · 정비소 · 공장 건물 수색(드묾)
//  spd: 이동 배율 · hp: 내구도 · cargo: 화물칸 · gun: 지붕 기관총 · ram: 들이받기 · absorb: 받는 피해 중 차량이 대신 받는 비율 · terr: 험지 둔화 무시
const VEH_KIND = {
  bike:  { name: '자전거', spd: 1.55, hp: 120, cargo: 2, gun: false, ram: false, absorb: 0.15, terr: false, show: true, desc: '조용하고 가볍다. 무장 · 장갑 없음.' },
  scout: { name: '정찰 차량', spd: VEH_SPD, hp: VEH_HP, cargo: 6, gun: true, ram: true, absorb: 0.6, terr: true, desc: '지붕 기관총 · 들이받기 · 험지 둔화 없음 · 정박지 탐색.', dev: { scrap: 300, alloy: 6, t: 90 } },
  moto:  { name: '오토바이', spd: 3.0, hp: 260, cargo: 2, gun: false, ram: false, absorb: 0.3, terr: true, show: true, desc: '가장 빠르다. [L] 니트로(3초 가속 · 지나간 자리에 불길) · 달리는 중 공격 25% 회피 · 화물 적음.', abil: 'nitro', dev: { scrap: 260, alloy: 4, crystal: 2, t: 75 } },
  apc:   { name: '장갑 수송차', spd: 1.9, hp: 1500, cargo: 12, gun: true, ram: true, absorb: 0.75, terr: true, gunMul: 1.6, desc: '느리지만 단단하다. 강화 기관총 · [L] 박격포 일제 사격 · 정차 중 지휘관 회복(이동 보급소) · 큰 화물칸.', abil: 'mortar', dev: { scrap: 520, alloy: 12, crystal: 3, t: 150 } },
};
const VEH_BP_ORDER = ['scout', 'moto', 'apc'];
function vehK() { return VEH_KIND[(S.veh && S.veh.kind) || 'scout'] || VEH_KIND.scout; }
function vehNormalize(isNew) {
  const fresh = isNew || !S.veh;
  S.veh = S.veh || { out: false, x: 0, y: 0, hp: VEH_KIND.bike.hp, cargo: {} }; S.veh.up = S.veh.up || { armor: 0, gun: 0 }; G.drive = false;
  const V = S.veh;
  if (!V.owned) { // 이전 저장(불러오기): 이전 버전에서 쓰던 정찰 차량은 그대로 보유 (삭제하지 않는다) + 자전거 추가
    V.owned = { bike: 1 }; V.bp = {};
    if (!fresh) { V.owned.scout = 1; V.kind = 'scout'; } else { V.kind = 'bike'; V.hp = Math.min(V.hp, VEH_KIND.bike.hp); }
  }
  V.bp = V.bp || {}; V.kind = V.owned[V.kind] ? V.kind : 'bike'; G.vehAim = null; G.vehDrop = null;
  if (V.out && !(V.x > 0 && V.x < WORLD && V.y > 0 && V.y < WORLD)) V.out = false; // 이전 버그로 실내 좌표에 남은 이동수단: 다시 부를 수 있게 회수
  if (V.hp <= 0) { V.out = false; V.hp = vehMaxHp(); } if (V.cdAt > S.time + 200) V.cdAt = 0;
  if (!V.g1bp && S.story && S.story.relays && Object.values(S.story.relays).some(r => r.st === 'ready' || r.st === 'done')) vehBossReward(); // 이미 1장 수호자를 잡은 저장도 한 번 받는다
  if (!V.ch1bp && S.story && S.story.ch >= 2) vehCh1Reward(true); // 이미 1장을 끝낸 저장도 보상을 한 번 받는다
}
function vehGrantBp(k, src) { const V = S.veh; if (!k || V.owned[k] || V.bp[k]) return false; V.bp[k] = 1; logEvent(`이동수단 설계도 획득: ${VEH_KIND[k].name}${src ? ' (' + src + ')' : ''} — 요새 [이동수단]에서 개발`, 'good'); notify(`설계도: ${VEH_KIND[k].name}`, 'good'); return true; }
function vehCh1Reward(silent) { const V = S.veh; if (!V || V.ch1bp) return; V.ch1bp = 1; const k = VEH_BP_ORDER.find(q => !V.owned[q] && !V.bp[q]); if (k) vehGrantBp(k, '1장 완료 보상'); else if (!silent) notify('1장 보상: 모든 이동수단을 이미 갖고 있다.', 'info'); }
// 1장 보스(중계 장치 수호자) 첫 처치: 자동차(정찰 차량) 설계도. 이미 있으면 다음 이동수단 설계도.
function vehBossReward() { const V = S.veh; if (!V || V.g1bp) return; V.g1bp = 1; const k = !V.owned.scout && !V.bp.scout ? 'scout' : VEH_BP_ORDER.find(q => !V.owned[q] && !V.bp[q]); if (k) vehGrantBp(k, '1장 수호자 처치'); }
// 건물 수색 (정비소 · 공장 · 주차장): 드물게 이동수단 설계도
function vehBpChance(type) { if (!S.veh || !['garage', 'factory', 'parking'].includes(type) || Math.random() > 0.05) return; const k = VEH_BP_ORDER.filter(q => !S.veh.owned[q] && !S.veh.bp[q]); if (k.length) vehGrantBp(k[(Math.random() * k.length) | 0], '건물 수색'); }
function vehDevTick(dt) { const V = S.veh; if (!V || !V.dev) return; V.dev.p += dt; if (V.dev.p >= V.dev.t) { const k = V.dev.k; V.owned[k] = 1; delete V.bp[k]; V.dev = null; logEvent(`이동수단 개발 완료: ${VEH_KIND[k].name}`, 'good'); notify(`${VEH_KIND[k].name} 개발 완료 — [K] 투하 기술로 부를 수 있다`, 'good'); SFX.play('level'); saveGame(true); } }
// 차량 개조: 장갑(내구도 +40%/단계) · 지붕 기관총(피해 +50%/단계 · 사거리 증가)
const VEH_UP = { armor: { name: '장갑판 보강', max: 2, cost: [120, 260], desc: '최대 내구도 +40%' }, gun: { name: '지붕 기관총 개량', max: 2, cost: [100, 240], desc: '피해 +50% · 사거리 +15%' }, drop: { name: '투하 재정비 단축', max: 2, cost: [150, 320], desc: '투하 재사용 대기시간 -20%' } };
function vehMaxHp() { return vehK().hp * (1 + 0.4 * ((S.veh && S.veh.up && S.veh.up.armor) || 0)); }
function vehGunLv() { return (S.veh && S.veh.up && S.veh.up.gun) || 0; }
function vehTaeo() { return S.colony.residents.some(r => r.special === 'taeo' && r.comp); }
function vehInteracts(cand) {
  const V = S.veh, P = S.player; if (!V || !V.out || G.drive || G.vehDrop) return;
  cand(V.x, V.y, 120, `[F] ${vehK().name} 탑승 (내릴 때 K)`, () => { G.drive = true; P.x = V.x; P.y = V.y; notify(`${vehK().name} 운전 — [K] 하차`, 'info'); });
}
function vehFortHtml() {
  const V = S.veh, K = vehK();
  let h = '<h4>이동수단</h4>';
  h += `<p class="dsc">자전거는 기본 지급. 다른 이동수단은 <b>설계도</b>(1장 수호자 첫 처치 → 자동차 · 1장 완료 보상 · 정비소/공장/주차장 수색)를 얻은 뒤 여기서 개발한다.<br><b>[K] 투하 기술</b>: 마우스로 자리를 지정하면 하늘에서 내려온다. 다른 곳에 다시 쓰면 이전 이동수단은 사라진다. 떨어진 자리의 적은 피해를 받는다.</p>`;
  h += `<div class="row"><span>현재</span><b>${K.name} · ${V.out ? '현장에 있음' : '대기'} · 투하 ${vehCdLeft() > 0 ? '재정비 ' + Math.ceil(vehCdLeft()) + '초' : '준비됨'} (재사용 ${Math.round(vehCdOf(V.kind))}초) · 내구도 ${Math.round(V.hp)}/${Math.round(vehMaxHp())}</b></div>`;
  h += `<div class="row"><span>성능</span><b>속도 ×${K.spd}${V.kind === 'scout' && vehTaeo() ? ' (태오 동승 +20%)' : ''} · 화물 ${K.cargo} · ${K.desc}</b></div>`;
  const cg = Object.entries(V.cargo).filter(([, n]) => n > 0).map(([k, n]) => `${RES[k].name} ${n}`).join(', ');
  h += `<div class="row"><span>화물칸</span><b>${cg || '비어 있음'}</b></div><div class="acts">`;
  h += `<button data-act="civ:vehAim" ${vehCdLeft() > 0 ? 'disabled' : ''}>투하 지점 지정 [K]</button>`;
  if (V.out) h += `<button data-act="civ:vehRecall">회수</button>`;
  h += `<button data-act="civ:vehUnload" ${cg ? '' : 'disabled'}>화물 내리기 (요새 창고로)</button>`;
  if (V.hp < vehMaxHp()) h += `<button data-act="civ:vehFix" ${S.scrap >= 40 ? '' : 'disabled'}>수리 <i>40</i></button>`;
  h += '</div><h4>보유 · 개발</h4><div class="acts">';
  for (const k in VEH_KIND) {
    const Q = VEH_KIND[k];
    if (V.owned[k]) h += `<button data-act="civ:vehPick:${k}" ${V.kind === k || V.out ? 'disabled' : ''} title="${Q.desc}">${V.kind === k ? '✔ ' : ''}${Q.name} ${V.kind === k ? '사용 중' : V.out ? '(회수 후 교체)' : '로 교체'}</button>`;
    else if (V.dev && V.dev.k === k) h += `<button disabled>${Q.name} 개발 중 ${Math.floor(V.dev.p / V.dev.t * 100)}%</button>`;
    else if (V.bp[k]) { const d = Q.dev, ok = !V.dev && S.scrap >= d.scrap && (S.res.alloy || 0) >= (d.alloy || 0) && (S.res.crystal || 0) >= (d.crystal || 0); h += `<button data-act="civ:vehDev:${k}" ${ok ? '' : 'disabled'} title="${Q.desc}">${Q.name} 개발 — 고철 ${d.scrap} · 합금 ${d.alloy || 0}${d.crystal ? ' · 결정 ' + d.crystal : ''} · ${d.t}초${V.dev ? ' (다른 개발 중)' : ''}</button>`; }
    else h += `<button disabled title="${Q.desc}">${Q.name} — 설계도 없음</button>`;
  }
  h += '</div>';
  {
    h += '<h4>개조</h4><div class="acts">';
    for (const k in VEH_UP) { if (k !== 'drop' && !K.gun) continue; const u = VEH_UP[k], lv = V.up[k] || 0; h += lv >= u.max ? `<button disabled>${u.name} 완료</button>` : `<button data-act="civ:vehUp:${k}" ${S.scrap >= u.cost[lv] ? '' : 'disabled'} title="${u.desc}">${u.name} ${lv + 1}단계 (${u.desc}) <i>${u.cost[lv]}</i></button>`; }
    h += '</div>';
  }
  return h;
}
function vehAct(act) {
  const V = S.veh, f = S.fortress, P = S.player;
  if (act === 'vehOut') { V.out = true; V.hp = Math.min(V.hp, vehMaxHp()); V.x = f.x + FORT_HW + 140; V.y = f.y + 40; if (ATLAS.water(V.x, V.y)) { const d = nearestDry(V.x, V.y); if (d) { V.x = d.x; V.y = d.y; } } logEvent(`${vehK().name} 출동`, 'info'); }
  else if (act === 'vehAim') { closePanel(); vehAimStart(); return; }
  else if (act === 'vehRecall') { V.out = false; G.vehDrop = null; if (G.drive) { G.drive = false; } }
  else if (act === 'vehUnload') { for (const k in V.cargo) { S.res[k] = (S.res[k] || 0) + V.cargo[k]; } V.cargo = {}; }
  else if (act === 'vehFix') { if (S.scrap < 40) return; S.scrap -= 40; V.hp = vehMaxHp(); }
  else if (act.startsWith('vehPick:')) { const k = act.slice(8); if (!V.owned[k] || V.out) return; const f0 = V.hp / vehMaxHp(); V.kind = k; V.hp = Math.max(1, Math.round(vehMaxHp() * Math.min(1, f0))); for (const q in V.cargo) if (Object.values(V.cargo).reduce((a, b) => a + b, 0) > VEH_KIND[k].cargo) { S.res[q] = (S.res[q] || 0) + V.cargo[q]; V.cargo[q] = 0; } notify(`${VEH_KIND[k].name}(으)로 교체`, 'info'); }
  else if (act.startsWith('vehDev:')) { const k = act.slice(7), d = VEH_KIND[k] && VEH_KIND[k].dev; if (!d || !V.bp[k] || V.dev || S.scrap < d.scrap || (S.res.alloy || 0) < (d.alloy || 0) || (S.res.crystal || 0) < (d.crystal || 0)) return; S.scrap -= d.scrap; S.res.alloy -= d.alloy || 0; S.res.crystal -= d.crystal || 0; V.dev = { k, p: 0, t: d.t }; logEvent(`이동수단 개발 시작: ${VEH_KIND[k].name} (${d.t}초)`, 'info'); }
  else if (act.startsWith('vehUp:')) { const k = act.slice(6), u = VEH_UP[k], lv = V.up[k] || 0; if (!u || lv >= u.max || S.scrap < u.cost[lv]) return; S.scrap -= u.cost[lv]; V.up[k] = lv + 1; if (k === 'armor') V.hp += VEH_HP * 0.4; notify(`${u.name} ${lv + 1}단계 완료`, 'good'); }
  saveGame(true); renderPanel();
}
// ---------- 투하 기술 ([K]) ----------
// 이동수단은 재사용 대기시간이 있는 기술이다: [K] → 마우스로 지점 지정 → 좌클릭하면 하늘에서 내려온다.
//  · 한 번에 하나만 있다. 다른 곳에 다시 쓰면 이전 이동수단은 사라진다 (화물은 새 이동수단으로 옮겨진다).
//  · 투하할 때마다 내구도가 가득 찬 상태로 온다. 대파되면 재정비 시간이 2배.
//  · 떨어진 자리의 지상 적은 피해를 받고 밀려난다. 저장: S.veh.cdAt (세계 시각)
const VEH_DROP = { bike: { cd: 12, r: 60, dmg: 15 }, moto: { cd: 25, r: 85, dmg: 50 }, scout: { cd: 40, r: 120, dmg: 110 }, apc: { cd: 70, r: 160, dmg: 220 } };
const VEH_DROP_R = 700, VEH_DROP_T = 1.5;
function vehCdOf(k) { return VEH_DROP[k].cd * (1 - 0.2 * ((S.veh.up && S.veh.up.drop) || 0)); }
function vehCdLeft() { const V = S.veh; return V && V.cdAt ? Math.max(0, V.cdAt - S.time) : 0; }
function vehSetCd(t) { S.veh.cdAt = S.time + t; S.veh.cd0 = t; }
function vehDropBlock() { // 지금 투하 기술을 쓸 수 없는 이유
  if (S.player._down > 0) return '쓰러진 동안에는 부를 수 없다.';
  if (G.dg || G.ib || G.up) return '실내 · 지하에는 이동수단을 투하할 수 없다.';
  if (G.ride || G.carrierRide || G.dive) return '탑승 · 잠수 중에는 이동수단을 투하할 수 없다.';
  return null;
}
function vehSpot(x, y) { // 지정한 자리(또는 바로 옆 빈 곳)에 내릴 수 있는지
  const P = S.player, d = Math.hypot(x - P.x, y - P.y); if (d > VEH_DROP_R) { x = P.x + (x - P.x) / d * VEH_DROP_R; y = P.y + (y - P.y) / d * VEH_DROP_R; }
  const o = { x, y }, bad = why => ({ x, y, ok: false, why });
  if (!inNavWin(x, y)) return bad('범위 밖');
  for (let k = 0; k < 4; k++) { if (!pushOutStatic(o, 34)) break; if (k === 3) return bad('장애물이 있다'); }
  if (Math.hypot(o.x - x, o.y - y) > 80) return bad('장애물이 있다');
  if (waterAt(o.x, o.y) && !civOnDeck(o.x, o.y)) return bad('물 위에는 내릴 수 없다');
  const f = S.fortress; if (Math.abs(o.x - f.x) < FORT_HW + 34 && Math.abs(o.y - f.y) < FORT_HH + 34) return bad('요새 위에는 내릴 수 없다');
  for (const s of S.structs) if (!s.wreck && Math.abs(s.x - o.x) < 80 && Math.abs(s.y - o.y) < 80 && d2(s.x, s.y, o.x, o.y) < ((STRUCTS[s.type].grid ? 20 : STRUCTS[s.type].r) + 30) ** 2) return bad('시설이 있다');
  return { x: o.x, y: o.y, ok: true };
}
function vehKinds() { return Object.keys(VEH_KIND).filter(k => S.veh.owned[k]); }
function vehAimStart() {
  if (G.vehAim) { G.vehAim = null; return; }
  const why = vehDropBlock(); if (why) return notifyOnce('vdrop', why, 'warn');
  if (G.vehDrop) return;
  const cd = vehCdLeft(); if (cd > 0) return notifyOnce('vdropcd', `이동수단 재정비 중 — ${Math.ceil(cd)}초`, 'info');
  G.build = null; G.basePlace = false; G.beaconPlace = null; if (G.panel) closePanel();
  G.vehAim = { k: S.veh.kind }; SFX.play('click');
}
function vehAimPick(k) { if (G.vehAim && k && S.veh.owned[k]) { G.vehAim.k = k; SFX.play('click'); } }
function vehAimCycle(n) { const L = vehKinds(); vehAimPick(L[(L.indexOf(G.vehAim.k) + n + L.length) % L.length]); }
function vehSetKind(k) { // 종류 교체 — 화물칸보다 많은 화물은 요새 창고로 보낸다
  const V = S.veh; if (!V.owned[k]) return; V.kind = k;
  for (const q in V.cargo) if (Object.values(V.cargo).reduce((a, b) => a + b, 0) > VEH_KIND[k].cargo) { S.res[q] = (S.res[q] || 0) + V.cargo[q]; V.cargo[q] = 0; }
}
function vehDropAt(x, y) {
  const V = S.veh, A = G.vehAim; if (!A) return false;
  const why = vehDropBlock(); if (why || vehCdLeft() > 0 || G.vehDrop) { G.vehAim = null; if (why) notify(why, 'warn'); return false; }
  const s = vehSpot(x, y); if (!s.ok) { notifyOnce('vd' + s.why, `투하 불가: ${s.why}`, 'warn'); return false; }
  if (V.out) { addFx('smoke', V.x, V.y, 34, 'rgba(170,165,150,0.6)'); addFx('ring', V.x, V.y, 50, '#ffd36a'); } // 이전 이동수단은 사라진다
  vehSetKind(A.k); V.out = true; V.hp = vehMaxHp(); V.x = s.x; V.y = s.y; V.a = Math.atan2(s.y - S.player.y, s.x - S.player.x);
  G.vehAim = null; G.vehGunA = undefined; vehSetCd(vehCdOf(A.k)); G.vehDrop = { k: A.k, x: s.x, y: s.y, t: 0 };
  SFX.play('incoming', { x: s.x, y: s.y, v: A.k === 'apc' ? 1 : 0.7 }); notify(`${VEH_KIND[A.k].name} 투하!`, 'good');
  return true;
}
function vehDropTick(dt) {
  if (G.vehAim && (vehDropBlock() || G.build || G.basePlace || G.beaconPlace)) G.vehAim = null;
  const D = G.vehDrop; if (!D) return; D.t += dt; if (D.t < VEH_DROP_T) return;
  G.vehDrop = null; const Q = VEH_DROP[D.k], big = D.k === 'scout' || D.k === 'apc', dmg = Q.dmg * (1 + (S.story.ch || 0) * 0.25);
  for (const e of queryEnemies(D.x, D.y, Q.r + 60, G.tmp2).slice()) { if (e.dead || e.air || e.under || d2(e.x, e.y, D.x, D.y) > (Q.r + e.r) ** 2) continue;
    if (!isBossE(e) && !e.still && e.type !== 'nest') { const a = Math.atan2(e.y - D.y, e.x - D.x); e.kbx += Math.cos(a) * 420; e.kby += Math.sin(a) * 420; e.stunT = Math.max(e.stunT || 0, 0.5); }
    hurtEnemy(e, dmg, 'phys', 'p', { sx: D.x, sy: D.y, aoe: true }); }
  addFx('ring', D.x, D.y, Q.r, '#ffd9a0'); for (let k = 0; k < (big ? 16 : 7); k++) { const a = k / (big ? 16 : 7) * TAU; addFx('smoke', D.x + Math.cos(a) * Q.r * 0.5, D.y + Math.sin(a) * Q.r * 0.4, big ? 24 : 14, 'rgba(150,130,100,0.5)'); }
  if (d2(D.x, D.y, S.player.x, S.player.y) < 900 * 900) G.shake = Math.max(G.shake, D.k === 'apc' ? 10 : big ? 7 : 2);
  SFX.play(big ? 'impact' : 'boom_s', { x: D.x, y: D.y, v: D.k === 'apc' ? 0.8 : big ? 0.6 : 0.3 });
}
// 내려오는 이동수단 (유닛 위에 그린다): 그림자 → 자전거 · 오토바이는 낙하산, 차량은 역추진
function vehDrawDrop(c, v) {
  const D = G.vehDrop; if (!D || G.dg || G.ib || G.up) return;
  const k = clamp(D.t / VEH_DROP_T, 0, 1), h = 680 * (1 - Math.pow(k, 1.25)), Q = VEH_DROP[D.k], z = 1 + h / 1500, big = D.k === 'scout' || D.k === 'apc';
  c.strokeStyle = `rgba(255,211,106,${0.35 + k * 0.5})`; c.lineWidth = 3; c.setLineDash([12, 8]); c.beginPath(); c.arc(D.x, D.y, Q.r, 0, TAU); c.stroke(); c.setLineDash([]);
  c.fillStyle = `rgba(0,0,0,${0.12 + k * 0.33})`; c.beginPath(); c.ellipse(D.x, D.y + 6, (big ? 58 : 34) * (0.5 + k * 0.5), (big ? 34 : 16) * (0.5 + k * 0.5), 0, 0, TAU); c.fill();
  c.save(); c.translate(D.x, D.y - h); c.scale(z, z);
  if (big) { // 역추진 불꽃
    const fl = 26 + Math.sin(G.t * 60) * 8 + k * 26; c.globalCompositeOperation = 'lighter';
    for (const sx of [-34, 34]) { const g = c.createLinearGradient(0, 10, 0, 14 + fl); g.addColorStop(0, 'rgba(255,240,190,0.95)'); g.addColorStop(0.4, 'rgba(255,150,50,0.7)'); g.addColorStop(1, 'rgba(255,60,20,0)'); c.fillStyle = g; c.beginPath(); c.moveTo(sx - 9, 12); c.lineTo(sx + 9, 12); c.lineTo(sx, 14 + fl); c.closePath(); c.fill(); }
    c.globalCompositeOperation = 'source-over';
  }
  c.translate(-D.x, -D.y); const dk = G.vehDock; G.vehDock = null; drawVehicle(c, { x0: -1e12, x1: 1e12, y0: -1e12, y1: 1e12 }, true); G.vehDock = dk;
  c.translate(D.x, D.y);
  if (!big) { // 낙하산
    c.strokeStyle = 'rgba(210,200,180,0.8)'; c.lineWidth = 1.2; for (const sx of [-44, -22, 0, 22, 44]) { c.beginPath(); c.moveTo(sx * 0.2, -4); c.lineTo(sx, -74); c.stroke(); }
    c.fillStyle = '#6a7050'; c.beginPath(); c.moveTo(-48, -72); c.quadraticCurveTo(-44, -118, 0, -120); c.quadraticCurveTo(44, -118, 48, -72); c.quadraticCurveTo(36, -82, 24, -72); c.quadraticCurveTo(12, -82, 0, -72); c.quadraticCurveTo(-12, -82, -24, -72); c.quadraticCurveTo(-36, -82, -48, -72); c.fill();
    c.strokeStyle = '#3e4430'; c.lineWidth = 2; c.stroke(); for (const sx of [-24, 0, 24]) { c.beginPath(); c.moveTo(sx, -73); c.quadraticCurveTo(sx * 0.8, -104, 0, -120); c.stroke(); }
  } else { c.strokeStyle = 'rgba(40,36,30,0.9)'; c.lineWidth = 3; c.strokeRect(-50, -30, 100, 60); } // 투하 틀
  c.restore();
}
// 지점 지정 표시: 사거리 원 · 착지 범위 · 종류
function vehDrawAim(c) {
  const A = G.vehAim; if (!A || vehDropBlock()) return;
  const P = S.player, w = screenToWorld(INPUT.mx, INPUT.my), s = vehSpot(w.x, w.y), Q = VEH_DROP[A.k], col = s.ok ? '155,225,93' : '255,90,60';
  c.strokeStyle = 'rgba(255,211,106,0.35)'; c.lineWidth = 2; c.setLineDash([16, 12]); c.beginPath(); c.arc(P.x, P.y, VEH_DROP_R, 0, TAU); c.stroke(); c.setLineDash([]);
  c.fillStyle = `rgba(${col},0.14)`; c.strokeStyle = `rgba(${col},0.9)`; c.lineWidth = 3; c.beginPath(); c.arc(s.x, s.y, Q.r, 0, TAU); c.fill(); c.stroke();
  c.beginPath(); for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) { c.moveTo(s.x + a * 12, s.y + b * 12); c.lineTo(s.x + a * 30, s.y + b * 30); } c.stroke();
  c.textAlign = 'center'; c.lineWidth = 4; c.strokeStyle = 'rgba(0,0,0,0.85)'; const T = (t, y, f, q) => { c.font = f; c.strokeText(t, s.x, y); c.fillStyle = q; c.fillText(t, s.x, y); };
  T(s.ok ? `${VEH_KIND[A.k].name} 투하 (재사용 ${Math.round(vehCdOf(A.k))}초)` : `투하 불가 — ${s.why}`, s.y - Q.r - 12, 'bold 15px "Noto Sans KR",sans-serif', s.ok ? '#ffe9b0' : '#ff9a8a');
}
function vehDrawAimHint(c) { // 화면 아래 가운데: 조작 안내 (다른 창에 가려지지 않는 자리)
  const A = G.vehAim; if (!A || vehDropBlock()) return; const L = vehKinds(), t = `좌클릭 투하 · 우클릭 취소${L.length > 1 ? ' · 휠/숫자로 교체  ' + L.map((k, i) => `${k === A.k ? '▶' : ''}${i + 1} ${VEH_KIND[k].name}`).join('  ') : ''}`;
  c.font = 'bold 14px "Noto Sans KR",sans-serif'; c.textAlign = 'center'; const w = c.measureText(t).width + 28, y = VH * 0.63; c.fillStyle = 'rgba(14,12,8,0.82)'; c.fillRect(VW / 2 - w / 2, y - 19, w, 28); c.strokeStyle = '#ffd36a'; c.lineWidth = 1; c.strokeRect(VW / 2 - w / 2, y - 19, w, 28); c.fillStyle = '#ffe9b0'; c.fillText(t, VW / 2, y);
}
// 건물 · 던전 · 지하 통로 · 탈것에 들어가기 직전: 타고 있던 이동수단을 그 자리에 세워 둔다
function vehPark() { G.vehAim = null; if (!G.drive || !S.veh) return; G.drive = false; if (S.player.x < WORLD && !G.dg) { S.veh.x = S.player.x; S.veh.y = S.player.y; } }
function vehToggle(force) {
  const V = S.veh, P = S.player; if (!V) return;
  if (G.drive) { G.drive = false; V.x = P.x; V.y = P.y; P.x += 70; notify(`${vehK().name}에서 내렸다`, 'info'); return; }
  if (!force && !G.vehAim && !G.vehDrop && V.out && !vehDropBlock() && d2(V.x, V.y, P.x, P.y) < 160 * 160) { G.drive = true; P.x = V.x; P.y = V.y; return; }
  if (G.vehAim) { const w = screenToWorld(INPUT.mx, INPUT.my); vehDropAt(w.x, w.y); return; } // 지정 중 [K] 한 번 더 = 그 자리에 투하
  vehAimStart();
}
// 운전 중: updatePlayer 의 속도 배율 · 험지 무시 · 피해 일부를 차량이 받는다
function vehSpeedMul() { return G.drive ? vehK().spd * (S.veh.kind === 'scout' && vehTaeo() ? 1.2 : 1) * ((G.vehNitro || 0) > 0 ? 1.7 : 1) : 1; }
// ---------- 이동수단 능력 ([L]) ----------
// 오토바이 — 니트로: 3초 동안 속도 ×1.7, 지나간 자리에 1.6초 동안 타는 불길(적에게 초당 피해). 재사용 14초.
//          패시브 기동 회피: 달리는 중 받는 공격의 25%를 완전히 피한다.
// 장갑 수송차 — 박격포 일제 사격: 마우스 위치(마우스를 안 쓰면 가장 적이 많은 곳)에 포탄 4발 (반경 110). 재사용 16초.
//          패시브 이동 보급소: 1.5초 이상 멈춰 있으면 지휘관 체력을 초당 3% 회복.
const VEH_ABIL = { nitro: { name: '니트로', cd: 14 }, mortar: { name: '박격포 일제 사격', cd: 16 } };
function vehAbility() {
  if (!G.drive || !S.veh) return;
  const k = S.veh.kind, ab = vehK().abil;
  if (k === 'scout') return vehScanDock();
  if (!ab) return notifyOnce('vabil', `${vehK().name}에는 특수 능력이 없다.`, 'info');
  if ((G.vehAbCd || 0) > 0) return notifyOnce('vabcd', `${VEH_ABIL[ab].name} 재정비 중 — ${Math.ceil(G.vehAbCd)}초`, 'info');
  const P = S.player;
  if (ab === 'nitro') { G.vehNitro = 3; G.vehAbCd = VEH_ABIL.nitro.cd; G.vehTrailT = 0; addFx('boom', P.x, P.y, 40, '#7fd8ff'); SFX.play('dash'); notify('니트로!', 'good'); }
  else if (ab === 'mortar') {
    let tx, ty; const w = screenToWorld(INPUT.mx, INPUT.my);
    if (G.mouseAim && Math.hypot(w.x - P.x, w.y - P.y) < 900) { tx = w.x; ty = w.y; }
    else { let best = null, bn = 0; const es = queryEnemies(P.x, P.y, 800, G.tmp2).filter(e => !e.dead && !e.under && !e.air && d2(e.x, e.y, P.x, P.y) < 800 * 800);
      for (const e of es) { let n = 0; for (const q of es) if (d2(e.x, e.y, q.x, q.y) < 160 * 160) n++; if (n > bn) { bn = n; best = e; } }
      if (!best) return notifyOnce('vmortar', '사거리(800) 안에 목표가 없다 — 마우스로 지점을 가리켜라.', 'info'); tx = best.x; ty = best.y; }
    G.vehAbCd = VEH_ABIL.mortar.cd; G.vehMarks = G.vehMarks || [];
    const dmg = 70 * (1 + (S.story.ch || 0) * 0.25);
    for (let i = 0; i < 4; i++) { const m = { x: tx + rand(-70, 70), y: ty + rand(-70, 70), t: 0.7 + i * 0.25, t0: 0.7 + i * 0.25 }; G.vehMarks.push(m);
      setTimeoutGame(m.t, () => { explode(m.x, m.y, 110, dmg, 'phys', 'p', { ground: true }); G.shake = Math.max(G.shake, 6); G.vehMarks = (G.vehMarks || []).filter(q => q !== m); }); }
    addFx('muzzle', P.x, P.y - 20, 22, '#ffd27a'); SFX.play('boom'); notify('박격포 일제 사격', 'good');
  }
}
// 오토바이 패시브: 달리는 중 공격 회피 (hurtPlayer 에서 호출)
function vehDodge() {
  if (!G.drive || !S.veh || S.veh.kind !== 'moto' || !S.player._moving || Math.random() >= 0.25) return false;
  addText(S.player.x, S.player.y - 40, '회피', '#7fd8ff', 0.9); S.player._iframe = 0.2; return true;
}
function vehAbilTick(dt) {
  G.vehAbCd = Math.max(0, (G.vehAbCd || 0) - dt);
  if (G.vehMarks) for (const m of G.vehMarks) m.t -= dt;
  if (G.vehFire) { for (const f of G.vehFire) { f.t -= dt; if ((f.hit -= dt) <= 0) { f.hit = 0.25; for (const e of queryEnemies(f.x, f.y, 60, G.tmp2).slice()) if (!e.dead && !e.air && !e.under && d2(e.x, e.y, f.x, f.y) < (60 + e.r) ** 2) hurtEnemy(e, f.dps * 0.25, 'fire', 'p', { sx: f.x, sy: f.y, aoe: true }); } } G.vehFire = G.vehFire.filter(f => f.t > 0); if (!G.vehFire.length) G.vehFire = null; }
  if (!G.drive || !S.veh) { G.vehNitro = 0; G.vehStill = 0; return; }
  const P = S.player;
  if ((G.vehNitro || 0) > 0) {
    G.vehNitro -= dt; G.vehTrailT = (G.vehTrailT || 0) - dt;
    if (G.vehTrailT <= 0 && P._moving) { G.vehTrailT = 0.12; (G.vehFire = G.vehFire || []).push({ x: P.x, y: P.y, t: 1.6, hit: 0, dps: 30 * (1 + (S.story.ch || 0) * 0.25) }); }
  }
  if (S.veh.kind === 'apc') {
    G.vehStill = P._moving ? 0 : (G.vehStill || 0) + dt;
    if (G.vehStill > 1.5 && P.hp < G.ps.maxhp) { P.hp = Math.min(G.ps.maxhp, P.hp + G.ps.maxhp * 0.03 * dt); if (Math.random() < dt * 3) addFx('spark', P.x + rand(-20, 20), P.y - 20, 3, '#9be15d'); }
  } else G.vehStill = 0;
}
function vehDrawFx(c) {
  if (G.vehFire) for (const f of G.vehFire) { const a = clamp(f.t / 1.6, 0, 1); const g = c.createRadialGradient(f.x, f.y, 4, f.x, f.y, 60); g.addColorStop(0, `rgba(255,200,80,${0.55 * a})`); g.addColorStop(0.6, `rgba(255,90,30,${0.35 * a})`); g.addColorStop(1, 'rgba(255,60,20,0)'); c.fillStyle = g; c.beginPath(); c.arc(f.x, f.y + Math.sin(G.t * 20 + f.x) * 2, 60, 0, TAU); c.fill(); }
  if (G.vehMarks) for (const m of G.vehMarks) { const k = clamp(1 - m.t / m.t0, 0, 1); c.strokeStyle = `rgba(255,90,60,${0.5 + k * 0.4})`; c.lineWidth = 3; c.setLineDash([12, 8]); c.beginPath(); c.arc(m.x, m.y, 110, 0, TAU); c.stroke(); c.setLineDash([]); c.fillStyle = `rgba(255,90,60,${0.12 + k * 0.2})`; c.beginPath(); c.arc(m.x, m.y, 110 * k, 0, TAU); c.fill(); }
}
function vehTick(dt) {
  const V = S.veh; if (!V || !G.drive) return;
  const P = S.player;
  if (G.dg || G.ib || G.up || G.ride || G.carrierRide || P.x > WORLD) { G.drive = false; return; } // 실내 좌표를 차량 위치로 쓰지 않는다 (들어가기 전 자리에 그대로 있다)
  V.x = P.x; V.y = P.y;
  // 자원 줍기: 운전 중 폐허 탐색으로 얻은 자원 일부는 화물칸에 (소량 화물)
  G.vehScanT = (G.vehScanT || 0) - dt;
  const mv = P._moving; if (mv) G.vehOdo = (G.vehOdo || 0) + dt * 60;
  // 지붕 기관총: 가까운 적 자동 사격 (지상 · 공중 모두)
  const K = vehK(), lv = vehGunLv(), R = 460 * (1 + lv * 0.15);
  G.vehGunCd = (G.vehGunCd || 0) - dt;
  const tg = nearestEnemy(P.x, P.y, R, e => !e.dead && !e.under && e.type !== 'nest');
  if (tg && K.gun) {
    const a = Math.atan2(tg.y - P.y, tg.x - P.x); G.vehGunA = G.vehGunA === undefined ? a : G.vehGunA + clamp(angDiff(G.vehGunA, a), -8 * dt, 8 * dt);
    if (G.vehGunCd <= 0 && Math.abs(angDiff(G.vehGunA, a)) < 0.25) {
      G.vehGunCd = 0.2; const mx = P.x + Math.cos(G.vehGunA) * 30, my = P.y + Math.sin(G.vehGunA) * 30;
      hurtEnemy(tg, 13 * (K.gunMul || 1) * (1 + lv * 0.5) * (1 + (S.story.ch || 0) * 0.15), 'phys', 'p', { sx: P.x, sy: P.y });
      G.bolts.push({ pts: [[mx, my], [tg.x + rand(-6, 6), tg.y + rand(-6, 6)]], t: 0.05, col: '#ffe2a0' }); addFx('muzzle', mx, my, 12, '#ffd27a'); if (Math.random() < 0.4) SFX.play('shot');
    }
  } else if (G.vehGunA !== undefined) G.vehGunA += angDiff(G.vehGunA, P._lastDir ?? 0) * Math.min(1, dt * 3);
  // 들이받기: 달리는 중 작은 지상 적을 친다 (차량이 일부 피해를 받는다)
  if (mv && K.ram) for (const e of queryEnemies(P.x, P.y, 60, G.tmp2).slice()) {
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
function vehAbsorb(d) { const V = S.veh; if (!G.drive || !V) return d; const a = d * vehK().absorb; V.hp -= a; if (V.hp <= 0) { V.hp = 0; G.drive = false; V.out = false; V.hp = vehMaxHp(); vehSetCd(Math.max(vehCdLeft(), vehCdOf(V.kind) * 2)); addFx('boom', S.player.x, S.player.y, 70); notify(`${vehK().name} 대파 — 재정비 후 다시 투하할 수 있다 (${Math.ceil(vehCdLeft())}초)`, 'warn'); logEvent(`${vehK().name} 대파`, 'warn'); } return d - a; }
// 운전 중 폐허 탐색: 지형 특화 자원 1개를 화물칸에 (최대 6개 — 요새에서 내린다)
function vehCargoAdd(i) {
  const V = S.veh; if (!G.drive || !V) return;
  const n = Object.values(V.cargo).reduce((a, b) => a + b, 0), cap = vehK().cargo; if (n >= cap) return notifyOnce('vcargo', `${vehK().name} 화물칸이 가득 찼다 — 요새에서 내려라`, 'info');
  const r = terrOf(i).res || {}, ks = RES_ORDER.filter(k => r[k]), k = ks.length ? ks[(Math.random() * ks.length) | 0] : RES_ORDER[(Math.random() * RES_ORDER.length) | 0];
  V.cargo[k] = (V.cargo[k] || 0) + 1; notify(`화물칸: ${RES[k].name} +1 (${n + 1}/${cap})`, 'good');
}
// 정박지 탐색: 반경 안에서 요새가 설 수 있는 평지를 찾아 표시
function vehScanDock() {
  const P = S.player, R = vehTaeo() ? 2400 : 1200, found = [];
  for (let k = 0; k < 24 && found.length < 3; k++) { const a = k / 24 * TAU, x = P.x + Math.cos(a) * R * (0.5 + (k % 3) * 0.25), y = P.y + Math.sin(a) * R * (0.5 + (k % 3) * 0.25); if (!inNavWin(x, y) || ATLAS.water(x, y)) continue; const s = findFortSpot(x, y); if (s && Math.hypot(s.x - x, s.y - y) < 300 && !found.some(q => d2(q.x, q.y, s.x, s.y) < 800 * 800)) found.push(s); }
  G.vehDock = found.map(p => ({ ...p, t: 60 }));
  if (found.length) { notify(`요새 정박 가능 지점 ${found.length}곳 표시 (60초)`, 'good'); trackTarget(found[0].x, found[0].y, '정박 가능 지점', false); } else notify('주변에 요새가 설 만한 평지가 없다.', 'info');
}
function drawVehicle(c, v, fall) {
  if (!fall) vehDrawFx(c);
  const V = S.veh; if (!V || !V.out) return;
  if (G.vehDrop && !fall) { vehDrawDock(c); return; } // 내려오는 중에는 vehDrawDrop 이 그린다
  const P = S.player, x = G.drive ? P.x : V.x, y = G.drive ? P.y : V.y; if (x < v.x0 - 200 || x > v.x1 + 200 || y < v.y0 - 200 || y > v.y1 + 200) { vehDrawDock(c); return; }
  const a = G.drive ? (P._lastDir ?? 0) : (V.a || 0); if (G.drive) V.a = a;
  const odo = G.vehOdo || 0, hf = V.hp / vehMaxHp(), up = V.up || {};
  if (V.kind === 'bike' || V.kind === 'moto') { vehDrawTwoWheel(c, x, y, a, V.kind === 'moto', odo); if (!G.drive) { c.fillStyle = '#ffd36a'; c.font = 'bold 12px "Noto Sans KR",sans-serif'; c.textAlign = 'center'; c.fillText(vehK().name, x, y - 30); } vehDrawDock(c); return; }
  const apc = V.kind === 'apc';
  // 전조등 (진행 방향 원뿔)
  c.save(); c.translate(x, y); c.rotate(a); if (apc) c.scale(1.55, 1.45);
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
  c.fillStyle = apc ? '#4a5048' : up.armor ? '#5a6a42' : '#6a7a4a'; c.fillRect(-40, -19, 80, 38);
  if (apc) { c.fillStyle = '#3a3e38'; for (let k = 0; k < 4; k++) c.fillRect(-36 + k * 19, -21, 15, 42); c.fillStyle = '#5a6058'; c.fillRect(-20, -12, 30, 24); }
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
  if (!vehK().gun) { if (hf < 0.5) { c.strokeStyle = 'rgba(30,20,10,0.8)'; c.lineWidth = 2; c.beginPath(); c.moveTo(x - 10, y - 8); c.lineTo(x + 2, y); c.stroke(); } if (!G.drive) { c.fillStyle = '#ffd36a'; c.font = 'bold 12px "Noto Sans KR",sans-serif'; c.textAlign = 'center'; c.fillText(vehK().name, x, y - 36); } vehDrawDock(c); return; }
  c.save(); c.translate(x - Math.cos(a) * 2, y - Math.sin(a) * 2); c.rotate(ga); if (apc) c.scale(1.4, 1.4);
  c.fillStyle = '#2e2e2a'; c.beginPath(); c.arc(0, 0, 10, 0, TAU); c.fill(); c.strokeStyle = '#111'; c.lineWidth = 2; c.stroke();
  c.fillStyle = '#3a3a36'; c.fillRect(4, -3, 22 + vehGunLv() * 4, 6); if (vehGunLv() >= 2) c.fillRect(4, -7, 20, 3);
  c.restore();
  // 손상 표시
  if (hf < 0.5) { c.strokeStyle = 'rgba(30,20,10,0.8)'; c.lineWidth = 2; c.beginPath(); c.moveTo(x - 10, y - 8); c.lineTo(x + 2, y); c.lineTo(x - 4, y + 10); c.stroke(); }
  if (!G.drive) { c.fillStyle = '#ffd36a'; c.font = 'bold 12px "Noto Sans KR",sans-serif'; c.textAlign = 'center'; c.fillText(vehK().name, x, y - (apc ? 52 : 36)); }
  vehDrawDock(c);
}
// 자전거 · 오토바이 (지휘관이 그 위에 그려진다)
function vehDrawTwoWheel(c, x, y, a, moto, odo) {
  c.save(); c.translate(x, y); c.rotate(a);
  if (moto) { c.globalCompositeOperation = 'lighter'; const lg = c.createLinearGradient(30, 0, 240, 0); lg.addColorStop(0, 'rgba(255,240,190,0.25)'); lg.addColorStop(1, 'rgba(255,240,190,0)'); c.fillStyle = lg; c.beginPath(); c.moveTo(30, -8); c.lineTo(240, -60); c.lineTo(240, 60); c.lineTo(30, 8); c.closePath(); c.fill(); c.globalCompositeOperation = 'source-over'; }
  const L = moto ? 30 : 24;
  c.fillStyle = 'rgba(0,0,0,0.35)'; c.beginPath(); c.ellipse(3, 5, L + 12, moto ? 10 : 7, 0, 0, TAU); c.fill();
  for (const wx of [-L, L]) { // 바퀴 (바퀴살이 굴러간다)
    c.fillStyle = '#141210'; c.fillRect(wx - (moto ? 13 : 11), -(moto ? 5 : 3), moto ? 26 : 22, moto ? 10 : 6);
    c.strokeStyle = '#5a5650'; c.lineWidth = 1.5; for (let k = 0; k < 3; k++) { const tx = wx - 10 + ((k * 7 + odo * 2) % 20); c.beginPath(); c.moveTo(tx, -3); c.lineTo(tx, 3); c.stroke(); }
  }
  if (moto) { c.fillStyle = '#b8342a'; c.beginPath(); c.moveTo(-18, -7); c.lineTo(16, -9); c.lineTo(24, 0); c.lineTo(16, 9); c.lineTo(-18, 7); c.closePath(); c.fill(); c.fillStyle = '#2a2a2a'; c.fillRect(-24, -6, 14, 12); c.fillStyle = '#d8d8d8'; c.fillRect(-30, 5, 16, 3); c.fillStyle = '#fff3c0'; c.fillRect(26, -3, 4, 6); }
  else { c.strokeStyle = '#3a8acf'; c.lineWidth = 3; c.beginPath(); c.moveTo(-L, 0); c.lineTo(-4, 0); c.lineTo(10, -2); c.lineTo(L, 0); c.moveTo(-4, 0); c.lineTo(4, 0); c.stroke(); c.fillStyle = '#2a2a2a'; c.fillRect(-10, -3, 10, 6); }
  c.strokeStyle = '#8a8a8a'; c.lineWidth = 3; c.beginPath(); c.moveTo(L - 8, -12); c.lineTo(L - 8, 12); c.stroke(); // 핸들
  c.restore();
}
function vehDrawDock(c) { if (G.vehDock) for (const d of G.vehDock) { c.strokeStyle = 'rgba(127,255,176,0.7)'; c.lineWidth = 3; c.setLineDash([10, 8]); c.strokeRect(d.x - FORT_HW, d.y - FORT_HH, FORT_HW * 2, FORT_HH * 2); c.setLineDash([]); } }
// 운전 중 계기판 (화면 우하단)
function vehDrawScreen(c) {
  const V = S.veh; if (!G.drive || !V) return;
  const x0 = VW - 236, y0 = VH - 104, n = Object.values(V.cargo).reduce((s, q) => s + q, 0), hf = V.hp / vehMaxHp();
  c.fillStyle = 'rgba(14,12,8,0.8)'; c.fillRect(x0, y0, 220, 88); c.strokeStyle = '#6a7a4a'; c.lineWidth = 1; c.strokeRect(x0, y0, 220, 88);
  c.fillStyle = '#e8e0c8'; c.font = 'bold 13px "Noto Sans KR",sans-serif'; c.textAlign = 'left'; c.fillText(`${vehK().name}${vehK().gun ? ` · 기관총 Lv.${vehGunLv() + 1}` : ''}`, x0 + 10, y0 + 19);
  c.fillStyle = '#a8a090'; c.font = '12px "Noto Sans KR",sans-serif'; c.fillText('내구도', x0 + 10, y0 + 42);
  c.fillStyle = '#2a261e'; c.fillRect(x0 + 58, y0 + 32, 150, 11); c.fillStyle = hf > 0.5 ? '#9be15d' : hf > 0.25 ? '#ffb347' : '#ff5a4a'; c.fillRect(x0 + 58, y0 + 32, 150 * clamp(hf, 0, 1), 11);
  const cap = vehK().cargo; c.fillStyle = '#a8a090'; c.fillText(`화물 ${n}/${cap}`, x0 + 10, y0 + 62);
  for (let k = 0; k < cap; k++) { c.fillStyle = k < n ? '#c8913a' : '#2a261e'; c.fillRect(x0 + 70 + k * (cap > 6 ? 11 : 22), y0 + 52, cap > 6 ? 9 : 18, 12); }
  c.fillStyle = '#8a8270'; const ab = vehK().abil; c.fillText(S.veh.kind === 'scout' ? '[K] 하차 · [L] 정박지 탐색' : ab ? `[K] 하차 · [L] ${VEH_ABIL[ab].name}${G.vehAbCd > 0 ? ' ' + Math.ceil(G.vehAbCd) + '초' : ' 준비'}${ab === 'nitro' && G.vehNitro > 0 ? ' (가속 중)' : ''}${ab === 'mortar' && G.vehStill > 1.5 ? ' · 보급 회복 중' : ''}` : '[K] 하차', x0 + 10, y0 + 81);
}
function bastionUpdate(dt) { carrierTick(dt); fortMarchTick(dt); vehDropTick(dt); vehTick(dt); vehAbilTick(dt); vehDevTick(dt); if (G.vehDock) { for (const d of G.vehDock) d.t -= dt; G.vehDock = G.vehDock.filter(d => d.t > 0); if (!G.vehDock.length) G.vehDock = null; } }
