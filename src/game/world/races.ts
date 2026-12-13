export type RaceId = 'executables' | 'archives' | 'media' | 'scratch';

export interface RaceDef {
  id: RaceId;
  name: string;
  extensions: string;
  archetype: string;
  quarterName: string;
  quarterDir: string;
  primary: string;
  secondary: string;
  lore: string;
  visualDesc: string;
  setBonusNote: string;
  greetLines: string[];
  fameGreetLines: string[];
  provokeLines: string[];
  rumorLines: string[];
}

export const RACES: Record<RaceId, RaceDef> = {
  executables: {
    id: 'executables',
    name: 'THE EXECUTABLES',
    extensions: '.EXE · .BIN · .ELF',
    archetype: 'Iron Legionnaires (Orc / Nord Energy)',
    quarterName: 'THE STACK FORGE',
    quarterDir: 'SW QUARTER',
    primary: '#ff8a3d',
    secondary: '#ff4f6d',
    lore: 'Forged in the white-hot clock-ticks of the 1999 CPU, Executables worship motion and impact. To sit idle on disk is dishonor; to shatter in the Purge Grid is eternal runtime. Most suspect the player is a stripped, unencrypted combat binary.',
    visualDesc: 'Broad silhouettes, horned crests, spiked forge-plate, molten amber & crimson traces.',
    setBonusNote: 'Heavy Armor & Warhammers shine here — Stack Forge upgrades push weapons to Mk.V.',
    greetLines: [
      'Clean compile, rookie. Weird header though—let us see if your frame holds in the Pit.',
      'No bloated libraries, just cold edge and footwork. The Stack Forge respects that.',
      'Hit the anvil before the Purge Bell rings. Un-upgraded blades crack on Tier 3 steel.',
      'Your stride carries real voltage. Stay loud on the sand.',
    ],
    fameGreetLines: [
      'Champion! The Stack Forge anvils ring in your thread name tonight!',
      'Every fresh .exe in the barracks copies your guard stance now.',
    ],
    provokeLines: [
      'Bold talk from an unverified script! Draw steel!',
      'Calling out a Legionnaire in the Forge Quarter?! Test your frame!',
    ],
    rumorLines: [
      'CLOCK_BREAKER.EXE went feral out past the northern Ring-Road—its hammer shakes the Overclock Graveyard.',
      'Win two bouts back-to-back without cashing out and the Forge masters double your Shard cut.',
    ],
  },
  archives: {
    id: 'archives',
    name: 'THE ARCHIVES',
    extensions: '.ZIP · .RAR · .BAK',
    archetype: 'Vault-Barons (Dwarf / Imperial Energy)',
    quarterName: 'THE VAULT BAZAAR',
    quarterDir: 'NW QUARTER',
    primary: '#ffc95c',
    secondary: '#a78bfa',
    lore: 'Self-proclaimed aristocrats who remember the mythic "Before-Sleep"—when the CRT monitor still lit the sky—because they compressed it inside their own armored shells. They bankroll the Purge Grid and hoard rare Forge Shards.',
    visualDesc: 'Layered bronze cuirasses, caged imperial helms, heavy gilded mantles, lock-sigil gold.',
    setBonusNote: 'Gilded Vault armor & Scutum towers grant top poise against heavy launchers.',
    greetLines: [
      'Walking around completely uncompressed? Zero checksum?! Astonishing. Take a modest stipend.',
      'The Vault Bazaar measures worth in hard Shards and surviving rounds. Never fold early.',
      'We kept the old 1999 sky inside a lossless vault. Someday we might even unzip it.',
      'Polish that brass shield at the Armory—a tarnished shell fetches zero crowd favor.',
    ],
    fameGreetLines: [
      'Even the oldest Vault-Barons unseal their checksums when you enter the Plaza.',
      'Your Signal rating is trading at three times base clock inside the Bazaar!',
    ],
    provokeLines: [
      'Unhand that purse, vagrant packet! SysWatch logs everything!',
      'You dare audit a Vault-Baron without root clearance?!',
    ],
    rumorLines: [
      'ZIP_HYDRA.RAR locked down the western Cold Partition Ruins—crack it for the Vault Halo.',
      'Archives love fighters who Double Down. Walk out after Round 3 and the odds sing.',
    ],
  },
  media: {
    id: 'media',
    name: 'THE MEDIA-BORN',
    extensions: '.PNG · .MP3 · .WAV · .MOV',
    archetype: 'Prism Aristocrats (High Elf / Bard Energy)',
    quarterName: 'THE NEON PROMENADE',
    quarterDir: 'SE QUARTER',
    primary: '#ff4fd8',
    secondary: '#3ff0ff',
    lore: 'Born from forgotten vacation photos, ripped mixtapes, and dusty camcorder clips, the Media-Born genuinely believe the human bought the PC solely to render them. They flood the Colosseum stands and shower stylish duelists with bonus Cycles.',
    visualDesc: 'Sleek high-contrast silhouettes, fluttering prism scarves, electric magenta & cyan hard-light.',
    setBonusNote: 'Visit the Prism Atelier [C] to remix dyes, visors, trims, weapon trails, and Halo Auras.',
    greetLines: [
      'Darling, if you win tonight without a Prism Trail equipped, do not expect an encore.',
      'I was a four-minute beach track once. Now the whole Neon Promenade dances to my BPM!',
      'Hit a parry in gold light and watch our stands erupt—style pays better than brute force.',
      'That visor glow suits your frame. Try the Atelier if you want real high-fashion menace.',
    ],
    fameGreetLines: [
      'Headline icon! Half the billboards on the Promenade are looping your last finisher!',
      'Front-row Media-Born are throwing extra Cycles just to catch your blade trail!',
    ],
    provokeLines: [
      'Low-bitrate brute! Guard your pixels!',
      'Ruining my palette in public?! En garde, dead pixel!',
    ],
    rumorLines: [
      'PIXEL_WRAITH.MOV haunts the eastern Chroma Glade—defeat it to claim the Prism Rings aura.',
      'Push Crowd Favor past 75% in the Arena and the stands rain bonus Forge Shards on Victory.',
    ],
  },
  scratch: {
    id: 'scratch',
    name: 'THE SCRATCH-KIN',
    extensions: '.TMP · .LOG · .TXT · .SYS',
    archetype: 'Ghost-Runners (Khajiit / Ranger Energy)',
    quarterName: 'THE SWAP-ALLEYS',
    quarterDir: 'NE QUARTER',
    primary: '#4dffa0',
    secondary: '#2ee6c5',
    lore: 'Witty street-runners originally flagged for deletion on next reboot—except the human never rebooted. Outlasting their expiration turned them fearless. They race Light-Cycles around the Ring-Road and smuggle ancient Shards out of the Derelict Drive.',
    visualDesc: 'Lean cyber-stalker builds, hooded visors, emerald circuit trims, drift-ready mantles.',
    setBonusNote: 'Twin Sicas, Light-Cycles [V], and Derelict Drive scavenging belong to the Scratch-Kin.',
    greetLines: [
      'Keep your clock-speed low and your tanks full. The Ring-Road buffer separates order from magic.',
      'Supposed to vanish in 2003. Still here, still trading rumors for spare clock-cycles.',
      'Summit a wild Memory Echo past the buffer and bring those Forge Shards straight back to smithy.',
      'Funny thing about you, rookie—no creation timestamp anywhere in your header. Like a ghost.',
    ],
    fameGreetLines: [
      'Every Scratch-Kin scout bets heavy on your streak tonight. Do not make liars of us!',
      'We engraved your handle onto the northeast Ring-Road pylon!',
    ],
    provokeLines: [
      'Catch smoke, heavy-frame! Nobody cages a .tmp!',
      'You want a street scuffle in the Swap-Alleys? Wrong alley!',
    ],
    rumorLines: [
      'ORPHAN_ROOT.TMP guards the southern Dead-Link Wastes—cut its cables for the Glitch Orbit aura.',
      'Use [V] Light-Cycle and hold [SPACE] to power-drift clean across the 47m City Buffer.',
    ],
  },
};

export const RACE_LIST: RaceDef[] = [
  RACES.executables,
  RACES.archives,
  RACES.media,
  RACES.scratch,
];

const RACE_BY_EXT: [RegExp, RaceId][] = [
  [/\.(exe|bin|elf|dll|sec)$/i, 'executables'],
  [/\.(zip|rar|bak|dat|pdf|rom|sav)$/i, 'archives'],
  [/\.(png|jpg|mp3|wav|mov|css)$/i, 'media'],
  [/\.(tmp|log|txt|sys|json|py|cor|err|bad)$/i, 'scratch'],
];

export function raceForFilename(filename: string): RaceId {
  for (const [re, race] of RACE_BY_EXT) {
    if (re.test(filename)) return race;
  }
  return 'scratch';
}

export interface QuarterInfo {
  inCity: boolean;
  label: string;
  shortName: string;
  raceId: RaceId | null;
  color: string;
}

/** Resolves Cache City's 4 racial quarters, the clean Ring-Road Buffer, or the 4 Derelict Drive sectors. */
export function quarterAt(x: number, z: number): QuarterInfo {
  const r = Math.hypot(x, z);
  if (r < 28) {
    return {
      inCity: true,
      label: 'CACHE CITY · CENTRAL PLAZA',
      shortName: 'CACHE PLAZA',
      raceId: null,
      color: '#3ff0ff',
    };
  }
  if (r <= 195) {
    if (x < 0 && z >= 0) {
      const race = RACES.executables;
      return { inCity: true, label: `CACHE CITY · ${race.quarterName}`, shortName: race.quarterName, raceId: race.id, color: race.primary };
    }
    if (x < 0 && z < 0) {
      const race = RACES.archives;
      return { inCity: true, label: `CACHE CITY · ${race.quarterName}`, shortName: race.quarterName, raceId: race.id, color: race.primary };
    }
    if (x >= 0 && z >= 0) {
      const race = RACES.media;
      return { inCity: true, label: `CACHE CITY · ${race.quarterName}`, shortName: race.quarterName, raceId: race.id, color: race.primary };
    }
    const race = RACES.scratch;
    return { inCity: true, label: `CACHE CITY · ${race.quarterName}`, shortName: race.quarterName, raceId: race.id, color: race.primary };
  }
  if (r < 232) {
    return {
      inCity: true,
      label: 'CACHE CITY · RING-ROAD BUFFER',
      shortName: 'RING-ROAD BUFFER',
      raceId: null,
      color: '#ffd866',
    };
  }
  if (Math.abs(z) >= Math.abs(x)) {
    if (z < 0) {
      return { inCity: false, label: 'DERELICT DRIVE · OVERCLOCK GRAVEYARD', shortName: 'OVERCLOCK GRAVEYARD', raceId: 'executables', color: '#ff8a3d' };
    }
    return { inCity: false, label: 'DERELICT DRIVE · DEAD-LINK SCRAP WASTES', shortName: 'DEAD-LINK WASTES', raceId: 'scratch', color: '#4dffa0' };
  }
  if (x < 0) {
    return { inCity: false, label: 'DERELICT DRIVE · COLD PARTITION RUINS', shortName: 'COLD PARTITIONS', raceId: 'archives', color: '#ffc95c' };
  }
  return { inCity: false, label: 'DERELICT DRIVE · CHROMA BUFFER GLADE', shortName: 'CHROMA GLADE', raceId: 'media', color: '#ff4fd8' };
}
