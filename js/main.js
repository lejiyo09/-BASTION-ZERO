'use strict';
// ============================================================
// 메인 — 초기화, 입력, 게임 루프, 렌더링
// ============================================================
const cv = $('game'), ctx = cv.getContext('2d');
let DPR = 1, VW = 0, VH = 0;
function resize() {
  DPR = Math.min(2, window.devicePixelRatio || 1);
  VW = cv.clientWidth; VH = cv.clientHeight;
  cv.width = Math.round(VW * DPR); cv.height = Math.round(VH * DPR);
  G.zBase = clamp(Math.min(VW / 1200, VH / 760), 0.55, 1.4);
}
window.addEventListener('resize', resize);

function viewRect() {
  const z = G.cam.z;
  return { x0: G.cam.x - VW / 2 / z, y0: G.cam.y - VH / 2 / z, x1: G.cam.x + VW / 2 / z, y1: G.cam.y + VH / 2 / z };
}
function screenToWorld(sx, sy) { return { x: G.cam.x + (sx - VW / 2) / G.cam.z, y: G.cam.y + (sy - VH / 2) / G.cam.z }; }

// ---------- 입력 ----------
const anyModal = () => G.shopOpen || G.mapOpen || G.researchOpen || G.pauseOpen || G.journalOpen || G.colonyOpen || G.choiceOpen || G.cine || G.talk || $('help').classList.contains('show');
window.addEventListener('keydown', e => {
  SFX.init();
  if (e.code === 'Tab') e.preventDefault();
  if (e.target && (e.target.tagName === 'SELECT' || e.target.tagName === 'INPUT')) return;
  if (G.keyWait) { e.preventDefault(); keyCapture(e.code); return; }
  INPUT.keys[e.code] = true;
  if (!S || G.title) return;
  if (cineKey(e)) return;
  if (G.choiceOpen) return;
  if (G.wheel) { if (e.code === 'Escape') return closeWheel(false); const n = +e.key; if (n >= 1 && n <= WHEEL.length) return closeWheel(true, n - 1); return; }
  if (e.code === 'Escape') {
    if (G.cab && !G.panel && !G.invOpen && !G.armOpen && !G.craftOpen && !G.mapOpen) return cabLeave();
    if (G.cctvOpen) return closeCctv();
    if (G.armOpen) return closeArmory();
    if ($('help').classList.contains('show')) return toggleHelp(false);
    if (G.craftOpen) return closeCraft();
    if (G.invOpen) return closeInv();
    if (G.mapOpen) return closeMap();
    if (G.journalOpen) return closeJournal();
    if (G.colonyOpen) return closeColony();
    if (G.researchOpen) return closeResearch();
    if (G.shopOpen) return closeShop();
    if (G.build) { G.build = null; return; }
    if (G.basePlace) { G.basePlace = false; return; }
    if (G.beaconPlace) { G.beaconPlace = null; return; }
    if (G.vehAim) { G.vehAim = null; return; }
    if (G.panel) return closePanel();
    return G.pauseOpen ? closePause() : openPause();
  }
  if (G.pauseOpen) return;
  if (keyMatch('inv', e.code)) { e.preventDefault(); if (!e.repeat) { if (G.craftOpen) closeCraft(); if (G.armOpen) closeArmory(); toggleInv(); } return; }
  if (keyMatch('armory', e.code)) { if (!e.repeat) { G.armOpen ? closeArmory() : openArmory(); } return; }
  if (e.code === 'KeyM' || (e.code === 'Tab' && KEYMAP.inv !== 'Tab')) { if (G.journalOpen) closeJournal(); if (G.colonyOpen) closeColony(); G.mapOpen ? closeMap() : openMap(); return; }
  if (e.code === 'KeyJ') { if (G.mapOpen) closeMap(); if (G.colonyOpen) closeColony(); G.journalOpen ? closeJournal() : openJournal(); return; }
  if (e.code === 'KeyC') { if (G.mapOpen) closeMap(); if (G.journalOpen) closeJournal(); G.colonyOpen ? closeColony() : openColony(); return; }
  if (e.code === 'KeyT') { if (G.mapOpen) closeMap(); if (G.journalOpen) closeJournal(); if (G.colonyOpen) closeColony(); G.researchOpen ? closeResearch() : openResearch(); return; }
  if (e.code === 'KeyP') { cycleProd(); return; }
  if (e.code === 'KeyG') { if (!e.repeat) openWheel(); return; }
  if (e.code === 'KeyH') { toggleHelp(!$('help').classList.contains('show')); return; }
  if (anyModal()) return;
  if (G.vehAim && /^Digit[1-4]$/.test(e.code)) { vehAimPick(vehKinds()[+e.code[5] - 1]); return; }
  if (keyMatch('reload', e.code) && !G.build && !e.repeat) { reloadHand(); return; }
  if (keyMatch('med', e.code) && !e.repeat) { useMed(); return; }
  if (keyMatch('thr', e.code) && !e.repeat) { throwItem(); return; }
  if (keyMatch('fmode', e.code) && !e.repeat) { faCycleMode(); return; }
  if (e.code === 'Space') { e.preventDefault(); doDash(); }
  if (e.code === 'Enter' && !e.repeat) { civSkip(); return; }
  if (e.code === 'KeyQ') doNova();
  if (e.code === 'KeyR') doUltimate();
  if (e.code === 'KeyE') { const w = screenToWorld(INPUT.mx, INPUT.my); placeBeacon(G.mouseAim ? w.x : S.player.x, G.mouseAim ? w.y : S.player.y); }
  if (e.code === 'KeyF') { if (G.panel) closePanel(); else if (G.interact && !G.channel) G.interact.act(); }
  if (e.code === 'KeyB') doRecall();
  if (e.code === 'KeyV') skipRadio();
  if (e.code === 'KeyK') { if (G.dive) diveEmergency(); else if (!e.repeat) vehToggle(e.shiftKey); }
  if (e.code === 'KeyL') { if (G.dive) diveSonarPing(); else if (G.drive) vehAbility(); }
  if (e.code === 'KeyX') { G.build = null; closePanel(); }
  if (e.code === 'KeyZ') cycleWall();
  if (e.code === 'KeyU') selectBuild('gate');
  if (e.code === 'KeyN') { if (G.dive) diveBuildOut(); else startBasePlace(); }
  if (e.code === 'KeyO') cycleAdv();
  if (BUILD_KEYS[e.code]) selectBuild(BUILD_KEYS[e.code]);
});
window.addEventListener('keyup', e => { INPUT.keys[e.code] = false; if (e.code === 'KeyG' && G.wheel) closeWheel(true); });
window.addEventListener('blur', () => { INPUT.keys = {}; INPUT.down = false; G.firing = false; if (G.build) G.build.drag = null; if (G.wheel) closeWheel(false); });
// 좌표는 캔버스 CSS 픽셀 기준(확대/DPR 과 무관하게 실제 포인터와 일치)
function evPos(e) { const r = cv.getBoundingClientRect(); INPUT.mx = (e.clientX - r.left) * (VW / r.width); INPUT.my = (e.clientY - r.top) * (VH / r.height); }
cv.addEventListener('mousemove', e => { evPos(e); G.mouseAim = true; });
cv.addEventListener('contextmenu', e => e.preventDefault());
// 휠: 총기 2정이면 손 무기 전환 (Ctrl+휠 또는 전환할 총이 없으면 확대/축소)
cv.addEventListener('wheel', e => {
  e.preventDefault();
  if (G.vehAim && !e.ctrlKey) { if ((G._whT || 0) < performance.now()) { G._whT = performance.now() + 250; vehAimCycle(e.deltaY > 0 ? 1 : -1); } return; }
  const I = S && S.inv, two = I && isGun(I.eq.w[0]) && isGun(I.eq.w[1]);
  if (!e.ctrlKey && two && !G.build && !G.title) { if ((G._whT || 0) < performance.now()) { G._whT = performance.now() + 250; cycleHand(e.deltaY > 0 ? 1 : -1); } return; }
  G.zoomMul = clamp((G.zoomMul || 1) * (e.deltaY > 0 ? 0.9 : 1.1), 0.5, 1.5);
}, { passive: false });
cv.addEventListener('mousedown', e => {
  SFX.init(); evPos(e);
  if (!S || G.title || anyModal()) return;
  if (G.wheel) { e.preventDefault(); closeWheel(e.button !== 2); return; }
  if (e.button === 1) { e.preventDefault(); openWheel(); return; }
  const w = screenToWorld(INPUT.mx, INPUT.my);
  if (e.button === 2) { if (G.build) G.build = null; else if (G.basePlace) G.basePlace = false; else if (G.beaconPlace) G.beaconPlace = null; else if (G.vehAim) G.vehAim = null; else if (!G.dg && !G.ib && !G.up && (beaconRight(w) || tcmdRight(w))) { } else placeBeacon(w.x, w.y); return; }
  if (e.button !== 0) return;
  if (G.basePlace) { placeBase(w.x, w.y); return; }
  if (G.beaconPlace) { placeBaseBeacon(w.x, w.y); return; }
  if (G.vehAim) { vehDropAt(w.x, w.y); return; }
  INPUT.down = true;
  if (G.build) {
    if (STRUCTS[G.build.k].grid) { G.build.drag = [cellX(w.x), cellY(w.y)]; return; }
    tryPlace(w.x, w.y); return;
  }
  const P = S.player;
  G.mouseAim = true;
  // 입력 우선순위: 포탑 · 시설 선택이 사격보다 먼저
  if (!G.dg && !G.ib && !G.up && !P._down) { const bcx = beaconAt(w.x, w.y); if (bcx) { openPanel('beacon', bcx.beaconId); return; } if (tcmdClick(w)) return; }
  // 손에 든 총이 있고 교전 중이면 클릭은 사격 우선 (시설 관리는 [F])
  const gun = S.inv ? !!handGun() : P.weapons.some(x => WEAPONS[x.id].aim === 'manual');
  if (gun && !P._down && nearestEnemy(P.x, P.y, 560)) { if (G.panel) closePanel(); G.firing = true; G.firePress = true; return; }
  for (const s of G.sGrid.query(w.x, w.y, 60, G.tmp2)) if (d2(w.x, w.y, s.x, s.y) < (STRUCTS[s.type].r + 6) ** 2) { if (d2(s.x, s.y, P.x, P.y) < 450 * 450) openPanel('struct', s); else notify('시설에 더 가까이 가야 한다.', 'warn'); return; }
  const f = S.fortress; if (Math.abs(w.x - f.x) < FORT_HW && Math.abs(w.y - f.y) < FORT_HH && d2(f.x, f.y, P.x, P.y) < 500 * 500) { openPanel('fort'); return; }
  if (G.panel) closePanel();
  if (gun && !P._down) { G.firing = true; G.firePress = true; }
});
window.addEventListener('mouseup', e => {
  if (e.button === 1 && G.wheel) { evPos(e); closeWheel(true); return; }
  if (e.button !== 0) return;
  INPUT.down = false; if (G.firing) G.fireRelease = true; G.firing = false;
  if (S && G.build && G.build.drag) { evPos(e); placeWalls(); if (!INPUT.keys.ShiftLeft && !INPUT.keys.ShiftRight) { /* 방벽은 계속 설치 모드 유지 */ } }
});
function doRecall() {
  const P = S.player;
  if (P._down || G.channel) return;
  if (G.ride || G.carrierRide) return notify('탑승 중에는 귀환할 수 없다.', 'warn');
  if (G.dive) return notify('잠수 중에는 귀환 신호를 쓸 수 없다 — [K] 비상 귀환 장치를 쓰자.', 'warn');
  if (G.dg) { notify('지하에서는 귀환 신호가 닿지 않는다 — 입구 포털을 이용하라.', 'warn'); return; }
  if (S.recallT > 0) { notify(`귀환 신호 재충전 중 (${Math.ceil(S.recallT)}초)`, 'warn'); return; }
  startChannel(3, '귀환 신호 송신 중… (이동하면 취소)', () => { S.recallT = RS('recall2') ? 45 : 90; travelTo(safeNodes()[0]); });
}

// ---------- 시작 ----------
function startGame(fromSave, weapon) {
  if (!fromSave) newWorld(weapon);
  G.scnW = []; G.ecT = 0; G.enemies = []; G.projs = []; G.pickups = []; G.fx = []; G.bolts = []; G.texts = []; G.patches = []; G.clouds = []; G.tele = []; G.mines = []; G.events = []; G.radio = []; G.radioCur = null;
  G.zones = []; G.thrown = []; G.lures = []; G.tethers = []; G.wrt = {}; G.invOpen = false; G.craftOpen = false;
  if (S.ground) { for (const q of S.ground) G.pickups.push({ k: 'item', item: q.item, x: q.x, y: q.y, v: 0, t: 0, vx: 0, vy: 0, own: q.own ? 1 : 0 }); S.ground = []; }
  G.dg = null; G.dgStash = null; G.dgBoss = null; G.dgExitReq = null; G.shopOpen = false; G.ib = null; G.ibBoss = null; G.ibExitReq = null; G.up = null; G.upExitReq = null;
  G.raid = null; G.boss = null; G.guardian = null; G.queen = null; G.qSpot = null; G.basePlace = false; G.beaconPlace = null; G.core = null; G.coreSpawned = false; G.tutSpawned = false; G.beacon = null; G.build = null; G.timeScale = 1;
  timers.length = 0;
  refreshStats();
  // 이전 버전 호환/보정
  S.player.hp = Math.max(1, Math.min(S.player.hp, G.ps.maxhp)); S.player._down = 0;
  genTerrain();
  fogLoad(); revealCircle(S.player.x, S.player.y, 650);
  if (!S.fog) for (const s of S.sectors) if (s.seen) revealCircle(sectorCenter(S.sectors.indexOf(s)).x, sectorCenter(S.sectors.indexOf(s)).y, 900);
  rebuildNav(); G.eGrid.clear(); G.sGrid.clear(); for (const s2 of S.structs) G.sGrid.add(s2);
  computePower();
  buildFortressSprite(S.fortress.up);
  spawnAllNests();
  if (fromSave) upResume(); else if (S.up) S.up.cur = null; // 지하에서 저장했다면 같은 터널 · 같은 지점으로
  G.barKnown = null; buildHud();
  if (!fromSave) { radio('lumen', '…'); G.pendingRadio = [['cmd', '(요새가 조용하다. 동력이 끊겨 있다. 왼쪽 해치에 동력실이 있다.)']]; }
  if (S._migrated) { delete S._migrated; }
  G.cam.x = S.player.x; G.cam.y = S.player.y;
  G.title = false; G.paused = false;
  $('title').classList.remove('show'); $('hud').classList.add('show');
  if (S.help) { toggleHelp(true); S.help = false; }
  if (fromSave) notify('저장된 세계를 불러왔다. 세계의 상태가 그대로 유지된다.', 'good');
  $('radio').classList.remove('show'); if (fromSave) mainCatchUp(); else mainSt().v = 1;
  saveGame(true);
}
function showTitle() {
  G.title = true; G.paused = true;
  $('title').classList.add('show'); $('hud').classList.remove('show');
  $('contbtn').style.display = hasSave() ? '' : 'none';
  $('tmain').style.display = '';
  if (hasSave()) {
    try { const d = JSON.parse(localStorage.getItem(SAVE_KEY)); $('contbtn').innerHTML = `세계 이어하기<small>${d.growthV ? `연구 ${Object.keys((d.research && d.research.done) || {}).length}개` : `레벨 ${d.player.lv || 1} 기록 → 연구소로 이관 예정`} · 영토 ${(Array.isArray(d.sectors) ? d.sectors : Object.values(d.sectors || {})).filter(s => s && s.owner === 'player').length} · ${Math.floor(d.time / 60)}분${d.v === 1 ? ' · 확장 세계로 변환됨' : ''}</small>`; } catch (e) { }
  }
}
// 새 게임: 시작 무기 선택 없음 — 증기 산탄총 고정 지급 (나머지 총은 건물 수색·제작으로)
function newGameStart() {
  // 저장된 세계가 있으면 두 번 눌러야 새로 시작 (실수로 기존 세계를 지우지 않게)
  if (hasSave() && !(G._newArm && performance.now() - G._newArm < 4000)) { G._newArm = performance.now(); $('newbtn').textContent = '정말 새로 시작? (기존 세계 삭제) — 한 번 더'; setTimeout(() => { if ($('newbtn')) $('newbtn').textContent = '새 개척 시작'; }, 4000); return; }
  G._newArm = 0; $('newbtn').textContent = '새 개척 시작';
  if (hasSave()) deleteSave(); startGame(false, 'scatter'); mainPlay('open');
}

// ---------- 업데이트 ----------
function update(dt, rdt) {
  G.t += dt; S.time += dt;
  const P = S.player;
  if (!G.dg && !G.ib && !G.up && !G.ride && !G.carrierRide && !(G.dive && G.dive.mode === 'sub')) { navCheckWindow(); owTick(dt); }
  if (G.navDirty) rebuildNav();
  G.eGrid.clear(); for (const e of G.enemies) if (!e.dead) G.eGrid.add(e);
  G.sGrid.clear(); if (!G.dg) for (const s of S.structs) G.sGrid.add(s);
  const dg = !!G.dg; // 던전 안: 지상 세계(요새·시설·생산·습격·이야기·세계 시간)는 멈춘다
  if (!dg) updateFortress(dt);
  if (!dg) { civUpdate(dt); bastionUpdate(dt); deepUpdate(dt); }
  updatePlayer(dt);
  if (!dg) { updateFog(dt); updateStructs(dt); streamNests(dt); }
  updateEnemies(dt);
  updateColony(dt);
  if (!dg) updateIndustry(dt);
  updateCommand(dt);
  updateProjs(dt);
  updatePickups(dt);
  updateTimers(dt);
  updateFx(dt);
  updateChannel(dt);
  if (G.ib) updateInterior(dt);
  if (G.up) updateUnderpass(dt);
  S.recallT = Math.max(0, S.recallT - dt);
  if (G.beacon) { G.beacon.t += dt; if (G.beacon.jamT > 0) G.beacon.jamT -= dt; if (hasTrait('beaconpulse')) { G.beacon.pulse -= dt; if (G.beacon.pulse <= 0) { G.beacon.pulse = 2; const el = mainElem(), r = G.ps.beaconR * 0.7; addFx('ring', G.beacon.x, G.beacon.y, r, ELEM[el].color); queryEnemies(G.beacon.x, G.beacon.y, r, G.tmp2).slice().forEach(e => { if (!e.dead && d2(e.x, e.y, G.beacon.x, G.beacon.y) < r * r) hurtEnemy(e, 25 + P.lv * 2, el, 'p', { sx: G.beacon.x, sy: G.beacon.y }); }); } } }
  if (!dg) {
    updateRaids(dt); updateOffensive(dt);
    updateBossSpawn(); checkBossLeash(); updateQueenSpawn(); updateRecruits(dt); if (S.bases) updateBaseBeacons(dt);
    updateStory(dt);
    updateMerchant(dt); updateDungeonWorld(dt); updateWorldEvents(dt); updateLinks(dt);
    G.simT += dt; if (G.simT >= 5) { G.simT = 0; worldTick(); updateLootBags(); }
  } else { updateRadio(dt); if (G.dg) updateDungeon(dt); }
  if (G.dgExitReq) exitDungeon(G.dgExitReq);
  if (G.ibExitReq) { G.ibExitReq = null; leaveBuilding(true); }
  if (G.upExitReq && G.up) { const w = G.upExitReq; G.upExitReq = null; upLeave(G.up.from, w); }
  cabTick(dt); cabGameTick(rdt || dt);
  G.interact = findInteract();
}

// ---------- 렌더 ----------
const HEAD = {
  cannon: { s: 'h_cannon', px: 22, py: 20, rot: true }, mortar: { s: 'h_mortar', px: 22, py: 24, rot: true }, flame: { s: 'h_flame', px: 20, py: 20, rot: true },
  tesla: { s: 'tesla', px: 28, py: 46 }, frost: { s: 'frost', px: 28, py: 38 }, gen: { s: 'gen', px: 30, py: 30 }, wall: { s: 'wall', px: 25, py: 25, nobase: true },
  sniper: { s: 'h_sniper', px: 24, py: 18, rot: true }, flak: { s: 'h_flak', px: 24, py: 25, rot: true }, mine: { s: 'mineLayer', px: 30, py: 30 },
  decoy: { s: 'decoy', px: 28, py: 50 }, shield: { s: 'shieldGen', px: 30, py: 44 }, repair: { s: 'repairBay', px: 32, py: 32 },
  refinery: { s: 'p_refinery', nobase: true }, extractor: { s: 'p_extractor', nobase: true }, vat: { s: 'p_vat', nobase: true }, lab: { s: 'p_lab', nobase: true },
};
const SUP = { gen: 1, frost: 1, shield: 1, repair: 1, mine: 1, decoy: 1 };
function drawWall(c, s) {
  const d = STRUCTS[s.type];
  if (s.wreck) { c.globalAlpha = 0.7; spr(c, SPR.cracks[1], s.x, s.y); c.fillStyle = 'rgba(40,34,30,0.8)'; c.fillRect(s.x - 14, s.y - 10, 28, 20); c.globalAlpha = 1; return; }
  spr(c, SPR.walls[s.type][wallMask(s)], s.x, s.y);
  const f = s.hp / structMaxHp(s);
  if (f < 0.66) spr(c, SPR.cracks[f < 0.33 ? 1 : 0], s.x, s.y);
  if (s.mod === 'spikes') { c.fillStyle = '#d9d2c4'; for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; c.beginPath(); c.moveTo(s.x + Math.cos(a - 0.2) * 16, s.y + Math.sin(a - 0.2) * 16); c.lineTo(s.x + Math.cos(a) * 27, s.y + Math.sin(a) * 27); c.lineTo(s.x + Math.cos(a + 0.2) * 16, s.y + Math.sin(a + 0.2) * 16); c.fill(); } }
  if (s.mod === 'reinforce' || s.mod === 'bulwark') { c.strokeStyle = '#c8913a'; c.lineWidth = 2; c.strokeRect(s.x - 11, s.y - 11, 22, 22); }
  if (s.type === 'wallE' && s._pw) { c.globalCompositeOperation = 'lighter'; glow(c, s.x, s.y, 14 + Math.sin(G.t * 10 + s.id) * 3, 'rgba(127,224,255,0.5)'); c.globalCompositeOperation = 'source-over'; }
  if (s.type === 'gate') { const P = S.player, open = d2(P.x, P.y, s.x, s.y) < 70 * 70; if (open) { c.fillStyle = 'rgba(255,211,106,0.35)'; c.fillRect(s.x - 10, s.y - 10, 20, 20); } }
  drawWallFx(c, s);
  for (let i = 0; i < s.lv - 1; i++) { c.fillStyle = '#ffd36a'; c.fillRect(s.x - 6 + i * 8, s.y + 12, 5, 3); }
  if (s._hit > 0) { c.fillStyle = 'rgba(255,80,60,0.35)'; c.fillRect(s.x - 25, s.y - 25, 50, 50); }
  if (s.temp) drawTempRing(c, s);
}
function drawProdState(c, s) {
  if (s.wreck) return;
  if (s._work) {
    c.globalCompositeOperation = 'lighter';
    const col = s.type === 'refinery' ? 'rgba(255,140,40,0.45)' : s.type === 'extractor' ? 'rgba(194,122,255,0.45)' : s.type === 'vat' ? 'rgba(155,225,93,0.4)' : 'rgba(127,224,255,0.45)';
    glow(c, s.x, s.y - 4, 20 + Math.sin(G.t * 4 + s.id) * 4, col); c.globalCompositeOperation = 'source-over';
    if (s.type === 'refinery' && Math.random() < 0.05) addFx('smoke', s.x + 12, s.y - 30, 7, 'rgba(110,100,90,0.45)');
    if (s.type === 'vat') { const R = STRUCTS.vat.range * (s.mod === 'wide' ? 1.5 : 1) * (1 + 0.15 * (s.lv - 1)); c.strokeStyle = 'rgba(155,225,93,0.15)'; c.lineWidth = 2; c.setLineDash([6, 10]); c.beginPath(); c.arc(s.x, s.y, R, 0, TAU); c.stroke(); c.setLineDash([]); }
    const prog = s._prog >= 0 ? s._prog : s.type === 'refinery' ? (s.pt || 0) / 12 : s.type === 'extractor' ? (s.pt || 0) / 20 : s.type === 'vat' && s.mod === 'cult' ? (s.pt || 0) / 30 : s.type === 'lab' && S.research.cur ? S.research.prog / resDef(S.research.cur).rp : -1;
    if (prog >= 0) { c.strokeStyle = 'rgba(0,0,0,0.6)'; c.lineWidth = 4; c.beginPath(); c.arc(s.x, s.y, 27, 0, TAU); c.stroke(); c.strokeStyle = '#ffd36a'; c.lineWidth = 2.5; c.beginPath(); c.arc(s.x, s.y, 27, -Math.PI / 2, -Math.PI / 2 + TAU * clamp(prog, 0, 1)); c.stroke(); }
  } else if (!s._pw || s.off) { c.fillStyle = s.off ? '#aaa' : '#ff6a50'; c.font = 'bold 11px "Noto Sans KR",sans-serif'; c.textAlign = 'center'; c.fillText(s.off ? '정지' : '동력 없음', s.x, s.y + 38); }
}
function drawTempRing(c, s) { c.strokeStyle = 'rgba(255,211,106,0.8)'; c.lineWidth = 2; c.beginPath(); c.arc(s.x, s.y, 30, -Math.PI / 2, -Math.PI / 2 + TAU * s.tempT / TEMP_LIFE); c.stroke(); }
function spr(c, s, x, y, rot, sc, px, py) {
  if (s.at) return artSpr(c, s, x, y, rot, sc); // 구운 그림
  sc = sc || 1;
  const img = (G.cam.z * DPR * sc <= 1.3 && s.lo) ? s.lo : s;
  if (!rot) { c.drawImage(img, x - (px ?? s.w / 2) * sc, y - (py ?? s.h / 2) * sc, s.w * sc, s.h * sc); return; }
  const co = Math.cos(rot), si = Math.sin(rot), m = c.getTransform();
  c.transform(co, si, -si, co, x, y); c.drawImage(img, -(px ?? s.w / 2) * sc, -(py ?? s.h / 2) * sc, s.w * sc, s.h * sc); c.setTransform(m);
}
function hpBar(c, x, y, w, frac, col) {
  c.fillStyle = 'rgba(0,0,0,0.7)'; c.fillRect(x - w / 2 - 1, y - 1, w + 2, 6);
  c.fillStyle = col; c.fillRect(x - w / 2, y, w * clamp(frac, 0, 1), 4);
}
function drawStruct(c, s) {
  if (STRUCTS[s.type].grid) return drawWall(c, s);
  const h = HEAD[s.type];
  if (s.wreck) { spr(c, SPR.wreck, s.x, s.y); if (Math.random() < 0.03) G.fx.push({ k: 'smoke', x: s.x, y: s.y, vx: 0, vy: -20, t: 1.2, t0: 1.2, r: 8, col: 'rgba(50,45,40,0.5)' }); return; }
  if (!h.nobase && s.home !== 'f') spr(c, SUP[s.type] ? SPR.baseSup : SPR.base, s.x, s.y);
  if (s.home === 'f' && h.rot) { c.fillStyle = '#2a2d30'; c.beginPath(); c.arc(s.x, s.y, 16, 0, TAU); c.fill(); }
  spr(c, SPR[h.s], s.x, s.y, h.rot ? (s._aim ?? -Math.PI / 2) : 0, s.home === 'f' && !h.rot ? 0.85 : 1, h.px, h.py);
  // 발광
  c.globalCompositeOperation = 'lighter';
  if (s.type === 'tesla') { const r = 14 + Math.sin(G.t * 9 + s.id) * 3; glow(c, s.x, s.y - 32, r, 'rgba(120,220,255,0.55)'); }
  if (s.type === 'gen') { const r = 22 + Math.sin(G.t * 4 + s.id) * 3; glow(c, s.x, s.y + 6, r, 'rgba(255,140,40,0.45)'); }
  if (s.type === 'frost' && s._pulse > 0) { c.strokeStyle = `rgba(180,240,255,${s._pulse})`; c.lineWidth = 3; c.beginPath(); c.arc(s.x, s.y, STRUCTS.frost.range * (1 - s._pulse * 1.5 + 0.6), 0, TAU); c.stroke(); }
  if (s.type === 'shield' && s._sp > 1) { const r = STRUCTS.shield.range + (s.lv - 1) * 20, a = 0.05 + (s._sh > 0 ? 0.15 : 0) + 0.05 * s._sp / (s._cap || 1); c.fillStyle = `rgba(120,170,255,${a})`; c.beginPath(); c.arc(s.x, s.y, r, 0, TAU); c.fill(); c.strokeStyle = `rgba(160,200,255,${a * 3})`; c.lineWidth = 2; c.stroke(); }
  if (s.type === 'repair' && s._dr) for (const dr of s._dr) { spr(c, SPR.drone, dr.x, dr.y, G.t * 6); if (dr.work && dr.tg) { c.strokeStyle = 'rgba(140,255,160,0.7)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(dr.x, dr.y); c.lineTo(dr.tg.x + rand(-6, 6), dr.tg.y - 10 + rand(-6, 6)); c.stroke(); } }
  if (s._pw && s.type !== 'gen' && s.type !== 'wall') { c.fillStyle = s._pw === 2 ? 'rgba(120,230,255,0.9)' : 'rgba(120,200,255,0.6)'; c.beginPath(); c.arc(s.x + 16, s.y + 16, 3, 0, TAU); c.fill(); }
  if (G.beacon && beaconLink(s) && s.type !== 'wall' && s.type !== 'gen') { c.fillStyle = ELEM[mainElem()].color; c.globalAlpha = 0.8; c.beginPath(); c.arc(s.x - 16, s.y + 16, 3, 0, TAU); c.fill(); c.globalAlpha = 1; }
  c.globalCompositeOperation = 'source-over';
  if (s._hit > 0) { c.fillStyle = 'rgba(255,80,60,0.35)'; c.beginPath(); c.arc(s.x, s.y, STRUCTS[s.type].r, 0, TAU); c.fill(); }
  for (let i = 0; i < s.lv - 1; i++) { c.fillStyle = '#ffd36a'; c.fillRect(s.x - 6 + i * 8, s.y + 22, 5, 3); }
  const mh = structMaxHp(s); if (s.hp < mh - 1) hpBar(c, s.x, s.y - 30, 34, s.hp / mh, s.hp / mh > 0.4 ? '#7cd67c' : '#e05a3a');
  if (STRUCTS[s.type].cat === 'prod') drawProdState(c, s);
  if (s.temp) drawTempRing(c, s);
  if (s.offline) { c.fillStyle = 'rgba(0,0,0,0.45)'; c.beginPath(); c.arc(s.x, s.y, 16, 0, TAU); c.fill(); }
  if (STRUCTS[s.type].adv || s.tm || s._starve) drawAdvStruct(c, s);
}
const glowSpr = {};
function glow(c, x, y, r, col) {
  const m = col.match(/rgba?\(([^,]+),([^,]+),([^,)]+)(?:,([^)]+))?\)/);
  if (!m) return;
  const key = m[1].trim() + ',' + m[2].trim() + ',' + m[3].trim(), a = m[4] === undefined ? 1 : parseFloat(m[4]);
  if (!(a > 0) || r <= 0) return;
  let sp = glowSpr[key];
  if (!sp) { sp = document.createElement('canvas'); sp.width = sp.height = 64; const g = sp.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, `rgba(${key},1)`); gr.addColorStop(1, `rgba(${key},0)`); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); glowSpr[key] = sp; }
  const pa = c.globalAlpha; c.globalAlpha = pa * Math.min(1, a); c.drawImage(sp, x - r, y - r, r * 2, r * 2); c.globalAlpha = pa;
}
function rgGlow(c, x, y, r, col) { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)'); return g; }

function drawEnemy(c, e) {
  const t = e.type;
  if (e.deepK) { drawDeepFoe(c, e); return; }
  if (t === 'queen') { drawQueen(c, e); return; }
  if (e.under) { c.fillStyle = 'rgba(90,70,50,0.8)'; c.beginPath(); c.ellipse(e.x, e.y, 14, 9, e.face, 0, TAU); c.fill(); c.fillStyle = 'rgba(160,130,90,0.6)'; c.beginPath(); c.ellipse(e.x - 3, e.y - 3, 7, 4, e.face, 0, TAU); c.fill(); return; }
  const sc = (e.elite ? 1.35 : 1) * (e.dsc || 1);
  if (e.warden && G.dg && e.dsc) drawDgBossFx(c, e);
  if (e.elite) { c.strokeStyle = `rgba(255,210,90,${0.5 + Math.sin(G.t * 6) * 0.3})`; c.lineWidth = 3; c.beginPath(); c.arc(e.x, e.y, e.r + 6, 0, TAU); c.stroke(); }
  if (t === 'guardian' && e.arc) { drawArcBoss(c, e); drawBossParts(c, e); return; }
  if ((e.arcDrone || e.arcClone) && !e.deepK) { drawArcMinion(c, e); return; }
  if (t === 'guardian') { const gn = e.arcG || (e.gk ? RELAYS[e.gk].guardian : 'iron'), gs = artGet('g_' + gn, artGait(e, 46)) || SPR.guard[gn]; artShadow(c, e.x + 6, e.y + 10, 62, 54); spr(c, gs, e.x, e.y, e.face); if (e.flash > 0) { c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.4; spr(c, gs, e.x, e.y, e.face); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; } drawBossParts(c, e); return; }
  if (t === 'pylon') { spr(c, SPR.pylon, e.x, e.y - 40); c.globalCompositeOperation = 'lighter'; glow(c, e.x, e.y - 116 + 40, 34 + Math.sin(G.t * 4 + e.pi) * 6, 'rgba(194,122,255,0.6)'); c.globalCompositeOperation = 'source-over'; if (G.core && !G.core.dead) { c.strokeStyle = 'rgba(194,122,255,0.35)'; c.lineWidth = 3; c.beginPath(); c.moveTo(e.x, e.y - 76); c.lineTo(G.core.x, G.core.y); c.stroke(); } hpBar(c, e.x, e.y - 140, 80, e.hp / e.maxhp, '#c27aff'); return; }
  if (t === 'core') { spr(c, artGet('core', 0) || SPR.core, e.x, e.y, G.t * 0.2); c.globalCompositeOperation = 'lighter'; glow(c, e.x, e.y, 70 + Math.sin(G.t * 3) * 10, 'rgba(255,90,122,0.6)'); if (e.shielded) { c.strokeStyle = `rgba(194,122,255,${0.5 + Math.sin(G.t * 5) * 0.2})`; c.lineWidth = 6; c.beginPath(); c.arc(e.x, e.y, e.r + 30, 0, TAU); c.stroke(); } c.globalCompositeOperation = 'source-over'; return; }
  if (t === 'nest') {
    spr(c, artGet('nest', 0) || SPR.nest, e.x, e.y, 0, 1 + Math.sin(e.pulse * 3) * 0.02);
    c.globalCompositeOperation = 'lighter'; const r = 26 + Math.sin(e.pulse * 3) * 6; glow(c, e.x, e.y, r, 'rgba(255,90,30,0.75)'); c.globalCompositeOperation = 'source-over';
    hpBar(c, e.x, e.y - 70, 90, e.hp / e.maxhp, '#e0503a');
    if (e.guards && e.guards.some(g => !g.dead)) { c.strokeStyle = `rgba(255,120,60,${0.35 + Math.sin(G.t * 4) * 0.15})`; c.lineWidth = 3; c.beginPath(); c.arc(e.x, e.y, e.r + 14, 0, TAU); c.stroke(); }
    if (e.ref.lvl) { c.fillStyle = '#ffb36a'; c.font = 'bold 12px sans-serif'; c.textAlign = 'center'; c.fillText('강화 ' + e.ref.lvl, e.x, e.y - 76); }
    return;
  }
  const lunge = e.lunge > 0 ? 5 : 0;
  const x = e.x + Math.cos(e.face) * lunge, y = e.y + Math.sin(e.face) * lunge;
  let s = artFoe(e); const baked = !!s;
  if (baked) { if (!e.air) artShadow(c, e.x + 2, e.y + 4, e.r * 1.15 * sc, e.r * sc, 0.2); }
  else if (t === 'swarm' || t === 'flyer') s = SPR[t + ((e.ph * (t === 'flyer' ? 0.9 : 0.6) | 0) % 2)];
  else s = SPR[t];
  const wob = t === 'bloater' && !baked ? 1 + Math.sin(e.ph * 0.6) * 0.05 : 1;
  if (e.air) { c.fillStyle = 'rgba(0,0,0,0.3)'; c.beginPath(); c.ellipse(e.x + 10, e.y + 22, 12 * sc, 6 * sc, 0, 0, TAU); c.fill(); }
  spr(c, s, x, y, e.face, sc * wob);
  if (e.orph) { c.globalCompositeOperation = 'lighter'; glow(c, e.x, e.y, e.r * 1.1, 'rgba(194,122,255,0.35)'); c.globalCompositeOperation = 'source-over'; }
  if (e.flash > 0) { c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.6; spr(c, s, x, y, e.face, sc * wob); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; }
  if (e.frozen > 0) { c.fillStyle = 'rgba(180,235,255,0.55)'; c.strokeStyle = 'rgba(230,250,255,0.9)'; c.lineWidth = 1.5; c.beginPath(); c.arc(e.x, e.y, e.r + 3, 0, TAU); c.fill(); c.stroke(); }
  else if (e.chill > 20) { c.strokeStyle = `rgba(170,230,255,${e.chill / 120})`; c.lineWidth = 2; c.beginPath(); c.arc(e.x, e.y, e.r + 2, 0, TAU); c.stroke(); }
  if (e.burnT > 0) { c.globalCompositeOperation = 'lighter'; const r = e.r * 1.2; glow(c, e.x, e.y, r, 'rgba(255,110,30,0.45)'); c.globalCompositeOperation = 'source-over'; }
  drawFoeExtra(c, e); drawFoe2Extra(c, e);
  if ((e.elite || t === 'brute' || t === 'bloater' || t === 'bulwark' || t === 'brood' || t === 'healer' || t === 'nestguard' || t === 'shieldbug' || t === 'splitter' || t === 'artillery') && e.hp < e.maxhp) hpBar(c, e.x, e.y - e.r - 10, e.r * 1.8, e.hp / e.maxhp, '#e0503a');
}
function drawBoss(c, e) {
  const bs = artGet('boss', artGait(e, 64)) || SPR.boss; artShadow(c, e.x + 6, e.y + 12, 84, 70, 0.3);
  spr(c, bs, e.x, e.y, e.face);
  if (e.flash > 0) { c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.4; spr(c, bs, e.x, e.y, e.face); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; }
  const bx = e.x - Math.cos(e.face) * 56, by = e.y - Math.sin(e.face) * 56;
  c.globalCompositeOperation = 'lighter';
  const r = (e.stun > 0 ? 50 : 26) + Math.sin(G.t * 8) * 5; glow(c, bx, by, r, e.stun > 0 ? 'rgba(255,220,90,0.9)' : 'rgba(255,140,40,0.5)');
  c.globalCompositeOperation = 'source-over';
  drawBossParts(c, e);
  if (e.stun > 0) { for (let i = 0; i < 4; i++) { const a = G.t * 4 + i * TAU / 4; c.fillStyle = '#ffd36a'; c.beginPath(); c.arc(e.x + Math.cos(a) * 40, e.y - 80 + Math.sin(a) * 10, 4, 0, TAU); c.fill(); } }
}
const PICK = {};
function buildPickSprites() {
  PICK.scrap = mk(18, 18, g => { g.translate(9, 9); g.fillStyle = '#c8913a'; g.beginPath(); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, r = i % 2 ? 7 : 5; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.fill(); g.strokeStyle = '#4a2a08'; g.lineWidth = 1; g.stroke(); g.fillStyle = '#3a2a1a'; g.beginPath(); g.arc(0, 0, 2.2, 0, TAU); g.fill(); });
}

function render(rdt, cg) {
  // cg 가 있으면 원격 감시 화면(A9): 그 캔버스에 지금 G.cam 시점으로 그리기만 한다 (카메라·경로·조준·화면 효과 없음)
  const c = cg || ctx, P = S.player, CC = !!cg;
  // 카메라
  if (!CC) {
  const rideT = G.ride && !G.ride.sea; // 열차 탑승: 카메라가 열차에 붙고 조금 멀어져 열차 전체와 지나가는 풍경이 보인다
  const zt = G.zBase * (G.zoomMul || 1) * (rideT ? 0.62 : 1);
  G.cam.z = lerp(G.cam.z, zt, Math.min(1, rdt * 3));
  const tx = P.x, ty = P.y; // 쓰러진 동안은 그 자리, 일어나면 바로 기지 (전에는 늘 이동 요새로 끌려갔다)
  const ck = G.ride ? 1 : Math.min(1, rdt * 7); G.cam.x = lerp(G.cam.x, tx, ck); G.cam.y = lerp(G.cam.y, ty, ck);
  G.shake = Math.max(0, G.shake - rdt * 30);
  }
  const shx = CC ? 0 : rand(-1, 1) * G.shake, shy = CC ? 0 : rand(-1, 1) * G.shake;
  const z = G.cam.z, v = viewRect();
  c.setTransform(DPR, 0, 0, DPR, 0, 0);
  c.fillStyle = '#0b0908'; c.fillRect(0, 0, VW, VH);
  c.save();
  c.translate(VW / 2 + shx, VH / 2 + shy); c.scale(z, z); c.translate(-G.cam.x, -G.cam.y);
  let obs = G.tmp3 || (G.tmp3 = []); obs.length = 0;
  if (G.dg) { drawDungeonFloor(c, v); drawResidents(c, v); }
  else if (G.ib) { drawInteriorFloor(c, v); drawResidents(c, v); }
  else if (G.up) { drawUpFloor(c, v); drawResidents(c, v); }
  else {
  // 생물군계 지형 타일
  const lo = z * DPR <= 1.3;
  drawGround(c, v);
  if (G.dive) diveDrawFloor(c, v);
  // 영토 색조 / 경계
  drawTerritoryTint(c);
  c.strokeStyle = 'rgba(255,211,106,0.055)'; c.lineWidth = 3; c.setLineDash([24, 28]);
  for (let i = Math.max(1, (Math.min(v.x0, v.y0) / SECT) | 0), i1 = Math.min(GW, ((Math.max(v.x1, v.y1) / SECT) | 0) + 2); i < i1; i++) { const p = i * SECT; if (p > v.x0 && p < v.x1) { c.beginPath(); c.moveTo(p, Math.max(0, v.y0)); c.lineTo(p, Math.min(WORLD, v.y1)); c.stroke(); } if (p > v.y0 && p < v.y1) { c.beginPath(); c.moveTo(Math.max(0, v.x0), p); c.lineTo(Math.min(WORLD, v.x1), p); c.stroke(); } }
  c.setLineDash([]);
  drawLinks(c, v);
  civDrawGround(c, v);
  // 위험 지대 (스프라이트는 가까울 때만 만들고 멀어지면 버린다)
  for (const h of G.haz) {
    const far = h.x + h.r < v.x0 - 400 || h.x - h.r > v.x1 + 400 || h.y + h.r < v.y0 - 400 || h.y - h.r > v.y1 + 400;
    if (far) { if (!CC && h.spr && (h.x + h.r < v.x0 - 2500 || h.x - h.r > v.x1 + 2500 || h.y + h.r < v.y0 - 2500 || h.y - h.r > v.y1 + 2500)) h.spr = null; continue; }
    if (h.x + h.r < v.x0 - 40 || h.x - h.r > v.x1 + 40 || h.y + h.r < v.y0 - 40 || h.y - h.r > v.y1 + 40) continue;
    if (!h.spr) h.spr = hazSprite(h.k, h.seed, h.r);
    spr(c, h.spr, h.x, h.y);
    if (h.k === 'lava') { c.globalCompositeOperation = 'lighter'; glow(c, h.x, h.y, h.r * 1.4, `rgba(255,110,30,${0.18 + Math.sin(G.t * 1.5 + h.ph) * 0.08})`); c.globalCompositeOperation = 'source-over'; }
    else if (h.k === 'bog' && Math.random() < 0.02) addFx('smoke', h.x + rand(-h.r, h.r) * 0.6, h.y + rand(-h.r, h.r) * 0.6, 10, 'rgba(150,200,60,0.4)');
  }
  for (const d of G.decor) { if (d.x < v.x0 - 60 || d.x > v.x1 + 60 || d.y < v.y0 - 60 || d.y > v.y1 + 60) continue; spr(c, SPR.decorB[d.b][d.k], d.x, d.y, d.rot); }
  // 지면 효과
  for (const p of G.patches) { c.globalCompositeOperation = 'lighter'; glow(c, p.x, p.y, p.r, `rgba(255,100,20,${Math.min(0.55, p.t * 0.3)})`); c.globalCompositeOperation = 'source-over'; }
  for (const cl of G.clouds) { c.fillStyle = `rgba(140,200,60,${Math.min(0.3, cl.t * 0.1)})`; c.beginPath(); c.arc(cl.x, cl.y, cl.r * (1 + Math.sin(G.t * 2) * 0.05), 0, TAU); c.fill(); }
  // 지뢰
  for (const m of G.mines) { if (m.x < v.x0 || m.x > v.x1 || m.y < v.y0 || m.y > v.y1) continue; if (m.fly && m.fly.t < 1) { const k = m.fly.t, x = lerp(m.fly.sx, m.x, k), y = lerp(m.fly.sy, m.y, k) - Math.sin(k * Math.PI) * 60; spr(c, SPR.mine, x, y, k * 8, 0.8); continue; } spr(c, SPR.mine, m.x, m.y); if (m.shock) { c.fillStyle = 'rgba(143,224,255,0.8)'; c.beginPath(); c.arc(m.x, m.y - 4, 2, 0, TAU); c.fill(); } if (m.arm <= 0 && (G.t * 2 + m.x) % 2 < 0.3) { c.fillStyle = '#ff5a3a'; c.beginPath(); c.arc(m.x, m.y, 2.5, 0, TAU); c.fill(); } }
  // 정적 장애물: 균열·건물 (지면 높이)
  obs = OBST.grid.query((v.x0 + v.x1) / 2, (v.y0 + v.y1) / 2, Math.max(v.x1 - v.x0, v.y1 - v.y0) / 2 + 260, G.tmp3 || (G.tmp3 = []));
  for (const o of obs) if (o.kind === 'pond' && o.x + o.r > v.x0 && o.x - o.r < v.x1 && o.y + o.r > v.y0 && o.y - o.r < v.y1) { // 깊은 물: 여기부터 못 들어간다는 것이 보이게
    c.fillStyle = 'rgba(3,12,22,0.62)'; c.beginPath(); c.arc(o.x, o.y, o.r, 0, TAU); c.fill(); c.strokeStyle = 'rgba(190,232,240,0.55)'; c.lineWidth = 2.5; c.stroke();
    c.strokeStyle = 'rgba(150,205,220,0.22)'; c.lineWidth = 2; c.beginPath(); c.arc(o.x, o.y, o.r * (0.62 + Math.sin(G.t * 0.9 + o.x) * 0.06), 0, TAU); c.stroke();
  }
  for (const o of obs) {
    if (o.c) { if (o.kind !== 'chasm' || o.x + o.r * 1.3 < v.x0 || o.x - o.r * 1.3 > v.x1 || o.y + o.r * 1.3 < v.y0 || o.y - o.r * 1.3 > v.y1) continue; c.fillStyle = 'rgba(4,2,8,0.55)'; c.beginPath(); c.arc(o.x, o.y, o.r, 0, TAU); c.fill(); c.strokeStyle = 'rgba(230,200,160,0.35)'; c.lineWidth = 5; c.setLineDash([18, 12]); c.stroke(); c.setLineDash([]); /* 협곡 가장자리: 지나갈 수 없는 곳이 눈에 보이게 (어두운 지면 위 '투명벽' 방지) */ spr(c, SPR.ob.chasm[o.seed % 3], o.x, o.y, (o.seed % 628) / 100, o.r / 80); if (o.seal) { c.strokeStyle = `rgba(194,122,255,${0.4 + Math.sin(G.t * 3 + o.x) * 0.2})`; c.lineWidth = 3; c.beginPath(); c.arc(o.x, o.y, o.r * 0.7, 0, TAU); c.stroke(); } continue; }
    if (o.kind !== 'bldg') continue; // 진입 가능한 건물 · 실내 벽은 따로 그린다
    if (o.x + o.w / 2 < v.x0 || o.x - o.w / 2 > v.x1 || o.y + o.h / 2 < v.y0 || o.y - o.h / 2 > v.y1) continue;
    c.fillStyle = 'rgba(0,0,0,0.4)'; c.fillRect(o.x - o.w / 2 + 10, o.y - o.h / 2 + 14, o.w, o.h);
    c.drawImage(lo ? SPR.ob.bldg[o.v].lo : SPR.ob.bldg[o.v], o.x - o.w / 2, o.y - o.h / 2, o.w, o.h);
  }
  drawBridges(c, v);
  civDraw(c, v);
  drawCarrier(c, v); drawVehicle(c, v); diveDraw(c, v); arcDraw(c, v); arcHzDraw(c);
  // 지역 오브젝트
  if (S.bases) drawExtraBases(c, v, rdt);
  for (let gy = Math.max(0, ((v.y0 - 300) / SECT) | 0); gy <= Math.min(GH - 1, ((v.y1 + 300) / SECT) | 0); gy++) for (let gx = Math.max(0, ((v.x0 - 300) / SECT) | 0); gx <= Math.min(GW - 1, ((v.x1 + 300) / SECT) | 0); gx++) { // 화면 안 영토만
    const i = gy * GW + gx, s = S.sectors[i]; if (!s) continue;
    const o = s.outpost;
    if (o) { if (o.x < v.x0 - 150 || o.x > v.x1 + 150 || o.y < v.y0 - 150 || o.y > v.y1 + 150) { } else { spr(c, o.state === 'active' ? SPR.outpost : SPR.ruin, o.x, o.y); if (o.state === 'active') { if (o._hit > 0) { o._hit -= rdt; c.fillStyle = 'rgba(255,60,40,0.25)'; c.beginPath(); c.arc(o.x, o.y, 70, 0, TAU); c.fill(); } if (o.hp < OUTPOST_HP) hpBar(c, o.x, o.y - 86, 100, o.hp / OUTPOST_HP, '#7fd8ff'); } } }
    if ((!o || o.state === 'ruined') && s.owner !== 'sea' && !s.noSite && (S.story.ch > 0 || (S.story.step === 'core' && i === proBase())) && i !== CORE_SECTOR && !s.nests.some(n => n.alive) && s.site.x > v.x0 - 100 && s.site.x < v.x1 + 100 && s.site.y > v.y0 - 100 && s.site.y < v.y1 + 100) spr(c, SPR.site, s.site.x, s.site.y, 0, 1 + Math.sin(G.t * 3) * 0.03);
    for (const ca of s.caches) if (!ca.done && ca.x > v.x0 - 60 && ca.x < v.x1 + 60 && ca.y > v.y0 - 60 && ca.y < v.y1 + 60) { spr(c, SPR.cache, ca.x, ca.y); c.globalCompositeOperation = 'lighter'; glow(c, ca.x, ca.y, 40, `rgba(255,200,90,${0.15 + Math.sin(G.t * 3) * 0.08})`); c.globalCompositeOperation = 'source-over'; }
    const sv = s.survivor;
    if (sv && sv.state === 'waiting') { spr(c, SPR.pod, sv.x, sv.y); drawResident(c, { id: i * 7 + 3 }, sv.x + 30, sv.y + 18, Math.atan2(P.y - sv.y, P.x - sv.x), false, sv.story === 'harin' ? 'engineer' : 'civ'); if ((G.t * 3 | 0) % 2) { c.strokeStyle = '#e8c4a0'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(sv.x + 30, sv.y + 12); c.lineTo(sv.x + 36 + Math.sin(G.t * 9) * 4, sv.y); c.stroke(); } if ((G.t * 2 | 0) % 2) { c.globalCompositeOperation = 'lighter'; glow(c, sv.x, sv.y - 6, 30, 'rgba(120,255,150,0.6)'); c.globalCompositeOperation = 'source-over'; } }
  }
  // 스토리 지점
  for (const p of G.poi) {
    if (p.x < v.x0 - 200 || p.x > v.x1 + 200 || p.y < v.y0 - 260 || p.y > v.y1 + 200) continue;
    if (p.k === 'relay') {
      const st = S.story.relays[p.id].st;
      spr(c, SPR.relay[p.id], p.x, p.y - 85);
      c.globalCompositeOperation = 'lighter';
      const on = st === 'done', col = on ? 'rgba(127,224,255,0.7)' : st === 'ready' ? 'rgba(255,211,106,0.7)' : 'rgba(255,90,60,0.35)';
      glow(c, p.x, p.y - 178, (on ? 46 : 26) + Math.sin(G.t * 3) * 5, col);
      if (on) { c.strokeStyle = 'rgba(127,224,255,0.25)'; c.lineWidth = 2; c.beginPath(); c.arc(p.x, p.y, 120 + (G.t * 60) % 200, 0, TAU); c.stroke(); }
      c.globalCompositeOperation = 'source-over';
    } else if (p.k === 'record') { if (S.story.got[p.id]) continue; spr(c, SPR.record, p.x, p.y); c.globalCompositeOperation = 'lighter'; glow(c, p.x, p.y, 26 + Math.sin(G.t * 4) * 4, 'rgba(127,224,255,0.45)'); c.globalCompositeOperation = 'source-over'; }
    else if (p.k === 'tunnel') { spr(c, SPR.tunnel, p.x, p.y); if (S.tunnels[p.id]) { c.globalCompositeOperation = 'lighter'; glow(c, p.x, p.y + 10, 30, 'rgba(176,138,255,0.5)'); c.globalCompositeOperation = 'source-over'; } }
    else if (p.k === 'scanner') { spr(c, SPR.scanner, p.x, p.y); if (!S.story.flags.scanner) { c.globalCompositeOperation = 'lighter'; glow(c, p.x, p.y - 4, 20 + Math.sin(G.t * 5) * 4, 'rgba(255,211,106,0.5)'); c.globalCompositeOperation = 'source-over'; } }
  }
  drawDungeonEntrances(c, v);
  drawMerchant(c, v); regDraw(c, v);
  // 전원 해치(프롤로그)
  if (S.story.ch === 0 && S.story.step === 'power') { const hx = S.fortress.x - FORT_HW - 30, hy = S.fortress.y + 40; c.fillStyle = '#2a2420'; c.fillRect(hx - 16, hy - 12, 32, 24); c.strokeStyle = '#ffd36a'; c.lineWidth = 2; c.strokeRect(hx - 16, hy - 12, 32, 24); c.globalCompositeOperation = 'lighter'; glow(c, hx, hy, 24 + Math.sin(G.t * 5) * 4, 'rgba(255,211,106,0.6)'); c.globalCompositeOperation = 'source-over'; }
  // 비콘
  drawBeaconJam(c);
  if (G.beacon) {
    const b = G.beacon, col = ELEM[mainElem()].color, R = G.ps.beaconR;
    c.strokeStyle = col; c.globalAlpha = 0.5; c.lineWidth = 3; c.setLineDash([14, 10]); c.lineDashOffset = -G.t * 30;
    c.beginPath(); c.arc(b.x, b.y, R, 0, TAU); c.stroke(); c.setLineDash([]);
    c.globalAlpha = 0.08; c.fillStyle = col; c.fill(); c.globalAlpha = 0.25; c.lineWidth = 1.5;
    for (const s of S.structs) if (!s.wreck && !STRUCTS[s.type].grid && s.type !== 'gen' && beaconLink(s)) { c.beginPath(); c.moveTo(s.x, s.y); c.lineTo(b.x, b.y); c.stroke(); }
    c.globalAlpha = 1;
    c.fillStyle = '#222'; c.fillRect(b.x - 3, b.y - 30, 6, 30); c.fillStyle = col; c.beginPath(); c.arc(b.x, b.y - 32, 7 + Math.sin(G.t * 6) * 2, 0, TAU); c.fill();
  }
  // 요새
  const f = S.fortress;
  spr(c, SPR.fortress, f.x, f.y);
  if (f._hit > 0) { f._hit -= rdt; c.fillStyle = 'rgba(255,60,40,0.2)'; c.fillRect(f.x - FORT_HW, f.y - FORT_HH, FORT_HW * 2, FORT_HH * 2); }
  if (f.crippled > 0 && Math.random() < 0.2) addFx('spark', f.x + rand(-100, 100), f.y + rand(-80, 80), 4, '#ffb347');
  c.globalCompositeOperation = 'lighter'; const cr = 30 + Math.sin(G.t * 3) * 4; glow(c, f.x, f.y + 40, cr, f.up.power ? 'rgba(120,220,255,0.5)' : 'rgba(255,140,40,0.45)'); c.globalCompositeOperation = 'source-over';
  // 시설
  for (const s of S.structs) { if (s.x < v.x0 - 60 || s.x > v.x1 + 60 || s.y < v.y0 - 80 || s.y > v.y1 + 60) continue; drawStruct(c, s); }
  drawResidents(c, v); drawRecruits(c, v);
  // 건설 모드 오버레이
  drawBaseBeacons(c, v); drawPaceIntro(c);
  if (!CC) {
  drawTurretCmd(c);
  if (G.build) drawBuildGhost(c);
  else if (G.basePlace) drawBaseGhost(c);
  }
  }
  // 픽업
  for (const p of G.pickups) { if (p.x < v.x0 || p.x > v.x1 || p.y < v.y0 || p.y > v.y1) continue; if (p.k === 'item') { drawItemPickup(c, p); continue; } if (p.k === 'ammo') { drawAmmoPickup(c, p); continue; } const s = PICK.scrap; spr(c, s, p.x, p.y + Math.sin(p.t * 5 + p.x) * 2); }
  // 지상 적
  for (const e of G.enemies) { if (e.air || e.dead || e.x < v.x0 - 80 || e.x > v.x1 + 80 || e.y < v.y0 - 80 || e.y > v.y1 + 80) continue; if (e.type === 'boss') drawBoss(c, e); else drawEnemy(c, e); }
  // 플레이어
  if (!(P._down > 0)) {
    if (P._iframe > 0 && (G.t * 20 | 0) % 2) c.globalAlpha = 0.5;
    if (G.dive && G.dive.mode === 'sub') diveDrawSub(c); else if (G.drive && !vehK().show) { /* 운전 중: 차량이 플레이어를 대신 그린다 (자전거 · 오토바이는 지휘관이 올라탄 모습) */ } else { drawPlayer(c, P, G.t, P._aim ?? 0); if (G.dive) diveDrawDiver(c); }
    c.globalAlpha = 1;
  }
  // 입체 장애물(바위·나무·첨탑·결정·산맥·랜드마크): 유닛 위에 그려 깊이감
  if (G.dg) drawDungeonWalls(c, v);
  if (!G.dg && !G.ib && !G.up) drawBuildings(c, v);
  drawWorldEvents(c, v); drawPrologue(c, v); drawTerrPOI(c, v);
  for (const o of obs) {
    if (!o.c || o.kind === 'chasm') continue;
    const R = o.r * 1.35; if (o.x + R < v.x0 || o.x - R > v.x1 || o.y + R < v.y0 - 60 || o.y - R > v.y1) continue;
    const sd = o.seed || 0;
    switch (o.kind) {
      case 'ridge': { const b = SECTORS[sectorAt(o.x, o.y)].biome, set = b === 'snow' ? SPR.ob.ridgeS : b === 'forest' ? SPR.ob.ridgeF : b === 'city' ? SPR.ob.ridgeC : SPR.ob.ridge; spr(c, set[sd % 4], o.x, o.y, (sd % 628) / 100, o.r / 84); break; }
      case 'rock': spr(c, SPR.ob.rock[sd % 3], o.x, o.y, (sd % 628) / 100, o.r / 55); break;
      case 'rubble': spr(c, SPR.ob.rubble[sd % 2], o.x, o.y, (sd % 628) / 100, o.r / 46); break;
      case 'tree': spr(c, SPR.ob.tree[sd % 4], o.x, o.y, (sd % 628) / 100, o.r / 30); break;
      case 'spire': spr(c, SPR.ob.spire[sd % 3], o.x, o.y - o.r * 0.6, 0, o.r / 34); break;
      case 'crystal': spr(c, SPR.ob.crystal[sd % 2], o.x, o.y - o.r * 0.4, 0, o.r / 34); break;
      default: drawTerrObs(c, o);
    }
  }
  if (!G.dg) for (const p of G.landmarks) { if (p.x < v.x0 - 200 || p.x > v.x1 + 200 || p.y < v.y0 - 260 || p.y > v.y1 + 200) continue; const sp = SPR.lm[p.id]; if (sp) spr(c, sp, p.x, p.y - (p.id === 'monolith' || p.id === 'tower' || p.id === 'spires' ? 50 : 0), 0, p.id === 'spires' ? 1.25 : 1); }
  // 투사체
  for (const b of G.projs) drawProj(c, b);
  drawEquipWorld(c, v);
  // 공중 적
  for (const e of G.enemies) { if (!e.air || e.dead || e.x < v.x0 - 80 || e.x > v.x1 + 80 || e.y < v.y0 - 80 || e.y > v.y1 + 80) continue; drawEnemy(c, e); }
  if (!CC) vehDrawAim(c);
  vehDrawDrop(c, v);
  // 효과
  drawFx(c, v);
  if (G.ib) drawInteriorOverlay(c, v);
  if (G.up) drawUpOverlay(c, v);
  // 보스 예고
  for (const t of G.tele) {
    const k = 1 - t.t / t.t0;
    c.fillStyle = `rgba(255,40,20,${0.12 + k * 0.25})`; c.strokeStyle = 'rgba(255,80,40,0.9)'; c.lineWidth = 2;
    if (t.k === 'circle') { c.beginPath(); c.arc(t.x, t.y, t.r, 0, TAU); c.fill(); c.stroke(); c.beginPath(); c.arc(t.x, t.y, t.r * k, 0, TAU); c.fill(); }
    else { c.save(); c.translate(t.x, t.y); c.rotate(t.a); c.fillRect(0, -t.w / 2, t.len, t.w); c.strokeRect(0, -t.w / 2, t.len, t.w); c.fillRect(0, -t.w / 2, t.len * k, t.w); c.restore(); }
  }
  // 상호작용 강조
  if (G.interact && !G.panel && !CC) { c.strokeStyle = 'rgba(255,211,106,0.8)'; c.lineWidth = 2; c.setLineDash([6, 6]); c.beginPath(); c.arc(G.interact.x, G.interact.y, 34 + Math.sin(G.t * 5) * 3, 0, TAU); c.stroke(); c.setLineDash([]); }
  // 피해 숫자
  c.textAlign = 'center'; c.lineJoin = 'round';
  for (const t of G.texts) { c.font = `bold ${Math.round(14 * t.sc)}px "Noto Sans KR",sans-serif`; c.globalAlpha = Math.min(1, t.t * 3); c.strokeStyle = 'rgba(0,0,0,0.85)'; c.lineWidth = 3; c.strokeText(t.s, t.x, t.y); c.fillStyle = t.col; c.fillText(t.s, t.x, t.y); }
  c.globalAlpha = 1;
  if (!CC) { drawCommandWorld(c); drawCrosshair(c); }
  // 탐사 안개 (40×40 저해상도 → 확대하면 부드러운 경계)
  if (!G.dg && !G.ib && !G.up) { c.imageSmoothingEnabled = true; c.drawImage(fogCanvas(), NWX, NWY, NAVWIN, NAVWIN); }
  // 추적 경로 표시
  const tr = CC ? null : navTarget();
  if (tr && tr.x !== undefined && !(P._down > 0) && !G.dg && !G.ib && !G.up) {
    guideUpdate(tr, rdt);
    // 바닥 경로: 흐르는 점선 + 얇은 중심선 (지형을 돌아가는 실제 길). 경로가 없으면 잘못된 직선을 그리지 않는다 (HUD 칩이 '경로 없음')
    if (!(G.guide && G.guide.noRoute)) {
    c.lineCap = 'round'; c.lineJoin = 'round';
    c.strokeStyle = 'rgba(159,230,255,0.13)'; c.lineWidth = 14; c.beginPath(); c.moveTo(P.x, P.y); for (const p of G.trRoute) { if (p.tunnelExit) c.moveTo(p.x, p.y); else c.lineTo(p.x, p.y); } c.stroke();
    c.strokeStyle = 'rgba(190,242,255,0.75)'; c.lineWidth = 6; c.setLineDash([2, 24]); c.lineDashOffset = -G.t * 60;
    c.beginPath(); c.moveTo(P.x, P.y); for (const p of G.trRoute) { if (p.tunnelExit) c.moveTo(p.x, p.y); else c.lineTo(p.x, p.y); } c.stroke(); c.setLineDash([]); c.lineCap = 'butt';
    for (const p of G.trRoute) if (p.tunnel) { c.fillStyle = '#ffd36a'; c.font = 'bold 13px "Noto Sans KR",sans-serif'; c.textAlign = 'center'; c.fillText('지하 통로', p.x, p.y - 30); }
    }
    if (tr.x > v.x0 && tr.x < v.x1 && tr.y > v.y0 && tr.y < v.y1) { c.strokeStyle = '#9fe6ff'; c.lineWidth = 2.5; const rr = 40 + Math.sin(G.t * 4) * 5; c.beginPath(); c.arc(tr.x, tr.y, rr, 0, TAU); c.stroke(); for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + G.t; c.beginPath(); c.moveTo(tr.x + Math.cos(a) * (rr + 4), tr.y + Math.sin(a) * (rr + 4)); c.lineTo(tr.x + Math.cos(a) * (rr + 14), tr.y + Math.sin(a) * (rr + 14)); c.stroke(); } }
    if (S.track && d2(P.x, P.y, S.track.x, S.track.y) < 140 * 140) { notify(`목표 지점 도착: ${S.track.label || '추적 지점'}`, 'info'); S.track = null; navReset(); }
  }
  resDrawWorld(c, v); // 약점 추적 · 군락 신경망 (A3)
  c.restore();
  if (CC) return;
  // 화면 효과: 비네트, 피격
  if (!G.vig || G.vig.w !== VW || G.vig.h !== VH) {
    const vc = document.createElement('canvas'); vc.width = Math.ceil(VW / 2); vc.height = Math.ceil(VH / 2); const vx = vc.getContext('2d');
    const vg = vx.createRadialGradient(VW / 4, VH / 4, Math.min(VW, VH) * 0.175, VW / 4, VH / 4, Math.max(VW, VH) * 0.375);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(10,4,2,0.65)'); vx.fillStyle = vg; vx.fillRect(0, 0, vc.width, vc.height);
    G.vig = { c: vc, w: VW, h: VH };
  }
  c.drawImage(G.vig.c, 0, 0, VW, VH);
  if (G.dg) drawDungeonDark(c);
  if (G.dive) diveDrawScreen(c);
  if (G.drive) vehDrawScreen(c); else if (G.vehAim) vehDrawAimHint(c);
  if (G.cab) cabDraw(c);
  if (G.ride && !G.cab) railRideScreen(c);
  if (G.skipFx > 0) { c.fillStyle = `rgba(0,0,0,${Math.min(1, G.skipFx * 2)})`; c.fillRect(0, 0, VW, VH); }
  resDrawScreen(c);
  drawGuideArrow(c); navChipUpdate(rdt);
  if (P._hurt > 0 || P.hp < G.ps.maxhp * 0.25) { const a = P._hurt > 0 ? P._hurt * 1.4 : 0.15 + Math.sin(G.t * 5) * 0.08; const hg = c.createRadialGradient(VW / 2, VH / 2, Math.min(VW, VH) * 0.3, VW / 2, VH / 2, Math.max(VW, VH) * 0.7); hg.addColorStop(0, 'rgba(0,0,0,0)'); hg.addColorStop(1, `rgba(200,20,10,${a})`); c.fillStyle = hg; c.fillRect(0, 0, VW, VH); }
  if (G.flash > 0) { G.flash -= rdt; c.fillStyle = `rgba(0,0,0,${Math.min(0.7, G.flash)})`; c.fillRect(0, 0, VW, VH); }
  if (P._down > 0) { c.fillStyle = 'rgba(20,0,0,0.5)'; c.fillRect(0, 0, VW, VH); c.fillStyle = '#ffb3a0'; c.font = 'bold 34px "Black Han Sans","Noto Sans KR",sans-serif'; c.textAlign = 'center'; c.fillText('전투 불능', VW / 2, VH / 2 - 10); c.font = '16px "Noto Sans KR",sans-serif'; c.fillText(`${P._respawn ? P._respawn.name : '가까운 기지'}(으)로 후송 중…`, VW / 2, VH / 2 + 22); }
  drawIndicators(c);
  drawWheel(c);
  if (P._down > 0 || G.wheel) setCursor('default');
  else if (G.build) { const w = screenToWorld(INPUT.mx, INPUT.my); setCursor((STRUCTS[G.build.k].grid ? wallCheck(G.build.k, cellX(w.x), cellY(w.y)).ok : buildCheck(G.build.k, w.x, w.y).ok) ? 'ok' : 'bad'); }
  else if (G.panel || hoverClickable()) setCursor('interact');
  else setCursor('aim');
}
function hoverClickable() {
  if (G.dg) return false;
  const w = screenToWorld(INPUT.mx, INPUT.my), f = S.fortress;
  if (Math.abs(w.x - f.x) < FORT_HW && Math.abs(w.y - f.y) < FORT_HH) return true;
  for (const s of G.sGrid.query(w.x, w.y, 60, G.tmp2)) if (d2(w.x, w.y, s.x, s.y) < (STRUCTS[s.type].r + 6) ** 2) return true;
  return false;
}
// 생물군계 타일 경계를 섞어 영토 경계가 격자처럼 보이지 않게
function drawProj(c, b) {
  if (drawProj2(c, b)) return;
  if (b.kind === 'shell') {
    if (b.t < 0) return;
    const k = clamp(b.t / b.dur, 0, 1), x = lerp(b.x, b.tx, k), y = lerp(b.y, b.ty, k), h = Math.sin(k * Math.PI) * (b.ult ? 220 : 120);
    c.fillStyle = 'rgba(0,0,0,0.35)'; c.beginPath(); c.ellipse(x, y, 7, 4, 0, 0, TAU); c.fill();
    c.fillStyle = '#2a2420'; c.beginPath(); c.arc(x, y - h, b.ult ? 8 : 6, 0, TAU); c.fill();
    c.globalCompositeOperation = 'lighter'; glow(c, x, y - h, 14, 'rgba(255,170,60,0.7)'); c.globalCompositeOperation = 'source-over';
    c.strokeStyle = 'rgba(255,60,40,0.5)'; c.lineWidth = 1.5; c.beginPath(); c.arc(b.tx, b.ty, b.splash * (1 - k * 0.3), 0, TAU); c.stroke();
    return;
  }
  c.globalCompositeOperation = 'lighter';
  if (b.kind === 'pellet') { c.strokeStyle = 'rgba(255,220,140,0.9)'; c.lineWidth = 3; c.beginPath(); c.moveTo(b.x - b.vx * 0.02, b.y - b.vy * 0.02); c.lineTo(b.x, b.y); c.stroke(); }
  else if (b.kind === 'bullet') { c.strokeStyle = b.elem === 'bolt' ? 'rgba(140,220,255,0.95)' : b.elem === 'fire' ? 'rgba(255,140,50,0.95)' : 'rgba(255,230,160,0.95)'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(b.x - b.vx * 0.018, b.y - b.vy * 0.018); c.lineTo(b.x, b.y); c.stroke(); }
  else if (b.kind === 'glob') { if (b.col) { glow(c, b.x, b.y, (b.r || 8) * 2.2, hexA(b.col, 0.8)); c.globalCompositeOperation = 'source-over'; c.fillStyle = '#fff'; c.beginPath(); c.arc(b.x, b.y, (b.r || 8) * 0.45, 0, TAU); c.fill(); } else { c.globalCompositeOperation = 'source-over'; c.fillStyle = '#4a7a1a'; c.beginPath(); c.arc(b.x, b.y, 8, 0, TAU); c.fill(); c.fillStyle = '#b8ff5a'; c.beginPath(); c.arc(b.x - 2, b.y - 2, 4, 0, TAU); c.fill(); } }
  else if (b.kind === 'flak') { c.fillStyle = '#ffd36a'; c.beginPath(); c.arc(b.x, b.y, 4, 0, TAU); c.fill(); glow(c, b.x, b.y, 12, 'rgba(255,170,60,0.6)'); }
  c.globalCompositeOperation = 'source-over';
}
function drawFx(c, v) {
  for (const f of G.fx) {
    if (f.x < v.x0 - 200 || f.x > v.x1 + 200 || f.y < v.y0 - 200 || f.y > v.y1 + 200) continue;
    const k = f.t / f.t0;
    switch (f.k) {
      case 'boom': { c.globalCompositeOperation = 'lighter'; const r = f.r * (1.1 - k * 0.5); glow(c, f.x, f.y, r, hexA(f.col, k * 0.9)); c.fillStyle = `rgba(255,250,220,${k * 0.8})`; c.beginPath(); c.arc(f.x, f.y, r * 0.3 * k, 0, TAU); c.fill(); c.globalCompositeOperation = 'source-over'; break; }
      case 'ring': c.strokeStyle = hexA(f.col, k); c.lineWidth = 3; c.beginPath(); c.arc(f.x, f.y, f.r * (1.15 - k * 0.6), 0, TAU); c.stroke(); break;
      case 'nova': { c.globalCompositeOperation = 'lighter'; c.strokeStyle = hexA(f.col, k); c.lineWidth = 14 * k + 2; c.beginPath(); c.arc(f.x, f.y, f.r * (1 - k * 0.85), 0, TAU); c.stroke(); c.globalCompositeOperation = 'source-over'; break; }
      case 'flashc': { c.globalCompositeOperation = 'lighter'; glow(c, f.x, f.y, f.r, hexA(f.col, k * 0.8)); c.globalCompositeOperation = 'source-over'; break; }
      case 'muzzle': { c.globalCompositeOperation = 'lighter'; glow(c, f.x, f.y, f.r, 'rgba(255,220,120,0.95)'); c.globalCompositeOperation = 'source-over'; break; }
      case 'gib': c.fillStyle = f.col; c.globalAlpha = k; c.fillRect(f.x - f.r / 2, f.y - f.r / 2, f.r, f.r); c.globalAlpha = 1; break;
      case 'spark': c.globalCompositeOperation = 'lighter'; c.strokeStyle = hexA(f.col, k); c.lineWidth = 2; c.beginPath(); c.moveTo(f.x, f.y); c.lineTo(f.x - f.vx * 0.03, f.y - f.vy * 0.03); c.stroke(); c.globalCompositeOperation = 'source-over'; break;
      case 'smoke': c.fillStyle = f.col; c.globalAlpha = k * 0.8; c.beginPath(); c.arc(f.x, f.y, f.r * (1.6 - k * 0.6), 0, TAU); c.fill(); c.globalAlpha = 1; break;
      case 'dust': c.fillStyle = `rgba(120,95,70,${k * 0.5})`; c.beginPath(); c.arc(f.x, f.y, f.r * (1.5 - k * 0.5), 0, TAU); c.fill(); break;
      case 'flame': { c.globalCompositeOperation = 'lighter'; const r = f.r * (1.8 - k); glow(c, f.x, f.y, r, k > 0.5 ? 'rgba(255,200,90,0.7)' : 'rgba(255,90,20,0.55)'); c.globalCompositeOperation = 'source-over'; break; }
      case 'trail': c.globalCompositeOperation = 'lighter'; c.strokeStyle = hexA(f.col, k); c.lineWidth = 3 * k + 0.5; c.beginPath(); c.moveTo(f.x, f.y); c.lineTo(f.x2, f.y2); c.stroke(); c.globalCompositeOperation = 'source-over'; break;
      case 'splat': case 'burst': c.strokeStyle = hexA(f.col, k); c.lineWidth = 2; for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; c.beginPath(); c.moveTo(f.x + Math.cos(a) * f.r * 0.3, f.y + Math.sin(a) * f.r * 0.3); c.lineTo(f.x + Math.cos(a) * f.r * (1.2 - k * 0.5), f.y + Math.sin(a) * f.r * (1.2 - k * 0.5)); c.stroke(); } break;
    }
  }
  c.globalCompositeOperation = 'lighter';
  for (const b of G.bolts) {
    const k = b.t / 0.16;
    c.strokeStyle = hexA(b.col, 0.35 * k); c.lineWidth = 7; c.beginPath(); b.pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.stroke();
    c.strokeStyle = `rgba(255,255,255,${0.9 * k})`; c.lineWidth = 1.8; c.stroke();
  }
  c.globalCompositeOperation = 'source-over';
}
const hexCache = {};
function hexA(col, a) {
  a = clamp(a, 0, 1);
  if (col.startsWith('rgba')) return col.replace(/[\d.]+\)$/, (a * parseFloat(col.match(/[\d.]+\)$/)[0])).toFixed(3) + ')');
  let rgb = hexCache[col];
  if (!rgb) { const h = col.slice(1), n = h.length === 3 ? h.split('').map(x => parseInt(x + x, 16)) : [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)); rgb = hexCache[col] = n.join(','); }
  return `rgba(${rgb},${a.toFixed(3)})`;
}
function drawBuildGhost(c) {
  const k = G.build.k, d = STRUCTS[k], w = screenToWorld(INPUT.mx, INPUT.my);
  if (d.grid) {
    // 아군 영역 표시
    c.strokeStyle = 'rgba(127,216,255,0.35)'; c.lineWidth = 3; c.setLineDash([10, 8]);
    c.beginPath(); c.arc(S.fortress.x, S.fortress.y, 600, 0, TAU); c.stroke();
    for (const b of allBases()) { c.beginPath(); c.arc(b.x, b.y, 600, 0, TAU); c.stroke(); }
    c.setLineDash([]);
    const plan = wallPlan(); let n = 0, cost = 0, why = '';
    for (const r of plan) {
      c.globalAlpha = 0.6;
      if (r.ok) { spr(c, SPR.walls[k][0], r.x, r.y); n++; cost += bCost(d); }
      c.globalAlpha = 0.35; c.fillStyle = r.ok ? '#5f5' : '#f44'; c.fillRect(r.x - NAV / 2 + 2, r.y - NAV / 2 + 2, NAV - 4, NAV - 4); c.globalAlpha = 1;
      if (!r.ok && !why) why = r.why;
    }
    const last = plan[plan.length - 1] || { x: w.x, y: w.y };
    c.font = 'bold 13px "Noto Sans KR",sans-serif'; c.textAlign = 'center'; c.strokeStyle = '#000'; c.lineWidth = 3;
    const label = `${d.name} ×${n} · ${cost} 고철` + (why ? ` — ${why}` : '') + (G.build.drag ? '' : ' (드래그로 연속 설치)');
    c.fillStyle = n ? '#bfffbf' : '#ffb0a0'; c.strokeText(label, last.x, last.y - 36); c.fillText(label, last.x, last.y - 36);
    return;
  }
  // 기존 시설 범위
  for (const s of S.structs) { if (s.wreck) continue; if (s.type === 'gen') { c.fillStyle = 'rgba(255,170,60,0.06)'; c.beginPath(); c.arc(s.x, s.y, STRUCTS.gen.range * (s.mod === 'amp' ? 1.25 : 1), 0, TAU); c.fill(); } }
  // 요새 빈 장착 지점
  if (d.slot) { const n = fortSlotCount(); for (let i = 0; i < n; i++) { if (S.structs.some(s => s.home === 'f' && s.slot === i)) continue; const sl = FORT_SLOTS[i]; c.strokeStyle = `rgba(255,211,106,${0.5 + Math.sin(G.t * 5) * 0.3})`; c.lineWidth = 2.5; c.beginPath(); c.arc(S.fortress.x + sl.x, S.fortress.y + sl.y, 22, 0, TAU); c.stroke(); } }
  const r = buildCheck(k, w.x, w.y), x = r.ok ? r.x : w.x, y = r.ok ? r.y : w.y;
  if (d.range) { c.strokeStyle = r.ok ? 'rgba(140,255,160,0.6)' : 'rgba(255,90,70,0.6)'; c.setLineDash([8, 6]); c.lineWidth = 2; c.beginPath(); c.arc(x, y, d.range, 0, TAU); c.stroke(); c.setLineDash([]); }
  c.globalAlpha = 0.65;
  const h = HEAD[k]; if (!h.nobase) spr(c, SUP[k] ? SPR.baseSup : SPR.base, x, y); spr(c, SPR[h.s], x, y, h.rot ? -Math.PI / 2 : 0, 1, h.px, h.py);
  c.globalAlpha = 0.35; c.fillStyle = r.ok ? '#5f5' : '#f44'; c.beginPath(); c.arc(x, y, d.r + 4, 0, TAU); c.fill(); c.globalAlpha = 1;
  c.font = 'bold 13px "Noto Sans KR",sans-serif'; c.textAlign = 'center'; c.fillStyle = r.ok ? '#bfffbf' : '#ffb0a0'; c.strokeStyle = '#000'; c.lineWidth = 3;
  const label = r.ok ? `${d.name} ${bCost(d)} 고철${r.slot >= 0 ? ' · ' + FORT_SLOTS[r.slot].name : ''}${r.temp ? ' · 임시(' + TEMP_LIFE + '초)' : ''}` : r.why;
  c.strokeText(label, x, y - 38); c.fillText(label, x, y - 38);
}
function drawIndicators(c) {
  const z = G.cam.z, items = [];
  if (G.dg) { if (G.dgBoss && !G.dgBoss.dead) items.push({ x: G.dgBoss.x, y: G.dgBoss.y, col: '#ff5a3a', label: G.dgBoss.wname }); if (G.dg.chest && !G.dg.chest.open) items.push({ x: G.dg.chest.x, y: G.dg.chest.y, col: '#ffd36a', label: '보관함' }); }
  else if (G.ib) { if (G.ibBoss && !G.ibBoss.dead && !G.ibBoss.dorm) items.push({ x: G.ibBoss.x, y: G.ibBoss.y, col: '#ff5a3a', label: G.ibBoss.wname }); }
  else {
  const f = S.fortress; items.push({ x: f.x, y: f.y, col: '#ffd36a', label: '요새' });
  if (G.boss && !G.boss.dead) items.push({ x: G.boss.x, y: G.boss.y, col: '#ff5a3a', label: '파쇄자' });
  if (G.queen && !G.queen.dead) items.push({ x: G.queen.x, y: G.queen.y, col: '#b4ff6a', label: '균열 여왕' });
  if (G.guardian && !G.guardian.dead) items.push({ x: G.guardian.x, y: G.guardian.y, col: '#c27aff', label: G.guardian.gd.name });
  if (G.core && !G.core.dead) items.push({ x: G.core.x, y: G.core.y, col: '#ff5a7a', label: 'ORPHEUS' });
  const tr = navTarget(); if (tr && tr.x !== undefined) items.push({ x: tr.x, y: tr.y, col: '#9fe6ff', label: S.track ? '추적' : '목표' });
  if (G.raid) { const r = G.raid; items.push({ x: r.tg.obj.x + Math.cos(r.ang) * 700, y: r.tg.obj.y + Math.sin(r.ang) * 700, col: '#ff3a2a', label: '습격' }); }
  wevIndicators(items);
  if (S.merchant.state === 'here' && d2(S.merchant.x, S.merchant.y, S.player.x, S.player.y) < 3000 * 3000) items.push({ x: S.merchant.x, y: S.merchant.y, col: '#e0b070', label: '상단' });
  }
  for (const it of items) {
    const sx = (it.x - G.cam.x) * z + VW / 2, sy = (it.y - G.cam.y) * z + VH / 2;
    if (sx > 30 && sx < VW - 30 && sy > 30 && sy < VH - 30) continue;
    const a = Math.atan2(sy - VH / 2, sx - VW / 2), m = 46;
    const ex = clamp(VW / 2 + Math.cos(a) * VW, m, VW - m), ey = clamp(VH / 2 + Math.sin(a) * VH, m + 90, VH - 200);
    c.save(); c.translate(ex, ey); c.rotate(a); c.fillStyle = it.col; c.beginPath(); c.moveTo(14, 0); c.lineTo(-8, -9); c.lineTo(-8, 9); c.fill(); c.restore();
    c.font = 'bold 12px "Noto Sans KR",sans-serif'; c.textAlign = 'center'; c.fillStyle = it.col; c.strokeStyle = '#000'; c.lineWidth = 3;
    const dd = Math.round(dist(it.x, it.y, S.player.x, S.player.y) / 10);
    c.strokeText(`${it.label} ${dd}m`, ex - Math.cos(a) * 26, ey - Math.sin(a) * 22 + 4); c.fillText(`${it.label} ${dd}m`, ex - Math.cos(a) * 26, ey - Math.sin(a) * 22 + 4);
  }
}

// ---------- 타이틀 배경 ----------
const embers = Array.from({ length: 90 }, () => ({ x: Math.random(), y: Math.random(), s: rand(0.5, 2.5), v: rand(0.02, 0.08) }));
function renderTitleBg(rdt) {
  const c = ctx; c.setTransform(DPR, 0, 0, DPR, 0, 0);
  const g = c.createLinearGradient(0, 0, 0, VH); g.addColorStop(0, '#120c0a'); g.addColorStop(0.7, '#2a120a'); g.addColorStop(1, '#5a1e08');
  c.fillStyle = g; c.fillRect(0, 0, VW, VH);
  if (SPR.fortress) { c.globalAlpha = 0.35; const sc = Math.min(VW, VH) / 260 * 0.9; c.drawImage(SPR.fortress, VW / 2 - 150 * sc, VH * 0.62 - 130 * sc, 300 * sc, 260 * sc); c.globalAlpha = 1; }
  c.globalCompositeOperation = 'lighter';
  for (const e of embers) { e.y -= e.v * rdt; e.x += Math.sin(e.y * 20) * 0.0005; if (e.y < 0) { e.y = 1; e.x = Math.random(); } c.fillStyle = `rgba(255,${120 + e.s * 40 | 0},40,${0.4 + e.s * 0.2})`; c.beginPath(); c.arc(e.x * VW, e.y * VH, e.s, 0, TAU); c.fill(); }
  c.globalCompositeOperation = 'source-over';
}

// ---------- 루프 ----------
let last = performance.now(), fpsAcc = 0, fpsN = 0;
function frame(ts) {
  const rdt = Math.min(0.05, Math.max(0, (ts - last) / 1000)); last = ts;
  try {
    if (G.title || !S) renderTitleBg(rdt);
    else {
      if (G.cine) { cineTick(rdt); requestAnimationFrame(frame); return; } // 컷씬: 게임은 멈추고 장면만 그린다
      if (G.talk) G.talk.t += rdt;
      const paused = anyModal();
      if (!paused) {
        const dt = rdt * G.timeScale * (G.wheel ? 0.25 : 1);
        // 큰 프레임은 나눠서 처리
        const steps = dt > 0.034 ? 2 : 1;
        for (let i = 0; i < steps; i++) update(dt / steps, rdt);
        S.stats.playTime += rdt;
        G.saveT += rdt; if (G.saveT > 30) { G.saveT = 0; saveGame(); }
      }
      G.savedFlash = Math.max(0, (G.savedFlash || 0) - rdt);
      render(rdt);
      updateHud(rdt); drawMinimap(rdt); updateInvHud(rdt); updateTutor(rdt);
      if (G.panel) { G.panelT = (G.panelT || 0) - rdt; if (G.panelT <= 0) { G.panelT = 0.5; const ae = document.activeElement; if (!(ae && ae.tagName === 'SELECT' && $('panel').contains(ae))) renderPanel(); } }
    }
    fpsAcc += rdt; fpsN++; if (fpsAcc > 1) { G.fps = Math.round(fpsN / fpsAcc); fpsAcc = 0; fpsN = 0; const fe = $('fps'); if (fe) fe.textContent = `${G.fps} FPS · 적 ${G.enemies.length}`; }
  } catch (err) { console.error(err); }
  requestAnimationFrame(frame);
}

// ---------- 부트 ----------
function boot() {
  resize();
  buildAllArt(); buildAllArt2(); buildArt3(); buildGroundTextures(); buildBiomeDecor(); buildTerrainArt(); buildHumanSprites(); buildProdSprites(); prodIconAlias(); buildMerchantSprites(); buildDungeonSprites(); buildPickSprites(); buildTurretArt(); buildGunHeld(); buildFoeSprites(); buildFoe2Sprites(); buildFacilitySprites(); buildFortressSprite({});
  applyCursorSettings(); SFX.on = SETTINGS.sound;
  $('newbtn').onclick = () => { SFX.init(); newGameStart(); };
  $('contbtn').onclick = () => { SFX.init(); if (loadGame()) startGame(true); else notify('저장 데이터를 읽을 수 없다.', 'bad'); };
  $('resume').onclick = closePause;
  $('savebtn').onclick = () => { saveGame(); notify('세계를 저장했다.', 'good'); };
  $('helpbtn').onclick = () => { closePause(); toggleHelp(true); };
  $('helpclose').onclick = () => toggleHelp(false);
  $('newgame').onclick = () => { $('confirmnew').style.display = 'block'; };
  $('newyes').onclick = () => { saveGame(true); closePause(); S = null; showTitle(); newGameStart(); };
  $('newno').onclick = () => { $('confirmnew').style.display = 'none'; };
  $('titlebtn').onclick = () => { saveGame(true); closePause(); showTitle(); };
  $('pclose').onclick = closePanel;
  $('mclose').onclick = closeMap;
  $('mapbtn').onclick = () => G.mapOpen ? closeMap() : openMap();
  $('menubtn').onclick = () => openPause();
  $('ab_dash').onclick = doDash; $('ab_q').onclick = doNova; $('ab_r').onclick = doUltimate;
  $('ab_e').onclick = () => placeBeacon(S.player.x, S.player.y);
  $('ab_b').onclick = doRecall; $('ab_k').onclick = () => { if (S && !G.title && !anyModal()) G.dive ? diveEmergency() : G.vehAim ? (G.vehAim = null) : vehToggle(); };
  $('jclose').onclick = closeJournal; $('cclose').onclick = closeColony;
  $('jbtn').onclick = () => G.journalOpen ? closeJournal() : openJournal();
  $('cbtn').onclick = () => G.colonyOpen ? closeColony() : openColony();
  $('radio').onclick = skipRadio;
  $('sclose').onclick = closeShop;
  $('labhud').onclick = () => G.researchOpen ? closeResearch() : openResearch();
  $('rclose').onclick = closeResearch; $('rbtn').onclick = () => G.researchOpen ? closeResearch() : openResearch();
  // 큰 지도: 클릭 = 영토 선택, 끌기 = 이동, 휠 = 확대/축소
  const mcv = $('mapcv'), mapPt = e => { const r = mcv.getBoundingClientRect(), w = G.mapWinCur || { x0: 0, y0: 0, s: WORLD }; return { x: w.x0 + (e.clientX - r.left) / r.width * w.s, y: w.y0 + (e.clientY - r.top) / r.height * w.s, r }; };
  mcv.onmousedown = e => { G.mapDrag = { x: e.clientX, y: e.clientY, cx: G.mapCx, cy: G.mapCy, moved: false }; };
  mcv.onmousemove = e => { const d = G.mapDrag; if (!d || !(e.buttons & 1)) return; const r = mcv.getBoundingClientRect(), w = G.mapWinCur, k = w.s / r.width; if (Math.abs(e.clientX - d.x) + Math.abs(e.clientY - d.y) > 5) d.moved = true; if (d.moved) { G.mapCx = d.cx - (e.clientX - d.x) * k; G.mapCy = d.cy - (e.clientY - d.y) * k; renderMap(); } };
  mcv.onclick = e => { if (G.mapDrag && G.mapDrag.moved) { G.mapDrag = null; return; } G.mapDrag = null; const p = mapPt(e), hb = baseAtMap(p.x, p.y, 16 * G.mapWinCur.s / p.r.width); G.mapPick = hb ? hb.id : null; G.mapSel = sectorAt(clamp(p.x, 0, WORLD - 1), clamp(p.y, 0, WORLD - 1)); renderMap(); };
  mcv.addEventListener('wheel', e => { e.preventDefault(); e.stopPropagation(); const p = mapPt(e); const z = clamp((G.mapZ ?? 5) + (e.deltaY < 0 ? 1 : -1), 0, MAP_ZOOMS.length - 1); if (z === G.mapZ) return; const w0 = G.mapWinCur, fx = (p.x - w0.x0) / w0.s, fy = (p.y - w0.y0) / w0.s; G.mapZ = z; const s = MAP_ZOOMS[z]; G.mapCx = p.x - fx * s + s / 2; G.mapCy = p.y - fy * s + s / 2; renderMap(); }, { passive: false });
  document.addEventListener('visibilitychange', () => { if (document.hidden && S && !G.title) saveGame(true); });
  window.addEventListener('beforeunload', () => { if (S && !G.title) saveGame(true); });
  showTitle();
  requestAnimationFrame(frame);
}
boot();
