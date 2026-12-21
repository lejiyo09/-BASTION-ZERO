'use strict';
// ============================================================================
// 몬스터 강화 (A4) — 난이도 배율은 이 파일 한 곳에서만 계산한다.
//   · foeScale(type, elite): 진행 단계(paceProgress) 곡선 × 역할 계수 → { h, d }
//     spawnEnemy 에서 기존 hpMul(threat) · 위협 피해 배율 위에 한 번만 곱한다 (hpMul 자체는 그대로).
//   · 보스 · 수호자: 저장된 체력 값을 건드리지 않도록 '받는 피해 배율'로 내구도를 올리고 (bossDurMul),
//     주요 공격 피해는 BD(n, e)로 올린다. 경고 표시 · 안전 구역 · 회피 시간은 그대로.
//   · 후반 조합 습격: raidCombos() 가 paceComposition 결과에 2~3종 조합을 끼워 넣는다 (paceGate 통과한 종만).
// ============================================================================
// 진행 단계별 기본 배율 [p, 체력, 피해] — 프롤로그(ch 0)는 따로
const FOE_CURVE = [[0, 1.13, 1.09], [1, 1.20, 1.12], [2, 1.26, 1.15], [2.5, 1.30, 1.17], [3, 1.40, 1.22]];
const FOE_PRO = [1.07, 1.02];
// 역할 계수: 기본 배율의 '증가분'에 곱한다 (1 = 그대로, 0.7 = 증가분의 70%)
const FOE_ROLE = {
  swarm: { h: 0.7, d: 0.8 },      // 무리로 압박하는 약한 적 — 증가 최소
  flyer: { h: 0.8, d: 0.9 }, splitter: { h: 0.9, d: 1 }, burrower: { h: 1, d: 1 },
  spitter: { h: 0.85, d: 1 }, artillery: { h: 1, d: 1 },          // 원거리: 체력보다 화력 (예고는 그대로)
  brute: { h: 1.25, d: 1.1 }, nestguard: { h: 1.25, d: 1.1 },     // 돌파 압박
  bulwark: { h: 1.3, d: 0.8 }, shieldbug: { h: 1.15, d: 1 },      // 보호 탱커
  healer: { h: 1.15, d: 0.6 }, brood: { h: 1.2, d: 0.6 },         // 우선 제거 목표 — 오래 버티게
  sapper: { h: 0.9, d: 1 }, bloater: { h: 1, d: 1 }, disruptor: { h: 1.1, d: 0.8 },
};
const ELITE_SCALE = 0.5; // 정예는 이미 체력 4배 · 피해 1.6배 — 증가분의 절반만
function foeStage() {
  const st = S.story;
  if (!st || st.ch === 0) return { h: FOE_PRO[0], d: FOE_PRO[1] };
  const p = paceProgress();
  let a = FOE_CURVE[0], b = FOE_CURVE[FOE_CURVE.length - 1];
  for (let i = 0; i < FOE_CURVE.length - 1; i++) if (p >= FOE_CURVE[i][0] && p <= FOE_CURVE[i + 1][0]) { a = FOE_CURVE[i]; b = FOE_CURVE[i + 1]; break; }
  const k = b[0] > a[0] ? clamp((p - a[0]) / (b[0] - a[0]), 0, 1) : 1;
  let h = lerp(a[1], b[1], k), d = lerp(a[2], b[2], k);
  if (p >= 3) { const m = Math.max(0, minutes() - 60); h += Math.min(0.12, m / 300); d += Math.min(0.06, m / 600); } // 엔드게임 장기전: 최대 +52% / +28%
  return { h, d };
}
function foeScale(type, elite) {
  const s = foeStage(), r = FOE_ROLE[type] || { h: 1, d: 1 }, q = elite ? ELITE_SCALE : 1;
  return { h: 1 + (s.h - 1) * r.h * q, d: 1 + (s.d - 1) * r.d * q };
}

// ---------- 보스 · 수호자 ----------
// 초반 세 수호자(잔향 거신 · 역병 모체 · 감시자 7호)는 성장 장비가 부족해도 공략 가능하도록 낮게
function bossTier(e) { return e && e.type === 'guardian' && e.gk && !e.arc ? 'early' : 'main'; }
const BOSS_DUR = { early: 1.12, main: 1.2 }, BOSS_ATK = { early: 1.08, main: 1.15 }, CORE_DUR = 1.15;
function bossDurMul(e) { return 1 / (e.type === 'core' || e.type === 'pylon' ? CORE_DUR : BOSS_DUR[bossTier(e)]); }
function BD(n, e) { return n * BOSS_ATK[bossTier(e)]; }

// ---------- 후반 조합 습격 ----------
// 특수 적이 개별로만 오지 않고 2~3종이 한 무리로 — 구성원은 모두 paceGate 를 통과한 종이어야 한다
const RAID_COMBOS = {
  breach: { p: 1.5, name: '돌파조 (브루트 + 스웜)', m: ['brute', 'swarm', 'swarm', 'swarm', 'splitter'] },
  shield: { p: 2, name: '보호조 (방벽충 + 치유충)', m: ['bulwark', 'healer', 'swarm', 'swarm', 'spitter'] },
  jam: { p: 2, name: '교란조 (교란체 + 자폭충 + 브루트)', m: ['disruptor', 'sapper', 'sapper', 'brute'] },
  siege: { p: 2, name: '포격조 (포격체 + 근접 압박)', m: ['artillery', 'brute', 'swarm', 'swarm'] },
};
function raidCombos(comp, weights, size) {
  const p = paceProgress(); if (p < 1.5 || size < 16) return comp;
  const ok = Object.keys(RAID_COMBOS).filter(k => RAID_COMBOS[k].p <= p && RAID_COMBOS[k].m.every(t => BASIC_FOES.includes(t) || (weights[t] || 0) > 0 && S.codex[t] && S.codex[t].seen));
  if (!ok.length) return comp;
  const n = Math.min(ok.length, p >= 3 ? 2 : 1), list = comp.list.slice(), names = [];
  for (let c = 0; c < n; c++) {
    const k = ok.splice((Math.random() * ok.length) | 0, 1)[0], C = RAID_COMBOS[k];
    // 후속 무리(2파)를 n 구간으로 나눠 구간마다 하나 — 조합끼리 겹쳐 덮어쓰지 않는다. 총 개체 수는 그대로
    const seg = Math.floor((list.length - comp.split) / n), s0 = comp.split + c * seg;
    if (seg < C.m.length) break;
    const at = s0 + ((Math.random() * (seg - C.m.length + 1)) | 0);
    for (let q = 0; q < C.m.length; q++) list[at + q] = C.m[q] + '@' + k + c;
    names.push(C.name);
  }
  return { list, split: comp.split, combos: names };
}
// 조합 구성원 생성 시: 같은 조합끼리 묶고 역할을 준다
function comboOnSpawn(e, tag, raid) {
  const k = tag.replace(/\d+$/, ''); e.combo = k;
  raid.cl = raid.cl || {};
  const L = raid.cl[tag] = raid.cl[tag] || {};
  if (k === 'breach') { if (e.type === 'brute') L.lead = e; else if (L.lead && !L.lead.dead) e.escort = L.lead; } // 스웜이 브루트가 뚫은 곳을 따라 들어온다
  if (k === 'shield') { if (e.type === 'bulwark') L.lead = e; else if (L.lead && !L.lead.dead && e.type !== 'healer') e.escort = L.lead; }
  if (k === 'jam' && (e.type === 'sapper' || e.type === 'brute')) e.jamT = true;      // 교란 중 발전기 · 시설을 노린다
  if (k === 'siege' && e.type !== 'artillery') e.siegeT = true;                       // 포격체가 몰아낸 플레이어의 퇴로를 막는다
}
// foeTarget 앞단 보정 (foes2.js 에서 호출)
function comboTarget(e) {
  if (e.jamT && !G.dg && !e.ib) {
    let best = null, bd = 1100 * 1100;
    for (const s of G.sGrid.query(e.x, e.y, 1100, G.tmp3)) { if (s.wreck) continue; const T = STRUCTS[s.type]; if (!(s.type === 'gen' || s.type === 'pwrcore' || T.cat === 'prod')) continue; const dd = d2(e.x, e.y, s.x, s.y); if (dd < bd) { bd = dd; best = s; } }
    if (best) return best;
  }
  if (e.siegeT && !G.dg && !e.ib) { const P = S.player; if (!P._down && d2(e.x, e.y, P.x, P.y) < 650 * 650) return P; }
  return null;
}
