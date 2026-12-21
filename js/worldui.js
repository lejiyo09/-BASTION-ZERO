'use strict';
// ============================================================
// 세계 지도 경보 · 미션 내비게이션 · 원격 감시망(CCTV)
//  A7  기지 피해를 세계 지도와 미니맵에 표시한다 (drawWorldMapTo 안의 공용 함수 하나)
//  A8  미션 목록 클릭 → 추적/해제, 경로선·화살표·지도·HUD 칩이 같은 목표를 쓴다
//  A9  연구 f_cctv 후 요새·거점 원격 화면. 그리기만 하고 시뮬레이션·카메라·안개는 건드리지 않는다
// ============================================================

// ---------- A7: 기지 상태 ----------
const BASE_HIT_RECENT = 6.5;   // 마지막 실제 피격(_hitT) 뒤 이 시간 동안 '최근 피격'
const BASE_CRIT = 0.35;        // 이 비율 이하면 빨간 '!'
// 요새 + 모든 거점(주 거점·추가 거점, 함락 포함)의 현재 상태
function baseStatusList() {
  const f = S.fortress;
  const a = [{ id: 'F', kind: 'fort', o: f, x: f.x, y: f.y, hp: Math.max(0, f.hp), max: fortMaxHp(), name: f.carrier ? '바스티온 캐리어' : '바스티온 제로 (이동 요새)', ruin: false }];
  for (const b of allBases(true)) a.push({ id: b.id, kind: isMainBase(b) ? 'outpost' : 'base', o: b, x: b.x, y: b.y, hp: Math.max(0, b.hp || 0), max: OUTPOST_HP, name: baseName(b), ruin: b.state !== 'active' });
  return a;
}
function baseState(e) {
  const fr = e.max > 0 ? clamp(e.hp / e.max, 0, 1) : 0, ht = e.o._hitT;
  const ago = ht !== undefined && ht <= G.t ? G.t - ht : Infinity, rec = !e.ruin && ago < BASE_HIT_RECENT;
  return { fr, rec, ago, lvl: e.ruin ? 'ruin' : fr <= BASE_CRIT ? 'crit' : fr < 0.995 ? 'dmg' : 'ok', crippled: e.kind === 'fort' && e.o.crippled > 0 };
}
const BASE_LVL_NAME = { ok: '정상', dmg: '손상', crit: '위험', ruin: '함락 (폐허)' };
function baseLvlCol(s) { return s.lvl === 'crit' ? '#ff4a3a' : s.lvl === 'dmg' ? (s.fr > 0.6 ? '#9be86a' : '#ffb347') : '#7fd8ff'; }
// 지도·미니맵 공용: 정상 기지는 기존 표식 그대로, 손상·위험·피격·함락만 덧그린다 (최소 크기 보장)
function drawBaseAlerts(g, sc, R, big, tier, vis) {
  const pulse = (G.t * 1.4) % 1, blink = (G.t * 3 | 0) % 2, placed = [];
  g.textAlign = 'center';
  for (const e of baseStatusList()) {
    if (e.kind !== 'fort' && !vis(e.x, e.y)) continue; // 안개 속 거점은 알리지 않는다 (요새는 늘 안다)
    const s = baseState(e);
    if (s.lvl === 'ok' && !s.rec && !s.crippled) continue;
    let x = e.x * sc, y = e.y * sc; const r = Math.max(big ? 11 : 6, (e.kind === 'fort' ? 9 : 7) * R);
    for (let k = 0; k < 6 && placed.some(q => d2(q[0], q[1], x, y) < r * r * 2.2); k++) { x = e.x * sc + Math.cos(k * 1.05) * r * 1.6; y = e.y * sc + Math.sin(k * 1.05) * r * 1.6; } // 겹침: 그리기 위치만 살짝 비킨다
    placed.push([x, y]);
    if (s.lvl === 'ruin') {
      if (!big && tier < 1) continue;
      g.strokeStyle = 'rgba(160,160,160,0.9)'; g.lineWidth = big ? 2 : 1.5; g.setLineDash([3, 3]); g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke(); g.setLineDash([]);
      const k = r * 0.55; g.beginPath(); g.moveTo(x - k, y - k); g.lineTo(x + k, y + k); g.moveTo(x + k, y - k); g.lineTo(x - k, y + k); g.stroke();
      if (big) { g.font = 'bold 11px "Noto Sans KR",sans-serif'; g.fillStyle = '#bbb'; g.fillText('함락', x, y + r + 12); }
      g.lineWidth = 1; continue;
    }
    if (s.rec) { // 퍼지는 고리: 실제 피격 직후 몇 초
      const rr = r * (1.15 + pulse * 1.4); g.strokeStyle = `rgba(255,70,50,${(1 - pulse) * 0.95})`; g.lineWidth = big ? 3 : 2; g.beginPath(); g.arc(x, y, rr, 0, TAU); g.stroke();
    }
    if (s.lvl !== 'ok') { // 체력 고리
      g.lineWidth = big ? 4 : 2.5; g.strokeStyle = 'rgba(0,0,0,0.65)'; g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke();
      g.strokeStyle = baseLvlCol(s); g.beginPath(); g.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + TAU * Math.max(0.03, s.fr)); g.stroke();
    }
    if (s.lvl === 'crit' || s.crippled) {
      const bx = x + r * 0.9, by = y - r * 0.9, br = big ? 8 : 5.5;
      g.fillStyle = blink ? '#ff3a2a' : '#a01810'; g.beginPath(); g.arc(bx, by, br, 0, TAU); g.fill(); g.strokeStyle = '#000'; g.lineWidth = 1; g.stroke();
      g.fillStyle = '#fff'; g.font = `bold ${big ? 12 : 9}px sans-serif`; g.fillText('!', bx, by + (big ? 4 : 3));
    }
    if (big && (s.rec || s.lvl !== 'ok')) {
      const lab = `${s.rec ? '피격 ' : ''}${Math.round(s.fr * 100)}%`;
      g.font = 'bold 11px "Noto Sans KR",sans-serif'; const w = g.measureText(lab).width + 8;
      g.fillStyle = 'rgba(10,6,4,0.8)'; g.fillRect(x - w / 2, y + r + 3, w, 15); g.fillStyle = s.rec || s.lvl === 'crit' ? '#ff9a8a' : '#ffd36a'; g.fillText(lab, x, y + r + 14);
    }
    g.lineWidth = 1;
  }
}
// 지도 클릭: 기지 표식 근처면 그 기지를 고른다
function baseAtMap(wx, wy, tol) {
  let best = null, bd = tol * tol;
  for (const e of baseStatusList()) { if (e.kind !== 'fort' && fogged(e.x, e.y)) continue; const d = d2(wx, wy, e.x, e.y); if (d < bd) { bd = d; best = e; } }
  return best;
}
function baseInfoHtml(e) {
  const s = baseState(e);
  const ago = s.ago === Infinity ? '없음' : s.rec ? Math.floor(s.ago) + '초 전 (교전 중일 수 있음)' : Math.floor(s.ago) + '초 전';
  const near = e.ruin ? 0 : G.enemies.filter(n => !n.dead && d2(n.x, n.y, e.x, e.y) < 900 * 900).length;
  return `<div class="bcard ${s.lvl}${s.rec ? ' rec' : ''}"><h4>${esc(e.name)}</h4>
    <div class="row"><span>상태</span><b style="color:${e.ruin ? '#aaa' : baseLvlCol(s)}">${BASE_LVL_NAME[s.lvl]}${s.crippled ? ' · 기능 저하' : ''}${s.lvl === 'crit' ? ' !' : ''}</b></div>
    <div class="row"><span>체력</span><b>${Math.ceil(e.hp)} / ${e.max} (${Math.round(s.fr * 100)}%)</b></div>
    <div class="row"><span>마지막 피격</span><b>${ago}</b></div>
    ${e.ruin ? '' : `<div class="row"><span>주변 적 (900)</span><b>${near}</b></div>`}
    <div class="acts"><button id="bctrk">이 기지 추적</button>${typeof RS === 'function' && RS('f_cctv') ? `<button id="bccam">감시 화면${e.ruin ? ' (신호 끊김)' : ''}</button>` : ''}</div></div>`;
}
// renderMap 끝에서 부른다: 고른 기지 정보 카드를 사이드 맨 위에 넣는다
function mapPickDecorate() {
  const side = $('mapside'); if (!side || !G.mapPick) return;
  const e = baseStatusList().find(b => b.id === G.mapPick); if (!e) { G.mapPick = null; return; }
  side.insertAdjacentHTML('afterbegin', baseInfoHtml(e));
  const t = $('bctrk'); if (t) t.onclick = () => { trackTarget(e.x, e.y, e.name, false); renderMap(); };
  const c = $('bccam'); if (c) c.onclick = () => { closeMap(); openCctv(e.id); };
}

// ---------- A8: 미션 내비게이션 ----------
const navKey = t => t ? Math.round(t.x) + ',' + Math.round(t.y) : '';
// 경로선·화살표·지도·미니맵·HUD 칩이 모두 이 목표를 쓴다
function navTarget() {
  if (S.track) return S.track;
  const m = mainGoal();
  if (!m || m.x === undefined) return m;
  return S.navHide && S.navHide === navKey(m) ? null : m;
}
function navReset() { G.guide = null; G.trRoute = null; G.navChipH = null; }
function navUntrack() {
  const m = mainGoal();
  if (S.track) { S.track = null; notify('추적 해제 — 메인 목표 안내로 돌아간다.', 'info'); }
  else if (m && m.x !== undefined) { S.navHide = navKey(m); notify('길 안내를 껐다. 목표를 다시 누르면 켜진다.', 'info'); }
  navReset();
}
function objIsNav(o) { const t = navTarget(); return !!(t && o.x !== undefined && Math.abs(t.x - o.x) < 1 && Math.abs(t.y - o.y) < 1); }
function objClick(o) {
  if (!o) return;
  if (o.x === undefined) { notify(`위치 미확인: ${o.text} — 좌표가 아직 밝혀지지 않았다.`, 'warn'); return; }
  if (objIsNav(o)) return navUntrack();
  const m = mainGoal();
  if (m && m.x !== undefined && Math.abs(m.x - o.x) < 1 && Math.abs(m.y - o.y) < 1 && !S.track) { S.navHide = null; navReset(); notify(`안내: ${o.text}`, 'info'); return; }
  trackTarget(o.x, o.y, o.text, false);
}
// HUD 칩: 목표 이름 · 남은 경로 거리 · 경로 없음 / 지하
function navChipUpdate(rdt) {
  let el = $('navchip');
  if (!el) { const box = $('objbox'); if (!box) return; el = document.createElement('div'); el.id = 'navchip'; box.parentNode.insertBefore(el, box); }
  G.navChipT = (G.navChipT || 0) - rdt; if (G.navChipT > 0) return; G.navChipT = 0.25;
  const t = navTarget(); let h = '';
  if (t && t.x !== undefined) {
    const name = esc(S.track ? S.track.label || '추적 지점' : t.text || t.label || '메인 목표');
    if (G.dg || G.ib || G.up) h = `<b>▶ ${name}</b><em>지하·실내 — 밖으로 나가면 안내 재개</em>`;
    else {
      const g = G.guide, m = Math.round(((g && g.len) || dist(S.player.x, S.player.y, t.x, t.y)) / 10);
      h = `<b>▶ ${name}</b><em>${g && g.noRoute ? '경로 없음 · 직선 ' : ''}${m.toLocaleString()}m${g && g.viaTunnel ? ' · 지하 통로 경유' : ''}${g && g.viaSea ? ' · 항로 경유' : ''}</em>${g && g.seaHint ? `<i>⛴ ${esc(g.seaHint)}</i>` : ''}`;
    }
  }
  if (G.navChipH !== h) { G.navChipH = h; el.innerHTML = h; el.style.display = h ? '' : 'none'; el.className = G.guide && G.guide.noRoute ? 'nr' : ''; }
}

// ---------- A9: 원격 감시망 (CCTV) ----------
const CCTV_W = 640, CCTV_H = 360, CCTV_FPS = 6, CCTV_Z = [0.42, 0.62, 0.9];
function cctvBtn(id) { return RS('f_cctv') ? `<button data-act="cctv" data-v="${id}">감시 화면 (원격)</button>` : ''; }
function cctvList() { return baseStatusList(); }
function cctvEnsureDom() {
  if ($('cctv')) return;
  const d = document.createElement('div'); d.id = 'cctv';
  d.innerHTML = `<div class="cchead"><b>원격 감시망</b><span id="ccinfo"></span><button id="ccprev" aria-label="이전 카메라">◀</button><button id="ccnext" aria-label="다음 카메라">▶</button><button id="cczoom">배율</button><button id="ccclose" aria-label="닫기">×</button></div>
    <div class="ccbody"><canvas id="cctvcv" width="${CCTV_W}" height="${CCTV_H}"></canvas><div id="cclist"></div></div>
    <p class="dsc">렌더 전용 화면(초당 ${CCTV_FPS}장) — 게임은 그대로 진행되고, 화면을 열어도 안개·카메라·지휘관 위치는 바뀌지 않는다. Esc로 닫는다.</p>`;
  document.body.appendChild(d);
  $('ccclose').onclick = closeCctv;
  const step = d => { if (!G.cctvCam) return; const L = cctvList(), k = L.findIndex(e => e.id === G.cctvCam.id); G.cctvCam.id = L[(k + d + L.length) % L.length].id; G.cctvListH = null; cctvTick(); };
  $('ccprev').onclick = () => step(-1); $('ccnext').onclick = () => step(1);
  $('cczoom').onclick = () => { if (G.cctvCam) { G.cctvCam.zi = (G.cctvCam.zi + 1) % CCTV_Z.length; cctvTick(); } };
}
function openCctv(id) {
  if (!S || G.title) return;
  if (!RS('f_cctv')) { notify('원격 감시망 연구(f_cctv)가 필요하다.', 'warn'); return; }
  cctvEnsureDom();
  G.cctvOpen = true; G.cctvCam = { id: id || 'F', zi: G.cctvCam ? G.cctvCam.zi : 1 };
  $('cctv').classList.add('show');
  if (G.cctvTimer) clearInterval(G.cctvTimer);
  G.cctvTimer = setInterval(cctvTick, 1000 / CCTV_FPS);
  G.cctvListH = null; cctvTick();
}
function closeCctv() {
  G.cctvOpen = false; G.cctvCam = null;
  if (G.cctvTimer) { clearInterval(G.cctvTimer); G.cctvTimer = null; }
  const d = $('cctv'); if (d) d.classList.remove('show');
}
function cctvListRender(list) {
  const cam = G.cctvCam;
  const h = list.map((e, k) => { const s = baseState(e); return `<button data-id="${e.id}" class="${e.id === cam.id ? 'on' : ''} ${s.lvl}${s.rec ? ' rec' : ''}">CAM-${String(k + 1).padStart(2, '0')} ${esc(e.name)}<em>${e.ruin ? '신호 끊김' : (s.rec ? '피격 · ' : '') + Math.round(s.fr * 100) + '%'}</em></button>`; }).join('');
  if (G.cctvListH === h) return; G.cctvListH = h;
  const el = $('cclist'); el.innerHTML = h;
  el.querySelectorAll('button').forEach(b => b.onclick = () => { G.cctvCam.id = b.dataset.id; G.cctvListH = null; cctvTick(); });
}
function cctvTick() {
  if (!G.cctvOpen || !G.cctvCam) return;
  if (!S || G.title) return closeCctv();
  const cv = $('cctvcv'), g = cv.getContext('2d'), list = cctvList(), cam = G.cctvCam;
  let k = list.findIndex(e => e.id === cam.id); if (k < 0) { k = 0; cam.id = list[0].id; }
  const e = list[k], s = baseState(e);
  cctvListRender(list);
  $('ccinfo').textContent = `CAM-${String(k + 1).padStart(2, '0')} · ${e.name}`;
  if (G.dg || G.ib || G.up) return cctvNoise(g, '신호 수신 불가', '지하·실내·던전 안에서는 감시망 중계가 닿지 않는다');
  if (e.ruin) return cctvNoise(g, '신호 끊김', '기지가 함락되어 카메라가 응답하지 않는다');
  if (!inNavWin(e.x, e.y)) { cctvFar(g, e, s); return; }
  cctvRenderWorld(g, e, CCTV_Z[cam.zi]);
  cctvOverlay(g, e, s, CCTV_Z[cam.zi]);
}
// 본 렌더러를 별도 캔버스·별도 시점으로 한 번 부른다 (render 의 CCTV 모드: 카메라 이동·경로·조준·화면 효과 없음)
function cctvRenderWorld(g, e, z) {
  const sv = [VW, VH, DPR, G.cam, G.shake];
  VW = CCTV_W; VH = CCTV_H; DPR = 1; G.cam = { x: e.x, y: e.y, z }; G.shake = 0; G._cctv = true;
  try { render(0, g); }
  catch (err) { console.error(err); }
  finally { VW = sv[0]; VH = sv[1]; DPR = sv[2]; G.cam = sv[3]; G.shake = sv[4]; G._cctv = false; }
}
function cctvOverlay(g, e, s, z) {
  g.setTransform(1, 0, 0, 1, 0, 0);
  // 화면 안 적 표식 (경고) — z=0 이면 원거리 전술 화면: 반경 900 안의 적 수만 센다
  const hw = z ? CCTV_W / 2 / z : 900, hh = z ? CCTV_H / 2 / z : 900; let n = 0;
  g.strokeStyle = '#ff5a3a'; g.lineWidth = 1.5;
  for (const m of G.enemies) {
    if (!z) { if (!m.dead && d2(m.x, m.y, e.x, e.y) < 900 * 900) n++; continue; }
    if (m.dead || m.x < e.x - hw || m.x > e.x + hw || m.y < e.y - hh || m.y > e.y + hh) continue; n++;
    const x = (m.x - e.x) * z + CCTV_W / 2, y = (m.y - e.y) * z + CCTV_H / 2, r = Math.max(7, (m.r || 14) * z + 3);
    g.beginPath(); g.moveTo(x - r, y - r + 4); g.lineTo(x - r, y - r); g.lineTo(x - r + 4, y - r); g.moveTo(x + r - 4, y - r); g.lineTo(x + r, y - r); g.lineTo(x + r, y - r + 4);
    g.moveTo(x + r, y + r - 4); g.lineTo(x + r, y + r); g.lineTo(x + r - 4, y + r); g.moveTo(x - r + 4, y + r); g.lineTo(x - r, y + r); g.lineTo(x - r, y + r - 4); g.stroke();
  }
  if (!z) z = 1;
  // 주사선
  g.fillStyle = 'rgba(0,0,0,0.13)'; for (let y = 0; y < CCTV_H; y += 3) g.fillRect(0, y, CCTV_W, 1);
  g.fillStyle = 'rgba(40,90,70,0.10)'; g.fillRect(0, 0, CCTV_W, CCTV_H);
  // 머리글
  g.font = 'bold 13px "Noto Sans KR",monospace'; g.textAlign = 'left'; g.fillStyle = 'rgba(0,0,0,0.55)'; g.fillRect(0, 0, CCTV_W, 22);
  g.fillStyle = '#d8ffe8'; const tm = Math.floor(S.stats.playTime); g.fillText(`${e.name}  ·  ${Math.floor(tm / 3600)}:${String(Math.floor(tm / 60) % 60).padStart(2, '0')}:${String(tm % 60).padStart(2, '0')}  ·  x${z.toFixed(2)}`, 8, 16);
  if ((G.t * 2 | 0) % 2) { g.fillStyle = '#ff3a2a'; g.beginPath(); g.arc(CCTV_W - 46, 11, 5, 0, TAU); g.fill(); } g.fillStyle = '#ffb3a0'; g.fillText('REC', CCTV_W - 36, 16); g.fillStyle = '#9fffd0'; g.fillText('LIVE', CCTV_W - 92, 16);
  // 바닥글: 체력 막대 · 경보
  g.fillStyle = 'rgba(0,0,0,0.6)'; g.fillRect(0, CCTV_H - 26, CCTV_W, 26);
  g.fillStyle = '#222'; g.fillRect(8, CCTV_H - 18, 180, 10); g.fillStyle = baseLvlCol(s); g.fillRect(8, CCTV_H - 18, 180 * s.fr, 10);
  g.fillStyle = '#fff'; g.font = '12px "Noto Sans KR",sans-serif'; g.fillText(`${Math.ceil(e.hp)} / ${e.max}`, 196, CCTV_H - 9);
  const warn = [];
  if (s.rec) warn.push(`피격 ${Math.floor(s.ago)}초 전`);
  if (s.lvl === 'crit') warn.push('체력 위험');
  if (s.crippled) warn.push('기능 저하');
  if (n) warn.push(`적 감지 ${n}`);
  if (G.raid && G.raid.tg && G.raid.tg.obj === e.o) warn.push('습격 접근');
  if (warn.length) { g.font = 'bold 13px "Noto Sans KR",sans-serif'; g.fillStyle = (G.t * 3 | 0) % 2 ? '#ff6a4a' : '#ffd36a'; g.textAlign = 'right'; g.fillText('⚠ ' + warn.join(' · '), CCTV_W - 8, CCTV_H - 8); }
  if (s.rec) { g.strokeStyle = `rgba(255,50,30,${0.5 + Math.sin(G.t * 8) * 0.3})`; g.lineWidth = 4; g.strokeRect(2, 2, CCTV_W - 4, CCTV_H - 4); }
  g.textAlign = 'left'; g.lineWidth = 1;
}
function cctvNoise(g, title, sub) {
  g.setTransform(1, 0, 0, 1, 0, 0);
  const w = CCTV_W / 4, h = CCTV_H / 4, im = g.createImageData(w, h);
  for (let i = 0; i < im.data.length; i += 4) { const v = Math.random() * 120 | 0; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255; }
  if (!G.ccNoise) { G.ccNoise = document.createElement('canvas'); G.ccNoise.width = w; G.ccNoise.height = h; }
  G.ccNoise.getContext('2d').putImageData(im, 0, 0); g.imageSmoothingEnabled = false; g.drawImage(G.ccNoise, 0, 0, CCTV_W, CCTV_H); g.imageSmoothingEnabled = true;
  g.fillStyle = 'rgba(0,0,0,0.65)'; g.fillRect(0, CCTV_H / 2 - 38, CCTV_W, 76);
  g.textAlign = 'center'; g.fillStyle = '#ff8a6a'; g.font = 'bold 26px "Black Han Sans","Noto Sans KR",sans-serif'; g.fillText(title, CCTV_W / 2, CCTV_H / 2 + 2);
  g.fillStyle = '#ddd'; g.font = '13px "Noto Sans KR",sans-serif'; g.fillText(sub, CCTV_W / 2, CCTV_H / 2 + 26); g.textAlign = 'left';
}
// 길찾기 창(지형이 올라와 있는 범위) 밖의 기지: 실제 지도 자료로 그린 전술 화면
function cctvFar(g, e, s) {
  g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#0a1828'; g.fillRect(0, 0, CCTV_W, CCTV_H);
  if (!G.ccMap) { G.ccMap = document.createElement('canvas'); G.ccMap.width = G.ccMap.height = 360; }
  const mg = G.ccMap.getContext('2d'), span = 24000;
  drawWorldMapTo(mg, 360, { win: { x0: clamp(e.x - span / 2, 0, WORLD - span), y0: clamp(e.y - span / 2, 0, WORLD - span), s: span } });
  g.drawImage(G.ccMap, (CCTV_W - 360) / 2, 0);
  g.fillStyle = 'rgba(0,0,0,0.6)'; g.fillRect(0, 0, CCTV_W, 22); g.fillStyle = '#ffd36a'; g.font = 'bold 12px "Noto Sans KR",sans-serif';
  g.fillText('원거리 중계 — 영상 대역폭 부족: 전술 지도 신호만 수신', 8, 15);
  cctvOverlay(g, e, s, 0);
}
