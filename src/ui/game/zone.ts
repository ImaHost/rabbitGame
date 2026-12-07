import Phaser from 'phaser';
import { ART } from '../../art';
import { ENEMY_BY_ID, LANES, wavePreview, type LanePreview, type LanePreviewItem, type RunSnapshot } from '../../game';
import { TXT, INK_STROKE, style, text } from '../theme';
import { slice } from '../widgets';
import { CELL, ZONE, laneX } from './layout';

const ZONE_DEPTH = 8;
// v0.6: 3 approach rows (ZONE y 56..296). Monsters step out of the forest gaps at y≈64.
// Prep: the preview hangs from the top approach row (caption on the sky band, chips stacked top-down),
// the lane total and a bobbing arrow sit below it, pointing down the lane toward the board.
const CHIP_W = 74, CHIP_H = 24, CHIP_GAP = 2, BOSS_H = 52;
const CAPTION_Y = ZONE.y0 + 10;     // on the sunset sky band
const CHIPS_TOP = ZONE.y0 + 22;     // chips stack downwards from here (top approach row)
const TOTAL_Y = ZONE.y0 + 118;      // lane total
const ARROW_Y = ZONE.y0 + 146;      // arrow center (middle approach row)
const MAX_CHIPS = 3;

interface LaneGfx {
  arrow: Phaser.GameObjects.Image;
  glow: Phaser.GameObjects.Image;
  total: Phaser.GameObjects.Text;
  base: number;                     // resting alpha of the arrow for this wave
}

/** Enemy zone above the board: per-lane preview of the coming wave (prep), spawn arrows (battle). */
export class EnemyZone {
  private chips: Phaser.GameObjects.Container;
  private caption: Phaser.GameObjects.Text;
  private lanes: LaneGfx[] = [];
  private preview: LanePreview[] = [];
  private sig = '';
  private mode: 'prep' | 'battle' | 'off' = 'off';
  private pressedLane = -1;

  constructor(private scene: Phaser.Scene, private onLaneInfo: (lane: number, msg: string) => void) {
    const s = scene;
    s.add.image(ZONE.x0, ZONE.y0, ART.bg.enemyZone).setOrigin(0).setDisplaySize(ZONE.x1 - ZONE.x0, ZONE.y1 - ZONE.y0).setDepth(1);
    // (v3: the trees in bg_enemy_zone separate the lanes; no drawn separators)
    this.caption = text(s, (ZONE.x0 + ZONE.x1) / 2, CAPTION_Y, '', 15, TXT.honey, { bold: true, stroke: INK_STROKE, strokeThickness: 4 })
      .setDepth(ZONE_DEPTH + 1);
    this.chips = s.add.container(0, 0).setDepth(ZONE_DEPTH);
    for (let l = 0; l < LANES; l++) {
      const x = laneX(l);
      const glow = s.add.image(x, ARROW_Y - 2, ART.fx2.glow).setDisplaySize(64, 64).setTint(0xffa040)
        .setBlendMode(Phaser.BlendModes.ADD).setAlpha(0).setDepth(ZONE_DEPTH - 1);
      const arrow = s.add.image(x, ARROW_Y, ART.ui.arrowDown).setDisplaySize(24, 34).setAlpha(0).setDepth(ZONE_DEPTH);
      const total = text(s, x, TOTAL_Y, '', 18, TXT.cream, { bold: true, stroke: INK_STROKE, strokeThickness: 4 }).setDepth(ZONE_DEPTH + 1);
      s.tweens.add({ targets: arrow, y: ARROW_Y + 4, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.inOut', delay: l * 90 });
      this.lanes.push({ arrow, glow, total, base: 0 });
      // tap a lane → names toast (only when the press also started here, so drops don't trigger it)
      const hit = s.add.zone(x, (ZONE.y0 + ZONE.y1) / 2, CELL, ZONE.y1 - ZONE.y0).setDepth(ZONE_DEPTH + 2);
      hit.setInteractive({ useHandCursor: true });
      hit.on('pointerdown', () => { this.pressedLane = l; });
      hit.on('pointerout', () => { if (this.pressedLane === l) this.pressedLane = -1; });
      hit.on('pointerup', () => {
        const was = this.pressedLane === l; this.pressedLane = -1;
        if (was) this.tapLane(l);
      });
    }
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
    const x = laneX(lane);
    // rows (top → bottom): boss chip (≈2 rows) or up to 3 rows; extra types share a compact two-entry chip
    type Row = { boss: LanePreviewItem } | { one: LanePreviewItem } | { multi: LanePreviewItem[]; more: boolean };
    const bosses = lp.items.filter(i => i.boss), rest = lp.items.filter(i => !i.boss);
    const rows: Row[] = bosses.slice(0, 1).map(b => ({ boss: b }));
    const free = bosses.length ? 1 : MAX_CHIPS;
    if (rest.length <= free) rest.forEach(it => rows.push({ one: it }));
    else {
      rest.slice(0, free - 1).forEach(it => rows.push({ one: it }));
      const tail = rest.slice(free - 1);
      rows.push({ multi: tail.slice(0, 2), more: tail.length > 2 });
    }
    // stack top-down from the top approach row (where the monsters will step out)
    let top = CHIPS_TOP;
    for (const r of rows) {
      const h = 'boss' in r ? BOSS_H : CHIP_H;
      const cy = top + h / 2;
      this.chips.add('boss' in r ? this.bossChip(x, cy, r.boss) : 'one' in r ? this.chip(x, cy, r.one) : this.multiChip(x, cy, r.multi, r.more));
      top += h + CHIP_GAP;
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
