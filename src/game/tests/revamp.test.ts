import { afterEach, describe, expect, it } from 'vitest';
import { getPs1CharGeos } from '../art/ps1Character';
import { MAX_GEAR_TIER, gearUpgradeCost, resolveLoadout } from '../rpg/items';
import { generateFightCards } from '../rpg/quests';
import { streakMultiplierFor, useGame } from '../store';
import { CACHE_CITY_WILDS_MIN_R, CITY_NPC_PER_BUILDING } from '../world/CityArchitecture';
import { createCityPopulation } from '../world/citizens';
import { DERELICT_BOSSES } from '../world/derelictBosses';
import { RACES, quarterAt, raceForFilename } from '../world/races';

const baseline = useGame.getState();
afterEach(() => {
  useGame.setState(baseline, true);
});

describe('BONEYARD Elite Cache City, 4 Races, Gear Upgrades, Cosmetics & Streaks', () => {
  it('defines 4 File-Type races, racial Cache City quarters, 47m buffer, and Derelict Drive sectors', () => {
    expect(CITY_NPC_PER_BUILDING).toBeCloseTo(0.2);
    expect(Object.keys(RACES)).toHaveLength(4);
    expect(raceForFilename('anvil.exe')).toBe('executables');
    expect(raceForFilename('vault.zip')).toBe('archives');
    expect(raceForFilename('track.mp3')).toBe('media');
    expect(raceForFilename('swap.tmp')).toBe('scratch');

    expect(quarterAt(0, 10).shortName).toBe('CACHE PLAZA');
    expect(quarterAt(-80, 80).raceId).toBe('executables');
    expect(quarterAt(-80, -80).raceId).toBe('archives');
    expect(quarterAt(80, 80).raceId).toBe('media');
    expect(quarterAt(80, -80).raceId).toBe('scratch');
    expect(quarterAt(0, 210).shortName).toBe('RING-ROAD BUFFER');
    expect(quarterAt(0, -320).inCity).toBe(false);

    const pop = createCityPopulation();
    expect(new Set(pop.map((n) => n.race)).size).toBe(4);
  });

  it('upgrades weapons & armor Mk.I → Mk.V with Cycles + Shards and scales ResolvedGear', () => {
    const g = resolveLoadout({
      weaponId: 'iron_gladius', offhandId: 'wooden_buckler', helmId: 'leather_cap', bodyId: 'recruit_tunic', capeId: 'none',
    });
    const g5 = resolveLoadout(
      { weaponId: 'iron_gladius', offhandId: 'wooden_buckler', helmId: 'leather_cap', bodyId: 'recruit_tunic', capeId: 'none' },
      { iron_gladius: MAX_GEAR_TIER, recruit_tunic: 3 },
    );
    expect(g5.weaponTier).toBe(5);
    expect(g5.name).toContain('Mk.5');
    expect(g5.dmgMul).toBeGreaterThan(g.dmgMul * 1.4);
    expect(g5.armor.pauldron).toBeGreaterThan(g.armor.pauldron);

    const cost = gearUpgradeCost(0, 1);
    useGame.setState({ denarii: cost.cycles + 20, forgeShards: cost.shards + 1 });
    expect(useGame.getState().upgradeGearItem('iron_gladius')).toBe(true);
    expect(useGame.getState().gearLevels.iron_gladius).toBe(2);
    expect(useGame.getState().forgeShards).toBe(1);
  });

  it('unlocks and equips Atelier dyes, trims, visors, auras, trails, and race presets', () => {
    useGame.setState({ denarii: 1000 });
    expect(useGame.getState().buyOrEquipDye('magenta')).toBe(true);
    expect(useGame.getState().cosmetics.armorDye).toBe('magenta');

    expect(useGame.getState().buyOrEquipTrim('flame')).toBe(true);
    expect(useGame.getState().cosmetics.trimGlow).toBe('flame');

    useGame.getState().setVisorColor('#4dffa0');
    expect(useGame.getState().cosmetics.visorColor).toBe('#4dffa0');

    expect(useGame.getState().buyOrEquipAura('prism_rings')).toBe(true);
    expect(useGame.getState().cosmetics.auraId).toBe('prism_rings');

    expect(useGame.getState().buyOrEquipTrail('prism_chroma')).toBe(true);
    expect(useGame.getState().cosmetics.trailId).toBe('prism_chroma');

    useGame.getState().applyRacePreset('archives');
    expect(useGame.getState().cosmetics.armorDye).toBe('violet');
  });

  it('escalates Push-Your-Luck Colosseum Streaks and banks or loses escrow pots cleanly', () => {
    expect(streakMultiplierFor(1)).toBe(1.0);
    expect(streakMultiplierFor(2)).toBe(1.5);
    expect(streakMultiplierFor(3)).toBe(2.2);

    const cards = generateFightCards(1, 0, 'cache_city');
    useGame.setState({ denarii: 100, forgeShards: 0 });
    useGame.getState().startStreakRound(cards[1], 2, 0.72);
    expect(useGame.getState().streakCount).toBe(2);
    expect(useGame.getState().streakCarryHpRatio).toBeCloseTo(0.72);

    const r2 = useGame.getState().settleBout({
      victory: true, kills: 1, parries: 1, armorsBroken: 0, limbsSevered: 0, usedFlask: false,
      weaponFamily: 'gladius', card: cards[1],
    });
    expect(r2.escrowedInStreak).toBe(true);
    expect(useGame.getState().denarii).toBe(100); // still in escrow until cashOutStreak
    expect(useGame.getState().streakPotCycles).toBe(r2.denariiDelta);

    useGame.getState().startStreakRound(cards[2], 3, 0.65);
    useGame.getState().settleBout({
      victory: true, kills: 2, parries: 1, armorsBroken: 1, limbsSevered: 1, usedFlask: false,
      weaponFamily: 'gladius', card: cards[2],
    });
    expect(useGame.getState().ownedAuras).toContain('sovereign_crown');

    const banked = useGame.getState().cashOutStreak();
    expect(banked.cycles).toBeGreaterThan(r2.denariiDelta);
    expect(useGame.getState().denarii).toBe(100 + banked.cycles);
    expect(useGame.getState().streakCount).toBe(0);
  });

  it('places all 4 Derelict Drive Wild Bosses outside the Cache City buffer and unlocks their Aura + Trail', () => {
    expect(DERELICT_BOSSES).toHaveLength(4);
    for (const b of DERELICT_BOSSES) {
      expect(Math.hypot(b.x, b.z)).toBeGreaterThanOrEqual(CACHE_CITY_WILDS_MIN_R);
    }

    const boss = DERELICT_BOSSES[0];
    useGame.setState({ forgeShards: 0, defeatedWildBosses: [] });
    expect(useGame.getState().startWildBossBout(boss.id)).toBe(true);
    const out = useGame.getState().settleBout({
      victory: true, kills: 1, parries: 2, armorsBroken: 1, limbsSevered: 0, usedFlask: false,
      weaponFamily: 'gladius', card: useGame.getState().selectedCard,
    });
    expect(out.shardsDelta).toBe(boss.rewardShards);
    expect(out.unlockedCosmeticNote).toContain('UNLOCKED AURA');
    expect(useGame.getState().defeatedWildBosses).toContain(boss.id);
    expect(useGame.getState().ownedAuras).toContain(boss.unlockAura);
    expect(useGame.getState().ownedTrails).toContain(boss.unlockTrail);
  });

  it('builds authentic 1998 PS1 sculpted character geometry with finite vertices and UVs', () => {
    const geos = getPs1CharGeos();
    const parts = [
      geos.head, geos.torso, geos.pelvis, geos.coatSkirt,
      geos.thigh, geos.shinBoot, geos.upperArm, geos.forearmHand,
      geos.hood, geos.hairSpikes, geos.highCollar, geos.shoulderMantle,
      geos.capeSeg, geos.crowdWalker, geos.crowdTrim,
    ];
    for (const g of parts) {
      const pos = g.getAttribute('position');
      const uv = g.getAttribute('uv');
      expect(pos.count).toBeGreaterThanOrEqual(6);
      expect(uv.count).toBe(pos.count);
      for (let i = 0; i < pos.count; i++) {
        expect(Number.isFinite(pos.getX(i))).toBe(true);
        expect(Number.isFinite(pos.getY(i))).toBe(true);
        expect(Number.isFinite(pos.getZ(i))).toBe(true);
      }
    }
  });
});
