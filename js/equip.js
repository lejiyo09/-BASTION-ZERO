'use strict';
// ============================================================
// 장비 — 개별 장비 인스턴스(UID) · 가방(24칸 + 배낭) · 본진 보관함 · 보호 슬롯
// 활성 무기 2칸(총기 = 좌클릭 수동 사격 · 판타지 장비 = 자동 공격) · 방어구 · 빠른 사용(회복/투척)
// 탄약 · 재장전 · 반동 · 과열 · 충전 · 약점 사격 · 내구도 · 원정 반출(안전 거점) · 사망 시 전리품 가방
// ============================================================
const BAG_BASE = 24, STASH_CAP = 120, STACK_MAX = 10;
// 기존 WEAPONS 표에 새 무기 17종을 덧붙인다 (기존 3종의 진화 정보는 그대로)
for (const id in GUN) if (!WEAPONS[id]) WEAPONS[id] = { name: GUN[id].name, elem: GUN[id].elem, icon: id, desc: GUN[id].desc, lvDesc: MASTERY_DESC };
for (const id in AUTO) if (!WEAPONS[id]) WEAPONS[id] = { name: AUTO[id].name, elem: AUTO[id].elem, icon: id, desc: AUTO[id].desc, lvDesc: MASTERY_DESC };
WEAPONS.scatter.aim = 'manual'; WEAPONS.spear.aim = 'auto'; WEAPONS.censer.aim = 'auto';
for (const id in GUN) WEAPONS[id].aim = 'manual';
for (const id in AUTO) WEAPONS[id].aim = 'auto';
const isGun = it => !!(it && it.k === 'wpn' && GUN[it.b]);
const isAuto = it => !!(it && it.k === 'wpn' && AUTO[it.b]);

// ---------- 키 설정 (localStorage 에 저장, 일시정지 메뉴에서 변경) ----------
const KEY_DEFAULT = { reload: 'ShiftLeft', med: 'Backquote', thr: 'KeyY', inv: 'Tab', fmode: 'KeyI', armory: 'Comma' };
const KEY_NAME = { reload: '재장전', med: '회복품 사용', thr: '투척', inv: '인벤토리', fmode: '발사 모드 전환', armory: '무기고' };
let KEYMAP = Object.assign({}, KEY_DEFAULT);
try { Object.assign(KEYMAP, JSON.parse(localStorage.getItem('bz_keys') || '{}')); } catch (e) { }
function keyMatch(act, code) { const k = KEYMAP[act]; if (k === code) return true; if (k === 'ShiftLeft' && code === 'ShiftRight') return true; return false; }
function keyLabel(code) { return ({ ShiftLeft: 'Shift', ShiftRight: 'Shift', Backquote: '`', Tab: 'Tab', Space: 'Space' })[code] || code.replace(/^Key|^Digit/, ''); }
function saveKeys() { try { localStorage.setItem('bz_keys', JSON.stringify(KEYMAP)); } catch (e) { } }

// ---------- 상태 ----------
function invNormalize() {
  const P = S.player;
  if (!S.inv) {
    // 기존 저장(또는 새 게임): 보유 무기를 기본 장비 인스턴스로 변환
    S.inv = { uid: 1, bag: [], stash: [], eq: { w: [null, null], armor: null, pack: null }, hand: 0, q: { med: 'medkit', thr: 'frag' }, safe: null,
      ammo: { light: 120, shell: 36, heavy: 40, special: 8 } };
    const ws = (P.weapons || []).slice();
    ws.forEach((w, i) => { const it = newItem('wpn', w.id, w.evo ? 2 : 0, { src: '초기 장비', raw: false, noAff: true }); if (i < 2) S.inv.eq.w[i] = it; else S.inv.stash.push(it); });
    if (!S.inv.eq.w[1] && !(S.time < 1 && S.inv.eq.w[0] && ws[0] && ws[0].id === 'scatter' && ws.length === 1)) S.inv.eq.w[1] = newItem('wpn', ws[0] && ws[0].id === 'revolver' ? 'scatter' : 'revolver', 0, { src: '초기 장비', raw: false, noAff: true }); // 새 게임은 산탄총 1정만
    for (const w of S.inv.eq.w) if (w && isGun(w)) w.mag = gunStats(w).mag;
    S.inv.eq.armor = newItem('arm', 'jacket', 0, { src: '초기 장비', raw: false, noAff: true });
    bagAdd(newItem('med', 'medkit', 0, { n: 3, raw: false })); bagAdd(newItem('med', 'bandage', 0, { n: 4, raw: false }));
    bagAdd(newItem('thr', 'frag', 0, { n: 3, raw: false }));
    if (S.time > 5) S.log.unshift({ t: Math.floor(S.time), text: '장비 체계 도입: 보유 무기가 개별 장비로 변환되었다. [Tab] 인벤토리.', kind: 'good' });
  }
  const I = S.inv;
  I.bag = I.bag || []; I.stash = I.stash || []; I.eq = Object.assign({ w: [null, null], armor: null, pack: null }, I.eq); I.q = Object.assign({ med: 'medkit', thr: 'frag' }, I.q);
  I.ammo = Object.assign({ light: 0, shell: 0, heavy: 0, special: 0 }, I.ammo);
  S.bpReg = S.bpReg || {}; for (const k of BP_START) S.bpReg[k] = true;
  S.lootBags = S.lootBags || [];
  for (const w of P.weapons) { w.lv = w.lv || 1; }
  faNormalizeInv(); // 총기 개편(B): 구 계열 총 → 실총 모델 · 등급 폐지 · 파츠 구조 (반복 호출해도 같은 결과)
  fitBag();
}
function newUid() { return S.inv ? S.inv.uid++ : 0; }
function rollRarity(bonus) {
  const ws = RARITY.map((r, i) => r.w * (i >= 2 ? 1 + (bonus || 0) : 1) * (i >= 1 ? 1 + (bonus || 0) * 0.5 : 1));
  let t = Math.random() * ws.reduce((a, b) => a + b, 0); for (let i = 0; i < ws.length; i++) { t -= ws[i]; if (t <= 0) return i; } return 0;
}
// 새 아이템. kind: wpn arm med thr pack bp mod tmod
function newItem(kind, b, r, o) {
  o = o || {};
  const it = { uid: newUid(), k: kind, b, r: r || 0, t: S ? Math.floor(S.time) : 0, src: o.src || (S && S.player ? SECTORS[sectorAt(S.player.x, S.player.y)].name : ''), raw: o.raw !== false };
  if (kind === 'med' || kind === 'thr') { it.n = o.n || 1; it.r = 0; return it; }
  if (kind === 'bp' || kind === 'mod' || kind === 'tmod') { it.r = kind === 'bp' ? (o.r ?? 2) : it.r; return it; }
  if (kind === 'fpart') { it.r = 0; return it; }
  if (kind === 'wpn' && FA_LEGACY[b]) it.b = b = FA_LEGACY[b]; // 구 계열 ID 로 만들어도 실총으로
  if (kind === 'wpn' && FA_MODEL[b]) { it.dur = 100; it.aff = []; it.mods = []; it.mag = 0; faInit(it, o); return it; }
  it.dur = 100; it.aff = []; it.mods = [];
  if (kind === 'wpn' || kind === 'arm') {
    if (!o.noAff) rollAffixes(it);
  }
  if (kind === 'wpn' && GUN[b]) it.mag = 0;
  return it;
}
function affixPool(it) {
  if (it.k === 'arm') return Object.keys(AFFIX).filter(k => AFFIX[k].for === 'arm');
  const cls = GUN[it.b] ? 'gun' : 'auto';
  return Object.keys(AFFIX).filter(k => AFFIX[k].for === 'any' || AFFIX[k].for === cls);
}
function rollAffixes(it) {
  const n = RARITY[it.r].aff, pool = affixPool(it), used = new Set();
  it.aff = [];
  for (let i = 0; i < n && pool.length; i++) {
    const cand = pool.filter(k => !it.aff.some(a => a.id === k) && !(AFFIX[k].ex && used.has(AFFIX[k].ex)));
    if (!cand.length) break;
    const k = pick(cand), A = AFFIX[k];
    it.aff.push({ id: k, v: Math.round(A.lo + (A.hi - A.lo) * Math.pow(Math.random(), 1.4)) });
    if (A.ex) used.add(A.ex);
  }
  if (it.r === 4 && it.k === 'wpn') it.aff.push({ id: 'echo', v: randi(AFFIX.echo.lo, AFFIX.echo.hi) });
}
const affV = (it, id) => { if (!it || !it.aff) return 0; let v = 0; for (const a of it.aff) if (a.id === id) v += a.v; return v; };
const hasMod = (it, id) => !!(it && it.mods && it.mods.includes(id));
function itemBase(it) {
  switch (it.k) {
    case 'wpn': return GUN[it.b] || AUTO[it.b]; case 'arm': return ARMORS[it.b]; case 'med': return MEDS[it.b]; case 'thr': return THROWS[it.b];
    case 'pack': return PACKS[it.b]; case 'mod': return MODULES[it.b]; case 'tmod': return TMODS[it.b]; case 'fpart': return FA_PART[it.b]; case 'bp': return { name: '설계도: ' + bpName(it.b) };
  }
  return { name: '?' };
}
function itemName(it) { const b = itemBase(it); return (it.k === 'wpn' || it.k === 'arm' || it.k === 'pack') && it.r > 0 ? `${RARITY[it.r].name} ${b.name}` : b.name; }
const itemCol = it => RARITY[it.r || 0].col;
const KIND_NAME = { wpn: '무기', arm: '방어구', med: '회복품', thr: '투척물', pack: '배낭', bp: '설계도', mod: '장비 모듈', tmod: '포탑 모듈', fpart: '총기 부품' };

// ---------- 가방 ----------
function bagCap() {
  const I = S.inv; let n = BAG_BASE;
  if (I.eq.pack) n += PACKS[I.eq.pack.b].bag;
  if (I.eq.armor) { n += ARMORS[I.eq.armor.b].bag || 0; n += affV(I.eq.armor, 'bag'); }
  return n;
}
// 가방 용량이 줄면 넘치는 물건은 보관함으로 (안전 지대) 또는 발밑에 떨어뜨린다
function fitBag() {
  const I = S.inv, cap = bagCap();
  while (I.bag.length > cap) { const it = I.bag.pop(); if (inSafeZone()) I.stash.push(it); else dropItemAt(it, S.player.x + rand(-30, 30), S.player.y + rand(-30, 30)); }
}
function bagAdd(it, toStash) {
  const I = S.inv, arr = toStash ? I.stash : I.bag, cap = toStash ? STASH_CAP : bagCap();
  if (it.k === 'med' || it.k === 'thr') {
    for (const x of arr) if (x.k === it.k && x.b === it.b && x.n < STACK_MAX) { const m = Math.min(STACK_MAX - x.n, it.n); x.n += m; it.n -= m; if (it.raw) x.raw = true; if (it.n <= 0) return true; }
  }
  if (arr.length >= cap) return false;
  arr.push(it); return true;
}
function countItem(kind, b) { let n = 0; for (const x of S.inv.bag) if (x.k === kind && x.b === b) n += x.n || 1; return n; }
function takeOne(kind, b) {
  const bag = S.inv.bag;
  for (let i = bag.length - 1; i >= 0; i--) { const x = bag[i]; if (x.k === kind && x.b === b) { x.n--; if (x.n <= 0) bag.splice(i, 1); return true; } }
  return false;
}
function findItem(uid) {
  const I = S.inv;
  for (const [loc, arr] of [['bag', I.bag], ['stash', I.stash]]) { const i = arr.findIndex(x => x.uid === uid); if (i >= 0) return { loc, arr, i, it: arr[i] }; }
  for (let s = 0; s < 2; s++) if (I.eq.w[s] && I.eq.w[s].uid === uid) return { loc: 'w' + s, it: I.eq.w[s] };
  if (I.eq.armor && I.eq.armor.uid === uid) return { loc: 'armor', it: I.eq.armor };
  if (I.eq.pack && I.eq.pack.uid === uid) return { loc: 'pack', it: I.eq.pack };
  if (I.safe && I.safe.uid === uid) return { loc: 'safe', it: I.safe };
  return null;
}
function removeFound(f) { if (f.arr) f.arr.splice(f.i, 1); else if (f.loc === 'safe') S.inv.safe = null; }
function inSafeZone() {
  if (!S || G.dg) return false;
  const P = S.player, f = S.fortress;
  if (d2(P.x, P.y, f.x, f.y) < 480 * 480) return true;
  return S.sectors.some(s => s.outpost && s.outpost.state === 'active' && d2(P.x, P.y, s.outpost.x, s.outpost.y) < 420 * 420);
}

// ---------- 장착 ----------
function equipSwapCost() { return G.raid || nearestEnemy(S.player.x, S.player.y, 500) ? 0.8 : 0.25; }
function equipFrom(uid, slot) {
  const I = S.inv, f = findItem(uid); if (!f || f.loc[0] === 'w' && f.loc.length === 2 && slot === undefined) return;
  const it = f.it;
  if (f.loc === 'stash' && !inSafeZone()) { notify('보관함 물건은 요새·거점 근처에서만 꺼낼 수 있다.', 'warn'); return; }
  let out = null;
  if (it.k === 'wpn') {
    if (slot === undefined) slot = !I.eq.w[0] ? 0 : !I.eq.w[1] ? 1 : I.hand;
    if (f.loc === 'w0' || f.loc === 'w1') { const o = +f.loc[1]; if (o === slot) return; [I.eq.w[o], I.eq.w[slot]] = [I.eq.w[slot], I.eq.w[o]]; afterEquip(); return; }
    out = I.eq.w[slot]; removeFound(f); I.eq.w[slot] = it;
    if (isGun(it) && it.mag === undefined) it.mag = 0;
  } else if (it.k === 'arm') { out = I.eq.armor; removeFound(f); I.eq.armor = it; }
  else if (it.k === 'pack') { out = I.eq.pack; removeFound(f); I.eq.pack = it; }
  else if (it.k === 'med') { I.q.med = it.b; notify(`빠른 사용(회복): ${MEDS[it.b].name}`, 'info'); renderInv(); return; }
  else if (it.k === 'thr') { I.q.thr = it.b; notify(`빠른 사용(투척): ${THROWS[it.b].name}`, 'info'); renderInv(); return; }
  else return;
  if (out) {
    const back = f.loc === 'stash' ? 'stash' : 'bag';
    if (!bagAdd(out, back === 'stash')) { dropItemAt(out, S.player.x + rand(-20, 20), S.player.y + rand(-20, 20)); notify(`가방이 가득 차 ${itemName(out)}을(를) 바닥에 내려놓았다.`, 'warn'); }
  }
  afterEquip(); S.player._swap = equipSwapCost(); S.player._rl = null;
  notify(`장착: ${itemName(it)}`, 'good');
}
function unequip(loc) {
  const I = S.inv; let it = null;
  if (loc === 'w0' || loc === 'w1') { it = I.eq.w[+loc[1]]; if (!it) return; if (!I.eq.w[1 - +loc[1]]) { notify('무기가 하나도 없으면 안 된다.', 'warn'); return; } }
  else it = I.eq[loc]; if (!it) return;
  if (!bagAdd(it)) { notify('가방이 가득 찼다.', 'warn'); return; }
  if (loc[0] === 'w') I.eq.w[+loc[1]] = null; else I.eq[loc] = null;
  afterEquip();
}
function afterEquip() {
  const I = S.inv;
  if (!I.eq.w[I.hand] && I.eq.w[1 - I.hand]) I.hand = 1 - I.hand;
  refreshStats(); fitBag(); refreshWeaponHud(); renderInv();
}
// 계열 숙련도: 연구(무기 공학)로 결정. 이전 저장의 레벨업 숙련도는 하한으로만 보존 (P.weapons, 더 이상 오르지 않음)
function mastery(id) { const a = faArk(id), old = (S.player.weapons || []).find(w => w.id === a), lv = Math.max(weaponResLv(id), old ? old.lv || 1 : 1); return { id, lv, evo: weaponEvo(a) }; } // 실총은 기존 계열(faArk)의 숙련·진화를 잇는다
function equippedIds() { return S.inv.eq.w.filter(Boolean).map(w => w.b); }
// 손에 든 총 (좌클릭 대상): 손 슬롯이 총이면 그것, 아니면 다른 슬롯의 총
function handGun() { const I = S.inv, a = I.eq.w[I.hand], b = I.eq.w[1 - I.hand]; return isGun(a) ? a : isGun(b) ? b : null; }
function cycleHand(dir) {
  const I = S.inv, a = I.eq.w[0], b = I.eq.w[1];
  if (!(isGun(a) && isGun(b))) { if (a && b) { I.hand = 1 - I.hand; } return; }
  I.hand = 1 - I.hand; S.player._swap = isFA(I.eq.w[I.hand]) ? faStats(I.eq.w[I.hand]).ready : 0.35; S.player._rl = null; SFX.play('pick'); refreshStats();
  addText(S.player.x, S.player.y - 40, itemName(I.eq.w[I.hand]), itemCol(I.eq.w[I.hand]), 0.8);
  refreshWeaponHud();
}

// ---------- 능력치 ----------
function durMul(it) { return it.dur > 30 ? 1 : it.dur > 0 ? 0.85 : 0.65; }
function wearItem(it, amt) {
  if (!it || it.dur === undefined) return;
  const red = (affV(it, 'durab') / 100) + (hasMod(it, 'm_ward') ? 0.6 : 0);
  const before = it.dur; it.dur = Math.max(0, it.dur - amt * Math.max(0.1, 1 - red));
  if (before > 30 && it.dur <= 30) notify(`${itemName(it)} 내구도 낮음 — 성능 저하. 수리가 필요하다.`, 'warn');
  if (before > 0 && it.dur <= 0) notify(`${itemName(it)} 파손 — 성능 크게 저하. 수리하라.`, 'bad');
}
// 무기 공통 배율
function wStats(it) {
  const m = mastery(it.b), P = S.player;
  let mul = RARITY[it.r].mul * durMul(it) * (1 + affV(it, 'dmg') / 100) * (it.forge ? FORGE_DMG : 1); // 공명 단조품 ×1.5
  if (!['spear', 'censer', 'scatter'].includes(it.b)) mul *= 1 + 0.12 * (m.lv - 1);
  if ((P._dashBuffT || 0) > 0) mul *= 1 + affV(it, 'dash') / 100;
  if (RS('weaponlab')) mul *= 1.15;
  // 곱연산 상한(A2): 등급·내구·옵션·단조·숙련·연구가 겹친 배율이 4.5배를 넘으면 넘는 부분은 절반만 반영
  if (mul > WMUL_SOFTCAP) mul = WMUL_SOFTCAP + (mul - WMUL_SOFTCAP) * 0.5;
  if (AUTO[it.b]) mul *= autoBalMul(it.b); // A2 마법 장비 피해 하향 (balance.js)
  const rate = (1 + affV(it, 'rate') / 100 + (hasMod(it, 'm_rate') ? 0.15 : 0)) * ((P._stimT || 0) > 0 ? 1.2 : 1);
  return { mul, cdm: autoBalCd(it.b) / rate, crit: (affV(it, 'crit') + (hasMod(it, 'm_lens') ? 12 : 0)) / 100, lv: m.lv, evo: m.evo,
    rangeM: 1 + affV(it, 'range') / 100 + (hasMod(it, 'm_amp') ? 0.2 : 0), chainX: affV(it, 'chain') + (hasMod(it, 'm_amp') ? 1 : 0),
    durM: 1 + affV(it, 'dur') / 100, slowA: affV(it, 'slowa'), leech: (affV(it, 'leech') + (hasMod(it, 'm_leech') ? 4 : 0)) / 100, echo: affV(it, 'echo') / 100 };
}
function gunStats(it) {
  if (isFA(it)) return faStats(it); // 실총: 단일 계산기 (모델 + 파츠 + 탄약 + 상태)
  const d = GUN[it.b], sp = it.sp;
  let mag = d.mag, cd = d.cd, rl = d.rl, spread = d.spread || 0, recoil = d.recoil || 0;
  if (sp === 'hyper') { mag += 12; cd /= 1.35; }
  if (sp === 'stable') { spread *= 0.4; recoil = 0; }
  if (sp === 'scope') spread = 0;
  if (sp === 'magnum') { rl += 0.3; recoil *= 1.6; }
  if (sp === 'fast') cd *= 0.65;
  mag = Math.round(mag * (1 + affV(it, 'mag') / 100 + (hasMod(it, 'm_mag') ? 0.4 : 0)));
  rl *= 1 - affV(it, 'reload') / 100;
  if (RS('w_ammo')) rl *= 0.8;
  rl *= resReloadMul(it.b); // 급탄·재장전 공학 (A3)
  return { mag: Math.max(1, mag), cd, rl, spread, recoil };
}
// 방어구 · 배낭 · 장비 옵션 → G.ps
function applyEquipStats(ps) {
  if (!S.inv) return;
  const I = S.inv, a = I.eq.armor, A = a ? ARMORS[a.b] : null;
  ps.dr = 0; ps.dashCdM = 1; ps.fx = {}; ps.regen = 0; ps.thorn = 0; ps.dashShield = 0; ps.lootLuck = 0; ps.medMul = 1;
  if (a) {
    const q = RARITY[a.r].mul * durMul(a);
    ps.dr = A.dr * q + affV(a, 'res') / 100;
    ps.speed *= A.spd * (1 + affV(a, 'spd') / 100);
    ps.maxhp += affV(a, 'hp');
    ps.regen = affV(a, 'regen') / 10; ps.thorn = affV(a, 'thorn'); ps.dashShield = affV(a, 'shield');
    ps.dashCdM *= 1 - affV(a, 'dashcd') / 100;
    if (A.fx) ps.fx[A.fx] = true;
    if (A.fx === 'heavy') ps.dashCdM *= 1.3;
    if (A.fx === 'scout') ps.dashCdM *= 0.65;
    if (A.fx === 'luck') ps.lootLuck = 0.15;
    if (A.fx === 'medic') ps.medMul = 1.5;
  }
  for (const w of I.eq.w) if (w && hasMod(w, 'm_ward')) ps.dr += 0.05;
  { const hg = handGun(); if (hg && isFA(hg)) ps.speed *= faStats(hg).moveM; } // 손에 든 총의 무게
  if (I.eq.pack && PACKS[I.eq.pack.b].spd) ps.speed *= PACKS[I.eq.pack.b].spd;
  ps.dr = Math.min(0.6, ps.dr);
}
// hurtPlayer 에서 호출: 방어구 감소 · 면역 · 보호막. kind: melee / ranged / fire / poison / bolt / hazard
function armorDamage(d, kind, src) {
  const P = S.player, ps = G.ps, fx = ps.fx || {};
  if (kind === 'bolt' && fx.insul) return 0;
  if ((kind === 'fire' || kind === 'hazard') && fx.heat) return kind === 'hazard' ? 0 : d * 0.4;
  let dd = d * (1 - (ps.dr || 0));
  if (fx.adapt) { const c = kind === 'melee' ? 'm' : kind === 'ranged' || kind === 'poison' ? 'r' : 'h'; P._adapt = P._adapt || {}; P._adapt[c] = (P._adapt[c] || 0) + 1; if (P._adapt[c] >= 3) dd *= 0.6; }
  if (P._shield > 0) { const ab = Math.min(P._shield, dd); P._shield -= ab; dd -= ab; if (ab > 0) addFx('ring', P.x, P.y, 30, '#7fb4ff'); }
  P._noHitT = 0;
  if (fx.insul && src && kind === 'melee') chainLightning(P.x, P.y, 2, 18, 'p', null);
  if (ps.thorn && src && kind === 'melee' && !src.dead) hurtEnemy(src, ps.thorn, 'phys', 'p');
  if (S.inv.eq.armor) wearItem(S.inv.eq.armor, 0.12);
  return dd;
}

// ---------- 갱신: 무기 · 버프 · 반출 ----------
G.wrt = {};
function wrt(it) { let r = G.wrt[it.uid]; if (!r) r = G.wrt[it.uid] = { uid: it.uid }; return r; }
function gunBlocked() {
  const P = S.player;
  return !!(G.build || G.channel || anyModal() || G.invOpen || G.craftOpen || G.armOpen || G.cab || P._down || (P._swap || 0) > 0 || (P._useT || 0) > 0);
}
function updateEquipment(dt, P) {
  const I = S.inv;
  P._swap = Math.max(0, (P._swap || 0) - dt); P._recoil = Math.max(0, (P._recoil || 0) - dt * 3 * (RS('w_recoil') && (P._recoil || 0) > 0 && PRECISE_GUNS[faArk((handGun() || {}).b)] ? 1.5 : 1) * (P._recov || 1));
  P._dashBuffT = Math.max(0, (P._dashBuffT || 0) - dt); P._stimT = Math.max(0, (P._stimT || 0) - dt);
  P._noHitT = (P._noHitT || 0) + dt; P._gunSlowT = Math.max(0, (P._gunSlowT || 0) - dt);
  // 방어구 효과
  const ps = G.ps;
  if (ps.fx && ps.fx.shield) { if (P._noHitT > 4) P._shield = Math.min(60, (P._shield || 0) + 20 * dt); }
  if (ps.fx && ps.fx.medic && P._noHitT > 4) P.hp = Math.min(ps.maxhp, P.hp + 2 * dt);
  if (ps.regen) P.hp = Math.min(ps.maxhp, P.hp + ps.regen * dt);
  if (ps.fx && ps.fx.bio) P._poison = 0;
  if ((P._antiT || 0) > 0) { P._antiT -= dt; P._poison = 0; }
  if ((P._ampT || 0) > 0) { P._ampT -= dt; P.hp = Math.min(ps.maxhp, P.hp + 4 * dt * ps.medMul); }
  if ((P._kitT || 0) > 0) { P._kitT -= dt; P.hp = Math.min(ps.maxhp, P.hp + 20 * dt * ps.medMul); }
  if (P._stimEnd && P._stimT <= 0) { P._stimEnd = false; P.hp = Math.max(1, P.hp - 10); }
  if ((P._reviveT || 0) > 0) P._reviveT -= dt;
  // 사용 중(회복품)
  if ((P._useT || 0) > 0) { P._useT -= dt; if (P._useT <= 0 && P._useFn) { const f = P._useFn; P._useFn = null; f(); } }
  // 재장전
  if (P._rl) { P._rl.t -= dt; if (P._rl.t <= 0) finishReload(); }
  // 무기
  const hg = handGun();
  for (let s = 0; s < 2; s++) {
    const it = I.eq.w[s]; if (!it) continue;
    if (isGun(it)) gunUpdate(it, dt, P, it === hg); else autoUpdate(it, dt, P);
  }
  G.firePress = false; G.fireRelease = false;
  updateThrown(dt); updateZones(dt);
  // 반출: 안전 지대에 들어오면 가방의 미반출 전리품을 확보
  G.exT = (G.exT || 0) - dt;
  if (G.exT <= 0) { G.exT = 0.5; if (inSafeZone()) { let n = 0; for (const x of I.bag) if (x.raw) { x.raw = false; n++; } if (n) { notify(`전리품 ${n}개 반출 완료 — 이제 영구 소유다.`, 'good'); SFX.play('level'); } } }
}

// ---------- 총기 ----------
function startReload(it) {
  const P = S.player, st = gunStats(it), d = GUN[it.b];
  if (isFA(it)) return faStartReload(it, st);
  if (P._rl || it.mag >= st.mag) return;
  if ((S.inv.ammo[d.ammo] || 0) <= 0) { notifyOnce('noammo' + d.ammo, `${AMMO[d.ammo].name}이 없다 — 탄약 공장·요새 보급·전리품으로 확보하라.`, 'warn'); return; }
  P._rl = { uid: it.uid, t: st.rl, t0: st.rl }; SFX.play('build');
}
function finishReload() {
  const P = S.player, f = findItem(P._rl.uid); P._rl = null; if (!f) return;
  if (isFA(f.it)) { const it = f.it, st = gunStats(it); it.mag += faAmmoTake(it, st.mag - it.mag); refreshWeaponHud(); return; }
  const it = f.it, d = GUN[it.b], st = gunStats(it), need = st.mag - it.mag, have = S.inv.ammo[d.ammo] || 0, n = Math.min(need, have);
  it.mag += n; S.inv.ammo[d.ammo] = have - n; refreshWeaponHud();
}
function reloadHand() { const g = handGun(); if (g) startReload(g); }
function gunUpdate(it, dt, P, inHand) {
  const d = GUN[it.b], r = wrt(it);
  r.cd = (r.cd || 0) - dt; r.heat = Math.max(0, (r.heat || 0) - dt * 32); if (r.oh > 0) r.oh -= dt;
  if (!inHand) { r.charge = 0; r.spin = 0; return; }
  const st = gunStats(it), blocked = gunBlocked();
  if (it.mag > st.mag) it.mag = st.mag;
  if (isFA(it)) P._recov = st.recov;
  if (it.fa && it.fa.jam) { if (G.firePress && !blocked) { notifyOnce('jam', `${itemName(it)} 걸림 — [${keyLabel(KEYMAP.reload)}] 재장전 키로 해소`, 'warn'); SFX.play('pick'); } r.charge = 0; return; }
  // 점사 진행 중
  if (r.bq > 0) { r.bt -= dt; if (r.bt <= 0 && it.mag > 0 && !blocked) { r.bq--; r.bt = d.gap * (it.sp === 'five' ? 1 : it.sp === 'fast' ? 0.6 : 1); fireGun(it, st, 1); } if (it.mag <= 0) r.bq = 0; return; }
  if (P._rl) return;
  const want = G.firing || G.firePress;
  if (it.mag <= 0) { if (want && !blocked) startReload(it); r.charge = 0; return; }
  if (blocked) { r.charge = 0; r.spin = Math.max(0, (r.spin || 0) - dt * 2); return; }
  const mode = gunMode(it);
  if (mode === 'semi') { if (G.firePress && r.cd <= 0) { r.cd = st.cd * wStats(it).cdm; fireGun(it, st, 1); } }
  else if (mode === 'auto') {
    if (G.firing) {
      r.spin = Math.min(1, (r.spin || 0) + dt / 0.5);
      if (r.oh > 0) { notifyOnce('oh', '과열! 냉각 중…', 'warn'); return; }
      const sm = d.heat ? 0.4 + 0.6 * r.spin : 1;
      if (r.cd <= 0) {
        r.cd = st.cd * wStats(it).cdm / sm; fireGun(it, st, 1);
        if (d.heat) { r.heat += d.heat * (it.sp === 'cool' ? 0.55 : 1) * 1.6; if (r.heat >= 100) { r.oh = 2.2; addText(P.x, P.y - 44, '과열!', '#ff7a5a', 1); SFX.play('break'); } }
      }
      if (d.slow) P._gunSlowT = 0.2;
    } else r.spin = Math.max(0, (r.spin || 0) - dt * 2);
  } else if (d.mode === 'burst') { if (G.firePress && r.cd <= 0) { r.cd = st.cd * wStats(it).cdm; r.bq = (it.sp === 'five' ? 5 : d.n) - 1; r.bt = d.gap; fireGun(it, st, 1); } }
  else if (d.mode === 'charge') {
    const ct = it.sp === 'over' ? 1.6 : d.chargeT;
    if (G.firing && r.cd <= 0) { r.charge = Math.min(ct, (r.charge || 0) + dt); if (Math.random() < 0.3) addFx('spark', P.x + Math.cos(P._aim) * 26, P.y + Math.sin(P._aim) * 26, 4, '#8fe0ff'); }
    if (!G.firing && r.charge > 0.08) { const k = r.charge / ct; r.charge = 0; r.cd = st.cd; fireGun(it, st, k); }
    else if (!G.firing) r.charge = 0;
  }
}
function fireGun(it, st, k) {
  const P = S.player, d = GUN[it.b], ws = wStats(it), I = S.inv;
  const mw = screenToWorld(INPUT.mx, INPUT.my), aim = Math.atan2(mw.y - P.y, mw.x - P.x);
  P._aim = aim;
  if (isFA(it)) { faFire(it, st, ws, P, aim, P.x + Math.cos(aim) * 22, P.y + Math.sin(aim) * 22); refreshAmmoHud(); return; }
  if (!(Math.random() < affV(it, 'eff') / 100)) it.mag--;
  wearItem(it, clamp(d.cd * 0.35, 0.03, 0.5));
  const spreadK = 1 + P._recoil * 1.5;
  const mx = P.x + Math.cos(aim) * 22, my = P.y + Math.sin(aim) * 22;
  const shot = (a, o) => {
    o = Object.assign({ kind: 'bullet', x: mx, y: my, vx: Math.cos(a) * d.sp, vy: Math.sin(a) * d.sp, r: 4, dmg: d.dmg * ws.mul, elem: d.elem, src: 'p', life: d.life, pierce: (d.pierce || 0) + affV(it, 'pierce'), leech: ws.leech, gun: true }, o);
    if (Math.random() < ws.crit) { o.dmg *= 2; o.crit = true; }
    if (Math.random() < affV(it, 'fire') / 100) { o.elem = 'fire'; o.burnD = o.dmg * 0.3; }
    else if (Math.random() < affV(it, 'frost') / 100) { o.elem = 'ice'; }
    else if (Math.random() < affV(it, 'shockr') / 100) { const c = o.onHit; o.onHit = (b, e) => { if (c) c(b, e); chainLightning(e.x, e.y, 2, b.dmg * 0.5, 'p', null); }; }
    if (ws.slowA) o.chillA = ws.slowA;
    if (RS('w_ballist')) { o.vx *= 1.2; o.vy *= 1.2; o.life *= 1.15 / 1.2; } // 탄속 +20%, 사거리 +15% (A3)
    return proj(o);
  };
  const rep = Math.random() < ws.echo ? 2 : 1;
  for (let rr = 0; rr < rep; rr++) {
    const jit = rr ? 0.05 : 0;
    switch (it.b) {
      case 'scatter': {
        const lv = ws.lv;
        if (it.sp === 'slug') { shot(aim, { kind: 'slug', dmg: (8 + 3 * lv) * 5 * ws.mul * (d.balM || 1), pierce: 3, kb: 120, sp: 1300, vx: Math.cos(aim) * 1300, vy: Math.sin(aim) * 1300, life: 0.5, r: 6 }); break; }
        const n = 5 + lv + (it.sp === 'wide' ? 4 : 0), spr = (st.spread || 0.55) * (it.sp === 'wide' ? 1.4 : 1);
        for (let i = 0; i < n; i++) { const aa = aim + jit + (i / (n - 1) - 0.5) * spr + rand(-0.04, 0.04), sp = rand(640, 760); shot(aa, { kind: 'pellet', vx: Math.cos(aa) * sp, vy: Math.sin(aa) * sp, r: 5, dmg: (8 + 3 * lv) * ws.mul * (d.balM || 1), kb: it.sp === 'wide' ? 140 : 70, pierce: ws.evo ? 3 : affV(it, 'pierce'), shatter: ws.evo }); }
        G.shake = Math.max(G.shake, 2.5); SFX.play('scatter'); break;
      }
      case 'launcher': {
        const L = Math.min(d.lob, Math.hypot(mw.x - P.x, mw.y - P.y)), tx = P.x + Math.cos(aim) * L, ty = P.y + Math.sin(aim) * L;
        const focus = it.sp === 'focus';
        proj({ kind: 'shell', src: 'p', x: mx, y: my, tx, ty, t: 0, dur: 0.35 + L / 900, splash: d.splash * (focus ? 0.7 : 1), dmg: d.dmg * ws.mul * (focus ? 1.7 : 1), elem: 'phys', life: 9,
          onLand: b => { if (focus) for (const e of queryEnemies(b.tx, b.ty, b.splash, G.tmp2)) if (!e.dead && d2(e.x, e.y, b.tx, b.ty) < (b.splash + e.r) ** 2) stunE(e, 0.6);
            if (it.sp === 'frag') for (let q = 0; q < 4; q++) { const a2 = q / 4 * TAU + rand(0, 1), dd = rand(55, 95); setTimeoutGame(0.12 + q * 0.07, () => explode(b.tx + Math.cos(a2) * dd, b.ty + Math.sin(a2) * dd, 50, b.dmg * 0.4, 'phys', 'p', { ground: true })); } } });
        SFX.play('shot'); break;
      }
      case 'harpoon': {
        const cable = it.sp === 'cable', cond = it.sp === 'conduct';
        shot(aim, { kind: 'harpoon', r: 7, onHit: (b, e) => { pinE(e, cable ? 4 : d.pin); if (cable && !ENEMIES[e.type].heavy && !e.still) { const a2 = Math.atan2(P.y - e.y, P.x - e.x); e.kbx += Math.cos(a2) * 420; e.kby += Math.sin(a2) * 420; } if (cond) e.condT = 4; G.tethers.push({ e, t: cable ? 4 : d.pin }); } });
        SFX.play('shot'); break;
      }
      case 'rail': {
        const dmg = d.dmg * (1 + 2 * k) * ws.mul * (it.sp === 'over' && k > 0.98 ? 2.2 / 3 * 3 : 1);
        const beams = it.sp === 'multi' ? [-1, 0, 1] : [0];
        for (const o of beams) {
          const ox = mx + Math.cos(aim + Math.PI / 2) * o * 16, oy = my + Math.sin(aim + Math.PI / 2) * o * 16;
          railBeam(ox, oy, aim, d.range * (RS('w_ballist') ? 1.1 : 1), o ? dmg * 0.5 : dmg, ws);
        }
        if (it.sp === 'over' && k > 0.98) { const ex = mx + Math.cos(aim) * d.range, ey = my + Math.sin(aim) * d.range; explode(ex, ey, 110, dmg * 0.6, 'bolt', 'p'); }
        G.shake = Math.max(G.shake, 4 + 4 * k); SFX.play('zap'); break;
      }
      default: {
        const spr = st.spread * spreadK, a = aim + jit + rand(-0.5, 0.5) * spr;
        let o = {};
        if (it.b === 'revolver') o = { dmg: d.dmg * ws.mul * (it.sp === 'magnum' ? 1.6 : 1), weak: d.weak, wz: d.wz, pierce: (it.sp === 'pierce' ? 2 : 0) + affV(it, 'pierce'), r: 5 };
        if (it.b === 'battle') { o = { weak: it.sp === 'scope' ? 2.0 : d.weak, wz: d.wz, life: d.life * (it.sp === 'scope' ? 1.4 : 1) }; if (it.sp === 'elem') { const el = ['fire', 'ice', 'bolt'][(wrt(it).ec = ((wrt(it).ec || 0) + 1) % 3)]; o.elem = el; if (el === 'fire') o.burnD = d.dmg * 0.3; if (el === 'bolt') o.onHit = (b, e) => chainLightning(e.x, e.y, 1, b.dmg * 0.5, 'p', null); } }
        if (it.b === 'mg' && it.sp === 'ap') o = { pierce: 1 + affV(it, 'pierce'), dmg: d.dmg * ws.mul * 1.2 };
        if (it.b === 'sniper') o = { kind: 'snipe', weak: it.sp === 'weak' ? 3 : d.weak, wz: d.wz * (it.sp === 'weak' ? 1.5 : 1), ap: it.sp === 'ap', heavyM: (it.sp === 'ap' ? 1.5 : 1) * (d.heavyM || 1), r: 5 };
        shot(a, o);
        SFX.play(it.b === 'sniper' ? 'scatter' : 'shot');
      }
    }
  }
  P._recoil = Math.min(1.5, P._recoil + st.recoil * (RS('w_recoil') && RAPID_GUNS[it.b] ? 0.7 : 1));
  if (st.recoil > 0.3) G.shake = Math.max(G.shake, st.recoil * 4);
  addFx('muzzle', mx, my, it.b === 'smg' ? 12 : 18, '#ffd27a', aim);
  refreshAmmoHud();
}
function railBeam(x, y, a, L, dmg, ws) {
  const ca = Math.cos(a), sa = Math.sin(a);
  let end = L;
  end = projRayLen(x, y, a, L); // 단단한 엄폐까지 (물·갈대·낮은 엄폐는 통과)
  for (const e of G.enemies) {
    if (e.dead || e.under) continue;
    const px = e.x - x, py = e.y - y, al = px * ca + py * sa; if (al < 0 || al > end) continue;
    if (Math.abs(-px * sa + py * ca) < e.r + 8) hurtEnemy(e, dmg * (Math.random() < ws.crit ? 2 : 1), 'bolt', 'p', { ap: true, sx: x, sy: y, gun: true });
  }
  G.fx.push({ k: 'trail', x, y, x2: x + ca * end, y2: y + sa * end, t: 0.25, t0: 0.25, col: '#bff4ff' });
  G.fx.push({ k: 'trail', x, y, x2: x + ca * end, y2: y + sa * end, t: 0.12, t0: 0.12, col: '#ffffff' });
}

// ---------- 판타지 자동 공격 ----------
function autoUpdate(it, dt, P) {
  const w = wrt(it), st = wStats(it);
  w.lv = st.lv; w.evo = st.evo; w.it = it; w.st = st;
  if (P._down) return;
  const fn = AUTO_FN[it.b]; if (fn) fn(w, dt, P, st, it);
}
const autoWear = it => wearItem(it, 0.15);
const wdmg = (st, v) => v * st.mul * (Math.random() < st.crit ? 2 : 1);
function enemiesIn(x, y, r, f) { const out = []; for (const e of queryEnemies(x, y, r, G.tmp3)) if (!e.dead && !e.under && d2(e.x, e.y, x, y) < (r + e.r) ** 2 && (!f || f(e))) out.push(e); return out; }
function densest(list, rad) { let best = null, bn = -1; for (const e of list) { let n = 0; for (const o of list) if (d2(o.x, o.y, e.x, e.y) < rad * rad) n++; if (n > bn) { bn = n; best = e; } } return best; }
const AUTO_FN = {
  // 번개창: 적이 밀집한 곳을 우선
  spear(w, dt, P, st, it) {
    w._t = (w._t || 0) - dt;
    if (w._t <= 0) {
      const R = 440 * st.rangeM, list = enemiesIn(P.x, P.y, R);
      if (list.length) {
        w._t = (1.15 - 0.06 * w.lv) * G.ps.cdr * st.cdm * (it.sp === 'over' ? 1.25 : 1);
        const n = w.lv >= 4 ? 2 : 1, chains = Math.floor((w.lv + 1) / 2) + G.ps.chain + (w.evo ? 1 : 0) + st.chainX, dmg = wdmg(st, 16 + 7 * w.lv);
        const tg = [densest(list, 120)]; if (n > 1) { const o = list.filter(e => e !== tg[0]); if (o.length) tg.push(densest(o, 120)); }
        for (const t of tg) {
          const a = Math.atan2(t.y - P.y, t.x - P.x);
          proj({ kind: 'spear', x: P.x, y: P.y, vx: Math.cos(a) * 950, vy: Math.sin(a) * 950, r: 8, dmg, elem: 'bolt', src: 'p', life: 0.7, homing: t, leech: st.leech, chillA: st.slowA,
            onHit: (b, e) => { chainLightning(e.x, e.y, chains, dmg * 0.6 * (it.sp === 'over' ? 1.6 : 1), 'p', null);
              if (it.sp === 'split' && !b.child) for (const o of enemiesIn(e.x, e.y, 260, x => x !== e).slice(0, 2)) { const a2 = Math.atan2(o.y - e.y, o.x - e.x); proj({ kind: 'spear', child: true, x: e.x, y: e.y, vx: Math.cos(a2) * 900, vy: Math.sin(a2) * 900, r: 6, dmg: dmg * 0.5, elem: 'bolt', src: 'p', life: 0.5, homing: o, onHit: (b2, e2) => chainLightning(e2.x, e2.y, 1, dmg * 0.35, 'p', null) }); } } });
        }
        SFX.play('zap'); autoWear(it);
      }
    }
    if (w.evo) {
      w._e = (w._e || 2) - dt;
      if (w._e <= 0) { w._e = 3.6 * G.ps.cdr; const ts = nearestN(P.x, P.y, 520, 12); for (let k = 0; k < Math.min(5, ts.length); k++) { const t = ts.splice(randi(0, ts.length - 1), 1)[0]; lightningStrike(t.x, t.y, (110 + 10 * w.lv) * st.mul, 75, 'p'); } }
    }
  },
  censer(w, dt, P, st, it) {
    const orbit = it.sp === 'orbit';
    const n = 2 + Math.floor(w.lv / 2) + (w.evo ? 2 : 0) + (orbit ? 1 : 0) + st.chainX, R0 = (85 + 6 * w.lv) * st.rangeM, orbR = w.evo ? 19 : 14;
    const R = orbit ? R0 * (0.75 + 0.45 * (0.5 + 0.5 * Math.sin(G.t * 1.6))) : R0;
    w._a = (w._a || 0) + dt * 2.8 / st.cdm;
    w._orbs = w._orbs || []; w._orbs.length = n;
    let boost = 1;
    if (w.evo) for (const s of S.structs) if (s.type === 'gen' && !s.wreck && d2(s.x, s.y, P.x, P.y) < 300 * 300) { boost = 1.4; break; }
    const dmg = (9 + 4 * w.lv) * boost * st.mul;
    w._p = (w._p || 0) - dt; const drop = w.evo && w._p <= 0; if (drop) w._p = 1.2;
    w._f = (w._f || 2.5) - dt; const boom = it.sp === 'fuel' && w._f <= 0; if (boom) w._f = 2.5;
    for (let i = 0; i < n; i++) {
      const ang = w._a + i * TAU / n, ox = P.x + Math.cos(ang) * R, oy = P.y + Math.sin(ang) * R;
      w._orbs[i] = [ox, oy, orbR];
      if (drop) G.patches.push({ x: ox, y: oy, r: 42, t: 2.6, dps: 16 + 3 * w.lv, src: 'p' });
      if (boom) explode(ox, oy, 60, dmg * 1.5, 'fire', 'p');
      for (const e of queryEnemies(ox, oy, orbR, G.tmp)) {
        if (e.dead || e.under || d2(ox, oy, e.x, e.y) > (orbR + e.r) ** 2) continue;
        if ((e._hc || 0) > G.t) continue;
        e._hc = G.t + 0.35;
        hurtEnemy(e, dmg * (Math.random() < st.crit ? 2 : 1), 'fire', 'p', { kb: 25, sx: P.x, sy: P.y, burnD: dmg * 0.38 * st.durM });
        if (Math.random() < 0.05) autoWear(it);
      }
    }
  },
  // 서리의 인장: 플레이어에게 다가오는 적을 우선
  frostseal(w, dt, P, st, it) {
    w._t = (w._t || 0) - dt; if (w._t > 0) return;
    const list = enemiesIn(P.x, P.y, 400 * st.rangeM); if (!list.length) return;
    let best = null, bs = -1e9;
    for (const e of list) { const dx = P.x - e.x, dy = P.y - e.y, dl = Math.hypot(dx, dy) || 1, close = ((e.vx || 0) * dx + (e.vy || 0) * dy) / dl; const s = close - dl * 0.15; if (s > bs) { bs = s; best = e; } }
    w._t = 1.1 * G.ps.cdr * st.cdm;
    const a = Math.atan2(best.y - P.y, best.x - P.x), dmg = wdmg(st, 14 + 5 * w.lv);
    if (it.sp === 'lance') proj({ kind: 'icelance', x: P.x, y: P.y, vx: Math.cos(a) * 900, vy: Math.sin(a) * 900, r: 9, dmg: dmg * 2.5, elem: 'ice', src: 'p', life: 0.6, pierce: 99, chillA: 45 });
    else for (let k = -1; k <= 1; k++) { const aa = a + k * 0.22; proj({ kind: 'ice', x: P.x, y: P.y, vx: Math.cos(aa) * 800, vy: Math.sin(aa) * 800, r: 7, dmg, elem: 'ice', src: 'p', life: 0.6, chillA: 35 + st.slowA,
      onHit: it.sp === 'glacier' ? (b, e) => G.zones.push({ k: 'icefloor', x: e.x, y: e.y, r: 60, t: 3 * st.durM, t0: 3 * st.durM }) : null }); }
    SFX.play('zap'); autoWear(it);
  },
  // 공허의 서: 표식이 많이 쌓인 적을 우선
  voidtome(w, dt, P, st, it) {
    w._t = (w._t || 0) - dt; if (w._t > 0) return;
    const list = enemiesIn(P.x, P.y, 420 * st.rangeM); if (!list.length) return;
    let best = null, bs = -1e9; for (const e of list) { const s = (e.voidN || 0) * 1000 - d2(e.x, e.y, P.x, P.y) * 0.001; if (s > bs) { bs = s; best = e; } }
    w._t = 0.5 * G.ps.cdr * st.cdm;
    G.bolts.push({ pts: [[P.x, P.y - 10], [(P.x + best.x) / 2 + rand(-20, 20), (P.y + best.y) / 2 + rand(-20, 20)], [best.x, best.y]], t: 0.18, col: '#c27aff' });
    best.voidN = (best.voidN || 0) + 1 + (st.chainX ? 1 : 0); best.voidT = 6;
    hurtEnemy(best, wdmg(st, 6 + 2 * w.lv), 'abyss', 'p');
    if (best.voidN >= 5 && !best.dead) voidBurst(best, w, st, it);
    else if (best.voidN >= 5) voidBurst(best, w, st, it);
    if (Math.random() < 0.3) autoWear(it);
  },
  // 가시의 왕관: 가장 큰 무리 아래
  thorns(w, dt, P, st, it) {
    w._t = (w._t || 0) - dt; if (w._t > 0) return;
    const list = enemiesIn(P.x, P.y, 380 * st.rangeM, e => !e.air); if (!list.length) return;
    w._t = 2.4 * G.ps.cdr * st.cdm;
    const c = densest(list, 110), dmg = (18 + 6 * w.lv) * st.mul * (it.sp === 'venom' ? 1.5 : 1), T = 2 * st.durM;
    if (it.sp === 'hedge') { const a = Math.atan2(c.y - P.y, c.x - P.x), mx = (P.x + c.x) / 2, my = (P.y + c.y) / 2; for (let k = -2; k <= 2; k++) G.zones.push({ k: 'thorn', x: mx + Math.cos(a + Math.PI / 2) * k * 55, y: my + Math.sin(a + Math.PI / 2) * k * 55, r: 34, t: T * 1.5, t0: T * 1.5, dmg, tick: 0, venom: false, root: true }); }
    else G.zones.push({ k: 'thorn', x: c.x, y: c.y, r: 75, t: T, t0: T, dmg, tick: 0, venom: it.sp === 'venom', root: true });
    SFX.play('break'); autoWear(it);
  },
  // 영혼 등불: 처치 가능한 약한 적 우선
  lantern(w, dt, P, st, it) {
    w.souls = w.souls || 0;
    if (it.sp === 'legion' && w.souls > 0) { w._la = (w._la || 0) + dt * 3; for (let i = 0; i < w.souls; i++) { const a = w._la + i / w.souls * TAU, x = P.x + Math.cos(a) * 55, y = P.y + Math.sin(a) * 55; for (const e of queryEnemies(x, y, 10, G.tmp)) if (!e.dead && !e.under && d2(e.x, e.y, x, y) < (e.r + 9) ** 2 && (e._lc || 0) < G.t) { e._lc = G.t + 0.5; hurtEnemy(e, (6 + 2 * w.lv) * st.mul, 'abyss', 'p'); } } }
    w._t = (w._t || 0) - dt; if (w._t > 0) return;
    const list = enemiesIn(P.x, P.y, 400 * st.rangeM); if (!list.length) return;
    let best = list[0]; for (const e of list) if (e.hp < best.hp) best = e;
    w._t = 0.9 * G.ps.cdr * st.cdm;
    const a = Math.atan2(best.y - P.y, best.x - P.x), dmg = wdmg(st, 16 + 6 * w.lv);
    proj({ kind: 'ghost', x: P.x, y: P.y - 12, vx: Math.cos(a) * 520, vy: Math.sin(a) * 520, r: 8, dmg, elem: 'abyss', src: 'p', life: 1.2, homing: best,
      onHit: (b, e) => { if (it.sp === 'reaper' && !e.dead && !e.elite && !ENEMIES[e.type].still && !isBossE(e) && e.hp < e.maxhp * 0.12) { e.hp = 0; killEnemy(e, 'abyss', 'p'); addText(e.x, e.y - 20, '수확', '#c27aff', 1); }
        if (e.dead) { w.souls = Math.min(10, w.souls + 1); if (w.souls >= 10) { w.souls = 0; explode(P.x, P.y, 220, (60 + 20 * w.lv) * st.mul, 'abyss', 'p'); addFx('nova', P.x, P.y, 220, '#c27aff'); SFX.play('nova'); } } } });
    autoWear(it);
  },
  // 월광 차크람: 가장 먼 적 방향으로 던져 왕복
  chakram(w, dt, P, st, it) {
    w._t = (w._t || 0) - dt; if (w._t > 0) return;
    const R = 420 * st.rangeM, list = enemiesIn(P.x, P.y, R); if (!list.length) return;
    let far = list[0]; for (const e of list) if (d2(e.x, e.y, P.x, P.y) > d2(far.x, far.y, P.x, P.y)) far = e;
    w._t = 1.6 * G.ps.cdr * st.cdm;
    const a = Math.atan2(far.y - P.y, far.x - P.x), dmg = wdmg(st, 20 + 7 * w.lv);
    const dirs = it.sp === 'twin' ? [a, a + Math.PI] : [a];
    for (const d of dirs) G.chakrams.push({ x: P.x, y: P.y, a: d, t: 0, out: Math.min(R, Math.sqrt(d2(far.x, far.y, P.x, P.y)) + 40), dmg, hit: new Set(), ph: 0, cres: it.sp === 'crescent', ang: d });
    autoWear(it);
  },
  // 천둥의 종: 주변 전체에 충격파
  bell(w, dt, P, st, it) {
    w._t = (w._t || 0) - dt; if (w._t > 0) return;
    const R = 220 * st.rangeM, list = enemiesIn(P.x, P.y, R); if (!list.length) return;
    w._t = 3.2 * G.ps.cdr * st.cdm;
    const dmg = wdmg(st, 22 + 8 * w.lv);
    for (const e of list) { hurtEnemy(e, dmg, 'bolt', 'p', { kb: it.sp === 'tremor' ? 40 : 110, sx: P.x, sy: P.y }); if (it.sp === 'tremor') stunE(e, 0.8); }
    if (st.chainX) chainLightning(P.x, P.y, 2 + st.chainX, dmg * 0.5, 'p', null);
    if (it.sp === 'reso') for (const s of S.structs) if (s.type === 'tesla' && !s.wreck && d2(s.x, s.y, P.x, P.y) < (R + 120) ** 2) s._cd = 0;
    addFx('nova', P.x, P.y, R, '#8fe0ff'); G.zones.push({ k: 'bellring', x: P.x, y: P.y, r: R, t: 0.4, t0: 0.4 }); SFX.play('nova'); autoWear(it);
  },
  // 시간의 모래시계: 가장 빠른 적 무리
  hourglass(w, dt, P, st, it) {
    w._t = (w._t || 0) - dt; if (w._t > 0) return;
    const list = enemiesIn(P.x, P.y, 380 * st.rangeM); if (!list.length) return;
    let best = list[0]; for (const e of list) if (e.spd > best.spd) best = e;
    w._t = 6 * G.ps.cdr * st.cdm;
    const z = { k: 'time', x: best.x, y: best.y, r: 130 * st.rangeM, t: 3 * st.durM, t0: 3 * st.durM, acc: 0, dmg: (30 + 10 * w.lv) * st.mul, haste: it.sp === 'haste' };
    G.zones.push(z);
    if (it.sp === 'stasis') for (const e of enemiesIn(z.x, z.y, z.r)) if (!e.still && !isBossE(e)) stunE(e, 1.2);
    SFX.play('nova'); autoWear(it);
  },
  // 수정 정령: 플레이어 근처 위협 우선, 독액 차단
  sprite(w, dt, P, st, it) {
    const n = it.sp === 'twin' ? 2 : 1;
    w.pets = w.pets || []; while (w.pets.length < n) w.pets.push({ x: P.x, y: P.y, cd: 0, bl: 0 }); w.pets.length = n;
    w.pets.forEach((p, i) => {
      const a = G.t * 1.4 + i * Math.PI, tx = P.x + Math.cos(a) * 46, ty = P.y + Math.sin(a) * 30 - 26;
      p.x = lerp(p.x, tx, Math.min(1, dt * 6)); p.y = lerp(p.y, ty, Math.min(1, dt * 6));
      p.cd -= dt; p.bl -= dt;
      if (p.cd <= 0) {
        const list = enemiesIn(P.x, P.y, 300 * st.rangeM);
        if (list.length) { let best = list[0]; for (const e of list) if (d2(e.x, e.y, P.x, P.y) < d2(best.x, best.y, P.x, P.y)) best = e;
          p.cd = 0.6 * G.ps.cdr * st.cdm; const aa = Math.atan2(best.y - p.y, best.x - p.x);
          proj({ kind: 'crystal', x: p.x, y: p.y, vx: Math.cos(aa) * 900, vy: Math.sin(aa) * 900, r: 5, dmg: wdmg(st, 10 + 4 * w.lv), elem: 'phys', src: 'p', life: 0.45, leech: st.leech });
          if (Math.random() < 0.3) autoWear(it); }
      }
      if (p.bl <= 0) for (let k = G.projs.length - 1; k >= 0; k--) { const b = G.projs[k]; if (b.kind === 'glob' && d2(b.x, b.y, P.x, P.y) < 90 * 90) { G.projs.splice(k, 1); addFx('ring', b.x, b.y, 20, '#c8f0ff'); p.bl = it.sp === 'bulwark' ? 1.25 : 2.5; if (it.sp === 'bulwark') P._shield = Math.min(60, (P._shield || 0) + 15); break; } }
    });
  },
};
function voidBurst(e, w, st, it) {
  const x = e.x, y = e.y; e.voidN = 0;
  addFx('nova', x, y, 95, '#c27aff'); SFX.play('boom');
  for (const o of enemiesIn(x, y, 95)) { hurtEnemy(o, (40 + 14 * w.lv) * st.mul * 0.9, 'abyss', 'p'); if (it.sp === 'collapse' && o !== e && !o.dead) { o.voidN = (o.voidN || 0) + 2; o.voidT = 6; } }
  if (it.sp === 'siphon') S.player.hp = Math.min(G.ps.maxhp, S.player.hp + 4);
}
// 적 상태 이상
function stunE(e, t) { if (e.type === 'boss') { e.stun = Math.max(e.stun || 0, t * 0.3); return; } if (e.still || e.type === 'guardian' || e.type === 'queen') return; e.stunT = Math.max(e.stunT || 0, t); }
function pinE(e, t) { if (e.still) return; if (ENEMIES[e.type].heavy || isBossE(e)) { e.slowT = Math.max(e.slowT || 0, t); e.slowF = 0.3; } else e.pinT = Math.max(e.pinT || 0, t); }

// ---------- 회복품 · 투척 ----------
function useMed() {
  const P = S.player, id = S.inv.q.med; if (!id || P._down || (P._useT || 0) > 0) return;
  if (!countItem('med', id)) { notifyOnce('nomed', `${MEDS[id].name}이(가) 없다.`, 'warn'); return; }
  const M = MEDS[id]; P._useT = M.use * (RS('c_medic') ? 0.7 : 1); P._useT0 = P._useT; P._useName = M.name;
  P._useFn = () => {
    if (!takeOne('med', id)) return;
    const mm = G.ps.medMul;
    switch (id) {
      case 'medkit': P._kitT = 2; break;
      case 'medkit2': P.hp = Math.min(G.ps.maxhp, P.hp + 90 * mm); P._poison = 0; break;
      case 'bandage': P.hp = Math.min(G.ps.maxhp, P.hp + 15 * mm); break;
      case 'stim': P._stimT = 8; P._stimEnd = true; break;
      case 'ampoule': P._ampT = 15; break;
      case 'battery': P._dashCd = 0; P._qCd = 0; S.ult = Math.min(100, S.ult + 20); { const g = handGun(); if (g) g.mag = gunStats(g).mag; } break;
      case 'antidote': P._poison = 0; P._antiT = 20; break;
      case 'revive': P._reviveT = 90; break;
    }
    addFx('ring', P.x, P.y, 40, '#7cd67c'); SFX.play('pick'); addText(P.x, P.y - 34, M.name, '#9be15d', 0.9);
    refreshQuickHud();
  };
}
function throwItem() {
  const P = S.player, id = S.inv.q.thr; if (!id || P._down || gunBlocked()) return;
  if (!countItem('thr', id)) { notifyOnce('nothr', `${THROWS[id].name}이(가) 없다.`, 'warn'); return; }
  if ((P._thrCd || 0) > G.t) return;
  takeOne('thr', id); P._thrCd = G.t + 0.6;
  const mw = screenToWorld(INPUT.mx, INPUT.my), a = Math.atan2(mw.y - P.y, mw.x - P.x), L = Math.min(430, Math.hypot(mw.x - P.x, mw.y - P.y));
  G.thrown.push({ id, x: P.x, y: P.y, sx: P.x, sy: P.y, tx: P.x + Math.cos(a) * L, ty: P.y + Math.sin(a) * L, t: 0, dur: 0.3 + L / 900, fuse: THROWS[id].fuse, landed: false, stick: null });
  SFX.play('dash'); refreshQuickHud();
}
function updateThrown(dt) {
  for (let i = G.thrown.length - 1; i >= 0; i--) {
    const g = G.thrown[i];
    if (!g.landed) {
      g.t += dt; const k = Math.min(1, g.t / g.dur); g.x = lerp(g.sx, g.tx, k); g.y = lerp(g.sy, g.ty, k); g.h = Math.sin(k * Math.PI) * 70;
      if (g.id === 'sticky') { const e = nearestEnemy(g.x, g.y, 24); if (e && k > 0.15) { g.stick = e; g.landed = true; addText(e.x, e.y - 30, '부착!', '#ffd36a', 0.9); } }
      if (k >= 1) { g.landed = true; g.h = 0; if (g.fuse <= 0) { detonate(g); G.thrown.splice(i, 1); } }
      continue;
    }
    if (g.stick && !g.stick.dead) { g.x = g.stick.x; g.y = g.stick.y; }
    g.fuse -= dt; if (g.fuse <= 0) { detonate(g); G.thrown.splice(i, 1); }
  }
}
function detonate(g) {
  const T = THROWS[g.id], x = g.x, y = g.y, r = T.r;
  switch (g.id) {
    case 'frag': explode(x, y, r, 120, 'phys', 'p'); SFX.play('boom'); break;
    case 'molotov': G.patches.push({ x, y, r, t: 5, dps: 30, src: 'p' }); addFx('boom', x, y, r, '#ff7a2a'); SFX.play('boom'); break;
    case 'ice': for (const e of enemiesIn(x, y, r)) { if (isBossE(e) || e.still) addChill(e, 60); else { e.frozen = e.elite ? 1.2 : 2.5; } hurtEnemy(e, 25, 'ice', 'p'); } addFx('ring', x, y, r, '#bdf0ff'); addFx('nova', x, y, r, '#bdf0ff'); SFX.play('nova'); break;
    case 'shock': for (const e of enemiesIn(x, y, r)) { hurtEnemy(e, 60, 'bolt', 'p'); chainLightning(e.x, e.y, 3, 25, 'p', null); } addFx('nova', x, y, r, '#8fe0ff'); SFX.play('zap'); break;
    case 'acid': G.zones.push({ k: 'acid', x, y, r, t: 6, t0: 6, dps: 14 }); addFx('splat', x, y, 40, '#b8ff5a'); SFX.play('break'); break;
    case 'emp': for (const e of enemiesIn(x, y, r)) { e.shieldHp = 0; stunE(e, 2); if (e.air) { e.grounded = 2; } hurtEnemy(e, 20, 'bolt', 'p'); } addFx('nova', x, y, r, '#7fe0ff'); G.zones.push({ k: 'emp', x, y, r, t: 0.5, t0: 0.5 }); SFX.play('zap'); break;
    case 'flare': G.lures.push({ x, y, t: 8, r }); G.zones.push({ k: 'flare', x, y, r: 30, t: 8, t0: 8 }); SFX.play('alarm'); break;
    case 'sticky': explode(x, y, r, 320, 'phys', 'p'); G.shake = Math.max(G.shake, 8); SFX.play('boom'); break;
    case 'smoke': G.zones.push({ k: 'smoke', x, y, r, t: 9, t0: 9 }); SFX.play('dash'); break;
    case 'grav': G.zones.push({ k: 'grav', x, y, r, t: 3, t0: 3 }); SFX.play('nova'); break;
  }
}
const inSmoke = (x, y) => G.zones.some(z => z.k === 'smoke' && d2(x, y, z.x, z.y) < z.r * z.r);
function updateZones(dt) {
  const P = S.player;
  for (let i = G.zones.length - 1; i >= 0; i--) {
    const z = G.zones[i]; z.t -= dt;
    if (z.k === 'thorn') { z.tick -= dt; if (z.tick <= 0) { z.tick = 0.5; for (const e of enemiesIn(z.x, z.y, z.r, e => !e.air)) { hurtEnemy(e, z.dmg * 0.5, z.venom ? 'poison' : 'phys', 'p'); if (z.root && !e._rooted) { pinE(e, 0.6); e._rooted = true; } if (z.venom) e.burnT = 0; } } }
    else if (z.k === 'acid') { for (const e of enemiesIn(z.x, z.y, z.r, e => !e.air)) { e.corrT = Math.max(e.corrT || 0, 0.5); e.corrM = Math.max(e.corrM || 1, 1.35); e.hp -= z.dps * dt; if (e.hp <= 0 && !e.dead) killEnemy(e, 'poison', z.src || 'p'); } }
    else if (z.k === 'icefloor') { for (const e of enemiesIn(z.x, z.y, z.r, e => !e.air)) addChill(e, 40 * dt); }
    else if (z.k === 'grav') { for (const e of enemiesIn(z.x, z.y, z.r)) { if (e.still || e.type === 'boss') continue; const a = Math.atan2(z.y - e.y, z.x - e.x), d = Math.sqrt(d2(e.x, e.y, z.x, z.y)); if (d > 14) { e.kbx += Math.cos(a) * 900 * dt; e.kby += Math.sin(a) * 900 * dt; } } if (z.t <= 0) explode(z.x, z.y, 90, 50, 'abyss', 'p'); }
    else if (z.k === 'time') {
      for (const e of enemiesIn(z.x, z.y, z.r)) { e.slowT = Math.max(e.slowT || 0, 0.2); e.slowF = Math.min(e.slowF || 1, 0.55); if (!e._tz) { e._tz = z; e._thp = e.hp; } }
      if (z.haste && enemiesIn(z.x, z.y, z.r).length) P._hasteT = 0.3;
      if (z.t <= 0) { let acc = 0; for (const e of G.enemies) if (e._tz === z) { acc += Math.max(0, (e._thp || e.hp) - e.hp); e._tz = null; } explode(z.x, z.y, z.r, z.dmg + acc * 0.22, 'abyss', 'p'); addFx('nova', z.x, z.y, z.r, '#ffd36a'); }
    }
    if (z.t <= 0) G.zones.splice(i, 1);
  }
  for (let i = G.lures.length - 1; i >= 0; i--) { G.lures[i].t -= dt; if (G.lures[i].t <= 0) G.lures.splice(i, 1); }
  for (let i = G.tethers.length - 1; i >= 0; i--) { const t = G.tethers[i]; t.t -= dt; if (t.t <= 0 || t.e.dead) { G.tethers.splice(i, 1); continue; } if (t.e.condT > 0) { t.e.condT -= dt; t.ct = (t.ct || 0) - dt; if (t.ct <= 0) { t.ct = 0.5; chainLightning(t.e.x, t.e.y, 2, 20 * G.ps.dmg, 'p', null); } } }
  // 차크람
  for (let i = G.chakrams.length - 1; i >= 0; i--) {
    const c = G.chakrams[i]; c.t += dt; c.ph += dt * 20;
    let x, y;
    if (c.cres) { const k = c.t / 1.4; if (k >= 1) { G.chakrams.splice(i, 1); continue; } const R = c.out * Math.sin(k * Math.PI); x = P.x + Math.cos(c.ang + k * TAU) * R; y = P.y + Math.sin(c.ang + k * TAU) * R; }
    else { const T = c.out / 700; if (c.t < T) { x = c.x + Math.cos(c.a) * 700 * c.t; y = c.y + Math.sin(c.a) * 700 * c.t; c.lx = x; c.ly = y; } else { if (!c.back) { c.back = true; c.hit.clear(); } const a = Math.atan2(P.y - c.ly, P.x - c.lx); c.lx += Math.cos(a) * 820 * dt; c.ly += Math.sin(a) * 820 * dt; x = c.lx; y = c.ly; if (d2(x, y, P.x, P.y) < 30 * 30) { G.chakrams.splice(i, 1); continue; } } }
    c.cx = x; c.cy = y;
    for (const e of queryEnemies(x, y, 18, G.tmp)) if (!e.dead && !e.under && !c.hit.has(e) && d2(e.x, e.y, x, y) < (e.r + 16) ** 2) { c.hit.add(e); hurtEnemy(e, c.dmg, 'phys', 'p', { sx: x, sy: y }); }
  }
}

// ---------- 사망 · 회수 ----------
// playerDowned 에서 호출: 미반출 전리품은 사망 위치에 남고, 장착 장비는 내구도 -25
function onDownedLoot(x, y) {
  const I = S.inv, raw = I.bag.filter(it => it.raw);
  I.bag = I.bag.filter(it => !it.raw);
  for (const w of I.eq.w) if (w) wearItem(w, 25); if (I.eq.armor) wearItem(I.eq.armor, 25);
  if (!raw.length) return 0;
  if (G.dg) { const en = dungeonPoi(G.dg.id); x = en.x; y = en.y + 60; }
  S.lootBags.push({ id: 'lb' + Date.now() % 1e7, x, y, items: raw, t: S.time, exp: S.time + 20 * 60 });
  if (S.lootBags.length > 3) { const lost = S.lootBags.shift(); logEvent(`가장 오래된 전리품 가방(${lost.items.length}개)이 사라졌다.`, 'bad'); }
  return raw.length;
}
function updateLootBags() { const n = S.lootBags.length; S.lootBags = S.lootBags.filter(b => b.exp > S.time); if (S.lootBags.length < n) logEvent('회수하지 못한 전리품 가방이 영구적으로 사라졌다.', 'bad'); }
function recoverBag(b) {
  let n = 0;
  for (let i = b.items.length - 1; i >= 0; i--) { if (bagAdd(b.items[i])) { b.items.splice(i, 1); n++; } }
  if (!b.items.length) S.lootBags.splice(S.lootBags.indexOf(b), 1);
  notify(n ? `전리품 ${n}개 회수${b.items.length ? ` — 가방이 가득 차 ${b.items.length}개는 남았다` : ''}` : '가방에 빈 칸이 없다.', n ? 'good' : 'warn');
  SFX.play('pick'); saveGame(true);
}

// ---------- 바닥 아이템 ----------
function dropItemAt(it, x, y, own) { G.pickups.push({ k: 'item', item: it, x, y, v: 0, t: 0, vx: rand(-40, 40), vy: rand(-40, 40), own: own ? 1 : 0 }); }
// 직접 버린 물건: 바라보는 방향 앞쪽에 내려놓고, 지휘관이 한 번 멀어지기 전까지는 다시 줍지 않는다
function dropOwnAt(it, k) { const P = S.player, a = P._aim ?? P._lastDir ?? Math.PI / 2, r = 80 + (k || 0) % 4 * 18, s = ((k || 0) % 5 - 2) * 0.35; dropItemAt(it, P.x + Math.cos(a + s) * r, P.y + Math.sin(a + s) * r, true); }
function pickupItem(p) {
  const it = p.item;
  if (!bagAdd(it)) { notifyOnce('bagfull', '가방이 가득 찼다 — [Tab] 에서 버리거나 거점으로 반출하라.', 'warn'); p.full = G.t; return false; }
  const rare = (it.r || 0) >= 2;
  notify(`획득: ${itemName(it)}${it.n > 1 ? ' ×' + it.n : ''}${it.k === 'bp' ? ' — 본진에서 등록하면 영구 해금' : ''}`, rare || it.k === 'bp' ? 'good' : 'info');
  addText(S.player.x, S.player.y - 44, itemName(it), itemCol(it), rare ? 1.1 : 0.85);
  if (rare) SFX.play('level'); else SFX.play('pick');
  return true;
}
