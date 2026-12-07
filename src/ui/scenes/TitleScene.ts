import Phaser from 'phaser';
import { GAME_SUBTITLE, GAME_TITLE, PORTRAIT_W as GAME_W, PORTRAIT_H as GAME_H } from '../../config';
import { portraitCamera } from '../portrait';
import { ART, ART_ANCHORS } from '../../art';
import { UNITS, type Difficulty } from '../../game';
import { TXT, INK_STROKE, text } from '../theme';
import { Button, panel, rule } from '../widgets';
import { DIFF_LABEL, diffDesc, getMeta, session, setDifficulty } from '../session';

const DIFFS: Difficulty[] = ['easy', 'normal', 'hard'];

export class TitleScene extends Phaser.Scene {
  private diffButtons: Button[] = [];
  private diffDescText!: Phaser.GameObjects.Text;

  constructor() { super('Title'); }

  create() {
    portraitCamera(this);
    this.diffButtons = [];
    const meta = getMeta();
    const cx = GAME_W / 2;
    this.add.image(cx, GAME_H / 2, ART.bg.title).setDisplaySize(GAME_W, GAME_H);
    this.add.image(0, 0, 'uix_vignette').setOrigin(0).setDisplaySize(GAME_W, GAME_H).setAlpha(0.3);

    // storybook logo: rabbit sticker + two-line rounded title (Jua) + ribbon subtitle
    const glow = this.add.image(cx, 270, ART.fx2.glow).setTint(0xffe6a0).setDisplaySize(700, 360).setAlpha(0.55);
    this.tweens.add({ targets: glow, alpha: 0.75, duration: 2200, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    const bunny = this.add.image(cx, 116, ART.deco.rabbit).setDisplaySize(112, 112);
    this.tweens.add({ targets: bunny, y: 108, duration: 1100, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    const [l1, l2] = splitTitle(GAME_TITLE);
    const logo = (y: number, str: string, size: number) => {
      const t = text(this, cx, y, str, size, '#fff8e0', { title: true, stroke: '#5c3519', strokeThickness: Math.round(size / 7),
        shadow: { offsetX: 0, offsetY: 7, color: 'rgba(74,44,26,0.55)', blur: 4, fill: true, stroke: true } });
      const grad = t.context.createLinearGradient(0, 0, 0, t.height);
      grad.addColorStop(0.2, '#fffbe8'); grad.addColorStop(0.55, '#ffd45a'); grad.addColorStop(0.9, '#ff9a3a');
      t.setFill(grad as unknown as string);
      return t;
    };
    logo(210, l1, 74);
    const big = logo(304, l2, 112);
    const orn = (x: number, key: string, ang: number) => {
      const o = this.add.image(x, 300, key).setDisplaySize(84, 84).setAngle(ang);
      this.tweens.add({ targets: o, angle: ang + (ang > 0 ? -10 : 10), duration: 1300, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    };
    orn(cx - big.width / 2 - 52, ART.deco.carrot, -24);
    orn(cx + big.width / 2 + 52, ART.deco.clover, 18);
    this.add.image(cx, 404, ART.ui.banner).setDisplaySize(470, 100);
    text(this, cx, 406, GAME_SUBTITLE, 24, '#4a2e1c', { bold: true });

    // a parade of the cast
    const cast = UNITS.slice(0, 10);
    const startX = cx - (cast.length - 1) * 30;
    cast.forEach((u, i) => {
      const x = startX + i * 60, y = 560 + (i % 2) * 34;
      this.add.image(x, y + 52, 'uix_shadow').setDisplaySize(70, 18).setAlpha(0.8);
      const img = this.add.image(x, y + 56, ART.unit(u.id)).setOrigin(0.5, ART_ANCHORS.unit.originY).setScale(0.82);
      this.tweens.add({ targets: img, y: y + 50, duration: 900 + i * 37, yoyo: true, repeat: -1, ease: 'Sine.inOut', delay: i * 90 });
    });

    // difficulty selector
    panel(this, 60, 700, 600, 196);
    text(this, cx, 734, '난이도', 26, TXT.gold, { serif: true });
    DIFFS.forEach((d, i) => {
      const b = new Button(this, cx + (i - 1) * 186, 796, 172, 62, DIFF_LABEL[d], {
        skin: 'dark', fontSize: 25, onClick: () => { setDifficulty(d); this.refreshDiff(); },
      });
      this.diffButtons.push(b);
    });
    this.diffDescText = text(this, cx, 858, '', 24, TXT.dim, { bold: true });
    this.refreshDiff();

    // main buttons
    new Button(this, cx, 976, 430, 90, '게임 시작', {
      skin: 'gold', fontSize: 36, serif: true, onClick: () => this.scene.start('Game', { difficulty: session.difficulty }),
    });
    new Button(this, cx, 1080, 430, 76, '토끼 마을 꾸미기', {
      skin: 'arcane', fontSize: 27, icon: ART.icon.shard, iconSize: 36, sub: `클로버 ${meta.shards}개 보유 · 건물 업그레이드`, subSize: 24,
      onClick: () => this.scene.start('Meta'),
    });

    // stats
    const s = meta.stats;
    const clears = meta.clears.length ? ` · 클리어 ${meta.clears.map(c => DIFF_LABEL[c.difficulty]).filter((v, i, a) => a.indexOf(v) === i).join('/')}` : '';
    text(this, cx, 1166, `플레이 ${s.runs}회 · 승리 ${s.wins}회 · 최고 웨이브 ${s.bestWave}${clears}`, 24, TXT.cream, { bold: true, stroke: INK_STROKE, strokeThickness: 4 });

    // font credits
    // credits (CC BY 3.0 requires visible attribution for the game-icons.net icons)
    rule(this, cx, 1214, 280, 0.6);
    text(this, cx, 1244, '폰트: Pretendard · 배민 주아체 (OFL)\n아이콘: game-icons.net (CC BY 3.0)', 24, TXT.cream, { bold: true, align: 'center', stroke: INK_STROKE, strokeThickness: 3 });
  }

  private refreshDiff() {
    DIFFS.forEach((d, i) => this.diffButtons[i].setSkin(d === session.difficulty ? 'gold' : 'dark'));
    this.diffDescText.setText(diffDesc(session.difficulty));
  }
}

/** Split the title into two logo lines at the last space ('토끼 마을 수비대' → '토끼 마을' / '수비대'). */
function splitTitle(t: string): [string, string] {
  const i = t.lastIndexOf(' ');
  return i > 0 ? [t.slice(0, i), t.slice(i + 1)] : ['', t];
}
