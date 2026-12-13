import * as THREE from 'three';

export interface LoftRing {
  y: number;
  rx: number;
  rz: number;
  ox?: number;
  oz?: number;
  sculpt?: (phi: number, cosP: number, sinP: number) => { dx?: number; dy?: number; dz?: number };
}

/**
 * Builds an authentic non-indexed faceted PS1 BufferGeometry from anatomical cross-section rings,
 * with cylindrical UVs centered at +Z (u = 0.5) so painted 32x32 / 64x64 PS1 face & tunic textures align cleanly.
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

export interface Ps1CharGeos {
  head: THREE.BufferGeometry;
  torso: THREE.BufferGeometry;
  pelvis: THREE.BufferGeometry;
  coatSkirt: THREE.BufferGeometry;
  thigh: THREE.BufferGeometry;
  shinBoot: THREE.BufferGeometry;
  upperArm: THREE.BufferGeometry;
  forearmHand: THREE.BufferGeometry;
  hood: THREE.BufferGeometry;
  hairSpikes: THREE.BufferGeometry;
  highCollar: THREE.BufferGeometry;
  shoulderMantle: THREE.BufferGeometry;
  capeSeg: THREE.BufferGeometry;
  crowdWalker: THREE.BufferGeometry;
  crowdTrim: THREE.BufferGeometry;
}

let cachedCharGeos: Ps1CharGeos | null = null;

/** Singleton sculpted 1998 PS1 character meshes (MGS/Vagrant Story/FF8 silhouettes — zero Roblox boxes). */
export function getPs1CharGeos(): Ps1CharGeos {
  if (cachedCharGeos) return cachedCharGeos;

  // 1. Sculpted anatomical PS1 head (slim neck -> chiseled chin -> brow ridge -> cranium)
  const head = buildLoftGeo([
    { y: 0.00, rx: 0.056, rz: 0.058, oz: -0.01 },
    { y: 0.075, rx: 0.068, rz: 0.072, oz: 0.005, sculpt: (_, c) => ({ dz: c > 0.6 ? 0.036 : 0 }) },
    { y: 0.145, rx: 0.094, rz: 0.098, oz: 0.01, sculpt: (_, c) => ({ dz: c > 0.72 ? 0.024 : 0 }) },
    { y: 0.215, rx: 0.104, rz: 0.108, oz: 0.006, sculpt: (_, c) => ({ dz: c > 0.65 ? 0.022 : 0 }) },
    { y: 0.285, rx: 0.098, rz: 0.105, oz: -0.008 },
    { y: 0.345, rx: 0.058, rz: 0.065, oz: -0.014 },
  ], 8);

  // 2. Sculpted V-tapered PS1 chest & shoulders (pinched waist -> angled pectoral ridge -> traps)
  const torso = buildLoftGeo([
    { y: 0.00, rx: 0.142, rz: 0.096 },
    { y: 0.18, rx: 0.186, rz: 0.122, sculpt: (_, c) => ({ dz: c > 0.55 ? 0.018 : -c * 0.006 }) },
    { y: 0.37, rx: 0.236, rz: 0.142, sculpt: (_, c) => ({ dz: c > 0.5 ? 0.026 : 0 }) },
    { y: 0.50, rx: 0.228, rz: 0.118 },
    { y: 0.58, rx: 0.092, rz: 0.078 },
  ], 8);

  // 3. Tapered pelvis / belt core
  const pelvis = buildLoftGeo([
    { y: -0.09, rx: 0.148, rz: 0.102 },
    { y: 0.00, rx: 0.168, rz: 0.116 },
    { y: 0.08, rx: 0.152, rz: 0.104 },
  ], 8);

  // 4. Flared open-hem PS1 tunic / coat skirt (replaces flat drum cylinder kilt)
  const coatSkirt = buildLoftGeo([
    { y: 0.07, rx: 0.162, rz: 0.112 },
    { y: -0.06, rx: 0.205, rz: 0.142 },
    { y: -0.22, rx: 0.245, rz: 0.175, sculpt: (_, c) => ({ dz: c < -0.2 ? -0.025 : 0 }) },
    { y: -0.34, rx: 0.268, rz: 0.192, sculpt: (_, c) => ({ dy: c > 0.65 ? 0.045 : 0, dz: c < -0.2 ? -0.032 : 0 }) },
  ], 8, false, false);

  // 5. Anatomical tapered thigh (downward from hip pivot 0 -> knee -0.44)
  const thigh = buildLoftGeo([
    { y: 0.02, rx: 0.096, rz: 0.102 },
    { y: -0.15, rx: 0.086, rz: 0.090 },
    { y: -0.34, rx: 0.072, rz: 0.074 },
    { y: -0.44, rx: 0.064, rz: 0.066 },
  ], 6);

  // 6. Sculpted PS1 calf + cuffed boot + angular forward boot toe (from knee pivot 0 -> sole -0.44)
  const shinBoot = buildLoftGeo([
    { y: 0.02, rx: 0.066, rz: 0.068 },
    { y: -0.13, rx: 0.068, rz: 0.076, oz: -0.016 },
    { y: -0.27, rx: 0.052, rz: 0.056, oz: -0.006 },
    { y: -0.31, rx: 0.068, rz: 0.074, oz: 0.004 },
    { y: -0.41, rx: 0.066, rz: 0.088, oz: 0.028, sculpt: (_, c) => ({ dz: c > 0.45 ? 0.045 : 0 }) },
    { y: -0.44, rx: 0.062, rz: 0.084, oz: 0.032, sculpt: (_, c) => ({ dz: c > 0.45 ? 0.042 : 0 }) },
  ], 6);

  // 7. Tapered deltoid-to-elbow upper arm (from shoulder pivot 0 -> elbow -0.34)
  const upperArm = buildLoftGeo([
    { y: 0.04, rx: 0.082, rz: 0.084 },
    { y: -0.10, rx: 0.074, rz: 0.076 },
    { y: -0.24, rx: 0.062, rz: 0.064 },
    { y: -0.34, rx: 0.054, rz: 0.056 },
  ], 6);

  // 8. Sculpted forearm + bracer gauntlet + PS1 mitre fist (from elbow pivot 0 -> fist -0.37)
  const forearmHand = buildLoftGeo([
    { y: 0.02, rx: 0.056, rz: 0.058 },
    { y: -0.11, rx: 0.066, rz: 0.068 },
    { y: -0.24, rx: 0.048, rz: 0.050 },
    { y: -0.27, rx: 0.058, rz: 0.044, oz: 0.008 },
    { y: -0.36, rx: 0.044, rz: 0.034, oz: 0.012 },
  ], 6);

  // 9. Scratch-Kin draped pointed PS1 cloth hood (covers back & crown while opening forward around face)
  const hood = buildLoftGeo([
    { y: 0.01, rx: 0.125, rz: 0.135, oz: -0.02 },
    { y: 0.14, rx: 0.132, rz: 0.142, oz: -0.024, sculpt: (_, c) => ({ dz: c > 0.6 ? -0.048 : 0 }) },
    { y: 0.27, rx: 0.126, rz: 0.148, oz: -0.032, sculpt: (_, c) => ({ dz: c < -0.45 ? -0.055 : c > 0.65 ? -0.035 : 0 }) },
    { y: 0.36, rx: 0.082, rz: 0.112, oz: -0.055 },
  ], 8, true, false);

  // 10. Media-Born FF7/8-style angular swept-back PS1 hair spikes (single crisp merged geometry)
  const coneBack = new THREE.ConeGeometry(0.065, 0.24, 4);
  const coneSide = new THREE.ConeGeometry(0.052, 0.20, 4);
  const crownCap = new THREE.CylinderGeometry(0.095, 0.108, 0.10, 7);
  const hairSpikes = mergeLoftParts([
    { geo: crownCap, y: 0.28, z: -0.015 },
    { geo: coneBack, y: 0.34, z: -0.09, rx: -0.95 },
    { geo: coneSide, x: 0.07, y: 0.31, z: -0.07, rx: -0.82, rz: -0.55 },
    { geo: coneSide, x: -0.07, y: 0.31, z: -0.07, rx: -0.82, rz: 0.55 },
    { geo: coneSide, x: 0.0, y: 0.37, z: -0.03, rx: -0.62 },
  ]);
  coneBack.dispose();
  coneSide.dispose();
  crownCap.dispose();

  // 11. Archive Vault-Baron upturned aristocratic collar
  const highCollar = buildLoftGeo([
    { y: 0.00, rx: 0.11, rz: 0.098, oz: -0.01 },
    { y: 0.09, rx: 0.138, rz: 0.118, oz: -0.025, sculpt: (_, c) => ({ dz: c > 0.55 ? -0.04 : 0 }) },
    { y: 0.17, rx: 0.156, rz: 0.128, oz: -0.038, sculpt: (_, c) => ({ dy: c < -0.3 ? 0.03 : 0, dz: c > 0.55 ? -0.05 : 0 }) },
  ], 7, false, false);

  // 12. Executable Legionnaire rugged shoulder mantle / scarf wrap
  const shoulderMantle = buildLoftGeo([
    { y: 0.42, rx: 0.262, rz: 0.168 },
    { y: 0.52, rx: 0.248, rz: 0.148 },
    { y: 0.60, rx: 0.148, rz: 0.112 },
  ], 8, false, false);

  // 13. Tapered trapezoidal PS1 cloth cape panel (origin at top edge, hangs down -Y 0.38m)
  const capeSeg = new THREE.BufferGeometry();
  const cVerts = new Float32Array([
    -0.19, 0, 0,   0.19, 0, 0,   0.26, -0.38, -0.03,
    -0.19, 0, 0,   0.26, -0.38, -0.03,  -0.26, -0.38, -0.03,
  ]);
  const cUvs = new Float32Array([0, 1, 1, 1, 1, 0, 0, 1, 1, 0, 0, 0]);
  capeSeg.setAttribute('position', new THREE.BufferAttribute(cVerts, 3));
  capeSeg.setAttribute('uv', new THREE.BufferAttribute(cUvs, 2));
  capeSeg.computeVertexNormals();

  // 14. Ambient Crowd Walker: complete PS1 low-poly hooded trenchcoat silhouette (ZERO boxes / zero floating gems)
  const crowdWalker = mergeLoftParts([
    { geo: thigh, x: -0.10, y: 0.88, z: 0.02, rx: -0.12, color: '#ffffff' },
    { geo: shinBoot, x: -0.10, y: 0.45, z: 0.07, rx: 0.16, color: '#d8e0ff' },
    { geo: thigh, x: 0.10, y: 0.88, z: -0.02, rx: 0.12, color: '#ffffff' },
    { geo: shinBoot, x: 0.10, y: 0.45, z: -0.07, rx: -0.08, color: '#d8e0ff' },
    { geo: coatSkirt, x: 0, y: 0.90, z: 0, color: '#ffffff' },
    { geo: torso, x: 0, y: 0.92, z: 0, color: '#ffffff' },
    { geo: upperArm, x: -0.22, y: 1.44, z: 0, rx: 0.12, rz: 0.14, color: '#ffffff' },
    { geo: forearmHand, x: -0.26, y: 1.12, z: 0.04, rx: -0.22, rz: 0.06, color: '#d8e0ff' },
    { geo: upperArm, x: 0.22, y: 1.44, z: 0, rx: -0.12, rz: -0.14, color: '#ffffff' },
    { geo: forearmHand, x: 0.26, y: 1.12, z: -0.04, rx: -0.14, rz: -0.06, color: '#d8e0ff' },
    { geo: head, x: 0, y: 1.50, z: 0.01, color: '#e6eeff' },
  ]);

  const crowdTrim = mergeLoftParts([
    { geo: shoulderMantle, x: 0, y: 0.93, z: 0, color: '#ffffff' },
    { geo: highCollar, x: 0, y: 1.48, z: 0, color: '#ffffff' },
  ]);

  cachedCharGeos = {
    head,
    torso,
    pelvis,
    coatSkirt,
    thigh,
    shinBoot,
    upperArm,
    forearmHand,
    hood,
    hairSpikes,
    highCollar,
    shoulderMantle,
    capeSeg,
    crowdWalker,
    crowdTrim,
  };
  return cachedCharGeos;
}
