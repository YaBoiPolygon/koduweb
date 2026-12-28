"""Koi for the pool: one lofted mesh with fins, four painted skins, and a tile of sunlight.

  for p in mesh cor portfolio ibfy yours light; do python3 tools/fish.py $p & done; wait

The fish is one body length long, nose at x = +0.5, y up. Everything here is computed, nothing is downloaded.
"""
import numpy as np, os, struct, sys
from PIL import Image
OUT = 'public/pool/'; PART = sys.argv[1]; os.makedirs(OUT, exist_ok=True)

# ---------------------------------------------------------------- shape
S = [0, .03, .06, .10, .16, .24, .34, .46, .58, .70, .80, .89, .96, 1.0]
TOP = [.020, .036, .053, .073, .099, .122, .134, .131, .114, .088, .065, .052, .050, .052]
BOT = [.022, .036, .049, .063, .082, .101, .112, .108, .092, .069, .050, .041, .040, .043]
WID = [.030, .048, .062, .078, .097, .110, .113, .104, .086, .062, .040, .024, .014, .008]

def curve(ys, s):
    """Smooth curve through the stations (natural-looking cubic Hermite)."""
    x, y = np.array(S), np.array(ys); m = np.gradient(y, x); i = np.clip(np.searchsorted(x, s, 'right') - 1, 0, len(x) - 2)
    h = x[i + 1] - x[i]; t = (s - x[i]) / h
    return (2*t**3-3*t**2+1)*y[i] + (t**3-2*t**2+t)*h*m[i] + (-2*t**3+3*t**2)*y[i+1] + (t**3-t**2)*h*m[i+1]
def blunt(s): return np.sqrt(np.clip(1 - (1 - np.clip(s / .035, 0, 1))**2, 0, 1))
def section(s, a):
    """a: 0 belly, .25 left, .5 back, .75 right, 1 belly."""
    t = a * 2 * np.pi; up = -np.cos(t); side = -np.sin(t); b = blunt(s)
    e = .90 + .1 * np.clip((s - .5) * 2, 0, 1)
    y = np.where(up > 0, curve(TOP, s), curve(BOT, s)) * np.sign(up) * np.abs(up)**e * b
    z = curve(WID, s) * np.sign(side) * np.abs(side)**.92 * b
    return y - .012 * np.exp(-(s / .05)**2), z       # the mouth sits a little low

V, F = [], []          # x y z  nx ny nz  u v  kind
def add(pos, nor, uv, kind, tri):
    n = sum(len(v) for v in V); V.append(np.concatenate([pos, nor, uv, np.full((len(pos), 1), kind)], 1)); F.append(np.array(tri) + n)
def grid(nu, nv, flip=False):
    t = []
    for i in range(nu - 1):
        for j in range(nv - 1):
            a, b, c, d = i*nv+j, i*nv+j+1, (i+1)*nv+j, (i+1)*nv+j+1; t += [(a, c, b), (b, c, d)] if not flip else [(a, b, c), (b, d, c)]
    return t
def normals(pos, tri):
    n = np.zeros_like(pos); t = np.array(tri); f = np.cross(pos[t[:, 1]] - pos[t[:, 0]], pos[t[:, 2]] - pos[t[:, 0]])
    for k in range(3): np.add.at(n, t[:, k], f)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)

ss = np.concatenate([[0, .0015, .005, .011, .02, .032], np.linspace(.05, 1, 44)]); aa = np.linspace(0, 1, 33)
s2, a2 = np.meshgrid(ss, aa, indexing='ij'); y, z = section(s2, a2)
# cheeks: the gill cover stands out slightly and drops behind its edge
g = np.exp(-((s2 - .175) / .045)**2) * np.where(s2 < .2, 1, np.exp(-((s2 - .2) / .012)**2)) * np.clip(np.abs(np.sin(a2 * 2 * np.pi)), 0, 1)**2; z = z * (1 + .055 * g)
pos = np.stack([.5 - s2, y, z], -1).reshape(-1, 3); tri = grid(len(ss), len(aa)); nor = normals(pos, tri)
nn = nor.reshape(len(ss), len(aa), 3); m = nn[:, 0] + nn[:, -1]; m /= np.linalg.norm(m, axis=1, keepdims=True) + 1e-9; nn[:, 0] = nn[:, -1] = m; nn[0] = [1, 0, 0]
if (nn[25, 16] @ [0, 1, 0]) < 0: nn *= -1; tri = grid(len(ss), len(aa), True)
add(pos, nn.reshape(-1, 3), np.stack([s2, a2], -1).reshape(-1, 2), 0, tri)

def eye(sign, s=.092, r=.0165):
    y, z = section(np.array(s), np.array(.5 + sign * .17)); p = np.array([.5 - s, y, z]); out = np.array([.25, .25, sign]); out = out / np.linalg.norm(out); p = p - out * r * .5
    la, lo = np.meshgrid(np.linspace(0, np.pi * .62, 7), np.linspace(0, 2 * np.pi, 13), indexing='ij'); t1 = np.cross(out, [0, 1, 0]); t1 /= np.linalg.norm(t1); t2 = np.cross(out, t1)
    n = (np.cos(la)[..., None] * out + np.sin(la)[..., None] * (np.cos(lo)[..., None] * t1 + np.sin(lo)[..., None] * t2)).reshape(-1, 3)
    add(p + n * r, n, np.stack([la / np.pi, lo], -1).reshape(-1, 2), 5, grid(7, 13))
eye(1); eye(-1)

def barbel(sign):
    p0 = np.array([.5 - .028, -.026, sign * .036]); pts = []; k = np.linspace(0, 1, 6)
    c = p0 + np.stack([-.012 * k - .02 * k**2, -.034 * k, sign * (.016 * k)], -1); th = np.linspace(0, 2 * np.pi, 6)
    n = np.stack([np.zeros(6), np.cos(th), np.sin(th)], -1); P = c[:, None] + n[None] * (.0042 * (1 - .75 * k))[:, None, None]
    add(P.reshape(-1, 3), np.tile(n, (6, 1)), np.tile([[.04, .5]], (36, 1)), 6, grid(6, 6))
barbel(1); barbel(-1)

def fin(base, tip, kind, nr=9, nq=17, sag=None):
    """Rays run from base(q) to tip(q); sag bends them on the way."""
    q = np.linspace(0, 1, nq); r = np.linspace(0, 1, nr); B, T = np.array([base(k) for k in q]), np.array([tip(k) for k in q])
    P = B[None] + (T - B)[None] * r[:, None, None]
    if sag is not None: P = P + np.array(sag)[None, None] * (r**2)[:, None, None]
    P = P.reshape(-1, 3); t = grid(nr, nq); u = np.stack(np.meshgrid(r, q, indexing='ij'), -1).reshape(-1, 2); add(P, normals(P, t), u, kind, t)
def ang(d, up): return np.array([-np.cos(np.radians(d)), np.sin(np.radians(d)) * up, 0])
def back(s, top=True): y, _ = section(np.array(s), np.array(.5 if top else 0.)); return np.array([.5 - s, float(y), 0])
smooth = lambda x: np.clip(x, 0, 1)**2 * (3 - 2 * np.clip(x, 0, 1))
def tail(q):
    k = 2 * q - 1; L = .245 * (.60 + .43 * abs(k)**1.25) * (1 - .22 * smooth((abs(k) - .86) / .14)); return np.array([-.475, .044 * k, 0]) + L * np.array([-np.cos(k * .70), np.sin(k * .70), 0])
fin(lambda q: np.array([-.468, .046 * (2 * q - 1), 0]), tail, 1, 11, 25)
fin(lambda q: back(.335 + .40 * q) - [0, .006, 0], lambda q: back(.335 + .40 * q) + ang(62 - 34 * q, 1) * (.108 * (smooth(q / .10 + .35)) * (1 - .62 * smooth(q / .75)) + .012 * smooth((q - .7) / .3)), 1, 7, 27)
fin(lambda q: back(.765 + .075 * q, False) + [0, .005, 0], lambda q: back(.765 + .075 * q, False) + ang(56 - 26 * q, -1) * .098 * (1 - .45 * q) * smooth(q / .15 + .5), 1, 7, 11)
for sg in (1, -1):
    kd = 2 if sg > 0 else 3
    def pb(q, sg=sg): return np.array([.5 - .215 - .030 * q, -.052 - .010 * q, sg * (.088 - .002 * q)])
    def pt(q, sg=sg):
        a = np.radians(24 + 52 * q); L = .185 * np.sin(np.pi * (.30 + .52 * q))**.8 * (1 - .10 * smooth((q - .8) / .2)); return pb(q) + L * np.array([-np.sin(a), -.30 * np.cos(a), sg * np.cos(a) * .95])
    fin(pb, pt, kd, 9, 19, (0, -.012, 0))
    def vb(q, sg=sg): return np.array([.5 - .475 - .022 * q, -.094, sg * (.050 - .006 * q)])
    def vt(q, sg=sg): a = np.radians(38 + 36 * q); L = .108 * np.sin(np.pi * (.34 + .46 * q)); return vb(q) + L * np.array([-np.sin(a), -.42 * np.cos(a), sg * np.cos(a) * .85])
    fin(vb, vt, 4, 6, 11)

if PART == 'mesh':
    v = np.concatenate(V); f = np.concatenate(F); body = len(F[0]) + sum(len(x) for x in F[1:5])
    q = np.zeros((len(v), 9), '<i2'); q[:, :3] = np.round(v[:, :3] * 32767 / 1.0); q[:, 3:6] = np.round(v[:, 3:6] * 32767); uv = v[:, 6:8].copy(); eyes = v[:, 8] == 5; uv[eyes, 1] = 0
    q[:, 6:8] = np.round(uv * 32767); q[:, 8] = v[:, 8]
    open(OUT + 'koi.bin', 'wb').write(struct.pack('<III', len(v), f.size, body * 3) + q.tobytes() + f.astype('<u2').tobytes()); print('koi', len(v), 'points', len(f), 'triangles', os.path.getsize(OUT + 'koi.bin'), 'bytes')
    sys.exit()

# ---------------------------------------------------------------- skins
# ---------------------------------------------------------------- sunlight through ripples, as a seamless tile
def light():
    N = 1024; rng = np.random.default_rng(5); k = np.fft.fftfreq(N) * N; kx, ky = np.meshgrid(k, k); kk = np.hypot(kx, ky); amp = np.exp(-((kk - 5.2) / 2.6)**2) * (kk > 0)
    h = np.fft.ifft2(np.fft.fft2(rng.standard_normal((N, N))) * amp).real; h /= h.std(); gx, gy = np.gradient(h, axis=1) * N, np.gradient(h, axis=0) * N; f0 = .0062; yy, xx = np.mgrid[0:N, 0:N]; acc = np.zeros((512, 512))
    for ox in (0, .5):
        for oy in (0, .5):
            px = ((xx + ox) + gx * f0 * N / 21) * .5 % 512; py = ((yy + oy) + gy * f0 * N / 21) * .5 % 512; ix, iy = px.astype(int), py.astype(int); fx, fy = px - ix, py - iy
            for dx, dy, w in ((0, 0, (1-fx)*(1-fy)), (1, 0, fx*(1-fy)), (0, 1, (1-fx)*fy), (1, 1, fx*fy)): np.add.at(acc, ((iy + dy) % 512, (ix + dx) % 512), w)
    acc /= acc.mean(); acc = (acc + np.roll(acc, 1, 0) + np.roll(acc, 1, 1) + np.roll(np.roll(acc, 1, 0), 1, 1)) / 4; print('light', acc.min(), acc.max(), np.percentile(acc, 99)); g = np.clip(acc / 5, 0, 1)**.5
    Image.fromarray((g * 255).astype('uint8')).save(OUT + 'light.webp', quality=80, method=6); print(os.path.getsize(OUT + 'light.webp'))
if PART == 'light': light(); sys.exit()

W, H = 1024, 512; u, a = np.meshgrid((np.arange(W) + .5) / W, (np.arange(H) + .5) / H); rng = np.random.default_rng(11)
def noise(seed, fu, fv, p=1.0):
    """Soft periodic noise with about fu x fv blobs."""
    r = np.random.default_rng(seed).standard_normal((H, W)); x = np.fft.fftfreq(W) * W / fu; y = np.fft.fftfreq(H) * H / fv; k = np.hypot(*np.meshgrid(x, y)); n = np.fft.ifft2(np.fft.fft2(r) * np.exp(-k**2 * 1.2)).real
    return n / n.std()
def fbm(seed, fu, fv): return noise(seed, fu, fv) + .42 * noise(seed + 1, fu * 2.3, fv * 2.3) + .2 * noise(seed + 2, fu * 5, fv * 5) + .1 * noise(seed + 3, fu * 12, fv * 12)
def st(x, lo, hi): t = np.clip((x - lo) / (hi - lo), 0, 1); return t * t * (3 - 2 * t)
backness = np.cos((a - .5) * 2 * np.pi) * .5 + .5      # 1 on the back, 0 on the belly
# overlapping scales: the one nearest the head lies on top
NU, NV = 27, 17; X, Y = (u - .185) * NU / .8, a * NV; best = np.full(u.shape, 1e9); edge = np.zeros(u.shape); R = .80
for di in range(-2, 2):
    for half in (0, 1):
        for dj in range(-1, 2):
            cx = np.floor(X) + di + half * .5; cy = np.floor(Y) + dj + half * .5; d = np.hypot((X - cx) * .92, Y - cy) / R; ok = (d < 1) & (X >= cx - .1) & (cx < best); best = np.where(ok, cx, best); edge = np.where(ok, d, edge)
sc = st(u, .19, .25) * (1 - .55 * st(u, .86, 1)); line = st(edge, .80, .97) * sc; bulge = (1 - edge**2) * sc; under = st(1 - edge, .62, .95) * sc
gillx = .196 + .020 * np.cos((np.abs(a - .5) - .22) * 9); side = np.exp(-((np.abs(a - .5) - .23) / .15)**4)
gill = np.exp(-((u - gillx) / .0032)**2) * side; gillsh = np.exp(-np.clip(u - gillx, 0, 1) / .010) * (u > gillx) * side
nost = sum(np.exp(-(((u - .046) / .0045)**2 + ((a - c) / .010)**2)) for c in (.40, .60)); mouth = np.exp(-((u - .012 - .02 * np.abs(np.minimum(a, 1 - a) - 0) * 2) / .0035)**2) * (backness < .55)
lateral = np.exp(-((np.abs(a - .5) - .245) / .004)**2) * sc * (np.abs(edge - .3) < .2)
C = lambda *x: np.array(x, float) / 255
def over(img, col, m): return img * (1 - m[..., None]) + np.asarray(col) * m[..., None]
def finish(img, name, net=.30, netc=C(60, 40, 30), glow=.13, skin=.05):
    img = img * (1 + glow * (bulge - .45 * sc))[..., None]; img = over(img, netc, line * net); img = img * (1 - .16 * under * net * 2)[..., None]
    img = over(img, netc, lateral * .28); img = img * (1 - .55 * gillsh * .6 - .5 * gill)[..., None]; img = over(img, C(38, 24, 20), np.clip(nost * .85 + mouth * .5, 0, 1))
    img = img * (1 + skin * .5 * fbm(90, 40, 30))[..., None]; Image.fromarray((np.clip(img, 0, 1) * 255).astype('uint8')).save(f'{OUT}koi-{name}.webp', quality=84, method=6); print(name, os.path.getsize(f'{OUT}koi-{name}.webp'))
full = lambda c: np.ones((H, W, 3)) * c
# COR: gold with cacao brown saddles
if PART == 'cor':
    n = fbm(21, 3.2, 2.2); img = over(full(C(236, 172, 58)), C(250, 226, 164), st(1 - backness, .45, .95)); img = over(img, C(203, 122, 28), st(backness, .75, 1) * .55); img = over(img, C(82, 40, 22), st(n + 1.5 * (backness - .72) + .25 * np.sin(u * 19) - 2.2 * st(.20 - u, 0, .06) + 1.1 * np.exp(-((u - .40) / .07)**2), .22, .36) * st(backness, .22, .42)); finish(img, 'cor', .42, C(74, 34, 14), .20)
# Snowboard portfolio: Asagi, an indigo net over pale blue, snow white head, orange cheeks and belly line
if PART == 'portfolio':
    n = fbm(35, 5, 3); blue = over(full(C(120, 158, 190)), C(70, 110, 152), st(backness + .10 * n, .62, .98)); wht = C(238, 240, 238); m = st(backness + .07 * n, .36, .50) * st(u + .012 * n, .17, .22); img = over(full(wht), blue.reshape(H, W, 3), m)
    img = over(img, C(224, 86, 28), st(np.exp(-((backness - .27) / .13)**2) + .16 * n - .1 * st(u, .8, 1), .55, .75) * st(u, .06, .12)); line0 = line.copy(); img = over(img, C(30, 52, 86), under * m * .55); finish(img, 'portfolio', .62, C(214, 230, 240), .12)
# IBfy: Hi Utsuri, black lacquer broken by orange
if PART == 'ibfy':
    n = fbm(47, 3.6, 2.4); img = over(full(C(238, 96, 20)), C(252, 158, 70), st(1 - backness, .5, 1)); img = over(img, C(20, 19, 22), st(n + .35 * np.sin(u * 23 + 1.2) + .25 * (backness - .5) - 1.6 * st(.15 - u, 0, .05), -.10, .02)); finish(img, 'ibfy', .30, C(10, 8, 10), .20)
# Yours: platinum, not painted yet
if PART == 'yours':
    n = fbm(63, 6, 4); img = over(full(C(238, 238, 232)), C(255, 253, 248), st(backness + .1 * n, .3, .9)); img = over(img, C(246, 214, 200), st(.3 - u, .05, .3) * .22); finish(img, 'yours', .26, C(150, 158, 160), .09)

