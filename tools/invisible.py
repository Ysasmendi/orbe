"""Build the seven maps of invisible borders from their published sources.

Every source is drawn on one grid of cells, so that a colour and the line
around it always agree. The lines are traced from that grid and smoothed.
"""

import csv
import datetime
import glob
import json
import re
import sys
from collections import Counter, defaultdict
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
from zoneinfo import ZoneInfo

import numpy as np
import shapefile
import shapely
from PIL import Image
from rasterio.features import rasterize, sieve
from rasterio.transform import from_origin
from scipy.ndimage import distance_transform_edt, gaussian_filter, maximum_filter
from shapely.geometry import LineString, Polygon, shape

ROOT = Path(__file__).resolve().parents[1]
DATA = Path(sys.argv[1]) if len(sys.argv) > 1 else Path("tools/data")
OUT = ROOT / "public" / "invisible"
NAMES = json.loads((ROOT / "tools" / "invisible.json").read_text())
STEP = 0.025
W, H = 14400, 7200
WIDE = 4096
Image.MAX_IMAGE_PIXELS = None

LAT = 90 - (np.arange(H) + 0.5) * STEP
CELL = (6371.0088 * np.radians(STEP)) ** 2 * np.cos(np.radians(LAT))


def paint(shapes, dtype="uint16"):
    return rasterize(shapes, (H, W), transform=from_origin(-180, 90, STEP, STEP), dtype=dtype)


def decode(line):
    points, value, shift, delta, axis = [], 0, 0, [0, 0], 0
    for char in line:
        bits = ord(char) - 63
        value |= (bits & 31) << shift
        shift += 5
        if bits >= 32:
            continue
        delta[axis] += ~(value >> 1) if value & 1 else value >> 1
        if axis:
            points.append((delta[0] / 1e5, delta[1] / 1e5))
        axis ^= 1
        value = shift = 0
    return points


def encode(points):
    """The polyline format of the atlas, in thousandths of a degree."""
    text, last = [], (0, 0)
    for lon, lat in points:
        here = (round(lon * 1000), round(lat * 1000))
        for a, b in zip(here, last):
            value = (a - b) << 1 if a >= b else ~((a - b) << 1)
            while value >= 32:
                text.append(chr((32 | value & 31) + 63))
                value >>= 5
            text.append(chr(value + 63))
        last = here
    return "".join(text)


def en(kind, key):
    return NAMES["en"][kind].get(key) or NAMES[kind][key]


def nations():
    areas = json.loads((ROOT / "public/atlas/areas.json").read_text())
    codes = sorted(areas)
    shapes = []
    for i, code in enumerate(codes):
        for rings in areas[code]:
            rings = [decode(r) for r in rings]
            shapes.append((Polygon(rings[0], rings[1:]), i + 1))
    return codes, paint(shapes)


def spread(grid, km):
    """Give the cells around the coast the class of the closest one."""
    small = grid[::4, ::4]
    # Repeat the map on both sides, so that the date line is no edge.
    pad = small.shape[1] // 4
    wide = np.concatenate([small[:, -pad:], small, small[:, :pad]], axis=1)
    distance, (y, x) = distance_transform_edt(wide == 0, return_indices=True)
    near = wide[y, x]
    # Near the poles a cell is narrower. This keeps the reach generous there.
    near[distance * STEP * 4 * 111.2 > km] = 0
    near = near[:, pad:-pad].repeat(4, 0).repeat(4, 1)
    return np.where(grid == 0, near, grid)


def trace(grid, tolerance):
    """Lines between different classes, as (class, class, points)."""
    padded = np.concatenate([grid, grid[:, :1]], axis=1).astype(np.int32)
    chains = defaultdict(list)
    links = defaultdict(list)
    # A side between two columns runs down, one between two rows runs right.
    y, x = np.nonzero((padded[:, 1:] != padded[:, :-1]) & (padded[:, 1:] > 0) & (padded[:, :-1] > 0))
    a, b = padded[y, x], padded[y, x + 1]
    sides = [((x + 1) + y * (W + 1), (x + 1) + (y + 1) * (W + 1), a, b)]
    y, x = np.nonzero((grid[1:] != grid[:-1]) & (grid[1:] > 0) & (grid[:-1] > 0))
    a, b = grid[y, x].astype(np.int32), grid[y + 1, x].astype(np.int32)
    sides.append((x + (y + 1) * (W + 1), x + 1 + (y + 1) * (W + 1), a, b))
    start, end, a, b = (np.concatenate(part).tolist() for part in zip(*sides))
    pair = [(p, q) if p < q else (q, p) for p, q in zip(a, b)]
    for i, (p, q) in enumerate(zip(start, end)):
        links[p].append(i)
        links[q].append(i)

    def turn(node, key):
        """The only way on from a corner, or nothing where lines meet."""
        ways = links[node]
        return len(ways) == 2 and pair[ways[0]] == pair[ways[1]] == key

    used = bytearray(len(start))

    def walk(i, node):
        path = [node]
        while True:
            used[i] = 1
            node = end[i] if start[i] == node else start[i]
            path.append(node)
            if not turn(node, pair[i]):
                return path
            i = next((k for k in links[node] if not used[k]), -1)
            if i < 0:
                return path

    order = [n for n, ways in links.items() if not turn(n, pair[ways[0]])]
    for node in order + list(links):
        for i in links[node]:
            if not used[i]:
                chains[pair[i]].append(walk(i, node))
    lines = []
    for (p, q), paths in chains.items():
        for path in paths:
            corner = np.array([(n % (W + 1), n // (W + 1)) for n in path], float)
            middle = (corner[1:] + corner[:-1]) / 2
            points = np.concatenate([corner[:1], middle, corner[-1:]])
            line = LineString(points * [STEP, -STEP] + [-180, 90]).simplify(tolerance)
            lines.append((p, q, list(line.coords)))
    return lines


def length(points):
    p = np.radians(np.array(points))
    d = np.diff(p, axis=0)
    h = np.sin(d[:, 1] / 2) ** 2 + np.cos(p[1:, 1]) * np.cos(p[:-1, 1]) * np.sin(d[:, 0] / 2) ** 2
    return float(6371.0088 * 2 * np.arcsin(np.sqrt(h)).sum())


def spots(grid, count):
    """The roomiest place of every class, for its name, and its radius."""
    small = np.pad(grid[::8, ::8], 1)
    result = {}
    boxes = defaultdict(lambda: [9999, 9999, 0, 0])
    y, x = np.nonzero(small)
    k = small[y, x]
    order = np.argsort(k, kind="stable")
    k, y, x = k[order], y[order], x[order]
    values, first = np.unique(k, return_index=True)
    for value, lo, hi in zip(values, first, [*first[1:], len(k)]):
        ys, xs = y[lo:hi], x[lo:hi]
        # Rows are square cells only at the equator. Weigh the columns.
        y0, y1, x0, x1 = ys.min() - 1, ys.max() + 2, xs.min() - 1, xs.max() + 2
        part = small[y0:y1, x0:x1] == value
        lat = 90 - (y0 + np.arange(y1 - y0) - 0.5) * STEP * 8
        middle = np.cos(np.radians(np.clip(np.average(lat, weights=part.sum(1)), -80, 80)))
        d = distance_transform_edt(part, sampling=(1, middle))
        j, i = np.unravel_index(np.argmax(d), d.shape)
        result[int(value)] = (
            round(float((x0 + i - 0.5) * STEP * 8 - 180), 2),
            round(float(90 - (y0 + j - 0.5) * STEP * 8), 2),
            round(float(d[j, i] * STEP * 8 * 111.2)),
        )
    return result


def tones(count, lines, areas, colours=9):
    """Colours for neighbours to differ. Big classes choose first."""
    near = defaultdict(Counter)
    for p, q, points in lines:
        km = length(points)
        near[p][q] += km
        near[q][p] += km
    tone, uses = {}, Counter()
    for k in sorted(range(1, count + 1), key=lambda k: -areas[k]):
        taken = Counter()
        for other, km in near[k].items():
            if other in tone:
                taken[tone[other]] += km
        tone[k] = min(range(colours), key=lambda c: (taken[c], uses[c]))
        uses[tone[k]] += 1
    return tone


def publish(name, grid, classes, *, tolerance=0.02, minimum=40, patch=24, marine=None):
    """classes has a dictionary with a name for each class, from 1 on."""
    grid = sieve(grid.astype("int32"), patch).astype("uint16") if patch else grid
    codes, lands = NATIONS
    weights = np.broadcast_to(CELL[:, None], grid.shape)
    areas = np.bincount(grid.ravel(), weights.ravel(), len(classes) + 1)
    both = grid.astype(np.int64) * (len(codes) + 1) + lands
    shares = np.bincount(both.ravel(), weights.ravel(), (len(classes) + 1) * (len(codes) + 1))
    shares = shares.reshape(len(classes) + 1, -1)
    lines = trace(grid if marine is None else marine, tolerance)
    lines = [(p, q, pts) for p, q, pts in lines if length(pts) >= minimum]
    lines.sort(key=lambda line: (line[0], line[1]))
    places = spots(grid, len(classes))
    tone = tones(len(classes), lines, areas)
    result = []
    for k, entry in enumerate(classes, 1):
        lon, lat, room = places.get(k, (0, 0, 0))
        inside = [(codes[i - 1], shares[k, i]) for i in np.argsort(-shares[k, 1:]) + 1]
        total = shares[k, 1:].sum()
        # A sliver of a neighbour is usually two sources that disagree.
        inside = [[c, round(km)] for c, km in inside if km > max(400, total * 0.0008)]
        result.append(
            {**entry, "km2": round(areas[k]), "spot": [lon, lat, room], "tone": tone[k], "in": inside}
        )
    ratio = W / WIDE
    pick = lambda n: ((np.arange(n) + 0.5) * ratio).astype(int)
    full = spread(grid, 120)
    small = full[pick(WIDE // 2)][:, pick(WIDE)]
    assert small.max() < 256
    OUT.mkdir(exist_ok=True)
    Image.fromarray(small.astype("uint8")).save(OUT / f"{name}.png", optimize=True)
    text = json.dumps(
        {"classes": result, "lines": [[p, q, encode(pts)] for p, q, pts in lines]},
        ensure_ascii=False,
        separators=(",", ":"),
    )
    (OUT / f"{name}.json").write_text(text + "\n")
    km = sum(length(pts) for *_, pts in lines)
    print(name, len(classes), "clases", len(lines), "líneas", sum(len(p) for *_, p in lines), "puntos", round(km), "km",
          len(text) // 1000, "kB", (OUT / f"{name}.png").stat().st_size // 1000, "kB", flush=True)


def features(path):
    for f in json.loads(Path(path).read_text())["features"]:
        yield f["properties"], shape(f["geometry"])


def placas():
    parts, english = defaultdict(list), {}
    for p, g in features(DATA / "PB2002_plates.json"):
        parts[p["Code"]].append(g)
        english[p["Code"]] = p["PlateName"]
    codes = sorted(parts, key=lambda c: -sum(g.area for g in parts[c]))
    grid = paint([(g, k) for k, c in enumerate(codes, 1) for g in parts[c]])
    # Neighbouring plates leave hairline gaps at the date line and the pole.
    grid = spread_all(grid)
    publish("placas", grid, [{"name": NAMES["plates"][c], "en": english[c], "code": c} for c in codes], patch=0)


def spread_all(grid):
    _, (y, x) = distance_transform_edt(grid == 0, return_indices=True)
    return grid[y, x]


def vida():
    reader = shapefile.Reader(str(DATA / "eco" / "Ecoregions2017"), encoding="latin1")
    order = list(NAMES["realms"])
    shapes = []
    for s in reader.iterShapeRecords():
        realm = s.record["REALM"]
        if s.record["ECO_NAME"] == "Rock and Ice" or realm not in order:
            continue
        shapes.append((s.shape.__geo_interface__, order.index(realm) + 1))
    grid = paint(shapes)
    # The realms are separated by straits as well. Out at sea the line
    # runs halfway between both shores.
    wide = spread(grid, 420)
    publish("vida", grid, [{"name": NAMES["realms"][r], "en": r} for r in order], marine=wide, patch=200, tolerance=0.03, minimum=60)


def ocean(lon, lat):
    """The sea that a river mouth belongs to, by simple rules."""
    # The source counts the Caspian as a sea. Its water has no way out.
    if 46 < lon < 55.5 and 36.3 < lat < 48:
        return "Interior"
    if -5.5 < lon < 3.2 and 34.5 < lat < 42.8 or 3.2 <= lon < 42 and 29 < lat < 48.3 and not (lon > 32.3 and lat < 30.2):
        return "Mediterráneo"
    if lat > 66 and not (-30 < lon < 26) and not (-170 > lon) and not (lon < -30 and lon > -56 and lat < 70):
        return "Ártico"
    if 26 <= lon < 60 and lat > 62.5 or 60 < lon < 170 and lat > 66:
        return "Ártico"
    if -100 < lon < -64.5 and lat > 51 and not (lon > -66 and lat < 58):
        return "Ártico"
    if lon < -30:
        if lat > 48:
            return "Pacífico" if lon < -100 else "Atlántico"
        if -83 < lon < -77.3 and 6 < lat < 9.7:
            return "Pacífico" if lat < 9.03 else "Atlántico"
        divide = np.interp(lat, [-56, -52, -45, -20, 0, 6, 9, 11, 13, 14, 15.5, 17, 28, 33, 48],
                           [-68, -71.5, -71, -69, -78, -77, -83, -85, -86, -89, -92.5, -95.2, -104, -110, -115])
        return "Pacífico" if lon < divide else "Atlántico"
    if lon < 20 or lon < 32 and lat > 52:
        return "Atlántico"
    if lon < 95:
        return "Índico"
    if lat < -10 and lon < 146.5:
        return "Pacífico" if lat > -20 and lon > 130 else "Índico"
    if lat < 18 and lon < np.interp(lat, [-8.6, -6.5, -5.9, 1, 6, 9, 18], [117, 105, 104.5, 103.5, 100.3, 98.6, 99]):
        return "Índico"
    if -10 <= lat < -7.6 and lon < 125:
        return "Índico"
    return "Pacífico"


def read_basins(path):
    rows = []
    for p, g in features(path):
        if p["level"] == 6:
            rows.append((p["HYBAS_ID"], p["NEXT_SINK"], p["ENDO"], shapely.to_wkb(g)))
    return rows


def cuencas():
    files = sorted(glob.glob(str(DATA / "basins" / "*" / "*.geojson")))
    with ProcessPoolExecutor() as pool:
        rows = [(a, b, c, shapely.from_wkb(g)) for part in pool.map(read_basins, files) for a, b, c, g in part]
    sink = {}
    for own, _, endo, g in rows:
        mouth = g.representative_point()
        sink[own] = "Interior" if endo else ocean(mouth.x, mouth.y)
    big = list(NAMES["basins"])
    seas = list(NAMES["rest"])
    index = {int(k): i for i, k in enumerate(big, 1)}
    shapes = []
    for own, down, endo, g in rows:
        k = index.get(down) or len(big) + 1 + seas.index(sink.get(down, "Interior" if endo else sink[own]))
        shapes.append((g, k))
    classes = [{"name": NAMES["basins"][k], "en": en("basins", k), "sea": sink[int(k)]} for k in big]
    classes += [{"name": NAMES["rest"][s], "en": en("rest", s), "sea": s, "rest": 1} for s in seas]
    publish("cuencas", paint(shapes), classes, tolerance=0.025, minimum=60, patch=300)


def climas():
    # Beck et al. at 0.05 degrees, 1 to 30 in the order of their legend.
    raw = np.array(Image.open(DATA / "koppen-1991-2020.png"))
    order = list(NAMES["climates"])
    legend = "Af Am Aw BWh BWk BSh BSk Cs Cs Cs Cw Cw Cw Cf Cf Cf Ds Ds Ds Ds Dw Dw Dw Dw Df Df Df Df ET EF".split()
    table = np.array([0] + [order.index(c) + 1 for c in legend], "uint16")
    grid = table[raw]
    # Mountains break the map into crumbs. Let every cell follow the ones
    # around it, some 15 km across.
    best = np.zeros(grid.shape, "float32")
    smooth = np.zeros_like(grid)
    for k in range(1, len(order) + 1):
        vote = gaussian_filter((grid == k).astype("float32"), 1.6, mode=("nearest", "wrap"))
        ahead = vote > best
        smooth[ahead] = k
        best[ahead] = vote[ahead]
    smooth[grid == 0] = 0
    smooth = sieve(smooth.astype("int32"), 90, mask=grid > 0).astype("uint16")
    classes = [{"name": NAMES["climates"][c], "en": en("climates", c), "code": c} for c in order]
    publish("climas", smooth.repeat(2, 0).repeat(2, 1), classes, tolerance=0.035, minimum=120, patch=0)


SKIP = {"Unclassifiable", "Bookkeeping", "Unattested", "Pidgin", "Speech Register", "Mixed Language", "Sign Language"}


def lenguas():
    rows = [(p["title"], g) for p, g in features(DATA / "families.geojson") if p["title"] not in SKIP]
    rows.sort(key=lambda row: -row[1].area)
    kept = [name for name, _ in rows[:200]]
    kept += [name for name, _ in rows[200:] if name in NAMES["families"]]
    index = {name: k for k, name in enumerate(kept, 1)}
    # The widest first, so that a small language inside stays visible.
    grid = paint([(g, index.get(name, len(kept) + 1)) for name, g in rows])
    classes = [{"name": NAMES["families"].get(name, name), "en": NAMES["en"]["families"].get(name, name)} for name in kept]
    publish("lenguas", grid, [*classes, {"name": "Otras familias pequeñas", "en": "Other small families", "rest": 1}], tolerance=0.025, minimum=50, patch=60)


def offset(zone, month):
    moment = datetime.datetime(2027, month, 15, 12, tzinfo=ZoneInfo(zone))
    return int(moment.utcoffset().total_seconds() // 60)


def horas():
    rows = []
    for p, g in features(DATA / "combined-with-oceans.json"):
        zone = p["tzid"]
        january, july = offset(zone, 1), offset(zone, 7)
        rows.append((min(january, july), january != july, zone.startswith("Etc/"), g))
    hours = sorted({r[0] for r in rows})
    # Land on top of the bands of the open sea.
    rows.sort(key=lambda row: not row[2])
    grid = spread_all(paint([(g, hours.index(minutes) + 1) for minutes, _, _, g in rows]))
    def label(m):
        text = f"UTC{'−' if m < 0 else '+'}{abs(m) // 60}" + (f":{abs(m) % 60:02}" if m % 60 else "")
        return "UTC" if not m else text
    publish("horas", grid, [{"name": label(m), "minutes": m} for m in hours], patch=0, minimum=20)


def mares():
    names = json.loads((ROOT / "public/atlas/countries.json").read_text())
    # The codes that the atlas writes in another way.
    other = {"PSE": "PSX", "SSD": "SDS", "ESH": "SAH"}
    title = lambda code: names[code]["name"]
    rows, order, info = [], [], {}
    land = NATIONS[1] > 0
    def put(key, entry, g, rank):
        if key not in info:
            info[key] = entry
            order.append(key)
        rows.append((rank, g, key))
    for p, g in features(DATA / "EEZ_land_union_v4_202410.json"):
        kind = p["POL_TYPE"]
        if kind == "Landlocked country":
            continue
        codes = [other.get(p[f"ISO_SOV{i}"], p[f"ISO_SOV{i}"]) for i in (1, 2, 3) if p[f"ISO_SOV{i}"]]
        if not codes:
            # Antarctica has no recognised sovereign.
            continue
        if kind == "Union EEZ and country":
            put(codes[0], {"name": title(codes[0]), "code": codes[0]}, g, 0)
        else:
            state = "disputed" if kind == "Overlapping claim" else "joint"
            who = [title(c) for c in codes]
            put(p["UNION"], {"name": " / ".join(who), "state": state, "claim": codes, "label": p["UNION"]}, g, 1)
    index = {key: k for k, key in enumerate(order, 1)}
    rows.sort(key=lambda row: row[0])
    grid = paint([(g, index[key]) for _, g, key in rows])
    # The open sea has a class of its own, so that the outer limit is drawn.
    sea = grid.copy()
    sea[(grid == 0) & ~land] = len(order) + 1
    sea[land] = 0
    lakes = paint([(s.__geo_interface__, 1) for s in shapefile.Reader(str(DATA / "ne_10m_land.zip")).iterShapes()], "uint8")
    sea[lakes > 0] = 0
    classes = [info[k] for k in order] + [{"name": "Alta mar", "en": "High seas", "rest": 1}]
    publish("mares", sea, classes, tolerance=0.02, minimum=30, patch=40)


if __name__ == "__main__":
    NATIONS = nations()
    for work in (placas, vida, cuencas, climas, lenguas, horas, mares):
        if len(sys.argv) < 3 or work.__name__ in sys.argv[2:]:
            work()
