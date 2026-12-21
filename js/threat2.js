// ===== 동적 난이도 · 대공세 =====
// 장비 · 요새/포탑 전력 · 군락(주민) 규모 · 방치된 둥지 · 처치 기록 · 경과 시간을 종합해 「군락 경계 등급」(0~5)을 매긴다.
// 등급은 습격 규모 · 정예 확률을 완만하게 올린다(상한 있음). 방치된 둥지는 「대공세」를 예고 후 일으킨다.
// 저장: S.dd = { neg: {섹터: 방치 초}, off: 진행 중 대공세, lastOff, offN }

const DD_LVL_NAME = ['잠잠함', '주시', '경계', '위협', '총동원', '말살 태세'];
function ddNormalize() {
  const d = S.dd = S.dd || {};
  d.neg = d.neg || {}; d.lastOff = d.lastOff ?? S.time; d.offN = d.offN || 0; d.off = d.off || null;
}
// 구성 요소별 점수 (UI 에 그대로 보여준다)
function ddParts() {
  if (!S.dd) ddNormalize();
  const inv = S.inv;
  let gear = 0;
  // 장비 희귀도만 반영 — 연구(숙련·진화·구조 등급)는 난이도를 올리지 않는다 (연구는 선택지, 플레이어 레벨 없음)
  if (inv) { for (const w of inv.eq.w) if (w) gear += 1.5 + w.r * 1.6; if (inv.eq.armor) gear += 1 + inv.eq.armor.r * 1.2; }
  let fort = 0;
  for (const s of S.structs) { if (s.wreck) continue; const c = STRUCTS[s.type].cat; fort += c === 'atk' || c === 'def' ? 0.9 + Math.max(0, (s.lvL || 1) - 1) * 0.6 + (s.mod ? 0.4 : 0) : c === 'wall' ? 0.06 : 0.35; }
  fort += (S.relics ? S.relics.length : 0) * 0.8;
  // 첫 기지 · 첫 주민 3명은 거의 반영하지 않는다 (기지 건설로 등급이 갑자기 오르지 않게)
  const nres = S.colony ? S.colony.residents.length : 0;
  const colony = Math.min(nres, 3) * 0.2 + Math.max(0, nres - 3) * 0.7 + Math.max(0, activeOutposts() - 1) * 1.8;
  // 방치: 지역마다 10분까지만 반영, 여러 지역이 동시에 쌓여도 완만한 곡선 (상한 20)
  let raw = 0; for (const k in S.dd.neg) raw += Math.min(600, S.dd.neg[k]) / 60;
  const neglect = 20 * (1 - Math.exp(-raw / 16));
  const kills = Math.min(14, S.stats.kills / 220) + (S.boss.dead ? 2 : 0) + RELAY_ORDER.filter(k => S.story.relays[k].st === 'done' || S.story.relays[k].st === 'ready').length * 1.5;
  const time = Math.min(12, Math.max(0, minutes() - 10) / 8);
  return { gear, fort, colony, neglect, kills, time };
}
function ddScore(p) { p = p || ddParts(); return p.gear * 0.9 + p.fort * 0.8 + p.colony + p.neglect * 1.2 + p.kills + p.time; }
function ddLevel() { return clamp(Math.floor(ddScore() / 14), 0, 5); }
// 효과: 완만한 배율 (하드 카운터 없음 — 상한 고정)
function ddRaidMul() { return 1 + Math.min(0.35, (G.ddLv || 0) * 0.07); }
function ddEliteBonus() { return Math.min(0.05, (G.ddLv || 0) * 0.01); }

// ---------- 5초마다: 방치 누적 · 등급 갱신 · 대공세 예약 ----------
function ddTick() {
  if (!S.dd) ddNormalize();
  const d = S.dd, fs = sectorAt(S.fortress.x, S.fortress.y);
  const ours = i => { const q = S.sectors[i]; return i === fs || (!!q && (q.owner === 'player' || (q.outpost && q.outpost.state === 'active'))); };
  // 아군 영토와 맞닿은 둥지를 방치하면 누적된다
  d.nc = d.nc || {};
  S.sectors.forEach((s, i) => {
    if (d.neg[i]) { // 둥지를 일부라도 부수면 그 비율만큼 누적이 줄어든다
      const n = s.nests.filter(q => q.alive).length, was = d.nc[i];
      if (was !== undefined && n < was) d.neg[i] = Math.max(0, d.neg[i] * n / was - 30);
      d.nc[i] = n;
    } else if (d.nc[i] !== undefined) delete d.nc[i];
    if (i === CORE_SECTOR || s.owner !== 'enemy' || !s.nests.some(n => n.alive)) { if (d.neg[i]) { d.neg[i] -= 15; if (d.neg[i] <= 0) delete d.neg[i]; } return; }
    if (s.threat >= 40 && SGRAPH[i].some(e => ours(e.to))) d.neg[i] = (d.neg[i] || 0) + 5;
    else if (d.neg[i]) { d.neg[i] -= 2.5; if (d.neg[i] <= 0) delete d.neg[i]; }
  });
  const lv = ddLevel();
  if (G.ddLv !== undefined && lv > G.ddLv) notify(`군락 경계 등급 상승: ${DD_LVL_NAME[lv]} — 습격이 커지고 정예가 늘어난다`, 'warn');
  G.ddLv = lv;
  // 대공세 예약: 가장 오래 방치된 둥지 지역에서, 쿨다운(12분) 후
  // 첫 중계 장치 복구 전 · 초반 유예 중에는 대공세 없음
  if (!d.off && S.story.ch >= 1 && !S.story.offensive && !G.dg && !paceInGrace() && relaysDone() >= 1 && S.time - d.lastOff > 720) {
    let src = -1, best = 0;
    for (const k in d.neg) if (d.neg[k] > best) { best = d.neg[k]; src = +k; }
    const trig = best >= 360 || (lv >= 3 && best >= 120 && S.time - d.lastOff > 1500);
    if (src >= 0 && trig) ddScheduleOffensive(src);
  }
}
function ddTargetFor(src) {
  // 공격 목표: 원천 지역에 가장 가까운 아군 거점 또는 이동 요새
  let tg = { kind: 'fort', sec: sectorAt(S.fortress.x, S.fortress.y) }, bd = d2(S.fortress.x, S.fortress.y, sectorCenter(src).x, sectorCenter(src).y);
  S.sectors.forEach((s, i) => { if (s.outpost && s.outpost.state === 'active') { const c = sectorCenter(src), dd = d2(s.outpost.x, s.outpost.y, c.x, c.y); if (dd < bd) { bd = dd; tg = { kind: 'outpost', sec: i }; } } });
  return tg;
}
function ddTgObj(off) { return off.tg.kind === 'fort' ? S.fortress : S.sectors[off.tg.sec].outpost; }
function ddScheduleOffensive(src) {
  const d = S.dd, tg = ddTargetFor(src), th = S.sectors[src].threat;
  // 첫 대공세는 작게 (약 18~24), 이후 진행 단계 습격 규모의 1.3~1.6배
  const [lo, hi] = paceBand(paceProgress());
  const size = d.offN === 0 ? Math.round(18 + Math.min(6, th / 12)) : Math.min(90, Math.round((hi * 1.3 + Math.min(d.offN, 5) * 2) * ddRaidMul()));
  const lead = RS('f_watch') ? 210 : 150; // 대군락 감시망 (A3): 예고 시간 연장
  d.off = { src, tg, th, size, t: lead, warned: 0, wave: 0, waveT: 0, spawned: 0, live: false, endT: 0 };
  const where = tg.kind === 'fort' ? '이동 요새' : `${SECTORS[tg.sec].name} 거점`;
  logEvent(`⚠ 대공세 예고: ${SECTORS[src].name}의 방치된 군락이 ${where}(으)로 총공세를 준비한다 — ${lead}초 후 약 ${size}개체. 원천 둥지를 먼저 부수면 무산된다.`, 'bad');
  SFX.play('alarm'); saveGame(true);
}
function updateOffensive(dt) {
  const d = S.dd; if (!d || !d.off) return;
  const o = d.off, obj = ddTgObj(o);
  const where = o.tg.kind === 'fort' ? '이동 요새' : `${SECTORS[o.tg.sec].name} 거점`;
  // 목표 거점이 사라지면 요새로 전환
  if (!obj || (o.tg.kind === 'outpost' && obj.state !== 'active')) { o.tg = { kind: 'fort', sec: sectorAt(S.fortress.x, S.fortress.y) }; return; }
  if (!o.live) {
    // 선제 타격: 원천 지역의 둥지를 모두 제거하면 대공세가 무산된다
    if (!S.sectors[o.src].nests.some(n => n.alive)) {
      logEvent(`선제 타격 성공 — ${SECTORS[o.src].name}의 대공세가 무산됐다! 보급품 확보.`, 'good');
      S.scrap += 120; spill([rollLoot(lootFamily(obj.x, obj.y), { w: { med: 2, thr: 2, mod: 1 } })], S.player.x, S.player.y);
      d.off = null; d.lastOff = S.time; delete d.neg[o.src]; return;
    }
    o.t -= dt;
    [90, 45, 15].forEach((w, i) => { if (o.t <= w && o.warned < i + 1) { o.warned = i + 1; notify(`⚠ 대공세 ${w}초 전 — ${where} 방어 준비 (원천: ${SECTORS[o.src].name})`, 'warn'); if (w === 15) SFX.play('alarm'); } });
    if (o.t <= 0) { o.live = true; o.wave = 0; o.waveT = 0; notify(`대공세 시작! ${where}(으)로 3개 파상 공세가 몰려온다`, 'warn'); G.shake = 10; SFX.play('roar'); }
    return;
  }
  // 3개 파상 공세 (25초 간격), 각 파도에 지휘관 정예 1 + 지원 개체
  o.waveT -= dt;
  if (o.wave < 3 && o.waveT <= 0) {
    o.wave++; o.waveT = 25;
    const c = sectorCenter(o.src), ang = Math.atan2(c.y - obj.y, c.x - obj.x), n = Math.round(o.size / 3), w = compWeights(o.th, o.src);
    for (let k = 0; k < n && G.enemies.length < ENEMY_CAP; k++) {
      const p = raidSpawnPoint({ obj }, ang); if (!p) continue;
      const type = k === 0 ? 'brute' : k === 1 && o.th > 30 ? 'healer' : k === 2 && o.th > 38 ? 'bulwark' : wpick(w);
      const e = spawnEnemy(type, p.x, p.y, o.th, k === 0 ? true : undefined);
      if (!e) continue;
      if (k === 0) foeOnSpawn(e, 'commander');
      e.goal = obj; e.ddOff = true; o.spawned++;
    }
    notify(`대공세 ${o.wave}/3 파도 — ${n}개체`, 'warn');
  }
  if (o.wave >= 3) {
    o.endT += dt;
    const alive = G.enemies.some(e => !e.dead && e.ddOff);
    if (!alive || o.endT > 150) {
      const ok = !alive;
      d.off = null; d.lastOff = S.time; d.offN++; delete d.neg[o.src];
      S.sectors[o.src].threat = Math.max(10, S.sectors[o.src].threat - 15);
      if (ok) {
        const fam = lootFamily(obj.x, obj.y);
        S.scrap += 150 + o.size * 3;
        spill([rollLoot(fam, { minR: 1, luck: 0.5 }), rollLoot(fam, { w: { tmod: 1, mod: 1, bp: 0.6 } })], obj.x, obj.y);
        logEvent(`대공세 격퇴! 고철 ${150 + o.size * 3}과 전리품을 확보했다. ${SECTORS[o.src].name}의 위협이 낮아졌다.`, 'good');
      } else logEvent('대공세의 잔당이 물러났다.', 'info');
      saveGame(true);
    }
  }
}
function ddEventLine() {
  const o = S.dd && S.dd.off; if (!o) return null;
  const obj = ddTgObj(o); if (!obj) return null;
  const where = o.tg.kind === 'fort' ? '이동 요새' : `${SECTORS[o.tg.sec].name} 거점`;
  return { key: 'ddoff', text: o.live ? `대공세 진행 중 — ${where} · ${o.wave}/3 파도` : `대공세 예고 — ${where} · ${Math.ceil(o.t)}초 (원천 둥지 파괴 시 무산)`, x: o.live ? obj.x : sectorCenter(o.src).x, y: o.live ? obj.y : sectorCenter(o.src).y };
}
// 지도 패널: 위협 평가
function ddPanelHtml() {
  if (!S.dd) ddNormalize();
  const p = ddParts(), sc = ddScore(p), lv = clamp(Math.floor(sc / 14), 0, 5);
  const top = Object.keys(S.dd.neg).sort((a, b) => S.dd.neg[b] - S.dd.neg[a]).slice(0, 3).map(k => `${SECTORS[k].name} ${Math.floor(S.dd.neg[k] / 60)}분`).join(' · ');
  const o = S.dd.off;
  return `<h4>군락 경계 등급 — ${lv} ${DD_LVL_NAME[lv]}</h4><ul>
    <li>장비 ${p.gear.toFixed(1)} · 요새/포탑 ${p.fort.toFixed(1)} · 거주민/거점 ${p.colony.toFixed(1)}</li>
    <li>방치된 둥지 ${p.neglect.toFixed(1)} · 처치 기록 ${p.kills.toFixed(1)} · 경과 시간 ${p.time.toFixed(1)}</li>
    <li>효과: 진행 단계 범위 안에서 습격 규모 증가 · 정예 확률 +${Math.round(ddEliteBonus() * 100)}% (상한 고정)</li>
    <li>진행 단계 ${paceProgress()} — 습격 목표 규모 ${paceBand(paceProgress()).join('~')}개체${paceInGrace() ? ` · <b>초반 유예 ${Math.ceil(S.pace.grace)}초</b>` : ''}</li>
    <li>${top ? '방치 중인 접경 둥지: ' + top + ' — 6분 이상 방치하면 대공세가 예고된다' : '방치된 접경 둥지 없음'}</li>
    ${o ? `<li><b>${o.live ? '대공세 진행 중' : `대공세 예고 ${Math.ceil(o.t)}초`}</b> — 원천 ${SECTORS[o.src].name}</li>` : ''}</ul>`;
}
