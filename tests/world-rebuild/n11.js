// 토지 이용(도심 · 마을 · 농지 · 광산 …) + 열린 세계 건물 진입 · 저장 + 원거리 적(스피터) 상한
const { chromium } = require('playwright');
const BASE = process.env.BZ_URL || 'http://localhost:8765/index.html';
(async () => {
  const b = await chromium.launch(); const p = await (await b.newContext({ viewport: { width: 1366, height: 768 } })).newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message + ' ' + (e.stack || '').split('\n')[1])); const out = {}, bad = [], ok = (n, c) => { if (!c) bad.push(n); };
  await p.goto(BASE); await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForTimeout(800);
  await p.click('#newbtn'); await p.click('#wcards .card >> nth=0', { timeout: 800 }).catch(() => {}); await p.waitForTimeout(1500); await p.click('#helpclose').catch(() => {});
  await p.evaluate(() => { G.adminGod = true; const t = document.querySelector('#tutor'); if (t) t.style.display = 'none'; });
  out.stat = await p.evaluate(() => { const z = {}; let nb = 0, badB = 0; const t0 = performance.now(); for (let i = 0; i < GW * GH; i += 61) { const P = luPlan(i); z[P.zone] = (z[P.zone] || 0) + 1; nb += P.bld.length; for (const q of P.bld) { const T = BTYPES[q.type]; if (ATLAS.water(q.x, q.y) || owOnRail(q.x, q.y, 100) || cityNear(q.x, q.y, 600)) badB++; } } let ovR = 0, ovF = 0, conn = 0, zn = 0; for (let i = 0; i < GW * GH; i += 61) { const P = luPlan(i); if (P.zone === 'wild') continue; zn++; const o = sectorOrigin(i), hw = luHwQuery(o.x - 300, o.y - 300, o.x + SECT + 300, o.y + SECT + 300), R = P.roads.concat(hw); if (R.length) conn++;
    for (const q of P.bld) { const T = BTYPES[q.type]; if (R.some(g => luSegRect(g, q.x, q.y, T.w, T.h, 0))) ovR++; }
    for (const d of P.dec) if (d.x1 === undefined && d.t !== 'yard' && d.t !== 'soil' && d.t !== 'trees' && d.t !== 'canal' && d.t !== 'pylons') { if (d.t !== 'pit' && R.some(g => luSegRect(g, d.x, d.y, d.w, d.h, 0))) ovF++; if (d.t !== 'farmyard' && P.bld.some(q => Math.abs(q.x - d.x) < (BTYPES[q.type].w + d.w) / 2 && Math.abs(q.y - d.y) < (BTYPES[q.type].h + d.h) / 2)) ovF++; } }
  LU_PLAN.clear(); const again = luPlan(81228).bld.map(q => q.x + ',' + q.y).join(';'); LU_PLAN.clear(); const again2 = luPlan(81228).bld.map(q => q.x + ',' + q.y).join(';'); return { z, nb, badB, ms: Math.round(performance.now() - t0), det: again === again2 && again.length > 0, ovR, ovF, conn, zn, hw: luHighways().segs.length }; });
  // 도심 영토로 가서 건물이 실제로 서 있는지 · 건물끼리 겹치지 않는지
  const urb = await p.evaluate(() => { for (let i = 0; i < GW * GH; i += 3) { const P = luPlan(i); if (P.zone === 'urban' && P.bld.length >= 9) return { i, x: P.bld[0].x, y: P.bld[0].y + 200 }; } return null; });
  await p.evaluate(q => { const P = S.player; P.x = q.x; P.y = q.y; G.cam.x = P.x; G.cam.y = P.y; }, urb); await p.waitForTimeout(3000);
  out.urban = await p.evaluate(i => { const L = G.bldgs.filter(b => b.sec === i); let ov = 0; for (let a = 0; a < L.length; a++) for (let c = a + 1; c < L.length; c++) if (Math.abs(L[a].x - L[c].x) < (L[a].w + L[c].w) / 2 && Math.abs(L[a].y - L[c].y) < (L[a].h + L[c].h) / 2) ov++; const ids = G.bldgs.map(b => b.id); return { n: L.length, plan: luPlan(i).bld.length, ov, dup: ids.length - new Set(ids).size, ban: document.getElementById('secbio').textContent.slice(0, 12) }; }, urb.i);
  // 건물 진입 → 보관함 하나 열기 → 저장 → 불러오기 → 상태 유지
  out.enter = await p.evaluate(i => { const b = G.bldgs.find(q => q.sec === i); enterBuilding(b); const st = bldState(b.id); st.c.test = 1; const r = { id: b.id, in: !!G.ib }; leaveBuilding(true); r.out = !G.ib; saveGame(true); return r; }, urb.i);
  await p.reload(); await p.waitForTimeout(800); await p.click('#contbtn'); await p.waitForTimeout(3000);
  out.load = await p.evaluate(id => ({ kept: !!(S.bld && S.bld[id] && S.bld[id].c.test), there: G.bldgs.some(b => b.id === id), dup: G.bldgs.length - new Set(G.bldgs.map(b => b.id)).size }), out.enter.id);
  // 멀리 갔다가 돌아오면 (영토 내리기 · 다시 불러오기) 중복 없이 그대로
  await p.evaluate(() => { const P = S.player; window._home = { x: P.x, y: P.y }; const d = luHwNearest(P.x + 30000, P.y, 30000) || luHwNearest(P.x - 30000, P.y, 30000); P.x = d.x; P.y = d.y; G.cam.x = P.x; G.cam.y = P.y; }); await p.waitForTimeout(2500);
  out.away = await p.evaluate(i => G.bldgs.filter(b => b.sec === i).length, urb.i); out.awayDbg = await p.evaluate(i => ({ p: [S.player.x, S.player.y], h: _home, loaded: OW.loaded.has(i), n: OW.loaded.size, ib: !!G.ib }), urb.i);
  await p.evaluate(() => { const P = S.player; P.x = _home.x; P.y = _home.y; G.cam.x = P.x; G.cam.y = P.y; }); await p.waitForTimeout(2500);
  out.back = await p.evaluate(i => ({ n: G.bldgs.filter(b => b.sec === i).length, dup: G.bldgs.length - new Set(G.bldgs.map(b => b.id)).size }), urb.i);
  // 스피터 상한: 플레이어 곁에 10마리 요청 → 2마리만
  out.spit = await p.evaluate(() => { const P = S.player; G.enemies.length = 0; for (let k = 0; k < 10; k++) spawnEnemy('spitter', P.x + 400 + k * 10, P.y, 30, false); const n = G.enemies.filter(e => e.type === 'spitter').length; return { n, total: G.enemies.length, basic: BASIC_FOES.includes('spitter') }; });
  ok('plan', out.stat.nb > 1000 && out.stat.badB === 0 && out.stat.det && (out.stat.z.urban || 0) > 10 && (out.stat.z.farm || 0) > 20 && (out.stat.z.mine || 0) > 5 && out.stat.ovR === 0 && out.stat.ovF === 0 && out.stat.conn > out.stat.zn * 0.85);
  ok('urban', out.urban.n >= 8 && out.urban.ov === 0 && out.urban.dup === 0 && (out.urban.ban.includes('도심') || out.urban.ban.includes('시가지')));
  ok('enter', out.enter.in && out.enter.out);
  ok('load', out.load.kept && out.load.there && out.load.dup === 0);
  ok('stream', out.away === 0 && out.back.n === out.urban.n && out.back.dup === 0);
  ok('spit', out.spit.n === 2 && out.spit.total === 10 && !out.spit.basic);
  console.log(JSON.stringify(out, null, 1)); console.log('bad', JSON.stringify(bad)); console.log('errors', errs.length, JSON.stringify(errs.slice(0, 4))); await b.close();
})();
