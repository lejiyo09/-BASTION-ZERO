const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1366, height: 768 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message + ' ' + (e.stack || '').split('\n')[1])); p.on('console', m => { if (m.type() === 'error') errs.push(m.text().split('\n').slice(0, 2).join(' ')); });
  await p.goto((process.env.BZ_URL || 'http://localhost:8765') + '/index.html'); await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForTimeout(800);
  await p.click('#newbtn'); await p.click('#wcards .card >> nth=0', { timeout: 800 }).catch(() => {}); await p.waitForTimeout(1500); await p.click('#helpclose').catch(() => {});
  const E = (s, a) => p.evaluate(s, a);
  await E(() => { const t = document.querySelector('#tutor'); if (t) t.style.display = 'none'; S.player.hp = 1e6; G.ps.maxhp = 1e6; });
  const r = await E(() => {
    const out = {}, P = S.player, keepPP = paceProgress, keepCh = S.story.ch;
    const kill = () => { for (const e of G.enemies) e.dead = true; G.enemies.length = 0; };
    const at = (ch, pp, f) => { S.story.ch = ch; window.paceProgress = () => pp; const v = f(); window.paceProgress = keepPP; S.story.ch = keepCh; return v; };
    // 1 단계별 배율 (기존 대비 = foeScale; hpMul 과 별개로 곱해짐을 실제 생성 개체로 확인)
    const stages = [['prologue', 0, 0], ['ch1-early', 1, 0], ['ch1-mid', 1, 1], ['ch1-late', 1, 2], ['late', 2, 3]];
    out.curve = {};
    for (const [n, ch, pp] of stages) out.curve[n] = at(ch, pp, () => { const o = {}; for (const t of ['swarm', 'brute', 'spitter', 'healer', 'bulwark', 'sapper']) { const s = foeScale(t, false); o[t] = `hp+${Math.round((s.h - 1) * 100)}% dmg+${Math.round((s.d - 1) * 100)}%`; } const se = foeScale('brute', true); o.eliteBrute = `hp+${Math.round((se.h - 1) * 100)}% dmg+${Math.round((se.d - 1) * 100)}%`; return o; });
    out.spawnCheck = at(2, 3, () => { kill(); const th = 40, e = spawnEnemy('brute', P.x + 400, P.y, th, false), exp = ENEMIES.brute.hp * hpMul(th) * foeScale('brute', false).h; const ok = Math.abs(e.maxhp - exp) < 0.01; const ed = ENEMIES.brute.dmg * (1 + th / 200) * foeScale('brute', false).d; kill(); return { hpOk: ok, dmgOk: Math.abs(e.dmg - ed) < 0.01 }; });
    out.bossNoFoeScale = at(2, 3, () => { kill(); const e = spawnEnemy('boss', P.x + 400, P.y, 40, false); const v = e.maxhp === ENEMIES.boss.hp; e.dead = true; G.boss = null; kill(); return v; });
    // 2 조합 습격
    for (const t in ENEMIES) S.codex[t] = { seen: 1, kills: 0 };
    out.combos = at(1, 2.5, () => { const w = compWeights(80); const comp = raidCombos(paceComposition(26, w), w, 26); const tagged = comp.list.filter(x => x.includes('@')); return { size: comp.list.length, combos: comp.combos, tagged }; });
    out.combosEarly = at(1, 1, () => { const w = compWeights(80); const comp = raidCombos(paceComposition(26, w), w, 26); return comp.combos || null; });
    // 조합 역할: 교란조 자폭충이 발전기를 노린다
    out.jamTarget = (() => { kill(); let g = S.structs.find(s => !s.wreck && (s.type === 'gen' || s.type === 'pwrcore' || STRUCTS[s.type].cat === 'prod')); if (!g) { g = addStruct('gen', P.x + 2000, P.y + 2000); G.sGrid && G.sGrid.add && 0; } if (!g) return 'no gen'; G.sGrid.add(g); const raid = {}; const e = spawnEnemy('sapper', g.x + 500, g.y, 30, false); comboOnSpawn(e, 'jam0', raid); const t = comboTarget(e); kill(); return t === g ? 'gen/prod targeted' : 'other ' + (t && t.type); })();
    out.breachEscort = (() => { kill(); const raid = {}; const br = spawnEnemy('brute', P.x + 500, P.y, 30, false); comboOnSpawn(br, 'breach0', raid); const sw = spawnEnemy('swarm', P.x + 520, P.y, 30, false); comboOnSpawn(sw, 'breach0', raid); const v = sw.escort === br; kill(); return v; })();
    // 3 보스
    out.boss = {};
    kill(); const gk = Object.keys(GUARDIANS)[0];
    const g = spawnEnemy('guardian', P.x + 600, P.y, 30, false); g.gk = gk; g.gd = GUARDIANS[gk];
    out.boss.earlyGuardDur = +(1 / bossDurMul(g)).toFixed(2); out.boss.earlyGuardAtk26 = +BD(26, g).toFixed(1);
    g.arc = true; out.boss.arcDur = +(1 / bossDurMul(g)).toFixed(2); out.boss.arcAtk26 = +BD(26, g).toFixed(1); g.dead = true; kill();
    const bo = spawnEnemy('boss', P.x + 600, P.y, 30, false); out.boss.worldBossDur = +(1 / bossDurMul(bo)).toFixed(2); bo.face = Math.atan2(P.y - bo.y, P.x - bo.x) + Math.PI; bo.hp = bo.maxhp = 1e6; hurtEnemy(bo, 1000, 'phys', 's', { sx: P.x, sy: P.y }); const h1 = 1e6 - bo.hp; bo.hp = 1e6; const kd = window.bossDurMul; window.bossDurMul = () => 1; hurtEnemy(bo, 1000, 'phys', 's', { sx: P.x, sy: P.y }); window.bossDurMul = kd; out.boss.ratioWithVsWithout = +(h1 / (1e6 - bo.hp)).toFixed(3); bo.dead = true; G.boss = null; kill();
    // 4 정예
    out.elite = {};
    let e = spawnEnemy('brute', P.x + 300, P.y, 30, true); foeOnSpawn(e, 'armored'); e.eliteK = 'armored'; out.elite.armorPhys = foeDefMul(e, 'phys'); out.elite.armorFire = foeDefMul(e, 'fire'); kill();
    return out;
  });
  for (const k in r) console.log(k, JSON.stringify(r[k]));
  // 정예 동작 (프레임 진행)
  const r2 = await E(async () => {
    const P = S.player, out = {}, kill = () => { for (const e of G.enemies) e.dead = true; G.enemies.length = 0; };
    const wait = ms => new Promise(res => setTimeout(res, ms));
    kill();
    const a = spawnEnemy('brute', P.x + 300, P.y, 30, false); a.elite = true; foeOnSpawn(a, 'armored'); a.hp = a.maxhp * 0.35;
    const z = spawnEnemy('brute', P.x - 300, P.y, 30, false); z.elite = true; foeOnSpawn(z, 'berserk'); z.hp = z.maxhp * 0.65;
    const s = spawnEnemy('brute', P.x, P.y + 200, 30, false); s.elite = true; foeOnSpawn(s, 'spiker');
    await wait(3800);
    out.armoredCrack = !!a.crack; out.armorPhysAfter = foeDefMul(a, 'phys'); out.berserkWarn = !!z.zerkW; out.berserkZerk = !!z.zerk;
    const tl = G.tele.find(t => t.k === 'circle' && t.r === 160); out.spikerTele = tl ? { r: tl.r, t0: tl.t0 } : 'not yet';
    kill(); G.tele.length = 0;
    // 지휘 정예: 후반 호위 4
    const keep = paceProgress; window.paceProgress = () => 3; const c = spawnEnemy('brute', P.x + 400, P.y, 30, false); c.elite = true; foeOnSpawn(c, 'commander'); await wait(300); out.commanderEscorts = (c.escorts || []).length; window.paceProgress = keep; kill();
    // 60초 후반 시뮬: 오류 확인
    window.paceProgress = () => 3; for (let k = 0; k < 30; k++) spawnEnemy(['swarm', 'brute', 'spitter', 'sapper', 'artillery', 'healer', 'bulwark'][k % 7], P.x + 500 + k * 10, P.y + (k % 5) * 40, 60);
    await wait(8000); window.paceProgress = keep; out.alive = G.enemies.filter(e => !e.dead).length;
    return out;
  });
  console.log('elite', JSON.stringify(r2));
  await p.screenshot({ path: (process.env.BZ_SHOTS || './shots/') + 'a4.png' });
  console.log('errs', errs.length, errs.slice(0, 5).join(' | '));
  await b.close();
})();
