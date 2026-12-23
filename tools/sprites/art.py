# 전체 굽기: python3 art.py [이름,이름…]  → img/s/*.webp + js/spritedata.js
import sys, json, os; import foes, bosses, people; from kit import *
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'); OUT = os.path.join(ROOT, 'img', 's'); META = os.path.join(ROOT, 'js', 'spritedata.js')
J = {}
for k in 'swarm brute spitter shieldbug burrower flyer bloater disruptor sapper artillery nestguard splitter bulwark healer brood'.split(): J[k] = (8, getattr(foes, k))
for k, n in dict(boss=8, queen=8, queen_wing=1, queen_sac=1, queen_cara=1, g_echo=8, g_plague=8, g_iron=8, nest=1, core=1, ov_hull=4, ov_cannon=1, ov_stump=1, ov_radar=1, am_body=8, am_coil=1, am_dead=1, nt_body=1, nt_ring=1, nt_emit=1, nt_bay=1, nt_gen=1, or_body=1, or_ring=1, or_lens=1, or_fins=1, or_eye=1, drone=4, eel=8, angler=8, jelly=8, squid=8, shade_=6).items(): J[k] = (n, getattr(bosses, k))
for k in people.STY: J['p_'+k] = (32, lambda f, k=k: people.resident((round(f*32) % 8)/8, k, round(f*32)//8)) # 외모 4 × 걸음 8
for k in people.LOOK: J['b_'+k] = (1, lambda f, k=k: people.body(k))
for k in ('tank', 'tac', 'exp', 'reso'): J['k_'+k] = (1, lambda f, k=k: people.pack(k))
J['cape'] = (6, people.cape); J['cleg'] = (8, people.cleg)
want = sys.argv[1].split(',') if len(sys.argv) > 1 and sys.argv[1] else list(J); os.makedirs(OUT, exist_ok=True)
meta = json.loads(open(META).read().split('SPRITE_META =', 1)[1].rstrip().rstrip(';')) if os.path.exists(META) else {}
for k in want:
    n, fn = J[k]; sc = [fn(i/n) for i in range(n)]; im = render(sc); w, h = im[0].size; cols = min(n, 8); A = Image.new('RGBA', (w*cols, h*((n+cols-1)//cols)))
    for i, m in enumerate(im): A.paste(m, (i % cols*w, i//cols*h))
    A.save(os.path.join(OUT, k+'.webp'), quality=88, alpha_quality=92, method=6); meta[k] = [n, sc[0].w, sc[0].h, w, h]; print(k, n, w, h, os.path.getsize(os.path.join(OUT, k+'.webp'))//1024, 'KB', flush=True)
open(META, 'w').write('// tools/sprites/art.py 가 만든 파일 — 이름: [장수, 폭, 높이, 픽셀 폭, 픽셀 높이]\nconst SPRITE_META = ' + json.dumps({k: meta[k] for k in J if k in meta}, separators=(',', ':')) + ';\n')
