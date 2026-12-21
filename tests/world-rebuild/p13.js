// 오토바이 · 장갑 수송차 능력: 니트로(가속 · 불길 피해 · 재사용) · 회피 · 박격포(범위 피해 · 재사용) · 이동 보급소(정차 회복) · 다른 차량 영향 없음
const { chromium } = require('playwright');
const URL = process.env.BZ_URL || 'http://localhost:8765/index.html', SH = '/tmp/claude-0/s/478473098749/scratchpad/tr/';
(async () => {
  const b = await chromium.launch(); const p = await (await b.newContext({ viewport: { width: 1366, height: 768 } })).newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message + ' ' + (e.stack || '').split('\n').slice(1, 3).join(' ')));
  const out = {}, bad = [], ok = (n, c) => { if (!c) bad.push(n); };
  const E = (s, a) => p.evaluate(s, a).catch(e => { console.log('FAIL', JSON.stringify(out, null, 1), errs); throw e; });
  await p.goto(URL); await E(() => localStorage.clear()); await p.reload(); await p.waitForTimeout(800);
  await p.click('#newbtn'); await p.click('#wcards .card >> nth=0', { timeout: 800 }).catch(() => {}); await p.waitForTimeout(1500); await p.click('#helpclose').catch(() => {});
  await E(() => { const t = document.querySelector('#tutor'); if (t) t.style.display = 'none'; window.saveGame = () => {}; S.player.hp = 1e5; G.ps.maxhp = 1e5; S.veh.owned.moto = 1; S.veh.owned.apc = 1; S.veh.owned.scout = 1; });
  const spawnRing = () => E(() => { const P = S.player; G.enemies.length = 0; for (let i = 0; i < 6; i++) spawnEnemy('brute', P.x + 300 + (i % 3) * 30, P.y + Math.floor(i / 3) * 30 - 15, 0, false); return G.enemies.length; });
  const board = k => E(k => { vehAct('vehRecall'); vehAct('vehPick:' + k); vehAct('vehOut'); const P = S.player, V = S.veh; P.x = S.fortress.x + 700; P.y = S.fortress.y + 400; V.x = P.x; V.y = P.y; G.drive = true; G.vehAbCd = 0; return S.veh.kind; }, k);
  // ===== 오토바이: 니트로 =====
  out.motoKind = await board('moto');
  out.nitro = await E(async () => {
    const P = S.player, x0 = P.x; INPUT.keys.KeyD = true; await new Promise(r => setTimeout(r, 1000)); const base = P.x - x0;
    const m0 = vehSpeedMul(); const x1 = P.x; vehAbility(); const cd = G.vehAbCd; const m1 = vehSpeedMul(); await new Promise(r => setTimeout(r, 1000)); const boosted = P.x - x1; INPUT.keys.KeyD = false;
    const fires = (G.vehFire || []).length; vehAbility(); const cd2 = G.vehAbCd;
    // 불길 피해: 불길 위에 적을 둔다
    const f = G.vehFire && G.vehFire[G.vehFire.length - 1]; let hurt = 0;
    if (f) { const e = spawnEnemy('brute', f.x, f.y, 0, false); e.spd = 0; const h0 = e.hp; await new Promise(r => setTimeout(r, 700)); hurt = Math.round(h0 - e.hp); }
    return { mul: +(m1 / m0).toFixed(2), base: Math.round(base), boosted: Math.round(boosted), cd, fires, cdStill: cd2 <= cd && cd2 > 10, fireHurt: hurt };
  });
  ok('nitro faster', out.nitro.mul === 1.7); ok('nitro trail', out.nitro.fires > 3 && out.nitro.fireHurt > 0); ok('nitro cd', out.nitro.cd === 14 && out.nitro.cdStill);
  await p.waitForTimeout(400); await p.screenshot({ path: SH + 'ab_moto.png' });
  // 회피: 움직이는 중 1000번 시도
  out.dodge = await E(() => { const P = S.player; P._moving = true; let n = 0; for (let i = 0; i < 1000; i++) if (vehDodge()) n++; P._moving = false; let m = 0; for (let i = 0; i < 200; i++) if (vehDodge()) m++; return { moving: n, still: m }; });
  ok('dodge', out.dodge.moving > 180 && out.dodge.moving < 320 && out.dodge.still === 0);
  // ===== 장갑 수송차: 박격포 =====
  out.apcKind = await board('apc');
  await spawnRing();
  out.mortar = await E(async () => {
    G.mouseAim = false; window._ring = G.enemies.slice(); const hp0 = _ring.reduce((a, e) => a + e.hp, 0); vehAbility(); const marks = (G.vehMarks || []).length, cd = G.vehAbCd;
    await new Promise(r => setTimeout(r, 300)); return { marks, cd, hp0 };
  });
  await p.screenshot({ path: SH + 'ab_apc_marks.png' });
  out.mortar2 = await E(async () => { await new Promise(r => setTimeout(r, 1800)); const hp1 = _ring.reduce((a, e) => a + Math.max(0, e.dead ? 0 : e.hp), 0); return { hp1, dead: _ring.filter(e => e.dead || e.hp <= 0).length, left: (G.vehMarks || []).length }; });
  ok('mortar', out.mortar.marks === 4 && out.mortar.cd === 16 && out.mortar2.hp1 < out.mortar.hp0 && out.mortar2.left === 0);
  // 목표 없음 → 사용 안 됨 (재사용 대기 안 걸림)
  out.mortarNo = await E(async () => { for (const e of G.enemies) e.dead = true; await new Promise(r => setTimeout(r, 300)); G.vehAbCd = 0; G.mouseAim = false; vehAbility(); return G.vehAbCd; });
  ok('mortar no target', out.mortarNo === 0);
  // 이동 보급소: 정차 중 회복, 이동 중 회복 없음
  out.supply = await E(async () => { const P = S.player; G.ps.maxhp = 1000; P.hp = 300; P._moving = false; await new Promise(r => setTimeout(r, 2600)); const still = Math.round(P.hp);
    P.hp = 300; INPUT.keys.KeyD = true; await new Promise(r => setTimeout(r, 1500)); INPUT.keys.KeyD = false; return { still, moving: Math.round(P.hp) }; });
  ok('supply', out.supply.still > 320 && out.supply.moving < 310);
  // ===== 다른 차량은 영향 없음 =====
  out.bike = await board('bike');
  out.bikeAb = await E(() => { vehAbility(); return { cd: G.vehAbCd, n: G.vehNitro || 0, dodge: (() => { S.player._moving = true; let n = 0; for (let i = 0; i < 300; i++) if (vehDodge()) n++; return n; })() }; });
  ok('bike none', out.bikeAb.cd === 0 && out.bikeAb.n <= 0 && out.bikeAb.dodge === 0);
  out.scout = await board('scout'); out.scoutAb = await E(() => { vehAbility(); return { cd: G.vehAbCd, dock: !!G.vehDock || true }; });
  ok('scout scan', out.scoutAb.cd === 0);
  // 하차 후 정리
  out.off = await E(() => { G.drive = false; vehAbilTick(0.1); return { nitro: G.vehNitro, still: G.vehStill }; });
  console.log(JSON.stringify(out)); console.log('bad', JSON.stringify(bad)); console.log('errors', errs.length, JSON.stringify(errs.slice(0, 3)));
  await b.close();
})();
