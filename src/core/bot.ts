// 균형 확인용 단순 봇. 사람보다 조금 못 하게 둔다 (위협 줄은 동점일 때만 본다).
import { BUNNY, CoreRun, HandId, PRICE, SLOTS, evaluateHand } from './logic';

const RANK: Record<HandId, number> = {
  none: 0, pair: 1, twoPair: 2, triple: 3, smallStraight: 4, fullHouse: 5, largeStraight: 6, four: 7, yacht: 8,
};

function owns(run: CoreRun, id: string): boolean { return run.bunnies.some((b) => b?.id === id); }

/** 이번 굴림에서 멈출지, 아니면 잡을 주사위 */
export function botDecide(run: CoreRun): 'fire' | boolean[] {
  if (run.rollsLeft <= 0) return 'fire';
  const { hand } = evaluateHand(run.dice);
  const rank = RANK[hand];
  if (rank >= RANK.fullHouse && hand !== 'smallStraight') return 'fire';
  if (owns(run, 'chochim') && run.rollsUsed === 1 && rank >= RANK.pair) return 'fire';
  if (owns(run, 'nunkkot') && rank >= RANK.triple) return 'fire';

  const faces = run.dice;
  const counts = [0, 0, 0, 0, 0, 0, 0];
  for (const f of faces) counts[f] += 1;
  // 스트레이트 노리기: 4개 연속이 있고 (방울이 있거나 이미 작은 스트레이트)
  const runs = [[1, 2, 3, 4], [2, 3, 4, 5], [3, 4, 5, 6]];
  const r4 = runs.find((r) => r.every((x) => counts[x] > 0));
  if (r4 && (owns(run, 'bangul') || hand === 'smallStraight') && counts.every((c) => c <= 2)) {
    const keep = new Set<number>();
    const hold = faces.map((f) => (r4.includes(f) && !keep.has(f) ? (keep.add(f), true) : false));
    return hold;
  }
  // 투페어: 두 쌍 다 잡고 하나만 다시 (풀하우스)
  const pairs = [1, 2, 3, 4, 5, 6].filter((f) => counts[f] === 2);
  if (pairs.length === 2) return faces.map((f) => pairs.includes(f));
  // 같은 눈 모으기: 가장 많은 눈, 동점이면 위협이 가까운 줄
  const threat = (f: number) => {
    if (f === 6) return 0.5;
    const near = run.enemies.filter((e) => e.lane === f - 1).reduce((m, e) => Math.max(m, 10 - e.pos), 0);
    return near;
  };
  let best = 1;
  for (let f = 2; f <= 6; f++) {
    if (counts[f] > counts[best] || (counts[f] === counts[best] && threat(f) > threat(best))) best = f;
  }
  return faces.map((f) => f === best);
}

export function botShop(run: CoreRun): void {
  for (let guard = 0; guard < 12; guard++) {
    const free = run.bunnies.indexOf(null);
    let bought = false;
    const order = run.offers
      .map((id, i) => ({ id, i }))
      .filter((o): o is { id: string; i: number } => !!o.id)
      .sort((a, b) => BUNNY[b.id].tier - BUNNY[a.id].tier);
    for (const o of order) {
      const price = PRICE[BUNNY[o.id].tier];
      if (free >= 0 && run.gold >= price) { run.buy(o.i); bought = true; break; }
      if (free < 0) {
        // 가장 낮은 단계 토끼와 바꿀 가치가 있으면 교체
        let low = 0;
        for (let s = 1; s < SLOTS; s++) if (BUNNY[run.bunnies[s]!.id].tier < BUNNY[run.bunnies[low]!.id].tier) low = s;
        if (BUNNY[o.id].tier > BUNNY[run.bunnies[low]!.id].tier && run.gold + run.sellPrice(low) >= price) {
          run.sell(low); run.buy(o.i); bought = true; break;
        }
      }
    }
    if (bought) continue;
    if (run.villageHp <= 6 && run.repair()) continue;
    if (run.gold >= 10) { run.rerollShop(); continue; }
    break;
  }
}

export interface BotResult { cleared: boolean; wave: number; turns: number; yachts: number; bestShot: number; hands: Record<HandId, number>; waveDamage: number[] }

export function playBot(seed: number): BotResult {
  const run = new CoreRun(seed);
  const waveDamage: number[] = [];
  for (let safety = 0; safety < 2000; safety++) {
    if (run.phase === 'shop') { botShop(run); run.startWave(); continue; }
    if (run.phase === 'roll') {
      const d = botDecide(run);
      if (d === 'fire') { const r = run.fire()!; waveDamage[run.wave] = (waveDamage[run.wave] ?? 0) + r.villageDamage; }
      else { run.held = d; run.roll(); }
      continue;
    }
    if (run.phase === 'resolved') { run.advance(); continue; }
    break;
  }
  return {
    cleared: run.phase === 'victory', wave: run.wave, turns: run.stats.turns,
    yachts: run.stats.yachts, bestShot: run.stats.bestShot, hands: run.stats.hands, waveDamage,
  };
}
