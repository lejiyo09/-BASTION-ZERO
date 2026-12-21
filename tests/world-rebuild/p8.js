const { chromium } = require('playwright');
const SH = (process.env.BZ_SHOTS || './shots/');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1366, height: 768 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message + ' ' + (e.stack || '').split('\n')[1])); p.on('console', m => { if (m.type() === 'error') errs.push(m.text().split('\n').slice(0, 2).join(' ')); });
  await p.goto((process.env.BZ_URL || 'http://localhost:8765') + '/index.html'); await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForTimeout(800);
  await p.click('#newbtn'); await p.click('#wcards .card >> nth=0', { timeout: 800 }).catch(() => {}); await p.waitForTimeout(1500); await p.click('#helpclose').catch(() => {});
  const E = (s, a) => p.evaluate(s, a);
  await E(() => { const t = document.querySelector('#tutor'); if (t) t.style.display = 'none'; S.player.hp = 1e6; G.ps.maxhp = 1e6; S.story.ch = 1; });
  const wait = ms => p.waitForTimeout(ms);
  // 1 POI
  console.log('poi', await E(() => ['a', 'b', 'r'].map(id => { const e = upEnds(id); return id + ':' + Object.keys(e).join('') + ' d=' + Math.round(Math.hypot(e.A.x - e.B.x, e.A.y - e.B.y)); }).join(' | ')));
  // 2 지상에서 입구 상호작용 → 진입 (순간이동 아님: 지하 A 근처에 선다)
  const r1 = await E(async () => {
    const P = S.player, w = ms => new Promise(r => setTimeout(r, ms)); S.tunnels.a = true; buildSectorGraph();
    const A = upEnds('a').A; P.x = A.x; P.y = A.y + 30; G.cam.x = P.x; G.cam.y = P.y; await w(400);
    const it = findInteract(); const label = it && it.label; if (it) it.act(); await w(1600);
    const U = G.up; if (!U) return { label, entered: false };
    const B = upEnds('a').B;
    return { label, entered: true, inStrip: P.x > WORLD, nearA: Math.hypot(P.x - (U.ox + (U.exits.A.cx + .5) * 50), P.y - (U.oy + (U.exits.A.cy + .5) * 50)) < 120, backAtA: Math.round(Math.hypot(U.back.x - A.x, U.back.y - A.y)), backToB: Math.round(Math.hypot(U.back.x - B.x, U.back.y - B.y)) };
  });
  console.log('enter', JSON.stringify(r1));
  // 3 벽 충돌: 왼쪽 벽으로 1초 걷기
  const r2 = await E(async () => { const P = S.player, w = ms => new Promise(r => setTimeout(r, ms)), x0 = P.x; INPUT.keys.KeyA = true; await w(1500); INPUT.keys.KeyA = false; const ch = upCellAt(P.x, P.y); return { moved: Math.round(P.x - x0), cell: ch }; });
  console.log('wall', JSON.stringify(r2));
  // 4 실제 경로를 따라 걷기 (키 입력으로 다음 칸 중심을 향해) — 잔해는 치우기, 문은 열기
  const r3 = await E(async () => {
    const U = G.up, P = S.player, w = ms => new Promise(r => setTimeout(r, ms));
    const path = () => { const s = Math.floor((P.y - U.oy) / 50) * U.W + Math.floor((P.x - U.ox) / 50), t = U.exits.B.cy * U.W + U.exits.B.cx, prev = new Int32Array(U.W * U.H).fill(-1), q = [s]; prev[s] = s;
      for (let h = 0; h < q.length; h++) { const i = q[h]; if (i === t) break; const x = i % U.W, y = (i / U.W) | 0; for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= U.W || ny >= U.H) continue; const j = ny * U.W + nx; if (prev[j] >= 0) continue; const ch = U.g[j]; if (!upCellOpen(ch, upGk(nx, ny))) continue; prev[j] = i; q.push(j); } }
      if (prev[t] < 0) return null; const o = []; for (let i = t; i !== s; i = prev[i]) o.push(i); return o.reverse(); };
    let pts = path(); const log = { initialPath: pts ? pts.length : null };
    if (!pts) return log;
    let steps = 0, stuck = 0, last = 0, backs = [], insideWall = 0;
    for (const i of pts) {
      const tx = U.ox + (i % U.W + 0.5) * 50, ty = U.oy + ((i / U.W) | 0 + 0) * 50 + 25;
      for (let k = 0; k < 60; k++) {
        const dx = tx - P.x, dy = ty - P.y; if (Math.hypot(dx, dy) < 14) break;
        INPUT.keys.KeyA = dx < -6; INPUT.keys.KeyD = dx > 6; INPUT.keys.KeyW = dy < -6; INPUT.keys.KeyS = dy > 6;
        for (const e of G.enemies) if (e.up && !e.dead) { e.hp = 0; killEnemy(e, 'phys', 'p', {}); }
        await w(30); steps++;
        if (upCellAt(P.x, P.y) === '#') insideWall++;
      }
      if (steps - last > 400) { backs.push([Math.round(U.back.x), Math.round(U.back.y)]); last = steps; }
    }
    for (const k of ['KeyA', 'KeyD', 'KeyW', 'KeyS']) INPUT.keys[k] = false;
    const B = U.exits.B; log.atB = Math.hypot(P.x - (U.ox + (B.cx + .5) * 50), P.y - (U.oy + (B.cy + .5) * 50)) < 90; log.insideWall = insideWall; log.frames = steps; log.backSamples = backs.slice(0, 6);
    log.killedGroups = Object.keys(U.st.k).length;
    const eB = upEnds('a').B; log.backNearB = Math.round(Math.hypot(U.back.x - eB.x, U.back.y - eB.y));
    return log;
  });
  console.log('walk', JSON.stringify(r3));
  await p.screenshot({ path: SH + 'up_dark.png' });
  // 5 출구에서 나가기
  const r4 = await E(async () => { const w = ms => new Promise(r => setTimeout(r, ms)); const it = findInteract(); const label = it && it.label; if (it) it.act(); await w(300); const P = S.player, B = upEnds('a').B; return { label, up: !!G.up, atSurfaceB: Math.hypot(P.x - B.x, P.y - B.y) < 150, ex: S.up.t.a.ex }; });
  console.log('exit', JSON.stringify(r4));
  console.log('errs', errs.length, errs.slice(0, 5).join(' | '));
  await b.close();
})();
