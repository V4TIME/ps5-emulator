"""Extract the clean Home artwork and adjacent Games tiles from the supplied frames."""
import argparse
from hashlib import sha256
from io import BytesIO
from pathlib import Path

from PIL import Image, ImageChops, ImageFilter

ROOT = Path(__file__).resolve().parents[1]
TILES = (34, 238, 314, 390, 466, 542, 618, 694, 770, 846, 922)


def source(name, size, digest):
    data = (ROOT / 'public' / name).read_bytes()
    with Image.open(BytesIO(data)) as image:
        if image.size != size or sha256(data).hexdigest() != digest:
            raise SystemExit(f'Unexpected supplied frame: {name}')
        return image.convert('RGB')


def feather(scene, xy, patch, margin):
    w, h = patch.size
    mask = Image.new('L', patch.size)
    bottom = h if xy[1] + h == scene.height else h - margin
    mask.paste(255, (margin, margin, w - margin, bottom))
    mask = mask.filter(ImageFilter.GaussianBlur(margin / 2))
    # Fully replace glyphs inside the feather, even low-contrast strokes.
    mask.paste(255, (2 * margin, 2 * margin, w - 2 * margin, bottom - margin))
    scene.paste(patch, xy, mask)


def interpolate(region, horizontal=False):
    # Sample only clean opposite edges, with the endpoints at the pixel centres.
    w, h = region.size
    if horizontal:
        edges = Image.new('RGB', (2, h))
        edges.paste(region.crop((0, 0, 1, h)))
        edges.paste(region.crop((w - 1, 0, w, h)), (1, 0))
        return edges.resize(region.size, Image.Resampling.BILINEAR, box=(0.5, 0, 1.5, h))
    edges = Image.new('RGB', (w, 2))
    edges.paste(region.crop((0, 0, w, 1)))
    edges.paste(region.crop((0, h - 1, w, h)), (0, 1))
    return edges.resize(region.size, Image.Resampling.BILINEAR, box=(0, 0.5, w, 1.5))


def texture(base, donor, radius):
    detail = donor.resize(base.size, Image.Resampling.BICUBIC)
    low = detail.filter(ImageFilter.GaussianBlur(radius))
    return ImageChops.add(base, ImageChops.subtract(detail, low, offset=128), offset=-128)


def clean_scene(home, poster):
    scene = home.crop((0, 12, 1280, 732))
    # Header, underline, status icons, clock, title and two lines of description.
    for box in (
        (47, 21, 154, 71), (182, 22, 273, 62),
        (919, 20, 963, 62), (987, 19, 1034, 62),
        (1057, 19, 1110, 70), (1148, 21, 1234, 62),
        (228, 154, 303, 198), (281, 157, 485, 192),
        (330, 457, 541, 496),
    ):
        fill = interpolate(scene.crop(box)).filter(ImageFilter.GaussianBlur(3))
        feather(scene, box[:2], fill, 4)
    # Keep the shoulder and strap edges sharp under the last words.
    feather(scene, (492, 457), interpolate(scene.crop((492, 457, 636, 496))), 4)
    skyline = interpolate(scene.crop((102, 457, 362, 525))).filter(ImageFilter.GaussianBlur(3))
    trees = scene.crop((20, 448, 102, 516))
    feather(scene, (102, 457), texture(skyline, trees, 5), 5)

    # Extend the dark canopy over the selected cover and its focus halo.
    canopy = interpolate(scene.crop((90, 66, 249, 225))).filter(ImageFilter.GaussianBlur(10))
    fronds = scene.crop((1, 68, 96, 218)).transpose(Image.Transpose.FLIP_LEFT_RIGHT)
    feather(scene, (90, 66), texture(canopy, fronds, 18), 8)

    # Logo: borrow skyline detail from the open stretch west of the figures.
    sky = interpolate(scene.crop((95, 324, 260, 461))).filter(ImageFilter.GaussianBlur(12))
    skyline = poster.crop((291, 317, 456, 458)).transpose(Image.Transpose.FLIP_LEFT_RIGHT)
    feather(scene, (95, 324), texture(sky, skyline, 25), 7)

    # Follow the slant of the beach across both Play and Options, then blend
    # between the water and sand samples at the two exposed ends.
    beach = Image.new('RGB', (321, 89))
    for x in range(beach.width):
        shift = round(39 * x / (beach.width - 1))
        left = scene.crop((95, 548 - shift, 96, 637 - shift))
        right = left.copy()
        right.paste(scene.crop((415, 587 - shift, 416, min(648, 676 - shift))))
        beach.paste(Image.blend(left, right, x / (beach.width - 1)), (x, 0))
    feather(scene, (95, 548), beach, 8)

    # The Friends card runs to the bottom edge; use only lateral samples.
    sand = interpolate(scene.crop((96, 641, 470, 720)), horizontal=True)
    feather(scene, (96, 641), texture(sand, scene.crop((2, 641, 94, 720)), 5), 5)

    # The recording has uninterrupted water where the photo has brackets.
    water = scene.crop((1162, 600, 1246, 686))
    ripples = poster.crop((1162, 598, 1246, 684))
    feather(scene, (1162, 600), texture(interpolate(water), ripples, 10), 7)
    return scene


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true', help='compare without writing')
    args = parser.parse_args()
    home = source('gta6-home.jpg', (1280, 751),
                  '6a35c07196bd6207b6613c0aeace849631aeebbc6b1d784d65896049529b2809')
    poster = source('gta6-opening-poster.webp', (1280, 720),
                    'e882ae130a3fe6adc673c99923a0e8b679d99718dd96534221f26cba3a41470b')
    strip = Image.new('RGB', (770, 70))
    for i, x in enumerate(TILES):
        strip.paste(poster.crop((x, 84, x + 70, 154)), (70 * i, 0))

    for name, image in [('scene', clean_scene(home, poster)), ('strip', strip)]:
        path = ROOT / 'src/assets' / f'console-{name}.webp'
        buffer = BytesIO()
        image.save(buffer, 'WEBP', lossless=True, method=4)
        data = buffer.getvalue()
        if len(data) <= 4096:
            raise SystemExit(f'Undersized output: {path}')
        if args.check:
            if not path.is_file() or path.read_bytes() != data:
                raise SystemExit(f'Missing or stale output: {path}')
        else:
            path.write_bytes(data)
        print(path.name, image.size, len(data), sha256(data).hexdigest())


if __name__ == '__main__':
    main()
