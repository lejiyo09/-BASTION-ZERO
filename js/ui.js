'use strict';
// ============================================================
// UI — HUD(목표·무전), 알림, 건설(드래그 방벽), 관리 패널, 세계 지도, 주민, 설정, 커서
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
    b.innerHTML = `<span class="hk">${key || ''}</span><span class="ic"></span><span class="nm">${d.name}</span><span class="ct">${bCost(d)}</span>`;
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
  b.querySelector('.nm').textContent = d.name; b.querySelector('.ct').textContent = bCost(d); b.title = `${d.name} — ${d.role}\n${d.desc}\nZ: 방벽 종류 전환 · 드래그로 연속 설치`;
}
function refreshProdSlot() {
  const k = G.prodType || 'refinery', b = $('b_prodslot'); if (!b || b.dataset.k === k) return;
  b.dataset.k = k; const d = STRUCTS[k];
  b.querySelector('.ic').innerHTML = ''; b.querySelector('.ic').appendChild(iconCanvas(k, 36));
  b.querySelector('.nm').textContent = d.name; b.querySelector('.ct').textContent = bCost(d); b.title = `${d.name} — ${d.role}\n${d.desc}\nP: 생산 시설 종류 전환`;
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
      el.title = `${itemName(it)} — ${(GUN[it.b] || {}).desc || ''}\n내구도 ${Math.round(it.dur)} · 계열 숙련 Lv${m.lv} (연구)${m.evo ? ' · 진화' : ''}`;
      el.onclick = () => { if (gun && it !== hg) cycleHand(); };
      w.appendChild(el);
    });
    refreshAmmoHud(); refreshQuickHud();
  }

}
let hudT = 0;
function updateHud(dt) {
  hudT -= dt; if (hudT > 0) return; hudT = 0.1;
  const P = S.player, ps = G.ps, f = S.fortress;
  $('hpfill').style.width = clamp(P.hp / ps.maxhp * 100, 0, 100) + '%';
  $('hptxt').textContent = `${Math.max(0, Math.ceil(P.hp))} / ${ps.maxhp}`;
  updateLabHud(0.1);
  $('scrap').textContent = Math.floor(S.scrap);
  $('ffill').style.width = clamp(f.hp / fortMaxHp() * 100, 0, 100) + '%';
  $('ftxt').textContent = `${Math.ceil(f.hp)} / ${fortMaxHp()}${f.shield > 1 ? ' +' + Math.round(f.shield) : ''}${f.crippled > 0 ? ' · 기능 저하 ' + Math.ceil(f.crippled) + 's' : ''}${f.route.length ? ' · 이동 중' : ' · 정박'}`;
  if (G.dg) {
    const dd = DG[G.dg.id];
    $('secname').textContent = dd.name; $('secbio').textContent = '숨겨진 던전 — 지상 세계는 멈춰 있다';
    $('secown').textContent = '던전'; $('secown').className = 'own enemy';
    $('thfill').style.width = G.dg.tier + '%'; $('thtxt').textContent = `위협 ${Math.round(G.dg.tier)} · 방 ${G.dg.room}/3`;
  } else if (G.ib) interiorHud();
  else if (G.up) upHud();
  else {
  const si = sectorAt(P.x, P.y), sec = S.sectors[si];
  $('secname').textContent = SECTORS[si].name;
  const cm = SECTORS[si].city && ATLAS.CITIES.find(c => c.id === SECTORS[si].city);
  { const T = terrOf(si); $('secbio').textContent = cm ? `${cm.name} — 인구 ${cm.pop.toLocaleString()} · ${cm.spec}` : SECTORS[si].sea ? `${T.name} — 수심 약 ${SECTORS[si].depth}m` : (typeof luZoneName === 'function' && SECTORS[si].open && luZoneName(si) ? '[' + luZoneName(si) + '] ' : '') + T.name + ' — ' + T.fx; }
  const ow = cm ? `도시 · ${CIV_ST_NAME[cityState(cm.id)] || ''}` : { player: '아군 영토', neutral: '확보 가능', enemy: '적 영역', sea: '해역' }[sec.owner];
  $('secown').textContent = ow; $('secown').className = 'own ' + (cm ? 'neutral' : sec.owner);
  $('thfill').style.width = sec.threat + '%';
  $('thtxt').textContent = `위협 ${Math.round(sec.threat)}`;
  }
  $('fieldc').textContent = `시설 ${fieldCount()} · 방벽 ${wallCount()} · 임시 ${tempCount()}/${TEMP_LIMIT} · 동력 ${G.powerUse || 0}/${G.powerCap || 0} · 주민 ${S.colony.residents.length}`;
  setCd('ab_dash', P._dashCd / (1.1 * ps.cdr));
  setCd('ab_q', P._qCd / (9 * ps.cdr));
  setCd('ab_r', 1 - S.ult / 100); $('ab_r').classList.toggle('ready', S.ult >= 100);
  setCd('ab_k', S.veh ? vehCdLeft() / (S.veh.cd0 || 1) : 0); $('ab_k').classList.toggle('on', !!(G.vehAim || G.drive));
  setCd('ab_b', S.recallT / 90);
  $('ab_e').classList.toggle('on', !!G.beacon);
  // 보스/수호자 바
  const boss = G.dgBoss && !G.dgBoss.dead ? G.dgBoss : G.ibBoss && !G.ibBoss.dead && !G.ibBoss.dorm ? G.ibBoss : G.boss && !G.boss.dead ? G.boss : G.queen && !G.queen.dead && !G.dg && !G.ib && !G.up ? G.queen : G.guardian && !G.guardian.dead ? G.guardian : G.core && !G.core.dead ? G.core : null;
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
  $('resline').innerHTML = RES_ORDER.map(k => `<span style="--c:${RES[k].col}" title="${RES[k].name} — ${RES[k].desc}"><b>${Math.floor(S.res[k])}</b>${RES[k].name}</span>`).join('') + (S.parts ? `<span style="--c:#ffb347" title="고대 부품 — 보스·던전·군락"><b>${S.parts}</b>고대 부품</span>` : '') + (S.research.cur && !G.resRate ? `<span class="rs" title="연구소 동력/건물 없음">연구 정지</span>` : '');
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
    const tracked = objIsNav(o);
    const dd = o.x !== undefined ? Math.round(dist(P.x, P.y, o.x, o.y) / 10) + 'm' : '위치 미확인';
    return `<button class="obj ${o.cls}${tracked ? ' trk' : ''}" data-i="${i}"><span class="ot">[${tagName[o.tag]}]</span> ${esc(o.text)} <em>${dd}</em></button>`;
  }).join('');
  if (box._h !== html) { box._h = html; box.innerHTML = html; box.querySelectorAll('.obj').forEach(b => b.onclick = () => objClick(G.objs[+b.dataset.i])); }
}
function trackTarget(x, y, label, openMapToo) {
  S.track = { x, y, label }; S.navHide = null;
  navReset(); // 새 목표: 경로·안내를 즉시 다시 계산
  notify(`추적: ${label}`, 'info');
  if (openMapToo) openMap(sectorAt(x, y));
}

// ---------- 미니맵 ----------
let mmT = 0;
const BIOME_MAPCOL = { volcano: '#4a2e22', snow: '#7a8894', forest: '#2e3c22', city: '#4a4a4e', abyss: '#2a1838' };
// 지도 바탕 (두 층)
//  · 세계층: 아틀라스에서 영토당 1px(2000 단위) — 대륙 · 바다 깊이 · 권역 지형색. 처음 열 때 한 번만
//  · 현장층: 길찾기 창(64000²) 안의 실제 지형(위험 지대 · 장애물 · 길) 1px = 50 단위. 창이 바뀌거나 지형이 바뀔 때 다시
const MAPB = 50, MAP_SEA = { coast: [62, 128, 158], shelf: [40, 96, 140], deep: [26, 60, 110], abyssal: [16, 36, 78], trench: [8, 16, 46] };
function hexRgb(h) { const n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
function mapWorldBase() {
  if (G.mapWorld) return G.mapWorld;
  const n = GW, cv = document.createElement('canvas'); cv.width = cv.height = n;
  const g = cv.getContext('2d'), img = g.createImageData(n, n), col = {};
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = i * SECT + SECT / 2, y = j * SECT + SECT / 2, e = ATLAS.elev(x, y); let c;
    if (e <= 0) c = MAP_SEA[ATLAS.zoneOf(ATLAS.depth(x, y)).id];
    else { const m = SECTORS[j * GW + i]; const tk = m ? secTerrKey(j * GW + i) : ATLAS.regionAt(x, y).terr[0][0]; c = col[tk] || (col[tk] = hexRgb(TERRAINS[tk].col)); const sh = Math.min(1, e) * 30; c = [c[0] + sh, c[1] + sh, c[2] + sh]; }
    const q = (j * n + i) * 4; img.data[q] = c[0]; img.data[q + 1] = c[1]; img.data[q + 2] = c[2]; img.data[q + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return (G.mapWorld = cv);
}
function mapBase() {
  if (G.mapBase && G.mapBaseW === NWX + ',' + NWY && !(G.mapStale && G.t - (G.mapBaseT || 0) > 2)) return G.mapBase;
  G.mapStale = false; G.mapBaseT = G.t;
  const n = NAVWIN / MAPB, cv = G.mapBase || document.createElement('canvas'); cv.width = cv.height = n;
  const g = cv.getContext('2d'), sc = 1 / MAPB; g.clearRect(0, 0, n, n);
  g.save(); g.translate(-NWX * sc, -NWY * sc);
  for (let sy = Math.max(0, NWY); sy < Math.min(WORLD, NWY + NAVWIN); sy += SECT) for (let sx = Math.max(0, NWX); sx < Math.min(WORLD, NWX + NAVWIN); sx += SECT) {
    const i = sectorIdx(sx, sy), m = SECTORS[i]; if (!m || m.sea) continue;
    if (!m.legacy && !m.coast) { g.fillStyle = terrOf(i).col; g.fillRect(sx * sc, sy * sc, SECT * sc, SECT * sc); continue; }
    if (m.legacy) { g.fillStyle = terrOf(i).col || BIOME_MAPCOL[m.biome]; g.fillRect(sx * sc, sy * sc, SECT * sc, SECT * sc); continue; }
    g.fillStyle = terrOf(i).col; // 해안 영토: 물이 아닌 칸만 (1칸 = 250)
    for (let y = sy; y < sy + SECT; y += 250) for (let x = sx; x < sx + SECT; x += 250) if (!ATLAS.water(x + 125, y + 125)) g.fillRect(x * sc, y * sc, 250 * sc + 0.5, 250 * sc + 0.5);
  }
  for (const h of G.haz) { g.fillStyle = h.k === 'lava' ? 'rgba(255,100,30,0.7)' : h.k === 'ice' ? 'rgba(220,245,255,0.6)' : h.k === 'water' ? 'rgba(40,110,140,0.8)' : h.k === 'sand' ? 'rgba(230,200,140,0.5)' : h.k === 'acid' ? 'rgba(200,240,60,0.6)' : h.k === 'shard' ? 'rgba(160,200,255,0.5)' : h.k === 'field' ? 'rgba(110,230,220,0.4)' : 'rgba(150,200,60,0.5)'; g.beginPath(); g.arc(h.x * sc, h.y * sc, Math.max(1.2, h.r * sc), 0, TAU); g.fill(); }
  for (const c of OBST.circles) { if (c.off) continue; g.fillStyle = c.kind === 'chasm' ? '#0a0410' : c.kind === 'tree' ? 'rgba(20,30,10,0.8)' : 'rgba(15,12,10,0.75)'; g.beginPath(); g.arc(c.x * sc, c.y * sc, Math.max(1, c.r * sc), 0, TAU); g.fill(); }
  g.fillStyle = 'rgba(20,20,22,0.85)'; for (const r of OBST.rects) g.fillRect((r.x - r.w / 2) * sc, (r.y - r.h / 2) * sc, r.w * sc, r.h * sc);
  drawLinksOnMap(g, sc);
  if (typeof drawBuildingsOnMap === 'function') drawBuildingsOnMap(g, sc);
  g.restore();
  G.mapBaseW = NWX + ',' + NWY;
  return (G.mapBase = cv);
}
// 세계 안개 (영토당 1px): 조금이라도 밝힌 영토는 투명
function fogWorldCanvas() {
  if (!G.fogWc) { G.fogWc = document.createElement('canvas'); G.fogWc.width = G.fogWc.height = GW; G.fogWDirty = true; }
  if (G.fogWDirty) { const g = G.fogWc.getContext('2d'); g.fillStyle = 'rgba(8,6,10,0.78)'; g.clearRect(0, 0, GW, GW); if (!S.fogAll) g.fillRect(0, 0, GW, GW); for (const k of G.fogS.keys()) g.clearRect(k % GW, (k / GW) | 0, 1, 1); G.fogWDirty = false; }
  return G.fogWc;
}
// 보이는 영역 안의 상태가 있는 영토만 돈다 (창이 작으면 격자, 크면 저장소)
function forSecIn(win, fn) {
  const gx0 = Math.max(0, (win.x0 / SECT) | 0), gy0 = Math.max(0, (win.y0 / SECT) | 0), gx1 = Math.min(GW - 1, ((win.x0 + win.s) / SECT) | 0), gy1 = Math.min(GH - 1, ((win.y0 + win.s) / SECT) | 0);
  if ((gx1 - gx0 + 1) * (gy1 - gy0 + 1) < S.sectors.count()) { for (let y = gy0; y <= gy1; y++) for (let x = gx0; x <= gx1; x++) { const i = y * GW + x, s = S.sectors[i]; if (s !== undefined) fn(s, i); } }
  else S.sectors.forEach((s, i) => { const x = i % GW, y = (i / GW) | 0; if (x >= gx0 && x <= gx1 && y >= gy0 && y <= gy1) fn(s, i); });
}
// win: { x0, y0, s } 보여줄 월드 영역(정사각형). 없으면 세계 전체
// 확대 단계에 따라 그리는 것이 다르다: 세계(대륙 · 바다 · 섬) → 대륙(권역 · 도시 · 철도 · 항로) → 지역(영토 · 둥지 · 거점) → 현장(지형 · 적 · 주민)
function mapTier(s) { return s >= 400e3 ? 0 : s >= 120e3 ? 1 : s >= 25e3 ? 2 : 3; }
function drawWorldMapTo(g, W, opt) {
  const win = (opt && opt.win) || { x0: 0, y0: 0, s: WORLD };
  const sc = W / win.s, tier = mapTier(win.s), big = W > 400, R = big ? 1.6 : 1;
  g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#0a1828'; g.fillRect(0, 0, W, W);
  g.imageSmoothingEnabled = tier < 2;
  g.drawImage(mapWorldBase(), win.x0 / SECT, win.y0 / SECT, win.s / SECT, win.s / SECT, 0, 0, W, W);
  g.save(); g.translate(-win.x0 * sc, -win.y0 * sc);
  // 현장층: 길찾기 창 안의 실제 지형
  if (tier >= 2) { g.imageSmoothingEnabled = true; g.fillStyle = '#0a1828'; g.drawImage(mapBase(), NWX * sc, NWY * sc, NAVWIN * sc, NAVWIN * sc); }
  if (tier >= 2) forSecIn(win, (s, i) => { if (s.owner === 'sea') return; const o = sectorOrigin(i); g.fillStyle = s.owner === 'player' ? 'rgba(70,150,230,0.25)' : s.owner === 'enemy' ? `rgba(200,30,20,${0.05 + s.threat / 600})` : 'rgba(220,180,80,0.10)'; g.fillRect(o.x * sc, o.y * sc, SECT * sc, SECT * sc); });
  // 안개: 세계층은 영토 단위, 현장층은 창 안 250 단위
  g.imageSmoothingEnabled = false;
  g.drawImage(fogWorldCanvas(), 0, 0, WORLD * sc, WORLD * sc);
  if (tier >= 2) { g.imageSmoothingEnabled = true; g.drawImage(fogCanvas(), NWX * sc, NWY * sc, NAVWIN * sc, NAVWIN * sc); }
  if (sc * SECT > 9) { const gx0 = Math.max(1, (win.x0 / SECT) | 0), gx1 = Math.min(GW - 1, ((win.x0 + win.s) / SECT) | 0) + 1, gy0 = Math.max(1, (win.y0 / SECT) | 0), gy1 = Math.min(GH - 1, ((win.y0 + win.s) / SECT) | 0) + 1; g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 1; g.beginPath(); for (let i = gx0; i < gx1; i++) { g.moveTo(i * SECT * sc, win.y0 * sc); g.lineTo(i * SECT * sc, (win.y0 + win.s) * sc); } for (let i = gy0; i < gy1; i++) { g.moveTo(win.x0 * sc, i * SECT * sc); g.lineTo((win.x0 + win.s) * sc, i * SECT * sc); } g.stroke(); }
  // 착륙 개척지(이전 세계) · 그 중앙(최초 5×5) 경계
  g.strokeStyle = 'rgba(255,211,106,0.45)'; g.setLineDash([4, 4]); g.strokeRect(LOX * sc, LOY * sc, LEGW * sc, LEGW * sc); if (tier >= 2) g.strokeRect(CORE_OXX * sc, CORE_OXY * sc, CORE_N * SECT * sc, CORE_N * SECT * sc); g.setLineDash([]);
  drawAtlasOnMap(g, sc, tier, big, R);
  if (tier >= 2 && big && sc * SECT > 70) { g.textAlign = 'center'; g.font = `${Math.min(13, sc * SECT / 9) | 0}px "Noto Sans KR",sans-serif`; forSecIn(win, (s, i) => { if (!s.seen || s.owner === 'sea') return; const c = sectorCenter(i); g.fillStyle = 'rgba(255,240,210,0.55)'; g.fillText(SECTORS[i].name, c.x * sc, (c.y + SECT * 0.42) * sc); }); }
  const vis = (x, y) => !fogged(x, y);
  if (tier >= 2) forSecIn(win, (s, i) => {
    for (const n of s.nests) if (n.alive && vis(n.x, n.y)) { g.fillStyle = '#ff3a2a'; g.beginPath(); g.arc(n.x * sc, n.y * sc, 3.5 * R, 0, TAU); g.fill(); g.strokeStyle = '#200'; g.stroke(); }
    if (s.outpost && vis(s.outpost.x, s.outpost.y)) { g.fillStyle = s.outpost.state === 'active' ? '#7fd8ff' : '#666'; g.fillRect(s.outpost.x * sc - 4 * R, s.outpost.y * sc - 4 * R, 8 * R, 8 * R); g.strokeStyle = '#000'; g.strokeRect(s.outpost.x * sc - 4 * R, s.outpost.y * sc - 4 * R, 8 * R, 8 * R); }
    else if (s.owner === 'neutral' && s.site && vis(s.site.x, s.site.y)) { g.strokeStyle = '#ffd36a'; g.strokeRect(s.site.x * sc - 3 * R, s.site.y * sc - 3 * R, 6 * R, 6 * R); }
    if (s.survivor && s.survivor.state === 'waiting' && vis(s.survivor.x, s.survivor.y)) { g.fillStyle = (G.t * 2 | 0) % 2 ? '#7cff9a' : '#2a6'; g.beginPath(); g.arc(s.survivor.x * sc, s.survivor.y * sc, 2.5 * R, 0, TAU); g.fill(); }
    for (const c of s.caches) if (!c.done && vis(c.x, c.y)) { g.fillStyle = '#c8913a'; g.fillRect(c.x * sc - 1.5 * R, c.y * sc - 1.5 * R, 3 * R, 3 * R); }
  });
  if (S.bases) for (const b of S.bases) if ((tier >= 1 || b.state === 'active') && vis(b.x, b.y)) { g.fillStyle = b.state === 'active' ? '#7fd8ff' : '#666'; g.fillRect(b.x * sc - 3 * R, b.y * sc - 3 * R, 6 * R, 6 * R); g.strokeStyle = '#000'; g.strokeRect(b.x * sc - 3 * R, b.y * sc - 3 * R, 6 * R, 6 * R); }
  g.textAlign = 'center'; g.font = `bold ${big ? 13 : 10}px "Noto Sans KR",sans-serif`;
  for (const p of G.poi) {
    if (p.k === 'relay' && (S.sectors[p.sec].seen || S.story.ch >= 1)) { const st = S.story.relays[p.id].st; g.fillStyle = st === 'done' ? '#7fe0ff' : '#ffd36a'; g.beginPath(); g.moveTo(p.x * sc, p.y * sc - 6 * R); g.lineTo(p.x * sc + 5 * R, p.y * sc + 4 * R); g.lineTo(p.x * sc - 5 * R, p.y * sc + 4 * R); g.closePath(); g.fill(); g.strokeStyle = '#000'; g.stroke(); if (big && tier >= 1) { g.fillStyle = '#fff'; g.fillText(RELAYS[p.id].name, p.x * sc, p.y * sc + 20); } }
    if (tier < 2) continue;
    if (p.k === 'landmark' && S.landmarksSeen[p.sec] && big) { g.fillStyle = '#e8dcc0'; g.fillText('◆ ' + (LANDMARK_NAME[p.id] || ''), p.x * sc, p.y * sc - 6); }
    if (p.k === 'tunnel' && S.tunnels[p.id]) { g.fillStyle = '#b08aff'; g.fillRect(p.x * sc - 3 * R, p.y * sc - 3 * R, 6 * R, 6 * R); }
    if (p.k === 'record' && !S.story.got[p.id] && vis(p.x, p.y)) { g.fillStyle = '#9fe6ff'; g.beginPath(); g.arc(p.x * sc, p.y * sc, 2.5 * R, 0, TAU); g.fill(); }
    if (p.k === 'scanner' && S.story.ch === 0 && S.story.step === 'scanner') { g.fillStyle = '#ffd36a'; g.beginPath(); g.arc(p.x * sc, p.y * sc, 4 * R, 0, TAU); g.fill(); }
  }
  if (tier >= 2) for (const p of G.poi) if (p.k === 'dungeon' && S.dungeon.found[p.id]) { const dd = DG[p.id]; g.fillStyle = '#120c08'; g.beginPath(); g.arc(p.x * sc, p.y * sc, 4.5 * R, 0, TAU); g.fill(); g.strokeStyle = dd.trim; g.lineWidth = 2; g.stroke(); g.lineWidth = 1; if (big) { g.fillStyle = dd.trim; g.fillText(dd.name + (S.dungeon.clear[p.id] ? ' ✓' : ''), p.x * sc, p.y * sc - 9); } }
  if (S.merchant.state === 'here') { const M = S.merchant; g.fillStyle = '#e0b070'; g.beginPath(); g.moveTo(M.x * sc, M.y * sc - 5 * R); g.lineTo(M.x * sc + 5 * R, M.y * sc); g.lineTo(M.x * sc, M.y * sc + 5 * R); g.lineTo(M.x * sc - 5 * R, M.y * sc); g.closePath(); g.fill(); g.strokeStyle = '#000'; g.stroke(); if (big && tier >= 2) { g.fillStyle = '#e0b070'; g.fillText('떠돌이 상단', M.x * sc, M.y * sc - 9); } }
  if (tier >= 2) { drawRailsOnMapLive(g, sc, R, big, vis); drawWorldEventsOnMap(g, sc, R, big, vis); }
  if (S.story.ch >= 2 || S.story.flags.leap) { g.fillStyle = S.story.coreHp > 0 ? '#ff5a7a' : '#666'; g.beginPath(); g.arc(CORE_C.x * sc, CORE_C.y * sc, 6 * R, 0, TAU); g.fill(); g.strokeStyle = '#000'; g.stroke(); }
  if (!S.boss.dead && S.sectors[LAIR_SECTOR].seen && tier >= 1) { const c2 = sectorCenter(LAIR_SECTOR); g.fillStyle = '#ff7a2a'; g.fillText('☠', c2.x * sc, c2.y * sc + 4); }
  if (tier >= 3) { g.fillStyle = 'rgba(255,90,60,0.8)'; for (const e of G.enemies) if (!e.still && e.type !== 'boss' && !fogged(e.x, e.y)) g.fillRect(e.x * sc - 0.5, e.y * sc - 0.5, 1.2, 1.2); }
  if (typeof drawTransitOnMap === 'function') drawTransitOnMap(g, sc, tier, big, R);
  if (typeof deepDrawOnMap === 'function') deepDrawOnMap(g, sc, tier, big, R);
  if (typeof arcDrawOnMap === 'function') arcDrawOnMap(g, sc, tier, big, R);
  regMapDraw(g, sc, tier, big, R); if (tier >= 2) perkMapDraw(g, sc, R);
  const f = S.fortress; { g.fillStyle = f.carrier ? '#7fd8ff' : '#ffd36a'; g.fillRect(f.x * sc - 5 * R, f.y * sc - 4 * R, 10 * R, 8 * R); g.strokeStyle = '#000'; g.strokeRect(f.x * sc - 5 * R, f.y * sc - 4 * R, 10 * R, 8 * R); }
  if (f.route.length) { g.strokeStyle = '#ffd36a'; g.setLineDash([3, 3]); g.beginPath(); g.moveTo(f.x * sc, f.y * sc); for (const p of f.route) g.lineTo(p.x * sc, p.y * sc); g.stroke(); g.setLineDash([]); }
  if (tier >= 3) for (const r of S.colony.residents) if (r._x !== undefined && r.state !== 'expedition') { g.fillStyle = JOBS[r.job].col; g.fillRect(r._x * sc - 1, r._y * sc - 1, 2, 2); }
  if (G.raid) { const r = G.raid, x = r.tg.obj.x + Math.cos(r.ang) * 900, y = r.tg.obj.y + Math.sin(r.ang) * 900; g.fillStyle = (G.t * 4 | 0) % 2 ? '#ff3a2a' : '#fff'; g.beginPath(); g.arc(x * sc, y * sc, 4 * R, 0, TAU); g.fill(); }
  // 추적 경로
  const P = pWorld(), tr = navTarget();
  if (tr && tr.x !== undefined) {
    const route = G.trRoute && !G.dg && !G.ib && !G.up ? G.trRoute : null;
    if (!(route && G.guide && G.guide.noRoute)) { g.strokeStyle = '#9fe6ff'; g.lineWidth = big ? 2.5 : 1.5; g.setLineDash([5, 4]); g.beginPath(); g.moveTo(P.x * sc, P.y * sc);
    for (const p of route || [tr]) g.lineTo(p.x * sc, p.y * sc); g.stroke(); g.setLineDash([]); }
    g.strokeStyle = '#9fe6ff'; g.beginPath(); g.arc(tr.x * sc, tr.y * sc, 6 * R, 0, TAU); g.stroke(); g.lineWidth = 1;
  }
  g.fillStyle = '#fff'; g.beginPath(); g.arc(P.x * sc, P.y * sc, (tier < 2 ? 4 : 3) * R, 0, TAU); g.fill(); g.strokeStyle = '#000'; g.stroke();
  if (!big) { const v = viewRect(); g.strokeStyle = 'rgba(255,255,255,0.5)'; g.strokeRect(v.x0 * sc, v.y0 * sc, (v.x1 - v.x0) * sc, (v.y1 - v.y0) * sc); }
  drawBaseAlerts(g, sc, R, big, tier, vis); // A7: 기지 피해 · 최근 피격 · 함락
  resMapOverlay(g, sc, R, big);
  upMapOverlay(g, sc, R, big);
  if (opt && opt.sel !== undefined) { const o = sectorOrigin(opt.sel); g.strokeStyle = '#ffd36a'; g.lineWidth = 3; g.strokeRect(o.x * sc + 1.5, o.y * sc + 1.5, Math.max(4, SECT * sc - 3), Math.max(4, SECT * sc - 3)); g.lineWidth = 1; }
  g.restore();
  if (big) { g.fillStyle = 'rgba(0,0,0,0.55)'; g.fillRect(8, W - 26, 210, 20); g.fillStyle = '#ffd36a'; g.font = '12px "Noto Sans KR",sans-serif'; g.textAlign = 'left'; g.fillText(`${['세계', '대륙', '지역', '현장'][tier]} 지도 · 폭 ${Math.round(win.s / 1000)}k`, 14, W - 11); }
}
// 아틀라스 층: 권역 이름 · 도시 · 철도 · 항로 · 주요 지점
function drawAtlasOnMap(g, sc, tier, big, R) {
  const known = c => S.fogAll || G.fogS.has(sectorIdx(c.x, c.y)) || (S.atlasKnown && S.atlasKnown[c.id]);
  // 간선 도로 (회색) — 철도 아래에 그린다
  if (tier <= 2 && typeof luHighways === 'function') { const H = luHighways(); g.strokeStyle = tier === 0 ? 'rgba(170,170,165,0.45)' : 'rgba(190,190,180,0.7)'; g.lineWidth = tier === 0 ? 1 : tier === 1 ? 1.6 : 2.6; g.beginPath(); for (const s of H.segs) { g.moveTo(s.x1 * sc, s.y1 * sc); g.lineTo(s.x2 * sc, s.y2 * sc); } g.stroke(); }
  // 철도: 정상(노랑) · 손상(주황 점선) · 운행 중지(회색)
  if (tier <= 2) for (const L of ATLAS.RAILS) {
    const st = (S.transit && S.transit.rail && S.transit.rail[L.id] && S.transit.rail[L.id].st) || L.st;
    g.strokeStyle = st === 'ok' ? 'rgba(240,210,90,0.85)' : st === 'damaged' ? 'rgba(240,130,60,0.85)' : 'rgba(150,150,150,0.7)'; g.lineWidth = tier === 0 ? 1.2 : 2; if (st !== 'ok') g.setLineDash([5, 4]);
    g.beginPath(); L.pts.forEach((p, k) => k ? g.lineTo(p[0] * sc, p[1] * sc) : g.moveTo(p[0] * sc, p[1] * sc)); g.stroke(); g.setLineDash([]);
  }
  // 역: 발견 여부와 관계없이 모두 표시 (승차권으로 어디든 갈 수 있다). 도시역은 도시 표시가 대신한다.
  if (tier >= 1 && typeof railStations === 'function') { const T = S.civ && S.civ.trip; for (const st of railStations()) { if (st.city || railStClosed(st.id)) continue; const dest = T && (T.dest === st.id || T.legs.some(q => q.to === st.id)); const r = (dest ? 4 : st.way ? 1.8 : 2.6) * R; g.fillStyle = dest ? '#ff7ad9' : st.way ? '#e8d48a' : '#ffd36a'; g.strokeStyle = '#000'; g.beginPath(); g.arc(st.x * sc, st.y * sc, r, 0, TAU); g.fill(); g.stroke(); if (big && (tier >= 3 || (tier >= 2 && !st.way) || dest)) { g.font = `${tier >= 3 ? 12 : 10}px "Noto Sans KR",sans-serif`; g.fillStyle = dest ? '#ff9ae6' : '#f0e6c0'; g.fillText(st.name, st.x * sc, st.y * sc - r - 3); } } }
  if (tier <= 2) { g.strokeStyle = 'rgba(200,235,255,0.55)'; g.lineWidth = 1; g.setLineDash([2, 5]); for (const L of ATLAS.SEAWAYS) { g.beginPath(); L.pts.forEach((p, k) => k ? g.lineTo(p[0] * sc, p[1] * sc) : g.moveTo(p[0] * sc, p[1] * sc)); g.stroke(); } g.setLineDash([]); }
  g.textAlign = 'center';
  if (tier === 0 && big) { g.font = 'bold 18px "Noto Sans KR",sans-serif'; g.fillStyle = 'rgba(255,240,210,0.75)'; g.fillText('에스카르 대륙', 240e3 * sc, 300e3 * sc); g.fillText('바르카 대륙', 780e3 * sc, 300e3 * sc); g.fillStyle = 'rgba(190,225,255,0.7)'; g.fillText('중 앙 해', 505e3 * sc, 640e3 * sc); }
  if (tier === 1 && big) { g.font = '13px "Noto Sans KR",sans-serif'; g.fillStyle = 'rgba(255,240,210,0.6)'; for (const r of ATLAS.REGIONS) g.fillText(r.name, r.x * sc, r.y * sc); }
  for (const c of ATLAS.CITIES) {
    const k = known(c), st = typeof cityState === 'function' ? cityState(c.id) : null;
    const col = !k ? '#8a8a8a' : !st || st === 'stable' ? '#7cffb0' : st === 'alert' ? '#ffd36a' : st === 'isolated' ? '#ff9a4a' : '#ff4a4a';
    const r = (tier === 0 ? 3.5 : 5) * R; g.fillStyle = col; g.strokeStyle = '#000';
    if (typeof luUrbanR === 'function') { g.globalAlpha = 0.12; g.fillStyle = '#d8c8a8'; g.beginPath(); g.arc(c.x * sc, c.y * sc, (c.r + luUrbanR(c)) * sc, 0, TAU); g.fill(); g.globalAlpha = 1; g.fillStyle = col; } // 시가지 범위
    if (tier >= 2) { g.globalAlpha = 0.25; g.beginPath(); g.arc(c.x * sc, c.y * sc, c.r * sc, 0, TAU); g.fill(); g.globalAlpha = 1; }
    g.fillRect(c.x * sc - r, c.y * sc - r, r * 2, r * 2); g.strokeRect(c.x * sc - r, c.y * sc - r, r * 2, r * 2);
    if (c.dock && tier >= 1) { g.fillStyle = '#7fd8ff'; g.beginPath(); g.arc(c.dock.x * sc, c.dock.y * sc, 2.5 * R, 0, TAU); g.fill(); }
    if (big) { g.font = `bold ${tier === 0 ? 11 : 13}px "Noto Sans KR",sans-serif`; g.fillStyle = k ? '#fff' : '#aaa'; g.fillText(c.name, c.x * sc, c.y * sc - r - 4); }
  }
}
// 큰 지도: 확대(휠) · 끌어서 이동 · 클릭으로 영토 선택
const MAP_ZOOMS = [WORLD, 500000, 250000, 120000, 60000, 30000, 15000, 7000];
function mapWin() {
  const s = MAP_ZOOMS[G.mapZ ?? 5];
  G.mapCx = clamp(G.mapCx ?? pWorld().x, s / 2, WORLD - s / 2); G.mapCy = clamp(G.mapCy ?? pWorld().y, s / 2, WORLD - s / 2);
  return { x0: G.mapCx - s / 2, y0: G.mapCy - s / 2, s };
}

// 미니맵: 플레이어 주변 7000×7000 영역
const MINI_WIN = 7000;
function drawMinimap(dt) {
  mmT -= dt; if (mmT > 0) return; mmT = 0.25;
  const c = $('minimap'); if (G.dg) return drawDungeonMap(c.getContext('2d'), c.width); if (G.ib) return drawInteriorMap(c.getContext('2d'), c.width); if (G.up) return drawUpMap(c.getContext('2d'), c.width);
  const P = S.player, s = MINI_WIN;
  drawWorldMapTo(c.getContext('2d'), c.width, { win: { x0: clamp(P.x - s / 2, 0, WORLD - s), y0: clamp(P.y - s / 2, 0, WORLD - s), s } });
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
  for (let cy = cellY(y - r); cy <= cellY(y + r); cy++) for (let cx = cellX(x - r); cx <= cellX(x + r); cx++) if (NAVD[cy * NAVC + cx] && d2(cellCX(cx), cellCY(cy), x, y) < (r + 18) ** 2) return false;
  return true;
}
function buildCheck(k, x, y) {
  const d = STRUCTS[k], P = S.player;
  if (d.grid) return wallCheck(k, cellX(x), cellY(y), 0);
  const slot = d.slot ? slotAt(x, y) : -1;
  if (slot >= 0) {
    if (S.structs.some(s => s.home === 'f' && s.slot === slot)) return { ok: false, why: '이미 시설이 있는 장착 지점' };
    if (S.scrap < bCost(d)) return { ok: false, why: '고철 부족' };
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
  { const ro = railOccupied(x, y, d.r); if (ro) return { ok: false, why: ro }; }
  for (const s of G.sGrid.query(x, y, 80, G.tmp2)) if (s.home !== 'f' && !STRUCTS[s.type].grid && d2(x, y, s.x, s.y) < (STRUCTS[s.type].r + d.r - 2) ** 2) return { ok: false, why: '다른 시설과 겹친다' };
  for (const b of allBases()) if (d2(x, y, b.x, b.y) < 90 * 90) return { ok: false, why: '거점과 겹친다' };
  for (const s of S.sectors) { for (const n of s.nests) if (n.alive && d2(x, y, n.x, n.y) < 120 * 120) return { ok: false, why: '군락과 너무 가깝다' }; }
  if (S.scrap < bCost(d)) return { ok: false, why: '고철 부족' };
  if (d.mat && !matOk(d.mat)) return { ok: false, why: '재료 부족 (' + matTxt(d.mat) + ')' };
  return { ok: true, slot: -1, x, y, temp };
}
// 방벽 한 칸 검사 (extraCost: 같은 드래그에서 앞 칸들의 누적 비용)
function wallCheck(k, cx, cy, extraCost, extraN) {
  const d = STRUCTS[k], x = cellCX(cx), y = cellCY(cy), P = S.player;
  if (cx < 1 || cy < 1 || cx >= NAVN - 1 || cy >= NAVN - 1 || waterAt(x, y)) return { ok: false, why: '범위 밖', x, y };
  if (d2(x, y, P.x, P.y) > 700 * 700) return { ok: false, why: '플레이어와 너무 멀다', x, y };
  const temp = !friendlyAt(x, y);
  if (temp) return { ok: false, why: '방벽은 아군 영역(요새·거점 주변)에만', x, y };
  const v = NAVD[cy * NAVC + cx];
  if (v === 1) return { ok: false, why: '지형에 막힘', x, y };
  if (v >= 2) return { ok: false, why: WALLMAP.has(cy * NAVC + cx) ? '이미 방벽이 있다' : '시설·요새와 겹친다', x, y };
  if (hazAt(x, y, 0)) return { ok: false, why: '위험 지대', x, y };
  { const ro = railOccupied(x, y, 22); if (ro) return { ok: false, why: ro, x, y }; }
  if (!S.player._down && Math.abs(P.x - x) < 25 + 14 && Math.abs(P.y - y) < 25 + 14) return { ok: false, why: '플레이어 위치', x, y };
  for (const s of S.sectors) for (const n of s.nests) if (n.alive && d2(x, y, n.x, n.y) < 120 * 120) return { ok: false, why: '군락과 너무 가깝다', x, y };
  if (S.scrap < bCost(d) + (extraCost || 0)) return { ok: false, why: '고철 부족', x, y };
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
  const b = G.build, w = screenToWorld(INPUT.mx, INPUT.my), cx = cellX(w.x), cy = cellY(w.y);
  const cells = b.drag ? wallLine(b.drag[0], b.drag[1], cx, cy) : [[cx, cy]];
  let cost = 0, n = 0;
  return cells.map(([x, y]) => { const r = wallCheck(b.k, x, y, cost, n); if (r.ok) { cost += bCost(STRUCTS[b.k]); n++; } return r; });
}
function placeWalls() {
  const plan = wallPlan(); let n = 0;
  for (const r of plan) { if (!r.ok) continue; S.scrap -= bCost(STRUCTS[G.build.k]); if (STRUCTS[G.build.k].mat) matPay(STRUCTS[G.build.k].mat); const s = addStruct(G.build.k, r.x, r.y, 'field', -1); s.hp = structMaxHp(s); n++; WALLMAP.set(r.cy * NAVN + r.cx, s); NAVD[r.cy * NAVN + r.cx] = 2; }
  G.navDirty = true;
  if (n) { SFX.play('build'); addFx('ring', plan[plan.length - 1].x, plan[plan.length - 1].y, 30, '#ffd36a'); }
  else { const bad = plan.find(r => !r.ok); if (bad) notifyOnce('bf' + bad.why, '설치 불가: ' + bad.why, 'warn'); }
  G.build.drag = null;
}
function tryPlace(wx, wy) {
  const k = G.build.k, r = buildCheck(k, wx, wy);
  if (!r.ok) { notifyOnce('bf' + r.why, '설치 불가: ' + r.why, 'warn'); return; }
  S.scrap -= bCost(STRUCTS[k]); if (STRUCTS[k].mat) matPay(STRUCTS[k].mat);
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
  else if (p.kind === 'civ') body.innerHTML = civPanelHtml(p.data);
  else if (p.kind === 'deep') body.innerHTML = deepPanelHtml(p.data);
  else if (p.kind === 'cab') body.innerHTML = cabPanelHtml(p.data);
  else if (p.kind === 'outpost') { if (!S.sectors[p.data].outpost || S.sectors[p.data].outpost.state !== 'active') return closePanel(); body.innerHTML = outpostPanelHtml(p.data); }
  body.querySelectorAll('[data-act]').forEach(b => b.onclick = () => { panelAct(b.dataset.act, b.dataset.v); });
  body.querySelectorAll('select[data-sel]').forEach(el => el.onchange = () => { if (G.panel) { G.panel.data[el.dataset.sel] = el.value; renderPanel(); } });
}
// 투자액: 건설비 + (이관 전) 개별 강화비 + 특화 개조비. 연구로 오른 구조 등급은 무료이므로 포함하지 않는다.
function invested(s) { if (s.free) return 0; const c = STRUCTS[s.type].cost; let t = c + (s.modPaid || 0); for (let l = 1; l < (s.lvL || 1); l++) t += Math.round(c * UPG_COST[l]); return t; }
function frameRes(s) { const c = STRUCTS[s.type].cat; return s.type === 'lab' ? ['lab2', 'lab3'] : c === 'sup' ? ['f_frame2', 'f_frame3'] : c === 'prod' ? ['i_frame2', 'i_frame3'] : ['d_frame2', 'd_frame3']; }
function modCost(s) { const d = STRUCTS[s.type]; return { sc: Math.round(d.cost * 0.5), m: upgMats(s, 2) }; }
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
  h += `</div>`;
  // 구조 등급: 개별 레벨업 없음 — 연구소 연구로 같은 종류 시설 전체(기존·신규)가 함께 오른다
  if (!s.wreck) {
    const fr = frameRes(s), nx = fr.find(id => !RS(id));
    h += `<p class="dsc">구조 등급 <b>Lv${s.lv}</b>${s.lvL > 1 && s.lvL >= s.lv && rStructLv(s.type) < s.lvL ? ' (이관 보존)' : ''} — ${nx ? `다음 등급: 연구 「${RESEARCH[nx].name}」 (${LAB_FIELDS[RESEARCH[nx].field].name})` : '최대 등급'}</p><div class="acts">`;
    if (d.mods && d.mods.length) {
      if (s.lv >= 2) { const mc = modCost(s), ok = S.scrap >= mc.sc && matOk(mc.m), mt = Object.keys(mc.m).length ? ' + ' + matTxt(mc.m) : '';
        d.mods.forEach(m => { const on = s.mod === m.id; h += `<button data-act="mod" data-v="${m.id}" ${ok && !on ? '' : 'disabled'} class="up${on ? ' on' : ''}">${on ? '✓ ' : ''}특화 · ${m.name} <i>${on ? '장착 중' : mc.sc + mt}</i><em>${m.desc}</em></button>`; }); }
      else h += `<p class="dsc">특화 개조(${d.mods.map(m => m.name).join(' / ')})는 구조 Lv2부터 선택할 수 있다.</p>`;
    }
    if (s.type === 'lab') {
      h += `<p class="dsc" style="flex-basis:100%">분야 전공 장비: 이 연구소가 고른 분야의 연구 속도 +${RS('lab3') ? 40 : 25}% (무료 · 언제든 변경)</p>`;
      for (const f of FIELD_ORDER) { const on = (s.field || '') === f; h += `<button data-act="lfield" data-v="${f}" class="up${on ? ' on' : ''}" ${on ? 'disabled' : ''} style="--c:${LAB_FIELDS[f].col}">${on ? '✓ ' : ''}${LAB_FIELDS[f].name}</button>`; }
      if (s.field) h += `<button data-act="lfield" data-v="">전공 해제</button>`;
    }
  } else h += '<div class="acts">';
  if (CRAFT_ORDER.includes(s.type) && !s.wreck) h += `<button data-act="craft" class="up">제작 화면 열기 <i>[F]</i></button>`;
  h += `</div>`;
  // 포탑 모듈 (Lv3 공격·방어·지원 시설)
  if (!s.wreck && d.cat !== 'wall' && d.cat !== 'prod') {
    if (s.lv < 3) h += `<p class="dsc">포탑 모듈: 구조 Lv3에서 1칸 개방 (연구 「${RESEARCH[frameRes(s)[1]].name}」 · 모듈은 부품 조립 공장/던전/보스 전리품).</p>`;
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
  // 회수: 개조 버튼과 멀리 떨어진 별도 영역 + 두 번 눌러야 실행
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
    ${cctvBtn('F')}
  </div>
  <h4>탄약 보급 (고철) <small>보통탄 — 구경별 총이 같은 보유량을 함께 쓴다</small></h4><div class="acts">${AMMO_ORDER.map(a => `<button data-act="ammo" data-v="${a}" ${S.scrap < AMMO_BUY[a] ? 'disabled' : ''}>${AMMO[a].name} +${AMMO[a].pack} (보유 ${S.inv.ammo[a]}) <i>${AMMO_BUY[a]}</i><em>${AMMO[a].desc}</em></button>`).join('')}</div>
  ${(() => { const L = faXAmmoList(); return L.length ? `<h4>특수 탄종 보급 (고철) <small>가진 총의 구경만 · 무기고에서 탄종을 바꿔 장전</small></h4><div class="acts">${L.map(x => { const A = ammoLabel(x.key), c = FA_LOAD_BUY[x.load]; return `<button data-act="ammoX" data-v="${x.key}" ${S.scrap < c ? 'disabled' : ''}><span style="color:${A.col}">${A.name}</span> +${FA_LOAD_PACK[x.load]} (보유 ${S.inv.ammoX[x.key.slice(2)] || 0}) <i>${c}</i><em>${FA_LOAD[x.load].desc}</em></button>`; }).join('')}</div>` : '<p class="dsc">특수 탄종(철갑 · 확장 · 아음속 · 슬러그)은 해당 구경의 실총을 가지고 있으면 여기서 보급할 수 있다.</p>'; })()}`;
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
  return h + '</div>' + vehFortHtml() + arcFortHtml();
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
  <div class="acts"><button data-act="orepair" data-v="${i}" ${o.hp >= OUTPOST_HP || S.scrap < c ? 'disabled' : ''}>거점 수리 <i>${c}</i></button><button data-act="colony">주민 관리 (C)</button>${cctvBtn(o.id || 'O' + i)}</div>
  ${baseBeaconSectionHtml(o)}
  ${travelHtml({ kind: 'outpost', i })}`;
}
function panelAct(act, v) {
  if (act.startsWith('civ:')) return civAct(act.slice(4), v);
  if (act.startsWith('cab:')) return cabAct(act.slice(4), v);
  if (act.startsWith('deep:')) return deepAct(act.slice(5), v);
  const p = G.panel;
  if (act === 'cctv') return openCctv(v);
  if (beaconAct(act, v)) return;
  if (p && p.kind === 'struct' && tcmdAct(act, v)) { saveGame(true); renderPanel(); return; }
  if (act === 'repair') { const s = p.data, c = repairCost(s); if (S.scrap < c) return; S.scrap -= c; if (s.wreck && STRUCTS[s.type].cat === 'wall') G.navDirty = true; s.wreck = false; s.hp = structMaxHp(s); SFX.play('build'); }
  else if (act === 'mod') { // 특화 개조: 구조 Lv2(연구) 이상에서 선택 · 교체 가능
    const s = p.data, d = STRUCTS[s.type], mc = modCost(s); if (s.lv < 2 || s.mod === v || !d.mods.some(m => m.id === v) || S.scrap < mc.sc || !matOk(mc.m)) return;
    const before = structMaxHp(s); S.scrap -= mc.sc; matPay(mc.m); s.modPaid = (s.modPaid || 0) + mc.sc; s.mod = v; const after = structMaxHp(s); if (after > before) s.hp += after - before; s.hp = Math.min(s.hp, after);
    SFX.play('build'); addFx('ring', s.x, s.y, 50, '#ffd36a'); G.pwT = 0;
  }
  else if (act === 'lfield') { const s = p.data; if (s.type !== 'lab') return; s.field = v || null; SFX.play('pick'); }
  else if (act === 'recycle') {
    const s = p.data;
    if (G.recycleArm !== s.id || G.t - G.recycleT > 3) { G.recycleArm = s.id; G.recycleT = G.t; renderPanel(); return; }
    S.scrap += Math.floor(invested(s) * (s.wreck ? 0.25 : 0.6)); S.structs.splice(S.structs.indexOf(s), 1); G.navDirty = true; G.recycleArm = null; closePanel(); saveGame(true); return;
  }
  else if (act === 'craft') { openCraft(p.data); return; }
  else if (act === 'tm') { installTmod(p.data, +v); return; }
  else if (act === 'untm') { removeTmod(p.data); return; }
  else if (act === 'ammo') { buyAmmo(v); return; }
  else if (act === 'ammoX') { buyAmmoX(v); return; }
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
    if (S.fortress.carrier) return notify('캐리어 항해 중에는 공명 도약을 쓸 수 없다.', 'warn');
    const f = S.fortress; f.route = []; f.tx = f.ty = null;
    let best = null; for (const [dx, dy] of [[320, 0], [-320, 0], [0, 300], [0, -300], [340, 240], [-340, 240]]) { const x = o.x + dx, y = o.y + dy; let ok = true; for (let yy = y - FORT_HH; yy <= y + FORT_HH && ok; yy += 40) for (let xx = x - FORT_HW; xx <= x + FORT_HW; xx += 40) if (NAVS[cellY(yy) * NAVC + cellX(xx)]) { ok = false; break; } if (ok) { best = { x, y }; break; } }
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
  if (G.up) return upInteract();
  if (G.cab) return cabInteract();
  let best = null, bd = 1e12;
  const cand = (x, y, r, label, act, hold) => { const dd = d2(x, y, P.x, P.y); if (dd < r * r && dd < bd) { bd = dd; best = { x, y, label, act, hold }; } };
  if (G.ride) { civRideInteract(cand); return best; }
  if (G.carrierRide) { carrierInteractRide(cand); return best; }
  if (G.dive) { diveInteracts(cand); return best; }
  const f = S.fortress;
  if (Math.abs(P.x - f.x) < FORT_HW + 90 && Math.abs(P.y - f.y) < FORT_HH + 90) { best = { x: f.x, y: f.y, label: '[F] 요새 관리', act: () => openPanel('fort') }; bd = 90 * 90; }
  const ps0 = sectorIdx(P.x, P.y), pgx = ps0 % GW, pgy = (ps0 / GW) | 0; // 플레이어 주변 3×3 영토만
  for (let gy = Math.max(0, pgy - 1); gy <= Math.min(GH - 1, pgy + 1); gy++) for (let gx = Math.max(0, pgx - 1); gx <= Math.min(GW - 1, pgx + 1); gx++) {
    const i = gy * GW + gx, s = S.sectors[i]; if (!s || s.owner === 'sea') continue;
    const o = s.outpost;
    if (o && o.state === 'active') cand(o.x, o.y, 140, '[F] 거점 관리 · 빠른 이동', () => openPanel('outpost', i));
    else if (!SECTORS[i].city && !s.nests.some(n => n.alive) && i !== CORE_SECTOR && (S.story.ch > 0 || (S.story.step === 'core' && i === proBase()))) {
      const c = o ? OUTPOST_REBUILD : OUTPOST_COST;
      cand(s.site.x, s.site.y, 120, `[F] ${o ? '거점 재건' : '고정 거점 건설'} (고철 ${c})`, () => buildOutpost(i));
    }
    for (const c of s.caches) if (!c.done) cand(c.x, c.y, 80, '[F] 폐허 탐색 (유지)', () => startChannel(1.3, '폐허 탐색 중…', () => lootCache(c, i)), true);
    if (s.survivor && s.survivor.state === 'waiting') cand(s.survivor.x, s.survivor.y, 80, '[F] 생존자 구조 (유지)', () => startChannel(2, '생존자 구조 중…', () => rescue(s, i)), true);
  }
  if (S.bases) for (const b of S.bases) if (b.state === 'active') cand(b.x, b.y, 140, `[F] ${baseName(b)} 관리`, () => openPanel('base', b.id));
  storyInteracts(cand);
  tpoiInteracts(cand); terrWevInteracts(cand);
  dungeonWorldInteracts(cand);
  buildingWorldInteracts(cand);
  wevInteracts(cand);
  linkInteracts(cand);
  civInteracts(cand); carrierInteracts(cand); vehInteracts(cand); diveInteracts(cand);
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
  if (typeof vehCargoAdd === 'function') vehCargoAdd(i);
  const sc = Math.round(randi(40, 90) * (c.hidden ? 2 : 1) * (PK('golddune') ? 1.08 : 1)); S.scrap += sc * G.ps.scrapMul;
  let extra = '';
  const relics = Object.keys(RELICS).filter(r => !S.relics.includes(r));
  if (relics.length && Math.random() < (c.hidden ? 0.45 : 0.2)) { const r = pick(relics); S.relics.push(r); refreshStats(); extra = `, 유물 「${RELICS[r].name}」`; }
  else { const m = c.hidden ? { crystal: 2, alloy: 2 } : { alloy: 1, crystal: 1 }; matGive(m); extra = `, 연구 재료 ${matTxt(m)}`; } // (경험치 대신) 연구 재료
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
  else { const r = addResident(null, null, null, true); startEscort(r, null); logEvent(`${SECTORS[i].name}에서 ${r.name} 구조 — ${JOBS[r.job].name}. 가까운 기지까지 데려가면 그곳에 정착한다.`, 'good'); radio('lumen', `${r.name} 구조 확인. 지휘관님을 따라갑니다 — 요새나 거점 가까이 데려가면 그 기지에 배치됩니다.`); }
  SFX.play('level'); saveGame(true);
}

// ---------- 세계 지도 ----------
function openMap(sel) {
  if (G.dg) { notify('지하에서는 세계 지도를 볼 수 없다 — 미니맵에 던전 구조가 표시된다.', 'info'); return; }
  G.mapOpen = true; G.mapSel = sel ?? sectorAt(S.player.x, S.player.y); G.mapPick = null;
  if (G.mapZ === undefined) G.mapZ = 5;
  const c = sectorCenter(G.mapSel); G.mapCx = c.x; G.mapCy = c.y;
  renderMap(); $('map').classList.add('show');
}
function closeMap() { G.mapOpen = false; $('map').classList.remove('show'); }
function renderMap() {
  const c = $('mapcv'); G.mapWinCur = mapWin(); drawWorldMapTo(c.getContext('2d'), c.width, { sel: G.mapSel, win: G.mapWinCur });
  const i = G.mapSel, s = S.sectors[i], m = SECTORS[i], P = S.player;
  const fs = sectorAt(S.fortress.x, S.fortress.y);
  const known = s.seen;
  const cc0 = sectorCenter(i), far = Math.max(Math.abs(cc0.x - S.fortress.x), Math.abs(cc0.y - S.fortress.y)) > 90 * SECT, pfar = Math.max(Math.abs(cc0.x - P.x), Math.abs(cc0.y - P.y)) > 90 * SECT;
  const route = far || m.sea ? null : routeBetween(S.fortress.x, S.fortress.y, cc0.x, cc0.y, true);
  const proute = pfar || m.sea ? null : routeBetween(P.x, P.y, cc0.x, cc0.y);
  const areg = m.sea ? null : ATLAS.regionAt(cc0.x, cc0.y), acity = m.city ? ATLAS.CITIES.find(c => c.id === m.city) : null;
  const alive = s.nests.filter(n => n.alive).length;
  const ow = m.city ? '도시 (' + (CIV_ST_NAME[cityState(m.city)] || '') + ')' : { player: '아군 영토', neutral: '확보 가능', enemy: '적 영역', sea: '해역' }[s.owner];
  const relay = m.relay ? `<div class="row"><span>중계 장치</span><b>${RELAYS[m.relay].name} — ${{ unknown: '미발견', found: '발견', weak: '군락 약화', guardian: '수호자', ready: '가동 대기', done: '복구 완료' }[S.story.relays[m.relay].st]}</b></div>` : '';
  const pts = proute ? proute.filter(p => !p.tunnelExit) : null;
  $('mapside').innerHTML = `<h3>${m.name}</h3>
    <p class="dsc">${BIOMES[m.biome].name} · ${m.region === 'center' ? '중앙 영역' : m.region === 'core' ? '핵심 위험 영역' : m.region === 'frontier' ? '미개척 변경' : m.region === 'far' ? '변경 오지' : '외곽 영역'} — ${BIOMES[m.biome].fx}</p>
    <div class="row"><span>위치</span><b>${m.sea ? '바다 · ' + ({ coast: '연안', shelf: '대륙붕', deep: '심해', abyssal: '심연', trench: '해구' }[m.zone] || '') + ' ' + m.depth + 'm' : ATLAS.CONT_NAME[areg.cont] + ' · ' + areg.name}</b></div>
    ${areg ? regSideHtml(areg.id) : ''}
    ${acity ? `<div class="row"><span>도시</span><b>${acity.name} — ${acity.spec}</b></div>` : ''}
    <div class="row"><span>상태</span><b>${m.sea ? '해역 (육상 이동 불가)' : known ? ow : '미탐사'}</b></div>
    <div class="row"><span>위협</span><b>${known ? Math.round(s.threat) : '?'}</b></div>
    ${known ? `<div class="row"><span>군락 · 폐허</span><b>${alive} · ${s.caches.filter(c => !c.done).length}</b></div>` : ''}
    ${relay}
    ${recruitInfoHtml(i)}
    <div class="row"><span>지휘관 경로</span><b>${pfar ? '원거리 (' + Math.round(Math.hypot(cc0.x - P.x, cc0.y - P.y) / 1000) + 'k)' : pts ? Math.round(routeLength(pts, P.x, P.y) / 10) + 'm' + (pts.some(p => p.tunnel) ? ' (지하 통로 경유)' : '') : '경로 없음'}</b></div>
    <div class="acts">
      <button id="trkbtn">이 영토 추적 (경유점 표시)</button>
      <button id="mvbtn" ${route && i !== fs && known ? '' : 'disabled'}>요새를 이 영토로 이동 <i>${route ? Math.round(routeLength(route, S.fortress.x, S.fortress.y) / 10) + 'm' : '불가'}</i></button>
    </div>
    <p class="dsc">${m.sea ? '바다 — 요새는 바스티온 캐리어로만 건널 수 있다.' : far ? '너무 먼 곳 — 요새는 한 번에 최대 90영토(약 180k)까지 경로를 잡는다. 중간 지점을 거쳐 이동하라.' : !known ? '미탐사 지역에는 요새를 보낼 수 없다. 직접 가거나 정찰병을 보내라.' : !route ? '요새가 지날 수 있는 고개가 없다 (요새는 지하 통로를 쓸 수 없다).' : '요새는 산맥의 고개를 따라 천천히 이동하며, 이동 중에는 정박 효과가 없다.'}</p>
    ${ddPanelHtml()}
    <h4>적 적응 분석</h4><ul>${G.intel.map(x => `<li>${esc(x)}</li>`).join('')}</ul>
    <h4>유물 (${S.relics.length})</h4><ul>${S.relics.map(r => `<li><b>${RELICS[r].name}</b> — ${RELICS[r].desc}</li>`).join('') || '<li>없음</li>'}</ul>
    <h4>도감</h4><ul class="codex">${Object.keys(ENEMIES).map(k => { const cc = S.codex[k]; return cc ? `<li><b>${ENEMIES[k].name}</b> 처치 ${cc.kills} — ${ENEMIES[k].desc}</li>` : `<li class="unk">??? (미발견)</li>`; }).join('')}</ul>
    <h4>통계</h4><p class="dsc">처치 ${S.stats.kills} · 전투 불능 ${S.stats.deaths} · 시설 손실 ${S.stats.structLost} · 거점 함락 ${S.stats.outLost} · 요새 대파 ${S.stats.fortDown} · 구조 ${S.stats.rescued} · 상실 ${S.stats.lost} · ${Math.floor(S.time / 60)}분</p>`;
  $('trkbtn').onclick = () => { const cc = sectorCenter(i); const tgt = m.relay ? poiOf('relay', m.relay) : s.outpost ? s.outpost : cc; trackTarget(tgt.x, tgt.y, m.name, false); renderMap(); };
  const mb = $('mvbtn'); if (mb) mb.onclick = () => { const cc = sectorCenter(i); const t = s.outpost && s.outpost.state === 'active' ? { x: s.outpost.x + 300, y: s.outpost.y } : findFortSpot(cc.x, cc.y); if (orderFortress(t.x, t.y)) { notify(`요새가 ${m.name}(으)로 이동을 시작했다.`, 'info'); closeMap(); } };
  mapPickDecorate(); regBind($('mapside'));
  $('maplog').innerHTML = S.log.slice(0, 40).map(l => `<li class="${l.kind}"><time>${Math.floor(l.t / 60)}:${String(l.t % 60).padStart(2, '0')}</time>${esc(l.text)}</li>`).join('');
}
function findFortSpot(x, y) {
  for (let r = 0; r < 800; r += 80) for (let k = 0; k < 8; k++) {
    const a = k / 8 * TAU, px = x + Math.cos(a) * r, py = y + Math.sin(a) * r; let ok = true;
    for (let yy = py - FORT_HH; yy <= py + FORT_HH && ok; yy += 40) for (let xx = px - FORT_HW; xx <= px + FORT_HW; xx += 40) if (!inNavWin(xx, yy) || NAVS[cellY(yy) * NAVC + cellX(xx)] || waterAt(xx, yy) || hazAt(xx, yy)) { ok = false; break; }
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
      <td>${r.escort ? '<i>인솔 중</i>' : ''}<select data-r="${r.id}" data-f="home" ${r.state === 'expedition' || r.escort ? 'disabled' : ''} ${r.escort ? 'style="display:none"' : ''}>${homes.map(x => `<option value="${x}" ${String(r.home) === String(x) ? 'selected' : ''} ${String(r.home) !== String(x) && homeCount(x) >= homeSlots(x) ? 'disabled' : ''}>${homeName(x)}</option>`).join('')}</select></td>
      <td>${STATE_NAME[r.state] || r.state}${r.state === 'injured' || r.state === 'healing' ? ' ' + Math.ceil(r.injT) + 's' : ''}</td>
      <td><button class="btn sm" data-comp="${r.id}" ${r.state === 'expedition' || r.escort || (!r.comp && compList().length >= COMP_MAX) ? 'disabled' : ''} title="기술: ${COMP_SKILL[r.job].name} — ${COMP_SKILL[r.job].desc}">${r.comp ? '돌려보내기' : '데려가기'}</button> <button class="btn sm" data-esc="${r.id}" ${r.state === 'expedition' || r.comp ? 'disabled' : ''} title="지휘관을 따라오게 한다 — 다른 기지 가까이 데려가면 그곳에 정착">${r.escort ? '인솔 중지' : '인솔'}</button></td></tr>`).join('') + '</table>';
  } else {
    const scouts = C.residents.filter(r => r.job === 'scout');
    if (!scouts.length) h += '<p class="unk">정찰병이 없다. 주민 탭에서 직업을 정찰병으로 바꿔라.</p>';
    const fs0 = sectorAt(S.fortress.x, S.fortress.y), fgx = fs0 % GW, fgy = (fs0 / GW) | 0, opts = []; for (let y = Math.max(0, fgy - 12); y <= Math.min(GH - 1, fgy + 12); y++) for (let x = Math.max(0, fgx - 12); x <= Math.min(GW - 1, fgx + 12); x++) { const i = y * GW + x; if (i === fs0) continue; ensureSector(i); if (!SECTORS[i].sea) opts.push(i); } opts.sort((a, b) => S.sectors[b].seen - S.sectors[a].seen || Math.hypot(a % GW - fgx, (a / GW | 0) - fgy) - Math.hypot(b % GW - fgx, (b / GW | 0) - fgy)); opts.length = Math.min(opts.length, 160);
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
    else { const v = sel.value === 'f' ? 'f' : +sel.value; if (homeCount(v) >= homeSlots(v)) return; r.home = v; r._wr = null; r._path = null; r._tg = null; if (r._x === undefined) { const hp = homePos(v); r._x = hp.x; r._y = hp.y; } else if (!r.comp) r.state = 'move'; notify(`${r.name} → ${homeName(v)} (걸어서 이동)`, 'info'); }
    saveGame(true); renderColony();
  });
  $('cbody').querySelectorAll('[data-comp]').forEach(b => b.onclick = () => { const r = C.residents.find(x => x.id === +b.dataset.comp); toggleCompanion(r); saveGame(true); renderColony(); });
  $('cbody').querySelectorAll('[data-esc]').forEach(b => b.onclick = () => {
    const r = C.residents.find(x => x.id === +b.dataset.esc); if (!r) return;
    if (r.escort) { // 인솔 중지: 원래 기지(자리가 없으면 요새)로 걸어 돌아간다
      const back = r.escort.from != null && residentHomes().some(h => String(h) === String(r.escort.from)) ? r.escort.from : 'f';
      delete r.escort; r.home = homeCount(back) < homeSlots(back) ? back : residentHomes().find(h => homeCount(h) < homeSlots(h)) ?? 'f'; r.state = 'move'; r._wr = null;
      notify(`${r.name} → ${homeName(r.home)}(으)로 돌아간다`, 'info');
    } else { startEscort(r, r.home); notify(`${r.name}이(가) 지휘관을 따라온다 — 다른 기지 가까이 가면 그곳에 정착한다.`, 'info'); }
    saveGame(true); renderColony();
  });
  $('cbody').querySelectorAll('[data-scout]').forEach(b => b.onclick = () => { const r = C.residents.find(x => x.id === +b.dataset.scout); dispatchScout(r, +$('ssec' + r.id).value); saveGame(true); renderColony(); });
}

// ---------- 버전 · 패치 노트 (일시 정지 화면 아래) ----------
// GAME_VER 는 sw.js VERSION('bz-' + GAME_VER)과 같이 올린다.
const GAME_VER = '2026-12-24d5';
const PATCH_NOTES = [
  { v: '2026-12-24d5', items: [
    '투명벽 정리: 얼음 첨탑 · 수정 · 기둥 · 랜드마크 · 도시 성벽이 그림보다 넓게 막던 것을 그림 밑동에 맞췄다. 총알도 같은 모양에 막힌다',
    '그림 없이 막기만 하던 「관측소」 랜드마크에 그림을 넣었다',
    '갈대는 헤치고 지나갈 수 있다. 연못의 깊은 물은 못 들어가는 경계가 보인다. 바닷가는 그려진 물가까지 걸어갈 수 있다',
  ] },
  { v: '2026-12-24d4', items: [
    '본편 시네마틱 16편: 착륙과 요새의 각성, 해린과의 첫 만남, 세 번째 신호, 플랫폼 0, 군락의 심장, 봉인의 진실, ORPHEUS 와 LUMEN 의 대화 등',
    '결말 4종마다 다른 후일담 — 심장 · 세력 · 태오 · 지역 이야기 결과에 따라 내용이 달라진다',
    '본편의 빈 곳을 채우는 대화 3편과 기록 2개, 새 인물 서진(보급 책임자)',
    '지역 흔적 64개: 지역마다 있는 탐험 지점을 열 때마다 그 지역의 흔적을 하나씩 찾는다 (일지 「기록」)',
    '일지(J) 「메인 스토리」에서 장면 다시 보기 — 이전 저장에서 이미 지나온 장면과 결말 후일담도 볼 수 있다. 클릭/Space 다음, Esc 건너뛰기',
    '고침: 군락의 심장 · 1장 정책을 고르기 직전에 게임을 끄면 선택 창이 다시 열리지 않던 문제, 심장 안정화 뒤 태오의 말을 LUMEN 이 하던 문제',
  ] },
  { v: '2026-12-23d3', items: [
    '지역 이야기 16편: 1장부터 새 지역에 들어가면 무전이 오고, 기록 확인 → 현장 복구(수리 또는 군락 제거) → 인물을 만나 선택(A/B)으로 이어진다. 선택은 한 번뿐이다',
    '선택에 따라 현장 모습 · 불빛 · 사람이 영구히 달라지고 실제 효과도 남는다 (도시 치안 유지, 노선 보호, 자원 생산, 배 속도 등)',
    '지역 특전 16개: 지역 이야기를 끝내면 해금 · 연구(T) 「지역 특전」 탭에서 3개까지 장착 (요새 가까이에서만 교체, 연구로 슬롯 +1)',
    '도트 컷씬 16편(선택별로 다른 결말 장면) — 클릭/Space 다음 장면, Esc 건너뛰기, 일지(J)에서 다시 보기',
    '지도(M) 지역 정보에 공략 상태 · 선택 · 복구 시설 · 특전 표시, 일지(J)에 지역별 기록 정리',
    '이전 저장은 그대로 이어지고, 지역 이야기는 처음 상태로 시작한다',
  ] },
  { v: '2026-12-23d2', items: [
    '이동수단이 투하 기술이 되었다: [K] 를 누르고 마우스로 자리를 지정하면 하늘에서 내려온다 (자전거 12초 · 오토바이 25초 · 정찰 차량 40초 · 장갑 수송차 70초)',
    '다른 곳에 다시 쓰면 이전 이동수단은 사라지고 화물은 새 이동수단으로 옮겨진다 · 떨어진 자리의 적은 피해를 받고 밀려난다 · 대파되면 재정비 시간 2배',
    '요새 [이동수단]에 투하 재정비 단축 개조 추가 (설계도 · 개발 · 보유한 이동수단은 그대로)',
    '수정: 이동수단을 타고 건물에 들어갔다 나오면 이동수단이 사라지던 문제 (이미 사라진 것도 다시 부를 수 있다)',
    '수정: 1장 끝 일지 제목이 「2장 · 반전」으로 잘못 적히던 것을 「1장 · 반전」으로',
    '수정: 동료 · 인솔 주민이 건물 밖에 나타나거나 벽 밖으로 밀려나던 문제',
  ] },
  { v: '2026-12-23d1', items: [
    '효과음 정리: 아이템 줍기 · 고철 · 거래 · 완료 · 임무 갱신 · 회복 · 무전 · 경보 · 부활 · 메뉴 누름 등 맑은 종소리와 멜로디처럼 들리던 소리를 천 스치는 소리 · 탁한 쇳소리 · 낮은 울림으로 교체',
    '요새 일제 포격: 경보음 대신 함포 소리 — 포문이 크게 터지는 포성 · 떨어지는 포탄 · 땅을 울리는 착탄',
    '최종전 3단계: 단말을 안정화하는 동안 근처 군락이 새 적을 내보내지 않는다 (파상 공세는 그대로)',
  ] },
  { v: '2026-12-23c9', items: [
    '음악 전면 재편곡: 신나는 박자를 빼고 낮은 울림 · 먼 피아노 · 불협화음 위주의 음산한 분위기로. 음 사이의 빈 곳을 늘렸다',
    '탐험 · 도시 · 지하 · 심해 · 이동 중에는 곡이 끝나면 25~50초 동안 환경음만 들린다 (전투 직후에도 잠깐 조용해진다)',
    '음악 크기를 전체적으로 이전의 약 60%로 낮췄다',
  ] },
  { v: '2026-12-23c8', items: [
    '음악 11곡 추가: 타이틀 · 황무지 · 설원과 숲 · 도시와 기지 · 전투 · 보스 · ORPHEUS · 심해 · 지하와 건물 · 열차와 배 · 엔딩. 상황에 따라 부드럽게 바뀐다 (승리 · 전투 불능 · 도시 발견은 짧은 곡)',
    '효과음 전면 교체: 총 종류별 총성(소음기 포함) · 탄피 · 재장전 · 걸림 · 명중 · 몬스터 울음과 죽는 소리 · 폭발 · 발소리(흙 · 눈 · 포장 · 철판) 등 50종. 멀수록 작고 좌우 방향이 들린다',
    '환경음 11종: 바람 · 눈보라 · 화산 · 숲 · 도시 · 바다 · 심해 · 동굴 · 열차 · 배 · 차량 엔진',
    '설정: 음악 · 효과음 · 환경음 크기를 따로 조절',
    '최종전 3단계: 단말 조작이 한 대만 맞아도 취소되던 것을 다른 장치처럼 지연되게, 몰려오는 적은 동시에 14마리까지',
    '저장 이전 보완: 땅에 떨어뜨려 둔 옛 마법 장비도 실총으로 바뀐다 (그 근처에 가면 화면이 멈추던 문제 수정)',
  ] },
  { v: '2026-12-23c7', items: [
    '캐릭터 그림 전면 교체: 몬스터 15종 · 네스트 · 파쇄자 · 균열 여왕 · 수호자 3종 · 장 보스 4종 · 심해 생물 5종 · 드론 · ORPHEUS 방어기',
    '사람 그림 전면 교체: 지휘관(방어구 11종 · 배낭 4종이 각각 다른 모습) · 주민 8직업(얼굴과 머리 4가지)',
    '움직임: 몬스터 다리가 실제로 움직인 거리만큼 걷고 멈추면 멈춘다 · 플라이어 날갯짓 · 주민과 지휘관 걸음 · 망토 펄럭임',
    '장 보스는 부위가 부서지면 그 부위의 그림이 사라진다',
  ] },
  { v: '2026-12-23c6', items: [
    '전투 불능: 쓰러지면 바로(0.6초) 가장 가까운 기지 — 거점 또는 이동 요새 — 에서 일어난다. 화면이 늘 이동 요새로 끌려가던 문제 수정',
    '항구: 화면을 확대하면 부두가 통째로 사라지던 문제 수정',
    '항구 도로: 안벽 뒤에 항만 도로를 놓고 시내 진입로 · 시가지 길 · 국도가 모두 여기서 만난다 — 안벽 밑으로 파고들거나 비스듬히 겹치던 길, 안벽과 겹치던 건물 · 바위 정리',
    '여객선 · 화물선: 접안 머리와 나란히 옆구리를 대고 선다 · 서 있을 때 물살이 부두 위에 그려지지 않는다',
    '접안 머리와 안벽 전체를 걸을 수 있다 (전에는 가운데만 걸을 수 있고 나머지는 보이지 않는 벽이었다)',
    '시가지 도로: 바다 앞이나 교차로 너머로 짧게 삐져나온 둥근 끝 정리, 막다른 끝은 방호 울타리',
    '육지 위에 서던 등대 제거 · 관리자 단추가 지역 이름을 가리지 않게 왼쪽 아래로 이동',
  ] },
  { v: '2026-12-23c5', items: [
    '승차권: 기차만으로 갈 수 있는 역만 판다 — 중간에 배를 자동으로 타는 일이 없다. 배 구간이 섞인 옛 표는 운임 전액 환불',
    '빠른 진행(×3) → 건너뛰기: 열차 · 여객선 · 항모에서 [Enter] 또는 화면 단추로 도착까지 바로. 환승도 이어서 건너뛴다. 게임 시간은 그만큼 흐르고, 적이 가까이 있으면 쓸 수 없다',
    '열차 노선 띠: 지금 타는 구간만, 겹치지 않는 역 이름만 큰 글씨 두 줄로 표시',
    '열차 안: 작업칸(정밀 조율 — 총 피해 +4% / 방어구 피해 감소 +2%p, 3단계까지 · 이동 중 탄약과 소모품 생산) · 오락칸(사격 연습 · 카드 짝 맞추기) · 화부 일(성공하면 그 구간 속도 +35%) 추가',
    '여객선 안으로 들어갈 수 있다: 후미 갑판(낚시) · 라운지 · 식당 · 작업실 · 조타실(선장)',
    '마법 장비 삭제: 가지고 있던 마법 장비 · 설계도는 실제 총기로, 정수는 공명 결정으로 바뀌고 관련 연구 재료는 돌려받는다',
    '역: 모든 역의 앞뒤 선로를 곧게 — 승강장이 선로와 늘 나란하고 분기는 승강장 밖에서 갈라진다. 종착역은 승강장 끝에 차막이',
    '도시 도로: 역을 뚫고 지나가던 대로를 없애고 선로와 나란한 격자 도로로 다시 짬 · 외곽은 국도와 연결 · 건물이 승강장을 덮던 것 수정',
    '건널목: 도로가 선로를 건너는 곳에 포장판 · 정지선 · 경보등 · 차단기(열차가 오면 내려온다) · 고속도로는 고가로 넘는다 · 선로와 비스듬히 겹치던 국도는 직각으로 건넌다',
    '항구: 아르카 부두가 육지 안쪽에 있던 것을 바닷가로 옮김 · 여객선이 잔교 위에 올라앉던 것 수정 · 선로와 도로 위 폐차 제거 · 막다른 골목 끝은 방호 울타리',
    '오류 수정: 거점 보스의 졸개가 집결 지점에 도착하면 빈 땅을 공격하다 매 프레임 오류가 나 적들이 멈추던 문제',
    '이야기: 중계 장치 기동은 맞아도 취소되지 않고 늦어지기만 한다 · 2장 목표가 가장 가까운 공명 첨탑 → 핵 순서로 안내',
  ] },
  { v: '2026-12-23c4', items: [
    '철도 다리: 물 위 선로를 실제 판형 거더교처럼 — 260 간격 콘크리트 교각(물결) · 어두운 상판 · 레일 아래 세로보 · 양쪽 점검 통로(그레이팅) · 주형 · 난간',
    '난이도 (직접 플레이 점검 결과): 영토 위협이 시간만 지나도 10분 만에 100 까지 차올라 1장 중계 지역이 도착 전부터 최대 난이도였음 → 자연 증가는 [기본 위협 + 10 + 진행 단계 × 8] 까지만, 넘으면 천천히 내려옴 (사망 · 대이동 · 거점 함락으로는 여전히 오름)',
    '난이도: 같은 영토에서 연달아 쓰러지면 매번 위협 +10 · 인근 군락 강화가 쌓여 악순환 → 같은 영토는 10분에 한 번만 적용',
    '프롤로그: 군락 확장 · 대이동이 첫 기지 바로 옆에 네스트를 심어 방어전이 시작하자마자 무너지던 문제 → 프롤로그 중 첫 기지 주변(1.5 영토)에는 새 군락이 생기지 않음. 이미 생긴 저장은 그대로 두고 목표가 그 네스트를 먼저 가리킴 (해린 안내)',
    '프롤로그: 방어전 실패 후 거점 체력이 1 이라 수리 없이 재도전하면 즉시 다시 실패 → 재도전 시 해린이 거점을 최소 60% 로 응급 보강 · 손에 든 총 보통탄이 30 미만이면 30 으로 채움',
  ] },
  { v: '2026-12-22c3', items: [
    '선로 분기점: 지선이 본선을 가로지르던 모양 → 실제 분기기처럼 본선과 같은 방향으로 접해서 출발해 길게 벌어지며 갈라짐 · 본선 곡선을 더 촘촘히 그려 꺾임 없앰 (열차도 이 곡선을 따라 달림)',
    '도로 다리: 물 위를 지나는 길에 콘크리트 상판 · 양쪽 철제 난간(기둥 포함) · 180 마다 교각 · 물 위 그림자를 그림 — 난간은 물 위와 양끝 진입부에만',
  ] },
  { v: '2026-12-22c2', items: [
    '철도망을 한국 철도처럼 다시 놓음: 긴 간선을 먼저 깔고 지선은 간선을 함께 타다가 분기역에서 갈라짐(경부선 · 호남선처럼) — 같은 곳으로 가는 선로가 두 줄로 나란히 생기지 않음',
    '선로 모양: 4 km 격자 계단 · 직각 꺾임 · 작은 삼각 고리 없앰 → 골짜기를 따라 도는 큰 곡선, 분기점은 Y자로 매끄럽게 갈라짐, 중간역에서 되돌아 나가는 긴 막다른 선로 대부분 없앰(반도 끝 역은 지선으로 남김)',
    '노선 · 도시역 · 이름 있는 역 · 노선 상태(파손 · 수리)는 그대로, 중간역은 새 선로를 따라 다시 배치',
    '도로망 전부 잇기: 34 km 넘게 떨어진 외딴 마을 무리가 따로 놀던 길을 가장 가까운 간선에 이음 · 역 한가운데서 끊기던 길은 역 앞(광장 바깥)으로 지나가고, 선로 건너편 길은 승강장 끝 건널목으로 돌아감 · 강 · 바닷목은 다리로 이어 그림(걸어서 건널 수 있음) → 대륙마다 도로 한 덩어리, 철도 한 덩어리(작은 섬은 배로)',
    '이전 저장: 옛 중간역으로 가던 승차권은 운임을 돌려주고 무효 처리 · 새 선로 · 역 위에 있던 거점 · 시설은 기존 규칙대로 옆으로 옮김',
  ] },
  { v: '2026-12-22c1', items: [
    '열차 대기 삭제: 승차권을 사면 그 자리에서 바로 열차가 서고, 타는 즉시 출발 — 중간 정차 없이 목적지(환승역)까지 한 구간 최대 2분 30초, 환승도 기다리지 않음. 시간표 · 빠른 대기 없음',
    '레거시 궤도차 · 궤도역 폐지 — 옛 북부 · 남부 궤도선은 그리지 않고, 그 자리에도 거점 · 시설을 지을 수 있음 (지형 · 기지 위치는 그대로, 저장 기록 보존)',
    '농지 다듬기: 영토 바닥 전체가 경작지 흙, 밭은 두렁만 사이에 두고 빈틈없이 붙은 필지 — 밀밭(바람 자국) · 채소 고랑 · 열매 달린 과수원 · 물 댄 논 · 비닐하우스 · 갈아엎은 밭, 같은 작물이 여러 필지로 이어짐',
    '농지에 방풍림 · 용수로 · 농가 마당(사일로 · 건초 더미 · 울타리) 추가, 농지대 안의 빈 영토 줄임',
    '한국식 도로망: 고속도로(큰 도시 · 주요 역을 잇는 간선, 4차로) → 국도(역 마을 · 면 소재지끼리) → 지방도 계층, 산 · 물을 돌아가는 곡선 경로 · 같은 구간은 한 도로로 합침',
    '도로 표시: 고속도로 · 국도 노란 중앙 복선 · 흰 가장자리 실선 · 고속도로 흰 차선 점선, 마을 길 노란 중앙 점선 — 교차로 안에는 선을 긋지 않음',
    '막다른 길 정리: 아무 데도 이어지지 않는 길 토막은 잘라내고, 간선과 나란히 달리는 마을 길은 두지 않음 · 교외 · 마을 · 광산이 도심 · 간선 도로와 이어지게 연결로 보강',
    '새 지역: 산업단지(울타리 친 공장 부지 · 탱크 · 컨테이너 · 굴뚝) · 해안 발전소 지대(냉각탑 · 굴뚝 · 변전소 · 석탄 야적장 · 송전탑)',
    '광산 다듬기: 노천 구덩이 계단식 벽 · 나선형 운반로 · 덤프트럭 · 굴착기 · 컨베이어 · 광석 더미 · 침전지',
    '항구 다듬기: 콘크리트 안벽 · 갠트리 크레인 · 컨테이너 야적장 · 방현재 · 계선주 · 조명 달린 잔교 · T자 접안 머리 · 방파제와 등대(물 위에만) · 정박한 어선',
    '선로 끝(종착역 너머)에 차막이(흙둔덕 · 범퍼 · 빨간 등)',
    '역이 도로를 덮지 않게: 고속도로 · 국도 · 마을 길이 역사 · 승강장 · 역 광장 위를 지나지 않음',
    '투명벽 수정: 도시 대로 · 간선 도로 · 철로가 물 칸 위로 그려진 곳은 다리처럼 지나갈 수 있음 (길은 보이는데 막히던 곳) · 협곡 가장자리를 어둡게 · 점선 테두리로 표시',
    '관리자 「전 지도 공개」가 옛 블록만 밝히던 것 수정 — 1,000 km 세계 전체를 밝힘 (관리자 저장 슬롯에만 기록)',
    '도로망 생성 시간 단축 (약 1.7초 → 1초 미만)',
  ] },
  { v: '2026-12-22b1', items: [
    '농지 확대: 3×3 영토 단위로 이어진 농지대 + 도시마다 교외 바깥 12 km 근교 농지대 — 농로가 공용 차선 위 격자로 이웃 농지와 이어지고, 영토 전체를 반듯한 밭(밀 · 채소 · 과수원 · 논 · 건조 작물)으로 채움 · 농지 영토 약 1.8배',
    '광산 확대: 3×3 영토 단위 광산 지구 · 노천 구덩이 더 크게(최대 두 개) · 선광 부지 · 운반로 · 폐석 더미 · 광산 영토 약 2.9배',
    '건물 계단 · 엘리베이터: [F] 범위 70 → 125, 옆의 상자 · 바닥 물품보다 먼저 잡힘 (계단 가까이 서면 항상 계단) — 전에는 계단 바로 위에 서야 했고 옆 물건이 [F]를 가로챘음',
    '도로가 만나고 겹치는 곳을 한 도로처럼: 모든 도로를 층별로(보도 → 테두리 → 포장면 → 중앙선) 한꺼번에 그려 경계선이 남지 않음 · 교차로 안 중앙선 비움 · 같은 선 위 도로는 점선이 정확히 겹침 · 마을 큰길과 연결로가 같은 폭으로 곧게 이어짐',
  ] },
  { v: '2026-12-22a1', items: [
    '도로망: 도시 · 주요 역을 잇는 간선 도로 + 약 22 km 격자 국도 — 지도에 회색 선으로 표시',
    '토지 이용: 영토마다 도심(바둑판 도로 · 블록마다 건물) · 교외 주택가 · 역 마을 · 교차로 마을 · 농지(밭 · 논 · 과수원) · 광산(노천광) · 공업 지대 · 관측 기지 · 고대 유적 — 간선 → 작은 도로 → 건물 순서로 배치, 건물 · 밭은 도로 · 선로 · 물 · 서로와 겹치지 않음. 건물은 모두 들어가 수색 가능',
    '영토 이름 옆에 쓰임새 표시 (예: [도심] [농지])',
    '에코 외항(에스카르 동해안) 신설 + 에코 항만선 · 중앙해 직항로. 서부 항로는 아르카 → 남부 군도까지',
    '배는 기다리지 않고 바로 출항: 부두에서 행선지를 고르면 그 자리에서 떠난다 · 운임 없음 · 한 항해 최대 2분(110초) — 승차권의 바다 구간도 바로 출항 · 무료',
    '도시 대폭 확대: 도시마다 둘레 시가지가 인구만큼 이어짐(가장자리에서 3 km + √인구×100 — 철혈시 약 19 km · 잔향시 약 16 km · 소항구 약 6 km), 그 바깥 6 km 교외 · 영토 이름에 「○○ 시가지/교외」 표시 · 지도에 시가지 범위 · 블록마다 건물 최대 4채(영토당 평균 약 25채)',
    '도로 겹침 제거: 간선은 시가지 안으로 들어가지 않고(바둑판 길이 대신), 나란히 겹치는 간선은 하나로 · 작은 길은 간선 옆을 달리지 않고 T자로 만남 · 연결로는 공용 차선(도심 바둑판과 같은 선)으로만 달려 이웃 연결로와 합쳐짐',
    '항로가 해변 · 모래톱을 가로지르지 않게: 배 폭만큼 깊은 물로만 곧게',
    '역 배치를 실제 철도처럼: 분기점 환승역 + 약 15 km 간격, 랜드마크 · 평지 우선, 역 이름 = 그 영토 지명',
    '선로 · 궤도선 · 역 · 물 위에 있던 거점 자리 · 거점 · 시설 · 비콘 · 요새를 바로 옆 빈 땅으로 옮김 (지운 것 없음) · 바다 위 거점 깃발 제거',
    '레거시 궤도차: 반대편 역을 발견하지 않아도 이동 (도착하면 발견)',
    '원거리 적 축소: 스피터는 기본 적에서 빠지고 특수 개체로 — 플레이어 근처 동시 2마리까지',
  ] },
  { v: '2026-12-21e1', items: [
    '기차역 32 → 약 300개: 기존 선로 위에 중간역(간이역 · 신호역 · 마을역 …) 추가 — 정차 7초. 레거시 개척지에는 두지 않음',
    '목적지 승차권: 어느 역에서든 발견하지 않은 역까지 포함한 모든 역을 골라 이동 — 환승 · 바다 건너 여객선 구간까지 자동 승차 · 하차, 승차 중 빠른 진행 ×3, 대기 중 빠른 대기 ×8',
    '지도에 모든 역 표시 (승차권 목적지 · 환승역은 분홍)',
    '선로 · 역 위에는 거점 · 시설 · 방벽 · 비콘을 지을 수 없고, 요새 정박 지점이 선로 위면 바로 옆 빈 땅으로 옮김',
    '기존 저장에서 새 중간역 자리에 이미 지은 기지 · 시설이 있으면 그 중간역만 폐쇄 (플레이어 것은 옮기거나 지우지 않음)',
  ] },
  { v: '2026-12-21d1', items: [
    '바다 건너 목표 안내: 같은 땅의 항구 → 여객 항로 → 도착 항구 순으로 안내 (해안선으로 잘못 안내하던 문제 수정). HUD에 승선 · 하선 안내',
    '1장 수호자 첫 처치 시 자동차(정찰 차량) 설계도 지급 (이미 잡은 저장도 1회 지급)',
    '탄약 이름을 현재 구경 체계로 정리 (소구경 보통탄 · 대구경 보통탄 · 12게이지 벅샷 · 특수 화기탄)',
    '요새 보급 · 탄약 공장에서 가진 총 구경의 특수 탄종(철갑 · 확장 · 아음속 · 슬러그) 보급 · 생산',
    '무기 제작소에서 실총으로 바뀐 옛 무기 계열 7종 제거',
    '관리자 모드(?admin=1, 별도 저장 슬롯) 추가',
  ] },
  { v: '2026-12-21c2', items: ['오토바이: [L] 니트로 · 달리는 중 25% 회피', '장갑 수송차: [L] 박격포 일제 사격 · 정차 중 체력 회복(이동 보급소)'] },
  { v: '2026-12-21c1', items: [
    '철도 22개 노선 · 공유 복선(겹침 없음) · 모든 정차역에 역 건물 · 매표 창구', '기차 탑승 장면이 보이도록 (전망 객차 · 속도 · 다음 역 HUD)',
    '객차 내부(식당칸 · 정비칸 · 차장 · 소포 의뢰) · 잠수함 내부(기관실 · 선원실 · 조종실)', '새 게임은 자전거로 시작 · 다른 이동수단은 설계도 → 요새에서 개발 (이전 저장의 정찰 차량은 유지)',
    '버린 물건이 바로 다시 주워지지 않게', '마법 장비 추가 하향 (피해 약 −33%)', '잠수정 · 잠수부 그림 개선',
  ] },
  { v: '2026-12 초', items: ['총기 개편: 실총 24종 · 부품 107종 · 구경 · 탄종 · 무기고', '지하 통로 · 원격 CCTV · 연구 14종 · 몬스터 강화 곡선', '세계 재구성(100만 단위 세계 · 도시 · 철도 · 항로 · 심해 · 2부 스토리)'] },
];
function verHtml() {
  return `<div class="verbox"><div><b>BASTION ZERO</b> 버전 ${GAME_VER} · 저장 형식 v${SAVE_VERSION}${typeof IS_ADMIN !== 'undefined' && IS_ADMIN ? ' · <b style="color:#ff7ad9">관리자 모드</b>' : ''}</div>
    <details><summary>패치 노트</summary>${PATCH_NOTES.map(n => `<h5>${n.v}</h5><ul>${n.items.map(t => `<li>${esc(t)}</li>`).join('')}</ul>`).join('')}</details></div>`;
}
// ---------- 메뉴 · 설정 ----------
function openPause() { G.pauseOpen = true; $('pause').classList.add('show'); renderSettings(); renderKeySettings(); $('confirmnew').style.display = 'none'; if ($('verinfo')) $('verinfo').innerHTML = verHtml(); }
function closePause() { G.pauseOpen = false; $('pause').classList.remove('show'); }
function toggleHelp(v) { $('help').classList.toggle('show', v); }
function renderSettings() {
  $('settings').innerHTML = `
    <div class="srow"><span>커서 크기</span>${[[24, '작게'], [32, '보통'], [44, '크게']].map(([v, n]) => `<button class="sbtn ${SETTINGS.cursorSize === v ? 'on' : ''}" data-cs="${v}">${n}</button>`).join('')}</div>
    <div class="srow"><span>고대비 커서</span><button class="sbtn ${SETTINGS.hcCursor ? 'on' : ''}" id="s_hc">${SETTINGS.hcCursor ? '켜짐' : '꺼짐'}</button></div>
    <div class="srow"><span>시스템 커서 사용</span><button class="sbtn ${SETTINGS.sysCursor ? 'on' : ''}" id="s_sys">${SETTINGS.sysCursor ? '켜짐' : '꺼짐'}</button></div>
    <div class="srow"><span>소리 전체</span><button class="sbtn ${SFX.on ? 'on' : ''}" id="s_snd">${SFX.on ? '켜짐' : '꺼짐'}</button></div>${sndSettingsHtml()}
    <div class="srow"><span>튜토리얼 안내 카드 · 도움말</span><button class="sbtn ${SETTINGS.tutor !== false ? 'on' : ''}" id="s_tutor">${SETTINGS.tutor !== false ? '켜짐' : '꺼짐'}</button></div>
    <div class="srow"><span>첫 기지 방어전 자동 시작 (준비 90초)</span><button class="sbtn ${SETTINGS.proAuto ? 'on' : ''}" id="s_pauto">${SETTINGS.proAuto ? '켜짐' : '꺼짐'}</button></div>`;
  $('settings').querySelectorAll('[data-cs]').forEach(b => b.onclick = () => { SETTINGS.cursorSize = +b.dataset.cs; saveSettings(); applyCursorSettings(); renderSettings(); });
  $('s_hc').onclick = () => { SETTINGS.hcCursor = !SETTINGS.hcCursor; saveSettings(); applyCursorSettings(); renderSettings(); };
  $('s_sys').onclick = () => { SETTINGS.sysCursor = !SETTINGS.sysCursor; saveSettings(); applyCursorSettings(); renderSettings(); };
  $('s_snd').onclick = () => { SFX.on = !SFX.on; SETTINGS.sound = SFX.on; saveSettings(); renderSettings(); };
  sndSettingsBind($('settings'));
  $('s_tutor').onclick = () => { SETTINGS.tutor = SETTINGS.tutor === false; saveSettings(); renderSettings(); };
  $('s_pauto').onclick = () => { SETTINGS.proAuto = !SETTINGS.proAuto; saveSettings(); renderSettings(); if (typeof proOn === 'function' && proOn('defense') && !G.proDef && !S.story.defFail) G.proDefT = proAutoT(); };
}
