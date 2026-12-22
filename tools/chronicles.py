"""Assemble the original Spanish chronology and its further reading links."""
from pathlib import Path
import json
import re

TOOLS = Path(__file__).resolve().parent
ATLAS = TOOLS.parent / "public" / "atlas"
borders = json.loads((ATLAS / "borders.json").read_text())
refs = dict(line.split("|") for line in (TOOLS / "bibliography.psv").read_text().splitlines() if line)
out = {}
for row in (TOOLS / "chronicles.psv").read_text().splitlines():
    if not row or row[0] == "#":
        continue
    pair, *paragraphs = row.split("|")
    assert pair in borders and pair not in out, pair
    events = [entry.split(" ", 1) for entry in paragraphs]
    assert len(events) >= 3, pair
    previous = 0
    for date, event in events:
        assert re.fullmatch(r"\d{3,4}(?:–\d{3,4})?", date), (pair, date)
        year = int(date.split("–")[0])
        assert previous < year <= 2026 and len(event) >= 50 and event.endswith("."), (pair, date, event)
        previous = year
    assert pair in refs or borders[pair].get("study")
    out[pair] = {"events": events}
    if pair in refs:
        out[pair]["reference"] = refs[pair]

# Keep links to specific treaties and judgements next to the events they
# document. Country-level background articles are a separate reading list.
for row in (TOOLS / "documents.psv").read_text().splitlines():
    if not row or row[0] == "#":
        continue
    pair, date, label, url = row.split("|")
    assert date in [e[0] for e in out[pair]["events"]], row
    assert label and url.startswith("https://"), row
    documents = out[pair].setdefault("documents", {})
    assert date not in documents, row
    documents[date] = [label, url]

for row in (TOOLS / "crossings.psv").read_text().splitlines():
    if not row or row[0] == "#":
        continue
    pair, date, name, lat, lon = row.split("|")
    assert date in [e[0] for e in out[pair]["events"]], row
    assert name and abs(float(lat)) < 90 and abs(float(lon)) <= 180, row
    places = out[pair].setdefault("places", {})
    assert date not in places, row
    places[date] = {"name": name, "lat": float(lat), "lon": float(lon)}

assert all(record.get("places") for record in out.values()), "Every frontier needs a viewpoint"
print(len(out), "borders,", sum(len(s["events"]) for s in out.values()), "events,",
      sum(len(s["places"]) for s in out.values()), "historical viewpoints")
assert set(out) == set(borders), sorted(set(borders) - set(out))
assert set(refs) <= set(borders) and all(link.startswith("https://") for link in refs.values())
(ATLAS / "chronicles.json").write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":"), sort_keys=True) + "\n")
