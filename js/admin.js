// =====================================================================
// 관리자 모드 (테스트 전용) — 주소 끝에 ?admin=1 을 붙여 연다.
//  · 저장 슬롯이 따로다 (bastion_zero_save_admin). 일반 저장은 읽기만 하고(처음 한 번 복사) 절대 덮어쓰지 않는다.
//  · [F9] 또는 화면 위 [ADMIN] 버튼으로 패널을 연다. Alt+클릭: 그 지점으로 순간이동.
// 모든 버튼은 실제 게임 함수를 부른다 (가짜 표시 없음).
// =====================================================================
const ADM = { on: IS_ADMIN, open: false, tab: 'base' };
function admOk() { return ADM.on && typeof S !== 'undefined' && S && S.player; }
function admSay(t) { notify('[관리자] ' + t, 'good'); }
// ---------- 동작 ----------
const ADM_ACT = {
  god: () => { G.adminGod = !G.adminGod; admSay('무적 ' + (G.adminGod ? '켬' : '끔')); },
  heal: () => { S.player.hp = G.ps.maxhp; S.player._down = 0; admSay('체력 회복'); },
  spd: v => { G.adminSpd = +v; admSay('이동 속도 ×' + v); },
  time: v => { G.timeScale = +v; admSay('시간 배속 ×' + v); },
  res: () => { matGive({ scrap: 99999, alloy: 9999, crystal: 9999, bio: 9999, parts: 999, ess: 999 }); admSay('자원 지급 (고철 · 합금 · 결정 · 시료 · 고대 부품 · 마력 정수)'); },
  ammo: () => { for (const a of AMMO_ORDER) S.inv.ammo[a] = Math.max(S.inv.ammo[a], 9999); for (const c in FA_CAL) for (const l of FA_CAL[c].loads) if (l !== 'std') S.inv.ammoX[c + ':' + l] = Math.max(S.inv.ammoX[c + ':' + l] || 0, 999); refreshAmmoHud(); admSay('모든 탄약 · 모든 구경 특수 탄종 지급'); },
  kill: () => { let n = 0; const P = S.player; for (const e of G.enemies) if (!e.dead && d2(e.x, e.y, P.x, P.y) < 2500 * 2500) { hurtEnemy(e, 1e9, 'phys', 'p', { sx: P.x, sy: P.y }); n++; } admSay(`주변 적 ${n}마리 처치`); },
  reveal: () => { S.fogAll = 1; G.fogWDirty = true; G.fogDirty = true; if (typeof fogWinRedraw === 'function') fogWinRedraw(); G.mapBase = null; forSectors((m, i) => revealSector(i)); S.atlasKnown = S.atlasKnown || {}; for (const c of ATLAS.CITIES) S.atlasKnown[c.id] = 1; admSay('전 지도 공개'); },
  research: () => {
    const R = S.research; let n = 0;
    for (const id in RESEARCH) { const D = RESEARCH[id]; if (D.tech) continue; if (D.bpStruct) { S.unlocks[D.bpStruct] = true; continue; } if (!R.done[id]) { R.done[id] = true; researchUnlockFx(id, true); n++; } }
    R.tlv = R.tlv || {}; for (const k in TECH) R.tlv[k] = TECH[k].max;
    if (typeof syncAllStructLv === 'function') syncAllStructLv(); refreshStats(); admSay(`연구 ${n}개 · 기술 전 단계 완료`);
  },
  bps: () => {
    let n = 0; const reg = tg => { if (!S.bpReg[tg]) { S.bpReg[tg] = true; n++; } };
    for (const id in GUN) if (!(typeof FA_LEGACY !== 'undefined' && FA_LEGACY[id])) reg('wpn:' + id);
    for (const id in AUTO) reg('wpn:' + id); for (const id in ARMORS) reg('arm:' + id); for (const id in PACKS) reg('pack:' + id);
    for (const id in MODULES) reg('mod:' + id); for (const id in TMODS) reg('tmod:' + id); for (const tg in CONSUMABLE) reg(tg);
    for (const k in STRUCTS) S.unlocks[k] = true; if (typeof buildHud === 'function') buildHud(); admSay(`설계도 ${n}개 등록 · 모든 시설 건설 해금`);
  },
  guns: () => { let n = 0; for (const id of FA_ORDER) { S.inv.stash.push(newItem('wpn', id, 0, { raw: false, src: '관리자' })); n++; } admSay(`실총 ${n}정 → 본진 보관함`); },
  parts: () => { let n = 0; for (const pid in FA_PART) { S.inv.stash.push(faPartItem(pid, { src: '관리자' })); n++; } admSay(`총기 부품 ${n}종 → 본진 보관함`); },
  magic: () => { let n = 0; for (const id in AUTO) { S.inv.stash.push(newItem('wpn', id, 3, { raw: false, src: '관리자' })); n++; } admSay(`마법 장비 ${n}종 → 본진 보관함`); },
  gear: () => { for (const id in ARMORS) S.inv.stash.push(newItem('arm', id, 3, { raw: false, src: '관리자' })); for (const id in MEDS) S.inv.stash.push(newItem('med', id, 0, { n: 20 })); for (const id in THROWS) S.inv.stash.push(newItem('thr', id, 0, { n: 20 })); admSay('방어구 전부 · 회복품/투척물 ×20 → 본진 보관함'); },
  veh: () => { const V = S.veh; for (const k in VEH_KIND) V.owned[k] = 1; V.bp = {}; V.dev = null; admSay('모든 이동수단 보유 (요새 [이동수단]에서 교체)'); },
  vehPick: k => { const V = S.veh; V.owned[k] = 1; if (V.out) vehAct('vehRecall'); vehAct('vehPick:' + k); vehAct('vehOut'); const P = S.player; P.x = V.x; P.y = V.y; G.drive = true; admSay(VEH_KIND[k].name + ' 출동 · 탑승'); },
  deep: () => { S.deep.gear = Object.assign(S.deep.gear || {}, { kit: 1, suit: 1, sub: 1, abyss: 1, shield: 1 }); admSay('심해 장비 전부 (잠수 장비 · 잠수복 · 잠수정 · 심연 잠수정 · 방어막)'); },
  ch: v => {
    const st = S.story;
    if (v === '1') { if (st.ch === 0) { for (const k of ['power', 'arm', 'scanner', 'harin', 'baseOk']) st.flags[k] = true; startChapter1(); admSay('1장 시작'); } else admSay('이미 1장 이후다'); }
    else if (v === '2') { if (st.ch < 1) ADM_ACT.ch('1'); for (const k of RELAY_ORDER) if (S.story.relays[k].st !== 'done') relayDone(k); if (!S.story.coreOpen) startFinal(); admSay('중계 장치 3개 복구 → 최종장(2장)'); }
    else if (v === 'end') { if (S.story.ch < 2) ADM_ACT.ch('2'); endingChoice(); }
    if (typeof buildSectorGraph === 'function') buildSectorGraph();
  },
  boss: v => {
    const P = S.player;
    if (v.startsWith('g:')) { const k = v.slice(2), r = S.story.relays[k]; if (G.guardian && !G.guardian.dead) return admSay('이미 보스가 나와 있다'); const q = poiOf('relay', k); P.x = q.x; P.y = q.y + 500; if (r.st === 'done' || r.st === 'ready') r.st = 'weak'; r.ghp = 0; spawnGuardian(k); }
    else if (v.startsWith('a:')) { const k = v.slice(2); if (!S.story.arc) return admSay('이 보스는 엔딩 선택 뒤(2부)에 나온다 — [진행 · 해금]에서 「엔딩 선택 열기」를 먼저'); if (G.guardian && !G.guardian.dead) return admSay('이미 보스가 나와 있다'); const s = arcSite(ARC_BOSS[k].site); P.x = s.x; P.y = s.y + 600; arcBossRec(k).ghp = 0; arcSpawnBoss(k); }
    else if (v === 'crusher') { if (G.boss && !G.boss.dead) return admSay('이미 나와 있다'); S.boss.dead = false; S.boss.hp = ENEMIES.boss.hp; spawnBoss(); const c = sectorCenter(LAIR_SECTOR); P.x = c.x; P.y = c.y + 700; }
    else if (v === 'queen') { if (G.queen && !G.queen.dead) return admSay('이미 나와 있다'); S.queen.dead = false; S.queen.hp = QUEEN.hp; spawnQueen(); if (G.queen) { P.x = G.queen.x; P.y = G.queen.y + 700; } }
  },
  spawn: () => {
    const t = $('adm_et').value, n = +$('adm_en').value || 1, el = $('adm_el').checked, P = S.player, a0 = P._aim ?? 0;
    let k = 0; for (let i = 0; i < n; i++) { const a = a0 + (i / n - 0.5) * 1.2, r = 380 + (i % 3) * 40; if (spawnEnemy(t, P.x + Math.cos(a) * r, P.y + Math.sin(a) * r, 40, el)) k++; }
    admSay(`${ENEMIES[t].name} ${k}마리 소환${el ? ' (정예)' : ''}`);
  },
  tp: () => { const v = $('adm_tp').value; if (!v) return; const [x, y] = v.split(',').map(Number); admTeleport(x, y); },
  tpFort: () => admTeleport(S.fortress.x, S.fortress.y + FORT_HH + 160),
};
function admTeleport(x, y) {
  const P = S.player; if (G.ride) { G.ride = null; S.civ.ride = null; } if (G.cab) G.cab = null; if (G.dive) return admSay('잠수 중에는 순간이동할 수 없다 — 먼저 귀환');
  if (G.dg || G.ib || G.up) return admSay('던전 · 실내 · 지하에서는 밖으로 나간 뒤 쓴다');
  if (ATLAS.water(x, y)) { const d = nearestDry(x, y); if (d) { x = d.x; y = d.y; } }
  P.x = x; P.y = y; if (G.drive) { S.veh.x = x; S.veh.y = y; } G.cam.x = x; G.cam.y = y; revealSector(sectorIdx(x, y)); admSay(`순간이동 (${Math.round(x)}, ${Math.round(y)})`);
}
// ---------- 패널 ----------
function admTpOptions() {
  const o = [['', '— 장소 선택 —']];
  for (const c of ATLAS.CITIES) o.push([c.x + ',' + (c.y + 300), '도시 · ' + c.name]);
  if (typeof railStations === 'function') for (const s of railStations()) if (!s.way) o.push([s.x + ',' + (s.y + 500), '역 · ' + s.name]);
  for (const k of RELAY_ORDER) { const q = poiOf('relay', k); if (q) o.push([q.x + ',' + (q.y + 400), '중계 장치 · ' + RELAYS[k].name]); }
  for (const id in ARC_SITE) { const s = arcSite(id); if (s) o.push([s.x + ',' + (s.y + 400), '시설 · ' + s.name]); }
  for (const id of DEEP_SITE_IDS) { const s = ATLAS.SITES[id]; if (s) o.push([s.x + ',' + s.y, '해저 지점 · ' + (s.name || id)]); }
  o.push([CORE_C.x + ',' + (CORE_C.y + 1600), '중앙 공명핵']);
  return o.map(([v, n]) => `<option value="${v}">${esc(n)}</option>`).join('');
}
function admHtml() {
  const st = S.story, V = S.veh, B = (a, label, v, on) => `<button data-adm="${a}"${v !== undefined ? ` data-v="${v}"` : ''} class="${on ? 'on' : ''}">${label}</button>`;
  const tabs = [['base', '기본'], ['move', '이동 · 지도'], ['prog', '진행 · 해금'], ['item', '아이템'], ['fight', '적 · 보스']];
  let h = `<div class="admh"><b>관리자 모드</b><small>별도 저장 슬롯 · 일반 저장은 건드리지 않음 · [F9] 닫기 · Alt+클릭 순간이동</small><button data-adm="close">✕</button></div>`;
  h += `<div class="admt">${tabs.map(([k, n]) => `<button data-admt="${k}" class="${ADM.tab === k ? 'on' : ''}">${n}</button>`).join('')}</div><div class="admb">`;
  if (ADM.tab === 'base') {
    h += `<h4>지휘관</h4>${B('god', '무적 ' + (G.adminGod ? 'ON' : 'OFF'), undefined, G.adminGod)}${B('heal', '체력 회복')}${B('kill', '주변 적 전멸 (2500)')}`;
    h += `<h4>이동 속도</h4>${[1, 2, 4, 8].map(v => B('spd', '×' + v, v, (G.adminSpd || 1) === v)).join('')}`;
    h += `<h4>시간 배속</h4>${[0.5, 1, 3, 8].map(v => B('time', '×' + v, v, G.timeScale === v)).join('')}`;
    h += `<h4>자원</h4>${B('res', '자원 대량 지급')}${B('ammo', '탄약 전부 지급')}`;
    h += `<p class="dsc">현재: 고철 ${Math.floor(S.scrap)} · 합금 ${S.res.alloy || 0} · 결정 ${S.res.crystal || 0} · 시료 ${S.res.bio || 0} · 마력 정수 ${S.res.ess || 0}</p>`;
  } else if (ADM.tab === 'move') {
    h += `<h4>순간이동</h4><select id="adm_tp">${admTpOptions()}</select>${B('tp', '이동')}${B('tpFort', '요새로')}`;
    h += `<p class="dsc">Alt+클릭: 화면에서 누른 지점으로 바로 이동 (물이면 가장 가까운 육지).</p>`;
    h += `<h4>지도</h4>${B('reveal', '전 지도 공개')}`;
    h += `<h4>이동수단</h4>${B('veh', '모든 이동수단 보유')}${Object.keys(VEH_KIND).map(k => B('vehPick', VEH_KIND[k].name + ' 타기', k, V.kind === k && G.drive)).join('')}${B('deep', '심해 장비 전부')}`;
  } else if (ADM.tab === 'prog') {
    h += `<h4>해금</h4>${B('research', '연구 · 기술 전부 완료')}${B('bps', '설계도 전부 등록 · 시설 해금')}`;
    h += `<h4>스토리 <small>현재 ${st.ch}장 · ${esc(st.step || '')}${st.ending ? ' · 엔딩 ' + st.ending : ''}</small></h4>${B('ch', '1장 시작', '1')}${B('ch', '최종장(2장)으로', '2')}${B('ch', '엔딩 선택 열기', 'end')}`;
    h += `<p class="dsc">장 이동은 실제 진행 함수(중계 장치 복구 · 최종장 시작 · 엔딩 선택)를 그대로 부른다. 관리자 저장 슬롯에만 남는다.</p>`;
  } else if (ADM.tab === 'item') {
    h += `<h4>본진 보관함으로 지급</h4>${B('guns', '실총 ' + FA_ORDER.length + '정 전부')}${B('parts', '총기 부품 전부')}${B('magic', '마법 장비 전부')}${B('gear', '방어구 · 소모품')}`;
    h += `<p class="dsc">보관함은 요새 · 거점 근처에서 [Tab] 인벤토리로 연다.</p>`;
  } else if (ADM.tab === 'fight') {
    const types = Object.keys(ENEMIES).filter(k => !['boss', 'guardian', 'queen', 'core', 'pylon', 'nest'].includes(k));
    h += `<h4>적 소환 <small>바라보는 방향 앞</small></h4><select id="adm_et">${types.map(k => `<option value="${k}">${esc(ENEMIES[k].name)} (${k})</option>`).join('')}</select>
      <select id="adm_en">${[1, 3, 5, 10, 20].map(n => `<option>${n}</option>`).join('')}</select><label><input type="checkbox" id="adm_el"> 정예</label>${B('spawn', '소환')}`;
    h += `<h4>보스 (그 자리로 이동 후 출현)</h4>`;
    h += RELAY_ORDER.map(k => B('boss', '수호자 · ' + GUARDIANS[RELAYS[k].guardian].name, 'g:' + k)).join('');
    h += S.story.arc ? Object.keys(ARC_BOSS).map(k => B('boss', ARC_BOSS[k].name, 'a:' + k)).join('') : `<p class="dsc">2부 보스(${Object.values(ARC_BOSS).map(b => b.name).join(' · ')})는 엔딩 선택 뒤에 열린다 — [진행 · 해금] → 「엔딩 선택 열기」.</p>`;
    h += B('boss', '파쇄자', 'crusher') + B('boss', '여왕', 'queen');
  }
  return h + '</div>';
}
function admRender() { const el = $('adminp'); if (!el) return; el.innerHTML = admHtml(); el.style.display = ADM.open ? 'block' : 'none'; }
function admToggle(v) { if (!admOk()) return; ADM.open = v === undefined ? !ADM.open : v; admRender(); }
function admInit() {
  if (!ADM.on) return;
  const st = document.createElement('style');
  st.textContent = `#adminp{position:fixed;right:12px;top:120px;width:430px;max-height:calc(100vh - 160px);overflow:auto;z-index:60;background:rgba(12,10,20,.95);border:1px solid #c27aff;border-radius:8px;padding:10px;color:#e8e0f0;font-size:13px;display:none}
#adminp .admh{display:flex;align-items:center;gap:8px;margin-bottom:6px}#adminp .admh b{color:#ff7ad9;font-size:15px}#adminp .admh small{color:#a89ab8;flex:1}#adminp h4{margin:10px 0 4px;color:#ffd36a}#adminp h4 small{color:#a89ab8;font-weight:normal}
#adminp button{margin:2px;padding:4px 8px;background:#2a2238;color:#e8e0f0;border:1px solid #5a4a78;border-radius:4px;cursor:pointer}#adminp button.on{background:#6a3a8a;border-color:#ff7ad9}#adminp button:hover{border-color:#ff7ad9}
#adminp .admt{display:flex;flex-wrap:wrap;gap:2px;border-bottom:1px solid #3a2a50;padding-bottom:6px}#adminp select{max-width:280px;background:#1a1426;color:#e8e0f0;border:1px solid #5a4a78;padding:3px}#adminp .dsc{color:#a89ab8;margin:4px 0}
#admbtn{position:fixed;left:50%;transform:translateX(-50%);top:4px;z-index:61;background:#6a3a8a;color:#fff;border:1px solid #ff7ad9;border-radius:4px;padding:2px 10px;font:bold 12px sans-serif;cursor:pointer}`;
  document.head.appendChild(st);
  const p = document.createElement('div'); p.id = 'adminp'; document.body.appendChild(p);
  const b = document.createElement('button'); b.id = 'admbtn'; b.textContent = 'ADMIN [F9]'; b.onclick = () => admToggle(); document.body.appendChild(b);
  p.addEventListener('click', e => {
    const t = e.target.closest('[data-adm],[data-admt]'); if (!t || !admOk()) return; e.stopPropagation();
    if (t.dataset.admt) { ADM.tab = t.dataset.admt; return admRender(); }
    const a = t.dataset.adm; if (a === 'close') return admToggle(false);
    try { ADM_ACT[a](t.dataset.v); } catch (err) { notify('[관리자] 실패: ' + err.message, 'warn'); console.error(err); }
    admRender();
  });
  p.addEventListener('mousedown', e => e.stopPropagation()); p.addEventListener('wheel', e => e.stopPropagation());
  window.addEventListener('keydown', e => { if (e.code === 'F9') { e.preventDefault(); admToggle(); } }, true);
  cv.addEventListener('mousedown', e => { if (!e.altKey || !admOk()) return; e.preventDefault(); e.stopImmediatePropagation(); evPos(e); const w = screenToWorld(INPUT.mx, INPUT.my); admTeleport(w.x, w.y); }, true);
  document.title = '[관리자] ' + document.title;
}
admInit();
