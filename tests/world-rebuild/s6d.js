const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1366, height: 768 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto((process.env.BZ_URL || 'http://localhost:8765') + '/index.html'); await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForTimeout(800);
  await p.click('#newbtn'); await p.click('#wcards .card >> nth=0', { timeout: 800 }).catch(() => {}); await p.waitForTimeout(1200); await p.click('#helpclose').catch(() => {});
  const E = (s, a) => p.evaluate(s, a);
  // old-save style: policy chosen, ch=3, no arc -> catch-up on load
  await E(() => { const st = S.story; st.ch = 3; st.ending = 'C'; st.step = 'free'; delete st.arc; saveGame(true); });
  await p.reload(); await p.waitForTimeout(800); await p.click('#contbtn'); await p.waitForTimeout(1200);
  console.log('catchup', await E(() => JSON.stringify({ arc: S.story.arc && S.story.arc.n, step: S.story.arc && S.story.arc.step, ending: S.story.ending })));
  await E(() => { const st = S.story, A = st.arc; A.n = 4; A.step = 'choice'; st.localDone = { refuge: 1, convoy: 1, expedition: 1 }; Object.assign(A.rec, { p0: 1, lab: 1, lumen: 1, order: 1 }); A.flags.heart = 'stable'; A.flags.zero = 1; A.sealN = 12; A.emberN = 3; arcFinalChoice(); });
  await p.waitForTimeout(400);
  console.log('opts', await E(() => [...document.querySelectorAll('#choice .copt')].map(b => b.innerText.split('\n')[0] + (b.disabled ? '(x)' : '')).join(' | ')));
  await p.screenshot({ path: 's6_choiceD.png' });
  await p.click('#choice .copt >> nth=3'); await p.waitForTimeout(400);
  console.log('final', await E(() => JSON.stringify({ final: S.story.final, rails: Object.values(S.civ.rail).map(q => q.st).join(','), log: S.log[0].text })));
  console.log('errors', errs);
  await b.close();
})();
