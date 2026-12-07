# NOTES — side-view + cut-out rig prototype (2026-12-07)

Standalone page `proto.html` (entry `src/proto/main.ts`). It does not touch the main game: index.html,
src/ui, src/art and src/game behave exactly as before. `npm run build` emits `dist/proto.html` next to
`dist/index.html` (vite `build.rolldownOptions.input`). Dev: `npm run dev` → http://localhost:5173/proto.html

URL flags: `?gallery=1` opens the animation gallery, `?speed=2|3`, `?capture=1` (preserveDrawingBuffer for
frame grabs). Debug hook: `window.__proto = { game, scene(), ready(), pause(), step(ms, n), frame() }` —
`pause()` + `step()` advance the game frame by frame (smooth recordings regardless of headless fps).

## What it shows
- A real `Run` (src/game, fixed seed `PROTO_SEED`, wave number `PROTO_WAVE = 5` for enemy scaling), board set with
  `debugAddUnit` (starter unit removed): 콩떡 (rina) 1★ lane 1 / 2★ lane 3 in row 1 (front), 도토리 (momo) 2★
  lane 2 row 3 and 1★ lane 4 row 4. `debugStartBattle(protoSpawns())`: 15 weasels over ~23 s, one elite in lane 3
  (src/proto/scenario.ts). Headless result: no leaks, the 2★ guard dips to ~11–20% hp, the 1★ guard to ~60%,
  wave clears at ~40 s; then "방어 성공!" and an automatic restart after 4.5 s.
- Top bar: 재시작, 1×/2×/3×, 애니메이션 갤러리. Bottom strip is a placeholder for dice / bench / shop.
- Gallery: rina, momo, weasel large, cycling through their states with a label, plus a grid of small copies that
  each loop one state (대기/배치/공격/스킬/피격/기절/방어 자세; 대기/걷기/공격/피격/죽음).

## Render mapping (src/proto/layout.ts)
| | |
|---|---|
| logical size | 1920×1080, Scale.FIT |
| cell | 116 px |
| top bar | y 0..72 |
| lanes | y 150..730, lane 0 at the top; `laneGround(l) = 150 + l·116 + 0.72·116` is the feet line |
| logic y → x | `rowX(y) = 300 + (6.5 − y)·116` — row 6 (next to the fence) x 300..416, row 0 x 996..1112 |
| approach | y −3..−1 → x 1112..1460 (forest-shaded), SPAWN_Y −3.4 → x 1448 (inside the tree line) |
| base | BASE_LINE 6.8 → x ≈ 265 (the picket fence) |
| village | x 0..250 |
| bottom strip | y 756..1080 (dice / bench / shop placeholder) |
| actor scale | units 1.3, enemies 1.3 × EnemyDef/elite scale |

Drawing order: one container, sorted by feet y every frame (lower lane = in front; heads overlap the lane
above, which reads fine). Bars / stars / numbers sit above all actors.
Engaged enemies (`blockedBy` or `inContact`) are drawn 10 px closer to their wall so bites and shield shoves
visibly connect. Enemy x is interpolated between logic steps (drawn one 0.05 s step behind using
`(fed − s.time)/TICK`), measured per-frame deltas are constant (no stutter).

## Rig architecture (src/proto/rig)
- `types.ts` — data model: `RigDef` = bones + slots + clips + loops + stances (+ face textures, band, glow, anchors).
- `math.ts` — affine matrices, easing, keyframe tracks `[t, value, ease]`.
- `RigActor.ts` — one Phaser Container per character with a FLAT list of part images (draw order = slot z,
  independent of the hierarchy). The skeleton is solved in TS each frame and each image gets its bone's
  position / rotation / scale (skew dropped; squash stays small). Pose per frame:
  `loop (idle | walk) × loopWeight + clip (0.1 s crossfade from the previous clip's frozen pose) + stance (0.15 s blend)`.
  Faces swap textures (clip face track > stance > sleepy / blink > neutral). Hit flash = FILL tint on every part.
  Extras: ground shadow (shrinks while airborne), elite aura (glow + ground ring), prop glow (ADD), slingshot band
  (Graphics between the fork tips and the pull hand), KO stars orbiting the head.
  API: `play(name, {rate, onMark, onDone})`, `markDelay(clip, mark, rate)`, `setLoop('idle'|'walk')`,
  `setMoveSpeed(rigPx/s)` (walk phase advances with distance → planted feet don't slide), `setStance(name|null)`,
  `flash()`, `reset()`, `pointOf(bone, x, y)`, `headTop()`, `muzzle()`, `setAura(color|null)`, `update(dtGame)`.
- `presets.ts` — loops (`bunnyIdle`, `weaselWalk`, `weaselIdle`) and clips per role (`guardPreset`,
  `shooterPreset`, `weaselClips`). Clips are plain data (tracks per bone/channel), so new roles are new tables.

Rig px: 1 rig px = 1 screen px at actor scale 1; ground point (0,0); +x = forward; every rig is authored facing
RIGHT and enemies are flipped with `facing = −1`.

## Art style v2 ("동글동글" pass, after user feedback)
- Bunny = one big soft mochi head sitting low on a pudgy egg body (≈1.7 heads). There is no neck: the head
  overlaps the body by ~9 px and its outline fades out under the chin (`destination-out` radial fade), so head and
  body read as one shape. Arms and feet are stubby round nubs, ears are soft rounded leaves, no sharp corners.
- Outline (`paint.ts outline()`): thin warm brown `#7d5a43`, 1.7 rig px, drawn BEHIND the fill at 2× width (only
  the outer half shows; overlapping sub-paths merge into one silhouette), with tiny dash breaks + a faint wider
  second pass, so it reads hand-drawn and soft.
- Fill (`wash()`): flat base, one soft shade gradient (light from the upper right), blurred pigment pooling at the
  rim (wet edge), a soft highlight bloom, faint paper grain. Gear is simplified to soft blobs.
- Face: tiny wide-set dot eyes placed low, tiny mouth, blush ovals. Expressions: neutral, blink, sleepy,
  attack (`>_<`), cast (`^ ^`), hurt (teary), ko (spirals).
- Weasel: chubby upright bean body, oval head with a short round snout, thin dark eye stripe, sly amber eyes,
  small round ears, long fluffy tail with a dark tip — rounded, but still the villain (darker fur, narrowed eyes).

## Parts + pivots (bunny, absolute rig px at rest; `BJ` in art/bunny.ts)
All procedural part textures are painted at **RES = 2** (art/paint.ts) and the texture origin is the part's joint.
Slot ids are the bitmap part names (see the bitmap spec below).

| part (slot id) | bone | parent | joint (abs) | z | seam strategy |
|---|---|---|---|---|---|
| — | root | – | (0, 0) ground | 0 (shadow) | – |
| body | body | root | (0, −2) bottom of the egg / squash pivot | 20 | – |
| head | head | body | (2, −30) inside the head/body overlap | 30 | head bottom −25.5 overlaps body top −34; chin outline fades |
| face (face_*) | head | | same joint as head | 31 | texture swap per expression |
| hat | head | | same joint as head | 32 | covers the ear bases |
| earL (near ear) | earNear | head | (−5, −60), rot −0.2 | 11 | base hidden under head / hat |
| earR (far ear) | earFar | head | (10, −61), rot 0.04 | 10 | same |
| armF (near arm nub) | armNear | body | (−6, −24) | 36 | round cap over the body |
| armB (far arm nub) | armFar | body | (12, −25) | 8 | behind the body |
| prop | prop | arm holding it | paw = arm-local (0, 5.5) | 37 near hand / 33 far hand | grip at the prop's origin |
| footL (near foot) | footNear | root | (−4, −5) | 24 | tucked under the body |
| footR (far foot) | footFar | root | (9.5, −5) | 12 | behind the body |
| tail | tail | body | (−14, −12) | 13 | behind the body |
| scarf (body extra) | body | | body joint | 22 | – |
| scarfTail | scarf | body | (−10, −28) | 15 | starts under the head |

Weasel (`WJ` in art/weasel.ts): body (−1, −3), neck (11, −30), earL (12, −50) in front of the head / earR (21, −52)
behind, armF (6, −26) / armB (14, −27), footL (−3, −5) / footR (9, −5), tail (−12, −12) → tail2 at tail-local
(−14, −11) (two segments so the tail can wave).

## Bitmap part spec (AI-generated / artist-drawn parts)
The rig accepts PNG parts per character and falls back to the procedural parts for anything not supplied.
Code: `src/proto/rig/bitmap.ts` (`fetchManifests` → `queueBitmapLoads` in preload → `registerBitmapOrigins` →
`applyBitmapParts` inside `rigFor`).

**Folder layout** (served from `public/`, so it ships in `dist/` too):
```
public/rig/index.json            { "sets": ["rina", "momo"] }     ← list the ids that have a set
public/rig/<id>/rig.json         manifest (below)
public/rig/<id>/<part>.png       one transparent PNG per part
```
`<id>` is the game id (unit defId such as `rina`, `momo`; enemy defId such as `slime` for the weasel).
URL flag `?rigbase=<folder>` reads another folder (e.g. `?rigbase=rig-sample`). The top bar shows
"비트맵 파츠: <ids>" when sets are active. A missing index / manifest / PNG simply keeps the procedural part.

**Example set**: `public/rig-sample/rina/` = the procedural 콩떡 exported to PNGs (`window.__proto.exportRig('rina')`,
or `python3 tools/export_rig.py public/rig-sample rina` with the dev server on :5173). `proto.html?gallery=1&rigbase=rig-sample` renders it identically
(`reports/proto-gallery-bitmap-rina.png`). Use it as the template for new sets.

**Drawing rules**
- Draw the character **facing RIGHT** (enemies too; the game flips them), 3/4 view, light from the upper right.
- Scale: `pxPerRig` PNG pixels per rig px (default **2**). At actor scale 1, 1 rig px = 1 screen px; units are shown
  at ~1.3×. Reference bunny height ≈ 66 rig px to the top of the head, ≈ 88 with ears → paint the whole bunny
  ≈ 180 px tall at 2×. Gallery zooms to ~3.6×, so 2× parts look slightly soft there; 3× (`pxPerRig: 3`) is fine.
- Each part is its own PNG with transparent padding; include the part's outline. Every joint needs OVERLAP: the
  child must extend past its joint under/over the parent (round shoulder caps, ear bases tucked under the head,
  head bottom covering the top of the body, feet tucked under the body) so rotating parts never show gaps.
- Draw limbs/ears in their REST pose (arms hang down, ears up). Rest angles come from the rig (arm rest rotation,
  ear tilt), so a part rotates around its pivot.
- Faces: either separate `face_<expr>.png` overlays (same canvas size + pivot as head.png; expressions `neutral`,
  `blink`, `sleepy`, `attack`, `cast`, `hurt`, `ko`; missing ones fall back to neutral) or paint the face on
  head.png and set `"proceduralFace": false`. With neither, the procedural face is drawn over the bitmap head.
- hat / face PNGs are positioned by their pivot = the **neck joint**, i.e. use the same canvas and pivot as head.png.

**Part names** (L/R = screen left/right for a rig facing right: L = near side, R = far side)
`body, head, face_<expr>, hat, earL, earR, armF (near arm, in front of the body), armB (far arm, behind), footL, footR,
tail, tail2 (enemies), prop (held item), scarf (body accessory), scarfTail`. Any other name becomes an extra slot on
`"bone"` (default body).

**rig.json**
```json
{
  "id": "rina",
  "pxPerRig": 2,                          // PNG px per rig px (default 2)
  "replaceAll": false,                    // true: drop procedural parts this set doesn't replace (face excepted)
  "proceduralFace": true,                 // false: no procedural face over a bitmap head
  "parts": {
    "body":  { "pivot": [42, 72],  "at": [0, -2],   "z": 20 },
    "head":  { "pivot": [56, 104], "at": [2, -30],  "z": 30 },
    "earL":  { "pivot": [36, 60],  "at": [-5, -60] },
    "prop":  { "pivot": [24, 30] },
    "bow":   { "pivot": [10, 10], "bone": "head", "z": 33, "file": "ribbon.png" }
  },
  "anchors": { "muzzle": [0.3, -12.8], "glow": [2.5, 0], "bandTipA": [-3.4, -12.9], "bandTipB": [3.9, -13.4], "bandRest": [0.3, -12.5] }
}
```
- `pivot`: the joint inside the PNG, in PNG pixels (texture origin).
- `at` (optional, primary parts only): where that joint sits in absolute rig px at rest (ground (0,0), facing right).
  It moves the bone; children keep their offsets. Without `at` the default skeleton joint is used (tables above).
- `z` (optional): draw order override. `file` (optional): PNG name (default `<part>.png`).
- `anchors` (optional): prop-local rig px for the projectile muzzle, the skill glow and the slingshot band when a
  bitmap prop differs from the procedural one.

**Splitting AI art into parts** (MiniMax etc.): generate a full-body turnaround-free side view on a plain
background, then cut layers with overlap (repaint the hidden area under each cut, e.g. the body top under the head,
the shoulder under the arm). Export each layer as a PNG at the same scale, measure pivots in an image editor, list
them in rig.json. Check in the gallery (`?gallery=1&rigbase=...`) that idle / attack / KO show no gaps.

## State timings (game seconds; 2×/3× scale everything)
| state | duration | key moments |
|---|---|---|
| idle (bunny) | loop 1.6 | breathing sy ±2.4%, head bob ≈2 px, ear sway, tail wiggle; blink every 2.2–4.2 s (0.13 s); sleepy face 1.6 s every 8–14 s when no enemies |
| place / hop | 0.42 | falls from −24 px, lands 0.16 (`land` mark → dust), squash 0.21, settle 0.42 |
| attack guard | 0.55 | lean back 0–0.18, shield shove **strike 0.25**, recover |
| attack shooter | 0.6 | pull 0–0.2, **release 0.25** (+recoil), recover |
| skill guard (shieldUp) | 0.85 | crouch, hop 0.31, shield slam + swell + glow **cast 0.5** |
| skill shooter (volley) | 0.88 | jump, glowing slingshot, shots 0.38 / 0.5 / 0.62 |
| hurt | 0.42 | knockback + white flash 0–0.07, teary face to 0.42 |
| KO | 0.9, holds | stagger, flops backward by 0.45 with a bounce, spiral eyes, stars from 0.55 |
| weasel walk | 0.55 per cycle at 60 rig px/s | stance foot slides back at ground speed, body bob ×2 |
| weasel attack | 0.5 | wind-up 0.15, **bite/claw 0.22**, recover |
| weasel hurt | 0.3 | knockback + flash, squeezed eyes |
| weasel die | 1.0, holds | tips over backward by 0.45, fades 0.55–1.0 |
| guard stance `block` | while holding enemies | shield raised forward, leaning in, small shove tremble |

Attack clips are sped up (`rate`) when the unit's attack interval is shorter than the clip.

## Event → animation sync (src/proto/battle.ts)
The logic resolves hits instantly; the view shows them on the strike frame:
- `attack` → unit plays `attack` (rate-fitted); the following `damage` events of that batch are scheduled at
  strike (+ acorn flight `|dx| / 1100 px/s`, 0.12–0.45 s for ranged). Melee strike = spark + dust at the target.
- `skill` → `skill` clip; damage events after it are assigned to the shot marks (volley) or the cast mark.
- `enemyAttack` → weasel `attack`; the unit's damage lands at the bite (0.22).
- `enemyDied` / `unitKO` wait for the last scheduled hit on that uid. HP bars only move when a hit is shown,
  so bars, numbers and strikes always agree. `baseHit` → enemy vanishes in a puff at the fence, heart "-1", shake.
- Blocking guards get the `block` stance; the shield stays raised while enemies push.

## How to add a bunny
1. Paint its costume in `art/` (copy `rinaParts()` / `momoParts()`): `earArts(id, accent, fold?)`, a headgear
   texture in head-art coordinates (joint = neck), a prop texture in local coordinates (grip at 0,0), optional
   body extras (joint = hips) and a scarf/cape tail. Use `wash()` (one soft shade + edge pooling + highlight +
   2.3 px `LINE` outline) and `blot()` for soft unoutlined patches. Keep the accent to one color.
2. Add a `BunnyCostume` in `characters.ts` (ears, hat, prop, which hand holds it, arm rest angles, `propTilt`,
   body extras, muzzle / band / glow anchors) and register the parts in `registerProtoArt`.
3. Pick (or write) a role preset in `rig/presets.ts`. Missing roles: mage (staff charge + swing), support
   (raise prop + sparkle), assassin (dash–slash–return: root.x track out and back), control (spin yarn /
   hourglass wave). They reuse `place`, `hurt`, `ko`.
4. Add it to `RIGS`. The battle view picks rigs by `defId`, so it works with any unit the logic places.

## How to add an enemy
Paint parts like `weaselParts()` (body, head, 4 faces neutral/attack/hurt/ko, ears, arms, feet, tail), write a
`xxxRig()` like `weaselRig()` with its own bones, give it `walk` / `idle` loops and `attack` / `hurt` / `die` clips
(the weasel ones are a good base; flyers would replace the walk with a hover loop and skip feet), add to `RIGS`.

## Left for the full migration
- Paint 18 more bunny costumes + 7 enemies (fox, wolf, crow (flying: hover loop, higher ground offset), mole,
  mole kit, wolf chief, fox witch); presets for mage / support / assassin / control; boss-sized rigs.
- Replace the main GameScene field (720×1280 portrait) with the landscape layout: HUD (dice / bench / shop /
  synergies / relics / bag) re-laid for 1920×1080, drag-and-drop onto lanes, lane preview at the forest edge,
  skill FX for the 18 other skills in side view, portraits/cards from the new art (render a rig to a texture).
- Mobile portrait: decide between letterboxed landscape or a rotated layout.
- Possibly bake rig parts into one atlas per character (now ~12 small canvases each, ~45 total, all < 1 s).
- Two damage numbers on the same target in the same frame can overlap (random x jitter only); stagger them.
- The bitmap loader has been tested with the exported sample set (identical render); `at` overrides and
  `replaceAll` are implemented but not yet exercised by a real hand-made set.
- `ctx.filter` blur is used for the soft watercolor edges; browsers without canvas filters (old Safari) get
  hard-edged blots (still fine, slightly less soft).
- Logic is untouched; `Run.acc` is private, so the view derives the interpolation alpha from the game seconds it fed.

## Screenshots / videos (Playwright headless Chromium, `--use-gl=angle --use-angle=swiftshader`)
`reports/proto-battle.png` (1920×1080 mid-wave), `proto-battle-1280.png` (1280×720), `proto-battle-zoom.png`
(2× crop), `proto-gallery.png`, `proto-gallery-1280.png`, `proto-gallery-bitmap-rina.png` (bitmap sample set),
`proto-gallery.mp4` (8 s), `proto-battle.mp4` (6 s from t = 10.5 s), `proto-gallery.gif` (4 s, 900 px)
— frame-stepped at 25 fps via `__proto.pause()/step()`, H.264 yuv420p.
