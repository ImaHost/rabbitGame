// Lightweight FX for the prototype: acorn projectiles (game time), hit sparks, dust puffs, damage numbers,
// shield rings. Everything is driven by update(dt) so 2×/3× speed and frame-stepped captures stay in sync.
import Phaser from 'phaser';
import { FX_TEX } from '../ui/rig/art/fxTex';
import { RES } from '../ui/rig/art/paint';

const FONT_NUM = '"DD Serif", "Jua", "DD Sans", sans-serif';

interface Item {
  obj: Phaser.GameObjects.Image | Phaser.GameObjects.Text;
  t: number; dur: number;
  step(k: number, item: Item): void;
  done?: () => void;
  /** animate in real time (readable numbers at 3×) instead of game time */
  real?: boolean;
}

export class Fx {
  private items: Item[] = [];
  constructor(private scene: Phaser.Scene, private depth = 5000) {}

  update(dtGame: number, dtReal: number) {
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i];
      it.t += it.real ? dtReal : dtGame;
      const k = Math.min(1, it.t / it.dur);
      it.step(k, it);
      if (k >= 1) { it.obj.destroy(); this.items.splice(i, 1); it.done?.(); }
    }
  }

  clear() { for (const it of this.items) it.obj.destroy(); this.items = []; }

  /** Acorn lobbed on a shallow arc; `to()` is re-read every frame so it homes on a walking target. */
  acorn(from: { x: number; y: number }, to: () => { x: number; y: number }, flight: number, scale = 1, onHit?: () => void) {
    const img = this.scene.add.image(from.x, from.y, FX_TEX.acorn).setScale(scale / RES).setDepth(this.depth);
    const sx = from.x, sy = from.y;
    this.items.push({
      obj: img, t: 0, dur: flight, done: onHit,
      step: k => {
        const p = to();
        const arc = Math.min(40, Math.abs(p.x - sx) * 0.12);
        img.setPosition(sx + (p.x - sx) * k, sy + (p.y - sy) * k - Math.sin(Math.PI * k) * arc);
        img.setRotation(k * 9);
      },
    });
  }

  spark(x: number, y: number, color = 0xfff2c0, size = 46) {
    const img = this.scene.add.image(x, y, FX_TEX.spark).setTint(color).setDepth(this.depth + 1).setBlendMode(Phaser.BlendModes.ADD);
    const rot = Math.random() * 0.8;
    this.items.push({
      obj: img, t: 0, dur: 0.22,
      step: k => { img.setDisplaySize(size * (0.5 + k * 0.8), size * (0.5 + k * 0.8)).setRotation(rot + k * 0.6).setAlpha(1 - k * k); },
    });
  }

  puff(x: number, y: number, scale = 1, dur = 0.45) {
    for (const dx of [-1, 1]) {
      const img = this.scene.add.image(x + dx * 8 * scale, y, FX_TEX.puff).setDepth(this.depth - 1).setAlpha(0.9);
      this.items.push({
        obj: img, t: 0, dur,
        step: k => {
          const e = 1 - Math.pow(1 - k, 3);
          img.setPosition(x + dx * (8 + 26 * e) * scale, y - 6 * e * scale).setScale((0.55 + 0.5 * e) * scale / RES * 2).setAlpha(0.85 * (1 - k));
        },
      });
    }
  }

  ring(x: number, y: number, color: number, r = 60, dur = 0.5) {
    const img = this.scene.add.image(x, y, FX_TEX.ring).setTint(color).setDepth(this.depth).setBlendMode(Phaser.BlendModes.ADD);
    this.items.push({ obj: img, t: 0, dur, step: k => { img.setDisplaySize(r * 2 * (0.6 + 0.5 * k), r * 2 * (0.6 + 0.5 * k) * 0.75).setAlpha(1 - k); } });
  }

  glowBurst(x: number, y: number, color: number, r = 80, dur = 0.45) {
    const img = this.scene.add.image(x, y, FX_TEX.glow).setTint(color).setDepth(this.depth - 2).setBlendMode(Phaser.BlendModes.ADD);
    this.items.push({ obj: img, t: 0, dur, step: k => { img.setDisplaySize(r * 2 * (0.7 + 0.5 * k), r * 2 * (0.7 + 0.5 * k)).setAlpha(0.8 * (1 - k)); } });
  }

  number(x: number, y: number, text: string, o: { color?: string; size?: number; crit?: boolean } = {}) {
    const size = o.size ?? (o.crit ? 34 : 26);
    const t = this.scene.add.text(x, y, text, {
      fontFamily: FONT_NUM, fontSize: `${size}px`, color: o.color ?? '#fff6e2',
      stroke: '#3a2214', strokeThickness: o.crit ? 7 : 6,
    }).setOrigin(0.5, 1).setDepth(this.depth + 5);
    const dx = (Math.random() - 0.5) * 18;
    this.items.push({
      obj: t, t: 0, dur: 0.75, real: true,
      step: k => {
        const pop = k < 0.15 ? 0.6 + (k / 0.15) * 0.6 : 1.2 - Math.min(0.2, (k - 0.15) * 0.8);
        t.setScale(pop).setPosition(x + dx * k, y - 34 * (1 - Math.pow(1 - k, 2))).setAlpha(k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3);
      },
    });
  }

  /** Small image that pops up and floats (village heart on a base hit). */
  floatIcon(key: string, x: number, y: number, scale = 1) {
    const img = this.scene.add.image(x, y, key).setDepth(this.depth + 4);
    this.items.push({ obj: img, t: 0, dur: 0.9, real: true, step: k => { img.setScale((0.8 + 0.4 * Math.sin(Math.min(1, k * 3) * Math.PI / 2)) * scale / RES * 2).setPosition(x, y - 40 * k).setAlpha(1 - k * k); } });
  }
}
