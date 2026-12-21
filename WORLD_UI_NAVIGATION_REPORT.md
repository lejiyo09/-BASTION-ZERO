# 통합 QA 보고 — 전투·지하 통로·지도·내비게이션·CCTV 패치

작업지시서 「전투·지하 통로·지도 네비게이션·CCTV 통합 패치」의 0~13절에 대한 결과를 정리한다.

## 작업 브랜치
- 작업 브랜치는 `world-rebuild`이다. 지시서가 "최신 브랜치의 실제 코드"를 기준으로 하라고 했고, 1M 세계·지하 통로 POI·추적 경로 같은 대상 코드가 이 브랜치에만 있다.
- main 브랜치와 GitHub Pages는 건드리지 않았다.
- 기준 커밋은 8f51b78(D 단계)이다.

| 커밋 | 내용 |
|---|---|
| 0699739 | A1 투사체 충돌 |
| 76b3898 | A2 총기 상향·마법 하향 |
| 0bd1b80 | A3 신규 연구 |
| f316404 | A4 몬스터 강화 |
| 7d91dd9 | A5 지하 통로 |
| 6550f3c | A7~A9 지도 경보·내비게이션·CCTV |

## 산출 문서

| 지시서 번호 | 문서 | 내용 |
|---|---|---|
| 2 | COMBAT_BALANCE_REPORT.md | 총기·마법·몬스터 변경 전후 수치와 측정 |
| 3 | RESEARCH_EXPANSION.md | 신규 연구 14개, 선행, 실제 효과 |
| 4 | UNDERPASS_SYSTEM.md | 지하 통로 구조·지도·이동·저장 |
| 5 | PROJECTILE_COLLISION_FIX.md | 총알 지형 충돌 원인·변경·재현 테스트 |
| 6 | BASE_DAMAGE_MAP_ALERTS.md | 기지 피격 지도·미니맵 표시 |
| 7 | MISSION_NAVIGATION.md | 목표 클릭 경로 안내 |
| 8 | REMOTE_CCTV_RESEARCH.md | 원격 감시망 |
| 9 | 이 문서 | 통합 QA |
| 10 | 아래 「변경 파일」, tests/world-rebuild/README.md | 변경 파일 목록과 실행·테스트 방법 |

MONSTER_BALANCE_REPORT.md는 4절 몬스터 강화의 상세 기록이다.

## 변경 파일 (8f51b78 → 6550f3c, 43개 파일, +2401 / −147줄)
- 신규 코드:
  - js/projcol.js: 투사체 충돌
  - js/balance.js: 총기·마법 배율
  - js/research2.js: 신규 연구
  - js/foescale.js: 몬스터 단계 곡선·조합
  - js/underpass.js: 지하 통로
  - js/worldui.js: 지도 경보·내비게이션·CCTV
- 수정 코드:
  - 주요 변경: js/entities.js, js/main.js, js/ui.js, js/world.js, js/equip.js, js/foes.js, js/foes2.js, js/bosses2.js, js/arcboss.js, js/queen.js, js/story.js, js/items.js, js/lab.js, js/loot.js, js/threat2.js, js/bases.js
  - 지하 인스턴스 예외(`G.up`) 한 줄씩: js/bastion.js, js/beacons.js, js/civ.js, js/colony.js, js/deepsea.js, js/links.js, js/nav.js, js/recruit.js, js/tcmd.js, js/terrain.js, js/wevents.js
- index.html: 스크립트 태그와 스타일. sw.js: 캐시 목록과 버전 `bz-2026-12-21a7`.
- 테스트: tests/world-rebuild/(이번에 저장소로 옮김).

## 저장 데이터
- `SAVE_VERSION`은 5 그대로다. 새 저장 필드는 모두 선택값이고 없으면 기본값으로 시작한다.
  - `S.up`: 지하 통로 상태
  - `S.navHide`: 메인 목표 안내 끔
  - `S.research.done.*`: 신규 연구
- 기존 세이브를 덮어쓰거나 초기화하는 코드는 없다. m1이 v4 세이브 이전을 검사한다.
- 런타임 전용 값(`_hitT`, `G.cctvCam`, `G.guide`)은 저장하지 않는다.

## 통합 회귀 (reg8, 헤드리스 크로미움 1366×768)

| 테스트 | 결과 | 핵심 |
|---|---|---|
| m1 | 오류 0 | v4 세이브 이전 |
| s6d | 오류 0 | 스토리 아크 따라잡기·최종 선택 |
| d1 | 오류 0 | 아크 보스 |
| d23 | 오류 0 | 차량·심해 |
| p1 | 오류 0 | 투사체 충돌 |
| p5 | 오류 0 | 신규 연구 |
| p6 | 오류 0 | 몬스터 강화 |
| p8 | 오류 0 | 광산 통로 A→B 보행 55칸, 벽 속 프레임 0, 출구 B 정확 |
| p9 | 오류 0 | 지하에서 저장·복원, 사망 처리 |
| p10 | 오류 0 | 지도 경보·내비게이션·CCTV (아래) |

마지막 보완 패치(경로 없음일 때 선 숨김, 도착 문구, CCTV ◀▶·LIVE, 표식 겹침) 뒤에는 p10만 다시 돌렸다(오류 0).

### 지도·내비게이션·CCTV 교차 확인 (p10)
- 기지 피해: 요새·추가 거점에 실제 피해를 주면 지도와 미니맵에 손상·위험·최근 피격·함락이 같은 판정으로 표시된다. 큰 지도에서 실제 마우스 클릭으로 기지 카드가 열린다.
- 카드 → 추적: 기지 카드의 [이 기지 추적]은 미션 추적과 같은 `trackTarget`을 쓴다. 경로선·화살표·HUD 칩이 같은 목표를 가리킨다.
- 카드 → CCTV: 지도를 닫고 같은 기지 카메라로 연다.
- CCTV와 내비게이션 동시 사용: CCTV가 열린 동안 `S.track`, `G.cam`, 안개, 지휘관 위치가 바뀌지 않았다. CCTV 렌더 경로는 `guideUpdate`와 도착 판정을 부르지 않는다.
- 지하 통로와 함께 쓸 때:
  - 지하에서는 내비게이션 칩이 「지하·실내 — 밖으로 나가면 안내 재개」를 보여 주고, CCTV는 「신호 수신 불가」를 띄운다.
  - 지상 경로 계산에서 통로를 거치면 칩에 「지하 통로 경유」가 붙는다.
- 성능: CCTV를 열어도 FPS는 34.3 → 34.0으로 거의 그대로였다. CCTV 1장 그리는 데 중앙값 1.1ms가 걸린다.

## 확인하지 못한 것 (사실대로)
- 크롬북 실기기 성능은 측정하지 못했다. 모든 수치는 클라우드 헤드리스 크로미움 기준이다.
- 밸런스(총기 상향, 몬스터 강화)는 측정 스크립트로만 확인했다. 사람이 직접 플레이해 본 체감 검증은 하지 않았다.
- 긴 지하 통로 c~g(links.js)는 여전히 즉시 이동 방식이다. 걸어서 지나는 통로로 바꿀지는 사용자 결정이 필요하다(UNDERPASS_SYSTEM.md).
- chainLightning은 첫 명중 대상을 연쇄 후보에서 빼지 않는다. 기존 동작이라 이번 패치에서 바꾸지 않았다.
- 원격 CCTV:
  - 실내(G.ib)에 있을 때는 「신호 수신 불가」로 처리한다.
  - 길찾기 창 밖의 먼 기지는 실제 영상이 아니라 전술 지도 신호로 보여 준다(REMOTE_CCTV_RESEARCH.md).
- 미션 클릭 동작이 바뀌었다: 이제 세계 지도를 자동으로 열지 않는다(MISSION_NAVIGATION.md).
