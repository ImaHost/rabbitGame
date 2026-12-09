import { describe, expect, it } from 'vitest';
import { CoreRun, ENEMIES, Enemy, T, evaluateHand, scoreHand } from '../src/core/logic';
import { playBot } from '../src/core/bot';

const B = (...ids: string[]) => ids.map((id) => ({ id, stacks: 0 }));

function runWith(dice: number[], enemies: Partial<Enemy>[], bunnies: string[] = []): CoreRun {
  const run = new CoreRun(1);
  run.startWave();
  run.enemies = enemies.map((e, i) => ({ uid: 100 + i, type: 'weasel', lane: 0, pos: 3, hp: 50, maxHp: 50, ...e }));
  run.dice = dice;
  bunnies.forEach((id, i) => (run.bunnies[i] = { id, stacks: 0 }));
  return run;
}

describe('족보 판정', () => {
  it.each([
    [[1, 2, 3, 4, 5], 'largeStraight', null],
    [[2, 3, 4, 5, 2], 'smallStraight', null],
    [[3, 3, 3, 2, 2], 'fullHouse', 3],
    [[4, 4, 4, 4, 1], 'four', 4],
    [[6, 6, 6, 6, 6], 'yacht', 6],
    [[1, 1, 2, 2, 5], 'twoPair', null],
    [[1, 1, 2, 3, 5], 'pair', null],
    [[3, 3, 3, 1, 5], 'triple', 3],
    [[1, 2, 4, 5, 6], 'none', null],
  ])('%j → %s', (faces, hand, kind) => {
    expect(evaluateHand(faces)).toEqual({ hand, kindFace: kind });
  });
});

describe('발동 순서', () => {
  it('주사위마다 먼저, 그다음 족보 전체 효과를 토끼 왼쪽부터', () => {
    const s = scoreHand([2, 2, 4, 1, 6], B('gamja', 'solip'), 2, 3);
    expect(s.hand).toBe('pair');
    expect(s.steps.map((x) => (x.kind === 'hand' ? 'hand' : `${x.bunny}@${x.die}`))).toEqual([
      'hand', 'gamja@0', 'gamja@1', 'gamja@2', 'gamja@4', 'solip@null',
    ]);
    expect(s.atk).toBe(22);
    expect(s.mult).toBe(5);
    expect(s.damage).toBe(110);
  });
  it('× 배율은 그 시점까지 쌓인 배율에 곱한다', () => {
    const a = scoreHand([1, 2, 4, 5, 6], B('dotori', 'dalnim'), 3, 3);
    expect(a.hand).toBe('none');
    expect(a.mult).toBe(1.5);
    expect(a.damage).toBe(Math.round(11 * 1.5));
  });
  it('눈꽃은 남은 굴림마다, 초침은 첫 굴림일 때만', () => {
    expect(scoreHand([1, 1, 2, 3, 5], B('nunkkot'), 1, 3).mult).toBe(2 + 6);
    expect(scoreHand([1, 1, 2, 3, 5], B('chochim'), 1, 3).mult).toBe(6);
    expect(scoreHand([1, 1, 2, 3, 5], B('chochim'), 2, 3).mult).toBe(2);
  });
});

describe('공격', () => {
  it('눈 = 줄, 같은 줄은 맨 앞 적부터 맞고 빈 줄은 빗나감', () => {
    const run = runWith([1, 1, 3, 4, 5], [{ lane: 0, pos: 2, hp: 15 }, { lane: 0, pos: 3, hp: 15 }]);
    const r = run.fire()!;
    expect(r.score.damage).toBe(20);
    expect(r.shots[0].hits).toEqual([{ uid: 100, damage: 20, killed: true }]);
    expect(r.shots[1].hits).toEqual([{ uid: 101, damage: 20, killed: true }]);
    expect(r.shots.slice(2).every((s) => s.kind === 'miss')).toBe(true);
    expect(r.kills).toBe(2);
  });
  it('6은 마을에 가장 가까운 적을 자동 조준', () => {
    const run = runWith([6, 2, 3, 4, 1], [{ lane: 4, pos: 1, hp: 500 }, { lane: 1, pos: 3, hp: 500 }]);
    const r = run.fire()!;
    expect(r.shots[0]).toMatchObject({ kind: 'auto', lanes: [4] });
  });
  it('트리플 눈 주사위는 그 줄 전체를 관통', () => {
    const run = runWith([2, 2, 2, 5, 4], [{ lane: 1, pos: 1, hp: 1000 }, { lane: 1, pos: 3, hp: 1000 }]);
    const r = run.fire()!;
    expect(r.score.hand).toBe('triple');
    expect(r.shots[0].pierce).toBe(true);
    expect(r.shots[0].hits.length).toBe(2);
    expect(r.shots[3].pierce).toBe(false);
  });
  it('먹물: 빈 줄 공격이 가장 가까운 적에게', () => {
    const run = runWith([5, 1, 2, 2, 4], [{ lane: 2, pos: 1, hp: 1000 }], ['meokmul']);
    const r = run.fire()!;
    expect(r.shots[0]).toMatchObject({ kind: 'redirect', lanes: [2] });
  });
  it('요트는 전체 폭발까지', () => {
    const run = runWith([3, 3, 3, 3, 3], [{ lane: 0, pos: 4, hp: 5000 }, { lane: 4, pos: 4, hp: 5000 }]);
    const r = run.fire()!;
    expect(r.blast!.length).toBe(2);
  });
});

describe('적 전진과 마을', () => {
  it('0칸에 닿으면 마을 피해, 콩떡이 첫 번째를 막음', () => {
    const run = runWith([1, 1, 1, 2, 2], [{ lane: 3, pos: 1, hp: 999 }, { lane: 4, pos: 1, hp: 999 }], ['kongtteok']);
    const hp = run.villageHp;
    const r = run.fire()!;
    expect(r.moves.filter((m) => m.reached).length).toBe(2);
    expect(r.moves.filter((m) => m.blocked).length).toBe(1);
    expect(run.villageHp).toBe(hp - ENEMIES.weasel.dmg);
  });
  it('솜사탕: 투페어면 적이 멈춤', () => {
    const run = runWith([1, 1, 2, 2, 5], [{ lane: 3, pos: 1, hp: 999 }], ['somsatang']);
    const r = run.fire()!;
    expect(r.frozen).toBe(true);
    expect(run.enemies[0].pos).toBe(1);
  });
  it('웨이브를 다 막으면 상점, 마지막 웨이브면 승리', () => {
    const run = new CoreRun(3);
    run.startWave();
    for (let g = 0; g < 200 && run.phase !== 'shop'; g++) {
      for (const e of run.enemies) e.hp = 1;
      run.dice = [6, 6, 6, 6, 6];
      run.fire();
      run.advance();
    }
    expect(run.phase).toBe('shop');
    expect(run.gold).toBeGreaterThanOrEqual(T.START_GOLD + T.WAVE_GOLD);
  });
});

describe('한 판 전체', () => {
  it('같은 시드면 같은 결과', () => {
    expect(playBot(42)).toEqual(playBot(42));
  });
  it('봇이 판을 끝까지 진행한다', () => {
    const r = playBot(7);
    expect(r.turns).toBeGreaterThan(10);
  });
});
