"""Generate the compact, optional close-up tile set for guided flights."""

import argparse
import json
import subprocess
import time
from concurrent.futures import ThreadPoolExecutor
from http.client import HTTPException
from io import BytesIO
from pathlib import Path
from threading import Event
from urllib.error import HTTPError
from urllib.request import Request, urlopen

import numpy as np
from PIL import Image

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("data", type=Path, default=Path("tools/data"), nargs="?")
parser.add_argument("--local", action="store_true", help="Only use the local cache")
parser.add_argument("--layer", choices=("dem", "cover"), help="Only download one layer")
args = parser.parse_args()
DATA = args.data
ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "public" / "earth" / "guides"
INDEX = ROOT / "src" / "globe" / "regions.json"
OUT.mkdir(exist_ok=True, parents=True)
CACHE = DATA / "guides"
CACHE.mkdir(exist_ok=True, parents=True)
stopped = {key: Event() for key in ("dem", "cover")}


def url(layer, key):
    if layer == "dem":
        return "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/" + key + ".png"
    z, x, y = key.split("/")
    return (
        "https://wmts.terrascope.be/?SERVICE=WMTS&VERSION=1.0.0&REQUEST=GetTile&"
        "LAYER=esa-worldcover-map-10m-2021-v2_map&STYLE=default&TIME=2021-01-01&"
        f"TILEMATRIXSET=EPSG:3857&TILEMATRIX={z}&TILECOL={x}&TILEROW={y}&FORMAT=image/png"
    )


def download(layer, key):
    name = layer + "-" + key.replace("/", "-")
    path = OUT / (name + ".webp")
    if path.exists():
        return True
    cache = CACHE / (name + ".png")
    if not cache.exists() and (args.local or stopped[layer].is_set()):
        return False
    for attempt in range(3):
        try:
            if not cache.exists():
                # Pace the two independent sources. A rate limit stops all
                # downloads from that source until a new explicit run.
                if stopped[layer].wait(0.7 if layer == "cover" else 0.4):
                    return False
                req = Request(
                    url(layer, key),
                    headers={"User-Agent": "Orbe-Atlas/1.0 (educational terrain cartography)"},
                )
                with urlopen(req, timeout=35) as res:
                    raw = res.read()
                image = Image.open(BytesIO(raw))
                image.load()
                cache.write_bytes(raw)
            else:
                image = Image.open(cache)
            if layer == "cover" and image.size == (1, 1):
                return False
            if image.size != (256, 256):
                raise ValueError(f"Unexpected tile dimensions {image.size}")
            values = np.array(image.convert("RGB" if layer == "dem" else "RGBA"))
            if layer == "dem":
                # Store Mapzen's Terrarium high bytes at two-metre intervals.
                # This keeps the same decoder and preserves shoreline sign.
                values[:, :, 2] = 0
                values[:, :, 1] &= 254
            else:
                human = (values[:, :, 0] == 250) & (values[:, :, 1] == 0) | (values[:, :, 0] == 240) & (
                    values[:, :, 2] == 255
                )
                values[human] = [255, 255, 76, 255]
            Image.fromarray(values).save(path, lossless=True, method=4)
            return True
        except (HTTPException, OSError, ValueError) as exc:
            if isinstance(exc, HTTPError) and exc.code in (403, 429):
                stopped[layer].set()
                print(f"Stopping {layer}: {exc}", flush=True)
                return False
            if attempt == 2:
                print(f"Missing {name}: {exc}", flush=True)
                return False
            time.sleep(2 ** (attempt + 1))


def generate(layer):
    keys = itinerary[layer]
    n = 0
    errors = 0
    with ThreadPoolExecutor(max_workers=1 if layer == "cover" else 2) as worker:
        for i, ok in enumerate(worker.map(lambda key: download(layer, key), keys)):
            n += int(ok)
            errors = 0 if ok else errors + 1
            if errors >= 5:
                stopped[layer].set()
            if i % 50 == 0:
                print(layer, i + 1, "/", len(keys), flush=True)
    print(f"{layer} complete: {n} of {len(keys)}", flush=True)


itinerary = json.loads(
    subprocess.check_output(["node", "--experimental-strip-types", "tools/itineraries.ts"], cwd=ROOT)
)
# An update to the camera or the mesh should not silently orphan valid
# fallback tiles included for another viewport in a previous edition.
if INDEX.exists():
    existing = json.loads(INDEX.read_text())
    for layer in itinerary:
        itinerary[layer] = sorted(set(existing[layer]) | set(itinerary[layer]))
with ThreadPoolExecutor(max_workers=2) as pool:
    list(pool.map(generate, [args.layer] if args.layer else itinerary))
available = {
    layer: sorted(key for key in ids if (OUT / (layer + "-" + key.replace("/", "-") + ".webp")).is_file())
    for layer, ids in itinerary.items()
}
if INDEX.exists():
    available["optical"] = json.loads(INDEX.read_text()).get("optical", [])
INDEX.write_text(json.dumps(available, separators=(",", ":")) + "\n")
print(
    f"{sum(len(v) for v in available.values())} tiles, {sum(x.stat().st_size for x in OUT.glob('*.webp')) / 1e6:.1f} MB"
)
