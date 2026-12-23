// 중간역 (역 ~10배) + 목적지 승차권: 미발견 역 선택 · 경로 · 자동 승차 · 환승 · 도착
const { chromium } = require('playwright');
const BASE = process.env.BZ_URL || 'http://localhost:8765/index.html', SH = '/tmp/claude-0/s/478473098749/scratchpad/tr/';
(async () => {
  const b = await chromium.launch(); const p = await (await b.newContext({ viewport: { width: 1366, height: 768 } })).newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message + (e.stack || '').split('\n')[1]));
  const out = {}, bad = [], ok = (n, c) => { if (!c) bad.push(n); };
  await p.goto(BASE); await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForTimeout(800);
  const t0 = Date.now(); await p.click('#newbtn'); await p.click('#wcards .card >> nth=0', { timeout: 800 }).catch(() => {}); await p.waitForTimeout(1500); await p.click('#helpclose').catch(() => {});
  await p.evaluate(() => { const t = document.querySelector('#tutor'); if (t) t.style.display = 'none'; G.adminGod = true; });
  out.base = await p.evaluate(() => { const a = performance.now(); const st = railStations(); const b = performance.now(); return { st: st.length, way: st.filter(s => s.way).length, ms: Math.round(b - a), lazyDone: st.filter(s => s._ly).length }; });
  // 출발: 아르카역. 목적지: 아르카에서 환승이 가장 많은 미발견 중간역
  out.pick = await p.evaluate(() => {
    const from = 'arka'; let best = null;
    for (const s of railStations()) { if (!s.way || ATLAS.contAt(s.x, s.y) !== ATLAS.contAt(railStationAt(from).x, railStationAt(from).y)) continue; const pl = railTripPlan(from, s.id); if (pl && pl.legs.length >= 2 && (!best || pl.legs.length < best.pl.legs.length || (pl.legs.length === best.pl.legs.length && pl.t < best.pl.t))) best = { id: s.id, name: s.name, pl }; }
    const reach = railStations().filter(s => s.id !== from && railTripPlan(from, s.id)).length;
    return { dest: best.id, name: best.name, legs: best.pl.legs.length, t: best.pl.t, reach, plan: best.pl.legs.map(g => g.line + ':' + g.from + '>' + g.to), sea: best.pl.legs.some(g => ATLAS.SEAWAYS.some(W => W.id === g.line)), fog: !G.fogS.has(sectorIdx(railStationAt(best.id).x, railStationAt(best.id).y)) };
  });
  await p.evaluate(() => { const st = railStationAt('arka'); const P = S.player; P.x = st.kiosk.x; P.y = st.kiosk.y + 30; G.cam.x = P.x; G.cam.y = P.y; S.scrap = 500; });
  await p.waitForTimeout(800);
  await p.evaluate(() => openPanel('civ', { c: 'arka', st: 'arka', f: 'station' }));
  await p.waitForTimeout(300);
  await p.selectOption('#pbody select[data-sel="dest"]', out.pick.dest); await p.waitForTimeout(400);
  out.panel = await p.evaluate(() => ({ sel: document.querySelector('#pbody select[data-sel="dest"]').value, opts: document.querySelectorAll('#pbody select[data-sel="dest"] option').length, buy: !!document.querySelector('[data-act="civ:tripBuy"]'), txt: document.querySelector('#pbody').innerText.slice(-260) }));
  await p.screenshot({ path: SH + 'trip_panel.png' });
  await p.click('[data-act="civ:tripBuy"]'); await p.waitForTimeout(300);
  out.bought = await p.evaluate(() => ({ trip: S.civ.trip && S.civ.trip.legs.length, scrap: S.scrap }));
  await p.click('[data-act="civ:tripWait"]').catch(() => {});
  // 진행: 시간 배속을 올려 끝까지
  await p.evaluate(() => { G.timeScale = 8; window._log = []; const f = civAlight; window.civAlight = function (s) { _log.push(s.name); return f.apply(this, arguments); }; });
  let shot = false;
  for (let i = 0; i < 480; i++) {
    await p.waitForTimeout(1000);
    const st = await p.evaluate(() => ({ trip: !!S.civ.trip, ride: !!G.ride, legs: S.civ.trip ? S.civ.trip.legs.length : 0 }));
    if (st.ride && !shot) { shot = true; await p.evaluate(() => closePanel()); await p.screenshot({ path: SH + 'trip_ride.png' }); }
    if (!st.trip) break;
  }
  out.end = await p.evaluate(dest => { const st = railStationAt(dest), P = S.player; return { trip: !!S.civ.trip, ride: !!G.ride, d: Math.round(Math.hypot(P.x - st.x, P.y - st.y)), alights: _log }; }, out.pick.dest);
  await p.evaluate(() => { G.timeScale = 1; openMap && openMap(); });
  await p.waitForTimeout(400); await p.screenshot({ path: SH + 'trip_map.png' });
  // 저장 · 불러오기에 승차권 유효성
  out.save = await p.evaluate(() => { S.civ.trip = { dest: 'xx', legs: [{ line: 'esW', from: 'nope', to: 'arka' }] }; saveGame(true); return 1; });
  await p.reload(); await p.waitForTimeout(800); await p.click('#contbtn'); await p.waitForTimeout(2000);
  out.load = await p.evaluate(() => ({ trip: S.civ.trip, st: railStations().length }));
  ok('count', out.base.st >= 280 && out.base.st <= 420); // c1: 도로망이 역 실제 넓이로 도로를 자르므로 역 배치가 시작 때 미리 계산된다 (도로망 생성 시간은 v24 로 1.5초 이하 확인)
  ok('pick', out.pick.legs >= 2 && out.pick.reach > 100 && !out.pick.sea && out.pick.fog);
  ok('panel', out.panel.sel === out.pick.dest && out.panel.buy && out.panel.opts === out.pick.reach + 1);
  ok('bought', out.bought.trip === out.pick.legs);
  ok('arrive', !out.end.trip && !out.end.ride && out.end.d < 900 && out.end.alights.length === out.pick.legs);
  ok('load', out.load.trip === null || out.load.trip === undefined);
  console.log(JSON.stringify(out, null, 1)); console.log('bad', JSON.stringify(bad)); console.log('errors', errs.length, JSON.stringify(errs.slice(0, 4))); await b.close();
})();
