// v3 "토끼 마을 수비대": procedural chibi bunnies (full body 128×128) and busts (160×160).
// Everything is drawn in a fixed 128×128 "unit space" and scaled by the caller.
// Look = fur + ear style + headgear + prop (UnitLook); per-id costume extras live in COSTUMES.
// Pure Canvas 2D — no Phaser.
import type { UnitDef, UnitLook, Rarity, Headgear } from '../game/types';
import { RARITIES, RARITY_COLOR } from '../game/types';
import { type Ctx, mix, rgba, luma, makeCanvas, clipTo, capsule, starPath, glow, sparkle, outlined, rrect, numToHex } from './util';

/** Anything with an id + look can be drawn (UnitDef satisfies this). */
export type ChibiDef = Pick<UnitDef, 'id' | 'look'> & Partial<Pick<UnitDef, 'rarity' | 'role'>>;

const TAU = Math.PI * 2;
/** Warm dark-brown ink for every outline (sticker edge + interior lines). */
export const INK = '#3b2417';
/** Exported for the UI: where things are inside the 128×128 unit texture. */
export const UNIT_ANCHORS = { feetY: 123, headTopY: 22, faceY: 52, eyeY: 52, centerX: 64 } as const;

// ---------------------------------------------------------------- costume table
type Outfit = 'padded' | 'overalls' | 'tunic' | 'apron' | 'robe' | 'ninja' | 'vest' | 'coat'
  | 'scout' | 'smith' | 'dress' | 'ranger' | 'plate' | 'hakama' | 'longcoat' | 'gown';
type EyeMood = 'normal' | 'sharp' | 'sleepy' | 'gentle' | 'bright' | 'wink';
type Mouth = 'smile' | 'open' | 'grin' | 'flat' | 'hidden' | 'cat' | 'o';
type Brow = 'none' | 'firm' | 'angry' | 'soft';
interface Costume {
  outfit: Outfit; eyes: EyeMood; mouth: Mouth; brows: Brow;
  cape?: 'leaf' | 'star' | 'veil' | 'royal';
  scarf?: boolean;      // red muffler (covers the mouth, tails blow sideways)
  glasses?: boolean;
  pouch?: boolean;      // acorn pouch on the hip
  pin?: boolean;        // four-leaf-clover pin
  tipTint?: string;     // ear tips tinted with this color
  snow?: boolean;       // snowflake motif on the chest
  stars?: boolean;      // starry cloth
  bolt?: boolean;       // lightning hem
  gears?: boolean;      // clock-gear hem
  tuft?: boolean;       // fur cowlick on top of the head
  // v0.6 extras
  patch?: 'potato' | 'honey'; // overalls bib patch (default: carrot)
  shirt?: string;       // overalls shirt color (default cream)
  plaid?: string;       // gingham lines on the shirt
  stripes?: string;     // horizontal (bee) stripes on the shirt
  neckScarf?: boolean;  // scout scarf (outfit2) under the chin with a hanging tail
  kerchief?: boolean;   // small neckerchief knot (outfit2)
  crouch?: number;      // px the upper body sinks (sneaky stance, feet stay put)
  lean?: number;        // radians the upper body leans (pivot just above the feet)
  soot?: boolean;       // soot smudge on the cheek
  honeyPot?: boolean;   // honey pot held at the left hip
  quiver?: boolean;     // quiver behind the left shoulder
  halo?: string;        // soft unoutlined glow behind the whole figure
  wind?: boolean;       // wind swirls (legendary flourish)
}

const COSTUMES: Record<string, Costume> = {
  rina:   { outfit: 'padded', eyes: 'bright', mouth: 'smile', brows: 'firm' },
  momo:   { outfit: 'overalls', eyes: 'bright', mouth: 'open', brows: 'soft', pouch: true, tuft: true },
  haru:   { outfit: 'tunic', eyes: 'normal', mouth: 'flat', brows: 'firm', cape: 'leaf' },
  sora:   { outfit: 'apron', eyes: 'gentle', mouth: 'open', brows: 'soft' },
  mio:    { outfit: 'robe', eyes: 'normal', mouth: 'smile', brows: 'soft', tipTint: '#7fb8ff', snow: true },
  akane:  { outfit: 'ninja', eyes: 'sharp', mouth: 'hidden', brows: 'angry', scarf: true },
  sera:   { outfit: 'robe', eyes: 'bright', mouth: 'grin', brows: 'angry', bolt: true, tuft: true },
  noa:    { outfit: 'vest', eyes: 'normal', mouth: 'cat', brows: 'soft', glasses: true, pin: true },
  astra:  { outfit: 'robe', eyes: 'gentle', mouth: 'smile', brows: 'soft', cape: 'star', stars: true },
  chrono: { outfit: 'coat', eyes: 'sleepy', mouth: 'o', brows: 'none', gears: true },
  // v0.6
  gamja:     { outfit: 'overalls', eyes: 'gentle', mouth: 'smile', brows: 'soft', patch: 'potato', shirt: '#fbf1dc', plaid: '#d8604a' },
  jwinun:    { outfit: 'scout', eyes: 'bright', mouth: 'grin', brows: 'firm', neckScarf: true, crouch: 7, lean: 0.07 },
  hodu:      { outfit: 'smith', eyes: 'normal', mouth: 'smile', brows: 'firm', soot: true, kerchief: true },
  somsatang: { outfit: 'dress', eyes: 'gentle', mouth: 'smile', brows: 'soft' },
  bangul:    { outfit: 'ranger', eyes: 'wink', mouth: 'smile', brows: 'firm' },
  kkuldanji: { outfit: 'overalls', eyes: 'gentle', mouth: 'open', brows: 'soft', patch: 'honey', shirt: '#ffcf5a', stripes: '#5a4030', honeyPot: true },
  bawi:      { outfit: 'plate', eyes: 'normal', mouth: 'flat', brows: 'firm' },
  dalbit:    { outfit: 'hakama', eyes: 'normal', mouth: 'hidden', brows: 'firm', cape: 'veil' },
  haneul:    { outfit: 'longcoat', eyes: 'bright', mouth: 'smile', brows: 'firm', quiver: true, wind: true },
  dalqueen:  { outfit: 'gown', eyes: 'gentle', mouth: 'smile', brows: 'soft', cape: 'royal', halo: '#fff0c0' },
};

/** Fallback for ids not in the table: pick by headgear. */
const BY_HEADGEAR: Record<Headgear, Costume> = {
  helmet: COSTUMES.rina, bandana: COSTUMES.momo, leafHood: COSTUMES.haru, flowerCrown: COSTUMES.sora,
  witchHat: COSTUMES.mio, ninjaBand: COSTUMES.akane, stormGoggles: COSTUMES.sera, merchantCap: COSTUMES.noa,
  starCrown: COSTUMES.astra, clockHat: COSTUMES.chrono,
  strawHat: COSTUMES.gamja, scoutHood: COSTUMES.jwinun, forgeGoggles: COSTUMES.hodu, cottonBonnet: COSTUMES.somsatang,
  archerCap: COSTUMES.bangul, beeHat: COSTUMES.kkuldanji, knightHelm: COSTUMES.bawi, moonVeil: COSTUMES.dalbit,
  featherCap: COSTUMES.haneul, queenCrown: COSTUMES.dalqueen,
};

// ---------------------------------------------------------------- palette
interface Tone { base: string; shade: string; deep: string; light: string; line: string; }
function tone(c: string): Tone {
  const dark = luma(c) < 0.3;
  return {
    base: c,
    shade: dark ? mix(c, '#000000', 0.32) : mix(c, '#7a4a6a', 0.24),
    deep: dark ? mix(c, '#000000', 0.55) : mix(c, '#4a2a40', 0.45),
    light: dark ? mix(c, '#d8d0ff', 0.28) : mix(c, '#fffaf0', 0.55),
    line: dark ? mix(c, '#000000', 0.6) : mix(c, INK, 0.72),
  };
}
const GOLD = tone('#f0c24a');
const STEEL = tone('#a9b4c4');
const WOOD = tone('#b9804a');
const SHIRT = tone('#fbf1dc');
const PINK = '#f2849a';

interface P {
  c: Ctx; id: string; look: UnitLook; cos: Costume; tier: number;
  fur: Tone; inner: string; o1: Tone; o2: Tone; trim: Tone; eye: string;
}

function painter(c: Ctx, def: ChibiDef): P {
  const look = def.look;
  const tier = def.rarity ? RARITIES.indexOf(def.rarity) : 0;
  const o2 = tone(look.outfit2);
  return {
    c, id: def.id, look, cos: COSTUMES[def.id] ?? BY_HEADGEAR[look.headgear] ?? COSTUMES.rina, tier,
    fur: tone(look.fur), inner: look.furShade, o1: tone(look.outfit), o2,
    trim: tier >= 3 ? GOLD : o2, eye: look.eyes,
  };
}

// ---------------------------------------------------------------- drawing primitives
/** Fill a path with cel shading (shadow crescent bottom-right, optional highlight), then a thin line. */
function cel(c: Ctx, path: () => void, t: Tone, o: { dx?: number; dy?: number; lw?: number; hi?: [number, number, number, number]; fill?: string | CanvasGradient } = {}): void {
  const dx = o.dx ?? 1.6, dy = o.dy ?? 2;
  c.beginPath(); path(); c.fillStyle = t.shade; c.fill();
  c.save();
  c.beginPath(); path(); c.clip();
  c.save(); c.translate(-dx, -dy); c.beginPath(); path(); c.fillStyle = o.fill ?? t.base; c.fill(); c.restore();
  if (o.hi) {
    const [x, y, rx, ry] = o.hi;
    c.fillStyle = rgba(t.light, 0.75); c.beginPath(); c.ellipse(x, y, rx, ry, -0.3, 0, TAU); c.fill();
  }
  c.restore();
  const lw = o.lw ?? 1.1;
  if (lw > 0) { c.beginPath(); path(); c.strokeStyle = t.line; c.lineWidth = lw; c.lineJoin = 'round'; c.lineCap = 'round'; c.stroke(); }
}
function flat(c: Ctx, path: () => void, fill: string | CanvasGradient, line?: string, lw = 1): void {
  c.beginPath(); path(); c.fillStyle = fill; c.fill();
  if (line) { c.strokeStyle = line; c.lineWidth = lw; c.lineJoin = 'round'; c.lineCap = 'round'; c.stroke(); }
}
function line(c: Ctx, col: string, lw: number, path: () => void): void {
  c.save(); c.beginPath(); path(); c.strokeStyle = col; c.lineWidth = lw; c.lineCap = 'round'; c.lineJoin = 'round'; c.stroke(); c.restore();
}
const ell = (c: Ctx, x: number, y: number, rx: number, ry: number, rot = 0) => () => c.ellipse(x, y, rx, ry, rot, 0, TAU);
const circ = (c: Ctx, x: number, y: number, r: number) => () => c.arc(x, y, r, 0, TAU);

/** Fluffy (scalloped) circle — cotton tail, dandelion puff, fur collar. */
function fluffPath(c: Ctx, x: number, y: number, r: number, n: number, k = 0.16): void {
  for (let i = 0; i <= n; i++) {
    const a0 = (i / n) * TAU - Math.PI / 2, a1 = ((i + 0.5) / n) * TAU - Math.PI / 2;
    const px = x + Math.cos(a0) * r, py = y + Math.sin(a0) * r;
    if (i === 0) c.moveTo(px, py);
    else c.quadraticCurveTo(x + Math.cos(a1 - TAU / n) * r * (1 + k), y + Math.sin(a1 - TAU / n) * r * (1 + k), px, py);
  }
  c.closePath();
}

function leafPath(c: Ctx, x0: number, y0: number, x1: number, y1: number, w: number): void {
  const mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
  const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1;
  const nx = -dy / L * w, ny = dx / L * w;
  c.moveTo(x0, y0);
  c.quadraticCurveTo(mx + nx, my + ny, x1, y1);
  c.quadraticCurveTo(mx - nx, my - ny, x0, y0);
  c.closePath();
}
function leaf(c: Ctx, x0: number, y0: number, x1: number, y1: number, w: number, col: string): void {
  const t = tone(col);
  cel(c, () => leafPath(c, x0, y0, x1, y1, w), t, { dx: 0.6, dy: 0.8, lw: 0.9 });
  line(c, t.shade, 0.7, () => { c.moveTo(x0, y0); c.lineTo(x0 + (x1 - x0) * 0.8, y0 + (y1 - y0) * 0.8); });
}

function snowflake(c: Ctx, x: number, y: number, r: number, col: string, lw = 1): void {
  line(c, col, lw, () => {
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI + Math.PI / 2;
      c.moveTo(x - Math.cos(a) * r, y - Math.sin(a) * r); c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
    }
  });
  c.fillStyle = col; c.beginPath(); c.arc(x, y, lw * 0.9, 0, TAU); c.fill();
}

function bolt(c: Ctx, x: number, y: number, s: number, col: string, ink: string, rot = 0): void {
  c.save(); c.translate(x, y); c.rotate(rot); c.scale(s, s);
  flat(c, () => {
    c.moveTo(1.5, -10); c.lineTo(-4.5, 1); c.lineTo(-0.5, 1); c.lineTo(-2.5, 10); c.lineTo(4.5, -2); c.lineTo(0.5, -2); c.lineTo(3, -10); c.closePath();
  }, col, ink, 1.1 / s);
  c.restore();
}

function gear(c: Ctx, x: number, y: number, r: number, col: Tone, teeth = 8): void {
  flat(c, () => {
    for (let i = 0; i < teeth * 2; i++) {
      const a0 = (i / (teeth * 2)) * TAU, a1 = ((i + 1) / (teeth * 2)) * TAU;
      const rr = i % 2 === 0 ? r : r * 0.78;
      if (i === 0) c.moveTo(x + Math.cos(a0) * rr, y + Math.sin(a0) * rr); else c.lineTo(x + Math.cos(a0) * rr, y + Math.sin(a0) * rr);
      c.lineTo(x + Math.cos(a1) * rr, y + Math.sin(a1) * rr);
    }
    c.closePath();
  }, col.base, col.line, 0.7);
  flat(c, circ(c, x, y, r * 0.35), col.shade);
}

// ---------------------------------------------------------------- body geometry
const SL: Pt = [51, 75], SR: Pt = [77, 75];
type Pt = [number, number];

function headPath(c: Ctx): void {
  c.moveTo(64, 23);
  c.bezierCurveTo(80, 23, 90.5, 33, 90.5, 47);
  c.bezierCurveTo(90.5, 61, 80, 69.5, 64, 69.5);
  c.bezierCurveTo(48, 69.5, 37.5, 61, 37.5, 47);
  c.bezierCurveTo(37.5, 33, 48, 23, 64, 23);
  c.closePath();
}
function shortTorso(c: Ctx): void {
  c.moveTo(55, 66.5);
  c.bezierCurveTo(46, 70, 44, 86, 45.5, 98);
  c.quadraticCurveTo(46.5, 107.5, 56, 107.5);
  c.lineTo(72, 107.5);
  c.quadraticCurveTo(81.5, 107.5, 82.5, 98);
  c.bezierCurveTo(84, 86, 82, 70, 73, 66.5);
  c.closePath();
}
function robeTorso(c: Ctx): void {
  c.moveTo(55, 66.5);
  c.bezierCurveTo(47, 70, 45, 84, 43.5, 97);
  c.quadraticCurveTo(41.5, 109, 39.5, 115);
  c.quadraticCurveTo(64, 120.5, 88.5, 115);
  c.quadraticCurveTo(86.5, 109, 84.5, 97);
  c.bezierCurveTo(83, 84, 81, 70, 73, 66.5);
  c.closePath();
}
/** Bulky plate-armor torso (bawi): wider than the tunic. */
function plateTorso(c: Ctx): void {
  c.moveTo(54, 66);
  c.bezierCurveTo(42, 69, 40, 85, 41, 98);
  c.quadraticCurveTo(42, 108.5, 53, 108.5);
  c.lineTo(75, 108.5);
  c.quadraticCurveTo(86, 108.5, 87, 98);
  c.bezierCurveTo(88, 85, 86, 69, 74, 66);
  c.closePath();
}
/** Flowing floor-length gown (dalqueen): widest flare, hem nearly at the feet. */
function gownTorso(c: Ctx): void {
  c.moveTo(55, 66.5);
  c.bezierCurveTo(47, 70, 45.5, 82, 43, 93);
  c.quadraticCurveTo(37, 108, 31, 119.5);
  c.quadraticCurveTo(64, 125.5, 97, 119.5);
  c.quadraticCurveTo(91, 108, 85, 93);
  c.bezierCurveTo(82.5, 82, 81, 70, 73, 66.5);
  c.closePath();
}
/** Wide split hakama trousers below the sash (dalbit). */
function hakamaPath(c: Ctx): void {
  c.moveTo(45, 91); c.lineTo(83, 91);
  c.quadraticCurveTo(88.5, 104, 91.5, 117);
  c.quadraticCurveTo(79, 119.5, 66.5, 117);
  c.lineTo(64, 106);
  c.lineTo(61.5, 117);
  c.quadraticCurveTo(49, 119.5, 36.5, 117);
  c.quadraticCurveTo(39.5, 104, 45, 91);
  c.closePath();
}
/** Outfits with a long hem: no visible legs. */
const isRobe = (o: Outfit) => o === 'apron' || o === 'robe' || o === 'coat' || o === 'dress' || o === 'gown' || o === 'longcoat' || o === 'hakama';
/** Wide, sleeve-cuffed arms. */
const wideSleeves = (o: Outfit) => o === 'robe' || o === 'coat' || o === 'dress' || o === 'gown' || o === 'longcoat' || o === 'hakama';
function torsoPath(c: Ctx, o: Outfit): () => void {
  if (o === 'plate') return () => plateTorso(c);
  if (o === 'gown') return () => gownTorso(c);
  if (o === 'hakama' || !isRobe(o)) return () => shortTorso(c);
  return () => robeTorso(c);
}
const plateTone = (p: P) => tone(mix(p.look.outfit, '#c8d2de', 0.3));

// ---------------------------------------------------------------- ears
function earShape(c: Ctx, L: number, W: number): void {
  c.moveTo(-W * 0.42, 3);
  c.bezierCurveTo(-W * 0.64, -L * 0.38, -W * 0.44, -L * 0.94, 0, -L);
  c.bezierCurveTo(W * 0.44, -L * 0.94, W * 0.64, -L * 0.38, W * 0.42, 3);
  c.closePath();
}

function drawEar(p: P, bx: number, by: number, ang: number, L: number, W: number, showInner = true): void {
  const c = p.c;
  c.save(); c.translate(bx, by); c.rotate(ang);
  cel(c, () => earShape(c, L, W), p.fur, { dx: Math.sign(Math.sin(ang) || 1) * -1.4, dy: 0, lw: 1.1 });
  if (showInner) {
    const g = c.createLinearGradient(0, 0, 0, -L);
    g.addColorStop(0, mix(p.inner, p.fur.base, 0.35)); g.addColorStop(0.6, p.inner); g.addColorStop(1, mix(p.inner, '#ffffff', 0.3));
    flat(c, () => { c.save(); c.translate(0, -2.5); earShape(c, L - 7, W * 0.46); c.restore(); }, g);
  }
  if (p.cos.tipTint) {
    clipTo(c, () => earShape(c, L, W), () => {
      const g = c.createLinearGradient(0, -L * 0.45, 0, -L);
      g.addColorStop(0, rgba(p.cos.tipTint!, 0)); g.addColorStop(1, rgba(p.cos.tipTint!, 0.85));
      c.fillStyle = g; c.fillRect(-W, -L - 2, W * 2, L);
    });
  }
  c.restore();
}

/** Folded (flopped) ear on the left: upright base (behind the head) ... */
function drawFlopBase(p: P, bx: number, by: number): void {
  drawEar(p, bx, by, -0.12, 20, 12);
}
/** ... and the flap bending down-left over the head / headgear (drawn after the headgear). */
function drawFlopFlap(p: P): void {
  if (p.look.ears !== 'flop') return;
  const c = p.c;
  const ox = 52.4, oy = 13.5;
  c.save(); c.translate(ox, oy); c.rotate(-2.45);
  cel(c, () => earShape(c, 25, 10.5), p.fur, { dx: 0.8, dy: -1.2, lw: 1.1 });
  flat(c, () => { c.save(); c.translate(0, -3); earShape(c, 19, 4.8); c.restore(); }, mix(p.inner, p.fur.base, 0.15));
  if (p.cos.tipTint) clipTo(c, () => earShape(c, 25, 10.5), () => { c.fillStyle = rgba(p.cos.tipTint!, 0.6); c.fillRect(-8, -25, 16, 9); });
  c.restore();
  // rounded fold knuckle
  cel(c, ell(c, ox + 0.6, oy + 0.6, 5.4, 3.6, -0.5), p.fur, { dx: 0.4, dy: -0.8, lw: 1.1 });
}

/** Ears behind the head (up / tall / flop). */
function drawEarsBack(p: P): void {
  const e = p.look.ears, h = p.look.headgear;
  if (e === 'lop') return;
  const wide = h === 'witchHat';
  if (e === 'up') {
    if (wide) { drawEar(p, 47, 34, -0.62, 24, 12); drawEar(p, 81, 34, 0.62, 24, 12); }
    else { drawEar(p, 54.5, 31, -0.22, 25, 12.5); drawEar(p, 73.5, 31, 0.22, 25, 12.5); }
  } else if (e === 'tall') {
    drawEar(p, 55.5, 30, -0.1, 29, 10.5); drawEar(p, 72.5, 30, 0.1, 29, 10.5);
  } else if (e === 'flop') {
    drawEar(p, 73.5, 31, 0.2, 25, 12.5);
    drawFlopBase(p, 54.5, 31);
  }
}
/** Lop ears hang in front, beside the face. */
function drawEarsFront(p: P): void {
  if (p.look.ears !== 'lop') return;
  drawEar(p, 45, 31, Math.PI + 0.2, 37, 13.5);
  drawEar(p, 83, 31, Math.PI - 0.2, 37, 13.5);
}

// ---------------------------------------------------------------- face
function drawEye(p: P, x: number, y: number, side: number): void {
  const c = p.c, mood = p.cos.eyes;
  if (mood === 'wink' && side < 0) { // closed, happy "^" eye (aiming)
    line(c, INK, 2, () => { c.moveTo(x - 5.4, y + 1.6); c.quadraticCurveTo(x, y - 4.4, x + 5.4, y + 1.6); });
    line(c, INK, 1.2, () => { c.moveTo(x - 5.2, y + 1.4); c.lineTo(x - 7.2, y + 2.4); });
    return;
  }
  const rx = 5.3, ry = mood === 'gentle' ? 6.0 : 6.7;
  const rim = mix(p.eye, INK, 0.72);
  const shape = ell(c, x, y, rx, ry);
  const lidClip = (draw: () => void) => {
    c.save();
    c.beginPath();
    if (mood === 'sleepy') { c.rect(x - 8, y - 0.5, 16, 12); }
    else if (mood === 'sharp') { c.moveTo(x - 8 * side, y - 7.5); c.lineTo(x + 8 * side, y - 1.6); c.lineTo(x + 8 * side, y + 9); c.lineTo(x - 8 * side, y + 9); c.closePath(); }
    else c.rect(x - 8, y - 10, 16, 20);
    c.clip(); draw(); c.restore();
  };
  lidClip(() => {
    flat(c, shape, rim);
    const g = c.createLinearGradient(0, y - ry, 0, y + ry);
    g.addColorStop(0, mix(p.eye, INK, 0.45)); g.addColorStop(0.55, p.eye); g.addColorStop(1, mix(p.eye, '#ffffff', 0.45));
    flat(c, ell(c, x, y + 0.9, rx - 1.1, ry - 1.4), g);
    flat(c, ell(c, x, y + 0.6, 2.2, 3), mix(p.eye, INK, 0.8));
    c.fillStyle = '#ffffff';
    c.beginPath(); c.ellipse(x - 1.7, y - 2.4, 2.1, 2.4, -0.3, 0, TAU); c.fill();
    c.beginPath(); c.arc(x + 1.9, y + 2.8, 1.05, 0, TAU); c.fill();
    c.fillStyle = rgba('#ffffff', 0.5);
    c.beginPath(); c.arc(x + 2.4, y - 1.8, 0.7, 0, TAU); c.fill();
  });
  // lid / lash line
  line(c, INK, 1.7, () => {
    if (mood === 'sleepy') { c.moveTo(x - 6, y - 0.2); c.quadraticCurveTo(x, y + 1.4, x + 6, y - 0.2); }
    else if (mood === 'sharp') { c.moveTo(x - 6 * side, y - 6.6); c.lineTo(x + 6.2 * side, y - 2.2); }
    else { c.moveTo(x - 5.6, y - 3.2); c.quadraticCurveTo(x - 4.6, y - ry - 0.6, x, y - ry - 0.2); c.quadraticCurveTo(x + 4.6, y - ry - 0.6, x + 5.6, y - 3.2); }
  });
  // tiny outer lash flick
  if (mood !== 'sleepy') line(c, INK, 1.2, () => { c.moveTo(x + side * 5, y - 4.4); c.lineTo(x + side * 7, y - 5.6); });
  else line(c, INK, 1, () => { c.moveTo(x + side * 5.6, y - 0.4); c.lineTo(x + side * 7, y + 0.6); });
}

function drawFace(p: P): void {
  const c = p.c, cos = p.cos;
  const ink = mix(p.fur.line, INK, 0.5);
  // muzzle
  flat(c, ell(c, 64, 61, 8.6, 5.6), rgba(mix(p.fur.base, '#ffffff', 0.6), 0.85));
  // blush
  for (const s of [-1, 1]) {
    flat(c, ell(c, 64 + s * 16.5, 59.5, 5, 3), rgba('#ff6f88', luma(p.fur.base) < 0.3 ? 0.55 : 0.42));
    line(c, rgba('#ff5a78', 0.55), 0.7, () => {
      for (const k of [-2, 0, 2]) { c.moveTo(64 + s * 16.5 + k - 0.8, 60.5); c.lineTo(64 + s * 16.5 + k + 0.8, 58.6); }
    });
  }
  // eyes
  drawEye(p, 53.5, 51.5, -1);
  drawEye(p, 74.5, 51.5, 1);
  // brows
  const bcol = luma(p.fur.base) < 0.3 ? mix(p.fur.base, '#ffffff', 0.35) : mix(p.fur.line, p.fur.base, 0.25);
  if (cos.brows !== 'none') {
    line(c, bcol, 1.6, () => {
      for (const s of [-1, 1]) {
        const x = 64 + s * 10.5;
        if (cos.brows === 'angry') { c.moveTo(x - s * 3.6, 40.6); c.lineTo(x + s * 3, 42.8); }
        else if (cos.brows === 'firm') { c.moveTo(x - s * 3.4, 41.6); c.lineTo(x + s * 3, 42.2); }
        else { c.moveTo(x - 3, 42.6); c.quadraticCurveTo(x, 41.2, x + 3, 42.6); }
      }
    });
  }
  if (cos.mouth === 'hidden') return; // the muffler covers the muzzle; nose drawn by the scarf pass
  drawNose(p);
  const mY = 61.2;
  c.save();
  switch (cos.mouth) {
    case 'open': case 'grin': {
      const w = cos.mouth === 'grin' ? 4.6 : 3.6;
      flat(c, () => { c.moveTo(64 - w, mY); c.quadraticCurveTo(64, mY + 1.2, 64 + w, mY); c.quadraticCurveTo(64 + w * 0.8, mY + 6, 64, mY + 6.4); c.quadraticCurveTo(64 - w * 0.8, mY + 6, 64 - w, mY); c.closePath(); }, '#a8344a', ink, 1.1);
      flat(c, ell(c, 64, mY + 4.6, w * 0.6, 1.6), '#ff8a9a');
      flat(c, () => c.rect(62.1, mY + 0.4, 3.8, 2.4), '#ffffff');
      line(c, mix('#ffffff', INK, 0.4), 0.6, () => { c.moveTo(64, mY + 0.5); c.lineTo(64, mY + 2.8); });
      if (cos.mouth === 'grin') {
        line(c, ink, 1.1, () => { c.moveTo(64 - w - 0.6, mY - 0.8); c.lineTo(64 - w, mY); c.moveTo(64 + w + 0.6, mY - 0.8); c.lineTo(64 + w, mY); });
      }
      break;
    }
    case 'flat':
      line(c, ink, 1.1, () => { c.moveTo(64, 60); c.lineTo(64, 61.4); c.moveTo(61.4, 62.2); c.quadraticCurveTo(64, 61.2, 66.6, 62.2); });
      break;
    case 'o':
      line(c, ink, 1, () => { c.moveTo(64, 60); c.lineTo(64, 61); });
      flat(c, ell(c, 64, 63.2, 1.6, 1.9), '#a8344a', ink, 1);
      break;
    case 'cat':
      line(c, ink, 1.2, () => { c.moveTo(64, 60); c.lineTo(64, 61.2); c.moveTo(59.4, 60.6); c.quadraticCurveTo(61.6, 64, 64, 61.2); c.quadraticCurveTo(66.4, 64, 68.6, 60.6); c.moveTo(68.6, 60.6); c.lineTo(69.6, 59.6); });
      break;
    default:
      line(c, ink, 1.15, () => { c.moveTo(64, 60); c.lineTo(64, 61.3); c.moveTo(60.4, 61.2); c.quadraticCurveTo(62.2, 63.6, 64, 61.3); c.quadraticCurveTo(65.8, 63.6, 67.6, 61.2); });
  }
  c.restore();
}

function drawNose(p: P): void {
  const c = p.c;
  flat(c, () => { c.moveTo(61.6, 57.6); c.quadraticCurveTo(64, 56.6, 66.4, 57.6); c.quadraticCurveTo(66, 59.6, 64, 60.2); c.quadraticCurveTo(62, 59.6, 61.6, 57.6); c.closePath(); }, PINK, mix(PINK, INK, 0.55), 0.8);
  flat(c, ell(c, 63.2, 57.9, 0.9, 0.5), rgba('#ffffff', 0.8));
}

function drawHead(p: P): void {
  const c = p.c;
  cel(c, () => headPath(c), p.fur, { dx: 2.4, dy: 2.4, lw: 1.2, hi: [52, 33, 7.5, 4.5] });
  // cheek fur tufts
  line(c, p.fur.line, 1, () => {
    c.moveTo(38.6, 53); c.lineTo(36.4, 55.2); c.lineTo(38.9, 56.2);
    c.moveTo(89.4, 53); c.lineTo(91.6, 55.2); c.lineTo(89.1, 56.2);
  });
  if (p.cos.tuft) {
    cel(c, () => { c.moveTo(58, 25); c.quadraticCurveTo(59, 15, 66, 16); c.quadraticCurveTo(62, 19, 64, 24); c.quadraticCurveTo(68, 18, 73, 20); c.quadraticCurveTo(69, 22, 70, 25.5); c.closePath(); }, p.fur, { dx: 0.6, dy: 0.6, lw: 1 });
  }
  drawFace(p);
  if (p.cos.soot) {
    flat(c, ell(c, 80, 63.5, 3.6, 1.9, -0.3), rgba('#3a2a22', 0.32));
    flat(c, ell(c, 83.5, 61.2, 1.6, 1, -0.3), rgba('#3a2a22', 0.28));
  }
}

// ---------------------------------------------------------------- back layer: tail, cape, scarf tails
function drawTail(p: P): void {
  const c = p.c;
  const t = tone(mix(p.fur.base, '#ffffff', 0.45));
  cel(c, () => fluffPath(c, 85.5, 104, 7.6, 9, 0.22), t, { dx: 1.2, dy: 1.2, lw: 1.1 });
}

function drawCape(p: P): void {
  const c = p.c, kind = p.cos.cape;
  if (!kind) return;
  if (kind === 'leaf') {
    const t = tone(mix(p.look.outfit, '#2a5a2e', 0.35));
    const path = () => {
      c.moveTo(50, 68); c.bezierCurveTo(40, 80, 36, 98, 34, 112);
      // leaf scallops along the hem
      const xs = [34, 43, 52, 61, 70, 79, 88, 94];
      for (let i = 0; i < xs.length - 1; i++) c.quadraticCurveTo((xs[i] + xs[i + 1]) / 2, 120.5, xs[i + 1], i === xs.length - 2 ? 112 : 114.5);
      c.bezierCurveTo(92, 98, 88, 80, 78, 68); c.closePath();
    };
    cel(c, path, t, { dx: -1.5, dy: 0, lw: 1.1 });
    line(c, t.shade, 0.8, () => { for (const x of [41, 52, 76, 87]) { c.moveTo(x + (x < 64 ? 4 : -4), 84); c.lineTo(x, 112); } });
  } else if (kind === 'veil') {
    const col = mix(p.look.outfit2, '#ffffff', 0.35);
    const path = () => {
      c.moveTo(47, 34);
      c.bezierCurveTo(30, 50, 22, 80, 14, 106);
      c.quadraticCurveTo(21, 101, 25, 109.5);
      c.quadraticCurveTo(30, 100, 37, 106);
      c.bezierCurveTo(40, 88, 46, 74, 56, 68);
      c.lineTo(72, 68);
      c.bezierCurveTo(82, 74, 88, 88, 91, 106);
      c.quadraticCurveTo(98, 100, 103, 109.5);
      c.quadraticCurveTo(107, 101, 114, 106);
      c.bezierCurveTo(106, 80, 98, 50, 81, 34);
      c.closePath();
    };
    const vg = c.createLinearGradient(0, 40, 0, 110);
    vg.addColorStop(0, rgba(col, 0.82)); vg.addColorStop(1, rgba(mix(col, '#b8a8ff', 0.3), 0.72));
    flat(c, path, vg);
    line(c, rgba('#ffffff', 0.8), 0.9, () => { c.moveTo(40, 50); c.bezierCurveTo(32, 70, 26, 88, 22, 104); c.moveTo(88, 50); c.bezierCurveTo(96, 70, 102, 88, 106, 104); });
    line(c, mix(col, '#3a3a70', 0.5), 1, path);
    for (const [x, y] of [[28, 84], [33, 96], [100, 84], [95, 96], [24, 100], [104, 100]]) sparkle(c, x, y, 2, '#ffffff', 0.9);
  } else if (kind === 'royal') {
    const t = tone('#cdb8f0');
    const path = () => { c.moveTo(50, 67); c.bezierCurveTo(36, 82, 27, 102, 19, 120); c.quadraticCurveTo(64, 128, 109, 120); c.bezierCurveTo(101, 102, 92, 82, 78, 67); c.closePath(); };
    cel(c, path, t, { dx: -1.5, dy: 0, lw: 1.1 });
    clipTo(c, path, () => {
      for (const [x, y, r] of [[30, 104, 1.6], [98, 100, 1.4], [36, 88, 1.1], [93, 112, 1.2], [26, 116, 1]] as [number, number, number][]) sparkle(c, x, y, r * 2.2, '#ffffff', 0.95);
    });
    line(c, GOLD.line, 3, () => { c.moveTo(19.5, 119.5); c.quadraticCurveTo(64, 127.5, 108.5, 119.5); });
    line(c, GOLD.base, 1.8, () => { c.moveTo(19.5, 119.5); c.quadraticCurveTo(64, 127.5, 108.5, 119.5); });
  } else {
    const t = tone(mix(p.look.outfit, '#0c1030', 0.2));
    const path = () => { c.moveTo(51, 68); c.bezierCurveTo(38, 82, 32, 100, 29, 117); c.quadraticCurveTo(64, 123, 99, 117); c.bezierCurveTo(96, 100, 90, 82, 77, 68); c.closePath(); };
    cel(c, path, t, { dx: -1.5, dy: 0, lw: 1.1 });
    clipTo(c, path, () => {
      c.fillStyle = mix(t.base, '#6a5ad0', 0.5);
      c.beginPath(); c.moveTo(29, 117); c.quadraticCurveTo(64, 123, 99, 117); c.lineTo(99, 125); c.lineTo(29, 125); c.fill();
      for (const [x, y, r] of [[34, 104, 1.6], [92, 98, 1.4], [38, 88, 1], [95, 110, 1.1], [31, 113, 0.9]] as [number, number, number][]) sparkle(c, x, y, r * 2.2, '#ffe9a8', 0.95);
    });
    line(c, GOLD.base, 1.6, () => { c.moveTo(29.5, 116.5); c.quadraticCurveTo(64, 122.5, 98.5, 116.5); });
  }
}

function drawScarfTails(p: P): void {
  if (!p.cos.scarf) return;
  const c = p.c, t = tone(p.look.outfit2);
  const tail = (y0: number, y1: number, x1: number, w: number) => () => {
    c.moveTo(78, y0); c.bezierCurveTo(92, y0 - 6, 100, y1 - 2, x1, y1 - w * 0.6);
    c.lineTo(x1 - 2, y1 + w * 0.2); c.lineTo(x1 + 1, y1 + w * 0.8);
    c.bezierCurveTo(98, y1 + 6, 92, y0 + 6, 78, y0 + w);
    c.closePath();
  };
  cel(c, tail(70, 76, 120, 7), t, { dx: 0, dy: -1.2, lw: 1.1 });
  cel(c, tail(64, 64, 122, 8), t, { dx: 0, dy: -1.4, lw: 1.1 });
  line(c, t.shade, 0.8, () => { c.moveTo(96, 63); c.lineTo(110, 60); c.moveTo(94, 76); c.lineTo(108, 78); });
}

// ---------------------------------------------------------------- legs & feet
function drawLegs(p: P): void {
  const c = p.c, o = p.cos.outfit;
  if (isRobe(o)) return;
  let legT = p.fur;
  if (o === 'overalls') legT = p.o1;
  if (o === 'ninja') legT = tone(mix(p.look.outfit, '#000000', 0.15));
  if (o === 'vest') legT = tone(mix(p.look.outfit, '#3a2214', 0.35));
  if (o === 'scout') legT = tone(mix(p.look.outfit, '#3a2a1a', 0.3));
  if (o === 'smith') legT = tone('#5c4636');
  if (o === 'ranger') legT = tone(mix(p.look.outfit, '#2a1a10', 0.4));
  if (o === 'plate') legT = plateTone(p);
  const sp = p.cos.crouch ? 2.6 : 0;
  for (const x of [56 - sp, 72 + sp]) {
    cel(c, () => rrect(c, x - 6, 101, 12, 17, 5), legT, { dx: 1, dy: 0, lw: 1.1 });
  }
  if (o === 'scout') line(c, mix(legT.base, '#e8d8b0', 0.35), 0.9, () => { for (const x of [56 - sp, 72 + sp]) for (const y of [107, 111, 115]) { c.moveTo(x - 6, y); c.lineTo(x + 6, y - 2.2); } });
  if (o === 'plate') for (const x of [56, 72]) { cel(c, ell(c, x, 108, 5.4, 3.6), plateTone(p), { dx: 0.6, dy: 0.6, lw: 1, hi: [x - 1.6, 107, 1.6, 0.9] }); if (p.tier >= 3) line(c, GOLD.base, 0.9, () => { c.ellipse(x, 108, 5.4, 3.6, 0, 0.2, Math.PI - 0.2); }); }
  if (o === 'overalls') for (const x of [56, 72]) cel(c, () => rrect(c, x - 6.8, 110.5, 13.6, 5, 2.4), tone(mix(p.look.outfit, '#ffffff', 0.25)), { dx: 0, dy: 1, lw: 1 });
  if (o === 'ninja') line(c, mix(legT.base, '#ffffff', 0.25), 0.9, () => { for (const x of [56, 72]) for (const y of [106, 110, 114]) { c.moveTo(x - 6, y); c.lineTo(x + 6, y - 2.2); } });
}

function drawFeet(p: P): void {
  const c = p.c;
  const sp = p.cos.crouch ? 2.6 : 0;
  for (const s of [-1, 1]) {
    const x = 64 + s * (8.6 + sp);
    cel(c, ell(c, x, 119.2, 8.2, 4.4), p.fur, { dx: 1, dy: 1, lw: 1.1, hi: [x - 2.5, 117.6, 3, 1.2] });
    line(c, p.fur.line, 0.8, () => { c.moveTo(x - 2.3, 121.6); c.lineTo(x - 2, 119.8); c.moveTo(x + 1.6, 121.6); c.lineTo(x + 1.4, 119.8); });
  }
}

// ---------------------------------------------------------------- outfits
function drawTorso(p: P): void {
  const c = p.c, cos = p.cos, o = cos.outfit;
  const path = torsoPath(c, o);
  const tr = p.trim;
  if (drawTorsoV6(p, path)) return;
  switch (o) {
    case 'padded': {
      cel(c, path, p.o1, { dx: 2, dy: 0.5, lw: 1.2, hi: [54, 78, 4, 6] });
      clipTo(c, path, () => {
        line(c, rgba(p.o1.shade, 0.9), 0.9, () => {
          for (let i = -60; i < 80; i += 7) { c.moveTo(30 + i, 64); c.lineTo(70 + i, 112); c.moveTo(98 - i, 64); c.lineTo(58 - i, 112); }
        });
        // tunic hem flap
        flat(c, () => c.rect(40, 101, 50, 8), p.o1.shade);
      });
      cel(c, () => rrect(c, 44, 94, 40, 5.5, 2), WOOD, { dx: 0, dy: 1, lw: 1 });
      flat(c, () => rrect(c, 61, 93.2, 7, 7, 1.5), '#d8b060', '#6a4a20', 1);
      flat(c, () => rrect(c, 63, 95.2, 3, 3, 0.6), '#6a4a20');
      collar(p, p.o2);
      break;
    }
    case 'overalls': {
      cel(c, path, shirtTone(p), { dx: 2, dy: 0.5, lw: 1.2 });
      clipTo(c, path, () => {
        shirtPattern(p);
        cel(c, () => c.rect(38, 95, 52, 20), p.o1, { dx: 1.5, dy: 0, lw: 0 });
        line(c, p.o1.line, 1, () => { c.moveTo(38, 95); c.lineTo(90, 95); });
      });
      cel(c, () => rrect(c, 54.5, 80, 19, 17, 3), p.o1, { dx: 1.2, dy: 0, lw: 1.1 });
      line(c, rgba('#ffffff', 0.55), 0.7, () => { c.setLineDash([1.5, 1.5]); rrect(c, 56.5, 82, 15, 12, 2); c.setLineDash([]); });
      for (const s of [-1, 1]) {
        capsule(c, [[64 + s * 7.5, 81], [64 + s * 10.5, 74], [64 + s * 12, 68.5]], 3.6, p.o1.base, p.o1.line, 1);
        flat(c, circ(c, 64 + s * 7.3, 82.5, 1.6), '#f2d68a', '#7a5a22', 0.7);
      }
      if (cos.patch === 'potato') potato(c, 64, 88.6, 1);
      else if (cos.patch === 'honey') honeycomb(c, 64, 88.4, 1);
      else carrot(c, 64, 88.6, 0.42, 0.5); // carrot patch
      break;
    }
    case 'tunic': {
      cel(c, path, p.o1, { dx: 2, dy: 0.5, lw: 1.2, hi: [54, 78, 4, 6] });
      clipTo(c, path, () => {
        // jagged leaf hem
        flat(c, () => { c.moveTo(40, 103); for (let x = 40; x <= 88; x += 6) { c.lineTo(x + 3, 108); c.lineTo(x + 6, 103); } c.lineTo(90, 112); c.lineTo(38, 112); c.closePath(); }, p.o1.shade);
      });
      capsule(c, [[52, 72], [64, 84], [79, 98]], 3.4, p.o2.base, p.o2.line, 1);
      cel(c, () => rrect(c, 44.5, 94, 39, 5, 2), p.o2, { dx: 0, dy: 1, lw: 1 });
      flat(c, () => rrect(c, 61.5, 93.4, 5.5, 6, 1.2), '#d8b060', '#6a4a20', 0.9);
      collar(p, tone(mix(p.look.outfit, '#ffffff', 0.2)));
      break;
    }
    case 'apron': {
      cel(c, path, p.o2, { dx: 2, dy: 0.5, lw: 1.2 });
      const ap = () => {
        c.moveTo(54, 79); c.lineTo(74, 79); c.lineTo(75, 88);
        c.quadraticCurveTo(82, 98, 82, 110);
        for (let i = 0; i < 6; i++) { const x0 = 82 - i * 6, x1 = x0 - 6; c.quadraticCurveTo((x0 + x1) / 2, 116, x1, 110.5); }
        c.quadraticCurveTo(46, 98, 53, 88); c.closePath();
      };
      cel(c, ap, p.o1, { dx: 1.5, dy: 0.5, lw: 1.1 });
      line(c, rgba(p.o2.base, 0.8), 0.9, () => { c.setLineDash([1.6, 1.6]); c.moveTo(48, 107); c.quadraticCurveTo(64, 111, 80, 107); c.setLineDash([]); });
      // pocket with a sprout
      cel(c, () => rrect(c, 58.5, 96, 11, 8, 2.5), tone(mix(p.look.outfit, p.look.outfit2, 0.15)), { dx: 0.5, dy: 0.6, lw: 0.9 });
      leaf(c, 64, 96.5, 60.5, 91, 2, '#7ab86a');
      leaf(c, 64, 96.5, 68, 91.5, 2, '#8ccf74');
      // waist ties
      line(c, p.o1.line, 0.9, () => { c.moveTo(50, 89); c.lineTo(78, 89); });
      collar(p, SHIRT, true);
      break;
    }
    case 'robe': {
      cel(c, path, p.o1, { dx: 2.2, dy: 0.5, lw: 1.2, hi: [53, 80, 4, 8] });
      clipTo(c, path, () => {
        if (cos.stars) {
          for (const [x, y, r] of [[50, 84, 1.6], [77, 90, 1.3], [55, 104, 1.2], [74, 108, 1.5], [47, 98, 0.9], [80, 79, 0.9], [62, 112, 0.8]] as [number, number, number][]) sparkle(c, x, y, r * 2, '#ffe9a8', 0.95);
          for (const [x, y] of [[58, 92], [70, 99], [52, 110], [79, 100], [66, 84]]) { c.fillStyle = rgba('#cfd8ff', 0.8); c.fillRect(x, y, 1, 1); }
        }
        // hem trim band
        flat(c, () => { c.moveTo(36, 112); c.quadraticCurveTo(64, 117.5, 92, 112); c.lineTo(92, 124); c.lineTo(36, 124); c.closePath(); }, tr.base);
        line(c, tr.line, 0.9, () => { c.moveTo(36, 112); c.quadraticCurveTo(64, 117.5, 92, 112); });
        if (cos.bolt) {
          flat(c, () => {
            c.moveTo(36, 107); for (let x = 36; x < 92; x += 8) { c.lineTo(x + 4, 102.5); c.lineTo(x + 8, 107); }
            c.lineTo(92, 112); c.quadraticCurveTo(64, 117.5, 36, 112); c.closePath();
          }, p.o2.base, p.o2.line, 0.9);
        }
      });
      // center opening trim
      capsule(c, [[64, 74], [64, 94], [64, 116.8]], 3.2, tr.base, tr.line, 0.9);
      if (cos.snow) {
        collarFluff(p, '#ffffff');
        snowflake(c, 55.5, 86, 3.6, '#d9f1ff', 1.1);
        snowflake(c, 73, 104, 2.6, '#d9f1ff', 0.9);
      } else if (cos.bolt) {
        collar(p, GOLD, false, true);
        bolt(c, 56, 85, 0.42, p.look.outfit2, p.o2.line, 0.2);
      } else {
        collar(p, GOLD, false, true);
        flat(c, circ(c, 64, 73.8, 2.6), '#7fd0ff', GOLD.line, 0.9);
        sparkle(c, 63.3, 73, 1.4, '#ffffff', 0.9);
      }
      break;
    }
    case 'ninja': {
      cel(c, path, p.o1, { dx: 2, dy: 0.5, lw: 1.2, hi: [54, 80, 3.5, 6] });
      const wrap = tone(mix(p.look.outfit, '#c8b8e0', 0.28));
      flat(c, () => { c.moveTo(52, 69); c.lineTo(66, 92); c.lineTo(61, 92); c.lineTo(48, 72); c.closePath(); }, wrap.base, wrap.line, 0.9);
      flat(c, () => { c.moveTo(76, 69); c.lineTo(62, 92); c.lineTo(67, 92); c.lineTo(80, 72); c.closePath(); }, wrap.base, wrap.line, 0.9);
      cel(c, () => rrect(c, 44.5, 92, 39, 6, 2), p.o2, { dx: 0, dy: 1, lw: 1 });
      flat(c, () => { c.moveTo(48, 97); c.lineTo(44, 106); c.lineTo(49, 105); c.lineTo(52, 97.5); c.closePath(); }, p.o2.base, p.o2.line, 0.9);
      break;
    }
    case 'vest': {
      cel(c, path, SHIRT, { dx: 2, dy: 0.5, lw: 1.2 });
      clipTo(c, path, () => cel(c, () => c.rect(38, 98, 52, 14), tone(mix(p.look.outfit, '#3a2214', 0.35)), { dx: 1.2, dy: 0, lw: 0 }));
      line(c, mix(p.look.outfit, INK, 0.6), 1, () => { c.moveTo(44, 98); c.lineTo(84, 98); });
      const vest = (s: number) => () => {
        c.moveTo(64 + s * 2.5, 68); c.lineTo(64 + s * 5, 96); c.lineTo(64 + s * 18.8, 97);
        c.bezierCurveTo(64 + s * 20.5, 86, 64 + s * 19.5, 72, 64 + s * 10, 66.8); c.closePath();
      };
      cel(c, vest(-1), p.o1, { dx: 1.2, dy: 0.5, lw: 1.1 });
      cel(c, vest(1), p.o1, { dx: 1.2, dy: 0.5, lw: 1.1 });
      for (const y of [80, 88]) for (const s of [-1, 1]) flat(c, circ(c, 64 + s * 6.4, y, 1.3), GOLD.base, GOLD.line, 0.7);
      flat(c, () => { c.moveTo(60, 68); c.lineTo(64, 74); c.lineTo(68, 68); c.lineTo(66, 72.5); c.lineTo(64, 76); c.lineTo(62, 72.5); c.closePath(); }, '#2f7a5a', '#163a2a', 0.8);
      if (cos.pin) clover(c, 54.2, 78, 1.0);
      break;
    }
    case 'coat': {
      cel(c, path, p.o1, { dx: 2.2, dy: 0.5, lw: 1.2, hi: [53, 80, 3.5, 7] });
      clipTo(c, path, () => {
        flat(c, () => { c.moveTo(36, 111); c.quadraticCurveTo(64, 116.5, 92, 111); c.lineTo(92, 124); c.lineTo(36, 124); c.closePath(); }, GOLD.base);
        line(c, GOLD.line, 0.8, () => { c.moveTo(36, 111); c.quadraticCurveTo(64, 116.5, 92, 111); });
        if (cos.gears) { gear(c, 47, 106, 4.2, tone(mix(p.look.outfit2, '#ffffff', 0.1))); gear(c, 82, 103, 3.2, tone(p.look.outfit2)); }
      });
      // lapels
      for (const s of [-1, 1]) flat(c, () => { c.moveTo(64 + s * 2, 70); c.lineTo(64 + s * 12, 68.5); c.lineTo(64 + s * 6, 86); c.closePath(); }, p.o2.base, p.o2.line, 0.9);
      // ruff collar
      for (let i = -2; i <= 2; i++) cel(c, ell(c, 64 + i * 5.2, 69.8 + Math.abs(i) * 0.4, 3.6, 2.8), tone('#f4eefc'), { dx: 0, dy: 0.8, lw: 0.9 });
      flat(c, circ(c, 64, 72.6, 2.2), '#45e0c8', GOLD.line, 0.9);
      break;
    }
  }
  if (cos.pouch) acornPouch(p);
}

function collar(p: P, t: Tone, round = false, gold = false): void {
  const c = p.c;
  if (round) { for (const s of [-1, 1]) cel(c, () => { c.moveTo(64, 70.5); c.quadraticCurveTo(64 + s * 10, 66, 64 + s * 11, 71); c.quadraticCurveTo(64 + s * 6, 75, 64, 70.5); c.closePath(); }, t, { dx: 0, dy: 0.6, lw: 1 }); return; }
  cel(c, () => { c.moveTo(53, 68.5); c.quadraticCurveTo(64, 77, 75, 68.5); c.lineTo(76, 66.5); c.quadraticCurveTo(64, 72, 52, 66.5); c.closePath(); }, t, { dx: 0, dy: 0.8, lw: 1 });
  if (gold) line(c, rgba('#fff6c8', 0.8), 0.6, () => { c.moveTo(56, 69.6); c.quadraticCurveTo(64, 74.5, 72, 69.6); });
}

function collarFluff(p: P, col: string): void {
  const c = p.c, t = tone(col);
  for (let i = -3; i <= 3; i++) cel(c, circ(c, 64 + i * 4.4, 69.6 + Math.abs(i) * 0.5, 3.4), t, { dx: 0.4, dy: 0.8, lw: 0.9 });
}

function carrot(c: Ctx, x: number, y: number, s: number, rot: number): void {
  c.save(); c.translate(x, y); c.rotate(rot); c.scale(s, s);
  for (const [a, b] of [[-0.5, -1], [0, -1], [0.5, -1]]) leaf(c, 0, -9, a * 10, -9 + b * 10, 2.4, '#5fae4a');
  const t = tone('#f08a2c');
  cel(c, () => { c.moveTo(-6, -9); c.quadraticCurveTo(0, -12, 6, -9); c.quadraticCurveTo(4, 4, 0, 14); c.quadraticCurveTo(-4, 4, -6, -9); c.closePath(); }, t, { dx: 1, dy: 0, lw: 1.4 / s });
  line(c, t.shade, 1.2 / s, () => { c.moveTo(-3.5, -3); c.lineTo(-0.5, -2); c.moveTo(3.5, 2); c.lineTo(0.5, 3); c.moveTo(-2.5, 7); c.lineTo(-0.5, 7.5); });
  c.restore();
}

function clover(c: Ctx, x: number, y: number, s: number): void {
  const t = tone('#4fbf5a');
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + Math.PI / 4;
    cel(c, () => c.arc(x + Math.cos(a) * 2.1 * s, y + Math.sin(a) * 2.1 * s, 1.9 * s, 0, TAU), t, { dx: 0, dy: 0, lw: 0.7 });
  }
  flat(c, circ(c, x, y, 0.8 * s), '#f2d68a');
}

function acornPouch(p: P): void {
  const c = p.c;
  const t = tone('#a0673a');
  cel(c, () => { c.moveTo(39, 97); c.quadraticCurveTo(38, 108, 44.5, 108.5); c.quadraticCurveTo(51, 108, 50, 97); c.closePath(); }, t, { dx: 1, dy: 0.6, lw: 1 });
  // acorns peeking out
  for (const [x, y] of [[42.4, 96], [47, 95.6]] as Pt[]) {
    cel(c, ell(c, x, y + 1.2, 2.4, 2.6), tone('#c98a4a'), { dx: 0.4, dy: 0.4, lw: 0.8 });
    cel(c, () => { c.ellipse(x, y - 0.6, 2.8, 1.6, 0, Math.PI, TAU); c.closePath(); }, tone('#6a4428'), { dx: 0, dy: 0, lw: 0.8 });
  }
  line(c, t.deep, 1, () => { c.moveTo(39, 98); c.quadraticCurveTo(44.5, 100, 50, 98); });
}

// ---------------------------------------------------------------- headgear (drawn after the head)
function drawHeadgear(p: P): void {
  const c = p.c;
  if (drawHeadgearV6(p)) return;
  switch (p.look.headgear) {
    case 'helmet': {
      const t = STEEL;
      // leaf plume
      leaf(c, 64, 19, 70, 4, 4.2, p.look.outfit2);
      leaf(c, 64, 19, 58, 7, 3.4, mix(p.look.outfit2, '#9ad06a', 0.35));
      cel(c, () => { c.moveTo(37.5, 39); c.bezierCurveTo(37, 13, 91, 13, 90.5, 39); c.closePath(); }, t, { dx: 2, dy: 0.5, lw: 1.2, hi: [52, 26, 7, 4] });
      cel(c, () => rrect(c, 35, 35.5, 58, 6.5, 3.2), tone('#8796aa'), { dx: 0, dy: 1, lw: 1.1 });
      for (const x of [41, 52, 64, 76, 87]) flat(c, circ(c, x, 38.8, 1.1), '#e6edf6', t.line, 0.6);
      line(c, rgba('#ffffff', 0.65), 1.2, () => { c.moveTo(44, 30); c.quadraticCurveTo(48, 22, 56, 19.5); });
      // a little dent
      line(c, t.shade, 0.9, () => { c.moveTo(77, 26); c.quadraticCurveTo(80, 27.5, 80.5, 31); });
      break;
    }
    case 'bandana': {
      const t = p.o2;
      const path = () => { c.moveTo(38, 42); c.bezierCurveTo(37, 17, 91, 17, 90, 42); c.quadraticCurveTo(64, 33, 38, 42); c.closePath(); };
      cel(c, path, t, { dx: 2, dy: 0.5, lw: 1.2, hi: [54, 27, 6, 3] });
      clipTo(c, path, () => { c.fillStyle = rgba('#ffffff', 0.85); for (const [x, y] of [[48, 33], [58, 26], [70, 27], [80, 33], [64, 34], [44, 38], [86, 39]]) { c.beginPath(); c.arc(x, y, 1.4, 0, TAU); c.fill(); } });
      // knot + short tails on the left (the right side is the slingshot's)
      cel(c, () => { c.moveTo(40, 39); c.quadraticCurveTo(30, 40, 27, 47); c.quadraticCurveTo(33, 46, 38, 44); c.closePath(); }, t, { dx: 0, dy: -1, lw: 1.1 });
      cel(c, () => { c.moveTo(40, 41); c.quadraticCurveTo(34, 48, 35, 55); c.quadraticCurveTo(39, 50, 42, 44); c.closePath(); }, t, { dx: 0, dy: -1, lw: 1.1 });
      cel(c, circ(c, 40, 40.5, 3.2), t, { dx: 0.5, dy: 0.5, lw: 1.1 });
      break;
    }
    case 'leafHood': {
      // front rim of the hood (the back part was drawn behind the head); ears poke out afterwards
      const t = p.o1;
      const rim = () => {
        c.moveTo(35, 56); c.bezierCurveTo(31, 26, 52, 17, 64, 17); c.bezierCurveTo(76, 17, 97, 26, 93, 56);
        c.bezierCurveTo(92, 48, 88, 36, 76, 34); c.quadraticCurveTo(64, 31, 52, 34); c.bezierCurveTo(40, 36, 36, 48, 35, 56); c.closePath();
      };
      cel(c, rim, t, { dx: 1.6, dy: 0.5, lw: 1.2, hi: [52, 23, 7, 3] });
      // leaf-scallop edge around the face opening
      for (let i = 0; i <= 6; i++) {
        const a = Math.PI * (1.08 + i * 0.14);
        const x = 64 + Math.cos(a) * 25, y = 50 + Math.sin(a) * 17.5;
        leaf(c, x, y, x + Math.cos(a + 1.8) * 6, y + Math.sin(a + 1.8) * 6 + 1, 2.2, mix(p.look.outfit, '#8ccf74', 0.35));
      }
      break;
    }
    case 'flowerCrown': {
      const pts: [number, number, string][] = [[42, 36, '#ffffff'], [50, 29, '#ffd84a'], [58.5, 25.5, '#ffffff'], [69.5, 25.5, '#ffd84a'], [78, 29, '#ffffff'], [86, 36, '#ffd84a'], [64, 24.5, '#ffb0c8']];
      line(c, '#4f8a3a', 2.4, () => { c.moveTo(38, 41); c.bezierCurveTo(44, 26, 84, 26, 90, 41); });
      for (const [x, y] of [[46, 33], [54, 27], [74, 27], [82, 33]] as Pt[]) leaf(c, x, y, x + (x < 64 ? -4 : 4), y - 4, 1.8, '#7ab86a');
      for (const [x, y, col] of pts) {
        if (col === '#ffd84a') { // dandelion: spiky yellow puff
          flat(c, () => starPath(c, x, y, 10, 4.4, 2.6), col, mix(col, INK, 0.55), 0.8);
          flat(c, circ(c, x, y, 1.8), '#f0a020');
        } else {
          for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU - Math.PI / 2; flat(c, ell(c, x + Math.cos(a) * 2.4, y + Math.sin(a) * 2.4, 2, 1.5, a), col, mix(col, INK, 0.55), 0.7); }
          flat(c, circ(c, x, y, 1.5), '#ffcf3a', '#a87a10', 0.6);
        }
      }
      break;
    }
    case 'witchHat': {
      const t = p.o1;
      // brim
      cel(c, ell(c, 64, 28.5, 28.5, 6.4, -0.04), t, { dx: 0, dy: -1.2, lw: 1.2 });
      // cone, bent tip
      const cone = () => { c.moveTo(49, 28); c.bezierCurveTo(52, 18, 58, 9, 66, 4.5); c.quadraticCurveTo(74, 1, 82, 4); c.quadraticCurveTo(75, 5, 72, 9); c.bezierCurveTo(74, 16, 77, 22, 79.5, 28); c.quadraticCurveTo(64, 31, 49, 28); c.closePath(); };
      cel(c, cone, t, { dx: 1.8, dy: 0, lw: 1.2, hi: [58, 18, 2.4, 6] });
      // band + snowflake
      clipTo(c, cone, () => flat(c, () => c.rect(40, 22, 50, 5), p.o2.base));
      line(c, p.o2.line, 0.8, () => { c.moveTo(50.6, 22.4); c.lineTo(78, 22.4); c.moveTo(49.6, 27); c.lineTo(79.4, 27); });
      snowflake(c, 64, 24.6, 3.4, '#7fb8ff', 1);
      flat(c, circ(c, 82.4, 4.2, 2), '#d9f1ff', p.o1.line, 0.8);
      break;
    }
    case 'ninjaBand': {
      const t = tone(mix(p.look.outfit, '#000000', 0.1));
      const band = () => { c.moveTo(38.4, 36); c.quadraticCurveTo(64, 27, 89.6, 36); c.lineTo(90, 42.5); c.quadraticCurveTo(64, 34, 38, 42.5); c.closePath(); };
      cel(c, band, t, { dx: 0, dy: 1, lw: 1.1 });
      cel(c, () => rrect(c, 56.5, 31.5, 15, 7.8, 1.6), STEEL, { dx: 0.8, dy: 0.8, lw: 1, hi: [60, 33.5, 2, 1] });
      // carrot mark on the plate
      line(c, STEEL.line, 0.9, () => { c.moveTo(61, 37.5); c.lineTo(66.5, 33.5); c.moveTo(66.5, 33.5); c.lineTo(68, 32.4); c.moveTo(66.5, 33.5); c.lineTo(67.8, 34.6); });
      // knot tails fluttering right
      cel(c, () => { c.moveTo(89, 37); c.bezierCurveTo(98, 33, 104, 36, 110, 31); c.quadraticCurveTo(106, 38, 96, 41); c.quadraticCurveTo(104, 43, 108, 47); c.quadraticCurveTo(98, 47, 89, 42); c.closePath(); }, t, { dx: 0, dy: -1, lw: 1.1 });
      break;
    }
    case 'stormGoggles': {
      const strap = tone('#6a4a3a');
      cel(c, () => { c.moveTo(38.2, 37.5); c.quadraticCurveTo(64, 26, 89.8, 37.5); c.lineTo(90, 42); c.quadraticCurveTo(64, 31, 38, 42); c.closePath(); }, strap, { dx: 0, dy: 1, lw: 1 });
      for (const x of [54.5, 73.5]) {
        cel(c, circ(c, x, 31.5, 7.4), GOLD, { dx: 1, dy: 1, lw: 1.1 });
        const g = c.createLinearGradient(0, 25, 0, 38);
        g.addColorStop(0, '#e6dcff'); g.addColorStop(0.5, '#a88aff'); g.addColorStop(1, '#5b3fa8');
        flat(c, circ(c, x, 31.5, 5.2), g, GOLD.line, 0.9);
        flat(c, ell(c, x - 1.8, 29.4, 2, 1.3, -0.5), rgba('#ffffff', 0.9));
        bolt(c, x + 1.6, 33, 0.18, '#ffe066', '#8a6a10');
      }
      flat(c, () => rrect(c, 61.5, 29.5, 5, 4, 1.4), GOLD.base, GOLD.line, 0.8);
      break;
    }
    case 'merchantCap': {
      const t = tone(mix(p.look.outfit, '#ffffff', 0.08));
      cel(c, () => { c.moveTo(40, 34); c.bezierCurveTo(36, 17, 92, 15, 89, 33); c.quadraticCurveTo(64, 30, 40, 34); c.closePath(); }, t, { dx: 2, dy: 0.5, lw: 1.2, hi: [54, 23, 7, 3] });
      line(c, t.shade, 0.9, () => { c.moveTo(64, 19); c.lineTo(64, 31); c.moveTo(52, 21); c.quadraticCurveTo(50, 27, 49, 32.5); c.moveTo(76, 21); c.quadraticCurveTo(78, 27, 79, 32.5); });
      cel(c, () => { c.moveTo(42, 33); c.quadraticCurveTo(64, 28.5, 86, 33); c.quadraticCurveTo(80, 39.5, 64, 39.5); c.quadraticCurveTo(48, 39.5, 42, 33); c.closePath(); }, tone(mix(p.look.outfit, '#2a160a', 0.3)), { dx: 0, dy: -1, lw: 1.1 });
      flat(c, circ(c, 64, 17.6, 2.2), GOLD.base, GOLD.line, 0.8);
      clover(c, 81, 26, 0.9);
      break;
    }
    case 'starCrown': {
      const path = () => {
        c.moveTo(49, 34); c.lineTo(48, 22); c.lineTo(54, 27.5); c.lineTo(58, 18); c.lineTo(64, 25); c.lineTo(70, 18); c.lineTo(74, 27.5); c.lineTo(80, 22); c.lineTo(79, 34);
        c.quadraticCurveTo(64, 31, 49, 34); c.closePath();
      };
      cel(c, path, GOLD, { dx: 1.2, dy: 0, lw: 1.1, hi: [54, 28, 2, 3] });
      line(c, GOLD.line, 0.8, () => { c.moveTo(49, 30.5); c.quadraticCurveTo(64, 27.5, 79, 30.5); });
      flat(c, () => starPath(c, 64, 11.5, 5, 7.2, 3.1), '#ffe58a', GOLD.line, 1.1);
      flat(c, () => starPath(c, 64, 11.5, 5, 3.6, 1.6), '#fffbe0');
      for (const [x, col] of [[56, '#7fd0ff'], [64, '#ff8ac8'], [72, '#7fd0ff']] as [number, string][]) flat(c, circ(c, x, 31, 1.5), col, GOLD.line, 0.6);
      break;
    }
    case 'clockHat': {
      c.save(); c.translate(68, 26); c.rotate(0.16);
      const t = p.o1;
      cel(c, ell(c, 0, 2, 15.5, 3.8), t, { dx: 0, dy: -1, lw: 1.1 });
      cel(c, () => { c.moveTo(-9.5, 1.5); c.lineTo(-10.5, -19); c.quadraticCurveTo(0, -22, 10.5, -19); c.lineTo(9.5, 1.5); c.quadraticCurveTo(0, 3.5, -9.5, 1.5); c.closePath(); }, t, { dx: 1.5, dy: 0, lw: 1.1, hi: [-6, -12, 1.4, 5] });
      flat(c, ell(c, 0, -19, 10.5, 2.4), t.light, t.line, 1);
      flat(c, () => { c.moveTo(-9.8, -4.5); c.quadraticCurveTo(0, -2.5, 9.8, -4.5); c.lineTo(9.6, -1); c.quadraticCurveTo(0, 1, -9.6, -1); c.closePath(); }, p.o2.base, p.o2.line, 0.8);
      // clock face
      flat(c, circ(c, 0, -11.5, 6.4), GOLD.base, GOLD.line, 1);
      flat(c, circ(c, 0, -11.5, 5), '#fff8e8');
      for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; c.fillStyle = INK; c.fillRect(Math.cos(a) * 4 - 0.35, -11.5 + Math.sin(a) * 4 - 0.35, 0.7, 0.7); }
      line(c, INK, 0.9, () => { c.moveTo(0, -11.5); c.lineTo(0, -15); c.moveTo(0, -11.5); c.lineTo(2.6, -10.2); });
      c.restore();
      break;
    }
  }
}

/** Parts of headgear that sit BEHIND the head (hood back). */
function drawHeadgearBack(p: P): void {
  const c = p.c;
  drawHeadgearBackV6(p);
  if (p.look.headgear === 'leafHood') {
    cel(c, () => { c.moveTo(34, 62); c.bezierCurveTo(26, 30, 46, 15, 64, 15); c.bezierCurveTo(82, 15, 102, 30, 94, 62); c.quadraticCurveTo(64, 74, 34, 62); c.closePath(); }, p.o1.shade === p.o1.base ? p.o1 : tone(p.o1.shade), { dx: 1, dy: 0, lw: 1.2 });
  }
}

// ---------------------------------------------------------------- arms, paws, props
interface Pose { L: [Pt, Pt, Pt]; R: [Pt, Pt, Pt]; pawsOver?: boolean; }
const REST_L: [Pt, Pt, Pt] = [SL, [45, 84], [46, 92]];
const REST_R: [Pt, Pt, Pt] = [SR, [83, 84], [82, 92]];
function poseFor(p: P): Pose {
  const v6 = poseV6(p);
  if (v6) return v6;
  switch (p.look.prop) {
    case 'shield': return { L: [SL, [46, 84], [44, 92]], R: [SR, [84, 82], [83.5, 90]] };
    case 'slingshot': return { L: [SL, [45, 86], [47, 94]], R: [SR, [86, 72], [89.5, 63]] };
    case 'bow': return { L: [SL, [42, 80], [33, 84.5]], R: [SR, [70, 83], [58, 84.5]] };
    case 'staff': case 'herbStaff': return { L: REST_L, R: [SR, [86, 82], [91, 87]] };
    case 'dagger': return { L: [SL, [46, 84], [52, 88]], R: [SR, [86, 80], [90, 87]] };
    case 'wand': return { L: [SL, [44, 84], [47, 92]], R: [SR, [86, 69], [89.5, 59]] };
    case 'coin': return { L: [SL, [49, 84], [54, 91]], R: [SR, [79, 84], [74, 91]], pawsOver: true };
    case 'book': return { L: REST_L, R: [SR, [85, 77], [88, 70]] };
    case 'hourglass': return { L: [SL, [49, 85], [55.5, 93]], R: [SR, [79, 85], [72.5, 93]], pawsOver: true };
    default: return { L: REST_L, R: REST_R };
  }
}

function sleeveTone(p: P): Tone {
  switch (p.cos.outfit) {
    case 'overalls': return shirtTone(p);
    case 'vest': case 'smith': return SHIRT;
    case 'plate': return plateTone(p);
    case 'apron': return p.o2;
    default: return p.o1;
  }
}

function drawArm(p: P, pts: [Pt, Pt, Pt], paw = true): void {
  const c = p.c, st = sleeveTone(p);
  const wide = wideSleeves(p.cos.outfit);
  const end: Pt = [pts[1][0] + (pts[2][0] - pts[1][0]) * 0.55, pts[1][1] + (pts[2][1] - pts[1][1]) * 0.55];
  capsule(c, [pts[0], pts[1], end], wide ? 8.4 : 7.4, st.base, st.line, 1.1);
  if (wide || p.tier >= 3) {
    // cuff
    const cuff = p.tier >= 3 ? GOLD : p.trim;
    c.save(); c.beginPath(); c.arc(end[0], end[1], wide ? 4.4 : 3.8, 0, TAU); c.fillStyle = cuff.base; c.fill(); c.strokeStyle = cuff.line; c.lineWidth = 0.9; c.stroke(); c.restore();
  }
  if (paw) drawPaw(p, pts[2]);
}
function drawPaw(p: P, at: Pt): void {
  const c = p.c;
  cel(c, circ(c, at[0], at[1], 4.4), p.cos.outfit === 'plate' ? plateTone(p) : p.fur, { dx: 0.8, dy: 0.8, lw: 1.1, hi: [at[0] - 1.4, at[1] - 1.6, 1.6, 1.1] });
}

function drawPropBack(p: P): void {
  const c = p.c;
  if (propBackV6(p)) return;
  switch (p.look.prop) {
    case 'slingshot': {
      const t = tone('#8a5a32');
      capsule(c, [[90, 73], [90, 64], [90, 56]], 4, t.base, t.line, 1.1);
      capsule(c, [[90, 57.5], [85, 52], [83, 42]], 3.6, t.base, t.line, 1.1);
      capsule(c, [[90, 57.5], [95, 52], [97, 42]], 3.6, t.base, t.line, 1.1);
      line(c, '#d8384a', 1.6, () => { c.moveTo(83, 43.5); c.quadraticCurveTo(90, 52, 97, 43.5); });
      // acorn in the band
      cel(c, ell(c, 90, 48.6, 3.2, 3.4), tone('#d0924e'), { dx: 0.5, dy: 0.5, lw: 0.9 });
      cel(c, () => { c.ellipse(90, 46.8, 3.7, 2.1, 0, Math.PI, TAU); c.closePath(); }, tone('#6a4428'), { dx: 0, dy: 0, lw: 0.9 });
      line(c, '#6a4428', 1, () => { c.moveTo(90, 44.8); c.lineTo(90.6, 43); });
      break;
    }
    case 'bow': {
      const t = tone('#9a6a3a');
      // string pulled to the right paw
      line(c, '#f4ead0', 0.9, () => { c.moveTo(39, 60); c.lineTo(58, 84.5); c.lineTo(39, 109); });
      capsule(c, [[39, 60], [21, 84.5], [39, 109]], 3.4, t.base, t.line, 1);
      capsule(c, [[39, 60], [41, 58.5], [42.5, 56]], 2.4, t.light, t.line, 0.9);
      capsule(c, [[39, 109], [41, 110.5], [42.5, 113]], 2.4, t.light, t.line, 0.9);
      // arrow
      capsule(c, [[58, 84.5], [40, 84.5], [24, 84.5]], 1.6, '#e8d2a8', '#6a4a2a', 0.8);
      flat(c, () => { c.moveTo(17, 84.5); c.lineTo(24.5, 81); c.lineTo(23, 84.5); c.lineTo(24.5, 88); c.closePath(); }, STEEL.base, STEEL.line, 0.9);
      for (const s of [-1, 1]) flat(c, () => { c.moveTo(55, 84.5); c.lineTo(61, 84.5 + s * 4.5); c.lineTo(63, 84.5 + s * 4); c.lineTo(58.5, 84.5); c.closePath(); }, '#6fbf5a', '#2f5a2a', 0.8);
      break;
    }
    case 'staff': {
      capsule(c, [[91, 121], [91, 90], [91, 56]], 3.2, '#c8d8ee', '#4a5a7a', 1);
      // crystal + glow
      glow(c, 91, 44, 17, '#9fd8ff', 0.7);
      flat(c, () => { c.moveTo(91, 31); c.lineTo(96.5, 39); c.lineTo(96, 50); c.lineTo(91, 56); c.lineTo(86, 50); c.lineTo(85.5, 39); c.closePath(); },
        (() => { const g = c.createLinearGradient(86, 31, 96, 56); g.addColorStop(0, '#ffffff'); g.addColorStop(0.45, '#a8e0ff'); g.addColorStop(1, '#4a8ad8'); return g; })(), '#2f4f8a', 1.1);
      line(c, rgba('#ffffff', 0.85), 0.8, () => { c.moveTo(91, 32); c.lineTo(91, 55); c.moveTo(85.8, 39.5); c.lineTo(91, 44); c.lineTo(96.2, 39.5); });
      // little prongs
      capsule(c, [[87, 58], [85, 55], [85.5, 51]], 1.8, '#c8d8ee', '#4a5a7a', 0.8);
      capsule(c, [[95, 58], [97, 55], [96.5, 51]], 1.8, '#c8d8ee', '#4a5a7a', 0.8);
      break;
    }
    case 'herbStaff': {
      capsule(c, [[92, 121], [91, 90], [92, 57]], 3.4, WOOD.base, WOOD.line, 1);
      leaf(c, 91.5, 57, 82, 50, 3.4, '#6fb05a');
      leaf(c, 92, 57, 102, 51, 3.4, '#86c96a');
      leaf(c, 92, 56, 95, 46, 2.6, '#5fa04a');
      // dandelion puff
      cel(c, () => fluffPath(c, 90, 42, 8, 14, 0.14), tone('#ffffff'), { dx: 0.8, dy: 0.8, lw: 1 });
      line(c, rgba('#c8c0b0', 0.9), 0.6, () => { for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; c.moveTo(90, 42); c.lineTo(90 + Math.cos(a) * 5.5, 42 + Math.sin(a) * 5.5); } });
      flat(c, circ(c, 90, 42, 1.8), '#e8d88a');
      // ribbon
      flat(c, () => rrect(c, 88.5, 60, 7, 3.2, 1.2), '#ff9ab0', '#a04a5a', 0.8);
      break;
    }
    case 'book': {
      glow(c, 96, 76, 20, '#ffe08a', 0.65);
      break;
    }
    default:
  }
}

function drawPropFront(p: P): void {
  const c = p.c;
  if (propFrontV6(p)) return;
  switch (p.look.prop) {
    case 'shield': {
      const cx = 42.5, cy = 95, r = 16.5;
      cel(c, circ(c, cx, cy, r), STEEL, { dx: 1.4, dy: 1.4, lw: 1.3 });
      cel(c, circ(c, cx, cy, r - 3.2), WOOD, { dx: 1.6, dy: 1.6, lw: 1, hi: [cx - 5, cy - 6, 4, 2.4] });
      clipTo(c, circ(c, cx, cy, r - 3.2), () => line(c, rgba(WOOD.line, 0.6), 0.8, () => { for (const x of [-6, 0, 6]) { c.moveTo(cx + x, cy - r); c.lineTo(cx + x, cy + r); } }));
      for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; flat(c, circ(c, cx + Math.cos(a) * (r - 1.6), cy + Math.sin(a) * (r - 1.6), 0.9), '#eef2f8', STEEL.line, 0.5); }
      carrot(c, cx, cy + 0.5, 0.62, 0.55);
      break;
    }
    case 'dagger': {
      // kunai in a reverse grip, pointing up-right
      c.save(); c.translate(90, 87); c.rotate(0.55);
      flat(c, () => { c.moveTo(0, -3); c.quadraticCurveTo(3.2, -9, 0, -19); c.quadraticCurveTo(-3.2, -9, 0, -3); c.closePath(); }, (() => { const g = c.createLinearGradient(-3, 0, 3, 0); g.addColorStop(0, '#f2f6fb'); g.addColorStop(1, '#8a96a8'); return g; })(), '#3a4250', 1);
      line(c, rgba('#ffffff', 0.9), 0.6, () => { c.moveTo(-0.6, -5); c.lineTo(-0.4, -16); });
      flat(c, () => rrect(c, -1.6, 2.5, 3.2, 7, 1), p.o2.base, p.o2.line, 0.8);
      flat(c, circ(c, 0, 11.6, 2.2), 'rgba(0,0,0,0)', '#8a96a8', 1.2);
      c.restore();
      break;
    }
    case 'wand': {
      glow(c, 96, 40, 16, '#ffe066', 0.7);
      capsule(c, [[87.5, 65], [91.5, 54], [95, 45]], 2.6, GOLD.base, GOLD.line, 0.9);
      bolt(c, 96.5, 38, 0.82, '#ffe066', '#8a5a10', 0.25);
      line(c, '#fff3a0', 1.1, () => { c.moveTo(106, 32); c.lineTo(110, 30); c.lineTo(108, 35); c.lineTo(113, 34); c.moveTo(86, 34); c.lineTo(83, 31); c.lineTo(85, 30); c.lineTo(81, 27); c.moveTo(103, 47); c.lineTo(107, 49); c.lineTo(105, 50); c.lineTo(109, 53); });
      break;
    }
    case 'coin': {
      const cx = 64, cy = 90, r = 12.5;
      glow(c, cx, cy, 20, '#ffe08a', 0.45);
      cel(c, circ(c, cx, cy, r), GOLD, { dx: 1.6, dy: 1.6, lw: 1.3, hi: [cx - 4.5, cy - 5, 3.6, 2.2] });
      flat(c, circ(c, cx, cy, r - 3), 'rgba(0,0,0,0)', mix(GOLD.base, GOLD.line, 0.5), 1);
      clover(c, cx, cy, 1.55);
      sparkle(c, cx + 7, cy - 8, 3.2, '#ffffff', 0.95);
      break;
    }
    case 'book': {
      c.save(); c.translate(97, 72); c.rotate(-0.12);
      // cover
      cel(c, () => { c.moveTo(-14, -3); c.lineTo(0, 1); c.lineTo(14, -3); c.lineTo(14, 8); c.lineTo(0, 12); c.lineTo(-14, 8); c.closePath(); }, tone('#2a3a7a'), { dx: 0, dy: 1, lw: 1.1 });
      line(c, GOLD.base, 1, () => { c.moveTo(-13, 7.2); c.lineTo(0, 11); c.lineTo(13, 7.2); });
      // pages
      for (const s of [-1, 1]) {
        flat(c, () => { c.moveTo(0, 0); c.quadraticCurveTo(s * 6, -5, s * 13, -4); c.lineTo(s * 13, 6); c.quadraticCurveTo(s * 6, 4, 0, 9); c.closePath(); }, '#fff8e4', '#8a7a5a', 0.9);
        line(c, rgba('#8a7a9a', 0.8), 0.6, () => { for (const y of [-1, 1.5, 4]) { c.moveTo(s * 2.5, y + 0.6); c.quadraticCurveTo(s * 6.5, y - 2.4, s * 11, y - 1.6); } });
      }
      line(c, '#8a7a5a', 0.9, () => { c.moveTo(0, 0); c.lineTo(0, 9); });
      c.restore();
      for (const [x, y, r] of [[92, 58, 2.6], [101, 53, 3.4], [108, 61, 2]] as [number, number, number][]) {
        flat(c, () => starPath(c, x, y, 5, r, r * 0.45), '#ffe58a', GOLD.line, 0.7);
      }
      break;
    }
    case 'hourglass': {
      const cx = 64, top = 80.5, bot = 106;
      glow(c, cx, 93, 17, '#45e0c8', 0.45);
      const glass = () => { c.moveTo(cx - 7, top + 3); c.bezierCurveTo(cx - 7, top + 10, cx - 1.6, 91, cx - 1.4, 93); c.bezierCurveTo(cx - 1.6, 95, cx - 7, bot - 10, cx - 7, bot - 3); c.lineTo(cx + 7, bot - 3); c.bezierCurveTo(cx + 7, bot - 10, cx + 1.6, 95, cx + 1.4, 93); c.bezierCurveTo(cx + 1.6, 91, cx + 7, top + 10, cx + 7, top + 3); c.closePath(); };
      flat(c, glass, rgba('#e8fbff', 0.85));
      clipTo(c, glass, () => {
        c.fillStyle = '#45e0c8';
        c.beginPath(); c.moveTo(cx - 6, 88); c.lineTo(cx + 6, 88); c.lineTo(cx, 93); c.closePath(); c.fill();
        c.beginPath(); c.moveTo(cx - 8, bot - 3); c.quadraticCurveTo(cx, bot - 10, cx + 8, bot - 3); c.closePath(); c.fill();
        c.fillRect(cx - 0.5, 92, 1, 10);
      });
      flat(c, glass, 'rgba(0,0,0,0)', '#3a6a80', 1);
      line(c, rgba('#ffffff', 0.9), 0.9, () => { c.moveTo(cx - 4.6, top + 5); c.quadraticCurveTo(cx - 4.6, top + 8, cx - 2.6, 89); });
      for (const x of [cx - 8.2, cx + 8.2]) capsule(c, [[x, top + 2], [x, 93], [x, bot - 2]], 1.8, GOLD.base, GOLD.line, 0.8);
      cel(c, () => rrect(c, cx - 10.5, top - 1.5, 21, 4.5, 1.6), GOLD, { dx: 0, dy: 1, lw: 1 });
      cel(c, () => rrect(c, cx - 10.5, bot - 3, 21, 4.5, 1.6), GOLD, { dx: 0, dy: 1, lw: 1 });
      break;
    }
    default:
  }
}

// ================================================================ v0.6 bunnies (gamja … dalqueen)
function shirtTone(p: P): Tone { return p.cos.shirt ? tone(p.cos.shirt) : SHIRT; }
/** Gingham / bee stripes on the overalls shirt (called inside the torso clip). */
function shirtPattern(p: P): void {
  const c = p.c;
  if (p.cos.plaid) {
    c.fillStyle = rgba(p.cos.plaid, 0.3);
    for (let x = 35; x < 94; x += 6) c.fillRect(x, 60, 2.6, 60);
    for (let y = 64; y < 112; y += 6) c.fillRect(30, y, 70, 2.6);
  }
  if (p.cos.stripes) {
    c.fillStyle = p.cos.stripes;
    for (let y = 73; y < 112; y += 7.5) c.fillRect(30, y, 70, 3.4);
  }
}

/** Crescent moon: outer circle r at (x,y), hollow facing `rot`. */
function crescentPath(c: Ctx, x: number, y: number, r: number, rot: number, k = 0.8, off = 0.45): void {
  const r1 = r * k, d = r * off;
  const ix = (r * r - r1 * r1 + d * d) / (2 * d);
  const iy = Math.sqrt(Math.max(0, r * r - ix * ix));
  const th = Math.atan2(iy, ix), ph = Math.atan2(iy, ix - d);
  c.save(); c.translate(x, y); c.rotate(rot);
  c.moveTo(Math.cos(th) * r, Math.sin(th) * r);
  c.arc(0, 0, r, th, TAU - th, false);
  c.arc(d, 0, r1, -ph, ph, true);
  c.closePath();
  c.restore();
}

function potato(c: Ctx, x: number, y: number, s: number): void {
  cel(c, ell(c, x, y, 5.8 * s, 4.2 * s, -0.3), tone('#d2a262'), { dx: 0.8, dy: 0.8, lw: 1 });
  c.fillStyle = '#8a5a2e';
  for (const [dx, dy] of [[-2.4, -0.6], [1.2, 1.4], [2.6, -1.4]]) { c.beginPath(); c.arc(x + dx * s, y + dy * s, 0.65 * s, 0, TAU); c.fill(); }
  leaf(c, x + 2, y - 3.4, x + 4.6, y - 7.4, 1.3, '#6cb94a');
}
function hexPath(c: Ctx, x: number, y: number, r: number): void {
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; if (i === 0) c.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r); else c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); }
  c.closePath();
}
function honeycomb(c: Ctx, x: number, y: number, s: number): void {
  cel(c, () => hexPath(c, x, y, 5.6 * s), tone('#ffc94a'), { dx: 0.6, dy: 0.6, lw: 1 });
  line(c, '#b07818', 0.8, () => hexPath(c, x, y, 3 * s));
  flat(c, () => { c.moveTo(x - 2, y + 4.6); c.quadraticCurveTo(x - 2.2, y + 7.6, x - 0.8, y + 8.2); c.quadraticCurveTo(x + 0.6, y + 7.4, x, y + 4.6); c.closePath(); }, '#ffb020', '#a8640c', 0.6);
}
function bow(c: Ctx, x: number, y: number, t: Tone, s = 1): void {
  for (const k of [-1, 1]) cel(c, () => { c.moveTo(x, y); c.quadraticCurveTo(x + k * 7 * s, y - 6 * s, x + k * 7.5 * s, y); c.quadraticCurveTo(x + k * 7 * s, y + 5 * s, x, y); c.closePath(); }, t, { dx: 0, dy: 0.6, lw: 1 });
  for (const k of [-1, 1]) cel(c, () => { c.moveTo(x - 1, y + 1); c.lineTo(x + k * 3.5 * s, y + 7.5 * s); c.lineTo(x + k * 1.2 * s, y + 7 * s); c.lineTo(x + 1, y + 1); c.closePath(); }, t, { dx: 0, dy: 0, lw: 0.9 });
  cel(c, circ(c, x, y, 2 * s), t, { dx: 0.4, dy: 0.4, lw: 1 });
}
function bee(c: Ctx, x: number, y: number): void {
  for (const k of [-1, 1]) flat(c, ell(c, x + k * 2.2, y - 3.2, 2.2, 3, k * 0.5), rgba('#ffffff', 0.9), rgba('#6a8aa0', 0.9), 0.7);
  const body = ell(c, x, y, 4, 2.9);
  flat(c, body, '#ffd23a');
  clipTo(c, body, () => { c.fillStyle = '#3a2a1a'; c.fillRect(x - 1.6, y - 4, 1.5, 8); c.fillRect(x + 1.2, y - 4, 1.5, 8); });
  flat(c, body, 'rgba(0,0,0,0)', '#3a2a1a', 0.8);
  flat(c, circ(c, x - 3.4, y - 0.4, 1.9), '#3a2a1a');
  c.fillStyle = '#ffffff'; c.fillRect(x - 3.9, y - 1.2, 0.8, 0.8);
  line(c, '#3a2a1a', 0.6, () => { c.moveTo(x - 4.4, y - 1.6); c.lineTo(x - 6, y - 4); c.moveTo(x - 3.6, y - 2); c.lineTo(x - 4.4, y - 4.6); });
}

function drawNeckScarf(p: P): void {
  const c = p.c, t = p.o2;
  const tail = (y0: number, x1: number, y1: number, w: number) => () => {
    c.moveTo(52, y0); c.bezierCurveTo(44, y0 - 4, 36, y1 + 3, x1, y1 - w * 0.5);
    c.lineTo(x1 + 2.6, y1 + w * 0.15); c.lineTo(x1 - 0.6, y1 + w * 0.7);
    c.bezierCurveTo(38, y1 + w + 2, 45, y0 + w, 53, y0 + w);
    c.closePath();
  };
  cel(c, tail(75, 30, 80, 5.5), t, { dx: 0, dy: -1, lw: 1.1 });
  cel(c, tail(71, 26, 71, 6.5), t, { dx: 0, dy: -1.2, lw: 1.1 });
  line(c, t.shade, 0.8, () => { c.moveTo(44, 73.5); c.lineTo(33, 72.5); });
  const band = () => { c.moveTo(45.5, 66); c.quadraticCurveTo(64, 73, 82.5, 66); c.quadraticCurveTo(85.5, 71, 82, 76); c.quadraticCurveTo(64, 81.5, 46, 76); c.quadraticCurveTo(42.5, 71, 45.5, 66); c.closePath(); };
  cel(c, band, t, { dx: 1.4, dy: 1, lw: 1.2, hi: [57, 71, 6, 1.3] });
  line(c, t.shade, 0.8, () => { c.moveTo(48.5, 72.5); c.quadraticCurveTo(64, 77.5, 79.5, 72.5); });
  cel(c, circ(c, 54, 75.5, 3.4), t, { dx: 0.6, dy: 0.6, lw: 1 });
}
function drawKerchief(p: P): void {
  const c = p.c, t = p.o2;
  cel(c, () => { c.moveTo(51.5, 67.5); c.quadraticCurveTo(64, 74, 76.5, 67.5); c.lineTo(71, 74); c.lineTo(64, 83); c.lineTo(57, 74); c.closePath(); }, t, { dx: 1, dy: 0.5, lw: 1.1, hi: [60, 74, 2, 2] });
  line(c, t.shade, 0.8, () => { c.moveTo(59, 74.5); c.lineTo(64, 80); c.lineTo(69, 74.5); });
}
/** Quiver strapped on the back, fletchings over the left shoulder. */
function drawQuiver(p: P): void {
  const c = p.c;
  c.save(); c.translate(42, 78); c.rotate(-0.42);
  for (const [dx, col] of [[-3.4, '#ffffff'], [0.4, '#8fd3ff'], [4.2, '#ffffff']] as [number, string][]) {
    capsule(c, [[dx, -18], [dx, -24], [dx, -30]], 1.3, '#e8d2a8', '#6a4a2a', 0.7);
    flat(c, () => { c.moveTo(dx, -26); c.lineTo(dx - 2.7, -32); c.lineTo(dx, -37); c.lineTo(dx + 2.7, -32); c.closePath(); }, col, mix(col, INK, 0.6), 0.8);
  }
  cel(c, () => rrect(c, -7, -21, 14, 44, 4), tone('#8a5a32'), { dx: 1, dy: 0, lw: 1.1 });
  cel(c, () => rrect(c, -7.6, -22.5, 15.2, 4.4, 1.6), GOLD, { dx: 0, dy: 0.6, lw: 0.9 });
  c.restore();
}
/** Wind curl (haneul's flourish, drawn unoutlined). */
function windCurl(c: Ctx, x: number, y: number, s: number, flip: number): void {
  c.save(); c.translate(x, y); c.scale(s * flip, s);
  const path = () => { c.moveTo(-14, 2.5); c.bezierCurveTo(-7, -1.5, 1, -2.4, 5, -1); c.arc(5, 2.2, 3.2, -Math.PI / 2, Math.PI * 0.95, false); };
  line(c, rgba('#5aa8d8', 0.55), 2.6 / s, path);
  line(c, rgba('#f2fbff', 0.95), 1.3 / s, path);
  c.restore();
}

// ---------------------------------------------------------------- v0.6 outfits
function drawTorsoV6(p: P, path: () => void): boolean {
  const c = p.c, o = p.cos.outfit;
  switch (o) {
    case 'scout': {
      cel(c, path, p.o1, { dx: 2, dy: 0.5, lw: 1.2, hi: [54, 79, 3.5, 6] });
      clipTo(c, path, () => {
        flat(c, () => { c.moveTo(38, 104); for (let x = 38; x < 90; x += 8) { c.lineTo(x + 4, 107.5); c.lineTo(x + 8, 103.5); } c.lineTo(92, 112); c.lineTo(36, 112); c.closePath(); }, p.o1.shade);
      });
      cel(c, () => rrect(c, 44.5, 93, 39, 5, 2), tone('#6a4a2e'), { dx: 0, dy: 1, lw: 1 });
      flat(c, () => rrect(c, 61.5, 92.6, 5, 5.8, 1), '#c9a26b', '#5a3a1a', 0.8);
      cel(c, () => rrect(c, 72, 96.5, 9, 8, 2), tone('#8a6038'), { dx: 0.6, dy: 0.6, lw: 0.9 });
      line(c, '#5a3a1a', 0.8, () => { c.moveTo(72.5, 99.5); c.lineTo(80.5, 99.5); });
      // the scout hood, pulled down: a thick cowl over the shoulders
      const hood = tone(mix(p.look.outfit, '#c9a26b', 0.12));
      const cowl = () => { c.moveTo(37, 63); c.bezierCurveTo(32, 80, 46, 88.5, 64, 88.5); c.bezierCurveTo(82, 88.5, 96, 80, 91, 63); c.quadraticCurveTo(64, 55, 37, 63); c.closePath(); };
      cel(c, cowl, hood, { dx: 1.6, dy: 1.2, lw: 1.2, hi: [46, 72, 3, 4] });
      line(c, hood.shade, 1, () => { c.moveTo(42, 76); c.quadraticCurveTo(50, 83, 58, 85); c.moveTo(86, 76); c.quadraticCurveTo(78, 83, 70, 85); });
      line(c, rgba(hood.light, 0.9), 0.8, () => { c.setLineDash([2, 2]); c.moveTo(38.5, 68); c.bezierCurveTo(38.5, 81, 51, 86.5, 64, 86.5); c.bezierCurveTo(77, 86.5, 89.5, 81, 89.5, 68); c.setLineDash([]); });
      return true;
    }
    case 'smith': {
      cel(c, path, SHIRT, { dx: 2, dy: 0.5, lw: 1.2 });
      const lt = p.o1;
      for (const s of [-1, 1]) capsule(c, [[64 + s * 9, 77], [64 + s * 11, 72], [64 + s * 12.5, 67.5]], 2.8, lt.base, lt.line, 0.9);
      const ap = () => { c.moveTo(53.5, 76); c.lineTo(74.5, 76); c.lineTo(75.5, 87); c.quadraticCurveTo(84, 92, 83.5, 113); c.quadraticCurveTo(64, 117, 44.5, 113); c.quadraticCurveTo(44, 92, 52.5, 87); c.closePath(); };
      cel(c, ap, lt, { dx: 1.6, dy: 0.5, lw: 1.1, hi: [57, 83, 2.4, 4] });
      line(c, rgba(lt.light, 0.75), 0.7, () => { c.setLineDash([1.6, 1.6]); c.moveTo(55.5, 78.5); c.lineTo(72.5, 78.5); c.moveTo(47.5, 110.5); c.quadraticCurveTo(64, 114, 80.5, 110.5); c.setLineDash([]); });
      line(c, lt.deep, 1.1, () => { c.moveTo(45, 89); c.lineTo(83, 89); });
      // pocket with tongs
      capsule(c, [[60, 98], [58.5, 92], [57.5, 87]], 1.4, '#9aa0aa', '#3a3f48', 0.7);
      capsule(c, [[62.5, 98], [63, 92], [63.5, 87]], 1.4, '#9aa0aa', '#3a3f48', 0.7);
      cel(c, () => rrect(c, 56, 96, 16, 10, 2.4), tone(mix(p.look.outfit, '#000000', 0.15)), { dx: 0.6, dy: 0.6, lw: 1 });
      for (const [x, y] of [[55.5, 78.5], [72.5, 78.5]]) flat(c, circ(c, x, y, 1.2), '#e8b860', '#6a4210', 0.6);
      return true;
    }
    case 'dress': {
      cel(c, path, p.o1, { dx: 2.2, dy: 0.5, lw: 1.2, hi: [53, 82, 4, 8] });
      clipTo(c, path, () => {
        line(c, rgba(p.o1.shade, 0.9), 0.9, () => { for (const x of [52, 60, 68, 76]) { c.moveTo(64 + (x - 64) * 0.45, 92); c.lineTo(x, 112); } });
        const lace = () => { c.moveTo(32, 124); c.lineTo(32, 110.5); for (let x = 32; x < 96; x += 6) c.quadraticCurveTo(x + 3, 105.5, x + 6, 110.5); c.lineTo(96, 124); c.closePath(); };
        flat(c, lace, '#ffffff', mix(p.look.outfit, INK, 0.35), 0.9);
        c.fillStyle = rgba(p.o1.base, 0.9);
        for (let x = 35; x < 94; x += 6) { c.beginPath(); c.arc(x, 111.5, 1, 0, TAU); c.fill(); }
      });
      cel(c, () => rrect(c, 44.5, 87.5, 39, 5, 2.4), tone(p.inner), { dx: 0, dy: 1, lw: 1 });
      collarFluff(p, '#ffffff');
      return true;
    }
    case 'ranger': {
      cel(c, path, p.o1, { dx: 2, dy: 0.5, lw: 1.2, hi: [54, 80, 3.5, 6] });
      clipTo(c, path, () => {
        flat(c, () => c.rect(36, 102.5, 56, 12), p.o2.base);
        line(c, p.o2.line, 0.9, () => { c.moveTo(36, 102.5); c.lineTo(92, 102.5); });
        c.fillStyle = mix(p.look.outfit2, INK, 0.35);
        for (let x = 46; x < 84; x += 6) { c.beginPath(); c.moveTo(x, 104.5); c.lineTo(x + 2, 106.8); c.lineTo(x, 109); c.lineTo(x - 2, 106.8); c.closePath(); c.fill(); }
      });
      capsule(c, [[52, 72], [64, 84], [79, 99]], 3.2, '#8a5a32', '#4a2a14', 0.9);
      cel(c, () => rrect(c, 44.5, 93, 39, 5, 2), tone('#7a4a2a'), { dx: 0, dy: 1, lw: 1 });
      cel(c, circ(c, 64, 96.5, 3.4), tone(p.look.outfit2), { dx: 0.6, dy: 0.6, lw: 1, hi: [63, 95.4, 1.1, 0.8] });
      line(c, mix(p.look.outfit2, INK, 0.6), 0.8, () => { c.moveTo(61.4, 97.4); c.lineTo(66.6, 97.4); });
      return true;
    }
    case 'plate': {
      const st = plateTone(p);
      cel(c, path, st, { dx: 2.2, dy: 0.5, lw: 1.3, hi: [51, 80, 4, 7] });
      clipTo(c, path, () => line(c, st.shade, 1, () => { for (const y of [99, 104]) { c.moveTo(38, y - 3); c.quadraticCurveTo(64, y + 3, 90, y - 3); } }));
      const tab = () => { c.moveTo(56, 80); c.lineTo(72, 80); c.lineTo(73.5, 113); c.lineTo(64, 117.5); c.lineTo(54.5, 113); c.closePath(); };
      cel(c, tab, p.o2, { dx: 1.2, dy: 0.5, lw: 1.1, hi: [59, 86, 1.6, 4] });
      clipTo(c, tab, () => line(c, GOLD.base, 2.4, tab));
      // rock emblem
      flat(c, () => { c.moveTo(58.5, 104); c.lineTo(62, 97.5); c.lineTo(64, 100.5); c.lineTo(66.4, 95.5); c.lineTo(70, 104); c.closePath(); }, GOLD.base, GOLD.line, 0.8);
      cel(c, () => rrect(c, 42.5, 90.5, 43, 5.5, 2), tone('#6a4428'), { dx: 0, dy: 1, lw: 1 });
      cel(c, () => rrect(c, 60.5, 89.6, 7, 7.2, 1.5), GOLD, { dx: 0.4, dy: 0.6, lw: 0.9 });
      // gorget
      cel(c, () => { c.moveTo(50, 67); c.quadraticCurveTo(64, 75, 78, 67); c.lineTo(79, 71.5); c.quadraticCurveTo(64, 81, 49, 71.5); c.closePath(); }, st, { dx: 0, dy: 1, lw: 1.1 });
      line(c, GOLD.base, 1, () => { c.moveTo(50, 71.6); c.quadraticCurveTo(64, 80.6, 78, 71.6); });
      return true;
    }
    case 'hakama': {
      cel(c, path, p.o1, { dx: 2, dy: 0.5, lw: 1.2, hi: [54, 79, 3.5, 6] });
      const wrap = tone(mix(p.look.outfit2, p.look.outfit, 0.25));
      flat(c, () => { c.moveTo(52.5, 68.5); c.lineTo(66, 91); c.lineTo(61.2, 91); c.lineTo(48.5, 71.5); c.closePath(); }, wrap.base, wrap.line, 0.9);
      flat(c, () => { c.moveTo(75.5, 68.5); c.lineTo(62, 91); c.lineTo(66.8, 91); c.lineTo(79.5, 71.5); c.closePath(); }, wrap.base, wrap.line, 0.9);
      line(c, GOLD.base, 0.9, () => { c.moveTo(48.5, 71.5); c.lineTo(61.2, 91); c.moveTo(79.5, 71.5); c.lineTo(66.8, 91); });
      const hk = tone(mix(p.look.outfit, '#6a70a8', 0.28));
      cel(c, () => hakamaPath(c), hk, { dx: 1.6, dy: 0, lw: 1.2 });
      line(c, hk.shade, 0.9, () => { for (const [x0, x1] of [[52, 46], [57, 54], [71, 74], [76, 82]]) { c.moveTo(x0, 96); c.lineTo(x1, 116); } });
      line(c, GOLD.base, 1.3, () => { c.moveTo(37.5, 116); c.quadraticCurveTo(49, 118.6, 61, 116.2); c.moveTo(67, 116.2); c.quadraticCurveTo(79, 118.6, 90.5, 116); });
      cel(c, () => rrect(c, 44, 87.5, 40, 6, 2.4), wrap, { dx: 0, dy: 1, lw: 1 });
      flat(c, () => crescentPath(c, 70.5, 90.5, 3.4, -Math.PI * 0.8), GOLD.base, GOLD.line, 0.7);
      return true;
    }
    case 'longcoat': {
      cel(c, path, p.o1, { dx: 2.2, dy: 0.5, lw: 1.2, hi: [52, 80, 3.5, 7] });
      const opening = () => { c.moveTo(60, 69); c.lineTo(68, 69); c.lineTo(74, 118); c.quadraticCurveTo(64, 120, 54, 118); c.closePath(); };
      clipTo(c, path, () => {
        flat(c, opening, p.o2.base);
        line(c, rgba(p.o2.shade, 0.9), 0.8, () => { c.moveTo(64, 98); c.lineTo(64, 118); });
        flat(c, () => { c.moveTo(36, 112); c.quadraticCurveTo(64, 117.5, 92, 112); c.lineTo(92, 124); c.lineTo(36, 124); c.closePath(); }, GOLD.base);
        line(c, GOLD.line, 0.8, () => { c.moveTo(36, 112); c.quadraticCurveTo(64, 117.5, 92, 112); });
      });
      line(c, GOLD.line, 3, () => { c.moveTo(60, 69); c.lineTo(54, 118); c.moveTo(68, 69); c.lineTo(74, 118); });
      line(c, GOLD.base, 1.8, () => { c.moveTo(60, 69); c.lineTo(54, 118); c.moveTo(68, 69); c.lineTo(74, 118); });
      // embroidered wind curls
      line(c, GOLD.base, 0.9, () => { for (const [x, s] of [[49, 1], [79, -1]] as [number, number][]) { c.moveTo(x - s * 4, 106); c.quadraticCurveTo(x, 102, x + s * 2, 104.5); c.arc(x + s * 0.6, 104.6, 1.4 * 1, 0, Math.PI * 1.5, s < 0); } });
      cel(c, () => rrect(c, 44, 91.5, 40, 5, 2), tone('#7a4a2a'), { dx: 0, dy: 1, lw: 1 });
      cel(c, () => rrect(c, 60.5, 90.6, 7, 6.8, 1.5), GOLD, { dx: 0.4, dy: 0.6, lw: 0.9 });
      // standing collar
      for (const s of [-1, 1]) flat(c, () => { c.moveTo(64 + s * 3, 70.5); c.lineTo(64 + s * 13.5, 65.5); c.lineTo(64 + s * 12.5, 73); c.lineTo(64 + s * 5, 77); c.closePath(); }, mix(p.look.outfit, '#ffffff', 0.12), GOLD.line, 1);
      return true;
    }
    case 'gown': {
      cel(c, path, p.o1, { dx: 2.4, dy: 0.5, lw: 1.2, hi: [53, 82, 4, 8] });
      const over = tone('#c4b0ee');
      clipTo(c, path, () => {
        for (const s of [-1, 1]) {
          const panel = () => { c.moveTo(64 + s * 6, 88); c.quadraticCurveTo(64 + s * 9, 106, 64 + s * 15, 125); c.lineTo(64 + s * 40, 125); c.lineTo(64 + s * 40, 86); c.closePath(); };
          cel(c, panel, over, { dx: -s * 1.4, dy: 0, lw: 0 });
          line(c, GOLD.line, 2.6, () => { c.moveTo(64 + s * 6, 88); c.quadraticCurveTo(64 + s * 9, 106, 64 + s * 15, 125); });
          line(c, GOLD.base, 1.5, () => { c.moveTo(64 + s * 6, 88); c.quadraticCurveTo(64 + s * 9, 106, 64 + s * 15, 125); });
          line(c, over.shade, 0.9, () => { c.moveTo(64 + s * 16, 92); c.lineTo(64 + s * 24, 120); });
        }
        for (const [x, y, r] of [[64, 99, 2.2], [64, 108, 1.8], [64, 116, 2.4]] as [number, number, number][]) sparkle(c, x, y, r, GOLD.base, 1);
        flat(c, () => { c.moveTo(30, 118.5); c.quadraticCurveTo(64, 124.5, 98, 118.5); c.lineTo(98, 128); c.lineTo(30, 128); c.closePath(); }, GOLD.base);
      });
      // bodice lacing
      line(c, GOLD.base, 1.2, () => { c.moveTo(56.5, 74); c.lineTo(64, 89); c.lineTo(71.5, 74); });
      line(c, GOLD.line, 0.7, () => { for (const y of [77, 81, 85]) { const w = (89 - y) * 0.5; c.moveTo(64 - w, y); c.lineTo(64 + w, y + 2); c.moveTo(64 + w, y); c.lineTo(64 - w, y + 2); } });
      cel(c, () => rrect(c, 46, 87, 36, 4, 2), GOLD, { dx: 0, dy: 0.8, lw: 0.9 });
      collarFluff(p, '#ffffff');
      line(c, GOLD.base, 1, () => { c.moveTo(51, 72.6); c.quadraticCurveTo(64, 78.4, 77, 72.6); });
      flat(c, () => crescentPath(c, 64, 74.5, 3.6, -Math.PI / 2), '#ffe79a', GOLD.line, 0.9);
      return true;
    }
    default: return false;
  }
}

/** Layers that sit over the upper arms (capelet, pauldrons). */
function drawShoulders(p: P): void {
  const c = p.c, o = p.cos.outfit;
  if (o === 'plate') {
    const st = plateTone(p);
    for (const s of [-1, 1]) {
      const x = 64 + s * 20.5;
      cel(c, ell(c, x + s * 1.5, 81, 9, 5.2, s * 0.3), st, { dx: 1, dy: 1, lw: 1.1 });
      cel(c, ell(c, x, 74.5, 11.5, 7.8, s * 0.25), st, { dx: 1.4, dy: 1.4, lw: 1.2, hi: [x - 3, 71.5, 3.6, 2] });
      line(c, GOLD.base, 1.4, () => { c.ellipse(x, 74.5, 9.6, 6, s * 0.25, 0.12 * Math.PI, 0.88 * Math.PI); });
      flat(c, circ(c, x - s * 2, 72.5, 1.2), '#eef2f8', st.line, 0.6);
    }
  } else if (o === 'ranger') {
    const t = tone(mix(p.look.outfit, '#ffffff', 0.12));
    const cape = () => {
      c.moveTo(47, 67.5); c.quadraticCurveTo(64, 63, 81, 67.5);
      c.bezierCurveTo(87, 70, 90, 76, 89, 83);
      const xs = [89, 80.5, 72, 64, 56, 47.5, 39];
      for (let i = 0; i < xs.length - 1; i++) c.quadraticCurveTo((xs[i] + xs[i + 1]) / 2, 89, xs[i + 1], i === xs.length - 2 ? 83 : 84.5);
      c.bezierCurveTo(38, 76, 41, 70, 47, 67.5); c.closePath();
    };
    cel(c, cape, t, { dx: 1.6, dy: 0.6, lw: 1.2, hi: [50, 73, 3, 2] });
    clipTo(c, cape, () => line(c, p.o2.base, 2.6, cape));
    collar(p, p.o2);
  }
}

// ---------------------------------------------------------------- v0.6 headgear
function drawHeadgearBackV6(p: P): void {
  const c = p.c;
  switch (p.look.headgear) {
    case 'scoutHood':
      for (const [x0, y0, x1, y1, w, col] of [[46, 32, 33, 14, 2.6, '#4a9236'], [48, 30, 40, 8, 2.4, '#6cb94a'], [80, 30, 92, 12, 2.4, '#4a9236'], [50, 30, 51, 12, 2.2, '#9bd86a']] as [number, number, number, number, number, string][]) leaf(c, x0, y0, x1, y1, w, col);
      break;
    case 'cottonBonnet':
      cel(c, () => fluffPath(c, 64, 42, 29.5, 15, 0.1), tone('#fff6f4'), { dx: 1.4, dy: 1.4, lw: 1.2 });
      break;
    case 'beeHat': {
      const net = () => {
        c.moveTo(33, 33); c.bezierCurveTo(31, 46, 33, 58, 38.5, 66);
        c.quadraticCurveTo(42, 63, 45, 67.5); c.quadraticCurveTo(64, 72, 83, 67.5); c.quadraticCurveTo(86, 63, 89.5, 66);
        c.bezierCurveTo(95, 58, 97, 46, 95, 33); c.closePath();
      };
      flat(c, net, rgba('#fffaf0', 0.62));
      clipTo(c, net, () => line(c, rgba('#6a5a40', 0.22), 0.6, () => { for (let x = 28; x < 100; x += 4) { c.moveTo(x, 30); c.lineTo(x, 78); } for (let y = 36; y < 78; y += 4) { c.moveTo(26, y); c.lineTo(102, y); } }));
      line(c, rgba('#8a7a5a', 0.75), 0.9, net);
      line(c, rgba('#ffffff', 0.7), 0.8, () => { c.moveTo(35, 40); c.bezierCurveTo(34.5, 50, 36, 58, 40, 64); c.moveTo(93, 40); c.bezierCurveTo(93.5, 50, 92, 58, 88, 64); });
      break;
    }
    default:
  }
}

function drawHeadgearV6(p: P): boolean {
  const c = p.c;
  switch (p.look.headgear) {
    case 'strawHat': {
      const st = tone('#f0cd78');
      const brim = ell(c, 64, 31.5, 33.5, 8.2, -0.04);
      cel(c, brim, st, { dx: 0, dy: -1.4, lw: 1.2 });
      clipTo(c, brim, () => line(c, rgba(st.shade, 0.9), 0.7, () => { for (const k of [0.66, 0.84]) { c.moveTo(64 + 33.5 * k, 31.5); c.ellipse(64, 31.5, 33.5 * k, 8.2 * k, -0.04, 0, TAU); } }));
      const crown = () => { c.moveTo(46.5, 31); c.bezierCurveTo(45, 13.5, 83, 13.5, 81.5, 31); c.quadraticCurveTo(64, 34, 46.5, 31); c.closePath(); };
      cel(c, crown, st, { dx: 1.8, dy: 0.4, lw: 1.2, hi: [55, 20, 5, 2.4] });
      clipTo(c, crown, () => {
        line(c, rgba(st.shade, 0.8), 0.7, () => { for (let y = 17; y < 26; y += 3.2) { c.moveTo(40, y); c.quadraticCurveTo(64, y - 2, 88, y); } });
        flat(c, () => { c.moveTo(40, 25); c.quadraticCurveTo(64, 22.5, 88, 25); c.lineTo(88, 30.5); c.quadraticCurveTo(64, 28, 40, 30.5); c.closePath(); }, '#d8503a');
      });
      line(c, '#a87a2a', 1.1, () => { c.moveTo(75, 27.5); c.quadraticCurveTo(81, 18, 83.5, 8); });
      for (let i = 0; i < 4; i++) {
        const y = 9.5 + i * 3.4, x = 83.4 - i * 1.1;
        for (const k of [-1, 1]) flat(c, ell(c, x + k * 1.5, y, 1.1, 2.1, k * 0.5), '#e8b84a', '#8a5a1a', 0.6);
      }
      return true;
    }
    case 'scoutHood': {
      // camouflage: grass tucked behind the ears (back) + a leaf sprig pinned at the left ear
      leaf(c, 48, 30, 40, 22, 2.4, '#6cb94a');
      leaf(c, 48, 30, 45, 19, 2.2, '#4a9236');
      flat(c, circ(c, 48.4, 30.4, 1.8), '#c9a26b', '#5a3a1a', 0.7);
      return true;
    }
    case 'forgeGoggles': {
      const strap = tone('#4a3428');
      cel(c, () => { c.moveTo(38.2, 36.5); c.quadraticCurveTo(64, 25, 89.8, 36.5); c.lineTo(90, 42); c.quadraticCurveTo(64, 30.5, 38, 42); c.closePath(); }, strap, { dx: 0, dy: 1, lw: 1 });
      for (const x of [42, 86]) flat(c, circ(c, x, 39, 1.1), '#e8b860', '#6a4210', 0.6);
      const rim = tone('#8a8f98');
      c.save(); c.translate(64, 30); c.rotate(-0.08);
      for (const x of [-9.6, 9.6]) {
        cel(c, circ(c, x, 0, 7.8), rim, { dx: 1, dy: 1, lw: 1.2 });
        const g = c.createRadialGradient(x - 2, -2, 0.5, x, 0, 6);
        g.addColorStop(0, '#fff0b0'); g.addColorStop(0.45, mix(p.look.outfit2, '#ffd080', 0.3)); g.addColorStop(1, mix(p.look.outfit2, '#5a1a00', 0.45));
        flat(c, circ(c, x, 0, 5.2), g, '#3a2a20', 1);
        flat(c, ell(c, x - 2, -2.2, 1.8, 1.1, -0.5), rgba('#ffffff', 0.9));
        c.fillStyle = '#e4e8ee';
        for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + 0.4; c.beginPath(); c.arc(x + Math.cos(a) * 6.5, Math.sin(a) * 6.5, 0.7, 0, TAU); c.fill(); }
      }
      flat(c, () => rrect(c, -3, -2, 6, 3.6, 1), rim.base, rim.line, 0.8);
      c.restore();
      return true;
    }
    case 'cottonBonnet': {
      const w = tone('#fffaf6');
      const lace = mix('#ffffff', INK, 0.4);
      for (let i = 0; i <= 10; i++) { const a = Math.PI * (1.03 + i * 0.094); flat(c, circ(c, 64 + Math.cos(a) * 23, 54 + Math.sin(a) * 27.6, 2.1), '#ffffff', lace, 0.7); }
      const band = () => { c.moveTo(35.5, 55); c.bezierCurveTo(33, 25, 50, 16, 64, 16); c.bezierCurveTo(78, 16, 95, 25, 92.5, 55); c.lineTo(86.5, 54); c.bezierCurveTo(87, 35, 77, 26, 64, 26); c.bezierCurveTo(51, 26, 41, 35, 41.5, 54); c.closePath(); };
      cel(c, band, w, { dx: 1.2, dy: 0.6, lw: 1.2, hi: [52, 20, 6, 2] });
      const rib = () => { c.moveTo(38.4, 53); c.bezierCurveTo(36.6, 29, 51, 20.6, 64, 20.6); c.bezierCurveTo(77, 20.6, 91.4, 29, 89.6, 53); };
      line(c, p.o1.line, 3.4, rib); line(c, p.o1.base, 2.2, rib);
      const ties = () => { c.moveTo(39, 54); c.quadraticCurveTo(43, 68, 58, 72); c.moveTo(89, 54); c.quadraticCurveTo(85, 68, 70, 72); };
      line(c, p.o1.line, 3.2, ties); line(c, p.o1.base, 2.1, ties);
      bow(c, 64, 72, tone(p.look.furShade), 1);
      cel(c, () => fluffPath(c, 64, 16.5, 4.8, 8, 0.2), w, { dx: 0.6, dy: 0.6, lw: 1 });
      return true;
    }
    case 'archerCap': {
      const t = p.o1;
      const tip = () => { c.moveTo(70, 19); c.bezierCurveTo(84, 13, 97, 19, 100, 34); c.quadraticCurveTo(96.5, 31.5, 93.5, 32.5); c.bezierCurveTo(90, 25, 83, 23.5, 76, 25.5); c.closePath(); };
      cel(c, tip, t, { dx: 0.8, dy: 1, lw: 1.1 });
      const dome = () => { c.moveTo(39.5, 37); c.bezierCurveTo(38, 22, 52, 17.5, 64, 17.5); c.bezierCurveTo(78, 17.5, 90, 23, 88.5, 37); c.quadraticCurveTo(64, 32, 39.5, 37); c.closePath(); };
      cel(c, dome, t, { dx: 2, dy: 0.5, lw: 1.2, hi: [53, 23, 6, 2.6] });
      cel(c, () => { c.moveTo(38.5, 35); c.quadraticCurveTo(64, 29.5, 89.5, 35); c.lineTo(90, 40); c.quadraticCurveTo(64, 34.5, 38, 40); c.closePath(); }, p.o2, { dx: 0, dy: 1, lw: 1.1 });
      const bx = 99, by = 38.5;
      line(c, mix(p.look.outfit2, INK, 0.5), 0.9, () => { c.moveTo(99.5, 33); c.lineTo(bx, by - 3); });
      cel(c, circ(c, bx, by, 4.4), tone(p.look.outfit2), { dx: 1, dy: 1, lw: 1.1, hi: [bx - 1.5, by - 1.7, 1.5, 1] });
      line(c, mix(p.look.outfit2, INK, 0.65), 1, () => { c.moveTo(bx - 3.3, by + 0.8); c.lineTo(bx + 3.3, by + 0.8); });
      flat(c, circ(c, bx, by + 2.4, 0.9), mix(p.look.outfit2, INK, 0.75));
      return true;
    }
    case 'beeHat': {
      const hat = tone('#f6ecd2');
      cel(c, ell(c, 64, 32.5, 32, 6.4), hat, { dx: 0, dy: -1.2, lw: 1.2 });
      const crown = () => { c.moveTo(47, 32); c.bezierCurveTo(46, 15.5, 82, 15.5, 81, 32); c.quadraticCurveTo(64, 35, 47, 32); c.closePath(); };
      cel(c, crown, hat, { dx: 1.6, dy: 0.4, lw: 1.2, hi: [55, 23, 5, 2] });
      clipTo(c, crown, () => { flat(c, () => c.rect(40, 26, 50, 5.4), p.o2.base); flat(c, () => c.rect(40, 27.9, 50, 1.6), '#ffc94a'); });
      // ears through holes in the crown
      for (const s of [-1, 1]) flat(c, ell(c, 64 + s * 8.6, 23.6, 5.2, 2.1, s * 0.2), mix(hat.base, INK, 0.55));
      drawEar(p, 55.4, 24.5, -0.2, 21, 11.5); drawEar(p, 72.6, 24.5, 0.2, 21, 11.5);
      for (const s of [-1, 1]) cel(c, () => { c.ellipse(64 + s * 8.7, 25.2, 6.6, 2.6, s * 0.2, 0, Math.PI); c.closePath(); }, hat, { dx: 0, dy: 0.5, lw: 1 });
      return true;
    }
    case 'knightHelm': {
      const st = tone(mix(p.look.outfit, '#d8e0ea', 0.4));
      const helm = () => {
        c.moveTo(34, 64); c.bezierCurveTo(30, 30, 45, 15, 64, 15); c.bezierCurveTo(83, 15, 98, 30, 94, 64);
        c.quadraticCurveTo(93, 70.5, 86, 71);
        c.bezierCurveTo(85.5, 56, 86, 40, 79, 36.5); c.quadraticCurveTo(64, 31, 49, 36.5); c.bezierCurveTo(42, 40, 42.5, 56, 42, 71);
        c.quadraticCurveTo(35, 70.5, 34, 64); c.closePath();
      };
      cel(c, helm, st, { dx: 2.2, dy: 0.6, lw: 1.3, hi: [48, 25, 6, 3.4] });
      line(c, st.shade, 1, () => { c.moveTo(64, 16); c.lineTo(64, 32); });
      const edge = () => { c.moveTo(86, 70.5); c.bezierCurveTo(85.5, 56, 86, 40, 79, 36.5); c.quadraticCurveTo(64, 31, 49, 36.5); c.bezierCurveTo(42, 40, 42.5, 56, 42, 70.5); };
      line(c, GOLD.line, 3.2, edge); line(c, GOLD.base, 2, edge);
      for (const [x, y] of [[38, 47], [38.4, 58], [90, 47], [89.6, 58]]) flat(c, circ(c, x, y, 1.15), '#eef2f8', st.line, 0.6);
      line(c, st.deep, 1, () => { for (const y of [51, 54, 57]) { c.moveTo(35.5, y); c.lineTo(39, y - 0.4); c.moveTo(92.5, y); c.lineTo(89, y - 0.4); } });
      // plume: a thick horsehair crest arching from the top back to the right
      const red = tone(p.look.outfit2);
      const bz = (t: number): Pt => { const u = 1 - t; return [u * u * u * 63 + 3 * u * u * t * 60 + 3 * u * t * t * 88 + t * t * t * 101, u * u * u * 17 + 3 * u * u * t * 4 + 3 * u * t * t * 2 + t * t * t * 24]; };
      const N = 24, top: Pt[] = [], bot: Pt[] = [];
      for (let i = 0; i <= N; i++) {
        const t = i / N, [x, y] = bz(t), [xa, ya] = bz(Math.max(0, t - 0.01)), [xb, yb] = bz(Math.min(1, t + 0.01));
        const L = Math.hypot(xb - xa, yb - ya) || 1, nx = (yb - ya) / L, ny = -(xb - xa) / L;
        const w = 5.6 * (1 - t) ** 0.7 + 0.6 + Math.sin(t * Math.PI) * 1.6;
        top.push([x + nx * w, y + ny * w]); bot.push([x - nx * w * 0.8, y - ny * w * 0.8]);
      }
      const plume = () => { c.moveTo(top[0][0], top[0][1]); for (const q of top) c.lineTo(q[0], q[1]); for (let i = bot.length - 1; i >= 0; i--) c.lineTo(bot[i][0], bot[i][1]); c.closePath(); };
      cel(c, plume, red, { dx: 0.4, dy: 1.6, lw: 1.1, hi: [62, 4, 2.2, 4] });
      line(c, red.shade, 0.7, () => { for (const t of [0.2, 0.36, 0.52, 0.68, 0.84]) { const [x, y] = bz(t), [x2, y2] = bz(t + 0.12); c.moveTo(x, y + 1); c.quadraticCurveTo((x + x2) / 2, (y + y2) / 2 - 1.2, x2, y2 + 1.2); } });
      cel(c, () => rrect(c, 59.5, 13.5, 8, 4.8, 1.3), GOLD, { dx: 0, dy: 0.6, lw: 0.9 });
      // ear slots + ears
      for (const s of [-1, 1]) flat(c, ell(c, 64 + s * 10, 22, 5.8, 2.2, s * 0.25), mix(st.base, INK, 0.6));
      drawEar(p, 54, 23, -0.24, 22, 12); drawEar(p, 74, 23, 0.24, 22, 12);
      for (const s of [-1, 1]) cel(c, () => { c.ellipse(64 + s * 10, 23.6, 6.8, 2.7, s * 0.25, 0, Math.PI); c.closePath(); }, st, { dx: 0, dy: 0.5, lw: 1 });
      return true;
    }
    case 'moonVeil': {
      const circlet = () => { c.moveTo(38.6, 38.5); c.quadraticCurveTo(64, 26, 89.4, 38.5); };
      line(c, '#4a5070', 2.8, circlet); line(c, '#dfe6f4', 1.5, circlet);
      glow(c, 64, 33.5, 9, '#fff2b0', 0.65);
      flat(c, () => crescentPath(c, 64, 34, 4.8, -Math.PI * 0.75), GOLD.base, GOLD.line, 0.9);
      drawNose(p);
      const v = () => { c.moveTo(41.5, 57.5); c.quadraticCurveTo(64, 63.3, 86.5, 57.5); c.quadraticCurveTo(86.5, 66, 78, 71); c.quadraticCurveTo(64, 77.5, 50, 71); c.quadraticCurveTo(41.5, 66, 41.5, 57.5); c.closePath(); };
      flat(c, v, rgba(p.look.outfit2, 0.82));
      clipTo(c, v, () => line(c, rgba('#ffffff', 0.55), 0.8, () => { for (const x of [52, 60, 68, 76]) { c.moveTo(x, 58); c.quadraticCurveTo(x + 1, 66, x - 1, 76); } }));
      line(c, mix(p.look.outfit2, INK, 0.45), 0.9, v);
      for (let i = 0; i < 7; i++) { const t = i / 6, x = 47 + t * 34, y = 70.5 + Math.sin(t * Math.PI) * 5.6; flat(c, circ(c, x, y, 0.9), GOLD.base); }
      line(c, rgba('#dfe6f4', 0.9), 0.7, () => { c.moveTo(41.5, 57.5); c.lineTo(39.5, 41); c.moveTo(86.5, 57.5); c.lineTo(88.5, 41); });
      return true;
    }
    case 'featherCap': {
      c.save(); c.translate(80, 27); c.rotate(0.72);
      const fe = () => { c.moveTo(0, 0); c.bezierCurveTo(-5.5, -10, -4.5, -25, 2, -36); c.bezierCurveTo(7, -25, 7, -10, 0, 0); c.closePath(); };
      cel(c, fe, tone('#ffffff'), { dx: -0.6, dy: 0, lw: 1 });
      clipTo(c, fe, () => { c.fillStyle = '#8fd3ff'; c.fillRect(-8, -40, 16, 13); c.fillStyle = rgba('#8fd3ff', 0.5); c.fillRect(-8, -27, 16, 3); });
      line(c, rgba('#6a9ac0', 0.9), 0.7, () => { c.moveTo(0, -1); c.quadraticCurveTo(1.6, -18, 2, -34); for (const y of [-8, -14, -20, -26]) { c.moveTo(1, y); c.lineTo(-3.4, y + 3); c.moveTo(1.4, y); c.lineTo(5.2, y + 3); } });
      c.restore();
      const t = p.o1;
      const cap = () => { c.moveTo(38.5, 37); c.bezierCurveTo(40, 22, 50, 14, 62, 14.5); c.bezierCurveTo(76, 15, 88, 24, 90, 35); c.quadraticCurveTo(64, 31, 38.5, 37); c.closePath(); };
      cel(c, cap, t, { dx: 2, dy: 0.5, lw: 1.2, hi: [52, 21, 6, 2.6] });
      const brim = () => { c.moveTo(31.5, 40.5); c.quadraticCurveTo(60, 29, 91.5, 34.5); c.lineTo(91, 38.5); c.quadraticCurveTo(62, 34.5, 31.5, 40.5); c.closePath(); };
      cel(c, brim, tone(mix(p.look.outfit, '#0a2a24', 0.25)), { dx: 0, dy: 1, lw: 1.1 });
      line(c, GOLD.base, 1.2, () => { c.moveTo(33, 39.6); c.quadraticCurveTo(60, 29.8, 90.6, 35.4); });
      cel(c, circ(c, 80.5, 30, 2.6), GOLD, { dx: 0.4, dy: 0.4, lw: 0.9 });
      flat(c, circ(c, 80.5, 30, 1.3), '#8fd3ff');
      return true;
    }
    case 'queenCrown': {
      glow(c, 64, 12, 13, '#fff4c0', 0.75);
      const path = () => { c.moveTo(50, 31); c.lineTo(48.5, 19.5); c.lineTo(54.5, 24.5); c.lineTo(57.5, 16); c.lineTo(61.5, 23); c.lineTo(66.5, 23); c.lineTo(70.5, 16); c.lineTo(73.5, 24.5); c.lineTo(79.5, 19.5); c.lineTo(78, 31); c.quadraticCurveTo(64, 28.5, 50, 31); c.closePath(); };
      cel(c, path, GOLD, { dx: 1.2, dy: 0, lw: 1.1, hi: [54, 27, 2, 3] });
      line(c, GOLD.line, 0.8, () => { c.moveTo(50, 27.6); c.quadraticCurveTo(64, 25, 78, 27.6); });
      for (const [x, y] of [[48.5, 19.5], [57.5, 16], [70.5, 16], [79.5, 19.5]]) flat(c, circ(c, x, y, 1.5), '#fffaf0', GOLD.line, 0.6);
      for (const [x, col] of [[56, '#b9a0f0'], [64, '#8fd3ff'], [72, '#b9a0f0']] as [number, string][]) flat(c, circ(c, x, 29.4, 1.5), col, GOLD.line, 0.6);
      flat(c, () => crescentPath(c, 64, 13.5, 7.6, -Math.PI * 0.5), '#ffe79a', GOLD.line, 1.1);
      flat(c, ell(c, 59.6, 15, 1.2, 2.2, 0.5), rgba('#ffffff', 0.8));
      flat(c, () => starPath(c, 64, 10.4, 5, 2.6, 1.1), '#fffbe0', GOLD.line, 0.5);
      return true;
    }
    default: return false;
  }
}

// ---------------------------------------------------------------- v0.6 props
function poseV6(p: P): Pose | null {
  switch (p.look.prop) {
    case 'pitchfork': return { L: [SL, [41, 84], [41, 74]], R: [SR, [86, 91], [83, 103.5]] };
    case 'shortSword': return { L: [SL, [45, 85], [50, 92]], R: [SR, [86, 84], [90, 92]] };
    case 'hammer': return { L: [SL, [44, 85], [47, 93]], R: [SR, [89, 77], [99, 79]] };
    case 'yarn': return { L: [SL, [42, 84], [45, 89]], R: [SR, [86, 84], [83, 89]] };
    case 'crossbow': return { L: [SL, [47, 88], [56, 93]], R: [SR, [85, 87], [81, 93]], pawsOver: true };
    case 'honeyDipper': return { L: [SL, [43, 87], [47, 99]], R: [SR, [86, 70], [89.5, 62]] };
    case 'towerShield': return { L: [SL, [44, 84], [40, 92]], R: [SR, [85, 84], [84, 93]] };
    case 'twinBlades': return { L: [SL, [42, 83], [37, 92]], R: [SR, [86, 83], [91, 92]] };
    case 'longbow': return { L: [SL, [45, 85], [48, 93]], R: [SR, [91, 76], [104, 72]] };
    case 'moonScepter': return { L: [SL, [46, 85], [50, 93]], R: [SR, [86, 82], [91, 87]] };
    default: return null;
  }
}

function propBackV6(p: P): boolean {
  const c = p.c;
  switch (p.look.prop) {
    case 'pitchfork': {
      const A: Pt = [106, 120], B: Pt = [24, 62];
      const L = Math.hypot(B[0] - A[0], B[1] - A[1]);
      const u: Pt = [(B[0] - A[0]) / L, (B[1] - A[1]) / L], n: Pt = [-u[1], u[0]];
      const at = (t: number, k: number): Pt => [B[0] + u[0] * t + n[0] * k, B[1] + u[1] * t + n[1] * k];
      capsule(c, [A, at(-L / 2, 0), B], 3.8, WOOD.base, WOOD.line, 1.1);
      for (const k of [-6.5, 0, 6.5]) capsule(c, [at(0, k * 0.85), at(10, k), at(20, k * 1.04)], 2.3, STEEL.base, STEEL.line, 0.9);
      capsule(c, [at(0.5, -7.6), at(-3, 0), at(0.5, 7.6)], 3, STEEL.base, STEEL.line, 1);
      capsule(c, [at(-7, 0), at(-4, 0), at(-1, 0)], 4.6, STEEL.light, STEEL.line, 1);
      return true;
    }
    case 'shortSword': {
      c.save(); c.translate(90, 92); c.rotate(0.62);
      capsule(c, [[0, 1], [0, 5], [0, 9]], 3, '#6a4428', '#3a2214', 0.9);
      flat(c, circ(c, 0, 10.5, 2), '#c9a26b', '#5a3a1a', 0.8);
      const g = c.createLinearGradient(-2.5, 0, 2.5, 0); g.addColorStop(0, '#f4f8fc'); g.addColorStop(1, '#8a96a8');
      flat(c, () => { c.moveTo(-2.5, -1.5); c.lineTo(-2.7, -19); c.lineTo(0, -25); c.lineTo(2.7, -19); c.lineTo(2.5, -1.5); c.closePath(); }, g, '#3a4250', 1);
      line(c, rgba('#ffffff', 0.85), 0.7, () => { c.moveTo(-0.8, -3); c.lineTo(-0.8, -19); });
      cel(c, () => rrect(c, -6.2, -2.8, 12.4, 3.2, 1.3), tone('#c9a26b'), { dx: 0, dy: 0.6, lw: 0.9 });
      c.restore();
      return true;
    }
    case 'hammer': {
      capsule(c, [[99, 104], [99, 88], [99, 69]], 4, WOOD.base, WOOD.line, 1.1);
      const iron = tone('#8d939e');
      cel(c, () => rrect(c, 86, 101.5, 26, 15.5, 2.6), iron, { dx: 1.6, dy: 1.4, lw: 1.3, hi: [91.5, 104.6, 4, 1.4] });
      for (const x of [85, 108.5]) cel(c, () => rrect(c, x, 100.3, 4.5, 18, 1.6), tone('#6d727c'), { dx: 0.6, dy: 0.8, lw: 1 });
      flat(c, () => rrect(c, 96, 101.5, 6, 15.5, 1), p.o2.base, p.o2.line, 0.9);
      return true;
    }
    case 'honeyDipper': {
      capsule(c, [[89.5, 67], [92, 57], [94.5, 47]], 2.6, '#e8c08a', '#7a5228', 0.9);
      glow(c, 96, 40, 13, '#ffd060', 0.55);
      c.save(); c.translate(96, 40); c.rotate(0.25);
      const hn = tone('#f0a830');
      cel(c, ell(c, 0, 0, 5.4, 7), hn, { dx: 1, dy: 1, lw: 1.1, hi: [-1.8, -2.6, 1.6, 2] });
      line(c, hn.shade, 1, () => { for (const y of [-3.5, 0, 3.5]) { c.moveTo(-5, y); c.quadraticCurveTo(0, y + 1.6, 5, y); } });
      flat(c, () => { c.moveTo(-1.8, 5.5); c.quadraticCurveTo(-2.2, 9, 0, 12.8); c.quadraticCurveTo(2.4, 9, 1.9, 5.5); c.closePath(); }, '#ffc030', '#a8640c', 0.8);
      c.restore();
      return true;
    }
    case 'longbow': {
      const wood = tone('#f6f8fc');
      line(c, '#eef4ff', 0.9, () => { c.moveTo(95, 22); c.lineTo(95, 121); });
      capsule(c, [[95, 22], [114, 71.5], [95, 121]], 3.8, wood.base, wood.line, 1.1);
      line(c, GOLD.base, 1.2, () => { c.moveTo(97, 28); c.quadraticCurveTo(106, 46, 104.2, 64); c.moveTo(104.2, 79); c.quadraticCurveTo(106, 97, 97, 115); });
      for (const [x, y, s] of [[95, 22, -1], [95, 121, 1]] as [number, number, number][]) {
        leaf(c, x, y, x - 6, y + s * 6, 2.2, '#f0c24a');
        leaf(c, x, y, x + 2, y - s * 6.5, 1.8, '#f0c24a');
        flat(c, circ(c, x, y, 1.8), GOLD.base, GOLD.line, 0.7);
      }
      cel(c, () => rrect(c, 101.4, 64, 6.4, 15, 2.4), tone(p.look.outfit), { dx: 0.6, dy: 0, lw: 0.9 });
      flat(c, circ(c, 104.6, 62.6, 2.2), '#8fd3ff', GOLD.line, 0.9);
      return true;
    }
    case 'moonScepter': {
      capsule(c, [[88, 119], [90.5, 86], [93.5, 54]], 3.2, GOLD.base, GOLD.line, 1);
      flat(c, circ(c, 89.2, 104, 2.6), GOLD.base, GOLD.line, 0.8);
      glow(c, 95, 40, 22, '#fff2b8', 0.8);
      cel(c, ell(c, 93.6, 54.5, 4.4, 2.6), GOLD, { dx: 0, dy: 0.6, lw: 0.9 });
      const og = c.createRadialGradient(93.6, 36, 0.5, 95, 38, 5);
      og.addColorStop(0, '#ffffff'); og.addColorStop(1, '#c8b8f0');
      flat(c, circ(c, 95, 38.5, 4.4), og, '#7a6ab0', 0.9);
      flat(c, () => crescentPath(c, 95, 42, 10, -Math.PI / 2), '#ffe9a0', GOLD.line, 1.2);
      flat(c, ell(c, 87.6, 42, 1.2, 3, 0.2), rgba('#ffffff', 0.85));
      flat(c, () => starPath(c, 95, 25, 4, 3.4, 1.2), '#fffbe0', GOLD.line, 0.6);
      bow(c, 93.5, 58.5, tone('#c4b0ee'), 0.7);
      return true;
    }
    case 'twinBlades': {
      for (const s of [-1, 1]) {
        c.save(); c.translate(64 + s * 27, 92); c.scale(s, 1);
        line(c, p.look.outfit2, 1.2, () => { c.moveTo(0, 10.5); c.quadraticCurveTo(-3, 15, -1, 19.5); });
        capsule(c, [[0, 0], [0, 4], [0, 8.5]], 3, '#2a2e4a', '#101224', 0.9);
        flat(c, circ(c, 0, 10, 1.8), GOLD.base, GOLD.line, 0.7);
        const blade = () => { c.moveTo(-2.5, -3); c.bezierCurveTo(-2.8, -16, 6, -26, 23, -31.5); c.bezierCurveTo(11.5, -22, 4.6, -14, 2.6, -3); c.closePath(); };
        const g = c.createLinearGradient(0, 0, 18, -26); g.addColorStop(0, '#eef2ff'); g.addColorStop(1, '#93a2d8');
        flat(c, blade, g, '#2a3050', 1);
        line(c, rgba('#ffffff', 0.9), 0.7, () => { c.moveTo(-1.1, -5); c.bezierCurveTo(-1.1, -15, 6, -23.5, 19, -29); });
        cel(c, () => rrect(c, -5.4, -4.2, 10.8, 2.8, 1.2), GOLD, { dx: 0, dy: 0.5, lw: 0.9 });
        c.restore();
      }
      return true;
    }
    case 'yarn': case 'crossbow': case 'towerShield': return true;
    default: return false;
  }
}

function propFrontV6(p: P): boolean {
  const c = p.c;
  switch (p.look.prop) {
    case 'yarn': {
      const yt = tone('#f070b0');
      line(c, yt.base, 1.1, () => { c.moveTo(35, 106); c.bezierCurveTo(40, 100, 37, 95, 44, 92.5); });
      cel(c, circ(c, 30, 112.5, 8.6), yt, { dx: 1.2, dy: 1.2, lw: 1.2, hi: [27, 109, 2.6, 1.8] });
      clipTo(c, circ(c, 30, 112.5, 8.6), () => line(c, yt.shade, 0.9, () => { for (const k of [-4, 0, 4]) { c.moveTo(30 + k - 9, 104); c.quadraticCurveTo(30 + k + 4, 112, 30 + k - 2, 122); } c.moveTo(21, 110); c.quadraticCurveTo(30, 116, 39, 109); }));
      for (const [x0, y0, x1, y1] of [[25, 103, 33, 119], [36, 103, 27, 119]]) { line(c, '#7a5228', 2.4, () => { c.moveTo(x0, y0); c.lineTo(x1, y1); }); line(c, '#e8c08a', 1.3, () => { c.moveTo(x0, y0); c.lineTo(x1, y1); }); flat(c, circ(c, x0, y0, 1.6), '#ffd0e8', '#7a5228', 0.7); }
      glow(c, 64, 89, 17, '#e8d0ff', 0.55);
      const str = () => {
        c.moveTo(45, 85.5); c.lineTo(83, 92.5); c.moveTo(45, 92.5); c.lineTo(83, 85.5);
        c.moveTo(45, 85.5); c.quadraticCurveTo(64, 82, 83, 85.5); c.moveTo(45, 92.5); c.quadraticCurveTo(64, 96, 83, 92.5);
        c.moveTo(54, 89); c.lineTo(64, 84.2); c.lineTo(74, 89); c.lineTo(64, 93.8); c.closePath();
      };
      line(c, rgba('#ffffff', 0.9), 2.2, str);
      line(c, yt.base, 1.1, str);
      return true;
    }
    case 'crossbow': {
      c.save(); c.translate(78, 89.5);
      const wood = tone('#9a6a3a');
      line(c, '#f4ead0', 0.9, () => { c.moveTo(15, -14); c.lineTo(5, -2.5); c.lineTo(15, 14); });
      cel(c, () => { c.moveTo(-29, -3.5); c.lineTo(21, -2.6); c.lineTo(21, 2.4); c.lineTo(-17, 3); c.quadraticCurveTo(-23, 7.5, -29.5, 5); c.closePath(); }, wood, { dx: 0, dy: 1, lw: 1.1 });
      capsule(c, [[15, -15], [26, 0], [15, 15]], 3, STEEL.base, STEEL.line, 1);
      capsule(c, [[3, -4.2], [18, -4.2], [31, -4.2]], 1.5, '#e8d2a8', '#6a4a2a', 0.8);
      flat(c, () => { c.moveTo(37.5, -4.2); c.lineTo(30.5, -7.6); c.lineTo(32, -4.2); c.lineTo(30.5, -0.8); c.closePath(); }, STEEL.base, STEEL.line, 0.9);
      for (const s of [-1, 1]) flat(c, () => { c.moveTo(3.5, -4.2); c.lineTo(8, -4.2 + s * 3.2); c.lineTo(10, -4.2 + s * 2.8); c.lineTo(7, -4.2); c.closePath(); }, p.o2.base, p.o2.line, 0.7);
      line(c, '#6a4a2a', 0.8, () => { c.moveTo(-6, 2.6); c.lineTo(-6, 5.2); });
      cel(c, circ(c, -6, 7.4, 2.6), tone(p.look.outfit2), { dx: 0.5, dy: 0.5, lw: 0.9 });
      c.restore();
      return true;
    }
    case 'honeyDipper': {
      if (p.cos.honeyPot) {
        const pot = tone('#c8783a');
        cel(c, () => { c.moveTo(32.5, 95); c.bezierCurveTo(27, 99, 28.5, 111, 39.5, 111.5); c.bezierCurveTo(50.5, 111, 52, 99, 46.5, 95); c.closePath(); }, pot, { dx: 1.2, dy: 1, lw: 1.1, hi: [34.5, 100, 2, 3] });
        cel(c, ell(c, 39.5, 94.5, 8.2, 2.6), tone('#a85e28'), { dx: 0, dy: 0.6, lw: 1 });
        flat(c, () => { c.moveTo(32.5, 94.5); c.quadraticCurveTo(39.5, 97.5, 46.5, 94.5); c.lineTo(46, 96.4); c.quadraticCurveTo(44.6, 101.5, 43.3, 97.6); c.quadraticCurveTo(38, 99.2, 36, 97.6); c.quadraticCurveTo(35, 100.5, 33.8, 97.2); c.closePath(); }, '#ffc030', '#a8640c', 0.8);
        flat(c, () => rrect(c, 35, 101.5, 9, 6.2, 1.5), '#fff4dc', '#7a4a20', 0.8);
        line(c, '#c08a2a', 0.8, () => hexPath(c, 39.5, 104.6, 2));
        drawPaw(p, [47, 99]);
      }
      line(c, rgba('#6a5a40', 0.7), 0.7, () => { c.setLineDash([1.2, 1.8]); c.moveTo(100, 45); c.bezierCurveTo(104, 48, 112, 44, 108, 38); c.setLineDash([]); });
      bee(c, 108, 32.5);
      return true;
    }
    case 'towerShield': {
      const sh = () => { c.moveTo(18.5, 71); c.quadraticCurveTo(36.5, 62.5, 54.5, 71); c.lineTo(54.5, 108); c.quadraticCurveTo(53, 118, 36.5, 123.5); c.quadraticCurveTo(20, 118, 18.5, 108); c.closePath(); };
      cel(c, sh, STEEL, { dx: 1.6, dy: 1.4, lw: 1.4, hi: [24, 74, 2, 6] });
      const inner = () => { c.moveTo(22.5, 74); c.quadraticCurveTo(36.5, 67.4, 50.5, 74); c.lineTo(50.5, 107.5); c.quadraticCurveTo(49, 115, 36.5, 119.5); c.quadraticCurveTo(24, 115, 22.5, 107.5); c.closePath(); };
      cel(c, inner, p.o2, { dx: 1.6, dy: 1.6, lw: 1, hi: [28, 80, 2.4, 5] });
      clipTo(c, inner, () => line(c, GOLD.base, 2.6, inner));
      flat(c, () => { c.moveTo(26.5, 103); c.lineTo(33, 91); c.lineTo(36.5, 96.5); c.lineTo(41, 86.5); c.lineTo(47, 103); c.closePath(); }, GOLD.base, GOLD.line, 0.9);
      flat(c, () => { c.moveTo(38.6, 91.6); c.lineTo(41, 86.5); c.lineTo(43.2, 92.2); c.lineTo(41, 90.8); c.closePath(); }, '#fffaf0');
      for (let i = 0; i < 6; i++) { const y = 74 + i * 8; for (const x of [20.6, 52.4]) flat(c, circ(c, x, y, 0.9), '#eef2f8', STEEL.line, 0.5); }
      return true;
    }
    case 'pitchfork': case 'shortSword': case 'hammer': case 'twinBlades': case 'longbow': case 'moonScepter': return true;
    default: return false;
  }
}

// ---------------------------------------------------------------- assembly
function paint(p: P): void {
  const c = p.c;
  const pose = poseFor(p);
  const h = p.look.headgear;
  const hooded = h === 'leafHood';
  const earsInHat = h === 'beeHat' || h === 'knightHelm'; // drawn by the headgear itself
  const cy = p.cos.crouch ?? 0;
  const lean = p.cos.lean ?? 0;
  const up = (f: () => void) => {
    if (!cy && !lean) { f(); return; }
    c.save(); c.translate(0, cy);
    if (lean) { c.translate(64, 112); c.rotate(lean); c.translate(-64, -112); }
    f(); c.restore();
  };
  // back layer
  up(() => {
    drawCape(p);
    drawScarfTails(p);
    if (p.cos.quiver) drawQuiver(p);
    drawTail(p);
    if (!hooded && !earsInHat) drawEarsBack(p);
    drawHeadgearBack(p);
  });
  // body (legs and feet stay planted; a crouch only sinks the upper body)
  drawLegs(p);
  if (p.cos.outfit === 'gown') drawFeet(p);
  up(() => drawTorso(p));
  if (p.cos.outfit !== 'gown') drawFeet(p);
  up(() => {
    // head
    drawHead(p);
    if (p.cos.scarf) drawMuffler(p);
    if (p.cos.neckScarf) drawNeckScarf(p);
    if (p.cos.kerchief) drawKerchief(p);
    drawEarsFront(p);
    if (p.cos.glasses) drawGlasses(p);
    drawHeadgear(p);
    if (hooded) drawEarsBack(p);
    drawFlopFlap(p);
    // arms + props
    drawPropBack(p);
    drawArm(p, pose.L, !pose.pawsOver);
    drawArm(p, pose.R, !pose.pawsOver);
    drawShoulders(p);
    drawPropFront(p);
    if (pose.pawsOver) { drawPaw(p, pose.L[2]); drawPaw(p, pose.R[2]); }
  });
}

function drawMuffler(p: P): void {
  const c = p.c, t = p.o2;
  const path = () => { c.moveTo(43, 62); c.quadraticCurveTo(64, 57.5, 85, 62); c.quadraticCurveTo(87, 68, 84, 73); c.quadraticCurveTo(64, 77, 44, 73); c.quadraticCurveTo(41, 68, 43, 62); c.closePath(); };
  cel(c, path, t, { dx: 1.6, dy: 1, lw: 1.2, hi: [54, 63, 6, 1.4] });
  line(c, t.shade, 0.9, () => { c.moveTo(46, 67.5); c.quadraticCurveTo(64, 64.5, 82, 67.5); });
  drawNose(p);
}

function drawGlasses(p: P): void {
  const c = p.c;
  line(c, GOLD.line, 1.1, () => {
    c.moveTo(53.5 + 7.6, 52); c.arc(53.5, 52, 7.6, 0, TAU);
    c.moveTo(74.5 + 7.6, 52); c.arc(74.5, 52, 7.6, 0, TAU);
    c.moveTo(61.1, 51); c.quadraticCurveTo(64, 49.4, 66.9, 51);
  });
  line(c, GOLD.base, 0.6, () => { c.moveTo(53.5 + 7.6, 52); c.arc(53.5, 52, 7.6, 0, TAU); c.moveTo(74.5 + 7.6, 52); c.arc(74.5, 52, 7.6, 0, TAU); });
}

/** Legendary/unique flourish drawn after the sticker outline (never outlined itself). */
function flourish(c: Ctx, def: ChibiDef): void {
  const tier = def.rarity ? RARITIES.indexOf(def.rarity) : 0;
  if (tier < 4) return;
  const cos = COSTUMES[def.id];
  if (cos?.wind) { windCurl(c, 26, 108, 1, 1); windCurl(c, 30, 56, 0.8, 1); windCurl(c, 118, 120, 0.7, -1); }
  const pts: [number, number, number][] = def.id === 'chrono'
    ? [[30, 44, 3.2], [100, 26, 2.6], [22, 78, 2.2], [106, 92, 2.6]]
    : def.id === 'haneul' ? [[24, 34, 3.2], [16, 80, 2.4], [118, 98, 2.2], [46, 8, 2]]
    : def.id === 'dalqueen' ? [[26, 36, 3.2], [108, 22, 2.4], [18, 84, 2.4], [112, 104, 2.2]]
    : [[28, 40, 3.2], [104, 34, 2.6], [20, 82, 2.4], [108, 100, 2.2]];
  for (const [x, y, r] of pts) { glow(c, x, y, r * 3, '#fff0b0', 0.5); sparkle(c, x, y, r * 1.6, '#fff6d0', 0.95); }
}

/** Full-body chibi bunny, feet near bottom center. Draws into ctx at (0,0) with the given square size. */
export function drawChibi(ctx: Ctx, def: ChibiDef, size = 128): void {
  const k = size / 128;
  const tmp = makeCanvas(size, size);
  const t = tmp.getContext('2d')!;
  t.scale(k, k);
  t.lineJoin = 'round'; t.lineCap = 'round';
  paint(painter(t, def));
  const out = outlined(tmp, INK, Math.max(0.9, 1.05 * k), 0.95);
  const halo = COSTUMES[def.id]?.halo;
  if (halo) { ctx.save(); ctx.scale(k, k); glow(ctx, 64, 46, 50, halo, 0.75); ctx.restore(); }
  ctx.drawImage(out, 0, 0);
  ctx.save(); ctx.scale(k, k); flourish(ctx, def); ctx.restore();
}

/** Bust portrait on a warm rarity-tinted rounded card; face centered near (80,76). */
export function drawPortrait(ctx: Ctx, def: ChibiDef, size = 160): void {
  const k = size / 160;
  const rc = def.rarity ? numToHex(RARITY_COLOR[def.rarity]) : '#9aa0a6';
  ctx.save();
  ctx.scale(k, k);
  const bg = () => rrect(ctx, 2, 2, 156, 156, 22);
  clipTo(ctx, bg, () => {
    const g = ctx.createRadialGradient(80, 66, 8, 80, 84, 116);
    g.addColorStop(0, mix(rc, '#fff8e8', 0.82));
    g.addColorStop(0.55, mix(rc, '#fff1d8', 0.45));
    g.addColorStop(1, mix(rc, '#5a3424', 0.3));
    ctx.fillStyle = g; ctx.fillRect(0, 0, 160, 160);
    // soft storybook bokeh + tiny clover/sparkle confetti
    for (const [x, y, r] of [[24, 30, 16], [140, 40, 12], [132, 126, 18], [20, 122, 12]] as [number, number, number][]) {
      ctx.fillStyle = rgba('#ffffff', 0.16); ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
    }
    for (const [x, y, r] of [[22, 28, 4.6], [140, 34, 3.8], [132, 118, 3.2], [26, 110, 3], [148, 76, 2.4], [12, 70, 2.2]] as [number, number, number][]) sparkle(ctx, x, y, r, '#ffffff', 0.8);
  });

  const s = 1.75;
  const fig = makeCanvas(160, 160);
  const f = fig.getContext('2d')!;
  // unit-space face center (64,55) → (80,76); a crouching bunny's face sits lower, so follow it
  const cy = (COSTUMES[def.id] ?? BY_HEADGEAR[def.look.headgear])?.crouch ?? 0;
  f.translate(80 - 64 * s, 76 - (55 + cy) * s);
  f.scale(s, s);
  f.lineJoin = 'round'; f.lineCap = 'round';
  paint(painter(f, def));
  const fo = outlined(fig, INK, 1.6, 0.95);
  const halo = COSTUMES[def.id]?.halo;
  clipTo(ctx, bg, () => {
    if (halo) glow(ctx, 80, 76 - 9 * s, 50 * s, halo, 0.8);
    ctx.drawImage(fo, 0, 0);
    const fade = ctx.createLinearGradient(0, 126, 0, 160);
    fade.addColorStop(0, rgba(mix(rc, '#3a2216', 0.5), 0));
    fade.addColorStop(1, rgba(mix(rc, '#3a2216', 0.5), 0.5));
    ctx.fillStyle = fade; ctx.fillRect(0, 126, 160, 34);
  });
  ctx.beginPath(); bg();
  ctx.strokeStyle = rgba('#fff8e8', 0.6); ctx.lineWidth = 2; ctx.stroke();
  ctx.restore();
}
