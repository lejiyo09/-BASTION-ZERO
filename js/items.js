'use strict';
// ============================================================
// 아이템 데이터 — 무기 20종(총기 10 · 판타지 자동 10), 방어구 10, 회복품 8, 투척물 10,
// 배낭, 장비 모듈, 포탑 모듈, 설계도, 희귀도 · 랜덤 옵션 풀
// ============================================================
const RARITY = [
  { name: '일반', col: '#cfc6b8', mul: 1.00, aff: 0, slots: 0, w: 52 },
  { name: '개량', col: '#7cd67c', mul: 1.10, aff: 1, slots: 1, w: 30 },
  { name: '희귀', col: '#6ab0ff', mul: 1.22, aff: 2, slots: 1, w: 13 },
  { name: '영웅', col: '#c27aff', mul: 1.36, aff: 3, slots: 2, w: 4.2 },
  { name: '프로토타입', col: '#ffb347', mul: 1.50, aff: 3, slots: 2, w: 0.8 },
];
const AMMO = {
  light:   { name: '경탄',   col: '#ffd27a', pack: 30, desc: '리볼버 · 버스트 라이플 · SMG · 전투 소총' },
  shell:   { name: '산탄',   col: '#ff9a4a', pack: 10, desc: '증기 산탄총' },
  heavy:   { name: '중탄',   col: '#ff7a5a', pack: 20, desc: '헬파이어 기관총 · 롱워치 저격총' },
  special: { name: '특수탄', col: '#8fe0ff', pack: 4,  desc: '유탄 · 작살 · 레일 코일 셀' },
};
const AMMO_ORDER = ['light', 'shell', 'heavy', 'special'];

// ---------- 무기 ----------
// cls: gun(좌클릭 수동 사격) / auto(자동 공격). mode: semi 단발 · auto 연사 · burst 점사 · charge 충전
// 숙련도는 연구소 무기 공학 연구(총기 교범 / 공명 장비 이론)로 계열 전체에 적용된다.
const GUN = {
  scatter:  { name: '증기 산탄총',        elem: 'phys', ammo: 'shell', mag: 6,  mode: 'semi',  cd: 0.55, rl: 1.6, dmg: 9,   pellets: 6, spread: 0.55, sp: 700,  life: 0.42, kb: 70, recoil: 0.5,
    desc: '[단발] 근거리 산탄과 넉백. 가까울수록 강하다.', mods: [{ id: 'wide', name: '확산형 총열', desc: '산탄 +4발, 확산각 +40%, 넉백 2배' }, { id: 'slug', name: '집중 슬러그 총열', desc: '산탄 대신 슬러그 1발: 피해 5배, 3명 관통' }] },
  revolver: { name: '아르덴 리볼버',      elem: 'phys', ammo: 'light', mag: 6,  mode: 'semi',  cd: 0.3,  rl: 1.5, dmg: 46,  sp: 1700, life: 0.5, weak: 2.0, wz: 0.45, recoil: 0.35,
    desc: '[단발] 고위력 약점 사격. 적의 중심을 정확히 맞히면 2배 피해.', mods: [{ id: 'magnum', name: '고위력 장약', desc: '피해 +60%, 반동 증가, 재장전 +0.3초' }, { id: 'pierce', name: '관통 탄환', desc: '탄환이 2명을 관통' }] },
  burst:    { name: '스톰 버스트 라이플', elem: 'phys', ammo: 'light', mag: 24, mode: 'burst', cd: 0.42, rl: 1.7, dmg: 16,  n: 3, gap: 0.07, spread: 0.05, sp: 1600, life: 0.5, recoil: 0.12,
    desc: '[3점사] 중거리 연속 공격.', mods: [{ id: 'five', name: '5점사 기관부', desc: '한 번에 5발, 간격 +0.1초' }, { id: 'fast', name: '고속 3점사', desc: '점사 간격 -40%, 재사격 -35%' }] },
  smg:      { name: '래피드 SMG',         elem: 'phys', ammo: 'light', mag: 36, mode: 'auto',  cd: 0.07, rl: 1.4, dmg: 8,   spread: 0.16, sp: 1400, life: 0.36, recoil: 0.05,
    desc: '[연사] 고속 연사. 탄약 소비가 빠르다.', mods: [{ id: 'stable', name: '반동 제어 장치', desc: '확산 -60%, 반동 없음' }, { id: 'hyper', name: '고속 기관부', desc: '연사 속도 +35%, 탄창 +12' }] },
  battle:   { name: '밴가드 전투 소총',   elem: 'phys', ammo: 'light', mag: 20, mode: 'auto',  cd: 0.19, rl: 1.8, dmg: 22,  spread: 0.03, sp: 1800, life: 0.56, recoil: 0.1, weak: 1.4, wz: 0.3,
    desc: '[반자동 반복] 정확도와 연사의 균형.', mods: [{ id: 'scope', name: '정밀 조준기', desc: '확산 0, 사거리 +40%, 약점 피해 2배' }, { id: 'elem', name: '속성 탄환 공급기', desc: '탄마다 화염 → 얼음 → 번개 속성을 번갈아 쏜다' }] },
  mg:       { name: '헬파이어 기관총',    elem: 'phys', ammo: 'heavy', mag: 80, mode: 'auto',  cd: 0.08, rl: 3.2, dmg: 13,  spread: 0.09, sp: 1500, life: 0.5, heat: 1.7, recoil: 0.04, slow: 0.82,
    desc: '[지속 연사] 대용량 탄창. 쏘는 동안 과열되고 이동이 느려진다. 회전 가속이 필요하다.', mods: [{ id: 'cool', name: '냉각 총열', desc: '과열 속도 -45%' }, { id: 'ap', name: '중관통 탄환 공급기', desc: '탄환 1명 관통, 피해 +20%' }] },
  sniper:   { name: '롱워치 저격총',      elem: 'phys', ammo: 'heavy', mag: 5,  mode: 'semi',  cd: 1.0,  rl: 2.2, dmg: 150, pierce: 3, sp: 2600, life: 0.42, weak: 2.0, wz: 0.4, recoil: 0.8, laser: true,
    desc: '[단발] 높은 관통력과 긴 사거리. 조준선이 보인다.', mods: [{ id: 'weak', name: '약점 조준경', desc: '약점 판정 범위 +50%, 약점 피해 3배' }, { id: 'ap', name: '장갑 관통 장치', desc: '보스 정면 장갑 무시, 중장갑에게 피해 +50%' }] },
  launcher: { name: '모르타르 유탄발사기', elem: 'phys', ammo: 'special', mag: 4, mode: 'semi', cd: 0.7, rl: 2.4, dmg: 70, splash: 85, lob: 560, recoil: 0.6,
    desc: '[단발] 커서 지점으로 포물선 유탄. 장애물 너머 광역 폭발.', mods: [{ id: 'focus', name: '집속 폭발탄', desc: '피해 +70%, 범위 -30%, 기절 0.6초' }, { id: 'frag', name: '분열 유탄', desc: '착탄 후 자탄 4발이 흩어져 폭발' }] },
  harpoon:  { name: '아이언 작살총',      elem: 'phys', ammo: 'special', mag: 1, mode: 'semi', cd: 0.3, rl: 1.1, dmg: 60, sp: 1300, life: 0.48, pin: 2.5, recoil: 0.4,
    desc: '[단발] 작살로 적을 땅에 고정한다. 대형 적은 크게 느려진다.', mods: [{ id: 'cable', name: '강화 케이블', desc: '고정 4초, 맞힌 적을 플레이어 쪽으로 끌어당긴다' }, { id: 'conduct', name: '전도성 작살', desc: '고정된 적에게서 0.5초마다 번개가 2회 연쇄' }] },
  rail:     { name: '썬더코일 레일라이플', elem: 'bolt', ammo: 'special', mag: 3, mode: 'charge', cd: 0.4, rl: 2.6, dmg: 80, chargeT: 0.9, range: 1150, recoil: 0.9,
    desc: '[충전] 누르고 있다가 놓으면 발사. 직선상의 모든 적을 관통하고 장갑을 무시한다.', mods: [{ id: 'over', name: '과충전 코일', desc: '충전 1.6초, 완충 피해 2.2배 + 끝 지점 폭발' }, { id: 'multi', name: '다중 관통 코일', desc: '평행 광선 3줄 (양옆은 피해 50%)' }] },
};
const AUTO = {
  spear:     { name: '번개창',       elem: 'bolt',   target: '적이 밀집한 위치', desc: '밀집한 적 무리에 번개창을 던져 연쇄 감전시킨다.',
    mods: [{ id: 'split', name: '분열 도체', desc: '명중 시 창이 2개로 갈라져 다른 적을 노린다' }, { id: 'over', name: '과충전 코어', desc: '연쇄 피해 +60%, 공격 간격 +25%' }] },
  censer:    { name: '화염 향로',    elem: 'fire',   target: '주위를 도는 화구', desc: '주위를 도는 화구가 닿는 적을 불태운다.',
    mods: [{ id: 'fuel', name: '연료 증폭 장치', desc: '2.5초마다 화구가 폭발(범위 60)' }, { id: 'orbit', name: '회전 제어 장치', desc: '화구 +1, 궤도 반경이 커졌다 작아졌다 한다' }] },
  frostseal: { name: '서리의 인장',  elem: 'ice',    target: '접근 중인 적', desc: '다가오는 적에게 얼음 파편 3개를 날려 얼린다.',
    mods: [{ id: 'glacier', name: '빙하 인장', desc: '파편이 떨어진 자리에 빙판(둔화)' }, { id: 'lance', name: '서리 창', desc: '파편 대신 관통하는 얼음 창 1개(피해 2.5배)' }] },
  voidtome:  { name: '공허의 서',    elem: 'abyss',  target: '표식이 많이 쌓인 적', desc: '적에게 공허 표식을 새긴다. 5개가 쌓이면 공허 폭발.',
    mods: [{ id: 'collapse', name: '연쇄 붕괴', desc: '폭발이 주변 적에게 표식 2개를 옮긴다' }, { id: 'siphon', name: '심연 흡수', desc: '폭발마다 체력 4 회복' }] },
  thorns:    { name: '가시의 왕관',  elem: 'poison', target: '가장 큰 적 무리', desc: '적 무리 아래에 가시 지대를 솟게 해 묶어 둔다.',
    mods: [{ id: 'hedge', name: '가시 울타리', desc: '플레이어와 적 사이에 가시 울타리 5칸' }, { id: 'venom', name: '독가시', desc: '가시 피해 +50%, 중독' }] },
  lantern:   { name: '영혼 등불',    elem: 'abyss',  target: '처치 가능한 약한 적', desc: '약한 적부터 유령 불꽃으로 처치하고 영혼을 모은다. 10개면 영혼 폭발.',
    mods: [{ id: 'legion', name: '영혼 군단', desc: '모은 영혼이 주위를 돌며 적을 친다' }, { id: 'reaper', name: '수확자', desc: '체력 12% 이하의 일반 적을 즉시 처치' }] },
  chakram:   { name: '월광 차크람',  elem: 'phys',   target: '가장 먼 적', desc: '차크람이 날아갔다 돌아오며 길 위의 모든 적을 벤다.',
    mods: [{ id: 'twin', name: '쌍월', desc: '차크람 2개를 양쪽으로 던진다' }, { id: 'crescent', name: '초승 궤도', desc: '플레이어 주위를 크게 한 바퀴 돈 뒤 돌아온다' }] },
  bell:      { name: '천둥의 종',    elem: 'bolt',   target: '주변 전체(충격파)', desc: '주기적으로 울려 주변에 번개 충격파와 넉백.',
    mods: [{ id: 'reso', name: '공명 종', desc: '충격파가 범위 안 전격탑을 즉시 발사시킨다' }, { id: 'tremor', name: '진동 종', desc: '맞은 적 기절 0.8초' }] },
  hourglass: { name: '시간의 모래시계', elem: 'abyss', target: '가장 빠른 적 무리', desc: '시간장을 펼쳐 적을 느리게 하고, 끝날 때 쌓인 피해 일부를 다시 터뜨린다.',
    mods: [{ id: 'stasis', name: '정지 장치', desc: '시간장 시작 시 일반 적 1.2초 정지' }, { id: 'haste', name: '가속 장치', desc: '시간장 안의 적이 있는 동안 플레이어 이동 +20%' }] },
  sprite:    { name: '수정 정령',    elem: 'phys',   target: '플레이어 근처의 위협', desc: '정령이 곁을 떠다니며 가까운 위협을 쏘고, 날아오는 독액을 막는다.',
    mods: [{ id: 'bulwark', name: '수정 방벽', desc: '방어 간격 -50%, 막을 때 보호막 15' }, { id: 'twin', name: '쌍둥이 정령', desc: '정령 2기' }] },
};
// 숙련도 설명
const MASTERY_DESC = l => `숙련도 Lv${l}: 이 계열 무기 피해 +${Math.round((l - 1) * 12)}%`;

// ---------- 방어구 ----------
// dr: 피해 감소, spd: 이동 배율, 그 외 고유 기능 (equip.js applyEquipStats 에서 실제 반영)
const ARMORS = {
  jacket:   { name: '폐허 탐색자 재킷',     dr: 0.05, spd: 1.0,  bag: 6,  desc: '가방 +6칸, 상자·정예 장비 획득률 +15%', fx: 'luck' },
  plate:    { name: '강화 철판 흉갑',       dr: 0.18, spd: 0.95, desc: '받는 피해 -18%. 조금 무겁다.' },
  bastion:  { name: '바스티온 중장갑',      dr: 0.30, spd: 0.85, desc: '받는 피해 -30%, 밀려나지 않는다. 대시 재사용 +30%.', fx: 'heavy' },
  insul:    { name: '절연 전투복',          dr: 0.08, spd: 1.0,  desc: '번개 피해 면역. 맞으면 주변 적에게 반격 방전.', fx: 'insul' },
  heat:     { name: '내열 방호복',          dr: 0.08, spd: 1.0,  desc: '용암·화상 피해 면역. 화염 피해 -60%.', fx: 'heat' },
  biohaz:   { name: '생체 방호복',          dr: 0.08, spd: 1.0,  desc: '중독 면역, 독성 늪 둔화 없음, 독구름 무시.', fx: 'bio' },
  reso:     { name: '공명 보호 외투',       dr: 0.04, spd: 1.0,  desc: '피해를 대신 받는 보호막 60 (4초간 피해 없으면 재생).', fx: 'shield' },
  scout:    { name: '정찰용 경량 외골격',   dr: 0.0,  spd: 1.18, desc: '이동 속도 +18%, 대시 재사용 -35%.', fx: 'scout' },
  medic:    { name: '응급 지원 전투복',     dr: 0.06, spd: 1.0,  desc: '전투 밖(4초)에서 초당 체력 2 회복. 회복품 효과 +50%.', fx: 'medic' },
  adaptive: { name: '프로토타입 적응형 장갑', dr: 0.10, spd: 1.0, desc: '같은 종류의 피해(근접·원거리·환경)를 3번 받으면 그 종류에 40% 저항.', fx: 'adapt', proto: true },
};
// ---------- 회복품 ----------
const MEDS = {
  medkit:   { name: '기본 응급 키트',   use: 1.2, desc: '2초에 걸쳐 체력 40 회복.' },
  medkit2:  { name: '고급 의료 키트',   use: 1.6, desc: '체력 90 회복, 중독 해제.' },
  bandage:  { name: '지혈 붕대',        use: 0.4, desc: '즉시 체력 15 회복. 빠르게 쓴다.' },
  stim:     { name: '전투용 자극제',    use: 0.3, desc: '8초간 이동 +25%, 공격 속도 +20%. 끝나면 체력 10 소모.' },
  ampoule:  { name: '생체 회복 앰풀',   use: 0.8, desc: '15초간 초당 체력 4 회복.' },
  battery:  { name: '에너지 배터리',    use: 0.6, desc: '대시·충격파 재사용 초기화, 일제포격 +20%, 손에 든 총 즉시 재장전.' },
  antidote: { name: '해독 주사',        use: 0.5, desc: '중독 해제, 20초간 중독 면역.' },
  revive:   { name: '긴급 소생 주사',   use: 0.8, desc: '90초 안에 쓰러지면 그 자리에서 체력 50%로 일어난다.' },
};
// ---------- 투척물 ----------
const THROWS = {
  frag:    { name: '파편 수류탄', fuse: 0.9, r: 110, desc: '폭발 피해 120(범위 110).' },
  molotov: { name: '화염병',      fuse: 0,   r: 90,  desc: '깨지면서 5초간 불바다(초당 30).' },
  ice:     { name: '빙결 폭탄',   fuse: 0.6, r: 130, desc: '범위 안의 적을 즉시 빙결.' },
  shock:   { name: '전격 수류탄', fuse: 0.6, r: 120, desc: '번개 피해 60 + 각 적에게서 3회 연쇄.' },
  acid:    { name: '부식성 플라스크', fuse: 0, r: 100, desc: '산성 웅덩이 6초: 적이 받는 피해 +35%, 초당 14.' },
  emp:     { name: 'EMP 폭탄',    fuse: 0.7, r: 160, desc: '적 보호막 제거, 비행형 추락(2초 지상), 2초 기절.' },
  flare:   { name: '유인 신호탄', fuse: 0,   r: 380, desc: '8초간 주변 지상 적이 신호탄으로 몰려든다.' },
  sticky:  { name: '점착 폭탄',   fuse: 2.0, r: 90,  desc: '맞은 적에게 붙어 2초 뒤 큰 폭발(320). 정예·보스 저격용.' },
  smoke:   { name: '연막탄',      fuse: 0.3, r: 170, desc: '9초간 연막: 안에 있는 플레이어를 원거리 적이 노리지 못한다.' },
  grav:    { name: '중력 구체',   fuse: 0.5, r: 220, desc: '3초간 주변 적을 중심으로 끌어당긴다.' },
};
const PACKS = {
  pack1: { name: '전술 배낭',       bag: 6,  desc: '가방 +6칸' },
  pack2: { name: '원정 배낭',       bag: 12, spd: 0.97, desc: '가방 +12칸, 이동 -3%' },
  pack3: { name: '공명 수납 배낭',  bag: 18, desc: '가방 +18칸' },
};
// ---------- 장비 모듈 (희귀도에 따른 슬롯에 장착) ----------
const MODULES = {
  m_mag:   { name: '확장 탄창',   for: 'gun',  desc: '탄창 +40%' },
  m_rate:  { name: '속사 기관',   for: 'any',  desc: '공격 속도 +15%' },
  m_lens:  { name: '정밀 렌즈',   for: 'any',  desc: '치명타 확률 +12% (피해 2배)' },
  m_ward:  { name: '수호 회로',   for: 'any',  desc: '내구도 감소 -60%, 받는 피해 -5%' },
  m_amp:   { name: '공명 증폭기', for: 'auto', desc: '사거리 +20%, 연쇄 +1' },
  m_leech: { name: '흡혈 회로',   for: 'any',  desc: '명중 시 4% 확률로 체력 3 회복' },
};
// ---------- 포탑 모듈 (Lv3 시설 1칸) ----------
const TMODS = {
  t_cap:  { name: '과충전 축전기', desc: '공격 속도 +25% (동력 소모 +1)' },
  t_lens: { name: '장거리 렌즈',   desc: '사거리 +25%' },
  t_ap:   { name: '철갑 장전기',   desc: '정예·대형·보스에게 피해 +40%' },
  t_rep:  { name: '자가 수복 회로', desc: '초당 최대 체력 1.5% 회복' },
  t_cryo: { name: '냉각 탄두',     desc: '이 시설의 공격이 적을 냉각시킨다 (피해 시 냉각 12)' },
};

// ---------- 랜덤 옵션 (affix) ----------
// for: gun / auto / any(무기) / arm(방어구). ex: 같은 장비에 함께 붙지 않는 그룹
const AFFIX = {
  dmg:    { for: 'any',  ex: 'p', name: v => `피해 +${v}%`,             lo: 6,  hi: 18 },
  rate:   { for: 'any',  ex: 'r', name: v => `공격 속도 +${v}%`,        lo: 5,  hi: 14 },
  crit:   { for: 'any',  ex: 'c', name: v => `치명타 확률 +${v}%`,      lo: 4,  hi: 12 },
  leech:  { for: 'any',            name: v => `명중 시 ${v}% 확률로 체력 회복`, lo: 2, hi: 5 },
  dash:   { for: 'any',            name: v => `회피 후 2초간 피해 +${v}%`, lo: 15, hi: 35 },
  durab:  { for: 'any',            name: v => `내구도 감소 -${v}%`,     lo: 25, hi: 60 },
  pierce: { for: 'gun',  ex: 'x', name: v => `관통 +${v}`,             lo: 1,  hi: 1 },
  mag:    { for: 'gun',            name: v => `탄창 +${v}%`,            lo: 15, hi: 40 },
  reload: { for: 'gun',            name: v => `재장전 -${v}%`,          lo: 10, hi: 30 },
  eff:    { for: 'gun',            name: v => `${v}% 확률로 탄약 미소모`, lo: 8,  hi: 20 },
  fire:   { for: 'gun',  ex: 'e', name: v => `${v}% 확률로 화염탄`,     lo: 15, hi: 35 },
  frost:  { for: 'gun',  ex: 'e', name: v => `${v}% 확률로 냉각탄`,     lo: 15, hi: 35 },
  shockr: { for: 'gun',  ex: 'e', name: v => `${v}% 확률로 연쇄 번개`,  lo: 10, hi: 25 },
  chain:  { for: 'auto', ex: 'x', name: v => `연쇄 · 대상 +${v}`,       lo: 1,  hi: 1 },
  range:  { for: 'auto',           name: v => `사거리 +${v}%`,          lo: 10, hi: 25 },
  dur:    { for: 'auto',           name: v => `효과 지속 +${v}%`,       lo: 15, hi: 35 },
  slowa:  { for: 'auto',           name: v => `명중 시 냉각 +${v}`,     lo: 8,  hi: 18 },
  echo:   { for: 'proto',          name: v => `${v}% 확률로 공격 반복`,  lo: 10, hi: 18 },
  hp:     { for: 'arm',            name: v => `최대 체력 +${v}`,        lo: 10, hi: 35 },
  res:    { for: 'arm',  ex: 'd', name: v => `받는 피해 -${v}%`,       lo: 3,  hi: 9 },
  spd:    { for: 'arm',            name: v => `이동 속도 +${v}%`,       lo: 3,  hi: 8 },
  regen:  { for: 'arm',            name: v => `초당 체력 +${(v / 10).toFixed(1)}`, lo: 3, hi: 10 },
  dashcd: { for: 'arm',            name: v => `대시 재사용 -${v}%`,     lo: 10, hi: 25 },
  thorn:  { for: 'arm',            name: v => `근접 공격자에게 반사 피해 ${v}`, lo: 8, hi: 25 },
  shield: { for: 'arm',  ex: 'd', name: v => `대시 후 보호막 ${v}`,    lo: 15, hi: 40 },
  bag:    { for: 'arm',            name: v => `가방 +${v}칸`,           lo: 2,  hi: 4 },
};

// ---------- 설계도 ----------
// tg: 'struct:<id>' / 'wpn:<id>' / 'arm:<id>' / 'med:<id>' / 'thr:<id>' / 'pack:<id>' / 'mod:<id>' / 'tmod:<id>'
function bpName(tg) {
  const [k, id] = tg.split(':');
  const n = k === 'struct' ? STRUCTS[id] && STRUCTS[id].name : k === 'wpn' ? (GUN[id] || AUTO[id]).name : k === 'arm' ? ARMORS[id].name : k === 'med' ? MEDS[id].name
    : k === 'thr' ? THROWS[id].name : k === 'pack' ? PACKS[id].name : k === 'mod' ? MODULES[id].name : k === 'tmod' ? TMODS[id].name : id;
  return n || id;
}
const BP_KIND_NAME = { struct: '시설', wpn: '무기', arm: '방어구', med: '회복품', thr: '투척물', pack: '배낭', mod: '장비 모듈', tmod: '포탑 모듈' };
// 시작부터 등록된 제작법 (기본 장비)
// 마법(판타지 자동) 장비는 시작 제작법에 없다 — 설계도 + 마력 정수로 '공명 단조'해야만 얻는다
const BP_START = ['wpn:revolver', 'wpn:scatter', 'med:medkit', 'med:bandage', 'thr:frag', 'arm:jacket', 'pack:pack1'];

// ---------- 전리품 테이블 ----------
// 장소 계열: mil(군수) lab(연구) fac(공장) bio(생체) abyss(심연)
const LOOT = {
  mil: { wpn: ['revolver', 'burst', 'smg', 'battle', 'mg', 'sniper', 'launcher', 'scatter'], arm: ['plate', 'bastion', 'scout', 'jacket'], thr: ['frag', 'shock', 'emp', 'sticky', 'smoke', 'flare'], med: ['medkit', 'bandage', 'stim'],
    bp: ['struct:rocket', 'struct:harpoon', 'struct:minelayer', 'struct:command', 'struct:sniper', 'struct:mortar', 'wpn:burst', 'wpn:smg', 'wpn:battle', 'wpn:mg', 'wpn:sniper', 'wpn:launcher', 'thr:emp', 'thr:sticky', 'mod:m_mag', 'arm:plate'], ammo: ['light', 'heavy', 'shell', 'special'] },
  lab: { wpn: ['frostseal', 'voidtome', 'hourglass', 'sprite', 'rail', 'spear', 'bell'], arm: ['reso', 'insul', 'adaptive'], thr: ['ice', 'grav', 'emp', 'shock'], med: ['battery', 'antidote', 'revive'],
    bp: ['struct:prism', 'struct:sonic', 'struct:tesla', 'struct:frost', 'struct:wallE', 'wpn:frostseal', 'wpn:voidtome', 'wpn:hourglass', 'wpn:sprite', 'wpn:rail', 'wpn:bell', 'mod:m_amp', 'mod:m_lens', 'tmod:t_lens', 'tmod:t_cryo', 'thr:grav', 'arm:reso', 'arm:insul', 'med:battery'], ammo: ['special'] },
  fac: { wpn: ['mg', 'launcher', 'harpoon', 'censer', 'scatter'], arm: ['heat', 'plate', 'bastion', 'jacket'], thr: ['molotov', 'frag', 'sticky'], med: ['medkit', 'stim'],
    bp: ['struct:modbench', 'struct:assembler', 'struct:quake', 'struct:acid', 'struct:mender', 'struct:dronebay', 'struct:wallR', 'wpn:harpoon', 'arm:heat', 'arm:bastion', 'pack:pack2', 'thr:molotov', 'mod:m_rate', 'mod:m_ward', 'tmod:t_cap', 'tmod:t_ap', 'tmod:t_rep'], ammo: ['heavy', 'special'] },
  bio: { wpn: ['thorns', 'lantern', 'chakram', 'censer', 'frostseal'], arm: ['biohaz', 'medic', 'scout'], thr: ['acid', 'molotov', 'smoke', 'flare'], med: ['medkit', 'medkit2', 'ampoule', 'antidote', 'revive'],
    bp: ['struct:acid', 'struct:dronebay', 'wpn:thorns', 'wpn:lantern', 'wpn:chakram', 'arm:biohaz', 'arm:medic', 'med:medkit2', 'med:ampoule', 'med:antidote', 'thr:acid', 'mod:m_leech', 'pack:pack2'], ammo: ['light', 'shell'] },
  abyss: { wpn: ['rail', 'voidtome', 'lantern', 'hourglass', 'chakram'], arm: ['adaptive', 'reso'], thr: ['grav', 'emp'], med: ['revive', 'medkit2'],
    bp: ['wpn:rail', 'arm:adaptive', 'pack:pack3', 'med:revive', 'thr:grav', 'struct:prism', 'struct:command'], ammo: ['special'] },
};
const BIOME_LOOT = { city: 'mil', snow: 'lab', forest: 'bio', volcano: 'fac', abyss: 'abyss' };
