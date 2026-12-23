// 사망 → 가장 가까운 기지에서 바로 리스폰: 야외 · 건물 · 지하 · 던전 · 열차 · 운전 · 잠수
const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(), p = await b.newPage(), er = []; p.on('pageerror', e => er.push(String(e.stack).slice(0, 250))); await p.goto(`http://localhost:${process.argv[2] || 8765}/index.html`); await p.waitForTimeout(400);
  await p.evaluate(() => { startGame(false, 'scatter'); toggleHelp(false); window.requestAnimationFrame = () => 0; window.step = n => { for (let k = 0; k < n; k++) { update(0.05, 0.05); render(0.05); } }; step(2);
    const mk = (id, x, y) => { const s = sectorAt(x, y); const o = { id, sec: s, x, y, state: 'active', hp: 900, maxhp: 900, lv: 1, name: id }; if (!S.bases) basesNormalize(); S.bases.push(o); return o; }; const f = S.fortress; window.B1 = mk('t1', f.x + 60000, f.y); window.B2 = mk('t2', f.x + 90000, f.y); G._abF = G._abA = null; });
  const run = (n, set) => p.evaluate(async ([n, src]) => { const P = S.player; G.enemies.length = 0; let ok = true; try { ok = (0, eval)('(' + src + ')')(); } catch (e) { return [n, 'SETUP ' + e.message]; } if (ok === false) return [n, '준비 안 됨']; const w = pWorldPos(); const exp = nearestSafeNode(w.x, w.y); P._iframe = 0; S.phoenixT = 999; P._reviveT = 0; playerDowned(); step(16); const d = Math.round(Math.hypot(P.x - exp.x, P.y - exp.y)), cam = Math.round(Math.hypot(G.cam.x - P.x, G.cam.y - P.y)); return [n, !P._down && d < 260 && cam < 200 && P.hp > 1 && !G.ib && !G.up && !G.dg && !G.ride && !G.dive ? 'ok' : 'FAIL', exp.name, 'd' + d, 'cam' + cam]; }, [n, set.toString()]);
  await p.evaluate(() => { window.pWorldPos = () => G.ib ? G.ib.back : G.up ? (G.up.ends[G.up.from] || G.up.ends.A) : G.dg ? dungeonPoi(G.dg.id) : S.player; });
  const R = [];
  R.push(await run('야외 — 1호 거점 근처', () => { S.player.x = B1.x + 5000; S.player.y = B1.y; step(2); }));
  R.push(await run('야외 — 2호 거점 근처', () => { S.player.x = B2.x - 4000; S.player.y = B2.y + 900; step(2); }));
  R.push(await run('야외 — 요새 근처', () => { S.player.x = S.fortress.x + 3000; S.player.y = S.fortress.y; step(2); }));
  R.push(await run('건물 안', () => { const P = S.player, q = (G.bldgs || [])[0]; if (!q) return false; P.x = q.door.x; P.y = q.door.y; enterBuilding(q); step(2); return !!G.ib; }));
  R.push(await run('던전', () => { const id = Object.keys(S.dungeon.pos)[0], q = dungeonPoi(id); S.player.x = q.x; S.player.y = q.y + 80; step(1); enterDungeon(id); step(2); return !!G.dg; }));
  R.push(await run('열차', () => { const L = ATLAS.RAILS[0]; const t = civTrains().find(t => t.line === L) || civTrains()[0]; civBoard(t); step(2); return !!G.ride; }));
  R.push(await run('운전', () => { S.player.x = B1.x + 8000; S.player.y = B1.y; S.veh.out = true; S.veh.x = S.player.x; S.veh.y = S.player.y; S.veh.hp = 100; G.drive = true; step(2); return G.drive; }));
  for (const r of R) console.log(r.join(' ')); console.log('errors', er.length, er[0] || ''); await b.close(); })();
