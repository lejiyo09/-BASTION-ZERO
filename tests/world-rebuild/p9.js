const { chromium } = require('playwright');
const SH = (process.env.BZ_SHOTS || './shots/');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1366, height: 768 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message + ' ' + (e.stack || '').split('\n')[1])); p.on('console', m => { if (m.type() === 'error') errs.push(m.text().split('\n').slice(0, 2).join(' ')); });
  await p.goto((process.env.BZ_URL || 'http://localhost:8765') + '/index.html'); await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForTimeout(800);
  await p.click('#newbtn'); await p.click('#wcards .card >> nth=0', { timeout: 800 }).catch(() => {}); await p.waitForTimeout(1500); await p.click('#helpclose').catch(() => {});
  const E = (s, a) => p.evaluate(s, a);
  await E(() => { const t = document.querySelector('#tutor'); if (t) t.style.display = 'none'; S.player.hp = 1e6; G.ps.maxhp = 1e6; S.story.ch = 1; for (const k in TUNNEL_NAME) S.tunnels[k] = true; buildSectorGraph(); });
  const r = await E(async () => {
    const w = ms => new Promise(r => setTimeout(r, ms)), P = S.player, out = {};
    const goCell = (ch, n) => { const U = G.up; let c = 0; for (let i = 0; i < U.g.length; i++) if (U.g[i] === ch && c++ === (n || 0)) return { x: U.ox + (i % U.W + .5) * 50, y: U.oy + ((i / U.W) | 0) * 50 + 25, i }; };
    const near = (o, dx, dy) => { P.x = o.x + dx; P.y = o.y + dy; G.cam.x = P.x; G.cam.y = P.y; };
    const act = async (t) => { const it = findInteract(); const l = it && it.label; if (it) { it.act(); if (G.channel) { await w(t || 3500); } } return l; };
    // metro: 3 exits, 펌프 (전력 전 거부 → 발전기 → 배수)
    upEnter('b', 'A'); await w(200);
    out.metroExits = Object.keys(G.up.exits).join('') + ' ends ' + Object.keys(G.up.ends).join('');
    const pump = Object.values(G.up.cell).find(o => o.k === 'U'), gen = Object.values(G.up.cell).find(o => o.k === 'G');
    // 펌프는 물 한가운데 — 얕은 물 위에 서서
    near(pump, 0, 0); await w(200); out.pumpNoPower = await act(); out.wtBefore = G.up.st.wt;
    const deepRects = G.up.rects.filter(r => r.k === 'uwater' || r.kind === 'uwater').length; out.deepRects = deepRects;
    // 총탄: 깊은 물 위로는 날아가고, 벽은 막는다
    const W0 = goCell('W'); out.bulletOverWater = (() => { const t = projHardT(W0.x - 200, W0.y, W0.x + 200, W0.y, 2); return t > 1 ? 'pass' : 'blocked@' + t.toFixed(2); })();
    const wall = goCell('#', 40); out.bulletIntoWall = projHardT(wall.x - 200, wall.y, wall.x, wall.y, 2) <= 1 ? 'blocked' : 'pass';
    near(gen, 0, 30); await w(200); out.genLabel = await act(2600); out.pw = G.up.st.pw;
    out.powerDoorsLeft = Object.values(G.up.grp).filter(g => g.k === 'D' && g.rects.length).length;
    near(pump, 0, 0); await w(200); out.pumpLabel = await act(2400); out.wt = G.up.st.wt; out.deepRectsAfter = Object.values(G.up.grp).filter(g => g.k === 'W' && g.rects.length).length;
    // 잔해
    const rb = Object.values(G.up.grp).find(g => g.k === 'R'); const rc = rb.cells[0];
    near({ x: G.up.ox + (rc[0] + .5) * 50, y: G.up.oy + (rc[1] + .5) * 50 }, -60, 0); await w(150); const rl = await act(3600); out.rubble = rl + ' → cleared ' + !!G.up.st.rb[rb.id];
    // 비밀 벽
    const sg = Object.values(G.up.grp).find(g => g.k === 's'); const sc0 = sg.cells[0];
    const sp = upFloorNear(G.up.ox + (sc0[0] + .5) * 50, G.up.oy + (sc0[1] + .5) * 50, 1, 1); near(sp, 0, 0); await w(150); out.secret = (await act(2900)) + ' → ' + !!G.up.st.sc[sg.id];
    // 기록 · 상자
    const rec = Object.entries(G.up.cell).find(([k, o]) => o.k === 'r'); near(rec[1], 0, 20); await w(100); out.record = await act(200); out.recSaved = !!G.up.st.r[rec[0]];
    const cr = Object.entries(G.up.cell).find(([k, o]) => o.k === 'c'); near(cr[1], 0, 20); const pk0 = G.pickups.length; await w(100); out.crate = await act(1400); out.crateDrops = G.pickups.length - pk0;
    // 저장 → 다시 불러오기 위치 기록
    near(gen, 40, 60); await w(400); out.lx = Math.round(P.x - G.up.ox); out.ly = Math.round(P.y - G.up.oy); out.backSaved = [Math.round(G.up.back.x), Math.round(G.up.back.y)];
    saveGame(true); const sv = JSON.parse(localStorage.getItem(SAVE_KEY)); out.saveCur = sv.up && sv.up.cur; out.savePlayer = [Math.round(sv.player.x), Math.round(sv.player.y)];
    return out;
  });
  for (const k in r) console.log(k, JSON.stringify(r[k]));
  await p.screenshot({ path: SH + 'up_metro_power.png' });
  // 다시 불러오기
  await p.reload(); await p.waitForTimeout(900); await p.click('#contbtn'); await p.waitForTimeout(1800);
  const r2 = await E(() => ({ up: G.up && G.up.id, lx: G.up && Math.round(S.player.x - G.up.ox), ly: G.up && Math.round(S.player.y - G.up.oy), pw: G.up && G.up.st.pw, wt: G.up && G.up.st.wt, rb: G.up && Object.keys(G.up.st.rb).length, rects: G.up && G.up.rects.length }));
  console.log('reload', JSON.stringify(r2));
  // 사망 → 출입구 기준 후송
  const r3 = await E(async () => { const w = ms => new Promise(r => setTimeout(r, ms)), P = S.player; P._iframe = 0; P.hp = 5; hurtPlayer(50, 'melee'); await w(300); const A = upEnds('b').A; return { up: !!G.up, down: P._down > 0, nearEntranceA: Math.hypot(P.x - A.x, P.y - A.y) < 200, cur: S.up.cur }; });
  console.log('death', JSON.stringify(r3));
  await p.waitForTimeout(3800);
  const r4 = await E(() => ({ alive: !(S.player._down > 0), hp: Math.round(S.player.hp), keptPw: S.up.t.b.pw, inStrip: S.player.x > WORLD }));
  console.log('respawn', JSON.stringify(r4));
  // ridge: 진입 · 어둠 스크린샷 · 지도 겹침
  await E(async () => { S.player.hp = 1e6; G.ps.maxhp = 1e6; upEnter('r', 'A'); await new Promise(r => setTimeout(r, 1500)); });
  await p.screenshot({ path: SH + 'up_ridge_dark.png' });
  await E(() => { upLeave('A', 'exit'); openMap(); });
  await p.waitForTimeout(600); await p.screenshot({ path: SH + 'up_worldmap.png' });
  console.log('errs', errs.length, errs.slice(0, 6).join(' | '));
  await b.close();
})();
