// bg_title 720×1280, v3 warm storybook: sunset over the bunny village.
//   y 0..560    sunset sky with clouds — calm logo band (TitleScene draws the logo around y 150..400)
//   y 560..700  sun on the horizon, rolling hills with the village (cottages + mushroom houses)
//   y 700..1280 meadow with carrot rows, framed by trees and fences — calm area for the buttons
import { type Ctx, lin, rgba, rng, glow, sparkle } from './util';
import { landscape } from './backgrounds';
import { tree, fence, carrotTuft, sunflower, lantern, carrotCrate, bush, mushroomHouse } from './scenery';

export function drawTitleBg(ctx: Ctx, w = 720, h = 1280): void {
  const c = ctx;
  c.save();
  c.scale(w / 720, h / 1280);
  landscape(c, 720, 1280, 600, { village: true, seed: 7 });
  // soft light rays from the sun
  c.save();
  c.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 9; i++) {
    const a = -Math.PI / 2 + (i - 4) * 0.22;
    c.beginPath(); c.moveTo(446, 590);
    c.lineTo(446 + Math.cos(a - 0.05) * 900, 590 + Math.sin(a - 0.05) * 900);
    c.lineTo(446 + Math.cos(a + 0.05) * 900, 590 + Math.sin(a + 0.05) * 900); c.closePath();
    c.fillStyle = lin(c, 446, 590, 446, 0, [[0, 'rgba(255,230,170,0.14)'], [1, 'rgba(255,230,170,0)']]); c.fill();
  }
  c.restore();
  // carrot field rows in the foreground (perspective: rows get wider toward the bottom)
  const R = rng(77);
  for (let row = 0; row < 9; row++) {
    const y = 800 + row * row * 6 + row * 40;
    if (y > 1290) break;
    const s = 0.9 + row * 0.16;
    c.fillStyle = rgba('#9c6a40', 0.35); c.fillRect(0, y - 2, 720, 5 + row);
    for (let x = (row % 2) * 22; x < 740; x += 44 + row * 6) carrotTuft(c, x + (R() - 0.5) * 6, y, s, (R() - 0.5) * 0.3);
  }
  // framing trees and props
  tree(c, 30, 760, 2.3, 11, { leaf: '#5a9a3e' });
  tree(c, 700, 740, 2.0, 12, { leaf: '#4f8f38' });
  mushroomHouse(c, 640, 780, 1.4, '#e8505b');
  sunflower(c, 96, 800, 1.5, 60);
  sunflower(c, 130, 812, 1.2, 50);
  lantern(c, 600, 820, 1.4);
  carrotCrate(c, 70, 1250, 1.8);
  bush(c, 650, 1260, 2.0);
  fence(c, -10, 230, 900, 1.3);
  fence(c, 500, 730, 900, 1.3);
  // fireflies / sparkles in the dusk sky
  for (let i = 0; i < 18; i++) {
    const x = R() * 720, y = 80 + R() * 520;
    if (y > 150 && y < 420 && x > 80 && x < 640) continue; // keep the logo band calm
    sparkle(c, x, y, 2 + R() * 3, '#fffbe0', 0.6 + R() * 0.4);
  }
  for (let i = 0; i < 14; i++) {
    const x = R() * 720, y = 700 + R() * 560;
    glow(c, x, y, 7, '#fff3a0', 0.45); sparkle(c, x, y, 2.2, '#fffbe0', 0.9);
  }
  // gentle bottom darkening so the buttons pop
  c.fillStyle = lin(c, 0, 1000, 0, 1280, [[0, 'rgba(74,44,26,0)'], [1, 'rgba(74,44,26,0.35)']]);
  c.fillRect(0, 1000, 720, 280);
  c.restore();
}
