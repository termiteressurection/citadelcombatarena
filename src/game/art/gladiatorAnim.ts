import * as THREE from 'three';
import type { Atk, FinisherChoreo, HitReaction, StanceHeight, State } from '../arena/combat';
import type { MoveMotion, StyleId } from '../arena/styles';
import type { WeaponFamily } from '../rpg/items';
import type { SpeciesId } from '../rpg/species';

export interface RigPose {
  pelvisY: number;
  rootX: number;
  rootZ: number;
  rootPitch: number;
  rootYaw: number;
  rootRoll: number;

  waistX: number;
  waistY: number;
  waistZ: number;

  chestX: number;
  chestY: number;
  chestZ: number;

  headX: number;
  headY: number;
  headYWeight: number;
  headZ: number;

  clavLY: number;
  clavLZ: number;
  clavRY: number;
  clavRZ: number;

  hipLX: number;
  hipLY: number;
  hipLZ: number;
  kneeLX: number;
  footLX: number;
  footLZ: number;

  hipRX: number;
  hipRY: number;
  hipRZ: number;
  kneeRX: number;
  footRX: number;
  footRZ: number;

  shLX: number;
  shLY: number;
  shLZ: number;
  elLX: number;
  wristLX: number;
  wristLY: number;
  wristLZ: number;

  shRX: number;
  shRY: number;
  shRZ: number;
  elRX: number;
  wristRX: number;
  wristRY: number;
  wristRZ: number;

  twoHandWeight: number;
  blendRate: number;
  weaponTiltX: number;
  directRootPitch: boolean;
}

export type NumericRigChannel = Exclude<keyof RigPose, 'directRootPitch'>;

export const NUMERIC_RIG_CHANNELS: readonly NumericRigChannel[] = [
  'pelvisY', 'rootX', 'rootZ', 'rootPitch', 'rootYaw', 'rootRoll',
  'waistX', 'waistY', 'waistZ', 'chestX', 'chestY', 'chestZ',
  'headX', 'headY', 'headYWeight', 'headZ',
  'clavLY', 'clavLZ', 'clavRY', 'clavRZ',
  'hipLX', 'hipLY', 'hipLZ', 'kneeLX', 'footLX', 'footLZ',
  'hipRX', 'hipRY', 'hipRZ', 'kneeRX', 'footRX', 'footRZ',
  'shLX', 'shLY', 'shLZ', 'elLX', 'wristLX', 'wristLY', 'wristLZ',
  'shRX', 'shRY', 'shRZ', 'elRX', 'wristRX', 'wristRY', 'wristRZ',
  'twoHandWeight', 'blendRate', 'weaponTiltX',
];

export function createDefaultRigPose(): RigPose {
  return {
    pelvisY: 1.015,
    rootX: 0,
    rootZ: 0,
    rootPitch: 0,
    rootYaw: 0,
    rootRoll: 0,
    waistX: 0,
    waistY: 0,
    waistZ: 0,
    chestX: 0,
    chestY: 0,
    chestZ: 0,
    headX: 0,
    headY: 0,
    headYWeight: 0,
    headZ: 0,
    clavLY: 0,
    clavLZ: 0,
    clavRY: 0,
    clavRZ: 0,
    hipLX: 0,
    hipLY: 0,
    hipLZ: 0,
    kneeLX: 0.08,
    footLX: 0,
    footLZ: 0,
    hipRX: 0,
    hipRY: 0,
    hipRZ: 0,
    kneeRX: 0.08,
    footRX: 0,
    footRZ: 0,
    shLX: -0.1,
    shLY: 0,
    shLZ: 0.16,
    elLX: -0.35,
    wristLX: 0,
    wristLY: 0,
    wristLZ: 0,
    shRX: -0.1,
    shRY: 0,
    shRZ: -0.16,
    elRX: -0.35,
    wristRX: 0,
    wristRY: 0,
    wristRZ: 0,
    twoHandWeight: 0,
    blendRate: 16,
    weaponTiltX: 0,
    directRootPitch: false,
  };
}

export function copyRigPose(dst: RigPose, src: Readonly<RigPose>): RigPose {
  for (let i = 0; i < NUMERIC_RIG_CHANNELS.length; i++) {
    const k = NUMERIC_RIG_CHANNELS[i];
    dst[k] = src[k];
  }
  dst.directRootPitch = src.directRootPitch;
  return dst;
}

const finiteOr = (v: number, fallback: number): number => (Number.isFinite(v) ? v : fallback);
const clampAngle = (v: number, min: number, max: number): number =>
  Math.max(min, Math.min(max, Number.isFinite(v) ? v : 0));

export function sanitizeRigPose(pose: RigPose): RigPose {
  pose.pelvisY = clampAngle(finiteOr(pose.pelvisY, 1.0), 0.3, 1.6);
  pose.rootX = clampAngle(pose.rootX, -1.2, 1.2);
  pose.rootZ = clampAngle(pose.rootZ, -1.4, 1.4);
  pose.rootPitch = pose.directRootPitch
    ? clampAngle(pose.rootPitch, -Math.PI * 2.5, Math.PI * 2.5)
    : clampAngle(pose.rootPitch, -1.8, 1.8);
  pose.rootYaw = clampAngle(pose.rootYaw, -Math.PI, Math.PI);
  pose.rootRoll = clampAngle(pose.rootRoll, -1.4, 1.4);

  pose.waistX = clampAngle(pose.waistX, -1.1, 1.2);
  pose.waistY = clampAngle(pose.waistY, -1.5, 1.5);
  pose.waistZ = clampAngle(pose.waistZ, -0.9, 0.9);
  pose.chestX = clampAngle(pose.chestX, -1.1, 1.2);
  pose.chestY = clampAngle(pose.chestY, -1.6, 1.6);
  pose.chestZ = clampAngle(pose.chestZ, -0.9, 0.9);

  pose.headX = clampAngle(pose.headX, -1.2, 1.2);
  pose.headY = clampAngle(pose.headY, -1.5, 1.5);
  pose.headYWeight = clampAngle(pose.headYWeight, 0, 1);
  pose.headZ = clampAngle(pose.headZ, -0.8, 0.8);

  pose.clavLY = clampAngle(pose.clavLY, -0.6, 0.6);
  pose.clavLZ = clampAngle(pose.clavLZ, -0.6, 0.6);
  pose.clavRY = clampAngle(pose.clavRY, -0.6, 0.6);
  pose.clavRZ = clampAngle(pose.clavRZ, -0.6, 0.6);

  pose.hipLX = clampAngle(pose.hipLX, -2.2, 1.8);
  pose.hipLY = clampAngle(pose.hipLY, -1.0, 1.0);
  pose.hipLZ = clampAngle(pose.hipLZ, -1.0, 1.0);
  pose.kneeLX = clampAngle(pose.kneeLX, 0.0, 2.45);
  pose.footLX = clampAngle(pose.footLX, -1.2, 1.2);
  pose.footLZ = clampAngle(pose.footLZ, -0.7, 0.7);

  pose.hipRX = clampAngle(pose.hipRX, -2.2, 1.8);
  pose.hipRY = clampAngle(pose.hipRY, -1.0, 1.0);
  pose.hipRZ = clampAngle(pose.hipRZ, -1.0, 1.0);
  pose.kneeRX = clampAngle(pose.kneeRX, 0.0, 2.45);
  pose.footRX = clampAngle(pose.footRX, -1.2, 1.2);
  pose.footRZ = clampAngle(pose.footRZ, -0.7, 0.7);

  pose.shLX = clampAngle(pose.shLX, -3.4, 2.2);
  pose.shLY = clampAngle(pose.shLY, -2.4, 2.4);
  pose.shLZ = clampAngle(pose.shLZ, -2.6, 2.6);
  pose.elLX = clampAngle(pose.elLX, -2.6, 0.05);
  pose.wristLX = clampAngle(pose.wristLX, -1.8, 1.8);
  pose.wristLY = clampAngle(pose.wristLY, -2.2, 2.2);
  pose.wristLZ = clampAngle(pose.wristLZ, -1.8, 1.8);

  pose.shRX = clampAngle(pose.shRX, -3.4, 2.2);
  pose.shRY = clampAngle(pose.shRY, -2.4, 2.4);
  pose.shRZ = clampAngle(pose.shRZ, -2.6, 2.6);
  pose.elRX = clampAngle(pose.elRX, -2.6, 0.05);
  pose.wristRX = clampAngle(pose.wristRX, -1.8, 1.8);
  pose.wristRY = clampAngle(pose.wristRY, -2.2, 2.2);
  pose.wristRZ = clampAngle(pose.wristRZ, -1.8, 1.8);

  pose.twoHandWeight = clampAngle(pose.twoHandWeight, 0, 1);
  pose.blendRate = clampAngle(finiteOr(pose.blendRate, 16), 4, 200);
  pose.weaponTiltX = clampAngle(pose.weaponTiltX, -0.8, 0.8);
  return pose;
}

export type EaseKind =
  | 'linear'
  | 'easeInQuad'
  | 'easeOutQuad'
  | 'easeInCubic'
  | 'easeOutCubic'
  | 'easeOutExpo'
  | 'easeInOutCubic'
  | 'snapStrike'
  | 'overshoot'
  | 'anticipation'
  | 'bounceSettle';

export function evalEase(kind: EaseKind, tRaw: number): number {
  const t = Math.max(0, Math.min(1, Number.isFinite(tRaw) ? tRaw : 0));
  switch (kind) {
    case 'easeInQuad':
      return t * t;
    case 'easeOutQuad':
      return 1 - (1 - t) * (1 - t);
    case 'easeInCubic':
      return t * t * t;
    case 'easeOutCubic': {
      const u = 1 - t;
      return 1 - u * u * u;
    }
    case 'easeOutExpo':
      return t >= 1 ? 1 : t <= 0 ? 0 : 1 - Math.pow(2, -10 * t);
    case 'easeInOutCubic':
      return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    case 'snapStrike': {
      if (t <= 0) return 0;
      if (t >= 1) return 1;
      if (t < 0.15) return (t / 0.15) * (t / 0.15) * 0.06;
      if (t < 0.72) {
        const u = (t - 0.15) / 0.57;
        const e = 1 - Math.pow(1 - u, 3);
        return 0.06 + e * 0.89;
      }
      const u = (t - 0.72) / 0.28;
      return 0.95 + (1 - (1 - u) * (1 - u)) * 0.05;
    }
    case 'overshoot': {
      if (t <= 0) return 0;
      if (t >= 1) return 1;
      const c1 = 1.85;
      const c3 = c1 + 1;
      const u = t - 1;
      return 1 + c3 * u * u * u + c1 * u * u;
    }
    case 'anticipation': {
      if (t <= 0) return 0;
      if (t >= 1) return 1;
      const c1 = 1.65;
      const c3 = c1 + 1;
      return c3 * t * t * t - c1 * t * t;
    }
    case 'bounceSettle': {
      if (t <= 0) return 0;
      if (t >= 1) return 1;
      const base = 1 - Math.pow(1 - t, 2.5);
      const decay = Math.max(0, 1 - t) * Math.sin(t * Math.PI * 3.5) * 0.085;
      return base + decay;
    }
    case 'linear':
    default:
      return t;
  }
}

export interface Keyframe {
  t: number;
  ease?: EaseKind;
  pose: Partial<RigPose>;
}

/**
 * Evaluates a multi-keyframe clip with per-channel sparse interpolation so
 * hips, spine, shoulders, elbows, and wrists can stagger independently.
 */
export function sampleKeyframeTrack(
  frames: readonly Keyframe[],
  tRaw: number,
  base: Readonly<RigPose>,
  out: RigPose,
): RigPose {
  copyRigPose(out, base);
  if (frames.length === 0) return out;
  const t = Math.max(0, Math.min(1, Number.isFinite(tRaw) ? tRaw : 0));

  for (let ci = 0; ci < NUMERIC_RIG_CHANNELS.length; ci++) {
    const ch = NUMERIC_RIG_CHANNELS[ci];
    let prevIdx = -1;
    let nextIdx = -1;
    for (let fi = 0; fi < frames.length; fi++) {
      if (frames[fi].pose[ch] === undefined) continue;
      if (frames[fi].t <= t) prevIdx = fi;
      if (frames[fi].t >= t && nextIdx === -1) nextIdx = fi;
    }

    if (prevIdx === -1 && nextIdx === -1) continue;
    if (prevIdx === -1) {
      const kf = frames[nextIdx];
      const v0 = base[ch];
      const v1 = kf.pose[ch]!;
      const span = Math.max(1e-5, kf.t);
      const u = evalEase(kf.ease ?? 'linear', t / span);
      out[ch] = v0 + (v1 - v0) * u;
    } else if (nextIdx === -1 || prevIdx === nextIdx) {
      out[ch] = frames[prevIdx].pose[ch]!;
    } else {
      const k0 = frames[prevIdx];
      const k1 = frames[nextIdx];
      const v0 = k0.pose[ch]!;
      const v1 = k1.pose[ch]!;
      const span = Math.max(1e-5, k1.t - k0.t);
      const u = evalEase(k1.ease ?? 'linear', (t - k0.t) / span);
      out[ch] = v0 + (v1 - v0) * u;
    }
  }

  // Carry forward boolean directRootPitch from active frame segment
  for (let fi = frames.length - 1; fi >= 0; fi--) {
    if (frames[fi].t <= t && frames[fi].pose.directRootPitch !== undefined) {
      out.directRootPitch = Boolean(frames[fi].pose.directRootPitch);
      break;
    }
  }

  return out;
}

export interface StylePersonality {
  id: StyleId;
  breathHz: number;
  breathAmp: number;
  twoHandDefault: number;
  walkBias: {
    pelvisDrop: number;
    waistX: number;
    chestX: number;
    chestY: number;
    strideMul: number;
  };
  idle: Partial<RigPose>;
  guard: Partial<RigPose>;
  taunt: readonly Keyframe[];
}

export const STYLE_PERSONALITIES: Record<StyleId, StylePersonality> = {
  murmillo: {
    id: 'murmillo',
    breathHz: 1.85,
    breathAmp: 1.0,
    twoHandDefault: 0,
    walkBias: { pelvisDrop: 0.02, waistX: 0.02, chestX: 0.02, chestY: -0.14, strideMul: 0.98 },
    idle: {
      pelvisY: 0.955,
      rootYaw: 0.18,
      waistX: 0.03,
      waistY: -0.12,
      chestX: 0.03,
      chestY: -0.18,
      headY: 0.14,
      headYWeight: 0.85,
      clavLZ: 0.05,
      clavRZ: -0.04,
      hipLX: -0.22,
      hipLZ: 0.09,
      kneeLX: 0.30,
      footLX: -0.08,
      hipRX: 0.18,
      hipRZ: -0.09,
      kneeRX: 0.22,
      footRX: -0.24,
      shLX: -0.62,
      shLY: -0.34,
      shLZ: 0.14,
      elLX: -1.12,
      wristLY: 0.12,
      shRX: -0.28,
      shRY: 0.18,
      shRZ: -0.28,
      elRX: -0.62,
      wristRX: -0.12,
      wristRY: -0.20,
      wristRZ: -0.10,
    },
    guard: {
      pelvisY: 0.88,
      rootYaw: 0.28,
      waistX: 0.11,
      waistY: -0.14,
      chestX: 0.10,
      chestY: -0.18,
      clavLZ: 0.10,
      hipLX: -0.38,
      kneeLX: 0.56,
      footLX: -0.18,
      hipRX: 0.28,
      kneeRX: 0.36,
      footRX: -0.64,
      shLX: -1.04,
      shLY: -0.46,
      shLZ: 0.04,
      elLX: -1.32,
      shRX: -0.52,
      shRY: 0.24,
      shRZ: -0.22,
      elRX: -1.08,
      wristRX: -0.22,
    },
    taunt: [
      { t: 0.0, pose: { pelvisY: 0.93, waistX: 0.05, chestX: 0.05, shLX: -0.78, elLX: -1.2, shRX: -0.32, elRX: -0.65 } },
      { t: 0.24, ease: 'snapStrike', pose: { waistY: -0.32, chestY: -0.25, shLX: -0.95, shLY: -0.55, elLX: -1.35, shRX: -1.18, shRY: 0.65, elRX: -1.15, wristRX: -0.4 } },
      { t: 0.42, ease: 'anticipation', pose: { shRX: -0.95, shRY: 0.35, elRX: -0.85, chestX: 0.02 } },
      { t: 0.60, ease: 'snapStrike', pose: { shRX: -1.18, shRY: 0.68, elRX: -1.15, clavLZ: 0.14, clavRZ: 0.12 } },
      { t: 0.82, ease: 'overshoot', pose: { pelvisY: 0.99, waistX: -0.12, chestX: -0.18, chestY: 0.12, headX: -0.26, shRX: -2.65, shRZ: -0.32, elRX: -0.15, wristRX: 0.28, shLX: -1.05, elLX: -1.3 } },
      { t: 1.0, ease: 'easeInOutCubic', pose: { pelvisY: 0.935, waistX: 0.07, chestX: 0.08, headX: -0.05, shRX: -0.28, shRZ: -0.28, elRX: -0.62, wristRX: -0.12, shLX: -0.62, elLX: -1.12 } },
    ],
  },

  dimachaerus: {
    id: 'dimachaerus',
    breathHz: 2.55,
    breathAmp: 1.15,
    twoHandDefault: 0,
    walkBias: { pelvisDrop: 0.04, waistX: 0.04, chestX: 0.04, chestY: 0.04, strideMul: 1.04 },
    idle: {
      pelvisY: 0.92,
      rootYaw: -0.14,
      waistX: 0.06,
      waistY: 0.10,
      chestX: 0.05,
      chestY: -0.10,
      headX: -0.08,
      headY: 0.10,
      headYWeight: 0.8,
      clavLZ: 0.06,
      clavRZ: -0.06,
      hipLX: -0.32,
      hipLZ: 0.12,
      kneeLX: 0.46,
      footLX: -0.14,
      hipRX: 0.26,
      hipRZ: -0.12,
      kneeRX: 0.34,
      footRX: -0.24,
      shLX: -0.78,
      shLY: -0.22,
      shLZ: 0.38,
      elLX: -1.08,
      wristLX: 0.18,
      wristLY: -0.45,
      shRX: -0.46,
      shRY: -0.24,
      shRZ: -0.42,
      elRX: -0.82,
      wristRX: -0.22,
      wristRY: 0.35,
    },
    guard: {
      pelvisY: 0.815,
      waistX: 0.18,
      chestX: 0.16,
      clavLZ: 0.12,
      clavRZ: -0.12,
      hipLX: -0.52,
      kneeLX: 0.78,
      footLX: -0.26,
      hipRX: 0.36,
      kneeRX: 0.52,
      footRX: -0.88,
      shLX: -1.12,
      shLY: -0.55,
      shLZ: -0.12,
      elLX: -1.25,
      wristLY: -0.25,
      wristLZ: 0.45,
      shRX: -1.14,
      shRY: 0.55,
      shRZ: 0.12,
      elRX: -1.22,
      wristRY: 0.25,
      wristRZ: -0.45,
    },
    taunt: [
      { t: 0.0, pose: { pelvisY: 0.855, shLX: -0.78, elLX: -1.08, shRX: -0.46, elRX: -0.82 } },
      { t: 0.25, ease: 'easeOutCubic', pose: { pelvisY: 0.78, waistX: 0.22, chestX: 0.18, shLX: -1.35, shLZ: -0.28, elLX: -1.1, wristLY: -1.2, shRX: -1.35, shRZ: 0.28, elRX: -1.1, wristRY: 1.2 } },
      { t: 0.55, ease: 'overshoot', pose: { pelvisY: 0.96, waistX: -0.16, chestX: -0.24, headX: -0.32, shLX: -2.2, shLZ: 0.95, elLX: -0.28, wristLY: -0.6, shRX: -2.2, shRZ: -0.95, elRX: -0.28, wristRY: 0.6 } },
      { t: 0.80, ease: 'easeInOutCubic', pose: { pelvisY: 0.88, shLX: -1.1, shLZ: 0.55, elLX: -0.85, shRX: -0.85, shRZ: -0.55, elRX: -0.85 } },
      { t: 1.0, ease: 'easeInOutCubic', pose: { pelvisY: 0.855, waistX: 0.15, chestX: 0.14, headX: -0.14, shLX: -0.78, shLZ: 0.38, elLX: -1.08, wristLY: -0.45, shRX: -0.46, shRZ: -0.42, elRX: -0.82, wristRY: 0.35 } },
    ],
  },

  executioner: {
    id: 'executioner',
    breathHz: 1.35,
    breathAmp: 1.35,
    twoHandDefault: 1.0,
    walkBias: { pelvisDrop: 0.02, waistX: 0.02, chestX: 0.03, chestY: -0.18, strideMul: 0.92 },
    idle: {
      pelvisY: 0.96,
      rootYaw: 0.26,
      waistX: 0.02,
      waistY: -0.14,
      chestX: 0.04,
      chestY: -0.22,
      headX: -0.05,
      headY: 0.28,
      headYWeight: 0.9,
      clavLZ: 0.05,
      clavRZ: -0.05,
      hipLX: -0.22,
      hipLZ: 0.14,
      kneeLX: 0.28,
      footLX: -0.06,
      hipRX: 0.20,
      hipRZ: -0.14,
      kneeRX: 0.24,
      footRX: -0.24,
      shRX: -0.62,
      shRY: 0.24,
      shRZ: -0.22,
      elRX: -0.92,
      wristRX: -0.18,
      wristRY: 0.16,
      twoHandWeight: 1.0,
    },
    guard: {
      pelvisY: 0.90,
      waistX: 0.12,
      waistY: -0.12,
      chestX: 0.10,
      chestY: -0.18,
      clavLZ: 0.12,
      clavRZ: 0.12,
      hipLX: -0.36,
      hipLZ: 0.18,
      kneeLX: 0.48,
      footLX: -0.12,
      hipRX: 0.30,
      hipRZ: -0.18,
      kneeRX: 0.40,
      footRX: -0.70,
      shRX: -1.18,
      shRY: 0.56,
      shRZ: -0.05,
      elRX: -1.05,
      wristRX: -0.10,
      wristRZ: -0.58,
      twoHandWeight: 1.0,
    },
    taunt: [
      { t: 0.0, pose: { pelvisY: 0.945, shRX: -0.62, elRX: -0.92, twoHandWeight: 1.0 } },
      { t: 0.28, ease: 'easeInCubic', pose: { pelvisY: 0.84, waistX: 0.18, chestX: 0.16, shRX: -0.35, elRX: -1.15, twoHandWeight: 1.0 } },
      { t: 0.62, ease: 'overshoot', pose: { pelvisY: 1.01, waistX: -0.18, chestX: -0.26, chestY: 0.08, headX: -0.38, clavLZ: 0.2, clavRZ: 0.2, shRX: -2.65, shRY: 0.08, shRZ: -0.12, elRX: -0.25, twoHandWeight: 1.0 } },
      { t: 0.84, ease: 'bounceSettle', pose: { pelvisY: 0.92, waistX: 0.08, chestX: 0.08, shRX: -1.25, elRX: -0.65, twoHandWeight: 1.0 } },
      { t: 1.0, ease: 'easeInOutCubic', pose: { pelvisY: 0.945, waistX: 0.05, chestX: 0.08, headX: -0.08, shRX: -0.62, elRX: -0.92, twoHandWeight: 1.0 } },
    ],
  },

  retiarius: {
    id: 'retiarius',
    breathHz: 2.25,
    breathAmp: 1.05,
    twoHandDefault: 0.55,
    walkBias: { pelvisDrop: 0.02, waistX: 0.02, chestX: 0.03, chestY: -0.20, strideMul: 1.03 },
    idle: {
      pelvisY: 0.95,
      rootYaw: 0.28,
      waistX: 0.03,
      waistY: -0.10,
      chestX: 0.04,
      chestY: -0.20,
      headX: -0.06,
      headY: 0.24,
      headYWeight: 0.85,
      clavLZ: 0.04,
      clavRZ: -0.04,
      hipLX: -0.26,
      hipLZ: 0.09,
      kneeLX: 0.34,
      footLX: -0.08,
      hipRX: 0.22,
      hipRZ: -0.09,
      kneeRX: 0.26,
      footRX: -0.24,
      shLX: -0.72,
      shLY: -0.22,
      shLZ: 0.28,
      elLX: -0.95,
      wristLZ: 0.16,
      shRX: -0.45,
      shRY: -0.18,
      shRZ: -0.36,
      elRX: -1.18,
      wristRX: 0.55,
      wristRY: -0.15,
      twoHandWeight: 0.45,
    },
    guard: {
      pelvisY: 0.88,
      rootYaw: 0.42,
      waistX: 0.12,
      chestX: 0.12,
      chestY: -0.32,
      hipLX: -0.44,
      kneeLX: 0.62,
      footLX: -0.18,
      hipRX: 0.34,
      kneeRX: 0.42,
      footRX: -0.76,
      shLX: -1.12,
      shLY: -0.48,
      shLZ: 0.12,
      elLX: -0.82,
      shRX: -0.88,
      shRY: 0.16,
      shRZ: -0.28,
      elRX: -1.12,
      wristRX: 0.52,
      twoHandWeight: 0.35,
    },
    taunt: [
      { t: 0.0, pose: { pelvisY: 0.925, shRX: -0.45, elRX: -1.18, wristRX: 0.55, shLX: -0.72, twoHandWeight: 0 } },
      { t: 0.28, ease: 'easeOutCubic', pose: { pelvisY: 0.98, waistY: -0.38, chestY: -0.35, shRX: -1.45, shRY: -0.3, elRX: -0.45, wristRX: 0.8, wristRY: 1.4, shLX: -0.45, shLZ: 0.85, elLX: -0.35, twoHandWeight: 0 } },
      { t: 0.62, ease: 'snapStrike', pose: { pelvisY: 0.86, waistX: 0.18, waistY: 0.28, chestX: 0.16, chestY: 0.22, shRX: -1.32, elRX: -0.06, wristRX: 1.05, wristRY: 0, shLX: 0.22, shLZ: 0.45, elLX: -0.42, twoHandWeight: 0 } },
      { t: 0.84, ease: 'easeInOutCubic', pose: { pelvisY: 0.91, waistY: -0.05, chestY: -0.12, shRX: -0.82, elRX: -0.82, wristRX: 0.7, shLX: -0.65, twoHandWeight: 0.25 } },
      { t: 1.0, ease: 'easeInOutCubic', pose: { pelvisY: 0.925, waistX: 0.08, chestX: 0.09, shRX: -0.45, elRX: -1.18, wristRX: 0.55, shLX: -0.72, shLZ: 0.28, elLX: -0.95, twoHandWeight: 0.45 } },
    ],
  },

  hoplomachus: {
    id: 'hoplomachus',
    breathHz: 1.75,
    breathAmp: 0.95,
    twoHandDefault: 0.68,
    walkBias: { pelvisDrop: 0.02, waistX: 0.02, chestX: 0.02, chestY: -0.16, strideMul: 0.99 },
    idle: {
      pelvisY: 0.96,
      rootYaw: 0.22,
      waistX: 0.03,
      waistY: -0.10,
      chestX: 0.03,
      chestY: -0.18,
      headX: -0.05,
      headY: 0.18,
      headYWeight: 0.85,
      clavLZ: 0.04,
      clavRZ: -0.04,
      hipLX: -0.24,
      hipLZ: 0.09,
      kneeLX: 0.32,
      footLX: -0.08,
      hipRX: 0.20,
      hipRZ: -0.09,
      kneeRX: 0.24,
      footRX: -0.24,
      shLX: -0.78,
      shLY: -0.38,
      shLZ: 0.12,
      elLX: -1.18,
      shRX: -0.52,
      shRY: 0.10,
      shRZ: -0.26,
      elRX: -1.24,
      wristRX: 0.65,
      twoHandWeight: 0.68,
    },
    guard: {
      pelvisY: 0.89,
      rootYaw: 0.34,
      waistX: 0.10,
      chestX: 0.10,
      chestY: -0.26,
      clavLZ: 0.08,
      hipLX: -0.40,
      kneeLX: 0.56,
      footLX: -0.16,
      hipRX: 0.30,
      kneeRX: 0.38,
      footRX: -0.68,
      shLX: -1.08,
      shLY: -0.52,
      shLZ: 0.04,
      elLX: -1.34,
      shRX: -1.32,
      shRY: 0.08,
      shRZ: -0.18,
      elRX: -1.38,
      wristRX: 0.72,
      twoHandWeight: 0,
    },
    taunt: [
      { t: 0.0, pose: { pelvisY: 0.945, shRX: -0.52, elRX: -1.24, shLX: -0.78, elLX: -1.18, twoHandWeight: 0 } },
      { t: 0.28, ease: 'snapStrike', pose: { pelvisY: 0.98, waistX: -0.05, chestX: -0.08, shRX: -1.25, elRX: -0.55, wristRX: 0.25, shLX: -1.08, shLY: -0.68, elLX: -1.42, twoHandWeight: 0 } },
      { t: 0.58, ease: 'overshoot', pose: { pelvisY: 0.95, waistY: 0.22, chestY: 0.18, headX: -0.18, shRX: -1.48, elRX: -0.08, wristRX: 0.95, shLX: -0.88, shLY: -0.35, elLX: -1.15, twoHandWeight: 0 } },
      { t: 0.84, ease: 'easeInOutCubic', pose: { pelvisY: 0.94, shRX: -0.85, elRX: -0.85, wristRX: 0.72, twoHandWeight: 0.4 } },
      { t: 1.0, ease: 'easeInOutCubic', pose: { pelvisY: 0.945, waistX: 0.06, chestX: 0.07, headX: -0.08, shRX: -0.52, elRX: -1.24, wristRX: 0.65, shLX: -0.78, elLX: -1.18, twoHandWeight: 0.68 } },
    ],
  },
};

export interface SpeciesCadence {
  freqMul: number;
  strideMul: number;
  bobMul: number;
  pelvisBias: number;
  pitchBias: number;
  stanceWidth: number;
  stompWeight: number;
  armSwingMul: number;
}

export const SPECIES_CADENCE: Record<SpeciesId, SpeciesCadence> = {
  human:    { freqMul: 1.00, strideMul: 1.00, bobMul: 1.00, pelvisBias:  0.00, pitchBias:  0.00, stanceWidth: 0.00, stompWeight: 0.00, armSwingMul: 1.00 },
  cat:      { freqMul: 1.08, strideMul: 1.06, bobMul: 0.90, pelvisBias: -0.02, pitchBias:  0.02, stanceWidth: 0.01, stompWeight: 0.00, armSwingMul: 1.06 },
  dragon:   { freqMul: 0.90, strideMul: 0.96, bobMul: 1.08, pelvisBias:  0.00, pitchBias:  0.01, stanceWidth: 0.04, stompWeight: 0.14, armSwingMul: 0.94 },
  demon:    { freqMul: 1.03, strideMul: 1.02, bobMul: 1.02, pelvisBias: -0.01, pitchBias:  0.01, stanceWidth: 0.01, stompWeight: 0.04, armSwingMul: 1.04 },
  elf:      { freqMul: 1.04, strideMul: 1.04, bobMul: 0.82, pelvisBias:  0.01, pitchBias: -0.01, stanceWidth: -0.01, stompWeight: 0.00, armSwingMul: 0.96 },
  halfling: { freqMul: 1.14, strideMul: 0.94, bobMul: 1.16, pelvisBias:  0.00, pitchBias:  0.01, stanceWidth: 0.02, stompWeight: 0.02, armSwingMul: 1.10 },
  giant:    { freqMul: 0.86, strideMul: 0.92, bobMul: 1.10, pelvisBias:  0.01, pitchBias:  0.02, stanceWidth: 0.05, stompWeight: 0.18, armSwingMul: 0.90 },
};

export function resolveSpeciesCadence(species: SpeciesId = 'human', elfOrcMorph = 0.2): SpeciesCadence {
  const base = SPECIES_CADENCE[species] ?? SPECIES_CADENCE.human;
  if (species !== 'elf') return base;
  const m = Math.max(0, Math.min(1, elfOrcMorph));
  return {
    freqMul: THREE.MathUtils.lerp(1.05, 0.90, m),
    strideMul: THREE.MathUtils.lerp(1.05, 0.95, m),
    bobMul: THREE.MathUtils.lerp(0.80, 1.10, m),
    pelvisBias: THREE.MathUtils.lerp(0.01, -0.01, m),
    pitchBias: THREE.MathUtils.lerp(-0.01, 0.02, m),
    stanceWidth: THREE.MathUtils.lerp(-0.01, 0.04, m),
    stompWeight: m * 0.16,
    armSwingMul: THREE.MathUtils.lerp(0.96, 1.02, m),
  };
}

export function resolveStyleFromGear(style?: StyleId, weapon?: WeaponFamily): StyleId {
  if (style) return style;
  if (weapon === 'twinSica') return 'dimachaerus';
  if (weapon === 'warhammer') return 'executioner';
  if (weapon === 'trident') return 'retiarius';
  if (weapon === 'spear') return 'hoplomachus';
  return 'murmillo';
}

export interface AttackClip {
  windup: readonly Keyframe[];
  strike: readonly Keyframe[];
  recover: readonly Keyframe[];
}

export const ATTACK_CLIPS: Record<MoveMotion, AttackClip> = {
  slash: {
    windup: [
      { t: 0.0, pose: { blendRate: 24, twoHandWeight: 0.4 } },
      { t: 0.45, ease: 'anticipation', pose: { pelvisY: 0.93, rootZ: -0.08, rootYaw: -0.25, waistY: -0.34, chestY: -0.45, clavRZ: 0.14, shRX: -0.95, shRZ: -0.78, elRX: -0.88, wristRY: -0.25, hipLX: -0.35, kneeLX: 0.48, hipRX: 0.25, kneeRX: 0.35 } },
      { t: 1.0, ease: 'easeInCubic', pose: { pelvisY: 0.90, rootZ: -0.14, rootYaw: -0.38, waistX: 0.08, waistY: -0.52, chestX: 0.06, chestY: -0.68, clavRZ: 0.22, shRX: -1.24, shRY: -0.28, shRZ: -1.16, elRX: -0.98, wristRX: -0.22, wristRY: -0.62, wristRZ: -0.28, hipLX: -0.48, kneeLX: 0.68, footLX: -0.20, hipRX: 0.38, kneeRX: 0.42, footRX: 0.18, shLX: -0.72, elLX: -1.15, twoHandWeight: 0.25 } },
    ],
    strike: [
      { t: 0.0, pose: { blendRate: 115, rootZ: -0.08, rootYaw: -0.32, waistY: -0.46, chestY: -0.64, shRX: -1.24, shRZ: -1.16, elRX: -0.98, wristRY: -0.55, twoHandWeight: 0.2 } },
      { t: 0.35, ease: 'snapStrike', pose: { pelvisY: 0.87, rootZ: 0.26, rootYaw: 0.28, waistX: 0.16, waistY: 0.34, chestX: 0.18, chestY: 0.38, clavRZ: -0.08, shRX: -1.36, shRY: 0.15, shRZ: -0.18, elRX: -0.42, wristRY: 0.10, hipLX: -0.76, kneeLX: 0.92, footLX: -0.16, hipRX: 0.56, kneeRX: 0.24, footRX: 0.32, shLX: -0.42, elLX: -1.05 } },
      { t: 0.72, ease: 'easeOutExpo', pose: { pelvisY: 0.89, rootZ: 0.34, rootYaw: 0.42, waistX: 0.18, waistY: 0.48, chestX: 0.22, chestY: 0.56, clavRZ: -0.14, shRX: -1.38, shRY: 0.32, shRZ: 0.88, elRX: -0.14, wristRX: 0.15, wristRY: 0.72, wristRZ: 0.24, hipLX: -0.84, kneeLX: 0.96, footLX: -0.12, hipRX: 0.64, kneeRX: 0.22, footRX: 0.36, shLX: -0.18, shLZ: 0.48, elLX: -0.85, twoHandWeight: 0 } },
      { t: 1.0, ease: 'overshoot', pose: { pelvisY: 0.90, rootZ: 0.32, rootYaw: 0.44, waistY: 0.52, chestY: 0.62, shRX: -1.35, shRZ: 1.02, elRX: -0.16, wristRY: 0.84, wristRZ: 0.30 } },
    ],
    recover: [
      { t: 0.0, pose: { blendRate: 16, pelvisY: 0.90, rootZ: 0.32, rootYaw: 0.44, waistX: 0.18, waistY: 0.52, chestX: 0.22, chestY: 0.62, shRX: -1.35, shRZ: 1.02, elRX: -0.16, wristRY: 0.84, hipLX: -0.84, kneeLX: 0.96, hipRX: 0.64, kneeRX: 0.22 } },
      { t: 0.45, ease: 'easeOutCubic', pose: { rootZ: 0.14, rootYaw: 0.28, waistY: 0.12, chestY: 0.15, shRX: -0.82, shRZ: 0.28, elRX: -0.58, wristRY: 0.24, hipLX: -0.55, kneeLX: 0.65, hipRX: 0.40 } },
      { t: 1.0, ease: 'easeInOutCubic', pose: { rootZ: 0, twoHandWeight: 0.5 } },
    ],
  },

  backhand: {
    windup: [
      { t: 0.0, pose: { blendRate: 24, twoHandWeight: 0.35 } },
      { t: 0.5, ease: 'anticipation', pose: { pelvisY: 0.91, rootZ: -0.06, rootYaw: 0.36, waistY: 0.38, chestY: 0.52, clavRZ: -0.10, shRX: -1.10, shRZ: 0.55, elRX: -0.78, wristRY: 0.45, hipRX: -0.38, kneeRX: 0.52, hipLX: 0.26, kneeLX: 0.38 } },
      { t: 1.0, ease: 'easeInCubic', pose: { pelvisY: 0.88, rootZ: -0.12, rootYaw: 0.48, waistX: 0.10, waistY: 0.54, chestX: 0.12, chestY: 0.68, clavRZ: -0.16, shRX: -1.26, shRY: 0.24, shRZ: 0.98, elRX: -0.72, wristRX: -0.20, wristRY: 0.68, wristRZ: 0.26, hipRX: -0.48, kneeRX: 0.66, footRX: -0.18, hipLX: 0.34, kneeLX: 0.44, footLX: 0.15 } },
    ],
    strike: [
      { t: 0.0, pose: { blendRate: 115, rootZ: -0.06, rootYaw: 0.42, waistY: 0.48, chestY: 0.62, shRX: -1.26, shRZ: 0.98, elRX: -0.72, wristRY: 0.62 } },
      { t: 0.38, ease: 'snapStrike', pose: { pelvisY: 0.86, rootZ: 0.24, rootYaw: -0.24, waistX: 0.16, waistY: -0.32, chestX: 0.18, chestY: -0.42, shRX: -1.36, shRZ: -0.14, elRX: -0.24, wristRY: -0.18, hipRX: -0.72, kneeRX: 0.88, footRX: -0.16, hipLX: 0.52, kneeLX: 0.26, footLX: 0.28 } },
      { t: 0.78, ease: 'easeOutExpo', pose: { pelvisY: 0.89, rootZ: 0.32, rootYaw: -0.42, waistX: 0.18, waistY: -0.52, chestX: 0.20, chestY: -0.66, clavRZ: 0.16, shRX: -1.38, shRY: -0.25, shRZ: -1.08, elRX: -0.12, wristRX: 0.14, wristRY: -0.78, wristRZ: -0.26, hipRX: -0.80, kneeRX: 0.92, hipLX: 0.60, kneeLX: 0.24, footLX: 0.34, twoHandWeight: 0 } },
      { t: 1.0, ease: 'overshoot', pose: { rootYaw: -0.46, waistY: -0.56, chestY: -0.72, shRZ: -1.18, wristRY: -0.88 } },
    ],
    recover: [
      { t: 0.0, pose: { blendRate: 16, rootZ: 0.32, rootYaw: -0.46, waistX: 0.18, waistY: -0.56, chestX: 0.20, chestY: -0.72, shRX: -1.38, shRZ: -1.18, elRX: -0.12, wristRY: -0.88, hipRX: -0.80, kneeRX: 0.92, hipLX: 0.60, kneeLX: 0.24 } },
      { t: 0.48, ease: 'easeOutCubic', pose: { rootZ: 0.14, rootYaw: -0.12, waistY: -0.22, chestY: -0.32, shRX: -0.82, shRZ: -0.45, elRX: -0.58, wristRY: -0.22 } },
      { t: 1.0, ease: 'easeInOutCubic', pose: { rootZ: 0, twoHandWeight: 0.5 } },
    ],
  },

  thrust: {
    windup: [
      { t: 0.0, pose: { blendRate: 24, twoHandWeight: 0.85 } },
      { t: 0.45, ease: 'anticipation', pose: { pelvisY: 0.90, rootZ: -0.10, rootYaw: 0.42, waistY: -0.28, chestY: -0.36, clavRZ: 0.12, shRX: 0.22, shRZ: -0.18, elRX: -1.35, wristRX: 0.62, hipLX: -0.32, kneeLX: 0.46, hipRX: 0.30, kneeRX: 0.38 } },
      { t: 1.0, ease: 'easeInCubic', pose: { pelvisY: 0.85, rootZ: -0.18, rootYaw: 0.56, waistX: -0.06, waistY: -0.42, chestX: -0.04, chestY: -0.56, clavRZ: 0.20, shRX: 0.68, shRY: 0.12, shRZ: -0.14, elRX: -1.78, wristRX: 0.88, wristRY: 0.08, hipLX: -0.44, kneeLX: 0.64, footLX: -0.20, hipRX: 0.42, kneeRX: 0.48, footRX: 0.22, shLX: -0.92, shLY: -0.38, elLX: -1.18, twoHandWeight: 0.85 } },
    ],
    strike: [
      { t: 0.0, pose: { blendRate: 120, rootZ: -0.10, rootYaw: 0.46, waistY: -0.36, chestY: -0.48, shRX: 0.52, elRX: -1.68, wristRX: 0.85, twoHandWeight: 0.85 } },
      { t: 0.32, ease: 'snapStrike', pose: { pelvisY: 0.80, rootZ: 0.34, rootYaw: 0.08, waistX: 0.20, waistY: 0.16, chestX: 0.22, chestY: 0.24, clavRZ: -0.14, shRX: -1.15, shRZ: -0.04, elRX: -0.45, wristRX: 0.95, hipLX: -0.88, kneeLX: 1.04, footLX: -0.16, hipRX: 0.68, kneeRX: 0.18, footRX: 0.42, twoHandWeight: 0.85 } },
      { t: 0.72, ease: 'easeOutExpo', pose: { pelvisY: 0.78, rootZ: 0.48, rootYaw: -0.12, waistX: 0.24, waistY: 0.28, chestX: 0.26, chestY: 0.36, clavRZ: -0.20, shRX: -1.56, shRY: -0.05, shRZ: 0.06, elRX: -0.02, wristRX: 1.12, hipLX: -0.98, kneeLX: 1.12, footLX: -0.14, hipRX: 0.78, kneeRX: 0.14, footRX: 0.48, shLX: 0.24, elLX: -0.55, twoHandWeight: 0.85 } },
      { t: 1.0, ease: 'overshoot', pose: { rootZ: 0.50, pelvisY: 0.77, chestX: 0.28, shRX: -1.62, elRX: -0.02, wristRX: 1.15, twoHandWeight: 0.85 } },
    ],
    recover: [
      { t: 0.0, pose: { blendRate: 16, pelvisY: 0.77, rootZ: 0.50, rootYaw: -0.12, waistX: 0.24, waistY: 0.28, chestX: 0.28, chestY: 0.36, shRX: -1.62, elRX: -0.02, wristRX: 1.15, hipLX: -0.98, kneeLX: 1.12, hipRX: 0.78, kneeRX: 0.14, twoHandWeight: 0.85 } },
      { t: 0.45, ease: 'easeOutCubic', pose: { pelvisY: 0.88, rootZ: 0.22, waistX: 0.12, waistY: 0.05, chestX: 0.14, chestY: 0.06, shRX: -0.95, elRX: -0.78, wristRX: 0.85, hipLX: -0.58, kneeLX: 0.70, hipRX: 0.44, twoHandWeight: 0.75 } },
      { t: 1.0, ease: 'easeInOutCubic', pose: { rootZ: 0, twoHandWeight: 0.65 } },
    ],
  },

  overhead: {
    windup: [
      { t: 0.0, pose: { blendRate: 22, twoHandWeight: 0 } },
      { t: 0.48, ease: 'anticipation', pose: { pelvisY: 0.98, rootZ: -0.06, waistX: -0.12, chestX: -0.14, chestY: -0.18, clavRZ: 0.18, shRX: -1.85, shRZ: -0.16, elRX: -0.75, wristRX: -0.45, hipLX: -0.28, kneeLX: 0.34 } },
      { t: 1.0, ease: 'easeInCubic', pose: { pelvisY: 1.03, rootZ: -0.12, rootYaw: -0.22, waistX: -0.20, waistY: -0.26, chestX: -0.24, chestY: -0.32, headX: 0.18, clavRZ: 0.24, shRX: -2.92, shRZ: -0.08, elRX: -0.55, wristRX: -0.68, hipLX: -0.46, kneeLX: 0.28, footLX: -0.28, hipRX: 0.30, kneeRX: 0.26, shLX: -0.92, elLX: -1.28 } },
    ],
    strike: [
      { t: 0.0, pose: { blendRate: 115, pelvisY: 1.02, rootZ: -0.06, waistX: -0.18, chestX: -0.22, shRX: -2.85, elRX: -0.52, wristRX: -0.62 } },
      { t: 0.38, ease: 'snapStrike', pose: { pelvisY: 0.86, rootZ: 0.26, rootYaw: 0.16, waistX: 0.24, waistY: 0.14, chestX: 0.28, chestY: 0.18, clavRZ: -0.10, shRX: -1.15, elRX: -0.12, wristRX: 0.18, hipLX: -0.82, kneeLX: 0.98, footLX: -0.16, hipRX: 0.58, kneeRX: 0.24, footRX: 0.36 } },
      { t: 0.78, ease: 'easeOutExpo', pose: { pelvisY: 0.80, rootZ: 0.36, rootYaw: 0.24, waistX: 0.30, waistY: 0.22, chestX: 0.36, chestY: 0.28, clavRZ: -0.16, shRX: -0.12, shRZ: 0.06, elRX: -0.06, wristRX: 0.58, hipLX: -0.92, kneeLX: 1.08, footLX: -0.14, hipRX: 0.66, kneeRX: 0.24, footRX: 0.42, shLX: -0.55, elLX: -1.15 } },
      { t: 1.0, ease: 'bounceSettle', pose: { pelvisY: 0.81, waistX: 0.32, chestX: 0.38, shRX: -0.04, elRX: -0.08, wristRX: 0.66 } },
    ],
    recover: [
      { t: 0.0, pose: { blendRate: 16, pelvisY: 0.81, rootZ: 0.36, waistX: 0.32, chestX: 0.38, chestY: 0.28, shRX: -0.04, elRX: -0.08, wristRX: 0.66, hipLX: -0.92, kneeLX: 1.08, hipRX: 0.66, kneeRX: 0.24 } },
      { t: 0.5, ease: 'easeOutCubic', pose: { pelvisY: 0.90, rootZ: 0.14, waistX: 0.14, chestX: 0.14, shRX: -0.55, elRX: -0.62, wristRX: 0.15 } },
      { t: 1.0, ease: 'easeInOutCubic', pose: { rootZ: 0 } },
    ],
  },

  twinSlash: {
    windup: [
      { t: 0.0, pose: { blendRate: 24, twoHandWeight: 0 } },
      { t: 0.45, ease: 'anticipation', pose: { pelvisY: 0.88, rootZ: -0.08, waistX: -0.12, chestX: -0.16, clavLZ: 0.18, clavRZ: 0.18, shLX: -1.85, shLZ: 0.48, elLX: -0.78, wristLX: -0.4, shRX: -1.85, shRZ: -0.48, elRX: -0.78, wristRX: -0.4, hipLX: -0.48, kneeLX: 0.72, hipRX: -0.40, kneeRX: 0.66 } },
      { t: 1.0, ease: 'easeInCubic', pose: { pelvisY: 0.98, rootZ: -0.10, waistX: -0.22, chestX: -0.24, headX: 0.16, clavLZ: 0.24, clavRZ: 0.24, shLX: -2.82, shLZ: 0.42, elLX: -0.42, wristLX: -0.65, wristLY: -0.22, shRX: -2.85, shRZ: -0.42, elRX: -0.42, wristRX: -0.65, wristRY: 0.22, hipLX: -0.68, kneeLX: 0.94, hipRX: -0.56, kneeRX: 0.88 } },
    ],
    strike: [
      { t: 0.0, pose: { blendRate: 115, pelvisY: 0.96, waistX: -0.18, chestX: -0.22, shLX: -2.75, elLX: -0.40, shRX: -2.78, elRX: -0.40 } },
      { t: 0.36, ease: 'snapStrike', pose: { pelvisY: 0.78, rootZ: 0.36, waistX: 0.26, chestX: 0.30, shLX: -1.15, shLZ: -0.12, elLX: -0.14, wristLX: 0.28, shRX: -1.15, shRZ: 0.12, elRX: -0.14, wristRX: 0.28, hipLX: -0.88, kneeLX: 1.06, hipRX: 0.62, kneeRX: 0.32 } },
      { t: 0.78, ease: 'easeOutExpo', pose: { pelvisY: 0.74, rootZ: 0.46, waistX: 0.32, chestX: 0.36, clavLZ: -0.12, clavRZ: -0.12, shLX: -0.12, shLZ: -0.45, elLX: -0.06, wristLX: 0.64, wristLY: -0.3, shRX: -0.12, shRZ: 0.45, elRX: -0.06, wristRX: 0.64, wristRY: 0.3, hipLX: -0.94, kneeLX: 1.14, hipRX: 0.68, kneeRX: 0.34, footRX: 0.45 } },
      { t: 1.0, ease: 'overshoot', pose: { pelvisY: 0.75, shLX: -0.05, shRX: -0.05, wristLX: 0.72, wristRX: 0.72 } },
    ],
    recover: [
      { t: 0.0, pose: { blendRate: 16, pelvisY: 0.75, rootZ: 0.46, waistX: 0.32, chestX: 0.36, shLX: -0.05, shLZ: -0.45, elLX: -0.06, wristLX: 0.72, shRX: -0.05, shRZ: 0.45, elRX: -0.06, wristRX: 0.72 } },
      { t: 0.5, ease: 'easeOutCubic', pose: { pelvisY: 0.84, rootZ: 0.18, waistX: 0.18, chestX: 0.18, shLX: -0.62, shLZ: 0.12, elLX: -0.78, shRX: -0.45, shRZ: -0.18, elRX: -0.68 } },
      { t: 1.0, ease: 'easeInOutCubic', pose: { rootZ: 0 } },
    ],
  },

  twinCross: {
    windup: [
      { t: 0.0, pose: { blendRate: 24, twoHandWeight: 0 } },
      { t: 0.45, ease: 'anticipation', pose: { pelvisY: 0.82, rootZ: -0.08, waistX: 0.12, chestX: 0.08, clavLZ: 0.12, clavRZ: -0.12, shLX: -1.18, shLZ: 0.88, elLX: -0.58, shRX: -1.18, shRZ: -0.88, elRX: -0.58, hipLX: -0.48, kneeLX: 0.74, hipRX: 0.38, kneeRX: 0.54 } },
      { t: 1.0, ease: 'easeInCubic', pose: { pelvisY: 0.78, rootZ: -0.14, waistX: 0.14, chestX: 0.06, clavLZ: 0.16, clavRZ: -0.16, shLX: -1.26, shLZ: 1.32, elLX: -0.38, wristLY: -0.55, shRX: -1.26, shRZ: -1.32, elRX: -0.38, wristRY: 0.55, hipLX: -0.56, kneeLX: 0.86, hipRX: 0.42, kneeRX: 0.62 } },
    ],
    strike: [
      { t: 0.0, pose: { blendRate: 120, pelvisY: 0.78, rootZ: -0.06, shLX: -1.26, shLZ: 1.28, elLX: -0.32, shRX: -1.26, shRZ: -1.28, elRX: -0.32 } },
      { t: 0.36, ease: 'snapStrike', pose: { pelvisY: 0.82, rootZ: 0.28, waistX: 0.22, chestX: 0.26, shLX: -1.36, shLZ: 0.05, elLX: -0.16, wristLY: -0.15, shRX: -1.36, shRZ: -0.05, elRX: -0.16, wristRY: 0.15, hipLX: -0.84, kneeLX: 0.98, hipRX: 0.58, kneeRX: 0.32 } },
      { t: 0.78, ease: 'easeOutExpo', pose: { pelvisY: 0.84, rootZ: 0.38, waistX: 0.26, chestX: 0.30, shLX: -1.42, shLZ: -0.96, elLX: -0.10, wristLY: 0.65, wristLZ: 0.35, shRX: -1.32, shRZ: 0.96, elRX: -0.10, wristRY: -0.65, wristRZ: -0.35, hipLX: -0.90, kneeLX: 1.04, hipRX: 0.64, kneeRX: 0.30 } },
      { t: 1.0, ease: 'overshoot', pose: { shLX: -1.42, shLZ: -1.06, shRX: -1.32, shRZ: 1.06, wristLY: 0.74, wristRY: -0.74 } },
    ],
    recover: [
      { t: 0.0, pose: { blendRate: 16, pelvisY: 0.84, rootZ: 0.38, waistX: 0.26, chestX: 0.30, shLX: -1.42, shLZ: -1.06, elLX: -0.10, wristLY: 0.74, shRX: -1.32, shRZ: 1.06, elRX: -0.10, wristRY: -0.74 } },
      { t: 0.5, ease: 'easeOutCubic', pose: { rootZ: 0.16, shLX: -0.95, shLZ: -0.15, elLX: -0.65, shRX: -0.85, shRZ: 0.15, elRX: -0.65 } },
      { t: 1.0, ease: 'easeInOutCubic', pose: { rootZ: 0 } },
    ],
  },

  sweep: {
    windup: [
      { t: 0.0, pose: { blendRate: 20, twoHandWeight: 1.0 } },
      { t: 0.45, ease: 'anticipation', pose: { pelvisY: 0.91, rootZ: -0.10, rootYaw: -0.38, waistY: -0.45, chestY: -0.58, clavRZ: 0.16, shRX: -1.12, shRZ: -0.85, elRX: -0.55, hipLX: -0.36, kneeLX: 0.50, hipRX: 0.32, kneeRX: 0.40, twoHandWeight: 1.0 } },
      { t: 1.0, ease: 'easeInCubic', pose: { pelvisY: 0.86, rootZ: -0.18, rootYaw: -0.62, waistX: 0.08, waistY: -0.72, chestX: 0.10, chestY: -0.88, clavRZ: 0.24, shRX: -1.26, shRY: -0.25, shRZ: -1.38, elRX: -0.42, wristRX: -0.18, wristRY: -0.75, hipLX: -0.48, hipLZ: 0.20, kneeLX: 0.66, footLX: -0.18, hipRX: 0.42, hipRZ: -0.20, kneeRX: 0.48, footRX: 0.22, twoHandWeight: 1.0 } },
    ],
    strike: [
      { t: 0.0, pose: { blendRate: 110, rootZ: -0.08, rootYaw: -0.52, waistY: -0.62, chestY: -0.78, shRX: -1.26, shRZ: -1.34, elRX: -0.38, twoHandWeight: 1.0 } },
      { t: 0.35, ease: 'snapStrike', pose: { pelvisY: 0.84, rootZ: 0.28, rootYaw: 0.28, waistX: 0.20, waistY: 0.38, chestX: 0.22, chestY: 0.48, shRX: -1.36, shRZ: -0.12, elRX: -0.14, wristRY: 0.05, hipLX: -0.84, kneeLX: 1.00, footLX: -0.16, hipRX: 0.64, kneeRX: 0.26, footRX: 0.38, twoHandWeight: 1.0 } },
      { t: 0.78, ease: 'easeOutExpo', pose: { pelvisY: 0.88, rootZ: 0.38, rootYaw: 0.64, waistX: 0.22, waistY: 0.74, chestX: 0.24, chestY: 0.90, clavRZ: -0.18, shRX: -1.36, shRY: 0.35, shRZ: 1.18, elRX: -0.10, wristRX: 0.16, wristRY: 0.85, wristRZ: 0.25, hipLX: -0.90, kneeLX: 1.04, hipRX: 0.70, kneeRX: 0.24, footRX: 0.44, twoHandWeight: 0.95 } },
      { t: 1.0, ease: 'overshoot', pose: { rootYaw: 0.68, waistY: 0.80, chestY: 0.96, shRZ: 1.28, wristRY: 0.95, twoHandWeight: 0.9 } },
    ],
    recover: [
      { t: 0.0, pose: { blendRate: 14, pelvisY: 0.88, rootZ: 0.38, rootYaw: 0.68, waistX: 0.22, waistY: 0.80, chestX: 0.24, chestY: 0.96, shRX: -1.36, shRZ: 1.28, elRX: -0.10, wristRY: 0.95, twoHandWeight: 0.9 } },
      { t: 0.48, ease: 'easeOutCubic', pose: { rootZ: 0.16, rootYaw: 0.24, waistY: 0.25, chestY: 0.28, shRX: -0.95, shRZ: 0.36, elRX: -0.58, wristRY: 0.32, twoHandWeight: 1.0 } },
      { t: 1.0, ease: 'easeInOutCubic', pose: { rootZ: 0, twoHandWeight: 1.0 } },
    ],
  },

  crush: {
    windup: [
      { t: 0.0, pose: { blendRate: 18, twoHandWeight: 1.0 } },
      { t: 0.45, ease: 'anticipation', pose: { pelvisY: 0.98, rootZ: -0.08, waistX: -0.14, chestX: -0.18, clavLZ: 0.18, clavRZ: 0.18, shRX: -1.95, shRZ: -0.18, elRX: -0.55, hipLX: -0.34, kneeLX: 0.42, hipRX: 0.26, kneeRX: 0.34, twoHandWeight: 1.0 } },
      { t: 1.0, ease: 'easeInCubic', pose: { pelvisY: 1.05, rootZ: -0.16, rootYaw: -0.24, waistX: -0.24, waistY: -0.28, chestX: -0.30, chestY: -0.34, headX: 0.22, clavLZ: 0.26, clavRZ: 0.26, shRX: -3.05, shRY: 0.12, shRZ: -0.06, elRX: -0.35, wristRX: -0.45, hipLX: -0.56, kneeLX: 0.28, footLX: -0.32, hipRX: 0.34, kneeRX: 0.24, twoHandWeight: 1.0 } },
    ],
    strike: [
      { t: 0.0, pose: { blendRate: 120, pelvisY: 1.03, rootZ: -0.08, waistX: -0.22, chestX: -0.28, shRX: -2.98, elRX: -0.30, twoHandWeight: 1.0 } },
      { t: 0.36, ease: 'snapStrike', pose: { pelvisY: 0.82, rootZ: 0.32, rootYaw: 0.18, waistX: 0.28, waistY: 0.16, chestX: 0.34, chestY: 0.22, shRX: -1.12, elRX: -0.12, wristRX: 0.20, hipLX: -0.92, kneeLX: 1.08, footLX: -0.16, hipRX: 0.64, kneeRX: 0.26, footRX: 0.42, twoHandWeight: 1.0 } },
      { t: 0.78, ease: 'easeOutExpo', pose: { pelvisY: 0.72, rootZ: 0.44, rootYaw: 0.28, waistX: 0.38, waistY: 0.26, chestX: 0.44, chestY: 0.32, clavLZ: -0.14, clavRZ: -0.14, shRX: 0.28, shRZ: 0.05, elRX: -0.06, wristRX: 0.56, hipLX: -1.04, kneeLX: 1.24, footLX: -0.20, hipRX: 0.74, kneeRX: 0.32, footRX: 0.46, twoHandWeight: 1.0 } },
      { t: 1.0, ease: 'bounceSettle', pose: { pelvisY: 0.74, waistX: 0.40, chestX: 0.46, shRX: 0.32, elRX: -0.08, wristRX: 0.62, twoHandWeight: 1.0 } },
    ],
    recover: [
      { t: 0.0, pose: { blendRate: 13, pelvisY: 0.74, rootZ: 0.44, waistX: 0.40, chestX: 0.46, chestY: 0.32, shRX: 0.32, elRX: -0.08, wristRX: 0.62, hipLX: -1.04, kneeLX: 1.24, hipRX: 0.74, kneeRX: 0.32, twoHandWeight: 1.0 } },
      { t: 0.45, ease: 'easeOutCubic', pose: { pelvisY: 0.84, rootZ: 0.20, waistX: 0.22, chestX: 0.22, shRX: -0.38, elRX: -0.62, wristRX: 0.15, twoHandWeight: 1.0 } },
      { t: 1.0, ease: 'easeInOutCubic', pose: { rootZ: 0, twoHandWeight: 1.0 } },
    ],
  },

  netThrow: {
    windup: [
      { t: 0.0, pose: { blendRate: 24, twoHandWeight: 0 } },
      { t: 0.45, ease: 'anticipation', pose: { pelvisY: 0.90, rootZ: -0.06, rootYaw: 0.34, waistY: 0.45, chestY: 0.55, clavLZ: 0.16, shLX: -1.25, shLZ: 0.78, elLX: -0.68, hipRX: -0.36, kneeRX: 0.48, twoHandWeight: 0 } },
      { t: 1.0, ease: 'easeInCubic', pose: { pelvisY: 0.87, rootZ: -0.12, rootYaw: 0.52, waistX: 0.06, waistY: 0.58, chestX: 0.08, chestY: 0.74, clavLZ: 0.22, shLX: -1.68, shLY: 0.25, shLZ: 1.22, elLX: -0.52, wristLY: -0.45, shRX: -0.25, shRZ: -0.35, elRX: -1.15, hipRX: -0.48, kneeRX: 0.64, hipLX: 0.36, kneeLX: 0.42, twoHandWeight: 0 } },
    ],
    strike: [
      { t: 0.0, pose: { blendRate: 115, rootYaw: 0.46, waistY: 0.52, chestY: 0.68, shLX: -1.62, shLZ: 1.18, elLX: -0.48, twoHandWeight: 0 } },
      { t: 0.38, ease: 'snapStrike', pose: { pelvisY: 0.84, rootZ: 0.28, rootYaw: -0.22, waistX: 0.20, waistY: -0.34, chestX: 0.22, chestY: -0.44, shLX: -1.32, shLZ: -0.08, elLX: -0.18, wristLY: 0.18, hipLX: -0.80, kneeLX: 0.94, hipRX: 0.58, kneeRX: 0.26, twoHandWeight: 0 } },
      { t: 0.78, ease: 'easeOutExpo', pose: { pelvisY: 0.86, rootZ: 0.36, rootYaw: -0.44, waistX: 0.22, waistY: -0.56, chestX: 0.24, chestY: -0.72, clavLZ: -0.14, shLX: -1.24, shLY: -0.22, shLZ: -0.82, elLX: -0.12, wristLX: 0.35, wristLY: 0.58, shRX: 0.32, elRX: -0.62, hipLX: -0.86, kneeLX: 1.00, hipRX: 0.64, kneeRX: 0.24, twoHandWeight: 0 } },
      { t: 1.0, ease: 'overshoot', pose: { rootYaw: -0.48, waistY: -0.60, chestY: -0.78, shLZ: -0.90, twoHandWeight: 0 } },
    ],
    recover: [
      { t: 0.0, pose: { blendRate: 16, rootZ: 0.36, rootYaw: -0.48, waistY: -0.60, chestY: -0.78, shLX: -1.24, shLZ: -0.90, elLX: -0.12, twoHandWeight: 0 } },
      { t: 0.5, ease: 'easeOutCubic', pose: { rootZ: 0.14, rootYaw: -0.12, waistY: -0.22, chestY: -0.32, shLX: -0.85, shLZ: -0.12, elLX: -0.65, twoHandWeight: 0.2 } },
      { t: 1.0, ease: 'easeInOutCubic', pose: { rootZ: 0, twoHandWeight: 0.45 } },
    ],
  },

  bash: {
    windup: [
      { t: 0.0, pose: { blendRate: 26, twoHandWeight: 0 } },
      { t: 0.45, ease: 'anticipation', pose: { pelvisY: 0.90, rootZ: -0.06, rootYaw: 0.32, waistY: 0.22, chestY: 0.28, clavLZ: 0.12, shLX: -0.72, shLY: 0.15, shLZ: 0.32, elLX: -1.35, hipLX: -0.38, kneeLX: 0.56, hipRX: 0.28, kneeRX: 0.42, twoHandWeight: 0 } },
      { t: 1.0, ease: 'easeInCubic', pose: { pelvisY: 0.86, rootZ: -0.12, rootYaw: 0.44, waistX: 0.08, waistY: 0.34, chestX: 0.06, chestY: 0.42, clavLZ: 0.18, shLX: -0.65, shLY: 0.26, shLZ: 0.38, elLX: -1.52, shRX: -0.22, elRX: -0.92, hipLX: -0.46, kneeLX: 0.68, hipRX: 0.38, kneeRX: 0.48, twoHandWeight: 0 } },
    ],
    strike: [
      { t: 0.0, pose: { blendRate: 120, rootZ: -0.04, rootYaw: 0.38, waistY: 0.30, chestY: 0.36, shLX: -0.72, elLX: -1.45, twoHandWeight: 0 } },
      { t: 0.38, ease: 'snapStrike', pose: { pelvisY: 0.84, rootZ: 0.28, rootYaw: -0.18, waistX: 0.20, waistY: -0.28, chestX: 0.24, chestY: -0.38, clavLZ: -0.14, shLX: -1.38, shLY: -0.16, shLZ: 0.04, elLX: -0.45, shRX: 0.35, elRX: -0.75, hipLX: -0.84, kneeLX: 0.98, footLX: -0.14, hipRX: 0.62, kneeRX: 0.24, footRX: 0.38, twoHandWeight: 0 } },
      { t: 0.80, ease: 'easeOutExpo', pose: { pelvisY: 0.86, rootZ: 0.36, rootYaw: -0.34, waistX: 0.22, waistY: -0.44, chestX: 0.26, chestY: -0.56, clavLZ: -0.18, shLX: -1.48, shLY: -0.28, shLZ: -0.10, elLX: -0.24, wristLX: 0.22, shRX: 0.48, elRX: -0.65, hipLX: -0.90, kneeLX: 1.04, hipRX: 0.68, kneeRX: 0.22, footRX: 0.44, twoHandWeight: 0 } },
      { t: 1.0, ease: 'overshoot', pose: { rootYaw: -0.38, waistY: -0.48, chestY: -0.62, shLX: -1.52, elLX: -0.22, twoHandWeight: 0 } },
    ],
    recover: [
      { t: 0.0, pose: { blendRate: 18, rootZ: 0.36, rootYaw: -0.38, waistY: -0.48, chestY: -0.62, shLX: -1.52, shLY: -0.28, elLX: -0.22, twoHandWeight: 0 } },
      { t: 0.5, ease: 'easeOutCubic', pose: { rootZ: 0.14, rootYaw: -0.10, waistY: -0.18, chestY: -0.28, shLX: -0.95, elLX: -0.82 } },
      { t: 1.0, ease: 'easeInOutCubic', pose: { rootZ: 0 } },
    ],
  },
};

export const HIT_REACTION_CLIPS: Record<HitReaction, readonly Keyframe[]> = {
  head_snap: [
    { t: 0.0, pose: { blendRate: 115 } },
    { t: 0.16, ease: 'easeOutExpo', pose: { pelvisY: 0.91, rootZ: -0.18, rootPitch: -0.14, waistX: -0.24, waistY: 0.18, chestX: -0.34, chestY: 0.26, headX: -0.88, headY: 0.32, headYWeight: 0.9, clavLZ: 0.16, clavRZ: 0.16, shLX: -0.35, shLZ: 0.68, elLX: -0.55, shRX: -0.35, shRZ: -0.68, elRX: -0.55, hipLX: -0.35, kneeLX: 0.48, hipRX: 0.28, kneeRX: 0.38, twoHandWeight: 0 } },
    { t: 0.48, ease: 'bounceSettle', pose: { pelvisY: 0.89, rootZ: -0.22, rootPitch: -0.06, waistX: -0.10, chestX: -0.16, headX: -0.45, shLZ: 0.48, shRZ: -0.48, hipLX: -0.42, kneeLX: 0.58, hipRX: 0.34, kneeRX: 0.46, twoHandWeight: 0 } },
    { t: 1.0, ease: 'easeInOutCubic', pose: { blendRate: 18, rootZ: -0.05, rootPitch: 0, waistX: 0.05, chestX: 0.06, headX: 0.08, twoHandWeight: 0 } },
  ],
  gut_crunch: [
    { t: 0.0, pose: { blendRate: 115 } },
    { t: 0.18, ease: 'easeOutExpo', pose: { pelvisY: 0.72, rootZ: -0.22, rootPitch: 0.12, waistX: 0.48, waistZ: -0.08, chestX: 0.44, headX: 0.42, clavLZ: -0.12, clavRZ: -0.12, shLX: 0.35, shLY: -0.42, shLZ: 0.08, elLX: -1.52, shRX: 0.35, shRY: 0.42, shRZ: -0.08, elRX: -1.52, hipLX: -0.68, kneeLX: 0.96, footLX: -0.28, hipRX: -0.58, kneeRX: 0.86, footRX: -0.24, twoHandWeight: 0 } },
    { t: 0.54, ease: 'bounceSettle', pose: { pelvisY: 0.76, rootZ: -0.18, waistX: 0.38, chestX: 0.34, headX: 0.32, shLX: 0.24, elLX: -1.38, shRX: 0.24, elRX: -1.38, hipLX: -0.58, kneeLX: 0.84, hipRX: -0.46, kneeRX: 0.74, twoHandWeight: 0 } },
    { t: 1.0, ease: 'easeInOutCubic', pose: { blendRate: 18, pelvisY: 0.88, rootZ: -0.04, waistX: 0.14, chestX: 0.12, headX: 0.05, twoHandWeight: 0 } },
  ],
  chest_recoil: [
    { t: 0.0, pose: { blendRate: 115 } },
    { t: 0.18, ease: 'easeOutExpo', pose: { pelvisY: 0.88, rootZ: -0.20, rootPitch: -0.10, rootYaw: -0.22, waistX: -0.26, waistY: 0.24, chestX: -0.32, chestY: 0.32, headX: -0.28, clavLZ: 0.12, clavRZ: 0.12, shLX: -0.22, shLZ: 0.72, elLX: -0.45, shRX: -0.22, shRZ: -0.72, elRX: -0.45, hipLX: -0.44, kneeLX: 0.56, hipRX: 0.38, kneeRX: 0.42, twoHandWeight: 0 } },
    { t: 0.52, ease: 'bounceSettle', pose: { pelvisY: 0.86, rootZ: -0.24, waistX: -0.12, waistY: 0.14, chestX: -0.16, chestY: 0.18, shLZ: 0.46, shRZ: -0.46, hipLX: -0.52, kneeLX: 0.68, hipRX: 0.42, kneeRX: 0.52, twoHandWeight: 0 } },
    { t: 1.0, ease: 'easeInOutCubic', pose: { blendRate: 18, rootZ: -0.04, rootPitch: 0, waistX: 0.06, chestX: 0.08, twoHandWeight: 0 } },
  ],
  leg_trip: [
    { t: 0.0, pose: { blendRate: 115 } },
    { t: 0.20, ease: 'easeOutExpo', pose: { pelvisY: 0.68, rootZ: -0.16, rootRoll: 0.48, waistX: 0.22, waistZ: -0.26, chestX: 0.18, chestZ: -0.22, headX: 0.28, shLX: -0.55, shLZ: 0.85, elLX: -0.65, shRX: -0.45, shRZ: -0.85, elRX: -0.65, hipLX: -0.92, kneeLX: 1.38, footLX: 0.25, hipRX: 0.52, kneeRX: 0.92, footRX: -0.35, twoHandWeight: 0 } },
    { t: 0.56, ease: 'bounceSettle', pose: { pelvisY: 0.74, rootRoll: 0.28, waistZ: -0.16, hipLX: -0.68, kneeLX: 1.08, hipRX: 0.36, kneeRX: 0.72, twoHandWeight: 0 } },
    { t: 1.0, ease: 'easeInOutCubic', pose: { blendRate: 18, pelvisY: 0.88, rootRoll: 0.05, waistZ: 0, chestZ: 0, twoHandWeight: 0 } },
  ],
};

/** 3-beat dramatic mini-choreographies for all 5 [E] Execution Finishers. */
export const FINISHER_CLIPS: Record<FinisherChoreo, readonly Keyframe[]> = {
  spear_impale: [
    // Beat 1: Deep phalanx lock-in coil
    { t: 0.0, pose: { blendRate: 90, twoHandWeight: 0.85 } },
    { t: 0.26, ease: 'anticipation', pose: { pelvisY: 0.82, rootZ: -0.22, rootYaw: 0.55, waistX: -0.12, waistY: -0.48, chestX: -0.10, chestY: -0.58, shRX: 0.78, elRX: -1.72, wristRX: 0.92, hipLX: -0.48, kneeLX: 0.72, hipRX: 0.44, kneeRX: 0.52, twoHandWeight: 0.9 } },
    // Beat 2: Explosive impale + deliberate apex pose hold (0.40..0.68)
    { t: 0.40, ease: 'easeOutExpo', pose: { blendRate: 120, pelvisY: 0.72, rootZ: 0.54, rootYaw: -0.18, waistX: 0.28, waistY: 0.32, chestX: 0.32, chestY: 0.42, shRX: -1.85, elRX: -0.02, wristRX: 1.15, hipLX: -1.04, kneeLX: 1.18, footLX: -0.14, hipRX: 0.82, kneeRX: 0.16, footRX: 0.48, twoHandWeight: 0.9 } },
    { t: 0.68, ease: 'linear', pose: { blendRate: 90, pelvisY: 0.72, rootZ: 0.54, rootYaw: -0.18, waistX: 0.28, waistY: 0.32, chestX: 0.32, chestY: 0.42, shRX: -1.85, elRX: -0.02, wristRX: 1.15, hipLX: -1.04, kneeLX: 1.18, hipRX: 0.82, kneeRX: 0.16, twoHandWeight: 0.9 } },
    // Beat 3: Wrench back + proud spear flourish
    { t: 0.86, ease: 'overshoot', pose: { blendRate: 24, pelvisY: 0.96, rootZ: 0.08, rootYaw: 0.24, waistX: -0.08, waistY: -0.18, chestX: -0.12, chestY: -0.24, shRX: -1.18, elRX: -0.55, wristRX: 0.65, wristRY: 0.5, twoHandWeight: 0 } },
    { t: 1.0, ease: 'easeInOutCubic', pose: { pelvisY: 0.945, rootZ: 0, twoHandWeight: 0.68 } },
  ],
  twin_scissor: [
    { t: 0.0, pose: { blendRate: 90, twoHandWeight: 0 } },
    { t: 0.26, ease: 'anticipation', pose: { pelvisY: 0.76, rootZ: -0.18, waistX: 0.14, chestX: 0.10, shLX: -1.35, shLZ: 1.42, elLX: -0.28, wristLY: -0.65, shRX: -1.35, shRZ: -1.42, elRX: -0.28, wristRY: 0.65, hipLX: -0.62, kneeLX: 0.96, hipRX: 0.46, kneeRX: 0.68 } },
    { t: 0.40, ease: 'easeOutExpo', pose: { blendRate: 120, pelvisY: 0.82, rootZ: 0.48, waistX: 0.26, chestX: 0.30, shLX: -1.48, shLZ: -1.15, elLX: -0.08, wristLY: 0.78, wristLZ: 0.42, shRX: -1.38, shRZ: 1.15, elRX: -0.08, wristRY: -0.78, wristRZ: -0.42, hipLX: -0.96, kneeLX: 1.12, hipRX: 0.68, kneeRX: 0.28 } },
    { t: 0.68, ease: 'linear', pose: { blendRate: 90, pelvisY: 0.82, rootZ: 0.48, waistX: 0.26, chestX: 0.30, shLX: -1.48, shLZ: -1.15, elLX: -0.08, wristLY: 0.78, shRX: -1.38, shRZ: 1.15, elRX: -0.08, wristRY: -0.78, hipLX: -0.96, kneeLX: 1.12, hipRX: 0.68, kneeRX: 0.28 } },
    { t: 0.86, ease: 'overshoot', pose: { blendRate: 26, pelvisY: 0.92, rootZ: 0.12, waistX: -0.10, chestX: -0.12, shLX: -1.12, shLZ: 0.85, elLX: -0.72, wristLY: -1.1, shRX: -1.12, shRZ: -0.85, elRX: -0.72, wristRY: 1.1 } },
    { t: 1.0, ease: 'easeInOutCubic', pose: { pelvisY: 0.855, rootZ: 0 } },
  ],
  hammer_flatten: [
    { t: 0.0, pose: { blendRate: 90, twoHandWeight: 1.0 } },
    { t: 0.28, ease: 'easeInCubic', pose: { pelvisY: 1.06, rootZ: -0.18, waistX: -0.28, chestX: -0.34, headX: 0.24, clavLZ: 0.26, clavRZ: 0.26, shRX: -3.14, elRX: -0.25, wristRX: -0.45, hipLX: -0.52, kneeLX: 0.26, hipRX: 0.36, kneeRX: 0.24, twoHandWeight: 1.0 } },
    { t: 0.42, ease: 'easeOutExpo', pose: { blendRate: 120, pelvisY: 0.64, rootZ: 0.46, waistX: 0.44, chestX: 0.50, headX: 0.28, clavLZ: -0.18, clavRZ: -0.18, shRX: 0.38, elRX: -0.06, wristRX: 0.68, hipLX: -1.08, kneeLX: 1.32, footLX: -0.24, hipRX: 0.78, kneeRX: 0.38, footRX: 0.48, twoHandWeight: 1.0 } },
    { t: 0.68, ease: 'linear', pose: { blendRate: 90, pelvisY: 0.64, rootZ: 0.46, waistX: 0.44, chestX: 0.50, shRX: 0.38, elRX: -0.06, wristRX: 0.68, hipLX: -1.08, kneeLX: 1.32, hipRX: 0.78, kneeRX: 0.38, twoHandWeight: 1.0 } },
    { t: 0.88, ease: 'bounceSettle', pose: { blendRate: 20, pelvisY: 0.92, rootZ: 0.12, waistX: 0.08, chestX: 0.08, shRX: -0.82, elRX: -0.88, wristRX: -0.15, twoHandWeight: 1.0 } },
    { t: 1.0, ease: 'easeInOutCubic', pose: { pelvisY: 0.945, rootZ: 0, twoHandWeight: 1.0 } },
  ],
  trident_pin: [
    { t: 0.0, pose: { blendRate: 90, twoHandWeight: 0.7 } },
    { t: 0.26, ease: 'anticipation', pose: { pelvisY: 0.85, rootZ: -0.16, rootYaw: 0.52, waistY: -0.42, chestY: -0.58, shRX: 0.55, elRX: -1.58, wristRX: 0.85, shLX: -1.22, shLZ: 0.65, hipLX: -0.44, kneeLX: 0.64, twoHandWeight: 0.7 } },
    { t: 0.40, ease: 'easeOutExpo', pose: { blendRate: 120, pelvisY: 0.76, rootZ: 0.48, rootYaw: -0.24, waistX: 0.26, waistY: 0.44, chestX: 0.28, chestY: 0.58, shRX: -1.68, elRX: -0.02, wristRX: 1.12, wristRY: 0.45, shLX: -0.85, shLZ: -0.55, hipLX: -0.98, kneeLX: 1.14, hipRX: 0.76, kneeRX: 0.20, twoHandWeight: 0.7 } },
    { t: 0.68, ease: 'linear', pose: { blendRate: 90, pelvisY: 0.76, rootZ: 0.48, rootYaw: -0.24, waistX: 0.26, waistY: 0.44, chestX: 0.28, chestY: 0.58, shRX: -1.68, elRX: -0.02, wristRX: 1.12, wristRY: 0.45, hipLX: -0.98, kneeLX: 1.14, twoHandWeight: 0.7 } },
    { t: 0.86, ease: 'overshoot', pose: { blendRate: 24, pelvisY: 0.94, rootZ: 0.10, rootYaw: 0.34, waistY: -0.22, chestY: -0.32, shRX: -1.02, elRX: -0.85, wristRX: 0.72, wristRY: -0.85, twoHandWeight: 0 } },
    { t: 1.0, ease: 'easeInOutCubic', pose: { pelvisY: 0.925, rootZ: 0, twoHandWeight: 0.45 } },
  ],
  gladius_throat: [
    { t: 0.0, pose: { blendRate: 90, twoHandWeight: 0 } },
    { t: 0.26, ease: 'anticipation', pose: { pelvisY: 0.88, rootZ: -0.14, rootYaw: -0.45, waistY: -0.48, chestY: -0.62, shRX: -1.35, shRZ: -1.12, elRX: -0.85, wristRY: -0.65, shLX: -1.05, shLY: -0.45, elLX: -1.32, hipLX: -0.48, kneeLX: 0.68 } },
    { t: 0.40, ease: 'easeOutExpo', pose: { blendRate: 120, pelvisY: 0.84, rootZ: 0.44, rootYaw: 0.48, waistX: 0.22, waistY: 0.56, chestX: 0.24, chestY: 0.72, shRX: -1.52, shRZ: 1.02, elRX: -0.08, wristRY: 0.88, wristRZ: 0.32, hipLX: -0.92, kneeLX: 1.04, hipRX: 0.68, kneeRX: 0.24 } },
    { t: 0.68, ease: 'linear', pose: { blendRate: 90, pelvisY: 0.84, rootZ: 0.44, rootYaw: 0.48, waistX: 0.22, waistY: 0.56, chestX: 0.24, chestY: 0.72, shRX: -1.52, shRZ: 1.02, elRX: -0.08, wristRY: 0.88, hipLX: -0.92, kneeLX: 1.04 } },
    { t: 0.86, ease: 'overshoot', pose: { blendRate: 24, pelvisY: 0.94, rootZ: 0.12, rootYaw: 0.18, waistY: 0.12, chestY: 0.16, shRX: -0.82, shRZ: -0.58, elRX: -0.58, wristRY: -0.68, wristRZ: -0.45 } },
    { t: 1.0, ease: 'easeInOutCubic', pose: { pelvisY: 0.935, rootZ: 0 } },
  ],
};

export interface GladiatorAnimInput {
  dt: number;
  elapsedTime: number;
  style: StyleId;
  species: SpeciesId;
  elfOrcMorph: number;
  weapon: WeaponFamily;
  state: State;
  atk: Atk | null;
  motion?: MoveMotion;
  progress: number;
  block: number;
  telegraph: number;
  hurt: number;
  stance: number;
  localVx: number;
  localVz: number;
  speedMps: number;
  accelLocalX: number;
  accelLocalZ: number;
  dodgeLocalX: number;
  dodgeLocalZ: number;
  sprint: number;
  turnRate: number;
  landSquash: number;
  parryReady: number;
  parryDeflectT: number;
  riposte: number;
  dazed: number;
  guardHeight: StanceHeight;
  weaponDisarmed: boolean;
  airY: number;
  airVy: number;
  diveKicking: boolean;
  wallSplat: number;
  hitReaction?: HitReaction;
  hitReactionT: number;
  finisherChoreo?: FinisherChoreo;
  finisherT: number;
  taunting: number;
  ridingCycle: boolean;
  cycleLean: number;
  cycleSpeed01: number;
  cycleTurbo: boolean;
  cycleDrift: boolean;
  legLBroken: boolean;
  legRBroken: boolean;
  armRCrippled: boolean;
  hasTwinWeapon: boolean;
}

export interface SpringLinkState {
  pitch: number;
  pitchVel: number;
  roll: number;
  rollVel: number;
  yaw: number;
  yawVel: number;
}

export function createSpringChain(count: number): SpringLinkState[] {
  return Array.from({ length: count }, () => ({
    pitch: 0, pitchVel: 0, roll: 0, rollVel: 0, yaw: 0, yawVel: 0,
  }));
}

export interface SpringChainParams {
  dt: number;
  localVx: number;
  localVz: number;
  airVy: number;
  turnRate: number;
  chestYawVel: number;
  restPitch: number;
  restRoll?: number;
  stiffness?: number;
  damping?: number;
  velGain?: number;
  angGain?: number;
  maxPitch?: number;
  maxRoll?: number;
  maxYaw?: number;
  cascadeLag?: number;
  flutterAmp?: number;
  flutterFreq?: number;
  elapsedTime?: number;
}

export function stepSpringChain(links: SpringLinkState[], params: SpringChainParams): void {
  const dt = Math.min(0.033, Math.max(0.0001, Number.isFinite(params.dt) ? params.dt : 0.016));
  const stiff = params.stiffness ?? 58;
  const damp = params.damping ?? 11.5;
  const velGain = params.velGain ?? 0.72;
  const angGain = params.angGain ?? 0.085;
  const maxP = params.maxPitch ?? 1.55;
  const maxR = params.maxRoll ?? 0.95;
  const maxY = params.maxYaw ?? 1.15;
  const lag = params.cascadeLag ?? 0.62;
  const restR = params.restRoll ?? 0;
  const flAmp = params.flutterAmp ?? 0.04;
  const flFreq = params.flutterFreq ?? 9.5;
  const t = params.elapsedTime ?? 0;

  const fwdDrag = Math.max(-0.35, params.localVz) * velGain;
  const airDrag = -THREE.MathUtils.clamp(params.airVy * 0.04, -0.4, 0.45);
  const sideSway = -params.localVx * velGain * 0.55 - params.turnRate * 0.28;
  const whipYaw = THREE.MathUtils.clamp(-params.chestYawVel * angGain, -0.85, 0.85);

  for (let i = 0; i < links.length; i++) {
    const link = links[i];
    const k = 1 + i * 0.35;
    const flutter = flAmp * Math.sin(t * flFreq - i * 1.15) * (0.25 + Math.abs(params.localVz) + Math.abs(params.localVx));
    const parentP = i === 0 ? params.restPitch + fwdDrag + airDrag : links[i - 1].pitch * lag + params.restPitch * 0.35;
    const parentR = i === 0 ? restR + sideSway : links[i - 1].roll * 0.75;
    const parentY = i === 0 ? whipYaw : links[i - 1].yaw * 0.82;

    const tp = THREE.MathUtils.clamp(parentP + flutter, -maxP, maxP);
    const tr = THREE.MathUtils.clamp(parentR + flutter * 0.45, -maxR, maxR);
    const ty = THREE.MathUtils.clamp(parentY, -maxY, maxY);

    const ap = (tp - link.pitch) * (stiff / k) - link.pitchVel * damp;
    const ar = (tr - link.roll) * (stiff / k) - link.rollVel * damp;
    const ay = (ty - link.yaw) * (stiff / k) - link.yawVel * damp;

    link.pitchVel = THREE.MathUtils.clamp(link.pitchVel + ap * dt, -24, 24);
    link.rollVel = THREE.MathUtils.clamp(link.rollVel + ar * dt, -24, 24);
    link.yawVel = THREE.MathUtils.clamp(link.yawVel + ay * dt, -24, 24);

    link.pitch = THREE.MathUtils.clamp(link.pitch + link.pitchVel * dt, -maxP, maxP);
    link.roll = THREE.MathUtils.clamp(link.roll + link.rollVel * dt, -maxR, maxR);
    link.yaw = THREE.MathUtils.clamp(link.yaw + link.yawVel * dt, -maxY, maxY);

    if (!Number.isFinite(link.pitch)) { link.pitch = params.restPitch; link.pitchVel = 0; }
    if (!Number.isFinite(link.roll)) { link.roll = restR; link.rollVel = 0; }
    if (!Number.isFinite(link.yaw)) { link.yaw = 0; link.yawVel = 0; }
  }
}

export interface GladiatorAnimRuntime {
  phase: number;
  breathPhase: number;
  prevMoveMag: number;
  stopSettleT: number;
  prevChestYaw: number;
  chestYawVel: number;
  footLShadowX: number;
  footLShadowZ: number;
  footLGround01: number;
  footRShadowX: number;
  footRShadowZ: number;
  footRGround01: number;
  capeChain: SpringLinkState[];
  tailChain: SpringLinkState[];
  ribbonLChain: SpringLinkState[];
  ribbonRChain: SpringLinkState[];
  ponytailChain: SpringLinkState[];
}

export function createGladiatorAnimRuntime(): GladiatorAnimRuntime {
  return {
    phase: 0,
    breathPhase: 0,
    prevMoveMag: 0,
    stopSettleT: 0,
    prevChestYaw: 0,
    chestYawVel: 0,
    footLShadowX: 0.095,
    footLShadowZ: 0,
    footLGround01: 1,
    footRShadowX: -0.095,
    footRShadowZ: 0,
    footRGround01: 1,
    capeChain: createSpringChain(3),
    tailChain: createSpringChain(3),
    ribbonLChain: createSpringChain(2),
    ribbonRChain: createSpringChain(2),
    ponytailChain: createSpringChain(2),
  };
}

export interface LegIKResult {
  hipX: number;
  hipZ: number;
  kneeX: number;
  valid: boolean;
}

export const LEG_L1 = 0.48;
export const LEG_L2 = 0.41;
export const ANKLE_GROUND_Y = 0.125;
export const HIP_OFFSET_X = 0.095;

/**
 * Exact closed-form 2-bone analytical IK for each leg (`hip -> knee -> ankle`) matching
 * `Gladiator.tsx`'s XYZ Euler hierarchy (`Rx(hipX) * Rz(hipZ) * child(kneeX)`).
 */
export function solveLegTwoBoneIK(
  dx: number,
  dy: number,
  dz: number,
  out: LegIKResult,
  l1 = LEG_L1,
  l2 = LEG_L2,
): LegIKResult {
  if (!Number.isFinite(dx) || !Number.isFinite(dy) || !Number.isFinite(dz)) {
    out.valid = false;
    return out;
  }

  const down = Math.max(0.05, -dy);
  const rawDist = Math.hypot(dx, down, dz);
  const minD = Math.abs(l1 - l2) + 0.04;
  const maxD = l1 + l2 - 0.004;
  const dist = THREE.MathUtils.clamp(rawDist, minD, maxD);

  const cosBeta = THREE.MathUtils.clamp((l1 * l1 + l2 * l2 - dist * dist) / (2 * l1 * l2), -1, 1);
  const kneeX = THREE.MathUtils.clamp(Math.PI - Math.acos(cosBeta), 0.02, 2.35);

  const yEff = Math.max(0.05, l1 + l2 * Math.cos(kneeX));
  const xClamped = THREE.MathUtils.clamp(dx, -yEff * 0.92, yEff * 0.92);
  const hipZ = THREE.MathUtils.clamp(Math.asin(xClamped / yEff), -0.65, 0.65);

  const yAfterZ = yEff * Math.cos(hipZ);
  const zAfterZ = -l2 * Math.sin(kneeX);
  const phiLocal = Math.atan2(zAfterZ, yAfterZ);
  const thetaTarget = Math.atan2(dz, down);
  const hipX = THREE.MathUtils.clamp(phiLocal - thetaTarget, -2.1, 1.6);

  out.hipX = hipX;
  out.hipZ = hipZ;
  out.kneeX = kneeX;
  out.valid = Number.isFinite(hipX) && Number.isFinite(hipZ) && Number.isFinite(kneeX);
  return out;
}

interface FootCycleSample {
  travel: number;
  ankleY: number;
  footPitchAdd: number;
  stanceFrac: number;
}

/**
 * Computes a biomechanical 4-beat foot trajectory (`Contact -> Down -> Passing -> Up`):
 * ground-locked linear sweep during stance, asymmetric toe-off push, and smooth lifted swing arc.
 */
function sampleFootCycle(
  uRaw: number,
  gear: number,
  strideHalf: number,
  liftHeight: number,
  dirSign: number,
): FootCycleSample {
  const u = ((uRaw % 1) + 1) % 1;
  const jog01 = Math.min(1, gear);
  const spr01 = Math.max(0, gear - 1);
  const stanceFrac = 0.56 - jog01 * 0.10 - spr01 * 0.10;

  if (u < stanceFrac) {
    const s = u / stanceFrac;
    const travel = dirSign * strideHalf * (1 - 2 * s);
    if (s < 0.15) {
      // Contact -> Flat Roll (heel catches pavement first)
      const t = s / 0.15;
      const rem = 1 - t;
      return {
        travel,
        ankleY: ANKLE_GROUND_Y + rem * rem * 0.022,
        footPitchAdd: -rem * (0.24 - gear * 0.03),
        stanceFrac,
      };
    }
    if (s < 0.72) {
      // Planted Flat Mid-Stance (boot sole locked flat on the ground)
      return {
        travel,
        ankleY: ANKLE_GROUND_Y,
        footPitchAdd: 0,
        stanceFrac,
      };
    }
    // Heel-Lift -> Toe-Off Push
    const t = (s - 0.72) / 0.28;
    return {
      travel,
      ankleY: ANKLE_GROUND_Y + t * t * (0.045 + gear * 0.025),
      footPitchAdd: t * t * (0.38 + gear * 0.14),
      stanceFrac,
    };
  }

  // Swing Phase (foot clears the floor cleanly in an asymmetric arc)
  const w = (u - stanceFrac) / Math.max(0.05, 1 - stanceFrac);
  const travel = dirSign * strideHalf * (-1 + 2 * evalEase('easeInOutCubic', w));
  const arc = Math.sin(Math.pow(w, 0.85) * Math.PI);
  const ankleY = ANKLE_GROUND_Y + arc * liftHeight + (1 - w) * (1 - w) * 0.03 + w * w * 0.022;
  const footPitchAdd = w < 0.35
    ? THREE.MathUtils.lerp(0.36, 0.08, w / 0.35)
    : THREE.MathUtils.lerp(0.08, -0.22, (w - 0.35) / 0.65);

  return { travel, ankleY, footPitchAdd, stanceFrac };
}

const _legIkTmpL: LegIKResult = { hipX: 0, hipZ: 0, kneeX: 0, valid: false };
const _legIkTmpR: LegIKResult = { hipX: 0, hipZ: 0, kneeX: 0, valid: false };

/**
 * Evaluates grounded 2-bone IK locomotion across 3 distinct human gears (Walk / Jog / Sprint)
 * with Richard Williams' 4-pose weight shift, contrapposto spine wave, and velocity-coupled foot lock.
 */
export function evaluateLocomotion(
  input: GladiatorAnimInput,
  runtime: GladiatorAnimRuntime,
  pers: StylePersonality,
  cad: SpeciesCadence,
  out: RigPose,
): void {
  const dt = Math.max(0, Math.min(0.05, input.dt));
  const st = input.stance;
  const spr = THREE.MathUtils.clamp(input.sprint, 0, 1);
  const turn = THREE.MathUtils.clamp(input.turnRate, -1.5, 1.5);
  const squash = THREE.MathUtils.clamp(input.landSquash, 0, 1);
  const lvx = THREE.MathUtils.clamp(input.localVx, -1.5, 1.5);
  const lvz = THREE.MathUtils.clamp(input.localVz, -1.5, 1.5);
  const moveMag = Math.min(1, Math.hypot(lvx, lvz));
  const spd = Math.max(0, finiteOr(input.speedMps, moveMag * 5.2));

  // Continuous 3-Gear Locomotion Classification (0 = Walk <= 3.6 m/s, 1 = Jog ~6.8 m/s, 2 = Sprint >= 11 m/s)
  const isMoving = spd > 0.14 || moveMag > 0.06;
  const dirSign = lvz < -0.18 && Math.abs(lvz) >= Math.abs(lvx) * 0.7 ? -1 : 1;
  const jogW = THREE.MathUtils.smoothstep(spd, 3.6, 6.8);
  const sprW = Math.max(spr, THREE.MathUtils.smoothstep(spd, 8.2, 11.2));
  const gear = Math.min(st > 0.5 ? 0.95 : 2, jogW + sprW);
  const gearJog = Math.min(1, gear);
  const gearSpr = Math.max(0, gear - 1);

  const gaitScale = THREE.MathUtils.smoothstep(moveMag, 0.04, 0.20);
  const stepEnv = THREE.MathUtils.smoothstep(moveMag, 0.04, 0.32);
  const strideHalf = Math.min(
    0.46,
    (0.31 + gearJog * 0.09 + gearSpr * 0.06) * (0.45 + 0.55 * stepEnv) * cad.strideMul,
  );

  if (isMoving) {
    // Advance phase so ground speed stays tightly matched to stance foot travel (capped <= 14.0 rad/s)
    const stanceFrac = 0.56 - gearJog * 0.10 - gearSpr * 0.10;
    const naturalRate = (spd * Math.PI * stanceFrac) / Math.max(0.18, strideHalf);
    const clampedBase = THREE.MathUtils.clamp(naturalRate, 4.6, 13.8);
    const phaseRate = Math.min(14.0, clampedBase * THREE.MathUtils.clamp(cad.freqMul, 0.85, 1.15));
    runtime.phase += phaseRate * dt * dirSign;
  } else {
    // Settle stride phase smoothly toward nearest neutral (0 or PI) where sin(phase) === 0
    const mod = ((runtime.phase % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    const targetP = mod < Math.PI * 0.5 ? 0 : mod < Math.PI * 1.5 ? Math.PI : Math.PI * 2;
    runtime.phase += (targetP - mod) * Math.min(1, dt * 8.5);
  }
  runtime.breathPhase += dt * pers.breathHz * Math.PI * 2;

  // Stop-Settle Weight Absorption Cushion
  if (runtime.prevMoveMag > 0.30 && moveMag < 0.08 && st < 0.5) {
    runtime.stopSettleT = 0.28;
  }
  if (runtime.stopSettleT > 0) {
    runtime.stopSettleT = Math.max(0, runtime.stopSettleT - dt);
  }
  runtime.prevMoveMag = THREE.MathUtils.lerp(runtime.prevMoveMag, moveMag, Math.min(1, dt * 12));
  const settleK = runtime.stopSettleT > 0 ? Math.sin((runtime.stopSettleT / 0.28) * Math.PI) : 0;

  const phase = runtime.phase;
  const sinP = Math.sin(phase);
  const cosP = Math.cos(phase);
  const breath = Math.sin(runtime.breathPhase);

  const strafeDominance = moveMag > 0.08
    ? THREE.MathUtils.clamp((Math.abs(lvx) - Math.abs(lvz) * 0.65) / Math.max(0.25, moveMag), 0, 1)
    : 0;
  const backpedal = lvz < -0.15 ? THREE.MathUtils.clamp(-lvz, 0, 1) : 0;

  // Normalized travel direction in local XZ (flip backpedal sign because dirSign handles reverse phase)
  const travelLen = Math.hypot(lvx, lvz);
  const travelDirX = travelLen > 0.05 ? (lvx * dirSign) / travelLen : 0;
  const travelDirZ = travelLen > 0.05 ? (lvz * dirSign) / travelLen : 1;

  // Compute Left & Right foot trajectories along the 4-pose gait cycle
  const uL = ((phase / (Math.PI * 2)) % 1 + 1) % 1;
  const uR = (uL + 0.5) % 1;
  const liftHeight = (0.095 + gearJog * 0.115 + gearSpr * 0.125) * (0.65 + 0.35 * moveMag);
  const footL = sampleFootCycle(uL, gear, strideHalf, liftHeight, dirSign);
  const footR = sampleFootCycle(uR, gear, strideHalf, liftHeight, dirSign);

  // Contrapposto Lateral Weight Shift + Supporting Hip Drop
  const weightShiftX = sinP * (0.036 - gearSpr * 0.018) * gaitScale * (1 - strafeDominance * 0.6);
  const hipDrop = Math.sin(phase - 0.25) * (0.040 - gearSpr * 0.012) * gaitScale * (1 - strafeDominance * 0.5);

  // 4-Pose Vertical Weight Bob: peaks before Contact/Passing, drops cleanly into Down absorption
  const idle = pers.idle;
  const basePelvisY = (idle.pelvisY ?? 0.96) + cad.pelvisBias - pers.walkBias.pelvisDrop * st * gaitScale;
  const standHeight = THREE.MathUtils.lerp(0.995 + cad.pelvisBias - gaitScale * 0.025, basePelvisY, st);
  const bobAmp = (0.022 + gearJog * 0.010 + gearSpr * 0.012) * cad.bobMul;
  const bobWave = Math.cos(phase * 2 - 0.85) * bobAmp * gaitScale;
  let desiredPelvisY =
    standHeight
    - gearSpr * 0.042 * moveMag
    - settleK * 0.025
    - squash * 0.22
    + bobWave * (1 - squash)
    + (1 - gaitScale) * breath * 0.009 * pers.breathAmp;

  out.rootX = weightShiftX;
  out.rootZ = settleK * 0.022;

  const stanceW = (idle.hipLZ ?? 0.08) * st + cad.stanceWidth;
  const footXBase = stanceW * 0.28;
  const footLX_local = footL.travel * travelDirX + footXBase;
  const footLZ_local = footL.travel * travelDirZ;
  const footRX_local = footR.travel * travelDirX - footXBase;
  const footRZ_local = footR.travel * travelDirZ;

  // Ground-contact foot coordinates & proximity for per-boot contact shadows
  const airProx = Math.max(0, 1 - Math.max(0, input.airY) / 0.35);
  const lProxWalk = THREE.MathUtils.clamp(1 - (footL.ankleY - ANKLE_GROUND_Y) / 0.18, 0, 1);
  const rProxWalk = THREE.MathUtils.clamp(1 - (footR.ankleY - ANKLE_GROUND_Y) / 0.18, 0, 1);
  runtime.footLShadowX = HIP_OFFSET_X + THREE.MathUtils.lerp(stanceW * 0.25, footLX_local, gaitScale);
  runtime.footLShadowZ = footLZ_local * gaitScale;
  runtime.footLGround01 = THREE.MathUtils.lerp(1, lProxWalk, gaitScale) * airProx;
  runtime.footRShadowX = -HIP_OFFSET_X + THREE.MathUtils.lerp(-stanceW * 0.25, footRX_local, gaitScale);
  runtime.footRShadowZ = footRZ_local * gaitScale;
  runtime.footRGround01 = THREE.MathUtils.lerp(1, rProxWalk, gaitScale) * airProx;

  // Clamp pelvisY against the max reach of the lower supporting foot so boots never pull off the floor
  if (gaitScale > 0.15) {
    const lowerAnkleY = Math.min(footL.ankleY, footR.ankleY);
    const lowerTravel = footL.ankleY <= footR.ankleY ? Math.hypot(footLX_local - weightShiftX, footLZ_local) : Math.hypot(footRX_local - weightShiftX, footRZ_local);
    const maxReachY = lowerAnkleY + Math.sqrt(Math.max(0.20, 0.875 * 0.875 - lowerTravel * lowerTravel));
    desiredPelvisY = Math.min(desiredPelvisY, maxReachY);
  }
  out.pelvisY = desiredPelvisY;

  // Upright, grounded carriage + natural hip roll counteracted by opposite shoulder tilt (contrapposto)
  out.rootPitch =
    (gearJog * 0.012 + gearSpr * 0.038) * Math.max(0, lvz) * gaitScale
    - backpedal * 0.03
    + (gearJog > 0.02 ? cad.pitchBias * st : 0);

  const pelvisYawWave = -cosP * (0.095 + gearJog * 0.04 + gearSpr * 0.05) * gaitScale;
  out.rootYaw =
    THREE.MathUtils.lerp(0, idle.rootYaw ?? 0, st * (1 - gaitScale * 0.5))
    + pelvisYawWave
    + strafeDominance * lvx * 0.16
    + turn * 0.06 * moveMag;
  out.rootRoll =
    THREE.MathUtils.clamp(hipDrop - lvx * 0.035 - turn * 0.045 * moveMag, -0.072, 0.072);

  // Split Spine with Progressive Phase Lag & Contrapposto Counter-Tilt
  const baseWaistX = THREE.MathUtils.lerp(0.0, idle.waistX ?? 0.03, st) + pers.walkBias.waistX * st * gaitScale;
  const baseWaistY = THREE.MathUtils.lerp(0.0, idle.waistY ?? -0.10, st) * (1 - gaitScale * 0.5);
  const baseChestX = THREE.MathUtils.lerp(0.0, idle.chestX ?? 0.03, st) + pers.walkBias.chestX * st * gaitScale;
  const baseChestY = THREE.MathUtils.lerp(0.0, idle.chestY ?? -0.16, st);

  const spineFwdLean = gearSpr * 0.042 * Math.max(0, lvz) * gaitScale + squash * 0.12 + settleK * 0.03;
  out.waistX = baseWaistX + spineFwdLean * 0.55;
  out.waistY =
    baseWaistY
    + Math.cos(phase - 0.20) * (0.055 + gearJog * 0.03 + gearSpr * 0.045) * gaitScale
    - strafeDominance * lvx * 0.12;
  out.waistZ = -hipDrop * 0.65 + turn * 0.03 * moveMag;

  out.chestX =
    baseChestX
    + spineFwdLean * 0.45
    + (1 - gaitScale) * breath * 0.016 * pers.breathAmp;
  out.chestY =
    baseChestY * (1 - gaitScale * 0.35)
    + Math.cos(phase - 0.34) * (0.085 + gearJog * 0.045 + gearSpr * 0.06) * gaitScale;
  out.chestZ = -hipDrop * 0.55 + turn * 0.02 * moveMag;

  // Head Stabilization + Gaze Look-Ahead into Turns
  out.headX = -(out.waistX + out.chestX) * 0.55 + (idle.headX ?? 0) * st * 0.45;
  if (Math.abs(turn) > 0.02 && st < 0.3) {
    out.headY = turn * 0.28 * moveMag;
    out.headYWeight = Math.min(0.65, Math.abs(turn) * 0.7 * moveMag);
  } else {
    out.headY = (idle.headY ?? 0) * st * (1 - gaitScale * 0.5);
    out.headYWeight = st > 0.3 ? (idle.headYWeight ?? 0.8) * (1 - gaitScale * 0.5) : 0;
  }
  out.headZ = -(out.waistZ + out.chestZ) * 0.45 - turn * 0.025 * moveMag;

  // Clavicle Protraction (0.36 rad lag) + Breathing Heave
  const clavLag = Math.cos(phase - 0.36) * (0.05 + gearSpr * 0.04) * gaitScale;
  out.clavLY = (idle.clavLY ?? 0) * st + clavLag;
  out.clavLZ = (idle.clavLZ ?? 0.04) * st + (1 - gaitScale) * breath * 0.024 * pers.breathAmp + gearSpr * 0.03 * moveMag;
  out.clavRY = (idle.clavRY ?? 0) * st - clavLag;
  out.clavRZ = (idle.clavRZ ?? -0.04) * st - (1 - gaitScale) * breath * 0.024 * pers.breathAmp - gearSpr * 0.03 * moveMag;

  // Solve Both Legs via 2-Bone Analytical IK
  solveLegTwoBoneIK(
    footLX_local - weightShiftX,
    footL.ankleY - desiredPelvisY,
    footLZ_local - out.rootZ,
    _legIkTmpL,
  );
  solveLegTwoBoneIK(
    footRX_local - weightShiftX,
    footR.ankleY - desiredPelvisY,
    footRZ_local - out.rootZ,
    _legIkTmpR,
  );

  const idleHipLX = THREE.MathUtils.lerp(-0.02, idle.hipLX ?? -0.22, st);
  const idleHipRX = THREE.MathUtils.lerp(0.02, idle.hipRX ?? 0.18, st);
  const idleKneeLX = THREE.MathUtils.lerp(0.08, idle.kneeLX ?? 0.30, st);
  const idleKneeRX = THREE.MathUtils.lerp(0.08, idle.kneeRX ?? 0.24, st);

  out.hipLX = THREE.MathUtils.lerp(idleHipLX, _legIkTmpL.valid ? _legIkTmpL.hipX : idleHipLX, gaitScale) - squash * 0.48 - settleK * 0.09;
  out.hipRX = THREE.MathUtils.lerp(idleHipRX, _legIkTmpR.valid ? _legIkTmpR.hipX : idleHipRX, gaitScale) - squash * 0.45 - settleK * 0.09;

  out.hipLZ = stanceW * (1 - gaitScale * 0.55) + (_legIkTmpL.valid ? _legIkTmpL.hipZ : 0) * gaitScale + sinP * Math.abs(lvx) * 0.14;
  out.hipRZ = -stanceW * (1 - gaitScale * 0.55) + (_legIkTmpR.valid ? _legIkTmpR.hipZ : 0) * gaitScale - sinP * Math.abs(lvx) * 0.14;
  out.hipLY = strafeDominance * lvx * 0.12;
  out.hipRY = strafeDominance * lvx * 0.12;

  out.kneeLX = THREE.MathUtils.lerp(idleKneeLX, _legIkTmpL.valid ? _legIkTmpL.kneeX : idleKneeLX, gaitScale) + squash * 0.84 + settleK * 0.18;
  out.kneeRX = THREE.MathUtils.lerp(idleKneeRX, _legIkTmpR.valid ? _legIkTmpR.kneeX : idleKneeRX, gaitScale) + squash * 0.80 + settleK * 0.18;

  // Ground-Parallel Ankle Compensation + Heel-Strike / Toe-Off Roll
  const restFootL = THREE.MathUtils.lerp(-0.04, idle.footLX ?? -0.08, st);
  const restFootR = THREE.MathUtils.lerp(-0.04, idle.footRX ?? -0.14, st);
  const flatFootL = -(out.rootPitch + out.hipLX + out.kneeLX);
  const flatFootR = -(out.rootPitch + out.hipRX + out.kneeRX);

  out.footLX = THREE.MathUtils.lerp(restFootL, flatFootL + footL.footPitchAdd, gaitScale) - squash * 0.24 - settleK * 0.07;
  out.footRX = THREE.MathUtils.lerp(restFootR, flatFootR + footR.footPitchAdd, gaitScale) - squash * 0.24 - settleK * 0.07;
  out.footLZ = -out.hipLZ * 0.65 - strafeDominance * lvx * 0.10;
  out.footRZ = -out.hipRZ * 0.65 - strafeDominance * lvx * 0.10;

  // Arms: Contralateral Phase-Lagged Wave Across Walk -> Jog -> Sprint
  const shLagL = Math.cos(phase - 0.40);
  const shLagR = -shLagL;
  const armAmp = (0.34 + gearJog * 0.26 + gearSpr * 0.28) * (1 - st * 0.62) * cad.armSwingMul * gaitScale;

  const restShLX = THREE.MathUtils.lerp(-0.06, idle.shLX ?? -0.62, st);
  const restShLY = THREE.MathUtils.lerp(0, idle.shLY ?? -0.26, st);
  const restShLZ = THREE.MathUtils.lerp(0.14, idle.shLZ ?? 0.22, st);
  const restElLX = THREE.MathUtils.lerp(-0.22 - gearJog * 0.72 - gearSpr * 0.30, idle.elLX ?? -1.05, st);

  const restShRX = THREE.MathUtils.lerp(-0.06, idle.shRX ?? -0.45, st);
  const restShRY = THREE.MathUtils.lerp(0, idle.shRY ?? 0.12, st);
  const restShRZ = THREE.MathUtils.lerp(-0.14, idle.shRZ ?? -0.26, st);
  const restElRX = THREE.MathUtils.lerp(-0.22 - gearJog * 0.72 - gearSpr * 0.30, idle.elRX ?? -0.88, st);

  const elLagL = Math.cos(phase - 0.62);
  const elLagR = -elLagL;
  const wristLagL = Math.cos(phase - 0.85);
  const wristLagR = -wristLagL;

  // Slight forward bias on runner elbows when jogging/sprinting
  const armRunPitchBias = -(gearJog * 0.14 + gearSpr * 0.10) * (1 - st * 0.75) * gaitScale;
  const crossArmInward = (gearJog * 0.10 + gearSpr * 0.10) * (1 - st) * gaitScale;

  out.shLX = restShLX + armRunPitchBias + shLagL * armAmp;
  out.shLY = restShLY - Math.max(0, -shLagL) * crossArmInward;
  out.shLZ = restShLZ + (1 - st) * (0.04 + gearSpr * 0.04) * gaitScale;
  out.elLX = restElLX - (0.14 + gearJog * 0.18 + gearSpr * 0.16) * Math.max(0, -elLagL) * gaitScale;
  out.wristLX = THREE.MathUtils.lerp(wristLagL * (0.14 + gearJog * 0.06) * gaitScale, idle.wristLX ?? 0, st);
  out.wristLY = (idle.wristLY ?? 0) * st;
  out.wristLZ = (idle.wristLZ ?? 0) * st;

  out.shRX = restShRX + armRunPitchBias + shLagR * armAmp;
  out.shRY = restShRY + Math.max(0, -shLagR) * crossArmInward;
  out.shRZ = restShRZ - (1 - st) * (0.04 + gearSpr * 0.04) * gaitScale;
  out.elRX = restElRX - (0.14 + gearJog * 0.18 + gearSpr * 0.16) * Math.max(0, -elLagR) * gaitScale;
  out.wristRX = THREE.MathUtils.lerp(wristLagR * (0.14 + gearJog * 0.06) * gaitScale, idle.wristRX ?? 0, st);
  out.wristRY = (idle.wristRY ?? 0) * st;
  out.wristRZ = (idle.wristRZ ?? 0) * st;

  out.twoHandWeight = st > 0.25 && !input.weaponDisarmed ? pers.twoHandDefault * (1 - input.block) : 0;

  // Guard / Block blend (uses style-specific guard silhouette)
  if (input.block > 0.02 || input.parryReady > 0.05) {
    const bw = Math.max(input.block, input.parryReady);
    const gp = pers.guard;
    if (gp.pelvisY !== undefined) out.pelvisY = THREE.MathUtils.lerp(out.pelvisY, gp.pelvisY + cad.pelvisBias, bw);
    if (gp.waistX !== undefined) out.waistX = THREE.MathUtils.lerp(out.waistX, gp.waistX, bw);
    if (gp.chestX !== undefined) out.chestX = THREE.MathUtils.lerp(out.chestX, gp.chestX, bw);
    if (gp.chestY !== undefined) out.chestY = THREE.MathUtils.lerp(out.chestY, gp.chestY, bw);
    out.shLX = THREE.MathUtils.lerp(out.shLX, gp.shLX ?? -1.04, bw);
    out.shLY = THREE.MathUtils.lerp(out.shLY, gp.shLY ?? -0.46, bw);
    out.shLZ = THREE.MathUtils.lerp(out.shLZ, gp.shLZ ?? 0.05, bw);
    out.elLX = THREE.MathUtils.lerp(out.elLX, gp.elLX ?? -1.28, bw);
    if (gp.shRX !== undefined) out.shRX = THREE.MathUtils.lerp(out.shRX, gp.shRX, bw);
    if (gp.shRY !== undefined) out.shRY = THREE.MathUtils.lerp(out.shRY, gp.shRY, bw);
    if (gp.shRZ !== undefined) out.shRZ = THREE.MathUtils.lerp(out.shRZ, gp.shRZ, bw);
    if (gp.elRX !== undefined) out.elRX = THREE.MathUtils.lerp(out.elRX, gp.elRX, bw);
    if (gp.wristRX !== undefined) out.wristRX = THREE.MathUtils.lerp(out.wristRX, gp.wristRX, bw);
    if (gp.wristRZ !== undefined) out.wristRZ = THREE.MathUtils.lerp(out.wristRZ, gp.wristRZ, bw);
    if (gp.twoHandWeight !== undefined) out.twoHandWeight = THREE.MathUtils.lerp(out.twoHandWeight, gp.twoHandWeight, bw);
  }

  // Nidhogg High / Mid / Low guard height modulation
  if (st > 0.3 && input.state === 'idle') {
    if (input.guardHeight === 'high') {
      out.shRX -= 0.68;
      out.shRZ += 0.12;
      out.elRX -= 0.22;
      out.chestX -= 0.08;
      out.wristRX -= 0.25;
      if (input.hasTwinWeapon) {
        out.shLX -= 0.64;
        out.shLZ -= 0.12;
      }
    } else if (input.guardHeight === 'low') {
      out.pelvisY -= 0.20;
      out.kneeLX += 0.36;
      out.kneeRX += 0.36;
      out.footLX -= 0.18;
      out.footRX -= 0.18;
      out.waistX += 0.14;
      out.chestX += 0.14;
      out.shRX += 0.34;
      out.wristRX += 0.28;
      if (input.hasTwinWeapon) out.shLX += 0.32;
    }
  }
}

const FORWARD_ROLL_CLIP: readonly Keyframe[] = [
  { t: 0.0, pose: { blendRate: 36, directRootPitch: true, twoHandWeight: 0 } },
  { t: 0.18, ease: 'easeInCubic', pose: { pelvisY: 0.66, rootZ: 0.12, rootPitch: 0.55, waistX: 0.55, chestX: 0.55, headX: 0.45, hipLX: -1.15, kneeLX: 1.85, hipRX: -1.15, kneeRX: 1.85, shLX: -1.1, shLZ: -0.25, elLX: -1.65, shRX: -1.1, shRZ: 0.25, elRX: -1.65 } },
  { t: 0.48, ease: 'linear', pose: { pelvisY: 0.46, rootZ: 0.16, rootPitch: Math.PI * 1.15, waistX: 0.72, chestX: 0.68, headX: 0.52, hipLX: -1.45, kneeLX: 2.15, hipRX: -1.45, kneeRX: 2.15 } },
  { t: 0.74, ease: 'easeOutQuad', pose: { pelvisY: 0.62, rootZ: 0.10, rootPitch: Math.PI * 1.92, waistX: 0.38, chestX: 0.32, headX: 0.15, hipLX: -0.95, kneeLX: 1.45, hipRX: -0.75, kneeRX: 1.25 } },
  { t: 1.0, ease: 'easeOutCubic', pose: { pelvisY: 0.92, rootZ: 0, rootPitch: Math.PI * 2, waistX: 0.10, chestX: 0.10, headX: -0.05, hipLX: -0.35, kneeLX: 0.48, hipRX: 0.25, kneeRX: 0.36, directRootPitch: true } },
];

const SIDE_EVADE_CLIP: readonly Keyframe[] = [
  { t: 0.0, pose: { blendRate: 40, twoHandWeight: 0 } },
  { t: 0.22, ease: 'easeOutExpo', pose: { pelvisY: 0.78, rootRoll: -0.46, rootYaw: 0.38, waistX: 0.18, waistZ: 0.22, chestX: 0.16, chestY: -0.32, hipLX: -0.68, hipLZ: 0.42, kneeLX: 0.98, hipRX: 0.32, hipRZ: -0.38, kneeRX: 0.68, shLX: -0.88, elLX: -1.32, shRX: -0.75, elRX: -1.25 } },
  { t: 0.65, ease: 'easeOutCubic', pose: { pelvisY: 0.84, rootRoll: -0.28, rootYaw: 0.22, waistX: 0.14, chestY: -0.18, hipLX: -0.48, hipLZ: 0.24, kneeLX: 0.68, hipRX: 0.26, kneeRX: 0.48 } },
  { t: 1.0, ease: 'easeInOutCubic', pose: { pelvisY: 0.93, rootRoll: 0, rootYaw: 0, waistZ: 0 } },
];

const BACKSTEP_HOP_CLIP: readonly Keyframe[] = [
  { t: 0.0, pose: { blendRate: 40, twoHandWeight: 0 } },
  { t: 0.20, ease: 'easeOutExpo', pose: { pelvisY: 1.02, rootPitch: -0.24, waistX: -0.12, chestX: -0.10, hipLX: -0.72, kneeLX: 1.24, footLX: 0.32, hipRX: 0.35, kneeRX: 0.45, shLX: -0.95, elLX: -1.25, shRX: -0.45, elRX: -1.05 } },
  { t: 0.62, ease: 'easeOutQuad', pose: { pelvisY: 0.94, rootPitch: -0.12, waistX: 0.08, chestX: 0.08, hipLX: -0.45, kneeLX: 0.85, hipRX: 0.38, kneeRX: 0.62 } },
  { t: 1.0, ease: 'bounceSettle', pose: { pelvisY: 0.86, rootPitch: 0, waistX: 0.16, chestX: 0.14, hipLX: -0.48, kneeLX: 0.72, hipRX: 0.32, kneeRX: 0.56 } },
];

export function evaluateDodge(
  dodgeLocalX: number,
  dodgeLocalZ: number,
  k: number,
  base: Readonly<RigPose>,
  out: RigPose,
): RigPose {
  if (dodgeLocalZ > 0.35) {
    return sampleKeyframeTrack(FORWARD_ROLL_CLIP, k, base, out);
  }
  if (dodgeLocalZ < -0.35 && Math.abs(dodgeLocalZ) >= Math.abs(dodgeLocalX)) {
    return sampleKeyframeTrack(BACKSTEP_HOP_CLIP, k, base, out);
  }
  sampleKeyframeTrack(SIDE_EVADE_CLIP, k, base, out);
  const sideSign = dodgeLocalX >= 0 ? 1 : -1;
  out.rootRoll *= sideSign;
  out.rootYaw *= sideSign;
  out.waistZ *= sideSign;
  out.chestY *= sideSign;
  if (sideSign < 0) {
    const tmpH = out.hipLX; out.hipLX = out.hipRX; out.hipRX = tmpH;
    const tmpK = out.kneeLX; out.kneeLX = out.kneeRX; out.kneeRX = tmpK;
  }
  return out;
}

export function evaluateHitReaction(
  reaction: HitReaction | undefined,
  progress01: number,
  base: Readonly<RigPose>,
  out: RigPose,
): RigPose {
  const clip = HIT_REACTION_CLIPS[reaction ?? 'chest_recoil'] ?? HIT_REACTION_CLIPS.chest_recoil;
  return sampleKeyframeTrack(clip, progress01, base, out);
}

export function evaluateParryDeflect(
  deflectT: number,
  riposte: number,
  style: StyleId,
  base: Readonly<RigPose>,
  out: RigPose,
): RigPose {
  copyRigPose(out, base);
  if (deflectT > 0.001) {
    const p = 1 - Math.min(1, deflectT / 0.34);
    const snap = p < 0.3 ? evalEase('easeOutExpo', p / 0.3) : 1 - evalEase('easeInOutCubic', (p - 0.3) / 0.7);
    const isShield = style === 'murmillo' || style === 'hoplomachus';
    out.blendRate = p < 0.35 ? 110 : 24;
    out.pelvisY -= 0.08 * snap;
    out.rootYaw += 0.34 * snap;
    out.waistY += 0.28 * snap;
    out.chestY += 0.36 * snap;
    out.chestX -= 0.14 * snap;
    if (isShield) {
      out.shLX = THREE.MathUtils.lerp(out.shLX, -1.32, snap);
      out.shLY = THREE.MathUtils.lerp(out.shLY, 0.25, snap);
      out.shLZ = THREE.MathUtils.lerp(out.shLZ, 0.78, snap);
      out.elLX = THREE.MathUtils.lerp(out.elLX, -0.58, snap);
      out.shRX = THREE.MathUtils.lerp(out.shRX, 0.35, snap);
      out.elRX = THREE.MathUtils.lerp(out.elRX, -1.45, snap);
    } else {
      out.shRX = THREE.MathUtils.lerp(out.shRX, -1.35, snap);
      out.shRZ = THREE.MathUtils.lerp(out.shRZ, -0.82, snap);
      out.elRX = THREE.MathUtils.lerp(out.elRX, -0.45, snap);
      out.wristRY += 0.65 * snap;
      out.shLX = THREE.MathUtils.lerp(out.shLX, -0.85, snap);
      out.shLZ = THREE.MathUtils.lerp(out.shLZ, 0.72, snap);
    }
    out.twoHandWeight = 0;
    return out;
  }

  if (riposte > 0.1) {
    // Dramatic Soulcalibur riposte-ready counter-coil
    out.pelvisY -= 0.06;
    out.waistY -= 0.24 * riposte;
    out.chestY -= 0.32 * riposte;
    out.clavRZ += 0.14 * riposte;
    out.shRX -= 0.32 * riposte;
    out.elRX -= 0.42 * riposte;
    out.wristRX -= 0.28 * riposte;
  }
  return out;
}

export function evaluateFinisher(
  choreo: FinisherChoreo,
  fk: number,
  base: Readonly<RigPose>,
  out: RigPose,
): RigPose {
  const clip = FINISHER_CLIPS[choreo] ?? FINISHER_CLIPS.gladius_throat;
  return sampleKeyframeTrack(clip, fk, base, out);
}

export function applyDazedAndCrippled(
  input: GladiatorAnimInput,
  runtime: GladiatorAnimRuntime,
  pose: RigPose,
): void {
  const t = input.elapsedTime;
  if (input.dazed > 0 && input.state === 'idle') {
    const sway = Math.sin(t * 5.2);
    const wobble = Math.cos(t * 2.6);
    pose.pelvisY -= 0.08 + Math.abs(sway) * 0.05;
    pose.waistX += 0.22;
    pose.waistZ += sway * 0.16;
    pose.chestX += 0.18;
    pose.chestZ += wobble * 0.22;
    pose.headX = 0.34 + Math.sin(t * 3.8) * 0.08;
    pose.shLX = -0.22;
    pose.shRX = -0.22;
    pose.elLX = -0.55;
    pose.elRX = -0.55;
    pose.kneeLX += 0.28 + Math.max(0, sway) * 0.22;
    pose.kneeRX += 0.28 + Math.max(0, -sway) * 0.22;
    pose.twoHandWeight *= 0.25;
  }

  if (input.legLBroken || input.legRBroken) {
    const limpSin = Math.sin(runtime.phase);
    const limpWeight = Math.max(0, limpSin);
    if (input.legLBroken && !input.legRBroken) {
      pose.rootRoll += 0.18 + limpWeight * 0.10;
      pose.pelvisY -= 0.12 * limpWeight;
      pose.hipLX *= 0.36;
      pose.kneeLX = 0.16;
      pose.footLX = 0.34;
      pose.waistZ -= 0.12;
      pose.clavLZ -= 0.12;
    } else if (input.legRBroken && !input.legLBroken) {
      pose.rootRoll -= 0.18 + limpWeight * 0.10;
      pose.pelvisY -= 0.12 * limpWeight;
      pose.hipRX *= 0.36;
      pose.kneeRX = 0.16;
      pose.footRX = 0.34;
      pose.waistZ += 0.12;
      pose.clavRZ += 0.12;
    } else {
      pose.pelvisY -= 0.16;
      pose.hipLX *= 0.38;
      pose.hipRX *= 0.38;
      pose.kneeLX = 0.35;
      pose.kneeRX = 0.35;
    }
  }

  if (input.armRCrippled && input.state === 'idle') {
    pose.clavRZ -= 0.14;
    pose.shRX += 0.36 + Math.sin(t * 20) * 0.05;
    pose.elRX += 0.28;
    pose.twoHandWeight = 0;
  }
}

export interface ArmIKResult {
  shLX: number;
  shLY: number;
  shLZ: number;
  elLX: number;
  valid: boolean;
}

const _ikShoulderToTarget = new THREE.Vector3();
const _ikUpperDir = new THREE.Vector3();
const _ikBendNormal = new THREE.Vector3();
const _ikCrossDir = new THREE.Vector3();
const _ikElbowPos = new THREE.Vector3();
const _ikForeDir = new THREE.Vector3();
const _ikPole = new THREE.Vector3();
const _ikX = new THREE.Vector3();
const _ikY = new THREE.Vector3();
const _ikZ = new THREE.Vector3();
const _ikMat = new THREE.Matrix4();
const _ikEuler = new THREE.Euler(0, 0, 0, 'XYZ');

/**
 * Exact 2-bone analytical IK for the left arm in `clavL` local space.
 * Shoulder pivot is `(0.15, 0, 0)`, upper arm = 0.31m, forearm+hand = 0.28m.
 */
export function solveLeftArmTwoHandIK(
  targetInClavL: THREE.Vector3,
  out: ArmIKResult,
  l1 = 0.31,
  l2 = 0.28,
): ArmIKResult {
  if (!Number.isFinite(targetInClavL.x) || !Number.isFinite(targetInClavL.y) || !Number.isFinite(targetInClavL.z)) {
    out.valid = false;
    return out;
  }

  _ikShoulderToTarget.set(targetInClavL.x - 0.15, targetInClavL.y, targetInClavL.z);
  const rawD = _ikShoulderToTarget.length();
  const minD = Math.max(0.06, Math.abs(l1 - l2) + 0.02);
  const maxD = l1 + l2 - 0.012;
  const d = THREE.MathUtils.clamp(rawD, minD, maxD);

  if (rawD < 1e-5) {
    _ikUpperDir.set(0, -1, 0);
  } else {
    _ikUpperDir.copy(_ikShoulderToTarget).divideScalar(rawD);
  }

  // Law of cosines for shoulder angle alpha and elbow bend angle beta
  const cosAlpha = THREE.MathUtils.clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1);
  const sinAlpha = Math.sqrt(Math.max(0, 1 - cosAlpha * cosAlpha));
  const cosBeta = THREE.MathUtils.clamp((l1 * l1 + l2 * l2 - d * d) / (2 * l1 * l2), -1, 1);
  const beta = Math.acos(cosBeta);
  const elLX = -(Math.PI - beta);

  // Pole vector biases elbow outward (+X), down (-Y), slightly back (-Z)
  _ikPole.set(0.55, -0.60, -0.35);
  _ikBendNormal.copy(_ikPole).addScaledVector(_ikUpperDir, -_ikPole.dot(_ikUpperDir));
  if (_ikBendNormal.lengthSq() < 1e-6) {
    _ikBendNormal.set(1, 0, 0).addScaledVector(_ikUpperDir, -_ikUpperDir.x);
  }
  _ikBendNormal.normalize();

  // Elbow world-in-clavL position
  _ikElbowPos
    .copy(_ikUpperDir)
    .multiplyScalar(l1 * cosAlpha)
    .addScaledVector(_ikBendNormal, l1 * sinAlpha);

  // Upper arm direction (shoulder -> elbow) and forearm direction (elbow -> clamped target)
  const upperLen = _ikElbowPos.length() || 1;
  _ikY.copy(_ikElbowPos).divideScalar(-upperLen); // -Y points along upper arm

  _ikForeDir.copy(_ikUpperDir).multiplyScalar(d).sub(_ikElbowPos);
  if (_ikForeDir.lengthSq() < 1e-6) {
    _ikForeDir.copy(_ikBendNormal).negate();
  } else {
    _ikForeDir.normalize();
  }

  // Z axis of shoulder frame points along the forearm's forward bend plane (+Z)
  _ikZ.copy(_ikForeDir).addScaledVector(_ikY, -_ikForeDir.dot(_ikY));
  if (_ikZ.lengthSq() < 1e-6) {
    _ikZ.copy(_ikBendNormal).negate().addScaledVector(_ikY, _ikBendNormal.dot(_ikY));
  }
  _ikZ.normalize();

  // Right-handed orthonormal basis: x = y x z
  _ikCrossDir.crossVectors(_ikY, _ikZ);
  if (_ikCrossDir.lengthSq() < 1e-6) {
    out.valid = false;
    return out;
  }
  _ikX.copy(_ikCrossDir).normalize();
  _ikZ.crossVectors(_ikX, _ikY).normalize();

  _ikMat.makeBasis(_ikX, _ikY, _ikZ);
  _ikEuler.setFromRotationMatrix(_ikMat, 'XYZ');

  out.shLX = _ikEuler.x;
  out.shLY = _ikEuler.y;
  out.shLZ = _ikEuler.z;
  out.elLX = THREE.MathUtils.clamp(elLX, -2.55, 0);
  out.valid = Number.isFinite(out.shLX) && Number.isFinite(out.shLY) && Number.isFinite(out.shLZ) && Number.isFinite(out.elLX);
  return out;
}

const _basePoseScratch = createDefaultRigPose();

export function evaluateGladiatorPose(
  input: GladiatorAnimInput,
  runtime: GladiatorAnimRuntime,
  out: RigPose,
): RigPose {
  const styleId = resolveStyleFromGear(input.style, input.weapon);
  const pers = STYLE_PERSONALITIES[styleId] ?? STYLE_PERSONALITIES.murmillo;
  const cad = resolveSpeciesCadence(input.species, input.elfOrcMorph);

  // Seated Akira / Tron Light-Cycle riding pose
  if (input.ridingCycle) {
    runtime.footLGround01 = 0;
    runtime.footRGround01 = 0;
    copyRigPose(out, createDefaultRigPose());
    const spd01 = THREE.MathUtils.clamp(input.cycleSpeed01, 0, 1);
    const lean = THREE.MathUtils.clamp(input.cycleLean, -0.6, 0.6);
    const turbo = input.cycleTurbo;
    const drift = input.cycleDrift;
    const vib = Math.sin(input.elapsedTime * (22 + spd01 * 20)) * (0.004 + spd01 * 0.006);

    out.pelvisY = 0.74 - spd01 * 0.04 - (turbo ? 0.04 : 0) + vib;
    out.rootZ = -0.24 - (turbo ? 0.03 : 0);
    out.rootRoll = lean * 1.12;
    out.rootPitch = turbo ? 0.06 : -0.02 + spd01 * 0.04;
    out.rootYaw = -lean * 0.14;

    const torsoLean = 0.56 + spd01 * 0.28 + (turbo ? 0.18 : 0);
    out.waistX = torsoLean * 0.55;
    out.waistY = -lean * 0.12;
    out.waistZ = lean * 0.09;
    out.chestX = torsoLean * 0.45;
    out.chestY = -lean * 0.10;
    out.chestZ = lean * 0.07;

    out.headX = -torsoLean * 0.78;
    out.headY = -lean * 0.52;
    out.headYWeight = 1.0;

    const stopBlend = spd01 < 0.08 ? 1 - spd01 / 0.08 : 0;
    const leftHang = drift && lean < -0.18 ? 1 : 0;
    const rightHang = drift && lean > 0.18 ? 1 : 0;
    out.hipLX = THREE.MathUtils.lerp(-1.18 - leftHang * 0.14, -0.54, stopBlend);
    out.hipRX = -1.18 - rightHang * 0.14;
    out.hipLZ = THREE.MathUtils.lerp(0.36 + leftHang * 0.22, 0.54, stopBlend);
    out.hipRZ = -0.36 - rightHang * 0.22;
    out.kneeLX = THREE.MathUtils.lerp(2.15, 0.78, stopBlend);
    out.kneeRX = 2.15;
    out.footLX = THREE.MathUtils.lerp(0.28, -0.08, stopBlend);
    out.footRX = 0.28;

    const steer = THREE.MathUtils.clamp(-lean * 1.4, -0.6, 0.6);
    out.shLX = -1.16 - spd01 * 0.12 - (turbo ? 0.10 : 0) + steer * 0.16;
    out.shRX = -1.16 - spd01 * 0.12 - (turbo ? 0.10 : 0) - steer * 0.16;
    out.shLY = -0.14;
    out.shRY = 0.14;
    out.shLZ = 0.24 + (turbo ? 0.08 : 0);
    out.shRZ = -0.24 - (turbo ? 0.08 : 0);
    out.elLX = -0.68 - (turbo ? 0.26 : 0) - steer * 0.12;
    out.elRX = -0.68 - (turbo ? 0.26 : 0) + steer * 0.12;
    out.twoHandWeight = 0;
    out.blendRate = 18;
    return sanitizeRigPose(out);
  }

  // Base locomotion + stance pose
  evaluateLocomotion(input, runtime, pers, cad, _basePoseScratch);
  copyRigPose(out, _basePoseScratch);
  out.blendRate = input.parryReady > 0.1 ? 26 : 18;
  const k = Math.max(0, Math.min(1, Number.isFinite(input.progress) ? input.progress : 0));

  if (input.state === 'dodge') {
    evaluateDodge(input.dodgeLocalX, input.dodgeLocalZ, k, _basePoseScratch, out);
  } else if (input.diveKicking) {
    out.rootPitch = -0.95;
    out.waistX = 0.12;
    out.chestX = 0.12;
    out.hipRX = -1.35; out.kneeRX = 0.05; out.footRX = 0.45;
    out.hipLX = 0.55; out.kneeLX = 1.15; out.footLX = 0.35;
    out.shLX = -0.5; out.shRX = 0.45;
    out.twoHandWeight = 0;
    out.blendRate = 34;
  } else if (input.airY > 0.14 && input.state === 'idle') {
    out.rootPitch = 0.14 * input.localVz;
    out.waistX = 0.10;
    out.chestX = 0.10;
    out.hipLX = -0.78; out.kneeLX = 1.12; out.footLX = 0.25;
    out.hipRX = -0.32; out.kneeRX = 1.28; out.footRX = 0.36;
    out.shLX = -0.68; out.elLX = -0.85;
    out.shRX = 0.28; out.elRX = -0.75;
    out.twoHandWeight = 0;
    out.blendRate = 18;
  } else if (input.airY > 0.12 && input.state === 'stagger') {
    out.rootPitch = -0.75;
    out.waistX = -0.18;
    out.chestX = -0.18;
    out.shLZ = 0.9; out.shRZ = -0.9;
    out.hipLX = -0.55; out.hipRX = -0.3;
    out.kneeLX = 0.8; out.kneeRX = 0.9;
    out.twoHandWeight = 0;
    out.blendRate = 24;
  } else if (input.state === 'stagger') {
    if (input.hitReactionT > 0) {
      const rp = 1 - Math.min(1, input.hitReactionT / 0.42);
      evaluateHitReaction(input.hitReaction, rp, _basePoseScratch, out);
    } else {
      const h = input.hurt;
      out.waistX = -0.22 * h;
      out.chestX = -0.22 * h;
      out.headX = -0.35 * h;
      out.shLZ = 0.65 * h + 0.18;
      out.shRZ = -0.65 * h - 0.18;
      out.shLX = -0.2; out.shRX = -0.2;
      out.twoHandWeight = 0;
      out.blendRate = 24;
    }
  } else if (input.atk && (input.state === 'windup' || input.state === 'strike' || input.state === 'recover')) {
    const motion = input.motion ?? 'slash';
    const clip = ATTACK_CLIPS[motion] ?? ATTACK_CLIPS.slash;
    const frames = input.state === 'windup' ? clip.windup : input.state === 'strike' ? clip.strike : clip.recover;
    sampleKeyframeTrack(frames, k, _basePoseScratch, out);

    // Weapon-specific adjustments on shared motion archetypes
    if (motion === 'thrust' && (input.atk === 'heavy' || input.atk === 'light3')) {
      out.rootZ *= 1.18;
      out.chestX += 0.10;
    }
    if (motion === 'backhand' && input.hasTwinWeapon) {
      out.shLX = out.shRX;
      out.shLZ = -out.shRZ;
      out.elLX = out.elRX;
      out.wristLY = -out.wristRY;
      out.twoHandWeight = 0;
    }
    if (input.weapon === 'gladius' || input.weapon === 'twinSica') {
      out.twoHandWeight = 0;
    } else if (input.weapon === 'warhammer' && motion !== 'netThrow' && !(motion === 'bash' && styleId === 'murmillo')) {
      out.twoHandWeight = Math.max(out.twoHandWeight, input.state === 'strike' || input.state === 'windup' ? 0.95 : 0.85);
    }
    if (styleId === 'murmillo' && motion === 'bash') out.twoHandWeight = 0;
    if (input.weaponDisarmed) out.twoHandWeight = 0;

    // Weapon lag / counterweight follow-through
    const massLag = input.weapon === 'warhammer' ? 0.24 : input.weapon === 'spear' || input.weapon === 'trident' ? 0.14 : 0.07;
    out.weaponTiltX =
      input.state === 'windup' ? -massLag * k
      : input.state === 'strike' ? massLag * 1.15 * k
      : massLag * 0.85 * (1 - k);
  }

  // Overrides: Finisher 3-beat choreography, Parry deflect/riposte, Taunt, Dazed, Wall-Splat
  if (input.finisherT > 0 && input.finisherChoreo) {
    const fk = 1 - Math.min(1, input.finisherT / 0.65);
    evaluateFinisher(input.finisherChoreo, fk, _basePoseScratch, out);
  } else if (input.parryDeflectT > 0 || (input.riposte > 0.1 && input.state === 'idle')) {
    evaluateParryDeflect(input.parryDeflectT, input.riposte, styleId, out, out);
  }

  if (input.taunting > 0 && input.state === 'idle') {
    const tk = 1 - Math.min(1, input.taunting / 0.9);
    sampleKeyframeTrack(pers.taunt, tk, _basePoseScratch, out);
  }

  applyDazedAndCrippled(input, runtime, out);

  if (input.wallSplat > 0) {
    out.waistX = 0.24;
    out.chestX = 0.24;
    out.headX = 0.35;
    out.shLX = -0.25;
    out.shRX = -0.25;
    out.twoHandWeight = 0;
  }

  // Track chest yaw angular velocity so cape/ribbons/ponytail whip on slashes
  const dt = Math.max(0, Math.min(0.05, input.dt));
  if (dt > 0.0001) {
    const rawVel = (out.chestY + out.waistY + out.rootYaw - runtime.prevChestYaw) / dt;
    runtime.chestYawVel = THREE.MathUtils.lerp(runtime.chestYawVel, THREE.MathUtils.clamp(rawVel, -18, 18), Math.min(1, dt * 18));
    runtime.prevChestYaw = out.chestY + out.waistY + out.rootYaw;
  }

  return sanitizeRigPose(out);
}
