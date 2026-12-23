'use strict';
// ============================================================
// 산업 · 연구 — 생산 자원(합금 · 공명 결정 · 생체 시료), 생산 시설 4종,
// 연구원 직업, 연구 트리(실제 능력치에 반영)
// ============================================================
const RES = {
  alloy:   { name: '합금',      col: '#b8c4cc', desc: '정련소가 고철을 정련해 만든다.' },
  crystal: { name: '공명 결정', col: '#c27aff', desc: '결정 추출기가 땅속 공명에서 뽑아낸다. 심연·설원에서 많이 나온다.' },
  bio:     { name: '생체 시료', col: '#9be15d', desc: '배양조 범위 안에서 처치한 적에게서 채취한다. 정예·군락·수호자는 더 많이 준다.' },
};
const RES_ORDER = ['alloy', 'crystal', 'bio'];

// ---------- 생산 시설 (아군 영역 전용, 동력 필요) ----------
Object.assign(STRUCTS, {
  refinery: { name: '정련소', cat: 'prod', cost: 90, hp: 380, r: 24, slot: false, energy: 2,
    role: '고철 → 합금', desc: '동력이 있을 때 12초마다 고철 5를 합금 1로 정련한다. 고철이 예비량(60) 아래면 멈춘다.',
    mods: [{ id: 'eff', name: '고효율형', desc: '합금 1개에 고철 3만 소모' }, { id: 'bulk', name: '대량 처리형', desc: '정련 속도 +60%' }] },
  extractor: { name: '결정 추출기', cat: 'prod', cost: 110, hp: 320, r: 22, slot: false, energy: 2,
    role: '공명 결정 채굴', desc: '20초마다 공명 결정을 채굴한다. 생산량은 지형에 따라 다르다 (심연 ×2, 설원 ×1.4, 도시 ×1, 숲·화산 ×0.7).',
    mods: [{ id: 'deep', name: '심부 굴착형', desc: '생산량 +50%' }, { id: 'sonar', name: '음향 탐지형', desc: '생산량 +15%, 반경 1100 안의 탐사 안개를 걷어낸다' }] },
  vat: { name: '생체 배양조', cat: 'prod', cost: 80, hp: 300, r: 22, slot: false, energy: 1, range: 380,
    role: '생체 시료 채취', desc: '범위 안에서 적이 죽으면 생체 시료를 채취한다 (일반 15%, 정예 2, 군락 3, 수호자·보스 8).',
    mods: [{ id: 'wide', name: '광역 채취형', desc: '채취 범위 +50%' }, { id: 'cult', name: '배양형', desc: '적이 없어도 30초마다 시료 1을 배양한다' }] },
  lab: { name: '연구소', cat: 'prod', cost: 120, hp: 340, r: 24, slot: false, energy: 3,
    role: '연구 진행', desc: '동력을 받는 동안 연구를 진행한다. 연구원 주민이 근처에서 일하면 속도가 크게 오른다. 여러 개 지으면 속도가 합쳐진다.',
    mods: [{ id: 'focus', name: '집중 연구형', desc: '연구 속도 +40%' }, { id: 'archive', name: '기록 보관형', desc: '모든 연구 비용 -20%' }] },
});
const PROD_ORDER = ['refinery', 'extractor', 'vat', 'lab'];
Object.assign(KEY_LABEL, { refinery: 'P', extractor: 'P', vat: 'P', lab: 'P' });

// ---------- 연구원 직업 ----------
JOBS.researcher = { name: '연구원', col: '#c27aff', desc: '기지 근처(900)의 동력이 들어온 연구소로 가서 연구 속도를 높인다. 숙련도가 오를수록 빠르다.' };
JOB_ORDER.push('researcher'); JOB_WANT.researcher = 1;
JOB_FN.researcher = function (r, h, dt) {
  let lab = null, bd = 900 * 900;
  for (const s of S.structs) if (s.type === 'lab' && !s.wreck && s._pw) { const d = d2(s.x, s.y, h.x, h.y); if (d < bd) { bd = d; lab = s; } }
  r._atLab = false;
  if (!lab) { r.state = 'idle'; wander(r, h, dt, 140); return; }
  r.state = 'work';
  const k = (r.id % 3 - 1) * 16;
  if (moveTo(r, lab.x + k, lab.y + 30, dt, 10)) {
    r._atLab = true; r._face = -Math.PI / 2; r.work += dt;
    if (resBusy()) giveXp(r, dt * 0.45);
    if (Math.random() < dt * 1.5) addFx('spark', lab.x + rand(-12, 12), lab.y - 16, 3, '#c27aff');
  }
};

// ---------- 연구 트리 ----------
// cost: 자원, rp: 필요한 연구량 (연구소 1개 기본 1/초), need: 선행 연구, gate: 추가 조건
const RESEARCH = {
  ammo:      { name: '강화 탄약',       tier: 1, cost: { alloy: 4 }, rp: 60,  desc: '모든 시설 피해 +12%' },
  plating:   { name: '복합 장갑판',     tier: 1, cost: { alloy: 5 }, rp: 60,  desc: '모든 시설·방벽 최대 체력 +20%' },
  medicine:  { name: '야전 의학',       tier: 1, cost: { bio: 4 }, rp: 60,  desc: '지휘관 최대 체력 +25, 부상 주민 회복 2배' },
  rescoil:   { name: '공명 코일',       tier: 1, cost: { crystal: 3 }, rp: 70,  desc: '발전기 동력 용량 +2' },
  refine2:   { name: '효율 정련',       tier: 2, cost: { alloy: 3, crystal: 2 }, rp: 90, need: ['ammo'], desc: '정련소 속도 +50%' },
  harvest:   { name: '채취 공학',       tier: 2, cost: { alloy: 3, bio: 3 }, rp: 90, need: ['rescoil'], desc: '결정 추출기·배양조 생산량 +50%' },
  autorep:   { name: '자가 수복 회로',   tier: 2, cost: { alloy: 5, bio: 4 }, rp: 110, need: ['plating'], desc: '모든 시설·방벽이 초당 최대 체력의 0.5%씩 회복' },
  cmdnet:    { name: '지휘 연산망',     tier: 2, cost: { crystal: 5 }, rp: 100, need: ['rescoil'], desc: '지휘 비콘 범위 +20%, 비콘 피해 보너스 +10%p' },
  deepscan:  { name: '심층 스캐너',     tier: 2, cost: { crystal: 4, alloy: 2 }, rp: 100, need: ['rescoil'], desc: '요새 스캐너 범위 +50%, 정찰 원정 시간 -30%' },
  weaponlab: { name: '개인 화기 개량',   tier: 3, cost: { alloy: 8, bio: 4, crystal: 4 }, rp: 160, need: ['ammo', 'medicine'], desc: '지휘관 무기 피해 +15%' },
  wallres:   { name: '공명 방벽',       tier: 3, cost: { alloy: 6, crystal: 4 }, rp: 150, need: ['autorep'], desc: '방벽 최대 체력 +25%, 장갑 +10%p' },
  fortdrive: { name: '요새 구동계 개량', tier: 3, cost: { alloy: 10, crystal: 3 }, rp: 160, need: ['plating'], desc: '요새 이동 속도 +30%, 요새 최대 체력 +15%' },
  elitebane: { name: '정예 표본 분석',   tier: 3, cost: { bio: 8, crystal: 3 }, rp: 150, need: ['medicine'], desc: '정예·브루트·수호자·보스에게 주는 모든 피해 +18%' },
  recall2:   { name: '공명 귀환 신호',   tier: 3, cost: { crystal: 6, bio: 2 }, rp: 130, need: ['cmdnet'], desc: '귀환 신호 재충전 90초 → 45초' },
  abyss:     { name: '심연 공명 해석',   tier: 4, cost: { crystal: 12, bio: 8, alloy: 6 }, rp: 240, need: ['elitebane', 'deepscan'], gate: () => S.story.flags.leap, gateText: '중앙 관측소 복구 필요', desc: 'ORPHEUS 방어기와 공명 첨탑에 주는 피해 +40%' },
};
const RS = id => !!(S && S.research && S.research.done[id]);
// ---------- 포탑 기술 (반복 연구): 지금 있는 포탑과 앞으로 지을 포탑 모두에 즉시 적용 ----------
const TECH = {
  dmg:   { name: '포탑 화력 개량',   max: 8, per: 0.08, unit: '피해',      cost: l => ({ alloy: 3 + 2 * l, crystal: 1 + l }),      rp: l => 70 + 35 * l },
  hp:    { name: '포탑 장갑 개량',   max: 8, per: 0.10, unit: '최대 체력', cost: l => ({ alloy: 4 + 2 * l, bio: 1 + l }),          rp: l => 60 + 30 * l },
  rate:  { name: '포탑 급탄 개량',   max: 6, per: 0.06, unit: '공격 속도', cost: l => ({ alloy: 3 + l, crystal: 2 + l }),         rp: l => 80 + 40 * l },
  range: { name: '포탑 조준 개량',   max: 5, per: 0.05, unit: '사거리',    cost: l => ({ crystal: 3 + 2 * l, alloy: 1 + l }),     rp: l => 80 + 40 * l },
};
const techLv = k => (S && S.research && S.research.tlv && S.research.tlv[k]) || 0;
// 연구 정의: 일반 연구 또는 'tl:종류' (다음 단계 포탑 기술)
function resDef(id) {
  if (!id) return null;
  if (id.startsWith('bp:')) return bpResDef(id.slice(3));
  if (id.startsWith('tl:')) { const k = id.slice(3), T = TECH[k]; if (!T) return null; const l = techLv(k); return { name: `${T.name} ${l + 1}단계`, tier: 0, cost: T.cost(l), rp: T.rp(l), desc: `모든 포탑(기존·신규) ${T.unit} +${Math.round(T.per * 100)}% (누적 +${Math.round(T.per * 100 * (l + 1))}%)`, tech: k }; }
  return RESEARCH[id];
}

function industryNormalize() {
  S.res = Object.assign({ alloy: 0, crystal: 0, bio: 0 }, S.res || {});
  S.research = Object.assign({ done: {}, cur: null, prog: 0 }, S.research || {});
  S.research.tlv = Object.assign({ dmg: 0, hp: 0, rate: 0, range: 0 }, S.research.tlv || {});
  if (S.research.cur && !resDef(S.research.cur) && !MAGIC_RES[S.research.cur]) { S.research.cur = null; S.research.prog = 0; }
  if (S.research.slot2 && !resDef(S.research.slot2.id) && !MAGIC_RES[S.research.slot2.id]) S.research.slot2 = null;
  if (S.story && S.story.ch >= 1) industryUnlock(true);
}
function industryUnlock(silent) {
  let n = 0; for (const k of PROD_ORDER) if (!S.unlocks[k]) { S.unlocks[k] = true; n++; }
  if (n && !silent) { logEvent('해린의 설계 자료로 생산 시설(정련소·결정 추출기·배양조·연구소) 설계도를 얻었다. [P] 로 선택.', 'good'); }
}
function resCost(id) { const R = resDef(id), disc = S.structs.some(s => s.type === 'lab' && s.mod === 'archive' && !s.wreck) ? 0.8 : 1, o = {}; for (const k in R.cost) o[k] = k === 'parts' ? R.cost[k] : Math.max(1, Math.round(R.cost[k] * disc)); return o; }
function canAfford(c) { return matOk(c); }
const resBusy = () => !!(S.research.cur || S.research.slot2);
const resFree = () => !S.research.cur || (resSlots() >= 2 && !S.research.slot2);
function researchState(id) {
  const R = resDef(id);
  if (S.research.cur === id || (S.research.slot2 && S.research.slot2.id === id)) return 'cur';
  if (R.tech) return techLv(R.tech) >= TECH[R.tech].max ? 'done' : 'open';
  if (R.bpStruct) return S.unlocks[R.bpStruct] ? 'done' : S.research.bpq && S.research.bpq[R.bpStruct] ? 'open' : 'locked';
  if (S.research.done[id]) return 'done';
  if ((R.need || []).some(n => !S.research.done[n])) return 'locked';
  if (R.gate && !R.gate()) return 'gated';
  return 'open';
}
function startResearch(id) {
  if (researchState(id) !== 'open') return;
  if (!resFree()) { notify(resSlots() >= 2 ? '연구 슬롯 2개가 모두 사용 중이다.' : '이미 진행 중인 연구가 있다 (연구소 확장 I 로 슬롯 2개).', 'warn'); return; }
  const c = resCost(id); if (!canAfford(c)) { notify('자원이 부족하다.', 'warn'); return; }
  matPay(c);
  if (!S.research.cur) { S.research.cur = id; S.research.prog = 0; S.research.paid = c; }
  else S.research.slot2 = { id, prog: 0, paid: c };
  notify(`연구 시작: ${resDef(id).name}`, 'info'); SFX.play('build'); saveGame(true);
}
const R0tech = id => id && id.startsWith('tl:');
function cancelResearch(slot) {
  const R = S.research;
  if (slot === 2) { if (!R.slot2) return; const c = R.slot2.paid || resCost(R.slot2.id), g = {}; for (const k in c) g[k] = Math.floor(c[k] * 0.75); matGive(g); R.slot2 = null; }
  else {
    const id = R.cur; if (!id) return;
    const c = R.paid || resCost(id), g = {}; for (const k in c) g[k] = Math.floor(c[k] * 0.75); matGive(g);
    R.cur = null; R.prog = 0; R.paid = null;
    if (R.slot2) { R.cur = R.slot2.id; R.prog = R.slot2.prog; R.paid = R.slot2.paid; R.slot2 = null; }
  }
  notify('연구를 취소했다 (자원 75% 반환).', 'info'); saveGame(true);
}
// 연구 속도: 연구소(등급·특화) × 연구원. id 를 주면 그 분야를 전공으로 둔 연구소의 장비 보너스를 더한다.
function researchRate(id) {
  let base = 0; const fld = id ? (resDef(id) || {}).field || (id.startsWith('tl:') ? 'defense' : null) : null, fb = RS('lab3') ? 1.4 : 1.25;
  for (const s of S.structs) if (s.type === 'lab' && !s.wreck && s._pw && !s.temp) base += (1 + 0.3 * (s.lv - 1)) * (s.mod === 'focus' ? 1.4 : 1) * (fld && s.field === fld ? fb : 1);
  if (!base) return 0;
  let crew = 0; for (const r of S.colony.residents) if (r.job === 'researcher' && r._atLab) crew += skillMul(r);
  return base * (1 + (RS('lab3') ? 0.675 : 0.45) * crew) * (regPicked('zeroobs', 'A') ? 1.05 : 1);
}
function finishResearch(id, slot) {
  const D = resDef(id);
  if (D.tech) S.research.tlv[D.tech]++;
  else if (D.bpStruct) { S.unlocks[D.bpStruct] = true; delete S.research.bpq[D.bpStruct]; if (typeof buildHud === 'function') buildHud(); }
  else S.research.done[id] = true;
  if (slot === 2) S.research.slot2 = null;
  else { S.research.cur = null; S.research.prog = 0; S.research.paid = null; if (S.research.slot2) { const q = S.research.slot2; S.research.cur = q.id; S.research.prog = q.prog; S.research.paid = q.paid; S.research.slot2 = null; } }
  if (!D.tech && !D.bpStruct) researchUnlockFx(id);
  refreshStats(); G.pwT = 0;
  if (id === 'medicine') S.player.hp = Math.min(G.ps.maxhp, S.player.hp + 25);
  logEvent(`연구 완료: ${D.name} — ${D.desc}`, 'good');
  if (typeof radio === 'function') radio('lumen', `연구 「${D.name}」 완료. ${D.tech || /frame|lab[23]/.test(id) ? '모든 시설에 즉시 적용했습니다 — 새로 짓는 시설도 같은 성능으로 나옵니다.' : D.bp ? '설계를 등록했습니다 — 제작 시설에서 바로 만들 수 있습니다.' : '적용했습니다.'}`);
  if (G.researchOpen) renderResearch();
  SFX.play('level'); saveGame(true);
}

// ---------- 생산 갱신 ----------
function prodPowered(s) { return s._pw && !s.wreck && !s.offline && !s.off; }
function bioMul(s) { const b = SECTORS[sectorAt(s.x, s.y)].biome; return b === 'abyss' ? 2 : b === 'snow' ? 1.4 : b === 'city' ? 1 : 0.7; }
function addRes(k, v, x, y) {
  S.res[k] = (S.res[k] || 0) + v; S.stats.made = S.stats.made || {}; S.stats.made[k] = (S.stats.made[k] || 0) + v;
  if (x !== undefined) addText(x, y - 30, `+${v % 1 ? v.toFixed(1) : v} ${RES[k].name}`, RES[k].col, 0.8);
}
STRUCT_FN.refinery = function (s, dt, d, rate) {
  s._work = false; if (!prodPowered(s)) return;
  const need = s.mod === 'eff' ? 3 : 5; if (S.scrap < 60 + need) return;
  s._work = true;
  s.pt = (s.pt || 0) + dt * (s.mod === 'bulk' ? 1.6 : 1) * (RS('refine2') ? 1.5 : 1) * (1 + 0.25 * (s.lv - 1)) * perkProd('alloy');
  if (s.pt >= 12) { s.pt = 0; S.scrap -= need; addRes('alloy', 1, s.x, s.y); addFx('smoke', s.x + 8, s.y - 22, 10, 'rgba(120,110,100,0.5)'); }
};
STRUCT_FN.extractor = function (s, dt, d, rate) {
  s._work = false; if (!prodPowered(s)) return; s._work = true;
  if (s.mod === 'sonar' && !s._sonar) { s._sonar = true; revealCircle(s.x, s.y, 1100); }
  s.pt = (s.pt || 0) + dt * (1 + 0.25 * (s.lv - 1)) * perkProd('crystal');
  if (s.pt >= 20) { s.pt = 0; s.acc = (s.acc || 0) + bioMul(s) * (s.mod === 'deep' ? 1.5 : s.mod === 'sonar' ? 1.15 : 1) * (RS('harvest') ? 1.5 : 1); const n = Math.floor(s.acc); if (n > 0) { s.acc -= n; addRes('crystal', n, s.x, s.y); } }
};
STRUCT_FN.vat = function (s, dt, d, rate) {
  s._work = false; if (!prodPowered(s)) return; s._work = true;
  if (s.mod === 'cult') { s.pt = (s.pt || 0) + dt * perkProd('bio'); if (s.pt >= 30) { s.pt = 0; addRes('bio', 1, s.x, s.y); } }
};
STRUCT_FN.lab = function (s, dt) { s._work = prodPowered(s) && resBusy(); };
function industryOnKill(e) {
  if (G.dg) return;
  const v = isBossE(e) || e.type === 'core' ? 8 : e.type === 'nest' ? 3 : e.elite ? 2 : Math.random() < 0.15 ? 1 : 0;
  if (!v) return;
  for (const s of S.structs) {
    if (s.type !== 'vat' || !prodPowered(s)) continue;
    const R = STRUCTS.vat.range * (s.mod === 'wide' ? 1.5 : 1) * (1 + 0.15 * (s.lv - 1));
    if (d2(s.x, s.y, e.x, e.y) > R * R) continue;
    const amt = v * (RS('harvest') ? 1.5 : 1) * perkProd('bio');
    s.acc = (s.acc || 0) + amt; const n = Math.floor(s.acc); if (n > 0) { s.acc -= n; addRes('bio', n, s.x, s.y); }
    G.bolts.push({ pts: [[e.x, e.y], [s.x, s.y - 16]], t: 0.16, col: '#9be15d' });
    return;
  }
}
function updateIndustry(dt) {
  const R = S.research;
  if (R.slot2) { const rate = researchRate(R.slot2.id); if (rate > 0) { R.slot2.prog += rate * dt; if (R.slot2.prog >= resDef(R.slot2.id).rp) finishResearch(R.slot2.id, 2); } }
  if (R.cur) { const rate = researchRate(R.cur); G.resRate = rate; if (rate > 0) { R.prog += rate * dt; if (R.prog >= resDef(R.cur).rp) finishResearch(R.cur); } }
  else G.resRate = researchRate();
  if (RS('autorep')) for (const s of S.structs) if (!s.wreck) { const m = structMaxHp(s); if (s.hp < m) s.hp = Math.min(m, s.hp + m * 0.005 * dt); }
}
// 연구 효과: 능력치
function applyResearchStats(ps) {
  if (RS('ammo')) ps.sdmg *= 1.12;
  ps.sdmg *= 1 + TECH.dmg.per * techLv('dmg'); ps.shp *= 1 + TECH.hp.per * techLv('hp');
  ps.srate = 1 + TECH.rate.per * techLv('rate'); ps.srange = 1 + TECH.range.per * techLv('range');
  if (RS('plating')) ps.shp *= 1.2;
  if (RS('medicine')) ps.maxhp += 25;
  if (RS('weaponlab')) ps.dmg *= 1.15;
  if (RS('cmdnet')) { ps.beaconR *= 1.2; ps.beaconB += 0.1; }
  if (PK('isles')) ps.beaconR *= 1.12;
}

// ---------- 연구 화면 ----------
function openResearch() { G.researchOpen = true; renderResearch(); $('research').classList.add('show'); }
function closeResearch() { G.researchOpen = false; $('research').classList.remove('show'); }
function costHtml(c) { return Object.keys(c).map(k => `<span class="rc ${matHave(k) >= c[k] ? '' : 'no'}" style="--c:${MAT_COL[k]}">${MAT_NAME[k]} ${c[k]}</span>`).join(''); }
function fieldStats(f) {
  let done = 0, all = 0, open = 0;
  for (const id in RESEARCH) if (RESEARCH[id].field === f) { all++; const st = researchState(id); if (st === 'done') done++; else if (st === 'open') open++; }
  if (f === 'defense') for (const k in TECH) { all += 1; if (techLv(k) >= TECH[k].max) done++; }
  return { done, all, open };
}
function curBlock(id, prog, slot) {
  const X = resDef(id), rate = researchRate(id), left = rate > 0 ? Math.ceil((X.rp - prog) / rate) + '초' : '정지';
  return `<div class="rcur"><b>${slot === 2 ? '슬롯 2 · ' : ''}${X.name}</b> <small>${X.desc}</small><div class="bar"><i style="width:${prog / X.rp * 100}%;background:linear-gradient(90deg,#7a4ad0,#c27aff)"></i><span>${Math.floor(prog)} / ${X.rp} · ${rate.toFixed(2)}/초 · ${left}</span></div><button class="btn sm" data-cancel="${slot}">연구 취소 (75% 반환)</button></div>`;
}
function renderResearch() {
  const R = S.research, rate = researchRate(), tab = G.resTab || 'combat';
  const labs = S.structs.filter(s => s.type === 'lab' && !s.wreck), crew = S.colony.residents.filter(r => r.job === 'researcher').length;
  let h = `<div class="resbar">${RES_ORDER.map(k => `<span style="--c:${RES[k].col}" title="${RES[k].desc}"><b>${Math.floor(S.res[k])}</b> ${RES[k].name}</span>`).join('')}<span style="--c:#ffb347" title="보스·던전·군락에서 얻는다"><b>${S.parts || 0}</b> 고대 부품</span></div>`;
  h += `<div class="labstate">연구소 <b>${labGrade()}단계</b> · 슬롯 ${(R.cur ? 1 : 0) + (R.slot2 ? 1 : 0)}/${resSlots()} · 기본 속도 <b>${rate.toFixed(2)}/초</b> — 연구소 ${labs.length}개${labs.some(s => s.field) ? ' (전공: ' + labs.filter(s => s.field).map(s => LAB_FIELDS[s.field].name).join(', ') + ')' : ''} · 연구원 ${crew}명 · 완료 ${researchDoneCount()}${!labs.length ? ' · <b style="color:var(--bad)">연구소를 지어야 연구가 진행된다 ([P] 생산 시설)</b>' : rate === 0 ? ' · <b style="color:var(--bad)">연구소에 동력이 없다</b>' : ''}</div>`;
  if (R.cur) h += curBlock(R.cur, R.prog, 1);
  if (R.slot2) h += curBlock(R.slot2.id, R.slot2.prog, 2);
  h += `<div class="rtabs">${FIELD_ORDER.map(f => { const F = LAB_FIELDS[f], st = fieldStats(f); return `<button class="rtab ${f === tab ? 'on' : ''}" data-tab="${f}" style="--c:${F.col}"><b>${F.name}</b><small>${st.done}/${st.all}${st.open ? ` · 가능 ${st.open}` : ''}</small></button>`; }).join('')}<button class="rtab ${tab === 'perk' ? 'on' : ''}" data-tab="perk" style="--c:#ffb36a"><b>지역 특전</b><small>${Object.keys(perkSt().got).length}/16 · 장착 ${perkSt().eq.length}/${perkSlots()}</small></button></div>`;
  if (tab === 'perk') { $('rbody').innerHTML = h + perkHtml(); regResBind(); return; }
  const busy = !resFree();
  // 등록한 시설 도면 (모든 탭 위에 표시)
  const bq = bpQueue();
  h += `<h4>도면 해석 <small>파밍한 시설 도면을 본진·연구소에서 등록 → 여기서 연구하면 건설 가능</small></h4>`;
  if (bq.length) { h += '<div class="rgrid">'; for (const t of bq) { const id = 'bp:' + t, X = resDef(id), st = researchState(id), c = resCost(id), aff = canAfford(c);
      h += `<button class="rnode ${st} bpn" data-r="${id}" ${st !== 'open' || busy || !aff ? 'disabled' : ''}><b>${X.name}</b><em>${X.desc}</em>${st === 'cur' ? '<i>진행 중</i>' : `<i class="av">${aff ? '연구 가능' : '재료 대기'}</i><span class="rcs">${costHtml(c)} <span class="rc" style="--c:#ffd36a">${X.rp}</span></span>`}</button>`; } h += '</div>'; }
  else h += `<p class="dsc">등록된 도면이 없다. 건물(군수고·연구소·발전소·벙커 등)을 수색하면 포탑 도면을 찾을 수 있다.</p>`;
  h += `<p class="dsc">${LAB_FIELDS[tab].desc}</p>`;
  if (tab === 'defense') {
    h += `<h4>포탑 기술 <small>반복 연구 — 지금 있는 포탑과 앞으로 지을 모든 포탑에 바로 적용</small></h4><div class="rgrid">`;
    for (const k in TECH) {
      const T = TECH[k], l = techLv(k), id = 'tl:' + k, st = researchState(id), X = resDef(id), c = resCost(id);
      h += `<button class="rnode ${st}" data-r="${id}" ${st !== 'open' || busy || !canAfford(c) ? 'disabled' : ''}><b>${T.name} <small>${l}/${T.max}</small></b><em>현재 ${T.unit} +${Math.round(T.per * 100 * l)}%${l < T.max ? ` → +${Math.round(T.per * 100 * (l + 1))}%` : ''}</em>${st === 'done' ? '<i>최대</i>' : st === 'cur' ? '<i>진행 중</i>' : `<span class="rcs">${costHtml(c)} <span class="rc" style="--c:#ffd36a">${X.rp}</span></span>`}</button>`;
    }
    h += '</div>';
  }
  for (let t = 1; t <= 4; t++) {
    const ids = Object.keys(RESEARCH).filter(id => RESEARCH[id].field === tab && RESEARCH[id].tier === t); if (!ids.length) continue;
    h += `<h4>${['', '1단계 · 기초', '2단계 · 응용', '3단계 · 고급', '4단계 · 심연'][t]}</h4><div class="rgrid">`;
    for (const id of ids) {
      const X = RESEARCH[id], st = researchState(id), c = resCost(id), aff = canAfford(c);
      const why = st === 'locked' ? '선행: ' + X.need.filter(n => !R.done[n]).map(n => RESEARCH[n].name).join(', ') : st === 'gated' ? '조건: ' + X.gateText : st === 'open' && !aff ? '재료 부족' : '';
      const lab = st === 'done' ? '<i>완료</i>' : st === 'cur' ? '<i>진행 중</i>' : st === 'open' ? `<i class="av">${aff ? '연구 가능' : '재료 대기'}</i>` : `<i class="lk">${st === 'gated' ? '조건 미충족' : '잠김'}</i>`;
      h += `<button class="rnode ${st}" data-r="${id}" ${st !== 'open' || busy || !aff ? 'disabled' : ''}><b>${X.name}</b><em>${X.desc}</em>${lab}${st !== 'done' && st !== 'cur' ? `<span class="rcs">${costHtml(c)} <span class="rc" style="--c:#ffd36a">${X.rp}</span></span>` : ''}${why ? `<small>${why}</small>` : ''}</button>`;
    }
    h += '</div>';
  }
  if (tab === 'combat' && S.growthRec && (S.growthRec.lv > 1)) {
    const g = S.growthRec, pv = Object.keys(g.passives).filter(k => g.passives[k]).map(k => `${PASSIVES[k].name} ${g.passives[k]}`).join(' · ');
    h += `<h4>이관된 이전 성장 기록 <small>레벨 ${g.lv} 시절의 효과 — 같은 계열 연구와는 큰 쪽만 적용</small></h4><p class="dsc">${pv || '패시브 없음'}${g.weapons.some(w => w.lv > 1 && WEAPONS[w.id]) ? ' · 무기 숙련 하한: ' + g.weapons.filter(w => w.lv > 1 && WEAPONS[w.id]).map(w => `${WEAPONS[w.id].name} Lv${w.lv}`).join(', ') : ''}</p>`;
  }
  $('rbody').innerHTML = h;
  $('rbody').querySelectorAll('[data-r]').forEach(b => b.onclick = () => { startResearch(b.dataset.r); renderResearch(); });
  $('rbody').querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { G.resTab = b.dataset.tab; renderResearch(); });
  $('rbody').querySelectorAll('[data-cancel]').forEach(b => b.onclick = () => { cancelResearch(+b.dataset.cancel); renderResearch(); });
}

function regResBind() { const q = (s, f) => $('rbody').querySelectorAll(s).forEach(f); q('[data-tab]', b => b.onclick = () => { G.resTab = b.dataset.tab; renderResearch(); }); q('[data-cancel]', b => b.onclick = () => { cancelResearch(+b.dataset.cancel); renderResearch(); }); q('[data-perk]', b => b.onclick = () => { perkToggle(b.dataset.perk); renderResearch(); }); }
// ---------- 생산 시설 스프라이트 ----------
function buildProdSprites() {
  const plate = (g, r) => { g.fillStyle = 'rgba(0,0,0,0.4)'; g.beginPath(); g.roundRect(-r + 2, -r + 4, r * 2, r * 2, 6); g.fill(); g.fillStyle = lg(g, -r, -r, r, r, [[0, '#5a5048'], [1, '#2a2420']]); g.beginPath(); g.roundRect(-r, -r, r * 2, r * 2, 6); g.fill(); g.strokeStyle = '#121010'; g.lineWidth = 2; g.stroke(); for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) rivet(g, x * (r - 4), y * (r - 4), 1.6); };
  SPR.p_refinery = mk(64, 70, (g) => { g.translate(32, 38); plate(g, 24);
    g.fillStyle = lg(g, -16, -10, 16, 10, [[0, '#8a6a3a'], [1, '#3a2812']]); g.beginPath(); g.roundRect(-17, -12, 22, 24, 4); g.fill(); g.strokeStyle = '#1a1008'; g.lineWidth = 1.5; g.stroke();
    g.fillStyle = rg(g, -6, 0, 0, 9, [[0, '#fff2b0'], [0.4, '#ff8a2a'], [1, '#5a1a04']]); g.beginPath(); g.roundRect(-12, -6, 12, 12, 3); g.fill();
    g.fillStyle = lg(g, 8, -24, 16, -24, [[0, '#6a6e72'], [1, '#2a2c2e']]); g.fillRect(8, -28, 9, 30); g.strokeStyle = '#111'; g.lineWidth = 1.2; g.strokeRect(8, -28, 9, 30); g.fillStyle = '#c8913a'; g.fillRect(7, -20, 11, 3);
    g.fillStyle = '#b8c4cc'; for (let i = 0; i < 3; i++) { g.fillRect(-15 + i * 7, 14, 6, 4); g.strokeStyle = '#333'; g.strokeRect(-15 + i * 7, 14, 6, 4); } });
  SPR.p_extractor = mk(64, 76, (g) => { g.translate(32, 44); plate(g, 22);
    g.strokeStyle = '#4a4a4e'; g.lineWidth = 3.5; g.beginPath(); g.moveTo(-16, 16); g.lineTo(0, -30); g.lineTo(16, 16); g.moveTo(-10, 0); g.lineTo(10, 0); g.stroke();
    g.strokeStyle = '#c8913a'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(-16, 16); g.lineTo(0, -30); g.lineTo(16, 16); g.stroke();
    g.fillStyle = '#2a2420'; g.beginPath(); g.arc(0, 6, 9, 0, TAU); g.fill(); g.strokeStyle = '#111'; g.lineWidth = 1.5; g.stroke();
    for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + 0.4; g.fillStyle = lg(g, 0, 0, 6, 6, [[0, '#e8c0ff'], [1, '#6a2aa8']]); poly(g, [[Math.cos(a) * 3, 6 + Math.sin(a) * 3], [Math.cos(a) * 10, 6 + Math.sin(a) * 10 - 6], [Math.cos(a + 0.5) * 8, 6 + Math.sin(a + 0.5) * 8]]); g.fill(); }
    g.fillStyle = '#c27aff'; g.beginPath(); g.arc(0, -30, 3.5, 0, TAU); g.fill(); });
  SPR.p_vat = mk(64, 66, (g) => { g.translate(32, 34); plate(g, 22);
    g.fillStyle = lg(g, -16, -16, 16, 16, [[0, '#7a8288'], [1, '#2a2e32']]); g.beginPath(); g.arc(0, 0, 17, 0, TAU); g.fill(); g.strokeStyle = '#111'; g.lineWidth = 2; g.stroke();
    g.fillStyle = rg(g, -3, -3, 1, 13, [[0, 'rgba(220,255,160,0.95)'], [0.5, 'rgba(120,200,60,0.9)'], [1, 'rgba(30,70,10,0.95)']]); g.beginPath(); g.arc(0, 0, 13, 0, TAU); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.5)'; for (const [x, y, r] of [[-4, -3, 2], [3, 2, 1.5], [-1, 5, 1.2], [5, -5, 1]]) { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
    g.strokeStyle = '#c8913a'; g.lineWidth = 2; g.beginPath(); g.arc(0, 0, 15, 0, TAU); g.stroke();
    for (let i = 0; i < 3; i++) { const a = i / 3 * TAU - 0.5; g.strokeStyle = '#4a4e52'; g.lineWidth = 3; g.beginPath(); g.moveTo(Math.cos(a) * 17, Math.sin(a) * 17); g.lineTo(Math.cos(a) * 23, Math.sin(a) * 23); g.stroke(); } });
  SPR.p_lab = mk(66, 72, (g) => { g.translate(33, 40); plate(g, 25);
    g.fillStyle = lg(g, -18, -18, 18, 18, [[0, '#4a4268'], [1, '#1e1830']]); g.beginPath(); g.roundRect(-18, -14, 36, 28, 4); g.fill(); g.strokeStyle = '#0c0812'; g.lineWidth = 1.5; g.stroke();
    g.fillStyle = '#c8d8e4'; g.beginPath(); g.arc(-4, -10, 12, Math.PI, 0); g.closePath(); g.fill(); g.strokeStyle = '#34424e'; g.lineWidth = 1.5; g.stroke();
    g.strokeStyle = '#7fe0ff'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(-4, -10); g.lineTo(6, -24); g.stroke(); g.fillStyle = '#7fe0ff'; g.beginPath(); g.arc(6, -24, 2.2, 0, TAU); g.fill();
    g.fillStyle = '#132a33'; g.fillRect(4, -4, 11, 8); g.fillStyle = '#c27aff'; g.fillRect(5.5, -2.5, 8, 1.6); g.fillRect(5.5, 0.5, 5, 1.6);
    g.fillStyle = '#c8913a'; g.fillRect(-16, 8, 10, 3); });
}
// 아이콘 조회용 별칭 (iconCanvas 는 SPR[kind] 를 찾는다)
function prodIconAlias() { for (const k of PROD_ORDER) SPR[k] = SPR['p_' + k]; }
