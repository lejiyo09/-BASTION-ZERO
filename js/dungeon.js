'use strict';
// ============================================================
// 숨겨진 던전 — 세계 곳곳의 지하 입구. 들어가면 별도 공간(인스턴스)으로 전환된다.
// 안에 있는 동안 바깥 세계는 멈춘다. 방 3개 돌파 → 수문장 → 보상 상자 → 귀환.
// 발견: 근접(220) · 정찰병 보고 · 상인 지도 조각
// ============================================================
const DUNGEONS = [
  { id: 'lab', name: '봉인된 지하 실험실', biome: 'city', mobs: ['swarm', 'spitter', 'flyer', 'burrower'], warden: '실험체 X-9',
    floor: ['#22262b', '#2b3036', '#1a1d21'], wall: ['#4a5058', '#2a2e34'], trim: '#7fe0ff', light: 'rgba(127,224,255,0.55)',
    lore: '봉인 문 안쪽 벽에 남은 기록: "ORPHEUS 지하 3층. 공명 시험 개체 X-9 격리. 전원이 끊기면 문이 열린다. 절대 전원을 끊지 말 것." — 문은 이미 열려 있었다.' },
  { id: 'vault', name: '얼어붙은 저장고', biome: 'snow', mobs: ['swarm', 'brute', 'spitter'], warden: '서리 관리자',
    floor: ['#3a4650', '#46545e', '#2c363e'], wall: ['#9fb4c4', '#5a6a78'], trim: '#c8f0ff', light: 'rgba(200,240,255,0.5)',
    lore: '종자 저장고 관리 일지: "냉각 장치는 백 년을 버틴다. 우리가 돌아오지 못해도 씨앗은 남는다." 얼음 속 씨앗 상자들은 아직 차갑다.' },
  { id: 'hive', name: '뿌리 깊은 군락굴', biome: 'forest', mobs: ['swarm', 'bloater', 'burrower', 'spitter'], warden: '군락 여왕',
    floor: ['#24301c', '#2e3c22', '#1a2414'], wall: ['#4a3a24', '#2a2014'], trim: '#9be15d', light: 'rgba(155,225,93,0.5)',
    lore: '뿌리에 얽힌 조사대의 녹음기: "군락은 숲을 먹는 게 아니다. 숲과 하나가 되려는 거다. 여왕이 그 중심에서 노래한다."' },
  { id: 'forge', name: '잠든 용광로 갱도', biome: 'volcano', mobs: ['swarm', 'brute', 'flyer', 'bloater'], warden: '용광로 파수꾼',
    floor: ['#2e221c', '#3a2a20', '#22180f'], wall: ['#6a4a32', '#3a2618'], trim: '#ff9a4a', light: 'rgba(255,150,60,0.55)',
    lore: '갱도 입구 명판: "제7 용광로 — 바스티온 계획 장갑판 생산." 바스티온 제로의 장갑은 여기서 태어났다.' },
  // 변경 오지(바깥 고리)의 던전 4종 — 신종 개체가 주력. 수문장마다 고유 패턴(twist)
  { id: 'armory', outer: true, name: '버려진 무기고', biome: 'city', mobs: ['swarm', 'shieldbug', 'artillery', 'brute'], warden: '무장 해체자', twist: 'barrage',
    floor: ['#2a2c26', '#33362e', '#1e201b'], wall: ['#5a5e4a', '#33362a'], trim: '#ffd36a', light: 'rgba(255,211,106,0.5)',
    lore: '무기고 출입 기록: "방위군 제3 보급창. 마지막 반출 — 전량. 남은 것은 시험 사격용 표적뿐." 표적들에는 이빨 자국이 있었다.' },
  { id: 'reactor', outer: true, name: '정지된 공명로', biome: 'volcano', mobs: ['swarm', 'disruptor', 'sapper', 'flyer'], warden: '노심 감시체', twist: 'pulse',
    floor: ['#1c1a24', '#24202e', '#14121a'], wall: ['#4a3a5a', '#2a2034'], trim: '#c27aff', light: 'rgba(194,122,255,0.55)',
    lore: '제어실 경고판: "공명로 출력 0%. 재가동 금지 — ORPHEUS 승인 필요." 노심은 꺼져 있었지만 벽은 아직 따뜻했다.' },
  { id: 'mine', outer: true, name: '무너진 결정 광산', biome: 'snow', mobs: ['swarm', 'burrower', 'splitter', 'brute'], warden: '광맥 포식자', twist: 'cavein',
    floor: ['#2a2e34', '#343a42', '#1e2226'], wall: ['#6a7480', '#3a4048'], trim: '#9fe6ff', light: 'rgba(159,230,255,0.5)',
    lore: '광부의 마지막 쪽지: "결정이 노래를 한다. 갱도를 더 파면 노래가 커진다. 반장은 멈추지 않았다." 갱도 끝은 안쪽에서 무너져 있었다.' },
  { id: 'undercity', outer: true, name: '가라앉은 지하 도시', biome: 'forest', mobs: ['swarm', 'splitter', 'spitter', 'shieldbug'], warden: '하수의 군주', twist: 'brood',
    floor: ['#22281e', '#2a3226', '#181c14'], wall: ['#4a5040', '#2a3024'], trim: '#a6e05a', light: 'rgba(166,224,90,0.5)',
    lore: '지하철 역 게시판: "지상이 안정될 때까지 모든 시민은 지하 구역에 머무를 것." 게시판 아래에 누군가 덧붙였다: "지상은 안정되지 않았다. 지하도."' },
];
const DG = {}; DUNGEONS.forEach(d => DG[d.id] = d);
const DG_X0 = 625, DG_Y = 1225, DG_STEP = 1000, DG_HW = 380, DG_HH = 300, DG_T = 80, DG_GAP = 80;

function dungeonNormalize() { S.dungeon = Object.assign({ found: {}, clear: {} }, S.dungeon || {}); }
function dungeonPoi(id) { return G.poi && G.poi.find(p => p.k === 'dungeon' && p.id === id); }
// genPOI 끝에서 호출: 시드로만 정해지는 입구 위치 (전용 난수열 — 기존 지점 위치는 바뀌지 않는다)
function genDungeonPOI(poi) {
  const rng = mulberry32((S.seed ^ 0x1d0c4e55) >>> 0);
  S.dungeon = S.dungeon || {}; const saved = S.dungeon.pos = S.dungeon.pos || {}; // 한 번 정해진 입구는 저장해 고정 (건물이 늘어도 움직이지 않게)
  for (const d of DUNGEONS) {
    const secs = SECTORS.map((m, i) => i).filter(i => (d.outer ? SECTORS[i].outer && SECTORS[i].k15 !== undefined : SECTORS[i].c25 !== undefined) && SECTORS[i].biome === d.biome && !SECTORS[i].start && !SECTORS[i].core && !SECTORS[i].relay && !SECTORS[i].lair);
    const sec = secs[Math.floor(rng() * secs.length)], o = sectorOrigin(sec), s = S.sectors[sec];
    let best = null;
    for (let t = 0; t < 60; t++) {
      const x = o.x + 380 + rng() * (SECT - 760), y = o.y + 380 + rng() * (SECT - 760);
      if (d2(x, y, s.site.x, s.site.y) < 400 * 400) continue;
      if (s.nests.some(n => d2(n.x, n.y, x, y) < 380 * 380) || s.caches.some(c => d2(c.x, c.y, x, y) < 200 * 200)) continue;
      if (s.survivor && d2(s.survivor.x, s.survivor.y, x, y) < 200 * 200) continue;
      if (poi.some(p => d2(p.x, p.y, x, y) < (p.r + 260) ** 2)) continue;
      if (d.outer && S.bldPos && Object.values(S.bldPos).some(b => Math.abs(b.x - x) < 420 && Math.abs(b.y - y) < 380)) continue; // 기존 저장의 건물과 겹치지 않게
      best = { x, y }; break;
    }
    if (!best) best = { x: o.x + SECT * 0.3, y: o.y + SECT * 0.7 };
    const sv = saved[d.id];
    if (sv && SECTORS[sv.sec]) poi.push({ k: 'dungeon', id: d.id, sec: sv.sec, x: sv.x, y: sv.y, r: 110 });
    else { saved[d.id] = { sec, x: Math.round(best.x), y: Math.round(best.y) }; poi.push({ k: 'dungeon', id: d.id, sec, x: best.x, y: best.y, r: 110 }); }
  }
}

// ---------- 바깥 세계: 발견 · 진입 ----------
function updateDungeonWorld(dt) {
  if (G.dg) return;
  const P = S.player;
  for (const d of DUNGEONS) {
    if (S.dungeon.found[d.id]) continue;
    const p = dungeonPoi(d.id); if (!p) continue;
    if (d2(p.x, p.y, P.x, P.y) < 220 * 220) {
      S.dungeon.found[d.id] = true; addFx('ring', p.x, p.y, 120, d.trim);
      logEvent(`숨겨진 던전 발견: 「${d.name}」 (${SECTORS[p.sec].name})`, 'good');
      if (!S.dungeon.met) { S.dungeon.met = true; radio('lumen', '사령관, 발밑에서 빈 공간이 감지됩니다. 오래된 지하 시설이에요. 들어가면 지상과 통신이 끊기니 준비하고 들어가세요.'); }
      saveGame(true);
    }
  }
}
function dungeonWorldInteracts(cand) {
  for (const d of DUNGEONS) {
    if (!S.dungeon.found[d.id]) continue;
    const p = dungeonPoi(d.id); if (!p) continue;
    const n = S.dungeon.clear[d.id] || 0;
    cand(p.x, p.y, 110, `[F] 숨겨진 던전 진입: ${d.name}${n ? ` (돌파 ${n}회)` : ''} (유지)`, () => startChannel(1.2, `${d.name}(으)로 내려가는 중…`, () => enterDungeon(d.id)), true);
  }
}
function buildDungeonSprites() {
  SPR.dgate = {};
  for (const d of DUNGEONS) SPR.dgate[d.id] = mk(120, 100, (g) => { g.translate(60, 54);
    g.fillStyle = 'rgba(0,0,0,0.45)'; g.beginPath(); g.ellipse(4, 8, 54, 34, 0, 0, TAU); g.fill();
    g.fillStyle = lg(g, -50, -30, 50, 30, [[0, d.wall[0]], [1, d.wall[1]]]);
    g.beginPath(); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU, r = (i % 2 ? 46 : 50) + Math.sin(i * 7) * 3; g.lineTo(Math.cos(a) * r, Math.sin(a) * r * 0.68); } g.closePath(); g.fill(); g.strokeStyle = '#120c08'; g.lineWidth = 2; g.stroke();
    g.fillStyle = '#060404'; g.beginPath(); g.ellipse(0, 2, 30, 19, 0, 0, TAU); g.fill();
    g.fillStyle = rg(g, 0, 4, 0, 28, [[0, d.light.replace(/[\d.]+\)$/, '0.55)')], [1, 'rgba(0,0,0,0)']]); g.beginPath(); g.ellipse(0, 2, 28, 18, 0, 0, TAU); g.fill();
    // 계단
    g.strokeStyle = 'rgba(255,255,255,0.12)'; g.lineWidth = 2; for (let k = 0; k < 4; k++) { g.beginPath(); g.ellipse(0, 6 + k * 3, 22 - k * 4, 6 - k, 0, 0, Math.PI); g.stroke(); }
    // 룬
    g.strokeStyle = d.trim; g.lineWidth = 1.6; for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + 0.3, x = Math.cos(a) * 40, y = Math.sin(a) * 27; g.beginPath(); g.moveTo(x - 3, y - 3); g.lineTo(x + 3, y); g.lineTo(x - 2, y + 3); g.stroke(); }
  });
  SPR.dchest = mk(64, 52, (g) => { g.translate(32, 28);
    g.fillStyle = 'rgba(0,0,0,0.4)'; g.fillRect(-24, 10, 52, 10);
    g.fillStyle = lg(g, 0, -18, 0, 18, [[0, '#8a5a2a'], [1, '#4a2a10']]); g.beginPath(); g.roundRect(-26, -12, 52, 30, 4); g.fill(); g.strokeStyle = '#1a0c04'; g.lineWidth = 2; g.stroke();
    g.fillStyle = lg(g, 0, -22, 0, -6, [[0, '#a8743a'], [1, '#6a4218']]); g.beginPath(); g.moveTo(-26, -8); g.quadraticCurveTo(0, -26, 26, -8); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#d8a84a'; for (const x of [-18, 16]) g.fillRect(x, -16, 4, 32); g.fillRect(-26, 0, 52, 3);
    g.fillStyle = '#ffd36a'; g.fillRect(-4, -6, 8, 9); g.fillStyle = '#3a2008'; g.fillRect(-1, -3, 2, 4);
  });
  SPR.dchestO = mk(64, 52, (g) => { g.translate(32, 28);
    g.fillStyle = lg(g, 0, -18, 0, 18, [[0, '#8a5a2a'], [1, '#4a2a10']]); g.beginPath(); g.roundRect(-26, -6, 52, 24, 4); g.fill(); g.strokeStyle = '#1a0c04'; g.lineWidth = 2; g.stroke();
    g.fillStyle = '#120a04'; g.fillRect(-22, -6, 44, 6); g.fillStyle = '#6a4218'; g.fillRect(-26, -22, 52, 10); g.strokeRect(-26, -22, 52, 10);
  });
  SPR.dtile = {};
  for (const d of DUNGEONS) {
    const t = document.createElement('canvas'); t.width = t.height = 128; const g = t.getContext('2d'), rr = mulberry32(d.id.length * 977);
    g.fillStyle = d.floor[0]; g.fillRect(0, 0, 128, 128);
    for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) { g.fillStyle = rr() < 0.5 ? d.floor[1] : d.floor[0]; g.fillRect(x * 64 + 2, y * 64 + 2, 60, 60); g.strokeStyle = d.floor[2]; g.lineWidth = 2; g.strokeRect(x * 64 + 1, y * 64 + 1, 62, 62); }
    for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(0,0,0,${0.08 + rr() * 0.12})`; g.fillRect(rr() * 128, rr() * 128, 2 + rr() * 4, 2 + rr() * 3); }
    g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 1; g.beginPath(); let x = rr() * 128, y = rr() * 128; g.moveTo(x, y); for (let i = 0; i < 5; i++) { x += (rr() - 0.5) * 40; y += (rr() - 0.5) * 40; g.lineTo(x, y); } g.stroke();
    SPR.dtile[d.id] = t;
  }
}
function drawDungeonEntrances(c, v) {
  for (const d of DUNGEONS) {
    const p = dungeonPoi(d.id); if (!p || p.x < v.x0 - 120 || p.x > v.x1 + 120 || p.y < v.y0 - 120 || p.y > v.y1 + 120) continue;
    if (!S.dungeon.found[d.id]) {
      // 미발견: 땅의 갈라진 틈과 희미한 빛만 보인다
      c.strokeStyle = 'rgba(0,0,0,0.55)'; c.lineWidth = 3; c.beginPath(); c.moveTo(p.x - 34, p.y - 6); c.lineTo(p.x - 10, p.y + 4); c.lineTo(p.x + 6, p.y - 8); c.lineTo(p.x + 30, p.y + 6); c.stroke();
      c.globalCompositeOperation = 'lighter'; glow(c, p.x, p.y, 26 + Math.sin(G.t * 2.2) * 6, d.light.replace(/[\d.]+\)$/, '0.22)')); c.globalCompositeOperation = 'source-over';
      continue;
    }
    spr(c, SPR.dgate[d.id], p.x, p.y);
    c.globalCompositeOperation = 'lighter'; glow(c, p.x, p.y, 40 + Math.sin(G.t * 3) * 5, d.light); c.globalCompositeOperation = 'source-over';
    c.font = 'bold 12px "Noto Sans KR",sans-serif'; c.textAlign = 'center'; c.lineWidth = 3; c.strokeStyle = 'rgba(0,0,0,0.85)';
    const lab = d.name + (S.dungeon.clear[d.id] ? ' ✓' : ''); c.strokeText(lab, p.x, p.y - 46); c.fillStyle = d.trim; c.fillText(lab, p.x, p.y - 46);
  }
}

// ---------- 인스턴스 진입 / 귀환 ----------
const roomCx = i => DG_X0 + i * DG_STEP;
function enterDungeon(id) {
  const d = DG[id], P = S.player; if (G.dg || P._down) return;
  G.build = null; closePanel && closePanel(); if (G.shopOpen) closeShop();
  const st = {
    enemies: G.enemies, projs: G.projs, pickups: G.pickups, fx: G.fx, bolts: G.bolts, texts: G.texts, patches: G.patches, clouds: G.clouds, tele: G.tele, mines: G.mines,
    circles: OBST.circles.slice(), rects: OBST.rects.slice(), haz: G.haz, lava: G.lava, decor: G.decor, landmarks: G.landmarks,
    beacon: G.beacon, boss: G.boss, guardian: G.guardian, core: G.core, raid: G.raid, timers: timers.splice(0), track: S.track, px: P.x, py: P.y, trRoute: G.trRoute,
  };
  G.dgStash = st;
  G.enemies = []; G.projs = []; G.pickups = []; G.fx = []; G.bolts = []; G.texts = []; G.patches = []; G.clouds = []; G.tele = []; G.mines = [];
  G.zones = []; G.thrown = []; G.lures = []; G.tethers = []; G.chakrams = [];
  G.haz = []; G.lava = []; G.decor = []; G.landmarks = [];
  G.beacon = null; G.boss = null; G.guardian = null; G.core = null; G.raid = null; G.trRoute = null; S.track = null;
  OBST.circles.length = 0; OBST.rects.length = 0;
  const lvl = (S.dungeon.clear[id] || 0);
  G.dg = { id, room: 0, phase: 'hub', wave: 0, waveT: 0, doors: [], chest: null, lvl, tier: dungeonThreat(lvl), wT: 0 };
  // 방과 통로
  const wall = (x, y, w, h) => addRectObs(x, y, w, h, 'dwall');
  for (let i = 0; i < 4; i++) {
    const cx = roomCx(i), Y = DG_Y, W = DG_HW * 2 + DG_T * 2;
    wall(cx, Y - DG_HH - DG_T / 2, W, DG_T); wall(cx, Y + DG_HH + DG_T / 2, W, DG_T);
    const side = (sx, open) => { if (!open) { wall(sx, Y, DG_T, DG_HH * 2); return; } const hlen = DG_HH - DG_GAP; wall(sx, Y - DG_GAP - hlen / 2, DG_T, hlen); wall(sx, Y + DG_GAP + hlen / 2, DG_T, hlen); };
    side(cx - DG_HW - DG_T / 2, i > 0); side(cx + DG_HW + DG_T / 2, i < 3);
    if (i < 3) { const x0 = cx + DG_HW, x1 = roomCx(i + 1) - DG_HW, mx = (x0 + x1) / 2; wall(mx, Y - DG_GAP - DG_T / 2, x1 - x0, DG_T); wall(mx, Y + DG_GAP + DG_T / 2, x1 - x0, DG_T); }
    // 기둥
    const pil = DG_THEME[id] ? [] : i === 3 ? [[-260, -180], [260, -180], [-260, 180], [260, 180]] : i ? [[-190, -130], [190, 130], [-190, 130], [190, -130]].slice(0, 2 + (i + lvl) % 3) : [];
    for (const [px, py] of pil) addCircleObs(cx + px, Y + py, 34, 'dpillar');
  }
  for (let i = 0; i < 3; i++) G.dg.doors.push(null);
  dgThemeSetup(id);
  bakeStatic(); rebuildNav();
  P.x = roomCx(0) - 150; P.y = DG_Y; P._iframe = 1.5; G.channel = null;
  for (const r of compActive ? compActive() : []) { r._x = P.x + rand(-60, 60); r._y = P.y + rand(40, 80); }
  G.cam.x = P.x; G.cam.y = P.y; G.flash = 0.8;
  SFX.play('alarm');
  logEvent(`던전 진입: ${d.name}${lvl ? ` (재도전 ${lvl}회째 — 적이 강해졌다)` : ''}`, 'info');
  notify('지하로 내려왔다. 지상 세계는 멈춰 있다 — 보상 상자를 열거나 입구 포털로 돌아갈 수 있다.', 'info');
}
// 던전 위협: 이야기 진행 · 복구한 중계탑(세계 진행) · 던전 단계 — 플레이어 성장 수치와 무관
function dungeonThreat(lvl) { return Math.min(98, 32 + (S.story.ch || 0) * 14 + relaysDone() * 4 + lvl * 8); }
function closeDoor(i) { const dg = G.dg; if (dg.doors[i]) return; const x = (roomCx(i) + DG_HW + roomCx(i + 1) - DG_HW) / 2; dg.doors[i] = addRectObs(x, DG_Y, 40, DG_GAP * 2, 'ddoor'); bakeStatic(); }
function openDoor(i) { const dg = G.dg, o = dg.doors[i]; if (!o) return; const k = OBST.rects.indexOf(o); if (k >= 0) OBST.rects.splice(k, 1); dg.doors[i] = null; addFx('ring', o.x, o.y, 90, DG[dg.id].trim); bakeStatic(); SFX.play('pick'); }
function exitDungeon(why) {
  const dg = G.dg, st = G.dgStash; if (!dg || !st) return;
  const P = S.player, p = dungeonPoi(dg.id);
  const leftItems = G.pickups.filter(q => q.k === 'item');
  G.enemies = st.enemies; G.projs = st.projs; G.pickups = st.pickups; G.fx = st.fx; G.bolts = st.bolts; G.texts = st.texts; G.patches = st.patches; G.clouds = st.clouds; G.tele = st.tele; G.mines = st.mines;
  OBST.circles.length = 0; OBST.rects.length = 0; OBST.circles.push(...st.circles); OBST.rects.push(...st.rects);
  G.haz = st.haz; G.lava = st.lava; G.decor = st.decor; G.landmarks = st.landmarks;
  G.beacon = st.beacon; G.boss = st.boss; G.guardian = st.guardian; G.core = st.core; G.raid = st.raid; S.track = st.track; G.trRoute = null;
  timers.length = 0; timers.push(...st.timers);
  G.dg = null; G.dgStash = null; G.dgBoss = null; G.dgExitReq = null; G.channel = null;
  G.zones = []; G.thrown = []; G.lures = []; G.tethers = []; G.chakrams = [];
  // 던전 바닥에 남은 장비는 입구 앞으로 옮겨진다 (잃지 않음)
  leftItems.forEach((q, i) => { q.x = p.x + Math.cos(i * 1.3) * (60 + i * 6); q.y = p.y + 130 + Math.sin(i * 1.3) * 30; G.pickups.push(q); });
  if (leftItems.length) notify(`던전에 남긴 장비 ${leftItems.length}개가 입구 앞에 놓였다.`, 'info');
  bakeStatic(); rebuildNav();
  if (why !== 'down') { P.x = p.x; P.y = p.y + 90; P._iframe = 2; G.cam.x = P.x; G.cam.y = P.y; G.flash = 0.6; }
  for (const r of compActive()) { r._x = P.x + rand(-60, 60); r._y = P.y + rand(30, 70); }
  if (why === 'down') logEvent(`던전에서 쓰러졌다 — ${DG[dg.id].name} 탐사 실패. 진행 상황은 사라졌다.`, 'bad');
  else if (why === 'clear') logEvent(`${DG[dg.id].name}에서 귀환했다.`, 'good');
  else logEvent(`${DG[dg.id].name}에서 철수했다. (보상 없음)`, 'info');
  saveGame(true);
}

// ---------- 인스턴스 진행 ----------
function dgAlive() { let n = 0; for (const e of G.enemies) if (!e.dead) n++; return n; }
function dgSpawnWave(room, n, types) {
  const dg = G.dg, cx = roomCx(room), P = S.player;
  for (let k = 0; k < n; k++) {
    let x, y, t = 0;
    do { x = cx + rand(-DG_HW + 50, DG_HW - 50); y = DG_Y + rand(-DG_HH + 50, DG_HH - 50); t++; } while (t < 30 && (d2(x, y, P.x, P.y) < 260 * 260 || navAt(x, y) === 1));
    const type = types[k % types.length];
    dg.pending = (dg.pending || 0) + 1;
    G.tele.push({ k: 'circle', x, y, r: 30, t: 0.7 + k * 0.05, t0: 0.7 + k * 0.05, fn: () => { if (!G.dg) return; G.dg.pending--; const e = spawnEnemy(type, x, y, dg.tier); if (e) { e.dg = true; addFx('ring', x, y, 40, DG[dg.id].trim); } } });
  }
}
const ROOM_WAVES = { 1: [8, 11], 2: [10, 13, 15] };
// 던전 안쪽(방 4개 + 사이 통로)인지. pad: 벽에서 떨어진 여유
function dgInside(x, y, pad) {
  if (Math.abs(y - DG_Y) < DG_HH - pad) for (let i = 0; i < 4; i++) if (Math.abs(x - roomCx(i)) < DG_HW - pad) return true;
  if (Math.abs(y - DG_Y) < DG_GAP - pad && x > roomCx(0) && x < roomCx(3)) return true; // 통로
  return false;
}
// 가까운 빈 바닥: 장애물(소품·문)과 겹치지 않고, spread 면 다른 떨어진 물건과도 떨어지게
function dgFreeSpot(x, y, spread, pad) {
  const free = (px, py) => {
    if (!dgInside(px, py, pad)) return false;
    if (navAt(px, py) === 1) return false;
    const o = { x: px, y: py }; if (pushOutStatic(o, 20)) return false;
    if (spread) for (const q of G.pickups) if (q.dgOk && d2(q.x, q.y, px, py) < 30 * 30) return false;
    return true;
  };
  if (free(x, y)) return { x, y };
  for (let R = 30; R <= 600; R += 30) {
    let best = null, bd = Infinity;
    const n = Math.max(8, Math.round(R / 12));
    for (let k = 0; k < n; k++) { const a = k / n * TAU, px = x + Math.cos(a) * R, py = y + Math.sin(a) * R; if (!free(px, py)) continue; const d = d2(px, py, S.player.x, S.player.y); if (d < bd) { bd = d; best = { x: px, y: py }; } }
    if (best) return best;
  }
  return null;
}
// 매 프레임: 벽 밖(어두운 곳)·벽 속의 적은 가까운 바닥으로, 떨어진 물건은 소품과 겹치지 않는 바닥으로
function dgKeepInside() {
  for (const e of G.enemies) {
    if (e.dead || dgInside(e.x, e.y, 0)) continue;
    const c = dgFreeSpot(e.x, e.y, false, 24);
    if (c) { e.x = c.x; e.y = c.y; e.vx = 0; e.vy = 0; e.path = null; } else e.dead = true;
  }
  for (const p of G.pickups) {
    if (p.dgOk) continue;
    const c = dgFreeSpot(p.x, p.y, true, 30) || dgFreeSpot(p.x, p.y, false, 30);
    if (c) { p.x = c.x + rand(-5, 5); p.y = c.y + rand(-5, 5); }
    p.vx = 0; p.vy = 0; p.dgOk = 1;
  }
}
function updateDungeon(dt) {
  const dg = G.dg, d = DG[dg.id], P = S.player;
  dgKeepInside();
  // 방 진입 감지
  const inRoom = i => Math.abs(P.x - roomCx(i)) < DG_HW - 40 && Math.abs(P.y - DG_Y) < DG_HH;
  dgUpdateTheme(dt);
  if ((dg.phase === 'hub' || dg.phase === 'clear') && dg.room < 3 && inRoom(dg.room + 1)) {
    dg.room++; closeDoor(dg.room - 1);
    if (dg.room < 3) { dg.phase = 'fight'; dg.wave = 0; dg.waveT = 0.6; if (dgRoomDef(dg.room)) dgRoomEnter(dg.room); else notify(`${dg.room}번 방 — 적을 모두 처치하라`, 'warn'); }
    else { dg.phase = 'boss'; if (dgRoomDef(3)) dgRoomEnter(3); spawnWarden(); }
  }
  if (dg.phase === 'fight' && !dgObjUpdate(dt)) {
    const waves = ROOM_WAVES[dg.room], add = Math.floor(relaysDone() / 2) + dg.lvl, tw = dgRoomWaves(dg.room);
    if (dg.waveT > 0) { dg.waveT -= dt; if (dg.waveT <= 0) { const mobs = d.mobs.slice(); dgSpawnWave(dg.room, waves[dg.wave] + add, tw ? tw[Math.min(dg.wave, tw.length - 1)] : dg.wave === waves.length - 1 ? mobs : mobs.slice(0, 2)); dg.wave++; notify(`습격 ${dg.wave}/${waves.length}`, 'info'); } }
    else if (!dg.pending && dgAlive() === 0) {
      if (dg.wave < waves.length) dg.waveT = 2.2;
      else { dg.phase = 'clear'; dg.cleared = dg.cleared || {}; dg.cleared[dg.room] = true; openDoor(dg.room); openDoor(dg.room - 1); notify(`${dgRoomDef(dg.room) ? dgRoomDef(dg.room).name : dg.room + '번 방'} 돌파! 다음 문이 열렸다.`, 'good'); SFX.play('level'); for (let k = 0; k < 4; k++) dropPickup('scrap', P.x + rand(-40, 40), P.y + rand(-40, 40), 5); }
    }
  }
  if (dg.phase === 'boss') {
    const b = G.dgBoss;
    if (b && b.dead) { G.dgBoss = null; dg.phase = 'loot'; openDoor(2); dg.chest = { x: roomCx(3), y: DG_Y, open: false }; for (const e of G.enemies) if (!e.dead && e.dg) killEnemy(e, 'phys', 'env'); logEvent(`수문장 「${DG_THEME[dg.id] ? DG_THEME[dg.id].boss.name : d.warden}」 처치!`, 'good'); radio('lumen', '반응 소멸. 사령관, 안쪽에 무언가 보관되어 있어요.'); SFX.play('level'); }
    else if (b) updateWarden(b, dt);
  }
}
function spawnWarden() {
  if (DG_THEME[G.dg.id]) return dgSpawnBoss();
  const dg = G.dg, d = DG[dg.id], cx = roomCx(3);
  const e = spawnEnemy('brute', cx + 180, DG_Y, dg.tier, true); if (!e) return;
  const m = 7 + dg.lvl * 2 + (S.story.ch || 0) * 2; e.hp *= m; e.maxhp *= m; e.r *= 1.3; e.dmg *= 1.2; e.warden = true; e.dg = true; e.wname = d.warden; e.wT = 3; e.sT = 7; e.enr = false;
  G.dgBoss = e; G.shake = 12; SFX.play('roar');
  notify(`수문장 「${d.warden}」 출현!`, 'bad');
}
function updateWarden(b, dt) {
  if (DG_THEME[G.dg.id]) return dgUpdateBoss(b, dt);
  const dg = G.dg, d = DG[dg.id], P = S.player;
  b.wT -= dt; b.sT -= dt;
  if (!b.enr && b.hp < b.maxhp * 0.5) { b.enr = true; b.spd *= 1.3; addText(b.x, b.y - 60, '격노!', '#ff5a3a', 1.6); notify(`${d.warden} 격노 — 공격이 빨라진다`, 'warn'); }
  if (b.wT <= 0 && !P._down) {
    b.wT = b.enr ? 4.5 : 6.5;
    const n = b.enr ? 3 : 1;
    for (let k = 0; k < n; k++) {
      const x = P.x + (k ? rand(-160, 160) : 0), y = P.y + (k ? rand(-120, 120) : 0), dmg = 18 + dg.tier * 0.35;
      G.tele.push({ k: 'circle', x, y, r: 120, t: 1.1, t0: 1.1, fn: () => { if (!G.dg) return; addFx('boom', x, y, 120, d.trim); SFX.play('boom'); if (d2(P.x, P.y, x, y) < 125 * 125) hurtPlayer(dmg); for (const r of compActive()) if (d2(r._x, r._y, x, y) < 125 * 125) { r.hp -= dmg; if (r.hp <= 0) companionDown(r); } } });
    }
  }
  if (b.sT <= 0) { b.sT = b.enr ? 9 : 12; dgSpawnWave(3, 3 + Math.floor(dg.lvl / 2), [d.mobs[0]]); }
  if (d.twist) wardenTwist(b, d, dt);
}
function openDungeonChest() {
  const dg = G.dg, d = DG[dg.id], ch = dg.chest; if (!ch || ch.open) return;
  ch.open = true; const first = !S.dungeon.clear[dg.id];
  S.dungeon.clear[dg.id] = (S.dungeon.clear[dg.id] || 0) + 1;
  const got = [];
  const scrap = first ? 260 : 130 + dg.lvl * 20; S.scrap += scrap; got.push(`고철 ${scrap}`);
  const rs = first ? { alloy: 6, crystal: 4, bio: 4 } : { alloy: 3, crystal: 2, bio: 2 };
  if (d.biome === 'city') rs.alloy += 2; if (d.biome === 'snow') rs.crystal += 2; if (d.biome === 'forest') rs.bio += 3; if (d.biome === 'volcano') rs.alloy += 3;
  for (const k of RES_ORDER) { addRes(k, rs[k]); got.push(`${RES[k].name} ${rs[k]}`); }
  if (first) {
    const rel = Object.keys(RELICS).filter(r => !S.relics.includes(r));
    if (rel.length) { const r = pick(rel); S.relics.push(r); refreshStats(); got.push(`유물 「${RELICS[r].name}」`); }
    else { S.parts = (S.parts || 0) + 2; got.push('요새 강화 부품 2'); }
    jDoc(d.name, d.lore, '숨겨진 던전');
  } else if (Math.random() < 0.35) { S.parts = (S.parts || 0) + 1; got.push('요새 강화 부품 1'); }
  { const m = { crystal: 2 + Math.floor(dg.lvl / 2), bio: 1 + Math.floor(dg.lvl / 3) }; matGive(m); got.push('연구 재료 ' + matTxt(m)); } // (경험치 대신) 연구소 재료
  if (typeof dungeonItems === 'function') { const its = dungeonItems(dg, first, ch.x, ch.y + 40); got.push(`장비 ${its.length}점 (설계도 포함)`); }
  addFx('ring', ch.x, ch.y, 90, '#ffd36a'); SFX.play('level');
  logEvent(`${d.name} 보상: ${got.join(', ')}`, 'good');
  G.dg.phase = 'done';
  saveGame(true);
}
function dungeonInteract() {
  const dg = G.dg, P = S.player; if (P._down) return null;
  let best = null, bd = 1e12;
  const cand = (x, y, r, label, act, hold) => { const dd = d2(x, y, P.x, P.y); if (dd < r * r && dd < bd) { bd = dd; best = { x, y, label, act, hold }; } };
  const ex = roomCx(0) - 260;
  cand(ex, DG_Y, 90, dg.phase === 'done' ? '[F] 지상으로 귀환' : '[F] 지상으로 철수 (진행 상황과 보상을 잃는다)', () => exitDungeon(dg.phase === 'done' ? 'clear' : 'leave'));
  if (dg.chest && !dg.chest.open) cand(dg.chest.x, dg.chest.y, 80, '[F] 보관함 열기', openDungeonChest);
  dgInteracts(cand);
  if (dg.phase === 'done') cand(roomCx(3) + 260, DG_Y, 90, '[F] 지상으로 귀환', () => exitDungeon('clear'));
  return best;
}
function dungeonObjective() {
  const dg = G.dg, d = DG[dg.id];
  const rn = dgRoomDef(dg.room) ? dgRoomDef(dg.room).name : `${dg.room}번 방`, wn = DG_THEME[dg.id] ? DG_THEME[dg.id].boss.name : d.warden;
  const t = dgObjText() || (dg.phase === 'hub' ? '동쪽 통로로 전진하라' : dg.phase === 'fight' ? `${rn} — 적 ${dgAlive() + (dg.pending || 0)} 남음 (습격 ${dg.wave}/${ROOM_WAVES[dg.room].length})` : dg.phase === 'clear' ? '다음 방으로 전진하라' : dg.phase === 'boss' ? `수문장 「${wn}」 처치` : dg.phase === 'loot' ? '보관함을 열어라' : '포털로 지상에 귀환하라');
  return [{ tag: 'DUNGEON', cls: 'event', text: `${d.name}: ${t}` }];
}

// 변경 오지 수문장 고유 패턴
function wardenTwist(b, d, dt) {
  const dg = G.dg, P = S.player, cx = roomCx(3);
  b.xT = (b.xT ?? 5) - dt; if (b.xT > 0 || P._down) return;
  const dmg = 14 + dg.tier * 0.3;
  const blast = (x, y, r, t, col) => G.tele.push({ k: 'circle', x, y, r, t, t0: t, fn: () => { if (!G.dg) return; addFx('boom', x, y, r, col); if (d2(P.x, P.y, x, y) < (r + 10) ** 2) hurtPlayer(dmg); } });
  if (d.twist === 'barrage') { // 포격 지원: 플레이어 진행 방향으로 일렬 포격
    b.xT = b.enr ? 6 : 8; const a = P._moving ? P._lastDir : rand(0, TAU);
    for (let k = 0; k < 5; k++) blast(P.x + Math.cos(a) * k * 90, P.y + Math.sin(a) * k * 90, 70, 1.0 + k * 0.18, '#ffd36a');
    notify('포격 지원 요청 — 일렬 착탄!', 'warn');
  } else if (d.twist === 'pulse') { // 공명 맥동: 수문장 중심 대형 고리 (가까이 붙으면 위험)
    b.xT = b.enr ? 5.5 : 7.5; const r = 260;
    G.tele.push({ k: 'circle', x: b.x, y: b.y, r, t: 1.3, t0: 1.3, fn: () => { if (!G.dg || b.dead) return; addFx('nova', b.x, b.y, r, '#c27aff'); SFX.play('boom'); if (d2(P.x, P.y, b.x, b.y) < r * r) hurtPlayer(dmg * 1.3); for (const s of G.enemies) if (s.type === 'disruptor') s._jp = 0.45; } });
  } else if (d.twist === 'cavein') { // 낙반: 방 곳곳에 바위가 떨어진다
    b.xT = b.enr ? 7 : 10;
    for (let k = 0; k < 7; k++) blast(cx + rand(-DG_HW + 60, DG_HW - 60), DG_Y + rand(-DG_HH + 60, DG_HH - 60), 80, 1.2 + rand(0, 0.6), '#9fe6ff');
    blast(P.x, P.y, 80, 1.4, '#9fe6ff'); G.shake = Math.max(G.shake, 5);
    notify('천장이 무너진다!', 'warn');
  } else if (d.twist === 'brood') { // 번식: 분열체를 낳는다
    b.xT = b.enr ? 8 : 11; dgSpawnWave(3, b.enr ? 3 : 2, ['splitter']);
  }
}

// ---------- 그리기 ----------
function drawDungeonFloor(c, v) {
  const dg = G.dg, d = DG[dg.id];
  if (!G.dgPat || G.dgPat.id !== dg.id) G.dgPat = { id: dg.id, p: c.createPattern(SPR.dtile[dg.id], 'repeat') };
  c.fillStyle = '#060504'; c.fillRect(v.x0 - 50, v.y0 - 50, v.x1 - v.x0 + 100, v.y1 - v.y0 + 100);
  c.fillStyle = G.dgPat.p;
  for (let i = 0; i < 4; i++) { const cx = roomCx(i); c.fillRect(cx - DG_HW, DG_Y - DG_HH, DG_HW * 2, DG_HH * 2); if (i < 3) c.fillRect(cx + DG_HW, DG_Y - DG_GAP, DG_STEP - DG_HW * 2, DG_GAP * 2); }
  // 바닥 장식: 방 중앙 문양
  for (let i = 1; i < 4; i++) { const cx = roomCx(i); c.strokeStyle = d.trim; c.globalAlpha = 0.14; c.lineWidth = 4; c.beginPath(); c.arc(cx, DG_Y, 150, 0, TAU); c.stroke(); c.beginPath(); c.arc(cx, DG_Y, 90, 0, TAU); c.stroke(); for (let k = 0; k < 6; k++) { const a = k / 6 * TAU; c.beginPath(); c.moveTo(cx + Math.cos(a) * 90, DG_Y + Math.sin(a) * 90); c.lineTo(cx + Math.cos(a) * 150, DG_Y + Math.sin(a) * 150); c.stroke(); } c.globalAlpha = 1; }
  dgDrawFloorTheme(c, v);
  // 포털
  const portal = (x, y) => { c.globalCompositeOperation = 'lighter'; glow(c, x, y, 60 + Math.sin(G.t * 4) * 6, d.light); c.globalCompositeOperation = 'source-over'; c.strokeStyle = d.trim; c.lineWidth = 3; c.beginPath(); c.ellipse(x, y, 34, 46, 0, 0, TAU); c.stroke(); c.lineWidth = 1.5; c.beginPath(); c.ellipse(x, y, 24 + Math.sin(G.t * 5) * 3, 34, 0, 0, TAU); c.stroke(); };
  portal(roomCx(0) - 260, DG_Y);
  if (dg.phase === 'done') portal(roomCx(3) + 260, DG_Y);
  if (dg.chest) spr(c, dg.chest.open ? SPR.dchestO : SPR.dchest, dg.chest.x, dg.chest.y);
  if (dg.chest && !dg.chest.open) { c.globalCompositeOperation = 'lighter'; glow(c, dg.chest.x, dg.chest.y, 50 + Math.sin(G.t * 4) * 6, 'rgba(255,211,106,0.5)'); c.globalCompositeOperation = 'source-over'; }
}
function drawDungeonWalls(c, v) {
  const dg = G.dg, d = DG[dg.id];
  for (const o of OBST.rects) {
    if (o.x + o.w / 2 < v.x0 || o.x - o.w / 2 > v.x1 || o.y + o.h / 2 < v.y0 - 40 || o.y - o.h / 2 > v.y1) continue;
    const x = o.x - o.w / 2, y = o.y - o.h / 2;
    if (o.kind === 'dprop') continue;
    if (o.kind === 'ddoor') {
      c.fillStyle = '#16110c'; c.fillRect(x, y, o.w, o.h);
      c.fillStyle = d.wall[0]; for (let k = 0; k < 5; k++) c.fillRect(x + 4, y + 6 + k * (o.h - 12) / 4 - 3, o.w - 8, 6);
      c.strokeStyle = d.trim; c.lineWidth = 2; c.globalAlpha = 0.6 + Math.sin(G.t * 5) * 0.3; c.strokeRect(x + 1, y + 1, o.w - 2, o.h - 2); c.globalAlpha = 1;
      continue;
    }
    c.fillStyle = d.wall[1]; c.fillRect(x, y, o.w, o.h);
    c.fillStyle = d.wall[0]; c.fillRect(x, y - 14, o.w, o.h);
    c.fillStyle = 'rgba(0,0,0,0.25)'; for (let bx = x + ((o.y * 7) % 40); bx < x + o.w; bx += 46) c.fillRect(bx, y - 14, 2, o.h);
    c.fillStyle = d.trim; c.globalAlpha = 0.35; c.fillRect(x, y - 14, o.w, 2); c.globalAlpha = 1;
  }
  // 테마 구조물: 위에서 아래 순서로 (겹침 정렬)
  const props = OBST.circles.concat(OBST.rects).filter(o => o.kind === 'dprop' && o.x > v.x0 - 200 && o.x < v.x1 + 200 && o.y > v.y0 - 120 && o.y < v.y1 + 160).sort((a, b) => a.y - b.y);
  for (const o of props) drawDgProp(c, o);
  for (const o of OBST.circles) {
    if (o.kind === 'dprop') continue;
    if (o.x < v.x0 - 60 || o.x > v.x1 + 60 || o.y < v.y0 - 80 || o.y > v.y1 + 60) continue;
    c.fillStyle = 'rgba(0,0,0,0.4)'; c.beginPath(); c.ellipse(o.x + 6, o.y + 10, o.r, o.r * 0.7, 0, 0, TAU); c.fill();
    c.fillStyle = d.wall[1]; c.fillRect(o.x - o.r * 0.8, o.y - 40, o.r * 1.6, 40 + o.r * 0.5);
    c.fillStyle = d.wall[0]; c.beginPath(); c.ellipse(o.x, o.y - 40, o.r * 0.8, o.r * 0.45, 0, 0, TAU); c.fill();
    c.globalCompositeOperation = 'lighter'; glow(c, o.x, o.y - 46, 22 + Math.sin(G.t * 7 + o.x) * 3, d.light); c.globalCompositeOperation = 'source-over';
    c.fillStyle = '#fff4c8'; c.beginPath(); c.arc(o.x, o.y - 46, 3, 0, TAU); c.fill();
  }
}
function drawDungeonDark(c) {
  const P = S.player, z = G.cam.z, sx = (P.x - G.cam.x) * z + VW / 2, sy = (P.y - G.cam.y) * z + VH / 2;
  const g = c.createRadialGradient(sx, sy, 220 * z, sx, sy, 760 * z); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.6)');
  c.fillStyle = g; c.fillRect(0, 0, VW, VH);
}
function drawDungeonMap(g, W) {
  const dg = G.dg, d = DG[dg.id], sc = W / 4200, ox = 200 - DG_X0 + DG_HW + DG_T, oy = W / sc / 2 - DG_Y;
  g.fillStyle = '#0a0806'; g.fillRect(0, 0, W, W);
  for (let i = 0; i < 4; i++) { const cx = roomCx(i); g.fillStyle = i <= dg.room ? d.floor[1] : '#1a1612'; g.fillRect((cx - DG_HW + ox) * sc, (DG_Y - DG_HH + oy) * sc, DG_HW * 2 * sc, DG_HH * 2 * sc); if (i < 3) g.fillRect((cx + DG_HW + ox) * sc, (DG_Y - DG_GAP + oy) * sc, (DG_STEP - DG_HW * 2) * sc, DG_GAP * 2 * sc); }
  g.fillStyle = d.trim; for (const o of OBST.rects) if (o.kind === 'ddoor') g.fillRect((o.x - 20 + ox) * sc, (o.y - DG_GAP + oy) * sc, 40 * sc + 1, DG_GAP * 2 * sc);
  g.fillStyle = '#ff5a3a'; for (const e of G.enemies) if (!e.dead) g.fillRect((e.x + ox) * sc - 1, (e.y + oy) * sc - 1, 2.5, 2.5);
  const P = S.player; g.fillStyle = '#fff'; g.beginPath(); g.arc((P.x + ox) * sc, (P.y + oy) * sc, 3, 0, TAU); g.fill();
  g.fillStyle = '#e8dcc0'; g.font = 'bold 10px "Noto Sans KR",sans-serif'; g.textAlign = 'center'; g.fillText(d.name, W / 2, 14);
}
