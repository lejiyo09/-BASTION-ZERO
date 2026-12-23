// 처음부터 엔딩까지 자동 플레이 실행기. 사용: node pl.js [분] [resume]
const { chromium } = require('playwright'); const fs = require('fs');
const DIR = '/tmp/claude-0/s/478473098749/scratchpad/pl', MIN = +(process.argv[2] || 20), RESUME = process.argv[3] === 'resume';
fs.mkdirSync(DIR, { recursive: true });
(async () => {
  const b = await chromium.launch(); const p = await (await b.newContext({ viewport: { width: 1366, height: 768 } })).newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message + ' ' + (e.stack || '').split('\n')[1])); p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); });
  await p.goto('http://localhost:8775/index.html'); await p.evaluate(() => localStorage.clear());
  if (RESUME) await p.evaluate(r => localStorage.setItem('bastion_zero_save_v1', r), fs.readFileSync(DIR + '/save.json', 'utf8'));
  await p.reload(); await p.waitForTimeout(900);
  if (RESUME) { await p.click('#contbtn'); } else { await p.click('#newbtn'); await p.click('#wcards .card >> nth=0', { timeout: 800 }).catch(() => {}); }
  await p.waitForTimeout(1500); await p.click('#helpclose').catch(() => {}); await p.evaluate(() => { const t = document.querySelector('#tutor'); if (t) t.style.display = 'none'; });
  if (RESUME && fs.existsSync(DIR + '/bot.json')) await p.evaluate(j => { window._botPrev = JSON.parse(j); }, fs.readFileSync(DIR + '/bot.json', 'utf8'));
  await p.addScriptTag({ path: __dirname + '/bot.js' });
  await p.evaluate(() => { G.timeScale = 3; if (window._botPrev) { const q = window._botPrev; for (const k of ['deaths', 'tele', 'teleKm', 'dmgTaken', 'phaseT', 'assist']) BOT[k] = q[k]; BOT.log = q.log.concat(['--- 이어하기 ---']); } });
  const t0 = Date.now(); let lastN = 0, shot = 0;
  while (Date.now() - t0 < MIN * 60000) {
    await p.waitForTimeout(20000);
    const s = await p.evaluate(() => ({ ch: S.story.ch, step: S.story.step, arc: S.story.arc ? S.story.arc.n + '/' + S.story.arc.step : '', final: S.story.final || null, ending: S.story.ending || null, t: Math.round(S.time), hp: Math.round(S.player.hp), scrap: S.scrap, deaths: BOT.deaths, tele: BOT.tele, n: BOT.log.length, goal: (mainGoal() || {}).text || '' }));
    const log = await p.evaluate(n => BOT.log.slice(n), lastN); lastN = s.n;
    console.log(JSON.stringify(s)); for (const l of log) console.log('  ' + l);
    const save = await p.evaluate(() => { saveGame(true); return localStorage.getItem('bastion_zero_save_v1'); }); fs.writeFileSync(DIR + '/save.json', save);
    fs.writeFileSync(DIR + '/bot.json', JSON.stringify(await p.evaluate(() => ({ deaths: BOT.deaths, tele: BOT.tele, teleKm: BOT.teleKm, dmgTaken: BOT.dmgTaken, phaseT: BOT.phaseT, assist: BOT.assist, log: BOT.log }))));
    if (++shot % 6 === 0) await p.screenshot({ path: DIR + '/shot_' + s.ch + '_' + shot + '.png' });
    if (s.final) { console.log('ENDING', s.final); break; }
  }
  await p.screenshot({ path: DIR + '/last.png' });
  console.log('errs', errs.length, JSON.stringify(errs.slice(0, 5))); await b.close();
})();
