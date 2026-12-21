// 바다 건너 목표: 경로가 항구(부두) → 항로 → 건너편 항구를 거치는지, 육지 경유점이 물 위에 있지 않은지
const { chromium } = require('playwright');
const URL = process.env.BZ_URL || 'http://localhost:8765/index.html';
(async () => {
  const b = await chromium.launch(); const p = await (await b.newContext({ viewport: { width: 1366, height: 768 } })).newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(URL); await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForTimeout(800);
  await p.click('#newbtn'); await p.click('#wcards .card >> nth=0', { timeout: 800 }).catch(() => {}); await p.waitForTimeout(1500);
  const r = await p.evaluate(() => {
    const P = S.player, out = [];
    const ports = ATLAS.CITIES.filter(c => c.port).map(c => c.id);
    for (const c of ATLAS.CITIES) {
      const t0 = performance.now(); let rt = routeBetween(P.x, P.y, c.x, c.y, false, 3000, true); const sp = (!rt || !rt.some(q => q.sea)) && typeof seaPlan === 'function' && seaPlan(P.x, P.y, c.x, c.y); if (sp) rt = seaRoute(P.x, P.y, c.x, c.y, sp); const ms = Math.round(performance.now() - t0);
      if (!rt) { out.push({ c: c.name, rt: null, ms }); continue; }
      const sea = rt.filter(q => q.sea).map(q => q.sea.from + '→' + q.sea.to);
      const wet = rt.filter(q => !q.sea && !q.seaExit && ATLAS.water(q.x, q.y)).length;
      const end = rt[rt.length - 2] || rt[0], gap = Math.round(Math.hypot(end.x - c.x, end.y - c.y));
      out.push({ c: c.name, lm: typeof landId === 'function' ? landId(c.x, c.y) : '-', n: rt.length, sea, wet, gap, ms });
    }
    return { start: typeof landId === 'function' ? landId(P.x, P.y) : '-', out };
  });
  console.log('startLm', r.start); for (const o of r.out) console.log(JSON.stringify(o)); console.log('errors', errs.length, errs.slice(0, 2)); await b.close();
})();
