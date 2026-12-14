'use strict';
// ============================================================
// 아트 — 절차적으로 그린 고해상도 스프라이트를 미리 렌더링해 캐시한다.
// 다크 판타지 × 스팀펑크: 그을린 금속, 황동, 용암빛, 변이 생물의 키틴.
// 각 스프라이트는 SPR 키로 관리되므로 추후 이미지 에셋으로 교체 가능하다.
// ============================================================
const SPR = {};
const SS = 2; // 스프라이트 내부 해상도 배수(선명도)

function mk(w, h, fn) {
  const c = document.createElement('canvas');
  c.width = Math.ceil(w * SS); c.height = Math.ceil(h * SS);
  const g = c.getContext('2d'); g.scale(SS, SS); g.lineJoin = 'round'; g.lineCap = 'round';
  fn(g, w, h); c.w = w; c.h = h;
  // 저배율 화면용 1배 사본 (축소 렌더링 비용 절감)
  const lo = document.createElement('canvas'); lo.width = Math.ceil(w); lo.height = Math.ceil(h);
  const lg2 = lo.getContext('2d'); lg2.imageSmoothingQuality = 'high'; lg2.drawImage(c, 0, 0, lo.width, lo.height);
  c.lo = lo;
  return c;
}
function rg(g, x, y, r0, r1, stops) {
  const gr = g.createRadialGradient(x, y, r0, x, y, r1);
  stops.forEach(([o, c]) => gr.addColorStop(o, c)); return gr;
}
function lg(g, x0, y0, x1, y1, stops) {
  const gr = g.createLinearGradient(x0, y0, x1, y1);
  stops.forEach(([o, c]) => gr.addColorStop(o, c)); return gr;
}
function ell(g, x, y, rx, ry, rot = 0) { g.beginPath(); g.ellipse(x, y, rx, ry, rot, 0, TAU); }
function poly(g, pts) { g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]); g.closePath(); }
function rivet(g, x, y, r = 1.6) {
  g.fillStyle = '#1a1612'; g.beginPath(); g.arc(x, y + 0.4, r, 0, TAU); g.fill();
  g.fillStyle = '#d8b06a'; g.beginPath(); g.arc(x - 0.3, y - 0.3, r * 0.7, 0, TAU); g.fill();
}
function noisy(rng, n, r, jit) { const p = []; for (let i = 0; i < n; i++) { const a = i / n * TAU; const rr = r * (1 + (rng() - 0.5) * jit); p.push([Math.cos(a) * rr, Math.sin(a) * rr]); } return p; }

// ---------------- 적 ----------------
function drawLegs(g, pairs, len, spread, phase, col, w) {
  g.strokeStyle = col; g.lineWidth = w;
  for (let i = 0; i < pairs; i++) {
    const bx = (i - (pairs - 1) / 2) * spread;
    for (const s of [-1, 1]) {
      const sw = Math.sin(phase + i * 2.1 + (s > 0 ? Math.PI : 0)) * 4;
      g.beginPath(); g.moveTo(bx, 0); g.quadraticCurveTo(bx + sw * 0.3, s * len * 0.7, bx + sw + (i - 1) * 3, s * len); g.stroke();
    }
  }
}
function buildEnemySprites() {
  for (let f = 0; f < 2; f++) {
    SPR['swarm' + f] = mk(34, 34, (g) => {
      g.translate(17, 17);
      drawLegs(g, 3, 13, 6, f * Math.PI, '#2a1416', 2.2);
      g.fillStyle = rg(g, -6, -2, 1, 10, [[0, '#7a3a2e'], [1, '#2b1214']]); ell(g, -6, 0, 9, 7); g.fill();
      g.strokeStyle = 'rgba(255,150,90,0.25)'; g.lineWidth = 1; for (let i = -1; i <= 1; i++) { g.beginPath(); g.arc(-6 + i * 4, 0, 6, -1.2, 1.2); g.stroke(); }
      g.fillStyle = rg(g, 4, -1, 1, 7, [[0, '#8b4232'], [1, '#33171a']]); ell(g, 4, 0, 6, 5); g.fill();
      g.strokeStyle = '#d9c6a0'; g.lineWidth = 1.6;
      g.beginPath(); g.moveTo(8, -3); g.quadraticCurveTo(14, -4, 13, 0); g.moveTo(8, 3); g.quadraticCurveTo(14, 4, 13, 0); g.stroke();
      g.fillStyle = '#ffb347'; g.beginPath(); g.arc(7, -2.2, 1.3, 0, TAU); g.arc(7, 2.2, 1.3, 0, TAU); g.fill();
    });
    SPR['flyer' + f] = mk(64, 64, (g) => {
      g.translate(32, 32);
      const sp = f ? 0.55 : 1;
      for (const s of [-1, 1]) {
        g.save(); g.scale(1, s * sp);
        g.fillStyle = lg(g, 0, 0, 0, 30, [[0, '#4a1d2a'], [1, 'rgba(90,30,40,0.85)']]);
        g.beginPath(); g.moveTo(4, 3); g.quadraticCurveTo(10, 18, 2, 29); g.quadraticCurveTo(-4, 22, -9, 26); g.quadraticCurveTo(-11, 16, -18, 18); g.quadraticCurveTo(-14, 8, -8, 3); g.closePath(); g.fill();
        g.strokeStyle = '#1c0b10'; g.lineWidth = 1.6; g.stroke();
        g.strokeStyle = '#a08070'; g.lineWidth = 1.3; g.beginPath(); g.moveTo(2, 4); g.lineTo(2, 29); g.moveTo(1, 6); g.lineTo(-9, 26); g.moveTo(0, 5); g.lineTo(-18, 18); g.stroke();
        g.restore();
      }
      g.fillStyle = rg(g, 0, -2, 1, 11, [[0, '#93505a'], [1, '#2c1118']]); ell(g, 0, 0, 11, 6); g.fill();
      g.fillStyle = '#3d1720'; ell(g, -13, 0, 6, 2.5); g.fill();
      g.fillStyle = '#5a2330'; ell(g, 11, 0, 5, 4); g.fill();
      g.fillStyle = '#ff5c3d'; g.beginPath(); g.arc(13, -1.6, 1.3, 0, TAU); g.arc(13, 1.6, 1.3, 0, TAU); g.fill();
    });
  }
  SPR.brute = mk(80, 80, (g) => {
    g.translate(40, 40);
    g.fillStyle = 'rgba(0,0,0,0.35)'; ell(g, -2, 3, 30, 27); g.fill();
    // 팔/주먹
    for (const s of [-1, 1]) {
      g.fillStyle = rg(g, 14, s * 20, 2, 14, [[0, '#7b5a4a'], [1, '#2a1b17']]); ell(g, 12, s * 21, 13, 9, s * 0.4); g.fill();
      g.fillStyle = rg(g, 24, s * 22, 1, 9, [[0, '#8f6b55'], [1, '#2e1f1a']]); g.beginPath(); g.arc(24, s * 22, 8.5, 0, TAU); g.fill();
      g.strokeStyle = '#140c0a'; g.lineWidth = 1.5; g.stroke();
      g.fillStyle = '#d7c7a2'; for (let k = -1; k <= 1; k++) { g.beginPath(); g.moveTo(30, s * 22 + k * 4); g.lineTo(35, s * 22 + k * 4.5); g.lineTo(30, s * 22 + k * 4 + 2); g.fill(); }
    }
    g.fillStyle = rg(g, -4, -4, 3, 28, [[0, '#6a3b2e'], [0.6, '#3a1d18'], [1, '#1a0d0b']]); ell(g, -4, 0, 25, 24); g.fill();
    g.strokeStyle = '#110807'; g.lineWidth = 2; g.stroke();
    // 등 장갑판
    for (let i = 0; i < 4; i++) {
      const x = -18 + i * 8;
      g.fillStyle = i % 2 ? '#5c4a42' : '#4c3c36'; g.beginPath(); g.arc(x, 0, 15 - i, -1.35, 1.35); g.lineTo(x - 4, 0); g.closePath(); g.fill();
      g.strokeStyle = '#1c1210'; g.lineWidth = 1.4; g.stroke();
    }
    // 용암 균열
    g.strokeStyle = '#ff7a2a'; g.lineWidth = 1.6; g.shadowColor = '#ff6a00'; g.shadowBlur = 6;
    g.beginPath(); g.moveTo(-22, -6); g.lineTo(-14, -2); g.lineTo(-17, 5); g.lineTo(-8, 9); g.moveTo(-6, -14); g.lineTo(-2, -8); g.lineTo(4, -10); g.stroke();
    g.shadowBlur = 0;
    // 머리 + 뿔
    g.fillStyle = rg(g, 16, 0, 1, 9, [[0, '#7c4936'], [1, '#2a1410']]); g.beginPath(); g.arc(15, 0, 8.5, 0, TAU); g.fill();
    g.fillStyle = '#e2d2ad'; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(13, s * 6); g.quadraticCurveTo(20, s * 16, 27, s * 12); g.quadraticCurveTo(19, s * 10, 17, s * 4); g.fill(); }
    g.fillStyle = '#ffcf5a'; g.beginPath(); g.arc(20, -3, 1.6, 0, TAU); g.arc(20, 3, 1.6, 0, TAU); g.fill();
  });
  SPR.burrower = mk(60, 60, (g) => {
    g.translate(30, 30);
    for (let i = 3; i >= 0; i--) {
      const x = -16 + i * 8, r = 7 + i * 1.6;
      g.fillStyle = rg(g, x - 1, -2, 1, r, [[0, '#a37a54'], [1, '#3a2717']]); g.beginPath(); g.arc(x, 0, r, 0, TAU); g.fill();
      g.strokeStyle = '#1e140c'; g.lineWidth = 1.4; g.stroke();
      g.strokeStyle = 'rgba(240,210,160,0.35)'; g.beginPath(); g.arc(x, 0, r - 2.5, -1.4, 1.4); g.stroke();
    }
    g.fillStyle = '#2a0f0c'; g.beginPath(); g.arc(14, 0, 8, 0, TAU); g.fill();
    g.fillStyle = '#e8dbbd';
    for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; g.beginPath(); g.moveTo(14 + Math.cos(a) * 8, Math.sin(a) * 8); g.lineTo(14 + Math.cos(a + 0.2) * 3, Math.sin(a + 0.2) * 3); g.lineTo(14 + Math.cos(a + 0.45) * 8, Math.sin(a + 0.45) * 8); g.fill(); }
    g.fillStyle = '#ff6a3a'; g.beginPath(); g.arc(14, 0, 2.2, 0, TAU); g.fill();
  });
  SPR.spitter = mk(48, 48, (g) => {
    g.translate(24, 24);
    drawLegs(g, 2, 13, 10, 0.5, '#24301a', 2.4);
    g.fillStyle = rg(g, -7, -3, 1, 13, [[0, '#d9ff8a'], [0.35, '#7fbf3a'], [1, '#2a3d14']]); ell(g, -6, 0, 13, 11); g.fill();
    g.strokeStyle = '#141e0a'; g.lineWidth = 1.6; g.stroke();
    g.strokeStyle = 'rgba(20,40,10,0.55)'; g.lineWidth = 1; for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(-6, 0, 4 + i * 3, 0.6, 2.4); g.stroke(); }
    g.fillStyle = '#3e3b2a'; ell(g, 8, 0, 7, 6); g.fill();
    g.fillStyle = '#5a5236'; g.fillRect(11, -2.5, 9, 5);
    g.fillStyle = '#b8ff5a'; g.beginPath(); g.arc(20, 0, 2.5, 0, TAU); g.fill();
    g.fillStyle = '#ffde59'; g.beginPath(); g.arc(9, -3, 1.2, 0, TAU); g.arc(9, 3, 1.2, 0, TAU); g.fill();
  });
  SPR.bloater = mk(56, 56, (g) => {
    g.translate(28, 28);
    drawLegs(g, 3, 9, 8, 1, '#2c2a16', 2);
    g.fillStyle = rg(g, -3, -5, 2, 21, [[0, '#cfe07a'], [0.5, '#6e7e2c'], [1, '#262b0e']]); g.beginPath(); g.arc(0, 0, 19, 0, TAU); g.fill();
    g.strokeStyle = '#161905'; g.lineWidth = 1.8; g.stroke();
    const rng = mulberry32(7);
    for (let i = 0; i < 9; i++) {
      const a = rng() * TAU, r = rng() * 13, x = Math.cos(a) * r, y = Math.sin(a) * r, s = 2 + rng() * 3;
      g.fillStyle = rg(g, x, y, 0, s, [[0, '#fbff9c'], [0.6, '#b9e04a'], [1, 'rgba(80,100,20,0)']]); g.beginPath(); g.arc(x, y, s, 0, TAU); g.fill();
    }
    g.fillStyle = '#3a2a18'; ell(g, 17, 0, 5, 6); g.fill();
    g.fillStyle = '#ffb347'; g.beginPath(); g.arc(19, -2, 1.2, 0, TAU); g.arc(19, 2, 1.2, 0, TAU); g.fill();
  });
  SPR.nest = mk(150, 150, (g) => {
    g.translate(75, 75);
    const rng = mulberry32(31);
    g.fillStyle = 'rgba(0,0,0,0.4)'; g.beginPath(); g.arc(3, 5, 62, 0, TAU); g.fill();
    g.fillStyle = rg(g, 0, 0, 10, 62, [[0, '#4d1618'], [0.7, '#2e1012'], [1, '#160809']]);
    poly(g, noisy(rng, 22, 58, 0.25)); g.fill();
    // 늑골 형태 촉수
    for (let i = 0; i < 11; i++) {
      const a = i / 11 * TAU + rng() * 0.2, L = 50 + rng() * 14;
      g.strokeStyle = '#d6c3a0'; g.lineWidth = 4.5;
      g.beginPath(); g.moveTo(Math.cos(a) * 18, Math.sin(a) * 18); g.quadraticCurveTo(Math.cos(a + 0.35) * L * 0.75, Math.sin(a + 0.35) * L * 0.75, Math.cos(a + 0.15) * L, Math.sin(a + 0.15) * L); g.stroke();
      g.strokeStyle = '#5a4a3a'; g.lineWidth = 1.2; g.stroke();
    }
    for (let i = 0; i < 14; i++) {
      const a = rng() * TAU, r = 20 + rng() * 32, x = Math.cos(a) * r, y = Math.sin(a) * r;
      g.fillStyle = rg(g, x, y, 0, 6, [[0, '#ff9a4a'], [0.5, '#a3361f'], [1, 'rgba(60,10,10,0)']]); g.beginPath(); g.arc(x, y, 6, 0, TAU); g.fill();
    }
    g.fillStyle = '#0d0405'; g.beginPath(); g.arc(0, 0, 20, 0, TAU); g.fill();
    g.strokeStyle = '#6e2420'; g.lineWidth = 3; g.stroke();
  });
  SPR.boss = mk(220, 220, (g) => {
    g.translate(110, 110);
    g.fillStyle = 'rgba(0,0,0,0.4)'; ell(g, 0, 8, 80, 70); g.fill();
    // 다리
    for (let i = 0; i < 3; i++) for (const s of [-1, 1]) {
      const bx = -26 + i * 26;
      g.strokeStyle = '#1b1010'; g.lineWidth = 12; g.beginPath(); g.moveTo(bx, s * 30); g.lineTo(bx - 12 + i * 6, s * 68); g.lineTo(bx - 4 + i * 10, s * 88); g.stroke();
      g.strokeStyle = '#4c3a34'; g.lineWidth = 7; g.stroke();
    }
    // 몸체
    g.fillStyle = rg(g, -10, -10, 10, 80, [[0, '#5b3a32'], [0.6, '#2b1814'], [1, '#120807']]); ell(g, -6, 0, 70, 58); g.fill();
    g.strokeStyle = '#0b0504'; g.lineWidth = 3; g.stroke();
    // 후방 약점 결정
    g.fillStyle = rg(g, -56, 0, 2, 22, [[0, '#fff1b0'], [0.35, '#ff9a2a'], [1, 'rgba(160,40,0,0.2)']]); ell(g, -56, 0, 18, 22); g.fill();
    g.strokeStyle = '#2a0c04'; g.lineWidth = 2; poly(g, [[-66, -14], [-48, -6], [-62, 0], [-48, 6], [-66, 14]]); g.stroke();
    // 등 장갑 마디
    for (let i = 0; i < 4; i++) {
      const x = -36 + i * 16;
      g.fillStyle = i % 2 ? '#5d5450' : '#4b4340';
      g.beginPath(); g.ellipse(x, 0, 12, 46 - i * 3, 0, -Math.PI / 2, Math.PI / 2); g.lineTo(x - 6, 40); g.ellipse(x - 6, 0, 8, 40, 0, Math.PI / 2, -Math.PI / 2, true); g.fill();
      g.strokeStyle = '#1b1514'; g.lineWidth = 2; g.stroke();
      for (let k = -2; k <= 2; k++) rivet(g, x + 7, k * 12, 2);
    }
    // 전면 방패 장갑
    g.fillStyle = lg(g, 30, -60, 80, 60, [[0, '#8a8480'], [0.5, '#4c4644'], [1, '#2a2524']]);
    g.beginPath(); g.ellipse(40, 0, 42, 70, 0, -1.25, 1.25); g.ellipse(28, 0, 22, 54, 0, 1.25, -1.25, true); g.closePath(); g.fill();
    g.strokeStyle = '#121010'; g.lineWidth = 3; g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.18)'; g.lineWidth = 2; g.beginPath(); g.ellipse(40, 0, 36, 62, 0, -1.0, -0.3); g.stroke();
    for (let k = -3; k <= 3; k++) rivet(g, 70 - Math.abs(k) * 4, k * 16, 2.4);
    // 집게
    for (const s of [-1, 1]) {
      g.fillStyle = '#3d2f2b'; g.beginPath(); g.moveTo(66, s * 40); g.quadraticCurveTo(102, s * 52, 104, s * 22); g.quadraticCurveTo(90, s * 36, 74, s * 26); g.fill();
      g.strokeStyle = '#120908'; g.lineWidth = 2; g.stroke();
    }
    g.fillStyle = '#ff4a1a'; for (const y of [-10, 10]) { g.beginPath(); g.arc(78, y, 3, 0, TAU); g.fill(); }
  });
}

// ---------------- 플레이어 (매 프레임 직접 그림) ----------------
function drawPlayer(g, p, t, aim) {
  g.save(); g.translate(p.x, p.y);
  g.fillStyle = 'rgba(0,0,0,0.38)'; ell(g, 0, 6, 15, 9); g.fill();
  g.rotate(aim);
  const walk = p._moving ? Math.sin(t * 14) : 0;
  // 다리
  g.fillStyle = '#2b2622';
  ell(g, -2 + walk * 6, -7, 6, 3.5); g.fill(); ell(g, -2 - walk * 6, 7, 6, 3.5); g.fill();
  // 망토
  g.fillStyle = lg(g, -18, 0, 4, 0, [[0, '#3a2018'], [1, '#6b2f1e']]);
  g.beginPath(); g.moveTo(2, -11); g.quadraticCurveTo(-20, -15 - walk, -22, 0); g.quadraticCurveTo(-20, 15 + walk, 2, 11); g.closePath(); g.fill();
  g.strokeStyle = '#1a0d09'; g.lineWidth = 1.3; g.stroke();
  // 증기 배낭
  g.fillStyle = lg(g, -14, -6, -6, 6, [[0, '#d9a85a'], [1, '#7a5420']]); g.fillRect(-15, -7, 8, 14);
  g.strokeStyle = '#2a1a0a'; g.lineWidth = 1; g.strokeRect(-15, -7, 8, 14);
  g.fillStyle = '#ff9a3a'; g.fillRect(-13.5, -2, 5, 4);
  // 몸통 갑옷
  g.fillStyle = rg(g, 0, -2, 1, 12, [[0, '#8b939a'], [1, '#353b41']]); ell(g, 0, 0, 9, 11); g.fill();
  g.strokeStyle = '#15181b'; g.lineWidth = 1.4; g.stroke();
  // 견갑(황동)
  for (const s of [-1, 1]) { g.fillStyle = rg(g, 1, s * 9, 0.5, 6, [[0, '#f1cf86'], [1, '#8a5f22']]); ell(g, 1, s * 9.5, 5.5, 4.5); g.fill(); g.strokeStyle = '#3a2508'; g.lineWidth = 1; g.stroke(); }
  // 무기 팔
  g.fillStyle = '#4a4f55'; g.fillRect(4, 5, 14, 4); g.fillStyle = '#c8913a'; g.fillRect(14, 4.5, 6, 5);
  // 헬멧 + 바이저
  g.fillStyle = rg(g, 2, -1, 0.5, 7, [[0, '#c4a46a'], [1, '#5a3d18']]); g.beginPath(); g.arc(2, 0, 6.5, 0, TAU); g.fill();
  g.strokeStyle = '#2a1a08'; g.lineWidth = 1.2; g.stroke();
  g.fillStyle = '#7ff0ff'; g.shadowColor = '#5fe0ff'; g.shadowBlur = 8; g.fillRect(5, -3.2, 3, 6.4); g.shadowBlur = 0;
  g.restore();
}

// ---------------- 시설 ----------------
function basePlate(g, r, col1, col2, stripe) {
  g.fillStyle = 'rgba(0,0,0,0.4)'; g.beginPath(); g.arc(1.5, 3, r + 1, 0, TAU); g.fill();
  const pts = []; for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + Math.PI / 8; pts.push([Math.cos(a) * r, Math.sin(a) * r]); }
  g.fillStyle = lg(g, -r, -r, r, r, [[0, col1], [1, col2]]); poly(g, pts); g.fill();
  g.strokeStyle = '#121416'; g.lineWidth = 2; g.stroke();
  if (stripe) {
    g.save(); poly(g, pts); g.clip(); g.strokeStyle = 'rgba(230,170,40,0.55)'; g.lineWidth = 3;
    for (let i = -3; i <= 3; i++) { g.beginPath(); g.moveTo(-r + i * 9, r); g.lineTo(-r + i * 9 + 8, r - 8); g.stroke(); }
    g.restore();
  }
  for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + Math.PI / 8; rivet(g, Math.cos(a) * (r - 4), Math.sin(a) * (r - 4), 1.4); }
}
function buildStructSprites() {
  const B = 56;
  SPR.base = mk(B, B, (g) => { g.translate(B / 2, B / 2); basePlate(g, 23, '#5d646b', '#2b3035', true); });
  SPR.baseSup = mk(B, B, (g) => { g.translate(B / 2, B / 2); basePlate(g, 23, '#6a5e4a', '#2e2a22', false); });
  SPR.wreck = mk(B, B, (g) => {
    g.translate(B / 2, B / 2); basePlate(g, 22, '#2e2b29', '#161414', false);
    const rng = mulberry32(5);
    for (let i = 0; i < 7; i++) { g.fillStyle = i % 2 ? '#4b4038' : '#2a2420'; const x = (rng() - 0.5) * 30, y = (rng() - 0.5) * 30; poly(g, [[x, y], [x + 6 + rng() * 5, y + 2], [x + 3, y + 7]]); g.fill(); }
    g.strokeStyle = '#ff6a2a'; g.lineWidth = 1; g.beginPath(); g.moveTo(-10, -4); g.lineTo(-3, 2); g.lineTo(6, -1); g.stroke();
  });
  SPR.h_cannon = mk(60, 40, (g) => {
    g.translate(22, 20);
    g.fillStyle = '#25292d'; g.fillRect(6, -8, 28, 5); g.fillRect(6, 3, 28, 5);
    g.fillStyle = '#c8913a'; g.fillRect(30, -9, 5, 7); g.fillRect(30, 2, 5, 7);
    g.fillStyle = rg(g, -2, -3, 1, 13, [[0, '#a4adb5'], [1, '#3c4248']]); g.beginPath(); g.arc(0, 0, 12, 0, TAU); g.fill();
    g.strokeStyle = '#141618'; g.lineWidth = 1.6; g.stroke();
    g.fillStyle = '#d9a85a'; g.fillRect(-9, -3, 8, 6); rivet(g, 4, -6); rivet(g, 4, 6); rivet(g, -6, 6); rivet(g, -6, -6);
  });
  SPR.h_mortar = mk(60, 48, (g) => {
    g.translate(22, 24);
    g.fillStyle = rg(g, -2, -3, 1, 16, [[0, '#8b8476'], [1, '#2f2c27']]); g.beginPath(); g.arc(0, 0, 15, 0, TAU); g.fill();
    g.strokeStyle = '#121110'; g.lineWidth = 2; g.stroke();
    g.fillStyle = lg(g, 0, -9, 0, 9, [[0, '#4d4a44'], [0.5, '#7d776c'], [1, '#2c2a26']]); g.fillRect(2, -9, 26, 18);
    g.fillStyle = '#1b1917'; g.beginPath(); g.arc(28, 0, 8, 0, TAU); g.fill();
    g.fillStyle = '#c8913a'; g.fillRect(10, -10, 4, 20); g.fillRect(20, -10, 3, 20);
    rivet(g, -8, 0, 2);
  });
  SPR.h_flame = mk(56, 40, (g) => {
    g.translate(20, 20);
    g.fillStyle = '#7a2c1a'; ell(g, -6, -9, 6, 5); g.fill(); ell(g, -6, 9, 6, 5); g.fill();
    g.fillStyle = rg(g, -2, -2, 1, 11, [[0, '#9a9188'], [1, '#383330']]); g.beginPath(); g.arc(0, 0, 10, 0, TAU); g.fill();
    g.strokeStyle = '#141210'; g.lineWidth = 1.5; g.stroke();
    g.fillStyle = '#2b2725'; g.fillRect(6, -4, 20, 8); g.fillStyle = '#c8913a'; g.fillRect(24, -5.5, 6, 11);
    g.fillStyle = '#ff7a2a'; g.beginPath(); g.arc(30, 0, 2.5, 0, TAU); g.fill();
  });
  SPR.tesla = mk(56, 72, (g) => {
    g.translate(28, 46);
    g.fillStyle = '#3a3f45'; poly(g, [[-10, 4], [10, 4], [6, -26], [-6, -26]]); g.fill(); g.strokeStyle = '#111'; g.lineWidth = 1.4; g.stroke();
    for (let i = 0; i < 6; i++) { g.strokeStyle = i % 2 ? '#d9933a' : '#a8682a'; g.lineWidth = 2.6; g.beginPath(); g.moveTo(-9 + i * 0.6, -i * 4.6); g.lineTo(9 - i * 0.6, -i * 4.6 - 1.5); g.stroke(); }
    g.fillStyle = rg(g, -2, -34, 1, 10, [[0, '#e8fbff'], [0.4, '#7fd8ff'], [1, '#1e5a7a']]); g.beginPath(); g.arc(0, -32, 8, 0, TAU); g.fill();
    g.strokeStyle = '#10303f'; g.lineWidth = 1.4; g.stroke();
    g.strokeStyle = '#c8913a'; g.lineWidth = 2; g.beginPath(); g.arc(0, -32, 11, 0.3, 2.8); g.stroke();
  });
  SPR.frost = mk(56, 64, (g) => {
    g.translate(28, 38);
    g.fillStyle = '#2f3d4a'; poly(g, [[-12, 6], [12, 6], [8, -8], [-8, -8]]); g.fill(); g.strokeStyle = '#0d151c'; g.lineWidth = 1.4; g.stroke();
    const cr = [[0, -30, 5], [-8, -20, 4], [8, -21, 4], [-3, -14, 3], [5, -12, 3]];
    for (const [x, y, w] of cr) {
      g.fillStyle = lg(g, x - w, y, x + w, y, [[0, '#e9fbff'], [0.5, '#8bd7f2'], [1, '#2a6f99']]);
      poly(g, [[x, y - w * 2.4], [x + w, y], [x, y + w * 2.2], [x - w, y]]); g.fill();
      g.strokeStyle = '#174463'; g.lineWidth = 1; g.stroke();
    }
    g.fillStyle = '#c8913a'; g.fillRect(-12, -2, 24, 3);
  });
  SPR.gen = mk(60, 60, (g) => {
    g.translate(30, 30);
    g.fillStyle = 'rgba(0,0,0,0.35)'; ell(g, 2, 4, 23, 20); g.fill();
    g.fillStyle = lg(g, -20, 0, 20, 0, [[0, '#7a5424'], [0.45, '#e2b268'], [1, '#6a4418']]); ell(g, 0, 0, 20, 17); g.fill();
    g.strokeStyle = '#2a1a08'; g.lineWidth = 2; g.stroke();
    for (const y of [-9, 0, 9]) { g.strokeStyle = 'rgba(40,25,5,0.6)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(-19, y); g.lineTo(19, y); g.stroke(); }
    g.fillStyle = '#2c2420'; g.fillRect(-8, -22, 6, 10); g.fillRect(3, -22, 6, 10);
    g.fillStyle = '#ff8a2a'; g.fillRect(-6, 4, 12, 7);
    for (let i = 0; i < 6; i++) rivet(g, -16 + i * 6.4, -13, 1.4);
  });
  SPR.wall = mk(50, 50, (g) => {
    g.translate(25, 25);
    g.fillStyle = 'rgba(0,0,0,0.45)'; g.fillRect(-20, -17, 44, 42);
    g.fillStyle = lg(g, -22, -22, 22, 22, [[0, '#7a6f63'], [1, '#3a332d']]); g.fillRect(-22, -22, 44, 44);
    g.strokeStyle = '#151210'; g.lineWidth = 2.2; g.strokeRect(-22, -22, 44, 44);
    g.fillStyle = lg(g, -16, -16, 16, 16, [[0, '#6b7178'], [1, '#33383d']]); g.fillRect(-16, -16, 32, 32);
    g.strokeStyle = '#1a1c1f'; g.lineWidth = 1.5; g.strokeRect(-16, -16, 32, 32);
    g.strokeStyle = 'rgba(255,255,255,0.12)'; g.beginPath(); g.moveTo(-16, -16); g.lineTo(16, 16); g.moveTo(16, -16); g.lineTo(-16, 16); g.stroke();
    for (const [x, y] of [[-18, -18], [18, -18], [-18, 18], [18, 18], [0, -18], [0, 18], [-18, 0], [18, 0]]) rivet(g, x, y, 1.8);
  });
  SPR.spikes = mk(60, 60, (g) => {
    g.translate(30, 30); g.fillStyle = '#c9c2b4';
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; g.beginPath(); g.moveTo(Math.cos(a - 0.12) * 22, Math.sin(a - 0.12) * 22); g.lineTo(Math.cos(a) * 30, Math.sin(a) * 30); g.lineTo(Math.cos(a + 0.12) * 22, Math.sin(a + 0.12) * 22); g.fill(); }
  });
}

// ---------------- 이동 요새 (업그레이드에 따라 외형 변화) ----------------
function buildFortressSprite(up) {
  SPR.fortress = mk(300, 260, (g) => {
    g.translate(150, 130);
    g.fillStyle = 'rgba(0,0,0,0.45)'; g.fillRect(-122, -92, 252, 200);
    // 무한궤도
    for (const s of [-1, 1]) {
      const x = s * 108;
      g.fillStyle = '#1c1d1f'; g.fillRect(x - 17, -100, 34, 200);
      g.fillStyle = '#34373a'; for (let i = 0; i < 20; i++) g.fillRect(x - 15, -98 + i * 10, 30, 6);
      g.strokeStyle = '#0c0c0d'; g.lineWidth = 2; g.strokeRect(x - 17, -100, 34, 200);
      for (let i = 0; i < 5; i++) { g.fillStyle = '#5a5248'; g.beginPath(); g.arc(x, -78 + i * 39, 8, 0, TAU); g.fill(); rivet(g, x, -78 + i * 39, 2.4); }
    }
    // 선체
    g.fillStyle = lg(g, -92, -95, 92, 95, [[0, '#6e675e'], [0.5, '#4b4640'], [1, '#2b2825']]);
    poly(g, [[-90, -70], [-60, -100], [60, -100], [90, -70], [92, 80], [70, 98], [-70, 98], [-92, 80]]); g.fill();
    g.strokeStyle = '#121110'; g.lineWidth = 3; g.stroke();
    // 갑판 판재
    g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 1.4;
    for (let y = -80; y <= 80; y += 20) { g.beginPath(); g.moveTo(-86, y); g.lineTo(86, y); g.stroke(); }
    for (let x = -60; x <= 60; x += 40) { g.beginPath(); g.moveTo(x, -96); g.lineTo(x, 96); g.stroke(); }
    // 위험 경고 줄무늬(전면)
    g.save(); poly(g, [[-60, -100], [60, -100], [70, -88], [-70, -88]]); g.clip();
    for (let i = -8; i < 8; i++) { g.fillStyle = i % 2 ? '#d9a12a' : '#1b1a18'; poly(g, [[i * 12, -100], [i * 12 + 12, -100], [i * 12 + 2, -86], [i * 12 - 10, -86]]); g.fill(); }
    g.restore();
    // 장갑 증설 (레벨별)
    const ar = up.armor || 0;
    for (let k = 0; k < ar; k++) {
      const yy = -70 + k * 40;
      for (const s of [-1, 1]) {
        g.fillStyle = lg(g, s * 92, yy, s * 80, yy + 30, [[0, '#8a8278'], [1, '#3a3530']]);
        poly(g, [[s * 86, yy], [s * 98, yy + 4], [s * 98, yy + 30], [s * 86, yy + 34]]); g.fill();
        g.strokeStyle = '#121010'; g.lineWidth = 1.5; g.stroke(); rivet(g, s * 92, yy + 10, 1.8); rivet(g, s * 92, yy + 24, 1.8);
      }
    }
    // 동력로
    const core = up.power ? '#7fe0ff' : '#ff8a2a';
    g.fillStyle = '#25221f'; g.beginPath(); g.arc(0, 40, 24, 0, TAU); g.fill();
    g.fillStyle = rg(g, 0, 40, 2, 20, [[0, '#fff'], [0.3, core], [1, 'rgba(0,0,0,0.2)']]); g.beginPath(); g.arc(0, 40, 18, 0, TAU); g.fill();
    g.strokeStyle = '#c8913a'; g.lineWidth = 3; g.beginPath(); g.arc(0, 40, 22, 0, TAU); g.stroke();
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; rivet(g, Math.cos(a) * 22, 40 + Math.sin(a) * 22, 1.8); }
    // 굴뚝
    const nStack = 2 + (up.engine || 0);
    for (let i = 0; i < nStack; i++) {
      const x = (i - (nStack - 1) / 2) * 24, y = 78;
      g.fillStyle = '#1a1817'; g.beginPath(); g.arc(x, y, 9, 0, TAU); g.fill();
      g.strokeStyle = '#c8913a'; g.lineWidth = 3; g.stroke();
      g.fillStyle = '#ff7a2a'; g.beginPath(); g.arc(x, y, 3.5, 0, TAU); g.fill();
    }
    // 함교
    g.fillStyle = lg(g, -34, -50, 34, 10, [[0, '#d8a85e'], [0.5, '#9a6a2a'], [1, '#5a3a14']]);
    poly(g, [[-34, -30], [-20, -54], [20, -54], [34, -30], [30, 6], [-30, 6]]); g.fill();
    g.strokeStyle = '#2a1806'; g.lineWidth = 2.5; g.stroke();
    g.fillStyle = '#132a33'; poly(g, [[-22, -46], [22, -46], [28, -32], [-28, -32]]); g.fill();
    g.fillStyle = 'rgba(127,224,255,0.65)'; for (let i = 0; i < 5; i++) g.fillRect(-22 + i * 9.5, -44, 6, 10);
    g.fillStyle = rg(g, -6, -16, 2, 18, [[0, '#f5d79a'], [1, '#7a5420']]); g.beginPath(); g.arc(0, -14, 14, 0, TAU); g.fill();
    g.strokeStyle = '#3a2408'; g.lineWidth = 2; g.stroke();
    g.strokeStyle = '#2a1806'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, -14); g.lineTo(0, -40); g.stroke();
    g.fillStyle = '#ff4a2a'; g.beginPath(); g.arc(0, -40, 2.5, 0, TAU); g.fill();
    // 지휘실 안테나
    for (let i = 0; i < (up.command || 0); i++) { const x = -26 + i * 26; g.strokeStyle = '#9aa2a8'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 6, -20); g.stroke(); g.fillStyle = '#7fe0ff'; g.beginPath(); g.arc(x + 6, -20, 2, 0, TAU); g.fill(); }
    // 자동 수집기 자석 팔
    for (let i = 0; i < (up.magnet || 0); i++) { const s = i ? 1 : -1; g.fillStyle = '#b8402a'; g.beginPath(); g.arc(s * 50, 70, 8, Math.PI, 0); g.fill(); g.fillStyle = '#ddd'; g.fillRect(s * 50 - 8, 70, 4, 4); g.fillRect(s * 50 + 4, 70, 4, 4); }
    // 장착 지점 소켓
    const nSlots = 6 + (up.slots ? 2 : 0);
    for (let i = 0; i < nSlots; i++) {
      const sl = FORT_SLOTS[i];
      g.fillStyle = '#1b1c1d'; g.beginPath(); g.arc(sl.x, sl.y, 19, 0, TAU); g.fill();
      g.strokeStyle = '#c8913a'; g.lineWidth = 2.5; g.stroke();
      g.strokeStyle = 'rgba(200,145,58,0.35)'; g.lineWidth = 1; g.beginPath(); g.arc(sl.x, sl.y, 13, 0, TAU); g.stroke();
    }
  });
}

// ---------------- 거점 ----------------
function buildOutpostSprites() {
  SPR.outpost = mk(180, 180, (g) => {
    g.translate(90, 90);
    g.fillStyle = 'rgba(0,0,0,0.4)'; g.beginPath(); g.arc(4, 6, 74, 0, TAU); g.fill();
    const hex = []; for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; hex.push([Math.cos(a) * 70, Math.sin(a) * 70]); }
    g.fillStyle = '#3d3934'; poly(g, hex); g.fill(); g.strokeStyle = '#141210'; g.lineWidth = 3; g.stroke();
    const hex2 = hex.map(([x, y]) => [x * 0.82, y * 0.82]);
    g.fillStyle = lg(g, -60, -60, 60, 60, [[0, '#5f5850'], [1, '#2e2a26']]); poly(g, hex2); g.fill();
    for (const [x, y] of hex) { g.fillStyle = '#5a534b'; g.beginPath(); g.arc(x, y, 10, 0, TAU); g.fill(); g.strokeStyle = '#141210'; g.lineWidth = 2; g.stroke(); rivet(g, x, y, 2.5); }
    g.fillStyle = lg(g, -24, -24, 24, 24, [[0, '#d8a85e'], [1, '#6a4418']]); g.fillRect(-24, -24, 48, 48);
    g.strokeStyle = '#2a1806'; g.lineWidth = 2.5; g.strokeRect(-24, -24, 48, 48);
    g.fillStyle = '#132a33'; g.fillRect(-16, -16, 32, 32);
    g.fillStyle = 'rgba(127,224,255,0.7)'; g.fillRect(-12, -12, 24, 6);
    g.strokeStyle = '#9aa2a8'; g.lineWidth = 2; g.beginPath(); g.moveTo(14, 14); g.lineTo(30, -36); g.stroke();
    g.fillStyle = '#e0503a'; poly(g, [[30, -36], [48, -30], [30, -24]]); g.fill();
    g.fillStyle = '#ffd36a'; for (const [x, y] of hex2) { g.beginPath(); g.arc(x * 0.9, y * 0.9, 2.5, 0, TAU); g.fill(); }
  });
  SPR.ruin = mk(180, 180, (g) => {
    g.translate(90, 90);
    const rng = mulberry32(99);
    g.fillStyle = 'rgba(0,0,0,0.45)'; g.beginPath(); g.arc(0, 0, 72, 0, TAU); g.fill();
    for (let i = 0; i < 6; i++) {
      if (i === 2 || i === 4) continue;
      const a = i / 6 * TAU, x = Math.cos(a) * 70, y = Math.sin(a) * 70;
      g.fillStyle = '#3a3632'; g.beginPath(); g.arc(x, y, 9, 0, TAU); g.fill();
    }
    for (let i = 0; i < 22; i++) {
      const a = rng() * TAU, r = rng() * 60, x = Math.cos(a) * r, y = Math.sin(a) * r, s = 4 + rng() * 9;
      g.fillStyle = ['#2e2a26', '#4a4038', '#5a4a30'][i % 3]; poly(g, [[x, y], [x + s, y + s * 0.3], [x + s * 0.4, y + s]]); g.fill();
    }
    g.strokeStyle = '#ff6a2a'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(-20, 0); g.lineTo(-5, 8); g.lineTo(10, -4); g.stroke();
  });
  SPR.site = mk(120, 120, (g) => {
    g.translate(60, 60);
    g.setLineDash([8, 6]); g.strokeStyle = 'rgba(255,211,106,0.8)'; g.lineWidth = 3;
    const hex = []; for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; hex.push([Math.cos(a) * 52, Math.sin(a) * 52]); }
    poly(g, hex); g.stroke(); g.setLineDash([]);
    g.fillStyle = 'rgba(255,211,106,0.12)'; g.fill();
    g.strokeStyle = '#9aa2a8'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, 14); g.lineTo(0, -26); g.stroke();
    g.fillStyle = '#ffd36a'; poly(g, [[0, -26], [20, -20], [0, -12]]); g.fill();
  });
  SPR.cache = mk(60, 50, (g) => {
    g.translate(30, 25);
    g.fillStyle = 'rgba(0,0,0,0.4)'; g.fillRect(-22, -12, 48, 30);
    g.fillStyle = lg(g, -22, -16, 22, 16, [[0, '#7a5a3a'], [1, '#3a2614']]); g.fillRect(-24, -16, 48, 30);
    g.strokeStyle = '#1a0f06'; g.lineWidth = 2; g.strokeRect(-24, -16, 48, 30);
    g.fillStyle = '#5a5a5e'; g.fillRect(-24, -6, 48, 5); g.fillRect(-6, -16, 5, 30);
    rivet(g, -20, -12); rivet(g, 20, -12); rivet(g, -20, 10); rivet(g, 20, 10);
    g.fillStyle = '#ffd36a'; g.fillRect(8, 2, 8, 6);
  });
  SPR.pod = mk(60, 60, (g) => {
    g.translate(30, 30);
    g.fillStyle = 'rgba(0,0,0,0.4)'; ell(g, 3, 4, 22, 14, 0.4); g.fill();
    g.fillStyle = lg(g, -20, -10, 20, 10, [[0, '#c9cfd4'], [1, '#5a6066']]); ell(g, 0, 0, 22, 13, 0.4); g.fill();
    g.strokeStyle = '#1a1d20'; g.lineWidth = 2; g.stroke();
    g.fillStyle = '#132a33'; ell(g, 8, -3, 8, 5, 0.4); g.fill();
    g.fillStyle = '#e0503a'; for (let i = -1; i <= 1; i++) { g.fillRect(-8 + i * 5, 4 + i * 2, 3, 3); }
  });
}

// ---------------- 지형 ----------------
const TILE = 256;
function buildTerrain() {
  SPR.tiles = [];
  for (let v = 0; v < 6; v++) {
    SPR.tiles.push(mk(TILE, TILE, (g) => {
      const rng = mulberry32(1000 + v * 77);
      g.fillStyle = '#2e2520'; g.fillRect(0, 0, TILE, TILE);
      for (let i = 0; i < 26; i++) {
        const x = rng() * TILE, y = rng() * TILE, r = 20 + rng() * 60;
        const col = rng() < 0.5 ? 'rgba(78,62,50,0.2)' : 'rgba(18,14,12,0.2)';
        for (const ox of [-TILE, 0, TILE]) for (const oy of [-TILE, 0, TILE]) {
          g.fillStyle = rg(g, x + ox, y + oy, 0, r, [[0, col], [1, 'rgba(0,0,0,0)']]);
          g.fillRect(x + ox - r, y + oy - r, r * 2, r * 2);
        }
      }
      for (let i = 0; i < 900; i++) {
        const x = rng() * TILE, y = rng() * TILE, c = rng();
        g.fillStyle = c < 0.5 ? 'rgba(120,105,92,0.18)' : c < 0.9 ? 'rgba(10,8,6,0.25)' : 'rgba(255,120,40,0.18)';
        g.fillRect(x, y, 1 + rng() * 1.5, 1 + rng() * 1.5);
      }
      // 균열
      const nc = 1 + Math.floor(rng() * 3);
      for (let c = 0; c < nc; c++) {
        let x = rng() * TILE, y = rng() * TILE, a = rng() * TAU; const pts = [[x, y]];
        for (let k = 0; k < 9; k++) { a += (rng() - 0.5) * 1.2; x += Math.cos(a) * 14; y += Math.sin(a) * 14; pts.push([x, y]); }
        g.strokeStyle = 'rgba(8,5,4,0.75)'; g.lineWidth = 2.4; g.beginPath(); pts.forEach(([px, py], i) => i ? g.lineTo(px, py) : g.moveTo(px, py)); g.stroke();
        if (v % 2 === 0) { g.strokeStyle = 'rgba(255,100,30,0.35)'; g.lineWidth = 0.9; g.stroke(); }
      }
      // 자갈
      for (let i = 0; i < 18; i++) {
        const x = rng() * TILE, y = rng() * TILE, r = 1.5 + rng() * 3.5;
        g.fillStyle = '#1a1512'; ell(g, x + 0.8, y + 1, r, r * 0.75); g.fill();
        g.fillStyle = '#5a4e45'; ell(g, x, y, r, r * 0.75); g.fill();
        g.fillStyle = 'rgba(255,255,255,0.12)'; ell(g, x - r * 0.3, y - r * 0.3, r * 0.4, r * 0.3); g.fill();
      }
    }));
  }
  // 장식물
  SPR.decor = [];
  SPR.decor.push(mk(70, 60, (g) => { // 바위 무더기
    const rng = mulberry32(3); g.translate(35, 32);
    for (let i = 0; i < 4; i++) {
      const x = (rng() - 0.5) * 30, y = (rng() - 0.5) * 18, r = 8 + rng() * 12;
      g.fillStyle = 'rgba(0,0,0,0.4)'; poly(g, noisy(rng, 7, r, 0.4).map(([a, b]) => [a + x + 3, b + y + 4])); g.fill();
      g.fillStyle = lg(g, x - r, y - r, x + r, y + r, [[0, '#6a5d52'], [1, '#2a231e']]); poly(g, noisy(rng, 7, r, 0.4).map(([a, b]) => [a + x, b + y])); g.fill();
      g.strokeStyle = '#140f0c'; g.lineWidth = 1.5; g.stroke();
    }
  }));
  SPR.decor.push(mk(90, 70, (g) => { // 거대 짐승 늑골
    g.translate(45, 35);
    g.strokeStyle = '#cdbd9c'; g.lineWidth = 5; g.beginPath(); g.moveTo(-38, 0); g.lineTo(38, 0); g.stroke();
    for (let i = -3; i <= 3; i++) for (const s of [-1, 1]) {
      g.lineWidth = 3.5; g.beginPath(); g.moveTo(i * 10, 0); g.quadraticCurveTo(i * 10 + s * 4, s * 22, i * 12 + 6, s * 30); g.stroke();
    }
    g.strokeStyle = 'rgba(60,40,30,0.6)'; g.lineWidth = 1; g.beginPath(); g.moveTo(-38, 1); g.lineTo(38, 1); g.stroke();
  }));
  SPR.decor.push(mk(64, 64, (g) => { // 부서진 기둥
    g.translate(32, 32); const rng = mulberry32(11);
    g.fillStyle = 'rgba(0,0,0,0.45)'; g.beginPath(); g.arc(4, 5, 20, 0, TAU); g.fill();
    g.fillStyle = lg(g, -20, -20, 20, 20, [[0, '#8a7d6e'], [1, '#3a332c']]); poly(g, noisy(rng, 12, 19, 0.15)); g.fill();
    g.strokeStyle = '#1a1612'; g.lineWidth = 2; g.stroke();
    g.strokeStyle = 'rgba(0,0,0,0.4)'; g.lineWidth = 1.2; for (let r = 6; r < 18; r += 5) { g.beginPath(); g.arc(0, 0, r, 0, TAU); g.stroke(); }
    g.strokeStyle = '#1a1612'; g.lineWidth = 2; g.beginPath(); g.moveTo(-15, -6); g.lineTo(-2, 2); g.lineTo(6, -12); g.stroke();
  }));
  SPR.decor.push(mk(70, 70, (g) => { // 부서진 톱니바퀴 잔해
    g.translate(35, 35);
    g.fillStyle = 'rgba(0,0,0,0.4)'; g.beginPath(); g.arc(3, 4, 24, 0, TAU); g.fill();
    g.fillStyle = '#6a4a2a';
    g.beginPath(); for (let i = 0; i < 28; i++) { const a = i / 28 * TAU * 0.8, r = i % 2 ? 24 : 19; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.lineTo(0, 0); g.closePath(); g.fill();
    g.strokeStyle = '#2a1a0c'; g.lineWidth = 2; g.stroke();
    g.fillStyle = '#2a1f18'; g.beginPath(); g.arc(0, 0, 8, 0, TAU); g.fill();
    g.fillStyle = 'rgba(180,90,40,0.5)'; g.beginPath(); g.arc(-6, -6, 6, 0, TAU); g.fill();
  }));
  SPR.decor.push(mk(70, 80, (g) => { // 흑요석 첨탑
    g.translate(35, 50); const rng = mulberry32(21);
    for (let i = 0; i < 5; i++) {
      const x = (rng() - 0.5) * 34, h = 18 + rng() * 26, w = 5 + rng() * 5;
      g.fillStyle = 'rgba(0,0,0,0.45)'; poly(g, [[x - w + 4, 4], [x + 8, -h * 0.6 + 6], [x + w + 4, 4]]); g.fill();
      g.fillStyle = lg(g, x - w, 0, x + w, 0, [[0, '#2a2236'], [0.5, '#4a3f5e'], [1, '#120e18']]); poly(g, [[x - w, 0], [x, -h], [x + w, 0]]); g.fill();
      g.strokeStyle = '#ff7a2a'; g.globalAlpha = 0.4; g.lineWidth = 1; g.beginPath(); g.moveTo(x, -h); g.lineTo(x - w * 0.3, 0); g.stroke(); g.globalAlpha = 1;
    }
  }));
  SPR.decor.push(mk(56, 40, (g) => { // 녹슨 파이프
    g.translate(28, 20);
    g.fillStyle = 'rgba(0,0,0,0.4)'; g.fillRect(-22, -4, 48, 14);
    g.fillStyle = lg(g, 0, -8, 0, 8, [[0, '#8a5a3a'], [0.5, '#c08050'], [1, '#4a2a18']]); g.fillRect(-24, -7, 48, 13);
    g.fillStyle = '#2a1a10'; g.beginPath(); ell(g, 24, -0.5, 3, 6.5); g.fill();
    g.fillStyle = '#5a3a24'; g.fillRect(-10, -9, 5, 17); g.fillRect(8, -9, 5, 17);
  }));
}

function makeLavaPool(seed, r) {
  return mk1(r * 2 + 40, r * 2 + 40, (g) => {
    const rng = mulberry32(seed); g.translate(r + 20, r + 20);
    const shape = noisy(rng, 26, r, 0.35);
    g.fillStyle = '#120806'; poly(g, shape.map(([x, y]) => [x * 1.12, y * 1.12])); g.fill();
    g.fillStyle = rg(g, 0, 0, r * 0.1, r, [[0, '#ffd27a'], [0.35, '#ff8a2a'], [0.8, '#c2360f'], [1, '#5a1406']]);
    poly(g, shape); g.fill();
    g.strokeStyle = 'rgba(30,10,5,0.85)'; g.lineWidth = 3;
    for (let i = 0; i < 9; i++) {
      let x = (rng() - 0.5) * r, y = (rng() - 0.5) * r; g.beginPath(); g.moveTo(x, y);
      for (let k = 0; k < 4; k++) { x += (rng() - 0.5) * r * 0.5; y += (rng() - 0.5) * r * 0.5; g.lineTo(x, y); }
      g.stroke();
    }
    g.fillStyle = 'rgba(40,15,8,0.8)';
    for (let i = 0; i < 7; i++) { const a = rng() * TAU, d = rng() * r * 0.7; poly(g, noisy(rng, 6, 4 + rng() * 9, 0.4).map(([x, y]) => [x + Math.cos(a) * d, y + Math.sin(a) * d])); g.fill(); }
  });
}

// 작은 아이콘 (UI 용, 무기/시설)
function iconCanvas(kind, size = 40) {
  return mk(size, size, (g) => {
    g.translate(size / 2, size / 2); const s = size / 40; g.scale(s, s);
    switch (kind) {
      case 'spear': g.strokeStyle = '#8fe0ff'; g.lineWidth = 3; g.beginPath(); g.moveTo(-14, 14); g.lineTo(12, -12); g.stroke(); g.fillStyle = '#e8fbff'; poly(g, [[16, -16], [6, -12], [12, -6]]); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(-4, -10); g.lineTo(0, -4); g.lineTo(-6, 0); g.lineTo(-2, 6); g.stroke(); break;
      case 'scatter': g.fillStyle = '#c8913a'; g.fillRect(-14, -4, 24, 8); g.fillStyle = '#4a4f55'; g.fillRect(-16, 2, 8, 10); g.fillStyle = '#f1dfb4'; for (let i = -1; i <= 1; i++) { g.beginPath(); g.arc(16, i * 7, 2.2, 0, TAU); g.fill(); } break;
      case 'censer': g.strokeStyle = '#c8913a'; g.lineWidth = 2; g.beginPath(); g.arc(0, 0, 13, 0, TAU); g.stroke(); for (let i = 0; i < 3; i++) { const a = i / 3 * TAU - 0.5; g.fillStyle = rg(g, Math.cos(a) * 13, Math.sin(a) * 13, 0, 6, [[0, '#fff2b0'], [0.5, '#ff7a2a'], [1, 'rgba(255,60,0,0)']]); g.beginPath(); g.arc(Math.cos(a) * 13, Math.sin(a) * 13, 6, 0, TAU); g.fill(); } break;
      default: {
        const sp = SPR['h_' + kind] || SPR[kind];
        if (kind !== 'wall' && kind !== 'tesla' && kind !== 'frost' && kind !== 'gen') g.drawImage(SPR.base, -18, -18, 36, 36);
        if (sp) { const sc = 34 / Math.max(sp.w, sp.h); g.drawImage(sp, -sp.w * sc / 2, -sp.h * sc / 2, sp.w * sc, sp.h * sc); }
      }
    }
  });
}

function buildAllArt() {
  buildEnemySprites(); buildStructSprites(); buildOutpostSprites(); buildTerrain();
}
