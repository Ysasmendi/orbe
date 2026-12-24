"""Build the tables of the thematic maps: who ruled, what each court professed,
which house was on the throne, how each country was governed, its wealth, its
people and the shape of the land.

python tools/themes.py /path/to/inputs

Inputs, none of them in the repository:
  vdem.csv              V-Dem 16, country and year
  maddison.csv          Maddison Project Database 2023: ISO, year, gdppc, pop
  cshapes_2_gw.topojson CShapes 2.0
  factbook.json/        The World Factbook as JSON, one folder for each region

What was read and judged by a person is in tools/themes/*.psv.
"""

import csv
import html
import json
import math
import re
import sys
from collections import defaultdict
from pathlib import Path

import numpy as np
from PIL import Image
from rasterio.features import rasterize
from rasterio.transform import from_origin
from scipy.ndimage import gaussian_filter, maximum_filter, minimum_filter
from shapely.geometry import Polygon

ROOT = Path(__file__).resolve().parents[1]
DATA = Path(sys.argv[1]) if len(sys.argv) > 1 else Path("tools/data")
HAND = ROOT / "tools" / "themes"
OUT = ROOT / "public" / "themes"
YEARS = sorted(
    int(p.stem[5:]) for p in (ROOT / "public/layers").glob("time-*.json") if "eeuu" not in p.stem
)
TODAY = 2026
#: Where the codes of the atlas are not the usual ones.
ATLAS = {"SSD": "SDS", "ESH": "SAH", "XKX": "KOS", "PSE": "PSX"}


def rows(name):
    for line in (HAND / name).read_text().splitlines():
        if line and not line.startswith("#"):
            yield line.split("|")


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


def ring_area(ring):
    total = 0
    for (a, b), (c, d) in zip(ring, ring[1:] + ring[:1]):
        total += math.radians(c - a) * (math.sin(math.radians(b)) + math.sin(math.radians(d))) / 2
    return abs(total) * 6371.0088**2


def areas(polygons):
    return sum(ring_area(decode(p[0])) - sum(ring_area(decode(h)) for h in p[1:]) for p in polygons)


def number(text):
    try:
        value = float(text)
    except (TypeError, ValueError):
        return None
    return None if math.isnan(value) else value


# ---------------------------------------------------------------- V-Dem

FIELDS = (
    "country_name country_text_id year COWcode v2x_regime v2x_polyarchy v2ex_hosw v2expathhs "
    "v2x_ex_military v2psparban v2psparban_ord v2exnamhos v2extithos e_boix_regime"
).split()
CROWNS = re.compile(
    r"\b(king|queen|emperor|empress|sultan|shah|emir|amir|khan|prince|tsar|czar|duke|pope|imam|sheikh|negus|mikado)\b",
    re.I,
)


def read_vdem():
    table, codes = {}, {}
    with open(DATA / "vdem.csv", newline="") as file:
        for row in csv.DictReader(file):
            year = int(float(row["year"]))
            table[row["country_text_id"], year] = row
            if number(row["COWcode"]):
                codes[int(float(row["COWcode"]))] = row["country_text_id"]
    return table, codes


#: Countries that share the British monarch, whose governor V-Dem lists as head of state.
CROWN = {
    "CAN": 9999, "AUS": 9999, "NZL": 9999, "JAM": 9999, "PNG": 9999, "SLB": 9999, "IRL": 1937, "ZAF": 1960,
    "LKA": 1971, "MLT": 1973, "MUS": 1991, "FJI": 1986, "TTO": 1975, "GUY": 1969, "GHA": 1959, "NGA": 1962,
    "SLE": 1970, "GMB": 1969, "KEN": 1963, "UGA": 1962, "BRB": 2020,
}


def government(row, crowned):
    """One of a few kinds. The thresholds are a choice of Orbe."""
    year = int(float(row["year"]))
    regime, open_vote = number(row["v2x_regime"]), number(row["v2x_polyarchy"])
    path = number(row["v2expathhs"])
    if path is None and open_vote is None or path == 1:
        return None
    if year <= CROWN.get(row["country_text_id"], 0):
        return "mopa"
    if crowned or path in (3, 4) or CROWNS.search(row["v2extithos"] or ""):
        power = number(row["v2ex_hosw"])
        if power is None:
            return "mon"
        free = (regime or 0) >= 2 or (open_vote or 0) >= 0.2
        return "mopa" if power <= 0.5 and free else "mon"
    if year >= 1900 and (path == 5 or (number(row["v2x_ex_military"]) or 0) >= 0.5) and (regime or 0) < 2:
        return "mil"
    if year >= 1900 and number(row["v2psparban_ord"]) == 0:
        return "uni"
    if regime is None:
        return "dem" if number(row["e_boix_regime"]) == 1 or (open_vote or 0) >= 0.5 else "aut"
    return "dem" if regime >= 2 else "aut"


def ruler(row):
    name = re.sub(r"\s*[\[(\"“].*?[\])\"”]", "", row["v2exnamhos"] or "").strip()
    return name if name and "olleg" not in name and "acan" not in name else None


# ---------------------------------------------------------------- Maddison


def read_maddison():
    wealth, people = defaultdict(dict), defaultdict(dict)
    with open(DATA / "maddison.csv", newline="") as file:
        for row in csv.DictReader(file):
            for table, key in ((wealth, "gdppc"), (people, "pop")):
                if number(row[key]):
                    table[row["ISO"]][int(float(row["year"]))] = number(row[key])
    return wealth, people


def close(series, year, reach=5):
    """The figure of the nearest year with one, and that year."""
    near = min(series, key=lambda y: (abs(y - year), y), default=None)
    return (series[near], near) if near is not None and abs(near - year) <= reach else None


# ---------------------------------------------------------------- The World Factbook

FAMILIES = [
    ("nada", r"^(?!other).*\b(none|no religion|unaffil\w*|athei\w*|agnost\w*|non-?believers?|nonbeliev\w*)"),
    (
        "cristo",
        r"christ|catholic|protest|evangel|orthodox|anglic|pentec|adventist|methodist|baptist|lutheran|jehovah"
        r"|apostolic|calvin|reform|kimbang|saio|awakening|salutis|assembl|nazarene|\bmana\b|universal kingdom"
        r"|congreg|presbyt|church|latter",
    ),
    ("islam", r"muslim|islam|bektashi"),
    ("hindu", r"hindu"),
    ("budista", r"buddh"),
    ("judia", r"jew"),
    ("sinto", r"shinto"),
]
BRANCH = {"suni": "islam", "chii": "islam", "islam": "islam", "ninguna": "nada"} | {
    key: "cristo" for key in "catolica protestante ortodoxa miafisita cristiana".split()
}
COUNTRY = {
    "Burma": "MMR", "DRC": "COD", "Congo (Brazzaville)": "COG", "Côte d'Ivoire": "CIV", "Cabo Verde": "CPV",
    "Russia": "RUS", "South Korea": "KOR", "Laos": "LAO", "The Gambia": "GMB", "The Bahamas": "BHS",
    "Kosovo": "KOS", "West Bank": "PSX", "Turkey (Turkiye)": "TUR", "Turkey": "TUR",
    "Federated States of Micronesia": "FSM", "The Dominican": "DOM", "Sao Tome and Principe": "STP",
    "Holy See (Vatican City)": "VAT", "Brunei": "BRN", "Syria": "SYR", "Iran": "IRN", "Czechia": "CZE",
}


def parts(text):
    """The items of a list, without what is said in brackets about each."""
    depth, word = 0, ""
    for char in text:
        if char in "([":
            depth += 1
        elif char in ")]":
            depth -= 1
        elif char in ",;" and not depth:
            yield word
            word = ""
        elif not depth:
            word += char
    yield word


def read_factbook():
    import pycountry

    found = {}
    for path in sorted((DATA / "factbook.json").glob("*/*.json")):
        page = json.loads(path.read_text())
        text = page.get("People and Society", {}).get("Religions", {}).get("text")
        names = page.get("Government", {}).get("Country name", {})
        name = html.unescape(names.get("conventional short form", {}).get("text", ""))
        if name == "none":
            name = html.unescape(names["conventional long form"]["text"])
        if not text or not name:
            continue
        code = COUNTRY.get(name)
        if not code:
            try:
                code = pycountry.countries.lookup(name).alpha_3
            except LookupError:
                continue
        text = html.unescape(re.sub(r"<br>.*", "", text))
        shares = defaultdict(float)
        for part in parts(text.split("less than 1")[0]):
            value = re.search(r"(\d*\.?\d+)\s*(?:-\s*(\d+\.?\d*))?", part)
            if not value or "<" in part or "spirit" in part.lower():
                continue
            share = (float(value[1]) + float(value[2])) / 2 if value[2] else float(value[1])
            family = next((k for k, words in FAMILIES if re.search(words, part.lower())), None)
            if family:
                shares[family] += share
        when = re.search(r"\((\d{4})[^)]*\)\s*$", text.strip())
        found[ATLAS.get(code, code)] = dict(shares), int(when[1]) if when else None
    return found


# ---------------------------------------------------------------- CShapes


def read_cshapes(history):
    """For each year of the maps, the territories by name."""
    raw = json.loads((DATA / "cshapes_2_gw.topojson").read_text())
    shapes = [g["properties"] for g in next(iter(raw["objects"].values()))["geometries"]]
    table = defaultdict(dict)
    for year in YEARS:
        if year < 1886:
            continue
        day = f"{year}-06-01" if year == 1914 else f"{year}-12-31"
        for p in shapes:
            if p["start"] <= day <= p["end"]:
                table[year][history.label(p["country_name"], year)] = p
    return table


# ---------------------------------------------------------------- The shape of the land

W, H = 2048, 1024


def terrain(today):
    """Six kinds of ground, from the height and from how much it changes."""
    red = np.asarray(Image.open(ROOT / "public/earth/height.webp").convert("RGB"))[..., 0]
    height = (red / 255.0) ** 2 * 9000
    ground = gaussian_filter(height, 0.7, mode=("nearest", "wrap"))
    # A cell is some 20 km wide. Look at the ones around it.
    relief = maximum_filter(ground, 3, mode=("nearest", "wrap")) - minimum_filter(
        ground, 3, mode=("nearest", "wrap")
    )
    level = gaussian_filter(height, 1.6, mode=("nearest", "wrap"))
    kind = np.select(
        [(relief >= 600) & (level >= 2500), relief >= 450, level >= 900, relief >= 170, level >= 250],
        [6, 5, 4, 3, 2],
        1,
    ).astype("uint8")
    # Take away the specks: the most common kind around each cell wins.
    votes = np.stack([gaussian_filter((kind == k).astype("float32"), 1.1, mode=("nearest", "wrap")) for k in range(1, 7)])
    kind = (votes.argmax(0) + 1).astype("uint8")
    Image.fromarray(kind).save(OUT / "terreno.png", optimize=True)
    lat = np.radians(90 - (np.arange(H) + 0.5) * 180 / H)
    weight = np.broadcast_to(np.cos(lat)[:, None], (H, W))
    where = from_origin(-180, 90, 360 / W, 180 / H)
    land = {}
    for code, polygons in today.items():
        shapes = [Polygon(decode(p[0]), [decode(h) for h in p[1:]]) for p in polygons]
        mask = rasterize(shapes, (H, W), transform=where, all_touched=True, dtype="uint8") > 0
        land[code] = np.bincount(kind[mask], weights=weight[mask], minlength=7)[1:]
    total = sum(land.values())
    share = lambda v: [round(float(x) / float(v.sum()), 3) for x in v]
    return {"world": share(total), "countries": {c: share(v) for c, v in land.items() if v.sum() > 0}}


# ---------------------------------------------------------------- All together


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    sys.path.insert(0, str(ROOT / "public/layers/sources"))
    sys.dont_write_bytecode = True
    import history

    maps = {y: json.loads((ROOT / f"public/layers/time-{y}.json").read_text())["areas"] for y in YEARS}
    today = json.loads((ROOT / "public/atlas/areas.json").read_text())
    nations = json.loads((ROOT / "public/atlas/countries.json").read_text())
    vdem, by_number = read_vdem()
    wealth, people = read_maddison()
    shapes = read_cshapes(history)
    powers = json.loads((HAND / "powers.json").read_text())
    by_gw = {p["gw"]: key for key, p in powers.items()}
    size_today = {code: areas(p) for code, p in today.items()}

    courts, owners, places, faiths = defaultdict(list), defaultdict(list), defaultdict(list), {}
    for name, first, last, faith, es, en, page, *old in rows("realms.psv"):
        courts[name].append((int(first), int(last), faith, es, en, page, bool(old)))
    for name, first, last, power, kind in rows("owners.psv"):
        owners[name].append((int(first), int(last), power, kind))
    for name, first, last, v, m in rows("places.psv"):
        places[name].append((int(first), int(last), v, m))
    factbook = read_factbook()
    for code, branch in rows("faith-today.psv"):
        shares, when = factbook.get(code, ({}, None))
        family = BRANCH.get(branch, branch)
        share = shares.get(family)
        if share:
            assert share >= max(shares.values()), (code, branch, shares)
        faiths[code] = [branch, *([round(min(share, 100))] if share else [None]), when]

    def at(table, name, year):
        return next((r for r in table.get(name, []) if r[0] <= year <= r[1]), None)

    seen = defaultdict(list)
    for year in YEARS:
        for name in maps[year]:
            seen[name].append(year)
    unknown = [n for n in {*courts, *owners, *places} if n not in seen and n not in nations
               and n not in {c["name"] for c in nations.values()}]
    assert not unknown, unknown

    def money(entry, code, year, size):
        gdp = close(wealth.get(code, {}), year)
        crowd = close(people.get(code, {}), year)
        if gdp:
            entry["y"] = [round(gdp[0]), gdp[1]]
        if crowd:
            # The project counts people inside the borders of today.
            km2 = size_today.get(ATLAS.get(code, code)) or size
            density = crowd[0] * 1000 / km2
            entry["p"] = [round(crowd[0]), round(density, 2 if density < 10 else 1), crowd[1]]

    count = 0
    for year in [*YEARS, 0]:
        civil = year or TODAY
        table = {}
        for name, polygons in (maps[year] if year else today).items():
            label = name if year else nations[name]["name"]
            entry = {}
            court = at(courts, label, civil)
            if court:
                _, _, faith, es, en, page, old = court
                if faith and year:
                    entry["f"] = faith
                if es:
                    entry["h"] = [es, en]
                entry["w"] = page
                if old:
                    entry["old"] = 1
            shape = shapes[year].get(name) if year >= 1886 else None
            owner = at(owners, name, year)
            if shape and shape["status"] != "independent":
                power = by_gw.get(int(shape["owner"]))
                if power:
                    owner = (0, 0, power, "v" if shape["status"] == "protectorate" else shape["status"][0])
            if owner:
                entry["o"] = [owner[2], owner[3]]
            place = at(places, name, year)
            code = place and place[2]
            iso = place and place[3]
            if shape:
                number_ = int(shape["gwcode"])
                code = {260: "DEU", 345: "SRB", 678: "YEM", 816: "VNM"}.get(number_) or by_number.get(number_)
                iso = {"RUS": "SUN" if year < 1991 else "RUS", "SRB": "YUG" if number_ == 345 and year < 2006 else "SRB",
                       "CZE": "CSK" if year < 1993 else "CZE", "DDR": None}.get(code, code)
            if not year:
                code = {v: k for k, v in ATLAS.items()}.get(name, name)
                iso = code
            record = vdem.get((code, 2025 if not year else year))
            if record and not owner:
                kind = government(record, "h" in entry)
                if kind:
                    entry["g"] = kind
                    if number(record["v2x_polyarchy"]) is not None:
                        entry["e"] = round(number(record["v2x_polyarchy"]), 2)
                    if ruler(record):
                        entry["r"] = ruler(record)
            size = areas(polygons)
            if iso and iso != "-" and civil >= 1800:
                money(entry, iso, 2022 if not year else year, size)
            if not year and name in faiths:
                entry["f"] = faiths[name]
            if entry:
                table[name] = entry
        # A colony follows the court of the power that ruled it.
        if 1530 <= year <= 1815:
            crowns = {}
            for key, power in powers.items():
                for name in power["names"]:
                    if "f" in table.get(name, {}):
                        crowns[key] = table[name]["f"]
            for entry in table.values():
                if "f" not in entry and "o" in entry and entry["o"][1] == "c" and entry["o"][0] in crowns:
                    entry["f"] = crowns[entry["o"][0]]
                    entry["i"] = 1
        # Which powers appear on this map under which name.
        count += len(table)
        (OUT / f"{year or 'hoy'}.json").write_text(
            json.dumps(table, ensure_ascii=False, separators=(",", ":"), sort_keys=True) + "\n"
        )
        kinds = [k for k in "fhogyp" if any(k in e for e in table.values())]
        print(year, len(table), {k: sum(k in e for e in table.values()) for k in kinds}, flush=True)
    index = {
        "years": {name: [min(v), max(v)] for name, v in sorted(seen.items())},
        "powers": {k: {"es": p["es"], "en": p["en"], "tint": p["tint"], "names": p["names"]} for k, p in powers.items()},
        "terrain": terrain(today),
    }
    (OUT / "index.json").write_text(json.dumps(index, ensure_ascii=False, separators=(",", ":")) + "\n")
    print(count, "entries", sum(p.stat().st_size for p in OUT.iterdir()) // 1000, "kB")


if __name__ == "__main__":
    main()
