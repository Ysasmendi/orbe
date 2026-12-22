"""Refine matching Natural Earth lines with Large Scale International Boundaries.

Natural Earth controls the list of neighbours, segments and disputed status.
LSIB is a second, more detailed source for the shape of well-matched lines.
Keep coastlines from the same world layer as the original countries.
"""

import itertools
from collections import defaultdict
from dataclasses import dataclass
from math import cos, radians

import numpy as np
import shapefile
import shapely as sh
from scipy.spatial import cKDTree
from shapely.geometry import LineString, shape
from shapely.ops import substring

LSIB = "DoS_LSIB_v11_4_24Feb2025"
ALIAS = {"GUF": "FRA", "SSD": "SDS", "XKS": "KOS"}
ENCLAVES = {"BEL-NLD", "BEL-DEU", "CHE-DEU", "CHE-ITA"}


@dataclass
class Edge:
    pair: str
    status: str
    old: np.ndarray
    refined: np.ndarray | None = None
    enclave: bool = False

    @property
    def points(self):
        return self.refined if self.refined is not None else self.old


def detailed_lines(directory):
    features = defaultdict(list)
    for f in shapefile.Reader(str(directory / "data" / LSIB)).iterShapeRecords():
        record = f.record
        a, b = [ALIAS.get(c, c) for c in (record.CC1_GENC3, record.CC2_GENC3)]
        if record.RANK != "1" or record.STATUS != "International Boundary":
            continue
        key = "-".join(sorted((a, b)))
        for g in sh.get_parts(sh.line_merge(shape(f.shape.__geo_interface__))):
            tol = min(0.00006 if key in ["BEL-NLD", "BEL-DEU"] else 0.00046, g.length / 2600)
            simple = g.simplify(tol, preserve_topology=False)
            if not simple.is_simple:
                simple = g.simplify(tol, preserve_topology=True)
            if not simple.is_empty:
                features[key].append(simple)
    return features


def agrees(old, new):
    # A whole line can have nearly identical endpoints yet take a very
    # different course. Check both directions on a chain sampled every ~2 km.
    if not 0.58 * old.length < new.length < old.length * 2.7:
        return False
    scale = np.array([111 * cos(radians(old.centroid.y)), 111])
    a, b = [sh.get_coordinates(g.segmentize(0.018)) * scale for g in (old, new)]
    for src, dst in ((a, b), (b, a)):
        d, _ = cKDTree(src).query(dst)
        if max(d) > 14 or np.quantile(d, 0.95) > 7:
            return False
    return True


def match(old, options):
    results = []
    for line in options:
        if line.is_closed != old.is_closed:
            continue
        if line.is_closed:
            distance = sh.Polygon(old).centroid.distance(sh.Polygon(line).centroid)
            if distance < 0.04 and agrees(old, line):
                results.append((distance, line))
            continue
        if old.length < 0.009 or line.length < old.length * 0.58:
            continue
        ends = sh.get_point(old, [0, -1])
        if max(sh.distance(ends, line)) > 0.14:
            continue
        a, b = line.project(ends)
        if abs(a - b) < 0.22 * old.length:
            continue
        # Prefer actual LSIB junctions when they correspond. A section
        # that ends partway along another line is clipped to its endpoints.
        if a > b:
            a, b = line.length - a, line.length - b
            line = sh.reverse(line)
        if a < min(0.078, old.length * 0.28):
            a = 0
        if line.length - b < min(0.078, old.length * 0.28):
            b = line.length
        piece = line if a == 0 and b == line.length else substring(line, a, b)
        if agrees(old, piece):
            results.append((sum(sh.distance(ends, sh.get_point(piece, [0, -1]))), piece))
    if results:
        return sh.get_coordinates(min(results, key=lambda result: result[0])[1])


def node(p):
    return round(float(p[0]) * 100000), round(float(p[1]) * 100000)


def join_endpoints(edges):
    # A tripoint must stay a tripoint even where only one or two of the
    # incident borders have more detailed replacements.
    nodes = defaultdict(list)
    for edge in edges:
        if np.array_equal(edge.old[0], edge.old[-1]):
            continue
        for i in [0, -1]:
            nodes[node(edge.old[i])].append((edge, i))
    for group in nodes.values():
        if len(group) < 2:
            continue
        points = np.array([edge.points[i] for edge, i in group])
        if np.max(np.ptp(points, axis=0)) < 0.00001:
            continue
        anchor = group[0][0].old[group[0][1]]
        for edge, i in group:
            if edge.refined is None:
                continue
            pts = edge.refined if i == 0 else edge.refined[::-1]
            delta = anchor - pts[0]
            # Use straight-line distance so both banks of a tight meander
            # move together. Distance along the path can fold a loop over.
            dist = np.linalg.norm(pts - pts[0], axis=1)
            d = min(dist[-1] * 0.45, 3 * np.linalg.norm(delta))
            if d > 0:
                pts += np.clip(1 - dist / d, 0, 1)[:, None] * delta


def refine(directory, edges):
    detail = detailed_lines(directory)
    for edge in edges:
        if edge.status != "regular" or edge.pair == "ITA-VAT":
            continue
        edge.refined = match(LineString(edge.old), detail[edge.pair])
    # The short Zambezi crossing separates two real tripoints which the
    # generalized layer joins into a single four-way junction.
    junction = sh.get_coordinates(detail["BWA-ZMB"][0])
    west, east = sorted([junction[0], junction[-1]], key=lambda point: point[0])
    for edge in edges:
        if edge.pair not in ["BWA-NAM", "NAM-ZMB", "BWA-ZWE", "ZMB-ZWE"]:
            continue
        point = west if "NAM" in edge.pair else east
        for i in (0, -1):
            if np.linalg.norm(edge.old[i] - point) < 0.015:
                edge.old[i] = point
                edge.points[i] = point
    edges.append(Edge("BWA-ZMB", "regular", junction, junction))
    for pair in sorted(ENCLAVES):
        for g in detail[pair]:
            if g.is_closed:
                coordinates = sh.get_coordinates(g)
                edges.append(Edge(pair, "regular", coordinates, coordinates, enclave=True))
    join_endpoints(edges)
    print(
        "LSIB:",
        len({e.pair for e in edges if e.refined is not None}),
        "pairs,",
        sum(len(e.points) for e in edges),
        "vertices",
        flush=True,
    )


def update_ring(ring, edges):
    """Replace chains shared by country outlines and border polylines.

    Find the old run through exact shared vertices. This avoids assigning a
    replacement to the wrong side of a peninsula or a nearby island.
    """
    coords = sh.get_coordinates(ring)[:-1]
    n = len(coords)
    indices = {node(xy): i for i, xy in enumerate(coords)}
    edits = []
    for edge in edges:
        old = edge.old
        replacement = edge.points
        matches = [(j, indices[q]) for j, xy in enumerate(old) if (q := node(xy)) in indices]
        if len(matches) < 2:
            continue
        if np.array_equal(old[0], old[-1]):
            if len(matches) > 0.82 * n:
                return edge.points
            continue
        # The two shores of the Saint Lawrence, for example, are separate
        # Canadian polygons. Match just the run on the current shore.
        if len(matches) < len(old) * 0.8 and len(old) > 3:
            first, last = matches[0][0], matches[-1][0]
            if len(matches) < max(8, (last - first + 1) * 0.9):
                continue
            old = old[first : last + 1]
            replacement = match(LineString(old), [LineString(replacement)])
            if replacement is None:
                continue
            matches = [(j - first, index) for j, index in matches]
        # Moving forward on the country ring can mean following the
        # international boundary in either direction.
        steps = [(b[1] - a[1]) % n for a, b in itertools.pairwise(matches)]
        forward = sum(1 if s < n / 2 else -1 for s in steps) > 0
        j, a = matches[0]
        k, b = matches[-1]
        if not forward:
            a, b = b, a
            replacement = replacement[::-1]
        # Only reach past a matched vertex to include an unmatched endpoint
        # if the next original vertex is closer to it.
        old = old if forward else old[::-1]
        start_missing = j > 0 if forward else k < len(old) - 1
        end_missing = k < len(old) - 1 if forward else j > 0
        if start_missing and np.linalg.norm(coords[a - 1] - old[0]) < np.linalg.norm(coords[a] - old[0]):
            a = (a - 1) % n
        if end_missing and np.linalg.norm(coords[(b + 1) % n] - old[-1]) < np.linalg.norm(
            coords[b] - old[-1]
        ):
            b = (b + 1) % n
        count = (b - a) % n
        if count > 0 and count < 1.6 * len(old):
            edits.append((a, count, replacement))
    if not edits:
        return sh.get_coordinates(ring)
    # Start the cyclic ring at the first replacement and emit each shared
    # junction once. Incompatible, overlapping edits are skipped.
    start = edits[0][0]
    coords = np.roll(coords, -start, axis=0)
    edits.sort(key=lambda e: ((e[0] - start) % n, -e[1]))
    pieces = []
    cursor = 0
    for pos, length, line in edits:
        pos = (pos - start) % n
        if pos < cursor or pos + length > n:
            continue
        pieces.extend([coords[cursor:pos], line[:-1]])
        cursor = pos + length
        if cursor < n:
            coords[cursor] = line[-1]
    pieces.append(coords[cursor:])
    result = np.concatenate(pieces)
    return np.vstack([result, result[0]])


def by_country(edges):
    index = defaultdict(lambda: defaultdict(list))
    for edge in edges:
        if edge.refined is None or edge.enclave:
            continue
        # At least one of five distributed vertices must lie on the ring.
        probes = np.linspace(0, len(edge.old) - 1, 7, dtype=int)
        for code in edge.pair.split("-"):
            for q in set(map(node, edge.old[probes])):
                index[code][q].append(edge)
    return index


def insert_enclaves(areas, edges, encode):
    for pair in sorted(ENCLAVES):
        islands = [sh.Polygon(edge.points) for edge in edges if edge.enclave and edge.pair == pair]
        # All are surrounded by the first country except at Baarle.
        # Close that mainland boundary on the Belgian side to distinguish
        # the small outlying Dutch parcel from its Belgian neighbours.
        if pair == "BEL-NLD":
            mainland = max(
                (edge for edge in edges if edge.pair == pair and not edge.enclave),
                key=lambda edge: LineString(edge.points).length,
            ).points
            south = sh.Polygon([*mainland, (mainland[-1][0], 49), (mainland[0][0], 49)]).buffer(0)
        a, b = pair.split("-")
        for island in islands:
            if any(other.contains(island) for other in islands if other is not island):
                continue
            host, owner = a, b
            if pair == "BEL-NLD" and not south.contains(island):
                host, owner = b, a
            outer = encode(island.exterior.coords)
            areas[host][0].append(outer)
            polygon = [outer]
            for inner in islands:
                if inner is not island and island.contains(inner):
                    hole = encode(inner.exterior.coords)
                    areas[host].append([hole])
                    polygon.append(hole)
            areas[owner].append(polygon)


def detailed_ring(ring, index):
    possible = {}
    for p in ring.coords:
        for edge in index.get(node(p), ()):
            possible[id(edge)] = edge
    if not possible:
        return sh.get_coordinates(ring)
    return update_ring(ring, possible.values())
