'use strict';
// ============================================================
// 떠돌이 상단 — 1장부터 아군·중립 영토를 돌아다니는 증기 마차 상인.
// 머무는 동안 [F] 로 거래: 자원 교환 · 설계도 · 유물 · 보급품 · 지도 조각(숨겨진 던전 위치)
// ============================================================
const MERCH_STAY = 200, MERCH_AWAY = [260, 380];
CHARACTERS.mura = { name: '무라', col: '#e0b070', role: '떠돌이 상단의 우두머리. 증기 마차로 황무지를 떠돈다. 값만 맞으면 무엇이든 판다 — 비밀까지도.' };
const RES_PRICE = { alloy: [14, 6], crystal: [22, 10], bio: [18, 8] }; // [구매가, 판매가] 고철

function merchantNormalize() {
  S.merchant = Object.assign({ state: 'away', t: 150, visit: 0, sec: -1, x: 0, y: 0, stock: null, met: false }, S.merchant || {});
}
function merchDiscount() { return S.story && S.story.faction === 'ember' ? 0.9 : 1; }
function mPrice(v) { return Math.max(1, Math.round(v * merchDiscount())); }
function genStock(visit) {
  const rng = mulberry32((S.seed ^ (visit * 7919 + 13)) >>> 0), pickR = a => a[Math.floor(rng() * a.length)];
  const st = { res: { alloy: 10, crystal: 8, bio: 8 }, sold: {}, items: [] };
  // 설계도는 실제 아이템으로 판다 (본진에서 등록해야 해금)
  const bps = ['tesla', 'mortar', 'frost', 'wallR', 'wallE', 'rocket', 'prism', 'harpoon', 'sonic', 'mender', 'minelayer', 'wallF', 'wallC', 'wallB', 'medbay', 'depot', 'hangar', 'pwrcore'].filter(k => STRUCTS[k] && !S.unlocks[k]);
  for (let i = 0; i < 2 && bps.length; i++) { const k = bps.splice(Math.floor(rng() * bps.length), 1)[0]; st.items.push({ id: 'bp:' + k, kind: 'bp', k, name: `설계도: ${STRUCTS[k].name}`, desc: STRUCTS[k].role + ' — 본진에서 등록하면 영구 해금', cost: { scrap: STRUCTS[k].adv ? 300 : 220, crystal: 2 }, n: 1 }); }
  // 장비 1점 (개량~희귀)
  const gid = pickR(FA_ORDER.filter(x => x !== 'rem870')); // 실총 (등급 없음). 마법 장비는 팔지 않는다 (공명 단조 전용)
  st.items.push({ id: 'gear', kind: 'gear', k: gid, r: 0, name: `무기: ${FA_MODEL[gid].name}`, desc: GUN[gid].desc, cost: { scrap: 240, alloy: 3 }, n: 1 });
  // 총기 부품 2점
  const pp = Object.keys(FA_PART).filter(k => !/_std$|_145$/.test(k));
  for (let i = 0; i < 2; i++) { const k = pickR(pp); if (st.items.some(x => x.k === k)) continue; st.items.push({ id: 'fpart:' + k, kind: 'fpart', k, name: `부품: ${FA_PART[k].name}`, desc: `${FA_SLOT_NAME[FA_PART[k].slot]} — ${faFxText(FA_PART[k])}`, cost: { scrap: 110 + (FA_PART[k].slot === 'optic' || FA_PART[k].slot === 'muzzle' ? 50 : 0) }, n: 1 }); }
  st.items.push({ id: 'ammo', kind: 'ammo', name: '탄약 상자', desc: '소구경 보통탄 60 · 12게이지 벅샷 20 · 대구경 보통탄 30 · 특수 화기탄 6', cost: { scrap: 90 }, n: 2 });
  const rel = Object.keys(RELICS).filter(r => !S.relics.includes(r));
  if (rel.length) { const r = pickR(rel); st.items.push({ id: 'relic:' + r, kind: 'relic', k: r, name: `유물: ${RELICS[r].name}`, desc: RELICS[r].desc, cost: { scrap: 420, crystal: 6 }, n: 1 }); }
  st.items.push({ id: 'part', kind: 'part', name: '요새 강화 부품', desc: '요새 업그레이드 1회에 고철 대신 쓴다.', cost: { scrap: 260, alloy: 3 }, n: 1 });
  st.items.push({ id: 'repkit', kind: 'repkit', name: '수리 키트', desc: '지휘관 반경 700 안의 모든 시설·방벽 체력 +40% (파괴된 시설은 제외).', cost: { scrap: 80 }, n: 3 });
  st.items.push({ id: 'medkit', kind: 'medkit', name: '의료 상자', desc: '부상·치료 중인 주민과 동료를 즉시 회복시킨다.', cost: { scrap: 60, bio: 2 }, n: 2 });
  st.items.push({ id: 'map', kind: 'map', name: '지도 조각', desc: '아직 찾지 못한 숨겨진 던전 하나의 위치를 알려준다. 없으면 미탐사 영토 하나를 공개.', cost: { scrap: 140, crystal: 1 }, n: 1 });
  return st;
}
function merchantSpot() {
  const P = S.player;
  const cand = S.sectors.map((s, i) => i).filter(i => S.sectors[i].seen && S.sectors[i].owner !== 'enemy' && S.sectors[i].owner !== 'sea' && i !== CORE_SECTOR);
  if (!cand.length) return null;
  cand.sort((a, b) => { const ca = sectorCenter(a), cb = sectorCenter(b); return d2(ca.x, ca.y, P.x, P.y) - d2(cb.x, cb.y, P.x, P.y); });
  const pool = cand.slice(0, 4), sec = pool[Math.floor(Math.random() * pool.length)], c = sectorCenter(sec);
  for (let t = 0; t < 60; t++) {
    const x = c.x + rand(-650, 650), y = c.y + rand(-650, 650);
    if (navAt(x, y) !== 0 || navAt(x + 60, y) !== 0 || navAt(x - 60, y) !== 0 || hazAt(x, y, 80)) continue;
    if (S.sectors[sec].nests.some(n => n.alive && d2(n.x, n.y, x, y) < 500 * 500)) continue;
    if (d2(x, y, S.fortress.x, S.fortress.y) < 350 * 350) continue;
    return { sec, x, y };
  }
  return null;
}
function updateMerchant(dt) {
  const M = S.merchant;
  if (!S.story || S.story.ch < 1) return;
  M.t -= dt;
  if (M.state === 'away' && M.t <= 0) {
    const sp = merchantSpot(); if (!sp) { M.t = 30; return; }
    M.state = 'here'; M.t = MERCH_STAY; M.sec = sp.sec; M.x = sp.x; M.y = sp.y; M.visit++; M.stock = genStock(M.visit);
    logEvent(`떠돌이 상단 도착: ${SECTORS[sp.sec].name} — ${MERCH_STAY}초간 머문다.`, 'good');
    if (!M.met) { M.met = true; radio('mura', '어이, 거기 걸어 다니는 요새 양반! 무라 상단이오. 고철만 있으면 뭐든 구해다 드리지. 소문, 길, 숨겨진 굴까지도.'); }
    else radio('mura', `무라 상단이 ${SECTORS[sp.sec].name}에 마차를 세웠소. 오래 있진 않을 거요.`);
  } else if (M.state === 'here') {
    pushEvent('merchant', `떠돌이 상단 — ${SECTORS[M.sec].name} (${Math.ceil(M.t)}초 남음)`, M.x, M.y, 2);
    if (M.t <= 0) { M.state = 'away'; M.t = rand(MERCH_AWAY[0], MERCH_AWAY[1]); M.stock = null; if (G.shopOpen) closeShop(); logEvent('떠돌이 상단이 떠났다.', 'info'); }
  }
}
// ---------- 거래 ----------
function payOK(c) { if (S.scrap < (c.scrap ? mPrice(c.scrap) : 0)) return false; for (const k of RES_ORDER) if (c[k] && (S.res[k] || 0) < c[k]) return false; return true; }
function pay(c) { if (c.scrap) S.scrap -= mPrice(c.scrap); for (const k of RES_ORDER) if (c[k]) S.res[k] -= c[k]; }
function costStr(c) { return [c.scrap ? `고철 ${mPrice(c.scrap)}` : '', ...RES_ORDER.filter(k => c[k]).map(k => `${RES[k].name} ${c[k]}`)].filter(Boolean).join(' · '); }
function shopBuyRes(k, n) {
  const M = S.merchant, st = M.stock, c = mPrice(RES_PRICE[k][0]) * n;
  if (st.res[k] < n) return notify('상단의 재고가 부족하다.', 'warn');
  if (S.scrap < c) return notify('고철이 부족하다.', 'warn');
  S.scrap -= c; st.res[k] -= n; addRes(k, n); SFX.play('pick');
}
function shopSellRes(k, n) {
  if ((S.res[k] || 0) < n) return notify(`${RES[k].name}이(가) 부족하다.`, 'warn');
  S.res[k] -= n; S.scrap += RES_PRICE[k][1] * n; SFX.play('pick');
}
function shopBuyItem(id) {
  const st = S.merchant.stock, it = st.items.find(x => x.id === id); if (!it || it.n <= 0) return;
  if (!payOK(it.cost)) return notify('대가가 부족하다.', 'warn');
  const P = S.player;
  if (it.kind === 'bp') { if (S.unlocks[it.k]) return notify('이미 가진 설계도다.', 'info'); if (!bagAdd(newItem('bp', 'struct:' + it.k, 2, { raw: false, src: '떠돌이 상단' }))) return notify('가방이 가득 찼다.', 'warn'); notify('설계도 구매 — 본진(요새 근처)에서 [Tab] 인벤토리로 등록하라.', 'info'); }
  if (it.kind === 'gear') { const g = newItem('wpn', it.k, it.r, { raw: false, src: '떠돌이 상단' }); if (isFA(g)) g.mag = 0; if (!bagAdd(g)) return notify('가방이 가득 찼다.', 'warn'); }
  if (it.kind === 'fpart') { if (!bagAdd(faPartItem(it.k, { raw: false, src: '떠돌이 상단' }))) return notify('가방이 가득 찼다.', 'warn'); }
  if (it.kind === 'ammo') { const A = S.inv.ammo; A.light += 60; A.shell += 20; A.heavy += 30; A.special += 6; refreshAmmoHud(); }
  if (it.kind === 'relic') { if (S.relics.includes(it.k)) return; S.relics.push(it.k); refreshStats(); }
  if (it.kind === 'part') S.parts = (S.parts || 0) + 1;
  if (it.kind === 'repkit') { let n = 0; for (const s of S.structs) if (!s.wreck && d2(s.x, s.y, P.x, P.y) < 700 * 700) { const m = structMaxHp(s); if (s.hp < m) { s.hp = Math.min(m, s.hp + m * 0.4); n++; addFx('ring', s.x, s.y, 26, '#7cd67c'); } } if (!n) return notify('근처에 손상된 시설이 없다.', 'info'); }
  if (it.kind === 'medkit') { let n = 0; for (const r of S.colony.residents) if (r.state === 'injured' || r.state === 'healing') { r.injT = 0.01; n++; } if (!n) return notify('부상당한 주민이 없다.', 'info'); }
  if (it.kind === 'map') {
    const d = DUNGEONS.find(x => !S.dungeon.found[x.id] && dungeonPoi(x.id));
    if (d) { const p = dungeonPoi(d.id); S.dungeon.found[d.id] = true; revealCircle(p.x, p.y, 500); trackTarget(p.x, p.y, d.name, false); logEvent(`지도 조각 해독: 숨겨진 던전 「${d.name}」 위치 확인 (${SECTORS[p.sec].name})`, 'good'); radio('mura', `그 표시 말이오? ${SECTORS[p.sec].name}의 땅 밑에 뭔가 있다더군. 살아서 나오면 이야기나 들려주시오.`); }
    else { const P0 = pWorld(), un = S.sectors.map((s, i) => i).filter(i => !S.sectors[i].seen && S.sectors[i].owner !== 'sea' && Math.abs(sectorCenter(i).x - P0.x) < 40 * SECT && Math.abs(sectorCenter(i).y - P0.y) < 40 * SECT); if (un.length) { const i = pick(un); revealSector(i); logEvent(`지도 조각: ${SECTORS[i].name}의 지형을 알아냈다.`, 'good'); } else return notify('더 알아낼 것이 없다.', 'info'); }
  }
  pay(it.cost); it.n--; SFX.play('level'); notify(`구매: ${it.name}`, 'good'); saveGame(true);
}
function openShop() { if (S.merchant.state !== 'here') return; G.shopOpen = true; meet('mura'); renderShop(); $('shop').classList.add('show'); }
function closeShop() { G.shopOpen = false; $('shop').classList.remove('show'); }
function renderShop() {
  const M = S.merchant, st = M.stock; if (!st) return closeShop();
  let h = `<p class="dsc">${Math.ceil(M.t)}초 후 떠난다 · 고철 <b style="color:var(--gold)">${Math.floor(S.scrap)}</b> · ${RES_ORDER.map(k => `${RES[k].name} <b style="color:${RES[k].col}">${Math.floor(S.res[k])}</b>`).join(' · ')}${merchDiscount() < 1 ? ' · <b style="color:#ff9a5a">잔불 연합 할인 10%</b>' : ''}</p>`;
  h += '<h4>자원 교환</h4><table class="ctab"><tr><th>자원</th><th>상단 재고</th><th>구매 (고철)</th><th>판매 (고철)</th></tr>';
  for (const k of RES_ORDER) h += `<tr><td><b style="color:${RES[k].col}">${RES[k].name}</b></td><td>${st.res[k]}</td><td><button class="btn sm" data-buy="${k}" data-n="1">1개 ${mPrice(RES_PRICE[k][0])}</button> <button class="btn sm" data-buy="${k}" data-n="5">5개 ${mPrice(RES_PRICE[k][0]) * 5}</button></td><td><button class="btn sm" data-sell="${k}" data-n="1">1개 +${RES_PRICE[k][1]}</button> <button class="btn sm" data-sell="${k}" data-n="5">5개 +${RES_PRICE[k][1] * 5}</button></td></tr>`;
  h += '</table><h4>상품</h4><div class="rgrid">';
  for (const it of st.items) h += `<button class="rnode ${it.n > 0 ? 'open' : 'done'}" data-item="${it.id}" ${it.n <= 0 || !payOK(it.cost) ? 'disabled' : ''}><b>${esc(it.name)}</b><em>${esc(it.desc)}</em><span class="rcs"><span class="rc" style="--c:#ffd36a">${costStr(it.cost)}</span> <span class="rc" style="--c:#a8998a">${it.n > 0 ? '재고 ' + it.n : '품절'}</span></span></button>`;
  h += '</div>';
  $('sbody').innerHTML = h;
  $('sbody').querySelectorAll('[data-buy]').forEach(b => b.onclick = () => { shopBuyRes(b.dataset.buy, +b.dataset.n); renderShop(); });
  $('sbody').querySelectorAll('[data-sell]').forEach(b => b.onclick = () => { shopSellRes(b.dataset.sell, +b.dataset.n); renderShop(); });
  $('sbody').querySelectorAll('[data-item]').forEach(b => b.onclick = () => { shopBuyItem(b.dataset.item); renderShop(); });
}
// ---------- 그리기 ----------
function buildMerchantSprites() {
  SPR.wagon = mk(150, 110, (g) => { g.translate(75, 60);
    g.fillStyle = 'rgba(0,0,0,0.4)'; g.beginPath(); g.ellipse(6, 30, 66, 18, 0, 0, TAU); g.fill();
    for (const [x, y] of [[-40, 26], [36, 26], [-40, -22], [36, -22]]) { g.fillStyle = '#1e1a16'; g.beginPath(); g.ellipse(x, y, 13, 6, 0, 0, TAU); g.fill(); g.strokeStyle = '#c8913a'; g.lineWidth = 2; g.stroke(); }
    g.fillStyle = lg(g, -55, -24, 55, 24, [[0, '#7a5a3a'], [1, '#3a2814']]); g.beginPath(); g.roundRect(-56, -22, 104, 46, 6); g.fill(); g.strokeStyle = '#1a1008'; g.lineWidth = 2; g.stroke();
    // 천막 지붕
    g.fillStyle = lg(g, -50, -30, 50, 20, [[0, '#c84a2a'], [0.5, '#e8b060'], [1, '#8a2a18']]); g.beginPath(); g.moveTo(-52, -20); g.quadraticCurveTo(-4, -46, 44, -20); g.lineTo(44, 14); g.quadraticCurveTo(-4, -8, -52, 14); g.closePath(); g.fill(); g.strokeStyle = '#3a1408'; g.lineWidth = 1.5; g.stroke();
    g.strokeStyle = 'rgba(255,240,200,0.5)'; g.lineWidth = 1.2; for (let i = -3; i <= 3; i++) { g.beginPath(); g.moveTo(-4 + i * 14, -32 + Math.abs(i) * 2.5); g.lineTo(-4 + i * 14, 4 + Math.abs(i) * 1.5); g.stroke(); }
    // 보일러 + 굴뚝
    g.fillStyle = lg(g, 46, -16, 64, 16, [[0, '#8a949c'], [1, '#2a3036']]); g.beginPath(); g.roundRect(46, -16, 18, 32, 5); g.fill(); g.strokeStyle = '#111'; g.lineWidth = 1.2; g.stroke();
    g.fillStyle = '#2a2c2e'; g.fillRect(52, -30, 7, 16); g.fillStyle = '#c8913a'; g.fillRect(51, -18, 9, 3);
    g.fillStyle = rg(g, 55, 4, 0, 6, [[0, '#fff2b0'], [1, '#ff7a2a']]); g.beginPath(); g.arc(55, 4, 3.5, 0, TAU); g.fill();
    // 짐
    g.fillStyle = '#6a4a2a'; g.fillRect(-50, 16, 16, 12); g.fillStyle = '#4a5a3a'; g.fillRect(-30, 18, 14, 10); g.strokeStyle = '#1a1008'; g.strokeRect(-50, 16, 16, 12); g.strokeRect(-30, 18, 14, 10);
  });
}
function drawMerchant(c, v) {
  const M = S.merchant; if (M.state !== 'here' || G.dg) return;
  if (M.x < v.x0 - 200 || M.x > v.x1 + 200 || M.y < v.y0 - 200 || M.y > v.y1 + 200) return;
  spr(c, SPR.wagon, M.x, M.y);
  if (Math.random() < 0.08) addFx('smoke', M.x + 55, M.y - 34, 8, 'rgba(120,110,100,0.5)');
  drawResident(c, { id: 11 }, M.x - 20, M.y + 50, Math.atan2(S.player.y - M.y, S.player.x - M.x), false, 'merchant');
  c.globalCompositeOperation = 'lighter'; glow(c, M.x - 58, M.y + 4, 30 + Math.sin(G.t * 6) * 3, 'rgba(255,190,90,0.55)'); c.globalCompositeOperation = 'source-over';
  c.fillStyle = '#ffd36a'; c.fillRect(M.x - 60, M.y - 4, 4, 10);
  c.font = 'bold 12px "Noto Sans KR",sans-serif'; c.textAlign = 'center'; c.lineWidth = 3; c.strokeStyle = 'rgba(0,0,0,0.8)'; c.strokeText('무라 상단', M.x, M.y - 52); c.fillStyle = '#e0b070'; c.fillText('무라 상단', M.x, M.y - 52);
}
