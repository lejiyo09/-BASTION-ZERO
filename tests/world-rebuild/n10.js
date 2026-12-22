// 항구 · 항로 개편 + 배 속도 + 역 배치(지명 · 분기역) 검사
const { chromium } = require('playwright');
const BASE = process.env.BZ_URL || 'http://localhost:8765/index.html';
(async () => {
  const b = await chromium.launch(); const p = await (await b.newContext({ viewport: { width: 1366, height: 768 } })).newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message)); const out = {}, bad = [], ok = (n, c) => { if (!c) bad.push(n); };
  await p.goto(BASE); await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForTimeout(800);
  await p.click('#newbtn'); await p.click('#wcards .card >> nth=0', { timeout: 800 }).catch(() => {}); await p.waitForTimeout(1500); await p.click('#helpclose').catch(() => {});
  out.sea = await p.evaluate(() => ATLAS.SEAWAYS.map(W => { let wet = 0, n = 0; for (let s = 0; s < W.len; s += 400) { const q = ATLAS.pointAt(W, s); if (W.stops.some(t => Math.hypot(t.x - q.x, t.y - q.y) < 3200)) continue; n++; const nx = -Math.sin(q.a) * 250, ny = Math.cos(q.a) * 250; if ([[0, 0], [nx, ny], [-nx, -ny]].every(([dx, dy]) => ATLAS.water(q.x + dx, q.y + dy))) wet++; } const st = W.stops.slice(1).reduce((a, s, k) => a + Math.hypot(s.x - W.stops[k].x, s.y - W.stops[k].y), 0); return { id: W.id, stops: W.stops.map(s => s.id).join('>'), ratio: +(W.len / st).toFixed(2), wet: +(wet / n).toFixed(3), min: Math.round(W.len / SHIP_SPD) }; }));
  out.port = await p.evaluate(() => { const c = ATLAS.CT.ecoport; return { name: c.name, land: !ATLAS.water(c.x, c.y), dockWet: ATLAS.water(c.dock.x, c.dock.y), cont: ATLAS.contAt(c.x, c.y) === ATLAS.contAt(ATLAS.CT.eco.x, ATLAS.CT.eco.y), rail: ATLAS.RAILS.some(L => L.stops.some(s => s.id === 'ecoport') && L.stops.some(s => s.id === 'eco')), civ: !!S.civ.city.ecoport, sec: (ensureMeta(sectorIdx(c.x, c.y)), SECTORS[sectorIdx(c.x, c.y)].city) }; });
  out.plan = await p.evaluate(() => { const pl = railTripPlan('eco', 'sahar'); return pl && { legs: pl.legs.map(g => g.line + ':' + g.from + '>' + g.to), t: Math.round(pl.t) }; });
  out.spd = await p.evaluate(() => ({ SHIP_SPD, SHIP_DWELL }));
  out.st = await p.evaluate(() => { const W = ATLAS.WAYSTOPS, all = railStations(); const names = all.map(s => s.name); const dup = names.filter((n, i) => names.indexOf(n) !== i); const wet = W.filter(w => ATLAS.water(w.x, w.y)).length; const jct = W.filter(w => w.kind === 'jct'); const jMulti = jct.filter(w => ATLAS.RAILS.filter(L => L.stops.some(s => s.id === w.id)).length >= 2).length; const named = W.filter(w => { const m = SECTORS[sectorIdx(w.x, w.y)]; return m && w.name.startsWith(m.name); }).length; return { n: all.length, way: W.length, dup, wet, jct: jct.length, jMulti, named }; });
  // 이전 저장의 옛 서부 항로(아르카 → 자유항) 승차권은 버리고 게임은 계속
  out.old = await p.evaluate(() => { S.civ.trip = { dest: 'freeport', legs: [{ line: 'west', from: 'arka', to: 'freeport' }] }; saveGame(true); return 1; });
  await p.reload(); await p.waitForTimeout(800); await p.click('#contbtn'); await p.waitForTimeout(2000);
  out.load = await p.evaluate(() => ({ trip: S.civ.trip || null, ok: !!S.player }));
  ok('sea straight', out.sea.every(w => w.ratio < 1.5 && w.wet === 1) && out.sea.find(w => w.id === 'mid').ratio < 1.05);
  ok('west no detour', out.sea.find(w => w.id === 'west').stops === 'arka>isleport');
  ok('port', out.port.land && out.port.dockWet && out.port.cont && out.port.rail && out.port.civ && out.port.sec === 'ecoport');
  ok('plan mid', out.plan && out.plan.legs.some(l => l.startsWith('mid:')));
  ok('speed', out.spd.SHIP_SPD >= 6000);
  ok('stations', out.st.dup.length === 0 && out.st.wet === 0 && out.st.jct >= 20 && out.st.jMulti >= 15 && out.st.named > out.st.way * 0.8 && out.st.n >= 300);
  ok('old trip', out.load.trip === null && out.load.ok);
  console.log(JSON.stringify(out, null, 1)); console.log('bad', JSON.stringify(bad)); console.log('errors', errs.length, JSON.stringify(errs.slice(0, 4))); await b.close();
})();
