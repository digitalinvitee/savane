"""Prepares the images the explorer uses, from the original renders in assets/img.
   Run once after a source image changes:  python3 tools/grade-assets.py   (needs Pillow and numpy)

   tower-*          -> facade-*    violet sky graded to warm stone, glass cooled down to neutral
   tower-*          -> glazing-*   the balcony rail painted into the photo is removed: in 3D the rail is real geometry
   dusk-*           -> sky-*       panorama graded to the last warm light
   m-travertine-500 -> travertine  flat, tileable stone detail"""
import numpy as np
from PIL import Image, ImageFilter
D = "assets/img/"
ROWS = [(862, 970), (754, 862), (647, 754), (539, 647), (431, 539), (322, 431), (213, 322), (99, 213)]
BAYS = [(221, 352), (411, 667), (727, 1041), (1100, 1315)]
load = lambda n: np.asarray(Image.open(D + n + ".webp").convert("RGB")).astype(np.float32) / 255
lum = lambda a: a @ np.array([.3, .59, .11], np.float32)
step = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
rgb = lambda h: np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)], np.float32) / 255
def save(a, name, q, size=None):
    im = Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8))
    if size: im = im.resize(size, Image.LANCZOS)
    im.save(D + name + ".webp", quality=q, method=6)
def ramp(y, stops):
    return np.stack([np.interp(y, [s[0] for s in stops], [rgb(s[1])[c] for s in stops]) for c in range(3)], -1)
SKY = [(0, "8C908A"), (.35, "B5A995"), (.72, "DCCDB6"), (1, "E8E3D9")]

def facade(a):
    H, W, _ = a.shape
    yy, xx = np.mgrid[0:H, 0:W]
    violet = a[..., 2] - np.maximum(a[..., 0] * .93, a[..., 1])
    out = (xx < 184) | (xx > 1352) | (yy < 99)
    m = np.where(out, step(.0, .07, violet), 0)
    m[(xx < 182) & (yy < 1070)] = 1; m[(xx > 1354) & (yy < 1070)] = 1; m[yy < 20] = 1
    m = np.asarray(Image.fromarray((m * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(.6))).astype(np.float32)[..., None] / 255
    L = lum(a)[..., None]
    cool = step(.0, .12, a[..., 2] - a[..., 0])[..., None] * .62      # windows: blue -> neutral olive grey
    b = a * (1 - cool) + L * np.array([.97, 1.02, 1.0]) * cool
    pink = np.clip((b[..., 0] + b[..., 2]) / 2 - b[..., 1], 0, 1)       # stone: pink -> sand, reflections: no magenta
    b = b * np.array([1, 1.015, .95]) + pink[..., None] * np.array([-.5, .75, -.6])
    return b * (1 - m) + ramp(np.arange(H) / H, SKY)[:, None] * m

def glazing(a):
    a = a.copy()
    for top, bottom in ROWS:
        for x0, x1 in BAYS:
            band = lum(a[bottom - 46:bottom - 22, x0 + 14:x1 - 14]).mean(1)
            line = bottom - 46 + int(np.argmin(np.diff(band, prepend=band[0])[1:] + band[1:] * .4)) + 1
            up, dn = a[line - 6:line - 3, x0:x1].mean(0), a[line + 4:line + 7, x0:x1].mean(0)
            z = a[line + 2:bottom, x0:x1]
            for c in range(3):
                k = np.clip(np.cov(dn[:, c], up[:, c])[0, 1] / (dn[:, c].var() + 1e-4), .8, 1.5)
                z[..., c] = np.clip((z[..., c] - dn[:, c].mean()) * k + up[:, c].mean(), 0, 1)
            n = 7
            for i in range(n):                                          # the handrail itself
                t = (i + 1) / (n + 1); a[line - 3 + i, x0:x1] = a[line - 4, x0:x1] * (1 - t) + a[line - 3 + n, x0:x1] * t
    return a

for s in ("on", "off"):
    src = load(f"tower-{s}-1536"); f = facade(src)
    save(f, f"facade-{s}-1536", 84); save(f, f"facade-{s}-1000", 82, (1000, 737)); save(glazing(f), f"glazing-{s}-1536", 84)

for w in (4096, 2048):
    a = load(f"dusk-{w}"); H = a.shape[0]
    y = (np.arange(H) / H)[:, None]; L = lum(a)[..., None]
    sky = ramp(np.arange(H) / H, [(0, "7F8C8E"), (.18, "A3A7A0"), (.32, "CDBFA9"), (.42, "EBCFA9"), (.50, "F0C99A")])[:, None]
    base = L.mean(1, keepdims=True)
    high = sky * (1 + (L - base) * 1.25) + (a - L) * .16
    lit = step(.35, .75, a[..., 0] - a[..., 2] * .4)[..., None]
    low = np.power(L, .84) * np.array([1.13, 1.03, .84]) * (1 - .55 * lit) + np.power(a, .9) * .55 * lit + (a - L) * .45
    haze = np.exp(-np.abs(y - .49) / .05)[..., None] * .42
    low = low * (1 - haze) + rgb("D9BE9A") * haze
    m = step(.462, .505, y)[..., None]
    save(high * (1 - m) + low * m, f"sky-{w}", 80)

t = Image.open(D + "m-travertine-500.webp").convert("RGB").crop((8, 8, 278, 278)).resize((512, 512), Image.LANCZOS)
p = np.asarray(t).astype(np.float32) / 255
wide = np.asarray(Image.fromarray(np.pad(np.asarray(t), ((96, 96), (96, 96), (0, 0)), "reflect")).filter(ImageFilter.GaussianBlur(11))).astype(np.float32)[96:-96, 96:-96] / 255
g = lum(p / np.maximum(wide, .05)); g = (g - g.mean()) / g.std() * .075 + .8
r = np.roll(g, (256, 256), (0, 1)); q = np.abs(np.linspace(-1, 1, 512)); e = step(.62, .95, np.maximum(q[:, None], q[None]))
g = g * (1 - e) + r * e
save(np.repeat(g[..., None], 3, 2), "travertine-512", 78)
