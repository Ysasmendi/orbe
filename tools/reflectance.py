"""Tone-map actual Sentinel-2 L2A reflectance over selected mountain ranges.
Crop each 10 m band on the provider before downloading. The public atlas
contains only a compressed, registered RGB image for each location.
"""
import argparse
import json
import math
from pathlib import Path

import numpy as np
from PIL import Image
import rasterio
from rasterio.transform import from_bounds
from rasterio.warp import reproject, transform_bounds, Resampling
from rasterio.windows import Window
from scipy.ndimage import gaussian_filter

BASE = Path(__file__).resolve().parents[1]
MOUNTAINS = json.loads((BASE / "src/globe/summits.json").read_text())
HOST = "https://sentinel-cogs.s3.us-west-2.amazonaws.com/sentinel-s2-l2a-cogs"
R, TARGET = 6378137, "EPSG:3857"


def url(scene, band):
    _, code, date, *_ = scene.split("_")
    return (f"{HOST}/{int(code[:2])}/{code[2]}/{code[3:]}/{date[:4]}/{int(date[4:6])}/"
            f"{scene}/B0{band}.tif")


def extent(record):
    lat = math.radians(record["lat"])
    x, y = R*math.radians(record["lon"]), R*math.asinh(math.tan(lat))
    r = record["span"] * 500 / math.cos(lat)
    return x-r, y-r, x+r, y+r


def crop(scene, band, bounds, size):
    dest = np.zeros((size, size), dtype=np.uint16)
    with rasterio.open(url(scene, band)) as src:
        box = src.window(*transform_bounds(TARGET, src.crs, *bounds))
        x0 = max(0, math.floor(box.col_off)-3)
        y0 = max(0, math.floor(box.row_off)-3)
        x1 = min(src.width, math.ceil(box.col_off+box.width)+3)
        y1 = min(src.height, math.ceil(box.row_off+box.height)+3)
        if x1 <= x0 or y1 <= y0:
            raise ValueError(f"{scene} does not cover this region")
        win = Window(x0, y0, x1-x0, y1-y0)
        data = src.read(1, window=win)
        reproject(data, dest, src_transform=src.window_transform(win),
                  src_crs=src.crs, dst_crs=TARGET, src_nodata=0, dst_nodata=0,
                  dst_transform=from_bounds(*bounds, size, size),
                  resampling=Resampling.bilinear)
    return dest


def fetch(region, directory):
    bounds, size = extent(region), region["size"]
    data = np.zeros((size, size, 3), dtype=np.uint16)
    for scene in region["scenes"]:
        for i, band in enumerate([4, 3, 2]):
            cache = directory / f"{scene}-{band}-{size}-{bounds[0]:.1f}-{bounds[1]:.1f}.npy"
            if not cache.exists():
                print("Reading", scene, band, flush=True)
                values = crop(scene, band, bounds, size)
                np.save(cache, values)
            values = np.load(cache)
            data[:, :, i] = np.where(data[:, :, i] == 0, values, data[:, :, i])
    missing = (data == 0).any(axis=2)
    if np.mean(missing) > 0.0001:
        raise ValueError(f"{np.mean(missing):.2%} of {region['id']} missing")
    # The provider has already subtracted the -1000 offset of processing
    # baseline ≥04.00 (`earthsearch:boa_offset_applied` in each STAC item).
    # Subtracting it twice turns woodland black.
    # Compress highlights before quantisation to preserve detail on snow.
    rgb = data.astype(np.float32)*.0001
    y = rgb @ np.array([.243, .66, .097], np.float32)
    light = np.arcsinh(y*16.5)/np.arcsinh(18.)
    local = gaussian_filter(light, sigma=4.8)
    fine = light - gaussian_filter(light, sigma=1.05)
    detail = .235 * (light - local) + .25 * fine
    gray = .052 + .912 * light + detail
    colour = (rgb-y[:, :, None]) / (.075+y[:,:,None])
    result = gray[:, :, None]*(1. + np.clip(colour, -.65, .65)*.85)
    return Image.fromarray(np.uint8(np.clip(result*255, 0, 255)))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("data", type=Path, default=BASE / "tools/data", nargs="?")
    parser.add_argument("--only", choices=[m["id"] for m in MOUNTAINS])
    args = parser.parse_args()
    cache = args.data / "reflectance"
    cache.mkdir(parents=True, exist_ok=True)
    target = BASE / "public/earth/details"
    target.mkdir(parents=True, exist_ok=True)
    with rasterio.Env(GDAL_DISABLE_READDIR_ON_OPEN="EMPTY_DIR", GDAL_HTTP_TIMEOUT="45",
                      GDAL_HTTP_MULTIRANGE="SERIAL", CPL_VSIL_CURL_ALLOWED_EXTENSIONS=".tif",
                      GDAL_HTTP_MAX_RETRY=2, GDAL_HTTP_RETRY_DELAY=3):
        for region in MOUNTAINS:
            name = region["id"]
            if args.only and args.only != name:
                continue
            image = fetch(region, cache)
            dest = target / (name + ".webp")
            image.save(dest, format="WEBP", method=5, quality=82)
            print(name, dest.stat().st_size, flush=True)


if __name__ == "__main__":
    main()
