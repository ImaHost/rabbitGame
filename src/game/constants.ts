import type { Difficulty, Rarity } from './types';

// ---- economy (SPEC §Economy) ----
export const UNIT_PRICE: Record<Rarity, number> = { common: 3, rare: 5, magic: 8, unique: 12, legendary: 18 };
export const SELL_REFUND = 0.8;                 // of invested gold, rounded up
export const SHOP_SLOTS = 3;
export const SHOP_REROLL_COST = 2;
export const SHOP_LEVELUP_COST = [4, 8, 12, 16, 20]; // cost to go from lv1->2, 2->3, ... 5->6
export const SHOP_MAX_LEVEL = 6;
// ---- SYS-002 강화 도박 (index = 현재 별 - 1: 1★→2★, 2★→3★) ----
// 비용 = 가격 × 배수, 실패하면 별 하나 하락(1★은 유지). 상점 운 없이 남는 골드를 별로 바꾸는 길이라
// 같은 토끼를 사 모으는 것보다 비싸게 둔다(1★→2★ 기대 비용 = 가격 10배). 가격×1·50%에선 어려움/전부 61%→93%,
// 비용을 더 올려도 72–75%에서 멈춰서 여기서 정함(시뮬 2026-12-08).
export const ENHANCE_COST_MULT = [4, 8];
export const ENHANCE_CHANCE = [0.4, 0.3];
// ---- SYS-004 전투 중 마을 스킬: 전투마다 스킬별 사용 횟수 ----
export const VILLAGE_SKILL_USES = 1;
export const VILLAGE_BOMB_PCT = 0.2;        // 당근 폭탄: 고른 레인의 적 최대 체력의 20%
export const VILLAGE_BOMB_BOSS_PCT = 0.08;  // 보스는 8%
export const VILLAGE_CHEER_ASPD = 0.3;      // 응원: 보드 토끼 공격 속도 +30%
export const VILLAGE_CHEER_SEC = 6;
// SYS-005 전투 주사위: 굴린 주사위 하나를 골드 대신 이번 웨이브 공격력으로 바꿈(눈 1개당 %)
export const DICE_BATTLE_ATK_PER_PIP = 0.04;
// SYS-006 출발 준비: 런 시작 때 해금된 것 중 하나를 고름
export const START_PERK_GOLD = 10;
export const START_PERK_HP = 5; // 봇 기준 체력이 골드·유물·레어보다 셈 (10이면 hard/full 71%)
/** % odds per shop level (index 0 = lv1). Order: common, rare, magic, unique, legendary */
export const SHOP_ODDS: number[][] = [
  [100, 0, 0, 0, 0],
  [75, 25, 0, 0, 0],
  [55, 30, 15, 0, 0],
  [40, 30, 22, 8, 0],
  [25, 30, 28, 14, 3],
  [15, 25, 30, 22, 8],
];
export const PITY_REROLLS = 15;                 // at shop lv4+, guarantee unique+ after 15 rerolls without one
export const START_GOLD = 0;                    // dice give the first gold
export const INTEREST_PER = 10, INTEREST_MAX = 5;
export const ELITE_GOLD = 3, BOSS_GOLD = 10;
/** v0.9 hybrid: every KILL_GOLD_EVERY-th kill of the run drops KILL_GOLD gold right away (0 = off). */
export const KILL_GOLD_EVERY = 4, KILL_GOLD = 1;
export const DICE_COUNT = 3;
export const DIE_REROLL_COSTS = [2, 4, 6, 8, 10]; // paid rerolls after free ones
export const FREE_DIE_REROLLS = 1;
export const COMBO_GOLD = { pair: 2, straight: 4 } as const; // triple = face × 2
export const STRAIGHT_FREE_SHOP_REROLL = 1;

// ---- board ----
export const DEPLOY_CAP = 6;
export const BENCH_SLOTS = 6;                  // v0.7.1: 4 → 6 (player feedback: too tight to hold pairs for merges)
export const BASE_HP = 20;

// ---- units ----
export const STAR_STAT_MULT = [1, 1.8, 3.2];    // index star-1
export const MANA_PER_ATTACK = 10, MANA_PER_HIT = 5;
export const BASE_CRIT = 0.1, CRIT_MULT = 1.8;   // physical basic attacks can crit

// ---- enemies ----
export const HP_GROWTH = 1.12;
export const ATK_GROWTH = 1.06;                 // enemy damage vs units grows per wave too (walls must hold)
export const ELITE_ATK_MULT = 2;
// v0.9 → SYS-001~005(히든 조합·강화·출신 시너지·마을 스킬·전투 주사위)로 쉬워진 만큼 올림 (2026-12-08). easy: ~60–65% first-run clear
export const DIFFICULTY_MULT: Record<Difficulty, number> = { easy: 1.26, normal: 1.45, hard: 2.26 };
export const ELITE_HP_MULT = 5, ELITE_BASE_DAMAGE = 3, ELITE_SCALE = 1.4;

// ---- shards (meta currency) ----
export const SHARD_NORMAL_WAVE_CHANCE = 0.2;
export const SHARD_ELITE = 3, SHARD_BOSS = 8, SHARD_CLEAR = 10, SHARD_CLEAR_BONUS = 10, SHARD_CLEAR_BONUS_CHANCE = 0.5;
export const SHARD_DIFFICULTY_MULT: Record<Difficulty, number> = { easy: 1, normal: 1.5, hard: 2 };

// ---- items (v0.6) ----
export const ITEMS_PER_UNIT = 3;
export const BAG_SLOTS = 4;
/** gold price per item tier (index tier-1); the market's itemDiscount is subtracted (min 1) */
export const ITEM_PRICE = [3, 4, 6];
/** highest item tier offered per shop level (index level-1); offers are uniform over items of tier <= this */
export const ITEM_TIER_BY_SHOP_LEVEL = [1, 1, 2, 2, 3, 3];
/** stickyJam / slowOnHit duration in seconds */
export const SLOW_ON_HIT_SECONDS = 1;

// ---- sim ----
export const TICK = 0.05;                        // fixed step, seconds
export const STARTER_UNIT = true;            // free random common 1★ on the board at run start
