const { chromium } = require('playwright'); const fs = require('fs');
(async () => {
  const b = await chromium.launch(); const files = process.argv.slice(2);
  for (const f of files) {
    const p = await (await b.newContext()).newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto('http://localhost:8765/index.html'); await p.evaluate(raw => { localStorage.clear(); localStorage.setItem('bastion_zero_save_v1', raw); }, fs.readFileSync(f, 'utf8')); await p.reload(); await p.waitForTimeout(800);
    await p.click('#contbtn'); await p.waitForTimeout(3000);
    console.log(f, JSON.stringify(await p.evaluate(() => ({ closed: [...RAIL_CLOSED], structs: S.structs.length, bases: (S.bases || []).length, warn: S.log.slice(0, 8).map(l => l.text).filter(t => t.includes('선로 위')), st: railStations().length }))), errs.length);
  }
  await b.close();
})();
