import { describe, expect, it } from 'vitest';
import { comboGold, detectCombo } from '../src/game/dice';
import { effectiveOdds } from '../src/game/shop';
import { SHOP_ODDS } from '../src/game/constants';
import type { GameEvent, Rarity } from '../src/game/types';
import { MSG } from '../src/game/run';
import { bench, board, metaWith, mkRun } from './helpers';

const base = new Set<Rarity>(['common', 'rare', 'magic']);
const withUnique = new Set<Rarity>(['common', 'rare', 'magic', 'unique']);
const all = new Set<Rarity>(['common', 'rare', 'magic', 'unique', 'legendary']);
const arr = (o: Record<Rarity, number>) => [o.common, o.rare, o.magic, o.unique, o.legendary];
const G = { pairGold: 2, straightGold: 4, comboBonusPct: 0, gamblerCoin: false };

describe('dice combos', () => {
  it('detects triple / straight / pair / none with priority', () => {
    expect(detectCombo([3, 3, 3])).toEqual({ combo: 'triple', tripleFace: 3 });
    expect(detectCombo([1, 2, 3]).combo).toBe('straight');
    expect(detectCombo([6, 4, 5]).combo).toBe('straight');
    expect(detectCombo([2, 2, 5]).combo).toBe('pair');
    expect(detectCombo([1, 3, 5]).combo).toBe('none');
    expect(detectCombo([1, 2, 4]).combo).toBe('none');
  });
  it('works with 4+ dice', () => {
    expect(detectCombo([6, 6, 1, 6, 2])).toEqual({ combo: 'triple', tripleFace: 6 });
    expect(detectCombo([5, 5, 5, 6, 6, 6])).toEqual({ combo: 'triple', tripleFace: 6 }); // highest triple face
    expect(detectCombo([2, 2, 2, 3, 4]).combo).toBe('triple');                         // triple beats straight
    expect(detectCombo([1, 2, 2, 3]).combo).toBe('straight');                          // straight beats pair
    expect(detectCombo([1, 1, 4, 6]).combo).toBe('pair');
    expect(detectCombo([1, 3, 5, 6]).combo).toBe('none');
    expect(detectCombo([4, 4, 4, 4]).combo).toBe('triple');
  });
  it('combo gold with gamblerCoin and comboBonusPct', () => {
    const t5 = detectCombo([5, 5, 5]);
    expect(comboGold(t5, G)).toBe(10);
    expect(comboGold(t5, { ...G, gamblerCoin: true })).toBe(20);
    expect(comboGold(t5, { ...G, comboBonusPct: 50 })).toBe(15);
    expect(comboGold(t5, { ...G, comboBonusPct: 50, gamblerCoin: true })).toBe(30);
    const p = detectCombo([2, 2, 1]);
    expect(comboGold(p, G)).toBe(2);
    expect(comboGold(p, { ...G, gamblerCoin: true })).toBe(0);
    expect(comboGold(p, { ...G, comboBonusPct: 50 })).toBe(3);
    const s = detectCombo([1, 2, 3]);
    expect(comboGold(s, G)).toBe(4);
    expect(comboGold(s, { ...G, comboBonusPct: 50 })).toBe(6);
    expect(comboGold(s, { ...G, gamblerCoin: true })).toBe(4);
    expect(comboGold(detectCombo([1, 3, 5]), { ...G, comboBonusPct: 50 })).toBe(0);
    expect(comboGold(detectCombo([1, 1, 3]), { ...G, comboBonusPct: 25 })).toBe(2); // floor(2.5)
  });
  it('in-run: gold = sum of all dice + combo bonus (meta comboBonus, relic gamblerCoin)', () => {
    const r = mkRun({ meta: metaWith('unseal', 'freeDiceReroll', 'comboBonus') });
    const g0 = r.s.gold - r.s.dice.baseGold - r.s.dice.comboGold;
    r.debugSetDice([4, 4, 4]);
    expect(r.s.dice.baseGold).toBe(12);
    expect(r.s.dice.comboGold).toBe(12); // 8 × 1.5
    expect(r.s.gold).toBe(g0 + 24);
    r.s.relics.push('gamblerCoin');
    r.debugSetDice([4, 4, 1]);
    expect(r.s.dice.combo).toBe('pair');
    expect(r.s.dice.comboGold).toBe(0);
    r.debugSetDice([4, 4, 4]);
    expect(r.s.dice.comboGold).toBe(24); // 8 × 2 × 1.5
  });
  it('meta extraDice adds a die; leadDie keeps die 0 >= 4', () => {
    const r = mkRun({ meta: metaWith('unseal', 'freeDiceReroll', 'comboBonus', 'fourthDie') });
    expect(r.s.dice.values.length).toBe(4);
    expect(r.s.dice.freeRerollsLeft).toBe(2);
    for (let seed = 1; seed <= 30; seed++) {
      const r2 = mkRun({ seed, roll: false });
      r2.s.relics.push('leadDie');
      r2.rollDice();
      expect(r2.s.dice.values[0]).toBeGreaterThanOrEqual(4);
    }
  });
});

describe('dice roll (player action) and rerolls', () => {
  it('prep starts with unrolled dice and no dice gold; rollDice credits gold once', () => {
    const r = mkRun({ roll: false });
    expect(r.s.dice.rolled).toBe(false);
    expect(r.s.dice.values).toEqual([0, 0, 0]);
    const g = r.s.gold;
    expect(r.rollDice().ok).toBe(true);
    expect(r.s.dice.rolled).toBe(true);
    expect(r.s.dice.values.every(v => v >= 1 && v <= 6)).toBe(true);
    expect(r.s.gold).toBe(g + r.s.dice.baseGold + r.s.dice.comboGold);
    expect(r.rollDice()).toEqual({ ok: false, reason: MSG.alreadyRolled });
    const ev = r.drainEvents().find(e => e.t === 'diceRolled');
    expect(ev).toBeTruthy();
  });
  it('rolling the dice does not touch the shop (separate actions)', () => {
    const r = mkRun({ roll: false });
    const before = r.s.shop.slots.map(o => o && o.defId);
    r.rollDice();
    if (r.s.dice.combo !== 'triple') expect(r.s.shop.slots.map(o => o && o.defId)).toEqual(before);
  });
  it('reroll needs a roll first, is free-only, and never lowers income', () => {
    const r = mkRun({ meta: metaWith('unseal', 'freeDiceReroll'), roll: false }); // 2 free rerolls
    expect(r.rerollDie(0)).toEqual({ ok: false, reason: MSG.notRolled });
    r.rollDice();
    for (let i = 0; i < 2; i++) {
      const g = r.s.gold, inc = r.s.dice.baseGold + r.s.dice.comboGold;
      expect(r.rerollDie(i).ok).toBe(true);
      const inc2 = r.s.dice.baseGold + r.s.dice.comboGold;
      expect(inc2).toBeGreaterThanOrEqual(inc);
      expect(r.s.gold).toBe(g + inc2 - inc);
      const ev = r.drainEvents().find(e => e.t === 'dieRerolled') as Extract<GameEvent, { t: 'dieRerolled' }>;
      expect(ev.goldDelta).toBe(inc2 - inc);
    }
    expect(r.s.dice.freeRerollsLeft).toBe(0);
    expect(r.rerollDie(0)).toEqual({ ok: false, reason: MSG.noDieRerolls });
  });
  it('shop actions do not lock the dice; battle does', () => {
    const r = mkRun();
    r.s.gold = 100;
    expect(r.buy(0).ok).toBe(true);
    expect(r.rerollShop().ok).toBe(true);
    expect(r.levelUpShop().ok).toBe(true);
    expect(r.s.dice.locked).toBe(false);
    expect(r.rerollDie(0).ok).toBe(true);
    r.debugAddUnit('rina', 1, board(2, 5));
    expect(r.startBattle().ok).toBe(true);
    expect(r.s.dice.locked).toBe(true);
  });
  it('startBattle auto-rolls unrolled dice so the income is never lost', () => {
    const r = mkRun({ roll: false });
    const g = r.s.gold;
    expect(r.startBattle().ok).toBe(true);
    expect(r.s.dice.rolled).toBe(true);
    expect(r.s.gold).toBe(g + r.s.dice.baseGold + r.s.dice.comboGold);
  });
  it('triple gives a guaranteed offer of the highest available rarity, kept for the prep', () => {
    const r = mkRun();
    r.s.shop.level = 3; r.updateOdds();
    r.debugSetDice([2, 2, 2]);
    const g = r.s.shop.slots.find(o => o?.guaranteed);
    expect(g).toBeTruthy();
    expect(['mio', 'akane']).toContain(g!.defId); // magic = highest non-zero at lv3 (base unlocks)
  });
  it('straight gives +1 free shop reroll', () => {
    const r = mkRun();
    r.debugSetDice([1, 2, 3]);
    expect(r.s.shop.freeRerollsLeft).toBe(1);
    expect(r.s.shop.rerollCost).toBe(0);
    const g = r.s.gold;
    expect(r.rerollShop().ok).toBe(true);
    expect(r.s.gold).toBe(g);
    expect(r.s.shop.rerollCost).toBe(2);
  });
  it('a real run starts with one free common unit on the board', () => {
    const r = mkRun({ tuning: { STARTER_UNIT: true } });
    expect(r.s.units.length).toBe(1);
    expect(r.s.units[0].pos).toEqual(board(2, 4));
    expect(['rina', 'momo']).toContain(r.s.units[0].defId);
    expect(r.s.units[0].sellValue).toBe(0);
  });
});

describe('shop odds', () => {
  it('locked rarities move to the highest unlocked rarity', () => {
    expect(arr(effectiveOdds(SHOP_ODDS, 1, base, 0))).toEqual([100, 0, 0, 0, 0]);
    expect(arr(effectiveOdds(SHOP_ODDS, 4, base, 0))).toEqual([40, 30, 30, 0, 0]);
    expect(arr(effectiveOdds(SHOP_ODDS, 6, base, 0))).toEqual([15, 25, 60, 0, 0]);
    expect(arr(effectiveOdds(SHOP_ODDS, 6, withUnique, 0))).toEqual([15, 25, 30, 30, 0]);
    expect(arr(effectiveOdds(SHOP_ODDS, 6, all, 0))).toEqual([15, 25, 30, 22, 8]);
  });
  it('legendary bonus applies at lv>=5 only with legendary unlocked, taken from common', () => {
    expect(arr(effectiveOdds(SHOP_ODDS, 4, all, 5))).toEqual([40, 30, 22, 8, 0]);
    expect(arr(effectiveOdds(SHOP_ODDS, 5, all, 5))).toEqual([20, 30, 28, 14, 8]);
    expect(arr(effectiveOdds(SHOP_ODDS, 6, all, 2))).toEqual([13, 25, 30, 22, 10]);
    expect(arr(effectiveOdds(SHOP_ODDS, 6, withUnique, 5))).toEqual([15, 25, 30, 30, 0]);
    expect(arr(effectiveOdds(SHOP_ODDS, 6, all, 40))).toEqual([0, 25, 30, 22, 23]); // common never < 0
    for (let lv = 1; lv <= 6; lv++) {
      const o = effectiveOdds(SHOP_ODDS, lv, all, 5);
      expect(arr(o).reduce((a, b) => a + b, 0)).toBe(100);
    }
  });
  it('in-run odds include meta legendaryOdds and relic starRibbon', () => {
    const r = mkRun({ meta: metaWith('unseal', 'unlockUnique', 'unlockLegendary', 'legendaryOdds') });
    r.s.shop.level = 5; r.updateOdds();
    expect(r.s.shop.odds.legendary).toBe(5);
    r.s.relics.push('starRibbon'); r.updateOdds();
    expect(r.s.shop.odds.legendary).toBe(8);
    expect(r.s.shop.odds.common).toBe(20);
  });
  it('level up costs 4,8,12,16,20 then null', () => {
    const r = mkRun();
    r.s.gold = 1000;
    const costs: (number | null)[] = [];
    for (let i = 0; i < 6; i++) { costs.push(r.s.shop.levelUpCost); r.levelUpShop(); }
    expect(costs).toEqual([4, 8, 12, 16, 20, null]);
    expect(r.s.shop.level).toBe(6);
    expect(r.levelUpShop()).toEqual({ ok: false, reason: MSG.maxLevel });
  });
  it('shop reroll keeps locked slots; prep refresh unlocks survivors and refills', () => {
    const r = mkRun();
    r.s.gold = 100;
    const keep = r.s.shop.slots[1]!;
    r.toggleLock(1);
    for (let i = 0; i < 5; i++) { r.rerollShop(); expect(r.s.shop.slots[1]).toBe(keep); }
    r.buy(0);
    expect(r.s.shop.slots[0]).toBeNull();
    // finish the wave quickly
    r.debugStartBattle([]);
    r.debugStep();
    expect(r.s.phase).toBe('prep');
    expect(r.s.shop.slots[1]).toBe(keep);
    expect(keep.locked).toBe(false);
    expect(r.s.shop.slots[0]).not.toBeNull();
  });
});

describe('pity', () => {
  // lv4 row has 0 unique so only pity can produce one
  const tuning = { SHOP_ODDS: [[100, 0, 0, 0, 0], [75, 25, 0, 0, 0], [55, 30, 15, 0, 0], [40, 30, 30, 0, 0], [25, 30, 28, 14, 3], [15, 25, 30, 22, 8]] };
  const isUnique = (id: string | undefined) => id === 'sera' || id === 'noa';
  it('15 manual rerolls without unique+ at lv>=4 guarantee one on the next roll, then reset', () => {
    const r = mkRun({ meta: metaWith('unseal', 'unlockUnique'), tuning });
    r.s.gold = 1000;
    for (let i = 0; i < 3; i++) r.levelUpShop();
    expect(r.s.shop.level).toBe(4);
    for (let i = 0; i < 15; i++) {
      r.rerollShop();
      expect(r.s.shop.slots.some(o => isUnique(o?.defId))).toBe(false);
    }
    expect(r.pity).toBe(15);
    r.rerollShop();
    expect(r.s.shop.slots.filter(o => isUnique(o?.defId)).length).toBe(1);
    expect(r.pity).toBe(0);
    r.rerollShop();
    expect(r.pity).toBe(1);
  });
  it('does not count below lv4 or without unique unlocked', () => {
    const r = mkRun({ meta: metaWith('unseal', 'unlockUnique') });
    r.s.gold = 1000;
    for (let i = 0; i < 10; i++) r.rerollShop();
    expect(r.pity).toBe(0);
    const r2 = mkRun({ tuning });
    r2.s.gold = 1000;
    for (let i = 0; i < 3; i++) r2.levelUpShop();
    for (let i = 0; i < 20; i++) r2.rerollShop();
    expect(r2.pity).toBe(0);
  });
});

describe('buy / sell', () => {
  it('buy puts the unit on the first free bench slot and spends gold', () => {
    const r = mkRun();
    r.s.gold = 10;
    r.debugAddUnit('momo', 1, bench(0));
    r.s.shop.slots[0] = { defId: 'haru', price: 5, locked: false };
    expect(r.buy(0).ok).toBe(true);
    const u = r.s.units.find(x => x.defId === 'haru')!;
    expect(u.pos).toEqual(bench(1));
    expect(r.s.gold).toBe(5);
    expect(r.s.shop.slots[0]).toBeNull();
    expect(r.buy(0)).toEqual({ ok: false, reason: MSG.emptySlot });
    r.s.shop.slots[1] = { defId: 'mio', price: 8, locked: false };
    expect(r.buy(1)).toEqual({ ok: false, reason: MSG.noGold });
  });
  it('full bench: refused unless the purchase completes a merge', () => {
    const r = mkRun();
    r.s.gold = 100;
    const a = r.debugAddUnit('rina', 1, bench(0));
    const b = r.debugAddUnit('rina', 1, bench(1));
    r.debugAddUnit('momo', 1, bench(2));
    r.debugAddUnit('haru', 1, bench(3));
    r.debugAddUnit('noa', 1, bench(4));
    r.debugAddUnit('akane', 1, bench(5));
    r.s.shop.slots[0] = { defId: 'sora', price: 5, locked: false };
    expect(r.buy(0)).toEqual({ ok: false, reason: '대기석이 가득 찼습니다' });
    r.s.shop.slots[1] = { defId: 'rina', price: 3, locked: false };
    r.drainEvents();
    expect(r.buy(1).ok).toBe(true);
    const rinas = r.s.units.filter(u => u.defId === 'rina');
    expect(rinas.length).toBe(1);
    expect(rinas[0].uid).toBe(a.uid);
    expect(rinas[0].star).toBe(2);
    expect(rinas[0].pos).toEqual(bench(0));
    const ev = r.drainEvents();
    const bought = ev.find(e => e.t === 'bought')!;
    const merged = ev.find(e => e.t === 'merged');
    expect(merged).toBeDefined();
    if (merged?.t === 'merged' && bought.t === 'bought') {
      expect(merged.consumed.sort()).toEqual([b.uid, bought.uid].sort());
    }
    expect(r.s.units.length).toBe(5);
  });
  it('sell refund = ceil(0.8 × invested)', () => {
    const r = mkRun();
    const cases: [string, 1 | 2 | 3, number][] = [
      ['rina', 1, 3], ['haru', 1, 4], ['mio', 1, 7], ['sera', 1, 10], ['astra', 1, 15], ['rina', 2, 8], ['rina', 3, 22],
    ];
    cases.forEach(([id, star, refund], i) => {
      const u = r.debugAddUnit(id, star, board(i % 5, Math.floor(i / 5)));
      expect(u.sellValue).toBe(refund);
      const g = r.s.gold;
      r.drainEvents();
      expect(r.sell(u.uid).ok).toBe(true);
      expect(r.s.gold).toBe(g + refund);
      expect(r.drainEvents()).toEqual([{ t: 'sold', uid: u.uid, gold: refund }]);
    });
    expect(r.sell(99999)).toEqual({ ok: false, reason: MSG.noUnit });
  });
});

describe('merge', () => {
  it('3 → 2★: survivor is the board unit even with a higher uid', () => {
    const r = mkRun();
    r.s.gold = 100;
    r.debugAddUnit('momo', 1, bench(0));
    const onBoard = r.debugAddUnit('momo', 1, board(1, 5));
    r.s.shop.slots[0] = { defId: 'momo', price: 3, locked: false };
    r.buy(0);
    const momos = r.s.units.filter(u => u.defId === 'momo');
    expect(momos.length).toBe(1);
    expect(momos[0].uid).toBe(onBoard.uid);
    expect(momos[0].star).toBe(2);
    expect(momos[0].pos).toEqual(board(1, 5));
    expect(momos[0].maxHp).toBe(180);
    expect(momos[0].hp).toBe(180);
    expect(momos[0].atk).toBe(Math.round(12 * 1.8));
    expect(momos[0].mana).toBe(0);
    expect(momos[0].sellValue).toBe(Math.ceil(9 * 0.8));
  });
  it('no board copy: survivor is the lowest-uid bench unit', () => {
    const r = mkRun();
    r.s.gold = 100;
    const first = r.debugAddUnit('momo', 1, bench(2));
    r.debugAddUnit('momo', 1, bench(0));
    r.s.shop.slots[0] = { defId: 'momo', price: 3, locked: false };
    r.buy(0);
    const m = r.s.units.filter(u => u.defId === 'momo');
    expect(m.map(u => u.uid)).toEqual([first.uid]);
    expect(m[0].pos).toEqual(bench(2));
  });
  it('chain: 9 copies → one 3★ (chain merge on the 9th buy)', () => {
    const r = mkRun();
    r.s.gold = 1000;
    r.drainEvents();
    for (let i = 0; i < 9; i++) {
      r.s.shop.slots[0] = { defId: 'rina', price: 3, locked: false };
      expect(r.buy(0).ok).toBe(true);
    }
    const rinas = r.s.units.filter(u => u.defId === 'rina');
    expect(rinas.length).toBe(1);
    expect(rinas[0].star).toBe(3);
    expect(rinas[0].maxHp).toBe(Math.round(260 * 3.2));
    expect(rinas[0].sellValue).toBe(22);
    const merges = r.drainEvents().filter(e => e.t === 'merged');
    expect(merges.map(e => e.t === 'merged' && e.star)).toEqual([2, 2, 2, 3]);
  });
  it('chain with board survivor: 2★ on board absorbs the others', () => {
    const r = mkRun();
    r.s.gold = 100;
    r.debugAddUnit('rina', 2, bench(0));
    const b2 = r.debugAddUnit('rina', 2, board(2, 2));
    r.debugAddUnit('rina', 1, bench(1));
    r.debugAddUnit('rina', 1, bench(2));
    r.s.shop.slots[0] = { defId: 'rina', price: 3, locked: false };
    r.buy(0);
    const rinas = r.s.units.filter(u => u.defId === 'rina');
    expect(rinas.length).toBe(1);
    expect(rinas[0].uid).toBe(b2.uid);
    expect(rinas[0].star).toBe(3);
    expect(rinas[0].pos).toEqual(board(2, 2));
  });
  it('3★ copies do not merge further', () => {
    const r = mkRun();
    for (let i = 0; i < 3; i++) r.debugAddUnit('rina', 3, board(i, 2));
    r.resolveMerges();
    expect(r.s.units.length).toBe(3);
  });
});

describe('board / deployCap', () => {
  it('bench→empty board fails at cap; swaps are fine; board→bench frees a slot', () => {
    const r = mkRun();
    const onBoard = [0, 1, 2, 3, 4, 0].map((lane, i) => r.debugAddUnit('momo', 1, board(lane, i < 5 ? 5 : 6)));
    const b = r.debugAddUnit('rina', 1, bench(0));
    expect(r.s.deployCap).toBe(6);
    expect(r.move(b.uid, board(2, 2))).toEqual({ ok: false, reason: MSG.deployCap });
    // swap bench <-> board
    expect(r.move(b.uid, board(0, 5)).ok).toBe(true);
    expect(b.pos).toEqual(board(0, 5));
    expect(onBoard[0].pos).toEqual(bench(0));
    expect(r.s.units.filter(u => u.pos.kind === 'board').length).toBe(6);
    // board → board (empty) and board ↔ board swap
    expect(r.move(b.uid, board(4, 0)).ok).toBe(true);
    expect(r.move(b.uid, board(1, 5)).ok).toBe(true);
    expect(onBoard[1].pos).toEqual(board(4, 0));
    // board → empty bench, then bench → board allowed again
    expect(r.move(onBoard[2].uid, bench(3)).ok).toBe(true);
    expect(r.move(onBoard[0].uid, board(3, 3)).ok).toBe(true);
    expect(r.move(onBoard[0].uid, board(9, 9))).toEqual({ ok: false, reason: MSG.badPos });
    expect(r.move(onBoard[0].uid, bench(6))).toEqual({ ok: false, reason: MSG.badPos });
  });
  it('meta deploy upgrades raise the cap; v0.9: the bench can reinforce and be sold mid-wave, fighters stay put', () => {
    const r = mkRun({ meta: metaWith('unseal', 'deploy1', 'deploy2') });
    expect(r.s.deployCap).toBe(8);
    const fighter = r.debugAddUnit('haru', 1, board(2, 4));
    const u = r.debugAddUnit('rina', 1, bench(0));
    const v = r.debugAddUnit('momo', 1, bench(1));
    r.s.gold = 50;
    r.startBattle();
    expect(r.move(fighter.uid, board(0, 0))).toEqual({ ok: false, reason: MSG.battleMove });
    expect(r.sell(fighter.uid)).toEqual({ ok: false, reason: MSG.battleMove });
    expect(r.move(u.uid, fighter.pos)).toEqual({ ok: false, reason: MSG.battleMove }); // no swapping with a fighter
    expect(r.move(u.uid, board(0, 0)).ok).toBe(true);                                  // reinforce an empty cell
    expect(r.drainEvents().some(e => e.t === 'reinforced')).toBe(true);
    expect(r.sell(v.uid).ok).toBe(true);
    expect(r.s.phase).toBe('battle');
  });
});
