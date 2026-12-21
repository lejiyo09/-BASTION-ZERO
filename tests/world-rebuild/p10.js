const { chromium } = require('playwright');
const SH = (process.env.BZ_SHOTS || './shots/');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1366, height: 768 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message + ' ' + (e.stack || '').split('\n')[1])); p.on('console', m => { if (m.type() === 'error') errs.push(m.text().split('\n').slice(0, 2).join(' ')); });
  await p.goto((process.env.BZ_URL || 'http://localhost:8765') + '/index.html'); await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForTimeout(800);
  await p.click('#newbtn'); await p.click('#wcards .card >> nth=0', { timeout: 800 }).catch(() => {}); await p.waitForTimeout(1500); await p.click('#helpclose').catch(() => {});
  const E = (s, a) => p.evaluate(s, a);
  await E(() => { const t = document.querySelector('#tutor'); if (t) t.style.display = 'none'; S.player.hp = 1e6; G.ps.maxhp = 1e6; });
  const out = {};
  // ---- A7 ----
  out.a7 = await E(async () => {
    const w = ms => new Promise(r => setTimeout(r, ms)), f = S.fortress, o = {};
    const t0 = G.t; damageFortress(f.hp * 0.7); o.fortHitT = f._hitT === undefined ? 'none' : Math.abs(f._hitT - t0) < 0.5;
    // 추가 거점 하나 (시험용): 요새 동쪽 1500
    basesNormalize(); const sec = sectorAt(f.x + 1500, f.y);
    S.bases.push({ id: 'BT1', x: f.x + 1500, y: f.y, sec, hp: OUTPOST_HP, state: 'active' });
    S.bases.push({ id: 'BT2', x: f.x - 1500, y: f.y + 600, sec: sectorAt(f.x - 1500, f.y + 600), hp: 0, state: 'ruined' });
    revealCircle && revealCircle(f.x, f.y, 2600);
    const b1 = S.bases.find(b => b.id === 'BT1'); baseHit(b1, 1100, null);
    const L = baseStatusList(); o.list = L.map(e => e.id + ':' + baseState(e).lvl + (baseState(e).rec ? '+rec' : '')).join(' ');
    await w(100); openMap(); await w(300);
    const mc = document.getElementById('mapcv'), r = mc.getBoundingClientRect(), W = G.mapWinCur;
    o.px = { x: r.left + (b1.x - W.x0) / W.s * r.width, y: r.top + (b1.y - W.y0) / W.s * r.height };
    return o;
  });
  await p.screenshot({ path: SH + 'p10_map.png' });
  await p.mouse.click(out.a7.px.x + 3, out.a7.px.y - 2); await p.waitForTimeout(200);
  out.a7click = await E(() => ({ pick: G.mapPick, card: !!document.querySelector('#mapside .bcard'), text: (document.querySelector('#mapside .bcard') || {}).innerText }));
  await p.screenshot({ path: SH + 'p10_mapcard.png' });
  out.a7later = await E(async () => { closeMap(); G.t += 7; const b1 = S.bases.find(b => b.id === 'BT1'); return baseState(baseStatusList().find(e => e.id === 'BT1')).rec; });
  // minimap draws alerts (spy)
  out.mini = await E(async () => { let n = 0; const o = drawBaseAlerts; window.drawBaseAlerts = function () { n++; return o.apply(this, arguments); }; await new Promise(r => setTimeout(r, 700)); window.drawBaseAlerts = o; return n; });
  // ---- A8 ----
  out.a8 = await E(async () => {
    const w = ms => new Promise(r => setTimeout(r, ms)), o = {};
    G.objs = null; renderObjectives(); await w(100);
    o.objs = G.objs.map(x => (x.x === undefined ? 'nox ' : 'xy ') + x.text.slice(0, 20));
    const btns = document.querySelectorAll('#objbox .obj'); o.trkBefore = document.querySelectorAll('#objbox .obj.trk').length;
    // 좌표 있는 목표 중 메인이 아닌 것이 없으면 메인을 쓴다
    btns[0].click(); await w(400); o.afterClick1 = { track: !!S.track, hide: S.navHide || null, mapOpen: !!G.mapOpen, trk: document.querySelectorAll('#objbox .obj.trk').length, chip: (document.getElementById('navchip') || {}).innerText };
    document.querySelectorAll('#objbox .obj')[0].click(); await w(400); o.afterClick2 = { track: !!S.track, hide: S.navHide || null, route: !!G.trRoute, trk: document.querySelectorAll('#objbox .obj.trk').length, chip: (document.getElementById('navchip') || {}).innerText };
    document.querySelectorAll('#objbox .obj')[0].click(); await w(400); o.afterClick3 = { hide: S.navHide || null, route: !!G.trRoute, chip: (document.getElementById('navchip') || {}).innerText };
    // 위치 미확인
    G.objs.push({ text: '테스트 미확인 목표', tag: 'REGION', cls: 'region' }); const nq = []; const on = notify; window.notify = (m, k) => { nq.push(m); return on(m, k); }; objClick(G.objs[G.objs.length - 1]); window.notify = on; o.noCoord = nq[0];
    // 추적 → 경로 없음 (바다)
    let sea = null; for (let d = 4; d < 400 && !sea; d++) { const P = S.player; for (const [dx, dy] of [[1,0],[0,1],[-1,0],[0,-1]]) { const x = P.x + dx * d * 2000, y = P.y + dy * d * 2000; if (x > 0 && y > 0 && x < WORLD && y < WORLD && SECTORS[sectorAt(x, y)] && SECTORS[sectorAt(x, y)].sea) { sea = { x, y }; break; } } }
    if (sea) { trackTarget(sea.x, sea.y, '바다 시험점', false); await w(900); o.sea = { noRoute: G.guide && G.guide.noRoute, chip: document.getElementById('navchip').innerText }; }
    // 가까운 점 추적 → 경로·화살표 → 도착
    const P = S.player; trackTarget(P.x + 1800, P.y + 300, '시험 지점', false); await w(900);
    o.near = { route: G.trRoute && G.trRoute.length, len: G.guide && Math.round(G.guide.len), chip: document.getElementById('navchip').innerText };
    saveGame(true); o.saved = JSON.parse(localStorage.getItem(SAVE_KEY)).track;
    return o;
  });
  // 재로드 → 추적 복원
  await p.reload(); await p.waitForTimeout(900); await p.click('#contbtn').catch(() => {}); await p.waitForTimeout(1800); await p.click('#helpclose').catch(() => {});
  out.reload = await E(async () => { await new Promise(r => setTimeout(r, 800)); return { track: S.track && S.track.label, route: !!G.trRoute, chip: document.getElementById('navchip') && document.getElementById('navchip').innerText }; });
  out.arrive = await E(async () => { const P = S.player; P.x = S.track.x + 20; P.y = S.track.y; await new Promise(r => setTimeout(r, 400)); return { track: S.track, feed: [...document.querySelectorAll("#feed > *")].map(x => x.innerText).slice(-3) }; });
  await p.screenshot({ path: SH + 'p10_nav.png' });
  // ---- A9 ----
  out.a9 = await E(async () => {
    const w = ms => new Promise(r => setTimeout(r, ms)), o = {};
    const btn0 = fortPanelHtml().includes('data-act="cctv"'); S.research.done.f_cctv = true; o.btnBefore = btn0; o.btnAfter = fortPanelHtml().includes('data-act="cctv"');
    const f = S.fortress, sec = sectorAt(f.x + 1500, f.y); basesNormalize();
    if (!S.bases.find(b => b.id === 'BT1')) { S.bases.push({ id: 'BT1', x: f.x + 1500, y: f.y, sec, hp: 500, state: 'active' }); S.bases.push({ id: 'BT2', x: f.x - 1500, y: f.y + 600, sec: sectorAt(f.x - 1500, f.y + 600), hp: 0, state: 'ruined' }); }
    o.basePanelBtn = basePanelHtml(S.bases.find(b => b.id === 'BT1')).includes('data-act="cctv"');
    const cam0 = JSON.stringify(G.cam), camRef = G.cam, P = S.player, p0 = [P.x, P.y], fog0 = G.fogS.size, track0 = JSON.stringify(S.track);
    let ticks = 0; const ot = cctvTick; window.cctvTick = function () { ticks++; return ot.apply(this, arguments); };
    // setInterval captured the original reference via openCctv → count render calls instead
    let rc = 0; const orr = render; window.render = function (rdt, cg) { if (cg) rc++; return orr.apply(this, arguments); };
    openCctv('BT1'); await w(2000);
    o.open = document.getElementById('cctv').classList.contains('show'); o.cctvRendersIn2s = rc;
    o.camSameObj = G.cam === camRef; o.fogSame = G.fogS.size === fog0; o.trackSame = JSON.stringify(S.track) === track0;
    const cv = document.getElementById('cctvcv'), d = cv.getContext('2d').getImageData(0, 0, 640, 360).data; let nz = 0; for (let i = 0; i < d.length; i += 400) if (d[i] + d[i + 1] + d[i + 2] > 30) nz++; o.nonBlank = nz;
    o.list = [...document.querySelectorAll('#cclist button')].map(b => b.innerText.replace(/\n/g, ' '));
    window.render = orr; window.cctvTick = ot;
    return o;
  });
  await p.screenshot({ path: SH + 'p10_cctv.png' });
  out.a9b = await E(async () => {
    const w = ms => new Promise(r => setTimeout(r, ms)), o = {};
    document.querySelectorAll('#cclist button').forEach(b => { if (b.dataset.id === 'BT2') b.click(); }); await w(400);
    o.ruinInfo = document.getElementById('ccinfo').innerText; return o;
  });
  await p.screenshot({ path: SH + 'p10_cctv_ruin.png' });
  out.a9c = await E(async () => {
    const w = ms => new Promise(r => setTimeout(r, ms)), o = {};
    document.querySelectorAll('#cclist button').forEach(b => { if (b.dataset.id === 'F') b.click(); }); await w(400);
    const t0 = G.t; await w(1000); o.simRunning = G.t > t0 + 0.5;
    document.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape' })); window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape' })); await w(200);
    o.closed = !G.cctvOpen && !G.cctvTimer && !document.getElementById('cctv').classList.contains('show');
    return o;
  });
  await p.screenshot({ path: SH + 'p10_cctv_fort.png' }).catch(()=>{});
  console.log(JSON.stringify(out, null, 1));
  console.log('errs', errs.length, errs.slice(0, 6).join('\n'));
  await b.close();
})();
