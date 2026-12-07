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
MAX = {'unit': 360, 'enemy': 360, 'item': 220, 'relic': 220, 'bld': 560, 'bg': 1600}
KIND = {'unit': 'unit', 'enemy': 'enemy', 'item': 'item', 'relic': 'relic', 'bld': 'bld', 'bg': 'bg'}
BG_ID = {'villagemap': 'village'}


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
        if kind == 'bg':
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
