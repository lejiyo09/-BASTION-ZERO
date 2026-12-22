// 열차 대기 없음: 승차권 구입 → 즉시 탑승 · 출발 · 중간 정차 없음 · 목적지 도착 하차 · 궤도차 없음
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await (await b.newContext()).newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('http://localhost:8765/index.html'); await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForTimeout(800);
  await p.click('#newbtn'); await p.click('#wcards .card >> nth=0', { timeout: 800 }).catch(() => {}); await p.waitForTimeout(1500); await p.click('#helpclose').catch(() => {});
  const out = {}, bad = [];
  out.buy = await p.evaluate(() => {
    // 같은 노선의 두 도시 (환승 2회 이하)
    let pick = null; for (const L of ATLAS.RAILS) { const cs = L.stops.filter(s => ATLAS.CT[s.id]); if (cs.length >= 2) { pick = [cs[0].id, cs[cs.length - 1].id, L.id]; break; } }
    const [a, z] = pick, c = ATLAS.CT[a], P = S.player; P.x = c.x; P.y = c.y; S.scrap = 5000; G.ride = null; S.civ.ride = null;
    const pl = railTripPlan(a, z); railTripBuy(a, z); const t0 = S.time; civUpdate(0.05);
    return { a, z, legs: pl && pl.legs.length, t: pl && Math.round(pl.t), ride: !!G.ride, ch: !!(G.ride && G.ride.ch), sea: G.ride && G.ride.sea, dt: S.time - t0 };
  });
  if (!out.buy.ride || !out.buy.ch) bad.push('board');
  // 1초 뒤 이미 움직이고 있는가
  out.move = await p.evaluate(() => { const p0 = G.ride.ch.p; for (let k = 0; k < 10; k++) civUpdate(0.1); return { p0, p1: G.ride && G.ride.ch ? G.ride.ch.p : -1 }; });
  if (!(out.move.p1 > out.move.p0)) bad.push('move');
  let n = 0; for (; n < 400 && await p.evaluate(() => !!(G.ride || S.civ.trip)); n++) await p.evaluate(() => { for (let j = 0; j < 20; j++) civUpdate(0.1); });
  out.end = await p.evaluate(([z]) => ({ ride: !!G.ride, trip: !!S.civ.trip, near: Math.hypot(S.player.x - ATLAS.CT[z].x, S.player.y - ATLAS.CT[z].y) | 0 }), [out.buy.z]);
  out.secs = n * 2; if (out.end.ride || out.end.trip || out.end.near > 6000) bad.push('arrive');
  out.legacy = await p.evaluate(() => { const c = []; linkInteracts((x, y, r, l) => c.push(l)); return c.length; });
  if (out.legacy) bad.push('legacy');
  console.log(JSON.stringify(out)); console.log('bad', JSON.stringify(bad)); console.log('errors', errs.length, errs.slice(0, 3)); await b.close();
})();
