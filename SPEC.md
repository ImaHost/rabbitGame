# DICE DEFENSE (working title) — Prototype Spec v0.1

Roguelite lane-defense. Each wave: roll 3 dice → the pips become gold → buy anime-girl units from a 3-slot shop → place/merge them on a 5×7 board → enemies march from the top (12 o'clock) down 5 lanes to the base at the bottom (6 o'clock). Base HP 0 = run lost. Clear 20 waves = stage cleared. Meta currency ("별조각", shards) buys permanent upgrades between runs.

All player-facing text is **Korean**. Code/comments English.

## Repository layout and ownership

```
SPEC.md                       this file (integrator)
src/config.ts                 title, logical size 720x1280, font (integrator)
src/game/types.ts             SHARED CONTRACT (integrator) — do not change existing names/shapes
src/game/constants.ts         balance numbers (integrator; logic agent may read only)
src/game/data/*.ts            units, enemies, stage1 waves, relics, upgrades (integrator)
src/game/index.ts             public logic API (logic agent implements bodies; keep signatures)
src/game/*.ts                 logic internals (LOGIC agent)
tools/sim.ts, tests/*.test.ts balance bot + tests (LOGIC agent)
src/art/**                    procedural canvas art (ART agent); src/art/index.ts keys are the contract
art-preview.html, src/art/preview.ts  standalone art gallery (ART agent)
src/main.ts, src/ui/**        Phaser 4 scenes and UI (UI agent)
NOTES-<agent>.md              each agent's notes: decisions, deviations, requests to others
```
Never edit files owned by another agent. If you need a contract change, write it in your NOTES file and work around it.

Commands: `npm run build` (tsc + vite), `npm test` (vitest), `npm run sim -- --runs 1000`, `npx vite --host 127.0.0.1 --port 5173` for a dev server. Headless Chromium is available via Python Playwright (`from playwright.sync_api import sync_playwright`) for screenshots — use it to look at your work. Phaser is v4 (`import Phaser from 'phaser'`), API mostly identical to Phaser 3.

## Coordinates
- Board: `LANES=5` columns (lane 0 = left), `ROWS=7` rows (row 0 = top, row 6 = bottom next to the base).
- Enemy `y` is a continuous row coordinate. Spawn at `y=-0.5` (just above row 0). An enemy whose `y >= 6.8` has reached the base: deal `baseDamage`, remove it (no split, no death event — emit `baseHit`).
- A unit at (lane,row) has its center at (lane,row). Distance unit→enemy = euclidean between (unit.lane, unit.row) and (enemy.lane, enemy.y), in cells.

## Run flow (phases)
1. `createRun(opts)` → phase `prep`, wave 1. Prep start does: revive/heal units, roll dice (gold credited), refresh shop.
2. Prep: player may `rerollDie` (only while `dice.locked === false`), `buy`, `rerollShop`, `toggleLock`, `levelUpShop`, `move`, `sell`. Any shop action (buy / rerollShop / levelUpShop) or `startBattle` sets `dice.locked = true`.
3. `startBattle()` → phase `battle`. UI calls `tick(dt)` every frame (dt may be larger with 2× speed; internally step in fixed `TICK=0.05`).
4. Battle ends when every spawn has happened and no enemies are alive.
   - If `baseHp <= 0` at any moment → phase `defeat`, emit `runEnd`.
   - Else wave cleared: interest `min(5, floor(gold/10))`, +3 gold on elite wave, +10 gold on boss wave, shards (below). Emit `waveCleared`.
   - Wave 20 cleared → phase `victory`, stage-clear shards, emit `runEnd`.
   - Waves 5, 10, 15 (elite/boss) → phase `reward` with 3 random relics not yet owned (`relicChoices`), emit `relicOffered`. `chooseRelic(id)` applies it and starts the next prep.
   - Otherwise immediately start the next prep (wave+1).

## Economy
- Dice: roll `3 + meta.extraDice + nextDiceBonus` d6 (nextDiceBonus is consumed). `baseGold` = sum of ALL dice.
- Combo over all dice, priority triple > straight > pair > none:
  - triple: some face appears ≥3 times → bonus = 2 × (highest such face); also the shop gets one **guaranteed** offer of the highest rarity that has non-zero effective odds at the current shop level (replace slot 0, mark `guaranteed: true`).
  - straight: three consecutive distinct values present → bonus 4 gold and +1 free shop reroll this wave.
  - pair: some face appears ≥2 times → bonus 2 gold.
  - Meta `comboBonusPct` multiplies the combo bonus (floor). Relic `gamblerCoin`: triple bonus ×2, pair bonus 0.
- Die reroll: free while `freeRerollsLeft > 0` (1 per wave + meta), then paid `[2,4,6,8,10]` (last value repeats). Reroll one die; recompute combo; adjust gold by the delta of (baseGold+comboGold) minus the paid cost. Not allowed once `dice.locked`. Relic `leadDie`: die index 0 is always ≥4 (`max(4, roll)`).
- Interest at wave end: 1 per 10 gold held, max 5.
- Start gold 0 (+ meta startGold).
- Unit price by rarity: common 3, rare 5, magic 8, unique 12, legendary 18. Sell refund: `ceil(0.8 × invested gold)` (invested = sum of prices of all copies merged into it).

## Shop
- 3 slots, level 1..6. Level-up cost from lv1: 4, 8, 12, 16, 20. Reroll cost 2 (relic `merchantLedger`: 1); free rerolls first (meta `freeShopRerollsPerWave` + straight combo).
- Odds per level in `constants.SHOP_ODDS` (common, rare, magic, unique, legendary %).
- Unlocked rarities at start: common, rare, magic. unique/legendary need meta `unlockRarity`. A locked rarity's % moves to the highest **unlocked** rarity. Legendary bonus (meta `legendaryBonusPct` + relic `starRibbon` 3) applies at level ≥5 only if legendary unlocked: add to legendary, subtract from common (not below 0). Expose the effective table in `shop.odds`.
- Pity: at level ≥4, count manual rerolls without any unique+ offer; at 15, the next roll guarantees one unique+ (if unlocked) and resets the counter.
- Unit choice within a rarity: uniform over `UNITS` of that rarity.
- Prep start refresh: unlocked slots get new offers; locked offers survive and become unlocked; bought (null) slots refill.
- `buy(slot)`: needs gold ≥ price. The new unit goes to the first free bench slot. If the bench is full it is still allowed when the purchase completes a merge (owner has two other copies of that defId at 1★). Otherwise fail `"대기석이 가득 찼습니다"`.

## Merge
After every buy: if 3 units share `defId` and `star`, merge into one with `star+1` (max 3). The survivor: a board unit if any (lowest uid), else the lowest-uid bench unit. The other two are removed. Repeat (chain merge 3×2★ → 3★). Merged unit: stats recomputed, hp full, mana 0. Emit `merged`.

## Board rules
- `deployCap` (6 + meta) max units on the board. `benchSlots` 6 (v0.7.1, was 4).
- `move(uid, to)`: prep only; swap if target occupied; moving bench→board fails when it would exceed `deployCap` (swaps are fine).
- Units knocked out (hp 0) stay KO for the rest of the wave; at the next prep all units revive with full hp, mana 0.

## Units
- Stats from `UnitDef` (1★). hp and atk × `STAR_STAT_MULT[star-1]` (1, 1.8, 3.2). atkInterval, range unchanged.
- Basic attack: when cooldown ready, pick a target among alive enemies within `range` (flying ones only if `canHitAir`): the one with the **largest y** (closest to base); tie → lowest hp. Damage = atk; physical damage × (1 − armor); ×1.5 if target `vulnerableUntil > time`. Mana +10 per attack. Emit `attack` + `damage`.
- When a unit is hit by an enemy: mana +5; damage × (1 − shield reduction) while `shieldUntil > time`.
- Mana full → cast skill (mana → 0). If a skill has no valid target, keep mana full and retry next tick. Emit `skill` with targets/cells.

### Skills (`values[star-1]` = v)
| skill | unit | effect | 3★ extra |
|---|---|---|---|
| shieldUp | 리나 | self damage reduction v (0.4/0.5/0.6) for 3s | also units at (lane±1, same row) |
| volley | 모모 | 3 shots at current target, each atk×v physical | each shot hits every enemy in the unit's lane within range (pierce) |
| poisonArrow | 하루 | one hit atk×1 + poison: dps atk×v magic for 5s (refresh, keep max dps) | when a poisoned enemy dies, enemies within 1.5 cells get the same poison |
| heal | 소라 | heal the board ally with lowest hp% (< 100%) by v | first cast each wave also heals base +1 (not above max) |
| frostNova | 미오 | on current target cell: enemies with |lane−tl|≤1 and |y−ty|≤1.5 take atk×v magic + 30% slow 2s | also freeze 1s |
| shadowStep | 아카네 | hit the enemy with the largest y anywhere for atk×v physical | if it kills, recast immediately (max 3 casts total) |
| chainLightning | 세라 | atk×v magic to current target, then bounce to nearest un-hit enemy within 2.5 cells; 5 hits | 10 hits |
| invest | 노아 | `nextDiceBonus = max(nextDiceBonus, v)`; only the first cast per wave counts | (v=2) |
| meteorShower | 아스트라 | 8 meteors on random alive enemies (seeded RNG), each atk×v magic | 16 meteors + freeze 1s |
| timeStop | 크로노 | all enemies `frozenUntil = time + v` | also `vulnerableUntil` same time |

Poison ticks every step: `poisonDps × TICK` magic damage while `time < poisonUntil`.

## Enemies
- Spawn per `StageDef.waves[w-1].spawns` at `spawn.at` seconds; hp = base × `1.12^(w−1)` × difficulty (easy 0.8 / normal 1 / hard 1.4) × (elite ? 5 : 1). Elite: baseDamage 3, scale 1.4.
- Move down at `speed` cells/s × (1 − slowPct while slowed); frozen → no move, no attack.
- Blocking (ground enemies only): the first board unit (not KO) below the enemy in the same lane blocks it when `enemy.y >= unit.row − 0.85` and `enemy.y <= unit.row` and the unit holds fewer than `block` enemies. A blocked enemy stops and attacks the unit every `atkInterval` (damage `atk`). If the unit is KO'd, its enemies are released. If capacity is full, the enemy walks past (through) the unit.
- Flying enemies never get blocked.
- Death: hp ≤ 0 → emit `enemyDied` (x=lane, y), spawn `splitInto` children in the same lane at y−0.15·i with child hp scaled the same way (wave/difficulty, not elite). kingSlime additionally spawns 2 slimes each time its hp crosses 75%, 50%, 25%.

## Shards (meta currency)
Per cleared wave: normal 20% chance of 1, elite 3, boss 8. Stage clear: 10, plus 50% chance of +10. Each award × difficulty (easy 1, normal 1.5, hard 2), rounded. Lost runs keep shards earned. `applyRunResult` adds `shardsEarned` to meta, updates stats/clears.

## Meta
`MetaState` saved as JSON under `META_STORAGE_KEY` in a `KeyValueStore`. Upgrades in `data/meta.ts`: each bought once, needs all `requires` owned and enough shards. Effects are additive and applied at `createRun`.

## Relics (in-run)
leadDie, gamblerCoin, merchantLedger, guardianBell (+5 max hp and +5 hp immediately), starRibbon. See `data/meta.ts`.

## Determinism
All randomness through one seeded PRNG (mulberry32) created from `opts.seed`. Same seed + same actions = same run.

## Art (contract in src/art/index.ts)
Texture keys/sizes: `unit_<id>` 128×128 full-body chibi (feet near bottom center), `portrait_<id>` 160×160 bust, `enemy_<id>` 112×112 centered, `die_<1..6>` 80×80, `frame_<rarity>` 168×220 shop card frame, `icon_*` 48×48 (gold, heart, shard, lock, star, reroll), `fx_*` 64×64 (slash, bolt, frost, meteor, heal, poison, arrow, orb), `bg_board` 520×728 field, `bg_title` 720×1280. All drawn procedurally with Canvas 2D — no external image files, no network fonts. Rarity colors: `RARITY_COLOR` in types.ts.

## UI (Phaser 4, logical 720×1280 portrait, Scale.FIT, centered)
Scenes: Boot (registerArt) → Title (start run with difficulty easy/normal/hard, meta upgrades, title text from config) → Meta (12 upgrades grouped by branch, shards, buy) → Game → Result (victory/defeat, shards earned, back to title). Reward (relic pick) is an overlay inside Game.

Game layout (y ranges, logical px):
- 0–64 top bar: 웨이브 n/20 (+ 엘리트/보스 tag), base HP (heart), gold (coin), shards earned.
- 64–96 spawn strip "적 등장".
- 96–824 board: 5×7 cells of 104 px, x 100–620 (bg_board under it). Lane arrows optional.
- 824–856 base strip "기지" with HP bar.
- 864–964 dice tray: dice sprites (tap a die = reroll it, show cost), combo label + gold gained; greyed when locked.
- 972–1068 bench: 6+ slots.
- 1076–1216 shop: 3 cards (frame + portrait + name + rarity label + price, lock toggle), reroll button (cost), level-up button (cost, current level + odds tooltip).
- 1224–1280 action bar: "전투 시작" in prep; in battle "2배속" toggle + remaining enemies.
Interaction: drag units between board cells and bench (touch + mouse). Tap a unit → info panel (name, rarity, role, star, hp/atk, skill desc + 3★ desc, sell button with refund). Units on board render `unit_<id>` with star pips and hp/mana bars; enemies render `enemy_<id>` with hp bars at (lane, y). Use `drainEvents()` each frame for effects: projectiles/flashes for attacks, floating damage numbers, skill fx, merge burst, base hit shake, dice roll animation, toasts for `waveCleared`. Must work with mouse and touch, no keyboard required. Korean text everywhere. Save meta with `browserStore()`; call `applyRunResult` + `saveMeta` once at run end.

---

# v2 — Dark fantasy overhaul (2026-12-07)

Player feedback being addressed: (1) enemies walked through units → FIXED in logic (they now queue; see below);
(2) the board needs free rows ABOVE it where monsters appear, with a per-lane preview of what is coming
(counts per enemy type, a down arrow per lane, bosses as a bigger icon); (3) players don't know what "족보" is,
and combos need more spectacle; (4) the background is monotonous and the UI looks childish → dark fantasy look.
Characters (unit_/portrait_/enemy_ textures) stay as they are.

## Logic changes already made (integrator)
- Ground enemies can no longer pass a standing unit. The first `block` enemies of a lane queue fight it; the rest wait
  behind with spacing `QUEUE_GAP` (0.35 rows); no overtaking inside a lane. Flying enemies still ignore units.
- Enemies spawn at `SPAWN_Y = -1.5` (inside the enemy zone above row 0). Coordinates are unchanged otherwise:
  row r center ↔ y = r; the base line is y ≥ 6.8.
- `wavePreview(stageId, wave)` → 5 `LanePreview { lane, total, items: { enemyId, count, elite, boss }[] }` (bosses first).
- `DiceState.comboDice?: number[]` = indices of the dice forming the combo (for highlighting).
- `COMBO_INFO` (types.ts): label / rule / example / reward text per combo, for the combo guide.
- Exported from src/game/index.ts: `wavePreview`, `SPAWN_Y`, `BASE_LINE`, `QUEUE_GAP`, `COMBO_INFO`.

## New layout (logical 720×1280, portrait)
| area | y range | notes |
|---|---|---|
| top bar | 0–60 | wave n/20 + tag, base HP, gold, shards |
| enemy zone | 64–216 | x 130–590; 5 lane columns of 92 px; `bg_enemy_zone`; preview chips in prep; enemies emerge here |
| board | 216–860 | x 130–590; 5×7 cells of **92 px** (`bg_board` is now **460×644**) |
| base strip | 860–892 | |
| dice tray | 898–986 | |
| bench | 992–1070 | |
| shop | 1076–1216 | |
| action bar | 1222–1278 | |
| side columns | x 0–130 and 590–720, y 64–892 | `bg_side` decor (right side mirrored); left: deploy count + "족보" guide button; right: relics |
Pixel mapping: `px(lane) = 130 + (lane + 0.5) × 92`, `py(y) = 216 + (y + 0.5) × 92` (works for negative y in the enemy zone).

## Lane preview (enemy zone, prep phase)
For each lane with enemies in the coming wave: stacked chips (`ui_chip`, `ui_chip_elite`, `ui_chip_boss`), each =
enemy icon (scaled `enemy_<id>` ~34 px) + "×N" in bold; at most 3 chips per lane (+"…" if more types).
Bosses: a large icon (~64 px) on a crimson chip labelled "보스", with a slow pulsing red glow. Elites: gold chip with a crown icon.
A glowing `ui_arrow_down` at the bottom of each lane that has enemies, brighter for bigger lanes; lane total above it.
Small caption "다음 웨이브" in the zone. Tapping a lane's preview → toast with names, e.g. "고블린 질주병 ×3 · 박쥐 ×1".
In battle the chips fade out (enemies walk through the zone); the arrows dim.

## Combo guide and combo effects
- A "족보" button (icon_dice) in the left column opens a panel: one row per combo from `COMBO_INFO`
  (name in serif, rule, an example drawn with die textures, reward). It also opens automatically after the player's
  first roll ever (remember in localStorage `dicedef.ui.comboGuideSeen`). The dice tray hint before rolling says "족보가 나오면 보너스 · 족보 보기".
- On a combo (diceRolled / dieRerolled with combo ≠ none): highlight the `comboDice` with a gold glow + bounce;
  a `ui_banner` sweeps into the middle of the board with the combo name (serif, large) and its reward line;
  `fx_ray` rotating behind it, `fx_spark` particles, a subtle screen flash. Intensity: pair (green, light),
  straight (cyan, medium, + "상점 무료 새로고침!" toast), triple (gold, strongest: camera shake, longer, rays, coins burst).

## Dark fantasy theme
Palette: night navy `#0b0d16` / `#141a2b`, panel `#171d30`, gold `#c9a24a` / light gold `#f3dc8e`, crimson `#c2364a`,
arcane violet `#6f63ff`, ivory text `#ece6d6`, dim text `#8f8aa3`. Sharp or beveled corners (no bubbly pills),
thin gold borders, subtle inner shadows, metal buttons (`ui_btn_gold` primary, `ui_btn_dark` secondary, `ui_btn_arcane` special).
Typography: `FONT` (DD Sans 600/800) for UI and numbers, `FONT_SERIF` (DD Serif 800) for headings/combo names/scene titles,
`FONT_TITLE` (Cinzel) ONLY for the Latin logo "DICE DEFENSE" (it has no Hangul). Boot must
`await Promise.all(FONT_FACES.map(f => document.fonts.load(f)))` before the first text is created.
Fonts are bundled from public/fonts (subset at build by tools/subset_fonts.py — `npm run build` does it; after adding new
Korean strings run `npm run fonts` before testing with the dev server). Add a small credits line/panel on the title screen:
"폰트: Pretendard, 나눔명조, Cinzel — SIL Open Font License". *(v3: Pretendard + Jua and the game-icons.net CC BY 3.0 credit — see the v3 section)*

---
## v0.4 — rules added (2026-12-07)
- **Queue movement:** engaged (blocked) ground enemies keep walking up until they touch the wall or the enemy in front (QUEUE_GAP 0.35). They only attack while `inContact` — touching the wall, or touching an enemy that is in contact with the same wall. A unit holds at most `block` engaged enemies. (Fixes enemies freezing in place and hitting from a distance after the front enemy died.)
- **Synergies:** factions are counted by DISTINCT unit types on the board. The buffs apply at battle start only; prep restores base stats.

  | faction | roles | tiers | effect |
  |---|---|---|---|
  | 전열 | guard + assassin | 2 | those units hp +35%, atk +25% |
  | 사냥꾼 | shooter | 2 | shooters attack speed +30%, crit +10% |
  | 비전 | mage | 2 / 3 | mages atk +20% / +45% |
  | 성역 | support + control | 2 / 3 | all units mana gain +30% / +60% (tier 2 also hp +15%) |

- **Crits:** physical basic attacks crit at BASE_CRIT 10% for ×CRIT_MULT 1.8. The 'damage' event carries `crit: true`.
- **DIFFICULTY_MULT:** easy 1.03, normal 1.16, hard 1.75. Sim result: easy/none 34%, easy/full 100%, normal/none 11%, hard/full 66%.
- **Battle speed:** cycles 1× → 2× → 3×.
- **Tools:**
  - `npx tsx tools/fuzz.ts N` — random-action fuzzer with invariants: no walking through walls, no frozen engaged enemies, no distant hits, gold ≥ 0, no NaN.
  - `python3 tools/ui_fuzz.py` — random taps on the real UI, collects console errors.

## v3 — "토끼 마을 수비대" theme (2026-12-07)
- **Setting:** a warm storybook bunny village. Chibi bunnies with jobs defend it from rabbits' natural enemies. The base is "마을" and the meta currency is "클로버".
- **Units** (ids unchanged, `UnitDef.job` added):

  | rarity | units |
  |---|---|
  | 일반 | 방패병 콩떡 (rina), 새총수 도토리 (momo) |
  | 레어 | 숲 궁수 솔잎 (haru), 약초 치유사 민들레 (sora) |
  | 매직 | 서리 마법사 눈꽃 (mio), 그림자 닌자 먹물 (akane) |
  | 유니크 | 번개 술사 번쩍 (sera), 행운 상인 복실 (noa) |
  | 레전더리 | 별빛 현자 은하 (astra), 시계 마법사 초침 (chrono) |

- **Enemies** (ids unchanged; behaviour unchanged):

  | id | enemy |
  |---|---|
  | slime | 족제비 |
  | goblin | 여우 척후병 |
  | orc | 갑옷 늑대 |
  | bat | 까마귀 |
  | splitSlime | 두더지 굴착대 (splits into slimelet, 아기 두더지) |
  | bigSlime | 늑대 우두머리 |
  | kingSlime | 여우 마녀 |

- **Dice:** pips are three-leaf clovers; face 1 is a golden four-leaf clover.
- **Relic and UI icons:** game-icons.net (CC BY 3.0), generated by tools/gameicons.py into src/art/gameicons.ts. See CREDITS.md.
- **Fonts:** Jua (OFL) for headings and the logo, Pretendard for body text.

---
## v0.6 design — 20 bunnies, 6 synergies, items, village buildings, 10-row field (2026-12-07)
User decisions:
- Meta screen becomes a village you build (Rogue Legacy 2 / BALL x PIT style).
- Items are mixed into the shop (Hearthstone Battlegrounds tavern spells / Super Auto Pets food style).
- There are 20 bunnies.
- The field has 3 approach rows above the 5×7 board.

### Field / layout
- Logic rows are unchanged: the board is rows 0..6, BASE_LINE 6.8. **SPAWN_Y = -3.4**, so enemies walk through 3 visible approach rows (y -3..-1) before row 0.
- UI layout (720×1280):

  | area | position |
  |---|---|
  | cells | 80 px |
  | board | x 160..560 (5×80), rows at y 296..856 (7×80) |
  | approach zone | 3 rows, y 56..296 (the top bar shrinks to 0..56) |
  | side columns | 0..160 and 560..720 (wider panels) |

  - Mapping: `px(lane) = 160 + (lane+0.5)·80`, `py(y) = 296 + (y+0.5)·80`, valid for negative y.
  - Everything below the board (base strip, dice, bench, shop, action bar) keeps its height and shifts so that it starts at y 860 as today.
  - The lane preview (counts per lane, arrows, boss icon) sits in the top approach row.

### Units
- There are 20 bunnies, 4 per rarity (data in src/game/data/units.ts).
- **STARTER_UNIT_IDS** are the original 10 and are in the shop pool from the start. The 10 new ones are unlocked by buildings (MetaEffect.unlockUnits). `RunSnapshot.unlockedUnits` lists the pool for this run. A rarity whose unlocked pool is empty falls back like a locked rarity.
- Roles across the 20 bunnies: guard 4, shooter 4, mage 3, support 4, assassin 3, control 2.

### Synergies (distinct unit types on the board; battle-only buffs)

| id | name | role | tiers | effect |
|---|---|---|---|---|
| guardian | 수호 | guard | 2 / 4 | guards hp +30% / +60%, and they take −10% / −20% damage |
| hunter | 사냥꾼 | shooter | 2 / 4 | shooters attack speed +25% / +50%, crit +10% / +20% |
| arcane | 비전 | mage | 2 / 3 | mages atk +20% / +45% |
| healer | 치유 | support | 2 / 4 | all units mana gain +25% / +50%; at tier 2 all units hp +15% |
| shadow | 그림자 | assassin | 2 / 3 | assassins crit +20% / +35% and crit damage +0.3 / +0.6 |
| chrono | 시간 | control | 2 | all enemies move 15% slower |

### New skills (values per star; see the unit data for descriptions)
- **groundStomp:** enemies within 1.5 cells take atk×v (physical) and are stunned (frozen) 0.8 s; at 3★ the stun lasts 1.5 s.
- **quickStab:** 2 hits of atk×v on the current target (3★: 4 hits).
- **fortify:** for 4 s the unit takes v less damage and reflects 30% of melee damage to the attacker; at 3★ its block is +1 while active.
- **snare:** freezes the 2 enemies with the largest y for v seconds (3★: 4 enemies).
- **pierceBolt:** atk×v physical to every enemy in its lane, flying included (3★: the adjacent lanes too).
- **honeyBuff:** allies within 2 cells get attack speed +v for 4 s; at 3★ they also get +20 mana.
- **shieldBash:** every enemy this unit blocks takes atk×v and is stunned 1.2 s; at 3★ allies within 1.5 cells take −40% damage for 3 s.
- **bladeDance:** hits up to 5 enemies within 3 cells for atk×v (3★: 8 enemies, plus 10 mana back per kill).
- **arrowRain:** 8 arrows of atk×v at random enemies in the lane with the most enemies (3★: the two busiest lanes).
- **moonBlessing:** all board allies heal v×maxHp and take −30% damage for 3 s; at 3★ it also revives one knocked-out ally at 50% hp (once per cast).

### Items
- **Shop:** next to the 3 unit offers there is ONE item offer (`ShopState.item`). It is rerolled together with the unit offers, can be locked with toggleItemLock, and is refreshed each prep unless locked.
- **Item tiers:** set by shop level — lv1–2 tier 1, lv3–4 tier ≤ 2, lv5+ tier ≤ 3.
- **Buying:** buyItem puts the item in the bag (BAG_SLOTS 4) and fails when the bag is full.
- **Equipping:** equipItem(itemUid, unitUid) during prep, onto board or bench units, max **ITEMS_PER_UNIT 3**. Equipping is permanent: items cannot be unequipped.
- **Merging:** consumed copies' items move to the survivor; any above 3 go back to the bag, which may overflow the cap in that case only.
- **Selling:** a sold unit's items go back to the bag (same overflow rule).
- **Stats:** items apply in recomputeUnit, so they also work in prep. The atk/hp percentages are additive with each other and multiply the star stats. Synergy buffs stack on top at battle start.
- **Crit:** any basic attack with crit > 0 can crit. Base crit stays physical-only.

| id | name | tier | price | stats |
|---|---|---|---|---|
| carrotSword | 당근 검 | 1 | 3 | atk +20% |
| acornHelm | 도토리 투구 | 1 | 3 | hp +25% |
| featherBoots | 깃털 장화 | 1 | 3 | attack speed +20% |
| honeyPotion | 꿀 물약 | 2 | 4 | mana gain +35% |
| cloverCharm | 네잎 부적 | 2 | 4 | crit +15% |
| stickyJam | 끈적 잼 | 2 | 4 | basic attacks slow 25% for 1 s |
| thornVest | 가시 조끼 | 3 | 6 | hp +15%, reflect 35% of melee damage |
| goldenCarrot | 황금 당근 | 3 | 6 | block +1, hp +20% |

The meta building market level 2 gives −1 gold on every item (min 1).

### Meta: village buildings
- The upgrade screen is a map of the bunny village. Each building has ordered levels; each level is an UpgradeDef id.
- **Saved progress:** all existing ids are kept, so saved progress carries over. A level requires the previous level of the same building, plus townHall L1 for the others.
- **Buying:** the cost is paid with 클로버.

| building | levels (cost) |
|---|---|
| townHall 마을 회관 | unseal 1 → perkRelic 20 (출발 준비: 유물 1개 무작위) |
| carrotBarn 당근 창고 | startGold 8 (+5) → startGold2 20 (출발 준비: 골드 +10) |
| fence 울타리 | baseHp 12 (+5) → baseHp2 25 (출발 준비: 마을 체력 +5) |
| trainingYard 훈련장 | deploy1 10 → deploy2 25 → benchPlus 18 (+1 bench, 6→7) → perkRecruit 20 (출발 준비: 레어 토끼 1마리) |
| market 잡화점 | freeShopReroll 15 → itemDiscount 20 (items −1 gold) → bagPlus 15 (+1 bag slot) |
| cloverShrine 클로버 신전 | freeDiceReroll 12 → comboBonus 20 → fourthDie 60 |
| library 도서관 | unlockUnique 15 → unlockLegendary 40 → legendaryOdds 30 → legendRecruit 50 (unlocks haneul, dalqueen) |
| bunnySchool 토끼 학교 | school1 8 (gamja, jwinun) → school2 15 (hodu, somsatang) → school3 25 (bangul, kkuldanji) → school4 40 (bawi, dalbit) |

SYS-006 출발 준비: 위의 "출발 준비" 업그레이드는 능력치 대신 선택지를 해금합니다. 런 시작 때 해금된 것 중 하나를 `RunOptions.startPerk`로 고르고(해금 안 된 값은 무시), 적용된 값은 `RunSnapshot.startPerk`. 해금 목록은 `unlockedStartPerks(meta)`.

- **Upgrades:** `UPGRADES` keeps every UpgradeDef (old + new). `BUILDINGS` lists the buildings. Each UpgradeDef gets `branch` = its building's old branch or 'recruit'.
- **Saves:** MetaState stays version 1.

### v0.6 implementation notes (logic agent)
- **Contract additions (optional fields):** `MetaEffect.bagSlots` (market `bagPlus`), `UnitInstance.block` (effective hold count = UnitDef.block + items).
- **Skill details** (constants at the top of combat.ts):
  - **Casting conditions:**
    - groundStomp, quickStab, shieldBash (needs held enemies), bladeDance, snare, arrowRain and pierceBolt keep their mana when there is no valid target.
    - fortify, honeyBuff and moonBlessing always cast.
  - **groundStomp:** hits enemies within 1.5 cells of the unit (euclidean). `cells` = the 3×3 around the unit.
  - **quickStab:** if the target dies mid-combo, the remaining hits go to the next basic-attack target.
  - **snare:** picks unfrozen enemies first, then the largest y.
  - **pierceBolt:** hits the unit's own lane. If that lane is empty, it hits the lane of its current basic-attack target. `cells` = the whole lane column (rows -3..6).
  - **honeyBuff:** includes the caster. Attack speed is multiplied by `(1 + v)` on top of items and synergy. The 3★ +20 mana goes to the other allies only.
  - **bladeDance:** takes the largest-y enemies first.
  - **arrowRain:** the busiest lane is chosen by enemy count, then by the enemy closest to the base, then by the lowest lane. At 3★ it fires 8 arrows into each of the two lanes (16 total).
  - **moonBlessing 3★:** revives the knocked-out board ally with the highest star, then highest maxHp.
- **Damage taken:** reductions multiply. The multiplier is guardian × shieldUp × fortify × guard, where guard = the max of moonBlessing 30% and shieldBash 3★ 40%.
- **Reflect:** reflect (thornVest 35% plus 30% while fortify is active) is a share of the raw incoming hit before reductions, dealt as magic damage (ignores armor).
- **Skill cells:** may now have rows -3..-1 (approach zone); `cellOf` clamps to -3..6.
- **Bladedance numbers:** values reduced to [1.0, 1.5, 2.5]. At [1.5, 2.25, 3.75] it did about 2× the damage of the other uniques on the dummy test.
- **Items:**
  - **Stat units:** `ItemStats` `*Pct` fields are percentage points (20 = +20%). `crit` and `slowOnHit` are fractions.
  - **Price:** `constants.ITEM_PRICE[tier-1]` (3/4/6) − market discount, min 1.
  - **Offers:** uniform over the items with tier ≤ `ITEM_TIER_BY_SHOP_LEVEL[level-1]` ([1,1,2,2,3,3]).
  - **Locking:** a locked item survives rerolls and the next prep refresh, then unlocks (same as units).
  - **Merging:** the survivor keeps its own items first, then gets the consumed copies' items in order. Overflow goes to the bag.
- **Shop pool:** built per run from `unlockedUnits`. A rarity that is unlocked but has no unlocked unit is treated as locked for the odds. The starter unit is a random common from the pool.
- **Buildings:** fence `baseHp` now requires only `unseal` (it required `startGold` before). `unseal` is renamed "마을 회관 건설".
- **Balance (bot, 300 runs, seeds 1..300):** `DIFFICULTY_MULT` easy 1.16 / normal 1.29 / hard 1.9.

  | config | clear rate (seeds 1..300) | seeds 1001..1300 |
  |---|---|---|
  | easy / none | 35.0% | 32.0% |
  | easy / full | 99.7% | 100% |
  | normal / none | 12.0% | 15.0% |
  | hard / full | 64.3% | 61.7% |

  Items matter a lot to the bot. With items priced out, easy/none drops to 11% and hard/full to 19%.
