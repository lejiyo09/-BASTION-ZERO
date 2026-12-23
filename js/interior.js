'use strict';
// ============================================================
// 진입 가능한 건물 — 바깥 세계의 실제 건물 오브젝트 + 내부 공간(층 · 방 · 문 · 잠금 · 보관함 · 위험 요소 · 실내 전투)
//  · 건물 위치는 시드로 정하고 처음 정해진 위치를 저장해 영구히 고정한다 (S.bldPos)
//  · 내부 구조는 건물 시드로 결정된다 (같은 건물은 늘 같은 구조, 건물마다 다른 구조)
//  · 탐색 상태(연 보관함 · 연 문 · 처치한 적 · 구조한 생존자 · 전원 · 붕괴한 바닥)는 S.bld[id] 에 영구 저장
//  · 내부 공간은 세계 동쪽 바깥의 별도 띠(IPLANE)에 만들어진다 — 바깥 세계(습격 · 생산 · 연구 · 시설 · 요새)는 그대로 계속 돌아간다
// ============================================================

// ---------- 건물 종류 ----------
// cw/ch: 내부 크기(칸, 50px) · fl: 지상 층 수 범위 · base: 지하층 확률 · fam: 전리품 계열(null = 지역)
// rooms: 층별 방 역할 (첫 칸은 입구 쪽 방) · secure: 잠긴 방 역할 · gas: 유독 가스 방 · boss: 실내 보스가 있는 방
const BTYPES = {
  house:    { name: '주택',          w: 230, h: 180, cw: 15, ch: 11, fl: [1, 2], base: 0.45, fam: null, dark: 0.2,
              rooms: ['living', 'bedroom', 'kitchen', 'storage', 'bath'], up: ['bedroom', 'bedroom', 'storage', 'bath'], bsm: ['basement', 'storage'], npc: 0.12 },
  apartment:{ name: '아파트',        w: 300, h: 250, cw: 19, ch: 13, fl: [2, 3], base: 0.3, fam: null, dark: 0.3, elev: true,
              rooms: ['lobby', 'unit', 'unit', 'storage', 'unit'], up: ['hall', 'unit', 'unit', 'unit', 'storage'], bsm: ['storage', 'boiler'], npc: 0.25 },
  factory:  { name: '폐공장',        w: 420, h: 300, cw: 25, ch: 17, fl: [1, 1], base: 0.2, fam: 'fac', dark: 0.35,
              rooms: ['loading', 'line', 'line', 'control', 'storage', 'office'], bsm: ['boiler', 'storage'], secure: 'control', npc: 0.1 },
  armory:   { name: '군수고',        w: 300, h: 220, cw: 19, ch: 13, fl: [1, 1], base: 0.6, fam: 'mil', dark: 0.3,
              rooms: ['guard', 'armory', 'storage', 'office', 'vault'], bsm: ['vault', 'storage'], secure: 'vault', boss: 'vault', npc: 0.05 },
  lab:      { name: '연구소',        w: 320, h: 240, cw: 21, ch: 15, fl: [1, 2], base: 0.5, fam: 'lab', dark: 0.35,
              rooms: ['reception', 'lab', 'lab', 'office', 'server', 'quarantine'], up: ['lab', 'office', 'server', 'lab'], bsm: ['quarantine', 'server'], secure: 'quarantine', gas: 'quarantine', boss: 'quarantine', npc: 0.15 },
  hospital: { name: '병원',          w: 360, h: 260, cw: 23, ch: 15, fl: [2, 3], base: 0.4, fam: 'bio', dark: 0.3, elev: true,
              rooms: ['reception', 'ward', 'pharmacy', 'surgery', 'office', 'ward'], up: ['ward', 'ward', 'surgery', 'office', 'pharmacy'], bsm: ['morgue', 'storage'], secure: 'pharmacy', gas: 'morgue', npc: 0.3 },
  bunker:   { name: '지하 벙커',      w: 190, h: 150, cw: 21, ch: 15, fl: [0, 0], base: 1, fam: 'mil', dark: 1, under: true,
              rooms: ['hall'], bsm: ['hall', 'barracks', 'armory', 'power', 'command', 'storage'], secure: 'command', boss: 'command', npc: 0.15 },
  garage:   { name: '정비소',        w: 260, h: 200, cw: 17, ch: 13, fl: [1, 1], base: 0.25, fam: 'fac', dark: 0.25,
              rooms: ['bay', 'bay', 'parts', 'office'], bsm: ['storage', 'pit'], npc: 0.12 },
  comms:    { name: '통신 시설',      w: 220, h: 200, cw: 15, ch: 13, fl: [1, 2], base: 0.3, fam: 'lab', dark: 0.4,
              rooms: ['control', 'server', 'office', 'storage'], up: ['server', 'antenna', 'office'], bsm: ['server', 'storage'], secure: 'server', npc: 0.1 },
  shop:     { name: '상점',          w: 230, h: 170, cw: 15, ch: 11, fl: [1, 1], base: 0.3, fam: null, dark: 0.2,
              rooms: ['shop', 'storage', 'office'], bsm: ['storage'], npc: 0.2 },
  power:    { name: '발전소',        w: 400, h: 300, cw: 25, ch: 17, fl: [1, 1], base: 0.5, fam: 'fac', dark: 0.8,
              rooms: ['hall', 'turbine', 'turbine', 'control', 'storage', 'reactor'], bsm: ['reactor', 'storage'], secure: 'reactor', gas: 'reactor', boss: 'reactor', npc: 0.05 },
  parking:  { name: '지하 주차장',    w: 260, h: 190, cw: 25, ch: 17, fl: [0, 0], base: 1, fam: 'mil', dark: 0.9, under: true,
              rooms: ['ramp'], bsm: ['ramp', 'parking', 'parking', 'security', 'storage'], secure: 'security', npc: 0.15 },
};
const BTYPE_BY_BIOME = {
  city:    { apartment: 4, house: 3, shop: 3, hospital: 1.5, garage: 2, comms: 1.2, parking: 1.4, lab: 0.8, armory: 0.6, factory: 0.8, power: 0.5, bunker: 0.5 },
  volcano: { factory: 3, power: 1.6, armory: 1.5, garage: 2, bunker: 1.2, house: 1.2, comms: 0.8, shop: 0.6, lab: 0.6 },
  snow:    { lab: 2.5, bunker: 2, comms: 2, house: 2, armory: 1, power: 0.8, hospital: 0.6, garage: 0.8 },
  forest:  { house: 3.5, lab: 1.5, garage: 1.4, hospital: 1, shop: 1, comms: 0.8, bunker: 0.8, factory: 0.6 },
  abyss:   { lab: 2, bunker: 1 },
};
// 방 역할: 이름 · 바닥 · 가구 · 수색 가중치
const ROOMS = {
  living: { name: '거실', floor: 'wood', furn: ['sofa', 'table', 'shelf', 'tv', 'rug'], cont: ['shelf', 'cabinet'], w: { med: 2, thr: 1, wpn: 0.6 } },
  bedroom: { name: '침실', floor: 'carpet', furn: ['bed', 'wardrobe', 'desk'], cont: ['wardrobe', 'cabinet'], w: { arm: 1.6, med: 1.5, pack: 0.4 } },
  kitchen: { name: '부엌', floor: 'tile', furn: ['counter', 'fridge', 'stove', 'table'], cont: ['fridge', 'cabinet'], w: { med: 2.5, thr: 1 } },
  storage: { name: '창고', floor: 'concrete', furn: ['crate', 'crate', 'shelf', 'barrel'], cont: ['crate', 'shelf', 'crate'], w: { thr: 2, med: 1, mod: 0.6, wpn: 0.8, arm: 0.6 }, mat: 1.6 },
  bath: { name: '욕실', floor: 'tile', furn: ['tub', 'cabinet'], cont: ['cabinet'], w: { med: 3 } },
  basement: { name: '지하실', floor: 'concrete', furn: ['crate', 'boiler', 'shelf', 'barrel'], cont: ['crate', 'locker'], w: { wpn: 1, thr: 2, bp: 0.4 }, mat: 1.2 },
  lobby: { name: '로비', floor: 'tile', furn: ['counter', 'bench', 'plant', 'mailbox'], cont: ['mailbox'], w: { med: 1, thr: 1 } },
  hall: { name: '복도', floor: 'concrete', furn: ['bench', 'plant', 'locker'], cont: ['locker'], w: { thr: 1, med: 1 } },
  unit: { name: '세대', floor: 'wood', furn: ['bed', 'sofa', 'table', 'fridge', 'wardrobe'], cont: ['wardrobe', 'fridge', 'cabinet'], w: { med: 2, arm: 1, wpn: 0.8, pack: 0.3 } },
  boiler: { name: '보일러실', floor: 'grate', furn: ['boiler', 'pipes', 'barrel'], cont: ['toolbox'], w: { mod: 1, tmod: 0.6, thr: 1 }, mat: 1.5 },
  loading: { name: '하역장', floor: 'concrete', furn: ['crate', 'crate', 'forklift', 'barrel'], cont: ['crate', 'crate'], w: { thr: 1.5, wpn: 1, mod: 0.6 }, mat: 2 },
  line: { name: '생산 라인', floor: 'grate', furn: ['conveyor', 'machine', 'machine', 'barrel'], cont: ['toolbox', 'crate'], w: { mod: 1.2, tmod: 1, wpn: 0.6 }, mat: 2.2 },
  control: { name: '제어실', floor: 'metal', furn: ['console', 'console', 'desk', 'servers'], cont: ['locker', 'safe'], w: { bp: 1.4, tmod: 1, mod: 1 }, sec: true },
  office: { name: '사무실', floor: 'carpet', furn: ['desk', 'desk', 'shelf', 'plant'], cont: ['cabinet', 'desk'], w: { bp: 0.8, med: 1, thr: 0.8 } },
  guard: { name: '경비실', floor: 'metal', furn: ['desk', 'locker', 'rack'], cont: ['locker', 'rack'], w: { wpn: 2, thr: 2, arm: 1 } },
  armory: { name: '무기고', floor: 'metal', furn: ['rack', 'rack', 'crate', 'locker'], cont: ['rack', 'rack', 'locker'], w: { wpn: 3, thr: 2, arm: 1.5, mod: 0.6 } },
  vault: { name: '보안 금고', floor: 'metal', furn: ['safe', 'rack', 'crate'], cont: ['safe', 'rack', 'safe'], w: { bp: 2.5, wpn: 2, arm: 1.5 }, sec: true, luck: 0.8 },
  reception: { name: '접수처', floor: 'tile', furn: ['counter', 'bench', 'plant'], cont: ['cabinet'], w: { med: 1.5, thr: 0.6 } },
  lab: { name: '실험실', floor: 'lab', furn: ['bench', 'bench', 'tank', 'cabinet'], cont: ['cabinet', 'bench'], w: { bp: 1, mod: 1.4, tmod: 0.8, med: 1 }, mat: 1.2 },
  server: { name: '서버실', floor: 'metal', furn: ['servers', 'servers', 'console'], cont: ['servers', 'locker'], w: { mod: 1.6, tmod: 1.4, bp: 1 } },
  quarantine: { name: '격리 구역', floor: 'lab', furn: ['pod', 'pod', 'tank', 'bench'], cont: ['pod', 'cabinet'], w: { bp: 2.5, arm: 1.5, wpn: 1.5 }, sec: true, luck: 0.8 },
  ward: { name: '병동', floor: 'tile', furn: ['hbed', 'hbed', 'hbed', 'curtain'], cont: ['medcab', 'cabinet'], w: { med: 4, arm: 0.5 } },
  pharmacy: { name: '약제실', floor: 'tile', furn: ['medcab', 'medcab', 'shelf', 'counter'], cont: ['medcab', 'medcab', 'safe'], w: { med: 5, bp: 0.8 }, sec: true },
  surgery: { name: '수술실', floor: 'lab', furn: ['optable', 'cabinet', 'console'], cont: ['medcab', 'cabinet'], w: { med: 3, arm: 0.8 } },
  morgue: { name: '영안실', floor: 'lab', furn: ['drawers', 'drawers', 'optable'], cont: ['drawers'], w: { med: 1.5, arm: 1, bp: 0.6 } },
  barracks: { name: '숙소', floor: 'metal', furn: ['bunk', 'bunk', 'locker', 'locker'], cont: ['locker', 'locker'], w: { arm: 2, wpn: 1.2, med: 1.5 } },
  power: { name: '전력실', floor: 'grate', furn: ['generator', 'pipes', 'console'], cont: ['toolbox'], w: { mod: 1.4, tmod: 1 }, mat: 1.4 },
  command: { name: '지휘실', floor: 'metal', furn: ['console', 'table', 'servers', 'safe'], cont: ['safe', 'locker'], w: { bp: 2.5, wpn: 1.5, arm: 1.2 }, sec: true, luck: 0.8 },
  bay: { name: '정비 구역', floor: 'concrete', furn: ['car', 'toolbox', 'lift', 'barrel'], cont: ['toolbox', 'car'], w: { mod: 1.2, thr: 1, wpn: 0.6 }, mat: 1.8 },
  parts: { name: '부품 창고', floor: 'concrete', furn: ['shelf', 'shelf', 'crate'], cont: ['shelf', 'crate', 'shelf'], w: { mod: 1.6, tmod: 1.2 }, mat: 2 },
  pit: { name: '정비 피트', floor: 'grate', furn: ['toolbox', 'barrel', 'pipes'], cont: ['toolbox'], w: { mod: 1, thr: 1 }, mat: 1.5 },
  antenna: { name: '안테나실', floor: 'metal', furn: ['servers', 'console', 'pipes'], cont: ['locker'], w: { mod: 1, bp: 0.8 } },
  shop: { name: '매장', floor: 'tile', furn: ['counter', 'shelf', 'shelf', 'shelf'], cont: ['shelf', 'shelf', 'counter'], w: { med: 2, thr: 2, wpn: 0.8, pack: 0.5 } },
  turbine: { name: '터빈실', floor: 'grate', furn: ['turbine', 'pipes', 'console'], cont: ['toolbox'], w: { mod: 1, tmod: 1.4 }, mat: 2 },
  reactor: { name: '반응로', floor: 'metal', furn: ['reactor', 'pipes', 'console'], cont: ['safe', 'locker'], w: { bp: 2.5, mod: 1, arm: 1 }, sec: true, luck: 0.9, mat: 1.5 },
  ramp: { name: '진입로', floor: 'asphalt', furn: ['barrier', 'car'], cont: ['car'], w: { thr: 1, med: 1 } },
  parking: { name: '주차 구역', floor: 'asphalt', furn: ['car', 'car', 'car', 'pillar'], cont: ['car', 'car'], w: { wpn: 1, thr: 1.4, med: 1, pack: 0.4 } },
  security: { name: '보안실', floor: 'metal', furn: ['console', 'locker', 'rack'], cont: ['locker', 'rack', 'safe'], w: { wpn: 2, bp: 1.5, arm: 1 }, sec: true },
};
const IB_FLOOR_NAME = f => f < 0 ? `지하 ${-f}층` : `${f + 1}층`;
const IB_OX = WORLD + 200, IB_CELL = 50, IB_FY = f => NWY + 1200 + (f + 1) * 2700; // 층마다 세로로 다른 영역

// ---------- 바깥 세계: 건물 배치 (genTerrain 에서 호출) ----------
function bldRng(id) { let h = 2166136261; for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619); return mulberry32((h ^ S.seed) >>> 0); }
function genBuildings(ctx) {
  S.bldPos = S.bldPos || {};
  const list = [];
  forSectors((m, i) => {
    if (m.core || m.start) return;
    const key = SKEY(i), rng = mulberry32((S.seed ^ Math.imul(key + 13, 0x27d4eb2d)) >>> 0);
    const o = sectorOrigin(i), core = m.c25 !== undefined;
    const T = terrOf(i);
    let n = core ? (rng() < 0.75 ? 1 : 2) : 7 + Math.floor(rng() * 4); // 건물 7~10채 (총·도면 파밍의 주 무대)
    // 지형별 건물 밀도 (황무지는 비워 둔다). 이미 들어가 본 건물은 남긴다
    if (!core) { n = Math.round(n * (0.5 + 0.5 * (T.bld ?? 1))); for (let k = 13; k >= n; k--) if (S.bld && S.bld[`b${key}_${k}`] && S.bldPos[`b${key}_${k}`]) { n = k + 1; break; } }
    const wt = T.btype || BTYPE_BY_BIOME[m.biome] || BTYPE_BY_BIOME.city;
    const wpr = (w) => { let s = 0; for (const k in w) s += w[k]; let r = rng() * s; for (const k in w) { r -= w[k]; if (r <= 0) return k; } return Object.keys(w)[0]; };
    // 군집 중심 하나 + 흩어진 건물
    const cx = o.x + 450 + rng() * 1100, cy = o.y + 450 + rng() * 1100;
    for (let k = 0; k < n; k++) {
      const id = `b${key}_${k}`, rt = wpr(wt), type = S.bldPos[id] && BTYPES[S.bldPos[id].t] ? S.bldPos[id].t : rt, T = BTYPES[type];
      const vr = rng(), cl = k < 2 || rng() < 0.5;
      let pos = S.bldPos[id] && S.bldPos[id].t === type ? S.bldPos[id] : null;
      if (!pos) {
        // 위치 후보는 건물마다 고정된 난수열로 뽑는다 — 앞 건물이 저장돼 있든 없든 같은 결과 (로드할 때마다 새 건물이 생기던 문제)
        const pr = bldRng(id + ':pos');
        for (let t = 0; t < 60 && !pos; t++) {
          const x = cl ? cx + (pr() - 0.5) * 900 : o.x + 320 + pr() * (SECT - 640), y = cl ? cy + (pr() - 0.5) * 900 : o.y + 320 + pr() * (SECT - 640);
          if (x < o.x + 220 || x > o.x + SECT - 220 || y < o.y + 220 || y > o.y + SECT - 260) continue;
          if (ctx.free(x, y, T.w, T.h)) pos = { x: Math.round(x), y: Math.round(y), t: type };
        }
        if (!pos) continue;
        S.bldPos[id] = pos;
      }
      const ob = ctx.rect(pos.x, pos.y, T.w - 10, T.h - 14, 'house'); ob.bid = id;
      const fl = T.fl[0] + Math.floor(vr * (T.fl[1] - T.fl[0] + 1));
      const b = { k: 'bldg', id, type, sec: i, x: pos.x, y: pos.y, w: T.w, h: T.h, r: Math.hypot(T.w, T.h) / 2, floors: fl, basement: T.base >= 1 || bldRng(id)() < T.base, v: (vr * 4) | 0,
        door: { x: pos.x, y: pos.y + T.h / 2 + 18 } };
      ctx.avoid(pos.x, pos.y, b.r + 20); ctx.avoid(b.door.x, b.door.y, 60);
      list.push(b);
    }
  });
  G.bldgs = list;
  G.bldIndex = {}; for (const b of list) G.bldIndex[b.id] = b;
  return list;
}
function bldState(id) { S.bld = S.bld || {}; return S.bld[id] || (S.bld[id] = { c: {}, d: {}, k: {}, npc: 0, pw: 0, col: {}, tr: {}, key: 0, seen: 0 }); }
function bldExplored(b) { const st = S.bld && S.bld[b.id]; if (!st) return null; const L = ibLayout(b); const tot = L.conts, got = Object.keys(st.c).length; return { got, tot }; }

// ---------- 내부 구조 생성 (건물 시드로 결정) ----------
const IB_LAYOUT = {};
function ibLayout(b) {
  if (IB_LAYOUT[b.id]) return IB_LAYOUT[b.id];
  const T = BTYPES[b.type], rng = bldRng(b.id + ':L');
  const floors = [];
  const lo = b.basement ? -1 : 0, hi = Math.max(0, b.floors - 1);
  for (let f = lo; f <= hi; f++) {
    if (f === 0 && T.under) { floors.push(ibGenFloor(b, f, rng, T.rooms, true)); continue; }
    const roles = f < 0 ? T.bsm : f > 0 ? (T.up || T.rooms) : T.rooms;
    floors.push(ibGenFloor(b, f, rng, roles, false));
  }
  // 층 연결 (계단 · 엘리베이터)
  for (let k = 0; k < floors.length - 1; k++) {
    const A = floors[k], B = floors[k + 1];
    const sa = ibPlaceObj(A, rng, 'stairs', 2, 2, true), sb = ibPlaceObj(B, rng, 'stairs', 2, 2, true);
    if (sa && sb) { sa.to = { f: B.f, x: sb.x, y: sb.y }; sb.to = { f: A.f, x: sa.x, y: sa.y }; sa.dir = 'up'; sb.dir = 'down'; }
    if (T.elev && k >= 0) { const ea = ibPlaceObj(A, rng, 'elev', 2, 2, true), eb = ibPlaceObj(B, rng, 'elev', 2, 2, true); if (ea && eb) { ea.to = { f: B.f, x: eb.x, y: eb.y }; eb.to = { f: A.f, x: ea.x, y: ea.y }; ea.dir = 'up'; eb.dir = 'down'; } }
  }
  // 전원 차단기 (어두운 건물)
  const darkB = bldRng(b.id + ':D')() < T.dark;
  if (darkB) { const F = floors[Math.floor(rng() * floors.length)]; const fb = ibPlaceObj(F, rng, 'fuse', 1, 1, false); if (fb) fb.fuse = true; }
  // 보안 카드: 잠긴 방이 있으면 다른 보관함 하나에 넣는다
  const locked = floors.some(F => F.doors.some(d => d.lock));
  if (locked) { const all = floors.flatMap(F => F.objs.filter(o => o.cont && !F.rooms[o.room].sec)); if (all.length) all[Math.floor(rng() * all.length)].key = true; }
  // 생존자
  if (rng() < T.npc) { const F = floors[Math.floor(rng() * floors.length)]; const o = ibPlaceObj(F, rng, 'npc', 1, 1, false); if (o) o.npc = true; }
  const L = { b, floors, dark: darkB, conts: floors.reduce((a, F) => a + F.objs.filter(o => o.cont).length, 0) };
  IB_LAYOUT[b.id] = L;
  return L;
}
// 한 층: 칸 격자(0 바닥, 1 벽, 2 문 자리, 3 창문 벽) + BSP 방 나누기
function ibGenFloor(b, f, rng, roles, under) {
  const T = BTYPES[b.type], W = under ? 9 : T.cw, H = under ? 7 : T.ch; // 지하 시설의 지상 부분은 작은 출입구 건물
  const g = new Uint8Array(W * H);
  for (let x = 0; x < W; x++) { g[x] = 1; g[(H - 1) * W + x] = 1; }
  for (let y = 0; y < H; y++) { g[y * W] = 1; g[y * W + W - 1] = 1; }
  const leaves = [], splits = [];
  const want = Math.max(1, roles.length);
  const split = (r, depth) => {
    const canV = r.w >= 9, canH = r.h >= 8;
    if (leaves.length + 1 >= want * 1.0 && depth > 0 && rng() < 0.5 || (!canV && !canH) || depth > 4) { leaves.push(r); return; }
    const vert = canV && (!canH || r.w / r.h > 1.15 || (r.w / r.h > 0.85 && rng() < 0.5));
    if (vert) { const p = r.x + 4 + Math.floor(rng() * (r.w - 8)); for (let y = r.y; y < r.y + r.h; y++) g[y * W + p] = 1; splits.push({ v: true, p, a: r.y, b: r.y + r.h - 1 }); split({ x: r.x, y: r.y, w: p - r.x, h: r.h }, depth + 1); split({ x: p + 1, y: r.y, w: r.x + r.w - p - 1, h: r.h }, depth + 1); }
    else { const p = r.y + 4 + Math.floor(rng() * (r.h - 7)); for (let x = r.x; x < r.x + r.w; x++) g[p * W + x] = 1; splits.push({ v: false, p, a: r.x, b: r.x + r.w - 1 }); split({ x: r.x, y: r.y, w: r.w, h: p - r.y }, depth + 1); split({ x: r.x, y: p + 1, w: r.w, h: r.y + r.h - p - 1 }, depth + 1); }
  };
  split({ x: 1, y: 1, w: W - 2, h: H - 2 }, 0);
  const at = (x, y) => (x < 0 || y < 0 || x >= W || y >= H) ? 1 : g[y * W + x];
  // 문: 나눈 벽마다 하나 (양쪽 모두 바닥인 2칸)
  const doors = [];
  for (const s of splits) {
    const cand = [];
    for (let t = s.a; t < s.b; t++) {
      const ok = s.v ? at(s.p - 1, t) === 0 && at(s.p + 1, t) === 0 && at(s.p - 1, t + 1) === 0 && at(s.p + 1, t + 1) === 0 && at(s.p, t) === 1 && at(s.p, t + 1) === 1
                     : at(t, s.p - 1) === 0 && at(t, s.p + 1) === 0 && at(t + 1, s.p - 1) === 0 && at(t + 1, s.p + 1) === 0 && at(t, s.p) === 1 && at(t + 1, s.p) === 1;
      if (ok) cand.push(t);
    }
    if (!cand.length) continue;
    const t = cand[Math.floor(rng() * cand.length)];
    const cells = s.v ? [[s.p, t], [s.p, t + 1]] : [[t, s.p], [t + 1, s.p]];
    for (const [x, y] of cells) g[y * W + x] = 2;
    doors.push({ cells, v: s.v });
  }
  // 방 목록 (잎) · 역할 배정
  const rooms = leaves.map((r, i) => ({ i, x: r.x, y: r.y, w: r.w, h: r.h, role: null }));
  const roomAt = (x, y) => rooms.find(r => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h);
  // 입구 (지상층) 또는 진입 지점 (지하층/위층은 계단으로)
  let entry = null;
  if (f === 0) {
    const cand = []; for (let x = 2; x < W - 3; x++) if (at(x, H - 2) === 0 && at(x + 1, H - 2) === 0) cand.push(x);
    const ex = cand.reduce((a, x) => Math.abs(x - W / 2) < Math.abs(a - W / 2) ? x : a, cand[0] || (W >> 1));
    g[(H - 1) * W + ex] = 2; g[(H - 1) * W + ex + 1] = 2;
    entry = { cx: ex + 1, cy: H - 2 };
  }
  const entryRoom = entry ? roomAt(entry.cx - 1, entry.cy) : rooms[0];
  const pool = roles.slice(1);
  if (entryRoom) entryRoom.role = roles[0];
  const rest = rooms.filter(r => r !== entryRoom).sort((a, b) => b.w * b.h - a.w * a.h);
  // 잠긴 역할은 입구에서 먼 방에
  const T2 = BTYPES[b.type];
  if (T2.secure && pool.includes(T2.secure) && rest.length) { const far = rest.slice().sort((a, b) => ibDist(b, entryRoom) - ibDist(a, entryRoom))[0]; far.role = T2.secure; pool.splice(pool.indexOf(T2.secure), 1); }
  let pi = 0; for (const r of rest) if (!r.role) r.role = pool.length ? pool[pi++ % pool.length] : roles[0];
  for (const r of rooms) { const R = ROOMS[r.role] || ROOMS.storage; r.sec = !!R.sec; r.gas = T2.gas === r.role; r.boss = T2.boss === r.role; }
  // 문 → 양쪽 방, 잠금
  for (const d of doors) {
    const [x, y] = d.cells[0];
    d.a = roomAt(d.v ? x - 1 : x, d.v ? y : y - 1); d.b = roomAt(d.v ? x + 1 : x, d.v ? y : y + 1);
    d.lock = !!((d.a && d.a.sec) || (d.b && d.b.sec)) && (d.a !== entryRoom && d.b !== entryRoom);
    d.seal = d.lock && ((d.a && d.a.gas) || (d.b && d.b.gas));
    d.id = f + ':' + x + ',' + y;
  }
  // 창문: 바깥벽 중 바닥과 맞닿은 칸 일부 (지하 제외)
  if (f >= 0 && !under) for (let x = 2; x < W - 2; x++) for (const y of [0, H - 1]) { const iy = y === 0 ? 1 : H - 2; if (g[y * W + x] === 1 && at(x, iy) === 0 && rng() < 0.28) g[y * W + x] = 3; }
  if (f >= 0 && !under) for (let y = 2; y < H - 2; y++) for (const x of [0, W - 1]) { const ix = x === 0 ? 1 : W - 2; if (g[y * W + x] === 1 && at(ix, y) === 0 && rng() < 0.22) g[y * W + x] = 3; }
  const F = { f, W, H, g, rooms, doors, entry, objs: [], occ: new Uint8Array(W * H), ox: IB_OX + (2000 - W * IB_CELL) / 2 - 1000 + 1000, oy: IB_FY(f) };
  F.ox = IB_OX + Math.round((1600 - W * IB_CELL) / 2);
  // 문 앞 칸은 비워 둔다
  for (const d of doors) for (const [x, y] of d.cells) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (x + dx >= 0 && y + dy >= 0 && x + dx < W && y + dy < H) F.occ[(y + dy) * W + x + dx] = 1;
  if (entry) for (let dy = 0; dy < 2; dy++) for (let dx = -1; dx <= 2; dx++) F.occ[(entry.cy - dy) * W + entry.cx - 1 + dx] = 1;
  // 가구 · 보관함
  for (const r of rooms) {
    const R = ROOMS[r.role] || ROOMS.storage;
    const nF = Math.min(R.furn.length + 1, Math.max(1, Math.floor(r.w * r.h / 9)));
    for (let k = 0; k < nF; k++) {
      const kind = R.furn[k % R.furn.length], [fw, fh] = FURN_SIZE[kind] || [1, 1];
      const o = ibPlaceObj(F, rng, kind, fw, fh, false, r);
      if (o && R.cont.includes(kind) && !o.cont && (FURN_SIZE[kind] || [])[2] !== 0) { o.cont = true; o.key0 = o.id; }
    }
    // 보관함이 하나도 없으면 하나 보장
    if (!F.objs.some(o => o.room === r.i && o.cont)) { const kind = R.cont[0], [fw, fh] = FURN_SIZE[kind] || [1, 1]; const o = ibPlaceObj(F, rng, kind, fw, fh, false, r); if (o) o.cont = true; }
    // 바닥 물품
    if (rng() < 0.45) { const o = ibPlaceObj(F, rng, 'floorloot', 1, 1, false, r); if (o) { o.cont = true; o.small = true; } }
    // 폭발 드럼통 · 함정 · 무너지는 바닥
    if (rng() < 0.22) ibPlaceObj(F, rng, 'xbarrel', 1, 1, false, r);
    if (r !== entryRoom && rng() < 0.18) { const o = ibPlaceObj(F, rng, 'trap', 1, 1, false, r); if (o) o.trap = true; }
    if (f > 0 && r !== entryRoom && rng() < 0.22) { const o = ibPlaceObj(F, rng, 'weak', 2, 2, false, r); if (o) o.weak = true; }
    // 적 배치 계획 (매복 방은 들어서는 순간 나타난다)
    r.foes = r === entryRoom ? (rng() < 0.25 ? 1 : 0) : Math.floor(rng() * 2.3) + (r.sec ? 1 : 0) + (f < 0 && rng() < 0.5 ? 1 : 0);
    r.ambush = r !== entryRoom && rng() < 0.3;
  }
  return F;
}
function ibDist(a, b) { return b ? Math.abs(a.x + a.w / 2 - b.x - b.w / 2) + Math.abs(a.y + a.h / 2 - b.y - b.h / 2) : 0; }
// 가구 크기(칸) · [2] = 0 이면 수색 불가
const FURN_SIZE = {
  sofa: [2, 1], table: [2, 1], shelf: [2, 1], tv: [2, 1, 0], rug: [3, 2, 0], bed: [2, 2], wardrobe: [2, 1], desk: [2, 1], counter: [3, 1], fridge: [1, 1], stove: [1, 1, 0],
  cabinet: [1, 1], crate: [1, 1], barrel: [1, 1, 0], tub: [2, 1, 0], boiler: [2, 2, 0], bench: [2, 1], plant: [1, 1, 0], mailbox: [2, 1], locker: [1, 1], pipes: [2, 1, 0],
  forklift: [2, 2, 0], conveyor: [4, 1, 0], machine: [2, 2, 0], console: [2, 1, 0], servers: [2, 1], rack: [2, 1], safe: [1, 1], tank: [1, 1, 0], pod: [1, 2], hbed: [1, 2, 0],
  curtain: [1, 2, 0], medcab: [1, 1], optable: [2, 1, 0], drawers: [2, 1], bunk: [1, 2, 0], generator: [2, 2, 0], car: [2, 3], lift: [2, 3, 0], toolbox: [1, 1], turbine: [3, 3, 0],
  reactor: [3, 3, 0], barrier: [2, 1, 0], pillar: [1, 1, 0], stairs: [2, 2, 0], elev: [2, 2, 0], fuse: [1, 1, 0], npc: [1, 1, 0], floorloot: [1, 1], xbarrel: [1, 1, 0], trap: [1, 1, 0], weak: [2, 2, 0],
};
const FURN_SOLID = { sofa: 1, table: 1, shelf: 1, tv: 1, bed: 1, wardrobe: 1, desk: 1, counter: 1, fridge: 1, stove: 1, cabinet: 1, crate: 1, barrel: 1, tub: 1, boiler: 1, bench: 1, plant: 1, mailbox: 1, locker: 1, pipes: 1, forklift: 1, conveyor: 1, machine: 1, console: 1, servers: 1, rack: 1, safe: 1, tank: 1, pod: 1, hbed: 1, optable: 1, drawers: 1, bunk: 1, generator: 1, car: 1, lift: 1, toolbox: 1, turbine: 1, reactor: 1, barrier: 1, pillar: 1, xbarrel: 1, fuse: 1 };
function ibPlaceObj(F, rng, kind, fw, fh, any, room) {
  const W = F.W, rooms = room ? [room] : F.rooms.slice().sort(() => rng() - 0.5);
  for (const r of rooms) for (let t = 0; t < 30; t++) {
    let x = r.x + Math.floor(rng() * Math.max(1, r.w - fw + 1)), y = r.y + Math.floor(rng() * Math.max(1, r.h - fh + 1));
    const sn = rng(); if (t < 20 && sn < 0.35) x = rng() < 0.5 ? r.x : r.x + r.w - fw; else if (t < 20 && sn < 0.7) y = rng() < 0.5 ? r.y : r.y + r.h - fh; // 벽에 붙여 놓는다
    if (x + fw > r.x + r.w || y + fh > r.y + r.h) continue;
    let ok = true;
    for (let yy = y - (FURN_SOLID[kind] ? 0 : 0); yy < y + fh && ok; yy++) for (let xx = x; xx < x + fw; xx++) if (F.g[yy * W + xx] !== 0 || F.occ[yy * W + xx]) { ok = false; break; }
    if (!ok) continue;
    for (let yy = y; yy < y + fh; yy++) for (let xx = x; xx < x + fw; xx++) F.occ[yy * W + xx] = 1;
    const o = { id: F.f + ':' + F.objs.length, kind, cx: x, cy: y, fw, fh, room: r.i, x: F.ox + (x + fw / 2) * IB_CELL, y: F.oy + (y + fh / 2) * IB_CELL, rot: (rng() * 4) | 0 };
    F.objs.push(o);
    return o;
  }
  return null;
}

// ---------- 진입 · 퇴장 ----------
function enterBuilding(b) {
  const P = S.player; if (G.ib || G.dg || P._down) return;
  G.build = null; if (typeof closePanel === 'function') closePanel(); if (G.shopOpen) closeShop();
  const L = ibLayout(b), st = bldState(b.id);
  const first = !st.seen; st.seen = 1;
  G.ib = { b, L, f: 0, back: { x: P.x, y: P.y }, rects: [], objs: [], foes: [], wake: {}, light: 0, t: 0 };
  // 시작 층: 지상(0)이 있으면 지상, 없으면(지하 전용) 가장 위층
  const F0 = L.floors.find(F => F.f === 0) || L.floors[L.floors.length - 1];
  ibBuildGeometry();
  const e = F0.entry || { cx: F0.W >> 1, cy: F0.H - 2 };
  ibSetFloor(F0.f, F0.ox + e.cx * IB_CELL, F0.oy + (e.cy + 0.3) * IB_CELL);
  G.flash = 0.5; SFX.play('pick');
  notify(`${BTYPES[b.type].name}에 들어섰다 — 바깥 세계는 계속 움직인다. 입구 발판에서 [F] 로 나간다.`, 'info');
  if (first) logEvent(`건물 진입: ${BTYPES[b.type].name} (${SECTORS[b.sec].name}) · ${L.floors.length}개 층`, 'info');
}
function leaveBuilding(silent) {
  const ib = G.ib; if (!ib) return;
  const P = S.player;
  // 실내의 적 · 투사체 · 실내 바닥에 떨어진 장비 정리 (장비는 입구 앞으로)
  const isIn = o => o.x > WORLD;
  const items = G.pickups.filter(p => isIn(p) && p.k === 'item');
  G.enemies = G.enemies.filter(e => !isIn(e)); G.projs = G.projs.filter(p => !isIn(p)); G.pickups = G.pickups.filter(p => !isIn(p));
  G.fx = G.fx.filter(p => !isIn(p)); G.texts = G.texts.filter(p => !isIn(p)); G.tele = G.tele.filter(p => !isIn(p)); G.zones = G.zones.filter(p => !isIn(p)); G.mines = G.mines.filter(p => !isIn(p));
  G.patches = G.patches.filter(p => !isIn(p)); G.clouds = G.clouds.filter(p => !isIn(p)); G.thrown = G.thrown.filter(p => !isIn(p)); G.lures = G.lures.filter(p => !isIn(p));
  items.forEach((q, i) => { q.x = ib.b.door.x + Math.cos(i * 1.3) * (40 + i * 6); q.y = ib.b.door.y + 40 + Math.sin(i * 1.3) * 20; G.pickups.push(q); });
  for (const r of ib.rects) { const k = OBST.rects.indexOf(r); if (k >= 0) OBST.rects.splice(k, 1); }
  for (const r of ib.circs || []) { const k = OBST.circles.indexOf(r); if (k >= 0) OBST.circles.splice(k, 1); }
  G.ib = null; G.ibBoss = null;
  bakeStatic();
  P.x = ib.back.x; P.y = ib.back.y; P._iframe = Math.max(P._iframe || 0, 1); G.cam.x = P.x; G.cam.y = P.y; G.channel = null;
  for (const r of compActive()) { r._x = P.x + rand(-50, 50); r._y = P.y + rand(20, 60); }
  if (!silent) { G.flash = 0.4; notify(`${BTYPES[ib.b.type].name}에서 나왔다.`, 'info'); }
  saveGame(true);
}
// 모든 층의 벽 · 닫힌 문 · 단단한 가구를 장애물로 만든다 (실내 공간은 서로 떨어져 있어 겹치지 않는다)
function ibBuildGeometry() {
  const ib = G.ib, st = bldState(ib.b.id);
  ib.rects = []; ib.circs = []; ib.doorObs = {};
  for (const F of ib.L.floors) {
    const W = F.W, H = F.H;
    // 벽: 가로 연속 구간을 하나의 사각형으로
    for (let y = 0; y < H; y++) {
      let x = 0;
      while (x < W) {
        const isW = xx => { const v = F.g[y * W + xx]; return v === 1 || v === 3 || (v === 2 && (y === 0 || y === H - 1 || xx === 0 || xx === W - 1)); };
        if (!isW(x)) { x++; continue; }
        let e = x; while (e + 1 < W && isW(e + 1)) e++;
        const r = addRectObs(F.ox + (x + e + 1) / 2 * IB_CELL, F.oy + (y + 0.5) * IB_CELL, (e - x + 1) * IB_CELL, IB_CELL, 'iwall');
        ib.rects.push(r); x = e + 1;
      }
    }
    // 문 (닫힘 = 장애물). 열린 문은 off
    for (const d of F.doors) {
      const [x0, y0] = d.cells[0], [x1, y1] = d.cells[1];
      const r = addRectObs(F.ox + ((x0 + x1) / 2 + 0.5) * IB_CELL, F.oy + ((y0 + y1) / 2 + 0.5) * IB_CELL, d.v ? IB_CELL * 0.5 : IB_CELL * 2, d.v ? IB_CELL * 2 : IB_CELL * 0.5, 'idoor');
      r.off = !!st.d[d.id] || !d.lock; r.door = d; ib.rects.push(r); ib.doorObs[d.id] = r;
    }
    // 가구
    for (const o of F.objs) {
      if (!FURN_SOLID[o.kind]) continue;
      if (o.kind === 'xbarrel' && st.col['x' + o.id]) continue;
      const r = addRectObs(o.x, o.y, o.fw * IB_CELL - 12, o.fh * IB_CELL - 12, 'ifurn'); r.obj = o; ib.rects.push(r); o.ob = r;
    }
  }
  bakeStatic(); // 열린 문은 아래에서 다시 비운다
  for (const id in ib.doorObs) if (ib.doorObs[id].off) ibStampDoor(ib.doorObs[id], false);
  G.navDirty = true;
}
function ibStampDoor(r, block) {
  for (let cy = cellY(r.y - r.h / 2 + 2); cy <= cellY(r.y + r.h / 2 - 2); cy++) for (let cx = cellX(r.x - r.w / 2 + 2); cx <= cellX(r.x + r.w / 2 - 2); cx++) NAVS[cy * NAVC + cx] = block ? 1 : 0;
  G.navDirty = true;
}
function ibSetFloor(f, x, y) {
  const ib = G.ib, P = S.player, F = ib.L.floors.find(q => q.f === f);
  ib.f = f; ib.F = F;
  P.x = x; P.y = y; G.cam.x = x; G.cam.y = y; G.channel = null;
  for (const r of compActive()) { r._x = x + rand(-40, 40); r._y = y + rand(-30, 30); }
  // 이 층에 아직 처치하지 않은 적 배치 (매복 방은 들어설 때)
  const st = bldState(ib.b.id);
  ib.spawned = ib.spawned || {};
  if (!ib.spawned[f]) { ib.spawned[f] = true; for (const r of F.rooms) if (!r.ambush) ibSpawnRoom(F, r, false); }
  ibUpdateLight();
}
function ibThreat() { const b = G.ib.b; return Math.min(98, S.sectors[b.sec].threat * 0.7 + 12 + (G.ib.f < 0 ? 8 : 0)); }
function ibSpawnRoom(F, r, ambush) {
  const ib = G.ib, st = bldState(ib.b.id), key = F.f + ':' + r.i;
  const n = Math.max(0, r.foes - (st.k[key] || 0) - (r.boss && st.k['B' + key] ? 0 : 0));
  const bossLeft = r.boss && !st.k['B' + key];
  if (!n && !bossLeft) return;
  const fam = ibFam(), th = ibThreat();
  const types = fam === 'bio' ? ['swarm', 'spitter', 'bloater', 'swarm'] : fam === 'lab' ? ['swarm', 'spitter', 'flyer', 'brute'] : fam === 'fac' ? ['swarm', 'brute', 'burrower', 'swarm'] : ['swarm', 'brute', 'spitter', 'swarm'];
  if (th >= 30) types[3] = fam === 'bio' ? 'splitter' : fam === 'lab' ? 'disruptor' : fam === 'fac' ? 'sapper' : 'shieldbug'; // 깊은 곳일수록 신종
  const P = S.player;
  const spot = () => { for (let t = 0; t < 30; t++) { const x = F.ox + (r.x + 0.5 + Math.random() * (r.w - 1)) * IB_CELL, y = F.oy + (r.y + 0.5 + Math.random() * (r.h - 1)) * IB_CELL; if (navAt(x, y) === 0 && d2(x, y, P.x, P.y) > 140 * 140) return { x, y }; } return null; };
  const put = (type, boss) => {
    const p = spot(); if (!p) return;
    const go = () => {
      if (!G.ib || G.ib.b !== ib.b) return;
      const e = spawnEnemy(type, p.x, p.y, th, false); if (!e) return;
      e.ib = true; e.ibKey = key; e.dorm = !ambush; e.dormR = 330;
      if (boss) { const m = 6 + (S.story.ch || 0) * 1.5; e.hp *= m; e.maxhp *= m; e.r *= 1.35; e.dmg *= 1.25; e.warden = true; e.ibBoss = true; e.wname = IB_BOSS_NAME[ib.b.type] || '실내 수호 개체'; e.elite = true; e.dorm = true; e.dormR = 380; G.ibBoss = e; }
      if (ambush) addFx('ring', p.x, p.y, 40, '#ff5a3a');
    };
    if (ambush) G.tele.push({ k: 'circle', x: p.x, y: p.y, r: 28, t: 0.6, t0: 0.6, fn: go }); else go();
  };
  for (let k = 0; k < n; k++) put(types[k % types.length], false);
  if (bossLeft) put(ib.b.type === 'lab' ? 'bloater' : 'brute', true);
  if (ambush && n) { notify('매복! 숨어 있던 개체들이 튀어나왔다.', 'warn'); SFX.play('alarm'); }
}
const IB_BOSS_NAME = { armory: '금고 경비 개체 「철갑」', lab: '격리 실험체 X-3', bunker: '벙커 지휘 개체', power: '반응로 융합체' };
function ibFam() { const T = BTYPES[G.ib.b.type]; return T.fam || BIOME_LOOT[SECTORS[G.ib.b.sec].biome] || 'mil'; }
// killEnemy 에서 호출: 처치 기록 (다시 들어와도 되살아나지 않는다)
function ibOnKill(e) {
  if (!e.ib || !G.ib) return;
  if (!e.ibKey) return; // 분열 등으로 생긴 부산물
  const st = bldState(G.ib.b.id);
  if (e.ibBoss) { st.k['B' + e.ibKey] = 1; G.ibBoss = null; logEvent(`${e.wname} 처치 — ${BTYPES[G.ib.b.type].name}의 가장 깊은 곳이 열렸다.`, 'good'); spill([rollLoot(ibFam(), { kind: Math.random() < 0.5 ? 'bp' : 'arm', minR: 2, luck: 0.6 }), rollLoot(ibFam(), { kind: 'wpn', minR: 2 })], e.x, e.y); }
  else st.k[e.ibKey] = (st.k[e.ibKey] || 0) + 1;
}

// ---------- 실내 진행 ----------
function updateInterior(dt) {
  const ib = G.ib; if (!ib) return;
  const P = S.player, F = ib.F, st = bldState(ib.b.id);
  ib.t += dt;
  // 플레이어가 있는 방
  const cx = Math.floor((P.x - F.ox) / IB_CELL), cy = Math.floor((P.y - F.oy) / IB_CELL);
  const room = F.rooms.find(r => cx >= r.x && cx < r.x + r.w && cy >= r.y && cy < r.y + r.h);
  if (room !== ib.room) {
    ib.room = room;
    if (room) {
      const key = F.f + ':' + room.i;
      if (room.ambush && !ib.wake[key]) { ib.wake[key] = true; ibSpawnRoom(F, room, true); }
    }
  }
  // 잠든 적: 같은 방에 들어오거나 가까워지면 깨어난다
  for (const e of G.enemies) if (e.dorm && !e.dead) {
    const near = d2(e.x, e.y, P.x, P.y) < e.dormR * e.dormR;
    if (near || (room && e.ibKey === F.f + ':' + room.i) || e.hp < e.maxhp) { e.dorm = false; if (e.ibBoss) notify(`⚠ ${e.wname} 각성!`, 'warn'); }
  }
  // 함정 · 유독 가스 · 무너지는 바닥
  for (const o of F.objs) {
    if (o.trap && !st.tr[o.id] && d2(o.x, o.y, P.x, P.y) < 30 * 30) {
      st.tr[o.id] = 1; addText(o.x, o.y - 20, '딸깍!', '#ff5a3a', 1);
      G.tele.push({ k: 'circle', x: o.x, y: o.y, r: 90, t: 0.55, t0: 0.55, fn: () => { addFx('boom', o.x, o.y, 90); SFX.play('boom'); if (d2(o.x, o.y, P.x, P.y) < 90 * 90) hurtPlayer(26, 'trap'); for (const e of enemiesIn(o.x, o.y, 90)) hurtEnemy(e, 60, 'fire', 'env'); } });
    }
    if (o.weak && !st.col[o.id] && Math.abs(P.x - o.x) < 50 && Math.abs(P.y - o.y) < 50) {
      o._t = (o._t || 0) + dt; if (o._t > 0.15 && Math.random() < 0.3) addFx('dust', o.x + rand(-40, 40), o.y + rand(-40, 40), 8);
      if (o._t > 0.9) { st.col[o.id] = 1; o._t = 0; ibFall(o); return; }
    } else if (o.weak) o._t = 0;
  }
  if (room && room.gas && !st.k['G' + F.f + ':' + room.i]) {
    const imm = (G.ps.fx && G.ps.fx.bio) || (P._antiT || 0) > 0;
    ib.gasT = (ib.gasT || 0) - dt;
    if (ib.gasT <= 0) { ib.gasT = 0.5; if (!imm) { hurtPlayer(5, 'poison'); notifyOnce('ibgas', '유독 가스! 방호복(생화학) 없이는 오래 버틸 수 없다.', 'warn'); } }
  }
  ibKeepInside();
  // 실내 보스 체력바
  if (G.ibBoss && G.ibBoss.dead) G.ibBoss = null;
}
// 현재 층의 빈 바닥 칸 찾기. furn: 가구 칸 제외, spread: 다른 떨어진 물건과 겹치지 않게
function ibFloorOf(x, y) { // 그 좌표가 속한(또는 가장 가까운) 층
  let best = G.ib.F, bd = Infinity;
  for (const F of G.ib.L.floors) { const cx = clamp(x, F.ox, F.ox + F.W * IB_CELL), cy = clamp(y, F.oy, F.oy + F.H * IB_CELL), d = d2(cx, cy, x, y); if (d < bd) { bd = d; best = F; } }
  return best;
}
function ibFreeCell(x, y, furn, spread, F) {
  F = F || (G.ib && ibFloorOf(x, y)); if (!F) return null;
  const W = F.W, H = F.H, cx0 = Math.floor((x - F.ox) / IB_CELL), cy0 = Math.floor((y - F.oy) / IB_CELL);
  const ok = (cx, cy) => {
    if (cx < 1 || cy < 1 || cx >= W - 1 || cy >= H - 1) return false;
    const v = F.g[cy * W + cx]; if (v !== 0 && !(v === 2 && !furn)) return false;
    if (furn && F.occ[cy * W + cx]) return false;
    if (spread) { const px = F.ox + (cx + 0.5) * IB_CELL, py = F.oy + (cy + 0.5) * IB_CELL; for (const q of G.pickups) if (q.ibOk && d2(q.x, q.y, px, py) < 30 * 30) return false; }
    return true;
  };
  for (let R = 0; R <= 10; R++) {
    let best = null, bd = Infinity;
    for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== R) continue;
      const cx = cx0 + dx, cy = cy0 + dy; if (!ok(cx, cy)) continue;
      const px = F.ox + (cx + 0.5) * IB_CELL, py = F.oy + (cy + 0.5) * IB_CELL, d = d2(px, py, x, y);
      if (d < bd) { bd = d; best = { x: px, y: py }; }
    }
    if (best) return best;
  }
  return null;
}
// 매 프레임: 실내 바깥(어두운 빈 공간)·벽 속의 적은 가까운 바닥으로, 떨어진 물건은 가구와 겹치지 않는 바닥으로
function ibKeepInside() {
  for (const e of G.enemies) {
    if (e.dead || e.x <= WORLD) continue;
    const F = ibFloorOf(e.x, e.y), W = F.W, H = F.H;
    const cx = Math.floor((e.x - F.ox) / IB_CELL), cy = Math.floor((e.y - F.oy) / IB_CELL);
    const v = cx < 0 || cy < 0 || cx >= W || cy >= H ? 3 : F.g[cy * W + cx];
    if (v === 0 || v === 2) continue;
    const c = ibFreeCell(e.x, e.y, false, false, F);
    if (c) { e.x = c.x; e.y = c.y; e.vx = 0; e.vy = 0; e.path = null; } else e.dead = true;
    e.ib = true;
  }
  for (const p of G.pickups) {
    if (p.ibOk || p.x <= WORLD) continue;
    const c = ibFreeCell(p.x, p.y, true, true) || ibFreeCell(p.x, p.y, true, false);
    if (c) { p.x = c.x + rand(-6, 6); p.y = c.y + rand(-6, 6); }
    p.vx = 0; p.vy = 0; p.ibOk = 1;
  }
}
function ibFall(o) {
  const ib = G.ib, P = S.player, below = ib.L.floors.find(F => F.f === ib.f - 1);
  addFx('boom', o.x, o.y, 70, '#8a7a60'); G.shake = 12; SFX.play('boom');
  if (!below) return;
  // 아래층의 같은 상대 위치(바닥 칸) 근처로 떨어진다
  const rx = (o.x - ib.F.ox) / IB_CELL, ry = (o.y - ib.F.oy) / IB_CELL;
  let best = null, bd = 1e9;
  for (let y = 1; y < below.H - 1; y++) for (let x = 1; x < below.W - 1; x++) if (below.g[y * below.W + x] === 0 && !below.occ[y * below.W + x]) { const d = (x - rx) ** 2 + (y - ry) ** 2; if (d < bd) { bd = d; best = [x, y]; } }
  if (!best) return;
  ibSetFloor(below.f, below.ox + (best[0] + 0.5) * IB_CELL, below.oy + (best[1] + 0.5) * IB_CELL);
  hurtPlayer(14, 'fall'); P._iframe = 0.6;
  notify(`바닥이 무너졌다! ${IB_FLOOR_NAME(below.f)}(으)로 떨어졌다.`, 'warn');
}
function ibUpdateLight() { const ib = G.ib; ib.light = ib.L.dark && !bldState(ib.b.id).pw ? 1 : 0; }
// 총탄이 폭발 드럼통에 닿으면 터진다 (updateProjs 에서 호출)
function ibProjHit(b) {
  const ib = G.ib; if (!ib || b.src === 'e' || b.kind === 'glob') return false;
  const st = bldState(ib.b.id);
  for (const o of ib.F.objs) {
    if (o.kind !== 'xbarrel' || st.col['x' + o.id]) continue;
    if (Math.abs(b.x - o.x) < 22 && Math.abs(b.y - o.y) < 22) {
      st.col['x' + o.id] = 1; if (o.ob) { o.ob.off = true; ibStampDoor(o.ob, false); }
      addFx('boom', o.x, o.y, 120); SFX.play('boom'); G.shake = 8;
      for (const e of enemiesIn(o.x, o.y, 120)) hurtEnemy(e, 90, 'fire', 'p', { sx: o.x, sy: o.y, kb: 160 });
      if (d2(o.x, o.y, S.player.x, S.player.y) < 120 * 120) hurtPlayer(18, 'trap');
      return true;
    }
  }
  return false;
}

// ---------- 상호작용 ----------
function buildingWorldInteracts(cand) {
  const P = S.player;
  for (const b of G.bldgs || []) {
    if (Math.abs(b.door.x - P.x) > 140 || Math.abs(b.door.y - P.y) > 140) continue;
    const st = S.bld && S.bld[b.id], ex = st ? bldExplored(b) : null;
    cand(b.door.x, b.door.y, 85, `[F] ${BTYPES[b.type].name} 들어가기${ex ? ` (수색 ${ex.got}/${ex.tot})` : ''}`, () => enterBuilding(b));
  }
}
function interiorInteract() {
  const ib = G.ib, P = S.player, F = ib.F, st = bldState(ib.b.id);
  let best = null, bd = 1e12;
  const cand = (x, y, r, label, act, hold, w) => { const dd = d2(x, y, P.x, P.y); if (dd < r * r && dd * (w || 1) < bd) { bd = dd * (w || 1); best = { x, y, label, act, hold }; } }; // w: 우선순위 가중(작을수록 먼저)
  if (F.entry) { const ex = F.ox + F.entry.cx * IB_CELL, ey = F.oy + (F.entry.cy + 0.6) * IB_CELL; cand(ex, ey, 70, '[F] 밖으로 나가기', () => leaveBuilding()); }
  for (const o of F.objs) {
    if (o.to) { const el = o.kind === 'elev'; cand(o.x, o.y, 125, `[F] ${el ? '엘리베이터' : '계단'} — ${IB_FLOOR_NAME(o.to.f)}${el && ib.light ? ' (전원 필요)' : ''}`, () => { if (el && ib.light) { notify('전원이 끊겨 엘리베이터가 움직이지 않는다. 계단을 찾거나 차단기를 올려라.', 'warn'); return; } ibSetFloor(o.to.f, o.to.x, o.to.y + 60); SFX.play('dash'); }, false, Math.abs(P.x - o.x) < 95 && Math.abs(P.y - o.y) < 95 ? 0.01 : 0.3); continue; } // 계단 · 엘리베이터는 반경 125 · 옆 물건보다 먼저 (2026-12-22)
    if (o.fuse) { if (!st.pw) cand(o.x, o.y, 70, '[F] 전원 차단기 올리기 (유지)', () => startChannel(1.5, '차단기 복구 중…', () => { st.pw = 1; ibUpdateLight(); notify('전원이 돌아왔다 — 조명 · 엘리베이터 가동.', 'good'); SFX.play('build'); saveGame(true); }), true); continue; }
    if (o.npc) { if (!st.npc) cand(o.x, o.y, 75, '[F] 생존자 구조 (유지)', () => startChannel(2, '생존자를 설득하는 중…', () => { st.npc = 1; addResident(null, null, null, false); S.stats.rescued++; notify('건물 안에 숨어 있던 생존자가 합류했다!', 'good'); saveGame(true); }), true); continue; }
    if (o.cont && !st.c[o.id]) { const R = ROOMS[F.rooms[o.room].role]; cand(o.x, o.y, o.small ? 55 : 70, o.small ? '[F] 바닥 물품 줍기' : `[F] ${FURN_NAME[o.kind] || '보관함'} 수색 (유지)`, () => o.small ? ibLoot(o) : startChannel(o.kind === 'safe' ? 2.2 : 1, `${FURN_NAME[o.kind] || '보관함'} 수색 중…`, () => ibLoot(o)), !o.small); }
  }
  for (const d of F.doors) {
    const r = ib.doorObs[d.id]; if (!r || r.off) continue;
    const msg = d.seal ? (st.key ? '[F] 봉쇄문 열기 (보안 카드)' : '봉쇄문 — 보안 카드 필요') : st.key ? '[F] 잠긴 문 열기 (보안 카드)' : '[F] 자물쇠 따기 (유지 · 소음)';
    cand(r.x, r.y, 80, msg, () => {
      if (st.key) return ibOpenDoor(d);
      if (d.seal) { notify('봉쇄된 문이다. 건물 어딘가의 보안 카드가 필요하다.', 'warn'); return; }
      startChannel(3.5, '자물쇠를 따는 중… (소음이 퍼진다)', () => { ibOpenDoor(d); for (const e of G.enemies) if (e.ib && e.dorm && d2(e.x, e.y, r.x, r.y) < 600 * 600) e.dorm = false; });
    }, !st.key && !d.seal);
  }
  return best;
}
function ibOpenDoor(d) {
  const ib = G.ib, st = bldState(ib.b.id), r = ib.doorObs[d.id];
  st.d[d.id] = 1; r.off = true; ibStampDoor(r, false);
  addFx('ring', r.x, r.y, 60, '#ffd36a'); SFX.play('pick'); notify('문이 열렸다.', 'good');
  saveGame(true);
}
const FURN_NAME = { shelf: '선반', cabinet: '수납장', wardrobe: '옷장', fridge: '냉장고', crate: '나무 상자', locker: '사물함', desk: '책상', counter: '계산대', mailbox: '우편함', bench: '작업대',
  servers: '서버 랙', rack: '무기 거치대', safe: '금고', pod: '격리 포드', medcab: '약품장', drawers: '시신 보관함', car: '버려진 차량', toolbox: '공구함', sofa: '소파', bed: '침대', table: '탁자' };
// 수색: 방 역할 · 건물 종류 · 지역에 맞는 전리품. 한 번 연 보관함은 영구히 비어 있다 (희귀 설계도 반복 획득 불가)
function ibLoot(o) {
  const ib = G.ib, st = bldState(ib.b.id); if (st.c[o.id]) return;
  st.c[o.id] = 1;
  const F = ib.F, r = F.rooms[o.room], R = ROOMS[r.role] || ROOMS.storage, fam = ibFam();
  const luck = (R.luck || 0) + (ib.f < 0 ? 0.2 : 0), out = [];
  if (o.small) { if (Math.random() < 0.6) dropAmmo(o.x, o.y, fam); else out.push(rollLoot(fam, { w: { med: 2, thr: 2 } })); }
  else {
    const n = o.kind === 'safe' || o.kind === 'rack' ? 2 : Math.random() < 0.35 ? 2 : 1;
    for (let k = 0; k < n; k++) if (Math.random() < 0.8) out.push(rollLoot(fam, { w: R.w, luck, minR: R.sec ? 1 : 0 }));
    // 건물 수색이 총·도면의 주 공급원: 무기 보관 가구 · 보안 구역은 확률이 높다
    const gunSpot = o.kind === 'rack' || o.kind === 'locker' || o.kind === 'safe' || o.kind === 'car' || o.kind === 'crate';
    if (Math.random() < (gunSpot ? 0.3 : 0.1)) out.push(rollLoot(fam, { kind: 'wpn', luck, minR: R.sec ? 1 : 0 }));
    if (Math.random() < (gunSpot ? 0.28 : o.kind === 'toolbox' || o.kind === 'bench' ? 0.22 : 0.05)) out.push(rollLoot(fam, { kind: 'fpart' })); // 총기 부품
    if (Math.random() < (R.sec ? 0.7 : o.kind === 'safe' || o.kind === 'servers' || o.kind === 'desk' ? 0.25 : 0.08)) out.push(rollLoot(fam, { kind: 'bp' }));
    if (Math.random() < 0.35) dropAmmo(o.x, o.y + 20, fam);
    if (Math.random() < (R.sec ? 0.3 : o.kind === 'safe' ? 0.1 : 0)) giveCrystal(1, o.x, o.y); // 보안 구역 · 금고: 공명 결정
    // 재료
    const mm = R.mat || 0.6, mat = {};
    if (Math.random() < 0.5 * mm) mat.scrap = randi(8, 22);
    if (Math.random() < 0.3 * mm) mat[fam === 'bio' ? 'bio' : fam === 'lab' || fam === 'abyss' ? 'crystal' : 'alloy'] = randi(1, 3);
    if (Object.keys(mat).length) { matGive(mat); addText(o.x, o.y - 30, Object.keys(mat).map(k => `${MAT_NAME[k]} +${mat[k]}`).join(' · '), '#ffd36a', 1.4); }
  }
  if (o.key && !st.key) { st.key = 1; notify('보안 카드를 찾았다! 이 건물의 잠긴 문을 열 수 있다.', 'good'); addText(o.x, o.y - 46, '보안 카드', '#7fe0ff', 1.6); }
  spill(out.filter(Boolean), o.x, o.y + 24);
  if (!o.small && typeof vehBpChance === 'function') vehBpChance(ib.b.type);
  SFX.play('pick');
  if (!out.length && !o.key && o.small) addText(o.x, o.y - 20, '탄약', '#ffd36a', 0.8);
  saveGame(true);
}

// ---------- 실내 HUD · 미니맵 ----------
function interiorHud() {
  const ib = G.ib, st = bldState(ib.b.id), ex = bldExplored(ib.b);
  const room = ib.room ? (ROOMS[ib.room.role] || {}).name : '통로';
  $('secname').textContent = `${BTYPES[ib.b.type].name} · ${IB_FLOOR_NAME(ib.f)}`;
  $('secbio').textContent = `${room}${ib.light ? ' · 정전' : ''}${ib.room && ib.room.gas && !st.k['G' + ib.f + ':' + ib.room.i] ? ' · 유독 가스' : ''} — ${SECTORS[ib.b.sec].name} 실내 (바깥 세계 진행 중)`;
  $('secown').textContent = '실내'; $('secown').className = 'own neutral';
  $('thfill').style.width = (ex.got / Math.max(1, ex.tot) * 100) + '%'; $('thtxt').textContent = `수색 ${ex.got}/${ex.tot}${st.key ? ' · 보안 카드' : ''}`;
}
function drawInteriorMap(g, W) {
  const ib = G.ib, F = ib.F, st = bldState(ib.b.id), s = W / Math.max(F.W, F.H) * 0.92, ox = (W - F.W * s) / 2, oy = (W - F.H * s) / 2;
  g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#0c0a09'; g.fillRect(0, 0, W, W);
  for (let y = 0; y < F.H; y++) for (let x = 0; x < F.W; x++) { const v = F.g[y * F.W + x]; g.fillStyle = v === 0 ? '#3a342c' : v === 2 ? '#6a5a40' : '#16120e'; g.fillRect(ox + x * s, oy + y * s, s + 0.5, s + 0.5); }
  for (const d of F.doors) { const r = ib.doorObs[d.id]; if (r && !r.off) { g.fillStyle = d.seal ? '#c27aff' : '#ff8a3a'; for (const [x, y] of d.cells) g.fillRect(ox + x * s, oy + y * s, s, s); } }
  for (const o of F.objs) {
    const X = ox + (o.x - F.ox) / IB_CELL * s, Y = oy + (o.y - F.oy) / IB_CELL * s;
    if (o.to) { g.fillStyle = '#7fe0ff'; g.fillRect(X - 3, Y - 3, 6, 6); }
    else if (o.cont && !st.c[o.id]) { g.fillStyle = '#c8913a'; g.fillRect(X - 1.5, Y - 1.5, 3, 3); }
    else if (o.npc && !st.npc) { g.fillStyle = '#7cff9a'; g.beginPath(); g.arc(X, Y, 3, 0, TAU); g.fill(); }
    else if (o.fuse && !st.pw) { g.fillStyle = '#ffd36a'; g.fillRect(X - 2, Y - 2, 4, 4); }
  }
  if (F.entry) { g.fillStyle = '#8fe08a'; g.fillRect(ox + F.entry.cx * s - s, oy + (F.entry.cy + 1) * s, s * 2, s); }
  g.fillStyle = 'rgba(255,90,60,0.85)'; for (const e of G.enemies) if (e.ib && !e.dead && !e.dorm) g.fillRect(ox + (e.x - F.ox) / IB_CELL * s - 1.5, oy + (e.y - F.oy) / IB_CELL * s - 1.5, 3, 3);
  const P = S.player; g.fillStyle = '#fff'; g.beginPath(); g.arc(ox + (P.x - F.ox) / IB_CELL * s, oy + (P.y - F.oy) / IB_CELL * s, 3.5, 0, TAU); g.fill();
  g.fillStyle = '#e8dcc0'; g.font = 'bold 11px "Noto Sans KR",sans-serif'; g.textAlign = 'left'; g.fillText(`${BTYPES[ib.b.type].name} ${IB_FLOOR_NAME(ib.f)}`, 6, 14);
}
