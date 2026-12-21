const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1366, height: 768 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message + ' ' + (e.stack || '').split('\n')[1])); p.on('console', m => { if (m.type() === 'error') errs.push(m.text().split('\n').slice(0, 2).join(' ')); });
  await p.goto('http://localhost:8765/index.html'); await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForTimeout(800);
  await p.click('#newbtn'); await p.click('#wcards .card >> nth=0', { timeout: 800 }).catch(() => {}); await p.waitForTimeout(1200); await p.click('#helpclose').catch(() => {});
  await p.evaluate(() => { S.story.ch = 1; S.player.hp = 1e6; G.ps.maxhp = 1e6; S.scrap = 5000; S.res.alloy = 20; S.fortress.hp = 1e6; });
  // 1) long march from legacy to arka carrier dock
  const r = await p.evaluate(() => { const c = ATLAS.CITIES.find(c => c.id === 'arka'), sp = carrierSpot(c); const ok = orderFortress(sp.land.x, sp.land.y); const f = S.fortress; return { ok, n: f.route.length, len: Math.round(routeLen(f.route, f.x, f.y)), march: f.march, wet: f.route.filter(q => ATLAS.water(q.x, q.y)).length, tgt: [sp.land.x | 0, sp.land.y | 0] }; });
  console.log('march', JSON.stringify(r));
  await p.waitForTimeout(3000);
  console.log('moved', await p.evaluate(() => JSON.stringify([S.fortress.x | 0, S.fortress.y | 0, S.fortress.march])));
  // fast-forward fortress along route
  await p.evaluate(() => { const f = S.fortress; while (f.route.length > 1) f.route.shift(); const t = f.route[0]; f.x = t.x + 3; f.y = t.y; });
  await p.waitForTimeout(1500);
  console.log('arrived', await p.evaluate(() => JSON.stringify({ F: [S.fortress.x | 0, S.fortress.y | 0], route: S.fortress.route.length, march: S.fortress.march, water: ATLAS.water(S.fortress.x, S.fortress.y) })));
  // 2) cross-continent order should refuse
  console.log('refuse', await p.evaluate(() => { const c = ATLAS.CITIES.find(c => c.id === 'sahar'); return orderFortress(c.x, c.y); }));
  // 3) carrier
  await p.evaluate(() => { const sp = carrierSpot(ATLAS.CITIES.find(c => c.id === 'arka')); S.player.x = sp.land.x + 100; S.player.y = sp.land.y + 300; });
  await p.waitForTimeout(1500);
  await p.evaluate(() => openPanel('civ', { c: 'arka', f: 'carrier' })); await p.waitForTimeout(300); await p.screenshot({ path: 's4_panel.png' });
  const structs0 = await p.evaluate(() => JSON.stringify(S.structs.filter(s => s.home === 'f').map(s => [s.type, s.hp, s.lv])));
  await p.evaluate(() => { carrierStart(ATLAS.CITIES.find(c => c.id === 'arka'), ATLAS.CITIES.find(c => c.id === 'freeport')); closePanel(); });
  await p.waitForTimeout(10000);
  console.log('sail', await p.evaluate(() => JSON.stringify({ ph: S.fortress.carrier.phase, s: S.fortress.carrier.s | 0, len: S.fortress.carrier.len | 0, F: [S.fortress.x | 0, S.fortress.y | 0], P: [S.player.x | 0, S.player.y | 0], inter: G.interact && G.interact.label })));
  await p.screenshot({ path: 's4_carrier.png' });
  await p.evaluate(() => saveGame(true)); 
  await p.evaluate(() => { S.fortress.carrier.s = S.fortress.carrier.len - 100; });
  await p.waitForTimeout(11000);
  console.log('landed', await p.evaluate(() => JSON.stringify({ carrier: !!S.fortress.carrier, F: [S.fortress.x | 0, S.fortress.y | 0], cont: ATLAS.contAt(S.fortress.x, S.fortress.y), water: ATLAS.water(S.fortress.x, S.fortress.y), P: [S.player.x | 0, S.player.y | 0], ride: G.carrierRide, log: S.log[0].text })));
  console.log('structs kept', structs0 === await p.evaluate(() => JSON.stringify(S.structs.filter(s => s.home === 'f').map(s => [s.type, s.hp, s.lv]))));
  // now Varka by land: freeport -> sahar
  console.log('to sahar', await p.evaluate(() => { const c = ATLAS.CITIES.find(c => c.id === 'sahar'); const ok = orderFortress(c.x + 1500, c.y + 1500); return [ok, S.fortress.route.length, S.fortress.march]; }));
  await p.screenshot({ path: 's4_land.png' });
  // 4) vehicle
  await p.evaluate(() => { S.fortress.route = []; S.veh.owned.scout = 1; vehAct('vehPick:scout'); vehAct('vehOut'); }); await p.waitForTimeout(300);
  await p.evaluate(() => { S.player.x = S.veh.x; S.player.y = S.veh.y; }); await p.keyboard.press('k'); await p.waitForTimeout(200);
  const x0 = await p.evaluate(() => [S.player.x, G.drive]);
  await p.keyboard.down('d'); await p.waitForTimeout(2000); await p.keyboard.up('d');
  const x1 = await p.evaluate(() => [S.player.x, G.drive]);
  console.log('drive', JSON.stringify(x0), JSON.stringify(x1), 'speed', Math.round((x1[0] - x0[0]) / 2));
  await p.keyboard.press('l'); await p.waitForTimeout(300);
  console.log('scan', await p.evaluate(() => JSON.stringify(G.vehDock && G.vehDock.length)));
  await p.screenshot({ path: 's4_veh.png' });
  await p.keyboard.press('k'); console.log('out', await p.evaluate(() => G.drive));
  // reload during nothing; save/load keeps veh
  await p.evaluate(() => saveGame(true)); await p.reload(); await p.waitForTimeout(800); await p.click('#contbtn'); await p.waitForTimeout(1500);
  console.log('reload', await p.evaluate(() => JSON.stringify({ veh: S.veh.out, F: [S.fortress.x | 0, S.fortress.y | 0], civ: Object.keys(S.civ.city).length })));
  console.log('errors', errs.length, errs.slice(0, 6).join('\n'));
  await b.close();
})();
