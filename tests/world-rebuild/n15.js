// c2 선로 재배치 이전 저장 이전: 중간역(@w) 승차권 → 운임 환불 · 저장의 나머지(고철 · 노선 상태 · 거점)는 그대로
const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); const p = await (await b.newContext({ viewport: { width: 1366, height: 768 } })).newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('http://localhost:8765/index.html'); await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForTimeout(800);
  await p.click('#newbtn'); await p.click('#wcards .card >> nth=0', { timeout: 800 }).catch(() => {}); await p.waitForTimeout(1500); await p.click('#helpclose').catch(() => {});
  const before = await p.evaluate(() => { const L = ATLAS.RAILS.find(R => R.stops.filter(s => s.id.startsWith('@w')).length >= 2); const w = L.stops.filter(s => s.id.startsWith('@w')); S.civ.trip = { dest: w[1].id, legs: [{ line: L.id, from: w[0].id, to: w[1].id }], fare: 9 }; S.civ.rail.esS.st = 'damaged'; S.scrap = 300; saveGame(); return { scrap: S.scrap, rail: JSON.stringify([S.civ.rail.esS.st, S.civ.rail.esS.dmg, S.civ.rail.esS.why]) }; });
  await p.reload(); await p.waitForTimeout(800); await p.click('#contbtn'); await p.waitForTimeout(3000);
  const after = await p.evaluate(() => ({ trip: S.civ.trip, scrap: S.scrap, rail: JSON.stringify([S.civ.rail.esS.st, S.civ.rail.esS.dmg, S.civ.rail.esS.why]) })); /* rep 는 정비 노선이 시간에 따라 수리하는 진행값 */
  // 새 승차권은 판 번호가 붙고 그대로 유지된다
  const fresh = await p.evaluate(() => { const L = ATLAS.RAILS.find(R => R.id === 'esW'); S.civ.trip = { dest: 'zanhyang', legs: [{ line: 'esW', from: 'arka', to: 'zanhyang' }], fare: 5, nv: RAIL_NET_VER }; return true; });
  await p.waitForTimeout(1500); const kept = await p.evaluate(() => !!S.civ.trip);
  const bad = []; if (after.trip) bad.push('trip'); if (after.scrap !== before.scrap + 9) bad.push('refund'); if (after.rail !== before.rail) bad.push('railstate'); if (!kept) bad.push('fresh');
  console.log(JSON.stringify({ before, after, kept })); console.log('bad', JSON.stringify(bad)); console.log('errors', errs.length, errs.slice(0, 3)); await b.close(); })();
