'use strict';
// ============================================================
// 전투 밸런스 패스 1 (A2) — 총기 상향
// 한곳에서만 적용한다: 총기는 불러올 때 GUN 기본값을 한 번 고치고(이중 적용 없음),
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
// 장비 1개의 피해 배율(wStats.mul) 부드러운 상한. 적용 순서는 COMBAT_BALANCE_REPORT.md 참고
const WMUL_SOFTCAP = 4.5;
