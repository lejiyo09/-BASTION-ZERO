const { chromium } = require('playwright'); const fs = require('fs');
(async () => { const b = await chromium.launch(); const p = await (await b.newContext({ viewport: { width: 1366, height: 768 } })).newPage();
  await p.goto('http://localhost:8765/index.html'); await p.evaluate(r => { localStorage.clear(); localStorage.setItem('bastion_zero_save_v1', r); }, fs.readFileSync('../pl/save.json', 'utf8'));
  await p.reload(); await p.waitForTimeout(900); await p.click('#contbtn'); await p.waitForTimeout(1500); await p.click('#helpclose').catch(() => {});
  await p.addScriptTag({ path: __dirname + '/bot.js' }); await p.evaluate(() => { G.timeScale = 2; });
  for (let i = 0; i < 10; i++) { await p.waitForTimeout(6000); console.log(JSON.stringify(await p.evaluate(() => { const P = S.player; const ns = G.enemies.filter(e => e.type === 'nest' && !e.dead).map(e => [Math.round(Math.hypot(e.x - P.x, e.y - P.y)), Math.round(e.hp), Math.round(e.maxhp), e.guards ? 1 : 0, Math.round(nestGuardMul ? nestGuardMul(e) * 100 : -1)]).filter(a => a[0] < 1500);
    const g = handGun(); return { hp: Math.round(P.hp), as: BOT.assistDmg, gun: g && g.b, mag: g && g.mag, jam: g && g.fa && g.fa.jam, ns, near: G.enemies.filter(e => !e.dead && e.type !== 'nest' && Math.hypot(e.x - P.x, e.y - P.y) < 500).length, goal: mainGoal().text.slice(0, 40) }; }))); }
  await b.close(); })();
