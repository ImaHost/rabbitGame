// RunController implementation: phases, dice, shop, bench/board, merges, wave flow.
// Combat (battle steps) lives in combat.ts. No Phaser / DOM here.
import { computeSynergies, enemySpeedMult, synergyMods } from './data/synergies';
import type {
  ActionResult, Difficulty, EnemyInstance, GameEvent, ItemInstance, ItemOffer, Pos, Rarity, RunController, RunOptions,
  RunSnapshot, ShopOffer, SpawnDef, StageDef, Star, StartPerkId, UnitDef, UnitInstance, VillageSkillId,
} from './types';
import { LANES, RARITIES, ROWS } from './types';
import { HIDDEN_RECIPES, UNIT_BY_ID } from './data/units';
import { ITEMS, ITEM_BY_ID } from './data/items';
import { ENEMY_BY_ID } from './data/enemies';
import { STAGES } from './data/stage1';
import { RELICS } from './data/meta';
import { Rng } from './rng';
import { comboGold, detectCombo, sum } from './dice';
import { buildPool, effectiveOdds, highestOddsRarity, isUniquePlus, rollRarity } from './shop';
import { sumMetaEffects, unlockedUnitIds, type MetaTotals } from './progression';
import { makeTuning, type Tuning, type TuningOverride } from './tuning';
import { damageEnemy, stepBattle } from './combat';

// ---- relic numbers (relics live in data/meta.ts, their magnitudes are fixed by SPEC) ----
export const RELIC_STAR_RIBBON_PCT = 3;
export const RELIC_MERCHANT_REROLL_COST = 1;
export const RELIC_GUARDIAN_BELL_HP = 5;
export const RELIC_LEAD_DIE_MIN = 4;
/** tick(dt) simulates at most this many seconds per call */
export const MAX_TICK_SECONDS = 10;

// ---- player-facing failure reasons (Korean) ----
export const MSG = {
  notPrep: '준비 단계에서만 할 수 있습니다',
  battleMove: '전투 중인 토끼는 옮길 수 없어요',
  notBattle: '전투 중이 아닙니다',
  notReward: '보상 선택 단계가 아닙니다',
  diceLocked: '전투 중에는 주사위를 굴릴 수 없습니다',
  notRolled: '먼저 주사위를 굴리세요',
  alreadyRolled: '이번 웨이브 주사위는 이미 굴렸습니다',
  noDieRerolls: '남은 재굴림이 없습니다',
  badDie: '잘못된 주사위입니다',
  dieChanneled: '이번 웨이브엔 이미 주사위를 바쳤습니다',
  noGold: '골드가 부족합니다',
  emptySlot: '빈 슬롯입니다',
  badSlot: '잘못된 슬롯입니다',
  benchFull: '대기석이 가득 찼습니다',
  maxLevel: '상점 레벨이 최대입니다',
  noUnit: '유닛을 찾을 수 없습니다',
  badPos: '잘못된 위치입니다',
  deployCap: '배치 한도를 초과합니다',
  badRelic: '선택할 수 없는 유물입니다',
  noItem: '상점에 아이템이 없습니다',
  bagFull: '가방이 가득 찼습니다',
  noBagItem: '가방에 없는 아이템입니다',
  itemsFull: '유닛 하나에 아이템은 3개까지 장착할 수 있습니다',
  maxStar: '이미 최고 별입니다',
  noVillageSkill: '이번 전투에서는 더 쓸 수 없습니다',
} as const;

/** Which dice form the detected combo (highest-valued variant). */
function comboDiceIndices(values: readonly number[], combo: string): number[] {
  const idxOf = (face: number, n: number) => values.map((v, i) => (v === face ? i : -1)).filter(i => i >= 0).slice(0, n);
  if (combo === 'triple') {
    for (let f = 6; f >= 1; f--) { const ix = idxOf(f, 3); if (ix.length === 3) return ix; }
  } else if (combo === 'straight') {
    for (let f = 4; f >= 1; f--) {
      const a = idxOf(f, 1), b = idxOf(f + 1, 1), c = idxOf(f + 2, 1);
      if (a.length && b.length && c.length) return [a[0], b[0], c[0]].sort((x, y) => x - y);
    }
  } else if (combo === 'pair') {
    for (let f = 6; f >= 1; f--) { const ix = idxOf(f, 2); if (ix.length === 2) return ix; }
  }
  return [];
}

const OK: ActionResult = Object.freeze({ ok: true }) as ActionResult;
const fail = (reason: string): ActionResult => ({ ok: false, reason });

// ---- runtime instance types (superset of the contract types; extra fields are internal) ----
export interface UnitRt extends UnitInstance {
  invested: number;          // gold of all copies merged into this unit
  sellValue: number;         // ceil(SELL_REFUND × invested)
  shieldPct: number;         // active damage reduction while shieldUntil > time
  investUsed: boolean;       // invest skill: first cast this wave already counted
  healBaseUsed: boolean;     // heal 3★: first cast this wave already done
  aspd: number;              // attack-speed multiplier (items × synergy)
  manaMult: number;          // mana-gain multiplier (items × synergy)
  crit: number;              // basic-attack crit chance (base physical + items + synergy)
  critDmg: number;           // added to CRIT_MULT (shadow synergy)
  block: number;             // enemies held = UnitDef.block + items (fortify 3★ adds +1 while active, see combat.unitBlock)
  reflect: number;           // fraction of melee damage reflected to the attacker (items; fortify adds while active)
  slowOnHit: number;         // basic attacks slow the target by this fraction for SLOW_ON_HIT_SECONDS (items)
  dmgTaken: number;          // damage-taken multiplier (guardian synergy), 1 outside battle
  items: ItemInstance[];
  // timed skill buffs (battle only; cleared at prep and battle start)
  fortifyUntil: number; fortifyPct: number; fortifyBlock: number;
  guardUntil: number; guardPct: number;       // moonBlessing / shieldBash 3★ damage reduction
  hasteUntil: number; hastePct: number;       // honeyBuff attack speed
  manaAfterCast: number;                      // bladeDance 3★ refund, applied after the cast resets mana
}
export interface EnemyRt extends EnemyInstance {
  dead: boolean;             // killed or reached base this step; filtered at step end
  atkTimer: number;          // seconds until next hit on the blocking unit
  inContact: boolean;        // touching its wall (directly or through the queue) this step
  baseDamage: number;
  poisonSpread: boolean;     // poisoned by a 3★ poisonArrow
  bossThresholds: number;    // kingSlime: how many of 75/50/25% thresholds were crossed
  poisonAcc: number;         // poison damage not yet reported in a 'damage' event
  poisonTicks: number;
}
export interface RunState extends RunSnapshot { units: UnitRt[]; enemies: EnemyRt[]; }

const samePos = (a: Pos, b: Pos) =>
  a.kind === 'board' ? b.kind === 'board' && a.lane === b.lane && a.row === b.row : b.kind === 'bench' && a.slot === b.slot;

export class Run implements RunController {
  readonly T: Tuning;
  readonly rng: Rng;
  readonly stage: StageDef;
  readonly s: RunState;
  readonly meta: MetaTotals;
  private events: GameEvent[] = [];
  private uidSeq = 1;

  // dice/shop internals
  paidDieRerolls = 0;
  /** combo rewards already granted this prep (never revoked by later rerolls) */
  private tripleGranted = false;
  private straightGranted = false;
  /** manual shop rerolls at lv>=4 without any unique+ offer (pity counter) */
  pity = 0;
  /** slot-0 offer displaced by the triple guarantee, kept while dice are still unlocked */
  private tripleBackup: ShopOffer | null | undefined = undefined;
  /** shop slot that receives the triple guarantee this prep */
  private tripleSlot = 0;
  /** guaranteed offer generated this prep (reused if the triple is lost and regained by rerolls) */
  private tripleOffer: ShopOffer | null = null;
  /** shop pool per rarity for this run (unlocked units only) */
  readonly pool: Record<Rarity, UnitDef[]>;
  /** rarities that are unlocked AND have at least one unlocked unit */
  readonly available: Set<Rarity>;
  /** enemy speed multiplier for this battle (chrono synergy) */
  enemySpeedMult = 1;

  // battle internals
  stepNo = 0;
  spawnIdx = 0;
  spawns: SpawnDef[] = [];
  private acc = 0;

  constructor(opts: RunOptions, tuning?: TuningOverride | null) {
    this.T = makeTuning(tuning);
    const stage = STAGES[opts.stageId];
    if (!stage) throw new Error(`createRun: unknown stageId "${opts.stageId}"`);
    this.stage = stage;
    this.rng = new Rng(opts.seed);
    this.meta = sumMetaEffects(opts.meta?.owned ?? []);
    const T = this.T, m = this.meta;
    const unlockedUnits = unlockedUnitIds(m);
    this.pool = buildPool(unlockedUnits);
    this.available = new Set(RARITIES.filter(r => m.unlocked.has(r) && this.pool[r].length > 0));
    if (!this.available.size) this.available.add('common');
    const baseHp = T.BASE_HP + m.baseHp;
    this.s = {
      stageId: stage.id,
      difficulty: opts.difficulty,
      phase: 'prep',
      wave: 1,
      totalWaves: stage.waves.length,
      waveKind: stage.waves[0].kind,
      time: 0,
      gold: T.START_GOLD + m.startGold,
      baseHp, baseHpMax: baseHp,
      dice: { rolled: false, values: [], combo: 'none', baseGold: 0, comboGold: 0, rerollsUsed: 0, freeRerollsLeft: 0, nextRerollCost: 0, locked: false, battleDie: null, battleAtkPct: 0 },
      shop: {
        level: 1, levelUpCost: null, slots: new Array(T.SHOP_SLOTS).fill(null), rerollCost: 0, freeRerollsLeft: 0,
        odds: { common: 100, rare: 0, magic: 0, unique: 0, legendary: 0 }, item: null,
      },
      units: [],
      deployCap: T.DEPLOY_CAP + m.deployCap,
      benchSlots: T.BENCH_SLOTS + m.benchSlots,
      enemies: [],
      enemiesRemaining: 0,
      relics: [],
      relicChoices: null,
      shardsEarned: 0,
      nextDiceBonus: 0,
      synergies: computeSynergies([]),
      bag: [],
      bagSlots: T.BAG_SLOTS + m.bagSlots,
      unlockedUnits,
      villageSkills: { carrotBomb: 0, cheer: 0 },
      startPerk: null,
    };
    this.updateOdds();
    // free starter unit so a run can never begin with an empty board (random common, invested 0)
    if (this.T.STARTER_UNIT) {
      const commons = this.pool.common.length ? this.pool.common : this.pool[[...this.available][0]];
      const starter = commons[Math.floor(this.rng.next() * commons.length) % commons.length];
      this.s.units.push(this.makeUnit(starter.id, 1, { kind: 'board', lane: 2, row: 4 }, 0));
    }
    if (opts.startPerk && m.startPerks.includes(opts.startPerk)) this.applyStartPerk(opts.startPerk);
    this.startPrep();
  }

  // =========================================================================== helpers
  uid(): number { return this.uidSeq++; }
  emit(e: GameEvent): void {
    this.events.push(e);
    if (this.events.length > 20000) this.events.splice(0, 10000); // UI not draining: keep memory bounded
  }
  hasRelic(id: string): boolean { return this.s.relics.includes(id); }
  unitByUid(uid: number): UnitRt | undefined { return this.s.units.find(u => u.uid === uid); }
  unitAt(p: Pos): UnitRt | undefined { return this.s.units.find(u => samePos(u.pos, p)); }
  boardCount(): number { let n = 0; for (const u of this.s.units) if (u.pos.kind === 'board') n++; return n; }
  firstFreeBench(): number {
    for (let i = 0; i < this.s.benchSlots; i++) if (!this.unitAt({ kind: 'bench', slot: i })) return i;
    return -1;
  }
  validPos(p: Pos): boolean {
    if (!p || typeof p !== 'object') return false;
    if (p.kind === 'board') return Number.isInteger(p.lane) && Number.isInteger(p.row) && p.lane >= 0 && p.lane < LANES && p.row >= 0 && p.row < ROWS;
    if (p.kind === 'bench') return Number.isInteger(p.slot) && p.slot >= 0 && p.slot < this.s.benchSlots;
    return false;
  }

  // =========================================================================== units
  makeUnit(defId: string, star: Star, pos: Pos, invested: number): UnitRt {
    const u: UnitRt = {
      uid: this.uid(), defId, star, pos: { ...pos } as Pos, hp: 0, maxHp: 0, atk: 0, mana: 0, maxMana: 0,
      knockedOut: false, shieldUntil: 0, attackCooldown: 0,
      invested, sellValue: 0, shieldPct: 0, investUsed: false, healBaseUsed: false, aspd: 1, manaMult: 1, crit: 0,
      critDmg: 0, block: 1, reflect: 0, slowOnHit: 0, dmgTaken: 1, items: [],
      fortifyUntil: 0, fortifyPct: 0, fortifyBlock: 0, guardUntil: 0, guardPct: 0, hasteUntil: 0, hastePct: 0, manaAfterCast: 0,
    };
    this.recomputeUnit(u);
    return u;
  }
  recomputeUnit(u: UnitRt): void {
    const def = UNIT_BY_ID[u.defId];
    const mult = (this.T.STAR_STAT_MULT[u.star - 1] ?? 1) * this.T.UNIT_STAT_MULT;
    // items: atk/hp percentages are additive with each other and multiply the star stats
    let atkPct = 0, hpPct = 0, aspdPct = 0, manaPct = 0, crit = 0, block = 0, reflectPct = 0, slow = 0;
    for (const it of u.items ?? []) {
      const st = ITEM_BY_ID[it.defId]?.stats;
      if (!st) continue;
      atkPct += st.atkPct ?? 0; hpPct += st.hpPct ?? 0; aspdPct += st.aspdPct ?? 0; manaPct += st.manaPct ?? 0;
      crit += st.crit ?? 0; block += st.block ?? 0; reflectPct += st.reflectPct ?? 0; slow = Math.max(slow, st.slowOnHit ?? 0);
    }
    u.maxHp = Math.round(def.hp * mult * (1 + hpPct / 100));
    u.hp = u.maxHp;
    u.atk = Math.round(def.atk * mult * (1 + atkPct / 100));
    u.maxMana = def.maxMana;
    u.mana = 0;
    u.knockedOut = false;
    u.aspd = 1 + aspdPct / 100; u.manaMult = 1 + manaPct / 100;
    u.crit = (def.damageType === 'physical' ? this.T.BASE_CRIT : 0) + crit;
    u.critDmg = 0;
    u.block = def.block + block;
    u.reflect = reflectPct / 100;
    u.slowOnHit = slow;
    u.dmgTaken = 1;
    u.sellValue = Math.max(0, Math.ceil(u.invested * this.T.SELL_REFUND - 1e-9));
  }
  /** Clears timed battle statuses (shield, fortify, guard, haste). */
  private clearStatuses(u: UnitRt): void {
    u.shieldUntil = 0; u.shieldPct = 0; u.attackCooldown = 0;
    u.fortifyUntil = 0; u.fortifyPct = 0; u.fortifyBlock = 0;
    u.guardUntil = 0; u.guardPct = 0; u.hasteUntil = 0; u.hastePct = 0; u.manaAfterCast = 0;
  }
  /** Items beyond ITEMS_PER_UNIT go back to the bag (which may overflow its cap in this case only). */
  private capItems(u: UnitRt): void {
    const max = this.T.ITEMS_PER_UNIT;
    if (u.items.length > max) this.s.bag.push(...u.items.splice(max));
  }

  /** SPEC §Merge: 3 × (defId, star) → star+1, survivor = lowest-uid board unit, else lowest-uid bench unit. */
  resolveMerges(): void {
    for (let guard = 0; guard < 100; guard++) {
      let merged = false;
      for (const star of [1, 2] as Star[]) {
        const groups = new Map<string, UnitRt[]>();
        const battle = this.s.phase === 'battle';
        for (const u of this.s.units) {
          if (u.star !== star) continue;
          if (battle && u.pos.kind === 'board') continue; // fighters merge after the wave (startPrep)
          const g = groups.get(u.defId);
          if (g) g.push(u); else groups.set(u.defId, [u]);
        }
        for (const g of groups.values()) {
          if (g.length < 3) continue;
          const order = g.slice().sort((a, b) =>
            (a.pos.kind === 'board' ? 0 : 1) - (b.pos.kind === 'board' ? 0 : 1) || a.uid - b.uid);
          const survivor = order[0];
          // consume bench copies first (highest uid first), keep board units where possible
          const rest = order.slice(1).sort((a, b) =>
            (a.pos.kind === 'bench' ? 0 : 1) - (b.pos.kind === 'bench' ? 0 : 1) || b.uid - a.uid);
          const consumed = rest.slice(0, 2);
          survivor.star = (star + 1) as Star;
          survivor.invested += consumed.reduce((t, c) => t + c.invested, 0);
          for (const c of consumed) survivor.items.push(...c.items);
          this.capItems(survivor);
          this.recomputeUnit(survivor);
          this.clearStatuses(survivor);
          const gone = new Set(consumed.map(c => c.uid));
          this.s.units = this.s.units.filter(u => !gone.has(u.uid));
          this.emit({ t: 'merged', uid: survivor.uid, star: survivor.star, consumed: consumed.map(c => c.uid) });
          merged = true;
          break;
        }
        if (merged) break;
      }
      if (!merged && !this.combineHidden()) return;
    }
  }

  /** SYS-001: first matching HIDDEN_RECIPES entry → a new resultStar hidden unit (new uid) in an ingredient's cell, board first. */
  private combineHidden(): boolean {
    const battle = this.s.phase === 'battle';
    const boardFirst = (x: UnitRt, y: UnitRt) =>
      (x.pos.kind === 'board' ? 0 : 1) - (y.pos.kind === 'board' ? 0 : 1) || x.uid - y.uid;
    const pick = (defId: string, star: Star) => this.s.units
      .filter(u => u.defId === defId && u.star === star && !(battle && u.pos.kind === 'board'))
      .sort(boardFirst)[0];
    for (const r of HIDDEN_RECIPES) {
      const a = pick(r.a, r.star), b = pick(r.b, r.star);
      if (!a || !b) continue;
      const u = this.makeUnit(r.result, r.resultStar, [a, b].sort(boardFirst)[0].pos, a.invested + b.invested);
      u.items.push(...a.items, ...b.items);
      this.capItems(u);
      this.recomputeUnit(u);
      this.s.units = this.s.units.filter(x => x !== a && x !== b);
      this.s.units.push(u);
      this.emit({ t: 'hiddenMerged', uid: u.uid, defId: u.defId, consumed: [a.uid, b.uid] });
      return true;
    }
    return false;
  }

  // =========================================================================== dice
  private rollFace(index: number): number {
    const v = this.rng.die();
    return index === 0 && this.hasRelic('leadDie') ? Math.max(RELIC_LEAD_DIE_MIN, v) : v;
  }
  private dieRerollCost(): number { return 0; } // rerolls are free-only now
  /** recompute combo/baseGold/comboGold/nextRerollCost from dice.values */
  private recomputeDice(): void {
    const d = this.s.dice;
    const info = detectCombo(d.values);
    d.combo = info.combo;
    d.comboDice = comboDiceIndices(d.values, info.combo);
    d.baseGold = sum(d.values);
    d.comboGold = comboGold(info, {
      pairGold: this.T.COMBO_GOLD.pair, straightGold: this.T.COMBO_GOLD.straight,
      comboBonusPct: this.meta.comboBonusPct, gamblerCoin: this.hasRelic('gamblerCoin'),
    });
    d.nextRerollCost = this.dieRerollCost();
  }
  /** Prep start: dice wait for the player. The count (incl. invest bonus) is fixed here. */
  private prepareDice(): void {
    const n = this.T.DICE_COUNT + this.meta.extraDice + this.s.nextDiceBonus;
    this.s.nextDiceBonus = 0;
    this.paidDieRerolls = 0;
    this.tripleGranted = false;
    this.straightGranted = false;
    this.s.dice = {
      rolled: false, values: new Array(n).fill(0), combo: 'none', baseGold: 0, comboGold: 0, rerollsUsed: 0,
      freeRerollsLeft: this.T.FREE_DIE_REROLLS + this.meta.freeDiceRerollsPerWave, nextRerollCost: 0, locked: false,
      battleDie: null, battleAtkPct: 0,
    };
  }
  /** Shop side effects of a combo, granted at most once per prep. */
  private grantComboRewards(): void {
    const d = this.s.dice;
    if (d.combo === 'triple' && !this.tripleGranted) { this.tripleGranted = true; this.applyTripleGuarantee(); }
    if (d.combo === 'straight' && !this.straightGranted) {
      this.straightGranted = true;
      this.s.shop.freeRerollsLeft += this.T.STRAIGHT_FREE_SHOP_REROLL;
      this.updateShopCosts();
    }
  }
  private lockDice(): void {
    this.s.dice.locked = true;
    this.tripleBackup = undefined;
  }

  // =========================================================================== shop
  private legendaryBonus(): number {
    return this.meta.legendaryBonusPct + (this.hasRelic('starRibbon') ? RELIC_STAR_RIBBON_PCT : 0);
  }
  updateOdds(): void {
    const sh = this.s.shop;
    sh.odds = effectiveOdds(this.T.SHOP_ODDS, sh.level, this.available, this.legendaryBonus());
    sh.levelUpCost = sh.level < this.T.SHOP_MAX_LEVEL ? (this.T.SHOP_LEVELUP_COST[sh.level - 1] ?? null) : null;
    this.updateShopCosts();
  }
  private paidShopRerollCost(): number {
    return this.hasRelic('merchantLedger') ? RELIC_MERCHANT_REROLL_COST : this.T.SHOP_REROLL_COST;
  }
  private updateShopCosts(): void {
    const sh = this.s.shop;
    sh.rerollCost = sh.freeRerollsLeft > 0 ? 0 : this.paidShopRerollCost();
  }
  private straightShopRerolls(): number {
    return this.s.dice.combo === 'straight' ? this.T.STRAIGHT_FREE_SHOP_REROLL : 0;
  }
  private makeOffer(r: Rarity): ShopOffer {
    let pool = this.pool[r];
    if (!pool.length) {
      // an empty pool falls back like a locked rarity: the highest available rarity below it
      let fb: Rarity = 'common';
      for (const x of RARITIES) { if (x === r) break; if (this.available.has(x)) fb = x; }
      pool = this.pool[fb].length ? this.pool[fb] : this.pool[[...this.available][0]];
    }
    const def = pool[this.rng.int(pool.length)];
    return { defId: def.id, price: this.T.UNIT_PRICE[def.rarity], locked: false };
  }
  // ---- items ----
  itemPrice(defId: string): number {
    const def = ITEM_BY_ID[defId];
    const base = this.T.ITEM_PRICE[def.tier - 1] ?? def.price;
    return Math.max(1, base - this.meta.itemDiscount);
  }
  maxItemTier(): number {
    const tbl = this.T.ITEM_TIER_BY_SHOP_LEVEL;
    return tbl[Math.max(0, Math.min(tbl.length - 1, this.s.shop.level - 1))] ?? 1;
  }
  /** Rolls the shop's item offer (uniform over items of tier <= maxItemTier) unless it is locked. */
  private rollItemOffer(): void {
    const sh = this.s.shop;
    if (sh.item && sh.item.locked) return;
    const maxTier = this.maxItemTier();
    const pool = ITEMS.filter(i => i.tier <= maxTier);
    if (!pool.length) { sh.item = null; return; }
    const def = pool[this.rng.int(pool.length)];
    const offer: ItemOffer = { defId: def.id, price: this.itemPrice(def.id), locked: false };
    sh.item = offer;
  }
  private uniquePlusUnlocked(): boolean { return this.available.has('unique') || this.available.has('legendary'); }
  private pityReady(): boolean {
    return this.s.shop.level >= 4 && this.pity >= this.T.PITY_REROLLS && this.uniquePlusUnlocked();
  }
  private rollUniquePlus(): Rarity {
    const o = this.s.shop.odds;
    const u = Math.max(0, o.unique), l = Math.max(0, o.legendary);
    if (u + l <= 0) return this.available.has('legendary') && !this.available.has('unique') ? 'legendary' : 'unique';
    return this.rng.next() * (u + l) < u ? 'unique' : 'legendary';
  }
  /** Fill the given slots with fresh offers; applies a pending pity guarantee to the first one. */
  private rollSlots(indices: number[]): ShopOffer[] {
    const sh = this.s.shop;
    const out: ShopOffer[] = [];
    let forced = indices.length > 0 && this.pityReady();
    for (const i of indices) {
      let rarity: Rarity;
      if (forced) { rarity = this.rollUniquePlus(); forced = false; this.pity = 0; }
      else rarity = rollRarity(this.rng, sh.odds);
      const o = this.makeOffer(rarity);
      sh.slots[i] = o;
      out.push(o);
    }
    return out;
  }
  private refreshShopForPrep(): void {
    const sh = this.s.shop;
    const toRoll: number[] = [];
    for (let i = 0; i < sh.slots.length; i++) {
      const o = sh.slots[i];
      if (o && o.locked) { o.locked = false; delete o.guaranteed; }
      else toRoll.push(i);
    }
    this.rollSlots(toRoll);
    if (sh.item && sh.item.locked) sh.item.locked = false; // survives this refresh, unlocked afterwards
    else this.rollItemOffer();
    this.tripleSlot = toRoll.length ? toRoll[0] : 0; // never overwrite an offer the player locked
    this.tripleBackup = undefined;
    this.tripleOffer = null;
    sh.freeRerollsLeft = this.meta.freeShopRerollsPerWave;
    this.updateShopCosts();
  }
  private applyTripleGuarantee(): void {
    const sh = this.s.shop;
    if (this.tripleBackup !== undefined) return; // already applied
    if (!this.tripleOffer) {
      const o = this.makeOffer(highestOddsRarity(sh.odds));
      o.guaranteed = true;
      this.tripleOffer = o;
    }
    this.tripleBackup = sh.slots[this.tripleSlot] ?? null;
    sh.slots[this.tripleSlot] = this.tripleOffer;
  }
  private removeTripleGuarantee(): void {
    if (this.tripleBackup === undefined) return;
    const sh = this.s.shop;
    if (sh.slots[this.tripleSlot] === this.tripleOffer) sh.slots[this.tripleSlot] = this.tripleBackup;
    this.tripleBackup = undefined;
  }

  // =========================================================================== phase flow
  private startPrep(): void {
    const s = this.s;
    s.phase = 'prep';
    s.time = 0;
    s.enemies = [];
    s.relicChoices = null;
    const wd = this.stage.waves[s.wave - 1];
    s.waveKind = wd.kind;
    s.enemiesRemaining = wd.spawns.length;
    this.enemySpeedMult = 1;
    this.resolveMerges(); // copies bought mid-wave that include a fighter merge now
    for (const u of this.s.units) {
      this.recomputeUnit(u);
      u.hp = u.maxHp; u.knockedOut = false; u.mana = 0;
      this.clearStatuses(u);
      u.investUsed = false; u.healBaseUsed = false;
    }
    this.prepareDice();
    this.refreshShopForPrep();
    this.emit({ t: 'shopRolled' });
  }

  /** Called by combat when all spawns happened and no enemy is alive. */
  endWave(): void {
    const s = this.s, T = this.T;
    s.enemies = [];
    s.enemiesRemaining = 0;
    const kind = s.waveKind;
    const interest = Math.min(T.INTEREST_MAX, Math.floor(s.gold / T.INTEREST_PER));
    const bonusGold = kind === 'elite' ? T.ELITE_GOLD : kind === 'boss' ? T.BOSS_GOLD : 0;
    s.gold += interest + bonusGold;
    let shards = 0;
    if (kind === 'normal') shards = this.rng.chance(T.SHARD_NORMAL_WAVE_CHANCE) ? 1 : 0;
    else if (kind === 'elite') shards = T.SHARD_ELITE;
    else shards = T.SHARD_BOSS;
    const mult = T.SHARD_DIFFICULTY_MULT[s.difficulty] ?? 1;
    shards = Math.round(shards * mult);
    s.shardsEarned += shards;
    this.emit({ t: 'waveCleared', wave: s.wave, interest, bonusGold, shards });

    if (s.wave >= s.totalWaves) {
      let clear = T.SHARD_CLEAR + (this.rng.chance(T.SHARD_CLEAR_BONUS_CHANCE) ? T.SHARD_CLEAR_BONUS : 0);
      clear = Math.round(clear * mult);
      s.shardsEarned += clear;
      s.phase = 'victory';
      this.emit({ t: 'runEnd', cleared: true, shards: s.shardsEarned });
      return;
    }
    if (kind !== 'normal') {
      const pool = RELICS.map(r => r.id).filter(id => !s.relics.includes(id));
      const choices = this.rng.shuffled(pool).slice(0, 3);
      if (choices.length) {
        s.phase = 'reward';
        s.relicChoices = choices;
        this.emit({ t: 'relicOffered', choices: choices.slice() });
        return;
      }
    }
    s.wave += 1;
    this.startPrep();
  }

  /** Called by combat when baseHp drops to 0. */
  defeat(): void {
    const s = this.s;
    s.baseHp = Math.max(0, s.baseHp);
    s.enemies = s.enemies.filter(e => !e.dead);
    s.phase = 'defeat';
    this.emit({ t: 'runEnd', cleared: false, shards: s.shardsEarned });
  }

  spawnEnemy(defId: string, lane: number, y: number, elite: boolean): EnemyRt {
    const def = ENEMY_BY_ID[defId];
    if (!def) throw new Error(`unknown enemy "${defId}"`);
    const T = this.T, s = this.s;
    const hp = Math.max(1, Math.round(def.hp * Math.pow(T.HP_GROWTH, s.wave - 1) * (T.DIFFICULTY_MULT[s.difficulty] ?? 1)
      * (elite ? T.ELITE_HP_MULT : 1) * T.ENEMY_HP_MULT));
    const e: EnemyRt = {
      uid: this.uid(), defId, lane, y, hp, maxHp: hp, elite, flying: !!def.flying, blockedBy: null, inContact: false,
      slowUntil: 0, slowPct: 0, frozenUntil: 0, poisonUntil: 0, poisonDps: 0, vulnerableUntil: 0,
      scale: (def.scale ?? 1) * (elite ? T.ELITE_SCALE : 1),
      dead: false, atkTimer: 0, baseDamage: elite ? T.ELITE_BASE_DAMAGE : def.baseDamage, poisonSpread: false,
      bossThresholds: 0, poisonAcc: 0, poisonTicks: 0,
    };
    s.enemies.push(e);
    this.emit({ t: 'spawn', uid: e.uid });
    return e;
  }

  private beginBattle(spawns: SpawnDef[]): void {
    const s = this.s;
    this.lockDice();
    s.phase = 'battle';
    s.time = 0;
    this.stepNo = 0;
    this.acc = 0;
    this.spawnIdx = 0;
    this.spawns = spawns.slice().sort((a, b) => a.at - b.at);
    s.enemies = [];
    s.enemiesRemaining = this.spawns.length;
    for (const u of s.units) this.clearStatuses(u);
    s.villageSkills = { carrotBomb: this.T.VILLAGE_SKILL_USES, cheer: this.T.VILLAGE_SKILL_USES };
    this.applySynergies();
    this.emit({ t: 'battleStart', wave: s.wave });
  }

  refreshSynergies(): void { this.s.synergies = computeSynergies(this.s.units); }

  /** Battle-only buffs from active synergies (startPrep restores base stats). */
  /** v0.9 hybrid: the shop, bench and reinforcements stay usable while the wave is running. */
  private get live(): boolean { return this.s.phase === 'prep' || this.s.phase === 'battle'; }

  /** Battle buffs for one unit that joins the board mid-wave (synergy tiers stay as they were at wave start). */
  private applySynergyTo(u: UnitRt): void {
    const m = synergyMods(UNIT_BY_ID[u.defId].role, UNIT_BY_ID[u.defId].origin, this.s.synergies);
    u.maxHp = Math.round(u.maxHp * m.hp); u.hp = u.maxHp;
    u.atk = Math.round(u.atk * m.atk * (1 + this.s.dice.battleAtkPct));
    u.aspd *= m.aspd; u.manaMult *= m.mana; u.crit += m.crit;
    u.critDmg += m.critDmg; u.dmgTaken *= m.dmgTaken;
  }

  /** Called by combat for every enemy kill: every KILL_GOLD_EVERY-th kill drops KILL_GOLD carrots. */
  onEnemyKilled(lane: number, y: number): void {
    const T = this.T;
    this.killCount++;
    if (T.KILL_GOLD_EVERY > 0 && this.killCount % T.KILL_GOLD_EVERY === 0) {
      this.s.gold += T.KILL_GOLD;
      this.emit({ t: 'killGold', x: lane, y, gold: T.KILL_GOLD });
    }
  }
  private killCount = 0;

  private applySynergies(): void {
    this.refreshSynergies();
    for (const u of this.s.units) {
      if (u.pos.kind !== 'board') continue;
      const def = UNIT_BY_ID[u.defId];
      const m = synergyMods(def.role, def.origin, this.s.synergies);
      u.maxHp = Math.round(u.maxHp * m.hp); u.hp = u.maxHp;
      u.atk = Math.round(u.atk * m.atk * (1 + this.s.dice.battleAtkPct));
      u.aspd *= m.aspd; u.manaMult *= m.mana; u.crit += m.crit;
      u.critDmg += m.critDmg; u.dmgTaken *= m.dmgTaken;
    }
    this.enemySpeedMult = enemySpeedMult(this.s.synergies);
  }

  // =========================================================================== RunController
  getState(): Readonly<RunSnapshot> { if (this.s.phase !== 'battle') this.refreshSynergies(); return this.s; }

  drainEvents(): GameEvent[] {
    const e = this.events;
    this.events = [];
    return e;
  }

  rollDice(): ActionResult {
    const s = this.s, d = s.dice;
    if (s.phase !== 'prep') return fail(MSG.notPrep);
    if (d.rolled) return fail(MSG.alreadyRolled);
    d.values = d.values.map((_, i) => this.rollFace(i));
    d.rolled = true;
    this.recomputeDice();
    const gold = d.baseGold + d.comboGold;
    s.gold += gold;
    this.grantComboRewards();
    this.emit({ t: 'diceRolled', values: d.values.slice(), combo: d.combo, gold });
    return OK;
  }

  rerollDie(index: number): ActionResult {
    const s = this.s, d = s.dice;
    if (s.phase !== 'prep') return fail(MSG.notPrep);
    if (d.locked) return fail(MSG.diceLocked);
    if (!d.rolled) return fail(MSG.notRolled);
    if (!Number.isInteger(index) || index < 0 || index >= d.values.length) return fail(MSG.badDie);
    if (d.freeRerollsLeft <= 0) return fail(MSG.noDieRerolls);
    const before = d.baseGold + d.comboGold;
    const old = d.values[index];
    const rolled = this.rollFace(index);
    d.freeRerollsLeft--;
    d.rerollsUsed++;
    d.values[index] = rolled;
    this.recomputeDice();
    let kept = true;
    if (d.baseGold + d.comboGold <= before) { d.values[index] = old; this.recomputeDice(); kept = false; }
    const goldDelta = d.baseGold + d.comboGold - before;
    s.gold += goldDelta;
    this.grantComboRewards();
    this.emit({ t: 'dieRerolled', index, value: d.values[index], combo: d.combo, rolled, kept, goldDelta });
    return OK;
  }

  channelDie(index: number): ActionResult {
    const s = this.s, d = s.dice;
    if (s.phase !== 'prep') return fail(MSG.notPrep);
    if (!d.rolled) return fail(MSG.notRolled);
    if (d.battleDie !== null) return fail(MSG.dieChanneled);
    if (!Number.isInteger(index) || index < 0 || index >= d.values.length) return fail(MSG.badDie);
    const value = d.values[index];
    if (s.gold < value) return fail(MSG.noGold);
    s.gold -= value;
    d.battleDie = index;
    d.battleAtkPct = value * this.T.DICE_BATTLE_ATK_PER_PIP;
    d.locked = true; // 바친 주사위를 다시 굴려 골드를 되찾지 못하게
    this.emit({ t: 'dieChanneled', index, value, atkPct: d.battleAtkPct });
    return OK;
  }

  buy(slot: number): ActionResult {
    const s = this.s, sh = s.shop;
    if (!this.live) return fail(MSG.notPrep);
    if (!Number.isInteger(slot) || slot < 0 || slot >= sh.slots.length) return fail(MSG.badSlot);
    const offer = sh.slots[slot];
    if (!offer) return fail(MSG.emptySlot);
    if (s.gold < offer.price) return fail(MSG.noGold);
    const bench = this.firstFreeBench();
    const copies = s.units.filter(u => u.defId === offer.defId && u.star === 1 && (s.phase !== 'battle' || u.pos.kind === 'bench')).length;
    const completesMerge = copies >= 2;
    if (bench < 0 && !completesMerge) return fail(MSG.benchFull);
    s.gold -= offer.price;
    sh.slots[slot] = null;
    // with a full bench the unit is consumed by the merge right away; slot -1 is never observable
    const u = this.makeUnit(offer.defId, 1, { kind: 'bench', slot: bench }, offer.price);
    s.units.push(u);
    this.emit({ t: 'bought', uid: u.uid, defId: u.defId });
    this.resolveMerges();
    return OK;
  }

  rerollShop(): ActionResult {
    const s = this.s, sh = s.shop;
    if (!this.live) return fail(MSG.notPrep);
    const free = sh.freeRerollsLeft > 0;
    const cost = free ? 0 : this.paidShopRerollCost();
    if (s.gold < cost) return fail(MSG.noGold);
    if (free) sh.freeRerollsLeft--; else s.gold -= cost;
    const idx: number[] = [];
    for (let i = 0; i < sh.slots.length; i++) if (!sh.slots[i]?.locked) idx.push(i);
    const offers = this.rollSlots(idx);
    this.rollItemOffer();
    if (sh.level >= 4 && this.uniquePlusUnlocked()) {
      if (offers.some(o => isUniquePlus(UNIT_BY_ID[o.defId].rarity))) this.pity = 0; else this.pity++;
    }
    this.updateShopCosts();
    this.emit({ t: 'shopRolled' });
    return OK;
  }

  toggleLock(slot: number): ActionResult {
    const s = this.s, sh = s.shop;
    if (!this.live) return fail(MSG.notPrep);
    if (!Number.isInteger(slot) || slot < 0 || slot >= sh.slots.length) return fail(MSG.badSlot);
    const o = sh.slots[slot];
    if (!o) return fail(MSG.emptySlot);
    o.locked = !o.locked;
    return OK;
  }

  levelUpShop(): ActionResult {
    const s = this.s, sh = s.shop;
    if (!this.live) return fail(MSG.notPrep);
    if (sh.levelUpCost === null || sh.level >= this.T.SHOP_MAX_LEVEL) return fail(MSG.maxLevel);
    if (s.gold < sh.levelUpCost) return fail(MSG.noGold);
    s.gold -= sh.levelUpCost;
    sh.level += 1;
    this.updateOdds();
    return OK;
  }

  move(uid: number, to: Pos): ActionResult {
    const s = this.s;
    if (!this.live) return fail(MSG.notPrep);
    const u = this.unitByUid(uid);
    if (!u) return fail(MSG.noUnit);
    if (!this.validPos(to)) return fail(MSG.badPos);
    const dest = { ...to } as Pos;
    if (samePos(u.pos, dest)) return OK;
    const other = this.unitAt(dest);
    if (s.phase === 'battle') {
      // mid-wave: fighters stay where they are; the bench can be rearranged and can reinforce an EMPTY cell
      if (u.pos.kind === 'board' || (other && dest.kind === 'board')) return fail(MSG.battleMove);
      if (dest.kind === 'board') {
        if (this.boardCount() >= s.deployCap) return fail(MSG.deployCap);
        u.pos = dest;
        this.applySynergyTo(u);
        this.emit({ t: 'reinforced', uid: u.uid });
        return OK;
      }
    }
    if (!other && u.pos.kind === 'bench' && dest.kind === 'board' && this.boardCount() >= s.deployCap) {
      return fail(MSG.deployCap);
    }
    if (other) other.pos = { ...u.pos } as Pos;
    u.pos = dest;
    return OK;
  }

  sell(uid: number): ActionResult {
    const s = this.s;
    if (!this.live) return fail(MSG.notPrep);
    const u = this.unitByUid(uid);
    if (!u) return fail(MSG.noUnit);
    if (s.phase === 'battle' && u.pos.kind === 'board') return fail(MSG.battleMove);
    s.gold += u.sellValue;
    s.units = s.units.filter(x => x.uid !== uid);
    s.bag.push(...u.items.splice(0)); // items return to the bag (may overflow its cap)
    this.emit({ t: 'sold', uid, gold: u.sellValue });
    return OK;
  }

  useVillageSkill(id: VillageSkillId, lane?: number): ActionResult {
    const s = this.s, T = this.T;
    if (s.phase !== 'battle') return fail(MSG.notBattle);
    if (!(s.villageSkills[id] > 0)) return fail(MSG.noVillageSkill);
    let targets: number[];
    if (id === 'carrotBomb') {
      if (lane === undefined || !Number.isInteger(lane) || lane < 0 || lane >= LANES) return fail(MSG.badPos);
      const hit = s.enemies.filter(e => !e.dead && e.lane === lane);
      for (const e of hit) damageEnemy(this, e, e.maxHp * (ENEMY_BY_ID[e.defId].boss ? T.VILLAGE_BOMB_BOSS_PCT : T.VILLAGE_BOMB_PCT), 'magic');
      targets = hit.map(e => e.uid);
    } else {
      const team = s.units.filter(u => u.pos.kind === 'board' && !u.knockedOut);
      for (const u of team) {
        u.hastePct = u.hasteUntil > s.time + 1e-9 ? Math.max(u.hastePct, T.VILLAGE_CHEER_ASPD) : T.VILLAGE_CHEER_ASPD;
        u.hasteUntil = Math.max(u.hasteUntil, s.time + T.VILLAGE_CHEER_SEC);
      }
      targets = team.map(u => u.uid);
    }
    s.villageSkills[id]--;
    this.emit({ t: 'villageSkill', id, lane: id === 'carrotBomb' ? lane! : null, targets });
    return OK;
  }

  enhanceQuote(uid: number): { cost: number; chance: number } | null {
    const u = this.unitByUid(uid);
    if (!u || u.star >= 3) return null;
    const T = this.T, i = u.star - 1;
    return { cost: T.UNIT_PRICE[UNIT_BY_ID[u.defId].rarity] * T.ENHANCE_COST_MULT[i], chance: T.ENHANCE_CHANCE[i] };
  }

  enhance(uid: number): ActionResult {
    const s = this.s;
    if (!this.live) return fail(MSG.notPrep);
    const u = this.unitByUid(uid);
    if (!u) return fail(MSG.noUnit);
    if (s.phase === 'battle' && u.pos.kind === 'board') return fail(MSG.battleMove);
    const q = this.enhanceQuote(uid);
    if (!q) return fail(MSG.maxStar);
    if (s.gold < q.cost) return fail(MSG.noGold);
    s.gold -= q.cost;
    u.invested += q.cost;
    const ok = this.rng.chance(q.chance);
    u.star = (ok ? u.star + 1 : Math.max(1, u.star - 1)) as Star;
    this.recomputeUnit(u);
    this.emit({ t: 'enhanced', uid, ok, star: u.star });
    this.resolveMerges(); // 별이 바뀌어 같은 별 3마리가 되면 바로 합성
    return OK;
  }

  buyItem(): ActionResult {
    const s = this.s, o = s.shop.item;
    if (!this.live) return fail(MSG.notPrep);
    if (!o) return fail(MSG.noItem);
    if (s.gold < o.price) return fail(MSG.noGold);
    if (s.bag.length >= s.bagSlots) return fail(MSG.bagFull);
    s.gold -= o.price;
    s.shop.item = null;
    const it: ItemInstance = { uid: this.uid(), defId: o.defId };
    s.bag.push(it);
    this.emit({ t: 'itemBought', itemUid: it.uid, defId: it.defId });
    return OK;
  }

  toggleItemLock(): ActionResult {
    const s = this.s, o = s.shop.item;
    if (!this.live) return fail(MSG.notPrep);
    if (!o) return fail(MSG.noItem);
    o.locked = !o.locked;
    return OK;
  }

  equipItem(itemUid: number, unitUid: number): ActionResult {
    const s = this.s;
    if (s.phase !== 'prep') return fail(MSG.notPrep);
    const idx = s.bag.findIndex(i => i.uid === itemUid);
    if (idx < 0) return fail(MSG.noBagItem);
    const u = this.unitByUid(unitUid);
    if (!u) return fail(MSG.noUnit);
    if (u.items.length >= this.T.ITEMS_PER_UNIT) return fail(MSG.itemsFull);
    const [it] = s.bag.splice(idx, 1);
    u.items.push(it);
    this.recomputeUnit(u); // prep: units are at full hp with 0 mana anyway
    this.emit({ t: 'itemEquipped', itemUid: it.uid, unitUid: u.uid });
    return OK;
  }

  startBattle(): ActionResult {
    if (this.s.phase !== 'prep') return fail(MSG.notPrep);
    if (!this.s.dice.rolled) this.rollDice(); // never lose a wave's income
    this.beginBattle(this.stage.waves[this.s.wave - 1].spawns);
    return OK;
  }

  tick(dt: number): void {
    if (this.s.phase !== 'battle' || !(dt > 0) || !Number.isFinite(dt)) return;
    const step = this.T.TICK;
    // at most MAX_TICK_SECONDS simulated per call (guards against e.g. a ms value or a long tab sleep)
    this.acc = Math.min(this.acc + dt, MAX_TICK_SECONDS);
    while (this.acc >= step - 1e-9 && this.s.phase === 'battle') {
      this.acc -= step;
      stepBattle(this);
    }
    if (this.s.phase !== 'battle') this.acc = 0;
  }

  chooseRelic(id: string): ActionResult {
    const s = this.s;
    if (s.phase !== 'reward' || !s.relicChoices) return fail(MSG.notReward);
    if (!s.relicChoices.includes(id) || s.relics.includes(id)) return fail(MSG.badRelic);
    this.grantRelic(id);
    s.relicChoices = null;
    s.wave += 1;
    this.startPrep();
    return OK;
  }

  private grantRelic(id: string): void {
    const s = this.s;
    s.relics.push(id);
    if (id === 'guardianBell') { s.baseHpMax += RELIC_GUARDIAN_BELL_HP; s.baseHp += RELIC_GUARDIAN_BELL_HP; }
    if (id === 'starRibbon') this.updateOdds();
  }

  /** SYS-006 출발 준비 (the caller checked that the meta unlocks it). */
  private applyStartPerk(p: StartPerkId): void {
    const s = this.s, T = this.T;
    s.startPerk = p;
    if (p === 'gold') s.gold += T.START_PERK_GOLD;
    else if (p === 'hp') { s.baseHpMax += T.START_PERK_HP; s.baseHp += T.START_PERK_HP; }
    else if (p === 'relic') this.grantRelic(this.rng.pick(RELICS).id);
    else {
      const rares = this.pool.rare;
      if (rares.length) s.units.push(this.makeUnit(this.rng.pick(rares).id, 1, { kind: 'bench', slot: this.firstFreeBench() }, 0));
    }
  }

  // =========================================================================== test/debug hooks (not part of RunController)
  /** Put a unit directly on the board/bench (no gold, no merge). */
  debugAddUnit(defId: string, star: Star, pos: Pos): UnitRt {
    const def = UNIT_BY_ID[defId];
    if (!def) throw new Error(`unknown unit ${defId}`);
    const price = this.T.UNIT_PRICE[def.rarity] * (star === 1 ? 1 : star === 2 ? 3 : 9);
    const u = this.makeUnit(defId, star, pos, price);
    this.s.units.push(u);
    return u;
  }
  /** Start a battle with custom spawns (empty = only manually spawned enemies). */
  debugStartBattle(spawns: SpawnDef[] = []): void {
    if (this.s.phase !== 'prep') throw new Error('debugStartBattle: not in prep');
    this.beginBattle(spawns);
  }
  /** Spawn an enemy immediately (battle phase). */
  debugSpawn(defId: string, lane: number, y: number, elite = false): EnemyRt {
    return this.spawnEnemy(defId, lane, y, elite);
  }
  /** Overwrite dice values (prep, before lock) and recompute; gold adjusted by the delta. */
  debugSetDice(values: number[]): void {
    const d = this.s.dice;
    const before = d.rolled ? d.baseGold + d.comboGold : 0;
    const wasTriple = d.rolled && d.combo === 'triple';
    d.rolled = true;
    d.values = values.slice();
    this.recomputeDice();
    this.s.gold += d.baseGold + d.comboGold - before;
    if (wasTriple && d.combo !== 'triple') this.removeTripleGuarantee();
    if (!wasTriple && d.combo === 'triple') this.applyTripleGuarantee();
    this.s.shop.freeRerollsLeft = this.meta.freeShopRerollsPerWave + this.straightShopRerolls();
    this.updateShopCosts();
  }
  /** Run exactly one fixed simulation step. */
  debugStep(): void { if (this.s.phase === 'battle') stepBattle(this); }
}

export function createRunWithTuning(opts: RunOptions, tuning?: TuningOverride | null): Run {
  return new Run(opts, tuning);
}

export type { Difficulty };
