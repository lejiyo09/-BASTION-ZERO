// ===== 자유 거점 건설 =====
// 고철 100 으로 유효한 지형 어디에나(군락이 있는 지역 포함) 거점을 세운다. 전체 개수 제한은 없다.
// 한 지역의 첫 거점은 그 지역의 「주 거점」(기존 S.sectors[i].outpost)이 되고, 추가 거점은 S.bases 에 저장된다.
// 모든 거점은 고유 ID(id)와 좌표, 소속 지역(sec)을 가진다.

const BASE_COST = 100, BASE_R = 66;
function basesNormalize() {
  S.bases = S.bases || []; S.baseSeq = S.baseSeq || 1;
  S.sectors.forEach((s, i) => { const o = s.outpost; if (o) { o.id = o.id || 'O' + i; o.sec = i; } });
  for (const b of S.bases) { b.id = b.id || 'B' + S.baseSeq++; b.hp = b.hp ?? OUTPOST_HP; b.state = b.state || 'active'; }
}
// 모든 거점 (주 거점 + 추가 거점). active=false 면 폐허 포함.
function allBases(all) {
  if (!S.bases) basesNormalize();
  const ck = all ? '_abA' : '_abF'; // 같은 프레임 안에서는 다시 모으지 않는다 (충돌 검사가 개체마다 부른다)
  if (G[ck] && G[ck].t === G.t && G[ck].n === S.bases.length) return G[ck].a;
  const a = []; G[ck] = { t: G.t, n: S.bases.length, a };
  S.sectors.forEach((s, i) => { const o = s.outpost; if (o && (all || o.state === 'active')) { if (o.sec === undefined) { o.sec = i; o.id = o.id || 'O' + i; } a.push(o); } });
  if (S.bases) for (const b of S.bases) if (all || b.state === 'active') a.push(b);
  return a;
}
function baseById(id) { return allBases(true).find(b => b.id === id) || null; }
function isMainBase(b) { return S.sectors[b.sec] && S.sectors[b.sec].outpost === b; }
function baseName(b) {
  if (isMainBase(b)) return SECTORS[b.sec].name + ' 거점';
  const n = S.bases.filter(x => x.sec === b.sec).indexOf(b) + 2;
  return `${SECTORS[b.sec].name} 전초 ${n}호`;
}
function secHasBase(i) { return allBases().some(b => b.sec === i); }

// ---------- 설치 검사 ----------
function baseCheck(x, y) {
  const P = S.player;
  if (G.dg || G.ib || G.up) return { ok: false, why: '실내에서는 지을 수 없다' };
  if (S.story.ch === 0) return { ok: false, why: '프롤로그를 마친 뒤 건설할 수 있다' };
  if (x < 200 || y < 200 || x > WORLD - 200 || y > WORLD - 200) return { ok: false, why: '범위 밖' };
  if (d2(x, y, P.x, P.y) > 500 * 500) return { ok: false, why: '플레이어와 너무 멀다' };
  if (sectorAt(x, y) === CORE_SECTOR) return { ok: false, why: '핵심 위험 영역에는 지을 수 없다' };
  if (hazAt(x, y, BASE_R + 10)) return { ok: false, why: '깊은 물 · 용암 · 위험 지대 위' };
  if (!areaClear(x, y, BASE_R - 6)) return { ok: false, why: '절벽 · 건물 · 지형과 겹친다' };
  { const ro = railOccupied(x, y, BASE_R); if (ro) return { ok: false, why: ro }; }
  if (Math.abs(x - S.fortress.x) < FORT_HW + BASE_R + 40 && Math.abs(y - S.fortress.y) < FORT_HH + BASE_R + 40) return { ok: false, why: '요새와 겹친다' };
  for (const b of allBases()) if (d2(x, y, b.x, b.y) < 260 * 260) return { ok: false, why: '다른 거점과 너무 가깝다' };
  let overlap = 0;
  for (const s of G.sGrid.query(x, y, BASE_R + 40, G.tmp2)) if (!s.wreck && d2(x, y, s.x, s.y) < (STRUCTS[s.type].r + BASE_R) ** 2) overlap++;
  if (overlap > 1) return { ok: false, why: '시설과 크게 겹친다' };
  for (const s of S.sectors) for (const n of s.nests) if (n.alive && d2(x, y, n.x, n.y) < 280 * 280) return { ok: false, why: '군락 바로 옆' };
  if (S.scrap < BASE_COST) return { ok: false, why: `고철 부족 (${BASE_COST})` };
  return { ok: true };
}
function startBasePlace() {
  if (G.dg || G.ib || G.up) { notify('실내에서는 거점을 지을 수 없다.', 'warn'); return; }
  G.build = null; G.basePlace = !G.basePlace;
  if (G.basePlace) notify(`거점 건설 — 좌클릭: 설치 (고철 ${BASE_COST}) · 우클릭/Esc: 취소`, 'info');
}
function placeBase(x, y) {
  const r = baseCheck(x, y);
  if (!r.ok) { notifyOnce('bb' + r.why, '거점 설치 불가: ' + r.why, 'warn'); return null; }
  if (!S.bases) basesNormalize();
  S.scrap -= BASE_COST;
  const i = sectorAt(x, y), s = S.sectors[i];
  const b = { id: 'B' + S.baseSeq++, sec: i, x, y, hp: OUTPOST_HP, state: 'active', lv: 1, t: Math.floor(S.time) };
  // 근처 폐허 기록 정리
  S.bases = S.bases.filter(o => !(o.state === 'ruined' && d2(o.x, o.y, x, y) < 300 * 300));
  if (!s.outpost || s.outpost.state !== 'active') {
    if (s.outpost && s.outpost.state === 'ruined' && d2(s.outpost.x, s.outpost.y, x, y) > 300 * 300) { const old = s.outpost; old.id = 'B' + S.baseSeq++; S.bases.push(old); }
    b.id = 'O' + i + '_' + b.id; s.outpost = b;
  } else S.bases.push(b);
  if (!s.nests.some(n => n.alive)) { s.owner = 'player'; s.threat = Math.min(s.threat, 10); }
  G.navDirty = true; G.basePlace = false;
  addFx('ring', x, y, 120, '#7fd8ff'); SFX.play('build');
  logEvent(`${baseName(b)} 건설 완료${s.nests.some(n => n.alive) ? ' — 군락 지역 한가운데의 전진 기지다' : ''}.`, 'good');
  storyHook('outpost', i);
  if (typeof recruitOnBase === 'function') recruitOnBase(b);
  saveGame(true);
  return b;
}
// 추가 거점이 함락되었을 때 (주 거점은 world.js outpostDestroyed 가 처리)
function extraBaseDestroyed(b) {
  b.state = 'ruined'; b.hp = 0; S.stats.outLost++;
  for (const st of S.structs) if (!st.wreck && st.home !== 'f' && d2(st.x, st.y, b.x, b.y) < 300 * 300) { st.wreck = true; st.hp = 0; }
  addFx('boom', b.x, b.y, 160); G.navDirty = true;
  logEvent(`${baseName(b)}이(가) 함락되었다.`, 'bad');
  evacuateResidents(b.sec);
  saveGame(true);
}
// 거점 함락 후 숙소가 사라지거나 줄어든 지역의 주민 → 요새로 대피 (사망 없음, 재배치는 주민 관리 [C])
function evacuateResidents(sec) {
  const all = S.colony.residents.filter(r => r.home === sec && !r.escort);
  const keep = secHasBase(sec) ? homeSlots(sec) : 0, out = [];
  for (const r of all.slice(keep)) { r.home = 'f'; if (r.state !== 'expedition') { r.state = 'injured'; r.injT = 60; r.hp = 0; r._x = S.fortress.x; r._y = S.fortress.y; } out.push(r.name); }
  if (out.length) logEvent(`${out.join(', ')} — 숙소를 잃고 이동 요새로 대피했다. 주민 관리 [C]에서 다른 거점으로 재배치할 수 있다.`, 'warn');
  return out.length;
}
// 주 거점 함락 시: 같은 지역의 추가 거점을 주 거점으로 승격 (주민 거처 유지)
function promoteBase(i) {
  const s = S.sectors[i], k = S.bases.findIndex(b => b.sec === i && b.state === 'active');
  if (k < 0) return false;
  const nb = S.bases.splice(k, 1)[0], old = s.outpost;
  S.bases.push(old); s.outpost = nb;
  notify(`${SECTORS[i].name}: ${nb.id} 거점이 주 거점 역할을 이어받는다.`, 'info');
  return true;
}
function baseHit(o, d, attacker) {
  if (o.state !== 'active') return;
  d = shieldAbsorb(o.x, o.y, d, attacker); if (d <= 0) return;
  o.hp -= d; o._hit = 0.2; o._hitT = G.t;
  if (o._warnT === undefined || G.t - o._warnT > 10) { o._warnT = G.t; notify(`${baseName(o)}이(가) 공격받고 있다!`, 'warn'); pushEvent('batk' + o.id, `${baseName(o)} 피격`, o.x, o.y, 12); }
  if (o.hp <= 0) extraBaseDestroyed(o);
}
// 추가 거점 생산 (5초마다)
function basesTick() {
  for (const b of S.bases) if (b.state === 'active') S.scrap += 1.5 * G.ps.scrapMul;
}

// ---------- 그리기 ----------
function drawExtraBases(c, v, rdt) {
  for (const o of S.bases) {
    if (o.x < v.x0 - 150 || o.x > v.x1 + 150 || o.y < v.y0 - 150 || o.y > v.y1 + 150) continue;
    spr(c, o.state === 'active' ? SPR.outpost : SPR.ruin, o.x, o.y);
    if (o.state !== 'active') continue;
    if (o._hit > 0) { o._hit -= rdt; c.fillStyle = 'rgba(255,60,40,0.25)'; c.beginPath(); c.arc(o.x, o.y, 70, 0, TAU); c.fill(); }
    if (o.hp < OUTPOST_HP) hpBar(c, o.x, o.y - 86, 100, o.hp / OUTPOST_HP, '#7fd8ff');
  }
}
function drawBaseGhost(c) {
  const w = screenToWorld(INPUT.mx, INPUT.my), r = baseCheck(w.x, w.y);
  c.strokeStyle = 'rgba(127,216,255,0.3)'; c.lineWidth = 2; c.setLineDash([10, 8]);
  for (const b of allBases()) { c.beginPath(); c.arc(b.x, b.y, 260, 0, TAU); c.stroke(); }
  c.setLineDash([]);
  c.globalAlpha = 0.55; spr(c, SPR.outpost, w.x, w.y); c.globalAlpha = 1;
  c.strokeStyle = r.ok ? '#7cff9a' : '#ff5a4a'; c.lineWidth = 3; c.beginPath(); c.arc(w.x, w.y, BASE_R, 0, TAU); c.stroke();
  c.strokeStyle = r.ok ? 'rgba(127,216,255,0.4)' : 'rgba(255,90,74,0.3)'; c.setLineDash([6, 6]); c.beginPath(); c.arc(w.x, w.y, 600, 0, TAU); c.stroke(); c.setLineDash([]);
  const label = r.ok ? `거점 건설 · 고철 ${BASE_COST} (좌클릭) — 반경 600 아군 영역` : '설치 불가: ' + r.why;
  c.font = 'bold 13px "Noto Sans KR",sans-serif'; c.textAlign = 'center'; c.strokeStyle = '#000'; c.lineWidth = 3;
  c.fillStyle = r.ok ? '#bfffbf' : '#ffb0a0'; c.strokeText(label, w.x, w.y - 96); c.fillText(label, w.x, w.y - 96);
}

// ---------- 패널 (추가 거점) ----------
function basePanelHtml(b) {
  const c = Math.ceil((OUTPOST_HP - b.hp) * 0.08), s = S.sectors[b.sec];
  return `<h3>${esc(baseName(b))}</h3>
  <div class="row"><span>거점 ID</span><b>${b.id}</b></div>
  <div class="row"><span>좌표</span><b>${Math.round(b.x)}, ${Math.round(b.y)}</b></div>
  <div class="row"><span>체력</span><b>${Math.ceil(b.hp)} / ${OUTPOST_HP}</b></div>
  <div class="row"><span>생산</span><b>5초당 고철 ${(1.5 * G.ps.scrapMul).toFixed(1)}</b></div>
  <div class="row"><span>지역 위협</span><b>${Math.round(s.threat)}${s.nests.some(n => n.alive) ? ' · 군락 잔존' : ''}</b></div>
  <p class="dsc">추가 거점: 반경 600 안에 시설·방벽을 영구 설치할 수 있고, 자체 방어포가 있다. 주 거점이 함락되면 이 거점이 주 거점 역할을 이어받는다.</p>
  <div class="acts"><button data-act="brepair" data-v="${b.id}" ${b.hp >= OUTPOST_HP || S.scrap < c ? 'disabled' : ''}>거점 수리 <i>${c}</i></button><button data-act="colony">주민 관리 (C)</button>${cctvBtn(b.id)}</div>
  ${baseBeaconSectionHtml(b)}
  ${travelHtml({ kind: 'base', id: b.id })}`;
}
