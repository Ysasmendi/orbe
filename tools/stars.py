"""Create the deterministic deep-sky background for the planetarium."""

from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates

OUT = Path(__file__).resolve().parents[1] / "public" / "earth"
OUT.mkdir(exist_ok=True, parents=True)
W, H = 3000, 1900
rng = np.random.default_rng(31179)
y, x = np.mgrid[0:H, 0:W].astype("float32")
x = (x - W / 2) / H
y = (y - H / 2) / H


def fbm(scale, decay=0.63, octaves=7):
    n = np.zeros((H, W), dtype="float32")
    for i in range(octaves):
        m = np.ceil(scale).astype(int)
        field = rng.standard_normal((m + 3, 2 * m + 3), dtype="float32")
        n += decay**i * map_coordinates(field, [(y + 0.5) * scale + 1, (x + 1) * scale + 1], order=1)
        scale *= 2.0
    return n


dust = fbm(4, 0.74, 8)
mist = fbm(2.4, 0.74, 9)
clouds = fbm(15, 0.78, 7)
d = y + 0.44 * x + 0.018 * dust + 0.012 * mist
haze = np.exp(-np.power(d / 0.102, 2) * 0.5)
gas = np.maximum(0, (0.72 + 0.35 * mist + 0.24 * dust + 0.12 * clouds))
galaxy = (haze * 0.7 + 0.24 * np.exp(-((d / 0.27) ** 2))) * gas
dark = np.minimum(0.71, np.exp(-(((d + 0.015 * clouds) / 0.027) ** 2)) * (0.55 + 0.16 * dust))
galaxy *= 1 - dark
intensity = np.maximum(0, 0.35 * mist + 0.29 * dust + 0.68)
sky = (
    np.array([3, 6, 13], dtype="float32")[None, None, :]
    + intensity[:, :, None] * [1, 2.4, 4.2]
    + galaxy[:, :, None] * [14.5, 23, 37]
)
sky += np.maximum(0, 0.28 * dust + 0.38 * mist - 0.1)[:, :, None] * [2, 1.3, 4.5]

# Unresolved stars in the plane of the galaxy
stars = np.zeros((H, W), dtype="float32")
for count, strength in [(260000, 10), (44000, 27), (16000, 59), (4200, 93)]:
    xx = rng.integers(0, W, count)
    yy = rng.integers(0, H, count)
    glint = (0.23 + galaxy[yy, xx] * 1.3) * rng.uniform(0.4, 1.6, count)
    np.add.at(stars, (yy, xx), glint * strength)
stars = gaussian_filter(stars, 0.46)
sky += stars[:, :, None] * [0.78, 0.85, 1]
palette = np.array(
    [
        [0.66, 0.84, 1],
        [0.80, 0.92, 1],
        [0.98, 0.97, 0.92],
        [1, 0.85, 0.67],
        [1, 0.95, 0.8],
        [0.71, 0.82, 1],
    ]
)
dy, dx = np.mgrid[-16:17, -16:17]
for i in range(5100):
    xx = rng.integers(16, W - 16)
    yy = rng.integers(16, H - 16)
    s = rng.power(0.36)
    tint = palette[rng.integers(len(palette))]
    radius = 0.38 + 0.66 * s**3
    dist2 = (dx + rng.random() - 0.5) ** 2 + (dy + rng.random() - 0.5) ** 2
    lum = (0.42 + 0.75 * s) * rng.uniform(0.54, 1.2)
    if i < 62:
        radius += 0.28
        lum = 1.6
    points = lum * (
        np.exp(-dist2 / (2 * radius * radius)) * 205 + np.exp(-dist2 / (19 * radius * radius)) * 25
    )
    if i < 62:
        points += 12 * (np.exp(-abs(dx)) + np.exp(-abs(dy))) * np.exp(-dist2 / 100)
    sky[yy - 16 : yy + 17, xx - 16 : xx + 17] += tint * points[:, :, None]
img = Image.fromarray(np.uint8(np.clip(sky, 0, 255)))
img.save(OUT / "sky.webp", quality=94, method=5)
