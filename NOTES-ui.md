# NOTES — UI agent

## UI-003b — 가로 화면 겹침과 간격 수정

1. 타이틀 토끼 10마리를 큰 토끼 오른쪽 언덕에 두 줄로 배치해 집, 메뉴 패널, 크레딧과의 겹침을 피했습니다.
2. '수비대' 양옆에 당근과 클로버 장식을 복원했습니다. 브라우저에서 회전 시 장식 일부가 잘려 보여 기본 각도로 배치했습니다.
3. 마을 회관 말풍선의 꼬리와 건설 가능 배지를 공사 표지판에 맞췄습니다. 회관을 지은 뒤 다른 일곱 건물의 배지도 확인했습니다.
4. 마을 상세 패널의 하단을 올리고 '게임 시작' 버튼을 조금 좁혀 오른쪽 아래 배경 인물을 드러냈습니다.
5. 결과 화면의 유물 아이콘을 구분선 가까이 옮겼습니다. 유물을 눌러 설명을 확인했고, 유물이 없을 때는 패널 높이와 기록 위치를 줄였습니다.
6. 승리와 패배 부제에 디자인 시스템의 진한 갈색을 적용하고 글자를 32px로 키웠습니다.

Playwright에서 1920×1080과 1024×576으로 검증했습니다. 캡처 여섯 장은 `docs/design/ui-003b-*-after-*.png`에 있습니다. 마을 검증에는 클로버 25개를 넣은 브라우저 테스트 세션을 썼고, 결과는 승리·유물 보유와 패배·유물 없음 상태를 주입해 확인했습니다. `npm run build`와 `npm test`(102개)가 통과했습니다. 빌드에서 Vite 설정 로더와 폰트 경로 경고가 출력됐습니다.

## Files
- `src/main.ts`: Phaser.AUTO, 720×1280, Scale.FIT, bg #0b0d16. Debug hook `window.__dd = { game, getController }`.
- `src/ui/theme.ts`: dark-fantasy palette (SPEC v2), `COMBO_COL`, `style()/text()` — FONT 600/800 by default, `serif` → FONT_SERIF 800, `title` → FONT_TITLE (Latin logo only).
- `src/ui/widgets.ts`: `slice()`/`panel()` (9-slice ui_* with UI_SLICE insets, auto-shrunk for small boxes), `rule()` (gold divider), `Button` (skins gold/dark/arcane, `setSkin`), `Toaster`, `Bar`.
- `src/ui/scenes/BootScene.ts`: awaits `document.fonts.load` for every FONT_FACES entry (6 s safety timeout), then `registerArt`, then UI helper textures (`uix_*` — renamed from `ui_*` to avoid the art package's ui_ keys).
- `src/ui/game/layout.ts`: SPEC v2 table (92 px cells, board 130–590 × 216–860, zone 64–216). `rowY(y) = 216 + (y+0.5)×92`, valid for negative y.
- `src/ui/game/zone.ts` (new): enemy zone + lane preview from `wavePreview(stageId, wave)` in prep. Chips stack bottom-up above each lane's arrow (max 3 rows; a boss chip takes ~2 rows; overflow types share a compact two-entry chip with "…"). Lane total above a bobbing `ui_arrow_down`, brightness by lane size. Tapping a lane → toast with names. In battle the chips fade and arrows dim; spawns pulse the arrow.
- `src/ui/game/hud.ts`: top bar, field frame (bg_side both sides with the right one mirrored, board frame, base strip; left: deploy count and the 족보 button; right: relic crests), dice tray (combo-dice glow + `celebrate()`), bench, shop, action bar.
- `src/ui/game/panels.ts`: info, relic overlay, odds, `ComboGuide` (localStorage `dicedef.ui.comboGuideSeen`).
- `src/ui/game/fx.ts`: `combo()` (ui_banner sweep, fx_ray, fx_spark, flash; triple adds shake, ring and coin burst), serif `banner()`.

## Decisions
- Combo effects are also triggered when the dice change without an event (e.g. `debugSetDice`), so test hooks show the full roll and combo presentation.
- A reroll shows the combo banner only when the combo kind improves.
- The guide auto-opens about 1.4–2.7 s after the first roll ever (after the banner). The 족보 button pulses until the guide has been seen.
- Enemy x jitter alternates sides by uid parity (8–15 px), so queues zig-zag. Flyers draw above ground enemies.
- Dice follow-ups use a tween-based delay (`after()`). The first `time.delayedCall` in the scene fired about 2.4 s late in Phaser 4.
- Event handlers run inside try/catch. View methods ignore calls after destroy. A chain merge in one frame used to throw and freeze the loop.

## Verified (Playwright, real pointer and CDP touch input, 720×1280 / 390×844 DPR 3 / 1366×768)
Title, meta, prep with lane previews at waves 1/5/10/20, pair/straight/triple, auto-guide and button guide, buying and merging, drag highlights, drag to sell, info panel, odds, lane toast, battle at 2×, emergence and queue, relic pick by tap, defeat and Result. `applyRunResult` ran once (runs +1 and stable). No console errors. `npm run build` passes. Screenshots: `reports/ui2-*.png`.

## Known issues
- Headless runs at 12–27 fps, so effect timing in screenshots varies.
- `ui2-720-prep-w10/w20.png` include leftover effects and toasts from the bot simulating whole waves in one frame. Normal play does not do this.
- The low-gold warning was not re-shot in v2. The code is unchanged.

## Requests
None blocking. Optional: a relic icon set (crests currently show the first syllable of the name).

## v3 storybook pass (WORLD+UI agent, 2026-12-07)
- **Palette** (`theme.ts`):
  - `COL` and `TXT` are now warm storybook colors. **TXT colors are meant for light surfaces** (parchment panels): main is dark brown `#4a2e1c`, gold is amber `#c2600e`, and so on.
  - For text on wood, the field, the sky or a veil, use `bright(TXT.x)`, `TXT.cream` or `TXT.honey` with `stroke: INK_STROKE` (`#3a2214`).
  - `Fx.floatText`, `Fx.banner` and `Toaster.show` map TXT colors through `bright()` automatically, so GameScene calls did not change.
  - `COMBO_COL[k].d` is the dark variant for use on parchment. `deepen(n, k)` darkens a 0xRRGGBB color toward ink, for synergy and rarity text on parchment.
- **Surfaces**:
  - Panels, overlays and cards are parchment with a wooden frame.
  - The top bar and the Meta header are wood planks drawn with Graphics.
  - Toasts are wood plates.
  - The base strip is `bg_fence`, with the HP bar on its rail. A green "마을" tag sits on the left and heart + HP on the right.
  - The veil is warm dark brown.
- **Buttons**: label stroke depends on the skin (wood and leaf get a dark stroke). Labels and icons sit 2 px high to match the button lip.
- **hud.ts**:
  - Relic crests use `relic_<id>`. This also fixes the "없음" hint never showing (the initial signature equalled the empty relic list).
  - Side titles (시너지, 유물) are small wooden signs (`sign()`).
  - Synergy rows are parchment tiles with an ink border. An active row gets a border in its own color plus a glow, and its name uses `deepen(color)`.
  - The enemy counter uses the paw icon.
  - The dice combo glow uses normal blending (ADD vanishes on parchment).
  - The shop rarity tag is white text on the rarity color.
  - The sell zone is berry red.
- **panels.ts**:
  - The info panel header shows **job + name** (e.g. "방패병 콩떡").
  - The relic overlay uses the relic badge with a warm glow.
  - Odds labels use deepened rarity colors.
  - The guide's combo names use `COMBO_COL.d`.
- **TitleScene**:
  - Rabbit sticker, then a two-line Jua logo ("토끼 마을" / "수비대") with a cream→honey→carrot gradient and a thick brown stroke.
  - Carrot and clover ornaments flank the logo. The subtitle sits on `ui_banner`.
  - Credit line: "폰트: Pretendard · 배민 주아체 (OFL) · 아이콘: game-icons.net (CC BY 3.0)". The same line is in `art/preview.ts`.
- **ResultScene**: shows the relic badges (tap one to see its name and description). **MetaScene**: a wooden header plank and one big parchment panel behind both columns.
- `tests/run.test.ts`: updated two expected strings from 별조각 to 클로버, to match the integrator's text rename. Rules are unchanged.
- Screenshots (Playwright, 720×1280): `reports/v3-{title,meta,prep,combo-triple,guide,info,battle,battle2,relic,relic-picked,result}.png`. No console errors.

## v0.6 — 3 approach rows, items, bag, 6 synergies, village meta (WORLD+UI agent, 2026-12-07)
- **Layout** (`src/ui/game/layout.ts`, source of truth): 80 px cells; TOP 0..56; ZONE (3 approach rows) y 56..296; BOARD x 160..560 × y 296..856; side columns 0..160 / 560..720 (`SIDE.lx 80`, `SIDE.rx 640`, `w 160`). `rowY(y) = 296 + (y+0.5)·80` (valid for negative y; enemies spawn at y −3.4 → py 64). Everything from BASE (860) down is unchanged. New: `BENCH_X` (bench strip 140..590, wider than the board so 6 slots still fit), `ITEM_CARD`, `bagSlots(n)` / `BAG`.
- **Left column**: 배치 panel (y 66), 시너지 sign + 6 rows (`SYN_Y0 194`, step 62, 140×56: gem, name, `count/next`, one pip per tier threshold; tap → tooltip to the right of the column), 족보 button (y 784).
- **Right column**: 유물 sign + 3 relic slots in one row (empty slots show 5/10/15; badge tap → toast), 가방 sign + 2-column bag grid (62 px slots; grows for `bagSlots` 5+ and overflow), `n/slots` count and a drag hint. Sound toggle moved to (640, 832).
- **Shop row**: 3 unit cards 128×128 (fonts 17/19/13) + item card 116×128 (tier window with the item sticker, tier tag 기본/고급/희귀, name, compact stat line or "가방이 가득 찼어요", price; tap = `buyItem`, lock button = `toggleItemLock`) + buttons in 544..712 (새로고침 168×60, 상점 Lv 112×60, % 50×60).
- **Items**: `BagPanel` (hud.ts) owns the bag tokens. Tap a token → parchment item tooltip (desc, stat line, "끌어다 놓으면 장착 · 최대 3개 · 해제 불가"). Drag a token (prep only) → every unit gets a drop ring (green = can equip, red = 3 items, honey = hovered); drop on a unit body (board or bench) → `equipItem`; full unit → toast, token flies back. Buying flies the sticker from the card into its bag slot (`bag.hide/reveal`). `itemEquipped` → burst + "OO 장착!" + badge pop. Units show up to 3 round item badges (24 px, tier-colored ring) on their right side; the info panel has an item row (icon, name, compact stats); its stats grid shows atk (with items), interval with item attack speed, and `u.block`.
- **Lane preview** now hangs from the top approach row: caption on the sky band (y 66), chips stacked top-down from y 78 (74×24, boss 52 tall), lane total (y 174) and the bobbing arrow (y 202) below. In battle the chips fade and the arrows dim; spawns pulse them.
- **Skill FX** for the 10 new skills (GameScene.skillFx): groundStomp dust ring + shake, quickStab triple slashes, fortify orange shield glow, snare vine rings, pierceBolt lane beam to the top of the zone, honeyBuff honey glows, shieldBash stun rings, bladeDance pink slashes, arrowRain arrows falling from the zone top, moonBlessing lavender tint + heal sparkles.
- **MetaScene = the village** (rewritten): `bg_village` map with the 8 buildings at `VILLAGE_PLOTS`; texture `bld_<id>_<stageFor(level,max)>`; wooden name plate with one pip per level (padlock while 마을 회관 is missing); bouncing green "up" badge when the next level is buyable; max buildings glow; "마을 회관부터 지어 보세요!" bubble on a fresh save. Header: title, 마을 발전도 n/22 bar, clover purse. Bottom: 돌아가기 / 게임 시작.
  - Tap a building → the camera pans so it sits above the panel (`scrollY = clamp(y−500, 0, 640)`), a parchment panel slides up (Back.out): art thumbnail, name, Lv chip, desc, star pips, level track (medallion icon per effect or the recruits' portraits, name, desc, state: 완료 / cost + 지을 수 있어요 / 클로버 부족 / padlock + 이전 단계 필요·마을 회관 필요), big build button (건설하기 / Lv.N 업그레이드 · 클로버 N개 사용; "마을 회관 먼저 짓기" jumps to the hall; 최고 레벨 달성!).
  - Buying: clovers fly from the purse into the building while the purse counts down, a hammer swings 3× with dust puffs and a small shake, then the building pops into its new stage (flash, ring, sparkles, "Lv.N 완성!"), the progress bar and panel refresh. Recruit levels (`effect.unlockUnits`) then show "새 토끼 친구 합류!" with flip-reveal rarity cards (portrait, job, rarity, role + synergy).
  - **Gotchas**: every fixed UI object must be scroll-fixed *recursively* (`pinAll`) — input hit tests use each child's own scrollFactor, Container.setScrollFactor is not recursive. Delays use a tween counter (`after()`), not `time.delayedCall` (first delayedCall in a scene fires seconds late in Phaser 4). `Toaster` got an optional `fixed` flag.
- Title/Result button renamed "토끼 마을 꾸미기".
- Screenshots: `reports/v6-{title,meta,meta-panel-library,meta-after-buy,meta-panel-school,meta-recruit,meta-recruit2,meta-fresh,meta-fresh-panel,meta-build-anim,meta-townhall-built,meta-fuzz-end,prep,item-tip,item-drag,item-equipped,info,synergy-tip,prep-w3,battle,battle2,result}.png`. Script: `/tmp/v6/shots.py` (outside the repo). `tools/ui_fuzz.py 90`: 0 errors; a 160-tap random fuzz of the village: 0 errors.
- Known: the shop item card can't show long descriptions (tap the bag token for the full text); item tier label "기본/고급/희귀" is UI-only wording.

## v0.8 — landscape battle screen
- Canvas 1920×1080. Logic is unchanged: lane → screen y (116 px lanes), logic y/row → screen x (130 px, `fieldX`), enemies walk right → left.
- Left: village (wc `base-village`, shakes / splinters the fence on a leak, smokes and reddens as HP drops). Right: dungeon gate (wc `gate-dungeon`, drawn BEHIND enemies; they spawn inside the mouth). Field: `bg-field` composite (tools/wc_build.py `field_composite`).
- Bottom strip: left block synergies (3-column grid, room for ~12), centre block = the old 720-wide dice/bench/shop/action design shifted by `BX`, right block relics + bag.
- Overlays (unit info, relic choice, 족보, odds) keep the 720-wide design, centred through a root offset (panels.ts `OX/OY`).
- Board sprites use `unit_hd_*` (256) / `enemy_hd_*` (224) textures.
- TODO: Title / village / result are portrait columns (portraitCamera: viewport + zoom from the top-left; MetaScene offsets its camera bounds for that). tools/e2e.py and tools/ui_fuzz.py still click portrait coordinates and need updating.

## v0.9 — one painted scene, pastel kit, hybrid step 1
- Battlefield = one painting (`bg-scene`, from MiniMax `wc-field-d_1`, desaturated/brightened in tools/wc_build.py): cottages + diagonal fence top-left, cave top-right, meadow. Layout follows it: board x 560..1330, lanes y 164..684 (cells 110×104). No separate village/gate sprites, no lane tints; flower marks on deploy cells (prep only).
- Enemies appear at `CAVE` and run to the start of their lane (`EnemyView.emerge`).
- UI kit repainted to the redesign guide palette (docs/DESIGN_SYSTEM.md): cream panels with a light wooden rim, pastel buttons, dark-brown text, top bar → two rounded sign boards.
- Hybrid step 1 (logic): every 4th kill drops 1 gold (`KILL_GOLD_EVERY`), shop/bench usable during the wave, bench units can reinforce an empty cell mid-wave, copies that include a fighter merge at the next prep. DIFFICULTY_MULT normal 1.38. Sim (300 runs): easy/none 65.7%, easy/full 99.3%, normal/none ~15–24%, hard/full 61.7%.
