'use strict';
// ============================================================
// 사람 캐릭터 — 지휘관 · 주민 · 생존자 (미리 그린 레이어 스프라이트)
// 탑다운 시점, 오른쪽(+x)을 바라보는 기준. 다리는 이동 방향, 상체는 조준 방향.
// ============================================================
const HUMAN = {};
const SKIN = ['#e8c4a0', '#d6a87e', '#b98660', '#8a5c3c', '#f0d2b4'];
const HAIR = ['#2a1d14', '#5a3a22', '#8a5a2a', '#c8a060', '#1a1a1e', '#7a2a1a', '#d8d0c4'];

function buildHumanSprites() {
  // ---------- 지휘관: 망토 3프레임 ----------
  HUMAN.cape = [0, 1, 2].map(f => mk(80, 80, (g) => {
    g.translate(40, 40);
    const w = (f - 1) * 2.2;
    const path = () => {
      g.beginPath(); g.moveTo(1, -12);
      g.bezierCurveTo(-8, -16, -17, -15 + w, -22, -10 + w * 1.4);
      g.lineTo(-25, -4 + w); g.lineTo(-23, 0 + w * 0.5); g.lineTo(-26, 4 + w); g.lineTo(-22, 10 - w * 1.2);
      g.bezierCurveTo(-17, 15 - w, -8, 16, 1, 12); g.closePath();
    };
    g.fillStyle = 'rgba(0,0,0,0.25)'; g.save(); g.translate(2, 3); path(); g.fill(); g.restore();
    path(); g.fillStyle = lg(g, -30, 0, 2, 0, [[0, '#3a1410'], [0.55, '#6e2418'], [1, '#8a3020']]); g.fill();
    g.strokeStyle = '#1a0806'; g.lineWidth = 1.4; g.stroke();
    // 주름
    g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 1.2;
    for (const yy of [-6, 0, 6]) { g.beginPath(); g.moveTo(-6, yy * 0.8); g.quadraticCurveTo(-14, yy + w * 0.4, -21, yy * 1.2 + w * 0.6); g.stroke(); }
    // 황동 테두리 + 문장
    g.save(); path(); g.clip(); g.strokeStyle = '#c8913a'; g.lineWidth = 2.2;
    g.beginPath(); g.moveTo(-22, -10 + w * 1.4); g.lineTo(-25, -4 + w); g.lineTo(-23, 0 + w * 0.5); g.lineTo(-26, 4 + w); g.lineTo(-22, 10 - w * 1.2); g.stroke(); g.restore();
    g.fillStyle = 'rgba(255,200,110,0.55)'; poly(g, [[-18, 0 + w * 0.3], [-15, -2.8], [-12, 0], [-15, 2.8]]); g.fill();
    // 목도리 꼬리
    g.fillStyle = '#c0391f'; g.beginPath(); g.moveTo(-4, 3); g.quadraticCurveTo(-12, 6 + w * 2, -19, 8 + w * 2.6); g.lineTo(-17.5, 10.5 + w * 2.6); g.quadraticCurveTo(-10, 9 + w * 2, -4, 6.5); g.closePath(); g.fill();
    g.strokeStyle = '#5a1408'; g.lineWidth = 0.8; g.stroke();
  }));
  // ---------- 지휘관: 상체(배낭·갑옷·견갑·팔·머리) ----------
  HUMAN.body = mk(80, 80, (g) => {
    g.translate(40, 40);
    // 증기 배낭: 강철 탱크 1개 + 황동 띠 + 노심
    g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.roundRect(-18, -7, 10, 15, 3); g.fill();
    g.fillStyle = lg(g, -18, -7, -8, 7, [[0, '#8a949c'], [0.5, '#4a5258'], [1, '#22282c']]); g.beginPath(); g.roundRect(-19, -7.5, 10, 15, 3.5); g.fill();
    g.strokeStyle = '#111518'; g.lineWidth = 1; g.stroke();
    g.fillStyle = '#c8913a'; g.fillRect(-16.5, -7.5, 2, 15);
    g.fillStyle = rg(g, -12.5, 0, 0, 4, [[0, '#fff2c0'], [0.45, '#ffa040'], [1, '#7a2a08']]); g.beginPath(); g.arc(-12.5, 0, 2.6, 0, TAU); g.fill();
    g.strokeStyle = '#6a6e70'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(-11, -6.5); g.quadraticCurveTo(-7, -10, -3, -9.5); g.stroke();
    // 팔 (가죽 소매 + 장갑)
    for (const s of [-1, 1]) {
      const hy = s > 0 ? 5 : 6.5;
      g.strokeStyle = '#1e1a16'; g.lineWidth = 5; g.beginPath(); g.moveTo(1, s * 9.5); g.quadraticCurveTo(8, s * 9, 12, s * hy); g.stroke();
      g.strokeStyle = '#4a3a2a'; g.lineWidth = 3.2; g.stroke();
      g.fillStyle = '#2a2420'; g.beginPath(); g.arc(12.6, s * hy, 2.6, 0, TAU); g.fill(); g.fillStyle = '#c8913a'; g.fillRect(10.2, s * hy - 0.6, 1.6, 1.2);
    }
    // 코트 몸통 + 흉갑
    g.fillStyle = lg(g, -9, -11, 9, 11, [[0, '#5a4636'], [1, '#2a1e16']]); ell(g, -1, 0, 9, 11.5); g.fill(); g.strokeStyle = '#120c08'; g.lineWidth = 1.3; g.stroke();
    g.fillStyle = rg(g, 3, -3, 1, 10, [[0, '#b8c2ca'], [0.6, '#6a747c'], [1, '#2a3036']]); ell(g, 2, 0, 6.5, 8.5); g.fill(); g.strokeStyle = '#121518'; g.lineWidth = 1.1; g.stroke();
    g.strokeStyle = '#c8913a'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(-3, 0); g.lineTo(8, 0); g.stroke();
    // 견갑: 강철 판 + 황동 테두리
    for (const s of [-1, 1]) {
      g.fillStyle = rg(g, 1, s * 9.5, 0.5, 7, [[0, '#cfd6dc'], [0.6, '#6e7880'], [1, '#2a3036']]); ell(g, -0.5, s * 10.5, 6.5, 4.8, s * 0.15); g.fill();
      g.strokeStyle = '#c8913a'; g.lineWidth = 1.3; g.stroke();
      g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 0.9; g.beginPath(); g.ellipse(-1.5, s * 11.2, 4.6, 3, s * 0.15, 0, TAU); g.stroke();
      rivet(g, 3.2, s * 10, 0.9);
    }
    // 목도리 (뒤쪽만)
    g.fillStyle = '#b8341c'; g.beginPath(); g.arc(-0.5, 0, 7.4, Math.PI * 0.6, Math.PI * 1.4); g.arc(-0.5, 0, 4.5, Math.PI * 1.4, Math.PI * 0.6, true); g.closePath(); g.fill();
    // 투구: 건메탈 + 황동 볏 + 청록 바이저
    g.fillStyle = rg(g, 0, -2.5, 0.5, 7, [[0, '#8a949c'], [0.6, '#3e464c'], [1, '#1a1e22']]); g.beginPath(); g.arc(1.2, 0, 6.2, 0, TAU); g.fill();
    g.strokeStyle = '#0c0e10'; g.lineWidth = 1.1; g.stroke();
    g.fillStyle = lg(g, -5, 0, 4, 0, [[0, '#7a5420'], [1, '#f0c070']]); g.beginPath(); g.roundRect(-4.8, -1.1, 8.5, 2.2, 1.1); g.fill();
    g.fillStyle = '#081418'; g.beginPath(); g.arc(1.2, 0, 6.2, -0.8, 0.8); g.lineTo(3.8, 0); g.closePath(); g.fill();
    g.fillStyle = '#7ff0ff'; g.shadowColor = '#5fe0ff'; g.shadowBlur = 7; g.beginPath(); g.arc(1.2, 0, 5.6, -0.6, 0.6); g.lineTo(5.2, 0); g.closePath(); g.fill(); g.shadowBlur = 0;
    g.fillStyle = 'rgba(255,255,255,0.75)'; g.fillRect(5.8, -2.2, 0.9, 1.8);
    g.fillStyle = 'rgba(255,255,255,0.28)'; g.beginPath(); g.ellipse(-1, -2.6, 2.6, 1.4, -0.4, 0, TAU); g.fill();
  });
  // ---------- 무기 (손 위치 13,±5 에서 앞으로) ----------
  HUMAN.wep = {
    spear: mk(80, 80, (g) => { g.translate(40, 40);
      g.strokeStyle = '#3a2a18'; g.lineWidth = 3.2; g.beginPath(); g.moveTo(-2, 5); g.lineTo(30, 3); g.stroke();
      g.strokeStyle = '#c8913a'; g.lineWidth = 1.8; g.stroke();
      for (const x of [8, 14, 20]) { g.strokeStyle = '#7fe0ff'; g.lineWidth = 1.4; g.beginPath(); g.ellipse(x, 4.3 - x * 0.06, 1.2, 2.6, 0, 0, TAU); g.stroke(); }
      g.fillStyle = '#e8fbff'; g.shadowColor = '#7fe0ff'; g.shadowBlur = 8; poly(g, [[37, 2.6], [29, -0.4], [31, 3.2], [29, 6.4]]); g.fill(); g.shadowBlur = 0; }),
    scatter: mk(80, 80, (g) => { g.translate(40, 40);
      g.fillStyle = '#4a3020'; g.beginPath(); g.roundRect(2, 1.5, 10, 7, 2); g.fill();
      g.fillStyle = lg(g, 10, 0, 10, 10, [[0, '#7a8288'], [1, '#2a2e32']]); g.beginPath(); g.roundRect(10, 0, 16, 10, 2); g.fill(); g.strokeStyle = '#111'; g.lineWidth = 1; g.stroke();
      g.fillStyle = '#c8913a'; g.fillRect(13, -0.5, 2.5, 11); g.fillRect(20, -0.5, 2.5, 11);
      g.fillStyle = '#1a1a1a'; for (const y of [2, 5, 8]) { g.beginPath(); g.arc(26.5, y, 1.5, 0, TAU); g.fill(); } }),
    censer: mk(80, 80, (g) => { g.translate(40, 40);
      g.strokeStyle = '#8a7a5a'; g.lineWidth = 1.2; g.setLineDash([2, 1.5]); g.beginPath(); g.moveTo(13, 5); g.quadraticCurveTo(18, 9, 22, 7); g.stroke(); g.setLineDash([]);
      g.fillStyle = rg(g, 24, 7, 0, 9, [[0, 'rgba(255,200,90,0.8)'], [1, 'rgba(255,90,20,0)']]); g.beginPath(); g.arc(24, 7, 9, 0, TAU); g.fill();
      g.fillStyle = lg(g, 20, 3, 28, 11, [[0, '#f0c070'], [1, '#6a4210']]); g.beginPath(); g.arc(24, 7, 4.5, 0, TAU); g.fill(); g.strokeStyle = '#2a1806'; g.lineWidth = 1; g.stroke();
      g.fillStyle = '#ffe2a0'; g.fillRect(22.5, 5.5, 3, 3); }),
  };
  // ---------- 주민 (직업별 복장) ----------
  const style = {
    engineer:   { coat: '#c7772e', dark: '#6a3a12', hat: '#f0c040', hatK: 'hard', item: 'wrench' },
    gatherer:   { coat: '#7a5a3a', dark: '#3a2814', hat: '#5a4028', hatK: 'hood', item: 'sack' },
    guard:      { coat: '#4a5058', dark: '#1e2226', hat: '#6a7278', hatK: 'helm', item: 'rifle', band: '#e0503a' },
    scout:      { coat: '#4e6a34', dark: '#1e2a12', hat: '#3e5428', hatK: 'hood', item: 'goggles' },
    medic:      { coat: '#e6e2da', dark: '#8a8680', hat: '#f4f2ee', hatK: 'cap', item: 'kit', cross: true },
    researcher: { coat: '#5a4a7a', dark: '#2a2040', hat: null, hatK: 'hair', item: 'pad' },
    civ:        { coat: '#6a625a', dark: '#2e2a26', hat: null, hatK: 'hair', item: null },
    merchant:   { coat: '#8a3a22', dark: '#3a160c', hat: '#c8913a', hatK: 'cap', item: 'sack', band: '#e0b070' },
  };
  HUMAN.res = {};
  for (const k in style) HUMAN.res[k] = [0, 1, 2, 3].map(v => residentSprite(style[k], v));
}
function residentSprite(st, v) {
  return mk(48, 48, (g) => {
    g.translate(24, 24);
    const skin = SKIN[v % SKIN.length], hair = HAIR[(v * 3 + 1) % HAIR.length];
    // 등 장비
    if (st.item === 'sack') { g.fillStyle = lg(g, -15, -6, -6, 6, [[0, '#c8a870'], [1, '#6a5030']]); ell(g, -9, 0, 6, 7.5); g.fill(); g.strokeStyle = '#2a1a08'; g.lineWidth = 1; g.stroke(); g.strokeStyle = '#4a3418'; g.beginPath(); g.moveTo(-12, -4); g.lineTo(-6, 4); g.stroke(); }
    if (st.item === 'kit') { g.fillStyle = '#e6e2da'; g.beginPath(); g.roundRect(-13, -5, 7, 10, 1.5); g.fill(); g.strokeStyle = '#555'; g.lineWidth = 0.8; g.stroke(); }
    // 팔
    for (const s of [-1, 1]) { g.strokeStyle = st.dark; g.lineWidth = 3.6; g.beginPath(); g.moveTo(0, s * 6); g.quadraticCurveTo(5, s * 6.5, 8, s * 3.5); g.stroke(); g.strokeStyle = st.coat; g.lineWidth = 2.4; g.stroke(); g.fillStyle = skin; g.beginPath(); g.arc(8.5, s * 3.5, 1.8, 0, TAU); g.fill(); }
    // 몸통
    g.fillStyle = lg(g, -6, -8, 6, 8, [[0, shade(st.coat, 30)], [0.6, st.coat], [1, st.dark]]); ell(g, 0, 0, 6, 8.5); g.fill();
    g.strokeStyle = 'rgba(0,0,0,0.6)'; g.lineWidth = 1; g.stroke();
    if (st.band) { g.fillStyle = st.band; g.fillRect(-1.5, 6, 3.5, 2.5); }
    if (st.cross) { g.fillStyle = '#d0242e'; g.fillRect(-5.5, -1, 5, 2); g.fillRect(-4, -2.5, 2, 5); }
    if (st.item === 'wrench') { g.strokeStyle = '#9aa2a8'; g.lineWidth = 1.8; g.beginPath(); g.moveTo(8, 4); g.lineTo(15, 6); g.stroke(); g.beginPath(); g.arc(15.5, 6.2, 1.8, 0.6, TAU - 0.6); g.stroke(); g.fillStyle = '#2a2a2a'; g.fillRect(-3, -8.5, 2, 17); }
    if (st.item === 'rifle') { g.strokeStyle = '#1e1e1e'; g.lineWidth = 2.4; g.beginPath(); g.moveTo(3, 4); g.lineTo(19, 3); g.stroke(); g.strokeStyle = '#5a3a1a'; g.lineWidth = 2.8; g.beginPath(); g.moveTo(3, 4); g.lineTo(8, 4); g.stroke(); }
    if (st.item === 'pad') { g.fillStyle = '#2a3440'; g.fillRect(8, -3, 5, 7); g.fillStyle = '#7fe0ff'; g.fillRect(9, -2, 3, 4); }
    // 머리
    g.fillStyle = skin; g.beginPath(); g.arc(0.5, 0, 4.6, 0, TAU); g.fill(); g.strokeStyle = 'rgba(0,0,0,0.5)'; g.lineWidth = 0.8; g.stroke();
    if (st.hatK === 'hard') { g.fillStyle = lg(g, -5, -5, 5, 5, [[0, '#fff0a0'], [1, '#b08010']]); ell(g, 0, 0, 6, 5.4); g.fill(); g.strokeStyle = '#5a4008'; g.lineWidth = 0.9; g.stroke(); g.fillStyle = '#d8a820'; g.fillRect(-4, -0.7, 8, 1.4); }
    else if (st.hatK === 'hood') { g.fillStyle = st.hat; g.beginPath(); g.arc(-0.5, 0, 5.4, Math.PI * 0.32, Math.PI * 1.68); g.quadraticCurveTo(2, 0, 2.6, 4.2); g.fill(); g.strokeStyle = 'rgba(0,0,0,0.5)'; g.lineWidth = 0.8; g.stroke(); if (st.item === 'goggles') { g.fillStyle = '#ffb347'; g.fillRect(3.4, -2.6, 1.6, 2); g.fillRect(3.4, 0.6, 1.6, 2); } }
    else if (st.hatK === 'helm') { g.fillStyle = rg(g, -1, -2, 0.5, 6, [[0, '#b8c0c6'], [1, '#3a4046']]); g.beginPath(); g.arc(0, 0, 5.2, 0, TAU); g.fill(); g.strokeStyle = '#111'; g.lineWidth = 0.9; g.stroke(); g.fillStyle = st.band; g.fillRect(-4.5, -0.6, 8, 1.2); }
    else if (st.hatK === 'cap') { g.fillStyle = hair; g.beginPath(); g.arc(-0.5, 0, 4.7, Math.PI * 0.55, Math.PI * 1.45); g.fill(); g.fillStyle = st.hat; ell(g, -0.5, 0, 3.6, 4); g.fill(); g.fillStyle = '#d0242e'; g.fillRect(-1.6, -0.5, 2.4, 1); g.fillRect(-0.9, -1.2, 1, 2.4); }
    else { g.fillStyle = hair; g.beginPath(); g.arc(0.3, 0, 5, Math.PI * 0.42, Math.PI * 1.58); g.quadraticCurveTo(-0.5 + v * 0.4, 0, 1.8, 4.6); g.fill(); g.fillStyle = 'rgba(255,255,255,0.18)'; g.beginPath(); g.ellipse(-1.8, -1.6, 1.8, 0.9, -0.5, 0, TAU); g.fill(); }
  });
}
function shade(hex, amt) { const n = parseInt(hex.slice(1), 16); const c = x => clamp(x + amt, 0, 255) | 0; return `rgb(${c(n >> 16)},${c((n >> 8) & 255)},${c(n & 255)})`; }

// 다리: 이동 방향으로 회전, 보폭 애니메이션
function drawLegs(g, x, y, dir, ph, moving, len, w, col, sole) {
  const s = moving ? Math.sin(ph) : 0, co = Math.cos(dir), si = Math.sin(dir);
  for (const k of [-1, 1]) {
    const fwd = s * len * k, side = k * w;
    const fx = x + co * fwd - si * side, fy = y + si * fwd + co * side;
    g.fillStyle = col; g.beginPath(); g.ellipse(fx, fy, len * 0.55, w * 0.62, dir, 0, TAU); g.fill();
    g.fillStyle = sole; g.beginPath(); g.ellipse(fx + co * len * 0.28, fy + si * len * 0.28, len * 0.3, w * 0.5, dir, 0, TAU); g.fill();
  }
}
function drawSpr(g, s, x, y, rot, sc) {
  sc = sc || 1; const img = (G.cam.z * DPR * sc <= 1.3 && s.lo) ? s.lo : s;
  const m = g.getTransform(), co = Math.cos(rot), si = Math.sin(rot);
  g.transform(co * sc, si * sc, -si * sc, co * sc, x, y); g.drawImage(img, -s.w / 2, -s.h / 2, s.w, s.h); g.setTransform(m);
}
function drawCommander(g, p, t, aim) {
  const SC = 1.12, moving = !!p._moving, md = moving ? (p._lastDir ?? aim) : aim;
  p._ph = (p._ph || 0) + (moving ? 0.22 : 0);
  g.fillStyle = 'rgba(0,0,0,0.38)'; g.beginPath(); g.ellipse(p.x + 2, p.y + 7, 17, 10, 0, 0, TAU); g.fill();
  drawLegs(g, p.x, p.y, md, p._ph, moving, 7.5, 5.5, '#2b2622', '#6a4a2a');
  const fr = moving ? 1 + Math.round(Math.sin(p._ph * 0.5)) : 1;
  // 망토는 몸 뒤로, 이동 반대쪽으로 살짝 휘날림
  const capeA = moving ? aim + clamp(angDiff(aim, md + Math.PI), -0.5, 0.5) * 0.25 : aim;
  drawSpr(g, HUMAN.cape[fr], p.x, p.y, capeA, SC);
  const hw = S.inv && (handGun() || S.inv.eq.w[S.inv.hand] || S.inv.eq.w[0]), wid = p._wid || (hw ? (isFA(hw) ? faHeldKey(hw) : hw.b) : S.player.weapons[0] && S.player.weapons[0].id);
  if (HUMAN.wep[wid]) drawSpr(g, HUMAN.wep[wid], p.x, p.y, aim, SC);
  const bob = moving ? Math.sin(p._ph * 2) * 0.6 : Math.sin(t * 2) * 0.25;
  const body = S.inv && typeof commanderBody === 'function' ? commanderBody(S.inv.eq.armor && S.inv.eq.armor.b, S.inv.eq.pack && S.inv.eq.pack.b) : HUMAN.body;
  drawSpr(g, body, p.x - Math.cos(aim) * bob, p.y - Math.sin(aim) * bob, aim, SC * (S.inv && S.inv.eq.armor && S.inv.eq.armor.b === 'bastion' ? 1.06 : 1));
  if (typeof drawGearAura === 'function') drawGearAura(g, p);
}
function drawResident(g, r, x, y, face, moving, style, alpha) {
  const ph = G.t * 11 + r.id * 1.7;
  g.fillStyle = 'rgba(0,0,0,0.32)'; g.beginPath(); g.ellipse(x + 1.5, y + 5, 9, 5.5, 0, 0, TAU); g.fill();
  if (alpha) g.globalAlpha = alpha;
  drawLegs(g, x, y, face, ph, moving, 5.2, 3.8, '#2b2622', '#4a3626');
  drawSpr(g, HUMAN.res[style][r.id % 4], x, y, face, 1.2);
  g.globalAlpha = 1;
}
