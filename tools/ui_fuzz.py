"""Random taps/drags on the real UI (production build on :4173) + console error capture + screenshots.
Usage: python3 tools/ui_fuzz.py [seconds=150]"""
import json, random, sys, time
from playwright.sync_api import sync_playwright

URL = "http://127.0.0.1:4173/"
SECS = float(sys.argv[1]) if len(sys.argv) > 1 else 150
errors = []
random.seed(3)
meta = {"version": 1, "shards": 50, "owned": ["unseal", "unlockUnique", "unlockLegendary", "startGold", "deploy1", "deploy2"],
        "clears": [], "stats": {"runs": 3, "wins": 0, "bestWave": 8}}

STATE = "() => { const c = window.__dd && window.__dd.getController(); const s = c && c.getState(); return s ? {phase: s.phase, wave: s.wave, gold: s.gold, syn: s.synergies.map(x => x.id + x.count + '/' + x.tier).join(' '), units: s.units.length} : null; }"
# give the board a synergy mix so screenshots show it (uses the dev hook on the controller)
SEED_UNITS = """() => { const c = window.__dd.getController(); const r = c; if (!r.debugAddUnit) return 'no debug';
  const s = c.getState(); if (s.units.some(u => u.defId === 'sera')) return 'already';
  r.debugAddUnit('mio', 1, {kind:'board', lane:1, row:5}); r.debugAddUnit('sera', 1, {kind:'board', lane:3, row:5});
  r.debugAddUnit('momo', 1, {kind:'board', lane:0, row:5}); r.debugAddUnit('haru', 1, {kind:'board', lane:4, row:5});
  r.debugAddUnit('akane', 1, {kind:'board', lane:1, row:4}); return 'ok'; }"""

with sync_playwright() as p:
    b = p.chromium.launch(args=["--use-gl=angle", "--use-angle=swiftshader"])
    ctx = b.new_context(viewport={"width": 720, "height": 1280})
    ctx.add_init_script(f"localStorage.setItem('dicedef.meta.v1', {json.dumps(json.dumps(meta))});")
    page = ctx.new_page()
    page.on("console", lambda m: errors.append(f"console.{m.type}: {m.text}") if m.type == "error" else None)
    page.on("pageerror", lambda e: errors.append(f"pageerror: {e}\n{e.stack if hasattr(e, 'stack') else ''}"))
    page.goto(URL); time.sleep(2.5)
    page.mouse.click(360, 970); time.sleep(2.5)  # start
    print("seed:", page.evaluate(SEED_UNITS))
    time.sleep(0.6)
    page.screenshot(path="reports/v4-prep-synergy.png")
    page.mouse.click(65, 478); time.sleep(0.5)    # tap 비전 row -> tooltip
    page.screenshot(path="reports/v4-synergy-tip.png")
    page.mouse.click(360, 600); time.sleep(0.3)
    t0 = time.time(); n = 0; shot_battle = False; last_phase = None
    while time.time() - t0 < SECS:
        st = page.evaluate(STATE)
        if not st: time.sleep(0.5); continue
        if st["phase"] in ("victory", "defeat"):
            print("run ended:", st); page.screenshot(path="reports/v4-end.png"); time.sleep(3)
            page.mouse.click(360, 1150); time.sleep(2); page.mouse.click(360, 970); time.sleep(2.5)
            continue
        if st["phase"] == "battle" and not shot_battle and st["wave"] >= 2:
            time.sleep(2.5); page.screenshot(path="reports/v4-battle.png"); shot_battle = True
        a = random.random()
        if a < 0.55:
            page.mouse.click(random.randint(5, 715), random.randint(5, 1275))
        elif a < 0.8:
            x0, y0 = random.randint(130, 590), random.randint(990, 1070)
            x1, y1 = random.randint(130, 590), random.randint(216, 1200)
            page.mouse.move(x0, y0); page.mouse.down()
            for i in range(1, 7): page.mouse.move(x0 + (x1 - x0) * i / 6, y0 + (y1 - y0) * i / 6)
            page.mouse.up()
        elif st["phase"] == "prep":
            page.mouse.click(360, 1250)  # start battle (twice for confirms)
            time.sleep(0.2); page.mouse.click(360, 1250)
        n += 1
        time.sleep(0.04)
    print("actions:", n, "final:", page.evaluate(STATE))
    b.close()

uniq = list(dict.fromkeys(errors))
print("errors:", len(uniq))
for e in uniq[:20]: print("  ", e[:600])
