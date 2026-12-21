# BASTION ZERO — WORLD REWORK AUDIT (Phase 0)

작업 브랜치: `world-rebuild` (main `e5c6bb2` 에서 분기, main 은 건드리지 않음 · 배포하지 않음)

## 1. 기존 구조 분석 (리워크 전, main e5c6bb2)

| 항목 | 리워크 전 값 | 위치 |
|---|---|---|
| 세계 크기 | 60,000 × 60,000 (30×30 영토, 영토 2000) | `data.js` `SECT/GW/GH/WORLD` |
| 영토 메타 | `SECTORS[900]` 배열, 전부 시작 시 생성 | `data.js` |
| 영토 상태 | `S.sectors[900]` 배열, 새 게임 시 시드 난수열로 전부 생성 | `world.js newWorld/genSector` |
| 지형 | `genTerrain()` 가 900영토 전부의 바위·위험지대·장식·건물을 한 번에 생성 | `world.js`, `terrain.js` |
| 길찾기 격자 | 세계 전체 50단위 격자 1240×1200 (`NAVS/NAVD`) | `nav.js` |
| 안개 | 240×240 문자열 (`S.fog`) + 세계 크기 캔버스 | `world.js` |
| 영토 그래프 | `SGRAPH[900]` 배열 (능선·고개·지하 통로) | `world.js buildSectorGraph` |
| 철도 | 개척지 외곽 순환선 + 도로 (`RAIL_LINES`), 역 발견 시 고속 이동 | `links.js` |
| 저장 | `localStorage['bastion_zero_save_v1']`, `SAVE_VERSION = 4`, 체인 v1→v2→v3→v4, 각 단계 `_vN_backup` | `world.js loadGame` |
| 요새 이동 | 48 px/s, 영토 그래프 경로(`orderFortress`), 지하 통로 불가 | `world.js` |
| 건물 내부 / 던전 | 내부 = x ≥ WORLD 의 띠, 던전 = 별도 좌표 + 바깥 개체 보관 | `interior.js`, `dungeon.js` |

### 전역 배열 · 전체 순회 (1,000,000 세계에서 그대로 두면 깨지는 곳)
- `SECTORS.length`, `S.sectors.length` 로 도는 반복문: `bases.js`, `threat2.js`, `story.js`(B 정책 전체 공개), `ui.js` 지도
- `GW` 로 세계 전체 격자선을 그리는 곳: `main.js`, `ui.js`
- 세계 크기 캔버스: 안개(`fogCanvas`), 영토 색조(`ground.js drawTerritoryTint`), 지도 바탕(`mapBase`)
- 길찾기 배열 인덱스를 직접 계산하는 곳 (`(y/NAV)|0) * NAVC` 등): `art2.js, main.js, prologue.js, ui.js, interior.js`
- 지역 번호를 쓰는 테이블: `SECTOR_TERR`, `SECTOR_GK` (terrain.js), 퀸 영역(queen.js), 외곽 지하 통로(links.js)

### 저장 데이터 중 좌표 / 영토 번호를 가진 필드 (v4 세이브에서 직접 확인)
- 좌표 `{x,y}`: player, fortress(+tx/ty, route), structs[], sectors[].site/nests/caches/survivor/outpost, cmd, merchant, track, ground[], lootBags[], colony.residents, story(extraCaches 등), wev.list, dungeon.pos.*, bases[], recruit.walkers[], bldPos.*
- 좌표 배열 `[x,y]`: linkPos 값
- 영토 번호(값): colony.residents[].home, colony.scouts[].sec, merchant.sec, wev.list[].sec/from/to, story.baseSec, dungeon.pos.*.sec, bases[].sec, recruit.walkers[].sec, dd.off.src / dd.off.tg.sec, outpost.sec
- 영토 번호(키): landmarksSeen, dd.neg, dd.nc, recruit.firstOutpostBuilt / recruitmentClaimed / recruitmentGenerated, linkPos(`id:번호`)
- 좌표 없음(손대면 안 됨): inv(장비·가방), research, unlocks, bpReg, story 진행·선택·일지, settings(별도 키), stats, codex
- SKEY 기반 키(tpoi `tp…`, bldPos `b…_k`)는 레거시 SKEY 를 보존해 그대로 유효

## 2. 설정집 · 소설집 대조 (정본)

- 지리: 서쪽 **에스카르**, 동쪽 **바르카**, 그 사이 **중앙해**. 이름 변경 없음.
- 기존 30×30 세계 = 에스카르 남부 화산 해안의 **착륙 개척지** (프롤로그·1장 무대). 좌표만 옮기고 내용은 보존.
- 1장의 A/B/C 선택(`st.ending`)은 설정집 기준 **1장 정책**이다. 최종 엔딩은 4장의 A/B/C/D 로 분리한다 (Phase 5). 1장 선택이 2장 이후를 막지 않는다.
- ORPHEUS, LUMEN, 해린, 태오, 이벨, 잔불 연합, 봉인단 설정은 변경하지 않는다.
- 새로 만든 설정(권역 세부 이름, 해역 이름, 항로 이름 등)은 `WORLD_ATLAS_SPEC.md` 의 "비정본(추가 설정)" 절에 따로 기록한다.

## 3. 위험 요소와 대응

| 위험 | 대응 |
|---|---|
| 25만 영토 전부 생성 → 메모리·시작 시간 폭발 | 희소 저장소(`makeSecStore`) + 처음 닿을 때 생성(`ensureSector`). 레거시 900개만 즉시 생성 |
| 세계 전체 길찾기 격자(20000²) 불가 | 64000² 이동 창(`NWX/NWY`) 만 굽고, 플레이어가 가장자리 14000 안에 오면 창을 옮김 |
| 기존 세이브 좌표 깨짐 | migrateV4: 이전 세계 범위 좌표만 +LOX/+LOY, 영토 번호 li→LIi, 실패 시 원본 보존(`_v4_backup`) |
| 기존 지형·건물 위치가 달라짐 | 레거시 블록은 이전과 같은 난수열 · 같은 순서로 생성 (테스트로 위치 일치 확인) |
| 바다 위 이동·건설 | 물 칸을 길찾기 격자에 막힘으로 굽고 `waterAt` 으로 건설·배치 거부 |
| 먼 목표 경로 계산 비용 | 영토 그래프 A* 에 상한 + 부분 경로(가장 가까이 간 곳까지) |
| 매 틱 전체 영토 순회 | 지도·색조·안개는 보이는 창 안만, 전역 순회는 "만들어진" 영토만 |

## 4. 단계 계획
0. 감사 문서(이 문서) — 완료
1. 세계 구조: 아틀라스(대륙·해안·권역·깊이·도시·철도·항로), 희소 영토, 이동 창, 스트리밍, 안개, 지도 확대 단계
2. 도시 12곳과 교통(열차·여객선·화물선)
3. 바스티온 대륙 간 이동(BASTION CARRIER) · 정찰 차량
4. 심해
5. 2~4장 이야기 · 최종 엔딩 A/B/C/D
6. 이전 · QA · 문서

진행 상황과 실제 구현 여부는 `WORLD_REWORK_IMPLEMENTATION.md` 에 정직하게 기록한다.
