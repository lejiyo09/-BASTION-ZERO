const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await (await b.newContext()).newPage();
  await p.goto('http://localhost:8765/index.html'); await p.waitForTimeout(1200);
  console.log(JSON.stringify(await p.evaluate(() => {
    const bp = new Set(); for (const f in LOOT) for (const t of LOOT[f].bp) bp.add(t); for (const k in BOSS_LOOT) for (const t of BOSS_LOOT[k].bp) bp.add(t);
    const fa = [...bp].filter(t => t.startsWith('wpn:') && FA_MODEL[t.slice(4)]).map(t => FA_MODEL[t.slice(4)].name);
    const loot = {}; for (const f in FA_LOOT) loot[f] = FA_LOOT[f].length;
    const all = FA_ORDER.length, inLoot = new Set(Object.values(FA_LOOT).flat()).size;
    const cost = { light: recipeCost('wpn:m4a1'), heavy: recipeCost('wpn:m24'), shell: recipeCost('wpn:rem870') };
    return { bpGuns: fa, start: BP_START.filter(t => t.startsWith('wpn:')), all, inLoot, loot, cost, t: craftTime('wpn:m4a1'), partSrc: [...new Set(Object.values(FA_PART).flatMap(q => q.src))], parts: Object.keys(FA_PART).length };
  }), null, 1)); await b.close();
})();
