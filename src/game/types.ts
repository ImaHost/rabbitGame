// =============================================================================
// SHARED CONTRACT — read SPEC.md first.
// Owned by the integrator. Agents must NOT change existing names or shapes.
// If you need an addition, add an OPTIONAL field and note it in NOTES-<agent>.md.
// =============================================================================

// ---- basic enums ------------------------------------------------------------
export type Rarity = 'common' | 'rare' | 'magic' | 'unique' | 'legendary';
export const RARITIES: readonly Rarity[] = ['common', 'rare', 'magic', 'unique', 'legendary'];
export const RARITY_LABEL: Record<Rarity, string> = {
  common: '일반', rare: '레어', magic: '매직', unique: '유니크', legendary: '레전더리',
};
/** Frame/border colors per rarity (hex numbers for Phaser, strings for canvas). */
export const RARITY_COLOR: Record<Rarity, number> = {
  common: 0x9aa0a6, rare: 0x3ecf6a, magic: 0x3d8bff, unique: 0xb05cff, legendary: 0xff9a1f,
};

export type Role = 'guard' | 'shooter' | 'mage' | 'support' | 'assassin' | 'control';
/** SYS-003 출신: 직업(role) 말고 두 번째 특성. 같은 출신 토끼가 모이면 출신 시너지. */
export type Origin = 'village' | 'meadow' | 'night' | 'sky';
export const ORIGIN_LABEL: Record<Origin, string> = { village: '마을', meadow: '들판', night: '밤', sky: '하늘' };
export type SynergyId = 'guardian' | 'hunter' | 'arcane' | 'healer' | 'shadow' | 'chrono' | Origin;
export interface SynergyState { id: SynergyId; count: number; tier: number; need: number[]; }
export const ROLE_LABEL: Record<Role, string> = {
  guard: '방패', shooter: '사격', mage: '마법', support: '지원', assassin: '암살', control: '제어',
};
export type Star = 1 | 2 | 3;
/** SYS-004 전투 중 마을 스킬. carrotBomb은 레인을 골라 쓴다. */
export type VillageSkillId = 'carrotBomb' | 'cheer';
export const VILLAGE_SKILL_LABEL: Record<VillageSkillId, string> = { carrotBomb: '당근 폭탄', cheer: '응원' };
export type Difficulty = 'easy' | 'normal' | 'hard';
export type DamageType = 'physical' | 'magic';

export const LANES = 5;      // columns, lane 0 = left
export const ROWS = 7;       // rows, row 0 = top (12 o'clock), row 6 = bottom (next to base)

// ---- art descriptors (used by src/art) --------------------------------------
/** Bunny chibi look (v3 bunny-village theme). */
export type EarStyle = 'up' | 'tall' | 'lop' | 'flop';          // flop = one ear folded
export type Headgear = 'helmet' | 'bandana' | 'leafHood' | 'flowerCrown' | 'witchHat' | 'ninjaBand' | 'stormGoggles' | 'merchantCap' | 'starCrown' | 'clockHat'
  | 'strawHat' | 'scoutHood' | 'forgeGoggles' | 'cottonBonnet' | 'archerCap' | 'beeHat' | 'knightHelm' | 'moonVeil' | 'featherCap' | 'queenCrown';
export type Prop = 'shield' | 'slingshot' | 'bow' | 'staff' | 'dagger' | 'book' | 'coin' | 'wand' | 'hourglass' | 'herbStaff'
  | 'pitchfork' | 'shortSword' | 'hammer' | 'yarn' | 'crossbow' | 'honeyDipper' | 'towerShield' | 'twinBlades' | 'longbow' | 'moonScepter';
export interface UnitLook {
  fur: string;         // main fur css color
  furShade: string;    // shading / inner-ear tint
  ears: EarStyle;
  eyes: string;
  outfit: string;      // main outfit color
  outfit2: string;     // accent color
  headgear: Headgear;
  prop: Prop;
}
export type EnemyShape = 'weasel' | 'fox' | 'wolf' | 'crow' | 'mole' | 'moleKit' | 'wolfChief' | 'foxWitch';
export interface EnemyLook { shape: EnemyShape; color: string; color2: string; }

// ---- static data definitions -------------------------------------------------
export type SkillId =
  | 'shieldUp' | 'volley' | 'poisonArrow' | 'heal' | 'frostNova'
  | 'shadowStep' | 'chainLightning' | 'invest' | 'meteorShower' | 'timeStop'
  // v0.6 (20 bunnies)
  | 'groundStomp' | 'quickStab' | 'fortify' | 'snare' | 'pierceBolt' | 'honeyBuff'
  | 'shieldBash' | 'bladeDance' | 'arrowRain' | 'moonBlessing';

export interface SkillDef {
  id: SkillId;
  name: string;                      // Korean display name
  /** main magnitude per star [1★,2★,3★]; meaning depends on skill (see SPEC.md §Skills) */
  values: [number, number, number];
  duration?: number;                 // seconds, if relevant
  desc: string;                      // Korean, 1★ description
  star3Desc: string;                 // Korean, extra 3★ effect
}

export interface UnitDef {
  id: string;
  name: string;                      // Korean
  rarity: Rarity;
  role: Role;
  origin: Origin;                    // SYS-003 출신
  hp: number;                        // 1★ values; ×1.8 at 2★, ×3.2 at 3★
  atk: number;
  atkInterval: number;               // seconds between basic attacks
  range: number;                     // in cells (euclidean, center-to-center)
  block: number;                     // how many enemies this unit can hold at once (>=1)
  damageType: DamageType;
  maxMana: number;
  canHitAir: boolean;
  skill: SkillDef;
  job: string;                       // bunny job title shown with the name (e.g. '방패병')
  look: UnitLook;
  flavor: string;                    // short Korean concept line
  hidden?: boolean;                  // SYS-001: never in the shop; only made by a HIDDEN_RECIPES combine
}

/** SYS-001 hidden recipe: owning `a` and `b` both at `star` combines them into `result` at `resultStar`. */
export interface HiddenRecipe { a: string; b: string; star: Star; resultStar: Star; result: string }

export interface EnemyDef {
  id: string;
  name: string;                      // Korean
  hp: number;                        // base HP before wave/difficulty scaling
  speed: number;                     // cells per second
  armor: number;                     // 0..0.9 physical damage reduction
  atk: number;                       // damage per hit vs blocking unit
  atkInterval: number;
  baseDamage: number;                // damage dealt to base on reaching it
  flying?: boolean;                  // ignores blocking, only hit by canHitAir units
  splitInto?: { enemyId: string; count: number }; // on death
  boss?: 'kingSlime' | 'bigSlime';
  look: EnemyLook;
  scale?: number;                    // visual scale multiplier (default 1)
}

export interface SpawnDef {
  enemyId: string;
  lane: number;                      // 0..4
  at: number;                        // seconds after battle start
  elite?: boolean;                   // hp×5, baseDamage 3, scale 1.4
}
export type WaveKind = 'normal' | 'elite' | 'boss';
export interface WaveDef { index: number; kind: WaveKind; spawns: SpawnDef[]; }
export interface StageDef { id: string; name: string; waves: WaveDef[]; }

export interface RelicDef { id: string; name: string; desc: string; }

// ---- items (v0.6): bought in the shop's item slot, kept in the bag, equipped onto a unit (max ITEMS_PER_UNIT) ----
export interface ItemStats {
  atkPct?: number;        // +% attack
  hpPct?: number;         // +% max hp
  aspdPct?: number;       // +% attack speed
  manaPct?: number;       // +% mana gain
  crit?: number;          // + crit chance (0..1), any basic attack
  block?: number;         // + enemies held
  reflectPct?: number;    // % of melee damage taken dealt back to the attacker
  slowOnHit?: number;     // basic attacks slow the target by this fraction for 1 s
}
export interface ItemDef { id: string; name: string; desc: string; price: number; tier: 1 | 2 | 3; stats: ItemStats; icon: string; }
export interface ItemInstance { uid: number; defId: string; }
export interface ItemOffer { defId: string; price: number; locked: boolean; }

// ---- meta buildings (v0.6): the upgrade screen is a village map; each building has ordered levels ----
export type BuildingId = 'townHall' | 'carrotBarn' | 'fence' | 'trainingYard' | 'market' | 'cloverShrine' | 'library' | 'bunnySchool';
export interface BuildingDef { id: BuildingId; name: string; desc: string; levels: string[] /* UpgradeDef ids, bought in order */; }

export type UpgradeBranch = 'research' | 'supply' | 'command' | 'shop' | 'dice' | 'record' | 'recruit';
export const BRANCH_LABEL: Record<UpgradeBranch, string> = {
  research: '연구', supply: '보급', command: '지휘', shop: '상점', dice: '주사위', record: '기록', recruit: '모집',
};
export interface MetaEffect {
  startGold?: number;
  baseHp?: number;
  deployCap?: number;
  benchSlots?: number;
  freeShopRerollsPerWave?: number;
  freeDiceRerollsPerWave?: number;
  comboBonusPct?: number;            // +50 => combo gold ×1.5
  extraDice?: number;
  unlockRarity?: Rarity;
  legendaryBonusPct?: number;        // added percentage points at shop lv5+
  unlockUnits?: string[];            // unit ids added to the shop pool (v0.6: 10 of the 20 bunnies start locked)
  itemDiscount?: number;             // gold off every item (min price 1)
  bagSlots?: number;                 // v0.6 (logic agent): extra item bag slots (market 'bagPlus')
  startPerk?: StartPerkId;           // SYS-006: unlocks a 출발 준비 option picked at run start
}
/** SYS-006 출발 준비: one option picked at run start from those unlocked by village upgrades. */
export type StartPerkId = 'gold' | 'hp' | 'rareUnit' | 'relic';
export const START_PERK_LABEL: Record<StartPerkId, { name: string; desc: string }> = {
  gold: { name: '당근 꾸러미', desc: '시작 골드 +10' },
  hp: { name: '돌담', desc: '마을 체력 +5' },
  rareUnit: { name: '신병', desc: '레어 토끼 1마리와 함께 시작' },
  relic: { name: '마을 보물', desc: '유물 1개를 무작위로 받고 시작' },
};
export interface UpgradeDef {
  id: string;
  branch: UpgradeBranch;
  name: string;
  desc: string;
  cost: number;
  requires: string[];
  effect: MetaEffect;
}

// ---- runtime state -------------------------------------------------------------
export type Pos = { kind: 'board'; lane: number; row: number } | { kind: 'bench'; slot: number };

export interface UnitInstance {
  uid: number;
  defId: string;
  star: Star;
  pos: Pos;
  hp: number;
  maxHp: number;
  atk: number;                       // current attack after star multiplier
  mana: number;
  maxMana: number;
  knockedOut: boolean;               // true for the rest of the wave
  /** transient combat status for UI (optional) */
  shieldUntil?: number;
  attackCooldown?: number;
  /** gold returned by sell(uid) = ceil(0.8 × invested). Always set by the logic (optional for compat). [logic agent] */
  sellValue?: number;
  /** equipped item instances (max ITEMS_PER_UNIT); they move to the merge survivor and back to the bag on sell (v0.6) */
  items?: ItemInstance[];
  /** effective number of enemies held = UnitDef.block + items (v0.6, logic agent; a 3★ 담금질 adds +1 while active) */
  block?: number;
}

export interface EnemyInstance {
  uid: number;
  defId: string;
  lane: number;
  y: number;                         // continuous row coordinate: -0.5 spawn … >=6.8 reaches base
  hp: number;
  maxHp: number;
  elite: boolean;
  flying: boolean;
  blockedBy: number | null;          // unit uid
  slowUntil: number; slowPct: number;
  frozenUntil: number;
  poisonUntil: number; poisonDps: number;
  vulnerableUntil: number;           // takes +50% dmg (timeStop 3★)
  scale: number;
}

export type ComboKind = 'triple' | 'straight' | 'pair' | 'none';
export const COMBO_LABEL: Record<ComboKind, string> = {
  triple: '트리플', straight: '스트레이트', pair: '페어', none: '족보 없음',
};
/** Player-facing explanation of each combo (base values, before meta/relic modifiers). */
export const COMBO_INFO: Record<Exclude<ComboKind, 'none'>, { label: string; rule: string; example: string; reward: string }> = {
  pair: { label: '페어', rule: '같은 눈 2개', example: '3 · 3 · 5', reward: '+2 골드' },
  straight: { label: '스트레이트', rule: '이어지는 눈 3개', example: '2 · 3 · 4', reward: '+4 골드, 상점 무료 새로고침 1회' },
  triple: { label: '트리플', rule: '같은 눈 3개', example: '5 · 5 · 5', reward: '눈 × 2 골드 + 최고 등급 유닛 1칸 보장' },
};
export interface DiceState {
  /** false at the start of each prep until the player presses "주사위 굴리기" (rollDice). Values are 0 until rolled. */
  rolled: boolean;
  values: number[];                  // 3 (or more with upgrades/skills)
  combo: ComboKind;
  /** indices of the dice that form the combo (for highlighting); [] when none */
  comboDice?: number[];
  baseGold: number;                  // sum of ALL dice rolled
  comboGold: number;                 // bonus gold from combo
  rerollsUsed: number;
  freeRerollsLeft: number;           // rerolls are free-only; a reroll replaces a die only if income goes up
  nextRerollCost: number;            // always 0 (kept for compatibility)
  locked: boolean;                   // true once battle started (no more rerolls)
  /** SYS-005: index of the die spent on this wave's attack buff (null = none) */
  battleDie: number | null;
  /** board attack bonus for this wave from the battle die, e.g. 0.24 = +24% */
  battleAtkPct: number;
}

export interface ShopOffer { defId: string; price: number; locked: boolean; guaranteed?: boolean; }
export interface ShopState {
  level: number;                     // 1..6
  levelUpCost: number | null;        // null at max
  slots: (ShopOffer | null)[];       // null = bought/empty
  rerollCost: number;                // 0 when a free reroll is available
  freeRerollsLeft: number;
  odds: Record<Rarity, number>;      // current effective % per rarity (sums to 100)
  /** v0.6: one item offer next to the 3 unit offers; rerolled with them, lockable */
  item: ItemOffer | null;
}

export type Phase = 'prep' | 'battle' | 'reward' | 'victory' | 'defeat';

export interface RunSnapshot {
  stageId: string;
  difficulty: Difficulty;
  phase: Phase;
  wave: number;                      // 1-based current wave
  totalWaves: number;
  waveKind: WaveKind;
  time: number;                      // seconds since battle start (battle phase)
  gold: number;
  baseHp: number;
  baseHpMax: number;
  dice: DiceState;
  shop: ShopState;
  units: UnitInstance[];
  deployCap: number;
  benchSlots: number;
  enemies: EnemyInstance[];
  enemiesRemaining: number;          // not yet spawned + alive
  relics: string[];
  relicChoices: string[] | null;     // set during 'reward'
  shardsEarned: number;              // this run so far (already multiplied by difficulty)
  nextDiceBonus: number;             // extra dice queued for next prep (invest skill)
  synergies: SynergyState[];         // faction progress for the units on the board (always every faction)
  bag: ItemInstance[];               // v0.6: bought, not yet equipped items (max BAG_SLOTS)
  bagSlots: number;
  unlockedUnits: string[];           // v0.6: unit ids that can appear in the shop this run
  villageSkills: Record<VillageSkillId, number>;  // SYS-004: 이번 전투에 남은 사용 횟수 (전투 시작 때 채워짐)
  /** SYS-006: the 출발 준비 applied to this run (null = none) */
  startPerk: StartPerkId | null;
}

export type ActionResult = { ok: true } | { ok: false; reason: string };

export type GameEvent =
  | { t: 'diceRolled'; values: number[]; combo: ComboKind; gold: number }
  | { t: 'dieRerolled'; index: number; value: number; combo: ComboKind; rolled: number; kept: boolean; goldDelta: number }
  | { t: 'dieChanneled'; index: number; value: number; atkPct: number }
  | { t: 'shopRolled' }
  | { t: 'bought'; uid: number; defId: string }
  | { t: 'merged'; uid: number; star: Star; consumed: number[] }
  | { t: 'hiddenMerged'; uid: number; defId: string; consumed: number[] }   // SYS-001: new uid, at the first ingredient's cell
  | { t: 'sold'; uid: number; gold: number }
  | { t: 'villageSkill'; id: VillageSkillId; lane: number | null; targets: number[] }   // SYS-004: targets = 맞은 적 uid(폭탄) / 응원받은 유닛 uid
  | { t: 'enhanced'; uid: number; ok: boolean; star: Star }   // SYS-002 강화 도박: ok=false면 별이 하나 내려감(1★은 유지)
  | { t: 'itemBought'; itemUid: number; defId: string }
  | { t: 'itemEquipped'; itemUid: number; unitUid: number }
  | { t: 'battleStart'; wave: number }
  | { t: 'spawn'; uid: number }
  | { t: 'attack'; src: number; dst: number; ranged: boolean }          // unit -> enemy
  | { t: 'enemyAttack'; src: number; dst: number }                     // enemy -> unit
  | { t: 'skill'; uid: number; skill: SkillId; targets: number[]; cells?: { lane: number; row: number }[] }
  | { t: 'damage'; target: number; amount: number; toEnemy: boolean; magic: boolean; crit?: boolean }
  | { t: 'heal'; uid: number; amount: number }
  | { t: 'enemyDied'; uid: number; x: number; y: number }
  | { t: 'killGold'; x: number; y: number; gold: number }   // v0.9: x = lane, y = logic y of the kill
  | { t: 'reinforced'; uid: number }                         // v0.9: bench unit deployed mid-wave
  | { t: 'unitKO'; uid: number }
  | { t: 'baseHit'; amount: number; hp: number; lane: number }
  | { t: 'waveCleared'; wave: number; interest: number; bonusGold: number; shards: number }
  | { t: 'relicOffered'; choices: string[] }
  | { t: 'runEnd'; cleared: boolean; shards: number };

/** The single API the UI and the balance bot use to drive a run. */
export interface RunController {
  getState(): Readonly<RunSnapshot>;
  // --- prep phase ---
  /** Roll this wave's dice (once per prep) and credit the gold. Separate from the shop. */
  rollDice(): ActionResult;
  /** Free reroll of one die; the new face is kept only if it raises this wave's dice income. */
  rerollDie(index: number): ActionResult;
  /** SYS-005: pay the die's pips in gold for +pips×DICE_BATTLE_ATK_PER_PIP attack this wave (prep, once per wave; locks the dice) */
  channelDie(index: number): ActionResult;
  buy(slot: number): ActionResult;
  rerollShop(): ActionResult;
  toggleLock(slot: number): ActionResult;
  levelUpShop(): ActionResult;
  /** Move a unit to a board cell or bench slot. If occupied, the two units swap. Prep only. */
  move(uid: number, to: Pos): ActionResult;
  /** SYS-002 강화 도박. 성공하면 별 +1, 실패하면 별 -1(1★은 유지). 3★ 불가. 전투 중에는 대기석 토끼만. */
  enhance(uid: number): ActionResult;
  /** SYS-004 전투 중 마을 스킬. carrotBomb은 lane(0..4) 필요. 전투마다 VILLAGE_SKILL_USES번. */
  useVillageSkill(id: VillageSkillId, lane?: number): ActionResult;
  /** 강화 비용과 성공 확률. 강화할 수 없는 토끼(3★, 없음)는 null. */
  enhanceQuote(uid: number): { cost: number; chance: number } | null;
  sell(uid: number): ActionResult;
  /** v0.6 items: buy the shop's item offer into the bag; lock/unlock it; equip a bag item onto a unit (board or bench). Equipping is permanent. */
  buyItem(): ActionResult;
  toggleItemLock(): ActionResult;
  equipItem(itemUid: number, unitUid: number): ActionResult;
  startBattle(): ActionResult;
  // --- battle phase ---
  /** Advance the simulation by dt seconds (internally fixed 0.05s steps). No-op outside battle. */
  tick(dt: number): void;
  // --- reward phase ---
  chooseRelic(id: string): ActionResult;
  // --- always ---
  drainEvents(): GameEvent[];
}

export interface RunOptions {
  stageId: string;
  difficulty: Difficulty;
  seed: number;
  meta: MetaState;
  /** SYS-006: the 출발 준비 pick; ignored unless the meta unlocks it */
  startPerk?: StartPerkId;
}

// ---- meta progression ---------------------------------------------------------
export interface MetaState {
  version: 1;
  shards: number;
  owned: string[];                   // upgrade ids
  clears: { stageId: string; difficulty: Difficulty }[];
  stats: { runs: number; wins: number; bestWave: number };
}
export interface KeyValueStore { get(key: string): string | null; set(key: string, value: string): void; }
