'use strict';
// ============================================================
// 소리 — 녹음 대신 직접 합성한 파일 (tools/audio) · 음악 연출 · 환경음 · 발소리
// 효과음: snd/sfx.mp3 한 파일에서 잘라 쓴다. 아직 안 왔으면 util.js 의 즉석 합성음이 대신 난다.
// 음악: 상황(전투 · 보스 · 심해 · 열차 …)에 따라 곡을 이어 바꾼다. 필요한 곡만 받는다.
// ============================================================
const SND = { buf: null, amb: {}, mus: { cur: null, want: null, wantT: 0, holdT: 0, pl: [], blobs: {}, oneT: 0, lat: 0.07 }, t: 0, step: 0, foeT: 4, beatT: 0, cbt: 0, st: {}, nodes: 0, log: [] };
const sndVol = k => { const v = SETTINGS[k]; return typeof v === 'number' ? clamp(v, 0, 1) : { volM: 0.55, volS: 0.8, volA: 0.6 }[k]; };
SFX.synth = SFX.play; // 예비용 즉석 합성음
const SFX_MAP = { shot: 'turret', scatter: 'shot_shotgun' };
const SFX_GAIN = { turret: 0.3, shot_pistol: 0.5, shot_smg: 0.42, shot_rifle: 0.55, shot_lmg: 0.55, shot_br: 0.65, shot_sniper: 0.8, shot_shotgun: 0.7, shot_sil: 0.35, shell: 0.09, reload: 0.45, pump: 0.4, dry: 0.4, jam: 0.5, hit: 0.26, hit_armor: 0.24, die_small: 0.3, die_big: 0.6, growl: 0.32, screech: 0.22, chitter: 0.16, roar: 0.9, cannon: 0.85, incoming: 0.34, impact: 0.62, boom: 0.8, boom_s: 0.55, zap: 0.36, nova: 0.6, hurt: 0.6, dash: 0.35, break: 0.5, build: 0.42, pick: 0.2, cash: 0.16, level: 0.42, quest: 0.38, ui: 0.13, click: 0.2, alarm: 0.34, radio: 0.13, heal: 0.34, door: 0.5, down: 0.9, revive: 0.5, horn: 0.5, shiphorn: 0.7, splash: 0.6, heart: 0.5, step_dirt: 0.13, step_snow: 0.13, step_hard: 0.11, step_metal: 0.13 };
const SFX_GAP = { hit: 55, hit_armor: 70, turret: 55, die_small: 70, die_big: 160, impact: 150, boom: 90, boom_s: 90, zap: 80, pick: 70, cash: 90, build: 60, level: 250, alarm: 1200, roar: 700, hurt: 150, radio: 300, shell: 60 };
SFX.play = function (name, o) {
  if (!this.on || !this.ctx || this.ctx.state !== 'running') return;
  const k = SFX_MAP[name] || name, list = SND.buf && SOUND_META[k];
  if (!list) return this.synth(name);
  const now = performance.now(); if (!(o && o.all) && this.last[k] && now - this.last[k] < (SFX_GAP[k] || 40)) return; this.last[k] = now;
  let v = (SFX_GAIN[k] || 0.4) * sndVol('volS') * ((o && o.v) || 1), pan = 0;
  if (o && o.x !== undefined) { const dx = o.x - G.cam.x, dy = o.y - G.cam.y, d = Math.hypot(dx, dy); if (d > 1500) return; v *= 1 / (1 + (d / 420) ** 2); pan = clamp(dx / 900, -0.75, 0.75); }
  if (v < 0.004 || SND.nodes > 40) return;
  const c = this.ctx, [at, len] = list[Math.random() * list.length | 0], s = c.createBufferSource(), g = c.createGain(), t = c.currentTime + ((o && o.d) || 0); s.buffer = SND.buf; s.playbackRate.value = ((o && o.r) || 1) * (0.96 + Math.random() * 0.08); g.gain.value = v; s.connect(g);
  if (pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(SND.bus); } else g.connect(SND.bus);
  SND.nodes++; s.onended = () => { SND.nodes--; g.disconnect(); }; s.start(t, at, len); if (SND.trace) SND.log.push(k);
};
const SFX_INIT0 = SFX.init;
SFX.init = function () { SFX_INIT0.call(this); if (this.ctx && !SND.bus) sndSetup(); };
function sndSetup() {
  const c = SFX.ctx, cp = c.createDynamicsCompressor(); cp.threshold.value = -14; cp.ratio.value = 5; cp.attack.value = 0.003; cp.release.value = 0.18; cp.connect(c.destination);
  SND.bus = c.createGain(); SND.bus.connect(cp); SND.ambBus = c.createGain(); SND.ambBus.connect(cp); SFX.master.disconnect(); SFX.master.connect(SND.bus);
  sndBuf('sfx').then(b => { SND.buf = b; });
}
function sndBuf(f) { return fetch(`./snd/${f}.mp3`).then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then(a => SFX.ctx.decodeAudioData(a)).catch(() => null); }
// ---------- 총 ----------
const GUN_SND = { pistol: 'shot_pistol', smg: 'shot_smg', ar: 'shot_rifle', br: 'shot_br', dmr: 'shot_br', sniper: 'shot_sniper', shotgun: 'shot_shotgun', lmg: 'shot_lmg' };
function sndGun(it, st) {
  const m = FA_MODELS_SND(it), sil = m && st.noise < m.g.noise * 0.62; SFX.play(sil ? 'shot_sil' : m ? GUN_SND[m.cat] || 'shot_rifle' : 'turret');
  if (m) { if (m.modes.includes('pump') || m.modes.includes('bolt')) SFX.play('pump', { d: 0.22 }); SFX.play('shell', { d: 0.34 }); }
}
function FA_MODELS_SND(it) { return it && it.fa && FA_MODEL[it.b] || null; }
// ---------- 요새 일제 포격 ----------
function sndBarrage(n) { // n발: 포문이 엇갈려 터지고 포탄이 떨어진다 (착탄음은 실제로 떨어진 곳에서)
  const f = S.fortress, P = S.player, d = Math.hypot(f.x - P.x, f.y - P.y), far = Math.max(0.4, 1 / (1 + (d / 2200) ** 2)), span = Math.max(0.7, n * 0.06); let t = 0, k = 0;
  while (t < span) { SFX.play('cannon', { d: t, all: true, v: far * (k ? 0.75 + Math.random() * 0.2 : 1), r: 0.9 + Math.random() * 0.16 }); t += 0.62 + (k++ % 2) * 0.2; } // 함포처럼 몇 번을 크게
  for (let q = 0.05; q < span; q += 0.62) SFX.play('incoming', { d: q, all: true, r: 0.88 + Math.random() * 0.24 });
}
// ---------- 몬스터 ----------
const SND_HARD = { shieldbug: 1, bulwark: 1, artillery: 1, nestguard: 1, boss: 1, core: 1, pylon: 1 }, SND_BIG = { brute: 1, bloater: 1, artillery: 1, nestguard: 1, bulwark: 1, brood: 1, nest: 1, splitter: 1 };
function sndHit(e, src) { if (src === 'p') SFX.play(SND_HARD[e.type] || (e.type === 'guardian' && e.arc !== 'amp') || e.arcDrone ? 'hit_armor' : 'hit', e); }
function sndDie(e) { if (e.arcDrone) SFX.play('boom_s', e); else if (isBossE(e) || e.type === 'core') { SFX.play('roar'); SFX.play('boom'); } else SFX.play(SND_BIG[e.type] ? 'die_big' : 'die_small', e); }
function sndFoes(dt) { // 가까운 놈이 가끔 소리를 낸다 — 다가오는 방향을 귀로 안다
  SND.foeT -= dt; if (SND.foeT > 0) return; SND.foeT = 1.6 + Math.random() * 3; const P = S.player, L = G.enemies.filter(e => !e.dead && !e.still && !e.under && !e.deepK && !e.arcDrone && d2(e.x, e.y, P.x, P.y) < 850 * 850); if (!L.length) return;
  const e = L[Math.random() * L.length | 0]; SFX.play(e.type === 'flyer' ? 'screech' : SND_BIG[e.type] || isBossE(e) ? 'growl' : 'chitter', e);
}
// ---------- 발소리 ----------
function sndSurface() { if (G.cab || G.ride) return 'step_metal'; if (G.dg || G.up) return 'step_hard'; if (G.ib) return 'step_hard'; const P = S.player; if (Math.abs(P.x - S.fortress.x) < FORT_HW && Math.abs(P.y - S.fortress.y) < FORT_HH) return 'step_metal'; if (civOnPier(P.x, P.y)) return 'step_metal'; if (civNearCity(P.x, P.y, 0)) return 'step_hard'; const b = biomeAt(P.x, P.y); return b === 'snow' ? 'step_snow' : b === 'city' ? 'step_hard' : 'step_dirt'; }
function sndSteps() {
  const P = S.player, C = G.cab, x = C ? C.x : P.x, y = C ? C.y : P.y, d = Math.hypot(x - (SND.px ?? x), y - (SND.py ?? y)); SND.px = x; SND.py = y;
  if (d > 120 || P._down > 0 || G.dive || (G.drive && !C) || (G.ride && !C)) { SND.step = 0; return; }
  SND.step += d; if (SND.step > 58) { SND.step = 0; SFX.play(sndSurface()); }
}
// ---------- 환경음 ----------
function sndAmbWant() {
  const W = {}; if (!S || G.title) return W; const P = S.player;
  if (G.cine) return Object.assign(W, G.cine.sc.amb);
  if (G.dive) { W.under = 0.9; return W; }
  if (G.dg || G.up) { W.cave = 0.7; return W; }
  if (G.ride || G.carrierRide) { const sea = G.carrierRide || G.ride.sea; W[sea ? 'ship' : 'train'] = 0.75; if (sea) W.sea = 0.35; return W; }
  const b = biomeAt(P.x, P.y), k = { volcano: 'volcano', snow: 'snow', forest: 'forest', city: 'city', abyss: 'wind' }[b] || 'wind', inn = G.ib ? 0.25 : 1; W[civNearCity(P.x, P.y, 0) ? 'city' : k] = 0.5 * inn;
  if (!G.ib) { let n = 0; for (let q = 0; q < 16; q++) { const a = q * TAU / 8, r = q < 8 ? 450 : 1100; if (ATLAS.water(P.x + Math.cos(a) * r, P.y + Math.sin(a) * r)) n += q < 8 ? 2 : 1; } if (n) W.sea = Math.min(0.8, n / 24 * 1.1); if (G.drive && S.veh && S.veh.kind !== 'bike') W.engine = 0.5; }
  return W;
}
function sndAmb() {
  const c = SFX.ctx, W = SFX.on ? sndAmbWant() : {}, m = sndVol('volA');
  for (const k in W) if (!SND.amb[k]) { const A = SND.amb[k] = { g: null, v: 0 }; sndBuf('a_' + k).then(b => { if (!b) return; const s = c.createBufferSource(), g = c.createGain(); s.buffer = b; s.loop = true; g.gain.value = 0; s.connect(g); g.connect(SND.ambBus); s.start(); A.g = g; A.s = s; }); }
  for (const k in SND.amb) { const A = SND.amb[k]; if (!A.g) continue; const v = (W[k] || 0) * m * 0.55; if (Math.abs(v - A.v) > 0.004) { A.v = v; A.g.gain.setTargetAtTime(v, c.currentTime, 0.7); } if (k === 'engine') A.s.playbackRate.setTargetAtTime(S && S.player._moving ? 1.35 : 0.8, c.currentTime, 0.3); if (!W[k]) { A.off = (A.off || 0) + 1; if (A.off > 120) { A.s.stop(); A.g.disconnect(); delete SND.amb[k]; } } else A.off = 0; } // 30초쯤 안 쓰면 메모리에서 내린다
}
// ---------- 음악 ----------
function musNeed() { // [곡, 급한 정도] — 2: 바로, 1: 잠깐 지켜본 뒤
  if (!S || G.title) return ['title', 1]; if (SND.endT > 0) return ['ending', 2]; if (G.cine) return [G.cine.sc.mus || 'calm', 2];
  const P = S.player; let boss = null, n = 0;
  for (const e of G.enemies) { if (e.dead) continue; const d = d2(e.x, e.y, P.x, P.y); if ((isBossE(e) || e.type === 'core' || (e.warden && G.dg)) && d < 1700 * 1700) boss = e.type === 'core' || e.arc === 'orpheus' ? 'final' : boss || 'boss'; else if (!e.still && !e.under && d < 720 * 720) n += e.elite || SND_BIG[e.type] ? 2 : 1; }
  if (boss) return [boss, 2]; if (G.dive) return ['deep', 1];
  if (n >= 6 || (n >= 2 && P._hurt > 0)) SND.cbt = 9; if (SND.cbt > 0) return ['battle', 2];
  if (G.ride || G.carrierRide) return ['ride', 1]; if (G.dg || G.ib || G.up) return ['under', 1];
  if (civNearCity(P.x, P.y, 400) || (inSafeZone() && S.story.ch > 0)) return ['city', 1]; const b = biomeAt(P.x, P.y); return [b === 'snow' || b === 'forest' ? 'calm' : 'field', 1];
}
function musSrc(k) { const M = SND.mus; if (!M.blobs[k]) M.blobs[k] = fetch(`./snd/m_${k}.mp3`).then(r => { if (!r.ok) throw new Error(r.status); return r.blob(); }).then(b => URL.createObjectURL(b)).catch(() => { delete M.blobs[k]; M.failT = 20; return null; }); return M.blobs[k]; }
function musStart(k, fade, prev) {
  const M = SND.mus, p = { k, a: null, v: fade ? 0 : 1, to: 1, next: false }; M.pl.push(p);
  musSrc(k).then(u => { if (!u || p.dead) { p.dead = true; return; } const a = new Audio(); a.preload = 'auto'; a.src = u; a.volume = 0; p.a = a; const go = () => { if (!M.hush && !p.dead) { a.volume = prev ? prev.volume : 0; a.play().catch(() => { p.dead = true; M.failT = 3; if (M.cur === k) M.cur = null; }); } }; a.onerror = () => { if (!p.dead && u.startsWith('blob:') && !p.alt) { p.alt = true; M.blobs[k] = Promise.resolve(a.src = `./snd/m_${k}.mp3`); go(); } }; /* 임시 주소를 막는 환경이면 파일 주소로 */ if (prev) { a.addEventListener('timeupdate', () => { if (!prev.paused && a.currentTime > 0) M.lat = clamp(M.lat + (prev.currentTime - MUSIC_META[k][0] - a.currentTime) * 0.7, 0, 0.3); }, { once: true }); setTimeout(go, Math.max(0, (MUSIC_META[k][0] - prev.currentTime - M.lat) * 1000)); } else go(); }); /* lat: 이 기기에서 재생이 늦게 걸리는 만큼 미리 */ return p;
}
function musTick(dt) {
  const M = SND.mus, L = MUSIC_META; if (typeof L === 'undefined') return; if (M.failT > 0) M.failT -= dt; SND.cbt = Math.max(0, SND.cbt - dt); if (SND.endT > 0) SND.endT -= dt; M.oneT = Math.max(0, M.oneT - dt);
  const quiet = !SFX.on || sndVol('volM') <= 0 || document.hidden; if (quiet !== !!M.hush) { M.hush = quiet; for (const p of M.pl) if (p.a) quiet ? p.a.pause() : p.a.play().catch(() => { p.dead = true; }); } if (quiet) return;
  const [k, u] = musNeed(); if (k !== M.want) { M.want = k; M.wantT = 0; } M.wantT += dt; M.holdT += dt;
  if (k !== M.cur && !(M.failT > 0) && (!M.cur || (u === 2 ? M.wantT > 0.3 : M.wantT > 2.5 && M.holdT > 8))) { for (const p of M.pl) if (!p.one) p.to = 0; { const calmDown = M.tense && L[k][2] === 2; M.tense = u === 2; M.gapT = calmDown ? 10 + Math.random() * 8 : 0; M.cur = k; M.holdT = 0; if (!calmDown) musStart(k, true); } if (SND.trace) SND.log.push('♪' + k); }
  // 탐험 곡: 한 번 흐른 뒤 25~50초는 환경음만 (전투가 끝난 직후에도 잠깐 비운다)
  if (M.cur && L[M.cur][2] === 2 && !M.pl.some(p => p.k === M.cur && p.to)) { if (!(M.gapT > 0)) M.gapT = 25 + Math.random() * 25; M.gapT -= dt; if (M.gapT <= 0) { M.gapT = 0; musStart(M.cur, true); } }
  const base = sndVol('volM') * (G.paused && !G.title ? 0.45 : 1) * (M.oneT > 0 ? 0.25 : 1);
  for (const p of M.pl) {
    p.v = clamp(p.v + (p.to > p.v ? dt / 1.6 : -dt / 2.2), 0, 1); if (!p.to && p.v <= 0) p.dead = true; if (!p.a) continue; p.a.volume = clamp((p.one ? sndVol('volM') : base) * Math.sin(p.v * Math.PI / 2), 0, 1);
    if (!p.one && !p.next && p.to && L[p.k] && L[p.k][2] === 1 && p.a.currentTime >= L[p.k][0] - 1) { p.next = true; const q = musStart(p.k, false, p.a); q.v = 1; } // 여운 위로 다시 시작 (1초 전에 준비해 제때 재생)
    if (p.a.ended) p.dead = true;
  }
  for (let i = M.pl.length - 1; i >= 0; i--) if (M.pl[i].dead) { const a = M.pl[i].a; if (a) { a.pause(); a.removeAttribute('src'); } M.pl.splice(i, 1); }
}
function musOnce(k) { if (!SFX.on || !SFX.ctx || typeof MUSIC_META === 'undefined') return; const p = musStart(k, false); p.one = true; SND.mus.oneT = MUSIC_META[k][0]; if (SND.trace) SND.log.push('♪' + k); } // 승리 · 패배 · 발견
// ---------- 상태가 바뀌는 순간 ----------
function sndEdge(k, v, fn) { const o = SND.st[k]; SND.st[k] = v; if (o !== undefined && o !== v) fn(v, o); }
function sndEvents(dt) {
  const P = S.player; if (SND.world !== S) { SND.world = S; SND.st = {}; SND.px = undefined; SND.endT = 0; }
  sndEdge('down', P._down > 0, v => { if (v) { SFX.play('down'); musOnce('lose'); } else SFX.play('revive'); });
  sndEdge('in', G.dg ? 'dg' : G.ib ? 'ib' : G.up ? 'up' : '', () => SFX.play('door')); sndEdge('dive', !!G.dive, () => SFX.play('splash')); sndEdge('ride', G.ride ? (G.ride.sea ? 'sea' : 'rail') : '', v => { if (v) SFX.play(v === 'sea' ? 'shiphorn' : 'horn'); });
  { const c = G.dg || G.ib ? null : civNearCity(P.x, P.y, 0), n = c && c.name; if (n && n !== SND.city) { SND.city = n; if (!(SND.seen || (SND.seen = {}))[n]) { SND.seen[n] = 1; if (SND.st.radio !== undefined) musOnce('found'); } } }
  sndEdge('radio', G.radioCur || null, v => { if (v) SFX.play('radio'); }); sndEdge('step', `${S.story.ch}/${S.story.step}`, () => SFX.play('quest')); sndEdge('final', S.story.final || '', v => { if (v) SND.endT = 95; });
  if (P._down > 0 || P.hp >= G.ps.maxhp * 0.25) SND.beatT = 0; else { SND.beatT -= dt; if (SND.beatT <= 0) { SND.beatT = 0.95; SFX.play('heart'); } }
}
function sndTick() {
  const n = performance.now(), dt = Math.min(0.5, (n - (SND.t || n)) / 1000); SND.t = n; if (!SFX.ctx || !SND.bus) return; if (SFX.on && SFX.ctx.state === 'suspended' && !document.hidden) SFX.ctx.resume().catch(() => {});
  if (S && !G.title) { sndEvents(dt); if (!G.paused) { sndSteps(); sndFoes(dt); } } musTick(dt); if ((SND.ambN = (SND.ambN || 0) + 1) % 3 === 0) sndAmb();
}
setInterval(sndTick, 90); document.addEventListener('visibilitychange', () => sndTick());
// 브라우저는 누르기 전에는 소리를 막는다 — 첫 입력에서 켠다
for (const ev of ['pointerdown', 'keydown']) addEventListener(ev, () => SFX.init(), { capture: true });
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('button,.tab,[data-act]'); if (b) SFX.play('ui'); }, true);
function sndSettingsHtml() { return [['volM', '음악'], ['volS', '효과음'], ['volA', '환경음']].map(([k, n]) => `<div class="srow"><span>${n} 크기</span><input type="range" min="0" max="100" step="5" value="${Math.round(sndVol(k) * 100)}" data-vol="${k}" style="flex:1;max-width:220px;accent-color:#ffb347"><b data-volv="${k}" style="min-width:3em;text-align:right">${Math.round(sndVol(k) * 100)}%</b></div>`).join(''); }
function sndSettingsBind(box) { box.querySelectorAll('[data-vol]').forEach(r => { r.oninput = () => { SETTINGS[r.dataset.vol] = r.value / 100; box.querySelector(`[data-volv="${r.dataset.vol}"]`).textContent = r.value + '%'; }; r.onchange = () => { saveSettings(); SFX.play('pick'); }; }); }
