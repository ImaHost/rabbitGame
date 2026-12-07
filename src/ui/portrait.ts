import Phaser from 'phaser';
import { GAME_W, GAME_H, PORTRAIT_W, PORTRAIT_H } from '../config';

/** Show a 720×1280 portrait-designed scene as a centred column on the 1920×1080 canvas. */
export function portraitCamera(scene: Phaser.Scene): void {
  const z = GAME_H / PORTRAIT_H;
  const w = Math.round(PORTRAIT_W * z);
  const cam = scene.cameras.main;
  cam.setViewport(Math.round((GAME_W - w) / 2), 0, w, GAME_H);
  cam.setOrigin(0, 0);
  cam.setZoom(z);
}

/** Wide painted backdrop that stays behind the portrait scenes (launched once from Boot). */
export class BackdropScene extends Phaser.Scene {
  constructor() { super('Backdrop'); }
  create() {
    const key = this.textures.exists('wcsrc_bg_title') ? 'wcsrc_bg_title' : null;
    if (key) {
      const im = this.add.image(GAME_W / 2, GAME_H / 2, key);
      im.setScale(Math.max(GAME_W / im.width, GAME_H / im.height));
    }
    this.add.rectangle(0, 0, GAME_W, GAME_H, 0x2a1a10, key ? 0.55 : 1).setOrigin(0);
    const w = Math.round(PORTRAIT_W * GAME_H / PORTRAIT_H);
    const g = this.add.graphics();
    g.fillStyle(0x1a0f08, 0.5).fillRect((GAME_W - w) / 2 - 10, 0, w + 20, GAME_H);
    g.lineStyle(4, 0xe8b47a, 0.8).strokeRect((GAME_W - w) / 2 - 2, -4, w + 4, GAME_H + 8);
  }
}
