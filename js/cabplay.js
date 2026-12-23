'use strict';
// ============================================================
// 탈것 안에서 할 일 (2026-12-23 c5) — 열차 · 여객선 공용
//  · 정밀 조율대: 총기 · 방어구를 3단계까지 강화 (단계마다 총 피해 +4% / 방어구 피해 감소 +2%p). 재료 + 조율 게이지. 저장: 장비의 it.tune
//  · 이동 작업대: 탄약 · 회복품 · 투척물 생산. 타고 있는 동안 진행되고 건너뛰어도 그 시간만큼 진행된다. 저장: S.civ.prod
//  · 놀이: 사격 연습 · 카드 짝 맞추기 · 화부 일(열차) · 갑판 낚시(배). 보상은 한 번 탈 때마다 정해진 횟수만
// 내부 화면은 cabin.js, 이 파일은 패널 · 생산 · 작은 화면(놀이)을 맡는다.
// ============================================================
const TUNE_MAX = 3, TUNE_DMG = 0.04, TUNE_DR = 0.02, PROD_MAX = 4;
const tuneCost = n => ({ scrap: 60 * n, alloy: 2 * n, crystal: n });
const cabUsed = () => G.ride ? (G.ride.used = G.ride.used || {}) : {};
// ---------- 생산 ----------
const cabProdKeys = () => [...Object.keys(AMMO_RECIPE).map(a => 'ammo:' + a), ...Object.keys(CONSUMABLE).filter(craftKnown)];
function cabProdDef(tg) { const [k, id] = tg.split(':'); return k === 'ammo' ? { c: matScale(AMMO_RECIPE[id].c, 2), n: AMMO_RECIPE[id].n * 2, t: 20, name: AMMO[id].name } : { c: CONSUMABLE[tg].c, n: CONSUMABLE[tg].n, t: 18, name: bpName(tg) }; }
function cabProdAdd(tg) {
  const q = S.civ.prod = S.civ.prod || [], D = cabProdDef(tg);
  if (q.length >= PROD_MAX) return notify(`이동 작업대 대기열이 가득 찼다 (${PROD_MAX}).`, 'warn'); if (!matOk(D.c)) return notify('재료가 부족하다.', 'warn');
  matPay(D.c); q.push({ tg, p: 0 }); SFX.play('build');
}
function cabProdTick(dt) {
  const q = S.civ && S.civ.prod; if (!q || !q.length || !G.ride) return;
  while (q.length && dt > 0) {
    const j = q[0], D = cabProdDef(j.tg), use = Math.min(dt, D.t - j.p); j.p += use; dt -= use; if (j.p < D.t - 1e-6) return;
    q.shift(); const [k, id] = j.tg.split(':');
    if (k === 'ammo') { ammoGain(id, D.n); refreshAmmoHud(); } else { const it = newItem(k, id, 0, { n: D.n, raw: false, src: '이동 작업대' }); if (!bagAdd(it)) bagAdd(it, true); refreshQuickHud(); }
    logEvent(`이동 작업대 완성: ${D.name} +${D.n}`, 'good');
  }
}
// ---------- 패널 ----------
function cabPlayPanel(d) {
  if (d.f === 'prod') {
    const q = S.civ.prod || [];
    let h = `<h3>이동 작업대</h3><p class="dsc">타고 있는 동안 만들어진다. 도착해서 내리면 멈췄다가 다음에 탈 때 이어진다. 건너뛰어도 그 시간만큼 진행된다. 완성품은 가방(가득 차면 본진 보관함)으로.</p><h4>대기열 ${q.length}/${PROD_MAX}</h4>`;
    h += q.map((j, i) => { const D = cabProdDef(j.tg); return `<div class="row"><span>${esc(D.name)} ×${D.n}</span><b>${i ? '대기' : Math.floor(j.p / D.t * 100) + '%'}</b></div>`; }).join('') || '<p class="dsc">비어 있음</p>';
    h += '<h4>만들기</h4><div class="acts">';
    for (const tg of cabProdKeys()) { const D = cabProdDef(tg); h += `<button data-act="cab:prodAdd" data-v="${tg}" ${matOk(D.c) && q.length < PROD_MAX ? '' : 'disabled'}>${esc(D.name)} ×${D.n} <i>${matTxt(D.c)} · ${D.t}초</i></button>`; }
    return h + '</div>';
  }
  if (d.f === 'tune') {
    const I = S.inv, list = [...I.eq.w, I.eq.armor, ...I.bag].filter(it => it && ((it.k === 'wpn' && isGun(it)) || it.k === 'arm'));
    let h = `<h3>정밀 조율대</h3><p class="dsc">흔들리는 게이지를 맞춰 장비를 조율한다. 3번 중 2번 맞히면 성공, 실패하면 재료 절반을 돌려받는다. 단계마다 총기 피해 +${TUNE_DMG * 100}% · 방어구 피해 감소 +${TUNE_DR * 100}%p (최대 ${TUNE_MAX}단계, 영구).</p>`;
    for (const it of list) { const n = (it.tune || 0) + 1, max = n > TUNE_MAX, c = max ? null : tuneCost(n); h += `<div class="row"><span style="color:${itemCol(it)}">${esc(itemName(it))} · 조율 ${it.tune || 0}/${TUNE_MAX}</span><b>${max ? '최대' : `<button class="btn sm" data-act="cab:tune" data-v="${it.uid}" ${matOk(c) ? '' : 'disabled'}>조율 (${matTxt(c)})</button>`}</b></div>`; }
    return h;
  }
  return null;
}
function cabPlayAct(act, v) {
  if (act === 'prodAdd') { cabProdAdd(v); saveGame(true); renderPanel(); return true; }
  if (act === 'tune') { const f = findItem(+v), it = f && f.it; if (!it || (it.tune || 0) >= TUNE_MAX) return true; const c = tuneCost((it.tune || 0) + 1); if (!matOk(c)) return true; matPay(c); saveGame(true); closePanel(); cabGameStart('tune', { uid: it.uid, c }); return true; }
  return false;
}
// ---------- 놀이 (작은 화면) ----------
const CG_W = 760, CG_H = 440;
const CAB_GAMES = {
  tune: { name: '정밀 조율', help: '바늘이 초록 칸에 왔을 때 [Space] 또는 클릭 — 3번 중 2번',
    init: g => { Object.assign(g, { n: 0, ok: 0, x: 0, dir: 1, z: 0.3 + Math.random() * 0.4 }); },
    tick: (g, dt) => { g.x += g.dir * dt * (0.85 + g.n * 0.3); if (g.x > 1) { g.x = 1; g.dir = -1; } if (g.x < 0) { g.x = 0; g.dir = 1; } },
    press: g => { const hit = Math.abs(g.x - g.z) < 0.085; g.n++; if (hit) g.ok++; g.msg = hit ? '맞았다!' : '빗나감'; SFX.play(hit ? 'build' : 'break'); g.z = 0.15 + Math.random() * 0.7; if (g.ok >= 2 || g.n - g.ok >= 2) cabGameEnd(true); },
    draw: (c, g) => { c.fillStyle = '#20262c'; c.fillRect(80, 180, 600, 60); c.fillStyle = '#3aa860'; c.fillRect(80 + (g.z - 0.085) * 600, 180, 102, 60); c.fillStyle = '#fff'; c.fillRect(80 + g.x * 600 - 3, 168, 6, 84); cgText(c, `성공 ${g.ok} · 시도 ${g.n} / 3`, 380, 300, 20); },
    end: g => { const f = findItem(g.arg.uid), it = f && f.it; if (!it) { matGive(g.arg.c); return '장비를 찾지 못해 재료를 돌려받았다'; } if (g.ok >= 2) { it.tune = (it.tune || 0) + 1; refreshStats(); refreshWeaponHud(); logEvent(`정밀 조율 성공: ${itemName(it)} ${it.tune}단계`, 'good'); return `성공 — ${itemName(it)} 조율 ${it.tune}단계`; } const h = {}; for (const k in g.arg.c) { const n = Math.floor(g.arg.c[k] / 2); if (n) h[k] = n; } matGive(h); return `실패 — 재료 절반(${matTxt(h)})을 돌려받았다`; } },
  range: { name: '사격 연습', help: '20초 동안 표적을 클릭 — 붉은 표적 +1, 노란 표적 +3, 파란 표적(민간인)은 -2',
    init: g => { Object.assign(g, { left: 20, sc: 0, ts: [], sp: 0 }); },
    tick: (g, dt) => { g.left -= dt; g.sp -= dt; if (g.sp <= 0) { g.sp = 0.5; const r = Math.random(); g.ts.push({ x: 60 + Math.random() * 640, y: 110 + Math.random() * 270, k: r < 0.18 ? 2 : r < 0.36 ? 1 : 0, t: r > 0.18 && r < 0.36 ? 0.95 : 1.6 }); } for (const o of g.ts) o.t -= dt; g.ts = g.ts.filter(o => o.t > 0); if (g.left <= 0) cabGameEnd(true); },
    click: (g, x, y) => { SFX.play('shot'); for (let i = g.ts.length - 1; i >= 0; i--) { const o = g.ts[i], r = o.k === 1 ? 18 : 27; if ((o.x - x) ** 2 + (o.y - y) ** 2 < r * r) { g.sc = Math.max(0, g.sc + [1, 3, -2][o.k]); g.ts.splice(i, 1); return; } } },
    draw: (c, g) => { for (const o of g.ts) { const r = o.k === 1 ? 18 : 27; c.globalAlpha = Math.min(1, o.t * 3); for (let q = 3; q > 0; q--) { c.fillStyle = q % 2 ? ['#d8402e', '#ffd36a', '#4a90d8'][o.k] : '#f4f0e4'; c.beginPath(); c.arc(o.x, o.y, r * q / 3, 0, TAU); c.fill(); } c.globalAlpha = 1; } cgText(c, `점수 ${g.sc} · 남은 시간 ${Math.ceil(g.left)}초 · 최고 ${cabBest('range')}`, 380, 84, 18); },
    end: g => { const nb = g.sc > cabBest('range'); if (nb) S.civ.best.range = g.sc; const pay = cabPay('range', Math.min(45, g.sc)); let s = `점수 ${g.sc}${nb ? ' (최고 기록)' : ''}${pay}`; if (g.sc >= 20) { S.civ.sharp = 1; s += ' · 손이 풀렸다: 내린 뒤 120초 탄 퍼짐 -20%'; } return s; } },
  cards: { name: '카드 짝 맞추기', help: '같은 그림 두 장을 찾는다 — 적게 뒤집을수록 보상이 크다',
    init: g => { const d = [0, 1, 2, 3, 4, 5, 0, 1, 2, 3, 4, 5]; for (let i = 11; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [d[i], d[j]] = [d[j], d[i]]; } Object.assign(g, { d, up: [], done: {}, mv: 0, w: 0 }); },
    tick: (g, dt) => { if (g.w > 0) { g.w -= dt; if (g.w <= 0) g.up = []; } },
    click: (g, x, y) => { if (g.w > 0) return; const i = Math.floor((x - 110) / 92), j = Math.floor((y - 100) / 104), k = j * 6 + i; if (i < 0 || i > 5 || j < 0 || j > 1 || g.done[k] || g.up.includes(k)) return; g.up.push(k); SFX.play('ui'); if (g.up.length === 2) { g.mv++; if (g.d[g.up[0]] === g.d[g.up[1]]) { g.done[g.up[0]] = g.done[g.up[1]] = 1; g.up = []; if (Object.keys(g.done).length === 12) cabGameEnd(true); } else g.w = 0.8; } },
    draw: (c, g) => { for (let k = 0; k < 12; k++) { const x = 110 + (k % 6) * 92, y = 100 + (k / 6 | 0) * 104, up = g.done[k] || g.up.includes(k); c.fillStyle = up ? '#f4ecd8' : '#6a2a2a'; c.fillRect(x, y, 80, 94); c.strokeStyle = '#c8a050'; c.lineWidth = 3; c.strokeRect(x + 3, y + 3, 74, 88); if (up) cgText(c, ['⚙', '⚓', '★', '♜', '✈', '☀'][g.d[k]], x + 40, y + 62, 40, ['#5a6a7a', '#2a5a8a', '#c88a1a', '#3a3a3a', '#3a7a4a', '#d8502a'][g.d[k]]); } cgText(c, `뒤집은 횟수 ${g.mv}`, 380, 350, 18); },
    end: g => { const b = cabBest('cards'); if (!b || g.mv < b) S.civ.best.cards = g.mv; return `${g.mv}번 만에 완성${cabPay('cards', g.mv <= 9 ? 40 : g.mv <= 13 ? 25 : 12)}`; } },
  boiler: { name: '화부 일 — 보일러 압력', help: '[Space] 또는 마우스를 누르고 있으면 압력이 오른다 — 초록 칸에 합계 12초 머물면 성공 (제한 25초)',
    init: g => { Object.assign(g, { p: 0.3, v: 0, in: 0, left: 25, z: 0.6 }); },
    tick: (g, dt) => { g.left -= dt; g.v += ((g.hold ? 0.95 : -0.75) - g.v * 1.6) * dt; g.p = clamp(g.p + g.v * dt, 0, 1); if (g.p === 0 || g.p === 1) g.v = 0; g.z = 0.58 + Math.sin(g.left * 0.7) * 0.16; if (Math.abs(g.p - g.z) < 0.11) g.in += dt; if (g.in >= 12 || g.left <= 0) cabGameEnd(true); },
    draw: (c, g) => { c.fillStyle = '#20262c'; c.fillRect(330, 90, 70, 290); c.fillStyle = '#3aa860'; c.fillRect(330, 380 - (g.z + 0.11) * 290, 70, 64); c.fillStyle = '#ff9a3a'; c.fillRect(318, 380 - g.p * 290 - 4, 94, 8); cgText(c, `유지 ${g.in.toFixed(1)} / 12초`, 560, 220, 20); cgText(c, `남은 시간 ${Math.ceil(g.left)}초`, 560, 256, 16); c.fillStyle = g.hold ? '#ff7a2a' : '#7a3a1a'; c.beginPath(); c.arc(180, 240, 60 + (g.hold ? Math.sin(G.t * 20) * 6 : 0), 0, TAU); c.fill(); cgText(c, '화구', 180, 246, 18); },
    end: g => { if (g.in < 12) return '압력을 지키지 못했다 — 열차 속도는 그대로'; const R = G.ride; if (R && R.ch && !R.boost) { R.boost = 1; R.ch.spd *= 1.35; } return `성공 — 이번 구간 열차 속도 +35%${cabPay('boiler', 20)}`; } },
  fish: { name: '갑판 낚시', help: '찌가 잠기면 [Space] 또는 클릭 → 누르고 떼며 줄을 초록 칸에 유지해 끌어올린다',
    init: g => { Object.assign(g, { st: 'wait', w: 1.5 + Math.random() * 3, p: 0.5, v: 0, got: 0, left: 14 }); },
    tick: (g, dt) => { g.w -= dt; if (g.st === 'wait' && g.w <= 0) { g.st = 'bite'; g.w = 0.9; SFX.play('pick'); } else if (g.st === 'bite' && g.w <= 0) { g.st = 'wait'; g.w = 1.5 + Math.random() * 3; g.msg = '놓쳤다'; } else if (g.st === 'reel') { g.left -= dt; g.v += ((g.hold ? 0.9 : -0.9) + Math.sin(g.left * 3.1) * 0.35 - g.v * 1.8) * dt; g.p = clamp(g.p + g.v * dt, 0, 1); g.got = clamp(g.got + (Math.abs(g.p - 0.5) < 0.17 ? dt / 5 : -dt / 9), 0, 1); if (g.got >= 1 || g.left <= 0) cabGameEnd(true); } },
    press: g => { if (g.st === 'bite') { g.st = 'reel'; g.msg = ''; } else if (g.st === 'wait') { g.msg = '아직이다 — 찌가 잠길 때까지 기다린다'; } },
    draw: (c, g) => { c.fillStyle = '#17496a'; c.fillRect(30, 230, 700, 180); c.strokeStyle = 'rgba(200,230,255,0.35)'; c.lineWidth = 2; for (let y = 250; y < 400; y += 30) { c.beginPath(); for (let x = 30; x <= 730; x += 20) c.lineTo(x, y + Math.sin(x * 0.03 + G.t * 2 + y) * 4); c.stroke(); }
      const by = 244 + (g.st === 'bite' ? 16 : Math.sin(G.t * 3) * 3); c.strokeStyle = '#ddd'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(120, 90); c.lineTo(300, by); c.stroke(); c.fillStyle = '#e0402a'; c.beginPath(); c.arc(300, by, 8, 0, TAU); c.fill(); if (g.st === 'bite') cgText(c, '!', 300, 214, 44, '#ffd36a');
      if (g.st === 'reel') { c.fillStyle = '#20262c'; c.fillRect(470, 110, 220, 26); c.fillStyle = '#3aa860'; c.fillRect(470 + 0.33 * 220, 110, 0.34 * 220, 26); c.fillStyle = '#fff'; c.fillRect(470 + g.p * 220 - 3, 104, 6, 38); c.fillStyle = '#9fe6ff'; c.fillRect(470, 150, 220 * g.got, 10); cgText(c, `끌어올리는 중 · ${Math.ceil(g.left)}초`, 580, 190, 15); } },
    end: g => { if (g.got < 1) return '줄이 풀려 놓쳤다'; const u = cabUsed(); if ((u.fish || 0) >= 3) return '잡았지만 물칸이 가득해 놓아주었다 (한 항해 3마리까지)'; u.fish = (u.fish || 0) + 1; const r = Math.random(); if (r < 0.6) { S.res.bio = (S.res.bio || 0) + 1; return `물고기를 잡았다 — 생체 시료 +1 (${u.fish}/3)`; } if (r < 0.85) { S.scrap += 20; return `낡은 부품이 걸렸다 — 고철 +20 (${u.fish}/3)`; } S.res.crystal = (S.res.crystal || 0) + 1; return `빛나는 조각이 걸렸다 — 공명 결정 +1 (${u.fish}/3)`; } },
};
const cabBest = k => ((S.civ.best = S.civ.best || {})[k] || 0);
function cabPay(k, n) { const u = cabUsed(); if (u[k]) return ' · 보상은 한 번 탈 때마다 한 번'; if (n <= 0) return ''; u[k] = 1; S.scrap += n; return ` · 고철 +${n}`; }
function cgText(c, s, x, y, px, col) { c.fillStyle = col || '#e8f0f8'; c.font = `bold ${px}px "Noto Sans KR",sans-serif`; c.textAlign = 'center'; c.fillText(s, x, y); }
function cabGameStart(id, arg) {
  if (G.cabGame) return; const D = CAB_GAMES[id], g = G.cabGame = { id, arg, hold: false, msg: '', over: 0, T: 0 }; D.init(g); INPUT.keys = {}; G.firing = false;
  let el = $('cabgame');
  if (!el) {
    el = document.createElement('div'); el.id = 'cabgame'; el.style.cssText = 'position:fixed;inset:0;z-index:60;background:rgba(0,0,0,.55);display:none;align-items:center;justify-content:center';
    el.innerHTML = `<div class="box" style="position:static;padding:10px;max-width:96vw"><canvas width="${CG_W}" height="${CG_H}" style="display:block;max-width:92vw;height:auto;cursor:crosshair"></canvas><div style="text-align:right;margin-top:6px"><button class="btn sm">그만두기 [Esc]</button></div></div>`; document.body.appendChild(el);
    const cv = el.querySelector('canvas');
    cv.addEventListener('mousedown', e => { e.stopPropagation(); const q = G.cabGame; if (!q) return; if (q.over) return cabGameClose(); const b = cv.getBoundingClientRect(), D2 = CAB_GAMES[q.id]; q.hold = true; if (D2.press) D2.press(q); if (D2.click && G.cabGame && !q.over) D2.click(q, (e.clientX - b.left) / b.width * CG_W, (e.clientY - b.top) / b.height * CG_H); });
    window.addEventListener('mouseup', () => { if (G.cabGame) G.cabGame.hold = false; });
    el.querySelector('button').onclick = () => cabGameClose();
  }
  el.style.display = 'flex';
}
// 끝내기: settle=true 면 보상 정산 후 결과 표시
function cabGameEnd(settle) { const g = G.cabGame; if (!g || g.over) return; g.over = 1; g.hold = false; if (settle) { g.res = CAB_GAMES[g.id].end(g) || ''; logEvent(`${CAB_GAMES[g.id].name}: ${g.res}`, 'info'); saveGame(true); } }
function cabGameClose() { const g = G.cabGame; if (!g) return; if (!g.over && (g.id === 'tune' || g.id === 'range')) cabGameEnd(true); if (g.over && g.res && !G.cab) notify(g.res, 'info'); G.cabGame = null; const el = $('cabgame'); if (el) el.style.display = 'none'; }
function cabGameTick(dt) {
  const g = G.cabGame; if (!g) return; if (!G.cab) return cabGameClose(); // 도착 · 습격으로 밖에 나왔다
  const D = CAB_GAMES[g.id]; g.T += dt; if (!g.over) D.tick(g, Math.min(dt, 0.05));
  const cv = $('cabgame').querySelector('canvas'), c = cv.getContext('2d'); c.fillStyle = '#12171c'; c.fillRect(0, 0, CG_W, CG_H); c.fillStyle = '#1c242c'; c.fillRect(0, 0, CG_W, 58); cgText(c, D.name, 380, 26, 19, '#ffd36a'); c.font = '13px "Noto Sans KR",sans-serif'; c.fillStyle = '#c0ccd8'; c.fillText(D.help, 380, 48);
  D.draw(c, g); if (g.msg) cgText(c, g.msg, 380, 420, 16, '#ffd36a');
  if (g.over) { c.fillStyle = 'rgba(0,0,0,.72)'; c.fillRect(0, 160, CG_W, 120); cgText(c, g.res || '', 380, 215, 18); cgText(c, '클릭하거나 [Space] 를 누르면 닫힌다', 380, 252, 13, '#9ab'); }
}
window.addEventListener('keydown', e => { // 놀이 중에는 게임 단축키를 막는다
  const g = G.cabGame; if (!g) return; e.preventDefault(); e.stopImmediatePropagation(); if (e.repeat) return;
  if (e.code === 'Escape') return cabGameClose();
  if (e.code === 'Space' || e.code === 'KeyF') { if (g.over) { if (g.T > 0.3) cabGameClose(); return; } g.hold = true; const D = CAB_GAMES[g.id]; if (D.press) D.press(g); }
}, true);
window.addEventListener('keyup', e => { if (G.cabGame && (e.code === 'Space' || e.code === 'KeyF')) G.cabGame.hold = false; }, true);
