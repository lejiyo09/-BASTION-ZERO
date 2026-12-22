const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); const p = await (await b.newContext({ viewport: { width: 1366, height: 768 } })).newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('http://localhost:8765/index.html'); await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForTimeout(800);
  await p.click('#newbtn'); await p.click('#wcards .card >> nth=0', { timeout: 800 }).catch(() => {}); await p.waitForTimeout(1500); await p.click('#helpclose').catch(() => {});
  const r = await p.evaluate(() => {
    let bb = null; for (let i = 0; i < GW * GH && !bb; i += 3) { const P = luPlan(i); const q = P.bld.find(x => x.type === 'apartment'); if (q) bb = q; }
    const P = S.player; P.x = bb.x; P.y = bb.y + 300; G.cam.x = P.x; G.cam.y = P.y; return [bb.x, bb.y];
  });
  await p.waitForTimeout(3000);
  const out = await p.evaluate(() => { const P = S.player; const b = G.bldgs.filter(q => q.type === 'apartment').sort((u, v) => Math.hypot(u.x - P.x, u.y - P.y) - Math.hypot(v.x - P.x, v.y - P.y))[0]; enterBuilding(b); return { ib: !!G.ib }; });
  await p.waitForTimeout(1500);
  const res = await p.evaluate(() => { const F = G.ib.F, st = F.objs.filter(o => o.to); const r = []; for (const o of st) { const P = S.player; P.x = o.x; P.y = o.y + 110; const a = interiorInteract(); r.push({ kind: o.kind, at60: a && a.label }); P.x = o.x; P.y = o.y + 40; const b = interiorInteract(); r.push({ at40: b && b.label }); } const o = st.find(q => q.kind === 'stairs'); S.player.x = o.x; S.player.y = o.y + 80; interiorInteract().act(); const f2 = G.ib.F.f; const back = G.ib.F.objs.find(q => q.to && q.kind === 'stairs'); S.player.x = back.x; S.player.y = back.y + 80; const lb = interiorInteract().label; interiorInteract().act(); return { floor: F.f, r, light: G.ib.light, up: f2, downLabel: lb, back: G.ib.F.f }; });
  const bad = []; if (Math.abs(res.up) !== 1 || res.back !== 0) bad.push('stairs'); /* 첫 계단이 지하로 갈 수도 있다 (한 층 이동 + 돌아오기 확인) */ console.log('bad', JSON.stringify(bad)); console.log('errors', errs.length); console.log(JSON.stringify(out), JSON.stringify(res, null, 1), errs.slice(0, 3)); await b.close(); })();
