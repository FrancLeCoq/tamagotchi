#!/usr/bin/env python3
"""Prépare le décor (js/world.js) : détourage propre des paysages et des maisons, texture de nuages.

  python3 tools/decor.py            tout
  python3 tools/decor.py nuages     seulement assets/weather/nuages.jpg

nuages.jpg se répète sans couture : rouge = grandes masses, vert = volutes, bleu = détail fin.
"""
import os, sys
import numpy as np
from PIL import Image
from scipy import ndimage as nd
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from relief import ROOT, save_png, blur

BG = os.path.join(ROOT, 'assets/backgrounds/')


def tidy(im, reach=3.2):
    """Bord lissé et sans frange noire, sans toucher à l'intérieur ni aux éléments fins (mâts, herbes)."""
    rgb, a = im[..., :3].astype(float), im[..., 3] > 110
    lum = rgb @ [.3, .59, .11]
    disk = nd.generate_binary_structure(2, 1)
    lab, n = nd.label(a, np.ones((3, 3)))
    size = nd.sum(a, lab, range(1, n + 1))
    a = np.isin(lab, 1 + np.flatnonzero(size > 400))
    for _ in range(3):  # grignote le noir accroché au bord
        d = nd.distance_transform_edt(a)
        near = blur(np.where(a, lum, 0), 2.5) / np.maximum(blur(a.astype(float), 2.5), .05)
        a &= ~((d < 1.6) & (lum < 46) & (near > lum + 12))
    solid = nd.binary_opening(a, disk)
    a = solid | (a & (lum > 60) & nd.binary_dilation(solid, disk, iterations=4))
    alpha = np.clip((blur(a.astype(float), .8) - .3) / .42, 0, 1)
    d = nd.distance_transform_edt(a)
    ok = (d > reach - 1) & (lum > 30)
    idx = nd.distance_transform_edt(~ok, return_distances=False, return_indices=True)
    fill = np.stack([blur(rgb[..., c], .7) for c in range(3)], -1)[idx[0], idx[1]]
    dirty = (d < reach) & (lum < fill @ [.3, .59, .11] - 22)
    out = np.where((dirty | ~a)[..., None], fill * np.where(a, .86, 1)[..., None], rgb)
    return np.dstack([np.clip(out, 0, 255), alpha * 255]).round().astype(np.uint8)


def decor(name, fix=None):
    p = BG + name + '.png'
    im = np.asarray(Image.open(p).convert('RGBA')).copy()
    if fix:
        fix(im)
    save_png(tidy(im), p)
    print(name, os.path.getsize(p) // 1024, 'Ko')


def tree(im):
    """Le grand arbre du paysage avait un trou noir dans son feuillage."""
    y0, y1, x0, x1 = 690, 860, 60, 246
    z = im[y0:y1, x0:x1, :3].astype(float)
    bad = nd.binary_dilation((z.max(-1) < 34), iterations=3)
    idx = nd.distance_transform_edt(bad, return_distances=False, return_indices=True)
    fill = z[idx[0], idx[1]]
    fill = np.stack([blur(fill[..., c], 1.6) for c in range(3)], -1)
    z[bad] = fill[bad]
    im[y0:y1, x0:x1, :3] = z.astype(np.uint8)


def clouds(n=256, seed=7):
    R = np.random.default_rng(seed)
    yy, xx = np.mgrid[0:n, 0:n] / n

    def perlin(f):
        g = R.uniform(0, 2 * np.pi, (f, f)); X, Y = xx * f, yy * f
        i, j = X.astype(int), Y.astype(int); u, v = X - i, Y - j
        q = lambda a, b: np.cos(g[(j + b) % f, (i + a) % f]) * (u - a) + np.sin(g[(j + b) % f, (i + a) % f]) * (v - b)
        s = lambda t: t * t * t * (t * (t * 6 - 15) + 10)
        a = q(0, 0) + (q(1, 0) - q(0, 0)) * s(u); b = q(0, 1) + (q(1, 1) - q(0, 1)) * s(u)
        return a + (b - a) * s(v)

    def worley(f):
        px, py = R.random((f, f)), R.random((f, f)); X, Y = xx * f, yy * f
        i, j = X.astype(int), Y.astype(int); d = np.full((n, n), 9.)
        for a in (-1, 0, 1):
            for b in (-1, 0, 1):
                k, l = (i + a) % f, (j + b) % f
                d = np.minimum(d, np.hypot(i + a + px[l, k] - X, j + b + py[l, k] - Y))
        return 1 - np.clip(d, 0, 1)

    norm = lambda a: (a - a.min()) / (a.max() - a.min())
    big = norm(perlin(3) + .55 * perlin(6) + .28 * perlin(12)) * .55 + norm(worley(4)) * .45
    mid = worley(7) * .6 + worley(14) * .28 + worley(28) * .12
    fine = worley(18) * .55 + worley(36) * .3 + worley(60) * .15
    out = np.dstack([norm(big), norm(mid), norm(fine)])
    p = os.path.join(ROOT, 'assets/weather/nuages.jpg')
    Image.fromarray((out * 255).astype(np.uint8)).save(p, quality=90, subsampling=0, optimize=True)
    print('nuages', os.path.getsize(p) // 1024, 'Ko')


if __name__ == '__main__':
    clouds()
    if 'nuages' not in sys.argv:
        decor('paysage', tree)
        for n in ('enclos', 'poulailler_jour', 'bois_jour', 'brique_jour', 'chateau_jour', 'palace_jour', 'spacex_jour'):
            decor(n)
