'use strict';
// ============================================================
// 연구소 성장 체계 — 플레이어 레벨/경험치를 대신하는 유일한 영구 기술 성장 축.
// 6개 연구 분야 + 연구소 발전. 연구 정의는 industry.js 의 RESEARCH/TECH 를 그대로 확장한다.
// 무기 숙련 · 시설 구조 등급 · 기존 패시브/특성 효과가 모두 여기서 계산된다.
// ============================================================
const LAB_FIELDS = {
  combat:   { name: '전투 공학',     col: '#ff8a6a', desc: '지휘관 생존 · 기동 · 능력 · 전투 지원' },
  weapon:   { name: '무기 공학',     col: '#ffd36a', desc: '무기 숙련 · 진화 · 모듈/무기 설계 · 탄약' },
  defense:  { name: '방어 공학',     col: '#7fe0ff', desc: '포탑 구조 등급 · 특화 · 포탑 모듈 · 방벽 · 자동 수리' },
  fort:     { name: '요새 공학',     col: '#b8c4cc', desc: '동력 · 지원 시설 · 지휘 비콘 · 요새 기동/내구' },
  industry: { name: '산업 공학',     col: '#9bd07a', desc: '정련 · 채취 · 생산 시설 등급 · 회수 · 장비 설계' },
  abyss:    { name: '심연·생체 연구', col: '#c27aff', desc: '적 생태 · 생체 시료 · 특수 적 대응 · 공명 · 고대 기술' },
  lab:      { name: '연구소 발전',   col: '#e0a0ff', desc: '연구 슬롯 · 연구소 등급 · 연구원 효율 · 분야 전공 장비' },
};
const FIELD_ORDER = ['combat', 'weapon', 'defense', 'fort', 'industry', 'abyss', 'lab'];

// 기존 연구에 분야 지정 (id 는 저장 데이터와 호환되도록 그대로 유지)
Object.assign(RESEARCH.medicine,  { field: 'combat',   tier: 1 });
Object.assign(RESEARCH.weaponlab, { field: 'weapon',   tier: 3 });
Object.assign(RESEARCH.ammo,      { field: 'defense',  tier: 1 });
Object.assign(RESEARCH.plating,   { field: 'defense',  tier: 1 });
Object.assign(RESEARCH.autorep,   { field: 'defense',  tier: 2 });
Object.assign(RESEARCH.wallres,   { field: 'defense',  tier: 3 });
Object.assign(RESEARCH.rescoil,   { field: 'fort',     tier: 1 });
Object.assign(RESEARCH.cmdnet,    { field: 'fort',     tier: 2 });
Object.assign(RESEARCH.deepscan,  { field: 'fort',     tier: 2 });
Object.assign(RESEARCH.fortdrive, { field: 'fort',     tier: 3 });
Object.assign(RESEARCH.recall2,   { field: 'fort',     tier: 3 });
Object.assign(RESEARCH.refine2,   { field: 'industry', tier: 1, need: [] });
Object.assign(RESEARCH.harvest,   { field: 'industry', tier: 2, need: ['refine2'] });
Object.assign(RESEARCH.elitebane, { field: 'abyss',    tier: 2, need: ['x_ecology'] });
Object.assign(RESEARCH.abyss,     { field: 'abyss',    tier: 4 });

const hasStructG = t => S.structs.some(s => s.type === t && !s.wreck);
// 새 연구. bp: 완료 시 등록되는 제작 설계도(무기 제작소·조립 공장에서 바로 제작) · bpItem: 설계도 아이템 지급(건설 설계도 — 기존 등록 규칙 유지)
Object.assign(RESEARCH, {
  // ① 전투 공학
  c_exo:     { field: 'combat', name: '강화 외골격',     tier: 1, cost: { alloy: 4, bio: 2 }, rp: 60,  desc: '지휘관 최대 체력 +40' },
  c_magnet:  { field: 'combat', name: '자력 수집기',     tier: 1, cost: { alloy: 3, crystal: 1 }, rp: 50, desc: '수집 범위 +60%' },
  c_nova:    { field: 'combat', name: '충격파 증폭기',   tier: 2, cost: { crystal: 4, alloy: 2 }, rp: 90, need: ['c_exo'], desc: '[Q] 충격파 반경 170→230, 피해 ×1.6, 맞은 적 기절 0.6초' },
  c_thrust:  { field: 'combat', name: '증기 추진기',     tier: 2, cost: { alloy: 5, crystal: 2 }, rp: 90, need: ['c_magnet'], desc: '이동 속도 +12%, 대시 재사용 -25%' },
  c_overclk: { field: 'combat', name: '과급 장치',       tier: 2, cost: { crystal: 5, alloy: 3 }, rp: 110, need: ['c_exo'], desc: '무기·능력 재사용 대기 -12%' },
  c_phoenix: { field: 'combat', name: '불사 프로토콜',   tier: 3, cost: { bio: 8, crystal: 4 }, rp: 160, need: ['medicine', 'c_exo'], desc: '전투 불능 시 1회 즉시 부활 (체력 60%, 120초 재충전)' },
  c_ult:     { field: 'combat', name: '포격 좌표 연산',  tier: 3, cost: { crystal: 6, alloy: 6 }, rp: 160, need: ['c_nova'], desc: '[R] 요새 일제 포격 포탄 수 +50%, 폭발 범위 +20%' },
  // ② 무기 공학
  w_gun1:    { field: 'weapon', name: '총기 교범 I',     tier: 1, cost: { alloy: 3 }, rp: 50, desc: '모든 총기 숙련 Lv3 (피해 +24%, 산탄 +2발)' },
  w_arc1:    { field: 'weapon', name: '공명 장비 이론 I', tier: 1, cost: { crystal: 3 }, rp: 50, desc: '모든 판타지 장비 숙련 Lv3 (화구·연쇄·피해 증가)' },
  w_modlib:  { field: 'weapon', name: '모듈 설계 라이브러리', tier: 1, cost: { alloy: 3, crystal: 2 }, rp: 60, bp: ['mod:m_rate', 'mod:m_lens', 'mod:m_mag'], desc: '장비 모듈 설계 등록: 속사 기관 · 정밀 렌즈 · 확장 탄창 (무기 제작소에서 제작)' },
  w_gun2:    { field: 'weapon', name: '총기 교범 II',    tier: 2, cost: { alloy: 6, crystal: 2 }, rp: 100, need: ['w_gun1'], desc: '모든 총기 숙련 Lv5 (피해 +48%)' },
  w_arc2:    { field: 'weapon', name: '공명 장비 이론 II', tier: 2, cost: { crystal: 6, bio: 2 }, rp: 100, need: ['w_arc1'], desc: '모든 판타지 장비 숙련 Lv5 — 번개창 2발 동시 투척, 화구 +1' },
  w_aim:     { field: 'weapon', name: '정밀 조준 보정',  tier: 2, cost: { alloy: 4, crystal: 3 }, rp: 100, need: ['w_gun1'], desc: '지휘관의 모든 무기·능력 피해 +20%' },
  w_heat:    { field: 'weapon', name: '과열 탄두',       tier: 2, cost: { alloy: 3, bio: 3 }, rp: 90, need: ['w_gun1'], desc: '화염 피해 +25%, 화상 지속 +1초' },
  w_chain:   { field: 'weapon', name: '연쇄 반응 회로',  tier: 2, cost: { crystal: 5 }, rp: 90, need: ['w_arc1'], desc: '번개 연쇄로 처치한 적이 작은 번개를 한 번 더 방출' },
  w_ammo:    { field: 'weapon', name: '특수 탄약 화학',  tier: 2, cost: { alloy: 4, bio: 2 }, rp: 90, need: ['w_gun1'], desc: '탄약 공장 대구경 보통탄 · 특수 화기탄 · 특수 탄종(철갑 · 확장 · 아음속 · 슬러그) 생산량 +50%, 모든 총기 재장전 -20%' },
  w_modlib2: { field: 'weapon', name: '고급 모듈 설계',  tier: 2, cost: { crystal: 4, bio: 3 }, rp: 110, need: ['w_modlib'], bp: ['mod:m_amp', 'mod:m_leech', 'mod:m_ward'], desc: '장비 모듈 설계 등록: 공명 증폭기 · 흡혈 회로 · 수호 회로' },
  w_gunforge:{ field: 'weapon', name: '총기 설계 해석',  tier: 2, cost: { alloy: 6, crystal: 2 }, rp: 120, need: ['w_gun1'], bp: ['wpn:burst', 'wpn:battle', 'wpn:launcher'], desc: '무기 설계 등록: 스톰 버스트 라이플 · 밴가드 전투 소총 · 모르타르 유탄발사기' },
  w_gun3:    { field: 'weapon', name: '총기 교범 III',   tier: 3, cost: { alloy: 10, crystal: 4 }, rp: 170, need: ['w_gun2'], desc: '모든 총기 숙련 Lv7 (피해 +72%)' },
  w_arc3:    { field: 'weapon', name: '공명 장비 이론 III', tier: 3, cost: { crystal: 10, bio: 4 }, rp: 170, need: ['w_arc2'], desc: '모든 판타지 장비 숙련 Lv7' },
  w_arcforge:{ field: 'weapon', name: '공명 단조술',  tier: 3, cost: { crystal: 8, bio: 4 }, rp: 150, need: ['w_arc2'], bp: ['wpn:frostseal', 'wpn:chakram', 'wpn:bell'], desc: '마법 장비 공명 단조 해금 (무기 제작소 · 설계도 + 마력 정수) — 단조품은 프로토타입 등급 · 피해 ×1.5. 설계 등록: 서리의 인장 · 월광 차크람 · 천둥의 종' },
  w_evo_spear:   { field: 'weapon', name: '진화: 뇌신의 창',   tier: 3, cost: { crystal: 8, alloy: 4 }, rp: 160, need: ['w_arc2'], gate: () => hasStructG('tesla'), gateText: '전격탑 1기 이상 보유', evo: 'spear',   desc: '모든 번개창이 「뇌신의 창」으로 진화: 주기적 대규모 낙뢰, 주변 전격탑 연쇄 +2' },
  w_evo_censer:  { field: 'weapon', name: '진화: 용광로 왕관', tier: 3, cost: { crystal: 6, bio: 6 }, rp: 160, need: ['w_arc2'], gate: () => hasStructG('gen'), gateText: '발전기 1기 이상 보유', evo: 'censer', desc: '모든 화염 향로가 「용광로 왕관」으로 진화: 화구 +2, 화염 장판, 발전기 근처 피해 +40%' },
  w_evo_scatter: { field: 'weapon', name: '진화: 파쇄 포격기', tier: 3, cost: { alloy: 8, crystal: 4 }, rp: 160, need: ['w_gun2'], gate: () => hasStructG('frost'), gateText: '빙결 장치 1기 이상 보유', evo: 'scatter', desc: '모든 증기 산탄총이 「파쇄 포격기」로 진화: 산탄 3명 관통, 빙결된 적 파편 폭발' },
  // ③ 방어 공학
  d_frame2:  { field: 'defense', name: '포탑 구조 강화 II', tier: 1, cost: { alloy: 4 }, rp: 45, desc: '모든 공격·방어 시설과 방벽(기존·신규)이 구조 Lv2 — 체력·사거리·위력 상승, 특화 개조 선택 개방' },
  d_eng:     { field: 'defense', name: '공병 교본',       tier: 2, cost: { alloy: 5, bio: 2 }, rp: 100, need: ['ammo'], desc: '시설 피해 +12%, 시설 체력 +10%' },
  d_fieldfix:{ field: 'defense', name: '응급 수리 프로토콜', tier: 2, cost: { alloy: 4, bio: 4 }, rp: 110, need: ['autorep'], desc: '모든 시설이 초당 최대 체력 1% 추가 회복' },
  d_design:  { field: 'defense', name: '도면 해석 공학',  tier: 2, cost: { alloy: 6, crystal: 4 }, rp: 120, need: ['ammo'], desc: '파밍한 시설 도면의 해석 연구 재료 -30%, 연구량 -40%' },
  d_frame3:  { field: 'defense', name: '포탑 구조 강화 III', tier: 3, cost: { alloy: 10, crystal: 5, bio: 2 }, rp: 170, need: ['d_frame2'], desc: '모든 공격·방어 시설과 방벽이 구조 Lv3 — 포탑 모듈 슬롯 개방' },
  d_tmodlib: { field: 'defense', name: '포탑 모듈 설계', tier: 3, cost: { alloy: 6, crystal: 6 }, rp: 150, need: ['d_frame3'], bp: ['tmod:t_cap', 'tmod:t_lens', 'tmod:t_rep'], desc: '포탑 모듈 설계 등록: 과충전 축전기 · 장거리 렌즈 · 자가 수복 회로 (부품 조립 공장)' },
  // ④ 요새 공학
  f_cmd:     { field: 'fort', name: '지휘 프로토콜',     tier: 1, cost: { crystal: 3 }, rp: 60, desc: '지휘 비콘 범위 +15%, 비콘 피해 보너스 +10%p' },
  f_frame2:  { field: 'fort', name: '지원 시설 구조 강화 II', tier: 2, cost: { alloy: 5, crystal: 3 }, rp: 100, need: ['rescoil'], desc: '발전기·방어막·정비소 등 지원 시설(기존·신규) 구조 Lv2 — 용량·범위 상승, 특화 개조 개방' },
  f_pulse:   { field: 'fort', name: '공명 비콘',         tier: 3, cost: { crystal: 6, bio: 2 }, rp: 140, need: ['cmdnet'], desc: '지휘 비콘이 2초마다 플레이어 속성의 충격파를 방출' },
  f_frame3:  { field: 'fort', name: '지원 시설 구조 강화 III', tier: 3, cost: { alloy: 8, crystal: 6 }, rp: 160, need: ['f_frame2'], desc: '지원 시설 구조 Lv3 — 포탑 모듈 슬롯 개방' },
  // ⑤ 산업 공학
  i_salv:    { field: 'industry', name: '회수 기술',      tier: 1, cost: { alloy: 3 }, rp: 50, desc: '고철 획득 +20%' },
  i_frame2:  { field: 'industry', name: '생산 라인 개량 II', tier: 2, cost: { alloy: 6, crystal: 2 }, rp: 100, need: ['refine2'], desc: '정련소·추출기·제작 시설 등 생산 시설(연구소 제외) 구조 Lv2 — 속도 +25%, 특화 개조 개방' },
  i_scraprain:{ field: 'industry', name: '고철 회수 사격', tier: 2, cost: { alloy: 4, crystal: 2 }, rp: 90, need: ['i_salv'], desc: '시설이 처치한 적이 고철을 50% 더 떨어뜨린다' },
  i_armforge:{ field: 'industry', name: '방호복 설계',    tier: 2, cost: { alloy: 5, bio: 3 }, rp: 110, need: ['i_salv'], bp: ['arm:plate', 'arm:insul', 'arm:heat', 'arm:biohaz'], desc: '방어구 설계 등록: 강화 철판 흉갑 · 절연 전투복 · 내열 방호복 · 생체 방호복' },
  i_packforge:{ field: 'industry', name: '수납 공학',     tier: 2, cost: { alloy: 4, bio: 4 }, rp: 100, need: ['refine2'], bp: ['pack:pack2'], desc: '배낭 설계 등록: 원정 배낭 (가방 +12칸)' },
  i_frame3:  { field: 'industry', name: '생산 라인 개량 III', tier: 3, cost: { alloy: 10, crystal: 4 }, rp: 160, need: ['i_frame2'], desc: '생산 시설 구조 Lv3 (속도 +50%)' },
  // ⑥ 심연·생체 연구
  x_ecology: { field: 'abyss', name: '적 생태 분석',     tier: 1, cost: { bio: 3 }, rp: 60, desc: '방벽충·치유충·증식충에게 피해 +25%, 이들을 처치하면 30% 확률로 생체 시료 1' },
  x_reso:    { field: 'abyss', name: '공명 동조',        tier: 2, cost: { crystal: 6, bio: 2 }, rp: 110, need: ['x_ecology'], desc: '모든 번개 연쇄 +1 (플레이어·전격탑)' },
  x_nest:    { field: 'abyss', name: '군락 해부학',      tier: 2, cost: { bio: 6, alloy: 2 }, rp: 110, need: ['x_ecology'], desc: '군락·수호자에게 피해 +30%, 군락 파괴 시 고대 부품 +1' },
  x_ancient: { field: 'abyss', name: '고대 기술 해독',   tier: 3, cost: { crystal: 6, bio: 4, parts: 2 }, rp: 180, need: ['x_nest'], bp: ['tmod:t_ap', 'tmod:t_cryo', 'arm:adaptive'], desc: '설계 등록: 포탑 모듈 철갑 장전기 · 냉각 탄두, 프로토타입 적응형 장갑' },
  // 연구소 발전
  lab2:      { field: 'lab', name: '연구소 확장 I',      tier: 1, cost: { alloy: 5, crystal: 3 }, rp: 70, desc: '동시 연구 슬롯 2개, 모든 연구소 Lv2 (속도 +30%) · 연구소 특화(집중/기록) 개방' },
  lab3:      { field: 'lab', name: '연구소 확장 II',     tier: 2, cost: { alloy: 8, crystal: 6, bio: 4 }, rp: 160, need: ['lab2'], desc: '모든 연구소 Lv3 (속도 +60%), 연구원 효율 +50%, 분야 전공 장비 보너스 +25%→+40%' },
});
// 기존 4가지 포탑 기술(반복)은 방어 공학 분야
for (const k in TECH) TECH[k].field = 'defense';

// 기존 특성(레벨업 희귀 특성) → 연구 노드
const TRAIT_RES = { chainreact: 'w_chain', scraprain: 'i_scraprain', phoenix: 'c_phoenix', fieldfix: 'd_fieldfix', beaconpulse: 'f_pulse' };
const hasTrait = k => RS(TRAIT_RES[k]) || !!(S.player.traits && S.player.traits[k]);

// ---------- 무기 숙련 (연구로 결정) ----------
// 총기 / 판타지 장비 계열별 숙련 Lv: 1 → 3 → 5 → 7. 이전 저장의 계열 숙련도는 하한으로 보존 (S.player.weapons).
function weaponResLv(id) {
  const gun = !!GUN[id] || id === 'scatter', p = gun ? 'w_gun' : 'w_arc';
  return 1 + 2 * ((RS(p + '1') ? 1 : 0) + (RS(p + '2') ? 1 : 0) + (RS(p + '3') ? 1 : 0));
}
function weaponEvo(id) { for (const k in RESEARCH) if (RESEARCH[k].evo === id && RS(k)) return true; return false; }

// ---------- 시설 구조 등급 (연구로 결정, 모든 기존·신규 시설 공통) ----------
function rStructLv(type) {
  const d = STRUCTS[type]; if (!d) return 1; const c = d.cat;
  const n = (a, b) => 1 + (RS(a) ? 1 : 0) + (RS(a) && RS(b) ? 1 : 0);
  if (type === 'lab') return n('lab2', 'lab3');
  if (c === 'atk' || c === 'def' || c === 'wall') return n('d_frame2', 'd_frame3');
  if (c === 'sup') return n('f_frame2', 'f_frame3');
  if (c === 'prod') return n('i_frame2', 'i_frame3');
  return 1;
}
function syncStructLv(s) {
  const L = Math.max(s.lvL || 1, rStructLv(s.type));
  if (s.lv === L) return;
  const before = s.lv ? structMaxHp(s) : 0; s.lv = L;
  if (!s.wreck && before) { const after = structMaxHp(s); s.hp = Math.min(after, s.hp + Math.max(0, after - before)); }
}
function syncAllStructLv() { for (const s of S.structs) syncStructLv(s); G.pwT = 0; }

// ---------- 능력치 ----------
// 이전 패시브(레벨업)는 그대로 보존하고, 같은 계열의 연구 효과와는 큰 쪽만 적용 (중복 지급 없음)
function applyGrowthStats(ps) {
  const p = S.player.passives || {}, mx = (a, b) => Math.max(a, b);
  ps.maxhp += mx(20 * (p.armor || 0), RS('c_exo') ? 40 : 0);
  ps.speed *= 1 + mx(0.08 * (p.speed || 0), RS('c_thrust') ? 0.12 : 0);
  ps.magnet *= 1 + mx(0.3 * (p.magnet || 0), RS('c_magnet') ? 0.6 : 0);
  ps.cdr *= Math.min(Math.pow(0.93, p.cdr || 0), RS('c_overclk') ? 0.88 : 1);
  ps.dmg += mx(0.1 * (p.dmg || 0), RS('w_aim') ? 0.2 : 0);
  ps.sdmg += mx(0.12 * (p.eng || 0), RS('d_eng') ? 0.12 : 0);
  ps.shp += mx(0.1 * (p.eng || 0), RS('d_eng') ? 0.1 : 0);
  ps.beaconR *= 1 + mx(0.15 * (p.cmd || 0), RS('f_cmd') ? 0.15 : 0);
  ps.beaconB += mx(0.1 * (p.cmd || 0), RS('f_cmd') ? 0.1 : 0);
  ps.scrapMul += mx(0.15 * (p.salv || 0), RS('i_salv') ? 0.2 : 0);
  ps.fireMul *= 1 + mx(0.12 * (p.heat || 0), RS('w_heat') ? 0.25 : 0);
  ps.burnExtra += mx(0.5 * (p.heat || 0), RS('w_heat') ? 1 : 0);
  if (RS('x_reso')) ps.chain += 1;
}
// 장비 적용 뒤 (장비가 대시 배율을 초기화하므로)
function growthPost(ps) { if (RS('c_thrust')) ps.dashCdM *= 0.75; }
// 능력(충격파·일제 포격) 위력: 전투·무기 공학 연구 수에 비례 (플레이어 레벨 대체)
function abilityScale() { let n = 0; for (const k in RESEARCH) if ((RESEARCH[k].field === 'combat' || RESEARCH[k].field === 'weapon') && !RESEARCH[k].a3 && RS(k)) n++; return 1 + 0.1 * n; }
// 동료 사격 위력: 전투 공학 연구 수
function crewScale() { let n = 0; for (const k in RESEARCH) if (RESEARCH[k].field === 'combat' && !RESEARCH[k].a3 && RS(k)) n++; return 1 + 0.06 * n; }
function researchDoneCount() { let n = 0; for (const k in RESEARCH) if (RS(k)) n++; for (const k in TECH) n += techLv(k); return n; }
function labGrade() { return 1 + (RS('lab2') ? 1 : 0) + (RS('lab3') ? 1 : 0); }
function resSlots() { return RS('lab2') ? 2 : 1; }
// 특수 적 피해 배율 (심연·생체 연구)
function growthFoeMul(e) {
  let m = 1;
  if (RS('x_ecology') && (e.type === 'bulwark' || e.type === 'healer' || e.type === 'brood')) m *= 1.25;
  if (RS('x_nest') && (e.type === 'nest' || e.type === 'guardian')) m *= 1.3;
  return m;
}
function growthOnKill(e) {
  if (RS('x_ecology') && (e.type === 'bulwark' || e.type === 'healer' || e.type === 'brood') && Math.random() < 0.3) addRes('bio', 1, e.x, e.y);
  if (RS('x_nest') && e.type === 'nest') { S.parts = (S.parts || 0) + 1; addText(e.x, e.y - 50, '+1 고대 부품', '#ffb347', 1); }
}
// 연구 완료 시 해금 처리 (설계 등록 · 설계도 지급 · 구조 등급 동기화)
function researchUnlockFx(id, silent) {
  const R = RESEARCH[id]; if (!R) return;
  if (R.bp) for (const tg of R.bp) S.bpReg[tg] = true;
  if (R.bpItem && !silent) for (const t of R.bpItem) {
    if (S.unlocks[t]) continue;
    const it = newItem('bp', 'struct:' + t, 2, { raw: false, src: '연구: ' + R.name });
    if (!bagAdd(it, true)) S.inv.stash.push(it);
    notify(`설계도 「${STRUCTS[t].name}」 확보 — 본진·연구소에서 [Tab] 인벤토리로 등록`, 'good');
  }
  syncAllStructLv();
}

// ---------- 저장 데이터 이관 (1회) ----------
// 플레이어 레벨/경험치 · 무기 숙련/진화 · 패시브 · 특성 · 포탑 개별 레벨을 연구/보존 하한으로 옮긴다.
const GROWTH_V = 2;
function growthNormalize() {
  const P = S.player;
  S.research.slot2 = S.research.slot2 || null;
  if ((S.growthV || 0) < 1) {
    const rec = { lv: P.lv || 1, xp: Math.floor(P.xp || 0), passives: Object.assign({}, P.passives || {}), traits: Object.keys(P.traits || {}).filter(k => P.traits[k]), weapons: (P.weapons || []).map(w => ({ id: w.id, lv: w.lv || 1, evo: !!w.evo })), structs: 0 };
    // 특성 → 같은 효과의 연구 완료
    for (const k of rec.traits) if (TRAIT_RES[k]) S.research.done[TRAIT_RES[k]] = true;
    // 패시브: 효과는 보존(applyGrowthStats 에서 연구와 큰 쪽만 적용), 연구 효과 이상이면 해당 연구를 완료 처리
    const pv = P.passives || {}, th = { armor: ['c_exo', 2], speed: ['c_thrust', 2], magnet: ['c_magnet', 2], cdr: ['c_overclk', 2], dmg: ['w_aim', 2], eng: ['d_eng', 1], cmd: ['f_cmd', 1], salv: ['i_salv', 2], heat: ['w_heat', 2] };
    for (const k in th) if ((pv[k] || 0) >= th[k][1]) S.research.done[th[k][0]] = true;
    // 무기 진화 → 진화 연구 완료 / 숙련도는 계열별 하한으로 보존(P.weapons)
    for (const w of rec.weapons) if (w.evo) for (const k in RESEARCH) if (RESEARCH[k].evo === w.id) S.research.done[k] = true;
    // 포탑 개별 레벨 → 시설별 보존 하한 (개조 선택도 그대로)
    for (const s of S.structs) if ((s.lv || 1) > 1) { s.lvL = s.lv; rec.structs++; }
    // 남은 경험치(다음 레벨까지 모은 양)는 고철로 환산
    if (rec.xp > 0) S.scrap += rec.xp;
    delete P.lv; delete P.xp;
    S.growthV = 1; S.growthRec = rec;
    if (rec.lv > 1 || rec.traits.length || Object.keys(rec.passives).length) S.log.unshift({ t: Math.floor(S.time), text: `성장 체계 개편: 레벨 ${rec.lv} 성장 기록을 연구소로 이관했다 (특성 ${rec.traits.length} · 패시브 보존 · 무기 숙련 하한 보존 · 포탑 ${rec.structs}기 등급 보존${rec.xp ? ` · 남은 경험치 → 고철 ${rec.xp}` : ''}).`, kind: 'good' });
  }
  // v2: 「정밀 조준」 패시브에 대응하는 연구(정밀 조준 보정) 추가 — v1 으로 이미 이관된 저장에도 1회 적용
  if (S.growthV < 2) { if (((P.passives || {}).dmg || 0) >= 2) S.research.done.w_aim = true; S.growthV = 2; }
  delete P.lv; delete P.xp;
  // 완료된 연구의 설계 등록은 매번 보장 (bpReg 는 덮어쓰기만 하므로 중복 지급 없음)
  for (const k in RESEARCH) if (RS(k) && RESEARCH[k].bp) for (const tg of RESEARCH[k].bp) S.bpReg[tg] = true;
  syncAllStructLv();
}

// ---------- HUD: 연구 상태 ----------
function researchAvailCount() { let n = 0; for (const k in RESEARCH) if (researchState(k) === 'open') n++; for (const t in (S.research.bpq || {})) if (researchState('bp:' + t) === 'open') n++; return n; }

// ---------- 도면 해석: 파밍한 시설(포탑) 도면 → 연구 → 건설 해금 ----------
function bpFieldOf(t) { const c = STRUCTS[t].cat; return c === 'sup' ? 'fort' : c === 'prod' ? 'industry' : 'defense'; }
function bpResDef(t) {
  const d = STRUCTS[t]; if (!d) return null;
  const k = RS('d_design') ? 0.7 : 1, adv = d.adv ? 1 : 0, cost = {};
  cost.alloy = Math.max(1, Math.round((2 + d.cost / 25 + adv * 3) * k));
  if (d.elem === 'bolt' || d.elem === 'ice' || d.elem === 'abyss' || d.cat === 'sup' || adv) cost.crystal = Math.max(1, Math.round((1 + d.cost / 60 + adv * 2) * k));
  if (d.elem === 'poison' || d.elem === 'fire') cost.bio = Math.max(1, Math.round((1 + d.cost / 70) * k));
  return { name: `도면 해석: ${d.name}`, field: bpFieldOf(t), tier: 0, cost, rp: Math.round((40 + d.cost * 0.5 + adv * 40) * (RS('d_design') ? 0.6 : 1)), desc: `${d.role} — 완료하면 건설 목록에 추가`, bpStruct: t };
}
function bpQueue() { return Object.keys((S.research && S.research.bpq) || {}).filter(t => STRUCTS[t]); }
let labHudT = 0;
function updateLabHud(dt) {
  labHudT -= dt; if (labHudT > 0) return; labHudT = 0.25;
  const R = S.research, el = $('labhud'); if (!el) return;
  const cur = [R.cur && { id: R.cur, p: R.prog }, R.slot2 && { id: R.slot2.id, p: R.slot2.prog }].filter(Boolean);
  const av = researchAvailCount();
  if (G._labAv !== undefined && av > G._labAv && !G.researchOpen) { G._labNew = 12; }
  G._labAv = av; if (G._labNew > 0) G._labNew -= 0.25;
  let h = `<span class="lg">연구소 ${labGrade()}단계</span>`;
  if (cur.length) h += cur.map(c => { const X = resDef(c.id); return `<span class="lcur" title="${X.desc}">${X.name} <b>${Math.floor(c.p / X.rp * 100)}%</b></span>`; }).join('');
  else h += `<span class="lidle">${S.structs.some(s => s.type === 'lab' && !s.wreck) ? '진행 중인 연구 없음' : '연구소 없음'}</span>`;
  h += `<span class="lav ${G._labNew > 0 ? 'new' : ''}">가능 ${av} [T]</span>`;
  if (el._h !== h) { el.innerHTML = h; el._h = h; }
  const f = $('labfill'); if (f) { const c = cur[0]; f.style.width = c ? clamp(c.p / resDef(c.id).rp * 100, 0, 100) + '%' : '0%'; }
}
