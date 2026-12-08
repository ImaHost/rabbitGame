import Phaser from 'phaser';
import { GAME_SUBTITLE, GAME_TITLE, GAME_W, GAME_H } from '../../config';
import { menuBackground } from '../menuBackground';
import { ART, ART_ANCHORS } from '../../art';
import { UNITS, type Difficulty } from '../../game';
import { TXT, INK_STROKE, text } from '../theme';
import { Button, panel, rule } from '../widgets';
import { DIFF_LABEL, diffDesc, getMeta, session, setDifficulty } from '../session';
import { startRun } from '../startRun';

const DIFFS: Difficulty[] = ['easy', 'normal', 'hard'];

export class TitleScene extends Phaser.Scene {
  private diffButtons: Button[] = [];
  private diffDescText!: Phaser.GameObjects.Text;

  constructor() { super('Title'); }

  create() {
    this.diffButtons = [];
    const meta = getMeta();
    const cx = 584;
    const menuX = 1464;
    menuBackground(this, 'wcsrc_bg_title', ART.bg.title);
    this.add.image(0, 0, 'uix_vignette').setOrigin(0).setDisplaySize(GAME_W, GAME_H).setAlpha(0.3);

    // storybook logo: rabbit sticker + two-line rounded title (Jua) + ribbon subtitle
    const glow = this.add.image(cx, 360, ART.fx2.glow).setTint(0xffe6a0).setDisplaySize(700, 360).setAlpha(0.55);
    this.tweens.add({ targets: glow, alpha: 0.75, duration: 2200, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    const bunny = this.add.image(cx, 206, ART.deco.rabbit).setDisplaySize(112, 112);
    this.tweens.add({ targets: bunny, y: 198, duration: 1100, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    const [l1, l2] = splitTitle(GAME_TITLE);
    const logo = (y: number, str: string, size: number) => {
      const t = text(this, cx, y, str, size, '#fff8e0', { title: true, stroke: '#5c3519', strokeThickness: Math.round(size / 7),
        shadow: { offsetX: 0, offsetY: 7, color: 'rgba(74,44,26,0.55)', blur: 4, fill: true, stroke: true } });
      const grad = t.context.createLinearGradient(0, 0, 0, t.height);
      grad.addColorStop(0.2, '#fffbe8'); grad.addColorStop(0.55, '#ffd45a'); grad.addColorStop(0.9, '#ff9a3a');
      t.setFill(grad as unknown as string);
      return t;
    };
    logo(300, l1, 74);
    const big = logo(394, l2, 112);
    const ornamentOffset = big.width / 2 + 52;
    this.add.image(cx - ornamentOffset, 390, ART.deco.carrot).setDisplaySize(84, 84);
    this.add.image(cx + ornamentOffset, 390, ART.deco.clover).setDisplaySize(84, 84);
    this.add.image(cx, 504, ART.ui.banner).setDisplaySize(470, 100);
    text(this, cx, 506, GAME_SUBTITLE, 24, '#4a2e1c', { bold: true });

    // 배경의 큰 토끼와 집 사이 언덕에 두 줄로 배치합니다.
    const cast = UNITS.filter(u => !u.hidden).slice(0, 10);
    cast.forEach((u, i) => {
      const row = Math.floor(i / 5);
      const x = 624 + (i % 5) * 104 + row * 11;
      const y = 663 + row * 112 + (i % 5) * 3;
      this.add.image(x, y - 3, 'uix_shadow').setDisplaySize(60, 16).setAlpha(0.8);
      const img = this.add.image(x, y, ART.unit(u.id)).setOrigin(0.5, ART_ANCHORS.unit.originY).setScale(0.76);
      this.tweens.add({ targets: img, y: y - 6, duration: 900 + i * 37, yoyo: true, repeat: -1, ease: 'Sine.inOut', delay: i * 90 });
    });

    // 오른쪽 패널에 난이도와 시작 동작을 모읍니다.
    panel(this, 1144, 176, 640, 694);
    text(this, menuX, 243, '난이도', 36, TXT.main, { serif: true });
    DIFFS.forEach((d, i) => {
      const b = new Button(this, menuX + (i - 1) * 186, 325, 172, 62, DIFF_LABEL[d], {
        skin: 'dark', fontSize: 25, onClick: () => { setDifficulty(d); this.refreshDiff(); },
      });
      this.diffButtons.push(b);
    });
    this.diffDescText = text(this, menuX, 392, '', 24, TXT.dim, { bold: true });
    this.refreshDiff();

    // main buttons
    new Button(this, menuX, 493, 544, 88, '게임 시작', {
      skin: 'gold', fontSize: 36, serif: true, onClick: () => startRun(this, session.difficulty),
    });
    new Button(this, menuX, 597, 544, 88, '토끼 마을 꾸미기', {
      skin: 'dark', fontSize: 27, icon: ART.icon.shard, iconSize: 36, sub: `클로버 ${meta.shards}개 보유 · 건물 업그레이드`, subSize: 24,
      onClick: () => this.scene.start('Meta'),
    });

    // stats
    const s = meta.stats;
    const clears = meta.clears.length ? ` · 클리어 ${meta.clears.map(c => DIFF_LABEL[c.difficulty]).filter((v, i, a) => a.indexOf(v) === i).join('/')}` : '';
    rule(this, menuX, 681, 490);
    text(this, menuX, 752, `플레이 ${s.runs}회 · 승리 ${s.wins}회 · 최고 웨이브 ${s.bestWave}${clears}`, 24, TXT.main, { bold: true, align: 'center', wordWrap: { width: 544, useAdvancedWrap: true } });

    // 폰트와 아이콘 라이선스 표기
    text(this, GAME_W / 2, 1016, '폰트: Pretendard · 배민 주아체 (OFL)\n아이콘: game-icons.net (CC BY 3.0)', 24, TXT.cream, { bold: true, align: 'center', stroke: INK_STROKE, strokeThickness: 3 });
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
