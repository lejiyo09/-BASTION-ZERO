const { chromium } = require('playwright');
const URL = process.env.BZ_URL || 'http://localhost:8765/index.html', SH = '/tmp/claude-0/s/478473098749/scratchpad/tr/';
(async () => {
  const b = await chromium.launch(); const p = await (await b.newContext({ viewport: { width: 1366, height: 768 } })).newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message + (e.stack || '').split('\n')[1]));
  await p.goto(URL); await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForTimeout(800);
  await p.click('#newbtn'); await p.click('#wcards .card >> nth=0', { timeout: 800 }).catch(() => {}); await p.waitForTimeout(1500); await p.click('#helpclose').catch(() => {});
  const W = ms => p.waitForTimeout(ms), E = f => p.evaluate(f);
  await E(() => { window.saveGame = () => {}; S.player.hp = 1e6; G.ps.maxhp = 1e6; const c = ATLAS.CITIES.find(q => q.id === 'sahar') || ATLAS.CITIES.find(q => q.name === '사하르'); trackTarget(c.x, c.y, c.name, false); });
  await W(1500);
  const a = await E(() => ({ via: G.guide && G.guide.viaSea, hint: G.guide && G.guide.seaHint, chip: document.querySelector('#navchip') && document.querySelector('#navchip').innerText, noRoute: G.guide && G.guide.noRoute }));
  await p.screenshot({ path: SH + 'nav_start.png' });
  // 아르카 항 부두로 순간이동 → 승선 지점 유지 확인
  await E(() => { const c = ATLAS.CITIES.find(q => q.id === 'arka'); const L = civLayout(c); S.player.x = L.pierEnd.x; S.player.y = L.pierEnd.y; for (const i of [sectorIdx(c.x, c.y)]) revealSector(i); });
  await W(4000);
  const bpier = await E(() => ({ hint: G.guide && G.guide.seaHint, far0: G.guide && G.guide.far[0] && !!G.guide.far[0].sea, chip: document.querySelector('#navchip').innerText }));
  await p.screenshot({ path: SH + 'nav_pier.png' });
  // 배에 탄다 (서부 항로 여객선)
  await E(() => { const t = civShips().find(s => s.line.id === 'west' && s.k === 'pax'); civBoard(t); });
  await W(4000);
  const ride = await E(() => ({ ride: !!G.ride, hint: G.guide && G.guide.seaHint, noRoute: G.guide && G.guide.noRoute, chip: document.querySelector('#navchip').innerText }));
  await p.screenshot({ path: SH + 'nav_ship.png' });
  console.log(JSON.stringify({ a, bpier, ride })); console.log('errors', errs.length, errs.slice(0, 3)); await b.close();
})();
