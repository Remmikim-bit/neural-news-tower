"""Stage 1b: lines read across a column gutter are cut where white space runs straight down >=4 neighbouring lines, and each half is re-read.
split_cols.py paper width   (cache -> cache/<paper>_s)"""
import json, sys, time, shutil
from pathlib import Path
import numpy as np, pymupdf
from rapidocr import RapidOCR
paper, width = sys.argv[1], int(sys.argv[2])
eng = RapidOCR(params={"EngineConfig.onnxruntime.intra_op_num_threads": 8})
d = pymupdf.open(f"/w/pdf/{paper}.pdf"); src = Path(f"/w/cache/{paper}"); out = Path(f"/w/cache/{paper}_s"); out.mkdir(exist_ok=True)
for f in sorted(src.glob("p??.json")):
    if f.with_suffix(".truth.txt").exists(): shutil.copy(f.with_suffix(".truth.txt"), out)
    J = json.loads(f.read_text()); t0 = time.time(); pg = d[int(f.stem[1:]) - 1]; s = width / pg.rect.width
    px = pg.get_pixmap(matrix=pymupdf.Matrix(s, s), colorspace=pymupdf.csRGB)
    im = np.frombuffer(px.samples, np.uint8).reshape(px.height, px.width, 3); g = im.min(axis=2)
    L = J["lines"]; gaps = []
    for x0, y0, x1, y1, t, c in L:
        a = g[int(y0 * s):int(y1 * s) + 1, max(0, int(x0 * s)):int(x1 * s) + 1]; h = y1 - y0; r = []
        if a.size and x1 - x0 > 8 * h:
            core = a[int(.15 * len(a)):max(1, int(.85 * len(a)))]
            lo, hi = np.percentile(a, 5), np.percentile(a, 90); blank = (core > hi - .35 * (hi - lo)).mean(axis=0) > .97
            st = None
            for i, b in enumerate(list(blank) + [False]):
                if b and st is None: st = i
                if not b and st is not None:
                    if (i - st) / s > .3 * h and st > 2 and i < len(blank) - 2: r.append((x0 + st / s, x0 + i / s))
                    st = None
        gaps.append(r)
    new, cut = [], 0
    for i, (x0, y0, x1, y1, t, c) in enumerate(L):
        h = y1 - y0; cuts = []
        for (a, b) in gaps[i]:
            agree = total = 0; lo, hi = a, b
            for k, m in enumerate(L):
                if k == i or abs(m[1] - y0) > 5.5 * h or abs(m[1] - y0) < .5 * h or not .6 < (m[3] - m[1]) / h < 1.6: continue
                if m[0] < a - 3 * h and m[2] > b + 3 * h:          # neighbour also spans the gap: is it blank there too?
                    total += 1; q = [max(lo, u) for u, v in gaps[k] if min(hi, v) - max(lo, u) > .22 * h]; agree += bool(q)
                elif (m[0] - 1 <= b + .5 * h and m[0] >= a - .5 * h) or (m[2] >= a - .5 * h and m[2] <= b + .5 * h):
                    total += 1; agree += 1                         # neighbour starts or ends exactly at the gap
            if total >= 4 and agree / total >= .8: cuts.append((a + b) / 2)
        cuts = [k for k in cuts if min(k - x0, x1 - k) > 5 * h]
        if not cuts: new.append(L[i]); continue
        cut += 1; e = [x0] + cuts + [x1]
        for u, v in zip(e, e[1:]):
            if v - u < 1.5 * h: continue
            crop = im[max(0, int(y0 * s) - 2):int(y1 * s) + 3, max(0, int(u * s)):int(v * s) + 1][:, :, ::-1]
            r = eng(np.ascontiguousarray(crop), use_det=False, use_cls=False, use_rec=True)
            if r.txts and r.txts[0].strip():
                ink = np.where((g[int(y0 * s):int(y1 * s) + 1, int(u * s):int(v * s) + 1] < 140).any(axis=0))[0]
                nx0, nx1 = (u + ink[0] / s, u + ink[-1] / s) if len(ink) else (u, v)
                new.append([round(nx0, 1), y0, round(nx1, 1), y1, r.txts[0], round(float(r.scores[0]), 3)])
    J["lines"] = new; J["sec"] += round(time.time() - t0, 1); J["cut"] = cut
    (out / f.name).write_text(json.dumps(J, ensure_ascii=False)); print(f.stem, "cut", cut, "of", len(L), "%.0fs" % (time.time() - t0), flush=True)
