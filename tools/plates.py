"""Generate the landscape previews from the same unlabelled elevation mosaic."""

import json
import math
import subprocess
import sys
from pathlib import Path

import numpy as np
import rasterio
from PIL import Image, ImageFilter
from rasterio.windows import Window
from scipy.ndimage import map_coordinates

DATA = Path(sys.argv[1]) if len(sys.argv) > 1 else Path("tools/data")
ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "public" / "places"
OUT.mkdir(exist_ok=True, parents=True)
chapters = json.loads(
    subprocess.check_output(
        [
            "node",
            "--experimental-strip-types",
            "--input-type=module",
            "-e",
            "import {chapters} from './src/explore.ts';console.log(JSON.stringify(chapters))",
        ],
        cwd=ROOT,
    )
)
w, h = 600, 332
with rasterio.open(DATA / "pigments.tif") as src:
    for c in chapters:
        span = max(590, c["span"] * 1.6)
        coslat = math.cos(math.radians(c["lat"]))
        dx = span / 111.2 * 60 / coslat
        dy = span / 111.2 * 60
        cx = 60 * (c["lon"] + 180)
        cy = 60 * (90 - c["lat"])
        x0 = math.floor(cx - dx * 0.65)
        y0 = math.floor(cy - dy * 0.54)
        x1 = math.ceil(cx + dx * 0.65)
        y1 = math.ceil(cy + dy * 0.54)
        xx, yy = np.meshgrid(np.linspace(-0.5, 0.5, w), np.linspace(-0.5, 0.5, h) * h / w)
        ang = math.radians(c["bearing"] * 0.38)
        sx = (xx * np.cos(ang) - yy * np.sin(ang)) * dx + cx - x0
        sy = (yy * np.cos(ang) + xx * np.sin(ang)) * dy + cy - y0
        rgb = src.read([1, 2, 3], window=Window(x0, y0, x1 - x0, y1 - y0), boundless=True)
        composite = np.dstack([map_coordinates(ch, [sy, sx], order=1, mode="nearest") for ch in rgb])
        im = Image.fromarray(composite).filter(ImageFilter.UnsharpMask(radius=2, percent=90, threshold=2))
        im.save(OUT / (c["id"] + ".webp"), quality=85, method=5)
print("Rendered", len(chapters), "landscapes")
