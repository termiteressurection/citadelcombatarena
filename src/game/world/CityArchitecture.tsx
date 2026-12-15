import { useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { CURVE_UNIFORMS, makeCurvedBasicMaterial, patchCurvedMaterial } from '../art/curvature';
import { cloneTex, getPs1Texture, makePs1Material } from '../art/ps1Textures';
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
  uvScale?: [number, number];
}

function mergePieces(pieces: Piece[]): THREE.BufferGeometry {
  const parts: { pos: Float32Array; norm: Float32Array; uv: Float32Array; count: number; col: THREE.Color }[] = [];
  let total = 0;
  const _scale = new THREE.Vector3();
  const _pos = new THREE.Vector3();
  const _quat = new THREE.Quaternion();
  for (const p of pieces) {
    const g = p.geo.index ? p.geo.toNonIndexed() : p.geo.clone();
    p.matrix.decompose(_pos, _quat, _scale);
    g.applyMatrix4(p.matrix);
    g.computeVertexNormals();
    const pos = g.getAttribute('position') as THREE.BufferAttribute;
    const norm = g.getAttribute('normal') as THREE.BufferAttribute;
    const srcUv = g.getAttribute('uv') as THREE.BufferAttribute | undefined;
    const uvOut = new Float32Array(pos.count * 2);
    const baseUvScaleX = p.uvScale?.[0] ?? 1.2;
    const baseUvScaleY = p.uvScale?.[1] ?? 1.6;
    for (let i = 0; i < pos.count; i++) {
      const u = srcUv ? srcUv.getX(i) : 0;
      const v = srcUv ? srcUv.getY(i) : 0;
      const nx = Math.abs(norm.getX(i));
      const ny = Math.abs(norm.getY(i));
      if (ny > 0.7) {
        uvOut[i * 2] = u * Math.max(0.25, Math.abs(_scale.x)) * 0.5;
        uvOut[i * 2 + 1] = v * Math.max(0.25, Math.abs(_scale.z)) * 0.5;
      } else if (nx > 0.5) {
        uvOut[i * 2] = u * Math.max(0.35, Math.abs(_scale.z)) * baseUvScaleX;
        uvOut[i * 2 + 1] = v * Math.max(0.25, Math.abs(_scale.y)) * baseUvScaleY;
      } else {
        uvOut[i * 2] = u * Math.max(0.35, Math.abs(_scale.x)) * baseUvScaleX;
        uvOut[i * 2 + 1] = v * Math.max(0.25, Math.abs(_scale.y)) * baseUvScaleY;
      }
    }
    parts.push({
      pos: pos.array as Float32Array,
      norm: norm.array as Float32Array,
      uv: uvOut,
      count: pos.count,
      col: new THREE.Color(p.color),
    });
    total += pos.count;
    if (p.geo.index || g !== p.geo) g.dispose();
  }
  const positions = new Float32Array(total * 3);
  const normals = new Float32Array(total * 3);
  const uvs = new Float32Array(total * 2);
  const colors = new Float32Array(total * 3);
  let off = 0;
  for (const part of parts) {
    positions.set(part.pos, off * 3);
    normals.set(part.norm, off * 3);
    uvs.set(part.uv, off * 2);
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
  out.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  out.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return out;
}

function windowColor(idx: number, seed: number): string {
  const h = hash(seed, idx, 91);
  if (h > 0.62) return '#ffde8a'; // warm lit amber interior
  if (h > 0.48) return '#fff1c4'; // cozy cream room light
  if (h > 0.36) return '#94e4ff'; // cool interior office pane
  return h > 0.18 ? '#44607c' : '#364f68'; // muted twilight slate glass
}

function addFacadeWindows(
  pieces: Piece[],
  cx: number,
  baseY: number,
  cz: number,
  w: number,
  h: number,
  d: number,
  colsX: number,
  colsZ: number,
  rows: number,
  seed: number,
) {
  const unitPane = new THREE.BoxGeometry(1, 1, 1);
  const dummy = new THREE.Object3D();
  const winH = (h / Math.max(1, rows)) * 0.56;
  const winWX = (w / Math.max(1, colsX)) * 0.54;
  const winWZ = (d / Math.max(1, colsZ)) * 0.54;
  let winIdx = 0;

  for (let r = 0; r < rows; r++) {
    const wy = baseY + ((r + 0.52) / rows) * h;
    // Front (+Z) & Back (-Z) facades
    for (const sz of [-1, 1] as const) {
      for (let c = 0; c < colsX; c++) {
        const wx = cx + ((c + 0.5) / colsX - 0.5) * w * 0.84;
        dummy.position.set(wx, wy, cz + sz * (d * 0.5 + 0.008));
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(winWX, winH, 0.014);
        dummy.updateMatrix();
        pieces.push({ geo: unitPane, matrix: dummy.matrix.clone(), color: windowColor(winIdx++, seed) });
      }
    }
    // Right (+X) & Left (-X) facades
    for (const sx of [-1, 1] as const) {
      for (let c = 0; c < colsZ; c++) {
        const wz = cz + ((c + 0.5) / colsZ - 0.5) * d * 0.84;
        dummy.position.set(cx + sx * (w * 0.5 + 0.008), wy, wz);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(0.014, winH, winWZ);
        dummy.updateMatrix();
        pieces.push({ geo: unitPane, matrix: dummy.matrix.clone(), color: windowColor(winIdx++, seed) });
      }
    }
  }
  unitPane.dispose();
}

export interface ArchGeoBundle {
  arcologyBody: THREE.BufferGeometry;
  arcologyWindows: THREE.BufferGeometry;
  arcologyTrim: THREE.BufferGeometry;
  tenementBody: THREE.BufferGeometry;
  tenementWindows: THREE.BufferGeometry;
  tenementTrim: THREE.BufferGeometry;
  spireBody: THREE.BufferGeometry;
  spireWindows: THREE.BufferGeometry;
  spireTrim: THREE.BufferGeometry;
}

let cachedArchGeos: ArchGeoBundle | null = null;

export function getArchGeos(): ArchGeoBundle {
  if (cachedArchGeos) return cachedArchGeos;
  const dummy = new THREE.Object3D();
  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  const unitCyl = new THREE.CylinderGeometry(1, 1, 1, 6);

  // 1. Stepped Commercial Tower / Arcology (ashlar podium + windowed shaft + penthouse crown + rooftop HVAC)
  const ant = new THREE.CylinderGeometry(0.025, 0.065, 0.24, 4);
  const arcBodyPieces: Piece[] = [];
  const arcWinPieces: Piece[] = [];
  // Ground-floor podium (1.36 x 0.20 x 1.36)
  dummy.position.set(0, 0.1, 0);
  dummy.rotation.set(0, 0, 0);
  dummy.scale.set(1.36, 0.2, 1.36);
  dummy.updateMatrix();
  arcBodyPieces.push({ geo: unitBox, matrix: dummy.matrix.clone(), color: '#b5aea4', uvScale: [1.5, 1.2] });
  // Podium cornice belt ledge
  dummy.position.set(0, 0.205, 0);
  dummy.scale.set(1.42, 0.02, 1.42);
  dummy.updateMatrix();
  arcBodyPieces.push({ geo: unitBox, matrix: dummy.matrix.clone(), color: '#ffffff', uvScale: [1.5, 0.2] });
  // Ground-floor canopy awnings (front + back)
  for (const sz of [-1, 1] as const) {
    dummy.position.set(0, 0.13, sz * 0.72);
    dummy.rotation.set(sz * 0.16, 0, 0);
    dummy.scale.set(0.46, 0.022, 0.12);
    dummy.updateMatrix();
    arcBodyPieces.push({ geo: unitBox, matrix: dummy.matrix.clone(), color: '#d87a6a', uvScale: [0.6, 0.2] });
    // Recessed entrance door leaf
    dummy.position.set(0, 0.06, sz * 0.686);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(0.22, 0.12, 0.016);
    dummy.updateMatrix();
    arcWinPieces.push({ geo: unitBox, matrix: dummy.matrix.clone(), color: '#383034' });
    // Lit transom over door + flanking storefront shop windows
    dummy.position.set(0, 0.145, sz * 0.688);
    dummy.scale.set(0.24, 0.032, 0.014);
    dummy.updateMatrix();
    arcWinPieces.push({ geo: unitBox, matrix: dummy.matrix.clone(), color: '#ffdf8c' });
    for (const sx of [-0.38, 0.38] as const) {
      dummy.position.set(sx, 0.095, sz * 0.686);
      dummy.scale.set(0.32, 0.095, 0.014);
      dummy.updateMatrix();
      arcWinPieces.push({ geo: unitBox, matrix: dummy.matrix.clone(), color: windowColor(sx > 0 ? 1 : 2, 77) });
    }
  }
  // Main tower shaft (1.0 x 0.72 x 1.0)
  dummy.position.set(0, 0.56, 0);
  dummy.rotation.set(0, 0, 0);
  dummy.scale.set(1.0, 0.72, 1.0);
  dummy.updateMatrix();
  arcBodyPieces.push({ geo: unitBox, matrix: dummy.matrix.clone(), color: '#f4f0e8', uvScale: [1.3, 2.6] });
  // 3D projecting stone window sills along shaft faces (4 bays per side, 4 main stories)
  for (let r = 0; r < 4; r++) {
    const sy = 0.275 + r * 0.165;
    for (let c = 0; c < 4; c++) {
      const off = ((c + 0.5) / 4 - 0.5) * 0.84;
      for (const sz of [-1, 1] as const) {
        dummy.position.set(off, sy, sz * 0.514);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(0.15, 0.012, 0.026);
        dummy.updateMatrix();
        arcBodyPieces.push({ geo: unitBox, matrix: dummy.matrix.clone(), color: '#f2ece2', uvScale: [0.2, 0.1] });
      }
      for (const sx of [-1, 1] as const) {
        dummy.position.set(sx * 0.514, sy, off);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(0.026, 0.012, 0.15);
        dummy.updateMatrix();
        arcBodyPieces.push({ geo: unitBox, matrix: dummy.matrix.clone(), color: '#f2ece2', uvScale: [0.2, 0.1] });
      }
    }
  }
  // Stone cornice belt ledges along shaft
  for (const cy of [0.44, 0.68, 0.92]) {
    dummy.position.set(0, cy, 0);
    dummy.scale.set(1.05, 0.018, 1.05);
    dummy.updateMatrix();
    arcBodyPieces.push({ geo: unitBox, matrix: dummy.matrix.clone(), color: '#ffffff', uvScale: [1.3, 0.2] });
  }
  // Crown tier (0.68 x 0.22 x 0.68) & roof parapet
  dummy.position.set(0, 1.03, 0);
  dummy.scale.set(0.68, 0.22, 0.68);
  dummy.updateMatrix();
  arcBodyPieces.push({ geo: unitBox, matrix: dummy.matrix.clone(), color: '#ffffff', uvScale: [1.0, 1.2] });
  dummy.position.set(0, 1.145, 0);
  dummy.scale.set(0.73, 0.022, 0.73);
  dummy.updateMatrix();
  arcBodyPieces.push({ geo: unitBox, matrix: dummy.matrix.clone(), color: '#e6e0d4', uvScale: [1.0, 0.2] });
  // Rooftop HVAC & stair penthouse + antenna
  dummy.position.set(-0.14, 1.19, 0.08);
  dummy.scale.set(0.22, 0.075, 0.18);
  dummy.updateMatrix();
  arcBodyPieces.push({ geo: unitBox, matrix: dummy.matrix.clone(), color: '#8c857d', uvScale: [0.5, 0.4] });
  dummy.position.set(0.16, 1.18, -0.14);
  dummy.scale.set(0.16, 0.055, 0.16);
  dummy.updateMatrix();
  arcBodyPieces.push({ geo: unitBox, matrix: dummy.matrix.clone(), color: '#7a746e', uvScale: [0.5, 0.4] });
  dummy.position.set(0.18, 1.26, 0.15);
  dummy.scale.set(1, 1, 1);
  dummy.updateMatrix();
  arcBodyPieces.push({ geo: ant, matrix: dummy.matrix.clone(), color: '#b8b2a8', uvScale: [0.4, 0.8] });
  ant.dispose();

  addFacadeWindows(arcWinPieces, 0, 0.22, 0, 1.0, 0.68, 1.0, 4, 4, 8, 101);
  addFacadeWindows(arcWinPieces, 0, 0.94, 0, 0.68, 0.18, 0.68, 3, 3, 2, 202);

  const band = new THREE.BoxGeometry(1.04, 0.016, 1.04);
  const crownBand = new THREE.BoxGeometry(0.72, 0.024, 0.72);
  const holoSign = new THREE.BoxGeometry(0.14, 0.28, 0.04);
  const arcTrimPieces: Piece[] = [];
  for (const by of [0.56, 0.935]) {
    dummy.position.set(0, by, 0);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    arcTrimPieces.push({ geo: band, matrix: dummy.matrix.clone(), color: '#ffffff' });
  }
  dummy.position.set(0, 1.12, 0);
  dummy.updateMatrix();
  arcTrimPieces.push({ geo: crownBand, matrix: dummy.matrix.clone(), color: '#ffffff' });
  dummy.position.set(0.32, 0.56, 0.52);
  dummy.updateMatrix();
  arcTrimPieces.push({ geo: holoSign, matrix: dummy.matrix.clone(), color: '#ffffff' });
  band.dispose();
  crownBand.dispose();
  holoSign.dispose();

  // 2. Apartment / Tenement Block (brick ground + 4-story window grid + canopy awning + rooftop water tank)
  const tenBodyPieces: Piece[] = [];
  const tenWinPieces: Piece[] = [];
  // Ground plinth
  dummy.position.set(0, 0.09, 0);
  dummy.rotation.set(0, 0, 0);
  dummy.scale.set(1.36, 0.18, 1.14);
  dummy.updateMatrix();
  tenBodyPieces.push({ geo: unitBox, matrix: dummy.matrix.clone(), color: '#a8a096', uvScale: [1.4, 0.9] });
  // Main apartment block
  dummy.position.set(0, 0.43, 0);
  dummy.scale.set(1.32, 0.5, 1.1);
  dummy.updateMatrix();
  tenBodyPieces.push({ geo: unitBox, matrix: dummy.matrix.clone(), color: '#f2ece2', uvScale: [1.4, 2.0] });
  // 3D projecting apartment window sills & lintels on front/back & side facades
  for (let r = 0; r < 4; r++) {
    const sy = 0.25 + r * 0.102;
    for (let c = 0; c < 4; c++) {
      const ox = ((c + 0.5) / 4 - 0.5) * 1.32 * 0.84;
      for (const sz of [-1, 1] as const) {
        dummy.position.set(ox, sy, sz * 0.562);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(0.20, 0.012, 0.026);
        dummy.updateMatrix();
        tenBodyPieces.push({ geo: unitBox, matrix: dummy.matrix.clone(), color: '#f2ece2', uvScale: [0.2, 0.1] });
      }
    }
    for (let c = 0; c < 3; c++) {
      const oz = ((c + 0.5) / 3 - 0.5) * 1.1 * 0.84;
      for (const sx of [-1, 1] as const) {
        dummy.position.set(sx * 0.672, sy, oz);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(0.026, 0.012, 0.21);
        dummy.updateMatrix();
        tenBodyPieces.push({ geo: unitBox, matrix: dummy.matrix.clone(), color: '#f2ece2', uvScale: [0.2, 0.1] });
      }
    }
  }
  // Belt cornice ledges (lower + upper parapet)
  for (const cy of [0.19, 0.685]) {
    dummy.position.set(0, cy, 0);
    dummy.scale.set(1.38, 0.024, 1.16);
    dummy.updateMatrix();
    tenBodyPieces.push({ geo: unitBox, matrix: dummy.matrix.clone(), color: '#ffffff', uvScale: [1.4, 0.2] });
  }
  // Storefront canopies + recessed front/back apartment lobby doors
  for (const sz of [-1, 1] as const) {
    dummy.position.set(0, 0.16, sz * 0.61);
    dummy.rotation.set(sz * 0.22, 0, 0);
    dummy.scale.set(1.18, 0.028, 0.18);
    dummy.updateMatrix();
    tenBodyPieces.push({ geo: unitBox, matrix: dummy.matrix.clone(), color: '#c46c5c', uvScale: [1.0, 0.2] });
    dummy.position.set(0, 0.06, sz * 0.576);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(0.24, 0.115, 0.016);
    dummy.updateMatrix();
    tenWinPieces.push({ geo: unitBox, matrix: dummy.matrix.clone(), color: '#383034' });
    for (const sx of [-0.38, 0.38] as const) {
      dummy.position.set(sx, 0.085, sz * 0.576);
      dummy.scale.set(0.32, 0.085, 0.014);
      dummy.updateMatrix();
      tenWinPieces.push({ geo: unitBox, matrix: dummy.matrix.clone(), color: windowColor(sx > 0 ? 5 : 9, 88) });
    }
  }
  // Setback rooftop penthouse & water tower
  dummy.position.set(-0.08, 0.78, 0);
  dummy.rotation.set(0, 0, 0);
  dummy.scale.set(0.86, 0.18, 0.74);
  dummy.updateMatrix();
  tenBodyPieces.push({ geo: unitBox, matrix: dummy.matrix.clone(), color: '#ded6ca', uvScale: [1.0, 1.0] });
  dummy.position.set(0.34, 0.79, 0.22);
  dummy.scale.set(0.11, 0.14, 0.11);
  dummy.updateMatrix();
  tenBodyPieces.push({ geo: unitCyl, matrix: dummy.matrix.clone(), color: '#9c8c78', uvScale: [0.5, 0.5] });
  dummy.position.set(-0.26, 0.9, -0.14);
  dummy.scale.set(0.22, 0.06, 0.18);
  dummy.updateMatrix();
  tenBodyPieces.push({ geo: unitBox, matrix: dummy.matrix.clone(), color: '#85807a', uvScale: [0.4, 0.4] });

  addFacadeWindows(tenWinPieces, 0, 0.21, 0, 1.32, 0.45, 1.1, 4, 3, 5, 303);
  addFacadeWindows(tenWinPieces, -0.08, 0.71, 0, 0.86, 0.14, 0.74, 3, 2, 2, 404);

  const tenWinBand = new THREE.BoxGeometry(1.35, 0.02, 1.13);
  const tenBill = new THREE.BoxGeometry(0.46, 0.12, 0.04);
  const tenTrimPieces: Piece[] = [];
  dummy.position.set(0, 0.695, 0);
  dummy.rotation.set(0, 0, 0);
  dummy.scale.set(1, 1, 1);
  dummy.updateMatrix();
  tenTrimPieces.push({ geo: tenWinBand, matrix: dummy.matrix.clone(), color: '#ffffff' });
  dummy.position.set(0.22, 0.48, 0.57);
  dummy.updateMatrix();
  tenTrimPieces.push({ geo: tenBill, matrix: dummy.matrix.clone(), color: '#ffffff' });
  tenWinBand.dispose();
  tenBill.dispose();

  // 3. Monolithic Cathedral Spire / Deco High-Rise (6-sided tapered tower + 6-face window strips + buttress fins)
  const spShaft = new THREE.CylinderGeometry(0.32, 0.74, 1.0, 6);
  const spFin = new THREE.BoxGeometry(0.18, 0.58, 0.42);
  const spCap = new THREE.CylinderGeometry(0.38, 0.38, 0.04, 6);
  const spBodyPieces: Piece[] = [];
  const spWinPieces: Piece[] = [];
  dummy.position.set(0, 0.5, 0);
  dummy.rotation.set(0, 0, 0);
  dummy.scale.set(1, 1, 1);
  dummy.updateMatrix();
  spBodyPieces.push({ geo: spShaft, matrix: dummy.matrix.clone(), color: '#f2ede4', uvScale: [1.4, 2.8] });
  dummy.position.set(0, 1.0, 0);
  dummy.updateMatrix();
  spBodyPieces.push({ geo: spCap, matrix: dummy.matrix.clone(), color: '#ffffff', uvScale: [0.8, 0.2] });
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    dummy.position.set(Math.cos(a) * 0.56, 0.29, Math.sin(a) * 0.56);
    dummy.rotation.set(0, -a + Math.PI / 2, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    spBodyPieces.push({ geo: spFin, matrix: dummy.matrix.clone(), color: '#c4bcb0', uvScale: [0.6, 1.4] });
    // Doorway & warm entrance glass on opposite buttress flanks
    if (i % 2 === 0) {
      dummy.position.set(Math.cos(a) * 0.775, 0.08, Math.sin(a) * 0.775);
      dummy.scale.set(0.12, 0.14, 0.016);
      dummy.updateMatrix();
      spWinPieces.push({ geo: unitBox, matrix: dummy.matrix.clone(), color: '#ffdf8a' });
    }
  }
  // 6-sided spire facade windows perched flush on each sloped hex face
  const slopeTilt = Math.atan2(0.42 * 0.866, 1.0);
  let spWinIdx = 0;
  for (let fl = 0; fl < 7; fl++) {
    const y = 0.16 + fl * 0.105;
    const rad = (0.74 - 0.42 * y) * 0.866 + 0.014;
    const paneW = (0.74 - 0.42 * y) * 0.24;
    for (let f = 0; f < 6; f++) {
      const faceAng = (f + 0.5) * (Math.PI / 3);
      for (const sideOff of [-0.12, 0.12] as const) {
        const tx = Math.cos(faceAng + Math.PI / 2) * sideOff * (0.88 - y * 0.4);
        const tz = Math.sin(faceAng + Math.PI / 2) * sideOff * (0.88 - y * 0.4);
        dummy.position.set(Math.sin(faceAng) * rad + tx, y, Math.cos(faceAng) * rad + tz);
        dummy.rotation.set(0, faceAng, 0);
        dummy.rotateX(-slopeTilt);
        dummy.scale.set(paneW, 0.056, 0.014);
        dummy.updateMatrix();
        spWinPieces.push({ geo: unitBox, matrix: dummy.matrix.clone(), color: windowColor(spWinIdx++, 515) });
      }
    }
  }
  spShaft.dispose();
  spFin.dispose();
  spCap.dispose();
  unitBox.dispose();
  unitCyl.dispose();

  const spRing = new THREE.TorusGeometry(0.46, 0.036, 5, 10);
  const spTip = new THREE.ConeGeometry(0.22, 0.34, 4);
  const spTrimPieces: Piece[] = [];
  for (const ry of [0.62, 0.92]) {
    dummy.position.set(0, ry, 0);
    dummy.rotation.set(Math.PI / 2, 0, 0);
    dummy.scale.setScalar(ry > 0.75 ? 0.74 : 0.96);
    dummy.updateMatrix();
    spTrimPieces.push({ geo: spRing, matrix: dummy.matrix.clone(), color: '#ffffff' });
  }
  dummy.position.set(0, 1.17, 0);
  dummy.rotation.set(0, Math.PI / 4, 0);
  dummy.scale.set(1, 1, 1);
  dummy.updateMatrix();
  spTrimPieces.push({ geo: spTip, matrix: dummy.matrix.clone(), color: '#ffffff' });
  spRing.dispose();
  spTip.dispose();

  cachedArchGeos = {
    arcologyBody: mergePieces(arcBodyPieces),
    arcologyWindows: mergePieces(arcWinPieces),
    arcologyTrim: mergePieces(arcTrimPieces),
    tenementBody: mergePieces(tenBodyPieces),
    tenementWindows: mergePieces(tenWinPieces),
    tenementTrim: mergePieces(tenTrimPieces),
    spireBody: mergePieces(spBodyPieces),
    spireWindows: mergePieces(spWinPieces),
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
  wallCol: string;
  trimCol: string;
}

const STYLE_BUILDING_PALETTES: Record<'cache' | 'capital' | 'satellite', readonly string[]> = {
  cache: ['#d48868', '#dab67e', '#92aa9a', '#b690a8', '#ded6c6', '#cf9c66', '#c27a6c', '#9ea6b8'],
  capital: ['#dcd4c4', '#d9cbb2', '#cc7d5c', '#c8a472', '#b8b2a8', '#bd8c98'],
  satellite: ['#d47f5a', '#dac49c', '#dfd8ca', '#c47852', '#cfc8ba', '#d6ae72'],
};

const CACHE_QUADRANT_WALL_PALETTES = {
  sw: ['#d48868', '#c67862', '#dab67e', '#cf9c66'], // Stack Forge: terracotta & weathered ochre
  nw: ['#ded6c6', '#d4c8b2', '#b690a8', '#c6b49e'], // Vault Bazaar: warm sandstone & dusty plum
  se: ['#b690a8', '#c88e96', '#d8c8bc', '#a88cb0'], // Neon Promenade: dusty plum & rose-cream
  ne: ['#92aa9a', '#a8b89e', '#dab67e', '#b4bcc2'], // Swap-Alleys: sage-slate & ochre-stone
} as const;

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

    const wallPalette = style === 'cache'
      ? (dx < 0 && dz >= 0
          ? CACHE_QUADRANT_WALL_PALETTES.sw
          : dx < 0 && dz < 0
            ? CACHE_QUADRANT_WALL_PALETTES.nw
            : dx >= 0 && dz >= 0
              ? CACHE_QUADRANT_WALL_PALETTES.se
              : CACHE_QUADRANT_WALL_PALETTES.ne)
      : STYLE_BUILDING_PALETTES[style];
    const wallCol = wallPalette[(out.length + Math.floor(r1 * wallPalette.length)) % wallPalette.length];

    out.push({
      kind,
      x,
      z,
      w,
      h,
      d,
      yaw: Math.floor(r4 * 4) * (Math.PI / 2),
      wallCol,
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
  const wallTint = style === 'capital' ? '#f7f3eb' : style === 'satellite' ? '#f2ede4' : '#ffffff';
  const bodyMats = useMemo(
    () => ({
      a: makePs1Material({
        color: wallTint,
        vertexColors: true,
        map: cloneTex(getPs1Texture('building_tower'), 1, 1),
        emissive: '#3a342e',
        emissiveIntensity: 0.24,
      }),
      t: makePs1Material({
        color: wallTint,
        vertexColors: true,
        map: cloneTex(getPs1Texture('building_tenement'), 1, 1),
        emissive: '#3a342e',
        emissiveIntensity: 0.24,
      }),
      s: makePs1Material({
        color: wallTint,
        vertexColors: true,
        map: cloneTex(getPs1Texture('building_spire'), 1, 1),
        emissive: '#3a342e',
        emissiveIntensity: 0.24,
      }),
    }),
    [wallTint],
  );
  const winMat = useMemo(
    () => makeCurvedBasicMaterial({ vertexColors: true }),
    [],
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
    () => patchCurvedMaterial(new THREE.MeshBasicMaterial({ color: '#586178' })),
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
  const aWinRef = useRef<THREE.InstancedMesh>(null!);
  const aTrimRef = useRef<THREE.InstancedMesh>(null!);
  const tBodyRef = useRef<THREE.InstancedMesh>(null!);
  const tWinRef = useRef<THREE.InstancedMesh>(null!);
  const tTrimRef = useRef<THREE.InstancedMesh>(null!);
  const sBodyRef = useRef<THREE.InstancedMesh>(null!);
  const sWinRef = useRef<THREE.InstancedMesh>(null!);
  const sTrimRef = useRef<THREE.InstancedMesh>(null!);

  useLayoutEffect(() => {
    void CURVE_UNIFORMS;
    const dummy = new THREE.Object3D();
    const col = new THREE.Color();
    const apply = (
      items: PlacedBuilding[],
      body: THREE.InstancedMesh | null,
      win: THREE.InstancedMesh | null,
      trim: THREE.InstancedMesh | null,
    ) => {
      if (!body || !win || !trim) return;
      body.count = items.length;
      win.count = items.length;
      trim.count = items.length;
      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        dummy.position.set(it.x, 0, it.z);
        dummy.rotation.set(0, it.yaw, 0);
        dummy.scale.set(it.w, it.h, it.d);
        dummy.updateMatrix();
        body.setMatrixAt(i, dummy.matrix);
        win.setMatrixAt(i, dummy.matrix);
        trim.setMatrixAt(i, dummy.matrix);
        col.set(it.wallCol);
        body.setColorAt(i, col);
        col.set(it.trimCol);
        trim.setColorAt(i, col);
      }
      body.instanceMatrix.needsUpdate = true;
      if (body.instanceColor) body.instanceColor.needsUpdate = true;
      win.instanceMatrix.needsUpdate = true;
      trim.instanceMatrix.needsUpdate = true;
      if (trim.instanceColor) trim.instanceColor.needsUpdate = true;
    };

    apply(byKind.a, aBodyRef.current, aWinRef.current, aTrimRef.current);
    apply(byKind.t, tBodyRef.current, tWinRef.current, tTrimRef.current);
    apply(byKind.s, sBodyRef.current, sWinRef.current, sTrimRef.current);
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
      <instancedMesh ref={aBodyRef} args={[geos.arcologyBody, bodyMats.a, Math.max(1, byKind.a.length)]} count={0} frustumCulled={false} />
      <instancedMesh ref={aWinRef} args={[geos.arcologyWindows, winMat, Math.max(1, byKind.a.length)]} count={0} frustumCulled={false} />
      <instancedMesh ref={aTrimRef} args={[geos.arcologyTrim, trimMat, Math.max(1, byKind.a.length)]} count={0} frustumCulled={false} />
      <instancedMesh ref={tBodyRef} args={[geos.tenementBody, bodyMats.t, Math.max(1, byKind.t.length)]} count={0} frustumCulled={false} />
      <instancedMesh ref={tWinRef} args={[geos.tenementWindows, winMat, Math.max(1, byKind.t.length)]} count={0} frustumCulled={false} />
      <instancedMesh ref={tTrimRef} args={[geos.tenementTrim, trimMat, Math.max(1, byKind.t.length)]} count={0} frustumCulled={false} />
      <instancedMesh ref={sBodyRef} args={[geos.spireBody, bodyMats.s, Math.max(1, byKind.s.length)]} count={0} frustumCulled={false} />
      <instancedMesh ref={sWinRef} args={[geos.spireWindows, winMat, Math.max(1, byKind.s.length)]} count={0} frustumCulled={false} />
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
