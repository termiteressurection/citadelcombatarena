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
import { getPs1CharGeos, getSpeciesEyeSpec, type SpeciesHeadKey } from './art/ps1Character';
import { getPs1Texture, makePs1Material, type Ps1TexKind } from './art/ps1Textures';
import { makeInkOutlineMaterial, makeRelicMaterial } from './art/relicMaterials';
import { ArmorMeshHandle, BodyArmorMesh, HelmMesh } from './art/ArmorMesh';
import { getLimbArmorGeos } from './art/armorModels';
import { getWeaponModel } from './art/weaponModels';
import { OffhandMesh, WeaponMesh, type WeaponMeshHandle } from './art/WeaponMesh';
import {
  createDefaultRigPose,
  createGladiatorAnimRuntime,
  evaluateGladiatorPose,
  resolveStyleFromGear,
  solveLeftArmTwoHandIK,
  stepSpringChain,
  type ArmIKResult,
} from './art/gladiatorAnim';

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
  /** Real horizontal ground speed (m/s) for velocity-coupled gait */
  speedMps?: number;
  /** Fighter-local horizontal acceleration for start-up lean & hard-brake skid */
  accelLocalX?: number;
  accelLocalZ?: number;
  /** Remaining global hitstop seconds for pose-lock + micro impact recoil */
  hitstop?: number;
  /** Remaining active parry deflect choreography seconds */
  parryDeflectT?: number;
  /** Vertical airborne velocity for cape/ribbon air drag */
  airVy?: number;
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
const HAIR_TONES = ['#523b30', '#3a4056', '#7d3e34', '#c29e68', '#c8d0dc'] as const;
const PANT_TONES = ['#6c84a8', '#8c94a8', '#a39274', '#667564', '#7e738c'] as const;
const BOOT_TONES = ['#4c3a32', '#3c4054', '#5c4436', '#484356'] as const;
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
    style,
    gear,
    civilian = false,
    sheathed = false,
    appearance,
  }, ref) {
    const armed = !civilian && !sheathed;
    const v = civilian ? CIVILIAN_VISUALS : (gear ?? gearFromStyle(style ?? 'murmillo').visuals);
    const activeStyle = resolveStyleFromGear(style, v.weapon);
    const weaponBundle = useMemo(() => getWeaponModel(v.weaponId, v.weapon), [v.weaponId, v.weapon]);
    const limbArmors = useMemo(getLimbArmorGeos, []);
    const charGeos = useMemo(getPs1CharGeos, []);
    const group = useRef<THREE.Group>(null!);
    const root = useRef<THREE.Group>(null!);
    const waist = useRef<THREE.Group>(null!);
    const chest = useRef<THREE.Group>(null!);
    const head = useRef<THREE.Group>(null!);
    const hipL = useRef<THREE.Group>(null!), hipR = useRef<THREE.Group>(null!);
    const kneeL = useRef<THREE.Group>(null!), kneeR = useRef<THREE.Group>(null!);
    const footL = useRef<THREE.Group>(null!), footR = useRef<THREE.Group>(null!);
    const clavL = useRef<THREE.Group>(null!), clavR = useRef<THREE.Group>(null!);
    const shL = useRef<THREE.Group>(null!), shR = useRef<THREE.Group>(null!);
    const elL = useRef<THREE.Group>(null!), elR = useRef<THREE.Group>(null!);
    const wristL = useRef<THREE.Group>(null!), wristR = useRef<THREE.Group>(null!);
    const haftTargetRef = useRef<THREE.Group>(null!);
    const ponytailRef = useRef<THREE.Group>(null!);
    const accScarfRef = useRef<THREE.Mesh>(null!);
    const accHalfCapeRef = useRef<THREE.Group>(null!);
    const helmGroup = useRef<THREE.Group>(null!);
    const pauldronGroup = useRef<THREE.Group>(null!);
    const shieldTrim = useRef<THREE.Group>(null!);
    const weaponGroupL = useRef<THREE.Group>(null!);
    const weaponGroupR = useRef<THREE.Group>(null!);
    const weaponMeshL = useRef<WeaponMeshHandle>(null!);
    const weaponMeshR = useRef<WeaponMeshHandle>(null!);
    const helmMesh = useRef<ArmorMeshHandle>(null!);
    const bodyMesh = useRef<ArmorMeshHandle>(null!);
    const offhandMesh = useRef<{ setDynamicState: (opts: { telegraph: number; parryReady: number; hurt: number; wireframe?: boolean }) => void }>(null!);
    const heatRef = useRef(0);
    const snareMesh = useRef<THREE.Mesh>(null!);
    const glintMesh = useRef<THREE.Mesh>(null!);
    const auraGroup = useRef<THREE.Group>(null!);
    const cape0 = useRef<THREE.Group>(null!), cape1 = useRef<THREE.Group>(null!), cape2 = useRef<THREE.Group>(null!);
    const tail0 = useRef<THREE.Group>(null!), tail1 = useRef<THREE.Group>(null!), tail2 = useRef<THREE.Group>(null!);
    const mediaRibbonL = useRef<THREE.Mesh>(null!), mediaRibbonR = useRef<THREE.Mesh>(null!);
    const shadowOuterRef = useRef<THREE.Mesh>(null!);
    const shadowInnerRef = useRef<THREE.Mesh>(null!);
    const footShadowLRef = useRef<THREE.Mesh>(null!);
    const footShadowRRef = useRef<THREE.Mesh>(null!);

    const animRuntime = useRef(createGladiatorAnimRuntime());
    const targetPose = useRef(createDefaultRigPose());
    const ikResult = useRef<ArmIKResult>({ shLX: 0, shLY: 0, shLZ: 0, elLX: 0, valid: false });
    const ikWorldPos = useRef(new THREE.Vector3());
    const ikInvClavL = useRef(new THREE.Matrix4());
    const ikLocalPos = useRef(new THREE.Vector3());

    const speed = useRef(0);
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
      restHeadEmi: new THREE.Color(corruptedShell ? '#24c488' : '#3e2f27'),
      restBodyEmi: new THREE.Color('#282d42'),
      restLegEmi: new THREE.Color('#262c3e'),
    }), [charStyle, color, accent, visorColor, trailColor, corruptedShell]);

    const mats = useMemo(() => {
      const isBaldScalp = charStyle.hairKind === 'shaved' || charStyle.hairKind === 'mohawk';
      const faceKind: Ps1TexKind = isBaldScalp
        ? (charStyle.facePreset === 'scarred' ? 'ps1_face_scar_bald'
          : charStyle.facePreset === 'warpaint' ? 'ps1_face_paint_bald'
          : charStyle.facePreset === 'circuit' ? 'ps1_face_circuit_bald'
          : charStyle.facePreset === 'freckled' ? 'ps1_face_freckles_bald'
          : charStyle.facePreset === 'stern' ? 'ps1_face_stern_bald'
          : 'ps1_face_bald')
        : (charStyle.facePreset === 'scarred' ? 'ps1_face_scar'
          : charStyle.facePreset === 'warpaint' ? 'ps1_face_paint'
          : charStyle.facePreset === 'circuit' ? 'ps1_face_circuit'
          : charStyle.facePreset === 'freckled' ? 'ps1_face_freckles'
          : charStyle.facePreset === 'stern' ? 'ps1_face_stern'
          : 'ps1_face');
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
      const bannerTex = getPs1Texture('armor_cape');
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
          emissive: corruptedShell ? '#24c488' : '#3e2f27',
          emissiveIntensity: corruptedShell ? 0.52 : 0.36,
          ps1Snap: true,
          flatShading: false,
          vertexColors: true,
        }),
        skin: makePs1Material({
          color: colors.faceBase,
          emissive: corruptedShell ? '#24c488' : '#3a2b23',
          emissiveIntensity: corruptedShell ? 0.45 : 0.32,
          ps1Snap: true,
          flatShading: false,
        }),
        hair: makePs1Material({ color: charStyle.hairHex, emissive: '#2a2434', emissiveIntensity: 0.24, ps1Snap: true, flatShading: false }),
        torso: makePs1Material({ color: colors.base, map: outfitTex, emissive: '#282d42', emissiveIntensity: 0.28, ps1Snap: true, flatShading: false, vertexColors: true }),
        armL: makePs1Material({ color: colors.base, map: outfitTex, emissive: '#282d42', emissiveIntensity: 0.26, ps1Snap: true, flatShading: false, vertexColors: true }),
        armR: makePs1Material({ color: colors.base, map: outfitTex, emissive: '#282d42', emissiveIntensity: 0.26, ps1Snap: true, flatShading: false, vertexColors: true }),
        legL: makePs1Material({ color: colors.pantsBase, map: jeansTex, emissive: '#262c3e', emissiveIntensity: 0.28, ps1Snap: true, flatShading: false }),
        legR: makePs1Material({ color: colors.pantsBase, map: jeansTex, emissive: '#262c3e', emissiveIntensity: 0.28, ps1Snap: true, flatShading: false }),
        boot: makePs1Material({ color: charStyle.bootHex, map: woodTex, emissive: '#2c262a', emissiveIntensity: 0.26, ps1Snap: true, flatShading: false }),
        outfit: makePs1Material({ color: colors.base, map: outfitTex, side: THREE.DoubleSide, emissive: '#282d42', emissiveIntensity: 0.28, ps1Snap: true, flatShading: false }),
        leather: makePs1Material({ color: '#544656', map: woodTex, emissive: '#2a2432', emissiveIntensity: 0.24, ps1Snap: true }),
        bronze: makeRelicMaterial({ color: '#ffd06b', map: bronzeTex, matcap: 'gold', matcapStrength: 0.68, emissive: '#7a5218', emissiveIntensity: 0.22 + upgradeGlow * 0.2, ps1Snap: true }),
        iron: makeRelicMaterial({ color: colors.metal, map: bronzeTex, matcap: 'steel', matcapStrength: 0.64, emissive: '#293048', emissiveIntensity: 0.20 + upgradeGlow * 0.15, ps1Snap: true }),
        wood: makePs1Material({ color: '#584e72', map: woodTex, ps1Snap: true }),
        blade: makePs1Material({ color: '#e8fbff', map: bronzeTex, emissive: colors.gear, emissiveIntensity: 0.55 + upgradeGlow * 0.7, ps1Snap: true }),
        gearPaint: makeRelicMaterial({ color: colors.gear, map: bronzeTex, matcap: 'steel', matcapStrength: 0.56, emissive: colors.gear, emissiveIntensity: 0.24 + upgradeGlow * 0.35, ps1Snap: true }),
        trim: makeRelicMaterial({ color: colors.trim, map: bronzeTex, matcap: 'gold', matcapStrength: 0.62, emissive: colors.trim, emissiveIntensity: 0.24 + upgradeGlow * 0.28, side: THREE.DoubleSide, ps1Snap: true }),
        cape: makePs1Material({ color: '#ffffff', map: bannerTex, side: THREE.DoubleSide, emissive: colors.trim, emissiveIntensity: 0.10, ps1Snap: true }),
        inkOutline: makeInkOutlineMaterial({ color: '#36334c', width: 0.0055, ps1Snap: true }),
        eye: makeCurvedBasicMaterial({ color: colors.eye }),
        aura: makeCurvedBasicMaterial({ color: auraCol, transparent: true, opacity: 0.62, side: THREE.DoubleSide }),
        auraWire: makeCurvedBasicMaterial({ color: '#5cb4c2', transparent: true, opacity: 0.45, side: THREE.DoubleSide }),
        net: makeCurvedBasicMaterial({ color: '#3ff0ff', wireframe: true, transparent: true, opacity: 0.72 }),
        glint: makeCurvedBasicMaterial({ color: '#fff5c0' }),
        shadow: makeCurvedBasicMaterial({ color: '#32374e', transparent: true, opacity: 0.30, depthWrite: false }),
        shadowOuter: makeCurvedBasicMaterial({ color: '#32374e', transparent: true, opacity: 0.13, depthWrite: false }),
        footShadowL: makeCurvedBasicMaterial({ color: '#32374e', transparent: true, opacity: 0.26, depthWrite: false }),
        footShadowR: makeCurvedBasicMaterial({ color: '#32374e', transparent: true, opacity: 0.26, depthWrite: false }),
        ring: makeCurvedBasicMaterial({ color: colors.trim, transparent: true, opacity: 0.24 }),
        raceGlow: makeCurvedBasicMaterial({ color: species ? SPECIES_BY_ID[species].accent : race ? RACES[race].primary : colors.trim, side: THREE.DoubleSide }),
        raceSub: makeCurvedBasicMaterial({ color: race ? RACES[race].secondary : colors.gear, side: THREE.DoubleSide }),
        horn: makePs1Material({ color: activeSpecies === 'demon' ? '#523458' : '#454c62', emissive: activeSpecies === 'demon' ? '#5a2e4c' : '#2c3348', emissiveIntensity: 0.28, ps1Snap: true }),
        tusk: makePs1Material({ color: '#f3ebd4', emissive: '#423a2c', emissiveIntensity: 0.22, ps1Snap: true }),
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
      const parryStance = p.state === 'idle' ? (p.parryReady ?? 0) : 0;
      const isHitstop = (p.hitstop ?? 0) > 0.001;

      if (!isHitstop) {
        evaluateGladiatorPose(
          {
            dt,
            elapsedTime: clock.elapsedTime,
            style: activeStyle,
            species: activeSpecies,
            elfOrcMorph: activeMorph,
            weapon: v.weapon,
            state: p.state,
            atk: p.atk,
            motion: p.motion ?? (p.atk ? moveOf(activeStyle, p.atk).motion : undefined),
            progress: p.progress,
            block: p.block,
            telegraph: p.telegraph,
            hurt: p.hurt,
            stance: st,
            localVx: lvx,
            localVz: lvz,
            speedMps: p.speedMps ?? moveMag * 5.2,
            accelLocalX: p.accelLocalX ?? 0,
            accelLocalZ: p.accelLocalZ ?? 0,
            dodgeLocalX: p.dodgeLocalX,
            dodgeLocalZ: p.dodgeLocalZ,
            sprint: spr,
            turnRate: turn,
            landSquash: squash,
            parryReady: parryStance,
            parryDeflectT: p.parryDeflectT ?? 0,
            riposte: p.riposte ?? 0,
            dazed: p.dazed ?? 0,
            guardHeight: p.guardHeight ?? 'mid',
            weaponDisarmed: Boolean(p.weaponDisarmed),
            airY: p.airY ?? 0,
            airVy: p.airVy ?? 0,
            diveKicking: Boolean(p.diveKicking),
            wallSplat: p.wallSplat ?? 0,
            hitReaction: p.hitReaction,
            hitReactionT: p.hitReactionT ?? 0,
            finisherChoreo: p.finisherChoreo,
            finisherT: p.finisherT ?? 0,
            taunting: p.taunting ?? 0,
            ridingCycle: Boolean(p.ridingCycle),
            cycleLean: p.cycleLean ?? 0,
            cycleSpeed01: p.cycleSpeed01 ?? 0,
            cycleTurbo: Boolean(p.cycleTurbo),
            cycleDrift: Boolean(p.cycleDrift),
            legLBroken: (limbs?.legL.ratio ?? 1) <= 0,
            legRBroken: (limbs?.legR.ratio ?? 1) <= 0,
            armRCrippled: (limbs?.armR.ratio ?? 1) <= 0 && !(limbs?.armR.severed),
            hasTwinWeapon: v.weapon === 'twinSica',
          },
          animRuntime.current,
          targetPose.current,
        );
      }

      const tp = targetPose.current;
      const rt = animRuntime.current;

      // Grounded body & per-boot contact shadows (adapt cleanly to step contact and airborne height)
      const airH = Math.max(0, p.airY ?? 0);
      const airShrink = 1 / (1 + airH * 0.48);
      const showShadows = !p.ridingCycle;
      if (shadowOuterRef.current) {
        shadowOuterRef.current.visible = showShadows;
        shadowOuterRef.current.scale.set(airShrink * 1.04, airShrink * 1.04, 1);
      }
      if (shadowInnerRef.current) {
        shadowInnerRef.current.visible = showShadows;
        shadowInnerRef.current.scale.set(airShrink, airShrink * (1 + moveMag * 0.08), 1);
      }
      mats.shadow.opacity = 0.30 * airShrink;
      mats.shadowOuter.opacity = 0.13 * airShrink;

      if (footShadowLRef.current) {
        const gL = showShadows && !(limbs?.legL.severed) ? rt.footLGround01 : 0;
        footShadowLRef.current.visible = gL > 0.04;
        footShadowLRef.current.position.set(rt.footLShadowX, 0.018, rt.footLShadowZ + 0.02);
        footShadowLRef.current.scale.set(0.82 + 0.22 * gL, 1.28 + 0.18 * gL, 1);
        mats.footShadowL.opacity = 0.26 * gL;
      }
      if (footShadowRRef.current) {
        const gR = showShadows && !(limbs?.legR.severed) ? rt.footRGround01 : 0;
        footShadowRRef.current.visible = gR > 0.04;
        footShadowRRef.current.position.set(rt.footRShadowX, 0.018, rt.footRShadowZ + 0.02);
        footShadowRRef.current.scale.set(0.82 + 0.22 * gR, 1.28 + 0.18 * gR, 1);
        mats.footShadowR.opacity = 0.26 * gR;
      }

      // Clock-Heat Kinetic Burn
      if ((p.weaponHeat ?? 0) > heatRef.current) {
        heatRef.current = Math.min(1, p.weaponHeat ?? 0);
      } else if (p.state === 'strike' && (p.atk === 'heavy' || p.atk === 'light3' || (p.riposte ?? 0) > 0.2)) {
        heatRef.current = Math.max(heatRef.current, 0.76);
      } else {
        heatRef.current = Math.max(0, heatRef.current * Math.exp(-1.15 * dt));
      }

      // Apply micro impact recoil jitter during hurt/hitstop, or smooth/snap rig channels
      const impactJitter = (p.hurt > 0.2 || (isHitstop && (p.hurt > 0.05 || p.state === 'strike')))
        ? Math.sin(clock.elapsedTime * 76) * 0.045 * Math.max(0.45, p.hurt)
        : 0;
      chest.current.position.x = impactJitter;

      if (!isHitstop) {
        const blend = tp.blendRate;
        const snapStrike = blend >= 90;
        const applyChannel = (cur: number, tgt: number) => (snapStrike ? tgt : smooth(cur, tgt, blend, dt));

        if (weaponGroupR.current) {
          weaponGroupR.current.rotation.x = snapStrike
            ? tp.weaponTiltX
            : smooth(weaponGroupR.current.rotation.x, tp.weaponTiltX, 22, dt);
        }

        root.current.position.x = applyChannel(root.current.position.x, tp.rootX);
        root.current.position.y = applyChannel(root.current.position.y, tp.pelvisY + (p.airY ?? 0));
        root.current.position.z = applyChannel(root.current.position.z, tp.rootZ);
        if (tp.directRootPitch) {
          root.current.rotation.x = tp.rootPitch;
        } else {
          // Wrap root.rotation.x back into [-PI, PI] after 360° roll so it never unwinds backward
          if (Math.abs(root.current.rotation.x) > Math.PI) {
            root.current.rotation.x = Math.atan2(Math.sin(root.current.rotation.x), Math.cos(root.current.rotation.x));
          }
          root.current.rotation.x = applyChannel(root.current.rotation.x, tp.rootPitch);
        }
        root.current.rotation.y = applyChannel(root.current.rotation.y, tp.rootYaw);
        root.current.rotation.z = applyChannel(root.current.rotation.z, tp.rootRoll);

        waist.current.rotation.x = applyChannel(waist.current.rotation.x, tp.waistX);
        waist.current.rotation.y = applyChannel(waist.current.rotation.y, tp.waistY);
        waist.current.rotation.z = applyChannel(waist.current.rotation.z, tp.waistZ);

        chest.current.rotation.x = applyChannel(chest.current.rotation.x, tp.chestX);
        chest.current.rotation.y = applyChannel(chest.current.rotation.y, tp.chestY);
        chest.current.rotation.z = applyChannel(chest.current.rotation.z, tp.chestZ);

        const autoHeadY = -(chest.current.rotation.y + waist.current.rotation.y + root.current.rotation.y * 0.45);
        const targetHeadY = THREE.MathUtils.lerp(autoHeadY, tp.headY, tp.headYWeight);
        head.current.rotation.y = applyChannel(head.current.rotation.y, targetHeadY);
        head.current.rotation.x = applyChannel(head.current.rotation.x, tp.headX);
        head.current.rotation.z = applyChannel(head.current.rotation.z, tp.headZ);

        clavL.current.rotation.y = applyChannel(clavL.current.rotation.y, tp.clavLY);
        clavL.current.rotation.z = applyChannel(clavL.current.rotation.z, tp.clavLZ);
        clavR.current.rotation.y = applyChannel(clavR.current.rotation.y, tp.clavRY);
        clavR.current.rotation.z = applyChannel(clavR.current.rotation.z, tp.clavRZ);

        hipL.current.rotation.x = applyChannel(hipL.current.rotation.x, tp.hipLX);
        hipL.current.rotation.y = applyChannel(hipL.current.rotation.y, tp.hipLY);
        hipL.current.rotation.z = applyChannel(hipL.current.rotation.z, tp.hipLZ);
        hipR.current.rotation.x = applyChannel(hipR.current.rotation.x, tp.hipRX);
        hipR.current.rotation.y = applyChannel(hipR.current.rotation.y, tp.hipRY);
        hipR.current.rotation.z = applyChannel(hipR.current.rotation.z, tp.hipRZ);
        kneeL.current.rotation.x = applyChannel(kneeL.current.rotation.x, tp.kneeLX);
        kneeR.current.rotation.x = applyChannel(kneeR.current.rotation.x, tp.kneeRX);
        footL.current.rotation.x = applyChannel(footL.current.rotation.x, tp.footLX);
        footL.current.rotation.z = applyChannel(footL.current.rotation.z, tp.footLZ);
        footR.current.rotation.x = applyChannel(footR.current.rotation.x, tp.footRX);
        footR.current.rotation.z = applyChannel(footR.current.rotation.z, tp.footRZ);

        shR.current.rotation.x = applyChannel(shR.current.rotation.x, tp.shRX);
        shR.current.rotation.y = applyChannel(shR.current.rotation.y, tp.shRY);
        shR.current.rotation.z = applyChannel(shR.current.rotation.z, tp.shRZ);
        elR.current.rotation.x = applyChannel(elR.current.rotation.x, tp.elRX);
        wristR.current.rotation.x = applyChannel(wristR.current.rotation.x, tp.wristRX);
        wristR.current.rotation.y = applyChannel(wristR.current.rotation.y, tp.wristRY);
        wristR.current.rotation.z = applyChannel(wristR.current.rotation.z, tp.wristRZ);

        let targetShLX = tp.shLX;
        let targetShLY = tp.shLY;
        let targetShLZ = tp.shLZ;
        let targetElLX = tp.elLX;

        // Exact 2-bone analytical IK for two-handed grip on warhammer / spear / trident
        const twoHandW = tp.twoHandWeight;
        if (
          twoHandW > 0.02
          && armed
          && !p.weaponDisarmed
          && !(limbs?.armL.severed)
          && !(limbs?.armR.severed)
          && !p.ridingCycle
          && haftTargetRef.current
          && clavL.current
        ) {
          chest.current.updateMatrixWorld(true);
          haftTargetRef.current.getWorldPosition(ikWorldPos.current);
          ikInvClavL.current.copy(clavL.current.matrixWorld).invert();
          ikLocalPos.current.copy(ikWorldPos.current).applyMatrix4(ikInvClavL.current);
          const solved = solveLeftArmTwoHandIK(ikLocalPos.current, ikResult.current);
          if (solved.valid) {
            targetShLX = THREE.MathUtils.lerp(targetShLX, solved.shLX, twoHandW);
            targetShLY = THREE.MathUtils.lerp(targetShLY, solved.shLY, twoHandW);
            targetShLZ = THREE.MathUtils.lerp(targetShLZ, solved.shLZ, twoHandW);
            targetElLX = THREE.MathUtils.lerp(targetElLX, solved.elLX, twoHandW);
          }
        }

        shL.current.rotation.x = applyChannel(shL.current.rotation.x, targetShLX);
        shL.current.rotation.y = applyChannel(shL.current.rotation.y, targetShLY);
        shL.current.rotation.z = applyChannel(shL.current.rotation.z, targetShLZ);
        elL.current.rotation.x = applyChannel(elL.current.rotation.x, targetElLX);
        wristL.current.rotation.x = applyChannel(wristL.current.rotation.x, tp.wristLX);
        wristL.current.rotation.y = applyChannel(wristL.current.rotation.y, tp.wristLY);
        wristL.current.rotation.z = applyChannel(wristL.current.rotation.z, tp.wristLZ);

        // Velocity- & angular-momentum-driven spring chains for capes, scarves, ribbons, tails & ponytails
        const effVz = p.ridingCycle ? (p.cycleSpeed01 ?? 0) * 1.45 : lvz;
        const effVx = p.ridingCycle ? (p.cycleLean ?? 0) * 0.75 : lvx;
        const effTurn = p.ridingCycle ? (p.cycleLean ?? 0) * 1.1 : turn;
        const effAirVy = p.airVy ?? 0;

        if (cape0.current || accScarfRef.current || accHalfCapeRef.current) {
          stepSpringChain(rt.capeChain, {
            dt,
            localVx: effVx,
            localVz: effVz + (p.state === 'dodge' ? 0.8 : 0) + (p.ridingCycle && p.cycleTurbo ? 0.45 : 0),
            airVy: effAirVy,
            turnRate: effTurn,
            chestYawVel: rt.chestYawVel,
            restPitch: p.ridingCycle ? 0.65 : 0.14,
            stiffness: 52,
            damping: 9.5,
            velGain: 0.68,
            angGain: 0.085,
            flutterAmp: p.ridingCycle ? 0.075 : 0.045,
            flutterFreq: p.ridingCycle ? 18 : 8.5,
            elapsedTime: clock.elapsedTime,
          });
          if (cape0.current) {
            cape0.current.rotation.x = rt.capeChain[0].pitch;
            cape0.current.rotation.z = rt.capeChain[0].roll + rt.capeChain[0].yaw * 0.35;
          }
          if (cape1.current) {
            cape1.current.rotation.x = rt.capeChain[1].pitch * 0.65;
            cape1.current.rotation.z = rt.capeChain[1].roll * 0.55;
          }
          if (cape2.current) {
            cape2.current.rotation.x = rt.capeChain[2].pitch * 0.55;
            cape2.current.rotation.z = rt.capeChain[2].roll * 0.65;
          }
          if (accScarfRef.current) {
            accScarfRef.current.rotation.x = 0.18 + rt.capeChain[0].pitch * 0.85;
            accScarfRef.current.rotation.z = -0.12 + rt.capeChain[0].roll * 0.75;
          }
          if (accHalfCapeRef.current) {
            accHalfCapeRef.current.rotation.x = 0.16 + rt.capeChain[0].pitch * 0.82;
            accHalfCapeRef.current.rotation.z = -0.22 + rt.capeChain[0].roll * 0.72;
          }
        }

        if (tail0.current && tail1.current && tail2.current) {
          const tailSpd = p.ridingCycle ? Math.max(0.35, p.cycleSpeed01 ?? 0) : moveMag;
          stepSpringChain(rt.tailChain, {
            dt,
            localVx: effVx,
            localVz: tailSpd,
            airVy: effAirVy,
            turnRate: effTurn,
            chestYawVel: rt.chestYawVel,
            restPitch: 0.48,
            stiffness: 64,
            damping: 10.5,
            velGain: 0.52,
            angGain: 0.11,
            flutterAmp: 0.14,
            flutterFreq: 4.5 + tailSpd * 8.5,
            elapsedTime: clock.elapsedTime,
          });
          tail0.current.rotation.x = rt.tailChain[0].pitch;
          tail0.current.rotation.y = rt.tailChain[0].yaw + rt.tailChain[0].roll * 0.5;
          tail1.current.rotation.y = rt.tailChain[1].yaw * 1.15;
          tail2.current.rotation.y = rt.tailChain[2].yaw * 1.25;
        }

        if (mediaRibbonL.current && mediaRibbonR.current) {
          stepSpringChain(rt.ribbonLChain, {
            dt,
            localVx: effVx,
            localVz: effVz,
            airVy: effAirVy,
            turnRate: effTurn,
            chestYawVel: rt.chestYawVel,
            restPitch: 0.24,
            restRoll: 0.14,
            stiffness: 62,
            damping: 10.2,
            velGain: 0.65,
            angGain: 0.095,
            flutterAmp: 0.08,
            flutterFreq: 6.5 + moveMag * 6,
            elapsedTime: clock.elapsedTime,
          });
          stepSpringChain(rt.ribbonRChain, {
            dt,
            localVx: effVx,
            localVz: effVz,
            airVy: effAirVy,
            turnRate: effTurn,
            chestYawVel: rt.chestYawVel,
            restPitch: 0.24,
            restRoll: -0.14,
            stiffness: 60,
            damping: 10.0,
            velGain: 0.65,
            angGain: 0.095,
            flutterAmp: 0.08,
            flutterFreq: 6.5 + moveMag * 6,
            elapsedTime: clock.elapsedTime + 0.9,
          });
          mediaRibbonL.current.rotation.x = rt.ribbonLChain[0].pitch;
          mediaRibbonL.current.rotation.z = rt.ribbonLChain[0].roll;
          mediaRibbonR.current.rotation.x = rt.ribbonRChain[0].pitch;
          mediaRibbonR.current.rotation.z = rt.ribbonRChain[0].roll;
        }

        if (ponytailRef.current) {
          stepSpringChain(rt.ponytailChain, {
            dt,
            localVx: effVx,
            localVz: effVz,
            airVy: effAirVy,
            turnRate: effTurn,
            chestYawVel: rt.chestYawVel + (head.current.rotation.y * 0.4),
            restPitch: 0.08,
            stiffness: 74,
            damping: 11.5,
            velGain: 0.58,
            angGain: 0.09,
            flutterAmp: 0.05,
            flutterFreq: 8.5,
            elapsedTime: clock.elapsedTime,
          });
          ponytailRef.current.rotation.x = rt.ponytailChain[0].pitch;
          ponytailRef.current.rotation.z = rt.ponytailChain[0].roll + rt.ponytailChain[0].yaw * 0.45;
        }
      }

      // Per-limb colors & emissive damage hints + cyber-limb prosthetics + Version 0.1 wireframe boss override
      const pulse = 0.5 + 0.5 * Math.sin(clock.elapsedTime * 22);
      const isWire = Boolean(p.wireframeBoss);
      const tint = (
        mat: THREE.MeshLambertMaterial,
        ratio: number,
        cyber?: boolean,
        restColor = colors.base,
        restEmissive = colors.restBodyEmi,
        restIntensity = 0.26,
      ) => {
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
          mat.emissive.copy(restEmissive);
          mat.emissiveIntensity = restIntensity;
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
      tint(mats.head, limbs?.head.ratio ?? 1, p.cyberLimbs?.head, colors.faceBase, colors.restHeadEmi, corruptedShell ? 0.52 : 0.36);
      tint(mats.torso, limbs?.torso.ratio ?? 1, p.cyberLimbs?.torso, colors.base, colors.restBodyEmi, 0.28);
      tint(mats.armL, limbs?.armL.ratio ?? 1, p.cyberLimbs?.armL, colors.base, colors.restBodyEmi, 0.26);
      tint(mats.armR, limbs?.armR.ratio ?? 1, p.cyberLimbs?.armR, colors.base, colors.restBodyEmi, 0.26);
      tint(mats.legL, limbs?.legL.ratio ?? 1, p.cyberLimbs?.legL, colors.pantsBase, colors.restLegEmi, 0.28);
      tint(mats.legR, limbs?.legR.ratio ?? 1, p.cyberLimbs?.legR, colors.pantsBase, colors.restLegEmi, 0.28);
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
      helmMesh.current?.setDynamicState({
        heat: heatRef.current * 0.45,
        telegraph: p.telegraph,
        parryReady: parryStance,
        riposte: rip,
        hurt: p.hurt,
        wireframe: isWire,
      });
      bodyMesh.current?.setDynamicState({
        heat: heatRef.current * 0.45,
        telegraph: p.telegraph,
        parryReady: parryStance,
        riposte: rip,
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

    const offhandGripY = v.weapon === 'warhammer' ? -0.38 : -0.44;
    const isTwoHandWeapon = v.weapon === 'warhammer' || v.weapon === 'spear' || v.weapon === 'trident';

    return (
      <group ref={group} scale={[scale * speciesScale.x, scale * speciesScale.y, scale * speciesScale.z]}>
        {/* Grounded low-poly body & per-boot contact shadows */}
        <mesh ref={shadowOuterRef} position={[0, 0.014, 0]} rotation={[-Math.PI / 2, 0, 0]} material={mats.shadowOuter}>
          <circleGeometry args={[0.56, 12]} />
        </mesh>
        <mesh ref={shadowInnerRef} position={[0, 0.016, 0]} rotation={[-Math.PI / 2, 0, 0]} material={mats.shadow}>
          <circleGeometry args={[0.36, 10]} />
        </mesh>
        <mesh ref={footShadowLRef} position={[0.095, 0.018, 0.02]} rotation={[-Math.PI / 2, 0, 0]} material={mats.footShadowL}>
          <circleGeometry args={[0.125, 8]} />
        </mesh>
        <mesh ref={footShadowRRef} position={[-0.095, 0.018, 0.02]} rotation={[-Math.PI / 2, 0, 0]} material={mats.footShadowR}>
          <circleGeometry args={[0.125, 8]} />
        </mesh>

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
              <mesh geometry={shinGeo} material={calfBare ? mats.skin : mats.legL} castShadow />
              {!civilian && charStyle.bottomStyle !== 'cargo' && <mesh geometry={charGeos.outlines.shinTrouser} material={mats.inkOutline} />}
              {charStyle.bootStyle === 'greaves' && (
                <>
                  <mesh position={[0, -0.02, 0.062]} material={mats.bronze}><boxGeometry args={[0.092, 0.082, 0.040]} /></mesh>
                  <mesh position={[0, -0.22, 0.064]} material={mats.bronze}><boxGeometry args={[0.072, 0.28, 0.032]} /></mesh>
                </>
              )}
              {!civilian && (
                <>
                  <mesh geometry={limbArmors.kneeGreaveGeo} material={v.body === 'cuirass' ? mats.bronze : v.body === 'tunic' ? mats.leather : mats.iron} castShadow />
                  <mesh geometry={limbArmors.kneeGreaveOutline} material={mats.inkOutline} />
                </>
              )}
              {/* Ankle joint: all boots, sandals, hightops & sabatons rotate cleanly around the ankle */}
              <group ref={footL} position={[0, -0.41, 0]}>
                <group position={[0, 0.41, 0]}>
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
                    <mesh position={[0, -0.47, 0.052]} material={mats.bronze}><boxGeometry args={[0.098, 0.048, 0.14]} /></mesh>
                  )}
                  {charStyle.bootStyle === 'sandals' && (
                    <>
                      <mesh position={[0, -0.505, 0.035]} material={mats.boot}><boxGeometry args={[0.115, 0.035, 0.21]} /></mesh>
                      <mesh position={[0, -0.44, 0.015]} material={mats.leather}><cylinderGeometry args={[0.060, 0.060, 0.085, 6]} /></mesh>
                    </>
                  )}
                </group>
              </group>
            </group>
          </group>

          {/* Right leg (-X): Customizable Bottoms + Footwear */}
          <group ref={hipR} position={[-0.095, 0, 0]} scale={[legTightScale, 1, legTightScale]}>
            <mesh geometry={thighGeo} material={thighBare ? mats.skin : mats.legR} castShadow />
            {!civilian && charStyle.bottomStyle !== 'cargo' && <mesh geometry={charGeos.outlines.thigh} material={mats.inkOutline} />}
            {charStyle.bottomStyle === 'cargo' && (
              <mesh position={[-0.088, -0.22, 0.01]} material={mats.legR}><boxGeometry args={[0.036, 0.13, 0.095]} /></mesh>
            )}
            <group ref={kneeR} position={[0, -0.48, 0]}>
              <mesh geometry={shinGeo} material={calfBare ? mats.skin : mats.legR} castShadow />
              {!civilian && charStyle.bottomStyle !== 'cargo' && <mesh geometry={charGeos.outlines.shinTrouser} material={mats.inkOutline} />}
              {charStyle.bootStyle === 'greaves' && (
                <>
                  <mesh position={[0, -0.02, 0.062]} material={mats.bronze}><boxGeometry args={[0.092, 0.082, 0.040]} /></mesh>
                  <mesh position={[0, -0.22, 0.064]} material={mats.bronze}><boxGeometry args={[0.072, 0.28, 0.032]} /></mesh>
                </>
              )}
              {!civilian && (
                <>
                  <mesh geometry={limbArmors.kneeGreaveGeo} material={v.body === 'cuirass' ? mats.bronze : v.body === 'tunic' ? mats.leather : mats.iron} castShadow />
                  <mesh geometry={limbArmors.kneeGreaveOutline} material={mats.inkOutline} />
                </>
              )}
              <group ref={footR} position={[0, -0.41, 0]}>
                <group position={[0, 0.41, 0]}>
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
                    <mesh position={[0, -0.47, 0.052]} material={mats.bronze}><boxGeometry args={[0.098, 0.048, 0.14]} /></mesh>
                  )}
                  {charStyle.bootStyle === 'sandals' && (
                    <>
                      <mesh position={[0, -0.505, 0.035]} material={mats.boot}><boxGeometry args={[0.115, 0.035, 0.21]} /></mesh>
                      <mesh position={[0, -0.44, 0.015]} material={mats.leather}><cylinderGeometry args={[0.060, 0.060, 0.085, 6]} /></mesh>
                    </>
                  )}
                </group>
              </group>
            </group>
          </group>

          {/* Retiarius energy net snare cage */}
          <mesh ref={snareMesh} position={[0, 0.15, 0]} visible={false} material={mats.net}>
            <cylinderGeometry args={[0.52, 0.62, 1.85, 8, 3, true]} />
          </mesh>

          {/* Split Torso: Waist/Abdomen -> Upper Chest -> Clavicles/Head/Arms */}
          <group ref={waist} position={[0, 0.04, 0]}>
            {/* Lower abdomen core connector so deep twists never expose seams */}
            <mesh position={[0, 0.11, 0]} scale={[1.05, 1, 0.72]} material={mats.torso}>
              <cylinderGeometry args={[0.132, 0.128, 0.22, 8]} />
            </mesh>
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

            <group ref={chest} position={[0, 0.20, 0]}>
              <group position={[0, -0.20, 0]}>
                {/* Upper torso */}
                <mesh geometry={charGeos.torso} position={[0, 0.01, 0]} material={mats.torso} castShadow />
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
                    <mesh ref={accScarfRef} position={[0.06, -0.15, -0.13]} rotation={[0.22, 0, -0.12]} material={mats.trim}>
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
                  <group ref={accHalfCapeRef} position={[0.16, 0.52, -0.09]} rotation={[0.24, 0, -0.22]}>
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

                {/* GIANT: Sculpted Beveled Colossus Deltoid Shoulder Plates */}
                {activeSpecies === 'giant' && (
                  <group>
                    {([0.235, -0.235] as const).map((sx) => (
                      <mesh
                        key={`giant-sh-${sx}`}
                        geometry={charGeos.speciesParts.giantShoulder}
                        position={[sx, 0.485, 0]}
                        rotation={[0, 0, sx > 0 ? -0.24 : 0.24]}
                        material={mats.skin}
                        castShadow
                      />
                    ))}
                  </group>
                )}

                {race === 'executables' && !civilian && (
                  <mesh geometry={charGeos.shoulderMantle} material={mats.gearPaint} />
                )}

                {/* Layer 3: Breakable Sculpted Relic Pauldrons / Cuirass */}
                <group ref={pauldronGroup}>
                  {!civilian && (
                    <BodyArmorMesh
                      ref={bodyMesh}
                      visual={v.body}
                      accentColor={accent}
                      gearColor={trailColor ?? color}
                      upgradeGlow={upgradeGlow}
                      ps1Snap
                    />
                  )}
                </group>

                {v.cape !== 'none' && (
                  <>
                    <mesh geometry={limbArmors.capeClaspGeo} material={mats.bronze} />
                    <mesh geometry={limbArmors.capeClaspOutline} material={mats.inkOutline} />
                  </>
                )}
              </group>

              {/* Head: Bespoke Sculpted PS1 Skull per Species + Full-Socket Solid Eyes + Organic Features */}
              {(() => {
                const speciesHeadKey: SpeciesHeadKey =
                  activeSpecies === 'elf'
                    ? (orcRatio < 0.33 ? 'elf' : orcRatio < 0.67 ? 'elfMid' : 'orc')
                    : (activeSpecies as SpeciesHeadKey);
                const eyeSpec = getSpeciesEyeSpec(activeSpecies, orcRatio);
                return (
              <group ref={head} position={[0, 0.34, 0]} scale={[speciesScale.headScale, speciesScale.headScale, speciesScale.headScale]}>
              <mesh geometry={charGeos.speciesHeads[speciesHeadKey]} material={mats.head} castShadow />
              {!civilian && <mesh geometry={charGeos.speciesHeadOutlines[speciesHeadKey]} material={mats.inkOutline} />}
              {/* Solid-color luminous computer-file eyes fitted cleanly to this species skull */}
              <mesh position={[eyeSpec.x, eyeSpec.y, eyeSpec.z]} rotation={[0, eyeSpec.rotY, eyeSpec.rotZ]} material={activeSpecies === 'demon' ? mats.raceGlow : mats.eye}><boxGeometry args={[eyeSpec.w, eyeSpec.h, 0.005]} /></mesh>
              <mesh position={[-eyeSpec.x, eyeSpec.y, eyeSpec.z]} rotation={[0, -eyeSpec.rotY, -eyeSpec.rotZ]} material={activeSpecies === 'demon' ? mats.raceGlow : mats.eye}><boxGeometry args={[eyeSpec.w, eyeSpec.h, 0.005]} /></mesh>

              {/* CATFOLK (.TMP): Sculpted Tapered Feline Skull + Cupped Lynx Ears + Diamond Nose & Whiskers */}
              {activeSpecies === 'cat' && (
                <>
                  {([1, -1] as const).map((s) => (
                    <group key={`cat-ear-${s}`} position={[s * 0.056, 0.256, 0.008]} rotation={[0.10, s * -0.18, s * -0.34]}>
                      <mesh geometry={charGeos.speciesParts.catEarOuter} material={mats.skin} castShadow />
                      <mesh geometry={charGeos.speciesParts.catEarInner} material={mats.raceGlow} />
                    </group>
                  ))}
                  <mesh geometry={charGeos.speciesParts.catNose} position={[0, 0.136, 0.128]} material={mats.raceGlow} />
                  {([1, -1] as const).map((s) =>
                    ([-0.006, 0.006] as const).map((wy, wi) => (
                      <mesh
                        key={`whisker-${s}-${wi}`}
                        position={[s * 0.056, 0.120 + wy, 0.088]}
                        rotation={[0, s * -0.38, s * (wi === 0 ? -0.10 : 0.08)]}
                        material={mats.tusk}
                      >
                        <boxGeometry args={[0.044, 0.0022, 0.0022]} />
                      </mesh>
                    )),
                  )}
                </>
              )}

              {/* DRAGONBORN (.ISO): Integrated Armored Snout Skull + Swept Horns & Dorsal Crest */}
              {activeSpecies === 'dragon' && (
                <>
                  <mesh
                    geometry={charGeos.speciesParts.dragonCrest}
                    position={[0, 0.278, 0.008]}
                    rotation={[-0.18, 0, 0]}
                    material={mats.horn}
                  />
                  {([1, -1] as const).map((s) => (
                    <group key={`drake-horn-${s}`} position={[s * 0.062, 0.262, -0.015]} rotation={[-0.58, s * 0.24, s * -0.28]}>
                      <mesh geometry={charGeos.speciesParts.dragonHorn} material={mats.horn} castShadow />
                    </group>
                  ))}
                  {([1, -1] as const).map((s) => (
                    <mesh
                      key={`drake-jawspur-${s}`}
                      geometry={charGeos.speciesParts.halflingEar}
                      position={[s * 0.072, 0.105, -0.012]}
                      rotation={[-1.35, s * 0.45, s * -0.30]}
                      scale={[0.85, 0.9, 0.85]}
                      material={mats.horn}
                    />
                  ))}
                </>
              )}

              {/* DEMON / TIEFLING (.DLL): Sharp V-Jaw Skull + Bladed Ears + 4 Curved Horn Arrays */}
              {activeSpecies === 'demon' && (
                <>
                  {([1, -1] as const).map((s) => (
                    <mesh
                      key={`tiefling-ear-${s}`}
                      geometry={charGeos.speciesParts.bladedEar}
                      position={[s * 0.078, 0.158, -0.018]}
                      rotation={[0.20, s * 0.28, s * -0.95]}
                      scale={[0.82, 0.78, 0.82]}
                      material={mats.skin}
                    />
                  ))}
                  {activeHorns === 'curved' && ([1, -1] as const).map((s) => (
                    <mesh
                      key={`ram-${s}`}
                      geometry={charGeos.speciesParts.demonHornCurved}
                      position={[s * 0.060, 0.264, 0.024]}
                      scale={[s, 1, 1]}
                      rotation={[0.14, s * 0.18, s * -0.34]}
                      material={mats.horn}
                      castShadow
                    />
                  ))}
                  {activeHorns === 'crown' && ([1, -1] as const).map((s) => (
                    <group key={`crown-${s}`} position={[s * 0.050, 0.268, 0.022]} rotation={[-0.08, 0, s * -0.14]}>
                      <mesh geometry={charGeos.speciesParts.demonHornCrown} scale={[s, 1, 1]} material={mats.horn} castShadow />
                      <mesh geometry={charGeos.speciesParts.halflingEar} position={[s * 0.018, 0.05, -0.008]} rotation={[0.15, 0, s * -0.45]} material={mats.raceGlow} />
                    </group>
                  ))}
                  {activeHorns === 'oni' && ([1, -1] as const).map((s) => (
                    <mesh
                      key={`oni-${s}`}
                      geometry={charGeos.speciesParts.demonHornOni}
                      position={[s * 0.048, 0.246, 0.056]}
                      rotation={[0.42, s * -0.12, s * -0.18]}
                      material={mats.horn}
                      castShadow
                    />
                  ))}
                  {activeHorns === 'broken' && (
                    <>
                      <mesh
                        geometry={charGeos.speciesParts.demonHornCurved}
                        position={[0.060, 0.264, 0.024]}
                        rotation={[0.14, 0.18, -0.34]}
                        material={mats.horn}
                        castShadow
                      />
                      <mesh
                        geometry={charGeos.speciesParts.demonHornBroken}
                        position={[-0.060, 0.264, 0.024]}
                        scale={[-1, 1, 1]}
                        rotation={[0.14, -0.18, 0.34]}
                        material={mats.tusk}
                        castShadow
                      />
                    </>
                  )}
                </>
              )}

              {/* ELF <-> ORC SPECTRUM (.PNG): Continuous Morphing Skull + Bladed Ears + Curved Underbite Tusks */}
              {activeSpecies === 'elf' && (
                <>
                  {([1, -1] as const).map((s) => (
                    <mesh
                      key={`elf-ear-${s}`}
                      geometry={charGeos.speciesParts.bladedEar}
                      position={[s * 0.082, 0.162, -0.018]}
                      rotation={[0.25 - orcRatio * 0.10, s * 0.24, s * -(1.02 + orcRatio * 0.22)]}
                      scale={[0.9 + orcRatio * 0.28, 1.08 - orcRatio * 0.32, 0.95 + orcRatio * 0.22]}
                      material={mats.skin}
                    />
                  ))}
                  {orcRatio > 0.30 && ([1, -1] as const).map((s) => (
                    <mesh
                      key={`orc-tusk-${s}`}
                      geometry={charGeos.speciesParts.orcTusk}
                      position={[s * 0.028, 0.098 + orcRatio * 0.008, 0.098 + orcRatio * 0.012]}
                      rotation={[0.24, 0, s * -0.14]}
                      scale={[0.55 + orcRatio * 0.55, 0.45 + orcRatio * 0.75, 0.55 + orcRatio * 0.55]}
                      material={mats.tusk}
                    />
                  ))}
                </>
              )}

              {/* HALFLING (.ZIP): Compact Sculpted Ears */}
              {activeSpecies === 'halfling' && ([1, -1] as const).map((s) => (
                <mesh
                  key={`half-ear-${s}`}
                  geometry={charGeos.speciesParts.halflingEar}
                  position={[s * 0.084, 0.164, -0.014]}
                  rotation={[0.12, s * 0.24, s * -0.82]}
                  material={mats.skin}
                />
              ))}

              {/* Legacy quarter accents (only shown when generic/unassigned or subtle non-clashing human trim) */}
              {!species && race === 'executables' && (
                <>
                  <mesh position={[0.068, 0.085, 0.065]} rotation={[0, 0.4, 0]} material={mats.iron}><boxGeometry args={[0.036, 0.042, 0.055]} /></mesh>
                  <mesh position={[-0.068, 0.085, 0.065]} rotation={[0, -0.4, 0]} material={mats.iron}><boxGeometry args={[0.036, 0.042, 0.055]} /></mesh>
                </>
              )}
              {!species && race === 'media' && (
                <>
                  <mesh geometry={charGeos.speciesParts.bladedEar} position={[0.082, 0.162, -0.018]} rotation={[0.25, 0.24, -1.02]} material={mats.raceGlow} />
                  <mesh geometry={charGeos.speciesParts.bladedEar} position={[-0.082, 0.162, -0.018]} rotation={[0.25, -0.24, 1.02]} material={mats.raceSub} />
                </>
              )}
              {!species && race === 'scratch' && (
                <>
                  {([1, -1] as const).map((s) => (
                    <group key={`leg-cat-ear-${s}`} position={[s * 0.056, 0.256, 0.008]} rotation={[0.10, s * -0.18, s * -0.34]}>
                      <mesh geometry={charGeos.speciesParts.catEarOuter} material={mats.hair} />
                      <mesh geometry={charGeos.speciesParts.catEarInner} material={mats.raceGlow} />
                    </group>
                  ))}
                  <mesh position={[0, 0.085, 0.072]} scale={[1.04, 1, 0.85]} material={mats.leather}>
                    <cylinderGeometry args={[0.084, 0.072, 0.065, 8]} />
                  </mesh>
                </>
              )}

              {v.helm === 'none' && charStyle.hairKind === 'hood' && (
                <mesh geometry={charGeos.hood} material={mats.outfit} />
              )}
              {v.helm === 'none' && charStyle.hairKind === 'ponytail' && (
                <>
                  <mesh geometry={charGeos.hairPonytailCap} material={mats.hair} />
                  <group ref={ponytailRef} position={[0, 0.19, -0.095]}>
                    <mesh geometry={charGeos.hairPonytailBraid} material={mats.hair} />
                  </group>
                </>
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
                <HelmMesh
                  ref={helmMesh}
                  visual={v.helm}
                  accentColor={accent}
                  gearColor={trailColor ?? color}
                  visorColor={visorColor ?? color}
                  upgradeGlow={upgradeGlow}
                  ps1Snap
                />
              </group>
            </group>
                );
              })()}

            {/* Layer 4: Tapered PS1 Cloth Capes */}
            {v.cape === 'scarf' && (
              <group ref={cape0} position={[0, 0.35, -0.10]}>
                <mesh geometry={charGeos.capeSegBot} scale={[0.76, 1.0, 1]} material={mats.cape} castShadow />
              </group>
            )}
            {(v.cape === 'cloak' || v.cape === 'mantle') && (
              <group ref={cape0} position={[0, 0.35, -0.10]}>
                <mesh geometry={charGeos.capeSegTop} scale={[v.cape === 'mantle' ? 1.12 : 0.96, 1, 1]} material={mats.cape} castShadow />
                <group ref={cape1} position={[0, -0.35, -0.02]}>
                  <mesh geometry={charGeos.capeSegMid} scale={[v.cape === 'mantle' ? 1.16 : 1.0, 1, 1]} material={mats.cape} castShadow />
                  <group ref={cape2} position={[0, -0.35, -0.025]}>
                    <mesh
                      geometry={v.cape === 'mantle' ? limbArmors.mantleTailGeo : charGeos.capeSegBot}
                      scale={[v.cape === 'mantle' ? 1.24 : 1.04, 1.0, 1]}
                      material={mats.cape}
                      castShadow
                    />
                  </group>
                </group>
              </group>
            )}

            {/* Left clavicle + arm (+X): Configurable sleeve + forearm + wrist + hand */}
            <group ref={clavL} position={[0.065, 0.29, 0]}>
              <group ref={shL} position={[0.150, 0, 0]} rotation={[0, 0, 0.16]}>
                <mesh geometry={charGeos.upperArm} material={upperArmMat} castShadow />
                {!civilian && <mesh geometry={charGeos.outlines.upperArm} material={mats.inkOutline} />}
                <group ref={elL} position={[0, -0.31, 0]}>
                  <mesh geometry={charGeos.forearmSleeve} material={forearmMatL} castShadow />
                  {!civilian && <mesh geometry={charGeos.outlines.forearmSleeve} material={mats.inkOutline} />}
                  {race === 'media' && (
                    <mesh position={[0, -0.22, 0]} material={mats.raceGlow}><cylinderGeometry args={[0.056, 0.052, 0.05, 8]} /></mesh>
                  )}
                  {activeSpecies === 'giant' && (
                    <mesh position={[0, -0.17, 0]} material={mats.bronze}><cylinderGeometry args={[0.068, 0.056, 0.14, 6]} /></mesh>
                  )}
                  {!civilian && (
                    <>
                      <mesh geometry={limbArmors.vambraceGeo} material={v.body === 'cuirass' ? mats.bronze : v.body === 'tunic' ? mats.leather : mats.iron} castShadow />
                      <mesh geometry={limbArmors.vambraceOutline} material={mats.inkOutline} />
                    </>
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
                  <group ref={wristL} position={[0, -0.25, 0]}>
                    <group position={[0, 0.25, 0]}>
                      <mesh geometry={armed ? charGeos.fist : charGeos.hand} material={!civilian ? mats.leather : mats.skin} castShadow />
                    </group>
                    {armed && v.weapon === 'twinSica' && (
                      <group ref={weaponGroupL} position={[0, -0.05, 0.012]} rotation={[-0.42, 0, 0]}>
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
                      <group position={[0.04, -0.07, 0.08]}>
                        <OffhandMesh ref={offhandMesh} offhandId={v.offhandId} visual={v.offhand} accentColor={accent} ps1Snap />
                      </group>
                    )}
                  </group>
                </group>
              </group>
            </group>

            {/* Right clavicle + arm (-X): Configurable sleeve + forearm + wrist + hand */}
            <group ref={clavR} position={[-0.065, 0.29, 0]}>
              <group ref={shR} position={[-0.150, 0, 0]} rotation={[0, 0, -0.16]}>
                <mesh geometry={charGeos.upperArm} material={upperArmMatR} castShadow />
                {!civilian && <mesh geometry={charGeos.outlines.upperArm} material={mats.inkOutline} />}
                <group ref={elR} position={[0, -0.31, 0]}>
                  <mesh geometry={charGeos.forearmSleeve} material={forearmMatR} castShadow />
                  {!civilian && <mesh geometry={charGeos.outlines.forearmSleeve} material={mats.inkOutline} />}
                  {race === 'media' && (
                    <mesh position={[0, -0.22, 0]} material={mats.raceSub}><cylinderGeometry args={[0.056, 0.052, 0.05, 8]} /></mesh>
                  )}
                  {activeSpecies === 'giant' && (
                    <mesh position={[0, -0.17, 0]} material={mats.bronze}><cylinderGeometry args={[0.068, 0.056, 0.14, 6]} /></mesh>
                  )}
                  {!civilian && (
                    <>
                      <mesh geometry={limbArmors.vambraceGeo} material={v.body === 'cuirass' ? mats.bronze : v.body === 'tunic' ? mats.leather : mats.iron} castShadow />
                      <mesh geometry={limbArmors.vambraceOutline} material={mats.inkOutline} />
                    </>
                  )}
                  <group ref={wristR} position={[0, -0.25, 0]}>
                    <group position={[0, 0.25, 0]}>
                      <mesh geometry={armed ? charGeos.fist : charGeos.hand} material={!civilian ? mats.leather : mats.skin} castShadow />
                    </group>
                    <group ref={weaponGroupR}>
                      {armed && (
                        <group position={[0, -0.05, 0.012]} rotation={[-0.42, 0, 0]}>
                          <WeaponMesh
                            ref={weaponMeshR}
                            weaponId={v.weaponId}
                            family={v.weapon}
                            accentColor={trailColor ?? color}
                            upgradeGlow={upgradeGlow}
                            weaponTier={weaponTier}
                            ps1Snap
                          />
                          {isTwoHandWeapon && <group ref={haftTargetRef} position={[0, offhandGripY, 0]} />}
                          <mesh
                            ref={glintMesh}
                            position={[0, weaponBundle.tipY, 0]}
                            visible={false}
                            material={mats.glint}
                          >
                            <octahedronGeometry args={[0.16, 0]} />
                          </mesh>
                        </group>
                      )}
                    </group>
                  </group>
                </group>
              </group>
            </group>
          </group>
        </group>
        </group>

        {!civilian && auraId !== 'none' && (
          <group ref={auraGroup}>
            {auraId === 'ember_spark' && [0, 1, 2].map((i) => {
              const a = (i / 3) * Math.PI * 2;
              const offhandGripY = v.weapon === 'warhammer' ? -0.38 : -0.44;
    const isTwoHandWeapon = v.weapon === 'warhammer' || v.weapon === 'spear' || v.weapon === 'trident';

    return (
                <mesh key={i} position={[Math.cos(a) * 0.60, 1.38 + (i % 2) * 0.16, Math.sin(a) * 0.60]} material={mats.aura}>
                  <octahedronGeometry args={[0.045, 0]} />
                </mesh>
              );
            })}
            {auraId === 'vault_halo' && (
              <mesh position={[0, 1.58, -0.24]} material={mats.aura}>
                <torusGeometry args={[0.34, 0.014, 6, 24]} />
              </mesh>
            )}
            {auraId === 'prism_rings' && (
              <group position={[0, 1.50, -0.32]}>
                <mesh rotation={[0.28, 0.18, 0.32]} material={mats.aura}>
                  <torusGeometry args={[0.36, 0.011, 6, 24]} />
                </mesh>
                <mesh rotation={[-0.28, -0.18, -0.32]} material={mats.auraWire}>
                  <torusGeometry args={[0.44, 0.008, 6, 24]} />
                </mesh>
              </group>
            )}
            {auraId === 'glitch_orbit' && [0, 1, 2].map((i) => {
              const a = (i / 3) * Math.PI * 2;
              const offhandGripY = v.weapon === 'warhammer' ? -0.38 : -0.44;
    const isTwoHandWeapon = v.weapon === 'warhammer' || v.weapon === 'spear' || v.weapon === 'trident';

    return (
                <mesh key={i} position={[Math.cos(a) * 0.68, 1.32 + ((i % 2) * 0.2), Math.sin(a) * 0.68]} material={mats.aura}>
                  <octahedronGeometry args={[0.045, 0]} />
                </mesh>
              );
            })}
            {auraId === 'sovereign_crown' && (
              <group position={[0, 1.92, 0]}>
                <mesh rotation={[Math.PI / 2, 0, 0]} material={mats.aura}>
                  <torusGeometry args={[0.24, 0.016, 6, 16]} />
                </mesh>
                {[0, 1, 2, 3].map((i) => {
                  const a = (i / 4) * Math.PI * 2;
                  const offhandGripY = v.weapon === 'warhammer' ? -0.38 : -0.44;
    const isTwoHandWeapon = v.weapon === 'warhammer' || v.weapon === 'spear' || v.weapon === 'trident';

    return (
                    <mesh key={i} position={[Math.cos(a) * 0.22, 0.06, Math.sin(a) * 0.22]} material={mats.aura}>
                      <coneGeometry args={[0.032, 0.09, 4]} />
                    </mesh>
                  );
                })}
              </group>
            )}
          </group>
        )}

        {!civilian && (
          <mesh position={[0, 0.025, 0]} rotation={[-Math.PI / 2, 0, 0]} material={mats.ring}>
            <ringGeometry args={[0.45, 0.475, 24]} />
          </mesh>
        )}
      </group>
    );
  },
);
