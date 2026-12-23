// ============================================================================
// 프롤로그 7~16 단계: 해린 구조 이후, 버려진 전초기지를 첫 기지로 재건한다.
//   7 전초기지 발견 → 8 건설 재료 확보 → 9 부지 확보 → 10 코어(고정 거점) 설치
//   → 11 벽·게이트 → 12 포탑·발전기 → 13 생산 시설 → 14 주민 배치
//   → 15 첫 기지 방어전 → 16 기지 정상화 → 17 세 개의 신호 (startChapter1)
// 기존 시스템(buildOutpost · 방벽 · 포탑 · 발전기 · 생산 시설 · 주민 거주지)을 그대로 쓴다.
// 방어전에 실패해도 진행이 막히지 않는다: 거점은 체력 1 로 버티고, 수리 후 재도전.
// ============================================================================
const PRO_STEPS = ['outpost', 'materials', 'site', 'core', 'walls', 'turrets', 'prod', 'residents', 'defense', 'normal'];
const PRO_AREA = 750;     // 기지 범위 (거점 중심)
// 첫 기지 방어전: 2개 웨이브 · 총 14개체. 순서대로 0.7~1.2초 간격으로 출현하고, 브루트는 마지막 공성 위협
const PRO_WAVES = [
  [['swarm', 5], ['brute', 1]],
  [['swarm', 6], ['spitter', 1], ['brute', 1]],
];
const PRO_WAVE_BREAK = [12, 15];   // 웨이브 사이 정비 시간 (초)
const PRO_THREAT = 4;              // 튜토리얼 개체 위협치 (체력·피해 배율이 기본에 가깝게)
const PRO_AUTO_MIN = 90;           // 자동 시작을 켰을 때 최소 준비 시간
function proBase() { const b = S.story.baseSec; return b === undefined || b === null ? START_SECTOR : b; }
function proOn(step) { return S.story && S.story.ch === 0 && S.story.step === step; }
function proActive() { return S.story && S.story.ch === 0 && PRO_STEPS.includes(S.story.step); }
function proOutpost() { const o = S.sectors[proBase()].outpost; return o && o.state === 'active' ? o : null; }
// 프롤로그 기지 가까이 살아 있는 네스트 (c4) — 무작위 확장 · 대이동이 기지 옆에 군락을 심으면 방어전이 불가능해졌다
const PRO_NEST_SAFE = 1200;
function proNestNear(o) { o = o || proOutpost(); if (!o) return null; let best = null, bd = PRO_NEST_SAFE * PRO_NEST_SAFE; for (const s of S.sectors) for (const n of s.nests) if (n.alive) { const d = d2(n.x, n.y, o.x, o.y); if (d < bd) { bd = d; best = n; } } return best; }
function proNear(s, o, r) { return d2(s.x, s.y, o.x, o.y) < (r || PRO_AREA) ** 2; }

// 해린 구조 직후 (ui.js rescue 에서 호출)
function proStart() {
  const st = S.story;
  st.flags.harin = true; meet('harin'); st.baseSec = START_SECTOR;
  radio('harin', '…고마워요. 난 해린, 기술자예요. 이 요새… 우리 아버지가 설계에 참여했던 거예요.');
  radio('harin', '요새 하나로는 오래 못 버텨요. 착륙 지점 남서쪽에 개척단 전초기지가 있었어요. 거기부터 확인해요.');
  jMain('해린 구조', '그을린 폐허에서 기술자 해린을 구조했다. 해린은 근처의 버려진 전초기지를 기지로 다시 세우자고 제안했다.');
  const s = S.sectors[st.baseSec];
  if (!s.outpost) s.outpost = { x: s.site.x, y: s.site.y, hp: 0, state: 'ruined' };
  proStep('outpost');
}

function proStep(step) {
  const st = S.story; st.step = step;
  const s = S.sectors[proBase()];
  if (step === 'outpost') {
    logEvent('주 목표: 버려진 전초기지 조사 (착륙 지점 남서쪽)', 'info');
  } else if (step === 'materials') {
    radio('harin', '골조는 아직 쓸 만해요. 하지만 자재가 부족해요. 주변에 개척단이 남긴 자재 더미가 있을 거예요.');
    jMain('버려진 전초기지', '착륙 지점 남서쪽에서 개척단의 버려진 전초기지를 찾았다. 골조는 남아 있지만 자재가 필요하다.');
    st.salv = proSalvSpots(s.site);
  } else if (step === 'site') {
    radio('lumen', '경고. 자재 더미 소음에 군락 개체가 반응했습니다. 기지 부지 주변을 정리하십시오.');
    G.proSpawned = false; proSpawnSite();
  } else if (step === 'core') {
    radio('harin', '부지 확보! 이제 기지 코어를 다시 세워요. 전초기지 중심에서 [F] 로 고정 거점을 재건하면 돼요.');
    jMain('부지 확보', '기지 부지 주변의 군락 개체를 정리했다.');
  } else if (step === 'walls') {
    radio('harin', '코어 가동! 이제 방벽이에요. 거점 주변에 방벽을 6칸 이상 이어서 세우고, 드나들 게이트도 하나 달아요. (Z: 방벽 · U: 게이트)');
    jMain('기지 코어', '버려진 전초기지의 코어를 재가동했다. 이곳이 첫 고정 기지다.');
  } else if (step === 'turrets') {
    radio('harin', '좋아요. 벽만으로는 못 막아요. 거점 근처에 포탑 하나와 발전기 하나를 세워요. (1: 기관포 · =: 발전기)');
  } else if (step === 'prod') {
    industryUnlock();
    radio('harin', '마지막으로 생산 시설이에요. 내 설계 자료를 넘길게요 — 정련소부터 세우면 고철을 합금으로 바꿀 수 있어요. (P 로 선택)');
  } else if (step === 'residents') {
    const r = addResident(null, 'gatherer');
    radio('lumen', `전초기지 지하 대피소에서 생존자 ${r.name} 이(가) 나왔습니다.`);
    radio('harin', '기지에 사람이 살아야 시설이 돌아가요. 주민 화면(C)에서 한 명의 거주지를 이 기지로 옮겨요.');
  } else if (step === 'defense') {
    radio('lumen', '경고. 기지 신호에 군락이 반응하고 있습니다. 대규모 무리가 접근 중 — 첫 번째 기지 방어전입니다.');
    radio('harin', '서두를 필요 없어요. 시설을 둘러보고 준비가 되면 거점에서 [F] 로 방어전을 시작해요. 무리는 두 번에 나눠 와요.');
    jMain('기지 가동', '방벽·게이트·포탑·발전기·생산 시설을 갖추고 주민이 자리를 잡았다.');
    G.proDef = null; G.proDefT = proAutoT();
  } else if (step === 'normal') {
    proNormalize();
  }
  saveGame(true);
}

// 자재 더미 3개: 거점 부지 주변의 빈 자리
function proSalvSpots(site) {
  const out = [];
  for (let k = 0; k < 3; k++) {
    let p = null;
    for (let t = 0; t < 40 && !p; t++) {
      const a = k / 3 * TAU + 0.6 + rand(-0.5, 0.5), d = rand(240, 420), x = site.x + Math.cos(a) * d, y = site.y + Math.sin(a) * d;
      if (areaClear(x, y, 34)) p = { x, y, done: false };
    }
    out.push(p || { x: site.x + (k - 1) * 120, y: site.y - 200, done: false });
  }
  return out;
}
function proTakeSalv(p) {
  p.done = true;
  const sc = 110; S.scrap += sc; S.res.alloy = (S.res.alloy || 0) + 2;
  addFx('ring', p.x, p.y, 50, '#ffd36a'); SFX.play('pick');
  const left = S.story.salv.filter(q => !q.done).length;
  logEvent(`자재 회수: 고철 ${sc}, 합금 2 (남은 더미 ${left})`, 'good');
  if (!left) proStep('site'); else saveGame(true);
}

// 부지 확보: 부지 주변 군락 개체 무리
function proSpawnSite() {
  G.proSpawned = true;
  const s = S.sectors[proBase()], types = ['swarm', 'swarm', 'swarm', 'swarm', 'spitter'];
  const a0 = rand(0, TAU);
  for (const ty of types) {
    const a = a0 + rand(-0.8, 0.8), d = rand(260, 460);   // 한 방향에서 접근 → 전투 방향을 읽기 쉽게
    const e = spawnEnemy(ty, s.site.x + Math.cos(a) * d, s.site.y + Math.sin(a) * d, PRO_THREAT, false);
    if (e) e.pro = true;
  }
}

// 방벽 연결 · 게이트 집계 (기지 범위, 8방향 연결)
function proWallStat(o) {
  const cells = new Map(); let gate = 0;
  for (const s of S.structs) {
    const d = STRUCTS[s.type]; if (s.wreck || !d || d.cat !== 'wall' || !d.grid || !proNear(s, o)) continue;
    cells.set(cellY(s.y) * NAVC + cellX(s.x), !!d.gate); if (d.gate) gate++;
  }
  let best = 0; const seen = new Set();
  for (const c of cells.keys()) {
    if (seen.has(c)) continue;
    let n = 0; const q = [c]; seen.add(c);
    while (q.length) {
      const k = q.pop(); if (!cells.get(k)) n++;
      const x = k % NAVC, y = (k / NAVC) | 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const kk = (y + dy) * NAVC + x + dx; if (cells.has(kk) && !seen.has(kk)) { seen.add(kk); q.push(kk); } }
    }
    best = Math.max(best, n);
  }
  return { walls: best, gate };
}
function proHas(o, f) { return S.structs.some(s => !s.wreck && s.home !== 'f' && STRUCTS[s.type] && f(STRUCTS[s.type], s) && proNear(s, o)); }
function proReq(o) {
  const w = proWallStat(o);
  return {
    walls: w.walls, gate: w.gate,
    atk: proHas(o, d => d.cat === 'atk'), gen: proHas(o, (d, s) => s.type === 'gen' || s.type === 'pwrcore'),
    prod: proHas(o, d => d.cat === 'prod'),
    res: S.colony.residents.some(r => r.home === proBase()),
  };
}

// ---------- 방어전 ----------
// 기본은 수동 시작. 설정에서 자동 시작을 켜면 최소 90초 준비 시간
function proAutoT() { return typeof SETTINGS !== 'undefined' && SETTINGS.proAuto ? PRO_AUTO_MIN : null; }
function proDefStart() {
  const o = proOutpost(); if (!o || G.proDef) return;
  if (proNestNear(o)) { if (!G.proNestWarn) { G.proNestWarn = 1; radio('harin', '잠깐요! 기지 바로 옆에 군락이 자라고 있어요. 저게 살아 있으면 방어선이 못 버텨요 — 먼저 부숴요.'); } else notify('기지 옆 네스트를 먼저 파괴하라', 'warn'); G.proDefT = G.proDefT !== null && proAutoT() ? 20 : null; return; }
  // 재도전 (c4): 실패 직후 거점 체력이 1 이라 수리를 잊으면 첫 타격에 바로 다시 실패했다 → 해린이 응급 보강 (최소 60%) · 비상 탄약
  if (S.story.defFail) {
    const lo = Math.round(OUTPOST_HP * 0.6); let msg = [];
    if (o.hp < lo) { o.hp = lo; msg.push('거점을 응급 보강했어요'); }
    const g = typeof handGun === 'function' && handGun();
    if (g && isGun(g) && S.inv && S.inv.ammo) { const k = typeof isFA === 'function' && isFA(g) ? FA_CAL[FA_MODEL[g.b].cal].pool : (GUN[g.b] || {}).ammo; if (k && S.inv.ammo[k] !== undefined && S.inv.ammo[k] < 30) { S.inv.ammo[k] = 30; msg.push('탄약도 조금 챙겨 뒀고요'); } }
    if (msg.length) radio('harin', msg.join('. ') + '. 이번엔 꼭 버텨요!');
  }
  G.proDef = { w: 0, wt: 2, q: [], qt: 0 }; G.proDefT = null;
  notify('첫 번째 기지 방어전 시작!', 'warn'); SFX.play('alarm');
}
// 웨이브를 출현 대기열로 만든다 (한꺼번에 생성하지 않음)
function proSpawnWave(n) {
  const o = proOutpost(), f = S.fortress, D = G.proDef;
  const base = Math.atan2(o.y - f.y, o.x - f.x) + (n ? rand(-0.5, 0.5) : 0);
  for (const [ty, c] of PRO_WAVES[n]) for (let k = 0; k < c; k++) D.q.push({ ty, a: base + rand(-0.6, 0.6) });
  D.qt = 0.5;
  pushEvent('prodef', `기지 방어전 — ${n + 1}/${PRO_WAVES.length} 파`, o.x, o.y, 40);
  logEvent(`방어전 ${n + 1}/${PRO_WAVES.length} 파 접근 (${D.q.length}개체)`, 'warn');
}
function proSpawnNext() {
  const o = proOutpost(), D = G.proDef, it = D.q.shift(); if (!o || !it) return;
  const d = rand(850, 1000), e = spawnEnemy(it.ty, o.x + Math.cos(it.a) * d, o.y + Math.sin(it.a) * d, PRO_THREAT, false);
  if (!e) return;
  e.pdef = true; e.goal = o;
  if (it.ty === 'brute') { e.siege = true; e.chCd = 3; notify('브루트 접근 — 돌진 전에 붉은 경로가 표시된다. 경로에서 비켜서라!', 'warn'); }
}
// 공성 브루트 돌진: 1.4초 예고(붉은 경로) → 직선 돌진 → 1.2초 경직(반격 기회)
function proSiegeCharge(e, dt, t) {
  if (e.chDash > 0) {
    e.chDash -= dt;
    const sp = 520, ox = e.x, oy = e.y; e.x += Math.cos(e.chA) * sp * dt; e.y += Math.sin(e.chA) * sp * dt;
    const hit = collide(e, e.r, 'enemy');
    const P = S.player; if (!e.chHitP && d2(e.x, e.y, P.x, P.y) < (e.r + 16) ** 2) { e.chHitP = true; hurtPlayer(18, 'phys', e); }
    if (hit || e.chDash <= 0 || (Math.abs(e.x - ox) + Math.abs(e.y - oy) < sp * dt * 0.3)) {
      if (hit && hit !== true) { if (hit.type && STRUCTS[hit.type]) damageStruct(hit, 70, e); else if (hit.state === 'active') damageOutpost(hit, 70, e); }
      e.chDash = 0; e.stunT = 1.2; e.chCd = 7; G.shake = Math.max(G.shake, 6); addFx('burst', e.x, e.y, 40, '#d9c6a0');
    }
    return true;
  }
  if (e.chWind > 0) { e.chWind -= dt; if (e.chWind <= 0) { e.chDash = 0.75; e.chHitP = false; } return true; }
  e.chCd = (e.chCd || 0) - dt;
  if (e.chCd > 0 || !t) return false;
  const dd = d2(e.x, e.y, t.x, t.y);
  if (dd > 160 * 160 && dd < 440 * 440) {
    e.chA = e.face = Math.atan2(t.y - e.y, t.x - e.x); e.chWind = 1.4;
    G.tele.push({ k: 'lane', x: e.x, y: e.y, a: e.chA, len: 400, w: e.r * 2, t: 1.4, t0: 1.4 });
    SFX.play('roar'); return true;
  }
  return false;
}
// damageOutpost 에서: 프롤로그 중 거점은 무너지지 않는다 (체력 1 에서 방어전 실패)
function proGuardOutpost(o) {
  if (!S.story || S.story.ch !== 0) return false;
  o.hp = 1;
  if (G.proDef) proDefFail();
  return true;
}
function proDefFail() {
  G.proDef = null; G.proDefT = null; G.events = G.events.filter(e => e.key !== 'prodef');
  for (const e of G.enemies) if (e.pdef && !e.dead) { e.dead = true; addFx('smoke', e.x, e.y, 30); }
  S.story.defFail = (S.story.defFail || 0) + 1;
  radio('harin', '코어가 한계예요! 무리가 물러났지만 기지가 크게 상했어요. 수리하고 방어를 보강한 다음 다시 해봐요.');
  logEvent('방어전 실패 — 거점이 크게 손상되었다. 거점 관리에서 수리하고 [F] 로 재도전.', 'bad');
  saveGame(true);
}
function proDefWin() {
  G.proDef = null; G.events = G.events.filter(e => e.key !== 'prodef');
  logEvent('첫 번째 기지 방어전 승리!', 'good'); SFX.play('level');
  proStep('normal');
}

// 기지 정상화: 손상 복구 · 생존자 합류 · 기록
function proNormalize() {
  const st = S.story, o = proOutpost();
  if (o) {
    o.hp = OUTPOST_HP;
    for (const s of S.structs) if (s.home !== 'f' && proNear(s, o)) { s.wreck = false; s.hp = structMaxHp(s); }
    G.navDirty = true;
  }
  addResident(null, null); addResident(null, null);
  st.flags.baseOk = true;
  for (const k of ['workshop', 'ammofab']) S.unlocks[k] = true;
  radio('harin', '버텼어요! 손상된 곳은 내가 고칠게요. 정련소도 돌아가기 시작했어요.');
  radio('lumen', '방어전 신호를 듣고 생존자 두 명이 기지로 찾아왔습니다. 무기 제작소·탄약 공장 설계도도 복원했습니다.');
  jMain('기지 정상화', '첫 번째 기지 방어전에서 살아남았다. 해린이 손상을 복구했고, 생존자들이 합류했다. 이제 기지는 스스로 돌아간다.');
  st.normT = 0;
}

// ---------- 갱신 (updateStory 에서) ----------
function updatePrologue(dt) {
  const st = S.story; if (!proActive()) return;
  const step = st.step;
  if (step === 'site') {
    const alive = G.enemies.some(e => e.pro && !e.dead);
    if (!alive) { if (!G.proSpawned) proSpawnSite(); else proStep('core'); }
    return;
  }
  if (step === 'core' && proOutpost()) { proStep('walls'); return; }
  G.proChk = (G.proChk || 0) - dt; if (G.proChk > 0 && step !== 'defense' && step !== 'normal') return;
  G.proChk = 0.5;
  const o = proOutpost();
  if (!o) return;
  if (step === 'walls' || step === 'turrets' || step === 'prod' || step === 'residents') {
    const q = G.proReq = proReq(o);
    if (step === 'walls' && q.walls >= 6 && q.gate >= 1) proStep('turrets');
    else if (step === 'turrets' && q.atk && q.gen) proStep('prod');
    else if (step === 'prod' && q.prod) proStep('residents');
    else if (step === 'residents' && q.res) proStep('defense');
  } else if (step === 'defense') {
    if (!G.proDef) {
      if (G.proDefT === undefined) G.proDefT = st.defFail ? null : proAutoT();   // 불러온 직후 (실패 후에는 수동 재도전만)
      if (G.proDefT !== null) { G.proDefT -= dt; if (G.proDefT <= 0) proDefStart(); }
      return;
    }
    const D = G.proDef; D.q = D.q || [];
    if (D.q.length) { D.qt -= dt; if (D.qt <= 0) { proSpawnNext(); D.qt = rand(0.7, 1.2); } return; }
    if (G.enemies.some(e => e.pdef && !e.dead)) return;
    if (D.w > 0 && !D.brk) { D.brk = true; D.wt = D.w >= PRO_WAVES.length ? 1 : rand(PRO_WAVE_BREAK[0], PRO_WAVE_BREAK[1]); if (D.w < PRO_WAVES.length) { notify(`웨이브 ${D.w} 격퇴 — ${Math.round(D.wt)}초 정비 시간`, 'good'); pushEvent('prodef', `정비 시간 — 다음 웨이브 ${Math.round(D.wt)}초`, proOutpost().x, proOutpost().y, D.wt); } }
    D.wt -= dt; if (D.wt > 0) return;
    if (D.w >= PRO_WAVES.length) { proDefWin(); return; }
    proSpawnWave(D.w); D.w++; D.brk = false;
  } else if (step === 'normal') {
    st.normT = (st.normT || 0) + dt;
    if (st.normT >= 8) startChapter1();
  }
}
function proOnKill(e) {
  if (e.pro && proOn('site') && !G.enemies.some(x => x.pro && !x.dead && x !== e)) setTimeoutGame(0.5, () => { if (proOn('site')) proStep('core'); });
}

// ---------- 목표 문구 ----------
function proGoal() {
  const st = S.story, s = S.sectors[proBase()], site = s.site, o = proOutpost() || site, q = G.proReq;
  switch (st.step) {
    case 'outpost': return { text: '인근 버려진 전초기지 조사 — 표시 지점에서 [F] 유지', x: site.x, y: site.y };
    case 'materials': { const left = (st.salv || []).filter(p => !p.done); const p = left[0] || site; return { text: `건설 재료 확보 — 자재 더미 회수 ${3 - left.length}/3`, x: p.x, y: p.y }; }
    case 'site': { const n = G.enemies.filter(e => e.pro && !e.dead).length; return { text: `기지 부지 확보 — 주변 군락 개체 처리 (남은 ${n})`, x: site.x, y: site.y }; }
    case 'core': return { text: `기지 코어 설치 — 전초기지에서 [F] 고정 거점 재건 (고철 ${OUTPOST_REBUILD})`, x: site.x, y: site.y };
    case 'walls': return { text: `벽과 게이트 건설 — 연결된 방벽 ${Math.min(6, q ? q.walls : 0)}/6 · 게이트 ${Math.min(1, q ? q.gate : 0)}/1`, x: o.x, y: o.y };
    case 'turrets': return { text: `포탑과 발전기 설치 — 포탑 ${q && q.atk ? 1 : 0}/1 · 발전기 ${q && q.gen ? 1 : 0}/1 (기지 근처)`, x: o.x, y: o.y };
    case 'prod': return { text: '기본 생산 시설 건설 — 정련소 등 생산 시설 1개 (P 로 선택)', x: o.x, y: o.y };
    case 'residents': return { text: '주민 배치 — 주민 화면(C)에서 거주지를 전초기지 거점으로 변경', x: o.x, y: o.y };
    case 'defense': {
      if (G.proDef) { const D = G.proDef, n = G.enemies.filter(e => e.pdef && !e.dead).length + (D.q ? D.q.length : 0); const brk = D.brk && D.wt > 0 && D.w < PRO_WAVES.length ? ` · 정비 시간 ${Math.ceil(D.wt)}초` : ''; return { text: `첫 번째 기지 방어전 — ${Math.max(1, D.w)}/${PRO_WAVES.length} 파 · 남은 적 ${n}${brk}`, x: o.x, y: o.y }; }
      const nn = proNestNear(o); if (nn) return { text: '방어전 준비 — 기지 바로 옆에 군락(네스트)이 자랐다. 먼저 파괴하라', x: nn.x, y: nn.y };
      const t = G.proDefT > 0 ? ` (${Math.ceil(G.proDefT)}초 후 자동 시작)` : '';
      return { text: `첫 번째 기지 방어전 — 거점 남쪽에서 [F] 로 시작${t}${st.defFail ? ' · 재도전' : ''}`, x: o.x, y: o.y + 110 };
    }
    case 'normal': return { text: '기지 정상화 — 해린이 기지를 정비하는 중…', x: o.x, y: o.y };
  }
  return null;
}

// ---------- 상호작용 (storyInteracts 에서) ----------
function proInteracts(cand) {
  const st = S.story; if (!proActive()) return;
  const s = S.sectors[proBase()];
  if (st.step === 'outpost') cand(s.site.x, s.site.y, 150, '[F] 버려진 전초기지 조사 (유지)', () => startChannel(1.5, '전초기지 조사 중…', () => { SFX.play('level'); proStep('materials'); }), true);
  if (st.step === 'materials') for (const p of st.salv || []) if (!p.done) cand(p.x, p.y, 80, '[F] 자재 회수 (유지)', () => startChannel(1.4, '자재 분리 중…', () => proTakeSalv(p)), true);
  if (st.step === 'defense' && !G.proDef) { const o = proOutpost(); if (o) cand(o.x, o.y + 110, 90, st.defFail ? '[F] 방어전 재도전' : '[F] 방어전 시작', proDefStart); }
}

// ---------- 그리기 ----------
function drawPrologue(c, v) {
  if (!proActive()) return;
  const st = S.story;
  if (st.step === 'materials') for (const p of st.salv || []) {
    if (p.done || p.x < v.x0 - 60 || p.x > v.x1 + 60 || p.y < v.y0 - 60 || p.y > v.y1 + 60) continue;
    c.fillStyle = 'rgba(0,0,0,0.35)'; c.beginPath(); c.ellipse(p.x + 3, p.y + 6, 34, 18, 0, 0, TAU); c.fill();
    const box = (x, y, w, h, col) => { c.fillStyle = col; c.fillRect(p.x + x, p.y + y, w, h); c.strokeStyle = '#1a1612'; c.lineWidth = 2; c.strokeRect(p.x + x, p.y + y, w, h); };
    box(-26, -10, 24, 18, '#6a5a44'); box(0, -14, 26, 22, '#5a6068'); box(-14, -26, 22, 16, '#7a6a50');
    c.strokeStyle = '#9aa2a8'; c.lineWidth = 3; c.beginPath(); c.moveTo(-30 + p.x, 10 + p.y); c.lineTo(28 + p.x, -2 + p.y); c.stroke();
    c.globalCompositeOperation = 'lighter'; glow(c, p.x, p.y - 8, 36, `rgba(255,200,90,${0.12 + Math.sin(G.t * 3) * 0.06})`); c.globalCompositeOperation = 'source-over';
  }
  const o = proOutpost();
  if (o && (st.step === 'walls' || st.step === 'turrets' || st.step === 'prod')) {
    c.save(); c.setLineDash([18, 14]); c.lineDashOffset = -G.t * 20; c.strokeStyle = 'rgba(127,216,255,0.35)'; c.lineWidth = 3;
    c.beginPath(); c.arc(o.x, o.y, PRO_AREA, 0, TAU); c.stroke(); c.restore();
  }
  if (o && st.step === 'defense' && !G.proDef) {
    c.strokeStyle = `rgba(255,120,80,${0.5 + Math.sin(G.t * 4) * 0.3})`; c.lineWidth = 3; c.beginPath(); c.arc(o.x, o.y + 110, 30, 0, TAU); c.stroke();
  }
}
