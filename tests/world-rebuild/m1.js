// v4 save: main(8770) vs world-rebuild(8765, migrated). Everything in the old world must be at +LOX,+LOY
const { chromium } = require('playwright'); const fs = require('fs');
const snap = () => ({
  P: [S.player.x, S.player.y], F: [S.fortress.x, S.fortress.y], sec: SECTORS[sectorAt(S.player.x, S.player.y)].name,
  poi: G.poi.filter(q => q.k !== 'bldg' && q.x < 1e6 && q.x < (typeof LOX === 'undefined' ? 60000 : LOX + 60000)).map(q => [q.k, q.id || '', Math.round(q.x), Math.round(q.y)]),
  bld: G.bldgs.map(b => [b.id, b.type, b.x, b.y]),
  obC: OBST.circles.filter(o => o.sec === undefined || (SECTORS[o.sec] && SECTORS[o.sec].legacy !== false)).map(o => [Math.round(o.x), Math.round(o.y), Math.round(o.r)]),
  st: S.structs.map(s => [s.type, Math.round(s.x), Math.round(s.y), s.home]),
  inv: JSON.stringify(S.inv), res: JSON.stringify(S.research), story: JSON.stringify([S.story.ch, S.story.step, S.story.relays, S.story.faction, S.story.ending, S.story.journal]),
  col: S.colony.residents.map(r => [r.name, r.job, r.home]), scrap: S.scrap, unlocks: Object.keys(S.unlocks).sort().join(),
  dg: Object.entries(S.dungeon.pos).map(([k, p]) => [k, p.sec, p.x, p.y]), recruit: JSON.stringify(S.recruit.firstOutpostBuilt),
  names: (typeof forSectors === 'function' && SECTORS.legacy !== undefined) ? null : null,
  seen: (() => { let n = 0; S.sectors.forEach(s => { if (s.seen) n++; }); return n; })(),
  fogged: [[0.5, 0.5], [0.3, 0.6], [0.45, 0.55], [0.9, 0.1]].map(([a, b]) => fogged((typeof LOX === 'undefined' ? 0 : LOX) + a * 60000, (typeof LOY === 'undefined' ? 0 : LOY) + b * 60000)),
});
(async () => {
  const b = await chromium.launch(); const errs = [];
  const open = async (port, save) => {
    const p = await b.newPage({ viewport: { width: 1366, height: 768 } });
    p.on('pageerror', e => errs.push(port + ' ' + e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(port + ' console ' + m.text().split('\n')[0]); });
    await p.goto(`http://localhost:${port}/index.html`);
    await p.evaluate(s => { localStorage.clear(); localStorage.setItem('bastion_zero_save_v1', s); }, save);
    await p.reload(); await p.waitForTimeout(700);
    await p.click('#contbtn'); await p.evaluate(() => { S.player.hp = 1e6; G.ps.maxhp = 1e6; }); await p.waitForTimeout(1500); await p.click('#helpclose').catch(() => {});
    return p;
  };
  const save = fs.readFileSync(require('path').join(__dirname, 'fixtures', 'v4save.json'), 'utf8');
  const po = await open(8770, save), A = await po.evaluate(`(${snap})()`);
  const pn = await open(8765, save), B = await pn.evaluate(`(${snap})()`);
  const OX = 200000, OY = 760000;
  const eq = (n, a, b) => console.log((a === b ? 'OK  ' : 'DIFF') + ' ' + n + (a === b ? '' : ` ${String(a).slice(0, 120)} | ${String(b).slice(0, 120)}`));
  eq('player', JSON.stringify([A.P[0] + OX, A.P[1] + OY]), JSON.stringify(B.P)); eq('fortress', JSON.stringify([A.F[0] + OX, A.F[1] + OY]), JSON.stringify(B.F)); eq('sector name', A.sec, B.sec);
  const cmp = (name, a, bb, key) => { const set = new Set(bb.map(x => JSON.stringify(x))); const miss = a.filter(x => !set.has(JSON.stringify(key(x)))); console.log((miss.length ? 'DIFF' : 'OK  ') + ` ${name} old ${a.length} new ${bb.length} missing ${miss.length} ${miss.slice(0, 3).map(x => JSON.stringify(x)).join(' ')}`); };
  cmp('poi', A.poi, B.poi, x => [x[0], x[1], x[2] + OX, x[3] + OY]);
  cmp('bldgs', A.bld, B.bld, x => [x[0], x[1], x[2] + OX, x[3] + OY]);
  cmp('obstacles', A.obC, B.obC, x => [x[0] + OX, x[1] + OY, x[2]]);
  cmp('structs', A.st, B.st, x => [x[0], x[1] + OX, x[2] + OY, x[3]]);
  eq('inventory', JSON.parse(save).inv && JSON.stringify(JSON.parse(save).inv).length > 0 ? 'x' : '', 'x'); eq('inventory vs save file', JSON.stringify(JSON.parse(save).inv.eq), JSON.stringify(JSON.parse(B.inv).eq)); eq('research', A.res, B.res); eq('story', A.story, B.story); eq('scrap', A.scrap, B.scrap); eq('unlocks', A.unlocks, B.unlocks);
  eq('colony', JSON.stringify(A.col), JSON.stringify(B.col.map(r => r)));
  eq('dungeon pos', JSON.stringify(A.dg.map(([k, s, x, y]) => [k, (Math.floor(s / 30) + 380) * 500 + (s % 30) + 100, x + OX, y + OY])), JSON.stringify(B.dg));
  eq('recruit keys', JSON.stringify(Object.keys(JSON.parse(A.recruit)).map(k => (Math.floor(k / 30) + 380) * 500 + (k % 30) + 100)), JSON.stringify(Object.keys(JSON.parse(B.recruit)).map(Number)));
  eq('seen sectors', A.seen, B.seen); eq('fog samples', JSON.stringify(A.fogged), JSON.stringify(B.fogged));
  console.log(await pn.evaluate(() => JSON.stringify({ v: S.v, backup: !!localStorage.getItem('bastion_zero_save_v1_v4_backup'), log: S.log[0].text.slice(0, 40) })));
  // save → reload loop x3
  for (let k = 0; k < 3; k++) { await pn.evaluate(() => saveGame(true)); await pn.reload(); await pn.waitForTimeout(700); await pn.click('#contbtn'); await pn.evaluate(() => { S.player.hp = 1e6; G.ps.maxhp = 1e6; }); await pn.waitForTimeout(1200); await pn.click('#helpclose').catch(() => {}); }
  const C = await pn.evaluate(`(${snap})()`);
  eq('after 3 save/load: player', JSON.stringify(B.P), JSON.stringify(C.P)); eq('structs', JSON.stringify(B.st), JSON.stringify(C.st)); eq('inv', B.inv, C.inv); eq('story', B.story, C.story); eq('seen', B.seen, C.seen); eq('poi', B.poi.length, C.poi.length);
  console.log('errors', errs.length, errs.slice(0, 6).join('\n'));
  await b.close();
})();
