'use strict';
// ============================================================
// 구운 스프라이트 (img/s/*.webp ← tools/sprites) — 몬스터 · 보스 · 사람
// 그림이 아직 안 왔거나 받지 못했으면 null 을 돌려주고, 부르는 쪽이 예전 코드 그림으로 그린다.
// 한 장의 판(가로 최대 8칸)에서 필요한 칸만 잘라 그린다. 처음 쓸 때 판과 절반 크기 판을 만든다.
// ============================================================
const ART = {};
function artLoad() {
  if (typeof SPRITE_META === 'undefined' || typeof Image === 'undefined') return;
  for (const k in SPRITE_META) { const im = new Image(); im.decoding = 'async'; im.onload = () => { ART[k] = { im, m: SPRITE_META[k], fr: null }; }; im.src = `./img/s/${k}.webp`; }
}
artLoad();
function artGet(k, i) {
  const A = ART[k]; if (!A) return null;
  if (!A.fr) {
    const [n, w, h, pw, ph] = A.m, W = A.im.naturalWidth, H = A.im.naturalHeight, at = document.createElement('canvas'); at.width = W; at.height = H; at.getContext('2d').drawImage(A.im, 0, 0);
    const lo = document.createElement('canvas'); lo.width = W >> 1; lo.height = H >> 1; const g = lo.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(at, 0, 0, lo.width, lo.height);
    A.fr = []; for (let q = 0; q < n; q++) A.fr.push({ at, al: lo, sx: (q % 8) * pw, sy: (q / 8 | 0) * ph, sw: pw, sh: ph, w, h }); A.im = null;
  }
  const n = A.fr.length; return A.fr[((i | 0) % n + n) % n];
}
// 현재 좌표계에 그대로
function artPut(c, s, x, y, w, h, small) { small ? c.drawImage(s.al, s.sx / 2, s.sy / 2, s.sw / 2, s.sh / 2, x, y, w, h) : c.drawImage(s.at, s.sx, s.sy, s.sw, s.sh, x, y, w, h); }
function artSpr(c, s, x, y, rot, sc) {
  sc = sc || 1; const w = s.w * sc, h = s.h * sc, small = G.cam.z * DPR * w < s.sw * 0.55;
  if (!rot) { artPut(c, s, x - w / 2, y - h / 2, w, h, small); return; }
  const co = Math.cos(rot), si = Math.sin(rot), m = c.getTransform(); c.transform(co, si, -si, co, x, y); artPut(c, s, -w / 2, -h / 2, w, h, small); c.setTransform(m);
}
// 레이어 한 장: 이미 옮기고 돌린 좌표계에서 u = 단위 배율
function artLay(c, k, i, x, y, rot, u) { const s = artGet(k, i); if (!s) return; if (rot) { c.save(); c.translate(x, y); c.rotate(rot); artPut(c, s, -s.w * u / 2, -s.h * u / 2, s.w * u, s.h * u, false); c.restore(); } else artPut(c, s, x - s.w * u / 2, y - s.h * u / 2, s.w * u, s.h * u, false); }
// 걸음 위상: 실제로 움직인 거리만큼 다리가 움직인다. 멈추면 멈춘다.
function artGait(e, stride) {
  const t = G.t, dt = Math.min(0.1, Math.max(0, t - (e._gt ?? t))); e._gt = t; const d = Math.hypot(e.x - (e._gx ?? e.x), e.y - (e._gy ?? e.y)); e._gx = e.x; e._gy = e.y;
  if (d < 200) e._gp = (e._gp || 0) + Math.min(d / stride, dt * 2.6); return (e._gp || 0) * 8;
}
const ART_STRIDE = { swarm: 16, brute: 40, spitter: 20, shieldbug: 24, burrower: 18, disruptor: 22, sapper: 26, artillery: 22, nestguard: 34, splitter: 20, bulwark: 18, healer: 20, brood: 22 };
const ART_TIME = { flyer: 2.6, bloater: 0.8 }; // 초당 되풀이 — 날갯짓 · 부풀기
function artFoe(e) { const t = e.type; if (!ART[t]) return null; return artGet(t, ART_TIME[t] ? (G.t * ART_TIME[t] + (e.ph0 ?? (e.ph0 = Math.random()))) * 8 : artGait(e, ART_STRIDE[t] || 22)); }
function artShadow(c, x, y, rx, ry, a) { c.fillStyle = `rgba(0,0,0,${a || 0.26})`; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, TAU); c.fill(); }
// 심해 생물 — 그렸으면 true
const ART_DEEP = { eel: 1.6, angler: 1.2, jelly: 0.7, squid: 1, shade: 0.8 };
function artDeep(c, e) {
  const k = ART_DEEP[e.deepK] ? e.deepK : 'shade', s = artGet(k === 'shade' ? 'shade_' : k, (G.t * ART_DEEP[k] + (e.ph0 ?? (e.ph0 = Math.random()))) * 8); if (!s) return false;
  const rot = k === 'jelly' ? G.t * 0.15 + e.ph0 * 6 : k === 'shade' ? G.t * 0.8 : e.face; if (k === 'jelly') c.globalAlpha = 0.88; artSpr(c, s, e.x, e.y, rot, 1); c.globalAlpha = 1;
  if (k === 'jelly' || k === 'shade') { c.globalCompositeOperation = 'lighter'; glow(c, e.x, e.y, 24 + Math.sin(G.t * 4 + e.ph0 * 6) * 5, k === 'jelly' ? 'rgba(127,200,255,0.35)' : 'rgba(194,122,255,0.45)'); c.globalCompositeOperation = 'source-over'; }
  return true;
}
// 장 보스 — 이미 e 위치 · 방향 · ARC_DRAW_SC 가 적용된 좌표계. 부위가 부서지면 그 레이어가 빠진다.
function artArc(c, e, r, t) {
  const u = r / 60, k = e.arc, on = p => !partBroken(e, p);
  if (k === 'overseer') {
    if (!ART.ov_hull) return false; const tr = on('tracks'); e._trk = (e._trk || 0) + (tr ? 0.16 : 0.05); artLay(c, 'ov_hull', e._trk, 0, 0, 0, u);
    if (!tr) { c.strokeStyle = '#ff9a3a'; c.lineWidth = 3; c.beginPath(); c.moveTo(r * 0.1, r * 0.5); c.lineTo(r * 0.3, r * 0.72); c.lineTo(r * 0.5, r * 0.62); c.lineTo(r * 0.62, r * 0.9); c.stroke(); }
    const cn = on('cannon'), chg = e._charge ? clamp((G.t - e._charge) / 1.1, 0, 1) : 0; artLay(c, cn ? 'ov_cannon' : 'ov_stump', 0, r * 0.95 - chg * r * 0.12, 0, 0, u);
    if (chg > 0) { c.globalCompositeOperation = 'lighter'; glow(c, r * 1.7, 0, r * (0.3 + chg * 0.6), 'rgba(255,190,80,0.8)'); c.globalCompositeOperation = 'source-over'; }
    if (on('radar')) { artLay(c, 'ov_radar', 0, -r * 0.72, 0, t * 2.2, u); c.globalCompositeOperation = 'lighter'; c.fillStyle = 'rgba(255,90,58,0.08)'; c.beginPath(); c.moveTo(-r * 0.72, 0); c.arc(-r * 0.72, 0, r * 3, t * 2.2 - 0.25, t * 2.2 + 0.25); c.closePath(); c.fill(); c.globalCompositeOperation = 'source-over'; }
    if (e.hp < e.maxhp * 0.5 && Math.random() < 0.2) addFx('smoke', e.x + rand(-r, r) * 0.5, e.y + rand(-r, r) * 0.5, 16, 'rgba(50,45,40,0.6)');
  } else if (k === 'amp') {
    if (!ART.am_body) return false; artLay(c, 'am_body', t * (2.6 + (e.bph || 0) * 1.2), 0, 0, 0, u); const live = [];
    for (const [p, px, py] of [['coilF', 1.05, 0], ['coilL', -0.55, -0.95], ['coilR', -0.55, 0.95]]) { const a = on(p); artLay(c, a ? 'am_coil' : 'am_dead', 0, px * r, py * r, 0, u); if (a) live.push([px * r, py * r]); }
    c.globalCompositeOperation = 'lighter'; c.strokeStyle = 'rgba(210,255,140,0.8)'; c.lineWidth = 2;
    if (live.length > 1) for (let i = 0; i < live.length; i++) { const a = live[i], b = live[(i + 1) % live.length]; c.beginPath(); c.moveTo(a[0], a[1]); for (let q = 1; q < 6; q++) c.lineTo(lerp(a[0], b[0], q / 6) + rand(-9, 9), lerp(a[1], b[1], q / 6) + rand(-9, 9)); c.lineTo(b[0], b[1]); c.stroke(); }
    glow(c, 0, 0, r * 0.45, 'rgba(200,255,110,0.4)'); c.globalCompositeOperation = 'source-over'; if (Math.random() < 0.15) addFx('smoke', e.x + rand(-r, r), e.y + rand(-r, r), 18, 'rgba(160,220,90,0.35)');
  } else if (k === 'net') {
    if (!ART.nt_body) return false; c.translate(0, Math.sin(t * 2) * 4);
    if (on('bay')) artLay(c, 'nt_bay', 0, -r * 1.05, 0, 0, u); if (on('emitter')) artLay(c, 'nt_emit', 0, r * 1.02, 0, 0, u); if (on('shieldG')) artLay(c, 'nt_gen', 0, 0, r * 1.02, 0, u);
    artLay(c, 'nt_body', 0, 0, 0, 0, u); artLay(c, 'nt_ring', 0, 0, 0, t * 0.8, u);
    c.globalCompositeOperation = 'lighter'; glow(c, 0, 0, r * (0.3 + Math.sin(t * 5) * 0.04), 'rgba(127,224,255,0.6)'); if (on('emitter')) glow(c, r * 1.35, 0, r * (0.2 + Math.sin(t * 6) * 0.05), 'rgba(127,224,255,0.6)'); c.globalCompositeOperation = 'source-over';
    if (on('shieldG')) { c.strokeStyle = `rgba(127,224,255,${0.25 + Math.sin(t * 3) * 0.1})`; c.lineWidth = 2; for (let q = 0; q < 12; q++) { const a = q / 12 * TAU + t * 0.3; c.beginPath(); for (let j = 0; j < 7; j++) { const b = j / 6 * TAU; c.lineTo(Math.cos(a) * r * 1.5 + Math.cos(b) * r * 0.2, Math.sin(a) * r * 1.5 + Math.sin(b) * r * 0.2); } c.stroke(); } }
  } else {
    if (!ART.or_body) return false; const P = S.player, la = Math.atan2(P.y - e.y, P.x - e.x) - e.face, fins = on('fins');
    if (fins) artLay(c, 'or_fins', 0, -r * 1.02, 0, 0, u); else if (Math.random() < 0.2) addFx('smoke', e.x - Math.cos(e.face) * r, e.y - Math.sin(e.face) * r, 14, 'rgba(60,40,55,0.6)');
    for (let q = 0; q < 3; q++) artLay(c, 'or_ring', 0, 0, 0, t * (0.6 + q * 0.35) * (q % 2 ? -1 : 1), u * (0.86 + q * 0.17));
    for (const [p, sy] of [['lensL', -1], ['lensR', 1]]) if (on(p)) artLay(c, 'or_lens', 0, 0, sy * r * 1.1, 0, u); else { c.fillStyle = '#120a10'; c.beginPath(); c.arc(0, sy * r * 1.05, r * 0.15, 0, TAU); c.fill(); }
    artLay(c, 'or_body', 0, 0, 0, 0, u); artLay(c, 'or_eye', 0, Math.cos(la) * r * 0.14, Math.sin(la) * r * 0.14, la, u);
    c.globalCompositeOperation = 'lighter'; glow(c, 0, 0, r * (0.95 + Math.sin(t * 4) * 0.08), 'rgba(255,90,122,0.22)'); c.globalCompositeOperation = 'source-over';
    if ((e.bph || 0) >= 1) for (let q = 0; q < 3; q++) if (Math.random() < 0.3) { c.fillStyle = `rgba(${Math.random() < 0.5 ? '255,90,122' : '127,224,255'},0.55)`; c.fillRect(rand(-r, r), rand(-r, r), rand(8, 30), 3); }
  }
  return true;
}
// 균열 여왕 — e 위치 · 방향이 적용된 좌표계
function artQueen(c, e, t) {
  if (!ART.queen) return false; const P = e.parts || {};
  if (P.wings > 0) { const fl = e.air ? Math.sin(t * 26) * 0.32 : 0.06, s = artGet('queen_wing', 0); if (s) for (const q of [-1, 1]) { c.save(); c.globalAlpha = 0.72; c.scale(1, q); c.translate(-4, 16); c.rotate(-(0.42 + fl)); artPut(c, s, -72 - s.w / 2, -s.h / 2, s.w, s.h, false); c.restore(); } }
  artLay(c, 'queen', e.air ? t * 6 : artGait(e, 60), 0, 0, 0, 1);
  for (const [k, q] of [['sacL', -1], ['sacR', 1]]) if (P[k] > 0) { artLay(c, 'queen_sac', 0, -45, q * 50, 0, 1 + Math.sin(t * 5 + q) * 0.04); c.globalCompositeOperation = 'lighter'; glow(c, -45, q * 50, 24, 'rgba(180,255,106,0.3)'); c.globalCompositeOperation = 'source-over'; }
  if (P.carapace > 0) artLay(c, 'queen_cara', 0, 46, 0, 0, 0.82);
  return true;
}
// 지휘관 — 다리(이동 방향) · 망토 · 배낭 · 총 · 몸통 순
function artCommander(g, p, t, aim, md, moving, wid) {
  const arm = S.inv && S.inv.eq.armor && S.inv.eq.armor.b, pk = S.inv && S.inv.eq.pack && S.inv.eq.pack.b, B = artGet(ART['b_' + arm] ? 'b_' + arm : 'b_none', 0), L = artGet('cleg', moving ? p._ph / TAU * 8 : 0), C = artGet('cape', t * (moving ? 9 : 2.2)), K = artGet('k_' + (PACK_LOOK[pk] || 'tank'), 0); if (!B || !L || !C || !K) return false;
  const SC = 1.12, bob = moving ? Math.sin(p._ph * 2) * 0.6 : Math.sin(t * 2) * 0.25, x = p.x - Math.cos(aim) * bob, y = p.y - Math.sin(aim) * bob;
  artSpr(g, L, p.x, p.y, md, SC); artSpr(g, C, p.x, p.y, moving ? aim + clamp(angDiff(aim, md + Math.PI), -0.5, 0.5) * 0.25 : aim, SC); artSpr(g, K, x, y, aim, SC);
  if (HUMAN.wep[wid]) drawSpr(g, HUMAN.wep[wid], p.x, p.y, aim, SC);
  artSpr(g, B, x, y, aim, SC); return true;
}
function artResident(g, r, x, y, face, moving, style) {
  const s = artGet('p_' + style, (Math.abs(r.id | 0) % 4) * 8 + (moving ? ((G.t * 1.5 + (r.id | 0) * 0.27) * 8 | 0) % 8 : 0)); if (!s) return false; artSpr(g, s, x, y, face, 1.2); return true;
}
