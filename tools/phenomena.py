"""Build the opt-in layers from the published catalogues in layer-inputs.json.
Usage: python tools/phenomena.py tools/data. Inputs are never requested at runtime.
"""
import csv
from html import unescape
import json
from pathlib import Path
import re
import sys
import unicodedata

from lxml import html
import shapely as sh

ROOT = Path(__file__).resolve().parents[1]
sys.dont_write_bytecode = True
sys.path.insert(0, str(ROOT / "public/layers/sources"))
from history import encode, save, labels, DATA  # noqa: E402

TOOLS = ROOT / "tools"


def lines(name):
    for line in (TOOLS / f"{name}.psv").read_text().splitlines():
        if line.strip() and not line.startswith("#"):
            yield line.split("|")


def slug(s):
    letters = unicodedata.normalize("NFKD", s.lower()).encode("ascii", "ignore").decode()
    return re.sub("[^a-z0-9]+", "-", letters).strip("-")


def item(group, id, name, region, lon, lat, span, badge, ref, facts=None, note=None, year=None):
    entry = dict(id=id, group=group, title=name, region=region, lon=round(float(lon), 5),
                 lat=round(float(lat), 5), span=span, badge=badge, url=ref)
    if facts:
        entry["facts"] = facts
    if note:
        entry["note"] = note
    if year:
        entry["year"] = year
    assert -90 <= entry["lat"] <= 90 and -180 <= entry["lon"] <= 180 and name, entry
    assert re.fullmatch("[a-z0-9-]+", id), id
    return entry


def wikipedia(path):
    return "https://en.wikipedia.org/wiki/" + path


def curated(group):
    result = []
    for name, date, place, lon, lat, radius, note, link in lines(group):
        year = int(date.split("–")[0].split("/")[0].split(" ")[0].replace("−", "-")) if group == "battle" else None
        badge = date if group == "battle" else date + " m"
        url = link if link.startswith("https://") else wikipedia(link)
        result.append(item(group, group + "-" + slug(name), name, place, lon, lat, int(radius),
                           badge, url, note=note, year=(-year if "a. C." in date else year)))
    return result


def faults():
    ignore = {"Syncline", "Anticline", "Spreading_Ridge"}
    rows = json.loads((DATA / "gem.geojson").read_text())["features"]
    faults = []
    for i, row in enumerate(rows):
        p = row["properties"]
        kind = p.get("slip_type") or ""
        if kind in ignore:
            continue
        name = (p.get("name") or "").strip()
        if name.lower() in ("none", "unnamed", "unknown", "null", "nan", "n/a"):
            name = ""
        name = name.replace("San Andreas", "San Andrés").replace("San Bernardino N)", "San Bernardino norte)")
        trace = sh.LineString(row["geometry"]["coordinates"])
        if trace.is_empty or not trace.length:
            continue
        code = p.get("catalog_name") or "GEM"
        faults.append([i, name, kind, code, encode(trace.simplify(.0015).coords)])
    save("faults", faults)
    print("GEM", len(faults))


def number(s):
    return str(s).replace(".", ",")


def year_label(s):
    return s.replace(" BCE", " a. C.").replace(" CE", "").replace("Unknown", "Sin fecha")


def region(name):
    if name == "Japan - administered by Russia":
        return "Kuriles meridionales"
    if name == "France - claimed by Vanuatu":
        return "Pacífico sur · Francia y Vanuatu"
    more = {"Turkiye": "Turquía", "Burma (Myanmar)": "Birmania", "Undersea Features": "Fondo oceánico",
            "DR Congo": "R. D. del Congo", "Union of the Comoros": "Comoras", "Saint Lucia": "Santa Lucía",
            "Taiwan": "Taiwán", "Equatorial Guinea": "Guinea Ecuatorial",
            "Saint Kitts and Nevis": "San Cristóbal y Nieves", "Antarctica": "Antártida",
            "Saint Vincent and the Grenadines": "San Vicente y las Granadinas"}
    return " · ".join(more.get(k, labels.get(k, k)) for k in name.split("-"))


def holocene():
    rows = re.findall(r"<Row\b.*?</Row>", (DATA / "gvp.xls").read_text(), re.S)[2:]
    result = []
    names = {"Vesuvius": "Vesubio", "Tenerife": "Teide · Tenerife", "Hierro": "El Hierro",
             "Calatrava Volcanic Field": "Campo de Calatrava", "Popocatepetl": "Popocatépetl",
             "Saint Helens": "Monte Santa Helena", "Fujisan": "Monte Fuji",
             "Kilauea": "Kīlauea", "Campi Flegrei": "Campos Flégreos", "Santorini": "Santorini"}
    morph = {"Stratovolcano": "Estratovolcán", "Volcanic field": "Campo volcánico",
             "Shield": "Volcán en escudo", "Caldera": "Caldera", "Complex": "Complejo volcánico",
             "Fissure vent": "Fisura eruptiva", "Pyroclastic cone": "Cono piroclástico",
             "Lava dome": "Domo de lava", "Compound": "Volcán compuesto", "Maar": "Maar",
             "Crater rows": "Alineación de cráteres", "Tuff cone": "Cono de toba",
             "Cone": "Cono", "Shield(pyroclastic)": "Escudo piroclástico", "Explosion crater": "Cráter de explosión",
             "Tuff ring": "Anillo de toba", "Lava cone": "Cono de lava"}
    for row in rows:
        key, name, place, _, _, _, kind, ev, last, lat, lon, elevation, _, _ = [
            unescape(x) for x in re.findall(r"<Data.+?>(.*?)</Data>", row)
        ]
        if ev not in ("Eruption Observed", "Eruption Dated"):
            continue
        title = names.get(name, name)
        if title.endswith(" Volcanic Field"):
            title = "Campo volcánico de " + title[:-15]
        if ", " in title:
            left, right = title.split(", ", 1)
            title = right + " " + left
        if title == "Unnamed":
            title = "Centro volcánico " + key
        kind = morph.get(re.sub(r"\(e?s\)|\?$", "", kind), "Centro volcánico")
        facts = [["Morfología", kind], ["Última erupción registrada", year_label(last)],
                 ["Evidencia", "Observación" if ev == "Eruption Observed" else "Datación geológica"]]
        height = str(int(float(elevation))) + " m" if elevation else "Sin cota"
        ref = "https://volcano.si.edu/volcano.cfm?vn=" + key
        result.append(item("active", "gvp-" + key, title, region(place), lon, lat, 34, height, ref, facts))
    # Prefer named volcanoes when the zoom does not yet separate nearby markers.
    priority = ["Teide · Tenerife", "Etna", "Vesubio", "Monte Fuji", "Kīlauea", "Popocatépetl", "Krakatau",
                "Mauna Loa", "Eyjafjallajökull", "Cotopaxi", "Monte Santa Helena", "Pinatubo", "Stromboli"]
    return sorted(result, key=lambda a: priority.index(a["title"]) if a["title"] in priority
                  else 10000 - float(a["badge"].split()[0]) if " m" in a["badge"] else 99999)


def quakes():
    names = dict(lines("epicentres"))
    result = []
    with open(DATA / "quakes2.csv") as f:
        for record in csv.DictReader(f):
            tid = record["id"]
            when = record["time"]
            title = names[tid]
            mag = float(record["mag"])
            depth = record["depth"]
            facts = [["Fecha UTC", ".".join(when[:10].split("-")[::-1])], ["Hora UTC", when[11:19]],
                     ["Profundidad", number(depth) + " km" if depth else "Sin dato"]]
            url = "https://earthquake.usgs.gov/earthquakes/eventpage/" + tid
            result.append(item("quake", "usgs-" + slug(tid), title, when[:4], record["longitude"],
                               record["latitude"], int(160 * (mag - 7)), "M " + number(f"{mag:.1f}"),
                               url, facts, year=int(when[:4])))
    return sorted(result, key=lambda e: e["badge"], reverse=True)


def impacts():
    doc = html.parse(str(DATA / "impacts.html"))
    result = []
    for row in doc.xpath("//table")[4].xpath(".//tr")[1:41]:
        name, _, country, diameter, age, _ = [" ".join(x.text_content().split()) for x in row.xpath("./td")]
        lat, lon = map(float, row.xpath('.//span[@class="geo"]/text()')[0].split(";"))
        href = row.xpath("./td[1]/a/@href")[0]
        if not href.startswith("https://"):
            href = wikipedia(href.split("/")[-1])
        age = number(age.split("[")[0].replace("less than ", "< "))
        span = int(diameter.split("–")[0]) * 2
        place = "Groenlandia" if name == "Hiawatha" else region(country)
        result.append(item("impact", "impact-" + slug(name), name, place, lon, lat, span,
                           diameter + " km", href, [["Edad aproximada", age + " Ma"]]))
    return result


if __name__ == "__main__":
    faults()
    for group, items in [("active", holocene()), ("quake", quakes()), ("impact", impacts()),
                         ("extinct", curated("extinct")), ("battle", curated("battle"))]:
        assert len({x["id"] for x in items}) == len(items), group
        save(group, items)
        print(group, len(items))
