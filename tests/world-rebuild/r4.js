const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); const p = await (await b.newContext({ viewport: { width: 1366, height: 768 } })).newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('http://localhost:8765/index.html'); await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForTimeout(800);
  await p.click('#newbtn'); await p.click('#wcards .card >> nth=0', { timeout: 800 }).catch(() => {}); await p.waitForTimeout(1500); await p.click('#helpclose').catch(() => {});
  const spots = await p.evaluate(() => { const J = []; const seen = new Set(); for (const L of ATLAS.RAILS) for (const n of L.nodes) if (n.nb.size >= 3 && !seen.has(n)) { seen.add(n); if (!railStationHit(n.x, n.y, 300, true) && !cityNear(n.x, n.y, 3000)) J.push([n.x, n.y]); } const st = railStations().find(s => s.kind === 'jct' || (s.lines && s.lines.length >= 2 && s.way)); return { j: J.slice(0, 2), st: st ? [st.x, st.y + 300] : null }; });
  console.log(JSON.stringify(spots));
  const list = [['jct1', ...spots.j[0]], ['jct2', ...spots.j[1]]]; if (spots.st) list.push(['jst', ...spots.st]);
  for (const [k, x, y] of list) { await p.evaluate(([x, y]) => { const P = S.player; P.x = x; P.y = y; G.cam.x = x; G.cam.y = y; G.camZoomOverride = 0.35; for (const e of G.enemies) e.dead = true; }, [x, y]); await p.waitForTimeout(3500); await p.screenshot({ path: '/tmp/claude-0/s/478473098749/scratchpad/tr/m/g_' + k + '.png' }); }
  console.log(errs.slice(0, 3)); await b.close(); })();
