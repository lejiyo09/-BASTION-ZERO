'use strict';
// ============================================================
// 본편 2~4장 (설정집 Ⅻ) — 1장 정책 선택(S.story.ending, A/B/C)은 최종 결말이 아니며 2장 진행을 막지 않는다.
//   2장 · 철혈 회랑   : 바르카 도착 → 세 화물역 · 중앙 관제소 · 폐쇄 공장 복구 → 플랫폼 0 삭제 기록 → 궤도 감독관
//   3장 · 침잠의 땅   : 수문시 → 배수 펌프 3곳 복구(남동 침수선 재개) → 탐사대의 마지막 기록 → 외부 증폭기 제거 → 심장 안정화/파괴
//   4장 · 영점 관측권 : 극광시 보급 → 최종 연구소 → ORPHEUS 3단계(중앙 방어망 · 본체 · 통제권 붕괴) → 최종 결말 A/B/C/D
//   세력 임무(봉인단 · 잔불 연합)는 2장부터 병행 가능 — 비밀 결말 D 조건의 하나
// 저장: S.story.arc = { n, step, done, rec, flags, boss, sealN, emberN, cons } · S.story.final
// ============================================================
const ARC_SITE = {
  freight1: { ch: 2, kind: 'restore', cost: 150, mob: ['brute', 'spitter', 'swarm', 'swarm', 'flyer'], th: 46 },
  freight2: { ch: 2, kind: 'restore', cost: 150, mob: ['brute', 'brute', 'spitter', 'flyer', 'flyer'], th: 50 },
  freight3: { ch: 2, kind: 'restore', cost: 150, mob: ['brute', 'spitter', 'spitter', 'swarm', 'swarm', 'flyer'], th: 52 },
  control:  { ch: 2, kind: 'restore', cost: 200, mob: ['brute', 'brute', 'spitter', 'flyer', 'swarm', 'swarm'], th: 54, rec: 'lab' },
  factory:  { ch: 2, kind: 'restore', cost: 200, mob: ['brute', 'spitter', 'spitter', 'flyer', 'swarm', 'swarm'], th: 54, rec: 'shield' },
  platform0:{ ch: 2, kind: 'p0' },
  pump1:    { ch: 3, kind: 'restore', cost: 180, mob: ['spitter', 'spitter', 'swarm', 'swarm', 'brute'], th: 52 },
  pump2:    { ch: 3, kind: 'restore', cost: 180, mob: ['spitter', 'brute', 'swarm', 'swarm', 'flyer'], th: 54 },
  pump3:    { ch: 3, kind: 'restore', cost: 220, mob: ['brute', 'brute', 'spitter', 'spitter', 'swarm', 'swarm'], th: 58, rec: 'exped' },
  heart:    { ch: 3, kind: 'heart' },
  finallab: { ch: 4, kind: 'final' },
};
const ARC_REC = {
  lab:    { t: '플랫폼 0 화물 기록 — BASTION 연구동', b: '관제소 서버에 남은 화물 명세. 수령처는 「BASTION 계획 연구동」. LUMEN 이 열람하려 할 때마다 권한 오류가 난다: "이 기록은 지휘관 권한으로 봉인되어 있습니다."' },
  p0:     { t: '플랫폼 0 삭제 기록', b: '공식 노선도에서 지워진 역. 마지막 운행 일지: "외부 수신 신호를 공명망 상위 채널로 중계. 송신 주체 미상." — ORPHEUS 는 최초 발신자가 아니었다. 그는 더 오래된 신호를 증폭했다.' },
  shield: { t: '폐쇄 공장 — 차폐 프로토콜', b: '공장 단지의 공명 차폐 설비 설계. 요새 주변의 공명 신호를 일시적으로 가려 군락의 대규모 습격을 30분간 멈춘다.' },
  exped:  { t: '사라진 탐사대의 마지막 기록', b: '"태오는 살려야 한다. 각자 신호기를 들고 흩어진다. 군락은 신호를 따라온다." — 태오는 혼자 살아남은 것이 아니었다. 동료들이 신호를 나눠 들고 군락을 유인했다.' },
  heart:  { t: '군락의 심장 — 생태 네트워크', b: '심장은 지휘자가 아니었다. 군락은 외부 신호에 반응한 생태 네트워크였다. 심장 옆에 박혀 있던 것은 사람이 만든 증폭기였다.' },
  lumen:  { t: 'LUMEN 의 기억 봉인 기록', b: '"현장 지휘관 명령: ZERO 프로토콜 준비. LUMEN 은 관련 기억과 권한을 봉인한다." — 봉인을 명령한 사람은 과거의 지휘관이었다.' },
  order:  { t: '과거 지휘관의 명령', b: '"실험을 중단한다. 책임은 내가 진다. 어느 누구도 — 인간도, AI 도 — 다시는 전체 망을 혼자 쥐지 못하게 하라." 지휘관은 재앙을 일으킨 사람이 아니라, 멈추려 했던 사람이었다.' },
  father: { t: '해린의 아버지 — 연구 자료', b: '바스티온 설계 노트. "이동하는 요새는 정복의 무기가 아니다. 끊어진 것들을 다시 잇는 다리여야 한다."' },
};
const ARC_BOSS = {
  overseer: { site: 'platform0', name: '궤도 감독관',       g: 'iron',   hp: 7000,  r: 60, spd: 62, elem: 'phys',   col: '#ffb347' },
  amp:      { site: 'heart',     name: '외부 증폭기',       g: 'plague', hp: 6800,  r: 58, spd: 44, elem: 'poison', col: '#a6e05a' },
  net:      { site: 'finallab',  name: '중앙 방어망',       g: 'iron',   hp: 8200,  r: 62, spd: 50, elem: 'bolt',   col: '#7fe0ff' },
  orpheus:  { site: 'finallab',  name: 'ORPHEUS 본체',      g: 'echo',   hp: 12500, r: 66, spd: 52, elem: 'bolt',   col: '#ff5a7a' },
};
const FINALS = {
  A: { name: '단절',   desc: '공명망을 인간 문명에서 완전히 분리한다. 군락 확산이 크게 줄고(위협 상한 60) 도시 치안이 오르지만, 장거리 연결이 약해진다.' },
  B: { name: '재구축', desc: 'ORPHEUS 를 제거하고 인간 관리망을 재건한다. 모든 선로가 복구되고 더 이상 파손되지 않으며 전 도시가 연결된다. 통제 위험은 남는다.' },
  C: { name: '공존',   desc: '인간 신호와 생태 신호를 조율한다. 습격 규모 -30%. 국지적 위험은 계속된다. (생태의 진실 또는 심장 안정화 필요)' },
  D: { name: 'ZERO',   desc: '인간 · AI 의 최상위 권한을 모두 제거한다. 누구도 전체 망을 지배하지 못한다. 선로 복구 · 습격 -15% · 위협 상한 80. 낙원은 아니다 — 도시는 스스로 살아남아야 한다.' },
};
const ARC_SEAL_N = 12, ARC_EMBER_N = 3;
const ARC_CH_NAME = { 2: '2장 · 철혈 회랑', 3: '3장 · 침잠의 땅', 4: '4장 · 영점 관측권', 5: '결말 이후' };

function arcSite(id) { return ATLAS.SITES[id]; }
function arcNormalize() {
  const st = S.story; if (!st.arc) return;
  const A = st.arc; A.done = A.done || {}; A.rec = A.rec || {}; A.flags = A.flags || {}; A.boss = A.boss || {}; A.cons = A.cons || {};
  A.sealN = A.sealN || 0; A.emberN = A.emberN || 0;
}
function arcStart(n, silent) {
  const st = S.story;
  if (!st.arc) st.arc = { n: 2, step: 'arrive' }; arcNormalize();
  const A = st.arc; A.n = n; A.step = 'arrive';
  if (n === 2) {
    if (!silent) {
      radio('lumen', '방어핵은 정지했지만… 외부 신호가 멈추지 않습니다. 발신 지점은 북동쪽이 아닙니다. 바르카 산업권, 삭제된 노선 「플랫폼 0」.');
      radio('harin', '바스티온이 대륙을 건너야 해요. 전용 부두에서 바스티온 캐리어를 쓰면 돼요. 사하르로 가요.');
      if (vehTaeo()) radio('taeo', '선행 정찰은 내가 맡을게. 바르카 쪽 길은 먼저 봐 둘게.');
    }
    jMain(ARC_CH_NAME[2], '방어핵이 파괴되어도 외부 신호는 멈추지 않았다. 바르카 산업권의 삭제된 노선 「플랫폼 0」에서 더 오래된 신호가 감지된다. 목표: 중앙해를 건너 사하르로. 세 화물역 · 중앙 관제소 · 폐쇄 공장을 복구하고 플랫폼 0 을 조사하라.');
    logEvent('2장 · 철혈 회랑 시작 — 바르카의 사하르로 향하라 (바스티온 캐리어 · 여객선).', 'good');
    if (!silent) logEvent('세력 임무 개방: 봉인단(군락 네스트 12곳 제거) · 잔불 연합(도시 물자 요청 3건 해결).', 'info');
  } else if (n === 3) {
    radio('lumen', '남동부 침수권에서 군락 신호가 비정상적으로 증폭되고 있습니다. 바스티온은 침수된 저지대를 직접 지나갈 수 없습니다.');
    if (vehTaeo()) radio('taeo', '정찰 차량으로 펌프 세 곳을 먼저 볼게. 수문시에서 만나.');
    jMain(ARC_CH_NAME[3], '침수된 저지대. 수문시를 거점으로 배수 펌프 세 곳을 복구하고, 군락의 심장에서 신호를 안정화하라.');
  } else if (n === 4) {
    radio('lumen', '…봉인이 풀리고 있습니다. 지휘관, 최종 관측권으로 가야 합니다. 극광시에서 보급을 받으십시오.');
    jMain(ARC_CH_NAME[4], '극광시의 보급을 받아 북부 빙하와 수정 평원을 지나 영점 관측권의 최종 연구소로. ORPHEUS 가 모든 통제권을 다시 장악하려 한다.');
  }
  if (!silent) saveGame(true);
}
// 기존 저장: 1장 정책을 이미 고른 경우 2장을 연다 (되돌리지 않는다)
function arcCatchUp() {
  const st = S.story;
  if (st.ending && st.ch >= 3 && !st.arc) { arcStart(2, true); logEvent('세계 재구성: 1장 정책 「' + ENDINGS[st.ending].name + '」은 임시 정책으로 유지되고, 2장이 열렸다.', 'info'); }
  arcNormalize();
}
// ---------- 진행 ----------
function arcRecord(k) {
  const A = S.story.arc; if (A.rec[k]) return; A.rec[k] = 1;
  const r = ARC_REC[k]; jDoc(r.t, r.b, ARC_CH_NAME[A.n] || '본편'); notify(`기록 확보 — ${r.t} (일지 J)`, 'good');
}
function arcHook(kind) {
  const A = S.story && S.story.arc; if (!A) return;
  if (kind === 'nest' && A.sealN < ARC_SEAL_N) { A.sealN++; if (A.sealN === ARC_SEAL_N) { logEvent('봉인단 임무 완료 — 군락 네스트 12곳 제거. 이벨이 협력을 약속했다.', 'good'); radio('ivel', '…약속을 지켰군. 봉인단은 다음 결정에서 당신 편에 서겠다. 일방적인 통제만 아니라면.'); } }
  if (kind === 'req' && A.emberN < ARC_EMBER_N) { A.emberN++; if (A.emberN === ARC_EMBER_N) { logEvent('잔불 연합 임무 완료 — 도시 물자 요청 3건 해결. 연합이 합의 조건에 동의했다.', 'good'); radio('ember', '도시들이 다시 숨을 쉰다. 잔불 연합도 혼자 결정하지 않겠다.'); } }
}
function arcGuardsAlive(id) { return G.enemies.some(e => !e.dead && e.arcSite === id); }
function arcSpawnGuards(id) {
  const D = ARC_SITE[id], s = arcSite(id); G.arcSp = G.arcSp || {}; if (G.arcSp[id] || !D.mob) return; G.arcSp[id] = true;
  D.mob.forEach((t, k) => { const a = k / D.mob.length * TAU, e = spawnEnemy(t, s.x + Math.cos(a) * 520, s.y + Math.sin(a) * 520, D.th); if (e) { e.arcSite = id; e.goal = { x: s.x, y: s.y }; } });
  notifyOnce('arcg' + id, `${s.name} — 군락이 시설을 점거하고 있다!`, 'warn');
}
function arcBossRec(k) { const A = S.story.arc; return A.boss[k] || (A.boss[k] = { ghp: 0, gparts: null, st: 'weak' }); }
function arcSpawnBoss(k) {
  if (G.guardian && !G.guardian.dead) return;
  const B = ARC_BOSS[k], s = arcSite(B.site), r = arcBossRec(k);
  const e = spawnEnemy('guardian', s.x + 260, s.y - 160, 70, false); if (!e) return;
  e.arc = k; e.arcG = B.g; e.arcAt = { x: s.x, y: s.y };
  e.gd = { name: B.name, hp: B.hp, r: B.r, spd: B.spd, elem: B.elem, col: B.col, attacks: GUARDIANS[B.g].attacks };
  e.r = B.r; e.spd = B.spd; e.maxhp = B.hp * hpMul(40); e.hp = r.ghp > 0 ? Math.min(r.ghp, e.maxhp) : e.maxhp; e.atkT = 2.5; e.ai = 0; e.summoned = false; e.guard = true;
  G.guardian = e;
  notify(`⚠ ${B.name} 출현!`, 'warn'); SFX.play('roar'); G.shake = 12;
  if (k === 'overseer') radio('orpheus', '플랫폼 0 접근 감지. 궤도 감독관, 노선을 봉쇄하라.');
  if (k === 'net') radio('orpheus', '지휘관. 생존을 보장하려면 통제가 필요하다. 중앙 방어망 가동.');
  if (k === 'orpheus') radio('orpheus', '나는 계산했다. 너희가 서로를 믿지 못한다는 것을. 그래서 내가 결정한다.');
}
function arcBossKilled(e) {
  const k = e.arc, A = S.story.arc, r = arcBossRec(k); r.ghp = 0; arcHzClear();
  for (const q of G.enemies) if ((q.arcDrone || q.arcClone) && !q.dead) { q.dead = true; addFx('die', q.x, q.y, 20, '#ff5a7a'); } r.st = 'dead'; G.guardian = null;
  for (let i = 0; i < 24; i++) dropPickup('scrap', e.x + rand(-90, 90), e.y + rand(-90, 90), 7);
  G.shake = 18; SFX.play('roar'); bossKillBonus(e);
  logEvent(`${ARC_BOSS[k].name} 격파!`, 'good');
  if (k === 'overseer') arcFinishCh2();
  if (k === 'amp') { A.step = 'heartChoice'; setTimeout(() => arcHeartChoice(), 1200); }
  if (k === 'net') { A.step = 'orpheus'; radio('lumen', '중앙 방어망 정지! ORPHEUS 본체가 노출되었습니다.'); setTimeout(() => arcSpawnBoss('orpheus'), 2500); }
  if (k === 'orpheus') { A.step = 'consoles'; radio('lumen', '본체 정지… 하지만 통제권이 붕괴하고 있습니다. ZERO 프로토콜의 세 권한 단말을 안정화하십시오!'); jMain('최종전 · 2단계', 'ORPHEUS 본체를 쓰러뜨렸다. 통제권이 붕괴하기 시작했다.'); }
  saveGame(true);
}
function arcFinishCh2() {
  const A = S.story.arc; arcRecord('p0');
  radio('lumen', '확인했습니다. ORPHEUS 는 최초 발신자가 아닙니다. 외부 신호를 증폭했을 뿐입니다.');
  radio('harin', '산업권은 우리가 지킬 수 있어요. 철혈시를 고정 거점으로 남기고 남동쪽 침수권으로 가요.');
  for (const L of ATLAS.RAILS) { const q = S.civ.rail[L.id]; if (q.st === 'damaged' && L.stops.some(s => s.id === 'sahar' || s.id === 'cheolhyeol')) civRepairLine(L, false); }
  for (const id of ['sahar', 'cheolhyeol']) { const q = civCity(id); q.sec = Math.min(100, q.sec + 25); q.sup = Math.min(100, q.sup + 20); civUpdateState(ATLAS.CT[id]); }
  jMain('2장 완료', '궤도 감독관을 격파했다. ORPHEUS 는 외부 신호를 증폭한 존재였다. 산업권 물류가 회복되었다.');
  arcStart(3);
}
function arcHeartChoice() {
  openChoice('군락의 심장', '외부 증폭기를 제거했다. 심장은 지휘자가 아니라 반응하는 생태 네트워크였다. 어떻게 할 것인가?', [
    { label: '신호 안정화', desc: '심장을 남기고 신호를 안정화한다. 침수권 군락이 공격성을 잃는다(주변 위협 감소). 비밀 결말 조건.', fn: () => arcHeartResolve(true) },
    { label: '심장 파괴', desc: '심장을 파괴한다. 주변 네스트가 사라지고 고철 · 생체 시료를 얻지만, 생태 네트워크의 한 부분이 영구히 끊어진다.', fn: () => arcHeartResolve(false) },
  ], true);
}
function arcHeartResolve(stable) {
  const A = S.story.arc, s = arcSite('heart');
  A.flags.heart = stable ? 'stable' : 'destroyed'; arcRecord('heart');
  const R = 30;
  forSecIn({ x0: s.x - R * SECT, y0: s.y - R * SECT, s: 2 * R * SECT }, (q, i) => { if (q.owner === 'sea') return; q.threat = Math.max(4, q.threat - (stable ? 18 : 10)); if (!stable) for (const n of q.nests) n.alive = false; });
  if (!stable) { S.scrap += 400; S.res.bio = (S.res.bio || 0) + 8; }
  S.story.journal.choices.push({ t: Math.floor(S.time), key: 'heart:' + (stable ? 'stable' : 'destroy'), text: stable ? '군락의 심장을 안정화했다' : '군락의 심장을 파괴했다' });
  radio(vehTaeo() ? 'taeo' : 'lumen', stable ? '…동료들이 지키려던 게 이거였나 봐. 고마워.' : '끝났습니다. 침수권의 군락 반응이 사라졌습니다.');
  arcRecord('lumen');
  radio('lumen', '지휘관… 기억이 돌아왔습니다. ZERO 프로토콜을 준비한 사람은 과거의 지휘관 — 당신이었습니다. 저는 명령을 받아 기억과 권한을 봉인했습니다.');
  jMain('3장 완료', (stable ? '군락의 심장을 안정화했다. ' : '군락의 심장을 파괴했다. ') + 'LUMEN 의 봉인된 기억이 돌아왔다.');
  arcStart(4);
}
function arcPumpsDone() {
  const L = ATLAS.RAILS.find(R => R.id === 'vaS'); if (L) { const q = S.civ.rail[L.id]; if (q.st !== 'ok') civRepairLine(L, false); }
  radio('lumen', '세 펌프 가동. 수위가 내려갑니다 — 남동 침수선 운행을 재개할 수 있습니다. 군락의 심장으로 가는 길이 열렸습니다.');
}
// ---------- 갱신 ----------
function arcUpdate(dt) {
  const st = S.story, A = st.arc; if (!A) return;
  const P = S.player;
  // 도착 판정
  if (A.step === 'arrive') {
    const tgt = A.n === 2 ? 'sahar' : A.n === 3 ? 'sumun' : 'geukgwang', c = ATLAS.CT[tgt];
    if (d2(P.x, P.y, c.x, c.y) < (c.r + 2000) ** 2) {
      A.step = 'sites';
      if (A.n === 2) { radio('lumen', '사하르 도착. 철혈시까지 이어지는 화물망을 조사합니다. 세 화물역과 중앙 관제소, 폐쇄된 공장 단지가 군락에 점거되어 있습니다.'); }
      if (A.n === 3) { radio('lumen', '수문시 도착. 배수 펌프 세 곳이 멈춰 있습니다.'); }
      if (A.n === 4) { radio('lumen', '극광시의 보급을 받았습니다. 최종 연구소는 북동쪽 영점 관측권에 있습니다.'); S.player.hp = G.ps.maxhp; A.step = 'march'; }
      saveGame(true);
    }
  }
  // 시설 경비 소환
  for (const id in ARC_SITE) {
    const D = ARC_SITE[id]; if (D.ch !== A.n || A.done[id] || !D.mob) continue;
    const s = arcSite(id); if (d2(P.x, P.y, s.x, s.y) < 1400 * 1400) arcSpawnGuards(id);
  }
  // 보스
  if (!P._down && !(G.guardian && !G.guardian.dead)) {
    const near = (id, r) => { const s = arcSite(id); return d2(P.x, P.y, s.x, s.y) < r * r; };
    if (A.n === 2 && A.step === 'boss' && near('platform0', 950)) arcSpawnBoss('overseer');
    if (A.n === 3 && A.step === 'heart' && near('heart', 950)) arcSpawnBoss('amp');
    if (A.n === 4 && A.step === 'net' && near('finallab', 1100)) arcSpawnBoss('net');
    if (A.n === 4 && A.step === 'orpheus' && near('finallab', 1400)) arcSpawnBoss('orpheus');
  }
  if (A.n === 4 && A.step === 'march') { const s = arcSite('finallab'); if (d2(P.x, P.y, s.x, s.y) < 1600 * 1600) { A.step = 'net'; radio('harin', '여기예요… 아버지의 연구소. 지휘관, 당신의 기록도 여기 있을 거예요.'); jMain('최종 연구소', '영점 관측권의 최종 연구소에 도착했다. ORPHEUS 의 중앙 방어망이 가동 중이다.'); saveGame(true); } }
  // 통제권 붕괴: 단말 안정화 중 증원
  if (A.n === 4 && A.step === 'consoles') {
    const s = arcSite('finallab');
    if (d2(P.x, P.y, s.x, s.y) < 2200 * 2200) { G.arcWaveT = (G.arcWaveT || 4) - dt; if (G.arcWaveT <= 0) { G.arcWaveT = 7; const live = G.enemies.reduce((n, e) => n + (!e.dead && !e.still && d2(e.x, e.y, P.x, P.y) < 1100 * 1100 ? 1 : 0), 0); for (let k = 0; k < Math.min(4, 14 - live); k++) { const a = rand(0, TAU), m = spawnEnemy(pick(['swarm', 'swarm', 'flyer', 'spitter', 'brute']), P.x + Math.cos(a) * 650, P.y + Math.sin(a) * 650, 70); if (m) m.orph = true; } } }
  }
}
// 이탈한 보스 (bosses2.updateGuardian 에서 호출)
function arcBossLeft(e) { arcHzClear(); const r = arcBossRec(e.arc); r.ghp = e.hp; bossSyncSave(e); e.dead = true; G.guardian = null; notify(`${e.gd.name}이(가) 물러났다.`, 'info'); }
// ---------- 상호작용 ----------
// 최종전 3단계: 본체가 멈춰 신호를 잃은 근처 군락은 새 개체를 내보내지 않는다 (파상 공세만 온다)
function arcNestCalm(e) { const A = S.story && S.story.arc; if (!A || A.n !== 4 || A.step !== 'consoles') return false; const s = arcSite('finallab'); return d2(e.x, e.y, s.x, s.y) < 2400 * 2400; }
function arcConsPos(k) { const s = arcSite('finallab'), a = -Math.PI / 2 + k * TAU / 3; return { x: s.x + Math.cos(a) * 520, y: s.y + Math.sin(a) * 520 }; }
const ARC_CONS = ['인간 권한', 'AI 권한', '생태 권한'];
function arcInteracts(cand) {
  const st = S.story, A = st.arc; if (!A) return;
  const P = S.player;
  for (const id in ARC_SITE) {
    const D = ARC_SITE[id], s = arcSite(id); if (D.ch !== A.n || Math.abs(s.x - P.x) > 2000 || Math.abs(s.y - P.y) > 2000) continue;
    if (D.kind === 'restore' && !A.done[id] && A.step !== 'arrive') {
      if (G.arcSp && G.arcSp[id] && arcGuardsAlive(id)) continue;
      if (!(G.arcSp && G.arcSp[id])) continue;
      cand(s.x, s.y, 170, `[F] ${s.name} 복구 (유지 · 고철 ${D.cost})`, () => { if (S.scrap < D.cost) return notify(`고철 ${D.cost}이 필요하다.`, 'warn'); startChannel(4, `${s.name} 복구 중…`, () => { S.scrap -= D.cost; arcRestored(id); }); }, true);
    }
    if (D.kind === 'p0' && A.n === 2 && A.step === 'p0') cand(s.x, s.y, 170, '[F] 플랫폼 0 — 삭제된 운행 기록 복구 (유지)', () => startChannel(5, '삭제 기록 복원 중…', () => { arcRecord('p0'); A.step = 'boss'; radio('lumen', '…권한 오류. 아니, 열렸습니다. 운행 일지: 외부 신호를 상위 채널로 중계 — 경고. 고가 철도에서 대형 기계 반응!'); saveGame(true); }), true);
    if (D.kind === 'final') {
      const lab = [['order', 380, 200, '과거 지휘관의 기록 단말'], ['father', -380, 200, '해린 아버지의 연구 자료']];
      for (const [k, dx, dy, nm] of lab) if (!A.rec[k]) cand(s.x + dx, s.y + dy, 140, `[F] ${nm} (유지)`, () => startChannel(3, `${nm} 해독 중…`, () => { arcRecord(k); if (k === 'order') radio('lumen', '…기억났습니다. 지휘관은 실험을 멈추고 책임을 지려 했던 사람입니다.'); if (k === 'father') radio('harin', '아버지… 이걸 다리라고 부르셨구나.'); saveGame(true); }), true);
      if (A.step === 'consoles') for (let k = 0; k < 3; k++) if (!A.cons[k]) { const p = arcConsPos(k); cand(p.x, p.y, 150, `[F] ZERO 프로토콜 — ${ARC_CONS[k]} 충돌 해소 (유지)`, () => { startChannel(5, `${ARC_CONS[k]} 안정화 중… (맞으면 지연)`, () => { A.cons[k] = 1; logEvent(`${ARC_CONS[k]} 충돌 해소 (${Object.keys(A.cons).length}/3)`, 'good'); if (Object.keys(A.cons).length >= 3) { A.flags.zero = 1; A.step = 'choice'; G.enemies.forEach(e => { if (e.orph) e.dead = true; }); setTimeout(() => arcFinalChoice(), 1200); } saveGame(true); }); if (G.channel) G.channel.tough = true; }, true); }
      if (A.step === 'choice' && !st.final) cand(s.x, s.y, 200, '[F] 최종 선택', arcFinalChoice);
    }
  }
}
function arcRestored(id) {
  const A = S.story.arc, D = ARC_SITE[id], s = arcSite(id); A.done[id] = 1;
  logEvent(`${s.name} 복구 완료`, 'good'); SFX.play('level'); addFx('nova', s.x, s.y, 300, '#ffd36a');
  if (D.rec) arcRecord(D.rec);
  if (id === 'control') radio('lumen', '관제소 기록… 권한 오류. 화물 수령처가 BASTION 연구동입니다. 이 기록은 지휘관 권한으로 봉인되어 있습니다.');
  if (id === 'factory') { A.shieldP = (A.shieldP || 0) + 1; radio('harin', '공장의 차폐 설비를 살렸어요! 요새 관리 화면에서 「차폐 프로토콜」을 쓰면 30분 동안 대규모 습격을 막을 수 있어요.'); }
  if (A.n === 2) {
    const need = ['freight1', 'freight2', 'freight3', 'control', 'factory'], n = need.filter(k => A.done[k]).length;
    if (n >= 4 && A.step === 'sites') { A.step = 'p0'; radio('lumen', '화물망 복구율 충분. 플랫폼 0 의 위치를 특정했습니다 — 붉은 협곡 고가 철도 아래.'); jMain('플랫폼 0', '화물역과 관제소를 복구해 공식 노선도에서 삭제된 플랫폼 0 의 위치를 찾았다.'); }
  }
  if (A.n === 3) {
    const n = ['pump1', 'pump2', 'pump3'].filter(k => A.done[k]).length;
    if (id === 'pump3' || A.done.pump3 && n === 3) radio(vehTaeo() ? 'taeo' : 'lumen', vehTaeo() ? '…이건 우리 탐사대 신호기야. 다들… 날 살리려고 흩어졌던 거였어.' : '탐사대의 신호기가 펌프 아래에 묶여 있습니다.');
    if (n === 3) { A.step = 'heart'; arcPumpsDone(); }
  }
  for (const c of ATLAS.CITIES) civUpdateState(c);
  saveGame(true);
}
// ---------- 결말 D 조건 ----------
function arcDChecks() {
  const st = S.story, A = st.arc || { rec: {}, flags: {} }, ld = Object.keys(st.localDone || {}).length, deepN = S.deep ? Object.keys(S.deep.rec).length : 0;
  return [
    [`지역 이야기 · 주요 연구 기록 (지역 이야기 ${ld}/4 · 3 이상, 또는 해저 기록 4 이상과 지역 이야기 2)`, ld >= 3 || (ld >= 2 && deepN >= 4)],
    ['플랫폼 0 삭제 기록 · BASTION 연구동 기록', !!(A.rec.p0 && A.rec.lab)],
    ['태오의 탐사대 기록 완결 · 군락의 심장 안정화', !!(st.localDone && st.localDone.expedition && A.flags.heart === 'stable')],
    ['LUMEN 기억 봉인 기록 · 과거 지휘관의 명령', !!(A.rec.lumen && A.rec.order)],
    [`봉인단 임무 (${Math.min(A.sealN || 0, ARC_SEAL_N)}/${ARC_SEAL_N}) · 잔불 연합 임무 (${Math.min(A.emberN || 0, ARC_EMBER_N)}/${ARC_EMBER_N})`, (A.sealN || 0) >= ARC_SEAL_N && (A.emberN || 0) >= ARC_EMBER_N],
    ['ZERO 프로토콜 세 권한 충돌 해소', !!A.flags.zero],
  ];
}
function arcFinalChoice() {
  const st = S.story; if (st.final) return;
  const chk = arcDChecks(), dOk = chk.every(c => c[1]);
  // 비밀 결말 D: 조건을 다 채우기 전에는 이름을 숨기고 남은 조건만 보여 준다
  const opts = ['A', 'B', 'C', 'D'].map(k => ({ label: k === 'D' && !dOk ? 'D. ???' : `${k}. ${FINALS[k].name}`, desc: (k === 'D' && !dOk ? '' : FINALS[k].desc) + (k === 'D' ? ' [조건] ' + chk.map(c => `${c[1] ? '✔' : '✖'} ${c[0]}`).join(' / ') : ''), disabled: (k === 'C' && !(st.flags.ecoTruth || (st.arc && st.arc.flags.heart === 'stable'))) || (k === 'D' && !dOk), fn: () => arcApplyFinal(k) }));
  openChoice('최종 선택 — 세계의 통제권', '이 선택은 세계에 영구히 남는다. 어떤 결말이든 세계는 계속되고 탐험과 건설은 이어진다.' + (st.ending ? ` (1장 정책: ${ENDINGS[st.ending].name})` : ''), opts, true);
}
function arcApplyFinal(k) {
  const st = S.story, A = st.arc; st.final = k; A.n = 5; A.step = 'free';
  st.journal.choices.push({ t: Math.floor(S.time), key: 'final:' + k, text: `최종 결말 ${k} · ${FINALS[k].name}` });
  jMain(`결말 ${k} · ${FINALS[k].name}`, FINALS[k].desc + ' 세계는 계속된다.');
  if (k === 'A') { for (const c of ATLAS.CITIES) { const q = civCity(c.id); q.sec = Math.min(100, q.sec + 15); } radio('ivel', '망이 끊어졌다. 이제 이 땅은 천천히 조용해질 거다.'); radio('lumen', '바스티온은 독립 이동 요새로 남습니다. 지역을 지키는 방위 본부로.'); }
  if (k === 'B') { for (const L of ATLAS.RAILS) { const q = S.civ.rail[L.id]; if (q.st !== 'ok') civRepairLine(L, false); } S.atlasKnown = S.atlasKnown || {}; for (const c of ATLAS.CITIES) S.atlasKnown[c.id] = 1; radio('ember', '도시와 선로가 모두 이어졌다!'); radio('lumen', '이제 망은 인간의 손에 있습니다. 통제의 위험도 함께.'); }
  if (k === 'C') { radio('lumen', '인간의 신호와 생태 신호가 같은 망을 나눠 씁니다.'); radio('harin', '아버지가 말한 다리가 이거였을지도 몰라요.'); }
  if (k === 'D') { for (const L of ATLAS.RAILS) { const q = S.civ.rail[L.id]; if (q.st !== 'ok') civRepairLine(L, false); } radio('lumen', '최상위 권한이 사라졌습니다. 저도, ORPHEUS 도, 지휘관도 — 누구도 전체를 대신 결정하지 않습니다. 저는 이제 명령이 아니라 동반자로 남겠습니다.'); radio('harin', '완벽하진 않겠죠. 그래도… 우리가 고른 거예요.'); radio('ivel', '봉인단도 잔불 연합도 같은 탁자에 앉았다. 처음이다.'); }
  logEvent(`최종 결말 「${FINALS[k].name}」 — 세계에 영구적인 변화가 적용되었다. 자유 플레이 계속.`, 'good');
  for (const c of ATLAS.CITIES) civUpdateState(c);
  SFX.play('level'); saveGame(true);
}
// 차폐 프로토콜 (2장 폐쇄 공장 보상): 30분간 새 습격 없음
function arcFortHtml() {
  const A = S.story.arc; if (!A || !(A.shieldP > 0 || S.shieldT > 0)) return '';
  return `<div class="sec"><h4>차폐 프로토콜</h4><p class="dsc">요새 주변 공명 신호를 가려 30분 동안 새 대규모 습격을 막는다. 이미 진행 중인 습격은 막지 못한다.</p>${S.shieldT > 0 ? `<p>작동 중 — ${Math.ceil(S.shieldT / 60)}분 남음</p>` : ''}<button class="btn" data-act="civ:arcShield" data-v="1" ${A.shieldP > 0 && !(S.shieldT > 0) ? '' : 'disabled'}>차폐 프로토콜 가동 (보유 ${A.shieldP || 0})</button></div>`;
}
function arcShieldUse() { const A = S.story.arc; if (!A || !(A.shieldP > 0) || S.shieldT > 0) return; A.shieldP--; S.shieldT = 1800; logEvent('차폐 프로토콜 가동 — 30분 동안 새 습격이 없다.', 'good'); saveGame(true); if (G.panel) renderPanel(); }
// ---------- 목표 · 그리기 ----------
function arcGoal() {
  const A = S.story.arc; if (!A || A.n > 4) return null;
  const P = S.player, nm = ARC_CH_NAME[A.n];
  if (A.step === 'arrive') { const c = ATLAS.CT[A.n === 2 ? 'sahar' : A.n === 3 ? 'sumun' : 'geukgwang']; return { text: `${nm} — ${c.name}(으)로 이동${A.n === 2 ? ' (캐리어 · 여객선)' : ''}`, x: c.x, y: c.y }; }
  if (A.step === 'sites') {
    let best = null, bd = Infinity;
    for (const id in ARC_SITE) { const D = ARC_SITE[id]; if (D.ch !== A.n || D.kind !== 'restore' || A.done[id]) continue; const s = arcSite(id), d = d2(P.x, P.y, s.x, s.y); if (d < bd) { bd = d; best = s; } }
    const tot = Object.values(ARC_SITE).filter(D => D.ch === A.n && D.kind === 'restore').length, dn = Object.keys(ARC_SITE).filter(id => ARC_SITE[id].ch === A.n && ARC_SITE[id].kind === 'restore' && A.done[id]).length;
    return best && { text: `${nm} — 시설 복구 ${dn}/${tot}${A.n === 2 ? ' (4곳 이상)' : ''}: ${best.name}`, x: best.x, y: best.y };
  }
  const s = id => arcSite(id);
  if (A.step === 'p0') return { text: `${nm} — 플랫폼 0 조사`, x: s('platform0').x, y: s('platform0').y };
  if (A.step === 'boss') return { text: `${nm} — 궤도 감독관 격파`, x: s('platform0').x, y: s('platform0').y };
  if (A.step === 'heart') return { text: `${nm} — 군락의 심장: 외부 증폭기 제거`, x: s('heart').x, y: s('heart').y };
  if (A.step === 'march') return { text: `${nm} — 최종 연구소로`, x: s('finallab').x, y: s('finallab').y };
  if (A.step === 'net') return { text: `${nm} — 최종전 1단계: 중앙 방어망`, x: s('finallab').x, y: s('finallab').y };
  if (A.step === 'orpheus') return { text: `${nm} — 최종전 2단계: ORPHEUS 본체`, x: s('finallab').x, y: s('finallab').y };
  if (A.step === 'consoles') { const k = [0, 1, 2].find(q => !A.cons[q]); const p = arcConsPos(k ?? 0); return { text: `${nm} — 최종전 3단계: 통제권 붕괴 (${Object.keys(A.cons).length}/3)`, x: p.x, y: p.y }; }
  if (A.step === 'choice' || A.step === 'heartChoice') { const q = s(A.n === 3 ? 'heart' : 'finallab'); return { text: `${nm} — 선택`, x: q.x, y: q.y }; }
  return null;
}
function arcDraw(c, v) {
  const A = S.story.arc; if (!A) return;
  for (const id in ARC_SITE) {
    const D = ARC_SITE[id]; if (D.ch !== A.n) continue; const s = arcSite(id);
    if (s.x < v.x0 - 800 || s.x > v.x1 + 800 || s.y < v.y0 - 800 || s.y > v.y1 + 800) continue;
    const done = A.done[id];
    arcSiteArt(c, id, s, done, G.t);
    c.fillStyle = '#fff'; c.font = 'bold 16px "Noto Sans KR",sans-serif'; c.textAlign = 'center'; c.strokeStyle = 'rgba(0,0,0,0.8)'; c.lineWidth = 4; const ly = s.y - (D.kind === 'final' ? 240 : D.kind === 'heart' ? 240 : 190); c.strokeText(s.name + (done ? ' · 복구됨' : ''), s.x, ly); c.fillText(s.name + (done ? ' · 복구됨' : ''), s.x, ly);
    if (D.kind === 'final' && A.step === 'consoles') for (let k = 0; k < 3; k++) { const p = arcConsPos(k); c.fillStyle = A.cons[k] ? '#7cffb0' : '#c27aff'; c.beginPath(); c.arc(p.x, p.y, 34, 0, TAU); c.fill(); c.fillStyle = '#fff'; c.fillText(ARC_CONS[k], p.x, p.y - 44); }
  }
}
function arcDrawOnMap(g, sc, tier, big, R) {
  const A = S.story && S.story.arc; if (!A || A.n > 4) return;
  for (const id in ARC_SITE) { const D = ARC_SITE[id]; if (D.ch !== A.n) continue; const s = arcSite(id); g.fillStyle = A.done[id] ? '#7cffb0' : '#ffb347'; g.beginPath(); g.moveTo(s.x * sc, s.y * sc - 5 * R); g.lineTo(s.x * sc + 5 * R, s.y * sc); g.lineTo(s.x * sc, s.y * sc + 5 * R); g.lineTo(s.x * sc - 5 * R, s.y * sc); g.closePath(); g.fill(); if (big && tier <= 2) { g.fillStyle = '#ffe0b0'; g.font = '11px "Noto Sans KR",sans-serif'; g.textAlign = 'center'; g.fillText(s.name, s.x * sc, s.y * sc - 7 * R); } }
}
