"""Build the offline relief pyramid from ETOPO, MODIS reflectance and Natural Earth.
Run with `python tools/terrain.py DATA_DIR`. See tools/README.md for sources.
"""

import math
import sys
from pathlib import Path

import numpy as np
import rasterio
import shapefile
from PIL import Image, ImageFilter
from rasterio.features import rasterize
from rasterio.windows import Window
from scipy.ndimage import gaussian_filter, map_coordinates

DATA = Path(sys.argv[1]) if len(sys.argv) > 1 else Path("tools/data")
OUT = Path(__file__).resolve().parents[1] / "public" / "earth"
OUT.mkdir(exist_ok=True, parents=True)
W, H = 21600, 10800
SCALE = W / 360
Image.MAX_IMAGE_PIXELS = None
clip = lambda x: np.clip(x, 0, 1)


def mask():
    target = DATA / "land.tif"
    if target.exists():
        return
    layers = []
    for name, value in [("land", 1), ("lakes", 0)]:
        reader = shapefile.Reader(str(DATA / ("ne_10m_" + name)))
        layers.extend((s.__geo_interface__, value) for s in reader.iterShapes())
    tr = rasterio.transform.from_bounds(-180, -90, 180, 90, W, H)
    with rasterio.open(
        target,
        "w",
        driver="GTiff",
        width=W,
        height=H,
        count=1,
        dtype="uint8",
        transform=tr,
        compress="deflate",
    ) as dest:
        dest.write(rasterize(layers, out_shape=(H, W), transform=tr, dtype="uint8"), 1)


def column(src, x, y, w, h):
    # Longitudes wrap at the antimeridian
    if 0 <= x and x + w <= W:
        return src.read(window=Window(x, y, w, h))
    if x < 0:
        return np.concatenate([column(src, W + x, y, -x, h), column(src, 0, y, w + x, h)], axis=2)
    return np.concatenate([column(src, x, y, W - x, h), column(src, 0, y, w + x - W, h)], axis=2)


def relief(height, lon_scale, strength):
    # Exaggerate low relief but preserve detail at the summits
    dy, dx = np.gradient(height)
    dx = dx / lon_scale
    tilt = np.sqrt(dx * dx + dy * dy) * strength
    return (dy - dx) * strength / (1 + tilt * 0.72) - 0.16 * tilt / (1 + tilt)


def paint(rgb, z, land, lat):
    r, g, b = rgb.astype("float32")
    coslat = np.maximum(0.23, np.cos(lat * (np.pi / 180)))
    m = np.maximum(z, 0)
    # Biome pigments from MODIS, blended towards a cartographic palette.
    veg = clip((g - r + 4) / (r + g + 12) * 4.7)
    grass = clip((g - 38) / 84)
    sterile = clip((r - g + 6) / 40)
    v = clip((r * 0.49 + g * 0.42 + b * 0.09) / 175)
    sand = clip((r - 82) / 120) * sterile
    ice = clip((b - 139) / 86)
    snowline = 5180 - np.maximum(0, np.abs(lat) - 23) * 112
    snow = clip((m - np.maximum(360, snowline) + 620) / 1140)
    snow = np.maximum(snow, ice)
    snow = np.where(lat < -66, np.maximum(snow, 0.93), snow)
    land_color = [
        93 + 99 * v + sand * 44 - veg * (62 - 20 * grass),
        91 + 102 * v + veg * (9 + 14 * grass) - sterile * 11,
        45 + 77 * v + veg * (6 - 17 * grass) + 13 * sterile,
    ]
    # Sea floor tint, with a bright continental shelf and deep indigo trenches
    depths = np.array([0, 24, 100, 250, 650, 1600, 2900, 4400, 5600, 8200])
    ocean = np.array(
        [
            [43, 177, 190],
            [32, 150, 178],
            [24, 115, 157],
            [16, 88, 135],
            [12, 73, 125],
            [11, 60, 115],
            [9, 49, 100],
            [8, 37, 83],
            [7, 29, 69],
            [4, 20, 45],
        ]
    )
    low = gaussian_filter(z, 2.4)
    broad = gaussian_filter(z, 11)
    ridges = relief(m, coslat, 0.0040)
    med = relief(np.maximum(0, low), coslat, 0.0105)
    large = relief(np.maximum(0, broad), coslat, 0.021)
    shade = ridges * 0.38 + med * 0.31 + large * 0.245 + 0.10 * np.tanh((z - broad) / 420)
    depth = np.maximum(-z, 0)
    seashade = relief(z, coslat, 0.002) * 0.245 + relief(low, coslat, 0.0045) * 0.19
    seashade += relief(broad, coslat, 0.006) * 0.145 + 0.093 * np.tanh((z - broad) / 240)
    out = []
    for i, channel in enumerate(land_color):
        sea = np.interp(depth, depths, ocean[:, i]).astype("float32")
        sea += seashade * (0.32, 0.73, 1)[i] * np.minimum(112, depth * 0.1)
        # Keep alpine shadows cool
        rocky = clip((m - 900) / 2900) * (0.84 - sterile * 0.59)
        channel = channel * (1 - rocky) + (166, 145, 118)[i] * rocky
        channel += ((246, 249, 252)[i] - channel) * snow
        channel = channel * np.clip(1.0 + shade * (1.07, 1.0, 0.86)[i], 0.33, 1.65)
        if i == 2:
            channel += np.maximum(-shade, 0) * 28
        out.append(np.uint8(np.clip(np.where(land, channel, sea), 0, 255)))
    return np.stack(out)


def render():
    target = DATA / "pigments.tif"
    if target.exists():
        return
    mask()
    with (
        rasterio.open(DATA / "etopo.tif") as dem,
        rasterio.open(DATA / "land.tif") as land,
        rasterio.open(DATA / "july.jpg") as nasa,
        rasterio.open(
            DATA / "pigments.partial.tif",
            "w",
            driver="GTiff",
            width=W,
            height=H,
            count=4,
            dtype="uint8",
            tiled=True,
            blockxsize=256,
            blockysize=256,
            transform=dem.transform,
            crs="EPSG:4326",
        ) as dest,
    ):
        ci = rasterio.enums.ColorInterp
        dest.colorinterp = (ci.red, ci.green, ci.blue, ci.undefined)
        for y in range(0, H, 900):
            print("Painting", y, "/", H, flush=True)
            a, b = max(0, y - 48), min(H, y + 948)
            source = nasa.read(window=Window(0, a, W, b - a))
            source = np.pad(source, ((0, 0), (0, 0), (48, 48)), mode="wrap")
            lat = (90 - (np.arange(a, b, dtype="float32") + 0.5) / SCALE)[:, None]
            for x in range(0, W, 1800):
                rgb = source[:, :, x : x + 1896]
                z = column(dem, x - 48, a, 1896, b - a)[0]
                dry = column(land, x - 48, a, 1896, b - a)[0]
                color = paint(rgb, z, dry, lat)
                # Companded single-channel height. Water is rendered at mean sea level.
                height = np.uint8(np.sqrt(np.clip(z / 9000, 0, 1)) * 255 + 0.5)
                out = np.concatenate([color, height[None]])
                dest.write(out[:, y - a : y - a + 900, 48:-48], window=Window(x, y, 1800, 900))
    (DATA / "pigments.partial.tif").replace(target)


def webp(rgb, path, q):
    Image.fromarray(np.moveaxis(rgb, 0, -1)).save(path, quality=q, method=4)


def build():
    render()
    with rasterio.open(DATA / "pigments.tif") as src:
        for size, name, q in [(2048, "preview", 86), (5400, "globe", 93)]:
            rgb = src.read(
                [1, 2, 3], out_shape=(3, size // 2, size), resampling=rasterio.enums.Resampling.average
            )
            img = Image.fromarray(np.moveaxis(rgb, 0, -1))
            img = img.filter(ImageFilter.UnsharpMask(radius=1.1, percent=87, threshold=1))
            img.save(OUT / (name + ".webp"), quality=q, method=5)
        height = src.read(4, out_shape=(1024, 2048), resampling=rasterio.enums.Resampling.average)
        Image.fromarray(height).save(OUT / "height.webp", quality=96, method=5)
        if "--base-only" in sys.argv:
            return
        # Source tiles at zoom 5 (Mercator) with a 2px gutter per edge.
        tilepath = OUT / "tiles"
        tilepath.mkdir(exist_ok=True)
        for ty in range(32):
            print("Resampling row", ty, flush=True)
            phi = math.atan(math.sinh(math.pi * (1 - 2 * (ty + 0.5) / 32)))
            size = max(96, round(math.cos(phi) * 672 / 16) * 16)
            axis = (np.arange(-2, size + 2) + 0.5) / size
            lat = np.arctan(np.sinh(math.pi * (1 - 2 * (ty + axis) / 32)))
            sy = H * (0.5 - lat / math.pi) - 0.5
            top = int(sy[0]) - 2
            for tx in range(32):
                sx = (tx + axis) * W / 32 - 0.5
                left = math.floor(sx[0]) - 2
                data = column(src, left, top, math.ceil(sx[-1]) - left + 3, math.ceil(sy[-1]) - top + 3)
                grid = np.meshgrid(sy - top, sx - left, indexing="ij")
                result = np.stack([map_coordinates(c, grid, order=1) for c in data])
                webp(result[:3], tilepath / f"{tx}-{ty}.webp", 88)
                Image.fromarray(result[3]).save(tilepath / f"{tx}-{ty}-h.webp", quality=94, method=4)
    clouds = Image.open(DATA / "clouds.jpg").convert("L").resize((4096, 2048), Image.Resampling.LANCZOS)
    clouds.save(OUT / "clouds.webp", quality=87, method=5)


if __name__ == "__main__":
    build()
