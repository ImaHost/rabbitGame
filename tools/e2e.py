"""End-to-end check of the production build (served on :4173).
Phase A: fresh player, real pointer input for the first wave.
Phase B: all upgrades owned, an in-page bot plays to the end; checks the Result screen.
Usage: python3 tools/e2e.py  -> screenshots in reports/e2e-*.png, prints console errors.
"""
import json, time, sys
from playwright.sync_api import sync_playwright

URL = "http://127.0.0.1:4173/"
OUT = "reports/e2e-"
errors = []

def cell(lane, row):
    return 100 + 52 + 104 * lane, 96 + 52 + 104 * row

def drag(page, a, b):
    page.mouse.move(*a); page.mouse.down()
    for i in range(1, 13):
        page.mouse.move(a[0] + (b[0] - a[0]) * i / 12, a[1] + (b[1] - a[1]) * i / 12)
        time.sleep(0.02)
    page.mouse.up()

BOT_STEP = """() => {
  const c = window.__dd.getController(); if (!c) return 'no-controller';
  const s = c.getState();
  if (s.phase === 'prep') {
    for (let k = 0; k < 8; k++) {
      let any = false;
      c.getState().shop.slots.forEach((o, i) => { if (o && o.price <= c.getState().gold && c.buy(i).ok) any = true; });
      if (!any) break;
    }
    const sh = c.getState().shop;
    if (sh.levelUpCost !== null && c.getState().gold >= sh.levelUpCost + 4 && s.wave >= sh.level * 2) c.levelUpShop();
    const order = [];
    for (const r of [4, 5, 6, 3]) for (const l of [2, 1, 3, 0, 4]) order.push([l, r]);
    for (const u of c.getState().units.filter(u => u.pos.kind === 'bench')) {
      const onBoard = c.getState().units.filter(x => x.pos.kind === 'board').length;
      if (onBoard >= c.getState().deployCap) break;
      const free = order.find(([l, r]) => !c.getState().units.some(x => x.pos.kind === 'board' && x.pos.lane === l && x.pos.row === r));
      if (free) c.move(u.uid, { kind: 'board', lane: free[0], row: free[1] });
    }
    c.startBattle();
    return 'prep->' + c.getState().phase;
  }
  if (s.phase === 'battle') { c.tick(1.0); return 'battle w' + s.wave + ' base ' + s.baseHp; }
  if (s.phase === 'reward') { c.chooseRelic(s.relicChoices[0]); return 'relic'; }
  return s.phase;
}"""

def attach(page):
    page.on("console", lambda m: errors.append(f"console.{m.type}: {m.text}") if m.type in ("error", "warning") else None)
    page.on("pageerror", lambda e: errors.append(f"pageerror: {e}"))

with sync_playwright() as p:
    b = p.chromium.launch(args=["--use-gl=angle", "--use-angle=swiftshader"])
    # ---------- Phase A ----------
    ctx = b.new_context(viewport={"width": 720, "height": 1280})
    page = ctx.new_page(); attach(page)
    page.goto(URL); time.sleep(2.5)
    page.screenshot(path=OUT + "1-title.png")
    page.mouse.click(175, 790); time.sleep(0.3)          # 쉬움
    page.mouse.click(360, 970); time.sleep(2.5)          # 게임 시작
    page.screenshot(path=OUT + "2-prep.png")
    st = page.evaluate("() => { const s = window.__dd.getController().getState(); return {gold: s.gold, dice: s.dice.values, combo: s.dice.combo, shop: s.shop.slots.map(o => o && [o.defId, o.price])}; }")
    print("A prep:", st)
    page.mouse.click(85, 1145); time.sleep(0.8)          # buy first shop card
    page.mouse.click(245, 1145); time.sleep(0.8)         # buy second card if affordable
    units = page.evaluate("() => window.__dd.getController().getState().units.map(u => [u.defId, u.pos])")
    print("A units after buy:", units)
    drag(page, (183, 1020), cell(2, 4)); time.sleep(0.6)
    drag(page, (300, 1020), cell(1, 5)); time.sleep(0.6)
    page.screenshot(path=OUT + "3-placed.png")
    units = page.evaluate("() => window.__dd.getController().getState().units.map(u => [u.defId, u.pos])")
    print("A units after drag:", units)
    page.mouse.click(360, 1250); time.sleep(0.4)         # 전투 시작
    page.mouse.click(360, 1250); time.sleep(6)           # (second press if empty-board warning)
    page.screenshot(path=OUT + "4-battle.png")
    print("A phase:", page.evaluate("() => { const s = window.__dd.getController().getState(); return [s.phase, s.wave, s.baseHp, s.enemiesRemaining]; }"))
    ctx.close()

    # ---------- Phase B ----------
    meta = {"version": 1, "shards": 0, "owned": ["unseal", "unlockUnique", "unlockLegendary", "legendaryOdds", "startGold", "baseHp",
            "deploy1", "deploy2", "freeShopReroll", "freeDiceReroll", "comboBonus", "fourthDie"],
            "clears": [], "stats": {"runs": 3, "wins": 0, "bestWave": 12}}
    ctx = b.new_context(viewport={"width": 720, "height": 1280})
    ctx.add_init_script(f"localStorage.setItem('dicedef.meta.v1', {json.dumps(json.dumps(meta))}); localStorage.setItem('dicedef.ui.difficulty','easy');")
    page = ctx.new_page(); attach(page)
    page.goto(URL); time.sleep(2.5)
    page.mouse.click(360, 970); time.sleep(2.5)
    last = None; shots = {5: False, 12: False}
    t0 = time.time()
    while time.time() - t0 < 600:
        r = page.evaluate(BOT_STEP)
        st = page.evaluate("() => { const c = window.__dd.getController(); const s = c && c.getState(); return s ? [s.phase, s.wave] : null; }")
        if st and st[1] in shots and not shots[st[1]] and st[0] == 'battle':
            time.sleep(1.5); page.screenshot(path=OUT + f"5-battle-w{st[1]}.png"); shots[st[1]] = True
        if r in ("victory", "defeat") or (isinstance(r, str) and r.startswith("no-")):
            last = r; break
        time.sleep(0.05)
    print("B ended:", last, "after", round(time.time() - t0), "s")
    time.sleep(4)
    page.screenshot(path=OUT + "6-result.png")
    saved = page.evaluate("() => localStorage.getItem('dicedef.meta.v1')")
    print("B saved meta:", saved)
    b.close()

print("errors:", len(errors))
for e in errors[:30]: print("  ", e)
