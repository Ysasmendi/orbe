"""Small offline archive for the illustrated journeys. The unsuffixed EOX
layer is specifically the 2016 CC BY 4.0 product. Don't substitute a later
vintage without reviewing the licence. See public/creditos.txt.
"""
import argparse
import json
import time
from http.client import HTTPException
from io import BytesIO
from pathlib import Path
from urllib.error import HTTPError
from urllib.request import Request, urlopen

from PIL import Image

args = argparse.ArgumentParser(description=__doc__)
args.add_argument("data", type=Path, default=Path("tools/data"), nargs="?")
args.add_argument("--local", action="store_true", help="Do not request missing tiles")
opt = args.parse_args()
root = Path(__file__).resolve().parents[1]
guides = root / "public" / "earth" / "guides"
cache = opt.data / "guides"
cache.mkdir(parents=True, exist_ok=True)
regions = root / "src" / "globe" / "regions.json"
layers = json.loads(regions.read_text())
cover = set(layers["cover"])


def has_cover(key):
    z, x, y = map(int, key.split("/"))
    return any(f"{z-k}/{x >> k}/{y >> k}" in cover for k in range(1, z - 6))


def paths(key):
    name = "optical-" + key.replace("/", "-")
    return cache / (name + ".jpg"), guides / (name + ".webp")


def get(key):
    src, dest = paths(key)
    if dest.exists():
        return True
    if not src.exists():
        if opt.local:
            return False
        z, x, y = key.split("/")
        url = f"https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/{z}/{y}/{x}.jpg"
        time.sleep(0.85)
        req = Request(url, headers={"User-Agent": "Orbe-Atlas/1.0 (educational geography)"})
        with urlopen(req, timeout=30) as reply:
            data = reply.read()
        im = Image.open(BytesIO(data))
        im.load()
        if im.format == "PNG" and len(data) < 200:  # single ocean colour
            return False
        if im.format != "JPEG" or im.size != (256, 256):
            raise ValueError(f"Unexpected image for {key}")
        src.write_bytes(data)
    image = Image.open(src).convert("RGB")
    if image.getextrema() == ((0, 0), (0, 0), (0, 0)):
        return False
    image.save(dest, format="WEBP", method=5, quality=77)
    return True


keys = sorted(filter(has_cover, layers["dem"]), key=lambda key: (-int(key.split("/")[0]), key))
failed = 0
for i, key in enumerate(keys):
    try:
        get(key)
        failed = 0
    except (HTTPException, OSError, ValueError) as err:
        failed += 1
        print(key, err, flush=True)
        if failed >= 4 or isinstance(err, HTTPError) and err.code in (403, 429):
            break
    if i % 40 == 0:
        print(i, "of", len(keys), flush=True)
layers["optical"] = sorted(key for key in keys if paths(key)[1].exists())
regions.write_text(json.dumps(layers, separators=(",", ":")) + "\n")
print(len(layers["optical"]), "optical tiles for the journeys")
