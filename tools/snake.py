"""Skin and head of the snake.  .pymeshlab/bin/python3 tools/snake.py
Scale outline, tilt and lift are Infinigen's (princeton-vl/infinigen, materials/creature/snake_scale.py, BSD-3). The head is thinned and checked with MeshLab."""
import numpy as np, os, struct, pymeshlab
from PIL import Image, ImageFilter
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); OUT = R + '/public/snake/'
# ---- skin: 4 scales across, 4 rows of two; rows overlap like roof tiles. x across, y towards the tail.
N, SS = 512, 2; M = N * SS; y, x = np.mgrid[0:M, 0:M] / M * 4.0
half = lambda t: np.interp(t, [0, .1068, .3948, .7, 1], [.2542, .3438, .3695, .235, 0]); LEN, TILT = 1.62, .1745
h = np.full((M, M), -1.0); edge = np.zeros((M, M))
for r in range(-3, 10):
    for c in range(-1, 6):
        cx, cy = c + (.5 if r % 2 else 0), r * .5; px = lambda v: int(np.clip(v / 4 * M, 0, M)); W_ = np.s_[px(cy):px(cy + LEN), px(cx - .62):px(cx + .62)]
        if h[W_].size == 0: continue
        t = (y[W_] - cy) / LEN; X = np.abs(x[W_] - cx); w = half(np.clip(t, 0, 1)) * LEN * .96; ok = (t > 0) & (t < 1) & (X < w); q = X / np.maximum(w, 1e-4)
        z = t * LEN * np.sin(TILT) * 1.5 + .2 * np.sqrt(np.clip(1 - q ** 2.4, 0, 1)) * (1 - .35 * t) + .1 * np.exp(-(X / .045) ** 2) * np.clip(1 - t, 0, 1) # dome and keel
        up = ok & (z > h[W_]); h[W_][up] = z[up]; edge[W_][up] = np.minimum((w - X)[up] * 1.6, (1 - t)[up] * 1.4)
gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * M / 8; gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * M / 8; k = .62; n = np.dstack([-gx * k, -gy * k, np.ones_like(h)]); n /= np.linalg.norm(n, axis=2, keepdims=True)
ao = np.clip(.3 + edge * 4.5, 0, 1) * np.clip(.55 + h, .4, 1)
img = np.dstack([n[..., 0] * .5 + .5, n[..., 1] * .5 + .5, ao]).reshape(N, SS, N, SS, 3).mean((1, 3)); Image.fromarray((img * 255).astype('uint8')).save(OUT + 'skin.webp', quality=88)
# ---- head: x across, y forward, z up; the neck joins at y = 0
U, V = 150, 110; T = np.linspace(0, 1, U); A = np.linspace(0, 2 * np.pi, V, endpoint=False)
wid = lambda t: np.interp(t, [0, .015, .05, .13, .27, .4, .52, .66, .8, .92, 1], [0, .07, .135, .2, .245, .285, .37, .44, .425, .345, .31]); top = lambda t: np.interp(t, [0, .015, .06, .16, .3, .42, .6, .8, 1], [0, .05, .1, .15, .225, .265, .28, .275, .26])
sm = lambda f: np.convolve(np.pad(f(T), 6, mode='edge'), np.hanning(13)[1:-1] / np.hanning(13).sum(), 'same')[6:-6]
W, H = wid(T) * .4 + sm(wid) * .6, top(T) * .4 + sm(top) * .6; W[0] = H[0] = 0; LENGTH = 1.42
t, a = np.meshgrid(T, A, indexing='ij'); ca, sa = np.cos(a), np.sin(a); pw = lambda v, p: np.sign(v) * np.abs(v) ** p
X = W[:, None] * pw(ca, .86); Z = np.where(sa > 0, H[:, None] * pw(sa, .8), H[:, None] * .75 * sa); Y = LENGTH * (1 - t)
ax = np.abs(X); up = np.clip(sa, 0, 1)
brow = np.exp(-(((t - .36) / .13) ** 2)) * np.exp(-(((ax - .2) / .05) ** 2)); Z += .075 * brow * (up > .05); Z -= .035 * np.exp(-((ax / .075) ** 2)) * np.exp(-(((t - .4) / .22) ** 2)) * up
Z -= .05 * np.exp(-(((t - .1) / .03) ** 2)) * np.exp(-(((ax - .1) / .028) ** 2)) * up # nostrils
def seg(p, q): p, q = np.array(p), np.array(q); d = q - p; k = np.clip(((ax - p[0]) * d[0] + (t - p[1]) * d[1]) / (d @ d), 0, 1); return np.hypot(ax - p[0] - d[0] * k, (t - p[1] - d[1] * k) * 1.3)
lines = [((0, .2), (.09, .17)), ((.09, .17), (.25, .2)), ((.09, .17), (.1, .3)), ((.1, .3), (.13, .5)), ((.0, .54), (.13, .5)), ((.13, .5), (.3, .53)), ((.13, .5), (.17, .72)), ((0, .54), (0, .78)), ((.17, .72), (0, .8)), ((.17, .72), (.46, .74)), ((.17, .72), (.2, .92)), ((0, .8), (0, 1)), ((.3, .53), (.46, .6)), ((0, .06), (0, .2)), ((.1, .3), (.17, .3))]
g = np.min([seg(p, q) for p, q in lines], 0); cut = np.exp(-(g / .011) ** 2) * (up > .12); Z -= .022 * cut; Z += .012 * (1 - np.exp(-(g / .045) ** 2)) * up
P = np.dstack([X, Y, Z]).reshape(-1, 3); shade = (1 - .72 * cut * (up > .12)).ravel() * np.clip(.42 + .58 * (Z.ravel() / .2 + .4), .3, 1)
F = [(i * V + j, i * V + (j + 1) % V, (i + 1) * V + (j + 1) % V) for i in range(U - 1) for j in range(V)] + [(i * V + j, (i + 1) * V + (j + 1) % V, (i + 1) * V + j) for i in range(U - 1) for j in range(V)]
ms = pymeshlab.MeshSet(); ms.add_mesh(pymeshlab.Mesh(P, np.array(F))); ms.meshing_merge_close_vertices(); ms.meshing_remove_duplicate_faces(); ms.meshing_remove_null_faces(); ms.meshing_re_orient_faces_coherently()
ms.meshing_decimation_quadric_edge_collapse(targetfacenum=15000, preserveboundary=True, preservenormal=True); ms.meshing_remove_unreferenced_vertices(); ms.compute_normal_per_vertex()
m = ms.current_mesh(); v, f, nn = m.vertex_matrix(), m.face_matrix(), m.vertex_normal_matrix(); nn /= np.linalg.norm(nn, axis=1, keepdims=True) + 1e-9
if (nn[:, 2] * v[:, 2]).sum() < 0: nn = -nn
tm = ms.get_topological_measures(); print('MeshLab head', {k: tm[k] for k in ('vertices_number', 'faces_number', 'non_two_manifold_edges', 'number_holes', 'connected_components_number')})
sh = np.array([shade[np.argmin(((P - q) ** 2).sum(1))] for q in v]); kind = np.zeros(len(v))
for s in (-1, 1): # eyes
    b = len(v); g_ = [(i, j) for i in range(13) for j in range(17)]; S_ = np.array([[np.sin(i / 12 * np.pi) * np.cos(j / 16 * 2 * np.pi), np.sin(i / 12 * np.pi) * np.sin(j / 16 * 2 * np.pi), np.cos(i / 12 * np.pi)] for i, j in g_])
    v = np.vstack([v, S_ * [.06, .085, .062] + [s * .238, LENGTH * (1 - .345), .172]]); nn = np.vstack([nn, S_]); sh = np.append(sh, np.ones(len(S_))); kind = np.append(kind, np.ones(len(S_))); f = np.vstack([f, [[b + i * 17 + j + o for o in tri] for i in range(12) for j in range(16) for tri in ((0, 1, 17), (1, 18, 17))]])
with open(OUT + 'head.bin', 'wb') as o:
    o.write(struct.pack('<2I', len(v), f.size))
    for p, n_, s, k in zip(v, nn, sh, kind): o.write(struct.pack('<4h4b', *[int(round(c * 16000)) for c in p], int(s * 32000), *[int(round(c * 127)) for c in n_], int(k * 127)))
    o.write(f.astype('<u2').tobytes())
# ---- brushed steel for the plates the text sits on
rng = np.random.default_rng(3); b = rng.normal(0, 1, (256, 512)); fb = np.fft.rfft(b, axis=1); fb *= np.exp(-(np.arange(fb.shape[1]) / 5.0) ** 1.2); b = np.fft.irfft(fb, 512, axis=1); b = b / b.std(); Image.fromarray(np.clip(214 + b * 5, 0, 255).astype('uint8')).save(OUT + 'steel.webp', quality=70)
# ---- reflections: the studio light sharp and rough from Filament's cmgen, one blend between
E = [Image.open(f'{R}/art/out/e{i}/studio/skybox.png').convert('RGB').resize((256, 256)) for i in (0, 2)]; E.insert(1, Image.blend(E[0].filter(ImageFilter.GaussianBlur(9)), E[1], .3)); at = Image.new('RGB', (768, 256)); [at.paste(e, (i * 256, 0)) for i, e in enumerate(E)]; at.save(OUT + 'light.webp', quality=88)
for q in sorted(os.listdir(OUT)): print(q, os.path.getsize(OUT + q) // 1024, 'KB')
