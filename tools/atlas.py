"""Compile the Natural Earth geometry and the Spanish gazetteer for the app."""

import itertools
import json
import math
import sys
from collections import Counter, defaultdict
from pathlib import Path

import numpy as np
import rasterio
import shapefile
import shapely as sh
from detail import Edge, by_country, detailed_ring, insert_enclaves, refine
from pyproj import Geod
from scipy.ndimage import uniform_filter1d
from shapely.geometry import LineString, shape

DATA = Path(sys.argv[1]) if len(sys.argv) > 1 else Path("tools/data")
OUT = Path(__file__).resolve().parents[1] / "public" / "atlas"
OUT.mkdir(exist_ok=True, parents=True)
GEO = Geod(ellps="WGS84")
VATICAN = shape(
    json.loads(Path(__file__).with_name("vat.geojson").read_text())["features"][0]["geometry"]
)
ORIGINS = {"c": "colonial", "h": "history", "p": "pact", "d": "conflict"}
REGIONS = dict(
    zip(
        [
            "Africa",
            "Europe",
            "Asia",
            "North America",
            "South America",
            "Oceania",
            "Antarctica",
            "Seven seas (open ocean)",
        ],
        [
            "África",
            "Europa",
            "Asia",
            "América del Norte",
            "América del Sur",
            "Oceanía",
            "Antártida",
            "Océanos",
        ],
    )
)
NAMES = {
    "SWZ": "Esuatini",
    "MMR": "Myanmar",
    "TWN": "Taiwán",
    "MAF": "San Martín (Francia)",
    "SXM": "Sint Maarten",
    "SAH": "Sáhara Occidental",
    "USA": "Estados Unidos",
    "COD": "R. D. del Congo",
    "COG": "República del Congo",
    "CYN": "Chipre del Norte",
    "USG": "Bahía de Guantánamo",
    "CNM": "Zona de separación de Chipre",
    "VIR": "Islas Vírgenes de EE. UU.",
    "PGA": "Islas Spratly",
    "BRI": "Isla Brasilera",
    "ESB": "Dhekelia",
    "MDA": "Moldavia",
    "ROU": "Rumanía",
    "SAU": "Arabia Saudí",
    "SDS": "Sudán del Sur",
    "CZE": "Chequia",
    "CSI": "Islas del mar del Coral",
    "UMI": "Islas menores de EE. UU.",
    "KAB": "Zona de Baikonur",
}
# The main landmass is the useful camera target for overseas territories.
# Span is the approximate width of the suggested framing, in km.
FRAMES = {
    "ESP": (-3.6, 40.1, 1200),
    "FRA": (2.4, 46.6, 1190),
    "NOR": (15.7, 64.7, 1870),
    "USA": (-98, 38.5, 4800),
    "CAN": (-101, 58.8, 4900),
    "RUS": (93, 61, 7900),
    "NZL": (172.8, -41, 1730),
    "FJI": (178, -17.9, 610),
    "CHL": (-71, -36.5, 4760),
    "ARG": (-65, -38.5, 4120),
    "JPN": (138, 37.4, 2430),
    "BRA": (-54, -11.2, 4700),
    "DNK": (10.2, 56.15, 436),
    "IDN": (118, -2.5, 5630),
    "MYS": (109, 4, 2360),
    "GBR": (-3.3, 54.4, 1290),
    "GRC": (23.1, 38.5, 870),
    "GRL": (-41, 72.5, 2900),
    "AUS": (134, -26.5, 4200),
    "ATA": (20, -89, 5800),
    "ITA": (12.4, 42, 1340),
    "CHN": (104, 35, 5300),
    "IND": (80, 21.3, 3700),
    "PHL": (122, 12.4, 1990),
    "MEX": (-102, 23.4, 3300),
    "PRT": (-8, 39.6, 670),
    "ECU": (-78.4, -1.7, 830),
    "NLD": (5.5, 52.2, 356),
    "PNG": (147, -6.5, 1610),
    "UKR": (31.3, 48.6, 1470),
    "ZAF": (25, -29, 1980),
    "COL": (-73, 3.9, 2030),
    "TUR": (35.3, 39, 1740),
    "ISR": (34.85, 31.3, 530),
    "KIR": (-157, 1.9, 600),
    "FSM": (153, 6.6, 2500),
    "GIB": (-5.347, 36.131, 13),
    "SGP": (103.83, 1.34, 61),
    "VAT": (12.452, 41.903, 6),
    "MDV": (73, 3.2, 950),
    "PSX": (35.2, 31.84, 232),
    "SRB": (20.8, 44, 525),
}


def save(name, value):
    out = OUT / (name + ".json")
    out.write_text(json.dumps(value, ensure_ascii=False, separators=(",", ":")) + "\n")
    print(out.name, out.stat().st_size, flush=True)


def layer(name):
    return shapefile.Reader(str(DATA / ("ne_10m_" + name)))


def encode(coords):
    """Delta coding in lon/lat order with 5 decimal places."""
    prev = [0, 0]
    out = []
    for point in coords:
        for i in [0, 1]:
            value = round(float(point[i]) * 100000)
            d = value - prev[i]
            prev[i] = value
            n = -2 * d - 1 if d < 0 else 2 * d
            while n >= 32:
                out.append(chr((n & 31) + 95))
                n >>= 5
            out.append(chr(n + 63))
    return "".join(out)


def boundary(ring, lookup, tolerance):
    points = detailed_ring(ring, lookup)
    simple = sh.Polygon(points).simplify(tolerance)
    # A detailed border can cross a highly generalized inlet at its mouth.
    # Resolve tiny loops before packing the ring at five decimal places.
    rounded = sh.Polygon(np.round(sh.get_coordinates(simple.exterior), 5))
    if not rounded.is_valid:
        clean = rounded.buffer(0)
        if clean.is_empty:
            return encode(ring.coords)
        rounded = max(sh.get_parts(clean), key=lambda p: p.area)
    return encode(rounded.exterior.coords)


def countries(edges):
    data = {}
    areas = {}
    lookup = by_country(edges)
    for rec, geo in [
        (f.record, shape(f.shape.__geo_interface__))
        for f in layer("admin_0_countries").iterShapeRecords()
    ]:
        code = rec.ADM0_A3
        polygons = sorted(sh.get_parts(geo), key=lambda p: p.area, reverse=True)
        a, b, c, d = polygons[0].bounds
        span = max(15, (d - b) * 111, (c - a) * 111 * math.cos(math.radians((d + b) / 2)))
        main = [(a + c) / 2, (b + d) / 2, span * 1.14]
        lon, lat, span = FRAMES.get(code, main)
        name = NAMES.get(code, rec.NAME_ES)
        aliases = sorted({rec.NAME_EN, rec.NAME_ES, rec.ADMIN, rec.ISO_A2_EH} - {name, "-99", ""})
        data[code] = {
            "name": name,
            "region": REGIONS[rec.CONTINENT],
            "lon": round(lon, 4),
            "lat": round(lat, 4),
            "span": round(span),
            "aliases": aliases,
        }
        parts = []
        for p in polygons:
            if p.area < 0.00004 and p != polygons[0]:
                continue

            # Use the same detailed enclave for point picking, the hole in Italy
            # and the frontier. Natural Earth shrinks it to a few vertices.
            tolerance = 0.00005 if code in ("BEL", "NLD", "DEU") else 0.004 if p.area > 1 else 0.00045
            rings = [boundary(p.exterior, lookup[code], tolerance)]
            for ring in p.interiors:
                if code == "ITA" and VATICAN.contains(sh.Polygon(ring).centroid):
                    rings.append(encode(VATICAN.exterior.coords))
                else:
                    rings.append(boundary(ring, lookup[code], tolerance))
            parts.append(rings)
        areas[code] = parts
    areas["VAT"] = [[encode(VATICAN.exterior.coords)]]
    insert_enclaves(areas, edges, encode)
    save("countries", data)
    save("areas", areas)
    return data


def notes():
    res = {}
    for line in Path(__file__).with_name("borders.psv").read_text().splitlines():
        if line.startswith("#") or not line:
            continue
        key, kind, study, note = line.split("|")
        assert key not in res, key
        res[key] = (kind, int(study) if study else None, note)
    return res


class Geography:
    def __init__(self):
        river_parts = []
        rivers = ("rivers_lake_centerlines", "rivers_europe", "rivers_north_america")
        for f in itertools.chain.from_iterable(layer(name).iterShapeRecords() for name in rivers):
            if f.shape.shapeType == shapefile.NULL or "Canal" in f.record.featurecla:
                continue
            for part in sh.get_parts(shape(f.shape.__geo_interface__)):
                x = sh.get_coordinates(part)
                for pos in range(0, len(x) - 1, 32):
                    river_parts.append(LineString(x[pos : pos + 33]))
        # Compare with the unsmoothed permanent reaches of World Data Bank
        # II. This is a proximity test only. All displayed border vertices
        # still come from the political layers. Omit canals and dry washes.
        for level in range(1, 5):
            source = DATA / "WDBII_shp" / "f" / f"WDBII_river_f_L0{level}"
            for river in shapefile.Reader(str(source)).iterShapes():
                for part in sh.get_parts(shape(river.__geo_interface__)):
                    x = sh.get_coordinates(part)
                    for pos in range(0, len(x) - 1, 32):
                        river_parts.append(LineString(x[pos : pos + 33]))
        self.water = sh.STRtree(
            river_parts + [shape(f.__geo_interface__) for f in layer("lakes").iterShapes()]
        )
        with rasterio.open(DATA / "etopo.tif") as src:
            self.z = src.read(1)

    def heights(self, coords, dy=0, dx=0):
        i = np.rint((90 - coords[:, 1]) * 60 - 0.5).astype("int32") + dy
        j = np.rint((180 + coords[:, 0]) * 60 - 0.5).astype("int32") + dx
        return self.z[i, j]

    def classify(self, key, kind, status, xy):
        # Trace (water/ridge/line) and origin (treaty, war, etc.) are separate.
        # Classify on a regular chain of samples before transferring to vertices.
        line = LineString(xy)
        pattern = kind[1:]
        lon, lat = xy.T
        mid = np.mean(lat)
        scale = math.cos(math.radians(mid))
        metric = np.array([111.32 * scale, 111.13])
        km = np.linalg.norm(np.diff(xy, axis=0) * metric, axis=1)
        chain = np.r_[0, np.cumsum(km)]
        coords = np.arange(0, chain[-1] + 1.6, 3.0)
        pts = np.column_stack([np.interp(coords, chain, a) for a in [lon, lat]])
        x, y = pts.T
        trace = np.full(len(pts), "other", dtype="U8")
        z = self.heights(pts)
        hi = np.maximum.reduce(
            [self.heights(pts, d, f) for d, f in [(3, 0), (0, 3), (-3, 0), (0, -3), (0, 0)]]
        )
        lo = np.minimum.reduce(
            [self.heights(pts, d, f) for d, f in [(4, 0), (0, 4), (-4, 0), (0, -4), (0, 0)]]
        )
        if pattern in ["u", "m"]:
            mountain = ((z > 620) & (hi - lo > 115)) | (z > 1450) | (hi - lo > 335)
            mountain = uniform_filter1d(mountain.astype(float), size=10, mode="nearest") >= 0.34
            if pattern == "m":
                mountain |= (z > 270) | (hi > 460)
            trace[mountain] = "ridge"
        # Aligned intervals can span multiple straight features. Constrain the
        # whole simplified chord, not each short source edge.
        simplified = sh.get_coordinates(line.simplify(0.009))
        distances = {tuple(p): d for p, d in zip(xy, chain)}
        dist = [distances[tuple(p)] for p in simplified]
        if line.is_closed:
            dist[0] = 0
        for a, b in itertools.pairwise(dist):
            if b - a > 56:
                trace[(coords >= a) & (coords <= b)] = "straight"
        if pattern == "s":
            trace[:] = "straight"
        elif pattern == "r":
            trace[:] = "water"
        else:
            hits = self.water.query(sh.points(pts), predicate="dwithin", distance=0.019)[0]
            iswater = np.zeros(len(pts))
            iswater[hits] = 1
            near = uniform_filter1d(iswater, size=8, mode="nearest") >= 0.64
            if chain[-1] < 6:
                near[:] = False
            trace[near] = "water"
        # Known changes in alignment, including portions that are too small
        # for the generalized Natural Earth centerline and the open-lake cases.
        if key == "CAN-USA":
            trace[(x < -140.8) | ((abs(y - 49) < 0.09) & (x <= -95))] = "straight"
            trace[(x > -95) & (x < -74.7)] = "water"
            trace[(x > -130.2) & (x < -123.4) & (y > 55)] = "ridge"
            trace[(x > -74.7) & (x < -71.5)] = "straight"
        if key == "MEX-USA":
            trace[x > -106.52] = "water"
            trace[(x < -106.52) & ~((x < -114.6) & (x > -114.85) & (y > 32.52))] = "straight"
        if key == "ARG-CHL":
            trace[(y > -45.6) & (trace == "other")] = "ridge"
            trace[y < -52.5] = "straight"
        if key == "ESP-FRA":
            trace[(x > -1.55) & (x < 3.15) & (y > 42.29) & (trace == "other")] = "ridge"
            if line.length < 0.23:
                trace[:] = "other"
        if key == "EGY-SDN":
            trace[abs(y - 22) < 0.055] = "straight"
        if key == "EGY-LBY":
            trace[y < 29.3] = "straight"
        if key == "IDN-PNG":
            trace[:] = np.where(abs(x - 141) < 0.045, "straight", "water")
        if key == "TZA-UGA":
            trace[abs(y + 1) < 0.06] = "straight"
        if key == "BGR-ROU":
            trace[x < 27.25] = "water"
        if key == "IRQ-KWT":
            # Wadi al-Batin is an intermittent dry valley.
            trace[trace == "water"] = "other"
        if key == "CRI-NIC":
            trace[x > -84.65] = "water"
        if key == "CHN-NPL":
            trace[:] = "ridge"
        if key == "CHN-PRK":
            trace[:] = np.where((x > 128.02) & (x < 128.26), "ridge", "water")
        if key == "CHN-RUS":
            trace[(x > 121.6) & (x < 134) & (y > 47.5)] = "water"
        if key == "POL-RUS":
            trace[:] = "straight"
        if key in [
            "KOR-PRK",
            "IND-PAK",
            "ISR-SYR",
            "ISR-PSX",
            "ISR-LBN",
            "MAR-SAH",
            "CNM-CYP",
            "CNM-CYN",
        ]:
            trace[:] = "other"
        if status == "control":
            trace[:] = "other"
        # Suppress small isolated estimates, esp. close river crossings.
        if chain[-1] > 100:
            for _ in range(2):
                splits = np.r_[0, np.where(trace[1:] != trace[:-1])[0] + 1, len(trace)]
                for a, b in itertools.pairwise(splits):
                    if b - a < 6 and b - a < len(trace):
                        trace[a:b] = trace[a - 1] if a else trace[b]
        # Retain short, identifiable transitions through smoothing.
        if key == "ESP-FRA":
            trace[(x < -1.751) & (y > 43.297)] = "water"
        if key == "ESP-PRT":
            # The international courses of the Águeda, Erjas and several
            # smaller tributaries are missing in the world-scale hydrography.
            # Approximate ends checked against MITECO's rios_comp_pfaf map.
            # Snap to this edition's own chain without replacing geometry.
            runs = [
                (-7.398, 37.169, -7.251, 37.961),
                (-6.959, 38.136, -6.969, 38.165),
                (-6.938, 38.208, -7.113, 38.207),
                (-7.146, 38.265, -7.170, 38.280),
                (-7.282, 38.420, -7.270, 38.618),
                (-7.105, 38.827, -7.044, 38.863),
                (-7.146, 39.112, -7.222, 39.195),
                (-7.308, 39.405, -7.018, 40.175),
                (-6.802, 40.679, -6.192, 41.573),
                (-6.555, 41.700, -6.519, 41.867),
                (-7.185, 41.973, -7.176, 41.917),
                (-7.392, 41.835, -7.426, 41.827),
                (-7.614, 41.837, -7.594, 41.880),
                (-8.168, 41.870, -8.163, 41.976),
                (-8.184, 42.067, -8.746, 41.965),
            ]
            for x1, y1, x2, y2 in runs:
                targets = np.array([[x1, y1], [x2, y2]])
                distance = np.linalg.norm((pts[None, :, :] - targets[:, None, :]) * metric, axis=2)
                if distance.min(axis=1).max() < 2:
                    a, b = sorted(distance.argmin(axis=1))
                    trace[a : b + 1] = "water"
        if key == "GRC-TUR":
            # The land salient of Karaağaç departs from the Evros at Edirne.
            trace[(y > 41.585) & (y < 41.67) & (x > 26.46)] = "other"
        if key == "ARE-OMN" and min(y) > 25.1 and max(y) < 25.44:
            trace[:] = "other"
        if key == "AFG-TJK":
            trace[(x > 73.78) | ((x > 73.59) & (y < 37.41))] = "ridge"
        if key == "ARM-TUR":
            trace[y > 40.77] = "ridge"
        if key == "DEU-POL":
            trace[(y > 53.2) & ((y < 53.7) | (y > 53.878))] = "other"
        if key == "BIH-SRB":
            trace[y < 43.87] = "other"
        if key == "IND-PAK" and status == "regular":
            trace[:] = "pact"
        if key == "EST-RUS":
            trace[y < 57.76] = "other"
        chosen = np.minimum(np.rint((chain[1:] + chain[:-1]) / 6).astype(int), len(trace) - 1)
        return trace[chosen]


def edges():
    features = []
    for i, f in enumerate(layer("admin_0_boundary_lines_land").iterShapeRecords()):
        r = f.record
        a, b = sorted([r.ADM0_A3_L, r.ADM0_A3_R])
        if a == b:
            continue
        # Water indicators are offshore stubs, except for Argentina/Uruguay
        # and the Johor Strait separation (listed as a water boundary).
        if r.TYPE == "Water Indicator" and i not in (3, 4, 13, 14):
            continue
        key = a + "-" + b
        # Natural Earth 5.1 repeats the Trancoso stretch as a separate
        # feature. It is already present in the longer line (record 513).
        if i == 512 and key == "ESP-PRT":
            continue
        status = "regular"
        if r.FEATURECLA.startswith("Disputed"):
            status = "disputed"
        if r.FEATURECLA.startswith(("Indefinite", "Indeterminant")):
            status = "approximate"
        if r.FEATURECLA.startswith(("Line of control", "Overlay", "Unrecognized")):
            status = "control"
        if i in (3, 13, 184, 427, 434):
            status = "special"
        for part in sh.get_parts(sh.line_merge(shape(f.shape.__geo_interface__))):
            if part.length < 0.00001:
                continue
            pts = sh.get_coordinates(part)
            if key == "ITA-VAT":
                pts = sh.get_coordinates(VATICAN.exterior)
            features.append(Edge(key, status, pts))
    features.append(
        Edge(
            "CAN-GRL",
            "approximate",
            np.array([[-66.475, 80.832], [-66.454, 80.828], [-66.421, 80.825], [-66.408, 80.822]]),
        )
    )
    refine(DATA, features)
    return features


def compile_borders(data, features):
    entries = notes()
    terrain = Geography()
    borders = defaultdict(list)
    for edge in features:
        borders[edge.pair].append(edge)
    assert set(borders) == set(entries), set(entries) ^ set(borders)
    packed = {}
    totals = Counter()
    for key in sorted(borders):
        kind, study, note = entries[key]
        a, b = key.split("-")
        assert a in data and b in data
        segments = []
        for edge in borders[key]:
            pts, status = edge.points, edge.status
            marks = terrain.classify(key, kind, status, pts)
            if edge.enclave:
                marks[:] = "other"
            splits = np.r_[0, np.where(marks[1:] != marks[:-1])[0] + 1, len(marks)]
            for start, end in itertools.pairwise(splits):
                s = pts[start : end + 1]
                km = GEO.line_length(*s.T) * 0.001
                if km < 0.01:
                    continue
                trace = str(marks[start])
                category = trace if trace != "other" else ORIGINS[kind[0]]
                if status == "control":
                    category = "conflict"
                totals[category] += km
                components = [category, status, round(km, 3), encode(s)]
                if edge.refined is not None:
                    components.append("lsib")
                if key == "ITA-VAT":
                    components.append("gb")
                if key == "CAN-GRL":
                    components.append("sketch")
                segments.append(components)
        segments.sort(key=lambda s: s[2], reverse=True)
        assert segments, key
        packed[key] = {"origin": ORIGINS[kind[0]], "note": note, "segments": segments}
        if study:
            packed[key]["study"] = study
    save("borders", packed)
    print(len(packed), "pairs", sum(len(p["segments"]) for p in packed.values()), "sections")
    print({k: round(v) for k, v in totals.items()})


if __name__ == "__main__":
    features = edges()
    compile_borders(countries(features), features)
