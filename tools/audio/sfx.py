# 효과음 → snd/sfx.mp3 (한 파일) + snd/a_*.mp3 (환경음, 이음매 없이 반복) + js/sounddata.js
import json, sys; from syn import *
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'); B = {}
def add(k, x, r=.04):
    x = norm(x); i = np.nonzero(np.abs(x) > .006)[0]; x = x[:min(len(x), i[-1]+400)] # 들리지 않는 꼬리 자르기
    B.setdefault(k, []).append(fade(norm(x), .0008, r))
J = lambda v, a=.08: v*(1+rng.uniform(-a, a))
# ---------- 총성: 폭발음(광대역) + 몸통 울림 + 기계 작동음 + 야외 메아리 ----------
def gun(body, bright, tail, low, crack, dirt=2.2, mech=1):
    d = .5+tail; n = noise(d); att = noise(.012)*exp(.012, .003)
    x = mix((filt(n, 90, J(bright))*exp(d, J(.028)), 0, 1.1), (filt(n, 60, J(bright*.3))*exp(d, J(.085)), 0, .9), (sweep(J(low*2.6), J(low), .28, .025)*exp(.28, .07), 0, body), (filt(att, 1800, None), 0, crack), (peak(noise(.05), [(J(2700), 1), (J(4300), .7)], 14)*exp(.05, .012), J(.055, .1), .5*mech))
    x = sat(norm(x, 1), dirt); return verb(x, .35+tail, .22+tail*.18, 3600, 3)
for i in range(3): add('shot_pistol', gun(.7, 5200, .15, 95, .9)); add('shot_smg', gun(.5, 6000, .08, 110, .8, 2)); add('shot_rifle', gun(.85, 6800, .35, 80, 1.3, 2.6)); add('shot_lmg', gun(1.05, 5600, .3, 66, 1.1, 2.8)); add('shot_shotgun', gun(1.5, 3800, .45, 52, .8, 3.2, .6)); add('turret', gun(.9, 3400, .12, 70, .6, 2.4, 1.6))
for i in range(2): add('shot_br', gun(1.15, 6000, .5, 64, 1.5, 3)); add('shot_sniper', gun(1.5, 7200, 1.0, 48, 1.9, 3.6)); x = filt(noise(.22), 300, 2600)*exp(.22, .022); add('shot_sil', verb(mix((x, 0, 1), (peak(noise(.05), [(2600, 1)], 12)*exp(.05, .012), .03, .8), (sweep(200, 90, .1, .02)*exp(.1, .03), 0, .5)), .15, .12))
def click(f, d=.05, q=16): return peak(noise(d), [(J(f), 1), (J(f*1.63), .6), (J(f*2.71), .35)], q)*exp(d, d*.28)
def clack(f): return mix((click(f), 0, 1), (sweep(f*.16, f*.08, .05, .01)*exp(.05, .015), 0, .5))
for i in range(3): add('shell', mix(*[(peak(noise(.12), [(J(2900), 1), (J(4300), .6), (J(1900), .5)], 14)*exp(.12, .018), t+J(.01, .5), g) for t, g in ((0, 1), (.09, .55), (.15, .3), (.19, .15))]))
add('reload', verb(mix((clack(1500), 0, .7), (filt(noise(.09), 1200, 5000)*env(int(.09*SR), .03, .04), .06, .18), (clack(1100), .34, 1), (clack(2100), .62, .8), (clack(1700), .74, 1)), .2, .12)); add('pump', verb(mix((filt(noise(.08), 900, 4200)*env(int(.08*SR), .02, .03), 0, .3), (clack(1200), .07, 1), (filt(noise(.08), 900, 4200)*env(int(.08*SR), .02, .03), .17, .3), (clack(1650), .24, 1)), .2, .12)); add('dry', mix((clack(2300), 0, 1),)); add('jam', mix((clack(900), 0, 1), (clack(1400), .06, .8), (click(700, .12), .1, .5)))
# ---------- 타격 · 몬스터 ----------
def wet(f, d): n = noise(d); w = np.abs(filt(noise(d), 5, 38))*9; return filt(n, 120, f)*w*exp(d, d*.3)
for i in range(4): add('hit', mix((wet(J(1700), .14), 0, 1), (sweep(J(240), 70, .1, .02)*exp(.1, .03), 0, .9), (click(J(1900), .03, 6), 0, .3))); add('hit_armor', verb(mix((peak(noise(.16), [(J(1450), 1), (J(2380), .8), (J(3900), .5)], 26)*exp(.16, .03), 0, 1), (sweep(320, 110, .06, .015)*exp(.06, .02), 0, .7)), .18, .15))
def voice(f0, f1, d, form, rough=.35, breath=.25, wob=9, shape=(.08, .3)): # 성대 톱니파 + 공명 + 거친 떨림
    t = T(d); n = len(t); f = f0*(f1/f0)**(t/d)*(1+.06*np.sin(TAU*wob*t+rng.uniform(0, 6))+.05*filt(noise(d), 0, 25)*8); ph = np.cumsum(f)/SR; s = 2*(ph % 1)-1+.6*(2*((ph*.5) % 1)-1); am = 1-rough+rough*np.sign(np.sin(TAU*ph*.5))*np.abs(filt(noise(d), 0, 60)*9)
    x = s*am+noise(d)*breath; return sat(peak(x, form, 3.2)*env(n, *shape), 1.6)
for i in range(4): f = J(420, .25); add('die_small', mix((voice(f*1.6, f*.45, .3, [(J(1500), 1), (J(2900), .8)], .5, .5, 26, (.005, .2)), 0, .8), (wet(1500, .3), .03, 1)))
for i in range(3): add('die_big', verb(mix((voice(J(130), 48, .9, [(420, 1), (900, .7), (2100, .3)], .6, .4, 11, (.02, .5)), 0, 1), (wet(900, .6), .1, .9), (sweep(90, 32, .4, .08)*exp(.4, .12), .45, .9)), .5, .2)); add('growl', verb(voice(J(95, .2), J(62, .2), J(.75), [(J(380), 1), (J(820), .8), (1900, .25)], .8, .5, 14, (.12, .35)), .5, .25)); add('screech', verb(voice(J(900, .15), J(1500, .2), .42, [(2100, 1), (3400, .9)], .5, .4, 31, (.03, .25)), .6, .3)); add('chitter', mix(*[(click(J(3100, .2), .03, 9), k*.034+rng.uniform(0, .01), rng.uniform(.4, 1)) for k in range(9)]))
for i in range(2): add('roar', verb(mix((voice(J(105), 52, 1.9, [(330, 1), (700, .9), (1500, .5), (2700, .25)], .7, .5, 7, (.18, .9)), 0, 1), (voice(J(52), 30, 1.8, [(150, 1), (300, .6)], .5, .2, 5, (.2, .9)), .03, .9)), 1.6, .4, 3000, 5))
# ---------- 폭발 · 전기 · 특수 ----------
def boom(d, low, br): n = noise(d); return verb(sat(mix((filt(n, 25, br)*exp(d, d*.1), 0, 1.4), (filt(n, 20, br*.16)*exp(d, d*.3), 0, 2.2), (sweep(low*3, low, d*.7, .05)*exp(d*.7, d*.17), 0, 1.5), (filt(noise(d), 700, 6000)*np.clip(filt(noise(d), 0, 40)*9-.6, 0, 9)*exp(d, d*.28), .08, .35)), 2.2), .9, .25, 2600, 4)
for i in range(3): add('boom', boom(J(1.1), J(38), 2600), .1); add('boom_s', boom(J(.5), J(62), 3600), .05)
# ---------- 요새 일제 포격: 포문 → 떨어지는 포탄 → 착탄 ----------
def punch(x, drive=2.2): # 작은 스피커에서도 묵직하게: 70Hz 아래를 덜고 150~900Hz 배음을 만든다
    y = filt(x, 62, None, 2); y = y/np.abs(y).max(); h = filt(np.tanh(filt(y, 60, 260)*6), 130, 950); return sat(norm(y+h/np.abs(h).max()*.55+filt(y, 140, 800)*.8, 1), drive)
def muzzle(): # 포신 하나: 찢어지는 폭압 + 가슴을 치는 저음
    d = 1.6; n = noise(d); return mix((filt(n, 200, 5200)*exp(d, .016), 0, 1.5), (filt(n, 40, 1300)*exp(d, .07), .002, 2.1), (filt(n, 70, 480)*exp(d, .34), .006, 2.2), (sweep(J(170), J(34), 1.1, .045)*exp(1.1, .26), 0, 1.9))
def cannon(): # 함포 일제사: 포신 셋이 거의 함께 터지고 포성이 수면 위로 길게 굴러간다
    x = sat(mix((muzzle(), 0, 1), (muzzle(), J(.045), .75), (muzzle(), J(.1), .6)), 1.5); d = 2.8; roll = filt(noise(d), 45, 420)*np.clip(1+filt(noise(d), 0, 6)*16, .15, 2.6)*np.exp(-T(d)/.8)*np.clip(T(d)*5, 0, 1); x = x/np.abs(x).max()
    y = verb(punch(mix((x, 0, 1), (roll/np.abs(roll).max(), .1, .7))), 3.6, .55, 1700, 8); y = mix((y[:int(3.9*SR)], 0, 1), (filt(y[:int(2.8*SR)], 90, 700), .6, .4)); y[int(2.6*SR):] *= np.linspace(1, 0, len(y)-int(2.6*SR))**1.3; return y
def incoming(): # 휘파람이 아니라 공기를 찢고 내려오는 거친 소리
    d = 1.05; t = T(d); o = np.zeros(len(t)); n = noise(d)
    for k, (lo, hi) in enumerate(((1500, 3400), (900, 2100), (500, 1200), (260, 700))): c = (k+.5)/4; o += filt(n, lo, hi, 3)*np.exp(-((t/d-c)/.2)**2)*(.6+.25*k)
    return o*(t/d)**1.4*(1+.35*np.sin(TAU*31*t))
def impact(): # 땅을 때리고 흙과 파편이 쏟아진다
    d = 1.3; n = noise(d); g = np.clip(np.abs(filt(noise(d), 0, 30))*12-.5, 0, 4); return verb(punch(mix((filt(n, 30, J(2100))*exp(d, .05), 0, 1.6), (filt(n, 45, J(480))*exp(d, .24), 0, 2.3), (sweep(J(150), J(36), .8, .05)*exp(.8, .2), 0, 1.6), (filt(noise(d), 350, 2600)*g*exp(d, .38)*np.clip(T(d)*9, 0, 1), .1, .55)), 2), 1.6, .3, 2200, 9)
for i in range(3): d = J(.3, .2); t = T(d); add('zap', verb(mix((filt(np.sign(np.sin(TAU*np.cumsum(J(105)*(1+3*np.abs(filt(noise(d), 0, 90)*8)))/SR))*np.clip(np.abs(filt(noise(d), 0, 120))*12, 0, 1), 700, 9000)*exp(d, d*.35), 0, 1), (filt(noise(.02), 3000, None)*exp(.02, .004), 0, 1.4)), .3, .2))
t = T(.9); add('nova', verb(mix((filt(noise(.32), 200, 1500)*np.linspace(0, 1, int(round(.32*SR)))**2, 0, .5), (sweep(260, 38, .7, .1)*exp(.7, .2), .28, 1.3), (filt(noise(.7), 200, 4500)*exp(.7, .13), .28, .8)), 1.0, .3)); add('hurt', mix((sweep(190, 60, .18, .03)*exp(.18, .05), 0, 1), (wet(1400, .16), 0, .9), (filt(noise(.1), 300, 1800)*exp(.1, .03), .01, .6))); add('hurt', mix((sweep(160, 55, .2, .03)*exp(.2, .06), 0, 1), (wet(1100, .18), .01, 1)))
for i in range(2): d = .26; add('dash', filt(noise(d), 400, J(3000))*np.sin(np.pi*np.linspace(0, 1, int(d*SR))**.6)**2)
for i in range(2): add('break', verb(mix((filt(noise(.5), 80, 2400)*exp(.5, .06), 0, 1), *[(click(J(1300, .5), .09, 10), J(.07, .9)+k*.045, J(.55, .5)) for k in range(7)], (sweep(120, 45, .25, .05)*exp(.25, .08), 0, .8)), .4, .2))
# ---------- 제작 · 화면 ----------
def rustle(d, lo=500, hi=3800): n = int(round(d*SR)); return filt(noise(d), lo, hi)*np.clip(np.abs(filt(noise(d), 0, 45))*11-.25, 0, 3)*np.sin(np.pi*np.linspace(0, 1, n)**.6)
def dull(f, d): return peak(noise(d), [(J(f), 1), (J(f*1.47), .6), (J(f*2.32), .25)], 11)*exp(d, d*.2) # 짧고 탁한 쇳소리
def low(f, d, a=.02): t = T(d); return (np.sin(TAU*f*t)+.45*np.sin(TAU*f*1.0595*t)+.3*np.sin(TAU*f*2.01*t)*np.exp(-t*3))*env(len(t), a, d*.6)*np.exp(-t/(d*.45)) # 반음이 겹친 낮은 울림
for i in range(3): add('build', verb(mix((peak(noise(.25), [(J(780), 1), (J(1640), .7), (J(2950), .5)], 30)*exp(.25, .06), 0, 1), (sweep(190, 80, .1, .02)*exp(.1, .03), 0, .9), (clack(1500), .13, .5)), .3, .18))
for i in range(3): add('cannon', cannon(), .5)
for i in range(4): add('impact', impact(), .2)
for i in range(2): add('incoming', incoming())
for i in range(4): add('pick', mix((rustle(J(.16)), 0, 1), (sweep(J(190), 80, .06, .015)*exp(.06, .018), .05, .3), (dull(J(560), .06), .06, .4))) # 주머니에 넣는 소리
for i in range(4): add('cash', mix((dull(J(640, .15), .1), 0, .8), (dull(J(460, .15), .12), J(.05, .3), .7), (rustle(.12), .02, .5))) # 고철이 부딪히는 소리
add('level', verb(mix((sweep(150, 55, .4, .05)*exp(.4, .12), 0, .6), (dull(390, .3), .01, .9), (low(146.8, 1.6, .12), .05, .7), (low(220, 1.4, .25), .1, .35)), 2.2, .4, 1800)); add('quest', verb(mix((low(174.6, 1.9, .25), 0, .8), (low(261.6, 1.6, .4), .1, .3), (filt(noise(1.2), 150, 1400)*np.sin(np.pi*np.linspace(0, 1, int(round(1.2*SR))))**2, 0, .7), (sweep(130, 50, .4, .05)*exp(.4, .1), .5, .4)), 2.6, .45, 1700))
for i in range(2): add('ui', mix((dull(J(700), .03), 0, .8), (rustle(.04), 0, .3)))
add('click', mix((dull(620, .06), 0, 1), (rustle(.05), 0, .3), (sweep(160, 80, .04, .01)*exp(.04, .012), 0, .15)))
def siren(d): t = T(d); f = 196+58*np.sin(np.pi*t/d)**1.5; ph = TAU*np.cumsum(f)/SR; return filt(np.sin(ph)+.5*np.sin(2*ph)+.3*np.sin(3*ph), 120, 900)*env(len(t), .5, .9) # 멀리서 우는 경보
add('alarm', verb(siren(2.3), 2.4, .6, 1400)); add('radio', mix((filt(noise(.26), 600, 2600)*np.clip(np.abs(filt(noise(.26), 0, 70))*9, .15, 2)*env(int(round(.26*SR)), .01, .08), 0, .7), (click(900, .03), .24, .5)))
add('heal', verb(mix((rustle(.28, 700, 4500), 0, .9), (rustle(.2, 400, 2600), .24, .7), (filt(noise(.45), 250, 1300)*np.sin(np.pi*np.linspace(0, 1, int(round(.45*SR))))**2, .3, .35)), .4, .15)); add('door', verb(mix((filt(noise(.4), 200, 1600)*env(int(.4*SR), .08, .1), 0, .4), (clack(700), .36, 1), (sweep(110, 45, .2, .04)*exp(.2, .06), .36, 1)), .5, .25)); add('down', verb(mix((sweep(220, 28, 1.6)*env(int(1.6*SR), .01, .8), 0, .9), (filt(noise(1.4), 30, 700)*exp(1.4, .35), 0, 1)), 1.8, .4, 1800)); add('revive', verb(mix((filt(noise(.9), 300, 2400)*np.linspace(0, 1, int(round(.9*SR)))**2.5, 0, .7), (sweep(75, 42, .18, .03)*exp(.18, .05), .9, 1), (sweep(65, 38, .18, .03)*exp(.18, .05), 1.12, .7), (low(73.4, 1.4, .3), .8, .4)), 1.6, .35, 2200)); add('horn', verb(filt(sum(2*((T(1.8)*f) % 1)-1 for f in (116.5, 138.6, 164.8)), 90, 1100)*env(int(1.8*SR), .15, .7), 2.4, .5, 1700)); add('shiphorn', verb(filt(sum(2*((T(2.4)*f) % 1)-1 for f in (69.3, 69.9, 103.8)), 40, 700)*env(int(2.4*SR), .25, .7), 2.4, .45, 1500)); add('splash', filt(noise(.7), 300, 3800)*exp(.7, .15)*(1+filt(noise(.7), 0, 30)*6)); add('heart', mix((sweep(75, 42, .16, .03)*exp(.16, .05), 0, 1), (sweep(65, 38, .16, .03)*exp(.16, .05), .2, .75)))
# ---------- 발소리 ----------
def grit(d, lo, hi, dens): return filt(noise(d), lo, hi)*np.clip(np.abs(filt(noise(d), 0, dens))*10-.4, 0, 4)
for i in range(4): e = env(int(.13*SR), .012, .08); add('step_dirt', mix((grit(.13, 250, J(2600), 260)*e, 0, 1), (sweep(J(110), 55, .07, .015)*exp(.07, .02), 0, .55))); add('step_snow', grit(.2, 700, J(4600), 420)*env(int(.2*SR), .04, .1)); add('step_hard', mix((click(J(850), .06, 4), 0, 1), (sweep(J(150), 70, .05, .01)*exp(.05, .015), 0, .8), (grit(.06, 1500, 5000, 300)*exp(.06, .02), .02, .3))); add('step_metal', verb(mix((peak(noise(.16), [(J(420), 1), (J(930), .8), (J(1870), .4)], 18)*exp(.16, .04), 0, 1), (sweep(140, 70, .06, .01)*exp(.06, .02), 0, .7)), .25, .15))
# ---------- 환경음 (12초, 끝과 처음을 섞어 이음매 제거) ----------
A = {}
def loop(k, x, p=.7): f = int(2*SR); w = np.linspace(0, np.pi/2, f); y = x[:-f].copy(); y[:f] = y[:f]*np.sin(w)+x[-f:]*np.cos(w); A[k] = norm(y, p)
D = 14; lf = lambda c, a=1: np.clip(1+a*norm(filt(noise(D), 0, c, 3), 1), 0, 3)
loop('wind', filt(noise(D), 60, 420)*lf(.35, .8)+peak(noise(D), [(520, .5), (760, .3)], 9)*lf(.25, .95)*.5)
loop('snow', filt(noise(D), 120, 900)*lf(.3, .85)+peak(noise(D), [(1150, .5), (1630, .35)], 16)*lf(.3, .98)*.6)
loop('volcano', filt(noise(D), 18, 110)*lf(.5, .7)*2.4+filt(noise(D), 250, 900)*np.clip(filt(noise(D), 0, 7)*12-.2, 0, 3)*.35+filt(noise(D), 60, 300)*.4)
x = filt(noise(D), 80, 500)*.35*lf(.3); 
for k in range(46): f = J(rng.choice([2300, 2700, 3400, 4100]), .06); p = .05+rng.uniform(0, 12.5); n = int(rng.integers(3, 8)); g = rng.uniform(.03, .12); x = mix((x, 0, 1), *[(np.sin(TAU*f*T(.03))*env(int(.03*SR), .006, .015), p+j*.062, g) for j in range(n) if p+j*.062 < D-.1])[:int(D*SR)]
loop('forest', x)
loop('city', filt(noise(D), 40, 260)*lf(.25, .6)+.10*sum(np.sin(TAU*f*T(D)+i) for i, f in enumerate((50, 100, 150)))+peak(noise(D), [(330, .4)], 20)*lf(.2, .95)*.4)
w = .5-.5*np.cos(TAU*T(D)/6); loop('sea', filt(noise(D), 150, 2600)*(w**2.2*.9+.1)+filt(noise(D), 30, 260)*(.4+.6*np.roll(w, int(.7*SR))))
x = filt(noise(D), 20, 170)*lf(.3, .6)*1.6
for k in range(26): p = rng.uniform(0, 13); f = J(420, .5); d = .09; x = mix((x, 0, 1), (sweep(f, f*2.1, d)*env(int(d*SR), .01, .05), p, rng.uniform(.03, .1)))[:int(D*SR)]
loop('under', x)
x = filt(noise(D), 30, 160)*.5*lf(.2, .5)
for k in range(15): p = rng.uniform(0, 12); f = J(1500, .4); x = mix((x, 0, 1), (verb(sweep(f, f*.6, .05, .02)*exp(.05, .012), 2.2, .7, 3500, 6), p, rng.uniform(.06, .2)))[:int(D*SR)]
loop('cave', x)
x = filt(noise(D), 40, 420)*.5+filt(noise(D), 900, 3000)*.05
for k in range(int(D/.86)+1):
    for o, g in ((0, 1), (.13, .85)): x = mix((x, 0, 1), (mix((peak(noise(.12), [(230, 1), (610, .6), (1500, .3)], 7)*exp(.12, .03), 0, 1), (sweep(110, 48, .12, .03)*exp(.12, .04), 0, 1)), k*.86+o, .34*g))[:int(D*SR)]
loop('train', x)
loop('ship', filt(noise(D), 25, 240)*.6*lf(.3, .4)+.22*filt(sum(2*((T(D)*f) % 1)-1 for f in (41, 41.4, 82.3)), 20, 320)*(1+.35*np.sin(TAU*3.5*T(D)))+filt(noise(D), 300, 2200)*w[:]**2*.25)
loop('engine', filt(sum(2*((T(D)*f) % 1)-1 for f in (55, 55.5, 110.4))+noise(D)*.8, 35, 620)*(1+.3*np.sin(TAU*27.5*T(D))))
if __name__ == '__main__':
    gap = np.zeros(int(.05*SR)); out = []; pos = 0; M = {}
    for k in B:
        for x in B[k]: M.setdefault(k, []).append([round(pos/SR, 4), round(len(x)/SR, 4)]); out += [x, gap]; pos += len(x)+len(gap)
    y = np.concatenate(out); save(y, os.path.join(ROOT, 'snd', 'sfx.mp3'), '96k')
    for k in A: save(A[k], os.path.join(ROOT, 'snd', f'a_{k}.mp3'), '56k', 32000)
    open(os.path.join(ROOT, 'js', 'sounddata.js'), 'w').write('// tools/audio/sfx.py 가 만든 파일 — snd/sfx.mp3 안의 위치: 이름: [[시작 초, 길이 초], …변형]\nconst SOUND_META = '+json.dumps(M, separators=(',', ':'))+';\nconst AMBIENT_LIST = '+json.dumps(list(A))+';\n'); print(len(B), '종', sum(map(len, B.values())), '개', round(pos/SR, 1), '초')
