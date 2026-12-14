import { useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { CURVE_UNIFORMS, makeCurvedBasicMaterial, patchCurvedMaterial } from '../art/curvature';
import type { BoxCollider, Circle } from './colliders';
import { CITY_TOWERS, STATIONS } from './layout';
import { isInsideRomanOpenSpace, ROMAN_LANDMARK_CIRCLES } from './RomanLandmarks';

export const CITY_NPC_PER_BUILDING = 0.20;
export const WILD_ANIMAL_PER_FLORA = 0.10;

export const CACHE_CITY_BUILDING_COUNT = 220; // 24 CITY_TOWERS + 196 DenseCityDistrict
export const CAPITAL_BUILDING_COUNT = 140;    // 24 settlementBuildings + 116 DenseCityDistrict
export const SATELLITE_BUILDING_COUNT = 50;   // 14 settlementBuildings + 36 DenseCityDistrict

export const CACHE_CITY_OUTER_R = 185;
export const CACHE_CITY_WILDS_MIN_R = 232;
export const CAPITAL_OUTER_R = 155;
export const CAPITAL_WILDS_MIN_R = 198;
export const SATELLITE_OUTER_R = 74;
export const SATELLITE_WILDS_MIN_R = 108;

export function permittedCityNpcs(buildingCount: number): number {
  return Math.floor(buildingCount * CITY_NPC_PER_BUILDING);
}

export function permittedWildAnimals(treeCount: number, mushroomCount: number): number {
  return Math.floor((treeCount + mushroomCount) * WILD_ANIMAL_PER_FLORA);
}

function hash(seed: number, i: number, salt = 0): number {
  let h = (Math.imul(seed, 374761393) + Math.imul(i + 1, 668265263) + Math.imul(salt + 1, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

interface Piece {
  geo: THREE.BufferGeometry;
  matrix: THREE.Matrix4;
  color: string;
}

function mergePieces(pieces: Piece[]): THREE.BufferGeometry {
  const parts: { pos: Float32Array; norm: Float32Array; count: number; col: THREE.Color }[] = [];
  let total = 0;
  for (const p of pieces) {
    const g = p.geo.index ? p.geo.toNonIndexed() : p.geo.clone();
    g.applyMatrix4(p.matrix);
    g.computeVertexNormals();
    const pos = g.getAttribute('position') as THREE.BufferAttribute;
    const norm = g.getAttribute('normal') as THREE.BufferAttribute;
    parts.push({
      pos: pos.array as Float32Array,
      norm: norm.array as Float32Array,
      count: pos.count,
      col: new THREE.Color(p.color),
    });
    total += pos.count;
    if (p.geo.index || g !== p.geo) g.dispose();
  }
  const positions = new Float32Array(total * 3);
  const normals = new Float32Array(total * 3);
  const colors = new Float32Array(total * 3);
  let off = 0;
  for (const part of parts) {
    positions.set(part.pos, off * 3);
    normals.set(part.norm, off * 3);
    for (let i = 0; i < part.count; i++) {
      const idx = (off + i) * 3;
      colors[idx] = part.col.r;
      colors[idx + 1] = part.col.g;
      colors[idx + 2] = part.col.b;
    }
    off += part.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  out.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return out;
}

interface ArchGeoBundle {
  arcologyBody: THREE.BufferGeometry;
  arcologyTrim: THREE.BufferGeometry;
  tenementBody: THREE.BufferGeometry;
  tenementTrim: THREE.BufferGeometry;
  spireBody: THREE.BufferGeometry;
  spireTrim: THREE.BufferGeometry;
}

let cachedArchGeos: ArchGeoBundle | null = null;

function getArchGeos(): ArchGeoBundle {
  if (cachedArchGeos) return cachedArchGeos;
  const dummy = new THREE.Object3D();

  // 1. Stepped Cyberpunk Arcology (podium + tiered skyscraper + upper crown + spire + vertical holo-banners)
  const pod = new THREE.BoxGeometry(1.36, 0.22, 1.36);
  const shaft = new THREE.BoxGeometry(1.0, 0.72, 1.0);
  const crown = new THREE.BoxGeometry(0.68, 0.22, 0.68);
  const ant = new THREE.CylinderGeometry(0.025, 0.075, 0.26, 4);
  const arcBodyPieces: Piece[] = [];
  dummy.position.set(0, 0.11, 0);
  dummy.rotation.set(0, 0, 0);
  dummy.scale.set(1, 1, 1);
  dummy.updateMatrix();
  arcBodyPieces.push({ geo: pod, matrix: dummy.matrix.clone(), color: '#171d3d' });
  dummy.position.set(0, 0.56, 0);
  dummy.updateMatrix();
  arcBodyPieces.push({ geo: shaft, matrix: dummy.matrix.clone(), color: '#242e5c' });
  dummy.position.set(0, 0.99, 0);
  dummy.updateMatrix();
  arcBodyPieces.push({ geo: crown, matrix: dummy.matrix.clone(), color: '#2f3d75' });
  dummy.position.set(0, 1.22, 0);
  dummy.updateMatrix();
  arcBodyPieces.push({ geo: ant, matrix: dummy.matrix.clone(), color: '#4c5f9e' });
  pod.dispose();
  shaft.dispose();
  crown.dispose();
  ant.dispose();

  const band = new THREE.BoxGeometry(1.03, 0.022, 1.03);
  const crownBand = new THREE.BoxGeometry(0.72, 0.032, 0.72);
  const holoSign = new THREE.BoxGeometry(0.18, 0.36, 0.05);
  const arcTrimPieces: Piece[] = [];
  for (const by of [0.34, 0.52, 0.72, 0.88]) {
    dummy.position.set(0, by, 0);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    arcTrimPieces.push({ geo: band, matrix: dummy.matrix.clone(), color: '#ffffff' });
  }
  dummy.position.set(0, 1.08, 0);
  dummy.updateMatrix();
  arcTrimPieces.push({ geo: crownBand, matrix: dummy.matrix.clone(), color: '#ffffff' });
  for (const sz of [-0.53, 0.53]) {
    dummy.position.set(0.24, 0.56, sz);
    dummy.updateMatrix();
    arcTrimPieces.push({ geo: holoSign, matrix: dummy.matrix.clone(), color: '#ffffff' });
  }
  band.dispose();
  crownBand.dispose();
  holoSign.dispose();

  // 2. Stacked Megaton / Night-City Canyon Tenement Block
  const tenBase = new THREE.BoxGeometry(1.32, 0.68, 1.1);
  const tenAwning = new THREE.BoxGeometry(1.42, 0.07, 0.32);
  const tenRoof = new THREE.BoxGeometry(0.92, 0.22, 0.78);
  const tenBodyPieces: Piece[] = [];
  dummy.position.set(0, 0.34, 0);
  dummy.rotation.set(0, 0, 0);
  dummy.scale.set(1, 1, 1);
  dummy.updateMatrix();
  tenBodyPieces.push({ geo: tenBase, matrix: dummy.matrix.clone(), color: '#21294f' });
  dummy.position.set(0, 0.24, 0.62);
  dummy.rotation.set(0.24, 0, 0);
  dummy.updateMatrix();
  tenBodyPieces.push({ geo: tenAwning, matrix: dummy.matrix.clone(), color: '#38467a' });
  dummy.position.set(0, 0.78, 0);
  dummy.rotation.set(0, 0, 0);
  dummy.updateMatrix();
  tenBodyPieces.push({ geo: tenRoof, matrix: dummy.matrix.clone(), color: '#1b2242' });
  tenBase.dispose();
  tenAwning.dispose();
  tenRoof.dispose();

  const tenWin = new THREE.BoxGeometry(1.35, 0.032, 1.13);
  const tenBill = new THREE.BoxGeometry(0.58, 0.16, 0.06);
  const tenTrimPieces: Piece[] = [];
  for (const wy of [0.38, 0.56, 0.69]) {
    dummy.position.set(0, wy, 0);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    tenTrimPieces.push({ geo: tenWin, matrix: dummy.matrix.clone(), color: '#ffffff' });
  }
  dummy.position.set(0, 0.47, 0.58);
  dummy.updateMatrix();
  tenTrimPieces.push({ geo: tenBill, matrix: dummy.matrix.clone(), color: '#ffffff' });
  tenWin.dispose();
  tenBill.dispose();

  // 3. Monolithic Cathedral Spire / Watchtower
  const spShaft = new THREE.CylinderGeometry(0.32, 0.74, 1.0, 6);
  const spFin = new THREE.BoxGeometry(0.18, 0.58, 0.42);
  const spBodyPieces: Piece[] = [];
  dummy.position.set(0, 0.5, 0);
  dummy.rotation.set(0, 0, 0);
  dummy.scale.set(1, 1, 1);
  dummy.updateMatrix();
  spBodyPieces.push({ geo: spShaft, matrix: dummy.matrix.clone(), color: '#273161' });
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    dummy.position.set(Math.cos(a) * 0.58, 0.29, Math.sin(a) * 0.58);
    dummy.rotation.set(0, -a + Math.PI / 2, 0);
    dummy.updateMatrix();
    spBodyPieces.push({ geo: spFin, matrix: dummy.matrix.clone(), color: '#1a2145' });
  }
  spShaft.dispose();
  spFin.dispose();

  const spRing = new THREE.TorusGeometry(0.46, 0.045, 5, 10);
  const spTip = new THREE.ConeGeometry(0.24, 0.34, 4);
  const spTrimPieces: Piece[] = [];
  for (const ry of [0.58, 0.86]) {
    dummy.position.set(0, ry, 0);
    dummy.rotation.set(Math.PI / 2, 0, 0);
    dummy.scale.setScalar(ry > 0.7 ? 0.78 : 1.0);
    dummy.updateMatrix();
    spTrimPieces.push({ geo: spRing, matrix: dummy.matrix.clone(), color: '#ffffff' });
  }
  dummy.position.set(0, 1.15, 0);
  dummy.rotation.set(0, Math.PI / 4, 0);
  dummy.scale.set(1, 1, 1);
  dummy.updateMatrix();
  spTrimPieces.push({ geo: spTip, matrix: dummy.matrix.clone(), color: '#ffffff' });
  spRing.dispose();
  spTip.dispose();

  cachedArchGeos = {
    arcologyBody: mergePieces(arcBodyPieces),
    arcologyTrim: mergePieces(arcTrimPieces),
    tenementBody: mergePieces(tenBodyPieces),
    tenementTrim: mergePieces(tenTrimPieces),
    spireBody: mergePieces(spBodyPieces),
    spireTrim: mergePieces(spTrimPieces),
  };
  return cachedArchGeos;
}

export interface PlacedBuilding {
  kind: 0 | 1 | 2;
  x: number;
  z: number;
  w: number;
  h: number;
  d: number;
  yaw: number;
  trimCol: string;
}

export const CACHE_CITY_QUARTER_OBELISKS: readonly { x: number; z: number; r: number }[] = [
  { x: -42, z: 40, r: 1.45 },
  { x: -42, z: -40, r: 1.45 },
  { x: 42, z: 40, r: 1.45 },
  { x: 42, z: -40, r: 1.45 },
];

const CACHE_CLEAR_LOTS: readonly { x: number; z: number }[] = [
  { x: -29, z: 42 },
  { x: 29, z: 40 },
  { x: 30, z: 2 },
  { x: -28, z: -44 },
];

const BIOME_WALL_TINT: Record<'cache' | 'capital' | 'satellite', string> = {
  cache: '#dce8ff',
  capital: '#e8ecff',
  satellite: '#d6deff',
};

export function computeDenseCityBuildings({
  centerX,
  centerZ,
  count,
  minR,
  maxR,
  clearCorridorHalfW,
  accent,
  secondary,
  seed,
  style,
}: {
  centerX: number;
  centerZ: number;
  count: number;
  minR: number;
  maxR: number;
  clearCorridorHalfW: number;
  accent: string;
  secondary: string;
  seed: number;
  style: 'cache' | 'capital' | 'satellite';
}): PlacedBuilding[] {
  const out: PlacedBuilding[] = [];
  const palette = [accent, secondary, '#e6b868', '#5cb4c2'];
  const minSpacing = style === 'satellite' ? 5.8 : 9.2;
  const maxAttempts = style === 'cache' ? count * 48 : count * 32;
  const effMaxR = style === 'cache' ? Math.min(maxR, 174) : maxR;

  for (let i = 0; i < maxAttempts && out.length < count; i++) {
    const r1 = hash(seed, i, 1);
    const r2 = hash(seed, i, 2);
    const r3 = hash(seed, i, 3);
    const r4 = hash(seed, i, 4);
    const bandT = out.length / Math.max(1, count);
    // Fill inner tenement canyon first, then concentric skyscraper rings outward
    const rad = minR + (bandT * 0.65 + r1 * 0.35) * (effMaxR - minR);
    const ang = r2 * Math.PI * 2;
    const dx = Math.round(Math.cos(ang) * rad);
    const dz = Math.round(Math.sin(ang) * rad);

    // Keep N/S & E/W highway avenues clear
    if (Math.abs(dx) < clearCorridorHalfW || Math.abs(dz) < clearCorridorHalfW) continue;

    const x = centerX + dx;
    const z = centerZ + dz;

    if (style === 'cache') {
      if (Math.hypot(x, z) < 58) continue;
      if (isInsideRomanOpenSpace(x, z)) continue;
      if (CITY_TOWERS.some((t) => Math.hypot(x - t.x, z - t.z) < 13.5)) continue;
      if (STATIONS.some((s) => Math.hypot(x - s.pos[0], z - s.pos[1]) < 12.0)) continue;
      if (CACHE_CITY_QUARTER_OBELISKS.some((q) => Math.hypot(x - q.x, z - q.z) < 12.0)) continue;
      if (CACHE_CLEAR_LOTS.some((lot) => Math.hypot(x - lot.x, z - lot.z) < 14.5)) continue;
    }

    if (out.some((b) => Math.hypot(x - b.x, z - b.z) < minSpacing)) continue;

    const radialFrac = THREE.MathUtils.clamp((rad - minR) / Math.max(1, maxR - minR), 0, 1);
    const kind: 0 | 1 | 2 =
      style === 'satellite'
        ? i % 5 === 0
          ? 2
          : 1
        : i % 4 === 0
          ? 2
          : radialFrac < 0.3
            ? 1
            : 0;

    const w =
      style === 'satellite'
        ? 5.2 + r3 * 3.2
        : kind === 1
          ? 10.5 + r3 * 4.5
          : 11.5 + r3 * 6.5;
    const d = style === 'satellite' ? 5.0 + r4 * 3.0 : 10.5 + r4 * 5.8;
    const h =
      style === 'satellite'
        ? kind === 2
          ? 14 + r3 * 12
          : 6 + r3 * 7
        : style === 'capital'
          ? 18 + radialFrac * 38 + r3 * 36
          : 22 + radialFrac * 44 + r3 * 42;

    const quarterCol =
      style === 'cache'
        ? dx < 0 && dz >= 0
          ? i % 2 === 0 ? '#ff8a3d' : '#ff4f6d' // SW: Stack Forge (Executables)
          : dx < 0 && dz < 0
            ? i % 2 === 0 ? '#ffc95c' : '#a78bfa' // NW: Vault Bazaar (Archives)
            : dx >= 0 && dz >= 0
              ? i % 2 === 0 ? '#ff4fd8' : '#3ff0ff' // SE: Neon Promenade (Media-Born)
              : i % 2 === 0 ? '#4dffa0' : '#2ee6c5' // NE: Swap-Alleys (Scratch-Kin)
        : palette[i % palette.length];

    out.push({
      kind,
      x,
      z,
      w,
      h,
      d,
      yaw: Math.floor(r4 * 4) * (Math.PI / 2),
      trimCol: quarterCol,
    });
  }
  return out;
}

export const CACHE_CITY_DENSE_BUILDINGS: PlacedBuilding[] = computeDenseCityBuildings({
  centerX: 0,
  centerZ: 0,
  count: 196,
  minR: 56,
  maxR: CACHE_CITY_OUTER_R,
  clearCorridorHalfW: 16,
  accent: '#3ff0ff',
  secondary: '#ff4fd8',
  seed: 101,
  style: 'cache',
});

export const CACHE_CITY_PYLONS: { x: number; z: number }[] = (() => {
  const out: { x: number; z: number }[] = [];
  const ringOuter = CACHE_CITY_OUTER_R + 13;
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + 0.19;
    const dx = Math.cos(a) * ringOuter;
    const dz = Math.sin(a) * ringOuter;
    if (Math.abs(dx) < 16 || Math.abs(dz) < 16) continue;
    out.push({ x: dx, z: dz });
  }
  return out;
})();

/** Solid axis-aligned footprints for all 24 Cache City skyline towers + every rectangular arcology/tenement block. */
export const CACHE_CITY_BUILDING_BOXES: BoxCollider[] = [
  ...CITY_TOWERS.map((t) => ({
    minX: t.x - t.w / 2,
    maxX: t.x + t.w / 2,
    minZ: t.z - t.d / 2,
    maxZ: t.z + t.d / 2,
  })),
  ...CACHE_CITY_DENSE_BUILDINGS.filter((b) => b.kind !== 2).map((b) => {
    const rot90 = Math.round(b.yaw / (Math.PI / 2)) % 2 !== 0;
    const halfW = b.kind === 0 ? (rot90 ? b.d : b.w) * 0.68 : rot90 ? b.d * 0.55 : b.w * 0.66;
    const halfD = b.kind === 0 ? (rot90 ? b.w : b.d) * 0.68 : rot90 ? b.w * 0.66 : b.d * 0.55;
    return {
      minX: b.x - halfW,
      maxX: b.x + halfW,
      minZ: b.z - halfD,
      maxZ: b.z + halfD,
    };
  }),
];

/** Solid cylindrical/hexagonal footprints for Cache City cathedral spires, perimeter pylons, quarter obelisks & Roman monuments. */
export const CACHE_CITY_BUILDING_CIRCLES: Circle[] = [
  ...CACHE_CITY_DENSE_BUILDINGS.filter((b) => b.kind === 2).map((b) => ({
    x: b.x,
    z: b.z,
    r: Math.max(b.w, b.d) * 0.56,
  })),
  ...CACHE_CITY_PYLONS.map((p) => ({ x: p.x, z: p.z, r: 0.85 })),
  ...CACHE_CITY_QUARTER_OBELISKS.map((q) => ({ x: q.x, z: q.z, r: q.r })),
  ...ROMAN_LANDMARK_CIRCLES,
];

export function DenseCityDistrict({
  centerX,
  centerZ,
  count,
  minR,
  maxR,
  clearCorridorHalfW,
  accent,
  secondary,
  seed,
  style,
}: {
  centerX: number;
  centerZ: number;
  count: number;
  minR: number;
  maxR: number;
  clearCorridorHalfW: number;
  accent: string;
  secondary: string;
  seed: number;
  style: 'cache' | 'capital' | 'satellite';
}) {
  const geos = useMemo(getArchGeos, []);
  const bodyMat = useMemo(
    () =>
      patchCurvedMaterial(
        new THREE.MeshLambertMaterial({
          color: BIOME_WALL_TINT[style],
          vertexColors: true,
          flatShading: true,
          emissive: '#0c1530',
          emissiveIntensity: 0.12,
        }),
      ),
    [style],
  );
  const trimMat = useMemo(
    () =>
      patchCurvedMaterial(
        new THREE.MeshLambertMaterial({
          color: '#f2dfb8',
          vertexColors: true,
          emissive: '#a88248',
          emissiveIntensity: 0.58,
        }),
      ),
    [],
  );
  const ringRoadMat = useMemo(
    () => patchCurvedMaterial(new THREE.MeshBasicMaterial({ color: '#111630' })),
    [],
  );
  const ringBorderMat = useMemo(
    () => makeCurvedBasicMaterial({ color: accent }),
    [accent],
  );
  const ringInnerMat = useMemo(
    () => makeCurvedBasicMaterial({ color: secondary, transparent: true, opacity: 0.72 }),
    [secondary],
  );

  const ringInner = style === 'cache' ? maxR + 5 : maxR + 3;
  const ringOuter = style === 'cache' ? maxR + 13 : maxR + (style === 'satellite' ? 8 : 10);

  const boundaryPylons = useMemo(() => {
    const out: { x: number; z: number }[] = [];
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 + 0.19;
      const dx = Math.cos(a) * ringOuter;
      const dz = Math.sin(a) * ringOuter;
      if (Math.abs(dx) < clearCorridorHalfW || Math.abs(dz) < clearCorridorHalfW) continue;
      out.push({ x: centerX + dx, z: centerZ + dz });
    }
    return out;
  }, [centerX, centerZ, ringOuter, clearCorridorHalfW]);

  const placements = useMemo(
    () =>
      computeDenseCityBuildings({
        centerX,
        centerZ,
        count,
        minR,
        maxR,
        clearCorridorHalfW,
        accent,
        secondary,
        seed,
        style,
      }),
    [centerX, centerZ, count, minR, maxR, clearCorridorHalfW, accent, secondary, seed, style],
  );

  const byKind = useMemo(() => {
    const a: PlacedBuilding[] = [];
    const t: PlacedBuilding[] = [];
    const s: PlacedBuilding[] = [];
    for (const p of placements) {
      if (p.kind === 0) a.push(p);
      else if (p.kind === 1) t.push(p);
      else s.push(p);
    }
    return { a, t, s };
  }, [placements]);

  const aBodyRef = useRef<THREE.InstancedMesh>(null!);
  const aTrimRef = useRef<THREE.InstancedMesh>(null!);
  const tBodyRef = useRef<THREE.InstancedMesh>(null!);
  const tTrimRef = useRef<THREE.InstancedMesh>(null!);
  const sBodyRef = useRef<THREE.InstancedMesh>(null!);
  const sTrimRef = useRef<THREE.InstancedMesh>(null!);

  useLayoutEffect(() => {
    void CURVE_UNIFORMS;
    const dummy = new THREE.Object3D();
    const col = new THREE.Color();
    const apply = (
      items: PlacedBuilding[],
      body: THREE.InstancedMesh | null,
      trim: THREE.InstancedMesh | null,
    ) => {
      if (!body || !trim) return;
      body.count = items.length;
      trim.count = items.length;
      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        dummy.position.set(it.x, 0, it.z);
        dummy.rotation.set(0, it.yaw, 0);
        dummy.scale.set(it.w, it.h, it.d);
        dummy.updateMatrix();
        body.setMatrixAt(i, dummy.matrix);
        trim.setMatrixAt(i, dummy.matrix);
        col.set(it.trimCol);
        trim.setColorAt(i, col);
      }
      body.instanceMatrix.needsUpdate = true;
      trim.instanceMatrix.needsUpdate = true;
      if (trim.instanceColor) trim.instanceColor.needsUpdate = true;
    };

    apply(byKind.a, aBodyRef.current, aTrimRef.current);
    apply(byKind.t, tBodyRef.current, tTrimRef.current);
    apply(byKind.s, sBodyRef.current, sTrimRef.current);
  }, [byKind]);

  return (
    <group>
      {/* Crisp City-Limit Perimeter Ring-Road & Illuminated Boundary Line before Open Buffer Zone */}
      <mesh position={[centerX, 0.028, centerZ]} rotation={[-Math.PI / 2, 0, 0]} material={ringRoadMat} frustumCulled={false}>
        <ringGeometry args={[ringInner, ringOuter, 64]} />
      </mesh>
      <mesh position={[centerX, 0.048, centerZ]} rotation={[-Math.PI / 2, 0, 0]} material={ringBorderMat} frustumCulled={false}>
        <ringGeometry args={[ringOuter - 0.65, ringOuter + 0.45, 64]} />
      </mesh>
      <mesh position={[centerX, 0.045, centerZ]} rotation={[-Math.PI / 2, 0, 0]} material={ringInnerMat} frustumCulled={false}>
        <ringGeometry args={[ringInner, ringInner + 0.45, 64]} />
      </mesh>
      {boundaryPylons.map((p, i) => (
        <group key={`pyl-${i}`} position={[p.x, 0, p.z]}>
          <mesh position={[0, 2.2, 0]} material={ringRoadMat} frustumCulled={false}><boxGeometry args={[0.7, 4.4, 0.7]} /></mesh>
          <mesh position={[0, 4.85, 0]} material={ringBorderMat} frustumCulled={false}><octahedronGeometry args={[0.52, 0]} /></mesh>
        </group>
      ))}
      <instancedMesh ref={aBodyRef} args={[geos.arcologyBody, bodyMat, Math.max(1, byKind.a.length)]} count={0} frustumCulled={false} />
      <instancedMesh ref={aTrimRef} args={[geos.arcologyTrim, trimMat, Math.max(1, byKind.a.length)]} count={0} frustumCulled={false} />
      <instancedMesh ref={tBodyRef} args={[geos.tenementBody, bodyMat, Math.max(1, byKind.t.length)]} count={0} frustumCulled={false} />
      <instancedMesh ref={tTrimRef} args={[geos.tenementTrim, trimMat, Math.max(1, byKind.t.length)]} count={0} frustumCulled={false} />
      <instancedMesh ref={sBodyRef} args={[geos.spireBody, bodyMat, Math.max(1, byKind.s.length)]} count={0} frustumCulled={false} />
      <instancedMesh ref={sTrimRef} args={[geos.spireTrim, trimMat, Math.max(1, byKind.s.length)]} count={0} frustumCulled={false} />
    </group>
  );
}

/** Towering Night City sky-searchlight beams gently sweeping across the skyline clouds. */
export function CitySearchlights({
  centerX,
  centerZ,
  radius,
  color,
  secondary,
  count = 6,
}: {
  centerX: number;
  centerZ: number;
  radius: number;
  color: string;
  secondary: string;
  count?: number;
}) {
  const beamGeo = useMemo(() => {
    const g = new THREE.CylinderGeometry(5.6, 0.45, 92, 8, 1, true);
    g.translate(0, 46, 0);
    return g;
  }, []);

  const matA = useMemo(
    () =>
      makeCurvedBasicMaterial({
        color,
        transparent: true,
        opacity: 0.11,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    [color],
  );
  const matB = useMemo(
    () =>
      makeCurvedBasicMaterial({
        color: secondary,
        transparent: true,
        opacity: 0.11,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    [secondary],
  );

  const refs = useRef<(THREE.Mesh | null)[]>([]);
  const anchors = useMemo(() => {
    return Array.from({ length: count }, (_, i) => {
      const a = (i / count) * Math.PI * 2 + 0.35;
      return {
        x: centerX + Math.cos(a) * radius,
        z: centerZ + Math.sin(a) * radius,
        phase: i * 1.35,
      };
    });
  }, [centerX, centerZ, radius, count]);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    for (let i = 0; i < anchors.length; i++) {
      const mesh = refs.current[i];
      if (!mesh) continue;
      const p = anchors[i].phase;
      mesh.rotation.x = Math.sin(t * 0.42 + p) * 0.34;
      mesh.rotation.z = Math.cos(t * 0.35 + p * 0.7) * 0.34;
    }
  });

  return (
    <group>
      {anchors.map((a, i) => (
        <mesh
          key={`beam-${i}`}
          ref={(el) => {
            refs.current[i] = el;
          }}
          position={[a.x, 4, a.z]}
          geometry={beamGeo}
          material={i % 2 === 0 ? matA : matB}
          frustumCulled={false}
        />
      ))}
    </group>
  );
}
