const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); const p = await (await b.newContext({ viewport: { width: 1366, height: 768 } })).newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('http://localhost:8766/index.html'.replace('8766','8765')); await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForTimeout(800);
  await p.click('#newbtn'); await p.click('#wcards .card >> nth=0', { timeout: 800 }).catch(() => {}); await p.waitForTimeout(1500); await p.click('#helpclose').catch(() => {});
  const spots = await p.evaluate(() => { const H = luHighways(); let br = null, sf = null;
    for (const s of H.segs) { const mx = (s.x1 + s.x2) / 2, my = (s.y1 + s.y2) / 2; if (!br && s.w >= 110 && ATLAS.water(mx, my) && !ATLAS.water(mx + 1500, my) && !cityNear(mx, my, 5000)) br = [mx, my]; }
    for (const st of railStations()) { if (st.city || !st.bld) continue; const q = luHwNearest(st.bld.x, st.bld.y, 1200); if (q) { sf = [st.x, st.y]; break; } }
    return { br, sf }; });
  console.log(JSON.stringify(spots));
  for (const [k, v] of Object.entries(spots)) { if (!v) continue; const walk = await p.evaluate(([x, y, Z]) => { const P = S.player; P.x = x; P.y = y; G.cam.x = x; G.cam.y = y; G.camZoomOverride = Z; for (const e of G.enemies) e.dead = true; return civOnDeck(x, y); }, [...v, +(process.env.Z || 0.3)]); await p.waitForTimeout(3500); console.log(k, 'walk', walk); await p.screenshot({ path: '/tmp/claude-0/s/478473098749/scratchpad/tr/m/c_' + k + '.png' }); }
  console.log(errs.slice(0, 3)); await b.close(); })();
