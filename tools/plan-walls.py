"""Reads the dark walls of the three floor plans and writes them as rectangles for js/enter3d.js.
   Run after a plan image changes:  python3 tools/plan-walls.py   (needs Pillow, numpy and scipy)"""
import json
import numpy as np
from PIL import Image
from scipy import ndimage as nd
STEP = 5                                            # one cell is 5 x 5 pixels of the 2x image
out = {}
for beds in (1, 2, 3):
    im = Image.open(f"assets/img/plan-{beds}br-2x.webp").convert("RGB")
    a = np.asarray(im).astype(int)
    dark = (a.max(2) < 82) & (a.max(2) - a.min(2) < 34)
    dark = nd.binary_opening(dark, np.ones((13, 13)))
    H, W = (s // STEP for s in dark.shape)
    g = dark[:H * STEP, :W * STEP].reshape(H, STEP, W, STEP).mean((1, 3)) > .5
    lab, n = nd.label(g)
    for i in range(1, n + 1):                       # hobs, sinks and screens are small islands
        ys, xs = np.where(lab == i)
        if len(ys) < 60 or max(np.ptp(ys), np.ptp(xs)) < 24: g[lab == i] = False
    rects = []
    while g.any():                                  # largest rectangle first
        best = (0,); h = np.zeros(W, int)
        for y in range(H):
            h = np.where(g[y], h + 1, 0); st = []
            for x in range(W + 1):
                c = h[x] if x < W else 0; s = x
                while st and st[-1][1] >= c:
                    s, t = st.pop()
                    if t * (x - s) > best[0]: best = (t * (x - s), s, y - t + 1, x, y + 1)
                st.append((s, c))
        if best[0] < 6: break
        _, x0, y0, x1, y1 = best
        g[y0:y1, x0:x1] = False
        rects.append([int(v * STEP) for v in (x0, y0, x1, y1)])
    out[beds] = rects
    print(beds, im.size, len(rects))
open("js/plan-walls.js", "w").write("/* კედლები გეგმებიდან, პიქსელებში. ქმნის tools/plan-walls.py */\nexport default " + json.dumps(out, separators=(",", ":")) + ";\n")
