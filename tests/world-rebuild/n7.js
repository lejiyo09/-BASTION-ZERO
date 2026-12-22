// 선로 · 역과 기지 겹침: 새 설치 차단 · 요새 정박 이동 · 월드 생성 회피 · 기존 저장 충돌 시 중간역 폐쇄(플레이어 것은 그대로)
const { chromium } = require('playwright');
const BASE = process.env.BZ_URL || 'http://localhost:8765/index.html';
(async () => {
  const b = await chromium.launch(); const p = await (await b.newContext({ viewport: { width: 1366, height: 768 } })).newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message + (e.stack || '').split('\n')[1]));
  const out = {}, bad = [], ok = (n, c) => { if (!c) bad.push(n); };
  await p.goto(BASE); await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForTimeout(800);
  await p.click('#newbtn'); await p.click('#wcards .card >> nth=0', { timeout: 800 }).catch(() => {}); await p.waitForTimeout(1500); await p.click('#helpclose').catch(() => {});
  // 중간역 하나 고르고 그 옆으로 이동
  out.chk = await p.evaluate(async () => {
    const st = railStations().find(s => s.way && ATLAS.contAt(s.x, s.y) === ATLAS.contAt(S.player.x, S.player.y));
    const P = S.player; P.x = st.x; P.y = st.y + 900; G.cam.x = P.x; G.cam.y = P.y; S.scrap = 5000; S.res.alloy = 50; S.story.ch = Math.max(1, S.story.ch);
    await new Promise(r => setTimeout(r, 1200));
    const q3 = ATLAS.pointAt(st.L, st.at + 3000), onTrack = { x: q3.x, y: q3.y }, T = railTrackDist(onTrack.x, onTrack.y); // 선로 위 한 점 (c2: 선로가 곡선이라 노선을 따라 3000)
    P.x = onTrack.x; P.y = onTrack.y + 200;
    const r1 = buildCheck('cannon', onTrack.x, onTrack.y), r2 = baseCheck(onTrack.x, onTrack.y), r3 = buildCheck('cannon', st.bld.x, st.bld.y);
    P.x = st.bld.x; P.y = st.bld.y + 300; const r4 = buildCheck('cannon', st.bld.x, st.bld.y); P.x = st.plat.x; P.y = st.plat.y + 200; const r5 = baseCheck(st.plat.x, st.plat.y);
    // 선로에서 충분히 떨어진 곳은 통과해야 한다 (선로 검사 때문에 막히지 않음)
    const far = { x: onTrack.x - Math.sin(q3.a) * 900, y: onTrack.y + Math.cos(q3.a) * 900 };
    const r6 = railOccupied(far.x, far.y, 60);
    // 요새 정박 지점이 선로 위면 옆으로
    const f = S.fortress, fx = f.x, fy = f.y; const okF = orderFortress(onTrack.x, onTrack.y); const tgt = { x: f.tx, y: f.ty }; f.route = []; f.tx = f.ty = null;
    return { st: st.name, dT: Math.round(T), r1: r1.why, r2: r2.why, r4: r4.why, r5: r5.why, r6, okF, tgtOcc: tgt.x == null ? 'none' : railOccupied(tgt.x, tgt.y, Math.max(FORT_HW, FORT_HH)), tgtD: tgt.x == null ? 0 : Math.round(Math.hypot(tgt.x - onTrack.x, tgt.y - onTrack.y)) };
  });
  // 월드 생성: 이미 만들어진 영토의 군락 · 상자 · 생존자가 역 구역 안에 없어야 (새로 만든 것)
  out.gen = await p.evaluate(() => { let n = 0, bad = []; for (const i in S.sectors) { const s = S.sectors[i]; if (!s || !s.nests) continue; for (const q of s.nests.concat(s.caches || [])) { n++; if (railStationHit(q.x, q.y, 0, true)) bad.push(i); } } return { n, bad: bad.length }; });
  // 기존 저장: 중간역 승강장 위에 시설 · 거점이 이미 있다 → 불러오면 그 역만 폐쇄, 시설은 그대로
  out.old = await p.evaluate(() => {
    const st = railStations().find(s => s.way && s.lines.length === 1 && S.civ.rail[s.L.id].st === 'ok' && ATLAS.contAt(s.x, s.y) === ATLAS.contAt(S.player.x, S.player.y)); // 운행 중인 노선의 역 (c2: 첫 역이 파손 노선일 수 있음)
    const s = addStruct('cannon', st.plat.x, st.plat.y, 'field'); s.hp = 100;
    S.bases = S.bases || []; S.bases.push({ id: 'Btest', sec: sectorAt(st.bld.x, st.bld.y), x: st.bld.x, y: st.bld.y, hp: OUTPOST_HP, state: 'active', lv: 1, t: 0 });
    const tr = railStations().find(q => q.id !== st.id && !q.city && ATLAS.contAt(q.x, q.y) === ATLAS.contAt(S.player.x, S.player.y)); const tp = { x: tr.x + 4000 * Math.cos(tr.a), y: tr.y + 4000 * Math.sin(tr.a) };
    const s2 = addStruct('wall', tp.x, tp.y, 'field');
    window._chk = { id: st.id, sx: s.x, sy: s.y, n: S.structs.length, nb: S.bases.length };
    saveGame(true); return { id: st.id, name: st.name, n: S.structs.length };
  });
  await p.reload(); await p.waitForTimeout(800); await p.click('#contbtn'); await p.waitForTimeout(2500);
  out.after = await p.evaluate(id => {
    const L = ATLAS.RAILS.find(L => L.stops.some(s => s.id === id)), k = L.stops.findIndex(s => s.id === id);
    // 열차가 그 역에 정차하는가: 하루 시간표를 훑어 정차 상태 stop===k 가 있는지
    let stops = 0; const T0 = S.time; for (let t = 0; t < 3000; t += 1) { S.time = T0 + t; for (const tr of civTrains()) if (tr.line === L && tr.stop === k && tr.wait > 0.01) stops++; } S.time = T0;
    const st = railStationAt(id), structOk = S.structs.some(s => s.type === 'cannon' && Math.abs(s.x - st.plat.x) < 1 && Math.abs(s.y - st.plat.y) < 1), baseOk = (S.bases || []).some(b => b.id === 'Btest');
    const inTrip = railStations().filter(s => !railStClosed(s.id)).some(s => s.id === id);
    const plan = railTripPlan('arka', id);
    const log = S.log.slice(0, 8).map(l => l.text).filter(t => t.includes('옮겼다'));
    const cn = S.structs.filter(s => s.type === 'cannon').sort((a, b) => Math.hypot(a.x - st.plat.x, a.y - st.plat.y) - Math.hypot(b.x - st.plat.x, b.y - st.plat.y))[0], bt = (S.bases || []).find(b => b.id === 'Btest'), moved = { cn: cn && [Math.round(cn.x - st.plat.x), Math.round(cn.y - st.plat.y), railOccupied(cn.x, cn.y, 20), cn.home], s: !!cn && !railOccupied(cn.x, cn.y, 20) && Math.hypot(cn.x - st.plat.x, cn.y - st.plat.y) < 3500, b: !!bt && !railOccupied(bt.x, bt.y, 60), n: S.structs.length };
    return { closed: railStClosed(id), stops, structOk, baseOk, inTrip, plan: !!plan, log, closedN: RAIL_CLOSED.size, moved, lineOk: S.civ.rail[L.id].st === 'ok', line: L.id };
  }, out.old.id);
  ok('block track', /선로/.test(out.chk.r1 || '') && /선로/.test(out.chk.r2 || ''));
  ok('block station', /역/.test(out.chk.r4 || '') && /역|선로/.test(out.chk.r5 || ''));
  ok('free ok', out.chk.r6 === null);
  ok('fort', out.chk.okF && out.chk.tgtOcc === null && out.chk.tgtD > 0);
  ok('gen', out.gen.bad === 0);
  // 2026-12-22: 역 위 기존 시설 · 거점은 지우지 않고 바로 옆으로 옮긴다 → 역은 그대로 운영
  ok('moved', !out.after.closed && out.after.stops > 0 && !out.after.structOk && out.after.moved.s && out.after.moved.b && out.after.moved.n === out.old.n && out.after.inTrip && out.after.plan === out.after.lineOk);
  ok('track warn', out.after.log.length === 1);
  console.log(JSON.stringify(out, null, 1)); console.log('bad', JSON.stringify(bad)); console.log('errors', errs.length, JSON.stringify(errs.slice(0, 4))); await b.close();
})();
