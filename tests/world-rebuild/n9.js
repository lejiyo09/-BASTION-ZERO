// 거점 자리 · 거점 · 시설이 선로(새 철도 + 레거시 궤도선) · 물 위에 없게, 기존 저장 이전, 레거시 궤도차 미발견역 이동
const { chromium } = require('playwright'); const fs = require('fs');
const BASE = process.env.BZ_URL || 'http://localhost:8765/index.html';
(async () => {
  const b = await chromium.launch(); const p = await (await b.newContext({ viewport: { width: 1366, height: 768 } })).newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message + (e.stack || '').split('\n')[1]));
  const out = {}, bad = [], ok = (n, c) => { if (!c) bad.push(n); };
  await p.goto(BASE); await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForTimeout(800);
  await p.click('#newbtn'); await p.click('#wcards .card >> nth=0', { timeout: 800 }).catch(() => {}); await p.waitForTimeout(1500); await p.click('#helpclose').catch(() => {});
  const scan = () => p.evaluate(() => { let tot = 0, water = 0, rail = 0; for (const i in S.sectors) { const q = S.sectors[i]; if (!q || !q.site || q.owner === 'sea' || q.noSite) continue; tot++; if (ATLAS.water(q.site.x, q.site.y)) water++; if (railOccupied(q.site.x, q.site.y, 100)) rail++; } return { tot, water, rail }; });
  out.newg = await scan();
  // 레거시 궤도차: 처음 역에서 발견 안 한 반대편 역으로
  out.rail = await p.evaluate(async () => {
    const st = G.poi.filter(q => q.k === 'rail' && q.line === 'n').sort((a, b) => a.idx - b.idx); const P = S.player; P.x = st[0].x; P.y = st[0].y + 40;
    await new Promise(r => setTimeout(r, 1200)); const before = !!S.rails[st[2].id];
    let label = null; linkInteracts((x, y, r, t, fn) => { if (!label) { label = t; fn(); } });
    await new Promise(r => setTimeout(r, 2600));
    return { before, label, d: Math.round(Math.hypot(P.x - st[2].x, P.y - st[2].y)), after: !!S.rails[st[2].id] };
  });
  // 기존 저장: 레거시 궤도선 위 · 새 철도 위에 거점 · 시설 · 추가 거점을 직접 놓고 저장 → 불러오기
  out.put = await p.evaluate(() => {
    const L = RAIL_LINES.n, x = L.st[1] + 3000, y = L.y;
    const i = sectorAt(x, y); const s = secS(i); s.site = { x, y }; s.outpost = { id: 'O' + i, sec: i, x, y, hp: OUTPOST_HP, state: 'active' };
    const st = addStruct('cannon', L.st[1] + 5000, L.y + 10, 'field');
    const T = ATLAS.TRACKS[50], bx = (T.a[0] + T.b[0]) / 2, by = (T.a[1] + T.b[1]) / 2;
    S.bases = S.bases || []; S.bases.push({ id: 'Bx', sec: sectorAt(bx, by), x: bx, y: by, hp: OUTPOST_HP, state: 'active', lv: 1, t: 0, beacons: [{ id: 'bc1', x: bx + 40, y: by }] });
    const n = S.structs.length; saveGame(true); return { i, n };
  });
  await p.reload(); await p.waitForTimeout(800); await p.click('#contbtn'); await p.waitForTimeout(3000);
  out.load = await p.evaluate(i => {
    const s = S.sectors[i], o = s.outpost, b = S.bases.find(q => q.id === 'Bx'), st = S.structs.find(q => q.type === 'cannon');
    return { n: S.structs.length, o: o && railOccupied(o.x, o.y, 60), oState: o && o.state, siteEq: o && o.x === s.site.x && o.y === s.site.y, b: b && railOccupied(b.x, b.y, 60), bc: b && railOccupied(b.beacons[0].x, b.beacons[0].y, 20), st: st && railOccupied(st.x, st.y, 20), log: S.log.slice(0, 8).map(l => l.text).filter(t => t.includes('옮겼다')) };
  }, out.put.i);
  out.scan2 = await scan();
  ok('new sites', out.newg.water === 0 && out.newg.rail === 0 && out.newg.tot > 900);
  ok('legacy railcar', !out.rail.before && !/궤도/.test(out.rail.label || '')); // c1: 레거시 궤도차 폐지 — 발견 · 탑승 상호작용이 없어야 한다
  ok('migrate', out.load.n === out.put.n && out.load.o === null && out.load.oState === 'active' && out.load.siteEq && out.load.b === null && out.load.bc === null && out.load.st === null && out.load.log.length === 1);
  console.log(JSON.stringify(out, null, 1)); console.log('bad', JSON.stringify(bad)); console.log('errors', errs.length, JSON.stringify(errs.slice(0, 4))); await b.close();
})();
