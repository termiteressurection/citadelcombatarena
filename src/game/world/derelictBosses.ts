import type { StyleId } from '../arena/styles';
import type { AuraId, TrailId } from '../rpg/cosmetics';
import type { FightCard } from '../rpg/quests';
import type { RaceId } from './races';
import { compassBearing } from './universe';

export interface DerelictBossDef {
  id: string;
  name: string;
  sectorName: string;
  raceId: RaceId;
  style: StyleId;
  color: string;
  x: number;
  z: number;
  rewardCycles: number;
  rewardShards: number;
  rewardXp: number;
  rewardSignal: number;
  unlockAura: AuraId;
  unlockTrail: TrailId;
  lore: string;
}

export const DERELICT_BOSSES: DerelictBossDef[] = [
  {
    id: 'clock_breaker',
    name: 'CLOCK_BREAKER.EXE',
    sectorName: 'OVERCLOCK GRAVEYARD',
    raceId: 'executables',
    style: 'executioner',
    color: '#ff8a3d',
    x: 0,
    z: -360,
    rewardCycles: 240,
    rewardShards: 5,
    rewardXp: 180,
    rewardSignal: 85,
    unlockAura: 'ember_spark',
    unlockTrail: 'forge_ember',
    lore: 'An overclocked 1999 arena champion whose thermal limiter melted past the northern Ring-Road.',
  },
  {
    id: 'zip_hydra',
    name: 'ZIP_HYDRA.RAR',
    sectorName: 'COLD PARTITION RUINS',
    raceId: 'archives',
    style: 'murmillo',
    color: '#ffc95c',
    x: -380,
    z: 0,
    rewardCycles: 250,
    rewardShards: 5,
    rewardXp: 190,
    rewardSignal: 90,
    unlockAura: 'vault_halo',
    unlockTrail: 'vault_gold',
    lore: 'Three encrypted backup knights compressed into one armored chassis guarding western sectors.',
  },
  {
    id: 'pixel_wraith',
    name: 'PIXEL_WRAITH.MOV',
    sectorName: 'CHROMA BUFFER GLADE',
    raceId: 'media',
    style: 'dimachaerus',
    color: '#ff4fd8',
    x: 380,
    z: 0,
    rewardCycles: 260,
    rewardShards: 5,
    rewardXp: 200,
    rewardSignal: 95,
    unlockAura: 'prism_rings',
    unlockTrail: 'prism_chroma',
    lore: 'A high-framerate duelist loop stitched out of corrupted camcorder tape in the Neon Glades.',
  },
  {
    id: 'orphan_root',
    name: 'ORPHAN_ROOT.TMP',
    sectorName: 'DEAD-LINK SCRAP WASTES',
    raceId: 'scratch',
    style: 'retiarius',
    color: '#4dffa0',
    x: 0,
    z: 380,
    rewardCycles: 280,
    rewardShards: 6,
    rewardXp: 220,
    rewardSignal: 105,
    unlockAura: 'glitch_orbit',
    unlockTrail: 'scratch_glitch',
    lore: 'A rogue un-deleted system trident hunter stalking the southern wastelands past the buffer.',
  },
];

export function nearestDerelictBoss(
  x: number,
  z: number,
  defeatedIds: string[],
  maxDist = Infinity,
): { boss: DerelictBossDef; dist: number; bearing: string; defeated: boolean } | null {
  let best: { boss: DerelictBossDef; dist: number; bearing: string; defeated: boolean } | null = null;
  const done = new Set(defeatedIds);
  for (const boss of DERELICT_BOSSES) {
    const dx = boss.x - x;
    const dz = boss.z - z;
    const d = Math.hypot(dx, dz);
    if (d <= maxDist && (!best || d < best.dist)) {
      best = {
        boss,
        dist: Math.round(d),
        bearing: compassBearing(dx, dz),
        defeated: done.has(boss.id),
      };
    }
  }
  return best;
}

export function createDerelictBossFightCard(boss: DerelictBossDef): FightCard {
  return {
    id: `wild_boss_${boss.id}`,
    tier: 3,
    title: `WILD BOUNTY · ${boss.name}`,
    subtitle: `${boss.sectorName} · Unlocks Cosmic Aura + Trail`,
    reqFame: 0,
    denarii: boss.rewardCycles,
    fame: boss.rewardSignal,
    xp: boss.rewardXp,
    enemies: [
      {
        name: boss.name,
        kind: 'champion',
        style: boss.style,
      },
    ],
  };
}
