# 음악 10곡 + 짧은 곡 3개 → snd/m_*.ogg. 끝 여운이 다음 반복과 겹치도록 (반복 길이, 전체 길이)를 js/musicdata.js 에 적는다
import json, sys; from syn import *
from functools import lru_cache
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
N = dict(C=0, D=2, E=4, F=5, G=7, A=9, B=11)
def P(s): # 'Bb3' → 미디 번호
    if isinstance(s, (int, float)): return s
    n = N[s[0]]; i = 1
    while s[i] in '#b': n += 1 if s[i] == '#' else -1; i += 1
    return n+12*(int(s[i:])+1)
hz = lambda m: 440*2**((m-69)/12)
def ch(s, o=4): # 화음 이름 → 음 목록
    r = s[:2] if len(s) > 1 and s[1] in '#b' else s[:1]; q = s[len(r):]; b = P(r+str(o)); iv = {'': (0, 4, 7), 'm': (0, 3, 7), 'm7': (0, 3, 7, 10), 'M7': (0, 4, 7, 11), '7': (0, 4, 7, 10), 'sus': (0, 5, 7), 'sus2': (0, 2, 7), 'dim': (0, 3, 6), 'add9': (0, 4, 7, 14), 'm9': (0, 3, 7, 14), '5': (0, 7, 12)}[q]; return [b+i for i in iv]
def add_syn(f, d, amp, det=(0,), vib=0): # 배음 합성: amp(h, t) → 크기
    t = T(d); o = np.zeros(len(t)); vb = 1+vib*np.sin(TAU*5.1*t)*np.clip(t*2-.4, 0, 1)
    for c in det:
        ph = TAU*np.cumsum(f*2**(c/1200)*vb)/SR+rng.uniform(0, 6)
        for h in range(1, 48):
            if f*h > 12000: break
            a = amp(h, t)
            if np.max(a) < 1e-4: continue
            o += a*np.sin(ph*h+h*1.3)
    return o/len(det)**.6
@lru_cache(None)
def note(i, m, d):
    f = hz(m); d = float(d)
    if i == 'pad': x = add_syn(f, d+1.4, lambda h, t: h**-1.1/(1+(f*h/(700+500*np.sin(np.pi*t/(d+1.4))))**4), (-9, 0, 8)); return x*env(len(x), min(1.1, d*.4), 1.3)*.5
    if i == 'str': x = add_syn(f, d+.5, lambda h, t: h**-.9/(1+(f*h/2600)**3), (-7, 0, 6), .004); return x*env(len(x), .11, .45)*.45
    if i == 'spic': x = add_syn(f, .32, lambda h, t: h**-.85*np.exp(-t*(7+h*.9)), (-5, 5)); return (x+filt(noise(.32), 1200, 5000)*exp(.32, .012)*.4)*env(len(x), .006, .06)*.7
    if i == 'brass': x = add_syn(f, d+.25, lambda h, t: h**-.75/(1+(f*h/(350+2300*np.minimum(1, t/.09)*np.exp(-t*.5)+300))**4), (-4, 3), .003); return x*env(len(x), .05, .22, .8, .2)*.5
    if i == 'choir': 
        def am(h, t): q = f*h; return h**-.6*sum(a/(1+((q-c)/w)**2) for c, w, a in ((560, 110, 1), (900, 130, .6), (2500, 260, .22), (3300, 300, .1)))
        x = add_syn(f, d+1.2, am, (-11, -3, 5, 12), .006); return x*env(len(x), min(.7, d*.35), 1.0)*.9
    if i == 'piano': x = add_syn(f, max(d, 1)+1.6, lambda h, t: h**-1.15*np.exp(-t*(.75+.33*h*(f/260)**.5))*(1+.0*t), (-1.2, 1.2)); return (x+filt(noise(len(x)/SR), 300, 2500)*np.exp(-T(len(x)/SR)/.008)*.25)*env(len(x), .002, .4)*.62
    if i == 'pluck': # 줄 튕김 (카플러스-스트롱)
        n = int((min(d, 1.6)+1.1)*SR); p = max(2, int(SR/f)); b = filt(noise(p/SR+.001), 0, 4200, 1)[:p]; o = np.empty(n); 
        for s in range(0, n, p): k = min(p, n-s); o[s:s+k] = b[:k]; b = (.996-.0006*(m-50)*.2)*(.5*b+.5*np.roll(b, 1))
        return norm(o, 1)*env(n, .001, .3)*.62
    if i == 'bell': t = T(d+2.2); return sum(a*np.sin(TAU*f*r*t)*np.exp(-t*k) for r, a, k in ((1, 1, 1.5), (2.76, .5, 2.6), (5.4, .25, 4.5), (8.9, .1, 7)))*env(len(t), .002, .4)*.5
    if i == 'glass': t = T(d+1.8); return (np.sin(TAU*f*t+1.6*np.exp(-t*3)*np.sin(TAU*f*3.5*t))+.4*np.sin(TAU*f*1.003*t))*env(len(t), .02, 1.6, .5, .7)*.42
    if i == 'bass': x = add_syn(f, d+.12, lambda h, t: h**-1.0/(1+(f*h/(260+700*np.exp(-t*7)))**4), (-3, 3)); return (x+np.sin(TAU*f*T(len(x)/SR))*.8)*env(len(x), .008, .1, .75, .15)*.62
    if i == 'sub': x = np.sin(TAU*f*T(d+.6))+.25*np.sin(TAU*2*f*T(d+.6)); return x*env(len(x), .3, .5)*.6
    if i == 'acid': x = add_syn(f, d+.05, lambda h, t: h**-.8*(1/(1+(f*h/(500+2400*np.exp(-t*12)))**6)+.5*np.exp(-((f*h-(500+2400*np.exp(-t*12)))/220)**2)), (0,)); return sat(x*env(len(x), .003, .04), 1.8)*.42
    if i == 'lead': x = add_syn(f, d+.3, lambda h, t: h**-1*(h % 2+.35)/(1+(f*h/3200)**3), (-8, 8), .006); return x*env(len(x), .03, .28)*.42
    if i == 'gtr': x = add_syn(f, d+.1, lambda h, t: h**-.7*np.exp(-t*(.6+h*.05)), (-6, 6)); y = add_syn(f*1.4983, d+.1, lambda h, t: h**-.7*np.exp(-t*(.6+h*.05)), (-5, 5)); return filt(sat(norm(x+y, 1), 9), 90, 3600)*env(len(x), .003, .07)*.42
@lru_cache(None)
def drum(k, v=0):
    if k == 'kick': return sat(mix((sweep(170, 44, .42, .032)*exp(.42, .12), 0, 1), (filt(noise(.02), 1500, 7000)*exp(.02, .004), 0, .6)), 1.8)
    if k == 'taiko': return sat(mix((sweep(150+v*20, 58+v*9, .9, .04)*exp(.9, .2), 0, 1), (filt(noise(.3), 80, 1100)*exp(.3, .04), 0, 1.5)), 1.5)
    if k == 'tom': return mix((sweep(260+v*40, 105+v*22, .5, .05)*exp(.5, .13), 0, 1), (filt(noise(.1), 300, 3000)*exp(.1, .015), 0, .6))
    if k == 'snare': return mix((filt(noise(.28), 900, 9000)*exp(.28, .06), 0, .9), (sweep(330, 185, .16, .02)*exp(.16, .045), 0, .7))
    if k == 'clap': return mix(*[(filt(noise(.16), 900, 5500)*exp(.16, .012 if j < 3 else .05), j*.011, .7) for j in range(4)])
    if k == 'hat': return filt(noise(.07), 6500, 15000)*exp(.07, .014)*.7
    if k == 'open': return filt(noise(.35), 6000, 15000)*exp(.35, .09)*.55
    if k == 'shk': return filt(noise(.09), 4000, 11000)*env(int(.09*SR), .025, .055)*.45
    if k == 'rim': return peak(noise(.06), [(1750, 1), (2600, .6)], 12)*exp(.06, .012)
    if k == 'anv': return peak(noise(.9), [(820, 1), (1370, .8), (2210, .7), (3460, .5)], 60)*exp(.9, .2)*.9
    if k == 'crash': return filt(noise(2.4), 2600, 15000)*exp(2.4, .55)*.55
    if k == 'rise': n = int(2.2*SR); return filt(noise(2.2), 500, 7000)*np.linspace(0, 1, n)**2.6*.6
    if k == 'boom': return sat(mix((sweep(110, 30, 2.4, .09)*exp(2.4, .6), 0, 1), (filt(noise(1.2), 30, 420)*exp(1.2, .2), 0, 1.1)), 1.4)
def bright(x): # 노트북 스피커용: 저음을 조금 덜고 1.2 kHz 위를 올린다
    m = 1 << int(np.ceil(np.log2(len(x)))); f = np.fft.rfftfreq(m, 1/SR)+1e-6; g = (1+2.6/(1+(1300/f)**2)+1.2/(1+(4500/f)**2))*(1-.35/(1+(f/110)**2)); return np.fft.irfft(np.fft.rfft(x, m)*g, m)[:len(x)]
class Song:
    def __init__(s, bpm, bars, beats=4, sec=2.6, dark=4200, tail=4): s.q = 60/bpm; s.beats = beats; s.L = bars*beats*s.q; n = int((s.L+tail+2)*SR); s.d = np.zeros((n, 2)); s.w = np.zeros((n, 2)); s.sec, s.dark, s.tail = sec, dark, tail
    def put(s, x, b, v=1, pan=0, wet=.25): # b: 박 위치
        i = max(0, int(b*s.q*SR))
        if i >= len(s.d): return
        x = x[:len(s.d)-i]; l, r = np.cos((pan+1)*np.pi/4)*v, np.sin((pan+1)*np.pi/4)*v
        for c, g in ((0, l), (1, r)): s.d[i:i+len(x), c] += x*g*1.3; s.w[i:i+len(x), c] += x*g*wet*1.3
    def n(s, i, m, b, d, v=1, pan=0, wet=.25): s.put(note(i, P(m), round(d*s.q, 3)), b, v, pan, wet)
    def chord(s, i, ms, b, d, v=1, wet=.35, spread=.6): [s.n(i, m, b, d, v, spread*(2*j/max(1, len(ms)-1)-1), wet) for j, m in enumerate(ms)]
    def line(s, i, seq, b, v=1, pan=0, wet=.3, tr=0): # 'D4:2 A4:1 -:1'
        for tok in seq.split():
            p, d = tok.split(':'); d = float(d)
            if p != '-': s.n(i, P(p)+tr, b, d*.96, v, pan, wet)
            b += d
    def pat(s, k, p, b, v=1, pan=0, wet=.12, step=.25, hum=.12): # 'x..x' 무늬 (X 강하게)
        for j, c in enumerate(p.replace(' ', '')):
            if c != '.': s.put(drum(k), b+j*step+rng.uniform(-.004, .004), v*(1 if c == 'X' else .62)*(1+rng.uniform(-hum, hum)), pan, wet)
    def out(s, name, vol=.17, loop=True):
        for c in (0, 1): w = conv(s.w[:, c], ir(s.sec, s.dark, 11+c)); s.d[:, c] += w[:len(s.d)]*1.1
        x = s.d[:int((s.L+s.tail)*SR)]; x = np.stack([bright(filt(x[:, c], 34, 15000, 1)) for c in (0, 1)], 1); x *= vol/np.sqrt((x[:int(s.L*SR)]**2).mean()); e = np.sqrt(np.maximum(1e-9, filt((x**2).mean(1), 0, 3, 1).clip(1e-9))); x *= (1/(1+np.maximum(0, e/vol-1.15)*.5))[:, None]; x = np.tanh(x*1.05); x = x*min(1, .93/np.abs(x).max()); k = int(2.4*SR); x[-k:] *= (np.cos(np.linspace(0, np.pi/2, k))**2)[:, None]
        save(x, os.path.join(ROOT, 'snd', f'm_{name}.ogg'), 3.2); print(name, round(s.L, 1), '초', os.path.getsize(os.path.join(ROOT, 'snd', f'm_{name}.ogg'))//1024, 'KB', flush=True); return [round(s.L, 3), round(len(x)/SR, 3), 1 if loop else 0]
# 주제 선율(라단조): 무너진 세계를 다시 세우는 사람들
TH_A = 'D4:2 A4:1.5 G4:.5 F4:2 E4:1 F4:1 G4:2 Bb4:1.5 A4:.5 A4:4'
TH_B = 'D4:2 A4:1.5 Bb4:.5 C5:2 A4:1 G4:1 F4:1.5 G4:.5 E4:1 C#4:1 D4:4'
def title():
    s = Song(70, 24, sec=3.6); pr = 'Dm Bb F C Gm Dm Bb Asus'.split()
    for r in range(3):
        for j, c in enumerate(pr):
            b = (r*8+j)*4; s.chord('pad', ch(c, 3), b, 4, .5+.12*r); s.n('sub', ch(c, 2)[0]-12, b, 4, .5)
            if r: s.chord('choir', ch(c, 4), b, 4, .20+.16*(r-1))
            A = ch(c, 4)+[ch(c, 4)[0]+12]; [s.n('piano' if r < 2 else 'pluck', A[(0, 1, 2, 3, 2, 1, 2, 1)[k]], b+k*.5, .5, .24, .35*(-1)**k, .4) for k in range(8)]
            if r == 2: s.pat('taiko', 'X..x..x.X..x.xxx', b, .75, 0, .35); s.n('str', ch(c, 3)[0], b, 4, .4, -.3); s.n('str', ch(c, 3)[2], b, 4, .34, .3)
        s.line('piano' if r == 0 else 'str' if r == 1 else 'brass', TH_A, r*32, .62 if r < 2 else .6, .1, .45, 0); s.line('piano' if r == 0 else 'str' if r == 1 else 'brass', TH_B, r*32+16, .62 if r < 2 else .6, .1, .45, 0)
        if r == 2: s.line('str', TH_A, 64, .34, -.2, .4, 12); s.line('str', TH_B, 80, .34, -.2, .4, 12)
        s.put(drum('boom'), r*32, .5+.15*r, 0, .5)
    s.put(drum('rise'), 64-2.2/s.q, .4, 0, .4); return s.out('title')
def field(): # 황무지 탐험: 기타 아르페지오와 낮은 북
    s = Song(84, 32, sec=2.6); pr = 'Dm9 Dm9 Bb F Gm Gm Asus A Dm9 F C Gm Bb F Asus Dm'.split()
    for j in range(32):
        c = pr[j % 16]; b = j*4; A = ch(c, 3); s.chord('pad', ch(c, 3), b, 4, .34); s.n('bass', A[0]-12, b, 1.4, .5); s.n('bass', A[0]-12, b+2.5, .5, .34)
        A = A+[A[0]+12, A[1]+12]; [s.n('pluck', A[(0, 2, 3, 1, 4, 2, 3, 2)[k] % len(A)], b+k*.5, .8, .34+.10*(k == 0), -.35 if k % 2 else .3, .3) for k in range(8)]
        if j >= 4: s.pat('taiko', 'x.....x...x.....', b, .34, -.1, .35); s.pat('shk', '..x...x...x...x.', b, .30, .4)
        if j % 8 == 7: s.pat('tom', '........x.x.xx.x', b, .28, .2, .35)
        if j >= 16: s.pat('rim', '....x.......x..x', b, .22, -.4, .3)
    s.line('lead', TH_A, 32, .3, .15, .5); s.line('lead', TH_B, 48, .3, .15, .5); s.line('str', 'A4:3 G4:1 F4:4 E4:3 D4:1 G4:4 Bb4:3 A4:1 F4:4 E4:4 D4:4', 64, .34, -.2, .45); s.line('str', TH_A, 96, .36, -.15, .45); s.line('piano', TH_B, 112, .5, .1, .45); return s.out('field', .15)
def calm(): # 설원 · 숲: 유리 종과 넓은 여백
    s = Song(62, 24, sec=4.6, dark=5200, tail=5); pr = 'Am9 F Cadd9 G Dm9 F Am9 Esus'.split()
    for j in range(24):
        c = pr[j % 8]; b = j*4; s.chord('pad', ch(c, 3), b, 4, .46, .5); s.n('sub', ch(c, 2)[0]-12, b, 4, .36); A = ch(c, 5); [s.n('glass', A[k], b+t, 1.5, .26, p, .7) for k, t, p in ((0, 0, -.5), (2, 1.5, .5), (1, 2.75, 0))]
        if j >= 8: s.n('bell', ch(c, 6)[(j*2) % 3], b+3.25, 1, .13, .6*(-1)**j, .8)
        if j >= 12: s.chord('choir', ch(c, 4)[:3], b, 4, .17, .6)
    s.line('piano', 'E4:3 A4:1 C5:4 B4:2 G4:2 D4:4 F4:3 A4:1 C5:2 A4:2 B4:4 B4:4', 32, .5, 0, .6); s.line('str', 'E4:3 A4:1 C5:4 E5:2 D5:2 B4:4 A4:3 F4:1 A4:2 C5:2 A4:4 B4:4', 64, .3, .1, .6); return s.out('calm', .13)
def city(): # 정착지 · 도시: 따뜻한 걸음
    s = Song(96, 32, sec=1.8, dark=5000); pr = 'F C Dm Bb F C Bb C'.split()
    for j in range(32):
        c = pr[j % 8]; b = j*4; A = ch(c, 4); s.chord('pad', ch(c, 3), b, 4, .26); [s.n('bass', ch(c, 2)[k], b+t, d, .46) for k, t, d in ((0, 0, 1.3), (2, 1.5, .4), (0, 2, .9), (2, 3, .8))]; [s.n('pluck', m, b+t, .7, .26, .4*(i-1), .25) for t in (0, 1, 1.5, 2.5, 3) for i, m in enumerate(A)]
        s.pat('kick', 'X.......x.x.....', b, .42, 0, .08); s.pat('rim', '....x.......x...', b, .34, -.2, .2); s.pat('shk', 'x.xxx.xxx.xxx.xx', b, .26, .4)
        if j >= 16: s.pat('hat', '..x...x...x...x.', b, .24, -.4)
    M1 = 'C5:1 A4:1 F4:1 G4:1 G4:3 E4:1 F4:1 A4:1 D5:1 C5:1 Bb4:4 A4:1 C5:1 F5:1.5 E5:.5 E5:3 C5:1 D5:1 Bb4:1 G4:1 F4:1 G4:4'; s.line('piano', M1, 32, .5, .1, .35); s.line('lead', M1, 64, .26, -.1, .4); s.line('glass', 'C6:4 G5:4 A5:4 F5:4 C6:4 E6:4 D6:4 C6:4', 96, .2, .3, .5); s.line('piano', M1, 96, .5, .1, .35); return s.out('city', .15)
def battle(): # 전투: 빠른 현악 반복 · 북 · 금관
    s = Song(144, 40, sec=1.6, dark=4600, tail=3); pr = 'Dm Dm Bb C Dm Dm Gm A'.split()
    for j in range(40):
        c = pr[j % 8]; b = j*4; A = ch(c, 3); B2 = j >= 16; O = [A[0], A[0], A[2], A[0], A[0]+12, A[0], A[2], A[1]]
        for k in range(16 if B2 else 8): s.n('spic', O[k % 8]+(12 if B2 and k % 8 > 5 else 0), b+k*(.25 if B2 else .5), .25, .62 if k % 4 == 0 else .42, -.3, .2)
        [s.n('gtr' if j >= 8 else 'bass', A[0]-12, b+t, d, .42 if t == 0 else .32, .15, .1) for t, d in ((0, .4), (.75, .2), (1.5, .4), (2, .2), (2.75, .2), (3.25, .3))]; s.n('sub', A[0]-24, b, 3.6, .3)
        s.pat('taiko', ('X..x..X...x.X.xx', 'X..x..X.x.x.Xxxx')[j % 2], b, .66, 0, .3)
        if j >= 8: s.pat('kick', 'X...x...X...x...', b, .5, 0, .05); s.pat('snare', '....X.......X..x', b, .40, .1, .2); s.pat('hat', 'x.x.x.x.x.x.x.x.', b, .28, .4)
        if j >= 16: s.chord('str', ch(c, 4), b, 4, .22, .3)
        if j % 8 == 7: s.pat('tom', 'x.x.xx.xx.xxxxxx', b, .42, -.2, .3); s.put(drum('crash'), b+4 if j < 39 else 0, .4, 0, .3)
    R = 'D4:.75 D4:.75 F4:.5 A4:2 Bb4:1.5 A4:.5 G4:2 F4:.75 F4:.75 G4:.5 A4:2 G4:1.5 E4:.5 C#4:2 D4:.75 D4:.75 F4:.5 A4:2 D5:1.5 C5:.5 A4:2 Bb4:1 A4:1 G4:1 F4:1 E4:2 A4:2'
    s.line('brass', R, 32, .5, .1, .3); s.line('brass', R, 64, .5, .1, .3); s.line('brass', R, 64, .36, -.2, .3, -12); s.line('lead', TH_A.replace('D4:2 A4:1.5', 'D4:2 A4:1.5'), 96, .4, 0, .35, 12); s.line('lead', TH_B, 112, .4, 0, .35, 12); s.line('brass', R, 128, .55, .1, .3); s.line('choir', 'D5:8 Bb4:4 C5:4 D5:8 G4:4 A4:4', 128, .4, 0, .5); return s.out('battle', .19)
def boss(): # 보스: 무겁고 어긋난 박자, 합창과 모루
    s = Song(126, 36, sec=2.2, dark=3800, tail=4); pr = 'Dm Eb Dm C# Dm Eb Gm A'.replace('C#', 'C#dim').split()
    for j in range(36):
        c = pr[j % 8]; b = j*4; A = ch(c, 3); [s.n('gtr', A[0]-12, b+t, d, .5, p, .1) for t, d in ((0, .35), (.5, .2), (.75, .2), (1.5, .6), (2.5, .2), (3, .35), (3.5, .2)) for p in (-.35, .35)]; s.n('sub', A[0]-24, b, 3.8, .45); s.pat('taiko', 'X.xx..X...xxX.x.', b, .72, 0, .35); s.pat('kick', 'X.x...X...x.X...', b, .5)
        if j >= 4: s.chord('choir', ch(c, 4), b, 3.6, .46, .45); s.pat('anv', '....X.......X...', b, .22, .3, .4)
        if j >= 12: [s.n('spic', A[(0, 1, 2, 1)[k % 4]]+12, b+k*.25, .25, .42, -.35, .2) for k in range(16)]; s.pat('snare', '....X.......X.xx', b, .36, 0, .2)
        if j % 4 == 0: s.put(drum('boom'), b, .42, 0, .4)
        if j % 8 == 7: s.pat('tom', 'X.xxX.xxX.xxxxxx', b, .42, .2, .3)
    R = 'D3:1.5 Eb3:.5 D3:1 A2:1 Bb2:3 A2:1 D3:1.5 F3:.5 E3:1 C#3:1 E3:4 D3:1.5 Eb3:.5 D3:1 A3:1 Bb3:3 A3:1 G3:1.5 F3:.5 Eb3:1 D3:1 C#3:4'; s.line('brass', R, 48, .72, 0, .35); s.line('brass', R, 48, .4, .2, .35, 12); s.line('brass', TH_A, 80, .6, 0, .35); s.line('brass', TH_B, 96, .6, 0, .35); s.line('str', TH_A, 80, .4, -.2, .4, 12); s.line('str', TH_B, 96, .4, -.2, .4, 12); s.line('brass', R, 112, .72, 0, .35); return s.out('boss', .195)
def final(): # ORPHEUS: 기계 맥박 위에 뒤틀린 주제
    s = Song(132, 40, sec=2.4, dark=5000, tail=4); pr = 'Bm Bm G F# Bm D Em F#'.split(); D7 = -3
    for j in range(40):
        c = pr[j % 8]; b = j*4; A = ch(c, 2); q = [0, 12, 7, 12, 3 if 'm' in c else 4, 12, 7, 10]; [s.n('acid', A[0]+q[k % 8], b+k*.25, .22, .40 if k % 4 else .52, .3*np.sin(k*.8+j), .15) for k in range(16)]; s.n('sub', A[0]-12, b, 3.8, .4)
        if j >= 4: s.pat('kick', 'X...X...X...X...', b, .62, 0, .03); s.pat('open', '..x...x...x...x.', b, .24, .3)
        if j >= 8: s.pat('clap', '....X.......X...', b, .36, 0, .25); s.chord('choir', ch(c, 4), b, 3.8, .42, .5)
        if j >= 16: s.pat('taiko', 'X..x..x.X..x.xxx', b, .5, 0, .3); s.chord('str', ch(c, 4), b, 4, .24, .35)
        if j % 8 == 7: s.put(drum('rise'), b+4-2.2/s.q, .3, 0, .3); s.pat('snare', '........x.x.xxxx', b, .34, 0, .2)
        if j % 8 == 0: s.put(drum('crash'), b, .36, 0, .3); s.put(drum('boom'), b, .4, 0, .4)
    for o, i, v in ((32, 'glass', .42), (64, 'lead', .42), (96, 'brass', .6), (128, 'brass', .6)): s.line(i, TH_A, o, v, .1, .45, D7+(12 if i != 'brass' else 0)); s.line(i, TH_B, o+16, v, .1, .45, D7+(12 if i != 'brass' else 0))
    s.line('choir', TH_A, 128, .5, -.1, .5, D7+12); s.line('choir', TH_B, 144, .5, -.1, .5, D7+12); return s.out('final', .19)
def deep(): # 심해: 박자 없는 압력
    s = Song(50, 16, sec=6, dark=2600, tail=6); pr = 'Em9 Cadd9 Am9 Bsus Em9 G Am9 B'.replace('B ', 'B ').split()
    for j in range(16):
        c = pr[j % 8]; b = j*4; s.chord('pad', [m-12 for m in ch(c, 3)], b, 4, .55, .6); s.n('sub', ch(c, 2)[0]-12, b, 4, .55); s.n('glass', ch(c, 5)[(j*2) % 3], b+1+(j % 3)*.5, 2, .24, .7*(-1)**j, .9); s.n('bell', ch(c, 5)[(j+1) % 3], b+2.75, 2, .12, -.5*(-1)**j, 1)
        if j % 4 == 0: s.put(drum('boom'), b, .3, 0, .8)
        if j >= 4: s.chord('choir', ch(c, 3), b, 4, .26, .7)
    s.line('str', 'B3:6 G3:2 E4:6 D4:2 C4:4 A3:4 B3:8', 32, .3, .1, .7); return s.out('deep', .13)
def under(): # 던전 · 지하 · 건물 안: 낮은 긴장
    s = Song(76, 24, sec=3.4, dark=3000, tail=5); pr = 'Dm Dm Ebadd9 Dm Bbm Dm Gm Asus'.split()
    for j in range(24):
        c = pr[j % 8]; b = j*4; s.chord('pad', [m-12 for m in ch(c, 3)], b, 4, .42, .5); s.n('sub', ch(c, 2)[0]-12, b, 4, .5); s.pat('taiko', 'x..x............' if j % 2 else 'x..x......x.....', b, .3, 0, .5)
        for k in range(8): (s.n('spic', ch(c, 3)[(0, 0, 1, 0, 2, 0, 1, 0)[k]], b+k*.5, .25, .20+.05*(k % 4 == 0), -.35, .45) if j >= 8 else None)
        if j % 2: s.pat('anv', '..........x.....', b, .09, .5, .9); s.n('glass', ch(c, 6)[j % 3], b+1.5, 1, .1, -.6, .9)
        if j % 4 == 3: s.n('choir', ch(c, 4)[1], b, 4, .3, .2, .7)
    s.line('piano', 'D4:3 Eb4:1 D4:4 A3:3 Bb3:1 A3:4 F4:3 E4:1 D4:4 G3:4 A3:4', 64, .4, .2, .6); return s.out('under', .13)
def ride(): # 열차 여행: 달리는 박자 위의 밝은 주제
    s = Song(108, 32, sec=2.0, dark=5200); pr = 'D A Bm G D A G A'.split()
    for j in range(32):
        c = pr[j % 8]; b = j*4; A = ch(c, 4); s.chord('pad', ch(c, 3), b, 4, .3); [s.n('pluck', (A+[A[0]+12])[(0, 2, 3, 2, 1, 2, 3, 2)[k]], b+k*.5, .6, .32, .4*(-1)**k, .25) for k in range(8)]; [s.n('bass', ch(c, 2)[0], b+t, .45, .4) for t in (0, 1, 2, 3)]; [s.n('bass', ch(c, 2)[2], b+t, .4, .26) for t in (.5, 2.5)]
        s.pat('shk', 'xx.xxx.xxx.xxx.x', b, .28, .35); s.pat('kick', 'X.......X.......', b, .36, 0, .06)
        if j >= 8: s.pat('rim', '....x.......x...', b, .3, -.2, .2)
        if j >= 16: s.chord('str', ch(c, 4), b, 4, .2, .35)
    M = 'D5:2 A4:1.5 B4:.5 C#5:2 A4:2 B4:1.5 C#5:.5 D5:1 F#5:1 E5:4 D5:2 F#5:1.5 E5:.5 C#5:2 A4:2 B4:1.5 A4:.5 G4:1 B4:1 A4:4'; s.line('piano', M, 32, .5, .1, .35); s.line('str', M, 64, .4, -.1, .4); s.line('piano', M, 96, .46, .15, .35); s.line('str', M, 96, .26, -.2, .4, 12); return s.out('ride', .15)
def ending():
    s = Song(66, 24, sec=3.8, tail=6); pr = 'D A Bm G D F#m G A'.replace('F#m', 'F#m').split()
    for j in range(24):
        c = pr[j % 8] if j < 23 else 'D'; b = j*4; A = ch(c, 4); s.chord('pad', ch(c, 3), b, 4, .42); s.n('sub', ch(c, 2)[0]-12, b, 4, .4); [s.n('piano', (A+[A[0]+12])[(0, 1, 2, 3, 2, 1, 2, 1)[k]], b+k*.5, .6, .28, .3*(-1)**k, .4) for k in range(8)]
        if j >= 8: s.chord('str', ch(c, 4), b, 4, .26, .4)
        if j >= 16: s.chord('choir', ch(c, 4), b, 4, .32, .5); s.pat('taiko', 'X.......x.......', b, .4, 0, .4)
    M = 'D5:2 A4:1.5 G4:.5 F#4:2 E4:1 F#4:1 G4:2 B4:1.5 A4:.5 A4:4 D5:2 A4:1.5 B4:.5 C#5:2 A4:2 G4:1.5 A4:.5 F#4:1 E4:1 D4:4'; s.line('piano', M, 0, .55, .1, .45); s.line('str', M, 32, .42, 0, .45); s.line('brass', M, 64, .5, .1, .45); s.line('str', M, 64, .34, -.2, .45, 12); return s.out('ending', .16)
def win(): s = Song(120, 3, sec=2.4, tail=2); s.line('brass', 'D4:.5 F#4:.5 A4:.5 D5:1.5 C5:1 E5:1 D5:5', 0, .6); s.line('brass', 'D3:1.5 A3:1.5 G3:1 C4:1 D4:5', 0, .45); s.chord('str', ch('D', 4), 3, 6, .4); s.chord('choir', ch('D', 4), 5, 5, .5); s.pat('taiko', 'X.x.x.X...X.X.X.....X...', 0, .7, 0, .4); s.put(drum('crash'), 5, .6, 0, .4); return s.out('win', .17, False)
def lose(): s = Song(72, 3, sec=3.6, tail=2); s.line('str', 'A4:1 G4:1 F4:1 E4:1 D4:5', 0, .5); s.chord('pad', ch('Dm', 3), 0, 4, .5); s.chord('pad', ch('Bb', 3), 4, 5, .5); s.put(drum('boom'), 0, .8, 0, .6); s.put(drum('boom'), 4, .6, 0, .6); return s.out('lose', .14, False)
def found(): s = Song(90, 2, sec=3.2, tail=2); s.line('glass', 'D5:.5 A5:.5 F5:.5 C6:2.5', 0, .5, 0, .6); s.chord('pad', ch('BbM7', 3), 0, 4, .5); s.n('sub', 'Bb1', 0, 4, .4); s.n('bell', 'A5', 2, 2, .3, .3, .8); return s.out('found', .12, False)
ALL = dict(title=title, field=field, calm=calm, city=city, battle=battle, boss=boss, final=final, deep=deep, under=under, ride=ride, ending=ending, win=win, lose=lose, found=found)
if __name__ == '__main__':
    want = sys.argv[1].split(',') if len(sys.argv) > 1 else list(ALL); D = os.path.join(ROOT, 'snd')
    for k in want: json.dump(ALL[k](), open(os.path.join('/tmp', f'bzm_{k}.json'), 'w'))
    if all(os.path.exists(f'/tmp/bzm_{k}.json') for k in ALL): open(os.path.join(ROOT, 'js', 'musicdata.js'), 'w').write('// tools/audio/music.py 가 만든 파일 — 곡: [반복 길이 초, 여운 포함 길이 초, 반복 여부]\nconst MUSIC_META = '+json.dumps({k: json.load(open(f'/tmp/bzm_{k}.json')) for k in ALL}, separators=(',', ':'))+';\n')
