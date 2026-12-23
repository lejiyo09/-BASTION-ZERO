'use strict';
// =====================================================================
// 마법 장비 삭제 (2026-12, c5) — 사용자 요청으로 자동 공격 마법 장비 10종을 게임에서 없앴다.
// 이 파일은 옛 저장을 옮기는 표와 함수만 갖고 있다. 저장은 지우지 않고 아래처럼 바꾼다.
//  · 마법 장비 1개  → 비슷한 거리에서 쓰는 실총 1정 (장착 칸 그대로) + 탄약 · 단조품이면 단조 재료 반환
//  · 마법 설계도    → 그 실총의 설계도 (이미 등록했으면 등록 상태 유지)
//  · 공명 증폭기    → 정밀 렌즈 (모듈 · 설계도)   · 마력 정수 1 → 공명 결정 1
//  · 공명 장비 연구 → 연구 재료 전부 + 연구량만큼 고철
// 여러 번 불러도 결과가 같다 (옮길 것이 없으면 아무 일도 하지 않는다).
// =====================================================================
const MAGIC_OLD = {
  spear: { n: '번개창', to: 'hk416' }, censer: { n: '화염 향로', to: 'saiga12' }, frostseal: { n: '서리의 인장', to: 'p90' }, voidtome: { n: '공허의 서', to: 'ak12' }, thorns: { n: '가시의 왕관', to: 'rem870' },
  lantern: { n: '영혼 등불', to: 'mp7' }, chakram: { n: '월광 차크람', to: 'sr25' }, bell: { n: '천둥의 종', to: 'benelli' }, hourglass: { n: '시간의 모래시계', to: 'fal' }, sprite: { n: '수정 정령', to: 'mp5' },
};
const MAGIC_FORGE_BACK = { scrap: 120, crystal: 14, parts: 2, alloy: 6 }; // 공명 단조에 들던 재료
const MAGIC_RES = { // 없앤 연구: 재료 + 연구량(rp)
  w_arc1: { cost: { crystal: 3 }, rp: 50 }, w_arc2: { cost: { crystal: 6, bio: 2 }, rp: 100 }, w_arc3: { cost: { crystal: 10, bio: 4 }, rp: 170 }, w_arcforge: { cost: { crystal: 8, bio: 4 }, rp: 150 },
  w_evo_spear: { cost: { crystal: 8, alloy: 4 }, rp: 160 }, w_evo_censer: { cost: { crystal: 6, bio: 6 }, rp: 160 },
};
const magicTg = tg => { const [k, id] = String(tg).split(':'); return k === 'wpn' && MAGIC_OLD[id] ? 'wpn:' + MAGIC_OLD[id].to : tg === 'mod:m_amp' ? 'mod:m_lens' : null; };
function magicRetire() {
  const I = S.inv; if (!I) return null;
  const rec = { wpn: 0, bp: 0, res: 0, ess: 0, back: {} }, back = c => { matGive(c); for (const k in c) rec.back[k] = (rec.back[k] || 0) + c[k]; }, extra = [];
  const fix = it => {
    if (!it) return;
    if (it.k === 'wpn' && MAGIC_OLD[it.b]) {
      const old = it.b, to = MAGIC_OLD[old].to;
      for (const m of it.mods || []) extra.push(newItem('mod', m === 'm_amp' ? 'm_lens' : m, 2, { raw: false, src: '마법 장비 반환' }));
      if (it.forge) back(MAGIC_FORGE_BACK);
      if ((it.r || 0) >= 2) { const c = FA_MODEL[to].slots.flatMap(s => faCompatList({ b: to, fa: { p: {} }, k: 'wpn' }, s).filter(p => !Object.values(FA_MODEL[to].def).includes(p))); if (c.length) extra.push(faPartItem(c[0], { src: '마법 장비 반환' })); }
      it.b = to; it.mods = []; it.fa = null; delete it.forge; faInit(it); it.dur = Math.max(60, it.dur ?? 100);
      it.mag = gunStats(it).mag; I.ammo[GUN[to].ammo] = (I.ammo[GUN[to].ammo] || 0) + 60;
      it.src = `${MAGIC_OLD[old].n}에서 교체`; rec.wpn++;
    } else if (it.k === 'bp') { const t = magicTg(it.b); if (t) { it.b = t; rec.bp++; } }
    else if (it.k === 'mod' && it.b === 'm_amp') it.b = 'm_lens';
    if (it.mods && it.mods.includes('m_amp')) it.mods = it.mods.map(m => m === 'm_amp' ? 'm_lens' : m);
  };
  I.eq.w.forEach(fix); I.bag.forEach(fix); I.stash.forEach(fix); fix(I.safe); for (const b of S.lootBags || []) (b.items || []).forEach(fix); for (const q of S.ground || []) fix(q.item); // 땅에 떨어져 있던 것도 (c8: 빠져 있어 근처에서 화면이 멈췄다)
  for (const x of extra) I.stash.push(x);
  for (const k of Object.keys(S.bpReg || {})) { const t = magicTg(k); if (t) { S.bpReg[t] = true; delete S.bpReg[k]; rec.bp++; } }
  for (const s of S.structs || []) if (s.q) for (const j of s.q) if (j.tg) { const t = magicTg(j.tg); if (t) { if (j.tg.startsWith('wpn:')) back(MAGIC_FORGE_BACK); j.tg = t; } }
  if (S.res && S.res.ess) { rec.ess = S.res.ess; back({ crystal: S.res.ess }); }
  if (S.res) delete S.res.ess;
  const R = S.research;
  if (R) {
    const give = id => { back(MAGIC_RES[id].cost); back({ scrap: MAGIC_RES[id].rp }); rec.res++; };
    for (const id in MAGIC_RES) if (R.done && R.done[id]) { give(id); delete R.done[id]; }
    if (R.slot2 && MAGIC_RES[R.slot2.id]) { give(R.slot2.id); R.slot2 = null; }
    if (R.cur && MAGIC_RES[R.cur]) { give(R.cur); R.cur = null; R.prog = 0; R.paid = null; if (R.slot2) { const q = R.slot2; R.cur = q.id; R.prog = q.prog; R.paid = q.paid; R.slot2 = null; } }
  }
  const P = S.player; // 옛 계열 숙련 하한은 산탄총 계열로 잇는다
  if (P.weapons && P.weapons.some(w => MAGIC_OLD[w.id])) {
    const lv = Math.max(...P.weapons.map(w => w.lv || 1)); P.weapons = P.weapons.filter(w => !MAGIC_OLD[w.id]);
    const sc = P.weapons.find(w => w.id === 'scatter'); if (sc) sc.lv = Math.max(sc.lv || 1, lv); else P.weapons.push({ id: 'scatter', lv, evo: false });
  }
  if (!(rec.wpn || rec.bp || rec.res || rec.ess)) return null;
  S.magicRec = rec;
  const bk = Object.keys(rec.back).map(k => `${MAT_NAME[k]} ${rec.back[k]}`).join(' · ');
  if (S.log && S.time > 5) S.log.unshift({ t: Math.floor(S.time), text: `마법 장비 삭제: ${rec.wpn ? `장비 ${rec.wpn}개 → 실총 교체 · ` : ''}${rec.bp ? `설계도 ${rec.bp}장 교체 · ` : ''}${rec.res ? `연구 ${rec.res}개 환급 · ` : ''}${bk ? '반환 ' + bk : ''}`, kind: 'good' });
  return rec;
}
