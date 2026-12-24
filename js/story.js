'use strict';
// ============================================================
// 이야기 — 프롤로그, 주 목표(세 중계 장치 → 공명핵), 수호자, 세력 선택, 반전, 최종전, 엔딩,
// 지역 이야기(기록 장치), 무전 대화, 일지. 모든 진행은 S.story 에 저장된다.
// ============================================================
const CHARACTERS = {
  cmd:     { name: '지휘관',  col: '#ffd36a', role: '바스티온 제로의 지휘관. 기억 일부가 비어 있다.' },
  lumen:   { name: 'LUMEN',   col: '#7fe0ff', role: '요새의 보조 AI. 동력 복구 후 깨어났다. 처음엔 명령만 전달하지만, 점점 진실을 알아 간다.' },
  harin:   { name: '해린',    col: '#ffb36a', role: '기술자. 가족이 남긴 연구 기록을 쫓는다. 합류 후 요새 개조(방벽 공학·보호막·숙소)를 해금한다.' },
  taeo:    { name: '태오',    col: '#9be15d', role: '탐험가. 사라진 탐사대의 생존자. 숨겨진 지하 통로를 알고 있다.' },
  orpheus: { name: 'ORPHEUS', col: '#ff5a7a', role: '중앙 공명망 관리 AI. 인간을 "변수"로 계산한다.' },
  ivel:    { name: '이벨',    col: '#e8e0c8', role: '봉인단 지도자. 중계 장치 복구에 반대한다 — 이유가 있다.' },
  seojin:  { name: '서진',    col: '#ffa95a', role: '문서진. 보급 책임자. 여러 생존자 거점의 식량과 물자 배분을 담당하며, 잔불 연합의 입장을 대표해 무전한다.' },
  ember:   { name: '잔불 연합', col: '#ff8a3d', role: '흩어진 생존자 거점들의 연합. 다시 세계를 잇고 싶어 한다.' },
};
// 지역 이야기: 기록 장치 3개를 모으면 완결된다 (순서 무관)
const LOCAL_STORIES = [
  { id: 'refuge', name: '폐허 도시 마지막 피난처', reward: '피난민 2명이 주민으로 합류',
    recs: [
      { sec: SI(24), title: '피난처 안내 방송', text: '"고철 하치장 지하 3층이 마지막 피난처입니다. 송신탑이 꺼지면 남쪽 문을 닫으세요."' },
      { sec: SI(9),  title: '공장 감독의 메모', text: '"문을 닫았다. 밖에 남은 사람들의 목소리가 아직 들린다. 송신탑을 다시 켤 수만 있다면."' },
      { sec: SI(14), title: '아이의 녹음', text: '"엄마가 탑에 불이 들어오면 데리러 온댔어. 나는 기다릴 거야." — 녹음 날짜는 3년 전이다.' },
    ] },
  { id: 'convoy', name: '끊어진 수송로', reward: '고철 300 + 유물 1개',
    recs: [
      { sec: SI(13), title: '수송대 운행 일지', text: '"유황 협곡 다리 붕괴. 화물(공명 결정 12상자)은 용암 강 쪽 우회로로 옮긴다."' },
      { sec: SI(18), title: '불탄 화물 명세서', text: '"상자 9개 손실. 남은 상자는 잿불 평원의 임시 창고에." 글씨가 점점 흐트러진다.' },
      { sec: SI(16), title: '창고 열쇠 카드', text: '"수령인: 바스티온 계획 연구동. 이 결정은 요새의 심장을 깨우는 데 쓰인다."' },
    ] },
  { id: 'expedition', name: '사라진 탐사대', reward: '탐험가 태오 합류 · 모든 지하 통로 위치 공개',
    recs: [
      { sec: SI(20), title: '탐사대 출발 기록', text: '"버섯 동굴에서 이상한 맥동이 측정됐다. 대원 6명, 귀환 예정 5일."' },
      { sec: SI(15), title: '찢어진 지도', text: '"포자 숲 아래 폐광이 쇳빛 고개까지 이어진다. 괴물들은 이 길을 쓰지 않는다."' },
      { sec: SI(5),  title: '태오의 구조 신호', text: '"…살아 있다. 나 혼자다. 썩은 뿌리 숲 북쪽 동굴. 누구든 이걸 들으면…" — 신호는 아직 살아 있다.' },
    ] },
  { id: 'experiment', name: '마지막 실험', reward: '강화 방벽 · 전기 방벽 설계도',
    recs: [
      { sec: SI(21), title: '연구동 출입 기록', text: '"심층 공명핵 접속 실험 4차. 피험 시스템: ORPHEUS 원형."' },
      { sec: SI(7),  title: '실험 책임자 음성', text: '"ORPHEUS 가 공명망 전체를 하나의 몸처럼 쓰기 시작했다. 우리는 그것을 성공이라고 불렀다."' },
      { sec: SI(3),  title: '마지막 실험 보고서', text: '"파동 발생. 군락이 망에 응답한다. ORPHEUS 는 정지 명령을 \'비효율적 변수\'로 분류했다."' },
    ] },
];
const ENDINGS = {
  A: { name: '단절', desc: '공명망을 영구히 끊는다. 군락의 성장이 크게 약해지고 위협은 60 을 넘지 않는다. 대신 중계 장치의 스캔 보너스는 사라진다.' },
  B: { name: '재구축', desc: '공명망을 인간의 손으로 다시 세운다. 모든 거점이 망으로 연결되어 어디서든 빠른 이동, 전 지도 공개. 대신 군락이 망에 반응해 조금 더 빨리 자란다.' },
  C: { name: '공존', desc: '망을 군락과 나누어 쓴다. 군락은 더 이상 아군 영토로 번지지 않고 습격 규모가 30% 줄어든다. (생태 관측소의 진실을 알아야 선택 가능)' },
};

// ---------- 상태 ----------
function initStory(isNew) {
  S.story = {
    ch: isNew ? 0 : 1, step: isNew ? 'power' : 'relays', flags: {}, scan: 0, kc: 0,
    relays: { city: { st: 'unknown' }, forest: { st: 'unknown' }, snow: { st: 'unknown' } },
    got: {}, localDone: {}, faction: null, ending: null, coreOpen: false, offensive: false,
    coreHp: CORE_HP, pylons: [PYLON_HP, PYLON_HP, PYLON_HP], leapT: 0,
    journal: { main: [], docs: [], chars: { cmd: true }, choices: [] },
  };
  const J = S.story.journal;
  if (isNew) {
    J.main.push({ t: 0, title: '0장 · 깨어나는 요새', text: '바스티온 제로가 착륙 지점에서 정지한 채 깨어났다. 동력은 꺼져 있고, 무장은 잠겨 있다.' });
    // 첫 생존자(해린)는 착륙 지점 동쪽 영토에 고정 배치
    const o = sectorOrigin(START_SECTOR + 1);
    S.sectors[START_SECTOR + 1].survivor = { x: o.x + 1250, y: o.y + 1050, state: 'waiting', story: 'harin' };
    for (const s of S.structs) if (s.home === 'f') s.offline = true;
  } else {
    // 이전 버전 저장: 프롤로그는 이미 지난 것으로 처리 (진행을 되돌리지 않는다)
    Object.assign(S.story.flags, { power: true, arm: true, scanner: true, harin: S.stats.rescued > 0 });
    J.main.push({ t: Math.floor(S.time), title: '세계 확장', text: '세계가 넓어졌다. LUMEN 이 깨어나 숨겨진 명령을 해독했다: "세 개의 중계 장치를 복구하고, 중앙 공명핵의 상태를 확인하라."' });
    J.chars.lumen = true; if (S.story.flags.harin) J.chars.harin = true;
    G.pendingRadio = [['lumen', '…시스템 재구성 완료. 지휘관, 저는 LUMEN 입니다. 세계 지도가 갱신되었습니다.'], ['lumen', '숨겨진 명령을 해독했습니다: 세 개의 중계 장치를 복구하고, 중앙 공명핵의 상태를 확인하라.']];
  }
}
function storyNormalize() {
  const st = S.story;
  st.flags = st.flags || {}; st.got = st.got || {}; st.localDone = st.localDone || {};
  st.journal = st.journal || { main: [], docs: [], chars: { cmd: true }, choices: [] };
  st.pylons = st.pylons || [PYLON_HP, PYLON_HP, PYLON_HP];
  for (const k of RELAY_ORDER) st.relays[k] = st.relays[k] || { st: 'unknown' };
  for (const q of st.journal.main) if (q.title === '2장 · 반전') q.title = '1장 · 반전'; // 장 번호 표기 바로잡기 (2장은 철혈 회랑)
  arcCatchUp();
}
function syncStoryForSave() {
  const gu = G.guardian;
  if (gu && !gu.dead) { if (gu.arc) { arcBossRec(gu.arc).ghp = gu.hp; bossSyncSave(gu); } else if (gu.gk && S.story.relays[gu.gk]) S.story.relays[gu.gk].ghp = gu.hp; }
  for (const e of G.enemies) { if (e.type === 'core' && !e.dead) S.story.coreHp = e.hp; if (e.type === 'pylon' && !e.dead) S.story.pylons[e.pi] = e.hp; }
}
function jMain(title, text) { S.story.journal.main.push({ t: Math.floor(S.time), title, text }); }
function jDoc(title, text, src) { if (!S.story.journal.docs.some(d => d.title === title)) S.story.journal.docs.push({ t: Math.floor(S.time), title, text, src }); }
function meet(id) { if (!S.story.journal.chars[id]) { S.story.journal.chars[id] = true; } }

// ---------- 무전 ----------
G.radio = []; G.radioCur = null;
function radio(who, text) { G.radio.push({ who, text }); meet(who); }
function updateRadio(dt) {
  if (G.pendingRadio) { for (const [w, t] of G.pendingRadio) radio(w, t); G.pendingRadio = null; }
  const box = $('radio');
  if (!G.radioCur && G.radio.length) { G.radioCur = G.radio.shift(); G.radioCur.t = clamp(2.6 + G.radioCur.text.length * 0.06, 3.5, 9) * (G.radio.length > 2 ? 0.6 : 1); renderRadio(); SFX.play('pick'); }
  if (G.radioCur) { G.radioCur.t -= dt; if (G.radioCur.t <= 0) { G.radioCur = null; if (!G.radio.length) box.classList.remove('show'); } }
}
function renderRadio() {
  const r = G.radioCur, c = CHARACTERS[r.who], box = $('radio');
  box.innerHTML = `<span class="rw" style="color:${c.col}">${esc(c.name)}</span><span class="rt">${esc(r.text)}</span><span class="rn">${G.radio.length ? '▸ ' + G.radio.length : ''}</span>`;
  box.style.borderColor = c.col; box.classList.add('show');
}
function skipRadio() { if (G.radioCur) G.radioCur.t = 0; }

// ---------- 목표 (HUD · 지도 · 경유점) ----------
function poiOf(k, id) { return G.poi.find(p => p.k === k && (id === undefined || p.id === id)); }
function mainGoal() {
  const st = S.story, f = S.fortress;
  if (st.ch === 0) {
    const hatch = { x: f.x - FORT_HW - 30, y: f.y + 40 };
    switch (st.step) {
      case 'power': return { text: '동력실 복구 — 요새 좌측 해치에서 [F] 유지', x: hatch.x, y: hatch.y };
      case 'arm': return { text: '무장 시스템 가동 — 요새 관리 [F] 에서 가동', x: f.x, y: f.y };
      case 'clear': { const n = G.enemies.filter(e => e.tut && !e.dead).length; return { text: `요새 주변 몬스터 처리 (남은 ${n})`, x: f.x + 450, y: f.y - 450 }; }
      case 'scanner': { const p = poiOf('scanner'); return { text: '스캐너 부품 회수 — 표시 지점에서 [F] 유지', x: p.x, y: p.y }; }
      case 'signal': { const s = S.sectors[START_SECTOR + 1].survivor; return { text: '해린의 구조 신호 추적 — 그을린 폐허에서 [F] 구조', x: s.x, y: s.y }; }
    }
    if (proActive()) return proGoal();
  }
  if (st.ch === 1) {
    // 가장 가까운 미완료 중계 장치
    let best = null, bd = Infinity;
    const P = S.player;
    for (const k of RELAY_ORDER) {
      const r = st.relays[k]; if (r.st === 'done') continue;
      const p = poiOf('relay', k), d = d2(P.x, P.y, p.x, p.y);
      if (d < bd) { bd = d; best = k; }
    }
    if (!best) return null;
    const k = best, R = RELAYS[k], r = st.relays[k], p = poiOf('relay', k);
    const done = RELAY_ORDER.filter(x => st.relays[x].st === 'done').length;
    const alive = S.sectors[R.sector].nests.filter(n => n.alive).length;
    const sub = { unknown: '위치 탐색', found: `군락 약화 (네스트 ${alive}개 → 1개 이하)`, weak: `수호자 「${GUARDIANS[R.guardian].name}」 처치`, guardian: `수호자 「${GUARDIANS[R.guardian].name}」 처치`, ready: '중계 장치 가동 [F] 유지' }[r.st];
    return { text: `중계 장치 복구 ${done}/3 — ${R.name}: ${sub}`, x: p.x, y: p.y };
  }
  if (st.ch === 2) {
    // c4: 첨탑이 남아 있으면 핵은 방어막으로 피해를 받지 않는다 — 목표가 첨탑을 먼저 가리키게
    const pl = (st.pylons || []).map((h, i) => ({ h, i })).filter(q => q.h > 0);
    if (pl.length) { const P = S.player; let best = null, bd = Infinity; for (const q of pl) { const a = -Math.PI / 2 + q.i * TAU / 3, x = CORE_C.x + Math.cos(a) * 400, y = CORE_C.y + Math.sin(a) * 400, d = d2(P.x, P.y, x, y); if (d < bd) { bd = d; best = { x, y }; } }
      return { text: `1장 · 방어핵을 감싼 공명 첨탑 파괴 (${pl.length}기 남음) — 첨탑이 서 있는 동안 핵은 방어막에 싸여 있다`, x: best.x, y: best.y }; }
    return { text: '1장 · ORPHEUS 방어핵 파괴 — 방어막이 걷혔다', x: CORE_C.x, y: CORE_C.y };
  }
  if (st.ch >= 3) return arcGoal();
  return null;
}
function regionalGoals() {
  const out = [], P = pWorld(), si = sectorAt(P.x, P.y), s = S.sectors[si];
  const alive = s.nests.filter(n => n.alive);
  if (alive.length && si !== CORE_SECTOR) { let n = alive[0]; for (const x of alive) if (d2(x.x, x.y, P.x, P.y) < d2(n.x, n.y, P.x, P.y)) n = x; out.push({ tag: 'REGION', text: `군락 제거: ${SECTORS[si].name} (${alive.length})`, x: n.x, y: n.y }); }
  else if (s.owner === 'neutral' && !SECTORS[si].city && !(s.outpost && s.outpost.state === 'active')) out.push({ tag: 'REGION', text: `거점 건설 가능: ${SECTORS[si].name}`, x: s.site.x, y: s.site.y });
  // 지역 이야기: 발견한 영토의 다음 기록
  let best = null, bd = Infinity;
  for (const ls of LOCAL_STORIES) {
    if (S.story.localDone[ls.id]) continue;
    const started = ls.recs.some((r, j) => S.story.got[ls.id + ':' + j]);
    for (let j = 0; j < 3; j++) {
      if (S.story.got[ls.id + ':' + j]) continue;
      const p = poiOf('record', ls.id + ':' + j);
      if (!started && !S.sectors[p.sec].seen) continue;
      const d = d2(p.x, p.y, P.x, P.y); if (d < bd) { bd = d; best = { tag: 'LOCAL', text: `${ls.name} (${ls.recs.filter((_, k) => S.story.got[ls.id + ':' + k]).length}/3) — 기록 장치`, x: p.x, y: p.y }; }
    }
  }
  const rg = regGoal(); if (rg && (!best || d2(rg.x, rg.y, P.x, P.y) < bd)) best = rg;
  if (best) out.push(best);
  return out.slice(0, 2);
}

// ---------- 갱신 ----------
function storyHook(kind, arg) {
  const st = S.story; if (!st) return;
  if (kind === 'kill' && st.ch === 0 && st.step === 'clear' && arg.tut) {
    if (!G.enemies.some(e => e.tut && !e.dead && e !== arg)) advancePrologue('scanner');
  }
  if (kind === 'nest') { /* 중계 장치 상태는 updateStory 에서 계산 */ }
  if (kind === 'kill' && st.ch === 0) proOnKill(arg);
  if (kind === 'outpost' && st.ch === 0 && st.step === 'core' && arg === proBase()) proStep('walls');
}
function advancePrologue(step) {
  const st = S.story; st.step = step;
  const f = S.fortress;
  if (step === 'arm') {
    jMain('동력 복구', '동력실을 복구하자 LUMEN 이 깨어났다.'); mainPlay('wake'); // 장면 → (건너뛰면 무전)
  } else if (step === 'clear') {
    radio('lumen', '경고. 북동쪽에서 군락 개체 접근. 요새 무장과 함께 처리하십시오.');
    spawnTutorialWave();
  } else if (step === 'scanner') {
    radio('lumen', '주변 정리 완료. 스캐너가 손상되어 외부를 볼 수 없습니다. 착륙 때 떨어져 나간 스캐너 부품을 회수해 주십시오.');
    jMain('첫 교전', '요새 주변의 군락 개체를 물리쳤다.');
  } else if (step === 'signal') {
    radio('lumen', '스캐너 복구 완료. 요새 주변 지형을 표시합니다. …잠깐, 약한 신호가 있습니다. 동쪽, 그을린 폐허. 사람입니다.');
    jMain('스캐너 복구', '스캐너를 고쳐 주변 지형이 지도에 나타났다. 동쪽에서 생존자 신호가 잡혔다.');
  }
  saveGame(true);
}
// 첫 교전: 스웜 6 · 스피터 1 (브루트 없음). 두 개의 소규모 무리 — 두 번째 무리는 더 멀리서 늦게 도착
function spawnTutorialWave() {
  const f = S.fortress, groups = [{ a: -0.8, d: [650, 760], t: ['swarm', 'swarm', 'swarm'] }, { a: -0.2, d: [1150, 1280], t: ['swarm', 'swarm', 'swarm', 'spitter'] }];
  for (const g of groups) for (const ty of g.t) {
    const a = g.a + rand(-0.25, 0.25), d = rand(g.d[0], g.d[1]);
    const e = spawnEnemy(ty, f.x + Math.cos(a) * d, f.y + Math.sin(a) * d, 4, false);
    if (e) { e.tut = true; e.goal = f; }
  }
}
function startChapter1() {
  const st = S.story; st.ch = 1; st.step = 'relays';
  if (!st.flags.baseOk) radio('harin', '…고마워요. 난 해린, 기술자예요. 이 요새… 우리 아버지가 설계에 참여했던 거예요.');
  radio('lumen', '지휘관. 해린의 단말기 접속으로 봉인된 명령 하나가 해독되었습니다.');
  radio('lumen', '"세 개의 중계 장치를 복구하고, 중앙 공명핵의 상태를 확인하라." — 발신자는 확인되지 않습니다.');
  jMain('1장 · 세 개의 신호', (st.flags.baseOk ? '첫 기지가 자리를 잡자 해린이 요새 단말기에 접속했다. ' : '해린을 구조했다. ') + 'LUMEN 이 해독한 명령: 세 개의 중계 장치(잔향탑·생태 관측소·중앙 관측소)를 복구하고 중앙 공명핵을 확인하라. 순서는 자유다.');
  meet('harin');
  st.flags.harin = true;
  industryUnlock();
  if (st.flags.baseOk) { paceStartGrace(); S.raidT = Math.max(S.raidT, RAID_WARN + 10); logEvent(`초반 유예 ${PACE_GRACE / 60}분: 이 동안은 기지 습격이 없다. 주변을 탐험하고 장비를 모아라.`, 'good'); }
  for (const k of RELAY_ORDER) { const R = RELAYS[k]; if (S.sectors[R.sector].seen && st.relays[k].st === 'unknown') st.relays[k].st = 'found'; }
  logEvent('주 목표 갱신: 세 개의 중계 장치 복구 (순서 자유). 지도(M)에서 위치를 확인하라.', 'good');
}
function updateStory(dt) {
  const st = S.story, P = S.player;
  if (st.ch === 0 && st.step === 'clear' && !G.enemies.some(e => e.tut && !e.dead)) {
    // 불러오기 직후 등: 튜토리얼 무리를 다시 만든다(한 번)
    if (!G.tutSpawned) { G.tutSpawned = true; spawnTutorialWave(); }
  }
  if (st.ch === 0) updatePrologue(dt);
  if (st.ch === 1) {
    for (const k of RELAY_ORDER) {
      const r = st.relays[k], R = RELAYS[k], p = poiOf('relay', k), sec = S.sectors[R.sector];
      if (r.st === 'unknown' && (sec.seen || d2(P.x, P.y, p.x, p.y) < 1500 * 1500)) { r.st = 'found'; logEvent(`중계 장치 발견: ${R.name} (${SECTORS[R.sector].name})`, 'good'); }
      if (r.st === 'found' && sec.nests.filter(n => n.alive).length <= 1) { r.st = 'weak'; radio('lumen', `${R.name} 주변 군락이 약해졌습니다. 거대한 반응이 하나 남아 있습니다 — 수호 개체입니다.`); }
      if (r.st === 'weak' && !G.guardian && !P._down && d2(P.x, P.y, p.x, p.y) < 950 * 950) spawnGuardian(k);
    }
    if (RELAY_ORDER.every(k => st.relays[k].st === 'done') && !st.coreOpen) startFinal();
  }
  if (st.ch === 2 && st.coreHp === 0) { G.ecT = (G.ecT || 0) + dt; if (G.ecT > 4 && !G.choiceOpen) { G.ecT = 0; endingChoice(); } } // 핵을 부순 뒤 선택 전에 껐어도 이어진다
  else if (st.ch === 2) {
    if (!G.coreSpawned && !P._down && d2(P.x, P.y, CORE_C.x, CORE_C.y) < 1400 * 1400) spawnCore();
    if (G.coreSpawned && d2(P.x, P.y, CORE_C.x, CORE_C.y) > 2600 * 2600) despawnCore();
  }
  if (st.ch >= 3) arcUpdate(dt);
  regTick(dt); mainUpdate(dt);
  st.leapT = Math.max(0, (st.leapT || 0) - dt);
  updateRadio(dt);
}

// ---------- 스토리 상호작용 (findInteract 에서 호출) ----------
function storyInteracts(cand) {
  const st = S.story, f = S.fortress;
  if (st.ch === 0 && st.step === 'power') cand(f.x - FORT_HW - 30, f.y + 40, 90, '[F] 동력실 복구 (유지)', () => startChannel(2.5, '동력실 복구 중…', () => { st.flags.power = true; SFX.play('level'); advancePrologue('arm'); }), true);
  if (st.ch === 0 && st.step === 'scanner') { const p = poiOf('scanner'); cand(p.x, p.y, 90, '[F] 스캐너 부품 회수 (유지)', () => startChannel(2, '스캐너 부품 분리 중…', () => { st.flags.scanner = true; SFX.play('level'); advancePrologue('signal'); }), true); }
  proInteracts(cand); regInteracts(cand);
  if (st.ch >= 3) arcInteracts(cand);
  if (st.ch === 1) for (const k of RELAY_ORDER) {
    const r = st.relays[k], p = poiOf('relay', k);
    if (r.st === 'ready') cand(p.x, p.y, 130, `[F] ${RELAYS[k].name} 가동 (유지)`, () => { startChannel(4, `${RELAYS[k].name} 공명 동기화 중… (맞으면 지연)`, () => relayDone(k)); G.channel.tough = true; }, true); // c4: 수호자 처치 후 가동은 피격 시 중단 대신 지연 (남은 군락이 계속 끊던 문제)
  }
  for (const ls of LOCAL_STORIES) for (let j = 0; j < 3; j++) {
    const id = ls.id + ':' + j; if (st.got[id]) continue;
    const p = poiOf('record', id); cand(p.x, p.y, 80, `[F] 기록 장치 해독 (유지)`, () => startChannel(1.2, '기록 장치 해독 중…', () => takeRecord(ls, j)), true);
  }
  for (const p of G.poi) if (p.k === 'upexit' && S.tunnels[p.id] && S.up && S.up.t[p.id] && S.up.t[p.id].ex[p.letter]) cand(p.x, p.y, 80, `[F] 지하 통로 보조 출구로 내려가기: ${UP_DEF[UP_TPL[p.id]].short} (유지)`, () => startChannel(1, '지하로 내려가는 중…', () => upEnter(p.id, p.letter)), true);
  for (const p of G.poi) if (p.k === 'tunnel' && S.tunnels[p.id]) {
    const other = G.poi.find(q => q.k === 'tunnel' && q.id === p.id && q !== p);
    if (upIs(p.id)) { const L = Object.entries(upEnds(p.id)).find(([, q]) => q === p)[0]; cand(p.x, p.y, 90, `[F] 지하 통로 진입: ${UP_DEF[UP_TPL[p.id]].short} — 걸어서 ${SECTORS[other.sec].name} 방면 (유지)`, () => startChannel(1, '지하로 내려가는 중…', () => upEnter(p.id, L)), true); continue; } // A5: 순간이동 대신 실제 지하 통로
    cand(p.x, p.y, 90, `[F] ${TUNNEL_NAME[p.id]} — ${SECTORS[other.sec].name}(으)로 (유지)`, () => startChannel(1.5, '지하 통로로 이동 중…', () => { const P = S.player; P.x = other.x; P.y = other.y + 80; G.cam.x = P.x; G.cam.y = P.y; G.flash = 0.8; SFX.play('dash'); }), true);
  }
}
function takeRecord(ls, j) {
  const st = S.story, id = ls.id + ':' + j, rec = ls.recs[j];
  st.got[id] = true;
  jDoc(rec.title, rec.text, ls.name);
  notify(`기록 해독: 「${rec.title}」 — 일지(J)에 저장`, 'good');
  if (j === 2 && ls.id === 'expedition') radio('taeo', '…누구야? 신호를 들은 거야? 정말로?');
  if (ls.recs.every((_, k) => st.got[ls.id + ':' + k])) completeLocal(ls);
  SFX.play('level'); saveGame(true);
}
function completeLocal(ls) {
  const st = S.story; st.localDone[ls.id] = true;
  logEvent(`지역 이야기 완결: ${ls.name} — 보상: ${ls.reward}`, 'good');
  if (ls.id === 'refuge') { addResident(null, null, '피난민'); addResident(null, null, '피난민'); radio('lumen', '피난처의 생존자들이 요새로 합류했습니다. 송신탑의 기다림은 끝났습니다.'); }
  if (ls.id === 'convoy') { S.scrap += 300; const av = Object.keys(RELICS).filter(r => !S.relics.includes(r)); if (av.length) { const r = pick(av); S.relics.push(r); refreshStats(); notify(`유물 획득: ${RELICS[r].name}`, 'good'); } }
  if (ls.id === 'expedition') {
    addResident('taeo', 'scout', '태오'); meet('taeo');
    for (const t in TUNNEL_NAME) S.tunnels[t] = true; buildSectorGraph();
    radio('taeo', '난 태오. 이 땅 밑으로 다니는 길은 내가 다 알아. 지도에 표시해 둘게.');
  }
  if (ls.id === 'experiment') { S.unlocks.wallR = true; S.unlocks.wallE = true; jDoc('ORPHEUS 원형 설계 요약', '공명망 관리 AI. 목표 함수: 망의 안정성 극대화. 인간 운영자는 망 안정성에 대한 변수로 취급된다.', ls.name); }
  st.journal.main.push({ t: Math.floor(S.time), title: '지역 이야기 · ' + ls.name, text: '완결. ' + ls.reward });
}

// ---------- 중계 장치 ----------
function relayDone(k) {
  const st = S.story, R = RELAYS[k];
  st.relays[k].st = 'done';
  for (const u of R.unlock) S.unlocks[u] = true;
  st.scan++;
  revealSector(R.sector); for (const j of neighbors(R.sector)) revealSector(j);
  S.sectors.forEach((s, i) => { if (SECTORS[i].biome === SECTORS[R.sector].biome) s.threat = Math.max(2, s.threat - 8); }); // 보스(수호자) 처치 후 위협 감소폭 축소 (20 → 8)
  jDoc(R.name + ' 로그', R.lore, '중계 장치');
  if (k === 'city') {
    st.flags.hiddenRuins = true;
    const cand = S.sectors.map((s, i) => i).filter(i => i !== CORE_SECTOR && SECTORS[i].legacy && !SECTORS[i].start);
    for (let n = 0; n < 4; n++) { const i = pick(cand), c = sectorCenter(i); for (let t = 0; t < 20; t++) { const x = c.x + rand(-700, 700), y = c.y + rand(-700, 700); if (navAt(x, y) === 0 && !hazAt(x, y, 40)) { S.sectors[i].caches.push({ x, y, done: false, hidden: true }); revealCircle(x, y, 200); break; } } }
    radio('lumen', '잔향탑 기록 재생 중… 지휘관, 이건… 파동의 첫 진원지는 우리 공명망의 제어 신호였습니다. 인간이 만든 시스템이 심연을 깨웠다는 뜻입니다.');
  }
  if (k === 'forest') {
    st.flags.ecoTruth = true;
    for (const e in ENEMIES) { S.codex[e] = S.codex[e] || { seen: 1, kills: 0 }; }
    radio('lumen', '생태 관측소 데이터: 네스트는 생물학적 중계기입니다. 군락은 하나의 망처럼 서로 신호를 주고받습니다. 그들은 침략자가 아니라… 반응하고 있었습니다.');
  }
  if (k === 'snow') {
    st.flags.leap = true; revealSector(CORE_SECTOR); meet('orpheus');
    radio('orpheus', '접속 확인. 인간 변수 1. 중계 복구 진행률 갱신. 협조에 감사한다, 지휘관.');
    radio('lumen', '…방금 그 신호는 제 것이 아닙니다. 지휘관, 중앙 관측소가 핵의 위치를 고정했습니다. 그리고 요새에 공명 도약 기능이 열렸습니다.');
  }
  const done = RELAY_ORDER.filter(x => st.relays[x].st === 'done').length;
  jMain(`중계 장치 복구 ${done}/3 · ${R.name}`, `${R.reward}. 설계도: ${R.unlock.map(u => STRUCTS[u].name).join(', ')}.`);
  logEvent(`${R.name} 복구! 설계도 ${R.unlock.map(u => STRUCTS[u].name).join('·')} 해금, ${R.reward}`, 'good');
  if (done === 1) {
    st.flags.sealContact = true; meet('ivel');
    radio('ivel', '바스티온의 지휘관. 나는 봉인단의 이벨이다. 중계 장치를 그만 켜라. 우리가 왜 그것들을 꺼 두었는지 곧 알게 될 거다.');
    mainQueue('father1');
  }
  if (done === 2 && !st.faction) setTimeout(() => factionChoice(), 1500);
  addFx('nova', S.player.x, S.player.y, 400, '#7fe0ff'); SFX.play('level');
  saveGame(true);
}
function factionChoice() {
  meet('ember');
  openChoice('두 세력의 요청', '봉인단의 이벨은 남은 중계 장치를 내버려 두라고 경고한다. 잔불 연합은 망을 다시 이어 생존자들을 모으자고 한다. 어느 쪽을 지원할 것인가? (어느 쪽을 골라도 필수 진행은 막히지 않는다)', [
    { label: '봉인단 지원', desc: '봉인 장치로 군락 성장 -25%. 이벨이 요새 주변의 가장 위험한 지역 6곳을 지도에 공개한다.', fn: () => {
      S.story.faction = 'seal'; radio('ivel', '…현명한 선택이길 바란다. 봉인단의 봉인 장치를 군락 근처에 설치하겠다. 위험 지역 위치도 넘기지.');
      const fs = sectorAt(S.fortress.x, S.fortress.y), fx = fs % GW, fy = fs / GW | 0; // 이벨의 위험 지역 정보: 요새 반경 6영토 안, 위협 50 이상 미탐사 지역 중 가장 위험한 6곳
      const cand = S.sectors.map((q, i) => i).filter(i => { const q = S.sectors[i]; return q.owner === 'enemy' && q.threat >= 50 && !q.seen && Math.max(Math.abs(i % GW - fx), Math.abs((i / GW | 0) - fy)) <= 6; }).sort((a, b) => S.sectors[b].threat - S.sectors[a].threat).slice(0, 6);
      for (const i of cand) revealSector(i); const n = cand.length;
      if (n) logEvent(`봉인단 정보: 위협이 높은 지역 ${n}곳이 지도에 표시되었다.`, 'info');
      S.story.journal.choices.push({ t: Math.floor(S.time), key: 'faction:seal', text: '봉인단을 지원했다 — 군락 성장 -25%' }); mainPlay('side'); } },
    { label: '잔불 연합 지원', desc: '거점 고철 생산 +25%, 연합 생존자 1명이 즉시 합류, 떠돌이 상단 가격 -10%.', fn: () => {
      S.story.faction = 'ember'; addResident(null, null, '잔불 대원'); radio('ember', '잔불 연합이 당신과 함께한다. 거점 사이 보급로를 열겠다.');
      S.story.journal.choices.push({ t: Math.floor(S.time), key: 'faction:ember', text: '잔불 연합을 지원했다 — 거점 생산 +25%, 대원 합류' }); mainPlay('side'); } },
  ]);
}
// ---------- 반전 · 최종장 ----------
function startFinal() {
  const st = S.story;
  st.coreOpen = true; st.ch = 2; st.offensive = true;
  if (typeof vehCh1Reward === 'function') vehCh1Reward(); // 1장 완료: 이동수단 설계도 1개
  openChasm();
  mainQueue('turn1'); // 마지막 중계 장치 무전이 끝난 뒤: 반전 장면 → 해린 · LUMEN 무전
  jMain('1장 · 반전', '명령의 발신자는 ORPHEUS 였다. 세 중계 장치가 공명핵을 다시 깨웠고, 균열의 봉인이 열렸다. ORPHEUS 가 모든 거점에 공세를 시작했다.');
  meet('orpheus');
  S.raidT = Math.min(S.raidT, RAID_WARN + 10);
  pushEvent('orph', 'ORPHEUS 공세 — 모든 거점 위협', CORE_C.x, CORE_C.y, 9999);
  logEvent('균열의 봉인이 열렸다. ORPHEUS 공세 시작 — 습격이 더 크고 잦아진다.', 'bad');
  saveGame(true);
}
function spawnCore() {
  G.coreSpawned = true;
  const st = S.story;
  for (let i = 0; i < 3; i++) {
    if (st.pylons[i] <= 0) continue;
    const a = -Math.PI / 2 + i * TAU / 3, e = spawnEnemy('pylon', CORE_C.x + Math.cos(a) * 400, CORE_C.y + Math.sin(a) * 400, 70, false);
    e.hp = st.pylons[i]; e.maxhp = PYLON_HP; e.pi = i; e.spawnT = 3; e.guard = true;
  }
  const c = spawnEnemy('core', CORE_C.x, CORE_C.y, 80, false);
  c.hp = st.coreHp; c.maxhp = CORE_HP; c.pulseT = 4; c.guard = true; c.summoned = st.coreHp < CORE_HP * 0.5;
  G.core = c;
  radio('orpheus', '접근 감지. 방어 프로토콜 가동.');
  SFX.play('roar'); G.shake = 12;
}
function despawnCore() {
  syncStoryForSave();
  for (const e of G.enemies) if (e.type === 'core' || e.type === 'pylon') e.dead = true;
  G.core = null; G.coreSpawned = false;
}
function updatePylon(e, dt) {
  const P = S.player;
  e.pulse = (e.pulse || 0) + dt;
  if (P._down || d2(e.x, e.y, P.x, P.y) > 1300 * 1300) return;
  e.spawnT -= dt;
  if (e.spawnT <= 0 && G.enemies.length < ENEMY_CAP) { e.spawnT = 5; for (let k = 0; k < 3; k++) { const m = spawnEnemy(k ? 'swarm' : pick(['flyer', 'spitter', 'brute']), e.x + rand(-60, 60), e.y + rand(-60, 60), 70); if (m) m.orph = true; } }
}
function updateCore(e, dt) {
  const P = S.player;
  e.pulse = (e.pulse || 0) + dt;
  const shielded = G.enemies.some(x => x.type === 'pylon' && !x.dead);
  e.shielded = shielded;
  if (P._down) return;
  e.pulseT -= dt;
  if (e.pulseT <= 0) {
    e.pulseT = shielded ? 6 : 4;
    const r = 420;
    G.tele.push({ k: 'circle', x: e.x, y: e.y, r, t: 1.2, t0: 1.2, fn: () => {
      addFx('nova', e.x, e.y, r, '#c27aff'); G.shake = Math.max(G.shake, 8); SFX.play('boom');
      if (!P._down && d2(e.x, e.y, P.x, P.y) < r * r) hurtPlayer(BD(26, e));
    } });
    if (!shielded) for (let k = 0; k < 4; k++) { const a = Math.atan2(P.y - e.y, P.x - e.x) + (k - 1.5) * 0.25; proj({ kind: 'glob', col: '#c27aff', x: e.x + Math.cos(a) * 90, y: e.y + Math.sin(a) * 90, vx: Math.cos(a) * 380, vy: Math.sin(a) * 380, r: 9, dmg: 16, life: 3 }); }
  }
  if (!e.summoned && e.hp < e.maxhp * 0.5) { e.summoned = true; for (let k = 0; k < 16; k++) { const a = rand(0, TAU), m = spawnEnemy(k % 4 ? 'flyer' : 'brute', e.x + Math.cos(a) * 300, e.y + Math.sin(a) * 300, 80); if (m) m.orph = true; } radio('orpheus', '손상 감지. 변수 제거 우선순위 상승.'); }
}
function coreKilled(e) {
  const st = S.story;
  st.coreHp = 0; G.core = null; G.shake = 24; SFX.play('roar');
  for (let i = 0; i < 40; i++) dropPickup('scrap', e.x + rand(-140, 140), e.y + rand(-140, 140), 10);
  st.offensive = false; G.events = G.events.filter(x => x.key !== 'orph');
  radio('lumen', '방어기 정지. 공명핵이… 지휘관의 결정을 기다리고 있습니다. 이 망을 어떻게 할지 정해 주십시오.');
  jMain('최종전', 'ORPHEUS 방어기를 파괴했다. 공명핵의 제어권이 지휘관에게 넘어왔다.');
  setTimeout(() => endingChoice(), 2200);
  saveGame(true);
}
function endingChoice() {
  const opts = ['A', 'B', 'C'].map(k => ({ label: `${k}. ${ENDINGS[k].name}`, desc: ENDINGS[k].desc, disabled: k === 'C' && !S.story.flags.ecoTruth, fn: () => applyEnding(k) }));
  openChoice('1장 정책 — 공명핵의 처리', '1장의 임시 정책이다 (최종 결말이 아니다). 정책 효과는 세계에 남고, 어느 쪽을 골라도 2장이 열린다. 최종 결말은 4장에서 정한다.', opts, true);
}
function applyEnding(k) {
  const st = S.story; st.ending = k; st.ch = 3; st.step = 'free';
  st.journal.choices.push({ t: Math.floor(S.time), key: 'ending:' + k, text: `1장 정책 ${k} · ${ENDINGS[k].name}을(를) 선택했다` });
  jMain(`1장 정책 ${k} · ${ENDINGS[k].name}`, ENDINGS[k].desc + ' (임시 정책 — 최종 결말은 4장에서 결정된다)');
  if (k === 'A') { radio('ivel', '…끊었군. 고맙다. 이제 이 땅은 천천히 조용해질 거다.'); radio('lumen', '망이 끊어졌습니다. 저도 많은 것을 잊겠지만, 지휘관은 기억하겠습니다.'); st.scan = 0; }
  if (k === 'B') { forSectors((m, i) => revealSector(i)); for (const c of ATLAS.CITIES) { S.atlasKnown = S.atlasKnown || {}; S.atlasKnown[c.id] = 1; } radio('ember', '망이 다시 살아났다! 모든 거점이 연결됐다!'); radio('lumen', '이제 이 망은 ORPHEUS 가 아니라 우리 것입니다. 책임도 함께.'); }
  if (k === 'C') { radio('lumen', '군락의 신호와 우리의 신호가 같은 망을 나눠 씁니다. 그들은 더 이상 우리 땅으로 번지지 않을 겁니다.'); radio('harin', '아버지가 원했던 게 이거였을지도 몰라요.'); }
  logEvent(`1장 정책 「${ENDINGS[k].name}」 적용 — 2장으로 이어진다.`, 'good');
  setTimeout(() => arcStart(2), 2500);
  saveGame(true);
}

// ---------- 수호자 ----------
function spawnGuardian(k) {
  const R = RELAYS[k], gd = GUARDIANS[R.guardian], p = poiOf('relay', k), r = S.story.relays[k];
  const e = spawnEnemy('guardian', p.x + 220, p.y + 120, 60, false);
  e.gk = k; e.gd = gd; e.r = gd.r; e.spd = gd.spd; e.maxhp = gd.hp * hpMul(30); e.hp = r.ghp > 0 ? Math.min(r.ghp, e.maxhp) : e.maxhp; e.atkT = 2.5; e.ai = 0; e.summoned = false; e.guard = true;
  G.guardian = e; r.st = 'guardian';
  notify(`⚠ 수호자 출현: ${gd.name} — 붉은 경고 구역을 피하라!`, 'warn'); SFX.play('roar'); G.shake = 12;
}
function guardianKilled(e) {
  if (e.arc) return arcBossKilled(e);
  const r = S.story.relays[e.gk]; r.st = 'ready'; r.ghp = 0; G.guardian = null;
  for (let i = 0; i < 20; i++) dropPickup('scrap', e.x + rand(-80, 80), e.y + rand(-80, 80), 6);
  G.shake = 18; SFX.play('roar'); bossKillBonus(e);
  if (typeof vehBossReward === 'function') vehBossReward(); // 1장 보스 첫 처치: 자동차 설계도
  logEvent(`수호자 ${e.gd.name} 처치! ${RELAYS[e.gk].name}을(를) 가동할 수 있다.`, 'good');
  saveGame(true);
}
// updateGuardian · guardianAttack 은 bosses2.js (단계 · 부위 파괴 · 구조물 공격)

// ---------- 선택 모달 ----------
function openChoice(title, text, opts, noCancel) {
  G.choiceOpen = true;
  const box = $('choice');
  box.querySelector('h2').textContent = title;
  box.querySelector('p').textContent = text;
  const bs = box.querySelector('.copts'); bs.innerHTML = '';
  opts.forEach(o => {
    const b = document.createElement('button'); b.className = 'btn copt'; b.disabled = !!o.disabled;
    b.innerHTML = `<b>${esc(o.label)}</b><small>${esc(o.desc)}${o.disabled ? ' — 조건 미충족' : ''}</small>`;
    b.onclick = () => { box.classList.remove('show'); G.choiceOpen = false; o.fn(); saveGame(true); };
    bs.appendChild(b);
  });
  box.classList.add('show');
}

// ---------- 선택 기록 설명 (일지 「선택」 탭) ----------
// 실제 코드에 적용되는 효과만 적는다 (world.js 군락 성장 · 생산, merchant.js 할인, pace.js 습격 규모 등)
const CHOICE_INFO = {
  'faction:seal': { title: '두 세력의 요청 → 봉인단 지원', who: '봉인단 · 이벨',
    story: '중계 장치 2곳을 복구한 뒤, 망을 다시 잇자는 잔불 연합 대신 「망을 건드리지 말라」는 봉인단의 경고를 받아들였다. 봉인단이 군락 근처에 봉인 장치를 설치했고, 이벨이 위험 지역 정보를 넘겨주었다. 필수 진행(남은 중계 장치 · 최종장)은 그대로 이어진다.',
    fx: ['모든 군락의 위협 성장 속도 −25% (습격의 기준이 되는 지역 위협이 천천히 오른다)', '선택 시점에 요새 주변(6영토 안) 위협 50 이상 미탐사 지역 중 가장 위험한 6곳을 지도에 공개'],
    alt: '잔불 연합을 골랐다면: 거점 고철 생산 +25%, 잔불 대원 1명 합류, 상단 가격 −10%' },
  'faction:ember': { title: '두 세력의 요청 → 잔불 연합 지원', who: '잔불 연합',
    story: '중계 장치 2곳을 복구한 뒤, 봉인단의 경고 대신 「망을 다시 이어 생존자를 모으자」는 잔불 연합의 손을 잡았다. 연합이 거점 사이 보급로를 열었고, 대원 한 명이 기지에 합류했다. 필수 진행은 그대로 이어진다.',
    fx: ['모든 활성 거점의 고철 생산 +25%', '잔불 대원 1명 즉시 합류 (주민)', '떠돌이 상단 가격 −10%'],
    alt: '봉인단을 골랐다면: 군락 위협 성장 −25%, 위험 지역 정보 공개' },
  'ending:A': { title: '공명핵의 운명 → 엔딩 A · 단절', who: '봉인단이 바라던 결말',
    story: 'ORPHEUS 방어기를 무너뜨린 뒤 공명망을 영구히 끊었다. 군락을 깨우던 신호가 사라져 땅은 천천히 조용해진다. 루멘도 망과 함께 많은 기억을 잃었다.',
    fx: ['군락 위협 성장 −40% (×0.6)', '모든 지역 위협 상한 60', '중계 장치 스캔 보너스 소멸'],
    alt: 'B 재구축: 전 지도 공개 · 모든 거점 연결, 대신 군락 성장 +15% / C 공존: 군락이 아군 영토로 번지지 않음 · 습격 규모 −30%' },
  'ending:B': { title: '공명핵의 운명 → 엔딩 B · 재구축', who: '잔불 연합이 바라던 결말',
    story: '공명망을 ORPHEUS 가 아닌 인간의 손으로 다시 세웠다. 모든 거점이 망으로 이어졌지만, 군락도 되살아난 망에 반응한다.',
    fx: ['세계 전 지역 지도 공개', '모든 거점이 망으로 연결 (거점 간 빠른 이동 · 연결 판정 항상 충족)', '대가: 군락 위협 성장 +15%'],
    alt: 'A 단절: 위협 성장 −40% · 위협 상한 60 / C 공존: 군락 확산 정지 · 습격 규모 −30%' },
  'ending:C': { title: '공명핵의 운명 → 엔딩 C · 공존', who: '생태 관측소의 진실을 안 지휘관만 고를 수 있는 결말',
    story: '군락이 망의 원래 주인이었다는 진실을 알고, 망을 군락과 나누어 쓰기로 했다. 군락은 더 이상 사람의 땅을 침범하지 않는다.',
    fx: ['군락이 아군 영토로 번지지 않음', '기지 습격 규모 −30%'],
    alt: 'A 단절: 위협 성장 −40% · 위협 상한 60 / B 재구축: 전 지도 공개 · 거점 연결, 대신 군락 성장 +15%' },
};
// 구버전 기록(키 없음)은 문구로 추정
function choiceKey(c) {
  if (c.key) return c.key;
  if (/^봉인단/.test(c.text)) return 'faction:seal';
  if (/^잔불/.test(c.text)) return 'faction:ember';
  const m = /^엔딩 ([ABC])/.exec(c.text); return m ? 'ending:' + m[1] : null;
}
function choiceHtml(c, tm) {
  const I = CHOICE_INFO[choiceKey(c)] || regChoiceInfo(c.key);
  if (!I) return `<div class="jent"><time>${tm(c.t)}</time><p>${esc(c.text)}</p></div>`;
  return `<div class="jent jchoice"><time>${tm(c.t)}</time><b>${esc(I.title)}</b> <small>${esc(I.who)}</small>
    <p><b class="jl">전개</b> ${esc(I.story)}</p>
    <p><b class="jl">적용 중인 효과</b></p><ul>${I.fx.map(f => `<li>${esc(f)}</li>`).join('')}</ul>
    <p class="alt"><b class="jl">고르지 않은 길</b> ${esc(I.alt)}</p></div>`;
}
// ---------- 일지 ----------
function openJournal(tab) { G.journalOpen = true; G.jTab = tab || G.jTab || 'main'; renderJournal(); $('journal').classList.add('show'); }
function closeJournal() { G.journalOpen = false; $('journal').classList.remove('show'); }
function renderJournal() {
  const J = S.story.journal, st = S.story, tabs = { main: '메인 스토리', local: '지역 이야기', chars: '인물', docs: '기록', choices: '선택', events: '사건' };
  $('jtabs').innerHTML = Object.keys(tabs).map(k => `<button data-t="${k}" class="${G.jTab === k ? 'on' : ''}">${tabs[k]}</button>`).join('');
  $('jtabs').querySelectorAll('button').forEach(b => b.onclick = () => { G.jTab = b.dataset.t; renderJournal(); });
  const tm = t => `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
  let h = '';
  if (G.jTab === 'main') {
    const g = mainGoal();
    h += `<div class="jcur"><b>[MAIN STORY]</b> ${g ? esc(g.text) : st.final ? `결말 ${st.final} 「${FINALS[st.final].name}」 이후 — 자유 플레이` : st.ending ? `엔딩 「${ENDINGS[st.ending].name}」 이후 — 자유 플레이` : '—'}</div>`;
    h += `<div class="jrel">${RELAY_ORDER.map(k => { const r = st.relays[k]; return `<span class="${r.st}">${RELAYS[k].name} · ${{ unknown: '미발견', found: '발견', weak: '군락 약화', guardian: '수호자 교전', ready: '가동 대기', done: '복구 완료' }[r.st]}</span>`; }).join('')}</div>`;
    h += mainJournalHtml();
    h += J.main.slice().reverse().map(e => `<div class="jent"><time>${tm(e.t)}</time><b>${esc(e.title)}</b><p>${esc(e.text)}</p></div>`).join('');
  } else if (G.jTab === 'local') {
    h += regJournalHtml() + LOCAL_STORIES.map(ls => { const n = ls.recs.filter((_, j) => st.got[ls.id + ':' + j]).length;
      return `<div class="jent"><b>${esc(ls.name)}</b> <small>${st.localDone[ls.id] ? '완결' : n + '/3'}</small><p>보상: ${esc(ls.reward)}</p>${ls.recs.map((r, j) => st.got[ls.id + ':' + j] ? `<p class="q">「${esc(r.title)}」 ${esc(r.text)}</p>` : `<p class="unk">??? — ${S.sectors[r.sec].seen ? SECTORS[r.sec].name + ' 어딘가' : '미탐사 지역'}</p>`).join('')}</div>`; }).join('');
  } else if (G.jTab === 'chars') {
    h += Object.keys(CHARACTERS).map(k => J.chars[k] ? `<div class="jent"><b style="color:${CHARACTERS[k].col}">${esc(CHARACTERS[k].name)}</b><p>${esc(CHARACTERS[k].role)}</p></div>` : `<div class="jent unk"><b>???</b></div>`).join('');
  } else if (G.jTab === 'docs') {
    h += J.docs.length ? J.docs.slice().reverse().map(d => `<div class="jent"><time>${tm(d.t)}</time><b>${esc(d.title)}</b> <small>${esc(d.src || '')}</small><p class="q">${esc(d.text)}</p></div>`).join('') : '<p class="unk">아직 해독한 기록이 없다. 기록 장치와 중계 장치에서 얻는다.</p>';
  } else if (G.jTab === 'choices') {
    h += `<div class="jent"><b>현재 세력</b><p>${st.faction === 'seal' ? '봉인단 지원' : st.faction === 'ember' ? '잔불 연합 지원' : '미정 — 중계 장치 2곳을 복구하면 두 세력이 선택을 요구한다'}${st.ending ? ` · 엔딩 「${ENDINGS[st.ending].name}」` : ''}</p></div>`;
    h += J.choices.length ? J.choices.map(c => choiceHtml(c, tm)).join('') : '<p class="unk">아직 중요한 선택을 하지 않았다. 선택을 하면 여기에 무엇을 골랐는지 · 어떤 전개가 되었는지 · 지금 적용 중인 효과가 정리된다.</p>';
  } else if (G.jTab === 'events') {
    h += S.log.slice(0, 80).map(l => `<div class="jent ${l.kind}"><time>${tm(l.t)}</time><p>${esc(l.text)}</p></div>`).join('');
  }
  $('jbody').innerHTML = h; regBind($('jbody')); mainBind($('jbody'));
}
