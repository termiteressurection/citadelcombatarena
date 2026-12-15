import type { RaceId } from '../world/races';
import type { Loadout } from './items';
import type { DemonHornStyle } from './species';

export type AuraId = 'none' | 'ember_spark' | 'vault_halo' | 'prism_rings' | 'glitch_orbit' | 'sovereign_crown';
export type TrailId = 'none' | 'forge_ember' | 'vault_gold' | 'prism_chroma' | 'scratch_glitch';
export type FacePresetId = 'classic' | 'scarred' | 'warpaint' | 'circuit' | 'freckled' | 'stern';
export type HairKind = 'crop' | 'ponytail' | 'spikes' | 'bob' | 'long' | 'mohawk' | 'dreads' | 'shaved' | 'hood';
export type TopStyleId = 'jacket' | 'trench' | 'vest' | 'tunic' | 'hoodie' | 'doublet';
export type BottomStyleId = 'trousers' | 'cargo' | 'shorts' | 'kilt' | 'leggings';
export type BootStyleId = 'leather' | 'greaves' | 'hightops' | 'sandals';
export type AccessoryStyleId = 'none' | 'scarf' | 'halfcape' | 'bandolier' | 'pack';

export interface SwatchDef {
  id: string;
  name: string;
  hex: string;
  cost: number;
  raceTag?: RaceId;
}

export interface AuraDef {
  id: AuraId;
  name: string;
  desc: string;
  color: string;
  cost: number;
  unlockHint?: string;
}

export interface TrailDef {
  id: TrailId;
  name: string;
  desc: string;
  color: string;
  cost: number;
  unlockHint?: string;
}

export interface CosmeticProfile {
  armorDye: string;
  trimGlow: string;
  visorColor: string;
  auraId: AuraId;
  trailId: TrailId;
  skinColor: string;
  facePreset: FacePresetId;
  hairKind: HairKind;
  hairColor: string;
  topStyle: TopStyleId;
  bottomStyle: BottomStyleId;
  pantsColor: string;
  bootStyle: BootStyleId;
  bootColor: string;
  accessoryStyle: AccessoryStyleId;
  demonHorns: DemonHornStyle;
  elfOrcMorph: number;
}

export const DEFAULT_COSMETICS: CosmeticProfile = {
  armorDye: 'cyan',
  trimGlow: 'gold',
  visorColor: '#3ff0ff',
  auraId: 'none',
  trailId: 'none',
  skinColor: '#ecd0b4',
  facePreset: 'classic',
  hairKind: 'crop',
  hairColor: '#523b30',
  topStyle: 'jacket',
  bottomStyle: 'trousers',
  pantsColor: '#6c84a8',
  bootStyle: 'leather',
  bootColor: '#523f35',
  accessoryStyle: 'none',
  demonHorns: 'curved',
  elfOrcMorph: 0.25,
};

export const ARMOR_DYES: SwatchDef[] = [
  { id: 'cyan', name: 'CACHE CYAN', hex: '#3ff0ff', cost: 0 },
  { id: 'amber', name: 'FORGE AMBER', hex: '#ff8a3d', cost: 0, raceTag: 'executables' },
  { id: 'violet', name: 'VAULT VIOLET', hex: '#a78bfa', cost: 0, raceTag: 'archives' },
  { id: 'obsidian', name: 'NULL OBSIDIAN', hex: '#525e8a', cost: 0 },
  { id: 'magenta', name: 'VAPOR MAGENTA', hex: '#ff4fd8', cost: 55, raceTag: 'media' },
  { id: 'emerald', name: 'KERNEL EMERALD', hex: '#4dffa0', cost: 55, raceTag: 'scratch' },
  { id: 'crimson', name: 'SEGFAULT RED', hex: '#ff3b5c', cost: 75, raceTag: 'executables' },
  { id: 'gold', name: 'ARCHIVE GOLD', hex: '#ffc95c', cost: 90, raceTag: 'archives' },
  { id: 'cobalt', name: 'SECTOR COBALT', hex: '#3d8bff', cost: 70 },
  { id: 'ivory', name: 'CRT PHOSPHOR', hex: '#f0ead6', cost: 110, raceTag: 'media' },
  { id: 'toxic', name: 'SWAP LIME', hex: '#b6f24a', cost: 85, raceTag: 'scratch' },
  { id: 'solar', name: 'OVERCLOCK SOLAR', hex: '#ffd866', cost: 135 },
];

export const TRIM_GLOWS: SwatchDef[] = [
  { id: 'gold', name: 'VAULT GOLD', hex: '#ffc95c', cost: 0 },
  { id: 'cyan', name: 'OPTIC CYAN', hex: '#3ff0ff', cost: 0 },
  { id: 'pink', name: 'PRISM PINK', hex: '#ff4fd8', cost: 0 },
  { id: 'mint', name: 'SWAP MINT', hex: '#4dffa0', cost: 0 },
  { id: 'flame', name: 'FORGE FLAME', hex: '#ff8a3d', cost: 45 },
  { id: 'ruby', name: 'BLOOD VECTOR', hex: '#ff3b5c', cost: 55 },
  { id: 'ultraviolet', name: 'ULTRA VIOLET', hex: '#b47cff', cost: 60 },
  { id: 'ice', name: 'ZERO WHITE', hex: '#e9f7ff', cost: 80 },
  { id: 'lime', name: 'MATRIX LIME', hex: '#9eff3d', cost: 65 },
  { id: 'sun', name: 'KERNEL SUN', hex: '#ffe780', cost: 95 },
];

export const VISOR_SWATCHES: { name: string; hex: string }[] = [
  { name: 'OPTIC CYAN', hex: '#3ff0ff' },
  { name: 'PRISM PINK', hex: '#ff4fd8' },
  { name: 'FORGE AMBER', hex: '#ff8a3d' },
  { name: 'KERNEL GREEN', hex: '#4dffa0' },
  { name: 'VAULT GOLD', hex: '#ffd866' },
  { name: 'CRIMSON SCAN', hex: '#ff3b5c' },
  { name: 'PURE WHITE', hex: '#ffffff' },
];

export const AURAS: AuraDef[] = [
  { id: 'none', name: 'NO AURA', desc: 'Clean unaugmented chassis silhouette.', color: '#a99dc4', cost: 0 },
  {
    id: 'ember_spark',
    name: 'FORGE EMBERS',
    desc: 'Three molten octahedra orbiting your shoulders.',
    color: '#ff8a3d',
    cost: 160,
    unlockHint: 'Slay CLOCK_BREAKER.EXE or Forge for 160C',
  },
  {
    id: 'vault_halo',
    name: 'ARCHIVE HALO',
    desc: 'Spinning golden ring-seal rotating behind your crest.',
    color: '#ffc95c',
    cost: 180,
    unlockHint: 'Slay ZIP_HYDRA.RAR or Forge for 180C',
  },
  {
    id: 'prism_rings',
    name: 'PRISM GYRO-RINGS',
    desc: 'Dual tilted cyan & magenta media hard-light rings.',
    color: '#ff4fd8',
    cost: 200,
    unlockHint: 'Slay PIXEL_WRAITH.MOV or Forge for 200C',
  },
  {
    id: 'glitch_orbit',
    name: 'SCRATCH ORBIT',
    desc: 'Four emerald wireframe cubes glitching around your belt.',
    color: '#4dffa0',
    cost: 210,
    unlockHint: 'Slay ORPHAN_ROOT.TMP or Forge for 210C',
  },
  {
    id: 'sovereign_crown',
    name: 'KERNEL CROWN',
    desc: 'Radiant floating crown halo — unlocked by a 3-Win Colosseum Streak or 320C.',
    color: '#ffd866',
    cost: 320,
    unlockHint: 'Reach 3× Streak or 320C',
  },
];

export const TRAILS: TrailDef[] = [
  { id: 'none', name: 'DEFAULT EDGE', desc: 'Follows your equipped armor dye.', color: '#e9e6ff', cost: 0 },
  {
    id: 'forge_ember',
    name: 'MOLTEN ARC',
    desc: 'Burns hot Stack-Forge orange along every slash & dash.',
    color: '#ff8a3d',
    cost: 110,
    unlockHint: 'CLOCK_BREAKER.EXE drop or 110C',
  },
  {
    id: 'vault_gold',
    name: 'CHROMA GOLD',
    desc: 'Gilded Vault-Baron light ribbons.',
    color: '#ffd866',
    cost: 120,
    unlockHint: 'ZIP_HYDRA.RAR drop or 120C',
  },
  {
    id: 'prism_chroma',
    name: 'NEON VAPOR',
    desc: 'High-contrast Media-Born magenta laser arcs.',
    color: '#ff4fd8',
    cost: 130,
    unlockHint: 'PIXEL_WRAITH.MOV drop or 130C',
  },
  {
    id: 'scratch_glitch',
    name: 'MATRIX TRACE',
    desc: 'Razor phosphor emerald after-images.',
    color: '#4dffa0',
    cost: 140,
    unlockHint: 'ORPHAN_ROOT.TMP drop or 140C',
  },
];

export interface RacePreset {
  raceId: RaceId;
  label: string;
  tagline: string;
  armorDye: string;
  trimGlow: string;
  visorColor: string;
  suggestedLoadout: Partial<Loadout>;
}

export const RACE_PRESETS: RacePreset[] = [
  {
    raceId: 'executables',
    label: 'EXECUTABLE LEGION',
    tagline: 'Molten Forge Amber + Crimson Edge + Horned Crest',
    armorDye: 'amber',
    trimGlow: 'flame',
    visorColor: '#ff3b5c',
    suggestedLoadout: { weaponId: 'iron_warhammer', helmId: 'horned_mask', bodyId: 'spiked_iron', capeId: 'tattered_scarf' },
  },
  {
    raceId: 'archives',
    label: 'ARCHIVE VAULT-BARON',
    tagline: 'Royal Violet + Vault Gold + Gilded Corinthian',
    armorDye: 'violet',
    trimGlow: 'gold',
    visorColor: '#ffd866',
    suggestedLoadout: { weaponId: 'iron_gladius', offhandId: 'tower_scutum', helmId: 'corinthian_gold', bodyId: 'champion_cuirass', capeId: 'imperial_mantle' },
  },
  {
    raceId: 'media',
    label: 'MEDIA-BORN PRISM',
    tagline: 'Cache Cyan + Prism Pink + Flowing Cloak',
    armorDye: 'cyan',
    trimGlow: 'pink',
    visorColor: '#ff4fd8',
    suggestedLoadout: { weaponId: 'twin_sica', helmId: 'murmillo_galea', bodyId: 'retiarius_galerus', capeId: 'legion_cloak' },
  },
  {
    raceId: 'scratch',
    label: 'SCRATCH-KIN STALKER',
    tagline: 'Null Obsidian + Swap Mint + Cache Hood',
    armorDye: 'obsidian',
    trimGlow: 'mint',
    visorColor: '#4dffa0',
    suggestedLoadout: { weaponId: 'iron_trident', offhandId: 'gladiator_net', helmId: 'leather_cap', bodyId: 'bronze_manica', capeId: 'tattered_scarf' },
  },
];

export function resolveDyeHex(id: string): string {
  return ARMOR_DYES.find((d) => d.id === id)?.hex ?? '#3ff0ff';
}

export function resolveTrimHex(id: string): string {
  return TRIM_GLOWS.find((t) => t.id === id)?.hex ?? '#ffc95c';
}

export function resolveTrailHex(trailId: TrailId, fallbackHex: string): string {
  if (trailId === 'none') return fallbackHex;
  return TRAILS.find((t) => t.id === trailId)?.color ?? fallbackHex;
}
