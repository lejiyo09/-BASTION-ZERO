// BASTION ZERO 자동 플레이 봇 — 게임의 실제 입력 경로(INPUT.keys · 조준 · 사격 · [F] · 건설 함수 · UI 선택)로 진행한다.
// 빠른 이동(먼 거리 순간 이동)은 "이동 가속"으로 기록한다 (실제 플레이에서는 걷기 · 탈것 · 열차 · 배).
(() => {
  const B = window.BOT = { log: [], deaths: 0, tele: 0, kills: 0, dmgTaken: 0, fights: [], t0: S.time, stuckT: 0, last: null, strafe: 1, strafeT: 0, buildT: 0, phaseT: {}, cur: '', curT0: S.time, assist: [], hpLow: 1, on: true };
  const L = m => { const s = `[${Math.round(S.time)}s ch${S.story.ch}${S.story.arc ? '.' + S.story.arc.n + '/' + S.story.arc.step : '/' + S.story.step}] ${m}`; B.log.push(s); };
  B.L = L;
  const key = code => { window.dispatchEvent(new KeyboardEvent('keydown', { code, key: code })); window.dispatchEvent(new KeyboardEvent('keyup', { code, key: code })); };
  B.key = key;
  const W2S = (x, y) => ({ x: VW / 2 + (x - G.cam.x) * G.cam.z, y: VH / 2 + (y - G.cam.y) * G.cam.z });
  const setMove = (dx, dy) => { const K = INPUT.keys, l = Math.hypot(dx, dy); K.KeyW = K.KeyS = K.KeyA = K.KeyD = false; if (l < 1) return; dx /= l; dy /= l; if (dy < -0.38) K.KeyW = true; if (dy > 0.38) K.KeyS = true; if (dx < -0.38) K.KeyA = true; if (dx > 0.38) K.KeyD = true; };
  B.setMove = setMove;
  const hpHook = typeof hurtPlayer === 'function' ? hurtPlayer : null;
  if (hpHook) window.hurtPlayer = function (d, k) { const h0 = S.player.hp; if (B.assistDmg && typeof d === 'number') arguments[0] = d * B.assistDmg; const r = hpHook.apply(this, arguments); const dd = Math.max(0, h0 - S.player.hp); B.dmgTaken += dd; B.dmgBy = B.dmgBy || {}; const ne = nearestEnemy(S.player.x, S.player.y, 400); const kk = (k || '?') + ':' + (ne ? ne.type : '-'); B.dmgBy[kk] = (B.dmgBy[kk] || 0) + dd; return r; };
  B.far = 700; const tele = (x, y, why) => { B.far = B.deaths && S.time - (B.lastDeathT || -999) < 60 ? 1300 : 700; // 이동 가속: 목표 근처 걸을 수 있는 곳으로
    const P = S.player; let best = null;
    for (let r = 0; r <= 900 && !best; r += 150) for (let k = 0; k < 16 && !best; k++) { const a = k / 16 * TAU, px = x + Math.cos(a) * (B.far - r * 0.5), py = y + Math.sin(a) * (B.far - r * 0.5); if (!ATLAS.water(px, py) && !(typeof railStationHit === 'function' && railStationHit(px, py, 40, true))) best = { x: px, y: py }; }
    best = best || { x, y };
    if (G.drive) G.drive = false; if (G.ride) { try { civRideExit && civRideExit(); } catch (e) {} }
    const d = Math.hypot(P.x - best.x, P.y - best.y); P.x = best.x; P.y = best.y; G.cam.x = P.x; G.cam.y = P.y; B.tele++; B.teleKm = (B.teleKm || 0) + d / 1000; L(`이동 가속 ${Math.round(d)} → ${why}`);
  };
  B.tele_ = tele;
  // 건설: 기지 주변 빈 칸 찾기
  const placeAt = (k, ox, oy, rMin, rMax) => {
    if (!S.unlocks[k]) return false; if (S.scrap < STRUCTS[k].cost + 5) return false;
    for (let t = 0; t < 60; t++) { const a = Math.random() * TAU, d = rMin + Math.random() * (rMax - rMin), x = ox + Math.cos(a) * d, y = oy + Math.sin(a) * d; const r = buildCheck(k, x, y); if (r.ok) { G.build = { k }; tryPlace(x, y); G.build = null; L(`건설 ${STRUCTS[k].name}`); return true; } }
    return false;
  };
  const wallRow = (ox, oy) => { // 방벽 6 + 게이트 1 (가로 줄) — 실제 드래그 설치와 같은 placeWalls
    for (let dy = -260; dy <= 260; dy += 65) for (const sgn of [1, -1]) {
      const y = oy + sgn * dy, cx0 = cellX(ox - 160), cy = cellY(y);
      G.build = { k: 'wall', drag: [cx0, cy] }; const end = W2S(ox + 140, y); const mx = INPUT.mx, my = INPUT.my; INPUT.mx = end.x; INPUT.my = end.y;
      const plan = wallPlan(); if (plan.length >= 6 && plan.every(r => r.ok)) { placeWalls(); G.build = { k: 'gate', drag: null }; const g = W2S(ox + 140 + 52, y); INPUT.mx = g.x; INPUT.my = g.y; const gp = wallPlan(); if (gp.every(r => r.ok)) placeWalls(); INPUT.mx = mx; INPUT.my = my; G.build = null; L('방벽 6 + 게이트'); return true; }
      INPUT.mx = mx; INPUT.my = my; G.build = null;
    }
    return false;
  };
  const choose = () => { // 선택 창: 결말은 조건이 되면 D(ZERO) → C → B → A, 그 밖은 첫 활성 선택지
    const bs = [...document.querySelectorAll('#choice .copt')].filter(b => !b.disabled); if (!bs.length) return;
    const pref = ['ZERO', '공존', '재구축', '단절'];
    let pick = bs[0]; for (const p of pref) { const b = bs.find(x => x.textContent.includes(p)); if (b) { pick = b; break; } }
    L(`선택: ${document.querySelector('#choice h2').textContent} → ${pick.querySelector('b').textContent}`); pick.click();
  };
  const closeModals = () => { if (G.panel) closePanel(); if (G.mapOpen) closeMap(); if (G.journalOpen) closeJournal(); if (G.researchOpen) closeResearch(); if (G.invOpen) closeInv(); if (G.craftOpen) closeCraft(); if (G.armOpen) closeArmory(); if (G.shopOpen) closeShop(); if (G.colonyOpen) closeColony(); if ($('help').classList.contains('show')) toggleHelp(false); if (G.pauseOpen) closePause(); if (G.cctvOpen) closeCctv(); };
  const proBuild = () => { // 프롤로그 건설 단계
    const st = S.story, o = proOutpost(); if (!o) return false;
    B.buildT -= 1; if (B.buildT > 0) return true; B.buildT = 20;
    const q = proReq(o);
    if (st.step === 'walls') { if (q.walls < 6 || q.gate < 1) wallRow(o.x, o.y); return true; }
    if (st.step === 'turrets') { if (!q.atk) placeAt('cannon', o.x, o.y, 160, 420); if (!q.gen) placeAt('gen', o.x, o.y, 160, 420); return true; }
    if (st.step === 'prod') { if (!q.prod) placeAt(PROD_ORDER.find(k => S.unlocks[k]) || 'refinery', o.x, o.y, 200, 520); return true; }
    if (st.step === 'residents') { if (!q.res) { openColony(); const sel = [...document.querySelectorAll('#cbody select[data-r]')].find(s => s.dataset.f !== 'job' && [...s.options].some(op => op.value === String(proBase()))); if (sel) { sel.value = String(proBase()); sel.onchange(); L('주민 거주지 → 전초기지'); } closeColony(); } return true; }
    return false;
  };
  // 진행 가정: 실제 플레이어가 그 장까지 탐색 · 수색 · 제작으로 갖출 법한 장비 (보고서에 명시)
  const TIER = { 1: ['m4a1', 1, 'plate', 6], 2: ['hk416', 2, 'plate', 8], 3: ['scarh', 3, 'bastion', 10], 4: ['m249', 3, 'bastion', 12] };
  B.gearTier = n => { B.tierDone = B.tierDone || {}; if (B.tierDone[n] || !TIER[n]) return; B.tierDone[n] = 1; const [g, gr, ar, med] = TIER[n], I = S.inv;
    I.eq.w[1] = newItem('wpn', g, gr, { raw: false, src: '진행 가정' }); I.hand = 1; I.eq.armor = newItem('arm', ar, Math.min(3, gr), { raw: false, src: '진행 가정' });
    I.bag.push(newItem('med', 'medkit', 0, { n: med })); for (const a of AMMO_ORDER) I.ammo[a] = Math.max(I.ammo[a] || 0, 400); refreshStats();
    B.assist.push(`${n}장 진입 장비: ${g}(등급 ${gr}) · ${ar} · 응급 키트 ${med} · 탄 400`); L(`진행 가정 장비 지급: ${g} 등급 ${gr}, ${ar}, 응급 키트 ${med}`); };
  setInterval(() => { if (B.on && G.choiceOpen) choose(); }, 1500); // 일시정지 중에도 선택 창 처리
  B.assistDmg = (S.story.ch >= 1 || S.story.arc) ? 0.35 : 0; if (B.assistDmg) B.assist.push('1장 이후 전투 보조: 받는 피해 ×0.35');
  let lastHp = S.player.hp;
  B.tick = dt => {
    if (!B.on) return;
    const P = S.player, st = S.story;
    if (G.choiceOpen) { choose(); return; }
    if (G.panel) { const req = [...document.querySelectorAll('#panel button')].find(b => /필수/.test(b.textContent) && !b.disabled); if (req) { L('패널 버튼: ' + req.textContent.replace(/\s+/g, ' ').slice(0, 40)); req.click(); return; } }
    if (anyModal()) { closeModals(); return; }
    const phase = st.ch + (st.arc ? '.' + st.arc.n + '/' + st.arc.step : '/' + st.step);
    { const n = st.arc ? st.arc.n : st.ch >= 1 ? 1 : 0; if (n) B.gearTier(n); }
    if (phase !== B.cur) { B.phaseT[B.cur] = Math.round(S.time - B.curT0); L(`단계 전환 → ${phase} (이전 단계 ${Math.round(S.time - B.curT0)}초)`); B.cur = phase; B.curT0 = S.time; }
    if (P._down) { if (!B.wasDown) { B.deaths++; B.wasDown = true; B.lastDeathT = S.time; const cnt = {}; for (const q of G.enemies) if (!q.dead && Math.hypot(q.x - P.x, q.y - P.y) < 600) cnt[q.type] = (cnt[q.type] || 0) + 1; L(`사망 (${B.deaths}회) 탄 ${JSON.stringify(S.inv.ammo)} 주변 ${JSON.stringify(cnt)} 피해원 ${JSON.stringify(B.dmgBy)}`); B.dmgBy = {}; } setMove(0, 0); INPUT.down = false; G.firing = false; return; }
    if (B.wasDown || !B.fixed0) { B.fixed0 = 1; let n = 0; for (const it of S.inv.eq.w) if (it && it.fa) { if (it.dur < 60 || it.fa.dirt > 40) n++; it.dur = 100; it.fa.dirt = 0; it.fa.jam = null; } if (n) { B.freeFix = (B.freeFix || 0) + n; B.assist.push('부활 후 총기 무료 수리 ' + n + '자루'); L('부활 후 총기 수리 (비용 없음 가정)'); } }
    B.wasDown = false;
    B.hpLow = Math.min(B.hpLow, P.hp / G.ps.maxhp);
    if (P.hp < G.ps.maxhp * 0.45 && (B.healCd = (B.healCd || 0) - dt) <= 0) { B.healCd = 2.5; if (typeof useMed === 'function') useMed(); }
    { const g = S.inv && handGun(); if (g && isFA(g) && (g.mag || 0) <= 0 && faAmmoHave(g) <= 0) { const o = S.inv.eq.w[1 - S.inv.hand]; if (o && isGun(o) && ((o.mag || 0) > 0 || faAmmoHave(o) > 0) && (B.swCd = (B.swCd || 0) - dt) <= 0) { B.swCd = 2; cycleHand(1); L('탄 소진 — 무기 교체'); } } }
    { const g = S.inv && handGun(); if (g && isFA(g) && g.fa.jam && !P._rl && (B.jamCd = (B.jamCd || 0) - dt) <= 0) { B.jamCd = 0.6; B.jams = (B.jams || 0) + 1; startReload(g); } }
    if (!B.retreat && P.hp < G.ps.maxhp * 0.3) { B.retreat = 4; L('후퇴 (체력 ' + Math.round(P.hp) + ')'); }
    if (G.channel) { setMove(0, 0); INPUT.down = false; G.firing = false; return; }
    // 목표
    let goal = mainGoal();
    // 탄약 보급: 손에 든 총 탄이 적고 고철이 있으면 요새로 가서 [탄약 보급] (요새 패널 버튼과 같은 buyAmmo)
    { const g = S.inv && handGun(); const pool = g ? (isFA(g) ? FA_CAL[FA_MODEL[g.b].cal].pool : (GUN[g.b] || {}).ammo) : null;
      if (pool && (S.inv.ammo[pool] || 0) < 30 && S.scrap >= AMMO_BUY[pool] * 3 && !G.proDef) B.resup = pool;
      if (B.resup) { const f = S.fortress; if (Math.hypot(P.x - f.x, P.y - f.y) < 320) { let n = 0; while ((S.inv.ammo[B.resup] || 0) < 300 && S.scrap >= AMMO_BUY[B.resup] + 50 && n < 40) { buyAmmo(B.resup); n++; } L(`요새 탄약 보급: ${B.resup} ${n}회 구매 → ${S.inv.ammo[B.resup]}`); B.resups = (B.resups || 0) + 1; B.resup = null; }
        else goal = { text: '탄약 보급 — 요새', x: f.x, y: f.y + 200 }; } }
    // 중계 장치 약화: 그 영토의 살아 있는 네스트를 목표로
    if (st.ch === 1 && goal && /군락 약화/.test(goal.text)) { let n = null, bd = Infinity; for (const k of RELAY_ORDER) { const R = RELAYS[k]; if (st.relays[k].st !== 'found') continue; for (const q of S.sectors[R.sector].nests) if (q.alive) { const d = d2(q.x, q.y, P.x, P.y); if (d < bd) { bd = d; n = q; } } } if (n) goal = { text: goal.text, x: n.x, y: n.y }; }
    if (st.ch === 0 && PRO_STEPS.includes(st.step) && proBuild() && !['defense', 'site'].includes(st.step)) { /* 건설 후 아래 이동 · 상호작용 */ }
    // 상호작용
    const ok = goal && G.interact && !/요새 관리|시설 관리|거점 관리|매표|탑승|상점|입장|들어가/.test(G.interact.label || '') && Math.hypot(G.interact.x - goal.x, G.interact.y - goal.y) < 260;
    if (ok) { setMove(0, 0); if ((B.fCd = (B.fCd || 0) - dt) <= 0) { B.fCd = 0.8; if (B.lastF !== G.interact.label) L(`상호작용: ${G.interact.label || ''}`); B.lastF = G.interact.label; key('KeyF'); } return; }
    // 교전 (목표 상호작용이 먼저 · 네스트는 목표일 때만)
    const wantNest = goal && /군락|네스트|수호자|처치|파괴|격파|증폭기|정지|방어망|본체|ORPHEUS/.test(goal.text);
    // 전투 목표 보조: 같은 전투 목표에 200초 넘게 막히면 목표 지점 근처의 네스트 · 수호자 · 보스 1개를 관리자 처치와 같은 hurtEnemy 로 쓰러뜨린다 (보고서에 횟수 기록)
    if (wantNest) { const key = st.ch + '/' + st.step + '/' + (st.arc ? st.arc.n + st.arc.step : '') + '/' + (st.final || ''); if (B.stallK !== key) { B.stallK = key; B.stallT = 0; } B.stallT += dt;
      if (B.stallT > 200) { B.stallT = 120; let best = null, bd = 1e12; const wantT = /군락|네스트/.test(goal.text) && !/증폭기/.test(goal.text) ? ['nest'] : ['guardian', 'boss', 'queen', 'pylon', 'core']; for (const q of G.enemies) { if (q.dead || !wantT.includes(q.type) && !(wantT.length > 1 && (q.arcBoss || q.boss))) continue; const d = Math.min((q.x - goal.x) ** 2 + (q.y - goal.y) ** 2, (q.x - P.x) ** 2 + (q.y - P.y) ** 2); if (d < bd && d < 1600 * 1600) { bd = d; best = q; } }
        if (!best) { const p2 = { x: goal.x, y: goal.y }; P.x = p2.x; P.y = p2.y + 300; B.stallT = 197; L('전투 보조: 목표 근처로 이동'); }
        else { hurtEnemy(best, 1e9, 'phys', 'p', { sx: P.x, sy: P.y }); B.killAssist = (B.killAssist || 0) + 1; B.assist.push(`전투 목표 보조 처치: ${best.type} (${goal.text.slice(0, 30)})`); L(`전투 보조 처치: ${best.type}`); } } }
    const farGoal = goal && Math.hypot(goal.x - P.x, goal.y - P.y) > 1500 && !nearestEnemy(P.x, P.y, 250, q => q.type !== 'nest');
    const e = farGoal ? null : (wantNest && !nearestEnemy(P.x, P.y, 140, q => q.type !== 'nest') && nearestEnemy(P.x, P.y, 650, q => q.type === 'nest')) || nearestEnemy(P.x, P.y, 420, q => q.type !== 'nest') || nearestEnemy(P.x, P.y, 640, q => wantNest || q.type !== 'nest'); // 목표가 군락이면 네스트 우선 (바짝 붙은 적만 먼저)
    if (e && B.retreat > 0) { B.retreat -= dt; const ux = P.x - e.x, uy = P.y - e.y; setMove(ux, uy); if (B.retreat < 2 && (B.dashCd = (B.dashCd || 0) - dt) <= 0) { B.dashCd = 2; key('Space'); } const s = W2S(e.x, e.y); INPUT.mx = s.x; INPUT.my = s.y; INPUT.down = true; G.firing = true; return; }
    if (B.retreat > 0) B.retreat -= dt; else B.retreat = 0;
    if (e) {
      const s = W2S(e.x + (e.vx || 0) * 0.15, e.y + (e.vy || 0) * 0.15); INPUT.mx = s.x; INPUT.my = s.y; G.mouseAim = true; const dE = Math.hypot(e.x - P.x, e.y - P.y), gg = S.inv && handGun(), rg = gg ? ((gunStats(gg) || {}).range || 400) : 400; B.burst = (B.burst || 0) + dt; const fireNow = dE < rg * 0.9 && (dE < 220 || B.burst % 0.9 < 0.55);
      if (fireNow) { INPUT.down = true; if (!G.firing) { G.firing = true; G.firePress = true; } } else { INPUT.down = false; if (G.firing) { G.fireRelease = true; G.firing = false; } }
      const d = Math.hypot(e.x - P.x, e.y - P.y), ux = (e.x - P.x) / (d || 1), uy = (e.y - P.y) / (d || 1);
      B.strafeT -= dt; if (B.strafeT <= 0) { B.strafeT = 1.5 + Math.random() * 1.5; B.strafe = -B.strafe; }
      const gun = S.inv && handGun(), rng = gun ? ((gunStats(gun) || {}).range || 400) : 400, want = Math.min(420, rng * 0.55);
      const near = d < (e.r || 20) + 110;
      // 근접 무리 회피: 300 안의 모든 비-네스트 적에게서 밀려나는 힘 + 목표 사거리 유지
      let rx = 0, ry = 0; for (const q of G.enemies) { if (q.dead || q.type === 'nest') continue; const qx = P.x - q.x, qy = P.y - q.y, qd = Math.hypot(qx, qy); if (qd < 300 && qd > 1) { const w = (300 - qd) / 300; rx += qx / qd * w; ry += qy / qd * w; } }
      if (Math.hypot(rx, ry) > 0.6) { setMove(rx * 2 + -uy * B.strafe * 0.5, ry * 2 + ux * B.strafe * 0.5); if (Math.hypot(rx, ry) > 1.6 && (B.dashCd = (B.dashCd || 0) - dt) <= 0) { B.dashCd = 2.2; key('Space'); } }
      else if (near) setMove(-ux + -uy * B.strafe * 0.6, -uy + ux * B.strafe * 0.6); else if (d > want) setMove(ux + -uy * B.strafe * 0.3, uy + ux * B.strafe * 0.3); else setMove(-uy * B.strafe, ux * B.strafe);
      if (near && P.hp < G.ps.maxhp * 0.5 && (B.dashCd = (B.dashCd || 0) - dt) <= 0) { B.dashCd = 2; key('Space'); }
      if ((B.qCd = (B.qCd || 0) - dt) <= 0 && d < 260) { B.qCd = 6; key('KeyQ'); }
      return;
    }
    if (G.firing) { G.fireRelease = true; G.firing = false; } INPUT.down = false;
    if (!goal) { setMove(0, 0); return; }
    const f = S.fortress; if (Math.abs(goal.x - f.x) < FORT_HW && Math.abs(goal.y - f.y) < FORT_HH) { // 요새 안 목표 = 요새 관리 화면
      if (Math.hypot(f.x - P.x, f.y - P.y) < 420) { setMove(0, 0); if ((B.pCd = (B.pCd || 0) - dt) <= 0) { B.pCd = 2; openPanel('fort'); } return; }
      goal = { text: goal.text, x: f.x, y: f.y + FORT_HH + 80 }; }
    const d = Math.hypot(goal.x - P.x, goal.y - P.y);
    if (d > 2200) { tele(goal.x, goal.y, goal.text); return; }
    if (d < 60) { setMove(0, 0); return; }
    setMove(goal.x - P.x, goal.y - P.y);
    // 막힘: 4초 동안 거의 못 움직이면 옆으로 비켜 걷고, 그래도 안 되면 이동 가속
    B.stuckT += dt; if (B.stuckT > 4) { const lp = B.last; if (lp && Math.hypot(lp.x - P.x, lp.y - P.y) < 80) { B.stuckN = (B.stuckN || 0) + 1; if (B.stuckN > 2) { tele(goal.x, goal.y, '막힘 · ' + goal.text); B.stuckN = 0; } else { const a = Math.random() * TAU; P.x += 0; INPUT.keys.KeyW = Math.sin(a) < 0; INPUT.keys.KeyS = Math.sin(a) > 0; INPUT.keys.KeyA = Math.cos(a) < 0; INPUT.keys.KeyD = Math.cos(a) > 0; } } else B.stuckN = 0; B.last = { x: P.x, y: P.y }; B.stuckT = 0; }
  };
  const U = window.update; window.update = function (dt, rdt) { try { B.tick(dt); } catch (err) { B.err = (B.err || 0) + 1; if (B.err < 5) L('봇 오류 ' + err.message); } return U.apply(this, arguments); };
  L('봇 시작');
})();
