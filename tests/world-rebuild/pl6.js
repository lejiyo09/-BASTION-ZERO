const { chromium } = require('playwright'); const fs = require('fs');
(async () => { const b = await chromium.launch(); const p = await (await b.newContext({ viewport: { width: 1366, height: 768 } })).newPage();
  await p.goto('http://localhost:8765/index.html'); await p.evaluate(r => { localStorage.clear(); localStorage.setItem('bastion_zero_save_v1', r); }, fs.readFileSync(process.argv[2], 'utf8'));
  await p.reload(); await p.waitForTimeout(900); await p.click('#contbtn'); await p.waitForTimeout(2000);
  console.log(JSON.stringify(await p.evaluate(() => { const o = {}; for (const k of RELAY_ORDER) { const R = RELAYS[k], s = S.sectors[R.sector], c = sectorCenter(R.sector); o[k] = { name: R.name, st: S.story.relays[k].st, th: Math.round(s.threat), nests: s.nests.map(n => (n.alive ? 'A' : 'x') + (n.lvl || 0)), fortD: Math.round(Math.hypot(c.x - S.fortress.x, c.y - S.fortress.y)), lairD: Math.round(Math.hypot(c.x - sectorCenter(LAIR_SECTOR).x, c.y - sectorCenter(LAIR_SECTOR).y)), sec: SECTORS[R.sector].name }; }
    return { o, boss: S.boss && { hp: S.boss.hp, dead: S.boss.dead }, order: RELAY_ORDER, t: Math.round(S.time), stat: S.stats.deaths }; })));
  await b.close(); })();
