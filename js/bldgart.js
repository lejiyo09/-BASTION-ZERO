'use strict';
// ============================================================
// 건물 그림 — 바깥 외관(12종 × 변형), 실내 바닥 · 벽(층마다 한 번 굽기), 가구 · 보관함 · 함정 · 어둠
// 외관과 실내는 같은 색 체계를 써서 들어갔을 때 같은 건물로 느껴지게 한다.
// ============================================================
// 건물 색 체계: roof(지붕) · wall(외벽) · trim(창틀 · 장식) · in(실내 벽)
const BPAL = {
  house:     [{ roof: ['#7a3a2a', '#5a2a1e'], wall: '#c9b48c', trim: '#f2e8d2', in: '#b8a07a' }, { roof: ['#3e4a5a', '#2c3440'], wall: '#d8cfb8', trim: '#ffffff', in: '#c4b898' }, { roof: ['#5a6a3a', '#3e4a28'], wall: '#b89a78', trim: '#efe0c4', in: '#a88c6a' }, { roof: ['#6a4a3a', '#4a3226'], wall: '#9a8a78', trim: '#e8e0d0', in: '#8c7c6a' }],
  apartment: [{ roof: ['#5c6064', '#44484c'], wall: '#9a9690', trim: '#d8d4cc', in: '#a29e96' }, { roof: ['#6a6058', '#4c443e'], wall: '#b0a090', trim: '#e8dccc', in: '#a89888' }],
  factory:   [{ roof: ['#5e666c', '#454c52'], wall: '#7a6a58', trim: '#c8a040', in: '#6a5c4c' }, { roof: ['#6a5a4a', '#4a3e32'], wall: '#6a6460', trim: '#d0802a', in: '#5c5650' }],
  armory:    [{ roof: ['#4e5838', '#384028'], wall: '#5e624a', trim: '#c8b060', in: '#545844' }, { roof: ['#5a5a48', '#40402e'], wall: '#6a6650', trim: '#d0b850', in: '#5c5a46' }],
  lab:       [{ roof: ['#c8ccd0', '#a8aeb4'], wall: '#dfe3e6', trim: '#3a8ad0', in: '#d0d6da' }, { roof: ['#b8c4c8', '#98a6ac'], wall: '#d4dcde', trim: '#30b0a0', in: '#c6d0d2' }],
  hospital:  [{ roof: ['#d0ccc4', '#b0aca4'], wall: '#e6e2d8', trim: '#d03a3a', in: '#dcd8ce' }],
  bunker:    [{ roof: ['#6a6a5e', '#4a4a40'], wall: '#5a5a50', trim: '#c8a040', in: '#4e4e46' }],
  garage:    [{ roof: ['#7a5a3a', '#5a4028'], wall: '#8a7a68', trim: '#e0b040', in: '#7a6c5c' }, { roof: ['#4a5a6a', '#34404c'], wall: '#7a7a78', trim: '#e06a2a', in: '#6c6c6a' }],
  comms:     [{ roof: ['#6a7076', '#4e5458'], wall: '#8a9094', trim: '#e04a3a', in: '#7a8084' }],
  shop:      [{ roof: ['#6a6460', '#4c4844'], wall: '#b8a890', trim: '#2a8a5a', in: '#ac9c84' }, { roof: ['#5a5e66', '#40444a'], wall: '#c0b098', trim: '#c83a3a', in: '#b0a088' }, { roof: ['#6a5a50', '#4a3e36'], wall: '#a8a090', trim: '#2a6ac8', in: '#9c9484' }],
  power:     [{ roof: ['#5a6066', '#40464c'], wall: '#7a7470', trim: '#e0c040', in: '#6a6460' }],
  parking:   [{ roof: ['#6a6a68', '#4e4e4c'], wall: '#7a7874', trim: '#e0d040', in: '#5a5a58' }],
};
const BSIGN = { shop: ['잡화점', '약국', '편의점'], hospital: ['병원'], lab: ['연구동'], armory: ['군수 보급'], comms: ['통신국'], garage: ['정비'], power: ['발전'], parking: ['P'], apartment: ['아파트'], factory: ['제작소'] };
const BX_SC = 1.25, BX_TOP = 86, BX_SIDE = 18; // 외관 스프라이트 배율 · 지붕 위 여백 · 옆 여백
function bxCanvas(w, h, fn) { const c = document.createElement('canvas'); c.width = Math.ceil(w * BX_SC); c.height = Math.ceil(h * BX_SC); const g = c.getContext('2d'); g.scale(BX_SC, BX_SC); g.lineJoin = 'round'; g.lineCap = 'round'; fn(g, w, h); c.w = w; c.h = h; return c; }
// 외관: 발자국(충돌 사각형) 위에 3/4 시점의 지붕 + 앞면 벽(아래쪽)을 그린다
function bldgSprite(b) {
  const gk = secGk(b.sec), key = b.type + ':' + b.v + ':' + gk; SPR.bx = SPR.bx || {};
  if (SPR.bx[key]) return SPR.bx[key];
  const T = BTYPES[b.type], pals = BPAL[b.type], P = pals[b.v % pals.length], rng = mulberry32(b.v * 7919 + b.type.length * 131);
  const W = T.w, H = T.h, FH = T.under ? 26 : b.type === 'apartment' || b.type === 'hospital' ? 62 : b.type === 'factory' || b.type === 'power' ? 58 : 48;
  const cw = W + BX_SIDE * 2, ch = H + BX_TOP + 16;
  const cv = bxCanvas(cw, ch, (g) => {
    g.translate(BX_SIDE, BX_TOP);
    const roofY = -30, roofH = H - FH + 30, fY = H - FH; // 지붕(높이감으로 위로 30 올림) · 앞면 벽 시작
    // 그림자
    g.fillStyle = 'rgba(0,0,0,0.38)'; g.beginPath(); g.roundRect(10, 10, W, H, 8); g.fill();
    if (T.under) return bxUnder(g, b, P, W, H, rng);
    // 앞면 벽
    g.fillStyle = lg(g, 0, fY, 0, H, [[0, bxShade(P.wall, -0.05)], [1, bxShade(P.wall, -0.3)]]); g.fillRect(0, fY, W, FH);
    g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 1; for (let y = fY + 8; y < H; y += 8) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
    // 창문 (앞면)
    const rows = FH > 55 ? 2 : 1, doorW = b.type === 'garage' ? 92 : b.type === 'factory' || b.type === 'power' ? 70 : 36;
    for (let r = 0; r < rows; r++) for (let x = 14; x < W - 30; x += 38) {
      if (Math.abs(x + 11 - W / 2) < doorW / 2 + 16) continue;
      const wy = fY + 8 + r * 26; bxWindow(g, x, wy, 22, 16, P, rng() < 0.25);
    }
    // 문
    bxDoor(g, b.type, W / 2, H, doorW, P);
    // 지붕
    bxRoof(g, b, P, W, roofY, roofH, rng);
    // 간판
    const sg = BSIGN[b.type]; if (sg) { const t = sg[b.v % sg.length]; g.font = `900 ${b.type === 'parking' ? 18 : 12}px "Noto Sans KR",sans-serif`; const tw = g.measureText(t).width + 14; g.fillStyle = bxShade(P.trim, -0.25); g.fillRect(W / 2 - tw / 2, fY - 6, tw, 18); g.fillStyle = '#fff8e8'; g.textAlign = 'center'; g.fillText(t, W / 2, fY + 8); }
    // 외벽 모서리 · 부식
    g.strokeStyle = 'rgba(0,0,0,0.55)'; g.lineWidth = 2; g.strokeRect(0, fY, W, FH);
    for (let k = 0; k < 6; k++) { g.fillStyle = `rgba(40,30,20,${0.1 + rng() * 0.15})`; const x = rng() * W, y = fY + rng() * FH; g.beginPath(); g.ellipse(x, y, 4 + rng() * 10, 3 + rng() * 6, 0, 0, TAU); g.fill(); }
    // 덩굴 · 눈 · 재 (지역감)
    const bio = SECTORS[b.sec].biome;
    bxTerrainOverlay(g, gk, W, H, fY, FH, roofY, rng);
    if (bio === 'forest') { g.strokeStyle = 'rgba(70,110,40,0.75)'; g.lineWidth = 2; for (let k = 0; k < 5; k++) { let x = rng() * W, y = H; g.beginPath(); g.moveTo(x, y); for (let s = 0; s < 6; s++) { x += (rng() - 0.5) * 12; y -= 6 + rng() * 6; g.lineTo(x, y); } g.stroke(); } }
    if (bio === 'snow') { g.fillStyle = 'rgba(235,245,255,0.85)'; g.beginPath(); g.moveTo(-4, roofY + 2); for (let x = 0; x <= W + 8; x += 12) g.lineTo(x - 4, roofY + 4 + Math.sin(x * 0.3) * 3 + rng() * 3); g.lineTo(W + 4, roofY + 14); g.lineTo(-4, roofY + 14); g.fill(); }
  });
  cv.fh = FH;
  SPR.bx[key] = cv;
  return cv;
}
function bxShade(hex, k) {
  const h = hex.replace('#', ''), n = [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16));
  const m = n.map(v => Math.round(k >= 0 ? v + (255 - v) * k : v * (1 + k)));
  return '#' + m.map(v => clamp(v, 0, 255).toString(16).padStart(2, '0')).join('');
}
function bxWindow(g, x, y, w, h, P, broken) {
  g.fillStyle = bxShade(P.trim, -0.1); g.fillRect(x - 2, y - 2, w + 4, h + 4);
  g.fillStyle = broken ? '#1a1612' : lg(g, x, y, x + w, y + h, [[0, '#4a6a80'], [0.5, '#22323e'], [1, '#14202a']]); g.fillRect(x, y, w, h);
  if (broken) { g.strokeStyle = 'rgba(200,220,235,0.6)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y); g.lineTo(x + w * 0.4, y + h * 0.6); g.lineTo(x + w * 0.2, y + h); g.moveTo(x + w, y + 2); g.lineTo(x + w * 0.55, y + h * 0.5); g.stroke(); }
  else { g.fillStyle = 'rgba(255,255,255,0.18)'; g.beginPath(); g.moveTo(x + 2, y + h - 2); g.lineTo(x + w * 0.5, y + 2); g.lineTo(x + w * 0.7, y + 2); g.lineTo(x + 6, y + h - 2); g.fill(); g.strokeStyle = bxShade(P.trim, -0.2); g.lineWidth = 1.2; g.beginPath(); g.moveTo(x + w / 2, y); g.lineTo(x + w / 2, y + h); g.stroke(); }
}
function bxDoor(g, type, cx, H, w, P) {
  const h = type === 'garage' || type === 'factory' || type === 'power' ? 40 : 32, x = cx - w / 2, y = H - h;
  g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(x - 4, y - 4, w + 8, h + 4);
  if (type === 'garage' || type === 'factory' || type === 'power') { // 셔터
    g.fillStyle = lg(g, 0, y, 0, H, [[0, '#7a7a74'], [1, '#4a4a46']]); g.fillRect(x, y, w, h);
    g.strokeStyle = 'rgba(0,0,0,0.45)'; g.lineWidth = 1; for (let yy = y + 4; yy < H; yy += 4) { g.beginPath(); g.moveTo(x, yy); g.lineTo(x + w, yy); g.stroke(); }
    g.fillStyle = '#0c0a08'; g.fillRect(x + 4, H - 10, w - 8, 10); // 반쯤 열린 틈
    g.fillStyle = '#e0c040'; for (let k = 0; k < w; k += 12) g.fillRect(x + k, y - 4, 6, 3);
  } else {
    g.fillStyle = lg(g, 0, y, 0, H, [[0, bxShade(P.trim, -0.45)], [1, bxShade(P.trim, -0.65)]]); g.fillRect(x, y, w, h);
    g.fillStyle = '#0c0806'; g.fillRect(x + w / 2 - 1, y, 2, h); // 양문
    g.fillStyle = '#d8b060'; g.fillRect(x + w / 2 - 5, y + h / 2, 2, 5); g.fillRect(x + w / 2 + 3, y + h / 2, 2, 5);
    g.fillStyle = 'rgba(255,220,150,0.25)'; g.fillRect(x + 3, y + 3, w / 2 - 6, 10);
  }
  // 발판
  g.fillStyle = 'rgba(60,50,40,0.9)'; g.fillRect(cx - w / 2 - 6, H, w + 12, 8);
}
function bxRoof(g, b, P, W, y0, h, rng) {
  const t = b.type;
  const edge = (fill) => { g.fillStyle = fill; g.beginPath(); g.roundRect(-4, y0, W + 8, h, 4); g.fill(); g.strokeStyle = 'rgba(0,0,0,0.6)'; g.lineWidth = 2; g.stroke(); };
  if (t === 'house') { // 박공 지붕: 가운데 용마루, 양쪽 기와
    edge(P.roof[1]);
    const mid = y0 + h * 0.48;
    g.fillStyle = lg(g, 0, y0, 0, mid, [[0, bxShade(P.roof[0], 0.15)], [1, P.roof[0]]]); g.fillRect(-4, y0, W + 8, mid - y0);
    g.fillStyle = lg(g, 0, mid, 0, y0 + h, [[0, P.roof[1]], [1, bxShade(P.roof[1], -0.25)]]); g.fillRect(-4, mid, W + 8, y0 + h - mid);
    g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = 1;
    for (let y = y0 + 6; y < y0 + h - 2; y += 7) { const off = ((y / 7) | 0) % 2 ? 6 : 0; g.beginPath(); g.moveTo(-4, y); g.lineTo(W + 4, y); g.stroke(); for (let x = -4 + off; x < W + 4; x += 12) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 7); g.stroke(); } }
    g.fillStyle = bxShade(P.roof[0], -0.35); g.fillRect(-4, mid - 3, W + 8, 6);
    // 굴뚝 · 손상
    const cx = W * (0.2 + rng() * 0.6); g.fillStyle = '#6a5a50'; g.fillRect(cx, y0 + 6, 16, 22); g.fillStyle = '#2a2420'; g.fillRect(cx + 3, y0 + 8, 10, 6);
    if (rng() < 0.6) { const hx = W * (0.15 + rng() * 0.7), hy = y0 + h * (0.55 + rng() * 0.3); g.fillStyle = '#1a1410'; g.beginPath(); g.ellipse(hx, hy, 14, 8, 0.3, 0, TAU); g.fill(); g.strokeStyle = '#4a3a2a'; g.lineWidth = 2; for (let k = 0; k < 4; k++) { g.beginPath(); g.moveTo(hx - 12 + k * 7, hy - 8); g.lineTo(hx - 10 + k * 7, hy + 8); g.stroke(); } }
    return;
  }
  if (t === 'factory' || t === 'garage') { // 골함석 + 채광창
    edge(P.roof[0]);
    g.save(); g.beginPath(); g.roundRect(-4, y0, W + 8, h, 4); g.clip();
    for (let x = -4; x < W + 4; x += 6) { g.fillStyle = x % 12 ? bxShade(P.roof[0], 0.08) : bxShade(P.roof[1], -0.05); g.fillRect(x, y0, 3, h); }
    for (let k = 0; k < 3; k++) { const sx = W * (0.15 + k * 0.3), sy = y0 + h * 0.2; g.fillStyle = 'rgba(160,200,220,0.55)'; g.fillRect(sx, sy, W * 0.12, h * 0.6); g.strokeStyle = 'rgba(0,0,0,0.5)'; g.strokeRect(sx, sy, W * 0.12, h * 0.6); }
    for (let k = 0; k < 7; k++) { g.fillStyle = `rgba(120,60,20,${0.15 + rng() * 0.2})`; g.beginPath(); g.ellipse(rng() * W, y0 + rng() * h, 10 + rng() * 20, 6 + rng() * 10, rng() * 3, 0, TAU); g.fill(); }
    g.restore();
    if (t === 'factory') { for (let k = 0; k < 2; k++) { const cx = W * (0.75 + k * 0.12); g.fillStyle = lg(g, cx - 12, 0, cx + 12, 0, [[0, '#5a4a40'], [0.5, '#8a7a6a'], [1, '#4a3a30']]); g.fillRect(cx - 10, y0 - 46, 20, 60); g.fillStyle = '#1a1210'; g.beginPath(); g.ellipse(cx, y0 - 46, 10, 4, 0, 0, TAU); g.fill(); g.fillStyle = '#c8a040'; g.fillRect(cx - 10, y0 - 30, 20, 4); } }
    return;
  }
  if (t === 'power') {
    edge(P.roof[0]);
    g.fillStyle = bxShade(P.roof[0], 0.08); g.fillRect(6, y0 + 6, W * 0.55, h - 12);
    // 냉각탑
    const cx = W * 0.8, cy = y0 + h * 0.45, r = Math.min(70, h * 0.45);
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.ellipse(cx + 8, cy + 10, r, r * 0.9, 0, 0, TAU); g.fill();
    g.fillStyle = rg(g, cx - r * 0.3, cy - r * 0.3, 4, r, [[0, '#b8b4ac'], [1, '#6a6660']]); g.beginPath(); g.arc(cx, cy, r, 0, TAU); g.fill();
    g.fillStyle = '#1a1816'; g.beginPath(); g.arc(cx, cy, r * 0.62, 0, TAU); g.fill();
    g.fillStyle = 'rgba(220,220,210,0.25)'; g.beginPath(); g.arc(cx - 6, cy - 8, r * 0.5, 0, TAU); g.fill();
    // 변압기
    for (let k = 0; k < 3; k++) { const x = 16 + k * 40, y = y0 + h - 40; g.fillStyle = '#4a5058'; g.fillRect(x, y, 28, 26); g.fillStyle = '#e0c040'; g.fillRect(x, y, 28, 4); g.strokeStyle = '#1a1a1a'; g.strokeRect(x, y, 28, 26); for (let j = 0; j < 3; j++) { g.fillStyle = '#c8c0b0'; g.beginPath(); g.arc(x + 6 + j * 8, y + 10, 2.5, 0, TAU); g.fill(); } }
    return;
  }
  if (t === 'lab' || t === 'hospital' || t === 'apartment' || t === 'shop' || t === 'armory' || t === 'comms') { // 평지붕 + 난간 + 설비
    edge(P.roof[1]);
    g.fillStyle = lg(g, 0, y0, 0, y0 + h, [[0, bxShade(P.roof[0], 0.06)], [1, P.roof[0]]]); g.fillRect(4, y0 + 6, W - 8, h - 12);
    g.strokeStyle = 'rgba(0,0,0,0.12)'; g.lineWidth = 1; for (let x = 4; x < W - 4; x += 24) { g.beginPath(); g.moveTo(x, y0 + 6); g.lineTo(x, y0 + h - 6); g.stroke(); }
    for (let k = 0; k < 5; k++) { g.fillStyle = `rgba(0,0,0,${0.05 + rng() * 0.08})`; g.beginPath(); g.ellipse(10 + rng() * (W - 20), y0 + 10 + rng() * (h - 20), 6 + rng() * 18, 4 + rng() * 10, 0, 0, TAU); g.fill(); }
    if (t === 'hospital') { // 헬리패드
      const cx = W * 0.32, cy = y0 + h * 0.5, r = Math.min(52, h * 0.38); g.fillStyle = '#5a5a5e'; g.beginPath(); g.arc(cx, cy, r, 0, TAU); g.fill(); g.strokeStyle = '#f0e8d8'; g.lineWidth = 3; g.beginPath(); g.arc(cx, cy, r - 6, 0, TAU); g.stroke();
      g.fillStyle = '#d03a3a'; g.fillRect(cx - 6, cy - r * 0.5, 12, r); g.fillRect(cx - r * 0.5, cy - 6, r, 12);
    }
    if (t === 'comms') { // 안테나 · 접시
      const cx = W * 0.7, cy = y0 + h * 0.45; g.strokeStyle = '#2a2a2a'; g.lineWidth = 2; g.beginPath(); g.moveTo(cx - 18, cy + 18); g.lineTo(cx, cy - 70); g.lineTo(cx + 18, cy + 18); g.moveTo(cx - 12, cy); g.lineTo(cx + 12, cy); g.moveTo(cx - 6, cy - 30); g.lineTo(cx + 6, cy - 30); g.stroke();
      g.fillStyle = '#e04a3a'; g.beginPath(); g.arc(cx, cy - 72, 3.5, 0, TAU); g.fill();
      const dx = W * 0.28, dy = y0 + h * 0.5; g.fillStyle = rg(g, dx - 8, dy - 8, 2, 30, [[0, '#f0f0ec'], [1, '#9a9a96']]); g.beginPath(); g.ellipse(dx, dy, 30, 24, -0.4, 0, TAU); g.fill(); g.strokeStyle = '#4a4a48'; g.lineWidth = 2; g.stroke(); g.beginPath(); g.moveTo(dx, dy); g.lineTo(dx + 14, dy - 12); g.stroke();
    }
    if (t === 'armory') { // 모래주머니 · 별 표식
      g.fillStyle = bxShade(P.trim, -0.1); g.save(); g.translate(W * 0.5, y0 + h * 0.5); g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 9 : 22; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.fill(); g.restore();
      for (let k = 0; k < 8; k++) { g.fillStyle = k % 2 ? '#8a7a58' : '#7a6a4a'; g.beginPath(); g.ellipse(12 + k * 14, y0 + 12, 8, 5, 0, 0, TAU); g.fill(); }
    }
    // 공조기 · 물탱크 · 환기구
    const nU = t === 'apartment' ? 4 : 2;
    for (let k = 0; k < nU; k++) { const x = 14 + rng() * (W - 60), y = y0 + 12 + rng() * (h - 44); if (t === 'hospital' && Math.abs(x - W * 0.32) < 70) continue; if (t === 'comms' && x > W * 0.55) continue;
      g.fillStyle = '#8a8e92'; g.fillRect(x, y, 30, 22); g.strokeStyle = '#2a2c2e'; g.lineWidth = 1.2; g.strokeRect(x, y, 30, 22); g.fillStyle = '#3a3c3e'; g.beginPath(); g.arc(x + 15, y + 11, 8, 0, TAU); g.fill(); g.strokeStyle = '#6a6e72'; g.beginPath(); g.moveTo(x + 9, y + 11); g.lineTo(x + 21, y + 11); g.moveTo(x + 15, y + 5); g.lineTo(x + 15, y + 17); g.stroke(); }
    if (t === 'apartment') { const x = W - 70, y = y0 + 14; g.fillStyle = '#6a8aa0'; g.beginPath(); g.ellipse(x + 20, y + 16, 20, 16, 0, 0, TAU); g.fill(); g.strokeStyle = '#2a3a46'; g.lineWidth = 2; g.stroke(); g.fillStyle = '#4a4440'; g.fillRect(16, y0 + h - 40, 34, 28); g.fillStyle = '#2a2420'; g.fillRect(20, y0 + h - 36, 26, 20); }
    if (t === 'shop') { // 차양
      const aw = W * 0.7, ax = (W - aw) / 2, ay = y0 + h - 4;
      for (let k = 0; k < aw; k += 16) { g.fillStyle = (k / 16 | 0) % 2 ? P.trim : '#f0e8d8'; g.beginPath(); g.moveTo(ax + k, ay); g.lineTo(ax + k + 16, ay); g.lineTo(ax + k + 16, ay + 14); g.quadraticCurveTo(ax + k + 8, ay + 20, ax + k, ay + 14); g.closePath(); g.fill(); }
    }
    if (t === 'lab') { g.fillStyle = P.trim; g.fillRect(-4, y0 + h - 10, W + 8, 5); for (let k = 0; k < 3; k++) { const x = W * (0.55 + k * 0.13), y = y0 + 16; g.fillStyle = '#9aa4aa'; g.beginPath(); g.arc(x, y + 12, 11, 0, TAU); g.fill(); g.fillStyle = '#4a5054'; g.beginPath(); g.arc(x, y + 12, 6, 0, TAU); g.fill(); } }
    return;
  }
  edge(P.roof[0]);
}
// 지하 시설의 지상 부분: 벙커 해치 / 주차장 진입로
function bxUnder(g, b, P, W, H, rng) {
  if (b.type === 'bunker') {
    // 흙 둔덕 + 콘크리트 입구
    g.fillStyle = rg(g, W / 2, H * 0.45, 10, W * 0.62, [[0, '#6a6658'], [0.7, '#4a4840'], [1, 'rgba(60,56,48,0)']]); g.beginPath(); g.ellipse(W / 2, H * 0.5, W * 0.62, H * 0.6, 0, 0, TAU); g.fill();
    g.fillStyle = lg(g, 0, H * 0.2, 0, H, [[0, '#7a7a70'], [1, '#4a4a44']]); g.beginPath(); g.roundRect(W * 0.18, H * 0.25, W * 0.64, H * 0.75, 10); g.fill(); g.strokeStyle = '#1a1a16'; g.lineWidth = 2; g.stroke();
    g.fillStyle = '#2a2a26'; g.fillRect(W * 0.3, H * 0.55, W * 0.4, H * 0.45);
    g.fillStyle = lg(g, 0, H * 0.55, 0, H, [[0, '#5a5e5a'], [1, '#3a3e3a']]); g.fillRect(W * 0.32, H * 0.58, W * 0.36, H * 0.42);
    for (let k = 0; k < 5; k++) rivet(g, W * 0.35 + k * W * 0.075, H * 0.62);
    g.fillStyle = '#e0c040'; for (let k = 0; k < 6; k++) { g.save(); g.translate(W * 0.2 + k * W * 0.11, H * 0.3); g.rotate(-0.6); g.fillRect(-3, -6, 6, 12); g.restore(); }
    g.fillStyle = '#6a8a6a'; g.beginPath(); g.arc(W * 0.75, H * 0.32, 6, 0, TAU); g.fill(); g.fillStyle = 'rgba(140,255,140,0.6)'; g.beginPath(); g.arc(W * 0.75, H * 0.32, 3, 0, TAU); g.fill();
    for (let k = 0; k < 10; k++) { g.fillStyle = k % 2 ? '#8a7a58' : '#7a6a4a'; g.beginPath(); g.ellipse(W * 0.08 + k * W * 0.09, H * 0.12 + Math.sin(k) * 4, 9, 5, 0, 0, TAU); g.fill(); }
    return;
  }
  // 주차장: 경사로가 땅속으로
  g.fillStyle = lg(g, 0, 0, 0, H, [[0, '#4a4a48'], [1, '#2a2a28']]); g.beginPath(); g.roundRect(0, 0, W, H, 6); g.fill();
  g.fillStyle = lg(g, 0, H * 0.15, 0, H, [[0, '#0c0c0b'], [0.6, '#2a2a28'], [1, '#4a4a46']]); g.fillRect(W * 0.18, H * 0.12, W * 0.64, H * 0.88);
  g.strokeStyle = '#e0d040'; g.lineWidth = 3; g.setLineDash([12, 10]); g.beginPath(); g.moveTo(W / 2, H * 0.2); g.lineTo(W / 2, H); g.stroke(); g.setLineDash([]);
  g.fillStyle = '#6a6a66'; g.fillRect(W * 0.12, 0, W * 0.06, H); g.fillRect(W * 0.82, 0, W * 0.06, H);
  g.fillStyle = '#2a5ab0'; g.fillRect(W * 0.02, H * 0.05, 30, 30); g.fillStyle = '#fff'; g.font = '900 22px sans-serif'; g.textAlign = 'center'; g.fillText('P', W * 0.02 + 15, H * 0.05 + 23);
  g.save(); g.translate(W * 0.3, H * 0.08); g.rotate(-0.15); for (let k = 0; k < 6; k++) { g.fillStyle = k % 2 ? '#f0f0f0' : '#d03a3a'; g.fillRect(k * 14, 0, 14, 6); } g.restore();
}

// ---------- 바깥 세계에 건물 그리기 (유닛 위 — 지붕이 뒤쪽 유닛을 가린다) ----------
function drawBuildings(c, v) {
  const P = S.player;
  for (const b of G.bldgs || []) {
    if (b.x + b.w < v.x0 - 60 || b.x - b.w > v.x1 + 60 || b.y + b.h < v.y0 - 60 || b.y - b.h - 80 > v.y1) continue;
    const s = bldgSprite(b);
    // 플레이어가 지붕 뒤에 있으면 반투명
    const behind = P.x > b.x - b.w / 2 && P.x < b.x + b.w / 2 && P.y < b.y + b.h / 2 - (s.fh || 40) && P.y > b.y - b.h / 2 - 70;
    if (behind) c.globalAlpha = 0.45;
    c.drawImage(s, b.x - b.w / 2 - BX_SIDE, b.y - b.h / 2 - BX_TOP, s.w, s.h);
    c.globalAlpha = 1;
    // 탐색 상태 표시
    const st = S.bld && S.bld[b.id];
    if (st && d2(P.x, P.y, b.x, b.y) < 900 * 900) {
      const ex = bldExplored(b); if (ex) { const done = ex.got >= ex.tot; c.font = 'bold 11px "Noto Sans KR",sans-serif'; c.textAlign = 'center'; c.lineWidth = 3; c.strokeStyle = 'rgba(0,0,0,0.8)'; const t = done ? '수색 완료' : `수색 ${ex.got}/${ex.tot}`; c.strokeText(t, b.door.x, b.door.y + 30); c.fillStyle = done ? '#8fe08a' : '#ffd36a'; c.fillText(t, b.door.x, b.door.y + 30); }
    }
  }
}
// 지도용 건물 표시 (지도 지형층에 한 번 굽는다)
const BMAP_COL = { house: '#b08a60', apartment: '#a0a0a0', factory: '#a07850', armory: '#8a9a5a', lab: '#d0e0f0', hospital: '#f0d0d0', bunker: '#7a7a60', garage: '#b09060', comms: '#c0c8d0', shop: '#c0a880', power: '#d0c060', parking: '#8090a0' };
function drawBuildingsOnMap(g, sc) {
  for (const b of G.bldgs || []) { g.fillStyle = BMAP_COL[b.type] || '#aaa'; g.fillRect((b.x - b.w / 2) * sc, (b.y - b.h / 2) * sc, Math.max(2, b.w * sc), Math.max(2, b.h * sc)); }
}

// ---------- 실내: 바닥 · 벽 굽기 ----------
const IB_SC = 1.5;
const FLOOR_COL = { wood: ['#7a5a3a', '#6a4a2e', '#8a6a46'], carpet: ['#5a4050', '#4c3646', '#664a5c'], tile: ['#c8c4b8', '#b0aca0', '#8a8678'], concrete: ['#5e5c58', '#54524e', '#68665f'], grate: ['#4a4e52', '#3a3e42', '#2a2c2e'],
  metal: ['#5a6064', '#4e5458', '#6a7074'], lab: ['#d8dde0', '#c8cfd3', '#a8b0b4'], asphalt: ['#3a3a3a', '#323232', '#444'] };
function ibFloorCanvas(F) {
  const ib = G.ib; ib.fc = ib.fc || {};
  if (ib.fc[F.f]) return ib.fc[F.f];
  const P = BPAL[ib.b.type][ib.b.v % BPAL[ib.b.type].length], C = IB_CELL, W = F.W * C, H = F.H * C, rng = mulberry32(F.f * 977 + ib.b.id.length * 31);
  const cv = document.createElement('canvas'); cv.width = Math.ceil(W * IB_SC); cv.height = Math.ceil(H * IB_SC);
  const g = cv.getContext('2d'); g.scale(IB_SC, IB_SC); g.lineCap = 'round';
  g.fillStyle = '#0a0806'; g.fillRect(0, 0, W, H);
  // 방 바닥
  for (const r of F.rooms) {
    const R = ROOMS[r.role] || ROOMS.storage, fc = FLOOR_COL[R.floor] || FLOOR_COL.concrete, x0 = r.x * C, y0 = r.y * C, w = r.w * C, h = r.h * C;
    g.save(); g.beginPath(); g.rect(x0, y0, w, h); g.clip();
    g.fillStyle = fc[0]; g.fillRect(x0, y0, w, h);
    switch (R.floor) {
      case 'wood': for (let y = y0; y < y0 + h; y += 12) { let x = x0 - rng() * 60; while (x < x0 + w) { const L = 50 + rng() * 70; g.fillStyle = rng() < 0.5 ? fc[1] : fc[2]; g.fillRect(x, y, L - 1, 11); g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(x + L - 1, y, 1, 11); x += L; } g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(x0, y + 11, w, 1); } break;
      case 'carpet': for (let k = 0; k < w * h / 60; k++) { g.fillStyle = rng() < 0.5 ? fc[1] : fc[2]; g.fillRect(x0 + rng() * w, y0 + rng() * h, 2, 2); } g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = 3; g.strokeRect(x0 + 8, y0 + 8, w - 16, h - 16); break;
      case 'tile': case 'lab': { const T = R.floor === 'lab' ? 25 : 20; for (let y = y0; y < y0 + h; y += T) for (let x = x0; x < x0 + w; x += T) { g.fillStyle = (((x - x0) / T + (y - y0) / T) | 0) % 2 && R.floor === 'tile' ? fc[1] : fc[0]; g.fillRect(x, y, T, T); g.strokeStyle = fc[2]; g.lineWidth = 1; g.strokeRect(x + 0.5, y + 0.5, T, T); } break; }
      case 'concrete': case 'asphalt': for (let k = 0; k < w * h / 900; k++) { g.fillStyle = `rgba(0,0,0,${0.05 + rng() * 0.1})`; g.beginPath(); g.ellipse(x0 + rng() * w, y0 + rng() * h, 6 + rng() * 26, 4 + rng() * 14, rng() * 3, 0, TAU); g.fill(); } g.strokeStyle = 'rgba(0,0,0,0.3)'; g.lineWidth = 1; for (let k = 0; k < 3; k++) { let x = x0 + rng() * w, y = y0 + rng() * h; g.beginPath(); g.moveTo(x, y); for (let s = 0; s < 5; s++) { x += (rng() - 0.5) * 50; y += (rng() - 0.5) * 50; g.lineTo(x, y); } g.stroke(); }
        if (R.floor === 'asphalt') { g.strokeStyle = 'rgba(230,220,120,0.55)'; g.lineWidth = 3; for (let x = x0 + 20; x < x0 + w; x += 120) { g.beginPath(); g.moveTo(x, y0 + 10); g.lineTo(x, y0 + 110); g.stroke(); } }
        break;
      case 'grate': for (let y = y0; y < y0 + h; y += 10) for (let x = x0; x < x0 + w; x += 10) { g.fillStyle = fc[2]; g.fillRect(x + 2, y + 2, 6, 6); } g.fillStyle = 'rgba(255,255,255,0.05)'; for (let y = y0; y < y0 + h; y += 10) g.fillRect(x0, y, w, 1); break;
      case 'metal': for (let y = y0; y < y0 + h; y += 14) for (let x = x0 + ((y / 14 | 0) % 2) * 7; x < x0 + w; x += 14) { g.fillStyle = fc[2]; g.save(); g.translate(x, y); g.rotate(0.6); g.fillRect(-3, -1, 6, 2); g.restore(); } g.strokeStyle = 'rgba(0,0,0,0.3)'; for (let x = x0; x < x0 + w; x += 100) { g.beginPath(); g.moveTo(x, y0); g.lineTo(x, y0 + h); g.stroke(); } break;
    }
    // 먼지 · 얼룩 · 잔해 (폐허 느낌)
    for (let k = 0; k < r.w * r.h / 6; k++) { g.fillStyle = `rgba(30,22,14,${0.05 + rng() * 0.14})`; g.beginPath(); g.ellipse(x0 + rng() * w, y0 + rng() * h, 3 + rng() * 16, 2 + rng() * 9, rng() * 3, 0, TAU); g.fill(); }
    for (let k = 0; k < r.w * r.h / 18; k++) { g.fillStyle = rng() < 0.5 ? '#2a241e' : '#8a8070'; g.fillRect(x0 + rng() * w, y0 + rng() * h, 2 + rng() * 4, 2 + rng() * 3); }
    // 벽 아래 그림자
    g.fillStyle = lg(g, 0, y0, 0, y0 + 26, [[0, 'rgba(0,0,0,0.45)'], [1, 'rgba(0,0,0,0)']]); g.fillRect(x0, y0, w, 26);
    g.restore();
  }
  // 문 자리 바닥
  for (let y = 0; y < F.H; y++) for (let x = 0; x < F.W; x++) if (F.g[y * F.W + x] === 2) { g.fillStyle = '#4a4036'; g.fillRect(x * C, y * C, C, C); g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(x * C, y * C, C, 4); }
  // 벽: 윗면 + (아래가 바닥이면) 앞면
  const wallTop = bxShade(P.in, -0.35), wallFace = P.in;
  for (let y = 0; y < F.H; y++) for (let x = 0; x < F.W; x++) {
    const v = F.g[y * F.W + x]; if (v !== 1 && v !== 3 && !(v === 2 && (y === 0 || y === F.H - 1 || x === 0 || x === F.W - 1))) continue;
    const X = x * C, Y = y * C, below = y + 1 < F.H ? F.g[(y + 1) * F.W + x] : 1, faceDown = below === 0 || below === 2;
    if (v === 2) { // 출입문 (지상층 입구)
      g.fillStyle = '#2a201a'; g.fillRect(X, Y, C, C); g.fillStyle = lg(g, 0, Y, 0, Y + C, [[0, '#6a5038'], [1, '#3a2a1c']]); g.fillRect(X + 2, Y + 8, C - 4, C - 10);
      g.fillStyle = '#8fe08a'; g.fillRect(X + 6, Y + 2, C - 12, 4); continue;
    }
    g.fillStyle = wallTop; g.fillRect(X, Y, C, C);
    g.fillStyle = 'rgba(255,255,255,0.06)'; g.fillRect(X, Y, C, 3);
    if (faceDown) { g.fillStyle = lg(g, 0, Y + C - 22, 0, Y + C, [[0, wallFace], [1, bxShade(wallFace, -0.35)]]); g.fillRect(X, Y + C - 22, C, 22); g.fillStyle = 'rgba(0,0,0,0.4)'; g.fillRect(X, Y + C - 3, C, 3); }
    if (v === 3) { // 창문: 벽 안의 유리 + 빛
      g.fillStyle = '#1a2630'; g.fillRect(X + 6, Y + 14, C - 12, 22); g.fillStyle = lg(g, X, Y + 14, X + C, Y + 36, [[0, 'rgba(150,200,230,0.7)'], [1, 'rgba(60,100,130,0.6)']]); g.fillRect(X + 8, Y + 16, C - 16, 18);
      g.strokeStyle = '#d8d0c0'; g.lineWidth = 2; g.strokeRect(X + 6, Y + 14, C - 12, 22);
    }
    // 이음매 · 얼룩
    g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = 1; g.strokeRect(X + 0.5, Y + 0.5, C - 1, C - 1);
    if (rng() < 0.15) { g.fillStyle = 'rgba(30,20,10,0.3)'; g.beginPath(); g.ellipse(X + rng() * C, Y + C - 10, 6, 10, 0, 0, TAU); g.fill(); }
  }
  // 창문 빛 (바닥에 떨어지는 사각형 빛 — 전원과 무관한 햇빛)
  for (let y = 0; y < F.H; y++) for (let x = 0; x < F.W; x++) if (F.g[y * F.W + x] === 3) {
    const X = x * C, Y = y * C, dirY = y === 0 ? 1 : y === F.H - 1 ? -1 : 0, dirX = x === 0 ? 1 : x === F.W - 1 ? -1 : 0;
    g.fillStyle = 'rgba(255,240,200,0.09)'; g.beginPath(); g.moveTo(X + dirX * C + (dirY ? 4 : 0), Y + dirY * C + (dirX ? 4 : 0)); g.lineTo(X + dirX * C * 3 + (dirY ? -10 : 0), Y + dirY * C * 3 + (dirX ? -10 : 0)); g.lineTo(X + dirX * C * 3 + (dirY ? C + 10 : 0), Y + dirY * C * 3 + (dirX ? C + 10 : 0)); g.lineTo(X + dirX * C + (dirY ? C - 4 : 0), Y + dirY * C + (dirX ? C - 4 : 0)); g.closePath(); g.fill();
  }
  // 바닥에 붙은 비충돌 장식 (러그 · 커튼 · 약한 바닥 표시는 동적으로)
  for (const o of F.objs) if (o.kind === 'rug') { const x = o.cx * C, y = o.cy * C, w = o.fw * C, h = o.fh * C; g.fillStyle = bxShade(P.trim, -0.4); g.fillRect(x + 6, y + 6, w - 12, h - 12); g.strokeStyle = bxShade(P.trim, -0.1); g.lineWidth = 3; g.strokeRect(x + 12, y + 12, w - 24, h - 24); g.fillStyle = 'rgba(255,255,255,0.08)'; for (let k = 0; k < 6; k++) g.fillRect(x + 18 + k * (w - 36) / 6, y + 18, 4, h - 36); }
  cv.w = W; cv.h = H;
  ib.fc[F.f] = cv;
  return cv;
}

// ---------- 가구 스프라이트 ----------
function furnSprite(kind, fw, fh, v) {
  const key = kind + fw + 'x' + fh + ':' + (v || 0); SPR.furn = SPR.furn || {};
  if (SPR.furn[key]) return SPR.furn[key];
  const W = fw * IB_CELL, H = fh * IB_CELL, rng = mulberry32(key.length * 131 + (v || 0) * 17 + kind.charCodeAt(0));
  const s = mk(W, H, (g) => {
    const box = (x, y, w, h, top, side, r = 3) => { g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.roundRect(x + 3, y + 4, w, h, r); g.fill(); g.fillStyle = side; g.beginPath(); g.roundRect(x, y + 4, w, h - 4, r); g.fill(); g.fillStyle = top; g.beginPath(); g.roundRect(x, y, w, h - 6, r); g.fill(); g.strokeStyle = 'rgba(0,0,0,0.5)'; g.lineWidth = 1.2; g.beginPath(); g.roundRect(x, y, w, h - 2, r); g.stroke(); };
    const m = 5, x0 = m, y0 = m, w = W - m * 2, h = H - m * 2;
    switch (kind) {
      case 'sofa': box(x0, y0, w, h, '#6a4a5a', '#4a3040', 8); g.fillStyle = '#7a5a6a'; for (let k = 0; k < 3; k++) { g.beginPath(); g.roundRect(x0 + 6 + k * (w - 12) / 3, y0 + 12, (w - 12) / 3 - 3, h - 22, 5); g.fill(); } g.fillStyle = '#4a3040'; g.fillRect(x0, y0, w, 9); break;
      case 'table': box(x0 + 4, y0 + 2, w - 8, h - 4, '#8a6a46', '#5a4028'); g.fillStyle = '#d8d0c0'; g.beginPath(); g.arc(x0 + w * 0.3, y0 + h * 0.45, 5, 0, TAU); g.fill(); g.fillStyle = '#5a7a9a'; g.fillRect(x0 + w * 0.6, y0 + h * 0.3, 10, 7); break;
      case 'shelf': box(x0, y0, w, h, '#5a4030', '#3a281c'); for (let k = 0; k < 7; k++) { g.fillStyle = ['#a04030', '#3a6a9a', '#c8a040', '#4a7a3a', '#8a6a4a'][k % 5]; g.fillRect(x0 + 4 + k * (w - 8) / 7, y0 + 4, (w - 8) / 7 - 2, h - 14); } break;
      case 'tv': box(x0, y0 + 6, w, h - 6, '#3a3030', '#241c1c'); g.fillStyle = '#101418'; g.fillRect(x0 + 10, y0, w - 20, 10); g.fillStyle = 'rgba(120,160,200,0.3)'; g.fillRect(x0 + 12, y0 + 2, w * 0.3, 6); break;
      case 'bed': box(x0, y0, w, h, '#e8e0d0', '#8a6a4a', 5); g.fillStyle = '#f4f0e8'; g.beginPath(); g.roundRect(x0 + 6, y0 + 4, w - 12, 18, 6); g.fill(); g.fillStyle = ['#5a7a9a', '#9a5a5a', '#5a8a6a'][v % 3 || 0]; g.beginPath(); g.roundRect(x0 + 2, y0 + h * 0.45, w - 4, h * 0.5, 4); g.fill(); g.fillStyle = 'rgba(255,255,255,0.15)'; g.fillRect(x0 + 2, y0 + h * 0.45, w - 4, 4); break;
      case 'wardrobe': case 'cabinet': case 'drawers': box(x0, y0, w, h, kind === 'drawers' ? '#9aa4aa' : '#7a5838', kind === 'drawers' ? '#5a6468' : '#4a3420'); g.strokeStyle = 'rgba(0,0,0,0.5)'; g.lineWidth = 1; const n = kind === 'drawers' ? 4 : 2; for (let k = 1; k < n; k++) { g.beginPath(); g.moveTo(x0 + k * w / n, y0 + 2); g.lineTo(x0 + k * w / n, y0 + h - 8); g.stroke(); } g.fillStyle = '#d8b060'; for (let k = 0; k < n; k++) g.fillRect(x0 + (k + 0.5) * w / n - 1, y0 + h * 0.4, 2, 5); break;
      case 'desk': box(x0, y0 + 4, w, h - 4, '#6a5040', '#44321e'); g.fillStyle = '#222'; g.fillRect(x0 + w * 0.35, y0, 22, 12); g.fillStyle = 'rgba(120,200,255,0.35)'; g.fillRect(x0 + w * 0.35 + 2, y0 + 2, 18, 8); g.fillStyle = '#e8e0d0'; g.save(); g.translate(x0 + w * 0.15, y0 + h * 0.55); g.rotate(0.2); g.fillRect(-6, -4, 12, 9); g.restore(); break;
      case 'counter': box(x0, y0, w, h, '#a89878', '#6a5a44'); g.fillStyle = '#3a3a3a'; g.fillRect(x0 + w * 0.7, y0 + 4, 18, 12); g.fillStyle = '#7fd08a'; g.fillRect(x0 + w * 0.7 + 3, y0 + 6, 8, 4); break;
      case 'fridge': box(x0 + 2, y0, w - 4, h, '#e8eae8', '#a8aaa8'); g.fillStyle = '#8a8c8a'; g.fillRect(x0 + w - 12, y0 + 8, 3, h - 22); break;
      case 'stove': box(x0, y0, w, h, '#3a3a3a', '#222'); g.strokeStyle = '#8a8a8a'; g.lineWidth = 1.5; for (const [a, b] of [[0.3, 0.3], [0.7, 0.3], [0.3, 0.65], [0.7, 0.65]]) { g.beginPath(); g.arc(x0 + w * a, y0 + h * b, 5, 0, TAU); g.stroke(); } break;
      case 'crate': box(x0 + 2, y0 + 2, w - 4, h - 4, '#a07848', '#6a4a28'); g.strokeStyle = '#5a3a1c'; g.lineWidth = 2; g.beginPath(); g.moveTo(x0 + 4, y0 + 4); g.lineTo(x0 + w - 4, y0 + h - 10); g.moveTo(x0 + w - 4, y0 + 4); g.lineTo(x0 + 4, y0 + h - 10); g.stroke(); g.strokeRect(x0 + 4, y0 + 4, w - 8, h - 14); break;
      case 'barrel': case 'xbarrel': { const cx = W / 2, cy = H / 2 - 2, r = Math.min(w, h) / 2; g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.arc(cx + 3, cy + 4, r, 0, TAU); g.fill(); g.fillStyle = rg(g, cx - r * 0.3, cy - r * 0.3, 2, r, kind === 'xbarrel' ? [[0, '#e05a3a'], [1, '#8a2a1a']] : [[0, '#5a7a9a'], [1, '#2a3a4a']]); g.beginPath(); g.arc(cx, cy, r, 0, TAU); g.fill(); g.strokeStyle = 'rgba(0,0,0,0.5)'; g.lineWidth = 2; g.beginPath(); g.arc(cx, cy, r * 0.7, 0, TAU); g.stroke(); if (kind === 'xbarrel') { g.fillStyle = '#ffd36a'; g.beginPath(); g.moveTo(cx, cy - 7); g.lineTo(cx + 7, cy + 5); g.lineTo(cx - 7, cy + 5); g.closePath(); g.fill(); g.fillStyle = '#000'; g.fillRect(cx - 1, cy - 3, 2, 5); } break; }
      case 'tub': box(x0, y0, w, h, '#f0f0ec', '#b8b8b4', 10); g.fillStyle = '#c8d8e0'; g.beginPath(); g.ellipse(W / 2, H / 2 - 2, w * 0.4, h * 0.28, 0, 0, TAU); g.fill(); break;
      case 'boiler': case 'generator': { box(x0, y0, w, h, kind === 'generator' ? '#c8a040' : '#8a6a4a', kind === 'generator' ? '#7a6020' : '#5a4430'); g.fillStyle = '#3a3a3a'; g.beginPath(); g.arc(W / 2, H / 2 - 4, w * 0.28, 0, TAU); g.fill(); g.strokeStyle = '#8a8a8a'; g.lineWidth = 2; g.beginPath(); g.arc(W / 2, H / 2 - 4, w * 0.18, 0, TAU); g.stroke(); for (let k = 0; k < 4; k++) rivet(g, x0 + 6 + k * (w - 12) / 3, y0 + 6); break; }
      case 'bench': box(x0, y0, w, h, '#9aa4aa', '#5a6468'); for (let k = 0; k < 3; k++) { g.fillStyle = ['rgba(120,220,140,0.8)', 'rgba(140,180,255,0.8)', 'rgba(220,120,200,0.8)'][k]; g.beginPath(); g.arc(x0 + 12 + k * 18, y0 + h * 0.4, 4, 0, TAU); g.fill(); } g.fillStyle = '#3a3a3a'; g.fillRect(x0 + w - 24, y0 + 6, 16, 10); break;
      case 'plant': { g.fillStyle = '#6a4a30'; g.beginPath(); g.arc(W / 2, H / 2, 12, 0, TAU); g.fill(); g.fillStyle = '#3a6a2a'; for (let k = 0; k < 7; k++) { const a = k / 7 * TAU; g.beginPath(); g.ellipse(W / 2 + Math.cos(a) * 9, H / 2 + Math.sin(a) * 9, 9, 4, a, 0, TAU); g.fill(); } g.fillStyle = '#6a3a2a'; g.globalAlpha = 0.4; g.beginPath(); g.arc(W / 2, H / 2, 6, 0, TAU); g.fill(); g.globalAlpha = 1; break; }
      case 'mailbox': box(x0, y0, w, h, '#8a8c8e', '#5a5c5e'); g.strokeStyle = '#3a3c3e'; g.lineWidth = 1; for (let k = 0; k < 6; k++) g.strokeRect(x0 + 3 + k * (w - 6) / 6, y0 + 3, (w - 6) / 6 - 2, h - 14); break;
      case 'locker': box(x0 + 2, y0, w - 4, h, '#6a7a8a', '#3a4a5a'); g.fillStyle = '#2a3440'; for (let k = 0; k < 3; k++) g.fillRect(x0 + 8, y0 + 6 + k * 4, w - 16, 2); g.fillStyle = '#d8b060'; g.fillRect(W / 2 - 1, y0 + h * 0.55, 2, 5); break;
      case 'pipes': g.strokeStyle = '#6a6460'; g.lineWidth = 9; g.beginPath(); g.moveTo(0, H * 0.35); g.lineTo(W, H * 0.35); g.stroke(); g.strokeStyle = '#8a5a3a'; g.lineWidth = 7; g.beginPath(); g.moveTo(0, H * 0.7); g.lineTo(W * 0.6, H * 0.7); g.lineTo(W * 0.6, 0); g.stroke(); g.fillStyle = '#c03a2a'; g.beginPath(); g.arc(W * 0.3, H * 0.35, 6, 0, TAU); g.fill(); break;
      case 'forklift': box(x0 + 4, y0 + 14, w - 8, h - 14, '#e0b030', '#8a6a10', 6); g.fillStyle = '#2a2a2a'; g.fillRect(x0 + 10, y0, 6, 20); g.fillRect(x0 + w - 16, y0, 6, 20); g.fillStyle = '#3a3a3a'; g.fillRect(x0 + w * 0.3, y0 + h * 0.45, w * 0.4, h * 0.3); break;
      case 'conveyor': box(x0, y0 + 6, w, h - 10, '#3a3a3a', '#1a1a1a'); g.fillStyle = '#5a5a5a'; for (let x = x0 + 4; x < x0 + w - 4; x += 9) g.fillRect(x, y0 + 8, 5, h - 20); g.fillStyle = '#a07848'; g.fillRect(x0 + w * 0.3, y0 + 4, 16, 14); break;
      case 'machine': box(x0, y0, w, h, '#7a7470', '#4a4440'); g.fillStyle = '#3a3a3a'; g.fillRect(x0 + 10, y0 + 10, w - 20, h * 0.45); g.fillStyle = '#e0c040'; g.fillRect(x0 + 6, y0 + h - 18, w - 12, 5); g.fillStyle = '#c03a2a'; g.beginPath(); g.arc(x0 + w - 14, y0 + 16, 5, 0, TAU); g.fill(); break;
      case 'console': box(x0, y0 + 4, w, h - 4, '#4a5058', '#2a3038'); g.fillStyle = '#0a1418'; g.fillRect(x0 + 6, y0, w - 12, 12); for (let k = 0; k < 5; k++) { g.fillStyle = ['#7fe0ff', '#7cff9a', '#ffd36a', '#ff6a50', '#7fe0ff'][k]; g.fillRect(x0 + 10 + k * (w - 20) / 5, y0 + h * 0.55, 5, 4); } g.fillStyle = 'rgba(127,224,255,0.35)'; g.fillRect(x0 + 8, y0 + 2, w * 0.5, 8); break;
      case 'servers': box(x0, y0, w, h, '#2a2e34', '#16181c'); for (let k = 0; k < 10; k++) { g.fillStyle = rng() < 0.5 ? '#7cff9a' : rng() < 0.5 ? '#ff6a50' : '#7fe0ff'; g.fillRect(x0 + 6 + (k % 5) * (w - 12) / 5, y0 + 6 + ((k / 5) | 0) * 10, 3, 3); } break;
      case 'rack': box(x0, y0, w, h, '#5a5440', '#3a3628'); for (let k = 0; k < 4; k++) { const x = x0 + 8 + k * (w - 16) / 4; g.fillStyle = '#1e1c1a'; g.fillRect(x, y0 + 4, 5, h - 14); g.fillStyle = '#6a4a2a'; g.fillRect(x, y0 + h - 18, 5, 8); } break;
      case 'safe': box(x0 + 2, y0 + 2, w - 4, h - 4, '#5a5e62', '#2e3236'); g.fillStyle = '#8a8e92'; g.beginPath(); g.arc(W / 2, H / 2 - 3, 8, 0, TAU); g.fill(); g.strokeStyle = '#2a2a2a'; g.lineWidth = 2; g.beginPath(); g.moveTo(W / 2, H / 2 - 3); g.lineTo(W / 2 + 5, H / 2 - 8); g.stroke(); break;
      case 'tank': { const cx = W / 2, cy = H / 2, r = w / 2; g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.arc(cx + 3, cy + 3, r, 0, TAU); g.fill(); g.fillStyle = rg(g, cx, cy, 2, r, [[0, 'rgba(160,255,140,0.9)'], [1, 'rgba(40,120,60,0.85)']]); g.beginPath(); g.arc(cx, cy, r, 0, TAU); g.fill(); g.strokeStyle = '#9aa4aa'; g.lineWidth = 3; g.stroke(); g.fillStyle = 'rgba(255,255,255,0.4)'; g.beginPath(); g.arc(cx - r * 0.35, cy - r * 0.35, r * 0.2, 0, TAU); g.fill(); break; }
      case 'pod': box(x0 + 2, y0, w - 4, h, '#b8c4c8', '#6a767a', 14); g.fillStyle = rg(g, W / 2, H / 2, 2, w * 0.4, [[0, 'rgba(194,122,255,0.7)'], [1, 'rgba(60,30,90,0.8)']]); g.beginPath(); g.roundRect(x0 + 8, y0 + 8, w - 16, h - 22, 10); g.fill(); g.fillStyle = 'rgba(255,255,255,0.3)'; g.fillRect(x0 + 10, y0 + 10, 4, h - 30); break;
      case 'hbed': box(x0 + 2, y0, w - 4, h, '#e8eef0', '#9aa4aa', 4); g.fillStyle = '#fff'; g.fillRect(x0 + 6, y0 + 4, w - 12, 12); g.fillStyle = '#a8c8d8'; g.fillRect(x0 + 4, y0 + h * 0.4, w - 8, h * 0.5); g.strokeStyle = '#7a8488'; g.lineWidth = 2; g.beginPath(); g.moveTo(x0 + 2, y0 + 20); g.lineTo(x0 + 2, y0 + h - 10); g.moveTo(x0 + w - 2, y0 + 20); g.lineTo(x0 + w - 2, y0 + h - 10); g.stroke(); break;
      case 'curtain': g.strokeStyle = '#a8c0c8'; g.lineWidth = 5; g.beginPath(); for (let y = 4; y < H - 4; y += 8) g.lineTo(W / 2 + (y / 8 % 2 ? 4 : -4), y); g.stroke(); break;
      case 'medcab': box(x0 + 2, y0, w - 4, h, '#f0f0ec', '#a8a8a4'); g.fillStyle = '#d03a3a'; g.fillRect(W / 2 - 2, y0 + 8, 4, 14); g.fillRect(W / 2 - 7, y0 + 13, 14, 4); break;
      case 'optable': box(x0, y0 + 4, w, h - 6, '#b8c4c8', '#6a767a', 8); g.fillStyle = 'rgba(255,255,230,0.35)'; g.beginPath(); g.arc(W / 2, H / 2, 16, 0, TAU); g.fill(); break;
      case 'bunk': box(x0 + 2, y0, w - 4, h, '#5a6a4a', '#3a4a2a'); g.fillStyle = '#8a9a7a'; g.fillRect(x0 + 6, y0 + 4, w - 12, 10); g.strokeStyle = '#2a2a2a'; g.lineWidth = 2; g.strokeRect(x0 + 4, y0 + 2, w - 8, h - 8); break;
      case 'car': { const c1 = ['#7a2a2a', '#2a4a7a', '#6a6a6a', '#3a5a3a'][v % 4 || 0]; g.fillStyle = 'rgba(0,0,0,0.4)'; g.beginPath(); g.roundRect(x0 + 6, y0 + 8, w - 6, h - 6, 12); g.fill(); g.fillStyle = c1; g.beginPath(); g.roundRect(x0 + 4, y0 + 4, w - 8, h - 8, 14); g.fill(); g.fillStyle = '#1a2026'; g.beginPath(); g.roundRect(x0 + 10, y0 + h * 0.22, w - 20, h * 0.18, 4); g.fill(); g.beginPath(); g.roundRect(x0 + 10, y0 + h * 0.62, w - 20, h * 0.12, 4); g.fill(); g.fillStyle = bxShade(c1, 0.15); g.fillRect(x0 + 10, y0 + h * 0.42, w - 20, h * 0.18); g.fillStyle = 'rgba(90,60,30,0.5)'; for (let k = 0; k < 4; k++) { g.beginPath(); g.arc(x0 + rng() * w, y0 + rng() * h, 4 + rng() * 6, 0, TAU); g.fill(); } break; }
      case 'lift': g.fillStyle = '#e0c040'; g.fillRect(x0, y0, 8, h); g.fillRect(x0 + w - 8, y0, 8, h); g.fillStyle = '#3a3a3a'; g.fillRect(x0 + 8, y0 + h * 0.2, w - 16, 6); g.fillRect(x0 + 8, y0 + h * 0.75, w - 16, 6); break;
      case 'toolbox': box(x0 + 4, y0 + 6, w - 8, h - 10, '#c83a2a', '#7a1a12'); g.fillStyle = '#2a2a2a'; g.fillRect(W / 2 - 8, y0 + 4, 16, 4); break;
      case 'turbine': case 'reactor': { const cx = W / 2, cy = H / 2, r = w / 2 - 4; g.fillStyle = 'rgba(0,0,0,0.4)'; g.beginPath(); g.arc(cx + 4, cy + 5, r, 0, TAU); g.fill(); g.fillStyle = rg(g, cx - r * 0.3, cy - r * 0.3, 4, r, [[0, '#9a9a96'], [1, '#4a4a46']]); g.beginPath(); g.arc(cx, cy, r, 0, TAU); g.fill(); g.strokeStyle = '#2a2a2a'; g.lineWidth = 3; g.stroke();
        if (kind === 'reactor') { g.fillStyle = rg(g, cx, cy, 2, r * 0.6, [[0, 'rgba(160,255,200,1)'], [1, 'rgba(40,160,120,0.4)']]); g.beginPath(); g.arc(cx, cy, r * 0.55, 0, TAU); g.fill(); g.fillStyle = '#e0c040'; for (let k = 0; k < 3; k++) { g.save(); g.translate(cx, cy); g.rotate(k * TAU / 3); g.beginPath(); g.moveTo(0, -r * 0.62); g.arc(0, 0, r * 0.9, -Math.PI / 2 - 0.4, -Math.PI / 2 + 0.4); g.closePath(); g.globalAlpha = 0.6; g.fill(); g.restore(); } g.globalAlpha = 1; }
        else { g.strokeStyle = '#6a6a66'; g.lineWidth = 4; for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * r * 0.8, cy + Math.sin(a) * r * 0.8); g.stroke(); } g.fillStyle = '#3a3a3a'; g.beginPath(); g.arc(cx, cy, r * 0.2, 0, TAU); g.fill(); }
        break; }
      case 'barrier': for (let k = 0; k < w; k += 12) { g.fillStyle = (k / 12 | 0) % 2 ? '#f0f0f0' : '#d03a3a'; g.fillRect(x0 + k, H / 2 - 5, 12, 10); } g.strokeStyle = '#000'; g.lineWidth = 1; g.strokeRect(x0, H / 2 - 5, w, 10); break;
      case 'pillar': box(x0 + 2, y0 + 2, w - 4, h - 4, '#8a8884', '#5a5854', 2); g.fillStyle = '#e0c040'; g.fillRect(x0 + 2, y0 + h - 14, w - 4, 4); break;
      case 'stairs': case 'elev': {
        if (kind === 'stairs') { g.fillStyle = '#2a2420'; g.fillRect(x0, y0, w, h); for (let k = 0; k < 8; k++) { g.fillStyle = bxShade('#8a8070', -k * 0.07); g.fillRect(x0 + 2, y0 + 2 + k * (h - 4) / 8, w - 4, (h - 4) / 8 - 2); } g.strokeStyle = '#c8b080'; g.lineWidth = 2; g.strokeRect(x0, y0, w, h); }
        else { g.fillStyle = '#3a3e42'; g.fillRect(x0, y0, w, h); g.fillStyle = lg(g, x0, 0, x0 + w, 0, [[0, '#8a9094'], [0.5, '#c8ccd0'], [1, '#8a9094']]); g.fillRect(x0 + 6, y0 + 6, w / 2 - 7, h - 12); g.fillRect(W / 2 + 1, y0 + 6, w / 2 - 7, h - 12); g.fillStyle = '#ffd36a'; g.fillRect(W / 2 - 4, y0 + 1, 8, 4); }
        break; }
      case 'fuse': box(x0 + 6, y0 + 2, w - 12, h - 4, '#6a6e72', '#3a3e42'); g.fillStyle = '#e0c040'; g.fillRect(x0 + 8, y0 + 4, w - 16, 4); g.fillStyle = '#2a2a2a'; g.fillRect(W / 2 - 3, y0 + 12, 6, 14); break;
      case 'floorloot': { g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.ellipse(W / 2 + 2, H / 2 + 6, 12, 5, 0, 0, TAU); g.fill(); g.fillStyle = '#6a5a3a'; g.beginPath(); g.roundRect(W / 2 - 10, H / 2 - 6, 20, 14, 4); g.fill(); g.fillStyle = '#8a7a4a'; g.fillRect(W / 2 - 10, H / 2 - 6, 20, 4); g.strokeStyle = '#2a2010'; g.lineWidth = 1; g.strokeRect(W / 2 - 10, H / 2 - 6, 20, 14); break; }
      case 'weak': g.strokeStyle = 'rgba(0,0,0,0.6)'; g.lineWidth = 2; for (let k = 0; k < 6; k++) { let x = W / 2, y = H / 2; g.beginPath(); g.moveTo(x, y); const a = k / 6 * TAU + rng(); for (let s = 0; s < 4; s++) { x += Math.cos(a + (rng() - 0.5)) * 9; y += Math.sin(a + (rng() - 0.5)) * 9; g.lineTo(x, y); } g.stroke(); } g.fillStyle = 'rgba(0,0,0,0.25)'; g.beginPath(); g.arc(W / 2, H / 2, 16, 0, TAU); g.fill(); break;
      default: box(x0, y0, w, h, '#7a6a5a', '#4a3a2a');
    }
  });
  SPR.furn[key] = s;
  return s;
}

// ---------- 실내 그리기 ----------
function drawInteriorFloor(c, v) {
  const ib = G.ib, F = ib.F, st = bldState(ib.b.id);
  c.fillStyle = '#050403'; c.fillRect(v.x0 - 10, v.y0 - 10, v.x1 - v.x0 + 20, v.y1 - v.y0 + 20);
  const fc = ibFloorCanvas(F);
  c.imageSmoothingEnabled = true; c.drawImage(fc, F.ox, F.oy, fc.w, fc.h);
  // 문 (잠김 · 봉쇄 · 열림)
  for (const d of F.doors) {
    const r = ib.doorObs[d.id]; if (!r) continue;
    if (!r.off) { c.fillStyle = d.seal ? '#3a2a4a' : '#4a4038'; c.fillRect(r.x - r.w / 2, r.y - r.h / 2, r.w, r.h); c.fillStyle = d.seal ? '#c27aff' : '#ff8a3a'; c.fillRect(r.x - 4, r.y - 4, 8, 8); c.strokeStyle = '#1a1410'; c.lineWidth = 2; c.strokeRect(r.x - r.w / 2, r.y - r.h / 2, r.w, r.h);
      c.font = 'bold 11px "Noto Sans KR",sans-serif'; c.textAlign = 'center'; c.fillStyle = d.seal ? '#c27aff' : '#ffb07a'; c.fillText(d.seal ? '봉쇄' : '잠김', r.x, r.y - (d.v ? r.h / 2 + 6 : 14)); }
    else if (d.lock) { c.fillStyle = 'rgba(80,70,50,0.8)'; if (d.v) c.fillRect(r.x - 3, r.y - r.h / 2, 6, 10); else c.fillRect(r.x - r.w / 2, r.y - 3, 10, 6); }
  }
  // 가구 · 보관함
  for (const o of F.objs) {
    if (o.x < v.x0 - 120 || o.x > v.x1 + 120 || o.y < v.y0 - 120 || o.y > v.y1 + 120) continue;
    if (o.kind === 'rug' || o.kind === 'npc') continue;
    if (o.kind === 'xbarrel' && st.col['x' + o.id]) { c.fillStyle = 'rgba(0,0,0,0.5)'; c.beginPath(); c.arc(o.x, o.y, 20, 0, TAU); c.fill(); continue; }
    if (o.kind === 'trap') { if (st.tr[o.id]) continue; c.strokeStyle = `rgba(255,60,40,${0.25 + Math.sin(G.t * 6) * 0.1})`; c.lineWidth = 1.2; c.beginPath(); c.moveTo(o.x - 26, o.y); c.lineTo(o.x + 26, o.y); c.stroke(); c.fillStyle = '#5a5a5a'; c.fillRect(o.x - 28, o.y - 3, 4, 6); c.fillRect(o.x + 24, o.y - 3, 4, 6); continue; }
    if (o.kind === 'weak') { if (st.col[o.id]) { c.fillStyle = '#000'; c.beginPath(); c.ellipse(o.x, o.y, 42, 34, 0, 0, TAU); c.fill(); c.strokeStyle = '#3a2a1a'; c.lineWidth = 3; c.stroke(); continue; } }
    if (o.small && st.c[o.id]) continue;
    const s = furnSprite(o.kind, o.fw, o.fh, o.rot);
    spr(c, s, o.x, o.y);
    if (o.cont && !st.c[o.id]) { c.globalCompositeOperation = 'lighter'; glow(c, o.x, o.y - 6, 18 + Math.sin(G.t * 3 + o.x) * 4, 'rgba(255,200,90,0.28)'); c.globalCompositeOperation = 'source-over'; }
    else if (o.cont && st.c[o.id] && !o.small) { c.fillStyle = 'rgba(0,0,0,0.28)'; c.fillRect(o.x - o.fw * 22, o.y - o.fh * 22, o.fw * 44, o.fh * 44); }
    if (o.to) { c.font = 'bold 11px "Noto Sans KR",sans-serif'; c.textAlign = 'center'; c.lineWidth = 3; c.strokeStyle = 'rgba(0,0,0,0.85)'; const t = (o.dir === 'up' ? '▲ ' : '▼ ') + IB_FLOOR_NAME(o.to.f); c.strokeText(t, o.x, o.y - 52); c.fillStyle = '#7fe0ff'; c.fillText(t, o.x, o.y - 52); }
    if (o.fuse && !st.pw) { c.globalCompositeOperation = 'lighter'; glow(c, o.x, o.y, 22 + Math.sin(G.t * 5) * 5, 'rgba(255,211,106,0.5)'); c.globalCompositeOperation = 'source-over'; }
  }
  // 생존자
  for (const o of F.objs) if (o.npc && !st.npc) { drawResident(c, { id: o.cx * 31 + o.cy }, o.x, o.y, Math.atan2(S.player.y - o.y, S.player.x - o.x), false, 'civ'); if ((G.t * 2 | 0) % 2) { c.globalCompositeOperation = 'lighter'; glow(c, o.x, o.y - 6, 26, 'rgba(120,255,150,0.5)'); c.globalCompositeOperation = 'source-over'; } }
  // 출구 표시
  if (F.entry) { const ex = F.ox + F.entry.cx * IB_CELL, ey = F.oy + (F.entry.cy + 1) * IB_CELL; c.font = 'bold 12px "Noto Sans KR",sans-serif'; c.textAlign = 'center'; c.fillStyle = '#8fe08a'; c.fillText('출구', ex, ey + 18); }
}
// 어둠(정전) · 유독 가스 · 실내 분위기 — 유닛 위에
function drawInteriorOverlay(c, v) {
  const ib = G.ib, F = ib.F, st = bldState(ib.b.id), P = S.player;
  // 유독 가스
  for (const r of F.rooms) if (r.gas && !st.k['G' + F.f + ':' + r.i]) {
    const x = F.ox + r.x * IB_CELL, y = F.oy + r.y * IB_CELL, w = r.w * IB_CELL, h = r.h * IB_CELL;
    c.fillStyle = `rgba(130,200,60,${0.16 + Math.sin(G.t * 1.5) * 0.04})`; c.fillRect(x, y, w, h);
    if (Math.random() < 0.15) addFx('smoke', x + Math.random() * w, y + Math.random() * h, 12, 'rgba(150,210,70,0.35)');
  }
  if (!ib.light) return;
  // 정전: 화면 크기의 어둠 캔버스에 손전등 원 + 마우스 방향 원뿔을 뚫는다
  const cv = G.darkCv || (G.darkCv = document.createElement('canvas'));
  const W = Math.ceil(VW / 2), H = Math.ceil(VH / 2); if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
  const g = cv.getContext('2d'), z = G.cam.z, sx = x => (x - G.cam.x) * z / 2 + W / 2, sy = y => (y - G.cam.y) * z / 2 + H / 2;
  g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, W, H); g.fillStyle = 'rgba(2,2,4,0.93)'; g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = 'destination-out';
  const px = sx(P.x), py = sy(P.y), R = 150 * z / 2;
  g.fillStyle = rg(g, px, py, 0, R, [[0, 'rgba(0,0,0,1)'], [0.6, 'rgba(0,0,0,0.85)'], [1, 'rgba(0,0,0,0)']]); g.beginPath(); g.arc(px, py, R, 0, TAU); g.fill();
  const a = P._aim ?? 0, L = 520 * z / 2;
  g.fillStyle = rg(g, px, py, 0, L, [[0, 'rgba(0,0,0,0.95)'], [0.7, 'rgba(0,0,0,0.6)'], [1, 'rgba(0,0,0,0)']]);
  g.beginPath(); g.moveTo(px, py); g.arc(px, py, L, a - 0.42, a + 0.42); g.closePath(); g.fill();
  // 창문 빛 · 반응로 · 비상등
  for (let y = 0; y < F.H; y++) for (let x = 0; x < F.W; x++) if (F.g[y * F.W + x] === 3) { const X = sx(F.ox + (x + 0.5) * IB_CELL), Y = sy(F.oy + (y + 0.5) * IB_CELL), rr = 90 * z / 2; g.fillStyle = rg(g, X, Y, 0, rr, [[0, 'rgba(0,0,0,0.7)'], [1, 'rgba(0,0,0,0)']]); g.beginPath(); g.arc(X, Y, rr, 0, TAU); g.fill(); }
  for (const o of F.objs) if (o.kind === 'reactor' || (o.fuse && !st.pw) || o.to) { const X = sx(o.x), Y = sy(o.y), rr = (o.kind === 'reactor' ? 160 : 60) * z / 2; g.fillStyle = rg(g, X, Y, 0, rr, [[0, 'rgba(0,0,0,0.6)'], [1, 'rgba(0,0,0,0)']]); g.beginPath(); g.arc(X, Y, rr, 0, TAU); g.fill(); }
  g.globalCompositeOperation = 'source-over';
  const m = c.getTransform(); c.setTransform(DPR, 0, 0, DPR, 0, 0); c.imageSmoothingEnabled = true; c.drawImage(cv, 0, 0, VW, VH); c.setTransform(m);
}

// 지형별 외관 덧칠: 모래 언덕 · 수위 자국 · 녹물 · 고대 문양 · 결정 · 협곡 먼지
function bxTerrainOverlay(g, gk, W, H, fY, FH, roofY, rng) {
  if (gk === 'desert') { g.fillStyle = 'rgba(214,180,120,0.9)'; g.beginPath(); g.moveTo(-6, H + 2); for (let x = -6; x <= W + 6; x += 10) g.lineTo(x, H - 6 - Math.abs(Math.sin(x * 0.05 + rng() * 2)) * 16); g.lineTo(W + 6, H + 2); g.closePath(); g.fill(); g.fillStyle = 'rgba(230,200,140,0.35)'; g.fillRect(0, roofY, W, 6); }
  else if (gk === 'flooded') { const wl = fY + FH * 0.55; g.fillStyle = 'rgba(40,60,40,0.35)'; g.fillRect(0, wl, W, H - wl); g.strokeStyle = 'rgba(30,40,24,0.7)'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, wl); for (let x = 0; x <= W; x += 8) g.lineTo(x, wl + Math.sin(x * 0.2) * 1.5); g.stroke(); g.fillStyle = 'rgba(50,100,110,0.55)'; g.fillRect(-8, H - 6, W + 16, 10); }
  else if (gk === 'industrial') { for (let k = 0; k < 7; k++) { const x = rng() * W; g.fillStyle = 'rgba(150,70,20,0.35)'; g.fillRect(x, fY + rng() * FH * 0.4, 3 + rng() * 3, FH * (0.3 + rng() * 0.5)); } g.strokeStyle = '#5a524a'; g.lineWidth = 5; g.beginPath(); g.moveTo(-4, fY + 10); g.lineTo(W + 4, fY + 10); g.stroke(); g.strokeStyle = 'rgba(200,110,40,0.5)'; g.lineWidth = 1.5; g.stroke(); }
  else if (gk === 'ancient') { g.strokeStyle = 'rgba(110,230,220,0.55)'; g.lineWidth = 1.5; for (let k = 0; k < 3; k++) { const x = 20 + rng() * (W - 40), y = fY + 12 + rng() * (FH - 24); g.beginPath(); g.arc(x, y, 6, 0, TAU); g.moveTo(x - 9, y); g.lineTo(x + 9, y); g.stroke(); } g.fillStyle = 'rgba(70,110,60,0.5)'; for (let k = 0; k < 8; k++) { g.beginPath(); g.ellipse(rng() * W, fY + FH - rng() * 10, 6 + rng() * 8, 3, 0, 0, TAU); g.fill(); } }
  else if (gk === 'crystal') { for (let k = 0; k < 4; k++) facetShard(g, 10 + rng() * (W - 20), H + 2, 4 + rng() * 4, 10 + rng() * 16, (rng() - 0.5) * 6, rng() < 0.5 ? ICE_C : VOID_C, true); }
  else if (gk === 'canyon') { g.fillStyle = 'rgba(160,90,60,0.35)'; g.fillRect(0, fY + FH - 12, W, 12); g.fillStyle = 'rgba(120,60,30,0.3)'; g.fillRect(0, roofY, W, 5); }
}
