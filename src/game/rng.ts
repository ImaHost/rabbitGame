// Seeded PRNG (mulberry32). ALL in-run randomness goes through one instance.

export class Rng {
  private s: number;
  constructor(seed: number) {
    // accept any number; non-integers/negatives are folded into 32 bits
    this.s = (Math.floor(Number.isFinite(seed) ? seed : 0) >>> 0);
  }
  /** float in [0, 1) */
  next(): number {
    let t = (this.s = (this.s + 0x6d2b79f5) >>> 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  /** integer in [0, n) */
  int(n: number): number { return Math.floor(this.next() * n); }
  /** d6 face 1..6 */
  die(): number { return 1 + this.int(6); }
  chance(p: number): boolean { return this.next() < p; }
  pick<T>(arr: readonly T[]): T { return arr[this.int(arr.length)]; }
  /** Fisher–Yates on a copy */
  shuffled<T>(arr: readonly T[]): T[] {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = this.int(i + 1);
      const tmp = a[i]; a[i] = a[j]; a[j] = tmp;
    }
    return a;
  }
}
