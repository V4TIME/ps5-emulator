"""Derive all launcher/browser icons from the supplied logo, with no repainting."""
from pathlib import Path
import sys
from PIL import Image, ImageChops

root = Path(__file__).resolve().parent.parent
logo = Image.open(root / "public/gta6-logo.jpg").convert("RGB")
assert logo.size == (415, 738), "Unexpected supplied-logo dimensions"
top = (logo.height - logo.width) // 2
square = logo.crop((0, top, logo.width, top + logo.width))
targets = {
    "public/icon-512.png": 512,
    "public/icon-192.png": 192,
    "public/apple-touch-icon.png": 180,
    "public/favicon-64.png": 64,
    "public/favicon-32.png": 32,
}
for density, size in [("mdpi", 48), ("hdpi", 72), ("xhdpi", 96), ("xxhdpi", 144), ("xxxhdpi", 192)]:
    targets[f"android/app/src/main/res/mipmap-{density}/ic_launcher.png"] = size
for path, size in targets.items():
    image = square.resize((size, size), Image.Resampling.LANCZOS)
    destination = root / path
    if "--check" in sys.argv:
        actual = Image.open(destination).convert("RGB")
        assert actual.size == image.size and ImageChops.difference(actual, image).getbbox() is None, path
    else:
        image.save(destination)
    print(f"PASS supplied-logo icon: {path} ({size}x{size})")
