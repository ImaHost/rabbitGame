# NOTES — logic agent

Status: done. `src/game/IMPLEMENTED` marker exists. `npm run typecheck` clean, `npm test` 63/63 passing.

## Files
- `src/game/index.ts` — public API bodies (signatures unchanged).
- `src/game/run.ts` — `Run` class (RunController): phases, dice, shop, pity, buy/merge/sell/move, wave end, relics. Also debug hooks used by the tests (`debugAddUnit`, `debugSpawn`, `debugStartBattle`, `debugSetDice`, `debugStep`) and `createRunWithTuning`.
- `src/game/combat.ts` — fixed-step battle (TICK 0.05): spawns, poison, blocking, enemy attacks, base hits, targeting, all 10 skills, splits, kingSlime thresholds.
- `src/game/dice.ts`, `shop.ts`, `progression.ts` (meta), `rng.ts` (mulberry32), `tuning.ts` (balance knobs copied from constants.ts, overridable for the sim only).
- `tools/bot.ts` (bot policy), `tools/sim.ts` (CLI), `tests/*.test.ts`, `reports/balance.md`.

## For the UI agent
- `getState()` returns the LIVE object. Read `getState().units` / `.enemies` each frame; don't keep old array references.
- Units and enemies share ONE uid counter, so uids in events are never ambiguous.
- `damage.amount` is a rounded integer. Poison damage is batched into one magic `damage` event per 0.5 s.
- `skill` is emitted before the `damage` events it causes. `cells` is set for shieldUp, poisonArrow, heal, frostNova (3×3), shadowStep and meteorShower.
- The 3★ 소라 base heal (+1) has no event; watch `baseHp`. `attack.ranged` is true when the unit's range is over 1.5.
- When you buy into a full bench and that completes a merge, the `bought` uid is consumed right away. It appears in the next `merged.consumed`.
- `tick(dt)` simulates at most 10 s per call. In prep, `enemiesRemaining` is the number of spawns in the coming wave.

## Contract additions and deviations
- **Added** the optional `UnitInstance.sellValue` (types.ts): the refund `sell()` gives. It is always set.
- Base line is y ≥ 6.8, as SPEC says. The types.ts comment says 6.5, which is stale.
- `dice.baseGold` is the sum of ALL dice, as SPEC says. The types.ts comment says "three", which is stale.
- Legendary bonus: only as much as common has moves to legendary, so the table always sums to 100. This never applies with the current numbers.
- A locked rarity's % goes to the highest unlocked rarity, taken literally from SPEC. The upgrade prerequisites make the odd cases impossible.
- Triple guarantee: replaces slot 0, as SPEC says, even if slot 0 holds an offer the player locked last wave. Suggestion: use the first slot that was re-rolled instead.
  - A die reroll that makes a triple adds the guarantee; one that loses it puts the old slot 0 back. The guaranteed offer is cached per prep, so you can't fish for a different one.
- Pity: counts manual rerolls at shop lv ≥ 4 with unique+ unlocked. The guarantee goes to the next roll, which can be the next prep refresh.
- invest and the 3★ heal "first cast per wave" are tracked per unit.
- Children from a split spawn at y − 0.15·i for i = 0..n−1.
- Gold is clamped at 0 in one corner case: a paid die reroll that rolls lower when almost no gold was carried over.
- `applyRunResult` on a run that isn't over counts it as a loss. bestWave is `wave` on defeat and 20 on victory.

## Data notes (no edits made)
- `invest` values `[1,1,2]`: 2★ is the same as 1★.
- Waves 4/9/14/19 use the `edges` pattern (lanes 0 and 4 only). The bot puts guards in the center lanes first, so it loses most at waves 14 and 19 (wave 19 is 42% of easy/none losses). A human would adapt, so real clear rates are probably higher.
- Full meta is very strong: about 521 gold per run against 275 without meta (4th die, +50% combo gold, Noa unlocked).

## Sim (500 runs, seeds 1..500, current constants)
| config | clear | mean / median wave |
|---|---|---|
| easy / none | 22.4% | 18.58 / 19 |
| easy / full | 99.6% | 20.00 / 20 |
| normal / none | 6.8% | 17.02 / 17 |
| hard / full | 46.0% | 19.40 / 20 |

## Balance proposal (checked with `--set`; constants.ts untouched)
**`DIFFICULTY_MULT.easy 0.8 → 0.72`**. This changes easy only:
- easy/none: 36.2% (seeds 1–500), 37.2% (1001–1500), 34.8% (2001–2500)
- easy/full: 99.8–100%

Other single-knob results for easy/none:

| change | easy/none | normal/none | hard/full |
|---|---|---|---|
| easy 0.75 | 29.2% | — | — |
| easy 0.70 | 40.6% | — | — |
| `BASE_HP` 20 → 25 | 31.4% | 10.8% | 59.4% |
| `HP_GROWTH` 1.12 → 1.11 | 44.0% | 14.8% | 74.4% |
| `HP_GROWTH` 1.12 → 1.10 | 64.6% | — | — |

Easy/full stayed at 100% in every case above. To reproduce: `npm run sim -- --difficulty easy --set 'DIFFICULTY_MULT={"easy":0.72}'`.

Bot deviation: the bot also uses free shop rerolls when gold is under 10 (still at most 3 per wave).
