// SYS-002 강화 도박: 성공하면 별 +1, 실패하면 별 -1(1★은 유지)
import { describe, expect, it } from 'vitest';
import { C } from '../src/game/index';
import { mkRun, board, bench } from './helpers';

const always = { ENHANCE_CHANCE: [1, 1] };
const never = { ENHANCE_CHANCE: [0, 0] };
const price = C.UNIT_PRICE.common; // rina = common
const [m1, m2] = C.ENHANCE_COST_MULT;

describe('enhance (SYS-002)', () => {
  it('success: 1★ → 2★, pays price × ENHANCE_COST_MULT[0], invested grows', () => {
    const r = mkRun({ tuning: always });
    r.s.gold = 50;
    const u = r.debugAddUnit('rina', 1, board(2, 5));
    const inv = u.invested;
    expect(r.enhanceQuote(u.uid)).toEqual({ cost: price * m1, chance: 1 });
    expect(r.enhance(u.uid).ok).toBe(true);
    expect(u.star).toBe(2);
    expect(r.s.gold).toBe(50 - price * m1);
    expect(u.invested).toBe(inv + price * m1);
    expect(r.drainEvents().find(e => e.t === 'enhanced')).toMatchObject({ uid: u.uid, ok: true, star: 2 });
  });

  it('failure: 2★ drops to 1★ and pays price × ENHANCE_COST_MULT[1]; 1★ stays 1★', () => {
    const r = mkRun({ tuning: never });
    r.s.gold = 100;
    const a = r.debugAddUnit('rina', 2, board(2, 5));
    expect(r.enhance(a.uid).ok).toBe(true);
    expect(a.star).toBe(1);
    expect(r.s.gold).toBe(100 - price * m2);
    const b = r.debugAddUnit('momo', 1, bench(0));
    expect(r.enhance(b.uid).ok).toBe(true);
    expect(b.star).toBe(1);
  });

  it('refuses 3★, missing gold, and fighting units; bench units can enhance mid-battle', () => {
    const r = mkRun({ tuning: always });
    r.s.gold = 0;
    const top = r.debugAddUnit('rina', 3, board(0, 5));
    const fighter = r.debugAddUnit('momo', 1, board(1, 5));
    const benchU = r.debugAddUnit('gamja', 1, bench(0));
    expect(r.enhanceQuote(top.uid)).toBeNull();
    expect(r.enhance(top.uid).ok).toBe(false);
    expect(r.enhance(fighter.uid).ok).toBe(false); // 골드 부족
    r.s.gold = 100;
    r.debugStartBattle();
    expect(r.enhance(fighter.uid).ok).toBe(false);
    expect(r.enhance(benchU.uid).ok).toBe(true);
    expect(benchU.star).toBe(2);
  });

  it('a success that makes three of a star merges right away', () => {
    const r = mkRun({ tuning: always });
    r.s.gold = 20;
    r.debugAddUnit('rina', 2, bench(0));
    r.debugAddUnit('rina', 2, bench(1));
    const u = r.debugAddUnit('rina', 1, board(2, 5));
    expect(r.enhance(u.uid).ok).toBe(true);
    expect(r.s.units.map(x => [x.defId, x.star])).toEqual([['rina', 3]]);
  });
});
