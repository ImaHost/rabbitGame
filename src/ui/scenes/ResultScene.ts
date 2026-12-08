import Phaser from 'phaser';
import { GAME_W, GAME_H } from '../../config';
import { menuBackground } from '../menuBackground';
import { ART, ART_ANCHORS } from '../../art';
import { RELIC_BY_ID, type Difficulty } from '../../game';
import { COL, TXT, INK_STROKE, text } from '../theme';
import { Button, panel, rule } from '../widgets';
import { DIFF_LABEL, getMeta, session } from '../session';
import { startRun } from '../startRun';

export interface ResultData {
  cleared: boolean;
  wavesCleared: number;
  totalWaves: number;
  shardsEarned: number;
  difficulty: Difficulty;
  relics: string[];
  units: string[]; // 마지막 전투에 배치된 유닛의 종류
}

export class ResultScene extends Phaser.Scene {
  constructor() { super('Result'); }

  create(data: ResultData) {
    const meta = getMeta();
    const cx = 520;
    const summaryX = 1008;
    const summaryW = 792;
    const summaryCenter = summaryX + summaryW / 2;
    const win = !!data?.cleared;
    menuBackground(this, 'wcsrc_bg_battlefield', ART.bg.game);
    this.add.image(0, 0, 'uix_vignette').setOrigin(0).setDisplaySize(GAME_W, GAME_H).setAlpha(0.35);
    const glow = this.add.image(cx, 350, ART.fx2.glow).setTint(win ? COL.gold : COL.crimson).setBlendMode(Phaser.BlendModes.ADD)
      .setDisplaySize(640, 260).setAlpha(win ? 0.4 : 0.32);
    this.tweens.add({ targets: glow, alpha: win ? 0.55 : 0.42, duration: 1800, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    if (win) {
      const rays = this.add.image(cx, 350, ART.fx2.ray).setTint(COL.gold).setBlendMode(Phaser.BlendModes.ADD).setDisplaySize(560, 560).setAlpha(0.25);
      this.tweens.add({ targets: rays, angle: 360, duration: 24000, repeat: -1 });
    }

    const head = text(this, cx, 336, win ? '스테이지 클리어' : '패배', 72, win ? TXT.honey : '#ff9aa6',
      { serif: true, stroke: INK_STROKE, strokeThickness: 10, shadow: { offsetX: 0, offsetY: 6, color: 'rgba(58,34,20,0.5)', blur: 4, fill: true, stroke: true } });
    head.setScale(0.4).setAlpha(0);
    this.tweens.add({ targets: head, scale: 1, alpha: 1, duration: 520, ease: 'Back.out' });
    rule(this, cx, 407, 360, 0.9);
    text(this, cx, 453, win ? '토끼 마을을 지켜냈습니다' : '마을이 함락되었습니다', 32, TXT.main, { serif: true });

    const relicIds = data?.relics ?? [];
    const statsY = relicIds.length ? 712 : 645;
    panel(this, summaryX, 138, summaryW, statsY + 57 - 138);
    const rowLeft = summaryX + 48;
    const rowRight = summaryX + summaryW - 48;
    const rows: [string, string, string][] = [
      ['난이도', DIFF_LABEL[data?.difficulty ?? 'normal'], TXT.main],
      ['클리어한 웨이브', `${data?.wavesCleared ?? 0} / ${data?.totalWaves ?? 20}`, TXT.main],
      ['획득 클로버', `+${data?.shardsEarned ?? 0}`, TXT.gold],
      ['보유 클로버', `${meta.shards}`, TXT.gold],
    ];
    rows.forEach(([k, v, c], i) => {
      const y = 220 + i * 79;
      text(this, rowLeft, y, k, 24, TXT.dim, { bold: true }).setOrigin(0, 0.5);
      const vt = text(this, rowRight, y, v, 30, c, { bold: true }).setOrigin(1, 0.5);
      if (i === 2 || i === 3) this.add.image(rowRight - vt.width - 22, y, ART.icon.shard).setDisplaySize(30, 30);
      if (i < rows.length - 1) this.add.rectangle(rowLeft, y + 39, rowRight - rowLeft, 2, COL.line, 0.35).setOrigin(0, 0.5);
    });
    rule(this, summaryCenter, 509, 640, 0.75);
    const tip = text(this, summaryCenter, relicIds.length ? 637 : 565, relicIds.length ? '' : '획득한 유물 없음', 24, TXT.main, {
      bold: true, align: 'center', wordWrap: { width: 678, useAdvancedWrap: true },
    });
    relicIds.forEach((id, i) => {
      const x = summaryCenter + (i - (relicIds.length - 1) / 2) * 66;
      const img = this.add.image(x, 561, ART.relic(id)).setDisplaySize(56, 56).setInteractive({ useHandCursor: true });
      img.on('pointerup', () => tip.setText(`${RELIC_BY_ID[id]?.name ?? id} — ${RELIC_BY_ID[id]?.desc ?? ''}`));
    });
    text(this, summaryCenter, statsY, `플레이 ${meta.stats.runs}회 · 승리 ${meta.stats.wins}회 · 최고 웨이브 ${meta.stats.bestWave}`, 24, TXT.main, { bold: true });

    // 마지막 전투에 배치한 토끼를 보여 줍니다.
    const units = (data?.units ?? []).slice(0, 8);
    units.forEach((id, i) => {
      const x = cx + (i - (units.length - 1) / 2) * 96;
      this.add.image(x, 740, 'uix_shadow').setDisplaySize(60, 16).setAlpha(0.8);
      const img = this.add.image(x, 742, ART.unit(id)).setOrigin(0.5, ART_ANCHORS.unit.originY).setScale(0.70);
      this.tweens.add({ targets: img, y: 734, duration: 600 + i * 50, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    });

    new Button(this, 460, 956, 320, 88, '타이틀로', {
      skin: 'dark', fontSize: 30, serif: true, onClick: () => this.scene.start('Title'),
    });
    new Button(this, 960, 956, 416, 88, '토끼 마을 꾸미기', {
      skin: 'dark', fontSize: 28, icon: ART.icon.shard, iconSize: 36, onClick: () => this.scene.start('Meta'),
    });
    new Button(this, 1460, 956, 320, 88, '다시 하기', {
      skin: 'gold', fontSize: 32, serif: true, onClick: () => startRun(this, data?.difficulty ?? session.difficulty),
    });
  }
}
