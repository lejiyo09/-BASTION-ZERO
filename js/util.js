'use strict';
// ---------- 수학/유틸 ----------
const TAU = Math.PI * 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const d2 = (ax, ay, bx, by) => { const dx = ax - bx, dy = ay - by; return dx * dx + dy * dy; };
const dist = (ax, ay, bx, by) => Math.sqrt(d2(ax, ay, bx, by));
const rand = (a, b) => a + Math.random() * (b - a);
const randi = (a, b) => Math.floor(rand(a, b + 1));
const pick = a => a[Math.floor(Math.random() * a.length)];
const angDiff = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };

function mulberry32(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function hash2(x, y) {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function wpick(w) {
  let s = 0; for (const k in w) s += w[k];
  let r = Math.random() * s;
  for (const k in w) { r -= w[k]; if (r <= 0) return k; }
  return Object.keys(w)[0];
}
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ---------- 공간 분할 그리드 (다수 몬스터 처리용) ----------
class Grid {
  // 공간 해시 격자. 1,000,000 세계에서도 쓰도록 칸은 Map 에 처음 쓸 때 만든다.
  constructor(size, cell) { this.cell = cell; this.n = Math.ceil(size / cell); this.cells = new Map(); this.used = []; }
  key(x, y) { const n = this.n; return clamp((y / this.cell) | 0, 0, n - 1) * n + clamp((x / this.cell) | 0, 0, n - 1); }
  clear() { for (const c of this.used) c.length = 0; this.used.length = 0; if (this.cells.size > 40000) this.cells.clear(); }
  add(o) {
    const i = this.key(o.x, o.y); let c = this.cells.get(i);
    if (!c) { c = []; this.cells.set(i, c); }
    if (c.length === 0) this.used.push(c);
    c.push(o);
  }
  remove(o) { const c = this.cells.get(this.key(o.x, o.y)); if (!c) return; const k = c.indexOf(o); if (k >= 0) c.splice(k, 1); }
  query(x, y, r, out) {
    out.length = 0;
    const n = this.n, cs = this.cell;
    const x0 = clamp(((x - r) / cs) | 0, 0, n - 1), x1 = clamp(((x + r) / cs) | 0, 0, n - 1);
    const y0 = clamp(((y - r) / cs) | 0, 0, n - 1), y1 = clamp(((y + r) / cs) | 0, 0, n - 1);
    for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) {
      const c = this.cells.get(cy * n + cx); if (!c) continue;
      for (let k = 0; k < c.length; k++) out.push(c[k]);
    }
    return out;
  }
}

// ---------- 효과음 (WebAudio 합성, 외부 파일 없음) ----------
const SFX = {
  ctx: null, master: null, on: true, last: {},
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {}); return; }
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.master = this.ctx.createGain(); this.master.gain.value = 0.32; this.master.connect(this.ctx.destination);
      const len = this.ctx.sampleRate * 0.6; this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noise.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    } catch (e) { this.ctx = null; }
  },
  tone(type, f0, f1, dur, vol, delay = 0) {
    const c = this.ctx, t = c.currentTime + delay, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(this.master); o.start(t); o.stop(t + dur + 0.02);
  },
  burst(dur, vol, freq, q = 1) {
    const c = this.ctx, t = c.currentTime, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noise; f.type = 'lowpass'; f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(60, t + dur); f.Q.value = q;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f); f.connect(g); g.connect(this.master); s.start(t); s.stop(t + dur);
  },
  play(name) {
    if (!this.on || !this.ctx || this.ctx.state !== 'running') return;
    const now = performance.now(); const gap = { hit: 45, shot: 60, zap: 70, boom: 80 }[name] || 40;
    if (this.last[name] && now - this.last[name] < gap) return;
    this.last[name] = now;
    try {
      switch (name) {
        case 'shot': this.tone('square', 520, 180, 0.06, 0.05); break;
        case 'scatter': this.burst(0.18, 0.35, 2600); this.tone('sawtooth', 160, 60, 0.12, 0.08); break;
        case 'zap': this.tone('sawtooth', 1400, 300, 0.12, 0.06); this.burst(0.08, 0.12, 5000, 4); break;
        case 'hit': this.tone('triangle', 300, 120, 0.05, 0.05); break;
        case 'boom': this.burst(0.5, 0.55, 900); this.tone('sine', 120, 35, 0.4, 0.25); break;
        case 'pick': this.tone('sine', 880, 1320, 0.05, 0.04); break;
        case 'level': [523, 659, 784, 1046].forEach((f, i) => this.tone('triangle', f, f, 0.22, 0.12, i * 0.07)); break;
        case 'build': this.tone('square', 220, 440, 0.1, 0.08); this.burst(0.1, 0.15, 1800); break;
        case 'hurt': this.tone('sawtooth', 200, 80, 0.18, 0.15); break;
        case 'dash': this.burst(0.2, 0.2, 3000); break;
        case 'alarm': [0, 0.35].forEach(d => this.tone('square', 660, 440, 0.3, 0.08, d)); break;
        case 'break': this.burst(0.4, 0.4, 1400); this.tone('square', 140, 50, 0.3, 0.1); break;
        case 'nova': this.tone('sine', 300, 1200, 0.25, 0.12); this.burst(0.3, 0.2, 3000); break;
        case 'roar': this.tone('sawtooth', 90, 40, 1.0, 0.3); this.burst(1.0, 0.3, 500); break;
      }
    } catch (e) { }
  },
};
