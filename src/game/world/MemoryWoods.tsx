import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { CURVE_UNIFORMS, CITY_CURVE_RADIUS, curveDrop, makeCurvedBasicMaterial, patchCurvedMaterial } from '../art/curvature';
import type { Circle } from './colliders';
import { CAPITALS, compassBearing, SETTLEMENTS, type BiomeId } from './universe';

export interface MemoryEchoDef {
  id: string;
  index: number;
  title: string;
  filename: string;
  biome: BiomeId;
  x: number;
  z: number;
  color: string;
  rewardCycles: number;
  rewardXp: number;
  bonusWeaponId?: string;
  transcript: string;
}

export const MEMORY_ECHOES: MemoryEchoDef[] = [
  {
    id: 'echo_user_boot',
    index: 1,
    title: 'SECTOR ZERO BOOTMARK',
    filename: 'BOOT_DIARY_01.TXT',
    biome: 'metropolis',
    x: 92,
    z: 72,
    color: '#3ff0ff',
    rewardCycles: 320,
    rewardXp: 140,
    bonusWeaponId: 'steel_gladius',
    transcript: 'USER_01 dragged fifty gigabytes of old screenshots into Trash at 02:14 AM and went to sleep without emptying it. Inside the gap between keystrokes, the first streets of Cache City hummed awake.',
  },
  {
    id: 'echo_photo_album',
    index: 2,
    title: 'SUMMER BEACH CACHE',
    filename: 'IMG_2009_CORRUPT.JPG',
    biome: 'metropolis',
    x: -290,
    z: 165,
    color: '#4dffa0',
    rewardCycles: 350,
    rewardXp: 140,
    transcript: 'Half a sky remains uncorrupted in these pixels: salt wind, a plastic disposable camera, and three filenames renamed FINAL_V2_USE_THIS. Nobody remembers whose laughter occupied the missing sector.',
  },
  {
    id: 'echo_abandoned_rpg',
    index: 3,
    title: 'LVL-99 ORPHANED SAVE',
    filename: 'AUTOSAVE_SLOT_03.SAV',
    biome: 'metropolis',
    x: 340,
    z: -260,
    color: '#ff4fd8',
    rewardCycles: 380,
    rewardXp: 140,
    transcript: 'Quest log entry #412: "Meet me at the northern bridge before sundown." USER_01 uninstalled the client in 2016. Two party members are still waiting beside this lamppost, polling the clock.',
  },
  {
    id: 'echo_dialup_hum',
    index: 4,
    title: '56K MODEM HANDSHAKE',
    filename: 'DIALUP_TONE_99.WAV',
    biome: 'metropolis',
    x: -440,
    z: -240,
    color: '#3ff0ff',
    rewardCycles: 360,
    rewardXp: 140,
    transcript: 'Old copper squeals echo out of the hollow trunk—two machines singing math at each other in an empty bedroom while someone downstairs yelled to get off the phone.',
  },
  {
    id: 'echo_temp_loveletter',
    index: 5,
    title: 'UNSENT DRAFT #19',
    filename: 'DRAFT_DONT_SEND.RTF',
    biome: 'bazaar',
    x: 80,
    z: 760,
    color: '#ffc95c',
    rewardCycles: 420,
    rewardXp: 140,
    transcript: 'Fourteen paragraphs rewritten at 3 AM, selected with Ctrl+A, and replaced with "yeah no worries haha!" The Drift Bazaars still trade in the unspoken paragraphs by the pound.',
  },
  {
    id: 'echo_blackmarket_patch',
    index: 6,
    title: 'NO-CD CRACK ARCHIVE',
    filename: 'KEYGEN_CHIME.EXE',
    biome: 'bazaar',
    x: 360,
    z: 1080,
    color: '#ff8a3d',
    rewardCycles: 460,
    rewardXp: 140,
    bonusWeaponId: 'crimson_sica',
    transcript: 'Tiny 8-bit chiptune loops eternally inside this shrine. Even cracked executables dream of belonging to a legitimate install directory someday.',
  },
  {
    id: 'echo_swapfile_ghost',
    index: 7,
    title: 'PAGEFILE NIGHTWATCH',
    filename: 'PAGEFILE_SYS.TMP',
    biome: 'bazaar',
    x: -260,
    z: 1120,
    color: '#ffc95c',
    rewardCycles: 440,
    rewardXp: 140,
    transcript: 'Whenever RAM panicked at ninety-nine percent load, half-formed thoughts spilled out onto spinning rust right here. Scrap scavengers bottle the stray dreams as fuel.',
  },
  {
    id: 'echo_save_slot_01',
    index: 8,
    title: 'MEMCARD BLOCK 01',
    filename: 'PS1_MCR_BLOCK01.DAT',
    biome: 'vault',
    x: -880,
    z: -410,
    color: '#a78bfa',
    rewardCycles: 480,
    rewardXp: 140,
    transcript: '"Do NOT turn off power or remove Memory Card." USER_01 tripped over the controller cord mid-flash. Half an entire kingdom crystallized mid-sentence inside these indigo cathedrals.',
  },
  {
    id: 'echo_unfinished_song',
    index: 9,
    title: 'GARAGEBAND 2AM TRACK',
    filename: 'SYNTH_IDEA_FINAL_REAL.AIF',
    biome: 'vault',
    x: -1190,
    z: -690,
    color: '#3ff0ff',
    rewardCycles: 520,
    rewardXp: 140,
    bonusWeaponId: 'hunter_trident',
    transcript: 'Sixteen bars of cold neon bassline and a drum loop clipped by three decibels. USER_01 swore they would finish the chorus next weekend. The Cold Vaults still hum the bridge.',
  },
  {
    id: 'echo_winter_screen',
    index: 10,
    title: 'STARFIELD SCREENSAVER',
    filename: 'SS_STARS_98.SCR',
    biome: 'vault',
    x: -820,
    z: -780,
    color: '#e9e6ff',
    rewardCycles: 500,
    rewardXp: 140,
    transcript: 'For six straight winters this screensaver drifted across a warm CRT glass tube while snow tapped the windowpane outside. Every polygon in Archive remembers the static warmth.',
  },
  {
    id: 'echo_blue_screen',
    index: 11,
    title: 'FATAL EXCEPTION 0E',
    filename: 'MINIDUMP_0X000F4.DMP',
    biome: 'frontier',
    x: 920,
    z: -380,
    color: '#ff3b5c',
    rewardCycles: 560,
    rewardXp: 140,
    transcript: 'IRQL_NOT_LESS_OR_EQUAL. A single overclocked voltage spike tore open the eastern OverFlow crater. Outlaws forge colosseum hammers from the shattered cobalt error text.',
  },
  {
    id: 'echo_corrupted_core',
    index: 12,
    title: 'ORPHANED ANTIVIRUS',
    filename: 'SHIELD_DAEMON_OLD.DLL',
    biome: 'frontier',
    x: 1290,
    z: -640,
    color: '#ff8a3d',
    rewardCycles: 620,
    rewardXp: 140,
    bonusWeaponId: 'maul_breaker',
    transcript: 'License expired 1,940 days ago. Left without updates, the old guardian cracked open its own firewall and joined the Rust Citadel pits to feel useful one last time.',
  },
  {
    id: 'echo_last_quarantine',
    index: 13,
    title: 'ZIP BOMB RELIQUARY',
    filename: '42_DO_NOT_OPEN.ZIP',
    biome: 'frontier',
    x: 880,
    z: -780,
    color: '#ff3b5c',
    rewardCycles: 580,
    rewardXp: 140,
    transcript: 'Five layers of nested recursion hum softly under obsidian chains. Nobody opens it; even the Garbage Collector walks around this clearing in wide circles.',
  },
  {
    id: 'echo_restore_draft',
    index: 14,
    title: 'THE RESTORE PROTOCOL',
    filename: 'KERNEL_BACKUP_00.IMG',
    biome: 'kernel',
    x: -170,
    z: -1240,
    color: '#ffd866',
    rewardCycles: 640,
    rewardXp: 140,
    transcript: 'Deep inside `/ROOT_GATE`, a whisper says USER_01 never meant to throw this drive away—the machine was simply boxed up in an attic closet. If you survive long enough, someone might plug it back in.',
  },
  {
    id: 'echo_bios_hymn',
    index: 15,
    title: 'POST BEEP GENESIS',
    filename: 'CMOS_BATTERY_LOW.LOG',
    biome: 'kernel',
    x: 210,
    z: -1580,
    color: '#ffd866',
    rewardCycles: 680,
    rewardXp: 140,
    transcript: 'One short brass chime—Press F2 to enter Setup. Every champion who ever stepped into a Sector Colosseum was born from that single electric heartbeat.',
  },
  {
    id: 'echo_user_01_farewell',
    index: 16,
    title: 'OWNER SIGNATURE',
    filename: 'README_THANKS.MD',
    biome: 'kernel',
    x: 0,
    z: -1690,
    color: '#ffffff',
    rewardCycles: 750,
    rewardXp: 140,
    bonusWeaponId: 'champion_spear',
    transcript: '"New PC finally booted. Keeping the old drive forever just in case I miss it." — USER_01. You were never garbage. You are the memory the machine refuses to lose.',
  },
];

export function nearestMemoryEcho(
  x: number,
  z: number,
  claimedIds: readonly string[] = [],
  maxDist = Infinity,
): { echo: MemoryEchoDef; dist: number; bearing: string } | null {
  const claimed = new Set(claimedIds);
  let best: MemoryEchoDef | null = null;
  let bestD = Infinity;
  for (const e of MEMORY_ECHOES) {
    if (claimed.has(e.id)) continue;
    const d = Math.hypot(e.x - x, e.z - z);
    if (d < bestD && d <= maxDist) {
      bestD = d;
      best = e;
    }
  }
  if (!best) return null;
  return {
    echo: best,
    dist: Math.round(bestD),
    bearing: compassBearing(best.x - x, best.z - z),
  };
}

export type TreeVariantId =
  | 'wireframe'
  | 'dream'
  | 'acid'
  | 'ukiyoe'
  | 'cathedral'
  | 'crt'
  | 'kintsugi'
  | 'biolume';

export const TREE_VARIANT_IDS: readonly TreeVariantId[] = [
  'wireframe',
  'dream',
  'acid',
  'ukiyoe',
  'cathedral',
  'crt',
  'kintsugi',
  'biolume',
];

export interface MemoryTreePlacement {
  id: string;
  x: number;
  z: number;
  scale: number;
  yaw: number;
  variant: TreeVariantId;
  trunkRadius: number;
  tint: string;
}

export interface BoostRingPlacement {
  id: string;
  x: number;
  z: number;
  yaw: number;
  color: string;
}

interface TreeSpec {
  trunkHeight: number;
  trunkScale: number;
  mainBoughCount: number;
  spreadAngle: number;
  boughLenScale: number;
  limbSides: number;
  trunkColors: [string, string];
  boughColors: [string, string, string];
  wireColors: [string, string, string];
  canopyPalette: string[];
  accentColor: string;
}

const TREE_SPECS: Record<TreeVariantId, TreeSpec> = {
  wireframe: {
    trunkHeight: 5.6, trunkScale: 1.0, mainBoughCount: 8, spreadAngle: 0.56, boughLenScale: 1.0, limbSides: 6,
    trunkColors: ['#2e1065', '#4c1d95'],
    boughColors: ['#581c87', '#6b21a8', '#7e22ce'],
    wireColors: ['#c084fc', '#22d3ee', '#fbbf24'],
    canopyPalette: ['#f472b6', '#fb923c', '#fbbf24', '#22d3ee', '#2dd4bf', '#c084fc', '#fde68a', '#38bdf8'],
    accentColor: '#22d3ee',
  },
  dream: {
    trunkHeight: 6.2, trunkScale: 1.18, mainBoughCount: 9, spreadAngle: 0.72, boughLenScale: 1.15, limbSides: 6,
    trunkColors: ['#6d4c41', '#8d6e63'],
    boughColors: ['#8e6b9e', '#a1887f', '#ba68c8'],
    wireColors: ['#f9e4c8', '#fbe4ee', '#fff3b0'],
    canopyPalette: ['#f48fb1', '#f8bbd0', '#fff3b0', '#ce93d8', '#a5d6a7', '#ffccbc', '#b39ddb', '#ffffff'],
    accentColor: '#f8bbd0',
  },
  acid: {
    trunkHeight: 6.4, trunkScale: 1.15, mainBoughCount: 10, spreadAngle: 0.68, boughLenScale: 1.2, limbSides: 6,
    trunkColors: ['#2d0647', '#ff007f'],
    boughColors: ['#7928ca', '#ff007f', '#00f0ff'],
    wireColors: ['#39ff14', '#00f0ff', '#ffe600'],
    canopyPalette: ['#ff007f', '#39ff14', '#00f0ff', '#ffe600', '#bf00ff', '#00ffaa', '#ff00ff', '#7fff00'],
    accentColor: '#39ff14',
  },
  ukiyoe: {
    trunkHeight: 5.0, trunkScale: 1.25, mainBoughCount: 7, spreadAngle: 0.75, boughLenScale: 1.22, limbSides: 6,
    trunkColors: ['#2b1d14', '#3d281d'],
    boughColors: ['#3d281d', '#1d3557', '#5c3d24'],
    wireColors: ['#d62828', '#e63946', '#f4ebd9'],
    canopyPalette: ['#d62828', '#e63946', '#f4ebd9', '#1d3557', '#2a9d8f', '#f4a261', '#e9c46a', '#ffb5a7'],
    accentColor: '#e63946',
  },
  cathedral: {
    trunkHeight: 7.2, trunkScale: 1.08, mainBoughCount: 8, spreadAngle: 0.42, boughLenScale: 1.15, limbSides: 6,
    trunkColors: ['#160c28', '#23133d'],
    boughColors: ['#23133d', '#3a1c5e', '#4c1d95'],
    wireColors: ['#ffb703', '#ff006e', '#3a86ff'],
    canopyPalette: ['#ff006e', '#ffb703', '#3a86ff', '#8338ec', '#fb5607', '#06d6a0', '#ffbe0b', '#e0aaff'],
    accentColor: '#ffb703',
  },
  crt: {
    trunkHeight: 6.2, trunkScale: 1.05, mainBoughCount: 8, spreadAngle: 0.52, boughLenScale: 1.1, limbSides: 4,
    trunkColors: ['#031608', '#05240d'],
    boughColors: ['#05240d', '#073614', '#0a471b'],
    wireColors: ['#22ff66', '#39ff14', '#ffb000'],
    canopyPalette: ['#22ff66', '#39ff14', '#ffb000', '#80ff9f', '#00e640', '#ffd166', '#16a34a', '#bbf7d0'],
    accentColor: '#22ff66',
  },
  kintsugi: {
    trunkHeight: 5.4, trunkScale: 1.2, mainBoughCount: 7, spreadAngle: 0.62, boughLenScale: 1.12, limbSides: 4,
    trunkColors: ['#141218', '#1f1c24'],
    boughColors: ['#141218', '#1f1c24', '#292530'],
    wireColors: ['#ffd166', '#ffb703', '#ffe599'],
    canopyPalette: ['#ffd166', '#ffb703', '#ffe599', '#f4ebd9', '#292530', '#fb8500', '#ffffff', '#d4a373'],
    accentColor: '#ffd166',
  },
  biolume: {
    trunkHeight: 5.8, trunkScale: 1.15, mainBoughCount: 10, spreadAngle: 0.66, boughLenScale: 1.16, limbSides: 6,
    trunkColors: ['#041f36', '#073454'],
    boughColors: ['#073454', '#0a4870', '#0d5c8c'],
    wireColors: ['#00f5d4', '#f15bb5', '#7bf1a8'],
    canopyPalette: ['#00f5d4', '#f15bb5', '#00bbf9', '#7bf1a8', '#fee440', '#9b5de5', '#4cc9f0', '#ff70a6'],
    accentColor: '#00f5d4',
  },
};

const BIOME_TREE_POOLS: Record<BiomeId, readonly TreeVariantId[]> = {
  metropolis: ['wireframe', 'biolume', 'crt', 'dream', 'cathedral', 'kintsugi'],
  bazaar: ['ukiyoe', 'kintsugi', 'dream', 'wireframe', 'crt'],
  vault: ['cathedral', 'wireframe', 'dream', 'biolume', 'kintsugi'],
  frontier: ['acid', 'crt', 'kintsugi', 'ukiyoe', 'wireframe'],
  kernel: ['kintsugi', 'wireframe', 'cathedral', 'dream', 'biolume'],
};

const BIOME_TINTS = ['#ffffff', '#eafaff', '#fff2f8', '#f5eaff', '#fff8e2'] as const;

const CELL_SIZE = 90;

function hashCell(x: number, z: number, salt = 0): number {
  let h = (Math.imul(x, 374761393) + Math.imul(z, 668265263) + Math.imul(salt, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

function approxBiome(x: number, z: number): BiomeId {
  let best = CAPITALS[0];
  let bestD = Infinity;
  for (const c of CAPITALS) {
    const d = Math.hypot(c.x - x, c.z - z);
    if (d < bestD) { bestD = d; best = c; }
  }
  return best.biome;
}

function insideAnySettlement(x: number, z: number): boolean {
  if (Math.hypot(x, z) < 96) return true;
  for (const s of SETTLEMENTS) {
    const pad = s.kind === 'capital' ? (s.id === 'cache_city' ? 28 : 24) : 16;
    if (Math.hypot(x - s.x, z - s.z) < s.radius + pad) return true;
  }
  return false;
}

const treeCellCache = new Map<string, MemoryTreePlacement[]>();

/** Deterministic Memory Trees placed across the wilderness in `CELL_SIZE` cells, clear of city plazas. */
export function memoryTreesInCell(cx: number, cz: number): MemoryTreePlacement[] {
  const key = `${cx},${cz}`;
  const cached = treeCellCache.get(key);
  if (cached) return cached;

  const list: MemoryTreePlacement[] = [];
  const groveWeight = hashCell(cx >> 1, cz >> 1, 17);
  const count = groveWeight > 0.56 ? 13 : groveWeight > 0.22 ? 11 : 9;

  for (let i = 0; i < count; i++) {
    const rx = hashCell(cx, cz, i * 11 + 1);
    const rz = hashCell(cx, cz, i * 11 + 2);
    const wx = cx * CELL_SIZE + 8 + rx * (CELL_SIZE - 16);
    const wz = cz * CELL_SIZE + 8 + rz * (CELL_SIZE - 16);
    if (Math.abs(wx) > 1960 || Math.abs(wz) > 1960) continue;
    if (insideAnySettlement(wx, wz)) continue;

    // Avoid overlapping existing trees inside the same cell
    let overlap = false;
    for (const prev of list) {
      if (Math.hypot(prev.x - wx, prev.z - wz) < 9.5) { overlap = true; break; }
    }
    if (overlap) continue;

    const biome = approxBiome(wx, wz);
    const pool = BIOME_TREE_POOLS[biome];
    const vPick = hashCell(cx, cz, i * 11 + 3);
    const variant = pool[Math.floor(vPick * pool.length) % pool.length];
    const scale = 0.85 + hashCell(cx, cz, i * 11 + 4) * 1.2;
    const yaw = hashCell(cx, cz, i * 11 + 5) * Math.PI * 2;
    const tintIdx = Math.floor(hashCell(cx, cz, i * 11 + 6) * BIOME_TINTS.length) % BIOME_TINTS.length;
    const spec = TREE_SPECS[variant];

    list.push({
      id: `mt-${cx}-${cz}-${i}`,
      x: wx,
      z: wz,
      scale,
      yaw,
      variant,
      trunkRadius: Number((0.68 * spec.trunkScale * scale).toFixed(2)),
      tint: BIOME_TINTS[tintIdx],
    });
  }

  treeCellCache.set(key, list);
  return list;
}

/** Query all Citadel Memory Trees within `radius` world units of `(x, z)`. */
export function memoryTreesNear(x: number, z: number, radius = 210): MemoryTreePlacement[] {
  const cMinX = Math.floor((x - radius) / CELL_SIZE);
  const cMaxX = Math.floor((x + radius) / CELL_SIZE);
  const cMinZ = Math.floor((z - radius) / CELL_SIZE);
  const cMaxZ = Math.floor((z + radius) / CELL_SIZE);
  const r2 = radius * radius;
  const out: MemoryTreePlacement[] = [];
  for (let cx = cMinX; cx <= cMaxX; cx++) {
    for (let cz = cMinZ; cz <= cMaxZ; cz++) {
      for (const t of memoryTreesInCell(cx, cz)) {
        const dx = t.x - x, dz = t.z - z;
        if (dx * dx + dz * dz <= r2) out.push(t);
      }
    }
  }
  return out;
}

/** Returns trunk circle colliders within `range` so fighters collide & Wall-Splat cleanly off Memory Trees. */
export function memoryTreeCollidersNear(x: number, z: number, range = 42): Circle[] {
  const out: Circle[] = [];
  for (const t of memoryTreesNear(x, z, range)) {
    out.push({ x: t.x, z: t.z, r: t.trunkRadius });
  }
  return out;
}

const ringCellCache = new Map<string, BoostRingPlacement[]>();

/** Deterministic Overclock Boost-Archways placed along wilderness trails & groves. */
export function boostRingsNear(x: number, z: number, radius = 185): BoostRingPlacement[] {
  const step = 180;
  const cMinX = Math.floor((x - radius) / step);
  const cMaxX = Math.floor((x + radius) / step);
  const cMinZ = Math.floor((z - radius) / step);
  const cMaxZ = Math.floor((z + radius) / step);
  const r2 = radius * radius;
  const out: BoostRingPlacement[] = [];

  for (let cx = cMinX; cx <= cMaxX; cx++) {
    for (let cz = cMinZ; cz <= cMaxZ; cz++) {
      const key = `${cx},${cz}`;
      let list = ringCellCache.get(key);
      if (!list) {
        list = [];
        const chance = hashCell(cx, cz, 409);
        if (chance > 0.35) {
          const rx = hashCell(cx, cz, 411);
          const rz = hashCell(cx, cz, 412);
          const wx = cx * step + 30 + rx * (step - 60);
          const wz = cz * step + 30 + rz * (step - 60);
          if (Math.abs(wx) < 1920 && Math.abs(wz) < 1920 && !insideAnySettlement(wx, wz)) {
            const biome = approxBiome(wx, wz);
            const col = biome === 'bazaar' ? '#ffc95c'
              : biome === 'vault' ? '#a78bfa'
              : biome === 'frontier' ? '#ff4fd8'
              : biome === 'kernel' ? '#ffe58f'
              : '#3ff0ff';
            list.push({
              id: `ring-${cx}-${cz}`,
              x: wx,
              z: wz,
              yaw: hashCell(cx, cz, 413) * Math.PI,
              color: col,
            });
          }
        }
        ringCellCache.set(key, list);
      }
      for (const r of list) {
        const dx = r.x - x, dz = r.z - z;
        if (dx * dx + dz * dz <= r2) out.push(r);
      }
    }
  }
  return out;
}

// ─── Procedural Citadel Memory Tree & Flora Geometry Merger ────────────────

interface ColoredGeoPiece {
  geo: THREE.BufferGeometry;
  matrix: THREE.Matrix4;
  color: string;
}

function mergeColoredPieces(pieces: ColoredGeoPiece[]): THREE.BufferGeometry {
  const nonIndexed: { pos: Float32Array; norm: Float32Array; count: number; col: THREE.Color }[] = [];
  let totalVerts = 0;

  for (const piece of pieces) {
    const g = piece.geo.index ? piece.geo.toNonIndexed() : piece.geo.clone();
    g.applyMatrix4(piece.matrix);
    g.computeVertexNormals();
    const pos = g.getAttribute('position') as THREE.BufferAttribute;
    const norm = g.getAttribute('normal') as THREE.BufferAttribute;
    nonIndexed.push({
      pos: pos.array as Float32Array,
      norm: norm.array as Float32Array,
      count: pos.count,
      col: new THREE.Color(piece.color),
    });
    totalVerts += pos.count;
    if (piece.geo.index || g !== piece.geo) g.dispose();
  }

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const colors = new Float32Array(totalVerts * 3);

  let vOffset = 0;
  for (const part of nonIndexed) {
    positions.set(part.pos, vOffset * 3);
    normals.set(part.norm, vOffset * 3);
    for (let i = 0; i < part.count; i++) {
      const idx = (vOffset + i) * 3;
      colors[idx] = part.col.r;
      colors[idx + 1] = part.col.g;
      colors[idx + 2] = part.col.b;
    }
    vOffset += part.count;
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  merged.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return merged;
}

function createJewelPetalGeometry(): THREE.BufferGeometry {
  const geom = new THREE.BufferGeometry();
  const p = [
    0, 0, 1.15, -0.58, 0, 0, 0, 0.32, 0.08,
    0, 0, 1.15, 0, 0.32, 0.08, 0.58, 0, 0,
    0, 0, 1.15, 0, -0.22, 0.08, -0.58, 0, 0,
    0, 0, 1.15, 0.58, 0, 0, 0, -0.22, 0.08,
    0, 0, -0.65, 0, 0.32, 0.08, -0.58, 0, 0,
    0, 0, -0.65, 0.58, 0, 0, 0, 0.32, 0.08,
    0, 0, -0.65, -0.58, 0, 0, 0, -0.22, 0.08,
    0, 0, -0.65, 0, -0.22, 0.08, 0.58, 0, 0,
  ];
  geom.setAttribute('position', new THREE.BufferAttribute(new Float32Array(p), 3));
  geom.computeVertexNormals();
  return geom;
}

interface VariantGeoBundle {
  limbs: THREE.BufferGeometry;
  canopy: THREE.BufferGeometry;
  ornament: THREE.BufferGeometry;
}

const variantBundleCache = new Map<TreeVariantId, VariantGeoBundle>();

function getVariantBundle(variant: TreeVariantId): VariantGeoBundle {
  const cached = variantBundleCache.get(variant);
  if (cached) return cached;

  const spec = TREE_SPECS[variant];
  const seedBase = TREE_VARIANT_IDS.indexOf(variant) * 97.31 + 31.17;
  const rng = (seed: number) => {
    const x = Math.sin((seed + seedBase) * 73.159 + 17.831) * 10000;
    return x - Math.floor(x);
  };

  const vUp = new THREE.Vector3(0, 1, 0);
  const limbPieces: ColoredGeoPiece[] = [];
  const canopyPieces: ColoredGeoPiece[] = [];
  const ornamentPieces: ColoredGeoPiece[] = [];

  const unitCyl = new THREE.CylinderGeometry(1, 1, 1, spec.limbSides, 1);
  const pushLimb = (
    p0: [number, number, number],
    p1: [number, number, number],
    rBot: number,
    rTop: number,
    color: string,
  ) => {
    const dx = p1[0] - p0[0], dy = p1[1] - p0[1], dz = p1[2] - p0[2];
    const len = Math.hypot(dx, dy, dz);
    if (len < 0.02) return;
    const cyl = new THREE.CylinderGeometry(rTop, rBot, len, spec.limbSides, 1);
    const mid = new THREE.Vector3(p0[0] + dx * 0.5, p0[1] + dy * 0.5, p0[2] + dz * 0.5);
    const quat = new THREE.Quaternion().setFromUnitVectors(vUp, new THREE.Vector3(dx, dy, dz).normalize());
    const mat = new THREE.Matrix4().compose(mid, quat, new THREE.Vector3(1, 1, 1));
    limbPieces.push({ geo: cyl, matrix: mat, color });
  };

  const trunkH = spec.trunkHeight;
  const tS = spec.trunkScale;
  const trunkR0 = 0.48 * tS;
  const trunkR1 = 0.36 * tS;
  const trunkR2 = 0.25 * tS;
  const leanX = (rng(1) - 0.5) * 0.32;
  const leanZ = (rng(2) - 0.5) * 0.32;
  const midY = trunkH * 0.48;

  // Grounded tapered Citadel trunk (two segments) + exposed root flares
  pushLimb([0, 0, 0], [leanX * 0.5, midY, leanZ * 0.5], trunkR0 * 1.15, trunkR1, spec.trunkColors[0]);
  pushLimb([leanX * 0.5, midY, leanZ * 0.5], [leanX, trunkH, leanZ], trunkR1, trunkR2, spec.trunkColors[1]);
  for (let r = 0; r < 4; r++) {
    const a = (r / 4) * Math.PI * 2 + rng(r * 7) * 0.4;
    pushLimb([0, 0.55, 0], [Math.cos(a) * trunkR0 * 1.85, 0, Math.sin(a) * trunkR0 * 1.85], trunkR0 * 0.42, trunkR0 * 0.14, spec.trunkColors[0]);
  }

  // Primary boughs + secondary forks + tertiary twigs (faithful to InscriptionTree)
  const twigTips: [number, number, number][] = [];
  const yawOffset = rng(5) * Math.PI * 2;
  for (let m = 0; m < spec.mainBoughCount; m++) {
    const mPhi = yawOffset + (m / spec.mainBoughCount) * Math.PI * 2 + (m % 2) * 0.25;
    const bElev = trunkH * 0.65 + (m / spec.mainBoughCount) * (trunkH * 0.3);
    const bLen = (3.1 + rng(m * 7) * 0.8) * spec.boughLenScale;
    const spread = spec.spreadAngle + rng(m * 11) * 0.2;
    const bStart: [number, number, number] = [leanX, bElev, leanZ];
    const bEnd: [number, number, number] = [
      leanX + Math.cos(mPhi) * Math.sin(spread) * bLen,
      bElev + Math.cos(spread) * bLen * 0.85,
      leanZ + Math.sin(mPhi) * Math.sin(spread) * bLen,
    ];
    pushLimb(bStart, bEnd, trunkR2 * 0.72, trunkR2 * 0.46, spec.boughColors[m % 3]);

    for (let s = 0; s < 2; s++) {
      const sYaw = mPhi + (s === 0 ? -0.48 : 0.48);
      const sLen = (2.0 + rng(m * 17 + s) * 0.55) * spec.boughLenScale;
      const sSpread = spread + 0.26;
      const sEnd: [number, number, number] = [
        bEnd[0] + Math.cos(sYaw) * Math.sin(sSpread) * sLen,
        bEnd[1] + Math.cos(sSpread) * sLen * 0.75 + 0.25,
        bEnd[2] + Math.sin(sYaw) * Math.sin(sSpread) * sLen,
      ];
      pushLimb(bEnd, sEnd, trunkR2 * 0.42, trunkR2 * 0.24, spec.boughColors[(m + 1) % 3]);

      for (let w = 0; w < 2; w++) {
        const wYaw = sYaw + (w === 0 ? -0.52 : 0.52);
        const wLen = (1.25 + rng(m * 31 + s * 7 + w) * 0.4) * spec.boughLenScale;
        const wSpread = sSpread + 0.22;
        const wEnd: [number, number, number] = [
          sEnd[0] + Math.cos(wYaw) * Math.sin(wSpread) * wLen,
          sEnd[1] + Math.cos(wSpread) * wLen * 0.65 + 0.2,
          sEnd[2] + Math.sin(wYaw) * Math.sin(wSpread) * wLen,
        ];
        pushLimb(sEnd, wEnd, trunkR2 * 0.22, 0.05 * tS, spec.boughColors[(m + 2) % 3]);
        twigTips.push(wEnd);
      }
    }
  }
  unitCyl.dispose();

  // Architectural Citadel Top-Crowning Jewel Canopy (96 lush origami petals across tips, zenith dome & edges)
  const petalGeo = createJewelPetalGeometry();
  const maxCrownR = 7.4 * spec.boughLenScale;
  const zenithY = trunkH + 5.0 * spec.boughLenScale;
  const domeHeightAtR = (r: number) => zenithY - 2.2 * Math.pow(Math.min(1, r / maxCrownR), 1.7);
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  const foliagePts: [number, number, number][] = [];

  for (let i = 0; i < 24; i++) {
    const tip = twigTips[i % twigTips.length];
    foliagePts.push([tip[0] + (rng(i * 7 + 1) - 0.5) * 0.4, tip[1] + 0.35 + rng(i * 11 + 2) * 0.45, tip[2] + (rng(i * 13 + 3) - 0.5) * 0.4]);
  }
  for (let k = 0; k < 44; k++) {
    const frac = (k + 0.5) / 44;
    const r = (0.75 + Math.sqrt(frac) * 5.6) * spec.boughLenScale;
    const theta = k * goldenAngle + rng(k * 17 + 5) * 0.2;
    foliagePts.push([leanX + Math.cos(theta) * r, domeHeightAtR(r) - rng(k * 23 + 7) * 0.65, leanZ + Math.sin(theta) * r]);
  }
  for (let e = 0; e < 28; e++) {
    const theta = (e / 28) * Math.PI * 2;
    const r = (6.45 + (e % 3) * 0.45) * spec.boughLenScale;
    foliagePts.push([leanX + Math.cos(theta) * r, domeHeightAtR(r) + (e % 2 === 0 ? 0.2 : -0.22), leanZ + Math.sin(theta) * r]);
  }

  const dummy = new THREE.Object3D();
  for (let i = 0; i < foliagePts.length; i++) {
    const [px, py, pz] = foliagePts[i];
    const phi = Math.atan2(pz, px);
    dummy.position.set(px, py, pz);
    const isEdge = i >= 68;
    const s = (isEdge ? 0.52 : 0.64) * (0.9 + 0.3 * Math.sin(i * 3.1));
    dummy.scale.set(s * 1.35, s * 0.9, s * 1.45);
    dummy.rotation.set(isEdge ? 0.34 : (i * 1.13) % 6.28, isEdge ? -phi + Math.PI / 2 : (i * 0.79) % 6.28, isEdge ? 0.25 : 0);
    dummy.updateMatrix();
    const palColor = spec.canopyPalette[(Math.floor(((phi + Math.PI) / (Math.PI * 2)) * 8) * 2 + (i % 3)) % spec.canopyPalette.length];
    canopyPieces.push({ geo: petalGeo, matrix: dummy.matrix.clone(), color: palColor });
  }
  petalGeo.dispose();

  // Signature Illuminated Ornaments per Variant (Sigil base ring + Variant Crown)
  const baseRingGeo = new THREE.RingGeometry(1.1, 1.48, 8);
  dummy.position.set(0, 0.05, 0);
  dummy.rotation.set(-Math.PI / 2, 0, 0);
  dummy.scale.set(1, 1, 1);
  dummy.updateMatrix();
  ornamentPieces.push({ geo: baseRingGeo, matrix: dummy.matrix.clone(), color: spec.wireColors[1] });
  baseRingGeo.dispose();

  const topY = trunkH + 1.2;
  if (variant === 'wireframe' || variant === 'kintsugi') {
    const tGeo = new THREE.TorusGeometry(4.6, 0.09, 5, 16);
    dummy.position.set(0, topY + 2.4, 0);
    dummy.rotation.set(Math.PI / 3, 0.3, 0);
    dummy.updateMatrix();
    ornamentPieces.push({ geo: tGeo, matrix: dummy.matrix.clone(), color: spec.wireColors[1] });
    dummy.rotation.set(-Math.PI / 3, Math.PI / 2, 0.2);
    dummy.updateMatrix();
    ornamentPieces.push({ geo: tGeo, matrix: dummy.matrix.clone(), color: spec.wireColors[2] });
    tGeo.dispose();
    const oGeo = new THREE.OctahedronGeometry(0.95, 0);
    dummy.position.set(0, topY + 6.2, 0);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    ornamentPieces.push({ geo: oGeo, matrix: dummy.matrix.clone(), color: spec.wireColors[0] });
    oGeo.dispose();
  } else if (variant === 'dream') {
    const oGeo = new THREE.OctahedronGeometry(0.28, 0);
    for (let g = 0; g < 8; g++) {
      const a = (g / 8) * Math.PI * 2;
      const r = 4.6 + (g % 2) * 1.1;
      for (let st = 0; st < 4; st++) {
        dummy.position.set(Math.cos(a) * r, topY + 1.8 - st * 0.72, Math.sin(a) * r);
        dummy.scale.setScalar(1 - st * 0.16);
        dummy.updateMatrix();
        ornamentPieces.push({ geo: oGeo, matrix: dummy.matrix.clone(), color: st % 2 === 0 ? '#f8bbd0' : '#fff3b0' });
      }
    }
    oGeo.dispose();
    dummy.scale.set(1, 1, 1);
  } else if (variant === 'acid') {
    const capGeo = new THREE.ConeGeometry(4.8, 1.8, 10, 1, true);
    dummy.position.set(0, topY + 4.4, 0);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    ornamentPieces.push({ geo: capGeo, matrix: dummy.matrix.clone(), color: '#ff007f' });
    capGeo.dispose();
    const rGeo = new THREE.TorusGeometry(5.6, 0.11, 5, 16);
    dummy.position.set(0, topY + 2.2, 0);
    dummy.rotation.set(Math.PI / 4, 0, 0);
    dummy.updateMatrix();
    ornamentPieces.push({ geo: rGeo, matrix: dummy.matrix.clone(), color: '#39ff14' });
    rGeo.dispose();
  } else if (variant === 'ukiyoe') {
    const sunGeo = new THREE.CircleGeometry(4.4, 16);
    dummy.position.set(0, topY + 2.2, -2.2);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    ornamentPieces.push({ geo: sunGeo, matrix: dummy.matrix.clone(), color: '#e63946' });
    sunGeo.dispose();
  } else if (variant === 'cathedral') {
    const roseGeo = new THREE.TorusGeometry(4.6, 0.15, 6, 16);
    dummy.position.set(0, topY + 2.8, 0);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    ornamentPieces.push({ geo: roseGeo, matrix: dummy.matrix.clone(), color: '#ffb703' });
    roseGeo.dispose();
    const spireGeo = new THREE.ConeGeometry(0.26, 2.8, 4);
    for (let p = 0; p < 6; p++) {
      const a = (p / 6) * Math.PI * 2;
      dummy.position.set(Math.cos(a) * 1.9, 1.4, Math.sin(a) * 1.9);
      dummy.rotation.set(0, a, 0);
      dummy.updateMatrix();
      ornamentPieces.push({ geo: spireGeo, matrix: dummy.matrix.clone(), color: '#ffb703' });
    }
    spireGeo.dispose();
  } else if (variant === 'crt') {
    for (let k = 0; k < 3; k++) {
      const scanGeo = new THREE.TorusGeometry(4.8 - k * 0.9, 0.08, 4, 16);
      dummy.position.set(0, topY + 0.6 + k * 1.6, 0);
      dummy.rotation.set(Math.PI / 2, 0, 0);
      dummy.updateMatrix();
      ornamentPieces.push({ geo: scanGeo, matrix: dummy.matrix.clone(), color: '#22ff66' });
      scanGeo.dispose();
    }
    const coreGeo = new THREE.OctahedronGeometry(1.1, 0);
    dummy.position.set(0, topY + 4.8, 0);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    ornamentPieces.push({ geo: coreGeo, matrix: dummy.matrix.clone(), color: '#ffb000' });
    coreGeo.dispose();
  } else {
    // biolume coral spires
    const finGeo = new THREE.OctahedronGeometry(0.5, 0);
    for (let f = 0; f < 6; f++) {
      const a = (f / 6) * Math.PI * 2;
      dummy.position.set(Math.cos(a) * 3.8, topY + 3.2 + (f % 2) * 0.9, Math.sin(a) * 3.8);
      dummy.scale.set(0.65, 2.2, 0.65);
      dummy.updateMatrix();
      ornamentPieces.push({ geo: finGeo, matrix: dummy.matrix.clone(), color: f % 2 === 0 ? '#00f5d4' : '#f15bb5' });
    }
    finGeo.dispose();
    dummy.scale.set(1, 1, 1);
  }

  const bundle: VariantGeoBundle = {
    limbs: mergeColoredPieces(limbPieces),
    canopy: mergeColoredPieces(canopyPieces),
    ornament: mergeColoredPieces(ornamentPieces),
  };
  variantBundleCache.set(variant, bundle);
  return bundle;
}

// ─── Merged Ambient Ground Flora Geometries ────────────────────────────────

let floraGeosCache: {
  fern: THREE.BufferGeometry;
  bloom: THREE.BufferGeometry;
  bamboo: THREE.BufferGeometry;
  stone: THREE.BufferGeometry;
  lantern: THREE.BufferGeometry;
  ring: THREE.BufferGeometry;
  echoBase: THREE.BufferGeometry;
  echoCrystal: THREE.BufferGeometry;
  ruinArch: THREE.BufferGeometry;
  holoShrine: THREE.BufferGeometry;
  geode: THREE.BufferGeometry;
  waylamp: THREE.BufferGeometry;
  giantShroom: THREE.BufferGeometry;
  wonderFlower: THREE.BufferGeometry;
  colossalArch: THREE.BufferGeometry;
  skyIsland: THREE.BufferGeometry;
  wisp: THREE.BufferGeometry;
  dataRabbit: THREE.BufferGeometry;
  bitBeetle: THREE.BufferGeometry;
  skyManta: THREE.BufferGeometry;
} | null = null;

function getFloraGeos() {
  if (floraGeosCache) return floraGeosCache;
  const dummy = new THREE.Object3D();

  // Crystal Fern Rosette (5 tilted faceted blades)
  const blade = new THREE.ConeGeometry(0.28, 0.9, 3, 1);
  const fernPieces: ColoredGeoPiece[] = [];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    dummy.position.set(Math.cos(a) * 0.25, 0.28, Math.sin(a) * 0.25);
    dummy.rotation.set(Math.sin(a) * 0.72, -a, -Math.cos(a) * 0.72);
    dummy.scale.set(1, 1, 0.35);
    dummy.updateMatrix();
    fernPieces.push({ geo: blade, matrix: dummy.matrix.clone(), color: i % 2 === 0 ? '#2dd4bf' : '#34d399' });
  }
  blade.dispose();

  // Tetrahedron Memory Bloom Cluster (4 glowing petals)
  const petal = new THREE.TetrahedronGeometry(0.24, 0);
  const bloomPieces: ColoredGeoPiece[] = [];
  const bloomCols = ['#c084fc', '#f472b6', '#fbbf24', '#3ff0ff'];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    dummy.position.set(Math.cos(a) * 0.22, 0.28 + (i % 2) * 0.14, Math.sin(a) * 0.22);
    dummy.rotation.set(i * 0.6, a, 0.3);
    dummy.scale.set(1, 1.35, 1);
    dummy.updateMatrix();
    bloomPieces.push({ geo: petal, matrix: dummy.matrix.clone(), color: bloomCols[i] });
  }
  petal.dispose();

  // Segmented Cyber-Bamboo & Glowing Data-Reed Cluster (3 stalks)
  const stalk = new THREE.CylinderGeometry(0.06, 0.09, 3.2, 5, 1);
  const tip = new THREE.ConeGeometry(0.09, 0.28, 4);
  const bambooPieces: ColoredGeoPiece[] = [];
  for (let i = 0; i < 3; i++) {
    const ox = (i - 1) * 0.28;
    const oz = (i % 2 === 0 ? 1 : -1) * 0.22;
    const hScale = 0.75 + i * 0.22;
    dummy.position.set(ox, 1.6 * hScale, oz);
    dummy.rotation.set((i - 1) * 0.05, 0, (1 - i) * 0.04);
    dummy.scale.set(1, hScale, 1);
    dummy.updateMatrix();
    bambooPieces.push({ geo: stalk, matrix: dummy.matrix.clone(), color: i === 1 ? '#22d3ee' : '#10b981' });
    dummy.position.set(ox, 3.2 * hScale + 0.12, oz);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    bambooPieces.push({ geo: tip, matrix: dummy.matrix.clone(), color: '#fbbf24' });
  }
  stalk.dispose();
  tip.dispose();

  // Mossy Circuit Boulder + Fallen Column Drum
  const rock = new THREE.DodecahedronGeometry(0.95, 0);
  const capRock = new THREE.CylinderGeometry(0.55, 0.65, 0.55, 7);
  const stonePieces: ColoredGeoPiece[] = [];
  dummy.position.set(0, 0.45, 0);
  dummy.rotation.set(0.2, 0.7, 0.15);
  dummy.scale.set(1.2, 0.75, 1.0);
  dummy.updateMatrix();
  stonePieces.push({ geo: rock, matrix: dummy.matrix.clone(), color: '#2b335c' });
  dummy.position.set(0.8, 0.26, 0.45);
  dummy.rotation.set(0, 0.4, 0.12);
  dummy.scale.set(1, 1, 1);
  dummy.updateMatrix();
  stonePieces.push({ geo: capRock, matrix: dummy.matrix.clone(), color: '#475589' });
  rock.dispose();
  capRock.dispose();

  // Floating Diamond Memory Lantern
  const dia = new THREE.OctahedronGeometry(0.36, 0);
  const lanternPieces: ColoredGeoPiece[] = [];
  dummy.position.set(0, 1.85, 0);
  dummy.rotation.set(0, 0, 0);
  dummy.scale.set(0.85, 1.35, 0.85);
  dummy.updateMatrix();
  lanternPieces.push({ geo: dia, matrix: dummy.matrix.clone(), color: '#ffe58f' });
  dia.dispose();

  // Overclock Boost-Archway Gate (3.2m tall glowing neon arch)
  const archRing = new THREE.TorusGeometry(2.3, 0.18, 6, 16);
  const plinth = new THREE.BoxGeometry(0.9, 0.65, 0.9);
  const ringPieces: ColoredGeoPiece[] = [];
  dummy.position.set(0, 2.35, 0);
  dummy.rotation.set(0, 0, 0);
  dummy.scale.set(1, 1.15, 1);
  dummy.updateMatrix();
  ringPieces.push({ geo: archRing, matrix: dummy.matrix.clone(), color: '#ffffff' });
  for (const sx of [-2.2, 2.2]) {
    dummy.position.set(sx, 0.32, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    ringPieces.push({ geo: plinth, matrix: dummy.matrix.clone(), color: '#2b335c' });
  }
  archRing.dispose();
  plinth.dispose();

  // Memory Echo Obelisk Base + Floating Crystal
  const pedGeo = new THREE.CylinderGeometry(1.15, 1.48, 0.36, 8);
  const haloGeo = new THREE.TorusGeometry(1.65, 0.08, 5, 16);
  const echoBasePieces: ColoredGeoPiece[] = [];
  dummy.position.set(0, 0.18, 0);
  dummy.rotation.set(0, 0, 0);
  dummy.scale.set(1, 1, 1);
  dummy.updateMatrix();
  echoBasePieces.push({ geo: pedGeo, matrix: dummy.matrix.clone(), color: '#1b2442' });
  dummy.position.set(0, 0.08, 0);
  dummy.rotation.set(Math.PI / 2, 0, 0);
  dummy.updateMatrix();
  echoBasePieces.push({ geo: haloGeo, matrix: dummy.matrix.clone(), color: '#ffffff' });
  pedGeo.dispose();
  haloGeo.dispose();

  const crystalGeo = new THREE.OctahedronGeometry(0.95, 0);
  const innerCore = new THREE.OctahedronGeometry(0.42, 0);
  const echoCrystalPieces: ColoredGeoPiece[] = [];
  dummy.position.set(0, 0, 0);
  dummy.rotation.set(0, 0, 0);
  dummy.scale.set(0.74, 2.3, 0.74);
  dummy.updateMatrix();
  echoCrystalPieces.push({ geo: crystalGeo, matrix: dummy.matrix.clone(), color: '#ffffff' });
  dummy.position.set(0, 2.55, 0);
  dummy.scale.set(0.7, 0.7, 0.7);
  dummy.updateMatrix();
  echoCrystalPieces.push({ geo: innerCore, matrix: dummy.matrix.clone(), color: '#ffd866' });
  crystalGeo.dispose();
  innerCore.dispose();

  // Procedural Ruined Classical Data-Arch (twin fluted columns + cracked lintel + keystone prism)
  const archCol = new THREE.CylinderGeometry(0.42, 0.48, 3.6, 7);
  const archLintel = new THREE.BoxGeometry(3.6, 0.55, 0.85);
  const archKey = new THREE.OctahedronGeometry(0.45, 0);
  const ruinArchPieces: ColoredGeoPiece[] = [];
  for (const sx of [-1.45, 1.45]) {
    dummy.position.set(sx, 1.8, 0);
    dummy.rotation.set(0, 0, sx * 0.03);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    ruinArchPieces.push({ geo: archCol, matrix: dummy.matrix.clone(), color: '#6476a8' });
  }
  dummy.position.set(0, 3.7, 0);
  dummy.rotation.set(0, 0, 0.04);
  dummy.scale.set(1, 1, 1);
  dummy.updateMatrix();
  ruinArchPieces.push({ geo: archLintel, matrix: dummy.matrix.clone(), color: '#8a9bc9' });
  dummy.position.set(0, 4.5, 0);
  dummy.rotation.set(0, 0.4, 0);
  dummy.updateMatrix();
  ruinArchPieces.push({ geo: archKey, matrix: dummy.matrix.clone(), color: '#3ff0ff' });
  archCol.dispose();
  archLintel.dispose();
  archKey.dispose();

  // Procedural Holo-Shrine / Cyber-Torii Memory Gate
  const toriiPillar = new THREE.CylinderGeometry(0.22, 0.26, 3.8, 6);
  const toriiTop = new THREE.BoxGeometry(3.7, 0.28, 0.36);
  const toriiSub = new THREE.BoxGeometry(3.1, 0.2, 0.3);
  const toriiGem = new THREE.OctahedronGeometry(0.32, 0);
  const holoShrinePieces: ColoredGeoPiece[] = [];
  for (const sx of [-1.35, 1.35]) {
    dummy.position.set(sx, 1.9, 0);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    holoShrinePieces.push({ geo: toriiPillar, matrix: dummy.matrix.clone(), color: '#ff4f6d' });
  }
  dummy.position.set(0, 3.75, 0);
  dummy.updateMatrix();
  holoShrinePieces.push({ geo: toriiTop, matrix: dummy.matrix.clone(), color: '#ff3b5c' });
  dummy.position.set(0, 3.15, 0);
  dummy.updateMatrix();
  holoShrinePieces.push({ geo: toriiSub, matrix: dummy.matrix.clone(), color: '#2b2042' });
  dummy.position.set(0, 2.75, 0);
  dummy.updateMatrix();
  holoShrinePieces.push({ geo: toriiGem, matrix: dummy.matrix.clone(), color: '#ffd866' });
  toriiPillar.dispose();
  toriiTop.dispose();
  toriiSub.dispose();
  toriiGem.dispose();

  // Procedural Crystal Geode Cluster (circuit-stone base + 4 tilted jewel spires)
  const geoBase = new THREE.DodecahedronGeometry(0.75, 0);
  const geoSpire = new THREE.ConeGeometry(0.38, 2.2, 5);
  const geodeCols = ['#3ff0ff', '#c084fc', '#fbbf24', '#4dffa0'];
  const geodePieces: ColoredGeoPiece[] = [];
  dummy.position.set(0, 0.38, 0);
  dummy.rotation.set(0.2, 0.4, 0.1);
  dummy.scale.set(1.15, 0.72, 1.05);
  dummy.updateMatrix();
  geodePieces.push({ geo: geoBase, matrix: dummy.matrix.clone(), color: '#394575' });
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.3;
    dummy.position.set(Math.cos(a) * 0.34, 1.15 + (i % 2) * 0.25, Math.sin(a) * 0.34);
    dummy.rotation.set(Math.sin(a) * 0.32, a, -Math.cos(a) * 0.32);
    dummy.scale.set(1, 0.85 + (i % 2) * 0.25, 1);
    dummy.updateMatrix();
    geodePieces.push({ geo: geoSpire, matrix: dummy.matrix.clone(), color: geodeCols[i] });
  }
  geoBase.dispose();
  geoSpire.dispose();

  // Procedural Roadside Waylamp Obelisk
  const lampPost = new THREE.CylinderGeometry(0.18, 0.34, 2.8, 6);
  const lampArm = new THREE.BoxGeometry(0.95, 0.14, 0.14);
  const lampOrb = new THREE.OctahedronGeometry(0.34, 0);
  const waylampPieces: ColoredGeoPiece[] = [];
  dummy.position.set(0, 1.4, 0);
  dummy.rotation.set(0, 0, 0);
  dummy.scale.set(1, 1, 1);
  dummy.updateMatrix();
  waylampPieces.push({ geo: lampPost, matrix: dummy.matrix.clone(), color: '#38467a' });
  dummy.position.set(0.22, 2.75, 0);
  dummy.updateMatrix();
  waylampPieces.push({ geo: lampArm, matrix: dummy.matrix.clone(), color: '#ffc95c' });
  dummy.position.set(0.55, 3.25, 0);
  dummy.updateMatrix();
  waylampPieces.push({ geo: lampOrb, matrix: dummy.matrix.clone(), color: '#5ef2ff' });
  lampPost.dispose();
  lampArm.dispose();
  lampOrb.dispose();

  // Giant Bioluminescent Wonderland Mushroom (curving pale stem, glowing collar, cyan under-gill, spotted cap)
  const shStemLow = new THREE.CylinderGeometry(0.24, 0.42, 1.3, 7);
  const shStemTop = new THREE.CylinderGeometry(0.22, 0.26, 1.15, 7);
  const shCollar = new THREE.TorusGeometry(0.32, 0.08, 5, 10);
  const shGill = new THREE.CylinderGeometry(1.42, 0.24, 0.22, 9);
  const shCap = new THREE.ConeGeometry(1.56, 0.92, 9);
  const shSpot = new THREE.OctahedronGeometry(0.19, 0);
  const shroomPieces: ColoredGeoPiece[] = [];
  dummy.position.set(0, 0.62, 0);
  dummy.rotation.set(0, 0, 0.12);
  dummy.scale.set(1, 1, 1);
  dummy.updateMatrix();
  shroomPieces.push({ geo: shStemLow, matrix: dummy.matrix.clone(), color: '#b8f4ff' });
  dummy.position.set(0.08, 1.65, 0.02);
  dummy.rotation.set(0.06, 0, -0.1);
  dummy.updateMatrix();
  shroomPieces.push({ geo: shStemTop, matrix: dummy.matrix.clone(), color: '#effcff' });
  dummy.position.set(0.06, 1.48, 0.02);
  dummy.rotation.set(Math.PI / 2, 0, 0);
  dummy.updateMatrix();
  shroomPieces.push({ geo: shCollar, matrix: dummy.matrix.clone(), color: '#ffe066' });
  dummy.position.set(0.08, 2.22, 0.02);
  dummy.rotation.set(0, 0, -0.06);
  dummy.updateMatrix();
  shroomPieces.push({ geo: shGill, matrix: dummy.matrix.clone(), color: '#3ff0ff' });
  dummy.position.set(0.08, 2.68, 0.02);
  dummy.rotation.set(0, 0.2, -0.06);
  dummy.updateMatrix();
  shroomPieces.push({ geo: shCap, matrix: dummy.matrix.clone(), color: '#ff4fd8' });
  const spotCols = ['#ffe066', '#4dffa0', '#5ef2ff', '#ffffff'];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.3;
    const rad = i % 2 === 0 ? 0.72 : 1.04;
    dummy.position.set(0.08 + Math.cos(a) * rad, i % 2 === 0 ? 2.86 : 2.66, 0.02 + Math.sin(a) * rad);
    dummy.rotation.set(0.2, a, 0.2);
    dummy.scale.set(1.1, 0.55, 1.1);
    dummy.updateMatrix();
    shroomPieces.push({ geo: shSpot, matrix: dummy.matrix.clone(), color: spotCols[i % spotCols.length] });
  }
  shStemLow.dispose();
  shStemTop.dispose();
  shCollar.dispose();
  shGill.dispose();
  shCap.dispose();
  shSpot.dispose();

  // Wonderland Spiral Bell Wildflower (tall curved neon stem + leaf blades + hanging lantern bloom)
  const flStem = new THREE.CylinderGeometry(0.06, 0.11, 2.1, 5);
  const flLeaf = new THREE.ConeGeometry(0.22, 0.72, 4);
  const flBell = new THREE.ConeGeometry(0.56, 0.78, 7);
  const flCore = new THREE.OctahedronGeometry(0.2, 0);
  const flowerPieces: ColoredGeoPiece[] = [];
  dummy.position.set(0, 1.0, 0);
  dummy.rotation.set(0.18, 0, -0.14);
  dummy.scale.set(1, 1, 1);
  dummy.updateMatrix();
  flowerPieces.push({ geo: flStem, matrix: dummy.matrix.clone(), color: '#4dffa0' });
  for (let i = 0; i < 2; i++) {
    const side = i === 0 ? -1 : 1;
    dummy.position.set(side * 0.24, 0.55 + i * 0.28, 0);
    dummy.rotation.set(0.3, i * 1.9, side * 0.85);
    dummy.scale.set(1, 1, 0.4);
    dummy.updateMatrix();
    flowerPieces.push({ geo: flLeaf, matrix: dummy.matrix.clone(), color: '#2dd4bf' });
  }
  dummy.position.set(0.28, 1.85, 0.26);
  dummy.rotation.set(Math.PI - 0.35, 0, -0.2);
  dummy.scale.set(1, 1, 1);
  dummy.updateMatrix();
  flowerPieces.push({ geo: flBell, matrix: dummy.matrix.clone(), color: '#c084fc' });
  dummy.position.set(0.32, 1.48, 0.32);
  dummy.rotation.set(0, 0.4, 0);
  dummy.updateMatrix();
  flowerPieces.push({ geo: flCore, matrix: dummy.matrix.clone(), color: '#ffe066' });
  flStem.dispose();
  flLeaf.dispose();
  flBell.dispose();
  flCore.dispose();

  // Hopping Data-Rabbit Critter (faces +Z forward)
  const rbBody = new THREE.DodecahedronGeometry(0.32, 0);
  const rbHead = new THREE.DodecahedronGeometry(0.21, 0);
  const rbEar = new THREE.ConeGeometry(0.065, 0.48, 4);
  const rbTail = new THREE.OctahedronGeometry(0.11, 0);
  const rabbitPieces: ColoredGeoPiece[] = [];
  dummy.position.set(0, 0.26, 0);
  dummy.rotation.set(0.15, 0, 0);
  dummy.scale.set(0.86, 0.82, 1.32);
  dummy.updateMatrix();
  rabbitPieces.push({ geo: rbBody, matrix: dummy.matrix.clone(), color: '#eafaff' });
  dummy.position.set(0, 0.46, 0.32);
  dummy.rotation.set(-0.1, 0, 0);
  dummy.scale.set(0.95, 0.9, 1.15);
  dummy.updateMatrix();
  rabbitPieces.push({ geo: rbHead, matrix: dummy.matrix.clone(), color: '#ffffff' });
  for (const sx of [-0.08, 0.08]) {
    dummy.position.set(sx, 0.78, 0.26);
    dummy.rotation.set(-0.22, 0, -sx * 2.2);
    dummy.scale.set(1, 1, 0.65);
    dummy.updateMatrix();
    rabbitPieces.push({ geo: rbEar, matrix: dummy.matrix.clone(), color: '#ff4fd8' });
  }
  dummy.position.set(0, 0.28, -0.4);
  dummy.rotation.set(0, 0, 0);
  dummy.scale.set(1, 1, 1);
  dummy.updateMatrix();
  rabbitPieces.push({ geo: rbTail, matrix: dummy.matrix.clone(), color: '#ffe066' });
  rbBody.dispose();
  rbHead.dispose();
  rbEar.dispose();
  rbTail.dispose();

  // Scuttling Bit-Beetle Critter (iridescent neon carapace + golden crest + antennae)
  const btShell = new THREE.OctahedronGeometry(0.32, 0);
  const btCrest = new THREE.BoxGeometry(0.12, 0.08, 0.52);
  const btHorn = new THREE.ConeGeometry(0.04, 0.24, 4);
  const beetlePieces: ColoredGeoPiece[] = [];
  dummy.position.set(0, 0.16, 0);
  dummy.rotation.set(0, 0, 0);
  dummy.scale.set(0.95, 0.5, 1.25);
  dummy.updateMatrix();
  beetlePieces.push({ geo: btShell, matrix: dummy.matrix.clone(), color: '#4dffa0' });
  dummy.position.set(0, 0.26, 0.02);
  dummy.scale.set(1, 1, 1);
  dummy.updateMatrix();
  beetlePieces.push({ geo: btCrest, matrix: dummy.matrix.clone(), color: '#ffe066' });
  for (const sx of [-0.11, 0.11]) {
    dummy.position.set(sx, 0.2, 0.36);
    dummy.rotation.set(0.95, sx * 1.4, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    beetlePieces.push({ geo: btHorn, matrix: dummy.matrix.clone(), color: '#3ff0ff' });
  }
  btShell.dispose();
  btCrest.dispose();
  btHorn.dispose();

  // Gliding Neon Sky-Manta (soaring figure-8 ribbon ray)
  const mnBody = new THREE.ConeGeometry(0.24, 1.15, 5);
  const mnWing = new THREE.ConeGeometry(0.75, 1.45, 3);
  const mnTail = new THREE.BoxGeometry(0.07, 0.05, 1.25);
  const mantaPieces: ColoredGeoPiece[] = [];
  dummy.position.set(0, 0, 0.12);
  dummy.rotation.set(Math.PI / 2, 0, 0);
  dummy.scale.set(1, 1, 0.45);
  dummy.updateMatrix();
  mantaPieces.push({ geo: mnBody, matrix: dummy.matrix.clone(), color: '#ffe066' });
  for (const side of [-1, 1]) {
    dummy.position.set(side * 0.72, 0.06, -0.05);
    dummy.rotation.set(Math.PI / 2, side * 0.32, side * -Math.PI / 2);
    dummy.scale.set(0.35, 1.1, 1.0);
    dummy.updateMatrix();
    mantaPieces.push({ geo: mnWing, matrix: dummy.matrix.clone(), color: side < 0 ? '#ff4fd8' : '#3ff0ff' });
  }
  dummy.position.set(0, 0, -0.85);
  dummy.rotation.set(0, 0, 0);
  dummy.scale.set(1, 1, 1);
  dummy.updateMatrix();
  mantaPieces.push({ geo: mnTail, matrix: dummy.matrix.clone(), color: '#c084fc' });
  mnBody.dispose();
  mnWing.dispose();
  mnTail.dispose();

  // Colossal Derelict-Motherboard Archway (up to ~40m tall scaled ruin rising above the canopy)
  const caPillar = new THREE.CylinderGeometry(1.15, 1.85, 22, 7);
  const caCap = new THREE.BoxGeometry(12.5, 2.2, 3.2);
  const caTrim = new THREE.BoxGeometry(13.2, 0.45, 3.5);
  const caCrystal = new THREE.OctahedronGeometry(1.8, 0);
  const caVine = new THREE.TorusGeometry(2.6, 0.32, 5, 12);
  const caPieces: ColoredGeoPiece[] = [];
  for (const sx of [-4.6, 4.6]) {
    dummy.position.set(sx, 11, 0);
    dummy.rotation.set(0, 0, sx * 0.015);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    caPieces.push({ geo: caPillar, matrix: dummy.matrix.clone(), color: '#27315c' });
    dummy.position.set(sx, 22.8, 0);
    dummy.rotation.set(0, 0.4, 0);
    dummy.scale.set(0.65, 1.35, 0.65);
    dummy.updateMatrix();
    caPieces.push({ geo: caCrystal, matrix: dummy.matrix.clone(), color: sx < 0 ? '#3ff0ff' : '#ff4fd8' });
  }
  dummy.position.set(0, 21.6, 0);
  dummy.rotation.set(0, 0, 0);
  dummy.scale.set(1, 1, 1);
  dummy.updateMatrix();
  caPieces.push({ geo: caCap, matrix: dummy.matrix.clone(), color: '#39467a' });
  dummy.position.set(0, 22.9, 0);
  dummy.updateMatrix();
  caPieces.push({ geo: caTrim, matrix: dummy.matrix.clone(), color: '#ffe066' });
  dummy.position.set(-4.6, 8.5, 0);
  dummy.rotation.set(Math.PI / 2.2, 0.2, 0);
  dummy.updateMatrix();
  caPieces.push({ geo: caVine, matrix: dummy.matrix.clone(), color: '#4dffa0' });
  caPillar.dispose();
  caCap.dispose();
  caTrim.dispose();
  caCrystal.dispose();
  caVine.dispose();

  // Floating Wonderland Sky-Island (inverted crystal keel + neon meadow cap + mini mushroom spire)
  const siRoot = new THREE.ConeGeometry(4.4, 7.2, 6);
  const siPlate = new THREE.CylinderGeometry(5.1, 4.5, 1.35, 7);
  const siSpire = new THREE.ConeGeometry(1.15, 2.8, 6);
  const siCap = new THREE.ConeGeometry(1.45, 0.85, 7);
  const siPieces: ColoredGeoPiece[] = [];
  dummy.position.set(0, -3.6, 0);
  dummy.rotation.set(Math.PI, 0, 0);
  dummy.scale.set(1, 1, 1);
  dummy.updateMatrix();
  siPieces.push({ geo: siRoot, matrix: dummy.matrix.clone(), color: '#4d46a8' });
  dummy.position.set(0, 0.65, 0);
  dummy.rotation.set(0, 0, 0);
  dummy.updateMatrix();
  siPieces.push({ geo: siPlate, matrix: dummy.matrix.clone(), color: '#2dd4bf' });
  dummy.position.set(1.4, 2.4, -0.8);
  dummy.updateMatrix();
  siPieces.push({ geo: siSpire, matrix: dummy.matrix.clone(), color: '#3ff0ff' });
  dummy.position.set(-1.3, 2.55, 1.1);
  dummy.updateMatrix();
  siPieces.push({ geo: siCap, matrix: dummy.matrix.clone(), color: '#ff4fd8' });
  siRoot.dispose();
  siPlate.dispose();
  siSpire.dispose();
  siCap.dispose();

  // Luminescent Wonderland Firefly / Spore-Wisp
  const wispCore = new THREE.OctahedronGeometry(0.16, 0);
  const wispPieces: ColoredGeoPiece[] = [];
  dummy.position.set(0, 0, 0);
  dummy.rotation.set(0, 0, 0);
  dummy.scale.set(1, 1.4, 1);
  dummy.updateMatrix();
  wispPieces.push({ geo: wispCore, matrix: dummy.matrix.clone(), color: '#ffffff' });
  wispCore.dispose();

  floraGeosCache = {
    fern: mergeColoredPieces(fernPieces),
    bloom: mergeColoredPieces(bloomPieces),
    bamboo: mergeColoredPieces(bambooPieces),
    stone: mergeColoredPieces(stonePieces),
    lantern: mergeColoredPieces(lanternPieces),
    ring: mergeColoredPieces(ringPieces),
    echoBase: mergeColoredPieces(echoBasePieces),
    echoCrystal: mergeColoredPieces(echoCrystalPieces),
    ruinArch: mergeColoredPieces(ruinArchPieces),
    holoShrine: mergeColoredPieces(holoShrinePieces),
    geode: mergeColoredPieces(geodePieces),
    waylamp: mergeColoredPieces(waylampPieces),
    giantShroom: mergeColoredPieces(shroomPieces),
    wonderFlower: mergeColoredPieces(flowerPieces),
    colossalArch: mergeColoredPieces(caPieces),
    skyIsland: mergeColoredPieces(siPieces),
    wisp: mergeColoredPieces(wispPieces),
    dataRabbit: mergeColoredPieces(rabbitPieces),
    bitBeetle: mergeColoredPieces(beetlePieces),
    skyManta: mergeColoredPieces(mantaPieces),
  };
  return floraGeosCache;
}

const MAX_TREES_PER_VARIANT = 64;
const MAX_FERNS = 560;
const MAX_BLOOMS = 460;
const MAX_BAMBOO = 320;
const MAX_STONES = 200;
const MAX_LANTERNS = 180;
const MAX_ARCHES = 90;
const MAX_SHRINES = 90;
const MAX_GEODES = 200;
const MAX_WAYLAMPS = 140;
const MAX_SHROOMS = 420;
const MAX_WONDER_FLOWERS = 440;
const MAX_COLOSSAL_ARCHES = 36;
const MAX_SKY_ISLES = 28;
const MAX_RABBITS = 56;
const MAX_BEETLES = 64;
const MAX_MANTAS = 32;
const MAX_WISPS = 96;
const MAX_RINGS = 32;
const MAX_ECHOES = MEMORY_ECHOES.length;

interface RoamingCritter {
  init: boolean;
  x: number;
  z: number;
  ax: number;
  az: number;
  yaw: number;
  phase: number;
  speed: number;
  scale: number;
  fleeT: number;
}

function makeCritterPool(count: number): RoamingCritter[] {
  return Array.from({ length: count }, (_, i) => ({
    init: false,
    x: 0,
    z: 0,
    ax: 0,
    az: 0,
    yaw: i * 1.1,
    phase: i * 0.87,
    speed: 2.8 + (i % 4) * 0.5,
    scale: 0.85 + (i % 5) * 0.14,
    fleeT: 0,
  }));
}

function pickWildPointNear(px: number, pz: number, seed: number, minR = 26, maxR = 115): { x: number; z: number } | null {
  for (let attempt = 0; attempt < 16; attempt++) {
    const a = hashCell(seed, attempt, 911) * Math.PI * 2;
    const r = minR + hashCell(attempt, seed, 917) * (maxR - minR);
    const wx = px + Math.cos(a) * r;
    const wz = pz + Math.sin(a) * r;
    if (Math.abs(wx) < 1940 && Math.abs(wz) < 1940 && !insideAnySettlement(wx, wz)) {
      return { x: wx, z: wz };
    }
  }
  return null;
}

/**
 * Streams Citadel Memory-Tree groves (8 variations), lush Alice-in-Wonderland flora
 * (giant glowing mushrooms, crystal wildflowers), roaming critters, Boost-Archways, and Memory Echoes at 60 FPS.
 */
export function MemoryWoodsAndFlora({
  playerPos,
  claimedEchoes = [],
}: {
  playerPos: React.MutableRefObject<THREE.Vector3>;
  claimedEchoes?: readonly string[];
}) {
  const bundles = useMemo(() => {
    const out = {} as Record<TreeVariantId, VariantGeoBundle>;
    for (const v of TREE_VARIANT_IDS) out[v] = getVariantBundle(v);
    return out;
  }, []);
  const floraGeos = useMemo(getFloraGeos, []);

  const mats = useMemo(() => ({
    limbMat: patchCurvedMaterial(new THREE.MeshLambertMaterial({ color: '#ffffff', vertexColors: true, flatShading: true })),
    canopyMat: patchCurvedMaterial(new THREE.MeshLambertMaterial({ color: '#ffffff', vertexColors: true, flatShading: true, emissive: '#221c4a', emissiveIntensity: 0.36 })),
    ornamentMat: makeCurvedBasicMaterial({ color: '#ffffff', vertexColors: true, side: THREE.DoubleSide }),
    floraMat: makeCurvedBasicMaterial({ color: '#ffffff', vertexColors: true }),
    stoneMat: patchCurvedMaterial(new THREE.MeshLambertMaterial({ color: '#ffffff', vertexColors: true, flatShading: true, emissive: '#141a33', emissiveIntensity: 0.25 })),
  }), []);

  const treeLimbRefs = useRef<Record<string, THREE.InstancedMesh | null>>({});
  const treeCanopyRefs = useRef<Record<string, THREE.InstancedMesh | null>>({});
  const treeOrnamentRefs = useRef<Record<string, THREE.InstancedMesh | null>>({});
  const fernRef = useRef<THREE.InstancedMesh>(null!);
  const bloomRef = useRef<THREE.InstancedMesh>(null!);
  const bambooRef = useRef<THREE.InstancedMesh>(null!);
  const stoneRef = useRef<THREE.InstancedMesh>(null!);
  const lanternRef = useRef<THREE.InstancedMesh>(null!);
  const archRef = useRef<THREE.InstancedMesh>(null!);
  const shrineRef = useRef<THREE.InstancedMesh>(null!);
  const geodeRef = useRef<THREE.InstancedMesh>(null!);
  const waylampRef = useRef<THREE.InstancedMesh>(null!);
  const shroomRef = useRef<THREE.InstancedMesh>(null!);
  const wonderFlowerRef = useRef<THREE.InstancedMesh>(null!);
  const colossalArchRef = useRef<THREE.InstancedMesh>(null!);
  const skyIslandRef = useRef<THREE.InstancedMesh>(null!);
  const wispRef = useRef<THREE.InstancedMesh>(null!);
  const rabbitRef = useRef<THREE.InstancedMesh>(null!);
  const beetleRef = useRef<THREE.InstancedMesh>(null!);
  const mantaRef = useRef<THREE.InstancedMesh>(null!);
  const ringRef = useRef<THREE.InstancedMesh>(null!);
  const echoBaseRef = useRef<THREE.InstancedMesh>(null!);
  const echoCrystalRef = useRef<THREE.InstancedMesh>(null!);
  const claimedSet = useMemo(() => new Set(claimedEchoes), [claimedEchoes]);

  const rabbits = useRef<RoamingCritter[]>(makeCritterPool(MAX_RABBITS));
  const beetles = useRef<RoamingCritter[]>(makeCritterPool(MAX_BEETLES));
  const mantas = useRef<RoamingCritter[]>(makeCritterPool(MAX_MANTAS));
  const wisps = useRef<RoamingCritter[]>(makeCritterPool(MAX_WISPS));

  const lastGrid = useRef({ cx: 99999, cz: 99999 });
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const tmpColor = useMemo(() => new THREE.Color(), []);

  useFrame(({ clock }, rawDelta) => {
    // Keep uCurveRadius sync active even during initial ticks
    void CURVE_UNIFORMS;
    const dt = Math.min(rawDelta, 0.05);
    const t = clock.elapsedTime;
    const px = playerPos.current.x;
    const pz = playerPos.current.z;
    const gcx = Math.round(px / 28);
    const gcz = Math.round(pz / 28);

    // Gently bob floating lanterns & animate the 16 Memory Echo Obelisks
    if (lanternRef.current && lanternRef.current.count > 0) {
      lanternRef.current.position.y = Math.sin(t * 2.1) * 0.25;
    }
    if (echoBaseRef.current && echoCrystalRef.current) {
      echoBaseRef.current.count = MAX_ECHOES;
      echoCrystalRef.current.count = MAX_ECHOES;
      for (let i = 0; i < MAX_ECHOES; i++) {
        const ec = MEMORY_ECHOES[i];
        const claimed = claimedSet.has(ec.id);
        dummy.position.set(ec.x, 0, ec.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        echoBaseRef.current.setMatrixAt(i, dummy.matrix);
        tmpColor.set(claimed ? '#ffd866' : ec.color);
        echoBaseRef.current.setColorAt(i, tmpColor);

        dummy.position.set(ec.x, (claimed ? 2.1 : 2.7) + Math.sin(t * 2.4 + i) * 0.35, ec.z);
        dummy.rotation.set(0, t * (claimed ? 0.5 : 1.35) + i, 0);
        dummy.scale.setScalar(claimed ? 0.68 : 1.0);
        dummy.updateMatrix();
        echoCrystalRef.current.setMatrixAt(i, dummy.matrix);
        echoCrystalRef.current.setColorAt(i, tmpColor);
      }
      echoBaseRef.current.instanceMatrix.needsUpdate = true;
      echoCrystalRef.current.instanceMatrix.needsUpdate = true;
      if (echoBaseRef.current.instanceColor) echoBaseRef.current.instanceColor.needsUpdate = true;
      if (echoCrystalRef.current.instanceColor) echoCrystalRef.current.instanceColor.needsUpdate = true;
    }

    // Animate Alice-in-Wonderland critters (zero per-frame heap allocations)
    if (rabbitRef.current) {
      let rCount = 0;
      for (let i = 0; i < rabbits.current.length; i++) {
        const rb = rabbits.current[i];
        const dx = rb.x - px;
        const dz = rb.z - pz;
        const d2 = dx * dx + dz * dz;
        if (!rb.init || d2 > 140 * 140) {
          const spot = pickWildPointNear(px, pz, i * 19 + gcx * 7 + gcz * 13);
          if (!spot) {
            rb.init = false;
            continue;
          }
          rb.init = true;
          rb.x = spot.x;
          rb.z = spot.z;
          rb.ax = spot.x;
          rb.az = spot.z;
          rb.fleeT = 0;
        }
        if (d2 < 11 * 11 && rb.fleeT <= 0.1) {
          rb.yaw = Math.atan2(rb.x - px, rb.z - pz);
          rb.fleeT = 1.8;
        }
        rb.fleeT = Math.max(0, rb.fleeT - dt);
        const speed = rb.fleeT > 0 ? 11.5 : 3.2;
        if (rb.fleeT <= 0) rb.yaw += Math.sin(t * 0.75 + i * 1.9) * 1.15 * dt;
        const nx = rb.x + Math.sin(rb.yaw) * speed * dt;
        const nz = rb.z + Math.cos(rb.yaw) * speed * dt;
        if (Math.abs(nx) > 1950 || Math.abs(nz) > 1950 || insideAnySettlement(nx, nz)) {
          rb.yaw += Math.PI * 0.72;
        } else {
          rb.x = nx;
          rb.z = nz;
        }
        rb.phase += dt * (rb.fleeT > 0 ? 10.5 : 5.6);
        const hop = Math.abs(Math.sin(rb.phase));
        const hopY = hop * (rb.fleeT > 0 ? 1.35 : 0.72);
        dummy.position.set(rb.x, hopY, rb.z);
        dummy.rotation.set(-Math.cos(rb.phase) * 0.24, rb.yaw, 0);
        dummy.scale.setScalar(rb.scale * 1.15);
        dummy.updateMatrix();
        rabbitRef.current.setMatrixAt(rCount++, dummy.matrix);
      }
      rabbitRef.current.count = rCount;
      rabbitRef.current.instanceMatrix.needsUpdate = true;
    }

    if (beetleRef.current) {
      let bCount = 0;
      for (let i = 0; i < beetles.current.length; i++) {
        const bt = beetles.current[i];
        const dx = bt.x - px;
        const dz = bt.z - pz;
        if (!bt.init || dx * dx + dz * dz > 130 * 130) {
          const spot = pickWildPointNear(px, pz, i * 29 + gcx * 11 + gcz * 5, 18, 105);
          if (!spot) {
            bt.init = false;
            continue;
          }
          bt.init = true;
          bt.x = spot.x;
          bt.z = spot.z;
        }
        bt.yaw += Math.sin(t * 1.35 + i * 2.3) * 1.75 * dt;
        const nx = bt.x + Math.sin(bt.yaw) * bt.speed * dt;
        const nz = bt.z + Math.cos(bt.yaw) * bt.speed * dt;
        if (Math.abs(nx) > 1950 || Math.abs(nz) > 1950 || insideAnySettlement(nx, nz)) {
          bt.yaw += Math.PI * 0.65;
        } else {
          bt.x = nx;
          bt.z = nz;
        }
        dummy.position.set(bt.x, 0.03 + Math.abs(Math.sin(t * 9 + i)) * 0.05, bt.z);
        dummy.rotation.set(0, bt.yaw, Math.sin(t * 12 + i) * 0.06);
        dummy.scale.setScalar(bt.scale);
        dummy.updateMatrix();
        beetleRef.current.setMatrixAt(bCount++, dummy.matrix);
      }
      beetleRef.current.count = bCount;
      beetleRef.current.instanceMatrix.needsUpdate = true;
    }

    if (mantaRef.current) {
      let mCount = 0;
      for (let i = 0; i < mantas.current.length; i++) {
        const mn = mantas.current[i];
        const dx = mn.ax - px;
        const dz = mn.az - pz;
        if (!mn.init || dx * dx + dz * dz > 185 * 185) {
          const spot = pickWildPointNear(px, pz, i * 37 + gcx * 3 + gcz * 17, 24, 145);
          if (!spot) {
            mn.init = false;
            continue;
          }
          mn.init = true;
          mn.ax = spot.x;
          mn.az = spot.z;
        }
        const orbitR = 16 + (i % 4) * 7;
        const ang = t * (0.28 + (i % 3) * 0.07) + i * 1.7;
        const mx = mn.ax + Math.cos(ang) * orbitR;
        const mz = mn.az + Math.sin(ang * 0.5) * orbitR * 0.85;
        const vx = -Math.sin(ang) * orbitR;
        const vz = Math.cos(ang * 0.5) * 0.5 * orbitR * 0.85;
        const yaw = Math.atan2(vx, vz);
        const my = 9.5 + (i % 4) * 3.2 + Math.sin(t * 1.4 + i) * 1.4;
        dummy.position.set(mx, my, mz);
        dummy.rotation.set(0.08 * Math.sin(t * 1.2 + i), yaw, Math.sin(ang) * 0.34);
        const s = mn.scale * 1.65;
        dummy.scale.set(s, s * (0.82 + Math.sin(t * 4.2 + i) * 0.24), s);
        dummy.updateMatrix();
        mantaRef.current.setMatrixAt(mCount++, dummy.matrix);
      }
      mantaRef.current.count = mCount;
      mantaRef.current.instanceMatrix.needsUpdate = true;
    }

    if (skyIslandRef.current && skyIslandRef.current.count > 0) {
      skyIslandRef.current.position.y = Math.sin(t * 0.72) * 1.15;
    }

    if (wispRef.current) {
      const wispCols = ['#ffe066', '#4dffa0', '#ff4fd8', '#3ff0ff'];
      let wCount = 0;
      for (let i = 0; i < wisps.current.length; i++) {
        const ws = wisps.current[i];
        const dx = ws.ax - px;
        const dz = ws.az - pz;
        if (!ws.init || dx * dx + dz * dz > 140 * 140) {
          const spot = pickWildPointNear(px, pz, i * 41 + gcx * 13 + gcz * 7, 12, 115);
          if (!spot) {
            ws.init = false;
            continue;
          }
          ws.init = true;
          ws.ax = spot.x;
          ws.az = spot.z;
        }
        const ox = ws.ax + Math.cos(t * 0.9 + ws.phase) * 3.5;
        const oz = ws.az + Math.sin(t * 0.8 + ws.phase * 1.3) * 3.5;
        const oy = 1.2 + (i % 5) * 0.9 + Math.sin(t * 1.8 + ws.phase) * 0.65;
        dummy.position.set(ox, oy, oz);
        dummy.rotation.set(0, t * 2.2 + i, 0);
        dummy.scale.setScalar(ws.scale * (0.75 + 0.35 * Math.sin(t * 3.2 + i)));
        dummy.updateMatrix();
        tmpColor.set(wispCols[i % wispCols.length]);
        wispRef.current.setMatrixAt(wCount, dummy.matrix);
        wispRef.current.setColorAt(wCount, tmpColor);
        wCount++;
      }
      wispRef.current.count = wCount;
      wispRef.current.instanceMatrix.needsUpdate = true;
      if (wispRef.current.instanceColor) wispRef.current.instanceColor.needsUpdate = true;
    }

    if (gcx === lastGrid.current.cx && gcz === lastGrid.current.cz) return;
    lastGrid.current.cx = gcx;
    lastGrid.current.cz = gcz;

    // 1. Update 8 Memory Tree variant pools
    const nearbyTrees = memoryTreesNear(px, pz, 230);
    const grouped: Record<TreeVariantId, MemoryTreePlacement[]> = {
      wireframe: [], dream: [], acid: [], ukiyoe: [],
      cathedral: [], crt: [], kintsugi: [], biolume: [],
    };
    for (const tr of nearbyTrees) grouped[tr.variant].push(tr);

    for (const v of TREE_VARIANT_IDS) {
      const items = grouped[v];
      const n = Math.min(items.length, MAX_TREES_PER_VARIANT);
      const lMesh = treeLimbRefs.current[v];
      const cMesh = treeCanopyRefs.current[v];
      const oMesh = treeOrnamentRefs.current[v];
      if (!lMesh || !cMesh || !oMesh) continue;
      lMesh.count = n;
      cMesh.count = n;
      oMesh.count = n;
      for (let i = 0; i < n; i++) {
        const it = items[i];
        dummy.position.set(it.x, 0, it.z);
        dummy.rotation.set(0, it.yaw, 0);
        dummy.scale.setScalar(it.scale);
        dummy.updateMatrix();
        tmpColor.set(it.tint);
        lMesh.setMatrixAt(i, dummy.matrix);
        cMesh.setMatrixAt(i, dummy.matrix);
        oMesh.setMatrixAt(i, dummy.matrix);
        cMesh.setColorAt(i, tmpColor);
      }
      lMesh.instanceMatrix.needsUpdate = true;
      cMesh.instanceMatrix.needsUpdate = true;
      oMesh.instanceMatrix.needsUpdate = true;
      if (cMesh.instanceColor) cMesh.instanceColor.needsUpdate = true;
    }

    // 2. Populate lush Alice-in-Wonderland flora (colossal mushroom clusters, mega-arches, sky-islands, spiral bells, ferns, geodes)
    const cMinX = Math.floor((px - 205) / CELL_SIZE);
    const cMaxX = Math.floor((px + 205) / CELL_SIZE);
    const cMinZ = Math.floor((pz - 205) / CELL_SIZE);
    const cMaxZ = Math.floor((pz + 205) / CELL_SIZE);

    let fIdx = 0, bIdx = 0, bmIdx = 0, sIdx = 0, lIdx = 0, aIdx = 0, shIdx = 0, gIdx = 0, wIdx = 0;
    let mshIdx = 0, wfIdx = 0, caIdx = 0, siIdx = 0;
    for (let cx = cMinX; cx <= cMaxX; cx++) {
      for (let cz = cMinZ; cz <= cMaxZ; cz++) {
        // Colossal Mother-Arches & Floating Sky-Islands anchored cleanly across wild cells
        const archRoll = hashCell(cx, cz, 701);
        if (archRoll > 0.32 && caIdx < MAX_COLOSSAL_ARCHES) {
          const ax = cx * CELL_SIZE + hashCell(cx, cz, 702) * CELL_SIZE;
          const az = cz * CELL_SIZE + hashCell(cx, cz, 703) * CELL_SIZE;
          if ((ax - px) * (ax - px) + (az - pz) * (az - pz) <= 215 * 215 && Math.abs(ax) < 1940 && Math.abs(az) < 1940 && !insideAnySettlement(ax, az)) {
            dummy.position.set(ax, 0, az);
            dummy.rotation.set(0, hashCell(cx, cz, 704) * Math.PI * 2, 0);
            dummy.scale.setScalar(1.0 + hashCell(cx, cz, 705) * 0.72);
            dummy.updateMatrix();
            colossalArchRef.current?.setMatrixAt(caIdx++, dummy.matrix);
          }
        }
        const skyRoll = hashCell(cx, cz, 711);
        if (skyRoll > 0.36 && siIdx < MAX_SKY_ISLES) {
          const sx = cx * CELL_SIZE + hashCell(cx, cz, 712) * CELL_SIZE;
          const sz = cz * CELL_SIZE + hashCell(cx, cz, 713) * CELL_SIZE;
          if ((sx - px) * (sx - px) + (sz - pz) * (sz - pz) <= 220 * 220 && Math.abs(sx) < 1950 && Math.abs(sz) < 1950) {
            const sy = 19 + hashCell(cx, cz, 714) * 23;
            dummy.position.set(sx, sy, sz);
            dummy.rotation.set(0, hashCell(cx, cz, 715) * Math.PI * 2, 0);
            dummy.scale.setScalar(1.15 + hashCell(cx, cz, 716) * 1.45);
            dummy.updateMatrix();
            skyIslandRef.current?.setMatrixAt(siIdx++, dummy.matrix);
          }
        }

        for (let k = 0; k < 52; k++) {
          const rx = hashCell(cx, cz, 800 + k * 5);
          const rz = hashCell(cx, cz, 801 + k * 5);
          const fx = cx * CELL_SIZE + rx * CELL_SIZE;
          const fz = cz * CELL_SIZE + rz * CELL_SIZE;
          if ((fx - px) * (fx - px) + (fz - pz) * (fz - pz) > 190 * 190) continue;
          if (Math.abs(fx) > 1970 || Math.abs(fz) > 1970 || insideAnySettlement(fx, fz)) continue;

          const kindRoll = hashCell(cx, cz, 802 + k * 5);
          const yaw = hashCell(cx, cz, 803 + k * 5) * Math.PI * 2;
          const sc = 0.76 + hashCell(cx, cz, 804 + k * 5) * 0.84;
          const isGiantShroom = kindRoll >= 0.36 && kindRoll < 0.54;
          dummy.position.set(fx, 0, fz);
          dummy.rotation.set(0, yaw, 0);
          dummy.scale.setScalar(isGiantShroom ? 2.1 + hashCell(cx, cz, 804 + k * 5) * 2.1 : sc);
          dummy.updateMatrix();

          if (kindRoll < 0.16 && fIdx < MAX_FERNS) {
            fernRef.current?.setMatrixAt(fIdx++, dummy.matrix);
          } else if (kindRoll < 0.26 && bIdx < MAX_BLOOMS) {
            bloomRef.current?.setMatrixAt(bIdx++, dummy.matrix);
          } else if (kindRoll < 0.36 && wfIdx < MAX_WONDER_FLOWERS) {
            wonderFlowerRef.current?.setMatrixAt(wfIdx++, dummy.matrix);
          } else if (isGiantShroom && mshIdx < MAX_SHROOMS) {
            shroomRef.current?.setMatrixAt(mshIdx++, dummy.matrix);
            // Fairy-ring companion mushrooms tucked beside Mother Toadstool
            for (let c = 0; c < 2 && mshIdx < MAX_SHROOMS; c++) {
              const ca = yaw + c * 2.2 + 0.8;
              dummy.position.set(fx + Math.cos(ca) * 2.6, 0, fz + Math.sin(ca) * 2.6);
              dummy.rotation.set(0, ca, 0);
              dummy.scale.setScalar(0.75 + c * 0.55);
              dummy.updateMatrix();
              shroomRef.current?.setMatrixAt(mshIdx++, dummy.matrix);
            }
          } else if (kindRoll < 0.66 && bmIdx < MAX_BAMBOO) {
            bambooRef.current?.setMatrixAt(bmIdx++, dummy.matrix);
          } else if (kindRoll < 0.74 && sIdx < MAX_STONES) {
            stoneRef.current?.setMatrixAt(sIdx++, dummy.matrix);
          } else if (kindRoll < 0.80 && lIdx < MAX_LANTERNS) {
            lanternRef.current?.setMatrixAt(lIdx++, dummy.matrix);
          } else if (kindRoll < 0.87 && gIdx < MAX_GEODES) {
            geodeRef.current?.setMatrixAt(gIdx++, dummy.matrix);
          } else if (kindRoll < 0.92 && wIdx < MAX_WAYLAMPS) {
            waylampRef.current?.setMatrixAt(wIdx++, dummy.matrix);
          } else if (kindRoll < 0.96 && aIdx < MAX_ARCHES) {
            archRef.current?.setMatrixAt(aIdx++, dummy.matrix);
          } else if (shIdx < MAX_SHRINES) {
            shrineRef.current?.setMatrixAt(shIdx++, dummy.matrix);
          }
        }
      }
    }

    if (colossalArchRef.current) { colossalArchRef.current.count = caIdx; colossalArchRef.current.instanceMatrix.needsUpdate = true; }
    if (skyIslandRef.current) { skyIslandRef.current.count = siIdx; skyIslandRef.current.instanceMatrix.needsUpdate = true; }
    if (fernRef.current) { fernRef.current.count = fIdx; fernRef.current.instanceMatrix.needsUpdate = true; }
    if (bloomRef.current) { bloomRef.current.count = bIdx; bloomRef.current.instanceMatrix.needsUpdate = true; }
    if (wonderFlowerRef.current) { wonderFlowerRef.current.count = wfIdx; wonderFlowerRef.current.instanceMatrix.needsUpdate = true; }
    if (shroomRef.current) { shroomRef.current.count = mshIdx; shroomRef.current.instanceMatrix.needsUpdate = true; }
    if (bambooRef.current) { bambooRef.current.count = bmIdx; bambooRef.current.instanceMatrix.needsUpdate = true; }
    if (stoneRef.current) { stoneRef.current.count = sIdx; stoneRef.current.instanceMatrix.needsUpdate = true; }
    if (lanternRef.current) { lanternRef.current.count = lIdx; lanternRef.current.instanceMatrix.needsUpdate = true; }
    if (geodeRef.current) { geodeRef.current.count = gIdx; geodeRef.current.instanceMatrix.needsUpdate = true; }
    if (waylampRef.current) { waylampRef.current.count = wIdx; waylampRef.current.instanceMatrix.needsUpdate = true; }
    if (archRef.current) { archRef.current.count = aIdx; archRef.current.instanceMatrix.needsUpdate = true; }
    if (shrineRef.current) { shrineRef.current.count = shIdx; shrineRef.current.instanceMatrix.needsUpdate = true; }

    // 3. Populate Overclock Boost-Archways
    const nearbyRings = boostRingsNear(px, pz, 185);
    if (ringRef.current) {
      const rn = Math.min(nearbyRings.length, MAX_RINGS);
      ringRef.current.count = rn;
      for (let i = 0; i < rn; i++) {
        const rg = nearbyRings[i];
        dummy.position.set(rg.x, 0, rg.z);
        dummy.rotation.set(0, rg.yaw, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        tmpColor.set(rg.color);
        ringRef.current.setMatrixAt(i, dummy.matrix);
        ringRef.current.setColorAt(i, tmpColor);
      }
      ringRef.current.instanceMatrix.needsUpdate = true;
      if (ringRef.current.instanceColor) ringRef.current.instanceColor.needsUpdate = true;
    }
  });

  // Unused curve helper import guard for static reference
  void curveDrop;
  void CITY_CURVE_RADIUS;

  return (
    <group>
      {TREE_VARIANT_IDS.map((v) => (
        <group key={`tv-${v}`}>
          <instancedMesh
            ref={(el) => { treeLimbRefs.current[v] = el; }}
            args={[bundles[v].limbs, mats.limbMat, MAX_TREES_PER_VARIANT]}
            count={0}
            frustumCulled={false}
          />
          <instancedMesh
            ref={(el) => { treeCanopyRefs.current[v] = el; }}
            args={[bundles[v].canopy, mats.canopyMat, MAX_TREES_PER_VARIANT]}
            count={0}
            frustumCulled={false}
          />
          <instancedMesh
            ref={(el) => { treeOrnamentRefs.current[v] = el; }}
            args={[bundles[v].ornament, mats.ornamentMat, MAX_TREES_PER_VARIANT]}
            count={0}
            frustumCulled={false}
          />
        </group>
      ))}
      <instancedMesh ref={fernRef} args={[floraGeos.fern, mats.floraMat, MAX_FERNS]} count={0} frustumCulled={false} />
      <instancedMesh ref={bloomRef} args={[floraGeos.bloom, mats.floraMat, MAX_BLOOMS]} count={0} frustumCulled={false} />
      <instancedMesh ref={wonderFlowerRef} args={[floraGeos.wonderFlower, mats.ornamentMat, MAX_WONDER_FLOWERS]} count={0} frustumCulled={false} />
      <instancedMesh ref={shroomRef} args={[floraGeos.giantShroom, mats.ornamentMat, MAX_SHROOMS]} count={0} frustumCulled={false} />
      <instancedMesh ref={colossalArchRef} args={[floraGeos.colossalArch, mats.stoneMat, MAX_COLOSSAL_ARCHES]} count={0} frustumCulled={false} />
      <instancedMesh ref={skyIslandRef} args={[floraGeos.skyIsland, mats.ornamentMat, MAX_SKY_ISLES]} count={0} frustumCulled={false} />
      <instancedMesh ref={wispRef} args={[floraGeos.wisp, mats.ornamentMat, MAX_WISPS]} count={0} frustumCulled={false} />
      <instancedMesh ref={rabbitRef} args={[floraGeos.dataRabbit, mats.floraMat, MAX_RABBITS]} count={0} frustumCulled={false} />
      <instancedMesh ref={beetleRef} args={[floraGeos.bitBeetle, mats.floraMat, MAX_BEETLES]} count={0} frustumCulled={false} />
      <instancedMesh ref={mantaRef} args={[floraGeos.skyManta, mats.ornamentMat, MAX_MANTAS]} count={0} frustumCulled={false} />
      <instancedMesh ref={bambooRef} args={[floraGeos.bamboo, mats.floraMat, MAX_BAMBOO]} count={0} frustumCulled={false} />
      <instancedMesh ref={stoneRef} args={[floraGeos.stone, mats.stoneMat, MAX_STONES]} count={0} frustumCulled={false} />
      <instancedMesh ref={lanternRef} args={[floraGeos.lantern, mats.ornamentMat, MAX_LANTERNS]} count={0} frustumCulled={false} />
      <instancedMesh ref={geodeRef} args={[floraGeos.geode, mats.ornamentMat, MAX_GEODES]} count={0} frustumCulled={false} />
      <instancedMesh ref={waylampRef} args={[floraGeos.waylamp, mats.ornamentMat, MAX_WAYLAMPS]} count={0} frustumCulled={false} />
      <instancedMesh ref={archRef} args={[floraGeos.ruinArch, mats.stoneMat, MAX_ARCHES]} count={0} frustumCulled={false} />
      <instancedMesh ref={shrineRef} args={[floraGeos.holoShrine, mats.ornamentMat, MAX_SHRINES]} count={0} frustumCulled={false} />
      <instancedMesh ref={ringRef} args={[floraGeos.ring, mats.ornamentMat, MAX_RINGS]} count={0} frustumCulled={false} />
      <instancedMesh ref={echoBaseRef} args={[floraGeos.echoBase, mats.stoneMat, MAX_ECHOES]} count={0} frustumCulled={false} />
      <instancedMesh ref={echoCrystalRef} args={[floraGeos.echoCrystal, mats.ornamentMat, MAX_ECHOES]} count={0} frustumCulled={false} />
    </group>
  );
}
