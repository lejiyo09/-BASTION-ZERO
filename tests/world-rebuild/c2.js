const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); const p = await (await b.newContext()).newPage(); await p.goto('http://localhost:8765/index.html'); await p.waitForTimeout(1500);
 console.log(await p.evaluate(() => {
  const H = luHighways(), key = (x, y) => Math.round(x / 4) + ',' + Math.round(y / 4), par = new Map(), f = k => { while (par.get(k) !== k) { par.set(k, par.get(par.get(k))); k = par.get(k); } return k; };
  for (const s of H.segs) { const a = key(s.x1, s.y1), c = key(s.x2, s.y2); if (!par.has(a)) par.set(a, a); if (!par.has(c)) par.set(c, c); par.set(f(a), f(c)); }
  // 도시를 통해 이어진 성분 합치기 (도시 반경 + 600 안 끝점)
  const deg = new Map(); for (const s of H.segs) for (const k of [key(s.x1, s.y1), key(s.x2, s.y2)]) deg.set(k, (deg.get(k) || 0) + 1);
  const cityOf = (x, y) => ATLAS.CITIES.find(c => Math.hypot(c.x - x, c.y - y) < (c.r || 3000) + 900);
  const cityRoot = new Map(); for (const s of H.segs) for (const [x, y] of [[s.x1, s.y1], [s.x2, s.y2]]) { const c = cityOf(x, y); if (!c) continue; const r = f(key(x, y)); if (cityRoot.has(c.id)) par.set(f(cityRoot.get(c.id)), r); else cityRoot.set(c.id, r); }
  const comps = new Map(); for (const s of H.segs) { const r = f(key(s.x1, s.y1)); const o = comps.get(r) || comps.set(r, { n: 0, L: 0, ends: [] }).get(r); o.n++; o.p = o.p || [s.x1 | 0, s.y1 | 0]; o.L += Math.hypot(s.x2 - s.x1, s.y2 - s.y1); for (const [x, y] of [[s.x1, s.y1], [s.x2, s.y2]]) if (deg.get(key(x, y)) === 1) o.ends.push([x | 0, y | 0]); }
  const list = [...comps.values()].sort((a, b) => b.L - a.L);
  // 끝점 원인
  const why = (x, y) => ATLAS.water(x + 300, y) || ATLAS.water(x - 300, y) || ATLAS.water(x, y + 300) || ATLAS.water(x, y - 300) ? 'water' : cityNear(x, y, 800) ? 'cityNear' : luZone(sectorIdx(x, y)) === 'urban' ? 'urban' : luLegacy(x, y, 2200) ? 'leg2' : railStationHit(x, y, 200, true) ? 'station' : luLegacy(x, y, 1600) ? 'legacy' : cityOf(x, y) ? 'city' : 'other';
  const small = list.slice(2).filter(c => c.ends.length ? ATLAS.contAt(c.ends[0][0], c.ends[0][1]) !== 'sea' : true); const wc = {}; for (const c of small) for (const e of c.ends) { const w = why(e[0], e[1]); wc[w] = (wc[w] || 0) + 1; }
  return JSON.stringify({ n: list.length, top: list.slice(0, 5).map(c => Math.round(c.L / 1000) + 'km'), smallKm: Math.round(small.reduce((a, c) => a + c.L, 0) / 1000), why: wc, ex: small.slice(0, 5).map(c => [Math.round(c.L / 1000), c.ends.slice(0, 2), c.p]), cont: (() => { const o = {}; for (const c of small) { const e = c.ends[0]; const k = e ? ATLAS.contAt(e[0], e[1]) : '?'; o[k] = (o[k] || 0) + Math.round(c.L / 1000); } return o; })() }); }));
 await b.close(); })();
