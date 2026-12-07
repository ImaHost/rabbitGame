// Cut-out rig data model (see NOTES-proto.md).
//
//  RigDef = skeleton (bones) + slots (one textured part each, attached to a bone, with a z order)
//           + clips (one-shot keyframed motions) + loops (procedural idle / walk) + stances (held poses)
//
// Coordinates are "rig px": 1 rig px = 1 screen px at actor scale 1. The ground point (between the feet)
// is (0, 0), +x is FORWARD (every rig is authored facing right; RigActor flips enemies with facing = -1),
// y grows downward. Part textures are painted at RES× (art/paint.ts) and shown at 1/RES scale.
import type { Key } from './math';

export type Channel = 'x' | 'y' | 'r' | 'sx' | 'sy';
/** Additive offsets for one bone (sx / sy are added to a scale of 1). */
export interface BoneOffset { x: number; y: number; r: number; sx: number; sy: number }

export interface BoneDef {
  id: string;
  parent: string | null;
  /** rest position of the joint in the PARENT bone's space (rig px) */
  x: number;
  y: number;
  /** rest rotation (radians, clockwise) relative to the parent */
  rot?: number;
}

export interface SlotDef {
  /** slot name (defaults to the texture key) */
  id?: string;
  bone: string;
  /** texture key; its origin is the joint of the art (see PartArt.joint) */
  tex: string;
  /** draw order inside the actor (higher = in front) */
  z: number;
  /** optional multiply tint (0xRRGGBB) */
  tint?: number;
  /** texture pixels per rig px (procedural parts: RES = 2; bitmap parts: manifest pxPerRig) */
  res?: number;
}

/** Face expressions shared by every bunny (enemies use the subset they define). */
export type Expression = 'neutral' | 'blink' | 'sleepy' | 'attack' | 'hurt' | 'ko' | 'cast';

/** Keyed timeline of expressions: [time s, expression]. The last key at or before t wins. */
export type FaceTrack = readonly (readonly [number, Expression])[];

export interface ClipDef {
  dur: number;
  /** keep the last frame when finished (KO, death) instead of returning to the loop */
  hold?: boolean;
  /** per-bone channel tracks (additive offsets) */
  tracks: Record<string, Partial<Record<Channel, readonly Key[]>>>;
  face?: FaceTrack;
  /** named moments in seconds: 'strike' (damage lands), 'cast' / 'shot1..3' (skill), 'land' (hop) */
  marks?: Record<string, number>;
  /** white hit flash window [from, to] seconds */
  flash?: readonly [number, number];
  /** whole-actor alpha track (death fade) */
  alpha?: readonly Key[];
  /** how much of the idle/walk loop stays on during the clip (0 = frozen, 1 = full). Default 0.35 */
  loopWeight?: number;
  /** glow on the prop: [from, to] seconds (skills) */
  glow?: readonly [number, number];
  /** slingshot band pulled back to the pull hand (weight track 0..1) */
  pull?: readonly Key[];
  /** KO stars above the head from this time on */
  stars?: number;
}

export interface LoopDef {
  /** seconds per cycle (walk: per cycle at the reference speed, but phase advances with distance) */
  period: number;
  /** procedural pose: phase 0..1, amp 0..1 (walk: scaled by move speed) */
  fn: (o: PoseWriter, phase: number, amp: number, time: number) => void;
}

export interface PoseWriter {
  add(bone: string, ch: Channel, v: number): void;
}

/** Slingshot band (drawn with a Graphics between two fork tips and a pouch that rides on a hand). */
export interface BandDef {
  /** bone the fork belongs to and the two tip points in that bone's space */
  forkBone: string;
  tipA: [number, number];
  tipB: [number, number];
  /** pouch rest point (fork bone space) and the pulling hand (bone + point) */
  rest: [number, number];
  handBone: string;
  hand: [number, number];
  /** z: the band sits between these slot z values */
  z: number;
  color: number;
}

export interface RigDef {
  id: string;
  bones: BoneDef[];
  slots: SlotDef[];
  /** slot id whose texture is swapped by the expression (+ the texture key per expression) */
  faceSlot?: string;
  faces: Partial<Record<Expression, string>>;
  clips: Record<string, ClipDef>;
  loops: { idle: LoopDef; walk?: LoopDef };
  stances?: Record<string, ClipDef>;
  /** soft ground shadow radius (rig px) */
  shadowRx: number;
  /** anchor above the head (bone + point) for KO stars / bars */
  headTop: { bone: string; x: number; y: number };
  /** where projectiles leave (bone + point) */
  muzzle?: { bone: string; x: number; y: number };
  /** where skill glow sits (bone + point) and its radius */
  glowAt?: { bone: string; x: number; y: number; r: number; color: number };
  band?: BandDef;
  /** default blink interval range (s); 0 disables blinking */
  blink?: [number, number];
}
