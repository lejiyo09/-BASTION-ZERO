'use strict';
// ============================================================
// 튜토리얼 안내 — 단계별 코치 카드(무엇을 · 어떻게(키) · 왜) + 상황별 1회 도움말.
// 목표 문구(mainGoal)는 그대로 두고, 그 단계에서 실제로 누를 키와 이유를 친절하게 보여 준다.
// 설정에서 끌 수 있다 (SETTINGS.tutor === false).
// ============================================================
const TUTOR = {
  power:     { t: '요새에 동력을 넣자', k: [['WASD', '이동'], ['F 길게', '요새 왼쪽 해치 앞에서 눌러 복구']], why: '요새가 깨어나야 포탑과 지휘 기능을 쓸 수 있다. 하늘색 점선이 갈 곳을 알려 준다.' },
  arm:       { t: '무장 시스템 가동', k: [['F', '요새 가까이에서 「요새 관리」 열기'], ['클릭', '「무장 가동」 버튼']], why: '요새에 달린 기관포 2문이 자동으로 적을 쏜다.' },
  clear:     { t: '첫 전투 — 산탄총 쓰는 법', k: [['마우스', '조준'], ['좌클릭', '사격 (누르고 있으면 연사)'], ['Shift', '재장전'], ['Space', '대시로 피하기']], why: '산탄총은 가까울수록 강하다. 적을 요새 포탑 쪽으로 끌고 오면 훨씬 쉽다.' },
  scanner:   { t: '스캐너 부품 회수', k: [['점선 · 화살표', '따라가기'], ['F 길게', '부품 위에서 회수']], why: '화면 밖 목표는 가장자리의 하늘색 화살표가 방향과 거리를 알려 준다.' },
  signal:    { t: '구조 신호 추적', k: [['M', '지도에서 위치 확인'], ['F', '생존자 구조']], why: '해린은 기지 건설을 도와줄 기술자다.' },
  outpost:   { t: '버려진 전초기지 조사', k: [['F 길게', '표시 지점에서 조사']], why: '이곳이 첫 기지가 된다.' },
  materials: { t: '건설 재료 모으기', k: [['F 길게', '자재 더미 3곳 회수']], why: '회수한 자재는 고철로 바뀌어 건설에 쓰인다.' },
  site:      { t: '기지 부지 확보', k: [['좌클릭', '사격'], ['Q', '충격파 — 몰려들면 한 번에']], why: '주변 적을 정리해야 기지 코어를 세울 수 있다.' },
  core:      { t: '기지 코어 세우기', k: [['F', '전초기지에서 거점 재건']], why: '거점 주변은 아군 영역이 되어 시설을 지을 수 있다.' },
  walls:     { t: '방벽과 게이트 짓기', k: [['Z', '방벽 선택'], ['좌클릭 드래그', '줄지어 설치 (자동 연결)'], ['U', '게이트 선택 — 아군만 지나간다'], ['우클릭 / X', '취소']], why: '적은 방벽을 돌아서 온다. 게이트를 하나 달아 두면 내가 드나들 수 있다.' },
  turrets:   { t: '포탑과 발전기', k: [['1', '기관포'], ['=', '발전기'], ['좌클릭', '설치']], why: '발전기 범위 안의 포탑은 동력을 받아 더 빨리 쏜다.' },
  prod:      { t: '생산 시설 하나', k: [['P', '생산 시설 고르기 (누를 때마다 종류 전환)'], ['좌클릭', '설치']], why: '정련소는 고철로 합금을 만든다. 합금은 연구와 제작의 기본 재료다.' },
  residents: { t: '주민 배치', k: [['C', '주민 화면'], ['클릭', '거주지를 전초기지로 변경']], why: '기지에 사는 주민이 정비·채집·연구를 맡는다.' },
  defense:   { t: '첫 방어전 준비', k: [['F', '거점 남쪽에서 방어전 시작 (준비되면)'], ['E / 우클릭', '지휘 비콘 — 포탑이 그 지점을 집중 공격']], why: '파도 사이에 정비 시간이 있다. 서두르지 말고 포탑을 더 세워도 된다.' },
  normal:    { t: '잠시 정비', k: [['Tab', '인벤토리 정리']], why: '해린이 기지를 정비하는 동안 주변을 둘러보자.' },
  ch1:       { t: '개척 시작 — 이렇게 성장한다', k: [['F', '건물에 들어가 수색 — 총 · 도면'], ['Tab', '도면 등록 (본진·연구소 근처)'], ['T', '연구 — 도면 해석 · 기술'], ['M', '지도 · 중계 장치 위치']], why: '총과 포탑 도면은 주로 건물 안 무기 거치대·금고·사물함에서 나온다. 도면은 연구소에서 해석해야 지을 수 있다.' },
};
// 상황별 1회 도움말
const TIPS = {
  item:   { t: '장비를 주웠다', s: '[Tab] 인벤토리에서 더블클릭으로 장착. Ctrl+클릭으로 여러 개를 골라 한꺼번에 보관함으로 옮길 수 있다.' },
  bp:     { t: '도면을 찾았다!', s: '본진(요새 근처)이나 연구소 옆에서 [Tab] → 도면 선택 → 「등록」. 시설 도면은 그다음 [T] 연구 화면의 「도면 해석」을 마치면 건설할 수 있다.' },
  bldg:   { t: '건물 수색', s: '문 앞에서 [F] 로 들어간다. 무기 거치대 · 금고 · 사물함 · 차량에서 총과 도면이 잘 나온다. 보안 구역은 보안 카드가 필요하다.' },
  ammo:   { t: '탄약이 떨어졌다', s: '[Shift] 재장전. 탄약은 적·상자에서 줍거나 요새에서 고철로 보급, 탄약 공장으로 생산한다. 다른 총으로 바꾸려면 휠.' },
  hp:     { t: '체력이 낮다', s: '[`] 키로 회복품 사용. [Space] 대시로 빠져나오고, 요새 근처에 정박하면 회복된다.' },
  lab:    { t: '연구소가 생겼다', s: '[T] 연구 화면에서 기술을 연구한다. 연구원 주민을 두면 빨라지고, 연구소마다 전공 분야를 정할 수 있다.' },
  nolab:  { t: '합금이 모였다', s: '[P] 로 연구소를 골라 지어 보자. 연구가 유일한 영구 성장 수단이다 (무기 숙련 · 포탑 등급 · 도면 해석).' },
  escort: { t: '구조한 주민이 따라온다', s: '요새나 거점(빈 숙소가 있는 곳) 가까이 데려가면 그 기지에 정착한다. 따라오는 동안 경비병은 함께 사격하고, 다른 직업도 호신용으로 쏘며, 의무병은 지휘관을 치료한다. 정착한 뒤에도 [C] 주민 화면에서 다른 기지로 옮기거나 「인솔」로 다시 데려갈 수 있다.' },
  build:  { t: '건설 목록', s: '아래 건설 바의 숫자키로 시설을 고른다. 연구한 도면이 늘수록 목록이 늘어난다.' },
};
function tutorOn() { return !(typeof SETTINGS !== 'undefined' && SETTINGS.tutor === false); }
function tutorKey() {
  const st = S.story; if (!st) return null;
  if (st.ch === 0) return TUTOR[st.step] ? st.step : null;
  if (st.ch === 1 && !(S.tips && S.tips.ch1)) return 'ch1';
  return null;
}
function tipShow(k) {
  S.tips = S.tips || {}; if (S.tips[k] || !tutorOn()) return;
  S.tips[k] = 1; G.tipQ = G.tipQ || []; G.tipQ.push({ k, t: 14 });
}
let tutorT = 0;
function updateTutor(dt) {
  if (!S || G.title) return;
  tutorT -= dt; if (tutorT > 0) return; tutorT = 0.4;
  const el = $('tutor'); if (!el) return;
  if (!tutorOn() || G.dg) { el.classList.remove('show'); return; }
  // 상황 감지 (1회)
  const P = S.player, I = S.inv;
  if (I) {
    const n = I.bag.length; if (G._bagN !== undefined && n > G._bagN && I.bag.some(it => it.k === 'wpn' || it.k === 'arm')) tipShow('item'); G._bagN = n;
    if (I.bag.some(it => it.k === 'bp')) tipShow('bp');
    const hg = handGun(); if (hg && (hg.mag || 0) === 0 && (isFA(hg) ? faAmmoHave(hg) : I.ammo[GUN[hg.b].ammo] || 0) < 6) tipShow('ammo');
  }
  if (P.hp < G.ps.maxhp * 0.35 && !P._down) tipShow('hp');
  if (S.story.ch >= 1 && G.bldgs && !G.ib) { for (const b of G.bldgs) if (d2(b.door.x, b.door.y, P.x, P.y) < 260 * 260) { tipShow('bldg'); break; } }
  const hasLab = S.structs.some(s => s.type === 'lab' && !s.wreck);
  if (hasLab) tipShow('lab'); else if (S.unlocks.lab && (S.res.alloy || 0) >= 4) tipShow('nolab');
  // 표시: 단계 카드 + 도움말
  const key = tutorKey(), T = key && TUTOR[key], tip = G.tipQ && G.tipQ[0];
  if (tip) { tip.t -= 0.4; if (tip.t <= 0) G.tipQ.shift(); }
  const hide = S.tutorMin && S.tutorMin === key;
  let h = '';
  if (T && !hide) h += `<div class="tc"><div class="th"><b>${T.t}</b><button data-tut="min" title="접기">–</button></div><div class="tk">${T.k.map(([a, b]) => `<span><kbd>${a}</kbd>${b}</span>`).join('')}</div><p>${T.why}</p>${key === 'ch1' ? '<button class="tbtn" data-tut="ok">알겠다</button>' : ''}</div>`;
  else if (T && hide) h += `<div class="tc mini"><button data-tut="max">? ${T.t}</button></div>`;
  if (tip) { const X = TIPS[tip.k]; h += `<div class="tc tip"><div class="th"><b>💡 ${X.t}</b><button data-tut="tip" title="닫기">×</button></div><p>${X.s}</p></div>`; }
  el.classList.toggle('show', !!h);
  if (el._h !== h) {
    el.innerHTML = h; el._h = h;
    el.querySelectorAll('[data-tut]').forEach(b => b.onclick = () => {
      const a = b.dataset.tut;
      if (a === 'min') S.tutorMin = key; else if (a === 'max') S.tutorMin = null;
      else if (a === 'ok') { S.tips = S.tips || {}; S.tips.ch1 = 1; }
      else if (a === 'tip' && G.tipQ) G.tipQ.shift();
      tutorT = 0; updateTutor(0);
    });
  }
}
