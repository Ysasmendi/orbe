"""Named natural features for travel and lookup. No labels are drawn on Earth."""

import json
import math
import re
import sys
import unicodedata
from pathlib import Path

import shapefile
import shapely as sh
from shapely.geometry import shape

DATA = Path(sys.argv[1]) if len(sys.argv) > 1 else Path("tools/data")
OUT = Path(__file__).resolve().parents[1] / "public" / "atlas"
OUT.mkdir(exist_ok=True, parents=True)

KINDS = {
    "mountain": "Cumbre",
    "cape": "Cabo",
    "waterfall": "Catarata",
    "pass": "Paso de montaña",
    "island": "Isla",
    "island group": "Archipiélago",
    "range/mtn": "Cordillera",
    "plateau": "Meseta",
    "desert": "Desierto",
    "pen/cape": "Península",
    "coast": "Costa",
    "plain": "Llanura",
    "delta": "Delta",
    "peninsula": "Península",
    "basin": "Cuenca",
    "valley": "Valle",
    "lowland": "Llanura",
    "tundra": "Tundra",
    "isthmus": "Istmo",
    "wetlands": "Humedal",
    "gorge": "Garganta",
    "foothills": "Sierra",
    "depression": "Depresión",
    "lake": "Lago",
    "alkaline lake": "Lago",
    "river": "Río",
    "river (intermittent)": "Río",
    "sea": "Mar",
    "gulf": "Golfo",
    "bay": "Bahía",
    "strait": "Estrecho",
    "sound": "Brazo de mar",
    "channel": "Canal",
    "lagoon": "Laguna",
    "fjord": "Fiordo",
    "ocean": "Océano",
    "reef": "Arrecife",
    "inlet": "Ensenada",
}
# Widely recognized summit and panorama centres. Longitudes precede latitudes.
CENTRES = {
    "Everest": (86.9250, 27.9881),
    "K2": (76.5133, 35.8814),
    "Mont Blanc": (6.8652, 45.8326),
    "Pico Aneto": (0.6566, 42.6322),
    "Mulhacén": (-3.3114, 37.0534),
    "Teide": (-16.6423, 28.2724),
    "Cervino": (7.6586, 45.9764),
    "Monte Fuji": (138.7274, 35.3606),
    "Aconcagua": (-70.0108, -32.6532),
    "Kilimanjaro": (37.3556, -3.0674),
    "Denali": (-151.0074, 63.0695),
    "Monte Elbrus": (42.4378, 43.355),
    "Cataratas Victoria": (25.856, -17.925),
    "Cataratas del Iguazú": (-54.436, -25.695),
    "Cataratas del Niágara": (-79.075, 43.078),
    "Gran Cañón": (-112.1, 36.1),
    "Océano Atlántico": (-39, 7),
    "Océano Pacífico": (-153, 4),
    "Océano Antártico": (0, -65),
    "Océano Índico": (78, -17),
    "Océano Ártico": (20, 89.7),
}
NAMES = {
    "cascades Victòria": "Cataratas Victoria",
    "Sahara": "Sáhara",
    "Cordillera de Los Andes": "Cordillera de los Andes",
    "Mediterráneo": "Mar Mediterráneo",
    "Cero Raya": "Cerro Raya",
    "Gran barrera de coral": "Gran Barrera de Coral",
}
LAYERS = [
    "geography_regions_elevation_points",
    "geography_regions_points",
    "geography_regions_polys",
    "rivers_lake_centerlines",
    "lakes",
    "geography_marine_polys",
]


def norm(name):
    return "".join(k for k in unicodedata.normalize("NFD", name.lower()) if k.isalnum())


def layer(name):
    return shapefile.Reader(str(DATA / ("ne_10m_" + name)))


def title(name):
    name = " ".join(name.split()).strip(".")
    name = NAMES.get(name, name)
    if name.isupper() and len(name) > 5:
        name = name.title()
    return name[:1].upper() + name[1:]


def region(geometry):
    # Centre a meandering river on its course, and an island chain on its
    # largest part when the envelope would cross the antimeridian.
    geom = geometry
    if "LineString" in geom.geom_type:
        geom = sh.line_merge(geom)
        line = max(sh.get_parts(geom), key=lambda obj: obj.length)
        focus = line.interpolate(0.5, normalized=True)
    else:
        if geom.bounds[2] - geom.bounds[0] > 175:
            geom = max(sh.get_parts(geom), key=lambda obj: obj.area)
        focus = geom.centroid
        if not geom.contains(focus):
            focus = geom.representative_point()
    a, b, c, d = geom.bounds
    size = 111.2 * max((c - a) * math.cos(math.radians(focus.y)), d - b)
    return focus.x, focus.y, size


nations = list(layer("admin_0_countries").iterShapeRecords())
bodies = sh.STRtree([shape(r.shape.__geo_interface__) for r in nations])
places = {}
for layer_id, source in enumerate(LAYERS):
    for i, feature in enumerate(layer(source).iterShapeRecords()):
        record = {k.lower(): v for k, v in feature.record.as_dict().items()}
        raw = record["featurecla"].lower()
        kind = KINDS.get(raw)
        if not kind or not record["name_es"]:
            continue
        if source == "geography_marine_polys" and kind == "Río":
            continue
        if source == "geography_regions_elevation_points" and kind == "Meseta":
            continue
        name = title(record["name_es"])
        if kind == "Río" and re.search(r"\bcanal\b", name, re.IGNORECASE):
            continue
        if kind == "Lago" and (
            record.get("dam_name")
            or re.search(
                r"\b(?:presa|reservoir|dam|embalse)\b",
                name + " " + record.get("name_en", ""),
                re.IGNORECASE,
            )
        ):
            continue
        if len(name) < 2 or re.match(r"^Q\d+$", name):
            continue
        geom = shape(feature.shape.__geo_interface__)
        if geom.is_empty:
            continue
        lon, lat, span = region(geom)
        if name in CENTRES:
            lon, lat = CENTRES[name]
        if kind == "Océano":
            span = 7450
        if not (-180 <= lon <= 180 and -90 <= lat <= 90):
            continue
        territory = ""
        if kind not in ["Mar", "Océano", "Golfo", "Bahía", "Estrecho", "Brazo de mar", "Arrecife"]:
            hits = bodies.query(sh.Point(lon, lat), predicate="within")
            if len(hits):
                territory = nations[int(hits[0])].record.ADM0_A3
        alt = next(
            (
                str(a)
                for a in [record.get("name_en"), record.get("name"), record.get("name_alt")]
                if a and norm(str(a)) != norm(name)
            ),
            "",
        )
        alt = title(alt)
        qid = record.get("wikidataid", "").lower()
        key = qid if re.fullmatch(r"q\d+", qid) else f"f{layer_id}-{i}"
        rank = record["scalerank"]
        if key in places and places[key][1] >= span:
            continue
        limit = 700 if kind == "Río" else 6600 if kind != "Océano" else 7450
        minimum = 42 if kind in ("Cumbre", "Catarata", "Paso de montaña") else 65
        view = round(max(minimum, min(limit, span * 1.14)))
        places[key] = [rank, span, [name, kind, round(lon, 4), round(lat, 4), view, territory, alt]]

ordered = sorted(places.items(), key=lambda i: (i[1][0], -i[1][1], i[0]))
seen = set()
destinations = {}
for key, (_, _, info) in ordered:
    signature = (norm(info[0]), info[1], info[5])
    if signature in seen:
        continue
    seen.add(signature)
    destinations[key] = info
out = OUT / "landscapes.json"
out.write_text(json.dumps(destinations, ensure_ascii=False, separators=(",", ":")) + "\n")
print(out.name, len(destinations), "landscapes", out.stat().st_size, "bytes")
