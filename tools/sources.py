"""Download and verify the source files used for this edition of Orbe."""

import argparse
import hashlib
import json
import shutil
from concurrent.futures import ThreadPoolExecutor
from io import BytesIO
from pathlib import Path
from urllib.parse import quote
from urllib.request import Request, urlopen
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parent
MANIFEST = json.loads((ROOT / "inputs.json").read_text())
URLS = {
    "LSIB.zip": "https://data.geodata.state.gov/LSIB.zip",
    "gshhg-shp-2.3.7.zip": "https://www.soest.hawaii.edu/pwessel/gshhg/gshhg-shp-2.3.7.zip",
    "etopo.tif": "https://www.ngdc.noaa.gov/mgg/global/relief/ETOPO2022/data/60s/"
    "60s_surface_elev_gtif/ETOPO_2022_v1_60s_N90W180_surface.tif",
    "july.jpg": "https://assets.science.nasa.gov/content/dam/science/esd/eo/images/"
    "bmng/bmng-base/july/world.200407.3x21600x10800.jpg",
    "clouds.jpg": "https://www.solarsystemscope.com/textures/download/8k_earth_clouds.jpg",
}


def url_for(name):
    if name in URLS:
        return URLS[name]
    family = "cultural" if "_admin_" in name or "_populated_" in name else "physical"
    return f"https://naturalearth.s3.amazonaws.com/10m_{family}/{name}"


def verify(path, wanted):
    with path.open("rb") as f:
        digest = hashlib.file_digest(f, "sha256").hexdigest()
    if digest != wanted:
        raise ValueError(
            f"{path} does not match this edition. Expected {wanted}, got {digest}. "
            "Check for a newer upstream release before regenerating the atlas."
        )


def acquire(path, url, checksum, check):
    if not path.exists() and not check:
        print("Downloading", path, flush=True)
        path.parent.mkdir(parents=True, exist_ok=True)
        partial = path.with_name(path.name + ".part")
        req = Request(url, headers={"User-Agent": "Orbe-Atlas/1.0 (educational cartography)"})
        with urlopen(req, timeout=180) as src, partial.open("wb") as target:
            shutil.copyfileobj(src, target)
        verify(partial, checksum)
        partial.replace(path)
    else:
        verify(path, checksum)


def extract(path):
    if path.suffix != ".zip":
        return
    with ZipFile(path) as archive:
        if path.name == "LSIB.zip":
            stem = "DoS_LSIB_v11_4_24Feb2025"
            with ZipFile(BytesIO(archive.read(stem + ".zip"))) as release:
                for ext in (".shp", ".shx", ".dbf", ".prj", ".cpg"):
                    release.extract("data/" + stem + ext, path.parent)
        elif path.name == "gshhg-shp-2.3.7.zip":
            for level in range(1, 5):
                for ext in (".shp", ".shx", ".dbf", ".prj"):
                    archive.extract(f"WDBII_shp/f/WDBII_river_f_L0{level}{ext}", path.parent)
            for name in ("LICENSE.TXT", "COPYING.LESSERv3"):
                archive.extract(name, path.parent / "WDBII_shp")
        else:
            for ext in (".shp", ".shx", ".dbf", ".prj", ".cpg", ".VERSION.txt"):
                archive.extract(path.stem + ext, path.parent)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("directory", type=Path, nargs="?", default=ROOT / "data")
    parser.add_argument("--only", choices=("earth", "music", "layers", "stories"))
    parser.add_argument("--check", action="store_true", help="Only verify original inputs stored locally")
    args = parser.parse_args()
    if args.only in (None, "earth"):
        for name, digest in MANIFEST["files"].items():
            file = args.directory / name
            acquire(file, url_for(name), digest, args.check)
            if not args.check:
                extract(file)
    if args.only in (None, "layers"):
        layers = json.loads((ROOT.parent / "public" / "layers" / "sources" / "layer-inputs.json").read_text())
        for name, info in layers.items():
            acquire(args.directory / name, info["url"], info["sha256"], args.check)
    if args.only in (None, "stories"):
        pictures = json.loads((ROOT.parent / "public" / "stories" / "sources.json").read_text())
        for key, info in pictures.items():
            acquire(args.directory / "stories" / (key + ".jpg"), info["url"], info["sha256"], args.check)
    if args.only in (None, "music"):
        root = "https://raw.githubusercontent.com/sgossner/VSCO-2-CE/" + MANIFEST["vscoRevision"] + "/"

        def sample(item):
            name, (source, digest) = item
            acquire(args.directory / "vsco" / name, root + quote(source), digest, args.check)

        with ThreadPoolExecutor(max_workers=3) as pool:
            list(pool.map(sample, MANIFEST["instruments"].items()))
    print("All requested inputs verified.")


if __name__ == "__main__":
    main()
