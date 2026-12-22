const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); const p = await (await b.newContext()).newPage(); await p.goto('http://localhost:8765/index.html'); await p.waitForTimeout(1500);
 console.log(await p.evaluate(() => {
  const comp = (segs, key) => { const par = new Map(); const f = k => { while (par.get(k) !== k) { par.set(k, par.get(par.get(k))); k = par.get(k); } return k; }; const add = k => { if (!par.has(k)) par.set(k, k); }; for (const s of segs) { const a = key(s, 0), b2 = key(s, 1); add(a); add(b2); par.set(f(a), f(b2)); } const sz = new Map(); for (const k of par.keys()) { const r = f(k); sz.set(r, (sz.get(r) || 0) + 1); } return { f, sz }; };
  const H = luHighways(); const hk = (s, e) => Math.round((e ? s.x2 : s.x1) / 4) + ',' + Math.round((e ? s.y2 : s.y1) / 4);
  const HC = comp(H.segs, hk); const hcs = [...HC.sz.values()].sort((a, b) => b - a);
  const rk = (T, e) => Math.round((e ? T.b : T.a)[0]) + ',' + Math.round((e ? T.b : T.a)[1]);
  const RC = comp(ATLAS.TRACKS, rk); const rcs = [...RC.sz.values()].sort((a, b) => b - a);
  // 역 → 가장 가까운 간선/도시
  let noRoad = []; for (const s of railStations()) { if (s.city) continue; const q = luHwNearest(s.x, s.y, 2500); let ok = !!q; if (!ok) { const i = sectorIdx(s.x, s.y); for (const j of [i, i - 1, i + 1, i - GW, i + GW]) if (luPlan(j).roads.length) ok = true; } if (!ok) noRoad.push(s.name); }
  // 대륙별 간선 성분
  const byCont = {}; for (const s of H.segs) { const c = ATLAS.contAt(s.x1, s.y1); const r = HC.f(hk(s, 0)); (byCont[c] = byCont[c] || new Set()).add(r); }
  return JSON.stringify({ hwComps: hcs.length, hwTop: hcs.slice(0, 8), railComps: rcs.length, railTop: rcs.slice(0, 6), byCont: Object.fromEntries(Object.entries(byCont).map(([k, v]) => [k, v.size])), noRoad: noRoad.length, ex: noRoad.slice(0, 6) }); }));
 await b.close(); })();
