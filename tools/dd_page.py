"""e2e.py / ui_fuzz.py 공용 도우미: 화면 좌표를 숫자로 박아 두지 않고 게임에서 직접 물어본다.
버튼은 글자로 찾고(Button.label), 판·대기석·상점 칸은 window.__dd.layout(src/ui/game/layout.ts)으로 계산하므로
UI 배치가 바뀌어도 스크립트를 고칠 필요가 없다."""
import time

VIEW = {"width": 1920, "height": 1080}
LAUNCH_ARGS = ["--use-gl=angle", "--use-angle=swiftshader"]

# 보이는 Button 중 글자에 label이 들어간 것의 중심 (페이지 좌표). 여러 개면 가장 나중에 만든 것(맨 위).
_BUTTON = """(label) => {
  const g = window.__dd && window.__dd.game; if (!g) return null;
  let hit = null;
  const walk = (o, sc) => {
    if (o.visible === false) return;
    if (o.hit && o.label && typeof o.label.text === 'string' && o.label.text.includes(label)) hit = [o, sc];
    (o.list || []).forEach(c => walk(c, sc));
  };
  for (const sc of g.scene.getScenes(true)) sc.children.list.forEach(o => walk(o, sc));
  if (!hit) return null;
  const [o, sc] = hit, m = o.hit.getWorldTransformMatrix(), cam = sc.cameras.main;
  // 월드 → 캔버스 논리 좌표 (세로 화면 씬은 카메라 뷰포트·줌이 다르다)
  const ox = cam.width * cam.originX, oy = cam.height * cam.originY;
  const lx = cam.x + (m.tx - cam.scrollX - ox) * cam.zoom + ox;
  const ly = cam.y + (m.ty - cam.scrollY - oy) * cam.zoom + oy;
  const r = g.canvas.getBoundingClientRect();
  return [r.left + lx * r.width / g.scale.width, r.top + ly * r.height / g.scale.height];
}"""

# 전투 화면의 칸 중심 (페이지 좌표). kind: cell(lane,row) | shop(i) | bench(slot) | logical(x,y)
_SPOT = """([kind, a, b]) => {
  const L = window.__dd.layout, g = window.__dd.game;
  const p = kind === 'cell' ? L.cellCenter(a, b)
    : kind === 'shop' ? { x: L.shopCardX(a), y: L.shopCardY }
    : kind === 'bench' ? L.benchSlots(window.__dd.getController().getState().benchSlots)[a]
    : { x: a, y: b };
  const r = g.canvas.getBoundingClientRect();
  return [r.left + p.x * r.width / L.W, r.top + p.y * r.height / L.H];
}"""


def button(page, label):
    """버튼 중심 좌표, 없으면 None."""
    return page.evaluate(_BUTTON, label)


def click_button(page, label, wait=0.0):
    """글자로 버튼을 찾아 누른다. 못 찾으면 False."""
    p = button(page, label)
    if not p:
        return False
    page.mouse.click(*p)
    time.sleep(wait)
    return True


def spot(page, kind, a=0, b=0):
    return tuple(page.evaluate(_SPOT, [kind, a, b]))


def drag(page, a, b, steps=12):
    page.mouse.move(*a); page.mouse.down()
    for i in range(1, steps + 1):
        page.mouse.move(a[0] + (b[0] - a[0]) * i / steps, a[1] + (b[1] - a[1]) * i / steps)
        time.sleep(0.02)
    page.mouse.up()
