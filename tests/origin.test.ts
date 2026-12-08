// SYS-003 출신 시너지: 직업과 따로, 같은 출신의 서로 다른 토끼 2/4마리
import { describe, expect, it } from 'vitest';
import { UNITS, computeSynergies } from '../src/game/index';
import { synergyMods } from '../src/game/data/synergies';
import { mkRun, board, bench } from './helpers';

const tier = (r: ReturnType<typeof mkRun>, id: string) => r.getState().synergies.find(s => s.id === id)!.tier;

describe('origin synergies (SYS-003)', () => {
  it('every unit has an origin and every origin has at least 4 shop units', () => {
    const shop = UNITS.filter(u => !u.hidden);
    for (const o of ['village', 'meadow', 'night', 'sky'] as const) expect(shop.filter(u => u.origin === o).length).toBeGreaterThanOrEqual(4);
    expect(UNITS.every(u => !!u.origin)).toBe(true);
  });

  it('two distinct village units on the board turn village on; copies and bench do not count', () => {
    const r = mkRun();
    r.debugAddUnit('rina', 1, board(0, 5));
    r.debugAddUnit('rina', 1, board(1, 5));
    r.debugAddUnit('hodu', 1, bench(0));
    r.refreshSynergies();
    expect(tier(r, 'village')).toBe(0);
    r.debugAddUnit('hodu', 1, board(2, 5));
    r.refreshSynergies();
    expect(tier(r, 'village')).toBe(1);
    expect(tier(r, 'guardian')).toBe(1); // 콩떡·호두는 둘 다 방패라 직업 시너지도 함께 켜짐
  });

  it('origin buffs apply only to units of that origin', () => {
    const active = computeSynergies([]).map(s => s.id === 'night' ? { ...s, tier: 2 } : s);
    expect(synergyMods('assassin', 'night', active).atk).toBeCloseTo(1.35);
    expect(synergyMods('assassin', 'meadow', active).atk).toBe(1);
  });
});
