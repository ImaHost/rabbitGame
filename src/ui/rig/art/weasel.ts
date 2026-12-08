// 족제비 (weasel, enemy id 'slime') — v2 rounder pass: a chubby, round villain in the same soft watercolor
// style. Darker brown fur, cream belly, soft bandit mask, sly narrowed amber eyes, a short round snout and a
// fluffy tail; no sharp corners. Authored FACING RIGHT like every rig; RigActor flips enemies (facing = -1).
import { type PartArt, type Ctx, OUT, wash, blot, ellipseP, limbP, ink, rgba, grain, mix, outline } from './paint';

export const WJ = {
  body: [-1, -3] as const,
  neck: [11, -30] as const,
  earNear: [12, -50] as const,
  earFar: [21, -52] as const,
  shNear: [6, -26] as const,
  shFar: [14, -27] as const,
  footNear: [-3, -5] as const,
  footFar: [9, -5] as const,
  tail: [-12, -12] as const,
  tail2: [-14, -11] as const,     // tail tip joint in the tail base's local space
  ARM_LEN: 5,
};

const FUR = '#a06a45', SHADE = '#66402a', BELLY = '#f2dfc0', MASK = '#563624', WLINE = '#5a3a28';
const HB: [number, number, number, number] = [0, -64, 44, -24];

function bodyPath(): Path2D {
  // chubby egg leaning forward
  const p = new Path2D();
  p.ellipse(3, -19.5, 12.5, 18.5, 0.32, 0, Math.PI * 2);
  return p;
}
function headPath(): Path2D {
  // round head + a short round snout (one silhouette: the outline is drawn behind the union)
  const p = new Path2D();
  p.ellipse(19, -41, 12, 10.5, -0.05, 0, Math.PI * 2);
  p.moveTo(39, -38.5);
  p.ellipse(30, -38.2, 9.5, 5.4, 0.1, 0, Math.PI * 2);
  return p;
}

export function weaselParts(): PartArt[] {
  return [
    {
      key: 'wz_body', bounds: [-18, -40, 22, 2], joint: [WJ.body[0], WJ.body[1]],
      draw(c) {
        const p = bodyPath();
        wash(c, p, FUR, { shade: SHADE, dir: [14, -34, -12, -4], shadeA: 0.6, light: [10, -28, 8], lightA: 0.25, line: WLINE });
        c.save(); c.clip(p); blot(c, ellipseP(10, -20, 5.5, 14, -0.3), BELLY, 0.95, 1.4); c.restore();
        // one soft tuft on the back (villain bristle, rounded)
        grain(c, p, [-14, -36, 18, -2], 21, 0.05);
      },
    },
    {
      key: 'wz_head', bounds: HB, joint: [WJ.neck[0], WJ.neck[1]],
      draw(c) {
        const p = headPath();
        wash(c, p, FUR, { shade: SHADE, dir: [26, -52, 8, -30], shadeA: 0.55, light: [22, -49, 7], lightA: 0.3, line: WLINE });
        c.save(); c.clip(p);
        // cream muzzle / chin
        blot(c, ellipseP(30, -35.2, 10, 4.2), BELLY, 0.95, 1);
        blot(c, ellipseP(19, -32, 8, 3.4), BELLY, 0.8, 1.2);
        // thin dark eye stripe (stoat-style villain mask)
        blot(c, ellipseP(23, -43.3, 10, 2.8, -0.04), MASK, 0.8, 1);
        c.restore();
        // round nose
        c.fillStyle = '#2e1c12'; c.beginPath(); c.ellipse(38.6, -39.4, 1.9, 1.5, 0, 0, Math.PI * 2); c.fill();
        c.fillStyle = rgba('#ffffff', 0.6); c.beginPath(); c.arc(39.1, -40, 0.5, 0, Math.PI * 2); c.fill();
        // head tuft (soft curl)
        const t = new Path2D(); t.moveTo(12, -52); t.bezierCurveTo(12, -57.5, 18, -58.5, 19, -55);
        t.bezierCurveTo(17, -56, 15.5, -54.5, 16.5, -52.5); t.closePath();
        wash(c, t, mix(FUR, SHADE, 0.3), { shade: SHADE, dir: [16, -58, 14, -52], shadeA: 0.3, line: WLINE, edge: 0 });
      },
    },
    ...['neutral', 'attack', 'hurt', 'ko'].map(e => weaselFace(e)),
    nubArt('wz_arm_near', FUR),
    nubArt('wz_arm_far', mix(FUR, SHADE, 0.25)),
    footArt('wz_foot_near', WJ.footNear, -2.5, -3, FUR),
    footArt('wz_foot_far', WJ.footFar, 10, -3.4, mix(FUR, SHADE, 0.25)),
    earArt('wz_ear_near', FUR),
    earArt('wz_ear_far', mix(FUR, SHADE, 0.25)),
    {
      // fluffy tail base (local: joint at 0,0, extends back and up)
      key: 'wz_tail1', bounds: [-20, -20, 6, 8], joint: [0, 0],
      draw(c) {
        const p = new Path2D();
        p.ellipse(-7, -5.5, 11, 5.6, 0.65, 0, Math.PI * 2);
        wash(c, p, FUR, { shade: SHADE, dir: [-2, -8, -8, 2], shadeA: 0.55, light: [-8, -8, 4], lightA: 0.25, line: WLINE });
      },
    },
    {
      // round tail tip with the dark end (local: joint at 0,0, overlaps the base)
      key: 'wz_tail2', bounds: [-14, -24, 10, 6], joint: [0, 0],
      draw(c) {
        const p = new Path2D();
        p.ellipse(-2.5, -9, 6, 11, 0.3, 0, Math.PI * 2);
        wash(c, p, FUR, { shade: SHADE, dir: [3, -18, -4, 1], shadeA: 0.5, line: WLINE });
        c.save(); c.clip(p); blot(c, ellipseP(-0.5, -18.5, 7, 4.5), '#3e2618', 0.95, 1.2); c.restore();
      },
    },
  ];
}

function nubArt(key: string, fur: string): PartArt {
  return {
    key, bounds: [-6, -5, 7, 12], joint: [0, 0],
    draw(c) {
      const p = limbP(0, -0.5, 0.5, WJ.ARM_LEN, 3.4, 3.8);
      wash(c, p, fur, { shade: SHADE, dir: [2, -1, -2, 8], shadeA: 0.45, line: WLINE, edge: 0.12 });
      // three tiny round claw tips
      for (const dx of [-1.8, 0.4, 2.6]) { c.fillStyle = '#f4ead8'; c.beginPath(); c.arc(0.5 + dx, WJ.ARM_LEN + 3.3, 0.8, 0, Math.PI * 2); c.fill(); }
    },
  };
}
function footArt(key: string, joint: readonly [number, number], cx: number, cy: number, fur: string): PartArt {
  return {
    key, bounds: [cx - 10, cy - 7, cx + 11, cy + 5], joint: [joint[0], joint[1]],
    draw(c) {
      wash(c, ellipseP(cx + 0.5, cy, 7.4, 3.9), fur, { shade: SHADE, dir: [cx + 3, cy - 4, cx - 4, cy + 3], shadeA: 0.5, line: WLINE, edge: 0.12 });
      for (const dx of [4.5, 6.4]) { c.fillStyle = '#f4ead8'; c.beginPath(); c.arc(cx + dx, cy + 2.4, 0.75, 0, Math.PI * 2); c.fill(); }
    },
  };
}
function earArt(key: string, fur: string): PartArt {
  return {
    key, bounds: [-7, -11, 7, 5], joint: [0, 0],
    draw(c) {
      const p = ellipseP(0, -2.6, 4, 4.6);
      wash(c, p, fur, { shade: SHADE, dir: [2, -8, -3, 2], shadeA: 0.5, line: WLINE, edge: 0.1 });
      c.save(); c.clip(p); blot(c, ellipseP(0.3, -2.4, 2.4, 3), '#d99a84', 0.85, 0.7); c.restore();
    },
  };
}

const EN: [number, number] = [20.5, -43.2]; // near eye
const EF: [number, number] = [28, -43.6];   // far eye
const EYEC = '#1e120a';
function slyEye(c: Ctx, x: number, y: number, s: number, angry = false) {
  // narrowed rounded almond, amber iris, heavy lid sloping toward the snout
  const p = new Path2D();
  p.moveTo(x - 2.6 * s, y + 0.3); p.quadraticCurveTo(x, y - (angry ? 1.2 : 2.1) * s, x + 2.6 * s, y + (angry ? 0.9 : 0.4) * s);
  p.quadraticCurveTo(x, y + 1.7 * s, x - 2.6 * s, y + 0.3); p.closePath();
  c.fillStyle = '#f6d45c'; c.fill(p);
  c.save(); c.clip(p);
  c.fillStyle = EYEC; c.beginPath(); c.ellipse(x + 0.5 * s, y + 0.3, 0.75 * s, 1.5 * s, 0, 0, Math.PI * 2); c.fill();
  c.restore();
  ink(c, k => { k.moveTo(x - 3 * s, y - (angry ? 1.6 : 0.9) * s); k.quadraticCurveTo(x, y - (angry ? 1.4 : 1.6) * s, x + 2.9 * s, y + (angry ? 0.6 : -0.1) * s); }, 1.3, EYEC);
}
function weaselFace(expr: string): PartArt {
  return {
    key: `wz_face_${expr}`, bounds: HB, joint: [WJ.neck[0], WJ.neck[1]],
    draw(c) {
      const smirk = () => ink(c, k => { k.moveTo(29, -35); k.quadraticCurveTo(32.5, -33.4, 36, -35.6); }, 1, EYEC);
      if (expr === 'neutral' || expr === 'attack') {
        slyEye(c, EF[0], EF[1], 0.72, expr === 'attack');
        slyEye(c, EN[0], EN[1], 1, expr === 'attack');
      }
      if (expr === 'neutral') {
        smirk();
        c.fillStyle = '#ffffff'; c.beginPath(); c.ellipse(31.6, -33.8, 0.75, 1, 0, 0, Math.PI * 2); c.fill();
      } else if (expr === 'attack') {
        const m = new Path2D(); m.moveTo(26.5, -35.4); m.quadraticCurveTo(30.5, -30.2, 34.5, -35.6); m.quadraticCurveTo(30.5, -34, 26.5, -35.4);
        c.fillStyle = '#8a3a3a'; c.fill(m);
        for (const x of [28.4, 32.2]) { c.fillStyle = '#fff'; c.beginPath(); c.ellipse(x, -34.4, 0.7, 1, 0, 0, Math.PI * 2); c.fill(); }
      } else if (expr === 'hurt') {
        ink(c, k => {
          for (const [x, y, s] of [[EN[0], EN[1], 1], [EF[0], EF[1], 0.72]] as const) {
            k.moveTo(x - 2.2 * s, y - 1.7 * s); k.lineTo(x + 1.4 * s, y); k.lineTo(x - 2.2 * s, y + 1.7 * s);
          }
        }, 1.2, EYEC);
        ink(c, k => { k.moveTo(27, -34.6); k.quadraticCurveTo(29, -35.8, 31, -34.6); k.quadraticCurveTo(33, -33.4, 34, -34.8); }, 0.9, EYEC);
        const d = new Path2D(); d.moveTo(13, -50); d.quadraticCurveTo(11, -47, 12.8, -46.3); d.quadraticCurveTo(14.6, -47, 13, -50);
        c.fillStyle = '#bfe4f6'; c.fill(d);
      } else if (expr === 'ko') {
        ink(c, k => {
          for (const [x, y, s] of [[EN[0], EN[1], 1], [EF[0], EF[1], 0.72]] as const) {
            k.moveTo(x - 1.7 * s, y - 1.7 * s); k.lineTo(x + 1.7 * s, y + 1.7 * s); k.moveTo(x + 1.7 * s, y - 1.7 * s); k.lineTo(x - 1.7 * s, y + 1.7 * s);
          }
        }, 1.1, EYEC);
        smirk();
        c.fillStyle = '#e88a8a'; c.beginPath(); c.ellipse(31, -33.4, 1.2, 1.6, 0, 0, Math.PI * 2); c.fill();
      }
      void OUT; void outline;
    },
  };
}
