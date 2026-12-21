'use strict';
// ============================================================
// 제작 · 개조 — 작업 시설 4종 (무기 제작소 · 장비 개조대 · 부품 조립 공장 · 탄약 공장)
// 재료: 고철 · 합금 · 공명 결정 · 생체 시료 · 고대 부품(S.parts)
// 설계도로 등록한 제작법만 제작 가능. 제작품은 본진 보관함으로. 수리 · 분해 · 개조 · 모듈 장착.
// 시설 구조 등급은 연구로 오르고(개별 레벨업 없음), 특화 개조에 재료 소모, 구조 Lv3 시설에 포탑 모듈 장착.
// ============================================================
Object.assign(STRUCTS, {
  workshop: { name: '무기 제작소', cat: 'prod', cost: 110, hp: 360, r: 24, slot: false, energy: 2,
    role: '무기 · 방어구 · 배낭 제작', desc: '등록한 설계도로 무기·방어구·배낭을 제작한다(동력 필요, 시간 소요). 제작품은 본진 보관함으로 간다. 장비 분해·수리도 가능.',
    mods: [{ id: 'fast', name: '고속 공정형', desc: '제작 시간 -40%' }, { id: 'thrift', name: '절약 공정형', desc: '제작 재료 -25%' }] },
  modbench: { name: '장비 개조대', cat: 'prod', cost: 100, hp: 320, r: 22, slot: false, energy: 1,
    role: '무기 개조 · 모듈 · 수리', desc: '무기의 개조(전문화)를 바꾸고 장비 모듈을 제작·장착한다. 이 근처에서는 수리비가 절반.',
    mods: [{ id: 'precise', name: '정밀 개조형', desc: '개조 비용 -30%' }, { id: 'module', name: '모듈 특화형', desc: '모듈 제작 재료 -30%' }] },
  assembler: { name: '부품 조립 공장', cat: 'prod', cost: 130, hp: 380, r: 24, slot: false, energy: 2,
    role: '소모품 자동 생산 · 포탑 모듈', desc: '선택한 회복품·투척물을 계속 자동 생산한다(재료 소모). 고대 부품으로 포탑 모듈을 조립한다.',
    mods: [{ id: 'line', name: '생산 라인형', desc: '자동 생산 속도 +60%' }, { id: 'rare', name: '정밀 조립형', desc: '포탑 모듈 조립에 고대 부품 대신 공명 결정 6' }] },
  ammofab: { name: '탄약 공장', cat: 'prod', cost: 90, hp: 320, r: 22, slot: false, energy: 2,
    role: '탄약 자동 생산', desc: '선택한 탄약을 계속 생산해 탄약고에 채운다 — 보통탄(소구경 · 대구경 · 12게이지 · 특수 화기탄)과 가진 총 구경의 특수 탄종(철갑 · 확장 · 아음속 · 슬러그).',
    mods: [{ id: 'bulk', name: '대량 생산형', desc: '생산량 +50%' }, { id: 'eff', name: '절약형', desc: '재료 -40%' }] },
});
const CRAFT_ORDER = ['workshop', 'modbench', 'assembler', 'ammofab'];
PROD_ORDER.push(...CRAFT_ORDER);
Object.assign(KEY_LABEL, { workshop: 'P', modbench: 'P', assembler: 'P', ammofab: 'P' });

// ---------- 재료 ----------
const MAT_NAME = { scrap: '고철', alloy: '합금', crystal: '공명 결정', bio: '생체 시료', parts: '고대 부품', ess: '마력 정수' };
const MAT_COL = { scrap: '#ffd36a', alloy: '#b8c4cc', crystal: '#c27aff', bio: '#9be15d', parts: '#ffb347', ess: '#ff7ad9' };
function matHave(k) { return k === 'scrap' ? S.scrap : k === 'parts' ? (S.parts || 0) : (S.res[k] || 0); }
function matOk(c) { for (const k in c) if (matHave(k) < c[k]) return false; return true; }
function matPay(c) { for (const k in c) { if (k === 'scrap') S.scrap -= c[k]; else if (k === 'parts') S.parts -= c[k]; else S.res[k] -= c[k]; } }
function matGive(c) { for (const k in c) { if (k === 'scrap') S.scrap += c[k]; else if (k === 'parts') S.parts = (S.parts || 0) + c[k]; else S.res[k] = (S.res[k] || 0) + c[k]; } }
function matScale(c, m) { const o = {}; for (const k in c) o[k] = Math.max(1, Math.round(c[k] * m)); return o; }
function matHtml(c) { return Object.keys(c).map(k => `<span class="rc ${matHave(k) >= c[k] ? '' : 'no'}" style="--c:${MAT_COL[k]}">${MAT_NAME[k]} ${c[k]}</span>`).join(''); }

// ---------- 제작법 ----------
// 무기 제작소: 설계도 등록 필요. 제작품은 '개량' 등급 고정 · 랜덤 옵션 없음(안정적 성능)
function recipeCost(tg) {
  const [k, id] = tg.split(':');
  if (k === 'wpn') {
    if (GUN[id]) { const a = GUN[id].ammo; return a === 'heavy' ? { scrap: 80, alloy: 8 } : a === 'special' ? { scrap: 70, alloy: 6, crystal: 4 } : { scrap: 60, alloy: 4 }; }
    return forgeCost(id);
  }
  if (k === 'arm') return id === 'adaptive' ? { scrap: 90, alloy: 8, crystal: 6, parts: 1 } : ['reso', 'insul'].includes(id) ? { scrap: 60, alloy: 4, crystal: 4 } : ['biohaz', 'medic'].includes(id) ? { scrap: 60, alloy: 3, bio: 5 } : { scrap: 60, alloy: 6 };
  if (k === 'pack') return id === 'pack3' ? { alloy: 8, crystal: 8, parts: 1 } : id === 'pack2' ? { alloy: 6, bio: 6 } : { scrap: 60, bio: 3 };
  if (k === 'mod') return id === 'm_leech' ? { alloy: 3, crystal: 3, bio: 3 } : { alloy: 4, crystal: 4 };
  return null;
}
const CONSUMABLE = {
  'med:medkit': { c: { scrap: 10, bio: 1 }, n: 2 }, 'med:medkit2': { c: { bio: 3, scrap: 10 }, n: 1 }, 'med:bandage': { c: { scrap: 8 }, n: 3 },
  'med:stim': { c: { bio: 2 }, n: 2 }, 'med:ampoule': { c: { bio: 3, crystal: 1 }, n: 1 }, 'med:battery': { c: { crystal: 2, alloy: 1 }, n: 1 },
  'med:antidote': { c: { bio: 2 }, n: 2 }, 'med:revive': { c: { bio: 4, crystal: 2 }, n: 1 },
  'thr:frag': { c: { scrap: 15, alloy: 1 }, n: 2 }, 'thr:molotov': { c: { scrap: 10, bio: 1 }, n: 2 }, 'thr:ice': { c: { crystal: 2 }, n: 2 },
  'thr:shock': { c: { crystal: 2, alloy: 1 }, n: 2 }, 'thr:acid': { c: { bio: 2 }, n: 2 }, 'thr:emp': { c: { crystal: 3, alloy: 1 }, n: 1 },
  'thr:flare': { c: { scrap: 10 }, n: 2 }, 'thr:sticky': { c: { alloy: 2, scrap: 15 }, n: 1 }, 'thr:smoke': { c: { scrap: 12 }, n: 2 }, 'thr:grav': { c: { crystal: 4 }, n: 1 },
};
const AMMO_RECIPE = { light: { c: { scrap: 4 }, n: 30, t: 10 }, shell: { c: { scrap: 4 }, n: 12, t: 10 }, heavy: { c: { scrap: 4, alloy: 1 }, n: 20, t: 12 }, special: { c: { scrap: 3, alloy: 1 }, n: 4, t: 15 } };
// 탄약 공장 레시피: 보통탄(보유량 4종) + 특수 탄종 'x:구경:탄종' (구경마다 따로 보유)
function ammoRecipe(type) {
  if (AMMO_RECIPE[type]) return AMMO_RECIPE[type];
  if (type && type.startsWith('x:')) { const [, c, l] = type.split(':'); if (typeof FA_CAL !== 'undefined' && FA_CAL[c] && FA_LOAD_COST[l]) return { c: FA_LOAD_COST[l], n: FA_LOAD_PACK[l], t: 14 }; }
  return null;
}
const TMOD_COST = { alloy: 5, crystal: 3, parts: 1 };
function craftTime(tg) { const [k, id] = tg.split(':'); return k === 'wpn' && AUTO[id] ? FORGE_T : k === 'wpn' || k === 'arm' ? 24 : k === 'pack' ? 18 : 12; }
// ---------- 공명 단조 (마법 장비) ----------
// 마법 장비는 떨어지지도 팔지도 않는다. 설계도를 등록하고, 연구 「공명 단조술」을 마친 무기 제작소에서
// 마력 정수 + 고급 재료로만 단조한다. 단조품은 프로토타입 등급 · 랜덤 옵션 3개 · 피해 ×1.5
const FORGE_T = 75, FORGE_DMG = 1.5;
const FORGE_EXTRA = { bolt: { alloy: 6 }, fire: { alloy: 6, bio: 2 }, ice: { crystal: 4, alloy: 2 }, poison: { bio: 8 }, abyss: { crystal: 4, ess: 2 }, phys: { alloy: 8 } };
function forgeCost(id) {
  const c = { scrap: 120, crystal: 12, parts: 2, ess: 6 }, x = FORGE_EXTRA[AUTO[id].elem] || {};
  for (const k in x) c[k] = (c[k] || 0) + x[k];
  return c;
}
const forgeReady = () => RS('w_arcforge');
// 마력 정수 획득 (보스 · 정예 · 던전 · 보안 구역 · 중복 마법 설계도)
function giveEss(n, x, y, why) {
  if (!n) return; S.res.ess = (S.res.ess || 0) + n;
  if (x !== undefined) addText(x, y - 40, `마력 정수 +${n}`, '#ff7ad9', 1.3);
  if (why) logEvent(`마력 정수 +${n} — ${why}`, 'good');
}
const craftKnown = tg => !!S.bpReg[tg];

// ---------- 작업 시설 갱신 ----------
function craftNormalize() {
  for (const s of S.structs) if (CRAFT_ORDER.includes(s.type)) { s.q = s.q || []; }
  if (S.story && (S.story.ch >= 1 || (S.story.flags && S.story.flags.baseOk))) for (const k of ['workshop', 'ammofab']) S.unlocks[k] = true;
}
function craftOut(it) { if (!bagAdd(it, true)) bagAdd(it); }
STRUCT_FN.workshop = function (s, dt) {
  s.q = s.q || []; s._work = false; s._prog = -1; if (!prodPowered(s) || !s.q.length) return;
  const j = s.q[0]; s._work = true; j.p = (j.p || 0) + dt * (s.mod === 'fast' ? 1 / 0.6 : 1) * (1 + 0.25 * (s.lv - 1)); s._prog = j.p / j.t;
  if (Math.random() < dt * 3) addFx('spark', s.x + rand(-12, 12), s.y - 10, 4, '#ffd27a');
  if (j.p >= j.t) { s.q.shift(); const [k, id] = j.tg.split(':'); const forged = k === 'wpn' && AUTO[id], it = forged ? newItem(k, id, 4, { raw: false, src: '공명 단조', forge: true }) : newItem(k, id, 1, { noAff: true, raw: false, src: '무기 제작소' }); if (forged) { it.forge = true; SFX.play('level'); addFx('ring', s.x, s.y, 70, '#ff7ad9'); } if (k === 'wpn' && GUN[id]) it.mag = 0; craftOut(it); logEvent(`제작 완료: ${itemName(it)} → 본진 보관함`, 'good'); SFX.play('level'); }
};
STRUCT_FN.modbench = function (s) { s._work = prodPowered(s) && G.craftOpen && G.craftSt === s; s._prog = -1; };
STRUCT_FN.assembler = function (s, dt) {
  s.q = s.q || []; s._work = false; s._prog = -1; if (!prodPowered(s)) return;
  // 포탑 모듈 조립 대기열이 우선
  if (s.q.length) { const j = s.q[0]; s._work = true; j.p = (j.p || 0) + dt; s._prog = j.p / j.t; if (j.p >= j.t) { s.q.shift(); craftOut(newItem('tmod', j.id, 2, { raw: false, src: '부품 조립 공장' })); logEvent(`조립 완료: ${TMODS[j.id].name} → 본진 보관함`, 'good'); SFX.play('level'); } return; }
  const R = s.auto && CONSUMABLE[s.auto]; if (!R) return;
  if (!matOk(R.c)) { s._starve = true; return; } s._starve = false;
  s._work = true; s.pt = (s.pt || 0) + dt * (s.mod === 'line' ? 1.6 : 1) * (1 + 0.25 * (s.lv - 1)); const T = 14; s._prog = s.pt / T;
  if (s.pt >= T) { s.pt = 0; matPay(R.c); const [k, id] = s.auto.split(':'); craftOut(newItem(k, id, 0, { n: R.n, raw: false, src: '부품 조립 공장' })); addText(s.x, s.y - 34, `+${R.n} ${(k === 'med' ? MEDS : THROWS)[id].name}`, '#9be15d', 0.8); }
};
STRUCT_FN.ammofab = function (s, dt) {
  s._work = false; s._prog = -1; if (!prodPowered(s)) return;
  const type = s.ammo || 'light', R = ammoRecipe(type); if (!R) { s.ammo = 'light'; return; } const c = matScale(R.c, s.mod === 'eff' ? 0.6 : 1);
  if (!matOk(c) || S.scrap < 40 + (c.scrap || 0)) { s._starve = true; return; } s._starve = false;
  s._work = true; s.pt = (s.pt || 0) + dt * (1 + 0.25 * (s.lv - 1)); s._prog = s.pt / R.t;
  if (s.pt >= R.t) { s.pt = 0; matPay(c); const n = Math.round(R.n * (s.mod === 'bulk' ? 1.5 : 1) * (RS('w_ammo') && (type === 'heavy' || type === 'special' || type.startsWith('x:')) ? 1.5 : 1)); ammoGain(type, n); addText(s.x, s.y - 34, `+${n} ${ammoLabel(type).name}`, ammoLabel(type).col, 0.8); refreshAmmoHud(); }
};
function craftQueue(s, tg) {
  const cost = matScale(recipeCost(tg), s.mod === 'thrift' ? 0.75 : 1);
  if (!craftKnown(tg)) return notify('등록되지 않은 설계도다.', 'warn');
  if (tg.startsWith('wpn:') && AUTO[tg.slice(4)] && !forgeReady()) return notify('마법 장비는 연구 「공명 단조술」(무기 공학)을 마쳐야 단조할 수 있다.', 'warn');
  if (s.q.length >= 4) return notify('제작 대기열이 가득 찼다 (4).', 'warn');
  if (!matOk(cost)) return notify('재료가 부족하다.', 'warn');
  matPay(cost); s.q.push({ tg, t: craftTime(tg), p: 0 }); SFX.play('build'); notify(`제작 시작: ${bpName(tg)}`, 'info'); saveGame(true);
}
function craftConsumableNow(s, tg) {
  const R = CONSUMABLE[tg]; if (!craftKnown(tg)) return notify('등록되지 않은 설계도다.', 'warn'); if (!matOk(R.c)) return notify('재료가 부족하다.', 'warn');
  matPay(R.c); const [k, id] = tg.split(':'); craftOut(newItem(k, id, 0, { n: R.n, raw: false, src: '즉석 제작' })); SFX.play('build'); notify(`제작: ${bpName(tg)} ×${R.n} → 본진 보관함`, 'good');
}

// ---------- 장비 개조 · 모듈 · 수리 · 분해 ----------
function nearStation(type, r) { const P = S.player; if ((type === 'workshop' || type === 'modbench') && typeof cabBench === 'function' && cabBench()) return cabBench(); return S.structs.find(s => s.type === type && !s.wreck && d2(s.x, s.y, P.x, P.y) < (r || 300) ** 2); }
function specCost(it) { const base = GUN[it.b] ? { alloy: 4, crystal: 2 } : { crystal: 4, bio: 2 }; const mb = nearStation('modbench'); return matScale(base, mb && mb.mod === 'precise' ? 0.7 : 1); }
function setSpec(uid, sp) {
  const f = findItem(uid); if (!f || f.it.k !== 'wpn') return; const it = f.it;
  if (!nearStation('modbench')) return notify('장비 개조대 근처에서만 개조할 수 있다.', 'warn');
  if (it.sp === sp) return;
  const c = specCost(it); if (!matOk(c)) return notify('재료가 부족하다.', 'warn');
  matPay(c); it.sp = sp; G.wrt[it.uid] = null; delete G.wrt[it.uid];
  const M = (GUN[it.b] || AUTO[it.b]).mods.find(m => m.id === sp);
  logEvent(`개조: ${itemName(it)} → ${M.name}`, 'good'); SFX.play('build'); renderCraft(); refreshWeaponHud(); saveGame(true);
}
function modSlots(it) { return RARITY[it.r || 0].slots; }
function installModule(itemUid, modUid) {
  const fi = findItem(itemUid), fm = findItem(modUid); if (!fi || !fm || fm.it.k !== 'mod') return;
  if (!nearStation('modbench')) return notify('장비 개조대 근처에서만 모듈을 장착할 수 있다.', 'warn');
  const it = fi.it, M = MODULES[fm.it.b];
  if (it.k !== 'wpn') return; if ((M.for === 'gun' && !GUN[it.b]) || (M.for === 'auto' && !AUTO[it.b])) return notify(`${M.name}은(는) ${M.for === 'gun' ? '총기' : '판타지 장비'} 전용이다.`, 'warn');
  if (it.mods.length >= modSlots(it)) return notify(`모듈 슬롯이 없다 (${RARITY[it.r].name}: ${modSlots(it)}칸).`, 'warn');
  if (it.mods.includes(fm.it.b)) return notify('같은 모듈은 하나만 장착할 수 있다.', 'warn');
  removeFound(fm); it.mods.push(fm.it.b); refreshStats(); SFX.play('build'); notify(`모듈 장착: ${M.name} → ${itemName(it)}`, 'good'); renderCraft(); saveGame(true);
}
function removeModule(itemUid, mid) {
  const fi = findItem(itemUid); if (!fi) return; const it = fi.it, i = it.mods.indexOf(mid); if (i < 0) return;
  if (!nearStation('modbench')) return notify('장비 개조대 근처에서만 모듈을 뺄 수 있다.', 'warn');
  it.mods.splice(i, 1); craftOut(newItem('mod', mid, 2, { raw: false })); refreshStats(); renderCraft(); saveGame(true);
}
function repairCostItem(it) {
  if (it.dur === undefined || it.dur >= faDurCap(it)) return null;
  const lost = faDurCap(it) - it.dur, half = nearStation('modbench') || nearStation('workshop') ? 0.5 : 1;
  const c = { scrap: Math.ceil(lost * 0.6 * (1 + it.r * 0.3) * half) }; if (lost > 20) c.alloy = Math.max(1, Math.round(lost / 30 * half));
  return c;
}
function repairItem(uid) {
  const f = findItem(uid); if (!f) return; const it = f.it, c = repairCostItem(it); if (!c) return;
  if (!inSafeZone() && !nearStation('modbench') && !nearStation('workshop')) return notify('수리는 요새·거점 근처나 작업 시설 옆에서 할 수 있다.', 'warn');
  if (!matOk(c)) return notify('재료가 부족하다.', 'warn');
  matPay(c); if (isFA(it)) { const lost = faDurCap(it) - it.dur; it.fa.wear = Math.min(40, (it.fa.wear || 0) + lost * 0.05); } it.dur = faDurCap(it); refreshStats(); SFX.play('build'); notify(`수리 완료: ${itemName(it)}`, 'good'); renderInv(); renderCraft(); saveGame(true);
}
function dismantleValue(it) {
  const r = it.r || 0;
  if (isFA(it)) return { scrap: 18 + Math.round(FA_MODEL[it.b].g.wt * 4), alloy: 1 + (FA_MODEL[it.b].g.wt > 4 ? 1 : 0) };
  if (it.k === 'fpart') return { scrap: 8, alloy: FA_PART[it.b].slot === 'optic' || FA_PART[it.b].slot === 'muzzle' ? 1 : 0 };
  if (it.k === 'wpn') return GUN[it.b] ? { scrap: 20 + 15 * r, alloy: 1 + r } : { scrap: 15 + 10 * r, crystal: 1 + r, bio: r ? 1 : 0 };
  if (it.k === 'arm') return { scrap: 20 + 15 * r, alloy: 1 + r };
  if (it.k === 'pack') return { scrap: 15, bio: 1 + r };
  if (it.k === 'mod') return { alloy: 2, crystal: 2 };
  if (it.k === 'tmod') return { alloy: 2, crystal: 1 };
  if (it.k === 'med' || it.k === 'thr') return { scrap: 3 * (it.n || 1) };
  if (it.k === 'bp') return { scrap: 30 };
  return { scrap: 5 };
}
function dismantle(uid) {
  const f = findItem(uid); if (!f || !f.arr) return;
  if (!inSafeZone() && !nearStation('workshop') && !nearStation('modbench')) return notify('분해는 요새·거점 근처나 작업 시설 옆에서 할 수 있다.', 'warn');
  const it = f.it, v = dismantleValue(it); for (const k in v) if (!v[k]) delete v[k];
  for (const m of it.mods || []) craftOut(newItem('mod', m, 2, { raw: false }));
  removeFound(f);
  if (isFA(it)) { faReturnRounds(it, it.mag || 0); it.mag = 0; const ps = Object.values(it.fa.p); it.fa.p = {}; faGiveBack(ps); if (ps.length) notify(`부품 ${ps.length}개를 먼저 분리해 돌려받았다.`, 'info'); }
  matGive(v); SFX.play('break');
  notify(`분해: ${itemName(it)} → ${Object.keys(v).map(k => MAT_NAME[k] + ' ' + v[k]).join(', ')}`, 'good');
  renderInv(); renderCraft(); saveGame(true);
}
// 요새 탄약 보급 (고철)
const AMMO_BUY = { light: 8, shell: 8, heavy: 12, special: 15 };
function buyAmmo(type) { const c = AMMO_BUY[type]; if (S.scrap < c) return notify('고철이 부족하다.', 'warn'); S.scrap -= c; S.inv.ammo[type] += AMMO[type].pack; SFX.play('pick'); refreshAmmoHud(); renderPanel(); }

// ---------- 포탑 강화 재료 · 포탑 모듈 ----------
function upgMats(s, toLv) {
  const d = STRUCTS[s.type], adv = !!d.adv;
  if (d.cat === 'wall') return toLv === 3 ? { alloy: 1 } : {};
  if (toLv === 2) return d.cat === 'sup' ? { crystal: 2 } : adv ? { alloy: 3, crystal: 2 } : { alloy: 2 };
  return adv ? { alloy: 5, crystal: 3, bio: 2 } : { alloy: 4, crystal: 2 };
}
function installTmod(s, uid) {
  const f = findItem(uid); if (!f || f.it.k !== 'tmod') return;
  if (s.lv < 3) return notify('포탑 모듈 슬롯은 구조 Lv3 시설에만 있다 (연구: 포탑/지원 시설 구조 강화 III).', 'warn');
  if (f.loc === 'stash' && !inSafeZone()) return notify('보관함의 모듈은 요새·거점 근처에서만 꺼낼 수 있다.', 'warn');
  if (s.tm) craftOut(newItem('tmod', s.tm, 2, { raw: false }));
  removeFound(f); s.tm = f.it.b; G.pwT = 0; SFX.play('build'); addFx('ring', s.x, s.y, 50, '#c27aff');
  logEvent(`${STRUCTS[s.type].name}에 ${TMODS[s.tm].name} 장착`, 'good'); renderPanel(); saveGame(true);
}
function removeTmod(s) { if (!s.tm) return; craftOut(newItem('tmod', s.tm, 2, { raw: false })); s.tm = null; G.pwT = 0; renderPanel(); saveGame(true); }
function assembleTmod(s, id) {
  const c = s.mod === 'rare' ? { alloy: 5, crystal: 9 } : TMOD_COST;
  if (!S.bpReg['tmod:' + id]) return notify('이 포탑 모듈 설계도를 등록해야 한다.', 'warn');
  if (!matOk(c)) return notify('재료가 부족하다 (고대 부품은 보스·던전·군락에서).', 'warn');
  if (s.q.length >= 3) return notify('조립 대기열이 가득 찼다.', 'warn');
  matPay(c); s.q.push({ id, t: 30, p: 0 }); SFX.play('build'); renderCraft(); saveGame(true);
}
// 시설 범위 배율이 적용된 정의 (장거리 렌즈)
const LENS_D = {};
function sDef(s) {
  const d = STRUCTS[s.type]; if (!d.range) return d;
  const m = (s.tm === 't_lens' ? 1.25 : 1) * ((G.ps && G.ps.srange) || 1); if (m === 1) return d;
  const key = s.type + ':' + m.toFixed(3); return LENS_D[key] || (LENS_D[key] = Object.assign({}, d, { range: d.range * m }));
}
const sEnergy = s => STRUCTS[s.type].energy + (s.tm === 't_cap' && STRUCTS[s.type].energy ? 1 : 0);
