// 방어전 진단: 무적 플레이어가 거점에 서서 자동 사격만 — 거점 피해원 · 근처 네스트
const { chromium } = require('playwright'); const fs = require('fs');
(async () => { const b = await chromium.launch(); const p = await (await b.newContext({ viewport: { width: 1366, height: 768 } })).newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('http://localhost:8765/index.html'); await p.evaluate(r => { localStorage.clear(); localStorage.setItem('bastion_zero_save_v1', r); }, fs.readFileSync(process.argv[2], 'utf8'));
  await p.reload(); await p.waitForTimeout(900); await p.click('#contbtn'); await p.waitForTimeout(2000); await p.click('#helpclose').catch(() => {});
  console.log(JSON.stringify(await p.evaluate(() => { const o = proOutpost(), P = S.player; window._od = {}; const h = window.damageOutpost; window.damageOutpost = function (t, d, e) { const k = e ? (e.type + (e.pdef ? '*' : '')) : '?'; _od[k] = (_od[k] || 0) + d; return h.apply(this, arguments); };
    const nests = []; for (const s of S.sectors) for (const n of s.nests) if (n.alive) { const d = Math.hypot(n.x - o.x, n.y - o.y); if (d < 2500) nests.push(Math.round(d)); }
    const tur = S.structs.filter(s => Math.hypot(s.x - o.x, s.y - o.y) < 400).map(s => s.type + (s.wreck ? '(파괴)' : ''));
    P.x = o.x; P.y = o.y + 110; G.adminGod = true; G.timeScale = 2; proDefStart(); return { ohp: o.hp, nests, tur, fortD: Math.round(Math.hypot(S.fortress.x - o.x, S.fortress.y - o.y)) }; })));
  for (let i = 0; i < 12; i++) { await p.waitForTimeout(10000); const r = await p.evaluate(() => { const o = proOutpost(); const near = {}; for (const e of G.enemies) if (!e.dead && Math.hypot(e.x - o.x, e.y - o.y) < 900) { const k = e.type + (e.pdef ? '*' : ''); near[k] = (near[k] || 0) + 1; } return { t: Math.round(S.time), ohp: Math.round(o.hp), def: !!G.proDef, w: G.proDef && G.proDef.w, step: S.story.step, fail: S.story.defFail, od: _od, near }; }); console.log(JSON.stringify(r)); if (r.step !== 'defense' || !r.def) break; }
  console.log('errs', errs.slice(0, 3)); await b.close(); })();
