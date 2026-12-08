// Shop odds table and rarity rolls (SPEC §Shop).
import type { Rarity, UnitDef } from './types';
import { RARITIES } from './types';
import { UNITS } from './data/units';
import type { Rng } from './rng';

export const RARITY_RANK: Record<Rarity, number> = { common: 1, rare: 2, magic: 3, unique: 4, legendary: 5 };

/**
 * Effective % per rarity at a shop level.
 * 1) a locked rarity's % moves to the highest UNLOCKED rarity;
 * 2) legendary bonus (lv >= 5, legendary unlocked): + to legendary, − from common (common never < 0;
 *    only what common can give is moved so the table still sums to 100).
 */
export function effectiveOdds(
  table: readonly (readonly number[])[], level: number, unlocked: ReadonlySet<Rarity>, legendaryBonusPct: number,
): Record<Rarity, number> {
  const row = table[Math.max(0, Math.min(table.length - 1, level - 1))];
  const out: Record<Rarity, number> = { common: 0, rare: 0, magic: 0, unique: 0, legendary: 0 };
  let highest: Rarity = 'common';
  for (const r of RARITIES) if (unlocked.has(r)) highest = r;
  RARITIES.forEach((r, i) => {
    const p = row[i] ?? 0;
    if (unlocked.has(r)) out[r] += p; else out[highest] += p;
  });
  if (level >= 5 && unlocked.has('legendary') && legendaryBonusPct > 0) {
    const take = Math.min(legendaryBonusPct, out.common);
    out.common -= take;
    out.legendary += take;
  }
  return out;
}

/** Weighted rarity roll over an odds record (consumes exactly one rng draw). */
export function rollRarity(rng: Rng, odds: Readonly<Record<Rarity, number>>): Rarity {
  let total = 0;
  for (const r of RARITIES) total += Math.max(0, odds[r]);
  let x = rng.next() * (total > 0 ? total : 1);
  let last: Rarity = 'common';
  for (const r of RARITIES) {
    const p = Math.max(0, odds[r]);
    if (p <= 0) continue;
    last = r;
    if (x < p) return r;
    x -= p;
  }
  return last;
}

/** Highest rarity with non-zero effective odds. */
export function highestOddsRarity(odds: Readonly<Record<Rarity, number>>): Rarity {
  let best: Rarity = 'common';
  for (const r of RARITIES) if (odds[r] > 0) best = r;
  return best;
}

/** Every shop unit of a rarity (ignores unlocks; hidden units excluded). */
export function unitsOfRarity(r: Rarity): UnitDef[] {
  return UNITS.filter(u => u.rarity === r && !u.hidden);
}

/** Per-run shop pool by rarity, restricted to the unlocked unit ids. */
export function buildPool(unlockedIds: readonly string[]): Record<Rarity, UnitDef[]> {
  const set = new Set(unlockedIds);
  const out = {} as Record<Rarity, UnitDef[]>;
  for (const r of RARITIES) out[r] = UNITS.filter(u => u.rarity === r && !u.hidden && set.has(u.id));
  return out;
}

export function isUniquePlus(r: Rarity): boolean { return r === 'unique' || r === 'legendary'; }
