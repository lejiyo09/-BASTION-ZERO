// 선로 개관: 물 · 선로(노선 수에 따라 굵기) · 역 · 도시
const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); const p = await (await b.newContext()).newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); await p.goto('http://localhost:8765/index.html'); await p.waitForTimeout(1500);
 const [X0, Y0, SP] = JSON.parse(process.env.BOX || '[0,0,1000000]'), NM = process.env.NM || 'world';
 const url = await p.evaluate(([X0, Y0, SP]) => { const N = 1600, sc = N / SP, cv = document.createElement('canvas'); cv.width = cv.height = N; const g = cv.getContext('2d');
  for (let j = 0; j < 400; j++) for (let k = 0; k < 400; k++) { const x = X0 + (k + 0.5) * SP / 400, y = Y0 + (j + 0.5) * SP / 400; const e = ATLAS.rawE(x, y); g.fillStyle = ATLAS.water(x, y) ? '#1a3550' : `hsl(${100 - e * 60},${25}%,${18 + e * 40}%)`; g.fillRect(k * 4, j * 4, 4, 4); }
  const tx = x => (x - X0) * sc, ty = y => (y - Y0) * sc;
  for (const T of ATLAS.TRACKS) { const P = T.pts || [T.a, T.b]; g.strokeStyle = T.lines.length > 1 ? '#ffffff' : '#ffd36a'; g.lineWidth = T.lines.length > 1 ? 3 : 1.8; g.beginPath(); P.forEach((q, k) => k ? g.lineTo(tx(q[0]), ty(q[1])) : g.moveTo(tx(q[0]), ty(q[1]))); g.stroke(); }
  for (const s of railStations()) { g.fillStyle = s.way ? '#ff7a5a' : '#5af0ff'; g.beginPath(); g.arc(tx(s.x), ty(s.y), s.way ? 2.5 : 5, 0, 7); g.fill(); }
  g.fillStyle = '#fff'; g.font = '13px sans-serif'; for (const c of ATLAS.CITIES) { g.fillText(c.name, tx(c.x) + 6, ty(c.y) - 6); }
  return cv.toDataURL(); }, [X0, Y0, SP]);
 require('fs').writeFileSync('/tmp/claude-0/s/478473098749/scratchpad/tr/m/rail_' + NM + '.png', Buffer.from(url.split(',')[1], 'base64')); console.log(errs.slice(0, 3)); await b.close(); })();
