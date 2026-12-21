// 탄약: 요새 보급(새 이름 · 특수 탄종) · 탄약 공장 특수 탄종 생산 · 이전 저장 탄약 보존
const { chromium } = require('playwright');
const URL = process.env.BZ_URL || 'http://localhost:8765/index.html', SH = '/tmp/claude-0/s/478473098749/scratchpad/tr/';
(async () => {
  const b = await chromium.launch(); const p = await (await b.newContext({ viewport: { width: 1366, height: 768 } })).newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message + (e.stack || '').split('\n')[1]));
  await p.goto(URL); await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForTimeout(800);
  await p.click('#newbtn'); await p.click('#wcards .card >> nth=0', { timeout: 800 }).catch(() => {}); await p.waitForTimeout(1500); await p.click('#helpclose').catch(() => {});
  const out = await p.evaluate(async () => {
    window.saveGame = () => {}; S.scrap = 2000; S.res.alloy = 50; S.res.crystal = 20;
    const P = S.player; P.x = S.fortress.x; P.y = S.fortress.y + 200;
    openPanel('fort'); await new Promise(r => setTimeout(r, 200));
    const html = document.querySelector('#panel').innerText;
    const oldNames = /경탄 \+|중탄 \+|증기 산탄총|헬파이어/.test(html);
    const cals = faOwnedCals(), xl = faXAmmoList().map(x => x.key);
    const slug0 = S.inv.ammoX['12ga:slug'] || 0, sc0 = S.scrap;
    const btn = document.querySelector('[data-act="ammoX"][data-v="x:12ga:slug"]'); if (btn) btn.click(); await new Promise(r => setTimeout(r, 200));
    const slug1 = S.inv.ammoX['12ga:slug'] || 0;
    const std0 = S.inv.ammo.shell; const b2 = document.querySelector('[data-act="ammo"][data-v="shell"]'); if (b2) b2.click(); await new Promise(r => setTimeout(r, 200));
    closePanel();
    // 탄약 공장: 슬러그 생산
    const s = addStruct('ammofab', P.x + 300, P.y, 'f'); s._pw = true; s.ammo = 'x:12ga:slug';
    const fake = { ...s }; let made = 0; const a0 = S.inv.ammoX['12ga:slug'];
    window.prodPowered = () => true; for (let i = 0; i < 30; i++) STRUCT_FN.ammofab(s, 1);
    made = S.inv.ammoX['12ga:slug'] - a0;
    // 공장 패널에 특수 탄종 행
    return { oldNames, html: html.slice(html.indexOf('탄약 보급'), html.indexOf('탄약 보급') + 400), cals, xl, slugBought: slug1 - slug0, paid: sc0 - S.scrap, std: S.inv.ammo.shell - std0, made, starve: s._starve };
  });
  console.log(JSON.stringify(out, null, 1)); console.log('errors', errs.length, errs.slice(0, 3)); await b.close();
})();
