// Dice faces (80×80), v3 warm storybook: chunky rounded ivory/maple die with a wooden side and a warm
// ink outline. Pips are green three-leaf clovers (shamrocks); the 1-face is one big golden FOUR-leaf
// clover (lucky). Tuned to stay readable at 46–54 px.
import { type Ctx, lin, rrect, drawClover, sparkle, glow } from './util';

const PIPS: Record<number, [number, number][]> = {
  1: [[0, 0]],
  2: [[-1, -1], [1, 1]],
  3: [[-1, -1], [0, 0], [1, 1]],
  4: [[-1, -1], [1, -1], [-1, 1], [1, 1]],
  5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]],
  6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]],
};

/** Die face n (1..6) in a size×size square (default 80). */
export function drawDie(ctx: Ctx, n: number, size = 80): void {
  const c = ctx;
  c.save();
  c.scale(size / 80, size / 80);
  // contact shadow
  c.fillStyle = 'rgba(74,44,26,0.35)';
  c.beginPath(); rrect(c, 7, 12, 66, 66, 16); c.fill();
  // body side (maple wood) + ink outline
  c.beginPath(); rrect(c, 4, 5, 72, 72, 17);
  c.fillStyle = lin(c, 0, 40, 0, 77, [[0, '#d9a066'], [1, '#a5683a']]); c.fill();
  c.strokeStyle = '#4a2c1a'; c.lineWidth = 3; c.stroke();
  // ivory face
  const fx = 6.5, fy = 6.5, fw = 67, fh = 62;
  c.beginPath(); rrect(c, fx, fy, fw, fh, 15);
  c.fillStyle = lin(c, fx, fy, fx + fw * 0.4, fy + fh, [[0, '#fffdf4'], [0.55, '#fff3da'], [1, '#f3dcb4']]); c.fill();
  c.save(); c.clip();
  // gentle bevel
  c.strokeStyle = 'rgba(255,255,255,0.95)'; c.lineWidth = 2.4;
  c.beginPath(); c.moveTo(fx + 3, fy + fh - 16); c.lineTo(fx + 3, fy + 14); c.arcTo(fx + 3, fy + 3, fx + 14, fy + 3, 11); c.lineTo(fx + fw - 16, fy + 3); c.stroke();
  c.strokeStyle = 'rgba(166,110,60,0.35)';
  c.beginPath(); c.moveTo(fx + fw - 2.5, fy + 14); c.lineTo(fx + fw - 2.5, fy + fh - 13); c.arcTo(fx + fw - 2.5, fy + fh - 2.5, fx + fw - 13, fy + fh - 2.5, 11); c.lineTo(fx + 14, fy + fh - 2.5); c.stroke();
  c.restore();
  c.beginPath(); rrect(c, fx, fy, fw, fh, 15); c.strokeStyle = 'rgba(74,44,26,0.6)'; c.lineWidth = 1.2; c.stroke();

  const cx = 40, cy = 37.5, d = 17.5;
  const k = Math.max(1, Math.min(6, Math.round(n)));
  if (k === 1) {
    glow(c, cx, cy, 26, '#ffd34d', 0.55);
    drawClover(c, cx, cy + 1, 17, 4, '#ffc23a', '#7a4a0e', 1.8, 0);
    // gold center + sparkle
    c.beginPath(); c.arc(cx, cy + 1, 3, 0, Math.PI * 2); c.fillStyle = '#fff3b0'; c.fill();
    sparkle(c, cx + 14, cy - 13, 5, '#ffffff', 0.95);
  } else {
    const r = k === 6 ? 8.2 : 8.8;
    for (const [px, py] of PIPS[k]) {
      const x = cx + px * d, y = cy + py * (k === 6 ? d * 0.98 : d);
      // shadow under the pip
      c.save(); c.globalAlpha = 0.25;
      drawClover(c, x + 0.6, y + 1.4, r, 3, '#6e4a2a', 'rgba(0,0,0,0)', 0.1);
      c.restore();
      drawClover(c, x, y, r, 3, '#4fae3a', '#1f4a18', 1.3, 0);
    }
  }
  c.restore();
}

