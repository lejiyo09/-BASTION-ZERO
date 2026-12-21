'use strict';
// ============================================================
// 전리품 — 적 종류별 드롭 테이블, 폐허 상자 · 던전 · 보스 고유 보상, 탄약 픽업,
// 설계도(실물 아이템) → 본진 등록 → 영구 해금
// ============================================================
function lootFamily(x, y) { return BIOME_LOOT[SECTORS[sectorAt(x, y)].biome] || 'mil'; }
// 계열 테이블에서 아이템 하나. kind 를 정하지 않으면 가중치로 고른다
function rollLoot(fam, o) {
  o = o || {};
  const T = LOOT[fam] || LOOT.mil, luck = (o.luck || 0) + (G.ps && G.ps.lootLuck || 0);
  const kind = o.kind || wpick(o.w || { wpn: 3, arm: 2, thr: 3, med: 3, bp: 1.2, mod: 0.6, fpart: 1.2, tmod: 0.6, pack: 0.3 });
  const rar = Math.min(4, Math.max(o.minR || 0, rollRarity(luck)));
  switch (kind) {
    case 'wpn': { // 마법 장비는 떨어지지 않는다 (단조 전용). 실총은 등급 대신 장소에 맞는 부착물 구성으로 차이가 난다
      const g = T.wpn.filter(w => GUN[w]), id = Math.random() < 0.55 && FA_LOOT[fam] ? pick(FA_LOOT[fam]) : pick(g.length ? g : ['usp45']);
      return FA_MODEL[id] ? faRandomFit(newItem('wpn', id, 0), fam, rar * 0.1) : newItem('wpn', id, rar); }
    case 'fpart': return faRollPart(fam);
    case 'arm': { let b = pick(T.arm); if (ARMORS[b].proto && rar < 3) b = 'plate'; return newItem('arm', b, ARMORS[b].proto ? Math.max(rar, 4) : rar); }
    case 'thr': return newItem('thr', pick(T.thr), 0, { n: randi(1, 3) });
    case 'med': return newItem('med', pick(T.med), 0, { n: randi(1, 2) });
    case 'bp': { const pool = T.bp.filter(k => !bpKnown(k)); return newItem('bp', pick(pool.length ? pool : T.bp)); }
    case 'mod': return newItem('mod', pick(Object.keys(MODULES)), 2);
    case 'tmod': return newItem('tmod', pick(Object.keys(TMODS)), 2);
    case 'pack': return newItem('pack', rar >= 3 ? 'pack3' : rar >= 1 ? 'pack2' : 'pack1', rar);
  }
  return null;
}
// 시설 설계도는 연구소에 등록(도면 해석 대기)된 것도 '이미 가진 것'으로 본다
function bpKnown(tg) { const [k, id] = tg.split(':'); return k === 'struct' ? !!(S.unlocks[id] || (S.research && S.research.bpq && S.research.bpq[id])) : !!S.bpReg[tg]; }
function spill(items, x, y) { for (const it of items) if (it) dropItemAt(it, x + rand(-30, 30), y + rand(-30, 30)); }
function dropAmmo(x, y, fam) {
  // 장착한 총기의 탄약을 우선 (없으면 지역 계열)
  const want = S.inv.eq.w.filter(isGun).map(w => GUN[w.b].ammo);
  const type = want.length && Math.random() < 0.75 ? pick(want) : pick(LOOT[fam].ammo);
  if (Math.random() < (fam === 'mil' || fam === 'lab' ? 0.16 : 0.08)) { const x2 = faRollSpecialAmmo(); if (x2) { G.pickups.push({ k: 'ammo', a: x2.a, v: x2.v, x, y, t: 0, vx: rand(-60, 60), vy: rand(-60, 60) }); return; } } // 특수탄 (장착한 총 구경)
  G.pickups.push({ k: 'ammo', a: type, v: Math.max(1, Math.round(AMMO[type].pack * rand(0.6, 1.1) * resAmmoPackMul(type))), x, y, t: 0, vx: rand(-60, 60), vy: rand(-60, 60) });
}
// killEnemy 에서 호출
function enemyLoot(e, src) {
  if (G.dg && e.dg && !e.warden && Math.random() > 0.5) return; // 던전 잡몹은 덜 떨어뜨린다
  const fam = G.dg ? (DUN_FAM[G.dg.id] || 'mil') : lootFamily(e.x, e.y), t = e.type;
  if (t === 'boss') { bossLoot(e); return; }
  if (t === 'guardian') { guardianLoot(e); return; }
  if (t === 'queen') return; // queenKilled 가 고유 보상을 떨어뜨린다
  if (t === 'nest') {
    if (Math.random() < 0.08) giveEss(1, e.x, e.y);
    // 야외 전리품은 줄이고 총·도면은 건물 수색 위주로
    const items = Math.random() < 0.45 ? [rollLoot(fam, { kind: Math.random() < 0.15 ? 'bp' : pick(['wpn', 'arm']), minR: 1 })] : [];
    if (Math.random() < 0.35) items.push(rollLoot(fam, { w: { thr: 2, med: 2, tmod: 0.5, mod: 0.5 } }));
    spill(items, e.x, e.y); dropAmmo(e.x, e.y, fam); dropAmmo(e.x + 20, e.y, fam); return;
  }
  if (e.warden) { spill([rollLoot(fam, { kind: pick(['wpn', 'arm']), minR: 2, luck: 0.6 }), rollLoot(fam, { kind: 'bp' })], e.x, e.y); return; }
  if (e.elite) {
    if (Math.random() < 0.12) giveEss(1, e.x, e.y);
    const r = Math.random(), ek = eliteLootKind(e);
    foeEliteReward(e);
    if (ek && r < 0.15) spill([rollLoot(fam, ek === 'wpn' || ek === 'arm' ? { kind: ek, minR: 1, luck: 0.4 } : ek === 'bp' ? { kind: 'bp' } : { w: { [ek]: 1, mod: 0.3 } })], e.x, e.y);
    else if (r < 0.08) spill([rollLoot(fam, { kind: Math.random() < 0.6 ? 'wpn' : 'arm', minR: 1, luck: 0.3 })], e.x, e.y);
    else if (r < 0.25) spill([rollLoot(fam, { w: { thr: 3, med: 3 } })], e.x, e.y);
    if (Math.random() < 0.6) dropAmmo(e.x, e.y, fam); return;
  }
  // 일반 적: 탄약 · 소모품 소량
  if (Math.random() < (RS('w_resupply') ? 0.08 : 0.06)) dropAmmo(e.x, e.y, fam);
  if (Math.random() < 0.005) spill([rollLoot(fam, { w: { thr: 1, med: 1.4 } })], e.x, e.y);
}
// 보스 · 수호자 고유 보상 (특정 장소에서만 얻는 고급 장비)
const BOSS_LOOT = {
  boss: { items: [['wpn', 'mg', 3], ['arm', 'bastion', 3]], bp: ['struct:quake', 'wpn:mg', 'arm:bastion'] },
  echo: { items: [['wpn', 'bell', 3], ['arm', 'insul', 3]], bp: ['struct:prism', 'wpn:bell', 'wpn:rail'] },
  plague: { items: [['wpn', 'thorns', 3], ['arm', 'biohaz', 3]], bp: ['struct:acid', 'wpn:thorns', 'med:medkit2'] },
  iron: { items: [['wpn', 'sniper', 3], ['arm', 'reso', 3]], bp: ['struct:rocket', 'struct:command', 'wpn:sniper'] },
};
// 마법 장비 자리에는 그 장비의 설계도가 대신 나온다
function lootItem(k, b, r) { if (k === 'wpn' && AUTO[b]) return newItem('bp', 'wpn:' + b); const it = newItem(k, b, r); return isFA(it) ? faRandomFit(it, 'mil', 0.45) : it; }
function bossLoot(e) {
  const L = BOSS_LOOT.boss, first = !S.lootFlags || !S.lootFlags.boss;
  S.lootFlags = S.lootFlags || {}; S.lootFlags.boss = true;
  giveEss(first ? 6 : 3, e.x, e.y, '파쇄자 처치');
  const items = [lootItem('wpn', L.items[0][1], first ? 3 : rollRarity(1) + 1), newItem('arm', L.items[1][1], first ? 3 : 2), newItem('bp', L.bp.find(b => !bpKnown(b)) || pick(L.bp)), newItem('tmod', pick(Object.keys(TMODS)), 2)];
  spill(items, e.x, e.y); for (let k = 0; k < 4; k++) dropAmmo(e.x + rand(-60, 60), e.y + rand(-60, 60), 'mil');
}
function guardianLoot(e) {
  const gk = e.arcG || (e.gk ? RELAYS[e.gk].guardian : 'iron'), L = BOSS_LOOT[gk] || BOSS_LOOT.iron;
  giveEss(4, e.x, e.y, '수호자 처치');
  const items = [lootItem(L.items[0][0], L.items[0][1], 3), lootItem(L.items[1][0], L.items[1][1], 2 + (Math.random() < 0.3 ? 1 : 0))];
  for (const b of L.bp) if (!bpKnown(b)) { items.push(newItem('bp', b)); break; }
  items.push(newItem('bp', pick(L.bp)));
  spill(items, e.x, e.y); dropAmmo(e.x, e.y, 'mil'); dropAmmo(e.x + 30, e.y, 'lab');
}
// 폐허 상자 (기존 lootCache 의 설계도 즉시 해금을 대체)
function cacheItems(c, i) {
  const fam = lootFamily(c.x, c.y), luck = c.hidden ? 0.8 : 0;
  const out = [rollLoot(fam, c.hidden ? { luck } : { w: { thr: 3, med: 3, arm: 1, wpn: 0.6 } })];
  if (Math.random() < (c.hidden ? 0.4 : 0.1)) out.push(rollLoot(fam, { kind: 'bp' }));
  spill(out, c.x, c.y); dropAmmo(c.x, c.y, fam);
  return out.filter(Boolean);
}
// 던전 보상 상자: 던전마다 고유 장비 · 설계도
const DUN_FAM = { lab: 'lab', vault: 'lab', hive: 'bio', forge: 'fac', armory: 'mil', reactor: 'abyss', mine: 'lab', undercity: 'fac' };
const DUN_LOOT = {
  lab: { uniq: ['wpn', 'voidtome'], bp: ['wpn:voidtome', 'struct:sonic', 'mod:m_amp'] },
  vault: { uniq: ['wpn', 'frostseal'], bp: ['wpn:frostseal', 'tmod:t_cryo', 'arm:reso'] },
  hive: { uniq: ['wpn', 'lantern'], bp: ['wpn:lantern', 'struct:dronebay', 'med:ampoule'] },
  forge: { uniq: ['arm', 'heat'], bp: ['struct:modbench', 'struct:mender', 'arm:heat'] },
  armory: { uniq: ['wpn', 'launcher'], bp: ['wpn:launcher', 'struct:minelayer', 'thr:sticky'] },
  reactor: { uniq: ['wpn', 'rail'], bp: ['wpn:rail', 'struct:prism', 'pack:pack3'] },
  mine: { uniq: ['wpn', 'chakram'], bp: ['wpn:chakram', 'struct:quake', 'tmod:t_lens'] },
  undercity: { uniq: ['wpn', 'hourglass'], bp: ['wpn:hourglass', 'struct:assembler', 'arm:adaptive'] },
};
function dungeonItems(dg, first, x, y) {
  const L = DUN_LOOT[dg.id] || DUN_LOOT.lab, fam = DUN_FAM[dg.id] || 'mil';
  giveEss(first ? 4 : 2, x, y, '던전 보상');
  const out = [lootItem(L.uniq[0], L.uniq[1], first ? 3 : Math.max(1, rollRarity(0.8))),
    newItem('bp', first ? (L.bp.find(b => !bpKnown(b)) || L.bp[0]) : pick(L.bp)), rollLoot(fam, { minR: 1, luck: 0.5 }), rollLoot(fam, { w: { med: 2, thr: 2, mod: 1 } })];
  spill(out, x, y); dropAmmo(x, y, fam); dropAmmo(x + 30, y, fam);
  return out;
}

// ---------- 설계도 등록 ----------
function canRegisterHere() {
  if (G.dg) return false;
  const P = S.player, f = S.fortress;
  if (d2(P.x, P.y, f.x, f.y) < 520 * 520) return true;
  return S.structs.some(s => s.type === 'lab' && !s.wreck && d2(s.x, s.y, P.x, P.y) < 260 * 260);
}
function registerBp(uid) {
  const f = findItem(uid); if (!f || f.it.k !== 'bp') return;
  if (!canRegisterHere()) { notify('설계도는 본진(이동 요새 근처) 또는 연구소 옆에서 등록할 수 있다.', 'warn'); return; }
  const tg = f.it.b, [k, id] = tg.split(':');
  removeFound(f);
  if (bpKnown(tg) && k === 'wpn' && AUTO[id]) { giveEss(3); notify(`이미 등록된 마법 설계도 — 분해해 마력 정수 3 추출`, 'good'); }
  else if (bpKnown(tg)) { const sc = 40; S.scrap += sc; notify(`이미 등록된 설계도 — 분석 자료로 고철 ${sc} 확보`, 'info'); }
  else {
    if (k === 'struct') { // 시설(포탑) 도면: 연구소에서 '도면 해석' 연구를 마쳐야 건설 가능
      S.research.bpq = S.research.bpq || {}; S.research.bpq[id] = true;
      logEvent(`도면 등록: 「${bpName(tg)}」 — 연구 화면 [T] 의 '도면 해석'을 마치면 건설할 수 있다.`, 'good');
      if (typeof radio === 'function') radio('lumen', `「${bpName(tg)}」 도면을 연구소에 올렸습니다. 해석 연구를 시작하면 건설 목록에 추가됩니다.`);
    } else { S.bpReg[tg] = true; logEvent(k === 'wpn' && AUTO[id] ? `마법 설계도 등록: 「${bpName(tg)}」 — 무기 제작소에서 공명 단조 (연구 「공명 단조술」 + 마력 정수 필요)` : `설계도 등록: ${BP_KIND_NAME[k]} 「${bpName(tg)}」 — 무기 제작소에서 제작 가능`, 'good'); }
    SFX.play('level');
  }
  renderInv(); saveGame(true);
}
