// PUBLIC API of the game-logic package.
// Signatures here are the contract; do not change them. Internals: run.ts, combat.ts, dice.ts, shop.ts,
// progression.ts, rng.ts, tuning.ts.
import type { ActionResult, Difficulty, KeyValueStore, MetaState, RunController, RunOptions, RunSnapshot, StartPerkId } from './types';
import { Run } from './run';
import { applyResult, buy, canBuy, freshMeta, parseMeta, sumMetaEffects } from './progression';
export * from './types';
export { UNITS, UNIT_BY_ID } from './data/units';
export { ENEMIES, ENEMY_BY_ID } from './data/enemies';
export { STAGES, STAGE1 } from './data/stage1';
export { RELICS, RELIC_BY_ID, UPGRADES, UPGRADE_BY_ID, BUILDINGS, BUILDING_BY_ID } from './data/meta';
export { ITEMS, ITEM_BY_ID } from './data/items';
export { ITEMS_PER_UNIT, BAG_SLOTS } from './constants';
export { STARTER_UNIT_IDS, HIDDEN_RECIPES } from './data/units';
export * as C from './constants';
export { wavePreview, type LanePreview, type LanePreviewItem } from './preview';
export { COMBO_INFO } from './types';
export { SYNERGIES, SYNERGY_BY_ID, synergyOfRole, synergyOfOrigin, computeSynergies, type SynergyDef } from './data/synergies';
export { SPAWN_Y, BASE_LINE, QUEUE_GAP } from './combat';

/** Starts a run in phase 'prep', wave 1 (dice rolled, gold credited, shop filled). */
export function createRun(opts: RunOptions): RunController {
  return new Run(opts);
}
/** SYS-006: 출발 준비 options this meta has unlocked (pass one as RunOptions.startPerk). */
export function unlockedStartPerks(meta: MetaState): StartPerkId[] { return sumMetaEffects(meta.owned).startPerks; }
export function newMeta(): MetaState {
  return freshMeta();
}
export function browserStore(): KeyValueStore {
  return { get: k => { try { return localStorage.getItem(k); } catch { return null; } },
           set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* ignore */ } } };
}
export function memoryStore(): KeyValueStore {
  const m = new Map<string, string>();
  return { get: k => m.get(k) ?? null, set: (k, v) => void m.set(k, v) };
}
export function loadMeta(store: KeyValueStore): MetaState { return parseMeta(store.get(META_STORAGE_KEY)); }
export function saveMeta(store: KeyValueStore, meta: MetaState): void { store.set(META_STORAGE_KEY, JSON.stringify(meta)); }
/** Can this upgrade be bought now (owned? prerequisites? enough shards?) */
export function canBuyUpgrade(meta: MetaState, id: string): ActionResult { return canBuy(meta, id); }
/** Buys (mutates meta) if possible. */
export function buyUpgrade(meta: MetaState, id: string): ActionResult { return buy(meta, id); }
/** Adds the run's shards/stats/clears to meta (mutates). Call once when phase is victory/defeat. */
export function applyRunResult(meta: MetaState, run: Readonly<RunSnapshot>): void { applyResult(meta, run); }
export const META_STORAGE_KEY = 'dicedef.meta.v1';
export type { Difficulty };
