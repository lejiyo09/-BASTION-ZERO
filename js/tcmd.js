// ===== 마우스 포탑 관리 =====
// 마우스를 올리면 외곽선, 좌클릭으로 선택(관리 패널), 선택한 포탑에서 적을 우클릭하면 집중 표적 지정.
// 우선순위: 가까운 적(기본) · 강한 적 · 정예/보스 · 빠른 적 · 비콘 표적
// 입력 우선순위: UI · 건설 미리보기 · 포탑 선택이 총기 사격보다 먼저 처리된다.

const TPRIO = { near: '가까운 적', strong: '강한 적', elite: '정예 · 보스', fast: '빠른 적', beacon: '비콘 표적' };
const TPRIO_ORDER = ['near', 'strong', 'elite', 'fast', 'beacon'];
const TPRIO_TAG = { strong: '강', elite: '정', fast: '속', beacon: '비' };
function isTurret(s) { const d = STRUCTS[s.type]; return !!d && (d.cat === 'atk' || d.cat === 'def') && !!d.range; }
function structAt(x, y, pad) {
  let best = null, bd = 1e12;
  for (const s of G.sGrid.query(x, y, 60 + (pad || 0), G.tmp3)) { const r = STRUCTS[s.type].r + 6 + (pad || 0), dd = d2(x, y, s.x, s.y); if (dd < r * r && dd < bd) { bd = dd; best = s; } }
  return best;
}
function enemyAt(x, y) {
  let best = null, bd = 1e12;
  for (const e of queryEnemies(x, y, 120, G.tmp3)) { if (e.dead || e.under || e.still) continue; const dd = d2(x, y, e.x, e.y); if (dd < (e.r + 18) ** 2 && dd < bd) { bd = dd; best = e; } }
  return best;
}
function selTurret() { return G.panel && G.panel.kind === 'struct' && S.structs.includes(G.panel.data) ? G.panel.data : null; }

// 우선순위 점수 (작을수록 먼저). turretTarget 에서 호출.
function tprioScore(s, e, dd) {
  const pr = s.prio || ((typeof linkedBeacon === 'function' && S.bases && linkedBeacon(s)) || {}).targetPriority || 'near';
  if (pr === 'strong') return -e.hp * 50 + dd * 0.001;
  if (pr === 'elite') return (e.elite || isBossE(e) ? -5e7 : 0) + dd;
  if (pr === 'fast') return -(ENEMIES[e.type].spd || 0) * (e._hasteT > 0 ? 1.3 : 1) * 1e4 + dd * 0.01;
  if (pr === 'beacon') { const b = turretBeacon(s); return (b && d2(e.x, e.y, b.x, b.y) < (b.r || G.ps.beaconR) ** 2 ? -5e7 : 0) + dd; }
  return dd;
}
// 지정 표적: 살아 있고 사거리 안이면 그 적을 쏜다. 죽거나 멀어지면 해제.
function tmarkTarget(s, range, air) {
  const m = s._mark; if (!m) return null;
  const dd = d2(s.x, s.y, m.x, m.y);
  if (m.dead || dd > (range + 420) ** 2) { s._mark = null; return null; }
  if (m.under || (m.air && !air) || dd > (range + m.r) ** 2) return null;
  return m;
}
function markTarget(s, e) {
  s._mark = e; addFx('ring', e.x, e.y, e.r + 16, '#ff5a3a');
  notify(`${STRUCTS[s.type].name}: ${ENEMIES[e.type].name} 집중 사격 지정 (처치하거나 멀어지면 해제)`, 'info');
}
// 포탑이 따르는 비콘: 연결된 거점 비콘(beacons.js) 또는 개인 비콘
function turretBeacon(s) {
  if (typeof linkedBeacon === 'function') { const b = linkedBeacon(s); if (b) return b; }
  return G.beacon && !(G.beacon.jamT > 0) && d2(s.x, s.y, G.beacon.x, G.beacon.y) < 650 * 650 ? { x: G.beacon.x, y: G.beacon.y, r: G.ps.beaconR, personal: true } : null;
}

// ---------- 입력 ----------
// mousedown(좌클릭)에서 사격보다 먼저 호출: 포탑/시설 위를 클릭하면 선택하고 true
function tcmdClick(w) {
  const s = structAt(w.x, w.y, 4); if (!s) return false;
  const P = S.player;
  if (d2(s.x, s.y, P.x, P.y) > 1100 * 1100) { notify('시설이 너무 멀다.', 'warn'); return true; }
  openPanel('struct', s); SFX.play('click');
  return true;
}
// 우클릭: 선택된 포탑이 있으면 적 표적 지정 → true
function tcmdRight(w) {
  const s = selTurret(); if (!s || !isTurret(s) || s.wreck) return false;
  const e = enemyAt(w.x, w.y); if (!e) return false;
  const range = STRUCTS[s.type].range + (s.lv - 1) * 20;
  if (d2(s.x, s.y, e.x, e.y) > (range + 420) ** 2) { notify('지정한 적이 포탑 사거리에서 너무 멀다.', 'warn'); return true; }
  markTarget(s, e); return true;
}

// ---------- 그리기 ----------
function drawTurretCmd(c) {
  if (G.dg || G.ib || G.up) return;
  const w = screenToWorld(INPUT.mx, INPUT.my);
  const hov = !G.build && !G.basePlace && !anyModal() ? structAt(w.x, w.y, 4) : null;
  G.hoverS = hov;
  const sel = selTurret();
  // 모든 포탑: 우선순위 · 정지 · 지정 표식
  for (const s of S.structs) {
    if (!s.prio && !s.off && !s._mark) continue;
    if (s.off) { c.font = 'bold 10px sans-serif'; c.textAlign = 'center'; c.fillStyle = '#ff8a7a'; c.fillText('정지', s.x, s.y + 32); }
    else if (TPRIO_TAG[s.prio]) { c.fillStyle = 'rgba(0,0,0,0.6)'; c.beginPath(); c.arc(s.x + 16, s.y - 16, 7, 0, TAU); c.fill(); c.font = 'bold 9px "Noto Sans KR",sans-serif'; c.textAlign = 'center'; c.fillStyle = '#ffd36a'; c.fillText(TPRIO_TAG[s.prio], s.x + 16, s.y - 13); }
    if (s._mark && !s._mark.dead) { c.strokeStyle = 'rgba(255,90,58,0.5)'; c.lineWidth = 1.5; c.setLineDash([4, 6]); c.beginPath(); c.moveTo(s.x, s.y); c.lineTo(s._mark.x, s._mark.y); c.stroke(); c.setLineDash([]); }
  }
  // 지정 표적 조준경
  const marked = new Set(); for (const s of S.structs) if (s._mark && !s._mark.dead) marked.add(s._mark);
  for (const e of marked) { const r = e.r + 12 + Math.sin(G.t * 6) * 2; c.strokeStyle = '#ff5a3a'; c.lineWidth = 2; c.beginPath(); c.arc(e.x, e.y, r, 0, TAU); c.stroke(); for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2; c.beginPath(); c.moveTo(e.x + Math.cos(a) * (r - 6), e.y + Math.sin(a) * (r - 6)); c.lineTo(e.x + Math.cos(a) * (r + 6), e.y + Math.sin(a) * (r + 6)); c.stroke(); } }
  // 마우스 오버 외곽선
  if (hov && hov !== sel) { const r = STRUCTS[hov.type].r + 8; c.strokeStyle = 'rgba(255,255,255,0.85)'; c.lineWidth = 2; c.beginPath(); c.arc(hov.x, hov.y, r, 0, TAU); c.stroke();
    c.font = 'bold 11px "Noto Sans KR",sans-serif'; c.textAlign = 'center'; c.lineWidth = 3; c.strokeStyle = 'rgba(0,0,0,0.85)'; const t = `${STRUCTS[hov.type].name} Lv${hov.lv}${hov.wreck ? ' · 파괴됨' : ''} — 클릭: 관리`; c.strokeText(t, hov.x, hov.y - r - 8); c.fillStyle = '#fff'; c.fillText(t, hov.x, hov.y - r - 8); }
  // 선택된 시설: 외곽선 · 사거리 · 비콘 연결선
  if (sel) {
    const d = STRUCTS[sel.type], r = d.r + 9;
    c.strokeStyle = '#ffd36a'; c.lineWidth = 3; c.beginPath(); c.arc(sel.x, sel.y, r, 0, TAU); c.stroke();
    if (d.range) { c.strokeStyle = sel.wreck ? 'rgba(255,90,74,0.5)' : 'rgba(255,211,106,0.45)'; c.lineWidth = 2; c.setLineDash([10, 8]); c.beginPath(); c.arc(sel.x, sel.y, d.range + (sel.lv - 1) * 20, 0, TAU); c.stroke(); c.setLineDash([]); }
    const b = isTurret(sel) ? turretBeacon(sel) : null;
    if (b) { c.strokeStyle = b.personal ? 'rgba(127,224,255,0.7)' : 'rgba(156,255,176,0.75)'; c.lineWidth = 2; c.beginPath(); c.moveTo(sel.x, sel.y); c.lineTo(b.x, b.y); c.stroke(); }
    if (sel.wreck) { c.font = 'bold 12px "Noto Sans KR",sans-serif'; c.textAlign = 'center'; c.fillStyle = '#ff8a7a'; c.fillText('파괴됨 — 패널에서 복구', sel.x, sel.y + r + 14); }
  }
}

// ---------- 패널 (structPanelHtml 에 추가되는 포탑 지휘 영역) ----------
function tcmdPanelHtml(s) {
  if (!isTurret(s) || s.wreck) return '';
  const b = turretBeacon(s), pr = s.prio || 'near', m = s._mark && !s._mark.dead ? s._mark : null;
  let h = `<h4>포탑 지휘</h4>
  <div class="row"><span>상태</span><b>${s.off ? '정지' : '가동'}</b></div>
  <div class="row"><span>우선순위</span><b>${TPRIO[pr]}</b></div>
  <div class="row"><span>연결 비콘</span><b>${b ? (b.personal ? '개인 비콘 (지휘관)' : esc(b.name || '거점 비콘')) : '없음'}</b></div>
  <div class="row"><span>지정 표적</span><b>${m ? ENEMIES[m.type].name + (m.elite ? ' (정예)' : '') : '없음 — 적을 우클릭해 지정'}</b></div>
  <div class="acts">${TPRIO_ORDER.map(k => `<button data-act="tprio" data-v="${k}" class="${k === pr ? 'on' : ''}" ${k === pr ? 'disabled' : ''}>${TPRIO[k]}</button>`).join('')}</div>
  <div class="acts"><button data-act="ptoggle">${s.off ? '가동 재개' : '정지'} <i>${s.off ? 'ON' : 'OFF'}</i></button>${m ? '<button data-act="tunmark">표적 해제</button>' : ''}</div>`;
  if (typeof beaconLinkHtml === 'function') h += beaconLinkHtml(s);
  return h;
}
function tcmdAct(act, v) {
  const s = G.panel && G.panel.data; if (!s) return false;
  if (act === 'tprio') { s.prio = v === 'near' ? undefined : v; notify(`${STRUCTS[s.type].name} 우선순위: ${TPRIO[v]}`, 'info'); return true; }
  if (act === 'tunmark') { s._mark = null; return true; }
  return false;
}
