// Procedural sound effects with WebAudio — no audio files. Call sfx.unlock() from the first pointer event.
type Wave = OscillatorType;
const MUTE_KEY = 'dicedef.ui.muted';
const VOLUME_KEY = 'dicedef.ui.volume';

class Sfx {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  muted = (() => { try { return localStorage.getItem(MUTE_KEY) === '1'; } catch { return false; } })();
  /** 0–1, settings screen slider (ENV-002) */
  volume = (() => { try { const v = parseFloat(localStorage.getItem(VOLUME_KEY) ?? ''); return v >= 0 && v <= 1 ? v : 1; } catch { return 1; } })();
  private last = new Map<string, number>();
  private gain() { return this.muted ? 0 : 0.45 * this.volume; }

  unlock() {
    if (!this.ctx) {
      try {
        const AC = (window as any).AudioContext || (window as any).webkitAudioContext;
        if (!AC) return;
        this.ctx = new AC();
        this.master = this.ctx!.createGain();
        this.master.gain.value = this.gain();
        this.master.connect(this.ctx!.destination);
      } catch { this.ctx = null; return; }
    }
    if (this.ctx!.state === 'suspended') void this.ctx!.resume();
  }
  setMuted(m: boolean) {
    this.muted = m;
    try { localStorage.setItem(MUTE_KEY, m ? '1' : '0'); } catch { /* ignore */ }
    if (this.master) this.master.gain.value = this.gain();
  }
  setVolume(v: number) {
    this.volume = Math.min(1, Math.max(0, v || 0));
    try { localStorage.setItem(VOLUME_KEY, String(this.volume)); } catch { /* ignore */ }
    if (this.master) this.master.gain.value = this.gain();
  }
  /** rate-limit very frequent sounds (hits) */
  private ok(name: string, gapMs: number) {
    const now = performance.now(), t = this.last.get(name) ?? 0;
    if (now - t < gapMs) return false;
    this.last.set(name, now); return true;
  }
  private tone(freq: number, dur: number, opts: { type?: Wave; vol?: number; at?: number; slide?: number; attack?: number } = {}) {
    const c = this.ctx, m = this.master; if (!c || !m || this.muted) return;
    const t0 = c.currentTime + (opts.at ?? 0);
    const o = c.createOscillator(), g = c.createGain();
    o.type = opts.type ?? 'sine';
    o.frequency.setValueAtTime(freq, t0);
    if (opts.slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq * opts.slide), t0 + dur);
    const v = opts.vol ?? 0.3, a = opts.attack ?? 0.005;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(v, t0 + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g).connect(m); o.start(t0); o.stop(t0 + dur + 0.02);
  }
  private noise(dur: number, opts: { vol?: number; at?: number; freq?: number; q?: number } = {}) {
    const c = this.ctx, m = this.master; if (!c || !m || this.muted) return;
    const t0 = c.currentTime + (opts.at ?? 0);
    const len = Math.max(1, Math.floor(c.sampleRate * dur));
    const buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource(); src.buffer = buf;
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = opts.freq ?? 1800; f.Q.value = opts.q ?? 1.2;
    const g = c.createGain(); g.gain.value = opts.vol ?? 0.3;
    src.connect(f).connect(g).connect(m); src.start(t0);
  }

  click() { this.tone(660, 0.06, { type: 'triangle', vol: 0.15 }); }
  diceRoll() { for (let i = 0; i < 7; i++) this.noise(0.04, { at: i * 0.07 + Math.random() * 0.02, freq: 2400 + Math.random() * 1500, q: 4, vol: 0.25 }); }
  coin(i = 0) { this.tone(1320, 0.09, { type: 'square', vol: 0.06, at: i * 0.05 }); this.tone(1760, 0.12, { type: 'square', vol: 0.05, at: i * 0.05 + 0.05 }); }
  combo(kind: 'pair' | 'straight' | 'triple') {
    const seq = kind === 'triple' ? [523, 659, 784, 1047, 1319] : kind === 'straight' ? [523, 659, 784, 1047] : [587, 880];
    seq.forEach((f, i) => this.tone(f, 0.22, { type: 'triangle', vol: 0.22, at: i * 0.07 }));
    if (kind === 'triple') this.noise(0.6, { at: 0.3, freq: 6000, q: 0.7, vol: 0.12 });
  }
  buy() { this.tone(440, 0.08, { type: 'triangle', vol: 0.2 }); this.tone(660, 0.12, { type: 'triangle', vol: 0.2, at: 0.06 }); }
  merge() { [523, 784, 1047, 1568].forEach((f, i) => this.tone(f, 0.25, { type: 'sine', vol: 0.22, at: i * 0.06 })); }
  sell() { this.tone(700, 0.1, { type: 'triangle', vol: 0.16, slide: 0.6 }); }
  error() { this.tone(180, 0.15, { type: 'sawtooth', vol: 0.1, slide: 0.7 }); }
  hit() { if (this.ok('hit', 45)) this.noise(0.05, { freq: 900, q: 1.5, vol: 0.12 }); }
  shoot() { if (this.ok('shoot', 60)) this.tone(900, 0.06, { type: 'square', vol: 0.04, slide: 0.5 }); }
  enemyDie() { if (this.ok('die', 40)) { this.tone(320, 0.12, { type: 'triangle', vol: 0.14, slide: 0.4 }); } }
  skill() { if (this.ok('skill', 80)) { this.noise(0.25, { freq: 3000, q: 0.8, vol: 0.12 }); this.tone(440, 0.3, { type: 'sine', vol: 0.12, slide: 2 }); } }
  baseHit() { this.tone(90, 0.35, { type: 'sine', vol: 0.45, slide: 0.5 }); this.noise(0.2, { freq: 300, q: 0.8, vol: 0.25 }); }
  waveStart() { this.tone(196, 0.5, { type: 'sawtooth', vol: 0.08, attack: 0.08 }); this.tone(294, 0.5, { type: 'sawtooth', vol: 0.06, at: 0.12, attack: 0.08 }); }
  waveClear() { [392, 523, 659].forEach((f, i) => this.tone(f, 0.25, { type: 'triangle', vol: 0.18, at: i * 0.09 })); }
  victory() { [523, 659, 784, 1047, 784, 1047].forEach((f, i) => this.tone(f, 0.3, { type: 'triangle', vol: 0.22, at: i * 0.13 })); }
  defeat() { [392, 330, 262, 196].forEach((f, i) => this.tone(f, 0.45, { type: 'sine', vol: 0.22, at: i * 0.2 })); }
}

export const sfx = new Sfx();
