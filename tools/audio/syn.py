# 소리 합성 도구 (numpy) — sfx.py · music.py 에서 쓴다
import numpy as np, subprocess, os
SR = 44100; TAU = 2*np.pi; rng = np.random.default_rng(7)
def T(d): return np.arange(int(round(d*SR)))/SR
def noise(d): return rng.uniform(-1, 1, int(round(d*SR)))
def exp(d, tau): return np.exp(-T(d)/tau)
def filt(x, lo=0, hi=None, order=2): # 주파수 영역 필터 (부드러운 경사)
    n = len(x); m = 1 << int(np.ceil(np.log2(n+2048))); X = np.fft.rfft(x, m); f = np.fft.rfftfreq(m, 1/SR)+1e-6; g = np.ones_like(f)
    if lo: g /= np.sqrt(1+(lo/f)**(2*order))
    if hi: g /= np.sqrt(1+(f/hi)**(2*order))
    return np.fft.irfft(X*g, m)[:n]
def peak(x, fs, q=8, dry=0): # 울림(공명) 여러 개
    n = len(x); m = 1 << int(np.ceil(np.log2(n+4096))); X = np.fft.rfft(x, m); f = np.fft.rfftfreq(m, 1/SR)+1e-6; g = np.full_like(f, dry)
    for c, a in fs: g += a/np.sqrt(1+(q*(f/c-c/f))**2)
    return np.fft.irfft(X*g, m)[:n]
def sweep(f0, f1, d, tau=None): # 위상 연속 주파수 변화
    t = T(d); f = f1+(f0-f1)*np.exp(-t/tau) if tau else f0*(f1/f0)**(t/d); return np.sin(TAU*np.cumsum(f)/SR)
def env(n, a, r, s=1.0, d=0.0): # 길이 n 샘플, 어택 a · 릴리즈 r 초
    e = np.ones(n)*s; A = min(n, max(1, int(a*SR))); D = int(d*SR); e[:A] = np.linspace(0, 1, A)**1.2
    if D: k = min(n-A, D*4); e[A:A+k] = s+(1-s)*np.exp(-np.arange(k)/D)
    R = min(n, max(1, int(r*SR))); e[n-R:] *= np.cos(np.linspace(0, np.pi/2, R))**2; return e
def mix(*parts): # (신호, 시작 초, 크기)
    n = max(int(p[1]*SR)+len(p[0]) for p in parts); o = np.zeros(n)
    for x, t, g in parts: i = int(t*SR); o[i:i+len(x)] += x*g
    return o
def norm(x, p=.9): return x*(p/max(1e-9, np.abs(x).max()))
def sat(x, k=2): return np.tanh(x*k)/np.tanh(k)
def fade(x, a=.001, r=.02): n = len(x); A = max(1, int(a*SR)); R = max(1, min(n//3, int(r*SR))); x = x.copy(); x[:A] *= np.linspace(0, 1, A); x[-R:] *= np.linspace(1, 0, R); return x
_ir = {}
def ir(sec, dark=5000, seed=1):
    k = (sec, dark, seed)
    if k not in _ir: r = np.random.default_rng(seed); n = int(sec*1.6*SR); x = r.normal(size=n)*np.exp(-np.arange(n)/SR*6.9/sec); x[:int(.012*SR)] *= .2; x = filt(x, 180, dark, 1); _ir[k] = x/np.sqrt((x**2).sum())
    return _ir[k]
def conv(x, h): m = 1 << int(np.ceil(np.log2(len(x)+len(h)))); return np.fft.irfft(np.fft.rfft(x, m)*np.fft.rfft(h, m), m)[:len(x)+len(h)-1]
def verb(x, sec=.5, wet=.25, dark=5000, seed=1): y = conv(x, ir(sec, dark, seed)); y[:len(x)] = y[:len(x)]*wet+x; y[len(x):] *= wet; return y
def save(x, path, br='112k', sr=None): # x: (n,) 또는 (n,2)
    ch = 1 if x.ndim == 1 else 2; os.makedirs(os.path.dirname(path), exist_ok=True); d = (np.clip(x, -1, 1)*32767).astype('<i2').tobytes()
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 's16le', '-ar', str(SR), '-ac', str(ch), '-i', '-', *(['-ar', str(sr)] if sr else []), '-c:a', 'libmp3lame', '-b:a', br, path], input=d, check=True)
