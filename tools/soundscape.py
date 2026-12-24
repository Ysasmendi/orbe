"""Summarize each place for the live score and its ambience.

Reads the globe texture and the Holocene volcanoes that Orbe already ships,
plus the largest lakes of Natural Earth, and writes public/music/lugares.webp, a lossless grid of a quarter of a degree:
red = vegetation, green = bare dry ground, blue = sea (0-60) or land (64-255),
rising near an active volcano. The colours describe a texture adapted from
MODIS, so they are a guide to the sound and not a land cover map.
"""

import json
import sys
from pathlib import Path

import numpy as np
import shapefile
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter

ROOT = Path(__file__).resolve().parents[1]
DATA = Path(sys.argv[1]) if len(sys.argv) > 1 else Path("tools/data")
W, H = 1440, 720


def smooth(lo, hi, x):
    t = np.clip((x - lo) / (hi - lo), 0, 1)
    return t * t * (3 - 2 * t)


picture = Image.open(ROOT / "public/earth/globe.webp").convert("RGB")
r, g, b = np.moveaxis(np.asarray(picture.resize((W, H), Image.Resampling.BOX), dtype=float), 2, 0)
height = Image.open(ROOT / "public/earth/height.webp").convert("RGB").resize((W, H), Image.Resampling.BOX)
km = 9 * (np.asarray(height, dtype=float)[..., 0] / 255) ** 2
# Shaded snow is blue as well. Water is dark, and below the high plateaus
# unless it is as deep a blue as the largest lakes.
sea = (b > np.maximum(r, g) * 1.12) & (r < 95) & ((km < 1) | (b > r * 1.9))
lakes = Image.new("L", (W, H))
draw = ImageDraw.Draw(lakes)
for item in shapefile.Reader(str(next(DATA.rglob("ne_10m_lakes.shp"))), encoding="utf-8").iterShapeRecords():
    if item.record["scalerank"] > 1:
        continue
    ends = [*item.shape.parts, len(item.shape.points)]
    # The first ring of every large lake is its shore. Skip the islands.
    draw.polygon([((x + 180) / 360 * W, (90 - y) / 180 * H) for x, y in item.shape.points[: ends[1]]], fill=1)
sea |= np.asarray(lakes) > 0
white = smooth(165, 205, np.minimum(np.minimum(r, g), b))
excess = (g - r) / (g + r + 1)
green = np.where(sea, 0, smooth(-0.03, 0.2, excess) * (1 - white))
dry = np.where(sea, 0, smooth(0.0, 0.07, -excess) * smooth(95, 150, r) * (1 - white))


def soft(field):
    """Blur over land only, so that coasts keep their own vegetation."""
    land = gaussian_filter((~sea).astype(float), 1.5, mode=("nearest", "wrap"))
    return np.where(sea, 0, gaussian_filter(field, 1.5, mode=("nearest", "wrap")) / np.maximum(land, 1e-6))


lat, lon = np.meshgrid(90 - (np.arange(H) + 0.5) / H * 180, (np.arange(W) + 0.5) / W * 360 - 180, indexing="ij")
volcano = np.zeros((H, W))
for item in json.loads((ROOT / "public/layers/active.json").read_text()):
    dx = ((lon - item["lon"] + 180) % 360 - 180) * np.cos(np.radians(lat))
    km = np.hypot(dx, lat - item["lat"]) * 111.2
    volcano = np.maximum(volcano, 1 - smooth(15, 75, km))


def steps(field, lo, hi, n=15):
    return np.round(lo + np.round(np.clip(field, 0, 1) * n) / n * (hi - lo)).astype("uint8")


out = np.dstack(
    [steps(soft(green), 0, 255), steps(soft(dry), 0, 255), np.where(sea, steps(volcano, 0, 60), steps(volcano, 64, 255))]
)
path = ROOT / "public/music/lugares.webp"
Image.fromarray(out).save(path, lossless=True, quality=100, method=6)
print(path, path.stat().st_size, "bytes")
