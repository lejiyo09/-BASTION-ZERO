'use strict';
// ============================================================
// 컷씬 엔진 — 384×216 도트 화면에 장면을 실시간으로 그린다 (그림 파일 없음)
//  장면 관리: cinePlay(scene, opt) · cineTick · cineEnd      카메라: shot.cam 키프레임 (x, y, 배율)
//  인물 동작: PX.man · PX.bust   배경: PX.sky · ridge · sea · bld …   효과: PX.snow · glow · beam …
//  대사: shot.say (한 번에 한 문장)   소리: shot.sfx · scene.amb · scene.mus   다시 보기: S.story.cine
//  결과(보상 · 선택)는 컷씬을 틀기 전에 이미 적용된다 → 건너뛰어도 잃는 것이 없다
// ============================================================
const CW = 384, CH = 216;
const CINE = { cv: null, g: null, out: null, og: null, img: null, lut: null, acc: 0 };
function cineInit() {
  if (CINE.cv) return;
  CINE.cv = document.createElement('canvas'); CINE.cv.width = CW; CINE.cv.height = CH; CINE.g = CINE.cv.getContext('2d', { willReadFrequently: true });
  CINE.out = $('cinecv'); CINE.out.width = CW; CINE.out.height = CH; CINE.og = CINE.out.getContext('2d');
  // 4×4 바이어 디더링 표: 색 단계를 줄여 도트 느낌을 고르게
  const B = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5], st = 9; CINE.lut = B.map(b => { const a = new Uint8ClampedArray(256); for (let v = 0; v < 256; v++) a[v] = Math.floor((v + (b / 16) * st) / st) * st; return a; });
  $('cineskip').onclick = e => { e.stopPropagation(); cineEnd(true); };
  $('cine').onclick = () => cineNext();
}
const cineEase = u => u * u * (3 - 2 * u), cineLerp = (a, b, u) => a + (b - a) * u, cineU = (u, a, b) => clamp((u - a) / (b - a), 0, 1), cineE = (u, a, b) => cineEase(cineU(u, a, b));
const cineRead = s => 1.5 + s.length * 0.075; // 읽는 시간(초)
function cineShotLen(sh) { let d = sh.d; for (const [at, , tx] of sh.say || []) d = Math.max(d, at + cineRead(tx) + 0.5); return d; }
function cineLen(sc) { return sc.shots.reduce((a, s) => a + cineShotLen(s), 0); }
// scene: { id, title, sub, amb, mus, shots: [{ d, draw(g, u, t), cam, say, sfx, tr }] }
function cinePlay(scene, opt) {
  cineInit(); opt = opt || {};
  for (const k in INPUT.keys) INPUT.keys[k] = false; INPUT.down = false;
  G.cine = { sc: scene, i: -1, t: 0, tt: 0, done: opt.done, old: opt.replay, ttl: scene.title ? 3.2 : 0 };
  $('cinettl').innerHTML = scene.title ? `<small>${esc(scene.sub || '')}</small><b>${esc(scene.title)}</b>` : ''; $('cinettl').classList.toggle('show', !!scene.title);
  $('cinecap').classList.remove('show'); $('cine').classList.add('show'); cineShot(0);
}
function cineShot(i) { const C = G.cine; if (i >= C.sc.shots.length) return cineEnd(false); C.i = i; C.t = 0; C.sh = C.sc.shots[i]; C.len = cineShotLen(C.sh); C.sfx = 0; C.cap = null; $('cinecap').classList.remove('show'); }
// 클릭: 본편 장면은 다음 문장으로, 남은 문장이 없으면 다음 화면으로. 지역 장면은 바로 다음 화면
function cineNext() { const C = G.cine; if (!C || C.tt < 0.4) return; const q = C.sc.step && (C.sh.say || []).find(q => q[0] > C.t + 0.05); if (q) C.t = q[0]; else cineShot(C.i + 1); }
function cineEnd(skipped) {
  const C = G.cine; if (!C) return; G.cine = null; $('cine').classList.remove('show'); G.flash = 0;
  if (S && S.story && C.sc.id) { S.story.cine = S.story.cine || {}; S.story.cine[C.sc.id] = 1; }
  if (C.done) C.done(skipped);
}
function cineCam(sh, u) {
  const K = sh.cam; if (!K || !K.length) return [CW / 2, CH / 2, 1]; if (typeof K[0] === 'number') return K;
  let a = K[0], b = K[K.length - 1]; for (let k = 0; k < K.length - 1; k++) if (u >= K[k][0] && u <= K[k + 1][0]) { a = K[k]; b = K[k + 1]; break; }
  if (u <= K[0][0]) b = a; else if (u >= K[K.length - 1][0]) a = b; const e = a === b ? 0 : cineEase((u - a[0]) / (b[0] - a[0])); return [cineLerp(a[1], b[1], e), cineLerp(a[2], b[2], e), cineLerp(a[3] || 1, b[3] || 1, e)];
}
function cineTick(dt) {
  const C = G.cine; if (!C) return; C.t += dt; C.tt += dt;
  while (C.sh.sfx && C.sfx < C.sh.sfx.length && C.sh.sfx[C.sfx][0] <= C.t) { const q = C.sh.sfx[C.sfx++]; SFX.play(q[1], Object.assign({ all: true }, q[2])); }
  let cap = null; for (const q of C.sh.say || []) if (C.t >= q[0] && C.t < q[0] + cineRead(q[2])) cap = q;
  if (cap !== C.cap) { C.cap = cap; const el = $('cinecap'); el.classList.toggle('show', !!cap); if (cap) el.innerHTML = (cap[1] ? `<b style="color:${cap[3] || '#e8dcc0'}">${esc(cap[1])}</b>` : '') + `<span class="${cap[1] ? '' : 'nar'}">${esc(cap[2])}</span>`; }
  if (C.tt > C.ttl) $('cinettl').classList.remove('show');
  if (C.t >= C.len) { cineShot(C.i + 1); if (!G.cine) return; }
  CINE.acc += dt; if (CINE.acc < 0.03) return; CINE.acc = 0; cineDraw();
}
function cineDraw() {
  const C = G.cine, sh = C.sh, g = CINE.g, u = clamp(C.t / C.len, 0, 1), [cx, cy, z] = cineCam(sh, u);
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.fillStyle = '#000'; g.fillRect(0, 0, CW, CH);
  PX.cam = { x: cx, y: cy, z }; PX.par(1); g.save(); sh.draw(g, u, C.t); g.restore(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  if (sh.mem) { g.globalCompositeOperation = 'color'; g.fillStyle = 'rgba(150,116,70,0.75)'; g.fillRect(0, 0, CW, CH); g.globalCompositeOperation = 'source-over'; } // 회상: 빛바랜 색
  const v = g.createRadialGradient(CW / 2, CH / 2, 90, CW / 2, CH / 2, 225); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.62)'); g.fillStyle = v; g.fillRect(0, 0, CW, CH);
  const fi = sh.tr === 'cut' ? 0 : 0.7, last = C.i === C.sc.shots.length - 1, fo = last ? 1.6 : (C.sc.shots[C.i + 1] || {}).tr === 'cut' ? 0 : 0.6;
  let a = 0; if (fi && C.t < fi) a = 1 - C.t / fi; if (fo && C.len - C.t < fo) a = Math.max(a, 1 - (C.len - C.t) / fo); if (a > 0) { g.fillStyle = sh.tr === 'white' && C.t < fi ? `rgba(240,236,224,${a})` : `rgba(0,0,0,${a})`; g.fillRect(0, 0, CW, CH); }
  const im = g.getImageData(0, 0, CW, CH), d = im.data, L = CINE.lut; let k = 0;
  for (let y = 0; y < CH; y++) { const r = (y & 3) * 4, l0 = L[r], l1 = L[r + 1], l2 = L[r + 2], l3 = L[r + 3]; for (let x = 0; x < CW; x += 4) { d[k] = l0[d[k]]; d[k + 1] = l0[d[k + 1]]; d[k + 2] = l0[d[k + 2]]; d[k + 4] = l1[d[k + 4]]; d[k + 5] = l1[d[k + 5]]; d[k + 6] = l1[d[k + 6]]; d[k + 8] = l2[d[k + 8]]; d[k + 9] = l2[d[k + 9]]; d[k + 10] = l2[d[k + 10]]; d[k + 12] = l3[d[k + 12]]; d[k + 13] = l3[d[k + 13]]; d[k + 14] = l3[d[k + 14]]; k += 16; } }
  CINE.og.putImageData(im, 0, 0);
}
// ---------- 일반 이벤트: 게임 화면 위에서 하는 대화 (한 줄씩) ----------
function talkPlay(lines, done) { G.talk = { L: lines, i: 0, t: 0, done }; for (const k in INPUT.keys) INPUT.keys[k] = false; INPUT.down = false; $('talk').onclick = () => talkNext(); talkDraw(); $('talk').classList.add('show'); }
function talkDraw() { const T = G.talk, q = T.L[T.i]; $('talkin').innerHTML = `<b>${esc(q[0])}</b><p>${esc(q[1])}</p><i>클릭 · Space — ${T.i + 1 < T.L.length ? '다음' : '계속'}</i>`; SFX.play('ui'); }
function talkNext() { const T = G.talk; if (!T || T.t < 0.25) return; T.t = 0; if (++T.i < T.L.length) return talkDraw(); G.talk = null; $('talk').classList.remove('show'); T.done(); }
function cineKey(e) { // 컷씬 · 대화 중에는 다른 조작을 막는다
  if (G.cine) { e.preventDefault(); if (!e.repeat) { if (e.code === 'Escape') cineEnd(true); else if (e.code === 'Space' || e.code === 'Enter') cineNext(); } return true; }
  if (G.talk) { e.preventDefault(); if (!e.repeat && (e.code === 'Space' || e.code === 'Enter' || e.code === 'KeyF' || e.code === 'Escape')) talkNext(); return true; }
  return false;
}

// ============================================================
// 도트 그림 도구
// ============================================================
const PX = {
  cam: { x: CW / 2, y: CH / 2, z: 1 }, noise: {},
  // 거리감 층: k = 1 이 기준, 0 은 화면에 고정 (하늘)
  par(k) { const { x, y, z } = this.cam, s = 1 + (z - 1) * (0.35 + 0.65 * k); CINE.g.setTransform(s, 0, 0, s, Math.round(CW / 2 - (CW / 2 + (x - CW / 2) * k) * s), Math.round(CH / 2 - (CH / 2 + (y - CH / 2) * k) * s)); },
  n(seed) { let a = this.noise[seed]; if (!a) { const r = mulberry32(seed * 7919 + 11); a = this.noise[seed] = Array.from({ length: 256 }, () => r()); } return a; },
  nz(seed, x) { const a = this.n(seed), i = Math.floor(x), f = x - i; return cineLerp(a[i & 255], a[(i + 1) & 255], f * f * (3 - 2 * f)); },
  r(g, x, y, w, h, c) { g.fillStyle = c; g.fillRect(x, y, w, h); },
  p(g, c, pts) { g.fillStyle = c; g.beginPath(); g.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]); g.closePath(); g.fill(); },
  l(g, c, w, pts) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]); g.stroke(); },
  c(g, x, y, r, c) { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); },
  e(g, x, y, a, b, c) { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, a, b, 0, 0, TAU); g.fill(); },
  sky(g, stops) { this.par(0); const q = g.createLinearGradient(0, 0, 0, CH); stops.forEach(([o, c]) => q.addColorStop(o, c)); g.fillStyle = q; g.fillRect(-60, -60, CW + 120, CH + 120); },
  stars(g, n, t, h) { this.par(0.05); const a = this.n(91); for (let i = 0; i < n; i++) { const b = 0.35 + 0.65 * Math.abs(Math.sin(t * 0.8 + i)); this.r(g, a[i & 255] * 420 - 18 | 0, a[(i * 7 + 3) & 255] * (h || 110) | 0, 1, 1, `rgba(210,225,255,${b * 0.8})`); } },
  // 능선 · 바위 · 언덕 실루엣
  ridge(g, seed, y, amp, f, c, x0, x1, jag) { g.fillStyle = c; g.beginPath(); x0 = x0 ?? -120; x1 = x1 ?? 520; g.moveTo(x0, 420); for (let x = x0; x <= x1; x += 4) { let v = this.nz(seed, x * f + 60) * 0.7 + this.nz(seed + 1, x * f * 3 + 90) * 0.3; if (jag) v = Math.round(v * jag) / jag; g.lineTo(x, y - v * amp | 0); } g.lineTo(x1, 420); g.fill(); },
  land(g, y, c, c2, seed) { const q = g.createLinearGradient(0, y, 0, y + 90); q.addColorStop(0, c); q.addColorStop(1, c2); g.fillStyle = q; g.fillRect(-160, y, 760, 300); const a = this.n(seed || 5); for (let i = 0; i < 90; i++) { const yy = y + 3 + a[i] * a[i] * 90, w = 2 + (yy - y) * 0.12; this.r(g, a[(i * 3 + 1) & 255] * 700 - 150 | 0, yy | 0, w, 1, i & 1 ? 'rgba(0,0,0,0.28)' : 'rgba(255,255,255,0.07)'); } },
  sea(g, y, t, c, c2, hi) { const q = g.createLinearGradient(0, y, 0, y + 110); q.addColorStop(0, c); q.addColorStop(1, c2); g.fillStyle = q; g.fillRect(-160, y, 760, 300); const a = this.n(33); for (let i = 0; i < 110; i++) { const v = a[i], yy = y + 2 + v * v * 110, w = 3 + v * 16; this.r(g, (a[(i * 5 + 2) & 255] * 720 - 170 + Math.sin(t * (0.5 + v) + i) * (3 + v * 7)) | 0, yy | 0, w, 1, i % 4 ? `rgba(0,0,0,0.2)` : hi || 'rgba(190,215,225,0.28)'); } },
  // 떠다니는 것들 (화면 고정)
  fall(g, t, n, vx, vy, c, sz, sway) { this.par(0); const a = this.n(47); for (let i = 0; i < n; i++) { const d = 0.45 + a[(i * 3) & 255] * 0.9, x = ((a[i & 255] * 460 + t * vx * d + Math.sin(t * 1.3 + i) * (sway || 0)) % 420 + 420) % 420 - 18, y = ((a[(i * 5 + 9) & 255] * 260 + t * vy * d) % 240 + 240) % 240 - 12, s = Math.max(1, Math.round((sz || 1) * d)); this.r(g, x | 0, y | 0, s, s, c); } },
  streak(g, t, n, vx, vy, c, len) { this.par(0); const a = this.n(48), m = Math.hypot(vx, vy); g.strokeStyle = c; g.lineWidth = 1; g.beginPath(); for (let i = 0; i < n; i++) { const d = 0.6 + a[(i * 3) & 255] * 0.8, x = ((a[i & 255] * 480 + t * vx * d) % 440 + 440) % 440 - 28, y = ((a[(i * 5 + 9) & 255] * 260 + t * vy * d) % 250 + 250) % 250 - 16; g.moveTo(x, y); g.lineTo(x - vx / m * len * d, y - vy / m * len * d); } g.stroke(); },
  fog(g, t, y, c, n) { for (let i = 0; i < (n || 6); i++) { const x = ((i * 97 + t * (3 + i)) % 560) - 90; const q = g.createRadialGradient(x, y + (i % 3) * 6, 4, x, y + (i % 3) * 6, 70); q.addColorStop(0, c); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.save(); g.translate(0, y * 0.72); g.scale(1, 0.28); g.fillRect(x - 70, y - 70, 140, 152); g.restore(); } },
  glow(g, x, y, r, rgb, a) { if (a <= 0) return; g.globalCompositeOperation = 'lighter'; const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(${rgb},${a})`); q.addColorStop(0.35, `rgba(${rgb},${a * 0.4})`); q.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); g.globalCompositeOperation = 'source-over'; },
  beam(g, x, y, ang, spread, len, rgb, a) { g.globalCompositeOperation = 'lighter'; const q = g.createRadialGradient(x, y, 2, x, y, len); q.addColorStop(0, `rgba(${rgb},${a})`); q.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = q; g.beginPath(); g.moveTo(x, y); g.arc(x, y, len, ang - spread, ang + spread); g.closePath(); g.fill(); g.globalCompositeOperation = 'source-over'; },
  smoke(g, x, y, t, c, n, h, w) { for (let i = 0; i < n; i++) { const k = ((t * 0.16 + i / n) % 1), a = this.n(61)[i * 9 & 255]; g.globalAlpha = (1 - k) * 0.5; this.c(g, x + Math.sin(i + t * 0.4) * 4 + k * (w || 14) + a * 5, y - k * (h || 60), 2 + k * 11, c); } g.globalAlpha = 1; },
  // 건물: win(i, j) → 창문 색 (없으면 꺼짐)
  bld(g, x, y, w, h, c, o) { o = o || {}; this.r(g, x, y - h, w, h, c); this.r(g, x + w - Math.max(2, w * 0.16), y - h, Math.max(2, w * 0.16), h, 'rgba(0,0,0,0.3)'); this.r(g, x, y - h, w, 1, 'rgba(255,255,255,0.12)'); if (o.ruin) { const a = this.n(o.ruin); for (let i = 0; i < 6; i++) { const ww = w * (0.1 + a[i] * 0.2); g.clearRect(0, 0, 0, 0); this.r(g, x + a[i + 9] * (w - ww), y - h - 1, ww, 3 + a[i + 20] * h * 0.16, o.sky || '#10141c'); } } const sx = o.sx || 6, sy = o.sy || 8, ww = o.ww || 3, wh = o.wh || 4; if (o.win !== null) for (let j = 0, yy = y - h + 6; yy < y - 8; yy += sy, j++) for (let i = 0, xx = x + 4; xx < x + w - ww - 2; xx += sx, i++) this.r(g, xx | 0, yy | 0, ww, wh, (o.win && o.win(i, j)) || 'rgba(6,8,14,0.75)'); },
  // 사람 (키 22) — pose: stand · walk · sit · reach · bow. o: coat, pants, hair, hat, scarf, bag, dir
  man(g, x, y, t, o) {
    o = o || {}; const s = o.s || 1, d = o.dir || 1, w = o.pose === 'walk', ph = w ? Math.sin(t * 7) : 0, sit = o.pose === 'sit', br = Math.sin(t * 1.6) > 0.3 ? 1 : 0; g.save(); g.translate(x, y); g.scale(d * s, s); if (o.a !== undefined) g.globalAlpha = o.a;
    const coat = o.coat || '#4a4238', dk = 'rgba(0,0,0,0.3)', skin = o.skin || '#c89a78', pants = o.pants || '#2a2622', oy = (sit ? 5 : 0) + (w ? (Math.abs(ph) > 0.7 ? 0 : -1) : 0);
    if (!o.noShadow) this.r(g, -6, 0, 12, 1, 'rgba(0,0,0,0.4)');
    if (sit) { this.r(g, -2, -6, 8, 3, pants); this.r(g, 4, -5, 3, 5, pants); } else { this.r(g, -3 + Math.round(ph * 3), -7, 3, 7, pants); this.r(g, 0 - Math.round(ph * 3), -7, 3, 7, dk); this.r(g, 0 - Math.round(ph * 3), -7, 3, 7, pants); this.r(g, -3 + Math.round(ph * 3), -1, 4, 1, '#14110e'); this.r(g, -Math.round(ph * 3), -1, 4, 1, '#14110e'); }
    if (o.bag) this.r(g, -7, -16 + oy, 4, 9, o.bag);
    this.r(g, -4, -16 + oy, 8, 11, coat); this.r(g, -4, -16 + oy, 2, 11, dk); if (o.long) this.r(g, -4, -6 + oy, 8, 3, coat); if (o.belt) this.r(g, -4, -9 + oy, 8, 1, o.belt); if (o.scarf) this.r(g, -4, -17 + oy, 8, 2, o.scarf);
    if (o.pose === 'reach') { this.r(g, 2, -15 + oy, 8, 3, coat); this.r(g, 10, -15 + oy, 2, 3, skin); } else if (o.pose === 'up') { this.r(g, 2, -23 + oy, 3, 9, coat); this.r(g, 2, -25 + oy, 3, 2, skin); } else { this.r(g, -1 + Math.round(-ph * 2), -15 + oy, 3, 8, coat); this.r(g, -1 + Math.round(-ph * 2), -15 + oy, 1, 8, dk); this.r(g, -1 + Math.round(-ph * 2), -7 + oy, 3, 2, skin); }
    const hy = -23 + oy + br * 0 + (o.pose === 'bow' ? 2 : 0), hx = o.pose === 'bow' ? 1 : 0; this.r(g, -3 + hx, hy, 6, 6, skin); this.r(g, 2 + hx, hy + 2, 1, 1, '#1a1410'); this.r(g, -3 + hx, hy - 1, 6, 2, o.hair || '#2a2018'); this.r(g, -4 + hx, hy, 2, o.longhair ? 8 : 4, o.hair || '#2a2018'); if (o.hat) { this.r(g, -4 + hx, hy - 2, 8, 3, o.hat); this.r(g, 3 + hx, hy, 3, 1, o.hat); }
    g.restore();
  },
  // 큰 인물 — 뒷모습 어깨 위 (가장자리 빛 col)
  bust(g, x, y, s, t, o) {
    g.save(); g.translate(x, y + Math.sin(t * 1.2) * 0.8); g.scale(s * (o.dir || 1), s); const c = o.coat || '#2c2824', rim = o.rim || '#d0a060', h = o.hair || '#1a1512';
    this.p(g, c, [-34, 60, -31, 14, -20, 4, -8, 0, 8, 0, 20, 4, 31, 14, 34, 60]); this.p(g, rim, [8, 0, 20, 4, 31, 14, 34, 60, 32, 60, 29, 16, 18, 6, 8, 2]); this.p(g, 'rgba(0,0,0,0.35)', [-34, 60, -31, 14, -20, 4, -14, 8, -18, 60]);
    this.r(g, -6, -8, 12, 10, o.skin || '#8a6a50'); this.p(g, h, [-13, -12, -14, -24, -8, -34, 4, -36, 12, -30, 14, -18, 11, -7, -9, -6]); this.p(g, rim, [4, -36, 12, -30, 14, -18, 11, -7, 9, -7, 12, -18, 10, -28, 3, -34]); if (o.hat) { this.p(g, o.hat, [-15, -24, -11, -38, 8, -40, 15, -28, 16, -23]); this.p(g, rim, [8, -40, 15, -28, 16, -23, 14, -23, 13, -28, 7, -38]); } if (o.scarf) { this.p(g, o.scarf, [-14, -4, 14, -4, 17, 5, -17, 5]); }
    g.restore();
  },
  // 이동 요새 옆모습
  fort(g, x, y, s, t, o) { o = o || {}; g.save(); g.translate(x, y); g.scale(s, s); const c = o.c || '#2e2a28', h = o.hi || '#4a423a'; for (const k of [-44, -18, 18, 44]) { const st = o.walk ? Math.round(Math.sin(t * 2 + k) * 4) : 0; this.p(g, c, [k - 7, -20, k + 7, -20, k + 10 + st, 0, k - 8 + st, 0]); this.r(g, k - 11 + st, -4, 24, 4, h); } this.p(g, c, [-62, -20, -56, -40, 56, -40, 62, -20]); this.r(g, -50, -54, 96, 15, h); this.r(g, -50, -54, 96, 2, '#6a5c4a'); this.r(g, -30, -70, 48, 17, c); this.r(g, -20, -84, 22, 15, h); this.r(g, -12, -98, 3, 16, c); this.r(g, 20, -64, 24, 6, c); this.r(g, 44, -63, 18, 3, h); for (const k of [-40, 34]) { this.r(g, k, -74, 6, 22, c); this.smoke(g, k + 3, -74, t, '#2a2624', 5, 34, 16); } if (o.lit !== false) for (let i = 0; i < 10; i++) this.r(g, -46 + i * 9, -48, 3, 3, i % 3 ? '#e0a048' : '#5a4a38'); g.restore(); },
  spark(g, x, y, t, c) { const k = t * 9 | 0, a = this.n(71); if (a[k & 255] > 0.55) { for (let i = 0; i < 6; i++) this.r(g, x + (a[(k + i) & 255] - 0.5) * 22 | 0, y + (a[(k + i * 7) & 255] - 0.5) * 16 | 0, 1, 1, c || '#ffe9a0'); this.glow(g, x, y, 22, '255,210,120', 0.6); } },
};
