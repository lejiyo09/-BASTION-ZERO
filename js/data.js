'use strict';
// ============================================================
// BASTION ZERO — 데이터 정의 (데이터 기반 설계)
// 무기·시설·적·지역·유물·업그레이드는 모두 여기서 정의한다.
// ============================================================

// ---------- 하나의 연속 세계 (대륙형 1,000,000 × 1,000,000) ----------
// 월드 좌표 0~1,000,000. 2000 단위 영토 격자(500×500 = 250,000칸)는 전부 만들지 않는다:
// 영토 데이터는 처음 필요해질 때 아틀라스(js/atlas.js)에서 결정적으로 만들어진다(지연 생성).
// 이전 60000×60000 세계(30×30 영토, "레거시 블록")는 에스카르 남부 잿빛 해안 권역에 그대로 놓인다:
//   이전 영토 (gx, gy) → 영토 (gx + LGX, gy + LGY), 이전 좌표 + (LOX, LOY)
// 이전 15×15 세계는 그 안의 칸 7~21 에, 이전 5×5 세계(중앙 영역)는 그 안의 중앙 5×5 에 놓인다.
const SECT = 2000, GW = 500, GH = 500, WORLD = SECT * GW;
const LGN = 30, LGX = 100, LGY = 380, LOX = LGX * SECT, LOY = LGY * SECT, LEGW = LGN * SECT; // 레거시 블록: x 200000~260000, y 760000~820000
const LI = (gx, gy) => (gy + LGY) * GW + gx + LGX;          // 레거시 지역 칸 → 전역 영토 번호
const LIi = li => LI(li % LGN, (li / LGN) | 0);              // 레거시 지역 번호(0~899) → 전역 영토 번호
const inLegacy = (x, y) => x >= LOX && x < LOX + LEGW && y >= LOY && y < LOY + LEGW;
const W15 = 15, O15 = 7, O15X = O15 * SECT; // 이전 15×15 세계의 시작 칸 / 레거시 블록 안의 좌표 오프셋(14000)
const O15XX = LOX + O15X, O15XY = LOY + O15X;                // 이전 15×15 세계의 전역 원점
const S15L = j => (((j / W15) | 0) + O15) * LGN + (j % W15) + O15; // v4(30×30) 지역 번호
const S15 = j => LIi(S15L(j));
const CORE_N = 5, CORE_OFF = 5 + O15, CORE_OX = CORE_OFF * SECT; // 중앙 영역의 시작 칸 / 레거시 블록 안의 좌표 오프셋(24000)
const CORE_OXX = LOX + CORE_OX, CORE_OXY = LOY + CORE_OX;
// 건물 내부 공간: 세계(WORLD) 동쪽 바깥의 별도 띠(x WORLD~WORLD+2000). 바깥 세계와 같은 좌표계라 실내에 있어도 바깥은 계속 돌아간다
const PHYS = WORLD + 2000, IPLANE_X = WORLD + 1000;
const SIL = k => (((k / CORE_N) | 0) + CORE_OFF) * LGN + (k % CORE_N) + CORE_OFF;
const SI = k => LIi(SIL(k));
const GRID = GW; // 이전 코드 호환
// 관리자 모드(?admin=1): 저장 슬롯을 따로 쓴다. 일반 저장은 처음 한 번 복사만 하고 절대 덮어쓰지 않는다.
const IS_ADMIN = (() => { try { return /(^|[?&#])admin(=1)?(&|$)/.test(location.search.slice(1)) || /admin/.test(location.hash); } catch (e) { return false; } })();
const SAVE_KEY = IS_ADMIN ? 'bastion_zero_save_admin' : 'bastion_zero_save_v1'; // 일반 키는 유지: 기존 저장을 그대로 읽고 새 버전으로 변환
if (IS_ADMIN) { try { if (!localStorage.getItem(SAVE_KEY) && localStorage.getItem('bastion_zero_save_v1')) localStorage.setItem(SAVE_KEY, localStorage.getItem('bastion_zero_save_v1')); } catch (e) { } }
const SAVE_VERSION = 6; // 6: 총기 개편 (실총 모델 · 파츠 · 등급 폐지)
// ---------- 성긴 영토 저장소 ----------
// 길이 250000 의 성긴 배열. forEach/map/filter/some/find/findIndex/indexOf/reduce/for-of 는 실제로 만들어진 칸만
// 번호 순서대로 돈다(이전 코드가 그대로 동작하면서 25만 칸을 매번 훑지 않는다). 새 칸은 put(i, v) 로 넣는다.
function makeSecStore() {
  const a = []; a.length = GW * GH;
  const keys = []; let sorted = true, snap = null;
  const def = (n, f) => Object.defineProperty(a, n, { value: f, enumerable: false, writable: true, configurable: true });
  // 순회용 스냅숏: 바뀔 때만 새로 만든다 (순회 중 추가 · 삭제해도 진행 중인 순회는 이전 스냅숏을 그대로 쓴다)
  const K = () => { if (snap) return snap; if (!sorted) { keys.sort((x, y) => x - y); sorted = true; } return (snap = keys.slice()); };
  def('_keys', () => K().slice());
  def('put', (i, v) => { if (!Number.isInteger(i) || i < 0 || i >= GW * GH) { if (!makeSecStore.warned) { makeSecStore.warned = 1; console.warn('sector store: invalid key ' + String(i).slice(0, 40) + ' ' + new Error().stack); } return v; } if (a[i] === undefined) { if (keys.length && i < keys[keys.length - 1]) sorted = false; keys.push(i); snap = null; } a[i] = v; return v; });
  def('drop', i => { if (a[i] === undefined) return; delete a[i]; const k = keys.indexOf(i); if (k >= 0) keys.splice(k, 1); snap = null; });
  def('count', () => keys.length);
  def('forEach', function (fn, th) { for (const i of K()) if (a[i] !== undefined) fn.call(th, a[i], i, a); });
  def('map', function (fn, th) { const o = makeSecStore(); for (const i of K()) if (a[i] !== undefined) o.put(i, fn.call(th, a[i], i, a)); return o; });
  def('filter', function (fn, th) { const o = []; for (const i of K()) if (a[i] !== undefined && fn.call(th, a[i], i, a)) o.push(a[i]); return o; });
  def('some', function (fn, th) { for (const i of K()) if (a[i] !== undefined && fn.call(th, a[i], i, a)) return true; return false; });
  def('every', function (fn, th) { for (const i of K()) if (a[i] !== undefined && !fn.call(th, a[i], i, a)) return false; return true; });
  def('find', function (fn, th) { for (const i of K()) if (a[i] !== undefined && fn.call(th, a[i], i, a)) return a[i]; return undefined; });
  def('findIndex', function (fn, th) { for (const i of K()) if (a[i] !== undefined && fn.call(th, a[i], i, a)) return i; return -1; });
  def('indexOf', function (v) { for (const i of K()) if (a[i] === v) return i; return -1; });
  def('includes', function (v) { return a.indexOf(v) >= 0; });
  def('reduce', function (fn, init) { let acc = init; for (const i of K()) if (a[i] !== undefined) acc = fn(acc, a[i], i, a); return acc; });
  def(Symbol.iterator, function* () { for (const i of K()) if (a[i] !== undefined) yield a[i]; });
  def('toJSON', function () { const o = {}; for (const i of K()) if (a[i] !== undefined) o[i] = a[i]; return o; });
  return a;
}
function secStoreFrom(obj) { const st = makeSecStore(); if (Array.isArray(obj)) obj.forEach((v, i) => { if (v) st.put(i, v); }); else if (obj) for (const k in obj) if (obj[k] && Number.isInteger(+k)) st.put(+k, obj[k]); return st; }
const SETTINGS_KEY = 'bastion_zero_settings';

const ELEM = {
  phys:   { name: '물리', color: '#f1dfb4' },
  fire:   { name: '화염', color: '#ff7a2a' },
  bolt:   { name: '번개', color: '#8fe0ff' },
  ice:    { name: '얼음', color: '#bdf0ff' },
  poison: { name: '독',   color: '#a6e05a' },
  abyss:  { name: '심연', color: '#c27aff' },
};

// ---------- 생물군계 ----------
const BIOMES = {
  volcano: { name: '잿빛 화산지대', ground: ['#2e2520', '#3a2c24'], fx: '용암 지대 · 화염 피해 +15%', hazard: 'lava',
             enemy: {} },
  snow:    { name: '망각의 설원', ground: ['#b9c4cc', '#8e9aa6'], fx: '빙판(이동 둔화) · 얼음 효과 +25% · 화염 -15% · 동력 없는 시설 공격 속도 -15%', hazard: 'ice',
             enemy: { flyer: 1.6, brute: 1.2, swarm: 0.8 } },
  forest:  { name: '오염된 숲', ground: ['#2a3320', '#3a4426'], fx: '독성 늪 · 독구름 지속 2배', hazard: 'bog',
             enemy: { bloater: 1.9, spitter: 1.5 } },
  city:    { name: '폐허 도시', ground: ['#3a3a3c', '#4a4846'], fx: '금속 잔해 · 번개 연쇄 +1', hazard: 'none',
             enemy: { burrower: 1.7, brute: 1.4 } },
  abyss:   { name: '심연의 핵', ground: ['#1a1022', '#2a1838'], fx: '심연 오염', hazard: 'none',
             enemy: { flyer: 1.3, brute: 1.3 } },
};

// ---------- 지형 유형 (생물군계 계열 위에 얹는 세부 지형) ----------
// fam: 기존 생물군계 계열(시스템 호환용) · gk: 바닥 텍스처 키 · haz/obs: 위험 지대·장애물 구성
// res: 이 지형의 기지가 5초마다 얻는 특화 자원 · enemy: 몬스터 구성 가중치(계열 가중치에 곱한다)
// bld: 건물 밀도(0 이면 황무지) · btype: 건물 종류 가중치 · build: 건설 보정(유리/불리) · lm: 랜드마크
// wev: 세계 이벤트 가중치 · tpoi: 지형 고유 탐험 지점
const TERRAINS = {
  volcanic:  { fam: 'volcano', gk: 'volcano', name: '화산 황무지', col: '#4a2e22', fx: '용암 지대 · 화염 피해 +15%',
               haz: [['lava', 3, 60, 170]], obs: [['rock', 6, 38, 66]], res: { alloy: 0.12 }, enemy: { brute: 1.2 }, bld: 0.6,
               build: { txt: '현무암 기반 — 시설 체력 +10%', shp: 1.1 }, lm: ['skull', 'forge', 'wreck'], wev: { crystal: 1.4 }, tpoi: 'vent' },
  desert:    { fam: 'volcano', gk: 'desert', name: '사막', col: '#7a6640', fx: '모래 언덕 — 이동 둔화 · 탁 트인 시야',
               haz: [['sand', 4, 110, 220]], obs: [['mesa', 4, 50, 90]], res: { alloy: 0.08, scrap: 1.5 }, enemy: { burrower: 2.2, swarm: 1.3, flyer: 0.7 }, bld: 0.25,
               btype: { bunker: 2, garage: 2, house: 1.5, power: 1 },
               build: { txt: '무른 모래 — 방벽 체력 -15%', whp: 0.85 }, lm: ['arch', 'wreck'], wev: { drop: 1.6, sandstorm: 2.2 }, tpoi: 'buried' },
  canyon:    { fam: 'volcano', gk: 'canyon', name: '산악 협곡', col: '#5a3a2a', fx: '좁은 통로 · 절벽 — 방어에 유리',
               haz: [], obs: [['cliff', 9, 60, 110]], res: { alloy: 0.15 }, enemy: { flyer: 1.5, artillery: 1.4 }, bld: 0.2,
               btype: { bunker: 2, power: 1.5, comms: 1 },
               build: { txt: '천연 절벽 엄폐 — 방벽 체력 +30%', whp: 1.3 }, lm: ['arch'], wev: { horde: 1.3 }, tpoi: 'nest_cave' },
  snowpeak:  { fam: 'snow', gk: 'snow', name: '설산', col: '#7a8894', fx: '빙판(이동 둔화) · 얼음 효과 +25% · 화염 -15%',
               haz: [['ice', 3, 90, 190]], obs: [['spire', 9, 34, 62]], res: { crystal: 0.06 }, enemy: {}, bld: 0.5,
               build: { txt: '혹한 — 동력 없는 시설 공격 속도 -15%' }, lm: ['colossus', 'spires', 'observatory'], wev: { distress: 1.3 }, tpoi: 'frozen' },
  crystal:   { fam: 'snow', gk: 'crystal', name: '수정 평원', col: '#5a6a9a', fx: '공명 수정 — 결정 자원 풍부 · 발전기 용량 +2',
               haz: [['shard', 3, 70, 140]], obs: [['crystalB', 10, 30, 58]], res: { crystal: 0.18 }, enemy: { disruptor: 2, flyer: 1.3 }, bld: 0.15,
               btype: { lab: 3, comms: 1 },
               build: { txt: '공명 지맥 — 발전기 용량 +2', gen: 2 }, lm: ['geode'], wev: { crystal: 2.5 }, tpoi: 'geode' },
  blight:    { fam: 'forest', gk: 'forest', name: '오염된 삼림', col: '#2e3c22', fx: '독성 늪 · 독구름 지속 2배',
               haz: [['bog', 3, 90, 170]], obs: [['tree', 30, 24, 40]], res: { bio: 0.12 }, enemy: {}, bld: 0.7,
               build: { txt: '빽빽한 숲 — 특별한 보정 없음' }, lm: ['deadtree'], wev: { caravan: 1.2 }, tpoi: 'spore' },
  flooded:   { fam: 'forest', gk: 'flooded', name: '침수 지역', col: '#2a4446', fx: '깊은 물(통과·건설 불가) · 얕은 물 이동 둔화',
               haz: [['water', 5, 120, 240]], obs: [['reed', 14, 24, 38]], res: { bio: 0.15 }, enemy: { bloater: 1.8, sapper: 1.4 }, bld: 0.45,
               btype: { house: 3, shop: 1.5, hospital: 1, garage: 1 },
               build: { txt: '물먹은 지반 — 시설 체력 -15%', shp: 0.85 }, lm: ['dam'], wev: { distress: 1.8, flood: 2 }, tpoi: 'sunken' },
  metro:     { fam: 'city', gk: 'city', name: '대도시 폐허', col: '#4a4a4e', fx: '금속 잔해 · 번개 연쇄 +1',
               haz: [], obs: [['bldg', 9, 60, 120], ['rubble', 4, 30, 50]], res: { scrap: 2 }, enemy: {}, bld: 1.3,
               build: { txt: '포장 지반 — 특별한 보정 없음' }, lm: ['tower'], wev: { caravan: 1.3, drop: 1.2 }, tpoi: 'vault' },
  industrial:{ fam: 'city', gk: 'industrial', name: '산업 단지', col: '#4e4436', fx: '화학 폐수 · 공장 지대 — 합금 생산 유리',
               haz: [['acid', 3, 70, 130]], obs: [['tank', 7, 40, 70], ['rubble', 3, 30, 50]], res: { alloy: 0.2, scrap: 1 }, enemy: { sapper: 1.8, shieldbug: 1.4, brute: 1.2 }, bld: 1.0,
               btype: { factory: 5, power: 3, garage: 2, armory: 1, comms: 1 },
               build: { txt: '산업 전력망 잔재 — 발전기 용량 +1 · 시설 체력 +10%', gen: 1, shp: 1.1 }, lm: ['stacks'], wev: { horde: 1.2 }, tpoi: 'control' },
  ancient:   { fam: 'city', gk: 'ancient', name: '고대 시설 지대', col: '#3a3a52', fx: '정체불명의 고대 구조물 — 공명 반응',
               haz: [['field', 2, 70, 120]], obs: [['pillar', 8, 30, 50]], res: { crystal: 0.1, alloy: 0.05 }, enemy: { disruptor: 1.6, nestguard: 1.3, splitter: 1.3 }, bld: 0.35,
               btype: { lab: 3, bunker: 2, comms: 1.5 },
               build: { txt: '고대 기초 — 방벽·시설 체력 +20%', shp: 1.2, whp: 1.2 }, lm: ['gate'], wev: { relic: 2.5 }, tpoi: 'terminal' },
  abyss:     { fam: 'abyss', gk: 'abyss', name: '심연', col: '#2a1838', fx: '심연 오염', haz: [], obs: [['crystal', 6, 40, 70]], res: {}, enemy: {}, bld: 0, build: { txt: '심연 — 건설 불가' }, lm: [], wev: {} },
};
const TERR_BY_FAM = { volcano: [['volcanic', 0.42], ['desert', 0.33], ['canyon', 0.25]], snow: [['snowpeak', 0.55], ['crystal', 0.45]], forest: [['blight', 0.55], ['flooded', 0.45]], city: [['metro', 0.4], ['industrial', 0.35], ['ancient', 0.25]], abyss: [['abyss', 1]] };
const TERR_DEFAULT = { volcano: 'volcanic', snow: 'snowpeak', forest: 'blight', city: 'metro', abyss: 'abyss' };
const TERR_NAMES = {
  desert: { a: ['모래', '불모의', '태양', '마른', '바람의', '황금', '사구', '먼지'], b: ['사막', '사구', '모래벌', '황야', '오아시스 터', '모래 분지'] },
  canyon: { a: ['붉은', '깎아지른', '메아리', '바람길', '쪼개진', '높은', '검붉은'], b: ['협곡', '절벽', '골짜기', '협로', '단애', '암벽 지대'] },
  crystal:{ a: ['수정', '공명', '빛나는', '푸른 결정', '노래하는', '프리즘'], b: ['평원', '들판', '결정밭', '분지', '광맥 지대'] },
  flooded:{ a: ['물에 잠긴', '가라앉은', '범람한', '안개 낀', '잿빛 물', '썩은 물'], b: ['저지대', '마을', '습원', '수로', '하구', '침수 구역'] },
  industrial:{ a: ['녹슨', '멈춘', '검은 연기', '폐쇄된', '불 꺼진', '오염된'], b: ['산업단지', '공장 지대', '정유 시설', '조선소', '화학 단지', '물류 기지'] },
  ancient:{ a: ['봉인된', '잊혀진', '고대의', '침묵의', '이름 없는', '별빛'], b: ['유적', '신전 터', '석조 회랑', '고대 시설', '기둥 숲', '관문 지대'] },
};
// 개척지 전용 수식어 (이전 영토 이름 계산에는 쓰이지 않는다 — 이전 이름 보존)
const FRONT_A = ['외딴', '끝자락', '최외곽', '잊힌', '흐린', '황폐한', '어두운', '깊은', '고요한', '저주받은', '무너진', '검은', '먼', '끝없는', '굶주린', '부서진', '울부짖는', '마지막', '그림자', '피로 물든'];
function pickTerr(i, fam) { const L = TERR_BY_FAM[fam] || [[TERR_DEFAULT[fam] || 'volcanic', 1]]; let r = sectorHash(i, 31); for (const [k, w] of L) { if (r < w) return k; r -= w; } return L[0][0]; }

// ---------- 중앙 영토 (이전 세계, index = gy*5 + gx) ----------
// region: center(중앙 영역: 초기 활동) / outer(외곽) / core(핵심 위험)
// old: 이전 버전(3×3) 구역 번호 — 저장 데이터 변환에 사용
const CORE25 = [
  // 0행 — 북부 설원
  { name: '망각의 설원 서부', biome: 'snow', region: 'outer', owner: 'enemy', threat: 40, nests: 2, landmark: 'colossus' },
  { name: '서리 이빨 고개',   biome: 'snow', region: 'outer', owner: 'enemy', threat: 45, nests: 2, landmark: 'spires' },
  { name: '얼어붙은 관측소', biome: 'snow', region: 'outer', owner: 'enemy', threat: 55, nests: 3, landmark: 'observatory', relay: 'snow' },
  { name: '빙하 협곡',       biome: 'snow', region: 'outer', owner: 'enemy', threat: 45, nests: 2, landmark: 'colossus' },
  { name: '눈보라 고원',     biome: 'snow', region: 'outer', owner: 'enemy', threat: 40, nests: 2, landmark: 'spires' },
  // 1행
  { name: '썩은 뿌리 숲',    biome: 'forest', region: 'outer', owner: 'enemy', threat: 38, nests: 2, landmark: 'deadtree' },
  { name: '얼음 장벽 기슭',  biome: 'snow', region: 'outer', owner: 'enemy', threat: 35, nests: 2, landmark: 'spires' },
  { name: '균열의 북쪽 비탈', biome: 'snow', region: 'core', owner: 'enemy', threat: 60, nests: 2, landmark: 'monolith' },
  { name: '서리 묘지',       biome: 'snow', region: 'outer', owner: 'enemy', threat: 35, nests: 2, landmark: 'colossus' },
  { name: '녹슨 외곽 공장',  biome: 'city', region: 'outer', owner: 'enemy', threat: 40, nests: 2, landmark: 'tower', tunnel: 'b' },
  // 2행
  { name: '독안개 늪',       biome: 'forest', region: 'outer', owner: 'enemy', threat: 55, nests: 3, landmark: 'deadtree', relay: 'forest' },
  { name: '검은 분화구',     biome: 'volcano', region: 'center', owner: 'enemy', threat: 40, nests: 3, landmark: 'skull', old: 0 },
  { name: '심연의 핵',       biome: 'abyss', region: 'core', owner: 'enemy', threat: 100, nests: 0, landmark: 'none', core: true },
  { name: '유황 협곡',       biome: 'volcano', region: 'center', owner: 'enemy', threat: 35, nests: 2, landmark: 'forge', old: 2 },
  { name: '폐허 도시 중심가', biome: 'city', region: 'outer', owner: 'enemy', threat: 55, nests: 3, landmark: 'tower', relay: 'city' },
  // 3행
  { name: '포자 숲',         biome: 'forest', region: 'outer', owner: 'enemy', threat: 30, nests: 2, landmark: 'deadtree', tunnel: 'a' },
  { name: '잿불 평원',       biome: 'volcano', region: 'center', owner: 'enemy', threat: 18, nests: 1, landmark: 'skull', old: 3 },
  { name: '붕괴한 제련소',   biome: 'volcano', region: 'center', owner: 'enemy', threat: 25, nests: 2, landmark: 'forge', old: 4, signal: true },
  { name: '용암 강줄기',     biome: 'volcano', region: 'center', owner: 'enemy', threat: 32, nests: 2, landmark: 'skull', old: 5 },
  { name: '파쇄자의 둥지',   biome: 'volcano', region: 'outer', owner: 'enemy', threat: 50, nests: 2, landmark: 'skull', old: 1, lair: true },
  // 4행
  { name: '버섯 동굴 입구',  biome: 'forest', region: 'outer', owner: 'enemy', threat: 28, nests: 2, landmark: 'deadtree' },
  { name: '쇳빛 고개',       biome: 'volcano', region: 'center', owner: 'enemy', threat: 15, nests: 1, landmark: 'forge', old: 6, tunnel: 'a' },
  { name: '착륙 지점',       biome: 'volcano', region: 'center', owner: 'player', threat: 5, nests: 0, landmark: 'wreck', old: 7, start: true },
  { name: '그을린 폐허',     biome: 'volcano', region: 'center', owner: 'enemy', threat: 16, nests: 1, landmark: 'forge', old: 8 },
  { name: '고철 하치장',     biome: 'city', region: 'outer', owner: 'enemy', threat: 35, nests: 2, landmark: 'tower', tunnel: 'b' },
];
const OLD_SECTOR_TO_NEW = [11, 19, 13, 16, 17, 18, 21, 22, 23]; // v1(3×3) → v2(5×5) 영토 번호

// ---------- 바깥 영토 200개 (고정 데이터: 저장 시드와 무관하게 이름·생물군계가 항상 같다) ----------
// 방향으로 큰 생물군계 띠를 정하고 해시로 섞는다: 북 설원 · 서 숲 · 동 도시 · 남 화산
const OUTER_NAMES = {
  snow:    { a: ['서리', '빙결', '눈꽃', '백야', '얼음송곳', '침묵의', '푸른 서리', '창백한', '극야', '설맹'], b: ['평원', '능선', '계곡', '고원', '분지', '빙하', '폐촌', '관측 기지', '협곡', '호수', '설원', '고개'] },
  forest:  { a: ['포자', '독안개', '썩은', '이끼', '가시', '균사', '검은 잎', '안개', '덩굴', '늪지'], b: ['숲', '습지', '골짜기', '덤불', '수림', '연못', '마을 터', '동굴 입구', '강변', '농장 터', '언덕', '벌목장'] },
  city:    { a: ['녹슨', '무너진', '버려진', '침묵한', '폐쇄된', '검게 탄', '잿빛', '부서진', '침수된', '정전된'], b: ['주택가', '산업단지', '역사', '항만', '병원 구역', '상가', '물류 기지', '연구 단지', '아파트 단지', '발전소', '정비창', '교차로'] },
  volcano: { a: ['잿불', '유황', '용암', '그을린', '흑요석', '불씨', '열기', '화산재', '붉은', '타오르는'], b: ['평원', '협곡', '광산', '분화구', '고개', '제련소', '채석장', '열수 지대', '단층', '폐광촌', '강줄기', '능선'] },
};
const OUTER_LANDMARK = { snow: ['colossus', 'spires', 'observatory'], forest: ['deadtree'], city: ['tower'], volcano: ['skull', 'forge', 'wreck'] };
function sectorHash(i, k) { let h = (i * 374761393 + k * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; }
// i: 해시 키 (이전 15×15 영토는 이전 번호 — 이름·생물군계·지형이 그대로 유지된다) · gx, gy, C: 격자 좌표와 중심 칸
function outerSector(i, gx, gy, C) {
  const cx = gx - C, cy = gy - C, ring = Math.max(Math.abs(cx), Math.abs(cy)) - 2; // 1~5: 이전 세계 · 6~13: 개척지
  const ang = Math.atan2(cy, cx);
  // 방향 가중치 + 해시 흔들림
  const w = { city: Math.cos(ang), volcano: Math.sin(ang), forest: -Math.cos(ang), snow: -Math.sin(ang) };
  for (const k in w) w[k] += (sectorHash(i, k.length) - 0.5) * 0.9;
  let biome = 'volcano', best = -9; for (const k in w) if (w[k] > best) { best = w[k]; biome = k; }
  const N = OUTER_NAMES[biome], a = N.a[(sectorHash(i, 11) * N.a.length) | 0], b = N.b[(sectorHash(i, 12) * N.b.length) | 0];
  const lm = sectorHash(i, 13) < 0.45 ? OUTER_LANDMARK[biome][(sectorHash(i, 14) * OUTER_LANDMARK[biome].length) | 0] : 'none';
  const threat = ring <= 5 ? Math.round(22 + ring * 9 + sectorHash(i, 15) * 10) : Math.round(Math.min(98, 60 + (ring - 6) * 4 + sectorHash(i, 15) * 10));
  const terr = pickTerr(i, biome), TN = TERR_NAMES[terr];
  const nm = TN ? TN.a[(sectorHash(i, 11) * TN.a.length) | 0] + ' ' + TN.b[(sectorHash(i, 12) * TN.b.length) | 0] : a + ' ' + b;
  const lmT = TERRAINS[terr].lm; const lm2 = lm === 'none' || !lmT.length ? lm : lmT[(sectorHash(i, 14) * lmT.length) | 0];
  return { name: nm, biome, terr, region: ring >= 6 ? 'frontier' : ring >= 4 ? 'far' : 'outer', owner: 'enemy', threat, nests: 1 + ((sectorHash(i, 16) * (ring >= 3 ? 3 : 2)) | 0) + (ring >= 5 ? 1 : 0), landmark: lm2, ring, outer: true };
}
const SECTORS = (() => {
  // 레거시 블록 900칸을 지역 번호(li)로 만든 뒤 전역 번호로 옮긴다 (이름·생물군계·지형·해시는 이전과 같다)
  const a = new Array(LGN * LGN);
  CORE25.forEach((m, k) => { a[SIL(k)] = Object.assign({ c25: k, ring: 0, terr: TERR_DEFAULT[m.biome] }, m); });
  const used = new Set(CORE25.map(m => m.name));
  const name = (m, gx, gy, C) => { if (used.has(m.name)) { m.name += ' ' + (gy < C ? '북' : gy > C ? '남' : '') + (gx < C ? '서' : gx > C ? '동' : '') + '부'; let n = 2; const b = m.name; while (used.has(m.name)) m.name = b + ' ' + n++; } used.add(m.name); };
  // 1) 이전 15×15 세계 (이전 번호 순서로 — 이름이 그대로 유지된다)
  for (let j = 0; j < W15 * W15; j++) {
    const i = S15L(j); if (a[i]) { a[i].k15 = j; continue; }
    const gx = j % W15, gy = (j / W15) | 0, m = outerSector(j, gx, gy, 7);
    name(m, gx, gy, 7); m.k15 = j; a[i] = m;
  }
  // 2) 개척지 (30×30 의 바깥 675칸)
  for (let i = 0; i < a.length; i++) if (!a[i]) {
    const gx = i % LGN, gy = (i / LGN) | 0, m = outerSector(1000 + i, gx, gy, 14);
    // 개척지: 이름이 겹치면 같은 지형 어휘의 다른 조합을 먼저 시도한다
    const P = TERR_NAMES[m.terr] || OUTER_NAMES[m.biome], PA = P.a.concat(FRONT_A);
    for (let t = 1; t < 60 && used.has(m.name); t++) m.name = PA[(sectorHash(1000 + i, 40 + t * 2) * PA.length) | 0] + ' ' + P.b[(sectorHash(1000 + i, 41 + t * 2) * P.b.length) | 0];
    name(m, gx, gy, 14); m.frontier = true; a[i] = m;
  }
  const st = makeSecStore();
  a.forEach((m, li) => { m.li = li; m.legacy = true; st.put(LIi(li), m); });
  return st;
})();
// 영토의 고정 키: 이전 15×15 영토는 이전 번호(시드·건물 번호가 그대로 유지된다), 레거시 개척지는 1000 + 지역 번호, 새 세계는 100000 + 전역 번호
// 생성 순서: 이전 15×15 영토를 이전 번호 순서로 먼저, 그다음 레거시 개척지 (이전 영토의 배치 충돌 판정이 그대로 유지된다)
const SECT_ORDER = (() => { const o = []; for (let j = 0; j < 225; j++) o.push(S15(j)); for (let li = 0; li < LGN * LGN; li++) if (SECTORS[LIi(li)].k15 === undefined) o.push(LIi(li)); return o; })();
function forSectors(fn) { for (const i of SECT_ORDER) fn(SECTORS[i], i); } // 레거시 블록만
function SKEY(i) { const m = SECTORS[i]; if (!m) return 100000 + i; if (m.k15 !== undefined) return m.k15; return m.li !== undefined ? 1000 + m.li : 100000 + i; }
const CORE_IDX = CORE25.map((m, k) => SI(k)); // 이전 세계 영토 순서(지형 생성 순서 보존용)
const START_SECTOR = SI(22), CORE_SECTOR = SI(12), SIGNAL_SECTOR = SI(17);
const LAIR_SECTOR = SECTORS.findIndex(s => s.lair);
const REGION_NAME = '잿빛 화산지대'; // 이전 코드 호환

// 산맥(통과 불가) — 영토 경계를 따라 놓이고, passes 위치(경계 중앙 기준 오프셋)에 고개가 열려 있다.
// [a, b, passes] : 영토 a 와 b 사이 경계. passes 가 빈 배열이면 완전히 막힌 경계.
const RIDGES25 = [
  [10, 11, [0]], [15, 16, null], [20, 21, [0]], [5, 6, null],          // 숲 ↔ 화산/설원 (서쪽 산맥)
  [6, 11, [-300]], [8, 13, [300]],                                      // 북쪽 산맥 (설원 ↔ 화산)
  [13, 14, [0]], [18, 19, [0]], [23, 24, [100]], [8, 9, null], [9, 14, [0]], // 동쪽 산맥 (도시)
  [0, 5, [250]], [1, 6, null], [3, 8, [-200]],                          // 설원 내부 능선
];
const RIDGES = RIDGES25.map(([a, b, p]) => [SI(a), SI(b), p]);
// 숨겨진 지하 통로(폐광): 같은 문자끼리 연결된다
const TUNNEL_NAME = { a: '버려진 폐광 갱도', b: '지하 화물 터널' };

// ---------- 주 목표: 심연의 근원 추적 ----------
const RELAYS = {
  city:   { name: '잔향탑',       sector: SI(14), guardian: 'echo',   unlock: ['sniper', 'repair'], reward: '요새 스캔 범위 확장 · 숨겨진 폐허 위치 공개',
            lore: '잔향탑 기록 #77: "파동의 첫 진원지는 균열이 아니라 우리 공명망의 제어 신호였다. 인간이 만든 시스템이 심연을 깨웠다."' },
  forest: { name: '생태 관측소', sector: SI(10), guardian: 'plague', unlock: ['mine', 'decoy'],    reward: '몬스터 도감 전체 해독 · 적응 분석 정밀화 · 독성 늪 피해 감소',
            lore: '생태 관측소 기록: "군락들은 서로 신호를 주고받는다. 네스트는 생물학적 중계기다. 우리가 그들의 망 위에 우리의 망을 덮어씌웠다."' },
  snow:   { name: '중앙 관측소', sector: SI(2),  guardian: 'iron',   unlock: ['flak', 'shield'],   reward: '핵의 위치와 접근 경로 확보 · 요새 공명 도약 기능',
            lore: '중앙 관측소 보안 로그: "ORPHEUS 가 접속을 승인함. 인간 변수 1 명 감지. 중계 복구 진행 시 공명핵 재가동 확률 94%."' },
};
const RELAY_ORDER = ['city', 'forest', 'snow'];
const GUARDIANS = {
  echo:   { name: '잔향 거신',      hp: 5200, r: 58, spd: 48, elem: 'bolt',   col: '#8fe0ff', attacks: ['ring', 'volley', 'summon'] },
  plague: { name: '역병 모체',      hp: 4800, r: 56, spd: 42, elem: 'poison', col: '#a6e05a', attacks: ['barrage', 'summon', 'volley'] },
  iron:   { name: '감시자 7호',     hp: 5600, r: 52, spd: 58, elem: 'phys',   col: '#ffb347', attacks: ['volley', 'barrage', 'ring'] },
};
const CORE_HP = 22000, PYLON_HP = 3200;

// ---------- 플레이어 무기 ----------
const WEAPONS = {
  spear: {
    name: '번개창', elem: 'bolt', icon: 'spear', aim: 'auto',
    desc: '[자동 조준] 가장 가까운 적에게 번개창을 던진다. 명중한 적에서 번개가 연쇄된다.',
    lvDesc: l => `피해 ${16 + 7 * l} · 연쇄 ${Math.floor((l + 1) / 2)}${l >= 4 ? ' · 2발' : ''}`,
    evo: { name: '뇌신의 창', need: 'tesla', needText: '전격탑 1기 이상 보유',
      desc: '주기적으로 대규모 낙뢰가 떨어진다. 주변 전격탑의 연쇄 +2, 플레이어 연쇄 +1.' },
  },
  scatter: {
    name: '증기 산탄총', elem: 'phys', icon: 'scatter', aim: 'manual',
    desc: '[직접 사격] 좌클릭(누르고 있으면 연사)으로 마우스 방향에 산탄을 발사한다. 근거리에서 강력하고 적을 밀쳐낸다.',
    lvDesc: l => `탄 ${5 + l}발 · 탄당 피해 ${8 + 3 * l}`,
    evo: { name: '파쇄 포격기', need: 'frost', needText: '빙결 장치 1기 이상 보유',
      desc: '산탄이 3명을 관통한다. 빙결된 적을 맞히면 얼음 파편이 폭발한다.' },
  },
  censer: {
    name: '화염 향로', elem: 'fire', icon: 'censer', aim: 'auto',
    desc: '[자동] 플레이어 주위를 도는 화구가 닿는 적을 불태운다.',
    lvDesc: l => `화구 ${2 + Math.floor(l / 2)}개 · 피해 ${9 + 4 * l} · 반경 ${85 + 6 * l}`,
    evo: { name: '용광로 왕관', need: 'gen', needText: '발전기 1기 이상 보유',
      desc: '화구 +2, 화구가 지나간 자리에 화염 장판. 발전기 근처에서 피해 +40%.' },
  },
};

// ---------- 시설 ----------
// cat: atk(공격) def(방어) sup(지원) wall(방벽 모듈)
// energy: 발전기 동력 소모량. 동력 공급 시 공격 속도 증가(일부 시설은 동력 필수 기능 보유)
const STRUCTS = {
  cannon: { name: '기관포', cat: 'atk', cost: 40, hp: 260, r: 20, range: 310, rate: 0.17, dmg: 9, elem: 'phys', air: true, slot: true, energy: 1,
    role: '연사 · 지상/공중', desc: '빠른 연사 포탑. 지상·공중 모두 공격하는 기본 화력.',
    mods: [{ id: 'rapid', name: '연사 강화형', desc: '공격 속도 +60%' }, { id: 'burst', name: '폭발 탄환형', desc: '명중 시 소폭발(범위 45)' }] },
  tesla: { name: '전격탑', cat: 'atk', cost: 60, hp: 220, r: 20, range: 235, rate: 1.1, dmg: 24, elem: 'bolt', air: true, slot: true, chains: 3, energy: 2,
    role: '연쇄 · 밀집 대응', desc: '번개가 주변 적에게 연쇄된다. 방벽을 통해 전도된다.',
    mods: [{ id: 'overload', name: '과부하형', desc: '연쇄 +3' }, { id: 'conduct', name: '전도 증폭형', desc: '방벽을 거칠 때 번개 피해 +60%, 전도 거리 증가' }] },
  mortar: { name: '중포', cat: 'atk', cost: 80, hp: 300, r: 22, range: 500, minRange: 90, rate: 2.6, dmg: 70, splash: 85, elem: 'phys', air: false, slot: true, energy: 1,
    role: '곡사 · 광역 · 벽 너머', desc: '포물선 포탄으로 장애물 너머의 적 무리를 폭격한다. 공중 공격 불가.',
    mods: [{ id: 'cluster', name: '다중 포탄형', desc: '착탄 지점 주변에 자탄 4발 추가 폭발' }, { id: 'incend', name: '속성탄형', desc: '착탄 지점에 화염 장판(화염 속성)' }, { id: 'wide', name: '광역 폭발형', desc: '폭발 범위 +60%' }] },
  sniper: { name: '저격탑', cat: 'atk', cost: 90, hp: 220, r: 20, range: 680, rate: 2.4, dmg: 170, elem: 'phys', air: true, slot: true, energy: 2,
    role: '초장거리 · 단일 고화력', desc: '가장 강한 적(정예·보스·브루트)을 우선 노린다. 느리지만 한 발이 치명적이다.',
    mods: [{ id: 'pierce', name: '관통 특화형', desc: '탄환이 직선상의 모든 적을 관통' }, { id: 'crit', name: '치명타 특화형', desc: '35% 확률로 피해 3배' }, { id: 'hunter', name: '정예 사냥형', desc: '정예·보스·수호자에게 피해 2.2배' }] },
  flak: { name: '대공포', cat: 'atk', cost: 55, hp: 240, r: 20, range: 420, rate: 0.32, dmg: 20, elem: 'phys', air: true, airOnly: true, slot: true, energy: 1,
    role: '대공 전용 · 빠른 추적', desc: '비행형 적만 공격한다. 공중 폭발 파편으로 무리를 떨어뜨린다.',
    mods: [{ id: 'missile', name: '유도 미사일형', desc: '유도 미사일: 피해 2.5배, 발사 간격 증가' }, { id: 'scatter', name: '산탄 플랙형', desc: '공중 폭발 범위 +70%' }] },
  flame: { name: '화염 포탑', cat: 'atk', cost: 70, hp: 280, r: 20, range: 175, rate: 0.09, dmg: 5, elem: 'fire', air: false, slot: true, boss: true, energy: 1,
    role: '근거리 부채꼴 · 지속 피해', desc: '전방 부채꼴 화염 방사. 밀집한 적을 녹인다. (파쇄자 처치 보상)',
    mods: [{ id: 'napalm', name: '네이팜형', desc: '화상 피해 2배' }, { id: 'wide', name: '광역 분사형', desc: '분사각 2배, 사거리 +30' }] },
  frost: { name: '빙결 장치', cat: 'def', cost: 50, hp: 240, r: 20, range: 175, rate: 0.5, elem: 'ice', air: true, slot: true, energy: 1,
    role: '광역 둔화 · 빙결', desc: '주변 적을 냉각해 느리게 만들고 빙결시킨다. 빙결된 적은 물리 피해 1.8배, 화염 피해 2.5배.',
    mods: [{ id: 'deep', name: '혹한형', desc: '냉각량 +70%' }, { id: 'shard', name: '파편형', desc: '빙결된 적이 물리 피해를 받으면 파편 폭발' }] },
  mine: { name: '지뢰 매설기', cat: 'def', cost: 60, hp: 200, r: 20, range: 170, rate: 4, elem: 'phys', slot: false, energy: 1,
    role: '구역 지뢰 · 함정', desc: '주변에 지뢰를 최대 6개 매설한다. 접근한 지상 적에게 폭발 피해.',
    mods: [{ id: 'frost', name: '냉기 지뢰형', desc: '폭발이 얼음 속성 + 강한 냉각' }, { id: 'cluster', name: '집속 지뢰형', desc: '폭발 후 자탄 3발 추가 폭발' }] },
  decoy: { name: '유인 장치', cat: 'def', cost: 35, hp: 900, r: 20, range: 320, slot: false, energy: 0,
    role: '어그로 · 적 유도', desc: '범위 내 지상 적이 이 장치를 우선 공격한다. 지뢰·화염·중포와 함께 쓰는 함정의 핵심.',
    mods: [{ id: 'boom', name: '자폭 유인형', desc: '파괴될 때 대폭발(피해 300)' }, { id: 'shock', name: '충격 유인형', desc: '1.5초마다 주변 적에게 번개 피해' }] },
  shield: { name: '방어막 생성기', cat: 'sup', cost: 85, hp: 200, r: 20, range: 190, slot: true, energy: 3,
    role: '범위 피해 흡수', desc: '범위 안의 시설·방벽·요새가 받는 피해를 방어막이 대신 흡수한다. 동력이 없으면 용량·재생 40%.',
    mods: [{ id: 'big', name: '대용량형', desc: '방어막 용량 1.8배' }, { id: 'reflect', name: '반사형', desc: '흡수한 피해의 30%를 공격자에게 반사' }] },
  repair: { name: '정비소', cat: 'sup', cost: 70, hp: 260, r: 22, range: 320, slot: true, energy: 2,
    role: '자동 수리 드론', desc: '수리 드론이 범위 안의 손상된 시설·방벽·요새·거점을 수리한다.',
    mods: [{ id: 'drones', name: '드론 증설형', desc: '수리 드론 +2' }, { id: 'rebuild', name: '복구형', desc: '파괴된 시설을 12초에 걸쳐 40% 체력으로 재가동' }] },
  gen: { name: '발전기', cat: 'sup', cost: 50, hp: 300, r: 22, range: 260, slot: true, energy: 0, cap: 6,
    role: '동력 공급(용량 6)', desc: '범위 안 시설에 동력 용량 6을 공급한다. 동력을 받은 시설은 공격 속도 +35%. 비행형 적의 주요 목표.',
    mods: [{ id: 'amp', name: '증폭형', desc: '동력 용량 10, 범위 +25%' }, { id: 'overcharge', name: '과충전형', desc: '이 발전기의 동력을 받은 시설 피해 +25%' }] },
  // --- 방벽 모듈 (격자 50px, 자동 연결) ---
  wall: { name: '철벽', cat: 'wall', cost: 15, hp: 700, r: 25, grid: true, blocks: true, energy: 0,
    role: '기본 방벽', desc: '적의 이동을 막는 금속 방벽. 드래그로 연속 설치, 인접 방벽과 자동 연결. 번개를 전도한다.',
    mods: [{ id: 'reinforce', name: '보강형', desc: '최대 체력 2배' }, { id: 'spikes', name: '가시형', desc: '닿은 적에게 초당 18 피해' }] },
  wallR: { name: '강화 방벽', cat: 'wall', cost: 35, hp: 1500, r: 25, grid: true, blocks: true, armor: 0.3, energy: 0,
    role: '중장갑 방벽', desc: '두꺼운 장갑으로 받는 피해 30% 감소. 브루트의 공성을 버틴다.',
    mods: [{ id: 'selfrepair', name: '자가 수복형', desc: '초당 최대 체력 1.5% 회복' }, { id: 'bulwark', name: '보루형', desc: '인접(120) 포탑 피해 +20%' }] },
  wallE: { name: '전기 방벽', cat: 'wall', cost: 40, hp: 600, r: 25, grid: true, blocks: true, energy: 1, elem: 'bolt',
    role: '공격형 방벽', desc: '동력을 받으면 이 벽을 공격하는 적에게 전기 반격(25). 번개 전도 시 피해 +40%.',
    mods: [{ id: 'arc', name: '방전형', desc: '반격 번개가 주변 적 2명에게 연쇄' }, { id: 'pylon', name: '전도탑형', desc: '전도 거리·피해 증가, 반격 피해 2배' }] },
  gate: { name: '게이트', cat: 'wall', cost: 30, hp: 900, r: 25, grid: true, blocks: true, gate: true, energy: 0,
    role: '아군 통행문', desc: '플레이어는 통과하고 적은 막는다. 방어선에 출입구를 만든다.',
    mods: [{ id: 'reinforce', name: '보강형', desc: '최대 체력 2배' }, { id: 'spikes', name: '가시형', desc: '닿은 적에게 초당 18 피해' }] },
};
const STRUCT_ORDER = ['cannon', 'tesla', 'mortar', 'sniper', 'flak', 'flame', 'frost', 'mine', 'decoy', 'shield', 'repair', 'gen'];
const WALL_ORDER = ['wall', 'wallR', 'wallE', 'gate'];
const BUILD_KEYS = { Digit1: 'cannon', Digit2: 'tesla', Digit3: 'mortar', Digit4: 'sniper', Digit5: 'flak', Digit6: 'flame', Digit7: 'frost', Digit8: 'mine', Digit9: 'decoy', Digit0: 'shield', Minus: 'repair', Equal: 'gen' };
const KEY_LABEL = { cannon: '1', tesla: '2', mortar: '3', sniper: '4', flak: '5', flame: '6', frost: '7', mine: '8', decoy: '9', shield: '0', repair: '-', gen: '=', wall: 'Z', wallR: 'Z', wallE: 'Z', gate: 'U' };
const START_UNLOCK = { cannon: true, wall: true, gen: true, gate: true };
const FIELD_LIMIT_BASE = 16, WALL_LIMIT_BASE = 60, FIELD_PER_OUTPOST = 8, WALL_PER_OUTPOST = 25, TEMP_LIMIT = 4, TEMP_LIFE = 150;
const UPG_COST = [0, 1.0, 1.6];
const NAV = 50; // 방벽 격자 = 길찾기 격자

// ---------- 적 ----------
const ENEMIES = {
  swarm:    { name: '스웜',     hp: 14,  spd: 95,  dmg: 7,  r: 10, xp: 1,  scrap: 0.25, target: 'player', desc: '약하지만 무리 지어 몰려온다. 막히면 길을 찾아 우회한다.' },
  brute:    { name: '브루트',   hp: 200, spd: 44,  dmg: 32, r: 24, xp: 8,  scrap: 3,    target: 'struct', siege: 2.5, heavy: true, fireproof: true, desc: '방어 시설과 방벽을 정면으로 부수는 공성형.' },
  burrower: { name: '버로워',   hp: 85,  spd: 120, dmg: 18, r: 16, xp: 5,  scrap: 1.5,  target: 'rear', desc: '지하로 이동해 방벽 아래로 침투한다. 흙먼지 궤적을 남긴다.' },
  flyer:    { name: '플라이어', hp: 45,  spd: 128, dmg: 12, r: 14, xp: 4,  scrap: 1,    target: 'power', air: true, desc: '방벽을 넘어 비행한다. 발전기를 노린다. 대공포에 약하다.' },
  spitter:  { name: '스피터',   hp: 40,  spd: 72,  dmg: 10, r: 14, xp: 4,  scrap: 1,    target: 'player', ranged: 290, special: true, desc: '특수 개체 — 거리를 유지하며 독액을 뱉는다. 한 전장에 몇 마리만 나타난다.' },
  bloater:  { name: '블로터',   hp: 95,  spd: 40,  dmg: 14, r: 19, xp: 5,  scrap: 1.5,  target: 'player', desc: '죽으면 독구름을 남긴다. 불타며 죽으면 독성 폭발.' },
  shieldbug:{ name: '방패병',   hp: 130, spd: 62,  dmg: 18, r: 18, xp: 6,  scrap: 2,    target: 'player', front: true, desc: '정면 키틴 방패가 피해 75%를 막는다. 측면·후방, 폭발, 철갑탄으로 공략한다.' },
  disruptor:{ name: '교란체',   hp: 70,  spd: 80,  dmg: 6,  r: 15, xp: 6,  scrap: 2,    target: 'struct', stand: 190, desc: '포탑 근처에 머물며 교란파를 뿜는다. 반경 230 안 공격 포탑이 사격하지 못한다.' },
  sapper:   { name: '자폭충',   hp: 55,  spd: 135, dmg: 120,r: 14, xp: 5,  scrap: 1.5,  target: 'power', desc: '발전기·시설로 돌진해 자폭한다. 닿으면 0.7초 점화 후 폭발. 먼저 쏘면 적끼리 휘말린다.' },
  artillery:{ name: '포격체',   hp: 110, spd: 38,  dmg: 34, r: 22, xp: 8,  scrap: 3,    target: 'struct', ranged: 620, lob: true, desc: '먼 거리에서 산성 포탄을 곡사한다. 착탄 지점이 미리 표시된다. 방벽 너머로도 쏜다.' },
  nestguard:{ name: '군락수호체', hp: 420, spd: 58, dmg: 26, r: 26, xp: 14, scrap: 5,    target: 'player', heavy: true, desc: '네스트 곁을 지킨다. 살아 있는 동안 네스트가 받는 피해 -60%.' },
  splitter: { name: '분열체',   hp: 120, spd: 58,  dmg: 16, r: 20, xp: 6,  scrap: 2,    target: 'player', desc: '죽으면 스웜 4마리로 갈라진다. 불에 탄 채 죽으면 분열하지 못한다.' },
  nest:     { name: '네스트',   hp: 900, spd: 0,   dmg: 0,  r: 46, xp: 40, scrap: 30,   target: 'none', still: true, desc: '주변에 몬스터를 계속 생산하는 군락.' },
  boss:     { name: '파쇄자',   hp: 9000,spd: 62,  dmg: 40, r: 62, xp: 300,scrap: 250,  target: 'player', heavy: true, desc: '거대한 장갑 괴물. 돌진이 벽에 막히면 약점이 드러난다.' },
  queen:    { name: '균열 여왕', hp: 15000, spd: 62, dmg: 35, r: 72, xp: 400, scrap: 300, target: 'player', heavy: true, desc: '변경 북동부의 산란 개체. 알주머니 · 땅굴 습격 · 비상 3단계로 싸운다.' },
  guardian: { name: '수호자',   hp: 5000,spd: 50,  dmg: 30, r: 56, xp: 200,scrap: 150,  target: 'player', heavy: true, desc: '중계 장치를 지키는 거대 개체. 공격 전에 경고 표시가 나타난다.' },
  pylon:    { name: '공명 첨탑', hp: PYLON_HP, spd: 0, dmg: 0, r: 44, xp: 60, scrap: 40, target: 'none', still: true, desc: '심연의 핵을 보호하는 첨탑. 몬스터를 생산한다.' },
  core:     { name: 'ORPHEUS 방어기', hp: CORE_HP, spd: 0, dmg: 0, r: 92, xp: 800, scrap: 600, target: 'none', still: true, heavy: true, desc: '공명핵을 지키는 ORPHEUS 의 최종 방어 기계. 첨탑이 모두 무너지면 방어막이 사라진다.' },
};
const ENEMY_CAP = 380;

// ---------- 거점 / 이동 요새 ----------
const OUTPOST_COST = 100, OUTPOST_REBUILD = 100, OUTPOST_HP = 1500;
const FORT_SLOTS = [
  { id: 'FL', name: '전방 좌측', x: -72, y: -58 }, { id: 'FR', name: '전방 우측', x: 72, y: -58 },
  { id: 'L',  name: '좌측 측면', x: -98, y: 2 },   { id: 'R',  name: '우측 측면', x: 98, y: 2 },
  { id: 'RL', name: '후방 좌측', x: -72, y: 62 },  { id: 'RR', name: '후방 우측', x: 72, y: 62 },
  { id: 'FM', name: '전방 중앙', x: 0, y: -92 },   { id: 'RM', name: '후방 중앙', x: 0, y: 92 },
];
const FORT_HW = 124, FORT_HH = 100, FORT_BASE_HP = 3000;
const FORT_UPGRADES = {
  armor:   { name: '장갑 증설',   max: 4, cost: l => 150 + 120 * l, desc: '요새 최대 체력 +800. 외부 장갑판 추가.' },
  slots:   { name: '장착 지점 확장', max: 1, cost: () => 350, desc: '전방 중앙·후방 중앙 장착 지점 +2.', part: true },
  power:   { name: '동력로 개조', max: 1, cost: () => 220, desc: '요새 장착 시설에 동력 용량 10을 공급한다.' },
  command: { name: '지휘실 확장', max: 3, cost: l => 160 + 100 * l, desc: '지휘 비콘 범위 +15%, 방벽 최대 체력 +10%.' },
  magnet:  { name: '자동 수집기', max: 2, cost: l => 120 + 100 * l, desc: '플레이어 수집 범위 +40%.' },
  engine:  { name: '추진 기관',   max: 2, cost: l => 140 + 120 * l, desc: '요새 이동 속도 +35%.' },
  // 해린 합류 후 해금되는 요새 개조
  wallwork:{ name: '방벽 공학',   max: 2, cost: l => 180 + 120 * l, desc: '모든 방벽 최대 체력 +20%.', need: 'harin' },
  aegis:   { name: '요새 보호막', max: 1, cost: () => 320, desc: '요새가 초당 25씩 재생되는 보호막(최대 600)을 얻는다.', need: 'harin' },
  bay:     { name: '주민 숙소 증설', max: 2, cost: l => 150 + 100 * l, desc: '요새 작업 슬롯 +3.', need: 'harin' },
};
const DOCK_BONUS = '정박 중: 받는 피해 -30% · 자동 수리 3배 · 반경 350 안에서 플레이어 회복 · 귀환/빠른 이동 거점';

// ---------- 패시브 / 특성 (이전 레벨업 성장 — 저장 이관 · 보존 효과 표시용, 새로 얻지 않는다) / 유물 ----------
const PASSIVES = {
  armor:  { name: '강화 외골격', max: 5, desc: '최대 체력 +20' },
  speed:  { name: '증기 추진기', max: 5, desc: '이동 속도 +8%' },
  magnet: { name: '자력 수집기', max: 5, desc: '수집 범위 +30%' },
  cdr:    { name: '과급 장치',   max: 5, desc: '무기·능력 재사용 대기 -7%' },
  dmg:    { name: '정밀 조준',   max: 5, desc: '플레이어 피해 +10%' },
  eng:    { name: '공병 교본',   max: 5, desc: '시설 피해 +12%, 시설 체력 +10%', tag: '시설 강화' },
  cmd:    { name: '지휘 프로토콜', max: 5, desc: '지휘 비콘 범위 +15%, 비콘 피해 보너스 +10%', tag: '지휘 능력' },
  salv:   { name: '회수 기술',   max: 5, desc: '고철 획득 +15%' },
  heat:   { name: '과열 코어',   max: 5, desc: '화염 피해 +12%, 화상 지속 +0.5초' },
};
const TRAITS = {
  chainreact: { name: '연쇄 반응', desc: '번개 연쇄로 처치한 적이 작은 번개를 한 번 더 방출한다.' },
  scraprain:  { name: '고철 비',   desc: '시설이 처치한 적이 고철을 50% 더 떨어뜨린다.' },
  phoenix:    { name: '불사의 맹세', desc: '전투 불능이 될 때 1회 즉시 부활(120초 재충전).' },
  fieldfix:   { name: '응급 수리 프로토콜', desc: '모든 시설이 초당 최대 체력의 1%를 회복한다.' },
  beaconpulse:{ name: '공명 비콘', desc: '지휘 비콘이 2초마다 플레이어 속성의 충격파를 방출한다.' },
};
const RELICS = {
  emberheart: { name: '잿불 심장',     desc: '화염 피해 +25%' },
  stormcell:  { name: '폭풍 축전기',   desc: '모든 번개 연쇄 +1' },
  frostcore:  { name: '서리 핵',       desc: '빙결 장치 냉각량 +30%' },
  ancientplate:{ name: '고대 장갑판',  desc: '요새 최대 체력 +500' },
  compass:    { name: '개척자의 나침반', desc: '이동 속도 +10%, 수집 범위 +20%' },
  lens:       { name: '공명 렌즈',     desc: '지휘 비콘 범위 +25%' },
};

