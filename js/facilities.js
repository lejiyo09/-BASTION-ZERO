'use strict';
// ============================================================
// 방벽 모듈 3종 + 신규 시설 4종 (설계도로 해금)
//  방벽: 화염 방벽 · 냉각 방벽 · 생체 방벽   (Z 로 방벽 종류 전환)
//  시설: 야전 의무소 · 물류 창고 · 요격 드론 격납고 · 공명 발전로   (O 로 고급 시설 전환)
// ============================================================
Object.assign(STRUCTS, {
  wallF: { name: '화염 방벽', cat: 'wall', cost: 35, mat: { alloy: 1 }, hp: 650, r: 25, grid: true, blocks: true, energy: 1, elem: 'fire',
    role: '접촉 화상 방벽', desc: '동력을 받으면 닿거나 공격하는 적에게 불을 붙인다 (초당 10, 레벨마다 +30%). 동력이 없으면 일반 방벽.',
    mods: [{ id: 'inferno', name: '업화형', desc: '화상 피해 2배' }, { id: 'vent', name: '분출구형', desc: '2초마다 주변(70) 적에게 화염 분출 피해 18' }] },
  wallC: { name: '냉각 방벽', cat: 'wall', cost: 35, mat: { crystal: 1 }, hp: 650, r: 25, grid: true, blocks: true, energy: 1, elem: 'ice',
    role: '접촉 냉각 방벽', desc: '닿은 적을 계속 냉각해 결국 빙결시킨다 (동력 시 초당 냉각 45, 없으면 15). 빙결된 적은 화염·물리 피해가 커진다.',
    mods: [{ id: 'deep', name: '혹한형', desc: '냉각량 2배' }, { id: 'brittle', name: '취성형', desc: '빙결된 적이 닿아 있으면 1초마다 파쇄 피해 40' }] },
  wallB: { name: '생체 방벽', cat: 'wall', cost: 25, mat: { bio: 1 }, hp: 900, r: 25, grid: true, blocks: true, energy: 0,
    role: '자가 재생 방벽', desc: '3초 동안 공격받지 않으면 초당 최대 체력 3%씩 스스로 아문다. 동력 불필요.',
    mods: [{ id: 'thorn', name: '가시 덩굴형', desc: '닿은 적에게 초당 12 독 피해' }, { id: 'graft', name: '접목형', desc: '인접(60) 방벽도 초당 1%씩 함께 회복' }] },
  medbay: { name: '야전 의무소', cat: 'sup', adv: true, cost: 90, mat: { bio: 2 }, hp: 260, r: 22, range: 220, slot: true, energy: 1,
    role: '지휘관 · 동료 치료', desc: '범위 안의 지휘관과 동료를 초당 4 치료하고 중독을 해독한다. 동력을 받으면 치료량 2배.',
    mods: [{ id: 'surge', name: '집중 치료형', desc: '치료량 2배, 범위 -30%' }, { id: 'triage', name: '응급 처치형', desc: '지휘관 체력 35% 이하일 때 즉시 30 회복 (20초마다)' }] },
  depot: { name: '물류 창고', cat: 'sup', adv: true, cost: 80, mat: { alloy: 2 }, hp: 320, r: 24, range: 380, slot: false, energy: 1,
    role: '자원 자동 회수', desc: '범위 안에 떨어진 고철 · 경험 결정 · 탄약을 수거 드론이 모아 들인다. 전투 중 줍지 못한 전리품을 놓치지 않는다.',
    mods: [{ id: 'wide', name: '광역 수거형', desc: '범위 +50%' }, { id: 'refine', name: '정제 수거형', desc: '회수한 고철 +20%' }] },
  hangar: { name: '요격 드론 격납고', cat: 'def', adv: true, cost: 120, mat: { alloy: 2, crystal: 1 }, hp: 300, r: 22, range: 300, rate: 0.6, dmg: 14, elem: 'phys', air: true, slot: true, energy: 2,
    role: '투사체 · 포격 요격', desc: '범위 안으로 날아드는 적 독액과 포격체의 곡사 포탄을 드론이 공중에서 요격한다. 요격할 것이 없으면 비행형 적을 쏜다.',
    mods: [{ id: 'rapid', name: '고속 요격형', desc: '요격 간격 절반' }, { id: 'flak', name: '파편 요격형', desc: '요격 · 사격 시 주변(70) 공중 적에게 폭발 피해 30' }] },
  pwrcore: { name: '공명 발전로', cat: 'sup', adv: true, cost: 150, mat: { crystal: 3, alloy: 2 }, hp: 500, r: 26, range: 340, slot: false, energy: 0, cap: 14,
    role: '대용량 동력(용량 14)', desc: '발전기보다 넓은 범위에 동력 용량 14를 공급한다. 파괴되면 폭발해 주변 시설에 피해 120.',
    mods: [{ id: 'stable', name: '안정화형', desc: '용량 12, 파괴되어도 폭발하지 않음' }, { id: 'overdrive', name: '과부하형', desc: '용량 18, 동력 받은 시설 피해 +25%' }] },
});
WALL_ORDER.push('wallF', 'wallC', 'wallB');
for (const k of ['wallF', 'wallC', 'wallB']) KEY_LABEL[k] = 'Z';
const FAC_ORDER = ['medbay', 'depot', 'hangar', 'pwrcore'];
ADV_ORDER.push(...FAC_ORDER);
for (const k of FAC_ORDER) KEY_LABEL[k] = 'O';
Object.assign(WALL_STYLE, {
  wallF: { body: ['#7a4a32', '#3a1e14'], plate: ['#8a5a3a', '#3a2216'], trim: '#ff8a3a' },
  wallC: { body: ['#6a8a9a', '#2a3a48'], plate: ['#a8c8d8', '#4a6070'], trim: '#bdf0ff' },
  wallB: { body: ['#4a6a34', '#1e3014'], plate: ['#6a8a44', '#2a3a1a'], trim: '#a6e05a' },
});
// 설계도 출처: 계열별 전리품 · 상인
(function addBlueprints() {
  const add = (fam, list) => { if (LOOT[fam] && LOOT[fam].bp) for (const b of list) if (!LOOT[fam].bp.includes(b)) LOOT[fam].bp.push(b); };
  add('fac', ['struct:wallF', 'struct:depot', 'struct:pwrcore']);
  add('lab', ['struct:wallC', 'struct:hangar', 'struct:pwrcore']);
  add('bio', ['struct:wallB', 'struct:medbay']);
  add('mil', ['struct:hangar', 'struct:depot', 'struct:wallF']);
})();

// ---------- 동작 ----------
Object.assign(STRUCT_FN, {
  wallF(s, dt) {
    if (s.mod !== 'vent' || !s._pw) return;
    s._vt = (s._vt || 0) - dt; if (s._vt > 0) return; s._vt = 2;
    let hit = false;
    for (const e of queryEnemies(s.x, s.y, 70, G.tmp2)) if (!e.dead && !e.air && !e.under && d2(e.x, e.y, s.x, s.y) < (70 + e.r) ** 2) { hurtEnemy(e, 18 * (1 + 0.3 * (s.lv - 1)), 'fire', 's', { sx: s.x, sy: s.y }); hit = true; }
    if (hit) addFx('burst', s.x, s.y, 50, '#ff8a3a');
  },
  wallC() { },
  wallB(s, dt) {
    const mh = structMaxHp(s);
    if (s._ph !== undefined && s.hp < s._ph - 0.01) s._calm = 3;
    s._calm = Math.max(0, (s._calm || 0) - dt);
    if (!s._calm && s.hp < mh) s.hp = Math.min(mh, s.hp + mh * 0.03 * dt);
    if (s.mod === 'graft') for (const o of G.sGrid.query(s.x, s.y, 70, G.tmp3)) if (o !== s && !o.wreck && STRUCTS[o.type].cat === 'wall' && d2(o.x, o.y, s.x, s.y) < 60 * 60) o.hp = Math.min(structMaxHp(o), o.hp + structMaxHp(o) * 0.01 * dt);
    s._ph = s.hp;
  },
  medbay(s, dt) {
    const P = S.player, R = (STRUCTS.medbay.range + (s.lv - 1) * 20) * (s.mod === 'surge' ? 0.7 : 1);
    const amt = 4 * (s._pw ? 2 : 1) * (s.mod === 'surge' ? 2 : 1) * (1 + 0.25 * (s.lv - 1));
    s._heal = 0;
    if (!P._down && !G.ib && d2(P.x, P.y, s.x, s.y) < R * R) {
      if (P.hp < G.ps.maxhp) { P.hp = Math.min(G.ps.maxhp, P.hp + amt * dt); s._heal = 1; }
      if (P._poison > 0) { P._poison = 0; addText(P.x, P.y - 30, '해독', '#9be15d', 0.8); }
      if (s.mod === 'triage' && P.hp < G.ps.maxhp * 0.35 && (s._tri || 0) <= G.t) { s._tri = G.t + 20; P.hp = Math.min(G.ps.maxhp, P.hp + 30); addFx('ring', P.x, P.y, 40, '#7cff9a'); addText(P.x, P.y - 40, '응급 처치 +30', '#7cff9a', 1.1); }
    }
    for (const r of compActive()) if (r._x !== undefined && d2(r._x, r._y, s.x, s.y) < R * R && r.hp < compMaxHp(r)) { r.hp = Math.min(compMaxHp(r), r.hp + amt * dt); s._heal = 1; }
  },
  depot(s, dt) {
    const R = STRUCTS.depot.range * (s.mod === 'wide' ? 1.5 : 1) * (1 + 0.1 * (s.lv - 1));
    s._pull = 0;
    for (let i = G.pickups.length - 1; i >= 0; i--) {
      const p = G.pickups[i]; if (p.k === 'item' || p.mag) continue;
      const dd = d2(p.x, p.y, s.x, s.y); if (dd > R * R) continue;
      s._pull++;
      const a = Math.atan2(s.y - p.y, s.x - p.x), sp = 260 + (p.t || 0) * 40;
      p.x += Math.cos(a) * sp * dt; p.y += Math.sin(a) * sp * dt;
      if (dd < 26 * 26) {
        if (p.k === 'xp') gainXp(p.v);
        else if (p.k === 'ammo') { if (S.inv) { S.inv.ammo[p.a] += p.v; refreshAmmoHud(); } }
        else { const v = p.v * G.ps.scrapMul * (s.mod === 'refine' ? 1.2 : 1); S.scrap += v; s._got = (s._got || 0) + v; }
        G.pickups.splice(i, 1);
      }
    }
    if ((s._got || 0) >= 20) { addText(s.x, s.y - 34, `+${Math.round(s._got)} 고철 회수`, '#ffd36a', 0.9); s._got = 0; }
  },
  hangar(s, dt, d, rate) {
    if (s._cd > 0) return;
    const R = d.range + (s.lv - 1) * 25, iv = d.rate * (s.mod === 'rapid' ? 0.5 : 1) / rate;
    // 1) 적 독액
    let best = null, bd = R * R;
    for (const b of G.projs) if (b.kind === 'glob' && b.life > 0) { const dd = d2(b.x, b.y, s.x, s.y); if (dd < bd) { bd = dd; best = b; } }
    if (best) { best.life = 0; best.vx = best.vy = 0; s._cd = iv; s._shot = { x: best.x, y: best.y, t: 0.15 }; addFx('spark', best.x, best.y, 8, '#e8fbff'); hangarFlak(s, best.x, best.y); return; }
    // 2) 포격체 곡사 포탄 (착탄 예고 원)
    for (let i = G.tele.length - 1; i >= 0; i--) { const t = G.tele[i]; if (!t.shell || d2(t.x, t.y, s.x, s.y) > R * R) continue; G.tele.splice(i, 1); s._cd = iv * 1.5; s._shot = { x: t.x, y: t.y, t: 0.2 }; addFx('ring', t.x, t.y, 40, '#e8fbff'); addText(t.x, t.y - 20, '요격', '#bdf0ff', 0.9); hangarFlak(s, t.x, t.y); return; }
    // 3) 비행형 적
    const e = turretTarget(s, R, true); if (!e || !e.air) return;
    s._cd = iv; s._shot = { x: e.x, y: e.y, t: 0.12 };
    hurtEnemy(e, d.dmg * (1 + 0.3 * (s.lv - 1)), 'phys', 's', { sx: s.x, sy: s.y }); hangarFlak(s, e.x, e.y);
  },
  pwrcore() { },
});
function hangarFlak(s, x, y) {
  if (s.mod !== 'flak') return;
  addFx('ring', x, y, 70, '#ffd27a');
  for (const e of queryEnemies(x, y, 70, G.tmp2)) if (!e.dead && e.air && d2(e.x, e.y, x, y) < (70 + e.r) ** 2) hurtEnemy(e, 30, 'phys', 's', { sx: x, sy: y, aoe: true });
}
// 공명 발전로 용량 · 범위 (computePower 에서 사용)
function pwrcoreCap(g) { return (g.mod === 'overdrive' ? 18 : g.mod === 'stable' ? 12 : 14) + (g.lv - 1) * 3; }
function pwrcoreRange(g) { return STRUCTS.pwrcore.range + (g.lv - 1) * 20; }
// 방벽 접촉 효과 (updateEnemies 의 blocker 에서 호출)
function wallContact(e, w, dt) {
  if (w.type === 'wallF' && w._pw) { e.burnT = Math.max(e.burnT, 1.5); e.burnD = Math.max(e.burnD, 10 * (1 + 0.3 * (w.lv - 1)) * (w.mod === 'inferno' ? 2 : 1) * (ENEMIES[e.type].fireproof ? 0.4 : 1)); }
  else if (w.type === 'wallC') {
    addChill(e, (w._pw ? 45 : 15) * (w.mod === 'deep' ? 2 : 1) * dt);
    if (w.mod === 'brittle' && e.frozen > 0 && (w._br || 0) <= G.t) { w._br = G.t + 1; hurtEnemy(e, 40, 'phys', 's', { sx: w.x, sy: w.y, shatter: true }); }
  } else if (w.type === 'wallB' && w.mod === 'thorn') { e.hp -= 12 * dt; if (e.hp <= 0) killEnemy(e, 'poison', 's'); }
}
function pwrcoreBlast(s) {
  if (s.mod === 'stable') return;
  addFx('boom', s.x, s.y, 150, '#c27aff'); SFX.play('boom'); G.shake = Math.max(G.shake, 8);
  for (const o of G.sGrid.query(s.x, s.y, 180, G.tmp3).slice()) if (o !== s && !o.wreck && d2(o.x, o.y, s.x, s.y) < 150 * 150) damageStruct(o, 120, null);
  logEvent('공명 발전로가 폭발했다!', 'bad');
}

// ---------- 그림 ----------
function buildFacilitySprites() {
  const metal = (g, x0, y0, x1, y1) => lg(g, x0, y0, x1, y1, [[0, '#9aa4ac'], [0.5, '#5a646c'], [1, '#2a3036']]);
  const pad = (g, r, a, b) => { g.fillStyle = 'rgba(0,0,0,0.4)'; g.beginPath(); g.arc(2, 4, r, 0, TAU); g.fill(); g.fillStyle = rg(g, -4, -4, 2, r, [[0, a], [1, b]]); g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill(); g.strokeStyle = '#111'; g.lineWidth = 2; g.stroke(); };
  SPR.medbay = mk(64, 70, (g) => { g.translate(32, 40); pad(g, 22, '#5a6a64', '#1e2a26');
    g.fillStyle = lg(g, -16, -30, 16, 4, [[0, '#e8e4d8'], [1, '#8a867a']]); g.beginPath(); g.moveTo(-18, 4); g.lineTo(-18, -14); g.quadraticCurveTo(0, -32, 18, -14); g.lineTo(18, 4); g.closePath(); g.fill(); g.strokeStyle = '#2a2824'; g.lineWidth = 1.6; g.stroke();
    g.fillStyle = '#d83a3a'; g.fillRect(-3, -20, 6, 16); g.fillRect(-8, -15, 16, 6);
    g.fillStyle = '#2a2824'; g.fillRect(-6, -2, 12, 6); });
  SPR.depot = mk(70, 66, (g) => { g.translate(35, 36); g.fillStyle = 'rgba(0,0,0,0.4)'; g.fillRect(-24, -16, 52, 40);
    g.fillStyle = lg(g, -26, -20, 26, 20, [[0, '#7a6a4a'], [1, '#3a3020']]); g.fillRect(-26, -20, 52, 38); g.strokeStyle = '#1a140c'; g.lineWidth = 2; g.strokeRect(-26, -20, 52, 38);
    g.fillStyle = '#5a4a30'; g.fillRect(-26, -26, 52, 8); g.strokeRect(-26, -26, 52, 8);
    for (let k = 0; k < 3; k++) { g.fillStyle = ['#8a6a3a', '#6a7a4a', '#7a5a3a'][k]; g.fillRect(-20 + k * 14, -10, 11, 11); g.strokeStyle = '#1a140c'; g.lineWidth = 1; g.strokeRect(-20 + k * 14, -10, 11, 11); }
    g.fillStyle = '#ffd36a'; g.fillRect(-26, 12, 52, 3); g.fillStyle = '#1a140c'; for (let k = 0; k < 6; k++) g.fillRect(-24 + k * 9, 12, 4, 3); });
  SPR.hangar = mk(66, 70, (g) => { g.translate(33, 40); pad(g, 23, '#5a6070', '#1a1e28');
    g.fillStyle = metal(g, -18, -18, 18, 6); g.beginPath(); g.arc(0, -2, 17, Math.PI, 0); g.lineTo(17, 4); g.lineTo(-17, 4); g.closePath(); g.fill(); g.strokeStyle = '#141a20'; g.lineWidth = 1.6; g.stroke();
    g.fillStyle = '#1a1e22'; g.fillRect(-9, -8, 18, 12);
    for (const x of [-22, 22]) { g.strokeStyle = '#3a3e42'; g.lineWidth = 3; g.beginPath(); g.moveTo(x * 0.6, -4); g.lineTo(x, -16); g.stroke(); g.fillStyle = '#7fe0ff'; g.beginPath(); g.arc(x, -16, 3, 0, TAU); g.fill(); } });
  SPR.pwrcore = mk(72, 84, (g) => { g.translate(36, 52); pad(g, 26, '#4a3a5a', '#1a1222');
    for (let k = 0; k < 3; k++) { const a = k / 3 * TAU - Math.PI / 2, x = Math.cos(a) * 16, y = Math.sin(a) * 12; g.fillStyle = metal(g, x - 5, y - 30, x + 5, y); g.fillRect(x - 4, y - 26, 8, 26); g.strokeStyle = '#111'; g.lineWidth = 1.2; g.strokeRect(x - 4, y - 26, 8, 26); }
    g.fillStyle = rg(g, 0, -22, 2, 16, [[0, '#ffffff'], [0.3, '#d8a8ff'], [0.7, '#8a3ad8'], [1, 'rgba(60,20,100,0)']]); g.beginPath(); g.arc(0, -22, 16, 0, TAU); g.fill();
    g.strokeStyle = '#c8913a'; g.lineWidth = 2.5; g.beginPath(); g.ellipse(0, -22, 18, 6, 0, 0, TAU); g.stroke(); });
  Object.assign(HEAD, { medbay: { s: 'medbay', px: 32, py: 40 }, depot: { s: 'depot', px: 35, py: 36, nobase: true }, hangar: { s: 'hangar', px: 33, py: 40 }, pwrcore: { s: 'pwrcore', px: 36, py: 52 } });
  Object.assign(SUP, { medbay: 1, hangar: 1, pwrcore: 1 });
  for (const k of ['wallF', 'wallC', 'wallB']) SPR[k] = SPR.walls[k][10];
}
// 시설 위 효과 (drawAdvStruct 에서 호출)
function drawFacilityFx(c, s) {
  if (s.type === 'medbay' && s._heal) { c.globalCompositeOperation = 'lighter'; glow(c, s.x, s.y - 14, 18 + Math.sin(G.t * 6) * 4, 'rgba(124,255,154,0.45)'); c.globalCompositeOperation = 'source-over'; }
  if (s.type === 'depot' && s._pull) { const k = (G.t * 1.5) % 1; c.strokeStyle = `rgba(255,211,106,${0.4 * (1 - k)})`; c.lineWidth = 2; c.beginPath(); c.arc(s.x, s.y, 30 + k * 60, 0, TAU); c.stroke(); }
  if (s.type === 'hangar' && s._shot && s._shot.t > 0) { s._shot.t -= 1 / 60; c.strokeStyle = 'rgba(232,251,255,0.85)'; c.lineWidth = 2; c.beginPath(); c.moveTo(s.x, s.y - 16); c.lineTo(s._shot.x, s._shot.y); c.stroke(); }
  if (s.type === 'pwrcore') { c.globalCompositeOperation = 'lighter'; glow(c, s.x, s.y - 22, 28 + Math.sin(G.t * 3 + s.id) * 5, 'rgba(194,122,255,0.55)'); c.globalCompositeOperation = 'source-over'; }
}
function drawWallFx(c, s) {
  if (s.type === 'wallF' && s._pw) { c.globalCompositeOperation = 'lighter'; glow(c, s.x, s.y, 12 + Math.sin(G.t * 8 + s.id) * 3, 'rgba(255,120,40,0.5)'); c.globalCompositeOperation = 'source-over'; }
  else if (s.type === 'wallC') { c.globalCompositeOperation = 'lighter'; glow(c, s.x, s.y, s._pw ? 13 : 8, 'rgba(180,235,255,0.45)'); c.globalCompositeOperation = 'source-over'; }
  else if (s.type === 'wallB') { c.fillStyle = '#7a9a44'; for (let i = 0; i < 3; i++) { const a = s.id * 1.7 + i * 2.1; c.beginPath(); c.arc(s.x + Math.cos(a) * 11, s.y + Math.sin(a) * 11, 3, 0, TAU); c.fill(); } if (s.mod === 'thorn') { c.strokeStyle = '#d9e0a0'; c.lineWidth = 1.5; for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.4; c.beginPath(); c.moveTo(s.x + Math.cos(a) * 12, s.y + Math.sin(a) * 12); c.lineTo(s.x + Math.cos(a) * 19, s.y + Math.sin(a) * 19); c.stroke(); } } }
}
// ---------- 고급 시설 건설 칸 (O) ----------
function cycleAdv() {
  if (G.dg) return;
  const avail = ADV_ORDER.filter(k => S.unlocks[k]);
  if (!avail.length) { notify('고급 시설 설계도가 없다 — 폐허 · 던전 · 정예 · 보스에게서 설계도를 얻어 본진에서 등록하라.', 'warn'); return; }
  if (G.build && STRUCTS[G.build.k].adv) { const i = avail.indexOf(G.build.k); G.advType = avail[(i + 1) % avail.length]; G.build = null; }
  else G.advType = avail.includes(G.advType) ? G.advType : avail[0];
  selectBuild(G.advType); refreshAdvSlot();
}
function refreshAdvSlot() {
  const avail = ADV_ORDER.filter(k => S.unlocks[k]);
  const k = avail.includes(G.advType) ? G.advType : (avail[0] || 'rocket'), b = $('b_advslot'); if (!b || b.dataset.k === k) return;
  b.dataset.k = k; const d = STRUCTS[k];
  b.querySelector('.ic').innerHTML = ''; b.querySelector('.ic').appendChild(iconCanvas(k, 36));
  b.querySelector('.nm').textContent = d.name; b.querySelector('.ct').textContent = d.cost; b.title = `${d.name} — ${d.role}\n${d.desc}\nO: 고급 시설 종류 전환 (해금 ${avail.length}/${ADV_ORDER.length})`;
}
