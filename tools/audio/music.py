# 음악 11곡 + 짧은 곡 3개 → snd/m_*.mp3. 끝 여운이 다음 반복과 겹치도록 (반복 길이, 전체 길이)를 js/musicdata.js 에 적는다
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
    m = 1 << int(np.ceil(np.log2(len(x)))); f = np.fft.rfftfreq(m, 1/SR)+1e-6; g = (1+1.5/(1+(1100/f)**2)+.5/(1+(4500/f)**2))*(1-.35/(1+(f/110)**2)); return np.fft.irfft(np.fft.rfft(x, m)*g, m)[:len(x)]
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
        save(x, os.path.join(ROOT, 'snd', f'm_{name}.mp3')); print(name, round(s.L, 1), '초', os.path.getsize(os.path.join(ROOT, 'snd', f'm_{name}.mp3'))//1024, 'KB', flush=True); return [round(s.L, 3), round(len(x)/SR, 3), int(loop)]
# 주제 선율(라단조): 무너진 세계를 다시 세우는 사람들
TH_A = 'D4:2 A4:1.5 G4:.5 F4:2 E4:1 F4:1 G4:2 Bb4:1.5 A4:.5 A4:4'
TH_B = 'D4:2 A4:1.5 Bb4:.5 C5:2 A4:1 G4:1 F4:1.5 G4:.5 E4:1 C#4:1 D4:4'
# ---------- 음산한 재료: 저음 웅웅거림 · 활로 긁은 쇠 · 뒤집힌 피아노 · 숨소리 · 미끄러지는 소리 ----------
def drone(s, m, b, d, v=.5, fifth=True): # d 박 동안 천천히 부푸는 낮은 소리
    sec = d*s.q+2; f = hz(P(m)); t0 = T(sec); br = 420+260*np.sin(TAU*t0/11+rng.uniform(0, 6)); x = add_syn(f, sec, lambda h, t: h**-1.0/(1+(f*h/br[:len(t)])**4), (-16, 0, 13))
    if fifth: x = x+.35*add_syn(f*1.4983, sec, lambda h, t: h**-1.2/(1+(f*h*1.5/br[:len(t)])**4), (-9, 10))
    s.put(x*env(len(x), min(4, sec*.3), min(4, sec*.35))*.5, b, v, 0, .3)
def bow(s, f, b, d, v=.2, pan=0): n = noise(d); x = norm(peak(n, [(f, 1), (f*2.76, .5), (f*5.4, .22)], 120), 1)*np.sin(np.pi*np.linspace(0, 1, len(n))**.7)**2; s.put(x, b, v, pan, 1.1)
def revp(s, m, b, v=.4, pan=0): x = note('piano', P(m), 1.0)[::-1]; s.put(x, max(0, b-len(x)/SR/s.q), v, pan, .7)
def breath(s, b, d, v=.15, pan=0): x = peak(noise(d), [(620, 1), (1150, .7), (2300, .35)], 2.2)*np.sin(np.pi*np.linspace(0, 1, int(d*SR)))**2; s.put(norm(x, 1), b, v, pan, .9)
def gliss(s, a, c, b, d, v=.2, pan=0): x = sweep(hz(P(a)), hz(P(c)), d); x = (x+.35*np.sin(2*np.arcsin(np.clip(x, -1, 1))))*np.sin(np.pi*np.linspace(0, 1, len(x)))*(1+.25*np.sin(TAU*4.3*T(d)[:len(x)])); s.put(x, b, v, pan, .9)
def thud(s, b, v=.5): s.put(mix((sweep(82, 36, .5, .05)*exp(.5, .15), 0, 1), (filt(noise(.3), 40, 260)*exp(.3, .06), 0, .5)), b, v, 0, .5)
def title(): # 빈 요새에 남은 피아노
    s = Song(50, 18, sec=6.5, dark=3000, tail=7); [drone(s, m, b, 18, .5) for m, b in (('D2', 0), ('Bb1', 16), ('D2', 32), ('Eb2', 48), ('D2', 58))]
    s.line('piano', 'D4:3 A4:5 -:4 F4:2 E4:6 -:4 D4:3 A4:3 Bb4:6 -:4 G4:2 C#4:6 -:6 D4:3 A3:6', 4, .42, -.1, .8); [revp(s, m, b, .3, .4) for m, b in (('A4', 22), ('Eb5', 47), ('D5', 62))]
    s.chord('choir', [P('D3'), P('Eb3'), P('A3')], 34, 9, .22, .9); s.chord('choir', [P('D3'), P('A3')], 56, 9, .22, .9); [bow(s, f, b, 7, v, p) for f, b, v, p in ((622, 12, .13, .6), (587, 28, .12, -.6), (932, 50, .1, .4))]; [breath(s, b, 5, .07, p) for b, p in ((19, -.5), (40, .5))]; s.put(drum('boom'), 0, .4, 0, .8); s.put(drum('boom'), 48, .3, 0, .8); return s.out('title', .10, 2)
def field(): # 황무지: 거의 비어 있음 — 바람 사이로 몇 음
    s = Song(48, 18, sec=6, dark=2800, tail=7); [drone(s, m, b, d, .42) for m, b, d in (('D2', 0, 20), ('C2', 22, 16), ('D2', 42, 24))]
    s.line('pluck', 'D3:1.5 A3:7 -:6 D3:1.5 Ab3:8 -:8 F3:1.5 E3:8 -:7 D3:1.5 A3:1.5 Eb4:8', 5, .34, -.25, .8); s.line('piano', 'A4:6 -:16 E4:2 F4:8 -:14 D4:6', 13, .26, .35, .95)
    [bow(s, f, b, 8, v, p) for f, b, v, p in ((440, 9, .13, -.6), (466, 30, .12, .6), (698, 52, .09, -.3))]; gliss(s, 'A4', 'G#4', 36, 9, .06, .3); [breath(s, b, 6, .06, p) for b, p in ((18, .5), (46, -.5))]; thud(s, 21, .4); thud(s, 41, .4); return s.out('field', .085, 2)
def calm(): # 설원 · 숲: 얼어붙은 오르골
    s = Song(44, 16, sec=7, dark=4200, tail=8); [drone(s, m, b, d, .34) for m, b, d in (('A1', 0, 22), ('F1', 24, 16), ('A1', 42, 20))]
    s.line('bell', 'E5:1 C5:1 B4:6 -:7 E5:1 C5:1 G#4:7 -:9 A4:1 B4:1 F5:7 -:7 E5:1 C5:1 B4:1 A4:6', 4, .16, .3, 1.0); s.line('glass', 'A3:9 -:9 G#3:8 -:9 A3:9', 9, .2, -.4, .9); s.chord('choir', [P('A3'), P('B3'), P('E4')], 28, 8, .15, .95); [bow(s, f, b, 9, .09, p) for f, b, p in ((880, 14, -.6), (831, 38, .6), (1319, 50, 0))]; revp(s, 'E4', 27, .25); return s.out('calm', .08, 2)
def city(): # 정착지: 사람은 있지만 비어 보이는 거리
    s = Song(54, 18, sec=5, dark=3000, tail=6); [drone(s, m, b, d, .3) for m, b, d in (('F2', 0, 18), ('D2', 20, 16), ('Bb1', 38, 14), ('F2', 54, 16))]
    for b, c in ((2, 'Dm'), (12, 'BbM7'), (24, 'Gm'), (34, 'Asus'), (46, 'Dm'), (58, 'BbM7')): [s.n('piano', m, b+n*.7, 5, .26, .3*(n-1), .65) for n, m in enumerate(ch(c, 3))]
    s.line('piano', 'A4:2 F4:6 -:12 D5:2 C5:2 A4:6 -:12 F4:2 E4:7', 6, .32, .2, .8); s.line('str', 'D4:8 -:10 Bb3:8 -:8 A3:9', 16, .16, -.3, .8); bow(s, 587, 30, 7, .07, .6); breath(s, 44, 5, .05, -.4); return s.out('city', .085, 2)
def battle(): # 전투: 쫓기는 심장 박동, 낮은 현이 끊어지며 다가온다
    s = Song(92, 28, sec=3.2, dark=3000, tail=5); [drone(s, m, b, d, .5) for m, b, d in (('D2', 0, 32), ('Eb2', 32, 24), ('D2', 56, 28), ('C#2', 84, 28))]
    for j in range(28):
        b = j*4; r = P(('D2', 'D2', 'Eb2', 'D2')[(j//4) % 4]); thud(s, b, .75); thud(s, b+.45, .5)
        if j % 2: thud(s, b+2.5, .45)
        if j >= 2 and j % 4 != 3: [s.n('spic', r+12+q, b+w, .25, v, -.3, .35) for q, w, v in ((0, 0, .5), (0, .5, .3), (1, 1.5, .42), (0, 2.5, .34))+(((6, 3, .4), (5, 3.5, .3)) if j >= 12 else ())]
        if j % 4 == 3: s.pat('taiko', '....x.....x..xxx' if j > 8 else '..........x.....', b, .5, .2, .5); s.chord('str', [r+24, r+25, r+30], b+2, 2, .24, .6)
        if j >= 12 and j % 4 == 0: s.chord('choir', [r+12, r+13, r+18], b, 7, .3, .7); s.put(drum('boom'), b, .45, 0, .6)
    [gliss(s, a, c, b, 5, .11, p) for a, c, b, p in (('D5', 'Eb5', 26, .6), ('A4', 'Bb5', 58, -.6), ('D5', 'G#5', 90, .4))]; [bow(s, f, b, 4, .16, p) for f, b, p in ((1244, 14, .5), (1175, 46, -.5), (1661, 78, .5))]; s.line('brass', 'D3:3 Eb3:5 -:8 D3:2 Ab3:6 -:8 D3:3 C#3:6', 64, .4, 0, .6); return s.out('battle', .114)
def boss(): # 보스: 무거운 발걸음과 겹친 목소리
    s = Song(66, 20, sec=4.5, dark=2600, tail=6); [drone(s, m, b, d, .55) for m, b, d in (('D1', 0, 26), ('Eb1', 24, 20), ('D1', 42, 22), ('Ab1', 60, 20))]
    for j in range(20):
        b = j*4; s.put(drum('boom'), b, .62, 0, .5); s.pat('taiko', ('X.......x..x....', 'X.....x.......xx')[j % 2], b, .6, 0, .5)
        if j % 2: s.put(drum('anv'), b+2, .13, .5*(-1)**(j//2), .9)
        r = P(('D3', 'D3', 'Eb3', 'D3', 'C#3')[(j//2) % 5]); (s.chord('choir', [r, r+1, r+6, r+12], b, 5, .34, .7) if j >= 4 and j % 2 == 0 else None)
        if j >= 8: [s.n('spic', r-12+q, b+w, .25, .42, -.35, .3) for q, w in ((0, 0), (0, .5), (1, 1), (0, 2), (6, 2.5))]
    s.line('brass', 'D2:3 Eb2:5 D2:3 A2:3 Ab2:6 -:4 D2:3 Eb2:5 F2:2 E2:2 C#2:8', 24, .75, 0, .5); [gliss(s, a, c, b, 6, .1, p) for a, c, b, p in (('D4', 'Ab4', 20, .6), ('Eb5', 'D5', 44, -.6), ('A4', 'Eb4', 66, .5))]; [breath(s, b, 4, .13, p) for b, p in ((14, .6), (38, -.6), (62, .4))]; return s.out('boss', .117)
def final(): # ORPHEUS: 식어 가는 기계의 맥박, 부서진 주제
    s = Song(76, 24, sec=5, dark=3400, tail=6); [drone(s, m, b, d, .5) for m, b, d in (('B1', 0, 32), ('C2', 30, 20), ('B1', 48, 26), ('F1', 72, 26))]
    for j in range(24):
        b = j*4; thud(s, b, .8); s.put(drum('rim'), b+1.75, .16, .6, .9); s.put(drum('rim'), b+2, .1, -.6, .9)
        if j % 4 != 3: [s.n('acid', P('B1')+q, b+w, .3, v, p, .4) for q, w, v, p in ((0, 0, .3, 0), (12, .75, .15, .5), (1, 1.5, .24, -.4), (12, 3, .12, .5))]
        if j >= 8: s.pat('taiko', 'X.........x...x.', b, .5, 0, .5)
        if j >= 8 and j % 4 == 0: s.chord('choir', [P('B2'), P('C3'), P('F#3'), P('B3')], b, 9, .34, .8); s.put(drum('boom'), b, .5, 0, .7)
    s.line('glass', 'B4:3 F#5:6 -:4 D5:2 C5:7 -:6 B4:3 F5:7 -:5 G5:2 F#5:2 A#4:8', 12, .3, .3, .9); s.line('piano', 'B3:3 F#4:5 -:4 D4:2 C#4:6 -:6 B3:3 F4:8', 52, .4, -.2, .8); [bow(s, f, b, 6, .12, p) for f, b, p in ((988, 22, .6), (1047, 46, -.6), (1397, 80, .3))]; [revp(s, m, b, .3) for m, b in (('F#4', 32), ('C5', 64))]; return s.out('final', .114)
def deep(): # 심해: 압력과 멀리서 우는 것
    s = Song(40, 14, sec=9, dark=1900, tail=8); [drone(s, m, b, d, .6) for m, b, d in (('E1', 0, 22), ('F1', 22, 14), ('E1', 36, 20))]; [gliss(s, a, c, b, d, .15, p) for a, c, b, d, p in (('E3', 'B2', 7, 6, -.6), ('G3', 'E3', 20, 5, .6), ('F3', 'Bb2', 33, 7, -.3), ('E4', 'D#3', 46, 7, .5))]; s.line('glass', 'B4:7 -:10 C5:7 -:11 B4:2 A#4:7', 10, .13, .3, 1.0); [thud(s, b, .45) for b in (0, 17, 18, 40, 41)]; bow(s, 330, 27, 9, .13, 0); s.chord('choir', [P('E2'), P('B2'), P('C3')], 42, 9, .2, 1.0); return s.out('deep', .085, 2)
def under(): # 지하 · 건물 안: 누군가 있는 것 같은
    s = Song(46, 16, sec=6.5, dark=2400, tail=7); [drone(s, m, b, d, .5, False) for m, b, d in (('D2', 0, 20), ('C#2', 20, 18), ('D2', 40, 22))]; [s.put(drum('anv'), b, v, p, 1.2) for b, v, p in ((8, .05, .7), (27, .06, -.7), (28.5, .03, -.5), (49, .05, .6))]; [breath(s, b, 5, .11, p) for b, p in ((12, -.7), (31, .7), (52, -.4))]; s.line('piano', 'D3:2 Eb3:8 -:9 D3:2 G#3:9 -:8 C#4:2 D4:8', 5, .3, .1, .9); [gliss(s, a, c, b, 7, .06, p) for a, c, b, p in (('Bb4', 'A4', 16, .5), ('D5', 'Eb5', 36, -.5))]; [bow(s, f, b, 7, .12, p) for f, b, p in ((277, 22, .4), (294, 44, -.4))]; revp(s, 'G#4', 25, .3); [thud(s, b, .4) for b in (20, 40)]; return s.out('under', .085, 2)
def ride(): # 열차 · 배: 밤차의 창밖
    s = Song(56, 18, sec=5, dark=3200, tail=6); [drone(s, m, b, d, .34) for m, b, d in (('B1', 0, 18), ('G1', 18, 16), ('E2', 36, 14), ('B1', 52, 18))]
    for j in range(18): [s.n('pluck', m, j*4+w, 2, v, p, .6) for m, w, v, p in ((P(('B2', 'G2', 'E3', 'B2')[(j//4) % 4]), 0, .24, -.3), (P('F#3'), 1.5, .14, .3))] if j % 4 != 3 else None
    s.line('piano', 'D4:3 C#4:3 B3:7 -:9 D4:2 G4:2 F#4:8 -:8 E4:3 D4:3 B3:8', 8, .32, .15, .8); s.line('str', 'F#4:9 -:12 B3:9 -:8 D4:8', 14, .13, -.3, .85); bow(s, 740, 32, 8, .06, .6); return s.out('ride', .085, 2)
def ending(): # 끝났지만 되돌릴 수 없는 것들
    s = Song(52, 20, sec=6, dark=3600, tail=7); [drone(s, m, b, d, .34) for m, b, d in (('D2', 0, 20), ('Bb1', 20, 14), ('G1', 34, 14), ('D2', 50, 28))]; s.line('piano', 'D4:2 A4:1.5 G4:.5 F4:4 -:3 E4:1 F4:1 G4:2 Bb4:1.5 A4:5 -:4', 4, .44, 0, .7); s.line('piano', 'D4:2 A4:1.5 Bb4:.5 C5:4 -:3 A4:1 G4:1 F4:3 E4:1 C#4:2 D4:8', 32, .44, 0, .7); s.line('str', 'D4:7 F4:7 -:4 E4:6 D4:4 F#4:12', 34, .24, -.2, .7); s.chord('choir', [P('D3'), P('A3'), P('D4')], 58, 14, .22, .9); s.line('bell', 'A5:4 F#5:5 D5:6', 62, .1, .4, 1.0); bow(s, 587, 24, 8, .08, .5); return s.out('ending', .10)
def win(): s = Song(60, 2, sec=5, tail=4); s.put(drum('boom'), 0, .7, 0, .7); s.chord('choir', [P('D3'), P('A3'), P('E4')], 0, 6, .4, .9); s.line('piano', 'D4:1.5 A4:1.5 E4:4', 1, .4, 0, .8); drone(s, 'D2', 0, 6, .4); return s.out('win', .10, 0)
def lose(): s = Song(50, 2, sec=6, tail=5); s.put(drum('boom'), 0, .8, 0, .8); s.line('piano', 'A3:2 Ab3:5', .5, .45, 0, .9); drone(s, 'D2', 0, 7, .5); gliss(s, 'D4', 'G#3', 1, 6, .12); return s.out('lose', .084, 0)
def found(): s = Song(56, 2, sec=6, tail=4); s.line('glass', 'D5:1 G#4:4', 0, .3, .2, .9); drone(s, 'D2', 0, 6, .35); bow(s, 587, 1, 6, .1, -.4); return s.out('found', .08, 0)
ALL = dict(title=title, field=field, calm=calm, city=city, battle=battle, boss=boss, final=final, deep=deep, under=under, ride=ride, ending=ending, win=win, lose=lose, found=found)
if __name__ == '__main__':
    want = sys.argv[1].split(',') if len(sys.argv) > 1 else list(ALL); D = os.path.join(ROOT, 'snd')
    for k in want: json.dump(ALL[k](), open(os.path.join('/tmp', f'bzm_{k}.json'), 'w'))
    if all(os.path.exists(f'/tmp/bzm_{k}.json') for k in ALL): open(os.path.join(ROOT, 'js', 'musicdata.js'), 'w').write('// tools/audio/music.py 가 만든 파일 — 곡: [반복 길이 초, 여운 포함 길이 초, 0 한 번 · 1 바로 반복 · 2 끝나면 한동안 비워 둠]\nconst MUSIC_META = '+json.dumps({k: json.load(open(f'/tmp/bzm_{k}.json')) for k in ALL}, separators=(',', ':'))+';\n')
