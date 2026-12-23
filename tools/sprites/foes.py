# 몬스터 조형. 각 함수: f = 걸음 위상(0~1) → Scene
from kit import *
import random
def gait(f, i, s, st, lift): # 삼각 보행
    a = (f + (i % 2) * .5 + (.5 if s > 0 else 0)) * TAU; return cos(a) * st, max(0, sin(a)) * lift
def legs(q, m, j, rows, f, st=3, lift=2.5, up=5, r=(1.6, 1.2, .5), claw=None):
    for i, (hx, hy, fx, fy) in enumerate(rows):
        for s in (-1, 1):
            dx, dz = gait(f, i, s, st, lift); q.leg(m, j, (hx, s*hy, 4), (fx+dx, s*fy, .5+dz), up, r, claw)
def eyes(q, m, pts, r):
    for (x, y, z) in pts:
        for s in (-1, 1): q.ell(m, (x, s*y, z), r)

def swarm(f):
    q = Scene(38, scale=3); q.mat('sh', '#8c3a26', '#3a1310', .3, bump=.10, scale=.9, pat=RID); q.mat('dk', '#4a1c18', '#1c0a0a', .4, bump=.05, scale=1); q.mat('leg', '#5a261c', '#230d0b', .45); q.mat('fang', '#e6cf9c', '#a8804c', .35); q.mat('eye', '#ffb040', emis=1.6)
    legs(q, 'leg', 'dk', [(5, 3, 11, 11), (1, 3.4, 1, 13.5), (-3, 3, -9, 12)], f, 2.8, 2, 4.5, (1.1, .85, .4))
    w = sin(f*TAU)*.35
    q.ell('dk', (-6, -w, 3.5), (8, 5.4, 3.6))
    for i in range(5): x = 1-i*3; q.ell('sh', (x-2.6, -w*i*.3, 4.3), (3.4, 5.9-abs(i-1.5)*.62, 3.5-i*.12), pitch=.22)
    q.ell('sh', (4.2, 0, 4.4), (4, 4.3, 3)); q.ell('dk', (8, 0, 4), (3, 3.1, 2.3)); q.cap('sh', (6, 0, 6), (9.6, 0, 5.6), .9, .5, k=1)
    for s in (-1, 1):
        q.curve('fang', (9.5, s*2.1, 3.6), (14, s*(4.6+w), 3.4), (15.4, s*.9, 3.2), 1.05, .22); q.ell('eye', (9.4, s*1.75, 5.5), .85); q.curve('leg', (9, s*1.2, 5.5), (13, s*5, 9), (15, s*8, 7), .32, .12)
        for i in range(3): q.cap('fang', (-2-i*3, s*(4.6-i*.4), 5), (-4-i*3.1, s*(7.4-i*.7), 5.6), .55, .1)
    return q

def brute(f):
    q = Scene(92, scale=2.5); q.mat('hide', '#7a4a3a', '#3a1f1a', .7, bump=.5, scale=.22); q.mat('plate', '#7d6a5c', '#382c28', .5, bump=.32, scale=.16); q.mat('lava', '#ff7a1c', '#5a3a30', .8, emis=2.4, bump=.3, scale=.2, pat=CRACK); q.mat('horn', '#e8d6ac', '#8a6a42', .4, bump=.1, scale=.5); q.mat('eye', '#ffc840', emis=2); q.mat('dk', '#24120f', '#140a08', .6)
    a = f*TAU
    for s in (-1, 1): # 뒷다리 · 앞팔(너클 보행)
        st = cos(a + (math.pi if s > 0 else 0)); q.cap('hide', (-14, s*14, 9), (-20-st*4, s*23, 4), 7.5, 5.5); q.ell('hide', (-21-st*4, s*24.5, 3.4), (6, 5, 3.4)); [q.cap('horn', (-17-st*4, s*24.5+k*2.6, 2.6), (-13-st*4, s*24.5+k*3, 1.6), 1.1, .3) for k in (-1, 0, 1)]
        A = -st*5; el = (13+A*.5, s*27.5, 11); fi = (25+A, s*22.5, 6+max(0, sin(a+(math.pi if s > 0 else 0)))*3)
        q.ell('hide', (4, s*18.5, 14), (11, 9, 8.5), k=3); q.cap('hide', (5, s*20, 14), el, 7.6, 6.2, k=3); q.cap('hide', el, fi, 6.2, 7, k=2); q.ell('plate', (4, s*20.5, 18), (9.5, 7.5, 5), yaw=s*.25, roll=-s*.35); q.ell('plate', (12+A*.4, s*28.5, 15.5), (6, 4.6, 3.4), yaw=-s*.3)
        for k in range(3): q.cap('horn', (0+k*4.4, s*(24+k*.8), 19.5), (-2+k*4.6, s*(31.5-k*.5), 23), 1.7, .2)
        for k in (-1.4, -.45, .5, 1.4): q.ell('plate', (fi[0]+4.6, fi[1]+k*3.6, fi[2]+1.6), (2.6, 2, 2.2)); q.cap('horn', (fi[0]+6, fi[1]+k*3.6, fi[2]), (fi[0]+10.5, fi[1]+k*4, fi[2]-2.5), 1.25, .3)
    q.ell('hide', (-7, 0, 13), (21, 18, 11.5), k=4); q.ell('hide', (-20, 0, 11), (10, 12, 8), k=4)
    for i in range(5): # 등 장갑 마디 (사이로 용암)
        x = 8-i*8.2; r = 17.5-abs(i-1.4)*2.2; q.ell('lava', (x-3.4, 0, 14.5), (5.5, r*.88, 10.2-abs(i-1.4)*.7)); q.ell('plate', (x, 0, 16.2-abs(i-1)*.8), (6.2, r, 9.8-abs(i-1.4)*.8), pitch=.3)
        for s in (-1, 1): q.cap('horn', (x-1, s*4.6, 25.5-abs(i-1)*1.2), (x-6, s*6, 30-abs(i-1)*2), 1.9-abs(i-1)*.2, .2)
    q.cap('hide', (8, 0, 15), (17, 0, 13), 9, 7, k=3); q.ell('hide', (20, 0, 13), (8.2, 7.6, 6.4), k=2); q.ell('plate', (19, 0, 17), (6.5, 5, 3.6)); q.ell('hide', (26, 0, 11.5), (5, 5.2, 3.8), k=2); q.ell('dk', (30, 0, 11.6), (1.6, 3.4, 1.4))
    for s in (-1, 1):
        q.curve('horn', (18, s*5.5, 16.5), (21, s*17, 20), (34, s*12.5, 18), 2.7, .3, 8); q.ell('eye', (24.2, s*3.5, 16), (1.5, 1, .9), yaw=s*.5); q.cap('horn', (29, s*3.4, 11), (32.5, s*3.6, 14.5), 1.1, .2)
    return q

def spitter(f):
    q = Scene(60, scale=3); q.mat('sac', '#c4ff4a', '#4f8a1e', .16, emis=.18, bump=.18, scale=.32); q.mat('skin', '#5f6e2e', '#28310f', .5, bump=.25, scale=.45); q.mat('leg', '#4a5528', '#1e240e', .5); q.mat('tube', '#8a7f4c', '#3c3518', .45, bump=.2, scale=.9, pat=RID); q.mat('acid', '#d8ff5a', emis=2); q.mat('eye', '#ffd850', emis=1.6); q.mat('sp', '#cfc79a', '#7a6e42', .4)
    legs(q, 'leg', 'skin', [(6, 4, 15, 13), (1, 5, 3, 17), (-5, 5, -11, 17), (-9, 4, -20, 13)], f, 3.2, 2.5, 6, (1.4, 1.1, .45))
    pu = 1+.05*sin(f*TAU); q.ell('skin', (-6, 0, 5), (12.5, 9.5, 5), k=2); q.ell('sac', (-8, 0, 9), (11*pu, 9*pu, 7.5*pu), k=0)
    for x, y, r in ((-14, 5.5, 3.6), (-15, -4.5, 4), (-3, 6.6, 3), (-4, -6.8, 2.8), (-18, 0, 3)): q.ell('sac', (x, y, 11), r*pu, k=1.6)
    for i in range(4): x = 0-i*5.5; q.curve('skin', (x, -9+i*.5, 7), (x-2, 0, 22-i*1.4), (x, 9-i*.5, 7), .8, .8, 7, k=1.2)
    q.cap('skin', (2, 0, 9), (10, 0, 8), 6, 4.6, k=2); q.ell('skin', (11, 0, 8.4), (5.6, 5, 4.4), k=1.6)
    q.cap('tube', (13, 0, 8.4), (21.5, 0, 8), 3.1, 2.3); q.tor('tube', (21.8, 0, 8), 2.3, 1, pitch=math.pi/2); q.ell('acid', (22, 0, 8), 1.7)
    for s in (-1, 1): q.ell('eye', (12.6, s*3.4, 11), 1.25); q.ell('eye', (9.6, s*3.7, 11.6), .8); q.cap('sp', (8, s*3.6, 11), (3, s*8.5, 13.5), 1.1, .15); q.curve('skin', (14, s*4, 7), (20, s*8, 7), (22, s*4.6, 5), 1.1, .3)
    return q

def shieldbug(f):
    q = Scene(72, scale=2.6); q.mat('sh', '#8d7bb0', '#3a2c55', .26, bump=.28, scale=.22); q.mat('dk', '#3c2f55', '#191226', .35, bump=.15, scale=.6, pat=RID); q.mat('leg', '#4a3a66', '#1e1630', .4); q.mat('rim', '#d9c7a0', '#80683c', .35, bump=.1, scale=.6); q.mat('eye', '#ffd250', emis=1.8); q.mat('gem', '#b58cff', '#7a48d8', .15, emis=.9)
    legs(q, 'leg', 'dk', [(4, 6, 8, 18), (-3, 7, -5, 21), (-10, 6, -18, 18)], f, 3.2, 2.5, 6, (2, 1.5, .6))
    q.ell('dk', (-8, 0, 8), (14, 11, 7))
    for i in range(4): q.ell('dk', (-3-i*5.2, 0, 10.5-i*.7), (5, 11-i*1.7, 7-i*.8), pitch=.25)
    q.cap('rim', (2, 0, 17.4), (-21, 0, 12), .8, .4, k=.8); q.ell('dk', (7, 0, 9.5), (6, 6.5, 5)); 
    for s in (-1, 1): q.ell('eye', (9.6, s*3, 14), 1.25)
    # 정면 방패: 휜 키틴 판 5장
    for i in range(5):
        a = (i-2)*.42; q.ell('sh', (-4+cos(a)*20, sin(a)*22, 10), (4.4, 6.6, 9.5), yaw=a*.95, pitch=-.25, k=.8); q.cap('rim', (-4+cos(a)*20.5, sin(a)*22.5, 18), (-4+cos(a)*26, sin(a)*27.5, 13), 1.5, .3); 
    for i in (-1, 0, 1): q.ell('gem', (-4+cos(i*.42)*19.6, sin(i*.42)*21.5, 18.7), (1.7, 2.2, 1.5), yaw=i*.4)
    return q

def burrower(f):
    q = Scene(66, scale=2.8); q.mat('seg', '#a5784e', '#4a2f1a', .5, bump=.3, scale=.4); q.mat('pl', '#7a5a40', '#2c1d12', .4, bump=.2, scale=.55, pat=RID); q.mat('leg', '#6a482c', '#2a1a0e', .5); q.mat('claw', '#e8d8b4', '#94764c', .35); q.mat('maw', '#7a1c14', '#2c0806', .3, bump=.2, scale=.6); q.mat('glow', '#ff6a2a', emis=1.8)
    a = f*TAU
    for i in range(6):
        x = 8-i*6; y = sin(a-i*.9)*1.8*(i/5); r = 9.2-abs(i-1)*1.05
        for s in (-1, 1):
            if i > 0: dx, dz = gait(f, i, s, 2, 1.5); q.cap('leg', (x, y+s*r*.6, 4), (x-3+dx, y+s*(r+4.5), 1+dz), 1.3, .3)
        q.ell('seg', (x, y, 6.5), (5, r, r*.72)); q.ell('pl', (x-.6, y, 8.4), (4.3, r*.86, r*.72), pitch=.3); q.cap('claw', (x-1, y, 8+r*.66), (x-5, y, 11+r*.7), 1.1, .15)
    q.cap('claw', (-22, sin(a-5)*1.8, 5), (-31, sin(a-5.6)*3, 6), 2, .2)
    for s in (-1, 1): # 굴착 앞발
        k = cos(a+(0 if s < 0 else math.pi))*2.4; q.cap('leg', (8, s*7, 7), (15, s*14, 7), 3.4, 3, k=1); q.ell('leg', (18+k, s*13.5, 6), (5, 4.4, 3), k=1); 
        for j in (-1, 0, 1): q.curve('claw', (21+k, s*13.5+j*2.8, 6), (26+k, s*13.5+j*3.6, 7), (29.5+k, s*11+j*2.8, 3), 1.3, .2, 5)
    q.ell('seg', (15, 0, 7), (7, 8, 6), k=1); q.ell('maw', (21, 0, 7.4), (3.4, 5.8, 4.8)); q.ell('glow', (21.6, 0, 9), (1.6, 2.4, 3))
    for i in range(10): t = i/10*TAU; q.cap('claw', (20.2+cos(t)*1, sin(t)*5.8, 7.4+cos(t)*4.4), (24, sin(t)*2.6, 8.6+cos(t)*3), 1, .15)
    return q

def flyer(f):
    q = Scene(76, 80, scale=2.6); q.mat('body', '#8a3c48', '#33111a', .5, bump=.25, scale=.5); q.mat('mem', '#b34a4a', '#4c1420', .45, bump=.35, scale=.28); q.mat('bone', '#6e3038', '#2a0d14', .45); q.mat('claw', '#e8d4b0', '#8a6a4a', .35); q.mat('eye', '#ff6a3a', emis=2)
    w = sin(f*TAU); sp = .80+.2*w; zz = w*9
    for s in (-1, 1):
        R = (6, s*4, 14); E = (12, s*17*sp, 16+zz*.5); T = (4, s*36*sp, 14+zz); F = [T, (-7, s*31*sp, 13+zz*.9), (-16, s*22*sp, 13+zz*.6), (-17, s*9*sp, 13)]
        for a, b in zip(F, F[1:]): # 막: 손가락뼈 사이를 안쪽으로 패인 두 조각으로
            m = tuple((a[i]+b[i])/2*.80+E[i]*.20 for i in range(3)); q.tri('mem', E, a, m, .28); q.tri('mem', E, m, b, .28)
        q.tri('mem', E, F[3], R, .28); q.tri('mem', R, F[3], (-8, s*2, 13), .3)
        q.cap('bone', R, E, 2.4, 1.5); q.cap('bone', E, T, 1.5, .6); [q.cap('bone', E, p, 1, .4) for p in F[1:]]; q.curve('claw', E, (17, s*18*sp, 18), (19, s*15*sp, 17), 1, .15)
    q.ell('body', (-1, 0, 13), (11.5, 5.6, 5.2), k=1); q.ell('body', (6, 0, 14), (6.5, 6.4, 5), k=2)
    for i in range(5): q.cap('claw', (6-i*4, 0, 18.4-i*.4), (3-i*4, 0, 21-i*.5), .9, .12)
    q.path('body', [(-10, 0, 13), (-17, w*1.4, 12.5), (-24, w*3, 12), (-30, w*3.6, 12)], 3, .8, k=1); q.tri('claw', (-28, w*3.4-2.4, 12), (-28, w*3.4+2.4, 12), (-35, w*4, 12), .4)
    q.cap('body', (9, 0, 14), (15, 0, 13.5), 4, 3.6, k=2); q.ell('body', (17, 0, 13.4), (4.6, 3.8, 3.2), k=1)
    for s in (-1, 1):
        q.ell('eye', (18, s*2.5, 15.6), (1.3, .9, .8), yaw=s*.4); q.cap('claw', (14, s*2.8, 15.6), (8.5, s*7.6, 17.5), 1.3, .15); q.curve('claw', (19.5, s*2, 13), (24.5, s*3.2, 12.5), (25.5, s*.7, 11.5), .9, .15)
    return q

def bloater(f):
    q = Scene(66, scale=2.7); q.mat('skin', '#93a544', '#3f4a16', .32, bump=.35, scale=.28); q.mat('pus', '#f0ff7a', '#b4c832', .12, emis=.75, bump=.1); q.mat('ring', '#6a6a28', '#2e300e', .6); q.mat('leg', '#565a26', '#22240c', .5); q.mat('head', '#5c4a30', '#271c10', .5, bump=.25, scale=.6); q.mat('eye', '#ffb040', emis=1.8); q.mat('th', '#e0cfa0', '#8a7848', .4); q.mat('vein', '#5d7020', '#38430f', .4)
    legs(q, 'leg', 'leg', [(9, 9, 13, 22), (1, 11, 0, 24.5), (-7, 10, -14, 22)], f, 2.4, 2, 5, (2.4, 1.9, .8)); pu = 1+.03*sin(f*TAU*2)
    q.ell('skin', (-2, 0, 13), (18*pu, 18*pu, 13)); rnd = random.Random(5)
    for i in range(9): t = i/9*TAU+.3; q.ell('skin', (-2+cos(t)*13, sin(t)*13, 13), (6.5, 6.5, 6), k=4)
    for x, y, r in ((-6, 3, 5), (1.5, -5, 4.2), (4, 5.5, 3.6), (-9, -6.5, 4), (-14, 1, 3), (-3, 11, 2.8), (-1, -12.5, 2.6), (8, -.5, 2.4)):
        z = 13+12.2*math.sqrt(max(0, 1-((x+2)**2+y*y)/330)); q.tor('ring', (x, y, z+.1), r*1.02, r*.34, k=1); q.ell('pus', (x, y, z), (r*pu, r*pu, r*.75))
    for i in range(7): t = i/7*TAU; q.curve('vein', (-2+cos(t)*17, sin(t)*17, 13), (-2+cos(t+.35)*13, sin(t+.35)*13, 22), (-2+cos(t+.1)*7, sin(t+.1)*7, 25.4), .9, .35, 6, k=.8)
    q.ell('head', (17, 0, 9), (6, 6.4, 5), k=2); q.ell('eye', (20.2, -3, 12), 1.2); q.ell('eye', (20.2, 3, 12), 1.2); q.ell('eye', (18, -4.6, 12.2), .7); q.ell('eye', (18, 4.6, 12.2), .7)
    for s in (-1, 1): q.curve('th', (21, s*3.6, 8), (27, s*5, 8), (27, s*1, 7), 1.2, .2)
    return q

def disruptor(f):
    q = Scene(66, scale=2.7); q.mat('sh', '#3f6a84', '#14293a', .28, bump=.2, scale=.4); q.mat('dk', '#1f3444', '#0b161f', .4); q.mat('cop', '#e0924a', '#7a4218', .25, .85, bump=.08, scale=.8, pat=METAL); q.mat('arc', '#7fe4ff', emis=2.4); q.mat('leg', '#335468', '#101f2a', .4)
    legs(q, 'leg', 'cop', [(6, 5, 13, 14), (0, 6, 0, 17), (-7, 5, -13, 14)], f, 3, 2.2, 6, (1.5, 1.2, .5))
    q.ell('dk', (-3, 0, 7), (15, 9, 6)); q.ell('sh', (-3, 0, 9), (14, 8.2, 6)); q.box('dk', (-3, 0, 14.6), (12, 1.6, 1.2), rd=.6)
    for i in range(3):
        x = 5-i*8; q.cyl('dk', (x, 0, 14.5), 4.6, 3, rd=1)
        for z in range(4): q.tor('cop', (x, 0, 13.4+z*1.5), 4.3-z*.55, .85)
        q.ell('arc', (x, 0, 20), (2.4+.4*sin(f*TAU+i*2),)*3)
        for s in (-1, 1): q.curve('cop', (x, s*4, 14), (x, s*9, 15), (x-2, s*8.6, 8), .7, .7)
    q.ell('sh', (12, 0, 9), (6, 5.6, 5), k=1)
    for s in (-1, 1):
        w = sin(f*TAU+s)*1.4; q.ell('arc', (15, s*3, 12), 1.1); q.curve('cop', (13, s*3.6, 11), (20, s*(12+w), 18), (28, s*(8+w), 15), 1.1, .6, 9); q.ell('arc', (28.4, s*(8+w), 15), 1.9)
    return q

def sapper(f):
    q = Scene(56, scale=3); q.mat('sac', '#ffa52e', '#c43c08', .18, emis=.75, bump=.25, scale=.35); q.mat('cage', '#4a2a18', '#1c0e08', .4, bump=.2, scale=.8); q.mat('leg', '#5e3018', '#24100a', .45); q.mat('head', '#5a341c', '#1f100a', .4, bump=.2, scale=.6); q.mat('eye', '#fff08a', emis=2.2); q.mat('sp', '#e8c890', '#94683a', .35); q.mat('hot', '#fff2a0', emis=2)
    legs(q, 'leg', 'cage', [(9, 4, 17, 11), (4, 5, 5, 16), (-4, 5, -7, 16), (-9, 4, -17, 12)], f, 4.2, 3, 6, (1.3, 1, .4)); pu = 1+.06*sin(f*TAU*2)
    q.ell('cage', (-4, 0, 6), (11, 9, 4.6)); q.ell('sac', (-4, 0, 10), (11*pu, 9.6*pu, 7.6*pu))
    for i in range(4): x = 3.4-i*4.8; r = math.sqrt(max(0, 1-((x+4)/11.6)**2)); q.path('cage', [(x-abs(t)*.8, sin(t*1.45)*10.2*r, 10+cos(t*1.45)*8.2*r) for t in [j/5-1 for j in range(11)]], 1, 1)
    q.cap('cage', (6, 0, 14), (-14, 0, 13), 1.1, 1); q.path('cage', [(6, 0, 14), (0, 0, 18), (-8, 0, 18), (-14, 0, 13)], 1.2, 1.1)
    for i in range(3): q.cap('sp', (0-i*5, 0, 18), (-3-i*5, 0, 21.5), 1.1, .15)
    q.ell('hot', (-14.6, 0, 10), (1.8, 2.2, 2.2)); q.ell('head', (9, 0, 8.6), (5.6, 5, 4.2), k=1)
    for s in (-1, 1): q.ell('eye', (12.4, s*2.4, 11), 1.15); q.curve('sp', (13, s*2.6, 8), (18, s*5, 8), (19, s*1, 7), 1.1, .2); q.curve('leg', (11, s*2, 11), (17, s*6, 14), (21, s*8, 12), .4, .12)
    return q

def artillery(f):
    q = Scene(84, scale=2.5); q.mat('sh', '#6f8a4c', '#2b3a1b', .4, bump=.4, scale=.2); q.mat('dk', '#33402a', '#141b0e', .5, bump=.2, scale=.5); q.mat('leg', '#566a3c', '#1f2a14', .45); q.mat('tube', '#a59a72', '#4a4228', .4, bump=.25, scale=.5, pat=RID); q.mat('hole', '#120c06', rough=.9); q.mat('glow', '#d0ff4a', emis=1.8); q.mat('eye', '#ffd84a', emis=1.8); q.mat('sp', '#d8cca0', '#7a6c40', .4)
    legs(q, 'leg', 'dk', [(13, 10, 21, 25), (0, 13, 0, 32), (-13, 11, -23, 26)], f, 2.6, 2, 9, (3.4, 2.8, 1.2))
    q.ell('dk', (-3, 0, 9), (22, 15.5, 8)); q.ell('sh', (-3, 0, 12), (20, 14.5, 9))
    for s in (-1, 1):
        q.ell('sh', (-4, s*9.5, 16), (17, 6.8, 5.2), roll=-s*.5, k=1)
        for i in range(4): q.cap('sp', (7-i*7, s*13, 18), (4-i*7.4, s*19, 21), 1.6, .2)
    q.box('dk', (-6, 0, 20), (15, 4.4, 3.4), rd=2); q.cyl('dk', (-3, 0, 20), 9, 4, rd=2)
    q.cap('tube', (-14, 0, 21), (9, 0, 27), 6.4, 5.4); q.tor('tube', (10.6, 0, 27.4), 4.6, 1.8, pitch=math.pi/2+.25); q.tor('tube', (-2, 0, 24.6), 6, 1.4, pitch=math.pi/2+.25); q.ell('hole', (11.6, 0, 28), (1.6, 3.9, 3.9)); q.ell('glow', (11.8, 0, 28), (1.4, 2.2, 2.2))
    for s in (-1, 1): q.ell('glow', (-15, s*6, 19.5), 2.4); q.curve('tube', (-13, s*5, 22), (-7, s*10, 23), (0, s*5, 25), 1.2, 1)
    q.ell('sh', (18, 0, 10), (7.4, 7.8, 6), k=2)
    for s in (-1, 1): q.ell('eye', (22.4, s*3.6, 13.6), 1.4); q.curve('sp', (23, s*4.4, 9), (30, s*7, 9), (30.5, s*1.6, 7), 1.8, .3)
    return q

def nestguard(f):
    q = Scene(104, scale=2.4); q.mat('sh', '#a02c24', '#3a0d0e', .3, bump=.4, scale=.17); q.mat('dk', '#4a1614', '#1a0707', .45, bump=.2, scale=.5); q.mat('leg', '#7a2520', '#2a0b0b', .4); q.mat('horn', '#efdcb0', '#8a6238', .35, bump=.1, scale=.4); q.mat('lava', '#ff6a20', '#4a1410', .7, emis=2.4, bump=.3, scale=.22, pat=CRACK); q.mat('eye', '#ffcf50', emis=2.2)
    legs(q, 'leg', 'dk', [(8, 12, 15, 30), (-3, 14, -4, 35), (-14, 13, -24, 32), (-22, 9, -37, 21)], f, 4, 3, 9, (3.4, 2.6, 1))
    q.ell('dk', (-8, 0, 10), (24, 18, 9))
    for i in range(5): x = 0-i*7.4; r = 18.5-abs(i-1)*2.5; q.ell('lava', (x+3, 0, 14), (5.4, r*.9, 10-abs(i-1)*1.1)); q.ell('sh', (x, 0, 15.4-abs(i-1)*.6), (6.4, r, 10-abs(i-1)*1.1), pitch=.3); 
    for i in range(5):
        x = -i*7.4; r = 18.5-abs(i-1)*2.5
        for s in (-1, 1): q.cap('horn', (x-1, s*r*.62, 23-abs(i-1)*1.3), (x-7, s*(r*.62+6), 29-i), 2.1, .2); 
        q.cap('horn', (x, 0, 25-abs(i-1)), (x-6, 0, 30-abs(i-1)), 1.7, .2)
    q.ell('sh', (14, 0, 14), (11, 14, 8.5), k=1); q.ell('dk', (23, 0, 12), (6, 7, 5)); q.ell('sh', (22, 0, 15), (6, 5.6, 4))
    for s in (-1, 1):
        k = sin(f*TAU+(math.pi if s > 0 else 0))*2; q.ell('sh', (13, s*13.5, 17), (8.5, 6, 5.5), yaw=s*.4, roll=-s*.4); q.cap('leg', (14, s*15, 12), (25+k*.5, s*24, 12), 4.4, 4); q.ell('sh', (27+k*.5, s*24, 13.5), (6, 5, 4.4))
        q.curve('horn', (29+k*.5, s*24, 12), (43+k, s*24, 14), (46+k, s*10, 10), 3.8, .3, 10); q.curve('horn', (18, s*5, 18), (23, s*13, 24), (33, s*10, 22), 2.4, .25); q.ell('eye', (26, s*3.4, 16.4), (1.7, 1.1, 1), yaw=s*.5); q.ell('eye', (22.6, s*5, 17.6), .9); q.curve('horn', (27, s*3, 11), (33, s*4.4, 10), (34, s*1, 8), 1.4, .2)
    return q

def splitter(f):
    q = Scene(64, scale=2.7); q.mat('jel', '#e07ab0', '#7a2a5e', .1, emis=.12, bump=.35, scale=.25); q.mat('seam', '#ffd2ec', '#c86aa0', .2, emis=.5); q.mat('larva', '#8c2c50', '#3a0c22', .3, bump=.2, scale=.6, pat=RID); q.mat('eye', '#ffea9a', emis=2); q.mat('leg', '#a0487a', '#4a1638', .3)
    legs(q, 'leg', 'leg', [(9, 9, 15, 19), (0, 11, 0, 23), (-9, 9, -15, 19)], f, 2.6, 2, 4, (2.3, 1.8, .7)); w = sin(f*TAU)
    for i, (sx, sy) in enumerate(((1, 1), (1, -1), (-1, 1), (-1, -1))):
        p = 1+.05*sin(f*TAU+i*1.6); q.ell('jel', (sx*7.6, sy*7.6, 9), (10.4*p, 10.4*p, 9*p), k=2.4)
    for i, (sx, sy) in enumerate(((1, 1), (1, -1), (-1, 1), (-1, -1))): # 안에 웅크린 스웜
        x, y = sx*8, sy*8; yaw = i*1.3+w*.2; c, s = cos(yaw), sin(yaw)
        for j in range(4): t = j*.75-1.1; q.ell('larva', (x+c*cos(t)*3.4-s*sin(t)*3.4, y+s*cos(t)*3.4+c*sin(t)*3.4, 16.2), (2.5-j*.2, 2.5-j*.2, 2.2))
        q.ell('eye', (x+c*cos(-1.5)*3.6-s*sin(-1.5)*3.6, y+s*cos(-1.5)*3.6+c*sin(-1.5)*3.6, 18), .8)
    for a, b in (((-16, 0), (16, 0)), ((0, -16), (0, 16))): q.path('seam', [(a[0]+(b[0]-a[0])*t, a[1]+(b[1]-a[1])*t, 9+8.2*math.sqrt(max(0, 1-(2*t-1)**2))) for t in [j/8 for j in range(9)]], .9, .9, k=1)
    q.ell('leg', (17.5, 0, 9), (4.6, 5, 4), k=1.5)
    for s in (-1, 1): q.ell('eye', (20, s*2.4, 11.6), 1.2); q.curve('leg', (20, s*2.6, 9), (26, s*4.6, 9), (26, s*1, 8), 1.1, .2)
    return q

def bulwark(f):
    q = Scene(82, scale=2.6); q.mat('sh', '#6d8a92', '#26363c', .3, .25, bump=.35, scale=.2); q.mat('dk', '#22343a', '#0c1518', .45, bump=.2, scale=.6); q.mat('leg', '#4a6068', '#182428', .4); q.mat('gem', '#6affea', '#1ab0a0', .1, emis=1.5); q.mat('rim', '#b8c4c0', '#5a6664', .3, .5, bump=.1, scale=.5)
    legs(q, 'leg', 'dk', [(12, 12, 18, 25), (0, 14, 0, 28), (-12, 12, -20, 25)], f, 2.2, 1.6, 6, (3.4, 2.8, 1.2)); q.ell('dk', (0, 0, 9), (25, 19, 9))
    for i in range(5):
        x = 13-i*8.2; r = 20.5-abs(i-1.6)*2.6; q.ell('sh', (x, 0, 11), (7.2, r, 13.5-abs(i-1.6)*1.4), pitch=.28)
        q.path('rim', [(x+5.2-abs(t)*2.2, sin(t*1.35)*(r-.2), 11+cos(t*1.35)*(11.6-abs(i-1.6)*1.4)) for t in [j/5-1 for j in range(11)]], .75, .75, k=.6)
        for s in (-1, 1):
            if i < 4: q.ell('gem', (x-2.2, s*r*.48, 22.4-abs(i-1.6)*1.3), (2.1, 1.7, 1.1), yaw=s*.3)
            q.cap('rim', (x-1, s*r*.93, 13), (x-4, s*(r+4.5), 11), 1.7, .3)
    q.ell('sh', (22, 0, 11), (8, 10.4, 8), k=1); q.ell('dk', (27.6, 0, 9), (4, 6, 4)); 
    for s in (-1, 1): q.ell('gem', (27.6, s*4.6, 13.4), 1.5); q.curve('rim', (26, s*7, 9), (34, s*8, 9), (35, s*2, 7), 2, .4)
    return q

def healer(f):
    q = Scene(66, scale=2.8); q.mat('body', '#4fb06a', '#164a2a', .2, bump=.2, scale=.4); q.mat('sac', '#c4ffb0', '#58d878', .1, emis=.7, bump=.1); q.mat('dk', '#1f5a34', '#0a2414', .4); q.mat('leg', '#388a54', '#0f361e', .4); q.mat('glow', '#a8ffba', emis=2.2); q.mat('wing', '#d8ffd8', '#7ae0a0', .2, emis=.25, bump=.15, scale=.6)
    legs(q, 'leg', 'dk', [(5, 4, 12, 13), (0, 5, -1, 16), (-6, 4, -12, 14)], f, 3, 2.4, 6, (1.2, .95, .4)); pu = 1+.05*sin(f*TAU)
    q.ell('body', (-6, 0, 7.6), (12.5, 8.4, 6.4)); 
    for x, y, r in ((-4, 0, 4.4), (-11, 3.2, 3.6), (-11, -3.4, 3.2), (-16, 0, 2.6), (1, 4.2, 2.3), (1, -4.2, 2.3)): q.ell('sac', (x, y, 12), r*pu)
    for s in (-1, 1): q.tri('wing', (1, s*2, 14), (-13, s*17, 14+sin(f*TAU)*2), (-21, s*9, 13), .35, k=.5); q.cap('leg', (1, s*2, 14.4), (-13, s*17, 14.4+sin(f*TAU)*2), .7, .3)
    q.ell('body', (7.6, 0, 8.4), (5.4, 5, 4.4), k=1.4)
    for s in (-1, 1):
        w = sin(f*TAU+s*1.2)*1.6; q.ell('glow', (10.6, s*2.6, 11.2), 1.15); q.curve('leg', (10, s*2.2, 11), (18, s*(13+w), 19), (25, s*(9+w), 16), .85, .5, 9); q.ell('glow', (25.4, s*(9+w), 16), 2.3); q.ell('sac', (18.4, s*(9.6+w*.8), 17), 1)
    return q

def brood(f):
    q = Scene(74, scale=2.6); q.mat('body', '#a0486a', '#3c1026', .4, bump=.35, scale=.28); q.mat('egg', '#ffd88a', '#c07a30', .15, emis=.3, bump=.12, scale=.6); q.mat('goo', '#6e2246', '#32091e', .15, bump=.3, scale=.5); q.mat('leg', '#7a2e50', '#2c0a1a', .4); q.mat('head', '#5a1c38', '#220814', .4, bump=.2, scale=.6); q.mat('eye', '#ffe26a', emis=1.9); q.mat('th', '#f0d8b0', '#947048', .4)
    legs(q, 'leg', 'head', [(9, 7, 17, 18), (2, 10, 2, 24), (-6, 10, -10, 23), (-13, 8, -24, 17)], f, 2.8, 2, 6, (2, 1.5, .6)); q.ell('body', (-4, 0, 9), (19, 14.5, 8.5)); rnd = random.Random(3)
    for i, (x, y, r) in enumerate(((-4, 0, 5), (5, 4.6, 3.7), (5, -4.8, 3.9), (-3, 9, 4), (-3.4, -9, 3.8), (-12, 5, 4.4), (-12, -5, 4.2), (-18, 0, 3.6), (10, 0, 3), (-10.6, 11, 2.7), (-10.4, -11, 2.8), (3.4, 10.4, 2.4), (3.4, -10.4, 2.4))):
        q.tor('goo', (x, y, 13.8), r*1.05, r*.38, k=1.2); q.ell('egg', (x, y, 14.8), (r, r*.94, r*(1.12+.06*sin(f*TAU+i))))
    q.ell('head', (15.5, 0, 9), (6.6, 6.6, 5), k=1.4)
    for s in (-1, 1): q.ell('eye', (19, s*3, 12.2), 1.3); q.ell('eye', (16, s*4.6, 12.6), .75); q.curve('th', (20, s*3.6, 8.4), (27, s*6, 8.4), (28, s*1.2, 7), 1.5, .2)
    return q
