"""Prepare the rivers and the capitals for the simulated worlds.

Reads two Natural Earth layers and writes public/worlds/rivers.png and
tools/capitals.json. Then run tools/worlds.ts to calibrate the countries.
"""

import json
import sys
from pathlib import Path

import shapefile
from PIL import Image, ImageDraw

DATA = Path(sys.argv[1]) if len(sys.argv) > 1 else Path("tools/data")
ROOT = Path(__file__).resolve().parents[1]
W, H = 2048, 1024


def layer(name):
    return shapefile.Reader(str(next(DATA.rglob(name + ".shp"))), encoding="utf-8")


raster = Image.new("L", (W, H))
draw = ImageDraw.Draw(raster)
rivers = [r for r in layer("ne_10m_rivers_lake_centerlines").iterShapeRecords() if r.record["scalerank"] <= 7]
# The most important rivers are drawn last, on top of their tributaries.
for item in sorted(rivers, key=lambda r: -r.record["scalerank"]):
    value = round(255 * (1 - item.record["scalerank"] / 9))
    ends = [*item.shape.parts, len(item.shape.points)]
    for a, b in zip(ends, ends[1:]):
        line = [((x + 180) / 360 * W, (90 - y) / 180 * H) for x, y in item.shape.points[a:b]]
        if len(line) > 1:
            draw.line(line, fill=value, width=1)
out = ROOT / "public" / "worlds"
out.mkdir(exist_ok=True, parents=True)
raster.save(out / "rivers.png", optimize=True)

# The layer lists several capitals for some countries, or a former one.
CHOSEN = {
    "BDI": "Gitega",
    "BEN": "Porto-Novo",
    "CIV": "Yamoussoukro",
    "MMR": "Naypyidaw",
    "PRI": "San Juan",
    "PSX": "Ramallah",
    "SAH": "Laayoune",
    "TZA": "Dodoma",
    "ZAF": "Pretoria",
}
RENAMED = {"Nur-Sultán": "Astaná", "Agaña": "Hagåtña"}
# Codes that differ from those of the atlas.
SAME = {"SSD": "SDS"}
found = {}
for record in layer("ne_10m_populated_places").iterRecords():
    kind = record["FEATURECLA"]
    code = SAME.get(record["ADM0_A3"], record["ADM0_A3"])
    if record["NAME"] == "Laayoune":
        code = "SAH"
    chosen = CHOSEN.get(code) == record["NAME"]
    if not chosen and kind not in ("Admin-0 capital", "Admin-0 region capital"):
        continue
    rank = (chosen, kind == "Admin-0 capital", record["POP_MAX"])
    if code not in found or rank > found[code][0]:
        name = record["NAME_ES"] or record["NAME"]
        place = [RENAMED.get(name, name), round(record["LONGITUDE"], 3), round(record["LATITUDE"], 3)]
        found[code] = (rank, place)
missing = [code for code, name in CHOSEN.items() if not found[code][0][0]]
if missing:
    raise SystemExit(f"Capitals not found: {missing}")
capitals = {code: place for code, (_, place) in sorted(found.items())}
(ROOT / "tools" / "capitals.json").write_text(json.dumps(capitals, ensure_ascii=False, indent=0) + "\n")
print(len(rivers), "rivers and", len(capitals), "capitals")
