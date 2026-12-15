import * as THREE from 'three';
import { buildSmoothNormalOutlineGeo } from './relicMaterials';

export interface LoftRing {
  y: number;
  rx: number;
  rz: number;
  ox?: number;
  oz?: number;
  sculpt?: (phi: number, cosP: number, sinP: number) => { dx?: number; dy?: number; dz?: number } | undefined;
}

/**
 * Builds an authentic PS1 low-poly BufferGeometry from anatomical cross-section rings,
 * with cylindrical UVs centered at +Z (u = 0.5) so painted 1998 face & jacket textures map cleanly.
 */
export function buildLoftGeo(rings: LoftRing[], segs = 8, capTop = true, capBottom = true): THREE.BufferGeometry {
  const ringPts: { x: number; y: number; z: number; u: number; v: number }[][] = [];
  const minY = rings[0].y;
  const maxY = rings[rings.length - 1].y;
  const spanY = Math.abs(maxY - minY) || 1;

  for (const r of rings) {
    const v = THREE.MathUtils.clamp((r.y - minY) / spanY, 0, 1);
    const row: { x: number; y: number; z: number; u: number; v: number }[] = [];
    for (let s = 0; s <= segs; s++) {
      const u = s / segs;
      // u = 0.5 maps to phi = 0 (+Z front center); u = 0 & 1 meet at -Z spine seam
      const phi = (u - 0.5) * Math.PI * 2;
      const sinP = Math.sin(phi);
      const cosP = Math.cos(phi);
      const mod = r.sculpt ? r.sculpt(phi, cosP, sinP) : undefined;
      row.push({
        x: (r.ox ?? 0) + sinP * r.rx + (mod?.dx ?? 0),
        y: r.y + (mod?.dy ?? 0),
        z: (r.oz ?? 0) + cosP * r.rz + (mod?.dz ?? 0),
        u,
        v,
      });
    }
    ringPts.push(row);
  }

  const pos: number[] = [];
  const uv: number[] = [];
  const pushTri = (
    a: { x: number; y: number; z: number; u: number; v: number },
    b: { x: number; y: number; z: number; u: number; v: number },
    c: { x: number; y: number; z: number; u: number; v: number },
  ) => {
    pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    uv.push(a.u, a.v, b.u, b.v, c.u, c.v);
  };

  for (let ri = 0; ri < ringPts.length - 1; ri++) {
    const r0 = ringPts[ri];
    const r1 = ringPts[ri + 1];
    const ascending = r1[0].y >= r0[0].y;
    for (let s = 0; s < segs; s++) {
      const p00 = r0[s];
      const p01 = r0[s + 1];
      const p10 = r1[s];
      const p11 = r1[s + 1];
      if (ascending) {
        pushTri(p00, p01, p11);
        pushTri(p00, p11, p10);
      } else {
        pushTri(p00, p11, p01);
        pushTri(p00, p10, p11);
      }
    }
  }

  const addCap = (ring: { x: number; y: number; z: number; u: number; v: number }[], isTop: boolean) => {
    let cy = 0;
    let cx = 0;
    let cz = 0;
    for (let s = 0; s < segs; s++) {
      cx += ring[s].x;
      cy += ring[s].y;
      cz += ring[s].z;
    }
    const center = { x: cx / segs, y: cy / segs, z: cz / segs, u: 0.5, v: ring[0].v };
    for (let s = 0; s < segs; s++) {
      if (isTop) pushTri(ring[s], ring[s + 1], center);
      else pushTri(ring[s], center, ring[s + 1]);
    }
  };

  if (capBottom && rings[0].rx > 0.005) addCap(ringPts[0], rings[0].y > rings[rings.length - 1].y);
  if (capTop && rings[rings.length - 1].rx > 0.005) addCap(ringPts[ringPts.length - 1], rings[rings.length - 1].y >= rings[0].y);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  // Bake subtle Vagrant Story top-to-bottom depth AO shading into vertex colors
  const colArr = new Float32Array(pos.length);
  const cBot = new THREE.Color('#b6bed6');
  const cTop = new THREE.Color('#ffffff');
  const cTmp = new THREE.Color();
  const minBound = Math.min(minY, maxY);
  for (let i = 0; i < pos.length / 3; i++) {
    const t = THREE.MathUtils.clamp((pos[i * 3 + 1] - minBound) / spanY, 0, 1);
    cTmp.copy(cBot).lerp(cTop, 0.25 + t * 0.75);
    colArr[i * 3] = cTmp.r;
    colArr[i * 3 + 1] = cTmp.g;
    colArr[i * 3 + 2] = cTmp.b;
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colArr, 3));
  geo.computeVertexNormals();
  return geo;
}

function mergeLoftParts(
  parts: { geo: THREE.BufferGeometry; x?: number; y?: number; z?: number; rx?: number; ry?: number; rz?: number; sx?: number; sy?: number; sz?: number; color?: string }[],
): THREE.BufferGeometry {
  const mat = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const euler = new THREE.Euler();
  const scale = new THREE.Vector3();
  const pVec = new THREE.Vector3();
  const col = new THREE.Color();

  const outPos: number[] = [];
  const outNorm: number[] = [];
  const outUv: number[] = [];
  const outCol: number[] = [];

  for (const part of parts) {
    const g = part.geo.index ? part.geo.toNonIndexed() : part.geo.clone();
    pVec.set(part.x ?? 0, part.y ?? 0, part.z ?? 0);
    euler.set(part.rx ?? 0, part.ry ?? 0, part.rz ?? 0);
    q.setFromEuler(euler);
    scale.set(part.sx ?? 1, part.sy ?? 1, part.sz ?? 1);
    mat.compose(pVec, q, scale);
    g.applyMatrix4(mat);
    g.computeVertexNormals();

    const pAttr = g.getAttribute('position') as THREE.BufferAttribute;
    const nAttr = g.getAttribute('normal') as THREE.BufferAttribute;
    const uAttr = g.getAttribute('uv') as THREE.BufferAttribute | undefined;
    col.set(part.color ?? '#ffffff');

    for (let i = 0; i < pAttr.count; i++) {
      outPos.push(pAttr.getX(i), pAttr.getY(i), pAttr.getZ(i));
      outNorm.push(nAttr.getX(i), nAttr.getY(i), nAttr.getZ(i));
      outUv.push(uAttr ? uAttr.getX(i) : 0.5, uAttr ? uAttr.getY(i) : 0.5);
      outCol.push(col.r, col.g, col.b);
    }
    g.dispose();
  }

  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(outPos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(outNorm, 3));
  out.setAttribute('uv', new THREE.Float32BufferAttribute(outUv, 2));
  out.setAttribute('color', new THREE.Float32BufferAttribute(outCol, 3));
  return out;
}

export type SpeciesHeadKey = 'human' | 'cat' | 'dragon' | 'demon' | 'elf' | 'elfMid' | 'orc' | 'halfling' | 'giant';

export interface SpeciesEyeSpec {
  x: number;
  y: number;
  z: number;
  rotY: number;
  rotZ: number;
  w: number;
  h: number;
}

export function getSpeciesEyeSpec(species: string, orcRatio = 0): SpeciesEyeSpec {
  if (species === 'cat') {
    return { x: 0.030, y: 0.179, z: 0.0885, rotY: 0.44, rotZ: 0.16, w: 0.034, h: 0.0135 };
  }
  if (species === 'dragon') {
    return { x: 0.033, y: 0.186, z: 0.0965, rotY: 0.46, rotZ: 0.14, w: 0.031, h: 0.0115 };
  }
  if (species === 'demon') {
    return { x: 0.029, y: 0.179, z: 0.0875, rotY: 0.42, rotZ: 0.12, w: 0.033, h: 0.013 };
  }
  if (species === 'elf') {
    const t = THREE.MathUtils.clamp(orcRatio, 0, 1);
    return {
      x: THREE.MathUtils.lerp(0.028, 0.030, t),
      y: THREE.MathUtils.lerp(0.180, 0.178, t),
      z: THREE.MathUtils.lerp(0.086, 0.091, t),
      rotY: THREE.MathUtils.lerp(0.43, 0.36, t),
      rotZ: THREE.MathUtils.lerp(0.09, -0.05, t),
      w: THREE.MathUtils.lerp(0.032, 0.033, t),
      h: THREE.MathUtils.lerp(0.0135, 0.012, t),
    };
  }
  if (species === 'halfling') {
    return { x: 0.030, y: 0.178, z: 0.0875, rotY: 0.38, rotZ: 0, w: 0.035, h: 0.0165 };
  }
  if (species === 'giant') {
    return { x: 0.032, y: 0.177, z: 0.0925, rotY: 0.35, rotZ: -0.06, w: 0.035, h: 0.012 };
  }
  return { x: 0.028, y: 0.178, z: 0.0865, rotY: 0.41, rotZ: 0, w: 0.033, h: 0.0145 };
}

export interface Ps1CharGeos {
  head: THREE.BufferGeometry;
  speciesHeads: Record<SpeciesHeadKey, THREE.BufferGeometry>;
  speciesHeadOutlines: Record<SpeciesHeadKey, THREE.BufferGeometry>;
  speciesParts: {
    catEarOuter: THREE.BufferGeometry;
    catEarInner: THREE.BufferGeometry;
    catNose: THREE.BufferGeometry;
    dragonHorn: THREE.BufferGeometry;
    dragonCrest: THREE.BufferGeometry;
    bladedEar: THREE.BufferGeometry;
    halflingEar: THREE.BufferGeometry;
    demonHornCurved: THREE.BufferGeometry;
    demonHornCrown: THREE.BufferGeometry;
    demonHornOni: THREE.BufferGeometry;
    demonHornBroken: THREE.BufferGeometry;
    orcTusk: THREE.BufferGeometry;
    giantShoulder: THREE.BufferGeometry;
  };
  torso: THREE.BufferGeometry;
  pelvis: THREE.BufferGeometry;
  coatSkirt: THREE.BufferGeometry;
  thigh: THREE.BufferGeometry;
  shinBoot: THREE.BufferGeometry;
  shinTrouser: THREE.BufferGeometry;
  boot: THREE.BufferGeometry;
  upperArm: THREE.BufferGeometry;
  forearmHand: THREE.BufferGeometry;
  forearmSleeve: THREE.BufferGeometry;
  hand: THREE.BufferGeometry;
  fist: THREE.BufferGeometry;
  hood: THREE.BufferGeometry;
  hairCrop: THREE.BufferGeometry;
  hairPonytail: THREE.BufferGeometry;
  hairPonytailCap: THREE.BufferGeometry;
  hairPonytailBraid: THREE.BufferGeometry;
  hairSpikes: THREE.BufferGeometry;
  hairBob: THREE.BufferGeometry;
  hairLong: THREE.BufferGeometry;
  hairMohawk: THREE.BufferGeometry;
  hairDreads: THREE.BufferGeometry;
  trenchSkirt: THREE.BufferGeometry;
  kiltSkirt: THREE.BufferGeometry;
  cargoThigh: THREE.BufferGeometry;
  cargoShin: THREE.BufferGeometry;
  hightopBoot: THREE.BufferGeometry;
  highCollar: THREE.BufferGeometry;
  shoulderMantle: THREE.BufferGeometry;
  capeSeg: THREE.BufferGeometry;
  capeSegTop: THREE.BufferGeometry;
  capeSegMid: THREE.BufferGeometry;
  capeSegBot: THREE.BufferGeometry;
  crowdWalker: THREE.BufferGeometry;
  crowdTrim: THREE.BufferGeometry;
  outlines: {
    head: THREE.BufferGeometry;
    torso: THREE.BufferGeometry;
    upperArm: THREE.BufferGeometry;
    forearmSleeve: THREE.BufferGeometry;
    thigh: THREE.BufferGeometry;
    shinTrouser: THREE.BufferGeometry;
    boot: THREE.BufferGeometry;
  };
}

let cachedCharGeos: Ps1CharGeos | null = null;

/** Singleton 7.5-head 1998 Silent Hill / Resident Evil 2 / Tomb Raider PS1 humanoid character meshes. */
export function getPs1CharGeos(): Ps1CharGeos {
  if (cachedCharGeos) return cachedCharGeos;

  // 1. Clean Classic Low-Poly PS1 Head & Neck (12 radial segs, smooth minimal planes)
  const head = buildLoftGeo([
    { y: 0.000, rx: 0.044, rz: 0.044, oz: -0.010 },
    { y: 0.072, rx: 0.043, rz: 0.043, oz: -0.012 },
    {
      y: 0.086,
      rx: 0.062,
      rz: 0.076,
      oz: 0.010,
      sculpt: (_, c) => (c > 0.85 ? { dz: 0.010 } : c < 0.1 ? { dy: 0.022 } : undefined),
    },
    {
      y: 0.122,
      rx: 0.074,
      rz: 0.084,
      oz: 0.008,
      sculpt: (_, c) => (c > 0.95 ? { dz: 0.008 } : undefined),
    },
    {
      y: 0.154,
      rx: 0.079,
      rz: 0.086,
      oz: 0.006,
      sculpt: (_, c) => (c > 0.95 ? { dz: 0.016 } : undefined),
    },
    {
      // Level, smooth eye line (zero dy skew across front)
      y: 0.180,
      rx: 0.081,
      rz: 0.087,
      oz: 0.004,
      sculpt: (_, c) => (c > 0.95 ? { dz: 0.005 } : undefined),
    },
    { y: 0.214, rx: 0.082, rz: 0.088, oz: 0.002 },
    { y: 0.264, rx: 0.076, rz: 0.084, oz: -0.006 },
    { y: 0.296, rx: 0.042, rz: 0.048, oz: -0.010 },
  ], 12, true, false);

  // 1b. Bespoke Sculpted PS1 Species Heads (true integrated skulls — zero pasted-on muzzle cubes)
  const catHead = buildLoftGeo([
    { y: 0.000, rx: 0.041, rz: 0.041, oz: -0.010 },
    { y: 0.072, rx: 0.040, rz: 0.040, oz: -0.012 },
    {
      y: 0.088,
      rx: 0.056,
      rz: 0.075,
      oz: 0.012,
      sculpt: (_, c, s) => {
        if (c > 0.90) return { dz: 0.022 };
        if (c > 0.70) return { dx: -Math.sign(s) * 0.008, dz: 0.014 };
        if (c < 0.1) return { dy: 0.022 };
        return undefined;
      },
    },
    {
      y: 0.118,
      rx: 0.076,
      rz: 0.084,
      oz: 0.010,
      sculpt: (_, c, s) => {
        if (c > 0.92) return { dz: 0.036 };
        if (c > 0.72) return { dx: -Math.sign(s) * 0.010, dz: 0.024 };
        if (c > 0.20) return { dx: Math.sign(s) * 0.010 };
        return undefined;
      },
    },
    {
      y: 0.148,
      rx: 0.083,
      rz: 0.086,
      oz: 0.008,
      sculpt: (_, c, s) => {
        if (c > 0.92) return { dy: -0.004, dz: 0.036 };
        if (c > 0.72) return { dz: 0.016 };
        if (c > 0.20) return { dx: Math.sign(s) * 0.012, dy: -0.004 };
        return undefined;
      },
    },
    {
      y: 0.180,
      rx: 0.083,
      rz: 0.088,
      oz: 0.004,
      sculpt: (_, c) => (c > 0.92 ? { dz: 0.010 } : undefined),
    },
    { y: 0.214, rx: 0.082, rz: 0.088, oz: 0.002 },
    { y: 0.264, rx: 0.076, rz: 0.084, oz: -0.006 },
    { y: 0.296, rx: 0.042, rz: 0.048, oz: -0.010 },
  ], 12, true, false);

  const dragonHead = buildLoftGeo([
    { y: 0.000, rx: 0.050, rz: 0.050, oz: -0.010 },
    { y: 0.072, rx: 0.048, rz: 0.048, oz: -0.012 },
    {
      y: 0.090,
      rx: 0.068,
      rz: 0.084,
      oz: 0.018,
      sculpt: (_, c, s) => {
        if (c > 0.92) return { dz: 0.064 };
        if (c > 0.72) return { dx: -Math.sign(s) * 0.016, dz: 0.046 };
        if (c > 0.20) return { dx: Math.sign(s) * 0.015, dy: 0.012 };
        return { dy: 0.022 };
      },
    },
    {
      y: 0.126,
      rx: 0.078,
      rz: 0.088,
      oz: 0.016,
      sculpt: (_, c, s) => {
        if (c > 0.92) return { dz: 0.078 };
        if (c > 0.72) return { dx: -Math.sign(s) * 0.018, dz: 0.056 };
        if (c > 0.20) return { dx: Math.sign(s) * 0.012 };
        return undefined;
      },
    },
    {
      y: 0.158,
      rx: 0.082,
      rz: 0.088,
      oz: 0.012,
      sculpt: (_, c, s) => {
        if (c > 0.92) return { dy: -0.008, dz: 0.068 };
        if (c > 0.72) return { dx: -Math.sign(s) * 0.014, dz: 0.042 };
        return undefined;
      },
    },
    {
      y: 0.186,
      rx: 0.084,
      rz: 0.088,
      oz: 0.006,
      sculpt: (_, c) => {
        if (c > 0.92) return { dz: 0.022 };
        if (c > 0.72) return { dz: 0.014 };
        return undefined;
      },
    },
    {
      y: 0.218,
      rx: 0.084,
      rz: 0.088,
      oz: 0.002,
      sculpt: (_, c) => (c > 0.72 ? { dz: 0.014 } : undefined),
    },
    { y: 0.264, rx: 0.077, rz: 0.084, oz: -0.006 },
    { y: 0.296, rx: 0.043, rz: 0.049, oz: -0.010 },
  ], 12, true, false);

  const demonHead = buildLoftGeo([
    { y: 0.000, rx: 0.042, rz: 0.042, oz: -0.010 },
    { y: 0.072, rx: 0.041, rz: 0.041, oz: -0.012 },
    {
      y: 0.086,
      rx: 0.050,
      rz: 0.074,
      oz: 0.012,
      sculpt: (_, c) => (c > 0.85 ? { dz: 0.014 } : c < 0.1 ? { dy: 0.022 } : undefined),
    },
    {
      y: 0.122,
      rx: 0.070,
      rz: 0.084,
      oz: 0.008,
      sculpt: (_, c) => (c > 0.95 ? { dz: 0.009 } : undefined),
    },
    {
      y: 0.154,
      rx: 0.083,
      rz: 0.086,
      oz: 0.006,
      sculpt: (_, c, s) => {
        if (c > 0.95) return { dz: 0.017 };
        if (c > 0.30) return { dx: Math.sign(s) * 0.006 };
        return undefined;
      },
    },
    {
      y: 0.180,
      rx: 0.081,
      rz: 0.087,
      oz: 0.004,
      sculpt: (_, c) => (c > 0.95 ? { dz: 0.007 } : undefined),
    },
    {
      y: 0.214,
      rx: 0.082,
      rz: 0.088,
      oz: 0.002,
      sculpt: (_, c) => (c > 0.92 ? { dz: 0.008 } : undefined),
    },
    { y: 0.264, rx: 0.076, rz: 0.084, oz: -0.006 },
    { y: 0.296, rx: 0.042, rz: 0.048, oz: -0.010 },
  ], 12, true, false);

  const buildElfOrcHead = (t: number) => buildLoftGeo([
    { y: 0.000, rx: THREE.MathUtils.lerp(0.040, 0.054, t), rz: THREE.MathUtils.lerp(0.040, 0.052, t), oz: -0.010 },
    { y: 0.072, rx: THREE.MathUtils.lerp(0.039, 0.052, t), rz: THREE.MathUtils.lerp(0.039, 0.050, t), oz: -0.012 },
    {
      y: 0.086,
      rx: THREE.MathUtils.lerp(0.050, 0.078, t),
      rz: THREE.MathUtils.lerp(0.073, 0.084, t),
      oz: THREE.MathUtils.lerp(0.010, 0.016, t),
      sculpt: (_, c, s) => {
        if (c > 0.72) return { dx: Math.sign(s) * 0.004 * t, dz: THREE.MathUtils.lerp(0.012, 0.024, t) };
        if (c < 0.1) return { dy: 0.022 };
        return undefined;
      },
    },
    {
      y: 0.122,
      rx: THREE.MathUtils.lerp(0.068, 0.085, t),
      rz: THREE.MathUtils.lerp(0.082, 0.088, t),
      oz: THREE.MathUtils.lerp(0.008, 0.012, t),
      sculpt: (_, c) => (c > 0.95 ? { dz: THREE.MathUtils.lerp(0.007, 0.012, t) } : undefined),
    },
    {
      y: 0.154,
      rx: THREE.MathUtils.lerp(0.075, 0.088, t),
      rz: THREE.MathUtils.lerp(0.085, 0.089, t),
      oz: 0.006,
      sculpt: (_, c, s) => {
        if (c > 0.95) return { dz: THREE.MathUtils.lerp(0.015, 0.019, t) };
        if (c > 0.30) return { dx: Math.sign(s) * 0.005 };
        return undefined;
      },
    },
    {
      y: 0.180,
      rx: THREE.MathUtils.lerp(0.079, 0.087, t),
      rz: 0.087,
      oz: 0.004,
      sculpt: (_, c) => (c > 0.95 ? { dz: THREE.MathUtils.lerp(0.006, 0.010, t) } : undefined),
    },
    {
      y: 0.214,
      rx: THREE.MathUtils.lerp(0.080, 0.088, t),
      rz: 0.088,
      oz: 0.002,
      sculpt: (_, c) => (c > 0.72 && t > 0.25 ? { dz: 0.018 * t } : undefined),
    },
    { y: 0.264, rx: 0.076, rz: 0.084, oz: -0.006 },
    { y: 0.296, rx: 0.042, rz: 0.048, oz: -0.010 },
  ], 12, true, false);

  const elfHead = buildElfOrcHead(0);
  const elfMidHead = buildElfOrcHead(0.5);
  const orcHead = buildElfOrcHead(1.0);

  const halflingHead = buildLoftGeo([
    { y: 0.000, rx: 0.043, rz: 0.043, oz: -0.010 },
    { y: 0.072, rx: 0.042, rz: 0.042, oz: -0.012 },
    {
      y: 0.086,
      rx: 0.068,
      rz: 0.076,
      oz: 0.010,
      sculpt: (_, c) => (c > 0.85 ? { dz: 0.008 } : c < 0.1 ? { dy: 0.020 } : undefined),
    },
    {
      y: 0.122,
      rx: 0.084,
      rz: 0.085,
      oz: 0.008,
      sculpt: (_, c) => (c > 0.95 ? { dz: 0.006 } : undefined),
    },
    {
      y: 0.154,
      rx: 0.086,
      rz: 0.087,
      oz: 0.006,
      sculpt: (_, c) => (c > 0.95 ? { dz: 0.013 } : undefined),
    },
    { y: 0.180, rx: 0.085, rz: 0.088, oz: 0.004 },
    { y: 0.214, rx: 0.085, rz: 0.089, oz: 0.002 },
    { y: 0.264, rx: 0.079, rz: 0.085, oz: -0.005 },
    { y: 0.296, rx: 0.045, rz: 0.050, oz: -0.009 },
  ], 12, true, false);

  const giantHead = buildLoftGeo([
    { y: 0.000, rx: 0.056, rz: 0.054, oz: -0.010 },
    { y: 0.072, rx: 0.054, rz: 0.052, oz: -0.012 },
    {
      y: 0.086,
      rx: 0.078,
      rz: 0.082,
      oz: 0.012,
      sculpt: (_, c, s) => {
        if (c > 0.72) return { dx: Math.sign(s) * 0.005, dz: 0.016 };
        if (c > 0.25) return { dx: Math.sign(s) * 0.008 };
        if (c < 0.1) return { dy: 0.022 };
        return undefined;
      },
    },
    { y: 0.122, rx: 0.086, rz: 0.088, oz: 0.010, sculpt: (_, c) => (c > 0.95 ? { dz: 0.010 } : undefined) },
    { y: 0.154, rx: 0.090, rz: 0.090, oz: 0.008, sculpt: (_, c) => (c > 0.95 ? { dz: 0.018 } : undefined) },
    { y: 0.180, rx: 0.089, rz: 0.090, oz: 0.005, sculpt: (_, c) => (c > 0.95 ? { dz: 0.009 } : undefined) },
    {
      y: 0.214,
      rx: 0.089,
      rz: 0.090,
      oz: 0.003,
      sculpt: (_, c) => (c > 0.92 ? { dz: 0.022 } : c > 0.72 ? { dz: 0.020 } : undefined),
    },
    { y: 0.264, rx: 0.081, rz: 0.086, oz: -0.006 },
    { y: 0.296, rx: 0.046, rz: 0.051, oz: -0.010 },
  ], 12, true, false);

  const speciesHeads: Record<SpeciesHeadKey, THREE.BufferGeometry> = {
    human: head,
    cat: catHead,
    dragon: dragonHead,
    demon: demonHead,
    elf: elfHead,
    elfMid: elfMidHead,
    orc: orcHead,
    halfling: halflingHead,
    giant: giantHead,
  };

  // Sculpted organic lofted species features (ears, curved horns, tusks, dragon crest, giant pauldrons)
  const catEarOuter = buildLoftGeo([
    { y: 0.00, rx: 0.032, rz: 0.022 },
    { y: 0.04, rx: 0.028, rz: 0.017, oz: 0.004 },
    { y: 0.09, rx: 0.014, rz: 0.009, oz: 0.008 },
    { y: 0.125, rx: 0.003, rz: 0.003, oz: 0.010 },
  ], 6);
  const catEarInner = buildLoftGeo([
    { y: 0.01, rx: 0.018, rz: 0.008, oz: 0.010 },
    { y: 0.05, rx: 0.014, rz: 0.006, oz: 0.012 },
    { y: 0.095, rx: 0.004, rz: 0.003, oz: 0.011 },
  ], 5);
  const catNose = buildLoftGeo([
    { y: -0.009, rx: 0.006, rz: 0.008 },
    { y: 0.004, rx: 0.015, rz: 0.012, oz: 0.004 },
    { y: 0.009, rx: 0.011, rz: 0.008 },
  ], 6);
  const dragonHorn = buildLoftGeo([
    { y: 0.00, rx: 0.026, rz: 0.026 },
    { y: 0.05, rx: 0.022, rz: 0.022, oz: -0.012 },
    { y: 0.11, rx: 0.015, rz: 0.015, oz: -0.030 },
    { y: 0.17, rx: 0.008, rz: 0.008, oz: -0.042 },
    { y: 0.21, rx: 0.002, rz: 0.002, oz: -0.046 },
  ], 6);
  const dragonCrest = buildLoftGeo([
    { y: 0.00, rx: 0.010, rz: 0.052 },
    { y: 0.035, rx: 0.006, rz: 0.038, oz: -0.018 },
    { y: 0.068, rx: 0.002, rz: 0.016, oz: -0.032 },
  ], 6);
  const bladedEar = buildLoftGeo([
    { y: 0.00, rx: 0.018, rz: 0.028 },
    { y: 0.05, rx: 0.013, rz: 0.022, oz: -0.008 },
    { y: 0.11, rx: 0.007, rz: 0.012, oz: -0.020 },
    { y: 0.16, rx: 0.002, rz: 0.003, oz: -0.028 },
  ], 6);
  const halflingEar = buildLoftGeo([
    { y: 0.00, rx: 0.012, rz: 0.020 },
    { y: 0.035, rx: 0.009, rz: 0.015, oz: -0.004 },
    { y: 0.075, rx: 0.003, rz: 0.005, oz: -0.008 },
  ], 6);
  const demonHornCurved = buildLoftGeo([
    { y: 0.00, rx: 0.028, rz: 0.028 },
    { y: 0.055, rx: 0.024, rz: 0.024, ox: 0.014, oz: -0.010 },
    { y: 0.115, rx: 0.019, rz: 0.019, ox: 0.026, oz: -0.036 },
    { y: 0.165, rx: 0.012, rz: 0.012, ox: 0.018, oz: -0.062 },
    { y: 0.205, rx: 0.003, rz: 0.003, ox: 0.004, oz: -0.056 },
  ], 6);
  const demonHornCrown = buildLoftGeo([
    { y: 0.00, rx: 0.026, rz: 0.026 },
    { y: 0.07, rx: 0.021, rz: 0.020, oz: -0.008 },
    { y: 0.15, rx: 0.013, rz: 0.013, ox: 0.008, oz: -0.002 },
    { y: 0.23, rx: 0.003, rz: 0.003, ox: 0.014, oz: 0.010 },
  ], 6);
  const demonHornOni = buildLoftGeo([
    { y: 0.00, rx: 0.028, rz: 0.028 },
    { y: 0.05, rx: 0.021, rz: 0.021, oz: 0.020 },
    { y: 0.11, rx: 0.012, rz: 0.012, oz: 0.044 },
    { y: 0.155, rx: 0.003, rz: 0.003, oz: 0.056 },
  ], 6);
  const demonHornBroken = buildLoftGeo([
    { y: 0.00, rx: 0.028, rz: 0.028 },
    { y: 0.05, rx: 0.025, rz: 0.025, ox: 0.012, oz: -0.008 },
    { y: 0.075, rx: 0.022, rz: 0.022, ox: 0.016, oz: -0.014 },
  ], 6);
  const orcTusk = buildLoftGeo([
    { y: 0.00, rx: 0.011, rz: 0.012 },
    { y: 0.022, rx: 0.009, rz: 0.010, oz: 0.004 },
    { y: 0.044, rx: 0.005, rz: 0.006, oz: 0.002 },
    { y: 0.060, rx: 0.0015, rz: 0.0015, oz: -0.002 },
  ], 5);
  const giantShoulder = buildLoftGeo([
    { y: -0.045, rx: 0.078, rz: 0.095 },
    { y: 0.005, rx: 0.106, rz: 0.118, sculpt: (_, c) => ({ dz: c > 0.5 ? 0.012 : 0 }) },
    { y: 0.048, rx: 0.068, rz: 0.082 },
  ], 6);

  const speciesParts = {
    catEarOuter,
    catEarInner,
    catNose,
    dragonHorn,
    dragonCrest,
    bladedEar,
    halflingEar,
    demonHornCurved,
    demonHornCrown,
    demonHornOni,
    demonHornBroken,
    orcTusk,
    giantShoulder,
  };

  const speciesHeadOutlines: Record<SpeciesHeadKey, THREE.BufferGeometry> = {
    human: buildSmoothNormalOutlineGeo(head),
    cat: buildSmoothNormalOutlineGeo(catHead),
    dragon: buildSmoothNormalOutlineGeo(dragonHead),
    demon: buildSmoothNormalOutlineGeo(demonHead),
    elf: buildSmoothNormalOutlineGeo(elfHead),
    elfMid: buildSmoothNormalOutlineGeo(elfMidHead),
    orc: buildSmoothNormalOutlineGeo(orcHead),
    halfling: buildSmoothNormalOutlineGeo(halflingHead),
    giant: buildSmoothNormalOutlineGeo(giantHead),
  };

  // 2. Realistic PS1 Open-Jacket Upper Torso (narrow waist -> angled ribcage -> sloped shoulders)
  const torso = buildLoftGeo([
    { y: 0.00, rx: 0.128, rz: 0.092 },
    { y: 0.16, rx: 0.164, rz: 0.108, sculpt: (_, c) => ({ dz: c > 0.55 ? 0.014 : 0 }) },
    { y: 0.35, rx: 0.206, rz: 0.124, sculpt: (_, c) => ({ dz: c > 0.5 ? 0.018 : 0 }) },
    { y: 0.48, rx: 0.212, rz: 0.108 },
    { y: 0.54, rx: 0.086, rz: 0.072 },
  ], 8);

  // 3. Natural Hips / Waist Trouser Top (matches belt line cleanly)
  const pelvis = buildLoftGeo([
    { y: -0.08, rx: 0.146, rz: 0.104 },
    { y: 0.00, rx: 0.152, rz: 0.108 },
    { y: 0.07, rx: 0.132, rz: 0.095 },
  ], 8);

  // 4. Tailored Jacket Lower Hem (Harry Mason / Leon Kennedy waist-coat drape, sleek not bulky)
  const coatSkirt = buildLoftGeo([
    { y: 0.05, rx: 0.142, rz: 0.102 },
    { y: -0.04, rx: 0.168, rz: 0.118, sculpt: (_, c) => ({ dz: c > 0.65 ? -0.016 : 0 }) },
    { y: -0.15, rx: 0.184, rz: 0.128, sculpt: (_, c) => ({ dy: c > 0.68 ? 0.045 : 0, dz: c > 0.6 ? -0.018 : 0 }) },
  ], 8, false, false);

  // 5. Tall Slender PS1 Trouser Thigh (0 -> -0.48)
  const thigh = buildLoftGeo([
    { y: 0.02, rx: 0.082, rz: 0.086 },
    { y: -0.16, rx: 0.074, rz: 0.078 },
    { y: -0.36, rx: 0.062, rz: 0.064 },
    { y: -0.48, rx: 0.056, rz: 0.058 },
  ], 8);

  // 6. Contrasting Trouser Calf (-0.00 -> -0.40, subtle Silent Hill 1999 jean flare above boot)
  const shinTrouser = buildLoftGeo([
    { y: 0.01, rx: 0.056, rz: 0.058 },
    { y: -0.16, rx: 0.058, rz: 0.062, oz: -0.010 },
    { y: -0.31, rx: 0.052, rz: 0.056, oz: -0.004 },
    { y: -0.40, rx: 0.062, rz: 0.066, oz: 0.002 },
  ], 8);

  // 7. Distinct Sculpted Dark Leather PS1 Boot (-0.37 -> -0.52 below knee, forward toe wedge)
  const boot = buildLoftGeo([
    { y: -0.36, rx: 0.056, rz: 0.060, oz: 0.002 },
    { y: -0.44, rx: 0.054, rz: 0.066, oz: 0.014 },
    { y: -0.49, rx: 0.058, rz: 0.084, oz: 0.030, sculpt: (_, c) => ({ dz: c > 0.4 ? 0.036 : 0 }) },
    { y: -0.525, rx: 0.056, rz: 0.080, oz: 0.032, sculpt: (_, c) => ({ dz: c > 0.4 ? 0.034 : 0 }) },
  ], 8);

  // Combined legacy shinBoot for callers expecting single calf+boot mesh
  const shinBoot = mergeLoftParts([{ geo: shinTrouser }, { geo: boot }]);

  // 8. Natural Jacket Upper Sleeve (0 -> -0.31)
  const upperArm = buildLoftGeo([
    { y: 0.03, rx: 0.068, rz: 0.070 },
    { y: -0.11, rx: 0.060, rz: 0.062 },
    { y: -0.23, rx: 0.052, rz: 0.054 },
    { y: -0.31, rx: 0.048, rz: 0.050 },
  ], 6);

  // 9. Forearm Jacket Sleeve (0 -> -0.25) + Distinct Skin-Toned PS1 Sculpted Hand (-0.25 -> -0.36)
  const forearmSleeve = buildLoftGeo([
    { y: 0.01, rx: 0.048, rz: 0.050 },
    { y: -0.12, rx: 0.052, rz: 0.054 },
    { y: -0.24, rx: 0.044, rz: 0.046 },
  ], 6);

  const hand = buildLoftGeo([
    { y: -0.23, rx: 0.036, rz: 0.032, oz: 0.004 },
    { y: -0.28, rx: 0.044, rz: 0.036, oz: 0.008 },
    { y: -0.35, rx: 0.034, rz: 0.026, oz: 0.012 },
  ], 6);

  const fist = buildLoftGeo([
    { y: -0.24, rx: 0.044, rz: 0.042, oz: 0.006 },
    { y: -0.29, rx: 0.056, rz: 0.054, oz: 0.012 },
    { y: -0.36, rx: 0.050, rz: 0.048, oz: 0.012 },
  ], 6);

  const forearmHand = mergeLoftParts([{ geo: forearmSleeve }, { geo: hand }]);

  // 10. Hairstyles: Parted Low-Poly Hero Crop (12-seg sleek fit over smooth forehead)
  const hairCrop = buildLoftGeo([
    { y: 0.136, rx: 0.086, rz: 0.092, oz: -0.014, sculpt: (_, c) => ({ dz: c > 0.35 ? -0.040 : 0 }) },
    { y: 0.216, rx: 0.088, rz: 0.094, oz: -0.006, sculpt: (_, c, s) => ({ dz: c > 0.55 ? (s > 0 ? 0.012 : 0.006) : 0 }) },
    { y: 0.270, rx: 0.080, rz: 0.088, oz: -0.006 },
    { y: 0.304, rx: 0.043, rz: 0.050, oz: -0.010 },
  ], 12);

  // 11. Tomb Raider / Claire Redfield Hair Cap + Hanging Segmented Braid/Ponytail
  const ponytCap = buildLoftGeo([
    { y: 0.135, rx: 0.089, rz: 0.094, oz: -0.014, sculpt: (_, c) => ({ dz: c > 0.35 ? -0.040 : 0 }) },
    { y: 0.220, rx: 0.092, rz: 0.098, oz: -0.006, sculpt: (_, c) => ({ dz: c > 0.65 ? 0.012 : 0 }) },
    { y: 0.290, rx: 0.084, rz: 0.092, oz: -0.008 },
    { y: 0.318, rx: 0.042, rz: 0.048, oz: -0.012 },
  ], 12);
  const braid = buildLoftGeo([
    { y: 0.19, rx: 0.028, rz: 0.028, oz: -0.098 },
    { y: 0.11, rx: 0.036, rz: 0.034, oz: -0.116 },
    { y: 0.00, rx: 0.030, rz: 0.028, oz: -0.128 },
    { y: -0.12, rx: 0.022, rz: 0.020, oz: -0.138 },
    { y: -0.22, rx: 0.008, rz: 0.008, oz: -0.145 },
  ], 5);
  const hairPonytail = mergeLoftParts([{ geo: ponytCap }, { geo: braid }]);
  const hairPonytailCap = ponytCap;
  const hairPonytailBraid = braid.clone();
  hairPonytailBraid.translate(0, -0.19, 0.098);
  braid.dispose();

  // 12. Iconic Multi-Spike PS1 Hero Hair (6 distinct angular low-poly spikes)
  const spikeCap = buildLoftGeo([
    { y: 0.165, rx: 0.088, rz: 0.094, oz: -0.014, sculpt: (_, c) => ({ dz: c > 0.35 ? -0.040 : 0 }) },
    { y: 0.248, rx: 0.090, rz: 0.096, oz: -0.006, sculpt: (_, c) => ({ dz: c > 0.65 ? 0.012 : 0 }) },
    { y: 0.312, rx: 0.056, rz: 0.062, oz: -0.012 },
  ], 12);
  const spikeCone = new THREE.ConeGeometry(0.036, 0.145, 4);
  const hairSpikes = mergeLoftParts([
    { geo: spikeCap },
    { geo: spikeCone, x: 0, y: 0.34, z: 0.04, rx: 0.45 },
    { geo: spikeCone, x: 0.058, y: 0.32, z: 0.02, rx: 0.32, rz: -0.58 },
    { geo: spikeCone, x: -0.058, y: 0.32, z: 0.02, rx: 0.32, rz: 0.58 },
    { geo: spikeCone, x: 0.046, y: 0.31, z: -0.05, rx: -0.55, rz: -0.42 },
    { geo: spikeCone, x: -0.046, y: 0.31, z: -0.05, rx: -0.55, rz: 0.42 },
    { geo: spikeCone, x: 0, y: 0.34, z: -0.06, rx: -0.78 },
  ]);
  spikeCap.dispose();
  spikeCone.dispose();

  // 12b. Sharp Chin-Length PS1 Bob
  const hairBob = buildLoftGeo([
    { y: 0.078, rx: 0.106, rz: 0.106, oz: -0.024, sculpt: (_, c) => ({ dz: c > 0.38 ? -0.052 : 0 }) },
    { y: 0.175, rx: 0.100, rz: 0.104, oz: -0.014, sculpt: (_, c) => ({ dz: c > 0.50 ? -0.036 : 0 }) },
    { y: 0.270, rx: 0.094, rz: 0.100, oz: -0.006 },
    { y: 0.320, rx: 0.050, rz: 0.060, oz: -0.012 },
  ], 12);

  // 12c. Long Flowing Mane (cap + cascading back cloak of hair)
  const longMane = buildLoftGeo([
    { y: -0.14, rx: 0.125, rz: 0.048, oz: -0.115 },
    { y: 0.02, rx: 0.116, rz: 0.052, oz: -0.102 },
    { y: 0.18, rx: 0.102, rz: 0.064, oz: -0.072 },
    { y: 0.27, rx: 0.088, rz: 0.088, oz: -0.025 },
  ], 8);
  const hairLong = mergeLoftParts([{ geo: hairCrop }, { geo: longMane }]);
  longMane.dispose();

  // 12d. Tall Angular Punk Mohawk Fin
  const finPart = new THREE.BoxGeometry(0.038, 0.145, 0.19);
  const finBack = new THREE.BoxGeometry(0.034, 0.12, 0.08);
  const mohawkBase = buildLoftGeo([
    { y: 0.18, rx: 0.086, rz: 0.094, oz: -0.012, sculpt: (_, c) => ({ dz: c > 0.35 ? -0.038 : 0 }) },
    { y: 0.27, rx: 0.078, rz: 0.088, oz: -0.008 },
    { y: 0.31, rx: 0.040, rz: 0.052, oz: -0.012 },
  ], 12);
  const hairMohawk = mergeLoftParts([
    { geo: mohawkBase, sx: 0.42, sz: 0.98 },
    { geo: finPart, x: 0, y: 0.34, z: -0.005, rx: -0.12 },
    { geo: finBack, x: 0, y: 0.24, z: -0.115, rx: 0.45 },
  ]);
  finPart.dispose();
  finBack.dispose();
  mohawkBase.dispose();

  // 12e. Symmetrical Tiered PS1 Dreads / Locs (sweeping sides & back, zero front-face blocking)
  const dreadCap = buildLoftGeo([
    { y: 0.175, rx: 0.085, rz: 0.092, oz: -0.012, sculpt: (_, c) => ({ dz: c > 0.45 ? -0.042 : 0 }) },
    { y: 0.220, rx: 0.088, rz: 0.094, oz: -0.008, sculpt: (_, c) => ({ dz: c > 0.55 ? -0.014 : 0 }) },
    { y: 0.275, rx: 0.080, rz: 0.088, oz: -0.008 },
    { y: 0.305, rx: 0.044, rz: 0.052, oz: -0.010 },
  ], 12);
  const locGeo = buildLoftGeo([
    { y: -0.24, rx: 0.008, rz: 0.008 },
    { y: -0.15, rx: 0.014, rz: 0.014 },
    { y: -0.05, rx: 0.017, rz: 0.017 },
    { y: 0.00, rx: 0.018, rz: 0.018 },
  ], 5);
  const locShortGeo = buildLoftGeo([
    { y: -0.18, rx: 0.007, rz: 0.007 },
    { y: -0.09, rx: 0.013, rz: 0.013 },
    { y: 0.00, rx: 0.016, rz: 0.016 },
  ], 5);
  const dreadParts: { geo: THREE.BufferGeometry; x?: number; y?: number; z?: number; rx?: number; rz?: number }[] = [
    { geo: dreadCap },
  ];
  for (let i = 0; i < 9; i++) {
    const theta = Math.PI * 0.50 + (i / 8) * Math.PI * 1.00;
    dreadParts.push({
      geo: locGeo,
      x: Math.sin(theta) * 0.090,
      y: 0.215,
      z: -0.008 + Math.cos(theta) * 0.092,
      rx: 0.16 + (-Math.cos(theta)) * 0.12,
      rz: Math.sin(theta) * 0.16,
    });
  }
  for (let i = 0; i < 5; i++) {
    const theta = Math.PI * 0.65 + (i / 4) * Math.PI * 0.70;
    dreadParts.push({
      geo: locShortGeo,
      x: Math.sin(theta) * 0.062,
      y: 0.275,
      z: -0.014 + Math.cos(theta) * 0.068,
      rx: 0.28 + (-Math.cos(theta)) * 0.16,
      rz: Math.sin(theta) * 0.22,
    });
  }
  const hairDreads = mergeLoftParts(dreadParts);
  dreadCap.dispose();
  locGeo.dispose();
  locShortGeo.dispose();

  // Extra Wardrobe Meshes: Long Trench Drape, War Kilt, Cargo Legs & Chunky Hightops
  const trenchSkirt = buildLoftGeo([
    { y: 0.06, rx: 0.148, rz: 0.106 },
    { y: -0.12, rx: 0.192, rz: 0.138, sculpt: (_, c) => ({ dz: c > 0.6 ? -0.022 : 0 }) },
    { y: -0.38, rx: 0.228, rz: 0.164, sculpt: (_, c) => ({ dy: c > 0.65 ? 0.085 : 0, dz: c > 0.58 ? -0.024 : 0 }) },
  ], 8, false, false);

  const kiltSkirt = buildLoftGeo([
    { y: 0.04, rx: 0.156, rz: 0.116 },
    { y: -0.16, rx: 0.205, rz: 0.148 },
    { y: -0.32, rx: 0.232, rz: 0.168 },
  ], 8, false, false);

  const cargoThigh = buildLoftGeo([
    { y: 0.02, rx: 0.098, rz: 0.100 },
    { y: -0.18, rx: 0.094, rz: 0.096 },
    { y: -0.36, rx: 0.082, rz: 0.084 },
    { y: -0.48, rx: 0.072, rz: 0.074 },
  ], 6);

  const cargoShin = buildLoftGeo([
    { y: 0.01, rx: 0.074, rz: 0.076 },
    { y: -0.18, rx: 0.078, rz: 0.080, oz: -0.008 },
    { y: -0.38, rx: 0.070, rz: 0.074, oz: 0.002 },
  ], 6);

  const hightopBoot = buildLoftGeo([
    { y: -0.33, rx: 0.070, rz: 0.072, oz: 0.004 },
    { y: -0.43, rx: 0.068, rz: 0.080, oz: 0.018 },
    { y: -0.49, rx: 0.072, rz: 0.102, oz: 0.036, sculpt: (_, c) => ({ dz: c > 0.4 ? 0.042 : 0 }) },
    { y: -0.535, rx: 0.070, rz: 0.098, oz: 0.036, sculpt: (_, c) => ({ dz: c > 0.4 ? 0.040 : 0 }) },
  ], 6);

  // 13. Low-Profile Parka Hood
  const hood = buildLoftGeo([
    { y: 0.02, rx: 0.100, rz: 0.110, oz: -0.02 },
    { y: 0.15, rx: 0.106, rz: 0.116, oz: -0.022, sculpt: (_, c) => ({ dz: c > 0.55 ? -0.044 : 0 }) },
    { y: 0.26, rx: 0.102, rz: 0.120, oz: -0.026, sculpt: (_, c) => ({ dz: c < -0.4 ? -0.035 : c > 0.6 ? -0.024 : 0 }) },
    { y: 0.328, rx: 0.068, rz: 0.090, oz: -0.042 },
  ], 12, true, false);

  // 14. Upturned Jacket Collar (Harry / Leon open lapel neck)
  const highCollar = buildLoftGeo([
    { y: 0.00, rx: 0.092, rz: 0.082, oz: -0.012 },
    { y: 0.055, rx: 0.112, rz: 0.096, oz: -0.022, sculpt: (_, c) => ({ dz: c > 0.5 ? -0.032 : 0 }) },
    { y: 0.10, rx: 0.124, rz: 0.104, oz: -0.030, sculpt: (_, c) => ({ dz: c > 0.5 ? -0.040 : 0 }) },
  ], 8, false, false);

  // 15. Tailored Jacket Shoulder Lap / Half-Mantle
  const shoulderMantle = buildLoftGeo([
    { y: 0.38, rx: 0.228, rz: 0.140 },
    { y: 0.48, rx: 0.224, rz: 0.122 },
    { y: 0.55, rx: 0.128, rz: 0.096 },
  ], 8, false, false);

  // 16. Tapered Trapezoidal Cloth Panels (compatible capeSeg + continuous UV 3-tier drape)
  const makeCapeSeg = (wTop: number, wBot: number, h: number, zBot: number, vTop: number, vBot: number) => {
    const geo = new THREE.BufferGeometry();
    const v = new Float32Array([
      -wTop, 0, 0,   wTop, 0, 0,   wBot, -h, zBot,
      -wTop, 0, 0,   wBot, -h, zBot,  -wBot, -h, zBot,
    ]);
    const uv = new Float32Array([0, vTop, 1, vTop, 1, vBot, 0, vTop, 1, vBot, 0, vBot]);
    geo.setAttribute('position', new THREE.BufferAttribute(v, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geo.computeVertexNormals();
    return geo;
  };
  const capeSeg = makeCapeSeg(0.17, 0.23, 0.38, -0.03, 1, 0);
  const capeSegTop = makeCapeSeg(0.17, 0.20, 0.36, -0.02, 1.0, 0.67);
  const capeSegMid = makeCapeSeg(0.20, 0.24, 0.36, -0.025, 0.67, 0.33);
  const capeSegBot = makeCapeSeg(0.24, 0.28, 0.38, -0.03, 0.33, 0.0);

  // 17. Fallback static silhouette matching new 7.5-head Silent Hill proportions
  const crowdWalker = mergeLoftParts([
    { geo: thigh, x: -0.095, y: 1.04, z: 0.02, rx: -0.1, color: '#6b7e9c' },
    { geo: shinTrouser, x: -0.095, y: 0.56, z: 0.06, rx: 0.14, color: '#6b7e9c' },
    { geo: boot, x: -0.095, y: 0.56, z: 0.06, rx: 0.14, color: '#4a3934' },
    { geo: thigh, x: 0.095, y: 1.04, z: -0.02, rx: 0.1, color: '#6b7e9c' },
    { geo: shinTrouser, x: 0.095, y: 0.56, z: -0.06, rx: -0.08, color: '#6b7e9c' },
    { geo: boot, x: 0.095, y: 0.56, z: -0.06, rx: -0.08, color: '#4a3934' },
    { geo: coatSkirt, x: 0, y: 1.06, z: 0, color: '#8f6246' },
    { geo: torso, x: 0, y: 1.06, z: 0, color: '#8f6246' },
    { geo: upperArm, x: -0.21, y: 1.56, z: 0, rx: 0.1, rz: 0.12, color: '#8f6246' },
    { geo: forearmSleeve, x: -0.24, y: 1.25, z: 0.03, rx: -0.2, rz: 0.06, color: '#8f6246' },
    { geo: hand, x: -0.24, y: 1.25, z: 0.03, rx: -0.2, rz: 0.06, color: '#e2b896' },
    { geo: upperArm, x: 0.21, y: 1.56, z: 0, rx: -0.1, rz: -0.12, color: '#8f6246' },
    { geo: forearmSleeve, x: 0.24, y: 1.25, z: -0.03, rx: -0.12, rz: -0.06, color: '#8f6246' },
    { geo: hand, x: 0.24, y: 1.25, z: -0.03, rx: -0.12, rz: -0.06, color: '#e2b896' },
    { geo: head, x: 0, y: 1.61, z: 0.01, color: '#e8c4a4' },
    { geo: hairCrop, x: 0, y: 1.61, z: 0.01, color: '#4e3830' },
  ]);

  const crowdTrim = mergeLoftParts([
    { geo: highCollar, x: 0, y: 1.59, z: 0, color: '#ffffff' },
  ]);

  cachedCharGeos = {
    head,
    speciesHeads,
    speciesHeadOutlines,
    speciesParts,
    torso,
    pelvis,
    coatSkirt,
    thigh,
    shinBoot,
    shinTrouser,
    boot,
    upperArm,
    forearmHand,
    forearmSleeve,
    hand,
    fist,
    hood,
    hairCrop,
    hairPonytail,
    hairPonytailCap,
    hairPonytailBraid,
    hairSpikes,
    hairBob,
    hairLong,
    hairMohawk,
    hairDreads,
    trenchSkirt,
    kiltSkirt,
    cargoThigh,
    cargoShin,
    hightopBoot,
    highCollar,
    shoulderMantle,
    capeSeg,
    capeSegTop,
    capeSegMid,
    capeSegBot,
    crowdWalker,
    crowdTrim,
    outlines: {
      head: speciesHeadOutlines.human,
      torso: buildSmoothNormalOutlineGeo(torso),
      upperArm: buildSmoothNormalOutlineGeo(upperArm),
      forearmSleeve: buildSmoothNormalOutlineGeo(forearmSleeve),
      thigh: buildSmoothNormalOutlineGeo(thigh),
      shinTrouser: buildSmoothNormalOutlineGeo(shinTrouser),
      boot: buildSmoothNormalOutlineGeo(boot),
    },
  };
  return cachedCharGeos;
}
