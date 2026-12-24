#!/usr/bin/env python3
"""Orbe · reproducible historical snapshots. GPL-3.0, André Ourednik's
Historical Basemaps (500 BCE–1871). Schvitz et al., CShapes 2.0, CC BY-NC-SA
4.0 (1900–2019). Regional series from the Newberry Library. These collections
remain separate. See also sources.txt.

python public/layers/sources/history.py /path/to/inputs
Dependencies: pyshp 3, shapely 2.2. Archives and GeoJSON are data, never executed.
"""
from collections import defaultdict
from datetime import date
import io
import json
from pathlib import Path
import sys
import zipfile

import shapefile
import shapely as sh
from shapely.geometry import shape

OUT = Path(__file__).resolve().parents[1]
DATA = Path(sys.argv[1]) if len(sys.argv) > 1 else Path("tools/data")


def save(name, value):
    out = OUT / (name + ".json")
    out.write_text(json.dumps(value, ensure_ascii=False, separators=(",", ":"), allow_nan=False) + "\n")
    print(out.name, out.stat().st_size, flush=True)


def encode(coords):
    previous = [0, 0]
    out = []
    for xy in coords:
        for i in [0, 1]:
            v = round(float(xy[i]) * 100000)
            d = v - previous[i]
            previous[i] = v
            n = -2 * d - 1 if d < 0 else 2 * d
            while n >= 32:
                out.append(chr((n & 31) + 95))
                n >>= 5
            out.append(chr(n + 63))
    return "".join(out)


labels = {}
for country in json.loads((OUT.parent / "atlas/countries.json").read_text()).values():
    for name in country["aliases"]:
        labels[name] = country["name"]
labels.update(dict(row.split("|", 1) for row in """
Algeria (FR)|Argelia francesa
Angola (Portugal)|Angola portuguesa
Assam|Assam
Australian aboriginal hunter-gatherers|Pueblos originarios de Australia
Austrian Empire|Imperio austríaco
Austria Hungary|Austria-Hungría
Austria-Hungary|Austria-Hungría
Bavaria|Baviera
Belarus (Byelorussia)|Bielorrusia
Bokhara|Bujará
Bosnia-Herzegovina|Bosnia y Herzegovina
British Bechuanaland|Bechuanalandia británica
British Cameroons|Camerún británico
British East India Company|Compañía Británica de las Indias Orientales
British Guiana|Guayana británica
British Raj|Raj británico
British Somaliland (Somaliland Republic)|Somalilandia británica
British Togoland|Togo británico
Burma|Birmania
Cambodia (Kampuchea)|Camboya
Cape Colony|Colonia del Cabo
Cape Verde|Cabo Verde
Ceylon|Ceilán
Congo, Democratic Republic of (Zaire)|Congo
Cote D'Ivoire|Costa de Marfil
Czech Republic|Chequia
Czechoslovakia|Checoslovaquia
Cochin China|Cochinchina
Dutch East Indies|Indias Orientales Neerlandesas
Dutch Guiana|Guayana neerlandesa
East Timor|Timor Oriental
Electoral Hesse|Electorado de Hesse
Federated Malay States|Estados malayos federados
Federation of Rhodesia and Nyasaland|Federación de Rodesia y Nyasalandia
French Guiana|Guayana francesa
French Guyana|Guayana francesa
French Indochina|Indochina francesa
French Polynesia|Polinesia francesa
French West Africa|África Occidental Francesa
Fulani Empire|Califato de Sokoto
German Solomon Islands|Islas Salomón alemanas
German Togoland|Togo alemán
Gold Coast (GB)|Costa de Oro
Grand Duchy of Hesse|Gran Ducado de Hesse
Hamburg|Hamburgo
Hawaii|Hawái
Imperial Japan|Imperio del Japón
Italian Somaliland|Somalia italiana
Italy/Sardinia|Italia
Jammu and Kashmir|Jammu y Cachemira
Kamerun|Camerún alemán
Kashmir (North, Azad)|Cachemira septentrional y Azad
Kingdom of Brazil|Imperio del Brasil
Kingdom of Hawaii|Reino de Hawái
Kingdom of Sardinia|Reino de Cerdeña
Kingdom of the Two Sicilies|Reino de las Dos Sicilias
Korea|Corea
Korea, People's Republic of|Corea del Norte
Korea, Republic of|Corea del Sur
Kuril Islands|Islas Kuriles
Kyrgyz Republic|Kirguistán
Lombardy|Lombardía
M?ori|Maoríes
Madagascar (Malagasy)|Madagascar
Malaya|Malaya
Manchu Empire|Imperio Qing
Maratha Confederacy|Confederación maratha
Mossi States|Reinos mossi
Myanmar (Burma)|Birmania
Netherlands Antilles|Antillas Neerlandesas
Netherlands Indies|Indias Orientales Neerlandesas
New Caledonia and Dependencies|Nueva Caledonia y dependencias
New South Wales|Nueva Gales del Sur
Newfoundland|Terranova
North German Confederation|Confederación Alemana del Norte
Northern Territory|Territorio del Norte
Northeastern Rhodesia|Rodesia del Nordeste
Northern Nigeria|Nigeria del Norte
Northwestern Rhodesia|Rodesia del Noroeste
Orange Free State|Estado Libre de Orange
Ottoman Empire|Imperio otomano
Palatinate|Palatinado
Pampas cultures|Pueblos de la Pampa
Papal States|Estados Pontificios
Papuans|Pueblos papúes
Patagonian shellfish and marine mammal hunters|Pueblos canoeros de la Patagonia
Polynesians|Pueblos polinesios
Portuguese East Africa|África Oriental Portuguesa
Portuguese Guinea|Guinea portuguesa
Prussia|Prusia
Rattanakosin Kingdom|Reino de Siam
Republic of Kraków|Ciudad Libre de Cracovia
Rumania|Rumanía
Russian Empire|Imperio ruso
Rwanda-Urundi|Ruanda-Urundi
Sabah (North Borneo)|Borneo del Norte
Saxony|Sajonia
Sokoto Caliphate|Califato de Sokoto
South Australia|Australia Meridional
Southern Nigeria|Nigeria del Sur
Southern Sakhalin Island|Sajalín meridional
Southern zone of Spanish Morocco|Zona sur del protectorado español
Spanish Guinea|Guinea española
Spanish Morocco|Protectorado español en Marruecos
Spanish Sahara|Sáhara español
Spanish West Africa|África Occidental Española
Straits Settlements|Colonias del Estrecho
Sweden–Norway|Suecia y Noruega
Swaziland|Suazilandia
Swaziland (Eswatini)|Suazilandia
Tibet|Tíbet
Tuscany|Toscana
Unfederated Malay States|Estados malayos no federados
United Kingdom of Great Britain and Ireland|Reino Unido de Gran Bretaña e Irlanda
United Provinces of the Río de la Plata|Provincias Unidas del Río de la Plata
United States|Estados Unidos
United States of America|Estados Unidos
Venetia|Véneto
Viceroyalty of Brazil|Brasil portugués
Viceroyalty of New Granada|Virreinato de Nueva Granada
Viceroyalty of New Spain|Virreinato de Nueva España
Viceroyalty of Peru|Virreinato del Perú
Vietnam, Democratic Republic of|Vietnam del Norte
Vietnam, Republic of|Vietnam del Sur
West Bank|Cisjordania
West Irian (Dutch New Guinea)|Nueva Guinea Occidental
Western Australia|Australia Occidental
Yemen (Arab Republic of Yemen)|Yemen del Norte
Yemen, People's Republic of|Yemen del Sur
Yugoslavia|Yugoslavia
Guadeloupe|Guadalupe
Martinique|Martinica
Reunion|Reunión
Zanzibar|Zanzíbar
central Asian khanates|Kanatos de Asia Central
""".strip().splitlines()))


EARLY = dict(line.split("|", 1) for line in
             Path(__file__).with_name("early-names.psv").read_text().splitlines())


def label(name, y):
    if y < 1815:
        # A modern country alias can be centuries out of place. Disambiguate
        # the name of the area without inferring sovereignty from its outline.
        # A few time slices retain earlier/later dynastic names. Prefer a
        # geographical name where the source outline does not establish rule.
        region = {
            (-100, "Kushan Empire"): "Región de Bactria",
            (300, "Parthian Empire"): "Persia sasánida",
            (300, "Gupta Empire"): "Norte de la India",
            (500, "Jin Empire"): "Dinastías del sur de China",
            (500, "Western Roman Empire"): "Britania posromana",
            (700, "Sui Empire"): "China de Wu Zetian",
            (700, "Sasanian dependencies"): "Arabia meridional",
            (700, "Sasanian Empire"): "Antiguo núcleo de la Persia sasánida",
            (700, "Koguryo"): "Antiguos territorios de Goguryeo",
            (900, "Carolingian Empire"): "Territorios de la herencia carolingia",
            (900, "Tibetan Empire"): "Antiguos dominios tibetanos",
            (1530, "Viceroyalty of New Spain"): "Nueva España",
        }.get((y, name))
        if region:
            return region
        if name == "Imperial Hungary" and y < 1526:
            return "Reino de Hungría"
        if name == "Poland-Lithuania" and y < 1569:
            return "Polonia y Lituania"
        if name == "Kingdom of the Two Sicilies":
            return "Reinos de Nápoles y Sicilia"
        if name == "Kingdom of Antigonus" and y == -300:
            return "Antiguos dominios de Antígono"
        if name == "Teotihuacan" and y < -100:
            return "Cuenca de México"
        if name == "Han":
            return "China de los Han"
        if y in (1650, 1700) and name == "Luxembourg":
            return "Países Bajos españoles y Luxemburgo"
        if y == 1783 and name in ("Bengal", "Madras"):
            return EARLY[name] + " · Compañía de las Indias Orientales"
        if y == 1800 and name == "Bundelkhand":
            return "Norte de la India y Bengala"
        if y == -100 and name == "Mauryan Empire":
            return "Antiguos territorios mauryas"
        if -500 <= y <= -200 and name == "Rome":
            return "República romana"
        if y in (1492, 1500) and name in ("Castille", "Aragón"):
            return "Corona de Castilla" if name == "Castille" else "Corona de Aragón"
        if name in EARLY:
            return EARLY[name]
    name = name.removesuffix(" (UK)").removesuffix(" (FR)")
    if name == "Russia (Soviet Union)":
        return ("Imperio ruso" if y < 1917 else "Rusia soviética" if y < 1922
                else "Unión Soviética" if y < 1991 else "Rusia")
    if name == "Congo, Democratic Republic of (Zaire)":
        return ("Estado Libre del Congo" if y < 1908 else "Congo Belga" if y < 1960
                else "Zaire" if 1971 <= y <= 1996 else "República Democrática del Congo")
    if name == "Zimbabwe (Rhodesia)":
        return "Rodesia del Sur" if y < 1965 else "Rodesia" if y < 1980 else "Zimbabue"
    if name == "Yemen (Arab Republic of Yemen)" and y >= 1990:
        return "Yemen"
    return {
        "Turkey (Ottoman Empire)": "Imperio otomano" if y < 1923 else "Turquía",
        "Germany (Prussia)": "Imperio alemán" if y <= 1918 else "Alemania",
        "German Federal Republic": "Zonas occidentales de Alemania" if y < 1949 else "Alemania Occidental" if y < 1990 else "Alemania",
        "German Democratic Republic": "Zona soviética de Alemania" if y < 1949 else "Alemania Oriental",
        "Austria-Hungary": "Austria-Hungría",
        "Sri Lanka (Ceylon)": "Ceilán" if y < 1972 else "Sri Lanka",
        "Yugoslavia": "Reino de los Serbios, Croatas y Eslovenos" if y < 1929 else "Yugoslavia",
        "Burkina Faso (Upper Volta)": "Alto Volta" if y < 1984 else "Burkina Faso",
        "Ghana": "Costa de Oro" if y < 1957 else "Ghana",
        "Iran (Persia)": "Persia" if y < 1935 else "Irán",
        "Macedonia (FYROM/North Macedonia)": "Macedonia" if y < 2019 else "Macedonia del Norte",
        "Tanzania (Tanganyika)": "África Oriental Alemana" if y < 1919 else "Tanganica" if y < 1964 else "Tanzania",
        "Thailand": "Siam" if y < 1939 else "Tailandia",
        "India": "India británica" if y < 1947 else "India",
        "Indonesia": "Indias Orientales Neerlandesas" if y < 1945 else "Indonesia",
        "Vietnam (Annam/Cochin China/Tonkin)": "Vietnam",
        "New Guinea (German New Guinea) (Kaiser Wilhelmsland)": "Nueva Guinea Alemana" if y <= 1914 else "Territorio de Nueva Guinea",
        "Swaziland (Eswatini)": "Esuatini" if y > 2017 else "Suazilandia",
        "Benin": "Dahomey" if 1900 <= y < 1975 else "Benín",
        "Botswana": "Bechuanalandia" if y < 1966 else "Botsuana",
        "Malawi": "Nyasalandia" if y < 1964 else "Malaui",
        "Zambia": "Rodesia del Norte" if y < 1964 else "Zambia",
        "Namibia": "África del Sudoeste" if y < 1990 else "Namibia",
        "Bangladesh": "Pakistán Oriental" if y < 1971 else "Bangladés",
        "Vietnam, Democratic Republic of": "Vietnam del Norte" if y < 1976 else "Vietnam",
    }.get(name, labels.get(name, EARLY.get(name, name) if y < 1886 else name))


def shapes(year):
    if year < 1886:
        for f in json.loads((DATA / f"{year}.geojson").read_text())["features"]:
            p = f["properties"]
            name = (p.get("NAME") or p.get("name") or "").strip()
            if name and name != "?" and f["geometry"]:
                yield label(name, year), shape(f["geometry"])
    else:
        snapshot = date(year, 6, 1) if year == 1914 else date(year, 12, 31)
        with zipfile.ZipFile(DATA / "shapes.zip") as z:
            files = {f[-3:]: io.BytesIO(z.read(f)) for f in z.namelist()
                     if f.endswith((".shp", ".shx", ".dbf")) and not f.startswith("__")}
        with shapefile.Reader(encoding="latin-1", **files) as reader:
            for f in reader.iterShapeRecords():
                r = f.record
                if r.gwsdate <= snapshot <= r.gwedate:
                    yield label(r.cntry_name, year), shape(f.shape.__geo_interface__)


US_YEARS = (1783, 1787, 1790, 1803, 1812, 1820, 1830, 1838, 1845, 1846, 1848,
            1850, 1854, 1861, 1869)
US_LABELS = {
    "Alaska Department": "Departamento de Alaska",
    "District of Columbia": "Distrito de Columbia",
    "Erie Tri. Unorg. FT": "Triángulo de Erie",
    "Florida Unorg. FT": "Florida sin organizar",
    "Gadsden Purchase": "Compra de La Mesilla",
    "Indian Territory": "Territorio Indio",
    "Louisiana Purchase": "Compra de Luisiana",
    "Louisiana": "Luisiana",
    "Mexican Cession": "Cesión mexicana",
    "Missouri": "Misuri",
    "Mississippi": "Misisipi",
    "Mississippi Terr.": "Territorio de Misisipi",
    "New Hampshire": "Nuevo Hampshire",
    "New Jersey": "Nueva Jersey",
    "New Mexico": "Nuevo México",
    "New York": "Nueva York",
    "North Carolina": "Carolina del Norte",
    "Northwest": "Noroeste",
    "Oregon Country": "País de Oregón",
    "Oregon Unorg. FT": "Oregón sin organizar",
    "Oregon": "Oregón",
    "Pennsylvania": "Pensilvania",
    "South Carolina": "Carolina del Sur",
    "Southwest": "Suroeste",
    "Texas Republic": "República de Texas",
    "Uncert. Bound. Area": "Límites en disputa",
    "Unorg. Fed. Terr.": "Territorio federal sin organizar",
    "Vermont Republic": "República de Vermont",
    "West Virginia": "Virginia Occidental",
    "Wisc. Terr. De Facto": "Territorio de Wisconsin de facto",
}


def us_label(name):
    if name in US_LABELS or not name.endswith(" Territory"):
        return US_LABELS.get(name, name)
    region = name.removesuffix(" Territory")
    prefix = "Territorio del " if region in ("Northwest", "Southwest") else "Territorio de "
    return prefix + US_LABELS.get(region, region)


def regional():
    # The Newberry series starts with the treaty of Paris (3 Sep 1783).
    # No back-projection of these state lines onto colonial-era maps.
    by_year = defaultdict(list)
    with zipfile.ZipFile(DATA / "states.zip") as z:
        files = {f[-3:]: io.BytesIO(z.read(f)) for f in z.namelist()
                 if f.endswith((".shp", ".shx", ".dbf"))}
    with shapefile.Reader(encoding="latin-1", **files) as reader:
        for f in reader.iterShapeRecords():
            r = f.record
            dates = [y for y in US_YEARS if r.START_N <= y * 10000 + 1231 <= r.END_N]
            if not dates:
                continue
            geom = shape(f.shape.__geo_interface__)
            for year in dates:
                by_year[year].append((us_label(r.NAME), geom))
    for year in US_YEARS:
        generate(year, by_year[year], "time-eeuu")


def generate(year, features, prefix="time"):
    areas = defaultdict(list)
    owners = {}
    shared = set()
    for name, feature in features:
        parts = [p for p in sh.get_parts(feature) if p.geom_type == "Polygon" and not p.is_empty]
        largest = max((p.area for p in parts), default=0)
        for part in parts:
            # Match source edges before generalizing either side of the border.
            for ring in (part.exterior, *part.interiors):
                start = None
                for a, b, *_ in ring.coords:
                    end = round(a, 5), round(b, 5)
                    if start and start != end and abs(start[0] - end[0]) < 180:
                        edge = (start, end) if start < end else (end, start)
                        if owners.setdefault(edge, name) != name:
                            shared.add(edge)
                    start = end
            if part.area < min(.013, largest):
                continue
            simplified = part.simplify(.028)
            if simplified.geom_type == "Polygon" and not simplified.is_empty:
                areas[name].append([encode(r.coords) for r in (simplified.exterior, *simplified.interiors)])
    merged = sh.line_merge(sh.MultiLineString(sorted(shared)))
    borders = [encode(line.simplify(.006).coords) for line in sh.get_parts(merged)]
    print(year, len(areas), len(borders), round(merged.length))
    save(f"{prefix}-{year}", {"areas": areas, "borders": borders})


if __name__ == "__main__":
    for year in (-500, -400, -323, -300, -200, -100, -1, 100, 200, 300, 400, 500,
                 600, 700, 800, 900, 1000, 1100, 1200, 1279, 1300, 1400, 1492, 1500,
                 1530, 1600, 1650, 1700, 1715, 1783, 1800, 1815, 1871, 1900, 1914,
                 1919, 1938, 1945, 1960, 1975, 1989, 1991, 2000, 2012, 2019):
        generate(year, shapes(year))
    regional()
