const { chromium } = require('playwright');
const SH = '/tmp/claude-0/s/478473098749/scratchpad/tr/m/';
(async () => {
  const b = await chromium.launch(); const p = await (await b.newContext({ viewport: { width: 900, height: 900 } })).newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('http://localhost:8765/index.html'); await p.waitForTimeout(1500);
  const spots = process.env.AT ? JSON.parse(process.env.AT) : await p.evaluate(() => { const want = ['urban', 'town', 'farm', 'mine', 'suburb']; const out = []; const got = new Set(); for (let i = 0; i < GW * GH && got.size < want.length; i += 37) { const P = luPlan(i); if (want.includes(P.zone) && !got.has(P.zone) && P.bld.length >= (P.zone === 'urban' ? 10 : P.zone === 'town' ? 6 : 1)) { got.add(P.zone); const c = sectorCenter(i); out.push([P.zone, c.x, c.y]); } } return out; });
  for (const [z, x, y] of spots) {
    const url = await p.evaluate(([cx, cy, SP]) => {
      const S0 = SP, sc = 900 / S0, cv = document.createElement('canvas'); cv.width = cv.height = 900; const g = cv.getContext('2d');
      const x0 = cx - S0 / 2, y0 = cy - S0 / 2;
      g.fillStyle = '#2a2a24'; g.fillRect(0, 0, 900, 900);
      for (let j = 0; j < 90; j++) for (let k = 0; k < 90; k++) { if (ATLAS.water(x0 + k * S0 / 90, y0 + j * S0 / 90)) { g.fillStyle = '#1a3a5a'; g.fillRect(k * 10, j * 10, 10, 10); } }
      g.save(); g.scale(sc, sc); g.translate(-x0, -y0);
      for (let cy2 = Math.floor(y0 / GCH); cy2 <= Math.floor((y0 + S0) / GCH); cy2++) for (let cx2 = Math.floor(x0 / GCH); cx2 <= Math.floor((x0 + S0) / GCH); cx2++) { g.save(); g.beginPath(); g.rect(cx2 * GCH, cy2 * GCH, GCH, GCH); g.clip(); luBake(g, cx2 * GCH, cy2 * GCH); g.restore(); }
      g.strokeStyle = '#f0d060'; g.lineWidth = 40; for (const T of ATLAS.TRACKS) { g.beginPath(); g.moveTo(T.a[0], T.a[1]); g.lineTo(T.b[0], T.b[1]); g.stroke(); }
      for (let sy = Math.floor(y0 / SECT); sy <= Math.floor((y0 + S0) / SECT); sy++) for (let sx = Math.floor(x0 / SECT); sx <= Math.floor((x0 + S0) / SECT); sx++) { const P = luPlan(sy * GW + sx); for (const q of P.bld) { const T = BTYPES[q.type]; g.fillStyle = '#d0a070'; g.fillRect(q.x - T.w / 2, q.y - T.h / 2, T.w, T.h); g.fillStyle = '#ff4040'; g.fillRect(q.x - 15, q.y + T.h / 2, 30, 30); } g.strokeStyle = 'rgba(255,255,255,0.2)'; g.lineWidth = 8; g.strokeRect(sx * SECT, sy * SECT, SECT, SECT); g.fillStyle = '#fff'; g.font = '160px sans-serif'; g.fillText(P.zone, sx * SECT + 60, sy * SECT + 200); }
      g.restore(); return cv.toDataURL();
    }, [x, y, +(process.env.SPAN || 8000)]);
    require('fs').writeFileSync(SH + 'plan_' + z + '.png', Buffer.from(url.split(',')[1], 'base64'));
  }
  console.log(spots, errs); await b.close();
})();
