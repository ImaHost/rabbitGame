// SYS-004 전투 중 마을 스킬: 당근 폭탄(한 줄 피해)과 응원(공격 속도)
import { describe, expect, it } from 'vitest';
import { C } from '../src/game/index';
import { mkRun, board, bench } from './helpers';

describe('village skills (SYS-004)', () => {
  it('carrot bomb hits only the chosen lane, by % of max HP (boss gets less)', () => {
    const r = mkRun();
    r.debugAddUnit('rina', 1, board(0, 5));
    r.debugStartBattle();
    const a = r.debugSpawn('slime', 2, 1);
    const boss = r.debugSpawn('bigSlime', 2, 1);
    const other = r.debugSpawn('slime', 3, 1);
    expect(r.s.villageSkills.carrotBomb).toBe(C.VILLAGE_SKILL_USES);
    expect(r.useVillageSkill('carrotBomb', 2).ok).toBe(true);
    expect(a.hp).toBeCloseTo(a.maxHp * (1 - C.VILLAGE_BOMB_PCT));
    expect(boss.hp).toBeCloseTo(boss.maxHp * (1 - C.VILLAGE_BOMB_BOSS_PCT));
    expect(other.hp).toBe(other.maxHp);
    expect(r.drainEvents().find(e => e.t === 'villageSkill')).toMatchObject({ id: 'carrotBomb', lane: 2, targets: [a.uid, boss.uid] });
    expect(r.s.villageSkills.carrotBomb).toBe(C.VILLAGE_SKILL_USES - 1);
  });

  it('cheer hastes board units only', () => {
    const r = mkRun();
    const u = r.debugAddUnit('rina', 1, board(0, 5));
    const b = r.debugAddUnit('momo', 1, bench(0));
    r.debugStartBattle();
    expect(r.useVillageSkill('cheer').ok).toBe(true);
    expect(u.hastePct).toBe(C.VILLAGE_CHEER_ASPD);
    expect(u.hasteUntil).toBeCloseTo(r.s.time + C.VILLAGE_CHEER_SEC);
    expect(b.hasteUntil).toBe(0);
  });

  it('refuses outside battle, bad lanes, and spent uses; uses reset each battle', () => {
    const r = mkRun();
    r.debugAddUnit('rina', 1, board(0, 5));
    expect(r.useVillageSkill('cheer').ok).toBe(false); // 준비 단계
    r.debugStartBattle();
    for (const lane of [undefined, -1, 5, 1.5]) expect(r.useVillageSkill('carrotBomb', lane).ok).toBe(false);
    for (let i = 0; i < C.VILLAGE_SKILL_USES; i++) expect(r.useVillageSkill('cheer').ok).toBe(true);
    expect(r.useVillageSkill('cheer').ok).toBe(false);
    while (r.s.phase === 'battle') r.debugStep(); // 적이 없으니 바로 끝남
    r.debugStartBattle();
    expect(r.s.villageSkills.cheer).toBe(C.VILLAGE_SKILL_USES);
  });
});
