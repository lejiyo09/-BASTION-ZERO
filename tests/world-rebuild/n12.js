// 바로 출항: 대기 0 · 운임 0 · 항해 ≤ 2분 · 도착 하차 · 승차권 바다 구간
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await (await b.newContext()).newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('http://localhost:8765/index.html'); await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForTimeout(800);
  await p.click('#newbtn'); await p.click('#wcards .card >> nth=0', { timeout: 800 }).catch(() => {}); await p.waitForTimeout(1500); await p.click('#helpclose').catch(() => {});
  const out = {}, bad = [];
  out.max = await p.evaluate(() => { let m = 0, list = []; for (const W of ATLAS.SEAWAYS) for (const c of W.stops) for (const o of seaDests(c.id)) { m = Math.max(m, o.d / shipCharterSpd(o.d)); list.push(c.id + '>' + o.to + ':' + o.t); } return { m, n: list.length, list: list.slice(0, 30) }; });
  if (out.max.m > 120) bad.push('max');
  out.sail = await p.evaluate(() => { const c = ATLAS.CT.arka, L = civLayout(c), P = S.player; P.x = L.pierEnd.x; P.y = L.pierEnd.y; const sc0 = S.scrap; openPanel('civ', { c: 'arka', f: 'dock' }); const html = document.querySelector('#panel, .panel') ? document.body.innerHTML.includes('civ:sail') : false; const o = seaDests('arka')[0]; civSail(o.W, o.a, o.b); return { html, ride: !!G.ride, to: o.to, scrap: S.scrap - sc0, t: o.t }; });
  if (!out.sail.ride || out.sail.scrap !== 0) bad.push('sail');
  // 실제로 시간을 흘려 도착
  let secs = 0; for (; secs < 130; secs += 2) { await p.evaluate(() => { for (let k = 0; k < 20; k++) { civUpdate(0.1); } }); if (!(await p.evaluate(() => !!G.ride))) break; }
  out.arrive = await p.evaluate(() => ({ ride: !!G.ride, x: S.player.x, y: S.player.y, near: Math.hypot(S.player.x - ATLAS.CT.isleport.x, S.player.y - ATLAS.CT.isleport.y) | 0 }));
  out.secs = secs; if (out.arrive.ride || out.arrive.near > 12000 || secs > 120) bad.push('arrive');
  // 승차권: 바다 구간은 무료 · 기다리지 않고 바로
  out.trip = await p.evaluate(() => { const pl = railTripPlan('isleport', 'freeport'); return pl && { legs: pl.legs.map(g => g.line), fare: railTripFare(pl), t: pl.t }; });
  if (out.trip) bad.push('trip'); // c5: 승차권으로 바다를 건너지 않는다 — 배는 부두에서 탄다
  out.trip2 = await p.evaluate(() => { const l = seaDests('isleport').find(o => o.to === 'freeport') || seaDests('isleport')[0]; civSail(l.W, l.a, l.b); civUpdate(0.1); return { ride: !!G.ride, ch: !!(G.ride && G.ride.ch), to: l.to, t: l.t }; });
  if (!out.trip2.ch) bad.push('trip2');
  for (let k = 0; k < 40 && await p.evaluate(() => !!G.ride); k++) await p.evaluate(() => { for (let j = 0; j < 20; j++) civUpdate(0.1); });
  out.trip3 = await p.evaluate(() => ({ ride: !!G.ride, trip: !!S.civ.trip, near: Math.hypot(S.player.x - ATLAS.CT.freeport.x, S.player.y - ATLAS.CT.freeport.y) | 0 }));
  if (out.trip3.ride || out.trip3.trip) bad.push('trip3');
  console.log(JSON.stringify(out, null, 1)); console.log('bad', JSON.stringify(bad)); console.log('errors', errs.length, errs.slice(0, 3)); await b.close();
})();
