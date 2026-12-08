// Shared cream bunny (all 20 units use this body) + per-job costume parts — v2 "동글동글" pass:
// one big soft head sitting low on a pudgy egg body (no neck: the head overlaps the body by ~9 px and its
// lower outline fades out, so head + body read as one mochi), stubby round nubs for arms and feet,
// soft rounded leaf ears, tiny wide-set dot eyes, watercolor washes, thin slightly broken outline.
// Authored in rig px, facing RIGHT, ground at y = 0, light from the upper right.
import {
  type PartArt, type Ctx, FUR, FUR_BACK, FUR_SHADE, FUR_LIGHT, EAR_IN, BLUSH, EYE, LINE, OUT,
  wash, blot, ellipseP, limbP, ink, mix, rgba, grain, outline,
} from './paint';

/** Slingshot art scale (the band tips in characters.ts use the same factor). */
export const SLING_S = 0.95;

/** Joint positions (absolute rig px, rest pose). Bones store them relative to their parent. */
export const BJ = {
  body: [0, -2] as const,        // hips / squash pivot (bottom of the egg)
  neck: [2, -30] as const,       // head pivot (hidden inside the head/body overlap)
  earNear: [-5, -60] as const,   // ear bases (hidden under the head / headgear)
  earFar: [10, -61] as const,
  shNear: [-6, -24] as const,    // near shoulder nub (drawn in front of the body)
  shFar: [12, -25] as const,     // far shoulder nub (behind the body, peeks out in front)
  footNear: [-4, -5] as const,
  footFar: [9.5, -5] as const,
  tail: [-14, -12] as const,
  scarf: [-10, -28] as const,    // scarf tail root (behind the neck)
  ARM_LEN: 5.5,                  // shoulder → paw center (nub art hangs along +y)
};

export const HEAD_BOUNDS: [number, number, number, number] = [-26, -82, 32, -22];

// ---------------------------------------------------------------- shapes
export function bodyPath(): Path2D {
  // pudgy egg, slightly wider at the bottom
  const p = new Path2D();
  p.moveTo(1, -34);
  p.bezierCurveTo(11, -34, 17.5, -25, 17.5, -15);
  p.bezierCurveTo(17.5, -5, 11, -0.5, 1, -0.5);
  p.bezierCurveTo(-9.5, -0.5, -16.5, -5, -16.5, -15);
  p.bezierCurveTo(-16.5, -25, -9, -34, 1, -34);
  return p;
}
export function headPath(): Path2D {
  // big soft mochi: flatter top, full cheeks
  const p = new Path2D();
  p.moveTo(3, -64.5);
  p.bezierCurveTo(18, -64.5, 28, -56, 28, -44.5);
  p.bezierCurveTo(28, -33, 18, -25.5, 3, -25.5);
  p.bezierCurveTo(-12, -25.5, -22, -33, -22, -44.5);
  p.bezierCurveTo(-22, -56, -12, -64.5, 3, -64.5);
  return p;
}
/** Soft rounded leaf ear in local space: base at (0,0), round tip at (0,-len). */
function earPath(len: number, w: number): Path2D {
  const p = new Path2D();
  p.moveTo(-w * 0.36, 3);
  p.bezierCurveTo(-w * 0.62, -len * 0.35, -w * 0.62, -len * 0.92, 0, -len);
  p.bezierCurveTo(w * 0.62, -len * 0.92, w * 0.6, -len * 0.35, w * 0.36, 3);
  p.closePath();
  return p;
}

// ---------------------------------------------------------------- shared parts
export function sharedBunnyParts(): PartArt[] {
  return [
    {
      key: 'rb_body', bounds: [-21, -38, 22, 3], joint: [BJ.body[0], BJ.body[1]],
      draw(c) {
        const p = bodyPath();
        wash(c, p, FUR, { shade: FUR_SHADE, dir: [13, -32, -14, -1], shadeA: 0.6, light: [9, -26, 9], lightA: 0.3 });
        c.save(); c.clip(p); blot(c, ellipseP(5.5, -13, 8.5, 9), FUR_LIGHT, 0.8, 1.6); c.restore();
        grain(c, p, [-17, -34, 18, -1], 11, 0.04);
      },
    },
    {
      key: 'rb_head', bounds: HEAD_BOUNDS, joint: [BJ.neck[0], BJ.neck[1]],
      draw(c) {
        const p = headPath();
        outline(c, p, OUT, LINE);
        // fade the outline under the chin so head and body merge into one mochi (no neck line)
        c.save();
        c.globalCompositeOperation = 'destination-out';
        const fade = c.createRadialGradient(4, -24, 2, 4, -24, 15);
        fade.addColorStop(0, 'rgba(0,0,0,0.9)'); fade.addColorStop(0.6, 'rgba(0,0,0,0.6)'); fade.addColorStop(1, 'rgba(0,0,0,0)');
        c.fillStyle = fade; c.fillRect(-14, -36, 36, 14);
        c.restore();
        wash(c, p, FUR, { shade: FUR_SHADE, dir: [22, -62, -17, -28], shadeA: 0.5, light: [15, -55, 11], lightA: 0.45, lw: 0 });
        c.save(); c.clip(p); blot(c, ellipseP(8, -34, 13, 6), FUR_LIGHT, 0.55, 1.6); c.restore();
        grain(c, p, [-22, -64, 28, -26], 12, 0.04);
      },
    },
    nubArt('rb_arm_near', FUR),
    nubArt('rb_arm_far', FUR_BACK),
    {
      key: 'rb_foot_near', bounds: [-13, -10, 6, 2], joint: [BJ.footNear[0], BJ.footNear[1]],
      draw(c) {
        wash(c, ellipseP(-3.5, -3, 7, 4.3), FUR, { shade: FUR_SHADE, dir: [0, -7, -6, 1], shadeA: 0.45, light: [-1, -5, 3.5], lightA: 0.4, edge: 0.15 });
      },
    },
    {
      key: 'rb_foot_far', bounds: [2, -10, 18, 2], joint: [BJ.footFar[0], BJ.footFar[1]],
      draw(c) {
        wash(c, ellipseP(10, -3.4, 6.2, 3.9), FUR_BACK, { shade: FUR_SHADE, dir: [12, -7, 6, 0], shadeA: 0.55, edge: 0.15 });
      },
    },
    {
      key: 'rb_tail', bounds: [-26, -21, -9, -4], joint: [BJ.tail[0], BJ.tail[1]],
      draw(c) {
        const p = new Path2D();
        for (const [x, y, r] of [[-17.5, -12.5, 5.4], [-20, -14.5, 3.6], [-20, -10.2, 3.4], [-16, -16, 3.2]] as const) { p.moveTo(x + r, y); p.arc(x, y, r, 0, Math.PI * 2); }
        wash(c, p, FUR_LIGHT, { shade: FUR_SHADE, dir: [-15, -17, -21, -8], shadeA: 0.5, edge: 0.12 });
      },
    },
    ...faceArts(),
  ];
}

/** Stubby round arm nub: local, shoulder at (0,0), paw at (0, ARM_LEN). */
function nubArt(key: string, fur: string): PartArt {
  return {
    key, bounds: [-7, -6, 7, 12], joint: [0, 0],
    draw(c) {
      const p = limbP(0, -0.5, 0, BJ.ARM_LEN, 4.1, 4.5);
      wash(c, p, fur, { shade: FUR_SHADE, dir: [3, -1, -3, 9], shadeA: 0.45, light: [1.5, 1, 3], lightA: 0.35, edge: 0.12 });
    },
  };
}

/** Ears with a tiny accent tint at the tip; `fold` = the tip flops over (도토리). */
export function earArts(prefix: string, accent: string | null, fold: 'near' | null = null): PartArt[] {
  const mk = (key: string, near: boolean): PartArt => {
    const len = near ? 25 : 23.5, w = near ? 14 : 12.5;
    const folded = fold === 'near' && near;
    return {
      key, bounds: [-18, -30, 10, 6], joint: [0, 0],
      draw(c) {
        const base = near ? FUR : FUR_BACK;
        if (folded) {
          // lower half stands, the rounded upper half flops back and down
          const lo = new Path2D();
          lo.moveTo(-w * 0.36, 3); lo.bezierCurveTo(-w * 0.6, -5, -w * 0.55, -12, -2.5, -15);
          lo.bezierCurveTo(1.5, -16, 5, -13.5, w * 0.4, -9); lo.bezierCurveTo(w * 0.56, -4, w * 0.5, 0, w * 0.36, 3); lo.closePath();
          wash(c, lo, base, { shade: FUR_SHADE, dir: [4, -14, -4, 2], shadeA: 0.45 });
          c.save(); c.clip(lo); blot(c, ellipseP(0.5, -5, 2.6, 6.5), EAR_IN, 0.85, 1); c.restore();
          const fl = new Path2D();
          fl.moveTo(-5, -12.5); fl.bezierCurveTo(-7, -19, -15, -18.5, -16, -12);
          fl.bezierCurveTo(-16.5, -7.5, -12.5, -6, -10, -8.5);
          fl.bezierCurveTo(-7.5, -11, -3, -11, 3.5, -12.5); fl.closePath();
          wash(c, fl, mix(base, '#ffffff', 0.12), { shade: FUR_SHADE, dir: [-3, -18, -14, -8], shadeA: 0.5, light: [-7, -16, 4], lightA: 0.4 });
          if (accent) { c.save(); c.clip(fl); blot(c, ellipseP(-15, -10, 4.4, 4.4), accent, 0.45, 1.2); c.restore(); }
          return;
        }
        const p = earPath(len, w);
        wash(c, p, base, { shade: FUR_SHADE, dir: [w * 0.5, -len, -w * 0.5, 0], shadeA: 0.45, light: [2, -len * 0.7, 4.5], lightA: 0.35 });
        c.save(); c.clip(p);
        const inner = near ? ellipseP(0.6, -len * 0.45, w * 0.2, len * 0.33) : ellipseP(-2, -len * 0.45, w * 0.1, len * 0.28);
        blot(c, inner, EAR_IN, near ? 0.9 : 0.65, 1.1);
        if (accent) blot(c, ellipseP(0, -len + 1, w * 0.48, 5), accent, 0.42, 1.3);
        c.restore();
      },
    };
  };
  return [mk(`${prefix}_ear_near`, true), mk(`${prefix}_ear_far`, false)];
}

// ---------------------------------------------------------------- face (shared by every bunny)
const EYE_N: [number, number] = [-1.5, -41];   // near eye (wide-set, low)
const EYE_F: [number, number] = [17, -41.5];   // far eye
const MX = 8, MY = -37.2;                      // mouth

function blush(c: Ctx, a = 0.5) {
  blot(c, ellipseP(-5.5, -36.8, 4, 2.3), BLUSH, a, 1.1);
  blot(c, ellipseP(21.5, -37.2, 3.4, 2.1), BLUSH, a, 1.1);
}
function dotEye(c: Ctx, x: number, y: number, r = 1.95) {
  c.fillStyle = EYE; c.beginPath(); c.ellipse(x, y, r, r * 1.12, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = 'rgba(255,255,255,0.9)'; c.beginPath(); c.arc(x + 0.5, y - 0.7, 0.55, 0, Math.PI * 2); c.fill();
}
function tinyMouth(c: Ctx) {
  ink(c, k => { k.moveTo(MX - 1.6, MY - 0.3); k.quadraticCurveTo(MX - 0.8, MY + 0.9, MX, MY); k.quadraticCurveTo(MX + 0.8, MY + 0.9, MX + 1.6, MY - 0.3); }, 0.9, EYE);
}
function faceArt(key: string, draw: (c: Ctx) => void): PartArt {
  return { key, bounds: HEAD_BOUNDS, joint: [BJ.neck[0], BJ.neck[1]], draw };
}
function faceArts(): PartArt[] {
  const lines = (draw: (k: Ctx) => void, lw = 1.05) => (c: Ctx) => ink(c, draw, lw, EYE);
  return [
    faceArt('rb_face_neutral', c => { blush(c); dotEye(c, ...EYE_N); dotEye(c, EYE_F[0], EYE_F[1], 1.8); tinyMouth(c); }),
    faceArt('rb_face_blink', c => {
      blush(c);
      lines(k => { for (const [x, y] of [EYE_N, EYE_F]) { k.moveTo(x - 1.9, y + 0.1); k.quadraticCurveTo(x, y + 1.4, x + 1.9, y + 0.1); } })(c);
      tinyMouth(c);
    }),
    faceArt('rb_face_sleepy', c => {
      blush(c, 0.38);
      lines(k => { for (const [x, y] of [EYE_N, EYE_F]) { k.moveTo(x - 2, y + 0.6); k.lineTo(x + 2, y + 0.6); } })(c);
      c.fillStyle = rgba(EYE, 0.8); c.beginPath(); c.ellipse(MX, MY + 0.3, 0.9, 0.7, 0, 0, Math.PI * 2); c.fill();
    }),
    faceArt('rb_face_attack', c => {
      blush(c, 0.65);
      // ">_<" squeezed eyes
      lines(k => {
        k.moveTo(EYE_N[0] - 1.9, EYE_N[1] - 1.9); k.lineTo(EYE_N[0] + 1.5, EYE_N[1]); k.lineTo(EYE_N[0] - 1.9, EYE_N[1] + 1.8);
        k.moveTo(EYE_F[0] + 1.8, EYE_F[1] - 1.8); k.lineTo(EYE_F[0] - 1.5, EYE_F[1]); k.lineTo(EYE_F[0] + 1.8, EYE_F[1] + 1.7);
      }, 1.2)(c);
      const m = new Path2D(); m.moveTo(MX - 1.8, MY - 0.5); m.lineTo(MX + 1.8, MY - 0.5); m.quadraticCurveTo(MX, MY + 2.4, MX - 1.8, MY - 0.5);
      c.fillStyle = '#9a4a4a'; c.fill(m);
    }),
    faceArt('rb_face_cast', c => {
      blush(c, 0.65);
      lines(k => { for (const [x, y] of [EYE_N, EYE_F]) { k.moveTo(x - 1.9, y + 0.8); k.quadraticCurveTo(x, y - 2, x + 1.9, y + 0.8); } }, 1.15)(c);
      const m = new Path2D(); m.moveTo(MX - 2, MY - 0.6); m.quadraticCurveTo(MX, MY + 2.8, MX + 2, MY - 0.6); m.closePath();
      c.fillStyle = '#a65050'; c.fill(m);
    }),
    faceArt('rb_face_hurt', c => {
      blush(c, 0.7);
      lines(k => { for (const [x, y] of [EYE_N, EYE_F]) { k.moveTo(x - 2, y + 0.3); k.quadraticCurveTo(x, y - 1.6, x + 2, y + 0.3); } }, 1.15)(c);
      for (const [x, y] of [EYE_N, EYE_F]) {
        const t = new Path2D(); t.moveTo(x - 1.2, y + 1.2); t.quadraticCurveTo(x - 2.8, y + 3.8, x - 1.2, y + 4.5); t.quadraticCurveTo(x + 0.3, y + 3.8, x - 1.2, y + 1.2);
        c.fillStyle = '#a8d8f2'; c.fill(t);
      }
      lines(k => { k.moveTo(MX - 1.8, MY + 0.3); k.quadraticCurveTo(MX - 0.9, MY - 0.6, MX, MY + 0.3); k.quadraticCurveTo(MX + 0.9, MY + 1.1, MX + 1.8, MY + 0.2); }, 0.9)(c);
    }),
    faceArt('rb_face_ko', c => {
      blush(c, 0.3);
      lines(k => {
        for (const [x, y] of [EYE_N, EYE_F]) {
          for (let a = 0; a <= Math.PI * 3.2; a += 0.25) {
            const r = 0.25 + a * 0.2; const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
            if (a === 0) k.moveTo(px, py); else k.lineTo(px, py);
          }
        }
      }, 0.8)(c);
      c.fillStyle = rgba(EYE, 0.85); c.beginPath(); c.ellipse(MX, MY + 0.4, 1.1, 0.9, 0, 0, Math.PI * 2); c.fill();
    }),
  ];
}

// ---------------------------------------------------------------- costumes (kept to soft blobs)
/** 콩떡 (rina, 방패병): round iron cap with a leaf, round wooden shield with a carrot, sage scarf. */
export function rinaParts(): PartArt[] {
  const SAGE = '#a3be8e';
  return [
    ...earArts('rina', SAGE),
    {
      key: 'rina_helmet', bounds: HEAD_BOUNDS, joint: [BJ.neck[0], BJ.neck[1]],
      draw(c) {
        // soft pot-cap hugging the top of the head
        const cap = new Path2D();
        cap.moveTo(-20, -51);
        cap.bezierCurveTo(-20.5, -63, -10, -71.5, 3.5, -71.5);
        cap.bezierCurveTo(17, -71.5, 27.5, -63, 27, -51);
        cap.bezierCurveTo(17, -54.5, -10, -54.5, -20, -51);
        cap.closePath();
        wash(c, cap, '#bcc3c9', { shade: '#858f99', dir: [20, -70, -14, -52], shadeA: 0.55, light: [12, -66, 7], lightA: 0.7 });
        c.save(); c.clip(cap); blot(c, ellipseP(3.5, -51.5, 25, 3.4), '#8693a0', 0.55, 0.9); c.restore();
        ink(c, k => { k.moveTo(4, -71.3); k.quadraticCurveTo(4.6, -74, 6.4, -74.8); }, 1.2, LINE);
        const leaf = new Path2D();
        leaf.moveTo(6, -74.6); leaf.bezierCurveTo(8.5, -79.5, 15, -79, 16.5, -76);
        leaf.bezierCurveTo(14, -72.8, 9, -72.6, 6, -74.6);
        wash(c, leaf, '#a6cf85', { shade: '#6aa052', dir: [12, -79, 10, -73], shadeA: 0.45 });
      },
    },
    {
      key: 'rina_scarf', bounds: [-16, -34, 22, -10], joint: [BJ.body[0], BJ.body[1]],
      draw(c) {
        const p = new Path2D();
        p.moveTo(-13, -30); p.bezierCurveTo(-4, -26.5, 8, -26.5, 16, -30);
        p.bezierCurveTo(17.5, -27, 17, -24.5, 15.5, -22.5);
        p.bezierCurveTo(8, -19.5, -4, -19.5, -12.5, -23);
        p.bezierCurveTo(-14, -25.5, -14, -28, -13, -30); p.closePath();
        wash(c, p, SAGE, { shade: '#6f9264', dir: [14, -30, -10, -21], shadeA: 0.55, light: [8, -25, 5], lightA: 0.3 });
        wash(c, ellipseP(14.5, -21.5, 4.2, 3.6), mix(SAGE, '#ffffff', 0.06), { shade: '#6f9264', dir: [17, -24, 12, -19], shadeA: 0.45 });
        const end = new Path2D(); end.moveTo(13, -19); end.bezierCurveTo(12.5, -15.5, 14, -13.5, 16.5, -14);
        end.bezierCurveTo(18.5, -15, 18, -18, 16.6, -20); end.closePath();
        wash(c, end, SAGE, { shade: '#6f9264', dir: [16, -20, 15, -14], shadeA: 0.45 });
      },
    },
    {
      key: 'rina_scarf_tail', bounds: [-12, -5, 4, 13], joint: [0, 0],
      draw(c) {
        const p = new Path2D();
        p.moveTo(1.5, -2.6); p.bezierCurveTo(-3.5, -2, -7, 2, -8, 7);
        p.bezierCurveTo(-8.6, 10.5, -5, 11.5, -3.8, 8.6);
        p.bezierCurveTo(-2.6, 5, -0.5, 2.8, 2, 2.2); p.closePath();
        wash(c, p, mix(SAGE, '#000000', 0.05), { shade: '#6f9264', dir: [0, -2, -6, 10], shadeA: 0.5 });
      },
    },
    {
      // round wooden shield, held at the near paw; local space: grip at (0,0)
      key: 'rina_shield', bounds: [-12, -15, 17, 15], joint: [0, 0],
      draw(c) {
        const cx = 2.5, cy = 0;
        wash(c, ellipseP(cx, cy, 11, 12.5), '#b2a290', { shade: '#7e6d5c', dir: [cx + 8, cy - 11, cx - 8, cy + 11], shadeA: 0.5, light: [cx + 5, cy - 8, 5], lightA: 0.5 });
        wash(c, ellipseP(cx, cy, 8.8, 10.2), '#e0b47e', { shade: '#b07a48', dir: [cx + 7, cy - 9, cx - 6, cy + 10], shadeA: 0.5, light: [cx + 3, cy - 5, 6], lightA: 0.35, lw: 0 });
        const car = new Path2D();
        car.moveTo(cx + 3.2, cy - 3.8); car.bezierCurveTo(cx + 5.4, cy - 1.8, cx + 2, cy + 4.4, cx - 2.4, cy + 5.4);
        car.bezierCurveTo(cx - 1.6, cy + 1.2, cx + 0.4, cy - 3, cx + 3.2, cy - 3.8);
        wash(c, car, '#f39a4c', { shade: '#cf6a26', dir: [cx + 4, cy - 4, cx - 2, cy + 5], shadeA: 0.4, lw: 1.1, edge: 0 });
        wash(c, ellipseP(cx + 4.2, cy - 5.2, 2.6, 1.5, -0.7), '#93c76f', { shade: '#5f9a4a', dir: [cx + 4, cy - 7, cx + 4, cy - 4], shadeA: 0.35, lw: 0.9, edge: 0 });
      },
    },
  ];
}

/** 도토리 (momo, 새총수): red bandana knotted between the ears, slingshot, acorn pouch, one ear folded. */
export function momoParts(): PartArt[] {
  const RED = '#dc6058';
  return [
    ...earArts('momo', RED, 'near'),
    {
      key: 'momo_bandana', bounds: HEAD_BOUNDS, joint: [BJ.neck[0], BJ.neck[1]],
      draw(c) {
        const p = new Path2D();
        p.moveTo(-21.5, -48);
        p.bezierCurveTo(-21.5, -59.5, -10.5, -66.5, 3, -66.5);
        p.bezierCurveTo(17, -66.5, 27.5, -59.5, 28.3, -50);
        p.bezierCurveTo(17, -55.5, -6, -56, -21.5, -48);
        p.closePath();
        wash(c, p, RED, { shade: '#a8423e', dir: [20, -65, -14, -50], shadeA: 0.5, light: [13, -62, 6], lightA: 0.4 });
        c.save(); c.clip(p);
        c.fillStyle = rgba('#fff4e0', 0.9);
        for (const [x, y] of [[-13, -53.5], [-5, -60], [5, -57.5], [14, -61], [21, -55.5], [-11, -59.5], [10, -64], [0, -54]]) { c.beginPath(); c.arc(x, y, 1.2, 0, Math.PI * 2); c.fill(); }
        c.restore();
        // soft round knot with two rounded tails between the ears
        const t1 = new Path2D(); t1.moveTo(2.4, -66); t1.bezierCurveTo(-1.5, -71, -6, -73.5, -6.5, -71); t1.bezierCurveTo(-6.5, -68.5, -1.5, -66.5, 3.6, -65.2); t1.closePath();
        const t2 = new Path2D(); t2.moveTo(4.2, -66); t2.bezierCurveTo(7.5, -71.5, 12, -73.5, 12.5, -71); t2.bezierCurveTo(12.5, -68.5, 8, -66.2, 5, -65.2); t2.closePath();
        wash(c, t1, RED, { shade: '#a8423e', dir: [0, -70, -6, -72], shadeA: 0.45 });
        wash(c, t2, RED, { shade: '#a8423e', dir: [6, -67, 12, -72], shadeA: 0.45 });
        wash(c, ellipseP(3.4, -66.2, 3, 2.5), mix(RED, '#000000', 0.06), { shade: '#a8423e', dir: [5, -68, 1, -64], shadeA: 0.45 });
      },
    },
    {
      key: 'momo_pouch', bounds: [-22, -36, 18, -2], joint: [BJ.body[0], BJ.body[1]],
      draw(c) {
        ink(c, k => { k.moveTo(12, -29); k.quadraticCurveTo(0, -21, -12.5, -13); }, 3, rgba(LINE, 0.85));
        ink(c, k => { k.moveTo(12, -29); k.quadraticCurveTo(0, -21, -12.5, -13); }, 1.7, '#b48656');
        wash(c, ellipseP(-14, -15.8, 2.8, 2.6), '#c99258', { shade: '#7a4a26', dir: [-13, -18, -15, -14], shadeA: 0.4, lw: 1.1, edge: 0 });
        const cap = new Path2D(); cap.ellipse(-14, -17.2, 3.4, 1.8, 0, Math.PI, 0); cap.closePath();
        wash(c, cap, '#83603e', { shade: '#4a2e1c', dir: [-12, -19, -14, -16], shadeA: 0.4, lw: 1, edge: 0 });
        wash(c, ellipseP(-14, -10, 5.6, 5.4), '#c09160', { shade: '#86593a', dir: [-10, -14, -17, -5], shadeA: 0.5, light: [-12, -12, 3], lightA: 0.3 });
      },
    },
    {
      // slingshot held in the far paw; local: grip at (0,0), fork up
      key: 'momo_slingshot', bounds: [-9, -22, 10, 9], joint: [0, 0],
      draw(c) {
        c.scale(SLING_S, SLING_S);
        const y = new Path2D();
        y.addPath(limbP(0, 4.5, 0, -5, 1.9, 1.9));
        y.addPath(limbP(0, -4.5, -3.6, -13.6, 1.7, 1.5));
        y.addPath(limbP(0, -4.5, 4.1, -14.1, 1.7, 1.5));
        wash(c, y, '#bf8550', { shade: '#7a4a26', dir: [3, -14, -2, 4], shadeA: 0.45, lw: OUT * 0.8, edge: 0 });
        blot(c, ellipseP(0, -0.5, 2.4, 2.2), '#dc6058', 0.9, 0.3);
      },
    },
  ];
}
