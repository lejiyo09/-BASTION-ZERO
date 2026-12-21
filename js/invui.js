'use strict';
// ============================================================
// 인벤토리 (Tab) · 제작 화면 · 탄약/빠른 사용 HUD · 키 설정
// 인벤토리는 세계를 멈추지 않는다 (열린 동안 사격만 막힌다)
// ============================================================
G.invSel = null; G.invOpen = false; G.craftOpen = false; G.craftSt = null;
function openInv() { if (!S || G.title) return; G.invOpen = true; G.invSel = G.invSel || null; renderInv(); $('inv').classList.add('show'); G.firing = false; }
function closeInv() { G.invOpen = false; $('inv').classList.remove('show'); }
function toggleInv() { G.invOpen ? closeInv() : openInv(); }

function rarityTag(it) { if (isFA(it)) return `<span class="rtag" style="--c:#c8b48a">${FA_CAT_NAME[FA_MODEL[it.b].cat]}</span>`; if (it.k === 'fpart') return `<span class="rtag" style="--c:#c8b48a">${FA_SLOT_NAME[FA_PART[it.b].slot]}</span>`; return `<span class="rtag" style="--c:${it.k === 'bp' ? '#6ab0ff' : itemCol(it)}">${it.k === 'bp' ? '설계도' : (it.k === 'med' || it.k === 'thr' || it.k === 'mod' || it.k === 'tmod') ? KIND_NAME[it.k] : RARITY[it.r].name}</span>`; }
function cellHtml(it, loc) {
  if (!it) return `<div class="icell empty" data-loc="${loc}"></div>`;
  const durLow = it.dur !== undefined && it.dur <= 30;
  return `<div class="icell r${it.k === 'bp' ? 'b' : it.r || 0}${G.invSel === it.uid ? ' sel' : ''}${invMulti().has(it.uid) ? ' msel' : ''}${it.raw ? ' raw' : ''}" data-uid="${it.uid}" title="${esc(itemName(it))}"><canvas data-ic="${it.uid}"></canvas>${it.n > 1 ? `<b class="cn">${it.n}</b>` : ''}${it.dur !== undefined ? `<i class="cd2${durLow ? ' low' : ''}" style="width:${Math.max(0, it.dur)}%"></i>` : ''}${it.raw ? '<em class="rw">미반출</em>' : ''}</div>`;
}
function paintIcons(root) {
  root.querySelectorAll('canvas[data-ic]').forEach(cv => {
    const f = findItem(+cv.dataset.ic) || (G._shopItems && G._shopItems[cv.dataset.ic] ? { it: G._shopItems[cv.dataset.ic] } : null); if (!f) return;
    const src = itemIcon(f.it, 40); cv.width = 40; cv.height = 40; cv.getContext('2d').drawImage(src, 0, 0, 40, 40);
  });
}
function slotHtml(label, it, loc, extra) {
  return `<div class="eslot"><small>${label}${extra || ''}</small>${cellHtml(it, loc)}<span class="enm" style="color:${it ? itemCol(it) : '#6a5a4a'}">${it ? esc(itemName(it)) : '비어 있음'}</span></div>`;
}
function renderInv() {
  if (!G.invOpen || !S || !S.inv) return;
  const I = S.inv, cap = bagCap(), safe = inSafeZone();
  let h = `<div class="ihead"><h2>장비 · 가방</h2><span class="isub">${safe ? '<b class="ok">안전 지대</b> — 가방 물건이 자동으로 반출 처리되고, 보관함을 쓸 수 있다.' : '<b class="warn">원정 중</b> — 쓰러지면 <u>미반출</u> 물건은 그 자리에 떨어진다(가방 회수 가능). 보호 슬롯 1칸은 지켜진다.'}</span><button class="btn" id="invclose">닫기 (${keyLabel(KEYMAP.inv)})</button></div>
  <div class="igrid"><div class="icol">
    <h4>활성 무기 <small>휠: 손 전환 · 손에 든 총이 좌클릭</small></h4>
    <div class="eslots">${slotHtml('무기 1', I.eq.w[0], 'w0', I.hand === 0 ? ' ✋' : '')}${slotHtml('무기 2', I.eq.w[1], 'w1', I.hand === 1 ? ' ✋' : '')}</div>
    <h4>장비</h4>
    <div class="eslots">${slotHtml('방어구', I.eq.armor, 'armor')}${slotHtml('배낭', I.eq.pack, 'pack')}${slotHtml('보호 슬롯', I.safe, 'safe')}</div>
    <h4>빠른 사용</h4>
    <div class="qrow"><span>[${keyLabel(KEYMAP.med)}] 회복</span><b>${MEDS[I.q.med].name} ×${countItem('med', I.q.med)}</b></div>
    <div class="qrow"><span>[${keyLabel(KEYMAP.thr)}] 투척</span><b>${THROWS[I.q.thr].name} ×${countItem('thr', I.q.thr)}</b></div>
    <h4>탄약</h4>
    <div class="ammos">${AMMO_ORDER.map(a => `<span style="--c:${AMMO[a].col}" title="${AMMO[a].desc}">${AMMO[a].name} <b>${I.ammo[a]}</b></span>`).join('')}${Object.keys(I.ammoX || {}).filter(k => I.ammoX[k] > 0).map(k => { const A = ammoLabel('x:' + k); return `<span style="--c:${A.col}" title="특수탄 — 무기고에서 탄종을 고른다">${A.name} <b>${I.ammoX[k]}</b></span>`; }).join('')}</div>
    <h4>재료</h4>
    <div class="ammos">${Object.keys(MAT_NAME).map(k => `<span style="--c:${MAT_COL[k]}">${MAT_NAME[k]} <b>${Math.floor(matHave(k))}</b></span>`).join('')}</div>
  </div>
  <div class="icol wide"><h4>가방 <small>${I.bag.length} / ${cap}칸</small></h4><div class="bag">${Array.from({ length: cap }, (_, i) => cellHtml(I.bag[i], 'bag')).join('')}</div>
    ${safe ? `<h4>본진 보관함 <small>${I.stash.length} / ${STASH_CAP}</small></h4><div class="bag stash">${I.stash.map(it => cellHtml(it, 'stash')).join('') || '<p class="dsc">비어 있다. 제작품과 반출한 물건이 이곳에 들어온다.</p>'}</div>` : `<h4>본진 보관함 <small>${I.stash.length}개 — 요새·거점 근처에서 열람</small></h4>`}
  </div>
  <div class="icol det" id="idet">${detailHtml()}</div></div>`;
  const box = $('invbox'); box.innerHTML = h; paintIcons(box);
  $('invclose').onclick = closeInv;
  box.querySelectorAll('.icell[data-uid]').forEach(el => {
    el.onclick = ev => {
      const uid = +el.dataset.uid, M = invMulti();
      // Ctrl(⌘)+클릭: 여러 개 지정/해제 · Shift+클릭: 같은 칸 묶음에서 범위 지정 · 그냥 클릭: 하나만
      if (ev.ctrlKey || ev.metaKey) { if (!findItem(uid) || !findItem(uid).arr) return; if (!M.size && G.invSel != null && G.invSel !== uid && findItem(G.invSel) && findItem(G.invSel).arr) M.add(G.invSel); M.has(uid) ? M.delete(uid) : M.add(uid); G.invSel = uid; }
      else if (ev.shiftKey && G.invSel != null) { const a = findItem(G.invSel), b = findItem(uid); if (a && b && a.arr && a.arr === b.arr) { const [i0, i1] = [Math.min(a.i, b.i), Math.max(a.i, b.i)]; for (let i = i0; i <= i1; i++) M.add(a.arr[i].uid); } else M.add(uid); }
      else { M.clear(); G.invSel = uid; }
      renderInv();
    };
    el.ondblclick = () => { const f = findItem(+el.dataset.uid); if (f) invDefault(f); };
  });
  box.querySelectorAll('[data-ia]').forEach(b => b.onclick = () => invAct(b.dataset.ia, b.dataset.v));
}
function statLines(it) {
  const L = [];
  if (isFA(it)) return faStatLines(it);
  if (it.k === 'fpart') return faPartLines(it);
  if (it.k === 'wpn' && GUN[it.b]) {
    const d = GUN[it.b], st = gunStats(it), w = wStats(it);
    L.push(['분류', `총기 · 좌클릭 ${({ semi: '단발', auto: '연사', burst: '점사', charge: '충전 사격' })[d.mode]}`]);
    L.push(['피해', `${Math.round(d.dmg * w.mul)}${d.pellets ? ' × ' + d.pellets : ''}`]);
    L.push(['탄창', `${it.mag ?? 0} / ${st.mag} · ${AMMO[d.ammo].name} (보유 ${S.inv.ammo[d.ammo]})`]);
    L.push(['연사 간격', `${(st.cd * w.cdm).toFixed(2)}초`]); L.push(['재장전', `${st.rl.toFixed(1)}초`]);
    if (d.heat) L.push(['과열', '오래 쏘면 과열되어 잠시 사격 불가']);
  } else if (it.k === 'wpn') {
    const d = AUTO[it.b], w = wStats(it); L.push(['분류', it.forge ? '마법 장비 · 공명 단조품 (피해 ×1.5)' : '마법 장비 · 자동 공격 (단조 전 구형)']); L.push(['노리는 대상', d.target]); L.push(['피해 배율', '×' + w.mul.toFixed(2)]);
  } else if (it.k === 'arm') {
    const A = ARMORS[it.b]; L.push(['피해 감소', Math.round(A.dr * RARITY[it.r].mul * 100) + '%']); L.push(['이동', Math.round(A.spd * 100) + '%']); if (A.bag) L.push(['가방', '+' + A.bag + '칸']);
  } else if (it.k === 'med') L.push(['사용 시간', MEDS[it.b].use + '초']);
  else if (it.k === 'thr') L.push(['범위', THROWS[it.b].r]);
  if (it.dur !== undefined) L.push(['내구도', `${Math.round(it.dur)} / 100${it.dur <= 0 ? ' — 파손(성능 -35%)' : it.dur <= 30 ? ' — 성능 -15%' : ''}`]);
  if (it.k === 'wpn') { const m = mastery(it.b); L.push(['계열 숙련도', 'Lv' + m.lv + (m.evo ? ' · 진화' : '')]); }
  return L.map(([a, b]) => `<div class="row"><span>${a}</span><b>${b}</b></div>`).join('');
}
// ---------- 여러 개 지정 (Ctrl+클릭) ----------
function invMulti() { if (!G.invMulti) G.invMulti = new Set(); for (const u of [...G.invMulti]) { const f = findItem(u); if (!f || !f.arr) G.invMulti.delete(u); } return G.invMulti; }
function multiHtml(M) {
  const L = [...M].map(findItem).filter(Boolean), inBag = L.filter(f => f.loc === 'bag').length, inStash = L.filter(f => f.loc === 'stash').length, safe = inSafeZone();
  const val = {}; for (const f of L) { const v = dismantleValue(f.it); for (const k in v) val[k] = (val[k] || 0) + v[k]; }
  let h = `<h4>${L.length}개 선택됨 <small>가방 ${inBag} · 보관함 ${inStash}</small></h4><div class="mlist">${L.slice(0, 14).map(f => `<span style="color:${f.it.k === 'bp' ? '#9fd0ff' : itemCol(f.it)}">${esc(itemName(f.it))}${f.it.n > 1 ? ' ×' + f.it.n : ''}</span>`).join('')}${L.length > 14 ? `<span>…외 ${L.length - 14}개</span>` : ''}</div>`;
  h += '<p class="dsc">Ctrl+클릭: 추가/빼기 · Shift+클릭: 범위 지정 · 그냥 클릭: 선택 해제</p><div class="acts">';
  if (inBag) h += `<button data-ia="m_stash" ${safe ? '' : 'disabled'}>모두 보관함으로 <i>${inBag}</i>${safe ? '' : '<em>요새·거점 근처에서</em>'}</button>`;
  if (inStash) h += `<button data-ia="m_bag" ${safe ? '' : 'disabled'}>모두 가방으로 <i>${inStash}</i></button>`;
  h += `<button data-ia="m_drop">모두 버리기 <i>${L.length}</i></button>`;
  h += `<button data-ia="m_dis" class="danger">모두 분해 <i>${matTxt(val) || '-'}</i></button>`;
  h += `<button data-ia="m_clear">선택 해제</button></div>`;
  return h;
}
function invMultiAct(a) {
  const M = invMulti(), I = S.inv, P = S.player; let n = 0, fail = 0;
  const take = (loc) => [...M].map(findItem).filter(f => f && (!loc || f.loc === loc));
  if (a === 'm_clear') { M.clear(); return renderInv(); }
  if (a === 'm_stash') { if (!inSafeZone()) return; for (const f of take('bag')) { const g = findItem(f.it.uid); if (I.stash.length >= STASH_CAP && !(g.it.k === 'med' || g.it.k === 'thr')) { fail++; continue; } removeFound(g); g.it.raw = false; if (!bagAdd(g.it, true)) { I.bag.push(g.it); fail++; } else { n++; M.delete(g.it.uid); } } notify(`보관함으로 ${n}개 옮겼다${fail ? ` — ${fail}개는 보관함이 가득 차 남았다` : ''}.`, fail ? 'warn' : 'good'); }
  else if (a === 'm_bag') { if (!inSafeZone()) return; for (const f of take('stash')) { const g = findItem(f.it.uid); if (I.bag.length >= bagCap() && !(g.it.k === 'med' || g.it.k === 'thr')) { fail++; continue; } removeFound(g); if (!bagAdd(g.it)) { I.stash.push(g.it); fail++; } else { n++; M.delete(g.it.uid); } } notify(`가방으로 ${n}개 옮겼다${fail ? ` — ${fail}개는 가방이 가득 차 남았다` : ''}.`, fail ? 'warn' : 'good'); }
  else if (a === 'm_drop') { for (const f of take()) { const g = findItem(f.it.uid); removeFound(g); dropOwnAt(g.it, n); n++; } M.clear(); G.invSel = null; notify(`${n}개를 내려놓았다.`, 'info'); }
  else if (a === 'm_dis') {
    if (G._mdisArm !== M.size) { G._mdisArm = M.size; notify(`한 번 더 누르면 ${M.size}개를 분해한다.`, 'warn'); return renderInv(); }
    G._mdisArm = null;
    for (const f of take()) { const before = findItem(f.it.uid); dismantle(f.it.uid); if (!findItem(f.it.uid) && before) n++; }
    M.clear(); G.invSel = null; if (n > 1) notify(`${n}개 분해 완료.`, 'good');
  }
  refreshQuickHud(); refreshAmmoHud(); renderInv(); saveGame(true);
}
function detailHtml() {
  const M = invMulti(); if (M.size > 1) return multiHtml(M);
  const f = G.invSel != null && findItem(G.invSel); if (!f) return '<p class="dsc">물건을 누르면 상세 정보가 나온다. 더블클릭: 장착/사용. Ctrl+클릭: 여러 개 선택 → 한꺼번에 보관함으로 옮기기·버리기·분해.</p>';
  const it = f.it, b = itemBase(it), safe = inSafeZone();
  let h = `<div class="dhead"><canvas data-ic="${it.uid}"></canvas><div><b style="color:${it.k === 'bp' ? '#9fd0ff' : itemCol(it)}">${esc(itemName(it))}${it.n > 1 ? ' ×' + it.n : ''}</b>${rarityTag(it)}<small>${KIND_NAME[it.k]}${it.sp ? ' · 개조: ' + (GUN[it.b] || AUTO[it.b]).mods.find(m => m.id === it.sp).name : ''}</small></div></div>`;
  if (it.k === 'bp') { const [k, bid] = it.b.split(':'); if (k === 'wpn' && AUTO[bid]) h += `<p class="dsc" style="color:#ff7ad9">✦ 마법 장비 설계도 — 등록 후 무기 제작소에서 <b>공명 단조</b>(연구 「공명 단조술」 + 마력 정수 ${forgeCost(bid).ess} 등)로만 만들 수 있다. 이미 등록했다면 등록 시 분해되어 마력 정수 3을 준다.</p>`; h += `<p class="dsc">${BP_KIND_NAME[k]} 설계도. 본진(요새 근처)이나 연구소 옆에서 등록하면 ${k === 'struct' ? '연구소에 도면이 올라가고, 연구 화면 [T] 에서 「도면 해석」을 마치면 건설할 수 있다' : '영구히 제작할 수 있다'}.${bpKnown(it.b) ? ' <b class="warn">이미 등록됨 — 등록하면 고철 40으로 분석된다.</b>' : ''}</p>`; }
  else h += `<p class="dsc">${b.desc || ''}</p>`;
  h += statLines(it);
  if (it.aff && it.aff.length) h += `<div class="affs">${it.aff.map(a => `<span>◆ ${AFFIX[a.id].name(a.v)}</span>`).join('')}</div>`;
  if (it.k === 'wpn' && !isFA(it)) h += `<div class="row"><span>모듈</span><b>${(it.mods || []).map(m => MODULES[m].name).join(', ') || '없음'} (${(it.mods || []).length}/${modSlots(it)}칸)</b></div>`;
  h += `<div class="row"><span>출처</span><b>${esc(it.src || '?')} · ${fmtTime(it.t)}</b></div>`;
  if (it.raw) h += `<p class="dsc warn">미반출 — 안전 지대(요새·가동 거점 근처)로 가져가면 확정된다.</p>`;
  h += '<div class="acts">';
  const inEq = f.loc[0] === 'w' || f.loc === 'armor' || f.loc === 'pack';
  if (isFA(it) || it.k === 'fpart') h += `<button data-ia="armory">무기고 [${keyLabel(KEYMAP.armory)}]</button>`;
  if (it.k === 'wpn' && !inEq) h += `<button data-ia="eq" data-v="0">무기 1에 장착</button><button data-ia="eq" data-v="1">무기 2에 장착</button>`;
  if (it.k === 'wpn' && (f.loc === 'w0' || f.loc === 'w1')) h += `<button data-ia="hand">손에 들기</button><button data-ia="uneq">가방으로 내리기</button>`;
  if ((it.k === 'arm' || it.k === 'pack') && !inEq) h += `<button data-ia="eq">장착</button>`;
  if ((it.k === 'arm' || it.k === 'pack') && inEq) h += `<button data-ia="uneq">벗기</button>`;
  if (it.k === 'med') h += `<button data-ia="eq">빠른 사용 지정</button><button data-ia="use">지금 사용</button>`;
  if (it.k === 'thr') h += `<button data-ia="eq">빠른 투척 지정</button>`;
  if (it.k === 'bp') h += `<button data-ia="reg" ${canRegisterHere() ? '' : 'disabled'}>설계도 등록${canRegisterHere() ? '' : ' (본진에서)'}</button>`;
  if (f.loc === 'bag' && !I_safeFull()) h += `<button data-ia="safe">보호 슬롯으로</button>`;
  if (f.loc === 'safe') h += `<button data-ia="unsafe">가방으로</button>`;
  if (f.loc === 'bag' && safe) h += `<button data-ia="tostash">보관함으로</button>`;
  if (f.loc === 'stash') h += `<button data-ia="tobag">가방으로</button>`;
  const rc = repairCostItem(it); if (rc) h += `<button data-ia="repair">수리 <i>${matTxt(rc)}</i></button>`;
  if (f.arr) { h += `<button data-ia="drop">버리기</button>`; const v = dismantleValue(it); h += `<button data-ia="dis" class="danger">분해 <i>${matTxt(v)}</i></button>`; }
  return h + '</div>';
}
const I_safeFull = () => !!S.inv.safe;
const matTxt = c => Object.keys(c).filter(k => c[k]).map(k => MAT_NAME[k] + ' ' + c[k]).join(' · ');
function fmtTime(t) { t = Math.floor(t || 0); const m = Math.floor(t / 60); return m >= 60 ? `${Math.floor(m / 60)}시간 ${m % 60}분` : `${m}분`; }
function invDefault(f) {
  const it = f.it;
  if (it.k === 'bp') return registerBp(it.uid);
  if (it.k === 'med' && f.arr) { S.inv.q.med = it.b; useMed(); return renderInv(); }
  if (['wpn', 'arm', 'pack', 'med', 'thr'].includes(it.k) && !(f.loc[0] === 'w' || f.loc === 'armor' || f.loc === 'pack')) return equipFrom(it.uid);
}
function invAct(a, v) {
  if (a.startsWith('m_')) return invMultiAct(a);
  const f = findItem(G.invSel); if (!f) return; const it = f.it, I = S.inv, P = S.player;
  switch (a) {
    case 'eq': equipFrom(it.uid, v !== undefined ? +v : undefined); break;
    case 'uneq': unequip(f.loc); break;
    case 'hand': { const s = +f.loc[1]; if (I.hand !== s) { I.hand = s; P._swap = equipSwapCost(); P._rl = null; refreshWeaponHud(); } break; }
    case 'use': I.q.med = it.b; useMed(); break;
    case 'reg': registerBp(it.uid); return;
    case 'armory': openArmory(isFA(it) ? it.uid : null); return;
    case 'safe': if (I.safe) return; removeFound(f); I.safe = it; notify(`보호 슬롯: ${itemName(it)} — 쓰러져도 잃지 않는다.`, 'good'); break;
    case 'unsafe': if (!bagAdd(it)) return notify('가방이 가득 찼다.', 'warn'); I.safe = null; break;
    case 'tostash': if (!inSafeZone()) return; removeFound(f); it.raw = false; if (!bagAdd(it, true)) { I.bag.push(it); notify('보관함이 가득 찼다.', 'warn'); } break;
    case 'tobag': if (!inSafeZone()) return; if (I.bag.length >= bagCap() && !((it.k === 'med' || it.k === 'thr'))) return notify('가방이 가득 찼다.', 'warn'); removeFound(f); if (!bagAdd(it)) { I.stash.push(it); notify('가방이 가득 찼다.', 'warn'); } break;
    case 'repair': repairItem(it.uid); break;
    case 'drop': removeFound(f); dropOwnAt(it, 0); G.invSel = null; notify(`${itemName(it)}을(를) 내려놓았다.`, 'info'); break;
    case 'dis': if (G._disArm !== it.uid) { G._disArm = it.uid; notify('한 번 더 누르면 분해한다.', 'warn'); return; } G._disArm = null; dismantle(it.uid); G.invSel = null; break;
  }
  refreshQuickHud(); refreshAmmoHud(); renderInv(); saveGame(true);
}

// ---------- 제작 화면 (작업 시설 [F] → 제작) ----------
function openCraft(s) { G.craftOpen = true; G.craftSt = s; G.craftTab = G.craftTab || 'wpn'; closePanel(); renderCraft(); $('craft').classList.add('show'); G.firing = false; }
function closeCraft() { G.craftOpen = false; G.craftSt = null; $('craft').classList.remove('show'); }
function bpRow(tg, cost, act, extra, disabled) {
  const [k, id] = tg.split(':'), known = craftKnown(tg) || (k === 'tmod' && S.bpReg[tg]);
  const icon = { k, b: id, r: 1 };
  return `<div class="crow${known ? '' : ' locked'}"><canvas data-ci="${k}:${id}"></canvas><div><b>${esc(bpName(tg))}</b><small>${esc((itemBase(icon).desc || '').slice(0, 70))}</small><div class="rcs">${known ? matHtml(cost) : '<span class="rc no" style="--c:#888">설계도 미등록 — 보스·던전·탐색에서 획득</span>'}</div></div><button data-ca="${act}" data-v="${tg}" ${!known || disabled || !matOk(cost) ? 'disabled' : ''}>${extra}</button></div>`;
}
function renderCraft() {
  if (!G.craftOpen) return; const s = G.craftSt; if (!s || !S.structs.includes(s)) return closeCraft();
  const d = STRUCTS[s.type], pw = prodPowered(s);
  let h = `<div class="ihead"><h2>${d.name} <small>Lv${s.lv}${s.mod ? ' · ' + d.mods.find(m => m.id === s.mod).name : ''}</small></h2><span class="isub">${pw ? '<b class="ok">동력 공급 중</b>' : '<b class="warn">동력 없음 — 발전기 범위 안에 두어야 작동한다</b>'} · 재료: ${Object.keys(MAT_NAME).map(k => `<span style="color:${MAT_COL[k]}">${MAT_NAME[k]} ${Math.floor(matHave(k))}</span>`).join(' · ')}</span><button class="btn" id="crclose">닫기</button></div>`;
  if (s.type === 'workshop') {
    const tabs = [['wpn', '무기'], ['arm', '방어구'], ['pack', '배낭'], ['mod', '장비 모듈']];
    h += `<div class="ctabs">${tabs.map(([k, n]) => `<button class="sbtn ${G.craftTab === k ? 'on' : ''}" data-ct="${k}">${n}</button>`).join('')}</div>`;
    h += `<div class="cq">대기열 ${s.q.length}/4: ${s.q.map((j, i) => `<span>${esc(bpName(j.tg))} ${i === 0 ? Math.floor(j.p / j.t * 100) + '%' : ''}</span>`).join('') || '없음'} · 제작품은 <b>본진 보관함</b>으로 · '개량' 등급, 랜덤 옵션 없음</div><div class="clist">`;
    const ids = G.craftTab === 'wpn' ? Object.keys(GUN).filter(id => !(typeof FA_LEGACY !== 'undefined' && FA_LEGACY[id])).concat(Object.keys(AUTO)) /* 실총으로 바뀐 옛 계열(증기 산탄총 등)은 목록에서 뺀다 */ : G.craftTab === 'arm' ? Object.keys(ARMORS) : G.craftTab === 'pack' ? Object.keys(PACKS) : Object.keys(MODULES);
    if (G.craftTab === 'wpn') h += `<p class="dsc" style="grid-column:1/-1">✦ <b style="color:#ff7ad9">마법 장비</b>는 떨어지지도 팔지도 않는다. 설계도를 등록하고 연구 「공명 단조술」(무기 공학)을 마친 뒤, 마력 정수 + 고급 재료로 <b>공명 단조</b>해야 한다. 단조품은 프로토타입 등급 · 랜덤 옵션 3개 · 피해 ×${FORGE_DMG}. ${forgeReady() ? '<b class="ok">단조 가능</b>' : '<b class="warn">공명 단조술 미연구</b>'} · 보유 마력 정수 ${S.res.ess || 0}</p>`;
    for (const id of ids) { const tg = G.craftTab + ':' + id, c = matScale(recipeCost(tg), s.mod === 'thrift' ? 0.75 : 1), mg = G.craftTab === 'wpn' && AUTO[id]; h += bpRow(tg, c, 'q', mg ? (forgeReady() ? `✦ 공명 단조 ${craftTime(tg)}초` : '✦ 「공명 단조술」 연구 필요') : `제작 ${craftTime(tg)}초`, !pw || (mg && !forgeReady())); }
    h += '</div>';
  } else if (s.type === 'modbench') {
    const I = S.inv, list = [...I.eq.w, ...I.bag, ...(inSafeZone() ? I.stash : [])].filter(it => it && it.k === 'wpn' && !isFA(it));
    const mods = [...I.bag, ...(inSafeZone() ? I.stash : [])].filter(it => it.k === 'mod');
    h += `<p class="dsc">실총(Glock 17 · M4A1 등)은 개조 대신 <b>무기고</b>에서 부품을 바꿔 단다 — 인벤토리의 총 상세에서 [무기고] 또는 [${keyLabel(KEYMAP.armory)}].</p>`;
    h += `<p class="dsc">특수 장비·마법 장비마다 개조(전문화)를 하나 고른다 — 행동이 바뀐다. 다시 바꾸려면 비용을 또 낸다. 희귀도에 따라 모듈 슬롯(개량 1 · 희귀 1 · 영웅 2 · 프로토타입 2).</p><div class="clist">`;
    for (const it of list) {
      const D = GUN[it.b] || AUTO[it.b], c = specCost(it);
      h += `<div class="crow tall"><canvas data-ic="${it.uid}"></canvas><div><b style="color:${itemCol(it)}">${esc(itemName(it))}</b><div class="specs">${D.mods.map(m => `<button data-ca="spec" data-v="${it.uid}:${m.id}" class="${it.sp === m.id ? 'on' : ''}" ${it.sp === m.id || !pw || !matOk(c) ? 'disabled' : ''}><b>${m.name}</b><small>${m.desc}</small></button>`).join('')}</div>
        <div class="rcs">개조 비용 ${matHtml(c)}</div>
        <div class="mods">모듈 ${(it.mods || []).length}/${modSlots(it)}: ${(it.mods || []).map(m => `<button data-ca="unmod" data-v="${it.uid}:${m}">${MODULES[m].name} ✕</button>`).join('')}${it.mods.length < modSlots(it) ? mods.filter(m => MODULES[m.b].for === 'any' || (MODULES[m.b].for === 'gun') === !!GUN[it.b]).filter((m, i, a) => a.findIndex(x => x.b === m.b) === i).map(m => `<button data-ca="mod" data-v="${it.uid}:${m.uid}">+ ${MODULES[m.b].name}</button>`).join('') : ''}</div></div></div>`;
    }
    h += '</div>';
  } else if (s.type === 'assembler') {
    h += `<p class="dsc">자동 생산할 소모품 하나를 고른다 (재료가 있는 동안 14초마다 생산 → 본진 보관함). 포탑 모듈 조립이 대기 중이면 그것이 먼저다.</p><div class="clist">`;
    h += `<div class="crow"><div><b>자동 생산 끄기</b></div><button data-ca="auto" data-v="" ${!s.auto ? 'disabled' : ''}>${!s.auto ? '꺼짐' : '끄기'}</button></div>`;
    for (const tg in CONSUMABLE) { const R = CONSUMABLE[tg]; h += bpRow(tg, R.c, 'auto', s.auto === tg ? '생산 중' : `자동 ×${R.n}`, s.auto === tg); }
    h += `</div><h4>포탑 모듈 조립 <small>대기열 ${s.q.length}/3 · Lv3 시설에 1개 장착</small></h4><div class="clist">`;
    const c = s.mod === 'rare' ? { alloy: 5, crystal: 9 } : TMOD_COST;
    for (const id in TMODS) h += bpRow('tmod:' + id, c, 'tm', '조립 30초', !pw);
    h += '</div>';
  } else if (s.type === 'ammofab') {
    h += `<p class="dsc">생산할 탄약을 고른다. 보통탄은 구경 묶음(소구경 · 대구경 · 12게이지)으로, 특수 탄종은 구경마다 따로 만든다. 고철 예비량 40은 남겨 둔다.</p><div class="clist">`;
    for (const a of AMMO_ORDER) { const R = AMMO_RECIPE[a], c = matScale(R.c, s.mod === 'eff' ? 0.6 : 1); h += `<div class="crow"><div><b style="color:${AMMO[a].col}">${AMMO[a].name}</b> <small>${AMMO[a].desc} · 보유 ${S.inv.ammo[a]}</small><div class="rcs">${R.t}초마다 ${Math.round(R.n * (s.mod === 'bulk' ? 1.5 : 1))}발 · ${matHtml(c)}</div></div><button data-ca="ammo" data-v="${a}" ${(s.ammo || 'light') === a ? 'disabled' : ''}>${(s.ammo || 'light') === a ? '생산 중' : '선택'}</button></div>`; }
    for (const x of faXAmmoList()) { const a = x.key, R = ammoRecipe(a), A = ammoLabel(a), c = matScale(R.c, s.mod === 'eff' ? 0.6 : 1); h += `<div class="crow"><div><b style="color:${A.col}">${A.name}</b> <small>${FA_LOAD[x.load].desc} · 보유 ${S.inv.ammoX[a.slice(2)] || 0}</small><div class="rcs">${R.t}초마다 ${Math.round(R.n * (s.mod === 'bulk' ? 1.5 : 1))}발 · ${matHtml(c)}</div></div><button data-ca="ammo" data-v="${a}" ${(s.ammo || 'light') === a ? 'disabled' : ''}>${(s.ammo || 'light') === a ? '생산 중' : '선택'}</button></div>`; }
    if (!faXAmmoList().length) h += '<p class="dsc">특수 탄종(철갑 · 확장 · 아음속 · 슬러그)은 해당 구경의 실총을 가지고 있으면 여기서 생산할 수 있다.</p>';
    h += '</div>';
  }
  const box = $('craftbox'); box.innerHTML = h; paintIcons(box);
  box.querySelectorAll('canvas[data-ci]').forEach(cv => { const [k, id] = cv.dataset.ci.split(':'); const src = k === 'struct' ? iconCanvas(id, 40) : itemIcon({ k, b: id, r: 1 }, 40); cv.width = 40; cv.height = 40; cv.getContext('2d').drawImage(src, 0, 0, 40, 40); });
  $('crclose').onclick = closeCraft;
  box.querySelectorAll('[data-ct]').forEach(b => b.onclick = () => { G.craftTab = b.dataset.ct; renderCraft(); });
  box.querySelectorAll('[data-ca]').forEach(b => b.onclick = () => craftAct(b.dataset.ca, b.dataset.v));
}
function craftAct(a, v) {
  const s = G.craftSt; if (!s) return;
  if (a === 'q') craftQueue(s, v);
  else if (a === 'spec') { const [u, sp] = v.split(':'); setSpec(+u, sp); }
  else if (a === 'mod') { const [u, m] = v.split(':'); installModule(+u, +m); }
  else if (a === 'unmod') { const [u, m] = v.split(':'); removeModule(+u, m); }
  else if (a === 'auto') { s.auto = v || null; s.pt = 0; notify(v ? `자동 생산: ${bpName(v)}` : '자동 생산 정지', 'info'); }
  else if (a === 'tm') assembleTmod(s, v.split(':')[1]);
  else if (a === 'ammo') { s.ammo = v; s.pt = 0; }
  renderCraft(); saveGame(true);
}

// ---------- HUD: 손 무기 · 탄약 · 빠른 사용 ----------
function refreshAmmoHud() {
  const el = $('ammohud'); if (!el || !S || !S.inv) return;
  const g = handGun(), P = S.player;
  if (!g) { el.innerHTML = `<span class="am-auto">자동 장비만 장착 — 좌클릭 사격 없음</span>`; return; }
  const d = GUN[g.b], st = gunStats(g), r = G.wrt[g.uid] || {};
  if (isFA(g)) { const A = ammoLabel(g.fa.load === 'std' ? FA_CAL[FA_MODEL[g.b].cal].pool : 'x:' + FA_MODEL[g.b].cal + ':' + g.fa.load);
    el.innerHTML = `<b>${esc(itemName(g))}</b> <span class="mg ${g.mag <= Math.ceil(st.mag * 0.25) ? 'low' : ''}">${g.mag}<small>/${st.mag}</small></span> <span class="rs" style="color:${A.col}">${esc(faAmmoName(g))} ${faAmmoHave(g)}</span> <span class="rs">${FA_MODE_NAME[st.fm]}</span>${g.fa.jam ? ' <span class="rl">걸림</span>' : ''}${P._rl ? ' <span class="rl">재장전…</span>' : ''}${r.oh > 0 ? ' <span class="rl">과열</span>' : ''} <small class="kh">[${keyLabel(KEYMAP.reload)}] 재장전 · [${keyLabel(KEYMAP.fmode)}] 발사 모드 · 휠 전환</small>`; return; }
  el.innerHTML = `<b style="color:${itemCol(g)}">${esc(itemName(g))}</b> <span class="mg ${g.mag <= Math.ceil(st.mag * 0.25) ? 'low' : ''}">${g.mag}<small>/${st.mag}</small></span> <span class="rs" style="color:${AMMO[d.ammo].col}">${AMMO[d.ammo].name} ${S.inv.ammo[d.ammo]}</span>${P._rl ? ' <span class="rl">재장전…</span>' : ''}${r.oh > 0 ? ' <span class="rl">과열</span>' : ''} <small class="kh">[${keyLabel(KEYMAP.reload)}] 재장전 · 휠 전환</small>`;
}
function refreshQuickHud() {
  const el = $('quickhud'); if (!el || !S || !S.inv) return; const I = S.inv;
  const q = (key, kind, id, name) => `<div class="qs" title="${name}"><kbd>${keyLabel(key)}</kbd><canvas data-q="${kind}:${id}"></canvas><b>${countItem(kind, id)}</b></div>`;
  el.innerHTML = q(KEYMAP.med, 'med', I.q.med, MEDS[I.q.med].name) + q(KEYMAP.thr, 'thr', I.q.thr, THROWS[I.q.thr].name) + `<div class="qs inv" title="인벤토리"><kbd>${keyLabel(KEYMAP.inv)}</kbd><canvas data-q="pack:pack1"></canvas><b>${I.bag.length}/${bagCap()}</b></div>`;
  el.querySelectorAll('canvas[data-q]').forEach(cv => { const [k, b] = cv.dataset.q.split(':'); cv.width = 30; cv.height = 30; cv.getContext('2d').drawImage(itemIcon({ k, b }, 30), 0, 0, 30, 30); });
  el.querySelector('.inv').onclick = toggleInv;
}
let _ahT = 0;
function updateInvHud(dt) { _ahT -= dt; if (_ahT <= 0) { _ahT = 0.15; refreshAmmoHud(); } }

// ---------- 키 설정 (일시정지 메뉴) ----------
function renderKeySettings() {
  const el = $('keyset'); if (!el) return;
  el.innerHTML = `<div class="srow"><span><b>키 설정</b></span><button class="sbtn" id="k_reset">기본값</button></div>` + Object.keys(KEY_NAME).map(a => `<div class="srow"><span>${KEY_NAME[a]}</span><button class="sbtn ${G.keyWait === a ? 'on' : ''}" data-key="${a}">${G.keyWait === a ? '키를 누르세요…' : keyLabel(KEYMAP[a])}</button></div>`).join('');
  el.querySelectorAll('[data-key]').forEach(b => b.onclick = () => { G.keyWait = b.dataset.key; renderKeySettings(); });
  $('k_reset').onclick = () => { KEYMAP = Object.assign({}, KEY_DEFAULT); saveKeys(); G.keyWait = null; renderKeySettings(); refreshQuickHud(); };
}
// 예약된 키는 다시 지정할 수 없다
const KEY_RESERVED = ['KeyK', 'KeyL', 'KeyN', 'KeyU', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Escape', 'KeyQ', 'KeyR', 'KeyE', 'KeyF', 'KeyB', 'KeyM', 'KeyJ', 'KeyC', 'KeyT', 'KeyP', 'KeyH', 'KeyZ', 'KeyG', 'KeyX', 'KeyV', 'KeyO'];
function keyCapture(code) {
  const a = G.keyWait; G.keyWait = null;
  if (code === 'Escape') return renderKeySettings();
  if (KEY_RESERVED.includes(code) || /^Digit|^Minus|^Equal/.test(code)) { notify(`${keyLabel(code)} 키는 다른 기능에 쓰인다.`, 'warn'); return renderKeySettings(); }
  for (const k in KEYMAP) if (k !== a && KEYMAP[k] === code) KEYMAP[k] = KEYMAP[a];
  KEYMAP[a] = code; saveKeys(); renderKeySettings(); refreshQuickHud(); refreshAmmoHud();
}
