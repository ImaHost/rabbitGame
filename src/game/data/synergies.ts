import type { Role, SynergyId, SynergyState, UnitInstance } from '../types';
import { UNIT_BY_ID } from './units';

/** Faction synergies (v0.6): one per role; count DISTINCT unit types of the role on the board (copies and stars don't stack). */
export interface SynergyDef {
  id: SynergyId;
  name: string;
  roles: Role[];
  /** distinct units needed for tier 1, 2, ... */
  need: number[];
  /** player-facing description per tier */
  desc: string[];
  color: number;
}

export const SYNERGIES: SynergyDef[] = [
  { id: 'guardian', name: '수호', roles: ['guard'], need: [2, 4],
    desc: ['방패 유닛 체력 +30%, 받는 피해 -10%', '방패 유닛 체력 +60%, 받는 피해 -20%'], color: 0xd8694a },
  { id: 'hunter', name: '사냥꾼', roles: ['shooter'], need: [2, 4],
    desc: ['사격 유닛 공격 속도 +25%, 치명타 확률 +10%', '사격 유닛 공격 속도 +50%, 치명타 확률 +20%'], color: 0x6fcf7a },
  { id: 'arcane', name: '비전', roles: ['mage'], need: [2, 3],
    desc: ['마법 유닛 공격력 +20%', '마법 유닛 공격력 +45%'], color: 0x8a7bff },
  { id: 'healer', name: '치유', roles: ['support'], need: [2, 4],
    desc: ['모든 아군 마나 획득 +25%', '모든 아군 마나 획득 +50%, 체력 +15%'], color: 0xf2d36b },
  { id: 'shadow', name: '그림자', roles: ['assassin'], need: [2, 3],
    desc: ['암살 유닛 치명타 확률 +20%, 치명타 피해 +30%', '암살 유닛 치명타 확률 +35%, 치명타 피해 +60%'], color: 0x9a6ad8 },
  { id: 'chrono', name: '시간', roles: ['control'], need: [2],
    desc: ['모든 적 이동 속도 -15%'], color: 0x45e0c8 },
];
export const SYNERGY_BY_ID: Record<SynergyId, SynergyDef> =
  Object.fromEntries(SYNERGIES.map(s => [s.id, s])) as Record<SynergyId, SynergyDef>;

export function synergyOfRole(role: Role): SynergyDef | undefined {
  return SYNERGIES.find(s => s.roles.includes(role));
}

/** Synergy progress for the units currently on the board (every faction listed, tier 0 = inactive). */
export function computeSynergies(units: readonly UnitInstance[]): SynergyState[] {
  const seen = new Map<SynergyId, Set<string>>();
  for (const u of units) {
    if (u.pos.kind !== 'board') continue;
    const syn = synergyOfRole(UNIT_BY_ID[u.defId].role);
    if (!syn) continue;
    if (!seen.has(syn.id)) seen.set(syn.id, new Set());
    seen.get(syn.id)!.add(u.defId);
  }
  return SYNERGIES.map(def => {
    const count = seen.get(def.id)?.size ?? 0;
    let tier = 0;
    def.need.forEach((n, i) => { if (count >= n) tier = i + 1; });
    return { id: def.id, count, tier, need: def.need.slice() };
  });
}

// ---- synergy magnitudes (per tier, index tier-1) ----
export const GUARDIAN_HP = [0.3, 0.6], GUARDIAN_DMG_TAKEN = [0.1, 0.2];
export const HUNTER_ASPD = [0.25, 0.5], HUNTER_CRIT = [0.1, 0.2];
export const ARCANE_ATK = [0.2, 0.45];
export const HEALER_MANA = [0.25, 0.5], HEALER_HP_T2 = 0.15;
export const SHADOW_CRIT = [0.2, 0.35], SHADOW_CRIT_DMG = [0.3, 0.6];
export const CHRONO_ENEMY_SPEED = 0.85;

export interface SynergyMods {
  hp: number; atk: number; aspd: number; mana: number; crit: number;
  /** multiplier on damage this unit takes (1 = none) */
  dmgTaken: number;
  /** added to the crit damage multiplier */
  critDmg: number;
}

const tierOf = (active: readonly SynergyState[], id: SynergyId) => active.find(a => a.id === id)?.tier ?? 0;

/** Combined multipliers a given unit gets from the active synergies. */
export function synergyMods(role: Role, active: readonly SynergyState[]): SynergyMods {
  const m: SynergyMods = { hp: 1, atk: 1, aspd: 1, mana: 1, crit: 0, dmgTaken: 1, critDmg: 0 };
  const g = tierOf(active, 'guardian');
  if (g >= 1 && role === 'guard') { m.hp *= 1 + GUARDIAN_HP[g - 1]; m.dmgTaken *= 1 - GUARDIAN_DMG_TAKEN[g - 1]; }
  const h = tierOf(active, 'hunter');
  if (h >= 1 && role === 'shooter') { m.aspd *= 1 + HUNTER_ASPD[h - 1]; m.crit += HUNTER_CRIT[h - 1]; }
  const a = tierOf(active, 'arcane');
  if (a >= 1 && role === 'mage') m.atk *= 1 + ARCANE_ATK[a - 1];
  const he = tierOf(active, 'healer');
  if (he >= 1) m.mana *= 1 + HEALER_MANA[he - 1];
  if (he >= 2) m.hp *= 1 + HEALER_HP_T2;
  const sh = tierOf(active, 'shadow');
  if (sh >= 1 && role === 'assassin') { m.crit += SHADOW_CRIT[sh - 1]; m.critDmg += SHADOW_CRIT_DMG[sh - 1]; }
  return m;
}

/** Global enemy speed multiplier from the chrono synergy. */
export function enemySpeedMult(active: readonly SynergyState[]): number {
  return tierOf(active, 'chrono') >= 1 ? CHRONO_ENEMY_SPEED : 1;
}
