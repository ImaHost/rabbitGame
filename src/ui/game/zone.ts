import Phaser from 'phaser';
import { ART } from '../../art';
import { ENEMY_BY_ID, LANES, wavePreview, type LanePreview, type LanePreviewItem, type RunSnapshot } from '../../game';
import { TXT, INK_STROKE, style, text } from '../theme';
import { slice } from '../widgets';
import { CAVE, CELL, FIELD, GATE, W, ZONE, fieldY } from './layout';

const ZONE_DEPTH = 8;
// v0.8 landscape: the approach rows are the strip x 1210..1600 in front of the dungeon gate.
// Prep: each lane shows its coming enemies as a row of chips (gate side → board side: chips, total, arrow).
const CHIP_W = 74, CHIP_H = 26, CHIP_GAP = 4, BOSS_H = 56;
const CHIPS_RIGHT = ZONE.x1 - 24;      // chips are laid out leftwards from here
const TOTAL_X = ZONE.x0 + 70;          // lane total
const ARROW_X = ZONE.x0 + 28;          // arrow pointing left, toward the board
const MAX_CHIPS = 3;

interface LaneGfx {
  arrow: Phaser.GameObjects.Image;
  glow: Phaser.GameObjects.Image;
  total: Phaser.GameObjects.Text;
  base: number;                     // resting alpha of the arrow for this wave
}

/** Approach strip + dungeon gate: per-lane preview of the coming wave (prep), spawn arrows (battle). */
export class EnemyZone {
  private chips: Phaser.GameObjects.Container;
  private caption: Phaser.GameObjects.Text;
  private lanes: LaneGfx[] = [];
  private preview: LanePreview[] = [];
  private sig = '';
  private mode: 'prep' | 'battle' | 'off' = 'off';
  private pressedLane = -1;
  private gateGlow: Phaser.GameObjects.Image;

  constructor(private scene: Phaser.Scene, private onLaneInfo: (lane: number, msg: string) => void) {
    const s = scene;
    // ---- where the enemies come from. Painted scene: the cave is in the picture, only a faint glow pulses
    // in its mouth. Otherwise draw a gate.
    const painted = s.textures.exists('wcsrc_bg_scene');
    this.gateGlow = s.add.image(painted ? CAVE.x : GATE.cx - 60, painted ? CAVE.y : GATE.cy, ART.fx2.glow).setTint(0x8a3cff).setBlendMode(Phaser.BlendModes.ADD)
      .setDisplaySize(painted ? 150 : 520, painted ? 170 : 760).setAlpha(0.18).setDepth(3);
    s.tweens.add({ targets: this.gateGlow, alpha: 0.38, duration: 1600, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    if (!painted) this.drawGate();
    this.caption = text(s, (ZONE.x0 + ZONE.x1) / 2, FIELD.y0 + 30, '', 18, TXT.honey, { bold: true, stroke: INK_STROKE, strokeThickness: 4 })
      .setDepth(ZONE_DEPTH + 1);
    this.chips = s.add.container(0, 0).setDepth(ZONE_DEPTH);
    for (let l = 0; l < LANES; l++) {
      const y = fieldY(l);
      const glow = s.add.image(ARROW_X + 2, y, ART.fx2.glow).setDisplaySize(64, 64).setTint(0xffa040)
        .setBlendMode(Phaser.BlendModes.ADD).setAlpha(0).setDepth(ZONE_DEPTH - 1);
      const arrow = s.add.image(ARROW_X, y, ART.ui.arrowDown).setDisplaySize(30, 42).setAngle(90).setAlpha(0).setDepth(ZONE_DEPTH);
      const total = text(s, TOTAL_X, y, '', 24, TXT.cream, { bold: true, stroke: INK_STROKE, strokeThickness: 5 }).setDepth(ZONE_DEPTH + 1);
      s.tweens.add({ targets: arrow, x: ARROW_X - 6, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.inOut', delay: l * 90 });
      this.lanes.push({ arrow, glow, total, base: 0 });
      // tap a lane → names toast (only when the press also started here, so drops don't trigger it)
      const hit = s.add.zone((ZONE.x0 + ZONE.x1) / 2, y, ZONE.x1 - ZONE.x0, CELL).setDepth(ZONE_DEPTH + 2);
      hit.setInteractive({ useHandCursor: true });
      hit.on('pointerdown', () => { this.pressedLane = l; });
      hit.on('pointerout', () => { if (this.pressedLane === l) this.pressedLane = -1; });
      hit.on('pointerup', () => {
        const was = this.pressedLane === l; this.pressedLane = -1;
        if (was) this.tapLane(l);
      });
    }
  }

  private drawGate() {
    const s = this.scene;
    if (s.textures.exists('wcsrc_gate_dungeon')) {
      // front-facing arch behind the enemies: they spawn inside the dark mouth and walk out
      const im = s.add.image(GATE.cx - 120, GATE.cy + 6, 'wcsrc_gate_dungeon').setDepth(3);
      im.setScale(650 / im.height);
      this.gateGlow.setPosition(im.x, im.y).setDisplaySize(380, 420).setDepth(4);
    } else {
      const g = s.add.graphics().setDepth(40);
      const x0 = GATE.x0, top = FIELD.y0 + 6, bot = FIELD.y1 - 4;
      g.fillStyle(0x4b4658, 1).fillRoundedRect(x0, top, W - x0 + 40, bot - top, { tl: 150, bl: 40, tr: 0, br: 0 } as any);
      g.fillStyle(0x625c72, 1).fillRoundedRect(x0 + 16, top + 14, W - x0, bot - top - 28, { tl: 130, bl: 30, tr: 0, br: 0 } as any);
      g.fillStyle(0x0d0a14, 1).fillRoundedRect(x0 + 46, top + 60, W - x0, bot - top - 96, { tl: 120, bl: 20, tr: 0, br: 0 } as any);
      // stone teeth along the top of the mouth, lanterns, vines
      g.fillStyle(0x7a7388, 1);
      for (let i = 0; i < 6; i++) g.fillTriangle(x0 + 70 + i * 44, top + 58, x0 + 110 + i * 44, top + 58, x0 + 90 + i * 44, top + 104);
      for (const ly of [top + 150, bot - 150]) {
        g.fillStyle(0x2a2030, 1).fillRoundedRect(x0 + 8, ly - 20, 30, 40, 6);
        g.fillStyle(0xffc65a, 1).fillRoundedRect(x0 + 13, ly - 14, 20, 28, 4);
        const lgw = s.add.image(x0 + 23, ly, ART.fx2.glow).setTint(0xffb040).setBlendMode(Phaser.BlendModes.ADD).setDisplaySize(130, 130).setAlpha(0.5).setDepth(41);
        s.tweens.add({ targets: lgw, alpha: 0.8, duration: 700 + Math.random() * 400, yoyo: true, repeat: -1 });
      }
      g.lineStyle(6, 0x2f4a2a, 0.9);
      for (let i = 0; i < 4; i++) { const vx = x0 + 30 + i * 70; g.beginPath(); g.moveTo(vx, top + 8); g.lineTo(vx + 14, top + 40 + i * 9); g.lineTo(vx - 6, top + 70 + i * 6); g.strokePath(); }
      // glowing eyes in the dark
      for (const [ex, ey] of [[x0 + 150, top + 250], [x0 + 230, top + 400]] as [number, number][]) {
        const e1 = s.add.ellipse(ex, ey, 12, 7, 0xff5a4a, 1).setDepth(41), e2 = s.add.ellipse(ex + 26, ey, 12, 7, 0xff5a4a, 1).setDepth(41);
        s.tweens.add({ targets: [e1, e2], alpha: 0, duration: 140, yoyo: true, repeat: -1, repeatDelay: 2600 + Math.random() * 2000 });
      }
    }
    text(s, GATE.cx - 120, FIELD.y0 + 24, '던전 입구', 20, '#e6dcff', { serif: true, stroke: '#1a1026', strokeThickness: 5 }).setDepth(42);
  }

  update(st: Readonly<RunSnapshot>) {
    const mode = st.phase === 'prep' ? 'prep' : st.phase === 'battle' ? 'battle' : 'off';
    const sig = `${st.stageId}|${st.wave}|${mode}`;
    if (sig === this.sig) return;
    const prevMode = this.mode;
    this.sig = sig; this.mode = mode;
    if (mode === 'prep') {
      this.preview = wavePreview(st.stageId, st.wave);
      this.build(st);
      return;
    }
    // battle: the chips fade out (enemies walk through the zone), arrows dim
    this.scene.tweens.killTweensOf([this.chips, this.caption]);
    if (mode === 'battle' && prevMode === 'prep') {
      this.scene.tweens.add({ targets: [this.chips, this.caption], alpha: 0, duration: 450 });
    } else {
      this.chips.setAlpha(0); this.caption.setAlpha(0);
    }
    for (const L of this.lanes) {
      this.scene.tweens.killTweensOf([L.glow, L.total]);
      L.arrow.setAlpha(mode === 'battle' && L.base > 0 ? 0.28 : 0);
      this.scene.tweens.add({ targets: [L.glow, L.total], alpha: 0, duration: 300 });
    }
  }

  /** Flash a lane's arrow when an enemy spawns there. */
  pulseLane(lane: number) {
    const L = this.lanes[lane];
    if (!L) return;
    this.scene.tweens.killTweensOf(L.glow);
    L.arrow.setAlpha(1);
    L.glow.setAlpha(0.8).setDisplaySize(84, 84);
    this.scene.tweens.add({ targets: this.gateGlow, scaleX: this.gateGlow.scaleX * 1.12, duration: 120, yoyo: true });
    this.scene.tweens.add({ targets: L.glow, alpha: 0, displayWidth: 64, displayHeight: 64, duration: 600 });
    this.scene.tweens.add({ targets: L.arrow, alpha: 0.28, duration: 600, delay: 100 });
  }

  private build(st: Readonly<RunSnapshot>) {
    const s = this.scene;
    this.scene.tweens.killTweensOf(this.chips.list);
    this.chips.removeAll(true);
    const maxTotal = Math.max(1, ...this.preview.map(p => p.total));
    const sum = this.preview.reduce((a, p) => a + p.total, 0);
    this.caption.setText(`다음 웨이브 · 적 ${sum}`);
    this.preview.forEach((lp, lane) => {
      const L = this.lanes[lane];
      const has = lp.total > 0;
      const ratio = lp.total / maxTotal;
      L.base = has ? 0.55 + 0.45 * ratio : 0;
      L.total.setText(has ? `${lp.total}` : '');
      this.scene.tweens.killTweensOf([L.glow, L.total]);
      L.arrow.setAlpha(L.base);
      L.total.setAlpha(has ? 1 : 0);
      L.glow.setAlpha(has ? 0.12 + 0.4 * ratio : 0).setDisplaySize(48 + 28 * ratio, 48 + 28 * ratio);
      if (has) this.buildLaneChips(lane, lp);
    });
    this.chips.setAlpha(0);
    this.caption.setAlpha(0);
    s.tweens.add({ targets: [this.chips, this.caption], alpha: 1, duration: 350 });
    void st;
  }

  private buildLaneChips(lane: number, lp: LanePreview) {
    const y = fieldY(lane);
    // entries (gate side → board side): boss chip or up to 3 chips; extra types share a compact two-entry chip
    type Row = { boss: LanePreviewItem } | { one: LanePreviewItem } | { multi: LanePreviewItem[]; more: boolean };
    const bosses = lp.items.filter(i => i.boss), rest = lp.items.filter(i => !i.boss);
    const rows: Row[] = bosses.slice(0, 1).map(b => ({ boss: b }));
    const free = bosses.length ? 2 : MAX_CHIPS;
    if (rest.length <= free) rest.forEach(it => rows.push({ one: it }));
    else {
      rest.slice(0, free - 1).forEach(it => rows.push({ one: it }));
      const tail = rest.slice(free - 1);
      rows.push({ multi: tail.slice(0, 2), more: tail.length > 2 });
    }
    let right = CHIPS_RIGHT;
    for (const r of rows) {
      const w = 'boss' in r ? CHIP_W + 4 : CHIP_W;
      const cx = right - w / 2;
      this.chips.add('boss' in r ? this.bossChip(cx, y, r.boss) : 'one' in r ? this.chip(cx, y, r.one) : this.multiChip(cx, y, r.multi, r.more));
      right -= w + CHIP_GAP;
    }
  }

  private chip(x: number, cy: number, it: LanePreviewItem): Phaser.GameObjects.Container {
    const s = this.scene;
    const c = s.add.container(x, cy);
    c.add(slice(s, 0, 0, CHIP_W, CHIP_H, it.elite ? 'chipElite' : 'chip'));
    c.add(s.add.image(-CHIP_W / 2 + 17, -1, ART.enemy(it.enemyId)).setDisplaySize(32, 32));
    c.add(s.add.text(8, 0, `×${it.count}`, style(16, it.elite ? '#6a3a0e' : TXT.main, { bold: true })).setOrigin(0.5));
    if (it.elite) c.add(s.add.image(-CHIP_W / 2 + 6, -CHIP_H / 2 + 2, ART.icon2.crown).setDisplaySize(18, 18));
    return c;
  }

  private bossChip(x: number, cy: number, it: LanePreviewItem): Phaser.GameObjects.Container {
    const s = this.scene;
    const c = s.add.container(x, cy);
    const glow = s.add.image(0, 0, ART.fx2.glow).setTint(0xff4050).setBlendMode(Phaser.BlendModes.ADD).setDisplaySize(120, 90).setAlpha(0.25);
    s.tweens.add({ targets: glow, alpha: 0.65, duration: 950, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    c.add(glow);
    c.add(slice(s, 0, 0, CHIP_W + 4, BOSS_H, 'chipBoss'));
    c.add(s.add.image(0, -8, ART.enemy(it.enemyId)).setDisplaySize(58, 58));
    c.add(s.add.text(0, BOSS_H / 2 - 9, it.count > 1 ? `보스 ×${it.count}` : '보스', style(14, '#ffffff', { bold: true, stroke: '#5a1420', strokeThickness: 4 })).setOrigin(0.5));
    return c;
  }

  /** Two smaller entries side by side (+ "…" when even more types follow). */
  private multiChip(x: number, cy: number, items: LanePreviewItem[], more: boolean): Phaser.GameObjects.Container {
    const s = this.scene;
    const c = s.add.container(x, cy);
    c.add(slice(s, 0, 0, CHIP_W, CHIP_H, items.some(i => i.elite) ? 'chipElite' : 'chip'));
    items.forEach((it, i) => {
      const ex = items.length === 1 ? -10 : more ? (i === 0 ? -21 : 7) : (i === 0 ? -19 : 13);
      c.add(s.add.image(ex - 7, -1, ART.enemy(it.enemyId)).setDisplaySize(24, 24));
      c.add(s.add.text(ex + 4, 0, `×${it.count}`, style(13, TXT.main, { bold: true })).setOrigin(0, 0.5));
    });
    if (more) c.add(s.add.text(CHIP_W / 2 - 2, 2, '…', style(14, TXT.gold, { bold: true })).setOrigin(1, 0.5));
    return c;
  }

  private tapLane(lane: number) {
    if (this.mode !== 'prep') return;
    const lp = this.preview[lane];
    if (!lp || lp.total === 0) { this.onLaneInfo(lane, `${lane + 1}번 길: 적 없음`); return; }
    const parts = lp.items.map(it => {
      const name = ENEMY_BY_ID[it.enemyId]?.name ?? it.enemyId;
      if (it.boss) return `보스 ${name}${it.count > 1 ? ` ×${it.count}` : ''}`;
      return `${it.elite ? '엘리트 ' : ''}${name} ×${it.count}`;
    });
    this.onLaneInfo(lane, parts.join(' · '));
  }
}
