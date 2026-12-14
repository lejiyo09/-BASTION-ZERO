'use strict';
// ============================================================
// 장비 그래픽 — 아이템 아이콘(무기 20 · 방어구 10 · 회복 8 · 투척 10 · 배낭 · 설계도 · 모듈),
// 손에 든 총기, 바닥 아이템, 신규 투사체 · 장판 · 투척물 · 크로스헤어
// ============================================================
// 총기 측면 실루엣 매개변수: len 총열 끝, stock 개머리, mag 탄창, scope, col 강조색, body 몸통색, drum 드럼, wide 굵기
const GUN_LOOK = {
  scatter:  { len: 30, stock: 9, body: '#6a7278', col: '#c8913a', mag: 0, wide: 1.3, pump: true, barrels: 2 },
  revolver: { len: 20, stock: 0, grip: true, body: '#5a5e62', col: '#c8913a', cyl: true, wide: 0.9 },
  burst:    { len: 32, stock: 10, body: '#4a5a6a', col: '#7fe0ff', mag: 7, scope: 'dot', wide: 1 },
  smg:      { len: 22, stock: 5, body: '#3a3e44', col: '#ffd36a', mag: 9, wide: 0.95, fore: true },
  battle:   { len: 36, stock: 11, body: '#5a4a3a', col: '#c8913a', mag: 7, scope: 'long', wide: 1 },
  mg:       { len: 38, stock: 9, body: '#3a3a3a', col: '#ff7a5a', drum: true, wide: 1.5, barrels: 3 },
  sniper:   { len: 46, stock: 12, body: '#3a4a3a', col: '#9be15d', mag: 5, scope: 'big', wide: 0.9 },
  launcher: { len: 30, stock: 8, body: '#5a5a3a', col: '#ffb347', tube: true, wide: 1.8, cyl: true },
  harpoon:  { len: 36, stock: 8, body: '#4a4440', col: '#d8dce0', harpoon: true, wide: 1.1 },
  rail:     { len: 40, stock: 10, body: '#2a3a4a', col: '#8fe0ff', coils: true, wide: 1.3 },
};
function drawGunSide(g, id, s) {
  const L = GUN_LOOK[id]; g.save(); g.scale(s, s);
  const w = 4 * L.wide, x0 = -24, xe = x0 + 10 + L.len;
  if (L.stock) { g.fillStyle = '#4a3020'; g.beginPath(); g.moveTo(x0, -2); g.lineTo(x0 + L.stock, -w); g.lineTo(x0 + L.stock, w + 1); g.lineTo(x0, w + 4); g.closePath(); g.fill(); g.strokeStyle = '#1a0e06'; g.lineWidth = 0.8; g.stroke(); }
  if (L.grip) { g.fillStyle = '#5a3a22'; g.beginPath(); g.moveTo(x0 + 6, 0); g.lineTo(x0 + 2, 10); g.lineTo(x0 + 8, 11); g.lineTo(x0 + 12, 1); g.closePath(); g.fill(); g.strokeStyle = '#1a0e06'; g.lineWidth = 0.8; g.stroke(); }
  const bx = x0 + (L.stock || 6);
  g.fillStyle = lg(g, 0, -w, 0, w, [[0, '#c8ccd0'], [0.3, L.body], [1, '#141618']]); g.beginPath(); g.roundRect(bx, -w, 18, w * 2, 2); g.fill(); g.strokeStyle = '#0c0c0c'; g.lineWidth = 0.9; g.stroke();
  const nb = L.barrels || 1;
  for (let k = 0; k < nb; k++) { const y = nb === 1 ? -1 : -w * 0.6 + k * (w * 1.2 / (nb - 1)); g.fillStyle = '#2a2c2e'; g.fillRect(bx + 16, y - 1.1 * L.wide, xe - bx - 16, 2.2 * L.wide); g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(bx + 16, y - 1.1 * L.wide, xe - bx - 16, 0.6); }
  if (L.tube) { g.fillStyle = lg(g, 0, -6, 0, 6, [[0, '#8a8a5a'], [1, '#2a2a14']]); g.beginPath(); g.roundRect(bx + 12, -6, xe - bx - 12, 12, 3); g.fill(); g.strokeStyle = '#0c0c0c'; g.stroke(); g.fillStyle = '#0a0a06'; g.beginPath(); g.ellipse(xe, 0, 2, 5, 0, 0, TAU); g.fill(); }
  if (L.coils) for (let k = 0; k < 4; k++) { g.strokeStyle = L.col; g.lineWidth = 1.6; g.beginPath(); g.ellipse(bx + 20 + k * 5, -1, 1.4, 4.5, 0, 0, TAU); g.stroke(); }
  if (L.harpoon) { g.fillStyle = '#d8dce0'; poly(g, [[xe, -3.5], [xe + 7, 0], [xe, 3.5], [xe + 2, 0]]); g.fill(); g.strokeStyle = '#8a6a3a'; g.lineWidth = 1; g.beginPath(); g.moveTo(bx + 4, 3); g.quadraticCurveTo(bx + 10, 8, bx + 16, 3); g.stroke(); }
  if (L.pump) { g.fillStyle = '#5a3a22'; g.fillRect(bx + 20, 1, 8, 3.5); }
  if (L.fore) { g.fillStyle = '#2a2c2e'; g.fillRect(bx + 15, 2, 4, 6); }
  if (L.mag) { g.fillStyle = '#2a2c2e'; g.beginPath(); g.moveTo(bx + 9, w); g.lineTo(bx + 13, w); g.lineTo(bx + 14, w + L.mag); g.lineTo(bx + 9.5, w + L.mag); g.closePath(); g.fill(); g.strokeStyle = '#0c0c0c'; g.lineWidth = 0.8; g.stroke(); }
  if (L.drum) { g.fillStyle = lg(g, 0, 2, 0, 12, [[0, '#6a6a6a'], [1, '#1a1a1a']]); g.beginPath(); g.arc(bx + 10, w + 4, 6, 0, TAU); g.fill(); g.strokeStyle = '#0c0c0c'; g.stroke(); g.fillStyle = L.col; g.beginPath(); g.arc(bx + 10, w + 4, 1.6, 0, TAU); g.fill(); }
  if (L.cyl) { g.fillStyle = '#3a3c3e'; g.beginPath(); g.roundRect(bx + 5, -w - 0.5, 8, w * 2 + 1, 2); g.fill(); g.strokeStyle = L.col; g.lineWidth = 0.8; g.beginPath(); g.moveTo(bx + 7, -w); g.lineTo(bx + 7, w); g.moveTo(bx + 10, -w); g.lineTo(bx + 10, w); g.stroke(); }
  if (L.scope === 'dot') { g.fillStyle = '#1a1c1e'; g.fillRect(bx + 6, -w - 3, 6, 3); g.fillStyle = L.col; g.fillRect(bx + 10, -w - 2.5, 1.5, 1.5); }
  if (L.scope === 'long' || L.scope === 'big') { const sw = L.scope === 'big' ? 16 : 11, sh = L.scope === 'big' ? 4 : 3; g.fillStyle = lg(g, 0, -w - sh - 2, 0, -w, [[0, '#5a5e62'], [1, '#141618']]); g.beginPath(); g.roundRect(bx + 3, -w - sh - 2, sw, sh, 1.5); g.fill(); g.fillStyle = '#7fe0ff'; g.fillRect(bx + 3 + sw - 1.5, -w - sh - 1.5, 1.5, sh - 1); }
  g.fillStyle = L.col; g.fillRect(bx + 2, -w + 0.5, 3, 1.5); g.restore();
}
// 판타지 장비 문양
function drawAutoEmblem(g, id) {
  switch (id) {
    case 'spear': g.strokeStyle = '#8fe0ff'; g.lineWidth = 3; g.beginPath(); g.moveTo(-14, 14); g.lineTo(12, -12); g.stroke(); g.fillStyle = '#e8fbff'; poly(g, [[16, -16], [6, -12], [12, -6]]); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(-4, -10); g.lineTo(0, -4); g.lineTo(-6, 0); g.lineTo(-2, 6); g.stroke(); break;
    case 'censer': g.strokeStyle = '#c8913a'; g.lineWidth = 2; g.beginPath(); g.arc(0, 0, 13, 0, TAU); g.stroke(); for (let i = 0; i < 3; i++) { const a = i / 3 * TAU - 0.5; g.fillStyle = rg(g, Math.cos(a) * 13, Math.sin(a) * 13, 0, 6, [[0, '#fff2b0'], [0.5, '#ff7a2a'], [1, 'rgba(255,60,0,0)']]); g.beginPath(); g.arc(Math.cos(a) * 13, Math.sin(a) * 13, 6, 0, TAU); g.fill(); } break;
    case 'frostseal': g.fillStyle = rg(g, 0, 0, 2, 16, [[0, '#ffffff'], [0.5, '#9fe0ff'], [1, '#2a6a8a']]); g.beginPath(); g.arc(0, 0, 15, 0, TAU); g.fill(); g.strokeStyle = '#0c2a3a'; g.lineWidth = 1.5; g.stroke(); g.strokeStyle = '#fff'; g.lineWidth = 1.6; for (let k = 0; k < 6; k++) { const a = k / 6 * TAU; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * 11, Math.sin(a) * 11); g.moveTo(Math.cos(a) * 7, Math.sin(a) * 7); g.lineTo(Math.cos(a + 0.4) * 10, Math.sin(a + 0.4) * 10); g.stroke(); } break;
    case 'voidtome': g.fillStyle = lg(g, -12, -14, 12, 14, [[0, '#5a2a8a'], [1, '#1a0a2a']]); g.beginPath(); g.roundRect(-12, -15, 24, 30, 3); g.fill(); g.strokeStyle = '#c27aff'; g.lineWidth = 1.5; g.stroke(); g.fillStyle = '#e8d0ff'; g.fillRect(-12, -15, 3, 30); g.fillStyle = '#0a0410'; g.beginPath(); g.ellipse(2, 0, 7, 4.5, 0, 0, TAU); g.fill(); g.fillStyle = '#c27aff'; g.beginPath(); g.arc(2, 0, 2.6, 0, TAU); g.fill(); break;
    case 'thorns': g.strokeStyle = '#4a7a2a'; g.lineWidth = 3; g.beginPath(); g.ellipse(0, 4, 14, 7, 0, 0, TAU); g.stroke(); g.fillStyle = '#9be15d'; for (let k = 0; k < 7; k++) { const a = Math.PI + k / 6 * Math.PI, x = Math.cos(a) * 14, y = 4 + Math.sin(a) * 7; poly(g, [[x - 3, y], [x, y - 10 - (k % 2) * 4], [x + 3, y]]); g.fill(); } g.fillStyle = '#ff5a5a'; g.beginPath(); g.arc(0, 6, 2, 0, TAU); g.fill(); break;
    case 'lantern': g.strokeStyle = '#8a7a5a'; g.lineWidth = 1.5; g.beginPath(); g.arc(0, -13, 4, Math.PI, 0); g.stroke(); g.fillStyle = '#3a3226'; g.fillRect(-9, -10, 18, 4); g.fillRect(-9, 12, 18, 4); g.fillStyle = rg(g, 0, 3, 1, 10, [[0, '#ffffff'], [0.4, '#d8a0ff'], [1, 'rgba(120,40,200,0.3)']]); g.fillRect(-7, -6, 14, 18); g.strokeStyle = '#3a3226'; g.lineWidth = 1.5; g.strokeRect(-7, -6, 14, 18); g.beginPath(); g.moveTo(0, -6); g.lineTo(0, 12); g.stroke(); break;
    case 'chakram': g.strokeStyle = '#e8eef4'; g.lineWidth = 4; g.beginPath(); g.arc(0, 0, 12, 0, TAU); g.stroke(); g.fillStyle = '#e8eef4'; for (let k = 0; k < 4; k++) { const a = k / 4 * TAU; poly(g, [[Math.cos(a) * 12, Math.sin(a) * 12], [Math.cos(a + 0.5) * 19, Math.sin(a + 0.5) * 19], [Math.cos(a + 0.6) * 12, Math.sin(a + 0.6) * 12]]); g.fill(); } g.strokeStyle = '#7fb4ff'; g.lineWidth = 1.2; g.beginPath(); g.arc(0, 0, 12, 0, TAU); g.stroke(); break;
    case 'bell': g.fillStyle = lg(g, -12, -14, 12, 12, [[0, '#ffe2a0'], [1, '#8a5a1a']]); g.beginPath(); g.moveTo(-12, 10); g.quadraticCurveTo(-12, -14, 0, -14); g.quadraticCurveTo(12, -14, 12, 10); g.closePath(); g.fill(); g.strokeStyle = '#3a2208'; g.lineWidth = 1.5; g.stroke(); g.fillStyle = '#3a2208'; g.beginPath(); g.arc(0, 12, 3, 0, TAU); g.fill(); g.strokeStyle = '#8fe0ff'; g.lineWidth = 2; g.beginPath(); g.moveTo(15, -6); g.lineTo(19, 0); g.lineTo(15, 2); g.lineTo(19, 8); g.stroke(); break;
    case 'hourglass': g.strokeStyle = '#c8913a'; g.lineWidth = 3; g.beginPath(); g.moveTo(-11, -15); g.lineTo(11, -15); g.moveTo(-11, 15); g.lineTo(11, 15); g.stroke(); g.fillStyle = 'rgba(200,230,255,0.35)'; g.beginPath(); g.moveTo(-9, -13); g.lineTo(9, -13); g.lineTo(1, 0); g.lineTo(9, 13); g.lineTo(-9, 13); g.lineTo(-1, 0); g.closePath(); g.fill(); g.strokeStyle = '#e8eef4'; g.lineWidth = 1; g.stroke(); g.fillStyle = '#ffd36a'; poly(g, [[-6, 13], [6, 13], [0, 6]]); g.fill(); poly(g, [[-4, -9], [4, -9], [0, -4]]); g.fill(); break;
    case 'sprite': g.fillStyle = lg(g, -6, -14, 6, 14, [[0, '#ffffff'], [0.5, '#9fe0ff'], [1, '#3a7aa8']]); poly(g, [[0, -15], [8, -2], [0, 14], [-8, -2]]); g.fill(); g.strokeStyle = '#1a3a5a'; g.lineWidth = 1.2; g.stroke(); g.fillStyle = 'rgba(200,240,255,0.5)'; poly(g, [[-8, -2], [-17, -8], [-12, 4]]); g.fill(); poly(g, [[8, -2], [17, -8], [12, 4]]); g.fill(); g.fillStyle = '#0a2a3a'; g.fillRect(-3.5, -3, 2, 2.5); g.fillRect(1.5, -3, 2, 2.5); break;
  }
}
const ARMOR_COL = { jacket: ['#8a6a4a', '#3a2a1a'], plate: ['#9aa4ac', '#3a4048'], bastion: ['#6a7278', '#1e2226'], insul: ['#ffd36a', '#4a3a10'], heat: ['#e0703a', '#4a1a08'], biohaz: ['#9be15d', '#2a4a10'], reso: ['#c27aff', '#2a1040'], scout: ['#7a8a5a', '#2a3018'], medic: ['#e8e4dc', '#7a7670'], adaptive: ['#ffb347', '#3a2008'] };
function drawArmorIcon(g, id) {
  const [a, b] = ARMOR_COL[id];
  g.fillStyle = lg(g, -14, -14, 14, 16, [[0, a], [1, b]]);
  g.beginPath(); g.moveTo(-6, -15); g.lineTo(-15, -10); g.lineTo(-13, 15); g.lineTo(13, 15); g.lineTo(15, -10); g.lineTo(6, -15); g.quadraticCurveTo(0, -9, -6, -15); g.fill(); g.strokeStyle = '#0c0a08'; g.lineWidth = 1.5; g.stroke();
  g.strokeStyle = 'rgba(0,0,0,0.4)'; g.lineWidth = 1; g.beginPath(); g.moveTo(0, -9); g.lineTo(0, 15); g.stroke();
  if (id === 'plate' || id === 'bastion') { g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(-10, -6, 8, 9); g.fillRect(2, -6, 8, 9); if (id === 'bastion') { g.fillStyle = '#3a4048'; g.fillRect(-15, -12, 6, 6); g.fillRect(9, -12, 6, 6); } }
  if (id === 'insul') { g.strokeStyle = '#1a1406'; g.lineWidth = 2; g.beginPath(); g.moveTo(2, -6); g.lineTo(-3, 2); g.lineTo(2, 2); g.lineTo(-3, 10); g.stroke(); }
  if (id === 'heat') { g.fillStyle = '#ffd36a'; g.beginPath(); g.moveTo(0, -4); g.quadraticCurveTo(6, 4, 0, 10); g.quadraticCurveTo(-6, 4, 0, -4); g.fill(); }
  if (id === 'biohaz') { g.strokeStyle = '#1a2a08'; g.lineWidth = 2; for (let k = 0; k < 3; k++) { const q = k / 3 * TAU - Math.PI / 2; g.beginPath(); g.arc(Math.cos(q) * 4, 3 + Math.sin(q) * 4, 3.5, 0, TAU); g.stroke(); } }
  if (id === 'reso') { g.fillStyle = '#e8d0ff'; poly(g, [[0, -5], [5, 3], [0, 10], [-5, 3]]); g.fill(); }
  if (id === 'scout') { g.strokeStyle = '#c8913a'; g.lineWidth = 2; g.beginPath(); g.moveTo(-10, 6); g.lineTo(10, 6); g.moveTo(-10, 0); g.lineTo(10, 0); g.stroke(); }
  if (id === 'medic') { g.fillStyle = '#e0403a'; g.fillRect(-2, -3, 4, 12); g.fillRect(-6, 1, 12, 4); }
  if (id === 'jacket') { g.fillStyle = '#5a4028'; g.fillRect(-11, 3, 7, 6); g.fillRect(4, 3, 7, 6); }
  if (id === 'adaptive') { g.strokeStyle = '#fff2c0'; g.lineWidth = 1; for (let k = 0; k < 3; k++) { g.beginPath(); g.arc(0, 3, 3 + k * 3, 0, TAU); g.stroke(); } }
}
function drawMedIcon(g, id) {
  switch (id) {
    case 'medkit': case 'medkit2': { const c = id === 'medkit' ? '#d8d0c4' : '#e0403a'; g.fillStyle = lg(g, 0, -12, 0, 12, [[0, c], [1, '#5a504a']]); g.beginPath(); g.roundRect(-13, -9, 26, 20, 3); g.fill(); g.strokeStyle = '#1a1410'; g.lineWidth = 1.5; g.stroke(); g.fillStyle = id === 'medkit' ? '#e0403a' : '#fff'; g.fillRect(-2.5, -5, 5, 12); g.fillRect(-6, -1.5, 12, 5); g.strokeStyle = '#3a3026'; g.lineWidth = 2; g.beginPath(); g.arc(0, -9, 4, Math.PI, 0); g.stroke(); break; }
    case 'bandage': g.fillStyle = '#f0ece4'; g.beginPath(); g.arc(-3, 2, 10, 0, TAU); g.fill(); g.strokeStyle = '#a8a090'; g.lineWidth = 1.2; g.stroke(); g.beginPath(); g.arc(-3, 2, 4, 0, TAU); g.stroke(); g.fillStyle = '#f0ece4'; g.fillRect(4, 6, 12, 6); g.fillStyle = '#e0403a'; g.fillRect(9, 7, 2, 4); break;
    case 'stim': case 'antidote': case 'revive': { const c = { stim: '#ffb347', antidote: '#9be15d', revive: '#ff5a7a' }[id]; g.save(); g.rotate(-0.7); g.fillStyle = 'rgba(220,230,240,0.85)'; g.fillRect(-12, -4, 18, 8); g.fillStyle = c; g.fillRect(-10, -3, 12, 6); g.strokeStyle = '#3a3e42'; g.lineWidth = 1.2; g.strokeRect(-12, -4, 18, 8); g.fillStyle = '#5a5e62'; g.fillRect(-16, -2, 4, 4); g.fillRect(-18, -5, 2, 10); g.strokeStyle = '#c8ccd0'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(6, 0); g.lineTo(15, 0); g.stroke(); g.restore(); if (id === 'revive') { g.fillStyle = '#fff'; g.fillRect(8, -14, 2, 7); g.fillRect(5.5, -11.5, 7, 2); } break; }
    case 'ampoule': g.fillStyle = 'rgba(200,255,160,0.5)'; g.beginPath(); g.roundRect(-5, -12, 10, 24, 5); g.fill(); g.strokeStyle = '#4a7a2a'; g.lineWidth = 1.2; g.stroke(); g.fillStyle = '#9be15d'; g.beginPath(); g.roundRect(-4, -2, 8, 13, 4); g.fill(); g.fillStyle = '#fff'; g.fillRect(-2, -8, 1.5, 5); break;
    case 'battery': g.fillStyle = lg(g, -12, 0, 12, 0, [[0, '#3a3e42'], [1, '#1a1c1e']]); g.beginPath(); g.roundRect(-13, -7, 24, 14, 2); g.fill(); g.strokeStyle = '#0c0c0c'; g.lineWidth = 1.2; g.stroke(); g.fillStyle = '#8a8e92'; g.fillRect(11, -3, 3, 6); g.fillStyle = '#7fe0ff'; for (let k = 0; k < 3; k++) g.fillRect(-10 + k * 7, -4, 5, 8); break;
  }
}
function drawThrowIcon(g, id) {
  switch (id) {
    case 'frag': case 'shock': g.fillStyle = lg(g, -9, -9, 9, 11, [[0, id === 'frag' ? '#7a8a5a' : '#5a7a9a'], [1, '#1a2010']]); g.beginPath(); g.ellipse(0, 3, 9, 11, 0, 0, TAU); g.fill(); g.strokeStyle = '#0c0c08'; g.lineWidth = 1.2; g.stroke(); g.strokeStyle = 'rgba(0,0,0,0.4)'; for (let k = -1; k <= 1; k++) { g.beginPath(); g.moveTo(-9, 3 + k * 5); g.lineTo(9, 3 + k * 5); g.stroke(); } g.fillStyle = '#5a5e62'; g.fillRect(-3, -11, 6, 4); g.strokeStyle = '#c8ccd0'; g.lineWidth = 1.2; g.beginPath(); g.arc(6, -10, 3, 0, TAU); g.stroke(); if (id === 'shock') { g.strokeStyle = '#8fe0ff'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(1, -3); g.lineTo(-2, 3); g.lineTo(2, 3); g.lineTo(-1, 10); g.stroke(); } break;
    case 'molotov': g.fillStyle = 'rgba(120,180,90,0.75)'; g.beginPath(); g.moveTo(-3, -7); g.lineTo(-7, 0); g.lineTo(-7, 13); g.lineTo(7, 13); g.lineTo(7, 0); g.lineTo(3, -7); g.closePath(); g.fill(); g.strokeStyle = '#1a2a0a'; g.lineWidth = 1.2; g.stroke(); g.fillStyle = '#ffb347'; g.fillRect(-6, 5, 12, 7); g.fillStyle = '#d8c8a8'; g.fillRect(-2, -12, 4, 6); g.fillStyle = rg(g, 0, -14, 0, 6, [[0, '#fff2b0'], [0.5, '#ff7a2a'], [1, 'rgba(255,60,0,0)']]); g.beginPath(); g.arc(0, -14, 6, 0, TAU); g.fill(); break;
    case 'ice': case 'grav': { const c = id === 'ice' ? ['#ffffff', '#9fe0ff', '#2a5a7a'] : ['#e8d0ff', '#7a3ac8', '#1a0a2a']; g.fillStyle = rg(g, -3, -3, 1, 12, [[0, c[0]], [0.5, c[1]], [1, c[2]]]); g.beginPath(); g.arc(0, 0, 12, 0, TAU); g.fill(); g.strokeStyle = c[2]; g.lineWidth = 1.2; g.stroke(); if (id === 'grav') { g.strokeStyle = 'rgba(255,255,255,0.7)'; g.lineWidth = 1.2; g.beginPath(); g.ellipse(0, 0, 15, 5, 0.4, 0, TAU); g.stroke(); } else { g.strokeStyle = '#fff'; g.lineWidth = 1.2; for (let k = 0; k < 3; k++) { const a = k / 3 * Math.PI; g.beginPath(); g.moveTo(Math.cos(a) * 8, Math.sin(a) * 8); g.lineTo(-Math.cos(a) * 8, -Math.sin(a) * 8); g.stroke(); } } break; }
    case 'acid': g.fillStyle = 'rgba(200,255,120,0.45)'; g.beginPath(); g.arc(0, 4, 10, 0, TAU); g.fill(); g.fillStyle = '#9be15d'; g.beginPath(); g.arc(0, 6, 8, 0, Math.PI); g.fill(); g.strokeStyle = '#3a5a1a'; g.lineWidth = 1.2; g.beginPath(); g.arc(0, 4, 10, 0, TAU); g.stroke(); g.fillStyle = '#c8ccd0'; g.fillRect(-3, -12, 6, 8); g.fillStyle = '#5a3a22'; g.fillRect(-3.5, -14, 7, 3); break;
    case 'emp': g.fillStyle = lg(g, -12, -6, 12, 6, [[0, '#6a7278'], [1, '#1e2226']]); g.beginPath(); g.ellipse(0, 0, 13, 8, 0, 0, TAU); g.fill(); g.strokeStyle = '#0c0c0c'; g.lineWidth = 1.2; g.stroke(); g.fillStyle = '#7fe0ff'; g.beginPath(); g.arc(0, 0, 4, 0, TAU); g.fill(); g.strokeStyle = '#7fe0ff'; g.lineWidth = 1; g.beginPath(); g.arc(0, 0, 8, -0.6, 0.6); g.stroke(); g.beginPath(); g.arc(0, 0, 8, Math.PI - 0.6, Math.PI + 0.6); g.stroke(); break;
    case 'flare': g.save(); g.rotate(-0.6); g.fillStyle = '#e0403a'; g.fillRect(-4, -12, 8, 22); g.strokeStyle = '#3a0a08'; g.lineWidth = 1.2; g.strokeRect(-4, -12, 8, 22); g.fillStyle = '#fff'; g.fillRect(-4, -4, 8, 2); g.fillStyle = rg(g, 0, -14, 0, 7, [[0, '#fff'], [0.4, '#ff6a50'], [1, 'rgba(255,60,40,0)']]); g.beginPath(); g.arc(0, -14, 7, 0, TAU); g.fill(); g.restore(); break;
    case 'sticky': g.fillStyle = lg(g, -10, -10, 10, 10, [[0, '#8a7a5a'], [1, '#2a2010']]); g.beginPath(); g.arc(0, 0, 10, 0, TAU); g.fill(); g.strokeStyle = '#0c0a06'; g.lineWidth = 1.2; g.stroke(); g.fillStyle = 'rgba(200,255,120,0.7)'; for (let k = 0; k < 5; k++) { const a = k / 5 * TAU; g.beginPath(); g.arc(Math.cos(a) * 10, Math.sin(a) * 10, 2.5, 0, TAU); g.fill(); } g.fillStyle = '#ff5a5a'; g.beginPath(); g.arc(0, 0, 3, 0, TAU); g.fill(); break;
    case 'smoke': g.fillStyle = lg(g, -8, -12, 8, 12, [[0, '#9aa0a6'], [1, '#3a3e42']]); g.beginPath(); g.roundRect(-8, -10, 16, 22, 3); g.fill(); g.strokeStyle = '#0c0c0c'; g.lineWidth = 1.2; g.stroke(); g.fillStyle = 'rgba(220,220,220,0.8)'; for (const [x, y, r] of [[-4, -14, 4], [3, -15, 5], [8, -11, 3]]) { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); } break;
  }
}
const ICON_CACHE = {};
function itemIcon(it, size) {
  size = size || 36;
  const key = it.k + ':' + it.b + ':' + size; if (ICON_CACHE[key]) return ICON_CACHE[key];
  const c = mk(size, size, (g) => {
    g.translate(size / 2, size / 2); const s = size / 40; g.scale(s, s);
    switch (it.k) {
      case 'wpn': if (GUN[it.b]) { g.rotate(-0.25); drawGunSide(g, it.b, 0.95); } else drawAutoEmblem(g, it.b); break;
      case 'arm': drawArmorIcon(g, it.b); break;
      case 'med': drawMedIcon(g, it.b); break;
      case 'thr': drawThrowIcon(g, it.b); break;
      case 'pack': { const col = { pack1: '#6a5a3a', pack2: '#4a5a3a', pack3: '#5a3a7a' }[it.b]; g.fillStyle = lg(g, -12, -14, 12, 14, [[0, col], [1, '#1a140c']]); g.beginPath(); g.roundRect(-12, -12, 24, 26, 6); g.fill(); g.strokeStyle = '#0c0a06'; g.lineWidth = 1.5; g.stroke(); g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.roundRect(-8, 2, 16, 10, 3); g.fill(); g.strokeStyle = '#c8913a'; g.lineWidth = 2; g.beginPath(); g.arc(0, -12, 6, Math.PI, 0); g.stroke(); g.fillStyle = '#c8913a'; g.fillRect(-2, 0, 4, 3); break; }
      case 'bp': { g.fillStyle = lg(g, -14, -12, 14, 12, [[0, '#3a7ad0'], [1, '#14305a']]); g.beginPath(); g.roundRect(-14, -11, 28, 22, 2); g.fill(); g.strokeStyle = '#0a1a30'; g.lineWidth = 1.5; g.stroke(); g.strokeStyle = 'rgba(200,230,255,0.8)'; g.lineWidth = 1; g.strokeRect(-10, -7, 20, 14); g.beginPath(); g.moveTo(-6, 4); g.lineTo(-2, -3); g.lineTo(3, 2); g.lineTo(7, -4); g.stroke(); g.beginPath(); g.arc(-5, -2, 2.5, 0, TAU); g.stroke(); g.fillStyle = '#ffd36a'; g.fillRect(9, -13, 5, 5); break; }
      case 'mod': case 'tmod': { const col = it.k === 'tmod' ? '#c27aff' : '#7fe0ff'; g.fillStyle = lg(g, -11, -11, 11, 11, [[0, '#3a3e42'], [1, '#141618']]); poly(g, it.k === 'tmod' ? [[0, -13], [12, -6], [12, 7], [0, 13], [-12, 7], [-12, -6]] : [[-11, -11], [11, -11], [11, 11], [-11, 11]]); g.fill(); g.strokeStyle = col; g.lineWidth = 1.6; g.stroke(); g.strokeStyle = 'rgba(255,211,106,0.8)'; g.lineWidth = 1; for (let k = -1; k <= 1; k++) { g.beginPath(); g.moveTo(-6, k * 4); g.lineTo(6, k * 4); g.stroke(); } g.fillStyle = col; g.beginPath(); g.arc(0, 0, 3, 0, TAU); g.fill(); break; }
    }
  });
  return ICON_CACHE[key] = c;
}
// 손에 든 총 (탑다운, 오른쪽이 정면 · 손 위치 기준)
function buildGunHeld() {
  for (const id in GUN_LOOK) {
    if (id === 'scatter' && HUMAN.wep.scatter) continue;
    HUMAN.wep[id] = mk(90, 80, (g) => { g.translate(40, 40); g.translate(16, 5); drawGunSide(g, id, 0.62); });
  }
  // 판타지 장비: 손 옆에 떠 있는 문양
  for (const id in AUTO) if (!HUMAN.wep[id]) HUMAN.wep[id] = mk(80, 80, (g) => { g.translate(40, 40); g.translate(20, 6); g.scale(0.38, 0.38); drawAutoEmblem(g, id); });
}
// ---------- 바닥 아이템 · 탄약 ----------
function drawItemPickup(c, p) {
  const it = p.item, bob = Math.sin(p.t * 4 + p.x) * 2, col = itemCol(it);
  c.globalCompositeOperation = 'lighter'; glow(c, p.x, p.y + bob, 16 + (it.r || 0) * 4, hexA(it.k === 'bp' ? '#6ab0ff' : col, 0.35 + (it.r || 0) * 0.08)); c.globalCompositeOperation = 'source-over';
  if ((it.r || 0) >= 2 || it.k === 'bp') { c.strokeStyle = hexA(it.k === 'bp' ? '#6ab0ff' : col, 0.5); c.lineWidth = 2; c.beginPath(); c.moveTo(p.x, p.y - 10); c.lineTo(p.x, p.y - 60 - (it.r || 0) * 12); c.stroke(); }
  const ic = itemIcon(it, 30); c.drawImage(ic, p.x - 15, p.y - 15 + bob, 30, 30);
  if (G.cam.z > 0.55 && d2(p.x, p.y, S.player.x, S.player.y) < 260 * 260) { c.font = 'bold 11px "Noto Sans KR",sans-serif'; c.textAlign = 'center'; c.lineWidth = 3; c.strokeStyle = 'rgba(0,0,0,0.85)'; const tx = itemName(it) + (it.n > 1 ? ' ×' + it.n : ''); c.strokeText(tx, p.x, p.y - 20); c.fillStyle = it.k === 'bp' ? '#9fd0ff' : col; c.fillText(tx, p.x, p.y - 20); }
}
function drawAmmoPickup(c, p) {
  const A = AMMO[p.a], bob = Math.sin(p.t * 5 + p.x) * 2;
  c.fillStyle = 'rgba(0,0,0,0.4)'; c.fillRect(p.x - 7, p.y - 3, 16, 10);
  c.fillStyle = '#3a3a2a'; c.fillRect(p.x - 8, p.y - 6 + bob, 16, 11); c.strokeStyle = '#111'; c.lineWidth = 1; c.strokeRect(p.x - 8, p.y - 6 + bob, 16, 11);
  c.fillStyle = A.col; for (let k = 0; k < 3; k++) c.fillRect(p.x - 6 + k * 4.5, p.y - 9 + bob, 3, 5);
}
// ---------- 투사체 ----------
function drawProj2(c, b) {
  const a = Math.atan2(b.vy, b.vx);
  switch (b.kind) {
    case 'slug': c.fillStyle = '#ffe2a0'; c.beginPath(); c.arc(b.x, b.y, 4, 0, TAU); c.fill(); c.strokeStyle = 'rgba(255,200,120,0.7)'; c.lineWidth = 4; c.beginPath(); c.moveTo(b.x - b.vx * 0.03, b.y - b.vy * 0.03); c.lineTo(b.x, b.y); c.stroke(); return true;
    case 'snipe': c.strokeStyle = 'rgba(255,255,220,0.95)'; c.lineWidth = 3; c.beginPath(); c.moveTo(b.x - b.vx * 0.03, b.y - b.vy * 0.03); c.lineTo(b.x, b.y); c.stroke(); return true;
    case 'harpoon': c.strokeStyle = '#d8dce0'; c.lineWidth = 3; c.beginPath(); c.moveTo(b.x - Math.cos(a) * 22, b.y - Math.sin(a) * 22); c.lineTo(b.x, b.y); c.stroke(); c.fillStyle = '#fff'; poly(c, [[b.x + Math.cos(a) * 6, b.y + Math.sin(a) * 6], [b.x + Math.cos(a + 2.5) * 6, b.y + Math.sin(a + 2.5) * 6], [b.x + Math.cos(a - 2.5) * 6, b.y + Math.sin(a - 2.5) * 6]]); c.fill(); return true;
    case 'rocket': { const L = b.big ? 16 : 10; c.fillStyle = '#d8dce0'; c.save(); c.translate(b.x, b.y); c.rotate(a); c.fillRect(-L, -b.r * 0.45, L, b.r * 0.9); c.fillStyle = '#e0403a'; c.beginPath(); c.moveTo(0, -b.r * 0.45); c.lineTo(b.r * 0.8, 0); c.lineTo(0, b.r * 0.45); c.fill(); c.restore(); glow(c, b.x - Math.cos(a) * L, b.y - Math.sin(a) * L, b.big ? 14 : 9, 'rgba(255,170,60,0.8)'); if (Math.random() < 0.6) G.fx.push({ k: 'smoke', x: b.x - Math.cos(a) * L, y: b.y - Math.sin(a) * L, vx: 0, vy: 0, t: 0.6, t0: 0.6, r: b.big ? 7 : 4, col: 'rgba(160,150,140,0.45)' }); return true; }
    case 'ice': case 'icelance': { c.fillStyle = '#e8fbff'; c.save(); c.translate(b.x, b.y); c.rotate(a); const L = b.kind === 'icelance' ? 22 : 11; poly(c, [[L * 0.5, 0], [-L * 0.5, -3], [-L * 0.3, 0], [-L * 0.5, 3]]); c.fill(); c.restore(); glow(c, b.x, b.y, b.kind === 'icelance' ? 16 : 9, 'rgba(160,230,255,0.6)'); return true; }
    case 'ghost': glow(c, b.x, b.y, 14, 'rgba(194,122,255,0.75)'); glow(c, b.x - b.vx * 0.03, b.y - b.vy * 0.03, 9, 'rgba(194,122,255,0.35)'); glow(c, b.x, b.y, 5, 'rgba(255,240,255,1)'); return true;
    case 'crystal': c.fillStyle = '#c8f0ff'; c.save(); c.translate(b.x, b.y); c.rotate(a); poly(c, [[6, 0], [0, -2.5], [-5, 0], [0, 2.5]]); c.fill(); c.restore(); glow(c, b.x, b.y, 7, 'rgba(160,230,255,0.5)'); return true;
  }
  return false;
}
// ---------- 월드 위 장비 효과 (투사체 다음에 그린다) ----------
function drawEquipWorld(c, v) {
  const P = S.player;
  // 장판 · 영역
  for (const z of G.zones) {
    const k = z.t / z.t0;
    switch (z.k) {
      case 'thorn': c.fillStyle = `rgba(60,90,30,${0.35 * Math.min(1, k * 3)})`; c.beginPath(); c.arc(z.x, z.y, z.r, 0, TAU); c.fill(); c.fillStyle = z.venom ? '#b8ff5a' : '#c8b890'; for (let i = 0; i < 9; i++) { const a = i * 2.4 + z.x, rr = z.r * ((i * 37) % 100) / 110, x = z.x + Math.cos(a) * rr, y = z.y + Math.sin(a) * rr, h = 8 + (i % 3) * 4; poly(c, [[x - 3, y], [x, y - h * Math.min(1, (1 - k) * 8 + 0.2)], [x + 3, y]]); c.fill(); } break;
      case 'acid': c.fillStyle = `rgba(150,220,60,${0.28 * Math.min(1, k * 4)})`; c.beginPath(); c.arc(z.x, z.y, z.r, 0, TAU); c.fill(); c.fillStyle = `rgba(220,255,150,${0.4 * k})`; for (let i = 0; i < 4; i++) { const a = G.t * 2 + i * 1.7; c.beginPath(); c.arc(z.x + Math.cos(a) * z.r * 0.5, z.y + Math.sin(a * 1.3) * z.r * 0.4, 3, 0, TAU); c.fill(); } break;
      case 'icefloor': c.fillStyle = `rgba(190,240,255,${0.3 * k})`; c.beginPath(); c.arc(z.x, z.y, z.r, 0, TAU); c.fill(); break;
      case 'smoke': for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + G.t * 0.2, rr = z.r * 0.55; c.fillStyle = `rgba(170,170,165,${0.32 * Math.min(1, k * 3)})`; c.beginPath(); c.arc(z.x + Math.cos(a) * rr, z.y + Math.sin(a) * rr, z.r * 0.55, 0, TAU); c.fill(); } break;
      case 'grav': c.globalCompositeOperation = 'lighter'; glow(c, z.x, z.y, 30 + Math.sin(G.t * 10) * 4, 'rgba(194,122,255,0.8)'); c.strokeStyle = 'rgba(194,122,255,0.4)'; c.lineWidth = 2; for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(z.x, z.y, z.r * ((G.t * 0.8 + i / 3) % 1), 0, TAU); c.stroke(); } c.globalCompositeOperation = 'source-over'; break;
      case 'time': c.strokeStyle = `rgba(255,211,106,${0.6 * k + 0.2})`; c.lineWidth = 2; c.setLineDash([10, 8]); c.lineDashOffset = G.t * 20; c.beginPath(); c.arc(z.x, z.y, z.r, 0, TAU); c.stroke(); c.setLineDash([]); c.fillStyle = 'rgba(255,211,106,0.08)'; c.fill(); break;
      case 'flare': c.globalCompositeOperation = 'lighter'; glow(c, z.x, z.y, 22 + Math.random() * 6, 'rgba(255,80,60,0.9)'); c.globalCompositeOperation = 'source-over'; break;
      case 'quake': case 'bellring': case 'sonic': case 'mend': case 'emp': { const col = z.k === 'quake' ? '210,190,150' : z.k === 'mend' ? '124,214,124' : z.k === 'sonic' ? (z.dis ? '255,140,90' : '127,224,255') : '143,224,255'; c.strokeStyle = `rgba(${col},${k * 0.7})`; c.lineWidth = z.k === 'quake' ? 6 : 3; c.beginPath(); c.arc(z.x, z.y, z.r * (1 - k * 0.6), 0, TAU); c.stroke(); break; }
      case 'crack': { c.strokeStyle = `rgba(30,16,8,${0.9 * k})`; c.lineWidth = 6; c.beginPath(); c.moveTo(z.x, z.y); for (let t = 0; t <= 1; t += 0.1) { const x = z.x + Math.cos(z.a) * z.len * t + Math.cos(z.a + Math.PI / 2) * Math.sin(t * 17) * 8, y = z.y + Math.sin(z.a) * z.len * t + Math.sin(z.a + Math.PI / 2) * Math.sin(t * 17) * 8; c.lineTo(x, y); } c.stroke(); c.strokeStyle = `rgba(255,150,60,${0.5 * k})`; c.lineWidth = 2; c.stroke(); break; }
    }
  }
  // 지뢰 비행 (살포기)
  for (const m of G.mines) if (m.fly && m.fly.t < 1) { m.fly.t += 0.05; }
  // 작살 케이블
  c.lineWidth = 1.5;
  for (const t of G.tethers) { if (t.e.dead) continue; const sx = t.s ? t.s.x : P.x, sy = t.s ? t.s.y : P.y; c.strokeStyle = t.e.condT > 0 ? 'rgba(143,224,255,0.8)' : 'rgba(200,190,170,0.7)'; c.beginPath(); c.moveTo(sx, sy); c.quadraticCurveTo((sx + t.e.x) / 2, (sy + t.e.y) / 2 + 20, t.e.x, t.e.y); c.stroke(); }
  // 차크람
  for (const k of G.chakrams) if (k.cx !== undefined) { c.save(); c.translate(k.cx, k.cy); c.rotate(k.ph); c.strokeStyle = '#e8eef4'; c.lineWidth = 3; c.beginPath(); c.arc(0, 0, 11, 0, TAU); c.stroke(); c.fillStyle = '#e8eef4'; for (let i = 0; i < 4; i++) { const a = i / 4 * TAU; poly(c, [[Math.cos(a) * 11, Math.sin(a) * 11], [Math.cos(a + 0.5) * 17, Math.sin(a + 0.5) * 17], [Math.cos(a + 0.6) * 11, Math.sin(a + 0.6) * 11]]); c.fill(); } c.restore(); c.globalCompositeOperation = 'lighter'; glow(c, k.cx, k.cy, 18, 'rgba(160,200,255,0.4)'); c.globalCompositeOperation = 'source-over'; }
  // 투척물
  for (const g of G.thrown) { const h = g.h || 0; c.fillStyle = 'rgba(0,0,0,0.35)'; c.beginPath(); c.ellipse(g.x, g.y, 6, 3, 0, 0, TAU); c.fill(); const ic = itemIcon({ k: 'thr', b: g.id }, 22); c.drawImage(ic, g.x - 11, g.y - 11 - h, 22, 22); if (g.landed && g.fuse > 0 && (G.t * 8 | 0) % 2) { c.fillStyle = '#ff5a5a'; c.beginPath(); c.arc(g.x, g.y - 14, 2.5, 0, TAU); c.fill(); } }
  // 표식 (지휘탑 · 공허)
  for (const e of G.enemies) {
    if (e.dead || e.x < v.x0 - 50 || e.x > v.x1 + 50 || e.y < v.y0 - 50 || e.y > v.y1 + 50) continue;
    if (e.tmark > 0) { c.strokeStyle = 'rgba(255,90,90,0.85)'; c.lineWidth = 2; const r = e.r + 8; c.beginPath(); c.arc(e.x, e.y, r, 0, TAU); c.moveTo(e.x - r - 5, e.y); c.lineTo(e.x - r + 4, e.y); c.moveTo(e.x + r - 4, e.y); c.lineTo(e.x + r + 5, e.y); c.stroke(); }
    if (e.voidN > 0) { c.fillStyle = '#c27aff'; for (let i = 0; i < e.voidN; i++) { c.beginPath(); c.arc(e.x - (e.voidN - 1) * 4 + i * 8, e.y - e.r - 12, 2.5, 0, TAU); c.fill(); } }
    if (e.pinT > 0 || e.stunT > 0) { c.fillStyle = '#ffd36a'; c.font = 'bold 10px sans-serif'; c.textAlign = 'center'; c.fillText(e.stunT > 0 ? '★' : '⚓', e.x, e.y - e.r - 4); }
    if (e.corrT > 0) { c.fillStyle = 'rgba(180,255,90,0.5)'; c.beginPath(); c.arc(e.x, e.y + e.r * 0.4, e.r * 0.6, 0, TAU); c.fill(); }
  }
  // 수정 정령 · 영혼
  for (let s = 0; s < 2; s++) {
    const it = S.inv.eq.w[s]; if (!it) continue; const w = G.wrt[it.uid]; if (!w) continue;
    if (it.b === 'sprite' && w.pets) for (const p of w.pets) { c.globalCompositeOperation = 'lighter'; glow(c, p.x, p.y, 16, 'rgba(160,230,255,0.45)'); c.globalCompositeOperation = 'source-over'; const ic = itemIcon({ k: 'wpn', b: 'sprite' }, 26); c.drawImage(ic, p.x - 13, p.y - 13 + Math.sin(G.t * 4) * 2, 26, 26); }
    if (it.b === 'lantern' && w.souls) { c.globalCompositeOperation = 'lighter'; for (let i = 0; i < w.souls; i++) { const a = (w._la || G.t * 2) + i / w.souls * TAU, R = it.sp === 'legion' ? 55 : 26; glow(c, P.x + Math.cos(a) * R, P.y + Math.sin(a) * R * (it.sp === 'legion' ? 1 : 0.5) - (it.sp === 'legion' ? 0 : 30), 6, 'rgba(194,122,255,0.8)'); } c.globalCompositeOperation = 'source-over'; }
  }
  // 전리품 가방
  for (const b of S.lootBags) {
    if (b.x < v.x0 - 40 || b.x > v.x1 + 40 || b.y < v.y0 - 40 || b.y > v.y1 + 40) continue;
    c.globalCompositeOperation = 'lighter'; glow(c, b.x, b.y, 34 + Math.sin(G.t * 3) * 5, 'rgba(255,90,90,0.4)'); c.globalCompositeOperation = 'source-over';
    c.drawImage(itemIcon({ k: 'pack', b: 'pack2' }, 34), b.x - 17, b.y - 17, 34, 34);
    c.font = 'bold 11px "Noto Sans KR",sans-serif'; c.textAlign = 'center'; c.lineWidth = 3; c.strokeStyle = '#000'; const t = `전리품 가방 (${b.items.length}) · ${Math.max(0, Math.ceil((b.exp - S.time) / 60))}분`; c.strokeText(t, b.x, b.y - 24); c.fillStyle = '#ff9a8a'; c.fillText(t, b.x, b.y - 24);
  }
  // 회복품 사용 진행
  if ((P._useT || 0) > 0) { const k = 1 - P._useT / P._useT0; c.strokeStyle = 'rgba(0,0,0,0.6)'; c.lineWidth = 5; c.beginPath(); c.arc(P.x, P.y - 34, 10, 0, TAU); c.stroke(); c.strokeStyle = '#7cd67c'; c.lineWidth = 3; c.beginPath(); c.arc(P.x, P.y - 34, 10, -Math.PI / 2, -Math.PI / 2 + TAU * k); c.stroke(); }
  if ((P._shield || 0) > 1) { c.strokeStyle = `rgba(120,170,255,${0.25 + P._shield / 120})`; c.lineWidth = 2; c.beginPath(); c.arc(P.x, P.y, 22, 0, TAU); c.stroke(); }
}
// 크로스헤어 · 저격 조준선 (월드 좌표)
function drawCrosshair(c) {
  const P = S.player; if (P._down || G.build || anyModal() || G.invOpen) return;
  const g = handGun(), mw = screenToWorld(INPUT.mx, INPUT.my);
  if (!g) { // 자동 장비만: 대상 방향 표시
    return;
  }
  const d = GUN[g.b], st = gunStats(g), r = wrt(g), ok = !gunBlocked() && g.mag > 0 && !P._rl;
  const aim = Math.atan2(mw.y - P.y, mw.x - P.x);
  if (d.laser || d.mode === 'charge') { c.strokeStyle = d.laser ? 'rgba(255,60,60,0.45)' : `rgba(143,224,255,${0.25 + (r.charge || 0)})`; c.lineWidth = d.laser ? 1.2 : 2 + (r.charge || 0) * 4; c.beginPath(); c.moveTo(P.x + Math.cos(aim) * 24, P.y + Math.sin(aim) * 24); const L = d.laser ? 1050 : d.range; c.lineTo(P.x + Math.cos(aim) * L, P.y + Math.sin(aim) * L); c.stroke(); }
  if (d.lob) { const L = Math.min(d.lob, Math.hypot(mw.x - P.x, mw.y - P.y)); c.strokeStyle = 'rgba(255,180,80,0.6)'; c.lineWidth = 2; c.beginPath(); c.arc(P.x + Math.cos(aim) * L, P.y + Math.sin(aim) * L, d.splash * (g.sp === 'focus' ? 0.7 : 1), 0, TAU); c.stroke(); }
  const dist = Math.hypot(mw.x - P.x, mw.y - P.y), spread = (st.spread || 0) * (1 + P._recoil * 1.5) + (g.b === 'scatter' ? 0 : 0.015), R = Math.max(7, Math.min(60, dist * Math.tan(spread / 2) + 6)) / G.cam.z * Math.min(1, G.cam.z * 1.2);
  c.strokeStyle = ok ? 'rgba(255,240,200,0.95)' : 'rgba(255,90,90,0.9)'; c.lineWidth = 2 / G.cam.z;
  for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + Math.PI / 4; c.beginPath(); c.moveTo(mw.x + Math.cos(a) * R, mw.y + Math.sin(a) * R); c.lineTo(mw.x + Math.cos(a) * (R + 6 / G.cam.z), mw.y + Math.sin(a) * (R + 6 / G.cam.z)); c.stroke(); }
  c.fillStyle = ok ? '#fff' : '#ff5a5a'; c.beginPath(); c.arc(mw.x, mw.y, 1.8 / G.cam.z, 0, TAU); c.fill();
  // 재장전 · 과열 · 탄창
  const fs = 11 / G.cam.z; c.font = `bold ${fs}px "Noto Sans KR",sans-serif`; c.textAlign = 'left'; c.lineWidth = 3 / G.cam.z; c.strokeStyle = '#000';
  let tx = P._rl ? '재장전…' : g.mag <= 0 ? (S.inv.ammo[d.ammo] > 0 ? '재장전 필요' : '탄약 없음') : `${g.mag}/${st.mag}`;
  if (r.oh > 0) tx = '과열'; if (d.mode === 'charge' && r.charge > 0) tx = `충전 ${Math.round(r.charge / (g.sp === 'over' ? 1.6 : d.chargeT) * 100)}%`;
  c.strokeText(tx, mw.x + R + 8 / G.cam.z, mw.y + 4 / G.cam.z); c.fillStyle = g.mag <= 0 || r.oh > 0 ? '#ff8a6a' : '#ffe8b0'; c.fillText(tx, mw.x + R + 8 / G.cam.z, mw.y + 4 / G.cam.z);
  if (P._rl) { const k = 1 - P._rl.t / P._rl.t0; c.strokeStyle = '#ffd36a'; c.lineWidth = 2.5 / G.cam.z; c.beginPath(); c.arc(mw.x, mw.y, R + 10 / G.cam.z, -Math.PI / 2, -Math.PI / 2 + TAU * k); c.stroke(); }
  if (d.heat && r.heat > 1) { c.fillStyle = 'rgba(0,0,0,0.6)'; c.fillRect(mw.x - 16 / G.cam.z, mw.y + R + 6 / G.cam.z, 32 / G.cam.z, 4 / G.cam.z); c.fillStyle = r.oh > 0 ? '#ff5a3a' : '#ffb347'; c.fillRect(mw.x - 16 / G.cam.z, mw.y + R + 6 / G.cam.z, 32 / G.cam.z * Math.min(1, r.heat / 100), 4 / G.cam.z); }
}
