import type { ItemDef } from '../types';
import { ITEM_PRICE } from '../constants';

// v0.6 items. Stat units: *Pct fields are percentage points (20 = +20%); crit and slowOnHit are fractions (0.15 = 15%).
// `price` is the default by tier (constants.ITEM_PRICE); the run uses its tuning + the market discount.
// `icon`: a key of src/art/gameicons.ts GAME_ICONS when one fits, otherwise the item id (drawn by the UI/art side).
const P = (tier: 1 | 2 | 3) => ITEM_PRICE[tier - 1];

export const ITEMS: ItemDef[] = [
  { id: 'carrotSword', name: '당근 검', tier: 1, price: P(1), stats: { atkPct: 20 }, icon: 'carrotSword',
    desc: '공격력 +20%' },
  { id: 'acornHelm', name: '도토리 투구', tier: 1, price: P(1), stats: { hpPct: 25 }, icon: 'acorn',
    desc: '체력 +25%' },
  { id: 'featherBoots', name: '깃털 장화', tier: 1, price: P(1), stats: { aspdPct: 20 }, icon: 'featherBoots',
    desc: '공격 속도 +20%' },
  { id: 'honeyPotion', name: '꿀 물약', tier: 2, price: P(2), stats: { manaPct: 35 }, icon: 'honeyPotion',
    desc: '마나 획득 +35%' },
  { id: 'cloverCharm', name: '네잎 부적', tier: 2, price: P(2), stats: { crit: 0.15 }, icon: 'clover',
    desc: '치명타 확률 +15% (마법 공격도 치명타 가능)' },
  { id: 'stickyJam', name: '끈적 잼', tier: 2, price: P(2), stats: { slowOnHit: 0.25 }, icon: 'stickyJam',
    desc: '기본 공격이 대상을 1초간 25% 둔화' },
  { id: 'thornVest', name: '가시 조끼', tier: 3, price: P(3), stats: { hpPct: 15, reflectPct: 35 }, icon: 'thornVest',
    desc: '체력 +15%, 받은 근접 피해의 35% 반사' },
  { id: 'goldenCarrot', name: '황금 당근', tier: 3, price: P(3), stats: { block: 1, hpPct: 20 }, icon: 'carrot',
    desc: '막는 적 수 +1, 체력 +20%' },
];
export const ITEM_BY_ID: Record<string, ItemDef> = Object.fromEntries(ITEMS.map(i => [i.id, i]));
