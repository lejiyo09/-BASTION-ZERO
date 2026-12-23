// 거점 보스 졸개의 집결 지점(좌표만 있는 목표)에 도착해도 오류가 없다
const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(), p = await b.newPage(), bad = []; p.on('pageerror', e => bad.push(String(e))); p.on('console', m => m.type() === 'error' && bad.push(m.text().slice(0, 160))); await p.goto(`http://localhost:${process.argv[2] || 8765}/index.html`); await p.waitForTimeout(600);
  await p.evaluate(() => { startGame(false, 'scatter'); toggleHelp(false); G.adminGod = true; const P = S.player; window.__g = { x: P.x + 700, y: P.y }; for (let k = 0; k < 6; k++) { const e = spawnEnemy(['swarm', 'brute'][k % 2], P.x + 780 + k * 10, P.y + k * 12, 10); if (e) e.goal = { ...__g }; } }); await p.waitForTimeout(6000);
  const n = await p.evaluate(() => G.enemies.filter(e => !e.dead && e.goal && e.goal.hp === undefined && !e.goal.state).length); console.log(!bad.length && !n ? 'ok' : 'FAIL', '남은 지점 목표', n, 'errors', bad.length, bad[0] || ''); await b.close(); })();
