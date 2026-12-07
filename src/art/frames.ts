// Shop card frames 168×220 per rarity, v3 warm storybook: a rounded card with a painted-wood border
// tinted by rarity, a soft rarity-tinted portrait window and a cream parchment name plate.
// Higher tiers get honey trim, leaf sprigs and sparkles.
// Layout inside the frame (unchanged from v1, for the UI):
//   portrait window  x 10..158, y 10..158 (148×148)  → draw portrait_<id> at (84, 84) scaled 148/160
//   name plate       x 10..158, y 164..210            → name / rarity / price text (dark brown text)
// 9-slice friendly with insets L/R 18, T 16, B 60 (FRAME_SLICE): ornaments live only in the corner
// slices, the top badge in the top-middle slice, the plate in the bottom band.
import type { Rarity } from '../game/types';
import { RARITY_COLOR } from '../game/types';
import { type Ctx, P3, mix, numToHex, rgba, rrect, lin, glow, sparkle, drawClover } from './util';

export const FRAME_LAYOUT = {
  portrait: { x: 10, y: 10, w: 148, h: 148 },
  plate: { x: 10, y: 164, w: 148, h: 46 },
} as const;
/** Recommended 9-slice insets (L, R, T, B) for frame_<rarity>. */
export const FRAME_SLICE: [number, number, number, number] = [18, 18, 16, 60];

const TIER: Record<Rarity, number> = { common: 0, rare: 1, magic: 2, unique: 3, legendary: 4 };

export function drawFrame(ctx: Ctx, rarity: Rarity, w = 168, h = 220): void {
  const c = ctx;
  const t = TIER[rarity];
  const rc = numToHex(RARITY_COLOR[rarity]);
  // painted border color: common = plain wood, others = rarity paint over wood
  const paint = t === 0 ? P3.wood0 : t === 4 ? '#ffc444' : mix(rc, P3.wood0, 0.25);
  const paintDark = mix(paint, P3.inkDeep, 0.45);
  c.save();
  c.scale(w / 168, h / 220);
  const R = 14;
  // outline + border band
  c.beginPath(); rrect(c, 0, 0, 168, 220, R); c.fillStyle = P3.inkDeep; c.fill();
  c.beginPath(); rrect(c, 2, 2, 164, 216, R - 2);
  c.fillStyle = lin(c, 0, 0, 0, 220, [[0, mix(paint, '#ffffff', 0.35)], [0.06, paint], [0.7, paint], [1, paintDark]]); c.fill();
  // inner highlight
  c.beginPath(); rrect(c, 3.5, 3.5, 161, 213, R - 3.5); c.strokeStyle = rgba('#ffffff', 0.4); c.lineWidth = 1; c.stroke();
  // inner card (cream), seen only around the window/plate
  c.beginPath(); rrect(c, 7, 7, 154, 206, 9); c.fillStyle = mix(P3.parch1, rc, 0.08); c.fill();

  // portrait window: soft rarity-tinted sky (mostly covered by the portrait)
  c.beginPath(); rrect(c, 10, 10, 148, 148, 8);
  c.fillStyle = lin(c, 0, 10, 0, 158, [[0, mix('#fff6e2', rc, 0.18)], [1, mix('#f0dcb0', rc, 0.32)]]); c.fill();
  c.beginPath(); rrect(c, 9, 9, 150, 150, 9); c.strokeStyle = paintDark; c.lineWidth = 2; c.stroke();

  // name plate: parchment
  c.beginPath(); rrect(c, 10, 164, 148, 46, 8);
  c.fillStyle = lin(c, 0, 164, 0, 210, [[0, P3.parch0], [1, P3.parch1]]); c.fill();
  c.save(); c.clip();
  c.fillStyle = lin(c, 0, 164, 0, 171, [[0, rgba('#8a5530', 0.25)], [1, 'rgba(0,0,0,0)']]); c.fillRect(10, 164, 148, 7);
  c.restore();
  c.beginPath(); rrect(c, 10, 164, 148, 46, 8); c.strokeStyle = rgba(paintDark, 0.8); c.lineWidth = 1.5; c.stroke();
  // rarity stitch along the plate bottom
  c.setLineDash([4, 3]);
  c.beginPath(); c.moveTo(22, 205.5); c.lineTo(146, 205.5); c.strokeStyle = rgba(mix(rc, P3.ink, 0.2), 0.7); c.lineWidth = 1.3; c.stroke();
  c.setLineDash([]);

  // corner nails (inside the 18×16 / 18×60 corner slices)
  const nail = (x: number, y: number) => {
    c.beginPath(); c.arc(x, y, 2.6, 0, Math.PI * 2);
    const g = c.createRadialGradient(x - 1, y - 1, 0.2, x, y, 2.6);
    g.addColorStop(0, '#fff3c4'); g.addColorStop(0.5, t >= 3 ? '#ffd060' : '#d8a860'); g.addColorStop(1, '#7a4a1a');
    c.fillStyle = g; c.fill();
    c.strokeStyle = rgba(P3.inkDeep, 0.6); c.lineWidth = 0.8; c.stroke();
  };
  if (t < 3) { nail(5.5, 5.5); nail(162.5, 5.5); nail(5.5, 214.5); nail(162.5, 214.5); }
  // leaf sprigs at the corners for unique+
  if (t >= 3) {
    for (const [x, y, rot] of [[6, 6, -0.8], [162, 6, 0.8], [6, 214, -2.3], [162, 214, 2.3]] as [number, number, number][]) {
      c.save(); c.translate(x, y); c.rotate(rot);
      for (const s of [-1, 1]) {
        c.beginPath(); c.ellipse(s * 4, -3, 5, 2.4, s * 0.5, 0, Math.PI * 2);
        c.fillStyle = '#7cc95a'; c.fill(); c.strokeStyle = '#24401a'; c.lineWidth = 1; c.stroke();
      }
      c.restore();
    }
  }

  // top badge: rarity paint dot (common) → clover (legendary), kept in y 0..12
  if (t >= 3) glow(c, 84, 6, 22, rc, t === 4 ? 0.5 : 0.35);
  const bw = 10 + t * 2;
  c.beginPath(); rrect(c, 84 - bw, 0, bw * 2, 12, 6); c.fillStyle = P3.inkDeep; c.fill();
  c.beginPath(); rrect(c, 84 - bw + 1.5, 1.5, bw * 2 - 3, 9, 4.5);
  c.fillStyle = lin(c, 0, 1, 0, 11, [[0, mix(rc, '#ffffff', 0.45)], [1, mix(rc, '#000000', 0.15)]]); c.fill();
  for (let i = 0; i < t + 1; i++) {
    const x = 84 + (i - t / 2) * 6;
    c.beginPath(); c.arc(x, 6, 1.6, 0, Math.PI * 2); c.fillStyle = rgba('#ffffff', 0.9); c.fill();
  }
  if (t === 4) {
    drawClover(c, 84 - bw - 6, 6, 5.5, 4, '#6cc04a', '#24401a', 0.8);
    drawClover(c, 84 + bw + 6, 6, 5.5, 4, '#6cc04a', '#24401a', 0.8);
    sparkle(c, 84 + bw - 2, 2.5, 5, '#ffffff', 0.95);
  }
  c.restore();
}
