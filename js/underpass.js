'use strict';
// ============================================================================
// 실제 지하 통로 (A5) — 순간이동 없이 걸어서 지나가는 지하 공간
//   · 기존 '숨겨진 통로' a(폐광 갱도) · b(지하 화물 터널)와 새 r(산악 관통 터널)은 상호작용하면 반대편으로 옮겨지던 방식 대신,
//     세계 동쪽 바깥의 실내 띠(x WORLD~PHYS)에 놓인 실제 갱도/선로/터널을 직접 걸어 다른 출구로 나간다.
//   · 지하에 있는 동안 지상 위치(pWorld)는 지하에서 걸은 비율만큼 출입구 사이를 따라 움직인다 (지역 · 스트리밍 기준).
//   · 바깥 세계는 멈추지 않는다 (습격 · 생산 계속).
//   · 상태 G.up (런타임), 저장 S.up = { t: {통로id: 상태}, cur: 지하에서 저장한 위치 }.
// 지도 범례 (칸 50px):
//   #  바위벽           .  바닥          ,  선로 · 도로      =  승강장 가장자리
//   A B C  출입구        ~  얕은 물(느려짐) W  깊은 물(배수 펌프 전까지 못 건넘, 총알은 통과)
//   R  붕괴 잔해(치우기) d  방화문(손으로 개방)  D  전동 방화문(비상 전력)
//   s  갈라진 벽(비밀 공간)  G  비상 발전기   U  배수 펌프    l  조명(전력)
//   c  보급 상자         o  광맥          r  기록          K  방어 초소 보급함
//   e  지하 생물 무리(잠듦)  E  매복 지점
// ============================================================================
const UP_MAPS = {
  mine: [
    '####################################',
    '###############..A..################',
    '###############..,..################',
    '##########ll###..,..#####c##########',
    '#########c..#....,......o..#########',
    '#########...d....,.........#########',
    '##########..##...,..####...#########',
    '##########..##...,..####.r...#######',
    '###########.##...,..########.#######',
    '###########.###..,..########.#######',
    '#######o.....##..,..#######...######',
    '######.........e.,..######..o.######',
    '######...e.....#.,..######...c######',
    '######..###..###.,l.#######.########',
    '######..###..###.,..#######.########',
    '#######c###.####.,..#######.########',
    '###########.####.,..#######.########',
    '###########.####RRRR#######.########',
    '###########.####RRRR#######.########',
    '##########...###.,..########.#######',
    '#########.....##.,..########..######',
    '#########..e..##.,..#########.######',
    '##########...###.,..#########.######',
    '###########.####.,..####~~~~..######',
    '##########~~~###.,..###~~~~~~.######',
    '#########~~~~~WW.,..WWW~~~~~~.######',
    '#########~~U~~WW.,..WWW~~~e~~.######',
    '##########~~~###.,..###~~~~~#.######',
    '###########.####.,..#####~~##.######',
    '###########.####.,l.######.##.######',
    '###########...##.,..######.##.######',
    '#############.##.,..######...c######',
    '#############.##.,..#######.########',
    '##########G....E.,......E...########',
    '##########...#...,..########.#######',
    '##########..o#...,..##########.#####',
    '###########ss#...,..#########..#####',
    '###########ss##..,..#########.######',
    '##########....#..,..########..######',
    '##########.r..#..,..########.#######',
    '##########..c.#..,..#######..#######',
    '###############..,..#######.########',
    '###############..,..######..########',
    '###############..,.l#####..#########',
    '##############...,...###..##########',
    '#############..e.,.....D..##########',
    '#############....,...###############',
    '##############...,..################',
    '###############..,..################',
    '###############.K,..################',
    '###############..,..################',
    '###############..B..################',
    '####################################',
  ],
  metro: [
    '####################################',
    '####..A..###########################',
    '####.....###########################',
    '####..l..###########################',
    '####.....######################..C.#',
    '####..c..######################....#',
    '###=======###########..r.######..l.#',
    '###,,,,,,,,,,,,,,,,,,..........#...#',
    '###,,,,,,,,,,,,,,,,,,..........d...#',
    '###=======####e######.....e.######.#',
    '###.......####.######..c...#######.#',
    '###...l...####.###############.....#',
    '###.G.....####.###############.e..##',
    '#####d########.###############...###',
    '#####.########.#################.###',
    '#####.########.#################.###',
    '####...#######...~~~~~~~~~~~######.#',
    '####.c.#######..~~~~WWWWWW~~~.....##',
    '####...#######..~~~~WWWWWW~~~~.e..##',
    '#############.......WWWWWW~~~~...###',
    '#############.e..~~~~WWWW~~~~~..####',
    '##############...~~~~~U~~~~~~...####',
    '###############..##########....#####',
    '###############..#########..########',
    '###############.l#########..########',
    '###############..#########.r########',
    '##############=====########.########',
    '##############,,,,,########.########',
    '##############,,,,,..........RR.####',
    '##############,,,,,..........RR.####',
    '##############,,,,,#######..###.####',
    '##############=====#######.c###.####',
    '##############..E..#######.#####.###',
    '###############...########.#####.###',
    '################.#########.######.##',
    '################.#########.##..#.###',
    '###############...#######...s..#.###',
    '###############.l.#######.c.s.r#.###',
    '###############...########.##..#.###',
    '################.##########.####.###',
    '################.##########..###.###',
    '###########======.==========.###.###',
    '###########,,,,,,,,,,,,,,,,,,,.....#',
    '###########,,,,,,,,,,,,,,,,,,,,,,..#',
    '###########=====.=====E======###.###',
    '################.#########.#####.###',
    '###############...#######..#####K###',
    '###############.B.#######.e.####..##',
    '###############...#######..c#####.##',
    '####################################',
  ],
  ridge: [
    '####################################',
    '################..A..###############',
    '################.....###############',
    '################,,,,,###############',
    '################,,,,,###############',
    '################,,l,,###############',
    '################,,,,,#####..c.######',
    '################,,,,,....d........##',
    '################,,,,,#####...e...#.#',
    '################,,,,,#####.......#.#',
    '#########...####,,l,,##########.##.#',
    '#########.r.####,,,,,##########.##.#',
    '#########...d...,,,,,##########.##.#',
    '#############.#.,,,,,##########.##.#',
    '#############.#.,,,,,#######....##.#',
    '############..#.,,,,,#######.o.###.#',
    '############.##.,,,,,#######...###.#',
    '############.##.RRRRR##########.##.#',
    '############.##.RRRRR##########.##.#',
    '############.##.,,,,,##########.##.#',
    '############.##.,,l,,##########.##.#',
    '############.##.,,,,,###########...#',
    '############...e,,,,,####E######.###',
    '##############..,,,,,....l.......###',
    '################,,,,,###########.###',
    '################,,K,,###########.###',
    '################,,,,,###########.###',
    '################,,,,,##########..###',
    '################,,,,,##########.####',
    '################,,l,,##########.####',
    '################,,,,,######.....####',
    '################,,,,,######.c.######',
    '##########G.....,,,,,######...######',
    '##########..c...,,,,,########.######',
    '################,,,,,########.######',
    '################,,,,,########.######',
    '################,,l,,########.######',
    '################,,,,,########..#####',
    '################RRRRR#########.#####',
    '################RRRRR#########.#####',
    '################,,,,,#########.#####',
    '################,,,,,.......d...####',
    '################,,,,,###############',
    '###########ss###,,l,,###############',
    '##########.r..s.,,,,,###############',
    '##########.c..s.,,,,,###############',
    '##########....##,,E,,###############',
    '################,,,,,###############',
    '################,,,,,###############',
    '################,,K,,###############',
    '################,,,,,###############',
    '################..B..###############',
    '####################################',
  ],
};

TUNNEL_NAME.r = '산악 관통 터널';
// 투사체: 지하 벽 · 문 · 잔해는 막고, 깊은 물은 통과 (A1 엄폐 규칙)
Object.assign(PROJ_COVER, { uwall: { b: 2 }, udoor: { b: 2 }, urubble: { b: 2 }, uwater: { b: 0 } });
// 기존 '숨겨진 통로' 중 걸어서 지나는 지하 통로로 바뀐 것 (통로 id → 지도). 나머지(c~g 초장거리 통로)는 기존 방식 그대로
const UP_TPL = { a: 'mine', b: 'metro', r: 'ridge' };
const UP_DEF = {
  mine: {
    name: '버려진 폐광 갱도', short: '폐광 갱도', floor: ['#2a221c', '#33291f', '#3b2f24'], wall: ['#16110d', '#241b14', '#3a2c20'], trim: '#ffb347',
    foes: ['burrower', 'swarm', 'swarm', 'brute', 'spitter'], fam: 'fac', ore: { alloy: [2, 4] }, hz: 'rock',
    recs: [
      ['갱도 감독 일지 — 마지막 교대', '3번 갱도 버팀목이 또 울었다. 소장은 광맥만 보라고 했지만, 벽 너머에서 뭔가가 긁는 소리를 들은 건 나만이 아니다. 비상 발전기는 왼쪽 측갱에 있다. 정전되면 양수기도 멈춘다 — 침수 갱도로는 들어가지 마라.'],
      ['광부의 쪽지', '무너진 중앙 갱도는 치우는 데 반나절이 걸린다. 급하면 서쪽 측갱의 물웅덩이를 건너 돌아가라. 물은 얕다. 깊은 곳은 양수기를 돌리기 전엔 못 지나간다.'],
    ],
  },
  metro: {
    name: '지하 화물 터널 (구 지하철 · 하수 통로)', short: '지하 화물 터널', floor: ['#2c2c2e', '#353536', '#3e3c3a'], wall: ['#121214', '#1e1e22', '#34343a'], trim: '#7fe0ff',
    foes: ['swarm', 'swarm', 'splitter', 'bloater', 'burrower', 'spitter'], fam: 'mil', ore: { scrap: [10, 20] }, hz: 'gas',
    recs: [
      ['역무원 방송 원고', '승객 여러분, 화물 노선 운행이 무기한 중단됩니다. 하수 수문이 고장 나 남쪽 승강장이 침수되었습니다. 환기 장치는 비상 전원에 물려 있으니, 전원이 끊기면 하수 가스가 올라옵니다. 동쪽 비상 출구는 작업자 전용입니다.'],
      ['보수반 메모', '배수 펌프는 침수 구역 한가운데 있다. 전력을 넣고 돌리면 깊은 물이 빠진다. 서쪽 화물 선로 끝의 붕괴 구간은 건드리지 마라. 천장이 또 내려앉는다.'],
      ['벽 틈새의 편지', '우리는 이 틈으로 숨었다. 위는 이미 끝났다. 누군가 이걸 읽는다면, 아래로 다니는 길이 위보다 안전하다고는 생각하지 마. 다만 조용할 뿐이야.'],
    ],
  },
  ridge: {
    name: '산악 관통 터널', short: '산악 관통 터널', floor: ['#2e3136', '#373b40', '#43474c'], wall: ['#14171b', '#22262c', '#3a4048'], trim: '#bfe8ff',
    foes: ['brute', 'shieldbug', 'swarm', 'swarm', 'spitter'], fam: 'lab', ore: { crystal: [2, 3] }, hz: 'cold',
    recs: [
      ['초소 근무 일지', '북쪽 입구 낙석 두 번째. 차량 통행은 포기. 도보 우회로는 동쪽 정비 통로 — 방화문은 손으로 열 수 있다. 발전기는 서쪽 대피소에. 전원이 없으면 바람이 그대로 들어와 뼈까지 언다.'],
      ['숨겨진 대피실의 기록', '터널 공사 때 판 비밀 대피실. 보급품은 남겨 둔다. 다음 사람을 위해.'],
    ],
  },
};
const UP_CELL = 50, UP_OX = WORLD + 100;
const UP_SOLID = { '#': 1 };
function upNormalize() { const u = S.up = S.up || {}; u.t = u.t || {}; if (u.cur === undefined) u.cur = null; return u; }
function upSt(id) { const u = upNormalize(); return u.t[id] || (u.t[id] = { pw: 0, wt: 0, post: 0, dr: {}, rb: {}, sc: {}, c: {}, o: {}, r: {}, k: {}, ex: {}, seen: '' }); }
function upIs(id) { return !!UP_TPL[id]; }
// 터널 끝(지상 출입구). 'A' 'B' = 기존 통로 POI 두 끝, 'C' = 보조 출구(있으면)
function upEnds(id) {
  const ends = G.poi ? G.poi.filter(p => p.k === 'tunnel' && p.id === id) : [];
  const o = {}; if (ends[0]) o.A = ends[0]; if (ends[1]) o.B = ends[1];
  const c = G.poi && G.poi.find(p => p.k === 'upexit' && p.id === id); if (c) o.C = c;
  return o;
}
// genLinkPOI 뒤에 호출: 산악 관통 터널(새 통로 r)과 화물 터널 보조 출구(C) 위치 — 한 번 정하면 저장해 고정
function genUnderpassPOI(poi) {
  S.linkPos = S.linkPos || {};
  const rng = mulberry32((S.seed ^ 0x7a11e9b3) >>> 0);
  const bad = (x, y) => (S.bldPos && Object.values(S.bldPos).some(q => Math.abs(q.x - x) < 380 && Math.abs(q.y - y) < 360)) || poi.some(p => d2(p.x, p.y, x, y) < (p.r + 250) ** 2);
  // 산악 관통 터널: 중앙 영역의 맞닿은 설원 지역 두 곳 (관계없는 지역 · 이야기 지역은 피한다)
  if (!S.linkPos['r:A'] || !S.linkPos['r:B']) {
    const snow = CORE_IDX.filter(i => SECTORS[i].biome === 'snow' && !SECTORS[i].start && !SECTORS[i].core && !SECTORS[i].relay && !SECTORS[i].lair);
    let pr = null;
    for (const i of snow) { for (const j of snow) { if (j <= i) continue; const di = Math.abs(i % GW - j % GW) + Math.abs(((i / GW) | 0) - ((j / GW) | 0)); if (di === 1) { pr = [i, j]; break; } } if (pr) break; }
    if (pr) {
      const [i, j] = pr, oi = sectorOrigin(i), oj = sectorOrigin(j), hor = (i % GW) !== (j % GW);
      const spot = (o, far) => { let x, y; for (let t = 0; t < 40; t++) { x = o.x + (hor ? (far ? 1500 : 500) : 500 + rng() * 1000) + rng() * 200; y = o.y + (hor ? 500 + rng() * 1000 : (far ? 1500 : 500)) + rng() * 200; if (!bad(x, y)) break; } return [Math.round(x), Math.round(y)]; };
      const lo = i < j; // i 가 위/왼쪽
      S.linkPos['r:A'] = spot(oi, !lo); S.linkPos['r:B'] = spot(oj, lo);
      S.linkPos['r:A'].push(i); S.linkPos['r:B'].push(j);
    }
  }
  for (const k of ['A', 'B']) { const v = S.linkPos['r:' + k]; if (v) poi.push({ k: 'tunnel', id: 'r', sec: v[2] ?? sectorAt(v[0], v[1]), x: v[0], y: v[1], r: 90 }); }
  // 화물 터널 보조 출구 (두 끝 사이, 건물 · 다른 지점과 겹치지 않게)
  if (!S.linkPos['b:C']) {
    const e = poi.filter(p => p.k === 'tunnel' && p.id === 'b');
    if (e.length === 2) {
      const nx = -(e[1].y - e[0].y), ny = e[1].x - e[0].x, L = Math.hypot(nx, ny) || 1;
      let pos = null;
      for (let t = 0; t < 40 && !pos; t++) { const k = 0.4 + rng() * 0.2, off = (rng() - 0.5) * 1400, x = lerp(e[0].x, e[1].x, k) + nx / L * off, y = lerp(e[0].y, e[1].y, k) + ny / L * off; if (!bad(x, y)) pos = [Math.round(x), Math.round(y)]; }
      if (pos) S.linkPos['b:C'] = pos;
    }
  }
  if (S.linkPos['b:C']) { const v = S.linkPos['b:C']; poi.push({ k: 'upexit', id: 'b', letter: 'C', sec: sectorAt(v[0], v[1]), x: v[0], y: v[1], r: 80 }); }
}

// ---------- 진입 / 귀환 ----------
// from: 들어온 출입구 문자. at: 저장에서 복원할 때의 지하 좌표 {lx, ly}
function upEnter(id, from, at) {
  const P = S.player; if (G.up || G.ib || G.dg || P._down) return false;
  const tpl = UP_TPL[id], m = UP_MAPS[tpl], D = UP_DEF[tpl]; if (!m) return false;
  const ends = upEnds(id); if (!ends.A || !ends.B) return false;
  G.build = null; if (typeof closePanel === 'function') closePanel(); if (G.shopOpen) closeShop();
  if (G.drive) G.drive = false;
  const W = m[0].length, H = m.length, st = upSt(id);
  const U = G.up = { id, tpl, D, W, H, ox: UP_OX, oy: NWY + 2000, st, from, g: m.join('').split(''), rects: [], grp: {}, cell: {}, exits: {}, foes: {}, spawned: {}, t: 0, hzT: 6, seeT: 0, back: { x: P.x, y: P.y }, ends };
  // 칸 분류: 출입구 · 물건 · 묶음(문 · 잔해 · 물 · 비밀 벽)
  const cnt = {};
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const ch = U.g[y * W + x];
    if ('ABC'.includes(ch)) U.exits[ch] = { cx: x, cy: y };
    if ('GUcorKeEl'.includes(ch)) { const n = cnt[ch] = (cnt[ch] || 0) + 1; U.cell[ch + (n - 1)] = { k: ch, i: n - 1, cx: x, cy: y, x: U.ox + (x + 0.5) * UP_CELL, y: U.oy + (y + 0.5) * UP_CELL }; }
  }
  // 묶음: 같은 문자의 이어진 칸 (4방향)
  const gid = new Int16Array(W * H).fill(-1); let ng = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const ch = U.g[y * W + x]; if (!'RdDsW'.includes(ch) || gid[y * W + x] >= 0) continue;
    const id2 = ch + ng++, q = [[x, y]], cells = []; gid[y * W + x] = ng - 1;
    while (q.length) { const [a, b] = q.pop(); cells.push([a, b]); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = a + dx, ny = b + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H || gid[ny * W + nx] >= 0 || U.g[ny * W + nx] !== ch) continue; gid[ny * W + nx] = ng - 1; q.push([nx, ny]); } }
    let sx = 0, sy = 0; for (const [a, b] of cells) { sx += a; sy += b; }
    U.grp[id2] = { k: ch, id: id2, cells, x: U.ox + (sx / cells.length + 0.5) * UP_CELL, y: U.oy + (sy / cells.length + 0.5) * UP_CELL, rects: [] };
  }
  U.gid = gid; U.gkOf = {}; for (const k in U.grp) U.gkOf[+k.slice(1)] = k;
  upBuildGeometry();
  upDistances();
  // 위치
  let px, py;
  if (at) { px = U.ox + at.lx; py = U.oy + at.ly; }
  else { const e = U.exits[from] || U.exits.A; const c = upOpenNear(e.cx, e.cy); px = U.ox + (c[0] + 0.5) * UP_CELL; py = U.oy + (c[1] + 0.5) * UP_CELL; }
  P.x = px; P.y = py; P._iframe = Math.max(P._iframe || 0, 1.2); G.cam.x = px; G.cam.y = py; G.channel = null;
  for (const r of compActive()) { r._x = px + rand(-40, 40); r._y = py + rand(-30, 30); }
  st.ex[from] = 1;
  upReveal(true); upUpdateBack();
  S.up.cur = { id, from, lx: P.x - U.ox, ly: P.y - U.oy };
  if (!at) { G.flash = 0.5; SFX.play('dash'); }
  notify(`${D.short}에 들어섰다 — 직접 걸어서 다른 출구로 나가야 한다. 바깥 세계는 계속 움직인다.`, 'info');
  if (!at && !st.visited) { st.visited = 1; logEvent(`지하 통로 진입: ${D.name} (${SECTORS[ends[from].sec].name} 출입구)`, 'info'); }
  return true;
}
// 출입구 옆의 빈 칸 (출입구 칸 그 자체도 바닥)
function upOpenNear(cx, cy) {
  const U = G.up; for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) { const x = cx + dx, y = cy + dy; if (x >= 0 && y >= 0 && x < U.W && y < U.H && upPass(U.g[y * U.W + x])) return [x, y]; }
  return [cx, cy];
}
const upPass = ch => ch !== '#' && ch !== 'R' && ch !== 'd' && ch !== 'D' && ch !== 's' && ch !== 'W';
function upCellOpen(ch, gk) {
  const U = G.up, st = U.st;
  if (ch === '#') return false;
  if (ch === 'R') return !!st.rb[gk]; if (ch === 'd') return !!st.dr[gk]; if (ch === 'D') return !!st.pw; if (ch === 's') return !!st.sc[gk]; if (ch === 'W') return !!st.wt;
  return true;
}
function upGk(x, y) { const U = G.up, i = U.gid[y * U.W + x]; return i < 0 ? null : U.gkOf[i]; }
// 벽 · 닫힌 문 · 잔해 · 깊은 물을 장애물로 (가로로 이어진 칸은 하나의 사각형)
function upBuildGeometry() {
  const U = G.up;
  for (const r of U.rects) { const k = OBST.rects.indexOf(r); if (k >= 0) OBST.rects.splice(k, 1); }
  U.rects = [];
  const gkOf = {}; for (const k in U.grp) gkOf[+k.slice(1)] = k;
  const kindOf = { '#': 'uwall', s: 'uwall', R: 'urubble', d: 'udoor', D: 'udoor', W: 'uwater' };
  for (let y = 0; y < U.H; y++) {
    let x = 0;
    while (x < U.W) {
      const ch = U.g[y * U.W + x], gk = ch === '#' ? null : gkOf[U.gid[y * U.W + x]];
      if (!kindOf[ch] || upCellOpen(ch, gk)) { x++; continue; }
      let e = x; while (e + 1 < U.W && U.g[y * U.W + e + 1] === ch && (ch === '#' ? null : gkOf[U.gid[y * U.W + e + 1]]) === gk) e++;
      const r = addRectObs(U.ox + (x + e + 1) / 2 * UP_CELL, U.oy + (y + 0.5) * UP_CELL, (e - x + 1) * UP_CELL, UP_CELL, kindOf[ch]);
      r.up = gk || '#'; U.rects.push(r); if (gk) U.grp[gk].rects.push(r);
      x = e + 1;
    }
  }
  bakeStatic(); G.navDirty = true;
}
// 출입구마다 지하 길이(칸 단위 BFS) — 지상 위치 계산용. 막힘은 지나갈 수 있는 것으로 본다(거리만 잰다)
function upDistances() {
  const U = G.up; U.dist = {};
  for (const L in U.exits) {
    const d = new Int32Array(U.W * U.H).fill(-1), e = U.exits[L], q = [e.cy * U.W + e.cx]; d[q[0]] = 0;
    for (let h = 0; h < q.length; h++) { const i = q[h], x = i % U.W, y = (i / U.W) | 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= U.W || ny >= U.H) continue; const j = ny * U.W + nx; if (d[j] >= 0 || U.g[j] === '#') continue; d[j] = d[i] + 1; q.push(j); } }
    U.dist[L] = d;
  }
}
// 지하에서 걸은 만큼 지상 위치(pWorld)가 출입구 사이를 따라 움직인다 — 지하 길이 비율
function upUpdateBack() {
  const U = G.up, P = S.player, cx = clamp(Math.floor((P.x - U.ox) / UP_CELL), 0, U.W - 1), cy = clamp(Math.floor((P.y - U.oy) / UP_CELL), 0, U.H - 1), i = cy * U.W + cx;
  let sw = 0, sx = 0, sy = 0;
  for (const L in U.exits) { const e = U.ends[L]; if (!e) continue; const d = U.dist[L][i]; if (d < 0) continue; const w = 1 / ((d + 1) * (d + 1)); sw += w; sx += e.x * w; sy += e.y * w; }
  if (sw > 0) { U.back.x = sx / sw; U.back.y = sy / sw; }
}
function upLeave(L, why) {
  const U = G.up; if (!U) return;
  const P = S.player, e = U.ends[L] || U.ends[U.from] || U.ends.A;
  const isIn = o => o.x > WORLD;
  const items = G.pickups.filter(p => isIn(p) && p.k === 'item');
  G.enemies = G.enemies.filter(q => !isIn(q)); G.projs = G.projs.filter(p => !isIn(p)); G.pickups = G.pickups.filter(p => !isIn(p));
  G.fx = G.fx.filter(p => !isIn(p)); G.texts = G.texts.filter(p => !isIn(p)); G.tele = G.tele.filter(p => !isIn(p)); G.zones = G.zones.filter(p => !isIn(p)); G.mines = G.mines.filter(p => !isIn(p));
  G.patches = G.patches.filter(p => !isIn(p)); G.clouds = G.clouds.filter(p => !isIn(p)); G.thrown = G.thrown.filter(p => !isIn(p)); G.lures = G.lures.filter(p => !isIn(p));
  items.forEach((q, i) => { q.x = e.x + Math.cos(i * 1.3) * (50 + i * 6); q.y = e.y + 70 + Math.sin(i * 1.3) * 20; G.pickups.push(q); });
  if (items.length) notify(`지하에 떨어뜨린 장비 ${items.length}개가 출구 앞에 놓였다.`, 'info');
  for (const r of U.rects) { const k = OBST.rects.indexOf(r); if (k >= 0) OBST.rects.splice(k, 1); }
  if (why !== 'down') U.st.ex[L] = 1;
  G.up = null; S.up.cur = null;
  bakeStatic();
  if (why !== 'down') { P.x = e.x; P.y = e.y + 80; P._iframe = Math.max(P._iframe || 0, 1); G.cam.x = P.x; G.cam.y = P.y; G.flash = 0.4; SFX.play('dash'); }
  for (const r of compActive()) { r._x = P.x + rand(-50, 50); r._y = P.y + rand(20, 60); }
  if (why === 'exit') notify(`지상으로 나왔다 — ${SECTORS[e.sec] ? SECTORS[e.sec].name : ''} (${L === U.from ? '들어온 출입구' : '다른 출구'})`, 'good');
  if (why === 'down') logEvent(`지하 통로에서 쓰러졌다 — ${U.D.short} 출입구 기준으로 후송된다. 연 문 · 치운 잔해 · 발전기 상태는 남는다.`, 'bad');
  saveGame(true);
}
// 불러오기: 지하에서 저장했다면 같은 터널 · 같은 지점으로 돌아간다
function upResume() {
  const u = upNormalize(), c = u.cur; if (!c) return;
  u.cur = null;
  if (!UP_TPL[c.id] || !upEnds(c.id).A) return; // 통로가 없으면 지상(저장된 지상 위치)에 남는다
  if (!upEnter(c.id, c.from || 'A', { lx: c.lx, ly: c.ly })) return;
  const U = G.up, cx = Math.floor(c.lx / UP_CELL), cy = Math.floor(c.ly / UP_CELL);
  if (cx < 0 || cy < 0 || cx >= U.W || cy >= U.H || !upCellOpen(U.g[cy * U.W + cx], upGk(cx, cy))) { const e = U.exits[U.from] || U.exits.A, o = upOpenNear(e.cx, e.cy); S.player.x = U.ox + (o[0] + 0.5) * UP_CELL; S.player.y = U.oy + (o[1] + 0.5) * UP_CELL; G.cam.x = S.player.x; G.cam.y = S.player.y; }
  notify(`${U.D.short} 안에서 이어서 진행한다.`, 'info');
}
function upSyncSave() { const U = G.up; if (!U) return; S.up.cur = { id: U.id, from: U.from, lx: Math.round(S.player.x - U.ox), ly: Math.round(S.player.y - U.oy) }; upUpdateBack(); }

// ---------- 진행 ----------
function upThreat() { const U = G.up, e = U.ends[U.from] || U.ends.A; return Math.min(90, (S.sectors[e.sec] ? S.sectors[e.sec].threat : 30) * 0.6 + 18 + (S.story.ch || 0) * 6); }
function updateUnderpass(dt) {
  const U = G.up; if (!U) return;
  const P = S.player, st = U.st;
  U.t += dt;
  U.seeT -= dt; if (U.seeT <= 0) { U.seeT = 0.25; upReveal(false); upUpdateBack(); S.up.cur = { id: U.id, from: U.from, lx: Math.round(P.x - U.ox), ly: Math.round(P.y - U.oy) }; }
  // 적 무리: 가까워지면 그 자리에서 깨어난다 (처치한 무리는 저장되어 다시 나오지 않는다)
  for (const k in U.cell) {
    const o = U.cell[k]; if ((o.k !== 'e' && o.k !== 'E') || st.k[k] || U.spawned[k]) continue;
    const dd = d2(o.x, o.y, P.x, P.y);
    if (o.k === 'e' && dd < 680 * 680) upSpawnGroup(k, o, false);
    else if (o.k === 'E' && dd < 210 * 210) upSpawnGroup(k, o, true);
  }
  for (const k in U.foes) {
    const L = U.foes[k]; let alive = 0, woke = false;
    for (const e of L) if (!e.dead) { alive++; if (!e.dorm) woke = true; }
    for (const e of L) if (!e.dead && e.dorm && (woke || e.hp < e.maxhp || d2(e.x, e.y, P.x, P.y) < e.dormR * e.dormR)) e.dorm = false;
    if (!alive && L.killed) { st.k[k] = 1; delete U.foes[k]; saveGame(true); }
  }
  // 환경 위험
  const pc = upCellAt(P.x, P.y);
  U.hzT -= dt;
  if (U.D.hz === 'rock' && U.hzT <= 0) { // 낙석: 플레이어 근처 바닥에 예고 원 → 떨어진다 (전력 복구 시 버팀 조명으로 빈도 감소)
    U.hzT = (st.pw ? 16 : 10) + rand(0, 5);
    const c = upFloorNear(P.x, P.y, 2, 5);
    if (c) { const x = c.x, y = c.y; G.tele.push({ k: 'circle', x, y, r: 70, t: 1.1, t0: 1.1, fn: () => { if (!G.up) return; addFx('boom', x, y, 70, '#8a7a60'); addFx('dust', x, y, 30); G.shake = Math.max(G.shake, 6); SFX.play('boom'); if (!P._down && d2(P.x, P.y, x, y) < 70 * 70) hurtPlayer(14, 'trap'); for (const e of enemiesIn(x, y, 70)) hurtEnemy(e, 40, 'phys', 'env'); } }); notifyOnce('uprock', '천장이 울린다 — 낙석 예고 원을 피하라.', 'warn'); }
  }
  if (U.D.hz === 'gas' && !st.pw && pc === '~') { // 하수 가스: 환기 장치(전력)가 꺼진 동안 물속에서
    U.gasT = (U.gasT || 0) - dt; if (U.gasT <= 0) { U.gasT = 0.8; const imm = (G.ps.fx && G.ps.fx.bio) || (P._antiT || 0) > 0; if (!imm) { hurtPlayer(3, 'poison'); notifyOnce('upgas', '하수 가스! 비상 전원을 넣으면 환기 장치가 돈다.', 'warn'); } }
  }
  if (U.D.hz === 'cold' && !st.pw && U.hzT <= 0) { U.hzT = 7 + rand(0, 3); if (!(G.ps.fx && G.ps.fx.cold)) { P._chillT = Math.max(P._chillT || 0, 2.5); notifyOnce('upcold', '찬바람이 터널을 훑는다 — 발전기를 돌리면 방풍문이 닫힌다.', 'warn'); } }
  // 떨어진 물건 · 적이 벽 속에 있으면 가까운 바닥으로
  for (const p of G.pickups) { if (p.upOk || p.x <= WORLD) continue; const c = upFloorNear(p.x, p.y, 0, 4); if (c) { p.x = c.x + rand(-8, 8); p.y = c.y + rand(-8, 8); } p.vx = 0; p.vy = 0; p.upOk = 1; }
  for (const e of G.enemies) { if (e.dead || e.x <= WORLD) continue; const ch = upCellAt(e.x, e.y); if (ch !== '#' && ch !== null) continue; const c = upFloorNear(e.x, e.y, 0, 4); if (c) { e.x = c.x; e.y = c.y; e.vx = 0; e.vy = 0; e.path = null; } else e.dead = true; }
}
function upCellAt(x, y) { const U = G.up, cx = Math.floor((x - U.ox) / UP_CELL), cy = Math.floor((y - U.oy) / UP_CELL); if (cx < 0 || cy < 0 || cx >= U.W || cy >= U.H) return null; const ch = U.g[cy * U.W + cx]; return upCellOpen(ch, upGk(cx, cy)) ? (ch === 'W' ? '~' : ch) : '#'; }
// 가까운 바닥 칸 (r0~r1 칸 거리) — 출입구 칸 제외
function upFloorNear(x, y, r0, r1) {
  const U = G.up, cx0 = Math.floor((x - U.ox) / UP_CELL), cy0 = Math.floor((y - U.oy) / UP_CELL), c = [];
  for (let dy = -r1; dy <= r1; dy++) for (let dx = -r1; dx <= r1; dx++) {
    const R = Math.max(Math.abs(dx), Math.abs(dy)); if (R < r0) continue;
    const cx = cx0 + dx, cy = cy0 + dy; if (cx < 0 || cy < 0 || cx >= U.W || cy >= U.H) continue;
    const ch = U.g[cy * U.W + cx]; if ('ABC#'.includes(ch) || !upCellOpen(ch, upGk(cx, cy)) || (ch === 'W')) continue;
    c.push({ x: U.ox + (cx + 0.5) * UP_CELL, y: U.oy + (cy + 0.5) * UP_CELL, R });
  }
  if (!c.length) return null;
  if (r0 === 0) { c.sort((a, b) => a.R - b.R); return c[0]; }
  return c[(Math.random() * c.length) | 0];
}
function upSpawnGroup(k, o, ambush) {
  const U = G.up; U.spawned[k] = true;
  const n = ambush ? 4 + ((o.i + U.id.length) % 2) : 3 + (o.i % 3), th = upThreat(), L = U.foes[k] = [];
  L.killed = false;
  for (let q = 0; q < n; q++) {
    const c = upFloorNear(o.x, o.y, 0, 3) || o, type = U.D.foes[(o.i * 3 + q) % U.D.foes.length];
    const make = () => { if (!G.up) return; const e = spawnEnemy(type, c.x + rand(-12, 12), c.y + rand(-12, 12), th, false); if (!e) return; e.ib = true; e.up = k; e.dorm = !ambush; e.dormR = 300; L.push(e); };
    if (ambush) G.tele.push({ k: 'circle', x: c.x, y: c.y, r: 28, t: 0.7 + q * 0.12, t0: 0.7 + q * 0.12, fn: make }); else make();
  }
  if (ambush) { notify('⚠ 매복! 벽 틈에서 무리가 쏟아진다.', 'warn'); SFX.play('alarm'); }
}
// 처치 기록: killEnemy 에서 호출 (적이 플레이어 쪽 피해로 죽었을 때만 무리 처치로 친다)
function upOnKill(e) { if (!G.up || !e.up) return; const L = G.up.foes[e.up]; if (L) L.killed = true; }
// 탐사 기록(안개): 플레이어 주변 칸을 밝힌다. 전력이 있으면 조명이 닿는 범위가 넓다
function upReveal(full) {
  const U = G.up, st = U.st, N = U.W * U.H;
  if (!U.seen) { U.seen = new Uint8Array(N); const s = st.seen || ''; for (let i = 0; i < N && i < s.length; i++) U.seen[i] = s.charCodeAt(i) === 49 ? 1 : 0; }
  const P = S.player, cx0 = Math.floor((P.x - U.ox) / UP_CELL), cy0 = Math.floor((P.y - U.oy) / UP_CELL), R = st.pw ? 6 : 4;
  let ch = false;
  for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) { if (dx * dx + dy * dy > R * R + 1) continue; const x = cx0 + dx, y = cy0 + dy; if (x < 0 || y < 0 || x >= U.W || y >= U.H) continue; const i = y * U.W + x; if (!U.seen[i]) { U.seen[i] = 1; ch = true; } }
  for (const L in U.exits) { const e = U.exits[L]; if (!st.ex[L] && U.seen[e.cy * U.W + e.cx]) { st.ex[L] = 1; const s = U.ends[L]; logEvent(`지하 출구 확인: ${U.D.short} → ${s && SECTORS[s.sec] ? SECTORS[s.sec].name : '지상'} (지도에 연결 표시)`, 'good'); } }
  if (ch || full) { let s = ''; for (let i = 0; i < N; i++) s += U.seen[i] ? '1' : '0'; st.seen = s; }
}
// 걷는 속도: 얕은 물에서 느려진다
function upSlowMul(P) { if (!G.up) return 1; const ch = upCellAt(P.x, P.y); return ch === '~' ? 0.65 : 1; }

// ---------- 상호작용 ----------
function upInteract() {
  const U = G.up, P = S.player, st = U.st;
  let best = null, bd = 1e12;
  const cand = (x, y, r, label, act, hold) => { const dd = d2(x, y, P.x, P.y); if (dd < r * r && dd < bd) { bd = dd; best = { x, y, label, act, hold }; } };
  for (const L in U.exits) { const e = U.exits[L], s = U.ends[L], x = U.ox + (e.cx + 0.5) * UP_CELL, y = U.oy + (e.cy + 0.5) * UP_CELL; if (!s) { cand(x, y, 80, '출구가 무너져 막혀 있다', () => notify('이 출구는 지상 쪽이 무너져 나갈 수 없다.', 'warn')); continue; } cand(x, y, 80, `[F] 지상으로 나가기 — ${SECTORS[s.sec] ? SECTORS[s.sec].name : '출구'}${L === U.from ? ' (들어온 곳)' : ''}`, () => upLeave(L, 'exit')); }
  for (const k in U.cell) {
    const o = U.cell[k];
    if (o.k === 'G' && !st.pw) cand(o.x, o.y, 75, '[F] 비상 발전기 가동 (유지)', () => startChannel(2.2, '비상 발전기 시동 중…', () => upPower()), true);
    else if (o.k === 'U' && !st.wt) cand(o.x, o.y, 75, st.pw ? '[F] 배수 펌프 가동 (유지)' : '배수 펌프 — 전력 필요', () => { if (!st.pw) { notify('펌프에 전력이 없다. 비상 발전기를 먼저 돌려라.', 'warn'); return; } startChannel(2, '배수 펌프 가동 중…', () => upDrain()); }, st.pw);
    else if (o.k === 'c' && !st.c[k]) cand(o.x, o.y, 65, '[F] 보급 상자 수색 (유지)', () => startChannel(1, '상자 수색 중…', () => upLoot(k, o)), true);
    else if (o.k === 'o' && !st.o[k]) cand(o.x, o.y, 65, '[F] 광맥 채굴 (유지)', () => startChannel(1.6, '광맥을 캐는 중…', () => upMine(k, o)), true);
    else if (o.k === 'r' && !st.r[k]) cand(o.x, o.y, 65, '[F] 기록 읽기', () => upRecord(k, o));
    else if (o.k === 'K' && !st.post) cand(o.x, o.y, 75, '[F] 방어 초소 보급함 열기 (유지)', () => startChannel(1.2, '보급함을 여는 중…', () => upPost(o)), true);
  }
  for (const k in U.grp) {
    const gr = U.grp[k]; if (!gr.rects.length) continue;
    let nx = null, nd = 1e12; for (const [a, b] of gr.cells) { const x = U.ox + (a + 0.5) * UP_CELL, y = U.oy + (b + 0.5) * UP_CELL, dd = d2(x, y, P.x, P.y); if (dd < nd) { nd = dd; nx = { x, y }; } }
    if (gr.k === 'R') cand(nx.x, nx.y, 85, '[F] 무너진 잔해 치우기 (유지 · 소음)', () => startChannel(3.2, '잔해를 치우는 중… (소리가 울린다)', () => upClear(k)), true);
    else if (gr.k === 'd') cand(nx.x, nx.y, 85, '[F] 방화문 수동 개방 (유지)', () => startChannel(2, '방화문을 밀어 여는 중…', () => upOpen(k)), true);
    else if (gr.k === 'D') cand(nx.x, nx.y, 85, '전동 방화문 — 비상 전력이 들어오면 열린다', () => notify('전동 방화문이다. 어딘가의 비상 발전기를 돌려야 열린다.', 'warn'));
    else if (gr.k === 's') cand(nx.x, nx.y, 70, '[F] 갈라진 벽 부수기 (유지)', () => startChannel(2.5, '갈라진 벽을 허무는 중…', () => upSecret(k)), true);
    else if (gr.k === 'W' && !st.wt) cand(nx.x, nx.y, 90, '깊은 물 — 배수 펌프를 돌려야 건널 수 있다', () => notify('물이 너무 깊다. 침수 구역의 배수 펌프를 찾아 전력을 넣어라.', 'warn'));
  }
  return best;
}
function upRemoveGroup(k) {
  const U = G.up, gr = U.grp[k]; if (!gr) return;
  for (const r of gr.rects) { const i = OBST.rects.indexOf(r); if (i >= 0) OBST.rects.splice(i, 1); const j = U.rects.indexOf(r); if (j >= 0) U.rects.splice(j, 1); }
  gr.rects = []; bakeStatic(); G.navDirty = true;
}
function upPower() {
  const U = G.up, st = U.st; if (st.pw) return;
  st.pw = 1; for (const k in U.grp) if (U.grp[k].k === 'D') upRemoveGroup(k);
  addFx('ring', S.player.x, S.player.y, 160, '#ffd36a'); SFX.play('build'); G.shake = 4;
  notify('비상 전력 복구 — 조명 · 전동 방화문 · 배수 펌프 사용 가능.', 'good'); saveGame(true);
}
function upDrain() { const U = G.up, st = U.st; if (st.wt) return; st.wt = 1; for (const k in U.grp) if (U.grp[k].k === 'W') upRemoveGroup(k); notify('배수 완료 — 깊은 물이 빠져 얕은 물길이 드러났다.', 'good'); SFX.play('build'); saveGame(true); }
function upClear(k) { const U = G.up, gr = U.grp[k]; U.st.rb[k] = 1; upRemoveGroup(k); addFx('dust', gr.x, gr.y, 60); for (const e of G.enemies) if (e.up && e.dorm && d2(e.x, e.y, gr.x, gr.y) < 800 * 800) e.dorm = false; notify('잔해를 치웠다 — 길이 열렸다. 소리에 주변 무리가 깨어났다.', 'info'); saveGame(true); }
function upOpen(k) { const U = G.up; U.st.dr[k] = 1; upRemoveGroup(k); SFX.play('pick'); notify('방화문이 열렸다.', 'good'); saveGame(true); }
function upSecret(k) { const U = G.up, gr = U.grp[k]; U.st.sc[k] = 1; upRemoveGroup(k); addFx('dust', gr.x, gr.y, 50); notify('벽 뒤에 숨겨진 공간이 있었다!', 'good'); SFX.play('level'); saveGame(true); }
function upLoot(k, o) {
  const U = G.up; if (U.st.c[k]) return; U.st.c[k] = 1;
  const fam = U.D.fam, out = [];
  const n = Math.random() < 0.4 ? 2 : 1; for (let q = 0; q < n; q++) out.push(rollLoot(fam, { luck: 0.15 }));
  if (Math.random() < 0.22) out.push(rollLoot(fam, { kind: 'wpn', luck: 0.1 }));
  if (Math.random() < 0.15) out.push(rollLoot(fam, { kind: 'bp' }));
  if (Math.random() < 0.6) dropAmmo(o.x, o.y + 20, fam);
  const mat = { scrap: randi(10, 26) }; matGive(mat); addText(o.x, o.y - 30, `고철 +${mat.scrap}`, '#ffd36a', 1.3);
  spill(out.filter(Boolean), o.x, o.y + 10); SFX.play('pick'); saveGame(true);
}
function upMine(k, o) { const U = G.up; if (U.st.o[k]) return; U.st.o[k] = 1; const m = {}; for (const r in U.D.ore) m[r] = randi(U.D.ore[r][0], U.D.ore[r][1]); matGive(m); addFx('spark', o.x, o.y, 10, U.D.trim); addText(o.x, o.y - 26, Object.keys(m).map(r => `${MAT_NAME[r] || r} +${m[r]}`).join(' · '), '#ffd36a', 1.4); SFX.play('pick'); saveGame(true); }
function upRecord(k, o) { const U = G.up; U.st.r[k] = 1; const R = U.D.recs[o.i % U.D.recs.length]; jDoc(R[0], R[1], U.D.name); notify(`기록 발견: 「${R[0]}」 — 일지(J)에 저장`, 'good'); SFX.play('level'); saveGame(true); }
function upPost(o) { const U = G.up; U.st.post = 1; const fam = U.D.fam; dropAmmo(o.x - 20, o.y + 20, fam); dropAmmo(o.x + 20, o.y + 20, fam); spill([rollLoot(fam, { w: { med: 3, thr: 1 } })].filter(Boolean), o.x, o.y + 30); notify('방어 초소 보급함 — 탄약과 응급품이 남아 있었다.', 'good'); saveGame(true); }

// ---------- HUD · 지도 ----------
function upHud() {
  const U = G.up, st = U.st, cell = upCellAt(S.player.x, S.player.y);
  const tgt = Object.keys(U.exits).filter(L => L !== U.from && U.ends[L]).map(L => SECTORS[U.ends[L].sec] ? SECTORS[U.ends[L].sec].name : L);
  $('secname').textContent = `${U.D.short} · 지하`;
  $('secbio').textContent = `${st.pw ? '비상 전력 가동' : '정전'}${cell === '~' ? ' · 물길 (느려짐)' : ''} — 다른 출구: ${tgt.join(' · ') || '없음'} (바깥 세계 진행 중)`;
  $('secown').textContent = '지하'; $('secown').className = 'own neutral';
  let n = 0, s = 0; if (U.seen) for (let i = 0; i < U.seen.length; i++) if (U.g[i] !== '#') { n++; if (U.seen[i]) s++; }
  $('thfill').style.width = (s / Math.max(1, n) * 100) + '%'; $('thtxt').textContent = `탐사 ${Math.round(s / Math.max(1, n) * 100)}%`;
}
// 지하 미니맵: 다녀간 칸만 보인다 (안개)
function drawUpMap(g, Wd) {
  const U = G.up, st = U.st, s = Wd / Math.max(U.W, U.H) * 0.96, ox = (Wd - U.W * s) / 2, oy = (Wd - U.H * s) / 2;
  g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#080706'; g.fillRect(0, 0, Wd, Wd);
  for (let y = 0; y < U.H; y++) for (let x = 0; x < U.W; x++) {
    const i = y * U.W + x; if (!U.seen || !U.seen[i]) continue;
    const ch = U.g[i], gk = U.gid[i] >= 0 ? upGk(x, y) : null, open = upCellOpen(ch, gk);
    g.fillStyle = ch === '#' ? '#1c1814' : !open ? (ch === 'W' ? '#1f4a6a' : ch === 'R' ? '#6a5236' : ch === 's' ? '#1c1814' : '#ff8a3a') : ch === '~' || ch === 'W' ? '#2f5f74' : ',='.includes(ch) ? '#4a4640' : '#3a342c';
    g.fillRect(ox + x * s, oy + y * s, s + 0.4, s + 0.4);
  }
  for (const k in U.cell) { const o = U.cell[k]; if (!U.seen || !U.seen[o.cy * U.W + o.cx]) continue; const X = ox + (o.cx + 0.5) * s, Y = oy + (o.cy + 0.5) * s;
    if (o.k === 'G') { g.fillStyle = st.pw ? '#7cff9a' : '#ffd36a'; g.fillRect(X - 2.5, Y - 2.5, 5, 5); }
    else if (o.k === 'U') { g.fillStyle = st.wt ? '#7cff9a' : '#7fe0ff'; g.fillRect(X - 2.5, Y - 2.5, 5, 5); }
    else if ((o.k === 'c' && !st.c[k]) || (o.k === 'o' && !st.o[k])) { g.fillStyle = o.k === 'o' ? '#d8a050' : '#c8913a'; g.fillRect(X - 1.5, Y - 1.5, 3, 3); }
    else if (o.k === 'r' && !st.r[k]) { g.fillStyle = '#c27aff'; g.fillRect(X - 1.5, Y - 1.5, 3, 3); }
    else if (o.k === 'K') { g.fillStyle = '#8fe08a'; g.fillRect(X - 2, Y - 2, 4, 4); } }
  for (const L in U.exits) { const e = U.exits[L]; if (!st.ex[L] && !(U.seen && U.seen[e.cy * U.W + e.cx])) continue; const X = ox + (e.cx + 0.5) * s, Y = oy + (e.cy + 0.5) * s; g.fillStyle = U.ends[L] ? '#8fe08a' : '#ff5a3a'; g.fillRect(X - 3.5, Y - 3.5, 7, 7); g.fillStyle = '#0b0908'; g.font = 'bold 7px sans-serif'; g.textAlign = 'center'; g.fillText(L, X, Y + 2.5); }
  g.fillStyle = 'rgba(255,90,60,0.85)'; for (const e of G.enemies) if (e.up && !e.dead && !e.dorm) g.fillRect(ox + (e.x - U.ox) / UP_CELL * s - 1.5, oy + (e.y - U.oy) / UP_CELL * s - 1.5, 3, 3);
  const P = S.player; g.fillStyle = '#fff'; g.beginPath(); g.arc(ox + (P.x - U.ox) / UP_CELL * s, oy + (P.y - U.oy) / UP_CELL * s, 3, 0, TAU); g.fill();
  g.fillStyle = '#e8dcc0'; g.font = 'bold 11px "Noto Sans KR",sans-serif'; g.textAlign = 'left'; g.fillText(`${U.D.short} (지하)`, 6, 14);
}
// 지상 지도: 발견한 지하 통로 출입구와, 양쪽 끝을 확인한 연결선
function upMapOverlay(g, sc, R, big) {
  if (!G.poi) return;
  for (const id in UP_TPL) {
    if (!S.tunnels || !S.tunnels[id]) continue;
    const E = upEnds(id), st = S.up && S.up.t[id], D = UP_DEF[UP_TPL[id]];
    const known = L => E[L] && (L !== 'C' ? true : st && st.ex.C);
    const pts = ['A', 'B', 'C'].filter(known).map(L => E[L]);
    if (pts.length >= 2 && st && Object.keys(st.ex).length >= 2) {
      g.save(); g.strokeStyle = 'rgba(176,138,255,0.75)'; g.lineWidth = (big ? 2.5 : 1.5) * Math.max(1, R * 0.6); g.setLineDash([5 * R, 4 * R]);
      g.beginPath(); g.moveTo(pts[0].x * sc, pts[0].y * sc); for (let q = 1; q < pts.length; q++) g.lineTo(pts[q].x * sc, pts[q].y * sc); g.stroke(); g.restore();
    }
    for (const p of pts) { g.fillStyle = '#b08aff'; g.beginPath(); g.arc(p.x * sc, p.y * sc, Math.max(3, 3.5 * R), 0, TAU); g.fill(); g.strokeStyle = '#1a1028'; g.lineWidth = 1; g.stroke(); }
    if (big && pts[0]) { g.fillStyle = '#d8c8ff'; g.font = `${Math.round(10 * Math.max(1, R * 0.7))}px "Noto Sans KR",sans-serif`; g.textAlign = 'center'; g.fillText(D.short, pts[0].x * sc, pts[0].y * sc - 8 * R); }
  }
}

// ---------- 그리기 ----------
// 바닥 · 벽은 12줄 단위 조각 캔버스로 한 번만 그린다 (0.5배 해상도)
const UP_SC = 0.5, UP_CH = 12;
function upChunk(ci) {
  const U = G.up; U.cv = U.cv || {};
  if (U.cv[ci]) return U.cv[ci];
  const C = UP_CELL, W = U.W * C, H = UP_CH * C, D = U.D, rng = mulberry32(ci * 7919 + U.id.charCodeAt(0) * 131);
  const cv = document.createElement('canvas'); cv.width = Math.ceil(W * UP_SC); cv.height = Math.ceil(H * UP_SC);
  const g = cv.getContext('2d'); g.scale(UP_SC, UP_SC);
  g.fillStyle = D.wall[0]; g.fillRect(0, 0, W, H);
  const y0 = ci * UP_CH;
  const at = (x, y) => (x < 0 || y < 0 || x >= U.W || y >= U.H) ? '#' : U.g[y * U.W + x];
  for (let yy = 0; yy < UP_CH; yy++) for (let x = 0; x < U.W; x++) {
    const y = y0 + yy; if (y >= U.H) continue; const ch = at(x, y), X = x * C, Y = yy * C;
    if (ch === '#') { // 바위벽: 바닥과 맞닿은 면은 밝은 가장자리
      g.fillStyle = D.wall[0]; g.fillRect(X, Y, C, C);
      for (let k = 0; k < 2; k++) { g.fillStyle = D.wall[1]; g.beginPath(); g.ellipse(X + rng() * C, Y + rng() * C, 8 + rng() * 14, 6 + rng() * 9, rng() * 3, 0, TAU); g.fill(); }
      for (let k = 0; k < 3; k++) { g.fillStyle = `rgba(0,0,0,${0.15 + rng() * 0.2})`; g.beginPath(); g.ellipse(X + rng() * C, Y + rng() * C, 4 + rng() * 10, 3 + rng() * 6, rng() * 3, 0, TAU); g.fill(); }
      const ed = [[0, -1], [0, 1], [-1, 0], [1, 0]]; g.fillStyle = D.wall[2];
      for (const [dx, dy] of ed) if (at(x + dx, y + dy) !== '#') { if (dy === 1) { g.fillRect(X, Y + C - 12, C, 12); g.fillStyle = 'rgba(255,255,255,0.08)'; g.fillRect(X, Y + C - 12, C, 2); g.fillStyle = D.wall[2]; } else if (dy === -1) g.fillRect(X, Y, C, 4); else if (dx === -1) g.fillRect(X, Y, 5, C); else g.fillRect(X + C - 5, Y, 5, C); }
      continue;
    }
    g.fillStyle = D.floor[0]; g.fillRect(X, Y, C, C); if (rng() < 0.35) { g.fillStyle = D.floor[1]; g.beginPath(); g.ellipse(X + rng() * C, Y + rng() * C, 10 + rng() * 16, 6 + rng() * 10, rng() * 3, 0, TAU); g.fill(); }
    if (at(x, y - 1) === '#') { g.fillStyle = 'rgba(0,0,0,0.4)'; g.fillRect(X, Y, C, 14); } // 벽 아래 그림자
    for (let k = 0; k < 2; k++) { g.fillStyle = `rgba(0,0,0,${0.06 + rng() * 0.12})`; g.beginPath(); g.ellipse(X + rng() * C, Y + rng() * C, 3 + rng() * 12, 2 + rng() * 6, rng() * 3, 0, TAU); g.fill(); }
    for (let k = 0; k < 2; k++) { g.fillStyle = rng() < 0.5 ? 'rgba(0,0,0,0.3)' : 'rgba(200,190,170,0.12)'; g.fillRect(X + rng() * C, Y + rng() * C, 2 + rng() * 3, 2 + rng() * 2); }
    if (ch === ',') { // 선로 · 도로
      if (U.tpl === 'ridge') { g.fillStyle = '#2a2c30'; g.fillRect(X, Y, C, C); if (x % 5 === 2 && y % 3 === 0) { g.fillStyle = 'rgba(230,220,120,0.5)'; g.fillRect(X + C / 2 - 2, Y + 6, 4, C - 12); } }
      else { const vert = at(x, y - 1) === ',' || at(x, y + 1) === ','; g.fillStyle = '#4a3a2a'; if (vert) { for (let k = 0; k < 3; k++) g.fillRect(X + 6, Y + k * 17 + 2, C - 12, 6); g.fillStyle = '#8a8a8e'; g.fillRect(X + 13, Y, 3, C); g.fillRect(X + C - 16, Y, 3, C); } else { for (let k = 0; k < 3; k++) g.fillRect(X + k * 17 + 2, Y + 6, 6, C - 12); g.fillStyle = '#8a8a8e'; g.fillRect(X, Y + 13, C, 3); g.fillRect(X, Y + C - 16, C, 3); } }
    }
    if (ch === '=') { g.fillStyle = '#5a5650'; g.fillRect(X, Y, C, C); g.fillStyle = 'rgba(230,210,90,0.65)'; g.fillRect(X, (at(x, y + 1) === ',' ? Y + C - 6 : Y + 2), C, 4); }
    if (ch === '~' || ch === 'W') { g.fillStyle = ch === 'W' ? 'rgba(20,50,70,0.95)' : 'rgba(40,80,90,0.75)'; g.fillRect(X, Y, C, C); g.strokeStyle = 'rgba(150,210,230,0.18)'; g.lineWidth = 1.5; g.beginPath(); const yy2 = Y + 10 + rng() * 30; g.moveTo(X + 4, yy2); g.quadraticCurveTo(X + C / 2, yy2 - 4, X + C - 4, yy2); g.stroke(); }
    if ('ABC'.includes(ch)) { g.fillStyle = '#4a4436'; g.fillRect(X - 25, Y + 4, C + 50, C - 8); g.fillStyle = 'rgba(255,255,255,0.08)'; for (let k = 0; k < 4; k++) g.fillRect(X - 22, Y + 8 + k * 10, C + 44, 3); }
  }
  return (U.cv[ci] = cv);
}
function drawUpFloor(c, v) {
  const U = G.up, st = U.st;
  c.fillStyle = '#050403'; c.fillRect(v.x0 - 10, v.y0 - 10, v.x1 - v.x0 + 20, v.y1 - v.y0 + 20);
  const c0 = Math.max(0, Math.floor((v.y0 - U.oy) / (UP_CH * UP_CELL))), c1 = Math.min(Math.ceil(U.H / UP_CH) - 1, Math.floor((v.y1 - U.oy) / (UP_CH * UP_CELL)));
  c.imageSmoothingEnabled = true;
  for (let ci = c0; ci <= c1; ci++) { const cv = upChunk(ci); c.drawImage(cv, U.ox, U.oy + ci * UP_CH * UP_CELL, U.W * UP_CELL, UP_CH * UP_CELL); }
  const C = UP_CELL, inV = (x, y, m) => x > v.x0 - m && x < v.x1 + m && y > v.y0 - m && y < v.y1 + m;
  // 막힌 묶음: 잔해 · 문 · 깊은 물 · 갈라진 벽
  for (const k in U.grp) {
    const gr = U.grp[k]; if (!gr.rects.length || !inV(gr.x, gr.y, 300)) continue;
    for (const [a, b] of gr.cells) {
      const X = U.ox + a * C, Y = U.oy + b * C, r2 = mulberry32(a * 31 + b * 17);
      if (gr.k === 'R') { c.fillStyle = '#3a3026'; c.fillRect(X, Y, C, C); for (let q = 0; q < 5; q++) { c.fillStyle = r2() < 0.5 ? '#6a5a46' : '#4a3e30'; c.beginPath(); c.ellipse(X + r2() * C, Y + r2() * C, 6 + r2() * 12, 5 + r2() * 9, r2() * 3, 0, TAU); c.fill(); } c.strokeStyle = 'rgba(0,0,0,0.5)'; c.lineWidth = 1; c.strokeRect(X + 2, Y + 2, C - 4, C - 4); }
      else if (gr.k === 'd' || gr.k === 'D') { c.fillStyle = gr.k === 'D' ? '#5a2a22' : '#5a4a2a'; c.fillRect(X + 2, Y + 2, C - 4, C - 4); c.fillStyle = 'rgba(0,0,0,0.35)'; for (let q = 0; q < 4; q++) c.fillRect(X + 4, Y + 6 + q * 11, C - 8, 3); c.fillStyle = gr.k === 'D' ? '#ff5a3a' : '#ffd36a'; c.fillRect(X + C / 2 - 3, Y + C / 2 - 3, 6, 6); }
      else if (gr.k === 's') { c.strokeStyle = 'rgba(200,190,170,0.35)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(X + 10, Y + 6); c.lineTo(X + 22, Y + 24); c.lineTo(X + 16, Y + 40); c.moveTo(X + 22, Y + 24); c.lineTo(X + 38, Y + 30); c.stroke(); }
    }
    if (gr.k === 'D' || gr.k === 'd') { c.font = 'bold 11px "Noto Sans KR",sans-serif'; c.textAlign = 'center'; c.lineWidth = 3; c.strokeStyle = 'rgba(0,0,0,0.85)'; const t = gr.k === 'D' ? '전동 방화문 (전력)' : '방화문'; c.strokeText(t, gr.x, gr.y - 30); c.fillStyle = gr.k === 'D' ? '#ff8a6a' : '#ffd36a'; c.fillText(t, gr.x, gr.y - 30); }
  }
  // 물건
  for (const k in U.cell) {
    const o = U.cell[k]; if (!inV(o.x, o.y, 80)) continue; const x = o.x, y = o.y;
    switch (o.k) {
      case 'G': c.fillStyle = '#3a3a30'; c.fillRect(x - 22, y - 16, 44, 32); c.fillStyle = st.pw ? '#7cff9a' : '#ffd36a'; c.fillRect(x - 14, y - 8, 10, 6); c.fillStyle = '#222'; for (let q = 0; q < 4; q++) c.fillRect(x + 2 + q * 4, y - 10, 2, 20); if (st.pw) { c.globalCompositeOperation = 'lighter'; glow(c, x, y, 30, 'rgba(124,255,154,0.25)'); c.globalCompositeOperation = 'source-over'; } break;
      case 'U': c.fillStyle = '#2a4048'; c.beginPath(); c.arc(x, y, 18, 0, TAU); c.fill(); c.strokeStyle = st.wt ? '#7cff9a' : '#7fe0ff'; c.lineWidth = 3; c.beginPath(); c.arc(x, y, 12, G.t * (st.wt ? 4 : 0), G.t * (st.wt ? 4 : 0) + 4.5); c.stroke(); break;
      case 'c': if (!st.c[k]) { c.fillStyle = '#5a4428'; c.fillRect(x - 15, y - 11, 30, 22); c.strokeStyle = '#2a1e10'; c.lineWidth = 2; c.strokeRect(x - 15, y - 11, 30, 22); c.fillStyle = '#c8913a'; c.fillRect(x - 3, y - 3, 6, 6); } else { c.fillStyle = 'rgba(60,46,30,0.6)'; c.fillRect(x - 15, y - 4, 30, 12); } break;
      case 'o': if (!st.o[k]) { for (let q = 0; q < 4; q++) { const a = q * 1.6; c.fillStyle = U.D.trim; c.beginPath(); c.moveTo(x + Math.cos(a) * 4, y + Math.sin(a) * 4); c.lineTo(x + Math.cos(a) * 16, y + Math.sin(a) * 16 - 4); c.lineTo(x + Math.cos(a + 0.4) * 10, y + Math.sin(a + 0.4) * 10); c.fill(); } c.globalCompositeOperation = 'lighter'; glow(c, x, y, 18, 'rgba(255,200,120,0.2)'); c.globalCompositeOperation = 'source-over'; } break;
      case 'r': if (!st.r[k]) { c.fillStyle = '#c27aff'; c.fillRect(x - 6, y - 8, 12, 16); c.fillStyle = '#2a1a3a'; c.fillRect(x - 4, y - 5, 8, 2); c.fillRect(x - 4, y - 1, 8, 2); } break;
      case 'K': c.fillStyle = '#6a6040'; for (let q = -1; q <= 1; q++) { c.beginPath(); c.ellipse(x + q * 16, y + 14, 10, 6, 0, 0, TAU); c.fill(); } c.fillStyle = st.post ? '#3a3a30' : '#5a7a40'; c.fillRect(x - 10, y - 14, 20, 16); break;
      case 'l': c.fillStyle = '#2a2a2a'; c.fillRect(x - 3, y - 3, 6, 6); if (st.pw) { c.globalCompositeOperation = 'lighter'; glow(c, x, y, 26, 'rgba(255,230,160,0.5)'); c.globalCompositeOperation = 'source-over'; } break;
    }
  }
  // 출입구: 사다리 · 계단 + 이름
  for (const L in U.exits) { const e = U.exits[L], x = U.ox + (e.cx + 0.5) * C, y = U.oy + (e.cy + 0.5) * C, s = U.ends[L];
    c.fillStyle = '#6a6250'; for (let q = 0; q < 5; q++) c.fillRect(x - 14, y - 20 + q * 9, 28, 3); c.fillStyle = '#8a8270'; c.fillRect(x - 16, y - 22, 3, 44); c.fillRect(x + 13, y - 22, 3, 44);
    c.globalCompositeOperation = 'lighter'; glow(c, x, y - 10, 40 + Math.sin(G.t * 2) * 4, s ? 'rgba(200,230,255,0.28)' : 'rgba(255,90,60,0.2)'); c.globalCompositeOperation = 'source-over';
    const t = s ? `출구 ${L} → ${SECTORS[s.sec] ? SECTORS[s.sec].name : '지상'}` : `출구 ${L} (무너짐)`; c.font = 'bold 12px "Noto Sans KR",sans-serif'; c.textAlign = 'center'; c.lineWidth = 3; c.strokeStyle = 'rgba(0,0,0,0.85)'; c.strokeText(t, x, y - 32); c.fillStyle = s ? '#d8f0ff' : '#ff8a6a'; c.fillText(t, x, y - 32); }
}
// 어둠: 정전이면 손전등만, 전력이 있으면 조명 주변이 밝다
function drawUpOverlay(c, v) {
  const U = G.up, st = U.st, P = S.player;
  const cv = G.darkCv || (G.darkCv = document.createElement('canvas'));
  const W = Math.ceil(VW / 2), H = Math.ceil(VH / 2); if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
  const g = cv.getContext('2d'), z = G.cam.z, sx = x => (x - G.cam.x) * z / 2 + W / 2, sy = y => (y - G.cam.y) * z / 2 + H / 2;
  g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, W, H); g.fillStyle = st.pw ? 'rgba(2,2,4,0.62)' : 'rgba(2,2,4,0.93)'; g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = 'destination-out';
  const hole = (x, y, r, a) => { const X = sx(x), Y = sy(y), R = r * z / 2; g.fillStyle = rg(g, X, Y, 0, R, [[0, `rgba(0,0,0,${a})`], [1, 'rgba(0,0,0,0)']]); g.beginPath(); g.arc(X, Y, R, 0, TAU); g.fill(); };
  hole(P.x, P.y, 170, 1);
  const px = sx(P.x), py = sy(P.y), a = P._aim ?? 0, Lr = 540 * z / 2 * faLightMul(); // 전술 조명 부품: 손전등 범위 확대
  g.fillStyle = rg(g, px, py, 0, Lr, [[0, 'rgba(0,0,0,0.95)'], [0.7, 'rgba(0,0,0,0.6)'], [1, 'rgba(0,0,0,0)']]); g.beginPath(); g.moveTo(px, py); g.arc(px, py, Lr, a - 0.42, a + 0.42); g.closePath(); g.fill();
  for (const k in U.cell) { const o = U.cell[k]; if (o.x < v.x0 - 300 || o.x > v.x1 + 300 || o.y < v.y0 - 300 || o.y > v.y1 + 300) continue; if (o.k === 'l' && st.pw) hole(o.x, o.y, 280, 0.85); else if (o.k === 'G' || o.k === 'K') hole(o.x, o.y, 90, 0.5); else if (o.k === 'o' && !st.o[k]) hole(o.x, o.y, 50, 0.35); }
  for (const L in U.exits) { const e = U.exits[L]; hole(U.ox + (e.cx + 0.5) * UP_CELL, U.oy + (e.cy + 0.5) * UP_CELL, 150, 0.7); }
  for (const f of G.fx) if (f.k === 'boom' || f.k === 'nova') hole(f.x, f.y, 160, 0.6);
  g.globalCompositeOperation = 'source-over';
  const m = c.getTransform(); c.setTransform(DPR, 0, 0, DPR, 0, 0); c.imageSmoothingEnabled = true; c.drawImage(cv, 0, 0, VW, VH); c.setTransform(m);
}
