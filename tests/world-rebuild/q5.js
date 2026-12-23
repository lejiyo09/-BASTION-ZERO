// c5: 철도 전용 승차권 · 노선 띠 · 건너뛰기 · 열차/여객선 내부 활동
const { chromium } = require('playwright'); const fs = require('fs'); const O = __dirname + '/../q'; fs.mkdirSync(O, { recursive: true });
(async () => {
  const b = await chromium.launch(), bad = []; const ok = (n, v, x) => console.log((v ? 'ok   ' : 'FAIL ') + n + (x !== undefined ? '  ' + JSON.stringify(x) : ''));
  const p = await (await b.newContext({ viewport: { width: 1366, height: 768 } })).newPage(); p.on('pageerror', e => bad.push(String(e.stack || e).slice(0, 300)));
  p.setDefaultTimeout(6000); await p.goto('http://localhost:8765/index.html'); await p.waitForTimeout(800); const E = (f, a) => p.evaluate(f, a), wait = ms => p.waitForTimeout(ms), shot = n => p.screenshot({ path: `${O}/${n}.png` });
  await E(() => { startGame(false, 'scatter'); const t = document.querySelector('#tutor'); if (t) t.style.display = 'none'; toggleHelp(false); S.story.ch = 1; S.scrap = 5000; S.res = { alloy: 99, crystal: 99, bio: 9 }; G.adminGod = true; S.bpReg['med:medkit'] = true; });
  // 승차권: 전 역 조합 표본에서 구간이 모두 철도, 목록 = 실제로 갈 수 있는 역
  const r = await E(() => { const st = railStations().filter(s => !railStClosed(s.id)); let n = 0, miss = 0, sea = 0, extra = 0; for (let i = 0; i < 24; i++) { const a = st[(i * 37) % st.length], R = railReach(a.id); for (let j = 0; j < 40; j++) { const t = st[(j * 53 + i) % st.length]; if (t === a) continue; const q = railTripPlan(a.id, t.id); n++; if (!!q !== R.has(t.id)) miss++; if (q && q.legs.some(g => !ATLAS.RAILS.some(L => L.id === g.line))) sea++; } } return { all: st.length, n, miss, sea }; });
  ok('승차권은 철도만 · 목록과 경로 일치', r.miss === 0 && r.sea === 0 && r.n > 500, r);
  const old = await E(() => { const W = ATLAS.SEAWAYS[0], s0 = S.scrap; S.civ.trip = { dest: W.stops[1].id, legs: [{ line: W.id, from: W.stops[0].id, to: W.stops[1].id }], fare: 33, nv: 3 }; civNormalize(); const kept = !!S.civ.trip; civTripTick(0.1); return [kept, S.civ.trip, S.scrap - s0]; });
  ok('배 구간이 든 옛 표는 운임 환불', old[0] && !old[1] && old[2] === 33, old);
  // 긴 환승 여행 고르기
  const trip = await E(() => { let best = null; for (const a of railStations().filter(s => s.city)) for (const t of railStations().filter(s => s.city)) { if (a === t) continue; const q = railTripPlan(a.id, t.id); if (q && q.legs.length >= 2 && (!best || q.t > best.t)) best = { a: a.id, b: t.id, t: q.t, n: q.legs.length }; } const st = railStationAt(best.a); S.player.x = st.kiosk.x; S.player.y = st.kiosk.y; navCheckWindow(); railTripBuy(best.a, best.b); return best; }); await wait(900);
  ok('사면 바로 출발', await E(() => !!G.ride && !G.ride.sea), trip); await shot('strip_train');
  await E(() => cabEnter('train')); await wait(300); await shot('cab_view');
  const seen = await E(async () => { const o = []; for (const q of G.cab.L.objs) { let hit = 0; for (let a = 0; a < 24 && !hit; a++) for (const rr of [10, 30, 50, 65]) { const x = q.x + Math.cos(a / 24 * 6.283) * rr, y = q.y + Math.sin(a / 24 * 6.283) * rr; if (cabOk(x, y, 14)) { G.cab.x = x; G.cab.y = y; const c = cabInteract(); if (c) { hit = 1; o.push(q.id + ':' + c.label.slice(0, 18)); break; } } } if (!hit) o.push('NO ' + q.id); } return o; });
  ok('객차 설비 모두 닿는다', !seen.some(s => s.startsWith('NO')), seen);
  // 이어진 통로로 실제 걷기
  const walk = async () => E(() => { const L = G.cab.L, s = L.start, q = [[s.x, s.y]], v = new Set(); while (q.length) { const [x, y] = q.pop(), k = Math.round(x / 10) + ',' + Math.round(y / 10); if (v.has(k) || !cabOk(x, y, 14)) continue; v.add(k); q.push([x + 10, y], [x - 10, y], [x, y + 10], [x, y - 10]); } return L.objs.filter(o => ![...v].some(k => { const [a, c] = k.split(',').map(n => n * 10); return (a - o.x) ** 2 + (c - o.y) ** 2 < o.r * o.r; })).map(o => o.id); });
  ok('객차 끝에서 끝까지 걸어서 닿는다', (await walk()).length === 0, await walk());
  await E(() => { G.cab.x = 1760 + 400; G.cab.y = 130; }); await wait(200); await shot('cab_work'); await E(() => { G.cab.x = 2640 + 400; }); await wait(200); await shot('cab_play');
  // 생산
  await E(() => { cabProdAdd('ammo:light'); cabProdAdd('med:medkit'); }); const a0 = await E(() => [S.inv.ammo.light, countItem('med', 'medkit')]); await E(() => cabProdTick(39)); const a1 = await E(() => [S.inv.ammo.light, countItem('med', 'medkit'), S.civ.prod.length]);
  ok('이동 작업대 생산', a1[0] === a0[0] + 60 && a1[1] === a0[1] + 2 && a1[2] === 0, [a0, a1]);
  await E(() => openPanel('cab', { f: 'prod' })); await wait(150); await shot('panel_prod'); await E(() => { closePanel(); openPanel('cab', { f: 'tune' }); }); await wait(150); await shot('panel_tune');
  // 조율: 실제 클릭으로 시작 → 바늘이 칸에 오면 Space
  const d0 = await E(() => wStats(S.inv.eq.w[0]).mul); await p.click('[data-act="cab:tune"]'); for (let i = 0; i < 400; i++) { const s = await E(() => { const g = G.cabGame; if (!g || g.over) return 2; g.dir = 0; g.x = g.z; return 1; }); if (s === 2) break; await p.keyboard.press('Space'); await wait(40); } await shot('game_tune');
  const d1 = await E(() => [wStats(S.inv.eq.w[0]).mul, S.inv.eq.w[0].tune, G.cabGame && G.cabGame.res]); ok('조율 성공 → 피해 +4%', d1[1] === 1 && Math.abs(d1[0] / d0 - 1.04) < 0.005, [d0, d1]); await wait(350); await p.keyboard.press('Space');
  // 놀이
  await E(() => cabGameStart('range')); await wait(1500); await shot('game_range'); const sc = await E(() => { const g = G.cabGame; for (let i = 0; i < 25; i++) { g.ts = [{ x: 100, y: 200, k: 0, t: 1 }]; CAB_GAMES.range.click(g, 100, 200); } const s0 = S.scrap; g.left = 0.01; return s0; }); await wait(200); ok('사격 연습 보상', await E(s => S.scrap === s + 25 && S.civ.sharp === 1, sc), await E(() => G.cabGame.res)); await E(() => cabGameClose());
  await E(() => cabGameStart('cards')); await wait(200); await E(() => { const g = G.cabGame; for (let k = 0; k < 6; k++) for (let q = 0; q < 12; q++) if (g.d[q] === k) CAB_GAMES.cards.click(g, 110 + (q % 6) * 92 + 20, 100 + (q / 6 | 0) * 104 + 20); }); await wait(150); await shot('game_cards'); ok('카드', await E(() => /고철 \+40/.test(G.cabGame.res)), await E(() => G.cabGame.res)); await E(() => cabGameClose());
  const v0 = await E(() => G.ride.ch.spd); await E(() => { cabGameStart('boiler'); }); await wait(300); await shot('game_boiler'); await E(() => { G.cabGame.in = 12; }); await wait(200); ok('화부 → 속도 +35%', await E(v => Math.abs(G.ride.ch.spd / v - 1.35) < 0.01, v0)); await E(() => cabGameClose());
  // 건너뛰기: 환승 포함 최종 목적지까지
  const t0 = await E(() => S.time); await p.keyboard.press('Enter'); for (let k = 0; k < 20 && await E(() => !!G.ride || !!S.civ.trip); k++) await wait(300); const e = await E(() => ({ log: S.log ? S.log.slice(0, 8).map(q => q.t + ':' + q.text) : 0, ride: !!G.ride, trip: S.civ.trip, cab: !!G.cab, t: S.time, x: S.player.x, y: S.player.y })); const dst = await E(id => { const s = railStationAt(id); return [s.kiosk.x, s.kiosk.y]; }, trip.b);
  ok('건너뛰기 → 환승 지나 목적지 도착', !e.ride && !e.trip && !e.cab && Math.hypot(e.x - dst[0], e.y - dst[1]) < 300, { log: e.log, wet: await E(d => ATLAS.water(d[0], d[1]), dst), dt: Math.round(e.t - t0), d: Math.round(Math.hypot(e.x - dst[0], e.y - dst[1])) });
  // 배
  await E(() => { const W = ATLAS.SEAWAYS[0]; civSail(W, 0, 1); }); await wait(800); await shot('strip_ship'); await E(() => cabEnter('ship')); await wait(300); ok('선실 설비 걸어서 닿음', (await walk()).length === 0, await walk());
  await shot('ship_deck'); await E(() => { G.cab.x = 860; G.cab.y = 200; }); await wait(200); await shot('ship_lounge'); await E(() => { G.cab.x = 1950; G.cab.y = 140; }); await wait(200); await shot('ship_bridge');
  const talk = await E(() => cabCaptainLines()); ok('선장 대사', talk.length >= 3, talk);
  await E(() => { cabGameStart('fish'); G.cabGame.st = 'bite'; G.cabGame.w = 5; }); await p.keyboard.press('Space'); await wait(300); await shot('game_fish'); ok('낚시 줄 감기', await E(() => G.cabGame.st === 'reel')); await E(() => { G.cabGame.got = 2; }); await wait(500); ok('낚시 결과', await E(() => /\/3\)/.test(G.cabGame.res)), await E(() => G.cabGame.res)); await E(() => cabGameClose());
  const btn = await E(() => $('rideskip').style.display); await p.click('#rideskip'); await wait(1200); ok('배 건너뛰기 단추', btn === 'block' && await E(() => !G.ride && !G.cab));
  console.log('errors', bad.length, bad.slice(0, 4)); await b.close();
})();
