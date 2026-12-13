import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildInitialDraft } from '../rpg/characterCreation';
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
    useGame.setState({ characterCreated: false });
    const draft = { ...buildInitialDraft('ghost_tmp'), handleBase: 'Nova', skinColor: '#8a5a3c', hairKind: 'ponytail' as const, armorDye: 'magenta', trimGlow: 'flame' };
    expect(useGame.getState().createCharacter(draft)).toBe(true);
    const saved = loadSave();
    expect(saved.characterCreated).toBe(true);
    expect(saved.characterName).toBe('NOVA.COR');
    expect(saved.stats.tec).toBe(4);
    expect(saved.loadout.weaponId).toBe('iron_trident');
    expect(saved.loadout.offhandId).toBe('gladiator_net');
    expect(saved.ownedWeapons).toContain('iron_trident');
    expect(saved.ownedDyes).toContain('magenta');
    expect(saved.cosmetics).toMatchObject({ skinColor: '#8a5a3c', hairKind: 'ponytail', armorDye: 'magenta', trimGlow: 'flame' });
    expect(useGame.getState().createCharacter(draft)).toBe(false);
  });

  it('rejects invalid attribute allocations without writing a save', () => {
    const storage = mockStorage();
    useGame.setState({ characterCreated: false });
    const draft = buildInitialDraft('custom');
    draft.allocated.vit += 1;
    expect(useGame.getState().createCharacter(draft)).toBe(false);
    expect(storage.size).toBe(0);
  });

  it('keeps older saves in the game and sends a fresh save to the creator', () => {
    mockStorage({ 'boneyard.save.v3': JSON.stringify({ day: 8, denarii: 420 }) });
    expect(loadSave()).toMatchObject({ characterCreated: true, day: 8, denarii: 420 });
    mockStorage();
    expect(loadSave().characterCreated).toBe(false);
  });
});