import Phaser from 'phaser';
import { PORTRAIT_W as GAME_W, PORTRAIT_H as GAME_H } from '../../config';
import { portraitCamera } from '../portrait';
import { ART, ART_ANCHORS } from '../../art';
import { RELIC_BY_ID, type Difficulty } from '../../game';
import { COL, TXT, INK_STROKE, text } from '../theme';
import { Button, panel, rule } from '../widgets';
import { DIFF_LABEL, getMeta } from '../session';

export interface ResultData {
  cleared: boolean;
  wavesCleared: number;
  totalWaves: number;
  shardsEarned: number;
  difficulty: Difficulty;
  relics: string[];
  units: string[]; // defIds of the final board, for flavor
}

export class ResultScene extends Phaser.Scene {
  constructor() { super('Result'); }

  create(data: ResultData) {
    portraitCamera(this);
    const meta = getMeta();
    const cx = GAME_W / 2;
    const win = !!data?.cleared;
    this.add.image(cx, GAME_H / 2, ART.bg.game).setDisplaySize(GAME_W, GAME_H);
    this.add.image(0, 0, 'uix_vignette').setOrigin(0).setDisplaySize(GAME_W, GAME_H).setAlpha(0.35);
    const glow = this.add.image(cx, 236, ART.fx2.glow).setTint(win ? COL.gold : COL.crimson).setBlendMode(Phaser.BlendModes.ADD)
      .setDisplaySize(640, 260).setAlpha(win ? 0.4 : 0.32);
    this.tweens.add({ targets: glow, alpha: win ? 0.55 : 0.42, duration: 1800, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    if (win) {
      const rays = this.add.image(cx, 236, ART.fx2.ray).setTint(COL.gold).setBlendMode(Phaser.BlendModes.ADD).setDisplaySize(560, 560).setAlpha(0.25);
      this.tweens.add({ targets: rays, angle: 360, duration: 24000, repeat: -1 });
    }

    const head = text(this, cx, 232, win ? '스테이지 클리어' : '패배', 72, win ? TXT.honey : '#ff9aa6',
      { serif: true, stroke: INK_STROKE, strokeThickness: 10, shadow: { offsetX: 0, offsetY: 6, color: 'rgba(58,34,20,0.5)', blur: 4, fill: true, stroke: true } });
    head.setScale(0.4).setAlpha(0);
    this.tweens.add({ targets: head, scale: 1, alpha: 1, duration: 520, ease: 'Back.out' });
    rule(this, cx, 290, 360, 0.9);
    text(this, cx, 324, win ? '토끼 마을을 지켜냈습니다' : '마을이 함락되었습니다', 26, TXT.cream, { serif: true, stroke: INK_STROKE, strokeThickness: 5 });

    panel(this, 80, 382, 560, 412);
    const rows: [string, string, string][] = [
      ['난이도', DIFF_LABEL[data?.difficulty ?? 'normal'], TXT.main],
      ['클리어한 웨이브', `${data?.wavesCleared ?? 0} / ${data?.totalWaves ?? 20}`, TXT.main],
      ['획득 클로버', `+${data?.shardsEarned ?? 0}`, TXT.gold],
      ['보유 클로버', `${meta.shards}`, TXT.gold],
    ];
    rows.forEach(([k, v, c], i) => {
      const y = 438 + i * 64;
      text(this, 120, y, k, 24, TXT.dim, { bold: true }).setOrigin(0, 0.5);
      const vt = text(this, 600, y, v, 30, c, { bold: true }).setOrigin(1, 0.5);
      if (i === 2 || i === 3) this.add.image(600 - vt.width - 22, y, ART.icon.shard).setDisplaySize(30, 30);
      if (i < rows.length - 1) this.add.rectangle(120, y + 32, 480, 2, COL.line, 0.35).setOrigin(0, 0.5);
    });
    const relicIds = data?.relics ?? [];
    if (relicIds.length) {
      relicIds.forEach((id, i) => {
        const x = cx + (i - (relicIds.length - 1) / 2) * 56;
        const img = this.add.image(x, 724, ART.relic(id)).setDisplaySize(48, 48).setInteractive();
        img.on('pointerup', () => tip.setText(`${RELIC_BY_ID[id]?.name ?? id} — ${RELIC_BY_ID[id]?.desc ?? ''}`));
      });
    } else text(this, cx, 726, '획득한 유물 없음', 24, TXT.dim, { bold: true });
    const tip = text(this, cx, 698, '', 24, TXT.dim, { bold: true, align: 'center', wordWrap: { width: 520, useAdvancedWrap: true } }).setOrigin(0.5, 1);
    text(this, cx, 771, `플레이 ${meta.stats.runs}회 · 승리 ${meta.stats.wins}회 · 최고 웨이브 ${meta.stats.bestWave}`, 24, TXT.dim, { bold: true });

    // final squad
    const units = (data?.units ?? []).slice(0, 8);
    units.forEach((id, i) => {
      const x = cx + (i - (units.length - 1) / 2) * 76;
      this.add.image(x, 922, 'uix_shadow').setDisplaySize(60, 16).setAlpha(0.8);
      const img = this.add.image(x, 924, ART.unit(id)).setOrigin(0.5, ART_ANCHORS.unit.originY).setScale(0.62);
      this.tweens.add({ targets: img, y: 916, duration: 600 + i * 50, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    });

    new Button(this, cx, 1040, 430, 88, '타이틀로', { skin: 'gold', fontSize: 32, serif: true, onClick: () => this.scene.start('Title') });
    new Button(this, cx, 1150, 430, 72, '토끼 마을 꾸미기', { skin: 'arcane', fontSize: 26, icon: ART.icon.shard, iconSize: 32, onClick: () => this.scene.start('Meta') });
  }
}
