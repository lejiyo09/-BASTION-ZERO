# 보스 · 수호자 · 군락 · 장 보스(부위별 레이어) · 심해 생물
from foes import *
def boss(f): # 파쇄자
    q = Scene(230, 210, scale=2); q.mat('sh', '#6b5348', '#2a1a15', .4, .15, bump=.7, scale=.1); q.mat('dk', '#3a221c', '#150a08', .6, bump=.5, scale=.18); q.mat('leg', '#6a4a3e', '#24140f', .5, bump=.4, scale=.2); q.mat('met', '#a29c96', '#6a3a20', .32, .8, bump=.35, scale=.1, pat=METAL); q.mat('riv', '#d8b070', '#7a5426', .3, .9); q.mat('lava', '#ff7a1c', '#5a2a18', .7, emis=2.6, bump=.5, scale=.12, pat=CRACK); q.mat('cry', '#ffb030', '#ff6a10', .1, emis=2.2); q.mat('horn', '#ead8b0', '#8a6640', .4, bump=.2, scale=.25); q.mat('eye', '#ff5020', emis=2.6)
    for i, (hx, fx, fy) in enumerate(((22, 34, 88), (-4, -4, 94), (-30, -40, 86))):
        for s in (-1, 1): dx, dz = gait(f, i, s, 8, 6); q.leg('leg', 'met', (hx, s*36, 20), (fx+dx, s*fy, 1+dz), 26, (9, 7.5, 3.4), 'horn', out=.55); q.cap('met', (hx+(fx-hx)*.3+dx*.3, s*56, 38), (hx+(fx-hx)*.55+dx*.5, s*68, 40), 6, 4.6)
    q.ell('dk', (-10, 0, 24), (62, 48, 24))
    for s in (-1, 1): q.cap('cry', (-60, s*7, 26), (-78, s*11, 34), 7, .8); q.cap('cry', (-58, s*15, 24), (-71, s*24, 30), 5, .6)
    q.cap('cry', (-58, 0, 28), (-84, 0, 40), 8.5, .8); q.tor('dk', (-55, 0, 24), 21, 5, pitch=math.pi/2, k=4)
    for i in range(5):
        x = 24-i*16; r = 53-abs(i-1.2)*5.5; h = 32-abs(i-1.2)*3; q.ell('lava', (x-8, 0, 24), (12, r*.92, h*.92)); q.ell('sh', (x, 0, 25), (12.5, r, h), pitch=.3); q.path('met', [(x+8-abs(t)*5, sin(t*1.3)*(r-1), 25+cos(t*1.3)*(h-3.4)) for t in [j/8-1 for j in range(17)]], 2, 2, k=1)
        for k in range(-3, 4): a = k*.36; q.ell('riv', (x+4.5-abs(k)*1.1, sin(a)*(r-1), 26+cos(a)*(h-.6)), 1.9)
        for s in (-1, 1): q.cap('horn', (x-4, s*r*.45, 25+h*.86), (x-15, s*r*.56, 38+h), 5-abs(i-1)*.5, .4)
    # 정면 방패 장갑 (철판을 덧댄 5장)
    for i in range(5):
        a = (i-2)*.4; c = (14+cos(a)*50, sin(a)*62, 27); q.ell('sh', (c[0]-3, c[1], 25), (13, 18, 25), yaw=a*.9, k=1.5); q.box('met', (c[0]+1, c[1], c[2]+2), (6.5, 12, 23), yaw=a*.9, pitch=-.3, rd=4)
        for u in (-1, 1): q.ell('riv', (c[0]-1.8-u*8.4*sin(a*.9), c[1]+u*8.4*cos(a*.9), 49.2), 2.1)
        q.cap('horn', (c[0]+4, c[1], 38), (c[0]+20, c[1]*1.16, 34), 4.6, .5)
    q.ell('dk', (72, 0, 20), (13, 17, 12), k=3); q.ell('sh', (70, 0, 26), (12, 13, 9))
    for s in (-1, 1):
        w = sin(f*TAU+s)*2; q.ell('eye', (79, s*8, 28), (2.6, 2.1, 1.8)); q.ell('eye', (74, s*11.6, 30), 1.6); q.cap('leg', (56, s*40, 22), (80, s*(48+w), 22), 11, 9); q.ell('met', (82, s*(48+w), 27), (11, 9, 7), yaw=s*.2); q.curve('sh', (84, s*(48+w), 22), (112, s*(46+w), 24), (108, s*(13+w), 18), 10, 1.2, 12); q.curve('horn', (84, s*(38+w), 20), (98, s*(34+w), 20), (98, s*(17+w), 17), 5, .8, 8)
        for k in range(3): t = .35+k*.2; q.cap('horn', (84+40*t-8*t*t, s*(44+w-16*t*t), 23), (82+36*t-10*t*t, s*(36+w-20*t*t), 23), 2.6, .3)
    return q

def queen(f): # 균열 여왕: 몸 + 다리 (날개 · 알주머니 · 갑각은 따로)
    q = Scene(250, 200, scale=2); q.mat('sh', '#7a4690', '#2a1236', .28, bump=.5, scale=.12); q.mat('dk', '#3c2148', '#140a1a', .45, bump=.3, scale=.25); q.mat('leg', '#5c3a70', '#1e0f28', .32, bump=.2, scale=.3); q.mat('vein', '#b8ff6a', '#5a2a70', .3, emis=2, bump=.3, scale=.14, pat=CRACK); q.mat('eye', '#ff4a6a', emis=2.6); q.mat('horn', '#e0cce8', '#6e5480', .3, bump=.1); q.mat('flesh', '#a05a90', '#4a2048', .3, bump=.4, scale=.2)
    for i in range(4):
        for s in (-1, 1): hx = 24-i*13; dx, dz = gait(f, i, s, 8, 6); fx = 56-i*36; q.leg('leg', 'sh', (hx, s*20, 20), (fx+dx, s*(82-abs(i-1.5)*6), 1+dz), 34, (6, 4.8, 2), 'horn', out=.5)
    for i in range(6):
        x = -22-i*15; r = 45-abs(i-2)*6.4; q.ell('vein', (x-6, 0, 24), (12, r*.93, (30-abs(i-2)*4)*.95)); q.ell('sh', (x, 0, 25), (11.5, r, 31-abs(i-2)*4), pitch=.28)
        for s in (-1, 1): q.cap('horn', (x-3, s*r*.72, 42-abs(i-2)*3), (x-13, s*r*.95, 52-abs(i-2)*3), 3.4, .3)
        q.cap('horn', (x-2, 0, 54-abs(i-2)*4), (x-13, 0, 62-abs(i-2)*4), 3, .3)
    q.cap('horn', (-104, 0, 22), (-122, 0, 22), 5, .5); q.ell('dk', (8, 0, 25), (31, 27, 19), k=3)
    for s in (-1, 1): q.ell('sh', (10, s*13, 33), (24, 12, 11), yaw=-s*.18, roll=-s*.35, k=2); q.cap('horn', (22, s*18, 40), (6, s*30, 54), 4, .4); q.ell('flesh', (-45, s*44, 18), (14, 10, 9), k=4)
    q.cap('dk', (30, 0, 26), (44, 0, 24), 15, 14, k=3); q.ell('dk', (50, 0, 24), (23, 20, 14), k=2); q.ell('sh', (46, 0, 31), (18, 16, 10))
    for s in (-1, 1):
        w = sin(f*TAU+s)*2; q.ell('eye', (61, s*9.5, 33), (4.4, 2.6, 2.4), yaw=s*.5); q.ell('eye', (54, s*14.6, 34), 2); q.ell('eye', (66, s*5, 31), 1.6); q.curve('horn', (40, s*10, 38), (26, s*32, 60), (4, s*22, 66), 4.4, .4, 10); q.curve('sh', (66, s*12, 22), (96, s*(24+w), 22), (94, s*(2+w), 17), 6, .8, 10); q.curve('horn', (68, s*7, 20), (82, s*(11+w), 20), (82, s*(2+w), 16), 2.6, .3)
    return q
def queen_wing(f):
    q = Scene(170, 90, scale=1.8); q.mat('w', '#c8ffd0', '#58b088', .12, emis=.18, bump=.5, scale=.1); q.mat('v', '#6a4a86', '#2e183e', .35)
    for y0, L, W, z, an in ((-8, 146, 24, 8, -.10), (6, 112, 17, 5, .16)): # 부착점(+x)에서 뒤로 뻗는 날개 두 장
        o = [(72-L*(1-cos(u))/2*1.0, y0+sin(u)*W*(.55+.45*(1-cos(u))/2)) for u in [k/16*TAU for k in range(17)]]; R = lambda p: (72+(p[0]-72)*cos(an)-(p[1]-y0)*sin(an), y0+(p[0]-72)*sin(an)+(p[1]-y0)*cos(an)); o = [R(p) for p in o]; c = R((72-L*.5, y0))
        for a, b in zip(o, o[1:]): q.tri('w', (*c, z), (*a, z), (*b, z), .4); q.cap('v', (*a, z+.2), (*b, z+.2), .9, .9)
        for k in (4, 6, 8, 10, 12): p = o[k]; m = R((72-L*.3, y0+(p[1]-y0)*.25)); q.curve('v', (*o[0], z+.4), (*m, z+.4), (*p, z+.3), 1.8, .5, 6)
    return q
def queen_sac(f):
    q = Scene(56, scale=2.4); q.mat('s', '#b8f05a', '#4e8a1c', .12, emis=.4, bump=.35, scale=.2); q.mat('v', '#5a7a20', '#2c4010', .4); q.mat('e', '#f4ffb0', emis=1.2); p = 1+.05*sin(f*TAU); q.ell('s', (0, 0, 12), (18*p, 14*p, 12)); [q.ell('e', (x, y, 20), (3.4, 3, 3)) for x, y in ((-6, -3), (3, 4), (6, -5), (-5, 6), (0, -1))]
    for i in range(6): t = i/6*TAU; q.curve('v', (cos(t)*18, sin(t)*14, 11), (cos(t+.4)*11, sin(t+.4)*9, 23), (cos(t)*2, sin(t)*2, 24), 1.5, .5, k=.8)
    return q
def queen_cara(f):
    q = Scene(70, 70, scale=2.4); q.mat('m', '#a498b8', '#4c4060', .3, .3, bump=.45, scale=.16); q.mat('h', '#e0cce8', '#6e5480', .3)
    for i in range(3): q.ell('m', (-8+i*8, 0, 12-i), (9, 23-i*3, 15), pitch=.3)
    for s in (-1, 1): [q.cap('h', (-6+i*8, s*(18-i*2), 16), (-12+i*8, s*(29-i*3), 20), 3, .3) for i in range(3)]
    q.cap('h', (12, 0, 22), (24, 0, 24), 3, .3); return q

def g_echo(f):
    q = Scene(180, 170, scale=2); q.mat('sh', '#7d9cba', '#27384c', .25, .5, bump=.35, scale=.12, pat=METAL); q.mat('dk', '#22303f', '#0c131b', .45, bump=.2, scale=.3); q.mat('gl', '#6fe0ff', emis=2.2); q.mat('eye', '#dff8ff', emis=2.4); q.mat('leg', '#465e76', '#16212d', .35, .4, bump=.2, scale=.3)
    legs(q, 'leg', 'sh', [(24, 22, 44, 58), (-2, 26, -4, 66), (-26, 22, -48, 56)], f, 6, 4, 18, (6, 4.8, 2)); q.ell('dk', (0, 0, 16), (54, 40, 16))
    for s in (-1, 1): # 공명판
        q.cap('leg', (8, s*30, 26), (10, s*46, 30), 6, 6); q.cyl('dk', (10, s*54, 28), 21, 5, roll=-s*.35, rd=2); [q.tor('sh' if j % 2 == 0 else 'gl', (10, s*(54+j*.0), 33+j*.2), 19-j*5, 1.5, roll=-s*.35) for j in range(4)]; q.ell('eye', (10, s*54, 34), 3.6)
    for i in range(4): x = 22-i*18; r = 38-abs(i-1)*5; q.ell('sh', (x, 0, 18), (14, r, 25-abs(i-1)*3), pitch=.3); q.path('gl', [(x+7-abs(t)*4, sin(t*1.2)*r*.96, 18+cos(t*1.2)*(22.6-abs(i-1)*3)) for t in [j/7-1 for j in range(15)]], 1.1, 1.1)
    q.cyl('dk', (-4, 0, 41), 13, 4, rd=2); q.tor('sh', (-4, 0, 44), 11, 2.2); q.tor('gl', (-4, 0, 45), 7, 1.1); q.ell('gl', (-4, 0, 45), 3.4)
    q.ell('sh', (44, 0, 17), (16, 17, 13), k=2); q.ell('dk', (52, 0, 21), (9, 11, 8)); q.ell('eye', (54, 0, 25), 6); q.tor('sh', (54, 0, 24), 7.4, 1.8)
    for s in (-1, 1): q.curve('sh', (54, s*10, 16), (74, s*18, 16), (74, s*4, 12), 4.4, .6)
    return q
def g_plague(f):
    q = Scene(180, 176, scale=2); q.mat('sk', '#8fa23e', '#36420f', .3, bump=.9, scale=.11); q.mat('dk', '#4a5418', '#1c2208', .5, bump=.4, scale=.25); q.mat('pus', '#e4ff70', '#96b82a', .1, emis=.8, bump=.2, scale=.3); q.mat('ring', '#6a4a30', '#2c1c10', .45, bump=.3, scale=.4); q.mat('maw', '#a02a20', '#380a08', .25, bump=.4, scale=.3); q.mat('th', '#ecdcae', '#92764a', .4); q.mat('eye', '#ff5a30', emis=2.4); rnd = random.Random(9)
    for i, (hx, hy, fx, fy) in enumerate(((26, 30, 46, 64), (-4, 38, -6, 74), (-32, 30, -52, 58))):
        for s in (-1, 1): dx, dz = gait(f, i, s, 5, 3); q.cap('sk', (hx, s*hy, 15), (fx+dx, s*fy, 5+dz), 14, 9, k=4); [q.cap('th', (fx+dx+j*4+3, s*(fy+5), 4+dz), (fx+dx+j*6+6, s*(fy+13), 1+dz), 2.6, .4) for j in (-1, 0, 1)]
    q.ell('sk', (-4, 0, 20), (56, 46, 24), k=3); 
    for i in range(10): t = i/10*TAU+.2; q.ell('sk', (-4+cos(t)*40, sin(t)*33, 22), (17+rnd.random()*4, 16, 13), k=7)
    for x, y, r in ((-46, 14, 13), (-50, -12, 12), (-30, 0, 14), (-22, 25, 9), (-24, -26, 10), (-2, 13, 8), (2, -14, 9), (-6, 34, 6), (-2, -36, 6), (18, 22, 6), (16, -26, 5), (14, 2, 6)):
        z = 20+23*math.sqrt(max(.05, 1-((x+4)/58)**2-(y/48)**2)); q.tor('ring', (x, y, z), r*1.02, r*.28, k=2); q.ell('pus', (x, y, z), (r*(1+.04*sin(f*TAU+x)), r, r*.8))
    q.ell('sk', (42, 0, 19), (22, 25, 16), k=5); q.ell('maw', (58, 0, 18), (10, 17, 11)); q.ell('dk', (62, 0, 20), (6, 11, 8))
    for i in range(12): t = i/12*TAU; q.cap('th', (56+cos(t)*3, sin(t)*17, 18+cos(t)*10), (66, sin(t)*8, 20+cos(t)*5), 2.6, .3)
    for s in (-1, 1): q.ell('eye', (44, s*10, 33), 3.4); q.ell('eye', (38, s*16, 32), 2.2); q.ell('eye', (47, s*4.4, 34), 1.7)
    return q
def g_iron(f):
    q = Scene(180, 170, scale=2); q.mat('pl', '#b0aa9a', '#7a3e1e', .35, .7, bump=.4, scale=.09, pat=METAL); q.mat('dk', '#3c4146', '#16191c', .4, .6, bump=.2, scale=.2, pat=METAL); q.mat('hz', '#ffb430', '#1c1a18', .5, bump=.05, scale=.16, pat=STRIPE); q.mat('riv', '#dcc48c', '#7a6030', .3, .9); q.mat('eye', '#ff3a2a', emis=2.8); q.mat('hot', '#ff8a2a', emis=2); q.mat('ram', '#8a949c', '#4a5258', .15, .95)
    for i, (hx, fx, fy) in enumerate(((28, 44, 62), (-28, -46, 62))): # 네 다리 보행 전차
        for s in (-1, 1): dx, dz = gait(f, i, s, 7, 5); k = (hx+(fx-hx)*.6+dx*.4, s*50, 34); q.cap('dk', (hx, s*28, 22), k, 8.5, 7); q.cap('ram', (hx+4, s*30, 30), (k[0]+3, s*46, 38), 2.4, 2.4); q.cyl('pl', k, 8.6, 6, roll=math.pi/2, rd=2); q.cap('dk', k, (fx+dx, s*fy, 7+dz), 6.4, 5.4); q.box('pl', (fx+dx, s*(fy+3), 5+dz), (12, 8.6, 4.6), rd=2.4); [q.ell('riv', (fx+dx+j*8, s*(fy+3), 9.6+dz), 1.3) for j in (-1, 1)]
    q.box('dk', (-2, 0, 20), (46, 32, 12), rd=6); q.box('pl', (-2, 0, 30), (42, 27, 9), rd=5); q.box('pl', (34, 0, 27), (13, 23, 9), pitch=-.35, rd=3); [q.box('hz', (-4, s*25, 39.5), (30, 2.8, 1), rd=.5) for s in (-1, 1)]
    for s in (-1, 1): [q.ell('riv', (-38+i*10.4, s*20.5, 39.2), 1.4) for i in range(8)]; [q.cyl('dk', (-37, s*(9+j*9), 40), 3.4, 5, rd=1) for j in (0, 1)]; [q.ell('hot', (-37, s*(9+j*9), 44.6), 2.2) for j in (0, 1)]
    [q.box('dk', (-22+i*4, 0, 39.6), (1.2, 10, 1), rd=.4) for i in range(5)]
    q.cyl('dk', (8, 0, 42), 19, 5, rd=2); q.cyl('pl', (8, 0, 48), 16.5, 5.4, rd=3); q.box('pl', (20, 0, 47), (9, 13, 5.6), rd=2.4); q.ell('eye', (27, 0, 52), (3.2, 5, 2.6)); q.tor('dk', (8, 0, 54), 7, 1.4); [q.ell('riv', (8+cos(t)*12.6, sin(t)*12.6, 53.6), 1.3) for t in [j/8*TAU for j in range(8)]]
    for s in (-1, 1): q.cap('dk', (24, s*13, 45), (72, s*13, 45), 4, 3.6); q.cap('pl', (22, s*13, 45), (42, s*13, 45), 6, 6); q.tor('pl', (70, s*13, 45), 3.8, 1.8, pitch=math.pi/2); q.tor('dk', (52, s*13, 45), 4, 1.4, pitch=math.pi/2)
    return q
def nest(f):
    q = Scene(170, scale=2.1); q.mat('fl', '#8a2c28', '#300c0e', .35, bump=1, scale=.1); q.mat('dk', '#4e1618', '#1c0708', .4, bump=.6, scale=.2); q.mat('rib', '#e2cfa6', '#8a6a48', .45, bump=.35, scale=.3); q.mat('egg', '#ffa04a', '#c03a18', .15, emis=.9, bump=.2, scale=.3); q.mat('pit', '#120304', '#050101', 1); q.mat('hot', '#ff6a20', '#3a0c08', .5, emis=2.4, bump=.4, scale=.14, pat=CRACK); rnd = random.Random(31); pu = .02*sin(f*TAU)
    for i in range(13): t = i/13*TAU+rnd.random()*.2; L = 60+rnd.random()*12; q.curve('dk', (cos(t)*34, sin(t)*34, 12), (cos(t+.15)*54, sin(t+.15)*54, 10), (cos(t+.3)*L, sin(t+.3)*L, 1), 11, 2.5, 7, k=5)
    q.ell('fl', (0, 0, 8), (52, 52, 24), k=6); 
    for i in range(9): t = i/9*TAU; q.ell('hot', (cos(t)*33, sin(t)*33, 20), (13, 13, 9), k=3)
    for i in range(9): t = i/9*TAU+.35; q.ell('fl', (cos(t)*34, sin(t)*34, 19), (14, 14, 12), k=4)
    q.tor('fl', (0, 0, 28), 24, 8, k=5); q.ell('pit', (0, 0, 42), (19, 19, 26), op=1, k=3); q.ell('hot', (0, 0, 9), (17, 17, 6))
    for i in range(11): t = i/11*TAU+rnd.random()*.15; L = 60+rnd.random()*6; q.curve('rib', (cos(t)*L, sin(t)*L, 4), (cos(t+.12)*(46+pu*200), sin(t+.12)*46, 52+rnd.random()*6), (cos(t+.3)*(15+pu*90), sin(t+.3)*(15+pu*90), 38), 4.6, .7, 10)
    for i in range(16):
        t = rnd.random()*TAU; r = 32+rnd.random()*20; s = 3.4+rnd.random()*3; q.tor('dk', (cos(t)*r, sin(t)*r, 24-(r-32)*.35), s, s*.34, k=1.5); q.ell('egg', (cos(t)*r, sin(t)*r, 25-(r-32)*.35), (s, s, s*1.1))
    return q
def core(f):
    q = Scene(270, scale=1.8); q.mat('pl', '#6e6278', '#2a2430', .3, .7, bump=.35, scale=.09, pat=METAL); q.mat('dk', '#2c2632', '#100d14', .45, .4, bump=.2, scale=.2); q.mat('gl', '#ff4a72', emis=2.6); q.mat('eye', '#ff5a80', '#ff2050', emis=2.8); q.mat('riv', '#c8b8d0', '#6a5a78', .25, .9); q.mat('gls', '#7a1a3a', '#2a0614', .06, emis=.25)
    for i in range(6):
        t = i/6*TAU; c, s = cos(t), sin(t); q.box('dk', (c*92, s*92, 14), (30, 20, 12), yaw=t, rd=5); q.box('pl', (c*94, s*94, 24), (26, 15, 7), yaw=t, rd=4); q.cap('pl', (c*112, s*112, 20), (c*128, s*128, 12), 9, 3); q.box('gl', (c*94, s*94, 31), (18, 1.8, 1), yaw=t, rd=.5); [q.ell('riv', (c*(80+j*26)-s*u*11, s*(80+j*26)+c*u*11, 30.6), 2) for j in (0, 1) for u in (-1, 1)]; a = t+TAU/12; q.curve('dk', (cos(a)*62, sin(a)*62, 28), (cos(a)*88, sin(a)*88, 34), (cos(a+.3)*96, sin(a+.3)*96, 12), 5, 4)
    q.cyl('dk', (0, 0, 20), 78, 18, rd=8); q.tor('pl', (0, 0, 38), 66, 9); q.tor('gl', (0, 0, 40), 53, 2); [q.ell('riv', (cos(t)*66, sin(t)*66, 46.6), 2.8) for t in [j/18*TAU for j in range(18)]]
    for i in range(12): t = i/12*TAU; q.box('pl', (cos(t)*48, sin(t)*48, 40), (7, 5, 5), yaw=t, rd=1.5)
    q.ell('gls', (0, 0, 32), (40, 40, 30)); q.tor('pl', (0, 0, 44), 38, 4); q.tor('gl', (0, 0, 58), 20, 1.6); q.ell('eye', (0, 0, 54), 13); [q.path('gl', [(cos(t)*r, sin(t)*r, 32+30.4*math.sqrt(max(0, 1-(r/40)**2))) for r in range(20, 38, 3)], .9, .6) for t in [j/8*TAU for j in range(8)]]
    return q

# ---------- 장 보스 (반지름 60 기준, 부위는 별도 레이어) ----------
def T(q): q.mat('pl', '#8a7450', '#5a2e16', .4, .6, bump=.4, scale=.09, pat=METAL); q.mat('dk', '#3e3a34', '#171513', .45, .5, bump=.25, scale=.2, pat=METAL); q.mat('st', '#a4acb4', '#5a4a3c', .28, .85, bump=.2, scale=.12, pat=METAL); q.mat('hz', '#ffb430', '#1c1a18', .5, bump=.05, scale=.15, pat=STRIPE); q.mat('riv', '#d8c08c', '#6e5630', .3, .9); q.mat('hot', '#ffc050', emis=2.2); q.mat('red', '#ff4a2a', emis=2.6); q.mat('blk', '#121314', '#08090a', .5); q.mat('br', '#2a2420', '#0e0b09', .9, bump=.8, scale=.3); return q
def ov_hull(f):
    q = T(Scene(170, 130, scale=2))
    for s in (-1, 1):
        q.box('blk', (0, s*42, 13), (64, 13, 12), rd=9); [q.box('dk', (-62+((i+f)*9.6), s*42, 25), (3.2, 13.4, 1.8), rd=.8) for i in range(13) if abs(-62+(i+f)*9.6) < 62]; q.box('pl', (0, s*39, 29), (52, 7, 2.4), rd=1.2); [q.ell('riv', (-46+i*13, s*39, 31.4), 1.5) for i in range(8)]; [q.cyl('st', (-50+i*25, s*56, 13), 8.4, 1.6, roll=math.pi/2) for i in range(5)]
    q.box('dk', (-4, 0, 24), (54, 32, 14), rd=5); q.box('pl', (-8, 0, 34), (46, 28, 7), rd=3.4); q.box('pl', (42, 0, 30), (16, 27, 8), pitch=-.42, rd=3)
    for x in (-40, -14, 12): q.box('dk', (x, 0, 41.2), (.8, 27, .5), rd=.2)
    [q.box('hz', (-10, s*24.6, 41), (30, 2.6, .9), rd=.4) for s in (-1, 1)]; [q.box('dk', (-26+j*4, s*13, 41.6), (1.1, 7, 1), rd=.3) for j in range(4) for s in (-1, 1)]; [q.ell('riv', (x, s*19.6, 41), 1.3) for x in range(-48, 34, 9) for s in (-1, 1)]
    for s in (-1, 1): q.cyl('dk', (-52, s*18, 39), 4.6, 6); q.ell('hot', (-52, s*18, 44.6), 2.8); q.ell('hot', (52, s*18, 33), (2.4, 4, 2.4)); q.box('dk', (22, s*17, 42), (8, 4.6, 3), rd=1)
    q.cyl('dk', (-43, 0, 41), 9, 2.4); q.cyl('dk', (-3, 0, 43), 21, 4, rd=2); q.cyl('pl', (-3, 0, 48), 18.4, 6, rd=4); q.ell('st', (-3, 0, 52), (12, 12, 5)); q.ell('red', (-3, 0, 57), 4); q.tor('dk', (-3, 0, 55), 7.4, 1.5); return q
def ov_cannon(f):
    q = T(Scene(110, 46, scale=2)); [q.box('st', (4, s*8, 14), (46, 2.6, 4.4), rd=1.2) for s in (-1, 1)]; q.box('dk', (-6, 0, 11), (40, 7, 6), rd=2); q.box('blk', (24, 0, 11), (25, 4, 3), rd=1); [q.box('pl', (-30+i*18, 0, 15), (4, 13, 6), rd=2) for i in range(5)]; [q.box('hot', (-21+i*18, 0, 17.4), (4, 1.8, 1), rd=.5) for i in range(4)]; q.box('pl', (-44, 0, 13), (8, 12, 8), rd=3); [q.ell('riv', (-30+i*18, s*10, 20.4), 1.2) for i in range(5) for s in (-1, 1)]; return q
def ov_stump(f):
    q = T(Scene(110, 46, scale=2)); q.box('br', (-28, 0, 11), (22, 8, 6), rd=2); q.box('pl', (-44, 0, 13), (8, 12, 8), rd=3); [q.cap('br', (-8, s*5, 12), (6+s*4, s*11, 14), 2.4, .5) for s in (-1, 1)]; q.ell('hot', (-7, 0, 13), (2.4, 3.6, 2.4)); return q
def ov_radar(f):
    q = T(Scene(52, scale=2.2)); q.cyl('dk', (0, 0, 6), 6, 3); q.cap('st', (0, -16, 11), (0, 16, 11), 1.6, 1.6); 
    for i in range(9): a = (i-4)*.24; q.box('st', (4-cos(a)*7+4, sin(a)*22, 13), (1.4, 2.9, 5), yaw=a, rd=.8)
    q.cap('dk', (0, 0, 10), (11, 0, 13), 1.4, 1.2); q.ell('red', (12, 0, 13), 2.6); return q
def am_body(f):
    q = Scene(230, scale=1.7); q.mat('sk', '#86a840', '#2e4212', .25, bump=1, scale=.1); q.mat('tn', '#6a8a36', '#24340e', .3, bump=.6, scale=.2); q.mat('suck', '#d8e8a0', '#7a8a48', .3); q.mat('gl', '#dcff6a', '#98d830', .1, emis=1.3); q.mat('st', '#9a9c90', '#5a3a20', .32, .85, bump=.3, scale=.12, pat=METAL); q.mat('dk', '#2c2e2a', '#101110', .5, .4); q.mat('vein', '#c8ff50', '#3a5214', .3, emis=2, bump=.5, scale=.09, pat=CRACK); a = f*TAU
    for k in range(9):
        t = k/9*TAU; L = 88+8*sin(a+k*2); w = sin(a+k*2.1)*16; c, s = cos(t), sin(t); P = [(c*30, s*30, 20), (c*L*.6-s*w, s*L*.6+c*w, 18), (c*L+s*w*.5, s*L-c*w*.5, 4)]; q.curve('tn', *P, 11, 1.4, 12, k=2)
        for j in range(3, 9): u = j/10; p = [(1-u)**2*P[0][i]+2*u*(1-u)*P[1][i]+u*u*P[2][i] for i in range(3)]; q.ell('suck', (p[0]-s*(3-u), p[1]+c*(3-u), p[2]+8.6-u*8), 2.6-u*1.4)
    pu = 1+.03*sin(a); q.ell('vein', (0, 0, 20), (52*pu, 52*pu, 30)); 
    for k in range(8): t = k/8*TAU+.2; q.ell('sk', (cos(t)*36, sin(t)*36, 22), (18, 18, 18), k=4)
    for k in range(5): t = k/5*TAU; q.ell('sk', (cos(t)*15, sin(t)*15, 38), (13, 13, 12), k=4)
    q.ell('gl', (0, 0, 46), (12*pu, 12*pu, 9)); [q.ell('gl', (cos(t)*37, sin(t)*37, 39), 4.6*pu) for t in [j/8*TAU+.2 for j in range(8)]]
    q.tor('st', (0, 0, 44), 25, 3.6); [q.box('st', (cos(t)*25, sin(t)*25, 46), (6.4, 4.6, 5), yaw=t, rd=1.4) for t in [j/6*TAU for j in range(6)]]; [q.curve('st', (cos(t)*30, sin(t)*30, 46), (cos(t)*48, sin(t)*48, 48), (cos(t)*56, sin(t)*56, 20), 2.4, 2, k=0) for t in [j/6*TAU for j in range(6)]]
    return q
def am_coil(f):
    q = Scene(44, scale=2.4); q.mat('dk', '#50545c', '#1c1e22', .4, .6, bump=.2, pat=METAL); q.mat('cop', '#e09a44', '#7a4416', .25, .9, bump=.08, pat=METAL); q.mat('gl', '#dcff6a', emis=2.2); q.box('dk', (0, 0, 5), (12, 12, 5), rd=2.4); [q.cyl('dk', (i*9, j*9, 9), 2, 3) for i in (-1, 1) for j in (-1, 1)]; [q.tor('cop', (0, 0, 10+i*2.6), 8.4-i*.9, 1.6) for i in range(5)]; q.ell('gl', (0, 0, 23), 4.4); return q
def am_dead(f):
    q = Scene(44, scale=2.4); q.mat('dk', '#33312e', '#0e0d0c', .8, bump=.8, scale=.3); q.mat('cop', '#6a4a2a', '#2a1a0c', .6, .5, bump=.3); q.box('dk', (0, 0, 5), (12, 12, 5), rd=2.4); q.tor('cop', (1, -1, 10), 7.6, 1.5, pitch=.3); q.curve('cop', (4, 3, 11), (12, 6, 18), (15, 12, 9), 1.4, .8); return q
def N(q): q.mat('pl', '#7690a6', '#2e4456', .28, .7, bump=.25, scale=.1, pat=METAL); q.mat('dk', '#2a3a48', '#0e161d', .4, .5, bump=.2, scale=.2, pat=METAL); q.mat('gl', '#5fdcff', emis=2.2); q.mat('eye', '#8feaff', emis=2.8); q.mat('riv', '#d0dce4', '#64747e', .25, .9); q.mat('blk', '#0c1318', '#05090c', .3); return q
def hexa(q, m, R, z, h, rd): # 육각 판 = 상자 3개
    for k in range(3): q.box(m, (0, 0, z), (R*.866, R*.5, h), yaw=k*math.pi/3+math.pi/6, rd=rd)
def nt_body(f):
    q = N(Scene(140, scale=2.1)); hexa(q, 'dk', 60, 10, 9, 4); hexa(q, 'pl', 52, 19, 5, 3); hexa(q, 'dk', 38, 26, 4, 2); hexa(q, 'pl', 33, 31, 4, 2.4)
    for k in range(6): t = k/6*TAU; c, s = cos(t), sin(t); q.cap('gl', (c*25, s*25, 35.4), (c*45, s*45, 24.4), 1.3, 1.3); q.cyl('dk', (c*50, s*50, 24), 6.4, 3); q.ell('gl', (c*50, s*50, 27), 3.2); u = t+TAU/12; q.box('dk', (cos(u)*41, sin(u)*41, 24.6), (3, 9, 1.6), yaw=u, rd=.6); [q.ell('riv', (cos(u)*47-sin(u)*j*11, sin(u)*47+cos(u)*j*11, 24), 1.5) for j in (-1, 1)]
    q.cyl('dk', (0, 0, 35), 21, 4, rd=2); q.tor('pl', (0, 0, 39), 18, 3.4); q.ell('blk', (0, 0, 34), (15, 15, 11)); q.tor('gl', (0, 0, 43), 9.4, 1.1); q.ell('eye', (0, 0, 42), 5.4); return q
def nt_ring(f):
    q = N(Scene(172, scale=1.8)); q.tor('pl', (0, 0, 10), 72, 3); q.tor('dk', (0, 0, 13), 72, 1.4)
    for k in range(6): t = k/6*TAU; c, s = cos(t), sin(t); q.box('dk', (c*72, s*72, 11), (7, 11, 6), yaw=t, rd=2.4); q.box('pl', (c*72, s*72, 17), (4.6, 7.4, 1.8), yaw=t, rd=1); q.ell('gl', (c*72, s*72, 19), (2.6, 4.4, 2)); q.cap('pl', (c*77, s*77, 11), (c*84, s*84, 10), 3, .6)
    return q
def nt_emit(f): q = N(Scene(60, 44, scale=2.4)); q.box('dk', (-2, 0, 8), (17, 12, 7), rd=3); q.box('pl', (-6, 0, 14), (10, 9, 3), rd=1.6); [q.cap('pl', (6, y, 12), (20, y*1.25, 10), 2.4, 1.8) for y in (-9, 0, 9)]; [q.ell('eye', (20.4, y*1.25, 10), 2.4) for y in (-9, 0, 9)]; [q.box('gl', (-9+i*4, 0, 17), (1, 6, .6), rd=.3) for i in range(3)]; return q
def nt_bay(f): q = N(Scene(44, 46, scale=2.4)); q.box('dk', (0, 0, 8), (14, 17, 7), rd=3); q.box('blk', (-1, 0, 15), (9, 12, 1.4), rd=.6); [q.box('pl', (-1, s*13.6, 15.4), (11, 3, 2), rd=1) for s in (-1, 1)]; [q.box('gl', (-1, y, 16), (6.4, .8, .6), rd=.3) for y in (-6, 0, 6)]; [q.ell('riv', (x, s*13.6, 17.4), 1.2) for x in (-9, -1, 7) for s in (-1, 1)]; return q
def nt_gen(f): q = N(Scene(40, scale=2.4)); q.cyl('dk', (0, 0, 6), 13, 5, rd=2); [q.tor('pl', (0, 0, 11+i*3), 9.4-i*1.6, 1.8) for i in range(3)]; q.ell('eye', (0, 0, 18), 4.4); return q
def O(q): q.mat('gls', '#d84a80', '#5a1030', .06, emis=.35, bump=.12, scale=.08); q.mat('dk', '#38283a', '#130c14', .35, .5, bump=.2, scale=.2, pat=METAL); q.mat('pl', '#a088a8', '#4a3450', .25, .8, bump=.2, scale=.1, pat=METAL); q.mat('gl', '#ff5a8a', emis=2.4); q.mat('vi', '#c27aff', emis=2.2); q.mat('blk', '#140810', '#080308', .2); return q
def or_body(f):
    q = O(Scene(116, scale=2.2)); q.ell('gls', (0, 0, 26), (46, 46, 40))
    for k in range(8): # 갑판 조각
        t = k/8*TAU; R = 47; q.path('pl', [(cos(t)*R*sin(p), sin(t)*R*sin(p), 26+41*cos(p)) for p in [.62+j*.12 for j in range(9)]], 3.4, 5, k=1); q.path('gl', [(cos(t)*R*1.05*sin(p), sin(t)*R*1.05*sin(p), 26+44.4*cos(p)) for p in [.7+j*.12 for j in range(7)]], .9, .9); u = t+TAU/16; q.path('vi', [(cos(u+.05*sin(j*2))*R*sin(p), sin(u+.05*sin(j*2))*R*sin(p), 26+41*cos(p)) for j, p in enumerate([.75+j*.1 for j in range(7)])], .7, .7)
    q.tor('pl', (0, 0, 58), 27, 4); q.tor('dk', (0, 0, 61), 21, 2); return q
def or_ring(f):
    q = O(Scene(170, 116, scale=1.8)); n = 40
    for k in range(n):
        if k % 10 >= 8: continue
        a, b = k/n*TAU, (k+1)/n*TAU; q.cap('pl', (cos(a)*74, sin(a)*46, 9), (cos(b)*74, sin(b)*46, 9), 3, 3); q.cap('vi', (cos(a)*74, sin(a)*46, 12), (cos(b)*74, sin(b)*46, 12), .9, .9)
        if k % 10 in (0, 7): c = a if k % 10 == 0 else b; q.ell('gl', (cos(c)*74, sin(c)*46, 11), 4)
    return q
def or_lens(f): q = O(Scene(44, scale=2.4)); q.cyl('dk', (0, 0, 7), 14, 6, rd=2.4); q.tor('pl', (0, 0, 13), 11, 3); q.ell('gl', (0, 0, 11), (7.4, 7.4, 6)); q.tor('vi', (0, 0, 17), 4, .8); [q.cap('pl', (cos(t)*12, sin(t)*12, 10), (cos(t)*18, sin(t)*18, 7), 2.4, .8) for t in [j/6*TAU for j in range(6)]]; return q
def or_fins(f): q = O(Scene(44, 74, scale=2.2)); q.box('dk', (10, 0, 8), (8, 28, 7), rd=3); [q.box('pl', (-4, k*8.6, 11), (14, 1.8, 9), rd=1) for k in range(-3, 4)]; [q.box('gl', (-4, k*8.6+4.3, 7), (10, .8, 4), rd=.4) for k in range(-3, 3)]; return q
def or_eye(f): q = O(Scene(34, scale=2.6)); q.mat('w', '#fff0f4', '#e8b8c8', .08); q.ell('w', (0, 0, 8), (12, 12, 9)); q.tor('gl', (3, 0, 14.6), 5, 1); q.ell('gl', (3, 0, 14), (4.6, 4.6, 3.4)); q.ell('blk', (3.4, 0, 16), (2.2, 2.2, 2)); return q
def drone(f):
    q = N(Scene(48, scale=2.6)); q.ell('pl', (0, 0, 9), (9.4, 8, 5)); q.box('dk', (-2, 0, 13), (5, 4, 1.6), rd=1); q.ell('eye', (7, 0, 11.4), 2.6); q.cap('dk', (6, 0, 7), (13, 0, 7), 1.4, 1.1)
    for i, (x, y) in enumerate(((13, 13), (13, -13), (-13, 13), (-13, -13))): q.cap('dk', (x*.35, y*.35, 9), (x, y, 10), 1.7, 1.4); q.tor('pl', (x, y, 10), 7.4, 1); q.cyl('dk', (x, y, 11), 2, 2.4); t = f*TAU*.5+i; [q.cap('riv', (x, y, 13), (x+cos(t+u)*6.4, y+sin(t+u)*6.4, 13), .9, .7) for u in (0, math.pi)]
    return q

# ---------- 심해 ----------
def eel(f):
    q = Scene(84, 48, scale=2.6); q.mat('b', '#5a7a4a', '#1e3018', .3, bump=.2, scale=.4, pat=SPOT); q.mat('fin', '#c8b85a', '#5a5020', .4, bump=.2, scale=.6); q.mat('eye', '#ffd24a', emis=1.8); q.mat('th', '#f0ead0', '#a89c78', .3); a = f*TAU; w = lambda i: sin(a-i*.62)*i*.95; P = [(24-i*4.6, w(i), 9) for i in range(14)]
    q.path('b', P, 6.2, 1.2, k=1.5); 
    for i in range(1, 13): q.tri('fin', (P[i][0]+1, P[i][1], 14-i*.45), (P[i+1][0], P[i+1][1], 13-i*.45), (P[i][0]-4, P[i][1]+1.2*cos(a-i*.62), 18.6-i*.6), .4, k=.6)
    q.ell('b', (27, 0, 9), (9, 6.6, 5.4), k=2); q.ell('b', (34, 0, 7.6), (5.4, 4.4, 3), k=1)
    for s in (-1, 1): q.ell('eye', (29.6, s*3.9, 13), 1.6); [q.cap('th', (33+i*1.8, s*(4.4-i*.6), 7.6), (34+i*1.8, s*(6-i*.6), 6), .7, .1) for i in range(4)]; q.tri('fin', (19, s*5, 9), (12, s*5, 9), (11, s*(13+sin(a)), 8), .5, k=.6)
    return q
def angler(f):
    q = Scene(80, 60, scale=2.7); q.mat('b', '#4e4a5e', '#17151f', .4, bump=.7, scale=.22); q.mat('fin', '#7a5a78', '#2c1c30', .4, bump=.3, scale=.5); q.mat('maw', '#7a1c2a', '#240609', .3, bump=.3); q.mat('th', '#f4ecd4', '#b0a484', .25); q.mat('eye', '#ff6a3a', emis=2); q.mat('lure', '#b8ffe0', emis=2.8); a = f*TAU; w = sin(a)*2.4
    q.cap('b', (-10, 0, 12), (-21, w*.6, 11), 9, 3, k=3); [q.tri('fin', (-20, w*.6, 11), (-31, w*1.5+u*9, 11), (-32, w*1.6+u*3, 11), .6, k=.8) for u in (-1, 0, 1)]; [q.cap('fin', (-20, w*.6, 11.6), (-31, w*1.5+u*9, 11.6), .8, .4) for u in (-1, -.5, 0, .5, 1)]
    q.ell('b', (0, 0, 13), (17, 15, 12)); 
    for i in range(5): q.cap('fin', (4-i*4.4, 0, 24-i*.6), (-2-i*4.8, 0, 29-i*1.4), 1.4, .2)
    for s in (-1, 1): [q.tri('fin', (-1, s*12, 11), (-8, s*12, 11), (-9+j*5, s*(23+sin(a+s)*1.4-j), 9), .5, k=.7) for j in (0, 1)]
    q.ell('maw', (15, 0, 11), (6, 11.4, 6)); q.path('b', [(12+cos(t)*8, sin(t)*13, 15) for t in [j*.26-1.56 for j in range(13)]], 2.8, 2.8, k=1); 
    for j in range(9): t = j*.32-1.28; q.cap('th', (12.6+cos(t)*8.6, sin(t)*12.6, 14), (13+cos(t)*13.4, sin(t)*13.4, 17-abs(j-4)*.4), 1.05, .12)
    for s in (-1, 1): q.ell('eye', (9, s*7, 22), 2.2)
    l = (32, -7+w, 27); q.curve('fin', (4, 0, 25), (18, 3, 42), l, 1.2, .6, 8); q.ell('lure', l, 3); return q
def jelly(f):
    q = Scene(80, scale=2.4); p = 1+.09*sin(f*TAU); q.mat('b', '#7accff', '#3a6ad0', .06, emis=.45, bump=.1, scale=.3); q.mat('g', '#e0f8ff', emis=1.6); q.mat('t', '#a8dcff', '#5a8ae0', .2, emis=.5); q.mat('o', '#ffa8e0', '#c85aa8', .2, emis=.8); a = f*TAU
    for k in range(12): t = k/12*TAU; w = sin(a+k*1.7)*.22; L = 27+5*sin(k*2.4)+2*sin(a); q.curve('t', (cos(t)*13*p, sin(t)*13*p, 5), (cos(t+w)*20, sin(t+w)*20, 4), (cos(t-w)*L, sin(t-w)*L, 1), 1.2, .3, 7)
    q.ell('b', (0, 0, 7), (17*p, 17*p, 12)); [q.path('g', [(cos(t)*17*p*sin(u), sin(t)*17*p*sin(u), 7+12*cos(u)) for u in (.45, .75, 1.05, 1.35)], .6, .6) for t in [k/12*TAU for k in range(12)]]; [q.ell('o', (cos(t)*5.4, sin(t)*5.4, 17), (3.4, 3.4, 2)) for t in [k/4*TAU+.4 for k in range(4)]]; [q.ell('g', (cos(t)*16.6*p, sin(t)*16.6*p, 8), 1.1) for t in [k/12*TAU+.26 for k in range(12)]]; return q
def squid(f):
    q = Scene(110, 64, scale=2.5); q.mat('b', '#c04458', '#501422', .3, bump=.3, scale=.35, pat=SPOT); q.mat('t', '#a83a50', '#42101e', .35, bump=.2, scale=.5); q.mat('eye', '#ffe070', emis=1.6); q.mat('blk', '#0c0608', '#040203', .1); q.mat('s', '#ffd0c8', '#b88078', .3); a = f*TAU; p = 1+.05*sin(a)
    for k in range(8): u = (k-3.5)/3.5; w = sin(a+k*1.3)*5; P = ((-12, u*7, 9), (-28, u*13+w, 9), (-46+abs(u)*8, u*12-w*.8, 6)); q.curve('t', *P, 2.6, .5, 9); [q.ell('s', tuple((1-t)**2*P[0][i]+2*t*(1-t)*P[1][i]+t*t*P[2][i]+(2.3-t*1.4 if i == 2 else 0) for i in range(3)), 1-t*.5) for t in (.25, .4, .55, .7)]
    q.ell('b', (-8, 0, 10), (9, 9, 7), k=2); q.cap('b', (0, 0, 11), (30, 0, 11), 10.5*p, 4, k=3); [q.tri('b', (36, 0, 11), (14, s*8, 11), (24, s*(20+sin(a)*1.6), 10), 1, k=2) for s in (-1, 1)]; q.cap('b', (30, 0, 11), (38, 0, 11), 3.6, .6, k=1)
    for s in (-1, 1): q.ell('eye', (-7, s*7.6, 13.4), 3.2); q.ell('blk', (-6.6, s*8.2, 15.8), (2, .9, 1.2))
    return q
def shade_(f): # 심연의 그림자
    q = Scene(64, scale=2.5); q.mat('b', '#5a3480', '#180a28', .25, bump=.4, scale=.25); q.mat('g', '#c27aff', emis=2.6); q.mat('sp', '#8a5ac0', '#2c1448', .2, .3); a = f*TAU
    for k in range(6): t = k/6*TAU; L = 25+2.5*sin(a+k*2); q.cap('sp', (cos(t)*8, sin(t)*8, 10), (cos(t)*L, sin(t)*L, 8), 4.6, .3, k=2); u = t+TAU/12; q.cap('b', (cos(u)*7, sin(u)*7, 10), (cos(u)*15, sin(u)*15, 13), 4, .5, k=2); q.cap('g', (cos(t)*9, sin(t)*9, 14), (cos(t)*18, sin(t)*18, 10.6), .8, .4)
    q.ell('b', (0, 0, 11), (11, 11, 9), k=2); q.ell('g', (0, 0, 19), (4.6, 4.6, 3)); return q
