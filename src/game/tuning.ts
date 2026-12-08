// Balance knobs as a mutable object. Defaults are a deep copy of constants.ts.
// The public createRun() always uses the defaults; tools/sim.ts can pass overrides
// (--set KEY=JSON or DD_TUNE env) to try balance changes WITHOUT editing constants.ts.
import * as C from './constants';
import type { Difficulty, Rarity } from './types';

export interface Tuning {
  UNIT_PRICE: Record<Rarity, number>;
  SELL_REFUND: number;
  SHOP_SLOTS: number;
  SHOP_REROLL_COST: number;
  SHOP_LEVELUP_COST: number[];
  SHOP_MAX_LEVEL: number;
  SHOP_ODDS: number[][];
  PITY_REROLLS: number;
  START_GOLD: number;
  INTEREST_PER: number;
  INTEREST_MAX: number;
  ELITE_GOLD: number;
  KILL_GOLD_EVERY: number;
  KILL_GOLD: number;
  BOSS_GOLD: number;
  DICE_COUNT: number;
  DIE_REROLL_COSTS: number[];
  FREE_DIE_REROLLS: number;
  COMBO_GOLD: { pair: number; straight: number };
  STRAIGHT_FREE_SHOP_REROLL: number;
  DEPLOY_CAP: number;
  BENCH_SLOTS: number;
  BASE_HP: number;
  STAR_STAT_MULT: number[];
  MANA_PER_ATTACK: number;
  MANA_PER_HIT: number;
  BASE_CRIT: number;
  CRIT_MULT: number;
  HP_GROWTH: number;
  ATK_GROWTH: number;
  ELITE_ATK_MULT: number;
  DIFFICULTY_MULT: Record<Difficulty, number>;
  ELITE_HP_MULT: number;
  ELITE_BASE_DAMAGE: number;
  ELITE_SCALE: number;
  SHARD_NORMAL_WAVE_CHANCE: number;
  SHARD_ELITE: number;
  SHARD_BOSS: number;
  SHARD_CLEAR: number;
  SHARD_CLEAR_BONUS: number;
  SHARD_CLEAR_BONUS_CHANCE: number;
  SHARD_DIFFICULTY_MULT: Record<Difficulty, number>;
  TICK: number;
  ITEMS_PER_UNIT: number;
  BAG_SLOTS: number;
  ITEM_PRICE: number[];
  ITEM_TIER_BY_SHOP_LEVEL: number[];
  SLOW_ON_HIT_SECONDS: number;
  // ---- experiment-only knobs (not in constants.ts; default = no effect) ----
  /** global multiplier on every enemy's spawn HP */
  ENEMY_HP_MULT: number;
  /** global multiplier on every unit's hp and atk */
  UNIT_STAT_MULT: number;
  STARTER_UNIT: boolean;
  ENHANCE_COST_MULT: number[];
  ENHANCE_CHANCE: number[];
  VILLAGE_SKILL_USES: number;
  VILLAGE_BOMB_PCT: number;
  VILLAGE_BOMB_BOSS_PCT: number;
  VILLAGE_CHEER_ASPD: number;
  VILLAGE_CHEER_SEC: number;
  DICE_BATTLE_ATK_PER_PIP: number;
  START_PERK_GOLD: number;
  START_PERK_HP: number;
}

export type TuningOverride = { [K in keyof Tuning]?: Tuning[K] extends object ? Partial<Tuning[K]> | Tuning[K] : Tuning[K] };

export function defaultTuning(): Tuning {
  const base: Tuning = { ...C, ENEMY_HP_MULT: 1, UNIT_STAT_MULT: 1 };
  return JSON.parse(JSON.stringify(base)) as Tuning;
}

/** Defaults + overrides. Plain-object values (e.g. DIFFICULTY_MULT) are merged one level deep. */
export function makeTuning(over?: TuningOverride | null): Tuning {
  const t = defaultTuning() as unknown as Record<string, unknown>;
  if (over) {
    for (const [k, v] of Object.entries(JSON.parse(JSON.stringify(over)) as Record<string, unknown>)) {
      const cur = t[k];
      if (v && typeof v === 'object' && !Array.isArray(v) && cur && typeof cur === 'object' && !Array.isArray(cur)) {
        t[k] = { ...(cur as object), ...(v as object) };
      } else {
        t[k] = v;
      }
    }
  }
  return t as unknown as Tuning;
}
