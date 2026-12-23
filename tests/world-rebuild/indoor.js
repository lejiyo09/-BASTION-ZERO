// d2: 동료 · 인솔 주민이 건물 · 지하 통로 안에서 벽 속이나 바깥에 있지 않은지 (여러 건물 · 모든 층 · 매 프레임)
const { chromium } = require('playwright'); (async () => { const b = await chromium.launch(), port = process.argv[2] || 8765, p = await (await b.newContext({ serviceWorkers: 'block' })).newPage(), er = []; p.on('pageerror', e => er.push(String(e.stack).slice(0, 300)));
  await p.goto(`http://localhost:${port}/index.html`); await p.waitForTimeout(800);
  const r = await p.evaluate(async () => { startGame(false, 'scatter'); toggleHelp(false); G.adminGod = true; const w = t => new Promise(r => setTimeout(r, t)), P = S.player;
    while (S.colony.residents.length < 3) addResident(null, null, null, false); const C = S.colony.residents.slice(0, 3); C.forEach((q, i) => { q.state = 'idle'; q.hp = 100; if (i < 2) { q.comp = true; q._x = P.x; q._y = P.y; } else q.escort = { from: null, left: true }; });
    if ((G.bldgs || []).length < 6) { const k = SECTORS.findIndex ? SECTORS.findIndex(s => s && s.city) : -1; if (k >= 0) { P.x = S.sectors[k].site.x; P.y = S.sectors[k].site.y; } await w(1500); }
    // 이 검사 자체의 바닥 판정 (게임 함수에 기대지 않는다)
    const inside = q => { const F = G.ib.F, x = Math.floor((q._x - F.ox) / IB_CELL), y = Math.floor((q._y - F.oy) / IB_CELL); if (x < 1 || y < 1 || x >= F.W - 1 || y >= F.H - 1) return false; const v = F.g[y * F.W + x]; return v === 0 || v === 2; };
    const res = { n: 0, floors: 0, frames: 0, bad: 0, far: 0, first: null }, step = n => { for (let k = 0; k < n; k++) { for (const e of G.enemies) if (e.ib) e.dead = true; update(1 / 30, 1 / 30); if (!G.ib) return; for (const q of C) { if (q.state === 'injured') continue; res.frames++; if (!inside(q)) { res.bad++; res.first = res.first || [G.ib.b.type, G.ib.F.f, k, Math.round(q._x - P.x), Math.round(q._y - P.y)]; } } } };
    for (const B of G.bldgs.slice(0, 14)) { P.x = B.door.x; P.y = B.door.y + 30; enterBuilding(B); res.n++; const floors = G.ib.L.floors; 
      for (const F of floors) { if (F !== G.ib.F) { const m = F.rooms[0]; ibSetFloor(F.f, F.ox + (m.x + 0.5) * IB_CELL, F.oy + (m.y + 0.5) * IB_CELL); } res.floors++; step(6);
        for (const a of [0, 1.57, 3.14, 4.71]) { P._aim = a; G.mouseAim = false; P._lastDir = a; step(18); } // 벽을 등지고 돌아선다
        const m = F.rooms[F.rooms.length - 1]; P.x = F.ox + (m.x + m.w / 2) * IB_CELL; P.y = F.oy + (m.y + m.h / 2) * IB_CELL; step(130); for (const q of C) if (Math.hypot(q._x - P.x, q._y - P.y) > 420) res.far++; }
      leaveBuilding(true); }
    const o = C.map(q => Math.round(Math.hypot(q._x - P.x, q._y - P.y)));
    let up = null; if (typeof upEnter === 'function') { const id = Object.keys(UP_TPL).find(id => upEnter(id, 'A')); if (id) { up = { id, bad: 0, n: 0 }; for (const a of [0, 1.57, 3.14, 4.71]) { P._aim = a; P._lastDir = a; for (let k = 0; k < 40; k++) { for (const e of G.enemies) if (e.x > WORLD) e.dead = true; update(1 / 30, 1 / 30); if (!G.up) break; for (const q of C) { up.n++; const c = upCellAt(q._x, q._y); if (!c || !upCellOpen(c.ch ?? G.up.g[Math.floor((q._y - G.up.oy) / UP_CELL) * G.up.W + Math.floor((q._x - G.up.ox) / UP_CELL)], upGk(Math.floor((q._x - G.up.ox) / UP_CELL), Math.floor((q._y - G.up.oy) / UP_CELL)))) up.bad++; } } } } }
    return { ...res, outside: o, up }; });
  const ok = r.n >= 5 && !r.bad && !r.far && r.up && !r.up.bad && !er.length; console.log(ok ? 'ok' : 'FAIL', JSON.stringify(r), 'errors', er.length, er[0] || ''); await b.close(); process.exit(ok ? 0 : 1); })();
