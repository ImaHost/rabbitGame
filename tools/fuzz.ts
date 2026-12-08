// Random-action fuzzer with invariant checks. Usage: npx tsx tools/fuzz.ts [runs=200]
import { Run } from '../src/game/run';
import { newMeta } from '../src/game/index';
import { nextWall, BLOCK_WINDOW, QUEUE_GAP } from '../src/game/combat';
import { RELICS, UPGRADES } from '../src/game/data/meta';
import { Rng } from '../src/game/rng';
import type { Difficulty, Pos } from '../src/game/types';
import { ITEMS_PER_UNIT } from '../src/game/constants';

const runs = Number(process.argv[2] ?? 200);
const fails: string[] = [];
const diffs: Difficulty[] = ['easy', 'normal', 'hard'];
let actions = 0, steps = 0, waves = 0;

for (let i = 0; i < runs; i++) {
  const R = new Rng(1000 + i); const rnd = () => R.next();
  const pick = <T,>(a: readonly T[]) => a[Math.floor(rnd() * a.length)];
  const meta = newMeta();
  if (i % 2) meta.owned = UPGRADES.map(u => u.id);
  const r = new Run({ stageId: 'forest', difficulty: diffs[i % 3], seed: 7 + i, meta });
  const fail = (m: string) => { fails.push(`run ${i} w${r.s.wave} ${r.s.phase}: ${m}`); };
  let guard = 0;
  let itemsOwned = 0;
  while (r.s.phase !== 'victory' && r.s.phase !== 'defeat' && guard++ < 5000 && fails.length < 20) {
    const s = r.s;
    if (s.phase === 'reward') { r.chooseRelic(pick(s.relicChoices!)); continue; }
    if (s.phase === 'prep') {
      for (let k = 0; k < 25; k++) {
        actions++;
        const a = rnd();
        const bagBefore = s.bag.length;
        let bagMayOverflow = false;
        if (rnd() < 0.04 && s.units.length) r.enhance(pick(s.units).uid); // SYS-002
        if (a < 0.12) r.rollDice();
        else if (a < 0.2) r.rerollDie(Math.floor(rnd() * s.dice.values.length));
        else if (a < 0.34) { bagMayOverflow = true; r.buy(Math.floor(rnd() * 3)); } // a merge can push items to the bag
        else if (a < 0.39) r.buyItem();
        else if (a < 0.41) r.toggleItemLock();
        else if (a < 0.45) {
          if (s.bag.length && s.units.length) r.equipItem(pick(s.bag).uid, pick(s.units).uid);
          else r.equipItem(Math.floor(rnd() * 500), Math.floor(rnd() * 500));
        }
        else if (a < 0.52) r.rerollShop();
        else if (a < 0.56) r.toggleLock(Math.floor(rnd() * 3));
        else if (a < 0.6) r.levelUpShop();
        else if (a < 0.9 && s.units.length) {
          const u = pick(s.units);
          const to: Pos = rnd() < 0.8 ? { kind: 'board', lane: Math.floor(rnd() * 5), row: Math.floor(rnd() * 7) } : { kind: 'bench', slot: Math.floor(rnd() * s.benchSlots) };
          r.move(u.uid, to);
        } else if (s.units.length > 3) { bagMayOverflow = true; r.sell(pick(s.units).uid); }
        // prep invariants
        if (s.gold < 0 || !Number.isInteger(s.gold)) fail(`gold ${s.gold}`);
        const onBoard = s.units.filter(u => u.pos.kind === 'board');
        if (onBoard.length > s.deployCap) fail(`deploy ${onBoard.length}>${s.deployCap}`);
        const keys = new Set(s.units.map(u => JSON.stringify(u.pos)));
        if (keys.size !== s.units.length) fail('two units share a cell');
        // item invariants
        for (const u of s.units) if ((u.items?.length ?? 0) > ITEMS_PER_UNIT) fail(`unit ${u.defId} has ${u.items!.length} items`);
        if (s.bag.length > s.bagSlots && s.bag.length > bagBefore && !bagMayOverflow) fail(`bag ${s.bag.length}>${s.bagSlots} without merge/sell`);
        const itemUids = [...s.bag.map(x => x.uid), ...s.units.flatMap(u => (u.items ?? []).map(x => x.uid))];
        if (new Set(itemUids).size !== itemUids.length) fail('item duplicated');
        if (itemUids.length < itemsOwned) fail(`item lost (${itemUids.length} < ${itemsOwned})`);
        itemsOwned = itemUids.length;
        for (const u of s.units) {
          if (u.pos.kind === 'board' && u.hp !== u.maxHp) fail(`prep unit ${u.defId} hp ${u.hp}/${u.maxHp}`);
        }
      }
      r.drainEvents();
      r.startBattle();
      waves++;
      continue;
    }
    // battle
    let t = 0;
    while (r.s.phase === 'battle' && t < 900) {
      const before = new Map(r.s.enemies.map(e => [e.uid, e.y]));
      r.tick(0.05); t += 0.05; steps++;
      for (const ev of r.drainEvents()) {
        if (ev.t === 'enemyAttack') {
          const e = r.s.enemies.find(x => x.uid === ev.src);
          const u = r.unitByUid(ev.dst);
          if (e && u && u.pos.kind === 'board' && e.y < u.pos.row - BLOCK_WINDOW - QUEUE_GAP * 3 - 1e-6) fail(`enemy ${e.defId} hits from y=${e.y.toFixed(2)} wall row ${u.pos.row}`);
        }
      }
      for (const e of r.s.enemies) {
        if (!Number.isFinite(e.y) || !Number.isFinite(e.hp)) fail(`NaN enemy ${e.defId}`);
        if (e.flying) continue;
        const w = nextWall(r, e);
        if (w && w.pos.kind === 'board' && e.y > w.pos.row - BLOCK_WINDOW + 1e-6 && (before.get(e.uid) ?? -9) <= w.pos.row - BLOCK_WINDOW + 1e-6) fail(`${e.defId} walked through a wall`);
        // 교전 중인데 앞이 비었는데도 안 움직이는 적 = 멈춘 줄. 패배로 전투가 끝난 틱은 뒤쪽 적이 원래 안 움직이므로 제외
        if (r.s.phase === 'battle' && e.blockedBy !== null && !e.inContact && e.frozenUntil < r.s.time && before.has(e.uid) && before.get(e.uid) === e.y && e.slowPct < 1) {
          const ahead = r.s.enemies.filter(o => !o.flying && o.lane === e.lane && o.y > e.y && !o.dead).sort((a, b) => a.y - b.y)[0];
          if (!ahead || ahead.y - e.y > QUEUE_GAP + 1e-6) fail(`frozen engaged ${e.defId} at y=${e.y.toFixed(2)}`);
        }
      }
      for (const u of r.s.units) {
        if (!Number.isFinite(u.hp) || !Number.isFinite(u.atk) || u.atk <= 0) fail(`bad unit stats ${u.defId}`);
        if (u.hp > u.maxHp + 1e-6 || u.mana > u.maxMana + 1e-6 || u.mana < 0) fail(`unit ${u.defId} hp/mana out of range`);
        if (u.knockedOut && u.hp > 0 && !r.s.units.some(x => x.defId === 'dalqueen')) fail(`KO unit ${u.defId} with hp`);
      }
    }
    if (r.s.phase === 'battle') fail('battle over 900 s');
  }
}
console.log(`runs ${runs}, waves ${waves}, prep actions ${actions}, battle steps ${steps}`);
console.log(fails.length ? `FAILURES (${fails.length}):\n` + [...new Set(fails)].slice(0, 30).join('\n') : 'no invariant failures');
void RELICS;
