'use strict';
// ============================================================
// 지역 공략 — 16개 지역의 이야기: 기록 확인 → 현장 복구 → 인물과 선택(A/B) → 지역 변화 · 특전
//  글: regiondata.js (원문 그대로)   컷씬: cine_regions.js   저장: S.story.reg[id] · S.perks
//  reg[id] = { seen, p: {rec, site, man}, rec, site, fix, met, pick: 'A'|'B', at, stock, stT }
// ============================================================
const REG_IDS = ['ashcoast', 'basin', 'westcity', 'ecoforest', 'highland', 'oblivion', 'arctic', 'midsea', 'isles', 'golddune', 'redcanyon', 'frostridge', 'ironcorridor', 'sunken', 'polar', 'zeroobs'];
// at: 기준점(역 · 도시 · 시설)  fight: 현장을 점거한 적 (없으면 세 군데 수리)  wA/wB: 선택 뒤 실제로 계속 적용되는 변화
const REG_DEF = {
  ashcoast:     { at: 'ashstation', perk: '개척자의 유산',     fx: '건설에 드는 고철 5% 감소', wA: '관측소가 다시 가동된다 — 요새 스캔 범위 +10%', wB: '관측 장비가 사라지고 관측소는 꺼진 채 남는다' },
  basin:        { at: 'basinst',    perk: '잔열 제련 기술',     fx: '정련소 합금 생산량 8% 증가', wA: '용광로가 가동된다 — 현장에 합금이 계속 쌓인다 (약 2분 30초에 1개 · 최대 12개, 찾아가서 받는다)', wB: '용광로가 식는다 — 이 지역 위협 상승 속도가 절반으로 줄어든다' },
  westcity:     { at: 'zanhyang',   perk: '도시 감시망',        fx: '지휘관의 시야(안개를 걷는 범위)와 요새 스캔 범위 10% 증가', wA: '건물과 거리에 불이 들어온다 — 잔향시 치안이 60 아래로 내려가지 않는다', wB: '건물의 불이 영영 꺼진다' },
  ecoforest:    { at: 'eco',        perk: '생체 적응 연구',     fx: '배양조 생체 시료 생산량 8% 증가', wA: '외곽 뿌리가 물러난다 — 이 지역 위협 상승 속도가 절반으로 줄어든다', wB: '온실에 관측 구역이 남는다 — 생체 시료가 계속 쌓인다 (약 2분 30초에 1개 · 최대 12개)'  },
  highland:     { at: 'highstation', perk: '고원 방어 교리',    fx: '방벽 내구도 10% 증가', fight: ['swarm', 'swarm', 'swarm', 'spitter', 'spitter', 'brute'], wA: '마을 문이 열린다 — 신호탑에서 체력을 모두 회복할 수 있다', wB: '신호탑이 멈추고 마을은 닫힌 채 남는다' },
  oblivion:     { at: 'baekya',     perk: '백야 예측 시스템',   fx: '습격 경고가 10% 일찍 뜬다', wA: '기상 방송이 이어진다 — 모든 습격 경고가 10초 일찍 뜬다', wB: '송신실이 비고 방송이 멈춘다' },
  arctic:       { at: 'strait',  perk: '쇄빙 동력 기술',     fx: '요새 이동 속도 8% 증가', fight: ['swarm', 'swarm', 'swarm', 'spitter', 'spitter', 'brute'], job: 'engineer', wA: '쇄빙선의 구조 신호등이 꺼지고 도현이 요새에서 산다', wB: '해협이 조용해진다 — 이 지역 위협 상승 속도가 절반으로 줄어든다' },
  midsea:       { at: 'freeport',   perk: '자유항 물류망',      fx: '도시와 상단에서 살 때 5% 싸게, 팔 때 5% 비싸게', fight: ['swarm', 'swarm', 'swarm', 'swarm', 'spitter', 'spitter'], wA: '두 배가 항로로 나간다 — 중앙 자유항의 물자 구매가 −10%', wB: '부두에 배 한 척만 남는다' },
  isles:        { at: 'isleport',  perk: '등대 신호망',        fx: '비콘 작동 범위 12% 증가', fight: ['swarm', 'swarm', 'swarm', 'spitter', 'flyer', 'flyer'], wA: '등대가 다시 돈다 — 여객선 · 화물선 속도 +15%', wB: '등대는 빈 조명실만 남는다' },
  golddune:     { at: 'sahar',      perk: '사막 회수 기술',     fx: '폐허 상자 · 지형 탐색에서 얻는 고철 8% 증가', job: 'engineer', wA: '수로에 물이 흐른다 — 수로에서 체력을 모두 회복할 수 있다', wB: '수로가 갈라져 두 저수조에 물이 찬다' },
  redcanyon:    { at: 'canyon',     perk: '철도 기동 체계',     fx: '열차 이동 속도 20% 증가', fight: ['swarm', 'swarm', 'swarm', 'spitter', 'brute', 'brute'], wA: '역명과 신호가 돌아온다 — 붉은 협곡을 지나는 노선이 복구되고 더는 저절로 손상되지 않는다', wB: '승강장 시계가 멈추고 선로 장치가 사라진다' },
  frostridge:   { at: 'frostst',    perk: '고산 보급 체계',     fx: '정찰 원정에 걸리는 시간 8% 감소', fight: ['swarm', 'swarm', 'swarm', 'spitter', 'spitter', 'brute'], job: 'scout', wA: '중계소에 불이 들어오고 유진이 요새에서 산다', wB: '중계소가 비고 편지는 기록 보관소로 간다' },
  ironcorridor: { at: 'cheolhyeol', perk: '산업 자동화',        fx: '정련소 · 결정 추출기 · 배양조 생산량 8% 증가', fight: ['swarm', 'swarm', 'swarm', 'spitter', 'spitter', 'brute', 'brute'], wA: '공장이 돌아간다 — 현장에 합금이 계속 쌓인다 (약 2분 30초에 1개 · 최대 12개)', wB: '공장의 모든 기계가 멈춘다' },
  sunken:       { at: 'sumun',      perk: '수문 제어 기술',     fx: '침수 지형 · 물가(300 안)에 있는 시설이 받는 피해 15% 감소', fight: ['swarm', 'swarm', 'swarm', 'spitter', 'spitter', 'brute', 'brute'], wA: '물이 빠지고 길이 드러난다 — 수문시 치안이 60 아래로 내려가지 않는다', wB: '수상 주거지에 불이 켜진다 — 그곳에서 체력을 모두 회복할 수 있다' },
  polar:        { at: 'geukgwang',  perk: '극광 탐지 기술',     fx: '1,700 안의 군락 둥지와 정예 · 대형 적이 안개 속에서도 지도와 미니맵에 표시된다', wA: '레이더가 다시 돈다 — 영점 관측권 연구소 주변 지형이 지도에 나타난다', wB: '레이더가 멈추고 기록만 남는다' },
  zeroobs:      { at: 'finallab',   perk: '영점 관측 프로토콜', fx: '군락 둥지 · 핵 · 첨탑 · 보스에게 주는 피해 5% 증가', fight: ['swarm', 'swarm', 'spitter', 'spitter', 'brute', 'brute', 'swarm', 'swarm'], wA: '관측 자료가 연구 시설로 간다 — 연구 속도 +5%', wB: '돔이 봉인된다 — 이 지역 위협 상승 속도가 절반으로 줄어든다' },
};
const REG_REW = { calm: ['지역 군락 약화', '이 지역 모든 영토의 위협 −20 (최저 4)'], sec: ['근처 도시 치안 상승', '가까운 도시 치안 +30'], join: ['주민 1명 합류', '요새에 주민으로 합류'], map: ['주변 지도 공개', '현장 둘레 약 16,000 안의 영토를 지도에 공개'], scrap: ['고철', '고철 +400', 400], alloy: ['합금', '합금 +14', 14], crystal: ['공명 결정', '공명 결정 +10', 10], bio: ['생체 시료', '생체 시료 +12', 12], parts: ['고대 부품', '고대 부품 +2', 2] };
const REG_CALM = { basin: 'B', ecoforest: 'A', arctic: 'B', zeroobs: 'B' }, REG_STOCK = { basin: ['A', 'alloy'], ironcorridor: ['A', 'alloy'], ecoforest: ['B', 'bio'] }, REG_REST = { highland: 'A', golddune: 'A', sunken: 'B' };
const REG_STOCK_T = 150, REG_STOCK_MAX = 12, PERK_SLOTS = 3;

// ---------- 상태 ----------
function regAll() { const st = S.story; return st.reg || (st.reg = {}); }
function regOf(id) { const R = regAll(); return R[id] || (R[id] = {}); }
function regPicked(id, k) { const r = S && S.story && S.story.reg && S.story.reg[id]; return !!(r && r.pick && (!k || r.pick === k)); }
function regStage(id) { const r = regAll()[id]; return !r || !r.seen ? 0 : r.pick ? 4 : r.site ? 3 : r.rec ? 2 : 1; } // 0 미발견 · 1 기록 · 2 현장 · 3 인물 · 4 완료
const REG_ST_NAME = ['미발견', '발견', '진행 중', '진행 중', '공략 완료'];
function regDone() { return REG_IDS.filter(id => regPicked(id)).length; }
function regName(id) { return ATLAS.RG[id].name; }
function regAnchor(id) { const k = REG_DEF[id].at, c = ATLAS.CT[k], q = c || ATLAS.STOP_PT[k] || ATLAS.SITES[k]; return { x: q.x, y: q.y, r: c ? c.r : k === 'finallab' ? 5000 : 500 }; } // 영점: 최종 결전지에서 멀찍이
function regCity(id) { const a = regAnchor(id); let b = null, bd = Infinity; for (const c of ATLAS.CITIES) { const d = d2(c.x, c.y, a.x, a.y); if (d < bd) { bd = d; b = c; } } return b; }

// ---------- 자리 잡기 (한 번 정하면 저장한다) ----------
function regSpotOk(id, x, y, r) {
  if (x < 3000 || y < 3000 || x > WORLD - 3000 || y > WORLD - 3000 || inLegacy(x, y)) return false;
  for (let a = 0; a < 12; a++) for (const q of [r, r * 0.5]) if (ATLAS.water(x + Math.cos(a * TAU / 12) * q, y + Math.sin(a * TAU / 12) * q)) return false;
  if (ATLAS.water(x, y) || cityNear(x, y, 500) || owOnRail(x, y, r + 160)) return false;
  for (const s of luHighways().segs) { const vx = s.x2 - s.x1, vy = s.y2 - s.y1, L2 = vx * vx + vy * vy || 1, t = clamp(((x - s.x1) * vx + (y - s.y1) * vy) / L2, 0, 1); if (d2(x, y, s.x1 + vx * t, s.y1 + vy * t) < (r + 120) ** 2) return false; }
  const g = sectorAt(x, y); for (const i of [g, sectorAt(x + r, y), sectorAt(x - r, y), sectorAt(x, y + r), sectorAt(x, y - r)]) { const s = secS(i); if (!s || s.owner === 'sea') return false; if (s.nests.some(n => d2(n.x, n.y, x, y) < 620 * 620) || s.caches.some(c => d2(c.x, c.y, x, y) < 200 * 200) || (s.site && d2(s.site.x, s.site.y, x, y) < 380 * 380) || (s.survivor && d2(s.survivor.x, s.survivor.y, x, y) < 220 * 220)) return false; }
  for (const b of allBases(true)) if (d2(b.x, b.y, x, y) < 900 * 900) return false;
  return !S.structs.some(s => s.home !== 'f' && d2(s.x, s.y, x, y) < (r + 80) ** 2);
}
function regDryLine(a, b) { const n = Math.ceil(dist(a.x, a.y, b.x, b.y) / 120); for (let k = 0; k <= n; k++) if (ATLAS.water(a.x + (b.x - a.x) * k / n, a.y + (b.y - a.y) * k / n)) return false; return true; }
function regPlace(id) {
  const r = regOf(id); if (r.p) return r.p;
  const A = regAnchor(id), rng = mulberry32((S.seed ^ Math.imul(REG_IDS.indexOf(id) + 31, 0x3d4d51cb)) >>> 0), a0 = rng() * TAU;
  const find = (c, r0, r1, rad, ok) => { for (let pass = 0; pass < 3; pass++) for (let d = r0; d <= r1 * (1 + pass); d += 160) { const n = Math.max(10, Math.round(d / 220)); for (let k = 0; k < n; k++) { const a = a0 + (k + (d / 160 % 2) * 0.5) / n * TAU, q = { x: Math.round(c.x + Math.cos(a) * d), y: Math.round(c.y + Math.sin(a) * d) }; if ((pass > 1 || ATLAS.regionAt(q.x, q.y).id === id) && regSpotOk(id, q.x, q.y, rad) && (!ok || ok(q, pass))) return q; } } return null; };
  const near = A.r + 900, rec = find(A, near, near + 5000, 90, (q, p) => p > 0 || regDryLine(q, A)) || find(A, 200, 9000, 60);
  if (!rec) return null;
  const site = find(rec, 1500, 5000, 230, (q, p) => (p > 0 || regDryLine(q, rec)) && dist(q.x, q.y, A.x, A.y) > near * 0.6) || find(rec, 500, 9000, 160);
  if (!site) return null;
  const man = find(site, 300, 620, 60, q => regDryLine(q, site)) || { x: site.x + 170, y: site.y + 150 };
  r.p = { rec, site, man }; return r.p;
}
// 지형 생성(owLoad)이 이 자리에 바위 · 나무를 놓지 않게 비워 둘 곳
function regAvoid(i, avoid) { const R = S.story && S.story.reg; if (!R) return; const o = sectorOrigin(i); for (const id in R) { const p = R[id].p; if (p) for (const k of ['rec', 'site', 'man']) { const q = p[k], m = 320; if (q.x > o.x - m && q.x < o.x + SECT + m && q.y > o.y - m && q.y < o.y + SECT + m) avoid(q.x, q.y, k === 'site' ? 250 : 90); } } }
const REG_FIXN = [[-120, 60, '첫 번째'], [130, 40, '두 번째'], [10, 150, '세 번째']]; // 수리 지점 (전투가 없는 현장)

// ---------- 진행 ----------
function regReload(p) { for (const k of ['rec', 'site', 'man']) for (const [dx, dy] of [[0, 0], [300, 0], [-300, 0], [0, 300], [0, -300]]) { const i = sectorAt(p[k].x + dx, p[k].y + dy); if (OW.loaded.has(i)) { owUnload(i); owLoad(i); } } G.navDirty = true; }
function regTick(dt) {
  const st = S.story; if (!st || st.ch < 1 || G.dg || G.ib || G.up || G.dive) return;
  const P = S.player; G.regT = (G.regT || 0) - dt;
  if (G.regT <= 0) {
    G.regT = 0.5;
    if (!G.ride && !G.carrierRide && !G.cab) {
      const reg = ATLAS.regionAt(P.x, P.y), id = reg && !ATLAS.water(P.x, P.y) && REG_DEF[reg.id] ? reg.id : null;
      if (id !== G.regIn) { G.regIn = id; G.regInT = 0; } else G.regInT = (G.regInT || 0) + 0.5;
      if (id && !regOf(id).seen && G.regInT > 6 && !G.radio.length && !G.radioCur && !G.raid && !(G.guardian && !G.guardian.dead)) regArrive(id);
    }
    for (const id in REG_STOCK) if (regPicked(id, REG_STOCK[id][0])) { const r = regOf(id); if ((r.stock || 0) < REG_STOCK_MAX) { r.stT = (r.stT || 0) + 0.5; if (r.stT >= REG_STOCK_T) { r.stT = 0; r.stock = (r.stock || 0) + 1; } } }
    regMobs();
  }
  // 현장 구조물 안으로 걸어 들어가지 않게 민다
  for (const id in regAll()) { const r = regAll()[id]; if (!r.p) continue; const q = r.p.site, R = 62; if (Math.abs(q.x - P.x) < R && Math.abs(q.y - P.y) < R && !G.drive) { const d = Math.hypot(P.x - q.x, (P.y - q.y) * 1.3) || 1; if (d < R) { P.x = q.x + (P.x - q.x) / d * R; P.y = q.y + (P.y - q.y) / d * R; } } }
}
function regArrive(id) {
  const r = regOf(id), p = regPlace(id), D = REG_STORY[id]; r.seen = Math.floor(S.time) || 1; if (!p) { r.seen = 0; G.regInT = -600; return; }
  regReload(p); for (const [w, t] of D.arr) radio(w, t);
  logEvent(`지역 이야기 발견: ${regName(id)} — 「${D.title}」. 지도(M)와 일지(J)의 지역 이야기에서 위치를 볼 수 있다.`, 'good'); saveGame(true);
}
function regMobs() {
  const P = S.player; G.regSp = G.regSp || {};
  for (const id in regAll()) {
    const r = regAll()[id], D = REG_DEF[id]; if (!r.p || !D.fight || !r.rec || r.site || r.clear) continue; const s = r.p.site, d = d2(P.x, P.y, s.x, s.y), L = G.regSp[id];
    if (!L) { if (d < 1150 * 1150 && !P._down) { const th = ATLAS.RG[id].th; G.regSp[id] = D.fight.map((t, k) => { const a = k / D.fight.length * TAU, e = spawnEnemy(t, s.x + Math.cos(a) * 330, s.y + Math.sin(a) * 330, th); if (e) { e.reg = id; e.goal = { x: s.x, y: s.y }; } return e; }).filter(Boolean); notify(`${REG_STORY[id].site.name} — 적이 현장을 차지하고 있다`, 'warn'); } }
    else if (L.every(e => e.dead)) { if (L.length) { r.clear = 1; notify(`${REG_STORY[id].site.name} 확보 — 이제 고칠 수 있다`, 'good'); saveGame(true); } delete G.regSp[id]; }
    else if (d > 3200 * 3200 || L.some(e => !e.dead && !G.enemies.includes(e))) { for (const e of L) if (!e.dead) { e.dead = true; e.hp = 1; } delete G.regSp[id]; }
  }
}
function regInteracts(cand) {
  const st = S.story; if (!st.reg || st.ch < 1 || G.dg || G.ib || G.up) return; const P = S.player;
  for (const id in st.reg) {
    const r = st.reg[id], p = r.p; if (!p || !r.seen) continue; const D = REG_STORY[id], X = REG_DEF[id], nr = q => Math.abs(q.x - P.x) < 420 && Math.abs(q.y - P.y) < 420;
    if (!r.rec) { if (nr(p.rec)) cand(p.rec.x, p.rec.y, 90, `[F] 기록 확인 — ${D.rec.t} (유지)`, () => startChannel(1.4, `${D.rec.t} 읽는 중…`, () => regRec(id)), true); continue; }
    if (!r.site && nr(p.site)) {
      if (X.fight) { if (r.clear) cand(p.site.x, p.site.y, 170, `[F] ${D.site.name} 복구 (유지)`, () => startChannel(4, `${D.site.name} 복구 중…`, () => regSite(id)), true); }
      else REG_FIXN.forEach(([dx, dy, nm], k) => { if (!((r.fix || 0) >> k & 1)) cand(p.site.x + dx, p.site.y + dy, 85, `[F] ${D.site.name} — ${nm} 고장 난 곳 수리 (유지)`, () => startChannel(2.4, '수리 중…', () => { r.fix = (r.fix || 0) | 1 << k; SFX.play('build'); if (r.fix === 7) regSite(id); else { const n = [0, 1, 2].filter(q => r.fix >> q & 1).length; notify(`${D.site.name} 수리 ${n}/3`, 'info'); saveGame(true); } }), true); });
    }
    if (r.site && !r.pick && nr(p.man)) cand(p.man.x, p.man.y, 100, id === 'zeroobs' ? '[F] 음성 기록 재생' : `[F] 대화 — ${D.man.who}`, () => regTalk(id));
    if (r.pick && nr(p.site)) {
      const K = REG_STOCK[id]; if (K && r.pick === K[0] && r.stock > 0) cand(p.site.x, p.site.y, 170, `[F] ${RES[K[1]].name} ${r.stock}개 받기`, () => { addRes(K[1], r.stock, P.x, P.y); r.stock = 0; SFX.play('cash'); saveGame(true); });
      if (REG_REST[id] === r.pick && P.hp < G.ps.maxhp) cand(p.site.x, p.site.y, 170, `[F] ${D.site.name} — 쉬어 간다 (체력 회복)`, () => startChannel(2, '쉬는 중…', () => { P.hp = G.ps.maxhp; P._poison = 0; SFX.play('heal'); }), true);
    }
  }
}
function regRec(id) { const r = regOf(id), D = REG_STORY[id]; r.rec = 1; jDoc(D.rec.t, D.rec.b, regName(id) + ' · ' + D.title); talkPlay(regSplit(D.rec.b).map(t => [D.rec.t, t]), () => { notify(`다음: ${D.site.name}`, 'info'); saveGame(true); }); }
function regSite(id) { const r = regOf(id), D = REG_STORY[id]; r.site = 1; addFx('ring', r.p.site.x, r.p.site.y, 160, '#ffd36a'); SFX.play('build'); jDoc(D.site.t, D.site.b, regName(id) + ' · ' + D.title); talkPlay(regSplit(D.site.b).map(t => [D.site.t, t]), () => { notify(id === 'zeroobs' ? '가까운 곳에서 음성 기록 장치가 켜졌다' : `가까운 곳에 사람이 있다 — ${D.man.who}`, 'good'); saveGame(true); }); }
function regSplit(t) { return (t.match(/[^.?!]+[.?!]+["”’]?\s*|[^.?!]+$/g) || [t]).map(x => x.trim()).filter(Boolean); }
function regTalk(id) { const r = regOf(id), D = REG_STORY[id]; r.met = 1; talkPlay(D.man.say.map(t => [D.man.who, t]), () => regChoice(id)); }
function regRewTxt(id, k) { const w = REG_STORY[id][k].rew; return w === 'join' ? `${REG_STORY[id].man.sp}이(가) 주민으로 합류` : w === 'sec' ? `${regCity(id).name} 치안 +30` : REG_REW[w][1]; }
function regChoice(id) {
  const D = REG_STORY[id], X = REG_DEF[id], o = k => ({ label: D[k].btn, desc: `${D[k].desc}\n보상: ${regRewTxt(id, k)}\n지역 변화: ${X['w' + k]}`, fn: () => regApply(id, k) });
  openChoice(`${regName(id)} — ${D.title}`, `한 번 정하면 되돌릴 수 없다. 어느 쪽을 골라도 지역 특전 「${X.perk}」을 얻는다.`, [o('A'), o('B'), { label: '아직 정하지 않는다', desc: '언제든 다시 말을 걸 수 있다.', fn: () => {} }]);
}
function regApply(id, k) {
  const r = regOf(id), D = REG_STORY[id], X = REG_DEF[id]; if (r.pick) return; // 한 번만
  r.pick = k; r.at = Math.floor(S.time); regReward(id, k); regWorldOnce(id, k);
  const pk = perkSt(); pk.got[id] = 1; const auto = pk.eq.length < perkSlots(); if (auto) pk.eq.push(id); perkChanged();
  S.story.journal.choices.push({ t: r.at, key: `reg:${id}:${k}`, text: `${regName(id)}: ${D[k].btn}` });
  jMain(`${regName(id)} · ${D.title}`, D['end' + k]); saveGame(true); // 결과를 먼저 저장하고 컷씬을 튼다
  cinePlay(regScene(id, k), { done: () => regAfter(id, k, auto) });
}
function regAfter(id, k, auto) {
  const D = REG_STORY[id], X = REG_DEF[id]; radio(D[k].who, D[k].say);
  logEvent(`지역 공략 완료: ${regName(id)} (${regDone()}/16) — ${regRewTxt(id, k)}`, 'good');
  logEvent(`지역 특전 해금 「${X.perk}」: ${X.fx}${auto ? ' — 빈 슬롯에 장착했다' : ' — 슬롯이 가득 찼다. 연구(T)의 지역 특전에서 바꿔 끼울 수 있다'}`, 'good'); SFX.play('level'); saveGame(true);
}
function regReward(id, k) {
  const w = REG_STORY[id][k].rew, V = REG_REW[w], s = regOf(id).p.site;
  if (w === 'scrap') S.scrap += V[2]; else if (w === 'parts') S.parts = (S.parts || 0) + V[2]; else if (w === 'alloy' || w === 'crystal' || w === 'bio') addRes(w, V[2]);
  else if (w === 'sec') { const c = regCity(id), q = civCity(c.id); q.sec = Math.min(100, q.sec + 30); civUpdateState(c); }
  else if (w === 'join') addResident(null, REG_DEF[id].job, REG_STORY[id].man.who.split(',')[0]);
  else if (w === 'map') regReveal(s.x, s.y, 8);
  else if (w === 'calm') S.sectors.forEach((q, i) => { if (q.owner !== 'sea' && regOfSec(i) === id) q.threat = Math.max(Math.min(q.threat, 4), q.threat - 20); });
}
function regReveal(x, y, R) { const gx = x / SECT | 0, gy = y / SECT | 0; for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) if (dx * dx + dy * dy <= R * R && gx + dx >= 0 && gy + dy >= 0 && gx + dx < GW && gy + dy < GH) revealSector((gy + dy) * GW + gx + dx); }
function regOfSec(i) { const c = sectorCenter(i), q = ATLAS.regionAt(c.x, c.y); return q && q.id; }
function regWorldOnce(id, k) {
  if (id === 'redcanyon' && k === 'A') for (const L of regRails()) if (S.civ.rail[L.id] && S.civ.rail[L.id].st !== 'ok') civRepairLine(L, false);
  if (id === 'polar' && k === 'A') { const s = ATLAS.SITES.finallab; regReveal(s.x, s.y, 9); }
}
let REG_RAIL = null; function regRails() { return REG_RAIL || (REG_RAIL = ATLAS.RAILS.filter(L => L.stops.some(s => { const q = ATLAS.regionAt(s.x, s.y); return q && q.id === 'redcanyon'; }))); }
// ---------- 계속 적용되는 지역 변화 (다른 파일에서 부른다) ----------
function regCalmed(i) { const R = S.story && S.story.reg; if (!R) return 0; const id = regOfSec(i), r = R[id]; return r && r.pick && REG_STORY[id][r.pick].rew === 'calm' ? 20 : 0; } // 새로 불러온 영토에도 약화가 남는다
function regGrowth(i) { return regAnyCalm() && REG_CALM[regOfSec(i)] && regPicked(regOfSec(i), REG_CALM[regOfSec(i)]) ? 0.5 : 1; }
function regAnyCalm() { for (const id in REG_CALM) if (regPicked(id, REG_CALM[id])) return true; return false; }
function regSecFloor(cid) { return (regPicked('westcity', 'A') && regCity('westcity').id === cid) || (regPicked('sunken', 'A') && regCity('sunken').id === cid) ? 60 : 0; }
function regRailSafe(L) { return regPicked('redcanyon', 'A') && regRails().includes(L); }
function regBuyMul(cid) { return (cid && regPicked('midsea', 'A') && regCity('midsea').id === cid ? 0.9 : 1) * (PK('midsea') ? 0.95 : 1); }
function regScanMul() { return (regPicked('ashcoast', 'A') ? 1.1 : 1) * (PK('westcity') ? 1.1 : 1); }
function regRaidWarn() { return RAID_WARN * (PK('oblivion') ? 1.1 : 1) + (regPicked('oblivion', 'A') ? 10 : 0); }

// ---------- 지역 특전 ----------
function perkSt() { const p = S.perks || (S.perks = {}); p.got = p.got || {}; p.eq = p.eq || []; return p; }
function perkSlots() { return PERK_SLOTS + (RS('x_perk4') ? 1 : 0); }
function PK(id) { return !!(S && S.perks && S.perks.eq && S.perks.eq.includes(id)); }
function perkSafe() { const f = S.fortress, P = S.player; return !G.dg && !G.ib && !G.up && !G.ride && !G.dive && d2(P.x, P.y, f.x, f.y) < 480 * 480; }
function perkChanged() { refreshStats(); if (S.structs) for (const s of S.structs) if (!s.wreck) s.hp = Math.min(s.hp, structMaxHp(s)); G.pwT = 0; if (typeof buildHud === 'function') buildHud(); }
function perkToggle(id) {
  const p = perkSt(); if (!p.got[id]) return; if (!perkSafe()) return notify('특전은 요새 안(가까이)에서만 바꿀 수 있다.', 'warn');
  const k = p.eq.indexOf(id); if (k >= 0) p.eq.splice(k, 1); else if (p.eq.length >= perkSlots()) return notify(`장착 슬롯이 가득 찼다 (${perkSlots()}개). 먼저 하나를 빼야 한다.`, 'warn'); else p.eq.push(id);
  perkChanged(); SFX.play('click'); saveGame(true);
}
function bCost(d) { return PK('ashcoast') ? Math.max(1, Math.round(d.cost * 0.95)) : d.cost; } // 건설 고철
function perkProd(k) { return (PK('ironcorridor') ? 1.08 : 1) * (k === 'alloy' && PK('basin') ? 1.08 : 1) * (k === 'bio' && PK('ecoforest') ? 1.08 : 1); }
function perkSell(v) { return PK('midsea') ? Math.ceil(v * 1.05) : v; }
function perkFoe(e) { return PK('zeroobs') && (e.type === 'nest' || e.type === 'core' || e.type === 'pylon' || isBossE(e)) ? 1.05 : 1; }
function perkWet(s) { if (!PK('sunken')) return 1; if (s._wet === undefined) { s._wet = !s.home || s.home === 'f' ? 0 : secTerrKey(sectorAt(s.x, s.y)) === 'flooded' ? 1 : 0; if (!s._wet && s.home !== 'f') for (let a = 0; a < 8 && !s._wet; a++) if (ATLAS.water(s.x + Math.cos(a * TAU / 8) * 300, s.y + Math.sin(a * TAU / 8) * 300)) s._wet = 1; } return s._wet ? 0.85 : 1; }
const PERK_IC = { ashcoast: '⚒', basin: '♨', westcity: '◉', ecoforest: '❧', highland: '▦', oblivion: '◔', arctic: '❄', midsea: '⚖', isles: '✦', golddune: '⌛', redcanyon: '⇶', frostridge: '✉', ironcorridor: '⚙', sunken: '≋', polar: '☄', zeroobs: '⊙' };
function perkHtml() {
  const p = perkSt(), n = perkSlots(), ok = perkSafe();
  let h = `<h4>지역 특전 <small>지역 이야기를 끝내면 하나씩 얻는다 · 장착한 특전만 효과가 있다</small></h4><div class="pslots">${Array.from({ length: n }, (_, i) => { const id = p.eq[i]; return `<div class="pslot ${id ? 'on' : ''}">${id ? `<i>${PERK_IC[id]}</i><b>${REG_DEF[id].perk}</b><small>${REG_DEF[id].fx}</small>` : '<b>빈 슬롯</b>'}</div>`; }).join('')}</div>`;
  h += `<p class="dsc">해금 ${Object.keys(p.got).length}/16 · 장착 ${p.eq.length}/${n} — ${ok ? '카드를 눌러 끼우거나 뺀다.' : '<b style="color:var(--bad)">요새 가까이에서만 바꿀 수 있다.</b>'} ${n === PERK_SLOTS ? '심연·생체 연구의 「지역 기술 통합」으로 슬롯을 하나 늘릴 수 있다.' : ''}</p><div class="rgrid">`;
  for (const id of REG_IDS) { const X = REG_DEF[id], g = p.got[id], on = p.eq.includes(id); h += g ? `<button class="rnode ${on ? 'done' : 'open'}" data-perk="${id}" ${ok ? '' : 'disabled'}><b>${PERK_IC[id]} ${X.perk}</b><em>${X.fx}</em><i class="${on ? '' : 'av'}">${on ? '장착 중' : '보유'}</i><small>${regName(id)}</small></button>` : `<button class="rnode locked" disabled><b>■ ???</b><em>아직 얻지 못했다</em><i class="lk">잠김</i><small>${regName(id)}</small></button>`; }
  return h + '</div>';
}

// ---------- 목표 · 지도 · 일지 ----------
function regGoalOf(id) { const r = regAll()[id], n = regStage(id); if (!r || !r.p || n < 1 || n > 3) return null; const D = REG_STORY[id], q = r.p[['', 'rec', 'site', 'man'][n]]; return { tag: 'LOCAL', text: `${D.title} (${n - 1}/3) — ${n === 1 ? D.rec.t : n === 2 ? D.site.name : D.man.who}`, x: q.x, y: q.y }; }
function regGoal() { const P = pWorld(); let b = null, bd = 45e3 ** 2; for (const id in regAll()) { const g = regGoalOf(id); if (!g) continue; const d = d2(P.x, P.y, g.x, g.y); if (d < bd) { bd = d; b = g; } } return b; }
function regMapDraw(g, sc, tier, big, R) {
  if (!S.story.reg) return; g.textAlign = 'center';
  for (const id in S.story.reg) {
    const r = S.story.reg[id]; if (!r.p) continue; const done = !!r.pick, G0 = regGoalOf(id), q = done ? r.p.site : G0; if (!q) continue; if (!big && tier < 2) continue;
    const x = q.x * sc, y = q.y * sc, s = (big ? 6 : 3.5) * (tier < 2 ? 0.9 : 1); g.save(); g.translate(x, y); g.rotate(Math.PI / 4); g.fillStyle = done ? '#9be15d' : '#ffb36a'; g.fillRect(-s, -s, s * 2, s * 2); g.strokeStyle = '#140e08'; g.lineWidth = 1.5; g.strokeRect(-s, -s, s * 2, s * 2); g.restore(); g.lineWidth = 1;
    if (big) { g.font = 'bold 12px "Noto Sans KR",sans-serif'; const t = (done ? '✓ ' : '') + REG_STORY[id].title; g.strokeStyle = '#000'; g.lineWidth = 3; g.strokeText(t, x, y - s - 6); g.lineWidth = 1; g.fillStyle = done ? '#cfeecb' : '#ffd9a8'; g.fillText(t, x, y - s - 6); }
  }
}
function perkMapDraw(g, sc, R) { // 극광 탐지 기술: 안개 속 둥지 · 정예
  if (!PK('polar') || G.dg) return; const P = S.player, rr = 1700 * 1700, blip = (x, y, c) => { g.strokeStyle = c; g.lineWidth = 1.5; g.beginPath(); g.arc(x * sc, y * sc, 4 * R, 0, TAU); g.stroke(); g.lineWidth = 1; };
  const gx = P.x / SECT | 0, gy = P.y / SECT | 0; for (let y = gy - 1; y <= gy + 1; y++) for (let x = gx - 1; x <= gx + 1; x++) { const s = S.sectors[y * GW + x]; if (s) for (const n of s.nests) if (n.alive && d2(n.x, n.y, P.x, P.y) < rr) blip(n.x, n.y, '#c27aff'); }
  for (const e of G.enemies) if (!e.dead && e.type !== 'nest' && (e.elite || ENEMIES[e.type].heavy || isBossE(e)) && d2(e.x, e.y, P.x, P.y) < rr) blip(e.x, e.y, '#ff9a4a');
}
function regSideHtml(id) {
  if (!REG_DEF[id]) return ''; const r = regAll()[id] || {}, n = regStage(id), D = REG_STORY[id], X = REG_DEF[id], c = (b, t) => `<li class="${b ? 'ok' : 'unk'}">${b ? '✔' : '·'} ${t}</li>`;
  return `<div class="regbox"><div class="row"><span>지역 공략</span><b class="rst${n}">${REG_ST_NAME[n]}${n ? ` (${n - 1}/3)` : ''}</b></div><p class="dsc">${ATLAS.RG[id].desc}</p>${n ? `<b>「${esc(D.title)}」</b><ul>${c(r.rec, r.rec ? '기록 — ' + D.rec.t : '기록 확인')}${c(r.site, r.site ? '복구한 시설 — ' + D.site.name : '현장 복구')}${c(r.pick, r.pick ? '선택 — ' + D[r.pick].btn : '인물과 선택')}</ul>${r.pick ? `<p class="dsc">${X['w' + r.pick]}</p>` : ''}<div class="row"><span>특전</span><b>${r.pick ? X.perk : '미해금'}</b></div>${regGoalOf(id) ? `<button class="btn sm" data-regtrk="${id}">다음 장소 추적</button>` : ''}` : '<p class="dsc">직접 가 보면 이야기가 시작된다.</p>'}</div>`;
}
function regJournalHtml() {
  let h = `<div class="jcur"><b>지역 공략</b> ${regDone()}/16 · 특전은 연구(T) 화면의 「지역 특전」에서 끼운다</div>`;
  for (const id of REG_IDS) {
    const r = regAll()[id] || {}, n = regStage(id), D = REG_STORY[id], X = REG_DEF[id]; if (!n) { h += `<div class="jent unk"><b>${regName(id)}</b> <small>미발견</small></div>`; continue; }
    const q = (t, b) => `<p class="q">「${esc(t)}」 ${esc(b)}</p>`, u = t => `<p class="unk">${t} — 미확인</p>`;
    h += `<div class="jent"><b>${regName(id)} · ${esc(D.title)}</b> <small>${REG_ST_NAME[n]} ${n - 1}/3</small> ${regGoalOf(id) ? `<button class="btn sm" data-regtrk="${id}">추적</button>` : ''}${r.pick ? `<button class="btn sm" data-regcine="${id}">컷씬 다시 보기</button>` : ''}
      ${r.rec ? q(D.rec.t, D.rec.b) : u('기록')}${r.site ? `<p>현장: ${esc(D.site.name)} — ${esc(D.site.todo)}</p>` + q(D.site.t, D.site.b) : u('현장')}${r.met ? `<p>만난 사람: ${esc(D.man.who)}</p>` : u('인물')}
      ${r.pick ? `<p><b class="jl">선택</b> ${esc(D[r.pick].btn)} — ${esc(D[r.pick].desc)}</p><p><b class="jl">보상</b> ${esc(regRewTxt(id, r.pick))} · <b class="jl">특전</b> ${X.perk} (${X.fx})</p><p><b class="jl">남긴 변화</b> ${X['w' + r.pick]}</p><p>${esc(D['end' + r.pick])}</p>` : u('선택')}</div>`;
  }
  return h + '<h4 style="margin:14px 0 4px;color:var(--brass)">착륙 개척지의 이야기</h4>';
}
function regBind(el) {
  el.querySelectorAll('[data-regtrk]').forEach(b => b.onclick = () => { const g = regGoalOf(b.dataset.regtrk); if (g) { trackTarget(g.x, g.y, REG_STORY[b.dataset.regtrk].title, false); notify('길 안내를 시작한다.', 'info'); if (G.mapOpen) renderMap(); } });
  el.querySelectorAll('[data-regcine]').forEach(b => b.onclick = () => { const id = b.dataset.regcine; cinePlay(regScene(id, regOf(id).pick), { replay: true }); });
}
function regChoiceInfo(key) {
  const m = /^reg:(\w+):([AB])$/.exec(key || ''); if (!m || !REG_DEF[m[1]]) return null; const D = REG_STORY[m[1]], X = REG_DEF[m[1]], k = m[2], o = k === 'A' ? 'B' : 'A';
  return { title: `${regName(m[1])} → ${D[k].btn}`, who: D.man.who, story: D[k].desc + ' ' + D['end' + k], fx: [regRewTxt(m[1], k) + ' (받음)', X['w' + k]], alt: `「${D[o].btn}」을 골랐다면: ${regRewTxt(m[1], o)}` };
}
