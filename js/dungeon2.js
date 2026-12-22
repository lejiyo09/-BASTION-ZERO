'use strict';
// ============================================================
// 던전 콘셉트 재구성 — 던전마다 방 이름 · 내부 구조물 · 함정 · 목표 · 몬스터 · 고유 수문장 패턴이 다르다.
//  방 0: 입구(허브) · 방 1, 2: 콘셉트 구역(함정 + 목표) · 방 3: 수문장 구역
//  목표: kill(전멸) · switch(장치 조작 — 조작하는 동안 적이 계속 몰려온다) · survive(버티기)
//  수문장: 기본 개체를 거대화하고, 체력 구간마다 단계가 바뀌며 패턴이 늘어난다. 모든 공격은 예고된다.
//  돌진 공격이 기둥 · 기계에 부딪히면 수문장이 기절하고 받는 피해가 늘어난다 (유인 공략).
// ============================================================
const DG_THEME = {
  lab: {
    rooms: [
      { name: '실험실 입구', props: 'labhub', note: ['출입 기록', '"지하 3층 출입 권한: 연구원 이상. 실험체 X-9 격리 단계 4. 환기 장치 점검 요망."'] },
      { name: '격리실', desc: '깨진 격리 포드에서 독성 가스가 새어 나온다', props: 'pods', trap: { k: 'vent', fx: 'poison', every: 4.5 },
        waves: [['swarm', 'spitter'], ['swarm', 'spitter', 'burrower']], note: ['격리실 관찰 일지', '"X-9 는 포드 유리를 두드리지 않는다. 기다린다. 우리가 지칠 때까지."'] },
      { name: '서버실', desc: '보안 레이저가 서버 사이를 훑는다 — 틈으로 피하라', props: 'servers', trap: { k: 'sweep', every: 7 },
        obj: { k: 'switch', n: 2, label: '서버 단말 해킹', t: 2.2, done: '보안 구역 잠금 해제' },
        waves: [['flyer', 'disruptor', 'swarm']], note: ['서버 로그', '"ORPHEUS 원격 접속 — 격리 단계 하향 조정. 승인자: 없음."'] },
      { name: '보안 구역', props: 'security' },
    ],
    boss: { name: '실험체 X-9', base: 'spitter', scale: 3.1, hpM: 0.9, col: '#7fe0ff', glob: '#9be15d',
      phases: [{ at: 1, pats: ['volley', 'leap'] },
               { at: 0.62, pats: ['volley', 'blink', 'pools'], txt: '격리 해제 — X-9 가 포드 사이를 순간이동한다', pool: 'poison' },
               { at: 0.3, pats: ['rain', 'summon', 'blink', 'volley'], txt: '폭주 — 산성비와 증식체', adds: ['swarm', 'spitter'] }] },
  },
  vault: {
    rooms: [
      { name: '하역 터널', props: 'vaulthub', note: ['저장고 안내판', '"종자 저장고 — 영하 18도 유지. 냉각 장치 고장 시 관리 로봇이 자동 대응합니다."'] },
      { name: '냉각 터널', desc: '얼어붙은 바닥은 미끄럽고, 냉각관이 터지며 서리가 뿜어진다', props: 'ice', trap: { k: 'vent', fx: 'frost', every: 4 }, slow: 'ice',
        waves: [['swarm', 'brute'], ['swarm', 'spitter', 'brute']], note: ['정비 기록', '"냉각관 압력 이상. 관리 로봇이 정비 인원을 침입자로 인식하기 시작했다."'] },
      { name: '종자 보관실', desc: '보존 장치가 재가동될 때까지 버텨라', props: 'shelves', trap: { k: 'vent', fx: 'frost', every: 5 },
        obj: { k: 'survive', t: 32, label: '보존 장치 재가동', done: '보존 장치 재가동 — 냉각 핵으로 가는 문이 열렸다' },
        waves: [['swarm', 'spitter', 'brute']], note: ['씨앗 상자 꼬리표', '"밀 · 보리 · 감자 · 사과. 언젠가 누군가 다시 심을 것."'] },
      { name: '냉각 핵', props: 'cryo' },
    ],
    boss: { name: '서리 관리자', base: 'shieldbug', scale: 2.6, hpM: 1, col: '#c8f0ff', glob: '#c8f0ff', elem: 'frost',
      phases: [{ at: 1, pats: ['charge', 'slam'] },
               { at: 0.6, pats: ['charge', 'freeze', 'cross'], txt: '냉각 출력 상승 — 얼음 파편이 사방으로 뻗는다' },
               { at: 0.3, pats: ['rain', 'pulse', 'charge', 'freeze'], txt: '눈보라 — 관리자가 저장고 전체를 얼린다' }] },
  },
  hive: {
    rooms: [
      { name: '균사 입구', props: 'roothub', note: ['조사대 표식', '"여기서부터 뿌리가 움직인다. 포자 주머니를 건드리지 말 것."'] },
      { name: '뿌리 통로', desc: '포자 주머니가 다가가면 터진다', props: 'roots', trap: { k: 'spore' },
        waves: [['swarm', 'burrower'], ['swarm', 'bloater', 'burrower']], note: ['녹음기 1', '"뿌리가 숨을 쉰다. 들이쉬고… 내쉬고… 우리 박자에 맞춰서."'] },
      { name: '알 무덤', desc: '알 주머니를 모두 태워 번식을 끊어라', props: 'eggs', trap: { k: 'spore' },
        obj: { k: 'switch', n: 3, label: '알 주머니 소각', t: 1.6, done: '번식이 끊겼다 — 여왕의 방이 열렸다' },
        waves: [['swarm', 'bloater', 'spitter']], note: ['녹음기 2', '"알이 너무 많다. 여왕은 숲 전체를 새로 낳으려는 거다."'] },
      { name: '여왕의 방', props: 'hivecore' },
    ],
    boss: { name: '군락 여왕', base: 'bloater', scale: 3.3, hpM: 1.05, col: '#9be15d', glob: '#b4ff6a',
      phases: [{ at: 1, pats: ['summon', 'volley'], adds: ['swarm', 'swarm', 'bloater'] },
               { at: 0.6, pats: ['pools', 'leap', 'summon'], txt: '여왕이 땅을 박차고 뛰어오른다 — 착지 지점을 피하라', pool: 'poison', adds: ['burrower', 'swarm'] },
               { at: 0.3, pats: ['rain', 'summon', 'leap', 'pools'], txt: '포자 폭풍 — 여왕이 마지막 알을 깨운다', pool: 'poison', adds: ['bloater', 'spitter', 'swarm'] }] },
  },
  forge: {
    rooms: [
      { name: '하역장', props: 'forgehub', note: ['작업 지시서', '"제7 용광로 재가동 금지. 파수꾼 시스템이 아직 살아 있음."'] },
      { name: '생산 라인', desc: '컨베이어가 모든 것을 밀어낸다 — 흐름을 이용하라', props: 'factory', trap: { k: 'conveyor' },
        waves: [['swarm', 'brute'], ['swarm', 'flyer', 'brute']], note: ['생산 기록', '"장갑판 4,812장 출하. 바스티온 계획 — 1호기 완성 임박."'] },
      { name: '밀폐 기계실', desc: '프레스가 예고된 자리에 내려찍는다', props: 'press', trap: { k: 'press', every: 3.2 },
        waves: [['sapper', 'brute', 'swarm'], ['brute', 'swarm', 'sapper', 'flyer']], note: ['기계실 경고문', '"프레스 안전 장치 해제됨. 손을 넣지 마시오. 몸도."'] },
      { name: '지하 전력실', props: 'powerroom' },
    ],
    boss: { name: '용광로 파수꾼', base: 'brute', scale: 2.3, hpM: 1.1, col: '#ff9a4a', glob: '#ffb36a', elem: 'fire',
      phases: [{ at: 1, pats: ['charge', 'slam'] },
               { at: 0.6, pats: ['charge', 'pools', 'cross'], txt: '용광로 점화 — 쇳물이 바닥으로 흐른다', pool: 'fire' },
               { at: 0.3, pats: ['rain', 'pulse', 'charge', 'pools'], txt: '과열 — 파수꾼이 폭주한다', pool: 'fire' }] },
  },
  armory: {
    rooms: [
      { name: '검문소', props: 'checkpoint', note: ['검문 일지', '"마지막 반출 — 전량. 경비 포탑은 끄지 못했다. 열쇠가 사라졌다."'] },
      { name: '탄약고', desc: '흩어진 탄약 상자가 유폭한다 — 엄폐물이자 함정', props: 'crates', trap: { k: 'vent', fx: 'fire', every: 3.8 },
        waves: [['swarm', 'shieldbug'], ['shieldbug', 'artillery', 'swarm']], note: ['재고 목록', '"유탄 0. 소총 0. 표적 312. 표적에 이빨 자국 — 정상 아님."'] },
      { name: '사격장', desc: '경비 포탑이 살아 있다 — 보안 콘솔을 해킹해 꺼라', props: 'range', trap: { k: 'sentry' },
        obj: { k: 'switch', n: 2, label: '보안 콘솔 해킹', t: 2, done: '경비 포탑 정지 — 지휘실 문이 열렸다' },
        waves: [['swarm', 'shieldbug', 'brute']], note: ['사격 통제 기록', '"자동 표적 인식: 움직이는 모든 것."'] },
      { name: '지휘 벙커', props: 'bunker' },
    ],
    boss: { name: '무장 해체자', base: 'artillery', scale: 2.4, hpM: 1, col: '#ffd36a', glob: '#ffd36a', elem: 'fire',
      phases: [{ at: 1, pats: ['barrage', 'volley'] },
               { at: 0.6, pats: ['barrage', 'summon', 'cross'], txt: '증원 요청 — 방패병이 투입된다', adds: ['shieldbug', 'swarm'] },
               { at: 0.3, pats: ['rain', 'barrage', 'pulse', 'volley'], txt: '전탄 발사 — 벙커 전체가 포격받는다' }] },
  },
  reactor: {
    rooms: [
      { name: '냉각수 통로', props: 'reactorhub', note: ['통로 표지판', '"공명로 출력 0%. 증기 배출구 주의."'] },
      { name: '냉각 배관 구역', desc: '얕은 냉각수가 발을 붙잡고, 배관에서 증기가 터진다', props: 'coolant', trap: { k: 'vent', fx: 'steam', every: 3.6 }, slow: 'water',
        waves: [['swarm', 'sapper'], ['disruptor', 'flyer', 'swarm']], note: ['배관 점검표', '"냉각수에 공명 결정 성분 검출. 배관이 노래한다."'] },
      { name: '제어실', desc: '냉각 제어를 재가동하라 — 감시 광선을 피하며', props: 'control', trap: { k: 'sweep', every: 6.5 },
        obj: { k: 'switch', n: 3, label: '냉각 제어 재가동', t: 2, done: '노심 격벽 개방' },
        waves: [['disruptor', 'sapper', 'flyer']], note: ['제어실 화면', '"재가동 금지 — ORPHEUS 승인 필요. 승인 요청 중… 승인 요청 중…"'] },
      { name: '공명 노심', props: 'core' },
    ],
    boss: { name: '노심 감시체', base: 'disruptor', scale: 3, hpM: 0.95, col: '#c27aff', glob: '#d8a0ff', elem: 'shock',
      phases: [{ at: 1, pats: ['pulse', 'cross'] },
               { at: 0.6, pats: ['blink', 'cross', 'rain'], txt: '노심 공명 — 감시체가 순간이동한다' },
               { at: 0.3, pats: ['cross8', 'pulse', 'summon', 'blink'], txt: '임계 출력 — 광선이 여덟 방향으로', adds: ['sapper', 'disruptor'] }] },
  },
  mine: {
    rooms: [
      { name: '갱도 입구', props: 'minehub', note: ['광부 출입판', '"3번 갱도 폐쇄. 광차 제동 장치 고장."'] },
      { name: '광차 선로', desc: '제동이 풀린 광차가 선로를 질주한다 — 경고된 선로에서 벗어나라', props: 'rails', trap: { k: 'rush', every: 4.2, lanes: [-170, 0, 170], what: 'cart' },
        waves: [['swarm', 'burrower'], ['burrower', 'splitter', 'swarm']], note: ['광차 일지', '"결정 운반량 최고 기록. 반장은 더 깊이 파라고 했다."'] },
      { name: '결정 광맥', desc: '천장이 무너진다 — 지지대가 설치될 때까지 버텨라', props: 'crystals', trap: { k: 'cavein', every: 5 },
        obj: { k: 'survive', t: 30, label: '갱도 지지대 설치', done: '지지대 설치 완료 — 광맥 깊은 곳이 열렸다' },
        waves: [['brute', 'splitter', 'swarm']], note: ['마지막 쪽지', '"결정이 노래를 한다. 노래가 커진다. 무언가 그 노래를 먹고 자란다."'] },
      { name: '광맥 심부', props: 'cavern' },
    ],
    boss: { name: '광맥 포식자', base: 'brute', scale: 2.5, hpM: 1.05, col: '#9fe6ff', glob: '#9fe6ff', elem: 'frost',
      phases: [{ at: 1, pats: ['leap', 'slam'] },
               { at: 0.6, pats: ['charge', 'cavein', 'leap'], txt: '포식자가 광맥을 들이받는다 — 낙반 주의' },
               { at: 0.3, pats: ['cross', 'cavein', 'summon', 'charge'], txt: '결정 갑각 폭주 — 파편이 사방으로', adds: ['burrower', 'swarm'] }] },
  },
  undercity: {
    rooms: [
      { name: '승강장', props: 'platform', note: ['게시판', '"모든 시민은 지하 구역에 머무를 것." — "지하도 안정되지 않았다."'] },
      { name: '침수 선로', desc: '물에 잠긴 선로 — 유령 열차가 지나간다', props: 'flooded', trap: { k: 'rush', every: 5, lanes: [-150, 150], what: 'train' }, slow: 'water',
        waves: [['swarm', 'splitter'], ['spitter', 'splitter', 'swarm']], note: ['기관사 메모', '"전력이 끊겨도 열차가 달린다. 아무도 타고 있지 않은데."'] },
      { name: '하수 처리장', desc: '오수 웅덩이는 독이 있다 — 발 디딜 곳을 골라라', props: 'sludge', trap: { k: 'sludge' },
        waves: [['shieldbug', 'splitter', 'swarm'], ['spitter', 'shieldbug', 'splitter', 'swarm']], note: ['처리장 기록', '"오수에서 무언가 자란다. 처리 장치는 그것을 먹이로 키운다."'] },
      { name: '하수의 왕좌', props: 'sewer' },
    ],
    boss: { name: '하수의 군주', base: 'bloater', scale: 3.2, hpM: 1.05, col: '#a6e05a', glob: '#a6e05a',
      phases: [{ at: 1, pats: ['summon', 'pools'], pool: 'poison', adds: ['splitter', 'swarm'] },
               { at: 0.6, pats: ['rush', 'volley', 'summon'], txt: '유령 열차가 군주를 부른다 — 선로를 피하라', adds: ['splitter'] },
               { at: 0.3, pats: ['rain', 'leap', 'rush', 'pools'], txt: '범람 — 오수가 왕좌를 삼킨다', pool: 'poison' }] },
  },
};

// ---------- 방 구조물 ----------
// 각 방의 지역 좌표(가로 ±380, 세로 ±300). 가운데 통로(|y| < 110)는 비워 둔다.
const DG_PROPS = {
  labhub: [['r', -220, -230, 90, 40, 'console'], ['r', 200, -230, 90, 40, 'console'], ['c', -260, 210, 30, 'tank'], ['c', 260, 210, 30, 'tank']],
  pods: [[-250, -200], [-120, -210], [120, -210], [250, -200], [-250, 200], [-120, 210], [120, 210], [250, 200]].map(([x, y]) => ['c', x, y, 26, 'pod']),
  servers: [-270, -150, -30, 90, 210].flatMap(x => [['r', x, -210, 40, 150, 'rack'], ['r', x + 60, 210, 40, 150, 'rack']]),
  security: [['c', -250, -180, 36, 'pillar'], ['c', 250, -180, 36, 'pillar'], ['c', -250, 180, 36, 'pillar'], ['c', 250, 180, 36, 'pillar'], ['r', 0, -255, 120, 40, 'console']],
  vaulthub: [['r', -200, -220, 160, 34, 'shelf'], ['r', 200, 220, 160, 34, 'shelf'], ['c', 230, -200, 28, 'icep']],
  ice: [[-270, -170], [-140, -230], [40, -180], [200, -230], [290, -150], [-230, 190], [-60, 230], [120, 180], [270, 220]].map(([x, y]) => ['c', x, y, 28, 'icep']),
  shelves: [[-200, -170], [-200, -250], [200, -170], [200, -250], [-200, 170], [-200, 250], [200, 170], [200, 250]].map(([x, y]) => ['r', x, y, 190, 28, 'shelf']),
  cryo: [['c', -240, -170, 40, 'icep'], ['c', 240, -170, 40, 'icep'], ['c', -240, 170, 40, 'icep'], ['c', 240, 170, 40, 'icep']],
  roothub: [['c', -230, -200, 30, 'root'], ['c', 240, 210, 34, 'root'], ['c', 180, -230, 26, 'root']],
  roots: [[-280, -180], [-150, -240], [60, -200], [230, -240], [300, -150], [-260, 220], [-90, 190], [140, 240], [280, 180]].map(([x, y]) => ['c', x, y, 30, 'root']),
  eggs: [['c', -300, -230, 30, 'root'], ['c', 300, 230, 30, 'root'], ['c', -300, 230, 26, 'root'], ['c', 300, -230, 26, 'root']],
  hivecore: [['c', -250, -170, 38, 'root'], ['c', 250, -170, 38, 'root'], ['c', -250, 170, 38, 'root'], ['c', 250, 170, 38, 'root']],
  forgehub: [['r', -220, -220, 130, 70, 'machine'], ['r', 220, 220, 130, 70, 'machine'], ['r', 220, -230, 60, 60, 'crate']],
  factory: [['r', -230, -240, 140, 70, 'machine'], ['r', 0, -240, 140, 70, 'machine'], ['r', 230, -240, 140, 70, 'machine'], ['r', -230, 240, 140, 70, 'machine'], ['r', 0, 240, 140, 70, 'machine'], ['r', 230, 240, 140, 70, 'machine']],
  press: [['r', -320, -250, 70, 60, 'machine'], ['r', 320, -250, 70, 60, 'machine'], ['r', -320, 250, 70, 60, 'machine'], ['r', 320, 250, 70, 60, 'machine']],
  powerroom: [['c', -250, -170, 38, 'gen'], ['c', 250, -170, 38, 'gen'], ['c', -250, 170, 38, 'gen'], ['c', 250, 170, 38, 'gen']],
  checkpoint: [['r', -200, -200, 100, 40, 'barrier'], ['r', 200, 200, 100, 40, 'barrier'], ['r', 220, -220, 54, 54, 'crate']],
  crates: [[-260, -180], [-130, -230], [50, -170], [200, -230], [300, -160], [-250, 190], [-80, 230], [110, 180], [260, 230]].map(([x, y]) => ['r', x, y, 56, 56, 'crate']),
  range: [['c', -310, -230, 22, 'sentry'], ['c', 310, 230, 22, 'sentry'], ['c', 310, -230, 22, 'sentry'], ['r', -150, -200, 40, 40, 'dummy'], ['r', 0, -220, 40, 40, 'dummy'], ['r', 150, 200, 40, 40, 'dummy']],
  bunker: [['r', -230, -170, 90, 64, 'barrier'], ['r', 230, -170, 90, 64, 'barrier'], ['r', -230, 170, 90, 64, 'barrier'], ['r', 230, 170, 90, 64, 'barrier']],
  reactorhub: [['r', -200, -240, 220, 26, 'pipe'], ['r', 200, 240, 220, 26, 'pipe'], ['c', 250, -200, 30, 'tank']],
  coolant: [['r', -200, -255, 300, 28, 'pipe'], ['r', 200, -255, 300, 28, 'pipe'], ['r', -200, 255, 300, 28, 'pipe'], ['r', 200, 255, 300, 28, 'pipe'], ['c', -260, -170, 28, 'tank'], ['c', 260, 170, 28, 'tank']],
  control: [['r', -150, -240, 70, 40, 'console'], ['r', 150, 240, 70, 40, 'console'], ['c', -300, 200, 30, 'tank'], ['c', 300, -200, 30, 'tank']],
  core: [['c', -250, -170, 34, 'coil'], ['c', 250, -170, 34, 'coil'], ['c', -250, 170, 34, 'coil'], ['c', 250, 170, 34, 'coil']],
  minehub: [['c', -230, -200, 30, 'rock'], ['c', 230, 200, 34, 'rock'], ['r', 200, -230, 70, 50, 'cart']],
  rails: [['c', -300, -250, 26, 'crystal'], ['c', 300, 250, 26, 'crystal'], ['c', 300, -260, 22, 'rock'], ['c', -300, 260, 22, 'rock']],
  crystals: [[-270, -190], [-120, -240], [60, -180], [220, -230], [-230, 200], [-40, 240], [130, 190], [290, 220]].map(([x, y], i) => ['c', x, y, 24 + (i % 3) * 4, 'crystal']),
  cavern: [['c', -250, -170, 40, 'crystal'], ['c', 250, -170, 40, 'crystal'], ['c', -250, 170, 40, 'crystal'], ['c', 250, 170, 40, 'crystal']],
  platform: [['r', -220, -230, 160, 50, 'bench'], ['r', 220, 230, 160, 50, 'bench'], ['c', 250, -210, 24, 'pillar']],
  flooded: [['c', -300, -250, 26, 'pillar'], ['c', 0, -260, 26, 'pillar'], ['c', 300, -250, 26, 'pillar'], ['c', -300, 250, 26, 'pillar'], ['c', 0, 260, 26, 'pillar'], ['c', 300, 250, 26, 'pillar']],
  sludge: [['r', -250, -250, 140, 30, 'pipe'], ['r', 250, 250, 140, 30, 'pipe'], ['c', 0, -230, 30, 'tank'], ['c', 0, 230, 30, 'tank']],
  sewer: [['c', -250, -170, 36, 'pillar'], ['c', 250, -170, 36, 'pillar'], ['c', -250, 170, 36, 'pillar'], ['c', 250, 170, 36, 'pillar']],
};
// 조작 장치 · 기록 위치 (지역 좌표)
const DG_SWITCH_POS = { 2: [[-230, -110], [230, 110]], 3: [[-260, -120], [0, 130], [260, -120]] };
const DG_NOTE_POS = [-335, 125];

function dgTheme() { return G.dg && DG_THEME[G.dg.id]; }
function dgRoomDef(i) { const T = dgTheme(); return T && T.rooms[i]; }
function dgInRoom(i, P) { return Math.abs(P.x - roomCx(i)) < DG_HW + 10 && Math.abs(P.y - DG_Y) < DG_HH + 10; }
function dgRoomOf(x) { return clamp(Math.round((x - DG_X0) / DG_STEP), 0, 3); }

// enterDungeon 에서: 구조물 · 함정 · 장치 · 기록 배치
function dgThemeSetup(id) {
  const T = DG_THEME[id], dg = G.dg; if (!T) return false;
  dg.traps = []; dg.zones = []; dg.sw = []; dg.notes = []; dg.rushers = []; dg.beams = [];
  T.rooms.forEach((R, i) => {
    const cx = roomCx(i), cy = DG_Y;
    for (const p of DG_PROPS[R.props] || []) {
      if (p[0] === 'c') { const o = addCircleObs(cx + p[1], cy + p[2], p[3], 'dprop'); o.pk = p[4]; o.ri = i; }
      else { const o = addRectObs(cx + p[1], cy + p[2], p[3], p[4], 'dprop'); o.pk = p[5]; o.ri = i; }
    }
    if (R.note) dg.notes.push({ x: cx + DG_NOTE_POS[0], y: cy + DG_NOTE_POS[1], ri: i, title: R.note[0], text: R.note[1] });
    if (R.obj && R.obj.k === 'switch') (DG_SWITCH_POS[R.obj.n] || DG_SWITCH_POS[2]).forEach(([x, y], k) => dg.sw.push({ x: cx + x, y: cy + y, ri: i, on: false, k }));
    // 바닥 구역 (계속 작동)
    if (R.slow) dg.zones.push({ ri: i, k: R.slow, x0: cx - DG_HW, x1: cx + DG_HW, y0: cy - 95, y1: cy + 95 });
    if (R.trap && R.trap.k === 'conveyor') { dg.zones.push({ ri: i, k: 'belt', dir: 1, x0: cx - DG_HW + 20, x1: cx + DG_HW - 20, y0: cy - 175, y1: cy - 70 }); dg.zones.push({ ri: i, k: 'belt', dir: -1, x0: cx - DG_HW + 20, x1: cx + DG_HW - 20, y0: cy + 70, y1: cy + 175 }); }
    if (R.trap && R.trap.k === 'sludge') for (const [x, y, w, h] of [[-220, -150, 150, 110], [60, -170, 170, 90], [-120, 150, 180, 110], [210, 120, 140, 120], [0, 0, 110, 70]]) dg.zones.push({ ri: i, k: 'sludge', x0: cx + x - w / 2, x1: cx + x + w / 2, y0: cy + y - h / 2, y1: cy + y + h / 2 });
    if (R.trap && R.trap.k === 'rush') for (const ly of R.trap.lanes) dg.zones.push({ ri: i, k: 'rail', x0: cx - DG_HW, x1: cx + DG_HW, y0: cy + ly - 26, y1: cy + ly + 26 });
    if (R.trap) dg.traps.push(Object.assign({ ri: i, t: 2.5 }, R.trap));
  });
  return true;
}

// ---------- 매 프레임 ----------
function dgSlowMul(P) {
  const dg = G.dg; if (!dg || !dg.zones) return 1;
  for (const z of dg.zones) if (P.x > z.x0 && P.x < z.x1 && P.y > z.y0 && P.y < z.y1) { if (z.k === 'ice') return 0.72; if (z.k === 'water') return 0.66; if (z.k === 'sludge') return 0.8; }
  return 1;
}
function dgHurtAll(x, y, r, dmg, edmg, kind) {
  const P = S.player;
  if (!P._down && d2(P.x, P.y, x, y) < (r + 12) ** 2) hurtPlayer(dmg, kind || 'hazard');
  for (const c of compActive()) if (d2(c._x, c._y, x, y) < r * r) { c.hp -= dmg * 0.6; if (c.hp <= 0) companionDown(c); }
  if (edmg) for (const e of G.enemies) if (!e.dead && !e.warden && d2(e.x, e.y, x, y) < (r + e.r) ** 2) hurtEnemy(e, edmg, 'phys', 'env');
}
function dgUpdateTheme(dt) {
  const dg = G.dg, T = dgTheme(); if (!T || !dg.traps) return;
  const P = S.player, pr = dgRoomOf(P.x), tier = dg.tier;
  // 계속 작동하는 바닥: 컨베이어 · 오수
  dg.sludT = (dg.sludT || 0) - dt;
  for (const z of dg.zones) {
    if (z.k === 'belt') {
      const push = (o, w) => { if (o.x > z.x0 && o.x < z.x1 && o.y > z.y0 && o.y < z.y1) o.x += z.dir * 150 * dt * w; };
      if (!P._dash) push(P, 1);
      for (const e of G.enemies) if (!e.dead && !e.air && !e.warden) push(e, 0.8);
    } else if (z.k === 'sludge' && dg.sludT <= 0 && P.x > z.x0 && P.x < z.x1 && P.y > z.y0 && P.y < z.y1) { hurtPlayer(4 + tier * 0.05, 'poison'); P._poison = Math.max(P._poison || 0, 1.5); dg.sludT = 0.5; }
  }
  // 경비 포탑 (사격장): 조작 목표를 끝내면 멈춘다
  for (const tr of dg.traps) {
    const active = tr.ri === pr && (tr.ri === 3 ? false : dg.room >= tr.ri) && !(dg.cleared && dg.cleared[tr.ri] && tr.k !== 'conveyor');
    if (!active) continue;
    tr.t -= dt; if (tr.t > 0) continue;
    dgFireTrap(tr, tr.ri);
  }
  // 질주하는 광차 · 열차
  for (let i = dg.rushers.length - 1; i >= 0; i--) {
    const r = dg.rushers[i]; r.x += r.v * dt;
    for (const e of G.enemies) if (!e.dead && !e.warden && !r.hit.has(e) && Math.abs(e.x - r.x) < 60 && Math.abs(e.y - r.y) < 34) { r.hit.add(e); hurtEnemy(e, 120 + tier * 2, 'phys', 'env', { kb: 260 }); }
    if (!r.hitP && !P._down && Math.abs(P.x - r.x) < 60 && Math.abs(P.y - r.y) < 34) { r.hitP = true; if (hurtPlayer(22 + tier * 0.3, 'hazard')) { P.y += P.y < r.y ? -70 : 70; } }
    if ((r.v > 0 && r.x > r.x1) || (r.v < 0 && r.x < r.x1)) dg.rushers.splice(i, 1);
  }
  // 레이저
  for (let i = dg.beams.length - 1; i >= 0; i--) {
    const b = dg.beams[i]; b.t += dt; const k = b.t / b.dur; if (k >= 1) { dg.beams.splice(i, 1); continue; }
    b.x = b.xa + (b.xb - b.xa) * k;
    if (b.cd > 0) b.cd -= dt;
    else if (!P._down && Math.abs(P.x - b.x) < 14 && Math.abs(P.y - b.gap) > 70 && Math.abs(P.y - DG_Y) < DG_HH) { if (hurtPlayer(16 + tier * 0.2, 'hazard')) b.cd = 0.6; }
    for (const e of G.enemies) if (!e.dead && !e.warden && Math.abs(e.x - b.x) < 12 && Math.abs(e.y - b.gap) > 70 && Math.random() < dt * 4) hurtEnemy(e, 30, 'bolt', 'env');
  }
}
function dgFireTrap(tr, ri) {
  const dg = G.dg, T = dgTheme(), cx = roomCx(ri), P = S.player, tier = dg.tier, dmg = 15 + tier * 0.25;
  const rx = () => cx + rand(-DG_HW + 60, DG_HW - 60), ry = () => DG_Y + rand(-DG_HH + 60, DG_HH - 60);
  if (tr.k === 'vent') {
    tr.t = tr.every;
    // 구조물(포드 · 배관 · 상자) 근처에서 터진다 + 한 곳은 플레이어 근처
    const props = OBST.circles.concat(OBST.rects).filter(o => o.kind === 'dprop' && o.ri === ri);
    const pts = [];
    for (let k = 0; k < 2 && props.length; k++) { const o = pick(props); pts.push([o.x + rand(-30, 30), o.y + (o.y < DG_Y ? 70 : -70)]); }
    pts.push([P.x + rand(-40, 40), P.y + rand(-40, 40)]);
    const col = { poison: '#9be15d', frost: '#c8f0ff', fire: '#ff9a4a', steam: '#e8f4ff' }[tr.fx];
    for (const [x, y] of pts) G.tele.push({ k: 'circle', x, y, r: 85, t: 1.1, t0: 1.1, fn: () => {
      if (!G.dg) return;
      addFx('boom', x, y, 85, col);
      if (tr.fx === 'poison') { G.clouds.push({ x, y, r: 85, t: 4 }); dgHurtAll(x, y, 85, dmg * 0.6, 20); }
      else if (tr.fx === 'frost') { dgHurtAll(x, y, 85, dmg * 0.8, 30); if (d2(P.x, P.y, x, y) < 95 * 95) P._chillT = 2.2; for (const e of G.enemies) if (!e.dead && d2(e.x, e.y, x, y) < 90 * 90) addChill(e, 40); }
      else if (tr.fx === 'fire') { dgHurtAll(x, y, 90, dmg * 1.2, 90); SFX.play('boom'); G.shake = Math.max(G.shake, 4); }
      else dgHurtAll(x, y, 85, dmg, 40);
    } });
  } else if (tr.k === 'sweep') {
    tr.t = tr.every;
    const ltr = Math.random() < 0.5, gap = DG_Y + rand(-DG_HH + 90, DG_HH - 90), xa = ltr ? cx - DG_HW : cx + DG_HW, xb = ltr ? cx + DG_HW : cx - DG_HW;
    dg.beams.push({ xa, xb, x: xa, gap, t: -1.2, dur: 3.2, cd: 0 }); // t<0: 예고
    notify('보안 레이저 — 빛줄기의 틈으로 피하라', 'warn');
  } else if (tr.k === 'rush') {
    tr.t = tr.every;
    const ly = pick(tr.lanes), y = DG_Y + ly, dir = Math.random() < 0.5 ? 1 : -1, x0 = dir > 0 ? cx - DG_HW - 60 : cx + DG_HW + 60;
    G.tele.push({ k: 'lane', x: x0, y, a: dir > 0 ? 0 : Math.PI, len: DG_HW * 2 + 120, w: 64, t: 1.3, t0: 1.3, fn: () => { if (!G.dg) return; dg.rushers.push({ x: x0, y, v: dir * 1300, x1: dir > 0 ? cx + DG_HW + 80 : cx - DG_HW - 80, hit: new Set(), what: tr.what }); SFX.play('dash'); } });
  } else if (tr.k === 'press') {
    tr.t = tr.every;
    const slots = []; for (const lx of [-240, -80, 80, 240]) for (const ly of [-180, 0, 180]) slots.push([cx + lx, DG_Y + ly]);
    const near = slots.slice().sort((a, b) => d2(a[0], a[1], P.x, P.y) - d2(b[0], b[1], P.x, P.y));
    for (const [x, y] of [near[0], pick(slots), pick(slots)]) G.tele.push({ k: 'lane', x: x - 60, y, a: 0, len: 120, w: 110, t: 1.2, t0: 1.2, fn: () => {
      if (!G.dg) return; addFx('boom', x, y, 70, '#ffb36a'); G.shake = Math.max(G.shake, 5); SFX.play('boom');
      if (!P._down && Math.abs(P.x - x) < 64 && Math.abs(P.y - y) < 58) hurtPlayer(dmg * 2, 'hazard');
      for (const e of G.enemies) if (!e.dead && !e.warden && Math.abs(e.x - x) < 64 && Math.abs(e.y - y) < 58) hurtEnemy(e, 260 + tier * 3, 'phys', 'env');
    } });
  } else if (tr.k === 'cavein') {
    tr.t = tr.every;
    for (let k = 0; k < 5; k++) { const x = rx(), y = ry(); G.tele.push({ k: 'circle', x, y, r: 75, t: 1.2 + rand(0, 0.5), t0: 1.5, fn: () => { if (G.dg) { addFx('boom', x, y, 75, '#9fe6ff'); dgHurtAll(x, y, 75, dmg, 80); } } }); }
    const x = P.x, y = P.y; G.tele.push({ k: 'circle', x, y, r: 75, t: 1.3, t0: 1.3, fn: () => { if (G.dg) { addFx('boom', x, y, 75, '#9fe6ff'); dgHurtAll(x, y, 75, dmg, 80); } } });
    G.shake = Math.max(G.shake, 4);
  } else if (tr.k === 'spore') {
    tr.t = 0.3;
    dg.pods = dg.pods || {};
    // 포자 주머니: 방마다 고정 위치. 다가가면 0.6초 뒤 터진다 (12초 뒤 다시 자람)
    const key = ri; if (!dg.pods[key]) { const r = mulberry32(ri * 77 + 5); dg.pods[key] = Array.from({ length: 7 }, () => ({ x: cx + (r() - 0.5) * 640, y: DG_Y + (r() < 0.5 ? -1 : 1) * (110 + r() * 150), re: 0 })); }
    for (const p of dg.pods[key]) { p.re -= 0.3; if (p.re > 0) continue;
      if (d2(P.x, P.y, p.x, p.y) < 90 * 90 || G.enemies.some(e => !e.dead && !e.air && d2(e.x, e.y, p.x, p.y) < 50 * 50 && e.type !== 'swarm')) {
        p.re = 12; const x = p.x, y = p.y; G.tele.push({ k: 'circle', x, y, r: 80, t: 0.6, t0: 0.6, fn: () => { if (G.dg) { addFx('boom', x, y, 80, '#b4ff6a'); G.clouds.push({ x, y, r: 80, t: 3.5 }); dgHurtAll(x, y, 80, dmg * 0.5, 30); } } });
      } }
  } else if (tr.k === 'sentry') {
    tr.t = 1.5;
    if (dg.cleared && dg.cleared[ri]) return;
    for (const o of OBST.circles) if (o.kind === 'dprop' && o.pk === 'sentry' && o.ri === ri && !lineBlocked(o.x, o.y, P.x, P.y, 0, true)) {
      const a = Math.atan2(P.y - o.y, P.x - o.x); o.aim = a;
      proj({ kind: 'glob', x: o.x + Math.cos(a) * 24, y: o.y + Math.sin(a) * 24, vx: Math.cos(a) * 420, vy: Math.sin(a) * 420, r: 5, dmg: 9 + tier * 0.12, life: 1.6, elem: 'phys', col: '#ffd36a' });
    }
  } else if (tr.k === 'conveyor' || tr.k === 'sludge') tr.t = 99;
}

// ---------- 방 진행 (목표) ----------
// updateDungeon 이 방 진입 · 전투 단계마다 호출. true 를 돌려주면 기본 진행을 대신한다.
function dgRoomEnter(i) {
  const R = dgRoomDef(i); if (!R) return;
  const dg = G.dg; dg.objT = R.obj && R.obj.k === 'survive' ? R.obj.t : 0; dg.spT = 1;
  notify(`${R.name}${R.desc ? ' — ' + R.desc : ''}`, i === 3 ? 'bad' : 'warn');
}
function dgObjUpdate(dt) {
  const dg = G.dg, R = dgRoomDef(dg.room), d = DG[dg.id], P = S.player; if (!R || !R.obj) return false;
  const add = Math.floor(relaysDone() / 3) + dg.lvl, mobs = (R.waves && R.waves[0]) || d.mobs;
  const done = R.obj.k === 'switch' ? dg.sw.filter(s => s.ri === dg.room).every(s => s.on) : dg.objT <= 0;
  if (!done) {
    if (R.obj.k === 'survive') dg.objT -= dt;
    dg.spT -= dt;
    if (dg.spT <= 0 && dgAlive() + (dg.pending || 0) < 14) { dg.spT = R.obj.k === 'survive' ? 6 : 8; dgSpawnWave(dg.room, 4 + add, mobs); }
    return true;
  }
  if (!dg.objDone) { dg.objDone = true; notify(R.obj.done, 'good'); SFX.play('level'); }
  if (!dg.pending && dgAlive() === 0) {
    dg.objDone = false; dg.cleared = dg.cleared || {}; dg.cleared[dg.room] = true;
    dg.phase = 'clear'; openDoor(dg.room); openDoor(dg.room - 1); notify(`${R.name} 돌파! 다음 문이 열렸다.`, 'good');
    for (let k = 0; k < 4; k++) dropPickup('scrap', P.x + rand(-40, 40), P.y + rand(-40, 40), 5);
  }
  return true;
}
function dgRoomWaves(room) { const R = dgRoomDef(room); return R && R.waves && !R.obj ? R.waves : null; }
function dgInteracts(cand) {
  const dg = G.dg; if (!dg.sw) return;
  for (const s of dg.sw) if (!s.on && s.ri === dg.room && dg.phase === 'fight') {
    const R = dgRoomDef(s.ri);
    cand(s.x, s.y, 85, `[F] ${R.obj.label} (유지)`, () => { startChannel(R.obj.t, `${R.obj.label}…`, () => { s.on = true; addFx('ring', s.x, s.y, 70, DG[dg.id].trim); SFX.play('pick'); const left = dg.sw.filter(q => q.ri === s.ri && !q.on).length; if (left) notify(`${R.obj.label} — ${left}곳 남음`, 'info'); }); G.channel.tough = true; }, true);
  }
  for (const n of dg.notes) cand(n.x, n.y, 70, `[F] 기록 읽기: ${n.title}`, () => { n.read = true; jDoc(`${DG[dg.id].name} — ${n.title}`, n.text, '던전 기록'); notify(`기록 — ${n.title}: ${n.text}`, 'info'); });
}
function dgObjText() {
  const dg = G.dg, R = dgRoomDef(dg.room); if (!R) return null;
  if (dg.phase === 'fight' && R.obj) {
    if (R.obj.k === 'switch') { const s = dg.sw.filter(q => q.ri === dg.room), n = s.filter(q => q.on).length; return n < s.length ? `${R.name} — ${R.obj.label} ${n}/${s.length} (적이 계속 몰려온다)` : `${R.name} — 남은 적 처치 (${dgAlive() + (dg.pending || 0)})`; }
    return dg.objT > 0 ? `${R.name} — ${R.obj.label}까지 ${Math.ceil(dg.objT)}초 버텨라` : `${R.name} — 남은 적 처치 (${dgAlive() + (dg.pending || 0)})`;
  }
  return null;
}

// ---------- 수문장 ----------
function dgSpawnBoss() {
  const dg = G.dg, T = dgTheme(), B = T.boss, d = DG[dg.id], cx = roomCx(3);
  G._noSpitCap = true; const e = spawnEnemy(B.base, cx + 180, DG_Y, dg.tier, false); G._noSpitCap = false; if (!e) return null;
  const base = ENEMIES[B.base], m = (7 + dg.lvl * 2 + (S.story.ch || 0) * 2) * B.hpM * (200 / Math.max(60, base.hp)) ** 0.35;
  e.hp *= m; e.maxhp *= m; e.r = Math.max(46, base.r * B.scale * 0.9); e.dsc = B.scale; e.dmg = Math.max(e.dmg, 26) * (1 + dg.tier / 250);
  e.warden = true; e.dg = true; e.wname = B.name; e.bph = 0; e.pT = 2.5; e.pi = 0; e.heavyBoss = true;
  if (base.ranged) e.shootCd = 99; // 기본 사격 대신 패턴만
  G.dgBoss = e; G.shake = 12; SFX.play('roar');
  notify(`수문장 「${B.name}」 출현! — 공격 전에 붉은 예고가 표시된다`, 'bad');
  return e;
}
function dgBossPhase(b) { const B = dgTheme().boss; let ph = 0; B.phases.forEach((p, i) => { if (b.hp <= b.maxhp * p.at) ph = i; }); return ph; }
function dgUpdateBoss(b, dt) {
  const dg = G.dg, T = dgTheme(), B = T.boss, P = S.player, cx = roomCx(3);
  // 단계 전환
  const ph = dgBossPhase(b);
  if (ph > b.bph) {
    b.bph = ph; const p = B.phases[ph];
    b.dgInv = 1.2; b.pT = 1.6; G.shake = 10; SFX.play('roar'); addFx('nova', b.x, b.y, 200, B.col);
    addText(b.x, b.y - b.r - 30, `${ph + 1}단계`, B.col, 1.8);
    if (p.txt) notify(`${B.name} — ${p.txt}`, 'warn');
    if (ph === B.phases.length - 1) { b.spd *= 1.25; }
    if (p.adds) dgSpawnWave(3, 3 + dg.lvl, p.adds);
  }
  if (b.dgInv > 0) b.dgInv -= dt;
  // 기절(돌진이 구조물에 막힘)
  if (b.vulnT > 0) { b.vulnT -= dt; b.x = b._sx; b.y = b._sy; b.atkCd = 1; return; }
  if (b.holdT > 0) { b.holdT -= dt; b.x = b._sx; b.y = b._sy; b.atkCd = 1; return; } // 돌진 예고 중 제자리
  // 돌진 중
  if (b.dash) {
    const s = b.dash; s.t -= dt;
    const nx = b.x + s.vx * dt, ny = b.y + s.vy * dt, ahead = [nx + Math.sign(s.vx) * b.r * 0.8, ny + Math.sign(s.vy) * b.r * 0.6];
    const blockedProp = OBST.circles.concat(OBST.rects).some(o => (o.kind === 'dprop' || o.kind === 'dpillar') && (o.c ? d2(o.x, o.y, nx, ny) < (o.r + b.r * 0.85) ** 2 : Math.abs(o.x - nx) < o.w / 2 + b.r * 0.7 && Math.abs(o.y - ny) < o.h / 2 + b.r * 0.7));
    const blockedWall = navAt(ahead[0], ahead[1]) === 1 || Math.abs(nx - cx) > DG_HW - b.r * 0.5 || Math.abs(ny - DG_Y) > DG_HH - b.r * 0.5;
    if (!s.hitP && !P._down && d2(P.x, P.y, b.x, b.y) < (b.r + 20) ** 2) { s.hitP = true; hurtPlayer(b.dmg * 1.3, 'melee', b); }
    if (blockedProp || blockedWall || s.t <= 0) {
      b.dash = null;
      if (blockedProp || blockedWall) { b.vulnT = 2.8; b._sx = b.x; b._sy = b.y; G.shake = 12; SFX.play('boom'); addFx('boom', b.x, b.y, 110, B.col); addText(b.x, b.y - b.r - 20, '충돌! 약점 노출', '#ffd36a', 1.6); notify(`${B.name}이(가) 구조물에 부딪혀 기절했다 — 받는 피해 증가!`, 'good'); }
    } else { b.x = nx; b.y = ny; }
    b.atkCd = 1; return;
  }
  b.pT -= dt; if (b.pT > 0 || P._down) return;
  const pats = B.phases[b.bph].pats, pat = pats[b.pi++ % pats.length];
  b.pT = dgBossPattern(b, pat, B) * (b.bph === B.phases.length - 1 ? 0.8 : 1);
}
// 패턴: 모두 예고 후 발동. 돌려주는 값 = 다음 패턴까지 시간
function dgBossPattern(b, pat, B) {
  const dg = G.dg, P = S.player, cx = roomCx(3), tier = dg.tier, dmg = 20 + tier * 0.35, col = B.col;
  const circ = (x, y, r, t, dm, fx) => G.tele.push({ k: 'circle', x, y, r, t, t0: t, fn: () => { if (!G.dg) return; addFx('boom', x, y, r, col); SFX.play('boom'); dgHurtAll(x, y, r, dm, 0); if (fx) fx(x, y); } });
  const lane = (x, y, a, len, w, t, dm) => G.tele.push({ k: 'lane', x, y, a, len, w, t, t0: t, fn: () => {
    if (!G.dg) return; const ca = Math.cos(a), sa = Math.sin(a);
    for (let k = 0; k <= len; k += 60) addFx('spark', x + ca * k, y + sa * k, 14, col);
    const dx = P.x - x, dy = P.y - y, along = dx * ca + dy * sa, perp = Math.abs(-dx * sa + dy * ca);
    if (!P._down && along > 0 && along < len && perp < w / 2 + 12) hurtPlayer(dm, 'hazard');
  } });
  const toP = Math.atan2(P.y - b.y, P.x - b.x);
  switch (pat) {
    case 'slam': circ(b.x, b.y, 170, 1.0, dmg * 1.2); b.atkCd = 1.2; return 3;
    case 'volley': {
      lane(b.x, b.y, toP, 120, 150, 0.55, 0);
      for (let w = 0; w < 3; w++) timers.push({ t: 0.6 + w * 0.35, fn: () => { if (!G.dg || b.dead) return; const a0 = Math.atan2(P.y - b.y, P.x - b.x); for (let k = -3; k <= 3; k++) { const a = a0 + k * 0.17; proj({ kind: 'glob', x: b.x + Math.cos(a) * b.r, y: b.y + Math.sin(a) * b.r, vx: Math.cos(a) * 330, vy: Math.sin(a) * 330, r: 8, dmg: dmg * 0.45, life: 2.2, elem: B.elem || 'poison', col: B.glob }); } } });
      return 3.4;
    }
    case 'leap': { const x = P.x, y = P.y; circ(x, y, 130, 1.25, dmg * 1.3); timers.push({ t: 1.2, fn: () => { if (!G.dg || b.dead) return; b.x = clamp(x, cx - DG_HW + b.r, cx + DG_HW - b.r); b.y = clamp(y, DG_Y - DG_HH + b.r, DG_Y + DG_HH - b.r); G.shake = 10; } }); return 3.6; }
    case 'charge': {
      const a = toP; lane(b.x, b.y, a, 760, b.r * 1.7, 1.1, 0); SFX.play('roar');
      b._sx = b.x; b._sy = b.y; b.holdT = 1.1; // 예고 동안 제자리
      timers.push({ t: 1.1, fn: () => { if (!G.dg || b.dead) return; b.holdT = 0; b.dash = { vx: Math.cos(a) * 880, vy: Math.sin(a) * 880, t: 0.95 }; } });
      return 3.8;
    }
    case 'blink': {
      const spots = [[-200, -110], [200, -110], [-200, 110], [200, 110], [0, -200], [0, 200]].map(([x, y]) => [cx + x, DG_Y + y]).filter(([x, y]) => d2(x, y, P.x, P.y) > 220 * 220);
      const [x, y] = pick(spots.length ? spots : [[cx, DG_Y]]); circ(x, y, 90, 0.8, dmg * 0.6);
      timers.push({ t: 0.8, fn: () => { if (!G.dg || b.dead) return; addFx('ring', b.x, b.y, 80, col); b.x = x; b.y = y; addFx('ring', x, y, 80, col); } });
      timers.push({ t: 1.3, fn: () => { if (G.dg && !b.dead) dgBossPattern(b, 'volley', B); } });
      return 4.2;
    }
    case 'pools': {
      const k = B.phases[b.bph].pool || 'poison';
      for (let i = 0; i < 3; i++) { const x = i ? cx + rand(-DG_HW + 80, DG_HW - 80) : P.x, y = i ? DG_Y + rand(-DG_HH + 80, DG_HH - 80) : P.y;
        circ(x, y, 95, 1.1, dmg * 0.5, (x, y) => { if (k === 'poison') G.clouds.push({ x, y, r: 95, t: 6 }); else dg.zones.push({ ri: 3, k: 'sludge', x0: x - 80, x1: x + 80, y0: y - 60, y1: y + 60, t: 7, fire: true }); }); }
      return 3.6;
    }
    case 'rain': { for (let i = 0; i < 7; i++) circ(cx + rand(-DG_HW + 60, DG_HW - 60), DG_Y + rand(-DG_HH + 60, DG_HH - 60), 80, 1.1 + i * 0.12, dmg * 0.9); circ(P.x, P.y, 85, 1.3, dmg); return 4; }
    case 'pulse': { circ(b.x, b.y, 280, 1.4, dmg * 1.3); notify(`${B.name}에게서 멀어져라!`, 'warn'); return 3.6; }
    case 'cross': case 'cross8': {
      const n = pat === 'cross8' ? 8 : 4, a0 = pat === 'cross8' ? 0 : toP;
      for (let i = 0; i < n; i++) lane(b.x, b.y, a0 + i * TAU / n, 820, 70, 1.15, dmg);
      return 3.6;
    }
    case 'freeze': { circ(P.x, P.y, 150, 1.1, dmg * 0.6, (x, y) => { if (d2(P.x, P.y, x, y) < 160 * 160) P._chillT = 3; dg.zones.push({ ri: 3, k: 'ice', x0: x - 140, x1: x + 140, y0: y - 110, y1: y + 110, t: 8 }); }); return 3.2; }
    case 'summon': { const p = B.phases[b.bph]; dgSpawnWave(3, 2 + Math.floor(dg.lvl / 2) + b.bph, p.adds || DG[dg.id].mobs.slice(0, 2)); return 4.5; }
    case 'barrage': { const a = P._moving ? P._lastDir : toP; for (let k = 0; k < 6; k++) circ(P.x + Math.cos(a) * k * 90, P.y + Math.sin(a) * k * 90, 70, 0.9 + k * 0.16, dmg * 0.9); notify('포격 지원 — 일렬 착탄!', 'warn'); return 3.6; }
    case 'cavein': { dgFireTrap({ k: 'cavein', every: 0 }, 3); return 3.4; }
    case 'rush': { dgFireTrap({ k: 'rush', every: 0, lanes: [-170, 0, 170], what: 'train' }, 3); dgFireTrap({ k: 'rush', every: 0, lanes: [-170, 170], what: 'train' }, 3); return 3.6; }
  }
  return 3;
}

// ---------- 그리기 ----------
function dgDrawFloorTheme(c, v) {
  const dg = G.dg, T = dgTheme(); if (!T || !dg.zones) return;
  for (let i = dg.zones.length - 1; i >= 0; i--) { const z = dg.zones[i]; if (z.t !== undefined) { z.t -= 1 / 60; if (z.t <= 0) { dg.zones.splice(i, 1); continue; } } }
  for (const z of dg.zones) {
    if (z.x1 < v.x0 || z.x0 > v.x1) continue;
    const w = z.x1 - z.x0, h = z.y1 - z.y0;
    if (z.k === 'belt') {
      c.fillStyle = '#1a1714'; c.fillRect(z.x0, z.y0, w, h);
      c.fillStyle = '#3a342c'; const off = ((G.t * 150 * z.dir) % 40 + 40) % 40;
      for (let x = z.x0 + off - 40; x < z.x1; x += 40) { c.beginPath(); c.moveTo(Math.max(z.x0, x), z.y0 + 6); c.lineTo(Math.min(z.x1, x + 18), z.y0 + h / 2); c.lineTo(Math.max(z.x0, x), z.y1 - 6); c.lineTo(Math.max(z.x0, x + 8), z.y1 - 6); c.lineTo(Math.min(z.x1, x + 26), z.y0 + h / 2); c.lineTo(Math.max(z.x0, x + 8), z.y0 + 6); c.closePath(); if (z.dir < 0) { c.save(); c.translate(x + 13, 0); c.scale(-1, 1); c.translate(-(x + 13), 0); c.fill(); c.restore(); } else c.fill(); }
      c.fillStyle = '#ffd36a'; c.fillRect(z.x0, z.y0, w, 3); c.fillRect(z.x0, z.y1 - 3, w, 3);
    } else if (z.k === 'ice') { c.fillStyle = 'rgba(200,240,255,0.22)'; c.fillRect(z.x0, z.y0, w, h); c.strokeStyle = 'rgba(230,250,255,0.35)'; c.lineWidth = 1; for (let x = z.x0 + 20; x < z.x1; x += 70) { c.beginPath(); c.moveTo(x, z.y0 + 10); c.lineTo(x + 30, z.y0 + h / 2); c.lineTo(x + 10, z.y1 - 10); c.stroke(); } }
    else if (z.k === 'water') { c.fillStyle = 'rgba(60,120,150,0.35)'; c.fillRect(z.x0, z.y0, w, h); c.strokeStyle = 'rgba(160,220,240,0.25)'; c.lineWidth = 2; for (let x = z.x0; x < z.x1; x += 60) { const y = z.y0 + 20 + ((x * 7) % (h - 40)); c.beginPath(); c.arc(x + 30, y, 8 + Math.sin(G.t * 2 + x) * 3, 0, Math.PI); c.stroke(); } }
    else if (z.k === 'sludge') { c.fillStyle = z.fire ? `rgba(255,120,40,${0.35 + Math.sin(G.t * 5) * 0.08})` : 'rgba(110,140,40,0.55)'; c.beginPath(); c.ellipse(z.x0 + w / 2, z.y0 + h / 2, w / 2, h / 2, 0, 0, TAU); c.fill(); c.fillStyle = z.fire ? 'rgba(255,220,120,0.5)' : 'rgba(180,220,90,0.4)'; for (let k = 0; k < 3; k++) { c.beginPath(); c.arc(z.x0 + w * (0.3 + k * 0.2), z.y0 + h * (0.4 + Math.sin(G.t * 2 + k) * 0.15), 4 + k, 0, TAU); c.fill(); } }
    else if (z.k === 'rail') { c.fillStyle = 'rgba(40,30,20,0.5)'; c.fillRect(z.x0, z.y0, w, h); c.fillStyle = '#5a4a3a'; for (let x = z.x0; x < z.x1; x += 34) c.fillRect(x, z.y0 + 4, 12, h - 8); c.fillStyle = '#8a8a90'; c.fillRect(z.x0, z.y0 + 12, w, 4); c.fillRect(z.x0, z.y1 - 16, w, 4); }
  }
  // 조작 장치 · 기록 · 포자 주머니
  for (const s of dg.sw || []) { const R = dgRoomDef(s.ri), egg = dg.id === 'hive';
    if (egg) { c.fillStyle = s.on ? '#2a1a0a' : '#c9d27a'; c.beginPath(); c.ellipse(s.x, s.y, 26, 20, 0, 0, TAU); c.fill(); if (!s.on) { c.fillStyle = 'rgba(120,150,40,0.7)'; for (let k = 0; k < 4; k++) { c.beginPath(); c.arc(s.x - 12 + k * 8, s.y - 4 + Math.sin(G.t * 3 + k) * 3, 5, 0, TAU); c.fill(); } } else { c.globalCompositeOperation = 'lighter'; glow(c, s.x, s.y, 20, 'rgba(255,120,40,0.4)'); c.globalCompositeOperation = 'source-over'; } continue; }
    c.fillStyle = '#1c1c22'; c.fillRect(s.x - 22, s.y - 18, 44, 36); c.fillStyle = s.on ? '#6aff9a' : `rgba(255,${120 + Math.sin(G.t * 6) * 60},60,1)`; c.fillRect(s.x - 16, s.y - 12, 32, 14);
    c.strokeStyle = DG[dg.id].trim; c.lineWidth = 2; c.strokeRect(s.x - 22, s.y - 18, 44, 36);
    if (!s.on && R) { c.globalCompositeOperation = 'lighter'; glow(c, s.x, s.y, 34 + Math.sin(G.t * 4) * 5, 'rgba(255,211,106,0.4)'); c.globalCompositeOperation = 'source-over'; } }
  for (const n of dg.notes || []) { c.fillStyle = n.read ? '#6a5a40' : '#e8dcc0'; c.save(); c.translate(n.x, n.y); c.rotate(0.2); c.fillRect(-10, -13, 20, 26); c.fillStyle = 'rgba(0,0,0,0.4)'; for (let k = 0; k < 4; k++) c.fillRect(-6, -8 + k * 5, 12, 1.5); c.restore(); if (!n.read) { c.globalCompositeOperation = 'lighter'; glow(c, n.x, n.y, 22, 'rgba(255,240,200,0.35)'); c.globalCompositeOperation = 'source-over'; } }
  if (dg.pods) for (const k in dg.pods) for (const p of dg.pods[k]) { if (p.re > 0) { c.fillStyle = 'rgba(60,70,30,0.6)'; c.beginPath(); c.arc(p.x, p.y, 8, 0, TAU); c.fill(); continue; } c.fillStyle = '#7a8a3a'; c.beginPath(); c.arc(p.x, p.y, 16 + Math.sin(G.t * 3 + p.x) * 2, 0, TAU); c.fill(); c.fillStyle = '#c4e05a'; c.beginPath(); c.arc(p.x - 4, p.y - 4, 5, 0, TAU); c.fill(); }
  // 광차 · 열차 · 레이저
  for (const r of dg.rushers || []) { const L = r.what === 'train' ? 150 : 70; c.fillStyle = r.what === 'train' ? '#4a5a6a' : '#6a4a2a'; c.fillRect(r.x - L / 2, r.y - 28, L, 56); c.fillStyle = r.what === 'train' ? '#ffeeaa' : '#9fe6ff'; c.fillRect(r.x + Math.sign(r.v) * (L / 2 - 8) - 4, r.y - 18, 8, 36); c.strokeStyle = '#111'; c.lineWidth = 3; c.strokeRect(r.x - L / 2, r.y - 28, L, 56); }
  for (const b of dg.beams || []) { if (b.t < 0) { c.strokeStyle = 'rgba(255,60,60,0.5)'; c.lineWidth = 2; c.setLineDash([8, 8]); c.beginPath(); c.moveTo(b.xa, DG_Y - DG_HH); c.lineTo(b.xa, DG_Y + DG_HH); c.stroke(); c.setLineDash([]); c.fillStyle = 'rgba(120,255,160,0.25)'; c.fillRect(b.xa - 20, b.gap - 70, 40, 140); continue; }
    c.globalCompositeOperation = 'lighter'; c.fillStyle = 'rgba(255,60,60,0.85)'; c.fillRect(b.x - 4, DG_Y - DG_HH, 8, b.gap - 70 - (DG_Y - DG_HH)); c.fillRect(b.x - 4, b.gap + 70, 8, DG_Y + DG_HH - b.gap - 70); glow(c, b.x, b.gap - 120, 30, 'rgba(255,60,60,0.4)'); glow(c, b.x, b.gap + 120, 30, 'rgba(255,60,60,0.4)'); c.globalCompositeOperation = 'source-over'; }
  // 방 이름
  c.font = 'bold 16px "Noto Sans KR",sans-serif'; c.textAlign = 'center';
  T.rooms.forEach((R, i) => { const x = roomCx(i); if (x < v.x0 - 400 || x > v.x1 + 400) return; c.fillStyle = 'rgba(232,220,192,0.22)'; c.fillText(R.name, x, DG_Y - DG_HH + 30); });
}
// 구조물 (drawDungeonWalls 에서 o.kind === 'dprop')
function drawDgProp(c, o) {
  const d = DG[G.dg.id], t = G.t, x = o.x, y = o.y;
  const box = (w, h, top, side, hgt) => { c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(x - w / 2 + 6, y - h / 2 + 8, w, h); c.fillStyle = side; c.fillRect(x - w / 2, y - h / 2, w, h); c.fillStyle = top; c.fillRect(x - w / 2, y - h / 2 - hgt, w, h); c.strokeStyle = 'rgba(0,0,0,0.6)'; c.lineWidth = 1.5; c.strokeRect(x - w / 2, y - h / 2 - hgt, w, h); };
  const cyl = (r, top, side, hgt) => { c.fillStyle = 'rgba(0,0,0,0.35)'; c.beginPath(); c.ellipse(x + 5, y + 8, r, r * 0.6, 0, 0, TAU); c.fill(); c.fillStyle = side; c.fillRect(x - r, y - hgt, r * 2, hgt); c.beginPath(); c.ellipse(x, y, r, r * 0.55, 0, 0, Math.PI); c.fill(); c.fillStyle = top; c.beginPath(); c.ellipse(x, y - hgt, r, r * 0.55, 0, 0, TAU); c.fill(); };
  switch (o.pk) {
    case 'pod': cyl(o.r, '#9fd8e0', 'rgba(120,200,210,0.55)', 46); c.fillStyle = `rgba(120,230,120,${0.35 + Math.sin(t * 2 + x) * 0.1})`; c.fillRect(x - o.r + 4, y - 30, o.r * 2 - 8, 26); c.fillStyle = 'rgba(20,40,30,0.7)'; c.beginPath(); c.ellipse(x, y - 22, 7, 11, 0, 0, TAU); c.fill(); c.strokeStyle = '#2a3036'; c.lineWidth = 3; c.beginPath(); c.moveTo(x - o.r, y - 46); c.lineTo(x - o.r, y); c.moveTo(x + o.r, y - 46); c.lineTo(x + o.r, y); c.stroke(); break;
    case 'rack': box(o.w, o.h, '#2a2e36', '#14161a', 30); for (let k = 0; k < 8; k++) { c.fillStyle = Math.sin(t * 5 + k * 1.7 + x) > 0.3 ? '#6aff9a' : '#ff5a3a'; c.fillRect(x - 10, y - o.h / 2 - 22 + k * (o.h / 8), 4, 3); c.fillStyle = '#7fe0ff'; c.fillRect(x + 4, y - o.h / 2 - 22 + k * (o.h / 8), 6, 2); } break;
    case 'console': box(o.w, o.h, '#2a2c34', '#16171c', 18); c.fillStyle = `rgba(127,224,255,${0.6 + Math.sin(t * 3 + x) * 0.2})`; c.fillRect(x - o.w / 2 + 8, y - o.h / 2 - 14, o.w - 16, o.h - 12); break;
    case 'tank': cyl(o.r, '#5a6a6a', '#3a4448', 50); c.fillStyle = '#ffd36a'; c.fillRect(x - o.r, y - 30, o.r * 2, 4); break;
    case 'pillar': case 'coil': cyl(o.r, d.wall[0], d.wall[1], 58); c.globalCompositeOperation = 'lighter'; glow(c, x, y - 58, 18 + Math.sin(t * 6 + x) * 3, o.pk === 'coil' ? 'rgba(194,122,255,0.6)' : d.light); c.globalCompositeOperation = 'source-over'; if (o.pk === 'coil') { c.strokeStyle = '#c27aff'; c.lineWidth = 2; for (let k = 0; k < 4; k++) { c.beginPath(); c.ellipse(x, y - 12 - k * 12, o.r, o.r * 0.4, 0, 0, Math.PI); c.stroke(); } } break;
    case 'shelf': box(o.w, o.h, '#6a7a88', '#3a4652', 34); c.fillStyle = '#c8f0ff'; for (let k = 0; k < o.w / 26; k++) c.fillRect(x - o.w / 2 + 6 + k * 26, y - o.h / 2 - 30, 18, 12); break;
    case 'icep': c.fillStyle = 'rgba(0,0,0,0.3)'; c.beginPath(); c.ellipse(x + 5, y + 8, o.r, o.r * 0.6, 0, 0, TAU); c.fill(); c.fillStyle = '#b4e4f4'; c.beginPath(); c.moveTo(x - o.r, y); c.lineTo(x - o.r * 0.5, y - o.r * 2.4); c.lineTo(x, y - o.r * 1.6); c.lineTo(x + o.r * 0.4, y - o.r * 2.8); c.lineTo(x + o.r, y); c.closePath(); c.fill(); c.fillStyle = 'rgba(255,255,255,0.6)'; c.beginPath(); c.moveTo(x - o.r * 0.5, y - o.r * 2.4); c.lineTo(x - o.r * 0.2, y); c.lineTo(x - o.r * 0.6, y); c.closePath(); c.fill(); break;
    case 'root': c.fillStyle = 'rgba(0,0,0,0.3)'; c.beginPath(); c.ellipse(x + 5, y + 8, o.r * 1.1, o.r * 0.7, 0, 0, TAU); c.fill(); c.fillStyle = '#4a3a24'; c.beginPath(); for (let k = 0; k < 9; k++) { const a = k / 9 * TAU, rr = o.r * (0.8 + Math.sin(k * 3.1 + x) * 0.25); c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.7 - 10); } c.closePath(); c.fill(); c.strokeStyle = '#2a2014'; c.lineWidth = 4; for (let k = 0; k < 3; k++) { c.beginPath(); c.moveTo(x, y - 10); c.quadraticCurveTo(x + Math.cos(k * 2.1 + x) * o.r * 1.4, y + 10, x + Math.cos(k * 2.1 + x) * o.r * 1.8, y + Math.sin(k * 2.1) * o.r); c.stroke(); } c.fillStyle = `rgba(155,225,93,${0.4 + Math.sin(t * 2 + x) * 0.15})`; c.beginPath(); c.arc(x - 6, y - 16, 5, 0, TAU); c.fill(); break;
    case 'machine': box(o.w, o.h, '#5a4a3a', '#2e241c', 36); c.fillStyle = '#2a201a'; c.beginPath(); c.arc(x - o.w / 4, y - o.h / 2 - 16, 13, 0, TAU); c.fill(); c.strokeStyle = '#8a6a4a'; c.lineWidth = 3; c.beginPath(); for (let k = 0; k < 6; k++) { const a = t * 2 + k * TAU / 6; c.moveTo(x - o.w / 4, y - o.h / 2 - 16); c.lineTo(x - o.w / 4 + Math.cos(a) * 13, y - o.h / 2 - 16 + Math.sin(a) * 13); } c.stroke(); c.fillStyle = `rgba(255,150,60,${0.5 + Math.sin(t * 4 + x) * 0.3})`; c.fillRect(x + o.w / 8, y - o.h / 2 - 26, o.w / 4, 10); break;
    case 'gen': cyl(o.r, '#4a3a2a', '#2a2018', 52); c.globalCompositeOperation = 'lighter'; glow(c, x, y - 30, 26 + Math.sin(t * 5 + x) * 4, 'rgba(255,150,60,0.55)'); c.globalCompositeOperation = 'source-over'; c.strokeStyle = '#ff9a4a'; c.lineWidth = 2; c.beginPath(); c.arc(x, y - 30, 10, 0, TAU); c.stroke(); break;
    case 'crate': box(o.w, o.h, '#7a6a3a', '#4a3e20', 24); c.strokeStyle = '#3a2e14'; c.lineWidth = 2; c.beginPath(); c.moveTo(x - o.w / 2, y - o.h / 2 - 24); c.lineTo(x + o.w / 2, y + o.h / 2 - 24); c.moveTo(x + o.w / 2, y - o.h / 2 - 24); c.lineTo(x - o.w / 2, y + o.h / 2 - 24); c.stroke(); c.fillStyle = '#ffd36a'; c.fillRect(x - 8, y - 30, 16, 6); break;
    case 'barrier': box(o.w, o.h, '#6a6a60', '#3a3a34', 26); c.fillStyle = '#ffd36a'; for (let k = 0; k < o.w / 20; k++) if (k % 2) c.fillRect(x - o.w / 2 + k * 20, y - o.h / 2 - 26, 20, 6); break;
    case 'dummy': box(o.w, o.h, '#8a7a5a', '#5a4a30', 40); c.strokeStyle = '#c03a2a'; c.lineWidth = 2; c.beginPath(); c.arc(x, y - 40, 10, 0, TAU); c.stroke(); break;
    case 'sentry': { const off = G.dg.cleared && G.dg.cleared[o.ri]; cyl(o.r, '#4a4c44', '#2a2c26', 24); c.save(); c.translate(x, y - 28); c.rotate(o.aim || 0); c.fillStyle = off ? '#3a3a3a' : '#6a6a5a'; c.fillRect(0, -5, 30, 10); c.restore(); c.fillStyle = off ? '#333' : `rgba(255,60,40,${0.6 + Math.sin(t * 8) * 0.3})`; c.beginPath(); c.arc(x, y - 28, 5, 0, TAU); c.fill(); break; }
    case 'pipe': box(o.w, o.h, '#5a6a72', '#33404a', 20); c.fillStyle = 'rgba(255,255,255,0.15)'; c.fillRect(x - o.w / 2, y - o.h / 2 - 18, o.w, 4); for (let k = 0; k < o.w / 60; k++) { c.fillStyle = '#2a343c'; c.fillRect(x - o.w / 2 + 20 + k * 60, y - o.h / 2 - 20, 8, o.h + 2); } break;
    case 'crystal': c.fillStyle = 'rgba(0,0,0,0.3)'; c.beginPath(); c.ellipse(x + 5, y + 8, o.r, o.r * 0.6, 0, 0, TAU); c.fill(); for (let k = -1; k <= 1; k++) { c.fillStyle = k ? '#6ab8d8' : '#9fe6ff'; c.beginPath(); c.moveTo(x + k * o.r * 0.6 - o.r * 0.35, y); c.lineTo(x + k * o.r * 0.8, y - o.r * (k ? 1.8 : 2.6)); c.lineTo(x + k * o.r * 0.6 + o.r * 0.35, y); c.closePath(); c.fill(); } c.globalCompositeOperation = 'lighter'; glow(c, x, y - o.r, o.r * 1.2, 'rgba(159,230,255,0.3)'); c.globalCompositeOperation = 'source-over'; break;
    case 'rock': c.fillStyle = '#5a6068'; c.beginPath(); c.ellipse(x, y - 8, o.r, o.r * 0.75, 0, 0, TAU); c.fill(); c.fillStyle = '#7a8088'; c.beginPath(); c.ellipse(x - 6, y - 14, o.r * 0.5, o.r * 0.35, 0, 0, TAU); c.fill(); break;
    case 'cart': box(o.w, o.h, '#6a4a2a', '#3a2a14', 22); c.fillStyle = '#9fe6ff'; c.fillRect(x - o.w / 2 + 8, y - o.h / 2 - 20, o.w - 16, 8); break;
    case 'bench': box(o.w, o.h, '#4a5040', '#2a3024', 16); break;
    default: box(o.w || o.r * 2, o.h || o.r * 2, d.wall[0], d.wall[1], 30);
  }
}
// 수문장 표시: 고유 색의 오라 · 단계 표시 · 기절 표시
function drawDgBossFx(c, e) {
  const T = dgTheme(); if (!T) return; const B = T.boss;
  c.globalCompositeOperation = 'lighter'; glow(c, e.x, e.y, e.r * 1.5 + Math.sin(G.t * 3) * 6, hexA(B.col, 0.28)); c.globalCompositeOperation = 'source-over';
  c.strokeStyle = hexA(B.col, 0.7); c.lineWidth = 3; c.setLineDash([14, 10]); c.lineDashOffset = -G.t * 40; c.beginPath(); c.arc(e.x, e.y, e.r + 12, 0, TAU); c.stroke(); c.setLineDash([]);
  for (let k = 0; k <= e.bph; k++) { c.fillStyle = B.col; c.beginPath(); c.arc(e.x - 12 * e.bph / 2 + k * 12, e.y - e.r - 22, 4, 0, TAU); c.fill(); }
  if (e.vulnT > 0 && !e.dash) { c.fillStyle = '#ffd36a'; for (let k = 0; k < 3; k++) { const a = G.t * 4 + k * TAU / 3; c.beginPath(); c.arc(e.x + Math.cos(a) * e.r * 0.6, e.y - e.r - 6 + Math.sin(a) * 6, 4, 0, TAU); c.fill(); } }
  if (e.dgInv > 0) { c.strokeStyle = 'rgba(255,255,255,0.8)'; c.lineWidth = 2; c.beginPath(); c.arc(e.x, e.y, e.r + 4, 0, TAU); c.stroke(); }
}
function hexA(h, a) { const n = parseInt(h.slice(1), 16); return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${a})`; }
