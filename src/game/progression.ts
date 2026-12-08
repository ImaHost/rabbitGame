// Meta progression: upgrade effects, buy rules, persistence helpers, run results (SPEC §Meta, §Shards).
import type { ActionResult, Difficulty, MetaState, Rarity, RunSnapshot, StartPerkId } from './types';
import { UPGRADE_BY_ID } from './data/meta';
import { STARTER_UNIT_IDS, UNITS, UNIT_BY_ID } from './data/units';

export interface MetaTotals {
  startGold: number;
  baseHp: number;
  deployCap: number;
  benchSlots: number;
  freeShopRerollsPerWave: number;
  freeDiceRerollsPerWave: number;
  comboBonusPct: number;
  extraDice: number;
  legendaryBonusPct: number;
  unlocked: Set<Rarity>;
  /** v0.6: unit ids added to the shop pool by buildings (on top of STARTER_UNIT_IDS) */
  unlockUnits: string[];
  itemDiscount: number;
  bagSlots: number;
  /** SYS-006: 출발 준비 options unlocked by village upgrades, in UPGRADES order */
  startPerks: StartPerkId[];
}

export const BASE_UNLOCKED: readonly Rarity[] = ['common', 'rare', 'magic'];

/** Sums the (additive) effects of all owned, known upgrades. Unknown ids are ignored. */
export function sumMetaEffects(owned: readonly string[]): MetaTotals {
  const t: MetaTotals = {
    startGold: 0, baseHp: 0, deployCap: 0, benchSlots: 0, freeShopRerollsPerWave: 0, freeDiceRerollsPerWave: 0,
    comboBonusPct: 0, extraDice: 0, legendaryBonusPct: 0, unlocked: new Set(BASE_UNLOCKED),
    unlockUnits: [], itemDiscount: 0, bagSlots: 0, startPerks: [],
  };
  const seen = new Set<string>();
  for (const id of owned) {
    if (seen.has(id)) continue;
    seen.add(id);
    const u = UPGRADE_BY_ID[id];
    if (!u) continue;
    const e = u.effect;
    t.startGold += e.startGold ?? 0;
    t.baseHp += e.baseHp ?? 0;
    t.deployCap += e.deployCap ?? 0;
    t.benchSlots += e.benchSlots ?? 0;
    t.freeShopRerollsPerWave += e.freeShopRerollsPerWave ?? 0;
    t.freeDiceRerollsPerWave += e.freeDiceRerollsPerWave ?? 0;
    t.comboBonusPct += e.comboBonusPct ?? 0;
    t.extraDice += e.extraDice ?? 0;
    t.legendaryBonusPct += e.legendaryBonusPct ?? 0;
    if (e.unlockRarity) t.unlocked.add(e.unlockRarity);
    for (const id of e.unlockUnits ?? []) if (UNIT_BY_ID[id] && !t.unlockUnits.includes(id)) t.unlockUnits.push(id);
    t.itemDiscount += e.itemDiscount ?? 0;
    t.bagSlots += e.bagSlots ?? 0;
    if (e.startPerk && !t.startPerks.includes(e.startPerk)) t.startPerks.push(e.startPerk);
  }
  return t;
}

/** Shop pool for a run: STARTER_UNIT_IDS + unit ids unlocked by meta, in UNITS order. */
export function unlockedUnitIds(t: Pick<MetaTotals, 'unlockUnits'>): string[] {
  const set = new Set([...STARTER_UNIT_IDS, ...t.unlockUnits]);
  return UNITS.filter(u => set.has(u.id)).map(u => u.id);
}

export function freshMeta(): MetaState {
  return { version: 1, shards: 0, owned: [], clears: [], stats: { runs: 0, wins: 0, bestWave: 0 } };
}

const DIFFS: readonly Difficulty[] = ['easy', 'normal', 'hard'];
const nonNegInt = (v: unknown): number | null =>
  typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.floor(v)) : null;

/** Parses stored JSON defensively; anything malformed falls back to defaults field by field. */
export function parseMeta(raw: string | null): MetaState {
  const m = freshMeta();
  if (!raw) return m;
  let o: unknown;
  try { o = JSON.parse(raw); } catch { return m; }
  if (!o || typeof o !== 'object') return m;
  const r = o as Record<string, unknown>;
  m.shards = nonNegInt(r.shards) ?? 0;
  if (Array.isArray(r.owned)) {
    m.owned = [...new Set(r.owned.filter((x): x is string => typeof x === 'string' && !!UPGRADE_BY_ID[x]))];
  }
  if (Array.isArray(r.clears)) {
    for (const c of r.clears) {
      if (!c || typeof c !== 'object') continue;
      const cc = c as Record<string, unknown>;
      if (typeof cc.stageId === 'string' && DIFFS.includes(cc.difficulty as Difficulty)
        && !m.clears.some(x => x.stageId === cc.stageId && x.difficulty === cc.difficulty)) {
        m.clears.push({ stageId: cc.stageId, difficulty: cc.difficulty as Difficulty });
      }
    }
  }
  if (r.stats && typeof r.stats === 'object') {
    const s = r.stats as Record<string, unknown>;
    m.stats = { runs: nonNegInt(s.runs) ?? 0, wins: nonNegInt(s.wins) ?? 0, bestWave: nonNegInt(s.bestWave) ?? 0 };
  }
  return m;
}

export function canBuy(meta: MetaState, id: string): ActionResult {
  const u = UPGRADE_BY_ID[id];
  if (!u) return { ok: false, reason: '알 수 없는 업그레이드입니다' };
  if (meta.owned.includes(id)) return { ok: false, reason: '이미 보유한 업그레이드입니다' };
  const missing = u.requires.filter(r => !meta.owned.includes(r));
  if (missing.length) {
    const names = missing.map(m => UPGRADE_BY_ID[m]?.name ?? m).join(', ');
    return { ok: false, reason: `선행 업그레이드가 필요합니다: ${names}` };
  }
  if (meta.shards < u.cost) return { ok: false, reason: '클로버가 부족합니다' };
  return { ok: true };
}

export function buy(meta: MetaState, id: string): ActionResult {
  const r = canBuy(meta, id);
  if (!r.ok) return r;
  meta.shards -= UPGRADE_BY_ID[id].cost;
  meta.owned.push(id);
  return r;
}

/** Wave the run reached: totalWaves on victory, otherwise the wave being played/prepared. */
export function waveReached(run: Readonly<RunSnapshot>): number {
  return run.phase === 'victory' ? run.totalWaves : run.wave;
}

export function applyResult(meta: MetaState, run: Readonly<RunSnapshot>): void {
  meta.shards += Math.max(0, Math.floor(run.shardsEarned));
  meta.stats.runs += 1;
  if (run.phase === 'victory') {
    meta.stats.wins += 1;
    if (!meta.clears.some(c => c.stageId === run.stageId && c.difficulty === run.difficulty)) {
      meta.clears.push({ stageId: run.stageId, difficulty: run.difficulty });
    }
  }
  meta.stats.bestWave = Math.max(meta.stats.bestWave, waveReached(run));
}
