# NOTES — ART agent

## v2 — dark fantasy (2026-12-07) — what the UI agent must know
- **All v2 keys are real drawings now** (placeholders removed). Keys and sizes are unchanged from `ART`.
- **bg_board is now 460×644**: 5×7 cells of 92 px. It has a faint cell grid (corner brackets in each cell plus row hairlines). It is darker at the top and has a warmer, brighter band at the base.
- **bg_enemy_zone 460×152** is a ruined stone arcade at the forest edge. Each lane has its own arch, centered at x = 46 + 92·lane. The ground continues below the wall from y≈124, and its bottom edge joins bg_board **seamlessly**, so draw the zone directly above the board with no gap. Enemies at SPAWN_Y appear inside the arches.
- **bg_side 130×800** is the LEFT column: a tree, ivy, and a ruined pillar with a torch at y≈470–520. The inner edge (x=130) is shaded. Mirror it with `setFlipX(true)` for the right column. It stretches fine to 828 tall.
- **UI_SLICE changes**: buttons are now **[16,16,16,16]** (was 20), so they slice cleanly down to 32 px tall. New entries: `frame_<rarity>` = `FRAME_SLICE` = [18,18,16,60]. This is the same inset the v1 shop card already uses. Panel [24]×4, inset [16]×4 and chips [12]×4 are unchanged.
- **frame_<rarity>**: the portrait window (10,10,148,148) and the plate (10,164,148,46) are **unchanged**. The rarity gem sits in the top border at y 0..11, so the portrait never covers it. The rarity-colored edge is in the 2 px gap around the window.
- **New `ART_ANCHORS` entries**:
  - `banner.text` {x96,y32,w368,h56}, center (280,60).
  - `arrowDown` tip (20,51).
  - `title.logo` {x60,y270,w600,h250} and `title.buttons` {y≥870}: keep the logo and the buttons inside these calm areas.
- **fx2** textures are white on transparent. Tint them and use ADD blending: fx_ray 256 (16 rays, no hard edges), fx_ring 128 (rim at r≈54), fx_spark 32, fx_glow 128.
- Text colors: on `ui_btn_gold` use dark text `#1d1508`. On `ui_btn_dark` and `ui_btn_arcane` use ivory text.
- Dice: aged bone with a gold rim and carved black pips; the 1 pip is crimson. They stay readable at 54 px.
- The icons are engraved gold, ruby, crystal and bone. `icon_reroll` is now gold, not mint.
- `fx_arrow` now has ivory fletching. No other fx_* changed.
- Generation time: about 450 ms in headless Chromium for 78 textures (the forest floor is the heavy part).
- Characters (unit_/portrait_/enemy_) are untouched.

### Files (v2)
- `src/art/ui.ts`: panel, inset, buttons, chips, banner, arrow, divider.
- `src/art/title.ts`: bg_title.
- `src/art/backgrounds.ts`: board, enemy zone, side, game. The forest floor is a continuous function of world y.
- `src/art/fx.ts`: `drawFx2`.
- `src/art/util.ts`: `PAL` plus the helpers.

### Gallery and screenshots
- The gallery (`/art-preview.html`) builds its textures through the real `registerArt` using a fake texture manager.
- It shows two SPEC-v2 screen mocks: prep, and the triple-combo moment.
- It shows 9-slice demos at realistic sizes, then every key.
- Screenshots: `reports/art2-{mock-prep,mock-combo,title,field,nineslice,kit,banner,icons,dice,frames,fx}.png`.

---

All art is procedural Canvas 2D (no image files, no network fonts, no deps). The `ART` key map,
texture sizes and `registerArt(scene)` signature in `src/art/index.ts` are unchanged.
Generating every texture takes about 120 ms (headless, software canvas).

## Files
- `src/art/index.ts`: `registerArt`, which fills every key using the `canvasTex` pattern. It also adds an export, `ART_ANCHORS` (see below).
- `src/art/util.ts`: color math, path helpers, outlined capsules, glow, sparkle, and `outlined()` (the sticker outline). Seeded PRNG.
- `src/art/chibi.ts`: `drawChibi(ctx, def, size=128)` and `drawPortrait(ctx, def, size=160)`, plus a per-girl `COSTUMES` table.
- `src/art/enemies.ts`: `drawEnemy(ctx, def, size=112)`.
- `src/art/dice.ts`: `drawDie(ctx, n, size=80)`.
- `src/art/frames.ts`: `drawFrame(ctx, rarity, w, h)` and `FRAME_LAYOUT`.
- `src/art/icons.ts`, `fx.ts`, `backgrounds.ts`: `drawIcon`, `drawFx`, `drawBoardBg`, `drawTitleBg`.
- `art-preview.html` + `src/art/preview.ts`: the gallery. It does not use Phaser.
  Run `npx vite --host 127.0.0.1 --port 5174 --strictPort --bypass-lock` and open `/art-preview.html`. The `--bypass-lock` flag is needed while another Vite server is running.
- Screenshots: `reports/art-units.png`, `art-units-detail.png`, `art-portraits-cards.png`, `art-enemies.png`, `art-ui-fx.png`, `art-backgrounds.png`, `art-variants.png`, `art-ingame.png`.

## How each girl is told apart
Hair color and style, accessory silhouette, prop, outfit, and expression:
- **Rina**: auburn ponytail with a red ribbon. Silver armor, blue skirt, gold-star heater shield, greaves.
- **Momo**: pink twintails with a white flower. Blue sailor outfit, slingshot raised, open smile.
- **Haru**: long green hair under a green hood and cape. Tunic, boots, bow with an arrow nocked, calm eyes.
- **Sora**: pale-blonde bob with a gold halo. White habit with a blue capelet, praying hands with a gold rosary.
- **Mio**: ice-blue long hair, big navy witch hat. Crystal staff, white stockings.
- **Akane**: black high ponytail. Red muffler covers her mouth (she is the silent ninja) and its tails blow sideways. Kunai, leg wraps, sharp eyes.
- **Sera**: yellow side-buns with cat ears and a cat tail. Purple dress with a lightning hem, star wand, fang grin.
- **Noa**: side braid and round glasses. Brown coat with a satchel, gold coin, smug `:3` mouth.
- **Astra**: very long silver hair and a jeweled crown. Starry navy gown, floating glowing book.
- **Chrono**: lavender long twintails with a clock-gear pin. Gothic dress with frills, hugs an hourglass, sleepy half-lidded eyes.

An id that is not in `COSTUMES` falls back to a costume chosen by its role. Any `UnitLook` combination renders; `reports/art-variants.png` covers all 7 hair styles, 10 accessories and 10 props.

## Anchors for the UI (texture pixels)
- **unit_<id>** (128×128, transparent, no baked shadow):
  - Feet bottom is at y≈123, hair top at y≈20. The witch hat reaches y≈0; the halo, crown and cat ears reach y≈10–13.
  - Face center is ≈(64,47) and the eyes are at y≈53.
  - Props stick out sideways to about x 30–100.
  - **Use `setOrigin(0.5, 123/128 ≈ 0.96)`** so the feet sit exactly on the anchor. `setOrigin(0.5, 1)` floats them about 5 px × scale. `ART_ANCHORS.unit.originY` holds this value.
- **portrait_<id>** (160×160): a bust on a rarity-tinted rounded square (2 px inset, radius 22) with a white rim and a darker fade at the bottom.
- **enemy_<id>** (112×112, centered):
  - The ground shadow is baked at y≈93–101. The bat's shadow is faint, at y≈102, to show it is flying.
  - Body center is ≈(56,60). Bosses fill more of the box; the crown top is at y≈20.
- **frame_<rarity>** (168×220, opaque dark inside):
  - Portrait window: x10 y10 w148 h148. Draw the portrait at (84,84), scaled 148/160.
  - Name plate: x10 y164 w148 h46.
  - These are exported as `FRAME_LAYOUT` and `ART_ANCHORS.frame`.
- **fx_*** work with normal or ADD blending.
  - **arrow points to +x** (rotate it by atan2).
  - meteor falls from the upper right; its head is at about (22,43).
  - slash is a diagonal swoosh.
  - orb is white/lavender, so it can be tinted.
- **die_n**: (v1) superseded, see v2.
- **bg_board / bg_title**: (v1) superseded, see v2.

## Deviations
- The chibis are about 2.3 heads tall, not 2.5. I chose a slightly bigger head so they read better at 64–104 px. To change it, edit `BODY_LIFT` / `HEAD_SCALE` in `chibi.ts`.

## v3 palette — warm storybook "토끼 마을 수비대" (WORLD+UI agent, 2026-12-07)
Character agent: please match these so sprites sit naturally on the new world.
- **Outline / ink**: warm dark brown `#4a2c1a` (deepest `#3a2214`). Never pure black, no plum/violet ink. Line weight in the UI kit is ~2–3 px at 1× (rounded joins).
- **Cel shadow tint**: warm `#8a5a3c` at low alpha (or mix toward `#7a4a52` dusk rose), not cool violet.
- **Highlights**: cream `#fff6e2`.
- **Parchment / panels**: `#fff4dc` (light) · `#f6e6c4` · `#ecd3a4` (shade). Text on parchment `#4a2e1c`.
- **Wood**: `#d9a066` light · `#b87a44` mid · `#8a5530` dark · `#5c3519` deep.
- **Leaf green**: `#9bd86a` light · `#6cb94a` · `#4a9236` · `#2f6b2a` dark.
- **Carrot orange**: `#ffb35c` light · `#ff8a2a` · `#e0691a` · `#a5440f` dark.
- **Honey gold**: `#ffe08a` · `#ffc94a` · `#e9a227` · `#9a6510`.
- **Sky / sunset**: `#ffd7a0` (horizon) · `#ffab7a` · `#f08a8a` · `#b98ac9` (dusk lavender, top). Day sky accent `#8fd3ff`.
- **Berry red** (hp loss, danger, boss): `#e8505b`, dark `#a32a3a`.
- **Forest at dusk** (enemy zone, behind enemies): `#3d4a3a` · `#2c3530` · shadows `#22282a`, with warm sunset rim light `#ffb47a`. Enemies should keep a light-ish rim or clear outline to pop on dark green.
- **Board meadow**: grass `#a8d872` / `#8cc65a`, carrot-row soil `#c08a5a` / `#9c6a40`. Units stand on light green — avoid very light-green clothing without a dark outline.
- Rarity colors (types.ts): see RARITY_COLOR (v3 retune noted below if changed).

## v3 characters — "토끼 마을 수비대" (bunnies + their natural enemies)
Owner: character-art agent. Files: `src/art/chibi.ts`, `src/art/enemies.ts`, gallery `art-chars.html` + `src/art/preview-chars.ts` (character-only, imports nothing from the UI/background modules). The `#chars` section of `art-preview.html` shows the same textures through `registerArt`.

**Contract is unchanged:** `drawChibi(ctx, def, 128)`, `drawPortrait(ctx, def, 160)` and `drawEnemy(ctx, def, 112)`. The `ART_ANCHORS` values in `index.ts` stay valid:
- **unit**: feet bottom at y≈123.6, center x 64. Head top is y 23. Ears reach y≈1–5; the witch hat and star crown reach y≈2–4.
- **unit face**: eyes at y 51.5 (x 53.5 / 74.5), nose at y 58.5. `ART_ANCHORS.unit.eyeY = 53` / `faceY = 47` are off by a few px but harmless.
- **unit extents**: props stick out to x≈17 (Haru's arrow) and x≈122 (Akane's muffler tails). Nothing is baked under the feet.
- **portrait**: drawn at scale 1.75. The unit-space point (64,55), between the eyes and the nose, maps to (80,76). Ears and tall hats are cropped at the top on purpose.
- **enemy**: the ground shadow is at y 97–98 (rx 22–38) and the body is centered at about (56,60). The crow's shadow is a faint one at y 103, because it flies. Bosses fill y 2–100.

### Construction
- Everything lives in a 128 unit space. `cel()` gives each shape a flat fill with a shadow crescent at the lower right (light comes from the upper left), an optional highlight, and a thin line in `mix(color, INK)`.
- At the end there is one `outlined(…, INK='#3b2417', ~1px, 0.95)` dark-brown sticker edge.
- Legendary sparkles are drawn after the outline, so they are never outlined.
- **Bunny body**: a mochi-shaped head (37.5–90.5 × 23–69.5) with a muzzle, blush and big glossy eyes. Eye moods are normal, bright, gentle, sharp and sleepy. Mouths are ω, open with buck teeth, grin, flat, cat, o, and hidden behind the muffler.
- **Torso**: either short (tunic) or a flared robe down to y 115. The legs are stubs, the feet are big fur ovals, and a cotton tail sits at (85.5,104).
- **Ears** (`look.ears`):
  - `up`: two upright ears of length 25.
  - `tall`: narrower ears of length 29.
  - `lop`: drawn in front, hanging beside the face down to y≈67.
  - `flop`: the right ear is up. The left ear has an upright base behind the head and a flap folded down-left, drawn after the headgear so it sits over the bandana or hat.
  - With `witchHat`, the ears are splayed out under the brim.
- **Headgear**: drawn after the head. `leafHood` has a back part behind the head, and its ears are drawn after the hood rim, so they poke through.
- **Props**: each has a pose, which sets the arm curves and paw positions. The prop has a back part (drawn before the arms) and a front part (drawn after). Coin and hourglass draw the paws over the prop.
- **Per-id extras** come from `COSTUMES`: outfit, eyes, mouth, brows, cape, scarf, glasses, pouch, pin, tipTint, snow, stars, bolt, gears, tuft. An unknown id falls back to the costume for its headgear.
- **Rarity shows in the costume**:
  - common: plain cloth.
  - rare: belts, collars and leaf details.
  - magic: trims and motifs.
  - unique and legendary: gold trims and gold cuffs.
  - legendary: sparkles as well.

### How each bunny is told apart (at 64–90 px)
- rina: cream, iron dome helmet with a leaf plume, quilted blue tunic, big round shield with a carrot.
- momo: brown with a flopped ear, red polka-dot bandana, mustard overalls, slingshot raised with an acorn, acorn pouch.
- haru: grey, tall ears through a green leaf hood, leaf cape, bow drawn with a green-fletched arrow.
- sora: white with lop ears, crown of daisies and dandelions, green dress with a cream apron, staff with a dandelion puff and herbs.
- mio: snow-white with blue ear tips, navy witch hat, white fur collar, snowflakes, ice-crystal staff.
- akane: charcoal with tall ears, steel-plated headband, red muffler covering the mouth with tails blowing right, kunai, sharp red eyes.
- sera: golden with a fur tuft, goggles on the forehead, purple robe with a lightning hem, lightning wand with sparks.
- noa: orange with lop ears, newsboy cap with a clover, round gold glasses, brown vest, big clover coin.
- astra: lavender-silver with tall ears, gold star crown, starry navy robe and cape with gold trim, floating open book, sparkles.
- chrono: lilac with a flopped ear, tilted mini top hat with a clock face, sleepy eyes, frilled coat with gears, glowing hourglass, sparkles.

### Enemies (ids unchanged, shapes from `look.shape`)
- `slime` / weasel: slim upright, bandit mask, sly grin, curled tail.
- `goblin` / fox: scout mid-stride, teal scarf, dagger, big white-tipped tail.
- `orc` / wolf: wide grey wolf in a dented breastplate, pauldrons and nose-guard cap.
- `bat` / crow: wings spread wide, body higher, yellow beak and eyes, faint far shadow.
- `splitSlime` / mole: round, miner helmet with a glowing lamp, big claws, dirt clods.
- `slimelet` / moleKit: fluffy round baby.
- `bigSlime` / wolfChief: horned iron helmet with a gold crown, spiky mane, glowing red eyes, scar and war paint, tattered red cape.
- `kingSlime` / foxWitch: purple witch hat and robe, three tails, foxfire wisp, staff with a glowing orb.

**Data tweak:** I lightened akane's `look` colors (fur `#45404f`, furShade `#b07890`, outfit `#4a3d66`) so that the black bunny keeps some interior contrast. Nothing else in the data changed.

**Screenshots** (in `reports/`): `art3-units1.png`, `art3-units2.png`, `art3-unitsSmall.png`, `art3-portraits.png`, `art3-enemies1.png`, `art3-enemies2.png`, `art3-enemiesGame.png`, `art3-gallery-chars.png`.

### v0.6 — 10 new bunnies (character-art agent, 2026-12-07)
These use the same system and the same contract (`drawChibi` / `drawPortrait`, feet at y≈123, portrait face at about (80,76)). All the new code is one block in `chibi.ts` marked "v0.6 bunnies". The old switches call into it first: `drawHeadgearV6`, `drawHeadgearBackV6`, `poseV6`, `propBackV6`, `propFrontV6`, `drawTorsoV6`, and `drawShoulders` (pauldrons and capelet, drawn over the arms).

**New costume fields:** `patch`, `shirt`/`plaid`/`stripes`, `neckScarf`, `kerchief`, `crouch`/`lean`, `soot`, `honeyPot`, `quiver`, `halo`, `wind`, and the capes `veil` and `royal`.

**New outfits:** scout, smith, dress, ranger, plate, hakama, longcoat and gown. The new eye mood is `wink`.

How each one is told apart:
- **gamja** (common guard): tan lop ears, straw hat with a red band and a wheat stalk, red-gingham shirt, blue overalls with a potato patch. Holds a pitchfork diagonally across the body in a "port arms" guard stance, with the tines at the upper left.
- **jwinun** (common assassin): grey-brown with tall ears and grass sprigs behind the ears.
  - The scout hood is pulled down into an olive cowl.
  - A tan scarf blows to the left (akane's muffler blows to the right).
  - Crouches 7 px and leans 0.07 rad, holding a short sword.
  - I dropped the hood-up version because it read as haru at 64 px.
  - **Its face sits about 7 px lower than the other bunnies' in the unit texture.** The portrait follows the crouch, so the portrait face is still at (80,76).
- **hodu** (rare guard): brown, iron goggles with amber lenses on a leather strap, a soot smudge and an orange neckerchief. Leather apron with tongs in the pocket. The sledgehammer stands head-down on the ground at the right.
- **somsatang** (rare control): pink fluffy lop ears, cotton bonnet with a lace edge, lavender ribbon and a pink chin bow. Lavender dress with a lace hem. Holds a glowing cat's-cradle string between the paws (실뜨기), with a pink yarn ball and knitting needles at the left foot.
- **bangul** (magic shooter): silver with a flopped ear and a winking left eye. Navy slouch cap whose droopy tip ends in a gold bell. Blue capelet with a gold trim, and a bell buckle. Holds a crossbow across the chest, aiming right (haru aims left).
- **kkuldanji** (magic support): honey fur, beekeeper hat with the ears poking through, and a sheer mesh veil at the back and sides. Bee-striped shirt under cream overalls with a honeycomb patch. Raises a honey dipper with a drip, holds a honey pot at the left hip, and has a tiny bee.
- **bawi** (unique guard): the bulkiest silhouette.
  - Plate torso with pauldrons and a red tabard with a gold rock emblem.
  - Knight helm with cheek guards, a gold face rim, ear slots, and a red horsehair crest that arches to the right.
  - Tall red tower shield on the left.
- **dalbit** (unique assassin): navy-black with tall ears and gold eyes. Silver circlet with a crescent. A sheer pale veil covers the lower face, and a luminous lavender veil flows out on both sides. Navy hakama with gold trim, and two curved blades swept outward.
- **haneul** (legendary shooter): white with a sky tint. Teal feathered cap with a gold trim and a long white-and-sky feather. Teal long coat with a gold-trimmed cream front. A quiver is behind the left shoulder, and a tall white-and-gold longbow is held at the right. Has wind curls and sparkles (unoutlined flourish).
- **dalqueen** (legendary support): cream lop ears, gold crown with a glowing crescent moon. White gown with lavender overskirt panels and gold lacing, and a lavender royal mantle. Moon scepter with a moonstone. A soft unoutlined halo sits behind the figure (also in the portrait), plus sparkles.

**Extents:**
- gamja's pitchfork tines reach x≈4 and y≈45.
- haneul's feather reaches y≈2, and the bow spans x 95–114.
- dalbit's blades and veil reach x≈14 and x≈114.
- bawi's crest reaches y≈0 and x≈104.
- dalqueen's mantle hem reaches y≈124.

**Gallery:** `art-chars.html` now lays out 20 units. The `#unitsSmall` view is 2 × 10. The new `#pairs` section shows look-alike pairs at 64 px with pure silhouettes.

**Screenshots:** `reports/art4-units1.png`, `art4-units2.png`, `art4-new10-2x.png`, `art4-unitsSmall.png`, `art4-pairs.png`, `art4-portraits.png`.

**Caveat:** the `'angry'` brow shape actually slopes like a worried brow (inner end higher). It is hidden under akane's headband and barely visible on sera, so I left it unchanged. Don't use it on a bare forehead.

## v3 storybook — world + UI kit (WORLD+UI agent, 2026-12-07)
Theme: "토끼 마을 수비대", warm storybook sunset village. Palette constants: `P3` in `src/art/util.ts` (see "v3 palette" above). The old `PAL` is still exported, but nothing uses it.
- **Keys and sizes are unchanged.** `UI_SLICE` is unchanged: panel [24], inset [16], buttons [16], chips [12], and `FRAME_SLICE` [18,18,16,60].
- **New keys**:
  - `ART.relic(id)` → `relic_<id>`, 96×96. A round wooden badge with a parchment disc and a game-icons emblem. Registered for every relic in `RELICS`. Unknown ids fall back to a clover.
  - `ART.deco.{carrot,rabbit,clover,sunflower}` → `deco_*`, 96×96 sticker ornaments with a cream rim. Used on the title and meta screens.
  - `ART.bg.fence` → `bg_fence`, 720×44. A picket fence with a gate in the middle. Its rail plank at y 13..31 holds the HP bar. The UI draws it at y 852 (BASE.y0 − 8).
- **UI kit** (`ui.ts`):
  - panel: rounded wooden frame (about 8 px) around cream parchment, with brass nails in the corners.
  - inset: recessed tan parchment.
  - Buttons are chunky candy buttons with a 5 px bottom lip, so the visual center is about 2 px above the middle:
    - btnGold: carrot/honey. Use dark brown text `#4a2410`.
    - btnDark: wood. Use cream text with a brown stroke.
    - btnArcane: leaf green. Use white text with a dark green stroke.
  - Chips are stickers: normal = cream (dark text), elite = honey, boss = berry.
  - banner: a cream scroll with green swallowtails and a four-leaf clover crest. The text area is unchanged.
  - arrow: a chunky carrot-orange arrow with an ink outline. The tip is still at (20, 51).
  - divider: a vine with leaves and a clover. `widgets.rule()` now draws this texture.
- **frame_<rarity>**: rounded card with a painted-wood border tinted by rarity, a soft rarity-tinted window and a parchment name plate (dark text). The badge in the top border has t+1 dots. Legendary adds clovers and a sparkle; unique and legendary add leaf sprigs in the corners.
- **Dice**: ivory face on a maple body with a brown outline. The pips are green three-leaf clovers. The 1-face is one big golden four-leaf clover with a glow. Readable at 46–54 px.
- **Icons**: sticker style (game-icons silhouettes, brown ink outline, gradient fill, gloss).
  - gold: a coin stamped with a carrot.
  - heart: berry red.
  - shard: four-leaf clover (클로버).
  - lock: honey padlock.
  - star: honey.
  - reroll: carrot arrows.
  - info: sky disc.
  - speed: fast-forward.
  - dice: rolling dice with a gold clover.
  - **skull: a paw print** (enemies remaining).
  - crown: honey.
  - `stickerIcon(ctx, key, x, y, size, [top, bottom])` in `icons.ts` draws any game icon in this style.
- **Backgrounds** (`backgrounds.ts`, `scenery.ts`, `title.ts`):
  - The meadow is drawn once in world coordinates, so the zone/board seam is invisible.
  - Each lane has a worn soil path. One carrot tuft sits per cell on each lane border. There are a faint plot checker, clovers and flowers, warm soft-light from the upper left, and a fence shadow at the bottom.
  - Enemy zone: a sunset sky strip, a dusky distant tree line, a dark forest mass, and a big round tree on each lane border (x = 92·k), so the 5 gaps are centered on the lanes. Bushes, fireflies and two pairs of glowing eyes complete it.
  - Side column: forest edge in local y 0..150, then a mushroom house, sunflowers, a lantern and a carrot crate in the spaces the HUD leaves open.
  - bg_game: a sunset landscape with a village. Below y 892 it becomes a wooden "table" behind the HUD panels.
  - bg_title: sunset over the village, with the sun on the horizon at about y 600, light rays, perspective carrot rows, and framing trees and fences. The logo band y 150..420 is kept calm.
  - `scenery.ts` holds reusable props: tree, bush, mushroomHouse, cottage, sunflower, lantern, carrotCrate, carrotTuft, cloud, fence, hills, flower.
- **fx** retune:
  - slash: warm cream/orange.
  - heal: leaf green.
  - orb: honey/peach.
  - arrow: cream head and green fletching.
  - fx2 textures are still white.
- Screenshots are in `reports/v3-*.png`. The art gallery was not re-shot; only its credit line changed.

## v0.6 — field rescale, items, village (WORLD+UI agent, 2026-12-07)
- **Field** (`backgrounds.ts`): CELL 80. `bg_board` 400×560, `bg_enemy_zone` **400×240** (3 approach rows: sunset sky band 0..52, dusky tree line, forest mass with big round trees on the lane borders x = 80·k and dark hollows at the lane centers where monsters step out (y≈64), then two shadowed meadow rows with ferns/stumps/pebbles/mushrooms on the lane borders), `bg_side` **160×800** (forest edge 0..240 lines up with the zone). The meadow is still one world-space painting (WORLD_TOP −240), seam invisible.
- **Items** (`items.ts`): `ART.item(id)` = `item_<id>` 96×96 stickers, hand-drawn in the cel style, cream sticker rim (`outlined`) + soft drop shadow: carrotSword (carrot blade, leaf guard), acornHelm (scaled acorn-cap dome, gold band, leaf stem), featherBoots (sky boot, fur cuff, feather, heel wing), honeyPotion (round flask, honeycomb, drip, ribbon), cloverCharm (gold pendant with a four-leaf clover), stickyJam (gingham-lid jam jar, strawberry label, drip), thornVest (leaf-green vest with thorns and vine belt), goldenCarrot (game-icons carrot in gold + sparkles). `ensureItemTex(scene, id)` draws a generic gift for unknown ids.
- **Village** (`village.ts`): `bg_village` 720×1280 (sunset sky + windmill, hills, meadow, dirt roads from the south gate to a cobbled plaza and every plot, plot clearings, pond, carrot patch, trees, fence along the south edge). `ART.building(id, stage)` = `bld_<id>_<0..3>` 260×240, ground at (130, 224) (`BLD_ANCHOR`). Stage 0 = construction site (dug plot, foundation stones, stakes + red rope, plank pile, nail sack, signpost with the building's emblem, hammer); 1 small; 2 bigger/decorated; 3 max (gold trim, flags with clover emblems, bunting, lanterns, sparkles, glow). Per building: 마을 회관 (timber hall → clock/bell tower, carrot weathervane), 당근 창고 (shed → red gambrel barn with hay loft → + silo with a carrot dome), 울타리 (gate posts → wooden watchtowers → stone towers, shields, stone wall), 훈련장 (bunny dummy + target → striped tent + sword rack → flags, trophy), 잡화점 (stall → green-roof shop with window display and coin sign → bunting), 클로버 신전 (stone altar with floating clover → pillared gazebo → glowing dome, light beam, floating clovers), 도서관 (stone house → two storeys with round window → observatory tower with telescope), 토끼 학교 (tiny schoolhouse → bigger with cupola, chalkboard, swing → bunny-ear cupola, clock, balloons). `stageFor(level, max)` maps levels to stages; `VILLAGE_PLOTS` holds the map positions/scales. Emblems use game-icons via `stickerIcon`.
- **Icons**: `icon_bag` (knapsack), `icon_hammer` (claw hammer), `icon_up` (upgrade arrow). New game-icons in `tools/gameicons.py` PICK (fetched from github.com/game-icons/icons into vendor/game-icons): lorc/crossed-swords, lorc/claw-hammer, delapouite/shopping-bag, lorc/knapsack, lorc/archery-target, delapouite/stone-wall, delapouite/school-bag, lorc/target-dummy, delapouite/upgrade. CREDITS.md regenerated.
- The art gallery (`art-preview.html`) shows the new field sizes and a "village" section (items, all building stages, the map).

## v0.7 — watercolor illustrations (MiniMax image-01)
- 52 assets (20 units, 8 enemies, 8 buildings, 8 items, 5 relics, 3 backgrounds), 4 variants each, one picked by hand (`art-gen/wc-picks.json`).
- Style string: flat 2D hand-drawn, soft watercolor + colored pencil on paper, thin warm brown ink outlines, muted pastel, "NOT 3D". The mint background and "game asset" wording made image-01 drift to 3D figurines, so jobs ask for plain white paper.
- Units use `art-gen/minimax/kongtteok-idle_4.jpg` (the style the user chose) as subject reference.
- Boot: `preloadWatercolor` → `registerWatercolor` (draws each picture into the old key/size/anchor) → `registerArt` fills whatever is missing.
- Portraits: face (≈43% down the figure) placed at (80, 80) because shop cards crop a band around y≈76.
- Buildings: stage 0 keeps the procedural construction site; stages 1–3 are the finished painting at 74/88/100 % (stage 1 desaturated).
- `bg-battlefield` (16:9 side view) is for the landscape version; the portrait game does not use it yet.
- Known: 꿀단지 first job failed on MiniMax's side (500 infer error); the retry is `wc-unit-kkuldanji-r2`.
