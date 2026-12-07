# Export procedural rig parts as a bitmap part set (PNGs + rig.json + index.json), as a template for artists.
# Usage: python3 tools/export_rig.py OUT_DIR id[,id...] [proto URL]   (needs the dev server; see NOTES-proto.md)
import sys, os, base64, json
from playwright.sync_api import sync_playwright
out = sys.argv[1]; ids = sys.argv[2].split(',')
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader'])
    pg = b.new_page(viewport={'width': 1920, 'height': 1080})
    pg.goto('' + (sys.argv[3] if len(sys.argv) > 3 else 'http://127.0.0.1:5173/proto.html') + '')
    pg.wait_for_function('window.__proto && window.__proto.ready()')
    for id in ids:
        files = pg.evaluate(f'window.__proto.exportRig("{id}")')
        d = os.path.join(out, id); os.makedirs(d, exist_ok=True)
        for name, data in files.items():
            if name.endswith('.json'): open(os.path.join(d, name), 'w').write(data)
            else: open(os.path.join(d, name), 'wb').write(base64.b64decode(data.split(',')[1]))
        print(id, sorted(files))
    json.dump({'sets': ids}, open(os.path.join(out, 'index.json'), 'w'), indent=1)
    b.close()
