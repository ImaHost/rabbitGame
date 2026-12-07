// Dice combo detection and combo gold (SPEC §Economy).
import type { ComboKind } from './types';

export interface ComboInfo {
  combo: ComboKind;
  /** highest face appearing >= 3 times (triple only), else 0 */
  tripleFace: number;
}

/** Priority triple > straight > pair > none, evaluated over ALL dice. */
export function detectCombo(values: readonly number[]): ComboInfo {
  const counts = new Array<number>(7).fill(0);
  for (const v of values) if (v >= 1 && v <= 6) counts[v]++;
  let tripleFace = 0;
  for (let f = 6; f >= 1; f--) if (counts[f] >= 3) { tripleFace = f; break; }
  if (tripleFace) return { combo: 'triple', tripleFace };
  for (let f = 1; f <= 4; f++) {
    if (counts[f] > 0 && counts[f + 1] > 0 && counts[f + 2] > 0) return { combo: 'straight', tripleFace: 0 };
  }
  for (let f = 1; f <= 6; f++) if (counts[f] >= 2) return { combo: 'pair', tripleFace: 0 };
  return { combo: 'none', tripleFace: 0 };
}

export interface ComboGoldOpts {
  pairGold: number;          // constants.COMBO_GOLD.pair
  straightGold: number;      // constants.COMBO_GOLD.straight
  comboBonusPct: number;     // meta, +50 => ×1.5 (floored)
  gamblerCoin: boolean;      // relic: triple ×2, pair 0
}

/** Bonus gold for a combo. Triple = 2 × face. gamblerCoin applied first, then comboBonusPct (floor). */
export function comboGold(info: ComboInfo, o: ComboGoldOpts): number {
  let raw = 0;
  switch (info.combo) {
    case 'triple': raw = 2 * info.tripleFace * (o.gamblerCoin ? 2 : 1); break;
    case 'straight': raw = o.straightGold; break;
    case 'pair': raw = o.gamblerCoin ? 0 : o.pairGold; break;
    case 'none': raw = 0; break;
  }
  return Math.floor((raw * (100 + o.comboBonusPct)) / 100 + 1e-9);
}

export function sum(values: readonly number[]): number {
  let s = 0;
  for (const v of values) s += v;
  return s;
}
