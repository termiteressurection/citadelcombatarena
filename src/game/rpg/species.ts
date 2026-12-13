import type { RaceId } from '../world/races';
import type { RpgStats } from './stats';

export type SpeciesId = 'human' | 'cat' | 'dragon' | 'demon' | 'elf' | 'halfling' | 'giant';

export type DemonHornStyle = 'curved' | 'crown' | 'oni' | 'broken';

export interface SpeciesDef {
  id: SpeciesId;
  name: string;
  fileType: string;
  defaultQuarter: RaceId;
  tagline: string;
  lore: string;
  visualTraits: string[];
  accent: string;
  statBonuses: Partial<Record<keyof RpgStats, number>>;
  skinSwatches: { name: string; color: string }[];
  defaultHairColor: string;
  defaultArmorDye: string;
  defaultTrimGlow: string;
  scale: { x: number; y: number; z: number; headScale: number };
}

export const DEMON_HORN_STYLES: { id: DemonHornStyle; label: string; desc: string }[] = [
  { id: 'curved', label: 'RAM CURVE', desc: 'Swept-back dual spiral horns' },
  { id: 'crown', label: 'TWIN CROWN', desc: 'Tall forked obsidian spires' },
  { id: 'oni', label: 'FORWARD', desc: 'Thick forward-jutting brow horns' },
  { id: 'broken', label: 'SHATTERED', desc: 'Battle-snapped asymmetrical horn' },
];

export const SPECIES_LIST: SpeciesDef[] = [
  {
    id: 'human',
    name: '.TXT',
    fileType: '.TXT',
    defaultQuarter: 'executables',
    tagline: 'Pure plain-text chassis — clean, adaptable, zero header bloat.',
    lore: 'Readable plain-text citizens who keep Cache City’s trade ledgers and arena rosters spinning without wasted bytes.',
    visualTraits: ['Balanced core frame', 'Clean facial topology', 'Full wardrobe & dye fit'],
    accent: '#48e8ff',
    statBonuses: { str: 1, tec: 1 },
    skinSwatches: [
      { name: 'Warm Cream', color: '#f3d4bc' },
      { name: 'Sandstone', color: '#d8a47f' },
      { name: 'Copper', color: '#a86b46' },
      { name: 'Roast Umber', color: '#6b402a' },
      { name: 'Olive Parchment', color: '#c7aa82' },
      { name: 'Monochrome Slate', color: '#b4aeb8' },
    ],
    defaultHairColor: '#36241d',
    defaultArmorDye: 'cyan',
    defaultTrimGlow: 'gold',
    scale: { x: 1.0, y: 1.0, z: 1.0, headScale: 1.0 },
  },
  {
    id: 'cat',
    name: '.TMP',
    fileType: '.TMP',
    defaultQuarter: 'scratch',
    tagline: 'Scratch-RAM sprinter with upright ears, muzzle & agile tail.',
    lore: 'Spawned inside volatile memory sectors, .TMP fighters read feints early and slip cleanly between CPU cycles.',
    visualTraits: ['Pointed upright ears', 'Sculpted forward muzzle', 'Articulated whip tail'],
    accent: '#5cff96',
    statBonuses: { agi: 3 },
    skinSwatches: [
      { name: 'Amber Coat', color: '#d98a4a' },
      { name: 'Cream Seal', color: '#e6d3b3' },
      { name: 'Midnight Pelt', color: '#3b3c4a' },
      { name: 'Silver Static', color: '#9ea8b8' },
      { name: 'Dune Ochre', color: '#cba66d' },
      { name: 'Cinder Stripe', color: '#7a6658' },
    ],
    defaultHairColor: '#c97834',
    defaultArmorDye: 'emerald',
    defaultTrimGlow: 'mint',
    scale: { x: 0.93, y: 0.96, z: 0.93, headScale: 1.02 },
  },
  {
    id: 'dragon',
    name: '.ISO',
    fileType: '.ISO',
    defaultQuarter: 'archives',
    tagline: 'Armored disk-image heavyweight with snout, crest plates & tail.',
    lore: 'Pressed from cold optical disk vaults, .ISO duelists march out in layered armor plates, heavy snouts, and ridged tails.',
    visualTraits: ['Heavy plated snout & crests', 'Spinal dorsal ridge plates', 'Weighted counter-tail'],
    accent: '#ff7048',
    statBonuses: { vit: 2, str: 2 },
    skinSwatches: [
      { name: 'Sector Crimson', color: '#a83434' },
      { name: 'Optical Blue', color: '#3668a6' },
      { name: 'Obsidian Alloy', color: '#323646' },
      { name: 'Gilded Brass', color: '#c4963c' },
      { name: 'Phosphor Green', color: '#3b8456' },
      { name: 'Ash Chrome', color: '#dcd6c8' },
    ],
    defaultHairColor: '#8c2222',
    defaultArmorDye: 'amber',
    defaultTrimGlow: 'flame',
    scale: { x: 1.15, y: 1.12, z: 1.12, headScale: 1.0 },
  },
  {
    id: 'demon',
    name: '.DLL',
    fileType: '.DLL',
    defaultQuarter: 'media',
    tagline: 'Dynamic-link striker with glowing eyes, tail & 4 horn arrays.',
    lore: 'Shared across every arena contract in ROME-CACHE, .DLL libraries pack blazing eyes, spade tails, and custom horn crowns.',
    visualTraits: ['4 Selectable Horn Arrays', 'Pointed acoustic ears & glowing irises', 'Spade-tipped tail'],
    accent: '#ff48b0',
    statBonuses: { tec: 2, str: 1 },
    skinSwatches: [
      { name: 'Pulse Crimson', color: '#a83644' },
      { name: 'Dusk Violet', color: '#785094' },
      { name: 'Deep Indigo', color: '#46588c' },
      { name: 'Graphite Charcoal', color: '#423a44' },
      { name: 'Signal Rose', color: '#c87086' },
      { name: 'Chalk Pale', color: '#e6c6b8' },
    ],
    defaultHairColor: '#1e1626',
    defaultArmorDye: 'magenta',
    defaultTrimGlow: 'pink',
    scale: { x: 1.0, y: 1.04, z: 1.0, headScale: 1.0 },
  },
  {
    id: 'elf',
    name: '.PNG',
    fileType: '.PNG',
    defaultQuarter: 'media',
    tagline: 'Scalar sprite build — morph live from Slim Sprinter to Heavy Juggernaut.',
    lore: 'Uncompressed image sprites span two build poles: razor-thin lightweight silhouettes and thick tusked heavyweights on one slider.',
    visualTraits: ['SLIM ↔ HEAVY Live Morph Slider', 'Ear-fins lengthen or thicken', 'Heavy brow & lower tusks grow with bulk'],
    accent: '#8cf05a',
    statBonuses: { agi: 1, str: 1, vit: 1 },
    skinSwatches: [
      { name: 'Porcelain Buff', color: '#ead2b6' },
      { name: 'Warm Cedar', color: '#cfa880' },
      { name: 'Sage Chroma', color: '#8ca874' },
      { name: 'Matrix Olive', color: '#5d844b' },
      { name: 'Deep Verdigris', color: '#4a6b4e' },
      { name: 'Frost White', color: '#d8e0ea' },
    ],
    defaultHairColor: '#2c3d22',
    defaultArmorDye: 'emerald',
    defaultTrimGlow: 'gold',
    scale: { x: 1.0, y: 1.04, z: 1.0, headScale: 1.0 },
  },
  {
    id: 'halfling',
    name: '.ZIP',
    fileType: '.ZIP',
    defaultQuarter: 'archives',
    tagline: 'Compressed pocket package built for low-profile evasion.',
    lore: 'Tightly archived couriers who duck beneath swinging hammers and carry impossible grit in a compact 0.72× chassis.',
    visualTraits: ['Compact 0.72× height', 'Expressive larger head ratio', 'Strapped hip courier satchel'],
    accent: '#ffba42',
    statBonuses: { agi: 2, end: 2 },
    skinSwatches: [
      { name: 'Rosy Peach', color: '#efc6aa' },
      { name: 'Toasted Amber', color: '#d49a74' },
      { name: 'Chestnut', color: '#9c6244' },
      { name: 'Honey Olive', color: '#d2b282' },
      { name: 'Warm Ivory', color: '#f2ccb2' },
      { name: 'Dark Espresso', color: '#5c3828' },
    ],
    defaultHairColor: '#663a22',
    defaultArmorDye: 'violet',
    defaultTrimGlow: 'gold',
    scale: { x: 0.78, y: 0.72, z: 0.78, headScale: 1.16 },
  },
  {
    id: 'giant',
    name: '.BIN',
    fileType: '.BIN',
    defaultQuarter: 'executables',
    tagline: 'Uncompiled raw binary colossus with crushing shoulder reach.',
    lore: 'Massive raw binaries towering above the Piazza crowds—each armored shoulder slab wide enough to block a colosseum gate.',
    visualTraits: ['Towering 1.32× height', 'Heavy slabbed shoulders & stern brow', 'Bronze forearm war-wraps'],
    accent: '#d8b46a',
    statBonuses: { str: 3, vit: 2 },
    skinSwatches: [
      { name: 'Cold Granite', color: '#9aa8b8' },
      { name: 'Storm Steel', color: '#788ca8' },
      { name: 'Terracotta', color: '#b48066' },
      { name: 'Ice Chromium', color: '#d4dce6' },
      { name: 'Basalt Core', color: '#5a606c' },
      { name: 'Warm Clay', color: '#c49678' },
    ],
    defaultHairColor: '#3a3430',
    defaultArmorDye: 'obsidian',
    defaultTrimGlow: 'flame',
    scale: { x: 1.34, y: 1.32, z: 1.30, headScale: 0.96 },
  },
];

export const SPECIES_BY_ID: Record<SpeciesId, SpeciesDef> = SPECIES_LIST.reduce((acc, s) => {
  acc[s.id] = s;
  return acc;
}, {} as Record<SpeciesId, SpeciesDef>);

/** Resolve 3D visual scale cleanly, including continuous Slim (0.0) -> Heavy (1.0) morph on .PNG. */
export function resolveSpeciesScale(
  species: SpeciesId = 'human',
  elfOrcMorph = 0.2,
): { x: number; y: number; z: number; headScale: number } {
  const base = SPECIES_BY_ID[species]?.scale ?? SPECIES_BY_ID.human.scale;
  if (species !== 'elf') return base;
  const m = Math.max(0, Math.min(1, elfOrcMorph));
  return {
    x: 0.88 + m * 0.34,
    y: 1.03 + m * 0.08,
    z: 0.88 + m * 0.28,
    headScale: 0.98 + m * 0.06,
  };
}

/** Deterministic mix across all 7 file types for ROME-CACHE citizens with quarter flavor weighting. */
export function speciesForSeed(seed: number, quarter?: RaceId): SpeciesId {
  const s = Math.abs(Math.floor(seed));
  const poolByQuarter: Record<RaceId, SpeciesId[]> = {
    executables: ['human', 'giant', 'dragon', 'elf', 'demon', 'cat', 'halfling', 'human', 'giant'],
    archives: ['halfling', 'dragon', 'human', 'elf', 'giant', 'demon', 'cat', 'halfling', 'dragon'],
    media: ['demon', 'elf', 'cat', 'human', 'dragon', 'halfling', 'giant', 'demon', 'elf'],
    scratch: ['cat', 'demon', 'elf', 'halfling', 'human', 'dragon', 'giant', 'cat', 'demon'],
  };
  const pool = quarter ? poolByQuarter[quarter] : SPECIES_LIST.map((sp) => sp.id);
  return pool[s % pool.length];
}
