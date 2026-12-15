'use strict';
// ============================================================
// UI — HUD(목표·무전), 알림, 레벨업, 건설(드래그 방벽), 관리 패널, 세계 지도, 주민, 설정, 커서
// ============================================================
const $ = id => document.getElementById(id);
const INPUT = { keys: {}, mx: 0, my: 0, down: false };

// ---------- 설정 ----------
const SETTINGS = Object.assign({ cursorSize: 32, hcCursor: false, sysCursor: false, sound: true }, (() => { try { return JSON.parse(localStorage.getItem(SETTINGS_KEY)) || {}; } catch (e) { return {}; } })());
function saveSettings() { try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(SETTINGS)); } catch (e) { } }
function applyCursorSettings() { buildCursors(SETTINGS.cursorSize, SETTINGS.hcCursor); G.curKind = null; document.body.style.cursor = SETTINGS.sysCursor ? 'default' : CURSOR['default2x']; }
function setCursor(kind) {
  if (G.curKind === kind) return; G.curKind = kind;
  cv.style.cursor = SETTINGS.sysCursor ? CURSOR[kind + 'sys'] : CURSOR[kind + '2x'];
}

// ---------- 알림 ----------
const notifyTimes = {};
function notify(text, kind = 'info') {
  const box = $('feed'); if (!box) return;
  const d = document.createElement('div'); d.className = 'note ' + kind; d.textContent = text;
  box.prepend(d);
  while (box.children.length > 5) box.lastChild.remove();
  setTimeout(() => d.classList.add('fade'), 5200); setTimeout(() => d.remove(), 6200);
}
function notifyOnce(key, text, kind) { const n = performance.now(); if (notifyTimes[key] && n - notifyTimes[key] < 9000) return; notifyTimes[key] = n; notify(text, kind); }

// ---------- HUD ----------
// 건설 바: 설계도를 등록해 해금한 시설만 보인다 (잠긴 시설은 아이콘·이름 모두 숨김).
// 해금 목록이 바뀌면 다시 만들고, 새로 추가된 칸은 잠시 빛난다.
const BAR_GROUPS = [
  { id: 'atk', name: '공격', ks: () => STRUCT_ORDER.concat(ADV_ORDER).filter(k => STRUCTS[k].cat === 'atk') },
  { id: 'def', name: '제어', ks: () => STRUCT_ORDER.concat(ADV_ORDER).filter(k => STRUCTS[k].cat === 'def') },
  { id: 'sup', name: '지원', ks: () => STRUCT_ORDER.concat(ADV_ORDER).filter(k => STRUCTS[k].cat === 'sup') },
];
function barSig() { return Object.keys(S.unlocks).filter(k => S.unlocks[k] && STRUCTS[k]).sort().join(',') + (S.story.ch > 0 ? '|base' : ''); }
function buildHud() {
  const bar = $('buildbar'), prev = G.barKnown, sl = bar.scrollLeft; bar.innerHTML = '';
  if (!bar._wheel) { bar._wheel = true; bar.addEventListener('wheel', e => { if (bar.scrollWidth > bar.clientWidth && !G.build) { e.preventDefault(); e.stopPropagation(); bar.scrollLeft += e.deltaY + e.deltaX; } }, { passive: false }); }
  const now = new Set(Object.keys(S.unlocks).filter(k => S.unlocks[k] && STRUCTS[k]));
  G.barSig = barSig(); G.barKnown = now;
  const nowT = performance.now(); G.barFresh = G.barFresh || {};
  if (prev) for (const k of now) if (!prev.has(k)) G.barFresh[k] = nowT;
  const fresh = k => prev && !prev.has(k), lit = k => G.barFresh[k] && nowT - G.barFresh[k] < 6000;
  const group = name => { const g = document.createElement('div'); g.className = 'bgrp'; g.innerHTML = `<span class="bgl">${name}</span>`; bar.appendChild(g); return g; };
  const slot = (g, k, key, label, isNew) => {
    const d = STRUCTS[k], b = document.createElement('button');
    b.className = 'bslot' + (isNew ? ' fresh' : ''); b.id = 'b_' + (label || k); b.dataset.k = k;
    b.innerHTML = `<span class="hk">${key || ''}</span><span class="ic"></span><span class="nm">${d.name}</span><span class="ct">${d.cost}</span>`;
    b.querySelector('.ic').appendChild(iconCanvas(k, 36));
    b.title = `${d.name} — ${d.role}\n${d.desc}`;
    b.onclick = () => label === 'prodslot' ? cycleProd() : label ? cycleWall() : selectBuild(k);
    g.appendChild(b);
    if (isNew) setTimeout(() => b.classList.remove('fresh'), 6000 - (performance.now() - Math.max(...[k, ...(label === 'wallslot' ? WALL_ORDER : label === 'prodslot' ? PROD_ORDER : [])].map(q => G.barFresh[q] || 0))));
  };
  for (const gr of BAR_GROUPS) {
    const ks = gr.ks().filter(k => now.has(k)); if (!ks.length) continue;
    const g = group(gr.name);
    for (const k of ks) slot(g, k, KEY_LABEL[k] === 'O' ? '' : KEY_LABEL[k], null, lit(k));
  }
  const walls = WALL_ORDER.filter(k => now.has(k) && k !== 'gate'), prods = PROD_ORDER.filter(k => now.has(k));
  if (walls.length || prods.length) {
    const g = group('기지');
    if (walls.length) slot(g, walls.includes(G.wallType) ? G.wallType : walls[0], 'Z', 'wallslot', walls.some(lit));
    if (now.has('gate')) slot(g, 'gate', 'U', null, lit('gate'));   // 게이트: 처음부터 쓸 수 있는 별도 칸
    if (prods.length) slot(g, prods.includes(G.prodType) ? G.prodType : prods[0], 'P', 'prodslot', prods.some(lit));
  }
  if (S.story.ch > 0) {
    const g = group('거점'), b = document.createElement('button');
    b.className = 'bslot'; b.id = 'b_baseslot'; b.dataset.k = 'base';
    b.innerHTML = `<span class="hk">N</span><span class="ic"></span><span class="nm">거점</span><span class="ct">${BASE_COST}</span>`;
    const ic = document.createElement('canvas'); ic.width = ic.height = 36; const gx = ic.getContext('2d'); gx.drawImage(SPR.outpost, 0, 0, 36, 36); b.querySelector('.ic').appendChild(ic);
    b.title = `거점 건설 (N) — 고철 ${BASE_COST}\n유효한 지형 어디에나 설치. 개수 제한 없음. 반경 600이 아군 영역이 된다.`;
    b.onclick = () => startBasePlace(); g.appendChild(b);
  }
  bar.scrollLeft = sl;
  // 새로 해금된 시설 알림
  if (prev) { const nw = [...now].filter(fresh); if (nw.length) { notify(`건설 목록에 추가: ${nw.slice(0, 4).map(k => STRUCTS[k].name).join(', ')}${nw.length > 4 ? ` 외 ${nw.length - 4}종` : ''}`, 'good'); SFX.play('level'); const f = $('b_' + nw[0]) || $('b_wallslot'); if (f && f.scrollIntoView) f.scrollIntoView({ block: 'nearest', inline: 'center' }); } }
  refreshWeaponHud();
}
function refreshWallSlot() {
  const k = G.wallType || 'wall', b = $('b_wallslot'); if (!b || b.dataset.k === k) return;
  b.dataset.k = k; const d = STRUCTS[k];
  b.querySelector('.ic').innerHTML = ''; b.querySelector('.ic').appendChild(iconCanvas(k, 36));
  b.querySelector('.nm').textContent = d.name; b.querySelector('.ct').textContent = d.cost; b.title = `${d.name} — ${d.role}\n${d.desc}\nZ: 방벽 종류 전환 · 드래그로 연속 설치`;
}
function refreshProdSlot() {
  const k = G.prodType || 'refinery', b = $('b_prodslot'); if (!b || b.dataset.k === k) return;
  b.dataset.k = k; const d = STRUCTS[k];
  b.querySelector('.ic').innerHTML = ''; b.querySelector('.ic').appendChild(iconCanvas(k, 36));
  b.querySelector('.nm').textContent = d.name; b.querySelector('.ct').textContent = d.cost; b.title = `${d.name} — ${d.role}\n${d.desc}\nP: 생산 시설 종류 전환`;
}
function cycleProd() {
  if (G.dg) return selectBuild('refinery');
  const avail = PROD_ORDER.filter(k => S.unlocks[k]);
  if (!avail.length) { notify(`생산 시설 설계도가 필요하다 — ${lockedWhy('refinery')}`, 'warn'); return; }
  if (G.build && STRUCTS[G.build.k].cat === 'prod') { const i = avail.indexOf(G.build.k); G.prodType = avail[(i + 1) % avail.length]; G.build = null; }
  else G.prodType = avail.includes(G.prodType) ? G.prodType : avail[0];
  selectBuild(G.prodType); refreshProdSlot();
}
function refreshWeaponHud() {
  const w = $('weps'); w.innerHTML = '';
  if (S.inv) {
    const hg = handGun();
    S.inv.eq.w.forEach((it, i) => {
      const el = document.createElement('div');
      if (!it) { el.className = 'wep empty'; el.textContent = '빈 칸'; w.appendChild(el); return; }
      const m = mastery(it.b), gun = isGun(it);
      el.className = 'wep' + (m.evo ? ' evo' : '') + (it === hg ? ' hand' : '') + (it.dur <= 30 ? ' worn' : '');
      el.style.borderColor = itemCol(it);
      el.appendChild(itemIcon(it, 34).cloneNode ? (() => { const cv = document.createElement('canvas'); cv.width = 34; cv.height = 34; cv.getContext('2d').drawImage(itemIcon(it, 34), 0, 0, 34, 34); return cv; })() : null);
      const s = document.createElement('span'); s.textContent = gun ? `${it.mag ?? 0}/${gunStats(it).mag}` : (m.evo ? '진화' : 'Lv' + m.lv); el.appendChild(s);
      const t = document.createElement('i'); t.className = 'aimtag ' + (gun ? 'man' : 'auto'); t.textContent = gun ? (it === hg ? '손' : '클릭') : '자동'; el.appendChild(t);
      el.title = `${itemName(it)} — ${(gun ? GUN : AUTO)[it.b].desc}\n내구도 ${Math.round(it.dur)} · 숙련도 Lv${m.lv}`;
      el.onclick = () => { if (gun && it !== hg) cycleHand(); };
      w.appendChild(el);
    });
    refreshAmmoHud(); refreshQuickHud();
    return;
  }
  S.player.weapons.forEach(x => {
    const d = WEAPONS[x.id], el = document.createElement('div'); el.className = 'wep' + (x.evo ? ' evo' : '');
    el.appendChild(iconCanvas(d.icon, 34));
    const s = document.createElement('span'); s.textContent = x.evo ? '진화' : 'Lv' + x.lv; el.appendChild(s);
    const m = document.createElement('i'); m.className = 'aimtag ' + (d.aim === 'manual' ? 'man' : 'auto'); m.textContent = d.aim === 'manual' ? '클릭' : '자동'; el.appendChild(m);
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
  $('ftxt').textContent = `${Math.ceil(f.hp)} / ${fortMaxHp()}${f.shield > 1 ? ' +' + Math.round(f.shield) : ''}${f.crippled > 0 ? ' · 기능 저하 ' + Math.ceil(f.crippled) + 's' : ''}${f.route.length ? ' · 이동 중' : ' · 정박'}`;
  if (G.dg) {
    const dd = DG[G.dg.id];
    $('secname').textContent = dd.name; $('secbio').textContent = '숨겨진 던전 — 지상 세계는 멈춰 있다';
    $('secown').textContent = '던전'; $('secown').className = 'own enemy';
    $('thfill').style.width = G.dg.tier + '%'; $('thtxt').textContent = `위협 ${Math.round(G.dg.tier)} · 방 ${G.dg.room}/3`;
  } else if (G.ib) interiorHud();
  else {
  const si = sectorAt(P.x, P.y), sec = S.sectors[si];
  $('secname').textContent = SECTORS[si].name;
  { const T = terrOf(si); $('secbio').textContent = T.name + ' — ' + T.fx; }
  const ow = { player: '아군 영토', neutral: '확보 가능', enemy: '적 영역' }[sec.owner];
  $('secown').textContent = ow; $('secown').className = 'own ' + sec.owner;
  $('thfill').style.width = sec.threat + '%';
  $('thtxt').textContent = `위협 ${Math.round(sec.threat)}`;
  }
  $('fieldc').textContent = `시설 ${fieldCount()} · 방벽 ${wallCount()} · 임시 ${tempCount()}/${TEMP_LIMIT} · 동력 ${G.powerUse || 0}/${G.powerCap || 0} · 주민 ${S.colony.residents.length}`;
  setCd('ab_dash', P._dashCd / (1.1 * ps.cdr));
  setCd('ab_q', P._qCd / (9 * ps.cdr));
  setCd('ab_r', 1 - S.ult / 100); $('ab_r').classList.toggle('ready', S.ult >= 100);
  setCd('ab_b', S.recallT / 90);
  $('ab_e').classList.toggle('on', !!G.beacon);
  // 보스/수호자 바
  const boss = G.dgBoss && !G.dgBoss.dead ? G.dgBoss : G.ibBoss && !G.ibBoss.dead && !G.ibBoss.dorm ? G.ibBoss : G.boss && !G.boss.dead ? G.boss : G.queen && !G.queen.dead && !G.dg && !G.ib ? G.queen : G.guardian && !G.guardian.dead ? G.guardian : G.core && !G.core.dead ? G.core : null;
  const bb = $('bossbar');
  if (boss) {
    bb.style.display = 'block';
    $('bossname').textContent = boss.warden ? boss.wname : boss.type === 'boss' ? '파쇄자' : boss.type === 'queen' ? '균열 여왕' : boss.type === 'guardian' ? boss.gd.name : 'ORPHEUS 방어기';
    $('bossfill').style.width = (boss.hp / boss.maxhp * 100) + '%';
    $('bossstate').textContent = boss.ibBoss ? '실내 수호 개체 — 좁은 통로를 이용하라' : boss.warden && boss.bph !== undefined && G.dg ? `${boss.bph + 1}/${DG_THEME[G.dg.id].boss.phases.length}단계 — 붉은 예고를 피하라${boss.vulnT > 0 && !boss.dash ? ' · 기절! 지금 공격하라' : ''}${boss.dgInv > 0 ? ' · 단계 전환 중' : ''}` : boss.warden ? (boss.enr ? '격노 — 충격파가 연달아 떨어진다' : '붉은 원을 피하라 · 하수인 소환') : isBossE(boss) ? bossHudText(boss) : boss.type === 'core' ? (boss.shielded ? '방어막 — 첨탑을 먼저 파괴' : '방어막 해제!') : '경고 구역을 피하라';
  } else bb.style.display = 'none';
  // 건설 바
  if (G.barSig !== barSig()) buildHud();
  for (const b of $('buildbar').querySelectorAll('.bslot')) {
    const k = b.dataset.k;
    if (!STRUCTS[k]) { b.classList.toggle('sel', !!G.basePlace); b.classList.toggle('poor', S.scrap < BASE_COST); continue; }
    b.classList.toggle('sel', !!G.build && G.build.k === k);
    b.classList.toggle('poor', S.scrap < STRUCTS[k].cost);
  }
  refreshWallSlot(); refreshProdSlot();
  $('resline').innerHTML = RES_ORDER.map(k => `<span style="--c:${RES[k].col}" title="${RES[k].name} — ${RES[k].desc}"><b>${Math.floor(S.res[k])}</b>${RES[k].name}</span>`).join('') + (S.research.cur ? `<span class="rs" title="진행 중인 연구">연구 ${Math.floor(S.research.prog / resDef(S.research.cur).rp * 100)}%${G.resRate ? '' : ' · 정지'}</span>` : '');
  $('savedot').style.opacity = G.savedFlash > 0 ? 1 : 0;
  // 목표
  renderObjectives();
  renderCompHud();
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
// 목표 HUD: 메인 1 · 지역 최대 2 · 세계 사건 1 (클릭 → 추적/지도)
function currentObjectives() {
  if (G.dg) return dungeonObjective();
  const out = [], m = mainGoal();
  if (m) out.push(Object.assign({ tag: 'MAIN', cls: 'main' }, m));
  for (const r of regionalGoals()) out.push(Object.assign({ cls: r.tag === 'LOCAL' ? 'local' : 'region' }, r));
  const ev = topEvent(); if (ev) out.push({ tag: 'EVENT', cls: 'event', text: ev.text, x: ev.x, y: ev.y });
  return out;
}
function renderObjectives() {
  const list = currentObjectives(), P = pWorld(), box = $('objbox');
  G.objs = list;
  const tagName = { MAIN: 'MAIN STORY', LOCAL: 'LOCAL STORY', REGION: 'REGION', EVENT: 'WORLD EVENT', DUNGEON: 'DUNGEON' };
  const html = list.map((o, i) => {
    const tracked = S.track && o.x !== undefined && Math.abs(S.track.x - o.x) < 1 && Math.abs(S.track.y - o.y) < 1;
    const dd = o.x !== undefined ? Math.round(dist(P.x, P.y, o.x, o.y) / 10) + 'm' : '';
    return `<button class="obj ${o.cls}${tracked ? ' trk' : ''}" data-i="${i}"><span class="ot">[${tagName[o.tag]}]</span> ${esc(o.text)} <em>${dd}</em></button>`;
  }).join('');
  if (box._h !== html) { box._h = html; box.innerHTML = html; box.querySelectorAll('.obj').forEach(b => b.onclick = () => { const o = G.objs[+b.dataset.i]; if (!o || o.x === undefined) return; trackTarget(o.x, o.y, o.text, true); }); }
}
function trackTarget(x, y, label, openMapToo) {
  S.track = { x, y, label };
  notify(`추적: ${label}`, 'info');
  if (openMapToo) openMap(sectorAt(x, y));
}

// ---------- 미니맵 ----------
let mmT = 0;
function fogCanvas() {
  if (!G.fogCv) { G.fogCv = document.createElement('canvas'); G.fogCv.width = FOGN; G.fogCv.height = FOGN; }
  if (G.fogDirty) {
    const g = G.fogCv.getContext('2d'), img = g.createImageData(FOGN, FOGN);
    for (let i = 0; i < FOGN * FOGN; i++) { img.data[i * 4] = 8; img.data[i * 4 + 1] = 6; img.data[i * 4 + 2] = 10; img.data[i * 4 + 3] = G.fog[i] ? 0 : 235; }
    g.putImageData(img, 0, 0); G.fogDirty = false;
  }
  return G.fogCv;
}
const BIOME_MAPCOL = { volcano: '#4a2e22', snow: '#7a8894', forest: '#2e3c22', city: '#4a4a4e', abyss: '#2a1838' };
// 지도 지형층: 1px = 25 월드 단위로 한 번만 구워 둔다 (지형이 바뀔 때만 다시)
const MAPB = 50;
function mapBase() {
  if (G.mapBase) return G.mapBase;
  const n = WORLD / MAPB, cv = document.createElement('canvas'); cv.width = cv.height = n;
  const g = cv.getContext('2d'), sc = 1 / MAPB;
  SECTORS.forEach((m, i) => { const o = sectorOrigin(i); g.fillStyle = terrOf(i).col || BIOME_MAPCOL[m.biome]; g.fillRect(o.x * sc, o.y * sc, SECT * sc, SECT * sc); });
  for (const h of G.haz) { g.fillStyle = h.k === 'lava' ? 'rgba(255,100,30,0.7)' : h.k === 'ice' ? 'rgba(220,245,255,0.6)' : h.k === 'water' ? 'rgba(40,110,140,0.8)' : h.k === 'sand' ? 'rgba(230,200,140,0.5)' : h.k === 'acid' ? 'rgba(200,240,60,0.6)' : h.k === 'shard' ? 'rgba(160,200,255,0.5)' : h.k === 'field' ? 'rgba(110,230,220,0.4)' : 'rgba(150,200,60,0.5)'; g.beginPath(); g.arc(h.x * sc, h.y * sc, Math.max(1.2, h.r * sc), 0, TAU); g.fill(); }
  for (const c of OBST.circles) { if (c.off) continue; g.fillStyle = c.kind === 'chasm' ? '#0a0410' : c.kind === 'tree' ? 'rgba(20,30,10,0.8)' : 'rgba(15,12,10,0.75)'; g.beginPath(); g.arc(c.x * sc, c.y * sc, Math.max(1, c.r * sc), 0, TAU); g.fill(); }
  g.fillStyle = 'rgba(20,20,22,0.85)'; for (const r of OBST.rects) g.fillRect((r.x - r.w / 2) * sc, (r.y - r.h / 2) * sc, r.w * sc, r.h * sc);
  drawLinksOnMap(g, sc);
  if (typeof drawBuildingsOnMap === 'function') drawBuildingsOnMap(g, sc);
  return (G.mapBase = cv);
}
// win: { x0, y0, s } 보여줄 월드 영역(정사각형). 없으면 세계 전체
function drawWorldMapTo(g, W, opt) {
  const win = (opt && opt.win) || { x0: 0, y0: 0, s: WORLD };
  const sc = W / win.s;
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, W);
  g.imageSmoothingEnabled = true;
  g.drawImage(mapBase(), win.x0 / MAPB, win.y0 / MAPB, win.s / MAPB, win.s / MAPB, 0, 0, W, W);
  g.save(); g.translate(-win.x0 * sc, -win.y0 * sc);
  S.sectors.forEach((s, i) => { const o = sectorOrigin(i); g.fillStyle = s.owner === 'player' ? 'rgba(70,150,230,0.25)' : s.owner === 'enemy' ? `rgba(200,30,20,${0.05 + s.threat / 600})` : 'rgba(220,180,80,0.12)'; g.fillRect(o.x * sc, o.y * sc, SECT * sc, SECT * sc); });
  g.drawImage(fogCanvas(), 0, 0, WORLD * sc, WORLD * sc);
  g.strokeStyle = 'rgba(0,0,0,0.5)'; g.lineWidth = 1; for (let i = 1; i < GW; i++) { g.beginPath(); g.moveTo(i * SECT * sc, 0); g.lineTo(i * SECT * sc, WORLD * sc); g.moveTo(0, i * SECT * sc); g.lineTo(WORLD * sc, i * SECT * sc); g.stroke(); }
  // 이전 세계(중앙 5×5) 경계
  g.strokeStyle = 'rgba(255,211,106,0.35)'; g.setLineDash([4, 4]); g.strokeRect(CORE_OX * sc, CORE_OX * sc, CORE_N * SECT * sc, CORE_N * SECT * sc); g.setLineDash([]);
  const big = W > 400, R = big ? 1.6 : 1;
  if (big && sc * SECT > 70) { g.textAlign = 'center'; g.font = `${Math.min(13, sc * SECT / 9) | 0}px "Noto Sans KR",sans-serif`; SECTORS.forEach((m, i) => { if (!S.sectors[i].seen) return; const c = sectorCenter(i); g.fillStyle = 'rgba(255,240,210,0.55)'; g.fillText(m.name, c.x * sc, (c.y + SECT * 0.42) * sc); }); }
  const vis = (x, y) => !fogged(x, y);
  S.sectors.forEach((s, i) => {
    for (const n of s.nests) if (n.alive && vis(n.x, n.y)) { g.fillStyle = '#ff3a2a'; g.beginPath(); g.arc(n.x * sc, n.y * sc, 3.5 * R, 0, TAU); g.fill(); g.strokeStyle = '#200'; g.stroke(); }
    if (S.bases) for (const b of S.bases) if (b.sec === i && vis(b.x, b.y)) { g.fillStyle = b.state === 'active' ? '#7fd8ff' : '#666'; g.fillRect(b.x * sc - 3 * R, b.y * sc - 3 * R, 6 * R, 6 * R); g.strokeStyle = '#000'; g.strokeRect(b.x * sc - 3 * R, b.y * sc - 3 * R, 6 * R, 6 * R); }
    if (s.outpost && vis(s.outpost.x, s.outpost.y)) { g.fillStyle = s.outpost.state === 'active' ? '#7fd8ff' : '#666'; g.fillRect(s.outpost.x * sc - 4 * R, s.outpost.y * sc - 4 * R, 8 * R, 8 * R); g.strokeStyle = '#000'; g.strokeRect(s.outpost.x * sc - 4 * R, s.outpost.y * sc - 4 * R, 8 * R, 8 * R); }
    else if (s.owner === 'neutral' && vis(s.site.x, s.site.y)) { g.strokeStyle = '#ffd36a'; g.strokeRect(s.site.x * sc - 3 * R, s.site.y * sc - 3 * R, 6 * R, 6 * R); }
    if (s.survivor && s.survivor.state === 'waiting' && vis(s.survivor.x, s.survivor.y)) { g.fillStyle = (G.t * 2 | 0) % 2 ? '#7cff9a' : '#2a6'; g.beginPath(); g.arc(s.survivor.x * sc, s.survivor.y * sc, 2.5 * R, 0, TAU); g.fill(); }
    for (const c of s.caches) if (!c.done && vis(c.x, c.y)) { g.fillStyle = '#c8913a'; g.fillRect(c.x * sc - 1.5 * R, c.y * sc - 1.5 * R, 3 * R, 3 * R); }
  });
  g.textAlign = 'center'; g.font = `bold ${big ? 13 : 10}px "Noto Sans KR",sans-serif`;
  for (const p of G.poi) {
    if (p.k === 'relay' && (S.sectors[p.sec].seen || S.story.ch >= 1)) { const st = S.story.relays[p.id].st; g.fillStyle = st === 'done' ? '#7fe0ff' : '#ffd36a'; g.beginPath(); g.moveTo(p.x * sc, p.y * sc - 6 * R); g.lineTo(p.x * sc + 5 * R, p.y * sc + 4 * R); g.lineTo(p.x * sc - 5 * R, p.y * sc + 4 * R); g.closePath(); g.fill(); g.strokeStyle = '#000'; g.stroke(); if (big) { g.fillStyle = '#fff'; g.fillText(RELAYS[p.id].name, p.x * sc, p.y * sc + 20); } }
    if (p.k === 'landmark' && S.landmarksSeen[p.sec] && big) { g.fillStyle = '#e8dcc0'; g.fillText('◆ ' + (LANDMARK_NAME[p.id] || ''), p.x * sc, p.y * sc - 6); }
    if (p.k === 'tunnel' && S.tunnels[p.id]) { g.fillStyle = '#b08aff'; g.fillRect(p.x * sc - 3 * R, p.y * sc - 3 * R, 6 * R, 6 * R); }
    if (p.k === 'record' && !S.story.got[p.id] && vis(p.x, p.y)) { g.fillStyle = '#9fe6ff'; g.beginPath(); g.arc(p.x * sc, p.y * sc, 2.5 * R, 0, TAU); g.fill(); }
    if (p.k === 'scanner' && S.story.ch === 0 && S.story.step === 'scanner') { g.fillStyle = '#ffd36a'; g.beginPath(); g.arc(p.x * sc, p.y * sc, 4 * R, 0, TAU); g.fill(); }
  }
  for (const p of G.poi) if (p.k === 'dungeon' && S.dungeon.found[p.id]) { const dd = DG[p.id]; g.fillStyle = '#120c08'; g.beginPath(); g.arc(p.x * sc, p.y * sc, 4.5 * R, 0, TAU); g.fill(); g.strokeStyle = dd.trim; g.lineWidth = 2; g.stroke(); g.lineWidth = 1; if (big) { g.fillStyle = dd.trim; g.fillText(dd.name + (S.dungeon.clear[p.id] ? ' ✓' : ''), p.x * sc, p.y * sc - 9); } }
  if (S.merchant.state === 'here') { const M = S.merchant; g.fillStyle = '#e0b070'; g.beginPath(); g.moveTo(M.x * sc, M.y * sc - 5 * R); g.lineTo(M.x * sc + 5 * R, M.y * sc); g.lineTo(M.x * sc, M.y * sc + 5 * R); g.lineTo(M.x * sc - 5 * R, M.y * sc); g.closePath(); g.fill(); g.strokeStyle = '#000'; g.stroke(); if (big) { g.fillStyle = '#e0b070'; g.fillText('떠돌이 상단', M.x * sc, M.y * sc - 9); } }
  drawRailsOnMapLive(g, sc, R, big, vis);
  drawWorldEventsOnMap(g, sc, R, big, vis);
  if (S.story.ch >= 2 || S.story.flags.leap) { g.fillStyle = S.story.coreHp > 0 ? '#ff5a7a' : '#666'; g.beginPath(); g.arc(CORE_C.x * sc, CORE_C.y * sc, 6 * R, 0, TAU); g.fill(); g.strokeStyle = '#000'; g.stroke(); }
  if (!S.boss.dead && S.sectors[LAIR_SECTOR].seen) { const c2 = sectorCenter(LAIR_SECTOR); g.fillStyle = '#ff7a2a'; g.fillText('☠', c2.x * sc, c2.y * sc + 4); }
  if (!big) { g.fillStyle = 'rgba(255,90,60,0.8)'; for (const e of G.enemies) if (!e.still && e.type !== 'boss' && !fogged(e.x, e.y)) g.fillRect(e.x * sc - 0.5, e.y * sc - 0.5, 1.2, 1.2); }
  const f = S.fortress; g.fillStyle = '#ffd36a'; g.fillRect(f.x * sc - 5 * R, f.y * sc - 4 * R, 10 * R, 8 * R); g.strokeStyle = '#000'; g.strokeRect(f.x * sc - 5 * R, f.y * sc - 4 * R, 10 * R, 8 * R);
  if (f.route.length) { g.strokeStyle = '#ffd36a'; g.setLineDash([3, 3]); g.beginPath(); g.moveTo(f.x * sc, f.y * sc); for (const p of f.route) g.lineTo(p.x * sc, p.y * sc); g.stroke(); g.setLineDash([]); }
  for (const r of S.colony.residents) if (r._x !== undefined && r.state !== 'expedition') { g.fillStyle = JOBS[r.job].col; g.fillRect(r._x * sc - 1, r._y * sc - 1, 2, 2); }
  if (G.raid) { const r = G.raid, x = r.tg.obj.x + Math.cos(r.ang) * 900, y = r.tg.obj.y + Math.sin(r.ang) * 900; g.fillStyle = (G.t * 4 | 0) % 2 ? '#ff3a2a' : '#fff'; g.beginPath(); g.arc(x * sc, y * sc, 4 * R, 0, TAU); g.fill(); }
  // 추적 경로
  const P = S.player, tr = S.track || mainGoal();
  if (tr && tr.x !== undefined) {
    const route = routeBetween(P.x, P.y, tr.x, tr.y);
    g.strokeStyle = '#9fe6ff'; g.lineWidth = big ? 2.5 : 1.5; g.setLineDash([5, 4]); g.beginPath(); g.moveTo(P.x * sc, P.y * sc);
    for (const p of route || [tr]) g.lineTo(p.x * sc, p.y * sc); g.stroke(); g.setLineDash([]);
    g.strokeStyle = '#9fe6ff'; g.beginPath(); g.arc(tr.x * sc, tr.y * sc, 6 * R, 0, TAU); g.stroke();
  }
  g.fillStyle = '#fff'; g.beginPath(); g.arc(P.x * sc, P.y * sc, 3 * R, 0, TAU); g.fill(); g.strokeStyle = '#000'; g.stroke();
  if (!big) { const v = viewRect(); g.strokeStyle = 'rgba(255,255,255,0.5)'; g.strokeRect(v.x0 * sc, v.y0 * sc, (v.x1 - v.x0) * sc, (v.y1 - v.y0) * sc); }
  if (opt && opt.sel !== undefined) { const o = sectorOrigin(opt.sel); g.strokeStyle = '#ffd36a'; g.lineWidth = 3; g.strokeRect(o.x * sc + 1.5, o.y * sc + 1.5, SECT * sc - 3, SECT * sc - 3); }
  g.restore();
}
// 미니맵: 플레이어 주변 7000×7000 영역
const MINI_WIN = 7000;
function drawMinimap(dt) {
  mmT -= dt; if (mmT > 0) return; mmT = 0.25;
  const c = $('minimap'); if (G.dg) return drawDungeonMap(c.getContext('2d'), c.width); if (G.ib) return drawInteriorMap(c.getContext('2d'), c.width);
  const P = S.player, s = MINI_WIN;
  drawWorldMapTo(c.getContext('2d'), c.width, { win: { x0: clamp(P.x - s / 2, 0, WORLD - s), y0: clamp(P.y - s / 2, 0, WORLD - s), s } });
}
// 큰 지도: 확대(휠) · 끌어서 이동 · 클릭으로 영토 선택
const MAP_ZOOMS = [WORLD, 30000, 18000, 10000, 6000];
function mapWin() {
  const s = MAP_ZOOMS[G.mapZ ?? 1];
  G.mapCx = clamp(G.mapCx ?? S.player.x, s / 2, WORLD - s / 2); G.mapCy = clamp(G.mapCy ?? S.player.y, s / 2, WORLD - s / 2);
  return { x0: G.mapCx - s / 2, y0: G.mapCy - s / 2, s };
}

// ---------- 레벨업 ----------
function evoReady(w) { return w.lv >= WEAPON_EVO_LV && !w.evo && hasStruct(WEAPONS[w.id].evo.need); }
const BP_POOL = ['tesla', 'mortar', 'frost', 'wallR', 'wallE'];
function levelOptions() {
  const P = S.player, pool = [];
  // 레벨업은 전투 성장만: 장착한 무기 계열의 숙련도 · 진화 · 패시브 · 특성 (신규 무기·설계도는 전리품/제작으로)
  const eqIds = S.inv ? [...new Set(equippedIds())] : P.weapons.map(w => w.id);
  for (const id of eqIds) {
    const w = mastery(id);
    if (WEAPONS[id].evo && evoReady(w)) pool.push({ kind: 'evo', id, w: 100 });
    if (w.lv < WEAPON_MAX) pool.push({ kind: 'wup', id, w: 6 });
  }
  for (const k in PASSIVES) if ((P.passives[k] || 0) < PASSIVES[k].max) pool.push({ kind: 'pas', id: k, w: k === 'eng' || k === 'cmd' ? 3.5 : 2.6 });
  for (const k in TRAITS) if (!P.traits[k] && P.lv >= 4) pool.push({ kind: 'trait', id: k, w: 0.8 });
  const out = [];
  while (out.length < 3 && pool.length) { const ws = {}; pool.forEach((o, i) => ws[i] = o.w); const i = +wpick(ws); out.push(pool[i]); pool.splice(i, 1); }
  if (out.length < 3) out.push({ kind: 'heal' });
  if (out.length < 3) out.push({ kind: 'scrap' });
  return out;
}
function optionCard(o) {
  const P = S.player;
  switch (o.kind) {
    case 'wup': { const w = P.weapons.find(x => x.id === o.id), d = WEAPONS[o.id]; let hint = '';
      if (d.evo && !w.evo && w.lv + 1 >= WEAPON_EVO_LV - 1) hint = `<div class="hint">진화 조건: Lv${WEAPON_EVO_LV} + ${d.evo.needText}</div>`;
      return { tag: '무기 강화', cls: 'weapon', icon: d.icon, title: `${d.name} Lv${w.lv + 1}`, body: d.lvDesc(w.lv + 1) + hint }; }
    case 'wnew': { const d = WEAPONS[o.id]; return { tag: '신규 무기', cls: 'weapon', icon: d.icon, title: d.name, body: `${d.desc}<div class="hint">${ELEM[d.elem].name} 속성 · 진화: ${d.evo.name}</div>` }; }
    case 'evo': { const d = WEAPONS[o.id]; return { tag: '무기 진화', cls: 'evo', icon: d.icon, title: d.evo.name, body: d.evo.desc }; }
    case 'pas': { const d = PASSIVES[o.id]; return { tag: d.tag || '패시브', cls: 'passive', title: `${d.name} ${(P.passives[o.id] || 0) + 1}/${d.max}`, body: d.desc }; }
    case 'bp': { const d = STRUCTS[o.id]; return { tag: '시설 설계도', cls: 'bp', icon: o.id, title: d.name, body: d.desc + `<div class="hint">${d.role} · 비용 ${d.cost} · 설계도 아이템 — 본진에서 등록</div>` }; }
    case 'trait': { const d = TRAITS[o.id]; return { tag: '희귀 특성', cls: 'rare', title: d.name, body: d.desc }; }
    case 'heal': return { tag: '보급', cls: 'passive', title: '긴급 회복', body: '체력을 모두 회복한다.' };
    case 'scrap': return { tag: '보급', cls: 'passive', title: '고철 보급', body: '고철 +60' };
  }
}
function openLevelUp() {
  G.levelOpen = true; G.levelOpts = levelOptions();
  G.timeScale = 0.08;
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
    case 'wup': mastery(o.id).lv++; break;
    case 'wnew': P.weapons.push({ id: o.id, lv: 1, evo: false }); break;
    case 'evo': { const w = mastery(o.id); w.evo = true; logEvent(`무기 진화: ${WEAPONS[o.id].evo.name}!`, 'good'); break; }
    case 'pas': P.passives[o.id] = (P.passives[o.id] || 0) + 1; if (o.id === 'armor') P.hp += 20; break;
    case 'bp': if (S.inv && bagAdd(newItem('bp', 'struct:' + o.id, 2, { raw: false, src: '현장 분석' }))) notify(`설계도 「${STRUCTS[o.id].name}」 확보 — 본진(요새 근처)이나 연구소에서 [Tab] 인벤토리로 등록하면 건설 목록에 추가된다.`, 'good'); else { S.unlocks[o.id] = true; logEvent(`설계도 해금: ${STRUCTS[o.id].name}`, 'good'); } break;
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
function lockedWhy(k) {
  const d = STRUCTS[k];
  if (d.boss) return '파쇄자 처치 보상';
  for (const r in RELAYS) if (RELAYS[r].unlock.includes(k)) return `${RELAYS[r].name} 복구 보상`;
  if (k === 'wallR' || k === 'wallE') return '설계도(폐허·던전·보스) 등록 또는 지역 이야기 「마지막 실험」';
  if (STRUCTS[k].adv) return '설계도 아이템을 본진에서 등록 (보스·던전·정예·폐허)';
  if (CRAFT_ORDER.includes(k)) return '첫 정착지 완성 후 해금 또는 설계도 등록';
  if (STRUCTS[k].cat === 'prod') return '해린 구조 후 (1장) 해금';
  return '설계도 아이템을 본진에서 등록 (폐허 탐색·정예·던전·보스)';
}
function selectBuild(k) {
  if (G.dg) { notify('던전 안에서는 건설할 수 없다.', 'warn'); G.build = null; return; }
  if (!S.unlocks[k]) { notify('이 칸의 설계도가 아직 없다 — 폐허·던전·정예·보스에게서 설계도를 찾아 본진(요새 근처)이나 연구소에서 등록하라.', 'warn'); return; }
  if (S.story.ch === 0 && S.story.step === 'power') { notify('요새 동력이 없다 — 먼저 동력실을 복구하라.', 'warn'); return; }
  closePanel();
  G.build = G.build && G.build.k === k ? null : { k };
}
function cycleWall() {
  if (G.dg) return selectBuild('wall');
  const avail = WALL_ORDER.filter(k => S.unlocks[k] && k !== 'gate'); // 게이트는 별도 칸 [U]
  if (G.build && STRUCTS[G.build.k].cat === 'wall' && G.build.k !== 'gate') { const i = avail.indexOf(G.build.k); G.wallType = avail[(i + 1) % avail.length]; }
  else G.wallType = avail.includes(G.wallType) ? G.wallType : avail[0];
  selectBuild(G.wallType); if (!G.build) G.build = { k: G.wallType };
  refreshWallSlot();
}
function slotAt(x, y) {
  const f = S.fortress, n = fortSlotCount();
  for (let i = 0; i < n; i++) { const sl = FORT_SLOTS[i]; if (d2(x, y, f.x + sl.x, f.y + sl.y) < 30 * 30) return i; }
  return -1;
}
function friendlyAt(x, y) {
  const sec = S.sectors[sectorAt(x, y)];
  if (sec.owner === 'player') return true;
  if (d2(x, y, S.fortress.x, S.fortress.y) < 700 * 700) return true;
  return allBases().some(b => d2(x, y, b.x, b.y) < 600 * 600);
}
function areaClear(x, y, r) {
  for (let cy = cellX(y - r); cy <= cellX(y + r); cy++) for (let cx = cellX(x - r); cx <= cellX(x + r); cx++) if (NAVD[cy * NAVN + cx] && d2(cellC(cx), cellC(cy), x, y) < (r + 18) ** 2) return false;
  return true;
}
function buildCheck(k, x, y) {
  const d = STRUCTS[k], P = S.player;
  if (d.grid) return wallCheck(k, cellX(x), cellX(y), 0);
  const slot = d.slot ? slotAt(x, y) : -1;
  if (slot >= 0) {
    if (S.structs.some(s => s.home === 'f' && s.slot === slot)) return { ok: false, why: '이미 시설이 있는 장착 지점' };
    if (S.scrap < d.cost) return { ok: false, why: '고철 부족' };
    if (d.mat && !matOk(d.mat)) return { ok: false, why: '재료 부족 (' + matTxt(d.mat) + ')' };
    return { ok: true, slot, x: S.fortress.x + FORT_SLOTS[slot].x, y: S.fortress.y + FORT_SLOTS[slot].y };
  }
  if (d2(x, y, P.x, P.y) > 450 * 450) return { ok: false, why: '플레이어와 너무 멀다' };
  if (x < 40 || y < 40 || x > WORLD - 40 || y > WORLD - 40) return { ok: false, why: '범위 밖' };
  const temp = !friendlyAt(x, y);
  if (temp && d.cat === 'prod') return { ok: false, why: '생산 시설은 아군 영역(요새·거점 주변)에만' };
  if (temp && tempCount() >= TEMP_LIMIT) return { ok: false, why: `아군 영역 밖 — 임시 구조물 한도 ${TEMP_LIMIT}` };
  if (hazAt(x, y, 10)) return { ok: false, why: '위험 지대 위에는 지을 수 없다' };
  if (Math.abs(x - S.fortress.x) < FORT_HW + 20 && Math.abs(y - S.fortress.y) < FORT_HH + 20) return { ok: false, why: '요새와 겹친다' };
  if (!areaClear(x, y, d.r - 8)) return { ok: false, why: '지형·방벽·시설과 겹친다' };
  for (const s of G.sGrid.query(x, y, 80, G.tmp2)) if (s.home !== 'f' && !STRUCTS[s.type].grid && d2(x, y, s.x, s.y) < (STRUCTS[s.type].r + d.r - 2) ** 2) return { ok: false, why: '다른 시설과 겹친다' };
  for (const b of allBases()) if (d2(x, y, b.x, b.y) < 90 * 90) return { ok: false, why: '거점과 겹친다' };
  for (const s of S.sectors) { for (const n of s.nests) if (n.alive && d2(x, y, n.x, n.y) < 120 * 120) return { ok: false, why: '군락과 너무 가깝다' }; }
  if (S.scrap < d.cost) return { ok: false, why: '고철 부족' };
  if (d.mat && !matOk(d.mat)) return { ok: false, why: '재료 부족 (' + matTxt(d.mat) + ')' };
  return { ok: true, slot: -1, x, y, temp };
}
// 방벽 한 칸 검사 (extraCost: 같은 드래그에서 앞 칸들의 누적 비용)
function wallCheck(k, cx, cy, extraCost, extraN) {
  const d = STRUCTS[k], x = cellC(cx), y = cellC(cy), P = S.player;
  if (cx < 1 || cy < 1 || cx >= NAVN - 1 || cy >= NAVN - 1) return { ok: false, why: '범위 밖', x, y };
  if (d2(x, y, P.x, P.y) > 700 * 700) return { ok: false, why: '플레이어와 너무 멀다', x, y };
  const temp = !friendlyAt(x, y);
  if (temp) return { ok: false, why: '방벽은 아군 영역(요새·거점 주변)에만', x, y };
  const v = NAVD[cy * NAVN + cx];
  if (v === 1) return { ok: false, why: '지형에 막힘', x, y };
  if (v >= 2) return { ok: false, why: WALLMAP.has(cy * NAVN + cx) ? '이미 방벽이 있다' : '시설·요새와 겹친다', x, y };
  if (hazAt(x, y, 0)) return { ok: false, why: '위험 지대', x, y };
  if (!S.player._down && Math.abs(P.x - x) < 25 + 14 && Math.abs(P.y - y) < 25 + 14) return { ok: false, why: '플레이어 위치', x, y };
  for (const s of S.sectors) for (const n of s.nests) if (n.alive && d2(x, y, n.x, n.y) < 120 * 120) return { ok: false, why: '군락과 너무 가깝다', x, y };
  if (S.scrap < d.cost + (extraCost || 0)) return { ok: false, why: '고철 부족', x, y };
  if (d.mat) { const need = {}; for (const m in d.mat) need[m] = d.mat[m] * ((extraN || 0) + 1); if (!matOk(need)) return { ok: false, why: '재료 부족 (' + matTxt(d.mat) + ' ×개수)', x, y }; }
  return { ok: true, x, y, cx, cy };
}
// 드래그 경로(ㄱ자): 가로 → 세로
function wallLine(c0x, c0y, c1x, c1y) {
  const cells = [], sx = Math.sign(c1x - c0x), sy = Math.sign(c1y - c0y);
  for (let x = c0x; ; x += sx) { cells.push([x, c0y]); if (x === c1x) break; }
  if (sy) for (let y = c0y + sy; ; y += sy) { cells.push([c1x, y]); if (y === c1y) break; }
  return cells.slice(0, 40);
}
function wallPlan() {
  const b = G.build, w = screenToWorld(INPUT.mx, INPUT.my), cx = cellX(w.x), cy = cellX(w.y);
  const cells = b.drag ? wallLine(b.drag[0], b.drag[1], cx, cy) : [[cx, cy]];
  let cost = 0, n = 0;
  return cells.map(([x, y]) => { const r = wallCheck(b.k, x, y, cost, n); if (r.ok) { cost += STRUCTS[b.k].cost; n++; } return r; });
}
function placeWalls() {
  const plan = wallPlan(); let n = 0;
  for (const r of plan) { if (!r.ok) continue; S.scrap -= STRUCTS[G.build.k].cost; if (STRUCTS[G.build.k].mat) matPay(STRUCTS[G.build.k].mat); const s = addStruct(G.build.k, r.x, r.y, 'field', -1); s.hp = structMaxHp(s); n++; WALLMAP.set(r.cy * NAVN + r.cx, s); NAVD[r.cy * NAVN + r.cx] = 2; }
  G.navDirty = true;
  if (n) { SFX.play('build'); addFx('ring', plan[plan.length - 1].x, plan[plan.length - 1].y, 30, '#ffd36a'); }
  else { const bad = plan.find(r => !r.ok); if (bad) notifyOnce('bf' + bad.why, '설치 불가: ' + bad.why, 'warn'); }
  G.build.drag = null;
}
function tryPlace(wx, wy) {
  const k = G.build.k, r = buildCheck(k, wx, wy);
  if (!r.ok) { notifyOnce('bf' + r.why, '설치 불가: ' + r.why, 'warn'); return; }
  S.scrap -= STRUCTS[k].cost; if (STRUCTS[k].mat) matPay(STRUCTS[k].mat);
  const s = addStruct(k, r.x, r.y, r.slot >= 0 ? 'f' : 'field', r.slot);
  s.hp = structMaxHp(s);
  if (r.temp) { s.temp = true; s.tempT = TEMP_LIFE; notify(`임시 구조물 설치 — 아군 영역 밖이라 ${TEMP_LIFE}초 후 해체된다.`, 'info'); }
  addFx('ring', r.x, r.y, 40, '#ffd36a'); SFX.play('build');
  G.pwT = 0;
  if (!INPUT.keys.ShiftLeft && !INPUT.keys.ShiftRight) G.build = null;
}

// ---------- 패널 공통 ----------
function openPanel(kind, data) { G.panel = { kind, data }; G.build = null; G.recycleArm = null; renderPanel(); $('panel').classList.add('show'); }
function closePanel() { G.panel = null; $('panel').classList.remove('show'); }
function renderPanel() {
  const p = G.panel; if (!p) return;
  const body = $('pbody');
  if (p.kind === 'struct') { if (!S.structs.includes(p.data)) return closePanel(); body.innerHTML = structPanelHtml(p.data); }
  else if (p.kind === 'fort') body.innerHTML = fortPanelHtml();
  else if (p.kind === 'beacon') { const bc = beaconById(p.data); if (!bc) return closePanel(); body.innerHTML = beaconPanelHtml(bc); }
  else if (p.kind === 'base') { const b = baseById(p.data); if (!b || b.state !== 'active') return closePanel(); body.innerHTML = basePanelHtml(b); }
  else if (p.kind === 'outpost') { if (!S.sectors[p.data].outpost || S.sectors[p.data].outpost.state !== 'active') return closePanel(); body.innerHTML = outpostPanelHtml(p.data); }
  body.querySelectorAll('[data-act]').forEach(b => b.onclick = () => { panelAct(b.dataset.act, b.dataset.v); });
}
function invested(s) { if (s.free) return 0; const c = STRUCTS[s.type].cost; let t = c; for (let l = 1; l < s.lv; l++) t += Math.round(c * UPG_COST[l]); return t; }
function repairCost(s) { const c = STRUCTS[s.type].cost; return s.wreck ? Math.ceil(c * 0.6) : Math.ceil(c * 0.5 * (1 - s.hp / structMaxHp(s))); }
function structPanelHtml(s) {
  const d = STRUCTS[s.type], mh = structMaxHp(s);
  const mod = s.mod ? d.mods.find(m => m.id === s.mod) : null;
  const pw = s._pw;
  let h = `<h3>${d.name} <small>Lv${s.lv}${mod ? ' · ' + mod.name : ''}${s.temp ? ' · 임시 ' + Math.ceil(s.tempT) + 's' : ''}</small></h3>
  <p class="dsc"><b>${d.role}</b> — ${d.desc}</p>
  <div class="row"><span>체력</span><b>${s.wreck ? '파괴됨' : Math.ceil(s.hp) + ' / ' + Math.ceil(mh)}${d.armor ? ' · 장갑 ' + d.armor * 100 + '%' : ''}</b></div>
  <div class="row"><span>위치</span><b>${s.home === 'f' ? '요새 ' + FORT_SLOTS[s.slot].name : s.temp ? '임시 구조물' : '야전 시설'}</b></div>
  ${d.range ? `<div class="row"><span>사거리</span><b>${d.range}</b></div>` : ''}
  ${d.energy ? `<div class="row"><span>동력 (소모 ${d.energy})</span><b>${pw ? (pw === 2 ? '강화 동력' : '공급 중' + (s._oc ? ' · 과충전' : '')) : '없음 — 발전기 범위 밖 또는 용량 초과'}</b></div>` : ''}
  ${s.type === 'gen' ? `<div class="row"><span>동력 사용</span><b>${s._load || 0} / ${(s.mod === 'amp' ? 10 : STRUCTS.gen.cap) + (s.lv - 1) * 2}</b></div>` : ''}
  ${s.type === 'shield' ? `<div class="row"><span>방어막</span><b>${Math.round(s._sp || 0)} / ${Math.round(s._cap || 0)}</b></div>` : ''}
  ${d.cat === 'prod' ? prodRowsHtml(s) : ''}
  <div class="acts">`;
  const rc = repairCost(s);
  if (s.wreck || s.hp < mh - 1) h += `<button data-act="repair" ${S.scrap < rc ? 'disabled' : ''}>${s.wreck ? '복구' : '수리'} <i>${rc}</i></button>`;
  if (!s.wreck && s.lv < 3) {
    const uc = Math.round(d.cost * UPG_COST[s.lv]), um = upgMats(s, s.lv + 1), ok = S.scrap >= uc && matOk(um), mt = Object.keys(um).length ? ' + ' + matTxt(um) : '';
    if (s.lv === 1) d.mods.forEach(m => { h += `<button data-act="mod" data-v="${m.id}" ${ok ? '' : 'disabled'} class="up">Lv2 · ${m.name} <i>${uc}${mt}</i><em>${m.desc}</em></button>`; });
    else h += `<button data-act="up" ${ok ? '' : 'disabled'} class="up">Lv3 강화 <i>${uc}${mt}</i><em>모든 성능 향상 · 포탑 모듈 슬롯 1칸 개방</em></button>`;
  } else if (!s.wreck) h += `<button disabled class="up">최대 강화 <i>Lv3</i></button>`;
  if (CRAFT_ORDER.includes(s.type) && !s.wreck) h += `<button data-act="craft" class="up">제작 화면 열기 <i>[F]</i></button>`;
  h += `</div>`;
  // 포탑 모듈 (Lv3 공격·방어·지원 시설)
  if (!s.wreck && d.cat !== 'wall' && d.cat !== 'prod') {
    if (s.lv < 3) h += `<p class="dsc">포탑 모듈: Lv3에서 1칸 개방 (부품 조립 공장에서 조립 · 던전/보스 전리품).</p>`;
    else {
      const have = [...S.inv.bag, ...(inSafeZone() ? S.inv.stash : [])].filter(it => it.k === 'tmod');
      h += `<h4>포탑 모듈 ${s.tm ? '— ' + TMODS[s.tm].name : '(비어 있음)'}</h4><div class="acts">`;
      if (s.tm) h += `<button data-act="untm">${TMODS[s.tm].name} 빼기 <i>보관함으로</i><em>${TMODS[s.tm].desc}</em></button>`;
      have.filter((m, i, a) => a.findIndex(x => x.b === m.b) === i).forEach(m => { h += `<button data-act="tm" data-v="${m.uid}" class="up">${TMODS[m.b].name} 장착 <i>모듈</i><em>${TMODS[m.b].desc}</em></button>`; });
      if (!s.tm && !have.length) h += `<p class="dsc">가진 포탑 모듈이 없다.</p>`;
      h += '</div>';
    }
  }
  h += tcmdPanelHtml(s);
  // 회수: 강화 버튼과 멀리 떨어진 별도 영역 + 두 번 눌러야 실행
  const armed = G.recycleArm === s.id && G.t - G.recycleT < 3;
  h += `<div class="danger-zone"><button data-act="recycle" class="danger${armed ? ' armed' : ''}">${armed ? '정말 회수할까요? 한 번 더 클릭' : '시설 회수 (해체)'} <i>+${Math.floor(invested(s) * (s.wreck ? 0.25 : 0.6))}</i></button></div>`;
  return h;
}
function prodRowsHtml(s) {
  let st = s.wreck ? '파괴됨' : s.off ? '정지 (수동)' : !s._pw ? '동력 없음 — 발전기 범위 안에 지어라' : s._work ? '가동 중' : '대기';
  if (s.type === 'refinery' && !s.off && s._pw && S.scrap < 60 + (s.mod === 'eff' ? 3 : 5)) st = '고철 예비량(60) 부족 — 대기';
  let out = '';
  if (s.type === 'refinery') out = `합금 1 / ${(12 / ((s.mod === 'bulk' ? 1.6 : 1) * (RS('refine2') ? 1.5 : 1) * (1 + 0.25 * (s.lv - 1)))).toFixed(1)}초 (고철 ${s.mod === 'eff' ? 3 : 5})`;
  if (s.type === 'extractor') out = `결정 ${(bioMul(s) * (s.mod === 'deep' ? 1.5 : s.mod === 'sonar' ? 1.15 : 1) * (RS('harvest') ? 1.5 : 1)).toFixed(2)} / ${(20 / (1 + 0.25 * (s.lv - 1))).toFixed(1)}초 · 지형 ×${bioMul(s)}`;
  if (s.type === 'vat') out = `처치 시 채취 · 범위 ${Math.round(STRUCTS.vat.range * (s.mod === 'wide' ? 1.5 : 1) * (1 + 0.15 * (s.lv - 1)))}${s.mod === 'cult' ? ' · 30초마다 배양 1' : ''}`;
  if (s.type === 'lab') out = `연구 속도 기여 ${((1 + 0.3 * (s.lv - 1)) * (s.mod === 'focus' ? 1.4 : 1)).toFixed(2)}/초 · 전체 ${researchRate().toFixed(2)}/초`;
  let h = `<div class="row"><span>상태</span><b>${st}</b></div><div class="row"><span>생산</span><b>${out}</b></div>`;
  h += `<div class="acts"><button data-act="ptoggle">${s.off ? '가동 재개' : '가동 정지'} <i>${s.off ? '▶' : 'Ⅱ'}</i><em>정지하면 동력을 쓰지 않는다</em></button>${s.type === 'lab' ? '<button data-act="research" class="up">연구 화면 열기 (T)</button>' : ''}</div>`;
  return h;
}
function fortPanelHtml() {
  const f = S.fortress, mh = fortMaxHp(), st = S.story;
  const wrecked = S.structs.filter(s => s.home === 'f' && s.wreck);
  const wc = wrecked.reduce((a, s) => a + repairCost(s), 0);
  let h = `<h3>바스티온 제로</h3>`;
  if (st.ch === 0 && st.step === 'arm') h += `<div class="acts"><button data-act="arm" class="up">무장 시스템 가동 <i>필수</i><em>잠긴 요새 기관포를 깨운다</em></button></div>`;
  h += `<div class="row"><span>요새 체력</span><b>${Math.ceil(f.hp)} / ${mh}${f.shield > 1 ? ' · 보호막 ' + Math.round(f.shield) : ''}</b></div>
  <div class="row"><span>상태</span><b>${f.route.length ? '이동 중' : '정박 중'}</b></div>
  ${f.route.length ? '' : `<p class="dsc">${DOCK_BONUS}</p>`}
  <div class="row"><span>장착 지점</span><b>${S.structs.filter(s => s.home === 'f').length} / ${fortSlotCount()}</b></div>
  <div class="row"><span>주민 숙소</span><b>${homeCount('f')} / ${homeSlots('f')}</b></div>
  <div class="row"><span>강화 부품</span><b>${S.parts}</b></div>
  <div class="acts">
    <button data-act="frepair" ${f.hp >= mh || S.scrap < 60 ? 'disabled' : ''}>긴급 수리 +700 <i>60</i></button>
    <button data-act="fwreck" ${!wrecked.length || S.scrap < wc ? 'disabled' : ''}>장착 시설 일괄 복구 (${wrecked.length}) <i>${wc}</i></button>
    <button data-act="map">세계 지도 · 이동 명령</button>
    <button data-act="colony">주민 관리 (C)</button>
  </div>
  <h4>탄약 보급 (고철) <small>보유: ${AMMO_ORDER.map(a => AMMO[a].name + ' ' + S.inv.ammo[a]).join(' · ')}</small></h4><div class="acts">${AMMO_ORDER.map(a => `<button data-act="ammo" data-v="${a}" ${S.scrap < AMMO_BUY[a] ? 'disabled' : ''}>${AMMO[a].name} +${AMMO[a].pack} <i>${AMMO_BUY[a]}</i><em>${AMMO[a].desc}</em></button>`).join('')}</div>`;
  h += travelHtml({ kind: 'fort' });
  if (st.flags.leap) {
    const outs = allBases();
    h += `<h4>공명 도약 ${st.leapT > 0 ? '(재충전 ' + Math.ceil(st.leapT) + 's)' : ''}</h4><div class="acts">${outs.map(b => `<button data-act="leap" data-v="${b.id}" ${st.leapT > 0 || f.crippled > 0 ? 'disabled' : ''}>요새 → ${esc(baseName(b))} <i>즉시</i></button>`).join('') || '<p class="dsc">가동 중인 거점이 없다.</p>'}</div>`;
  }
  h += `<h4>요새 개조</h4><div class="acts">`;
  for (const k in FORT_UPGRADES) {
    const u = FORT_UPGRADES[k], lv = f.up[k] || 0;
    if (u.need === 'harin' && !st.flags.harin) { h += `<button disabled class="up">${u.name} <i>잠김</i><em>기술자 해린 합류 후 해금</em></button>`; continue; }
    if (lv >= u.max) { h += `<button disabled class="up">${u.name} <i>완료</i><em>${u.desc}</em></button>`; continue; }
    const c = u.cost(lv), usePart = u.part && S.parts > 0;
    h += `<button data-act="fup" data-v="${k}" class="up" ${!usePart && S.scrap < c ? 'disabled' : ''}>${u.name} ${u.max > 1 ? `${lv + 1}/${u.max}` : ''} <i>${usePart ? '부품 1' : c}</i><em>${u.desc}</em></button>`;
  }
  return h + '</div>';
}
function nodeKey(n) { return n.kind === 'fort' ? 'f' : n.kind === 'base' ? 'b:' + n.id : String(n.i); }
function travelHtml(from) {
  const nodes = safeNodes(), src = from.kind === 'fort' ? nodes[0] : from.kind === 'base' ? nodes.find(n => n.kind === 'base' && n.id === from.id) : nodes.find(n => n.kind === 'outpost' && n.i === from.i);
  if (!src) return '';
  const others = nodes.filter(n => n !== src);
  if (!others.length) return '';
  const sb = nodeBlocked(src);
  return `<h4>빠른 이동 (연결된 안전 거점)</h4><div class="acts">${others.map((n, j) => {
    const con = nodesConnected(src, n), bl = nodeBlocked(n);
    const why = sb ? '출발지: ' + sb : !con ? '경로 끊김 — 아군 영토로 이어져 있지 않음' : bl || '';
    return `<button data-act="travel" data-v="${nodeKey(n)}" ${why ? 'disabled' : ''}>${esc(n.name)} <i>${why ? '불가' : '이동'}</i>${why ? `<em>${esc(why)}</em>` : ''}</button>`;
  }).join('')}</div>`;
}
function outpostPanelHtml(i) {
  const s = S.sectors[i], o = s.outpost, c = Math.ceil((OUTPOST_HP - o.hp) * 0.08);
  return `<h3>${SECTORS[i].name} 거점</h3>
  <div class="row"><span>체력</span><b>${Math.ceil(o.hp)} / ${OUTPOST_HP}</b></div>
  <div class="row"><span>생산</span><b>5초당 고철 ${(3 * (1 + 0.2 * S.stats.rescued) * G.ps.scrapMul * (S.story.faction === 'ember' ? 1.25 : 1)).toFixed(1)}</b></div>
  <div class="row"><span>지역 위협</span><b>${Math.round(s.threat)}</b></div>
  <div class="row"><span>주민</span><b>${homeCount(i)} / ${homeSlots(i)}</b></div>
  <p class="dsc">반경 600 안에 시설·방벽을 영구 설치할 수 있다. 근처에서 체력이 회복되고, 전투 불능 시 가까우면 이곳에서 복귀한다.</p>
  <div class="acts"><button data-act="orepair" data-v="${i}" ${o.hp >= OUTPOST_HP || S.scrap < c ? 'disabled' : ''}>거점 수리 <i>${c}</i></button><button data-act="colony">주민 관리 (C)</button></div>
  ${baseBeaconSectionHtml(o)}
  ${travelHtml({ kind: 'outpost', i })}`;
}
function panelAct(act, v) {
  const p = G.panel;
  if (beaconAct(act, v)) return;
  if (p && p.kind === 'struct' && tcmdAct(act, v)) { saveGame(true); renderPanel(); return; }
  if (act === 'repair') { const s = p.data, c = repairCost(s); if (S.scrap < c) return; S.scrap -= c; if (s.wreck && STRUCTS[s.type].cat === 'wall') G.navDirty = true; s.wreck = false; s.hp = structMaxHp(s); SFX.play('build'); }
  else if (act === 'mod' || act === 'up') {
    const s = p.data, d = STRUCTS[s.type], c = Math.round(d.cost * UPG_COST[s.lv]), um = upgMats(s, s.lv + 1); if (S.scrap < c || s.lv >= 3 || !matOk(um)) return;
    S.scrap -= c; matPay(um); if (act === 'mod') s.mod = v; s.lv++; s.hp = structMaxHp(s); SFX.play('build'); addFx('ring', s.x, s.y, 50, '#ffd36a'); G.pwT = 0;
  }
  else if (act === 'recycle') {
    const s = p.data;
    if (G.recycleArm !== s.id || G.t - G.recycleT > 3) { G.recycleArm = s.id; G.recycleT = G.t; renderPanel(); return; }
    S.scrap += Math.floor(invested(s) * (s.wreck ? 0.25 : 0.6)); S.structs.splice(S.structs.indexOf(s), 1); G.navDirty = true; G.recycleArm = null; closePanel(); saveGame(true); return;
  }
  else if (act === 'craft') { openCraft(p.data); return; }
  else if (act === 'tm') { installTmod(p.data, +v); return; }
  else if (act === 'untm') { removeTmod(p.data); return; }
  else if (act === 'ammo') { buyAmmo(v); return; }
  else if (act === 'ptoggle') { const s = p.data; s.off = !s.off; notify(`${STRUCTS[s.type].name} ${s.off ? '정지' : '가동'}`, 'info'); }
  else if (act === 'research') { closePanel(); openResearch(); return; }
  else if (act === 'arm') { for (const s of S.structs) if (s.home === 'f') s.offline = false; S.story.flags.arm = true; SFX.play('level'); closePanel(); advancePrologue('clear'); return; }
  else if (act === 'frepair') { if (S.scrap < 60) return; S.scrap -= 60; S.fortress.hp = Math.min(fortMaxHp(), S.fortress.hp + 700); SFX.play('build'); }
  else if (act === 'fwreck') { for (const s of S.structs) if (s.home === 'f' && s.wreck) { const c = repairCost(s); if (S.scrap >= c) { S.scrap -= c; s.wreck = false; s.hp = structMaxHp(s); } } SFX.play('build'); }
  else if (act === 'fup') {
    const u = FORT_UPGRADES[v], f = S.fortress, lv = f.up[v] || 0; if (lv >= u.max) return;
    if (u.need === 'harin' && !S.story.flags.harin) return;
    if (u.part && S.parts > 0) S.parts--; else { const c = u.cost(lv); if (S.scrap < c) return; S.scrap -= c; }
    f.up[v] = lv + 1;
    if (v === 'armor') f.hp += 800;
    buildFortressSprite(f.up); refreshStats(); SFX.play('build'); G.pwT = 0;
    logEvent(`요새 개조: ${u.name}${u.max > 1 ? ' ' + (lv + 1) : ''}`, 'good');
  }
  else if (act === 'leap') {
    const st = S.story, o = baseById(v); if (st.leapT > 0 || !o || o.state !== 'active') return;
    const f = S.fortress; f.route = []; f.tx = f.ty = null;
    let best = null; for (const [dx, dy] of [[320, 0], [-320, 0], [0, 300], [0, -300], [340, 240], [-340, 240]]) { const x = o.x + dx, y = o.y + dy; let ok = true; for (let yy = y - FORT_HH; yy <= y + FORT_HH && ok; yy += 40) for (let xx = x - FORT_HW; xx <= x + FORT_HW; xx += 40) if (NAVS[cellX(yy) * NAVN + cellX(xx)]) { ok = false; break; } if (ok) { best = { x, y }; break; } }
    if (!best) { notify('거점 주변에 요새를 내릴 공간이 없다.', 'warn'); return; }
    f.x = best.x; f.y = best.y; st.leapT = 180; G.navDirty = true;
    addFx('nova', f.x, f.y, 300, '#7fe0ff'); SFX.play('zap'); G.flash = 0.5;
    logEvent(`공명 도약: 요새가 ${baseName(o)}(으)로 이동했다.`, 'good');
  }
  else if (act === 'travel') {
    const n = safeNodes().find(x => nodeKey(x) === String(v));
    if (n) { closePanel(); travelTo(n); saveGame(true); return; }
  }
  else if (act === 'map') { closePanel(); openMap(); return; }
  else if (act === 'colony') { closePanel(); openColony(); return; }
  else if (act === 'brepair') { const o = baseById(v), c = o ? Math.ceil((OUTPOST_HP - o.hp) * 0.08) : 1e9; if (S.scrap < c) return; S.scrap -= c; o.hp = OUTPOST_HP; SFX.play('build'); }
  else if (act === 'orepair') { const o = S.sectors[+v].outpost, c = Math.ceil((OUTPOST_HP - o.hp) * 0.08); if (S.scrap < c) return; S.scrap -= c; o.hp = OUTPOST_HP; SFX.play('build'); }
  saveGame(true);
  renderPanel();
}

// ---------- 상호작용 ----------
function findInteract() {
  const P = S.player; if (P._down) return null;
  if (G.dg) return dungeonInteract();
  if (G.ib) return interiorInteract();
  let best = null, bd = 1e12;
  const cand = (x, y, r, label, act, hold) => { const dd = d2(x, y, P.x, P.y); if (dd < r * r && dd < bd) { bd = dd; best = { x, y, label, act, hold }; } };
  const f = S.fortress;
  if (Math.abs(P.x - f.x) < FORT_HW + 90 && Math.abs(P.y - f.y) < FORT_HH + 90) { best = { x: f.x, y: f.y, label: '[F] 요새 관리', act: () => openPanel('fort') }; bd = 90 * 90; }
  S.sectors.forEach((s, i) => {
    const o = s.outpost;
    if (o && o.state === 'active') cand(o.x, o.y, 140, '[F] 거점 관리 · 빠른 이동', () => openPanel('outpost', i));
    else if (!s.nests.some(n => n.alive) && i !== CORE_SECTOR && (S.story.ch > 0 || (S.story.step === 'core' && i === proBase()))) {
      const c = o ? OUTPOST_REBUILD : OUTPOST_COST;
      cand(s.site.x, s.site.y, 120, `[F] ${o ? '거점 재건' : '고정 거점 건설'} (고철 ${c})`, () => buildOutpost(i));
    }
    for (const c of s.caches) if (!c.done) cand(c.x, c.y, 80, '[F] 폐허 탐색 (유지)', () => startChannel(1.3, '폐허 탐색 중…', () => lootCache(c, i)), true);
    if (s.survivor && s.survivor.state === 'waiting') cand(s.survivor.x, s.survivor.y, 80, '[F] 생존자 구조 (유지)', () => startChannel(2, '생존자 구조 중…', () => rescue(s, i)), true);
  });
  if (S.bases) for (const b of S.bases) if (b.state === 'active') cand(b.x, b.y, 140, `[F] ${baseName(b)} 관리`, () => openPanel('base', b.id));
  storyInteracts(cand);
  tpoiInteracts(cand); terrWevInteracts(cand);
  dungeonWorldInteracts(cand);
  buildingWorldInteracts(cand);
  wevInteracts(cand);
  linkInteracts(cand);
  if (S.merchant.state === 'here') cand(S.merchant.x, S.merchant.y, 130, '[F] 떠돌이 상단과 거래', openShop);
  for (const b of S.lootBags || []) cand(b.x, b.y, 90, `[F] 전리품 가방 회수 (${b.items.length}개)`, () => startChannel(1, '전리품 회수 중…', () => recoverBag(b)), true);
  for (const s of G.sGrid.query(P.x, P.y, 60, G.tmp2)) cand(s.x, s.y, 55, `[F] ${STRUCTS[s.type].name} ${CRAFT_ORDER.includes(s.type) && !s.wreck ? '제작 · 관리' : '관리'}${s.wreck ? ' (파괴됨)' : ''}`, () => CRAFT_ORDER.includes(s.type) && !s.wreck ? openCraft(s) : openPanel('struct', s));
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
  const sc = randi(40, 90) * (c.hidden ? 2 : 1); S.scrap += sc * G.ps.scrapMul;
  let extra = '';
  const relics = Object.keys(RELICS).filter(r => !S.relics.includes(r));
  if (relics.length && Math.random() < (c.hidden ? 0.45 : 0.2)) { const r = pick(relics); S.relics.push(r); refreshStats(); extra = `, 유물 「${RELICS[r].name}」`; }
  else { for (let k = 0; k < 6; k++) dropPickup('xp', c.x + rand(-30, 30), c.y + rand(-30, 30), 4); }
  // 폐허의 물건: 장비·설계도·소모품이 바닥에 떨어진다 (주워서 안전 지대로 반출)
  const its = cacheItems(c, i); if (its.length) extra += `, 물건 ${its.length}점`;
  addFx('ring', c.x, c.y, 60, '#ffd36a'); SFX.play('level');
  logEvent(`${SECTORS[i].name} ${c.hidden ? '숨겨진 ' : ''}폐허 탐색: 고철 ${sc}${extra}`, 'good');
  S.sectors[i].threat = Math.min(100, S.sectors[i].threat + 3);
  saveGame(true);
}
function rescue(s, i) {
  s.survivor.state = 'rescued'; S.stats.rescued++;
  S.player.hp = G.ps.maxhp;
  if (s.survivor.story === 'harin') { addResident('harin', 'engineer', '해린'); if (S.story.ch === 0) proStart(); else startChapter1(); }
  else { const r = addResident(); radio('lumen', `${SECTORS[i].name}에서 ${r.name} 구조. ${homeName(r.home)}에 ${JOBS[r.job].name}(으)로 배치했습니다.`); }
  SFX.play('level'); saveGame(true);
}

// ---------- 세계 지도 ----------
function openMap(sel) {
  if (G.dg) { notify('지하에서는 세계 지도를 볼 수 없다 — 미니맵에 던전 구조가 표시된다.', 'info'); return; }
  G.mapOpen = true; G.mapSel = sel ?? sectorAt(S.player.x, S.player.y);
  if (G.mapZ === undefined) G.mapZ = 1;
  const c = sectorCenter(G.mapSel); G.mapCx = c.x; G.mapCy = c.y;
  renderMap(); $('map').classList.add('show');
}
function closeMap() { G.mapOpen = false; $('map').classList.remove('show'); }
function renderMap() {
  const c = $('mapcv'); G.mapWinCur = mapWin(); drawWorldMapTo(c.getContext('2d'), c.width, { sel: G.mapSel, win: G.mapWinCur });
  const i = G.mapSel, s = S.sectors[i], m = SECTORS[i], P = S.player;
  const fs = sectorAt(S.fortress.x, S.fortress.y);
  const known = s.seen;
  const route = routeBetween(S.fortress.x, S.fortress.y, sectorCenter(i).x, sectorCenter(i).y, true);
  const proute = routeBetween(P.x, P.y, sectorCenter(i).x, sectorCenter(i).y);
  const alive = s.nests.filter(n => n.alive).length;
  const ow = { player: '아군 영토', neutral: '확보 가능', enemy: '적 영역' }[s.owner];
  const relay = m.relay ? `<div class="row"><span>중계 장치</span><b>${RELAYS[m.relay].name} — ${{ unknown: '미발견', found: '발견', weak: '군락 약화', guardian: '수호자', ready: '가동 대기', done: '복구 완료' }[S.story.relays[m.relay].st]}</b></div>` : '';
  const pts = proute ? proute.filter(p => !p.tunnelExit) : null;
  $('mapside').innerHTML = `<h3>${m.name}</h3>
    <p class="dsc">${BIOMES[m.biome].name} · ${m.region === 'center' ? '중앙 영역' : m.region === 'core' ? '핵심 위험 영역' : m.region === 'frontier' ? '미개척 변경' : m.region === 'far' ? '변경 오지' : '외곽 영역'} — ${BIOMES[m.biome].fx}</p>
    <div class="row"><span>상태</span><b>${known ? ow : '미탐사'}</b></div>
    <div class="row"><span>위협</span><b>${known ? Math.round(s.threat) : '?'}</b></div>
    ${known ? `<div class="row"><span>군락 · 폐허</span><b>${alive} · ${s.caches.filter(c => !c.done).length}</b></div>` : ''}
    ${relay}
    ${recruitInfoHtml(i)}
    <div class="row"><span>지휘관 경로</span><b>${pts ? Math.round(routeLength(pts, P.x, P.y) / 10) + 'm' + (pts.some(p => p.tunnel) ? ' (지하 통로 경유)' : '') : '경로 없음'}</b></div>
    <div class="acts">
      <button id="trkbtn">이 영토 추적 (경유점 표시)</button>
      <button id="mvbtn" ${route && i !== fs && known ? '' : 'disabled'}>요새를 이 영토로 이동 <i>${route ? Math.round(routeLength(route, S.fortress.x, S.fortress.y) / 10) + 'm' : '불가'}</i></button>
    </div>
    <p class="dsc">${!known ? '미탐사 지역에는 요새를 보낼 수 없다. 직접 가거나 정찰병을 보내라.' : !route ? '요새가 지날 수 있는 고개가 없다 (요새는 지하 통로를 쓸 수 없다).' : '요새는 산맥의 고개를 따라 천천히 이동하며, 이동 중에는 정박 효과가 없다.'}</p>
    ${ddPanelHtml()}
    <h4>적 적응 분석</h4><ul>${G.intel.map(x => `<li>${esc(x)}</li>`).join('')}</ul>
    <h4>유물 (${S.relics.length})</h4><ul>${S.relics.map(r => `<li><b>${RELICS[r].name}</b> — ${RELICS[r].desc}</li>`).join('') || '<li>없음</li>'}</ul>
    <h4>도감</h4><ul class="codex">${Object.keys(ENEMIES).map(k => { const cc = S.codex[k]; return cc ? `<li><b>${ENEMIES[k].name}</b> 처치 ${cc.kills} — ${ENEMIES[k].desc}</li>` : `<li class="unk">??? (미발견)</li>`; }).join('')}</ul>
    <h4>통계</h4><p class="dsc">처치 ${S.stats.kills} · 전투 불능 ${S.stats.deaths} · 시설 손실 ${S.stats.structLost} · 거점 함락 ${S.stats.outLost} · 요새 대파 ${S.stats.fortDown} · 구조 ${S.stats.rescued} · 상실 ${S.stats.lost} · ${Math.floor(S.time / 60)}분</p>`;
  $('trkbtn').onclick = () => { const cc = sectorCenter(i); const tgt = m.relay ? poiOf('relay', m.relay) : s.outpost ? s.outpost : cc; trackTarget(tgt.x, tgt.y, m.name, false); renderMap(); };
  const mb = $('mvbtn'); if (mb) mb.onclick = () => { const cc = sectorCenter(i); const t = s.outpost && s.outpost.state === 'active' ? { x: s.outpost.x + 300, y: s.outpost.y } : findFortSpot(cc.x, cc.y); if (orderFortress(t.x, t.y)) { notify(`요새가 ${m.name}(으)로 이동을 시작했다.`, 'info'); closeMap(); } };
  $('maplog').innerHTML = S.log.slice(0, 40).map(l => `<li class="${l.kind}"><time>${Math.floor(l.t / 60)}:${String(l.t % 60).padStart(2, '0')}</time>${esc(l.text)}</li>`).join('');
}
function findFortSpot(x, y) {
  for (let r = 0; r < 800; r += 80) for (let k = 0; k < 8; k++) {
    const a = k / 8 * TAU, px = x + Math.cos(a) * r, py = y + Math.sin(a) * r; let ok = true;
    for (let yy = py - FORT_HH; yy <= py + FORT_HH && ok; yy += 40) for (let xx = px - FORT_HW; xx <= px + FORT_HW; xx += 40) if (NAVS[cellX(yy) * NAVN + cellX(xx)] || hazAt(xx, yy)) { ok = false; break; }
    if (ok) return { x: px, y: py };
  }
  return { x, y };
}

// ---------- 주민 관리 ----------
function openColony() { G.colonyOpen = true; G.cTab = G.cTab || 'res'; renderColony(); $('colony').classList.add('show'); }
function closeColony() { G.colonyOpen = false; $('colony').classList.remove('show'); }
function renderColony() {
  const C = S.colony;
  $('ctabs').innerHTML = `<button data-t="res" class="${G.cTab === 'res' ? 'on' : ''}">주민 (${C.residents.length})</button><button data-t="exp" class="${G.cTab === 'exp' ? 'on' : ''}">원정 · 정찰</button>`;
  $('ctabs').querySelectorAll('button').forEach(b => b.onclick = () => { G.cTab = b.dataset.t; renderColony(); });
  const homes = ['f'].concat(S.sectors.map((s, i) => i).filter(i => S.sectors[i].outpost && S.sectors[i].outpost.state === 'active'));
  let h = '';
  if (G.cTab === 'res') {
    h += `<label class="tog"><input type="checkbox" id="cauto" ${C.auto ? 'checked' : ''}> 새 주민 자동 배치 (부족한 직업 우선)</label>`;
    h += `<p class="dsc">${JOB_ORDER.map(j => `<b style="color:${JOBS[j].col}">${JOBS[j].name}</b> ${JOBS[j].desc}`).join('<br>')}</p>`;
    h += `<p class="dsc">기지 숙소: ${homes.map(x => `${homeName(x)} ${homeCount(x)}/${homeSlots(x)}`).join(' · ')}</p>`;
    if (!C.residents.length) h += '<p class="unk">아직 주민이 없다. 생존자를 구조하면 합류한다.</p>';
    h += `<p class="dsc">동료: 최대 ${COMP_MAX}명이 지휘관과 함께 다니며 싸우고 직업별 기술을 쓴다. [G] 길게 누르기(또는 휠 클릭)로 지휘 휠.</p>`;
    h += '<table class="ctab"><tr><th>이름</th><th>직업</th><th>숙련</th><th>기지</th><th>상태</th><th>동행</th></tr>' + C.residents.map(r => `<tr>
      <td><b style="color:${JOBS[r.job].col}">${esc(r.name)}</b>${r.special ? ' ★' : ''}</td>
      <td><select data-r="${r.id}" data-f="job" ${r.state === 'expedition' ? 'disabled' : ''}>${JOB_ORDER.map(j => `<option value="${j}" ${r.job === j ? 'selected' : ''}>${JOBS[j].name}</option>`).join('')}</select></td>
      <td>${r.lv}${r.lv < 5 ? `<small> (${Math.floor(r.xp)}/${70 * r.lv})</small>` : ''}</td>
      <td><select data-r="${r.id}" data-f="home" ${r.state === 'expedition' ? 'disabled' : ''}>${homes.map(x => `<option value="${x}" ${String(r.home) === String(x) ? 'selected' : ''} ${String(r.home) !== String(x) && homeCount(x) >= homeSlots(x) ? 'disabled' : ''}>${homeName(x)}</option>`).join('')}</select></td>
      <td>${STATE_NAME[r.state] || r.state}${r.state === 'injured' || r.state === 'healing' ? ' ' + Math.ceil(r.injT) + 's' : ''}</td>
      <td><button class="btn sm" data-comp="${r.id}" ${r.state === 'expedition' || (!r.comp && compList().length >= COMP_MAX) ? 'disabled' : ''} title="기술: ${COMP_SKILL[r.job].name} — ${COMP_SKILL[r.job].desc}">${r.comp ? '돌려보내기' : '데려가기'}</button></td></tr>`).join('') + '</table>';
  } else {
    const scouts = C.residents.filter(r => r.job === 'scout');
    if (!scouts.length) h += '<p class="unk">정찰병이 없다. 주민 탭에서 직업을 정찰병으로 바꿔라.</p>';
    const opts = S.sectors.map((s, i) => i).filter(i => i !== sectorAt(S.fortress.x, S.fortress.y));
    for (const r of scouts) {
      const sc = C.scouts.find(x => x.rid === r.id);
      h += `<div class="jent"><b style="color:${JOBS.scout.col}">${esc(r.name)}</b> <small>숙련 ${r.lv}${r.special === 'taeo' ? ' · 지하 통로 전문가(원정 시간 -40%)' : ''}</small>`;
      if (sc) h += `<p>${SECTORS[sc.sec].name} 정찰 중 — 귀환까지 ${Math.ceil(sc.t)}초</p>`;
      else if (r.state === 'injured' || r.state === 'healing') h += `<p>부상 — 회복 중</p>`;
      else h += `<p><select id="ssec${r.id}">${opts.map(i => `<option value="${i}">${SECTORS[i].name}${S.sectors[i].seen ? '' : ' (미탐사)'} · 위협 ${S.sectors[i].seen ? Math.round(S.sectors[i].threat) : '?'}</option>`).join('')}</select> <button class="btn sm" data-scout="${r.id}">파견</button></p><p class="dsc">돌아오면 그 영토의 지도·군락·폐허·생존자·지하 통로 정보를 공개한다. 위협이 높을수록 부상 확률이 오른다.</p>`;
      h += '</div>';
    }
  }
  $('cbody').innerHTML = h;
  const au = $('cauto'); if (au) au.onchange = () => { C.auto = au.checked; saveGame(true); };
  $('cbody').querySelectorAll('select[data-r]').forEach(sel => sel.onchange = () => {
    const r = C.residents.find(x => x.id === +sel.dataset.r); if (!r) return;
    if (sel.dataset.f === 'job') { r.job = sel.value; r._tg = null; notify(`${r.name} → ${JOBS[r.job].name}`, 'info'); }
    else { const v = sel.value === 'f' ? 'f' : +sel.value; if (homeCount(v) >= homeSlots(v)) return; r.home = v; r._x = undefined; notify(`${r.name} → ${homeName(v)}`, 'info'); }
    saveGame(true); renderColony();
  });
  $('cbody').querySelectorAll('[data-comp]').forEach(b => b.onclick = () => { const r = C.residents.find(x => x.id === +b.dataset.comp); toggleCompanion(r); saveGame(true); renderColony(); });
  $('cbody').querySelectorAll('[data-scout]').forEach(b => b.onclick = () => { const r = C.residents.find(x => x.id === +b.dataset.scout); dispatchScout(r, +$('ssec' + r.id).value); saveGame(true); renderColony(); });
}

// ---------- 메뉴 · 설정 ----------
function openPause() { G.pauseOpen = true; $('pause').classList.add('show'); renderSettings(); renderKeySettings(); $('confirmnew').style.display = 'none'; }
function closePause() { G.pauseOpen = false; $('pause').classList.remove('show'); }
function toggleHelp(v) { $('help').classList.toggle('show', v); }
function renderSettings() {
  $('settings').innerHTML = `
    <div class="srow"><span>커서 크기</span>${[[24, '작게'], [32, '보통'], [44, '크게']].map(([v, n]) => `<button class="sbtn ${SETTINGS.cursorSize === v ? 'on' : ''}" data-cs="${v}">${n}</button>`).join('')}</div>
    <div class="srow"><span>고대비 커서</span><button class="sbtn ${SETTINGS.hcCursor ? 'on' : ''}" id="s_hc">${SETTINGS.hcCursor ? '켜짐' : '꺼짐'}</button></div>
    <div class="srow"><span>시스템 커서 사용</span><button class="sbtn ${SETTINGS.sysCursor ? 'on' : ''}" id="s_sys">${SETTINGS.sysCursor ? '켜짐' : '꺼짐'}</button></div>
    <div class="srow"><span>소리</span><button class="sbtn ${SFX.on ? 'on' : ''}" id="s_snd">${SFX.on ? '켜짐' : '꺼짐'}</button></div>
    <div class="srow"><span>첫 기지 방어전 자동 시작 (준비 90초)</span><button class="sbtn ${SETTINGS.proAuto ? 'on' : ''}" id="s_pauto">${SETTINGS.proAuto ? '켜짐' : '꺼짐'}</button></div>`;
  $('settings').querySelectorAll('[data-cs]').forEach(b => b.onclick = () => { SETTINGS.cursorSize = +b.dataset.cs; saveSettings(); applyCursorSettings(); renderSettings(); });
  $('s_hc').onclick = () => { SETTINGS.hcCursor = !SETTINGS.hcCursor; saveSettings(); applyCursorSettings(); renderSettings(); };
  $('s_sys').onclick = () => { SETTINGS.sysCursor = !SETTINGS.sysCursor; saveSettings(); applyCursorSettings(); renderSettings(); };
  $('s_snd').onclick = () => { SFX.on = !SFX.on; SETTINGS.sound = SFX.on; saveSettings(); renderSettings(); };
  $('s_pauto').onclick = () => { SETTINGS.proAuto = !SETTINGS.proAuto; saveSettings(); renderSettings(); if (typeof proOn === 'function' && proOn('defense') && !G.proDef && !S.story.defFail) G.proDefT = proAutoT(); };
}
