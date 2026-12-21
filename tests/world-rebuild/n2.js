const { chromium } = require('playwright');
const URL = process.env.BZ_URL || 'http://localhost:8765/index.html', OLD = 'http://localhost:8773/index.html';
(async () => {
  const b = await chromium.launch(); const p = await (await b.newContext({ viewport: { width: 1366, height: 768 } })).newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message + (e.stack || '').split('\n')[1]));
  const start = async () => { await p.click('#newbtn'); await p.click('#wcards .card >> nth=0', { timeout: 800 }).catch(() => {}); await p.waitForTimeout(1500); await p.click('#helpclose').catch(() => {}); };
  const out = {};
  // 1) 새 게임: 1장 수호자 처치 → 자동차 설계도
  await p.goto(URL); await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForTimeout(800); await start();
  out.kill = await p.evaluate(async () => {
    window.saveGame = () => {}; S.player.hp = 1e6; G.ps.maxhp = 1e6; startChapter1();
    const k = RELAY_ORDER[0], q = poiOf('relay', k); S.player.x = q.x; S.player.y = q.y + 300; S.story.relays[k].st = 'weak';
    const before = Object.keys(S.veh.bp); spawnGuardian(k); const g = G.guardian;
    for (let i = 0; i < 200 && !g.dead; i++) { hurtEnemy(g, g.maxhp, 'phys', 'p', { sx: g.x, sy: g.y }); await new Promise(r => setTimeout(r, 30)); }
    await new Promise(r => setTimeout(r, 500));
    const after = Object.keys(S.veh.bp), g1 = S.veh.g1bp;
    // 두 번째 수호자: 추가 지급 없음
    const k2 = RELAY_ORDER[1], q2 = poiOf('relay', k2); S.player.x = q2.x; S.player.y = q2.y + 300; S.story.relays[k2].st = 'weak'; spawnGuardian(k2); const g2 = G.guardian;
    for (let i = 0; i < 200 && !g2.dead; i++) { hurtEnemy(g2, g2.maxhp, 'phys', 'p', { sx: g2.x, sy: g2.y }); await new Promise(r => setTimeout(r, 30)); }
    await new Promise(r => setTimeout(r, 500));
    const after2 = Object.keys(S.veh.bp);
    startFinal(); const fin = Object.keys(S.veh.bp);
    return { before, dead: g.dead, relaySt: S.story.relays[k].st, after, g1, after2, fin, log: S.log.slice(0, 8).map(l => l.text).filter(t => /설계도/.test(t)) };
  });
  // 2) 이전 저장 (수호자 처치 후 · 1장 진행 중)
  await p.goto(OLD); await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForTimeout(800); await start();
  const raw = await p.evaluate(() => { startChapter1(); S.story.relays[RELAY_ORDER[0]].st = 'ready'; saveGame(true); return localStorage.getItem(SAVE_KEY); });
  await p.goto(URL); await p.evaluate(r => { localStorage.clear(); localStorage.setItem('bastion_zero_save_v1', r); }, raw); await p.reload(); await p.waitForTimeout(900);
  await p.click('#contbtn'); await p.waitForTimeout(1800);
  out.old = await p.evaluate(() => ({ owned: Object.keys(S.veh.owned), bp: Object.keys(S.veh.bp), g1: S.veh.g1bp }));
  console.log(JSON.stringify(out)); console.log('errors', errs.length, errs.slice(0, 3)); await b.close();
})();
