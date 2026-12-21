// ===== 지역 동료 모집 =====
// 한 지역에 처음으로 거점을 세우면 그 지역의 생존자가 걸어와 합류한다 (보장 1명 + 추가 후보 각 30%).
// 지역별 설정: companionRecruitment = { enabled, guaranteed, extraChance, extraRolls }
// 중복 방지 기록 (저장): S.recruit = { firstOutpostBuilt: {지역: 거점ID}, recruitmentClaimed: {지역: true},
//   recruitmentGenerated: {지역: [후보]}, recruitedCompanionIds: [ID], walkers: [이동 중인 후보] }
// 합류한 동료는 이름 · 직업 · 고유 ID 를 가진 영구 주민이다. 거점이 무너져도 사라지지 않고 요새로 대피한다.
// 같은 지역에 거점을 다시 지어도 다시 모집되지 않는다.

const RECRUIT_JOBS = ['guard', 'engineer', 'scout', 'medic', 'gatherer', 'researcher']; // 전투원 · 기술자 · 정찰병 · 의무병 · 수집가 · 연구원
const RECRUIT_NAMES = ['강하늘', '서윤', '도하', '이든', '채아', '무진', '은솔', '태린', '해솔', '다온', '지호', '라온', '세린', '우진', '하람', '온유', '새벽', '여름', '도윤', '수아', '이레', '건', '모아', '시후', '예린', '준', '별하', '노을', '태오', '미르', '산', '아토', '린', '결', '솔빈', '휘', '나윤', '가온', '로운', '하진'];
function companionRecruitment(i) {
  const m = SECTORS[i];
  if (m.companionRecruitment) return m.companionRecruitment;
  return { enabled: i !== CORE_SECTOR, guaranteed: 1, extraChance: m.frontier ? 0.35 : 0.3, extraRolls: 2 };
}
function recruitNormalize(fromLoad) {
  const R = S.recruit = S.recruit || {};
  R.firstOutpostBuilt = R.firstOutpostBuilt || {}; R.recruitmentClaimed = R.recruitmentClaimed || {};
  R.recruitmentGenerated = R.recruitmentGenerated || {}; R.recruitedCompanionIds = R.recruitedCompanionIds || []; R.walkers = R.walkers || [];
  // 이 기능 이전에 세운 거점 지역은 이미 「첫 거점」을 지은 것으로 기록한다 (소급 모집 없음)
  if (!R.legacyMarked) { R.legacyMarked = true; if (fromLoad) S.sectors.forEach((s, i) => { if (s.outpost && !R.firstOutpostBuilt[i]) { R.firstOutpostBuilt[i] = s.outpost.id || 'O' + i; R.recruitmentClaimed[i] = true; } }); }
}
// 지역별 후보 생성 (시드 고정: 같은 지역은 언제나 같은 후보)
function recruitCandidates(i) {
  const R = S.recruit;
  if (R.recruitmentGenerated[i]) return R.recruitmentGenerated[i];
  const def = companionRecruitment(i), rng = mulberry32(SKEY(i) * 7919 + 1337);
  let n = def.guaranteed || 0;
  for (let k = 0; k < (def.extraRolls ?? 2); k++) if (rng() < (def.extraChance ?? 0.3)) n++;
  const used = new Set(S.colony.residents.map(r => r.name).concat(Object.values(R.recruitmentGenerated).flat().map(c => c.name)));
  const out = [];
  for (let k = 0; k < n; k++) {
    let nm = RECRUIT_NAMES[(rng() * RECRUIT_NAMES.length) | 0], tries = 0;
    while (used.has(nm) && tries++ < 60) nm = RECRUIT_NAMES[(rng() * RECRUIT_NAMES.length) | 0];
    if (used.has(nm)) nm = nm + ' ' + (k + 2);
    used.add(nm);
    out.push({ cid: `C${i}_${k}`, name: nm, job: RECRUIT_JOBS[(rng() * RECRUIT_JOBS.length) | 0], sec: i });
  }
  R.recruitmentGenerated[i] = out;
  return out;
}
// 거점 건설 시 호출 (bases.js placeBase · world.js buildOutpost)
function recruitOnBase(b) {
  if (!S.recruit) recruitNormalize();
  const R = S.recruit, i = b.sec, def = companionRecruitment(i);
  if (R.firstOutpostBuilt[i]) return;              // 같은 지역 재건 · 추가 거점: 다시 모집하지 않는다
  R.firstOutpostBuilt[i] = b.id;
  if (!def.enabled || S.story.ch === 0) { R.recruitmentClaimed[i] = true; return; }
  if (R.recruitmentClaimed[i]) return;
  R.recruitmentClaimed[i] = true;
  const cands = recruitCandidates(i).filter(c => !R.recruitedCompanionIds.includes(c.cid) && !R.walkers.some(w => w.cid === c.cid));
  cands.forEach((c, k) => {
    const p = recruitSpawnPoint(b, k);
    R.walkers.push({ cid: c.cid, name: c.name, job: c.job, sec: i, baseId: b.id, x: p.x, y: p.y, t: 0, delay: k * 2.5 });
  });
  if (cands.length) {
    notify(`${SECTORS[i].name}의 생존자 ${cands.length}명이 거점 신호를 보고 다가오고 있다!`, 'good');
    pushEvent('rc' + i, `생존자 ${cands.length}명 접근 중 — ${baseName(b)}`, b.x, b.y, 40);
  }
}
function recruitSpawnPoint(b, k) {
  for (let t = 0; t < 30; t++) {
    const a = rand(0, TAU), d = rand(520, 700), x = b.x + Math.cos(a) * d, y = b.y + Math.sin(a) * d;
    if (navAt(x, y) === 0 && !hazAt(x, y, 10)) return { x, y };
  }
  return { x: b.x + 300 + k * 30, y: b.y + 200 };
}
function recruitHome(w) {
  if (homeCount(w.sec) < homeSlots(w.sec) && S.sectors[w.sec].outpost && S.sectors[w.sec].outpost.state === 'active') return w.sec;
  if (homeCount('f') < homeSlots('f')) return 'f';
  return w.sec !== undefined && S.sectors[w.sec].outpost && S.sectors[w.sec].outpost.state === 'active' ? w.sec : 'f';
}
function updateRecruits(dt) {
  const R = S.recruit; if (!R || !R.walkers.length || G.dg || G.ib || G.up) return;
  for (let k = R.walkers.length - 1; k >= 0; k--) {
    const w = R.walkers[k];
    if (w.delay > 0) { w.delay -= dt; continue; }
    w.t += dt;
    const b = baseById(w.baseId);
    const tg = b && b.state === 'active' ? b : S.fortress;   // 거점이 무너지면 요새로 향한다
    const dx = tg.x - w.x, dy = tg.y - w.y, dd = Math.hypot(dx, dy) || 1;
    if (dd > 110 && w.t < 90) {
      const sp = Math.min(dd, 95 * dt); w.x += dx / dd * sp; w.y += dy / dd * sp; w.face = Math.atan2(dy, dx); w.mv = true;
      pushOutStatic(w, 10);
      continue;
    }
    // 도착 (또는 길이 막혀 90초가 지나면 현장 합류)
    R.walkers.splice(k, 1);
    if (R.recruitedCompanionIds.includes(w.cid)) continue;
    const r = addResident(null, w.job, w.name, true);
    r.cid = w.cid; r.recruitSec = w.sec; r.home = recruitHome(w);
    r._x = w.x; r._y = w.y;
    R.recruitedCompanionIds.push(w.cid);
    addFx('ring', w.x, w.y, 40, '#7cff9a');
    logEvent(`${w.name}(${JOBS[w.job].name})이(가) 동료로 합류했다 — ${homeName(r.home)} 배치 · ID ${w.cid}`, 'good');
    saveGame(true);
  }
}
function drawRecruits(c, v) {
  const R = S.recruit; if (!R || !R.walkers.length || G.dg || G.ib || G.up) return;
  for (const w of R.walkers) {
    if (w.delay > 0 || w.x < v.x0 - 40 || w.x > v.x1 + 40 || w.y < v.y0 - 40 || w.y > v.y1 + 40) continue;
    const fake = { id: +(w.cid.split('_')[1] || 0) + 3, job: w.job };
    drawResident(c, fake, w.x, w.y, w.face ?? Math.PI / 2, true, HUMAN.res[w.job] ? w.job : 'civ');
    c.font = 'bold 10px "Noto Sans KR",sans-serif'; c.textAlign = 'center'; c.lineWidth = 3; c.strokeStyle = 'rgba(0,0,0,0.8)';
    const label = `${w.name} · ${JOBS[w.job].name}`;
    c.strokeText(label, w.x, w.y - 20); c.fillStyle = '#9cffb0'; c.fillText(label, w.x, w.y - 20);
  }
}
// 지역 정보 (지도 패널)
function recruitInfoHtml(i) {
  if (!S.recruit) recruitNormalize();
  const R = S.recruit, def = companionRecruitment(i);
  if (!def.enabled) return '<div class="row"><span>동료 모집</span><b>불가</b></div>';
  if (!R.firstOutpostBuilt[i]) return `<div class="row"><span>동료 모집</span><b>첫 거점 건설 시 보장 ${def.guaranteed}명 + 추가 후보</b></div>`;
  const got = (R.recruitmentGenerated[i] || []).filter(c => R.recruitedCompanionIds.includes(c.cid)).length, walking = R.walkers.filter(w => w.sec === i).length;
  return `<div class="row"><span>동료 모집</span><b>완료 — 합류 ${got}명${walking ? ` · 이동 중 ${walking}명` : ''}</b></div>`;
}
