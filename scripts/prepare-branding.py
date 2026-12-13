"""Remove only edge-connected checkerboards from the two supplied JPEG logos."""
from collections import deque
from hashlib import sha256
from pathlib import Path
import sys

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SOURCES = [
    (
        "gta6-logo",
        "a764b6e86fca47aa9d8ba0a14fd12a3b9e4a044fb4e48d5d4d48a66416f12476",
        (735, 812),
        [(20, 180), (240, 280), (300, 300), (305, 400), (400, 520), (500, 650)],
    ),
    (
        "instagram-logo",
        "9dfbee6a86b62894fbf623f2a9799f9d59b2d496133e52f4d88a6b70944c9c07",
        (225, 225),
        [(112, 50), (145, 75), (112, 100), (45, 150)],
    ),
]


def remove_checkerboard(source):
    width, height = source.size
    background = bytearray(width * height)
    candidates = bytearray(width * height)
    pixels = source.load()
    for y in range(height):
        for x in range(width):
            pixel = pixels[x, y]
            candidates[y * width + x] = min(pixel) >= 120 and max(pixel) - min(pixel) <= 40
    pending = deque()

    def visit(index):
        if candidates[index] and not background[index]:
            background[index] = 1
            pending.append(index)

    for x in range(width):
        visit(x)
        visit((height - 1) * width + x)
    for y in range(height):
        visit(y * width)
        visit(y * width + width - 1)
    while pending:
        index = pending.popleft()
        x = index % width
        if x:
            visit(index - 1)
        if x < width - 1:
            visit(index + 1)
        if index >= width:
            visit(index - width)
        if index < (height - 1) * width:
            visit(index + width)

    # White glyphs inside the coloured/outlined logo are not connected to an edge.
    alpha = Image.frombytes("L", source.size, bytes(0 if value else 255 for value in background))
    result = source.convert("RGBA")
    result.putalpha(alpha)
    bounds = alpha.getbbox()
    assert bounds and 0.2 < sum(background) / len(background) < 0.8, "Unexpected logo mask"
    assert bounds[0] >= 2 and bounds[1] >= 2 and bounds[2] <= width - 2 and bounds[3] <= height - 2
    crop = (bounds[0] - 2, bounds[1] - 2, bounds[2] + 2, bounds[3] + 2)
    return result.crop(crop), crop


def main():
    for name, digest, size, protected in SOURCES:
        path = ROOT / "scripts/fixtures/branding-source" / f"{name}.jpg"
        assert sha256(path.read_bytes()).hexdigest() == digest, f"Unexpected supplied original: {path}"
        with Image.open(path) as image:
            assert image.format == "JPEG" and image.size == size, path
            source = image.convert("RGB")
        result, crop = remove_checkerboard(source)
        for x, y in protected:
            assert result.getpixel((x - crop[0], y - crop[1])) == (*source.getpixel((x, y)), 255), f"Logo detail lost: {name} at {x},{y}"
        alpha = result.getchannel("A")
        assert alpha.getextrema() == (0, 255)
        assert alpha.crop((0, 0, result.width, 2)).getbbox() is None
        assert alpha.crop((0, result.height - 2, result.width, result.height)).getbbox() is None
        assert alpha.crop((0, 0, 2, result.height)).getbbox() is None
        assert alpha.crop((result.width - 2, 0, result.width, result.height)).getbbox() is None
        destination = ROOT / "public" / f"{name}.png"
        if "--check" in sys.argv:
            with Image.open(destination) as actual:
                assert actual.format == "PNG" and actual.mode == "RGBA", destination
                assert actual.size == result.size and actual.tobytes() == result.tobytes(), destination
        else:
            result.save(destination)
        print(f"PASS supplied-logo PNG: {destination.relative_to(ROOT)} {result.size}; SHA-256 {sha256(destination.read_bytes()).hexdigest()}")


if __name__ == "__main__":
    main()
