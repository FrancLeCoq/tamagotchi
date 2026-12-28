#!/usr/bin/env python3
"""Calcule le paysage martien (assets/backgrounds/mars.png) : un vrai relief vu en perspective, peint en aplats doux.

  python3 tools/mars.py            image finale
  python3 tools/mars.py essai.png  essai rapide, plus petit

Même cadrage que paysage.png (933 x 1400, ciel transparent) : js/world.js l'éclaire selon l'heure.
"""
import os, sys
import numpy as np
from scipy import ndimage as nd
from PIL import Image, ImageDraw, ImageFilter
from multiprocessing import Pool
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from relief import ROOT, save_png, blur

W, H, HZ, F, CAM = 933, 1400, 742, 900., 3.
R = np.random.default_rng(11)
G = R.random((256, 256))


def noise(x, y):
    i, j = np.floor(x).astype(int), np.floor(y).astype(int); u, v = x - i, y - j
    u, v = u * u * (3 - 2 * u), v * v * (3 - 2 * v); q = lambda a, b: G[(j + b) & 255, (i + a) & 255]
    a = q(0, 0) + (q(1, 0) - q(0, 0)) * u; b = q(0, 1) + (q(1, 1) - q(0, 1)) * u
    return a + (b - a) * v


def fbm(x, y, n=4):
    s, k, t = 0., 1., 0.
    for i in range(n):
        s = s + k * noise(x + i * 17.3, y + i * 9.1); t += k; k *= .5; x, y = x * 2.03, y * 2.03
    return s / t


def ss(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)


# buttes : x, distance, rayon, hauteur
MESAS = [(-150, 330, 62, 58), (-62, 420, 40, 46), (30, 640, 70, 62), (160, 380, 58, 62), (215, 470, 90, 48), (-330, 640, 110, 88), (330, 700, 90, 82), (96, 520, 26, 60)]
# cratères : x, distance, rayon, profondeur
PITS = [(8.6, 27, 5.2, .75), (-13, 44, 6.5, .8), (-7.4, 15.5, 1.9, .34), (24, 62, 9, 1.1), (4.6, 9.2, 1.0, .18), (-3.2, 78, 11, 1.2)]
ROCKS = []
for _ in range(150):
    d = 4.6 * np.exp(R.random() ** 1.15 * 3.1); x = (R.random() * 2 - 1) * d * .62; r = (.05 + .3 * R.random() ** 3) * (1 + d * .03)
    if abs(x) < 1.6 + .06 * d and d < 30: x += np.sign(x or 1) * (1.6 + .06 * d)
    ROCKS.append((x, d, r, r * R.uniform(.55, 1.15), R.uniform(0, 6)))
ROCKS += [(-2.15, 5.1, .46, .52, 1), (-1.62, 4.75, .2, .2, 2), (2.35, 5.3, .5, .44, 3), (2.0, 4.7, .19, .22, 4), (-3.9, 9.4, .62, .8, 5), (4.6, 10.6, .74, .7, 1.5), (5.7, 12.4, .5, .9, 2.4), (-6.6, 14, .7, .74, .4)]


def height(x, d, fine=True):
    flat = ss(2.5, 7, np.abs(x)) * .75 + .25  # dégagé au milieu : la fusée s'y pose
    h = (fbm(x * .05 + 3, d * .035, 3) - .5) * 2.1 * flat * ss(3, 26, d) + (fbm(x * .3, d * .2 + 9, 3) - .5) * .34
    u = d * .16 + 1.7 * fbm(x * .035, d * .02 + 5, 2); w = u - np.floor(u)  # dunes : pente douce face au vent, abrupte derrière
    h += np.where(w < .74, w / .74, (1 - w) / .26) ** 1.2 * .85 * ss(24, 62, d) * ss(.36, .6, fbm(x * .02 + 8, d * .012, 2))
    for a, b, r, p in PITS:
        q = np.sqrt((x - a) ** 2 + (d - b) ** 2) / r
        h += np.where(q < 1, p * (q ** 3 * 1.35 - 1), p * .35 * np.exp(-(q - 1) * 3.6)) * (q < 3)
    far = d > 120
    for a, b, r, t in MESAS:
        q = np.sqrt((x - a) ** 2 + ((d - b) * .8) ** 2) / r + .5 * (fbm(x * .045 + a, d * .045, 3) - .5)
        m = ss(1.32, .98, q) * .34 + ss(1.0, .9, q) * .3 + ss(.82, .72, q) * .36
        h = np.where(far, np.maximum(h, m * t * (.94 + .12 * noise(x * .06, d * .06))), h)
    h = h + ss(420, 900, d) * 26 * fbm(x * .006, d * .004 + 2, 3)
    if fine:
        for a, b, r, t, s in ROCKS:
            z = (np.abs(x - a) < r * 1.7) & (np.abs(d - b) < r * 2)
            if z.any():
                X, D = x[z] - a, d[z] - b; c = np.full(X.shape, t * 1.)  # un bloc taillé en facettes
                for i in range(7):
                    an = s + i * .9 + .35 * np.sin(s * 3 + i * 2.2); k = .62 + .3 * np.sin(s * 5 + i * 1.7)
                    c = np.minimum(c, t * (1 + k - (X * np.cos(an) + D * np.sin(an)) / r * (1 + k)))
                c = np.minimum(c, t * (.9 + .22 * (X * np.cos(s) + D * np.sin(s)) / r))
                g = (fbm(np.array([a * .05 + 3.]), np.array([b * .035]), 3)[0] - .5) * 2.1 * .4 * ss(3, 26, b)
                h[z] = np.maximum(h[z], np.where(c > 0, c + g - .04, -9))
    return h


def strip(job):
    """Une bande verticale de l'image : couleur, et où est le sol."""
    scale, c0, c1 = job; W1, hh = int(W * scale), int(H * scale); f, hz = F * scale, HZ * scale
    cols = (np.arange(c0, c1) + .5 - W1 / 2) / f; w = c1 - c0
    D = np.concatenate([np.geomspace(3.2, 120, 2600), np.geomspace(120.2, 1150, 900)])
    top = np.empty((len(D), w), np.float32)
    for i, d in enumerate(D):
        top[i] = hz - f * (height(cols * d, np.full(w, d)) - CAM) / d
    rise = np.minimum.accumulate(top, 0)
    img = np.zeros((hh, w, 3)); alpha = np.zeros((hh, w)); rows = np.arange(hh)
    dist = np.zeros((hh, w))
    for c in range(w):
        i = np.searchsorted(-rise[:, c], -(rows + .5), side='left'); ok = i < len(D); j = np.clip(i, 1, len(D) - 1)
        a, b = rise[j - 1, c], rise[j, c]; t = np.clip((a - rows - .5) / np.maximum(a - b, 1e-6), 0, 1)
        dist[:, c] = np.where(ok, D[j - 1] + (D[j] - D[j - 1]) * t, 0); alpha[:, c] = ok
    m = alpha > 0; d = dist[m]; x = (np.broadcast_to(cols, (hh, w))[m]) * d
    e = np.maximum(.012, d * .0016); h = height(x, d)
    nx = (height(x - e, d) - height(x + e, d)) / (2 * e); nz = (height(x, d - e) - height(x, d + e)) / (2 * e)
    n = np.sqrt(nx ** 2 + nz ** 2 + 1); L = np.array([-.62, .56, -.55]); L /= np.linalg.norm(L)
    lam = np.clip((nx * L[0] + L[1] + nz * L[2]) / n, 0, 1); shade = np.ones_like(lam)
    for k in range(1, 23):  # ombre portée du relief
        s = e * 1.5 * 1.3 ** k; y = height(x + L[0] * s, d + L[2] * s) - h - L[1] * s
        shade = np.minimum(shade, 1 - np.clip(y / (s * .07 + .012), 0, 1))
    lit = lam * (.25 + .75 * shade); v = ss(.05, .3, lit) * .36 + ss(.34, .6, lit) * .38 + ss(.62, .92, lit) * .26  # aplats doux
    big = fbm(x * .12 + 4, d * .07, 3); far = ss(120, 200, d)
    band = ss(-.2, .5, np.sin(h * .8 + 3 * fbm(x * .008, d * .008, 2))) * .6 + ss(.3, .6, np.sin(h * 2.1 + 2 * fbm(x * .01, d * .01, 2))) * .4; ripple = np.sin(d * 9 / (1 + d * .05) + 5 * noise(x * .5, d * .4) + x * .9)
    v = v + (big - .5) * .28 + .035 * ripple * ss(30, 7, d) * (nx ** 2 + nz ** 2 < .06) + far * (band - .5) * .17 * ss(1, 5, h)
    v += (fbm(x * 2.2, d * 1.5, 2) - .5) * .1 * ss(60, 10, d)
    ramp = np.array([[58, 24, 50], [116, 44, 54], [178, 74, 52], [218, 112, 62], [243, 158, 92], [255, 206, 142]], float); q = np.clip(v, 0, 1) * 4.99
    i = np.minimum(q.astype(int), 4); t = (q - i)[:, None]; col = ramp[i] + (ramp[i + 1] - ramp[i]) * t
    rock = np.zeros_like(d)
    for a, b, r, _, _ in ROCKS: rock = np.maximum(rock, ((x - a) ** 2 + (d - b) ** 2 < (r * 1.25) ** 2) * (nx ** 2 + nz ** 2 > .1))
    col = col * (1 - rock[:, None] * np.array([.22, .44, .42]))
    haze = ss(40, 900, d)[:, None] * .5; col = col * (1 - haze) + np.array([236, 172, 150]) * haze
    near = ss(5.6, 3.4, d)[:, None]; col = col * (1 - .5 * near) + np.array([70, 26, 50]) * .5 * near
    img[m] = col
    return img, alpha


def render(scale):
    w = int(W * scale); n = 16; cut = [w * i // n for i in range(n + 1)]
    with Pool(os.cpu_count()) as p: part = p.map(strip, [(scale, a, b) for a, b in zip(cut, cut[1:])], 1)
    img, alpha = (np.concatenate([q[i] for q in part], 1) for i in (0, 1)); m = alpha > 0
    fill = nd.distance_transform_edt(~m, return_distances=False, return_indices=True); img = img[fill[0], fill[1]]
    a8 = np.dstack([np.clip(img, 0, 255), alpha * 255]).astype(np.uint8)
    pre = Image.fromarray(a8, 'RGBA').resize((W, H), Image.LANCZOS)
    return np.asarray(life(pre))


# ── La vie sur Mars : une serre sous dôme et des cristaux. Tout ce qui est turquoise luit la nuit (js/world.js) ──
def life(im):
    k = 4; o = Image.new('RGBA', (W * k, H * k)); g = ImageDraw.Draw(o)
    P = lambda pts: [(x * k, y * k) for x, y in pts]
    def ell(x, y, a, b, **q): g.ellipse([(x - a) * k, (y - b) * k, (x + a) * k, (y + b) * k], **q)
    def shadow(x, y, a, b):
        s = Image.new('RGBA', o.size); ImageDraw.Draw(s).ellipse([(x - a) * k, (y - b) * k, (x + a) * k, (y + b) * k], fill=(70, 20, 44, 150)); return s.filter(ImageFilter.GaussianBlur(3 * k))
    def dome(x, y, r):
        nonlocal o, g
        o.alpha_composite(shadow(x + r * .5, y + 1, r * 1.35, r * .2)); g = ImageDraw.Draw(o)
        g.pieslice([(x - r) * k, (y - r) * k, (x + r) * k, (y + r) * k], 180, 360, fill=(74, 178, 160, 255))
        ell(x, y, r, r * .17, fill=(58, 140, 122, 255))
        for i, (dx, s) in enumerate([(-.55, .34), (-.2, .55), (.18, .42), (.52, .5), (0, .3)]):  # plantes de la serre
            c = [(44, 138, 74), (66, 166, 84), (38, 120, 78)][i % 3] + (255,); ell(x + dx * r, y - s * r * .55, r * .2, s * r * .55, fill=c)
        for j in range(3):  # armature
            a = r * (.32 + .34 * j); g.arc([(x - a) * k, (y - r) * k, (x + a) * k, (y + r) * k], 180, 360, fill=(226, 250, 240, 255), width=int(k * max(.8, r * .028)))
        g.arc([(x - r * .87) * k, (y - r * .62) * k, (x + r * .87) * k, (y - r * .36) * k], 0, 180, fill=(210, 244, 234, 255), width=int(k * max(.7, r * .024)))
        g.polygon(P([(x - r * .62, y - r * .5), (x - r * .4, y - r * .78), (x - r * .28, y - r * .8), (x - r * .5, y - r * .46)]), fill=(236, 255, 250, 235))
        g.rectangle([(x - r * 1.03) * k, (y - r * .03) * k, (x + r * 1.03) * k, (y + r * .13) * k], fill=(214, 204, 206, 255)); g.rectangle([(x - r * 1.03) * k, (y + r * .07) * k, (x + r * 1.03) * k, (y + r * .13) * k], fill=(140, 116, 130, 255))
    def crystal(x, y, s, seed):
        nonlocal o, g
        r = np.random.default_rng(seed); o.alpha_composite(shadow(x + s * .35, y, s * .95, s * .2)); g = ImageDraw.Draw(o)
        for a, h, w in [(-.62, .62, .2), (.6, .7, .22), (-.3, .95, .25), (.3, .82, .24), (0, 1.25, .3)]:
            h *= r.uniform(.85, 1.15); bx, tx = x + a * s * .55, x + a * s * 1.15; w2 = w * s; ty = y - h * s; m = ty + w2 * .75
            g.polygon(P([(bx - w2, y), (tx - w2 * .8, m), (tx, ty), (tx + w2 * .1, m + w2 * .3), (bx + w2 * .1, y + s * .05)]), fill=(150, 246, 236, 255))
            g.polygon(P([(bx + w2 * .1, y + s * .05), (tx + w2 * .1, m + w2 * .3), (tx, ty), (tx + w2 * .8, m), (bx + w2, y)]), fill=(38, 158, 178, 255))
            g.line(P([(bx + w2 * .1, y + s * .05), (tx + w2 * .1, m + w2 * .3), (tx, ty)]), fill=(224, 255, 252, 255), width=int(k * .9))
    # base au loin, à gauche : deux serres reliées, panneaux solaires, antenne
    g.rectangle([168 * k, 826 * k, 232 * k, 834 * k], fill=(196, 180, 186, 255)); g.rectangle([168 * k, 831 * k, 232 * k, 834 * k], fill=(136, 108, 124, 255))
    dome(134, 836, 46); dome(246, 834, 25)
    g.line(P([(196, 830), (196, 786)]), fill=(200, 188, 196, 255), width=int(k * 2)); g.pieslice([184 * k, 768 * k, 210 * k, 794 * k], 20, 200, fill=(228, 220, 224, 255)); g.line(P([(197, 781), (203, 770)]), fill=(120, 96, 116, 255), width=int(k * 1.4))
    for i in range(3):
        x = 292 + i * 25; g.line(P([(x + 9, 838), (x + 9, 826)]), fill=(120, 90, 108, 255), width=int(k * 1.6)); g.polygon(P([(x, 830), (x + 6, 816), (x + 23, 816), (x + 17, 830)]), fill=(38, 58, 128, 255)); g.line(P([(x + 3, 823), (x + 20, 823)]), fill=(120, 150, 220, 255), width=int(k * .8)); g.line(P([(x + 8.5, 830), (x + 14.5, 816)]), fill=(120, 150, 220, 255), width=int(k * .8))
    crystal(728, 992, 24, 1); crystal(762, 1000, 14, 2); crystal(60, 1118, 32, 3); crystal(102, 1126, 18, 4); crystal(742, 1262, 36, 5); crystal(700, 1274, 19, 6); crystal(640, 884, 11, 7); crystal(395, 860, 8, 8)
    im = im.copy(); im.alpha_composite(o.resize((W, H), Image.LANCZOS)); return im


if __name__ == '__main__':
    trial = sys.argv[1] if len(sys.argv) > 1 else None
    out = render(.7 if trial else 1.4)
    if trial:
        Image.fromarray(out, 'RGBA').save(trial)
    else:
        p = os.path.join(ROOT, 'assets/backgrounds/mars.png'); save_png(out, p); print(os.path.getsize(p) // 1024, 'Ko')
