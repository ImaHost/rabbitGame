// SYS-001 히든 조합법: 콩떡 3★ + 도토리 3★ → 당근대장 2★
import { describe, expect, it } from 'vitest';
import { HIDDEN_RECIPES, ITEMS, UNIT_BY_ID } from '../src/game/index';
import { buildPool, unitsOfRarity } from '../src/game/shop';
import { mkRun, board, bench } from './helpers';

const R = HIDDEN_RECIPES[0];

/** 콩떡 3★를 보드에 두고, 도토리 2★ 2개 + 1★ 2개 + 상점 도토리 1개로 도토리 3★를 만든다. */
function setup(phase: 'prep' | 'battle' = 'prep') {
  const r = mkRun();
  r.s.gold = 100;
  const rina = r.debugAddUnit(R.a, 3, board(2, 5));
  r.debugAddUnit(R.b, 2, bench(0));
  r.debugAddUnit(R.b, 2, bench(1));
  r.debugAddUnit(R.b, 1, bench(2));
  r.debugAddUnit(R.b, 1, bench(3));
  if (phase === 'battle') r.debugStartBattle();
  r.s.shop.slots[0] = { defId: R.b, price: 3, locked: false };
  r.drainEvents();
  return { r, rina };
}

describe('hidden recipe (SYS-001)', () => {
  it('data: every recipe names real units and a hidden result', () => {
    expect(HIDDEN_RECIPES.length).toBeGreaterThan(0);
    for (const rc of HIDDEN_RECIPES) {
      expect(UNIT_BY_ID[rc.a]).toBeDefined();
      expect(UNIT_BY_ID[rc.b]).toBeDefined();
      expect(UNIT_BY_ID[rc.result]?.hidden).toBe(true);
    }
  });

  it('hidden units never appear in the shop pool', () => {
    const pool = buildPool(Object.keys(UNIT_BY_ID));
    expect(Object.values(pool).flat().some(u => u.hidden)).toBe(false);
    expect(unitsOfRarity('legendary').some(u => u.hidden)).toBe(false);
  });

  it('merge to 3★ then combine: resultStar unit in the board cell, ingredients gone', () => {
    const { r, rina } = setup();
    expect(r.buy(0).ok).toBe(true);
    const ev = r.drainEvents();
    const last = ev.filter(e => e.t === 'merged').pop();
    const hidden = ev.find(e => e.t === 'hiddenMerged');
    expect(last).toBeDefined();
    expect(hidden).toBeDefined();
    if (hidden?.t !== 'hiddenMerged' || last?.t !== 'merged') return;
    expect(last.star).toBe(3);
    expect(hidden.defId).toBe(R.result);
    expect(hidden.consumed.sort()).toEqual([rina.uid, last.uid].sort());
    expect(r.s.units.map(u => u.defId)).toEqual([R.result]);
    const u = r.s.units[0];
    expect(u.uid).toBe(hidden.uid);
    expect(u.star).toBe(R.resultStar);
    expect(u.pos).toEqual(board(2, 5));
    expect(u.hp).toBe(u.maxHp);
  });

  it('wrong star: 3★ + 2★ does not combine', () => {
    const r = mkRun();
    r.debugAddUnit(R.a, 3, board(2, 5));
    r.debugAddUnit(R.b, 2, bench(0));
    r.resolveMerges();
    expect(r.drainEvents().some(e => e.t === 'hiddenMerged')).toBe(false);
    expect(r.s.units.some(u => u.defId === R.result)).toBe(false);
  });

  it('battle: a fighting ingredient waits until the next prep', () => {
    const { r } = setup('battle');
    expect(r.buy(0).ok).toBe(true);
    expect(r.drainEvents().some(e => e.t === 'hiddenMerged')).toBe(false);
    r.resolveMerges();
    expect(r.s.units.some(u => u.defId === R.result)).toBe(false);
  });

  it('items of both ingredients move to the hidden unit', () => {
    const r = mkRun();
    const a = r.debugAddUnit(R.a, 3, bench(0));
    const b = r.debugAddUnit(R.b, 3, bench(1));
    a.items.push({ uid: 9001, defId: ITEMS[0].id });
    b.items.push({ uid: 9002, defId: ITEMS[0].id });
    r.resolveMerges();
    const u = r.s.units.find(x => x.defId === R.result);
    expect(u?.items.map(i => i.uid).sort()).toEqual([9001, 9002]);
    expect(u?.pos).toEqual(bench(0));
  });

  it('three hidden units of the same star merge up like any other unit', () => {
    const r = mkRun();
    for (let i = 0; i < 3; i++) r.debugAddUnit(R.result, 2, bench(i));
    r.resolveMerges();
    expect(r.s.units.map(u => [u.defId, u.star])).toEqual([[R.result, 3]]);
  });
});
