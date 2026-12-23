'use strict';
// ============================================================
// 총기 외형 조립 (WeaponVisualAssembler) · 무기고 UI
//  · 외형은 장착된 파츠 목록에서만 만든다 — 인벤토리 아이콘 · 무기고 미리보기 · 지휘관이 든 총이 같은 함수(faDrawSide)를 쓴다.
//  · 저장에는 파츠 목록만 남고 외형은 불러올 때 다시 조립된다 (저장/불러오기 후 동일).
// ============================================================

// ---------- 외형 ----------
const FA_KIND = {
  pistol:  { st: 0,  rx: 20, h: 3.2, hg: 0,  br: 2 },
  smg:     { st: 9,  rx: 20, h: 3.6, hg: 7,  br: 3 },
  bullpup: { st: 0,  rx: 30, h: 4.6, hg: 0,  br: 3 },
  rifle:   { st: 12, rx: 18, h: 3.8, hg: 12, br: 6 },
  bolt:    { st: 16, rx: 14, h: 3.4, hg: 10, br: 17 },
  shotgun: { st: 14, rx: 14, h: 3.8, hg: 10, br: 12 },
  lmg:     { st: 12, rx: 22, h: 4.8, hg: 14, br: 10 },
};
function faLookKey(it) { const F = it.fa; if (!F._k) F._k = it.b + '|' + FA_SLOT_ORDER.map(s => F.p[s] ? F.p[s].b : '').join(','); return F._k; }
function faPartLook(it, s) { const p = it.fa.p[s]; return p && FA_PART[p.b] ? FA_PART[p.b].look : null; }
// 총 전체 길이(단위) — 아이콘 맞춤용
function faLength(it) {
  const m = FA_MODEL[it.b], K = FA_KIND[m.look.k], st = faPartLook(it, 'stock'), bl = faPartLook(it, 'barrel'), hl = faPartLook(it, 'handguard'), mz = faPartLook(it, 'muzzle');
  const stL = m.slots.includes('stock') ? (it.fa.p.stock ? (st.k === 'none' ? 3 : st.k === 'fold' || st.k === 'min' ? K.st * 0.8 : K.st) : 2) : K.st;
  return stL + K.rx * (m.look.short ? 0.85 : 1) + (hl ? hl.len : K.hg) + Math.max(2, K.br + (bl ? bl.len : 0)) + (mz ? mz.len : 0);
}
// 측면 그림. x 는 -24 에서 시작해 오른쪽(총구)으로. s: 배율
function faDrawSide(g, it, s) {
  const m = FA_MODEL[it.b], L = m.look, K = FA_KIND[L.k], P = it.fa.p, has = sl => !!P[sl];
  const big = L.big ? 1.1 : 1, h = K.h * big, body = L.body || '#2a2c2e', wood = L.wood;
  g.save(); g.scale(s, s); g.lineWidth = 0.8; g.strokeStyle = '#0a0a0a';
  let x = -24;
  // 개머리판
  const stl = faPartLook(it, 'stock');
  let stL = K.st;
  if (m.slots.includes('stock')) {
    if (!has('stock')) stL = 2;
    else if (stl.k === 'none') stL = 3;
    else if (stl.k === 'fold' || stl.k === 'min') stL = K.st * 0.8;
  }
  if (stL > 3) {
    const k = stl ? stl.k : L.k === 'bolt' ? 'fix' : 'fix', sc = k === 'wood' ? (wood || '#5a3a22') : '#26282a';
    g.fillStyle = sc;
    if (k === 'col' || k === 'min') { g.fillRect(x + stL * 0.3, -1.2, stL * 0.7, 2.2); g.beginPath(); g.roundRect(x, -h + 0.5, stL * 0.45, h * 2 - 0.5, 1); g.fill(); g.stroke(); }
    else if (k === 'fold') { g.beginPath(); g.moveTo(x, -h + 1); g.lineTo(x + stL, -1.5); g.lineTo(x + stL, 1); g.lineTo(x, h + 1.5); g.lineTo(x + 2, h + 1.5); g.lineTo(x + 2, -h + 3); g.closePath(); g.fill(); g.stroke(); }
    else { g.beginPath(); g.moveTo(x, -h + 0.5); g.lineTo(x + stL, -h * 0.7); g.lineTo(x + stL, h * 0.8); g.lineTo(x, h + 2.5); g.closePath(); g.fill(); g.stroke(); }
  } else if (stl && stl.k === 'none') { g.fillStyle = '#26282a'; g.beginPath(); g.moveTo(x + 3, 0); g.lineTo(x, 7); g.lineTo(x + 3.5, 7.5); g.lineTo(x + 6, 1); g.closePath(); g.fill(); g.stroke(); }
  x += stL;
  // 기관부
  const rx = K.rx * (L.short ? 0.85 : 1), bx = x;
  if (L.k === 'bullpup') { g.fillStyle = lg(g, 0, -h, 0, h + 3, [[0, '#6a6e62'], [0.35, body], [1, '#121410']]); g.beginPath(); g.roundRect(bx, -h, rx, h * 2 + 3, 4); g.fill(); g.stroke(); g.fillStyle = '#0c0c0c'; g.beginPath(); g.ellipse(bx + rx * 0.55, h, 3.2, 1.6, 0, 0, TAU); g.fill(); }
  else { g.fillStyle = lg(g, 0, -h, 0, h, [[0, '#b8bcc0'], [0.3, body], [1, '#101214']]); g.beginPath(); g.roundRect(bx, -h, rx, h * 2, L.k === 'pistol' ? 1.5 : 1); g.fill(); g.stroke(); }
  if (L.k === 'pistol') { g.strokeStyle = 'rgba(255,255,255,0.18)'; for (let k = 0; k < 4; k++) { g.beginPath(); g.moveTo(bx + 2 + k * 1.4, -h + 0.6); g.lineTo(bx + 2 + k * 1.4, -h + 2.4); g.stroke(); } g.strokeStyle = '#0a0a0a'; }
  if (L.rail || has('optic') && L.k !== 'pistol') { g.fillStyle = '#1a1c1e'; g.fillRect(bx + 2, -h - 1.2, rx - 3, 1.2); for (let k = 0; k < rx - 4; k += 2) g.fillRect(bx + 2.5 + k, -h - 1.8, 1, 0.6); }
  // 권총 손잡이 (권총 · 불펍 제외)
  if (L.k === 'pistol') { g.fillStyle = L.col || '#1e2022'; g.beginPath(); g.moveTo(bx + 3, h); g.lineTo(bx + 0.5, h + 9); g.lineTo(bx + 6, h + 9.5); g.lineTo(bx + 8.5, h); g.closePath(); g.fill(); g.stroke(); }
  else if (L.k !== 'bullpup' && !(stl && stl.k === 'none')) { g.fillStyle = wood && L.k !== 'rifle' ? wood : '#1e2022'; g.beginPath(); g.moveTo(bx + 3, h - 0.5); g.lineTo(bx + 1, h + 6.5); g.lineTo(bx + 4.5, h + 7); g.lineTo(bx + 7, h); g.closePath(); g.fill(); g.stroke(); }
  x += rx;
  // 핸드가드
  const hl = faPartLook(it, 'handguard'), hgL = hl ? hl.len : K.hg;
  if (hgL > 0) {
    const hh = h * 0.82, hc = wood && (!hl || !hl.rail) ? wood : '#24262a';
    g.fillStyle = lg(g, 0, -hh, 0, hh, [[0, hc === wood ? '#8a6a44' : '#5a5e62'], [0.4, hc], [1, '#0c0c0c']]); g.beginPath(); g.roundRect(x, -hh, hgL, hh * 2, 1.2); g.fill(); g.stroke();
    if (hl && hl.rail) { g.fillStyle = '#121416'; for (let k = 1; k < hgL - 1; k += 2) { g.fillRect(x + k, -hh - 0.6, 1, 0.6); g.fillRect(x + k, hh, 1, 0.6); } }
    else if (L.k === 'shotgun') { g.fillStyle = wood || '#2a2a2a'; g.fillRect(x + 1, hh - 0.5, hgL - 2, 2.4); }
  }
  const hgX = x; x += hgL;
  // 총열
  const bl = faPartLook(it, 'barrel'), brL = Math.max(2, K.br + (bl ? bl.len : 0)), bw = L.k === 'shotgun' ? 1.7 : L.k === 'pistol' ? 1.3 : 1.15;
  if (L.k === 'pistol') { if (bl && bl.thread) { g.fillStyle = '#3a3c3e'; g.fillRect(x, -h + 0.8, brL, bw * 2); } }
  else { g.fillStyle = '#2a2c2e'; g.fillRect(x - 1, -bw - 0.3, brL + 1, bw * 2); g.fillStyle = 'rgba(255,255,255,0.22)'; g.fillRect(x - 1, -bw - 0.3, brL + 1, 0.5); }
  const mzY = L.k === 'pistol' ? -h + 0.8 + bw : -0.3;
  x += L.k === 'pistol' && !(bl && bl.thread) ? 0 : brL;
  // 탄창관 (산탄총)
  const ml = faPartLook(it, 'mag');
  if (ml && ml.k === 'tube') { const tl = hgL + brL * 0.7 + (ml.len || 0); g.fillStyle = '#1e2022'; g.fillRect(hgX, bw + 0.2, Math.min(tl, x - hgX + (ml.len || 0)), 2.2); g.strokeRect(hgX, bw + 0.2, Math.min(tl, x - hgX + (ml.len || 0)), 2.2); }
  // 총구 장치
  const mz = faPartLook(it, 'muzzle');
  if (mz) {
    const ml2 = mz.len;
    if (mz.k === 'sup') { g.fillStyle = lg(g, 0, mzY - 2.4, 0, mzY + 2.4, [[0, '#6a6e72'], [0.4, '#2a2c2e'], [1, '#0c0c0c']]); g.beginPath(); g.roundRect(x, mzY - 2.4, ml2, 4.8, 1.6); g.fill(); g.stroke(); }
    else if (mz.k === 'brake') { g.fillStyle = '#34363a'; g.fillRect(x, mzY - 1.8, ml2, 3.6); g.strokeRect(x, mzY - 1.8, ml2, 3.6); g.fillStyle = '#0a0a0a'; for (let k = 0.8; k < ml2 - 0.5; k += 1.4) g.fillRect(x + k, mzY - 1.8, 0.6, 1.1); }
    else if (mz.k === 'comp') { g.fillStyle = '#3a3c40'; g.fillRect(x, mzY - 1.6, ml2, 3.2); g.fillStyle = '#0a0a0a'; g.fillRect(x + 1, mzY - 1.6, 0.8, 1); }
    else if (mz.k === 'choke') { g.fillStyle = '#8a8070'; g.fillRect(x, mzY - 1.9, ml2 + 0.6, 3.8); }
    else { g.fillStyle = '#2e3034'; g.fillRect(x, mzY - 1.3, ml2, 2.6); g.fillStyle = '#0a0a0a'; g.fillRect(x + ml2 * 0.4, mzY - 0.3, ml2 * 0.6, 0.6); }
    x += ml2;
  }
  const end = x;
  // 탄창
  if (ml && ml.k !== 'tube') {
    const mx = L.k === 'bullpup' ? bx + rx * 0.3 : L.k === 'pistol' ? bx + 1.5 : bx + rx * 0.45, len = 4 + (ml.len || 0);
    g.fillStyle = '#1c1e20';
    if (ml.k === 'pistol') { if (ml.len) { g.fillRect(bx + 1.2, h + 9, 5, ml.len * 0.8); g.strokeRect(bx + 1.2, h + 9, 5, ml.len * 0.8); } }
    else if (ml.k === 'p90') { g.fillStyle = 'rgba(200,190,140,0.55)'; g.beginPath(); g.roundRect(bx + 2, -h - 2.2, rx - 6, 2.4, 1); g.fill(); g.stroke(); }
    else if (ml.k === 'drum') { g.fillStyle = lg(g, 0, h, 0, h + 10, [[0, '#4a4a4a'], [1, '#141414']]); g.beginPath(); g.arc(mx + 2, h + 4.5, 5, 0, TAU); g.fill(); g.stroke(); }
    else if (ml.k === 'box') { g.fillStyle = '#3a4032'; g.beginPath(); g.roundRect(mx - 1, h - 0.5, 9, 7 + (ml.len || 0), 1); g.fill(); g.stroke(); g.fillStyle = '#c8a24a'; g.fillRect(mx + 7, -1, 2, 1.2); }
    else if (ml.k === 'curve') { g.beginPath(); g.moveTo(mx, h); g.lineTo(mx + 4.2, h); g.quadraticCurveTo(mx + 5 + len * 0.25, h + len * 0.5, mx + 5 + len * 0.45, h + len); g.lineTo(mx + 1 + len * 0.45, h + len + 0.4); g.quadraticCurveTo(mx + len * 0.2, h + len * 0.5, mx, h); g.closePath(); g.fill(); g.stroke(); }
    else if (ml.k === 'quad') { g.fillRect(mx - 0.5, h, 6, len); g.strokeRect(mx - 0.5, h, 6, len); }
    else { g.fillRect(mx, h, 4.2, len); g.strokeRect(mx, h, 4.2, len); }
  }
  // 손잡이 · 양각대
  const gl = faPartLook(it, 'grip');
  if (gl) {
    const gx = hgL > 0 ? hgX + hgL * 0.55 : bx + rx * 0.8, gy = h * 0.82;
    g.fillStyle = '#1c1e20';
    if (gl.k === 'bipod') { g.strokeStyle = '#1c1e20'; g.lineWidth = 1; const by = hgL > 0 ? hgX + hgL - 1 : end - 6; g.beginPath(); g.moveTo(by, gy); g.lineTo(by - 3, gy + 8); g.moveTo(by, gy); g.lineTo(by + 2, gy + 8); g.stroke(); g.lineWidth = 0.8; g.strokeStyle = '#0a0a0a'; }
    else if (gl.k === 'a') { g.beginPath(); g.moveTo(gx - 1, gy); g.lineTo(gx + 4, gy); g.lineTo(gx - 1.5, gy + 3.2); g.closePath(); g.fill(); g.stroke(); }
    else { g.fillRect(gx, gy, 2.2, 5); g.strokeRect(gx, gy, 2.2, 5); }
  }
  // 전술 장비 (하부 앞쪽)
  const tl = faPartLook(it, 'tac');
  if (tl) {
    const tx = L.k === 'pistol' ? bx + rx - 8 : (hgL > 0 ? hgX + hgL - 6 : bx + rx - 7), ty = L.k === 'pistol' ? h + 0.2 : h * 0.82;
    g.fillStyle = '#202224'; g.beginPath(); g.roundRect(tx, ty, 5.5, 2.4, 0.8); g.fill(); g.stroke();
    g.fillStyle = tl.k === 'laser' ? '#ff3a3a' : '#fff6c8'; g.fillRect(tx + 5.2, ty + 0.5, 0.8, 1.4);
  }
  // 조준 장치
  const ol = faPartLook(it, 'optic');
  if (ol) {
    const ox = bx + (L.k === 'bullpup' ? rx * 0.35 : rx * 0.2), oy = -h - 1.2;
    if (ol.k === 'dot') { g.fillStyle = '#16181a'; g.fillRect(ox + 1, oy - 3, 6, 3); g.strokeRect(ox + 1, oy - 3, 6, 3); g.fillStyle = '#ff4a3a'; g.fillRect(ox + 4.5, oy - 2.2, 1, 1); }
    else if (ol.k === 'holo') { g.fillStyle = '#16181a'; g.fillRect(ox, oy - 3.6, 8, 3.6); g.strokeRect(ox, oy - 3.6, 8, 3.6); g.fillStyle = 'rgba(140,220,255,0.6)'; g.fillRect(ox + 1, oy - 3, 3, 2.4); }
    else if (ol.k === 'acog') { g.fillStyle = lg(g, 0, oy - 4, 0, oy, [[0, '#4a4e52'], [1, '#121416']]); g.beginPath(); g.moveTo(ox, oy); g.lineTo(ox + 1, oy - 3.6); g.lineTo(ox + 8, oy - 3.6); g.lineTo(ox + 9, oy); g.closePath(); g.fill(); g.stroke(); g.fillStyle = '#7fe0ff'; g.fillRect(ox + 8, oy - 3, 0.9, 2); }
    else { const sw = Math.min(18, rx + 4); g.fillStyle = lg(g, 0, oy - 4.6, 0, oy, [[0, '#5a5e62'], [1, '#141618']]); g.beginPath(); g.roundRect(ox - 2, oy - 3.8, sw, 3.2, 1.4); g.fill(); g.stroke(); g.fillRect(ox - 3, oy - 4.4, 3, 4.4); g.fillRect(ox + sw - 3, oy - 4.4, 3, 4.4); g.fillStyle = '#7fe0ff'; g.fillRect(ox + sw - 0.5, oy - 3.8, 0.7, 3.2); g.fillStyle = '#16181a'; g.fillRect(ox + sw * 0.35, oy - 0.6, 2, 0.8); }
  }
  // 상태: 손상 · 오염 (내구도 30 이하 녹 자국)
  if ((it.dur ?? 100) <= 30) { g.fillStyle = 'rgba(150,80,30,0.55)'; g.fillRect(bx + rx * 0.2, -h + 0.6, 2.4, 1.6); g.fillRect(bx + rx * 0.6, h - 2, 3, 1.2); }
  g.restore();
}
// 정해진 너비 안에 맞춰 가운데 그리기 (아이콘 · 미리보기)
function faDrawFit(g, it, W, H) {
  const Lt = faLength(it) + 4, s = Math.min(W / Lt, H / 22, 4.2);
  g.save(); g.translate(-(Lt * s) / 2 + 24 * s, -2 * s); faDrawSide(g, it, s); g.restore();
}
// 지휘관이 든 총 (HUMAN.wep 에 조립 열쇠별로 만든다)
function faHeldKey(it) {
  const k = 'fa:' + faLookKey(it);
  if (!HUMAN.wep[k]) { const Lt = faLength(it), s = Math.min(0.62, 48 / Lt); HUMAN.wep[k] = mk(90, 80, g => { g.translate(40, 40); g.translate(16, 5); faDrawSide(g, it, s); }); }
  return k;
}
// 부품 아이콘
function faDrawPartIcon(g, pid) {
  const P = FA_PART[pid], L = P.look || {};
  g.fillStyle = 'rgba(255,211,106,0.12)'; g.beginPath(); g.roundRect(-16, -16, 32, 32, 6); g.fill();
  // 부품만 그리기 위해 가상의 총을 만들어 그 부품 하나만 그린다 → 실제 외형과 같은 모양
  const host = FA_ORDER.find(id => faCanFitModelBare(id, P)) || 'm4a1';
  const fake = { b: host, k: 'wpn', dur: 100, fa: { p: { [P.slot]: { b: pid } }, load: 'std' } };
  g.save(); g.globalAlpha = 0.18; faDrawFit(g, fake, 30, 26); g.restore();
  g.lineWidth = 1.2; g.strokeStyle = '#0a0a0a';
  const col = { barrel: '#8a9096', muzzle: '#c8ccd0', optic: '#7fe0ff', stock: '#c8913a', handguard: '#9aa0a6', grip: '#ffd36a', mag: '#d8c08a', tac: '#fff6c8' }[P.slot];
  g.fillStyle = col;
  switch (P.slot) {
    case 'mag': if (L.k === 'drum') { g.beginPath(); g.arc(0, 2, 9, 0, TAU); g.fill(); g.stroke(); } else if (L.k === 'box') { g.fillRect(-9, -7, 18, 14); g.strokeRect(-9, -7, 18, 14); } else if (L.k === 'tube') { g.fillRect(-13, -2, 26, 4); g.strokeRect(-13, -2, 26, 4); } else { g.beginPath(); g.moveTo(-4, -11); g.lineTo(3, -11); g.quadraticCurveTo(L.k === 'curve' ? 6 : 3, 0, L.k === 'curve' ? 9 : 3, 6 + (L.len || 0) * 0.5); g.lineTo(L.k === 'curve' ? 2 : -4, 7 + (L.len || 0) * 0.5); g.quadraticCurveTo(L.k === 'curve' ? 0 : -4, 0, -4, -11); g.fill(); g.stroke(); } break;
    case 'optic': g.beginPath(); g.roundRect(-12, -5, 24, 9, 3); g.fill(); g.stroke(); g.fillStyle = '#0a2a3a'; g.beginPath(); g.arc(9, -0.5, 3, 0, TAU); g.fill(); if (L.k === 'dot' || L.k === 'holo') { g.fillStyle = '#ff4a3a'; g.beginPath(); g.arc(0, -0.5, 1.6, 0, TAU); g.fill(); } break;
    case 'muzzle': g.beginPath(); g.roundRect(-12, -4, 24, 8, L.k === 'sup' ? 3 : 1); g.fill(); g.stroke(); if (L.k === 'brake') { g.fillStyle = '#0a0a0a'; for (let k = -8; k < 10; k += 4) g.fillRect(k, -4, 1.5, 3); } break;
    case 'barrel': g.fillRect(-14, -2, 28, 4); g.strokeRect(-14, -2, 28, 4); if (L.thread) { g.fillStyle = '#0a0a0a'; for (let k = 9; k < 14; k += 1.4) g.fillRect(k, -2, 0.6, 4); } break;
    case 'stock': g.beginPath(); g.moveTo(-13, -6); g.lineTo(10, -3); g.lineTo(10, 3); g.lineTo(-13, 8); g.closePath(); g.fill(); g.stroke(); break;
    case 'handguard': g.beginPath(); g.roundRect(-13, -4, 26, 8, 2); g.fill(); g.stroke(); if (L.rail) { g.fillStyle = '#0a0a0a'; for (let k = -11; k < 12; k += 3) g.fillRect(k, -4, 1.4, 1.4); } break;
    case 'grip': if (L.k === 'bipod') { g.strokeStyle = col; g.lineWidth = 2.4; g.beginPath(); g.moveTo(0, -8); g.lineTo(-7, 10); g.moveTo(0, -8); g.lineTo(7, 10); g.stroke(); } else { g.fillRect(-3, -8, 6, 16); g.strokeRect(-3, -8, 6, 16); } break;
    case 'tac': g.beginPath(); g.roundRect(-10, -4, 20, 8, 2); g.fill(); g.stroke(); g.fillStyle = L.k === 'laser' ? '#ff3a3a' : '#ffffff'; g.beginPath(); g.arc(10, 0, 2.4, 0, TAU); g.fill(); break;
  }
}
function faCanFitModelBare(id, P) { const m = FA_MODEL[id]; return m.slots.includes(P.slot) && P.fits.some(f => m.tags.includes(f)); }

// ---------- 인벤토리 상세 줄 (무기고 비교와 같은 계산기) ----------
const faPct = v => (v >= 0 ? '' : '') + v.toFixed(1) + '%';
function faStatRows(it, st) {
  const ws = wStats(it), m = FA_MODEL[it.b];
  const dmg = st.dmg * ws.mul;
  return [
    ['분류', `${FA_CAT_NAME[m.cat]} · ${m.real.mfr}`],
    ['구경 · 탄종', `${FA_CAL[m.cal].name} · ${st.load.name}`],
    ['발사 모드', st.modes.map(x => x === st.fm ? `<u>${FA_MODE_NAME[x]}</u>` : FA_MODE_NAME[x]).join(' / ')],
    ['피해', `${Math.round(dmg)}${st.pellets > 1 ? ' × ' + st.pellets : ''}`, dmg * st.pellets],
    ['연사 속도', `${st.rpm}발/분 (${(st.cd * ws.cdm).toFixed(3)}초)`, 60 / (st.cd * ws.cdm)],
    ['탄속', `${Math.round(st.sp)}`, st.sp],
    ['사거리', `${Math.round(st.range)}`, st.range],
    ['확산', `${(st.spread * 57.3).toFixed(1)}°`, -st.spread],
    ['반동', `${st.recoil.toFixed(3)}`, -st.recoil],
    ['조준·전환', `${st.ready.toFixed(2)}초`, -st.ready],
    ['재장전', st.rlPer ? `${st.rl.toFixed(2)}초 + 발당 ${st.rlPer.toFixed(2)}초` : `${st.rl.toFixed(2)}초`, -st.rl],
    ['탄창', `${it.mag ?? 0} / ${st.mag}`, st.mag],
    ['관통', `${st.pen}`, st.pen],
    ['무게', `${st.wt.toFixed(2)}kg (이동 ${Math.round(st.moveM * 100)}%)`, -st.wt],
    ['소음 (적 감지 반경)', `${Math.round(st.noise)}`, -st.noise],
    ['총구 섬광', `${Math.round(st.flash)}`, -st.flash],
    ['신뢰성', `${st.rel.toFixed(2)}% (걸림 ${st.jamP > 0 ? '약 ' + Math.round(1 / st.jamP) + '발에 1회' : '없음'})`, st.rel],
  ];
}
function faStatLines(it) {
  const st = faStats(it), rows = faStatRows(it, st), F = it.fa, m = FA_MODEL[it.b];
  let h = rows.map(([a, b]) => `<div class="row"><span>${a}</span><b>${b}</b></div>`).join('');
  h += `<div class="row"><span>보유 탄</span><b>${esc(faAmmoName(it))} ${faAmmoHave(it)}</b></div>`;
  h += `<div class="row"><span>상태</span><b>내구도 ${Math.round(it.dur)} / ${faDurCap(it)} · 마모 ${Math.round(F.wear || 0)} · 오염 ${Math.round(F.dirt || 0)}${F.jam ? ' · <span class="warn">걸림</span>' : ''}</b></div>`;
  h += `<div class="row"><span>부품</span><b>${m.slots.map(s => F.p[s] ? FA_PART[F.p[s].b].name : null).filter(Boolean).join(', ') || '없음'}</b></div>`;
  if (it.tune) h += `<div class="row"><span>정밀 조율</span><b>${it.tune}단계 (피해 +${Math.round(it.tune * TUNE_DMG * 100)}%)</b></div>`;
  const ms = mastery(it.b); h += `<div class="row"><span>계열 숙련도</span><b>Lv${ms.lv}${ms.evo ? ' · 진화' : ''} (${FA_CAT_NAME[m.cat]})</b></div>`;
  if (F.legacy) h += `<p class="dsc">총기 개편 전 「${(WEAPONS[F.legacy.b] || {}).name || F.legacy.b}」에서 바뀐 총이다 (이전 등급은 없어졌다).</p>`;
  return h;
}
function faPartLines(it) {
  const P = FA_PART[it.b];
  const models = FA_ORDER.filter(id => faCanFitModelBare(id, P) || (P.fits.some(f => f === 'pic_low' || f === 'th9' || f === 'th45' || f === 'th12' || f === 'pic') && faFitViaParts(id, P))).map(id => FA_MODEL[id].name);
  return `<div class="row"><span>자리</span><b>${FA_SLOT_NAME[P.slot]}</b></div><div class="row"><span>효과</span><b>${faFxText(P)}</b></div><div class="row"><span>규격</span><b>${P.fits.map(f => FA_TAG_NAME[f] || f).join(' / ')}</b></div><div class="row"><span>맞는 총</span><b>${models.join(', ') || '-'}</b></div>`;
}
// 다른 부품이 규격을 제공하면 맞는 총 (예: 레일 핸드가드 → 손잡이)
function faFitViaParts(id, P) {
  const m = FA_MODEL[id]; if (!m.slots.includes(P.slot)) return false;
  for (const q in FA_PART) { const Q = FA_PART[q]; if (Q.gives && Q.gives.some(g => P.fits.includes(g)) && m.slots.includes(Q.slot) && Q.fits.some(f => m.tags.includes(f))) return true; }
  return false;
}

// ---------- 무기고 UI ----------
function armoryGuns() {
  const I = S.inv, out = [];
  I.eq.w.forEach((it, i) => { if (isFA(it)) out.push({ it, loc: '무기 ' + (i + 1) }); });
  I.bag.forEach(it => { if (isFA(it)) out.push({ it, loc: '가방' }); });
  if (inSafeZone()) I.stash.forEach(it => { if (isFA(it)) out.push({ it, loc: '보관함' }); });
  return out;
}
function openArmory(uid) {
  if (!S || G.title) return;
  if (G.invOpen) closeInv(); if (G.craftOpen) closeCraft();
  const L = armoryGuns(); if (!L.length) { notify('무기고: 가진 실총이 없다.', 'info'); return; }
  G.armOpen = true; G.firing = false;
  if (uid && L.some(x => x.it.uid === uid)) G.armSel = uid; else if (!L.some(x => x.it.uid === G.armSel)) G.armSel = (handGun() && isFA(handGun()) ? handGun() : L[0].it).uid;
  G.armSlot = G.armSlot || null; G.armHover = null;
  armEnsureDom(); $('armory').classList.add('show'); renderArmory();
}
function closeArmory() { G.armOpen = false; G.armHover = null; const el = $('armory'); if (el) el.classList.remove('show'); }
function armEnsureDom() {
  if ($('armory')) return;
  const d = document.createElement('div'); d.id = 'armory'; d.className = 'modal'; d.innerHTML = '<div class="inner box" id="armbox"></div>';
  document.body.appendChild(d);
}
function armGun() { const L = armoryGuns(), f = L.find(x => x.it.uid === G.armSel); return f ? f.it : null; }
// 비교: 현재 vs 이 부품으로 바꿨을 때
function armDelta(it, slot, pid) {
  const a = faStats(it), b = faStats(it, { with: { [slot]: pid } }), ra = faStatRows(it, a), rb = faStatRows(it, b);
  const out = [];
  for (let i = 0; i < ra.length; i++) { const va = ra[i][2], vb = rb[i][2]; if (va === undefined || Math.abs(vb - va) < 1e-6) continue; const pct = va ? (vb - va) / Math.abs(va) * 100 : 0; out.push({ n: ra[i][0], a: ra[i][1], b: rb[i][1], good: vb > va, pct }); }
  return out;
}
function renderArmory() {
  if (!G.armOpen) return;
  const it = armGun(); if (!it) { closeArmory(); return; }
  const m = FA_MODEL[it.b], st = faStats(it), F = it.fa, pool = faPartPool(), L = armoryGuns(), safe = inSafeZone();
  const slot = G.armSlot && m.slots.includes(G.armSlot) ? G.armSlot : null;
  let h = `<div class="ihead"><b>무기고</b><small>부품은 가방${safe ? '·보관함' : ''}에 있는 실물만 장착된다 · 빼낸 부품은 가방으로 돌아간다 · [${keyLabel(KEYMAP.armory)}] / Esc 닫기</small><button id="armclose">✕</button></div>`;
  h += `<div class="armgrid"><div class="armlist">${L.map(x => `<div class="armg${x.it.uid === it.uid ? ' sel' : ''}" data-ag="${x.it.uid}"><canvas data-ic="${x.it.uid}"></canvas><div><b>${esc(itemName(x.it))}</b><small>${x.loc} · ${FA_CAT_NAME[FA_MODEL[x.it.b].cat]}</small></div></div>`).join('')}</div>`;
  h += `<div class="armmain"><div class="armprev"><canvas id="armcv" width="600" height="140"></canvas><div class="armtitle"><b>${esc(m.name)}</b><small>${m.real.mfr} · ${m.real.cal} · ${m.real.action}</small><small class="dsc">실제 정보: 제조사 · 구경 · 작동 방식만 표기. 아래 수치는 게임용 값이다.</small></div></div>`;
  // 슬롯
  h += `<div class="armslots">${m.slots.map(s => { const p = F.p[s]; return `<button class="aslot${slot === s ? ' on' : ''}" data-as="${s}"><small>${FA_SLOT_NAME[s]}</small><b>${p ? esc(FA_PART[p.b].name) : '— 비어 있음 —'}</b></button>`; }).join('')}</div>`;
  h += `<div class="armcmp" id="armcmp"><p class="dsc">비교: 자리를 고른 뒤 부품 위에 마우스를 올리면 바뀌는 성능과 외형이 여기에 나온다.</p></div>`;
  // 선택한 슬롯의 부품 목록
  if (slot) {
    const cur = F.p[slot];
    h += `<div class="armparts"><h4>${FA_SLOT_NAME[slot]} — 가진 부품 <small>마우스를 올리면 바뀌는 성능이 보인다</small></h4>`;
    if (cur) h += `<div class="apart cur"><canvas data-pc="${cur.b}"></canvas><div><b>장착 중: ${esc(FA_PART[cur.b].name)}</b><small>${faFxText(FA_PART[cur.b])}</small></div><button data-aa="rm" data-v="${slot}">분리 → 가방</button></div>`;
    const mine = pool.filter(x => FA_PART[x.it.b].slot === slot), seen = new Set();
    for (const x of mine) {
      const pid = x.it.b; if (seen.has(pid)) continue; seen.add(pid);
      const n = mine.filter(y => y.it.b === pid).length, c = faCanFit(it, slot, pid);
      h += `<div class="apart${c.ok ? '' : ' no'}" data-ah="${pid}"><canvas data-pc="${pid}"></canvas><div><b>${esc(FA_PART[pid].name)}${n > 1 ? ' ×' + n : ''} <em>${x.loc === 'stash' ? '보관함' : '가방'}</em></b><small>${faFxText(FA_PART[pid])}</small>${c.ok ? '' : `<small class="warn">장착 불가: ${esc(c.why)}</small>`}</div>${c.ok ? `<button data-aa="in" data-v="${x.it.uid}">장착</button>` : ''}</div>`;
    }
    // 아직 없는 호환 부품 (어디서 구하는지 안내)
    const want = faCompatList(it, slot).filter(pid => !seen.has(pid) && (!cur || cur.b !== pid));
    if (want.length) h += `<p class="dsc">이 자리에 맞는 다른 부품 (보유하지 않음): ${want.map(pid => `<span title="${FA_PART[pid].src.map(s => ({ mil: '군 시설', fac: '공장·정비소', lab: '연구 시설', civ: '민간 건물' })[s] || s).join(', ')}에서 주로 나온다">${esc(FA_PART[pid].name)}</span>`).join(', ')} — 건물 수색 · 떠돌이 상단에서 구할 수 있다.</p>`;
    h += '</div>';
  }
  h += `</div><div class="armside"><h4>성능 <small>전투와 같은 계산</small></h4>${faStatRows(it, st).map(([a, b]) => `<div class="row"><span>${a}</span><b>${b}</b></div>`).join('')}`;
  // 탄약 · 모드
  const cal = FA_CAL[m.cal];
  h += `<h4>탄약 <small>${cal.name} · 탄창 ${it.mag}/${st.mag}</small></h4><div class="acts">${cal.loads.map(l => `<button data-aa="load" data-v="${l}" class="${F.load === l ? 'on' : ''}" ${F.load === l ? 'disabled' : ''} title="${FA_LOAD[l].desc}">${FA_LOAD[l].name} <i>${faAmmoHave(it, l)}</i></button>`).join('')}</div><p class="dsc">${FA_LOAD[F.load].desc} 탄종을 바꾸면 탄창의 탄은 보유량으로 돌아간다. ${cal.name} 이외의 탄은 넣을 수 없다.</p>`;
  if (m.modes.length > 1) h += `<h4>발사 모드 <small>[${keyLabel(KEYMAP.fmode)}]</small></h4><div class="acts">${m.modes.map(x => `<button data-aa="fm" data-v="${x}" ${F.fm === x ? 'disabled class="on"' : ''}>${FA_MODE_NAME[x]}</button>`).join('')}</div>`;
  // 상태 · 정비
  const rc = repairCostItem(it), cc = faCleanCost(it), canFix = safe || nearStation('modbench') || nearStation('workshop');
  h += `<h4>상태</h4><div class="row"><span>내구도</span><b>${Math.round(it.dur)} / ${faDurCap(it)}</b></div><div class="row"><span>마모 (수리 상한 감소)</span><b>${Math.round(F.wear || 0)}</b></div><div class="row"><span>오염</span><b>${Math.round(F.dirt || 0)}</b></div><div class="row"><span>신뢰성</span><b>${st.rel.toFixed(2)}%</b></div>`;
  h += `<div class="acts">${rc ? `<button data-aa="repair" ${canFix ? '' : 'disabled'}>수리 <i>${matTxt(rc)}</i>${canFix ? '' : '<em>요새·거점·작업 시설 근처</em>'}</button>` : ''}${cc ? `<button data-aa="clean">청소 <i>${matTxt(cc)}</i></button>` : ''}${F.jam ? '<button data-aa="unjam">걸림 해소</button>' : ''}<button data-aa="strip" ${Object.keys(F.p).length ? '' : 'disabled'}>부품 모두 분리</button></div>`;
  // 프리셋
  const pres = (S.inv.faPre || []).filter(p => p.model === it.b);
  h += `<h4>프리셋 <small>${m.name} 구성 저장 · 가진 부품으로만 불러온다</small></h4><div class="acts"><button data-aa="psave">현재 구성 저장</button>${pres.map((p, i) => `<button data-aa="pload" data-v="${i}">${esc(p.name)}</button><button data-aa="pdel" data-v="${i}" class="danger">✕</button>`).join('')}</div>`;
  h += '</div></div>';
  const box = $('armbox'); box.innerHTML = h; paintIcons(box);
  box.querySelectorAll('canvas[data-pc]').forEach(cv => { cv.width = 40; cv.height = 40; cv.getContext('2d').drawImage(itemIcon({ k: 'fpart', b: cv.dataset.pc }, 40), 0, 0, 40, 40); });
  armDrawPreview(it, null);
  $('armclose').onclick = closeArmory;
  box.querySelectorAll('[data-ag]').forEach(el => el.onclick = () => { G.armSel = +el.dataset.ag; renderArmory(); });
  box.querySelectorAll('[data-as]').forEach(el => el.onclick = () => { G.armSlot = G.armSlot === el.dataset.as ? null : el.dataset.as; renderArmory(); });
  box.querySelectorAll('[data-aa]').forEach(el => el.onclick = e => { e.stopPropagation(); armAct(el.dataset.aa, el.dataset.v); });
  box.querySelectorAll('[data-ah]').forEach(el => {
    el.onmouseenter = () => { G.armHover = el.dataset.ah; armShowCompare(it, slot, el.dataset.ah); };
    el.onmouseleave = () => { G.armHover = null; armShowCompare(it, slot, null); };
  });
}
function armShowCompare(it, slot, pid) {
  const el = $('armcmp'); if (!el) return;
  if (!pid || !slot) { el.innerHTML = '<p class="dsc">비교: 자리를 고른 뒤 부품 위에 마우스를 올리면 바뀌는 성능과 외형이 여기에 나온다.</p>'; armDrawPreview(it, null); return; }
  const c = faCanFit(it, slot, pid);
  if (!c.ok) { el.innerHTML = `<p class="warn">장착 불가 — ${esc(c.why)}</p>`; return; }
  const D = armDelta(it, slot, pid);
  el.innerHTML = `<h4>비교: ${esc(FA_PART[pid].name)} 장착 시</h4>` + (D.length ? D.map(d => `<div class="row"><span>${d.n}</span><b>${d.a} → <span class="${d.good ? 'up' : 'dn'}">${d.b}</span></b></div>`).join('') : '<p class="dsc">수치 변화 없음 (외형만 같은 계열)</p>');
  armDrawPreview(it, { [slot]: pid });
}
// 미리보기: 실제 조립 함수로 그린다 (with: 가정한 구성)
function armDrawPreview(it, w) {
  const cv = $('armcv'); if (!cv) return; const g = cv.getContext('2d'); const W = cv.width, H = cv.height;
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H);
  g.fillStyle = 'rgba(255,255,255,0.03)'; for (let x = 0; x < W; x += 20) g.fillRect(x, 0, 1, H); for (let y = 0; y < H; y += 20) g.fillRect(0, y, W, 1);
  let show = it;
  if (w) { const p = Object.assign({}, it.fa.p); for (const s in w) p[s] = { b: w[s] }; show = { b: it.b, k: 'wpn', dur: it.dur, fa: { p, load: it.fa.load } }; }
  g.save(); g.translate(W / 2, H / 2); g.lineJoin = 'round'; g.lineCap = 'round'; faDrawFit(g, show, W - 40, H - 30); g.restore();
  if (w) { g.fillStyle = '#ffd36a'; g.font = 'bold 12px "Noto Sans KR",sans-serif'; g.fillText('미리보기', 10, 18); }
}
function armAct(a, v) {
  const it = armGun(); if (!it) return; const P = S.player;
  const swapBusy = () => { if (P._rl && P._rl.uid === it.uid) P._rl = null; };
  switch (a) {
    case 'in': {
      const f = findItem(+v); if (!f || f.it.k !== 'fpart') return;
      if (f.loc === 'stash' && !inSafeZone()) return notify('보관함 부품은 요새·거점 근처에서만 꺼낼 수 있다.', 'warn');
      const slot = FA_PART[f.it.b].slot, c = faCanFit(it, slot, f.it.b); if (!c.ok) return notify('장착 불가: ' + c.why, 'warn');
      removeFound(f); const r = faInstall(it, slot, f.it); faGiveBack(r.out); swapBusy();
      notify(`장착: ${FA_PART[f.it.b].name}${r.out.length ? ' — 분리: ' + r.out.map(x => FA_PART[x.b].name).join(', ') : ''}`, 'good'); SFX.play('build'); break;
    }
    case 'rm': { const r = faRemove(it, v); faGiveBack(r.out); swapBusy(); if (r.out.length) notify(`분리: ${r.out.map(x => FA_PART[x.b].name).join(', ')} → 가방`, 'info'); SFX.play('pick'); break; }
    case 'strip': { const n = faStripAll(it); swapBusy(); notify(`부품 ${n}개를 모두 분리했다.`, 'info'); break; }
    case 'load': if (faSetLoad(it, v)) { swapBusy(); notify(`탄종: ${faAmmoName(it)} — 재장전하라.`, 'info'); } break;
    case 'fm': if (FA_MODEL[it.b].modes.includes(v)) it.fa.fm = v; break;
    case 'repair': repairItem(it.uid); break;
    case 'clean': faClean(it); break;
    case 'unjam': it.fa.jam = false; break;
    case 'psave': { const n = (S.inv.faPre || []).filter(p => p.model === it.b).length + 1; faPresetSave(it, `구성 ${n}`); notify('프리셋 저장', 'good'); break; }
    case 'pload': { const pre = (S.inv.faPre || []).filter(p => p.model === it.b)[+v]; if (!pre) return; const miss = faPresetApply(it, pre); swapBusy(); notify(miss.length ? `프리셋 일부 적용 — 없는 부품: ${miss.join(', ')}` : `프리셋 「${pre.name}」 적용`, miss.length ? 'warn' : 'good'); break; }
    case 'pdel': { const list = (S.inv.faPre || []).filter(p => p.model === it.b), pre = list[+v]; S.inv.faPre = S.inv.faPre.filter(p => p !== pre); break; }
  }
  refreshStats(); refreshAmmoHud(); renderArmory(); saveGame(true);
}
