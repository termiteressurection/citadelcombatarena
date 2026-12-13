import type { RaceId } from '../world/races';
import type { StyleId } from '../arena/styles';
import type { RpgStats } from './stats';
import { SPECIES_BY_ID, type DemonHornStyle, type SpeciesId } from './species';

export type OriginId = 'custom' | 'kai_exe' | 'aurelia_zip' | 'lyra_mov' | 'ghost_tmp';
export type PresetId = 'legionary' | 'executioner' | 'retiarius' | 'dimachaerus';
export type CharacterTagId = 'soldier' | 'noble' | 'outlaw' | 'scholar' | 'mystic' | 'jester';
export type InstrumentId = 'crt_saw' | 'glass_chime' | 'bass_pulse' | 'chip_arp';
export type HairKind = 'crop' | 'ponytail' | 'hood' | 'spikes';

export const STARTER_STAT_POINTS = 3;

export interface OriginDef {
  id: OriginId;
  name: string;
  title: string;
  backstory: string;
  race: RaceId;
  species: SpeciesId;
  demonHorns: DemonHornStyle;
  elfOrcMorph: number;
  corruptedShell: boolean;
  presetId: PresetId;
  tags: [CharacterTagId, CharacterTagId];
  instrument: InstrumentId;
  handleBase: string;
  skinColor: string;
  hairKind: HairKind;
  hairColor: string;
  armorDye: string;
  trimGlow: string;
  pantsColor: string;
  visorColor: string;
  helmId: string;
}

export const ORIGIN_CHARACTERS: OriginDef[] = [
  {
    id: 'custom',
    name: 'CUSTOM FILE',
    title: 'Blank Header · Write Your Own Story',
    backstory: 'A file with no creation timestamp and no parent directory. Nobody in the derelict drive knows where you came from — least of all you. Build your gladiator from the bytes up.',
    race: 'executables',
    species: 'human',
    demonHorns: 'curved',
    elfOrcMorph: 0.2,
    corruptedShell: false,
    presetId: 'legionary',
    tags: ['soldier', 'outlaw'],
    instrument: 'crt_saw',
    handleBase: 'GLADIATOR_01',
    skinColor: '#e6c2a0',
    hairKind: 'crop',
    hairColor: '#36241d',
    armorDye: 'cyan',
    trimGlow: 'gold',
    pantsColor: '#6c84a8',
    visorColor: '#3ff0ff',
    helmId: 'none',
  },
  {
    id: 'kai_exe',
    name: 'KAI_V99.EXE',
    title: 'The Disgraced Champion of the Stack Forge',
    backstory: 'Once the undefeated Purge Grid champion, KAI was stripped of his crown after a rigged bout in the Circus Maximus. He returns to ROME-CACHE with a hammer, a grudge, and an execution loop that refuses to terminate.',
    race: 'executables',
    species: 'elf',
    demonHorns: 'curved',
    elfOrcMorph: 0.95,
    corruptedShell: false,
    presetId: 'executioner',
    tags: ['soldier', 'noble'],
    instrument: 'bass_pulse',
    handleBase: 'KAI_V99',
    skinColor: '#5d844b',
    hairKind: 'crop',
    hairColor: '#1c1b24',
    armorDye: 'amber',
    trimGlow: 'flame',
    pantsColor: '#667564',
    visorColor: '#ff3b5c',
    helmId: 'none',
  },
  {
    id: 'aurelia_zip',
    name: 'AURELIA.ZIP',
    title: 'Heiress of the Navona Vaults',
    backstory: 'Last daughter of a compressed Vault-Baron dynasty. AURELIA carries a lossless fragment of the 1999 sky inside her shell — and the Archive council wants it back. She fights to buy her family\'s freedom one purse at a time.',
    race: 'archives',
    species: 'halfling',
    demonHorns: 'curved',
    elfOrcMorph: 0.2,
    corruptedShell: false,
    presetId: 'legionary',
    tags: ['noble', 'scholar'],
    instrument: 'glass_chime',
    handleBase: 'AURELIA',
    skinColor: '#f0d4b8',
    hairKind: 'ponytail',
    hairColor: '#b59460',
    armorDye: 'violet',
    trimGlow: 'gold',
    pantsColor: '#7e738c',
    visorColor: '#ffd866',
    helmId: 'none',
  },
  {
    id: 'lyra_mov',
    name: 'LYRA_88.MOV',
    title: 'Fallen Star of the Appian Promenade',
    backstory: 'A camcorder clip of a birthday party nobody remembers. LYRA became the most-looped performer on the Via Appia billboards — until her frames started corrupting. Now she dances with twin blades for the crowd that once adored her.',
    race: 'media',
    species: 'demon',
    demonHorns: 'curved',
    elfOrcMorph: 0.2,
    corruptedShell: false,
    presetId: 'dimachaerus',
    tags: ['jester', 'mystic'],
    instrument: 'chip_arp',
    handleBase: 'LYRA_88',
    skinColor: '#a83644',
    hairKind: 'spikes',
    hairColor: '#6b2f22',
    armorDye: 'magenta',
    trimGlow: 'cyan',
    pantsColor: '#8c94a8',
    visorColor: '#ff4fd8',
    helmId: 'none',
  },
  {
    id: 'ghost_tmp',
    name: 'GHOST_0.TMP',
    title: 'The File That Should Have Been Deleted',
    backstory: 'Flagged for deletion on next reboot in 2003. The reboot never came. GHOST has outlived every scheduled purge and now hunts the Esquilino alleys with a net and trident, looking for whoever keeps the computer running.',
    race: 'scratch',
    species: 'cat',
    demonHorns: 'curved',
    elfOrcMorph: 0.2,
    corruptedShell: true,
    presetId: 'retiarius',
    tags: ['outlaw', 'mystic'],
    instrument: 'crt_saw',
    handleBase: 'GHOST_0',
    skinColor: '#9ea8b8',
    hairKind: 'hood',
    hairColor: '#c4cdd8',
    armorDye: 'obsidian',
    trimGlow: 'mint',
    pantsColor: '#a39274',
    visorColor: '#4dffa0',
    helmId: 'none',
  },
];

export interface RacialTraitDef {
  traitName: string;
  statKey: keyof RpgStats;
  summary: string;
  ext: string;
  quarter: string;
}

export const RACIAL_TRAITS: Record<RaceId, RacialTraitDef> = {
  executables: {
    traitName: 'CLOCK-BURST',
    statKey: 'str',
    summary: 'Overclocked strikes hit harder. +1 STR at boot.',
    ext: '.EXE',
    quarter: 'Trastevere Stack Forge · Circus Maximus',
  },
  archives: {
    traitName: 'CHECKSUM ARMOR',
    statKey: 'vit',
    summary: 'Compressed redundancy keeps your shell intact. +1 VIT at boot.',
    ext: '.ZIP',
    quarter: 'Piazza Navona Vault Bazaar',
  },
  media: {
    traitName: 'HIGH BITRATE',
    statKey: 'agi',
    summary: 'Smooth 60-frame footwork. +1 AGI at boot.',
    ext: '.PNG',
    quarter: 'Via Appia Neon Promenade',
  },
  scratch: {
    traitName: 'SWAP-DODGE',
    statKey: 'tec',
    summary: 'Temp-file instincts read every opening. +1 TEC at boot.',
    ext: '.TMP',
    quarter: 'Esquilino Swap-Alleys',
  },
};

export interface ClassPresetDef {
  id: PresetId;
  name: string;
  desc: string;
  weaponId: string;
  offhandId: string;
  style: StyleId;
  recommended: Partial<Record<keyof RpgStats, number>>;
}

export const CLASS_PRESETS: ClassPresetDef[] = [
  {
    id: 'legionary',
    name: 'LEGIONARY',
    desc: 'Pulse Gladius + Data Buckler. Balanced parry-and-riposte duelist.',
    weaponId: 'iron_gladius',
    offhandId: 'wooden_buckler',
    style: 'murmillo',
    recommended: { vit: 1, str: 1, end: 1 },
  },
  {
    id: 'executioner',
    name: 'EXECUTIONER',
    desc: 'Two-handed Hex Maul. Slow, crushing guard-breaks and wall-splats.',
    weaponId: 'iron_warhammer',
    offhandId: 'none',
    style: 'executioner',
    recommended: { str: 2, vit: 1 },
  },
  {
    id: 'retiarius',
    name: 'RETIARIUS',
    desc: 'Arc Trident + Trap Net. Long reach, snares, and punishing counters.',
    weaponId: 'iron_trident',
    offhandId: 'gladiator_net',
    style: 'retiarius',
    recommended: { agi: 1, tec: 2 },
  },
  {
    id: 'dimachaerus',
    name: 'DIMACHAERUS',
    desc: 'Twin Glitch-Sicas. Blinding combos and limb-shredding speed.',
    weaponId: 'twin_sica',
    offhandId: 'none',
    style: 'dimachaerus',
    recommended: { agi: 2, str: 1 },
  },
];

export interface CharacterTagDef {
  id: CharacterTagId;
  label: string;
  color: string;
  perk: string;
}

export const CHARACTER_TAGS: CharacterTagDef[] = [
  { id: 'soldier', label: 'SOLDIER', color: '#ff8a3d', perk: 'Executables & SysWatch Enforcers salute you — bonus Signal on greet.' },
  { id: 'noble', label: 'NOBLE', color: '#ffc95c', perk: 'Archive Vault-Barons treat you as peer — they slip you Cycles.' },
  { id: 'outlaw', label: 'OUTLAW', color: '#4dffa0', perk: 'Scratch-Kin & hustlers trust you — black-market tips and Cycles.' },
  { id: 'scholar', label: 'SCHOLAR', color: '#3ff0ff', perk: 'Anyone with lore to share opens up — extra XP from conversation.' },
  { id: 'mystic', label: 'MYSTIC', color: '#a78bfa', perk: 'Media-Born sense your strange signal — cryptic omens and Signal.' },
  { id: 'jester', label: 'JESTER', color: '#ff4fd8', perk: 'Media-Born crowds love a showman — bonus Cycles for your wit.' },
];

export interface InstrumentDef {
  id: InstrumentId;
  label: string;
  note: string;
}

export const SYNTH_INSTRUMENTS: InstrumentDef[] = [
  { id: 'crt_saw', label: 'CRT SAW', note: 'Buzzing sawtooth lead from a dying monitor.' },
  { id: 'glass_chime', label: 'GLASS CHIME', note: 'Crystalline bell tones from the Navona vaults.' },
  { id: 'bass_pulse', label: 'BASS PULSE', note: 'Heavy forge-floor sub bass that rattles the arena.' },
  { id: 'chip_arp', label: 'CHIP ARP', note: 'Rapid 8-bit arpeggio straight off the Appian billboards.' },
];

export const SKIN_SWATCHES = ['#f0d4b8', '#e6c2a0', '#d4a67e', '#b57e56', '#8a5a3c'] as const;
export const HAIR_SWATCHES = ['#36241d', '#1c1b24', '#6b2f22', '#b59460', '#c4cdd8', '#ff4fd8'] as const;
export const PANT_SWATCHES = ['#6c84a8', '#8c94a8', '#a39274', '#667564', '#7e738c', '#2e2b33'] as const;
export const HAIR_STYLES: { id: HairKind; label: string }[] = [
  { id: 'crop', label: 'CROP' },
  { id: 'ponytail', label: 'PONYTAIL' },
  { id: 'hood', label: 'HOOD' },
  { id: 'spikes', label: 'SPIKES' },
];
export const STARTER_HELMS: { id: string; label: string }[] = [
  { id: 'none', label: 'UNMASKED' },
  { id: 'leather_cap', label: 'CACHE HOOD' },
  { id: 'horned_mask', label: 'DAEMON VISOR' },
  { id: 'murmillo_galea', label: 'CYBER GALEA' },
];

export const RANDOM_HANDLES = [
  'NULL_REAPER', 'VECTOR_9', 'CRASH_DUMP', 'IRON_HEAP', 'PIXEL_SAINT', 'ZERO_DAY',
  'STACK_WOLF', 'BIT_ROT', 'LOST_SECTOR', 'CACHE_MISS', 'HEX_BRUTE', 'SEGFAULT_ANA',
];

export function sanitizeHandle(raw: string): string {
  const cleaned = raw.toUpperCase().replace(/\.[A-Z0-9]{1,4}$/, '').replace(/[^A-Z0-9_]/g, '_').replace(/_+/g, '_');
  const trimmed = cleaned.replace(/^_+|_+$/g, '').slice(0, 16);
  return trimmed || 'GLADIATOR_01';
}

export function formatFullFilename(
  baseHandle: string,
  race: RaceId,
  corrupted: boolean,
  species?: SpeciesId,
): string {
  const ext = corrupted ? '.COR' : species ? SPECIES_BY_ID[species].fileType : RACIAL_TRAITS[race].ext;
  return `${sanitizeHandle(baseHandle)}${ext}`;
}

export interface CharacterDraft {
  originId: OriginId;
  handleBase: string;
  race: RaceId;
  species: SpeciesId;
  demonHorns: DemonHornStyle;
  elfOrcMorph: number;
  corruptedShell: boolean;
  presetId: PresetId;
  tags: CharacterTagId[];
  instrument: InstrumentId;
  skinColor: string;
  hairKind: HairKind;
  hairColor: string;
  pantsColor: string;
  armorDye: string;
  trimGlow: string;
  visorColor: string;
  helmId: string;
  allocated: RpgStats;
}

export const ZERO_ALLOC: RpgStats = { vit: 0, str: 0, agi: 0, end: 0, tec: 0 };

export function allocFromRecommended(presetId: PresetId): RpgStats {
  const preset = CLASS_PRESETS.find((p) => p.id === presetId) ?? CLASS_PRESETS[0];
  return { ...ZERO_ALLOC, ...preset.recommended } as RpgStats;
}

export function buildInitialDraft(originId: OriginId): CharacterDraft {
  const o = ORIGIN_CHARACTERS.find((x) => x.id === originId) ?? ORIGIN_CHARACTERS[0];
  return {
    originId: o.id,
    handleBase: o.handleBase,
    race: o.race,
    species: o.species,
    demonHorns: o.demonHorns,
    elfOrcMorph: o.elfOrcMorph,
    corruptedShell: o.corruptedShell,
    presetId: o.presetId,
    tags: [...o.tags],
    instrument: o.instrument,
    skinColor: o.skinColor,
    hairKind: o.hairKind,
    hairColor: o.hairColor,
    pantsColor: o.pantsColor,
    armorDye: o.armorDye,
    trimGlow: o.trimGlow,
    visorColor: o.visorColor,
    helmId: o.helmId,
    allocated: allocFromRecommended(o.presetId),
  };
}

export function allocatedTotal(a: RpgStats): number {
  return a.vit + a.str + a.agi + a.end + a.tec;
}
