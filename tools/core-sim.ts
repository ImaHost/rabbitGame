// core-loop 프로토타입 균형 확인: npx tsx tools/core-sim.ts [판 수=1000]
import { ENEMIES, EnemyType, HANDS, HandId, T, WAVES } from '../src/core/logic';
import { playBot } from '../src/core/bot';

// 사용: npx tsx tools/core-sim.ts 1000 --set HP_GROWTH=1.6 --set weasel.hp=30
const args = process.argv.slice(2);
const runs = Number(args.find((a) => /^\d+$/.test(a)) ?? 1000);
for (let i = 0; i < args.length; i++) {
  if (args[i] !== '--set') continue;
  const [k, v] = args[++i].split('=');
  if (k.includes('.')) { const [e, f] = k.split('.'); (ENEMIES[e as EnemyType] as any)[f] = Number(v); }
  else (T as any)[k] = Number(v);
}
let cleared = 0, turns = 0, yachts = 0, best = 0;
const lostAt = new Array(WAVES + 1).fill(0);
const hands: Record<string, number> = {};
const wd = new Array(WAVES + 1).fill(0), wn = new Array(WAVES + 1).fill(0);
for (let i = 0; i < runs; i++) {
  const r = playBot(1000 + i);
  if (r.cleared) cleared++; else lostAt[r.wave]++;
  turns += r.turns; yachts += r.yachts; best += r.bestShot;
  for (const [h, n] of Object.entries(r.hands)) hands[h] = (hands[h] ?? 0) + n;
  for (let w = 1; w <= r.wave; w++) { wd[w] += r.waveDamage[w] ?? 0; wn[w]++; }
}
const pct = (n: number) => `${((100 * n) / runs).toFixed(1)}%`;
console.log(`판 ${runs} · 클리어 ${pct(cleared)} · 평균 턴 ${(turns / runs).toFixed(1)} · 판당 요트 ${(yachts / runs).toFixed(2)} · 평균 최고 한 방 ${Math.round(best / runs)}`);
console.log('패배 웨이브:', lostAt.map((n, w) => (w ? `${w}:${pct(n)}` : '')).filter(Boolean).join('  '));
console.log('웨이브별 평균 마을 피해:', wd.map((d, w) => (w ? `${w}:${(d / Math.max(1, wn[w])).toFixed(2)}` : '')).filter(Boolean).join('  '));
const total = Object.values(hands).reduce((a, b) => a + b, 0);
console.log('족보 비율:', (Object.keys(HANDS) as HandId[]).map((h) => `${HANDS[h].name} ${((100 * (hands[h] ?? 0)) / total).toFixed(1)}%`).join(' · '));
