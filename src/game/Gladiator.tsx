import { forwardRef, useRef, useImperativeHandle, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { Atk, FinisherChoreo, HitReaction, LimbKey, StanceHeight, State } from './arena/combat';
import { moveOf, type ArmorKey, type MoveMotion, type StyleId } from './arena/styles';
import type {
  AccessoryStyleId, AuraId, BootStyleId, BottomStyleId, CosmeticProfile, FacePresetId, HairKind, TopStyleId,
} from './rpg/cosmetics';
import { gearFromStyle, type GearVisuals } from './rpg/items';
import { RACES, type RaceId } from './world/races';
import {
  DEMON_HORN_STYLES,
  resolveSpeciesScale,
  SPECIES_BY_ID,
  type DemonHornStyle,
  type SpeciesId,
} from './rpg/species';
import { makeCurvedBasicMaterial } from './art/curvature';
import { getPs1CharGeos } from './art/ps1Character';
import { getPs1Texture, makePs1Material, type Ps1TexKind } from './art/ps1Textures';
import { makeInkOutlineMaterial, makeRelicMaterial } from './art/relicMaterials';
import { getWeaponModel } from './art/weaponModels';
import { OffhandMesh, WeaponMesh, type WeaponMeshHandle } from './art/WeaponMesh';

export type LimbPose = Record<LimbKey, { ratio: number; severed: boolean }>;

export interface Pose {
  state: State;
  atk: Atk | null;
  motion?: MoveMotion;
  progress: number;
  /** 0..1, shield arm raised */
  block: number;
  /** 0..1 enemy attack telegraph glow */
  telegraph: number;
  /** 0..1 hit flash / stagger */
  hurt: number;
  /** 0 = calm walk (Ludus), 1 = crouched combat stance (Arena) */
  stance: number;
  /** normalized fighter-local velocity (-1..1) */
  localVx: number;
  localVz: number;
  /** normalized fighter-local dodge vector */
  dodgeLocalX: number;
  dodgeLocalZ: number;
  /** per-limb health ratio & severed flags (optional; defaults intact) */
  limbs?: LimbPose;
  /** intact armor flags (optional; defaults all true) */
  armor?: Record<ArmorKey, boolean>;
  /** seconds remaining in energy net snare */
  snared?: number;
  /** active parry deflect stance (0..1) */
  parryReady?: number;
  /** incoming enemy strike inside final parry window flash (0..1) */
  parryFlash?: number;
  /** riposte empowerment ready/active (0..1) */
  riposte?: number;
  /** seconds remaining in execution-ready dazed state */
  dazed?: number;
  /** Nidhogg high / mid / low guard stance */
  guardHeight?: StanceHeight;
  /** true when weapon has been thrown or beat-disarmed */
  weaponDisarmed?: boolean;
  /** vertical launch / jump height offset above floor */
  airY?: number;
  /** true during airborne flying dive-kick */
  diveKicking?: boolean;
  /** seconds remaining in Tekken wall-splat state */
  wallSplat?: number;
  /** 0..1 sprint blend in open-world locomotion */
  sprint?: number;
  /** normalized angular yaw turn rate (-1..1) for athletic turn banking */
  turnRate?: number;
  /** 0..1 landing impact knee-absorption squash impulse */
  landSquash?: number;
  /** Directional 4-step hit reaction type and remaining duration */
  hitReaction?: HitReaction;
  hitReactionT?: number;
  /** Unique [E] weapon-family Finisher choreography and remaining duration */
  finisherChoreo?: FinisherChoreo;
  finisherT?: number;
  /** Cybernetic prosthetic flags for returning Nemesis rivals */
  cyberLimbs?: Partial<Record<LimbKey, boolean>>;
  /** Socketed Echo Core energy hue along weapon */
  coreColor?: string | null;
  /** Clock-Heat Kinetic Burn intensity (0..1) */
  weaponHeat?: number;
  /** Secret Version 0.1 wireframe boss override */
  wireframeBoss?: boolean;
  /** Active [T] Crowd Favor taunt timer */
  taunting?: number;
  /** Seated Akira / Tron Light-Cycle riding pose state */
  ridingCycle?: boolean;
  cycleLean?: number;
  cycleSpeed01?: number;
  cycleTurbo?: boolean;
  cycleDrift?: boolean;
}

export interface GladiatorHandle { group: THREE.Group; pose: Pose; setMoving: (speed01: number) => void }

const smooth = (cur: number, target: number, rate: number, dt: number) =>
  THREE.MathUtils.lerp(cur, target, 1 - Math.exp(-rate * dt));

export const RACE_BODY_PROPORTIONS: Record<RaceId, { x: number; y: number; z: number }> = {
  executables: { x: 1.17, y: 1.07, z: 1.12 },
  archives: { x: 1.16, y: 0.88, z: 1.13 },
  media: { x: 0.90, y: 1.11, z: 0.92 },
  scratch: { x: 0.92, y: 0.95, z: 0.94 },
};

const CIVILIAN_VISUALS: GearVisuals = { weapon: 'gladius', offhand: 'none', helm: 'none', body: 'tunic', cape: 'none' };

const SKIN_TONES = ['#f0d4b8', '#e6c2a0', '#d4a67e', '#b57e56'] as const;
const HAIR_TONES = ['#36241d', '#1c1b24', '#6b2f22', '#b59460', '#c4cdd8'] as const;
const PANT_TONES = ['#6c84a8', '#8c94a8', '#a39274', '#667564', '#7e738c'] as const;
const BOOT_TONES = ['#382822', '#26242c', '#453124', '#2e2b33'] as const;
const JACKET_BY_RACE: Record<RaceId, readonly string[]> = {
  executables: ['#996242', '#4c628a', '#7c533c', '#5e6b78'],
  archives: ['#a88d64', '#6c5385', '#7c6b5a', '#4f627d'],
  media: ['#3d9499', '#a6445b', '#7d5299', '#4a85a8'],
  scratch: ['#5f7860', '#7c7056', '#4c6f75', '#6b756e'],
};

/** Articulated 1998 PlayStation 1 (Silent Hill / RE2 / Tomb Raider) low-poly character. */
export const Gladiator = forwardRef<GladiatorHandle, {
  color: string;
  accent?: string;
  visorColor?: string;
  auraId?: AuraId;
  trailColor?: string;
  upgradeGlow?: number;
  weaponTier?: number;
  race?: RaceId;
  species?: SpeciesId;
  demonHorns?: DemonHornStyle;
  elfOrcMorph?: number;
  skinColor?: string;
  hairKind?: HairKind;
  hairColor?: string;
  pantsColor?: string;
  corruptedShell?: boolean;
  seed?: number;
  scale?: number;
  style?: StyleId;
  gear?: GearVisuals;
  civilian?: boolean;
  sheathed?: boolean;
  appearance?: Partial<CosmeticProfile>;
}>(
  function Gladiator({
    color,
    accent = '#ffc95c',
    visorColor,
    auraId = 'none',
    trailColor,
    upgradeGlow = 0,
    weaponTier = 1,
    race,
    species,
    demonHorns,
    elfOrcMorph,
    skinColor,
    hairKind: hairKindProp,
    hairColor,
    pantsColor,
    corruptedShell = false,
    seed = 0,
    scale = 1,
    style = 'murmillo',
    gear,
    civilian = false,
    sheathed = false,
    appearance,
  }, ref) {
    const armed = !civilian && !sheathed;
    const v = civilian ? CIVILIAN_VISUALS : (gear ?? gearFromStyle(style).visuals);
    const weaponBundle = useMemo(() => getWeaponModel(v.weaponId, v.weapon), [v.weaponId, v.weapon]);
    const charGeos = useMemo(getPs1CharGeos, []);
    const group = useRef<THREE.Group>(null!);
    const root = useRef<THREE.Group>(null!);
    const upper = useRef<THREE.Group>(null!);
    const head = useRef<THREE.Group>(null!);
    const hipL = useRef<THREE.Group>(null!), hipR = useRef<THREE.Group>(null!);
    const kneeL = useRef<THREE.Group>(null!), kneeR = useRef<THREE.Group>(null!);
    const footL = useRef<THREE.Group>(null!), footR = useRef<THREE.Group>(null!);
    const shL = useRef<THREE.Group>(null!), shR = useRef<THREE.Group>(null!);
    const elL = useRef<THREE.Group>(null!), elR = useRef<THREE.Group>(null!);
    const helmGroup = useRef<THREE.Group>(null!);
    const pauldronGroup = useRef<THREE.Group>(null!);
    const shieldTrim = useRef<THREE.Group>(null!);
    const weaponGroupL = useRef<THREE.Group>(null!);
    const weaponGroupR = useRef<THREE.Group>(null!);
    const weaponMeshL = useRef<WeaponMeshHandle>(null!);
    const weaponMeshR = useRef<WeaponMeshHandle>(null!);
    const offhandMesh = useRef<{ setDynamicState: (opts: { telegraph: number; parryReady: number; hurt: number; wireframe?: boolean }) => void }>(null!);
    const heatRef = useRef(0);
    const snareMesh = useRef<THREE.Mesh>(null!);
    const glintMesh = useRef<THREE.Mesh>(null!);
    const auraGroup = useRef<THREE.Group>(null!);
    const cape0 = useRef<THREE.Group>(null!), cape1 = useRef<THREE.Group>(null!), cape2 = useRef<THREE.Group>(null!);
    const tail0 = useRef<THREE.Group>(null!), tail1 = useRef<THREE.Group>(null!), tail2 = useRef<THREE.Group>(null!);
    const mediaRibbonL = useRef<THREE.Mesh>(null!), mediaRibbonR = useRef<THREE.Mesh>(null!);
    const dustRefs = [useRef<THREE.Mesh>(null!), useRef<THREE.Mesh>(null!), useRef<THREE.Mesh>(null!), useRef<THREE.Mesh>(null!)];
    const dustState = useRef<{ life: number; x: number; z: number }[]>([
      { life: 0, x: 0, z: 0 },
      { life: 0, x: 0, z: 0 },
      { life: 0, x: 0, z: 0 },
      { life: 0, x: 0, z: 0 },
    ]);
    const dustIdx = useRef(0);
    const prevSinL = useRef(0);

    const speed = useRef(0);
    const phase = useRef(0);
    const pose = useRef<Pose>({
      state: 'idle', atk: null, progress: 0,
      block: 0, telegraph: 0, hurt: 0, stance: 0,
      localVx: 0, localVz: 0, dodgeLocalX: 0, dodgeLocalZ: 0,
    });

    const idx = Math.abs(seed | 0);
    const activeSpecies: SpeciesId = species ?? 'human';
    const activeHorns: DemonHornStyle = demonHorns ?? DEMON_HORN_STYLES[idx % DEMON_HORN_STYLES.length].id;
    const activeMorph = elfOrcMorph ?? ((idx % 5) / 4);

    const charStyle = useMemo(() => {
      const racePool = race ? JACKET_BY_RACE[race] : JACKET_BY_RACE.executables;
      const spSwatches = SPECIES_BY_ID[activeSpecies]?.skinSwatches;
      const defaultSpeciesSkin = species && spSwatches?.length
        ? spSwatches[idx % spSwatches.length].color
        : SKIN_TONES[idx % SKIN_TONES.length];
      let baseSkin = skinColor ?? appearance?.skinColor ?? (civilian ? defaultSpeciesSkin : '#ecd0b4');
      // Blend toward lush green / sage as elfOrcMorph approaches 1.0 unless custom dark obsidian picked
      if (activeSpecies === 'elf' && !skinColor && !appearance?.skinColor && civilian) {
        const sp = SPECIES_BY_ID.elf.skinSwatches;
        baseSkin = activeMorph > 0.65 ? sp[3].color : activeMorph > 0.35 ? sp[2].color : sp[0].color;
      }
      const skinHex = corruptedShell ? '#88f5c8' : baseSkin;
      const hairHex = hairColor ?? appearance?.hairColor ?? HAIR_TONES[(idx * 3 + 1) % HAIR_TONES.length];
      const jacketHex = civilian ? racePool[idx % racePool.length] : color;
      const pantsHex = pantsColor ?? appearance?.pantsColor ?? (civilian
        ? PANT_TONES[(idx * 2 + 1) % PANT_TONES.length]
        : new THREE.Color(color).lerp(new THREE.Color('#394466'), 0.65).getStyle());
      const bootHex = appearance?.bootColor ?? BOOT_TONES[idx % BOOT_TONES.length];
      const hairKind: HairKind =
        hairKindProp ?? appearance?.hairKind ?? (race === 'scratch'
          ? (idx % 2 === 0 ? 'hood' : 'crop')
          : race === 'media'
            ? (idx % 2 === 0 ? 'ponytail' : 'spikes')
            : race === 'archives'
              ? (idx % 3 === 0 ? 'ponytail' : 'crop')
              : 'crop');
      const facePreset: FacePresetId = appearance?.facePreset ?? 'classic';
      const topStyle: TopStyleId = appearance?.topStyle ?? 'jacket';
      const bottomStyle: BottomStyleId = appearance?.bottomStyle ?? 'trousers';
      const bootStyle: BootStyleId = appearance?.bootStyle ?? 'leather';
      const accessoryStyle: AccessoryStyleId = appearance?.accessoryStyle ?? 'none';
      return {
        skinHex, hairHex, jacketHex, pantsHex, bootHex, hairKind,
        facePreset, topStyle, bottomStyle, bootStyle, accessoryStyle,
      };
    }, [idx, race, species, activeSpecies, activeMorph, civilian, color, appearance, skinColor, hairKindProp, hairColor, pantsColor, corruptedShell]);

    const colors = useMemo(() => ({
      faceBase: new THREE.Color(charStyle.skinHex),
      base: new THREE.Color(charStyle.jacketHex),
      pantsBase: new THREE.Color(charStyle.pantsHex),
      gear: new THREE.Color(trailColor ?? color),
      trim: new THREE.Color(accent),
      eye: new THREE.Color(visorColor ?? color),
      metal: new THREE.Color('#8e9ab8'),
      amber: new THREE.Color('#ffae33'),
      crimson: new THREE.Color('#ff2e4c'),
      warn: new THREE.Color('#ff4433'),
      cyber: new THREE.Color('#9be7ff'),
      proto: new THREE.Color('#4dffa0'),
      white: new THREE.Color('#ffffff'),
      black: new THREE.Color('#000000'),
    }), [charStyle, color, accent, visorColor, trailColor]);

    const mats = useMemo(() => {
      const faceKind: Ps1TexKind =
        charStyle.facePreset === 'scarred' ? 'ps1_face_scar'
        : charStyle.facePreset === 'warpaint' ? 'ps1_face_paint'
        : charStyle.facePreset === 'circuit' ? 'ps1_face_circuit'
        : charStyle.facePreset === 'freckled' ? 'ps1_face_freckles'
        : charStyle.facePreset === 'stern' ? 'ps1_face_stern'
        : 'ps1_face';
      const faceTex = getPs1Texture(faceKind);
      const jeansTex = getPs1Texture('ps1_jeans');
      const outfitKind: Ps1TexKind =
        race === 'executables' ? 'ps1_outfit_exec'
        : race === 'archives' ? 'ps1_outfit_arch'
        : race === 'media' ? 'ps1_outfit_media'
        : race === 'scratch' ? 'ps1_outfit_scratch'
        : 'ps1_outfit_exec';
      const outfitTex = getPs1Texture(outfitKind);
      const bronzeTex = getPs1Texture('bronze');
      const woodTex = getPs1Texture('wood');
      const bannerTex = getPs1Texture('banner');
      const auraCol =
        auraId === 'ember_spark' ? '#ff8a3d'
        : auraId === 'vault_halo' ? '#ffc95c'
        : auraId === 'prism_rings' ? '#ff4fd8'
        : auraId === 'glitch_orbit' ? '#4dffa0'
        : auraId === 'sovereign_crown' ? '#ffd866'
        : accent;
      return {
        head: makePs1Material({
          color: colors.faceBase,
          map: faceTex,
          emissive: corruptedShell ? '#1cd48a' : '#382a22',
          emissiveIntensity: corruptedShell ? 0.52 : 0.34,
          ps1Snap: true,
          flatShading: false,
          vertexColors: true,
        }),
        skin: makePs1Material({
          color: colors.faceBase,
          emissive: corruptedShell ? '#1cd48a' : '#33261e',
          emissiveIntensity: corruptedShell ? 0.45 : 0.28,
          ps1Snap: true,
          flatShading: false,
        }),
        hair: makePs1Material({ color: charStyle.hairHex, emissive: '#140f12', emissiveIntensity: 0.2, ps1Snap: true, flatShading: false }),
        torso: makePs1Material({ color: colors.base, map: outfitTex, emissive: '#1d1c28', emissiveIntensity: 0.28, ps1Snap: true, flatShading: false, vertexColors: true }),
        armL: makePs1Material({ color: colors.base, map: outfitTex, emissive: '#1b1a26', emissiveIntensity: 0.26, ps1Snap: true, flatShading: false, vertexColors: true }),
        armR: makePs1Material({ color: colors.base, map: outfitTex, emissive: '#1b1a26', emissiveIntensity: 0.26, ps1Snap: true, flatShading: false, vertexColors: true }),
        legL: makePs1Material({ color: colors.pantsBase, map: jeansTex, emissive: '#1a202e', emissiveIntensity: 0.28, ps1Snap: true, flatShading: false }),
        legR: makePs1Material({ color: colors.pantsBase, map: jeansTex, emissive: '#1a202e', emissiveIntensity: 0.28, ps1Snap: true, flatShading: false }),
        boot: makePs1Material({ color: charStyle.bootHex, map: woodTex, emissive: '#161112', emissiveIntensity: 0.24, ps1Snap: true, flatShading: false }),
        outfit: makePs1Material({ color: colors.base, map: outfitTex, side: THREE.DoubleSide, emissive: '#1d1c28', emissiveIntensity: 0.28, ps1Snap: true, flatShading: false }),
        leather: makePs1Material({ color: '#2b2430', map: woodTex, emissive: '#121016', emissiveIntensity: 0.18, ps1Snap: true }),
        bronze: makeRelicMaterial({ color: '#ffd06b', map: bronzeTex, matcap: 'gold', matcapStrength: 0.68, emissive: '#7a5218', emissiveIntensity: 0.2 + upgradeGlow * 0.2, ps1Snap: true }),
        iron: makeRelicMaterial({ color: colors.metal, map: bronzeTex, matcap: 'steel', matcapStrength: 0.64, emissive: '#1d2238', emissiveIntensity: 0.18 + upgradeGlow * 0.15, ps1Snap: true }),
        wood: makePs1Material({ color: '#383254', map: woodTex, ps1Snap: true }),
        blade: makePs1Material({ color: '#e8fbff', map: bronzeTex, emissive: colors.gear, emissiveIntensity: 0.55 + upgradeGlow * 0.7, ps1Snap: true }),
        gearPaint: makeRelicMaterial({ color: colors.gear, map: bronzeTex, matcap: 'steel', matcapStrength: 0.56, emissive: colors.gear, emissiveIntensity: 0.24 + upgradeGlow * 0.35, ps1Snap: true }),
        trim: makeRelicMaterial({ color: colors.trim, map: bronzeTex, matcap: 'gold', matcapStrength: 0.62, emissive: colors.trim, emissiveIntensity: 0.24 + upgradeGlow * 0.28, side: THREE.DoubleSide, ps1Snap: true }),
        cape: makePs1Material({ color: '#ffffff', map: bannerTex, side: THREE.DoubleSide, emissive: colors.trim, emissiveIntensity: 0.2, ps1Snap: true }),
        inkOutline: makeInkOutlineMaterial({ color: '#080612', width: 0.011, ps1Snap: true }),
        eye: makeCurvedBasicMaterial({ color: colors.eye }),
        aura: makeCurvedBasicMaterial({ color: auraCol, transparent: true, opacity: 0.88, side: THREE.DoubleSide }),
        auraWire: makeCurvedBasicMaterial({ color: '#3ff0ff', wireframe: true, transparent: true, opacity: 0.8 }),
        net: makeCurvedBasicMaterial({ color: '#3ff0ff', wireframe: true, transparent: true, opacity: 0.72 }),
        glint: makeCurvedBasicMaterial({ color: '#fff5c0' }),
        dust: makeCurvedBasicMaterial({ color: '#8ae8ff', transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }),
        shadow: makeCurvedBasicMaterial({ color: '#04020a', transparent: true, opacity: 0.68 }),
        shadowOuter: makeCurvedBasicMaterial({ color: '#04020a', transparent: true, opacity: 0.28 }),
        ring: makeCurvedBasicMaterial({ color: colors.trim, transparent: true, opacity: 0.68 }),
        raceGlow: makeCurvedBasicMaterial({ color: species ? SPECIES_BY_ID[species].accent : race ? RACES[race].primary : colors.trim, side: THREE.DoubleSide }),
        raceSub: makeCurvedBasicMaterial({ color: race ? RACES[race].secondary : colors.gear, side: THREE.DoubleSide }),
        horn: makePs1Material({ color: activeSpecies === 'demon' ? '#241428' : '#262834', emissive: activeSpecies === 'demon' ? '#3a0e2c' : '#12131c', emissiveIntensity: 0.25, ps1Snap: true }),
        tusk: makePs1Material({ color: '#f3ebd4', emissive: '#383022', emissiveIntensity: 0.2, ps1Snap: true }),
      };
    }, [colors, charStyle, auraId, accent, upgradeGlow, race, species, activeSpecies]);

    useImperativeHandle(ref, () => ({ group: group.current, pose: pose.current, setMoving: (s) => { speed.current = s; } }), []);

    useFrame(({ clock }, delta) => {
      const dt = Math.min(delta, 0.05);
      const p = pose.current;
      const st = p.stance;
      const limbs = p.limbs;
      const armor = p.armor;

      // Visibility of severable limbs & breakable armor
      head.current.visible = !(limbs?.head.severed);
      shL.current.visible = !(limbs?.armL.severed);
      shR.current.visible = !(limbs?.armR.severed);
      kneeL.current.visible = !(limbs?.legL.severed);
      kneeR.current.visible = !(limbs?.legR.severed);
      if (helmGroup.current) helmGroup.current.visible = armor?.helm !== false;
      if (pauldronGroup.current) pauldronGroup.current.visible = armor?.pauldron !== false;
      if (shieldTrim.current) shieldTrim.current.visible = armor?.shield !== false;
      if (weaponGroupL.current) weaponGroupL.current.visible = !p.weaponDisarmed;
      if (weaponGroupR.current) weaponGroupR.current.visible = !p.weaponDisarmed;

      if (snareMesh.current) {
        const snared = (p.snared ?? 0) > 0;
        snareMesh.current.visible = snared;
        if (snared) {
          snareMesh.current.rotation.y = clock.elapsedTime * 2.5;
          snareMesh.current.scale.setScalar(1 + Math.sin(clock.elapsedTime * 16) * 0.06);
        }
      }

      if (glintMesh.current) {
        const pf = p.parryFlash ?? 0;
        const dazed = (p.dazed ?? 0) > 0;
        const showGlint = dazed || pf > 0.05 || p.telegraph > 0.08;
        glintMesh.current.visible = showGlint;
        if (showGlint) {
          const s = dazed
            ? 1.35 + Math.sin(clock.elapsedTime * 24) * 0.38
            : pf > 0.05
              ? 1.2 + pf * 1.45 + Math.sin(clock.elapsedTime * 48) * 0.35
              : 0.65 + p.telegraph * 1.15 + Math.sin(clock.elapsedTime * 36) * 0.25;
          mats.glint.color.set(
            dazed ? (Math.sin(clock.elapsedTime * 18) > 0 ? '#ff3b5c' : '#ffe780') : pf > 0.05 ? '#ffe780' : '#ff8a5c',
          );
          glintMesh.current.scale.setScalar(s);
          glintMesh.current.rotation.y = clock.elapsedTime * 12;
          glintMesh.current.rotation.z = clock.elapsedTime * 9;
        }
      }

      // Movement vector in fighter-local space (fallback to speed.current in Ludus)
      let lvx = p.localVx;
      let lvz = p.localVz;
      if (st < 0.05 && Math.hypot(lvx, lvz) < 0.01 && speed.current > 0.01) {
        lvz = speed.current;
      }
      const moveMag = Math.min(1, Math.hypot(lvx, lvz));
      const spr = THREE.MathUtils.clamp(p.sprint ?? 0, 0, 1);
      const turn = THREE.MathUtils.clamp(p.turnRate ?? 0, -1.5, 1.5);
      const squash = THREE.MathUtils.clamp(p.landSquash ?? 0, 0, 1);

      phase.current += dt * (moveMag > 0.03 ? (5.2 + moveMag * 5.6 + spr * 2.4) : 2.1);
      const legPhaseL = phase.current;
      const legPhaseR = phase.current + Math.PI;
      const sinL = Math.sin(legPhaseL);
      const cosL = Math.cos(legPhaseL);
      const sinR = -sinL;
      const cosR = -cosL;
      const sw = sinL * moveMag;
      const breath = Math.sin(phase.current);

      // 2-peak knee biomechanics: swing-through knee fold + stance load-absorption flex
      const swingFlex = (arg: number) => Math.pow(Math.max(0, Math.cos(arg - 0.35)), 1.35);
      const loadFlex = (arg: number) => Math.pow(Math.max(0, -Math.cos(arg + 0.55)), 1.6);

      const strideAmp = (0.58 + spr * 0.36) * moveMag;

      // Athletic 7.5-head ready stance (boots grounded cleanly on y = 0)
      let pelvisY =
        1.015
        - 0.11 * st
        - spr * 0.08 * moveMag
        - squash * 0.24
        + Math.abs(cosL) * 0.055 * moveMag * (1 - squash)
        + (1 - moveMag) * (breath * 0.012 - 0.012);
      let rootZ = 0;
      let rootPitch = (0.07 + spr * 0.16) * lvz;
      let rootYaw = -sw * (0.11 + spr * 0.08) + turn * 0.14 * (0.4 + 0.6 * moveMag);
      let rootRoll = -lvx * 0.14 - turn * 0.24 * (0.35 + 0.65 * moveMag) + sw * 0.045;

      let upperX = 0.14 * st + (0.14 + spr * 0.20) * lvz + squash * 0.28 + (1 - moveMag) * breath * 0.018;
      let upperY = -0.28 * st - rootYaw * 0.85;
      let upperZ = turn * 0.08 * moveMag;
      let headX = -upperX * 0.48;
      let headY: number | undefined;

      // Left leg (+X), Right leg (-X): articulated hips, 2-peak knees & heel/toe ankles
      let hipLX = (-0.22 * st - 0.06 * (1 - st)) * (1 - moveMag * 0.35) - sw * strideAmp - squash * 0.52;
      let hipRX = (0.20 * st + 0.08 * (1 - st)) * (1 - moveMag * 0.35) + sw * strideAmp - squash * 0.48;
      let hipLZ = 0.08 * st + sinL * Math.abs(lvx) * 0.32;
      let hipRZ = -0.08 * st - sinL * Math.abs(lvx) * 0.32;
      let kneeLX =
        (0.17 + 0.20 * st + (1 - st) * breath * 0.03) * (1 - moveMag * 0.45)
        + (swingFlex(legPhaseL) * (0.94 + spr * 0.42) + loadFlex(legPhaseL) * 0.30) * moveMag
        + squash * 0.88;
      let kneeRX =
        (0.15 + 0.14 * st - (1 - st) * breath * 0.02) * (1 - moveMag * 0.45)
        + (swingFlex(legPhaseR) * (0.94 + spr * 0.42) + loadFlex(legPhaseR) * 0.30) * moveMag
        + squash * 0.82;
      let footLX = (-sinL * 0.34 + Math.max(0, cosL) * 0.18) * moveMag - squash * 0.34;
      let footRX = (-sinR * 0.34 + Math.max(0, cosR) * 0.18) * moveMag - squash * 0.34;

      // Left arm (+X): contralateral sprint/walk swing against Left Leg
      const parryStance = p.state === 'idle' ? (p.parryReady ?? 0) : 0;
      const idleArmSwingL = sw * (0.44 + spr * 0.38) * (1 - st * 0.45);
      let shLX = THREE.MathUtils.lerp(-0.32 * st + idleArmSwingL, -0.92, p.block);
      let shLY = THREE.MathUtils.lerp(0, -0.35, p.block);
      let shLZ = THREE.MathUtils.lerp(0.18, 0.05, p.block);
      let elLX = THREE.MathUtils.lerp(-0.34 - 0.56 * st - (spr * 0.62 + Math.max(0, -sinL) * 0.42) * moveMag, -1.25, p.block);
      if (parryStance > 0.1) {
        shLX = THREE.MathUtils.lerp(shLX, -1.22, parryStance);
        shLY = THREE.MathUtils.lerp(shLY, -0.58, parryStance);
        elLX = THREE.MathUtils.lerp(elLX, -0.92, parryStance);
      }

      // Right arm (-X): contralateral sprint/walk swing against Right Leg
      const idleArmSwingR = -sw * (0.44 + spr * 0.38) * (1 - st * 0.45);
      let shRX = -0.38 * st + idleArmSwingR;
      let shRY = 0;
      let shRZ = -0.18 - 0.08 * st;
      let elRX = -0.34 - 0.46 * st - (spr * 0.62 + Math.max(0, sinL) * 0.42) * moveMag;

      if (st > 0.3 && p.state === 'idle') {
        const gh = p.guardHeight ?? 'mid';
        if (gh === 'high') {
          shRX -= 0.72; shRZ += 0.12; elRX -= 0.25; upperX -= 0.08;
          if (v.weapon === 'twinSica') { shLX -= 0.68; shLZ -= 0.12; }
        } else if (gh === 'low') {
          pelvisY -= 0.24; kneeLX += 0.38; kneeRX += 0.38; upperX += 0.26; shRX += 0.36;
          if (v.weapon === 'twinSica') { shLX += 0.34; }
        }
      }

      const legLBroken = (limbs?.legL.ratio ?? 1) <= 0;
      const legRBroken = (limbs?.legR.ratio ?? 1) <= 0;
      const armRCrippled = (limbs?.armR.ratio ?? 1) <= 0 && !(limbs?.armR.severed);

      if (legLBroken || legRBroken) {
        if (legLBroken && !legRBroken) rootRoll += 0.16;
        else if (legRBroken && !legLBroken) rootRoll -= 0.16;
        pelvisY -= 0.12 * Math.max(0, Math.sin(phase.current));
        if (legLBroken) { hipLX *= 0.38; kneeLX = 0.18; }
        if (legRBroken) { hipRX *= 0.38; kneeRX = 0.18; }
      }
      if (armRCrippled && p.state === 'idle') {
        shRX += 0.32 + Math.sin(clock.elapsedTime * 18) * 0.04;
        elRX += 0.25;
      }

      let blend = parryStance > 0.1 ? 26 : 14;
      const k = Math.max(0, Math.min(1, p.progress));

      if (p.state === 'dodge') {
        const arc = Math.sin(Math.PI * k);
        pelvisY = 0.92 - 0.36 * arc;
        rootRoll = -p.dodgeLocalX * 0.55 * arc;
        rootPitch = p.dodgeLocalZ * 0.65 * arc;
        upperX = 0.48 * arc;
        hipLX = -0.82 * arc; hipRX = -0.82 * arc;
        kneeLX = 1.25 * arc; kneeRX = 1.25 * arc;
        shLX = -0.85; elLX = -1.45;
        shRX = -0.85; elRX = -1.45;
        blend = 22;
      } else if (p.diveKicking) {
        rootPitch = -0.95;
        hipRX = -1.35; kneeRX = 0.05; footRX = 0.45;
        hipLX = 0.55; kneeLX = 1.15; footLX = 0.35;
        shLX = -0.5; shRX = 0.45;
        blend = 26;
      } else if ((p.airY ?? 0) > 0.14 && p.state === 'idle') {
        // Athletic airborne knee-tuck jump
        rootPitch = 0.14 * lvz;
        upperX = 0.20;
        hipLX = -0.78; kneeLX = 1.12; footLX = 0.25;
        hipRX = -0.32; kneeRX = 1.28; footRX = 0.36;
        shLX = -0.68; elLX = -0.85;
        shRX = 0.28; elRX = -0.75;
        blend = 18;
      } else if ((p.airY ?? 0) > 0.12 && p.state === 'stagger') {
        rootPitch = -0.75;
        upperX = -0.35;
        shLZ = 0.9; shRZ = -0.9;
        hipLX = -0.55; hipRX = -0.3;
        kneeLX = 0.8; kneeRX = 0.9;
        blend = 22;
      } else if (p.state === 'stagger') {
        const h = p.hurt;
        upperX = -0.42 * h;
        headX = -0.35 * h;
        shLZ = 0.65 * h + 0.18;
        shRZ = -0.65 * h - 0.18;
        shLX = -0.2; shRX = -0.2;
        blend = 20;
      } else if (p.atk && (p.state === 'windup' || p.state === 'strike' || p.state === 'recover')) {
        const motion = p.motion ?? moveOf(style, p.atk).motion;
        blend = p.state === 'strike' ? 30 : 18;
        switch (motion) {
          case 'thrust': {
            const hvy = p.atk === 'heavy';
            if (p.state === 'windup') {
              pelvisY -= (hvy ? 0.18 : 0.08) * k;
              upperY = THREE.MathUtils.lerp(-0.28, -1.08, k);
              upperX = THREE.MathUtils.lerp(0.14, hvy ? -0.15 : 0.05, k);
              shRX = THREE.MathUtils.lerp(-0.38, 0.58, k);
              shRZ = -0.14;
              elRX = THREE.MathUtils.lerp(-0.6, -1.65, k);
              shLX = THREE.MathUtils.lerp(-0.35, -0.85, k);
            } else if (p.state === 'strike') {
              pelvisY -= hvy ? 0.16 : 0.08;
              upperY = THREE.MathUtils.lerp(-1.08, 0.62, k);
              upperX = hvy ? 0.48 : 0.32;
              shRX = THREE.MathUtils.lerp(0.58, -1.55, k);
              shRZ = THREE.MathUtils.lerp(-0.14, 0.08, k);
              elRX = THREE.MathUtils.lerp(-1.65, -0.02, k);
              shLX = 0.25;
            } else {
              upperX = THREE.MathUtils.lerp(hvy ? 0.48 : 0.32, 0.14, k);
              upperY = THREE.MathUtils.lerp(0.62, -0.28, k);
              shRX = THREE.MathUtils.lerp(-1.55, -0.38, k);
              elRX = THREE.MathUtils.lerp(-0.02, -0.78, k);
            }
            break;
          }
          case 'sweep': {
            if (p.state === 'windup') {
              pelvisY -= 0.12 * k;
              upperY = THREE.MathUtils.lerp(-0.28, -1.35, k);
              shRX = -1.25;
              shRZ = THREE.MathUtils.lerp(-0.3, -1.35, k);
              elRX = -0.35;
              shLX = -1.05; shLZ = -0.45;
            } else if (p.state === 'strike') {
              upperY = THREE.MathUtils.lerp(-1.35, 1.35, k);
              upperX = 0.36;
              shRX = -1.35;
              shRZ = THREE.MathUtils.lerp(-1.35, 1.15, k);
              elRX = -0.12;
              shLX = -0.9; shLZ = 0.65;
            } else {
              upperY = THREE.MathUtils.lerp(1.35, -0.28, k);
              shRX = THREE.MathUtils.lerp(-1.35, -0.38, k);
              shRZ = THREE.MathUtils.lerp(1.15, -0.26, k);
              elRX = THREE.MathUtils.lerp(-0.12, -0.8, k);
            }
            break;
          }
          case 'crush': {
            if (p.state === 'windup') {
              pelvisY += 0.06 * k;
              upperX = THREE.MathUtils.lerp(0.14, -0.35, k);
              upperY = THREE.MathUtils.lerp(-0.28, -0.3, k);
              shRX = THREE.MathUtils.lerp(-0.4, -3.0, k);
              shLX = THREE.MathUtils.lerp(-0.35, -2.65, k);
              shRZ = -0.1; shLZ = 0.25;
              elRX = -0.28; elLX = -0.35;
            } else if (p.state === 'strike') {
              pelvisY -= 0.24 * k;
              upperX = THREE.MathUtils.lerp(-0.35, 0.62, k);
              upperY = THREE.MathUtils.lerp(-0.3, 0.25, k);
              shRX = THREE.MathUtils.lerp(-3.0, 0.25, k);
              shLX = THREE.MathUtils.lerp(-2.65, 0.15, k);
              elRX = -0.08; elLX = -0.15;
            } else {
              pelvisY -= 0.24 * (1 - k);
              upperX = THREE.MathUtils.lerp(0.62, 0.14, k);
              upperY = THREE.MathUtils.lerp(0.25, -0.28, k);
              shRX = THREE.MathUtils.lerp(0.25, -0.38, k);
              elRX = THREE.MathUtils.lerp(-0.08, -0.8, k);
            }
            break;
          }
          case 'twinCross': {
            if (p.state === 'windup') {
              pelvisY -= 0.14 * k;
              shRX = -1.25; shLX = -1.25;
              shRZ = THREE.MathUtils.lerp(-0.3, -1.25, k);
              shLZ = THREE.MathUtils.lerp(0.3, 1.25, k);
              elRX = -0.25; elLX = -0.25;
            } else if (p.state === 'strike') {
              pelvisY -= 0.08 * (1 - k);
              upperX = 0.42;
              shRX = -1.35; shLX = -1.35;
              shRZ = THREE.MathUtils.lerp(-1.25, 0.9, k);
              shLZ = THREE.MathUtils.lerp(1.25, -0.9, k);
              elRX = -0.15; elLX = -0.15;
            } else {
              upperX = THREE.MathUtils.lerp(0.42, 0.14, k);
              shRX = THREE.MathUtils.lerp(-1.35, -0.38, k);
              shLX = THREE.MathUtils.lerp(-1.35, -0.32, k);
              shRZ = THREE.MathUtils.lerp(0.9, -0.26, k);
              shLZ = THREE.MathUtils.lerp(-0.9, 0.18, k);
            }
            break;
          }
          case 'twinSlash': {
            if (p.state === 'windup') {
              upperX = THREE.MathUtils.lerp(0.14, -0.22, k);
              shRX = THREE.MathUtils.lerp(-0.4, -2.75, k);
              shLX = THREE.MathUtils.lerp(-0.35, -2.7, k);
              shRZ = -0.45; shLZ = 0.5;
              elRX = -0.35; elLX = -0.35;
            } else if (p.state === 'strike') {
              pelvisY -= 0.16 * k;
              upperX = THREE.MathUtils.lerp(-0.22, 0.5, k);
              shRX = THREE.MathUtils.lerp(-2.75, -0.15, k);
              shLX = THREE.MathUtils.lerp(-2.7, -0.15, k);
              shRZ = 0.35; shLZ = -0.45;
              elRX = -0.1; elLX = -0.1;
            } else {
              pelvisY -= 0.16 * (1 - k);
              upperX = THREE.MathUtils.lerp(0.5, 0.14, k);
              shRX = THREE.MathUtils.lerp(-0.15, -0.38, k);
              shLX = THREE.MathUtils.lerp(-0.15, -0.32, k);
            }
            break;
          }
          case 'netThrow': {
            if (p.state === 'windup') {
              upperY = THREE.MathUtils.lerp(-0.28, 1.05, k);
              shLX = THREE.MathUtils.lerp(-0.4, -1.65, k);
              shLZ = THREE.MathUtils.lerp(0.2, 1.15, k);
              elLX = -0.55;
            } else if (p.state === 'strike') {
              upperY = THREE.MathUtils.lerp(1.05, -1.05, k);
              upperX = 0.34;
              shLX = -1.25;
              shLZ = THREE.MathUtils.lerp(1.15, -0.75, k);
              elLX = -0.15;
            } else {
              upperY = THREE.MathUtils.lerp(-1.05, -0.28, k);
              shLX = THREE.MathUtils.lerp(-1.25, -0.32, k);
              shLZ = THREE.MathUtils.lerp(-0.75, 0.18, k);
            }
            break;
          }
          case 'backhand': {
            if (p.state === 'windup') {
              upperY = THREE.MathUtils.lerp(0.45, 0.88, k);
              shRX = -1.15;
              shRZ = THREE.MathUtils.lerp(0.4, 0.9, k);
              elRX = -0.5;
              if (v.weapon === 'twinSica') { shLX = -1.1; shLZ = 0.85; elLX = -0.4; }
            } else if (p.state === 'strike') {
              upperY = THREE.MathUtils.lerp(0.88, -0.88, k);
              upperX = 0.28;
              shRX = -1.35;
              shRZ = THREE.MathUtils.lerp(0.9, -1.05, k);
              elRX = -0.2;
              if (v.weapon === 'twinSica') { shLX = -1.35; shLZ = THREE.MathUtils.lerp(0.85, -0.95, k); elLX = -0.2; }
            } else {
              upperY = THREE.MathUtils.lerp(-0.88, -0.28, k);
              shRX = THREE.MathUtils.lerp(-1.35, -0.38, k);
              shRZ = THREE.MathUtils.lerp(-1.05, -0.26, k);
              elRX = THREE.MathUtils.lerp(-0.2, -0.8, k);
            }
            break;
          }
          case 'overhead': {
            if (p.state === 'windup') {
              upperX = THREE.MathUtils.lerp(0.14, -0.22, k);
              upperY = THREE.MathUtils.lerp(-0.28, -0.45, k);
              shRX = THREE.MathUtils.lerp(-0.4, -2.85, k);
              shRZ = -0.1;
              elRX = -0.35;
            } else if (p.state === 'strike') {
              pelvisY -= 0.16 * k;
              upperX = THREE.MathUtils.lerp(-0.22, 0.48, k);
              upperY = THREE.MathUtils.lerp(-0.45, 0.35, k);
              shRX = THREE.MathUtils.lerp(-2.85, -0.15, k);
              elRX = -0.1;
            } else {
              pelvisY -= 0.16 * (1 - k);
              upperX = THREE.MathUtils.lerp(0.48, 0.14, k);
              upperY = THREE.MathUtils.lerp(0.35, -0.28, k);
              shRX = THREE.MathUtils.lerp(-0.15, -0.38, k);
              elRX = THREE.MathUtils.lerp(-0.1, -0.8, k);
            }
            break;
          }
          case 'bash': {
            if (p.state === 'windup') {
              upperY = THREE.MathUtils.lerp(-0.28, 0.45, k);
              shLX = -0.65; shLY = 0.2; elLX = -1.45;
            } else if (p.state === 'strike') {
              upperY = THREE.MathUtils.lerp(0.45, -0.82, k);
              upperX = 0.34;
              shLX = -1.45; shLY = -0.25; elLX = -0.38;
              shRX = 0.45;
            } else {
              upperY = THREE.MathUtils.lerp(-0.82, -0.28, k);
              upperX = THREE.MathUtils.lerp(0.34, 0.14, k);
              shLX = THREE.MathUtils.lerp(-1.45, -0.32, k);
              elLX = THREE.MathUtils.lerp(-0.38, -0.9, k);
            }
            break;
          }
          default: {
            // slash
            if (p.state === 'windup') {
              upperY = THREE.MathUtils.lerp(-0.28, -0.78, k);
              shRX = THREE.MathUtils.lerp(-0.38, -1.12, k);
              shRZ = THREE.MathUtils.lerp(-0.26, -0.95, k);
              elRX = -0.75;
            } else if (p.state === 'strike') {
              upperY = THREE.MathUtils.lerp(-0.78, 0.85, k);
              upperX = 0.28;
              shRX = THREE.MathUtils.lerp(-1.12, -1.35, k);
              shRZ = THREE.MathUtils.lerp(-0.95, 0.92, k);
              elRX = -0.22;
            } else {
              upperY = THREE.MathUtils.lerp(0.85, -0.28, k);
              shRX = THREE.MathUtils.lerp(-1.35, -0.38, k);
              shRZ = THREE.MathUtils.lerp(0.92, -0.26, k);
              elRX = THREE.MathUtils.lerp(-0.22, -0.8, k);
            }
          }
        }
      }

      if ((p.dazed ?? 0) > 0 && p.state === 'idle') {
        upperX = 0.34;
        upperZ = Math.sin(clock.elapsedTime * 7.5) * 0.22;
        headX = 0.3;
        shLX = -0.18; shRX = -0.18;
      }
      if ((p.wallSplat ?? 0) > 0) {
        upperX = 0.48;
        headX = 0.35;
        shLX = -0.25; shRX = -0.25;
      }
      // Directional 4-step Hit Reactions (head_snap, gut_crunch, chest_recoil, leg_trip)
      if ((p.hitReactionT ?? 0) > 0 && p.state === 'stagger') {
        const rk = Math.min(1, (p.hitReactionT ?? 0) / 0.42);
        if (p.hitReaction === 'head_snap') {
          headX = -0.78 * rk;
          upperX = -0.46 * rk;
          shLZ = 0.55; shRZ = -0.55;
        } else if (p.hitReaction === 'gut_crunch') {
          pelvisY -= 0.20 * rk;
          upperX = 0.68 * rk;
          headX = 0.42 * rk;
          shLX = 0.35; shRX = 0.35;
          elLX = -1.45; elRX = -1.45;
        } else if (p.hitReaction === 'leg_trip') {
          pelvisY -= 0.26 * rk;
          rootRoll = 0.44 * rk;
          hipLX = -0.78 * rk; kneeLX = 1.15 * rk;
          hipRX = 0.42 * rk; kneeRX = 0.85 * rk;
        } else {
          upperX = -0.52 * rk;
          upperY = 0.32 * rk;
          shLZ = 0.68; shRZ = -0.68;
        }
      }
      // 5 Unique Weapon-Family [E] Finisher Choreographies
      if ((p.finisherT ?? 0) > 0 && p.finisherChoreo) {
        const fk = 1 - Math.min(1, (p.finisherT ?? 0) / 0.65);
        blend = 28;
        switch (p.finisherChoreo) {
          case 'spear_impale':
            pelvisY -= 0.14;
            upperX = THREE.MathUtils.lerp(-0.18, 0.52, fk);
            shRX = THREE.MathUtils.lerp(0.65, -2.05, fk);
            elRX = THREE.MathUtils.lerp(-1.55, -0.04, fk);
            shLX = -1.25;
            break;
          case 'twin_scissor':
            upperX = 0.45;
            shRX = -1.45; shLX = -1.45;
            shRZ = THREE.MathUtils.lerp(-1.3, 1.05, fk);
            shLZ = THREE.MathUtils.lerp(1.3, -1.05, fk);
            elRX = -0.15; elLX = -0.15;
            break;
          case 'hammer_flatten':
            pelvisY -= 0.28 * fk;
            upperX = THREE.MathUtils.lerp(-0.42, 0.72, fk);
            shRX = THREE.MathUtils.lerp(-3.1, 0.32, fk);
            shLX = THREE.MathUtils.lerp(-2.9, 0.28, fk);
            elRX = -0.1; elLX = -0.1;
            break;
          case 'trident_pin':
            pelvisY -= 0.16;
            upperY = THREE.MathUtils.lerp(-0.85, 0.75, fk);
            shRX = THREE.MathUtils.lerp(0.45, -1.65, fk);
            shLX = -1.1; shLZ = -0.55;
            break;
          default: // gladius_throat
            pelvisY -= 0.1;
            upperY = THREE.MathUtils.lerp(-0.6, 0.95, fk);
            upperX = 0.38;
            shRX = -1.52; shRZ = THREE.MathUtils.lerp(-0.9, 0.85, fk);
            elRX = -0.1;
            break;
        }
      }
      // [T] Crowd Favor Victory Roar Taunt
      if ((p.taunting ?? 0) > 0 && p.state === 'idle') {
        const tk = Math.min(1, (p.taunting ?? 0) / 0.9);
        upperX = -0.22 * tk;
        headX = -0.28 * tk;
        shLX = -2.45 * tk; shLZ = 0.58; elLX = -0.25;
        shRX = -2.45 * tk; shRZ = -0.58; elRX = -0.25;
      }

      // Authentic Akira / Tron Hard-Light Cycle seated sportbike pose
      if (p.ridingCycle) {
        const spd01 = THREE.MathUtils.clamp(p.cycleSpeed01 ?? 0, 0, 1);
        const lean = THREE.MathUtils.clamp(p.cycleLean ?? 0, -0.6, 0.6);
        const turbo = Boolean(p.cycleTurbo);
        const drift = Boolean(p.cycleDrift);
        const vib = Math.sin(clock.elapsedTime * (22 + spd01 * 20)) * (0.004 + spd01 * 0.006);

        pelvisY = 0.74 - spd01 * 0.04 - (turbo ? 0.04 : 0) + vib;
        rootZ = -0.24 - (turbo ? 0.03 : 0);
        rootRoll = lean * 1.12;
        rootPitch = turbo ? 0.06 : -0.02 + spd01 * 0.04;
        rootYaw = -lean * 0.14;

        upperX = 0.56 + spd01 * 0.28 + (turbo ? 0.18 : 0);
        upperY = -lean * 0.22;
        upperZ = lean * 0.16;
        headX = -upperX * 0.78;
        headY = -lean * 0.52;

        // Straddle chassis onto rearset footpegs, dropping left boot down when stopped
        const stopBlend = spd01 < 0.08 ? 1 - spd01 / 0.08 : 0;
        const leftHang = drift && lean < -0.18 ? 1 : 0;
        const rightHang = drift && lean > 0.18 ? 1 : 0;
        hipLX = THREE.MathUtils.lerp(-1.18 - leftHang * 0.14, -0.54, stopBlend);
        hipRX = -1.18 - rightHang * 0.14;
        hipLZ = THREE.MathUtils.lerp(0.36 + leftHang * 0.22, 0.54, stopBlend);
        hipRZ = -0.36 - rightHang * 0.22;
        kneeLX = THREE.MathUtils.lerp(2.15, 0.78, stopBlend);
        kneeRX = 2.15;
        footLX = THREE.MathUtils.lerp(0.28, -0.08, stopBlend);
        footRX = 0.28;

        // Arms reach forward onto clip-on handlebars with counter-steering flex
        const steer = THREE.MathUtils.clamp(-lean * 1.4, -0.6, 0.6);
        shLX = -1.16 - spd01 * 0.12 - (turbo ? 0.10 : 0) + steer * 0.16;
        shRX = -1.16 - spd01 * 0.12 - (turbo ? 0.10 : 0) - steer * 0.16;
        shLY = -0.14;
        shRY = 0.14;
        shLZ = 0.24 + (turbo ? 0.08 : 0);
        shRZ = -0.24 - (turbo ? 0.08 : 0);
        elLX = -0.68 - (turbo ? 0.26 : 0) - steer * 0.12;
        elRX = -0.68 - (turbo ? 0.26 : 0) + steer * 0.12;
        blend = 18;
      }

      // Heel-strike footstep dust/spark puffs (suppressed while seated on Light-Cycle)
      const crossedPos = prevSinL.current <= 0 && sinL > 0;
      const crossedNeg = prevSinL.current >= 0 && sinL < 0;
      prevSinL.current = sinL;
      if (!p.ridingCycle && ((moveMag > 0.22 && (crossedPos || crossedNeg) && (p.airY ?? 0) < 0.08) || squash > 0.72)) {
        const slot = dustState.current[dustIdx.current % 4];
        dustIdx.current++;
        slot.life = 0.26;
        slot.x = crossedPos ? 0.14 : -0.14;
        slot.z = -0.06;
      }
      for (let i = 0; i < 4; i++) {
        const dMesh = dustRefs[i].current;
        const stDust = dustState.current[i];
        if (!dMesh) continue;
        if (stDust.life > 0) {
          stDust.life = Math.max(0, stDust.life - dt);
          const age = 1 - stDust.life / 0.26;
          dMesh.visible = true;
          dMesh.position.set(stDust.x, 0.04 + age * 0.16, stDust.z - age * 0.25);
          dMesh.scale.setScalar(0.55 + age * 1.45);
          dMesh.rotation.y += dt * 7;
        } else {
          dMesh.visible = false;
        }
      }

      // Clock-Heat Kinetic Burn + Weapon Counterweight Follow-Through
      if ((p.weaponHeat ?? 0) > heatRef.current) {
        heatRef.current = Math.min(1, p.weaponHeat ?? 0);
      } else if (p.state === 'strike' && (p.atk === 'heavy' || p.atk === 'light3' || (p.riposte ?? 0) > 0.2)) {
        heatRef.current = Math.max(heatRef.current, 0.76);
      } else {
        heatRef.current = Math.max(0, heatRef.current * Math.exp(-1.15 * dt));
      }
      if (weaponGroupR.current) {
        const massLag = weaponBundle.massClass === 'heavy' ? 0.22 : weaponBundle.massClass === 'medium' ? 0.10 : 0.05;
        let tiltX = 0;
        if (p.state === 'windup') tiltX = -massLag * k;
        else if (p.state === 'strike') tiltX = massLag * 1.15 * k;
        else if (p.state === 'recover') tiltX = massLag * 0.85 * (1 - k);
        weaponGroupR.current.rotation.x = smooth(weaponGroupR.current.rotation.x, tiltX, 18, dt);
      }

      // Apply smooth damping + micro impact jitter on hurt
      const impactJitter = p.hurt > 0.25 ? Math.sin(clock.elapsedTime * 68) * 0.04 * p.hurt : 0;
      upper.current.position.x = impactJitter;
      root.current.position.y = smooth(root.current.position.y, pelvisY + (p.airY ?? 0), blend, dt);
      root.current.position.z = smooth(root.current.position.z, rootZ, blend, dt);
      root.current.rotation.x = smooth(root.current.rotation.x, rootPitch, blend, dt);
      root.current.rotation.y = smooth(root.current.rotation.y, rootYaw, blend, dt);
      root.current.rotation.z = smooth(root.current.rotation.z, rootRoll, blend, dt);

      upper.current.rotation.x = smooth(upper.current.rotation.x, upperX, blend, dt);
      upper.current.rotation.y = smooth(upper.current.rotation.y, upperY, blend, dt);
      upper.current.rotation.z = smooth(upper.current.rotation.z, upperZ, blend, dt);

      head.current.rotation.y = headY !== undefined
        ? smooth(head.current.rotation.y, headY, blend, dt)
        : -(upper.current.rotation.y + root.current.rotation.y * 0.45);
      head.current.rotation.x = smooth(head.current.rotation.x, headX, blend, dt);

      hipL.current.rotation.x = smooth(hipL.current.rotation.x, hipLX, blend, dt);
      hipR.current.rotation.x = smooth(hipR.current.rotation.x, hipRX, blend, dt);
      hipL.current.rotation.z = smooth(hipL.current.rotation.z, hipLZ, blend, dt);
      hipR.current.rotation.z = smooth(hipR.current.rotation.z, hipRZ, blend, dt);
      kneeL.current.rotation.x = smooth(kneeL.current.rotation.x, kneeLX, blend, dt);
      kneeR.current.rotation.x = smooth(kneeR.current.rotation.x, kneeRX, blend, dt);
      footL.current.rotation.x = smooth(footL.current.rotation.x, footLX, blend, dt);
      footR.current.rotation.x = smooth(footR.current.rotation.x, footRX, blend, dt);

      shL.current.rotation.x = smooth(shL.current.rotation.x, shLX, blend, dt);
      shL.current.rotation.y = smooth(shL.current.rotation.y, shLY, blend, dt);
      shL.current.rotation.z = smooth(shL.current.rotation.z, shLZ, blend, dt);
      elL.current.rotation.x = smooth(elL.current.rotation.x, elLX, blend, dt);

      shR.current.rotation.x = smooth(shR.current.rotation.x, shRX, blend, dt);
      shR.current.rotation.y = smooth(shR.current.rotation.y, shRY, blend, dt);
      shR.current.rotation.z = smooth(shR.current.rotation.z, shRZ, blend, dt);
      elR.current.rotation.x = smooth(elR.current.rotation.x, elRX, blend, dt);

      // Flowing Hoplomachus cape flutter + high-speed Light-Cycle slipstream trail
      if (cape0.current && cape1.current && cape2.current) {
        const flow = p.ridingCycle
          ? 0.92 + (p.cycleSpeed01 ?? 0) * 0.58 + (p.cycleTurbo ? 0.26 : 0)
          : 0.22 + Math.max(0, lvz) * 0.55 + (p.state === 'dodge' ? 0.6 : 0);
        const flutter = p.ridingCycle
          ? Math.sin(clock.elapsedTime * (16 + (p.cycleSpeed01 ?? 0) * 14)) * (0.1 + (p.cycleSpeed01 ?? 0) * 0.12)
          : Math.sin(clock.elapsedTime * 7 + moveMag * 4) * (0.08 + moveMag * 0.16);
        cape0.current.rotation.x = smooth(cape0.current.rotation.x, flow + flutter, 10, dt);
        cape1.current.rotation.x = smooth(cape1.current.rotation.x, flow * 0.45 - flutter * 0.8, 10, dt);
        cape2.current.rotation.x = smooth(cape2.current.rotation.x, flow * 0.25 + flutter * 1.1, 10, dt);
        cape0.current.rotation.z = smooth(
          cape0.current.rotation.z,
          p.ridingCycle ? -(p.cycleLean ?? 0) * 0.45 : -lvx * 0.25 - upper.current.rotation.y * 0.3,
          p.ridingCycle ? 12 : 10,
          dt,
        );
      }

      // Scratch-Kin (.TMP) articulated fiber-optic data-cable tail sway
      if (tail0.current && tail1.current && tail2.current) {
        const tailSpd = p.ridingCycle ? Math.max(0.35, p.cycleSpeed01 ?? 0) : moveMag;
        const rate = 4.2 + tailSpd * 9.5;
        tail0.current.rotation.x = smooth(tail0.current.rotation.x, 0.48 + tailSpd * 0.42, 10, dt);
        tail0.current.rotation.y = smooth(tail0.current.rotation.y, Math.sin(clock.elapsedTime * rate) * 0.28, 10, dt);
        tail1.current.rotation.y = smooth(tail1.current.rotation.y, Math.sin(clock.elapsedTime * rate - 0.85) * 0.36, 10, dt);
        tail2.current.rotation.y = smooth(tail2.current.rotation.y, Math.sin(clock.elapsedTime * rate - 1.7) * 0.44, 10, dt);
      }

      // Media-Born (.PNG) flowing prism shoulder ribbon sway
      if (mediaRibbonL.current && mediaRibbonR.current) {
        const lift = p.ridingCycle ? 0.9 : 0.28 + moveMag * 0.4;
        const sway = Math.sin(clock.elapsedTime * (5 + moveMag * 7)) * 0.16;
        mediaRibbonL.current.rotation.x = smooth(mediaRibbonL.current.rotation.x, lift + sway, 10, dt);
        mediaRibbonR.current.rotation.x = smooth(mediaRibbonR.current.rotation.x, lift - sway, 10, dt);
      }

      // Per-limb colors & emissive damage hints + cyber-limb prosthetics + Version 0.1 wireframe boss override
      const pulse = 0.5 + 0.5 * Math.sin(clock.elapsedTime * 22);
      const isWire = Boolean(p.wireframeBoss);
      const tint = (mat: THREE.MeshLambertMaterial, ratio: number, cyber?: boolean, restColor = colors.base) => {
        mat.wireframe = isWire;
        if (isWire) {
          mat.color.copy(colors.proto);
          mat.emissive.copy(colors.proto);
          mat.emissiveIntensity = 0.72 + pulse * 0.25;
          return;
        }
        if (cyber && ratio > 0.3) {
          mat.color.copy(colors.cyber);
          mat.emissive.copy(colors.cyber);
          mat.emissiveIntensity = 0.48;
        } else if (ratio > 0.65) {
          mat.color.copy(restColor);
          mat.emissive.copy(colors.black);
          mat.emissiveIntensity = 0.24;
        } else if (ratio > 0.30) {
          mat.color.copy(colors.amber);
          mat.emissive.copy(colors.amber);
          mat.emissiveIntensity = 0.35;
        } else {
          mat.color.copy(colors.crimson);
          mat.emissive.copy(colors.crimson);
          mat.emissiveIntensity = ratio <= 0 ? 0.45 + pulse * 0.45 : 0.4;
        }
        if (p.telegraph > 0.01) {
          mat.emissive.lerp(colors.warn, p.telegraph);
          mat.emissiveIntensity = Math.max(mat.emissiveIntensity, p.telegraph * 0.7);
        }
        if (p.hurt > 0.01) {
          mat.color.lerp(colors.white, p.hurt);
          mat.emissive.lerp(colors.white, p.hurt);
          mat.emissiveIntensity = Math.max(mat.emissiveIntensity, p.hurt > 0.35 ? 0.92 : p.hurt * 0.85);
        }
      };
      tint(mats.head, limbs?.head.ratio ?? 1, p.cyberLimbs?.head, colors.faceBase);
      tint(mats.torso, limbs?.torso.ratio ?? 1, p.cyberLimbs?.torso, colors.base);
      tint(mats.armL, limbs?.armL.ratio ?? 1, p.cyberLimbs?.armL, colors.base);
      tint(mats.armR, limbs?.armR.ratio ?? 1, p.cyberLimbs?.armR, colors.base);
      tint(mats.legL, limbs?.legL.ratio ?? 1, p.cyberLimbs?.legL, colors.pantsBase);
      tint(mats.legR, limbs?.legR.ratio ?? 1, p.cyberLimbs?.legR, colors.pantsBase);
      mats.bronze.wireframe = isWire;
      mats.iron.wireframe = isWire;
      mats.gearPaint.wireframe = isWire;

      const gold = colors.amber;
      const rip = p.riposte ?? 0;
      weaponMeshR.current?.setDynamicState({
        heat: heatRef.current,
        telegraph: p.telegraph,
        riposte: rip,
        coreColor: p.coreColor,
        wireframe: isWire,
      });
      weaponMeshL.current?.setDynamicState({
        heat: heatRef.current,
        telegraph: p.telegraph,
        riposte: rip,
        coreColor: p.coreColor,
        wireframe: isWire,
      });
      offhandMesh.current?.setDynamicState({
        telegraph: p.telegraph,
        parryReady: parryStance,
        hurt: p.hurt,
        wireframe: isWire,
      });
      mats.inkOutline.visible = !isWire;

      if (auraGroup.current && auraId !== 'none') {
        const t = clock.elapsedTime;
        auraGroup.current.rotation.y = t * (auraId === 'glitch_orbit' ? 2.4 : 1.15);
        auraGroup.current.position.y = auraId === 'sovereign_crown' ? 0.92 + Math.sin(t * 2.8) * 0.05 : Math.sin(t * 2.2) * 0.04;
      }

      mats.gearPaint.color.copy(colors.gear).lerp(colors.warn, p.telegraph).lerp(gold, parryStance * 0.7).lerp(colors.white, p.hurt);
      mats.gearPaint.emissive.copy(parryStance > 0.1 ? gold : colors.gear).lerp(colors.warn, p.telegraph);
      mats.gearPaint.emissiveIntensity = Math.max(p.telegraph * 0.6 + p.hurt * 0.5, parryStance * 0.85);

      mats.trim.color.copy(colors.trim).lerp(colors.warn, p.telegraph).lerp(gold, Math.max(parryStance, rip)).lerp(colors.white, p.hurt);
      mats.trim.emissive.copy(parryStance > 0.1 || rip > 0.1 ? gold : colors.trim);
      mats.trim.emissiveIntensity = Math.max(0.14 + p.telegraph * 0.5 + p.hurt * 0.4, parryStance * 0.95, rip * 0.75);
    });

    const speciesScale = species
      ? resolveSpeciesScale(species, activeMorph)
      : race
        ? { ...RACE_BODY_PROPORTIONS[race], headScale: 1 }
        : { x: 1, y: 1, z: 1, headScale: 1 };
    const hasSpeciesTail = activeSpecies === 'cat' || activeSpecies === 'dragon' || activeSpecies === 'demon';
    const orcRatio = activeSpecies === 'elf' ? Math.max(0, Math.min(1, activeMorph)) : 0;

    const isSleeveless = charStyle.topStyle === 'vest';
    const isShortSleeve = charStyle.topStyle === 'tunic';
    const upperArmMat = isSleeveless ? mats.skin : mats.armL;
    const upperArmMatR = isSleeveless ? mats.skin : mats.armR;
    const forearmMatL = (isSleeveless || isShortSleeve) ? mats.skin : mats.armL;
    const forearmMatR = (isSleeveless || isShortSleeve) ? mats.skin : mats.armR;
    const thighGeo = charStyle.bottomStyle === 'cargo' ? charGeos.cargoThigh : charGeos.thigh;
    const shinGeo = charStyle.bottomStyle === 'cargo' ? charGeos.cargoShin : charGeos.shinTrouser;
    const legTightScale = charStyle.bottomStyle === 'leggings' ? 0.86 : 1;
    const thighBare = charStyle.bottomStyle === 'kilt';
    const calfBare = charStyle.bottomStyle === 'shorts' || charStyle.bottomStyle === 'kilt';
    const bootGeo = charStyle.bootStyle === 'hightops' ? charGeos.hightopBoot : charGeos.boot;

    return (
      <group ref={group} scale={[scale * speciesScale.x, scale * speciesScale.y, scale * speciesScale.z]}>
        {/* Grounded low-poly PS1 two-ring contact shadow + heel-strike dust puffs */}
        <mesh position={[0, 0.024, 0]} rotation={[-Math.PI / 2, 0, 0]} material={mats.shadowOuter}>
          <circleGeometry args={[0.62, 10]} />
        </mesh>
        <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]} material={mats.shadow}>
          <circleGeometry args={[0.42, 8]} />
        </mesh>
        {[0, 1, 2, 3].map((i) => (
          <mesh key={`dust-${i}`} ref={dustRefs[i]} visible={false} rotation={[-Math.PI / 2, 0, 0]} material={mats.dust}>
            <ringGeometry args={[0.07, 0.16, 6]} />
          </mesh>
        ))}

        <group ref={root} position={[0, 1.015, 0]}>
          {/* 7.5-Head Waist, Belt & Brass Buckle */}
          <mesh geometry={charGeos.pelvis} position={[0, -0.02, 0]} material={mats.legL} />
          <mesh position={[0, 0.04, 0]} scale={[1.02, 1, 0.72]} material={mats.leather}>
            <cylinderGeometry args={[0.156, 0.160, 0.052, 8]} />
          </mesh>
          <mesh position={[0, 0.04, 0.112]} material={mats.bronze}>
            <boxGeometry args={[0.048, 0.044, 0.022]} />
          </mesh>

          {/* Halfling signature hip courier pouch */}
          {activeSpecies === 'halfling' && (
            <group position={[0.155, 0.015, 0.045]} rotation={[0, 0.22, -0.1]}>
              <mesh material={mats.leather}><boxGeometry args={[0.075, 0.095, 0.105]} /></mesh>
              <mesh position={[0.038, 0.015, 0]} material={mats.bronze}><boxGeometry args={[0.014, 0.028, 0.042]} /></mesh>
            </group>
          )}

          {/* Species Tails (Catfolk, Dragonborn, Demon) or Legacy Scratch-Kin Tail */}
          {activeSpecies === 'cat' && (
            <group ref={tail0} position={[0, -0.02, -0.13]}>
              <mesh position={[0, -0.11, 0]} material={mats.skin}><cylinderGeometry args={[0.022, 0.018, 0.24, 5]} /></mesh>
              <group ref={tail1} position={[0, -0.22, 0]}>
                <mesh position={[0, -0.11, 0]} material={mats.skin}><cylinderGeometry args={[0.018, 0.015, 0.24, 5]} /></mesh>
                <group ref={tail2} position={[0, -0.22, 0]}>
                  <mesh position={[0, -0.09, 0]} material={mats.hair}><cylinderGeometry args={[0.015, 0.012, 0.20, 5]} /></mesh>
                  <mesh position={[0, -0.20, 0]} material={mats.raceGlow}><sphereGeometry args={[0.024, 5, 5]} /></mesh>
                </group>
              </group>
            </group>
          )}
          {activeSpecies === 'dragon' && (
            <group ref={tail0} position={[0, -0.03, -0.14]}>
              <mesh position={[0, -0.13, 0]} material={mats.skin}><cylinderGeometry args={[0.056, 0.042, 0.28, 6]} /></mesh>
              <mesh position={[0, -0.13, -0.045]} material={mats.horn}><boxGeometry args={[0.018, 0.16, 0.04]} /></mesh>
              <group ref={tail1} position={[0, -0.25, 0]}>
                <mesh position={[0, -0.12, 0]} material={mats.skin}><cylinderGeometry args={[0.040, 0.026, 0.26, 6]} /></mesh>
                <mesh position={[0, -0.12, -0.035]} material={mats.horn}><boxGeometry args={[0.016, 0.14, 0.032]} /></mesh>
                <group ref={tail2} position={[0, -0.24, 0]}>
                  <mesh position={[0, -0.11, 0]} rotation={[Math.PI, 0, 0]} material={mats.horn}><coneGeometry args={[0.028, 0.24, 5]} /></mesh>
                </group>
              </group>
            </group>
          )}
          {activeSpecies === 'demon' && (
            <group ref={tail0} position={[0, -0.02, -0.13]}>
              <mesh position={[0, -0.11, 0]} material={mats.skin}><cylinderGeometry args={[0.016, 0.014, 0.24, 5]} /></mesh>
              <group ref={tail1} position={[0, -0.22, 0]}>
                <mesh position={[0, -0.11, 0]} material={mats.skin}><cylinderGeometry args={[0.014, 0.012, 0.24, 5]} /></mesh>
                <group ref={tail2} position={[0, -0.22, 0]}>
                  <mesh position={[0, -0.09, 0]} material={mats.horn}><cylinderGeometry args={[0.012, 0.010, 0.18, 5]} /></mesh>
                  <mesh position={[0, -0.20, 0]} scale={[1.3, 1.5, 0.45]} material={mats.raceGlow}><octahedronGeometry args={[0.048, 0]} /></mesh>
                </group>
              </group>
            </group>
          )}
          {!hasSpeciesTail && !species && race === 'scratch' && (
            <group ref={tail0} position={[0, -0.02, -0.13]}>
              <mesh position={[0, -0.11, 0]} material={mats.leather}><cylinderGeometry args={[0.022, 0.019, 0.24, 5]} /></mesh>
              <group ref={tail1} position={[0, -0.22, 0]}>
                <mesh position={[0, -0.11, 0]} material={mats.leather}><cylinderGeometry args={[0.019, 0.016, 0.24, 5]} /></mesh>
                <group ref={tail2} position={[0, -0.22, 0]}>
                  <mesh position={[0, -0.09, 0]} material={mats.raceSub}><cylinderGeometry args={[0.016, 0.013, 0.20, 5]} /></mesh>
                  <mesh position={[0, -0.21, 0]} material={mats.raceGlow}><octahedronGeometry args={[0.038, 0]} /></mesh>
                </group>
              </group>
            </group>
          )}

          {/* Left leg (+X): Customizable Bottoms (Trousers / Cargo / Shorts / Kilt / Leggings) + Footwear */}
          <group ref={hipL} position={[0.095, 0, 0]} scale={[legTightScale, 1, legTightScale]}>
            <mesh geometry={thighGeo} material={thighBare ? mats.skin : mats.legL} />
            {!civilian && charStyle.bottomStyle !== 'cargo' && <mesh geometry={charGeos.outlines.thigh} material={mats.inkOutline} />}
            {charStyle.bottomStyle === 'cargo' && (
              <mesh position={[0.088, -0.22, 0.01]} material={mats.legL}><boxGeometry args={[0.036, 0.13, 0.095]} /></mesh>
            )}
            <group ref={kneeL} position={[0, -0.48, 0]}>
              <mesh geometry={shinGeo} material={calfBare ? mats.skin : mats.legL} />
              {!civilian && charStyle.bottomStyle !== 'cargo' && <mesh geometry={charGeos.outlines.shinTrouser} material={mats.inkOutline} />}
              {charStyle.bootStyle !== 'sandals' && (
                <>
                  <mesh geometry={bootGeo} material={mats.boot} />
                  {!civilian && charStyle.bootStyle !== 'hightops' && <mesh geometry={charGeos.outlines.boot} material={mats.inkOutline} />}
                </>
              )}
              {charStyle.bootStyle === 'hightops' && (
                <mesh position={[0, -0.51, 0.036]} material={mats.trim}><boxGeometry args={[0.145, 0.024, 0.24]} /></mesh>
              )}
              {charStyle.bootStyle === 'greaves' && (
                <>
                  <mesh position={[0, -0.02, 0.062]} material={mats.bronze}><boxGeometry args={[0.092, 0.082, 0.040]} /></mesh>
                  <mesh position={[0, -0.22, 0.064]} material={mats.bronze}><boxGeometry args={[0.072, 0.28, 0.032]} /></mesh>
                </>
              )}
              {charStyle.bootStyle === 'sandals' && (
                <>
                  <mesh position={[0, -0.505, 0.035]} material={mats.boot}><boxGeometry args={[0.115, 0.035, 0.21]} /></mesh>
                  <mesh position={[0, -0.44, 0.015]} material={mats.leather}><cylinderGeometry args={[0.060, 0.060, 0.085, 6]} /></mesh>
                </>
              )}
              {!civilian && (
                <>
                  <mesh position={[0, 0.01, 0.052]} material={mats.bronze}>
                    <boxGeometry args={[0.082, 0.072, 0.036]} />
                  </mesh>
                  <mesh position={[0, -0.18, 0.054]} material={mats.gearPaint}>
                    <boxGeometry args={[0.048, 0.22, 0.024]} />
                  </mesh>
                </>
              )}
              <group ref={footL} position={[0, -0.50, 0]} />
            </group>
          </group>

          {/* Right leg (-X): Customizable Bottoms + Footwear */}
          <group ref={hipR} position={[-0.095, 0, 0]} scale={[legTightScale, 1, legTightScale]}>
            <mesh geometry={thighGeo} material={thighBare ? mats.skin : mats.legR} />
            {!civilian && charStyle.bottomStyle !== 'cargo' && <mesh geometry={charGeos.outlines.thigh} material={mats.inkOutline} />}
            {charStyle.bottomStyle === 'cargo' && (
              <mesh position={[-0.088, -0.22, 0.01]} material={mats.legR}><boxGeometry args={[0.036, 0.13, 0.095]} /></mesh>
            )}
            <group ref={kneeR} position={[0, -0.48, 0]}>
              <mesh geometry={shinGeo} material={calfBare ? mats.skin : mats.legR} />
              {!civilian && charStyle.bottomStyle !== 'cargo' && <mesh geometry={charGeos.outlines.shinTrouser} material={mats.inkOutline} />}
              {charStyle.bootStyle !== 'sandals' && (
                <>
                  <mesh geometry={bootGeo} material={mats.boot} />
                  {!civilian && charStyle.bootStyle !== 'hightops' && <mesh geometry={charGeos.outlines.boot} material={mats.inkOutline} />}
                </>
              )}
              {charStyle.bootStyle === 'hightops' && (
                <mesh position={[0, -0.51, 0.036]} material={mats.trim}><boxGeometry args={[0.145, 0.024, 0.24]} /></mesh>
              )}
              {charStyle.bootStyle === 'greaves' && (
                <>
                  <mesh position={[0, -0.02, 0.062]} material={mats.bronze}><boxGeometry args={[0.092, 0.082, 0.040]} /></mesh>
                  <mesh position={[0, -0.22, 0.064]} material={mats.bronze}><boxGeometry args={[0.072, 0.28, 0.032]} /></mesh>
                </>
              )}
              {charStyle.bootStyle === 'sandals' && (
                <>
                  <mesh position={[0, -0.505, 0.035]} material={mats.boot}><boxGeometry args={[0.115, 0.035, 0.21]} /></mesh>
                  <mesh position={[0, -0.44, 0.015]} material={mats.leather}><cylinderGeometry args={[0.060, 0.060, 0.085, 6]} /></mesh>
                </>
              )}
              {!civilian && (
                <>
                  <mesh position={[0, 0.01, 0.052]} material={mats.bronze}>
                    <boxGeometry args={[0.082, 0.072, 0.036]} />
                  </mesh>
                  <mesh position={[0, -0.18, 0.054]} material={mats.gearPaint}>
                    <boxGeometry args={[0.048, 0.22, 0.024]} />
                  </mesh>
                </>
              )}
              <group ref={footR} position={[0, -0.50, 0]} />
            </group>
          </group>

          {/* Retiarius energy net snare cage */}
          <mesh ref={snareMesh} position={[0, 0.15, 0]} visible={false} material={mats.net}>
            <cylinderGeometry args={[0.52, 0.62, 1.85, 8, 3, true]} />
          </mesh>

          {/* Upper torso: Customizable Tops (Jacket / Trench / Vest / Tunic / Hoodie / Doublet) + Accessories */}
          <group ref={upper} position={[0, 0.04, 0]}>
            {/* Tailored lower hem / long trench / war kilt */}
            {charStyle.bottomStyle === 'kilt' && (
              <mesh geometry={charGeos.kiltSkirt} position={[0, -0.02, 0]} material={mats.legL} />
            )}
            {charStyle.topStyle === 'trench' ? (
              <mesh geometry={charGeos.trenchSkirt} position={[0, 0.02, 0]} material={mats.outfit} />
            ) : charStyle.topStyle !== 'vest' && (
              <mesh
                geometry={charGeos.coatSkirt}
                position={[0, 0.02, 0]}
                scale={race === 'archives' ? [1.14, 1.48, 1.14] : charStyle.topStyle === 'tunic' ? [1.06, 1.18, 1.06] : [1, 0.96, 1]}
                material={mats.outfit}
              />
            )}
            {/* Upper torso */}
            <mesh geometry={charGeos.torso} position={[0, 0.01, 0]} material={mats.torso} />
            {!civilian && <mesh geometry={charGeos.outlines.torso} position={[0, 0.01, 0]} material={mats.inkOutline} />}
            {charStyle.topStyle === 'jacket' || charStyle.topStyle === 'trench' ? (
              <mesh
                geometry={charGeos.highCollar}
                position={[0, 0.50, 0]}
                scale={charStyle.topStyle === 'trench' ? [1.18, 1.28, 1.15] : race === 'archives' ? [1.15, 1.2, 1.12] : [1, 1, 1]}
                material={race === 'archives' && charStyle.topStyle === 'jacket' ? mats.bronze : mats.outfit}
              />
            ) : null}
            {charStyle.topStyle === 'tunic' && (
              <mesh position={[0, 0.30, 0.015]} rotation={[0, 0, -0.55]} material={mats.trim}>
                <boxGeometry args={[0.055, 0.46, 0.24]} />
              </mesh>
            )}
            {charStyle.topStyle === 'hoodie' && (
              <mesh position={[0, 0.51, -0.04]} scale={[1.12, 0.95, 1.05]} material={mats.outfit}>
                <cylinderGeometry args={[0.135, 0.145, 0.10, 8]} />
              </mesh>
            )}
            {charStyle.topStyle === 'doublet' && (
              <group>
                {[0.18, 0.28, 0.38].map((by) => (
                  <mesh key={`dbl-${by}`} position={[0, by, 0.128]} material={mats.bronze}>
                    <boxGeometry args={[0.16, 0.022, 0.028]} />
                  </mesh>
                ))}
                <mesh position={[0, 0.50, 0]} scale={[1.05, 0.9, 1]} material={mats.bronze}>
                  <cylinderGeometry args={[0.125, 0.145, 0.06, 8]} />
                </mesh>
              </group>
            )}
            {charStyle.topStyle === 'vest' && (
              <mesh position={[0, 0.44, 0.115]} material={mats.trim}>
                <boxGeometry args={[0.20, 0.04, 0.04]} />
              </mesh>
            )}

            {/* Accessory Layer: Scarf / Bandolier / Data Pack / Half-Cape */}
            {charStyle.accessoryStyle === 'scarf' && (
              <group position={[0, 0.51, 0.01]}>
                <mesh scale={[1.08, 1, 0.9]} material={mats.trim}><cylinderGeometry args={[0.14, 0.15, 0.095, 8]} /></mesh>
                <mesh position={[0.06, -0.15, -0.13]} rotation={[0.22, 0, -0.12]} material={mats.trim}>
                  <boxGeometry args={[0.085, 0.34, 0.022]} />
                </mesh>
              </group>
            )}
            {charStyle.accessoryStyle === 'bandolier' && (
              <group position={[0, 0.31, 0.01]} rotation={[0, 0, 0.58]}>
                <mesh material={mats.leather}><boxGeometry args={[0.055, 0.50, 0.24]} /></mesh>
                {[-0.12, 0, 0.12].map((py) => (
                  <mesh key={`pouch-${py}`} position={[0, py, 0.125]} material={mats.bronze}>
                    <boxGeometry args={[0.065, 0.055, 0.032]} />
                  </mesh>
                ))}
              </group>
            )}
            {charStyle.accessoryStyle === 'pack' && (
              <group position={[0, 0.31, -0.175]}>
                <mesh material={mats.iron}><boxGeometry args={[0.24, 0.30, 0.12]} /></mesh>
                <mesh position={[0, 0.06, -0.065]} material={mats.trim}><boxGeometry args={[0.16, 0.05, 0.02]} /></mesh>
                <mesh position={[0.08, 0.18, -0.02]} material={mats.trim}><cylinderGeometry args={[0.012, 0.012, 0.14, 5]} /></mesh>
              </group>
            )}
            {charStyle.accessoryStyle === 'halfcape' && (
              <group position={[0.16, 0.52, -0.09]} rotation={[0.24, 0, -0.22]}>
                <mesh geometry={charGeos.capeSeg} scale={[0.68, 1.55, 1]} material={mats.cape} />
              </group>
            )}

            {/* RACE 1: EXECUTABLES (.EXE) — Broad Iron Shoulder Vents + 3-Fin CPU Heat-Sink Spine */}
            {race === 'executables' && (
              <group>
                {([0.245, -0.245] as const).map((sx) => (
                  <group key={`exe-sh-${sx}`} position={[sx, 0.50, 0]} rotation={[0, 0, sx > 0 ? -0.22 : 0.22]}>
                    <mesh material={mats.iron}><boxGeometry args={[0.14, 0.11, 0.18]} /></mesh>
                    <mesh position={[sx > 0 ? 0.05 : -0.05, 0.02, 0]} material={mats.raceGlow}><boxGeometry args={[0.05, 0.07, 0.14]} /></mesh>
                  </group>
                ))}
                <group position={[0, 0.34, -0.145]}>
                  <mesh material={mats.iron}><boxGeometry args={[0.16, 0.30, 0.08]} /></mesh>
                  {([-0.05, 0, 0.05] as const).map((fx) => (
                    <mesh key={fx} position={[fx, 0, -0.045]} material={fx === 0 ? mats.raceGlow : mats.bronze}>
                      <boxGeometry args={[0.022, 0.28, 0.05]} />
                    </mesh>
                  ))}
                </group>
              </group>
            )}

            {/* RACE 2: ARCHIVES (.ZIP) — Heavy Brass Zipper Clasp + Octagonal .ZIP Compression Drum Pack */}
            {race === 'archives' && (
              <group>
                {[0.14, 0.22, 0.30, 0.38].map((zy) => (
                  <mesh key={zy} position={[0, zy, 0.132]} material={mats.bronze}>
                    <boxGeometry args={[0.075, 0.028, 0.032]} />
                  </mesh>
                ))}
                <group position={[0, 0.29, -0.185]}>
                  <mesh material={mats.iron}><cylinderGeometry args={[0.14, 0.14, 0.34, 8]} /></mesh>
                  <mesh position={[0, 0.04, 0]} material={mats.raceGlow}><cylinderGeometry args={[0.15, 0.15, 0.05, 8]} /></mesh>
                  <mesh position={[0, 0.18, 0]} material={mats.raceSub}><cylinderGeometry args={[0.12, 0.12, 0.04, 8]} /></mesh>
                </group>
              </group>
            )}

            {/* RACE 3: MEDIA-BORN (.PNG) — Twin Flowing Prism Shoulder Ribbons */}
            {race === 'media' && (
              <group>
                <mesh ref={mediaRibbonL} position={[0.18, 0.50, -0.09]} rotation={[0.28, 0, 0.14]} material={mats.raceGlow}>
                  <boxGeometry args={[0.055, 0.56, 0.018]} />
                </mesh>
                <mesh ref={mediaRibbonR} position={[-0.18, 0.48, -0.09]} rotation={[0.28, 0, -0.14]} material={mats.raceSub}>
                  <boxGeometry args={[0.055, 0.50, 0.018]} />
                </mesh>
              </group>
            )}

            {/* RACE 4: SCRATCH-KIN (.TMP) — Glowing Emerald Runner Throat Scarf */}
            {race === 'scratch' && (
              <group position={[0, 0.50, 0.02]}>
                <mesh scale={[1.08, 1, 0.85]} material={mats.leather}><cylinderGeometry args={[0.145, 0.155, 0.085, 8]} /></mesh>
                <mesh position={[0, -0.02, 0.12]} material={mats.raceGlow}><boxGeometry args={[0.08, 0.05, 0.02]} /></mesh>
              </group>
            )}

            {/* DRAGONBORN: Spinal Dorsal Scale Ridge along back */}
            {activeSpecies === 'dragon' && (
              <group position={[0, 0, -0.155]}>
                {[0.46, 0.34, 0.22, 0.11].map((dy, i) => (
                  <mesh key={`dplate-${i}`} position={[0, dy, -0.015]} rotation={[-0.4, 0, 0]} material={mats.horn}>
                    <boxGeometry args={[0.034, 0.082, 0.068]} />
                  </mesh>
                ))}
              </group>
            )}

            {/* GIANT: Broad Towering Muscle & Iron Shoulder Slabs */}
            {activeSpecies === 'giant' && (
              <group>
                {([0.245, -0.245] as const).map((sx) => (
                  <mesh key={`giant-sh-${sx}`} position={[sx, 0.49, 0]} rotation={[0, 0, sx > 0 ? -0.28 : 0.28]} material={mats.skin}>
                    <icosahedronGeometry args={[0.115, 0]} />
                  </mesh>
                ))}
              </group>
            )}

            {race === 'executables' && !civilian && (
              <mesh geometry={charGeos.shoulderMantle} material={mats.gearPaint} />
            )}
            {!civilian && (
              <>
                <mesh position={[0, 0.34, 0.115]} rotation={[0.08, Math.PI / 4, 0]} material={mats.gearPaint}>
                  <cylinderGeometry args={[0.11, 0.07, 0.32, 4]} />
                </mesh>
                <mesh position={[0, 0.52, 0.01]} scale={[1.05, 1, 0.72]} material={mats.bronze}>
                  <cylinderGeometry args={[0.14, 0.18, 0.06, 6]} />
                </mesh>
                <mesh position={[0, 0.32, 0.01]} rotation={[0, 0, 0.56]} material={mats.bronze}>
                  <boxGeometry args={[0.045, 0.48, 0.21]} />
                </mesh>
              </>
            )}

            {/* Head: 1998 Painted PS1 Face + Hair + 7 Unmistakable Fantasy Species Features */}
            <group ref={head} position={[0, 0.54, 0]} scale={[speciesScale.headScale, speciesScale.headScale, speciesScale.headScale]}>
              <mesh geometry={charGeos.head} material={mats.head} />
              {!civilian && <mesh geometry={charGeos.outlines.head} material={mats.inkOutline} />}
              {/* Cyber-optic visor glow on armed fighters, PLUS infernal ember eyes on Demon Tieflings */}
              {(!civilian || activeSpecies === 'demon') && (
                <>
                  <mesh position={[0.028, 0.165, 0.086]} material={activeSpecies === 'demon' ? mats.raceGlow : mats.eye}><boxGeometry args={[0.022, 0.009, 0.01]} /></mesh>
                  <mesh position={[-0.028, 0.165, 0.086]} material={activeSpecies === 'demon' ? mats.raceGlow : mats.eye}><boxGeometry args={[0.022, 0.009, 0.01]} /></mesh>
                </>
              )}

              {/* CATFOLK (.TMP): Upright Pointed Feline Ears + Sculpted Cat Muzzle */}
              {activeSpecies === 'cat' && (
                <>
                  {([1, -1] as const).map((s) => (
                    <group key={`cat-ear-${s}`} position={[s * 0.072, 0.292, 0.015]} rotation={[0.08, 0, s * -0.34]}>
                      <mesh material={mats.skin}><coneGeometry args={[0.040, 0.125, 4]} /></mesh>
                      <mesh position={[0, -0.012, 0.017]} material={mats.raceGlow}><coneGeometry args={[0.020, 0.078, 4]} /></mesh>
                    </group>
                  ))}
                  <mesh position={[0, 0.122, 0.105]} material={mats.skin}><boxGeometry args={[0.056, 0.036, 0.048]} /></mesh>
                  <mesh position={[0, 0.132, 0.130]} material={mats.raceGlow}><boxGeometry args={[0.022, 0.014, 0.014]} /></mesh>
                </>
              )}

              {/* DRAGONBORN (.ISO): Heavy Reptilian Snout + Swept Back Ridge Horns */}
              {activeSpecies === 'dragon' && (
                <>
                  <mesh position={[0, 0.132, 0.135]} material={mats.skin}><boxGeometry args={[0.084, 0.068, 0.125]} /></mesh>
                  <mesh position={[0, 0.095, 0.125]} material={mats.horn}><boxGeometry args={[0.070, 0.024, 0.105]} /></mesh>
                  <mesh position={[0.022, 0.162, 0.188]} material={mats.horn}><boxGeometry args={[0.014, 0.014, 0.014]} /></mesh>
                  <mesh position={[-0.022, 0.162, 0.188]} material={mats.horn}><boxGeometry args={[0.014, 0.014, 0.014]} /></mesh>
                  {([1, -1] as const).map((s) => (
                    <group key={`drake-horn-${s}`} position={[s * 0.068, 0.268, -0.03]} rotation={[-0.78, s * 0.22, s * -0.25]}>
                      <mesh material={mats.horn}><coneGeometry args={[0.028, 0.18, 5]} /></mesh>
                    </group>
                  ))}
                </>
              )}

              {/* DEMON / TIEFLING (.DLL): Pointed Ears + 4 Distinct Selectable Horn Silhouettes */}
              {activeSpecies === 'demon' && (
                <>
                  {([1, -1] as const).map((s) => (
                    <group key={`tiefling-ear-${s}`} position={[s * 0.100, 0.158, -0.012]} rotation={[0.25, s * 0.35, s * -0.5]}>
                      <mesh material={mats.skin}><coneGeometry args={[0.022, 0.12, 4]} /></mesh>
                    </group>
                  ))}
                  {activeHorns === 'curved' && ([1, -1] as const).map((s) => (
                    <group key={`ram-${s}`} position={[s * 0.066, 0.268, 0.032]} rotation={[0.18, s * 0.18, s * -0.45]}>
                      <mesh position={[0, 0.055, 0]} material={mats.horn}><cylinderGeometry args={[0.022, 0.032, 0.12, 6]} /></mesh>
                      <group position={[0, 0.11, -0.01]} rotation={[-0.85, 0, s * 0.3]}>
                        <mesh position={[0, 0.06, 0]} material={mats.horn}><coneGeometry args={[0.022, 0.14, 6]} /></mesh>
                      </group>
                    </group>
                  ))}
                  {activeHorns === 'crown' && ([1, -1] as const).map((s) => (
                    <group key={`crown-${s}`} position={[s * 0.054, 0.275, 0.025]} rotation={[-0.12, 0, s * -0.18]}>
                      <mesh position={[0, 0.10, 0]} material={mats.horn}><coneGeometry args={[0.024, 0.22, 5]} /></mesh>
                      <mesh position={[s * 0.024, 0.06, -0.015]} rotation={[0, 0, s * -0.45]} material={mats.raceGlow}>
                        <coneGeometry args={[0.012, 0.09, 4]} />
                      </mesh>
                    </group>
                  ))}
                  {activeHorns === 'oni' && ([1, -1] as const).map((s) => (
                    <group key={`oni-${s}`} position={[s * 0.052, 0.258, 0.068]} rotation={[0.72, s * -0.12, s * -0.2]}>
                      <mesh position={[0, 0.07, 0]} material={mats.horn}><coneGeometry args={[0.030, 0.16, 5]} /></mesh>
                    </group>
                  ))}
                  {activeHorns === 'broken' && (
                    <>
                      <group position={[0.064, 0.268, 0.032]} rotation={[0.18, 0.18, -0.45]}>
                        <mesh position={[0, 0.06, 0]} material={mats.horn}><cylinderGeometry args={[0.022, 0.032, 0.13, 6]} /></mesh>
                        <group position={[0, 0.12, -0.01]} rotation={[-0.85, 0, 0.3]}>
                          <mesh position={[0, 0.06, 0]} material={mats.horn}><coneGeometry args={[0.022, 0.14, 6]} /></mesh>
                        </group>
                      </group>
                      <group position={[-0.064, 0.268, 0.032]} rotation={[0.18, -0.18, 0.45]}>
                        <mesh position={[0, 0.038, 0]} material={mats.horn}><cylinderGeometry args={[0.026, 0.032, 0.082, 5]} /></mesh>
                        <mesh position={[0, 0.082, 0]} material={mats.tusk}><boxGeometry args={[0.044, 0.012, 0.044]} /></mesh>
                      </group>
                    </>
                  )}
                </>
              )}

              {/* ELF <-> ORC SPECTRUM (.PNG): Continuous Wood Elf (0.0) -> War-Orc (1.0) Ears, Brow & Tusks */}
              {activeSpecies === 'elf' && (
                <>
                  {([1, -1] as const).map((s) => (
                    <group
                      key={`elf-ear-${s}`}
                      position={[s * 0.104, 0.162, -0.015]}
                      rotation={[0.30 - orcRatio * 0.12, s * 0.42, s * -(0.52 + orcRatio * 0.18)]}
                      scale={[1 + orcRatio * 0.25, 1.08 - orcRatio * 0.34, 1 + orcRatio * 0.2]}
                    >
                      <mesh material={mats.skin}><coneGeometry args={[0.025, 0.16, 4]} /></mesh>
                    </group>
                  ))}
                  {orcRatio > 0.28 && (
                    <mesh
                      position={[0, 0.194, 0.088]}
                      scale={[0.6 + orcRatio * 0.45, 0.5 + orcRatio * 0.65, 1]}
                      material={mats.skin}
                    >
                      <boxGeometry args={[0.125, 0.026, 0.042]} />
                    </mesh>
                  )}
                  {orcRatio > 0.32 && ([1, -1] as const).map((s) => (
                    <mesh
                      key={`orc-tusk-${s}`}
                      position={[s * 0.030, 0.095 + orcRatio * 0.012, 0.106]}
                      rotation={[0.28, 0, s * -0.18]}
                      scale={[0.5 + orcRatio * 0.65, 0.4 + orcRatio * 0.85, 0.5 + orcRatio * 0.65]}
                      material={mats.tusk}
                    >
                      <coneGeometry args={[0.012, 0.052, 4]} />
                    </mesh>
                  ))}
                </>
              )}

              {/* GIANT (.BIN): Heavy Craggy Brow Ridge */}
              {activeSpecies === 'giant' && (
                <mesh position={[0, 0.195, 0.088]} material={mats.skin}>
                  <boxGeometry args={[0.135, 0.032, 0.048]} />
                </mesh>
              )}

              {/* Legacy quarter accents (only shown when generic/unassigned or subtle non-clashing human trim) */}
              {!species && race === 'executables' && (
                <>
                  <mesh position={[0.068, 0.085, 0.065]} rotation={[0, 0.4, 0]} material={mats.iron}><boxGeometry args={[0.036, 0.042, 0.055]} /></mesh>
                  <mesh position={[-0.068, 0.085, 0.065]} rotation={[0, -0.4, 0]} material={mats.iron}><boxGeometry args={[0.036, 0.042, 0.055]} /></mesh>
                </>
              )}
              {!species && race === 'media' && (
                <>
                  <group position={[0.102, 0.155, -0.02]} rotation={[0.35, 0.42, -0.55]}>
                    <mesh material={mats.raceGlow}><coneGeometry args={[0.026, 0.16, 4]} /></mesh>
                  </group>
                  <group position={[-0.102, 0.155, -0.02]} rotation={[0.35, -0.42, 0.55]}>
                    <mesh material={mats.raceSub}><coneGeometry args={[0.026, 0.16, 4]} /></mesh>
                  </group>
                </>
              )}
              {!species && race === 'scratch' && (
                <>
                  <group position={[0.072, 0.285, 0.015]} rotation={[0.08, 0, -0.32]}>
                    <mesh material={mats.hair}><coneGeometry args={[0.038, 0.12, 4]} /></mesh>
                    <mesh position={[0, -0.01, 0.016]} material={mats.raceGlow}><coneGeometry args={[0.020, 0.08, 4]} /></mesh>
                  </group>
                  <group position={[-0.072, 0.285, 0.015]} rotation={[0.08, 0, 0.32]}>
                    <mesh material={mats.hair}><coneGeometry args={[0.038, 0.12, 4]} /></mesh>
                    <mesh position={[0, -0.01, 0.016]} material={mats.raceGlow}><coneGeometry args={[0.020, 0.08, 4]} /></mesh>
                  </group>
                  <mesh position={[0, 0.085, 0.072]} scale={[1.04, 1, 0.85]} material={mats.leather}>
                    <cylinderGeometry args={[0.084, 0.072, 0.065, 8]} />
                  </mesh>
                </>
              )}

              {v.helm === 'none' && charStyle.hairKind === 'hood' && (
                <mesh geometry={charGeos.hood} material={mats.outfit} />
              )}
              {v.helm === 'none' && charStyle.hairKind === 'ponytail' && (
                <mesh geometry={charGeos.hairPonytail} material={mats.hair} />
              )}
              {v.helm === 'none' && charStyle.hairKind === 'spikes' && (
                <mesh geometry={charGeos.hairSpikes} material={mats.hair} />
              )}
              {v.helm === 'none' && charStyle.hairKind === 'crop' && (
                <mesh geometry={charGeos.hairCrop} material={mats.hair} />
              )}
              {v.helm === 'none' && charStyle.hairKind === 'bob' && (
                <mesh geometry={charGeos.hairBob} material={mats.hair} />
              )}
              {v.helm === 'none' && charStyle.hairKind === 'long' && (
                <mesh geometry={charGeos.hairLong} material={mats.hair} />
              )}
              {v.helm === 'none' && charStyle.hairKind === 'mohawk' && (
                <mesh geometry={charGeos.hairMohawk} material={mats.hair} />
              )}
              {v.helm === 'none' && charStyle.hairKind === 'dreads' && (
                <mesh geometry={charGeos.hairDreads} material={mats.hair} />
              )}

              <group ref={helmGroup}>
                {v.helm === 'leather' && (
                  <group position={[0, 0.22, 0]}>
                    <mesh material={mats.leather}><cylinderGeometry args={[0.125, 0.135, 0.17, 6]} /></mesh>
                    <mesh position={[0, -0.05, 0.11]} material={mats.bronze}><boxGeometry args={[0.14, 0.04, 0.05]} /></mesh>
                  </group>
                )}
                {v.helm === 'galea' && (
                  <group position={[0, 0.21, 0]}>
                    <mesh material={mats.iron}><cylinderGeometry args={[0.13, 0.145, 0.24, 6]} /></mesh>
                    <mesh position={[0, -0.02, 0.12]} material={mats.bronze}><boxGeometry args={[0.14, 0.14, 0.06]} /></mesh>
                    <mesh position={[0, 0.19, -0.02]} material={mats.gearPaint}><boxGeometry args={[0.06, 0.17, 0.34]} /></mesh>
                  </group>
                )}
                {v.helm === 'horned' && (
                  <group position={[0, 0.20, 0]}>
                    <mesh position={[0, 0.02, 0.02]} material={mats.iron}><boxGeometry args={[0.20, 0.11, 0.18]} /></mesh>
                    <mesh position={[0.11, 0.16, 0.02]} rotation={[0, 0, -0.45]} material={mats.gearPaint}><coneGeometry args={[0.045, 0.26, 4]} /></mesh>
                    <mesh position={[-0.11, 0.16, 0.02]} rotation={[0, 0, 0.45]} material={mats.gearPaint}><coneGeometry args={[0.045, 0.26, 4]} /></mesh>
                  </group>
                )}
                {v.helm === 'cage' && (
                  <group position={[0, 0.22, 0]}>
                    <mesh material={mats.iron}><cylinderGeometry args={[0.15, 0.165, 0.28, 6]} /></mesh>
                    <mesh position={[0, 0.01, 0.13]} material={mats.trim}><boxGeometry args={[0.18, 0.04, 0.04]} /></mesh>
                    <mesh position={[0, 0.15, 0]} material={mats.gearPaint}><coneGeometry args={[0.12, 0.14, 6]} /></mesh>
                  </group>
                )}
                {v.helm === 'corinthian' && (
                  <group position={[0, 0.22, 0]}>
                    <mesh material={mats.bronze}><cylinderGeometry args={[0.135, 0.15, 0.25, 6]} /></mesh>
                    <mesh position={[0.09, -0.06, 0.07]} material={mats.bronze}><boxGeometry args={[0.05, 0.12, 0.09]} /></mesh>
                    <mesh position={[-0.09, -0.06, 0.07]} material={mats.bronze}><boxGeometry args={[0.05, 0.12, 0.09]} /></mesh>
                    <mesh position={[0, 0.20, -0.02]} material={mats.gearPaint}><boxGeometry args={[0.055, 0.21, 0.36]} /></mesh>
                  </group>
                )}
              </group>
            </group>

            {/* Layer 3: Breakable Solid Faceted Pauldrons / Cuirass */}
            <group ref={pauldronGroup}>
              {v.body === 'manica' && (
                <group position={[0.23, 0.56, 0]}>
                  <mesh rotation={[0, 0, -0.35]} material={mats.bronze}><cylinderGeometry args={[0.11, 0.13, 0.18, 5]} /></mesh>
                </group>
              )}
              {v.body === 'spiked' && (
                <group>
                  {([0.29, -0.29] as const).map((x) => (
                    <group key={x} position={[x, 0.58, 0]}>
                      <mesh material={mats.iron}><icosahedronGeometry args={[0.17, 0]} /></mesh>
                      <mesh position={[x > 0 ? 0.06 : -0.06, 0.20, 0]} rotation={[0, 0, x > 0 ? -0.32 : 0.32]} material={mats.gearPaint}>
                        <coneGeometry args={[0.055, 0.24, 4]} />
                      </mesh>
                    </group>
                  ))}
                </group>
              )}
              {v.body === 'galerus' && (
                <group position={[0.26, 0.64, 0]} rotation={[0, 0, -0.22]}>
                  <mesh material={mats.bronze}><boxGeometry args={[0.06, 0.42, 0.28]} /></mesh>
                  <mesh position={[0.02, 0.04, 0]} material={mats.gearPaint}><boxGeometry args={[0.04, 0.34, 0.20]} /></mesh>
                </group>
              )}
              {v.body === 'cuirass' && (
                <group>
                  <mesh position={[0, 0.35, 0.02]} scale={[1.08, 1, 0.72]} material={mats.bronze}>
                    <cylinderGeometry args={[0.24, 0.17, 0.44, 6]} />
                  </mesh>
                  <mesh position={[0.24, 0.58, 0]} material={mats.bronze}><boxGeometry args={[0.18, 0.12, 0.22]} /></mesh>
                  <mesh position={[-0.24, 0.58, 0]} material={mats.bronze}><boxGeometry args={[0.18, 0.12, 0.22]} /></mesh>
                </group>
              )}
            </group>

            {/* Layer 4: Tapered PS1 Cloth Capes */}
            {v.cape === 'scarf' && (
              <group ref={cape0} position={[0, 0.56, -0.10]}>
                <mesh geometry={charGeos.capeSeg} scale={[0.72, 0.95, 1]} material={mats.cape} />
              </group>
            )}
            {(v.cape === 'cloak' || v.cape === 'mantle') && (
              <group ref={cape0} position={[0, 0.56, -0.10]}>
                <mesh geometry={charGeos.capeSeg} scale={[v.cape === 'mantle' ? 1.15 : 0.95, 1, 1]} material={v.cape === 'mantle' ? mats.bronze : mats.cape} />
                <group ref={cape1} position={[0, -0.36, -0.02]}>
                  <mesh geometry={charGeos.capeSeg} scale={[v.cape === 'mantle' ? 1.3 : 1.08, 1, 1]} material={mats.cape} />
                  <group ref={cape2} position={[0, -0.36, -0.02]}>
                    <mesh geometry={charGeos.capeSeg} scale={[v.cape === 'mantle' ? 1.45 : 1.2, 0.95, 1]} material={v.cape === 'mantle' ? mats.trim : mats.cape} />
                  </group>
                </group>
              </group>
            )}

            {/* Left arm (+X): Configurable sleeve (Full / Short / Bare) + forearm + hand */}
            <group ref={shL} position={[0.215, 0.49, 0]} rotation={[0, 0, 0.16]}>
              <mesh geometry={charGeos.upperArm} material={upperArmMat} />
              {!civilian && <mesh geometry={charGeos.outlines.upperArm} material={mats.inkOutline} />}
              <group ref={elL} position={[0, -0.31, 0]}>
                <mesh geometry={charGeos.forearmSleeve} material={forearmMatL} />
                {!civilian && <mesh geometry={charGeos.outlines.forearmSleeve} material={mats.inkOutline} />}
                <mesh geometry={armed ? charGeos.fist : charGeos.hand} material={mats.skin} />
                {race === 'media' && (
                  <mesh position={[0, -0.22, 0]} material={mats.raceGlow}><cylinderGeometry args={[0.056, 0.052, 0.05, 8]} /></mesh>
                )}
                {activeSpecies === 'giant' && (
                  <mesh position={[0, -0.17, 0]} material={mats.bronze}><cylinderGeometry args={[0.068, 0.056, 0.14, 6]} /></mesh>
                )}
                {!civilian && (
                  <mesh position={[0, -0.17, 0.015]} material={mats.gearPaint}>
                    <cylinderGeometry args={[0.062, 0.052, 0.13, 6]} />
                  </mesh>
                )}
                {armed && v.offhand === 'scutum' && (
                  <group position={[0.06, -0.22, 0.14]}>
                    <group ref={shieldTrim}>
                      <OffhandMesh ref={offhandMesh} offhandId={v.offhandId} visual={v.offhand} accentColor={accent} ps1Snap />
                    </group>
                  </group>
                )}
                {armed && v.offhand === 'buckler' && (
                  <group position={[0.08, -0.26, 0.12]} rotation={[0, 0, Math.PI / 2]}>
                    <group ref={shieldTrim}>
                      <OffhandMesh ref={offhandMesh} offhandId={v.offhandId} visual={v.offhand} accentColor={accent} ps1Snap />
                    </group>
                  </group>
                )}
                {armed && v.weapon === 'twinSica' && (
                  <group ref={weaponGroupL} position={[0, -0.30, 0.012]} rotation={[-0.42, 0, 0]}>
                    <WeaponMesh
                      ref={weaponMeshL}
                      weaponId={v.weaponId}
                      family={v.weapon}
                      accentColor={trailColor ?? color}
                      upgradeGlow={upgradeGlow}
                      weaponTier={weaponTier}
                      ps1Snap
                    />
                  </group>
                )}
                {armed && v.offhand === 'net' && v.weapon !== 'twinSica' && (
                  <group position={[0.04, -0.32, 0.08]}>
                    <OffhandMesh ref={offhandMesh} offhandId={v.offhandId} visual={v.offhand} accentColor={accent} ps1Snap />
                  </group>
                )}
              </group>
            </group>

            {/* Right arm (-X): Configurable sleeve (Full / Short / Bare) + forearm + hand */}
            <group ref={shR} position={[-0.215, 0.49, 0]} rotation={[0, 0, -0.16]}>
              <mesh geometry={charGeos.upperArm} material={upperArmMatR} />
              {!civilian && <mesh geometry={charGeos.outlines.upperArm} material={mats.inkOutline} />}
              <group ref={elR} position={[0, -0.31, 0]}>
                <mesh geometry={charGeos.forearmSleeve} material={forearmMatR} />
                {!civilian && <mesh geometry={charGeos.outlines.forearmSleeve} material={mats.inkOutline} />}
                <mesh geometry={armed ? charGeos.fist : charGeos.hand} material={mats.skin} />
                {race === 'media' && (
                  <mesh position={[0, -0.22, 0]} material={mats.raceSub}><cylinderGeometry args={[0.056, 0.052, 0.05, 8]} /></mesh>
                )}
                {activeSpecies === 'giant' && (
                  <mesh position={[0, -0.17, 0]} material={mats.bronze}><cylinderGeometry args={[0.068, 0.056, 0.14, 6]} /></mesh>
                )}
                {!civilian && (
                  <mesh position={[0, -0.17, 0.015]} material={mats.gearPaint}>
                    <cylinderGeometry args={[0.062, 0.052, 0.13, 6]} />
                  </mesh>
                )}
                <group ref={weaponGroupR}>
                  {armed && (
                    <group position={[0, -0.30, 0.012]} rotation={[-0.42, 0, 0]}>
                      <WeaponMesh
                        ref={weaponMeshR}
                        weaponId={v.weaponId}
                        family={v.weapon}
                        accentColor={trailColor ?? color}
                        upgradeGlow={upgradeGlow}
                        weaponTier={weaponTier}
                        ps1Snap
                      />
                    </group>
                  )}
                </group>
                <mesh
                  ref={glintMesh}
                  position={[0, weaponBundle.tipY, 0]}
                  visible={false}
                  material={mats.glint}
                >
                  <octahedronGeometry args={[0.16, 0]} />
                </mesh>
              </group>
            </group>
          </group>
        </group>

        {!civilian && auraId !== 'none' && (
          <group ref={auraGroup}>
            {auraId === 'ember_spark' && [0, 1, 2].map((i) => {
              const a = (i / 3) * Math.PI * 2;
              return (
                <mesh key={i} position={[Math.cos(a) * 0.56, 1.38 + (i % 2) * 0.16, Math.sin(a) * 0.56]} material={mats.aura}>
                  <octahedronGeometry args={[0.075, 0]} />
                </mesh>
              );
            })}
            {auraId === 'vault_halo' && (
              <mesh position={[0, 1.48, -0.18]} material={mats.aura}>
                <torusGeometry args={[0.42, 0.035, 6, 16]} />
              </mesh>
            )}
            {auraId === 'prism_rings' && (
              <>
                <mesh position={[0, 1.15, 0]} rotation={[0.55, 0, 0.45]} material={mats.aura}>
                  <torusGeometry args={[0.62, 0.025, 5, 18]} />
                </mesh>
                <mesh position={[0, 1.15, 0]} rotation={[-0.55, 0, -0.45]} material={mats.auraWire}>
                  <torusGeometry args={[0.66, 0.02, 5, 18]} />
                </mesh>
              </>
            )}
            {auraId === 'glitch_orbit' && [0, 1, 2, 3].map((i) => {
              const a = (i / 4) * Math.PI * 2;
              return (
                <mesh key={i} position={[Math.cos(a) * 0.58, 1.05 + ((i % 2) * 0.25), Math.sin(a) * 0.58]} material={mats.auraWire}>
                  <boxGeometry args={[0.1, 0.1, 0.1]} />
                </mesh>
              );
            })}
            {auraId === 'sovereign_crown' && (
              <group position={[0, 1.1, 0]}>
                <mesh rotation={[Math.PI / 2, 0, 0]} material={mats.aura}>
                  <torusGeometry args={[0.26, 0.032, 6, 8]} />
                </mesh>
                {[0, 1, 2, 3].map((i) => {
                  const a = (i / 4) * Math.PI * 2;
                  return (
                    <mesh key={i} position={[Math.cos(a) * 0.24, 0.08, Math.sin(a) * 0.24]} material={mats.aura}>
                      <coneGeometry args={[0.045, 0.12, 4]} />
                    </mesh>
                  );
                })}
              </group>
            )}
          </group>
        )}

        {!civilian && (
          <mesh position={[0, 0.025, 0]} rotation={[-Math.PI / 2, 0, 0]} material={mats.ring}>
            <ringGeometry args={[0.48, 0.56, 12]} />
          </mesh>
        )}
      </group>
    );
  },
);
