// v0.7 watercolor art: hand-picked MiniMax image-01 illustrations (one per asset), background removed
// offline by tools/wc_build.py into public/art/wc/*.webp. At boot they are drawn into canvases that
// keep the existing texture contract (keys, sizes, anchors in ./index.ts), so the UI code is unchanged.
// Anything without a watercolor file falls back to the procedural art (registerArt skips existing keys).
import Phaser from 'phaser';
import { UNITS } from '../game/data/units';
import { RARITY_COLOR } from '../game/types';
import { ART, ART_ANCHORS } from './index';
import { BLD_W, BLD_H, BLD_ANCHOR } from './village';
import { makeCanvas, mix, numToHex, rrect, clipTo, rgba, sparkle } from './util';
import manifest from './wc-manifest.json';

type Kind = 'unit' | 'enemy' | 'item' | 'relic' | 'bld' | 'bg' | 'base' | 'gate';
interface Entry { kind: Kind; id: string; file: string }
const ENTRIES = (manifest as { files: Entry[] }).files;
const BASE = 'art/wc/';
const srcKey = (e: Entry) => `wcsrc_${e.kind}_${e.id}`;

/** Queue every watercolor source image (call from a scene's preload). */
export function preloadWatercolor(scene: Phaser.Scene): void {
  for (const e of ENTRIES) if (!scene.textures.exists(srcKey(e))) scene.load.image(srcKey(e), BASE + e.file);
}

function img(scene: Phaser.Scene, e: Entry): HTMLImageElement | HTMLCanvasElement | null {
  if (!scene.textures.exists(srcKey(e))) return null;
  return scene.textures.get(srcKey(e)).getSourceImage() as HTMLImageElement;
}

/** Draw `im` scaled to fit inside (w × h) with its bottom-center at (cx, by). */
function fitBottom(ctx: CanvasRenderingContext2D, im: CanvasImageSource & { width: number; height: number }, cx: number, by: number, w: number, h: number, scale = 1) {
  const k = Math.min(w / im.width, h / im.height) * scale;
  const dw = im.width * k, dh = im.height * k;
  ctx.drawImage(im, cx - dw / 2, by - dh, dw, dh);
}

function add(scene: Phaser.Scene, key: string, w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  if (scene.textures.exists(key)) scene.textures.remove(key);
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  draw(ctx);
  scene.textures.addCanvas(key, c);
}

/** Portrait: rarity-tinted storybook card background + the bunny's head and shoulders. */
function portrait(ctx: CanvasRenderingContext2D, im: HTMLImageElement, rarityColor: string) {
  const bg = () => rrect(ctx, 2, 2, 156, 156, 22);
  clipTo(ctx, bg, () => {
    const g = ctx.createRadialGradient(80, 66, 8, 80, 84, 116);
    g.addColorStop(0, mix(rarityColor, '#fff8e8', 0.85));
    g.addColorStop(0.55, mix(rarityColor, '#fff1d8', 0.5));
    g.addColorStop(1, mix(rarityColor, '#5a3424', 0.3));
    ctx.fillStyle = g; ctx.fillRect(0, 0, 160, 160);
    for (const [x, y, r] of [[24, 30, 16], [140, 40, 12], [132, 126, 18], [20, 122, 12]] as [number, number, number][]) {
      ctx.fillStyle = rgba('#ffffff', 0.16); ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    }
    for (const [x, y, r] of [[22, 28, 4.6], [140, 34, 3.8], [132, 118, 3.2]] as [number, number, number][]) sparkle(ctx, x, y, r, '#ffffff', 0.8);
    // bust: the face (≈43% down the figure, below the ears) lands on (80, 78) like the procedural
    // portraits, because the shop cards crop a band around y≈76. Ear tips may leave the card.
    const k = 220 / im.height;
    const dw = im.width * k, dh = im.height * k;
    ctx.drawImage(im, 80 - dw / 2, 80 - dh * 0.43, dw, dh);
  });
}

/** Building stage art from the finished building: 1 = small and muted, 2 = nearly done, 3 = finished. */
function building(ctx: CanvasRenderingContext2D, im: HTMLImageElement, stage: number) {
  const s = [0, 0.74, 0.88, 1][stage];
  if (stage === 1) ctx.filter = 'saturate(0.55) brightness(1.04)';
  fitBottom(ctx, im, BLD_ANCHOR.x, BLD_ANCHOR.y + 8, BLD_W - 12, BLD_H - 14, s);
  ctx.filter = 'none';
}

/** Full-screen backdrop: cover-crop the landscape painting into a portrait canvas. */
function cover(ctx: CanvasRenderingContext2D, im: HTMLImageElement, w: number, h: number, focusX = 0.5) {
  const k = Math.max(w / im.width, h / im.height);
  const dw = im.width * k, dh = im.height * k;
  ctx.drawImage(im, (w - dw) * focusX, (h - dh) / 2, dw, dh);
}

/**
 * Replace textures with the watercolor versions. Call after the loader finished and BEFORE
 * registerArt (which only fills in keys that do not exist yet).
 */
export function registerWatercolor(scene: Phaser.Scene): number {
  let n = 0;
  const units = new Map(UNITS.map(u => [u.id, u]));
  for (const e of ENTRIES) {
    const im = img(scene, e) as HTMLImageElement | null;
    if (!im) continue;
    n++;
    switch (e.kind) {
      case 'unit': {
        const a = ART_ANCHORS.unit;
        add(scene, ART.unit(e.id), 128, 128, ctx => fitBottom(ctx, im, a.centerX, a.feetY + 3, 118, 124));
        add(scene, ART.unitHd(e.id), 256, 256, ctx => fitBottom(ctx, im, a.centerX * 2, a.feetY * 2 + 6, 236, 248));
        const def = units.get(e.id);
        const rc = def?.rarity ? numToHex(RARITY_COLOR[def.rarity]) : '#9aa0a6';
        add(scene, ART.portrait(e.id), 160, 160, ctx => portrait(ctx, im, rc));
        break;
      }
      case 'enemy': {
        const a = ART_ANCHORS.enemy;
        add(scene, ART.enemy(e.id), 112, 112, ctx => fitBottom(ctx, im, a.centerX, a.feetY + 6, 108, 102));
        add(scene, ART.enemyHd(e.id), 224, 224, ctx => fitBottom(ctx, im, a.centerX * 2, a.feetY * 2 + 12, 216, 204));
        break;
      }
      case 'item': add(scene, ART.item(e.id), 96, 96, ctx => fitBottom(ctx, im, 48, 90, 86, 84)); break;
      case 'relic': add(scene, ART.relic(e.id), 96, 96, ctx => fitBottom(ctx, im, 48, 90, 86, 84)); break;
      case 'bld':
        for (const st of [1, 2, 3]) add(scene, ART.building(e.id, st), BLD_W, BLD_H, ctx => building(ctx, im, st));
        break;
      case 'bg':
        if (e.id === 'title') add(scene, ART.bg.title, 720, 1280, ctx => cover(ctx, im, 720, 1280, 0.42));
        else if (e.id === 'village') add(scene, ART.bg.village, 720, 1280, ctx => cover(ctx, im, 720, 1280, 0.5));
        break;
    }
  }
  return n;
}
