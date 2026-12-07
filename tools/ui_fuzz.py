"""Random taps/drags on the real UI (production build on :4173) + console error capture + screenshots.
Usage: python3 tools/ui_fuzz.py [seconds=150]"""
import json, random, sys, time
from playwright.sync_api import sync_playwright
from dd_page import VIEW, LAUNCH_ARGS, click_button, spot, drag

URL = "http://localhost:4173/"   # localhost: Windows에서 vite preview는 ::1에만 붙어 127.0.0.1로는 안 열린다
SECS = float(sys.argv[1]) if len(sys.argv) > 1 else 150
errors = []
random.seed(3)
meta = {"version": 1, "shards": 50, "owned": ["unseal", "unlockUnique", "unlockLegendary", "startGold", "deploy1", "deploy2"],
        "clears": [], "stats": {"runs": 3, "wins": 0, "bestWave": 8}}

STATE = "() => { const c = window.__dd && window.__dd.getController(); const s = c && c.getState(); const inGame = !!window.__dd && window.__dd.game.scene.isActive('Game'); return s ? {inGame, phase: s.phase, wave: s.wave, gold: s.gold, bench: s.benchSlots, syn: s.synergies.map(x => x.id + x.count + '/' + x.tier).join(' '), units: s.units.length} : {inGame: false}; }"
# give the board a synergy mix so screenshots show it (uses the dev hook on the controller)
SEED_UNITS = """() => { const c = window.__dd.getController(); const r = c; if (!r.debugAddUnit) return 'no debug';
  const s = c.getState(); if (s.units.some(u => u.defId === 'sera')) return 'already';
  r.debugAddUnit('mio', 1, {kind:'board', lane:1, row:5}); r.debugAddUnit('sera', 1, {kind:'board', lane:3, row:5});
  r.debugAddUnit('momo', 1, {kind:'board', lane:0, row:5}); r.debugAddUnit('haru', 1, {kind:'board', lane:4, row:5});
  r.debugAddUnit('akane', 1, {kind:'board', lane:1, row:4}); return 'ok'; }"""

with sync_playwright() as p:
    b = p.chromium.launch(args=LAUNCH_ARGS)
    ctx = b.new_context(viewport=VIEW)
    ctx.add_init_script(f"localStorage.setItem('dicedef.meta.v1', {json.dumps(json.dumps(meta))});")
    page = ctx.new_page()
    page.on("console", lambda m: errors.append(f"console.{m.type}: {m.text}") if m.type == "error" else None)
    page.on("pageerror", lambda e: errors.append(f"pageerror: {e}\n{e.stack if hasattr(e, 'stack') else ''}"))
    page.goto(URL); time.sleep(2.5)
    click_button(page, "게임 시작", 2.5)
    print("seed:", page.evaluate(SEED_UNITS))
    time.sleep(0.6)
    page.screenshot(path="reports/v4-prep-synergy.png")
    lx, ly, W, H = page.evaluate("() => { const L = window.__dd.layout; return [L.LEFT.x0, L.LEFT.y0, L.W, L.H]; }")
    page.mouse.click(*spot(page, "logical", lx + 120, ly + 110)); time.sleep(0.5)   # tap a synergy row -> tooltip
    page.screenshot(path="reports/v4-synergy-tip.png")
    page.mouse.click(*spot(page, "logical", W / 2, H * 0.4)); time.sleep(0.3)
    t0 = time.time(); n = 0; shot_battle = False
    while time.time() - t0 < SECS:
        st = page.evaluate(STATE)
        if not st["inGame"]:
            # a random tap left the battle screen (or the run ended): get back into a run
            time.sleep(1)
            for label in ("게임 시작", "타이틀로", "돌아가기", "좋아요"):
                if click_button(page, label, 2): break
            continue
        if st["phase"] in ("victory", "defeat"):
            print("run ended:", st); page.screenshot(path="reports/v4-end.png"); time.sleep(3)
            continue
        if st["phase"] == "battle" and not shot_battle and st["wave"] >= 2:
            time.sleep(2.5); page.screenshot(path="reports/v4-battle.png"); shot_battle = True
        a = random.random()
        if a < 0.55:
            page.mouse.click(random.randint(5, VIEW["width"] - 5), random.randint(5, VIEW["height"] - 5))
        elif a < 0.8:
            src = spot(page, "bench", random.randrange(st["bench"]))
            anywhere = (random.randint(5, VIEW["width"] - 5), random.randint(5, VIEW["height"] - 5))
            dst = spot(page, "cell", random.randrange(5), random.randrange(7)) if random.random() < 0.7 else anywhere
            drag(page, src, dst, steps=6)
        elif st["phase"] == "prep":
            click_button(page, "전투 시작", 0.2)   # twice for confirms
            click_button(page, "전투 시작")
        n += 1
        time.sleep(0.04)
    print("actions:", n, "final:", page.evaluate(STATE))
    b.close()

uniq = list(dict.fromkeys(errors))
print("errors:", len(uniq))
for e in uniq[:20]: print("  ", e[:600])
