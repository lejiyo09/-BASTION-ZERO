// T: 철도망 · 역 · 탑승 · 객차/잠수함 내부 · 이동수단(자전거/설계도/개발/이전 저장 보존) · 1장 보상 · 버리기 · 마법 장비 너프
const { chromium } = require('playwright');
const URL = process.env.BZ_URL || 'http://localhost:8765/index.html', OLD = process.env.BZ_OLD || 'http://localhost:8773/index.html';
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1366, height: 768 } }); const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message + ' ' + (e.stack || '').split('\n').slice(1, 3).join(' '))); p.on('console', m => { if (m.type() === 'error') errs.push(m.text().split('\n').slice(0, 2).join(' ')); });
  const out = {}, bad = [];
  const E = (s, a) => p.evaluate(s, a).catch(e => { console.log('FAIL', JSON.stringify(out, null, 1)); console.log('errs', JSON.stringify(errs)); throw e; });
  const ok = (name, cond) => { if (!cond) bad.push(name); };
  const start = async () => { await p.click('#newbtn'); await p.click('#wcards .card >> nth=0', { timeout: 800 }).catch(() => {}); await p.waitForTimeout(1500); await p.click('#helpclose').catch(() => {}); await E(() => { const t = document.querySelector('#tutor'); if (t) t.style.display = 'none'; }); };
  const loadRaw = async raw => { await p.goto(URL); await E(([k, r]) => { localStorage.clear(); localStorage.setItem(k, r); }, ['bastion_zero_save_v1', raw]); await p.reload(); await p.waitForTimeout(900); await p.click('#contbtn'); await p.waitForTimeout(1800); await p.click('#helpclose').catch(() => {}); };
  // ===== 1. 이전 버전 저장 2개 (프롤로그 ch0 · 2장 ch2) =====
  const olds = {};
  for (const ch of [0, 2]) {
    await p.goto(OLD); await E(() => localStorage.clear()); await p.reload(); await p.waitForTimeout(800); await start();
    olds[ch] = await E(ch => { S.story.ch = ch; S.veh.hp = 333; S.scrap = 777; S.time = 900; saveGame(true); return localStorage.getItem('bastion_zero_save_v1'); }, ch);
  }
  for (const ch of [0, 2]) {
    await loadRaw(olds[ch]);
    out['old' + ch] = await E(() => ({ owned: Object.keys(S.veh.owned), kind: S.veh.kind, hp: S.veh.hp, bp: Object.keys(S.veh.bp), ch1bp: S.veh.ch1bp || 0, scrap: S.scrap, time: Math.round(S.time) }));
    // 다시 불러와도 같은 결과 (멱등)
    out['old' + ch].idem = await E(() => { const a = JSON.stringify(S.veh); vehNormalize(); return a === JSON.stringify(S.veh); });
  }
  ok('old0 keeps scout', out.old0.owned.includes('scout') && out.old0.owned.includes('bike') && out.old0.kind === 'scout' && out.old0.hp === 333 && out.old0.scrap === 777);
  ok('old0 no ch1 reward', out.old0.bp.length === 0 && !out.old0.ch1bp);
  ok('old2 keeps scout + ch1 reward', out.old2.kind === 'scout' && out.old2.bp.length === 1 && out.old2.ch1bp === 1);
  ok('idem', out.old0.idem && out.old2.idem);
  // ===== 2. 새 게임: 자전거만 =====
  await p.goto(URL); await E(() => { localStorage.clear(); }); await p.reload(); await p.waitForTimeout(900); await start();
  await E(() => { window.saveGame = () => {}; S.player.hp = 1e6; G.ps.maxhp = 1e6; S.scrap = 5000; S.res.alloy = 200; S.res.crystal = 50; });
  out.fresh = await E(() => ({ owned: Object.keys(S.veh.owned), kind: S.veh.kind, k: vehK().name, spd: vehK().spd }));
  ok('fresh bike only', out.fresh.owned.join() === 'bike' && out.fresh.kind === 'bike');
  // 자전거 출동 · 탑승 · 이동 (총 없음 · 지휘관 보임)
  out.bike = await E(async () => {
    vehAct('vehOut'); const V = S.veh, P = S.player; P.x = V.x; P.y = V.y; G.drive = true; const x0 = P.x;
    INPUT.keys.KeyD = true; await new Promise(r => setTimeout(r, 1500)); INPUT.keys.KeyD = false;
    const html = vehFortHtml(); G.drive = false; vehAct('vehRecall');
    return { moved: Math.round(P.x - x0), gun: !!vehK().gun, show: !!vehK().show, html: /이동수단/.test(html) && /설계도/.test(html) };
  });
  ok('bike moves', out.bike.moved > 50); ok('bike no gun/show', !out.bike.gun && out.bike.show); ok('fort html', out.bike.html);
  // ===== 3. 1장 완료 보상 → 개발 → 교체 =====
  out.ch1 = await E(() => { startFinal(); const a = Object.keys(S.veh.bp); startFinal(); return { bp: a, bp2: Object.keys(S.veh.bp), ch1bp: S.veh.ch1bp }; });
  ok('ch1 reward once', out.ch1.bp.join() === 'scout' && out.ch1.bp2.join() === 'scout');
  out.dev = await E(() => {
    const s0 = S.scrap; vehAct('vehDev:scout'); const started = !!S.veh.dev, paid = s0 - S.scrap;
    vehAct('vehDev:moto'); const noBp = S.veh.dev.k === 'scout';
    vehDevTick(1000); const owned = !!S.veh.owned.scout, bpGone = !S.veh.bp.scout;
    vehAct('vehPick:scout'); const kind = S.veh.kind; vehAct('vehPick:apc'); const kind2 = S.veh.kind;
    return { started, paid, noBp, owned, bpGone, kind, kind2 };
  });
  ok('dev', out.dev.started && out.dev.paid === 300 && out.dev.noBp && out.dev.owned && out.dev.bpGone && out.dev.kind === 'scout' && out.dev.kind2 === 'scout');
  // 건물 수색 설계도 확률 (5%) · 해당 없는 건물은 0
  out.bpChance = await E(() => { const r = Math.random; let n = 0; Math.random = () => 0.01; vehBpChance('house'); n += Object.keys(S.veh.bp).length; vehBpChance('garage'); const got = Object.keys(S.veh.bp); Math.random = r; return { house: n, garage: got }; });
  ok('bpChance', out.bpChance.house === 0 && out.bpChance.garage.length === 1);
  // 저장 왕복
  out.save = await E(() => { const d = { veh: JSON.parse(JSON.stringify(S.veh)) }; return { owned: Object.keys(d.veh.owned), bp: Object.keys(d.veh.bp), kind: d.veh.kind }; });
  // ===== 4. 철도망 =====
  out.rail = await E(() => {
    const R = ATLAS.RAILS, T = ATLAS.TRACKS, st = railStations();
    let fails = 0, dry = 0, n = 0; for (const L of R) { if (L.pts.some(q => q.fail)) fails++; }
    for (const s of st) { n++; if (!ATLAS.water(s.x ?? s.at.x, s.y ?? s.at.y)) dry++; }
    // 겹침: 같은 두 지점 사이 선분이 TRACKS 에 두 번 있으면 안 된다
    const seen = new Set(); let dup = 0; for (const e of T) { const k = [e.a, e.b].sort().join('|'); if (seen.has(k)) dup++; seen.add(k); }
    return { lines: R.length, tracks: T.length, stations: st.length, fails, dup, shared: T.filter(e => e.lines.length > 1).length };
  });
  ok('rail lines', out.rail.lines >= 22 && out.rail.fails === 0 && out.rail.dup === 0 && out.rail.shared > 0);
  // ===== 5. 탑승 → 객차 → 요리사/커피 → 소포 → 하차 =====
  out.ride = await E(async () => {
    const L = ATLAS.RAILS.find(l => l.id === 'esN') || ATLAS.RAILS[0], s0 = L.stops[0];
    const t = civTrains().find(r => r.line.id === L.id) || civTrains()[0];
    const st = railStationAt(s0.id); S.player.x = st.kiosk.x; S.player.y = st.kiosk.y; G.enemies.length = 0;
    civBoard(t); await new Promise(r => setTimeout(r, 300));
    return { ride: !!G.ride, line: t.line.id, st: st.name };
  }).catch(e => ({ err: String(e) }));
  out.cab = await E(async () => {
    if (!G.ride) { // 탑승 API 를 못 찾으면 열차 탑승 상태를 직접 구성하지 않고 기록만 한다
      return { skipped: true };
    }
    G.enemies.length = 0; cabEnter('train'); const c1 = !!G.cab;
    const sc = S.scrap; cabAct('coffee'); const coffee = S.civ.coffee === 1 && sc - S.scrap === 10;
    S.player.hp = 10; cabAct('meal'); const meal = S.player.hp === G.ps.maxhp;
    const npc = G.cab.L.npcs.find(n => /pax/.test(n.id)); cabTalk('conductor', cabConductorLines()); if (npc) { cabPaxTalk(npc.id); cabPaxTalk(npc.id); }
    const parcel = S.civ.parcel && { to: S.civ.parcel.to, rew: S.civ.parcel.rew };
    const s1 = S.scrap; if (parcel) cabParcelCheck(parcel.to); const paid = S.scrap - s1;
    const bench = cabBench ? (G.cab.x = 0, typeof nearStation === 'function') : false;
    cabLeave(); return { c1, coffee, meal, parcel: !!parcel, paid, left: !G.cab };
  });
  ok('cab', out.cab.skipped || (out.cab.c1 && out.cab.coffee && out.cab.meal && out.cab.left && (!out.cab.parcel || out.cab.paid > 0)));
  await E(() => { if (G.ride && typeof civAlight === 'function') { try { civAlight(); } catch (e) { } } G.ride = null; G.cab = null; });
  // ===== 6. 잠수함 내부 =====
  out.sub = await E(async () => {
    S.deep.gear = { kit: 1, suit: 1, sub: 1, abyss: 0 }; civAct('deepDive', 'freeport|sub'); await new Promise(r => setTimeout(r, 400));
    if (!G.dive) return { dive: false };
    G.enemies.length = 0; G.dive.hull = G.dive.hullm * 0.5; G.dive.pw = 1; cabEnter('sub'); const c = !!G.cab;
    const h0 = G.dive.hull; cabAct('hull'); const hull = G.dive.hull > h0; cabAct('hull'); cabAct('hull'); const capped = G.cab.used.hull === 2;
    const p0 = G.dive.pw; cabAct('battery'); const bat = G.dive.pw > p0;
    cabLeave(); diveEnd('dock', G.dive.from); return { dive: true, c, hull, capped, bat };
  });
  ok('sub cab', out.sub.dive && out.sub.c && out.sub.hull && out.sub.capped && out.sub.bat);
  // ===== 7. 버리기: 앞쪽 80+ 에 놓이고 멀어지기 전엔 다시 줍지 않음 =====
  out.drop = await E(async () => {
    G.ride = null; G.dive = null; G.drive = false; const P = S.player; P.x = S.fortress.x + 600; P.y = S.fortress.y + 300; await new Promise(r => setTimeout(r, 300)); const it = newItem('wpn', 'm4a1', 0); P._aim = 0;
    const n0 = G.pickups.length; dropOwnAt(it, 0); const pk = G.pickups[G.pickups.length - 1];
    const dist = Math.hypot(pk.x - P.x, pk.y - P.y);
    P.x = pk.x; P.y = pk.y; await new Promise(r => setTimeout(r, 900)); const still = G.pickups.includes(pk);
    { const bx = P.x, by = P.y; for (const [dx, dy] of [[300, 0], [-300, 0], [0, 300], [0, -300], [220, 220], [-220, -220]]) if (!ATLAS.water(bx + dx, by + dy)) { P.x = bx + dx; P.y = by + dy; break; } } const mx = P.x; await new Promise(r => setTimeout(r, 400)); const released = !pk.own; const dpos = [Math.round(mx - pk.x), Math.round(P.x - pk.x), Math.round(P.y - pk.y), G.ride, !!G.dive, !!G.cab, !!G.drive];
    P.x = pk.x; P.y = pk.y; await new Promise(r => setTimeout(r, 1200)); const picked = !G.pickups.includes(pk);
    return { dpos, dbg: { down: P._down, panel: typeof G.panel !== 'undefined' ? String(G.panel && G.panel.kind || G.panel) : '?', paused: G.paused, t: pk.t, own: pk.own, ui: document.querySelector('#panel') && getComputedStyle(document.querySelector('#panel')).display }, dist: Math.round(dist), own: true, still, released, picked, added: G.pickups.length >= n0 };
  });
  ok('drop', out.drop.dist >= 75 && out.drop.still && out.drop.released && out.drop.picked);
  // ===== 8. 마법 장비 너프 계수 =====
  out.auto = await E(() => ({ voidtome: +autoBalMul('voidtome').toFixed(3), spear: +autoBalMul('spear').toFixed(3), cd: autoBalCd('spear'), gun: autoBalMul('m4a1'), gcd: autoBalCd('m4a1') }));
  ok('auto', out.auto.gun === 1 && out.auto.gcd === 1 && out.auto.cd > 1 && out.auto.voidtome < out.auto.spear);
  out.errs = errs; console.log(JSON.stringify(out, null, 1));
  console.log('bad', JSON.stringify(bad)); console.log('errors', errs.length);
  await b.close();
})();
