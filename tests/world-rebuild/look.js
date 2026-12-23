// 실제 게임 루프로 도시 · 항구를 본다
const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1366, height: 768 } }), er = []; p.on('pageerror', e => er.push(e.message)); await p.goto('http://localhost:8765/index.html'); await p.waitForTimeout(400);
  await p.evaluate(() => { startGame(false, 'scatter'); toggleHelp(false); G.adminGod = true; const t = document.querySelector('#tutor'); if (t) t.style.display = 'none'; });
  for (const [n, id, w] of [['st', 'arka', 0], ['mid', 'arka', 1], ['port', 'arka', 2], ['st2', 'zanhyang', 1]]) { const r = await p.evaluate(([id, w]) => { const c = ATLAS.CT[id], L = civLayout(c), P = S.player, st = railStationAt(id); let q = w === 0 ? st.kiosk || st : w === 2 ? L.pierEnd : null; if (!q) { let bd = 1e9; for (const x of L.bld) { const d = Math.abs(Math.hypot(x.x - c.x, x.y - c.y) - 2200); if (d < bd) { bd = d; q = x; } } q = { x: q.x, y: q.y + q.h / 2 + 90 }; } P.x = q.x; P.y = q.y; G.cam.x = P.x; G.cam.y = P.y; return [L.bld.length, L.nodes.length]; }, [id, w]);
    await p.waitForTimeout(4500); await p.screenshot({ path: `c5shot/${n}.png` }); console.log(n, r.join('/')); }
  console.log('errors', er.length, er[0] || ''); await b.close(); })();
