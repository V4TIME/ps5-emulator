"""Contain the supplied transparent logo in each launcher/browser icon."""
from hashlib import sha256
from pathlib import Path
import sys
from PIL import Image, ImageOps

root = Path(__file__).resolve().parent.parent
logo = Image.open(root / "public/gta6-logo.png")
assert logo.format == "PNG" and logo.mode == "RGBA", "Prepare the supplied transparent logo first"
assert logo.getchannel("A").getextrema() == (0, 255), "Source transparency is required"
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
    padding = max(1, round(size * 0.04))
    artwork = ImageOps.contain(logo, (size - padding * 2, size - padding * 2), Image.Resampling.LANCZOS)
    image = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    image.paste(artwork, ((size - artwork.width) // 2, (size - artwork.height) // 2))
    bounds = image.getchannel("A").getbbox()
    assert bounds and bounds[0] >= padding and bounds[1] >= padding
    assert bounds[2] <= size - padding and bounds[3] <= size - padding
    destination = root / path
    if "--check" in sys.argv:
        with Image.open(destination) as actual:
            assert actual.format == "PNG" and actual.mode == "RGBA", path
            assert actual.size == image.size and actual.tobytes() == image.tobytes(), path
    else:
        image.save(destination)
    print(f"PASS supplied-logo RGBA icon: {path} ({size}x{size}); SHA-256 {sha256(destination.read_bytes()).hexdigest()}")
