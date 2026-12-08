// Headless balance simulation.
//   npm run sim -- --runs 500 --difficulty easy --meta none
// Options:
//   --runs N               (default 500)
//   --difficulty easy|normal|hard (default easy)
//   --meta none|full       (default none; full = every upgrade owned)
//   --seed S               first seed (default 1); run i uses seed S+i
//   --perk gold|hp|rareUnit|relic  출발 준비 pick (default gold; used only when the meta unlocks it)
//   --set KEY=JSON         balance override for THIS sim only (repeatable), e.g. --set HP_GROWTH=1.10
//                          --set 'DIFFICULTY_MULT={"easy":0.7}'   (objects merge one level deep)
//   env DD_TUNE='{"HP_GROWTH":1.1}'  same as --set, applied first
//   --no-report            don't append to reports/balance.md
//   --label TEXT           extra label for the report section
import { appendFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRunWithTuning } from '../src/game/run';
import { newMeta, UPGRADES } from '../src/game/index';
import type { Difficulty, MetaState, StartPerkId } from '../src/game/types';
import type { TuningOverride } from '../src/game/tuning';
import { playRun, type BotResult } from './bot';

interface Args {
  runs: number; difficulty: Difficulty; meta: 'none' | 'full'; seed: number;
  overrides: Record<string, unknown>; report: boolean; label: string;
  /** SYS-006 출발 준비 (default gold; only applies when the meta unlocks it) */
  perk?: StartPerkId;
}

function parseArgs(argv: string[]): Args {
  const a: Args = { runs: 500, difficulty: 'easy', meta: 'none', seed: 1, overrides: {}, report: true, label: '' };
  if (process.env.DD_TUNE) Object.assign(a.overrides, JSON.parse(process.env.DD_TUNE));
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i];
    const v = () => { const x = argv[++i]; if (x === undefined) throw new Error(`missing value for ${k}`); return x; };
    switch (k) {
      case '--runs': a.runs = Math.max(1, parseInt(v(), 10)); break;
      case '--difficulty': {
        const d = v();
        if (d !== 'easy' && d !== 'normal' && d !== 'hard') throw new Error(`bad difficulty ${d}`);
        a.difficulty = d; break;
      }
      case '--meta': {
        const m = v();
        if (m !== 'none' && m !== 'full') throw new Error(`bad meta ${m}`);
        a.meta = m; break;
      }
      case '--seed': a.seed = parseInt(v(), 10); break;
      case '--perk': {
        const p = v();
        if (p !== 'gold' && p !== 'hp' && p !== 'rareUnit' && p !== 'relic') throw new Error(`bad perk ${p}`);
        a.perk = p; break;
      }
      case '--set': {
        const kv = v();
        const eq = kv.indexOf('=');
        if (eq < 1) throw new Error(`--set expects KEY=JSON, got ${kv}`);
        const key = kv.slice(0, eq), raw = kv.slice(eq + 1);
        let val: unknown;
        try { val = JSON.parse(raw); } catch { val = raw; }
        const cur = a.overrides[key];
        a.overrides[key] = cur && typeof cur === 'object' && !Array.isArray(cur) && val && typeof val === 'object' && !Array.isArray(val)
          ? { ...(cur as object), ...(val as object) } : val;
        break;
      }
      case '--no-report': a.report = false; break;
      case '--label': a.label = v(); break;
      default: throw new Error(`unknown argument ${k}`);
    }
  }
  return a;
}

export interface Summary {
  runs: number; clears: number; clearRate: number; meanWave: number; medianWave: number;
  hist: Map<number | 'clear', number>; avgGold: number; avgShopLevel: number; avgStars: [number, number, number];
  avgShards: number; stuck: number; ms: number;
}

export function simulate(a: Pick<Args, 'runs' | 'difficulty' | 'meta' | 'seed' | 'overrides' | 'perk'>): Summary {
  const meta: MetaState = newMeta();
  if (a.meta === 'full') meta.owned = UPGRADES.map(u => u.id);
  const t0 = Date.now();
  const results: BotResult[] = [];
  for (let i = 0; i < a.runs; i++) {
    const run = createRunWithTuning({ stageId: 'forest', difficulty: a.difficulty, seed: a.seed + i, meta, startPerk: a.perk ?? 'gold' },
      a.overrides as TuningOverride);
    results.push(playRun(run));
  }
  const n = results.length;
  const waves = results.map(r => r.waveReached).sort((x, y) => x - y);
  const hist = new Map<number | 'clear', number>();
  for (const r of results) {
    const k = r.cleared ? 'clear' as const : r.waveReached;
    hist.set(k, (hist.get(k) ?? 0) + 1);
  }
  const avg = (f: (r: BotResult) => number) => results.reduce((t, r) => t + f(r), 0) / n;
  const clears = results.filter(r => r.cleared).length;
  return {
    runs: n, clears, clearRate: clears / n,
    meanWave: avg(r => r.waveReached),
    medianWave: n % 2 ? waves[(n - 1) / 2] : (waves[n / 2 - 1] + waves[n / 2]) / 2,
    hist, avgGold: avg(r => r.goldEarned), avgShopLevel: avg(r => r.shopLevel),
    avgStars: [avg(r => r.stars[0]), avg(r => r.stars[1]), avg(r => r.stars[2])],
    avgShards: avg(r => r.shards), stuck: results.filter(r => r.stuck).length, ms: Date.now() - t0,
  };
}

function histLines(h: Map<number | 'clear', number>, runs: number): string[] {
  const keys = [...h.keys()].filter((k): k is number => k !== 'clear').sort((x, y) => x - y);
  const lines: string[] = [];
  const bar = (c: number) => '#'.repeat(Math.round((c / runs) * 60));
  for (const k of keys) lines.push(`wave ${String(k).padStart(2)} | ${String(h.get(k)).padStart(4)} ${bar(h.get(k)!)}`);
  if (h.has('clear')) lines.push(`clear   | ${String(h.get('clear')).padStart(4)} ${bar(h.get('clear')!)}`);
  return lines;
}

function main(): void {
  const a = parseArgs(process.argv.slice(2));
  const s = simulate(a);
  const pct = (x: number) => `${(x * 100).toFixed(1)}%`;
  const f1 = (x: number) => x.toFixed(1), f2 = (x: number) => x.toFixed(2);
  const ov = Object.keys(a.overrides).length ? JSON.stringify(a.overrides) : 'none';
  const title = `difficulty=${a.difficulty} meta=${a.meta} runs=${s.runs} seeds=${a.seed}..${a.seed + s.runs - 1} overrides=${ov}`;
  const out = [
    `== ${title}${a.label ? ` [${a.label}]` : ''}`,
    `clear rate      ${pct(s.clearRate)} (${s.clears}/${s.runs})`,
    `wave reached    mean ${f2(s.meanWave)}  median ${s.medianWave}`,
    `gold earned     avg ${f1(s.avgGold)}`,
    `final shop lvl  avg ${f2(s.avgShopLevel)}`,
    `units by star   1★ ${f2(s.avgStars[0])}  2★ ${f2(s.avgStars[1])}  3★ ${f2(s.avgStars[2])}`,
    `shards earned   avg ${f2(s.avgShards)}`,
    `stuck battles   ${s.stuck}`,
    `time            ${s.ms} ms`,
    `run ended at (wave lost / clear):`,
    ...histLines(s.hist, s.runs),
  ];
  console.log(out.join('\n'));

  if (a.report) {
    const here = dirname(fileURLToPath(import.meta.url));
    const file = resolve(here, '..', 'reports', 'balance.md');
    if (!existsSync(dirname(file))) mkdirSync(dirname(file), { recursive: true });
    const md = [
      '', `## ${new Date().toISOString()} — ${a.difficulty} / meta ${a.meta}${a.label ? ` — ${a.label}` : ''}`, '',
      `- runs: ${s.runs} (seeds ${a.seed}..${a.seed + s.runs - 1}), overrides: \`${ov}\``,
      `- **clear rate: ${pct(s.clearRate)}** (${s.clears}/${s.runs})`,
      `- wave reached: mean ${f2(s.meanWave)}, median ${s.medianWave}`,
      `- avg total gold earned: ${f1(s.avgGold)}; avg final shop level: ${f2(s.avgShopLevel)}`,
      `- avg units by star at end: 1★ ${f2(s.avgStars[0])}, 2★ ${f2(s.avgStars[1])}, 3★ ${f2(s.avgStars[2])}`,
      `- avg shards earned: ${f2(s.avgShards)}; stuck battles: ${s.stuck}`,
      '', '```', ...histLines(s.hist, s.runs), '```', '',
    ].join('\n');
    appendFileSync(file, md);
  }
}

const isMain = (() => {
  try { return resolve(process.argv[1] ?? '') === fileURLToPath(import.meta.url); } catch { return false; }
})();
if (isMain) main();
