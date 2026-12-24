"""Lighter copies of the start-up images for phones.

A phone shows the whole globe about 900 pixels wide. The desktop images hold
four times the detail it can display and take most of the opening time on a
mobile network.
"""

from pathlib import Path

from PIL import Image

EARTH = Path(__file__).resolve().parent.parent / "public" / "earth"


def shrink(name, size, quality, crop=None):
    image = Image.open(EARTH / f"{name}.webp")
    if crop:
        left = (image.width - crop) // 2
        image = image.crop((left, 0, left + crop, image.height))
    image = image.resize(size, Image.Resampling.LANCZOS)
    target = EARTH / f"{name}-phone.webp"
    image.save(target, quality=quality, method=6)
    print(target.name, image.size, target.stat().st_size // 1024, "KB")


shrink("orbit", (960, 960), 80)
shrink("sky", (912, 1520), 95, crop=1140)
shrink("preview", (1536, 768), 80)
shrink("globe", (3600, 1800), 80)
shrink("clouds", (2048, 1024), 80)
