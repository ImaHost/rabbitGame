// Motion presets: loops (procedural) and clips (keyframed) per role.
// Bone vocabulary shared by every bunny rig (see characters.ts):
//   root (ground point) · body (hip pivot) · head (neck) · earNear / earFar · armNear (drawn in front of the
//   body) / armFar (behind) · prop (child of the hand that holds the job prop) · footNear / footFar · tail · scarf
// Signs (rig faces right, y down): r > 0 = clockwise = lean/nod FORWARD for body & head, arm swings BACK,
// ear tips tilt FORWARD. x > 0 = forward. sx / sy are added to a scale of 1.
// Timing contract (game seconds): attack strike 0.25 s, skill cast 0.38 s (shooter, + shots at 0.5 / 0.62) or 0.5 s (guard slam), hop lands 0.16 s, hurt 0.15 s
// motion (+ face held to 0.42 s), KO flops by 0.45 s and holds.
import type { ClipDef, LoopDef, PoseWriter } from './types';

const TAU = Math.PI * 2;

// ============================================================== loops
export const bunnyIdle: LoopDef = {
  period: 1.6,
  fn(o: PoseWriter, ph: number) {
    const s = Math.sin(ph * TAU), s2 = Math.sin(ph * TAU - 0.5);
    o.add('body', 'sy', 0.024 * s);          // breathing (≈1 px at the shoulders)
    o.add('body', 'sx', -0.012 * s);
    o.add('head', 'y', -0.9 * s2);           // + head bob ≈ 2 px peak to peak
    o.add('head', 'r', 0.015 * s2);
    o.add('earNear', 'r', 0.06 * Math.sin(ph * TAU + 0.9));
    o.add('earFar', 'r', 0.05 * Math.sin(ph * TAU + 1.5));
    o.add('armNear', 'r', 0.035 * s2);
    o.add('armFar', 'r', -0.03 * s2);
    o.add('tail', 'r', 0.12 * Math.sin(ph * TAU * 2));
    o.add('scarf', 'r', 0.1 * Math.sin(ph * TAU + 1.8));
  },
};

/** Weasel scurry: feet alternate (stance half slides back at ground speed), body bobs twice per cycle. */
export const weaselWalk: LoopDef = {
  period: 0.55,
  fn(o, ph, amp) {
    const A = 8.2 * amp;
    for (const [bone, off] of [['footNear', 0], ['footFar', 0.5]] as const) {
      const u = (ph + off) % 1;
      if (u < 0.5) { o.add(bone, 'x', A - (u / 0.5) * 2 * A); }
      else {
        const k = (u - 0.5) / 0.5, e = k * k * (3 - 2 * k);
        o.add(bone, 'x', -A + e * 2 * A);
        o.add(bone, 'y', -4.5 * amp * Math.sin(Math.PI * k));
        o.add(bone, 'r', -0.25 * amp * Math.sin(Math.PI * k));
      }
    }
    const b2 = 0.5 - 0.5 * Math.cos(ph * TAU * 2);
    o.add('body', 'y', -1.8 * amp * b2);
    o.add('body', 'r', 0.04 * amp * Math.sin(ph * TAU * 2));
    o.add('head', 'r', -0.05 * amp * Math.sin(ph * TAU * 2 + 0.6));
    o.add('armNear', 'r', 0.45 * amp * Math.sin(ph * TAU));
    o.add('armFar', 'r', -0.45 * amp * Math.sin(ph * TAU));
    o.add('tail', 'r', 0.14 * Math.sin(ph * TAU));
    o.add('tail2', 'r', 0.22 * Math.sin(ph * TAU - 0.9));
    o.add('earNear', 'r', 0.08 * Math.sin(ph * TAU * 2 + 1));
    o.add('earFar', 'r', 0.08 * Math.sin(ph * TAU * 2 + 1.4));
  },
};

export const weaselIdle: LoopDef = {
  period: 1.3,
  fn(o, ph) {
    const s = Math.sin(ph * TAU);
    o.add('body', 'sy', 0.03 * s);
    o.add('body', 'r', 0.02 * s);
    o.add('head', 'r', 0.04 * Math.sin(ph * TAU - 0.7));
    o.add('armNear', 'r', 0.08 * Math.sin(ph * TAU + 0.5));
    o.add('armFar', 'r', 0.06 * Math.sin(ph * TAU + 0.9));
    o.add('tail', 'r', 0.1 * Math.sin(ph * TAU));
    o.add('tail2', 'r', 0.18 * Math.sin(ph * TAU - 1));
    o.add('earNear', 'r', 0.06 * Math.sin(ph * TAU + 1));
  },
};

// ============================================================== shared bunny clips
const place: ClipDef = {
  dur: 0.42, loopWeight: 0,
  marks: { land: 0.16 },
  alpha: [[0, 0.2], [0.06, 1]],
  tracks: {
    root: { y: [[0, -24], [0.16, 0, 'in']] },
    body: { sy: [[0, 0.1], [0.16, 0.06], [0.21, -0.17, 'out'], [0.31, 0.05], [0.42, 0]], sx: [[0, -0.05], [0.16, -0.03], [0.21, 0.13, 'out'], [0.31, -0.03], [0.42, 0]] },
    head: { y: [[0.16, 0], [0.21, 1.5], [0.31, -0.6], [0.42, 0]] },
    earNear: { r: [[0, -0.3], [0.16, -0.2], [0.22, 0.32], [0.32, -0.1], [0.42, 0]] },
    earFar: { r: [[0, -0.26], [0.16, -0.18], [0.23, 0.28], [0.33, -0.08], [0.42, 0]] },
    armNear: { r: [[0, -0.7], [0.16, -0.4], [0.24, 0.15], [0.42, 0]] },
    armFar: { r: [[0, -0.5], [0.16, -0.3], [0.24, 0.1], [0.42, 0]] },
    footNear: { y: [[0, -2], [0.16, 0]] },
  },
  face: [[0, 'cast'], [0.3, 'neutral']],
};

const hurt: ClipDef = {
  dur: 0.42, loopWeight: 0.4,
  flash: [0, 0.07],
  tracks: {
    root: { x: [[0, 0], [0.05, -6, 'snap'], [0.15, -4.5], [0.34, 0, 'inOut']] },
    body: { r: [[0, 0], [0.05, -0.13, 'snap'], [0.3, 0]], sy: [[0, 0], [0.05, -0.08, 'snap'], [0.15, 0.03], [0.3, 0]], sx: [[0.05, 0.05], [0.3, 0]] },
    head: { r: [[0, 0], [0.05, -0.16, 'snap'], [0.32, 0]] },
    earNear: { r: [[0, 0], [0.06, 0.35], [0.18, -0.12], [0.32, 0]] },
    earFar: { r: [[0, 0], [0.07, 0.3], [0.2, -0.1], [0.34, 0]] },
  },
  face: [[0, 'hurt'], [0.42, 'neutral']],
};

const ko: ClipDef = {
  dur: 0.9, hold: true, loopWeight: 0,
  flash: [0, 0.06],
  stars: 0.55,
  tracks: {
    root: {
      r: [[0, 0], [0.1, 0.08], [0.45, -1.36, 'in'], [0.55, -1.24, 'out'], [0.66, -1.36, 'in']],
      y: [[0, 0], [0.45, -15, 'in'], [0.55, -18, 'out'], [0.66, -15, 'in']],
      x: [[0, 0], [0.45, -2]],
    },
    head: { r: [[0, 0], [0.45, 0.25], [0.66, 0.18]] },
    armNear: { r: [[0, 0], [0.45, -1.1], [0.55, -1.4], [0.7, -1.2]] },
    armFar: { r: [[0, 0], [0.45, -0.9], [0.7, -1.0]] },
    earNear: { r: [[0, 0], [0.45, -0.5], [0.55, -0.2], [0.7, -0.45]] },
    earFar: { r: [[0, 0], [0.45, -0.4], [0.6, -0.15], [0.75, -0.35]] },
    footNear: { r: [[0.4, 0], [0.6, -0.3]], y: [[0.45, 0], [0.55, -2], [0.66, 0]] },
    footFar: { r: [[0.4, 0], [0.62, 0.25]] },
  },
  face: [[0, 'hurt'], [0.25, 'ko']],
};

// ============================================================== role presets
export interface RolePreset { clips: Record<string, ClipDef>; stances?: Record<string, ClipDef> }

/** 방패병 (guard): shield shove forward; raises the shield while blocking; skill = jump + shield raised with glow. */
export const guardPreset: RolePreset = {
  clips: {
    place, hurt, ko,
    attack: {
      dur: 0.55, loopWeight: 0.2, marks: { strike: 0.25 },
      tracks: {
        root: { x: [[0, 0], [0.18, -3, 'out'], [0.25, 6, 'snap'], [0.36, 5.5], [0.55, 0]] },
        body: {
          x: [[0.18, 0], [0.25, 4, 'snap'], [0.36, 3.5], [0.55, 0]],
          r: [[0, 0], [0.18, -0.12, 'out'], [0.25, 0.09, 'snap'], [0.36, 0.07], [0.55, 0]],
          sy: [[0, 0], [0.18, -0.05], [0.25, 0.04, 'snap'], [0.55, 0]], sx: [[0, 0], [0.18, 0.04], [0.25, -0.03], [0.55, 0]],
        },
        head: { r: [[0, 0], [0.18, -0.07], [0.25, 0.1, 'snap'], [0.55, 0]] },
        armNear: { r: [[0, 0], [0.18, 0.4, 'out'], [0.25, -0.32, 'snap'], [0.36, -0.28], [0.55, 0]] },
        prop: { r: [[0, 0], [0.18, -0.38, 'out'], [0.25, 0.3, 'snap'], [0.36, 0.26], [0.55, 0]], x: [[0, 0], [0.18, -2.5], [0.25, 10, 'snap'], [0.38, 9], [0.55, 0]], y: [[0.18, 0], [0.25, 3, 'snap'], [0.4, 2], [0.55, 0]] },
        armFar: { r: [[0, 0], [0.18, 0.3], [0.25, -0.3, 'snap'], [0.55, 0]] },
        earNear: { r: [[0, 0], [0.18, 0.12], [0.25, -0.3, 'snap'], [0.4, 0.1], [0.55, 0]] },
        earFar: { r: [[0, 0], [0.18, 0.1], [0.26, -0.26, 'snap'], [0.42, 0.08], [0.55, 0]] },
        footNear: { x: [[0.2, 0], [0.25, 3.5, 'snap'], [0.4, 3], [0.55, 0]], y: [[0.2, 0], [0.23, -2.5], [0.26, 0]] },
        scarf: { r: [[0, 0], [0.25, 0.3], [0.4, -0.2], [0.55, 0]] },
      },
      face: [[0, 'neutral'], [0.1, 'attack'], [0.46, 'neutral']],
    },
    skill: {
      // hop, then slam the shield down in front: it swells with a warm glow (shieldUp ring at the slam)
      dur: 0.85, loopWeight: 0, marks: { cast: 0.5 }, glow: [0.34, 0.74],
      tracks: {
        root: { y: [[0, 0], [0.15, 0], [0.31, -15, 'out'], [0.43, -10], [0.5, 0, 'in']], x: [[0.3, 0], [0.5, 3, 'snap'], [0.85, 0]] },
        body: {
          sy: [[0, 0], [0.15, -0.12, 'out'], [0.22, 0.1, 'snap'], [0.45, 0.03], [0.5, -0.15, 'snap'], [0.6, 0.05], [0.72, 0], [0.85, 0]],
          sx: [[0, 0], [0.15, 0.07], [0.22, -0.05], [0.45, 0], [0.5, 0.1], [0.6, -0.02], [0.85, 0]],
          r: [[0.3, 0], [0.5, 0.1, 'snap'], [0.72, 0.08], [0.85, 0]],
        },
        armNear: { r: [[0, 0], [0.15, 0.35], [0.31, -0.5, 'out'], [0.43, -0.36], [0.5, -0.3, 'snap'], [0.72, -0.3], [0.85, 0]] },
        prop: {
          r: [[0, 0], [0.15, -0.35], [0.31, 0.5, 'out'], [0.43, 0.36], [0.5, 0.3, 'snap'], [0.72, 0.3], [0.85, 0]],
          x: [[0, 0], [0.31, 4], [0.5, 10, 'snap'], [0.72, 9], [0.85, 0]],
          y: [[0, 0], [0.31, 2], [0.5, 5, 'snap'], [0.72, 4], [0.85, 0]],
          sx: [[0.3, 0], [0.5, 0.24, 'outBack'], [0.72, 0.18], [0.85, 0]],
          sy: [[0.3, 0], [0.5, 0.24, 'outBack'], [0.72, 0.18], [0.85, 0]],
        },
        armFar: { r: [[0, 0], [0.31, -1.5, 'out'], [0.5, -1.1], [0.72, -1.1], [0.85, 0]] },
        head: { r: [[0, 0], [0.15, 0.08], [0.31, -0.12], [0.5, 0.06], [0.85, 0]] },
        earNear: { r: [[0, 0], [0.15, 0.15], [0.31, -0.32], [0.5, 0.3], [0.62, -0.1], [0.85, 0]] },
        earFar: { r: [[0, 0], [0.15, 0.12], [0.33, -0.28], [0.52, 0.26], [0.64, -0.08], [0.85, 0]] },
        footNear: { y: [[0.3, 0], [0.4, -2], [0.5, 0]], x: [[0.45, 0], [0.5, 3, 'snap'], [0.85, 0]] },
        scarf: { r: [[0, 0], [0.31, -0.5], [0.5, 0.45], [0.85, 0]] },
      },
      face: [[0, 'attack'], [0.28, 'cast'], [0.78, 'neutral']],
    },
  },
  stances: {
    // holding enemies: shield raised in front, leaning into the push (small shove tremble)
    block: {
      dur: 0.5,
      tracks: {
        armNear: { r: [[0, -0.42], [0.25, -0.48], [0.5, -0.42]] },
        prop: { r: [[0, 0.36], [0.25, 0.4], [0.5, 0.36]], x: [[0, 1.5]] },
        body: { r: [[0, 0.07], [0.25, 0.09], [0.5, 0.07]], x: [[0, 1]] },
        head: { r: [[0, 0.05]] },
        earNear: { r: [[0, -0.12]] }, earFar: { r: [[0, -0.1]] },
        footNear: { x: [[0, -2]] },
      },
    },
  },
};

/** 새총수 (shooter): slingshot pull → release with a little recoil; skill = jump + 3 quick glowing shots. */
export const shooterPreset: RolePreset = {
  clips: {
    place, hurt, ko,
    attack: {
      dur: 0.6, loopWeight: 0.25, marks: { strike: 0.25 },
      pull: [[0, 0], [0.08, 0.5, 'out'], [0.2, 1], [0.25, 1], [0.27, 0, 'snap']],
      tracks: {
        armNear: { r: [[0, 0], [0.08, -2.3, 'out'], [0.2, -2.1], [0.25, -2.1], [0.29, -1.1, 'snap'], [0.6, 0]] },
        armFar: { r: [[0, 0], [0.1, -0.35, 'out'], [0.25, -0.35], [0.28, -0.55, 'snap'], [0.42, -0.28], [0.6, 0]] },
        prop: { r: [[0, 0], [0.1, 0.25], [0.25, 0.25], [0.28, 0.05, 'snap'], [0.6, 0]] },
        body: { r: [[0, 0], [0.2, -0.07], [0.25, -0.07], [0.29, -0.12, 'snap'], [0.6, 0]], sy: [[0, 0], [0.2, 0.03], [0.29, -0.03], [0.6, 0]] },
        root: { x: [[0.25, 0], [0.29, -3, 'snap'], [0.6, 0]] },
        head: { r: [[0, 0], [0.2, -0.05], [0.29, -0.09, 'snap'], [0.6, 0]] },
        earNear: { r: [[0.25, 0], [0.3, -0.18], [0.45, 0.06], [0.6, 0]] },
        earFar: { r: [[0.25, 0], [0.31, -0.15], [0.47, 0.05], [0.6, 0]] },
      },
      face: [[0, 'neutral'], [0.06, 'attack'], [0.42, 'neutral']],
    },
    skill: {
      dur: 0.88, loopWeight: 0, marks: { cast: 0.38, shot1: 0.38, shot2: 0.5, shot3: 0.62 }, glow: [0.16, 0.7],
      pull: [[0, 0], [0.25, 1], [0.38, 1], [0.39, 0, 'snap'], [0.46, 1, 'out'], [0.5, 1], [0.51, 0, 'snap'], [0.58, 1, 'out'], [0.62, 1], [0.63, 0, 'snap']],
      tracks: {
        root: { y: [[0, 0], [0.12, 0], [0.28, -15, 'out'], [0.66, -12], [0.78, 0, 'in']] },
        body: {
          sy: [[0, 0], [0.12, -0.12, 'out'], [0.18, 0.1, 'snap'], [0.4, 0.02], [0.78, 0], [0.82, -0.12, 'out'], [0.88, 0]],
          sx: [[0, 0], [0.12, 0.07], [0.18, -0.05], [0.78, 0], [0.82, 0.08], [0.88, 0]],
          r: [[0, 0], [0.25, -0.1], [0.39, -0.14], [0.46, -0.1], [0.51, -0.14], [0.58, -0.1], [0.63, -0.14], [0.88, 0]],
        },
        armNear: { r: [[0, 0], [0.25, -2.25], [0.38, -2.1], [0.4, -1.3, 'snap'], [0.46, -2.25], [0.5, -2.1], [0.52, -1.3, 'snap'], [0.58, -2.25], [0.62, -2.1], [0.64, -1.1, 'snap'], [0.88, 0]] },
        armFar: { r: [[0, 0], [0.25, -0.55], [0.39, -0.7], [0.46, -0.55], [0.51, -0.7], [0.58, -0.55], [0.63, -0.7], [0.75, -0.4], [0.88, 0]] },
        prop: { r: [[0, 0], [0.25, 0.4], [0.7, 0.4], [0.88, 0]] },
        earNear: { r: [[0, 0], [0.12, 0.15], [0.28, -0.3], [0.7, -0.2], [0.8, 0.2], [0.88, 0]] },
        earFar: { r: [[0, 0], [0.12, 0.12], [0.3, -0.26], [0.7, -0.18], [0.82, 0.18], [0.88, 0]] },
        footNear: { y: [[0.15, 0], [0.3, -3], [0.7, -3], [0.78, 0]] },
        footFar: { y: [[0.15, 0], [0.3, -2], [0.7, -2], [0.78, 0]] },
      },
      face: [[0, 'attack'], [0.22, 'cast'], [0.74, 'neutral']],
    },
  },
};

// ============================================================== enemy clips
export const weaselClips: Record<string, ClipDef> = {
  attack: {
    dur: 0.5, loopWeight: 0.15, marks: { strike: 0.22 },
    tracks: {
      root: { x: [[0, 0], [0.15, -4, 'out'], [0.22, 11, 'snap'], [0.3, 9.5], [0.5, 0]] },
      body: { r: [[0, 0], [0.15, -0.16, 'out'], [0.22, 0.24, 'snap'], [0.3, 0.2], [0.5, 0]] },
      head: { r: [[0, 0], [0.15, -0.14], [0.22, 0.22, 'snap'], [0.32, 0.15], [0.5, 0]] },
      armNear: { r: [[0, 0], [0.15, 0.7, 'out'], [0.22, -1.2, 'snap'], [0.32, -0.9], [0.5, 0]] },
      armFar: { r: [[0, 0], [0.15, 0.5], [0.23, -0.9, 'snap'], [0.5, 0]] },
      tail: { r: [[0, 0], [0.15, 0.25], [0.24, -0.25], [0.5, 0]] },
      tail2: { r: [[0, 0], [0.17, 0.35], [0.27, -0.35], [0.5, 0]] },
      footNear: { x: [[0.18, 0], [0.22, 4, 'snap'], [0.35, 3], [0.5, 0]] },
      earNear: { r: [[0, 0], [0.15, -0.2], [0.24, 0.15], [0.5, 0]] },
      earFar: { r: [[0, 0], [0.15, -0.2], [0.25, 0.15], [0.5, 0]] },
    },
    face: [[0, 'neutral'], [0.12, 'attack'], [0.4, 'neutral']],
  },
  hurt: {
    dur: 0.3, loopWeight: 0.5, flash: [0, 0.07],
    tracks: {
      root: { x: [[0, 0], [0.05, -5, 'snap'], [0.28, 0]] },
      body: { r: [[0, 0], [0.05, -0.12, 'snap'], [0.28, 0]] },
      head: { r: [[0, 0], [0.05, -0.18, 'snap'], [0.28, 0]] },
      tail2: { r: [[0, 0], [0.06, 0.3], [0.28, 0]] },
    },
    face: [[0, 'hurt'], [0.28, 'neutral']],
  },
  die: {
    dur: 1.0, hold: true, loopWeight: 0, flash: [0, 0.06], stars: 0.45,
    alpha: [[0, 1], [0.55, 1], [1.0, 0, 'lin']],
    tracks: {
      root: {
        r: [[0, 0], [0.08, 0.1], [0.45, -1.5, 'in'], [0.53, -1.36, 'out'], [0.62, -1.5, 'in']],
        y: [[0, 0], [0.08, -3], [0.45, -14, 'in'], [0.53, -17, 'out'], [0.62, -14, 'in']],
        x: [[0, 0], [0.45, 5]],
      },
      armNear: { r: [[0, 0], [0.45, -1.4], [0.6, -1.1]] },
      armFar: { r: [[0, 0], [0.45, -1.2], [0.6, -0.9]] },
      footNear: { r: [[0.3, 0], [0.55, -0.5]] },
      footFar: { r: [[0.3, 0], [0.55, -0.4]] },
      tail: { r: [[0, 0], [0.45, 0.5], [0.6, 0.35]] },
      tail2: { r: [[0, 0], [0.45, 0.6], [0.6, 0.3]] },
    },
    face: [[0, 'hurt'], [0.2, 'ko']],
  },
};
