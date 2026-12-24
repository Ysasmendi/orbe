"""Write the English twins of the chronicles and of the thematic layers.

The Spanish files supply the structure, the dates and the coordinates. The
lists in tools/en supply the words. Run this after chronicles.py and
phenomena.py. It stops when a text has no English.
"""
from pathlib import Path
from urllib.parse import quote, unquote
import json
import re

TOOLS = Path(__file__).resolve().parent
PUBLIC = TOOLS.parent / "public"
read = lambda path: json.loads((PUBLIC / path).read_text())


def rows(path):
    return [line.split("|") for line in path.read_text().splitlines() if line and line[0] != "#"]


def save(path, value):
    target = PUBLIC / path
    target.parent.mkdir(exist_ok=True)
    target.write_text(json.dumps(value, ensure_ascii=False, separators=(",", ":")) + "\n")


names = read("atlas/en/names.json")
english = {code: name[0] for code, name in names["countries"].items()}
spanish = {code: item["name"] for code, item in read("atlas/countries.json").items()}
country = {spanish[code]: english.get(code, spanish[code]) for code in spanish}

# Further reading. Most English articles are called "A–B border", and the
# "go" search opens that article, or the closest results if it was renamed.
ARTICLES = {
    "Línea_Durand": "Durand_Line",
    "Isla_Brasilera": "Brazilian_Island",
    "Isla_Hans": "Hans_Island",
    "Línea_de_control_real": "Line_of_Actual_Control",
    "Glaciar_de_Siachen": "Siachen_Glacier",
    "Conflicto_de_Siachen": "Siachen_conflict",
    "Portas_do_Cerco": "Portas_do_Cerco",
    "Línea_Verde_(Chipre)": "United_Nations_Buffer_Zone_in_Cyprus",
    "Base_Naval_de_la_Bahía_de_Guantánamo": "Guantanamo_Bay_Naval_Base",
    "Akrotiri_y_Dekelia": "Akrotiri_and_Dhekelia",
    "Mónaco": "Monaco",
    "Relaciones_Guyana-Venezuela": "Guyana–Venezuela_relations",
    "Línea_azul": "Blue_Line_(withdrawal_line)",
    "Línea_Verde_(Israel)": "Green_Line_(Israel)",
    "Cosmódromo_de_Baikonur": "Baikonur_Cosmodrome",
    "Zona_desmilitarizada_de_Corea": "Korean_Demilitarized_Zone",
    "Relaciones_Kosovo-Serbia": "Kosovo–Serbia_relations",
    "Tratado_de_Concordia": "Treaty_of_Concordia",
}


def reference(pair, link):
    if "//es.wikipedia.org/wiki/" not in link:
        return link
    title = unquote(link.split("/wiki/")[1])
    words = ARTICLES.get(title)
    if not words:
        assert title.startswith(("Frontera_entre_", "Fronteras_de_")), (pair, title)
        words = "–".join(sorted(english.get(code, spanish[code]) for code in pair.split("-"))) + " border"
    return "https://en.wikipedia.org/w/index.php?title=Special:Search&go=Go&search=" + quote(words.replace("_", " "))


events = {pair: [entry.split(" ", 1) for entry in entries] for pair, *entries in rows(TOOLS / "en/chronicles.psv")}
crossings = {(pair, date): name for pair, date, name in rows(TOOLS / "en/crossings.psv")}
documents = {(pair, date): name for pair, date, name in rows(TOOLS / "en/documents.psv")}
chronicles = read("atlas/chronicles.json")
assert set(events) == set(chronicles), set(events) ^ set(chronicles)
for pair, record in chronicles.items():
    assert [e[0] for e in events[pair]] == [e[0] for e in record["events"]], pair
    record["events"] = events[pair]
    for date, place in record["places"].items():
        place["name"] = crossings.pop((pair, date))
    for date, document in record.get("documents", {}).items():
        document[0] = documents.pop((pair, date))
        document[1] = document[1].replace("consilium.europa.eu/es/", "consilium.europa.eu/en/")
    if "reference" in record:
        record["reference"] = reference(pair, record["reference"])
assert not crossings and not documents, (crossings, documents)
save("atlas/en/chronicles.json", chronicles)

words = dict(rows(TOOLS / "en/active.psv"))
MONTHS = "January February March April May June July August September October November December".split()


def value(text):
    """Translate a region, a badge or the value of a fact."""
    if text in words:
        return words[text]
    if " · " in text:
        return " · ".join(value(part) for part in text.split(" · "))
    if text in country:
        return country[text]
    if date := re.fullmatch(r"(\d\d)\.(\d\d)\.(\d{4})", text):
        day, month, year = map(int, date.groups())
        return f"{day} {MONTHS[month - 1]} {year}"
    if re.search(r"\d", text):
        return re.sub(r"(?<=\d),(?=\d)", ".", text.replace(" a. C.", " BC"))
    raise ValueError(text)


def title(text):
    if text in words:
        return words[text]
    if field := re.fullmatch(r"Campo volcánico de (.+)", text):
        return field[1] + " volcanic field"
    return text


for group in ("battle", "extinct"):
    told = {key: rest for key, *rest in rows(TOOLS / "en" / (group + ".psv"))}
    layer = read(f"layers/{group}.json")
    for item in layer:
        item["title"], item["region"], item["note"] = told.pop(item["id"].removeprefix(group + "-"))
        item["badge"] = value(item["badge"])
    assert not told, told
    save(f"layers/en/{group}.json", layer)

places = dict(rows(TOOLS / "en/quake.psv"))
for group in ("active", "impact", "quake"):
    layer = read(f"layers/{group}.json")
    for item in layer:
        item["title"] = places.get(item["title"], item["title"]) if group == "quake" else title(item["title"])
        item["region"] = value(item["region"])
        item["badge"] = value(item["badge"])
        item["facts"] = [[words[label], value(fact)] for label, fact in item["facts"]]
    save(f"layers/en/{group}.json", layer)

# The old maps keep their own names as keys, so this list only has the names
# that change. Peoples and places written the same way are left out.
sources = {}
for original, translated in rows(PUBLIC / "layers/sources/early-names.psv"):
    sources.setdefault(translated, original)
known = {**sources, **country, **dict(rows(TOOLS / "en/territories.psv"))}
areas = sorted({name for path in (PUBLIC / "layers").glob("time-*.json") for name in json.loads(path.read_text())["areas"]})
save("layers/en/territories.json", {name: known[name] for name in areas if known.get(name, name) != name})
print(len(chronicles), "chronicles,", sum(name in known for name in areas), "of", len(areas), "territories renamed or confirmed")
