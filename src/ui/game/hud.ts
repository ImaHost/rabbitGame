import Phaser from 'phaser';
import { ART } from '../../art';
import { COMBO_LABEL, ITEM_BY_ID, RARITY_LABEL, RELIC_BY_ID, SYNERGIES, SYNERGY_BY_ID, UNIT_BY_ID, UNITS, LANES, ROWS, synergyOfOrigin, synergyOfRole, type ComboKind, type ItemDef, type ItemInstance, type ItemOffer, type RunSnapshot, type ShopOffer, type SynergyId } from '../../game';
import { COL, COMBO_COL, SHOP_RARITY_COLOR, TXT, INK_STROKE, bright, deepen, hexStr, style, text } from '../theme';
import { Bar, Button, panel, rule, slice } from '../widgets';
import { ACTION, BAG, BASE, BENCH, BENCH_X, BOARD, BW, BX, CELL, CELL_W, DICE, FIELD, HUD_MARGIN, ITEM_CARD, LANE_Y0, LEFT, RIGHT, SHOP, SHOP_BTN, SHOP_CARD, TOP, W, ZONE, bagSlots, benchSlots, fieldY, shopCardX, shopCardY } from './layout';
import type { Fx } from './fx';
import { DICE_BATTLE_ATK_PER_PIP } from '../../game/constants';
import { START_PERK_LABEL, type StartPerkId } from '../../game';

export interface HudActions {
  rollDice(): void;
  rerollDie(i: number): void;
  channelDie(i: number): boolean;
  buy(slot: number): void;
  toggleLock(slot: number): void;
  rerollShop(): void;
  levelUp(): void;
  showOdds(): void;
  startBattle(): void;
  toggleSpeed(): void;
  relicInfo(id: string): void;
  openGuide(): void;
  buyItem(): void;
  toggleItemLock(): void;
  itemInfo(defId: string, x: number, y: number): void;
}

const HUD_DEPTH = 200;

/** Small wooden sign with a rounded heading (side-column titles). */
function sign(s: Phaser.Scene, cx: number, cy: number, w: number, label: string, icon?: string) {
  slice(s, cx, cy, w, 38, 'dark').setDepth(6);
  const t = text(s, cx, cy - 2, label, 20, TXT.cream, { serif: true, stroke: INK_STROKE, strokeThickness: 4 }).setDepth(6);
  if (icon) {
    const im = s.add.image(0, cy - 2, icon).setDisplaySize(28, 28).setDepth(6);
    const tw = 28 + 6 + t.width;
    im.setX(cx - tw / 2 + 14); t.setX(cx - tw / 2 + 34 + t.width / 2);
  }
  return t;
}

/** Short Korean stat line for an item (shop card, bag tooltip, unit info). */
export function itemStatText(def: ItemDef | undefined, sep = ' · ', compact = false): string {
  if (!def) return '';
  const st = def.stats, out: string[] = [];
  if (st.atkPct) out.push(`${compact ? '공격' : '공격력'} +${st.atkPct}%`);
  if (st.hpPct) out.push(`체력 +${st.hpPct}%`);
  if (st.aspdPct) out.push(`${compact ? '공속' : '공격 속도'} +${st.aspdPct}%`);
  if (st.manaPct) out.push(`마나 +${st.manaPct}%`);
  if (st.crit) out.push(`${compact ? '치명' : '치명타'} +${Math.round(st.crit * 100)}%`);
  if (st.block) out.push(`저지 +${st.block}`);
  if (st.reflectPct) out.push(`반사 ${st.reflectPct}%`);
  if (st.slowOnHit) out.push(`${compact ? '' : '타격 시 '}둔화 ${Math.round(st.slowOnHit * 100)}%`);
  return out.join(sep);
}
/** Tier accent colors (1 leaf, 2 sky, 3 honey). */
export const ITEM_TIER_COL: Record<number, number> = { 1: 0x7ac85a, 2: 0x5fb4e8, 3: 0xf3b42a };
export const ITEM_TIER_LABEL: Record<number, string> = { 1: '기본', 2: '고급', 3: '희귀' };

const SIGN_Y = TOP.y1 / 2;
const RESOURCE_WIDTH = 176;
const GOLD_ICON_X = W / 2 - 26;

// ---------------------------------------------------------------- top bar
export class TopBar {
  private wave: Phaser.GameObjects.Text;
  private tag: Phaser.GameObjects.Container;
  private tagBgs: { boss: Phaser.GameObjects.NineSlice; elite: Phaser.GameObjects.NineSlice };
  private tagText: Phaser.GameObjects.Text;
  private hp: Phaser.GameObjects.Text;
  private gold: Phaser.GameObjects.Text;
  private shards: Phaser.GameObjects.Text;
  private last = { gold: -1, hp: -1, shards: -1, wave: -1, kind: '' };
  private goldHoldUntil = 0;
  /** Delay the gold counter (so dice coins can fly in before the number changes). */
  holdGold(ms: number) { this.goldHoldUntil = Math.max(this.goldHoldUntil, this.scene.time.now + ms); }
  get goldIconPos() { return { x: GOLD_ICON_X, y: SIGN_Y }; }

  constructor(private scene: Phaser.Scene, private fx: Fx) {
    const s = scene;
    slice(s, HUD_MARGIN + 160, SIGN_Y, 320, 48, 'panel').setDepth(HUD_DEPTH);
    slice(s, W / 2, SIGN_Y, RESOURCE_WIDTH * 3, 48, 'panel').setDepth(HUD_DEPTH);
    this.wave = text(s, HUD_MARGIN + 22, SIGN_Y - 1, '', 26, TXT.main, { serif: true }).setOrigin(0, 0.5).setDepth(HUD_DEPTH + 1);
    this.tagText = text(s, 0, 0, '', 20, TXT.dark, { bold: true });
    this.tagBgs = { boss: slice(s, 0, 0, 64, 28, 'chipBoss'), elite: slice(s, 0, 0, 64, 28, 'chipElite') };
    this.tag = s.add.container(0, SIGN_Y - 1, [this.tagBgs.boss, this.tagBgs.elite, this.tagText]).setDepth(HUD_DEPTH + 1);
    const item = (x: number, icon: string) => {
      s.add.image(x, SIGN_Y, icon).setDisplaySize(30, 30).setDepth(HUD_DEPTH + 1);
      return text(s, x + 22, SIGN_Y - 1, '', 25, TXT.main, { bold: true }).setOrigin(0, 0.5).setDepth(HUD_DEPTH + 1);
    };
    this.hp = item(GOLD_ICON_X - RESOURCE_WIDTH, ART.icon.heart);
    this.gold = item(GOLD_ICON_X, ART.icon.gold);
    this.shards = item(GOLD_ICON_X + RESOURCE_WIDTH, ART.icon.shard);
  }

  update(st: Readonly<RunSnapshot>) {
    const L = this.last;
    if (st.wave !== L.wave || st.waveKind !== L.kind) {
      this.wave.setText(`웨이브 ${st.wave}/${st.totalWaves}`);
      const kind = st.waveKind;
      this.tag.setVisible(kind !== 'normal');
      if (kind !== 'normal') {
        this.tagText.setText(kind === 'boss' ? '보스' : '엘리트');
        const w = this.tagText.width + 24;
        this.tagBgs.boss.setVisible(kind === 'boss').setSize(w, 28);
        this.tagBgs.elite.setVisible(kind === 'elite').setSize(w, 28);
        this.tag.setX(this.wave.x + this.wave.width + 12 + w / 2);
      }
      L.wave = st.wave; L.kind = kind;
    }
    if (st.baseHp !== L.hp) {
      if (L.hp >= 0 && st.baseHp < L.hp) this.scene.tweens.add({ targets: this.hp, scale: 1.15, duration: 90, yoyo: true });
      this.hp.setText(`${Math.max(0, st.baseHp)}/${st.baseHpMax}`);
      L.hp = st.baseHp;
    }
    if (st.gold !== L.gold && this.scene.time.now >= this.goldHoldUntil) {
      if (L.gold >= 0) {
        const d = st.gold - L.gold;
        this.fx.floatText(this.gold.x + this.gold.width + 22, 42, (d > 0 ? '+' : '') + d, d > 0 ? TXT.gold : TXT.bad, 20, 24, 700);
        this.scene.tweens.add({ targets: this.gold, scale: 1.12, duration: 90, yoyo: true });
      }
      this.gold.setText(`${st.gold}`);
      L.gold = st.gold;
    }
    if (st.shardsEarned !== L.shards) {
      this.shards.setText(`${st.shardsEarned}`);
      L.shards = st.shardsEarned;
    }
  }
}

// ---------------------------------------------------------------- board frame / side columns / base strip / panels
const RELIC_WAVES = [5, 10, 15];

export class FieldFrame {
  private deploy: Phaser.GameObjects.Text;
  readonly synergy: SynergyPanel;
  readonly bag: BagPanel;
  private relicLayer: Phaser.GameObjects.Container;
  private relicTitle: Phaser.GameObjects.Text;
  private relicSig = '__init__';
  private baseBar: Bar;
  private baseText: Phaser.GameObjects.Text;
  private baseFlash: Phaser.GameObjects.Rectangle;
  private village!: Phaser.GameObjects.Container;
  private villageGlow!: Phaser.GameObjects.Image;
  private hpFrac = 1;
  private painted = false;
  private cellMarks!: Phaser.GameObjects.Graphics;
  private hurt!: Phaser.GameObjects.Image;
  readonly guideBtn: Button;
  private guideHint: Phaser.Tweens.Tween | null = null;

  constructor(private scene: Phaser.Scene, private actions: HudActions) {
    const s = scene;
    // ---- battlefield. With the painted scene (bg-scene: village, fence, cave and meadow in ONE picture)
    // nothing else is drawn on the ground except small flower marks on the deploy cells.
    const fh = FIELD.y1 - FIELD.y0;
    this.painted = s.textures.exists('wcsrc_bg_scene');
    if (this.painted) s.add.image(0, 0, 'wcsrc_bg_scene').setOrigin(0).setDisplaySize(W, FIELD.y1).setDepth(0);
    else if (s.textures.exists('wcsrc_bg_field')) s.add.image(0, FIELD.y0, 'wcsrc_bg_field').setOrigin(0).setDisplaySize(W, fh).setDepth(0);
    else { const g0 = s.add.graphics().setDepth(0); g0.fillGradientStyle(0xa9d27a, 0xa9d27a, 0x86bd5c, 0x86bd5c, 1).fillRect(0, 0, W, FIELD.y1); }
    // flower marks: one small flower per deploy cell (shown in prep, nearly gone in battle)
    this.cellMarks = s.add.graphics().setDepth(2);
    for (let l = 0; l < LANES; l++) for (let r = 0; r < ROWS; r++) {
      const cx = BOARD.x0 + (r + 0.5) * CELL_W, cy = fieldY(l) + 34;
      this.cellMarks.fillStyle(0xffffff, 0.75);
      for (let k = 0; k < 5; k++) this.cellMarks.fillCircle(cx + Math.cos(k * 1.2566) * 5, cy + Math.sin(k * 1.2566) * 3.2, 3);
      this.cellMarks.fillStyle(0xf5d98d, 1).fillCircle(cx, cy, 2.4);
    }

    // ---- village (base) on the left: a round little village behind a picket fence
    this.village = s.add.container(BASE.cx, BASE.cy).setDepth(4);
    if (this.painted) {
      // the village is part of the painting
    } else if (s.textures.exists('wcsrc_base_village')) {
      const im = s.add.image(0, 0, 'wcsrc_base_village');
      im.setScale(Math.min(270 / im.width, 330 / im.height));
      this.village.add(im);
    } else {
      const put = (id: string, x: number, y: number, sc: number) => this.village.add(s.add.image(x, y, ART.building(id, 3)).setScale(sc));
      put('library', -62, -120, 0.5); put('bunnySchool', 62, -112, 0.5);
      put('townHall', 0, -8, 0.78);
      put('carrotBarn', -70, 130, 0.52); put('market', 66, 136, 0.52);
    }
    this.villageGlow = s.add.image(BASE.cx, BASE.cy, ART.fx2.glow).setTint(0xff7a3a).setBlendMode(Phaser.BlendModes.ADD).setDisplaySize(560, 380).setAlpha(0).setDepth(3);
    if (!this.painted) {
      const fence = s.add.graphics().setDepth(5);
      for (let y = FIELD.y0 + 30; y < FIELD.y1 - 8; y += 24) {
        fence.fillStyle(0x4a2c1a, 1).fillRoundedRect(BASE.fenceX - 9, y - 1, 18, 22, 5);
        fence.fillStyle(0xf2dcb0, 1).fillRoundedRect(BASE.fenceX - 7, y + 1, 14, 18, 4);
      }
    }
    // HP plate under the village
    const barY = FIELD.y1 - 30;
    const plate = s.add.graphics().setDepth(6);
    void plate;
    slice(s, 128, barY, 236, 46, 'panel').setDepth(6);
    text(s, 46, barY - 1, '마을', 20, TXT.main, { serif: true }).setDepth(6);
    // red haze over the village that grows as it is hurt
    this.hurt = s.add.image(BASE.cx, BASE.cy, ART.fx2.glow).setTint(0xe9897c).setDisplaySize(760, 520).setAlpha(0).setDepth(3);
    this.baseBar = new Bar(s, 80, barY, 96, 14, COL.crimson, 0x3a2214);
    this.baseBar.back.setDepth(7).setStrokeStyle(2, 0xb98758, 1); this.baseBar.fill.setDepth(7);
    this.baseText = text(s, 184, barY, '', 20, TXT.main, { bold: true }).setOrigin(0, 0.5).setDepth(6);
    this.baseFlash = s.add.rectangle(0, 0, BASE.x1, 420, 0xe9897c, 1).setOrigin(0).setDepth(250).setAlpha(0);
    s.time.addEvent({ delay: 260, loop: true, callback: () => this.smoke() });

    // ---- bottom strip backdrop
    const wood = s.add.graphics().setDepth(4);
    wood.fillGradientStyle(0xe9dcb8, 0xe9dcb8, 0xdccba0, 0xdccba0, 1).fillRect(0, FIELD.y1, W, 1080 - FIELD.y1);
    wood.fillStyle(0xb98758, 1).fillRect(0, FIELD.y1, W, 4);
    wood.fillStyle(0xffffff, 0.35).fillRect(0, FIELD.y1 + 4, W, 2);

    // left block: deploy count, 족보 guide, synergies
    panel(s, LEFT.x0, LEFT.y0, LEFT.x1 - LEFT.x0, LEFT.y1 - LEFT.y0).setDepth(5);
    text(s, LEFT.x0 + 50, LEFT.y0 + 36, '배치', 20, TXT.dim, { bold: true }).setDepth(6);
    this.deploy = text(s, LEFT.x0 + 120, LEFT.y0 + 36, '', 30, TXT.main, { bold: true }).setDepth(6);
    text(s, (LEFT.x0 + LEFT.x1) / 2, LEFT.y0 + 36, '시너지', 22, TXT.main, { serif: true }).setDepth(6);
    this.synergy = new SynergyPanel(s);
    this.guideBtn = new Button(s, LEFT.x1 - 96, LEFT.y0 + 36, 164, 50, '족보', {
      skin: 'arcane', fontSize: 22, serif: true, icon: ART.die(5), iconSize: 32,
      onClick: () => actions.openGuide(),
    }).setDepth(HUD_DEPTH - 10);

    // right block: relics (3 slots, one per relic wave) + bag
    panel(s, RIGHT.x0, RIGHT.y0, RIGHT.x1 - RIGHT.x0, RIGHT.y1 - RIGHT.y0).setDepth(5);
    this.relicTitle = text(s, RIGHT.cx, RIGHT.y0 + 36, '유물', 22, TXT.main, { serif: true }).setDepth(6);
    this.relicLayer = s.add.container(0, 0).setDepth(6);
    this.bag = new BagPanel(s, actions);

    // dice tray / bench / shop panels (centre block)
    for (const row of [DICE, BENCH, SHOP]) {
      panel(s, BX, row.y0, BW, row.y1 - row.y0).setDepth(5);
    }
  }

  /** Smoke / embers over the village: more as its HP drops (so it visibly suffers). */
  private smoke() {
    const f = this.hpFrac;
    const lvl = f < 0.25 ? 3 : f < 0.5 ? 2 : f < 0.75 ? 1 : 0;
    this.villageGlow.setAlpha(lvl >= 2 ? 0.18 + 0.12 * lvl + Math.random() * 0.08 : 0);
    const spots = [[-170, -60], [40, -110], [190, -130]];
    for (let i = 0; i < lvl; i++) {
      const [ox, oy] = spots[i];
      const p = this.scene.add.image(BASE.cx + ox + (Math.random() - 0.5) * 16, BASE.cy + oy, 'uix_dot').setTint(lvl >= 3 && Math.random() < 0.4 ? 0xff8a3a : 0x5a5058)
        .setDisplaySize(26, 26).setAlpha(0.75).setDepth(7);
      this.scene.tweens.add({ targets: p, y: p.y - 90 - Math.random() * 40, x: p.x + 20 + Math.random() * 30, alpha: 0, displayWidth: 70, displayHeight: 70, duration: 1500, onComplete: () => p.destroy() });
    }
  }

  /** Gentle pulse on the 족보 button until the guide has been opened once. */
  hintGuide(on: boolean) {
    if (on && !this.guideHint) {
      this.guideHint = this.scene.tweens.add({ targets: this.guideBtn, scale: 1.06, duration: 650, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    } else if (!on && this.guideHint) {
      this.guideHint.stop(); this.guideHint = null; this.guideBtn.setScale(1);
    }
  }

  baseHit(lane: number) {
    this.scene.tweens.killTweensOf(this.baseFlash);
    this.baseFlash.setAlpha(0.5);
    // the village jolts and a plank of the fence splinters where the enemy broke through
    this.scene.tweens.killTweensOf(this.village);
    this.village.setPosition(BASE.cx, BASE.cy).setAngle(0);
    this.scene.tweens.add({ targets: this.village, x: BASE.cx - 10, angle: -3, duration: 55, yoyo: true, repeat: 3, onComplete: () => this.village.setPosition(BASE.cx, BASE.cy).setAngle(0) });
    for (let i = 0; i < 5; i++) {
      const c = this.scene.add.rectangle(BASE.fenceX, fieldY(lane), 6, 16, 0xf2dcb0, 1).setStrokeStyle(1, 0x4a2c1a, 1).setDepth(260).setAngle(Math.random() * 180);
      this.scene.tweens.add({ targets: c, x: c.x - 40 - Math.random() * 70, y: c.y - 50 + Math.random() * 100, angle: c.angle + 300, alpha: 0, duration: 520, ease: 'Quad.out', onComplete: () => c.destroy() });
    }
    this.scene.tweens.add({ targets: this.baseFlash, alpha: 0, duration: 450, ease: 'Quad.in' });
  }

  showStartPerk(id: StartPerkId | null) {
    if (!id) return;
    this.relicTitle.setX(RIGHT.x0 + 32).setOrigin(0, 0.5);
    text(this.scene, RIGHT.x1 - 32, RIGHT.y0 + 36, `출발 준비 · ${START_PERK_LABEL[id].name}`,
      22, TXT.goldDeep, { bold: true }).setOrigin(1, 0.5).setDepth(6);
  }

  update(st: Readonly<RunSnapshot>) {
    const onBoard = st.units.filter(u => u.pos.kind === 'board').length;
    const s = `${onBoard}/${st.deployCap}`;
    if (this.deploy.text !== s) {
      this.deploy.setText(s);
      this.deploy.setColor(onBoard >= st.deployCap ? TXT.gold : TXT.main);
    }
    this.synergy.update(st);
    this.bag.update(st);
    this.hpFrac = st.baseHpMax > 0 ? Math.max(0, st.baseHp) / st.baseHpMax : 0;
    this.baseBar.set(this.hpFrac);
    this.village.setAlpha(1);
    (this.village.list as Phaser.GameObjects.Image[]).forEach(im => this.hpFrac < 0.25 ? im.setTint(0xc9a79a) : im.clearTint());
    this.hurt.setAlpha(Math.min(0.55, (1 - this.hpFrac) * 0.7));
    this.cellMarks.setAlpha(st.phase === 'prep' ? 0.8 : 0.25);
    const b = `${Math.max(0, st.baseHp)}/${st.baseHpMax}`;
    if (this.baseText.text !== b) this.baseText.setText(b);
    const sig = st.relics.join(',');
    if (sig !== this.relicSig) {
      const prevN = this.relicSig === '__init__' ? st.relics.length : this.relicSig.split(',').filter(Boolean).length;
      this.relicSig = sig;
      this.relicLayer.removeAll(true);
      const n = Math.max(3, st.relics.length);
      const step = n > 5 ? 54 : 70, size = n > 5 ? 44 : 54;
      for (let i = 0; i < n; i++) {
        const x = RIGHT.cx + (i - (n - 1) / 2) * step, y = RIGHT.y0 + 84;
        const id = st.relics[i];
        if (!id) {
          const slot = this.scene.add.circle(x, y, size / 2, 0x3a2214, 0.35).setStrokeStyle(2, 0xfff1d6, 0.5);
          const lbl = this.scene.add.text(x, y, `${RELIC_WAVES[i] ?? ''}`, style(20, TXT.cream, { bold: true, stroke: INK_STROKE, strokeThickness: 3 })).setOrigin(0.5).setAlpha(0.85);
          this.relicLayer.add([slot, lbl]);
          continue;
        }
        const ring = this.scene.add.image(x, y, ART.relic(id)).setDisplaySize(size + 8, size + 8);
        ring.setInteractive({ useHandCursor: true });
        ring.on('pointerup', () => this.actions.relicInfo(id));
        this.relicLayer.add(ring);
        if (i >= prevN) { const sc = ring.scale; ring.setScale(0); this.scene.tweens.add({ targets: ring, scale: sc, duration: 300, ease: 'Back.out' }); }
      }
      const r = st.relics.length ? '' : '5·10·15 웨이브 보상';
      this.relicLayer.add(this.scene.add.text(RIGHT.cx, RIGHT.y0 + 128, r || '눌러서 효과 보기', style(20, TXT.cream, { bold: true, align: 'center', stroke: INK_STROKE, strokeThickness: 3 })).setOrigin(0.5));
      void RELIC_BY_ID;
    }
  }
}

// ---------------------------------------------------------------- synergy column (left)
const SYN_H = 56;
const SYN_GROUPS = [
  { title: '직업', origins: false, cols: 3, width: 174, y: LEFT.y0 + 74 },
  { title: '출신', origins: true, cols: 4, width: 130, y: LEFT.y0 + 248 },
];

export class SynergyPanel {
  private rows = new Map<SynergyId, { bg: Phaser.GameObjects.Rectangle; gem: Phaser.GameObjects.Arc; name: Phaser.GameObjects.Text; count: Phaser.GameObjects.Text; pips: Phaser.GameObjects.Arc[]; glow: Phaser.GameObjects.Rectangle }>();
  private last = '';
  private tip: Phaser.GameObjects.Container | null = null;

  constructor(private scene: Phaser.Scene) {
    const s = scene;
    for (const { title, origins, cols, width, y: titleY } of SYN_GROUPS) {
      const cx = (LEFT.x0 + LEFT.x1) / 2;
      const stride = width + 10;
      const x0 = cx - (cols - 1) * stride / 2;
      text(s, x0 - width / 2, titleY, title, 20, TXT.main, { serif: true }).setOrigin(0, 0.5).setDepth(6);
      SYNERGIES.filter(def => Boolean(def.origins?.length) === origins).forEach((def, i) => {
        const x = x0 + (i % cols) * stride;
        const y = titleY + 44 + Math.floor(i / cols) * 64;
        const left = x - width / 2, right = x + width / 2;
        const glow = s.add.rectangle(x, y, width + 6, SYN_H + 6, def.color, 0).setDepth(5);
        const bg = s.add.rectangle(x, y, width, SYN_H, 0xefe5d0, 1).setStrokeStyle(2, 0xcdb48e, 1).setDepth(5);
        const gem = s.add.circle(left + 17, y - 10, 9, def.color, 0.35).setStrokeStyle(2, 0x4a2c1a, 0.9).setDepth(6);
        const name = text(s, left + 32, y - 10, def.name, 20, TXT.dim, { bold: true }).setOrigin(0, 0.5).setDepth(6);
        const count = text(s, left + 11, y + 14, '', 20, TXT.faint, { bold: true }).setOrigin(0, 0.5).setDepth(6);
        // 달성 단계마다 오른쪽 점 하나를 채운다.
        const pips = def.need.map((_, k) => s.add.circle(right - 15 - (def.need.length - 1 - k) * 15, y + 14, 5, def.color, 0.2).setStrokeStyle(1.5, 0x4a2c1a, 0.8).setDepth(6));
        bg.setInteractive({ useHandCursor: true });
        bg.on('pointerup', () => this.showTip(def.id));
        this.rows.set(def.id, { bg, gem, name, count, pips, glow });
      });
    }
    s.input.on('pointerdown', (_p: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[]) => {
      if (this.tip && !over.some(o => [...this.rows.values()].some(r => r.bg === o))) this.hideTip();
    });
  }

  update(st: Readonly<RunSnapshot>) {
    const sig = st.synergies.map(x => `${x.id}:${x.count}:${x.tier}`).join('|');
    if (sig === this.last) return;
    const prev = new Map(this.last.split('|').filter(Boolean).map(p => { const [id, , t] = p.split(':'); return [id, +t]; }));
    this.last = sig;
    for (const x of st.synergies) {
      const r = this.rows.get(x.id); if (!r) continue;
      const def = SYNERGY_BY_ID[x.id];
      const on = x.tier > 0;
      const next = def.need.find(n => n > x.count);
      r.count.setText(next ? `${x.count}/${next}` : `${x.count} 최대`);
      r.count.setColor(on ? TXT.gold : x.count > 0 ? TXT.dim : TXT.faint);
      r.name.setColor(on ? deepen(def.color, 0.45) : x.count > 0 ? TXT.main : TXT.dim);
      r.gem.setFillStyle(def.color, on ? 1 : x.count > 0 ? 0.55 : 0.3);
      r.pips.forEach((p, k) => p.setFillStyle(def.color, k < x.tier ? 1 : 0.18));
      r.bg.setFillStyle(on ? 0xd3e7b8 : x.count > 0 ? 0xfff2d9 : 0xefe5d0, 1).setStrokeStyle(on ? 3 : 2, on ? 0x8fb86a : 0xcdb48e, 1);
      r.glow.setFillStyle(def.color, on ? 0.3 : 0);
      if (on && (prev.get(x.id) ?? 0) < x.tier && prev.size) {
        this.scene.tweens.add({ targets: [r.bg, r.glow], scaleX: 1.1, scaleY: 1.1, duration: 140, yoyo: true, repeat: 1 });
        const t = text(this.scene, r.bg.x - 60, r.bg.y - 44, `${def.name} 발동!`, 22, hexStr(def.color), { bold: true, stroke: INK_STROKE, strokeThickness: 5 }).setOrigin(0, 0.5).setDepth(HUD_DEPTH + 5);
        this.scene.tweens.add({ targets: t, y: t.y - 30, alpha: 0, delay: 650, duration: 500, onComplete: () => t.destroy() });
      }
    }
  }

  private showTip(id: SynergyId) {
    const was = this.tip?.getData('id');
    this.hideTip();
    if (was === id) return;
    const s = this.scene, def = SYNERGY_BY_ID[id];
    const members = UNITS.filter(u => !u.hidden && (def.roles.includes(u.role) || def.origins?.includes(u.origin)))
      .map(u => u.name).join(' · ');
    const lines = def.need.map((n, i) => `(${n}명) ${def.desc[i]}`).join('\n');
    const w = 380;
    const body = s.add.text(16, 46, `${lines}\n\n유닛: ${members}\n서로 다른 유닛만 셉니다 (같은 유닛·별은 1명)`, style(20, TXT.main, { wordWrap: { width: w - 32, useAdvancedWrap: true }, lineSpacing: 4 }));
    const h = body.height + 62;
    const bg = slice(s, w / 2, h / 2, w, h, 'panel');
    const title = s.add.text(16, 14, `${def.name} 시너지`, style(22, deepen(def.color, 0.45), { serif: true }));
    this.tip = s.add.container(LEFT.x0 + 8, FIELD.y1 - h - 8, [bg, title, body]).setDepth(HUD_DEPTH + 20).setData('id', id);
    this.tip.setAlpha(0); s.tweens.add({ targets: this.tip, alpha: 1, duration: 120 });
  }
  hideTip() { this.tip?.destroy(); this.tip = null; }
}

// ---------------------------------------------------------------- bag (right column)
/** One item token in the bag (draggable onto a unit; tap for info). */
export interface BagToken { uid: number; defId: string; c: Phaser.GameObjects.Container; hit: Phaser.GameObjects.Zone; home: { x: number; y: number } }

export class BagPanel {
  private slots: Phaser.GameObjects.NineSlice[] = [];
  private n = 0;
  private sig = '';
  private count: Phaser.GameObjects.Text;
  private hint: Phaser.GameObjects.Text;
  tokens: BagToken[] = [];
  private hidden = new Set<number>();
  /** set by GameScene: pointerdown on a token starts a drag */
  onTokenDown: ((t: BagToken, p: Phaser.Input.Pointer) => void) | null = null;

  constructor(private scene: Phaser.Scene, _actions: HudActions) {
    text(scene, RIGHT.cx, BAG.y0 - 24, '가방', 22, TXT.main, { serif: true }).setDepth(6);
    this.count = text(scene, RIGHT.cx, 0, '', 20, TXT.dim, { bold: true }).setDepth(6);
    this.hint = text(scene, RIGHT.cx, 0, '아이템을 토끼에게 끌어다 놓으면 장착', 20, TXT.dim, { bold: true, align: 'center' }).setDepth(6);
  }

  slotPos(i: number) { return bagSlots(Math.max(this.n, i + 1))[i]; }
  /** Position where the next bought item lands. */
  nextSlotPos(st: Readonly<RunSnapshot>) { return this.slotPos(Math.min(st.bag.length, Math.max(0, st.bagSlots - 1))) ?? { x: RIGHT.cx, y: BAG.y0 }; }

  update(st: Readonly<RunSnapshot>) {
    const n = Math.max(st.bagSlots, st.bag.length);
    if (n !== this.n) {
      this.n = n;
      for (const sl of this.slots) sl.destroy();
      const g = bagSlots(n);
      this.slots = g.map(p => slice(this.scene, p.x, p.y, p.s, p.s, 'inset').setDepth(6));
      const bottom = g.length ? g[g.length - 1].y + BAG.slot / 2 : BAG.y0;
      this.count.setY(bottom + 16);
      this.hint.setY(bottom + 40);
      this.sig = '';
    }
    const sig = st.bag.map(b => `${b.uid}:${b.defId}`).join(',') + `|${st.phase}`;
    if (sig === this.sig) return;
    this.sig = sig;
    const keep = new Set(st.bag.map(b => b.uid));
    for (const t of this.tokens) if (!keep.has(t.uid)) t.c.destroy();
    const old = new Map(this.tokens.filter(t => keep.has(t.uid)).map(t => [t.uid, t]));
    this.tokens = st.bag.map((b, i) => {
      const p = this.slotPos(i);
      const t = old.get(b.uid) ?? this.makeToken(b);
      t.home = { x: p.x, y: p.y };
      this.scene.tweens.add({ targets: t.c, x: p.x, y: p.y, duration: 160 });
      return t;
    });
    const prep = st.phase === 'prep';
    for (const t of this.tokens) t.c.setAlpha(this.hidden.has(t.uid) ? 0 : prep ? 1 : 0.6);
    this.count.setText(`${st.bag.length}/${st.bagSlots}`).setColor(st.bag.length >= st.bagSlots ? TXT.bad : TXT.dim);
    this.hint.setVisible(prep && st.bag.length > 0);
  }

  private makeToken(b: ItemInstance): BagToken {
    const s = this.scene;
    const def = ITEM_BY_ID[b.defId];
    const p = this.slotPos(this.tokens.length) ?? { x: RIGHT.cx, y: BAG.y0 };
    const ring = s.add.circle(0, 0, 31, ITEM_TIER_COL[def?.tier ?? 1], 0.28).setStrokeStyle(2, ITEM_TIER_COL[def?.tier ?? 1], 0.9);
    const img = s.add.image(0, -1, ART.item(b.defId)).setDisplaySize(64, 64);
    const hit = s.add.zone(0, 0, BAG.slot, BAG.slot);
    const c = s.add.container(p.x, p.y, [ring, img, hit]).setDepth(HUD_DEPTH + 2);
    hit.setInteractive({ useHandCursor: true });
    const tok: BagToken = { uid: b.uid, defId: b.defId, c, hit, home: { x: p.x, y: p.y } };
    hit.on('pointerdown', (ptr: Phaser.Input.Pointer) => this.onTokenDown?.(tok, ptr));
    return tok;
  }

  token(uid: number) { return this.tokens.find(t => t.uid === uid); }
  /** Keep a token invisible until reveal() (a bought item is still flying in). */
  hide(uid: number) { this.hidden.add(uid); this.token(uid)?.c.setAlpha(0); }
  reveal(uid: number) {
    this.hidden.delete(uid);
    const t = this.token(uid);
    if (!t) return;
    t.c.setAlpha(1).setScale(1.35);
    this.scene.tweens.add({ targets: t.c, scale: 1, duration: 260, ease: 'Back.out' });
  }
  /** "No room" wiggle on the bag slots. */
  shake() {
    for (const sl of this.slots) this.scene.tweens.add({ targets: sl, x: { from: sl.x - 5, to: sl.x + 5 }, duration: 50, yoyo: true, repeat: 3, onComplete: () => sl.setX(sl.x) });
    const xs = this.slots.map(sl => sl.x);
    this.scene.time.delayedCall(420, () => this.slots.forEach((sl, i) => sl.setX(xs[i])));
  }
}

// ---------------------------------------------------------------- dice tray
const WELL = { x0: BX + 18, x1: BX + 424 };
const DICE_CX = (WELL.x0 + WELL.x1) / 2;
const INFO_CX = BX + 566;

export class DiceTray {
  private dice: Phaser.GameObjects.Image[] = [];
  private glows: Phaser.GameObjects.Image[] = [];
  private tumbling = new Set<number>();
  private combo: Phaser.GameObjects.Text;
  private goldLine: Phaser.GameObjects.Text;
  private detail: Phaser.GameObjects.Text;
  private hint: Phaser.GameObjects.Text;
  private guideLink: Phaser.GameObjects.Text;
  private lockIcon: Phaser.GameObjects.Image;
  private bonusChip: Phaser.GameObjects.Text;
  private sig = '';
  private hintSig = '';
  private glowSig = '';
  private readonly size = 44;
  private readonly cy = DICE.y0 + 27;
  private rollBtn: Button;
  private rollPulse: Phaser.Tweens.Tween;
  private channelBtn: Button;
  private cancelChannelBtn: Button;
  private dieOutline: Phaser.GameObjects.Rectangle;
  private channelLock: Phaser.GameObjects.Image;
  private selectingChannel = false;
  private channelIndex: number | null = null;

  constructor(private scene: Phaser.Scene, private actions: HudActions, private fx: Fx) {
    const s = scene;
    panel(s, WELL.x0, DICE.y0 + 6, WELL.x1 - WELL.x0, DICE.y1 - DICE.y0 - 12, 'inset').setDepth(6);
    this.combo = text(s, INFO_CX, DICE.y0 + 20, '', 26, TXT.main, { serif: true }).setDepth(HUD_DEPTH);
    this.goldLine = text(s, INFO_CX, DICE.y0 + 46, '', 22, TXT.gold, { bold: true }).setDepth(HUD_DEPTH);
    this.detail = text(s, INFO_CX, DICE.y0 + 67, '', 20, TXT.dim).setDepth(HUD_DEPTH);
    this.guideLink = text(s, INFO_CX, DICE.y0 + 70, '족보가 나오면 보너스 · 족보 보기', 20, TXT.gold, { bold: true }).setDepth(HUD_DEPTH);
    this.guideLink.setInteractive({ useHandCursor: true }).on('pointerup', () => this.actions.openGuide());
    this.hint = text(s, DICE_CX, DICE.y1 - 19, '', 20, TXT.dim, { bold: true, align: 'center', lineSpacing: -3 }).setDepth(HUD_DEPTH);
    this.lockIcon = s.add.image(WELL.x0 + 18, DICE.y0 + 22, ART.icon.lock).setDisplaySize(24, 24).setDepth(HUD_DEPTH + 2).setVisible(false);
    this.bonusChip = text(s, BX + 704, DICE.y0 - 8, '', 20, '#ffffff', { bold: true, backgroundColor: '#5fb84a' }).setOrigin(1, 1).setDepth(HUD_DEPTH + 2).setVisible(false);
    const sep = s.add.graphics().setDepth(6);
    sep.lineStyle(2, 0xb08050, 0.45).lineBetween(BX + 432, DICE.y0 + 16, BX + 432, DICE.y1 - 18);
    this.rollBtn = new Button(s, DICE_CX, DICE.y0 + 44, 372, 64, '주사위 굴리기', {
      skin: 'gold', fontSize: 27, icon: ART.die(5), iconSize: 42,
      onClick: () => this.actions.rollDice(),
    }).setDepth(HUD_DEPTH + 3).setVisible(false);
    this.rollPulse = s.tweens.add({ targets: this.rollBtn, scale: 1.04, duration: 560, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    this.channelBtn = new Button(s, INFO_CX, DICE.y0 + 66, 174, 34, '전투에 바치기', {
      skin: 'mint', fontSize: 20, onClick: () => {
        if (this.isTumbling) return;
        if (this.channelIndex === null) this.selectingChannel = !this.selectingChannel;
        else if (this.actions.channelDie(this.channelIndex)) this.cancelChannel();
      },
    }).setDepth(HUD_DEPTH + 2).setVisible(false);
    this.cancelChannelBtn = new Button(s, INFO_CX + 89, DICE.y0 + 66, 76, 34, '취소', {
      skin: 'dark', fontSize: 20, onClick: () => this.cancelChannel(),
    }).setDepth(HUD_DEPTH + 2).setVisible(false);
    this.dieOutline = s.add.rectangle(0, this.cy, 48, 48).setStrokeStyle(3, COL.gold).setDepth(HUD_DEPTH + 2).setVisible(false);
    this.channelLock = s.add.image(0, this.cy - 17, ART.icon.lock).setDisplaySize(22, 22).setDepth(HUD_DEPTH + 3).setVisible(false);
  }

  private cancelChannel() {
    this.selectingChannel = false;
    this.channelIndex = null;
  }

  /** Draw attention to the roll button (e.g. when battle is pressed before rolling). */
  nudge() {
    if (!this.rollBtn.visible) return;
    this.scene.tweens.add({ targets: this.rollBtn, x: { from: DICE_CX - 8, to: DICE_CX + 8 }, duration: 60, yoyo: true, repeat: 3, onComplete: () => this.rollBtn.setX(DICE_CX) });
  }

  private rebuild(n: number) {
    for (const d of this.dice) d.destroy();
    for (const g of this.glows) g.destroy();
    this.dice = []; this.glows = []; this.glowSig = '';
    const gap = n <= 4 ? 16 : 10;
    const total = n * this.size + (n - 1) * gap;
    const x0 = DICE_CX - total / 2 + this.size / 2;
    for (let i = 0; i < n; i++) {
      const x = x0 + i * (this.size + gap);
      const g = this.scene.add.image(x, this.cy, ART.fx2.glow).setDisplaySize(this.size * 1.9, this.size * 1.9)
        .setTint(0xf3c84a).setDepth(HUD_DEPTH).setVisible(false);
      this.glows.push(g);
      const d = this.scene.add.image(x, this.cy, ART.die(1)).setDisplaySize(this.size, this.size).setDepth(HUD_DEPTH + 1);
      d.setInteractive({ useHandCursor: true });
      d.on('pointerup', () => {
        if (this.selectingChannel) {
          if (!this.isTumbling) this.channelIndex = i;
        } else {
          this.actions.rerollDie(i);
        }
      });
      this.dice.push(d);
    }
  }

  tumble(indices: number[], values: readonly number[]) {
    for (const i of indices) {
      const d = this.dice[i];
      if (!d) continue;
      this.tumbling.add(i);
      this.scene.tweens.killTweensOf(d);
      const size = this.size;
      const o = { p: 0 };
      let lastFace = -1;
      const spin = -200 - Math.random() * 160;
      this.scene.tweens.add({
        targets: o, p: 1, duration: 560, ease: 'Linear',
        onUpdate: () => {
          const p = o.p;
          const face = Math.floor(p * 10);
          if (face !== lastFace) { lastFace = face; d.setTexture(ART.die(1 + Math.floor(Math.random() * 6))).setDisplaySize(size, size); }
          const e = 1 - Math.pow(1 - p, 3);
          d.setAngle(spin * (1 - e));
          d.y = this.cy - 22 * Math.abs(Math.cos(p * Math.PI * 1.5)) * (1 - p);
        },
        onComplete: () => {
          d.setTexture(ART.die(values[i] ?? 1)).setDisplaySize(size, size).setAngle(0);
          d.y = this.cy;
          this.tumbling.delete(i);
          const base = d.scaleX;
          this.scene.tweens.add({ targets: d, scaleX: base * 1.18, scaleY: base * 1.18, duration: 90, yoyo: true });
        },
      });
    }
  }

  /** Gold glow + bounce on the dice that form the combo. */
  celebrate(indices: readonly number[], kind: ComboKind) {
    const col = COMBO_COL[kind].n;
    indices.forEach((i, k) => {
      const d = this.dice[i], g = this.glows[i];
      if (!d || !g) return;
      const base = this.size / 80;
      this.scene.tweens.add({ targets: d, y: this.cy - 16, duration: 150, delay: k * 70, yoyo: true, ease: 'Quad.out' });
      this.scene.tweens.add({ targets: d, scaleX: base * 1.15, scaleY: base * 1.15, duration: 150, delay: k * 70, yoyo: true });
      this.fx.sparks(d.x, this.cy, col, 6, 50, HUD_DEPTH + 5, 500);
    });
  }

  update(st: Readonly<RunSnapshot>) {
    const d = st.dice;
    if (d.values.length !== this.dice.length) this.rebuild(d.values.length);
    const prep = st.phase === 'prep';
    const waiting = prep && !d.rolled;
    const sig = `${d.rolled}|` + d.values.join(',') + '|' + d.combo + '|' + d.baseGold + '|' + d.comboGold;
    if (sig !== this.sig) {
      this.sig = sig;
      d.values.forEach((v, i) => {
        if (!this.tumbling.has(i) && v >= 1) this.dice[i].setTexture(ART.die(v)).setDisplaySize(this.size, this.size);
      });
      if (!d.rolled) {
        this.combo.setText('굴려서 골드 받기').setColor(TXT.main);
        this.goldLine.setText('눈금 합 = 골드');
        this.detail.setText('');
        this.guideLink.setVisible(true);
      } else {
        this.combo.setText(COMBO_LABEL[d.combo]).setColor(COMBO_COL[d.combo].d);
        this.goldLine.setText(`+${d.baseGold + d.comboGold} 골드`);
        this.detail.setText(d.comboGold > 0 ? `눈금 합 ${d.baseGold} + 족보 ${d.comboGold}` : `눈금 합 ${d.baseGold}`);
        this.guideLink.setVisible(false);
      }
    }
    this.rollBtn.setVisible(waiting);
    if (waiting && this.rollPulse.isPaused()) this.rollPulse.resume();
    if (!waiting && !this.rollPulse.isPaused()) { this.rollPulse.pause(); this.rollBtn.setScale(1); }
    this.dice.forEach(x => x.setVisible(!waiting));
    // persistent glow under the combo dice while the combo holds
    const cd = d.rolled && d.combo !== 'none' ? (d.comboDice ?? []) : [];
    const gs = `${waiting}|${d.combo}|${cd.join(',')}|${this.tumbling.size > 0}`;
    if (gs !== this.glowSig) {
      this.glowSig = gs;
      this.glows.forEach((g, i) => {
        const on = !waiting && this.tumbling.size === 0 && cd.includes(i);
        this.scene.tweens.killTweensOf(g);
        g.setVisible(on).setTint(COMBO_COL[d.combo].n).setAlpha(0.35);
        if (on) this.scene.tweens.add({ targets: g, alpha: 0.75, duration: 800, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
      });
    }
    const canChannel = prep && d.rolled && !d.locked;
    if (!canChannel) this.cancelChannel();
    const chosen = d.battleDie ?? this.channelIndex;
    const chosenDie = chosen === null ? undefined : this.dice[chosen];
    const value = chosen === null ? 0 : d.values[chosen];
    const confirming = this.channelIndex !== null;
    const hs = `${sig}|${d.locked}|${d.freeRerollsLeft}|${prep}|${st.nextDiceBonus}|${d.battleDie}|${this.selectingChannel}|${chosen}`;
    if (hs !== this.hintSig) {
      this.hintSig = hs;
      this.channelBtn.setVisible(canChannel).setX(INFO_CX - (confirming ? 50 : 0))
        .setLabel(confirming ? '바치기 확정' : this.selectingChannel ? '선택 취소' : '전투에 바치기')
        .setSkin(confirming ? 'gold' : 'mint');
      this.cancelChannelBtn.setVisible(canChannel && confirming);
      this.detail.setVisible(!canChannel);
      this.goldLine.setY(DICE.y0 + (canChannel ? 38 : 46));
      this.combo.setY(DICE.y0 + (canChannel ? 14 : 20));
      this.dieOutline.setVisible(!!chosenDie).setX(chosenDie?.x ?? 0);
      this.channelLock.setVisible(d.battleDie !== null && !!chosenDie).setX((chosenDie?.x ?? 0) + 17);
      this.dice.forEach((die, i) => {
        if (d.locked && i !== d.battleDie) die.setAlpha(0.6).setTint(0xc8b090);
        else die.setAlpha(1).clearTint();
      });
      this.lockIcon.setVisible(!waiting && !prep && d.battleDie === null);
      if (waiting) {
        this.hint.setText('');
      } else if (d.battleDie !== null) {
        this.hint.setText(`이번 웨이브 · 공격력 +${Math.round(d.battleAtkPct * 100)}%`).setColor(TXT.goldDeep);
      } else if (this.selectingChannel) {
        this.hint.setText(confirming
          ? `골드 −${value} · 공격력 +${Math.round(value * DICE_BATTLE_ATK_PER_PIP * 100)}%`
          : '바칠 주사위를 고르세요').setColor(TXT.goldDeep);
      } else if (d.locked || !prep) {
        this.hint.setText('전투 중 · 다음 준비 때 다시 굴립니다').setColor(TXT.dim);
      } else if (d.freeRerollsLeft > 0) {
        this.hint.setText(`주사위를 눌러 재굴림 (무료 ${d.freeRerollsLeft}회)\n오를 때만 바뀜`).setColor(TXT.good);
      } else {
        this.hint.setText('이번 웨이브 재굴림 없음').setColor(TXT.dim);
      }
      this.bonusChip.setVisible(st.nextDiceBonus > 0).setText(` 다음 주사위 +${st.nextDiceBonus} `);
    }
  }

  diePos(i: number) { const d = this.dice[i]; return d ? { x: d.x, y: this.cy } : { x: DICE_CX, y: this.cy }; }
  get comboPos() { return { x: this.goldLine.x, y: this.goldLine.y }; }
  get isTumbling() { return this.tumbling.size > 0; }
}

// ---------------------------------------------------------------- bench backdrop
export class BenchFrame {
  private slots: Phaser.GameObjects.NineSlice[] = [];
  private n = 0;
  private label: Phaser.GameObjects.Text;
  constructor(private scene: Phaser.Scene) {
    const lx = (BX + 16 + BENCH_X.x0) / 2, rx = (BENCH_X.x1 + BX + BW - 16) / 2;
    text(scene, lx, BENCH.y0 + 25, '대기석', 20, TXT.dim, { bold: true }).setDepth(6);
    this.label = text(scene, lx, BENCH.y0 + 52, '', 22, TXT.main, { bold: true }).setDepth(6);
    text(scene, rx, (BENCH.y0 + BENCH.y1) / 2, '끌어서 배치\n상점에 놓으면\n판매', 20, TXT.dim, { bold: true, align: 'center', lineSpacing: -3 }).setDepth(6);
  }
  update(st: Readonly<RunSnapshot>) {
    if (st.benchSlots !== this.n) {
      this.n = st.benchSlots;
      for (const s of this.slots) s.destroy();
      this.slots = benchSlots(this.n).map(g => slice(this.scene, g.x, g.y, g.w, g.h, 'inset').setDepth(6));
    }
    const used = st.units.filter(u => u.pos.kind === 'bench').length;
    const s = `${used}/${st.benchSlots}`;
    if (this.label.text !== s) this.label.setText(s).setColor(used >= st.benchSlots ? TXT.bad : TXT.main);
  }
}

// ---------------------------------------------------------------- shop
class ShopCard {
  readonly c: Phaser.GameObjects.Container;
  private content: Phaser.GameObjects.Container;
  private empty: Phaser.GameObjects.NineSlice;
  private hit: Phaser.GameObjects.Zone;
  private lockBtn: Phaser.GameObjects.Container;
  private lockBg: Phaser.GameObjects.Arc;
  private lockImg: Phaser.GameObjects.Image;
  private priceText: Phaser.GameObjects.Text | null = null;
  private sig = '__';
  offer: ShopOffer | null = null;

  constructor(private scene: Phaser.Scene, readonly slot: number, actions: HudActions) {
    const w = SHOP_CARD.w, h = SHOP_CARD.h;
    this.c = scene.add.container(shopCardX(slot), shopCardY).setDepth(HUD_DEPTH);
    this.empty = slice(scene, 0, 0, w, h, 'inset');
    this.hit = scene.add.zone(0, 0, w, h);
    this.content = scene.add.container(0, 0);
    this.lockBg = scene.add.circle(0, 0, 15, 0xfff4dc, 0.95).setStrokeStyle(2, 0x4a2c1a, 0.8);
    this.lockImg = scene.add.image(0, 0, ART.icon.lock).setDisplaySize(19, 19);
    this.lockBtn = scene.add.container(w / 2 - 22, -h / 2 + 22, [this.lockBg, this.lockImg]);
    this.c.add([this.empty, this.content, this.hit, this.lockBtn]);
    this.hit.setInteractive({ useHandCursor: true });
    this.hit.on('pointerdown', () => { if (this.offer) this.c.setScale(0.96); });
    this.hit.on('pointerout', () => this.c.setScale(1));
    this.hit.on('pointerup', () => { this.c.setScale(1); if (this.offer) actions.buy(slot); });
    this.lockBg.setInteractive({ useHandCursor: true });
    this.lockBg.on('pointerup', () => { if (this.offer) actions.toggleLock(slot); });
  }

  set(o: ShopOffer | null, gold: number, canAct: boolean) {
    const sig = o ? `${o.defId}|${o.locked}|${o.guaranteed ? 1 : 0}|${o.price}` : 'empty';
    if (sig !== this.sig) {
      const rerolled = this.sig !== '__' && (!o || !this.offer || o.defId !== this.offer.defId);
      this.sig = sig;
      this.offer = o;
      this.render();
      if (rerolled && o) {
        this.c.scaleX = 0;
        this.scene.tweens.add({ targets: this.c, scaleX: 1, duration: 180, delay: this.slot * 60, ease: 'Back.out' });
      }
    }
    if (o) {
      const afford = gold >= o.price;
      this.priceText?.setColor(afford ? TXT.main : TXT.bad);
    }
    this.lockBtn.setVisible(!!o);
    this.c.setAlpha(canAct || !o ? 1 : 0.75);
  }

  private render() {
    const s = this.scene, o = this.offer;
    this.content.removeAll(true);
    this.priceText = null;
    const w = SHOP_CARD.w, h = SHOP_CARD.h;
    this.empty.setVisible(!o);
    if (!o) {
      this.content.add(s.add.text(0, 0, '구매 완료', style(20, TXT.faint, { bold: true })).setOrigin(0.5));
      return;
    }
    const def = UNIT_BY_ID[o.defId];
    const r = def?.rarity ?? 'common';
    const frame = slice(s, 0, 0, w, h, 'panel');
    const winTop = -h / 2 + 8, winBot = h / 2 - 44;
    const winH = winBot - winTop, winW = w - 16;
    const window = slice(s, 0, (winTop + winBot) / 2, winW, winH, 'inset');
    const ps = (winW - 6) / 160;
    const cropH = Math.min(160, winH / ps);
    const cropY = Math.max(0, Math.min(160 - cropH, 76 - cropH / 2));
    const portrait = s.add.image(0, 0, ART.portrait(o.defId)).setScale(ps).setCrop(0, cropY, 160, cropH);
    portrait.setY(winTop + winH / 2 - (cropY + cropH / 2 - 80) * ps);
    const plateY = h / 2 - 24;
    const buyPlate = slice(s, 0, plateY + 2, w - 16, 34, 'gold');
    const name = s.add.text(-w / 2 + 13, plateY, def?.name ?? o.defId, style(20, TXT.main, { bold: true })).setOrigin(0, 0.5);
    this.priceText = s.add.text(w / 2 - 12, plateY, `${o.price}`, style(20, TXT.main, { bold: true })).setOrigin(1, 0.5);
    const coin = s.add.image(this.priceText.x - this.priceText.width - 11, plateY, ART.icon.gold).setDisplaySize(20, 20);
    const rar = s.add.text(-w / 2 + 13, winTop + 3, RARITY_LABEL[r], style(20, TXT.main));
    const rarityBadge = s.add.graphics();
    rarityBadge.fillStyle(SHOP_RARITY_COLOR[r], 1).fillRoundedRect(rar.x - 3, rar.y, rar.width + 6, rar.height, 5);
    this.content.add([frame, window, portrait, buyPlate, name, coin, this.priceText, rarityBadge, rar]);
    const guaranteed = o.guaranteed
      ? s.add.text(-w / 2 + 11, winBot - 2, '확정', style(20, TXT.main, { backgroundColor: '#F5D98D' })).setOrigin(0, 1)
      : null;
    if (guaranteed) this.content.add(guaranteed);
    const role = def ? synergyOfRole(def.role) : undefined;
    const origin = def ? synergyOfOrigin(def.origin) : undefined;
    const tagX = w / 2 - 11, tagY = winBot - 2;
    const roleTag = role ? s.add.text(tagX, tagY, role.name, style(20, TXT.main, { backgroundColor: hexStr(role.color) })).setOrigin(1, 1) : null;
    if (roleTag) this.content.add(roleTag);
    if (origin) {
      const originTag = s.add.text(tagX, tagY, origin.name, style(20, origin.id === 'night' ? TXT.cream : TXT.main, { backgroundColor: hexStr(origin.color) })).setOrigin(1, 1);
      const minX = guaranteed ? guaranteed.x + guaranteed.width + 4 : -w / 2 + 11;
      if (tagX - originTag.width - (roleTag ? roleTag.width + 4 : 0) >= minX) {
        roleTag?.setX(tagX - originTag.width - 4);
        this.content.add(originTag);
      } else {
        originTag.destroy();
      }
    }
    this.lockBtn.setPosition(w / 2 - 22, winTop + 16);
    this.lockImg.setAlpha(o.locked ? 1 : 0.5);
    this.lockBg.setFillStyle(o.locked ? 0xb9d69a : 0xead4ae, 1).setStrokeStyle(2, 0xb98758, 1);
  }
}

// ---------------------------------------------------------------- shop item card (v0.6)
class ItemCard {
  readonly c: Phaser.GameObjects.Container;
  private content: Phaser.GameObjects.Container;
  private empty: Phaser.GameObjects.NineSlice;
  private hit: Phaser.GameObjects.Zone;
  private lockBtn: Phaser.GameObjects.Container;
  private lockBg: Phaser.GameObjects.Arc;
  private lockImg: Phaser.GameObjects.Image;
  private priceText: Phaser.GameObjects.Text | null = null;
  private sig = '__';
  offer: ItemOffer | null = null;

  constructor(private scene: Phaser.Scene, actions: HudActions) {
    const w = ITEM_CARD.w, h = ITEM_CARD.h;
    this.c = scene.add.container(ITEM_CARD.x, ITEM_CARD.y).setDepth(HUD_DEPTH);
    this.empty = slice(scene, 0, 0, w, h, 'inset');
    this.hit = scene.add.zone(0, 0, w, h);
    this.content = scene.add.container(0, 0);
    this.lockBg = scene.add.circle(0, 0, 15, 0xfff4dc, 0.95).setStrokeStyle(2, 0x4a2c1a, 0.8);
    this.lockImg = scene.add.image(0, 0, ART.icon.lock).setDisplaySize(19, 19);
    this.lockBtn = scene.add.container(w / 2 - 20, -h / 2 + 20, [this.lockBg, this.lockImg]);
    this.c.add([this.empty, this.content, this.hit, this.lockBtn]);
    this.hit.setInteractive({ useHandCursor: true });
    this.hit.on('pointerdown', () => { if (this.offer) this.c.setScale(0.96); });
    this.hit.on('pointerout', () => this.c.setScale(1));
    this.hit.on('pointerup', () => { this.c.setScale(1); if (this.offer) actions.buyItem(); });
    this.lockBg.setInteractive({ useHandCursor: true });
    this.lockBg.on('pointerup', () => { if (this.offer) actions.toggleItemLock(); });
  }

  set(o: ItemOffer | null, gold: number, canAct: boolean, bagFull: boolean) {
    const sig = o ? `${o.defId}|${o.locked}|${o.price}|${bagFull}` : 'empty';
    if (sig !== this.sig) {
      const rerolled = this.sig !== '__' && (!o || !this.offer || o.defId !== this.offer.defId);
      this.sig = sig;
      this.offer = o;
      this.render(bagFull);
      if (rerolled && o) {
        this.c.scaleX = 0;
        this.scene.tweens.add({ targets: this.c, scaleX: 1, duration: 180, delay: 3 * 60, ease: 'Back.out' });
      }
    }
    if (o) {
      const afford = gold >= o.price;
      this.priceText?.setColor(afford && !bagFull ? TXT.main : TXT.bad);
    }
    this.lockBtn.setVisible(!!o);
    this.c.setAlpha(canAct || !o ? 1 : 0.75);
  }

  private render(bagFull: boolean) {
    const s = this.scene, o = this.offer;
    this.content.removeAll(true);
    this.priceText = null;
    const w = ITEM_CARD.w, h = ITEM_CARD.h;
    this.empty.setVisible(!o);
    if (!o) {
      this.content.add(s.add.text(0, -8, '아이템', style(20, TXT.faint, { bold: true })).setOrigin(0.5));
      this.content.add(s.add.text(0, 14, '구매 완료', style(20, TXT.faint, { bold: true })).setOrigin(0.5));
      return;
    }
    const def = ITEM_BY_ID[o.defId];
    const tier = def?.tier ?? 1, tc = ITEM_TIER_COL[tier];
    const bg = slice(s, 0, 0, w, h, 'panel');
    // tinted window behind the icon (tier color) + rays
    const win = s.add.graphics();
    win.fillStyle(tc, 0.22).fillRoundedRect(-w / 2 + 9, -h / 2 + 9, w - 18, 54, 10);
    win.lineStyle(2, tc, 0.9).strokeRoundedRect(-w / 2 + 9, -h / 2 + 9, w - 18, 54, 10);
    const glow = s.add.image(4, -37, ART.fx2.glow).setTint(tc).setDisplaySize(70, 58).setAlpha(0.45);
    const img = s.add.image(13, -37, ART.item(o.defId)).setDisplaySize(36, 36);
    const tag = s.add.text(-w / 2 + 9, -h / 2 + 10, ITEM_TIER_LABEL[tier], style(20, '#ffffff', { bold: true, backgroundColor: deepen(tc, 0.25), stroke: INK_STROKE, strokeThickness: 2 }));
    const name = s.add.text(0, -13, def?.name ?? o.defId, style(20, TXT.main, { bold: true })).setOrigin(0.5);
    const st = bagFull ? '가방이\n가득 찼어요' : itemStatText(def, '\n', true);
    const stat = s.add.text(0, 18, st, style(20, bagFull ? TXT.bad : TXT.good, { align: 'center', lineSpacing: -5 })).setOrigin(0.5);
    const buyPlate = slice(s, 0, 48, w - 16, 26, 'gold');
    this.priceText = s.add.text(12, 47, `${o.price}`, style(20, TXT.main, { bold: true })).setOrigin(0, 0.5);
    const coin = s.add.image(0, 47, ART.icon.gold).setDisplaySize(18, 18);
    const pw2 = 22 + this.priceText.width;
    coin.setX(-pw2 / 2 + 9); this.priceText.setX(-pw2 / 2 + 22);
    this.content.add([bg, win, glow, img, buyPlate, tag, name, stat, coin, this.priceText]);
    s.tweens.add({ targets: img, y: img.y - 3, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    this.lockImg.setAlpha(o.locked ? 1 : 0.5);
    this.lockBg.setFillStyle(o.locked ? 0xb9d69a : 0xead4ae, 1).setStrokeStyle(2, 0xb98758, 1);
  }
}

export class ShopPanel {
  private cards: ShopCard[] = [];
  private itemCard: ItemCard;
  readonly reroll: Button;
  readonly level: Button;
  readonly odds: Button;
  private sellZone: Phaser.GameObjects.Container;
  private sellBg: Phaser.GameObjects.Rectangle;
  private sellText: Phaser.GameObjects.Text;

  constructor(private scene: Phaser.Scene, actions: HudActions) {
    for (let i = 0; i < 3; i++) this.cards.push(new ShopCard(scene, i, actions));
    this.itemCard = new ItemCard(scene, actions);
    const bw = SHOP_BTN.x1 - SHOP_BTN.x0;
    this.reroll = new Button(scene, SHOP_BTN.x0 + bw / 2, SHOP.y0 + 38, bw, 60, '새로고침', {
      skin: 'arcane', fontSize: 20, sub: '', subSize: 20, icon: ART.icon.reroll, iconSize: 28, onClick: () => actions.rerollShop(),
    }).setDepth(HUD_DEPTH);
    const lw = bw - 56;
    this.level = new Button(scene, SHOP_BTN.x0 + lw / 2, SHOP.y0 + 104, lw, 60, '상점 Lv.1', {
      skin: 'mint', fontSize: 20, sub: '', subSize: 20, onClick: () => actions.levelUp(),
    }).setDepth(HUD_DEPTH);
    this.odds = new Button(scene, SHOP_BTN.x1 - 25, SHOP.y0 + 104, 50, 60, '%', {
      skin: 'arcane', fontSize: 20, sub: '확률', subSize: 20, onClick: () => actions.showOdds(),
    }).setDepth(HUD_DEPTH);
    // sell drop zone (visible only while dragging a unit)
    this.sellBg = scene.add.rectangle(0, 0, BW - 12, SHOP.y1 - SHOP.y0, 0xa32a3a, 0.95).setStrokeStyle(4, 0x4a2c1a, 1);
    const inner = scene.add.rectangle(0, 0, BW - 26, SHOP.y1 - SHOP.y0 - 14, 0, 0).setStrokeStyle(2, 0xffd0d4, 0.6);
    this.sellText = scene.add.text(0, 0, '', style(27, '#fff6e2', { bold: true, stroke: INK_STROKE, strokeThickness: 4 })).setOrigin(0.5);
    this.sellZone = scene.add.container(BX + BW / 2, (SHOP.y0 + SHOP.y1) / 2, [this.sellBg, inner, this.sellText]).setDepth(HUD_DEPTH + 50).setVisible(false);
  }

  showSellZone(refund: number | null, hover = false) {
    if (refund === null) { this.sellZone.setVisible(false); return; }
    this.sellZone.setVisible(true);
    this.sellText.setText(`여기에 놓으면 판매  +${refund} 골드`);
    this.sellZone.setScale(hover ? 1.02 : 1);
    this.sellBg.setFillStyle(hover ? 0xd23a48 : 0xa32a3a, 0.95);
  }

  update(st: Readonly<RunSnapshot>) {
    const prep = st.phase === 'prep' || st.phase === 'battle'; // v0.9: the shop stays open during the wave
    st.shop.slots.forEach((o, i) => this.cards[i]?.set(o, st.gold, prep));
    this.itemCard.set(st.shop.item ?? null, st.gold, prep, st.bag.length >= st.bagSlots);
    const sh = st.shop;
    const free = sh.rerollCost === 0 && sh.freeRerollsLeft > 0;
    this.reroll.setSub(free ? `무료 ${sh.freeRerollsLeft}회` : `${sh.rerollCost}골드`);
    this.reroll.setSubColor(free ? TXT.good : st.gold >= sh.rerollCost ? TXT.main : TXT.bad);
    this.reroll.setEnabled(prep);
    this.level.setLabel(`상점 Lv.${sh.level}`);
    if (sh.levelUpCost === null) {
      this.level.setSub('최대').setSubColor(TXT.dim);
      this.level.setEnabled(false);
    } else {
      this.level.setSub(`업 ${sh.levelUpCost}골드`).setSubColor(st.gold >= sh.levelUpCost ? TXT.main : TXT.bad);
      this.level.setEnabled(prep);
    }
  }

  cardPos(i: number) { return { x: shopCardX(i), y: shopCardY }; }
  get itemCardPos() { return { x: ITEM_CARD.x, y: ITEM_CARD.y - 20 }; }
}

// ---------------------------------------------------------------- action bar
export class ActionBar {
  readonly start: Button;
  readonly speed: Button;
  private remain: Phaser.GameObjects.Text;
  private skull: Phaser.GameObjects.Image;
  private note: Phaser.GameObjects.Text;
  private phase = '';
  constructor(private scene: Phaser.Scene, actions: HudActions) {
    const cy = (ACTION.y0 + ACTION.y1) / 2;
    const h = ACTION.y1 - ACTION.y0;
    this.start = new Button(scene, BX + BW / 2, cy, 420, h, '전투 시작', { skin: 'gold', fontSize: 26, onClick: () => actions.startBattle() }).setDepth(HUD_DEPTH);
    this.speed = new Button(scene, BX + 116, cy, 196, h, '배속 1×', { skin: 'dark', fontSize: 21, icon: ART.icon2.speed, iconSize: 30, onClick: () => actions.toggleSpeed() }).setDepth(HUD_DEPTH);
    this.skull = scene.add.image(BX + 450, cy, ART.icon2.skull).setDisplaySize(30, 30).setDepth(HUD_DEPTH);
    this.remain = text(scene, BX + 472, cy, '', 23, TXT.main, { bold: true }).setOrigin(0, 0.5).setDepth(HUD_DEPTH);
    this.note = text(scene, BX + BW / 2, cy, '', 22, TXT.main, { bold: true }).setDepth(HUD_DEPTH);
  }
  setSpeed(n: number) {
    this.speed.setLabel(n > 1 ? `${n}배속 켜짐` : '배속 1×');
    this.speed.setSkin(n > 1 ? 'mint' : 'dark');
  }
  update(st: Readonly<RunSnapshot>) {
    if (st.phase !== this.phase) {
      this.phase = st.phase;
      const p = st.phase;
      this.start.setVisible(p === 'prep');
      this.speed.setVisible(p === 'battle');
      this.remain.setVisible(p === 'battle');
      this.skull.setVisible(p === 'battle');
      this.note.setVisible(p !== 'prep' && p !== 'battle');
      this.note.setText(p === 'reward' ? '보상 유물을 선택하세요' : p === 'victory' ? '승리!' : p === 'defeat' ? '패배...' : '');
    }
    if (st.phase === 'battle') {
      const s = `남은 적 ${st.enemiesRemaining}`; // paw icon (icon_skull = paw print in v3)
      if (this.remain.text !== s) this.remain.setText(s);
    }
  }
}

/** Reward text for a combo, as shown on the combo banner. */
export function comboReward(kind: Exclude<ComboKind, 'none'>, gold: number): string {
  if (kind === 'triple') return `+${gold} 골드 · 최고 등급 유닛 확정!`;
  if (kind === 'straight') return `+${gold} 골드 · 상점 무료 새로고침`;
  return `+${gold} 골드`;
}
