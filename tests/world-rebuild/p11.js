// B: 총기 시스템 검증 — 모델·호환·계산기=전투·걸림·분해 보존·저장/복원·v5 구버전 변환·무기고 UI
const { chromium } = require('playwright');
const SH = process.env.BZ_SHOTS || './';
const URL = process.env.BZ_URL || 'http://localhost:8765/index.html', OLD = process.env.BZ_OLD || 'http://localhost:8772/index.html';
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1366, height: 768 } }); const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message + ' ' + (e.stack || '').split('\n').slice(1, 3).join(' '))); p.on('console', m => { if (m.type() === 'error') errs.push(m.text().split('\n').slice(0, 2).join(' ')); });
  const E = (s, a) => p.evaluate(s, a).catch(e => { console.log('FAIL', JSON.stringify(out, null, 1)); console.log('errs', JSON.stringify(errs)); throw e; }), out = {};
  const start = async () => { await p.click('#newbtn'); await p.click('#wcards .card >> nth=0', { timeout: 800 }).catch(() => {}); await p.waitForTimeout(1500); await p.click('#helpclose').catch(() => {}); await E(() => { const t = document.querySelector('#tutor'); if (t) t.style.display = 'none'; }); };
  // ===== 1. 구버전(v5) 저장 만들기: 개편 전 코드(266d8d6)에서 등급·옵션·개조·모듈이 붙은 구 총 =====
  await p.goto(OLD); await E(() => localStorage.clear()); await p.reload(); await p.waitForTimeout(800); await start();
  out.old = await E(async () => {
    const I = S.inv, mk = (b, r, sp) => { const it = newItem('wpn', b, r, { raw: false }); it.sp = sp || null; it.mag = 3; return it; };
    I.eq.w[0] = mk('scatter', 3, 'slug'); I.eq.w[0].mods = ['m_mag']; I.eq.w[1] = mk('battle', 1); I.bag.push(mk('sniper', 4, 'weak'), mk('smg', 0), mk('mg', 2), mk('rail', 2));
    S.bpReg['wpn:battle'] = true; S.time = 600; saveGame(true);
    const d = JSON.parse(localStorage.getItem(SAVE_KEY)); return { v: d.v, w: [...I.eq.w, ...I.bag].filter(x => x.k === 'wpn').map(x => x.b + '/r' + x.r + '/' + (x.sp || '-') + '/aff' + x.aff.length + '/mods' + x.mods.length), ammo: Object.assign({}, I.ammo), key: SAVE_KEY };
  });
  const oldRaw = await E(k => localStorage.getItem(k), out.old.key);
  // ===== 2. 새 코드에서 불러오기 → 변환 =====
  await p.goto(URL); await E(([k, raw]) => { localStorage.clear(); localStorage.setItem(k, raw); }, [out.old.key, oldRaw]); await p.reload(); await p.waitForTimeout(900);
  await p.click('#contbtn'); await p.waitForTimeout(1800); await p.click('#helpclose').catch(() => {});
  out.mig = await E(() => {
    const I = S.inv, all = [...I.eq.w, ...I.bag, ...I.stash].filter(x => x && x.k === 'wpn');
    return { v: S.v, backup: !!localStorage.getItem(SAVE_KEY + '_v5_backup'), guns: all.map(x => x.b + '/r' + x.r + (x.fa ? '/legacy:' + x.fa.legacy.b + '/parts:' + Object.values(x.fa.p).map(q => q.b).join('+') : '/(특수)') + '/mag' + x.mag),
      mods: [...I.bag, ...I.stash].filter(x => x.k === 'mod').map(x => x.b), bonusParts: [...I.bag, ...I.stash].filter(x => x.k === 'fpart').map(x => x.b + ':' + x.src), ammo: Object.assign({}, I.ammo), bp: Object.keys(S.bpReg).filter(k => k.startsWith('wpn:')),
      log: S.log.slice(0, 3).map(l => l.text) };
  });
  // 다시 정규화해도 같은 결과 (멱등)
  out.idem = await E(() => { const a = JSON.stringify(S.inv); invNormalize(); return a === JSON.stringify(S.inv); });
  // ===== 3. 새 게임 =====
  await E(() => { window.saveGame = () => {}; window.onbeforeunload = null; localStorage.clear(); }); await p.reload(); await p.waitForTimeout(900); await start();
  await E(() => { S.player.hp = 1e6; G.ps.maxhp = 1e6; S.scrap = 5000; S.res.alloy = 200; S.res.crystal = 50; S.inv.ammo.light = 900; S.inv.ammo.heavy = 300; S.inv.ammo.shell = 200; });
  out.newgame = await E(() => S.inv.eq.w.map(x => x && x.b + ' parts:' + Object.values(x.fa.p).map(q => q.b).join('+')));
  // 22종 모델 · 파츠 수 · 등급 없음
  out.catalog = await E(() => ({ models: FA_ORDER.length, parts: Object.keys(FA_PART).length, names: FA_ORDER.map(id => FA_MODEL[id].name).join(', '), rarity: FA_ORDER.map(id => newItem('wpn', id, 4).r).every(r => r === 0) }));
  // ===== 4. 호환성 =====
  out.compat = await E(() => {
    const m4 = newItem('wpn', 'm4a1', 0), ak = newItem('wpn', 'ak74m', 0), gl = newItem('wpn', 'glock17', 0), o = {};
    o.ak_stanag = faCanFit(ak, 'mag', 'stanag30');
    o.m4_akmag = faCanFit(m4, 'mag', 'ak545_30');
    o.m4_stanag40 = faCanFit(m4, 'mag', 'stanag40').ok;
    o.m249_stanag = faCanFit(newItem('wpn', 'm249', 0), 'mag', 'stanag30').ok;
    o.rpk_akmag = faCanFit(newItem('wpn', 'rpk74', 0), 'mag', 'ak545_30').ok;
    o.gl_sup_before = faCanFit(gl, 'muzzle', 'sup_9');
    faInstall(gl, 'barrel', faPartItem('glock_tb')); o.gl_sup_after = faCanFit(gl, 'muzzle', 'sup_9').ok;
    faInstall(gl, 'muzzle', faPartItem('sup_9')); const r = faInstall(gl, 'barrel', faPartItem('glock_std')); o.dep_removed = r.out.map(x => x.b); o.gl_muzzle_after = !!gl.fa.p.muzzle;
    o.m4_vgrip_std = faCanFit(m4, 'grip', 'vgrip'); faInstall(m4, 'handguard', faPartItem('ar_hg_rail')); o.m4_vgrip_rail = faCanFit(m4, 'grip', 'vgrip').ok;
    o.b92_tac = faCanFit(newItem('wpn', 'beretta92', 0), 'tac', 'light');
    o.awm_akscope = faCanFit(newItem('wpn', 'awm', 0), 'optic', 'kobra');
    o.slot_mismatch = faCanFit(m4, 'optic', 'vgrip');
    o.ammo_12 = FA_CAL[FA_MODEL.m4a1.cal].loads.includes('slug'); o.setSlug = faSetLoad(m4, 'slug');
    return o;
  });
  // ===== 5. 계산기 = 전투 (실제 발사로 측정) =====
  out.combat = await E(async () => {
    const w = ms => new Promise(r => setTimeout(r, ms)), P = S.player, I = S.inv, res = {};
    for (const id of ['glock17', 'm4a1', 'scarh', 'awm', 'rem870', 'p90']) {
      const it = newItem('wpn', id, 0, { raw: false }); it.dur = 100; it.fa.dirt = 0;
      if (id === 'm4a1') { faInstall(it, 'muzzle', faPartItem('sup_556')); faInstall(it, 'barrel', faPartItem('ar_18')); faInstall(it, 'optic', faPartItem('acog')); }
      I.eq.w[0] = it; I.hand = 0; it.mag = faStats(it).mag; P._swap = 0; P._rl = null; refreshStats();
      const st = gunStats(it), ws = wStats(it), n0 = G.projs.length; P._recoil = 0;
      const mw = { x: P.x + 300, y: P.y }; const tw = screenToWorld; window.screenToWorld = () => mw;
      const jp = st.jamP; it.fa.jam = false;
      fireGun(it, st, 1); window.screenToWorld = tw;
      const shots = G.projs.slice(n0);
      res[id] = { ui_dmg: Math.round(st.dmg * ws.mul * 100) / 100, shot_dmg: shots.map(s => Math.round((s.crit ? s.dmg / 2 : s.dmg) * 100) / 100)[0], pellets_ui: st.pellets, pellets: shots.length, ui_sp: Math.round(st.sp), shot_sp: Math.round(Math.hypot(shots[0].vx, shots[0].vy)), ui_range: Math.round(st.range), shot_range: Math.round(Math.hypot(shots[0].vx, shots[0].vy) * shots[0].life), pen: [st.pen, shots[0].pierce], mag: [st.mag, it.mag + 1], noise: Math.round(st.noise) };
      for (const s of shots) s.life = 0;
    }
    // 소음기: 소음 반경 → 적이 듣는다
    const it = I.eq.w[0]; return res;
  });
  // 소음 → 적 반응
  out.noise = await E(async () => {
    const P = S.player, loud = newItem('wpn', 'm4a1', 0), quiet = newItem('wpn', 'm4a1', 0); faInstall(quiet, 'muzzle', faPartItem('sup_556')); faRemove(loud, 'muzzle');
    const a = faStats(loud).noise, q = faStats(quiet).noise, o = { loud: Math.round(a), quiet: Math.round(q) };
    const e1 = spawnEnemy('brute', P.x + 1100, P.y, 0, false); o.dist = Math.round(Math.hypot(e1.x - P.x, e1.y - P.y));
    e1.heardT = 0; o.targetBefore = pickTarget(e1) === P ? 'player' : (pickTarget(e1) || {}).type || String(pickTarget(e1));
    G._noiseT = 0; faNoise(P.x, P.y, q); o.heardQuiet = (e1.heardT || 0) > G.t;
    G._noiseT = 0; faNoise(P.x, P.y, a); o.heardLoud = (e1.heardT || 0) > G.t; o.targetAfter = pickTarget(e1) === P ? 'player' : 'other';
    e1.hp = 0; e1.dead = true; return o;
  }).catch(e => ({ err: String(e) }));
  // ===== 6. 걸림 (신뢰성) — 통계 =====
  out.jam = await E(() => {
    const it = newItem('wpn', 'saiga12', 0); const good = faStats(it).jamP; it.dur = 10; it.fa.dirt = 100; const bad = faStats(it).jamP;
    // 몬테카를로: 좋은 상태 2000발 · 나쁜 상태 2000발
    let g = 0, bb = 0; for (let i = 0; i < 20000; i++) { if (Math.random() < good) g++; if (Math.random() < bad) bb++; }
    // 실제 걸림 → 사격 불가 → 재장전 키로 해소
    const P = S.player, I = S.inv; I.eq.w[0] = it; I.hand = 0; it.mag = 5; it.fa.jam = true; P._swap = 0; P._rl = null; const m0 = it.mag;
    G.firePress = true; gunUpdate(it, 0.016, P, true); G.firePress = false; const fired = it.mag !== m0;
    reloadHand(); const cleared = !it.fa.jam;
    return { goodPer20k: g, badPer20k: bb, goodEvery: Math.round(1 / good), badEvery: Math.round(1 / bad), firedWhileJammed: fired, clearedByReload: cleared };
  });
  // ===== 7. 분해 · 부품 보존 (복제·소실 없음) =====
  out.dis = await E(() => {
    const I = S.inv; I.bag.length = 0; const it = newItem('wpn', 'hk416', 0, { raw: false }); faInstall(it, 'optic', faPartItem('holo')); faInstall(it, 'grip', faPartItem('agrip'));
    const uids = Object.values(it.fa.p).map(x => x.uid).sort(); I.bag.push(it); it.mag = 10; const l0 = I.ammo.light;
    const cnt = () => [...I.bag, ...I.stash].filter(x => x.k === 'fpart').length;
    const c0 = cnt(); dismantle(it.uid); const back = [...I.bag, ...I.stash].filter(x => x.k === 'fpart').map(x => x.uid).sort();
    const got = uids.every(u => back.includes(u));
    // 장착 → 분리 반복 (같은 uid 가 돌고 도는지)
    const g2 = newItem('wpn', 'mp5', 0, { raw: false }); I.bag.push(g2); const sup = faPartItem('sup_9'); I.bag.push(sup);
    const f = findItem(sup.uid); removeFound(f); faInstall(g2, 'muzzle', sup); const r = faRemove(g2, 'muzzle'); faGiveBack(r.out);
    const supCount = [...I.bag, ...I.stash].filter(x => x.uid === sup.uid).length;
    return { partsBefore: uids.length, inBagBefore: c0, returned: back.length - c0, sameUids: got, roundsReturned: I.ammo.light - l0, gunGone: !findItem(it.uid), supCopies: supCount };
  });
  // ===== 8. 무기고 UI (실제 클릭) =====
  await E(() => { const I = S.inv, g = newItem('wpn', 'm4a1', 0, { raw: false }); I.eq.w[1] = g; I.hand = 1; g.mag = 30; for (const k of ['acog', 'holo', 'sup_556', 'brake_556', 'ar_hg_long', 'vgrip', 'stanag40', 'kobra', 'light']) I.bag.push(faPartItem(k)); refreshStats(); openArmory(g.uid); });
  await p.waitForTimeout(300);
  await p.click('#armbox .aslot[data-as="optic"]'); await p.waitForTimeout(150);
  await p.hover('#armbox .apart[data-ah="acog"]'); await p.waitForTimeout(150);
  out.ui1 = await E(() => ({ cmp: document.getElementById('armcmp').innerText.slice(0, 300), kobra: (document.querySelector('#armbox .apart[data-ah="kobra"]') || {}).innerText }));
  await p.screenshot({ path: SH + 'p11_armory_cmp.png' });
  await p.click('#armbox .apart[data-ah="acog"] button'); await p.waitForTimeout(150);
  await p.click('#armbox .aslot[data-as="grip"]'); await p.waitForTimeout(150);
  out.ui2 = await E(() => ({ vgrip: (document.querySelector('#armbox .apart[data-ah="vgrip"]') || {}).innerText }));
  await p.click('#armbox .aslot[data-as="handguard"]'); await p.click('#armbox .apart[data-ah="ar_hg_long"] button'); await p.waitForTimeout(150);
  await p.click('#armbox .aslot[data-as="grip"]'); await p.click('#armbox .apart[data-ah="vgrip"] button'); await p.waitForTimeout(150);
  await p.click('#armbox .aslot[data-as="muzzle"]'); await p.click('#armbox .apart[data-ah="sup_556"] button'); await p.waitForTimeout(150);
  await p.click('#armbox .aslot[data-as="tac"]'); await p.click('#armbox .apart[data-ah="light"] button'); await p.waitForTimeout(150);
  await p.click('#armbox .aslot[data-as="mag"]'); await p.click('#armbox .apart[data-ah="stanag40"] button'); await p.waitForTimeout(150);
  await p.click('#armbox [data-aa="load"][data-v="ap"]').catch(() => {}); await p.waitForTimeout(100);
  await p.click('#armbox [data-aa="psave"]'); await p.waitForTimeout(150);
  out.ui3 = await E(() => { const g = S.inv.eq.w[1], st = faStats(g); const side = [...document.querySelectorAll('#armbox .armside .row')].map(r => r.innerText.replace(/\s+/g, ' ')); return { parts: Object.fromEntries(Object.entries(g.fa.p).map(([s, q]) => [s, q.b])), load: g.fa.load, mag: g.mag, uiMag: side.find(x => x.startsWith('탄창')), stMag: st.mag, uiNoise: side.find(x => x.startsWith('소음')), stNoise: Math.round(st.noise), uiDmg: side.find(x => x.startsWith('피해')), stDmg: Math.round(st.dmg * wStats(g).mul), presets: S.inv.faPre.length, light: faLightMul(), key: faLookKey(g) }; });
  await p.screenshot({ path: SH + 'p11_armory.png' });
  // 인벤토리 상세 = 무기고 값
  out.inv = await E(async () => { closeArmory(); openInv(); G.invSel = S.inv.eq.w[1].uid; renderInv(); await new Promise(r => setTimeout(r, 100)); const rows = [...document.querySelectorAll('#idet .row')].map(r => r.innerText.replace(/\s+/g, ' ')); return rows.filter(r => /^(피해|탄창|소음|연사)/.test(r)); });
  await p.screenshot({ path: SH + 'p11_inv.png' }); await E(() => closeInv());
  // 화면 위 지휘관 (같은 조립)
  await E(() => { G.zoomMul = 1.5; }); await p.waitForTimeout(500); await p.screenshot({ path: SH + 'p11_held.png' }); await E(() => { G.zoomMul = 1; });
  out.held = await E(() => { const g = handGun(); return { key: faHeldKey(g), has: !!HUMAN.wep[faHeldKey(g)] }; });
  // 발사 모드 키 · 탄약 표시
  out.fm = await E(() => { const g = handGun(), a = g.fa.fm; faCycleMode(); const b = g.fa.fm; faCycleMode(); return [a, b, g.fa.fm, document.getElementById('ammohud').innerText.replace(/\s+/g, ' ')]; });
  // ===== 9. 저장 → 다시 불러오기 → 같은 구성 · 같은 외형 열쇠 =====
  const before = await E(() => { saveGame(true); const g = S.inv.eq.w[1]; return { key: faLookKey(g), uids: Object.values(g.fa.p).map(x => x.uid).sort().join(','), load: g.fa.load, mag: g.mag, ammoX: JSON.stringify(S.inv.ammoX), pre: S.inv.faPre.length }; });
  await p.reload(); await p.waitForTimeout(900); await p.click('#contbtn'); await p.waitForTimeout(1800); await p.click('#helpclose').catch(() => {});
  const after = await E(() => { const g = S.inv.eq.w[1]; g.fa._k = null; return { key: faLookKey(g), uids: Object.values(g.fa.p).map(x => x.uid).sort().join(','), load: g.fa.load, mag: g.mag, ammoX: JSON.stringify(S.inv.ammoX), pre: S.inv.faPre.length }; });
  out.saveload = { same: JSON.stringify(before) === JSON.stringify(after), before, after };
  // ===== 10. 전리품 · 상단 =====
  out.loot = await E(() => {
    const fams = ['mil', 'fac', 'lab', 'bio', 'abyss'], o = {};
    for (const f of fams) { const L = []; for (let i = 0; i < 40; i++) { const it = rollLoot(f, { kind: 'wpn' }); L.push(it); } o[f] = { fa: L.filter(isFA).length, other: L.filter(x => !isFA(x)).map(x => x.b).slice(0, 3), withExtra: L.filter(x => isFA(x) && Object.keys(x.fa.p).some(s => !FA_MODEL[x.b].def[s] || FA_MODEL[x.b].def[s] !== x.fa.p[s].b)).length, rar: L.filter(isFA).every(x => x.r === 0) }; }
    const parts = []; for (let i = 0; i < 30; i++) parts.push(rollLoot('mil', { kind: 'fpart' }).b); o.parts = [...new Set(parts)].length;
    const st = genStock(3); o.shop = st.items.filter(x => x.kind === 'gear' || x.kind === 'fpart').map(x => x.name);
    return o;
  });
  // 회귀: 몇 초 동안 게임 진행 + 오류 없음
  await E(async () => { G.firing = true; await new Promise(r => setTimeout(r, 2500)); G.firing = false; });
  console.log(JSON.stringify(out, null, 1));
  console.log('errors', errs.length, JSON.stringify(errs.slice(0, 10)));
  await b.close();
})();
