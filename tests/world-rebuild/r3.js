const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); const p = await (await b.newContext()).newPage(); await p.goto('http://localhost:8765/index.html'); await p.waitForTimeout(1500);
 console.log(await p.evaluate(() => { const out = []; for (const L of ATLAS.RAILS) { const S = L.nodes; // find stop nodes by fix & coords
   L.stops.forEach((st, k) => { if (k === 0 || k === L.stops.length - 1 || st.way) return; const i = S.findIndex(n => Math.abs(n.x - st.x) < 1 && Math.abs(n.y - st.y) < 1); if (i <= 0 || i >= S.length - 1) return; let n = 0; while (i - n - 1 >= 0 && i + n + 1 < S.length && S[i - n - 1] === S[i + n + 1]) n++; if (n) out.push([L.id, st.id, n, Math.round(n * 4.5) + 'km']); }); }
  return JSON.stringify(out); }));
 await b.close(); })();
