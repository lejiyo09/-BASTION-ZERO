// 교통망 전도: 고속도로 · 국도 · 철도(간선 흰색) · 역 · 도시 · 항로
const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); const p = await (await b.newContext()).newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); await p.goto('http://localhost:8765/index.html'); await p.waitForTimeout(1500);
 const url = await p.evaluate(() => { const N = 2400, sc = N / WORLD, cv = document.createElement('canvas'); cv.width = cv.height = N; const g = cv.getContext('2d');
  const R = 600; for (let j = 0; j < R; j++) for (let k = 0; k < R; k++) { const x = (k + 0.5) * WORLD / R, y = (j + 0.5) * WORLD / R; const e = ATLAS.rawE(x, y); g.fillStyle = ATLAS.water(x, y) ? '#16304a' : `hsl(${95 - e * 55},22%,${20 + e * 38}%)`; g.fillRect(k * N / R, j * N / R, N / R + 1, N / R + 1); }
  const tx = x => x * sc, ty = y => y * sc;
  g.setLineDash([6, 6]); g.strokeStyle = 'rgba(140,200,255,0.55)'; g.lineWidth = 1.5; for (const S2 of ATLAS.SEAWAYS) { g.beginPath(); S2.pts.forEach((q, k) => k ? g.lineTo(tx(q[0]), ty(q[1])) : g.moveTo(tx(q[0]), ty(q[1]))); g.stroke(); } g.setLineDash([]);
  const H = luHighways(); g.lineCap = 'round';
  for (const s of H.segs) if (s.w < HW_W) { g.strokeStyle = s.w < 100 ? '#c9b98a' : '#e8d49a'; g.lineWidth = s.w < 100 ? 1 : 1.6; g.beginPath(); g.moveTo(tx(s.x1), ty(s.y1)); g.lineTo(tx(s.x2), ty(s.y2)); g.stroke(); }
  for (const s of H.segs) if (s.w >= HW_W) { g.strokeStyle = '#3a8f4a'; g.lineWidth = 4.2; g.beginPath(); g.moveTo(tx(s.x1), ty(s.y1)); g.lineTo(tx(s.x2), ty(s.y2)); g.stroke(); g.strokeStyle = '#7fe08a'; g.lineWidth = 2.2; g.stroke(); }
  for (const T of ATLAS.TRACKS) { const P = T.pts || [T.a, T.b]; g.beginPath(); P.forEach((q, k) => k ? g.lineTo(tx(q[0]), ty(q[1])) : g.moveTo(tx(q[0]), ty(q[1]))); g.strokeStyle = '#111'; g.lineWidth = T.lines.length > 1 ? 4.5 : 3.2; g.stroke(); g.strokeStyle = T.lines.length > 1 ? '#ffffff' : '#9ab4ff'; g.lineWidth = T.lines.length > 1 ? 2.4 : 1.6; g.stroke(); }
  for (const s of railStations()) { g.fillStyle = s.city ? '#5af0ff' : '#ff7a5a'; g.strokeStyle = '#111'; g.lineWidth = 1; g.beginPath(); g.arc(tx(s.x), ty(s.y), s.city ? 6 : 2.6, 0, 7); g.fill(); g.stroke(); }
  g.font = 'bold 17px sans-serif'; for (const c of ATLAS.CITIES) { g.lineWidth = 4; g.strokeStyle = '#0b1622'; g.strokeText(c.name, tx(c.x) + 8, ty(c.y) - 8); g.fillStyle = '#fff'; g.fillText(c.name, tx(c.x) + 8, ty(c.y) - 8); }
  // 범례
  g.fillStyle = 'rgba(8,16,26,0.85)'; g.fillRect(16, N - 196, 330, 180); g.font = '15px sans-serif'; const L = [['#7fe08a', 4, '고속도로'], ['#e8d49a', 2, '국도'], ['#c9b98a', 1, '지방도'], ['#ffffff', 3, '철도 간선 (여러 노선 공용)'], ['#9ab4ff', 2, '철도 지선'], ['rgba(140,200,255,0.8)', 2, '항로 (점선)']];
  L.forEach(([c, w, t], k) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(30, N - 176 + k * 26); g.lineTo(80, N - 176 + k * 26); g.stroke(); g.fillStyle = '#fff'; g.fillText(t, 92, N - 171 + k * 26); });
  return cv.toDataURL(); });
 require('fs').writeFileSync(process.argv[2], Buffer.from(url.split(',')[1], 'base64')); console.log(errs.slice(0, 3)); await b.close(); })();
