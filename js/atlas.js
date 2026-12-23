'use strict';
// ============================================================
// WORLD ATLAS — 대륙 · 해양 · 해안선 · 권역 · 도시 · 교통망의 고정 지도 데이터
// 실제 월드 생성(영토 상세 · 장애물 · 적)과 분리되어 있다. 같은 입력이면 항상 같은 결과(시드 무관 정본 지도).
//   · 대륙/섬 형상: 손으로 배치한 타원 덩어리(blob) 합집합 + 다중 스케일 노이즈 → 반도 · 만 · 곶 · 협만
//   · 고도장 E(x, y) > 0 이 육지, 그 아래는 바다 (수심은 E 와 해구 지형으로 결정)
//   · 500×500(2000 단위) 래스터를 한 번 굽고, 질의 때는 쌍선형 보간 + 고주파 해안 노이즈를 더한다
// 좌표 범위는 세계관 설정집 Ⅳ장의 개략 범위를 따른다 (에스카르 X 70k~450k, 바르카 X 550k~950k, 중앙해 X 390k~640k).
// ============================================================
const ATLAS = (() => {
  const R = 2000, N = WORLD / R; // 래스터 칸 = 영토 칸
  // ---------- 노이즈 ----------
  const ah = (x, y, s) => { let h = (x * 374761393 + y * 668265263 + s * 2246822519) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
  const an = (x, y, s) => {
    const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    const a = ah(ix, iy, s), b = ah(ix + 1, iy, s), c = ah(ix, iy + 1, s), d = ah(ix + 1, iy + 1, s);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v - 0.5;
  };
  const fbm = (x, y, s, o) => { let t = 0, a = 1, f = 1, n = 0; for (let k = 0; k < o; k++) { t += an(x * f, y * f, s + k * 17) * a; n += a; a *= 0.5; f *= 2.03; } return t / n * 2; };
  // ---------- 대륙 · 섬 덩어리 [cx, cy, rx, ry, 회전(rad), 세기] ----------
  const BLOBS = {
    escar: [ // 서대륙 에스카르
      [250e3, 190e3, 150e3, 95e3, 0.15, 1], [165e3, 310e3, 95e3, 105e3, -0.3, 1], [300e3, 300e3, 90e3, 80e3, 0.5, 0.9],
      [265e3, 440e3, 150e3, 120e3, 0.1, 1], [140e3, 560e3, 85e3, 115e3, 0.2, 1], [365e3, 530e3, 80e3, 120e3, -0.15, 1],
      [255e3, 640e3, 140e3, 110e3, 0, 1], [235e3, 770e3, 150e3, 95e3, 0.05, 1], [120e3, 790e3, 55e3, 85e3, -0.5, 0.95],
      [410e3, 380e3, 45e3, 70e3, 0.3, 0.85], [90e3, 430e3, 45e3, 70e3, 0.2, 0.9], [330e3, 830e3, 70e3, 45e3, 0.3, 0.9],
    ],
    varka: [ // 동대륙 바르카
      [830e3, 190e3, 120e3, 95e3, -0.1, 1], [700e3, 290e3, 120e3, 95e3, 0.2, 1], [640e3, 470e3, 95e3, 140e3, 0, 1],
      [775e3, 490e3, 140e3, 140e3, 0.1, 1], [860e3, 360e3, 90e3, 100e3, 0, 0.95], [820e3, 750e3, 125e3, 140e3, 0.2, 1],
      [660e3, 730e3, 90e3, 110e3, -0.2, 0.95], [750e3, 870e3, 90e3, 55e3, 0.1, 0.9], [905e3, 600e3, 50e3, 90e3, 0, 0.85],
      [905e3, 110e3, 60e3, 55e3, 0, 0.95],
    ],
    sea: [ // 중앙해 · 군도 · 북극 군도
      [555e3, 500e3, 30e3, 22e3, 0.4, 1],   // 중앙 자유항 섬
      [470e3, 330e3, 19e3, 13e3, -0.2, 1],  // 유리섬
      [500e3, 175e3, 16e3, 11e3, 0.1, 1],   // 북부 해협 섬
      [510e3, 860e3, 17e3, 13e3, 0.3, 1], [455e3, 905e3, 11e3, 8e3, 0, 0.95], [565e3, 895e3, 12e3, 9e3, 0.7, 0.95],
      [480e3, 945e3, 8e3, 6e3, 0, 0.9], [605e3, 845e3, 9e3, 7e3, 0, 0.9], [420e3, 860e3, 8e3, 6e3, 0.4, 0.9], // 남부 군도
      [440e3, 620e3, 9e3, 7e3, 0.2, 0.9], [600e3, 640e3, 8e3, 6e3, 0, 0.9], [520e3, 400e3, 7e3, 5e3, 0, 0.9], // 중앙해 작은 섬
      [190e3, 55e3, 30e3, 18e3, 0.2, 0.95], [340e3, 45e3, 24e3, 14e3, -0.3, 0.95], [520e3, 50e3, 20e3, 12e3, 0, 0.9],
      [660e3, 55e3, 26e3, 15e3, 0.4, 0.95], [790e3, 40e3, 22e3, 12e3, 0, 0.9], [420e3, 90e3, 14e3, 9e3, 0, 0.9], // 북극 군도
    ],
  };
  // 만(灣) · 협만: 해안선을 깊게 파고드는 음의 덩어리 [cx, cy, rx, ry, 회전]
  const BAYS = [[55e3, 660e3, 40e3, 22e3, 0.4], [440e3, 650e3, 45e3, 28e3, -0.5], [445e3, 230e3, 40e3, 25e3, 0.3], [60e3, 300e3, 35e3, 20e3, -0.2],
    [180e3, 880e3, 26e3, 30e3, 0], [575e3, 380e3, 30e3, 45e3, 0.2], [585e3, 640e3, 30e3, 40e3, -0.3], [960e3, 470e3, 35e3, 50e3, 0],
    [720e3, 160e3, 30e3, 22e3, 0.5], [700e3, 900e3, 30e3, 26e3, 0.2], [940e3, 800e3, 30e3, 40e3, 0.3], [330e3, 120e3, 35e3, 22e3, -0.2]];
  const LAKES = [[275e3, 455e3, 9e3, 6e3], [195e3, 640e3, 7e3, 5e3], [760e3, 330e3, 8e3, 5e3], [700e3, 600e3, 6e3, 4e3]];
  // 해구 · 심해 [cx, cy, rx, ry, 회전, 깊이 가중]
  const TRENCH = [[600e3, 950e3, 120e3, 22e3, 0.15, 1.6, 'black'], [610e3, 600e3, 26e3, 90e3, 0.1, 0.9, 'east']];
  // 강제 육지: 레거시 블록(기존 세계) + 자유항 해상 둑길(철교) — 기존 저장 좌표가 바다에 빠지지 않게
  const FORCE = { rect: [LOX - 6000, LOY - 6000, LOX + LEGW + 6000, LOY + LEGW + 6000], cause: [[574e3, 505e3, 612e3, 500e3, 1300]] };
  const blobV = (b, x, y) => { const dx = x - b[0], dy = y - b[1], c = b[7] ?? Math.cos(b[4]), s = b[8] ?? Math.sin(b[4]); const u = (dx * c + dy * s) / b[2], v = (-dx * s + dy * c) / b[3]; return (1 - (u * u + v * v)) * b[5]; };
  const ALLB = []; for (const k in BLOBS) for (const b of BLOBS[k]) { b[6] = k; b[7] = Math.cos(b[4]); b[8] = Math.sin(b[4]); ALLB.push(b); }
  for (const b of BAYS) { b[5] = 1; b[7] = Math.cos(b[4]); b[8] = Math.sin(b[4]); }
  const segD = (px, py, ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy, t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / L)); return Math.hypot(px - ax - dx * t, py - ay - dy * t); };
  // 거친 고도 (래스터용): 대륙 형상 + 큰 스케일 노이즈
  let lastCont = 'sea';
  function coarseE(x, y) {
    let base = -1, cont = 'sea';
    for (let k = 0; k < ALLB.length; k++) { const b = ALLB[k], dx = x - b[0], dy = y - b[1]; if (Math.abs(dx) > b[2] * 2.2 + 60e3 || Math.abs(dy) > b[3] * 2.2 + 60e3) continue; const v = blobV(b, x, y); if (v > base) { base = v; cont = b[6]; } }
    const isl = cont === 'sea';
    let e = (isl ? base * 1.3 : base) * 0.95 + fbm(x / 120e3, y / 120e3, 3, 3) * (isl ? 0.1 : 0.46) + fbm(x / 38e3, y / 38e3, 7, 2) * (isl ? 0.16 : 0.3) + an(x / 13e3, y / 13e3, 9) * (isl ? 0.14 : 0.16) - 0.25;
    for (const b of BAYS) { const dx = x - b[0], dy = y - b[1]; if (Math.abs(dx) > b[2] * 1.2 && Math.abs(dy) > b[3] * 1.2) continue; const v = blobV(b, x, y); if (v > 0) e -= v * 0.9; }
    for (const l of LAKES) { const dx = (x - l[0]) / l[2], dy = (y - l[1]) / l[3], q = dx * dx + dy * dy; if (q < 1) e = Math.min(e, -0.05 - (1 - q) * 0.2); }
    // 레거시 블록은 육지 (가장자리는 부드럽게 섞는다)
    const F = FORCE.rect, mx = Math.max(F[0] - x, x - F[2], 0), my = Math.max(F[1] - y, y - F[3], 0), fd = Math.hypot(mx, my);
    if (fd < 30000) { e = Math.max(e, 0.35 * (1 - fd / 30000) - (fd > 0 ? 0.02 : 0)); cont = 'escar'; }
    for (const c of FORCE.cause) { const d = segD(x, y, c[0], c[1], c[2], c[3]); if (d < c[4] * 3) e = Math.max(e, 0.16 * (1 - d / (c[4] * 3)) + (d < c[4] ? 0.04 : -0.02)); }
    lastCont = cont;
    return e;
  }
  const E = new Float32Array((N + 1) * (N + 1)), CONTK = new Uint8Array((N + 1) * (N + 1)), CK = { escar: 1, varka: 2, sea: 3 };
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) { E[j * (N + 1) + i] = coarseE(i * R, j * R); CONTK[j * (N + 1) + i] = CK[lastCont]; }
  const rawE = (x, y) => {
    const fx = Math.max(0, Math.min(N - 1e-6, x / R)), fy = Math.max(0, Math.min(N - 1e-6, y / R)), i = fx | 0, j = fy | 0, u = fx - i, v = fy - j, W = N + 1;
    const a = E[j * W + i], b = E[j * W + i + 1], c = E[(j + 1) * W + i], d = E[(j + 1) * W + i + 1];
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
  // 정밀 고도: 해안 근처에서만 고주파 노이즈를 더해 들쭉날쭉한 해안선 · 작은 만과 곶
  function elev(x, y) {
    const e = rawE(x, y);
    if (e > 0.16 || e < -0.16) return e;
    let d = e + an(x / 5200, y / 5200, 41) * 0.09 + an(x / 1500, y / 1500, 43) * 0.035 + an(x / 420, y / 420, 47) * 0.012;
    if (inLegacy(x, y)) d = Math.max(d, 0.05); // 레거시 블록 내부는 항상 육지
    return d;
  }
  const water = (x, y) => x < 0 || y < 0 || x >= WORLD || y >= WORLD || elev(x, y) <= 0;
  // 수심(m): 가장 가까운 육지까지의 거리로 정한다 (연안 0~30m 띠 · 대륙붕 · 심해 · 심연). 해구 지형은 3000m 이상을 더한다.
  //   래스터 육지 칸에서 2-패스 거리 변환(체임퍼) — 251k 칸, 초기화 1회
  const DL = new Float32Array((N + 1) * (N + 1));
  { const W = N + 1, INF = 1e9; for (let k = 0; k < DL.length; k++) DL[k] = E[k] > 0 ? 0 : INF;
    for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) { const k = j * W + i; let v = DL[k]; if (!v) continue; if (i > 0) v = Math.min(v, DL[k - 1] + 1); if (j > 0) { v = Math.min(v, DL[k - W] + 1); if (i > 0) v = Math.min(v, DL[k - W - 1] + 1.414); if (i < W - 1) v = Math.min(v, DL[k - W + 1] + 1.414); } DL[k] = v; }
    for (let j = W - 1; j >= 0; j--) for (let i = W - 1; i >= 0; i--) { const k = j * W + i; let v = DL[k]; if (!v) continue; if (i < W - 1) v = Math.min(v, DL[k + 1] + 1); if (j < W - 1) { v = Math.min(v, DL[k + W] + 1); if (i < W - 1) v = Math.min(v, DL[k + W + 1] + 1.414); if (i > 0) v = Math.min(v, DL[k + W - 1] + 1.414); } DL[k] = v; }
    for (let k = 0; k < DL.length; k++) if (DL[k] > 600) DL[k] = 600; }
  const landDist = (x, y) => {
    const fx = Math.max(0, Math.min(N - 1e-6, x / R)), fy = Math.max(0, Math.min(N - 1e-6, y / R)), i = fx | 0, j = fy | 0, u = fx - i, v = fy - j, W = N + 1;
    const a = DL[j * W + i], b = DL[j * W + i + 1], c = DL[(j + 1) * W + i], d = DL[(j + 1) * W + i + 1];
    return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * R;
  };
  const DPROF = [[0, 1], [3000, 30], [11000, 150], [32000, 800], [90000, 2600], [400000, 2950]];
  function depth(x, y) {
    const e = elev(x, y); if (e > 0) return 0;
    const ld = Math.max(landDist(x, y), Math.min(2400, -e * 30000)); // 래스터가 육지로 보는 해안 칸: 정밀 고도로 보정
    let d = DPROF[DPROF.length - 1][1];
    for (let k = 1; k < DPROF.length; k++) if (ld <= DPROF[k][0]) { const p = DPROF[k - 1], q = DPROF[k]; d = p[1] + (q[1] - p[1]) * (ld - p[0]) / (q[0] - p[0]); break; }
    d *= 1 + an(x / 9000, y / 9000, 53) * 0.3;
    for (const t of TRENCH) { const v = blobV([t[0], t[1], t[2], t[3], t[4], 1], x, y); if (v > 0) d += v * 4200 * t[5]; }
    return Math.max(1, d);
  }
  const ZONES = [{ id: 'coast', name: '연안', max: 30 }, { id: 'shelf', name: '대륙붕', max: 150 }, { id: 'deep', name: '심해', max: 800 }, { id: 'abyssal', name: '심연', max: 3000 }, { id: 'trench', name: '미지의 해구', max: 1e9 }];
  const zoneOf = d => ZONES.find(z => d <= z.max) || ZONES[4];
  // ---------- 권역 (설정집 Ⅳ장) ----------
  // terr: [지형, 가중]… · th: 기본 위협 · fam 은 TERRAINS 의 계열을 따른다
  const REGIONS = [
    { id: 'ashcoast', cont: 'escar', name: '남부 잿빛 해안', x: 230e3, y: 820e3, terr: [['volcanic', 3], ['desert', 1]], th: 22, desc: '최초 착륙지 · 잿불 평원 · 현무암 절벽 · 제련소 · 열수 발전시설' },
    { id: 'basin', cont: 'escar', name: '중앙 화산 분지', x: 260e3, y: 660e3, terr: [['volcanic', 2], ['canyon', 2]], th: 34, desc: '유황 협곡 · 붕괴 제련소 · 광산 · 터널 · 용암 지대 · 광물 수송로' },
    { id: 'westcity', cont: 'escar', name: '서부 도시권', x: 135e3, y: 540e3, terr: [['metro', 3], ['industrial', 1]], th: 30, desc: '잔향시 · 아르카 항 · 고층 폐허 · 방어구역 · 항만 크레인 · 조선소' },
    { id: 'ecoforest', cont: 'escar', name: '동부 생태권', x: 370e3, y: 520e3, terr: [['blight', 3], ['flooded', 1]], th: 36, desc: '포자 숲 · 에코 관측도시 · 오염 삼림 · 연구동 · 온실 · 균사 군락' },
    { id: 'highland', cont: 'escar', name: '중부 고원', x: 250e3, y: 410e3, terr: [['canyon', 2], ['snowpeak', 1], ['blight', 1]], th: 40, desc: '고립된 산악 지역과 군소 정착지' },
    { id: 'oblivion', cont: 'escar', name: '북부 빙하권', x: 240e3, y: 210e3, terr: [['snowpeak', 3], ['crystal', 1]], th: 42, desc: '망각의 설원 · 백야 관측시 · 빙하 협곡 · 쇄빙 부두 · 산악 철도' },
    { id: 'golddune', cont: 'varka', name: '서부 사막권', x: 640e3, y: 540e3, terr: [['desert', 4], ['canyon', 1]], th: 34, desc: '황금 사구 · 오아시스 · 매몰된 물류창고 · 화물철도' },
    { id: 'redcanyon', cont: 'varka', name: '붉은 협곡', x: 665e3, y: 390e3, terr: [['canyon', 4], ['desert', 1]], th: 44, desc: '절벽 · 좁은 통로 · 고가 철도 · 플랫폼 0' },
    { id: 'ironcorridor', cont: 'varka', name: '중앙 산업권', x: 780e3, y: 500e3, terr: [['industrial', 4], ['metro', 1]], th: 40, desc: '철혈 회랑 · 철혈시 · 공장 · 탱크 · 철도 야드 · 발전소' },
    { id: 'frostridge', cont: 'varka', name: '북부 산악권', x: 720e3, y: 270e3, terr: [['canyon', 2], ['snowpeak', 2]], th: 46, desc: '서리 능선 · 고원 관측소 · 산악 터널 · 절벽 정착지' },
    { id: 'sunken', cont: 'varka', name: '남부 침수권', x: 810e3, y: 760e3, terr: [['flooded', 4], ['blight', 1]], th: 44, desc: '잠긴 도시 · 수문시 · 수문 · 펌프 · 수상 주택 · 생체 네스트' },
    { id: 'polar', cont: 'varka', name: '북동부 극지권', x: 850e3, y: 190e3, terr: [['snowpeak', 2], ['crystal', 2]], th: 50, desc: '극광시 · 빙하 · 수정 지맥 · 레이더' },
    { id: 'zeroobs', cont: 'varka', name: '영점 관측권', x: 905e3, y: 105e3, terr: [['crystal', 2], ['ancient', 2]], th: 70, desc: '관측 돔 · 최종 연구단지 · ZERO' },
    { id: 'isles', cont: 'sea', name: '남부 군도', x: 510e3, y: 880e3, terr: [['blight', 2], ['volcanic', 1]], th: 26, desc: '도서 공동체 · 등대 · 폭풍 해역' },
    { id: 'midsea', cont: 'sea', name: '중앙해 제도', x: 520e3, y: 480e3, terr: [['metro', 1], ['desert', 1]], th: 18, desc: '중앙 자유항 · 유리섬 · 무역 항로' },
    { id: 'arctic', cont: 'sea', name: '북극 군도', x: 450e3, y: 60e3, terr: [['snowpeak', 3], ['crystal', 1]], th: 48, desc: '빙하 · 쇄빙 항로 · 고립된 연구시설' },
  ];
  const RG = {}; REGIONS.forEach((r, k) => { r.k = k; RG[r.id] = r; });
  const CONT_NAME = { escar: '에스카르', varka: '바르카', sea: '중앙해' };
  // 육지 칸의 권역: 같은 대륙 권역 중 가장 가까운 것 (노이즈로 경계를 휘게)
  const CKN = ['', 'escar', 'varka', 'sea'];
  const contAt = (x, y) => CKN[CONTK[Math.max(0, Math.min(N, Math.round(y / R))) * (N + 1) + Math.max(0, Math.min(N, Math.round(x / R)))]] || 'sea';
  const REGK = new Uint8Array(N * N);
  const RBY = { escar: [], varka: [], sea: [] }; REGIONS.forEach(r => RBY[r.cont].push(r));
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = i * R + R / 2, y = j * R + R / 2, c = contAt(x, y);
    const wx = x + fbm(x / 90e3, y / 90e3, 61, 2) * 55e3, wy = y + fbm(x / 90e3, y / 90e3, 67, 2) * 55e3;
    let bd = Infinity, bk = 0;
    for (const r of RBY[c]) { const d = (wx - r.x) ** 2 + (wy - r.y) ** 2; if (d < bd) { bd = d; bk = r.k; } }
    REGK[j * N + i] = bk;
  }
  const regionAt = (x, y) => REGIONS[REGK[Math.max(0, Math.min(N - 1, (y / R) | 0)) * N + Math.max(0, Math.min(N - 1, (x / R) | 0))]];
  // ---------- 도시 (설정집 Ⅴ장) ----------
  // pop: 설정 인구(기준치) · port: 항구 여부 · dockB: 바스티온 전용 강화 부두 · res: 특화 자원 · relay: 1장 중계기
  const CITIES = [
    { id: 'zanhyang', name: '잔향시', reg: 'westcity', x: 150e3, y: 560e3, pop: 18000, r: 5200, kind: 'metro', res: { parts: 0.5, scrap: 2 }, spec: '기계 부품 · 재활용 자재', fac: ['market', 'hospital', 'hq', 'station', 'power', 'factory', 'lab', 'wall'], relay: 'city', desc: '대형 도시. 잔향탑 · 시장 · 병원 · 방위사령부.' },
    { id: 'arka', name: '아르카 항', reg: 'westcity', x: 0, y: 0, coast: [55e3, 545e3], pop: 9000, r: 4200, kind: 'port', port: true, dockB: true, res: { scrap: 1.5, alloy: 0.2 }, spec: '해양 물자 · 선박 정비', fac: ['market', 'hospital', 'station', 'shipyard', 'dock', 'warehouse', 'wall'], desc: '대륙 간 항만 · 조선소 · 바스티온 전용 부두.' },
    { id: 'eco', name: '에코 관측도시', reg: 'ecoforest', x: 375e3, y: 515e3, pop: 4000, r: 3400, kind: 'eco', res: { bio: 0.6 }, spec: '의약품 · 생체 연구', fac: ['hospital', 'lab', 'greenhouse', 'station', 'market', 'wall'], relay: 'forest', desc: '생태 관측 · 의학 · 식물 연구 · 온실.' },
    { id: 'baekya', name: '백야 관측시', reg: 'oblivion', x: 0, y: 0, coast: [245e3, 98e3], pop: 5000, r: 3600, kind: 'polar', port: true, res: { crystal: 0.4 }, spec: '냉각 설비 · 공명 수정', fac: ['lab', 'station', 'power', 'market', 'dock', 'wall'], relay: 'snow', desc: '극지 관측 · 냉각 설비 · 산악 철도 · 쇄빙 부두.' },
    { id: 'sahar', name: '사하르', reg: 'golddune', x: 650e3, y: 520e3, pop: 8000, r: 4200, kind: 'oasis', res: { alloy: 0.4, scrap: 1 }, spec: '연료 · 광물', fac: ['market', 'station', 'warehouse', 'hospital', 'power', 'wall'], desc: '오아시스 교역 · 광물 · 연료 · 사막 횡단선.' },
    { id: 'cheolhyeol', name: '철혈시', reg: 'ironcorridor', x: 785e3, y: 495e3, pop: 25000, r: 6200, kind: 'industry', res: { alloy: 0.7, parts: 0.4 }, spec: '합금 · 산업 부품', fac: ['factory', 'station', 'power', 'hq', 'market', 'hospital', 'warehouse', 'lab', 'wall'], desc: '산업 수도 · 대형 공장 · 철도 관제 · 물류.' },
    { id: 'sumun', name: '수문시', reg: 'sunken', x: 0, y: 0, coast: [800e3, 885e3], pop: 7000, r: 4000, kind: 'flood', port: true, res: { bio: 0.6, scrap: 0.8 }, spec: '수산물 · 생체 재료', fac: ['market', 'hospital', 'lab', 'pump', 'dock', 'wall'], desc: '수상 도시 · 수문 · 배수 · 생태 연구.' },
    { id: 'geukgwang', name: '극광시', reg: 'polar', x: 0, y: 0, coast: [800e3, 100e3], pop: 5500, r: 3800, kind: 'polar', port: true, dockB: true, res: { crystal: 0.5 }, spec: '극지 장비 · 연구 재료', fac: ['station', 'dock', 'lab', 'market', 'power', 'wall'], desc: '극지 관문 · 쇄빙항 · 최종 관측권 보급.' },
    { id: 'freeport', name: '중앙 자유항', reg: 'midsea', x: 0, y: 0, coast: [548e3, 488e3], pop: 6000, r: 4200, kind: 'port', port: true, dockB: true, res: { scrap: 1.5 }, spec: '중립 교역', fac: ['market', 'dock', 'warehouse', 'hospital', 'lighthouse', 'station', 'wall'], desc: '두 대륙의 선박이 드나드는 중립 항구 · 등대.' },
    { id: 'glass', name: '유리섬 항구', reg: 'midsea', x: 0, y: 0, coast: [470e3, 320e3], pop: 1200, r: 2400, kind: 'port', port: true, res: { crystal: 0.3 }, spec: '유리 · 결정 가공', fac: ['market', 'dock', 'lab'], desc: '독립 정착지와 버려진 연구시설.' },
    { id: 'strait', name: '북부 해협항', reg: 'arctic', x: 0, y: 0, coast: [500e3, 168e3], pop: 900, r: 2200, kind: 'port', port: true, res: { scrap: 0.8 }, spec: '쇄빙 · 구조', fac: ['dock', 'market', 'lighthouse'], desc: '빙산과 해류의 좁은 수로 · 쇄빙선 기지.' },
    { id: 'isleport', name: '남부 군도 연합항', reg: 'isles', x: 0, y: 0, coast: [510e3, 852e3], pop: 2400, r: 2600, kind: 'port', port: true, res: { bio: 0.3 }, spec: '해산물 · 항해 지식', fac: ['dock', 'market', 'lighthouse', 'hospital'], desc: '독립 항만 공동체 · 등대 · 폭풍 해역.' },
    // 2026-12-22: 에코 외항 — 에스카르 동해안(중앙해 쪽)의 항구. 내륙의 에코 관측도시와 항만선으로 잇는다 (실제 내륙 도시 + 외항 구조)
    { id: 'ecoport', name: '에코 외항', reg: 'ecoforest', x: 0, y: 0, coast: [427e3, 488e3], pop: 1800, r: 2600, kind: 'port', port: true, res: { bio: 0.3, scrap: 0.6 }, spec: '중앙해 연락선 · 숲 물자 반출', fac: ['dock', 'market', 'station', 'lighthouse', 'warehouse'], desc: '중앙 자유항과 가장 가까운 에스카르 동해안 항구 · 연락선 부두.' },
  ];
  const CT = {}; CITIES.forEach((c, k) => { c.k = k; CT[c.id] = c; });
  // 항구 도시: coast 기준점에서 가장 가까운 해안을 찾아, 육지 쪽으로 물러난 곳에 도시 중심 · 바다 쪽에 부두를 둔다
  function settlePort(c) {
    const [px, py] = c.coast; let best = null;
    for (let r = 0; r <= 40e3 && !best; r += 1500) for (let a = 0; a < 24; a++) {
      const x = px + Math.cos(a / 24 * Math.PI * 2) * r, y = py + Math.sin(a / 24 * Math.PI * 2) * r;
      if (rawE(x, y) > 0.06) { // 육지 칸 → 바다 방향 찾기
        let wd = null; for (let b = 0; b < 16 && !wd; b++) { const ang = b / 16 * Math.PI * 2; for (let t = 1500; t <= 12e3; t += 750) if (rawE(x + Math.cos(ang) * t, y + Math.sin(ang) * t) < -0.08) { wd = { ang, t }; break; } }
        if (wd) { best = { x, y, wd }; break; }
      }
    }
    if (!best) { c.x = px; c.y = py; c.dock = { x: px, y: py + 3000 }; return; }
    const back = Math.max(0, c.r * 0.55 - best.wd.t * 0.3);
    c.x = best.x - Math.cos(best.wd.ang) * back; c.y = best.y - Math.sin(best.wd.ang) * back;
    // 부두: 바다 방향으로 처음 깊은 물이 나오는 곳
    let t = 500; while (t < 14e3 && rawE(best.x + Math.cos(best.wd.ang) * t, best.y + Math.sin(best.wd.ang) * t) > -0.12) t += 400;
    c.dock = { x: best.x + Math.cos(best.wd.ang) * t, y: best.y + Math.sin(best.wd.ang) * t, ang: best.wd.ang };
    c.pier = { x: best.x + Math.cos(best.wd.ang) * Math.max(0, t - 2500), y: best.y + Math.sin(best.wd.ang) * Math.max(0, t - 2500) };
    // 접안 지점(잔교 끝): 해안선에서 조금 나간 얕은 물. 배는 여기 대고 정박지(dock)를 거쳐 항로로 나간다
    // c5: 웅덩이 · 좁은 만이 아니라 앞이 1.2 km 이상 트인 바다가 시작되는 곳 (아르카 부두가 육지 안쪽 물웅덩이에 놓이던 문제)
    const wetU = q => water(c.x + Math.cos(best.wd.ang) * q, c.y + Math.sin(best.wd.ang) * q), open = q => { for (let k = 0; k <= 1200; k += 100) if (!wetU(q + k)) return false; return true; };
    let u = 0; while (u < 20e3 && !open(u)) u += 50; if (u >= 20e3) { u = 0; while (u < 20e3 && !wetU(u)) u += 50; }
    c.shore = { x: c.x + Math.cos(best.wd.ang) * u, y: c.y + Math.sin(best.wd.ang) * u };
    c.berth = { x: c.x + Math.cos(best.wd.ang) * (u + 520), y: c.y + Math.sin(best.wd.ang) * (u + 520) };
    c.moor = { x: c.x + Math.cos(best.wd.ang) * (u + 850), y: c.y + Math.sin(best.wd.ang) * (u + 850) }; // 배가 서는 곳: 접안 머리 바깥 물 위 (c5 — 전에는 잔교 위에 올라앉았다)
  }
  for (const c of CITIES) if (c.coast) settlePort(c);
  // ---------- 특수 지점 (스토리 · 탐험) ----------
  const SITES = {
    platform0: { name: '플랫폼 0', x: 700e3, y: 425e3, reg: 'redcanyon', desc: '공식 노선도에서 삭제된 미등록 역 · 고가 철도 아래' },
    freight1: { name: '사하르 화물역', x: 668e3, y: 505e3, reg: 'golddune' },
    freight2: { name: '협곡 화물역', x: 715e3, y: 455e3, reg: 'redcanyon' },
    freight3: { name: '철혈 화물 야드', x: 765e3, y: 470e3, reg: 'ironcorridor' },
    control: { name: '철혈 중앙 관제소', x: 795e3, y: 480e3, reg: 'ironcorridor' },
    factory: { name: '폐쇄된 공장 단지', x: 810e3, y: 520e3, reg: 'ironcorridor' },
    pump1: { name: '제1 배수 펌프', x: 795e3, y: 790e3, reg: 'sunken' }, pump2: { name: '제2 배수 펌프', x: 840e3, y: 800e3, reg: 'sunken' },
    pump3: { name: '제3 배수 펌프 (저지대)', x: 860e3, y: 745e3, reg: 'sunken' },
    heart: { name: '군락의 심장 (배수 관제실)', x: 835e3, y: 770e3, reg: 'sunken' },
    finallab: { name: '최종 연구소 · ZERO', x: 905e3, y: 105e3, reg: 'zeroobs' },
    corechasm: { name: '중앙 공명핵', x: 0, y: 0, reg: 'basin' }, // 레거시 블록의 심연의 핵 (아래에서 채움)
    sunkcity: { name: '침수된 구도시', x: 585e3, y: 560e3, sea: true, dz: 'shelf' },
    deepobs: { name: '심해 관측소', x: 612e3, y: 610e3, sea: true, dz: 'deep' },
    convoy: { name: '침몰한 수송선단', x: 540e3, y: 700e3, sea: true, dz: 'deep' },
    vents: { name: '해저 열수 분출공', x: 575e3, y: 930e3, sea: true, dz: 'abyssal' },
    blacktrench: { name: '검은 해구', x: 610e3, y: 955e3, sea: true, dz: 'trench' },
  };
  // 해저 지점: 지정 좌표 근처에서 목표 수심대(dz)에 맞는 첫 바다 지점으로 옮긴다 (결정적 · 링 탐색)
  for (const k in SITES) { const st = SITES[k]; if (!st.sea || !st.dz) continue;
    let hit = null;
    for (let r = 0; r <= 160e3 && !hit; r += 2000) { const n = Math.max(1, Math.round(r / 2000) * 6); for (let a = 0; a < n; a++) { const t = a / n * Math.PI * 2, x = st.x + Math.cos(t) * r, y = st.y + Math.sin(t) * r; if (!water(x, y)) continue; const d = depth(x, y); if (zoneOf(d).id === st.dz && water(x + 900, y) && water(x - 900, y) && water(x, y + 900) && water(x, y - 900)) { hit = { x, y, d }; break; } } }
    if (hit) { st.x = Math.round(hit.x); st.y = Math.round(hit.y); }
    st.depth = Math.round(depth(st.x, st.y));
  }
  // ---------- 교통망 (고정 인프라) ----------
  // 철도: 도시 · 역 사이를 육지 래스터 위 최단 경로로 놓는다 (산악 · 해안 회피). st: 운행 상태 ok/damaged/halted
  // 2026-12 확장: 노선 8 → 18개. 기존 8개 노선의 id · 정류장은 그대로 두고(저장된 운행 상태 · 탑승 유지) 새 노선과 새 역을 더했다.
  const RAIL_DEF = [
    { id: 'esW', name: '에스카르 서부선', stops: ['arka', 'zanhyang'], st: 'ok', kinds: ['pax', 'cargo'] },
    { id: 'esS', name: '잿빛 해안선', stops: ['zanhyang', '@ashstation'], st: 'damaged', kinds: ['cargo', 'maint'], dmg: 0.62, why: '군락 습격으로 교량 파손' },
    { id: 'esF', name: '숲 관측선', stops: ['zanhyang', 'eco'], st: 'damaged', kinds: ['pax'], dmg: 0.5, why: '나무뿌리에 들린 선로' },
    { id: 'esN', name: '백야 산악 철도', stops: ['zanhyang', '@highstation', 'baekya'], st: 'ok', kinds: ['pax', 'cargo', 'mil'] },
    { id: 'vaD', name: '사막 횡단선', stops: ['freeport', 'sahar'], st: 'ok', kinds: ['pax', 'cargo'] },
    { id: 'vaI', name: '철혈 회랑 간선', stops: ['sahar', '@freight2', 'cheolhyeol'], st: 'ok', kinds: ['pax', 'cargo', 'mil'] },
    { id: 'vaS', name: '남동 침수선', stops: ['cheolhyeol', 'sumun'], st: 'halted', kinds: ['cargo'], dmg: 0.55, why: '침수로 운행 중단' },
    { id: 'vaN', name: '극지 북부선', stops: ['cheolhyeol', '@frostst', 'geukgwang'], st: 'ok', kinds: ['pax', 'cargo', 'maint'] },
    // ---- 에스카르 신규 ----
    { id: 'esX', name: '서부 고지선', stops: ['arka', '@westcape', '@highstation'], st: 'ok', kinds: ['pax', 'cargo'] },
    { id: 'esC', name: '고원 동부 순환선', stops: ['@highstation', '@eastcape', 'eco'], st: 'ok', kinds: ['pax', 'mil'] },
    { id: 'esG', name: '빙하 종단선', stops: ['baekya', '@glacier', '@eastcape'], st: 'ok', kinds: ['pax', 'cargo'] },
    { id: 'esB', name: '화산 분지선', stops: ['eco', '@basinst', '@ashstation'], st: 'ok', kinds: ['pax', 'cargo'] },
    { id: 'esA', name: '남부 해안 급행', stops: ['arka', '@southport', '@ashstation', '@cinder'], st: 'damaged', kinds: ['pax', 'maint'], dmg: 0.7, why: '잿가루 폭풍에 묻힌 선로' },
    // ---- 바르카 신규 ----
    { id: 'vaR', name: '붉은 협곡선', stops: ['freeport', '@canyon', '@ridge', '@frostst'], st: 'ok', kinds: ['pax', 'cargo', 'mil'] },
    { id: 'vaW', name: '서남 사막선', stops: ['sahar', '@duneS', '@sunkenN'], st: 'ok', kinds: ['pax', 'cargo'] },
    { id: 'vaE', name: '동부 극지선', stops: ['cheolhyeol', '@eastworks', '@polarbase', 'geukgwang'], st: 'ok', kinds: ['pax', 'cargo'] },
    { id: 'vaK', name: '협곡 화물 순환선', stops: ['@freight1', '@canyon', '@freight3'], st: 'ok', kinds: ['cargo', 'mil'] },
    { id: 'vaM', name: '침수권 배수선', stops: ['@sunkenN', 'sumun'], st: 'damaged', kinds: ['maint', 'pax'], dmg: 0.4, why: '배수 실패로 선로 일부 침수' },
    // ---- 2차 확장 (외곽 권역) ----
    { id: 'esP', name: '북서 협만선', stops: ['baekya', '@nwfjord', '@westlobe', '@westcape'], st: 'ok', kinds: ['pax', 'cargo'] },
    { id: 'vaC', name: '서부 협곡 지선', stops: ['@canyon', '@redwest', '@ridge'], st: 'ok', kinds: ['pax', 'cargo'] },
    { id: 'vaU', name: '사구 남단선', stops: ['@duneS', '@dunesw'], st: 'ok', kinds: ['pax', 'cargo'] },
    { id: 'vaP', name: '펌프 야드선', stops: ['@sunkenN', '@pumpyard'], st: 'damaged', kinds: ['maint', 'cargo'], dmg: 0.55, why: '펌프 야드 침수 — 선로 유실' },
    // ---- 2026-12-22 항만 연결 ----
    { id: 'esH', name: '에코 항만선', stops: ['eco', 'ecoport'], st: 'ok', kinds: ['pax', 'cargo'] },
  ];
  const STOP_PT = {
    ashstation: { name: '잿빛 해안역', x: LOX + LEGW / 2, y: LOY - 9000 }, highstation: { name: '중부 고원역', x: 230e3, y: 400e3 }, frostst: { name: '서리 능선역', x: 800e3, y: 300e3 },
    westcape: { name: '서곶 고지역', x: 95e3, y: 430e3 }, eastcape: { name: '동부 곶역', x: 405e3, y: 395e3 }, glacier: { name: '빙하 기지역', x: 320e3, y: 200e3 },
    basinst: { name: '화산 분지역', x: 270e3, y: 650e3 }, southport: { name: '남단 어항역', x: 115e3, y: 780e3 }, cinder: { name: '재의 협곡역', x: 330e3, y: 815e3 },
    canyon: { name: '붉은 협곡역', x: 640e3, y: 345e3 }, ridge: { name: '북부 산악역', x: 705e3, y: 255e3 }, duneS: { name: '남부 사구역', x: 640e3, y: 700e3 },
    sunkenN: { name: '침수권 북역', x: 790e3, y: 700e3 }, nwfjord: { name: '북서 협만역', x: 150e3, y: 230e3 }, westlobe: { name: '서단 반도역', x: 70e3, y: 395e3 },
    redwest: { name: '서부 협곡역', x: 610e3, y: 280e3 }, dunesw: { name: '사구 남단역', x: 625e3, y: 790e3 }, pumpyard: { name: '배수 펌프 야드역', x: 870e3, y: 760e3 }, eastworks: { name: '동부 제련소역', x: 850e3, y: 440e3 }, polarbase: { name: '극지 기지역', x: 870e3, y: 230e3 },
  };
  // 해상 항로 (항구 부두 사이를 바다 래스터 위 최단 경로로)
  const SEA_DEF = [
    // 2026-12-22 개편: 항구는 자기가 면한 바다의 항로만 탄다 (서해안 아르카는 남쪽 군도까지, 중앙해는 동해안 에코 외항에서 직항)
    { id: 'west', name: '서부 연안항로', stops: ['arka', 'isleport'], kinds: ['pax', 'cargo'] },
    { id: 'mid', name: '중앙해 직항로', stops: ['ecoport', 'freeport'], kinds: ['pax', 'cargo'] },
    { id: 'east', name: '동부 횡단항로', stops: ['freeport', 'sumun'], kinds: ['pax', 'cargo'] },
    { id: 'north', name: '북부 해협항로', stops: ['baekya', 'strait', 'geukgwang'], kinds: ['pax', 'ice'] },
    { id: 'south', name: '남부 군도항로', stops: ['isleport', 'freeport', 'glass'], kinds: ['pax'] },
    { id: 'cargo', name: '산업 화물항로', stops: ['freeport', 'glass', 'strait'], kinds: ['cargo'] },
  ];
  // 격자 경로 탐색 (4000 단위, 8방향). land: 육지 위 / 바다 위
  const PR = 4000, PN = WORLD / PR;
  function gridPath(ax, ay, bx, by, land, used, retCells) {
    const cost = (i, j) => {
      const e = rawE(i * PR + PR / 2, j * PR + PR / 2);
      if (land) { if (e <= 0.02) return Infinity; return (1 + Math.max(0, e - 0.55) * 8) * (used ? (typeof used === 'function' ? used(j * PN + i) : used.has(j * PN + i) ? 0.45 : 1) : 1); } // used 가 함수면 칸별 배율 (도로: 선로 칸은 비싸게 · 이미 놓인 도로 칸은 싸게) // 이미 놓인 선로 칸은 싸게 → 새 노선이 기존 회랑에 합류
      if (e > -0.02) return Infinity; return 1 + (e > -0.07 ? 3 : 0) + Math.max(0, e + 0.12) * 4; // 바로 붙은 얕은 물만 살짝 피한다 (예전: 해안에서 멀리 → 크게 돌아감)
    };
    const s = [Math.max(0, Math.min(PN - 1, (ax / PR) | 0)), Math.max(0, Math.min(PN - 1, (ay / PR) | 0))], t = [Math.max(0, Math.min(PN - 1, (bx / PR) | 0)), Math.max(0, Math.min(PN - 1, (by / PR) | 0))];
    const g = new Float32Array(PN * PN).fill(Infinity), from = new Int32Array(PN * PN).fill(-1), closed = new Uint8Array(PN * PN);
    const si = s[1] * PN + s[0], ti = t[1] * PN + t[0]; g[si] = 0;
    const heap = [[0, si]]; const push = (f, i) => { heap.push([f, i]); let k = heap.length - 1; while (k > 0) { const p = (k - 1) >> 1; if (heap[p][0] <= heap[k][0]) break; [heap[p], heap[k]] = [heap[k], heap[p]]; k = p; } };
    const pop = () => { const top = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; let k = 0; for (;;) { const a = 2 * k + 1, b = a + 1; let m = k; if (a < heap.length && heap[a][0] < heap[m][0]) m = a; if (b < heap.length && heap[b][0] < heap[m][0]) m = b; if (m === k) break; [heap[m], heap[k]] = [heap[k], heap[m]]; k = m; } } return top; };
    const h = i => Math.hypot(i % PN - t[0], ((i / PN) | 0) - t[1]);
    while (heap.length) {
      const [, u] = pop(); if (closed[u]) continue; closed[u] = 1; if (u === ti) break;
      const ux = u % PN, uy = (u / PN) | 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue; const nx = ux + dx, ny = uy + dy; if (nx < 0 || ny < 0 || nx >= PN || ny >= PN) continue;
        const ni = ny * PN + nx; if (closed[ni]) continue;
        let c = cost(nx, ny); if (ni === ti) c = 1; if (!isFinite(c)) continue;
        const ng = g[u] + c * (dx && dy ? 1.414 : 1);
        if (ng < g[ni]) { g[ni] = ng; from[ni] = u; push(ng + h(ni), ni); }
      }
    }
    if (from[ti] < 0 && si !== ti) { if (retCells) return null; const f = [[ax, ay], [bx, by]]; f.fail = true; return f; }
    const cells = []; for (let i = ti; i >= 0 && i !== si; i = from[i]) cells.push(i); cells.reverse();
    if (retCells) return [si].concat(cells);
    if (!land) { // 바다: 시야 직선 당기기(string pulling) — 막히지 않으면 곧장 간다. 꺾이는 곳은 곶 · 섬 끝뿐
      const P = [[ax, ay]].concat(cells.map(c => [(c % PN) * PR + PR / 2, ((c / PN) | 0) * PR + PR / 2]), [[bx, by]]);
      // 배 선체 폭을 생각해 좌우 ±420 까지 깊은 물(-0.06 미만)이어야 직선으로 간다 — 해변 · 모래톱을 가로지르지 않게
      const deep = (x, y) => rawE(x, y) < -0.06;
      const clear = (p, q) => { const L = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, n = Math.ceil(L / 500), nx = -(q[1] - p[1]) / L * 420, ny = (q[0] - p[0]) / L * 420; for (let k = 0; k <= n; k++) { const t = k / n, x = p[0] + (q[0] - p[0]) * t, y = p[1] + (q[1] - p[1]) * t; if ((k > 0 && k < n && !deep(x, y)) || !deep(x + nx, y + ny) || !deep(x - nx, y - ny)) { if ((k === 0 && P.indexOf(p) === 0) || (k === n && P.indexOf(q) === P.length - 1)) continue; return false; } } return true; };
      const out = [P[0]]; let i = 0;
      while (i < P.length - 1) { let j = P.length - 1; while (j > i + 1 && !clear(P[i], P[j])) j--; out.push(P[j]); i = j; }
      return out; // 양 끝 = 출발 · 도착 부두
    }
    // 단순화: 일정 간격 표본 + 평활
    let pts = [[ax, ay]]; for (let k = 3; k < cells.length - 2; k += 4) pts.push([(cells[k] % PN) * PR + PR / 2, ((cells[k] / PN) | 0) * PR + PR / 2]); pts.push([bx, by]);
    for (let it = 0; it < 2; it++) pts = pts.map((p, k) => k === 0 || k === pts.length - 1 ? p : [(pts[k - 1][0] + p[0] * 2 + pts[k + 1][0]) / 4, (pts[k - 1][1] + p[1] * 2 + pts[k + 1][1]) / 4]);
    return pts;
  }
  const stopPt = id => id[0] === '@' ? (STOP_PT[id.slice(1)] || SITES[id.slice(1)]) : CT[id];
  const polyLen = pts => { let L = 0; for (let k = 1; k < pts.length; k++) L += Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]); return L; };
  let RAILS = null, SEAWAYS = null, TRACKS = null, WAYSTOPS = null;
  function buildNet() {
    if (RAILS) return;
    // 철도는 하나의 선로망(그래프)이다: 노선들이 같은 칸을 지나면 같은 선로를 함께 쓴다(합류 · 분기 = 분기기).
    // 노드 = 4000 단위 격자 칸(정류장 칸은 정류장 좌표에 고정), 차수 2 노드만 평활 → 공유 구간은 모든 노선에서 똑같은 모양.
    // 2026-12-22c2 — 한국 철도처럼 다시 놓기:
    //  ① 간선 먼저(긴 구간부터) 놓고, 지선은 간선 칸을 타면 싸다(0.3배) → 경부선처럼 여러 노선이 한 간선을 함께 쓰고 분기역에서 갈라진다
    //  ② 방향이 있는 A*: 135° 이상 꺾기 금지 · 90° 꺾기 비쌈 → 계단 · 머리핀 없이 큰 곡선. 비탈(고도차)과 높은 곳은 비싸게 → 골짜기를 따라간다
    //  ③ 기존 선로 바로 옆 칸은 비싸게 → 같은 곳으로 가는 선로 두 줄이 나란히 생기지 않는다
    //  ④ 모양: 칸 노드를 지나는 구심 캣멀-롬 곡선. 분기점에서는 지선도 간선의 접선을 이어받아 Y자로 갈라진다(꺾임 없음)
    const used = new Set(), node = new Map(), seqs = [], nearT = new Uint8Array(PN * PN);
    const nodeOf = (ci, fix) => { let n = node.get(ci); if (!n) { n = { ci, x: (ci % PN) * PR + PR / 2, y: ((ci / PN) | 0) * PR + PR / 2, nb: new Set(), fix: false }; node.set(ci, n); } if (fix) { n.x = fix.x; n.y = fix.y; n.fix = true; } return n; };
    const markUsed = ci => { used.add(ci); const x = ci % PN, y = (ci / PN) | 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < PN && Y < PN) nearT[Y * PN + X] = 1; } };
    const eC = new Float32Array(PN * PN).fill(NaN), eOf = ci => { let e = eC[ci]; if (e !== e) { e = rawE((ci % PN) * PR + PR / 2, ((ci / PN) | 0) * PR + PR / 2); eC[ci] = e; } return e; };
    const DX = [1, 1, 0, -1, -1, -1, 0, 1], DY = [0, 1, 1, 1, 0, -1, -1, -1], TURN = [0, 0.35, 2.2];
    const cl = v => Math.max(0, Math.min(PN - 1, Math.floor(v / PR)));
    function railRoute(A, B, sDir, mine) { // sDir: 앞 구간에서 들어온 방향 (중간역에서 되돌아 나가지 않게) · mine: 이 노선이 이미 지난 칸
      const ax = cl(A.x), ay = cl(A.y), bx = cl(B.x), by = cl(B.y), M = 14;
      const x0 = Math.max(0, Math.min(ax, bx) - M), y0 = Math.max(0, Math.min(ay, by) - M), w = Math.min(PN, Math.max(ax, bx) + M + 1) - x0, h = Math.min(PN, Math.max(ay, by) + M + 1) - y0, W = w * h;
      const Gs = new Float32Array(W * 9).fill(Infinity), Fr = new Int32Array(W * 9).fill(-1), Cl = new Uint8Array(W * 9);
      const sL = (ay - y0) * w + ax - x0, tL = (by - y0) * w + bx - x0, s0 = sL * 9 + (sDir >= 0 ? sDir : 8); Gs[s0] = 0;
      const hp = [], push = (f, v) => { hp.push([f, v]); let k = hp.length - 1; while (k > 0) { const q = (k - 1) >> 1; if (hp[q][0] <= hp[k][0]) break; [hp[q], hp[k]] = [hp[k], hp[q]]; k = q; } };
      const pop = () => { const top = hp[0], l = hp.pop(); if (hp.length) { hp[0] = l; let k = 0; for (;;) { const a = 2 * k + 1, c = a + 1; let m = k; if (a < hp.length && hp[a][0] < hp[m][0]) m = a; if (c < hp.length && hp[c][0] < hp[m][0]) m = c; if (m === k) break; [hp[m], hp[k]] = [hp[k], hp[m]]; k = m; } } return top; };
      push(0, s0); let end = -1;
      while (hp.length) {
        const [, u] = pop(); if (Cl[u]) continue; Cl[u] = 1; const cL = (u / 9) | 0, d = u % 9; if (cL === tL) { end = u; break; }
        const ux = cL % w, uy = (cL / w) | 0, gc = (uy + y0) * PN + ux + x0, ec = eOf(gc);
        for (let nd = 0; nd < 8; nd++) {
          let tp = 0; if (d < 8) { const t = Math.min(Math.abs(nd - d), 8 - Math.abs(nd - d)); if (t >= 3) continue; tp = TURN[t]; }
          const nx = ux + DX[nd], ny = uy + DY[nd]; if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
          const vL = ny * w + nx, v = vL * 9 + nd; if (Cl[v]) continue;
          const gn = (ny + y0) * PN + nx + x0, e = eOf(gn); if (e <= 0.02 && vL !== tL) continue; // 물 위로는 놓지 않는다
          let c = 1 + Math.max(0, e - 0.5) * 10 + Math.abs(e - ec) * 30; // 높은 곳 · 비탈 회피 = 골짜기
          if (mine && mine.has(gn) && vL !== tL) c *= 6; // 같은 노선이 왔던 길로 되돌아가지 않게
          else if (used.has(gn)) c *= 0.3; // 간선 함께 쓰기
          else if (nearT[gn] && Math.hypot(nx + x0 - ax, ny + y0 - ay) > 1.5 && Math.hypot(nx + x0 - bx, ny + y0 - by) > 1.5) c += 4; // 나란한 선로 방지
          const ng = Gs[u] + c * (nd & 1 ? 1.414 : 1) + tp;
          if (ng < Gs[v]) { Gs[v] = ng; Fr[v] = u; push(ng + 0.3 * Math.hypot(nx + x0 - bx, ny + y0 - by), v); }
        }
      }
      if (end < 0) { if (sDir >= 0) return railRoute(A, B, -1, mine); const r = gridPath(A.x, A.y, B.x, B.y, true, used, true); if (r) { r.dir = -1; r.cost = Infinity; } return r; } // 창 밖으로 돌아야 하면 예전 전역 탐색
      const out = []; for (let v = end; v >= 0; v = Fr[v]) { const cL = (v / 9) | 0, g = (((cL / w) | 0) + y0) * PN + (cL % w) + x0; if (out[out.length - 1] !== g) out.push(g); }
      out.reverse(); out.dir = end % 9 < 8 ? end % 9 : -1; out.cost = Gs[end]; return out;
    }
    // 구간(정차역 사이)을 길이 순으로 놓는다 — 긴 구간 = 간선이 먼저
    const legs = [];
    RAIL_DEF.forEach((d, li) => { const stops = d.stops.map(id => { const p = stopPt(id); return { id, name: p.name, x: p.x, y: p.y }; }); seqs.push({ d, stops, seq: [], stopIdx: [] }); for (let k = 1; k < stops.length; k++) legs.push({ li, k, A: stops[k - 1], B: stops[k], D: Math.hypot(stops[k].x - stops[k - 1].x, stops[k].y - stops[k - 1].y) }); });
    // 노선 단위로(전체 길이가 긴 노선 = 간선 먼저), 노선 안에서는 구간 순서대로 — 중간역에서 들어온 방향으로 계속 나간다
    const lineD = li => legs.filter(L => L.li === li).reduce((a, L) => a + L.D, 0);
    for (const li of RAIL_DEF.map((d, i) => i).sort((p, q) => lineD(q) - lineD(p) || p - q)) {
      const mine = new Set(); let dir = -1;
      for (const L of legs.filter(L => L.li === li).sort((p, q) => p.k - q.k)) { const ra = railRoute(L.A, L.B, dir, mine) || [], rb = dir >= 0 ? railRoute(L.A, L.B, -1, null) || [] : ra, r = rb !== ra && ra.cost > rb.cost * 1.25 + 1.5 ? rb : ra; /* 앞으로 계속 가는 길이 훨씬 멀면(반도 끝 역 등) 되돌아 나오는 지선을 쓴다 */ L.cells = r; dir = r.dir === undefined ? -1 : r.dir; for (const ci of r) { markUsed(ci); mine.add(ci); } }
    }
    for (const S of seqs) {
      const { stops, seq, stopIdx } = S; const my = legs.filter(L => L.li === seqs.indexOf(S)).sort((p, q) => p.k - q.k);
      seq.push(nodeOf(cl(stops[0].y) * PN + cl(stops[0].x), stops[0])); stopIdx.push(0);
      for (const L of my) { const cells = L.cells; for (let q = 1; q < cells.length; q++) { const n = nodeOf(cells[q], q === cells.length - 1 ? stops[L.k] : null); if (seq[seq.length - 1] !== n) seq.push(n); } if (cells.length < 2) { const n = nodeOf(cl(stops[L.k].y) * PN + cl(stops[L.k].x), stops[L.k]); if (seq[seq.length - 1] !== n) seq.push(n); } stopIdx.push(seq.length - 1); }
      for (let q = 1; q < seq.length; q++) { seq[q].nb.add(seq[q - 1]); seq[q - 1].nb.add(seq[q]); }
    }
    // 평활 (차수 2 · 비고정 노드만)
    const free = [...node.values()].filter(n => !n.fix && n.nb.size === 2);
    for (let it = 0; it < 8; it++) { const nx = free.map(n => { const [a, b] = [...n.nb]; return [(a.x + n.x * 2 + b.x) / 4, (a.y + n.y * 2 + b.y) / 4]; }); free.forEach((n, k) => { n.x = nx[k][0]; n.y = nx[k][1]; }); }
    // 곡선: m 에서 n 으로 들어온 뒤 가장 곧게 이어지는 다음 점 (종점이면 같은 방향의 가상 점)
    const beyond = (m, n) => { if (n.nb.size === 1) return { x: 2 * n.x - m.x, y: 2 * n.y - m.y }; let best = null, bv = -2; const ux = n.x - m.x, uy = n.y - m.y, ul = Math.hypot(ux, uy) || 1; for (const k of n.nb) { if (k === m) continue; const vx = k.x - n.x, vy = k.y - n.y, v = (ux * vx + uy * vy) / (ul * (Math.hypot(vx, vy) || 1)); if (v > bv) { bv = v; best = k; } } return best || { x: 2 * n.x - m.x, y: 2 * n.y - m.y }; };
    const crv = new Map(), ekey = (a, b) => a.ci < b.ci ? a.ci + ':' + b.ci : b.ci + ':' + a.ci;
    // 분기점 (c3): 차수 3 이상 노드에서 가장 곧게 이어지는 두 이웃 = 본선, 나머지 = 분기. 분기선은 본선 방향으로 접해서 출발해 길게 벌어진다 (실제 분기기처럼)
    const trunkOf = new Map(), jTan = (n, q) => { if (n.nb.size < 3) return null; let t = trunkOf.get(n); if (!t) { const nb = [...n.nb]; let bv = 2, pr = null; for (let i = 0; i < nb.length; i++) for (let j = i + 1; j < nb.length; j++) { const ax = nb[i].x - n.x, ay = nb[i].y - n.y, bx = nb[j].x - n.x, by = nb[j].y - n.y, c = (ax * bx + ay * by) / ((Math.hypot(ax, ay) || 1) * (Math.hypot(bx, by) || 1)); if (c < bv) { bv = c; pr = [nb[i], nb[j]]; } } const dx = pr[1].x - pr[0].x, dy = pr[1].y - pr[0].y, l = Math.hypot(dx, dy) || 1; t = { pr, tx: dx / l, ty: dy / l }; trunkOf.set(n, t); }
      if (t.pr.includes(q)) return null; const sg = (q.x - n.x) * t.tx + (q.y - n.y) * t.ty >= 0 ? 1 : -1; return [t.tx * sg, t.ty * sg]; };
    // 역 구간 곧게 펴기 (c5): 정차역 · 분기점 앞뒤 ST_D 는 모든 선로가 한 직선 위에 놓이고, 갈라지는 선로는 그 바깥에서 벌어진다
    //  → 승강장과 선로가 늘 나란하다. 도시 역은 도시 격자(가로 · 세로)에 맞춘다
    const ST_D = 1100, stTanM = new Map(), cityOf = n => CITIES.find(q => q.x === n.x && q.y === n.y);
    const stTan = n => { if (!n.fix && n.nb.size < 3) return null; let t = stTanM.get(n); if (t) return t;
      const us = [...n.nb].map(k => { const l = Math.hypot(k.x - n.x, k.y - n.y) || 1; return [(k.x - n.x) / l, (k.y - n.y) / l]; }); if (!us.length) return null;
      if (n.fix && cityOf(n)) { let bv = -9; for (const T of [[1, 0], [0, 1]]) { const ds = us.map(u => u[0] * T[0] + u[1] * T[1]), v = Math.min(...ds.map(Math.abs)) + (us.length > 1 && Math.min(...ds) < 0 && Math.max(...ds) > 0 ? 1 : 0); if (v > bv) { bv = v; t = T; } } }
      else if (us.length === 1) t = us[0];
      else { let bv = 2, pr = null; for (let i = 0; i < us.length; i++) for (let j = i + 1; j < us.length; j++) { const d = us[i][0] * us[j][0] + us[i][1] * us[j][1]; if (d < bv) { bv = d; pr = [us[i], us[j]]; } } const s = bv > 0 ? 1 : -1, x = pr[0][0] + s * pr[1][0], y = pr[0][1] + s * pr[1][1], l = Math.hypot(x, y) || 1; t = [x / l, y / l]; }
      stTanM.set(n, t); return t; };
    const straighten = (c, p, q) => { const T = stTan(p); if (!T) return c; const Lc = polyLen(c), D = Math.min(ST_D, Lc * 0.28), s2 = Math.min(D * 2.7, Lc * 0.5);
      let acc = 0, k = 1, C = null, tx = 0, ty = 0; for (; k < c.length; k++) { const dx = c[k][0] - c[k - 1][0], dy = c[k][1] - c[k - 1][1], l = Math.hypot(dx, dy) || 1e-6; if (acc + l >= s2) { const f = (s2 - acc) / l; C = [c[k - 1][0] + dx * f, c[k - 1][1] + dy * f]; tx = dx / l; ty = dy / l; break; } acc += l; } if (!C) return c;
      const sg = (C[0] - p.x) * T[0] + (C[1] - p.y) * T[1] >= 0 ? 1 : -1, E = [p.x + T[0] * sg * D, p.y + T[1] * sg * D], h = Math.hypot(C[0] - E[0], C[1] - E[1]) * 0.42, B1 = [E[0] + T[0] * sg * h, E[1] + T[1] * sg * h], B2 = [C[0] - tx * h, C[1] - ty * h], out = [[p.x, p.y], E];
      for (let j = 1; j <= 12; j++) { const t = j / 12, u = 1 - t, a = u * u * u, b = 3 * u * u * t, d = 3 * u * t * t, e = t * t * t; out.push([a * E[0] + b * B1[0] + d * B2[0] + e * C[0], a * E[1] + b * B1[1] + d * B2[1] + e * C[1]]); }
      return out.concat(c.slice(k)); };
    let shaping = false; // 첫 번째 만들기(중간역 고르기)는 옛 선형 그대로 — 역 id · 이름이 저장 데이터와 어긋나지 않게
    const shape = (c, p, q) => !shaping ? c : straighten(straighten(c, p, q).reverse(), q, p).reverse();
    const curve = (a, b) => { // a → b 곡선 점 (양 끝 포함), 구심 캣멀-롬 (분기선은 접선을 맞춘 베지에)
      const k = ekey(a, b); let c = crv.get(k);
      if (!c) { const [p, q] = a.ci < b.ci ? [a, b] : [b, a], Tp = jTan(p, q), Tq = jTan(q, p);
        if (Tp || Tq) { const L = Math.hypot(q.x - p.x, q.y - p.y), P0 = beyond(q, p), P3 = beyond(p, q), nrm = (x, y) => { const l = Math.hypot(x, y) || 1; return [x / l, y / l]; };
          const tp = Tp || nrm(q.x - P0.x, q.y - P0.y), tq = Tq ? [-Tq[0], -Tq[1]] : nrm(P3.x - p.x, P3.y - p.y), lp = L * (Tp ? 0.5 : 0.33), lq = L * (Tq ? 0.5 : 0.33);
          const C1 = [p.x + tp[0] * lp, p.y + tp[1] * lp], C2 = [q.x - tq[0] * lq, q.y - tq[1] * lq], n = Math.max(4, Math.ceil(L / 160)); c = [[p.x, p.y]];
          for (let j = 1; j < n; j++) { const t = j / n, u = 1 - t; c.push([u * u * u * p.x + 3 * u * u * t * C1[0] + 3 * u * t * t * C2[0] + t * t * t * q.x, u * u * u * p.y + 3 * u * u * t * C1[1] + 3 * u * t * t * C2[1] + t * t * t * q.y]); }
          c.push([q.x, q.y]); c = shape(c, p, q); crv.set(k, c); return a.ci < b.ci ? c : c.slice().reverse(); } }
      if (!c) { const [p, q] = a.ci < b.ci ? [a, b] : [b, a], P0 = beyond(q, p), P3 = beyond(p, q), Ps = [P0, p, q, P3].map(z => [z.x, z.y]);
        const tj = (u, v) => Math.pow(Math.hypot(v[0] - u[0], v[1] - u[1]) || 1e-3, 0.5), t0 = 0, t1 = t0 + tj(Ps[0], Ps[1]), t2 = t1 + tj(Ps[1], Ps[2]), t3 = t2 + tj(Ps[2], Ps[3]);
        const L = Math.hypot(q.x - p.x, q.y - p.y), n = Math.max(2, Math.ceil(L / 300)); c = [[p.x, p.y]];
        for (let j = 1; j < n; j++) { const t = t1 + (t2 - t1) * j / n, mix = (A, B, ta, tb) => [A[0] * (tb - t) / (tb - ta) + B[0] * (t - ta) / (tb - ta), A[1] * (tb - t) / (tb - ta) + B[1] * (t - ta) / (tb - ta)];
          const A1 = mix(Ps[0], Ps[1], t0, t1), A2 = mix(Ps[1], Ps[2], t1, t2), A3 = mix(Ps[2], Ps[3], t2, t3), B1 = mix(A1, A2, t0, t2), B2 = mix(A2, A3, t1, t3); c.push(mix(B1, B2, t1, t2)); }
        c.push([q.x, q.y]); c = shape(c, p, q); crv.set(k, c); }
      return a.ci < b.ci ? c : c.slice().reverse();
    };
    const buildLines = () => seqs.map(({ d, stops, seq, stopIdx }) => {
      const pts = [[seq[0].x, seq[0].y]], nIdx = [0];
      for (let q = 1; q < seq.length; q++) { const c = curve(seq[q - 1], seq[q]); for (let j = 1; j < c.length; j++) pts.push(c[j]); nIdx.push(pts.length - 1); }
      const at = []; let acc = 0, si = 0;
      for (let q = 0, pi = 0; q < pts.length; q++) { if (q) acc += Math.hypot(pts[q][0] - pts[q - 1][0], pts[q][1] - pts[q - 1][1]); while (si < stopIdx.length && nIdx[stopIdx[si]] === q) { at.push(acc); si++; } }
      return Object.assign({}, d, { stops, pts, len: acc, at, nodes: seq });
    });
    RAILS = buildLines(); const way = pickWaystops();
    // 정거장 앞뒤 급곡선 피하기 (철도설계기준 노반편 13.3.1): 역 옆 노드를 역 접선 쪽으로 당기고 그 바깥을 다시 매끈하게
    { const st = [...node.values()].filter(n => stTan(n)), near = new Set();
      st.sort((a, b) => (b.fix ? 1 : 0) - (a.fix ? 1 : 0)); // 정차역 먼저
      for (const n of st) { const T = stTan(n); for (const m of n.nb) { if (m.fix || (m.nb.size !== 2 && !n.fix) || near.has(m)) continue; /* 역 옆 분기점도 당긴다 — 역 구내(유효장) 안에서 갈라지지 않게 */ const dx = m.x - n.x, dy = m.y - n.y, l = Math.hypot(dx, dy), al = dx * T[0] + dy * T[1], s = al >= 0 ? 1 : -1, A = s * Math.max(Math.abs(al), l * 0.85, m.nb.size > 2 ? 3600 : 0), lat = (-dx * T[1] + dy * T[0]) * 0.42, x = n.x + T[0] * A - T[1] * lat, y = n.y + T[1] * A + T[0] * lat; near.add(m); if (!water(x, y)) { m.x = x; m.y = y; } } }
      const rest = free.filter(n => !near.has(n)); for (let it = 0; it < 6; it++) { const nx = rest.map(n => { const [a, b] = [...n.nb]; return [(a.x + n.x * 2 + b.x) / 4, (a.y + n.y * 2 + b.y) / 4]; }); rest.forEach((n, k) => { if (!water(nx[k][0], nx[k][1])) { n.x = nx[k][0]; n.y = nx[k][1]; } }); } }
    for (const n of [...stTanM.keys()]) if (!n.fix) stTanM.delete(n);
    for (const w of way) if (w.node) { w.x = Math.round(w.node.x); w.y = Math.round(w.node.y); }
    shaping = true; crv.clear(); trunkOf.clear(); RAILS = buildLines();
    // 선로 구간(중복 없는 짧은 직선 조각): 그리기 · 거리 계산은 이것을 한 번씩만
    const ek = new Map();
    for (const L of RAILS) for (let q = 1; q < L.nodes.length; q++) { const a = L.nodes[q - 1], b = L.nodes[q]; if (a === b) continue; const key = ekey(a, b); let e = ek.get(key); if (!e) { e = { segs: curve(a, b), lines: [] }; ek.set(key, e); } if (!e.lines.includes(L.id)) e.lines.push(L.id); }
    TRACKS = []; const sk = new Map(); // 역 앞 직선을 함께 쓰는 두 구간의 같은 조각은 하나로 합친다
    for (const e of ek.values()) for (let j = 1; j < e.segs.length; j++) { const a = e.segs[j - 1], b = e.segs[j], k = [a, b].sort().join('|'), o = sk.get(k); if (o) { o.lines = [...new Set(o.lines.concat(e.lines))]; continue; } const q = { a, b, lines: e.lines }; sk.set(k, q); TRACKS.push(q); }
    // 종착역: 선로를 승강장 끝까지 늘리고 거기에 차막이를 둔다 (전에는 역 한가운데서 선로가 끝났다)
    { const done = new Set(); for (const L of RAILS) for (const n of L.nodes) { if (!n.fix || done.has(n)) continue; done.add(n); const T = stTan(n); if (!T) continue; const sg = [...n.nb].map(m => { const c = curve(n, m)[1]; return (c[0] - n.x) * T[0] + (c[1] - n.y) * T[1] >= 0 ? 1 : -1; }); if (sg.includes(1) && sg.includes(-1)) continue;
      const s = -sg[0]; let d = 0; while (d < 1000 && !water(n.x + T[0] * s * (d + 150), n.y + T[1] * s * (d + 150))) d += 50; if (d < 200) continue; const lines = RAILS.filter(M => M.nodes.includes(n)).map(M => M.id); TRACKS.push({ a: [n.x, n.y], b: [n.x + T[0] * s * d, n.y + T[1] * s * d], lines, stub: true }); } }
    addWaystops(way);
    SEAWAYS = SEA_DEF.map(d => {
      const stops = d.stops.map(id => { const c = CT[id], b = c.moor || c.berth || c.dock; return { id, name: c.name, x: b.x, y: b.y }; });
      const legs = []; for (let k = 1; k < stops.length; k++) { const a = CT[d.stops[k - 1]], b = CT[d.stops[k]], mid = gridPath(a.dock.x, a.dock.y, b.dock.x, b.dock.y, false); legs.push([[stops[k - 1].x, stops[k - 1].y]].concat(mid, [[stops[k].x, stops[k].y]])); }
      const pts = []; legs.forEach((l, k) => { for (let q = k ? 1 : 0; q < l.length; q++) pts.push(l[q]); });
      let acc = 0; const at = [0]; legs.forEach(l => { acc += polyLen(l); at.push(acc); });
      return Object.assign({}, d, { stops, pts, len: acc, at });
    });
  }
  // 2026-12-22: 중간역(간이역) — 기존 선로 위에 약 16.5 km 간격으로 역을 더한다 (역 32 → 약 320).
  // 선로 모양 · 기존 정류장 id 는 그대로다. 공유 선로 위 중간역은 그 구간을 지나는 모든 노선이 함께 선다.
  // 결정적이다(같은 세계 = 같은 역). id: '@w<번호>' · way:true (정차 시간이 짧다)
  let WAY_OK = null;
  function pickWaystops() {
    const NEAR = 8500, all = [];
    for (const L of RAILS) for (const st of L.stops) all.push({ x: st.x, y: st.y, id: st.id, city: !!CT[st.id] });
    const box = railBox;
    const way = [], used = new Set(), SUF = ['간이역', '신호역', '마을역', '정거장', '분기역', '화물역', '고개역', '교차역', '들역', '나루역'];
    const okAt = (x, y) => { if (water(x, y)) return false; for (const [dx, dy] of [[500, 0], [-500, 0], [0, 500], [0, -500]]) if (water(x + dx, y + dy)) return false; for (const c of CITIES) if (Math.hypot(c.x - x, c.y - y) < (c.r || 3000) + 2600) return false; if (x > LOX - 4000 && x < LOX + LEGW + 4000 && y > LOY - 4000 && y < LOY + LEGW + 4000) return false; return true; }; // 레거시 개척지(이전 세계 · 기존 기지가 많은 곳)에는 중간역을 두지 않는다
    // 2026-12-22 개편 — 실제 철도처럼: ① 선로가 갈라지는 분기점에 환승역 ② 남은 구간은 약 15 km 간격 근처에서 '자리 좋은 곳'
    // (랜드마크가 있는 영토 · 평지 · 권역 경계)에 역 ③ 이름은 역이 선 영토의 지명 + '역' (지도 · 영토 이름과 같다). 결정적이다.
    const place = (x, y) => { if (typeof ensureMeta !== 'function') throw new Error('buildNet: openworld.js 이전에 호출됨'); const i = sectorIdx(x, y); ensureMeta(i); return SECTORS[i] || null; };
    const nameAt = (x, y, kind) => {
      const m = place(x, y), r = regionAt(x, y), base = m && m.name && !m.sea ? m.name : (r ? r.name.split(' ').slice(-2).join(' ') : '외곽');
      const tries = [/역(사)?$/.test(base) ? base : base + '역', base + (kind === 'jct' ? ' 분기역' : ' 신역')].concat(['동', '서', '남', '북'].map(d => base + ' ' + d + '역'));
      for (const t of tries) if (!used.has(t)) { used.add(t); return t; }
      for (let n = 0; ; n++) { const t = base + ' ' + SUF[n % SUF.length] + (n >= SUF.length ? ' ' + (1 + (n / SUF.length | 0)) : ''); if (!used.has(t)) { used.add(t); return t; } }
    };
    for (const L of RAILS) for (const st of L.stops) used.add((CT[st.id] ? CT[st.id].name + '역' : st.name));
    const add = (x, y, kind) => { const w = { id: '@w' + way.length, name: nameAt(x, y, kind), x: Math.round(x), y: Math.round(y), way: true, kind, sx0: x, sy0: y }; way.push(w); all.push(w); return w; };
    // ① 분기점 (선로 노드 차수 ≥ 3)
    const seen = new Set();
    for (const L of RAILS) for (const n of L.nodes) {
      if (seen.has(n) || n.nb.size < 3) continue; seen.add(n);
      if (!okAt(n.x, n.y) || all.some(q => Math.hypot(q.x - n.x, q.y - n.y) < 6000)) continue;
      add(n.x, n.y, 'jct').node = n;
    }
    // ② 구간 채우기: 정차역 사이 간격이 22 km 를 넘으면 약 15 km 마다, 목표 지점 ±4.5 km 안에서 가장 좋은 자리
    const score = (x, y) => { const m = place(x, y); let v = 0; if (m && m.landmark && m.landmark !== 'none') v += 3; if (m && m.coast) v += 0.6; const e = rawE(x, y); if (e > 0.55) v -= (e - 0.55) * 6; const r0 = regionAt(x, y), r1 = regionAt(x + 6000, y), r2 = regionAt(x, y + 6000); if (r0 !== r1 || r0 !== r2) v += 0.8; return v; };
    for (const L of RAILS) {
      const ss = L.at.slice(); for (const w of way) { const q = nearestOn(L, w.x, w.y); if (q.d < 350) ss.push(q.s); } ss.sort((a, b) => a - b);
      for (let k = 1; k < ss.length; k++) {
        const g = ss[k] - ss[k - 1]; if (g < 22000) continue;
        const n = Math.round(g / 15000) - 1; if (n < 1) continue;
        for (let j = 1; j <= n; j++) {
          const tgt = ss[k - 1] + g * j / (n + 1); let best = null;
          for (let s = tgt - 4500; s <= tgt + 4500; s += 750) {
            const p = pointAt(L, s); if (!okAt(p.x, p.y) || all.some(q => Math.hypot(q.x - p.x, q.y - p.y) < NEAR)) continue;
            const v = score(p.x, p.y) - Math.abs(s - tgt) / 9000; if (!best || v > best.v) best = { v, p };
          }
          if (best) add(best.p.x, best.p.y, best.v >= 2 ? 'town' : 'way');
        }
      }
    }
    WAY_OK = okAt; return way;
  }
  function railBox(L) { if (!L._bb) { let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; for (const p of L.pts) { a = Math.min(a, p[0]); b = Math.min(b, p[1]); c = Math.max(c, p[0]); d = Math.max(d, p[1]); } L._bb = [a - 600, b - 600, c + 600, d + 600]; } return L._bb; }
  // 고른 중간역을 새 선형 위에 올리고 노선에 넣는다
  function addWaystops(way) {
    const box = railBox, okAt = WAY_OK;
    for (const w of way) { w.sec0 = sectorIdx(w.sx0, w.sy0); if (w.kind === 'jct') continue; let b = null; for (const M of RAILS) { const q = box(M); if (w.x < q[0] - 3000 || w.x > q[2] + 3000 || w.y < q[1] - 3000 || w.y > q[3] + 3000) continue; const n = nearestOn(M, w.x, w.y); if (!b || n.d < b.n.d) b = { M, n }; } if (b && b.n.d > 1) { const p = pointAt(b.M, b.n.s); w.x = Math.round(p.x); w.y = Math.round(p.y); } }
    // 굽은 곳에 걸린 중간역은 같은 선로 위 ±1.8 km 안의 가장 곧은 자리로 옮긴다 (id · 이름은 그대로)
    for (const w of way) { if (w.kind === 'jct') continue; const L = RAILS.find(M => { const b = box(M); return w.x > b[0] && w.x < b[2] && w.y > b[1] && w.y < b[3] && nearestOn(M, w.x, w.y).d < 350; }); if (!L) continue; const s0 = nearestOn(L, w.x, w.y).s; let best = null;
      for (let k = 0; k <= 12; k++) for (const sg of k ? [1, -1] : [1]) { const s = s0 + sg * k * 150, p = pointAt(L, s); if (s < 2500 || s > L.len - 2500 || (k && !okAt(p.x, p.y))) continue; let bend = 0; const p0 = pointAt(L, s - 950), p1 = pointAt(L, s + 950), l = Math.hypot(p1.x - p0.x, p1.y - p0.y) || 1; for (let q = -900; q <= 900; q += 150) { const r = pointAt(L, s + q); bend = Math.max(bend, Math.abs((r.x - p0.x) * (p1.y - p0.y) - (r.y - p0.y) * (p1.x - p0.x)) / l); } const v = Math.max(0, bend - 12) + k * 1.5 + (sectorIdx(p.x, p.y) !== w.sec0 ? 8 : 0); /* 이름의 영토를 되도록 벗어나지 않게 */ if (!best || v < best.v) best = { v, p }; }
      if (best) { w.x = Math.round(best.p.x); w.y = Math.round(best.p.y); } }
    // 각 중간역을 그 위를 지나는 모든 노선에 정차역으로 넣는다 (at 순서 유지)
    for (const L of RAILS) {
      const bb = box(L), add = [];
      for (const w of way) { if (w.x < bb[0] || w.x > bb[2] || w.y < bb[1] || w.y > bb[3]) continue; const n = nearestOn(L, w.x, w.y); if (n.d < 350 && n.s > 1500 && n.s < L.len - 1500 && !L.at.some(a => Math.abs(a - n.s) < 4000)) add.push({ st: { id: w.id, name: w.name, x: w.x, y: w.y, way: true }, s: n.s }); }
      if (!add.length) continue;
      const list = L.stops.map((st, k) => ({ st, s: L.at[k] })).concat(add).sort((a, b) => a.s - b.s);
      L.stops = list.map(q => q.st); L.at = list.map(q => q.s);
    }
    WAYSTOPS = way;
  }
  // 경로 위 거리 s 의 점과 방향
  function pointAt(line, s) {
    const P = line.pts, n = P.length; s = Math.max(0, Math.min(line.len, s)); if (n < 2) return { x: P[0][0], y: P[0][1], a: 0 };
    let C = line._cum; if (!C || line._cumP !== P) { C = new Float64Array(n); for (let k = 1; k < n; k++) C[k] = C[k - 1] + Math.hypot(P[k][0] - P[k - 1][0], P[k][1] - P[k - 1][1]); line._cum = C; line._cumP = P; } // 누적 거리 → 이진 탐색
    let lo = 1, hi = n - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (C[m] >= s) hi = m; else lo = m + 1; }
    const a = P[lo - 1], b = P[lo], L = C[lo] - C[lo - 1], t = L ? Math.min(1, (s - C[lo - 1]) / L) : 0;
    return { x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t, a: Math.atan2(b[1] - a[1], b[0] - a[0]) };
  }
  function nearestOn(line, x, y) { // 경로에서 가장 가까운 점까지 거리와 그 경로 위치
    const P = line.pts, n = P.length; let best = Infinity, bs = 0, B = line._blk;
    if (!B || line._blkP !== P || B.n !== n) { B = { n, l: [] }; let acc = 0; for (let k = 1; k < n; k += 16) { const e = Math.min(n - 1, k + 15), q = { k, e, acc, x0: 1e9, y0: 1e9, x1: -1e9, y1: -1e9 }; for (let m = k - 1; m <= e; m++) { const a = P[m]; if (a[0] < q.x0) q.x0 = a[0]; if (a[0] > q.x1) q.x1 = a[0]; if (a[1] < q.y0) q.y0 = a[1]; if (a[1] > q.y1) q.y1 = a[1]; if (m >= k) acc += Math.sqrt((a[0] - P[m - 1][0]) ** 2 + (a[1] - P[m - 1][1]) ** 2); } B.l.push(q); } line._blk = B; line._blkP = P; } // 16 마디씩 묶은 상자: 지금까지 찾은 거리보다 먼 묶음은 건너뛴다
    for (const q of B.l) {
      const ox = x < q.x0 ? q.x0 - x : x > q.x1 ? x - q.x1 : 0, oy = y < q.y0 ? q.y0 - y : y > q.y1 ? y - q.y1 : 0; if (ox * ox + oy * oy > best * best) continue;
      let acc = q.acc;
      for (let k = q.k; k <= q.e; k++) {
        const ax = P[k - 1][0], ay = P[k - 1][1], dx = P[k][0] - ax, dy = P[k][1] - ay, L2 = dx * dx + dy * dy, L = Math.sqrt(L2);
        const t = L2 ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / L2)) : 0, d = Math.hypot(x - ax - dx * t, y - ay - dy * t);
        if (d < best) { best = d; bs = acc + L * t; } acc += L;
      }
    }
    return { d: best, s: bs };
  }
  return {
    PR, PN, R, N, E, elev, rawE, water, depth, zoneOf, ZONES, REGIONS, RG, regionAt, CONT_NAME, contAt, CITIES, CT, SITES, STOP_PT, gridPath,
    get RAILS() { buildNet(); return RAILS; }, get TRACKS() { buildNet(); return TRACKS; }, get WAYSTOPS() { buildNet(); return WAYSTOPS; }, get SEAWAYS() { buildNet(); return SEAWAYS; }, pointAt, nearestOn, polyLen, an, fbm, ah, FORCE,
  };
})();
if (typeof module !== 'undefined') module.exports = { ATLAS };
