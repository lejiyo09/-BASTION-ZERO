'use strict';
// ============================================================
// 본편 대화 · 시네마틱: 언제 나오는지 · 저장 · 다시 보기 · 지역 흔적
//  (반전 장면은 다음 목표 무전이 딸려 있어서, 습격이 계속돼도 45초 뒤에는 나온다)
//  진행 결과(단계 · 보상 · 선택)는 항상 장면보다 먼저 적용된다. 건너뛰면 원래 있던 무전으로 대신 들려준다.
//  본 장면: S.story.cine['main:' + id]   대기 중: S.story.scn.q (저장됨)   그때의 상황: S.story.scn.x[id]
// ============================================================
// past: 이 장면의 때가 이미 지났는가 (이전 버전에서 지나간 저장도 일지에서 볼 수 있게)
const MAIN_DEF = {
  open:       { ch: '프롤로그', nm: '착륙 직후', past: () => true },
  wake:       { ch: '프롤로그', nm: '깨어나는 요새', past: s => s.ch > 0 || !!s.flags.power, rad: () => [['lumen', '…전력 흐름 안정. 저는 LUMEN, 바스티온 제로의 보조 지능입니다. 지휘관, 다시 뵙게 되어 다행입니다.']], after: () => radio('lumen', '요새 무장이 잠겨 있습니다. 요새 관리 화면에서 무장 시스템을 가동해 주십시오.') },
  harin:      { ch: '프롤로그', nm: '그을린 폐허의 신호', past: s => !!s.flags.harin || s.ch > 0, rad: () => [['harin', '…고마워요. 난 해린, 기술자예요. 이 요새… 우리 아버지가 설계에 참여했던 거예요.']], after: () => radio('harin', '요새 하나로는 오래 못 버텨요. 착륙 지점 남서쪽에 개척단 전초기지가 있었어요. 거기부터 확인해요.') },
  father1:    { ch: '1장', nm: '오래된 서명', talk: 1, past: s => RELAY_ORDER.some(k => s.relays[k].st === 'done') },
  side:       { ch: '1장', nm: '고르지 않은 길', past: s => !!s.faction },
  turn1:      { ch: '1장', nm: '세 번째 신호', past: s => !!s.coreOpen || s.ch > 1, rad: () => [['orpheus', '세 개의 중계 장치 복구 확인. 공명핵 재가동 조건 충족. 인간 변수의 역할은 종료되었다.'], ['lumen', '지휘관… 그 명령을 보낸 건 ORPHEUS 였습니다. 우리는 그의 손으로 망을 다시 연결한 겁니다. 저는… 몰랐습니다.']], after: () => { radio('harin', '균열 봉인이 풀렸어요! 핵으로 가는 길이 세 방향으로 열렸어요. 지금 막지 않으면 끝이에요.'); radio('lumen', 'ORPHEUS 가 모든 거점을 향해 공세를 시작했습니다. 핵을 지키는 방어기를 파괴해야 합니다.'); } },
  ch2_road:   { ch: '2장', nm: '바르카로 가는 길', talk: 1, past: (s, A) => !!A && (A.n > 2 || (A.n === 2 && A.step !== 'arrive')) },
  father2:    { ch: '2장', nm: '미완성 설계도', past: (s, A) => !!A && !!A.done.factory },
  p0:         { ch: '2장', nm: '플랫폼 0', past: (s, A) => !!A && !!A.rec.p0, after: () => radio('lumen', '…권한 오류. 아니, 열렸습니다. 운행 일지: 외부 신호를 상위 채널로 중계 — 경고. 고가 철도에서 대형 기계 반응!') },
  ivel_why:   { ch: '3장', nm: '그날의 전원', past: (s, A) => !!A && A.n >= 3 },
  exped:      { ch: '3장', nm: '여섯 개의 신호기', past: (s, A) => !!A && !!A.rec.exped, rad: x => [x.taeo ? ['taeo', '…이건 우리 탐사대 신호기야. 다들… 날 살리려고 흩어졌던 거였어.'] : ['lumen', '탐사대의 신호기가 펌프 아래에 묶여 있습니다.']] },
  taeo_aft:   { ch: '3장', nm: '신호기를 찾은 다음 날', talk: 1, past: (s, A) => !!A && !!A.rec.exped && !!(s.localDone && s.localDone.expedition) && A.n >= 5 },
  heart:      { ch: '3장', nm: '군락의 심장', past: (s, A) => !!A && !!A.rec.heart, after: () => arcHeartChoice() },
  truth:      { ch: '3장', nm: '봉인을 명령한 사람', past: (s, A) => !!A && !!A.rec.lumen, rad: x => [...mainHeartLine(x), ['lumen', '지휘관… 기억이 돌아왔습니다. ZERO 프로토콜을 준비한 사람은 과거의 지휘관 — 당신이었습니다. 저는 명령을 받아 기억과 권한을 봉인했습니다.']] },
  ch4_eve:    { ch: '4장', nm: '마지막 밤길', past: (s, A) => !!A && (A.n >= 5 || (A.n === 4 && !['arrive', 'march'].includes(A.step))) },
  lab:        { ch: '4장', nm: '최종 연구소', past: (s, A) => !!A && (A.n >= 5 || (A.n === 4 && !['arrive', 'march'].includes(A.step))), rad: () => [['harin', '여기예요… 아버지의 연구소. 지휘관, 당신의 기록도 여기 있을 거예요.']] },
  orph_talk:  { ch: '4장', nm: '계산과 생존', past: (s, A) => !!A && (A.n >= 5 || (A.n === 4 && ['consoles', 'choice'].includes(A.step))) }, // 끝나면 arcUpdate 가 본체를 불러낸다
  orph_end:   { ch: '4장', nm: '정지', past: (s, A) => !!A && (A.n >= 5 || (A.n === 4 && ['consoles', 'choice'].includes(A.step))) },
  end:        { ch: '결말', nm: '후일담', past: s => !!s.final },
};
function mainHeartLine(x) { return x.heart !== 'stable' ? [['lumen', '끝났습니다. 침수권의 군락 반응이 사라졌습니다.']] : x.taeo ? [['taeo', '…동료들이 지키려던 게 이거였나 봐. 고마워.']] : []; }
const MAIN_IDS = Object.keys(MAIN_DEF), MANY_REGIONS = 6; // 지역 이야기 6곳 이상 → 후일담 「여러 지역」
function mainSt() { const st = S.story; const q = st.scn || (st.scn = {}); q.q = q.q || []; q.x = q.x || {}; st.cine = st.cine || {}; return q; }
function mainSeen(id) { return !!(S.story.cine && S.story.cine['main:' + id]); }
function mainPast(id) { return !!MAIN_DEF[id].past(S.story, S.story.arc); }
function mainCtx(id) {
  const st = S.story, A = st.arc || { flags: {} }, h = A.flags && A.flags.heart;
  const x = { fac: st.faction || null, heart: h || null, fin: st.final || 'A', many: regDone() >= MANY_REGIONS };
  x.taeo = id === 'exped' || id === 'truth' ? vehTaeo() : !!(st.localDone && st.localDone.expedition) || S.colony.residents.some(r => r.special === 'taeo'); return x;
}
function mainMeet(L) { for (const [w] of L) if (w) meet(w); }
function mainTalkLines(id) { return MAIN_TALK[id].map(([w, t]) => [CHARACTERS[w].name, t]); }
// 지금 튼다. 다른 장면 · 대화 · 선택 창이 떠 있으면 끝난 뒤에
function mainPlay(id) {
  if (G.cine || G.talk || G.choiceOpen) return mainSoon(id, 0.3);
  const D = MAIN_DEF[id], q = mainSt(), x = q.x[id] || (q.x[id] = mainCtx(id));
  const fin = sk => { S.story.cine['main:' + id] = 1; if (sk && D.rad) { const n = G.radio.length; for (const [w, t] of D.rad(x)) radio(w, t); G.radio.unshift(...G.radio.splice(n)); } if (D.after) D.after(sk); saveGame(true); };
  if (MAIN_TALK[id]) mainMeet(MAIN_TALK[id]); if (MAIN_DOC[id]) mainDoc(id); if (D.rad) mainMeet(D.rad(x)); if (id === 'side') mainMeet(MAIN_TALK[x.fac === 'seal' ? 'otherside_seal' : 'otherside_ember']);
  if (D.talk) return talkPlay(mainTalkLines(id), () => fin(false));
  cinePlay(MAIN_SC[id](x), { done: fin });
}
function mainDoc(id) { const d = MAIN_DOC[id]; jDoc(d.t, d.b, MAIN_DEF[id].ch + ' · ' + MAIN_DEF[id].nm); }
function mainSoon(id, sec) { G.scnW = G.scnW || []; if (!G.scnW.some(w => w.id === id)) G.scnW.push({ id, t: sec }); }
// 조용해지면 튼다 (무전이 끝나고 · 근처에 적이 없을 때). 저장에 남아서 게임을 껐다 켜도 이어진다
function mainQueue(id) { const q = mainSt(); if (!mainSeen(id) && !q.q.includes(id)) q.q.push(id); }
function mainCalm(far) {
  const P = S.player; if (P._down || G.channel || G.build || G.dive || G.dg || G.ib || G.up || G.stationOpen || (G.guardian && !G.guardian.dead) || G.core) return false;
  return !G.enemies.some(e => !e.dead && !e.still && e.type !== 'nest' && d2(e.x, e.y, P.x, P.y) < (far || 700) ** 2);
}
function mainUpdate(dt) {
  const st = S.story, A = st.arc, P = S.player, q = mainSt();
  if (G.scnW && G.scnW.length) { for (const w of G.scnW) w.t -= dt; const i = G.scnW.findIndex(w => w.t <= 0); if (i >= 0 && !P._down) { const w = G.scnW.splice(i, 1)[0]; if (w.id === 'orph_talk') { const s = arcSite('finallab'); if (d2(P.x, P.y, s.x, s.y) > 1500 * 1500) return; } return mainPlay(w.id); } if (i >= 0 || G.scnW.length) return; }
  if (A) {
    // 끊긴 선택 이어가기: 심장 앞에서 게임을 껐어도 선택 창이 다시 열린다
    if (A.step === 'heartChoice' && !A.flags.heart) return mainSeen('heart') ? arcHeartChoice() : mainPlay('heart');
    if (A.n === 2 && A.step !== 'arrive' && !mainSeen('ch2_road') && !q.q.includes('ch2_road')) { const c = ATLAS.CT.sahar; if (d2(P.x, P.y, c.x, c.y) > (c.r + 1500) ** 2 && d2(P.x, P.y, c.x, c.y) < 60000 ** 2) mainQueue('ch2_road'); }
    if (A.n === 4 && A.step === 'march' && !mainSeen('ch4_eve') && !q.q.includes('ch4_eve')) { const c = ATLAS.CT.geukgwang; if (d2(P.x, P.y, c.x, c.y) > (c.r + 6000) ** 2) mainQueue('ch4_eve'); }
    if (A.rec.exped && A.n < 5 && !mainSeen('taeo_aft')) { if (q.exT === undefined) q.exT = S.time; if (S.time - q.exT > 720 && vehTaeo()) mainQueue('taeo_aft'); } // 게임 시계로 한나절(12분) 뒤
  }
  if (q.q.length && !G.radio.length && !G.radioCur && (q.t = (q.t || 0) + dt) > 1 && (mainCalm() || (q.t > 45 && q.q[0] === 'turn1' && mainCalm(200)))) { q.t = 0; const id = q.q.shift(); if (!mainSeen(id) && MAIN_DEF[id]) mainPlay(id); }
}
// 불러올 때: 이전 버전에서 이미 지나온 곳은 다시 끼어들지 않는다. 기록만 채우고, 장면은 일지에서 볼 수 있다
function mainCatchUp() {
  const q = mainSt(); G.scnW = []; q.q = q.q.filter(id => MAIN_DEF[id]); for (const id in MAIN_DOC) if (mainPast(id)) mainDoc(id);
  if (!q.v) { q.v = 1; const n = MAIN_IDS.filter(id => id !== 'open' && mainPast(id) && !mainSeen(id)).length; if (n) logEvent(`본편 장면 ${n}편을 일지(J) 「메인 스토리」에서 볼 수 있다${S.story.final ? ' — 결말 후일담 포함' : ''}.`, 'info'); }
}
function mainReplay(id) {
  const q = mainSt(), x = q.x[id] || mainCtx(id), D = MAIN_DEF[id]; if (D.talk) return talkPlay(mainTalkLines(id), () => { S.story.cine['main:' + id] = 1; if (G.journalOpen) renderJournal(); });
  cinePlay(MAIN_SC[id](x), { replay: true, done: () => { if (G.journalOpen) renderJournal(); } });
}
function mainJournalHtml() {
  let h = '<div class="jent jscn"><b>장면 다시 보기</b> <small>본편에서 지나온 장면 · ● 아직 보지 않음</small>', ch = '';
  for (const id of MAIN_IDS) { const D = MAIN_DEF[id]; if (D.ch !== ch) { h += `${ch ? '</p>' : ''}<p><b class="jl">${D.ch}</b> `; ch = D.ch; } const seen = mainSeen(id), ok = seen || mainPast(id); h += ok ? `<button class="btn sm${seen ? '' : ' new'}" data-mcine="${id}">${esc(id === 'end' && S.story.final ? `결말 ${S.story.final} · ${FINALS[S.story.final].name}` : D.nm)}${seen ? '' : ' ●'}</button> ` : '<span class="unk">???</span> '; }
  return h + '</p></div>';
}
function mainBind(el) { el.querySelectorAll('[data-mcine]').forEach(b => b.onclick = () => mainReplay(b.dataset.mcine)); }
// ---------- 지역 흔적: 고유 탐험 지점을 찾을 때마다 그 지역의 흔적을 하나씩 (지역마다 4개, 겹치지 않는다) ----------
function traceTake(x, y) {
  const R = ATLAS.regionAt(x, y); if (!R || !TRACES[R.id]) return null; const T = S.story.trace || (S.story.trace = {}), n = T[R.id] || 0; if (n >= TRACES[R.id].length) return null;
  T[R.id] = n + 1; const t = TRACES[R.id][n]; jDoc(`${R.name}의 흔적 ${n + 1}/${TRACES[R.id].length}`, t, '지역 흔적'); logEvent(`${R.name}의 흔적: ${t}`, 'info'); return t;
}
