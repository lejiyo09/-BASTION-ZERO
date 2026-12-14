'use strict';
// ============================================================
// BASTION ZERO — 데이터 정의 (데이터 기반 설계)
// 무기·시설·적·지역·유물·업그레이드는 모두 여기서 정의한다.
// 새로운 콘텐츠는 이 파일에 항목을 추가하고, 필요한 경우에만
// 해당 행동 함수(entities.js 의 WEAPON_FN / STRUCT_FN 등)를 추가한다.
// ============================================================

const WORLD = 6000, SECT = 2000, GRID = 3;
const SAVE_KEY = 'bastion_zero_save_v1';

const ELEM = {
  phys:   { name: '물리', color: '#f1dfb4' },
  fire:   { name: '화염', color: '#ff7a2a' },
  bolt:   { name: '번개', color: '#8fe0ff' },
  ice:    { name: '얼음', color: '#bdf0ff' },
  poison: { name: '독',   color: '#a6e05a' },
};

// ---------- 플레이어 무기 ----------
const WEAPONS = {
  spear: {
    name: '번개창', elem: 'bolt', icon: 'spear',
    desc: '가장 가까운 적에게 번개창을 던진다. 명중한 적에서 번개가 연쇄된다.',
    lvDesc: l => `피해 ${16 + 7 * l} · 연쇄 ${Math.floor((l + 1) / 2)}${l >= 4 ? ' · 2발' : ''}`,
    evo: { name: '뇌신의 창', need: 'tesla', needText: '전격탑 1기 이상 보유',
      desc: '주기적으로 대규모 낙뢰가 떨어진다. 주변 전격탑의 연쇄 +2, 플레이어 연쇄 +1.' },
  },
  scatter: {
    name: '증기 산탄총', elem: 'phys', icon: 'scatter',
    desc: '마우스 방향으로 산탄을 발사한다. 근거리에서 강력하고 적을 밀쳐낸다.',
    lvDesc: l => `탄 ${5 + l}발 · 탄당 피해 ${8 + 3 * l}`,
    evo: { name: '파쇄 포격기', need: 'frost', needText: '빙결 장치 1기 이상 보유',
      desc: '산탄이 3명을 관통한다. 빙결된 적을 맞히면 얼음 파편이 폭발한다.' },
  },
  censer: {
    name: '화염 향로', elem: 'fire', icon: 'censer',
    desc: '플레이어 주위를 도는 화구가 닿는 적을 불태운다.',
    lvDesc: l => `화구 ${2 + Math.floor(l / 2)}개 · 피해 ${9 + 4 * l} · 반경 ${85 + 6 * l}`,
    evo: { name: '용광로 왕관', need: 'gen', needText: '발전기 1기 이상 보유',
      desc: '화구 +2, 화구가 지나간 자리에 화염 장판. 발전기 근처에서 피해 +40%.' },
  },
};
const WEAPON_MAX = 8, WEAPON_EVO_LV = 6;

// ---------- 시설 ----------
// cat: atk(공격) def(방어) sup(지원)
const STRUCTS = {
  cannon: {
    name: '기관포', cat: 'atk', cost: 40, hp: 260, r: 20, range: 310, rate: 0.17, dmg: 9, elem: 'phys', air: true, slot: true,
    desc: '빠른 연사 포탑. 지상·공중 모두 공격.',
    mods: [{ id: 'rapid', name: '연사 강화형', desc: '공격 속도 +60%' },
           { id: 'burst', name: '폭발 탄환형', desc: '명중 시 소폭발(범위 45)' }],
  },
  tesla: {
    name: '전격탑', cat: 'atk', cost: 60, hp: 220, r: 20, range: 235, rate: 1.1, dmg: 24, elem: 'bolt', air: true, slot: true, chains: 3,
    desc: '번개가 주변 적에게 연쇄된다. 방벽을 통해 전도된다.',
    mods: [{ id: 'overload', name: '과부하형', desc: '연쇄 +3' },
           { id: 'conduct', name: '전도 증폭형', desc: '방벽을 거칠 때 번개 피해 +60%, 전도 거리 증가' }],
  },
  mortar: {
    name: '중포', cat: 'atk', cost: 80, hp: 300, r: 22, range: 500, minRange: 90, rate: 2.6, dmg: 70, splash: 85, elem: 'phys', air: false, slot: true,
    desc: '느리지만 강력한 곡사 폭발. 공중 공격 불가.',
    mods: [{ id: 'cluster', name: '집속탄형', desc: '착탄 지점 주변에 자탄 4발 추가 폭발' },
           { id: 'incend', name: '소이탄형', desc: '착탄 지점에 화염 장판(화염 속성)' }],
  },
  wall: {
    name: '방벽', cat: 'def', cost: 15, hp: 700, r: 22, slot: false, blocks: true,
    desc: '적의 이동을 막는 금속 방벽. 번개를 전도한다.',
    mods: [{ id: 'reinforce', name: '강화 장갑형', desc: '최대 체력 2배' },
           { id: 'spikes', name: '가시 방벽형', desc: '닿은 적에게 초당 18 피해' }],
  },
  frost: {
    name: '빙결 장치', cat: 'def', cost: 50, hp: 240, r: 20, range: 175, rate: 0.5, elem: 'ice', air: true, slot: true,
    desc: '주변 적을 냉각해 느리게 만들고, 한계에 달하면 빙결시킨다.',
    mods: [{ id: 'deep', name: '혹한형', desc: '냉각량 +70%' },
           { id: 'shard', name: '파편형', desc: '빙결된 적이 물리 피해를 받으면 파편 폭발' }],
  },
  gen: {
    name: '발전기', cat: 'sup', cost: 50, hp: 300, r: 22, range: 260, slot: true,
    desc: '범위 내 시설에 동력 공급(공격 속도 +35%). 비행형 적의 주요 목표.',
    mods: [{ id: 'amp', name: '증폭형', desc: '동력 효과 +35% → +60%, 범위 +25%' },
           { id: 'repair', name: '수리 드론형', desc: '범위 내 시설을 초당 5 수리' }],
  },
  flame: {
    name: '화염 포탑', cat: 'atk', cost: 70, hp: 280, r: 20, range: 175, rate: 0.09, dmg: 5, elem: 'fire', air: false, slot: true, boss: true,
    desc: '근거리 화염 방사. 화상 피해 누적. (파쇄자 처치 보상)',
    mods: [{ id: 'napalm', name: '네이팜형', desc: '화상 피해 2배' },
           { id: 'wide', name: '광역 분사형', desc: '분사각 2배, 사거리 +30' }],
  },
};
const STRUCT_ORDER = ['cannon', 'tesla', 'mortar', 'wall', 'frost', 'gen', 'flame'];
const START_UNLOCK = { cannon: true, wall: true, gen: true };
const FIELD_LIMIT_BASE = 12;
const UPG_COST = [0, 1.0, 1.6]; // 레벨 2, 3 업그레이드 비용 배수(기본 비용 기준)

// ---------- 적 ----------
// target: player | struct | power | rear
const ENEMIES = {
  swarm:    { name: '스웜',     hp: 14,  spd: 95,  dmg: 7,  r: 10, xp: 1,  scrap: 0.25, target: 'player', desc: '약하지만 무리 지어 몰려온다.' },
  brute:    { name: '브루트',   hp: 200, spd: 44,  dmg: 32, r: 24, xp: 8,  scrap: 3,    target: 'struct', siege: 2.5, heavy: true, fireproof: true, desc: '방어 시설과 요새를 파괴하는 공성형.' },
  burrower: { name: '버로워',   hp: 85,  spd: 120, dmg: 18, r: 16, xp: 5,  scrap: 1.5,  target: 'rear', desc: '지하로 이동해 방어선 뒤를 습격한다. 흙먼지 궤적을 남긴다.' },
  flyer:    { name: '플라이어', hp: 45,  spd: 128, dmg: 12, r: 14, xp: 4,  scrap: 1,    target: 'power', air: true, desc: '방벽을 무시하고 비행한다. 발전기를 노린다.' },
  spitter:  { name: '스피터',   hp: 40,  spd: 72,  dmg: 10, r: 14, xp: 4,  scrap: 1,    target: 'player', ranged: 290, desc: '거리를 유지하며 독액을 뱉는다.' },
  bloater:  { name: '블로터',   hp: 95,  spd: 40,  dmg: 14, r: 19, xp: 5,  scrap: 1.5,  target: 'player', desc: '죽으면 독구름을 남긴다. 불타며 죽으면 독성 폭발.' },
  nest:     { name: '네스트',   hp: 900, spd: 0,   dmg: 0,  r: 46, xp: 40, scrap: 30,   target: 'none', still: true, desc: '주변에 몬스터를 계속 생산하는 군락.' },
  boss:     { name: '파쇄자',   hp: 9000,spd: 62,  dmg: 40, r: 62, xp: 300,scrap: 250,  target: 'player', heavy: true, desc: '거대한 장갑 괴물. 전면 장갑은 대부분의 피해를 막는다. 돌진이 벽에 막히면 약점이 드러난다.' },
};
const ENEMY_CAP = 380;

// ---------- 지역(잿빛 화산지대) ----------
const REGION_NAME = '잿빛 화산지대';
const SECTORS = [
  { name: '검은 분화구',   owner: 'enemy', threat: 40, nests: 3, tint: 'rgba(40,10,10,0.18)' },
  { name: '파쇄자의 둥지', owner: 'enemy', threat: 50, nests: 2, tint: 'rgba(60,20,0,0.22)', lair: true },
  { name: '유황 협곡',     owner: 'enemy', threat: 35, nests: 2, tint: 'rgba(90,80,0,0.12)' },
  { name: '잿불 평원',     owner: 'enemy', threat: 18, nests: 1, tint: 'rgba(0,0,0,0)' },
  { name: '붕괴한 제련소', owner: 'enemy', threat: 30, nests: 2, tint: 'rgba(80,40,20,0.15)' },
  { name: '용암 강줄기',   owner: 'enemy', threat: 32, nests: 2, tint: 'rgba(120,30,0,0.14)' },
  { name: '쇳빛 고개',     owner: 'enemy', threat: 15, nests: 1, tint: 'rgba(30,40,60,0.15)' },
  { name: '착륙 지점',     owner: 'player', threat: 5, nests: 0, tint: 'rgba(0,0,0,0)', start: true },
  { name: '그을린 폐허',   owner: 'enemy', threat: 16, nests: 1, tint: 'rgba(40,30,30,0.15)' },
];
const OUTPOST_COST = 150, OUTPOST_REBUILD = 100, OUTPOST_HP = 1500;

// ---------- 이동 요새 ----------
// 장착 지점(요새 중심 기준, 요새는 북쪽을 향함)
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
  power:   { name: '동력로 개조', max: 1, cost: () => 220, desc: '요새 장착 시설이 항상 동력 공급 상태가 된다.' },
  command: { name: '지휘실 확장', max: 3, cost: l => 160 + 100 * l, desc: '야전 시설 설치 한도 +4.' },
  magnet:  { name: '자동 수집기', max: 2, cost: l => 120 + 100 * l, desc: '플레이어 수집 범위 +40%.' },
  engine:  { name: '추진 기관',   max: 2, cost: l => 140 + 120 * l, desc: '요새 이동 속도 +35%.' },
};

// ---------- 패시브 ----------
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

// ---------- 희귀 특성 ----------
const TRAITS = {
  chainreact: { name: '연쇄 반응', desc: '번개 연쇄로 처치한 적이 작은 번개를 한 번 더 방출한다.' },
  scraprain:  { name: '고철 비',   desc: '시설이 처치한 적이 고철을 50% 더 떨어뜨린다.' },
  phoenix:    { name: '불사의 맹세', desc: '전투 불능이 될 때 1회 즉시 부활(120초 재충전).' },
  fieldfix:   { name: '응급 수리 프로토콜', desc: '모든 시설이 초당 최대 체력의 1%를 회복한다.' },
  beaconpulse:{ name: '공명 비콘', desc: '지휘 비콘이 2초마다 플레이어 속성의 충격파를 방출한다.' },
};

// ---------- 유물 ----------
const RELICS = {
  emberheart: { name: '잿불 심장',     desc: '화염 피해 +25%' },
  stormcell:  { name: '폭풍 축전기',   desc: '모든 번개 연쇄 +1' },
  frostcore:  { name: '서리 핵',       desc: '빙결 장치 냉각량 +30%' },
  ancientplate:{ name: '고대 장갑판',  desc: '요새 최대 체력 +500' },
  compass:    { name: '개척자의 나침반', desc: '이동 속도 +10%, 수집 범위 +20%' },
  lens:       { name: '공명 렌즈',     desc: '지휘 비콘 범위 +25%' },
};

// ---------- 레벨 곡선 ----------
const xpNeed = lv => Math.floor(7 + lv * 6 + lv * lv * 0.55);
