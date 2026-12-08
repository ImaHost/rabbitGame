// Prototype scene: landscape side-view battle + animation gallery toggle.
import Phaser from 'phaser';
import { registerRigArt } from '../ui/rig/characters';
import { queueBitmapLoads, bitmapIds } from '../ui/rig/bitmap';
import { drawProtoBackground } from './art/background';
import { BattleView } from './battle';
import { Gallery } from './gallery';
import { W, H, TOP_H, BOTTOM_Y } from './layout';
import { FX_TEX } from '../ui/rig/art/fxTex';
import { RES } from '../ui/rig/art/paint';
import { PROTO_WAVE } from './scenario';

const FONT = '"DD Sans", "Pretendard", sans-serif';
const FONT_R = '"DD Serif", "Jua", "DD Sans", sans-serif';

class Btn {
  readonly c: Phaser.GameObjects.Container;
  private g: Phaser.GameObjects.Graphics;
  private t: Phaser.GameObjects.Text;
  private on = false;
  constructor(scene: Phaser.Scene, x: number, y: number, private w: number, private h: number, label: string, onTap: () => void) {
    this.c = scene.add.container(x, y).setDepth(30000);
    this.g = scene.add.graphics();
    this.t = scene.add.text(0, -2, label, { fontFamily: FONT, fontSize: '22px', fontStyle: '800', color: '#4a2410' }).setOrigin(0.5);
    this.c.add([this.g, this.t]);
    this.c.setSize(w, h).setInteractive({ useHandCursor: true }).on('pointerdown', onTap);
    this.draw();
  }
  setOn(v: boolean) { this.on = v; this.draw(); return this; }
  setLabel(s: string) { this.t.setText(s); return this; }
  private draw() {
    const { w, h } = this, g = this.g;
    g.clear();
    g.fillStyle(0x3a2214, 1); g.fillRoundedRect(-w / 2, -h / 2 + 4, w, h, 14);
    g.fillStyle(this.on ? 0x9bd86a : 0xffc94a, 1); g.fillRoundedRect(-w / 2, -h / 2, w, h - 2, 14);
    g.fillStyle(0xffffff, 0.3); g.fillRoundedRect(-w / 2 + 6, -h / 2 + 4, w - 12, h * 0.3, 8);
    g.lineStyle(3, 0x3a2214, 1); g.strokeRoundedRect(-w / 2, -h / 2, w, h - 2, 14);
  }
}

export class ProtoScene extends Phaser.Scene {
  battle!: BattleView;
  gallery!: Gallery;
  private speedBtns: Btn[] = [];
  private galleryBtn!: Btn;
  private status!: Phaser.GameObjects.Text;
  private hpText!: Phaser.GameObjects.Text;
  private banner!: Phaser.GameObjects.Text;
  private restartIn = 0;
  speed = 1;

  constructor() { super('Proto'); }

  preload() { queueBitmapLoads(this); }

  create() {
    registerRigArt(this);
    if (!this.textures.exists('proto_bg')) {
      const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
      drawProtoBackground(cv.getContext('2d')!);
      this.textures.addCanvas('proto_bg', cv);
    }
    this.add.image(0, 0, 'proto_bg').setOrigin(0, 0).setDepth(0);
    this.bottomPlaceholder();

    // top bar
    this.add.text(28, TOP_H / 2, '토끼 마을 수비대', { fontFamily: FONT_R, fontSize: '34px', color: '#fff6e2', stroke: '#3a2214', strokeThickness: 7 }).setOrigin(0, 0.5).setDepth(30000);
    const bmp = bitmapIds();
    this.add.text(300, TOP_H / 2, bmp.length ? `비트맵 파츠: ${bmp.join(', ')}` : '가로 사이드뷰 · 컷아웃 리그 프로토타입', { fontFamily: FONT, fontSize: '20px', fontStyle: '600', color: '#ffe8c0' }).setOrigin(0, 0.5).setDepth(30000);
    this.add.image(712, TOP_H / 2, FX_TEX.heart).setScale(1.5 / RES * 2 * 0.7).setDepth(30000);
    this.hpText = this.add.text(736, TOP_H / 2, '', { fontFamily: FONT_R, fontSize: '28px', color: '#fff6e2', stroke: '#3a2214', strokeThickness: 6 }).setOrigin(0, 0.5).setDepth(30000);
    this.status = this.add.text(856, TOP_H / 2, '', { fontFamily: FONT, fontSize: '22px', fontStyle: '800', color: '#fff6e2', stroke: '#3a2214', strokeThickness: 5 }).setOrigin(0, 0.5).setDepth(30000);
    new Btn(this, 1370, TOP_H / 2, 120, 48, '재시작', () => this.restart());
    [1, 2, 3].forEach((s, i) => this.speedBtns.push(new Btn(this, 1475 + i * 66, TOP_H / 2, 60, 48, `${s}×`, () => this.setSpeed(s))));
    this.galleryBtn = new Btn(this, 1768, TOP_H / 2, 250, 48, '애니메이션 갤러리', () => this.toggleGallery());
    this.banner = this.add.text(W / 2, 420, '', { fontFamily: FONT_R, fontSize: '64px', color: '#fff6e2', stroke: '#3a2214', strokeThickness: 12 }).setOrigin(0.5).setDepth(15000).setVisible(false);

    this.battle = new BattleView(this);
    this.battle.onWaveEnd = cleared => {
      this.banner.setText(cleared ? '방어 성공!' : '마을이 함락됐어요…').setVisible(true).setScale(0.6);
      this.tweens.add({ targets: this.banner, scale: 1, duration: 350, ease: 'Back.out' });
      this.restartIn = 4.5;
    };
    this.gallery = new Gallery(this);
    this.setSpeed(1);

    const q = new URLSearchParams(location.search);
    if (q.get('gallery') === '1') this.toggleGallery();
    if (q.get('speed')) this.setSpeed(Number(q.get('speed')) || 1);
  }

  setSpeed(s: number) {
    this.speed = s;
    this.battle.speed = s;
    this.speedBtns.forEach((b, i) => b.setOn(i + 1 === s));
  }
  restart() {
    this.banner.setVisible(false);
    this.restartIn = 0;
    this.battle.restart();
  }
  toggleGallery(v = !this.gallery.visible) {
    this.gallery.setVisible(v);
    this.galleryBtn.setOn(v);
    this.battle.paused = v;
  }

  update(_t: number, deltaMs: number) {
    const dt = Math.min(0.1, deltaMs / 1000);
    this.battle.update(dt);
    this.gallery.update(dt);
    const s = this.battle.run.s;
    this.hpText.setText(`${s.baseHp}/${s.baseHpMax}`);
    this.status.setText(`웨이브 ${PROTO_WAVE} · 족제비 ${this.battle.enemiesLeft}마리 남음 · ${s.time.toFixed(1)}초`);
    if (this.restartIn > 0 && !this.gallery.visible) {
      this.restartIn -= dt;
      if (this.restartIn <= 0) this.restart();
    }
  }

  private bottomPlaceholder() {
    const g = this.add.graphics().setDepth(10);
    const panel = (x: number, w: number, title: string, slots: number, sw: number) => {
      const y = BOTTOM_Y + 30, h = H - BOTTOM_Y - 84;
      g.fillStyle(0x3a2214, 0.35); g.fillRoundedRect(x + 4, y + 6, w, h, 20);
      g.fillStyle(0xfff4dc, 1); g.fillRoundedRect(x, y, w, h, 20);
      g.lineStyle(6, 0x8a5530, 1); g.strokeRoundedRect(x, y, w, h, 20);
      this.add.text(x + w / 2, y + 30, title, { fontFamily: FONT_R, fontSize: '28px', color: '#4a2e1c' }).setOrigin(0.5).setDepth(11);
      const gap = (w - slots * sw) / (slots + 1);
      for (let i = 0; i < slots; i++) {
        const sx = x + gap + i * (sw + gap);
        g.fillStyle(0xecd3a4, 1); g.fillRoundedRect(sx, y + 64, sw, h - 92, 14);
        g.lineStyle(3, 0xc49a62, 1); g.strokeRoundedRect(sx, y + 64, sw, h - 92, 14);
      }
    };
    panel(40, 420, '주사위', 3, 110);
    panel(490, 700, '대기석', 6, 96);
    panel(1220, 660, '상점', 4, 138);
    this.add.text(W / 2, H - 16, '하단 UI(주사위 · 대기석 · 상점)는 자리만 잡아 둔 상태입니다', { fontFamily: FONT, fontSize: '18px', fontStyle: '600', color: '#ffe8c0' }).setOrigin(0.5, 1).setDepth(11);
  }
}
