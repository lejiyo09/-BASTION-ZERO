# 사람 조형: 주민 8직업(걸음 포함) · 지휘관(몸통/다리/망토/배낭 레이어)
from kit import *
SK = [('#e8b992', '#b07c54'), ('#c98f62', '#8a5a38'), ('#9a6842', '#5e3a22'), ('#f0c8a4', '#bc8860')]
HR = [('#3a2618', '#160d08'), ('#7a4a24', '#3c2210'), ('#201c20', '#0a080a'), ('#b98a4a', '#6e4a20')]
def head(q, x=1, y=0, z=29, r=4.5, hair=True, long=0):
    q.ell('skin', (x, y, z), (r*1.04, r*.94, r)); q.ell('skin', (x+r*.95, y, z-.6), (1.2, .85, 1), k=.8) # 코
    for s in (-1, 1): q.ell('skin', (x-.2, y+s*r*.93, z-.6), (1.1, .7, 1.4), k=.4); 
    if hair:
        q.ell('hair', (x-.9, y, z+.7), (r*1.04, r*1.06, r*1.02)); [q.cap('hair', (x-.5, y+j*1.5, z+r*.98), (x+3.2-abs(j)*.45, y+j*1.9, z+2.6), 1, .5, k=.6) for j in (-2, -1, 0, 1, 2)]
        if long: q.ell('hair', (x-4.4, y, z-1.6), (3.4, 3.8, 3.6), k=1.5)
def walk(q, f, pant='pant', boot='boot', hip=3.4, sp=6.2, cx=0):
    for s in (-1, 1):
        a = f*TAU+(0 if s > 0 else math.pi); dx = sin(a)*sp; dz = max(0, cos(a))*2.6; q.cap(pant, (cx, s*hip, 15), (cx+dx*.55, s*(hip+.4), 8+dz*.7), 3, 2.6); q.cap(pant, (cx+dx*.55, s*(hip+.4), 8+dz*.7), (cx+dx-.4, s*(hip+.4), 3+dz), 2.5, 2.1)
        q.cap(boot, (cx+dx-1, s*(hip+.4), 2+dz), (cx+dx+3.4, s*(hip+.7), 1.5+dz*.6), 2.3, 1.8)
STY = dict(
    engineer=dict(c=('#d9772a', '#7a3510'), p=('#3c4450', '#1a1e26')), gatherer=dict(c=('#8a6a42', '#42301c'), p=('#4c4634', '#221e14')), guard=dict(c=('#5a6470', '#262c34'), p=('#33383e', '#15181c')), scout=dict(c=('#64803e', '#2a381a'), p=('#5a5236', '#2a2516')),
    medic=dict(c=('#ece8e0', '#a8a49a'), p=('#5c6a78', '#2a323c')), researcher=dict(c=('#d8dce6', '#8a90a4'), p=('#4a3c66', '#201a30')), civ=dict(c=('#8a7460', '#43362a'), p=('#46505c', '#1e242c')), merchant=dict(c=('#a5402a', '#4c180e'), p=('#4a3420', '#20160c')))
CIV = [('#8a7460', '#43362a'), ('#5a7890', '#263a4a'), ('#96604a', '#482a1e'), ('#6e7a52', '#30361f')]
def resident(f, k, v):
    st = STY[k]; q = Scene(44, scale=2.6); co = CIV[v] if k == 'civ' else st['c']
    q.mat('coat', *co, .8, bump=.3, scale=.4, pat=CLOTH); q.mat('pant', *st['p'], .85, bump=.2, scale=.5, pat=CLOTH); q.mat('boot', '#4a3222', '#1c120a', .5); q.mat('skin', *SK[v], .55, bump=.03); q.mat('hair', *HR[v], .5, bump=.35, scale=1.6); q.mat('lea', '#7a5230', '#3a2412', .55, bump=.2, scale=.6); q.mat('met', '#a8b0b6', '#5a4a3a', .3, .8, bump=.1, scale=.5, pat=METAL); q.mat('dk', '#24262a', '#0e0f11', .5); q.mat('red', '#e0352c', '#a01c14', .5); q.mat('gl', '#7fe4ff', emis=1.6)
    walk(q, f); sw = sin(f*TAU)
    q.ell('coat', (0, 0, 17), (5.4, 6.6, 6), k=1); q.ell('coat', (0, 0, 21), (5, 7.6, 4.4), k=1.5)
    def arm(s, hand, c='coat', gl='skin'): el = ((hand[0]-1)*.42, s*9.6, 17); q.ell(c, (0, s*7, 22), (3.4, 3, 3), k=1); q.cap(c, (0, s*7.4, 21.6), el, 2.7, 2.3, k=.6); q.cap(c, el, hand, 2.2, 1.8, k=.6); q.ell(gl, (hand[0]+1.4, hand[1], hand[2]), (1.9, 1.6, 1.6))
    free = lambda s: arm(s, (3.2-s*sw*4.6, s*8.4, 14))
    long = v == 1
    if k == 'engineer':
        q.mat('vest', '#ffd23a', '#c08a10', .7, bump=.2, scale=.5); q.ell('vest', (.2, 0, 21.3), (4.6, 5.8, 4.6)); [q.box('met', (0, s*3.3, 25), (4.2, .55, .6), rd=.3) for s in (-1, 1)]; free(-1); arm(1, (8, 6, 17), gl='lea'); q.cap('met', (8, 6, 18.4), (17, 7, 18.4), .85, .8); q.tor('met', (18.4, 7.2, 18.4), 1.7, .75)
        head(q); q.mat('hat', '#ffcc30', '#d09410', .22, bump=.02); q.ell('hat', (1, 0, 30.5), (6.1, 5.4, 4)); q.ell('hat', (2.4, 0, 29.6), (6.6, 5, 1)); [q.cap('hat', (-3.6, j*1.9, 33-abs(j)*.5), (5.4, j*1.9, 33-abs(j)*.5), .75, .75, k=.4) for j in (-1, 0, 1)]; q.cyl('gl', (7, 0, 31.2), 1, .8, pitch=math.pi/2)
    elif k == 'gatherer':
        q.ell('lea', (-8, 0, 20), (5.6, 7.4, 6.6), k=1); q.cap('lea', (-7, -6, 25), (-7, 6, 25), 2.6, 2.6); [q.cap('dk', (-8+j*2.4, -5.5, 26), (-8+j*2.4, 5.5, 26), .5, .5) for j in (-.4, .6)]; [q.curve('lea', (-5, s*4, 24), (0, s*5, 28), (4, s*4, 20), .9, .9) for s in (-1, 1)]; free(-1); free(1); head(q, hair=False); q.mat('hood', '#6a7a4a', '#2e3820', .85, bump=.3, scale=.5, pat=CLOTH); q.ell('hood', (-.6, 0, 30), (5.8, 5.9, 5), cut=[(1, 0, .1, 6.2)]); q.tor('hood', (2.4, 0, 29), 4.8, 1, pitch=math.pi/2-.35)
    elif k == 'guard':
        q.mat('arm', '#6e7b88', '#2e363e', .35, .5, bump=.12, scale=.4, pat=METAL); q.ell('arm', (.6, 0, 21.6), (5, 6, 4.6)); q.box('dk', (4, 0, 20), (1.6, 4, 2), rd=.6)
        arm(-1, (13, -2.4, 19.4), gl='dk'); arm(1, (6.4, 4, 19), gl='dk'); q.box('dk', (9.6, 3, 21), (7, 1.2, 1.4), yaw=-.09, rd=.5); q.cap('dk', (15, 2.4, 21), (23, 1.7, 21), .75, .7); q.box('lea', (2, 3.8, 20.6), (3, 1.2, 1.4), rd=.5); q.box('dk', (10, 3, 19), (1.4, .8, 2.4), rd=.3); q.cyl('dk', (8.4, 3.2, 23), .8, 2.2, pitch=math.pi/2)
        [q.ell('arm', (0, s*8, 23.6), (4, 2.8, 2.4), roll=-s*.4) for s in (-1, 1)]; q.box('red', (0, 9.6, 21), (1.6, .8, 1.6), rd=.4); head(q, hair=False); q.ell('arm', (.5, 0, 30.3), (5.7, 5.4, 4.4)); q.cap('arm', (5, -3.4, 29.6), (5, 3.4, 29.6), 1, 1); q.cap('red', (-4, 0, 34.1), (4, 0, 34), .65, .6); q.box('dk', (4.6, 0, 32), (1, 2.6, 1), pitch=-.6, rd=.4)
    elif k == 'scout':
        q.mat('hood', '#54703a', '#243216', .85, bump=.35, scale=.45, pat=CLOTH); q.tri('hood', (0, -6, 23), (0, 6, 23), (-13, sw*2, 16), 1.4, k=2); q.tri('hood', (-2, -6, 22), (-13, sw*2, 16), (-10, -8+sw, 16), 1, k=2); q.tri('hood', (-2, 6, 22), (-13, sw*2, 16), (-10, 8+sw, 16), 1, k=2); free(-1); free(1); q.cap('lea', (-3, -6, 25), (4, 5, 23), 1, 1)
        head(q, hair=False); q.ell('hood', (-.8, 0, 30), (5.7, 5.7, 5), cut=[(1, 0, .1, 5.8)]); q.cap('hood', (-4, 0, 30), (-8.4, 0, 27), 3, .9, k=1.6); [q.cyl('dk', (4.9, s*2, 31), 1.8, 1, pitch=math.pi/2-.5) for s in (-1, 1)]; [q.ell('gl', (5.6, s*2, 31.6), 1.15) for s in (-1, 1)]
    elif k == 'medic':
        q.box('coat', (-7.4, 0, 20), (3, 5, 5), rd=1.2); q.box('red', (-7.4, 0, 25), (.9, 3, .5), rd=.2); q.box('red', (-7.4, 0, 25), (2.3, 1, .5), rd=.2); free(-1); free(1); q.box('red', (0, 9.8, 20), (1.6, .6, 1.6), rd=.3); q.tor('dk', (2, 0, 24.6), 3.4, .5, pitch=.3); head(q, long=long); q.cyl('coat', (.4, 0, 33.6), 4.4, 1.3, rd=1); q.box('red', (.4, 0, 35), (.6, 2, .3), rd=.1); q.box('red', (.4, 0, 35), (2, .6, .3), rd=.1)
    elif k == 'researcher':
        [q.tri('coat', (-1, s*2, 18), (-9, s*(6+sw*.6), 8), (-2, s*6.5, 18), 1.1, k=1.5) for s in (-1, 1)]; q.mat('tie', '#8a5ad0', '#4a2a80', .6); q.cap('tie', (4.6, 0, 23), (5.6, 0, 18), 1, .8); arm(-1, (9, -4, 18)); arm(1, (9.4, 4, 18)); q.box('dk', (12.4, 0, 19.4), (3, 5, .8), pitch=.35, rd=.4); q.box('gl', (12.5, 0, 20.2), (2.2, 4.2, .4), pitch=.35, rd=.2); head(q, long=long); [q.tor('dk', (5, s*2, 30), 1.4, .35, pitch=math.pi/2-.5) for s in (-1, 1)]
    elif k == 'merchant':
        q.ell('lea', (-9.4, 0, 21), (7, 9, 7.4), k=1); q.cap('coat', (-10, -9, 27), (-10, 9, 27), 2.8, 2.8); q.box('met', (-13, 5, 26), (1.6, 1.6, 1.6), rd=.4); q.cap('met', (-15, -5, 25), (-10, -4, 29), 1, 1); [q.cap('dk', (-14, j, 27.5), (-4, j*.8, 27.5), .55, .55) for j in (-4, 4)]; q.ell('lea', (3.6, 0, 18), (3.4, 5.4, 4)); free(-1); free(1); q.mat('gold', '#f0b850', '#94601c', .25, .9, bump=.05, pat=METAL); q.ell('gold', (5.4, 3.4, 19.6), 1.4); head(q); q.cyl('lea', (.6, 0, 31.6), 7.4, .9, rd=.6); q.ell('lea', (.4, 0, 33), (4.6, 4.4, 3.2)); q.tor('gold', (.4, 0, 32.7), 4.4, .6)
    else:
        free(-1); free(1); q.tor('pant', (.6, 0, 24.8), 3.8, 1.4, pitch=.2); head(q, long=long)
        if v == 2: q.ell('lea', (.6, 0, 31), (5.2, 5.1, 4)); q.ell('lea', (4.4, 0, 30.2), (3.6, 4, .9))
        if v == 0: q.box('lea', (-3, 9.4, 15), (3.4, 1.6, 3), rd=.8); q.cap('lea', (-1, -6, 24.6), (0, 8, 21), .7, .7)
    return q

# ---------- 지휘관 ----------
LOOK = dict(none=dict(c=('#6e4c32', '#2e1c10'), h=('#8c98a2', '#3a434a'), v='#6fe6ff', t='#e0a040', s='#c8361c'),
    jacket=dict(c=('#94683c', '#442a14'), pl=('#b88650', '#5c3818'), pad=.8, h=('#8a7450', '#40301a'), v='#ffcf6a', t='#d89a40', s='#d89a40'), plate=dict(c=('#4e525a', '#20232a'), pl=('#ccd6de', '#6a7680'), pad=1.2, h=('#c4d0d8', '#66727c'), v='#6fe6ff', t='#90a0ac', s='#5a7a9a', m=.8),
    bastion=dict(c=('#33363a', '#121416'), pl=('#727c86', '#2c3238'), pad=1.55, h=('#66707a', '#262c32'), v='#ff4028', t='#ffae3a', s='#8a1c10', m=.8), insul=dict(c=('#f0c020', '#8a6808'), pl=('#383a3e', '#141518'), pad=1, h=('#ffd038', '#a87c0c'), v='#8fe6ff', t='#202226', s='#202226'),
    heat=dict(c=('#e8772c', '#7a2c08'), pl=('#f4d6a4', '#a8703a'), pad=1, h=('#f4e2bc', '#a88454'), v='#ffbe38', t='#ffe0a0', s='#ffd890'), biohaz=dict(c=('#8ab840', '#3c5614'), pl=('#c0da6a', '#5e7a20'), pad=.9, h=('#c8dc98', '#66803a'), v='#d4ff70', t='#2c3024', s='#ffd400'),
    reso=dict(c=('#6a34a4', '#260e44'), pl=('#c09cff', '#5c30a0'), pad=1.1, h=('#8c68c0', '#3a1e66'), v='#e4b0ff', t='#e8d0ff', s='#c27aff', m=.4), scout=dict(c=('#74884c', '#303c1c'), pl=('#a2aa70', '#4c5430'), pad=.55, h=('#66664c', '#2a2a1c'), v='#9bf05d', t='#94824a', s='#b0a884'),
    medic=dict(c=('#efebe2', '#a29e94'), pl=('#ffffff', '#c4c4c4'), pad=.9, h=('#ffffff', '#c0bfba'), v='#6fe6ff', t='#e43c34', s='#e43c34'), adaptive=dict(c=('#40301e', '#170f08'), pl=('#ffc658', '#9a5c14'), pad=1.15, h=('#4c3a26', '#1c130a'), v='#ffae38', t='#ffae38', s='#ffae38', m=.7))
def body(id):
    L = LOOK[id]; q = Scene(56, scale=3.4); P = L.get('pad', 0); mt = L.get('m', 0); q.mat('coat', *L['c'], .75, bump=.35, scale=.4, pat=CLOTH); q.mat('pl', *(L.get('pl') or L['h']), .32, mt, bump=.16, scale=.32, pat=METAL if mt else MOT); q.mat('hel', *L['h'], .24, .6 if id not in ('medic', 'insul', 'heat', 'biohaz') else .1, bump=.06, scale=.4, pat=METAL if id in ('none', 'plate', 'bastion', 'reso') else MOT); q.mat('vis', L['v'], emis=1.9); q.mat('tr', L['t'], L['t'], .25, .7, bump=.05); q.mat('sc', L['s'], tuple(c*.35 for c in hexc(L['s'])), .85, bump=.35, scale=.6, pat=CLOTH); q.mat('dk', '#23262a', '#0c0e10', .4, bump=.1); q.mat('glv', '#3c2c20', '#17100a', .55, bump=.15, scale=.8)
    B = 1.12 if id == 'bastion' else 1
    # 몸통 + 외투 자락
    q.ell('coat', (-1, 0, 17), (7.2, 8.6, 6.4), k=1); q.ell('coat', (-1, 0, 21), (6.6*B, 9.6*B, 5), k=1.5)
    if id in ('reso', 'none', 'medic'): [q.tri('coat', (-3, s*3, 17), (-11, s*5, 9), (-4, s*9, 16), 1.6, k=2) for s in (-1, 1)]
    # 팔: 두 손으로 총을 잡은 자세
    for s in (-1, 1):
        hy = 5 if s > 0 else 6.5; hx = 11.8 if s > 0 else 12.6; el = (4.6, s*12.6, 17.5); q.cap('coat', (0, s*9.6, 21), el, 3.3*B, 2.9*B, k=1); q.cap('coat', el, (hx-2.6, s*(hy+1), 18.6), 2.8, 2.3, k=.8); q.tor('tr', (hx-2.4, s*(hy+1), 18.6), 2, .55, yaw=-s*.6, pitch=math.pi/2); q.ell('glv', (hx, s*hy, 18.8), (2.5, 2, 2)); [q.cap('glv', (hx+.8, s*(hy-.6+j*1.1), 19.6), (hx+2.4, s*(hy-1.6+j*1.1), 18.8), .75, .6) for j in (0, 1, 2)]
        if P >= .9: q.ell('pl', (4.8, s*13, 18.6), (3.2, 2.4, 2.6), yaw=-s*.5); q.cap('pl', (5.6, s*11.8, 19.6), (8.6, s*8.6, 20), 2.3, 1.9)
    # 흉갑
    if L.get('pl'):
        q.ell('pl', (1.4, 0, 21), (6.4*B, 7.6*B, 5.2)); q.cap('tr', (4, 0, 25.6), (8, 0, 21), .55, .5); [q.ell('tr', (4.6, s*4.4, 24.4), .6) for s in (-1, 1)]
        for s in (-1, 1): q.box('dk', (-1.4, s*4.4, 25.4), (4.6, 1, .7), rd=.4) # 멜빵
        if id == 'jacket': [q.box('pl', (6.6, y, 20.4), (1.5, 1.7, 2), rd=.6) for y in (-4.2, 0, 4.2)]
    else: q.curve('glv', (-4, -7, 24), (3, 0, 29), (4, 6.6, 20), 1, 1); [q.ell('tr', (6.4, y, 21.6), .6) for y in (-1, 1.4)]
    # 견갑
    if P or id == 'none':
        P2 = P or .85
        for s in (-1, 1):
            y = 10.6+P2*.7
            for j in range(3 if P2 >= 1 else 2): q.ell('pl', (-.4, s*(y-1.6+j*2.1), 24.2-j*1.4+P2), (5.6*P2-j*.3, 3.4*min(P2, 1.35), 2.6), roll=-s*(.45+j*.18))
            q.path('tr', [(-.4+cos(t)*5.4*P2, s*(y-1.7+sin(t)*1.2), 24.9+P2-abs(cos(t))*1.8) for t in [math.pi*i/8 for i in range(9)]], .5, .5)
            q.ell('tr', (-.4, s*(y-1), 27+P2), .75)
            if id == 'bastion': [q.cap('tr', (dx, s*(y+2.6), 25), (dx, s*(y+7), 27), 1.3, .15) for dx in (-4, 0, 4)]
            if id == 'reso': [q.cap('vis', (dx, s*(y+.6), 26), (dx-1, s*(y+5.4-abs(dx)*.4), 30), 1.2, .15) for dx in (-3, .4, 3)]
            if id == 'insul': [q.tor('vis', (dx, s*(y+.4), 25.8), 1.5, .45, pitch=math.pi/2) for dx in (-3, 0, 3)]
            if id == 'medic': q.box('tr', (-.4, s*(y+.2), 27), (2.4, .7, .5), rd=.2); q.box('tr', (-.4, s*(y+.2), 27), (.7, 2, .5), rd=.2)
    # 목도리
    q.tor('sc', (-.6, 0, 26), 5, 1.9, pitch=.12); q.cap('sc', (-4.6, 3, 26), (-9.6, 6, 23), 1.9, 1.3, k=1); q.cap('sc', (-4.6, 1.6, 26), (-10.4, 2.6, 23), 1.7, 1.1, k=1)
    # 투구
    hr = 6.1 if id == 'heat' else 5.6; z = 30
    q.ell('hel', (1, 0, z), (hr*1.05, hr*.97, hr)); va = 1.0 if id == 'heat' else .72
    if id == 'scout':
        [q.cyl('dk', (5.6, s*2.3, z+1.4), 2.3, 1.3, pitch=math.pi/2-.45) for s in (-1, 1)]; [q.ell('vis', (6.7, s*2.3, z+2), (1, 1.5, 1.5)) for s in (-1, 1)]; q.cap('dk', (4, -5, z), (4, 5, z), 1, 1); q.ell('hel', (-1, 0, z+1.4), (5.8, 5.8, 5)); q.cap('hel', (4.4, -4, z+2.6), (4.4, 4, z+2.6), 1, 1)
    else:
        q.path('dk', [(1+cos(t)*(hr*1.0), sin(t)*hr*.93, z+1) for t in [va*1.18*(i/5-1) for i in range(11)]], 1.9, 1.9); q.path('vis', [(1+cos(t)*(hr*1.12), sin(t)*hr*1.03, z+1.5) for t in [va*(i/5-1) for i in range(11)]], .75 if id == 'bastion' else 1.15, .75 if id == 'bastion' else 1.15)
        q.path('tr', [(1+hr*sin(t)*1.0, 0, z+hr*cos(t)*1.03) for t in [i*.24-1.3 for i in range(9)]], .85, .85); [q.path('tr', [(1+hr*sin(t)*.92, s*2.3, z+hr*.93*cos(t)) for t in [i*.24-1.1 for i in range(8)]], .3, .3) for s in (-1, 1)]
        [q.cyl('dk', (.4, s*hr*.95, z), 1.8, 1, roll=math.pi/2) for s in (-1, 1)]
    if id == 'plate': q.cap('sc', (2, 0, z+6), (-6, 0, z+5), 1.1, 1.6); q.cap('sc', (-6, 0, z+5), (-10, 0, z+1), 1.6, .5)
    if id == 'biohaz': [q.cyl('dk', (6.4, s*3.6, z-1.6), 2, 1.6, yaw=s*.7, pitch=math.pi/2) for s in (-1, 1)]; [q.ell('sc', (7.8, s*4.6, z-1.2), 1.2) for s in (-1, 1)]
    if id == 'adaptive': [q.path('vis', [(4, s*5.6, 24.8), (0, s*4, 26.4), (-4, s*5.6, 25)], .5, .5) for s in (-1, 1)]
    if id == 'bastion': [q.cap('hel', (0, s*4, z+3), (-5, s*7, z+6), 1.4, .3) for s in (-1, 1)]
    return q
def pack(id):
    q = Scene(72, scale=3); q.mat('st', '#8a98a4', '#3a444c', .3, .8, bump=.1, scale=.4, pat=METAL); q.mat('br', '#e0a040', '#7a4a14', .25, .9, bump=.05, pat=METAL); q.mat('hot', '#ffa040', emis=2); q.mat('dk', '#2a2620', '#100e0a', .5, bump=.1); q.mat('cv', '#93804e', '#463a1e', .8, bump=.35, scale=.45, pat=CLOTH); q.mat('gr', '#6f844a', '#2e3a1c', .8, bump=.35, scale=.45, pat=CLOTH); q.mat('roll', '#d05a38', '#6a2010', .8, bump=.4, scale=.7, pat=CLOTH); q.mat('pu', '#5a3a80', '#221036', .5, bump=.2); q.mat('cr', '#d08aff', emis=1.7)
    if id == 'tank':
        [q.cap('st', (-13, s*4, 13), (-13, s*4, 24), 4.2, 4.2) for s in (-1, 1)]; [q.tor('br', (-13, s*4, 20), 4.1, .8) for s in (-1, 1)]; q.cyl('dk', (-12, 0, 24), 3.4, 2); q.tor('br', (-12, 0, 26), 3, .8); q.ell('hot', (-12, 0, 26), 2.1); [q.curve('br', (-13, s*4, 28.4), (-6, s*8, 30), (-3, s*8, 24), .8, .8) for s in (-1, 1)]
    if id == 'tac':
        q.box('cv', (-13, 0, 19), (5, 9, 8), rd=2.6); q.box('cv', (-18.4, 0, 18), (2.4, 5.6, 5), rd=1.6); [q.box('cv', (-13, s*9.6, 18), (3.4, 2, 5), rd=1.2) for s in (-1, 1)]; [q.cap('dk', (-19, y, 26.4), (-7.4, y, 26.6), .75, .75) for y in (-4, 4)]; [q.box('br', (-16, y, 27), (.8, 1.2, .5), rd=.2) for y in (-4, 4)]; q.cap('cv', (-16, -4.4, 27), (-16, 4.4, 27), 1.7, 1.7)
    if id == 'exp':
        q.box('gr', (-15, 0, 19), (7, 10.6, 9), rd=3); q.cap('roll', (-23.4, -12.6, 21), (-23.4, 12.6, 21), 3.3, 3.3); [q.tor('dk', (-23.4, y, 21), 3.2, .6, yaw=math.pi/2, pitch=math.pi/2) for y in (-7, 7)]; [q.cap('gr', (-18, s*12, 18), (-11, s*12, 18), 2.8, 2.8) for s in (-1, 1)]; [q.cap('dk', (-22, y, 27.4), (-8, y, 28), .7, .7) for y in (-5, 5)]; q.cyl('st', (-15, 0, 28), 3.6, 1.2); q.cyl('dk', (-15, 0, 29), 2.5, .5); q.cap('br', (-19, 9, 27), (-12, 9.6, 28), .8, .8)
    if id == 'reso':
        q.box('pu', (-14, 0, 18), (6, 9.4, 8), rd=3); q.cyl('dk', (-14, 0, 25), 5, 1.6); q.tor('br', (-14, 0, 26.4), 4.6, .7); q.ell('cr', (-14, 0, 26), 2.8); [q.cap('cr', (-17, y, 22), (-17-h, y*1.3, 27), 2, .25) for y, h in ((-6.4, 8), (-2.4, 11), (2.4, 10), (6.4, 7))]; [q.cap('cr', (-12, s*8, 24), (-14, s*13, 28), 1.4, .2) for s in (-1, 1)]
    return q
def cape(f):
    q = Scene(72, scale=3); q.mat('cl', '#a83a22', '#4e140a', .85, bump=.3, scale=.4, pat=CLOTH); q.mat('br', '#e0a040', '#8a5418', .3, .8); n = 6; a = f*TAU
    P = [[(-1-i*4.6-(0 if i < 5 else abs(sin(j*2.1))*1.8), (j-3)*(3.1+i*.28)+sin(a-i*.9)*i*.28, 24-i*1.9+sin(j*1.9+a-i*.8)*(.5+i*.42)) for j in range(7)] for i in range(n)]
    for i in range(n-1):
        for j in range(6): q.tri('cl', P[i][j], P[i][j+1], P[i+1][j], .5, k=.5); q.tri('cl', P[i][j+1], P[i+1][j+1], P[i+1][j], .5, k=.5)
    q.path('br', P[-1], .75, .75); [q.path('br', [P[i][j] for i in range(n)], .5, .5) for j in (0, 6)]; c = P[3][3]
    for s in (-1, 1): q.cap('br', (c[0]-3.4, c[1], c[2]+1), (c[0], c[1]+s*3, c[2]+1), .55, .55); q.cap('br', (c[0]+3.4, c[1], c[2]+1), (c[0], c[1]+s*3, c[2]+1), .55, .55)
    return q
def cleg(f):
    q = Scene(48, scale=3); q.mat('pant', '#4a4038', '#1e1914', .85, bump=.25, scale=.5, pat=CLOTH); q.mat('boot', '#5c3e26', '#22150b', .45, bump=.12); q.mat('br', '#c8913a', '#7a4f18', .3, .8); walk(q, f, hip=4.4, sp=7.6)
    for s in (-1, 1): a = f*TAU+(0 if s > 0 else math.pi); q.ell('br', (sin(a)*7.6*.6+2, s*4.8, 9+max(0, cos(a))*2), (1.8, 2, 1.8))
    return q
def cmdr(f, id='none', pk='tank'): # 견본용 합본
    return body(id)
for _k in STY:
    globals()[_k] = lambda f, k=_k: resident(f, k, int(f*4+.01) % 4)
for _k in LOOK: globals()['b_'+_k] = lambda f, k=_k: body(k)
for _k in ('tank', 'tac', 'exp', 'reso'): globals()['p_'+_k] = lambda f, k=_k: pack(k)
