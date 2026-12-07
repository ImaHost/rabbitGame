// Small math kit for the cut-out rig: 2D affine matrices, easing and keyframe tracks.
// No Phaser here, so clips can be unit-tested and reused by any renderer.

/** Affine matrix [a, b, c, d, tx, ty]: x' = a·x + c·y + tx, y' = b·x + d·y + ty (screen space, y down). */
export type Mat = [number, number, number, number, number, number];

export const IDENT: Mat = [1, 0, 0, 1, 0, 0];

/** m = p · local(x, y, rot, sx, sy)  (translate, then rotate clockwise, then scale). */
export function compose(p: Mat, x: number, y: number, rot: number, sx: number, sy: number, out: Mat): Mat {
  const cs = Math.cos(rot), sn = Math.sin(rot);
  // local matrix
  const la = cs * sx, lb = sn * sx, lc = -sn * sy, ld = cs * sy;
  out[0] = p[0] * la + p[2] * lb;
  out[1] = p[1] * la + p[3] * lb;
  out[2] = p[0] * lc + p[2] * ld;
  out[3] = p[1] * lc + p[3] * ld;
  out[4] = p[0] * x + p[2] * y + p[4];
  out[5] = p[1] * x + p[3] * y + p[5];
  return out;
}

export function apply(m: Mat, x: number, y: number): { x: number; y: number } {
  return { x: m[0] * x + m[2] * y + m[4], y: m[1] * x + m[3] * y + m[5] };
}

/** Decompose into position / rotation / scale (skew is dropped; rigs keep squash small so it is invisible). */
export function decompose(m: Mat): { x: number; y: number; rot: number; sx: number; sy: number } {
  const sx = Math.hypot(m[0], m[1]) || 1e-6;
  const rot = Math.atan2(m[1], m[0]);
  const sy = (m[0] * m[3] - m[1] * m[2]) / sx;
  return { x: m[4], y: m[5], rot, sx, sy };
}

// ---- easing --------------------------------------------------------------------
export type Ease = 'lin' | 'in' | 'out' | 'inOut' | 'back' | 'outBack' | 'step' | 'snap';
export function ease(k: Ease | undefined, u: number): number {
  switch (k) {
    case 'lin': return u;
    case 'in': return u * u * u;
    case 'out': return 1 - Math.pow(1 - u, 3);
    case 'back': { const s = 1.7; return u * u * ((s + 1) * u - s); }            // anticipation dip
    case 'outBack': { const s = 1.6, v = u - 1; return 1 + v * v * ((s + 1) * v + s); } // overshoot
    case 'step': return u < 1 ? 0 : 1;
    case 'snap': return 1 - Math.pow(1 - u, 5);                                   // very fast attack
    case 'inOut': default: return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
  }
}

/** Keyframe [time s, value, ease of the segment that ENDS at this key]. */
export type Key = readonly [number, number, Ease?];

export function sample(track: readonly Key[], t: number): number {
  if (!track.length) return 0;
  if (t <= track[0][0]) return track[0][1];
  for (let i = 1; i < track.length; i++) {
    const k1 = track[i];
    if (t <= k1[0]) {
      const k0 = track[i - 1];
      const span = k1[0] - k0[0];
      const u = span <= 0 ? 1 : (t - k0[0]) / span;
      return k0[1] + (k1[1] - k0[1]) * ease(k1[2], u);
    }
  }
  return track[track.length - 1][1];
}

export const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
