// SYS-005 전투 주사위: 주사위 하나의 눈만큼 골드를 내고 이번 웨이브 공격력 +눈×4%
import { describe, expect, it } from 'vitest';
import { C } from '../src/game/index';
import { mkRun, board } from './helpers';

describe('channelDie (SYS-005)', () => {
  it('pays the pips, locks the dice, and buffs board attack for this wave only', () => {
    const r = mkRun();
    r.debugSetDice([6, 2, 3]);
    const u = r.debugAddUnit('rina', 1, board(2, 5));
    const base = u.atk;
    const gold = r.s.gold;
    expect(r.channelDie(0).ok).toBe(true);
    expect(r.s.gold).toBe(gold - 6);
    expect(r.s.dice.locked).toBe(true);
    expect(r.s.dice.battleAtkPct).toBeCloseTo(6 * C.DICE_BATTLE_ATK_PER_PIP);
    expect(r.drainEvents().find(e => e.t === 'dieChanneled')).toMatchObject({ index: 0, value: 6 });
    r.startBattle();
    expect(u.atk).toBe(Math.round(base * (1 + 6 * C.DICE_BATTLE_ATK_PER_PIP)));
    r.debugSpawn('slime', 0, 0); // 적이 있어도 웨이브는 결국 끝남
    while (r.s.phase === 'battle') r.debugStep();
    expect(r.s.dice.battleDie).toBeNull();
    expect(u.atk).toBe(base);
  });

  it('refuses before rolling, twice per wave, bad index, and without gold', () => {
    const r = mkRun({ roll: false });
    expect(r.channelDie(0).ok).toBe(false);
    r.debugSetDice([5, 5, 1]);
    for (const i of [-1, 3, 0.5]) expect(r.channelDie(i).ok).toBe(false);
    r.s.gold = 4;
    expect(r.channelDie(0).ok).toBe(false);
    expect(r.channelDie(2).ok).toBe(true);
    expect(r.channelDie(1).ok).toBe(false);
    expect(r.rerollDie(0).ok).toBe(false);
  });
});
