import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import type { FinisherChoreo, HitReaction } from '../arena/combat';
import { STYLE_IDS, type MoveMotion, type StyleId } from '../arena/styles';
import type { WeaponFamily } from '../rpg/items';
import type { SpeciesId } from '../rpg/species';
import {
  ATTACK_CLIPS,
  createDefaultRigPose,
  createGladiatorAnimRuntime,
  createSpringChain,
  evalEase,
  evaluateDodge,
  evaluateFinisher,
  evaluateGladiatorPose,
  evaluateHitReaction,
  evaluateParryDeflect,
  FINISHER_CLIPS,
  HIT_REACTION_CLIPS,
  NUMERIC_RIG_CHANNELS,
  resolveSpeciesCadence,
  resolveStyleFromGear,
  sampleKeyframeTrack,
  solveLeftArmTwoHandIK,
  solveLegTwoBoneIK,
  LEG_L1,
  LEG_L2,
  stepSpringChain,
  STYLE_PERSONALITIES,
  type ArmIKResult,
  type EaseKind,
  type GladiatorAnimInput,
  type LegIKResult,
  type RigPose,
} from '../art/gladiatorAnim';

const ALL_EASES: EaseKind[] = [
  'linear',
  'easeInQuad',
  'easeOutQuad',
  'easeInCubic',
  'easeOutCubic',
  'easeOutExpo',
  'easeInOutCubic',
  'snapStrike',
  'overshoot',
  'anticipation',
  'bounceSettle',
];

const ALL_MOTIONS: MoveMotion[] = [
  'slash',
  'backhand',
  'thrust',
  'overhead',
  'twinSlash',
  'twinCross',
  'sweep',
  'crush',
  'netThrow',
  'bash',
];

const ALL_FINISHERS: FinisherChoreo[] = [
  'spear_impale',
  'twin_scissor',
  'hammer_flatten',
  'trident_pin',
  'gladius_throat',
];

const ALL_REACTIONS: HitReaction[] = ['head_snap', 'gut_crunch', 'chest_recoil', 'leg_trip'];

const ALL_SPECIES: SpeciesId[] = ['human', 'cat', 'dragon', 'demon', 'elf', 'halfling', 'giant'];

const STYLE_WEAPON: Record<StyleId, WeaponFamily> = {
  murmillo: 'gladius',
  dimachaerus: 'twinSica',
  executioner: 'warhammer',
  retiarius: 'trident',
  hoplomachus: 'spear',
};

function makeBaseInput(overrides: Partial<GladiatorAnimInput> = {}): GladiatorAnimInput {
  return {
    dt: 1 / 60,
    elapsedTime: 1.0,
    style: 'murmillo',
    species: 'human',
    elfOrcMorph: 0.2,
    weapon: 'gladius',
    state: 'idle',
    atk: null,
    motion: undefined,
    progress: 0,
    block: 0,
    telegraph: 0,
    hurt: 0,
    stance: 1,
    localVx: 0,
    localVz: 0,
    speedMps: 0,
    accelLocalX: 0,
    accelLocalZ: 0,
    dodgeLocalX: 0,
    dodgeLocalZ: 0,
    sprint: 0,
    turnRate: 0,
    landSquash: 0,
    parryReady: 0,
    parryDeflectT: 0,
    riposte: 0,
    dazed: 0,
    guardHeight: 'mid',
    weaponDisarmed: false,
    airY: 0,
    airVy: 0,
    diveKicking: false,
    wallSplat: 0,
    hitReaction: undefined,
    hitReactionT: 0,
    finisherChoreo: undefined,
    finisherT: 0,
    taunting: 0,
    ridingCycle: false,
    cycleLean: 0,
    cycleSpeed01: 0,
    cycleTurbo: false,
    cycleDrift: false,
    legLBroken: false,
    legRBroken: false,
    armRCrippled: false,
    hasTwinWeapon: false,
    ...overrides,
  };
}

function expectPoseFiniteAndBounded(pose: RigPose) {
  for (const ch of NUMERIC_RIG_CHANNELS) {
    const val = pose[ch];
    expect(Number.isFinite(val)).toBe(true);
  }
  expect(pose.pelvisY).toBeGreaterThanOrEqual(0.3);
  expect(pose.pelvisY).toBeLessThanOrEqual(1.6);
  expect(pose.kneeLX).toBeGreaterThanOrEqual(0);
  expect(pose.kneeRX).toBeGreaterThanOrEqual(0);
  expect(pose.twoHandWeight).toBeGreaterThanOrEqual(0);
  expect(pose.twoHandWeight).toBeLessThanOrEqual(1);
}

describe('gladiatorAnim — PS1 kinetic keyframe, IK & spring animation engine', () => {
  it('evaluates all easing curves cleanly with accurate endpoints, overshoot & anticipation', () => {
    for (const kind of ALL_EASES) {
      expect(evalEase(kind, 0)).toBeCloseTo(0, 5);
      expect(evalEase(kind, 1)).toBeCloseTo(1, 5);
      expect(evalEase(kind, -0.5)).toBeCloseTo(0, 5);
      expect(evalEase(kind, 2.0)).toBeCloseTo(1, 5);
      for (let i = 0; i <= 20; i++) {
        const v = evalEase(kind, i / 20);
        expect(Number.isFinite(v)).toBe(true);
      }
    }
    expect(evalEase('overshoot', 0.6)).toBeGreaterThan(1.02);
    expect(evalEase('anticipation', 0.3)).toBeLessThan(0);
    expect(evalEase('snapStrike', 0.65)).toBeGreaterThan(0.85);
    expect(evalEase('snapStrike', 0.1)).toBeLessThan(0.08);
  });

  it('samples multi-keyframe sparse tracks smoothly across windup -> strike -> recover', () => {
    const base = createDefaultRigPose();
    const out = createDefaultRigPose();
    const clip = ATTACK_CLIPS.slash;
    const pWind0 = sampleKeyframeTrack(clip.windup, 0, base, copyPose(base));
    const pWind1 = sampleKeyframeTrack(clip.windup, 1, base, out);
    expectPoseFiniteAndBounded(pWind0);
    expectPoseFiniteAndBounded(pWind1);
    expect(pWind1.chestY).toBeLessThan(-0.5);

    const pStrikeMid = sampleKeyframeTrack(clip.strike, 0.5, base, createDefaultRigPose());
    const pStrikeEnd = sampleKeyframeTrack(clip.strike, 1.0, base, createDefaultRigPose());
    expectPoseFiniteAndBounded(pStrikeMid);
    expectPoseFiniteAndBounded(pStrikeEnd);
    expect(pStrikeEnd.chestY).toBeGreaterThan(0.4);
    expect(pStrikeMid.blendRate).toBeGreaterThanOrEqual(90);
  });

  it('defines distinct idle, guard, and taunt silhouettes for all 5 fighting styles', () => {
    const idleSignatures = new Set<string>();
    const guardSignatures = new Set<string>();
    const tauntSignatures = new Set<string>();

    for (const sid of STYLE_IDS) {
      const rt = createGladiatorAnimRuntime();
      const weapon = STYLE_WEAPON[sid];
      expect(resolveStyleFromGear(undefined, weapon)).toBe(sid);

      const idlePose = evaluateGladiatorPose(
        makeBaseInput({ style: sid, weapon, hasTwinWeapon: weapon === 'twinSica' }),
        rt,
        createDefaultRigPose(),
      );
      const guardPose = evaluateGladiatorPose(
        makeBaseInput({ style: sid, weapon, block: 1, hasTwinWeapon: weapon === 'twinSica' }),
        rt,
        createDefaultRigPose(),
      );
      const tauntPose = evaluateGladiatorPose(
        makeBaseInput({ style: sid, weapon, taunting: 0.45, hasTwinWeapon: weapon === 'twinSica' }),
        rt,
        createDefaultRigPose(),
      );

      expectPoseFiniteAndBounded(idlePose);
      expectPoseFiniteAndBounded(guardPose);
      expectPoseFiniteAndBounded(tauntPose);

      idleSignatures.add(`${idlePose.pelvisY.toFixed(2)}:${idlePose.chestY.toFixed(2)}:${idlePose.shRX.toFixed(2)}:${idlePose.twoHandWeight.toFixed(1)}`);
      guardSignatures.add(`${guardPose.shLX.toFixed(2)}:${guardPose.shRX.toFixed(2)}:${guardPose.elRX.toFixed(2)}`);
      tauntSignatures.add(`${tauntPose.shRX.toFixed(2)}:${tauntPose.chestX.toFixed(2)}:${tauntPose.shLX.toFixed(2)}`);

      expect(STYLE_PERSONALITIES[sid].taunt.length).toBeGreaterThanOrEqual(4);
    }

    expect(idleSignatures.size).toBe(5);
    expect(guardSignatures.size).toBe(5);
    expect(tauntSignatures.size).toBe(5);
  });

  it('evaluates full-body kinetic chains across all 10 attack motions and 5 finishers', () => {
    const rt = createGladiatorAnimRuntime();
    for (const motion of ALL_MOTIONS) {
      for (const state of ['windup', 'strike', 'recover'] as const) {
        for (const prog of [0, 0.35, 0.72, 1]) {
          const pose = evaluateGladiatorPose(
            makeBaseInput({
              state,
              atk: motion === 'crush' || motion === 'netThrow' ? 'heavy' : motion === 'bash' ? 'bash' : 'light',
              motion,
              progress: prog,
              style: motion === 'crush' || motion === 'sweep' ? 'executioner' : motion === 'twinCross' || motion === 'twinSlash' ? 'dimachaerus' : 'murmillo',
              weapon: motion === 'crush' || motion === 'sweep' ? 'warhammer' : motion === 'twinCross' || motion === 'twinSlash' ? 'twinSica' : 'gladius',
            }),
            rt,
            createDefaultRigPose(),
          );
          expectPoseFiniteAndBounded(pose);
          if (state === 'strike') expect(pose.blendRate).toBeGreaterThanOrEqual(90);
        }
      }
    }

    for (const fin of ALL_FINISHERS) {
      expect(FINISHER_CLIPS[fin].length).toBeGreaterThanOrEqual(5);
      const out1 = evaluateFinisher(fin, 0.25, createDefaultRigPose(), createDefaultRigPose());
      const out2 = evaluateFinisher(fin, 0.50, createDefaultRigPose(), createDefaultRigPose());
      const out3 = evaluateFinisher(fin, 0.90, createDefaultRigPose(), createDefaultRigPose());
      expectPoseFiniteAndBounded(out1);
      expectPoseFiniteAndBounded(out2);
      expectPoseFiniteAndBounded(out3);
    }
  });

  it('evaluates all 4 hit reactions, 3 directional dodges, parry deflect, dazed, crippled, and Light-Cycle poses', () => {
    const rt = createGladiatorAnimRuntime();
    const base = createDefaultRigPose();

    for (const rx of ALL_REACTIONS) {
      expect(HIT_REACTION_CLIPS[rx].length).toBeGreaterThanOrEqual(3);
      for (const p of [0, 0.2, 0.6, 1]) {
        const out = evaluateHitReaction(rx, p, base, createDefaultRigPose());
        expectPoseFiniteAndBounded(out);
      }
    }

    // Forward roll, side evade, backstep hop
    const rollMid = evaluateDodge(0, 1, 0.5, base, createDefaultRigPose());
    expect(rollMid.directRootPitch).toBe(true);
    expect(rollMid.rootPitch).toBeGreaterThan(2.0);
    expectPoseFiniteAndBounded(rollMid);

    const sideLeft = evaluateDodge(-1, 0, 0.3, base, createDefaultRigPose());
    const sideRight = evaluateDodge(1, 0, 0.3, base, createDefaultRigPose());
    expect(sideLeft.rootRoll).toBe(-sideRight.rootRoll);
    expectPoseFiniteAndBounded(sideLeft);
    expectPoseFiniteAndBounded(sideRight);

    const backHop = evaluateDodge(0, -1, 0.3, base, createDefaultRigPose());
    expect(backHop.directRootPitch).toBe(false);
    expectPoseFiniteAndBounded(backHop);

    // Parry deflect & riposte
    const deflect = evaluateParryDeflect(0.24, 1, 'murmillo', base, createDefaultRigPose());
    expectPoseFiniteAndBounded(deflect);

    // Dazed & crippled + Light-Cycle
    const dazed = evaluateGladiatorPose(
      makeBaseInput({ dazed: 1.5, legLBroken: true, armRCrippled: true }),
      rt,
      createDefaultRigPose(),
    );
    expectPoseFiniteAndBounded(dazed);

    const cycle = evaluateGladiatorPose(
      makeBaseInput({ ridingCycle: true, cycleLean: 0.4, cycleSpeed01: 0.9, cycleTurbo: true }),
      rt,
      createDefaultRigPose(),
    );
    expectPoseFiniteAndBounded(cycle);
    expect(cycle.pelvisY).toBeLessThan(0.8);
  });

  it('provides distinct locomotion cadences across all 7 species', () => {
    const cadences = new Set<string>();
    for (const sp of ALL_SPECIES) {
      const c = resolveSpeciesCadence(sp, 0.5);
      expect(c.freqMul).toBeGreaterThan(0.5);
      expect(c.strideMul).toBeGreaterThan(0.5);
      expect(c.bobMul).toBeGreaterThan(0.4);
      cadences.add(`${c.freqMul.toFixed(2)}:${c.strideMul.toFixed(2)}:${c.pelvisBias.toFixed(2)}`);
    }
    expect(cadences.size).toBe(7);
  });

  it('solves 2-bone left-arm IK onto reachable haft targets with anatomical elbow bend and handles singularities safely', () => {
    const l1 = 0.31;
    const l2 = 0.28;
    const targets = [
      new THREE.Vector3(-0.08, -0.34, 0.32),
      new THREE.Vector3(-0.18, -0.22, 0.36),
      new THREE.Vector3(0.05, -0.45, 0.22),
      new THREE.Vector3(-0.10, -0.05, 0.42),
    ];

    const res: ArmIKResult = { shLX: 0, shLY: 0, shLZ: 0, elLX: 0, valid: false };
    const euler = new THREE.Euler(0, 0, 0, 'XYZ');
    const qSh = new THREE.Quaternion();
    const qEl = new THREE.Quaternion();
    const upper = new THREE.Vector3();
    const fore = new THREE.Vector3();
    const wrist = new THREE.Vector3();

    for (const tgt of targets) {
      solveLeftArmTwoHandIK(tgt, res, l1, l2);
      expect(res.valid).toBe(true);
      expect(res.elLX).toBeLessThanOrEqual(0.001);

      // Reconstruct forward kinematics in clavL space: shL at (0.15, 0, 0)
      euler.set(res.shLX, res.shLY, res.shLZ, 'XYZ');
      qSh.setFromEuler(euler);
      upper.set(0, -l1, 0).applyQuaternion(qSh);

      euler.set(res.elLX, 0, 0, 'XYZ');
      qEl.setFromEuler(euler);
      fore.set(0, -l2, 0).applyQuaternion(qEl).applyQuaternion(qSh);

      wrist.set(0.15, 0, 0).add(upper).add(fore);
      expect(wrist.distanceTo(tgt)).toBeLessThan(0.02);
    }

    // Degenerate / out-of-reach targets stay finite and valid
    solveLeftArmTwoHandIK(new THREE.Vector3(0.15, 0, 0), res, l1, l2);
    expect(Number.isFinite(res.shLX + res.shLY + res.shLZ + res.elLX)).toBe(true);

    solveLeftArmTwoHandIK(new THREE.Vector3(-3.0, 2.0, 4.0), res, l1, l2);
    expect(Number.isFinite(res.shLX + res.shLY + res.shLZ + res.elLX)).toBe(true);

    solveLeftArmTwoHandIK(new THREE.Vector3(Number.NaN, 0, 0), res, l1, l2);
    expect(res.valid).toBe(false);
  });

  it('keeps normal human walking upright and caps stride cadence at high speeds without shuttering', () => {
    const rt = createGladiatorAnimRuntime();
    const walkPose = evaluateGladiatorPose(
      makeBaseInput({ stance: 0, localVz: 1, sprint: 0, speedMps: 14.5 }),
      rt,
      createDefaultRigPose(),
    );
    expectPoseFiniteAndBounded(walkPose);
    expect(Math.abs(walkPose.rootPitch + walkPose.waistX + walkPose.chestX)).toBeLessThan(0.12);
    expect(Math.abs(walkPose.rootRoll)).toBeLessThan(0.08);

    // High-speed sprint even on nimble halfling stays bounded <= 14.5 rad/s (never 40+ rad/s shutter)
    const rtSprint = createGladiatorAnimRuntime();
    const p0 = rtSprint.phase;
    evaluateGladiatorPose(
      makeBaseInput({ stance: 0, species: 'halfling', localVz: 1, sprint: 1, speedMps: 21.5, dt: 1 / 60 }),
      rtSprint,
      createDefaultRigPose(),
    );
    const rate = (rtSprint.phase - p0) * 60;
    expect(rate).toBeGreaterThan(8);
    expect(rate).toBeLessThanOrEqual(14.5);

    // Stopping settles stride phase smoothly toward neutral sin(phase) == 0
    for (let i = 0; i < 60; i++) {
      evaluateGladiatorPose(
        makeBaseInput({ stance: 0, localVz: 0, speedMps: 0, dt: 1 / 60 }),
        rtSprint,
        createDefaultRigPose(),
      );
    }
    expect(Math.abs(Math.sin(rtSprint.phase))).toBeLessThan(0.2);
  });

  it('solves 2-bone leg IK onto ground-locked and lifted swing targets with accurate FK reconstruction', () => {
    const res: LegIKResult = { hipX: 0, hipZ: 0, kneeX: 0, valid: false };
    const euler = new THREE.Euler(0, 0, 0, 'XYZ');
    const qHip = new THREE.Quaternion();
    const qKnee = new THREE.Quaternion();
    const thigh = new THREE.Vector3();
    const shin = new THREE.Vector3();
    const ankle = new THREE.Vector3();

    const targets: [number, number, number][] = [
      [0.0, -0.82, 0.28],   // Contact ahead
      [0.02, -0.78, 0.02],  // Passing (lifted slightly + lateral hip shift)
      [-0.03, -0.80, -0.26], // Toe-off behind
      [0.0, -0.62, 0.14],   // High knee drive swing
    ];

    for (const [dx, dy, dz] of targets) {
      solveLegTwoBoneIK(dx, dy, dz, res);
      expect(res.valid).toBe(true);
      expect(res.kneeX).toBeGreaterThanOrEqual(0);

      // Reconstruct forward kinematics in pelvis space: thigh -> knee(Rx)
      euler.set(res.hipX, 0, res.hipZ, 'XYZ');
      qHip.setFromEuler(euler);
      thigh.set(0, -LEG_L1, 0).applyQuaternion(qHip);

      euler.set(res.kneeX, 0, 0, 'XYZ');
      qKnee.setFromEuler(euler);
      shin.set(0, -LEG_L2, 0).applyQuaternion(qKnee).applyQuaternion(qHip);

      ankle.copy(thigh).add(shin);
      expect(ankle.distanceTo(new THREE.Vector3(dx, dy, dz))).toBeLessThan(0.015);
    }

    // Handles NaN safely
    solveLegTwoBoneIK(Number.NaN, -0.8, 0, res);
    expect(res.valid).toBe(false);
  });

  it('drives distinct 3-gear gaits (walk / jog / sprint), lateral weight shift, contrapposto, and stop-settle', () => {
    const rtWalk = createGladiatorAnimRuntime();
    let maxRootX = 0;
    let sawContrapposto = false;

    for (let i = 0; i < 45; i++) {
      const p = evaluateGladiatorPose(
        makeBaseInput({ stance: 0, localVz: 0.45, speedMps: 3.0, elapsedTime: i / 60 }),
        rtWalk,
        createDefaultRigPose(),
      );
      expectPoseFiniteAndBounded(p);
      maxRootX = Math.max(maxRootX, Math.abs(p.rootX));
      if (Math.abs(p.rootRoll) > 0.01 && Math.sign(p.rootRoll) === -Math.sign(p.chestZ)) {
        sawContrapposto = true;
      }
      expect(rtWalk.footLShadowX).toBeGreaterThan(0.05);
      expect(rtWalk.footRShadowX).toBeLessThan(-0.05);
      expect(rtWalk.footLGround01).toBeGreaterThanOrEqual(0);
      expect(rtWalk.footLGround01).toBeLessThanOrEqual(1);
    }
    expect(maxRootX).toBeGreaterThan(0.015);
    expect(sawContrapposto).toBe(true);

    // Distinct arm/stride postures across Walk (3.0 m/s), Jog (7.4 m/s), and Sprint (11.8 m/s)
    const walkSample = evaluateGladiatorPose(
      makeBaseInput({ stance: 0, localVz: 0.45, speedMps: 3.0 }),
      createGladiatorAnimRuntime(),
      createDefaultRigPose(),
    );
    const jogSample = evaluateGladiatorPose(
      makeBaseInput({ stance: 0, localVz: 1.0, speedMps: 7.4 }),
      createGladiatorAnimRuntime(),
      createDefaultRigPose(),
    );
    const sprintSample = evaluateGladiatorPose(
      makeBaseInput({ stance: 0, localVz: 1.0, sprint: 1, speedMps: 11.8 }),
      createGladiatorAnimRuntime(),
      createDefaultRigPose(),
    );
    // Runner elbows bend substantially more in jog & sprint than casual walk
    expect(Math.abs(jogSample.elRX)).toBeGreaterThan(Math.abs(walkSample.elRX) + 0.35);
    expect(Math.abs(sprintSample.elRX)).toBeGreaterThan(Math.abs(jogSample.elRX));

    // Stop-settle cushion activates cleanly on abrupt halt
    const rtStop = createGladiatorAnimRuntime();
    for (let i = 0; i < 20; i++) {
      evaluateGladiatorPose(makeBaseInput({ stance: 0, localVz: 1.0, speedMps: 7.4 }), rtStop, createDefaultRigPose());
    }
    const stopped = evaluateGladiatorPose(
      makeBaseInput({ stance: 0, localVz: 0, speedMps: 0 }),
      rtStop,
      createDefaultRigPose(),
    );
    expect(rtStop.stopSettleT).toBeGreaterThan(0.1);
    expectPoseFiniteAndBounded(stopped);
  });

  it('steps velocity- and angular-momentum-driven spring chains smoothly without NaN or blowup', () => {
    const chain = createSpringChain(3);
    // Sprint + sharp slash yaw impulse
    for (let i = 0; i < 40; i++) {
      stepSpringChain(chain, {
        dt: 1 / 60,
        localVx: 0.6,
        localVz: 1.0,
        airVy: 2.0,
        turnRate: -0.9,
        chestYawVel: 12.0,
        restPitch: 0.14,
        elapsedTime: i / 60,
      });
    }
    expect(Math.abs(chain[0].pitch)).toBeGreaterThan(0.2);
    expect(Math.abs(chain[0].yaw)).toBeGreaterThan(0.1);

    // Settle back to rest over 240 steps
    for (let i = 0; i < 240; i++) {
      stepSpringChain(chain, {
        dt: 1 / 60,
        localVx: 0,
        localVz: 0,
        airVy: 0,
        turnRate: 0,
        chestYawVel: 0,
        restPitch: 0.14,
        flutterAmp: 0,
        elapsedTime: i / 60,
      });
    }
    for (const link of chain) {
      expect(Number.isFinite(link.pitch + link.roll + link.yaw)).toBe(true);
      expect(Math.abs(link.pitch)).toBeLessThan(1.6);
      expect(Math.abs(link.yaw)).toBeLessThan(0.08);
    }
  });
});

function copyPose(src: RigPose): RigPose {
  const out = createDefaultRigPose();
  for (const ch of NUMERIC_RIG_CHANNELS) out[ch] = src[ch];
  out.directRootPitch = src.directRootPitch;
  return out;
}
