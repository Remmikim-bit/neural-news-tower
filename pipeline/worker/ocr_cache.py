"""Stage 1: RapidOCR line boxes -> /w/cache/<paper>/pNN.json (PDF points). No network. Usage: ocr_cache.py paper pages width"""
import json, sys, time
from pathlib import Path
import pymupdf
from rapidocr import RapidOCR
paper, pages, width = sys.argv[1], sys.argv[2], int(sys.argv[3])
eng = RapidOCR(params={"Global.max_side_len": 4200, "EngineConfig.onnxruntime.intra_op_num_threads": 8})
d = pymupdf.open(f"/w/pdf/{paper}.pdf"); out = Path(f"/w/cache/{paper}"); out.mkdir(parents=True, exist_ok=True)
a, b = map(int, pages.split("-"))
for n in range(a, min(b, len(d)) + 1):
    f = out / f"p{n:02}.json"
    if f.exists(): continue
    pg = d[n - 1]; s = width / pg.rect.width; t = time.time()
    r = eng(pg.get_pixmap(matrix=pymupdf.Matrix(s, s), colorspace=pymupdf.csRGB).tobytes("png"))
    L = [] if r.txts is None else [[round(float(v) / s, 1) for v in (q[:, 0].min(), q[:, 1].min(), q[:, 0].max(), q[:, 1].max())] + [t_, round(float(c), 3)] for q, t_, c in zip(r.boxes, r.txts, r.scores)]
    tmp = f.with_suffix(".tmp"); tmp.write_text(json.dumps({"w": pg.rect.width, "h": pg.rect.height, "sec": round(time.time() - t, 1), "lines": L}, ensure_ascii=False)); tmp.replace(f)
