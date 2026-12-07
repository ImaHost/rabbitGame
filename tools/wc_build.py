"""Build the watercolor game art from picked MiniMax images.

Usage: python3 tools/wc_build.py SRC_DIR [picks.json]
- SRC_DIR holds the generator output: wc-<kind>-<id>_<n>.jpg (art-gen/minimax on the art PC)
- picks.json (default art-gen/wc-picks.json): {"unit-akane": 3, "bg-title": 1, "unit-x": "unit-x-r2_2", ...}
Writes public/art/wc/<kind>-<id>.webp (background removed, cropped, downsized) and
src/art/wc-manifest.json, which src/art/watercolor.ts loads at boot.
"""
import json
import os
import sys

import cv2
from PIL import Image

sys.path.insert(0, os.path.dirname(__file__))
from cutout import cutout  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'public', 'art', 'wc')
MAX = {'unit': 360, 'enemy': 360, 'item': 220, 'relic': 220, 'bld': 560, 'bg': 1920, 'base': 640, 'gate': 900}
KIND = {'unit': 'unit', 'enemy': 'enemy', 'item': 'item', 'relic': 'relic', 'bld': 'bld', 'bg': 'bg', 'base': 'base', 'gate': 'gate'}
BG_ID = {'villagemap': 'village'}


def field_composite(field: str, sky: str) -> Image.Image:
    """1920x640 landscape battlefield: a strip of distant hills on top, the meadow below (soft seam)."""
    W, H, HZ = 1920, 640, 96
    g = Image.open(field).convert('RGB')
    grass = g.crop((0, int(g.height * 0.62), g.width, g.height)).resize((W, H - HZ + 40), Image.LANCZOS)
    out = Image.new('RGB', (W, H))
    out.paste(grass, (0, HZ - 40))
    if os.path.exists(sky):
        k = Image.open(sky).convert('RGB')
        hills = k.crop((0, int(k.height * 0.42), k.width, int(k.height * 0.74))).resize((W, HZ + 20), Image.LANCZOS)
        mask = Image.new('L', (W, HZ + 20), 255)
        for y in range(HZ - 40, HZ + 20):
            mask.paste(int(255 * (1 - (y - (HZ - 40)) / 60)), (0, y, W, y + 1))
        out.paste(hills, (0, 0), mask)
    return out


def main() -> None:
    src = sys.argv[1]
    picks = json.load(open(sys.argv[2] if len(sys.argv) > 2 else os.path.join(ROOT, 'art-gen', 'wc-picks.json')))
    os.makedirs(OUT, exist_ok=True)
    files = []
    for name, n in sorted(picks.items()):
        kind, _, aid = name.partition('-')
        # a pick is the variant number (1-4) or a full file stem for retried jobs, e.g. "unit-kkuldanji-r2_2"
        inp = os.path.join(src, f'wc-{n}.jpg' if isinstance(n, str) else f'wc-{name}_{n}.jpg')
        if not os.path.exists(inp):
            print('missing', inp)
            continue
        tmp = os.path.join(OUT, f'.{name}.png')
        if name == 'bg-scene':
            # one painted battlefield (village left, cave top-right, meadow): 1920x696, calmer than the characters
            from PIL import ImageEnhance
            g = Image.open(inp).convert('RGB')
            g = g.resize((1920, round(g.height * 1920 / g.width)), Image.LANCZOS)
            top = min(20, g.height - 696)
            g = g.crop((0, top, 1920, top + 696))
            g = ImageEnhance.Color(g).enhance(0.78)
            g = ImageEnhance.Contrast(g).enhance(0.9)
            im = ImageEnhance.Brightness(g).enhance(1.1)
            im.save(os.path.join(OUT, 'bg-scene.webp'), 'WEBP', quality=88, method=6)
            files.append({'kind': 'bg', 'id': 'scene', 'file': 'bg-scene.webp'})
            print('bg-scene.webp', im.size)
            continue
        if name == 'bg-sky':
            continue  # only used inside the bg-field composite
        if name == 'bg-field':
            im = field_composite(inp, os.path.join(src, f"wc-bg-sky_{picks.get('bg-sky', 1)}.jpg"))
        elif kind == 'bg':
            im = Image.open(inp).convert('RGB')
            aid = BG_ID.get(aid, aid)
        else:
            cutout(inp, tmp)
            im = Image.open(tmp).convert('RGBA')
            os.remove(tmp)
        m = MAX[kind]
        if max(im.size) > m:
            im.thumbnail((m, m), Image.LANCZOS)
        fn = f'{kind}-{aid}.webp'
        im.save(os.path.join(OUT, fn), 'WEBP', quality=86 if kind == 'bg' else 90, method=6)
        files.append({'kind': KIND[kind], 'id': aid, 'file': fn})
        print(fn, im.size)
    with open(os.path.join(ROOT, 'src', 'art', 'wc-manifest.json'), 'w') as f:
        json.dump({'source': 'MiniMax image-01, picked by hand; see art-gen/wc-picks.json', 'files': files}, f, indent=1)


if __name__ == '__main__':
    main()
