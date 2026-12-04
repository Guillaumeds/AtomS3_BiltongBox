# Builds worker/public/tex/{oak,ply}[_n].jpg from the scan texture (3DModel.jpg of the closed-cabinet scan).
# Usage: python3 tools/wood_textures.py path/to/3DModel.jpg worker/public/tex
import sys
import numpy as np
from PIL import Image, ImageFilter

src = Image.open(sys.argv[1]).convert('RGB')
out = sys.argv[2]
rng = np.random.default_rng(3)


def seamless(a):
    h, w = a.shape[:2]
    b = np.roll(np.roll(a, h // 2, 0), w // 2, 1)
    y = np.minimum(np.arange(h), h - 1 - np.arange(h)) / (h / 2)
    x = np.minimum(np.arange(w), w - 1 - np.arange(w)) / (w / 2)
    m = np.minimum(y[:, None], x[None, :])
    m = np.clip(m * 3, 0, 1)[..., None]          # edges from the rolled copy, centre from the original
    return a * m + b * (1 - m)


def make(box, size, rot, name, pores, tint=None, grain=0.0, soften=1.2):
    c = src.crop(box)
    if rot:
        c = c.rotate(rot, expand=True)
    c = c.resize(size, Image.LANCZOS).filter(ImageFilter.GaussianBlur(soften))
    a = np.asarray(c).astype(np.float32)
    # level out lighting gradients from the scan (sun/shadow): divide by a heavy blur
    low = np.asarray(c.filter(ImageFilter.GaussianBlur(60))).astype(np.float32)
    mean = a.reshape(-1, 3).mean(0)
    a = a / np.maximum(low, 1) * mean
    if tint is not None:
        a = a * np.array(tint)
    h, w = a.shape[:2]
    # pores / fine grain along the grain (vertical): streaks of varying length the scan blurred away
    n = rng.normal(0, 1, (h // 6 + 1, w)).repeat(6, 0)[:h]
    n = np.asarray(Image.fromarray(((n - n.min()) / (n.max() - n.min()) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.7))).astype(np.float32) / 255 - 0.5
    lum = a.mean(2, keepdims=True)
    a = a * (1 + n[..., None] * pores)
    a = seamless(a)
    if grain:
        # straight oak grain: fine dark lines along y, gently wandering, varying width and depth
        yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
        wob = 1.6 * np.sin(yy / h * 2 * np.pi * 1 + 1.3) + 0.7 * np.sin(yy / h * 2 * np.pi * 3 + 0.4)   # periodic in y: tiles
        u = (xx + wob) / w * 2 * np.pi
        lines = np.zeros((h, w), np.float32)
        for k, amp in [(23, 1.0), (37, 0.6), (61, 0.45), (97, 0.3)]:
            ph = rng.uniform(0, 6.28)
            lines += amp * np.power(0.5 + 0.5 * np.sin(u * k + ph + 0.8 * np.sin(u * 3 + ph)), 14)
        lines /= lines.max()
        a = a * (1 - grain * lines[..., None])
    a = np.clip(a, 0, 255).astype(np.uint8)
    Image.fromarray(a).save(f'{out}/{name}.jpg', quality=88)
    # normal map from luminance (grain relief), tiles because the albedo does
    g = a.astype(np.float32).mean(2) / 255
    dx = (np.roll(g, -1, 1) - np.roll(g, 1, 1)) * 2.2
    dy = (np.roll(g, -1, 0) - np.roll(g, 1, 0)) * 2.2
    nz = np.ones_like(g)
    L = np.sqrt(dx * dx + dy * dy + nz)
    nm = np.stack([-dx / L, dy / L, nz / L], 2) * 0.5 + 0.5
    Image.fromarray((nm * 255).astype(np.uint8)).save(f'{out}/{name}_n.jpg', quality=90)


# honey oak (cabinet): vertical grain patch from the closed-cabinet scan, 512 × 1024
make((2790, 2080, 2900, 2470), (512, 1024), 0, 'oak', 0.10, grain=0.28, soften=5)
# plywood (top box): pale ply, grain turned to run vertically
make((960, 2640, 1280, 2920), (512, 1024), 0, 'ply', 0.06)
