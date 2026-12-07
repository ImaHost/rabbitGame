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
| actor scale | units 1.15, enemies 1.08 × EnemyDef/elite scale |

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

## Parts + pivots (bunny, absolute rig px at rest; `BJ` in art/bunny.ts)
All part textures are painted at **RES = 2** (art/paint.ts) and the texture origin is the part's joint.

| bone | parent | joint (abs) | slot texture | z | seam strategy |
|---|---|---|---|---|---|
| root | – | (0, 0) ground | shadow | 0 | – |
| body | root | (0, −3) hips / squash pivot | `rb_body` | 20 | – |
| head | body | (2, −44) neck | `rb_head`, face `rb_face_*` (31), headgear (32) | 30 | head bottom −41.5 overlaps the body top −47 |
| earNear | head | (−3, −71), rot −0.2 | `<id>_ear_near` | 11 | base hidden under head / headgear |
| earFar | head | (10, −72), rot 0.04 | `<id>_ear_far` | 10 | same |
| armNear | body | (−5, −36) near shoulder | `rb_arm_near` | 36 | round shoulder cap over the body |
| armFar | body | (11, −37) far shoulder | `rb_arm_far` | 8 | behind the body, peeks out in front |
| prop | hand that holds the job prop | paw = arm (0, 10.5) | job prop | 37 near / 33 far | prop grip at its origin |
| footNear | root | (−3, −8) | `rb_foot_near` | 24 | tucked under the body |
| footFar | root | (9, −8) | `rb_foot_far` | 12 | behind the body |
| tail | body | (−14, −13) | `rb_tail` | 13 | behind the body |
| scarf | body | (−10, −40) | scarf tail (rina) | 15 | starts under the head |
Body extras (scarf wrap, pouch strap) are slots on the body bone (z 22). Arms are 10.5 rig px long and hang
along +y; the prop bone counter-rotates the arm's rest angle (+ optional `propTilt`).

Weasel (`WJ` in art/weasel.ts): body (−2, −6), neck (12, −42), ears (12, −59) in front of the head / (19, −62)
behind, shoulders (5, −36) near / (14, −37) far, feet (−2, −7) / (9, −7), tail (−12, −12) → tail2 at tail-local
(−15.5, −14) (two segments so the tail can wave).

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
- `ctx.filter` blur is used for the soft watercolor edges; browsers without canvas filters (old Safari) get
  hard-edged blots (still fine, slightly less soft).
- Logic is untouched; `Run.acc` is private, so the view derives the interpolation alpha from the game seconds it fed.

## Screenshots / videos (Playwright headless Chromium, `--use-gl=angle --use-angle=swiftshader`)
`reports/proto-battle.png` (1920×1080 mid-wave), `proto-battle-1280.png` (1280×720), `proto-battle-zoom.png`
(2× crop), `proto-gallery.png`, `proto-gallery-1280.png`, `proto-gallery.mp4`, `proto-battle.mp4`,
`proto-gallery.gif` (frame-stepped at 25 fps via `__proto.step`, H.264 yuv420p).
