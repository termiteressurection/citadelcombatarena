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
  { id: 'curved', label: 'RAM CURVE', desc: 'Swept-back Tiefling ram horns' },
  { id: 'crown', label: 'REGAL CROWN', desc: 'Tall twin-forked obsidian spires' },
  { id: 'oni', label: 'ONI BROW', desc: 'Forward-jutting bruiser horns' },
  { id: 'broken', label: 'SHATTERED', desc: 'Battle-snapped asymmetrical horn' },
];

export const SPECIES_LIST: SpeciesDef[] = [
  {
    id: 'human',
    name: 'HUMAN',
    fileType: '.TXT',
    defaultQuarter: 'executables',
    tagline: 'Balanced plains-code gladiator — clean, adaptable, sharp.',
    lore: 'Readable plain-text citizens who keep Cache City’s trade ledgers and gladiator rosters turning without bloated headers.',
    visualTraits: ['Balanced human proportions', 'Classic visor & blade discipline', 'Full hair & dye compatibility'],
    accent: '#48e8ff',
    statBonuses: { str: 1, tec: 1 },
    skinSwatches: [
      { name: 'Porcelain', color: '#f3d4bc' },
      { name: 'Warm Sand', color: '#d8a47f' },
      { name: 'Bronze', color: '#a86b46' },
      { name: 'Espresso', color: '#6b402a' },
      { name: 'Olive', color: '#c7aa82' },
      { name: 'Ashen', color: '#b4aeb8' },
    ],
    defaultHairColor: '#36241d',
    defaultArmorDye: 'cyan',
    defaultTrimGlow: 'gold',
    scale: { x: 1.0, y: 1.0, z: 1.0, headScale: 1.0 },
  },
  {
    id: 'cat',
    name: 'CATFOLK',
    fileType: '.TMP',
    defaultQuarter: 'scratch',
    tagline: 'Razor-reflex feline stalkers with ears & swaying tail.',
    lore: 'Born in volatile Scratch RAM alleys, Catfolk land on their feet, read feints early, and vanish between clock cycles.',
    visualTraits: ['Pointed feline ears', 'Sculpted cat muzzle & nose', 'Articulated swaying tail'],
    accent: '#5cff96',
    statBonuses: { agi: 3 },
    skinSwatches: [
      { name: 'Ginger Tabby', color: '#d98a4a' },
      { name: 'Siamese Cream', color: '#e6d3b3' },
      { name: 'Panther Obsidian', color: '#3b3c4a' },
      { name: 'Lynx Silver', color: '#9ea8b8' },
      { name: 'Sand Dune', color: '#cba66d' },
      { name: 'Cinder Striped', color: '#7a6658' },
    ],
    defaultHairColor: '#c97834',
    defaultArmorDye: 'jade',
    defaultTrimGlow: 'lime',
    scale: { x: 0.93, y: 0.96, z: 0.93, headScale: 1.02 },
  },
  {
    id: 'dragon',
    name: 'DRAGONBORN',
    fileType: '.ISO',
    defaultQuarter: 'archives',
    tagline: 'Scale-armored draconic titans with dorsal plates & tail.',
    lore: 'Forged from cold optical disk archives, Dragonborn carry obsidian crest plates, fierce snouts, and volcanic patience.',
    visualTraits: ['Draconic snout & crest horns', 'Spinal dorsal scale ridge', 'Thick armored dragon tail'],
    accent: '#ff7048',
    statBonuses: { vit: 2, str: 2 },
    skinSwatches: [
      { name: 'Crimson Scale', color: '#a83434' },
      { name: 'Cobalt Scale', color: '#3668a6' },
      { name: 'Obsidian', color: '#323646' },
      { name: 'Gilded Brass', color: '#c4963c' },
      { name: 'Emerald Drake', color: '#3b8456' },
      { name: 'Albino Bone', color: '#dcd6c8' },
    ],
    defaultHairColor: '#8c2222',
    defaultArmorDye: 'crimson',
    defaultTrimGlow: 'ember',
    scale: { x: 1.15, y: 1.12, z: 1.12, headScale: 1.0 },
  },
  {
    id: 'demon',
    name: 'DEMON (TIEFLING)',
    fileType: '.DLL',
    defaultQuarter: 'media',
    tagline: 'Horned Tiefling duelists with 4 selectable horn silhouettes.',
    lore: 'Linked dynamically into every shady arena contract, Demon-kin wear blazing eyes, spade tails, and proudly carved horns.',
    visualTraits: ['4 Horn Styles (Ram, Crown, Oni, Broken)', 'Pointed Tiefling ears & glowing eyes', 'Spade-tipped demon tail'],
    accent: '#ff48b0',
    statBonuses: { tec: 2, str: 1 },
    skinSwatches: [
      { name: 'Hellfire Crimson', color: '#a83644' },
      { name: 'Dusk Violet', color: '#785094' },
      { name: 'Abyssal Indigo', color: '#46588c' },
      { name: 'Charcoal Embers', color: '#423a44' },
      { name: 'Rose Quartz', color: '#c87086' },
      { name: 'Sunbleached Pale', color: '#e6c6b8' },
    ],
    defaultHairColor: '#1e1626',
    defaultArmorDye: 'void',
    defaultTrimGlow: 'magenta',
    scale: { x: 1.0, y: 1.04, z: 1.0, headScale: 1.0 },
  },
  {
    id: 'elf',
    name: 'ELF ↔ ORC SPECTRUM',
    fileType: '.PNG',
    defaultQuarter: 'media',
    tagline: 'Morph smoothly from lithe Wood Elf to tusked War-Orc.',
    lore: 'Uncompressed sprite lineages span two extremes: forest-lithe Wood Elves and iron-jawed Orcs along one continuous morph slider.',
    visualTraits: ['Live Wood Elf ↔ Orc morph slider', 'Pointed ears lengthen or thicken', 'Heavy brow & lower-jaw tusks emerge as Orc'],
    accent: '#8cf05a',
    statBonuses: { agi: 1, str: 1, vit: 1 },
    skinSwatches: [
      { name: 'Woodland Fair', color: '#ead2b6' },
      { name: 'Birch Bark', color: '#cfa880' },
      { name: 'Moss Sage', color: '#8ca874' },
      { name: 'War-Orc Olive', color: '#5d844b' },
      { name: 'Iron Moss', color: '#4a6b4e' },
      { name: 'Moonlit Pale', color: '#d8e0ea' },
    ],
    defaultHairColor: '#2c3d22',
    defaultArmorDye: 'jade',
    defaultTrimGlow: 'gold',
    scale: { x: 1.0, y: 1.04, z: 1.0, headScale: 1.0 },
  },
  {
    id: 'halfling',
    name: 'HALFLING',
    fileType: '.ZIP',
    defaultQuarter: 'archives',
    tagline: 'Compact compressed pocket-fighter built for dodging.',
    lore: 'Tightly zipped Archives couriers who weave underneath heavy halberds and pack absurd courage into a pocket-sized frame.',
    visualTraits: ['Compact 0.72× height', 'Expressive larger head silhouette', 'Signature belt courier pouch'],
    accent: '#ffba42',
    statBonuses: { agi: 2, end: 2 },
    skinSwatches: [
      { name: 'Rosy Hearth', color: '#efc6aa' },
      { name: 'Sun-Tanned', color: '#d49a74' },
      { name: 'Chestnut', color: '#9c6244' },
      { name: 'Honey Olive', color: '#d2b282' },
      { name: 'Freckled Peach', color: '#f2ccb2' },
      { name: 'Dark Roast', color: '#5c3828' },
    ],
    defaultHairColor: '#663a22',
    defaultArmorDye: 'solar',
    defaultTrimGlow: 'gold',
    scale: { x: 0.78, y: 0.72, z: 0.78, headScale: 1.16 },
  },
  {
    id: 'giant',
    name: 'GIANT',
    fileType: '.BIN',
    defaultQuarter: 'executables',
    tagline: 'Towering raw-binary colossus with crushing shoulder reach.',
    lore: 'Massive uncompiled binary titans who loom over ROME-CACHE plazas—each shoulder slab wide enough to shelter a squad.',
    visualTraits: ['Towering 1.32× height', 'Broad heavy shoulder pads & brow', 'Armored bronze forearm wraps'],
    accent: '#d8b46a',
    statBonuses: { str: 3, vit: 2 },
    skinSwatches: [
      { name: 'Granite Frost', color: '#9aa8b8' },
      { name: 'Storm Blue', color: '#788ca8' },
      { name: 'Terracotta Stone', color: '#b48066' },
      { name: 'Glacier Pale', color: '#d4dce6' },
      { name: 'Basalt', color: '#5a606c' },
      { name: 'Warm Clay', color: '#c49678' },
    ],
    defaultHairColor: '#3a3430',
    defaultArmorDye: 'obsidian',
    defaultTrimGlow: 'ember',
    scale: { x: 1.34, y: 1.32, z: 1.30, headScale: 0.96 },
  },
];

export const SPECIES_BY_ID: Record<SpeciesId, SpeciesDef> = SPECIES_LIST.reduce((acc, s) => {
  acc[s.id] = s;
  return acc;
}, {} as Record<SpeciesId, SpeciesDef>);

/** Resolve 3D visual scale cleanly, including continuous Wood Elf (0.0) -> Orc (1.0) morph. */
export function resolveSpeciesScale(
  species: SpeciesId = 'human',
  elfOrcMorph = 0.2,
): { x: number; y: number; z: number; headScale: number } {
  const base = SPECIES_BY_ID[species]?.scale ?? SPECIES_BY_ID.human.scale;
  if (species !== 'elf') return base;
  const m = Math.max(0, Math.min(1, elfOrcMorph));
  return {
    x: 0.88 + m * 0.34, // Wood Elf 0.88 -> Orc 1.22 broad shoulders
    y: 1.03 + m * 0.08, // Wood Elf 1.03 slender -> Orc 1.11 taller hulking frame
    z: 0.88 + m * 0.28, // Wood Elf 0.88 -> Orc 1.16 chest depth
    headScale: 0.98 + m * 0.06,
  };
}

/** Deterministic mix across all 7 species for ROME-CACHE citizens with quarter flavor weighting. */
export function speciesForSeed(seed: number, quarter?: RaceId): SpeciesId {
  const s = Math.abs(Math.floor(seed));
  // Guarantee rich mix across all 7 species while biasing district character flavor slightly
  const poolByQuarter: Record<RaceId, SpeciesId[]> = {
    executables: ['human', 'giant', 'dragon', 'elf', 'demon', 'cat', 'halfling', 'human', 'giant'],
    archives: ['halfling', 'dragon', 'human', 'elf', 'giant', 'demon', 'cat', 'halfling', 'dragon'],
    media: ['demon', 'elf', 'cat', 'human', 'dragon', 'halfling', 'giant', 'demon', 'elf'],
    scratch: ['cat', 'demon', 'elf', 'halfling', 'human', 'dragon', 'giant', 'cat', 'demon'],
  };
  const pool = quarter ? poolByQuarter[quarter] : SPECIES_LIST.map((sp) => sp.id);
  return pool[s % pool.length];
}
