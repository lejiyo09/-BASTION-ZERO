# 장면 만들기 도구 — art.py 에서 쓴다. 좌표: +x 앞, +y 화면 아래(오른쪽), +z 위(보는 쪽)
import math, subprocess, struct, os
import numpy as np
from PIL import Image, ImageFilter
TAU = math.tau; sin, cos = math.sin, math.cos
PLAIN, MOT, RID, SCALE, METAL, CRACK, CLOTH, STRIPE, SPOT = range(9)
def hexc(h):
    if not isinstance(h, str): return h
    n = int(h.lstrip('#'), 16); return tuple((((n >> s) & 255) / 255) ** 2.2 for s in (16, 8, 0))
class Scene:
    def __init__(s, w, h=None, scale=2.5): s.w, s.h, s.scale, s.ms, s.ps, s.mi = w, h or w, scale, [], [], {}
    def mat(s, name, a, b=None, rough=.55, metal=0, emis=0, bump=.12, scale=.35, pat=MOT):
        s.mi[name] = len(s.ms); s.ms.append((*hexc(a), *hexc(b or a), rough, metal, emis, bump, scale, pat)); return name
    def _p(s, t, m, c, R=(1,0,0,0,1,0,0,0,1), r=(1,1,1), b=(0,0,0), r1=0, r2=0, k=0, op=0, cut=()):
        s.ps.append(' '.join(f'{float(q):.4f}' if not isinstance(q, int) else str(q) for q in (t, op, s.mi[m], float(k), *map(float, c), *map(float, R), *map(float, r), *map(float, b), float(r1), float(r2), len(cut))) + ''.join(' %.4f %.4f %.4f %.4f' % tuple(q) for q in cut))
    @staticmethod
    def rot(yaw=0, pitch=0, roll=0): # 행 = 물체 축 (yaw: 화면 회전, pitch: 앞이 들림, roll)
        cy, sy, cp, sp, cr, sr = cos(yaw), sin(yaw), cos(pitch), sin(pitch), cos(roll), sin(roll)
        X = (cy*cp, sy*cp, sp); Y0 = (-sy, cy, 0); Z0 = (-cy*sp, -sy*sp, cp)
        Y = tuple(Y0[i]*cr + Z0[i]*sr for i in range(3)); Z = tuple(Z0[i]*cr - Y0[i]*sr for i in range(3)); return (*X, *Y, *Z)
    def ell(s, m, c, r, yaw=0, pitch=0, roll=0, **k): s._p(0, m, c, s.rot(yaw, pitch, roll), r if isinstance(r, (tuple, list)) else (r, r, r), **k)
    def cap(s, m, a, b, r1, r2=None, **k): s._p(1, m, a, b=b, r1=r1, r2=r1 if r2 is None else r2, **k)
    def box(s, m, c, r, yaw=0, pitch=0, roll=0, rd=.5, **k): s._p(2, m, c, s.rot(yaw, pitch, roll), r, r1=min(rd, *r), **k)
    def tor(s, m, c, R, r, yaw=0, pitch=0, roll=0, **k): s._p(3, m, c, s.rot(yaw, pitch, roll), (R, r, 1), **k)
    def cyl(s, m, c, R, h, yaw=0, pitch=0, roll=0, rd=.4, **k): s._p(4, m, c, s.rot(yaw, pitch, roll), (R, h, 1), r1=min(rd, R, h), **k)
    def tri(s, m, a, b, c, th=.3, **k): s._p(5, m, a, r=c, b=b, r1=th, **k)
    def path(s, m, pts, r1, r2, **k): # 굵기가 줄어드는 곡선
        n = len(pts) - 1
        for i in range(n): s.cap(m, pts[i], pts[i+1], r1 + (r2-r1)*i/n, r1 + (r2-r1)*(i+1)/n, **k)
    def curve(s, m, a, b, c, r1, r2, n=6, **k): # 2차 곡선
        s.path(m, [tuple((1-t)**2*a[i] + 2*t*(1-t)*b[i] + t*t*c[i] for i in range(3)) for t in [j/n for j in range(n+1)]], r1, r2, **k)
    def leg(s, m, joint, hip, foot, up, r=(2, 1.5, .7), claw=None, out=.45): # 곤충 다리: 엉덩이 → 무릎(위로 솟음) → 발
        L = math.hypot(foot[0]-hip[0], foot[1]-hip[1]); kx = hip[0] + (foot[0]-hip[0])*out + (1 if foot[0] > hip[0]*.6 else -1)*L*.17; ky = hip[1] + (foot[1]-hip[1])*out; kn = (kx, ky, hip[2]+up)
        an = tuple(kn[i] + (foot[i]-kn[i])*.72 for i in range(3)); an = (an[0], an[1], an[2]+.6)
        s.cap(m, hip, kn, r[0], r[1]*1.12); s.cap(m, kn, an, r[1], r[2]*1.1); s.ell(joint, kn, r[1]*1.3); s.cap(claw or m, an, foot, r[2]*1.05, .25)
    def text(s): return f'SCENE {s.w} {s.h} {s.scale} {len(s.ms)} {len(s.ps)}\n' + '\n'.join(' '.join(str(q) for q in m) for m in s.ms) + '\n' + '\n'.join(s.ps) + '\n'
def blur(a, s):
    r = int(s*3)+1; x = np.arange(-r, r+1); k = np.exp(-x*x/(2*s*s)); k = (k/k.sum()).astype(np.float32)
    for ax in (0, 1):
        p = [(0, 0)]*3; p[ax] = (r, r); b = np.pad(a, p); a = sum(k[i]*(b[i:i+a.shape[0]] if ax == 0 else b[:, i:i+a.shape[1]]) for i in range(2*r+1))
    return a
BAKE = os.environ.get('BAKE', os.path.join(os.path.dirname(__file__), 'bake'))
def render(scenes, outline=.55, shadow=.42, sat=1.12):
    raw = subprocess.run([BAKE], input=(''.join(q.text() for q in scenes) + 'END\n').encode(), stdout=subprocess.PIPE, check=True).stdout; o = 0; res = []
    for q in scenes:
        W, H = struct.unpack_from('ii', raw, o); o += 8; a = np.frombuffer(raw, np.float32, W*H*7, o).reshape(H, W, 7).copy(); o += W*H*28
        g = a[..., :3].mean(2, keepdims=True); rgb = np.clip(g + (a[..., :3]-g)*sat, 0, 1); al = a[..., 3]
        # 가장자리 색 번짐 방지 + 어두운 외곽선 + 둘레 그림자
        im = Image.fromarray((al*255).astype('uint8')); r = max(3, int(q.scale*1.1) | 1); fat = np.asarray(im.filter(ImageFilter.MaxFilter(r)).filter(ImageFilter.GaussianBlur(q.scale*.22)), np.float32)/255
        sh = np.asarray(im.filter(ImageFilter.GaussianBlur(q.scale*1.7)), np.float32)/255
        under = np.maximum(np.clip(fat*.9, 0, 1)*outline*1.5, np.clip(sh*1.1, 0, 1)*shadow); under = np.clip(under, 0, .92)
        oa = al + under*(1-al); col = rgb*al[..., None]/np.maximum(oa, 1e-4)[..., None]; dk = np.array([.035, .028, .03]); col = col + dk*((oa-al)/np.maximum(oa, 1e-4))[..., None]
        if a[..., 4:].max() > .02: # 발광 번짐
            gl = np.zeros_like(rgb)
            for sg, k in ((1.1, .7), (2.8, .75)): gl += blur(a[..., 4:], q.scale*sg)*k
            ga = np.clip(gl.max(2), 0, 1)**.75; gc = np.clip(gl/np.maximum(gl.max(2, keepdims=True), 1e-4), 0, 1)**(1/2.2); col = 1-(1-col)*(1-gc*(ga*al*.45)[..., None]); na = oa + ga*.62*(1-al)*(1-oa*.4); na = np.clip(na, 0, 1); w = ((na-oa*(1-ga*.5))/np.maximum(na, 1e-4)*(1-al)).clip(0, 1)[..., None]; col = col*(1-w)+gc*w; oa = na
        res.append(Image.fromarray((np.clip(np.dstack([col, oa]), 0, 1)*255).astype('uint8'), 'RGBA'))
    return res
