# 지휘관 합본 견본
import sys; from people import *
ids = list(LOOK); ims = render([body(i) for i in ids]+[pack(p) for p in ('tank', 'tac', 'exp', 'reso')]+[cape(i/6) for i in range(6)]+[cleg(i/8) for i in range(8)]); n = len(ids); W = 260
out = Image.new('RGB', (W*6, W*2), '#6a6152')
def put(im, sc, cx, cy, u): im = im.resize((int(u*3.4), int(u*3.4)), Image.LANCZOS); out.paste(im, (cx-im.width//2, cy-im.height//2), im)
for i in range(n): x, y = i%6*W+W//2+30, i//6*W+W//2; put(ims[n+10+(i%8)], 3, x, y, 48); put(ims[n+4+i%6], 3, x, y, 72); put(ims[n+i%4], 3, x, y, 72); put(ims[i], 3.4, x, y, 56)
out.save(sys.argv[1])
