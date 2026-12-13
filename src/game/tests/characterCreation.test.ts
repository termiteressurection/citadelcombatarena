import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  ACCESSORY_STYLES, BOOT_STYLES, BOTTOM_STYLES, buildInitialDraft, FACE_PRESETS,
  formatFullFilename, HAIR_STYLES, TOP_STYLES,
} from '../rpg/characterCreation';
import { DEMON_HORN_STYLES, resolveSpeciesScale, SPECIES_LIST } from '../rpg/species';
import { loadSave, useGame } from '../store';

const baseline = useGame.getState();

afterEach(() => {
  useGame.setState(baseline, true);
  vi.unstubAllGlobals();
});

function mockStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => data.set(key, value),
  });
  return data;
}

describe('new gladiator introduction', () => {
  it('creates and reloads a character with selected stats, gear and appearance', () => {
    mockStorage();
    useGame.setState({ introCompleted: false });
    const draft = {
      ...buildInitialDraft('ghost_tmp'),
      handleBase: 'Nova',
      skinColor: '#8a5a3c',
      hairKind: 'ponytail' as const,
      armorDye: 'magenta',
      trimGlow: 'flame',
    };
    useGame.getState().completeCharacterCreation(draft);
    const saved = loadSave();
    expect(saved.introCompleted).toBe(true);
    expect(saved.playerHandle).toBe('NOVA.COR');
    expect(saved.corruptedShell).toBe(true);
    expect(saved.stats.tec).toBe(4);
    expect(saved.loadout.weaponId).toBe('iron_trident');
    expect(saved.loadout.offhandId).toBe('gladiator_net');
    expect(saved.ownedWeapons).toContain('iron_trident');
    expect(saved.ownedDyes).toContain('magenta');
    expect(saved.cosmetics).toMatchObject({ skinColor: '#8a5a3c', hairKind: 'ponytail', armorDye: 'magenta', trimGlow: 'flame' });
  });

  it('caps starter attribute points to 3 even if more are passed in draft', () => {
    mockStorage();
    const draft = buildInitialDraft('custom');
    draft.allocated = { vit: 5, str: 5, agi: 5, end: 5, tec: 5 };
    useGame.getState().completeCharacterCreation(draft);
    const st = useGame.getState();
    const total = st.stats.vit + st.stats.str + st.stats.agi + st.stats.end + st.stats.tec;
    expect(total).toBe(5 + 1 + 3); // 5 base + 1 racial + 3 free points
  });

  it('keeps older saves in the game and sends a fresh save to the creator', () => {
    mockStorage({ 'boneyard.save.v3': JSON.stringify({ day: 8, denarii: 420 }) });
    expect(loadSave()).toMatchObject({ introCompleted: true, day: 8, denarii: 420 });
    mockStorage();
    expect(loadSave().introCompleted).toBe(false);
  });

  it('persists 7 fantasy species, Tiefling horn styles, and Elf-Orc morph spectrum', () => {
    mockStorage();
    expect(SPECIES_LIST).toHaveLength(7);
    expect(DEMON_HORN_STYLES).toHaveLength(4);

    // Save Demon with 'crown' horns
    const demonDraft = {
      ...buildInitialDraft('custom'),
      species: 'demon' as const,
      demonHorns: 'crown' as const,
      race: 'media' as const,
      handleBase: 'AZAZEL',
    };
    useGame.getState().completeCharacterCreation(demonDraft);
    const savedDemon = loadSave();
    expect(savedDemon.playerSpecies).toBe('demon');
    expect(savedDemon.playerHandle).toBe('AZAZEL.DLL');
    expect(savedDemon.cosmetics.demonHorns).toBe('crown');

    // Save Elf morphed all the way to Orc (1.0)
    const orcDraft = {
      ...buildInitialDraft('custom'),
      species: 'elf' as const,
      elfOrcMorph: 1.0,
      race: 'executables' as const,
      handleBase: 'GRISHNAK',
    };
    useGame.getState().completeCharacterCreation(orcDraft);
    const savedOrc = loadSave();
    expect(savedOrc.playerSpecies).toBe('elf');
    expect(savedOrc.cosmetics.elfOrcMorph).toBe(1.0);
    expect(formatFullFilename('GRISHNAK', 'executables', false, 'dragon')).toBe('GRISHNAK.ISO');

    const woodElfScale = resolveSpeciesScale('elf', 0.0);
    const orcScale = resolveSpeciesScale('elf', 1.0);
    expect(orcScale.x).toBeGreaterThan(woodElfScale.x);
    expect(orcScale.y).toBeGreaterThan(woodElfScale.y);
  });

  it('uses pure file-type naming with zero fantasy labels and persists Morrowind wardrobe & face presets', () => {
    mockStorage();
    const fantasyWords = /(human|catfolk|dragon|demon|tiefling|elf|orc|halfling|giant|oni|drake|hellfire)/i;
    for (const sp of SPECIES_LIST) {
      expect(sp.name.startsWith('.')).toBe(true);
      expect(sp.name).toBe(sp.fileType);
      expect(sp.tagline).not.toMatch(fantasyWords);
      expect(sp.lore).not.toMatch(fantasyWords);
      for (const tr of sp.visualTraits) expect(tr).not.toMatch(fantasyWords);
    }

    expect(FACE_PRESETS).toHaveLength(6);
    expect(HAIR_STYLES).toHaveLength(8);
    expect(TOP_STYLES).toHaveLength(6);
    expect(BOTTOM_STYLES).toHaveLength(5);
    expect(BOOT_STYLES).toHaveLength(4);
    expect(ACCESSORY_STYLES).toHaveLength(5);

    const styledDraft = {
      ...buildInitialDraft('custom'),
      facePreset: 'circuit' as const,
      hairKind: 'mohawk' as const,
      topStyle: 'trench' as const,
      bottomStyle: 'kilt' as const,
      bootStyle: 'hightops' as const,
      bootColor: '#6b222a',
      accessoryStyle: 'bandolier' as const,
      handleBase: 'WARDROBE_01',
    };
    useGame.getState().completeCharacterCreation(styledDraft);
    const saved = loadSave();
    expect(saved.cosmetics).toMatchObject({
      facePreset: 'circuit',
      hairKind: 'mohawk',
      topStyle: 'trench',
      bottomStyle: 'kilt',
      bootStyle: 'hightops',
      bootColor: '#6b222a',
      accessoryStyle: 'bandolier',
    });
  });
});
