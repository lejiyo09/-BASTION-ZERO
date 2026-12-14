'use strict';
// ============================================================
// UI — HUD, 알림, 레벨업, 건설, 시설/요새/거점 관리, 세계 지도, 메뉴
// ============================================================
const $ = id => document.getElementById(id);
const INPUT = { keys: {}, mx: 0, my: 0, stick: null };

// ---------- 알림 ----------
const notifyTimes = {};
function notify(text, kind = 'info') {
  const box = $('feed'); if (!box) return;
  const d = document.createElement('div'); d.className = 'note ' + kind; d.textContent = text;
  box.prepend(d);
  while (box.children.length > 6) box.lastChild.remove();
  setTimeout(() => d.classList.add('fade'), 5200); setTimeout(() => d.remove(), 6200);
}
function notifyOnce(key, text, kind) { const n = performance.now(); if (notifyTimes[key] && n - notifyTimes[key] < 9000) return; notifyTimes[key] = n; notify(text, kind); }

// ---------- HUD ----------
function buildHud() {
  const bar = $('buildbar'); bar.innerHTML = '';
  STRUCT_ORDER.forEach((k, i) => {
    const d = STRUCTS[k], b = document.createElement('button');
    b.className = 'bslot'; b.id = 'b_' + k; b.dataset.k = k;
    b.innerHTML = `<span class="hk">${i + 1}</span><span class="ic"></span><span class="nm">${d.name}</span><span class="ct">${d.cost}</span>`;
    b.querySelector('.ic').appendChild(iconCanvas(k, 36));
    b.title = `${d.name} — ${d.desc}`;
    b.onclick = () => selectBuild(k);
    bar.appendChild(b);
  });
  refreshWeaponHud();
}
function refreshWeaponHud() {
  const w = $('weps'); w.innerHTML = '';
  S.player.weapons.forEach(x => {
    const d = WEAPONS[x.id], el = document.createElement('div'); el.className = 'wep' + (x.evo ? ' evo' : '');
    el.appendChild(iconCanvas(d.icon, 34));
    const s = document.createElement('span'); s.textContent = x.evo ? '진화' : 'Lv' + x.lv; el.appendChild(s);
    el.title = (x.evo ? d.evo.name : d.name) + ' — ' + d.desc;
    w.appendChild(el);
  });
}
let hudT = 0;
function updateHud(dt) {
  hudT -= dt; if (hudT > 0) return; hudT = 0.1;
  const P = S.player, ps = G.ps, f = S.fortress;
  $('hpfill').style.width = clamp(P.hp / ps.maxhp * 100, 0, 100) + '%';
  $('hptxt').textContent = `${Math.max(0, Math.ceil(P.hp))} / ${ps.maxhp}`;
  $('xpfill').style.width = clamp(P.xp / xpNeed(P.lv) * 100, 0, 100) + '%';
  $('lvl').textContent = P.lv;
  $('scrap').textContent = Math.floor(S.scrap);
  $('ffill').style.width = clamp(f.hp / fortMaxHp() * 100, 0, 100) + '%';
  $('ftxt').textContent = `${Math.ceil(f.hp)} / ${fortMaxHp()}${f.crippled > 0 ? ' · 기능 저하 ' + Math.ceil(f.crippled) + 's' : ''}${f.tx != null ? ' · 이동 중' : ''}`;
  const si = sectorAt(P.x, P.y), sec = S.sectors[si];
  $('secname').textContent = SECTORS[si].name;
  const ow = { player: '아군 영토', neutral: '확보 가능', enemy: '적 영역' }[sec.owner];
  $('secown').textContent = ow; $('secown').className = 'own ' + sec.owner;
  $('thfill').style.width = sec.threat + '%';
  $('thtxt').textContent = `위협 ${Math.round(sec.threat)}`;
  $('fieldc').textContent = `야전 시설 ${fieldCount()}/${fieldLimit()}`;
  // 능력
  setCd('ab_dash', P._dashCd / (1.1 * ps.cdr));
  setCd('ab_q', P._qCd / (9 * ps.cdr));
  setCd('ab_r', 1 - S.ult / 100); $('ab_r').classList.toggle('ready', S.ult >= 100);
  $('ab_e').classList.toggle('on', !!G.beacon);
  // 습격
  const rw = $('raidwarn');
  if (G.raid && S.raidT > 0) { rw.style.display = 'block'; rw.textContent = `습격까지 ${Math.ceil(S.raidT)}초 — ${G.raid.tg.kind === 'fort' ? '이동 요새' : SECTORS[G.raid.tg.sec].name + ' 거점'}`; }
  else if (G.raid) { rw.style.display = 'block'; rw.textContent = '습격 진행 중!'; }
  else rw.style.display = 'none';
  // 보스 바
  const bb = $('bossbar');
  if (G.boss && !G.boss.dead) { bb.style.display = 'block'; $('bossfill').style.width = (G.boss.hp / G.boss.maxhp * 100) + '%'; $('bossstate').textContent = G.boss.stun > 0 ? '약점 노출!' : '전면 장갑'; }
  else bb.style.display = 'none';
  // 건설 바
  for (const k of STRUCT_ORDER) {
    const b = $('b_' + k); const un = S.unlocks[k];
    b.classList.toggle('locked', !un); b.classList.toggle('sel', G.build && G.build.k === k);
    b.classList.toggle('poor', un && S.scrap < STRUCTS[k].cost);
  }
  $('savedot').style.opacity = G.savedFlash > 0 ? 1 : 0;
  // 상호작용 안내
  const it = G.interact, ip = $('prompt');
  if (G.channel) { ip.style.display = 'block'; ip.innerHTML = `${esc(G.channel.label)} <span class="chan"><i style="width:${(1 - G.channel.t / G.channel.t0) * 100}%"></i></span>`; }
  else if (it && !G.panel) { ip.style.display = 'block'; ip.textContent = it.label; }
  else ip.style.display = 'none';
}
function setCd(id, frac) {
  const el = $(id); const f = clamp(frac, 0, 1);
  el.querySelector('.cd').style.height = (f * 100) + '%'; el.classList.toggle('cool', f > 0.001);
}

// ---------- 미니맵 ----------
let mmT = 0;
function drawMinimap(dt) {
  mmT -= dt; if (mmT > 0) return; mmT = 0.2;
  const c = $('minimap'), g = c.getContext('2d'), W = c.width, sc = W / WORLD;
  g.clearRect(0, 0, W, W);
  S.sectors.forEach((s, i) => {
    const x = (i % 3) * SECT * sc, y = ((i / 3) | 0) * SECT * sc, w = SECT * sc;
    g.fillStyle = s.owner === 'player' ? 'rgba(70,140,200,0.45)' : s.owner === 'neutral' ? 'rgba(200,170,90,0.3)' : `rgba(${120 + s.threat},30,20,${0.25 + s.threat / 250})`;
    g.fillRect(x + 1, y + 1, w - 2, w - 2);
    if (!s.seen) { g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(x + 1, y + 1, w - 2, w - 2); }
  });
  g.fillStyle = 'rgba(255,90,20,0.5)'; for (const l of G.lava) { g.beginPath(); g.arc(l.x * sc, l.y * sc, Math.max(1.5, l.r * sc), 0, TAU); g.fill(); }
  S.sectors.forEach((s, i) => {
    if (!s.seen) return;
    for (const n of s.nests) if (n.alive) { g.fillStyle = '#ff3a2a'; g.beginPath(); g.arc(n.x * sc, n.y * sc, 4, 0, TAU); g.fill(); g.strokeStyle = '#200'; g.stroke(); }
    if (s.outpost) { g.fillStyle = s.outpost.state === 'active' ? '#7fd8ff' : '#666'; g.fillRect(s.outpost.x * sc - 4, s.outpost.y * sc - 4, 8, 8); }
    else if (s.owner === 'neutral') { g.strokeStyle = '#ffd36a'; g.strokeRect(s.site.x * sc - 3, s.site.y * sc - 3, 6, 6); }
    if (s.survivor && s.survivor.state === 'waiting') { g.fillStyle = (G.t * 2 | 0) % 2 ? '#7cff9a' : '#2a6'; g.beginPath(); g.arc(s.survivor.x * sc, s.survivor.y * sc, 2.5, 0, TAU); g.fill(); }
    for (const c2 of s.caches) if (!c2.done) { g.fillStyle = '#c8913a'; g.fillRect(c2.x * sc - 1.5, c2.y * sc - 1.5, 3, 3); }
  });
  if (!S.boss.dead) { const c2 = sectorCenter(1); g.fillStyle = '#ff7a2a'; g.font = 'bold 12px sans-serif'; g.textAlign = 'center'; g.fillText('☠', c2.x * sc, c2.y * sc + 4); }
  g.fillStyle = 'rgba(255,90,60,0.8)'; for (const e of G.enemies) if (!e.still && e.type !== 'boss') g.fillRect(e.x * sc - 0.5, e.y * sc - 0.5, 1.2, 1.2);
  const f = S.fortress; g.fillStyle = '#ffd36a'; g.fillRect(f.x * sc - 5, f.y * sc - 4, 10, 8); g.strokeStyle = '#000'; g.strokeRect(f.x * sc - 5, f.y * sc - 4, 10, 8);
  if (f.tx != null) { g.strokeStyle = '#ffd36a'; g.setLineDash([3, 3]); g.beginPath(); g.moveTo(f.x * sc, f.y * sc); g.lineTo(f.tx * sc, f.ty * sc); g.stroke(); g.setLineDash([]); }
  if (G.raid) { const r = G.raid, x = r.tg.obj.x + Math.cos(r.ang) * 900, y = r.tg.obj.y + Math.sin(r.ang) * 900; g.fillStyle = (G.t * 4 | 0) % 2 ? '#ff3a2a' : '#fff'; g.beginPath(); g.arc(x * sc, y * sc, 4, 0, TAU); g.fill(); }
  const P = S.player; g.fillStyle = '#fff'; g.beginPath(); g.arc(P.x * sc, P.y * sc, 3, 0, TAU); g.fill();
  const v = viewRect(); g.strokeStyle = 'rgba(255,255,255,0.5)'; g.strokeRect(v.x0 * sc, v.y0 * sc, (v.x1 - v.x0) * sc, (v.y1 - v.y0) * sc);
  g.strokeStyle = 'rgba(0,0,0,0.6)'; g.lineWidth = 1; for (let i = 1; i < 3; i++) { g.beginPath(); g.moveTo(i * SECT * sc, 0); g.lineTo(i * SECT * sc, W); g.moveTo(0, i * SECT * sc); g.lineTo(W, i * SECT * sc); g.stroke(); }
}

// ---------- 레벨업 ----------
function evoReady(w) { return w.lv >= WEAPON_EVO_LV && !w.evo && hasStruct(WEAPONS[w.id].evo.need); }
function levelOptions() {
  const P = S.player, pool = [];
  for (const w of P.weapons) {
    const d = WEAPONS[w.id];
    if (evoReady(w)) pool.push({ kind: 'evo', id: w.id, w: 100 });
    if (w.lv < WEAPON_MAX) pool.push({ kind: 'wup', id: w.id, w: 6 });
  }
  if (P.weapons.length < 3) for (const k in WEAPONS) if (!P.weapons.some(w => w.id === k)) pool.push({ kind: 'wnew', id: k, w: 3.5 });
  for (const k in PASSIVES) if ((P.passives[k] || 0) < PASSIVES[k].max) pool.push({ kind: 'pas', id: k, w: k === 'eng' || k === 'cmd' ? 3.5 : 2.6 });
  for (const k of ['tesla', 'mortar', 'frost']) if (!S.unlocks[k]) pool.push({ kind: 'bp', id: k, w: 5 });
  for (const k in TRAITS) if (!P.traits[k] && P.lv >= 4) pool.push({ kind: 'trait', id: k, w: 0.8 });
  const out = [];
  while (out.length < 3 && pool.length) {
    const ws = {}; pool.forEach((o, i) => ws[i] = o.w);
    const i = +wpick(ws); out.push(pool[i]); pool.splice(i, 1);
  }
  if (out.length < 3) out.push({ kind: 'heal' });
  if (out.length < 3) out.push({ kind: 'scrap' });
  return out;
}
function optionCard(o) {
  const P = S.player;
  switch (o.kind) {
    case 'wup': { const w = P.weapons.find(x => x.id === o.id), d = WEAPONS[o.id]; let hint = '';
      if (!w.evo && w.lv + 1 >= WEAPON_EVO_LV - 1) hint = `<div class="hint">진화 조건: Lv${WEAPON_EVO_LV} + ${d.evo.needText}</div>`;
      return { tag: '무기 강화', cls: 'weapon', icon: d.icon, title: `${d.name} Lv${w.lv + 1}`, body: d.lvDesc(w.lv + 1) + hint }; }
    case 'wnew': { const d = WEAPONS[o.id]; return { tag: '신규 무기', cls: 'weapon', icon: d.icon, title: d.name, body: `${d.desc}<div class="hint">${ELEM[d.elem].name} 속성 · 진화: ${d.evo.name}</div>` }; }
    case 'evo': { const d = WEAPONS[o.id]; return { tag: '무기 진화', cls: 'evo', icon: d.icon, title: d.evo.name, body: d.evo.desc }; }
    case 'pas': { const d = PASSIVES[o.id]; return { tag: d.tag || '패시브', cls: 'passive', title: `${d.name} ${(P.passives[o.id] || 0) + 1}/${d.max}`, body: d.desc }; }
    case 'bp': { const d = STRUCTS[o.id]; return { tag: '시설 설계도', cls: 'bp', icon: o.id, title: d.name, body: d.desc + `<div class="hint">건설 비용 ${d.cost} 고철 · 영구 해금</div>` }; }
    case 'trait': { const d = TRAITS[o.id]; return { tag: '희귀 특성', cls: 'rare', title: d.name, body: d.desc }; }
    case 'heal': return { tag: '보급', cls: 'passive', title: '긴급 회복', body: '체력을 모두 회복한다.' };
    case 'scrap': return { tag: '보급', cls: 'passive', title: '고철 보급', body: '고철 +60' };
  }
}
function openLevelUp() {
  G.levelOpen = true; G.levelOpts = levelOptions();
  G.timeScale = 0.08; // 전투를 완전히 멈추지 않고 크게 느리게
  SFX.play('level');
  const box = $('lvcards'); box.innerHTML = '';
  $('lvtitle').textContent = `레벨 ${S.player.lv - (G.pendingLv - 1)} 달성 — 하나를 선택`;
  G.levelOpts.forEach((o, i) => {
    const c = optionCard(o), el = document.createElement('button');
    el.className = 'card ' + c.cls;
    el.innerHTML = `<span class="key">${i + 1}</span><span class="tag">${c.tag}</span><span class="cic"></span><b>${esc(c.title)}</b><p>${c.body}</p>`;
    if (c.icon) el.querySelector('.cic').appendChild(iconCanvas(c.icon, 48));
    el.onclick = () => chooseLevel(i);
    box.appendChild(el);
  });
  $('levelup').classList.add('show');
}
function chooseLevel(i) {
  if (!G.levelOpen) return;
  const o = G.levelOpts[i]; if (!o) return;
  const P = S.player;
  switch (o.kind) {
    case 'wup': P.weapons.find(x => x.id === o.id).lv++; break;
    case 'wnew': P.weapons.push({ id: o.id, lv: 1, evo: false }); break;
    case 'evo': { const w = P.weapons.find(x => x.id === o.id); w.evo = true; logEvent(`무기 진화: ${WEAPONS[o.id].evo.name}!`, 'good'); break; }
    case 'pas': P.passives[o.id] = (P.passives[o.id] || 0) + 1; if (o.id === 'armor') P.hp += 20; break;
    case 'bp': S.unlocks[o.id] = true; logEvent(`설계도 해금: ${STRUCTS[o.id].name}`, 'good'); break;
    case 'trait': P.traits[o.id] = true; logEvent(`희귀 특성 획득: ${TRAITS[o.id].name}`, 'good'); break;
    case 'heal': P.hp = G.ps.maxhp; break;
    case 'scrap': S.scrap += 60; break;
  }
  refreshStats(); refreshWeaponHud();
  G.pendingLv--;
  $('levelup').classList.remove('show');
  G.levelOpen = false; G.timeScale = 1;
  saveGame(true);
}

// ---------- 건설 ----------
function selectBuild(k) {
  if (!S.unlocks[k]) { notify(`${STRUCTS[k].name} 설계도가 필요하다 (레벨업 선택지${STRUCTS[k].boss ? ' 또는 보스 처치' : ''})`, 'warn'); return; }
  closePanel();
  G.build = G.build && G.build.k === k ? null : { k };
}
function slotAt(x, y) {
  const f = S.fortress, n = fortSlotCount();
  for (let i = 0; i < n; i++) { const sl = FORT_SLOTS[i]; if (d2(x, y, f.x + sl.x, f.y + sl.y) < 30 * 30) return i; }
  return -1;
}
function buildCheck(k, x, y) {
  const d = STRUCTS[k], P = S.player;
  const slot = d.slot ? slotAt(x, y) : -1;
  if (slot >= 0) {
    if (S.structs.some(s => s.home === 'f' && s.slot === slot)) return { ok: false, why: '이미 시설이 있는 장착 지점' };
    if (S.scrap < d.cost) return { ok: false, why: '고철 부족' };
    return { ok: true, slot, x: S.fortress.x + FORT_SLOTS[slot].x, y: S.fortress.y + FORT_SLOTS[slot].y };
  }
  if (d2(x, y, P.x, P.y) > 420 * 420) return { ok: false, why: '플레이어와 너무 멀다' };
  if (x < 30 || y < 30 || x > WORLD - 30 || y > WORLD - 30) return { ok: false, why: '범위 밖' };
  const sec = S.sectors[sectorAt(x, y)];
  const nearF = d2(x, y, S.fortress.x, S.fortress.y) < 700 * 700;
  const nearO = S.sectors.some(s => s.outpost && s.outpost.state === 'active' && d2(x, y, s.outpost.x, s.outpost.y) < 550 * 550);
  if (!(sec.owner === 'player' || nearF || nearO)) return { ok: false, why: '아군 영역(요새·거점 주변) 밖' };
  if (inLava(x, y, 10)) return { ok: false, why: '용암 위에는 지을 수 없다' };
  if (Math.abs(x - S.fortress.x) < FORT_HW + 20 && Math.abs(y - S.fortress.y) < FORT_HH + 20) return { ok: false, why: '요새와 겹친다' };
  for (const s of S.structs) if (s.home !== 'f' && d2(x, y, s.x, s.y) < (STRUCTS[s.type].r + d.r - 2) ** 2) return { ok: false, why: '다른 시설과 겹친다' };
  for (const s of S.sectors) { if (s.outpost && d2(x, y, s.outpost.x, s.outpost.y) < 90 * 90) return { ok: false, why: '거점과 겹친다' }; for (const n of s.nests) if (n.alive && d2(x, y, n.x, n.y) < 120 * 120) return { ok: false, why: '군락과 너무 가깝다' }; }
  if (fieldCount() >= fieldLimit()) return { ok: false, why: `야전 시설 한도 ${fieldLimit()} (요새 지휘실 확장으로 증가)` };
  if (S.scrap < d.cost) return { ok: false, why: '고철 부족' };
  return { ok: true, slot: -1, x, y };
}
function tryPlace(wx, wy) {
  const k = G.build.k, r = buildCheck(k, wx, wy);
  if (!r.ok) { notifyOnce('bf' + r.why, '설치 불가: ' + r.why, 'warn'); return; }
  S.scrap -= STRUCTS[k].cost;
  const s = addStruct(k, r.x, r.y, r.slot >= 0 ? 'f' : 'field', r.slot);
  s.hp = structMaxHp(s);
  addFx('ring', r.x, r.y, 40, '#ffd36a'); SFX.play('build');
  if (!INPUT.keys.ShiftLeft && !INPUT.keys.ShiftRight && STRUCTS[k].cost > 20) G.build = null;
}

// ---------- 패널 공통 ----------
function openPanel(kind, data) { G.panel = { kind, data }; G.build = null; renderPanel(); $('panel').classList.add('show'); }
function closePanel() { G.panel = null; $('panel').classList.remove('show'); }
function renderPanel() {
  const p = G.panel; if (!p) return;
  const body = $('pbody');
  if (p.kind === 'struct') body.innerHTML = structPanelHtml(p.data);
  else if (p.kind === 'fort') body.innerHTML = fortPanelHtml();
  else if (p.kind === 'outpost') body.innerHTML = outpostPanelHtml(p.data);
  body.querySelectorAll('[data-act]').forEach(b => b.onclick = () => { panelAct(b.dataset.act, b.dataset.v); });
}
function invested(s) { const c = STRUCTS[s.type].cost; let t = c; for (let l = 1; l < s.lv; l++) t += Math.round(c * UPG_COST[l]); return t; }
function repairCost(s) { const c = STRUCTS[s.type].cost; return s.wreck ? Math.ceil(c * 0.6) : Math.ceil(c * 0.5 * (1 - s.hp / structMaxHp(s))); }
function structPanelHtml(s) {
  const d = STRUCTS[s.type], mh = structMaxHp(s);
  const mod = s.mod ? d.mods.find(m => m.id === s.mod) : null;
  const pw = isPowered(s);
  let h = `<h3>${d.name} <small>Lv${s.lv}${mod ? ' · ' + mod.name : ''}</small></h3>
  <p class="dsc">${d.desc}</p>
  <div class="row"><span>체력</span><b>${s.wreck ? '파괴됨' : Math.ceil(s.hp) + ' / ' + Math.ceil(mh)}</b></div>
  <div class="row"><span>위치</span><b>${s.home === 'f' ? '요새 ' + FORT_SLOTS[s.slot].name : '야전 시설'}</b></div>
  ${d.range ? `<div class="row"><span>사거리</span><b>${d.range}</b></div>` : ''}
  ${s.type !== 'wall' && s.type !== 'gen' ? `<div class="row"><span>동력</span><b>${pw ? (pw === 2 ? '강화 동력' : '공급 중') : '없음 (발전기 범위 밖)'}</b></div>` : ''}
  <div class="acts">`;
  const rc = repairCost(s);
  if (s.wreck || s.hp < mh - 1) h += `<button data-act="repair" ${S.scrap < rc ? 'disabled' : ''}>${s.wreck ? '복구' : '수리'} <i>${rc}</i></button>`;
  if (!s.wreck && s.lv < 3) {
    const uc = Math.round(d.cost * UPG_COST[s.lv]);
    if (s.lv === 1) d.mods.forEach(m => { h += `<button data-act="mod" data-v="${m.id}" ${S.scrap < uc ? 'disabled' : ''} class="up">Lv2 · ${m.name} <i>${uc}</i><em>${m.desc}</em></button>`; });
    else h += `<button data-act="up" ${S.scrap < uc ? 'disabled' : ''} class="up">Lv3 강화 <i>${uc}</i><em>모든 성능 향상</em></button>`;
  }
  h += `<button data-act="recycle" class="danger">회수 <i>+${Math.floor(invested(s) * (s.wreck ? 0.25 : 0.6))}</i></button></div>`;
  return h;
}
function fortPanelHtml() {
  const f = S.fortress, mh = fortMaxHp();
  const wrecked = S.structs.filter(s => s.home === 'f' && s.wreck);
  const wc = wrecked.reduce((a, s) => a + repairCost(s), 0);
  let h = `<h3>이동 요새 바스티온</h3>
  <div class="row"><span>요새 체력</span><b>${Math.ceil(f.hp)} / ${mh}</b></div>
  <div class="row"><span>장착 지점</span><b>${S.structs.filter(s => s.home === 'f').length} / ${fortSlotCount()}</b></div>
  <div class="row"><span>야전 시설</span><b>${fieldCount()} / ${fieldLimit()}</b></div>
  <div class="row"><span>강화 부품</span><b>${S.parts}</b></div>
  <div class="acts">
    <button data-act="frepair" ${f.hp >= mh || S.scrap < 60 ? 'disabled' : ''}>긴급 수리 +700 <i>60</i></button>
    <button data-act="fwreck" ${!wrecked.length || S.scrap < wc ? 'disabled' : ''}>장착 시설 일괄 복구 (${wrecked.length}) <i>${wc}</i></button>
    <button data-act="map">세계 지도 · 이동 명령</button>
  </div><h4>요새 개조</h4><div class="acts">`;
  for (const k in FORT_UPGRADES) {
    const u = FORT_UPGRADES[k], lv = f.up[k] || 0;
    if (lv >= u.max) { h += `<button disabled class="up">${u.name} <i>완료</i><em>${u.desc}</em></button>`; continue; }
    const c = u.cost(lv), usePart = u.part && S.parts > 0;
    h += `<button data-act="fup" data-v="${k}" class="up" ${!usePart && S.scrap < c ? 'disabled' : ''}>${u.name} ${u.max > 1 ? `${lv + 1}/${u.max}` : ''} <i>${usePart ? '부품 1' : c}</i><em>${u.desc}</em></button>`;
  }
  return h + '</div>';
}
function outpostPanelHtml(i) {
  const s = S.sectors[i], o = s.outpost, c = Math.ceil((OUTPOST_HP - o.hp) * 0.08);
  return `<h3>${SECTORS[i].name} 거점</h3>
  <div class="row"><span>체력</span><b>${Math.ceil(o.hp)} / ${OUTPOST_HP}</b></div>
  <div class="row"><span>생산</span><b>5초당 고철 ${(3 * (1 + 0.2 * S.stats.rescued) * G.ps.scrapMul).toFixed(1)}</b></div>
  <div class="row"><span>지역 위협</span><b>${Math.round(s.threat)}</b></div>
  <p class="dsc">거점 반경 550 안에 시설을 지을 수 있다. 인접 적 지역의 위협이 높으면 습격 대상이 된다.</p>
  <div class="acts"><button data-act="orepair" data-v="${i}" ${o.hp >= OUTPOST_HP || S.scrap < c ? 'disabled' : ''}>거점 수리 <i>${c}</i></button></div>`;
}
function panelAct(act, v) {
  const p = G.panel;
  if (act === 'repair') { const s = p.data, c = repairCost(s); if (S.scrap < c) return; S.scrap -= c; s.wreck = false; s.hp = structMaxHp(s); SFX.play('build'); }
  else if (act === 'mod' || act === 'up') {
    const s = p.data, d = STRUCTS[s.type], c = Math.round(d.cost * UPG_COST[s.lv]); if (S.scrap < c) return;
    S.scrap -= c; if (act === 'mod') s.mod = v; s.lv++; s.hp = structMaxHp(s); SFX.play('build'); addFx('ring', s.x, s.y, 50, '#ffd36a');
  }
  else if (act === 'recycle') { const s = p.data; S.scrap += Math.floor(invested(s) * (s.wreck ? 0.25 : 0.6)); S.structs.splice(S.structs.indexOf(s), 1); closePanel(); return; }
  else if (act === 'frepair') { if (S.scrap < 60) return; S.scrap -= 60; S.fortress.hp = Math.min(fortMaxHp(), S.fortress.hp + 700); SFX.play('build'); }
  else if (act === 'fwreck') { for (const s of S.structs) if (s.home === 'f' && s.wreck) { const c = repairCost(s); if (S.scrap >= c) { S.scrap -= c; s.wreck = false; s.hp = structMaxHp(s); } } SFX.play('build'); }
  else if (act === 'fup') {
    const u = FORT_UPGRADES[v], f = S.fortress, lv = f.up[v] || 0; if (lv >= u.max) return;
    if (u.part && S.parts > 0) S.parts--; else { const c = u.cost(lv); if (S.scrap < c) return; S.scrap -= c; }
    f.up[v] = lv + 1;
    if (v === 'armor') f.hp += 800;
    buildFortressSprite(f.up); refreshStats(); SFX.play('build');
    logEvent(`요새 개조: ${u.name}${u.max > 1 ? ' ' + (lv + 1) : ''}`, 'good');
  }
  else if (act === 'map') { closePanel(); openMap(); return; }
  else if (act === 'orepair') { const o = S.sectors[+v].outpost, c = Math.ceil((OUTPOST_HP - o.hp) * 0.08); if (S.scrap < c) return; S.scrap -= c; o.hp = OUTPOST_HP; SFX.play('build'); }
  saveGame(true);
  renderPanel();
}

// ---------- 상호작용 ----------
function findInteract() {
  const P = S.player; if (P._down) return null;
  let best = null, bd = 1e12;
  const cand = (x, y, r, label, act, hold) => { const dd = d2(x, y, P.x, P.y); if (dd < r * r && dd < bd) { bd = dd; best = { x, y, label, act, hold }; } };
  const f = S.fortress;
  if (Math.abs(P.x - f.x) < FORT_HW + 90 && Math.abs(P.y - f.y) < FORT_HH + 90) { best = { x: f.x, y: f.y, label: '[F] 요새 관리', act: () => openPanel('fort') }; bd = 90 * 90; }
  S.sectors.forEach((s, i) => {
    const o = s.outpost;
    if (o && o.state === 'active') cand(o.x, o.y, 140, '[F] 거점 관리', () => openPanel('outpost', i));
    else if (!s.nests.some(n => n.alive)) {
      const c = o ? OUTPOST_REBUILD : OUTPOST_COST;
      cand(s.site.x, s.site.y, 120, `[F] ${o ? '거점 재건' : '고정 거점 건설'} (고철 ${c})`, () => buildOutpost(i));
    }
    for (const c of s.caches) if (!c.done) cand(c.x, c.y, 80, '[F] 폐허 탐색 (유지)', () => startChannel(1.3, '폐허 탐색 중…', () => lootCache(c, i)), true);
    if (s.survivor && s.survivor.state === 'waiting') cand(s.survivor.x, s.survivor.y, 80, '[F] 생존자 구조 (유지)', () => startChannel(2, '생존자 구조 중…', () => rescue(s, i)), true);
  });
  for (const s of S.structs) cand(s.x, s.y, 55, `[F] ${STRUCTS[s.type].name} 관리${s.wreck ? ' (파괴됨)' : ''}`, () => openPanel('struct', s));
  return best;
}
function startChannel(t, label, done) { const P = S.player; G.channel = { t, t0: t, label, done, x: P.x, y: P.y }; }
function updateChannel(dt) {
  const c = G.channel; if (!c) return;
  const P = S.player;
  if (d2(P.x, P.y, c.x, c.y) > 50 * 50 || P._down) { G.channel = null; return; }
  c.t -= dt; if (c.t <= 0) { G.channel = null; c.done(); }
}
function lootCache(c, i) {
  c.done = true;
  const sc = randi(40, 90); S.scrap += sc * G.ps.scrapMul;
  let extra = '';
  const locked = ['tesla', 'mortar', 'frost'].filter(k => !S.unlocks[k]);
  const relics = Object.keys(RELICS).filter(r => !S.relics.includes(r));
  if (relics.length && Math.random() < 0.3) { const r = pick(relics); S.relics.push(r); refreshStats(); extra = `, 유물 「${RELICS[r].name}」`; }
  else if (locked.length && Math.random() < 0.45) { const k = pick(locked); S.unlocks[k] = true; extra = `, 설계도 「${STRUCTS[k].name}」`; }
  else { for (let k = 0; k < 6; k++) dropPickup('xp', c.x + rand(-30, 30), c.y + rand(-30, 30), 4); }
  addFx('ring', c.x, c.y, 60, '#ffd36a'); SFX.play('level');
  logEvent(`${SECTORS[i].name} 폐허 탐색: 고철 ${sc}${extra}`, 'good');
  // 탐색 소음이 적을 깨운다
  S.sectors[i].threat = Math.min(100, S.sectors[i].threat + 3);
  saveGame(true);
}
function rescue(s, i) {
  s.survivor.state = 'rescued'; S.stats.rescued++;
  S.player.hp = G.ps.maxhp;
  logEvent(`${SECTORS[i].name}에서 생존자를 구조했다. 정비공으로 합류 — 거점 생산 +20%, 요새 자동 수리 증가.`, 'good');
  SFX.play('level'); saveGame(true);
}

// ---------- 세계 지도 ----------
function openMap() {
  G.mapOpen = true; G.mapSel = sectorAt(S.player.x, S.player.y); renderMap(); $('map').classList.add('show');
}
function closeMap() { G.mapOpen = false; $('map').classList.remove('show'); }
function canMoveFortTo(i) {
  const fs = sectorAt(S.fortress.x, S.fortress.y);
  if (i === fs) return true;
  return neighbors(fs).includes(i) || S.sectors[i].owner === 'player';
}
function renderMap() {
  const grid = $('mapgrid'); grid.innerHTML = '';
  const fs = sectorAt(S.fortress.x, S.fortress.y), ps = sectorAt(S.player.x, S.player.y);
  S.sectors.forEach((s, i) => {
    const el = document.createElement('button'); el.className = 'sec ' + s.owner + (G.mapSel === i ? ' sel' : '') + (s.seen ? '' : ' fog');
    const alive = s.nests.filter(n => n.alive).length;
    const ow = { player: '아군 영토', neutral: '확보 가능', enemy: '적 영역' }[s.owner];
    el.innerHTML = `<b>${SECTORS[i].name}</b><span class="o">${ow}</span>
      <span class="th"><i style="width:${s.threat}%"></i></span>
      <small>${s.seen ? `군락 ${alive} · ${s.outpost ? (s.outpost.state === 'active' ? '거점 가동' : '거점 폐허') : '거점 없음'}${s.survivor ? ' · 생존자 ' + { waiting: '대기', rescued: '구조', lost: '상실' }[s.survivor.state] : ''}${SECTORS[i].lair && !S.boss.dead ? ' · ☠ 보스' : ''}` : '미탐사'}</small>
      <span class="marks">${i === fs ? '<em class="mf">요새</em>' : ''}${i === ps ? '<em class="mp">현재 위치</em>' : ''}</span>`;
    el.onclick = () => { G.mapSel = i; renderMap(); };
    grid.appendChild(el);
  });
  const i = G.mapSel, s = S.sectors[i];
  const can = canMoveFortTo(i);
  $('mapside').innerHTML = `<h3>${SECTORS[i].name}</h3>
    <p class="dsc">위협 ${Math.round(s.threat)} · 잔여 폐허 ${s.caches.filter(c => !c.done).length}</p>
    <button id="mvbtn" ${can && i !== fs ? '' : 'disabled'}>요새를 이 지역으로 이동</button>
    <p class="dsc">${i === fs ? '요새가 이미 이 지역에 있다.' : can ? '요새는 천천히 이동하며 이동 중에도 공격받을 수 있다.' : '요새는 인접 지역 또는 아군 영토로만 이동할 수 있다.'}</p>
    <h4>적 적응 분석</h4><ul>${G.intel.map(x => `<li>${esc(x)}</li>`).join('')}</ul>
    <h4>유물 (${S.relics.length})</h4><ul>${S.relics.map(r => `<li><b>${RELICS[r].name}</b> — ${RELICS[r].desc}</li>`).join('') || '<li>없음 — 폐허 탐색과 보스 처치로 획득</li>'}</ul>
    <h4>도감</h4><ul class="codex">${Object.keys(ENEMIES).map(k => { const c = S.codex[k]; return c ? `<li><b>${ENEMIES[k].name}</b> 처치 ${c.kills} — ${ENEMIES[k].desc}</li>` : `<li class="unk">??? (미발견)</li>`; }).join('')}</ul>
    <h4>통계</h4><p class="dsc">처치 ${S.stats.kills} · 전투 불능 ${S.stats.deaths} · 시설 손실 ${S.stats.structLost} · 거점 함락 ${S.stats.outLost} · 요새 대파 ${S.stats.fortDown} · 구조 ${S.stats.rescued} · 생존자 상실 ${S.stats.lost} · 플레이 ${Math.floor(S.time / 60)}분</p>`;
  const mb = $('mvbtn'); if (mb) mb.onclick = () => { const c = sectorCenter(i); const t = s.outpost && s.outpost.state === 'active' ? { x: s.outpost.x + 260, y: s.outpost.y } : c; S.fortress.tx = clamp(t.x, 200, WORLD - 200); S.fortress.ty = clamp(t.y, 200, WORLD - 200); notify(`요새가 ${SECTORS[i].name}(으)로 이동을 시작했다.`, 'info'); closeMap(); };
  $('maplog').innerHTML = S.log.map(l => `<li class="${l.kind}"><time>${Math.floor(l.t / 60)}:${String(l.t % 60).padStart(2, '0')}</time>${esc(l.text)}</li>`).join('');
}

// ---------- 메뉴 ----------
function openPause() { G.pauseOpen = true; $('pause').classList.add('show'); $('sndbtn').textContent = '소리: ' + (SFX.on ? '켜짐' : '꺼짐'); $('confirmnew').style.display = 'none'; }
function closePause() { G.pauseOpen = false; $('pause').classList.remove('show'); }
function toggleHelp(v) { $('help').classList.toggle('show', v); }
