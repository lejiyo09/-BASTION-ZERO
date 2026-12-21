// 관리자 모드: 별도 저장 슬롯 · 일반 저장 보존 · 모든 탭/버튼 동작 · 오류 없음
const { chromium } = require('playwright');
const BASE = process.env.BZ_URL || 'http://localhost:8765/index.html', SH = '/tmp/claude-0/s/478473098749/scratchpad/tr/';
(async () => {
  const b = await chromium.launch(); const p = await (await b.newContext({ viewport: { width: 1366, height: 768 } })).newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message + (e.stack || '').split('\n')[1]));
  const out = {}, bad = [], ok = (n, c) => { if (!c) bad.push(n); };
  const start = async () => { await p.click('#newbtn'); await p.click('#wcards .card >> nth=0', { timeout: 800 }).catch(() => {}); await p.waitForTimeout(1500); await p.click('#helpclose').catch(() => {}); await p.evaluate(() => { const t = document.querySelector('#tutor'); if (t) t.style.display = 'none'; }); };
  // 1) 일반 게임 저장 만들기
  await p.goto(BASE); await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForTimeout(800); await start();
  const normal = await p.evaluate(() => { S.scrap = 1234; saveGame(true); return { key: SAVE_KEY, admin: IS_ADMIN, btn: !!document.querySelector('#admbtn'), raw: localStorage.getItem('bastion_zero_save_v1') }; });
  ok('normal no admin', normal.key === 'bastion_zero_save_v1' && !normal.admin && !normal.btn);
  // 2) 관리자 모드로 열기 → 이어하기 (복사본)
  await p.goto(BASE + '?admin=1'); await p.waitForTimeout(900);
  normal.raw = await p.evaluate(() => localStorage.getItem('bastion_zero_save_v1')); // 일반 모드 페이지가 닫힐 때 저장한 최종본
  out.adm0 = await p.evaluate(() => ({ key: SAVE_KEY, admin: IS_ADMIN, copied: !!localStorage.getItem('bastion_zero_save_admin'), btn: !!document.querySelector('#admbtn'), title: document.title }));
  await p.click('#contbtn'); await p.waitForFunction(() => typeof S !== 'undefined' && S && S.player && S.scrap === 1234, null, { timeout: 15000 }).catch(() => {}); await p.waitForTimeout(800); await p.click('#helpclose').catch(() => {});
  out.loaded = await p.evaluate(() => S.scrap);
  await p.keyboard.press('F9'); await p.waitForTimeout(200);
  const click = async (sel) => { await p.click(sel); await p.waitForTimeout(250); };
  const tab = async t => click(`[data-admt="${t}"]`);
  // 기본
  await click('[data-adm="god"]'); await click('[data-adm="res"]'); await click('[data-adm="ammo"]'); await click('[data-adm="spd"][data-v="4"]'); await click('[data-adm="time"][data-v="3"]');
  out.base = await p.evaluate(() => { const h0 = S.player.hp; const r = hurtPlayer(500, 'phys'); return { god: G.adminGod, dmgBlocked: r === false && S.player.hp === h0, scrap: Math.floor(S.scrap), ess: S.res.ess, ammo: S.inv.ammo.light, ap556: S.inv.ammoX['556x45:ap'], spd: G.adminSpd, ts: G.timeScale }; });
  await p.screenshot({ path: SH + 'adm_base.png' });
  await click('[data-adm="time"][data-v="1"]');
  // 이동 · 지도
  await tab('move');
  out.tp = await p.evaluate(async () => { const sel = document.querySelector('#adm_tp'); const opt = [...sel.options].find(o => o.text.startsWith('도시 · 사하르')); sel.value = opt.value; document.querySelector('[data-adm="tp"]').click(); await new Promise(r => setTimeout(r, 600)); const c = ATLAS.CITIES.find(q => q.id === 'sahar'); return { n: sel.options.length, d: Math.round(Math.hypot(S.player.x - c.x, S.player.y - c.y)) }; });
  await click('[data-adm="tpFort"]');
  await click('[data-adm="veh"]'); await click('[data-adm="vehPick"][data-v="apc"]'); await click('[data-adm="deep"]');
  out.move = await p.evaluate(() => ({ owned: Object.keys(S.veh.owned), kind: S.veh.kind, drive: G.drive, deep: S.deep.gear }));
  await p.evaluate(() => { G.drive = false; vehAct('vehRecall'); });
  // Alt+클릭 순간이동
  out.alt = await p.evaluate(async () => { document.querySelector('#adminp').style.display = 'none'; const x0 = S.player.x; return x0; });
  const pt = await p.evaluate(() => { for (const [x, y] of [[900, 250], [800, 300], [500, 250], [900, 500], [600, 500]]) if (document.elementFromPoint(x, y) === cv) return [x, y]; return [683, 300]; }); await p.mouse.move(pt[0], pt[1]); await p.keyboard.down('Alt'); await p.mouse.down(); await p.mouse.up(); await p.keyboard.up('Alt'); await p.waitForTimeout(300);
  out.alt = await p.evaluate(x0 => Math.round(S.player.x - x0), out.alt);
  await p.evaluate(() => { document.querySelector('#adminp').style.display = 'block'; });
  // 진행
  await tab('prog'); await click('[data-adm="research"]'); await click('[data-adm="bps"]');
  out.prog = await p.evaluate(() => ({ done: Object.keys(S.research.done).length, total: Object.keys(RESEARCH).length, bp: Object.keys(S.bpReg).length, unl: Object.keys(S.unlocks).filter(k => S.unlocks[k]).length, structs: Object.keys(STRUCTS).length }));
  await click('[data-adm="ch"][data-v="1"]'); out.ch1 = await p.evaluate(() => S.story.ch);
  await click('[data-adm="ch"][data-v="2"]'); out.ch2 = await p.evaluate(() => ({ ch: S.story.ch, core: S.story.coreOpen, veh: Object.keys(S.veh.bp) }));
  // 아이템
  await tab('item'); for (const a of ['guns', 'parts', 'magic', 'gear']) await click(`[data-adm="${a}"]`);
  out.item = await p.evaluate(() => ({ stash: S.inv.stash.length, guns: S.inv.stash.filter(i => i.k === 'wpn' && i.fa).length, parts: S.inv.stash.filter(i => i.k === 'fpart').length }));
  // 적 · 보스
  await tab('fight');
  await p.selectOption('#adm_et', 'brute'); await p.selectOption('#adm_en', '5'); await click('[data-adm="spawn"]');
  out.spawn = await p.evaluate(() => G.enemies.filter(e => e.type === 'brute' && !e.dead).length);
  await p.evaluate(() => { document.querySelector('#adminp').scrollTop = 0; });
  await p.screenshot({ path: SH + 'adm_fight.png' });
  await click('[data-adm="kill"]').catch(() => {}); // 기본 탭에만 있다
  const bosses = await p.evaluate(() => [...document.querySelectorAll('[data-adm="boss"]')].map(b => b.dataset.v));
  out.boss = {};
  for (const v of bosses) {
    await p.evaluate(v => { for (const e of G.enemies) e.dead = true; G.guardian = null; G.boss = null; G.queen = null; document.querySelector(`[data-adm="boss"][data-v="${v}"]`).click(); }, v);
    await p.waitForTimeout(700);
    out.boss[v] = await p.evaluate(() => { const g = G.guardian || G.boss || G.queen; return g ? { ok: !g.dead, hp: Math.round(g.hp) } : null; });
  }
  await p.evaluate(() => { for (const e of G.enemies) e.dead = true; G.guardian = null; });
  // 저장: 관리자 슬롯에만
  await p.evaluate(() => saveGame(true));
  out.save = await p.evaluate(raw0 => ({ normalSame: localStorage.getItem('bastion_zero_save_v1') === raw0, adminScrap: JSON.parse(localStorage.getItem('bastion_zero_save_admin')).scrap > 90000 }), normal.raw);
  ok('admin key', out.adm0.key === 'bastion_zero_save_admin' && out.adm0.copied && out.adm0.btn && out.loaded === 1234);
  ok('base', out.base.god && out.base.dmgBlocked && out.base.scrap > 90000 && out.base.ess >= 999 && out.base.ammo >= 9999 && out.base.ap556 >= 999 && out.base.spd === 4 && out.base.ts === 3);
  ok('tp', out.tp.n > 40 && out.tp.d < 1500); ok('veh', out.move.owned.length === 4 && out.move.kind === 'apc' && out.move.drive && out.move.deep.abyss);
  ok('alt tp', Math.abs(out.alt) > 100);
  ok('prog', out.prog.bp > 60 && out.prog.unl >= out.prog.structs && out.ch1 === 1 && out.ch2.ch === 2 && out.ch2.core);
  ok('item', out.item.guns >= 22 && out.item.parts > 20); ok('spawn', out.spawn >= 5);
  ok('boss', Object.entries(out.boss).every(([k, x]) => k.startsWith('a:') ? x === null : x && x.ok));
  ok('save', out.save.normalSame && out.save.adminScrap);
  console.log(JSON.stringify(out)); console.log('bad', JSON.stringify(bad)); console.log('errors', errs.length, JSON.stringify(errs.slice(0, 4))); await b.close();
})();
