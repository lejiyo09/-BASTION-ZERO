'use strict';
// ============================================================
// 총기 시스템 (B) — 실제 총기 모델 · 모듈형 파츠 · 호환성 · 탄약/탄창 · 단일 성능 계산기
//
//  · 등급(희귀도)은 총기에 쓰지 않는다. 총의 차이는 모델 · 장착 파츠 · 탄약 · 상태로만 생긴다.
//  · real: 실제 사실로 확인된 정보만 (제조사, 구경, 작동 방식, 발사 모드). 무게·피해 등은 모두 게임용 수치(g*).
//  · 성능은 faStats() 한 곳에서만 계산한다 — 발사 처리 · 인벤토리 · 무기고 비교 · HUD 가 같은 값을 쓴다.
//  · 파츠 효과는 게임 밸런스용 추상 배율이다. 현실의 개조·제작 절차는 담지 않는다.
//  · 기존 무기 계열(증기 산탄총 등 7종)은 가장 가까운 실총 모델로 옮긴다(FA_LEGACY). 유탄·작살·레일은
//    실총이 아닌 가상 특수 장비라 이번 개편 대상이 아니며 그대로 남는다.
// 새 총기 추가: FA_MODEL 에 항목 하나 + (필요하면) 탄창 · 기본 파츠를 FA_PART 에 추가. 전투 코드는 고치지 않는다.
// ============================================================

// ---------- 구경 · 탄종 ----------
// pool: 보통탄이 쓰는 기존 탄약 보유량(S.inv.ammo). 특수탄은 S.inv.ammoX['구경:탄종'] 에 따로 센다.
const FA_CAL = {
  '9x19':   { name: '9×19mm',          pool: 'light', loads: ['std', 'ap', 'hp', 'sub'] },
  '45acp':  { name: '.45 ACP',         pool: 'light', loads: ['std', 'hp'] },
  '46x30':  { name: '4.6×30mm',        pool: 'light', loads: ['std', 'ap'] },
  '57x28':  { name: '5.7×28mm',        pool: 'light', loads: ['std', 'ap'] },
  '545x39': { name: '5.45×39mm',       pool: 'light', loads: ['std', 'ap', 'hp'] },
  '556x45': { name: '5.56×45mm',       pool: 'light', loads: ['std', 'ap', 'hp'] },
  '762x51': { name: '7.62×51mm',       pool: 'heavy', loads: ['std', 'ap'] },
  '338lm':  { name: '.338 Lapua Magnum', pool: 'heavy', loads: ['std', 'ap'] },
  '12ga':   { name: '12게이지',         pool: 'shell', loads: ['std', 'slug'] },
};
// 탄종: 게임 배율. pen 관통 대상 수 증감, heavyM 중장갑·정예·보스 배율
const FA_LOAD = {
  std:  { name: '보통탄',  desc: '기본 탄. 기존 탄약 보유량을 쓴다.', dmgM: 1, pen: 0, spM: 1, noiseM: 1, heavyM: 1 },
  ap:   { name: '철갑탄',  desc: '관통 +1, 중장갑에게 강하다. 피해 약간 감소.', dmgM: 0.92, pen: 1, spM: 1.05, noiseM: 1, heavyM: 1.35, col: '#8fd0ff' },
  hp:   { name: '확장탄',  desc: '일반 적에게 피해 증가. 관통 없음, 중장갑에게 약하다.', dmgM: 1.18, pen: -9, spM: 0.97, noiseM: 1, heavyM: 0.72, col: '#ff9a7a' },
  sub:  { name: '아음속탄', desc: '탄속이 느리고 피해가 조금 낮지만 소음이 작다(소음기와 함께 쓸 때 효과가 크다).', dmgM: 0.9, pen: 0, spM: 0.75, noiseM: 0.6, heavyM: 1, col: '#c7b7ff' },
  slug: { name: '슬러그',  desc: '산탄 대신 단일 탄. 멀리까지 정확하고 2명 관통.', dmgM: 1, pen: 2, spM: 1.8, noiseM: 1, heavyM: 1.2, pellets: 1, slugM: 5.4, spreadM: 0.12, rangeM: 1.9, col: '#ffcf7a' },
};
const FA_LOAD_PACK = { std: 0, ap: 20, hp: 20, sub: 24, slug: 8 };
const FA_MODE_NAME = { semi: '단발', auto: '연발', bolt: '볼트 액션', pump: '펌프 액션', burst: '점사' };
const FA_CAT_NAME = { pistol: '권총', smg: '기관단총', ar: '돌격소총', br: '전투소총', dmr: '지정사수소총', sniper: '저격소총', shotgun: '산탄총', lmg: '경기관총' };
// 연구(숙련 · 진화 · 반동 제어 · 급탄) 가 참조하는 기존 계열
const FA_CAT_ARK = { pistol: 'revolver', smg: 'smg', ar: 'battle', br: 'battle', dmr: 'battle', sniper: 'sniper', shotgun: 'scatter', lmg: 'mg' };

// ---------- 총기 모델 ----------
// g: 게임 수치. cd 연사 간격(초) · dmg 탄당 피해 · sp 탄속 · range 사거리 · spread 확산(rad) · recoil 반동 누적 · rl 재장전(초) ·
//    wt 무게(kg, 게임값) · noise 소음 반경 · flash 섬광 크기 · rel 신뢰성(%) · pen 관통 · weak/wz 약점 배율/판정
// tags: 호환 규격 (플랫폼 · 레일 · 총구 나사산 등). slots: 실제로 파츠를 받는 자리. def: 출고 시 기본 파츠.
const FA_MODEL = {
  glock17: { name: 'Glock 17', cat: 'pistol', cal: '9x19', modes: ['semi'], real: { mfr: 'Glock', cal: '9×19mm', action: '반자동 권총' },
    g: { cd: 0.15, dmg: 30, sp: 1500, range: 620, spread: 0.05, recoil: 0.22, rl: 1.2, wt: 0.9, noise: 950, flash: 14, rel: 99.6, pen: 0, weak: 1.6, wz: 0.42 },
    tags: ['glock', 'pistolrail'], slots: ['barrel', 'muzzle', 'mag', 'tac'], def: { barrel: 'glock_std', mag: 'glock_17' }, look: { k: 'pistol', body: '#2a2c2e' } },
  beretta92: { name: 'Beretta 92', cat: 'pistol', cal: '9x19', modes: ['semi'], real: { mfr: 'Beretta', cal: '9×19mm', action: '반자동 권총' },
    g: { cd: 0.17, dmg: 32, sp: 1480, range: 620, spread: 0.045, recoil: 0.2, rl: 1.25, wt: 1.0, noise: 950, flash: 14, rel: 99.5, pen: 0, weak: 1.6, wz: 0.42 },
    tags: ['b92'], slots: ['barrel', 'muzzle', 'mag'], def: { barrel: 'b92_std', mag: 'b92_15' }, look: { k: 'pistol', body: '#3a3a3c', col: '#8a6a4a' } },
  usp45: { name: 'USP (.45 ACP)', cat: 'pistol', cal: '45acp', modes: ['semi'], real: { mfr: 'Heckler & Koch', cal: '.45 ACP', action: '반자동 권총' },
    g: { cd: 0.22, dmg: 44, sp: 1300, range: 600, spread: 0.05, recoil: 0.3, rl: 1.3, wt: 1.0, noise: 900, flash: 15, rel: 99.7, pen: 0, weak: 1.75, wz: 0.44 },
    tags: ['usp', 'pistolrail'], slots: ['barrel', 'muzzle', 'mag', 'tac'], def: { barrel: 'usp_std', mag: 'usp_12' }, look: { k: 'pistol', body: '#262a2a' } },
  mp5: { name: 'MP5', cat: 'smg', cal: '9x19', modes: ['semi', 'auto'], real: { mfr: 'Heckler & Koch', cal: '9×19mm', action: '롤러 지연 블로백, 셀렉트 파이어' },
    g: { cd: 0.075, dmg: 11, sp: 1450, range: 700, spread: 0.1, recoil: 0.06, rl: 1.5, wt: 2.6, noise: 1000, flash: 12, rel: 99.4, pen: 0 },
    tags: ['mp5', 'pic', 'th9mp5'], slots: ['muzzle', 'optic', 'stock', 'handguard', 'grip', 'mag', 'tac'], def: { stock: 'mp5_ret', handguard: 'mp5_hg', mag: 'mp5_30' }, look: { k: 'smg', body: '#2e3134' } },
  mp7: { name: 'MP7A1', cat: 'smg', cal: '46x30', modes: ['semi', 'auto'], real: { mfr: 'Heckler & Koch', cal: '4.6×30mm', action: '가스 작동, 셀렉트 파이어' },
    g: { cd: 0.062, dmg: 9, sp: 1520, range: 680, spread: 0.1, recoil: 0.05, rl: 1.4, wt: 2.0, noise: 980, flash: 11, rel: 99.5, pen: 1 },
    tags: ['mp7', 'pic', 'pic_low', 'th46'], slots: ['muzzle', 'optic', 'grip', 'mag', 'tac'], def: { mag: 'mp7_40' }, look: { k: 'smg', body: '#2a2c30', short: true } },
  ump45: { name: 'UMP45', cat: 'smg', cal: '45acp', modes: ['semi', 'auto'], real: { mfr: 'Heckler & Koch', cal: '.45 ACP', action: '블로백, 셀렉트 파이어' },
    g: { cd: 0.09, dmg: 14, sp: 1250, range: 650, spread: 0.11, recoil: 0.08, rl: 1.5, wt: 2.3, noise: 940, flash: 12, rel: 99.5, pen: 0 },
    tags: ['ump', 'pic', 'pic_low', 'th45'], slots: ['muzzle', 'optic', 'grip', 'mag', 'tac'], def: { mag: 'ump_25' }, look: { k: 'smg', body: '#303236' } },
  p90: { name: 'P90', cat: 'smg', cal: '57x28', modes: ['semi', 'auto'], real: { mfr: 'FN Herstal', cal: '5.7×28mm', action: '블로백, 셀렉트 파이어, 불펍' },
    g: { cd: 0.067, dmg: 9, sp: 1560, range: 690, spread: 0.1, recoil: 0.04, rl: 1.9, wt: 2.6, noise: 1000, flash: 11, rel: 99.3, pen: 1 },
    tags: ['p90', 'pic', 'th57'], slots: ['muzzle', 'optic', 'mag', 'tac'], def: { mag: 'p90_50' }, look: { k: 'bullpup', body: '#33352f' } },
  ak74m: { name: 'AK-74M', cat: 'ar', cal: '545x39', modes: ['semi', 'auto'], real: { mfr: 'Kalashnikov Concern', cal: '5.45×39mm', action: '가스 작동, 셀렉트 파이어' },
    g: { cd: 0.1, dmg: 17, sp: 1650, range: 900, spread: 0.045, recoil: 0.1, rl: 1.9, wt: 3.4, noise: 1300, flash: 14, rel: 99.9, pen: 0 },
    tags: ['ak', 'dov', 'th545'], slots: ['muzzle', 'optic', 'stock', 'handguard', 'grip', 'mag', 'tac'], def: { muzzle: 'ak74_brake', stock: 'ak74m_stock', handguard: 'ak_hg', mag: 'ak545_30' }, look: { k: 'rifle', body: '#2a2a28', wood: '#3a2e24' } },
  ak12: { name: 'AK-12', cat: 'ar', cal: '545x39', modes: ['semi', 'auto'], real: { mfr: 'Kalashnikov Concern', cal: '5.45×39mm', action: '가스 작동, 셀렉트 파이어' },
    g: { cd: 0.1, dmg: 17, sp: 1660, range: 920, spread: 0.042, recoil: 0.088, rl: 1.8, wt: 3.5, noise: 1300, flash: 14, rel: 99.8, pen: 0 },
    tags: ['ak', 'ak12', 'pic', 'pic_low', 'th545'], slots: ['muzzle', 'optic', 'stock', 'grip', 'mag', 'tac'], def: { muzzle: 'ak74_brake', stock: 'ak12_stock', mag: 'ak545_30' }, look: { k: 'rifle', body: '#26282a', rail: true } },
  m4a1: { name: 'M4A1', cat: 'ar', cal: '556x45', modes: ['semi', 'auto'], real: { mfr: 'Colt', cal: '5.56×45mm NATO', action: '가스 작동, 셀렉트 파이어' },
    g: { cd: 0.085, dmg: 15, sp: 1700, range: 950, spread: 0.04, recoil: 0.085, rl: 1.7, wt: 3.1, noise: 1300, flash: 14, rel: 99.3, pen: 0 },
    tags: ['ar15', 'ar15stock', 'pic', 'th556'], slots: ['barrel', 'muzzle', 'optic', 'stock', 'handguard', 'grip', 'mag', 'tac'], def: { barrel: 'ar_145', muzzle: 'a2_fh', stock: 'ar_stock_col', handguard: 'ar_hg_std', mag: 'stanag30' }, look: { k: 'rifle', body: '#2a2c2e' } },
  hk416: { name: 'HK416', cat: 'ar', cal: '556x45', modes: ['semi', 'auto'], real: { mfr: 'Heckler & Koch', cal: '5.56×45mm NATO', action: '쇼트 스트로크 가스 피스톤, 셀렉트 파이어' },
    g: { cd: 0.088, dmg: 15, sp: 1700, range: 950, spread: 0.038, recoil: 0.08, rl: 1.7, wt: 3.4, noise: 1300, flash: 14, rel: 99.8, pen: 0 },
    tags: ['hk416', 'ar15stock', 'pic', 'pic_low', 'th556'], slots: ['barrel', 'muzzle', 'optic', 'stock', 'grip', 'mag', 'tac'], def: { barrel: 'hk416_145', muzzle: 'a2_fh', stock: 'ar_stock_col', mag: 'stanag30' }, look: { k: 'rifle', body: '#2c2a26', rail: true } },
  scarh: { name: 'SCAR-H', cat: 'br', cal: '762x51', modes: ['semi', 'auto'], real: { mfr: 'FN Herstal', cal: '7.62×51mm NATO', action: '쇼트 스트로크 가스 피스톤, 셀렉트 파이어' },
    g: { cd: 0.105, dmg: 20, sp: 1800, range: 1050, spread: 0.035, recoil: 0.16, rl: 2.0, wt: 3.9, noise: 1500, flash: 17, rel: 99.6, pen: 0 },
    tags: ['scar', 'pic', 'pic_low', 'th762'], slots: ['muzzle', 'optic', 'grip', 'mag', 'tac'], def: { muzzle: 'scar_fh', mag: 'scar_20' }, look: { k: 'rifle', body: '#7a6a4a', rail: true, big: true } },
  fal: { name: 'FAL', cat: 'br', cal: '762x51', modes: ['semi', 'auto'], real: { mfr: 'FN Herstal', cal: '7.62×51mm NATO', action: '가스 작동 (틸팅 볼트)' },
    g: { cd: 0.1, dmg: 21, sp: 1800, range: 1050, spread: 0.036, recoil: 0.18, rl: 2.1, wt: 4.3, noise: 1500, flash: 17, rel: 99.5, pen: 0 },
    tags: ['fal', 'th762'], slots: ['muzzle', 'optic', 'stock', 'handguard', 'grip', 'mag'], def: { muzzle: 'fal_fh', stock: 'fal_stock', handguard: 'fal_hg', mag: 'fal_20' }, look: { k: 'rifle', body: '#2a2a2a', wood: '#4a3424', big: true } },
  g3: { name: 'G3', cat: 'br', cal: '762x51', modes: ['semi', 'auto'], real: { mfr: 'Heckler & Koch', cal: '7.62×51mm NATO', action: '롤러 지연 블로백, 셀렉트 파이어' },
    g: { cd: 0.11, dmg: 21, sp: 1790, range: 1050, spread: 0.036, recoil: 0.19, rl: 2.1, wt: 4.4, noise: 1500, flash: 18, rel: 99.6, pen: 0 },
    tags: ['g3', 'pic', 'th762'], slots: ['muzzle', 'optic', 'stock', 'handguard', 'grip', 'mag'], def: { muzzle: 'g3_fh', stock: 'g3_stock', handguard: 'g3_hg', mag: 'g3_20' }, look: { k: 'rifle', body: '#2c2e2a', big: true } },
  sr25: { name: 'SR-25', cat: 'dmr', cal: '762x51', modes: ['semi'], real: { mfr: 'Knight\'s Armament', cal: '7.62×51mm NATO', action: '가스 작동 반자동' },
    g: { cd: 0.25, dmg: 48, sp: 2100, range: 1300, spread: 0.02, recoil: 0.3, rl: 2.2, wt: 4.9, noise: 1500, flash: 16, rel: 99.3, pen: 1, weak: 1.8, wz: 0.4, snipe: true },
    tags: ['sr25', 'ar15stock', 'pic', 'pic_low', 'th762'], slots: ['barrel', 'muzzle', 'optic', 'stock', 'grip', 'mag', 'tac'], def: { barrel: 'sr25_20', stock: 'ar_stock_fix', mag: 'sr25_20m' }, look: { k: 'rifle', body: '#2a2c2a', rail: true, big: true } },
  mk14: { name: 'Mk 14 EBR', cat: 'dmr', cal: '762x51', modes: ['semi', 'auto'], real: { mfr: '미 해군 (M14 기반)', cal: '7.62×51mm NATO', action: '가스 작동, 셀렉트 파이어' },
    g: { cd: 0.2, dmg: 44, sp: 2050, range: 1250, spread: 0.022, recoil: 0.32, rl: 2.2, wt: 5.1, noise: 1500, flash: 17, rel: 99.2, pen: 1, weak: 1.7, wz: 0.4, snipe: true },
    tags: ['m14', 'pic', 'pic_low', 'th762'], slots: ['muzzle', 'optic', 'grip', 'mag', 'tac'], def: { muzzle: 'm14_fh', mag: 'm14_20' }, look: { k: 'rifle', body: '#3a3a36', rail: true, big: true } },
  m24: { name: 'M24 SWS', cat: 'sniper', cal: '762x51', modes: ['bolt'], real: { mfr: 'Remington', cal: '7.62×51mm NATO', action: '볼트 액션 (Remington 700 기반)' },
    g: { cd: 1.1, dmg: 165, sp: 2500, range: 1600, spread: 0.01, recoil: 0.8, rl: 2.4, wt: 5.5, noise: 1600, flash: 16, rel: 99.9, pen: 3, weak: 2.0, wz: 0.4, snipe: true, internal: 5 },
    tags: ['rem700', 'pic', 'th762', 'stud'], slots: ['muzzle', 'optic', 'grip'], def: { optic: 'scope8' }, look: { k: 'bolt', body: '#3a4232' } },
  m40: { name: 'M40', cat: 'sniper', cal: '762x51', modes: ['bolt'], real: { mfr: '미 해병대 (Remington 700 기반)', cal: '7.62×51mm NATO', action: '볼트 액션' },
    g: { cd: 1.05, dmg: 160, sp: 2500, range: 1580, spread: 0.011, recoil: 0.78, rl: 2.3, wt: 6.0, noise: 1600, flash: 16, rel: 99.9, pen: 3, weak: 2.0, wz: 0.4, snipe: true, internal: 5 },
    tags: ['rem700', 'pic', 'th762', 'stud'], slots: ['muzzle', 'optic', 'grip'], def: { optic: 'scope8' }, look: { k: 'bolt', body: '#4a4434' } },
  awm: { name: 'AWM', cat: 'sniper', cal: '338lm', modes: ['bolt'], real: { mfr: 'Accuracy International', cal: '.338 Lapua Magnum', action: '볼트 액션' },
    g: { cd: 1.35, dmg: 220, sp: 2700, range: 1800, spread: 0.009, recoil: 1.0, rl: 2.8, wt: 6.8, noise: 1800, flash: 20, rel: 99.9, pen: 4, weak: 2.1, wz: 0.4, snipe: true },
    tags: ['awm', 'pic', 'pic_low', 'th338'], slots: ['muzzle', 'optic', 'grip', 'mag'], def: { muzzle: 'awm_brake', optic: 'scope8', mag: 'awm_5' }, look: { k: 'bolt', body: '#4a5a3a', big: true } },
  rem870: { name: 'Remington 870', cat: 'shotgun', cal: '12ga', modes: ['pump'], real: { mfr: 'Remington', cal: '12게이지', action: '펌프 액션' },
    g: { cd: 0.65, dmg: 12, pellets: 8, sp: 720, range: 390, spread: 0.5, recoil: 0.5, rl: 0.5, rlPer: 0.42, wt: 3.6, noise: 1400, flash: 20, rel: 99.8, pen: 0, kb: 75 },
    tags: ['rem870', 'th12'], slots: ['barrel', 'muzzle', 'stock', 'mag'], def: { barrel: 'r870_18', stock: 'r870_wood', mag: 'tube870_5' }, look: { k: 'shotgun', body: '#3a3a3a', wood: '#5a3a22' } },
  benelli: { name: 'Benelli M4', cat: 'shotgun', cal: '12ga', modes: ['semi'], real: { mfr: 'Benelli', cal: '12게이지', action: '가스 작동 반자동 (A.R.G.O.)' },
    g: { cd: 0.34, dmg: 9, pellets: 8, sp: 720, range: 430, spread: 0.5, recoil: 0.42, rl: 0.5, rlPer: 0.42, wt: 3.8, noise: 1400, flash: 20, rel: 99.4, pen: 0, kb: 65, internal: 6 },
    tags: ['benelli', 'pic', 'th12'], slots: ['muzzle', 'optic', 'stock'], def: { stock: 'm4_stock' }, look: { k: 'shotgun', body: '#2a2a2a' } },
  saiga12: { name: 'Saiga-12', cat: 'shotgun', cal: '12ga', modes: ['semi'], real: { mfr: 'Kalashnikov Concern', cal: '12게이지', action: '가스 작동 반자동, 상자형 탄창' },
    g: { cd: 0.3, dmg: 8, pellets: 8, sp: 720, range: 420, spread: 0.52, recoil: 0.45, rl: 2.1, wt: 3.6, noise: 1400, flash: 20, rel: 98.8, pen: 0, kb: 60 },
    tags: ['saiga', 'dov', 'th12'], slots: ['muzzle', 'optic', 'stock', 'mag'], def: { stock: 'saiga_stock', mag: 'saiga_8' }, look: { k: 'rifle', body: '#262626', big: true } },
  m249: { name: 'M249', cat: 'lmg', cal: '556x45', modes: ['auto'], real: { mfr: 'FN Herstal', cal: '5.56×45mm NATO', action: '가스 작동, 오픈 볼트 자동' },
    g: { cd: 0.07, dmg: 13, sp: 1700, range: 950, spread: 0.085, recoil: 0.05, rl: 4.2, wt: 7.5, noise: 1500, flash: 15, rel: 99.0, pen: 0, heat: 1.1, slow: 0.85 },
    tags: ['m249', 'pic', 'pic_low', 'th556'], slots: ['muzzle', 'optic', 'grip', 'mag', 'tac'], def: { grip: 'bipod', mag: 'm249_100' }, look: { k: 'lmg', body: '#2c2e2a' } },
  rpk74: { name: 'RPK-74', cat: 'lmg', cal: '545x39', modes: ['semi', 'auto'], real: { mfr: 'Molot', cal: '5.45×39mm', action: '가스 작동, 셀렉트 파이어' },
    g: { cd: 0.095, dmg: 17, sp: 1750, range: 1000, spread: 0.04, recoil: 0.07, rl: 2.2, wt: 5.0, noise: 1350, flash: 14, rel: 99.8, pen: 0, heat: 0.7, slow: 0.92 },
    tags: ['ak', 'rpk', 'dov', 'th545'], slots: ['muzzle', 'optic', 'stock', 'grip', 'mag', 'tac'], def: { muzzle: 'ak74_brake', stock: 'rpk_stock', grip: 'rpk_bipod', mag: 'ak545_45' }, look: { k: 'rifle', body: '#2a2a28', wood: '#3a2e24', big: true } },
};
const FA_ORDER = Object.keys(FA_MODEL);
const FA_SLOT_NAME = { barrel: '총열', muzzle: '총구 장치', optic: '조준 장치', stock: '개머리판', handguard: '핸드가드', grip: '손잡이 · 양각대', mag: '탄창', tac: '전술 장비' };
const FA_SLOT_ORDER = ['barrel', 'muzzle', 'optic', 'stock', 'handguard', 'grip', 'mag', 'tac'];

// ---------- 파츠 ----------
// fits: 이 태그 중 하나가 총(또는 장착된 다른 파츠가 제공하는 태그)에 있어야 장착된다.
// gives: 장착하면 추가로 제공하는 태그 (예: 나사산 총열 → 소음기 장착 가능, 레일 핸드가드 → 하부 레일)
// fx (게임 배율): dmgM spM rangeM spreadM recoilM recovM rlM readyM wt(+kg) noiseM flashM rel(+%) cap(탄창 용량) pen wzM(약점 판정)
// look: 외형 조립용. src: 주로 나오는 곳 (mil 군수 · fac 공장/정비 · lab 연구 · bio · abyss · civ 민간)
const FA_PART = {
  // 총열
  glock_std:  { name: 'Glock 17 기본 총열', slot: 'barrel', fits: ['glock'], fx: {}, look: { len: 0 }, src: ['civ'] },
  glock_tb:   { name: 'Glock 17 나사산 총열', slot: 'barrel', fits: ['glock'], gives: ['th9'], fx: { wt: 0.02 }, look: { len: 2, thread: true }, src: ['mil', 'fac'] },
  b92_std:    { name: 'Beretta 92 기본 총열', slot: 'barrel', fits: ['b92'], fx: {}, look: { len: 0 }, src: ['civ'] },
  b92_tb:     { name: 'Beretta 92 나사산 총열', slot: 'barrel', fits: ['b92'], gives: ['th9'], fx: { wt: 0.02 }, look: { len: 2, thread: true }, src: ['mil', 'fac'] },
  usp_std:    { name: 'USP45 기본 총열', slot: 'barrel', fits: ['usp'], fx: {}, look: { len: 0 }, src: ['civ'] },
  usp_tb:     { name: 'USP45 나사산 총열 (Tactical)', slot: 'barrel', fits: ['usp'], gives: ['th45'], fx: { wt: 0.03, spreadM: 0.95 }, look: { len: 2, thread: true }, src: ['mil'] },
  ar_105:     { name: 'AR-15 10.5인치 단총열', slot: 'barrel', fits: ['ar15'], fx: { spM: 0.9, rangeM: 0.86, readyM: 0.88, wt: -0.3, noiseM: 1.12, flashM: 1.3, spreadM: 1.12 }, look: { len: -6 }, src: ['mil', 'fac'] },
  ar_145:     { name: 'AR-15 14.5인치 총열', slot: 'barrel', fits: ['ar15'], fx: {}, look: { len: 0 }, src: ['mil'] },
  ar_18:      { name: 'AR-15 18인치 총열', slot: 'barrel', fits: ['ar15'], fx: { spM: 1.07, rangeM: 1.12, readyM: 1.08, wt: 0.3, spreadM: 0.9 }, look: { len: 6 }, src: ['mil', 'fac'] },
  hk416_10:   { name: 'HK416 10.4인치 총열', slot: 'barrel', fits: ['hk416'], fx: { spM: 0.9, rangeM: 0.87, readyM: 0.88, wt: -0.3, noiseM: 1.1, flashM: 1.25, spreadM: 1.1 }, look: { len: -6 }, src: ['mil'] },
  hk416_145:  { name: 'HK416 14.5인치 총열', slot: 'barrel', fits: ['hk416'], fx: {}, look: { len: 0 }, src: ['mil'] },
  sr25_16:    { name: 'SR-25 16인치 총열', slot: 'barrel', fits: ['sr25'], fx: { spM: 0.95, rangeM: 0.92, readyM: 0.9, wt: -0.4, spreadM: 1.1 }, look: { len: -5 }, src: ['mil'] },
  sr25_20:    { name: 'SR-25 20인치 총열', slot: 'barrel', fits: ['sr25'], fx: {}, look: { len: 0 }, src: ['mil'] },
  r870_14:    { name: '870 14인치 단총열', slot: 'barrel', fits: ['rem870'], gives: ['th12'], fx: { spreadM: 1.22, rangeM: 0.88, readyM: 0.85, wt: -0.3 }, look: { len: -6 }, src: ['fac', 'civ'] },
  r870_18:    { name: '870 18인치 총열', slot: 'barrel', fits: ['rem870'], gives: ['th12'], fx: {}, look: { len: 0 }, src: ['civ'] },
  r870_26:    { name: '870 26인치 장총열', slot: 'barrel', fits: ['rem870'], gives: ['th12'], fx: { spreadM: 0.85, rangeM: 1.15, readyM: 1.12, wt: 0.35 }, look: { len: 7 }, src: ['civ'] },
  // 총구 장치
  sup_9:      { name: '9mm 소음기', slot: 'muzzle', fits: ['th9', 'th9mp5'], fx: { noiseM: 0.42, flashM: 0.15, recoilM: 0.92, wt: 0.2, spM: 1.02, dirt: 1.4 }, look: { k: 'sup', len: 9 }, src: ['mil', 'lab'] },
  comp_9:     { name: '9mm 보정기', slot: 'muzzle', fits: ['th9'], fx: { recoilM: 0.82, noiseM: 1.1, flashM: 1.2, wt: 0.05 }, look: { k: 'comp', len: 3 }, src: ['civ', 'fac'] },
  sup_45:     { name: '.45 소음기', slot: 'muzzle', fits: ['th45'], fx: { noiseM: 0.34, flashM: 0.15, recoilM: 0.9, wt: 0.25, dirt: 1.4 }, look: { k: 'sup', len: 10 }, src: ['mil'] },
  sup_pdw:    { name: 'PDW 소음기 (4.6/5.7mm)', slot: 'muzzle', fits: ['th46', 'th57'], fx: { noiseM: 0.45, flashM: 0.15, recoilM: 0.93, wt: 0.2, dirt: 1.3 }, look: { k: 'sup', len: 8 }, src: ['mil', 'lab'] },
  a2_fh:      { name: 'A2 소염기', slot: 'muzzle', fits: ['th556'], fx: { flashM: 0.7 }, look: { k: 'fh', len: 2 }, src: ['mil'] },
  brake_556:  { name: '5.56 머즐 브레이크', slot: 'muzzle', fits: ['th556'], fx: { recoilM: 0.8, noiseM: 1.22, flashM: 1.25, wt: 0.05 }, look: { k: 'brake', len: 3 }, src: ['mil', 'fac'] },
  sup_556:    { name: '5.56 소음기', slot: 'muzzle', fits: ['th556'], fx: { noiseM: 0.5, flashM: 0.12, recoilM: 0.9, spM: 1.02, readyM: 1.05, wt: 0.5, dirt: 1.5 }, look: { k: 'sup', len: 11 }, src: ['mil', 'lab'] },
  ak74_brake: { name: 'AK-74 머즐 브레이크', slot: 'muzzle', fits: ['th545'], fx: { recoilM: 0.82, noiseM: 1.15, flashM: 0.9 }, look: { k: 'brake', len: 3 }, src: ['mil'] },
  sup_545:    { name: '5.45 소음기', slot: 'muzzle', fits: ['th545'], fx: { noiseM: 0.5, flashM: 0.12, recoilM: 0.9, readyM: 1.05, wt: 0.45, dirt: 1.5 }, look: { k: 'sup', len: 11 }, src: ['mil', 'lab'] },
  scar_fh:    { name: 'SCAR-H 소염기', slot: 'muzzle', fits: ['scar'], fx: { flashM: 0.7 }, look: { k: 'fh', len: 2 }, src: ['mil'] },
  fal_fh:     { name: 'FAL 소염기', slot: 'muzzle', fits: ['fal'], fx: { flashM: 0.7 }, look: { k: 'fh', len: 3 }, src: ['mil'] },
  g3_fh:      { name: 'G3 소염기', slot: 'muzzle', fits: ['g3'], fx: { flashM: 0.7 }, look: { k: 'fh', len: 3 }, src: ['mil'] },
  m14_fh:     { name: 'M14 소염기', slot: 'muzzle', fits: ['m14'], fx: { flashM: 0.7 }, look: { k: 'fh', len: 3 }, src: ['mil'] },
  brake_762:  { name: '7.62 머즐 브레이크', slot: 'muzzle', fits: ['th762'], fx: { recoilM: 0.78, noiseM: 1.25, flashM: 1.2, wt: 0.08 }, look: { k: 'brake', len: 4 }, src: ['mil', 'fac'] },
  sup_762:    { name: '7.62 소음기', slot: 'muzzle', fits: ['th762'], fx: { noiseM: 0.52, flashM: 0.12, recoilM: 0.88, spM: 1.02, readyM: 1.08, wt: 0.65, dirt: 1.5 }, look: { k: 'sup', len: 13 }, src: ['mil', 'lab'] },
  awm_brake:  { name: 'AWM 머즐 브레이크', slot: 'muzzle', fits: ['th338'], fx: { recoilM: 0.72, noiseM: 1.2, flashM: 1.1 }, look: { k: 'brake', len: 4 }, src: ['mil'] },
  sup_338:    { name: '.338 소음기', slot: 'muzzle', fits: ['th338'], fx: { noiseM: 0.55, flashM: 0.12, recoilM: 0.85, readyM: 1.1, wt: 0.8, dirt: 1.4 }, look: { k: 'sup', len: 15 }, src: ['mil'] },
  choke_full: { name: '풀 초크 (12게이지)', slot: 'muzzle', fits: ['th12'], fx: { spreadM: 0.7, rangeM: 1.08 }, look: { k: 'choke', len: 1 }, src: ['civ', 'fac'] },
  choke_cyl:  { name: '실린더 초크 (12게이지)', slot: 'muzzle', fits: ['th12'], fx: { spreadM: 1.25, rangeM: 0.92 }, look: { k: 'choke', len: 1 }, src: ['civ'] },
  // 조준 장치
  rd:         { name: '레드 도트 조준기', slot: 'optic', fits: ['pic'], fx: { spreadM: 0.86, readyM: 0.95, wt: 0.12 }, look: { k: 'dot' }, src: ['mil', 'civ', 'lab'] },
  holo:       { name: '홀로그래픽 조준기', slot: 'optic', fits: ['pic'], fx: { spreadM: 0.84, readyM: 0.93, wt: 0.33 }, look: { k: 'holo' }, src: ['mil', 'lab'] },
  acog:       { name: '4배율 프리즘 조준경', slot: 'optic', fits: ['pic'], fx: { spreadM: 0.66, readyM: 1.15, wzM: 1.2, wt: 0.4 }, look: { k: 'acog' }, src: ['mil'] },
  scope8:     { name: '8배율 저격 조준경', slot: 'optic', fits: ['pic'], fx: { spreadM: 0.45, readyM: 1.35, wzM: 1.4, wt: 0.75 }, look: { k: 'scope' }, src: ['mil', 'lab'] },
  kobra:      { name: '측면 장착 도트 (AK 도브테일)', slot: 'optic', fits: ['dov'], fx: { spreadM: 0.86, readyM: 0.96, wt: 0.25 }, look: { k: 'dot' }, src: ['mil', 'fac'] },
  pso:        { name: '4배율 측면 조준경 (AK 도브테일)', slot: 'optic', fits: ['dov'], fx: { spreadM: 0.68, readyM: 1.16, wzM: 1.2, wt: 0.6 }, look: { k: 'acog' }, src: ['mil'] },
  // 개머리판
  ar_stock_col: { name: 'AR 신축식 개머리', slot: 'stock', fits: ['ar15stock'], fx: {}, look: { k: 'col' }, src: ['mil'] },
  ar_stock_fix: { name: 'AR 고정식 개머리', slot: 'stock', fits: ['ar15stock'], fx: { recoilM: 0.88, recovM: 1.1, readyM: 1.08, wt: 0.25 }, look: { k: 'fix' }, src: ['mil', 'fac'] },
  ar_stock_min: { name: 'AR 경량 개머리', slot: 'stock', fits: ['ar15stock'], fx: { recoilM: 1.08, readyM: 0.9, wt: -0.15 }, look: { k: 'min' }, src: ['fac', 'civ'] },
  ak74m_stock:  { name: 'AK-74M 접철식 개머리', slot: 'stock', fits: ['ak'], fx: {}, look: { k: 'fold' }, src: ['mil'] },
  ak12_stock:   { name: 'AK-12 신축식 개머리', slot: 'stock', fits: ['ak12'], fx: { recoilM: 0.95 }, look: { k: 'col' }, src: ['mil'] },
  ak_stock_wood: { name: 'AK 목재 고정 개머리', slot: 'stock', fits: ['ak'], fx: { recoilM: 0.9, readyM: 1.06, wt: 0.2 }, look: { k: 'wood' }, src: ['civ', 'fac'] },
  rpk_stock:    { name: 'RPK 개머리', slot: 'stock', fits: ['rpk'], fx: { recoilM: 0.9 }, look: { k: 'wood' }, src: ['mil'] },
  mp5_ret:      { name: 'MP5 신축식 개머리', slot: 'stock', fits: ['mp5'], fx: {}, look: { k: 'col' }, src: ['mil'] },
  mp5_fix:      { name: 'MP5 고정식 개머리', slot: 'stock', fits: ['mp5'], fx: { recoilM: 0.86, readyM: 1.07, wt: 0.25 }, look: { k: 'fix' }, src: ['mil', 'civ'] },
  fal_stock:    { name: 'FAL 고정식 개머리', slot: 'stock', fits: ['fal'], fx: {}, look: { k: 'wood' }, src: ['mil'] },
  fal_fold:     { name: 'FAL 접철식 개머리 (파라)', slot: 'stock', fits: ['fal'], fx: { recoilM: 1.1, readyM: 0.9, wt: -0.3 }, look: { k: 'fold' }, src: ['mil'] },
  g3_stock:     { name: 'G3 고정식 개머리', slot: 'stock', fits: ['g3'], fx: {}, look: { k: 'fix' }, src: ['mil'] },
  g3_ret:       { name: 'G3 신축식 개머리', slot: 'stock', fits: ['g3'], fx: { recoilM: 1.1, readyM: 0.9, wt: -0.2 }, look: { k: 'col' }, src: ['mil'] },
  r870_wood:    { name: '870 목재 개머리', slot: 'stock', fits: ['rem870'], fx: {}, look: { k: 'wood' }, src: ['civ'] },
  r870_pg:      { name: '870 권총형 손잡이 (개머리 없음)', slot: 'stock', fits: ['rem870'], fx: { recoilM: 1.35, spreadM: 1.12, readyM: 0.8, wt: -0.5 }, look: { k: 'none' }, src: ['civ', 'fac'] },
  m4_stock:     { name: 'Benelli M4 신축식 개머리', slot: 'stock', fits: ['benelli'], fx: {}, look: { k: 'col' }, src: ['mil'] },
  saiga_stock:  { name: 'Saiga 고정 개머리', slot: 'stock', fits: ['saiga'], fx: {}, look: { k: 'fix' }, src: ['civ'] },
  // 핸드가드
  ar_hg_std:  { name: 'AR 기본 핸드가드', slot: 'handguard', fits: ['ar15'], fx: {}, look: { len: 12 }, src: ['mil'] },
  ar_hg_rail: { name: 'AR 레일 핸드가드', slot: 'handguard', fits: ['ar15'], gives: ['pic_low'], fx: { wt: 0.15 }, look: { len: 13, rail: true }, src: ['mil', 'fac'] },
  ar_hg_long: { name: 'AR 긴 M-LOK 핸드가드', slot: 'handguard', fits: ['ar15'], gives: ['pic_low'], fx: { recoilM: 0.95, readyM: 1.03, wt: 0.25 }, look: { len: 17, rail: true }, src: ['mil', 'fac'] },
  ak_hg:      { name: 'AK 기본 핸드가드', slot: 'handguard', fits: ['ak'], fx: {}, look: { len: 10 }, src: ['mil'] },
  ak_hg_rail: { name: 'AK 레일 핸드가드', slot: 'handguard', fits: ['ak'], gives: ['pic_low'], fx: { wt: 0.2 }, look: { len: 11, rail: true }, src: ['mil', 'fac'] },
  mp5_hg:     { name: 'MP5 기본 핸드가드', slot: 'handguard', fits: ['mp5'], fx: {}, look: { len: 8 }, src: ['mil'] },
  mp5_hg_rail: { name: 'MP5 레일 핸드가드', slot: 'handguard', fits: ['mp5'], gives: ['pic_low'], fx: { wt: 0.12 }, look: { len: 8, rail: true }, src: ['mil'] },
  fal_hg:     { name: 'FAL 기본 핸드가드', slot: 'handguard', fits: ['fal'], fx: {}, look: { len: 11 }, src: ['mil'] },
  fal_hg_rail: { name: 'FAL 레일 덮개 · 핸드가드', slot: 'handguard', fits: ['fal'], gives: ['pic', 'pic_low'], fx: { wt: 0.3 }, look: { len: 12, rail: true }, src: ['mil', 'fac'] },
  g3_hg:      { name: 'G3 기본 핸드가드', slot: 'handguard', fits: ['g3'], fx: {}, look: { len: 11 }, src: ['mil'] },
  g3_hg_rail: { name: 'G3 레일 핸드가드', slot: 'handguard', fits: ['g3'], gives: ['pic_low'], fx: { wt: 0.2 }, look: { len: 11, rail: true }, src: ['mil'] },
  // 손잡이 · 양각대
  vgrip:      { name: '수직 손잡이', slot: 'grip', fits: ['pic_low'], fx: { recoilM: 0.88, recovM: 1.08, readyM: 1.04, wt: 0.1 }, look: { k: 'v' }, src: ['mil', 'civ', 'fac'] },
  agrip:      { name: '각진 손잡이', slot: 'grip', fits: ['pic_low'], fx: { recoilM: 0.94, readyM: 0.94, wt: 0.06 }, look: { k: 'a' }, src: ['mil', 'fac'] },
  bipod:      { name: '양각대', slot: 'grip', fits: ['pic_low', 'stud'], fx: { recoilM: 0.78, spreadM: 0.9, readyM: 1.22, wt: 0.4 }, look: { k: 'bipod' }, src: ['mil'] },
  rpk_bipod:  { name: 'RPK 일체형 양각대', slot: 'grip', fits: ['rpk'], fx: { recoilM: 0.8, spreadM: 0.92, readyM: 1.18, wt: 0.3 }, look: { k: 'bipod' }, src: ['mil'] },
  // 탄창 (cap: 용량. 같은 탄창 계열끼리 호환 — 실제로도 AK-74·RPK-74 탄창, STANAG 탄창은 서로 맞는다)
  glock_17:   { name: 'Glock 17발 탄창', slot: 'mag', fits: ['glock'], fx: { cap: 17 }, look: { k: 'pistol' }, src: ['civ', 'mil'] },
  glock_33:   { name: 'Glock 33발 장탄 탄창', slot: 'mag', fits: ['glock'], fx: { cap: 33, rlM: 1.12, readyM: 1.06, wt: 0.15, rel: -0.2 }, look: { k: 'pistol', len: 7 }, src: ['civ', 'fac'] },
  b92_15:     { name: 'Beretta 92 15발 탄창', slot: 'mag', fits: ['b92'], fx: { cap: 15 }, look: { k: 'pistol' }, src: ['civ', 'mil'] },
  b92_20:     { name: 'Beretta 92 20발 연장 탄창', slot: 'mag', fits: ['b92'], fx: { cap: 20, rlM: 1.05, wt: 0.05 }, look: { k: 'pistol', len: 3 }, src: ['civ'] },
  usp_12:     { name: 'USP45 12발 탄창', slot: 'mag', fits: ['usp'], fx: { cap: 12 }, look: { k: 'pistol' }, src: ['mil', 'civ'] },
  mp5_15:     { name: 'MP5 15발 탄창', slot: 'mag', fits: ['mp5'], fx: { cap: 15, rlM: 0.9, wt: -0.1 }, look: { k: 'curve', len: 5 }, src: ['mil'] },
  mp5_30:     { name: 'MP5 30발 탄창', slot: 'mag', fits: ['mp5'], fx: { cap: 30 }, look: { k: 'curve', len: 9 }, src: ['mil'] },
  mp7_20:     { name: 'MP7 20발 탄창', slot: 'mag', fits: ['mp7'], fx: { cap: 20, rlM: 0.92, wt: -0.1 }, look: { k: 'pistol', len: 2 }, src: ['mil'] },
  mp7_40:     { name: 'MP7 40발 탄창', slot: 'mag', fits: ['mp7'], fx: { cap: 40 }, look: { k: 'pistol', len: 7 }, src: ['mil'] },
  ump_25:     { name: 'UMP45 25발 탄창', slot: 'mag', fits: ['ump'], fx: { cap: 25 }, look: { k: 'straight', len: 8 }, src: ['mil'] },
  p90_50:     { name: 'P90 50발 탄창', slot: 'mag', fits: ['p90'], fx: { cap: 50 }, look: { k: 'p90' }, src: ['mil', 'lab'] },
  ak545_30:   { name: '5.45 AK 30발 탄창', slot: 'mag', fits: ['ak'], fx: { cap: 30 }, look: { k: 'curve', len: 9 }, src: ['mil'] },
  ak545_45:   { name: '5.45 RPK 45발 탄창', slot: 'mag', fits: ['ak'], fx: { cap: 45, rlM: 1.1, readyM: 1.05, wt: 0.2 }, look: { k: 'curve', len: 13 }, src: ['mil'] },
  ak545_60:   { name: '5.45 60발 4열 탄창', slot: 'mag', fits: ['ak'], fx: { cap: 60, rlM: 1.2, readyM: 1.08, wt: 0.35, rel: -0.3 }, look: { k: 'quad', len: 12 }, src: ['mil', 'fac'] },
  stanag20:   { name: 'STANAG 20발 탄창', slot: 'mag', fits: ['ar15', 'hk416', 'm249'], fx: { cap: 20, rlM: 0.94, wt: -0.08 }, look: { k: 'straight', len: 6 }, src: ['mil'] },
  stanag30:   { name: 'STANAG 30발 탄창', slot: 'mag', fits: ['ar15', 'hk416', 'm249'], fx: { cap: 30 }, look: { k: 'curve', len: 9 }, src: ['mil'] },
  stanag40:   { name: 'STANAG 40발 탄창', slot: 'mag', fits: ['ar15', 'hk416', 'm249'], fx: { cap: 40, rlM: 1.08, wt: 0.12 }, look: { k: 'curve', len: 12 }, src: ['mil', 'fac'] },
  drum60:     { name: '5.56 60발 드럼 탄창', slot: 'mag', fits: ['ar15', 'hk416'], fx: { cap: 60, rlM: 1.35, readyM: 1.12, wt: 0.7, rel: -0.5 }, look: { k: 'drum' }, src: ['fac', 'mil'] },
  scar_20:    { name: 'SCAR-H 20발 탄창', slot: 'mag', fits: ['scar'], fx: { cap: 20 }, look: { k: 'straight', len: 7 }, src: ['mil'] },
  fal_20:     { name: 'FAL 20발 탄창', slot: 'mag', fits: ['fal'], fx: { cap: 20 }, look: { k: 'straight', len: 7 }, src: ['mil'] },
  g3_20:      { name: 'G3 20발 탄창', slot: 'mag', fits: ['g3'], fx: { cap: 20 }, look: { k: 'straight', len: 7 }, src: ['mil'] },
  sr25_20m:   { name: 'SR-25 20발 탄창', slot: 'mag', fits: ['sr25'], fx: { cap: 20 }, look: { k: 'straight', len: 7 }, src: ['mil'] },
  sr25_10m:   { name: 'SR-25 10발 탄창', slot: 'mag', fits: ['sr25'], fx: { cap: 10, rlM: 0.9, readyM: 0.96, wt: -0.15 }, look: { k: 'straight', len: 4 }, src: ['mil'] },
  m14_20:     { name: 'M14 20발 탄창', slot: 'mag', fits: ['m14'], fx: { cap: 20 }, look: { k: 'straight', len: 7 }, src: ['mil'] },
  awm_5:      { name: 'AWM 5발 탄창', slot: 'mag', fits: ['awm'], fx: { cap: 5 }, look: { k: 'straight', len: 3 }, src: ['mil'] },
  tube870_5:  { name: '870 기본 탄창관 (5발)', slot: 'mag', fits: ['rem870'], fx: { cap: 5 }, look: { k: 'tube' }, src: ['civ'] },
  tube870_7:  { name: '870 탄창관 연장 (7발)', slot: 'mag', fits: ['rem870'], fx: { cap: 7, readyM: 1.06, wt: 0.2 }, look: { k: 'tube', len: 6 }, src: ['civ', 'fac'] },
  saiga_5:    { name: 'Saiga-12 5발 탄창', slot: 'mag', fits: ['saiga'], fx: { cap: 5, rlM: 0.92, wt: -0.1 }, look: { k: 'straight', len: 5 }, src: ['civ'] },
  saiga_8:    { name: 'Saiga-12 8발 탄창', slot: 'mag', fits: ['saiga'], fx: { cap: 8 }, look: { k: 'straight', len: 8 }, src: ['civ', 'fac'] },
  saiga_12:   { name: 'Saiga-12 12발 탄창', slot: 'mag', fits: ['saiga'], fx: { cap: 12, rlM: 1.12, readyM: 1.06, wt: 0.3, rel: -0.3 }, look: { k: 'curve', len: 12 }, src: ['fac'] },
  m249_100:   { name: 'M249 100발 탄약 상자', slot: 'mag', fits: ['m249'], fx: { cap: 100 }, look: { k: 'box' }, src: ['mil'] },
  m249_200:   { name: 'M249 200발 탄약 상자', slot: 'mag', fits: ['m249'], fx: { cap: 200, rlM: 1.15, readyM: 1.1, wt: 1.4 }, look: { k: 'box', len: 4 }, src: ['mil'] },
  // 전술 장비
  light:      { name: '전술 조명', slot: 'tac', fits: ['pic', 'pic_low', 'pistolrail'], fx: { wt: 0.12, light: 1.45 }, look: { k: 'light' }, src: ['civ', 'mil', 'fac'] },
  laser:      { name: '레이저 지시기', slot: 'tac', fits: ['pic', 'pic_low', 'pistolrail'], fx: { wt: 0.1, readyM: 0.92, spreadM: 0.95 }, look: { k: 'laser' }, src: ['mil', 'lab'] },
};
// 일부 탄창은 특정 모델에서 급탄이 덜 안정적 (예: M249 에 STANAG 를 꽂을 때)
const FA_MAG_REL = { m249: { stanag20: -0.8, stanag30: -0.8, stanag40: -0.8 } };
// 기존 계열 → 실총 모델 (구 저장 · 설계도 · 전리품 표 변환)
const FA_LEGACY = { scatter: 'rem870', revolver: 'usp45', burst: 'm4a1', smg: 'mp5', battle: 'scarh', mg: 'm249', sniper: 'm24' };
// 전리품 계열별로 잘 나오는 총 (기존 장소 계열에 맞춘다)
const FA_LOOT = {
  mil: ['m4a1', 'hk416', 'ak74m', 'ak12', 'scarh', 'fal', 'g3', 'sr25', 'mk14', 'm24', 'm40', 'awm', 'm249', 'rpk74', 'mp5', 'mp7', 'glock17', 'beretta92', 'usp45', 'benelli'],
  fac: ['rem870', 'saiga12', 'ak74m', 'fal', 'g3', 'glock17', 'beretta92', 'ump45', 'rpk74'],
  lab: ['mp7', 'p90', 'hk416', 'sr25', 'usp45', 'glock17'],
  bio: ['rem870', 'beretta92', 'glock17', 'ak74m', 'mp5'],
  abyss: ['awm', 'p90', 'scarh', 'mk14', 'hk416'],
};

// ---------- 총기 등록: 기존 전투 코드가 GUN[id] 로 찾을 수 있게 (계산은 faStats) ----------
for (const id in FA_MODEL) {
  const m = FA_MODEL[id], g = m.g, cal = FA_CAL[m.cal];
  const mode = m.modes.includes('auto') ? 'auto' : 'semi';
  GUN[id] = { name: m.name, fa: true, cat: m.cat, elem: 'phys', ammo: cal.pool, mag: g.internal || 30, mode, cd: g.cd, rl: g.rl, dmg: g.dmg, sp: g.sp, life: g.range / g.sp,
    spread: g.spread, recoil: g.recoil, weak: g.weak, wz: g.wz, heat: g.heat, slow: g.slow, pellets: g.pellets, pierce: g.pen, laser: m.cat === 'sniper',
    desc: `${FA_CAT_NAME[m.cat]} · ${m.real.mfr} · ${m.real.cal} · ${m.real.action}`, mods: [] };
  if (typeof WEAPONS !== 'undefined' && !WEAPONS[id]) WEAPONS[id] = { name: m.name, elem: 'phys', icon: id, desc: GUN[id].desc, lvDesc: MASTERY_DESC };
}
const isFA = it => !!(it && it.k === 'wpn' && FA_MODEL[it.b]);
const faArk = b => FA_MODEL[b] ? FA_CAT_ARK[FA_MODEL[b].cat] : b;
// 기존 표의 계열 ID 를 실총으로 바꾼다 (설계도 · 전리품 · 시작 제작법)
(function faRemapTables() {
  const mapTg = tg => { const [k, id] = tg.split(':'); return k === 'wpn' && FA_LEGACY[id] ? 'wpn:' + FA_LEGACY[id] : tg; };
  for (let i = 0; i < BP_START.length; i++) BP_START[i] = mapTg(BP_START[i]);
  for (const f in LOOT) { const T = LOOT[f]; T.bp = [...new Set(T.bp.map(mapTg))]; T.wpn = T.wpn.map(w => FA_LEGACY[w] || w); }
  for (const k in BOSS_LOOT) { const L = BOSS_LOOT[k]; L.bp = L.bp.map(mapTg); L.items = L.items.map(([a, b, r]) => [a, a === 'wpn' && FA_LEGACY[b] ? FA_LEGACY[b] : b, r]); }
})();
// 파츠 효과를 사람이 읽는 문장으로 (무기고 · 상점 · 인벤토리 공통)
const FA_FX_NAME = { dmgM: ['피해', 1], spM: ['탄속', 1], rangeM: ['사거리', 1], spreadM: ['확산', -1], recoilM: ['반동', -1], recovM: ['반동 회복', 1], rlM: ['재장전 시간', -1], readyM: ['조준·전환 시간', -1], noiseM: ['소음', -1], flashM: ['총구 섬광', -1], wzM: ['약점 판정', 1], light: ['조명 범위', 1], dirt: ['오염 속도', -1] };
function faFxText(P) {
  const f = P.fx, out = [];
  if (f.cap) out.push(`${f.cap}발`);
  for (const k in FA_FX_NAME) if (f[k] && f[k] !== 1) { const [n, good] = FA_FX_NAME[k], d = Math.round((f[k] - 1) * 100); out.push(`<span class="${(d > 0) === (good > 0) ? 'up' : 'dn'}">${n} ${d > 0 ? '+' : ''}${d}%</span>`); }
  if (f.wt) out.push(`<span class="${f.wt > 0 ? 'dn' : 'up'}">무게 ${f.wt > 0 ? '+' : ''}${f.wt}kg</span>`);
  if (f.rel) out.push(`<span class="dn">신뢰성 ${f.rel}%</span>`);
  if (P.gives) out.push('장착 규격 추가: ' + P.gives.map(g => FA_TAG_NAME[g] || g).join(', '));
  return out.join(' · ') || '기본 부품 (변화 없음)';
}

// ---------- 인스턴스 ----------
// 총기 인스턴스: it.fa = { p: {슬롯: 파츠 아이템}, load, fm(발사 모드), dirt(오염 0~100), wear(마모 0~40), jam }
function faPartItem(pid, o) { return newItem('fpart', pid, 0, Object.assign({ raw: false }, o || {})); }
function faInit(it, o) {
  const m = FA_MODEL[it.b]; o = o || {};
  it.r = 0; it.aff = []; it.mods = it.mods || []; it.sp = null;
  if (!it.fa) it.fa = { p: {}, load: 'std', fm: m.modes.includes('auto') ? 'auto' : m.modes[0], dirt: 0, wear: 0 };
  const F = it.fa; F.p = F.p || {}; F.load = F.load || 'std'; if (!m.modes.includes(F.fm)) F.fm = m.modes[0];
  if (!o.bare) for (const s in m.def) if (!F.p[s]) F.p[s] = faPartItem(m.def[s], { src: it.src });
  return it;
}
// 획득처에 따라 기본 구성 + 확률적으로 부착물이 더 달린 총
function faRandomFit(it, fam, bonus) {
  const m = FA_MODEL[it.b];
  for (const s of m.slots) {
    if (Math.random() > 0.28 + (bonus || 0)) continue;
    const cand = faCompatList(it, s).filter(pid => !FA_PART[pid].src || FA_PART[pid].src.includes(fam) || Math.random() < 0.3);
    if (cand.length) faInstall(it, s, faPartItem(pick(cand), { src: it.src }), true);
  }
  it.dur = Math.round(rand(55, 100)); it.fa.dirt = Math.round(rand(0, 35));
  return it;
}

// ---------- 호환성 ----------
function faTags(it, skipSlot) {
  const m = FA_MODEL[it.b], t = new Set(m.tags);
  for (const s in it.fa.p) { if (s === skipSlot) continue; const p = it.fa.p[s]; const P = p && FA_PART[p.b]; if (P && P.gives) for (const g of P.gives) t.add(g); }
  return t;
}
// 장착 가능 여부와 불가 사유
function faCanFit(it, slot, pid) {
  const m = FA_MODEL[it.b], P = FA_PART[pid];
  if (!P) return { ok: false, why: '알 수 없는 부품' };
  if (P.slot !== slot) return { ok: false, why: `${FA_SLOT_NAME[P.slot]} 부품이다` };
  if (!m.slots.includes(slot)) return { ok: false, why: `${m.name}에는 ${FA_SLOT_NAME[slot]} 자리가 없다` };
  const t = faTags(it, slot);
  if (!P.fits.some(f => t.has(f))) {
    const need = P.fits.map(f => FA_TAG_NAME[f] || f).join(' / ');
    return { ok: false, why: `규격 불일치 — 필요: ${need}` };
  }
  return { ok: true };
}
const FA_TAG_NAME = { pic: '상부 피카티니 레일', pic_low: '하부 레일(레일 핸드가드)', dov: 'AK 측면 도브테일', pistolrail: '권총 레일', stud: '양각대 고정 스터드',
  th9: '9mm 나사산 총열', th9mp5: 'MP5 3돌기 총구', th45: '.45 나사산 총열', th46: '4.6mm 총구', th57: '5.7mm 총구', th545: '5.45 총구 나사산', th556: '5.56 총구 나사산', th762: '7.62 총구 나사산', th338: '.338 총구 나사산', th12: '초크 나사산 총열',
  ar15: 'AR-15 계열', ar15stock: 'AR 버퍼 튜브', hk416: 'HK416', ak: 'AK 계열', ak12: 'AK-12', rpk: 'RPK', mp5: 'MP5', mp7: 'MP7', ump: 'UMP', p90: 'P90', glock: 'Glock', b92: 'Beretta 92', usp: 'USP',
  scar: 'SCAR-H', fal: 'FAL', g3: 'G3', sr25: 'SR-25', m14: 'M14', rem700: 'Remington 700', awm: 'AWM', rem870: 'Remington 870', benelli: 'Benelli M4', saiga: 'Saiga-12', m249: 'M249' };
function faCompatList(it, slot) { return Object.keys(FA_PART).filter(pid => faCanFit(it, slot, pid).ok); }
// 장착: 이전 부품은 돌려준다(out). 이 부품에 의존하던 다른 부품(예: 나사산 총열을 빼면 소음기)은 함께 분리된다.
function faInstall(it, slot, partIt, quiet) {
  const c = faCanFit(it, slot, partIt.b); if (!c.ok) return { ok: false, why: c.why };
  const out = []; const old = it.fa.p[slot]; if (old) out.push(old);
  it.fa.p[slot] = partIt; out.push(...faPruneDeps(it));
  faTouch(it); return { ok: true, out };
}
function faRemove(it, slot) {
  const old = it.fa.p[slot]; if (!old) return { ok: false, out: [] };
  delete it.fa.p[slot]; const out = [old, ...faPruneDeps(it)]; faTouch(it); return { ok: true, out };
}
function faPruneDeps(it) {
  const out = []; let changed = true;
  while (changed) { changed = false; for (const s in it.fa.p) { const p = it.fa.p[s]; if (p && !faCanFit(it, s, p.b).ok) { out.push(p); delete it.fa.p[s]; changed = true; } } }
  return out;
}
// 구성이 바뀌면: 탄창 용량 초과분 탄약은 돌려주고, 외형 캐시 열쇠를 갱신
function faTouch(it) {
  const st = faStats(it);
  if (it.mag > st.mag) { faReturnRounds(it, it.mag - st.mag); it.mag = st.mag; }
  if (!it.fa.p.mag && !FA_MODEL[it.b].g.internal && it.mag > 0) { faReturnRounds(it, it.mag); it.mag = 0; }
  it.fa._k = null; if (typeof G !== 'undefined' && G.wrt) delete G.wrt[it.uid];
}
function faReturnRounds(it, n) { if (n <= 0 || !S || !S.inv) return; const k = faAmmoKey(it); if (k.x) S.inv.ammoX[k.x] = (S.inv.ammoX[k.x] || 0) + n; else S.inv.ammo[k.pool] += n; }

// ---------- 탄약 ----------
function faAmmoKey(it, load) {
  const m = FA_MODEL[it.b], cal = FA_CAL[m.cal]; load = load || it.fa.load || 'std';
  return load === 'std' ? { pool: cal.pool } : { x: m.cal + ':' + load };
}
function faAmmoHave(it, load) { const k = faAmmoKey(it, load); return k.x ? (S.inv.ammoX[k.x] || 0) : (S.inv.ammo[k.pool] || 0); }
function faAmmoTake(it, n) { const k = faAmmoKey(it); if (k.x) { const h = S.inv.ammoX[k.x] || 0, t = Math.min(h, n); S.inv.ammoX[k.x] = h - t; return t; } const h = S.inv.ammo[k.pool] || 0, t = Math.min(h, n); S.inv.ammo[k.pool] = h - t; return t; }
function faAmmoName(it, load) { const m = FA_MODEL[it.b]; return `${FA_CAL[m.cal].name} ${FA_LOAD[load || it.fa.load].name}`; }
// 탄종 바꾸기: 탄창에 든 탄은 원래 보유량으로 돌아간다
function faSetLoad(it, load) {
  const m = FA_MODEL[it.b]; if (!FA_CAL[m.cal].loads.includes(load) || it.fa.load === load) return false;
  faReturnRounds(it, it.mag || 0); it.mag = 0; it.fa.load = load; it.fa._k = null; return true;
}
// 특수탄 픽업 이름 (p.a = 'x:구경:탄종')
// ---------- 탄약 이름 · 보급 (실총 구경 체계에 맞춤) ----------
// 보유량 키(light · heavy · shell · special)는 저장 호환을 위해 그대로 두고, 이름 · 설명만 현재 구경 체계로 바꾼다.
(function () {
  const cals = pool => Object.values(FA_CAL).filter(c => c.pool === pool).map(c => c.name).join(' · ');
  Object.assign(AMMO.light, { name: '소구경 보통탄', desc: `권총 · 기관단총 · 돌격소총 보통탄 — ${cals('light')}` });
  Object.assign(AMMO.heavy, { name: '대구경 보통탄', desc: `전투 · 저격 · 지정사수 소총 보통탄 — ${cals('heavy')}` });
  Object.assign(AMMO.shell, { name: '12게이지 벅샷', desc: `산탄총 보통탄 — ${cals('shell')}` });
  Object.assign(AMMO.special, { name: '특수 화기탄', desc: '실총이 아닌 특수 화기용 — 유탄발사기 · 작살총 · 레일라이플' });
})();
// 특수 탄종(철갑 · 확장 · 아음속 · 슬러그) 제작 비용 — 구경마다 따로 보유한다 (ammoX)
const FA_LOAD_COST = { ap: { scrap: 6, alloy: 1 }, hp: { scrap: 6 }, sub: { scrap: 5, crystal: 1 }, slug: { scrap: 5 } };
const FA_LOAD_BUY = { ap: 16, hp: 14, sub: 14, slug: 12 }; // 요새 보급(고철)
// 지금 가진 실총(장착 · 가방 · 보관함)의 구경 목록
function faOwnedCals() {
  const I = S.inv, set = new Set();
  for (const it of [...(I.eq.w || []), ...I.bag, ...I.stash]) if (it && it.k === 'wpn' && it.fa && FA_MODEL[it.b]) set.add(FA_MODEL[it.b].cal);
  return [...set];
}
// 특수 탄종 목록: [{ key:'x:cal:load', cal, load }] (가진 총의 구경만)
function faXAmmoList() { const out = []; for (const c of faOwnedCals()) for (const l of FA_CAL[c].loads) if (l !== 'std') out.push({ key: 'x:' + c + ':' + l, cal: c, load: l }); return out; }
function buyAmmoX(key) {
  const [, c, l] = key.split(':'); if (!FA_CAL[c] || !FA_LOAD_BUY[l]) return; const cost = FA_LOAD_BUY[l];
  if (S.scrap < cost) return notify('고철이 부족하다.', 'warn'); S.scrap -= cost; ammoGain(key, FA_LOAD_PACK[l]); SFX.play('pick'); refreshAmmoHud(); renderPanel();
}
function ammoLabel(a) {
  if (a && a.startsWith('x:')) { const [, c, l] = a.split(':'); return { name: `${FA_CAL[c].name} ${FA_LOAD[l].name}`, col: FA_LOAD[l].col || '#ddd' }; }
  return AMMO[a] || { name: a, col: '#ddd' };
}
function ammoGain(a, v) { if (a && a.startsWith('x:')) { const k = a.slice(2); S.inv.ammoX[k] = (S.inv.ammoX[k] || 0) + v; } else S.inv.ammo[a] += v; }

// ---------- 단일 성능 계산기 ----------
// opt.with = { 슬롯: 파츠ID 또는 null } → 그 구성을 가정한 값 (무기고 비교용; 원본은 바꾸지 않는다)
function faStats(it, opt) {
  const m = FA_MODEL[it.b], g = m.g, L = FA_LOAD[(opt && opt.load) || it.fa.load] || FA_LOAD.std;
  const parts = Object.assign({}, it.fa.p); if (opt && opt.with) for (const s in opt.with) { if (opt.with[s]) parts[s] = { b: opt.with[s] }; else delete parts[s]; }
  let dmgM = 1, spM = 1, rangeM = 1, spreadM = 1, recoilM = 1, recovM = 1, rlM = 1, readyM = 1, noiseM = 1, flashM = 1, wzM = 1, wt = g.wt, rel = g.rel, cap = g.internal || 0, pen = g.pen || 0, light = 1, dirtM = 1;
  for (const s in parts) {
    const p = parts[s]; const P = p && FA_PART[p.b]; if (!P) continue; const f = P.fx;
    if (f.dmgM) dmgM *= f.dmgM; if (f.spM) spM *= f.spM; if (f.rangeM) rangeM *= f.rangeM; if (f.spreadM) spreadM *= f.spreadM;
    if (f.recoilM) recoilM *= f.recoilM; if (f.recovM) recovM *= f.recovM; if (f.rlM) rlM *= f.rlM; if (f.readyM) readyM *= f.readyM;
    if (f.noiseM) noiseM *= f.noiseM; if (f.flashM) flashM *= f.flashM; if (f.wzM) wzM *= f.wzM; if (f.wt) wt += f.wt; if (f.rel) rel += f.rel;
    if (f.cap) cap = f.cap; if (f.pen) pen += f.pen; if (f.light) light = Math.max(light, f.light); if (f.dirt) dirtM *= f.dirt;
    if (s === 'mag' && FA_MAG_REL[it.b] && FA_MAG_REL[it.b][p.b]) rel += FA_MAG_REL[it.b][p.b];
  }
  // 탄종
  const pellets = L.pellets || g.pellets || 1, slug = !!L.slugM && g.pellets;
  dmgM *= L.dmgM; spM *= L.spM; noiseM *= L.noiseM; if (L.spreadM && g.pellets) spreadM *= L.spreadM; if (L.rangeM) rangeM *= L.rangeM;
  pen = Math.max(0, pen + L.pen);
  // 상태: 내구도 낮으면 확산·신뢰성 악화, 오염은 신뢰성 악화 (피해는 wStats 의 내구도 배율이 맡는다)
  const dur = it.dur ?? 100, dirt = it.fa.dirt || 0;
  if (dur < 60) spreadM *= 1 + (60 - dur) / 60 * 0.35;
  rel -= Math.max(0, 50 - dur) / 50 * 2.5 + (dirt / 100) * 1.8;
  rel = clamp(rel, 90, 99.95);
  // 연구 (기존 효과 유지)
  let rl = g.rl * rlM; if (RS('w_ammo')) rl *= 0.8; rl *= resReloadMul(faArk(it.b));
  if (RS('w_ballist')) { spM *= 1.2; rangeM *= 1.15; }
  const sp = g.sp * spM, range = g.range * rangeM;
  const modes = m.modes.slice();
  return {
    model: m, cat: m.cat, modes, fm: modes.includes(it.fa.fm) ? it.fa.fm : modes[0],
    dmg: (slug ? g.dmg * L.slugM : g.dmg) * dmgM, pellets: slug ? 1 : pellets, sp, range, life: range / sp,
    spread: g.spread * spreadM, recoil: g.recoil * recoilM, recov: recovM, cd: g.cd, rpm: Math.round(60 / g.cd),
    mag: Math.max(1, cap || 1), rl, rlPer: g.rlPer ? g.rlPer * rlM * (RS('w_ammo') ? 0.8 : 1) : 0, ready: clamp(0.32 * readyM * (0.7 + wt / 10), 0.18, 0.9),
    wt: Math.round(wt * 100) / 100, noise: g.noise * noiseM, flash: g.flash * flashM, rel: Math.round(rel * 100) / 100, pen: pen + (slug ? 0 : 0),
    weak: g.weak, wz: (g.wz || 0) * wzM, snipe: !!g.snipe, heat: g.heat, slow: g.slow, kb: g.kb || 0, light, dirtM, heavyM: L.heavyM, load: L,
    jamP: faJamP(rel), moveM: 1 - clamp((wt - 3) * 0.012, 0, 0.09),
  };
}
// 신뢰성 → 발사당 걸림 확률 (상태가 좋으면 수천 발에 한 번 꼴, 나쁘면 수십 발에 한 번 꼴)
function faJamP(rel) { return Math.max(0, (100 - rel) / 100) * 0.06; }

// ---------- 발사 (기존 gunUpdate 가 부른다) ----------
function faFire(it, st, ws, P, aim, mx, my) {
  const F = it.fa, r = wrt(it);
  if (F.jam) return;
  it.mag--;
  wearItem(it, clamp(st.cd * 0.3, 0.025, 0.4));
  F.dirt = Math.min(100, (F.dirt || 0) + 0.035 * st.dirtM);
  // 걸림 (신뢰성)
  if (Math.random() < st.jamP) { F.jam = true; addText(P.x, P.y - 44, '걸림! [재장전]으로 해소', '#ffb347', 1.4); SFX.play('break'); }
  const spreadK = (1 + P._recoil * 1.5 + ((P._readyT || 0) > 0 ? 0.8 : 0)) * ((P._sharpT || 0) > 0 ? 0.8 : 1);
  const evoPen = ws.evo ? 1 : 0;
  for (let i = 0; i < st.pellets; i++) {
    let a;
    if (st.pellets > 1) a = aim + (i / (st.pellets - 1) - 0.5) * st.spread + rand(-0.04, 0.04);
    else a = aim + rand(-0.5, 0.5) * st.spread * spreadK;
    const sp = st.pellets > 1 ? st.sp * rand(0.9, 1.06) : st.sp;
    const o = { kind: st.pellets > 1 ? 'pellet' : st.snipe ? 'snipe' : 'bullet', x: mx, y: my, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: st.pellets > 1 ? 5 : 4,
      dmg: st.dmg * ws.mul, elem: 'phys', src: 'p', life: st.life, pierce: st.pen + evoPen, leech: ws.leech, gun: true, kb: st.kb || undefined };
    if (st.weak) { o.weak = st.weak; o.wz = st.wz; }
    if (st.heavyM !== 1) o.heavyM = st.heavyM;
    if (Math.random() < ws.crit) { o.dmg *= 2; o.crit = true; }
    proj(o);
  }
  P._recoil = Math.min(1.5, P._recoil + st.recoil * (RS('w_recoil') && RAPID_GUNS[faArk(it.b)] ? 0.7 : 1));
  if (st.recoil > 0.3) G.shake = Math.max(G.shake, st.recoil * 4);
  addFx('muzzle', mx, my, st.flash, '#ffd27a', aim);
  SFX.play(st.pellets > 1 ? 'scatter' : st.snipe ? 'scatter' : 'shot');
  faNoise(P.x, P.y, st.noise);
}
// 총성: 반경 안의 적이 지휘관 쪽으로 반응한다 (0.25초에 한 번만 검사)
function faNoise(x, y, R) {
  if ((G._noiseT || 0) > G.t) return; G._noiseT = G.t + 0.25;
  const R2 = R * R; for (const e of G.enemies) { if (e.dead || e.still || isBossE(e)) continue; if (d2(e.x, e.y, x, y) < R2) e.heardT = G.t + 4; }
}
// 손에 든 총의 전술 조명 (지하 통로 손전등 범위)
function faLightMul() { const g = typeof handGun === 'function' && handGun(); return g && isFA(g) ? faStats(g).light : 1; }
// 걸림 해소 (재장전 키)
function faClearJam(it) { if (!it.fa.jam) return false; const P = S.player; it.fa.jam = false; P._rl = null; P._swap = Math.max(P._swap || 0, 0.7); addText(P.x, P.y - 40, '걸림 해소', '#9be15d', 0.8); SFX.play('build'); return true; }
// 발사 모드 전환
function faCycleMode() {
  const g = handGun(); if (!g || !isFA(g)) return; const m = FA_MODEL[g.b]; if (m.modes.length < 2) { notifyOnce('fm1', `${m.name}: 발사 모드가 하나뿐이다 (${FA_MODE_NAME[m.modes[0]]}).`, 'info'); return; }
  const i = m.modes.indexOf(g.fa.fm); g.fa.fm = m.modes[(i + 1) % m.modes.length]; addText(S.player.x, S.player.y - 40, FA_MODE_NAME[g.fa.fm], '#ffd36a', 0.8); SFX.play('pick'); refreshAmmoHud();
}
// gunUpdate 가 쓰는 발사 방식
function gunMode(it) { if (!isFA(it)) return GUN[it.b].mode; const fm = it.fa.fm; return fm === 'auto' ? 'auto' : 'semi'; }

// ---------- 정비 ----------
function faCleanCost(it) { const d = Math.round(it.fa.dirt || 0); return d < 1 ? null : { scrap: Math.max(4, Math.ceil(d * 0.25)) }; }
function faClean(it) {
  const c = faCleanCost(it); if (!c) return false; if (!matOk(c)) { notify('고철이 부족하다.', 'warn'); return false; }
  matPay(c); it.fa.dirt = 0; it.fa.jam = false; notify(`정비 완료: ${itemName(it)} — 오염 제거`, 'good'); SFX.play('build'); return true;
}
// 모든 파츠 분리 → 가방 (가방이 부족하면 보관함, 그것도 안 되면 발밑)
function faStripAll(it) {
  const out = []; for (const s of Object.keys(it.fa.p)) { out.push(it.fa.p[s]); delete it.fa.p[s]; }
  faTouch(it); faGiveBack(out); return out.length;
}
function faGiveBack(list) {
  const P = S.player;
  for (const p of list) { if (!p) continue; p.raw = false; if (!bagAdd(p, false) && !(inSafeZone() && bagAdd(p, true))) { dropItemAt(p, P.x + rand(-20, 20), P.y + 24); notify(`${itemName(p)}: 가방이 가득 차 바닥에 내려놓았다.`, 'warn'); } }
}

// ---------- 프리셋 (모델별 파츠 구성) ----------
function faPresetSave(it, name) {
  const I = S.inv; I.faPre = I.faPre || [];
  const parts = {}; for (const s in it.fa.p) parts[s] = it.fa.p[s].b;
  I.faPre = I.faPre.filter(p => !(p.model === it.b && p.name === name)); I.faPre.unshift({ name, model: it.b, parts, load: it.fa.load });
  I.faPre.length = Math.min(I.faPre.length, 12);
}
// 프리셋 불러오기: 가지고 있는 부품만 실제로 옮겨 단다 (없는 부품은 알려 준다 · 새로 만들지 않는다)
function faPresetApply(it, pre) {
  const missing = [], out = [], pool = faPartPool();
  for (const s of FA_SLOT_ORDER) {
    const want = pre.parts[s], cur = it.fa.p[s];
    if (!want) { if (cur) { const r = faRemove(it, s); out.push(...r.out); } continue; }
    if (cur && cur.b === want) continue;
    const f = pool.find(x => x.it.b === want);
    if (!f) { missing.push(FA_PART[want].name); continue; }
    if (!faCanFit(it, s, want).ok) { missing.push(FA_PART[want].name + ' (장착 불가)'); continue; }
    removeFound(findItem(f.it.uid)); pool.splice(pool.indexOf(f), 1);
    const r = faInstall(it, s, f.it); out.push(...r.out);
  }
  faGiveBack(out); if (pre.load) faSetLoad(it, pre.load);
  return missing;
}
// 쓸 수 있는 파츠 (가방 · 안전 지대면 보관함)
function faPartPool() {
  const I = S.inv, out = [];
  I.bag.forEach(it => { if (it.k === 'fpart') out.push({ it, loc: 'bag' }); });
  if (inSafeZone()) I.stash.forEach(it => { if (it.k === 'fpart') out.push({ it, loc: 'stash' }); });
  return out;
}

// ---------- 저장 정규화 · 구버전 변환 ----------
// 기존 계열 무기 → 실총. 등급은 옮기지 않는다. 장비 모듈은 아이템으로 돌려주고, 등급 2 이상이면 호환 부품 1개를 보상한다.
function faFromLegacy(it, give) {
  const to = FA_LEGACY[it.b]; if (!to || it.k !== 'wpn') return false;
  const old = { b: it.b, r: it.r || 0, aff: it.aff || [], sp: it.sp || null, mods: it.mods || [], mag: it.mag || 0 };
  const pool = GUN[it.b] ? GUN[it.b].ammo : 'light';
  it.b = to; it.fa = null; faInit(it); it.fa.legacy = { b: old.b, r: old.r, sp: old.sp, aff: old.aff.map(a => a.id + ':' + a.v) };
  if (old.mag && S && S.inv) S.inv.ammo[pool] = (S.inv.ammo[pool] || 0) + old.mag; it.mag = 0;
  if (give) {
    for (const md of old.mods) give(newItem('mod', md, 2, { raw: false, src: '총기 개편 반환' }));
    it.mods = [];
    if (old.r >= 2) { const c = FA_MODEL[to].slots.flatMap(s => faCompatList(it, s).filter(pid => !Object.values(FA_MODEL[to].def).includes(pid))); if (c.length) give(faPartItem(pick(c), { src: '총기 개편 보상' })); }
  }
  return true;
}
function faNormalizeInv() {
  const I = S.inv; if (!I) return;
  I.ammoX = I.ammoX || {}; I.faPre = I.faPre || [];
  const extra = [], give = x => extra.push(x); let n = 0;
  const fix = it => { if (!it || it.k !== 'wpn') return; if (FA_LEGACY[it.b]) { faFromLegacy(it, give); n++; } else if (FA_MODEL[it.b]) faInit(it, { bare: !!it.fa }); };
  I.eq.w.forEach(fix); I.bag.forEach(fix); I.stash.forEach(fix); fix(I.safe);
  for (const b of S.lootBags || []) for (const it of b.items || []) fix(it);
  for (const x of extra) if (!bagAdd(x, false)) I.stash.push(x);
  // 설계도 등록 · 제작 대기열 · 상단 재고의 계열 ID
  for (const k of Object.keys(S.bpReg || {})) { const [a, id] = k.split(':'); if (a === 'wpn' && FA_LEGACY[id]) { S.bpReg['wpn:' + FA_LEGACY[id]] = true; delete S.bpReg[k]; } }
  for (const s of S.structs || []) if (s.q) for (const j of s.q) if (j.tg) { const [a, id] = j.tg.split(':'); if (a === 'wpn' && FA_LEGACY[id]) j.tg = 'wpn:' + FA_LEGACY[id]; }
  if (S.merchant && S.merchant.stock && S.merchant.stock.items) for (const x of S.merchant.stock.items) if (x.kind === 'gear' && FA_LEGACY[x.k]) { x.k = FA_LEGACY[x.k]; x.name = '무기: ' + FA_MODEL[x.k].name; x.r = 0; }
  if (n && S.time > 5) S.log.unshift({ t: Math.floor(S.time), text: `총기 개편: 보유 총기 ${n}정이 실총 모델로 바뀌었다 (등급 폐지 · 모듈 반환).`, kind: 'good' });
  return n;
}

// ---------- 전리품 ----------
function faRollGun(fam, o) {
  const id = pick(FA_LOOT[fam] || FA_LOOT.mil), it = newItem('wpn', id, 0, o);
  return faRandomFit(it, fam);
}
function faRollPart(fam) {
  const ids = Object.keys(FA_PART).filter(pid => FA_PART[pid].src.includes(fam === 'bio' ? 'civ' : fam === 'abyss' ? 'lab' : fam));
  return faPartItem(pick(ids.length ? ids : Object.keys(FA_PART)), { raw: true });
}
// 특수탄 픽업: 장착한 총의 구경에서 고른다
function faRollSpecialAmmo() {
  const gs = S.inv.eq.w.filter(isFA); if (!gs.length) return null;
  const g = pick(gs), cal = FA_MODEL[g.b].cal, L = FA_CAL[cal].loads.filter(l => l !== 'std'); if (!L.length) return null;
  const l = pick(L); return { a: 'x:' + cal + ':' + l, v: Math.max(2, Math.round(FA_LOAD_PACK[l] * rand(0.5, 1))) };
}

// ---------- 재장전 (equip.js startReload 가 부른다) ----------
function faStartReload(it, st) {
  const P = S.player;
  if (faClearJam(it)) return;
  if (P._rl || it.mag >= st.mag) return;
  const m = FA_MODEL[it.b];
  if (!it.fa.p.mag && !m.g.internal) { notifyOnce('nomag' + it.uid, `${m.name}: 탄창이 없다 — 무기고에서 탄창을 장착하라.`, 'warn'); return; }
  if (faAmmoHave(it) <= 0) { notifyOnce('noammo' + faAmmoName(it), `${faAmmoName(it)}이 없다 — 무기고에서 다른 탄종을 고르거나 탄약을 확보하라.`, 'warn'); return; }
  // 탄창관 · 내부 탄창: 한 발씩 장전 (기본 동작 + 발당 시간)
  const t = st.rlPer ? st.rl + st.rlPer * Math.min(st.mag - it.mag, faAmmoHave(it)) : st.rl;
  P._rl = { uid: it.uid, t, t0: t }; SFX.play('build');
}
// 수리 상한: 마모가 쌓이면 수리해도 내구도가 100까지 돌아오지 않는다 (마모 최대 40)
function faDurCap(it) { return isFA(it) ? Math.round(100 - (it.fa.wear || 0)) : 100; }
