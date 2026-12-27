#!/usr/bin/env python3
"""Prépare les dessins des personnages pour le rendu en volume (js/puppet.js).

  python3 tools/relief.py                     tous les personnages de js/puppet_rigs.js
  python3 tools/relief.py coq_adulte poussin  seulement ceux-là
  options : --sans-detourage  ne retouche pas les dessins, calcule seulement le relief

Pour chaque dessin :
 1. nettoie le détourage (franges noires, pixels isolés) et lisse le bord ;
 2. calcule un relief : la silhouette est gonflée comme un ballon, puis chaque pièce
    (béret, crête, barbillons, bec, lunettes, yeux, aile) est gonflée à son tour,
    et les traits du dessin (plumes) sont légèrement gravés ;
 3. écrit assets/relief/<nom>.jpg : rouge/vert = pente de la surface, bleu = profondeur.

Dépendances : numpy, scipy, pillow, imagequant ; node pour lire les gréements.
"""
import json, os, subprocess, sys
import numpy as np
from PIL import Image
from scipy import ndimage as nd
from scipy.sparse import coo_matrix
from scipy.sparse.linalg import spsolve

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def rigs():
    js = "const fs=require('fs');eval(fs.readFileSync('js/puppet_rigs.js','utf8')+';console.log(JSON.stringify(PUPPET_RIGS))')"
    return json.loads(subprocess.run(['node', '-e', js], cwd=ROOT, capture_output=True, text=True, check=True).stdout)


def blur(a, s):
    return nd.gaussian_filter(a, s)


def clean(rgba):
    """Détourage propre : bord lissé, plus de frange noire."""
    rgb, a = rgba[..., :3].astype(float), rgba[..., 3] > 110
    # taches isolées et dentelures d'un ou deux pixels
    disk = nd.generate_binary_structure(2, 1)
    core = nd.binary_opening(a, disk, iterations=2)
    lab, n = nd.label(core)
    if n > 1:
        size = nd.sum(core, lab, range(1, n + 1))
        core = np.isin(lab, 1 + np.flatnonzero(size > max(60, size.max() * .002)))
    core &= a
    fine = a & ~core  # ce qui est fin mais voulu : herbe, plumes, griffes, lunettes
    lum = rgb @ [.3, .59, .11]
    keep = nd.binary_opening(fine & (lum > 55), disk)
    core |= keep & nd.binary_dilation(core, disk, iterations=5)
    # le noir accroché au bord (2-3 px) s'en va si l'intérieur n'est pas noir lui-même
    dist = nd.distance_transform_edt(core)
    inner = dist > 4.5
    idx = nd.distance_transform_edt(~inner, return_distances=False, return_indices=True)
    inlum = blur(lum, 1)[idx[0], idx[1]]
    crust = core & (dist < 3.2) & (lum < 42) & (inlum > 50)
    core &= ~crust
    core = nd.binary_opening(core, disk) | (nd.binary_opening(core, np.ones((2, 2))) & (lum > 60))
    soft = blur(core.astype(float), 1.05)
    alpha = np.clip((soft - .34) / .4, 0, 1)
    # le bord prend une version assombrie de la couleur voisine : un trait coloré, jamais une croûte noire
    d2 = nd.distance_transform_edt(alpha > .5)
    ok = (d2 > 2.6) & a
    idx = nd.distance_transform_edt(~ok, return_distances=False, return_indices=True)
    near = np.stack([blur(rgb[..., c], .8) for c in range(3)], -1)[idx[0], idx[1]]
    edge = np.clip((2.6 - d2) / 2.2, 0, 1)[..., None]
    rgb = np.where(a[..., None], rgb, near)
    dark = np.clip((90 - lum) / 60, 0, 1)[..., None]
    out = rgb * (1 - edge * .85) + (near * (.62 + .1 * (1 - dark))) * edge * .85
    out[alpha <= 0] = near[alpha <= 0] * .62
    return np.dstack([np.clip(out, 0, 255), alpha * 255]).round().astype(np.uint8)


def inflate(mask):
    """Gonfle une forme : solution de Poisson, puis racine pour un profil arrondi."""
    mask = np.pad(mask, 1)
    ys, xs = np.nonzero(mask)
    n = len(ys)
    out = np.zeros(mask.shape)
    if n < 12:
        return out[1:-1, 1:-1]
    num = -np.ones(mask.shape, int)
    num[ys, xs] = np.arange(n)
    r, c, v = [np.arange(n)], [np.arange(n)], [np.full(n, 4.)]
    for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)):
        j = num[ys + dy, xs + dx]
        k = j >= 0
        r.append(np.flatnonzero(k)); c.append(j[k]); v.append(np.full(k.sum(), -1.))
    A = coo_matrix((np.concatenate(v), (np.concatenate(r), np.concatenate(c))), shape=(n, n)).tocsc()
    out[ys, xs] = np.sqrt(np.maximum(0, 2 * spsolve(A, np.ones(n))))
    return out[1:-1, 1:-1]


def hsv(rgb):
    r = np.asarray(Image.fromarray(rgb).convert('HSV')).astype(float)
    return r[..., 0] / 255 * 360, r[..., 1] / 255, r[..., 2] / 255


def solid(m, least, grow=2):
    m = nd.binary_closing(m, iterations=grow)
    m = nd.binary_opening(nd.binary_fill_holes(m), iterations=1)
    lab, n = nd.label(m)
    if not n:
        return m
    size = nd.sum(m, lab, range(1, n + 1))
    return np.isin(lab, 1 + np.flatnonzero(size >= least))


def height(rgba, r):
    """Relief en pixels du dessin, 0 au bord."""
    H, W = rgba.shape[:2]
    rgb, a = rgba[..., :3], rgba[..., 3] / 255.
    mask = a > .5
    u = (r['box'][3] - r['box'][1]) / 530
    Y, X = np.mgrid[0:H, 0:W].astype(float)
    h, s, v = hsv(rgb)
    lum = rgb.astype(float) @ [.3, .59, .11]
    base = inflate(mask)
    z = base / max(1, base.max()) * 88 * u
    z = z * .75 + blur(z, 6 * u) * .25

    def add(m, gain, soft=1.2):
        nonlocal z
        m = m & mask
        if m.sum() < 30:
            return
        z = z + blur(inflate(m), soft * u) * gain

    if r['kind'] == 'bird':
        e = r['eyes']
        fx, fy, fr = r['face']
        er = max(q[3] for q in e)
        top = Y < max(q[1] for q in e) + er
        # béret (et sa cocarde), en une seule galette bombée
        add(solid((h > 195) & (h < 255) & (s > .3) & (Y < min(q[1] for q in e) + er * .4), 900 * u * u, 4), .62, 2)
        # crête, joues, barbillons : chacun son volume
        red = ((h < 13) | (h > 344)) & (s > .62) & (v > .3)
        lab, n = nd.label(nd.binary_opening(red, iterations=2))
        for i in range(1, n + 1):
            m = lab == i
            if m.sum() > 220 * u * u:
                add(nd.binary_fill_holes(m), .8, 1.6)
        # bec : devant tout le reste
        if r.get('jaw'):
            xa, xb = r['jaw'][0], r['beak'][0]
            chin = max(r['jaw'][5]) + 3
            zone = (X > xa - 4) & (X < xb + 5) & (Y > fy - er * 1.1) & (Y < chin)
            tint = (h > 22) & (h < 62) & (s > .55) & (v > .42)
            if 36 < np.median(h[mask]) < 58:  # poussin jaune : le bec se distingue du duvet par sa couleur plus vive
                tint = (h > 18) & (h < 62) & (s > np.median(s[mask]) + .13)
            beak = solid(zone & tint, 300 * u * u, 2)
            lab, n = nd.label(beak)
            if n:
                beak = lab == 1 + np.argmax(nd.sum(beak, lab, range(1, n + 1)))
            add(beak, 1.25, 1.2)
            z = z + blur(beak.astype(float), 2 * u) * 7 * u
        # lunettes : une monture en jonc, légèrement décollée du visage
        ring = np.zeros_like(mask)
        for q in e:
            d = np.hypot((X - q[0]) / q[2], (Y - q[1]) / q[3])
            ring |= (d > 1.12) & (d < 2.7)
        frame = ring & (lum < 78) & (s < .75) & top & (Y > min(q[1] - q[3] * 2 for q in e))
        frame = nd.binary_opening(frame, iterations=1)
        add(frame, 1.15, .8)
        z = z + blur(frame.astype(float), 1.1 * u) * 6 * u
        # yeux : deux billes
        for q in e:
            d = np.clip(1 - ((X - q[0]) / (q[2] * 1.08)) ** 2 - ((Y - q[1]) / (q[3] * 1.08)) ** 2, 0, 1)
            z = z + np.sqrt(d) * min(q[2], q[3]) * .5 * mask
        if r.get('wing'):
            w = r['wing']
            d = np.clip(1.1 - ((X - w[0]) / w[2]) ** 2 - ((Y - w[1]) / w[3]) ** 2, 0, 1)
            z = z + blur(np.sqrt(d), 3 * u) * 17 * u * mask
    # plumes, tissus, plis : le dessin est gravé dans la surface
    g = np.where(mask, lum, 0)
    m = mask.astype(float)
    flat = lambda q: blur(g, q) / np.maximum(blur(m, q), .02)
    k = 1 if r['kind'] == 'bird' else .45  # habits à carreaux, dessin au trait : on grave moins
    z = z + (flat(1.1 * u) - flat(5 * u)) * .085 * k * u * m + (flat(4 * u) - flat(18 * u)) * .16 * k * u * m
    return z, u


def relief(rgba, r):
    z, u = height(rgba, r)
    mask = rgba[..., 3] > 127
    # prolonge la surface hors du dessin pour que le bord ne bave pas
    idx = nd.distance_transform_edt(~mask, return_distances=False, return_indices=True)
    gy, gx = np.gradient(blur(z, .9))
    k = 1.15
    nrm = np.stack([-gx * k, -gy * k, np.ones_like(z)], -1)
    nrm /= np.linalg.norm(nrm, axis=-1, keepdims=True)
    nrm = nrm[idx[0], idx[1]]
    depth = np.clip(z / (150 * u), 0, 1)
    depth = np.where(mask, depth, 0)
    out = np.dstack([nrm[..., 0] * .5 + .5, nrm[..., 1] * .5 + .5, depth])
    return (out * 255).round().astype(np.uint8)


def save_png(rgba, path):
    import imagequant
    im = imagequant.quantize_pil_image(Image.fromarray(rgba, 'RGBA'), dithering_level=.9, max_colors=256)
    im.save(path, optimize=True)


def main():
    names = [x for x in sys.argv[1:] if not x.startswith('--')]
    touch = '--sans-detourage' not in sys.argv
    R = rigs()
    for name in names or R:
        r = R[name]
        src = os.path.join(ROOT, r['src'])
        if os.path.basename(src)[:-4] != name:
            src = os.path.join(ROOT, 'assets/sprites', name + '.png')
        im = np.asarray(Image.open(src).convert('RGBA'))
        if touch:
            im = clean(im)
            save_png(im, src)
        out = Image.fromarray(relief(im, r), 'RGB')
        out = out.resize((out.width // 2, out.height // 2), Image.BOX)
        os.makedirs(os.path.join(ROOT, 'assets/relief'), exist_ok=True)
        dst = os.path.join(ROOT, 'assets/relief', name + '.jpg')
        out.save(dst, quality=88, subsampling=0, optimize=True)
        print(name, os.path.getsize(src) // 1024, 'Ko dessin,', os.path.getsize(dst) // 1024, 'Ko relief')


if __name__ == '__main__':
    main()
