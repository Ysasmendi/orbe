"""Sample NOAA ETOPO along each Orbe path, in the same order as borders.json."""
import json
from pathlib import Path
import sys

import numpy as np
import rasterio
from scipy.ndimage import map_coordinates

ROOT = Path(__file__).resolve().parents[1]
DATA = Path(sys.argv[1]) if len(sys.argv) > 1 else Path("tools/data")


def decode(line):
    values = []
    v = shift = 0
    for ch in line:
        bits = ord(ch) - 63
        v |= (bits & 31) << shift
        if bits < 32:
            values.append(~(v >> 1) if v & 1 else v >> 1)
            v = shift = 0
        else:
            shift += 5
    assert not shift
    return np.cumsum(np.reshape(values, (-1, 2)), axis=0).T / 1e5


def profile(dem, segment):
    lon, lat = decode(segment[3])
    x, y = np.radians([lon, lat])
    h = np.sin(np.diff(y) / 2) ** 2 + np.sin(np.diff(x) / 2) ** 2 * np.cos(y[:-1]) * np.cos(y[1:])
    distances = np.cumsum(np.hstack(([0.], 2 * np.arcsin(np.sqrt(h)))))
    points = np.linspace(0, distances[-1], int(np.clip(np.ceil(segment[2] / 1.15), 4, 4200)) + 1)
    u = np.interp(points, distances, lon)
    v = np.interp(points, distances, lat)
    coords = [(90 - v) * dem.shape[0] / 180 - 0.5, (180 + u) * dem.shape[1] / 360 - 0.5]
    heights = map_coordinates(dem, coords, order=1, mode="nearest")
    # ETOPO includes bathymetry. On lakes, the profile is of the approximate
    # surface. The Dead Sea is below mean sea level and surrounds exposed land.
    heights = np.where((v > 29) & (v < 34) & (u > 34) & (u < 36.5), np.maximum(-430, heights),
                       np.where((v > 36) & (v < 48) & (u > 45) & (u < 55), np.maximum(-29, heights),
                                np.maximum(0, heights)))
    return np.round(heights).astype(int).tolist()


if __name__ == "__main__":
    with rasterio.open(DATA / "etopo.tif") as src:
        grid = src.read(1)
    atlas = ROOT / "public/atlas"
    borders = json.loads((atlas / "borders.json").read_text())
    lines = {k: [profile(grid, s) for s in b["segments"]] for k, b in borders.items()}
    text = json.dumps(lines, separators=(",", ":"))
    (atlas / "profiles.json").write_text(text + "\n")
    print(len(lines), "profiles", len(text), "bytes")
