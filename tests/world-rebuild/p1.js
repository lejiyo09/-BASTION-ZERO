const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1366, height: 768 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message + ' ' + (e.stack || '').split('\n')[1])); p.on('console', m => { if (m.type() === 'error') errs.push(m.text().split('\n').slice(0, 2).join(' ')); });
  await p.goto((process.env.BZ_URL || 'http://localhost:8765') + '/index.html'); await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForTimeout(800);
  await p.click('#newbtn'); await p.click('#wcards .card >> nth=0', { timeout: 800 }).catch(() => {}); await p.waitForTimeout(1200); await p.click('#helpclose').catch(() => {});
  const E = (s, a) => p.evaluate(s, a);
  await E(() => { S.player.hp = 1e6; G.ps.maxhp = 1e6; S.fortress.hp = 1e6; const t = document.querySelector('#tutor'); if (t) t.style.display = 'none'; G.paused = false; });
  const r = await E(() => {
    const out = {}; const P = S.player;
    G.enemies.forEach(e => e.dead = true);
    const step = (b, n, dt) => { for (let k = 0; k < n; k++) { updateProjs(dt); if (!G.projs.includes(b)) return k; } return -1; };
    const reg = () => { G.eGrid.clear(); for (const e of G.enemies) if (!e.dead) G.eGrid.add(e); };
    const mk = (o) => proj(Object.assign({ kind: 'bullet', r: 4, dmg: 50, src: 'p', life: 2, pierce: 0 }, o));
    // 1) 물 위: NAVW=1 칸 찾기
    let wi = -1; for (let i = 0; i < NAVW.length; i += 7) if (NAVW[i]) { const cx = i % NAVC, cy = (i / NAVC) | 0; if (cx < NAVN - 10 && NAVW[i + 8] && NAVW[i - 8]) { wi = i; break; } }
    if (wi >= 0) { const x = cellCX(wi % NAVC), y = cellCY((wi / NAVC) | 0); const bb = mk({ x, y, vx: 900, vy: 0 }); const k = step(bb, 30, 1 / 60); out.water = { navAt: navAt(x, y), removedAtStep: k, traveled: Math.round(bb.x - x) }; G.projs.length = 0; } else out.water = 'no water in window';
    // 2) 바위
    const near = (k) => OBST.circles.filter(o => o.kind === k && !o.off && o._pg).sort((a, q) => d2(a.x, a.y, P.x, P.y) - d2(q.x, q.y, P.x, P.y))[0];
    const shootAt = (o, sp, extra) => { const x = o.x - (o.r || o.w / 2) - 260, y = o.y; const bb = mk(Object.assign({ x, y, vx: sp, vy: 0 }, extra || {})); const tH = projHardT(x, y, o.x + (o.r || 40) + 40, y), bk = PHIT.o && PHIT.o.kind; const k = step(bb, 120, 1 / 60); return { k, firstHard: bk, sameObj: PHIT.o === o, endX: Math.round(bb.x - o.x), r: Math.round(o.r || o.w / 2), dmg: Math.round(bb.dmg) }; };
    for (const kind of ['rock', 'tree', 'reed', 'rubble', 'mesa', 'crystal', 'spire', 'pillar']) { const o = near(kind); if (o) out[kind] = shootAt(o, 1400); }
    // 3) 바위 뒤 적: 맞으면 안 됨
    const rk = near('rock');
    if (rk) { const e = spawnEnemy('brute', rk.x + rk.r + 60, rk.y, 0, false); e.hp = e.maxhp = 1000; reg(); const hp0 = e.hp; const bb = mk({ x: rk.x - rk.r - 200, y: rk.y, vx: 1600, vy: 0, dmg: 100 }); step(bb, 60, 1 / 60); out.behindRock = { hpLoss: Math.round(hp0 - e.hp) }; e.dead = true; }
    // 4) 터널링: 아주 빠른 탄, 큰 dt
    { const e = spawnEnemy('swarm', P.x + 300, P.y + 400, 0, false); e.hp = e.maxhp = 1000; reg(); const hp0 = e.hp; const bb = mk({ x: P.x, y: P.y + 400, vx: 6000, vy: 0, dmg: 77, kind: 'snipe' }); step(bb, 10, 1 / 30); out.tunnel = { er: e.r, hpLoss: Math.round(hp0 - e.hp) }; e.dead = true; G.projs.length = 0; }
    { const e = spawnEnemy('brute', P.x + 300, P.y - 400, 0, false); e.hp = e.maxhp = 1000; reg(); const hp0 = e.hp; const bb = mk({ x: P.x, y: P.y - 400, vx: 900, vy: 0, dmg: 33 }); step(bb, 40, 1 / 60); out.openHit = { hpLoss: Math.round(hp0 - e.hp), blockedBy: projHardT(P.x, P.y - 400, P.x + 300, P.y - 400) }; e.dead = true; G.projs.length = 0; }
    // 5) 레일 광선이 바위에서 멈춤
    if (rk) { const L = projRayLen(rk.x - rk.r - 300, rk.y, 0, 2000); out.railLen = Math.round(L); }
    // 6) 적 독액: 바위에 막힘, 물 위 통과
    if (rk) { const g = proj({ kind: 'glob', x: rk.x - rk.r - 200, y: rk.y, vx: 600, vy: 0, r: 8, dmg: 5, life: 3 }); let k = 0; for (; k < 120 && G.projs.includes(g); k++) updateProjs(1 / 60); out.globRock = { steps: k, endX: Math.round(g.x - rk.x) }; G.projs.length = 0; }
    if (wi >= 0) { const x = cellCX(wi % NAVC), y = cellCY((wi / NAVC) | 0); const g = proj({ kind: 'glob', x, y, vx: 600, vy: 0, r: 8, dmg: 5, life: 0.4 }); let k = 0; for (; k < 60 && G.projs.includes(g); k++) updateProjs(1 / 60); out.globWater = { steps: k }; G.projs.length = 0; }
    // 7) 성능: 탄 400발
    { for (let k = 0; k < 400; k++) { const a = k / 400 * TAU; mk({ x: P.x, y: P.y, vx: Math.cos(a) * 1200, vy: Math.sin(a) * 1200, life: 1 }); } const t0 = performance.now(); for (let k = 0; k < 30; k++) updateProjs(1 / 60); out.perfMsPerFrame400 = +((performance.now() - t0) / 30).toFixed(3); G.projs.length = 0; }
    { const P2 = S.player, wall = addRectObs(P2.x + 500, P2.y + 900, 40, 3000, 'dwall'); OBST.grid.add(wall);
      const door = addRectObs(P2.x + 700, P2.y + 900, 40, 200, 'idoor'); OBST.grid.add(door);
      const t1 = projHardT(P2.x, P2.y + 900 - 1400, P2.x + 1000, P2.y + 900 - 1400); // 긴 벽 끝부분(중심에서 1400 떨어짐)
      door.off = true; wall.blocksProjectiles = false; const t2 = projHardT(P2.x + 400, P2.y + 900, P2.x + 1000, P2.y + 900);
      door.off = false; const t3 = projHardT(P2.x + 600, P2.y + 900, P2.x + 1000, P2.y + 900);
      OBST.grid.remove(wall); OBST.grid.remove(door); OBST.rects.splice(OBST.rects.indexOf(wall), 1); OBST.rects.splice(OBST.rects.indexOf(door), 1);
      const t4 = projHardT(P2.x, P2.y + 900 - 1400, P2.x + 1000, P2.y + 900 - 1400);
      out.longWall = { farEndBlocks: +t1.toFixed(3), overrideAndOpenDoor: t2, closedDoor: +t3.toFixed(3), afterRemove: t4 }; }
    out.pgridCells = PGRID.size;
    return out;
  });
  console.log(JSON.stringify(r, null, 1));
  await E(() => { let w = null; for (let y = 400e3; y < 600e3 && !w; y += 2500) for (let x = 400e3; x < 700e3 && !w; x += 2500) if (ATLAS.water(x, y) && ATLAS.water(x + 800, y) && !ATLAS.water(x - 1500, y)) w = { x, y }; G._wt = w; S.player.x = w.x - 300; S.player.y = w.y; });
  await p.waitForTimeout(2500);
  console.log('water', await E(() => { const P = S.player; let best = null, bd = 1e18;
    for (let cy = cellY(P.y - 3000); cy < cellY(P.y + 3000); cy++) for (let cx = cellX(P.x - 3000); cx < cellX(P.x + 3000); cx++) { const i = cy * NAVC + cx; if (NAVW[i] && NAVW[i + 6] && NAVW[i - 6]) { const dd = d2(cellCX(cx), cellCY(cy), P.x, P.y); if (dd < bd) { bd = dd; best = i; } } }
    if (best == null) return 'none ' + JSON.stringify(G._wt) + ' win ' + NWX + ',' + NWY + ' p ' + Math.round(P.x) + ',' + Math.round(P.y) + ' nwat ' + NAVW[navIdx(G._wt.x, G._wt.y)] + ' atl ' + ATLAS.water(G._wt.x, G._wt.y);
    const x = cellCX(best % NAVC), y = cellCY((best / NAVC) | 0);
    const bb = proj({ kind: 'bullet', r: 4, dmg: 50, src: 'p', life: 0.3, pierce: 0, x, y, vx: 900, vy: 0 });
    let k = 0; for (; k < 15 && G.projs.includes(bb); k++) updateProjs(1 / 60);
    const g = proj({ kind: 'glob', x, y, vx: 600, vy: 0, r: 8, dmg: 5, life: 0.2 }); let k2 = 0; for (; k2 < 15 && G.projs.includes(g); k2++) updateProjs(1 / 60);
    return JSON.stringify({ navAt: navAt(x, y), water: NAVW[best], bulletSteps: k, traveled: Math.round(bb.x - x), globSteps: k2 }); }));
  // 실제 사격: 지휘관 무기로 바위 쪽 발사
  await p.waitForTimeout(500);
  console.log('errs', errs.length, errs.slice(0, 6).join('\n'));
  await b.close();
})();
