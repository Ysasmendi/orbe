"""Bundle relief and land cover beneath the piloted flights.

The regions are the frames of src/globe/summits.json listed in REGIONS.
Heights come from the public Terrarium tiles, kept at one-metre steps. Land
cover is cut straight from the ESA WorldCover 2021 v200 rasters, with the
palette of its web map. Fields and towns share one class that the viewer
paints as plain ground. Pass --all to redraw the land cover of every guide.
"""
import json
import math
import sys
from concurrent.futures import ThreadPoolExecutor
from io import BytesIO
from pathlib import Path
from urllib.request import Request, urlopen

import numpy as np
from PIL import Image
import rasterio
from rasterio.transform import from_bounds
from rasterio.warp import reproject, transform_bounds, Resampling
from rasterio.windows import from_bounds as window_of

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "public/earth/guides"
INDEX = ROOT / "src/globe/regions.json"
REGIONS = ("cervino", "monte-perdido", "arribes", "santa-elena", "iguazu",
           "wadi-rum", "fitz-roy", "victoria", "everest")
COVER = "https://esa-worldcover.s3.eu-central-1.amazonaws.com/v200/2021/map/ESA_WorldCover_10m_2021_v200_{}_Map.tif"
DEM = "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{}.png"
WORLD = 2 * math.pi * 6378137
CLASSES = {10: (0, 100, 0), 20: (255, 187, 34), 30: (255, 255, 76), 40: (240, 150, 255),
           50: (240, 150, 255), 60: (180, 180, 180), 70: (240, 240, 240), 80: (0, 100, 200),
           90: (0, 150, 160), 95: (0, 207, 117), 100: (250, 230, 160)}


def cells(place, z, share):
    """Web Mercator cells that touch a square around the centre."""
    n = 2 ** z
    lat = math.radians(place["lat"])
    x = (place["lon"] + 180) / 360 * n
    y = (1 - math.asinh(math.tan(lat)) / math.pi) / 2 * n
    r = place["span"] * 1000 * share / (WORLD * math.cos(lat)) * n
    return [(z, i, j) for i in range(math.floor(x - r), math.floor(x + r) + 1)
            for j in range(math.floor(y - r), math.floor(y + r) + 1)]


def path(layer, cell):
    return OUT / f"{layer}-{'-'.join(map(str, cell))}.webp"


def height(cell):
    target = path("dem", cell)
    if not target.exists():
        request = Request(DEM.format("/".join(map(str, cell))), headers={"User-Agent": "Orbe-Atlas/1.0"})
        with urlopen(request, timeout=40) as reply:
            values = np.array(Image.open(BytesIO(reply.read())).convert("RGB"))
        values[:, :, 2] = 0
        Image.fromarray(values).save(target, lossless=True, method=5)


def cover(cell, renew=False):
    target = path("cover", cell)
    if target.exists() and not renew:
        return
    z, x, y = cell
    side = WORLD / 2 ** z
    west, north = x * side - WORLD / 2, WORLD / 2 - y * side
    box = (west, north - side, west + side, north)
    left, bottom, right, top = transform_bounds("EPSG:3857", "EPSG:4326", *box)
    found = np.zeros((256, 256), np.uint8)
    for lat in range(math.floor(bottom / 3) * 3, math.floor(top / 3) * 3 + 1, 3):
        for lon in range(math.floor(left / 3) * 3, math.floor(right / 3) * 3 + 1, 3):
            name = f"{'N' if lat >= 0 else 'S'}{abs(lat):02}{'E' if lon >= 0 else 'W'}{abs(lon):03}"
            try:
                source = rasterio.open(COVER.format(name))
            except rasterio.errors.RasterioIOError:
                continue  # A square of open sea has no file.
            with source:
                part = max(left, lon), max(bottom, lat), min(right, lon + 3), min(top, lat + 3)
                if min(part[2] - part[0], part[3] - part[1]) < 0.001:
                    continue  # The two squares only share an edge.
                window = window_of(*part, source.transform).round_offsets().round_lengths()
                # An overview close to the output size keeps downloads small.
                step = max(1, 2 ** math.floor(math.log2(max(1, window.width / 512))))
                shape = max(1, int(window.height // step)), max(1, int(window.width // step))
                data = source.read(1, window=window, out_shape=shape, resampling=Resampling.nearest)
            layer = np.zeros((256, 256), np.uint8)
            reproject(data, layer, src_transform=from_bounds(*part, shape[1], shape[0]),
                      src_crs="EPSG:4326", dst_crs="EPSG:3857", src_nodata=0, dst_nodata=0,
                      dst_transform=from_bounds(*box, 256, 256), resampling=Resampling.mode)
            found = np.where(found == 0, layer, found)
    image = np.zeros((256, 256, 4), np.uint8)
    for value, colour in CLASSES.items():
        image[found == value] = (*colour, 255)
    Image.fromarray(image).save(target, lossless=True, method=6)


def main():
    places = [p for p in json.loads((ROOT / "src/globe/summits.json").read_text()) if p["id"] in REGIONS]
    dem, land = set(), set()
    for place in places:
        for z, share in ((8, 2.6), (9, 1.5), (10, 1.0), (11, 0.62), (12, 0.5)):
            dem.update(cells(place, z, share))
        for z, share in ((8, 1.3), (9, 1.3), (10, 0.8), (11, 0.62), (12, 0.5)):
            land.update(cells(place, z, share))
    index = json.loads(INDEX.read_text())
    renew = "--all" in sys.argv
    old = [tuple(map(int, c.split("/"))) for c in index["cover"]] if renew else []
    before = sum(p.stat().st_size for p in OUT.glob("*.webp"))
    with rasterio.Env(GDAL_DISABLE_READDIR_ON_OPEN="EMPTY_DIR", CPL_VSIL_CURL_ALLOWED_EXTENSIONS=".tif",
                      GDAL_HTTP_MAX_RETRY=3, GDAL_HTTP_RETRY_DELAY=2), ThreadPoolExecutor(12) as pool:
        jobs = [pool.submit(height, c) for c in sorted(dem)] + [pool.submit(cover, c, renew) for c in sorted(land | set(old))]
        for job in jobs:
            job.result()
    for layer, group in (("dem", dem), ("cover", land)):
        index[layer] = sorted(set(index[layer]) | {"/".join(map(str, c)) for c in group})
    INDEX.write_text(json.dumps(index, separators=(",", ":")) + "\n")
    after = sum(p.stat().st_size for p in OUT.glob("*.webp"))
    print(len(dem), "heights,", len(land), "covers,", round((after - before) / 1e6, 1), "MB added")


if __name__ == "__main__":
    main()
