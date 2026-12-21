'use strict';
// ============================================================
// DEEP SEA — 심해 잠수 (설정집 Ⅺ-3·4 · 외전 「침몰한 목소리」)
//   본편 진행에 필요 없는 선택 탐험 축이다. 바스티온(요새)은 해저로 들어가지 않는다.
//   · 장비: 기본 잠수 장비(0~30m) → 강화 잠수복(~150m) → 탐사 잠수정(~800m) → 강화 심해 잠수정(~3000m) → 특수 내압·차폐 모듈(3000m+)
//   · 관리 수치: 산소 · 동력 · 내압(선체) · 시야 · 소나 · 화물 · 손상
//   · 수심: ATLAS.depth (육지까지 거리 + 해구 지형, 결정적)
//   · 해저 지점: ATLAS.SITES 의 sea 지점 5곳 · 영토별 결정적 회수 지점(가져간 것만 저장)
//   · 해저 전초기지: 압력 차폐실 · 산소 공급기 · 소나 중계기 · 자원 저장고 · 통신 부표 · 해저 실험실
// 저장: S.deep — { gear, hull, rec, found, taken, outs, sonarUp, trenchMap, dives, maxD, dive }
// ============================================================
const DIVE_GEAR = {
  kit:    { name: '기본 잠수 장비',     max: 30,   o2: 90,  spd: 0.7,  light: 0, cargo: 3,  sub: false, cost: { scrap: 80 }, desc: '마스크 · 산소통. 연안(0~30m)을 직접 잠수한다.' },
  suit:   { name: '강화 잠수복',        max: 150,  o2: 180, spd: 0.85, light: 1, cargo: 4,  sub: false, cost: { scrap: 220, alloy: 3 }, need: 'kit', desc: '내압 · 수중 조명. 대륙붕(30~150m)까지.' },
  sub:    { name: '탐사 잠수정',        max: 800,  o2: 600, pw: 100, spd: 1700, light: 2, cargo: 10, hull: 300, sub: true, cost: { scrap: 700, alloy: 10 }, need: 'suit', desc: '소나 · 배터리 · 선체 내압 · 화물칸. 심해(150~800m)까지.' },
  abyss:  { name: '강화 심해 잠수정',   max: 3000, o2: 900, pw: 160, spd: 2100, light: 3, cargo: 14, hull: 520, sub: true, cost: { scrap: 1400, alloy: 18, crystal: 4 }, need: 'sub', desc: '강화 선체 · 고출력 조명. 심연(800~3000m)까지.' },
  shield: { name: '특수 내압·차폐 모듈', cost: { alloy: 12, crystal: 10 }, need: 'abyss', up: true, desc: '강화 심해 잠수정 개조. 미지의 해구(3000m+)의 압력과 공명 이상을 견딘다.' },
};
const DIVE_ORDER = ['kit', 'suit', 'sub', 'abyss', 'shield'];
const DEEP_MOD = {
  press: { name: '압력 차폐실', cost: { scrap: 400, alloy: 6 }, desc: '기지 본체. 정박하면 선체를 수리하고, 비상 귀환 장치가 이곳으로 돌아온다.' },
  o2:    { name: '산소 공급기', cost: { scrap: 150, alloy: 2 }, desc: '정박 시 산소 · 동력을 가득 채운다.' },
  sonar: { name: '소나 중계기', cost: { scrap: 200, alloy: 3, crystal: 1 }, desc: '반경 80k 안의 해저 지점을 자동으로 찾고, 반경 12k 안의 회수 지점을 항상 표시한다.' },
  store: { name: '자원 저장고', cost: { scrap: 180, alloy: 2 }, desc: '화물을 최대 40개까지 맡긴다.' },
  buoy:  { name: '통신 부표',   cost: { scrap: 120, alloy: 1 }, desc: '세계 지도에 기지를 표시하고, 항구 부두에서 저장고 물자를 보급선으로 회수할 수 있다.' },
  lab:   { name: '해저 실험실', cost: { scrap: 260, alloy: 4, crystal: 2 }, desc: '저장고에 맡긴 생체 시료 · 공명 결정의 분석 수율 +50%.' },
};
const DEEP_LOOT = { scrap: '고철', alloy: '합금', bio: '생체 시료', crystal: '공명 결정' };
// 외전 「침몰한 목소리」 5부 + 지역 기록 (설정집 Ⅺ-5)
const DEEP_REC = {
  v1: { t: '침몰한 목소리 Ⅰ — 등대의 주파수', b: '해저 케이블이 끊어진 날 이후, 바다 밑에서 누군가 등대의 주파수로 말을 걸어 온다는 소문. 항구의 잠수사는 바람이 뒤집어 놓은 신호라 여겼지만, 파형은 오래된 BASTION 계획의 인증 패턴이었다.' },
  v2: { t: '침몰한 목소리 Ⅱ — 대륙붕의 도시', b: '수면 아래의 빛은 몇 미터만 내려가도 흐려진다. 바닥에는 낡은 도로 표지판과 뒤집힌 자동차. 창문 안쪽에는 책상과 의자가 그대로 남아 있다. 누군가의 생활이 단번에 멈춘 것처럼.' },
  v3: { t: '침몰한 목소리 Ⅲ — 케이블 끝의 관측소', b: '케이블은 도시를 지나 바다 깊은 곳으로 이어졌다. 끝에는 관측소. 돔의 일부는 깨졌지만 내부 전등 하나가 깜박이고 있다. 외부 패널에 접근 코드를 입력할 수 있다.' },
  v4: { t: '침몰한 목소리 Ⅳ — 사람의 목소리', b: '“현장 지휘관 확인. ZERO 연구팀, 응답하십시오.” — ORPHEUS 도 LUMEN 도 아니었다. 사람의 목소리였다. 녹음된 음성인지, 아직 살아 있는 사람의 신호인지 판단할 수 없다. 수심계 아래, 지도에 없는 해구가 있다.' },
  v5: { t: '침몰한 목소리 Ⅴ — 세 개의 원', b: '조명이 닿은 곳에서 거대한 구조물의 외벽이 드러났다. 너무 곧고, 너무 오래된 형태. 중앙에는 바스티온의 문양과 닮은 세 개의 원이 새겨져 있다. 그날 이후 등대는 더 이상 같은 주파수로 깜박이지 않았다.' },
  cv1: { t: '침몰한 수송선단 — 해저 화물', b: '뒤집힌 화물선 세 척이 한 줄로 가라앉아 있다. 컨테이너 표기는 바르카 산업권 화물철도의 해상 연장 노선. 산업 기록과 심해 탐사 장비가 남아 있다.' },
  cv2: { t: '침몰한 수송선단 — 플랫폼 0 표식', b: '선장실 금고의 운항 기록. 마지막 화물의 목적지 칸에는 지도에 없는 정거장, 「플랫폼 0」. 붉은 협곡의 고가 철도 아래를 가리키는 좌표가 적혀 있다.' },
  vt1: { t: '열수 분출공 — 변형 군락', b: '뜨거운 물기둥 주변에 군락 조직이 산호처럼 자라 있다. 지상의 군락과 같은 공명 패턴이지만, 빛이 없는 곳에서 열로 살아가도록 변해 있다.' },
};
// 해저 지점의 상호작용 노드 (지점 중심 기준 오프셋)
const DEEP_SITE_NODES = {
  sunkcity: [{ id: 'sc1', dx: 0, dy: 0, name: '잠긴 도로 표지판', rec: 'v2' }, { id: 'sc2', dx: 620, dy: -380, name: '상층부 사무실', loot: [['scrap', 90], ['alloy', 2]] }, { id: 'sc3', dx: -700, dy: 420, name: '끊어진 해저 케이블', loot: [['alloy', 3]], hint: 'deepobs' }],
  deepobs: [{ id: 'do1', dx: 0, dy: 0, name: '관측소 외부 패널', rec: 'v3', hold: 5 }, { id: 'do2', dx: 0, dy: 0, name: '관측소 스피커', rec: 'v4', need: 'v3' }, { id: 'do3', dx: 520, dy: 300, name: '깨진 돔 내부', loot: [['crystal', 2], ['alloy', 3]] }],
  convoy: [{ id: 'cv1', dx: -500, dy: 0, name: '가라앉은 화물선', rec: 'cv1', loot: [['alloy', 4], ['scrap', 120]] }, { id: 'cv2', dx: 520, dy: 160, name: '선장실 금고', rec: 'cv2' }],
  vents: [{ id: 'vt1', dx: 0, dy: 0, name: '열수 분출공', rec: 'vt1', loot: [['crystal', 3], ['bio', 3]] }],
  blacktrench: [{ id: 'bt1', dx: 0, dy: 0, name: '세 개의 원이 새겨진 외벽', rec: 'v5', hold: 6 }],
};
const DEEP_SITE_IDS = Object.keys(DEEP_SITE_NODES);

function deepNormalize() {
  const D = S.deep || (S.deep = {});
  D.gear = D.gear || {}; D.rec = D.rec || {}; D.found = D.found || {}; D.taken = D.taken || {}; D.outs = D.outs || [];
  D.hull = D.hull ?? null; D.dives = D.dives || 0; D.maxD = D.maxD || 0;
  // 잠수 중 저장된 경우: 출발 지점으로 귀환 처리 (화물은 유지)
  if (D.dive) { const f = D.dive.from; if (f) { S.player.x = f.x; S.player.y = f.y; } diveDeposit(D.dive.cargo); D.dive = null; logEvent('잠수 중이던 기록을 불러와 출발 지점으로 복귀했다 (화물은 회수됨).', 'info'); }
  S.player.swim = false; G.dive = null;
}
const diveGearMax = () => { const g = S.deep.gear; return g.abyss ? 'abyss' : g.sub ? 'sub' : g.suit ? 'suit' : g.kit ? 'kit' : null; };
const diveSwimGear = () => S.deep.gear.suit ? 'suit' : S.deep.gear.kit ? 'kit' : null;
const diveSubGear = () => S.deep.gear.abyss ? 'abyss' : S.deep.gear.sub ? 'sub' : null;
function diveRating(D) { const g = DIVE_GEAR[D.gear]; return D.gear === 'abyss' && S.deep.gear.shield ? 1e9 : g.max; }
function diveCargoN(D) { let n = 0; for (const it of D.cargo) n++; return n; }
function diveCost(cost) { for (const k in cost) { if (k === 'scrap' ? S.scrap < cost[k] : (S.res[k] || 0) < cost[k]) return false; } return true; }
function divePay(cost) { for (const k in cost) { if (k === 'scrap') S.scrap -= cost[k]; else S.res[k] -= cost[k]; } }
const diveCostTxt = cost => Object.entries(cost).map(([k, n]) => `${DEEP_LOOT[k] || k} ${n}`).join(' · ');
function diveDeposit(cargo, mul) {
  if (!cargo || !cargo.length) return '';
  const sum = {};
  for (const it of cargo) { const n = it.k === 'bio' || it.k === 'crystal' ? Math.round(it.n * (mul || 1)) : it.n; sum[it.k] = (sum[it.k] || 0) + n; }
  for (const k in sum) { if (k === 'scrap') S.scrap += sum[k]; else S.res[k] = (S.res[k] || 0) + sum[k]; }
  return Object.entries(sum).map(([k, n]) => `${DEEP_LOOT[k]} +${n}`).join(' · ');
}
// ---------- 시작 · 종료 ----------
function diveStart(mode, from, at) {
  const P = S.player, D = S.deep;
  if (G.dive || G.ride || G.carrierRide || G.drive || G.dg || G.ib) return;
  const gk = mode === 'sub' ? diveSubGear() : diveSwimGear(); if (!gk) return notify('잠수 장비가 없다. 항구 부두에서 구입할 수 있다.', 'warn');
  const g = DIVE_GEAR[gk];
  if (g.sub && D.hull !== null && D.hull <= 0) return notify('잠수정 선체가 파손되어 있다. 부두에서 수리해야 한다.', 'warn');
  const hullMax = g.hull || 0;
  G.dive = { mode, gear: gk, o2: g.o2, o2m: g.o2, pw: g.pw || 0, pwm: g.pw || 0, hull: g.sub ? Math.min(hullMax, D.hull ?? hullMax) : 0, hullm: hullMax, from: { x: from.x, y: from.y, c: from.c || null }, cargo: [], t: 0, wx: at.x, wy: at.y, ping: null, evT: 14 };
  D.dive = G.dive; D.dives++;
  P.x = at.x; P.y = at.y; P.swim = true; P._lx = undefined;
  if (G.panel) closePanel();
  notify(`${g.name}${mode === 'sub' ? ' 출항' : ' 잠수 시작'} — 산소 ${g.o2}초 · 내압 ${diveRating(G.dive) > 1e8 ? '무제한' : diveRating(G.dive) + 'm'} · [L] 소나 · [K] 비상 귀환`, 'info');
  SFX.play('level');
}
function diveEnd(how, at) {
  const P = S.player, D = S.deep, V = G.dive; if (!V) return;
  let txt = '';
  if (how === 'dock' || how === 'shore') txt = diveDeposit(V.cargo);
  else if (how === 'emergency') { const keep = V.cargo.filter((_, k) => k % 2 === 0); txt = diveDeposit(keep); }
  if (V.mode === 'sub') D.hull = Math.max(0, Math.round(V.hull));
  G.dive = null; D.dive = null; P.swim = false;
  if (at) { P.x = at.x; P.y = at.y; }
  P._lx = P.x; P._ly = P.y; G.diveSonar = null;
  const lbl = how === 'dock' ? '부두에 정박했다' : how === 'shore' ? '물 밖으로 나왔다' : how === 'emergency' ? '비상 귀환 장치로 복귀했다 — 화물 절반을 잃었다' : '잠수가 중단되었다 — 화물을 모두 잃었다';
  notify(lbl + (txt ? ` (${txt})` : ''), how === 'down' ? 'warn' : 'good');
  if (txt) logEvent(`잠수 회수: ${txt}`, 'good');
  saveGame(true);
}
function diveEmergency() {
  const V = G.dive; if (!V) return;
  const P = S.player, o = diveNearestOut(P.x, P.y, 1e12, 'press');
  if (o) { // 압력 차폐실로 귀환: 잠수는 계속된다
    const keep = V.cargo.filter((_, k) => k % 2 === 0); V.cargo = keep; P.x = o.x; P.y = o.y + 140; V.wx = P.x; V.wy = P.y;
    notify(`비상 귀환 — ${diveOutName(o)} 압력 차폐실로 복귀 (화물 절반 손실)`, 'warn'); return;
  }
  diveEnd('emergency', V.from);
}
// ---------- 영토별 회수 지점 (결정적 · 가져간 것만 저장) ----------
const DEEP_NODE_KIND = {
  coast:   [['해초 군락', [['bio', 1]]], ['얕은 난파선', [['scrap', 40]]], ['침수 시설', [['scrap', 60]]]],
  shelf:   [['침수 창고', [['scrap', 70], ['alloy', 1]]], ['해저 케이블', [['alloy', 2]]], ['가라앉은 화물선', [['scrap', 90]]]],
  deep:    [['심해 생물 군집', [['bio', 2]]], ['해저 지형 결정', [['crystal', 1]]], ['관측 부이 잔해', [['alloy', 2]]]],
  abyssal: [['열수 결정', [['crystal', 2]]], ['변형 군락', [['bio', 3]]]],
  trench:  [['공명 이상체', [['crystal', 3]]]],
};
const deepNodeCache = new Map();
function deepNodesOf(i) {
  let r = deepNodeCache.get(i); if (r) return r;
  r = []; const m = ensureMeta(i);
  if (m && m.sea) {
    const rng = mulberry32(hash2(i, 9091) >>> 0), z = m.zone, L = DEEP_NODE_KIND[z] || DEEP_NODE_KIND.deep;
    const n = rng() < (z === 'coast' || z === 'shelf' ? 0.55 : 0.4) ? (rng() < 0.3 ? 2 : 1) : 0;
    const gx = i % GW, gy = (i / GW) | 0;
    for (let k = 0; k < n; k++) {
      const x = gx * SECT + 200 + rng() * (SECT - 400), y = gy * SECT + 200 + rng() * (SECT - 400);
      if (!ATLAS.water(x, y)) continue;
      const kd = L[(rng() * L.length) | 0];
      r.push({ id: 'n' + i + '_' + k, x, y, name: kd[0], loot: kd[1], d: Math.round(ATLAS.depth(x, y)) });
    }
  }
  if (deepNodeCache.size > 4000) deepNodeCache.clear();
  deepNodeCache.set(i, r); return r;
}
function deepNear(fn) { const P = S.player, ps = sectorIdx(P.x, P.y), gx = ps % GW, gy = (ps / GW) | 0; for (let y = Math.max(0, gy - 1); y <= Math.min(GH - 1, gy + 1); y++) for (let x = Math.max(0, gx - 1); x <= Math.min(GW - 1, gx + 1); x++) for (const n of deepNodesOf(y * GW + x)) if (!S.deep.taken[n.id]) fn(n); }
function deepSiteNode(sid, n) { const s = ATLAS.SITES[sid]; return { x: s.x + n.dx, y: s.y + n.dy }; }
function diveLoot(list, label) {
  const V = G.dive; if (!V) return false;
  const cap = DIVE_GEAR[V.gear].cargo;
  if (V.cargo.length + list.length > cap) { notify(`화물칸이 가득 찼다 (${V.cargo.length}/${cap}) — 부두나 해저 저장고에 내려놓자.`, 'warn'); return false; }
  for (const [k, n] of list) V.cargo.push({ k, n });
  notify(`${label} 회수 — ${list.map(([k, n]) => `${DEEP_LOOT[k]} ${n}`).join(' · ')} (화물 ${V.cargo.length}/${cap})`, 'good'); SFX.play('pick');
  return true;
}
function deepRecord(id) {
  const D = S.deep; if (D.rec[id]) return;
  D.rec[id] = 1; const r = DEEP_REC[id];
  logEvent(`해저 기록: ${r.t}`, 'good'); notify(`기록 확보 — ${r.t}`, 'good');
  if (G.radio) {
    const harin = S.colony.residents.some(q => q.special === 'harin' && q.comp), taeo = vehTaeo();
    if (id === 'v1') radio('harin', '이 파형… 오래된 BASTION 계획의 인증 패턴이에요. 심해 관측소가 아직 살아 있는 걸까요? 직접 내려가 봐야 해요.');
    if (id === 'v2') radio(taeo ? 'taeo' : 'lumen', taeo ? '케이블이 도시를 지나 더 깊은 곳으로 이어져요. 끝에 뭔가 있어요.' : '해저 케이블이 남동쪽 심해로 이어집니다. 끝에 구조물 반응이 있습니다.');
    if (id === 'v4') radio(harin ? 'harin' : 'lumen', harin ? '아직은 회수할 수 없어요. 하지만… 누군가 우리를 기다리고 있을지도 몰라요.' : '이 음성은 제 기록에도, ORPHEUS 의 기록에도 없습니다. 사람의 목소리입니다.');
    if (id === 'v5') radio('lumen', '외벽의 문양이 바스티온의 세 원과 일치합니다. 지도에 해구의 외곽선을 기록했습니다.');
    if (id === 'cv2') radio('lumen', '「플랫폼 0」 — 붉은 협곡 고가 철도 아래 좌표입니다. 지도에 표시합니다.');
  }
  // 실제 효과
  if (id === 'v1') { D.found.sunkcity = 1; D.found.deepobs = 1; }
  if (id === 'v2' || id === 'v3') D.found.deepobs = 1;
  if (id === 'v4') { D.found.blacktrench = 1; notify('특수 내압·차폐 모듈을 항구 부두에서 제작할 수 있다.', 'info'); }
  if (id === 'v5') { D.trenchMap = 1; logEvent('바스티온의 지도에 처음으로 심해 해구의 외곽선이 그려졌다.', 'good'); }
  if (id === 'cv1') { D.sonarUp = 1; notify('심해 탐사 장비 회수 — 소나 탐지 반경 +50%', 'good'); }
  if (id === 'cv2') { S.story.flags.p0mark = 1; S.atlasKnown = S.atlasKnown || {}; }
  saveGame(true);
}
// ---------- 해저 전초기지 ----------
function diveOutName(o) { return `해저 기지 ${o.id}`; }
function diveNearestOut(x, y, r, mod) { let b = null, bd = r * r; for (const o of S.deep.outs) { if (mod && !o.m[mod]) continue; const d = d2(x, y, o.x, o.y); if (d < bd) { bd = d; b = o; } } return b; }
function diveBuildOut() {
  const V = G.dive, P = S.player; if (!V || V.mode !== 'sub') return;
  const d = ATLAS.depth(P.x, P.y); if (d > 3000) return notify('3000m 보다 깊은 곳에는 기지를 세울 수 없다.', 'warn');
  if (diveNearestOut(P.x, P.y, 8000)) return notify('다른 해저 기지와 너무 가깝다 (8k 이상).', 'warn');
  const c = DEEP_MOD.press.cost; if (!diveCost(c)) return notify(`비용이 부족하다 — ${diveCostTxt(c)}`, 'warn');
  divePay(c);
  const o = { id: S.deep.outs.length + 1, x: Math.round(P.x), y: Math.round(P.y - 160), d: Math.round(d), m: { press: 1 }, store: [] };
  S.deep.outs.push(o); logEvent(`해저 전초기지 설치 — 수심 ${o.d}m · 압력 차폐실`, 'good'); notify('해저 전초기지를 세웠다. 모듈을 추가할 수 있다.', 'good');
  saveGame(true);
}
function deepPanelHtml(d) {
  const o = S.deep.outs.find(q => q.id === d.o); if (!o) return '';
  const V = G.dive;
  let h = `<h3>${diveOutName(o)} — 수심 ${o.d}m</h3><p class="dsc">바스티온은 해저로 들어가지 않는다. 이 기지는 잠수정 작전을 지원한다.</p>`;
  for (const k in DEEP_MOD) {
    const M = DEEP_MOD[k];
    h += `<div class="row"><span><b>${M.name}</b> — ${M.desc}</span><b>${o.m[k] ? '설치됨' : ''}</b></div>`;
    if (!o.m[k]) h += `<button class="btn sm" data-act="deep:mod" data-v="${o.id}|${k}" ${diveCost(M.cost) ? '' : 'disabled'}>설치 (${diveCostTxt(M.cost)})</button>`;
  }
  if (V) {
    if (o.m.store) { h += `<p>저장고 ${o.store.length}/40 · 잠수정 화물 ${V.cargo.length}/${DIVE_GEAR[V.gear].cargo}</p><button class="btn" data-act="deep:stash" data-v="${o.id}" ${V.cargo.length ? '' : 'disabled'}>화물 맡기기</button>`; }
    if (o.m.store && o.m.lab) h += '<p class="dsc">해저 실험실: 맡긴 생체 시료 · 공명 결정 회수 시 +50%.</p>';
  }
  if (o.store.length && !o.m.buoy) h += '<p class="dsc">통신 부표가 있어야 항구에서 저장고 물자를 회수할 수 있다.</p>';
  return h;
}
function deepAct(act, v) {
  const D = S.deep;
  if (act === 'deepBuy') {
    const g = DIVE_GEAR[v]; if (!g || D.gear[v]) return; if (g.need && !D.gear[g.need]) return;
    if (v === 'shield' && !D.rec.v4) return notify('해구의 공명 이상을 견딜 설계 자료가 없다 (심해 관측소의 기록 필요).', 'warn');
    if (!diveCost(g.cost)) return notify('비용이 부족하다.', 'warn');
    divePay(g.cost); D.gear[v] = 1; if (g.hull) D.hull = Math.max(D.hull || 0, g.hull);
    logEvent(`잠수 장비: ${g.name} 확보`, 'good'); notify(`${g.name} 확보 — ${g.desc}`, 'good'); saveGame(true);
  } else if (act === 'deepRepair') {
    const gk = diveSubGear(); if (!gk) return; const mx = DIVE_GEAR[gk].hull, miss = mx - (D.hull ?? mx); if (miss <= 0) return;
    const cost = Math.ceil(miss / 4); if (S.scrap < cost) return notify('고철이 부족하다.', 'warn');
    S.scrap -= cost; D.hull = mx; notify('잠수정 선체를 수리했다.', 'good');
  } else if (act === 'deepDive') {
    const [cid, mode] = v.split('|'), c = ATLAS.CT[cid], L = civLayout(c);
    const end = L.pierEnd, dir = Math.atan2(end.y - c.y, end.x - c.x);
    let at = { x: end.x + Math.cos(dir) * 160, y: end.y + Math.sin(dir) * 160 };
    if (!ATLAS.water(at.x, at.y)) { for (let r = 160; r < 1600; r += 80) { const q = { x: end.x + Math.cos(dir) * r, y: end.y + Math.sin(dir) * r }; if (ATLAS.water(q.x, q.y)) { at = q; break; } } }
    diveStart(mode, { x: end.x, y: end.y, c: cid }, at);
  } else if (act === 'deepPull') {
    let n = 0; for (const o of D.outs) if (o.m.buoy && o.store.length) { diveDeposit(o.store, o.m.lab ? 1.5 : 1); n += o.store.length; o.store = []; }
    if (n) { notify(`보급선이 해저 저장고 물자 ${n}개를 실어 왔다.`, 'good'); logEvent(`해저 저장고 회수 ${n}개`, 'good'); saveGame(true); }
  } else if (act === 'deepV1') { deepRecord('v1'); }
  else if (act === 'mod') {
    const [oid, k] = v.split('|'), o = D.outs.find(q => q.id === +oid), M = DEEP_MOD[k]; if (!o || o.m[k]) return;
    if (!diveCost(M.cost)) return notify('비용이 부족하다.', 'warn');
    divePay(M.cost); o.m[k] = 1; logEvent(`${diveOutName(o)}: ${M.name} 설치`, 'good');
    if (k === 'sonar') diveRelayScan(o);
    saveGame(true);
  } else if (act === 'stash') {
    const o = D.outs.find(q => q.id === +v), V = G.dive; if (!o || !V) return;
    while (V.cargo.length && o.store.length < 40) o.store.push(V.cargo.shift());
    notify(`저장고에 맡겼다 (${o.store.length}/40)`, 'good'); saveGame(true);
  }
  if (G.panel) renderPanel();
}
// 항구 부두 패널에 덧붙는 잠수 구역
function deepDockHtml(c) {
  const D = S.deep;
  let h = '<h3 style="margin-top:12px">잠수 장비 · 해저 탐사 (선택)</h3><p class="dsc">심해는 본편 진행에 필요 없는 선택 탐험이다. 바스티온은 해저로 들어가지 않는다.</p>';
  for (const k of DIVE_ORDER) {
    const g = DIVE_GEAR[k], own = D.gear[k], lock = g.need && !D.gear[g.need];
    h += `<div class="row"><span><b>${g.name}</b>${g.max ? ` (~${g.max}m)` : ''} — ${g.desc}</span><b>${own ? '보유' : ''}</b></div>`;
    if (!own) h += `<button class="btn sm" data-act="civ:deepBuy" data-v="${k}" ${!lock && diveCost(g.cost) && (k !== 'shield' || D.rec.v4) ? '' : 'disabled'}>${lock ? `${DIVE_GEAR[g.need].name} 필요` : k === 'shield' && !D.rec.v4 ? '설계 자료 필요 (심해 관측소)' : `구입 · 제작 (${diveCostTxt(g.cost)})`}</button>`;
  }
  const sg = diveSubGear(), wg = diveSwimGear();
  if (sg) { const mx = DIVE_GEAR[sg].hull, hl = D.hull ?? mx; h += `<p>잠수정 선체 ${Math.round(hl)}/${mx}</p>`; if (hl < mx) h += `<button class="btn sm" data-act="civ:deepRepair" data-v="1" ${S.scrap >= Math.ceil((mx - hl) / 4) ? '' : 'disabled'}>선체 수리 (고철 ${Math.ceil((mx - hl) / 4)})</button>`; }
  if (wg) h += `<button class="btn" data-act="civ:deepDive" data-v="${c.id}|swim">${DIVE_GEAR[wg].name}로 잠수 (최대 ${DIVE_GEAR[wg].max}m)</button>`;
  if (sg) h += `<button class="btn" data-act="civ:deepDive" data-v="${c.id}|sub" ${(D.hull ?? 1) > 0 ? '' : 'disabled'}>${DIVE_GEAR[sg].name} 출항 (최대 ${D.gear.shield && sg === 'abyss' ? '무제한' : DIVE_GEAR[sg].max + 'm'})</button>`;
  const pend = D.outs.filter(o => o.m.buoy && o.store.length).reduce((a, o) => a + o.store.length, 0);
  if (pend) h += `<button class="btn" data-act="civ:deepPull" data-v="1">해저 저장고 물자 회수 — 보급선 (${pend}개)</button>`;
  if (c.id === 'freeport' && !D.rec.v1) h += `<button class="btn" data-act="civ:deepV1" data-v="1">등대 주파수 청취 — 항구의 소문</button>`;
  const nrec = Object.keys(DEEP_REC).filter(k => D.rec[k]).length;
  h += `<p class="dsc">해저 기록 ${nrec}/${Object.keys(DEEP_REC).length} · 최대 수심 ${D.maxD}m · 잠수 ${D.dives}회</p>`;
  return h;
}
// ---------- 상호작용 ----------
function diveShoreDir(x, y) { for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4, qx = x + Math.cos(a) * 110, qy = y + Math.sin(a) * 110; if (waterAt(qx, qy)) return a; } return null; }
function diveLandDir(x, y) { for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4, qx = x + Math.cos(a) * 110, qy = y + Math.sin(a) * 110; if (!waterAt(qx, qy)) return { x: qx, y: qy }; } return null; }
function diveInteracts(cand) {
  const P = S.player, V = G.dive;
  if (!V) { // 해안에서 직접 잠수 (기본 장비 · 잠수복)
    if (!diveSwimGear() || G.drive || waterAt(P.x, P.y)) return;
    const a = diveShoreDir(P.x, P.y); if (a === null) return;
    cand(P.x + Math.cos(a) * 60, P.y + Math.sin(a) * 60, 120, `[F] ${DIVE_GEAR[diveSwimGear()].name}로 잠수`, () => {
      let at = null; for (let r = 90; r < 600; r += 30) { const q = { x: P.x + Math.cos(a) * r, y: P.y + Math.sin(a) * r }; if (waterAt(q.x, q.y)) { at = q; break; } }
      if (at) diveStart('swim', { x: P.x, y: P.y }, at);
    });
    return;
  }
  // 정박: 항구 부두
  for (const c of ATLAS.CITIES) { if (!c.port || Math.abs(c.x - P.x) > 12000 || Math.abs(c.y - P.y) > 12000) continue; const L = civLayout(c); if (L.pierEnd) cand(L.pierEnd.x, L.pierEnd.y, 320, `[F] ${c.name} 부두에 ${V.mode === 'sub' ? '정박' : '오르기'} (화물 하역)`, () => diveEnd('dock', { x: L.pierEnd.x, y: L.pierEnd.y })); }
  // 잠수복: 해안으로 나가기
  if (V.mode === 'swim') { const l = diveLandDir(P.x, P.y); if (l) cand(l.x, l.y, 200, '[F] 물 밖으로 나가기 (화물 하역)', () => { const p = nearestDry(l.x, l.y) || l; diveEnd('shore', p); }); }
  // 회수 지점
  deepNear(n => cand(n.x, n.y, 110, `[F] ${n.name} 회수 (${n.d}m)`, () => startChannel(1.5, `${n.name} 회수 중…`, () => { if (diveLoot(n.loot, n.name)) S.deep.taken[n.id] = 1; }), true));
  // 해저 지점
  for (const sid of DEEP_SITE_IDS) {
    const s = ATLAS.SITES[sid]; if (Math.abs(s.x - P.x) > 3000 || Math.abs(s.y - P.y) > 3000) continue;
    if (!S.deep.found[sid]) { S.deep.found[sid] = 1; logEvent(`해저 지점 발견: ${s.name} (수심 ${s.depth}m)`, 'good'); }
    for (const n of DEEP_SITE_NODES[sid]) {
      const p = deepSiteNode(sid, n), done = (n.rec ? S.deep.rec[n.rec] : true) && (!n.loot || S.deep.taken[n.id]);
      if (done || (n.need && !S.deep.rec[n.need]) || (n.id === 'do1' && S.deep.rec.v3)) continue;
      const act = () => { if (n.loot && !S.deep.taken[n.id]) { if (!diveLoot(n.loot, n.name)) return; S.deep.taken[n.id] = 1; } if (n.rec) deepRecord(n.rec); };
      const hold = n.hold ? (n.id === 'do1' && S.colony.residents.some(q => q.special === 'harin' && q.comp) ? 1.5 : n.hold) : 2;
      cand(p.x, p.y, 170, `[F] ${n.name}${n.id === 'do1' ? ' — 접근 코드 입력' : ''} (유지)`, () => startChannel(hold, `${n.name}…`, act), true);
    }
  }
  // 해저 기지
  for (const o of S.deep.outs) if (Math.abs(o.x - P.x) < 400 && Math.abs(o.y - P.y) < 400) cand(o.x, o.y, 260, `[F] ${diveOutName(o)} 정박 · 관리`, () => { diveDockOut(o); openPanel('deep', { o: o.id }); });
}
function diveDockOut(o) {
  const V = G.dive; if (!V) return;
  if (o.m.press && V.mode === 'sub') V.hull = V.hullm;
  if (o.m.o2) { V.o2 = V.o2m; V.pw = V.pwm; }
  if (o.m.press || o.m.o2) notify(`${diveOutName(o)} 정박 — ${o.m.press && V.mode === 'sub' ? '선체 수리 · ' : ''}${o.m.o2 ? '산소 · 동력 보충' : ''}`, 'good');
}
function diveRelayScan(o) { for (const sid of DEEP_SITE_IDS) { const s = ATLAS.SITES[sid]; if (!S.deep.found[sid] && d2(s.x, s.y, o.x, o.y) < 80e3 * 80e3) { S.deep.found[sid] = 1; logEvent(`소나 중계기: ${s.name} 탐지`, 'good'); } } }
// ---------- 소나 ----------
function diveSonarPing() {
  const V = G.dive, P = S.player; if (!V) return;
  if (V.mode === 'sub') { if (V.pw < 6) return notify('동력이 부족하다.', 'warn'); V.pw -= 6; } else if (V.gear !== 'suit') return notify('기본 잠수 장비에는 소나가 없다.', 'warn');
  const R = (V.mode === 'sub' ? 100e3 : 8000) * (S.deep.sonarUp ? 1.5 : 1), hits = [];
  for (const sid of DEEP_SITE_IDS) { const s = ATLAS.SITES[sid], dd = Math.sqrt(d2(s.x, s.y, P.x, P.y)); if (dd < R) { hits.push({ x: s.x, y: s.y, name: s.name, d: dd, site: 1 }); if (!S.deep.found[sid]) { S.deep.found[sid] = 1; logEvent(`소나: ${s.name} 탐지 (수심 ${s.depth}m)`, 'good'); } } }
  deepNear(n => hits.push({ x: n.x, y: n.y, name: n.name, d: Math.sqrt(d2(n.x, n.y, P.x, P.y)) }));
  for (const o of S.deep.outs) hits.push({ x: o.x, y: o.y, name: diveOutName(o), d: Math.sqrt(d2(o.x, o.y, P.x, P.y)), out: 1 });
  G.diveSonar = { t: 10, hits, r: 0 };
  notify(`소나 핑 — ${hits.length}개 반응 (반경 ${Math.round(R / 1000)}k)`, 'info'); SFX.play('zap');
}
// ---------- 갱신 ----------
function diveSpeedMul() {
  const V = G.dive; if (!V) return 1;
  const g = DIVE_GEAR[V.gear]; if (!g.sub) return g.spd;
  if (V.pw <= 0) return 220 / Math.max(1, G.ps.speed);
  return g.spd / Math.max(1, G.ps.speed);
}
// 충돌(collide)에서 호출: 잠수 중에는 육지로 못 올라가고, 장비 내압 한계(1.35배)보다 깊이 내려갈 수 없다
function diveCollide(o) {
  const V = G.dive; if (!V) return;
  const land = !waterAt(o.x, o.y), d = land ? 0 : ATLAS.depth(o.x, o.y), lim = diveRating(V) * 1.35;
  if (land || d > lim) {
    if (V.wx !== undefined) { const okA = !waterAt(o.x, V.wy) || ATLAS.depth(o.x, V.wy) > lim, okB = !waterAt(V.wx, o.y) || ATLAS.depth(V.wx, o.y) > lim; if (!okA) o.y = V.wy; else if (!okB) o.x = V.wx; else { o.x = V.wx; o.y = V.wy; } }
    if (!land) notifyOnce('divelim', `내압 한계 — ${DIVE_GEAR[V.gear].name}로는 더 깊이 내려갈 수 없다 (${Math.round(d)}m)`, 'warn');
  } else { V.wx = o.x; V.wy = o.y; }
}
function diveTick(dt) {
  const V = G.dive, P = S.player, D = S.deep; if (!V) return;
  if (P._down > 0) { G.dive = null; D.dive = null; P.swim = false; if (V.mode === 'sub') D.hull = 0; notify('잠수 중 쓰러졌다 — 화물을 모두 잃었다.', 'warn'); return; }
  V.t += dt;
  const d = waterAt(P.x, P.y) ? ATLAS.depth(P.x, P.y) : 0, z = ATLAS.zoneOf(d); V.d = d; V.z = z;
  if (d > D.maxD) D.maxD = Math.round(d);
  // 산소 · 동력
  V.o2 = Math.max(0, V.o2 - dt * (V.mode === 'sub' ? 0.5 : 1));
  if (V.mode === 'sub') V.pw = Math.max(0, V.pw - dt * ((P._moving ? 0.18 : 0.05) + (d > 150 ? 0.06 : 0)));
  if (V.o2 <= 0) { V._o2T = (V._o2T || 0) - dt; if (V._o2T <= 0) { V._o2T = 1; hurtPlayer(9, 'hazard'); notifyOnce('o2', '산소 고갈! [K] 비상 귀환', 'warn'); } }
  else if (V.o2 < V.o2m * 0.2) notifyOnce('o2l', `산소 ${Math.ceil(V.o2)}초 남음`, 'warn');
  // 내압
  const rt = diveRating(V);
  if (d > rt) {
    const over = d / rt - 1;
    if (V.mode === 'sub') { V.hull = Math.max(0, V.hull - dt * (8 + over * 60)); notifyOnce('press', `내압 초과 — 선체 손상 (${Math.round(d)}m / ${rt}m)`, 'warn'); if (V.hull <= 0) { notify('선체 붕괴 직전 — 비상 귀환 장치 작동!', 'warn'); D.hull = 0; V.cargo = []; diveEnd('emergency', V.from); return; } }
    else { V._prT = (V._prT || 0) - dt; if (V._prT <= 0) { V._prT = 0.8; hurtPlayer(4 + over * 30, 'hazard'); notifyOnce('press', `수압 — 장비 한계를 넘었다 (${Math.round(d)}m / ${rt}m)`, 'warn'); } }
  }
  // 소나 중계기: 근처 회수 지점 상시 표시 · 해저 지점 자동 탐지
  for (const o of D.outs) if (o.m.sonar && d2(o.x, o.y, P.x, P.y) < 12000 * 12000) { V.relay = o; break; }
  if (G.diveSonar) { G.diveSonar.t -= dt; G.diveSonar.r += dt * 3000; if (G.diveSonar.t <= 0) G.diveSonar = null; }
  // 심해 생물 (군락 비행 개체를 해저 위협으로 재사용) — 심해 이하에서만
  V.evT -= dt;
  if (V.evT <= 0) {
    V.evT = 16 + Math.random() * 14;
    const th = z.id === 'deep' ? 34 : z.id === 'abyssal' ? 52 : z.id === 'trench' ? 70 : z.id === 'shelf' ? 22 : 0;
    if (th && Math.random() < (z.id === 'shelf' ? 0.35 : 0.6)) { const n = z.id === 'shelf' ? 1 : 1 + (Math.random() < 0.5 ? 1 : 0); for (let k = 0; k < n; k++) { const a = Math.random() * TAU; spawnEnemy('flyer', P.x + Math.cos(a) * 700, P.y + Math.sin(a) * 700, th); } notifyOnce('deepmob', '심해 생물 접근!', 'warn'); }
    if (z.id === 'trench' && !S.deep.gear.shield) { hurtPlayer(6, 'hazard'); notifyOnce('reso', '공명 이상 — 차폐 장비가 없다', 'warn'); }
  }
  if (Math.random() < dt * 3) addFx('smoke', P.x + rand(-10, 10), P.y - 12, 6, 'rgba(200,235,255,0.45)');
}
// ---------- 그리기 ----------
function diveDraw(c, v) {
  if (!S.deep) return;
  const P = S.player, V = G.dive, on = !!V;
  // 해저 기지 (수면 위에서도 부표는 보인다)
  for (const o of S.deep.outs) {
    if (o.x < v.x0 - 300 || o.x > v.x1 + 300 || o.y < v.y0 - 300 || o.y > v.y1 + 300) continue;
    if (!on) { if (o.m.buoy) { c.fillStyle = '#ff6a3a'; c.beginPath(); c.arc(o.x, o.y, 14, 0, TAU); c.fill(); c.strokeStyle = '#111'; c.lineWidth = 2; c.stroke(); } continue; }
    c.fillStyle = '#2a3a48'; c.strokeStyle = '#9fe6ff'; c.lineWidth = 3; c.beginPath(); c.arc(o.x, o.y, 80, 0, TAU); c.fill(); c.stroke();
    const mods = Object.keys(o.m); mods.forEach((k, q) => { const a = q / mods.length * TAU - Math.PI / 2; c.fillStyle = k === 'press' ? '#4a6a80' : '#3a5060'; c.beginPath(); c.arc(o.x + Math.cos(a) * 120, o.y + Math.sin(a) * 120, 34, 0, TAU); c.fill(); c.stroke(); c.fillStyle = '#cfefff'; c.font = '11px "Noto Sans KR",sans-serif'; c.textAlign = 'center'; c.fillText(DEEP_MOD[k].name, o.x + Math.cos(a) * 120, o.y + Math.sin(a) * 120 + 4); });
    if ((G.t * 2 | 0) % 2) { c.globalCompositeOperation = 'lighter'; glow(c, o.x, o.y, 40, 'rgba(127,224,255,0.5)'); c.globalCompositeOperation = 'source-over'; }
  }
  if (!on) return;
  // 해저 지점 구조물
  for (const sid of DEEP_SITE_IDS) {
    const s = ATLAS.SITES[sid]; if (s.x < v.x0 - 1500 || s.x > v.x1 + 1500 || s.y < v.y0 - 1500 || s.y > v.y1 + 1500) continue;
    diveDrawSite(c, sid, s);
    for (const n of DEEP_SITE_NODES[sid]) { const p = deepSiteNode(sid, n), done = (n.rec ? S.deep.rec[n.rec] : true) && (!n.loot || S.deep.taken[n.id]); if (done) continue; c.globalCompositeOperation = 'lighter'; glow(c, p.x, p.y, 34 + Math.sin(G.t * 4) * 6, n.rec ? 'rgba(127,224,255,0.6)' : 'rgba(255,211,106,0.55)'); c.globalCompositeOperation = 'source-over'; }
  }
  // 회수 지점
  deepNear(n => { if (n.x < v.x0 - 60 || n.x > v.x1 + 60 || n.y < v.y0 - 60 || n.y > v.y1 + 60) return; c.fillStyle = '#5a4a38'; c.fillRect(n.x - 18, n.y - 10, 36, 20); c.strokeStyle = '#111'; c.lineWidth = 2; c.strokeRect(n.x - 18, n.y - 10, 36, 20); c.globalCompositeOperation = 'lighter'; glow(c, n.x, n.y, 30, `rgba(255,200,90,${0.2 + Math.sin(G.t * 3) * 0.1})`); c.globalCompositeOperation = 'source-over'; });
}
function diveDrawSub(c) {
  const V = G.dive, P = S.player;
  {
    const a = P._lastDir ?? 0; c.save(); c.translate(P.x, P.y); c.rotate(a);
    c.fillStyle = V.gear === 'abyss' ? '#c8a040' : '#d8c060'; c.strokeStyle = '#111'; c.lineWidth = 3;
    c.beginPath(); c.ellipse(0, 0, 58, 26, 0, 0, TAU); c.fill(); c.stroke();
    c.fillStyle = '#7fd8ff'; c.beginPath(); c.arc(30, 0, 12, 0, TAU); c.fill(); c.stroke();
    c.fillStyle = '#555'; c.fillRect(-70, -8, 14, 16); c.restore();
  }
}
function diveDrawSite(c, sid, s) {
  c.save(); c.lineWidth = 3; c.strokeStyle = 'rgba(160,200,220,0.6)'; c.fillStyle = 'rgba(40,60,70,0.85)';
  if (sid === 'sunkcity') { for (let k = 0; k < 14; k++) { const x = s.x + ((k * 397) % 1800) - 900, y = s.y + ((k * 613) % 1400) - 700, w = 120 + (k * 53) % 160, h = 90 + (k * 71) % 140; c.fillRect(x, y, w, h); c.strokeRect(x, y, w, h); } c.strokeStyle = 'rgba(80,90,90,0.8)'; c.lineWidth = 6; c.beginPath(); c.moveTo(s.x - 700, s.y + 420); c.lineTo(s.x - 2600, s.y + 1800); c.stroke(); }
  else if (sid === 'deepobs') { c.beginPath(); c.arc(s.x, s.y, 260, Math.PI, 0); c.closePath(); c.fill(); c.stroke(); if ((G.t * 1.5 | 0) % 2) { c.globalCompositeOperation = 'lighter'; glow(c, s.x, s.y - 120, 46, 'rgba(255,240,180,0.7)'); c.globalCompositeOperation = 'source-over'; } }
  else if (sid === 'convoy') { for (let k = -1; k <= 1; k++) { c.save(); c.translate(s.x + k * 520, s.y + k * 80); c.rotate(0.3 * k); c.beginPath(); c.ellipse(0, 0, 220, 60, 0, 0, TAU); c.fill(); c.stroke(); c.restore(); } }
  else if (sid === 'vents') { for (let k = 0; k < 5; k++) { const x = s.x + (k - 2) * 160, y = s.y + ((k * 97) % 120) - 60; c.beginPath(); c.moveTo(x - 50, y + 40); c.lineTo(x, y - 60); c.lineTo(x + 50, y + 40); c.closePath(); c.fill(); c.stroke(); if (Math.random() < 0.3) addFx('smoke', x, y - 60, 14, 'rgba(255,160,90,0.4)'); } }
  else if (sid === 'blacktrench') { c.fillStyle = 'rgba(20,20,26,0.95)'; c.fillRect(s.x - 900, s.y - 160, 1800, 320); c.strokeRect(s.x - 900, s.y - 160, 1800, 320); c.strokeStyle = 'rgba(194,122,255,0.75)'; for (const dx of [-110, 0, 110]) { c.beginPath(); c.arc(s.x + dx, s.y, 70, 0, TAU); c.stroke(); } }
  c.fillStyle = '#cfefff'; c.font = 'bold 15px "Noto Sans KR",sans-serif'; c.textAlign = 'center'; c.fillText(`${s.name} · ${s.depth}m`, s.x, s.y - 300);
  c.restore();
}
// 화면 효과: 수심에 따른 어둠 · 조명 · 계기판 · 소나 표시
function diveDrawScreen(c) {
  const V = G.dive; if (!V) return;
  const P = S.player, d = V.d || 0, light = DIVE_GEAR[V.gear].light, z = G.cam.z;
  const sx = VW / 2 + (P.x - G.cam.x) * z, sy = VH / 2 + (P.y - G.cam.y) * z;
  const dark = Math.min(0.94, 0.25 + Math.log10(1 + d) * 0.24), rad = Math.max(110, clamp(650 - Math.log10(1 + d) * 130, 160, 650) + light * 45 - (V.mode === 'sub' && V.pw <= 0 ? 120 : 0)) * z;
  const g = c.createRadialGradient(sx, sy, rad * 0.25, sx, sy, rad);
  g.addColorStop(0, 'rgba(0,30,50,0.12)'); g.addColorStop(1, `rgba(0,8,20,${dark})`);
  c.fillStyle = g; c.fillRect(0, 0, VW, VH);
  // 소나 파동 · 반응
  const SN = G.diveSonar;
  if (SN) {
    c.strokeStyle = `rgba(127,255,176,${Math.min(0.5, SN.t / 10)})`; c.lineWidth = 2; c.beginPath(); c.arc(sx, sy, Math.min(SN.r * z, Math.max(VW, VH)), 0, TAU); c.stroke();
    c.font = '12px "Noto Sans KR",sans-serif'; c.textAlign = 'center';
    for (const h of SN.hits) {
      const hx = VW / 2 + (h.x - G.cam.x) * z, hy = VH / 2 + (h.y - G.cam.y) * z;
      if (hx > 20 && hx < VW - 20 && hy > 20 && hy < VH - 20) { c.fillStyle = h.site ? '#7fe0ff' : h.out ? '#ff9a4a' : '#ffd36a'; c.beginPath(); c.arc(hx, hy, 6, 0, TAU); c.fill(); c.fillText(h.name, hx, hy - 10); }
      else { const a = Math.atan2(hy - sy, hx - sx), ex = clamp(sx + Math.cos(a) * 1e4, 30, VW - 30), ey = clamp(sy + Math.sin(a) * 1e4, 60, VH - 30); c.fillStyle = h.site ? '#7fe0ff' : '#ffd36a'; c.save(); c.translate(ex, ey); c.rotate(a); c.beginPath(); c.moveTo(12, 0); c.lineTo(-6, -7); c.lineTo(-6, 7); c.fill(); c.restore(); if (h.site || h.out) c.fillText(`${h.name} ${Math.round(h.d / 1000)}k`, ex, ey - 12); }
    }
  }
  // 계기판
  const g0 = DIVE_GEAR[V.gear], x0 = VW - 266, y0 = VH - 150;
  c.fillStyle = 'rgba(0,14,24,0.78)'; c.fillRect(x0, y0, 250, 134); c.strokeStyle = '#3a6a80'; c.lineWidth = 1; c.strokeRect(x0, y0, 250, 134);
  c.fillStyle = '#cfefff'; c.font = 'bold 13px "Noto Sans KR",sans-serif'; c.textAlign = 'left';
  c.fillText(`${g0.name} · 수심 ${Math.round(d)}m (${V.z ? V.z.name : ''})`, x0 + 10, y0 + 20);
  const bar = (k, lbl, v, m, col) => { const y = y0 + 32 + k * 18; c.fillStyle = '#9fb8c8'; c.font = '12px "Noto Sans KR",sans-serif'; c.fillText(lbl, x0 + 10, y + 10); c.fillStyle = '#1a2a34'; c.fillRect(x0 + 60, y, 170, 11); c.fillStyle = col; c.fillRect(x0 + 60, y, 170 * clamp(v / Math.max(1, m), 0, 1), 11); };
  const rt = diveRating(V);
  bar(0, '산소', V.o2, V.o2m, V.o2 < V.o2m * 0.2 ? '#ff5a4a' : '#7fe0ff');
  if (V.mode === 'sub') { bar(1, '동력', V.pw, V.pwm, '#ffd36a'); bar(2, '선체', V.hull, V.hullm, '#9be15d'); }
  bar(3, '내압', Math.min(d, rt), rt > 1e8 ? Math.max(d, 1) * 1.2 : rt, d > rt ? '#ff5a4a' : '#b8c4cc');
  c.fillStyle = '#9fb8c8'; c.font = '12px "Noto Sans KR",sans-serif';
  c.fillText(`화물 ${V.cargo.length}/${g0.cargo} · [L] 소나 · [K] 비상 귀환${V.mode === 'sub' ? ' · [N] 기지' : ''}`, x0 + 10, y0 + 124);
}
function deepDrawOnMap(g, sc, tier, big, R) {
  if (!S.deep) return;
  const D = S.deep;
  if (D.trenchMap) { g.strokeStyle = 'rgba(194,122,255,0.8)'; g.lineWidth = 1.5; g.setLineDash([4, 3]); for (const t of [[600e3, 950e3, 120e3, 22e3, 0.15], [610e3, 600e3, 26e3, 90e3, 0.1]]) { g.beginPath(); g.ellipse(t[0] * sc, t[1] * sc, t[2] * sc, t[3] * sc, t[4], 0, TAU); g.stroke(); } g.setLineDash([]); if (big) { g.fillStyle = 'rgba(214,170,255,0.9)'; g.font = '11px "Noto Sans KR",sans-serif'; g.textAlign = 'center'; g.fillText('검은 해구', 600e3 * sc, 950e3 * sc - 26e3 * sc - 4); } }
  for (const sid of DEEP_SITE_IDS) { if (!D.found[sid]) continue; const s = ATLAS.SITES[sid]; g.strokeStyle = '#7fe0ff'; g.lineWidth = 1.5; g.beginPath(); g.arc(s.x * sc, s.y * sc, 4 * R, 0, TAU); g.stroke(); if (big && tier <= 2) { g.fillStyle = '#bfefff'; g.font = '11px "Noto Sans KR",sans-serif'; g.textAlign = 'center'; g.fillText(`${s.name} ${s.depth}m`, s.x * sc, s.y * sc - 6 * R); } }
  for (const o of D.outs) if (o.m.buoy) { g.fillStyle = '#ff6a3a'; g.beginPath(); g.arc(o.x * sc, o.y * sc, 3 * R, 0, TAU); g.fill(); }
  if (G.dive) { const P = S.player; g.strokeStyle = '#ffd36a'; g.beginPath(); g.arc(P.x * sc, P.y * sc, 5 * R, 0, TAU); g.stroke(); }
}
function deepUpdate(dt) { diveTick(dt); }
