'use strict';
// ============================================================
// 전투 밸런스 패스 1 (A2) — 총기 상향 · 마법 자동 장비 하향
// 한곳에서만 적용한다: 총기는 불러올 때 GUN 기본값을 한 번 고치고(이중 적용 없음),
// 마법 장비는 wStats() 에서 AUTO_BAL 배율 한 번 + 장비별 코드 조정(equip.js).
// 원래 값은 GUN_BASE 에 남겨 둔다 — 이후 파츠 체계(총기 개편)가 이 층을 갈아 끼울 수 있게.
// 측정 근거: COMBAT_BALANCE_REPORT.md
// ============================================================
// dmg: 기본 피해 배율 · rl: 재장전 시간 배율(5~12% 단축) · 기타: 역할별 보정
const GUN_BAL = {
  scatter:  { dmg: 1.19, rl: 0.92, note: '근거리 산탄 +19% (펠릿 수는 그대로), 재장전 -8%' },
  revolver: { dmg: 1.15, rl: 0.92, weak: 2.1, note: '탄 피해 +15%, 약점 배율 2.0→2.1, 재장전 -8%' },
  burst:    { dmg: 1.09, rl: 0.93, cd: 0.95, note: '탄 피해 +9%, 점사 후 재사격 -5%, 재장전 -7%' },
  smg:      { dmg: 1.17, rl: 0.95, note: '탄 피해 +17%, 재장전 -5%' },
  battle:   { dmg: 1.15, rl: 0.93, note: '탄 피해 +15%, 재장전 -7%' },
  mg:       { dmg: 1.13, rl: 0.9, heat: 0.92, note: '탄 피해 +13%, 과열 -8%, 재장전 -10% (이동 감속 유지)' },
  sniper:   { dmg: 1.13, rl: 0.95, heavyM: 1.06, note: '탄 피해 +13%, 정예·중장갑·보스에게 추가 ×1.06, 재장전 -5%' },
  launcher: { dmg: 1.12, rl: 0.95, note: '직격·폭발 피해 +12%, 재장전 -5% (탄약 희소성 유지)' },
  harpoon:  { dmg: 1.12, rl: 0.95, pin: 1.1, note: '피해 +12%, 고정 시간 +10%, 재장전 -5%' },
  rail:     { dmg: 1.1, rl: 0.95, note: '충전 피해 +10%, 재장전 -5%' },
};
const GUN_BASE = {};
for (const k in GUN) {
  const d = GUN[k], m = GUN_BAL[k]; GUN_BASE[k] = { dmg: d.dmg, rl: d.rl, cd: d.cd, weak: d.weak, heat: d.heat, pin: d.pin };
  if (!m) continue;
  d.dmg = Math.round(d.dmg * m.dmg * 10) / 10;
  d.rl = Math.round(d.rl * m.rl * 100) / 100;
  if (m.cd) d.cd = Math.round(d.cd * m.cd * 1000) / 1000;
  if (m.weak) d.weak = m.weak;
  if (m.heat) d.heat = d.heat * m.heat;
  if (m.pin) d.pin = d.pin * m.pin;
  d.balM = m.dmg;          // 산탄 펠릿 공식(8+3·숙련)처럼 d.dmg 를 쓰지 않는 피해에 곱한다
  if (m.heavyM) d.heavyM = m.heavyM;
}
// 마법·공명 자동 장비: 피해 배율 (둔화·빙결·넉백·보호막·투사체 차단 같은 효과는 이 배율과 무관)
const AUTO_BAL = {
  spear:     { dmg: 0.85, note: '창 피해 -15%, 연쇄 피해 계수 0.7→0.6 (실질 연쇄 -27%)' },
  censer:    { dmg: 0.8,  note: '화구 접촉 -20%, 화상 계수 0.45→0.38. 진화 화염 장판·궤도는 유지' },
  frostseal: { dmg: 0.8,  note: '파편/서리 창 피해 -20%. 냉각·빙판 유지' },
  voidtome:  { dmg: 0.85, note: '표식 타격 -15%, 공허 폭발 추가 ×0.9 (폭발 -24%). 표식 축적·연쇄 붕괴 유지' },
  thorns:    { dmg: 0.8,  note: '가시 지대 초당 피해 -20%. 묶기·울타리 유지' },
  lantern:   { dmg: 0.82, note: '유령 불꽃 -18%, 수확(처형) 기준 체력 15%→12%, 영혼 폭발 -18%' },
  chakram:   { dmg: 0.78, note: '왕복 타격 -22%. 경로·쌍월 유지' },
  bell:      { dmg: 0.8,  note: '충격파 -20%. 넉백·기절·전격탑 공명 유지' },
  hourglass: { dmg: 0.8,  note: '방출 기본 피해 -20%, 누적 피해 환원 0.3→0.22. 둔화·정지 유지' },
  sprite:    { dmg: 0.8,  note: '결정탄 -20%. 독액 차단·보호 유지' },
};
// 장비 1개의 피해 배율(wStats.mul) 부드러운 상한. 적용 순서는 COMBAT_BALANCE_REPORT.md 참고
const WMUL_SOFTCAP = 4.5;
// 2차 하향(A2b, 2026-12): 마법 장비가 여전히 실총보다 편하고 강하다는 피드백 — 피해 ×0.78 · 발동 간격 ×1.15 (초당 피해 약 -32%).
// 무리 상대로 특히 강했던 공허 마도서 · 가시 · 차크람은 피해 ×0.9 를 더 곱한다 (실질 약 -39%). 효과(둔화 · 빙결 · 넉백 등)는 그대로.
const AUTO_BAL2 = { dmg: 0.78, cd: 1.15, crowd: { voidtome: 0.9, thorns: 0.9, chakram: 0.9 } };
const autoBalMul = b => (AUTO_BAL[b] ? AUTO_BAL[b].dmg * AUTO_BAL2.dmg * (AUTO_BAL2.crowd[b] || 1) : 1);
const autoBalCd = b => (AUTO_BAL[b] ? AUTO_BAL2.cd : 1);
