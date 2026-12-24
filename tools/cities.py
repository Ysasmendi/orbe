"""Prepare the names of towns that a visitor can type when making a story.

Reads the populated places of Natural Earth and writes public/atlas/cities.json.
Each row is [name, other name, country, longitude, latitude, rank]. The most
important towns have the lowest rank and come first.
"""

import json
import sys
from pathlib import Path

import shapefile

DATA = Path(sys.argv[1]) if len(sys.argv) > 1 else Path("tools/data")
ROOT = Path(__file__).resolve().parents[1]
SOURCE = next(DATA.rglob("ne_10m_populated_places.shp"))
# Codes that differ from those of the atlas.
SAME = {"SSD": "SDS"}
RENAMED = {"Nur-Sultán": "Astaná", "Agaña": "Hagåtña", "Ciudad Cebú": "Cebú"}

known = json.loads((ROOT / "public" / "atlas" / "countries.json").read_text())
rows = []
for record in shapefile.Reader(str(SOURCE), encoding="utf-8").iterRecords():
    code = SAME.get(record["ADM0_A3"], record["ADM0_A3"])
    name = record["NAME_ES"] or record["NAME"]
    name = RENAMED.get(name, name)
    other = record["NAME"] if record["NAME"] != name else ""
    place = [round(record["LONGITUDE"], 3), round(record["LATITUDE"], 3)]
    row = [name, other, code if code in known else "", *place, record["SCALERANK"]]
    rows.append((record["SCALERANK"], -record["POP_MAX"], name, row))
rows.sort(key=lambda r: r[:3])
text = ",\n".join(json.dumps(r[3], ensure_ascii=False, separators=(",", ":")) for r in rows)
(ROOT / "public" / "atlas" / "cities.json").write_text("[\n" + text + "\n]\n")
print(len(rows), "towns")
