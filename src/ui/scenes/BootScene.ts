import Phaser from 'phaser';
import { FONT_FACES } from '../../config';
import { registerArt } from '../../art';
import { preloadWatercolor, registerWatercolor } from '../../art/watercolor';
import { loadBattleRigs } from '../rig/battleVisual';
import { getMeta } from '../session';

/** UI-only helper textures (prefixed uix_ so they never collide with the art package's ui_* keys). */
function uiTextures(scene: Phaser.Scene) {
  const make = (key: string, w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void) => {
    if (scene.textures.exists(key)) return;
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    draw(c.getContext('2d')!);
    scene.textures.addCanvas(key, c);
  };
  // soft round glow (white, tint at use)
  make('uix_dot', 32, 32, ctx => {
    const g = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.45, 'rgba(255,255,255,0.8)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 32, 32);
  });
  // 4-point sparkle
  make('uix_spark', 32, 32, ctx => {
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.moveTo(16, 0); ctx.quadraticCurveTo(18, 14, 32, 16); ctx.quadraticCurveTo(18, 18, 16, 32);
    ctx.quadraticCurveTo(14, 18, 0, 16); ctx.quadraticCurveTo(14, 14, 16, 0); ctx.fill();
  });
  // soft drop shadow ellipse
  make('uix_shadow', 64, 24, ctx => {
    const g = ctx.createRadialGradient(32, 12, 0, 32, 12, 32);
    g.addColorStop(0, 'rgba(58,34,20,0.55)');
    g.addColorStop(1, 'rgba(58,34,20,0)');
    ctx.save(); ctx.scale(1, 24 / 64); ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 64); ctx.restore();
  });
  // vertical vignette (black → transparent → black), stretched over scenes
  make('uix_vignette', 8, 256, ctx => {
    const g = ctx.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, 'rgba(58,34,20,0.7)');
    g.addColorStop(0.3, 'rgba(58,34,20,0)');
    g.addColorStop(0.7, 'rgba(58,34,20,0)');
    g.addColorStop(1, 'rgba(58,34,20,0.75)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 8, 256);
  });
}

export class BootScene extends Phaser.Scene {
  constructor() { super('Boot'); }

  preload() {
    // v0.7 watercolor illustrations (missing files just fall back to the procedural art)
    this.load.on('loaderror', (f: Phaser.Loader.File) => console.warn('art load failed', f.key));
    preloadWatercolor(this);
  }

  async create() {
    // Bundled fonts must be ready before the first Text is created (Phaser measures on creation).
    const fonts = (document as any).fonts as FontFaceSet | undefined;
    if (fonts?.load) {
      try {
        await Promise.race([
          Promise.all(FONT_FACES.map(f => fonts.load(f))),
          new Promise(r => setTimeout(r, 6000)), // never hang the game on a font problem
        ]);
      } catch (err) { console.warn('font load failed', err); }
    }
    registerWatercolor(this);
    registerArt(this);
    uiTextures(this);
    await loadBattleRigs(this);
    getMeta();
    this.scene.start('Title');
  }
}
