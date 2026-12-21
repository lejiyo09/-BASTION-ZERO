const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1366, height: 768 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message + ' ' + (e.stack || '').split('\n')[1])); p.on('console', m => { if (m.type() === 'error') errs.push(m.text().split('\n').slice(0, 2).join(' ')); });
  await p.goto((process.env.BZ_URL || 'http://localhost:8765') + '/index.html'); await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForTimeout(800);
  await p.click('#newbtn'); await p.click('#wcards .card >> nth=0', { timeout: 800 }).catch(() => {}); await p.waitForTimeout(1200); await p.click('#helpclose').catch(() => {});
  const E = (s, a) => p.evaluate(s, a);
  await E(() => { S.player.hp = 1e6; G.ps.maxhp = 1e6; S.fortress.hp = 1e6; arcStart(2, true); });
  for (const [k, ph] of [['overseer', 'boss'], ['amp', 'heart'], ['net', 'net'], ['orpheus', 'orpheus']]) {
    await E(([k, ph]) => { const A = S.story.arc; A.n = k === 'overseer' ? 2 : k === 'amp' ? 3 : 4; A.step = ph; const s = ATLAS.SITES[ARC_BOSS[k].site]; S.player.x = s.x - 300; S.player.y = s.y + 200; G.cam.x = S.player.x; G.cam.y = S.player.y; for (const e of G.enemies) e.dead = true; G.guardian = null; if (G.panel) closePanel(); }, [k, ph]);
    await E(() => { if (G.choiceOpen) { const b = document.querySelector('#choice .copt'); if (b) b.click(); } });
    await p.waitForTimeout(400);
    await E(([k, ph]) => { const A = S.story.arc; A.n = k === 'overseer' ? 2 : k === 'amp' ? 3 : 4; A.step = ph; }, [k, ph]);
    await E(k => { if (!G.guardian) arcSpawnBoss(k); }, k);
    await p.waitForTimeout(300);
    const kinds = await E(k => [...new Set(GUARD_PH['a_' + k].flat())], k);
    for (const kd of kinds) { await E(kd => { const e = G.guardian; if (e) { e.atkT = 99; guardianAttack(e, kd); } }, kd); await p.waitForTimeout(kd === 'train' ? 2600 : 1400); }
    await p.screenshot({ path: `d1_${k}.png` });
    // phases + parts
    console.log('st', await E(() => JSON.stringify({ g: !!G.guardian, parts: G.guardian && G.guardian.parts, panel: G.panel && G.panel.kind, paused: G.paused, co: G.choiceOpen, t: G.t, inE: G.enemies.includes(G.guardian), dead: G.guardian && G.guardian.dead, ov: G.over, step: S.story.arc.step })));
    const info = await E(() => { const e = G.guardian; const parts = Object.keys(e.parts); for (const q of parts.slice(0, 2)) bossPartBreak(e, q); e.hp = e.maxhp * 0.5; return { name: e.gd.name, gk: gKey(e), parts, hud: bossHudText(e) }; });
    await p.waitForTimeout(1500);
    await E(() => { const e = G.guardian; e.hp = e.maxhp * 0.2; });
    await p.waitForTimeout(1500);
    for (const kd of kinds.slice(0, 4)) { await E(kd => { const e = G.guardian; if (e) { e.atkT = 99; guardianAttack(e, kd); } }, kd); await p.waitForTimeout(1300); }
    await p.screenshot({ path: `d1_${k}_p3.png` });
    info.hud2 = await E(() => G.guardian && bossHudText(G.guardian));
    info.radio = await E(() => (G.radio || []).map(r => r.text).slice(-2).concat(G.radioCur ? [G.radioCur.text] : []));
    info.minions = await E(() => G.enemies.filter(q => !q.dead && (q.arcDrone || q.arcClone)).length);
    await E(() => { const e = G.guardian; killEnemy(e, 'phys', 'p'); });
    await p.waitForTimeout(2500);
    info.after = await E(() => ({ step: S.story.arc.step, n: S.story.arc.n, hz: (G.arcHz || []).length, minions: G.enemies.filter(q => !q.dead && (q.arcDrone || q.arcClone)).length, rec: S.story.arc.boss }));
    console.log(k, JSON.stringify(info));
    await E(() => { closePanel && closePanel(); for (const b of document.querySelectorAll('#panel button')) { } });
  }
  console.log('errs', errs.length, errs.slice(0, 8).join('\n'));
  await b.close();
})();
