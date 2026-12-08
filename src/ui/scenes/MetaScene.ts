import Phaser from 'phaser';
import { GAME_W, GAME_H } from '../../config';
import { menuBackground } from '../menuBackground';
import { ART, BLD_ANCHOR, stageFor } from '../../art';
import { SITE_SIGN_TOP } from '../../art/village';
import {
  BUILDINGS, BUILDING_BY_ID, RARITY_COLOR, RARITY_LABEL, ROLE_LABEL, UNIT_BY_ID, UPGRADE_BY_ID, buyUpgrade, canBuyUpgrade, saveMeta, synergyOfOrigin, synergyOfRole,
  type BuildingDef, type BuildingId, type MetaState, type UpgradeDef,
} from '../../game';
import { COL, TXT, INK_STROKE, deepen, style, text } from '../theme';
import { Button, Toaster, panel, rule, slice } from '../widgets';
import { getMeta, session } from '../session';
import { sfx } from '../../audio/sfx';
import { startRun } from '../startRun';

const UI_DEPTH = 500;
const PANEL_X = 1150;
const PANEL_Y = 124;
const PANEL_W = 722;
const PANEL_H = 786;
const SHARD_ICON = { x: 1644, y: 57 };

// 건물마다 지도에서 클릭할 위치와 텍스처 배율을 지정합니다.
const PLOTS: Record<BuildingId, { x: number; y: number; s: number }> = {
  townHall: { x: 168, y: 454, s: 1.05 },
  carrotBarn: { x: 432, y: 454, s: 0.92 },
  fence: { x: 696, y: 454, s: 0.92 },
  trainingYard: { x: 960, y: 454, s: 0.92 },
  market: { x: 168, y: 780, s: 0.92 },
  cloverShrine: { x: 432, y: 780, s: 0.92 },
  library: { x: 696, y: 780, s: 0.92 },
  bunnySchool: { x: 960, y: 780, s: 0.92 },
};

function siteSignTop(p: (typeof PLOTS)[BuildingId]) {
  return {
    x: p.x + (SITE_SIGN_TOP.x - BLD_ANCHOR.x) * p.s,
    y: p.y + (SITE_SIGN_TOP.y - BLD_ANCHOR.y) * p.s,
  };
}

interface BView {
  def: BuildingDef;
  img: Phaser.GameObjects.Image;
  aura: Phaser.GameObjects.Image;
  plate: Phaser.GameObjects.Container;
  badge: Phaser.GameObjects.Container;
  stage: number;
}

/** Levels owned (bought in order) and the next level id. */
function levelOf(meta: MetaState, b: BuildingDef) {
  let lv = 0;
  while (lv < b.levels.length && meta.owned.includes(b.levels[lv])) lv++;
  return { lv, max: b.levels.length, next: b.levels[lv] as string | undefined };
}

/** Why a level can't be bought yet (null = buyable). */
function blockReason(meta: MetaState, id: string): { kind: 'owned' | 'prev' | 'hall' | 'shards' | 'other' | null; text: string } {
  const u = UPGRADE_BY_ID[id];
  if (!u) return { kind: 'other', text: '?' };
  if (meta.owned.includes(id)) return { kind: 'owned', text: '완료' };
  const miss = u.requires.filter(r => !meta.owned.includes(r));
  if (miss.includes('unseal')) return { kind: 'hall', text: '마을 회관 필요' };
  if (miss.length) return { kind: 'prev', text: '이전 단계 필요' };
  const r = canBuyUpgrade(meta, id);
  if (r.ok) return { kind: null, text: '' };
  if (meta.shards < u.cost) return { kind: 'shards', text: '클로버 부족' };
  return { kind: 'other', text: r.reason };
}

/** Icon for a level row (texture key), from its effect. */
function levelIcon(u: UpgradeDef): string {
  const e = u.effect;
  if (e.startGold) return ART.icon.gold;
  if (e.baseHp) return ART.icon.heart;
  if (e.deployCap) return ART.deco.rabbit;
  if (e.benchSlots) return ART.icon2.up;
  if (e.freeShopRerollsPerWave) return ART.icon.reroll;
  if (e.itemDiscount) return ART.icon.gold;
  if ((e as { bagSlots?: number }).bagSlots) return ART.icon2.bag;
  if (e.freeDiceRerollsPerWave || e.comboBonusPct) return ART.icon2.dice;
  if (e.extraDice) return ART.die(4);
  if (e.unlockRarity) return ART.icon.star;
  if (e.legendaryBonusPct) return ART.icon2.crown;
  return ART.deco.clover;
}

export class MetaScene extends Phaser.Scene {
  private views = new Map<BuildingId, BView>();
  private shardText!: Phaser.GameObjects.Text;
  private progText!: Phaser.GameObjects.Text;
  private progFill!: Phaser.GameObjects.Rectangle;
  private toaster!: Toaster;
  private panelRoot: Phaser.GameObjects.Container | null = null;
  private panelBody: Phaser.GameObjects.Container | null = null;
  private selected: BuildingId | null = null;
  private busy = false;
  private hint: Phaser.GameObjects.Container | null = null;
  private reveal: Phaser.GameObjects.Container | null = null;

  constructor() { super('Meta'); }

  create() {
    this.views.clear();
    this.panelRoot = null;
    this.panelBody = null;
    this.selected = null;
    this.busy = false;
    this.hint = null;
    this.reveal = null;
    this.input.on('pointerdown', () => sfx.unlock());

    menuBackground(this, 'wcsrc_bg_village', ART.bg.village);
    for (const b of BUILDINGS) this.makeBuilding(b);
    this.ambient();

    this.header();
    this.toaster = new Toaster(this, 205, UI_DEPTH + 300, 2);
    this.toaster.cx = 565;
    new Button(this, 188, 1005, 280, 72, '돌아가기', {
      skin: 'dark', fontSize: 28, onClick: () => this.scene.start('Title'),
    }).setDepth(UI_DEPTH);
    new Button(this, 1712, 1005, 320, 72, '게임 시작', {
      skin: 'gold', fontSize: 32, serif: true, onClick: () => startRun(this, session.difficulty),
    }).setDepth(UI_DEPTH);
    this.refreshAll(false);
    this.openPanel('townHall');
    this.cameras.main.fadeIn(250, 58, 34, 20);
  }

  private header() {
    panel(this, 48, 22, 398, 70).setDepth(UI_DEPTH);
    this.add.image(98, 55, ART.deco.rabbit).setDisplaySize(52, 52).setDepth(UI_DEPTH + 1);
    text(this, 140, 56, '토끼 마을', 36, TXT.main, { serif: true }).setOrigin(0, 0.5).setDepth(UI_DEPTH + 1);

    panel(this, 680, 22, 560, 70).setDepth(UI_DEPTH);
    text(this, 716, 56, '마을 발전도', 26, TXT.main, { bold: true }).setOrigin(0, 0.5).setDepth(UI_DEPTH + 1);
    this.add.rectangle(886, 56, 236, 16, COL.panel3).setOrigin(0, 0.5).setDepth(UI_DEPTH + 1);
    this.progFill = this.add.rectangle(886, 56, 236, 12, COL.leaf).setOrigin(0, 0.5).setDepth(UI_DEPTH + 2);
    this.progText = text(this, 1208, 56, '', 24, TXT.main, { bold: true }).setOrigin(1, 0.5).setDepth(UI_DEPTH + 1);

    panel(this, 1602, 22, 270, 70).setDepth(UI_DEPTH);
    this.add.image(SHARD_ICON.x, SHARD_ICON.y, ART.icon.shard).setDisplaySize(40, 40).setDepth(UI_DEPTH + 1);
    text(this, 1680, 56, '클로버', 26, TXT.main, { bold: true }).setOrigin(0, 0.5).setDepth(UI_DEPTH + 1);
    this.shardText = text(this, 1840, 56, '', 30, TXT.good, { bold: true }).setOrigin(1, 0.5).setDepth(UI_DEPTH + 1);
  }

  private progress(meta: MetaState) {
    let have = 0, total = 0;
    for (const b of BUILDINGS) { const l = levelOf(meta, b); have += l.lv; total += l.max; }
    return { have, total };
  }

  // ------------------------------------------------------------------ buildings on the map
  private makeBuilding(def: BuildingDef) {
    const p = PLOTS[def.id];
    const aura = this.add.image(p.x, p.y - 100 * p.s, ART.fx2.glow).setTint(0xffe08a).setDisplaySize(300 * p.s, 260 * p.s).setAlpha(0).setDepth(p.y / 10 - 1);
    const img = this.add.image(p.x, p.y, ART.building(def.id, 0)).setOrigin(BLD_ANCHOR.x / 260, BLD_ANCHOR.y / 240).setScale(p.s).setDepth(p.y / 10);
    const plate = this.add.container(p.x, p.y + 22).setDepth(200 + p.y / 10);
    const badge = this.add.container().setDepth(210 + p.y / 10).setVisible(false);
    const bglow = this.add.image(0, 0, ART.fx2.glow).setTint(0x9dff7a).setDisplaySize(74, 74).setAlpha(0.7);
    const bcirc = this.add.circle(0, 0, 20, 0x5fb84a, 1).setStrokeStyle(3, 0x24401a, 1);
    const bicon = this.add.image(0, -1, ART.icon2.up).setDisplaySize(30, 30);
    const badgeMark = this.add.container(0, 0, [bglow, bcirc, bicon]);
    badge.add(badgeMark);
    this.tweens.add({ targets: badgeMark, y: -5, duration: 620, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    this.tweens.add({ targets: bglow, alpha: 0.25, duration: 620, yoyo: true, repeat: -1 });
    const hit = this.add.zone(p.x, p.y - 77 * p.s, 240, 250).setDepth(300);
    hit.setInteractive({ useHandCursor: true });
    let pressed = false;
    hit.on('pointerdown', () => { if (this.busy || this.reveal) return; pressed = true; img.setScale(p.s * 0.97); });
    hit.on('pointerout', () => { pressed = false; img.setScale(p.s); });
    hit.on('pointerup', () => {
      img.setScale(p.s);
      if (!pressed) return;
      pressed = false;
      sfx.click();
      this.openPanel(def.id);
    });
    this.views.set(def.id, { def, img, aura, plate, badge, stage: -1 });
  }

  private refreshAll(animate: boolean) {
    const meta = getMeta();
    for (const v of this.views.values()) this.refreshBuilding(v, meta, animate);
    const { have, total } = this.progress(meta);
    this.progText.setText(`${have}/${total}`);
    const w = 236 * (total ? have / total : 0);
    if (animate) this.tweens.add({ targets: this.progFill, displayWidth: Math.max(0.01, w), duration: 500, ease: 'Cubic.out' });
    else this.progFill.setDisplaySize(Math.max(0.01, w), 12);
    if (!animate) this.shardText.setText(`${meta.shards}`);
    this.tutorialHint(meta);
  }

  private refreshBuilding(v: BView, meta: MetaState, _animate: boolean) {
    const { lv, max, next } = levelOf(meta, v.def);
    const stage = stageFor(lv, max);
    if (stage !== v.stage) {
      v.img.setTexture(ART.building(v.def.id, stage));
      const p = PLOTS[v.def.id];
      const sign = siteSignTop(p);
      if (stage === 0) v.badge.setPosition(sign.x + 40 * p.s, sign.y - 15);
      else v.badge.setPosition(p.x + 70 * p.s, p.y - 196 * p.s);
      v.stage = stage;
    }
    // max-level buildings glow softly
    this.tweens.killTweensOf(v.aura);
    if (lv >= max) { v.aura.setAlpha(0.25); this.tweens.add({ targets: v.aura, alpha: 0.5, duration: 1400, yoyo: true, repeat: -1, ease: 'Sine.inOut' }); }
    else v.aura.setAlpha(0);
    // name plate: name + one pip per level (or a padlock while the town hall is missing)
    v.plate.removeAll(true);
    const hallMissing = v.def.id !== 'townHall' && !meta.owned.includes('unseal');
    const name = this.add.text(0, 0, v.def.name, style(24, TXT.main, { bold: true })).setOrigin(0, 0.5);
    const pipW = max * 13;
    const lead = hallMissing ? 22 : 0;
    const w = lead + name.width + 12 + pipW + 22;
    v.plate.add(slice(this, 0, 0, w, 40, this.selected === v.def.id ? 'mint' : 'dark'));
    let x = -w / 2 + 11;
    if (hallMissing) { v.plate.add(this.add.image(x + 9, -1, ART.icon.lock).setDisplaySize(18, 18)); x += lead; }
    name.setPosition(x, -2); v.plate.add(name); x += name.width + 12;
    for (let i = 0; i < max; i++) {
      v.plate.add(this.add.circle(x + 5 + i * 13, -1, 5, i < lv ? 0xffc94a : 0x3a2214, 1).setStrokeStyle(1.5, i < lv ? 0xfff3b0 : 0xb08050, 1));
    }
    // buildable badge
    const can = !!next && blockReason(meta, next).kind === null;
    v.badge.setVisible(can);
  }

  private tutorialHint(meta: MetaState) {
    const need = !meta.owned.includes('unseal');
    if (!need) { this.hint?.destroy(); this.hint = null; return; }
    if (this.hint) return;
    const sign = siteSignTop(PLOTS.townHall);
    const c = this.add.container(sign.x + 53, sign.y - 58).setDepth(400);
    const t = this.add.text(0, -2, '마을 회관부터 지어 보세요!', style(24, TXT.main, { bold: true }));
    t.setOrigin(0.5);
    const bw = t.width + 36;
    c.add(slice(this, 0, 0, bw, 48, 'panel'));
    const tail = this.add.triangle(sign.x - c.x, 30, 0, 0, 20, 0, 10, 14, 0xfff4dc, 1).setStrokeStyle(2, 0x8a5530, 1);
    c.add([tail, t]);
    this.hint = c;
  }

  /** Little life on the map: drifting fireflies. */
  private ambient() {
    for (let i = 0; i < 14; i++) {
      const x = 40 + Math.random() * 1030, y = 220 + Math.random() * 650;
      const f = this.add.image(x, y, ART.fx2.spark).setDisplaySize(10, 10).setTint(0xfff3a0).setAlpha(0).setDepth(250).setBlendMode(Phaser.BlendModes.ADD);
      this.tweens.add({ targets: f, alpha: { from: 0, to: 0.9 }, x: x + (Math.random() - 0.5) * 60, y: y - 20 - Math.random() * 30, duration: 1800 + Math.random() * 1600, yoyo: true, repeat: -1, delay: Math.random() * 2000, ease: 'Sine.inOut' });
    }
  }

  // ------------------------------------------------------------------ building panel
  private openPanel(id: BuildingId) {
    if (this.busy) return;
    const previous = this.selected;
    const meta = getMeta();
    this.selected = id;
    if (previous && previous !== id) this.refreshBuilding(this.views.get(previous)!, meta, false);
    this.refreshBuilding(this.views.get(id)!, meta, false);
    if (!this.panelRoot) {
      this.panelRoot = this.add.container(PANEL_X, 0).setDepth(UI_DEPTH + 50);
      this.panelRoot.add(panel(this, 0, PANEL_Y, PANEL_W, PANEL_H));
      const close = new Button(this, PANEL_W - 56, PANEL_Y + 48, 64, 56, '×', {
        skin: 'dark', fontSize: 30, onClick: () => this.closePanel(),
      });
      this.panelBody = this.add.container(0, 0);
      this.panelRoot.add([this.panelBody, close]);
    }
    this.renderPanel(id, false);
  }

  private closePanel() {
    if (this.busy || !this.panelRoot) return;
    const previous = this.selected;
    this.panelRoot.destroy();
    this.panelRoot = null;
    this.panelBody = null;
    this.selected = null;
    if (previous) this.refreshBuilding(this.views.get(previous)!, getMeta(), false);
  }

  private renderPanel(id: BuildingId, popLevel: boolean) {
    const body = this.panelBody;
    if (!body) return;
    body.removeAll(true);
    const meta = getMeta();
    const def = BUILDING_BY_ID[id];
    const { lv, max, next } = levelOf(meta, def);
    const s = this;
    const T = PANEL_Y;
    // art thumbnail
    body.add(panel(s, 30, T + 26, 176, 150, 'inset'));
    body.add(s.add.image(118, T + 98, ART.fx2.glow).setTint(lv >= max ? 0xffe08a : 0xfff1d6).setDisplaySize(190, 150).setAlpha(lv >= max ? 0.7 : 0.35));
    body.add(s.add.image(118, T + 172, ART.building(id, stageFor(lv, max))).setOrigin(0.5, BLD_ANCHOR.y / 240).setScale(0.66));
    // title + level chip + description
    const nm = s.add.text(226, T + 52, def.name, style(36, TXT.main, { serif: true })).setOrigin(0, 0.5);
    body.add(nm);
    const chipTxt = lv >= max ? ` 최고 Lv.${max} ` : ` Lv.${lv} / ${max} `;
    body.add(s.add.text(nm.x + nm.width + 12, T + 54, chipTxt, style(24, '#ffffff', { bold: true, backgroundColor: lv >= max ? '#c2600e' : '#6e8a3e', stroke: INK_STROKE, strokeThickness: 2 })).setOrigin(0, 0.5));
    body.add(s.add.text(228, T + 84, def.desc, style(24, TXT.dim, { bold: true, wordWrap: { width: 418, useAdvancedWrap: true }, lineSpacing: 3 })));
    // level pips (bigger, under the description)
    for (let i = 0; i < max; i++) {
      const on = i < lv;
      body.add(s.add.image(240 + i * 36, T + 158, ART.icon.star).setDisplaySize(30, 30).setAlpha(on ? 1 : 0.25).setTint(on ? 0xffffff : 0x8a6646));
    }
    body.add(rule(s, PANEL_W / 2, T + 192, 560, 0.55));

    // level track
    const ty = T + 206;
    const avail = 432;
    const rh = Math.min(108, Math.floor(avail / max));
    const lineG = s.add.graphics();
    body.add(lineG);
    lineG.lineStyle(6, 0x8a5530, 0.35).lineBetween(70, ty + rh / 2, 70, ty + rh * (max - 0.5));
    lineG.lineStyle(6, 0x6cb94a, 1).lineBetween(70, ty + rh / 2, 70, ty + rh / 2 + rh * Math.max(0, Math.min(lv, max) - 1));
    def.levels.forEach((uid, i) => {
      const u = UPGRADE_BY_ID[uid];
      if (!u) return;
      const cy = ty + i * rh + rh / 2;
      const br = blockReason(meta, uid);
      const owned = br.kind === 'owned', isNext = uid === next;
      const row = s.add.container(0, cy);
      body.add(row);
      const rw = PANEL_W - 56, rhh = rh - 10;
      row.add(slice(s, 28 + rw / 2, 0, rw, rhh, owned ? 'inset' : isNext ? 'panel' : 'inset'));
      if (!owned && !isNext) row.add(s.add.rectangle(28 + rw / 2, 0, rw - 8, rhh - 8, 0x8a6646, 0.12));
      if (isNext) {
        const g = s.add.graphics();
        g.lineStyle(4, br.kind === null ? COL.carrot : 0xc8a070, 1).strokeRoundedRect(28, -rhh / 2, rw, rhh, 14);
        row.add(g);
        if (br.kind === null) s.tweens.add({ targets: g, alpha: 0.35, duration: 800, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
      }
      // icon medallion (or the recruits' portraits)
      const units = u.effect.unlockUnits ?? [];
      const medal = owned ? 0x6cb94a : isNext ? 0xffc94a : 0xb8a890;
      row.add(s.add.circle(70, 0, 27, medal, 1).setStrokeStyle(3, 0x4a2c1a, 1));
      if (units.length) {
        units.slice(0, 2).forEach((id2, k) => {
          const px = 70 + (k - (Math.min(2, units.length) - 1) / 2) * 30;
          const im = s.add.image(px, 0, ART.portrait(id2)).setDisplaySize(36, 36);
          if (!owned && !isNext) im.setTint(0x7a6a5a);
          row.add(im);
        });
      } else {
        const im = s.add.image(70, -1, levelIcon(u)).setDisplaySize(36, 36);
        if (!owned && !isNext) im.setAlpha(0.6);
        row.add(im);
      }
      row.add(s.add.text(108, -rhh / 2 + 12, `Lv.${i + 1}`, style(24, owned ? TXT.good : TXT.dim, { bold: true })));
      row.add(s.add.text(174, -rhh / 2 + 12, u.name, style(24, owned ? TXT.main : isNext ? TXT.main : TXT.dim, { bold: true })));
      row.add(s.add.text(108, -rhh / 2 + 37, u.desc, style(22, owned ? TXT.dim : isNext ? TXT.gold : TXT.dim, {
        bold: true, wordWrap: { width: 418, useAdvancedWrap: true },
      })));
      // right: state
      const rx = PANEL_W - 44;
      if (owned) {
        row.add(s.add.image(rx - 52, 0, ART.icon.star).setDisplaySize(30, 30));
        row.add(s.add.text(rx, 0, '완료', style(24, TXT.good, { bold: true })).setOrigin(1, 0.5));
      } else if (br.kind === 'hall' || br.kind === 'prev') {
        row.add(s.add.image(rx - 14, -12, ART.icon.lock).setDisplaySize(24, 24).setAlpha(0.8));
        row.add(s.add.text(rx, 14, br.text, style(24, TXT.dim, { bold: true })).setOrigin(1, 0.5));
        this.costTag(row, rx - 40, -12, u.cost, TXT.dim, 0.85, 24);
      } else {
        const ok = br.kind === null;
        this.costTag(row, rx, -6, u.cost, ok ? TXT.gold : TXT.bad, 1, 24);
        row.add(s.add.text(rx, 20, ok ? '지을 수 있어요' : br.text, style(24, ok ? TXT.good : TXT.bad, { bold: true })).setOrigin(1, 0.5));
      }
      if (popLevel && i === lv - 1) {
        row.setScale(1.04); s.tweens.add({ targets: row, scale: 1, duration: 360, ease: 'Back.out' });
        const shine = s.add.rectangle(28 + rw / 2, 0, rw, rhh, 0xffffff, 0.7); row.add(shine);
        s.tweens.add({ targets: shine, alpha: 0, duration: 500, onComplete: () => shine.destroy() });
      }
    });

    // big build button
    const by = T + PANEL_H - 74;
    const note = s.add.text(PANEL_W / 2, by - 54, '지은 건물의 효과는 다음 게임부터 적용돼요', style(24, TXT.dim, { bold: true })).setOrigin(0.5);
    body.add(note);
    if (!next) {
      const done = new Button(s, PANEL_W / 2, by, 460, 76, '최고 레벨 달성!', { skin: 'arcane', fontSize: 27, serif: true, icon: ART.icon.star, iconSize: 36, onClick: () => this.celebrate(id) });
      body.add(done);
      return;
    }
    const nu = UPGRADE_BY_ID[next];
    const br = blockReason(meta, next);
    if (br.kind === 'hall') {
      body.add(new Button(s, PANEL_W / 2, by, 570, 76, '마을 회관 먼저 짓기', { skin: 'dark', fontSize: 25, icon: ART.building('townHall', 0), iconSize: 52, sub: '다른 건물은 마을 회관이 있어야 지을 수 있어요', subSize: 24, onClick: () => this.openPanel('townHall') }));
      return;
    }
    const verb = lv === 0 ? '건설하기' : `Lv.${lv + 1} 업그레이드`;
    const btn = new Button(s, PANEL_W / 2, by, 460, 80, verb, {
      skin: 'gold', fontSize: 28, serif: true, icon: ART.icon2.hammer, iconSize: 40,
      sub: br.kind === null ? `클로버 ${nu.cost}개 사용` : br.kind === 'shards' ? `클로버가 부족해요 (${meta.shards}/${nu.cost})` : br.text, subSize: 24,
      onClick: () => this.buy(id, next),
    });
    btn.setEnabled(br.kind === null);
    if (br.kind === null) s.tweens.add({ targets: btn, scale: 1.03, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    body.add(btn);
  }

  private costTag(row: Phaser.GameObjects.Container, rx: number, y: number, cost: number, color: string, alpha: number, size: number) {
    const t = this.add.text(rx, y, `${cost}`, style(size, color, { bold: true })).setOrigin(1, 0.5).setAlpha(alpha);
    const ic = this.add.image(t.x - t.width - size * 0.7, y, ART.icon.shard).setDisplaySize(size + 6, size + 6).setAlpha(alpha);
    row.add([t, ic]);
  }

  // ------------------------------------------------------------------ buying + build animation
  private buy(id: BuildingId, upId: string) {
    if (this.busy) return;
    const meta = getMeta();
    const u = UPGRADE_BY_ID[upId];
    const before = meta.shards;
    const r = buyUpgrade(meta, upId);
    if (!r.ok) { this.toaster.show(r.reason, TXT.bad); sfx.error(); return; }
    saveMeta(session.store, meta);
    this.busy = true;
    const v = this.views.get(id)!;
    const p = PLOTS[id];
    const targetY = p.y - 90 * p.s;
    // 1) clovers fly from the purse to the building; the purse counts down
    const n = Math.min(12, 4 + Math.floor(u.cost / 6));
    for (let i = 0; i < n; i++) {
      const c = this.add.image(SHARD_ICON.x, SHARD_ICON.y, ART.icon.shard).setDisplaySize(30, 30).setScrollFactor(0).setDepth(UI_DEPTH + 200);
      const o = { t: 0 }, sx = SHARD_ICON.x + (Math.random() - 0.5) * 20, sy = SHARD_ICON.y + 10;
      const midX = (sx + p.x) / 2 + (Math.random() - 0.5) * 220, midY = 140 + Math.random() * 120;
      this.tweens.add({
        targets: o, t: 1, duration: 560, delay: i * 40, ease: 'Sine.in',
        onUpdate: () => { const t = o.t, q = 1 - t; c.setPosition(q * q * sx + 2 * q * t * midX + t * t * p.x, q * q * sy + 2 * q * t * midY + t * t * targetY); c.setAngle(t * 360); },
        onComplete: () => { c.destroy(); if (i % 3 === 0) sfx.coin(0); },
      });
    }
    const cnt = { v: before };
    this.tweens.add({ targets: cnt, v: meta.shards, duration: 520, onUpdate: () => this.shardText.setText(`${Math.round(cnt.v)}`), onComplete: () => this.shardText.setText(`${meta.shards}`) });
    this.tweens.add({ targets: this.shardText, scale: 1.18, duration: 120, yoyo: true });
    this.floatUi(SHARD_ICON.x + 60, SHARD_ICON.y + 40, `-${u.cost}`, '#ff9a9a');

    // 2) hammer + dust + shake
    const hx = p.x + 64 * p.s, hy = p.y - 150 * p.s;
    const hammer = this.add.image(hx, hy, ART.icon2.hammer).setDisplaySize(64, 64).setDepth(420).setAngle(-50).setAlpha(0);
    this.tweens.add({ targets: hammer, alpha: 1, duration: 120, delay: 520 });
    const hits = 3;
    for (let k = 0; k < hits; k++) {
      this.after(560 + k * 230, () => {
        this.tweens.add({ targets: hammer, angle: 20, duration: 90, yoyo: true, ease: 'Quad.in' });
        this.after(90, () => {
          sfx.hit();
          this.dust(p.x + (Math.random() - 0.5) * 120 * p.s, p.y - 6, 7);
          this.tweens.add({ targets: v.img, x: p.x + (k % 2 ? 4 : -4), duration: 50, yoyo: true, onComplete: () => v.img.setX(p.x) });
          this.cameras.main.shake(80, 0.0025);
        });
      });
    }
    // 3) the building grows into its new stage
    this.after(560 + hits * 230 + 120, () => {
      hammer.destroy();
      const { lv, max } = levelOf(meta, v.def);
      const stage = stageFor(lv, max);
      this.dust(p.x, p.y - 4, 16, 1.6);
      v.img.setTexture(ART.building(id, stage)); v.stage = stage;
      v.img.setScale(p.s * 0.82, p.s * 0.7);
      this.tweens.add({ targets: v.img, scaleX: p.s, scaleY: p.s, duration: 520, ease: 'Back.out', easeParams: [2.2] });
      const flash = this.add.image(v.img.x, v.img.y, v.img.texture.key).setOrigin(v.img.originX, v.img.originY).setScale(p.s).setDepth(v.img.depth + 0.1)
        .setTintMode(Phaser.TintModes.FILL).setTint(0xffffff).setAlpha(0.85);
      this.tweens.add({ targets: flash, alpha: 0, duration: 420, delay: 80, onComplete: () => flash.destroy() });
      const ring = this.add.image(p.x, p.y - 90 * p.s, ART.fx2.ring).setTint(0xffe08a).setDisplaySize(80, 80).setDepth(430).setBlendMode(Phaser.BlendModes.ADD);
      this.tweens.add({ targets: ring, displayWidth: 380 * p.s, displayHeight: 380 * p.s, alpha: 0, duration: 650, ease: 'Cubic.out', onComplete: () => ring.destroy() });
      this.sparkleBurst(p.x, p.y - 100 * p.s, 18);
      sfx.merge();
      const label = lv === 1 ? `${v.def.name} 완공!` : `Lv.${lv} 완성!`;
      this.floatWorld(p.x, p.y - 210 * p.s, label);
      this.toaster.show(`${u.name} — ${u.desc}`, TXT.gold, 2200);
      this.refreshAll(true);
      if (this.selected === id) this.renderPanel(id, true);
      const units = u.effect.unlockUnits ?? [];
      this.after(units.length ? 700 : 300, () => {
        this.busy = false;
        if (units.length) this.showRecruits(units);
        else if (id === 'townHall') this.toaster.show('이제 다른 건물도 지을 수 있어요!', TXT.good, 2200);
      });
    });
  }

  /** Delay via a tween counter (Phaser 4's Clock fired the first delayedCall of a scene seconds late). */
  private after(ms: number, fn: () => void) {
    this.tweens.addCounter({ from: 0, to: 1, duration: Math.max(1, ms), onComplete: () => { if (this.scene.isActive()) fn(); } });
  }

  private celebrate(id: BuildingId) {
    const p = PLOTS[id];
    this.sparkleBurst(p.x, p.y - 100 * p.s, 10);
    sfx.click();
  }

  private dust(x: number, y: number, n: number, k = 1) {
    for (let i = 0; i < n; i++) {
      const d = this.add.image(x + (Math.random() - 0.5) * 30 * k, y, 'uix_dot').setTint(Math.random() < 0.5 ? 0xd9b27a : 0xf0dcc0).setDepth(425)
        .setDisplaySize(18 * k, 18 * k).setAlpha(0.9);
      const a = Math.PI + Math.random() * Math.PI, dist = (30 + Math.random() * 60) * k;
      this.tweens.add({ targets: d, x: d.x + Math.cos(a) * dist, y: d.y + Math.sin(a) * dist * 0.5 - 10, displayWidth: 46 * k, displayHeight: 46 * k, alpha: 0, duration: 520 + Math.random() * 300, ease: 'Cubic.out', onComplete: () => d.destroy() });
    }
  }

  private sparkleBurst(x: number, y: number, n: number) {
    for (let i = 0; i < n; i++) {
      const sp = this.add.image(x, y, ART.fx2.spark).setTint(i % 2 ? 0xffe08a : 0xffffff).setDisplaySize(20, 20).setDepth(430).setBlendMode(Phaser.BlendModes.ADD);
      const a = Math.random() * Math.PI * 2, dist = 60 + Math.random() * 110;
      this.tweens.add({ targets: sp, x: x + Math.cos(a) * dist, y: y + Math.sin(a) * dist * 0.8, angle: 180, alpha: 0, duration: 700 + Math.random() * 400, ease: 'Cubic.out', onComplete: () => sp.destroy() });
    }
  }

  private floatWorld(x: number, y: number, s: string) {
    const t = this.add.text(x, y, s, style(30, TXT.honey, { serif: true, stroke: INK_STROKE, strokeThickness: 7 })).setOrigin(0.5).setDepth(440).setScale(0.4);
    this.tweens.add({ targets: t, scale: 1, duration: 300, ease: 'Back.out' });
    this.tweens.add({ targets: t, y: y - 50, alpha: 0, delay: 1000, duration: 500, onComplete: () => t.destroy() });
  }
  private floatUi(x: number, y: number, s: string, col: string) {
    const t = this.add.text(x, y, s, style(24, col, { bold: true, stroke: INK_STROKE, strokeThickness: 5 })).setOrigin(0.5).setScrollFactor(0).setDepth(UI_DEPTH + 210);
    this.tweens.add({ targets: t, y: y + 30, alpha: 0, duration: 900, ease: 'Cubic.out', onComplete: () => t.destroy() });
  }

  // ------------------------------------------------------------------ recruit reveal
  private showRecruits(ids: string[]) {
    const s = this;
    const root = s.add.container(0, 0).setScrollFactor(0).setDepth(UI_DEPTH + 400);
    this.reveal = root;
    const veil = s.add.rectangle(0, 0, GAME_W, GAME_H, 0x2a1a10, 0).setOrigin(0).setInteractive();
    root.add(veil);
    s.tweens.add({ targets: veil, fillAlpha: 0.86, duration: 260 });
    const rays = s.add.image(GAME_W / 2, 520, ART.fx2.ray).setDisplaySize(900, 900).setTint(0xffe08a).setAlpha(0).setBlendMode(Phaser.BlendModes.ADD);
    root.add(rays);
    s.tweens.add({ targets: rays, alpha: 0.35, duration: 500 });
    s.tweens.add({ targets: rays, angle: 360, duration: 24000, repeat: -1 });
    const title = text(s, GAME_W / 2, 194, '새 토끼 친구 합류!', 48, TXT.honey, { serif: true, stroke: INK_STROKE, strokeThickness: 9 }).setScale(0.3);
    root.add(title);
    s.tweens.add({ targets: title, scale: 1, duration: 420, ease: 'Back.out' });
    root.add(text(s, GAME_W / 2, 256, '이제 상점에 나오기 시작해요', 24, TXT.cream, { bold: true, stroke: INK_STROKE, strokeThickness: 4 }));
    const n = ids.length, gap = 300;
    ids.forEach((id, i) => {
      const def = UNIT_BY_ID[id];
      const x = GAME_W / 2 + (i - (n - 1) / 2) * gap, y = 503;
      const card = s.add.container(x, y);
      root.add(card);
      const r = def?.rarity ?? 'common';
      const k = 1.45;
      const front = s.add.container(0, 0);
      front.add(s.add.image(0, 0, ART.fx2.glow).setTint(RARITY_COLOR[r]).setDisplaySize(340, 380).setAlpha(0.55));
      front.add(s.add.image(0, 0, ART.frame(r)).setScale(k));
      front.add(s.add.image(0, (10 + 74 - 110) * k, ART.portrait(id)).setDisplaySize(148 * k, 148 * k));
      front.add(s.add.text(0, (187 - 110) * k, def?.name ?? id, style(30, TXT.main, { serif: true })).setOrigin(0.5));
      const syn = def ? synergyOfRole(def.role) : undefined;
      const info = def ? `${def.job} · ${RARITY_LABEL[r]}` : '';
      front.add(s.add.text(0, 196, info, style(24, TXT.cream, { bold: true, stroke: INK_STROKE, strokeThickness: 4 })).setOrigin(0.5));
      if (def) front.add(s.add.text(0, 228, `${ROLE_LABEL[def.role]}${syn ? ` · ${syn.name} 시너지` : ''}`, style(24, deepen(syn?.color ?? 0xffffff, 0) , { bold: true, stroke: INK_STROKE, strokeThickness: 4 })).setOrigin(0.5));
      const origin = def ? synergyOfOrigin(def.origin) : undefined;
      if (origin) front.add(s.add.text(0, 260, `출신 · ${origin.name}`, style(24, deepen(origin.color, 0), { bold: true, stroke: INK_STROKE, strokeThickness: 4 })).setOrigin(0.5));
      const back = s.add.container(0, 0);
      back.add(slice(s, 0, 0, 168 * k, 220 * k, 'panel'));
      back.add(s.add.image(0, -10, ART.deco.clover).setDisplaySize(120, 120));
      back.add(s.add.text(0, 92, '?', style(54, TXT.gold, { serif: true })).setOrigin(0.5));
      card.add([front, back]);
      front.setVisible(false);
      card.setScale(0.2).setAlpha(0);
      const d = 300 + i * 420;
      s.tweens.add({ targets: card, scale: 1, alpha: 1, duration: 320, delay: d, ease: 'Back.out' });
      s.tweens.add({
        targets: card, scaleX: 0, duration: 160, delay: d + 520, ease: 'Quad.in',
        onComplete: () => {
          back.setVisible(false); front.setVisible(true);
          s.tweens.add({ targets: card, scaleX: 1, duration: 260, ease: 'Back.out' });
          sfx.merge();
          for (let j = 0; j < 14; j++) {
            const sp = s.add.image(x, y - 40, ART.fx2.spark).setTint(RARITY_COLOR[r]).setDisplaySize(24, 24).setBlendMode(Phaser.BlendModes.ADD).setScrollFactor(0);
            root.add(sp);
            const a = Math.random() * Math.PI * 2, dist = 120 + Math.random() * 120;
            s.tweens.add({ targets: sp, x: x + Math.cos(a) * dist, y: y - 40 + Math.sin(a) * dist, alpha: 0, duration: 800, ease: 'Cubic.out', onComplete: () => sp.destroy() });
          }
        },
      });
    });
    const ok = new Button(s, GAME_W / 2, 875, 320, 78, '좋아요!', {
      skin: 'gold', fontSize: 30, serif: true, onClick: () => {
        ok.setEnabled(false);
        s.tweens.add({ targets: [root, ok], alpha: 0, duration: 220, onComplete: () => {
          root.destroy();
          ok.destroy();
          this.reveal = null;
        } });
      },
    });
    // 전체 화면 입력막보다 위에 확인 버튼을 배치합니다.
    ok.setDepth(UI_DEPTH + 401).setVisible(false);
    this.after(600 + n * 420, () => {
      ok.setVisible(true).setAlpha(0);
      s.tweens.add({ targets: ok, alpha: 1, duration: 300 });
    });
  }
}
