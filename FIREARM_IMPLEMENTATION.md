# 총기 시스템 구현 (FIREARM_IMPLEMENTATION)

## 파일

| 파일 | 역할 |
|---|---|
| `js/firearms.js` (새) | 구경 `FA_CAL` · 탄종 `FA_LOAD` · 모델 `FA_MODEL`(WeaponDefinition) · 파츠 `FA_PART`(PartDefinition, 탄창 = MagazineDefinition 포함) · 호환 `faCanFit`/`faTags`/`faPruneDeps`(CompatibilityDB) · 인스턴스 `faInit`(WeaponInstance) · 계산기 `faStats`(WeaponStatsCalculator) · 발사 `faFire` · 소음 `faNoise` · 걸림/정비/프리셋 · 저장 변환 `faNormalizeInv`/`faFromLegacy` · 전리품 `faRollGun`/`faRollPart`/`faRollSpecialAmmo` |
| `js/armory.js` (새) | 외형 조립 `faDrawSide`/`faDrawFit`/`faHeldKey`/`faDrawPartIcon`(WeaponVisualAssembler) · 인벤토리 상세 줄 · 무기고 UI |
| `js/equip.js` | `newItem` 실총 분기(구 계열 ID 도 실총으로), `gunStats` → `faStats` 위임, 재장전 → `faStartReload`, 걸림 시 사격 불가, 발사 모드 `gunMode`, `fireGun` → `faFire`, 숙련/진화는 기존 계열(`faArk`), 손에 든 총 무게 → 이동 속도, 전환 시간 = 조준 시간, 키 `fmode`(I) · `armory`(,) |
| `js/world.js` · `js/data.js` | SAVE_VERSION 6, v5 백업 |
| `js/loot.js` | 총 드롭: 장소 계열별 실총 + 무작위 부착물, 새 종류 `fpart`, 특수탄 픽업, 보스 보상 총에 부착물 |
| `js/interior.js` | 무기 보관 가구 · 공구함 · 작업대에서 부품 |
| `js/merchant.js` | 실총 1정 + 부품 2점 판매 |
| `js/craft.js` | 수리 상한(마모), 수리 시 마모 증가, 분해 시 부품·탄 먼저 반환, 부품 분해 값 |
| `js/invui.js` | 상세 줄(계산기 값), 부품 상세(효과·규격·맞는 총), [무기고] 버튼, 특수탄 표시, 탄약 HUD(탄종·발사 모드·걸림), 개조대에서 실총 제외 |
| `js/art4.js` · `js/human.js` | 아이콘 · 지휘관이 든 총을 조립 외형으로, 특수탄 픽업 색, 조준선 "걸림" |
| `js/entities.js` · `js/facilities.js` | 총성 반응(`pickTarget`), 특수탄 줍기 |
| `js/main.js` | I · `,` 키, Esc 로 무기고 닫기 |
| `js/underpass.js` | 전술 조명 → 손전등 범위 |
| `js/tutor.js` | 탄약 안내 조건 |
| `index.html` · `sw.js` | 스크립트 · CSS · 캐시 목록 |

## 인스턴스 구조

```js
{ uid, k:'wpn', b:'m4a1', r:0, dur, mag, src, t, raw,
  fa: { p: { barrel:{uid,k:'fpart',b:'ar_145',…}, muzzle:{…}, … },  // 파츠는 그 자체로 아이템 (uid 유지)
        load:'std', fm:'auto', dirt:0, wear:0, jam:false, legacy?:{b,r,sp,aff} } }
```

파츠가 독립 아이템(uid)이라 장착 · 분리 · 분해 · 사망 가방 · 버리기에서 **같은 아이템이 이동**한다. 새로 만들거나 지우지 않는다. 프리셋 불러오기도 가방·보관함에 있는 부품만 옮겨 단다.

## 흐름

- 발사: `gunUpdate` → (걸림이면 중단) → `gunMode` → `fireGun` → `faFire(it, faStats(it), wStats(it))`. 투사체의 피해·탄속·수명(사거리)·관통·약점·중장갑 배율은 모두 `faStats` 값에서 나온다.
- 표시: 인벤토리 · 무기고 · 비교 · HUD · 조준선 모두 `gunStats(it)` = `faStats(it)`.
- 비교: `faStats(it, {with:{slot:pid}})` — 원본을 바꾸지 않고 가정 구성으로 계산.
- 외형: `faLookKey(it)` = 모델 + 파츠 ID → 아이콘 캐시, `HUMAN.wep['fa:'+key]`.

## 새 총 추가하기

1. `FA_MODEL` 에 항목 추가: `name`, `cat`, `cal`(FA_CAL 에 있는 구경, 없으면 FA_CAL 에 구경과 탄약 보유량 pool 추가), `modes`, `real`(**확인된 사실만**), `g`(게임 값), `tags`, `slots`, `def`, `look`.
2. 그 총 전용 부품(탄창 등)이 필요하면 `FA_PART` 에 추가하고 `fits` 에 그 총의 태그를 넣는다.
3. 전리품에 나오게 하려면 `FA_LOOT` 의 장소 계열 배열에 ID 추가.
4. 전투·UI 코드는 고치지 않는다 — 등록 루프가 `GUN`/`WEAPONS` 에 넣고, 계산기·외형·무기고가 자동으로 다룬다.

## 새 부품 추가하기

`FA_PART` 에 `{ name, slot, fits:[규격], gives?:[규격], fx:{…배율}, look:{…}, src:[장소] }`. `fx` 키는 `faStats` 가 읽는 것만 쓴다 (dmgM spM rangeM spreadM recoilM recovM rlM readyM wt noiseM flashM rel cap pen wzM light dirt). 외형만 바뀌는 부품은 만들지 않는다.

## 테스트

`tests/world-rebuild/p11.js` (README 참고). 결과는 `FIREARM_TEST_RESULTS.md`.
