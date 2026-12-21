# 총기 시스템 감사 (PHASE 0) — 개편 전 코드 분석

기준: `world-rebuild` 브랜치 266d8d6 (개편 직전). 실제 코드를 읽고 정리했다.

## 1. 개편 전 구조

| 영역 | 위치 | 내용 |
|---|---|---|
| 총기 원형 | `js/items.js` `GUN` | 가상 계열 10종: scatter(증기 산탄총) · revolver · burst · smg · battle · mg · sniper · launcher · harpoon · rail. 계열마다 mode/cd/rl/dmg/sp/life/spread/recoil/mag/ammo, 개조(전문화) `mods` 목록 |
| 등급 | `items.js` `RARITY` | 일반~프로토타입 5단계. 피해 배율(mul) · 옵션 수(aff) · 모듈 슬롯(slots) |
| 옵션 · 모듈 | `items.js` `AFFIX`, `MODULES` | 무작위 옵션(피해 %, 연사 %, 탄창 % 등), 장비 모듈(m_mag 등) |
| 밸런스 | `js/balance.js` `GUN_BAL` | A2 에서 계열별 피해·재장전 보정 |
| 인스턴스 | `js/equip.js` `newItem` | `{uid,k:'wpn',b,r,dur,aff,mods,mag,sp}` |
| 능력치 | `equip.js` `wStats` · `gunStats` | wStats: 등급×내구×옵션×단조×숙련×연구 배율 / gunStats: 탄창·연사·재장전·확산·반동 (개조·옵션·모듈·연구) |
| 발사 | `equip.js` `gunUpdate` · `fireGun` | 모드 semi/auto/burst/charge, `switch(it.b)` 로 계열마다 다른 투사체 |
| 탄약 | `items.js` `AMMO` | 공용 보유량 4종(light/shell/heavy/special). 총은 `GUN[b].ammo` 하나만 씀 |
| 외형 | `js/art4.js` `GUN_LOOK` · `drawGunSide` · `itemIcon` · `buildGunHeld` | 계열별 고정 그림. 아이콘 캐시 열쇠 `k:b:size` |
| 손에 든 총 | `js/human.js` `drawCommander` | `HUMAN.wep[계열]` |
| 인벤토리 | `js/invui.js` | `statLines`, `detailHtml`, 개조대(modbench) 화면 |
| 제작 · 수리 · 분해 | `js/craft.js` | `recipeCost`, `repairItem`(dur=100), `dismantle`(모듈 반환) |
| 전리품 | `js/loot.js` | `rollLoot` (등급 굴림), `dropAmmo`, 보스 보상 `BOSS_LOOT` |
| 상단 | `js/merchant.js` | 무기 1점 (등급 1~2) |
| 연구 연동 | `research2.js` `RAPID_GUNS`·`PRECISE_GUNS`·`FEED_RL`, `lab.js` `weaponResLv`·`weaponEvo` | 계열 ID 로 조회 |
| 적 반응 | `entities.js` `pickTarget` | 소음 개념 없음 |
| 저장 | `data.js` `SAVE_VERSION=5`, `world.js` `loadGame` 버전 사슬, `invNormalize` | |

## 2. 작업지시서 대비 문제점

1. 총이 실총이 아니라 가상 계열이었다. 같은 계열은 등급·옵션으로만 달랐다 (RPG 등급).
2. 파츠가 없었다. "모듈"은 총의 구조와 무관한 수치 보정이었다.
3. 호환성 개념이 없었다.
4. 탄약은 총 계열당 하나, 탄종이 없었다.
5. 상태는 내구도 하나뿐이었다 (오염·마모·걸림 없음).
6. 외형은 계열별 고정 그림이라 구성이 바뀌어도 그대로였다.
7. 성능 계산이 `gunStats` 와 `fireGun` 안의 `switch` 로 나뉘어, 인벤토리 표시와 실제 발사가 어긋날 수 있었다 (예: 산탄 펠릿 수는 숙련도로 fireGun 안에서만 계산됐다).

## 3. 변경 대상 파일과 회귀 위험

| 파일 | 변경 | 회귀 위험 |
|---|---|---|
| `js/firearms.js` (새 파일) | 데이터 · 호환 · 계산기 · 발사 · 정비 · 변환 · 전리품 | 새 코드 |
| `js/armory.js` (새 파일) | 외형 조립 · 무기고 UI | 새 코드 |
| `js/equip.js` | newItem 분기, gunStats 위임, 재장전/걸림, 발사 위임, 숙련 계열, 무게→이동 | 높음 — 모든 총 사용 경로. 특수 장비(launcher/harpoon/rail)와 마법 장비는 기존 경로 유지 |
| `js/world.js` | v5→v6 버전 사슬 · 백업 | 중간 — 저장 불러오기 |
| `js/data.js` | SAVE_VERSION 6 | 중간 |
| `js/loot.js` · `interior.js` · `merchant.js` | 실총·부품·특수탄 공급 | 중간 — 드롭 비율 |
| `js/craft.js` | 수리 상한(마모), 분해 시 부품 반환 | 중간 |
| `js/invui.js` · `art4.js` · `human.js` | 표시 · 아이콘 · 손에 든 총 | 낮음 |
| `js/entities.js` · `facilities.js` | 소음 반응, 특수탄 픽업 | 낮음 |
| `js/main.js` | 키 (I 발사 모드, `,` 무기고), Esc | 낮음 |
| `js/underpass.js` | 전술 조명 → 손전등 범위 | 낮음 |
| `js/tutor.js` | 탄약 안내 조건 | 낮음 |

## 4. 범위 밖 (이번에 건드리지 않음)

방어구, 월드, 차량, 잠수, 마법 장비, 가상 특수 장비(유탄 발사기 · 작살총 · 레일건) — 지시서 범위가 총기뿐이고, 이 셋은 실총이 아니므로 그대로 둔다.
