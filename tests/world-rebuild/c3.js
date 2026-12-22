const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); const p = await (await b.newContext()).newPage(); await p.goto('http://localhost:8765/index.html'); await p.waitForTimeout(1500);
 console.log(await p.evaluate(() => { const H = luHighways(); const out = [];
  for (const [x, y] of [[270666,650666],[270322,664726],[230000,752000],[115750,780500],[377947,298840]]) {
   // nearest node in graph & its degree; is there a graph edge leaving this end that wasn't drawn?
   let bn = null, bd = 1e9; for (const n of H.nodes.values()) { const d = Math.hypot(n.x - x, n.y - y); if (d < bd) { bd = d; bn = n; } }
   const nb = [...bn.nb.keys()].map(m => { const k = 8, why = []; for (let j = 0; j <= k; j++) { const px = bn.x + (m.x - bn.x) * j / k, py = bn.y + (m.y - bn.y) * j / k; why.push(luLegacy(px, py, 1500) ? 'L' : cityNear(px, py, 300) ? 'C' : railStationHit(px, py, 75, true) ? 'S' : ATLAS.water(px, py) ? 'w' : '.'); } return why.join(''); });
   out.push({ e: [x, y], nodeD: Math.round(bd), deg: bn.nb.size, nb, leg: !!luLegacy(x, y, 2500) }); }
  return JSON.stringify(out); }));
 await b.close(); })();
