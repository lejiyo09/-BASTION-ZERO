import sys, importlib; from kit import *
mod, names, n = importlib.import_module(sys.argv[1]), sys.argv[2].split(','), int(sys.argv[3])
sc = [getattr(mod, k)(i/n) for k in names for i in range(n)]; im = render(sc); H = [im[i*n].height for i in range(len(names))]; W = max(i.width for i in im)
out = Image.new('RGB', (W*n, sum(H)), '#6a6152'); y = 0
for r in range(len(names)):
    for c in range(n): i = im[r*n+c]; out.paste(i, (c*W, y), i)
    y += H[r]
out.save(sys.argv[4])
