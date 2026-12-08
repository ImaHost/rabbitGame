// Small FX textures for the rig prototype (painted at RES× like the parts).
import Phaser from 'phaser';
import { RES, LINE, wash, ellipseP, rgba, ink } from './paint';

export const FX_TEX = {
  shadow: 'px_shadow',   // soft ground shadow (64×16 logical)
  glow: 'px_glow',       // white radial glow (tint + ADD)
  star: 'px_star',       // KO star (14 rig px)
  acorn: 'px_acorn',     // slingshot projectile (rig px ~9×11)
  spark: 'px_spark',     // white 4-point hit spark (tint)
  puff: 'px_puff',       // dust puff
  heart: 'px_heart',     // village heart (base hit)
  ring: 'px_ring',       // white ring (shield bubble)
  starSmall: 'px_star_s',// rank star (honey)
};

function canvas(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = Math.ceil(w * RES); cv.height = Math.ceil(h * RES);
  const c = cv.getContext('2d')!;
  c.scale(RES, RES); c.lineJoin = 'round'; c.lineCap = 'round';
  draw(c);
  return cv;
}

function starPath(cx: number, cy: number, r0: number, r1: number): Path2D {
  const p = new Path2D();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? r1 : r0;
    const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
    if (i === 0) p.moveTo(x, y); else p.lineTo(x, y);
  }
  p.closePath();
  return p;
}

export function registerFxTextures(scene: Phaser.Scene): void {
  const add = (key: string, cv: HTMLCanvasElement) => { if (!scene.textures.exists(key)) scene.textures.addCanvas(key, cv); };
  add(FX_TEX.shadow, canvas(64, 16, c => {
    const g = c.createRadialGradient(32, 8, 0, 32, 8, 32);
    g.addColorStop(0, 'rgba(70,40,24,0.9)'); g.addColorStop(0.55, 'rgba(70,40,24,0.55)'); g.addColorStop(1, 'rgba(70,40,24,0)');
    c.save(); c.scale(1, 0.25); c.fillStyle = g; c.fillRect(0, 0, 64, 64); c.restore();
  }));
  add(FX_TEX.glow, canvas(64, 64, c => {
    const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,0.55)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.fillRect(0, 0, 64, 64);
  }));
  add(FX_TEX.star, canvas(16, 16, c => {
    wash(c, starPath(8, 8.4, 6.6, 3), '#ffd65a', { shade: '#e9a227', dir: [10, 3, 5, 14], shadeA: 0.5, lw: 1.3, edge: 0 });
  }));
  add(FX_TEX.starSmall, canvas(14, 14, c => {
    wash(c, starPath(7, 7.4, 5.8, 2.7), '#ffd65a', { shade: '#e9a227', dir: [9, 2, 4, 12], shadeA: 0.45, lw: 1.4, edge: 0 });
  }));
  add(FX_TEX.acorn, canvas(14, 16, c => {
    const nut = new Path2D(); nut.moveTo(2.6, 6.5); nut.bezierCurveTo(2.4, 12, 5.5, 14.6, 7, 15.2); nut.bezierCurveTo(8.5, 14.6, 11.6, 12, 11.4, 6.5); nut.closePath();
    wash(c, nut, '#c98a4e', { shade: '#7a4a26', dir: [10, 6, 4, 14], shadeA: 0.5, light: [5, 9, 2.5], lightA: 0.6, lw: 1.3, edge: 0 });
    const cap = new Path2D(); cap.ellipse(7, 6.4, 5.6, 3.2, 0, Math.PI, 0); cap.quadraticCurveTo(7, 8.6, 1.4, 6.4); cap.closePath();
    wash(c, cap, '#7a5232', { shade: '#4a2e1c', dir: [9, 3, 5, 8], shadeA: 0.4, lw: 1.2, edge: 0 });
    ink(c, k => { k.moveTo(7, 3.4); k.lineTo(7.8, 1.2); }, 1.2);
  }));
  add(FX_TEX.spark, canvas(32, 32, c => {
    c.fillStyle = '#ffffff';
    c.beginPath(); c.moveTo(16, 1); c.quadraticCurveTo(18, 14, 31, 16); c.quadraticCurveTo(18, 18, 16, 31);
    c.quadraticCurveTo(14, 18, 1, 16); c.quadraticCurveTo(14, 14, 16, 1); c.fill();
  }));
  add(FX_TEX.puff, canvas(32, 24, c => {
    c.filter = `blur(${0.6 * RES}px)`;
    for (const [x, y, r] of [[10, 14, 7], [17, 10, 8.5], [23, 14, 6.5], [16, 16, 7]] as const) {
      c.fillStyle = 'rgba(244,226,196,0.95)'; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
    }
    c.filter = 'none';
  }));
  add(FX_TEX.heart, canvas(24, 22, c => {
    const p = new Path2D();
    p.moveTo(12, 20); p.bezierCurveTo(2, 13, 1, 7, 4, 4); p.bezierCurveTo(7, 1, 11, 2.5, 12, 6);
    p.bezierCurveTo(13, 2.5, 17, 1, 20, 4); p.bezierCurveTo(23, 7, 22, 13, 12, 20); p.closePath();
    wash(c, p, '#e8505b', { shade: '#a32a3a', dir: [16, 4, 8, 18], shadeA: 0.5, light: [8, 7, 3.5], lightA: 0.7, lw: 1.6, edge: 0 });
  }));
  add(FX_TEX.ring, canvas(64, 64, c => {
    c.strokeStyle = 'rgba(255,255,255,0.9)'; c.lineWidth = 3;
    c.beginPath(); c.arc(32, 32, 28, 0, Math.PI * 2); c.stroke();
    const g = c.createRadialGradient(32, 32, 18, 32, 32, 30);
    g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(255,255,255,0.35)');
    c.fillStyle = g; c.beginPath(); c.arc(32, 32, 30, 0, Math.PI * 2); c.fill();
  }));
  void LINE; void ellipseP; void rgba;
}
