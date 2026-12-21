const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1366, height: 768 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message + ' ' + (e.stack || '').split('\n')[1])); p.on('console', m => { if (m.type() === 'error') errs.push(m.text().split('\n').slice(0, 2).join(' ')); });
  await p.goto((process.env.BZ_URL || 'http://localhost:8765') + '/index.html'); await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForTimeout(800);
  await p.click('#newbtn'); await p.click('#wcards .card >> nth=0', { timeout: 800 }).catch(() => {}); await p.waitForTimeout(1500); await p.click('#helpclose').catch(() => {});
  const E = (s, a) => p.evaluate(s, a);
  await E(() => { const t = document.querySelector('#tutor'); if (t) t.style.display = 'none'; S.player.hp = 1e6; G.ps.maxhp = 1e6; });
  const r = await E(() => {
    const out = {}, P = S.player, I = S.inv, R = S.research.done;
    const on = (id, v) => { if (v) R[id] = true; else delete R[id]; };
    const both = (id, f) => { on(id, false); const a = f(); on(id, true); const b = f(); on(id, false); return [a, b]; };
    const gun = b => { const it = newItem('wpn', b, 0, { noAff: true }); it.raw = false; I.eq.w = [it, null]; I.hand = 0; it.mag = gunStats(it).mag; I.ammo[GUN[b].ammo] = 999; return it; };
    const kill = () => { for (const e of G.enemies) e.dead = true; G.enemies.length = 0; G.projs.length = 0; };
    kill();
    // 1 탄도
    out.w_ballist = both('w_ballist', () => { G.projs.length = 0; const it = gun('revolver'); fireGun(it, gunStats(it), 1); const b = G.projs[G.projs.length - 1]; return { sp: Math.round(Math.hypot(b.vx, b.vy)), range: Math.round(Math.hypot(b.vx, b.vy) * b.life) }; });
    // 2 반동
    out.w_recoil = both('w_recoil', () => { const it = gun('smg'); P._recoil = 0; fireGun(it, gunStats(it), 1); const a = +P._recoil.toFixed(3); const it2 = gun('revolver'); P._recoil = 1; const t0 = P._recoil; P._recoil = Math.max(0, P._recoil - (1 / 60) * 3 * (RS('w_recoil') && PRECISE_GUNS[handGun().b] ? 1.5 : 1)); return { smgRecoilPerShot: a, revolverDecayPerFrame: +(t0 - P._recoil).toFixed(4) }; });
    // 3 급탄
    out.w_feed = both('w_feed', () => ({ mg: gunStats(gun('mg')).rl, revolver: gunStats(gun('revolver')).rl, sniper: gunStats(gun('sniper')).rl }));
    // 4 관통 / 5 약점 / 8 제압
    const hit = (type, elite, opt) => { kill(); const e = spawnEnemy(type, P.x + 300, P.y, 0, elite); e.hp = e.maxhp = 1e6; hurtEnemy(e, 100, 'phys', 'p', Object.assign({ gun: true, sx: P.x, sy: P.y }, opt || {})); return e; };
    out.w_pen = both('w_pen', () => ({ normal: Math.round(1e6 - hit('swarm', false).hp), eliteBrute: Math.round(1e6 - hit('brute', true).hp) }));
    on('elitebane', true); out.w_pen_mulWithElitebane = both('w_pen', () => { const e = hit('brute', true); return +(resGunHitMul(e) * 1.18).toFixed(3); }); on('elitebane', false);
    out.w_pen_mulBoss = both('w_pen', () => { kill(); const x = spawnEnemy('boss', P.x + 400, P.y, 0, false); const m = resGunHitMul(x); x.dead = true; G.boss = null; return m; });
    out.w_weak = both('w_weak', () => ({ elite: resWeakBonus(hit('brute', true)), normalSwarm: resWeakBonus(hit('swarm', false)) }));
    out.c_suppress = both('c_suppress', () => { const e = hit('swarm', false), h = hit('brute', true), bo = (() => { kill(); const x = spawnEnemy('boss', P.x + 400, P.y, 0, false); x.hp = x.maxhp = 1e6; hurtEnemy(x, 10, 'phys', 'p', { gun: true }); return x; })(); return { swarmSlowF: e.slowF || 1, eliteSlowF: +(h.slowF || 1).toFixed(3), bossSlowF: bo.slowF || 1 }; });
    kill(); G.boss = null;
    // 6 보급
    out.w_resupply = both('w_resupply', () => { for (const k in I.ammo) I.ammo[k] = 10; let s = 0; const keep = Math.random; Math.random = () => 0.5; for (let k = 0; k < 10; k++) { G.pickups.length = 0; dropAmmo(P.x, P.y, 'mil'); s += G.pickups[0].v; } for (const k in I.ammo) I.ammo[k] = 9999; G.pickups.length = 0; dropAmmo(P.x, P.y, 'mil'); const big = G.pickups[0].v; Math.random = keep; G.pickups.length = 0; return { avgPack: s / 10, packWhenStockHigh: big }; });
    // 7 응급
    out.c_medic = both('c_medic', () => { P._useT = 0; const id = Object.keys(MEDS)[0]; S.inv.q.med = id; S.inv.bag.push(newItem('med', id, 0, { n: 3 })); try { useMed(); } catch (e) { return 'useMed? ' + e.message; } const t = +(P._useT || 0).toFixed(2); P._useT = 1; P._useFn = () => {}; P._iT = 0; P._inv = 0; hurtPlayer(8, 'melee'); const kept = P._useT > 0; P._useT = 0; P._useFn = null; return { useTime: t, keptAfter8dmg: kept }; });
    // 9 위협
    out.c_threat = both('c_threat', () => { G.tele.length = 0; const e = spawnEnemy('artillery', P.x + 200, P.y, 0, false); artilleryFire(e, { x: P.x + 3000, y: P.y }); const t = G.tele[G.tele.length - 1].t; G.tele.length = 0; e.dead = true; return t; });
    // 11 장갑충
    out.x_pierce = both('x_pierce', () => { kill(); const e = spawnEnemy('shieldbug', P.x + 200, P.y, 0, false); e.face = Math.atan2(P.y - e.y, P.x - e.x); const keep = Math.random; Math.random = () => 0.9; const m = foeShieldMul(e, 'phys', { sx: P.x, sy: P.y }); Math.random = keep; e.dead = true; return m; });
    // 12 감시망
    out.f_watch = both('f_watch', () => { ddNormalize(); S.dd.off = null; const src = S.sectors.findIndex(s => s.owner === 'enemy' && s.nests && s.nests.some(n => n.alive)); if (src < 0) return 'no src'; ddScheduleOffensive(src); const t = S.dd.off.t; return t; });
    S.dd.off = null;
    // 13 전력 분산
    out.f_powerdist = both('f_powerdist', () => { const s = S.structs.find(q => STRUCTS[q.type].cat === 'atk' && !q.wreck); if (!s) return 'no turret'; s._jam = 0; const e = spawnEnemy('disruptor', s.x + 170, s.y, 0, false); e._jT = 0; disruptPulse(e, 0.01); const j = +((s._jam || 0) - G.t).toFixed(2); e.dead = true; s._jam = 0; return j; });
    // 14 f_cctv 정의
    const c = RESEARCH.f_cctv; out.f_cctv = { field: c.field, tier: c.tier, need: c.need, cost: c.cost, rp: c.rp, needExist: c.need.every(n => !!RESEARCH[n]) };
    // 능력 배율 누적 방지
    out.abilityScale = both('w_ballist', () => +abilityScale().toFixed(2));
    return out;
  });
  for (const k in r) console.log(k, JSON.stringify(r[k]));
  // 화면: 군락 신경망 · 위협 화살표 · 약점 표식 · 지도 경로
  await E(() => { for (const id of ['x_nestnet', 'c_threat', 'w_weak', 'f_watch']) S.research.done[id] = true; const P = S.player;
    const it = newItem('wpn', 'revolver', 0, { noAff: true }); it.raw = false; S.inv.eq.w = [it, null];
    for (const e of G.enemies) e.dead = true;
    const n = spawnEnemy('nest', P.x + 260, P.y - 120, 20, false); n.sec = sectorAt(n.x, n.y); n.ref = { lvl: 0, alive: true, x: n.x, y: n.y }; const g = spawnEnemy('nestguard', P.x + 380, P.y + 40, 20, false); n.guards = [g]; n.hp = n.maxhp = 1e6; g.hp = 1e6;
    spawnEnemy('healer', P.x - 200, P.y + 120, 20, false).hp = 1e6; spawnEnemy('bulwark', P.x - 260, P.y - 80, 20, false).hp = 1e6;
    const el = spawnEnemy('brute', P.x + 120, P.y + 160, 20, true); el.hp = 1e6; spawnEnemy('sapper', P.x + 1100, P.y + 200, 20, false).hp = 1e6;
  });
  await p.mouse.move(683 + 120 * 1, 384 + 160 * 1);
  await p.waitForTimeout(600); await p.screenshot({ path: 'a3_world.png' });
  await E(() => openResearch()); await E(() => { G.resTab = 'fort'; renderResearch(); }); await p.waitForTimeout(200);
  console.log('labUI fort', await E(() => /원격 감시망/.test(document.getElementById('rbody').innerText) && /대군락 감시망/.test(document.getElementById('rbody').innerText) && /전력 분산/.test(document.getElementById('rbody').innerText)));
  await E(() => { G.resTab = 'weapon'; renderResearch(); }); console.log('labUI weapon', await E(() => ['탄도 보정', '반동 역학', '급탄', '중장갑 관통', '약점 추적', '탄약 회수'].map(n => document.getElementById('rbody').innerText.includes(n) ? 1 : 0).join('')));
  await E(() => { G.resTab = 'combat'; renderResearch(); }); console.log('labUI combat', await E(() => ['응급 처치', '제압 사격', '위협 감지'].map(n => document.getElementById('rbody').innerText.includes(n) ? 1 : 0).join('')));
  await E(() => { G.resTab = 'abyss'; renderResearch(); }); console.log('labUI abyss', await E(() => ['군락 신경망', '장갑충 관통'].map(n => document.getElementById('rbody').innerText.includes(n) ? 1 : 0).join('')));
  await p.screenshot({ path: 'a3_lab.png' }); await E(() => closeResearch());
  // 저장 → 다시 불러오기
  await E(() => { S.research.done.f_cctv = true; S.research.done.w_pen = true; saveGame(true); });
  await p.reload(); await p.waitForTimeout(800); await p.click('#contbtn').catch(() => {}); await p.waitForTimeout(1500);
  console.log('persist', await E(() => JSON.stringify({ f_cctv: RS('f_cctv'), w_pen: RS('w_pen'), x_nestnet: RS('x_nestnet') })));
  console.log('errs', errs.length, errs.slice(0, 6).join('\n'));
  await b.close();
})();
