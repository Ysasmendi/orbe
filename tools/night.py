"""Build the night lights, the star catalogue and the Milky Way.

Run with `python tools/night.py DATA_DIR`. The five monthly composites are read
from their overviews on AWS, so only a small part of each file is downloaded.
DATA_DIR needs stars.8.json and mw.json from d3-celestial 0.7.35.
"""

import json
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
import rasterio
from PIL import Image
from rasterio.features import rasterize
from rasterio.windows import Window
from scipy.ndimage import gaussian_filter, percentile_filter, zoom

DATA = Path(sys.argv[1]) if len(sys.argv) > 1 else Path("tools/data")
OUT = Path(__file__).resolve().parents[1] / "public" / "earth"
SOURCE = "/vsicurl/https://globalnightlight.s3.amazonaws.com/composites/"
MONTHS = [
    "npp_202409_ops/DNB_npp_20240901-20240930",
    "j01_202410_ops/DNB_j01_20241001-20241031",
    "npp_202411_ops/DNB_npp_20241101-20241130",
    "j01_202502_ops/DNB_j01_20250201-20250228",
    "j01_202503_ops/DNB_j01_20250301-20250331",
]
W, H = 5400, 2700


def month(name):
    """Average radiance on a 1/30 degree grid, from 75° N to 65° S."""
    target = DATA / (name.split("/")[1] + ".npy")
    if target.exists():
        return np.load(target)
    result = np.zeros((4200, 10800), "float32")
    for row in range(0, 4200, 350):
        with rasterio.open(SOURCE + name + "_global_ecm-slcorr_v10_ops.avg_rade9.tif", overview_level=1) as src:
            part = src.read(1, window=Window(0, row * 2, 21600, 700))
        part = np.nan_to_num(part).clip(0)
        result[row : row + 350] = part.reshape(350, 2, 10800, 2).mean((1, 3))
    np.save(target, result)
    return result


def lights():
    with ThreadPoolExecutor(5) as pool:
        months = list(pool.map(month, MONTHS))
    # The median drops auroras, fires and flares that last a single month.
    radiance = np.median(np.stack(months), 0)
    radiance = radiance.reshape(2100, 2, W, 2).mean((1, 3))
    # Moonlit snow and airglow leave a faint, wide background. Lamps do not.
    coarse = radiance.reshape(210, 10, W // 10, 10).mean((1, 3))
    floor = percentile_filter(coarse, 35, size=(9, 25), mode="nearest")
    floor = zoom(gaussian_filter(floor, 3, mode=("nearest", "wrap")), 10, order=1)
    signal = np.maximum(0, radiance - 0.4 - floor * 1.75)
    level = np.clip(signal / 75, 0, 1) ** 0.42
    image = np.zeros((H, W), "uint8")
    image[450 // 2 : 450 // 2 + 2100] = np.uint8(np.round(level * 255))
    Image.fromarray(image).convert("RGB").save(OUT / "night.webp", quality=78, method=6)


def stars():
    """Six bytes for each star: right ascension, declination, magnitude, colour."""
    rows = []
    for star in json.loads((DATA / "stars.8.json").read_text())["features"]:
        lon, lat = star["geometry"]["coordinates"]
        magnitude = star["properties"]["mag"]
        if magnitude > 6.9:
            continue
        try:
            colour = float(star["properties"]["bv"])
        except ValueError:
            colour = 0.5
        rows.append((magnitude, lon % 360, lat, colour))
    rows.sort()
    table = np.zeros(len(rows), dtype=[("ra", "<u2"), ("dec", "<i2"), ("mag", "u1"), ("bv", "u1")])
    values = np.array(rows)
    table["mag"] = np.round((values[:, 0] + 2) * 25)
    table["ra"] = np.round(values[:, 1] / 360 * 65536).astype(int) % 65536
    table["dec"] = np.round(values[:, 2] / 90 * 32767)
    table["bv"] = np.round((np.clip(values[:, 3], -0.4, 2) + 0.4) * 100)
    (OUT / "stars.bin").write_bytes(table.tobytes())
    print(len(rows), "stars")


def flat(ra, dec):
    """Stereographic plane around the north galactic pole.

    The Milky Way goes all the way round the sky. On this plane its outlines are
    plain rings, with no seam to cut them.
    """
    ra, dec = np.radians(ra), np.radians(dec)
    pole, node, tilt = np.radians([192.85948, 32.93192, 27.12825])
    sine = np.sin(dec) * np.sin(tilt) + np.cos(dec) * np.cos(tilt) * np.cos(ra - pole)
    lon = node + np.arctan2(
        np.sin(dec) * np.cos(tilt) - np.cos(dec) * np.sin(tilt) * np.cos(ra - pole),
        np.cos(dec) * np.sin(ra - pole),
    )
    radius = np.sqrt((1 - sine) / np.maximum(1 + sine, 1e-6))
    return radius * np.cos(lon), radius * np.sin(lon)


def milky_way():
    w, h = 2048, 1024
    size, reach = 4096, 3
    transform = rasterio.transform.from_bounds(-reach, -reach, reach, reach, size, size)
    lat, lon = np.meshgrid(90 - (np.arange(h) + 0.5) * 180 / h, (np.arange(w) + 0.5) * 360 / w - 180, indexing="ij")
    u, v = flat(lon, lat)
    column = np.clip((u + reach) / (2 * reach) * size, 0, size - 1).astype(int)
    row = np.clip((reach - v) / (2 * reach) * size, 0, size - 1).astype(int)
    rng = np.random.default_rng(1609)
    total = np.zeros((h, w), "float32")
    for feature, weight in zip(json.loads((DATA / "mw.json").read_text())["features"], [0.2, 0.2, 0.22, 0.24, 0.3]):
        plane = np.zeros((size, size), "uint8")
        for polygon in feature["geometry"]["coordinates"]:
            for ring in polygon:
                line = np.column_stack(flat(*np.array(ring, "float64").T))
                plane ^= rasterize([{"type": "Polygon", "coordinates": [line]}], out_shape=(size, size), transform=transform, dtype="uint8")
        total += weight * plane[row, column]
    noise = np.zeros((h, w), "float32")
    for sigma, weight in [(40, 0.5), (16, 0.42), (6, 0.3), (2.2, 0.2)]:
        field = gaussian_filter(rng.standard_normal((h, w)), sigma, mode=("nearest", "wrap"))
        noise += weight * field / field.std()
    # The outlines come from observation. The grain inside them is invented.
    glow = gaussian_filter(total, 9, mode=("nearest", "wrap")) * 0.6 + gaussian_filter(total, 2.2) * 0.4
    dust = np.clip(1 + 0.3 * noise, 0.25, 1.9)
    level = np.clip(glow * dust, 0, 1.4) / 1.4
    warm = np.clip(gaussian_filter(np.maximum(total - 0.5, 0), 14) * 1.6, 0, 1)
    rgb = level[..., None] * (np.array([178, 200, 246]) * (1 - warm[..., None]) + np.array([255, 224, 190]) * warm[..., None])
    Image.fromarray(np.uint8(np.clip(rgb, 0, 255))).save(OUT / "galaxy.webp", quality=74, method=6)


if __name__ == "__main__":
    stars()
    milky_way()
    lights()
