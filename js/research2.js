'use strict';
// ============================================================
// 신규 연구 (A3) — 플레이 방식을 바꾸는 선택지 12개 + 원격 감시망(f_cctv)
// 정의만 여기에 있고, 효과는 실제 판정 코드에 RS('id') 분기로 들어간다 (위치는 RESEARCH_EXPANSION.md).
// 기존 연구 ID 는 바꾸지 않는다. 새 ID 는 기존 RESEARCH 와 겹치지 않는지 불러올 때 검사한다.
// ============================================================
const RESEARCH_A3 = {
  // ② 무기 공학
  w_resupply: { field: 'weapon', name: '탄약 회수·보급 체계', tier: 1, cost: { alloy: 3, bio: 1 }, rp: 60, need: ['w_gun1'], desc: '일반 적 탄약 드롭 6%→8%, 탄약 꾸러미 양 +20%. 가진 탄이 꾸러미 10개분을 넘으면 꾸러미 보너스 없음 (무한 탄약 방지)' },
  w_ballist:  { field: 'weapon', name: '탄도 보정 연구',     tier: 2, cost: { alloy: 4, crystal: 2 }, rp: 90, need: ['w_gun1'], desc: '총기 탄속 +20%, 유효 사거리 +15%, 레일 광선 사거리 +10%. 피해량은 그대로 — 빠른 표적을 맞히기 쉬워진다' },
  w_recoil:   { field: 'weapon', name: '반동 역학 분석',     tier: 2, cost: { alloy: 5 }, rp: 90, need: ['w_gun1'], desc: '연사 총기(SMG·기관총·전투 소총·버스트) 반동 누적 -30% · 정밀 단발 총기(리볼버·저격·산탄) 반동 회복 +50%' },
  w_weak:     { field: 'weapon', name: '약점 추적 조준',     tier: 2, cost: { crystal: 4, alloy: 2 }, rp: 100, need: ['w_aim'], desc: '조준점 근처의 정예·중장갑·보스에게 약점 표식. 약점 사격 총기(리볼버·전투 소총·저격)의 약점 배율 +0.25 — 일반 소형 적에게는 붙지 않는다' },
  w_feed:     { field: 'weapon', name: '급탄·재장전 공학',   tier: 2, cost: { alloy: 4, bio: 2 }, rp: 100, need: ['w_ammo'], desc: '재장전: 기관총·유탄·레일·작살 -10%, 저격·산탄 -6%, 나머지 -4% (총기마다 다름) · 주운 탄약 꾸러미 +15%' },
  w_pen:      { field: 'weapon', name: '중장갑 관통 연구',   tier: 3, cost: { alloy: 8, crystal: 3 }, rp: 150, need: ['w_gun2'], desc: '총기 피해: 중장갑·정예 +15%, 보스·수호자 +8% (보스 부위 장갑 판정은 그대로). 「정예 사냥」과 겹치면 합계 +30% 상한' },
  // ① 전투 공학
  c_medic:    { field: 'combat', name: '전장 응급 처치',     tier: 1, cost: { bio: 3 }, rp: 60, need: ['medicine'], desc: '회복품 사용 시간 -30%. 피해 10 이하의 작은 피격으로는 사용이 끊기지 않는다 (기존: 6 초과면 끊김)' },
  c_suppress: { field: 'combat', name: '제압 사격 교리',     tier: 2, cost: { alloy: 4, bio: 2 }, rp: 100, need: ['w_gun1'], desc: '총기에 맞은 일반 적: 0.6초간 이동 -25%, 공격 대기 +0.2초 (0.6초마다 1번). 정예·중장갑은 효과 1/3, 보스·수호자·여왕 무시' },
  c_threat:   { field: 'combat', name: '위협 감지 프로토콜', tier: 2, cost: { crystal: 3, alloy: 2 }, rp: 90, need: ['c_exo'], desc: '포격체 착탄 예고 1.35→1.8초. 화면 밖 자폭충·포격 예고·정예의 방향을 화면 가장자리 화살표로 표시' },
  // ⑥ 심연·생체
  x_nestnet:  { field: 'abyss', name: '군락 신경망 분석',   tier: 2, cost: { bio: 5, crystal: 2 }, rp: 110, need: ['x_ecology'], desc: '네스트 ↔ 군락수호체 연결선(수호 중이면 네스트 피해 -60%), 치유충의 치유 범위, 방벽충의 보호막 범위를 전장에 표시' },
  x_pierce:   { field: 'abyss', name: '장갑충 관통 표본',   tier: 2, cost: { bio: 4, alloy: 3 }, rp: 100, need: ['x_ecology'], desc: '방패병 정면 방어 0.25→0.45배 (정면 무효화 아님) · 방벽충 보호막 안의 적이 받는 피해 0.55→0.7배' },
  // ④ 요새 공학
  f_watch:    { field: 'fort', name: '대군락 감시망',       tier: 2, cost: { crystal: 4, alloy: 2 }, rp: 100, need: ['cmdnet'], desc: '대공세 예고 150→210초. 예고 중에는 원천 군락 → 목표의 접근 경로를 지도와 미니맵에 표시' },
  f_powerdist:{ field: 'fort', name: '전력 분산 프로토콜',  tier: 2, cost: { alloy: 4, crystal: 3 }, rp: 100, need: ['rescoil'], desc: '교란체의 포탑 마비 반경 230→180, 한 번 마비 시간 0.75→0.45초 (면역 아님, 복구가 빨라진다)' },
  f_cctv:     { field: 'fort', name: '원격 감시망',         tier: 3, cost: { alloy: 6, crystal: 8 }, rp: 160, need: ['deepscan', 'cmdnet'], desc: '이동 요새와 활성 거점의 감시 카메라를 원격으로 연결한다. 기지별 실시간 현장 화면을 확인할 수 있다. (요새·거점 패널과 지도의 [감시 화면])' },
};
(function addA3() {
  for (const k in RESEARCH_A3) {
    RESEARCH_A3[k].a3 = true; // 능력·대원 배율(abilityScale/crewScale) 노드 수 계산에서 제외 — 과도한 누적 방지
    if (RESEARCH[k]) { console.error('연구 ID 충돌:', k); continue; }
    const r = RESEARCH_A3[k];
    for (const n of r.need || []) if (!RESEARCH[n] && !RESEARCH_A3[n]) console.error('선행 연구 없음:', k, '→', n);
    RESEARCH[k] = r;
  }
})();

// ---------- 효과 계산 도우미 (판정 코드에서 호출) ----------
const RAPID_GUNS = { smg: 1, mg: 1, battle: 1, burst: 1 }, PRECISE_GUNS = { revolver: 1, sniper: 1, scatter: 1 };
const FEED_RL = { mg: 0.9, launcher: 0.9, rail: 0.9, harpoon: 0.9, sniper: 0.94, scatter: 0.94 };
function resReloadMul(b) { return RS('w_feed') ? (FEED_RL[b] || 0.96) : 1; }
function resAmmoPackMul(type) {
  let m = 1;
  if (RS('w_feed')) m *= 1.15;
  if (RS('w_resupply') && (S.inv.ammo[type] || 0) < AMMO[type].pack * 10) m *= 1.2;
  return m;
}
const isHeavyFoe = e => e.elite || ENEMIES[e.type].heavy;
// 총기 명중 배율 (hurtEnemy 에서 o.gun 일 때). 정예 사냥(elitebane ×1.18)과 겹치면 합계 1.3 상한
function resGunHitMul(e) {
  if (!RS('w_pen')) return 1;
  const boss = isBossE(e) || e.type === 'guardian' || e.type === 'queen';
  let m = boss ? 1.08 : isHeavyFoe(e) ? 1.15 : 1;
  if (m > 1 && RS('elitebane') && (e.elite || e.type === 'brute' || isBossE(e))) m = Math.min(m, 1.3 / 1.18);
  return m;
}
// 제압 사격
function resSuppress(e) {
  if (!RS('c_suppress') || e.dead || e.still) return;
  if (isBossE(e) || e.type === 'guardian' || e.type === 'queen' || e.type === 'core') return;
  if ((e._supT || 0) > G.t) return;
  const f = isHeavyFoe(e) ? 1 / 3 : 1;
  e._supT = G.t + 0.6;
  e.slowT = Math.max(e.slowT || 0, 0.6); e.slowF = Math.min(e.slowF || 1, 1 - 0.25 * f);
  e.atkCd = (e.atkCd || 0) + 0.2 * f;
}
// 약점 추적: 약점 배율 보너스 (정예·중장갑·보스만)
function resWeakBonus(e) { return RS('w_weak') && (isHeavyFoe(e) || isBossE(e) || e.type === 'guardian' || e.type === 'queen') ? 0.25 : 0; }

// ---------- 전장 표시 (월드 좌표, main.js render 에서 c.restore() 직전에 호출) ----------
function resDrawWorld(c, v) {
  const P = S.player;
  // 약점 추적 표식
  if (RS('w_weak') && !G.dive) {
    const g = typeof handGun === 'function' && handGun(), d = g && GUN[g.b];
    if (d && d.weak) {
      const mw = screenToWorld(INPUT.mx, INPUT.my);
      for (const e of queryEnemies(mw.x, mw.y, 220, G.tmp3 || (G.tmp3 = []))) {
        if (e.dead || e.under || !(isHeavyFoe(e) || isBossE(e) || e.type === 'guardian' || e.type === 'queen')) continue;
        if (d2(e.x, e.y, mw.x, mw.y) > (220 + e.r) ** 2) continue;
        const rr = Math.max(6, e.r * (d.wz || 0.4)), pulse = 0.6 + 0.4 * Math.sin(G.t * 8);
        c.strokeStyle = `rgba(255,225,74,${0.55 + 0.35 * pulse})`; c.lineWidth = 2;
        c.beginPath(); c.arc(e.x, e.y, rr, 0, TAU); c.stroke();
        c.beginPath(); for (const [ax, ay] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { c.moveTo(e.x + ax * (rr + 3), e.y + ay * (rr + 3)); c.lineTo(e.x + ax * (rr + 9), e.y + ay * (rr + 9)); } c.stroke();
      }
    }
  }
  // 군락 신경망
  if (RS('x_nestnet') && !G.dive) {
    c.save(); c.setLineDash([6, 6]);
    for (const e of G.enemies) {
      if (e.dead || e.x < v.x0 - 800 || e.x > v.x1 + 800 || e.y < v.y0 - 800 || e.y > v.y1 + 800) continue;
      if (e.type === 'nest' && e.guards) {
        let guarded = false;
        for (const gd of e.guards) if (!gd.dead && d2(gd.x, gd.y, e.x, e.y) < 700 * 700) { guarded = true; c.strokeStyle = 'rgba(255,140,90,0.7)'; c.lineWidth = 2; c.beginPath(); c.moveTo(e.x, e.y); c.lineTo(gd.x, gd.y); c.stroke(); }
        c.strokeStyle = guarded ? 'rgba(255,140,90,0.35)' : 'rgba(255,140,90,0.12)'; c.lineWidth = 1.5; c.beginPath(); c.arc(e.x, e.y, 700, 0, TAU); c.stroke();
        if (guarded) { c.setLineDash([]); c.fillStyle = 'rgba(255,170,120,0.9)'; c.font = 'bold 12px "Noto Sans KR",sans-serif'; c.textAlign = 'center'; c.fillText('수호 연결 — 피해 -60%', e.x, e.y - e.r - 18); c.setLineDash([6, 6]); }
      } else if (e.type === 'healer') { c.strokeStyle = 'rgba(120,255,150,0.45)'; c.lineWidth = 1.5; c.beginPath(); c.arc(e.x, e.y, 200, 0, TAU); c.stroke(); }
      else if (e.type === 'bulwark') { c.strokeStyle = 'rgba(140,250,230,0.45)'; c.lineWidth = 1.5; c.beginPath(); c.arc(e.x, e.y, 160, 0, TAU); c.stroke(); }
    }
    c.restore();
  }
}
// ---------- 화면 가장자리 위협 화살표 (화면 좌표) ----------
function resDrawScreen(c) {
  if (!RS('c_threat') || G.dive || G.ib) return;
  const v = viewRect(), P = S.player, list = [];
  for (const t of G.tele) if (t.shell && (t.x < v.x0 || t.x > v.x1 || t.y < v.y0 || t.y > v.y1) && d2(t.x, t.y, P.x, P.y) < 1600 * 1600) list.push([t.x, t.y, '#b8e04a', '포격']);
  for (const e of G.enemies) {
    if (e.dead || e.under) continue;
    if (e.x > v.x0 && e.x < v.x1 && e.y > v.y0 && e.y < v.y1) continue;
    if (d2(e.x, e.y, P.x, P.y) > 1300 * 1300) continue;
    if (e.type === 'sapper') list.push([e.x, e.y, '#ff9a2a', '자폭충']);
    else if (e.elite) list.push([e.x, e.y, '#ffd36a', '정예']);
  }
  if (!list.length) return;
  const cx = VW / 2, cy = VH / 2, m = 34;
  c.save(); c.font = 'bold 11px "Noto Sans KR",sans-serif'; c.textAlign = 'center';
  for (const [x, y, col, lab] of list.slice(0, 12)) {
    const a = Math.atan2(y - P.y, x - P.x), ca = Math.cos(a), sa = Math.sin(a);
    const k = Math.min((VW / 2 - m) / Math.abs(ca || 1e-6), (VH / 2 - m) / Math.abs(sa || 1e-6));
    const sx = cx + ca * k, sy = cy + sa * k;
    c.translate(sx, sy); c.rotate(a);
    c.fillStyle = col; c.globalAlpha = 0.85 + 0.15 * Math.sin(G.t * 10);
    c.beginPath(); c.moveTo(14, 0); c.lineTo(-8, -9); c.lineTo(-3, 0); c.lineTo(-8, 9); c.closePath(); c.fill();
    c.rotate(-a); c.globalAlpha = 1; c.fillStyle = 'rgba(0,0,0,0.6)'; c.fillRect(-22, 12, 44, 15); c.fillStyle = col; c.fillText(lab, 0, 23);
    c.translate(-sx, -sy);
  }
  c.restore();
}
// ---------- 지도 표시 (drawWorldMapTo 안, 월드 좌표 × sc) ----------
function resMapOverlay(g, sc, R, big) {
  // 대군락 감시망: 예고 중인 대공세 접근 경로
  const o = RS('f_watch') && S.dd && S.dd.off;
  if (o && !o.live) {
    const a = sectorCenter(o.src), tgo = ddTgObj(o); if (!tgo) return;
    g.save(); g.strokeStyle = (G.t * 2 | 0) % 2 ? '#ff5a3a' : '#ff9a6a'; g.lineWidth = (big ? 3 : 2); g.setLineDash([8, 6]);
    g.beginPath(); g.moveTo(a.x * sc, a.y * sc); g.lineTo(tgo.x * sc, tgo.y * sc); g.stroke(); g.setLineDash([]);
    const ang = Math.atan2(tgo.y - a.y, tgo.x - a.x), hx = tgo.x * sc - Math.cos(ang) * 10 * R, hy = tgo.y * sc - Math.sin(ang) * 10 * R;
    g.fillStyle = '#ff5a3a'; g.beginPath(); g.moveTo(hx + Math.cos(ang) * 9 * R, hy + Math.sin(ang) * 9 * R); g.lineTo(hx + Math.cos(ang + 2.5) * 7 * R, hy + Math.sin(ang + 2.5) * 7 * R); g.lineTo(hx + Math.cos(ang - 2.5) * 7 * R, hy + Math.sin(ang - 2.5) * 7 * R); g.fill();
    if (big) { g.font = 'bold 13px "Noto Sans KR",sans-serif'; g.textAlign = 'center'; g.fillStyle = '#ff9a6a'; g.fillText(`대공세 경로 · ${Math.ceil(o.t)}초`, (a.x + tgo.x) / 2 * sc, (a.y + tgo.y) / 2 * sc - 8); }
    g.restore();
  }
}
