// 핵심 재미 실험용 규칙 (core-loop 프로토타입). Phaser·DOM 없는 순수 로직.
// 흐름: 주사위 5개 굴림 → 잡고 최대 2번 더 → 족보(공격력 × 배율) → 토끼가 왼쪽부터 차례로 발동
//       → 주사위 눈 = 공격할 줄(1~5), 6 = 마을에 가장 가까운 적 자동 조준 → 적 전진.
// 숫자는 시작값이며 tools/core-sim.ts 로 맞춘다. 자세한 설명은 NOTES-core.md.

import { Rng } from '../game/rng';

export const LANES = 5;
export const BASE_ROLLS = 3;
export const SLOTS = 5;
export const WAVES = 8;

/** 균형 손잡이. 시뮬레이터에서 --set KEY=값 으로 바꿔 볼 수 있다. */
export const T = {
  /** 칸 수. 적은 T.FIELD 칸에서 나타나 한 턴에 speed 칸씩 다가오고, 0 이하가 되면 마을을 때린다. */
  FIELD: 4,
  VILLAGE_HP: 10,
  START_GOLD: 3,
  SHOP_REROLL_COST: 2,
  WAVE_GOLD: 3,
  /** 골드 5마다 이자 1, 최대 */
  INTEREST_MAX: 3,
  /** 상점: 마을 수리 (체력 +REPAIR_HP) 가격 */
  REPAIR_COST: 4,
  REPAIR_HP: 2,
  /** 웨이브마다 적 체력 배수 */
  HP_GROWTH: 1.16,
  /** 보스 체력 = ENEMIES.boss.hp × 이 값 */
  BOSS_HP_MULT: 1.8,
  /** 한 턴에 나오는 적 수 = 1 + floor((웨이브-1)/SPAWN_STEP) (+ 40% 확률로 1) */
  SPAWN_STEP: 3,
  SPAWN_MAX: 3,
};
export const PRICE: Record<Tier, number> = { 1: 3, 2: 5, 3: 8, 4: 12 };

// ------------------------------------------------------------------ 족보

export type HandId =
  | 'none' | 'pair' | 'twoPair' | 'triple' | 'smallStraight'
  | 'fullHouse' | 'largeStraight' | 'four' | 'yacht';

export interface HandDef { id: HandId; name: string; atk: number; mult: number; note: string }

export const HANDS: Record<HandId, HandDef> = {
  none:          { id: 'none',          name: '족보 없음',     atk: 5,   mult: 1,  note: '' },
  pair:          { id: 'pair',          name: '페어',          atk: 10,  mult: 2,  note: '같은 눈 2개' },
  twoPair:       { id: 'twoPair',       name: '투페어',        atk: 20,  mult: 2,  note: '페어 2쌍' },
  triple:        { id: 'triple',        name: '트리플',        atk: 30,  mult: 3,  note: '같은 눈 3개 · 그 줄 관통' },
  smallStraight: { id: 'smallStraight', name: '작은 스트레이트', atk: 30, mult: 4, note: '4개 연속' },
  fullHouse:     { id: 'fullHouse',     name: '풀하우스',      atk: 40,  mult: 4,  note: '트리플 + 페어 · 관통' },
  largeStraight: { id: 'largeStraight', name: '큰 스트레이트',  atk: 40,  mult: 5,  note: '5개 연속' },
  four:          { id: 'four',          name: '포카드',        atk: 60,  mult: 7,  note: '같은 눈 4개 · 관통' },
  yacht:         { id: 'yacht',         name: '요트',          atk: 100, mult: 10, note: '같은 눈 5개 · 관통 + 전체 폭발' },
};

/** 같은 점수면 앞에 있는 족보를 고른다 (기본 공격력×배율 순). */
const HAND_ORDER: HandId[] = ['yacht', 'four', 'largeStraight', 'fullHouse', 'smallStraight', 'triple', 'twoPair', 'pair', 'none'];

export interface HandResult {
  hand: HandId;
  /** 트리플 이상일 때 3개 이상 나온 눈 (그 눈 주사위는 관통). */
  kindFace: number | null;
}

export function evaluateHand(faces: readonly number[]): HandResult {
  const counts = new Map<number, number>();
  for (const f of faces) counts.set(f, (counts.get(f) ?? 0) + 1);
  const byCount = [...counts.entries()].sort((a, b) => b[1] - a[1] || b[0] - a[0]);
  const top = byCount[0]?.[1] ?? 0;
  const second = byCount[1]?.[1] ?? 0;
  const kind = top >= 3 ? byCount[0][0] : null;
  const has = (...v: number[]) => v.every((x) => counts.has(x));
  const large = has(1, 2, 3, 4, 5) || has(2, 3, 4, 5, 6);
  const small = large || has(1, 2, 3, 4) || has(2, 3, 4, 5) || has(3, 4, 5, 6);
  const ok: Record<HandId, boolean> = {
    yacht: top >= 5,
    four: top >= 4,
    largeStraight: large,
    fullHouse: top === 3 && second >= 2,
    smallStraight: small,
    triple: top >= 3,
    twoPair: top >= 2 && second >= 2,
    pair: top >= 2,
    none: true,
  };
  const hand = HAND_ORDER.find((h) => ok[h])!;
  const pierceHands: HandId[] = ['triple', 'fullHouse', 'four', 'yacht'];
  return { hand, kindFace: pierceHands.includes(hand) ? kind : null };
}

// ------------------------------------------------------------------ 토끼 (조커)

export type Tier = 1 | 2 | 3 | 4;
export type Op = 'atk' | 'mult' | 'xmult';
export interface Effect { op: Op; value: number }

export interface ScoreCtx {
  faces: readonly number[];
  hand: HandId;
  rollsUsed: number;
  rollsLeft: number;
  /** 이 토끼에 쌓인 값 (달빛) */
  stacks: number;
}

export type Passive = 'shield' | 'waveGold' | 'waveHeal' | 'freeze' | 'redirect' | 'sixAll' | 'extraRoll' | 'pierceAll';

export interface BunnyDef {
  id: string;
  name: string;
  job: string;
  tier: Tier;
  desc: string;
  /** 주사위 하나마다 (왼쪽 주사위부터) */
  perDie?: (face: number, ctx: ScoreCtx) => Effect | null;
  /** 족보 전체에 한 번 */
  perHand?: (ctx: ScoreCtx) => Effect | null;
  passive?: Passive;
}

const PAIR_FAMILY: HandId[] = ['pair', 'twoPair', 'fullHouse'];
const KIND3_FAMILY: HandId[] = ['triple', 'fullHouse', 'four', 'yacht'];

export const BUNNIES: BunnyDef[] = [
  // ---- 1단계 (3골드)
  { id: 'dotori', name: '도토리', job: '새총수', tier: 1, desc: '공격력 +6',
    perHand: () => ({ op: 'atk', value: 6 }) },
  { id: 'gamja', name: '감자', job: '쟁기 농부', tier: 1, desc: '짝수 눈마다 공격력 +3',
    perDie: (f) => (f % 2 === 0 ? { op: 'atk', value: 3 } : null) },
  { id: 'jwinun', name: '쥐눈이', job: '들판 척후', tier: 1, desc: '홀수 눈마다 공격력 +3',
    perDie: (f) => (f % 2 === 1 ? { op: 'atk', value: 3 } : null) },
  { id: 'kongtteok', name: '콩떡', job: '방패병', tier: 1, desc: '턴마다 마을에 닿는 첫 적을 막음', passive: 'shield' },
  { id: 'kkuldanji', name: '꿀단지', job: '양봉가', tier: 1, desc: '웨이브를 마치면 골드 +3', passive: 'waveGold' },

  // ---- 2단계 (5골드)
  { id: 'solip', name: '솔잎', job: '숲 궁수', tier: 2, desc: '페어·투페어·풀하우스면 배율 +3',
    perHand: (c) => (PAIR_FAMILY.includes(c.hand) ? { op: 'mult', value: 3 } : null) },
  { id: 'hodu', name: '호두', job: '대장장이', tier: 2, desc: '같은 눈 3개 이상이면 배율 +4',
    perHand: (c) => (KIND3_FAMILY.includes(c.hand) ? { op: 'mult', value: 4 } : null) },
  { id: 'bawi', name: '바위', job: '철갑 기사', tier: 2, desc: '1이 나올 때마다 배율 +2',
    perDie: (f) => (f === 1 ? { op: 'mult', value: 2 } : null) },
  { id: 'mindeulle', name: '민들레', job: '약초 치유사', tier: 2, desc: '웨이브를 마치면 마을 체력 +2', passive: 'waveHeal' },
  { id: 'somsatang', name: '솜사탕', job: '실뜨기 술사', tier: 2, desc: '투페어·풀하우스면 이번 턴 적이 못 움직임', passive: 'freeze' },

  // ---- 3단계 (8골드)
  { id: 'nunkkot', name: '눈꽃', job: '서리 마법사', tier: 3, desc: '남은 굴림 1번마다 배율 +3',
    perHand: (c) => (c.rollsLeft > 0 ? { op: 'mult', value: 3 * c.rollsLeft } : null) },
  { id: 'bangul', name: '방울', job: '석궁수', tier: 3, desc: '스트레이트면 배율 ×2',
    perHand: (c) => (c.hand === 'smallStraight' || c.hand === 'largeStraight' ? { op: 'xmult', value: 2 } : null) },
  { id: 'meokmul', name: '먹물', job: '그림자 닌자', tier: 3, desc: '빈 줄로 간 공격은 가장 가까운 적에게', passive: 'redirect' },
  { id: 'beonjjeok', name: '번쩍', job: '번개 술사', tier: 3, desc: '6이 나오면 모든 줄 맨 앞 적을 공격', passive: 'sixAll' },
  { id: 'boksil', name: '복실', job: '행운 상인', tier: 3, desc: '다시 굴리기 +1', passive: 'extraRoll' },
  { id: 'dalbit', name: '달빛', job: '쌍검사', tier: 3, desc: '적을 처치할 때마다 공격력 +1 (계속 쌓임)',
    perHand: (c) => (c.stacks > 0 ? { op: 'atk', value: c.stacks } : null) },

  // ---- 4단계 (12골드, 3웨이브부터)
  { id: 'eunha', name: '은하', job: '별빛 현자', tier: 4, desc: '포카드·요트면 배율 ×3',
    perHand: (c) => (c.hand === 'four' || c.hand === 'yacht' ? { op: 'xmult', value: 3 } : null) },
  { id: 'chochim', name: '초침', job: '시계 마법사', tier: 4, desc: '첫 굴림 그대로 쏘면 배율 ×3',
    perHand: (c) => (c.rollsUsed === 1 ? { op: 'xmult', value: 3 } : null) },
  { id: 'haneul', name: '하늘', job: '바람 궁수', tier: 4, desc: '모든 공격이 관통', passive: 'pierceAll' },
  { id: 'dalnim', name: '달님', job: '달토끼 여왕', tier: 4, desc: '배율 ×1.5',
    perHand: () => ({ op: 'xmult', value: 1.5 }) },
];

export const BUNNY: Record<string, BunnyDef> = Object.fromEntries(BUNNIES.map((b) => [b.id, b]));

export interface BunnyInst { id: string; stacks: number }

// ------------------------------------------------------------------ 점수 계산 (발동 순서)

export type ScoreStep =
  | { kind: 'hand'; hand: HandId; atk: number; mult: number }
  | { kind: 'bunny'; slot: number; bunny: string; die: number | null; op: Op; value: number; atk: number; mult: number };

export interface Score {
  hand: HandId;
  kindFace: number | null;
  steps: ScoreStep[];
  atk: number;
  mult: number;
  /** 주사위 한 발의 피해 = round(공격력 × 배율) */
  damage: number;
}

/** 배율 표시·계산용 반올림 (소수 둘째 자리) */
const r2 = (x: number) => Math.round(x * 100) / 100;

export function scoreHand(
  faces: readonly number[],
  bunnies: readonly (BunnyInst | null)[],
  rollsUsed: number,
  maxRolls: number,
): Score {
  const { hand, kindFace } = evaluateHand(faces);
  let atk = HANDS[hand].atk;
  let mult = HANDS[hand].mult;
  const steps: ScoreStep[] = [{ kind: 'hand', hand, atk, mult }];
  const apply = (slot: number, inst: BunnyInst, die: number | null, e: Effect) => {
    if (e.op === 'atk') atk += e.value;
    else if (e.op === 'mult') mult = r2(mult + e.value);
    else mult = r2(mult * e.value);
    steps.push({ kind: 'bunny', slot, bunny: inst.id, die, op: e.op, value: e.value, atk, mult });
  };
  const ctxFor = (inst: BunnyInst): ScoreCtx => ({
    faces, hand, rollsUsed, rollsLeft: Math.max(0, maxRolls - rollsUsed), stacks: inst.stacks,
  });
  // 1) 주사위마다: 왼쪽 주사위부터, 그 주사위에 반응하는 토끼를 왼쪽부터
  faces.forEach((face, d) => {
    bunnies.forEach((inst, slot) => {
      if (!inst) return;
      const e = BUNNY[inst.id].perDie?.(face, ctxFor(inst));
      if (e) apply(slot, inst, d, e);
    });
  });
  // 2) 족보 전체: 토끼 왼쪽부터
  bunnies.forEach((inst, slot) => {
    if (!inst) return;
    const e = BUNNY[inst.id].perHand?.(ctxFor(inst));
    if (e) apply(slot, inst, null, e);
  });
  return { hand, kindFace, steps, atk, mult, damage: Math.max(1, Math.round(atk * mult)) };
}

// ------------------------------------------------------------------ 적

export type EnemyType = 'weasel' | 'fox' | 'wolf' | 'elite' | 'boss';
export interface EnemyDef { name: string; hp: number; speed: number; dmg: number; bounty: number }

export const ENEMIES: Record<EnemyType, EnemyDef> = {
  weasel: { name: '족제비',   hp: 130,  speed: 1,   dmg: 1, bounty: 1 },
  fox:    { name: '여우',     hp: 70,   speed: 2,   dmg: 1, bounty: 1 },
  wolf:   { name: '늑대',     hp: 350,  speed: 1,   dmg: 2, bounty: 2 },
  elite:  { name: '대장 늑대', hp: 1300, speed: 1,   dmg: 3, bounty: 6 },
  boss:   { name: '여우 왕',   hp: 2000, speed: 0.5, dmg: 10, bounty: 0 },
};

export interface Enemy { uid: number; type: EnemyType; lane: number; pos: number; hp: number; maxHp: number }
export interface Spawn { type: EnemyType; lane: number }

export function enemyHp(type: EnemyType, wave: number): number {
  return Math.round(ENEMIES[type].hp * Math.pow(T.HP_GROWTH, wave - 1));
}

export function makeWave(wave: number, rng: Rng): Spawn[][] {
  const turns = 3 + Math.ceil(wave / 2);
  const groups: Spawn[][] = [];
  const pickType = (): EnemyType => {
    const r = rng.next();
    if (wave === 1) return 'weasel';
    if (wave === 2) return r < 0.3 ? 'fox' : 'weasel';
    const wolf = wave >= 6 ? 0.35 : 0.25;
    if (r < wolf) return 'wolf';
    if (r < wolf + 0.25) return 'fox';
    return 'weasel';
  };
  for (let t = 0; t < turns; t++) {
    const n = Math.min(T.SPAWN_MAX, 1 + Math.floor((wave - 1) / T.SPAWN_STEP) + (rng.chance(0.4) ? 1 : 0));
    const lanes = rng.shuffled([0, 1, 2, 3, 4]).slice(0, n);
    groups.push(lanes.map((lane) => ({ type: pickType(), lane })));
  }
  const addSpecial = (turn: number, type: EnemyType, lane?: number) => {
    const g = groups[turn];
    const free = [0, 1, 2, 3, 4].filter((l) => !g.some((s) => s.lane === l));
    const l = lane ?? (free.length ? rng.pick(free) : rng.int(LANES));
    const i = g.findIndex((s) => s.lane === l);
    if (i >= 0) g.splice(i, 1);
    g.push({ type, lane: l });
  };
  if (wave === 4) addSpecial(1, 'elite');
  if (wave === 6) addSpecial(2, 'elite');
  if (wave === WAVES) addSpecial(0, 'boss', 2);
  return groups;
}

// ------------------------------------------------------------------ 한 판

export type Phase = 'shop' | 'roll' | 'resolved' | 'victory' | 'defeat';

export interface HitEvent { uid: number; damage: number; killed: boolean }
export interface ShotEvent {
  die: number;
  face: number;
  /** 'lane' 그 줄 · 'auto' 6 자동 조준 · 'redirect' 먹물 · 'all' 번쩍 · 'miss' 빈 줄 */
  kind: 'lane' | 'auto' | 'redirect' | 'all' | 'miss';
  lanes: number[];
  pierce: boolean;
  hits: HitEvent[];
}
export interface MoveEvent { uid: number; from: number; to: number; reached: boolean; blocked: boolean; damage: number }
export interface Resolution {
  score: Score;
  shots: ShotEvent[];
  /** 요트 전체 폭발 */
  blast: HitEvent[] | null;
  nearYacht: boolean;
  frozen: boolean;
  moves: MoveEvent[];
  villageDamage: number;
  gold: number;
  kills: number;
}
export interface WaveEnd { wave: number; base: number; interest: number; bonus: number; heal: number }

export interface Stats {
  turns: number;
  bestShot: number;
  yachts: number;
  hands: Record<HandId, number>;
  kills: number;
}

export class CoreRun {
  readonly rng: Rng;
  phase: Phase = 'shop';
  wave = 0;
  turn = 0;
  villageHp = T.VILLAGE_HP;
  gold = T.START_GOLD;
  bunnies: (BunnyInst | null)[] = Array(SLOTS).fill(null);
  dice: number[] = [1, 1, 1, 1, 1];
  held: boolean[] = [false, false, false, false, false];
  rollsUsed = 0;
  enemies: Enemy[] = [];
  offers: (string | null)[] = [];
  lastWaveEnd: WaveEnd | null = null;
  stats: Stats = { turns: 0, bestShot: 0, yachts: 0, hands: Object.fromEntries(HAND_ORDER.map((h) => [h, 0])) as Record<HandId, number>, kills: 0 };
  private script: Spawn[][] = [];
  private scriptIdx = 0;
  private nextUid = 1;

  constructor(readonly seed: number) {
    this.rng = new Rng(seed);
    this.refreshOffers();
  }

  // ---------------- 조회
  has(p: Passive): boolean { return this.bunnies.some((b) => b && BUNNY[b.id].passive === p); }
  get maxRolls(): number { return BASE_ROLLS + (this.has('extraRoll') ? 1 : 0); }
  get rollsLeft(): number { return Math.max(0, this.maxRolls - this.rollsUsed); }
  get spawnsLeft(): number { return this.script.length - this.scriptIdx; }
  get totalSpawnTurns(): number { return this.script.length; }
  preview(): HandResult & { atk: number; mult: number } {
    const h = evaluateHand(this.dice);
    return { ...h, atk: HANDS[h.hand].atk, mult: HANDS[h.hand].mult };
  }
  /** 다음 턴에 나올 적 (미리 보기) */
  upcoming(): Spawn[] { return this.script[this.scriptIdx] ?? []; }

  // ---------------- 상점
  refreshOffers(): void {
    const owned = new Set(this.bunnies.filter(Boolean).map((b) => b!.id));
    const w = Math.max(1, this.wave + 1);
    const weights: Record<Tier, number> = w <= 2 ? { 1: 60, 2: 35, 3: 5, 4: 0 }
      : w <= 5 ? { 1: 35, 2: 40, 3: 20, 4: 5 } : { 1: 20, 2: 35, 3: 30, 4: 15 };
    const picks: string[] = [];
    for (let i = 0; i < 3; i++) {
      const pool = BUNNIES.filter((b) => !owned.has(b.id) && !picks.includes(b.id));
      if (!pool.length) break;
      const total = pool.reduce((s, b) => s + weights[b.tier], 0);
      let r = this.rng.next() * total;
      let chosen = pool[pool.length - 1];
      for (const b of pool) { r -= weights[b.tier]; if (r < 0) { chosen = b; break; } }
      if (weights[chosen.tier] === 0) chosen = pool.find((b) => weights[b.tier] > 0) ?? chosen;
      picks.push(chosen.id);
    }
    this.offers = picks;
  }
  rerollShop(): boolean {
    if (this.phase !== 'shop' || this.gold < T.SHOP_REROLL_COST) return false;
    this.gold -= T.SHOP_REROLL_COST;
    this.refreshOffers();
    return true;
  }
  buy(i: number): boolean {
    const id = this.offers[i];
    if (this.phase !== 'shop' || !id) return false;
    const price = PRICE[BUNNY[id].tier];
    const slot = this.bunnies.indexOf(null);
    if (slot < 0 || this.gold < price) return false;
    this.gold -= price;
    this.bunnies[slot] = { id, stacks: 0 };
    this.offers[i] = null;
    return true;
  }
  /** 마을 수리: 상점에서 골드로 체력 회복 */
  repair(): boolean {
    if (this.phase !== 'shop' || this.gold < T.REPAIR_COST || this.villageHp >= T.VILLAGE_HP) return false;
    this.gold -= T.REPAIR_COST;
    this.villageHp = Math.min(T.VILLAGE_HP, this.villageHp + T.REPAIR_HP);
    return true;
  }
  sellPrice(slot: number): number {
    const b = this.bunnies[slot];
    return b ? Math.max(1, Math.floor(PRICE[BUNNY[b.id].tier] / 2)) : 0;
  }
  sell(slot: number): boolean {
    if (this.phase !== 'shop' || !this.bunnies[slot]) return false;
    this.gold += this.sellPrice(slot);
    this.bunnies[slot] = null;
    return true;
  }
  /** 발동 순서가 중요하니 자리를 바꿀 수 있다. */
  swap(a: number, b: number): boolean {
    if (this.phase !== 'shop' && this.phase !== 'roll') return false;
    if (a === b || a < 0 || b < 0 || a >= SLOTS || b >= SLOTS) return false;
    [this.bunnies[a], this.bunnies[b]] = [this.bunnies[b], this.bunnies[a]];
    return true;
  }

  // ---------------- 웨이브·턴
  startWave(): void {
    if (this.phase !== 'shop') return;
    this.wave += 1;
    this.turn = 0;
    this.script = makeWave(this.wave, this.rng);
    this.scriptIdx = 0;
    this.enemies = [];
    this.beginTurn();
  }

  private beginTurn(): void {
    this.turn += 1;
    this.stats.turns += 1;
    const group = this.script[this.scriptIdx];
    if (group) {
      this.scriptIdx += 1;
      for (const s of group) {
        const hp = s.type === 'boss' ? ENEMIES.boss.hp * T.BOSS_HP_MULT : enemyHp(s.type, this.wave);
        this.enemies.push({ uid: this.nextUid++, type: s.type, lane: s.lane, pos: T.FIELD, hp: Math.round(hp), maxHp: Math.round(hp) });
      }
    }
    this.held = [false, false, false, false, false];
    this.rollsUsed = 0;
    this.phase = 'roll';
    this.roll();
  }

  toggleHold(i: number): void {
    if (this.phase !== 'roll' || this.rollsUsed === 0) return;
    this.held[i] = !this.held[i];
  }

  roll(): boolean {
    if (this.phase !== 'roll' || this.rollsLeft <= 0) return false;
    for (let i = 0; i < 5; i++) if (!this.held[i]) this.dice[i] = this.rng.die();
    this.rollsUsed += 1;
    return true;
  }

  private frontmost(lane: number): Enemy | null {
    let best: Enemy | null = null;
    for (const e of this.enemies) if (e.hp > 0 && e.lane === lane && (!best || e.pos < best.pos || (e.pos === best.pos && e.uid < best.uid))) best = e;
    return best;
  }
  private closest(): Enemy | null {
    let best: Enemy | null = null;
    for (const e of this.enemies) if (e.hp > 0 && (!best || e.pos < best.pos || (e.pos === best.pos && e.lane < best.lane))) best = e;
    return best;
  }

  fire(): Resolution | null {
    if (this.phase !== 'roll') return null;
    const score = scoreHand(this.dice, this.bunnies, this.rollsUsed, this.maxRolls);
    this.stats.hands[score.hand] += 1;
    this.stats.bestShot = Math.max(this.stats.bestShot, score.damage);
    if (score.hand === 'yacht') this.stats.yachts += 1;
    let gold = 0;
    let kills = 0;
    const hit = (e: Enemy, dmg: number): HitEvent => {
      const was = e.hp;
      e.hp = Math.max(0, e.hp - dmg);
      const killed = was > 0 && e.hp === 0;
      if (killed) { kills += 1; gold += ENEMIES[e.type].bounty; }
      return { uid: e.uid, damage: dmg, killed };
    };
    const pierceAll = this.has('pierceAll');
    const shots: ShotEvent[] = this.dice.map((face, die) => {
      const pierce = pierceAll || (score.kindFace !== null && face === score.kindFace);
      let lanes: number[] = [];
      let kind: ShotEvent['kind'] = 'lane';
      if (face === 6) {
        if (this.has('sixAll')) { kind = 'all'; lanes = [0, 1, 2, 3, 4]; }
        else { const c = this.closest(); kind = c ? 'auto' : 'miss'; lanes = c ? [c.lane] : []; }
      } else {
        lanes = [face - 1];
        if (!this.frontmost(face - 1)) {
          const c = this.has('redirect') ? this.closest() : null;
          if (c) { kind = 'redirect'; lanes = [c.lane]; } else kind = 'miss';
        }
      }
      const hits: HitEvent[] = [];
      if (kind !== 'miss') {
        for (const lane of lanes) {
          if (pierce) for (const e of this.enemies) { if (e.hp > 0 && e.lane === lane) hits.push(hit(e, score.damage)); }
          else { const t = this.frontmost(lane); if (t) hits.push(hit(t, score.damage)); }
        }
      }
      return { die, face, kind, lanes, pierce, hits };
    });
    let blast: HitEvent[] | null = null;
    if (score.hand === 'yacht') {
      blast = [];
      for (const e of this.enemies) if (e.hp > 0) blast.push(hit(e, score.damage));
    }
    // 달빛: 처치 수만큼 쌓임
    for (const b of this.bunnies) if (b && b.id === 'dalbit') b.stacks += kills;
    this.enemies = this.enemies.filter((e) => e.hp > 0);

    // 적 전진
    const frozen = this.has('freeze') && (score.hand === 'twoPair' || score.hand === 'fullHouse');
    const moves: MoveEvent[] = [];
    let villageDamage = 0;
    if (!frozen) {
      let shield = this.has('shield');
      const order = [...this.enemies].sort((a, b) => a.pos - b.pos || a.lane - b.lane);
      for (const e of order) {
        const from = e.pos;
        e.pos = Math.round((e.pos - ENEMIES[e.type].speed) * 2) / 2;
        const reached = e.pos <= 0;
        let damage = 0;
        let blocked = false;
        if (reached) {
          if (shield) { shield = false; blocked = true; } else damage = ENEMIES[e.type].dmg;
          villageDamage += damage;
        }
        moves.push({ uid: e.uid, from, to: Math.max(0, e.pos), reached, blocked, damage });
      }
      this.enemies = this.enemies.filter((e) => e.pos > 0);
    }
    this.villageHp = Math.max(0, this.villageHp - villageDamage);
    this.gold += gold;
    this.stats.kills += kills;
    this.phase = this.villageHp <= 0 ? 'defeat' : 'resolved';
    return { score, shots, blast, nearYacht: score.hand === 'four', frozen, moves, villageDamage, gold, kills };
  }

  /** 연출이 끝난 뒤 호출: 웨이브가 끝났으면 보상·상점, 아니면 다음 턴(적 등장 + 첫 굴림). */
  advance(): WaveEnd | null {
    if (this.phase !== 'resolved') return null;
    if (this.spawnsLeft === 0 && this.enemies.length === 0) {
      const interest = Math.min(T.INTEREST_MAX, Math.floor(this.gold / 5));
      const bonus = this.has('waveGold') ? 3 : 0;
      const before = this.villageHp;
      if (this.has('waveHeal')) this.villageHp = Math.min(T.VILLAGE_HP, this.villageHp + 2);
      this.gold += T.WAVE_GOLD + interest + bonus;
      const end: WaveEnd = { wave: this.wave, base: T.WAVE_GOLD, interest, bonus, heal: this.villageHp - before };
      this.lastWaveEnd = end;
      if (this.wave >= WAVES) this.phase = 'victory';
      else { this.phase = 'shop'; this.refreshOffers(); }
      return end;
    }
    this.beginTurn();
    return null;
  }
}
