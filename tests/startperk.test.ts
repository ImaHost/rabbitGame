// SYS-006 출발 준비: 마을 업그레이드로 해금한 선택지 중 하나를 런 시작 때 고름
import { describe, expect, it } from 'vitest';
import { C, createRun, UPGRADES, UNIT_BY_ID, unlockedStartPerks } from '../src/game/index';
import type { StartPerkId } from '../src/game/types';
import { metaWith } from './helpers';

const all = metaWith(...UPGRADES.map(u => u.id));
const start = (startPerk: StartPerkId | undefined, meta = all) =>
  createRun({ stageId: 'forest', difficulty: 'easy', seed: 7, meta, startPerk }).getState();

describe('start perks (SYS-006)', () => {
  it('upgrades unlock the four options', () => {
    expect(unlockedStartPerks(all).sort()).toEqual(['gold', 'hp', 'rareUnit', 'relic']);
    expect(unlockedStartPerks(metaWith())).toEqual([]);
  });

  it('each option applies once and is recorded', () => {
    const none = start(undefined);
    expect(none.startPerk).toBeNull();
    const g = start('gold');
    expect(g.gold - g.dice.baseGold - g.dice.comboGold).toBe(none.gold - none.dice.baseGold - none.dice.comboGold + C.START_PERK_GOLD);
    expect(g.startPerk).toBe('gold');
    expect(start('hp').baseHpMax).toBe(none.baseHpMax + C.START_PERK_HP);
    expect(start('relic').relics.length).toBe(1);
    const r = start('rareUnit');
    expect(r.units.length).toBe(none.units.length + 1);
    const extra = r.units.find(u => u.pos.kind === 'bench')!;
    expect(UNIT_BY_ID[extra.defId].rarity).toBe('rare');
  });

  it('a locked option is ignored', () => {
    const s = start('gold', metaWith('unseal'));
    expect(s.startPerk).toBeNull();
  });
});
