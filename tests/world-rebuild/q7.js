// 마법 장비 삭제 + 옛 저장 이전 검사: 라이브(c3) 코드에서 만든 저장을 새 코드로 불러온다
const { chromium } = require('playwright'); const fs = require('fs');
(async () => {
  const b = await chromium.launch(); const bad = []; const ok = (n, v, x) => { console.log((v ? 'ok   ' : 'FAIL ') + n + (x !== undefined ? '  ' + JSON.stringify(x) : '')); };
  const pg = async port => { const c = await b.newContext(); const p = await c.newPage(); p.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') console.log('con', m.text().slice(0, 300)); }); p.on('pageerror', e => bad.push(String(e))); await p.addInitScript(() => { if (navigator.serviceWorker) navigator.serviceWorker.register = () => new Promise(() => { }); }); await p.goto(`http://localhost:${port}/index.html`); await p.waitForTimeout(1200); return p; };
  const o = await pg(8770);
  const sv = await o.evaluate(() => { startGame(false, 'scatter'); S.time = 500;
    S.inv.eq.w[0] = newItem('wpn', 'spear', 3, {}); S.inv.eq.w[0].mods = ['m_amp']; S.inv.eq.w[1] = newItem('wpn', 'censer', 4, {}); S.inv.eq.w[1].forge = true;
    S.inv.stash.push(newItem('wpn', 'voidtome', 2, {}), newItem('bp', 'wpn:bell'), newItem('mod', 'm_amp', 2)); S.inv.bag.push(newItem('wpn', 'sprite', 1, {}));
    S.bpReg['wpn:lantern'] = true; S.bpReg['mod:m_amp'] = true; S.res.ess = 9; S.res.crystal = 1; S.research.done.w_arc1 = true; S.research.done.w_gun1 = true; S.research.cur = 'w_arc2'; S.research.prog = 0.4; S.research.paid = { crystal: 6, bio: 2 }; S.player.weapons.push({ id: 'spear', lv: 4, evo: false });
    saveGame(true); return localStorage.getItem(SAVE_KEY); });
  const p = await pg(8765);
  const r = await p.evaluate(sv => { localStorage.setItem(SAVE_KEY, sv); if (!loadGame()) return { fail: 1 }; startGame(true); const w = S.inv.eq.w;
    const one = { eq: w.map(x => x && [x.b, x.mag, !!x.fa, x.src]), rec: S.magicRec, stash: S.inv.stash.map(x => x.k + ':' + x.b), bag: S.inv.bag.filter(x => x.k === 'wpn').map(x => x.b), bp: Object.keys(S.bpReg), res: S.res, cur: S.research.cur, done: S.research.done, pw: S.player.weapons, log: S.log.slice(0, 2).map(l => l.text), scrap: S.scrap };
    saveGame(true); const c0 = S.res.crystal, n0 = S.inv.stash.length; loadGame(); one.again = [S.res.crystal === c0, S.inv.stash.length === n0]; return one; }, sv);
  console.log(JSON.stringify(r, null, 0));
  ok('장착 2칸이 실총', r.eq.every(x => x && x[2] && x[1] > 0)); ok('보관함·가방에 마법 없음', !/spear|censer|voidtome|sprite|bell|m_amp/.test(JSON.stringify([r.stash, r.bag, r.bp])));
  ok('연구 환급 · 진행 중 연구 정리', !r.cur && !r.done.w_arc1 && r.done.w_gun1); ok('정수 → 결정', r.res.ess === undefined && r.res.crystal >= 1 + 9 + 3 + 6 + 14); ok('다시 불러와도 같은 결과', r.again.every(Boolean)); ok('숙련 하한 보존', r.pw.some(w => w.id === 'scatter' && w.lv >= 4));
  const s = await p.evaluate(async () => { // 전리품 · 화면 · 전투
    const seen = {}; for (const f in LOOT) for (let i = 0; i < 400; i++) { const it = rollLoot(f); if (it) seen[it.k + ':' + it.b] = 1; }
    for (const k in DUN_LOOT) dungeonItems({ id: k }, true, S.player.x, S.player.y); for (const g of ['echo', 'plague', 'iron']) guardianLoot({ x: S.player.x, y: S.player.y, arcG: g }); bossLoot({ x: S.player.x, y: S.player.y });
    for (const q of G.pickups) if (q.item) { seen[q.item.k + ':' + q.item.b] = 1; itemName(q.item); itemIcon(q.item); }
    for (const it of [...S.inv.stash, ...S.inv.bag]) { G.invSel = it.uid; detailHtml(); }
    return { bad: Object.keys(seen).filter(k => /undefined/.test(k) || (k.startsWith('wpn:') && !GUN[k.slice(4)]) || (k.startsWith('bp:wpn:') && !GUN[k.slice(7)]) || (k.startsWith('mod:') && !MODULES[k.slice(4)])), n: Object.keys(seen).length, bpBad: Object.values(LOOT).flatMap(l => l.bp).concat(Object.values(DUN_LOOT).flatMap(l => l.bp), Object.values(BOSS_LOOT).flatMap(l => l.bp), Object.values(RESEARCH).flatMap(l => l.bp || [])).filter(t => bpName(t) === t.split(':')[1]), need: Object.entries(RESEARCH).filter(([k, v]) => (v.need || []).some(n => !RESEARCH[n])).map(x => x[0]) }; });
  console.log(JSON.stringify(s)); ok('전리품·보상에 없는 물건이 없다', !s.bad.length && !s.bpBad.length && !s.need.length);
  await p.evaluate(() => { G.timeScale = 3; for (let i = 0; i < 6; i++) spawnEnemy('swarm', S.player.x + 200 + i * 20, S.player.y); INPUT.mdown = true; }).catch(e => bad.push('spawn ' + e)); await p.waitForTimeout(5000);
  console.log('errors', bad.length, bad.slice(0, 5)); await b.close();
})();
