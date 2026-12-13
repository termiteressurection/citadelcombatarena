import { afterEach, describe, expect, it } from 'vitest';
import { getPs1CharGeos } from '../art/ps1Character';
import { RACE_BODY_PROPORTIONS } from '../Gladiator';
import { MAX_GEAR_TIER, gearUpgradeCost, resolveLoadout } from '../rpg/items';
import { buildInitialDraft } from '../rpg/characterCreation';
import { resolveSpeciesScale, SPECIES_LIST } from '../rpg/species';
import { generateFightCards } from '../rpg/quests';
import { loadSave, streakMultiplierFor, useGame } from '../store';
import {
  CACHE_CITY_BUILDING_BOXES, CACHE_CITY_BUILDING_CIRCLES, CACHE_CITY_DENSE_BUILDINGS,
  CACHE_CITY_WILDS_MIN_R, CITY_NPC_PER_BUILDING,
} from '../world/CityArchitecture';
import { isFree, isFreeOfBoxes, resolveBoxes } from '../world/colliders';
import { createCityPopulation, greetNpc } from '../world/citizens';
import { DERELICT_BOSSES } from '../world/derelictBosses';
import { BOUNDS, PLAYER_START, STATIONS } from '../world/layout';
import { RACES, quarterAt, raceForFilename } from '../world/races';
import {
  AURELIAN_WALL_SEGMENTS, CIRCUS_MAXIMUS, PIAZZA_NAVONA, PORTA_GATES, isInsideRomanOpenSpace, tiberXAt,
} from '../world/RomanLandmarks';
import { PROPERTY_SLOTS, WORLD_BOUNDS } from '../world/universe';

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
      geos.thigh, geos.shinTrouser, geos.boot, geos.shinBoot,
      geos.upperArm, geos.forearmSleeve, geos.hand, geos.forearmHand,
      geos.hairCrop, geos.hairPonytail, geos.hood, geos.hairSpikes,
      geos.highCollar, geos.shoulderMantle,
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

  it('generates solid AABB & circle colliders for all 220 Cache City buildings while keeping stations and gates clear', () => {
    expect(CACHE_CITY_DENSE_BUILDINGS).toHaveLength(196);
    expect(CACHE_CITY_BUILDING_BOXES.length + CACHE_CITY_BUILDING_CIRCLES.length).toBeGreaterThanOrEqual(220);

    const wallBox = [{ minX: -5, maxX: 5, minZ: -5, maxZ: 5 }];
    const edgePt = { x: 5.2, z: 0 };
    expect(resolveBoxes(edgePt, 0.55, wallBox)).toBe(true);
    expect(edgePt.x).toBeCloseTo(5.55);

    const insidePt = { x: 3.8, z: 0 };
    expect(resolveBoxes(insidePt, 0.55, wallBox)).toBe(true);
    expect(insidePt.x).toBeCloseTo(5.55);

    expect(isFreeOfBoxes(PLAYER_START.x, PLAYER_START.z, 0.55, CACHE_CITY_BUILDING_BOXES)).toBe(true);
    expect(isFree(PLAYER_START.x, PLAYER_START.z, 0.55, CACHE_CITY_BUILDING_CIRCLES, BOUNDS)).toBe(true);
    expect(isFreeOfBoxes(0, -54, 0.55, CACHE_CITY_BUILDING_BOXES)).toBe(true);
    expect(isFree(0, -54, 0.55, CACHE_CITY_BUILDING_CIRCLES, BOUNDS)).toBe(true);

    for (const s of STATIONS) {
      expect(isFreeOfBoxes(s.pos[0], s.pos[1], 0.55, CACHE_CITY_BUILDING_BOXES)).toBe(true);
      expect(isFree(s.pos[0], s.pos[1], 0.55, CACHE_CITY_BUILDING_CIRCLES, BOUNDS)).toBe(true);
    }

    for (const lot of PROPERTY_SLOTS.filter((p) => p.settlementId === 'cache_city')) {
      const approachDir = lot.signX >= lot.x ? 1.5 : -1.5;
      expect(isFreeOfBoxes(lot.signX + approachDir, lot.signZ, 0.55, CACHE_CITY_BUILDING_BOXES)).toBe(true);
      expect(isFree(lot.signX + approachDir, lot.signZ, 0.55, CACHE_CITY_BUILDING_CIRCLES, WORLD_BOUNDS)).toBe(true);
    }
  });

  it('carves ROME-CACHE landmarks cleanly (Tiber, Piazza Navona, Circus Maximus, Via Appia & solid Aurelian Gates)', () => {
    for (const b of CACHE_CITY_DENSE_BUILDINGS) {
      expect(isInsideRomanOpenSpace(b.x, b.z)).toBe(false);
    }

    // Track ovals & diagonal Via Appia stay completely clear of buildings (stay clear of central obelisk/spina pillars)
    expect(isFreeOfBoxes(PIAZZA_NAVONA.x + 12, PIAZZA_NAVONA.z, 0.55, CACHE_CITY_BUILDING_BOXES)).toBe(true);
    expect(isFreeOfBoxes(CIRCUS_MAXIMUS.x + 8, CIRCUS_MAXIMUS.z, 0.55, CACHE_CITY_BUILDING_BOXES)).toBe(true);
    expect(isFreeOfBoxes(tiberXAt(0), 0, 0.55, CACHE_CITY_BUILDING_BOXES)).toBe(true);
    expect(isFreeOfBoxes(90, 90, 0.55, CACHE_CITY_BUILDING_BOXES)).toBe(true);

    // All 4 Cardinal Porta Gates are driveable on foot and on Light-Cycle
    for (const gate of PORTA_GATES) {
      expect(isFree(gate.x, gate.z, 0.92, CACHE_CITY_BUILDING_CIRCLES, WORLD_BOUNDS)).toBe(true);
      expect(isFreeOfBoxes(gate.x, gate.z, 0.92, CACHE_CITY_BUILDING_BOXES)).toBe(true);
    }

    // Aurelian Wall segments physically block off-gate coordinates
    expect(AURELIAN_WALL_SEGMENTS.length).toBeGreaterThanOrEqual(36);
    const seg = AURELIAN_WALL_SEGMENTS[0];
    expect(isFree(seg.x, seg.z, 0.55, CACHE_CITY_BUILDING_CIRCLES, WORLD_BOUNDS)).toBe(false);
  });

  it('boots fresh saves into DOS2 Character Creation, commits Origin/Race/Stats/Tags, and unlocks tag dialogue', () => {
    expect(loadSave().introCompleted).toBe(false);

    const draft = buildInitialDraft('aurelia_zip');
    draft.corruptedShell = true;
    draft.allocated = { vit: 1, str: 0, agi: 1, end: 1, tec: 0 };

    useGame.getState().completeCharacterCreation(draft);
    const st = useGame.getState();
    expect(st.introCompleted).toBe(true);
    expect(st.playerOriginId).toBe('aurelia_zip');
    expect(st.playerHandle).toBe('AURELIA.COR');
    expect(st.playerRace).toBe('archives');
    expect(st.corruptedShell).toBe(true);
    expect(st.playerTags).toEqual(['noble', 'scholar']);
    expect(st.playerInstrument).toBe('glass_chime');
    expect(st.stats.vit).toBe(3); // base 1 + Archives racial +1 + allocated 1
    expect(st.loadout.weaponId).toBe('iron_gladius');
    expect(st.loadout.offhandId).toBe('wooden_buckler');

    const pop = createCityPopulation();
    const archiveNpc = pop.find((n) => n.role === 'citizen' && n.race === 'archives')!;
    archiveNpc.greeted = false;
    archiveNpc.mood = 'calm';
    const tagOut = greetNpc(archiveNpc, 0, 0.5, ['noble']);
    expect(tagOut.bark).toContain('[NOBLE]');
    expect(tagOut.cyclesDelta).toBeGreaterThan(0);

    st.reopenCharacterCreator();
    expect(useGame.getState().introCompleted).toBe(false);
  });

  it('defines distinct 3D body silhouettes across all 4 File-Type Races', () => {
    expect(RACE_BODY_PROPORTIONS.archives.y).toBeLessThan(RACE_BODY_PROPORTIONS.scratch.y);
    expect(RACE_BODY_PROPORTIONS.scratch.y).toBeLessThan(RACE_BODY_PROPORTIONS.executables.y);
    expect(RACE_BODY_PROPORTIONS.executables.y).toBeLessThan(RACE_BODY_PROPORTIONS.media.y);
    expect(RACE_BODY_PROPORTIONS.executables.x).toBeGreaterThan(RACE_BODY_PROPORTIONS.media.x);
  });

  it('populates ROME-CACHE with all 7 file types and builds sculpted 8-hairstyle & wardrobe PS1 meshes', () => {
    expect(SPECIES_LIST).toHaveLength(7);
    expect(resolveSpeciesScale('halfling').y).toBeLessThan(resolveSpeciesScale('human').y);
    expect(resolveSpeciesScale('human').y).toBeLessThan(resolveSpeciesScale('giant').y);
    expect(resolveSpeciesScale('halfling').headScale).toBeGreaterThan(resolveSpeciesScale('human').headScale);

    const pop = createCityPopulation();
    const speciesSeen = new Set(pop.map((n) => n.species));
    expect(speciesSeen.size).toBe(7);

    const geos = getPs1CharGeos();
    for (const k of ['hairBob', 'hairLong', 'hairMohawk', 'hairDreads', 'trenchSkirt', 'kiltSkirt', 'cargoThigh', 'cargoShin', 'hightopBoot'] as const) {
      expect(geos[k].getAttribute('position').count).toBeGreaterThan(12);
    }
  });
});
