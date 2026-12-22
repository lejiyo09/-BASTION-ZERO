'use strict';
// ============================================================================
// 진행 페이스 — 초반은 배우는 시간, 중반은 확장, 후반은 시험.
//   · 진행 단계 p: 0(정상화 직후) · 0.5(첫 중계 장치 진행) · 1(첫 복구) · 1.5(두 번째 진행) · 2 · 2.5 · 3(최종장)
//   · 기지 정상화 후 300초 습격 유예 (S.pace.grace — 저장됨)
//   · 습격 규모 목표 범위 / 습격 간격 / 특수 적 등장 조건 / 새 적 첫 조우 알림
// 저장: S.pace = { grace, raids, intro: {type: true} }
// ============================================================================
const PACE_GRACE = 300;
const RAID_WARN = 90;          // 습격 사전 경고 (초)
const RAID_LIVE = 46;          // 한 습격이 동시에 유지하는 최대 개체 수 (나머지는 차례로 합류)
// 진행 단계별 습격 규모 [최소, 최대]
const PACE_BANDS = [[0, [8, 12]], [0.5, [8, 12]], [1, [12, 18]], [1.5, [18, 26]], [2, [18, 26]], [2.5, [22, 32]], [3, [30, 60]]];
const BASIC_FOES = ['swarm', 'brute', 'bloater']; // 2026-12-22: 스피터(원거리)는 기본 적에서 뺐다 — 특수 개체로 소수만

function paceNormalize() { const p = S.pace = S.pace || {}; p.grace = p.grace || 0; p.raids = p.raids || 0; p.intro = p.intro || {}; return p; }
function relaysDone() { return RELAY_ORDER.filter(k => S.story.relays[k].st === 'done').length; }
function paceProgress() {
  const st = S.story; if (!st || st.ch === 0) return 0;
  if (st.ch >= 2 || st.ending) return 3;
  const done = relaysDone();
  const working = RELAY_ORDER.some(k => ['weak', 'guardian', 'ready'].includes(st.relays[k].st));
  return Math.min(2.5, done + (working ? 0.5 : 0));
}
function paceBand(p) { let b = PACE_BANDS[0][1]; for (const [k, v] of PACE_BANDS) if (p >= k) b = v; return b; }
// 기지 정상화 직후 호출 (startChapter1)
function paceStartGrace() { paceNormalize().grace = PACE_GRACE; }
function paceInGrace() { return !!(S.pace && S.pace.grace > 0); }

// 습격 규모: 진행 단계 범위 안에서 지역 위협 · 경계 등급 · 누적 습격 수로 점차 커진다 (폭발적 증가 없음)
function paceRaidSize(th) {
  const pc = paceNormalize(), p = paceProgress(), [lo, hi] = paceBand(p);
  const f = clamp(0.4 * Math.min(1, th / 80) + 0.35 * ((G.ddLv || 0) / 5) + 0.25 * Math.min(1, pc.raids / 6), 0, 1);
  let size = Math.round(lo + (hi - lo) * f);
  if (p >= 3) size += Math.round(Math.min(15, Math.max(0, minutes() - 60) / 6)); // 최종장 이후 장기전: 조금 더
  if (S.story.ending === 'C') size = Math.round(size * 0.7);
  if (S.story.final === 'C') size = Math.round(size * 0.7); else if (S.story.final === 'D') size = Math.round(size * 0.85);
  return Math.max(4, size);
}
// 습격 간격: 초반 240~300 → 중반 180~240 → 후반 120~180 (진행 단계에 따라 완만하게)
function paceRaidInterval() {
  const p = paceProgress(), mid = 270 - (p / 3) * 120;
  return mid + rand(-30, 30);
}
// 정예 확률 · 체력 배율 완화 (초반)
function paceEliteMul() { const p = paceProgress(); return S.story && S.story.ch === 0 ? 0 : p < 1 ? 0.35 : p < 2 ? 0.7 : 1; }

// 특수 적 등장 조건: 대응 수단이 주어진 뒤부터 비중을 늘린다
function paceGate(w) {
  const p = paceProgress(), U = S.unlocks || {};
  const has = (t) => S.structs.some(s => !s.wreck && s.type === t);
  const walls = S.structs.filter(s => !s.wreck && STRUCTS[s.type].cat === 'wall').length;
  const ramp = (ok, full) => !ok ? 0 : p >= full ? 1 : 0.5;
  const m = {
    flyer: ramp(U.flak || has('flak') || p >= 2, 1.5),          // 대공포 해금 이후
    burrower: ramp(p >= 1 && walls >= 10, 2),                   // 방벽 방어를 익힌 뒤
    disruptor: ramp(p >= 1, 2),                                 // 포탑 복구·재배치 기회 이후
    sapper: ramp(p >= 0.5 && (has('gen') || has('pwrcore')) && S.structs.some(s => STRUCTS[s.type].cat === 'prod'), 1.5),
    healer: ramp(p >= 1.5, 2.5), bulwark: ramp(p >= 1.5, 2.5),  // 중반 이후 집단 전술
    artillery: ramp(p >= 1.5 && (U.mortar || U.sniper || has('mortar') || has('sniper') || p >= 2), 2.5),
    shieldbug: ramp(p >= 0.5, 1.5), splitter: ramp(p >= 0.5, 1.5), brood: ramp(p >= 1, 2),
  };
  for (const k in m) if (w[k]) w[k] *= m[k];
  return w;
}
// 한 습격 안에서 처음 보는 특수 적은 1종만 — 나머지 신종은 기본 적으로 바꾼다
function paceComposition(size, weights) {
  const q = [], fresh = new Set();
  for (let k = 0; k < size; k++) {
    let t = wpick(weights);
    if (!BASIC_FOES.includes(t) && !(S.codex[t] && S.codex[t].seen) && !fresh.has(t)) { if (fresh.size >= 1) t = k % 3 ? 'swarm' : 'brute'; else fresh.add(t); }
    q.push(t);
  }
  // 일반 적 먼저, 특수 적은 뒤 파도로 (특수 적이 한꺼번에 몰리지 않게 섞음)
  const basic = q.filter(t => BASIC_FOES.includes(t)), spec = q.filter(t => !BASIC_FOES.includes(t));
  const head = basic.splice(0, Math.ceil(basic.length * 0.55));
  const tail = []; while (basic.length || spec.length) { if (spec.length) tail.push(spec.shift()); if (basic.length) tail.push(basic.shift()); if (basic.length) tail.push(basic.shift()); }
  return { list: head.concat(tail), split: head.length };
}
// 새로운 적과 처음 만날 때: 알림 + 표시
function paceIntro(e) {
  const pc = paceNormalize(); if (pc.intro[e.type] || BASIC_FOES.includes(e.type) || e.type === 'nest' || isBossE(e) || !ENEMIES[e.type] || ENEMIES[e.type].still) return;
  if (d2(e.x, e.y, S.player.x, S.player.y) > 900 * 900) return;
  pc.intro[e.type] = true;
  const d = ENEMIES[e.type];
  notify(`새로운 적: ${d.name} — ${d.desc || ''}`, 'warn');
  logEvent(`새로운 적 조우: ${d.name}. ${d.desc || ''}`, 'info');
  e.introT = 4; (G._intro = G._intro || []).push(e);
}
function drawPaceIntro(c) {
  if (!G._intro || !G._intro.length) return;
  G._intro = G._intro.filter(e => e.introT > 0 && !e.dead);
  for (const e of G._intro) {
    e.introT -= 1 / 60;
    const a = Math.min(1, e.introT);
    c.strokeStyle = `rgba(255,211,106,${a})`; c.lineWidth = 3; c.setLineDash([8, 6]);
    c.beginPath(); c.arc(e.x, e.y, e.r + 16 + Math.sin(G.t * 6) * 4, 0, TAU); c.stroke(); c.setLineDash([]);
    c.font = 'bold 12px "Noto Sans KR",sans-serif'; c.textAlign = 'center'; c.lineWidth = 3; c.strokeStyle = `rgba(0,0,0,${a})`;
    c.strokeText('신종 · ' + ENEMIES[e.type].name, e.x, e.y - e.r - 22); c.fillStyle = `rgba(255,211,106,${a})`; c.fillText('신종 · ' + ENEMIES[e.type].name, e.x, e.y - e.r - 22);
  }
}
function paceTick() { // 0.5초마다: 근처에 처음 보이는 특수 적 알림
  if (!S.pace) paceNormalize();
  const P = S.player;
  for (const e of G.eGrid.query(P.x, P.y, 900, G.tmp3)) if (!e.dead && !S.pace.intro[e.type]) paceIntro(e);
}
