const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await (await b.newContext({ viewport: { width: 1366, height: 768 } })).newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('http://localhost:8765/index.html'); await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForTimeout(800);
  await p.click('#newbtn'); await p.click('#wcards .card >> nth=0', { timeout: 800 }).catch(() => {}); await p.waitForTimeout(1500); await p.click('#helpclose').catch(() => {});
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  await p.evaluate(() => { if (!G.pauseOpen) openPause(); document.querySelector('.verbox details').open = true; const v = document.querySelector('#verinfo'); v.scrollIntoView(); });
  await p.waitForTimeout(300); await p.screenshot({ path: '/tmp/claude-0/s/478473098749/scratchpad/tr/ver.png' });
  console.log(await p.evaluate(() => document.querySelector('#verinfo').innerText.slice(0, 200)), 'errors', errs.length); await b.close();
})();
