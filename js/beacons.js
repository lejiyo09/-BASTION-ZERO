// ===== 거점 비콘 (기지별 지휘 비콘) =====
// 거점마다 비콘 1개 (강화 시 2개). 지휘관의 개인 비콘(E)과는 별개로 유지된다.
// 데이터: base.beacons = [{ beaconId, baseId, x, y, radius, assignedTurretIds, targetPriority, markedTargetId, active, mode, relay }]
//   mode: 'defend' 위치 방어(반경 안의 적 우선) · 'zone' 공격 구역(반경 밖의 적은 쏘지 않는다)
//   relay: 원소 중계(지휘관 주 원소 + 비콘 피해 보너스를 연결 포탑에 전달)
//   targetPriority: 연결 포탑의 기본 우선순위 (포탑 자체 설정이 있으면 그쪽 우선)
//   markedTargetId: 집중 사격 대상 (적은 저장되지 않으므로 실행 중에는 _mark 로 참조)

const BEACON_R = 320, BEACON_LINK = 700, BEACON_UP_COST = 200;
const BMODE = { defend: '위치 방어', zone: '공격 구역' };
function bcR(bc) { return bc.radius * (PK('isles') ? 1.12 : 1); } // 등대 신호망 특전
function baseBeacons(b) { b.beacons = b.beacons || []; b.bslots = b.bslots || 1; return b.beacons; }
function allBaseBeacons() { const a = []; for (const b of allBases()) for (const bc of baseBeacons(b)) a.push(bc); return a; }
function beaconById(id) { for (const b of allBases(true)) for (const bc of (b.beacons || [])) if (bc.beaconId === id) return bc; return null; }
function beaconBase(bc) { return baseById(bc.baseId); }
function beaconName(bc) { const b = beaconBase(bc); return `${b ? baseName(b) : '거점'} 비콘 ${bc.beaconId.split('-').pop()}`; }
// 포탑 → 연결된 거점 비콘 (활성 · 거점 가동 · 교란 아님)
function linkedBeacon(s) {
  if (G._blv !== G.t) { G._blv = G.t; G._bl = new Map(); for (const b of allBases()) for (const bc of (b.beacons || [])) if (bc.active && !(bc.jamT > 0)) for (const id of bc.assignedTurretIds) G._bl.set(id, bc); }
  const bc = G._bl.get(s.id); if (!bc) return null;
  bc.name = beaconName(bc); bc.r = bcR(bc);
  return bc;
}
// turretTarget 보조: 집중 표적 · 공격 구역 · 위치 방어
function beaconMarkFor(s, range, air) {
  const bc = linkedBeacon(s); if (!bc || !bc._mark) return null;
  const m = bc._mark;
  if (m.dead || d2(m.x, m.y, bc.x, bc.y) > (bcR(bc) + 600) ** 2) { bc._mark = null; bc.markedTargetId = null; return null; }
  if (m.under || (m.air && !air) || d2(s.x, s.y, m.x, m.y) > (range + m.r) ** 2) return null;
  return m;
}
function beaconScore(s, e, score) {
  const bc = linkedBeacon(s); if (!bc) return score;
  const inside = d2(e.x, e.y, bc.x, bc.y) < bcR(bc) * bcR(bc);
  if (bc.mode === 'zone' && !inside) return null;      // 공격 구역 밖: 사격 금지
  return inside ? score - 1e7 : score;
}

// ---------- 생성 · 이동 · 강화 ----------
function startBeaconPlace(baseId, beaconId) {
  const b = baseById(baseId); if (!b) return;
  if (!beaconId && baseBeacons(b).length >= b.bslots) { notify('비콘 슬롯이 가득 찼다. 거점 패널에서 슬롯을 확장하라.', 'warn'); return; }
  closePanel(); G.build = null; G.basePlace = false;
  G.beaconPlace = { baseId, beaconId };
  notify(`비콘 ${beaconId ? '이동' : '설치'} — 거점에서 ${BEACON_LINK} 안을 좌클릭 · 우클릭/Esc 취소`, 'info');
}
function beaconPlaceCheck(x, y) {
  const pl = G.beaconPlace, b = pl && baseById(pl.baseId);
  if (!b || b.state !== 'active') return { ok: false, why: '거점이 없다' };
  if (d2(x, y, b.x, b.y) > BEACON_LINK * BEACON_LINK) return { ok: false, why: `거점에서 ${BEACON_LINK} 이내에만` };
  if (hazAt(x, y, 10) || navAt(x, y) === 1) return { ok: false, why: '설치할 수 없는 지형' };
  { const ro = railOccupied(x, y, 30); if (ro) return { ok: false, why: ro }; }
  return { ok: true };
}
function placeBaseBeacon(x, y) {
  const r = beaconPlaceCheck(x, y), pl = G.beaconPlace;
  if (!r.ok) { notifyOnce('bcp' + r.why, '비콘 설치 불가: ' + r.why, 'warn'); return; }
  const b = baseById(pl.baseId), list = baseBeacons(b);
  let bc = pl.beaconId ? beaconById(pl.beaconId) : null;
  if (bc) { bc.x = x; bc.y = y; }
  else {
    S.bcSeq = (S.bcSeq || 0) + 1;
    bc = { beaconId: `${b.id}-K${S.bcSeq}`, baseId: b.id, x, y, radius: BEACON_R, assignedTurretIds: [], targetPriority: null, markedTargetId: null, active: true, mode: 'defend', relay: false };
    list.push(bc);
    // 반경 안 포탑 자동 연결 (다른 비콘에 연결되지 않은 것)
    const taken = new Set(allBaseBeacons().flatMap(o => o.assignedTurretIds));
    for (const s of S.structs) if (!s.wreck && isTurret(s) && !taken.has(s.id) && d2(s.x, s.y, x, y) < BEACON_LINK * BEACON_LINK) bc.assignedTurretIds.push(s.id);
  }
  G.beaconPlace = null; G._blv = -1;
  addFx('ring', x, y, bcR(bc), '#9cffb0'); SFX.play('build');
  notify(`${beaconName(bc)} ${pl.beaconId ? '이동' : '설치'} — 연결 포탑 ${bc.assignedTurretIds.length}기`, 'good');
  saveGame(true);
  openPanel('beacon', bc.beaconId);
}
function beaconLinkTurret(s, bc) {
  for (const o of allBaseBeacons()) o.assignedTurretIds = o.assignedTurretIds.filter(id => id !== s.id);
  if (bc) bc.assignedTurretIds.push(s.id);
  G._blv = -1;
}
// 보스 공격 등으로 교란
function jamBaseBeacon(bc, t) { bc.jamT = Math.max(bc.jamT || 0, t); G._blv = -1; addFx('ring', bc.x, bc.y, 90, '#ff5a3a'); notify(`${beaconName(bc)} 교란 — ${t}초 동안 연결 해제`, 'warn'); }
function updateBaseBeacons(dt) {
  for (const b of allBases()) for (const bc of (b.beacons || [])) {
    if (bc.jamT > 0) bc.jamT -= dt;
    bc.assignedTurretIds = bc.assignedTurretIds.filter(id => S.structs.some(s => s.id === id));
  }
}

// ---------- 그리기 ----------
function drawBaseBeacons(c, v) {
  if (G.dg || G.ib || G.up) return;
  const sel = G.panel && G.panel.kind === 'beacon' ? beaconById(G.panel.data) : null;
  const ss = typeof selTurret === 'function' ? selTurret() : null, sLink = ss ? linkedBeacon(ss) : null;
  for (const bc of allBaseBeacons()) {
    if (bc.x < v.x0 - bc.radius || bc.x > v.x1 + bc.radius || bc.y < v.y0 - bc.radius || bc.y > v.y1 + bc.radius) continue;
    const on = bc.active && !(bc.jamT > 0), col = !on ? '#888' : bc.mode === 'zone' ? '#ffb347' : '#9cffb0', focus = bc === sel || bc === sLink;
    c.strokeStyle = on ? hexA(col, focus ? 0.7 : 0.28) : 'rgba(140,140,140,0.25)'; c.lineWidth = focus ? 2.5 : 1.5; c.setLineDash(bc.mode === 'zone' ? [4, 6] : [14, 10]); c.lineDashOffset = -G.t * 20;
    c.beginPath(); c.arc(bc.x, bc.y, bcR(bc), 0, TAU); c.stroke(); c.setLineDash([]); c.lineDashOffset = 0;
    // 비콘 기둥
    c.fillStyle = '#2a2f33'; c.fillRect(bc.x - 4, bc.y - 30, 8, 30); c.fillStyle = '#1a1d20'; c.beginPath(); c.ellipse(bc.x, bc.y, 12, 6, 0, 0, TAU); c.fill();
    c.globalCompositeOperation = 'lighter'; glow(c, bc.x, bc.y - 32, 12 + Math.sin(G.t * 5) * 3, hexA(col, on ? 0.8 : 0.3)); c.globalCompositeOperation = 'source-over';
    if (bc.relay && on) { c.strokeStyle = hexA(ELEM[mainElem()].color, 0.8); c.lineWidth = 2; c.beginPath(); c.arc(bc.x, bc.y - 32, 9, 0, TAU); c.stroke(); }
    if (focus || bc.jamT > 0) {
      for (const id of bc.assignedTurretIds) { const s = S.structs.find(x => x.id === id); if (!s) continue; c.strokeStyle = hexA(col, 0.6); c.lineWidth = 1.5; c.beginPath(); c.moveTo(bc.x, bc.y - 20); c.lineTo(s.x, s.y); c.stroke(); }
      c.font = 'bold 11px "Noto Sans KR",sans-serif'; c.textAlign = 'center'; c.lineWidth = 3; c.strokeStyle = 'rgba(0,0,0,0.85)';
      const t = `${BMODE[bc.mode]}${bc.relay ? ' · 원소 중계' : ''}${bc.targetPriority ? ' · ' + TPRIO[bc.targetPriority] : ''}${bc.jamT > 0 ? ' · 교란 ' + Math.ceil(bc.jamT) : ''}${!bc.active ? ' · 정지' : ''}`;
      c.strokeText(t, bc.x, bc.y - 44); c.fillStyle = col; c.fillText(t, bc.x, bc.y - 44);
    }
    if (bc._mark && !bc._mark.dead) { const e = bc._mark; c.strokeStyle = '#ff5a3a'; c.lineWidth = 2; c.setLineDash([6, 5]); c.beginPath(); c.moveTo(bc.x, bc.y - 30); c.lineTo(e.x, e.y); c.stroke(); c.setLineDash([]); c.beginPath(); c.arc(e.x, e.y, e.r + 14, 0, TAU); c.stroke(); }
  }
  if (G.beaconPlace) {
    const w = screenToWorld(INPUT.mx, INPUT.my), r = beaconPlaceCheck(w.x, w.y), b = baseById(G.beaconPlace.baseId);
    if (b) { c.strokeStyle = 'rgba(156,255,176,0.35)'; c.lineWidth = 2; c.setLineDash([8, 8]); c.beginPath(); c.arc(b.x, b.y, BEACON_LINK, 0, TAU); c.stroke(); c.setLineDash([]); }
    c.strokeStyle = r.ok ? '#9cffb0' : '#ff5a4a'; c.lineWidth = 2.5; c.beginPath(); c.arc(w.x, w.y, BEACON_R, 0, TAU); c.stroke();
    c.font = 'bold 13px "Noto Sans KR",sans-serif'; c.textAlign = 'center'; c.lineWidth = 3; c.strokeStyle = '#000';
    const t = r.ok ? '비콘 설치 (좌클릭)' : '설치 불가: ' + r.why; c.strokeText(t, w.x, w.y - 40); c.fillStyle = r.ok ? '#bfffbf' : '#ffb0a0'; c.fillText(t, w.x, w.y - 40);
  }
}
function beaconAt(x, y) { for (const bc of allBaseBeacons()) if (d2(x, y, bc.x, bc.y - 14) < 22 * 22) return bc; return null; }

// ---------- 패널 ----------
function baseBeaconSectionHtml(b) {
  const list = baseBeacons(b);
  let h = `<h4>거점 비콘 (${list.length}/${b.bslots})</h4><div class="acts">`;
  for (const bc of list) h += `<button data-act="bcopen" data-v="${bc.beaconId}">${esc(beaconName(bc))} <i>${bc.active ? BMODE[bc.mode] : '정지'}</i><em>연결 포탑 ${bc.assignedTurretIds.length}기${bc.relay ? ' · 원소 중계' : ''}</em></button>`;
  if (list.length < b.bslots) h += `<button data-act="bcnew" data-v="${b.id}">비콘 설치 <i>무료</i><em>거점 ${BEACON_LINK} 이내 · 반경 안 포탑 자동 연결</em></button>`;
  if (b.bslots < 2) h += `<button data-act="bcslot" data-v="${b.id}" ${S.scrap < BEACON_UP_COST ? 'disabled' : ''} class="up">비콘 슬롯 확장 (2개) <i>${BEACON_UP_COST}</i></button>`;
  return h + '</div>';
}
function beaconPanelHtml(bc) {
  const b = beaconBase(bc), m = bc._mark && !bc._mark.dead ? bc._mark : null;
  return `<h3>${esc(beaconName(bc))}</h3>
  <p class="dsc">거점 지휘 비콘 — 연결된 포탑의 우선순위 · 집중 사격 · 위치 방어 · 원소 중계 · 공격 구역을 지휘한다. 지휘관의 개인 비콘(E)과는 별개다.</p>
  <div class="row"><span>비콘 ID</span><b>${bc.beaconId}</b></div>
  <div class="row"><span>소속 거점</span><b>${b ? esc(baseName(b)) : '-'}</b></div>
  <div class="row"><span>상태</span><b>${!bc.active ? '정지' : bc.jamT > 0 ? '교란 ' + Math.ceil(bc.jamT) + '초' : '가동'}</b></div>
  <div class="row"><span>반경</span><b>${Math.round(bcR(bc))}</b></div>
  <div class="row"><span>연결 포탑</span><b>${bc.assignedTurretIds.length}기</b></div>
  <div class="row"><span>집중 사격</span><b>${m ? ENEMIES[m.type].name + (m.elite ? ' (정예)' : '') : '없음 — 적을 우클릭해 지정'}</b></div>
  <h4>운용 방식</h4><div class="acts">${Object.keys(BMODE).map(k => `<button data-act="bcmode" data-v="${k}" ${bc.mode === k ? 'disabled' : ''}>${BMODE[k]}<em>${k === 'defend' ? '반경 안의 적을 최우선으로 사격' : '반경 밖의 적은 사격하지 않는다 (매복 · 화력 집중)'}</em></button>`).join('')}
    <button data-act="bcrelay">원소 중계 ${bc.relay ? '끄기' : '켜기'}<em>연결 포탑이 지휘관의 주 원소로 사격하고 비콘 피해 보너스를 받는다</em></button></div>
  <h4>연결 포탑 기본 우선순위</h4><div class="acts">${['none'].concat(TPRIO_ORDER.filter(k => k !== 'beacon')).map(k => `<button data-act="bcprio" data-v="${k}" ${(bc.targetPriority || 'none') === k ? 'disabled' : ''}>${k === 'none' ? '포탑 설정 따름' : TPRIO[k]}</button>`).join('')}</div>
  <h4>관리</h4><div class="acts">
    <button data-act="bclinkall">반경 ${BEACON_LINK} 안 포탑 모두 연결</button>
    <button data-act="bcunlink">연결 모두 해제</button>
    ${m ? '<button data-act="bcunmark">집중 사격 해제</button>' : '<button data-act="bcauto">가장 강한 적 집중 사격</button>'}
    <button data-act="bcmove">비콘 이동</button>
    <button data-act="bcact">${bc.active ? '비콘 정지' : '비콘 가동'}</button>
    <button data-act="bcdel" class="danger">비콘 철거</button></div>`;
}
// 포탑 패널: 거점 비콘 연결
function beaconLinkHtml(s) {
  const cur = linkedBeacon(s) || allBaseBeacons().find(bc => bc.assignedTurretIds.includes(s.id));
  const near = allBaseBeacons().filter(bc => d2(bc.x, bc.y, s.x, s.y) < BEACON_LINK * BEACON_LINK && bc !== cur);
  if (!cur && !near.length) return '<p class="dsc">근처에 거점 비콘이 없다 — 거점 패널에서 비콘을 설치하면 연결할 수 있다.</p>';
  return `<div class="acts">${cur ? `<button data-act="tbunlink">${esc(beaconName(cur))} 연결 해제</button>` : ''}${near.map(bc => `<button data-act="tblink" data-v="${bc.beaconId}">${esc(beaconName(bc))}에 연결</button>`).join('')}</div>`;
}
function beaconAct(act, v) {
  const p = G.panel;
  if (act === 'bcnew') { startBeaconPlace(v); return true; }
  if (act === 'bcopen') { openPanel('beacon', v); return true; }
  if (act === 'bcslot') { const b = baseById(v); if (!b || S.scrap < BEACON_UP_COST || (b.bslots || 1) >= 2) return true; S.scrap -= BEACON_UP_COST; b.bslots = 2; SFX.play('build'); notify(`${baseName(b)} 비콘 슬롯 2개로 확장`, 'good'); saveGame(true); renderPanel(); return true; }
  if (act === 'tblink' || act === 'tbunlink') { const s = p.data; beaconLinkTurret(s, act === 'tblink' ? beaconById(v) : null); saveGame(true); renderPanel(); return true; }
  if (!p || p.kind !== 'beacon') return false;
  const bc = beaconById(p.data); if (!bc) { closePanel(); return true; }
  if (act === 'bcmode') bc.mode = v;
  else if (act === 'bcrelay') bc.relay = !bc.relay;
  else if (act === 'bcprio') bc.targetPriority = v === 'none' ? null : v;
  else if (act === 'bclinkall') { for (const s of S.structs) if (!s.wreck && isTurret(s) && d2(s.x, s.y, bc.x, bc.y) < BEACON_LINK * BEACON_LINK && !bc.assignedTurretIds.includes(s.id)) beaconLinkTurret(s, bc); }
  else if (act === 'bcunlink') bc.assignedTurretIds = [];
  else if (act === 'bcunmark') { bc._mark = null; bc.markedTargetId = null; }
  else if (act === 'bcauto') { let best = null; for (const e of queryEnemies(bc.x, bc.y, bcR(bc) + 200, G.tmp3)) if (!e.dead && !e.under && (!best || e.hp > best.hp)) best = e; if (best) beaconMark(bc, best); else notify('비콘 반경 근처에 적이 없다.', 'info'); }
  else if (act === 'bcmove') { startBeaconPlace(bc.baseId, bc.beaconId); return true; }
  else if (act === 'bcact') bc.active = !bc.active;
  else if (act === 'bcdel') { const b = beaconBase(bc); if (b) b.beacons = b.beacons.filter(x => x !== bc); closePanel(); G._blv = -1; saveGame(true); return true; }
  G._blv = -1; saveGame(true); renderPanel(); return true;
}
function beaconMark(bc, e) { bc._mark = e; bc.markedTargetId = e.type + '@' + Math.round(e.x) + ',' + Math.round(e.y); addFx('ring', e.x, e.y, e.r + 16, '#ff5a3a'); notify(`${beaconName(bc)}: ${ENEMIES[e.type].name} 집중 사격 — 연결 포탑 ${bc.assignedTurretIds.length}기`, 'info'); }
// 우클릭 (비콘 패널이 열린 상태): 적 지정
function beaconRight(w) {
  const p = G.panel; if (!p || p.kind !== 'beacon') return false;
  const bc = beaconById(p.data); if (!bc) return false;
  const e = enemyAt(w.x, w.y); if (!e) return false;
  if (d2(e.x, e.y, bc.x, bc.y) > (bcR(bc) + 600) ** 2) { notify('비콘에서 너무 먼 적이다.', 'warn'); return true; }
  beaconMark(bc, e); renderPanel(); return true;
}
