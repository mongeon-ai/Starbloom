"""Turn the painted PNGs in skins-raw/<theme>/ into the small WebP files the game loads, in skins/<theme>/.

Run: python tools/skins/convert.py [theme ...]
skins-raw/ holds the full-size originals (not committed); the prompts are in tools/skins/<theme>.json.
"""
import sys
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
SIZES = {'card': (512, 768), 'deck': (512, 768), 'spirit': (420, 420), 'token': (256, 256), 'bg': (1920, 1080)}


def fit(im, w, h):
    """Scale to cover w x h, then crop the middle."""
    s = max(w / im.width, h / im.height)
    im = im.resize((round(im.width * s), round(im.height * s)), Image.LANCZOS)
    x, y = (im.width - w) // 2, (im.height - h) // 2
    return im.crop((x, y, x + w, y + h))


def convert(theme):
    src, dst = ROOT / 'skins-raw' / theme, ROOT / 'skins' / theme
    dst.mkdir(parents=True, exist_ok=True)
    n = 0
    for p in sorted(src.glob('*.png')):
        kind = p.stem.split('-')[0]
        w, h = SIZES[kind]
        im = Image.open(p)
        im = im.convert('RGBA') if kind == 'token' else im.convert('RGB')
        out = fit(im, w, h)
        out.save(dst / (p.stem + '.webp'), 'WEBP', quality=82 if kind != 'bg' else 72, method=6)
        n += 1
    hero = src / 'card-comet-3-0.png'
    if hero.exists():  # the picture on the theme picker
        fit(Image.open(hero).convert('RGB'), 480, 360).save(dst / 'preview.webp', 'WEBP', quality=80, method=6)
    total = sum(f.stat().st_size for f in dst.glob('*.webp'))
    print(f'{theme}: {n} pictures, {total / 1e6:.1f} MB')


for t in sys.argv[1:] or ['arcanum', 'tengriheim', 'hyperbloom']:
    convert(t)
