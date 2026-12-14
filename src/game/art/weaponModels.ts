import * as THREE from 'three';
import { WEAPONS, type OffhandVisual, type WeaponFamily } from '../rpg/items';
import type { MatcapKind } from './relicMaterials';
import { buildSmoothNormalOutlineGeo } from './relicMaterials';
import type { Ps1TexKind } from './ps1Textures';

export interface WeaponTheme {
  matcap: MatcapKind;
  bladeTex: Ps1TexKind;
  bladeTint: string;
  coreTint: string;
  guardTint: string;
  guardMatcap: MatcapKind;
  energyTint: string;
  wireframeCore?: boolean;
}

export interface WeaponModelBundle {
  id: string;
  family: WeaponFamily;
  massClass: 'light' | 'medium' | 'heavy';
  bladeGeo: THREE.BufferGeometry;
  guardGeo: THREE.BufferGeometry;
  gripGeo: THREE.BufferGeometry;
  energyGeo: THREE.BufferGeometry | null;
  outlineGeo: THREE.BufferGeometry;
  coreAnchor: [number, number, number];
  tipY: number;
  pennantAnchor?: [number, number, number];
  arcProngs?: [[number, number, number], [number, number, number]];
  theme: WeaponTheme;
}

export interface OffhandModelBundle {
  id: string;
  visual: OffhandVisual;
  bodyGeo: THREE.BufferGeometry;
  trimGeo: THREE.BufferGeometry;
  outlineGeo: THREE.BufferGeometry;
  matcap: MatcapKind;
  bodyColor: string;
  trimColor: string;
}

interface PartSpec {
  geo: THREE.BufferGeometry;
  x?: number;
  y?: number;
  z?: number;
  rx?: number;
  ry?: number;
  rz?: number;
  sx?: number;
  sy?: number;
  sz?: number;
  color?: string;
  topColor?: string;
  botColor?: string;
}

function mergeColoredParts(parts: PartSpec[]): THREE.BufferGeometry {
  const mat = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const euler = new THREE.Euler();
  const scale = new THREE.Vector3();
  const pVec = new THREE.Vector3();
  const cBase = new THREE.Color();
  const cTop = new THREE.Color();
  const cBot = new THREE.Color();
  const cMix = new THREE.Color();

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
    const existingCol = g.getAttribute('color') as THREE.BufferAttribute | undefined;

    let minY = Infinity;
    let maxY = -Infinity;
    for (let i = 0; i < pAttr.count; i++) {
      const py = pAttr.getY(i);
      if (py < minY) minY = py;
      if (py > maxY) maxY = py;
    }
    const spanY = maxY - minY || 1;
    cBase.set(part.color ?? '#ffffff');
    cTop.set(part.topColor ?? part.color ?? '#ffffff');
    cBot.set(part.botColor ?? part.color ?? '#b8bfd6');

    for (let i = 0; i < pAttr.count; i++) {
      outPos.push(pAttr.getX(i), pAttr.getY(i), pAttr.getZ(i));
      outNorm.push(nAttr.getX(i), nAttr.getY(i), nAttr.getZ(i));
      outUv.push(uAttr ? uAttr.getX(i) : 0.5, uAttr ? uAttr.getY(i) : 0.5);

      if (existingCol) {
        cMix.setRGB(existingCol.getX(i), existingCol.getY(i), existingCol.getZ(i));
        cMix.multiply(cBase);
      } else if (part.topColor || part.botColor) {
        const ty = THREE.MathUtils.clamp((pAttr.getY(i) - minY) / spanY, 0, 1);
        cMix.copy(cBot).lerp(cTop, ty);
      } else {
        cMix.copy(cBase);
      }
      outCol.push(cMix.r, cMix.g, cMix.b);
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

interface BladeSlice {
  y: number;
  width: number;
  thick: number;
  fullerRatio?: number;
  offsetX?: number;
  edgeBright?: string;
  coreDark?: string;
}

/**
 * Builds an 8-point chamfered stepped diamond/fuller blade descending from yTop to yTip,
 * baking dark fuller shadows and razor-bright beveled cutting edges directly into vertex colors.
 */
function buildSteppedBladeGeo(slices: BladeSlice[], tipPointY?: number): THREE.BufferGeometry {
  type Pt = { x: number; y: number; z: number; u: number; v: number; c: THREE.Color };
  const rings: Pt[][] = [];
  const y0 = slices[0].y;
  const yEnd = tipPointY ?? slices[slices.length - 1].y;
  const span = Math.abs(y0 - yEnd) || 1;

  for (const s of slices) {
    const hw = s.width * 0.5;
    const ht = s.thick * 0.5;
    const f = s.fullerRatio ?? 0.58;
    const ox = s.offsetX ?? 0;
    const v = 1 - THREE.MathUtils.clamp(Math.abs(y0 - s.y) / span, 0, 1);
    const cEdge = new THREE.Color(s.edgeBright ?? '#ffffff');
    const cCore = new THREE.Color(s.coreDark ?? '#5e6688');
    const cShoulder = new THREE.Color(s.edgeBright ?? '#ffffff').lerp(cCore, 0.25);

    // 8-point stepped hexagonal-fuller cross section ordered CCW from +Y:
    // +Z center spine -> +X fuller -> +X shoulder -> +X sharp edge -> -X/+Z...
    const ring: Pt[] = [
      { x: ox, y: s.y, z: ht, u: 0.5, v, c: cCore },
      { x: ox + hw * 0.34, y: s.y, z: ht * f, u: 0.68, v, c: cCore },
      { x: ox + hw * 0.68, y: s.y, z: ht * 0.78, u: 0.84, v, c: cShoulder },
      { x: ox + hw, y: s.y, z: 0, u: 1.0, v, c: cEdge },
      { x: ox + hw * 0.68, y: s.y, z: -ht * 0.78, u: 0.84, v, c: cShoulder },
      { x: ox + hw * 0.34, y: s.y, z: -ht * f, u: 0.68, v, c: cCore },
      { x: ox, y: s.y, z: -ht, u: 0.5, v, c: cCore },
      { x: ox - hw * 0.34, y: s.y, z: -ht * f, u: 0.32, v, c: cCore },
      { x: ox - hw * 0.68, y: s.y, z: -ht * 0.78, u: 0.16, v, c: cShoulder },
      { x: ox - hw, y: s.y, z: 0, u: 0.0, v, c: cEdge },
      { x: ox - hw * 0.68, y: s.y, z: ht * 0.78, u: 0.16, v, c: cShoulder },
      { x: ox - hw * 0.34, y: s.y, z: ht * f, u: 0.32, v, c: cCore },
    ];
    rings.push(ring);
  }

  const pos: number[] = [];
  const uv: number[] = [];
  const col: number[] = [];
  const pushTri = (a: Pt, b: Pt, c: Pt) => {
    pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    uv.push(a.u, a.v, b.u, b.v, c.u, c.v);
    col.push(a.c.r, a.c.g, a.c.b, b.c.r, b.c.g, b.c.b, c.c.r, c.c.g, c.c.b);
  };

  const N = rings[0].length;
  for (let ri = 0; ri < rings.length - 1; ri++) {
    const r0 = rings[ri];
    const r1 = rings[ri + 1];
    for (let i = 0; i < N; i++) {
      const n = (i + 1) % N;
      pushTri(r0[i], r1[i], r1[n]);
      pushTri(r0[i], r1[n], r0[n]);
    }
  }

  // Top flat shoulder cap
  const topR = rings[0];
  const topC: Pt = {
    x: slices[0].offsetX ?? 0, y: slices[0].y, z: 0, u: 0.5, v: 1,
    c: new THREE.Color(slices[0].coreDark ?? '#5e6688'),
  };
  for (let i = 0; i < N; i++) {
    const n = (i + 1) % N;
    pushTri(topR[i], topR[n], topC);
  }

  // Bottom tip convergence or cap
  const botR = rings[rings.length - 1];
  const botSlice = slices[slices.length - 1];
  const tipY = tipPointY ?? botSlice.y;
  const botC: Pt = {
    x: botSlice.offsetX ?? 0, y: tipY, z: 0, u: 0.5, v: 0,
    c: new THREE.Color(botSlice.edgeBright ?? '#ffffff'),
  };
  for (let i = 0; i < N; i++) {
    const n = (i + 1) % N;
    pushTri(botR[i], botC, botR[n]);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a sweeping curved Thracian sica / scimitar crescent blade along -Y curving forward (+Z),
 * with a thick dark spine on -Z and razor-bright curved inner/outer cutting edge on +Z.
 */
function buildCurvedSicaGeo(opts: {
  length: number;
  width: number;
  thick: number;
  curveZ: number;
  serrated?: boolean;
  coreDark: string;
  edgeBright: string;
}): THREE.BufferGeometry {
  const segs = 7;
  const slices: { y: number; cz: number; w: number; t: number; spineBump: number }[] = [];
  for (let i = 0; i <= segs; i++) {
    const k = i / segs;
    const y = -0.10 - k * opts.length;
    const cz = Math.pow(k, 1.55) * opts.curveZ;
    const taper = k < 0.7 ? 0.92 + Math.sin(k * Math.PI * 0.8) * 0.25 : Math.max(0.18, (1 - k) / 0.3 * 1.1);
    const spineBump = opts.serrated && i % 2 === 1 && k > 0.2 && k < 0.85 ? 0.036 : 0;
    slices.push({ y, cz, w: opts.width * taper, t: opts.thick * (1 - k * 0.45), spineBump });
  }

  type Pt = { x: number; y: number; z: number; u: number; v: number; c: THREE.Color };
  const cCore = new THREE.Color(opts.coreDark);
  const cEdge = new THREE.Color(opts.edgeBright);
  const cMid = cCore.clone().lerp(cEdge, 0.55);

  const rings: Pt[][] = slices.map((s, idx) => {
    const v = 1 - idx / segs;
    const ht = s.t * 0.5;
    const hw = s.w * 0.5;
    // 6-point asymmetric single-edged crescent section (CCW from +Y):
    // +Z razor edge -> +X bevel -> -Z thick spine (right) -> -Z spine back -> -Z spine (left) -> -X bevel
    return [
      { x: 0, y: s.y, z: s.cz + hw, u: 1.0, v, c: cEdge },
      { x: ht, y: s.y, z: s.cz + hw * 0.15, u: 0.65, v, c: cMid },
      { x: ht * 0.85, y: s.y, z: s.cz - hw * 0.72 - s.spineBump, u: 0.2, v, c: cCore },
      { x: 0, y: s.y, z: s.cz - hw * 0.85 - s.spineBump * 1.2, u: 0.0, v, c: cCore },
      { x: -ht * 0.85, y: s.y, z: s.cz - hw * 0.72 - s.spineBump, u: 0.2, v, c: cCore },
      { x: -ht, y: s.y, z: s.cz + hw * 0.15, u: 0.65, v, c: cMid },
    ];
  });

  const pos: number[] = [];
  const uv: number[] = [];
  const col: number[] = [];
  const pushTri = (a: Pt, b: Pt, c: Pt) => {
    pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    uv.push(a.u, a.v, b.u, b.v, c.u, c.v);
    col.push(a.c.r, a.c.g, a.c.b, b.c.r, b.c.g, b.c.b, c.c.r, c.c.g, c.c.b);
  };

  const N = 6;
  for (let ri = 0; ri < rings.length - 1; ri++) {
    const r0 = rings[ri];
    const r1 = rings[ri + 1];
    for (let i = 0; i < N; i++) {
      const n = (i + 1) % N;
      pushTri(r0[i], r1[i], r1[n]);
      pushTri(r0[i], r1[n], r0[n]);
    }
  }
  const tipSlice = slices[slices.length - 1];
  const tipPt: Pt = { x: 0, y: tipSlice.y - 0.13, z: tipSlice.cz + 0.09, u: 1, v: 0, c: cEdge };
  const botR = rings[rings.length - 1];
  for (let i = 0; i < N; i++) {
    const n = (i + 1) % N;
    pushTri(botR[i], tipPt, botR[n]);
  }
  const topC: Pt = { x: 0, y: slices[0].y, z: slices[0].cz, u: 0.5, v: 1, c: cCore };
  for (let i = 0; i < N; i++) {
    const n = (i + 1) % N;
    pushTri(rings[0][i], rings[0][n], topC);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.computeVertexNormals();
  return geo;
}

/** Builds a curved Roman arched Scutum panel along +X face with raised bevel depth. */
function buildCurvedScutumGeo(wZ: number, hY: number, thick: number, archDepth: number): THREE.BufferGeometry {
  const segsZ = 5;
  const pos: number[] = [];
  const uv: number[] = [];
  const col: number[] = [];
  const halfT = thick * 0.5;
  const cHi = new THREE.Color('#eef4ff');
  const cLo = new THREE.Color('#707c9e');

  const pt = (iz: number, iy: number, side: number) => {
    const kz = iz / segsZ; // 0..1
    const z = (kz - 0.5) * wZ;
    const arch = (1 - Math.pow((kz - 0.5) * 2, 2)) * archDepth;
    const x = arch + side * halfT;
    const y = (iy - 0.5) * hY;
    const c = iy === 1 ? cHi : cLo;
    return { x, y, z, u: kz, v: iy, c };
  };

  type P = ReturnType<typeof pt>;
  const pushQuad = (a: P, b: P, c: P, d: P) => {
    pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    pos.push(a.x, a.y, a.z, c.x, c.y, c.z, d.x, d.y, d.z);
    uv.push(a.u, a.v, b.u, b.v, c.u, c.v, a.u, a.v, c.u, c.v, d.u, d.v);
    col.push(
      a.c.r, a.c.g, a.c.b, b.c.r, b.c.g, b.c.b, c.c.r, c.c.g, c.c.b,
      a.c.r, a.c.g, a.c.b, c.c.r, c.c.g, c.c.b, d.c.r, d.c.g, d.c.b,
    );
  };

  for (let i = 0; i < segsZ; i++) {
    // Outer +X face (outward normal +X)
    pushQuad(pt(i, 0, 1), pt(i + 1, 0, 1), pt(i + 1, 1, 1), pt(i, 1, 1));
    // Inner -X face (outward normal -X)
    pushQuad(pt(i + 1, 0, -1), pt(i, 0, -1), pt(i, 1, -1), pt(i + 1, 1, -1));
    // Top +Y edge
    pushQuad(pt(i, 1, 1), pt(i + 1, 1, 1), pt(i + 1, 1, -1), pt(i, 1, -1));
    // Bottom -Y edge
    pushQuad(pt(i + 1, 0, 1), pt(i, 0, 1), pt(i, 0, -1), pt(i + 1, 0, -1));
  }
  // Left & Right vertical rims
  pushQuad(pt(0, 0, -1), pt(0, 0, 1), pt(0, 1, 1), pt(0, 1, -1));
  pushQuad(pt(segsZ, 0, 1), pt(segsZ, 0, -1), pt(segsZ, 1, -1), pt(segsZ, 1, 1));

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.computeVertexNormals();
  return geo;
}

function makeStandardGrip(opts: {
  gripTop?: number;
  gripBot?: number;
  pommelY?: number;
  pommelStyle: 'oct' | 'orb' | 'spike' | 'cube' | 'ring';
  guardParts: PartSpec[];
  shaftLength?: number;
  shaftRadius?: number;
  buttSpike?: boolean;
}): { guardGeo: THREE.BufferGeometry; gripGeo: THREE.BufferGeometry } {
  const gt = opts.gripTop ?? 0.08;
  const gb = opts.gripBot ?? -0.08;
  const gripParts: PartSpec[] = [];
  const guardParts: PartSpec[] = [...opts.guardParts];

  if (opts.shaftLength) {
    const r = opts.shaftRadius ?? 0.036;
    const pole = new THREE.CylinderGeometry(r, r * 0.92, opts.shaftLength, 6);
    gripParts.push({
      geo: pole,
      y: 0.34 - opts.shaftLength * 0.5,
      topColor: '#b9a8d8',
      botColor: '#766494',
    });
    pole.dispose();
    // Wrapped leather hand-grip sleeve centered around y = 0
    const wrap = new THREE.CylinderGeometry(r * 1.32, r * 1.32, 0.22, 6);
    gripParts.push({ geo: wrap, y: 0, color: '#bfa08a' });
    wrap.dispose();
    // Chunky brass grip collars + shaft reinforcement ring
    const colGeo = new THREE.CylinderGeometry(r * 1.48, r * 1.48, 0.048, 6);
    guardParts.push({ geo: colGeo, y: 0.13, topColor: '#fff0b8', botColor: '#9c6e24' });
    guardParts.push({ geo: colGeo, y: -0.13, topColor: '#fff0b8', botColor: '#9c6e24' });
    guardParts.push({ geo: colGeo, y: -0.62, topColor: '#fff0b8', botColor: '#9c6e24' });
    if (opts.buttSpike) {
      const cap = new THREE.ConeGeometry(r * 1.65, 0.20, 6);
      guardParts.push({ geo: cap, y: 0.44, topColor: '#fff0b8', botColor: '#8b5e1d' });
      cap.dispose();
    }
    colGeo.dispose();
  } else {
    const handle = new THREE.CylinderGeometry(0.034, 0.038, gt - gb, 6);
    gripParts.push({ geo: handle, y: (gt + gb) * 0.5, topColor: '#a67f66', botColor: '#5c4234' });
    handle.dispose();
    const py = opts.pommelY ?? (gt + 0.045);
    if (opts.pommelStyle === 'orb') {
      const orb = new THREE.OctahedronGeometry(0.068, 1);
      guardParts.push({ geo: orb, y: py, topColor: '#fff4c4', botColor: '#9c6a1c' });
      orb.dispose();
    } else if (opts.pommelStyle === 'spike') {
      const base = new THREE.CylinderGeometry(0.056, 0.044, 0.055, 6);
      const spk = new THREE.ConeGeometry(0.042, 0.095, 4);
      guardParts.push({ geo: base, y: py - 0.01, topColor: '#ffe9a8', botColor: '#7a5218' });
      guardParts.push({ geo: spk, y: py + 0.055, color: '#ffe5a3' });
      base.dispose();
      spk.dispose();
    } else if (opts.pommelStyle === 'cube') {
      const cb = new THREE.BoxGeometry(0.088, 0.088, 0.088);
      guardParts.push({ geo: cb, y: py + 0.01, ry: Math.PI / 4, topColor: '#b4ffdc', botColor: '#2d7a58' });
      cb.dispose();
    } else if (opts.pommelStyle === 'ring') {
      const ring = new THREE.TorusGeometry(0.055, 0.02, 5, 8);
      guardParts.push({ geo: ring, y: py + 0.02, topColor: '#ffe8a4', botColor: '#8f5e16' });
      ring.dispose();
    } else {
      const oct = new THREE.CylinderGeometry(0.064, 0.052, 0.075, 8);
      guardParts.push({ geo: oct, y: py, topColor: '#fff0b8', botColor: '#8d5d1a' });
      oct.dispose();
    }
  }

  return {
    guardGeo: mergeColoredParts(guardParts),
    gripGeo: mergeColoredParts(gripParts),
  };
}

function finalizeBundle(
  id: string,
  family: WeaponFamily,
  massClass: 'light' | 'medium' | 'heavy',
  bladeParts: PartSpec[],
  guardGeo: THREE.BufferGeometry,
  gripGeo: THREE.BufferGeometry,
  energyParts: PartSpec[] | null,
  coreAnchor: [number, number, number],
  tipY: number,
  theme: WeaponTheme,
  extra?: { pennantAnchor?: [number, number, number]; arcProngs?: [[number, number, number], [number, number, number]] },
): WeaponModelBundle {
  const bladeGeo = mergeColoredParts(bladeParts);
  const energyGeo = energyParts && energyParts.length > 0 ? mergeColoredParts(energyParts) : null;
  const outlineParts: PartSpec[] = [{ geo: bladeGeo }, { geo: guardGeo }];
  if (massClass !== 'light') outlineParts.push({ geo: gripGeo });
  const combined = mergeColoredParts(outlineParts);
  const outlineGeo = buildSmoothNormalOutlineGeo(combined);
  combined.dispose();

  return {
    id,
    family,
    massClass,
    bladeGeo,
    guardGeo,
    gripGeo,
    energyGeo,
    outlineGeo,
    coreAnchor,
    tipY,
    pennantAnchor: extra?.pennantAnchor,
    arcProngs: extra?.arcProngs,
    theme,
  };
}

function buildWeaponBundle(id: string): WeaponModelBundle {
  const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
  const cyl = (rt: number, rb: number, h: number, s = 6) => new THREE.CylinderGeometry(rt, rb, h, s);
  const cone = (r: number, h: number, s = 4) => new THREE.ConeGeometry(r, h, s);

  switch (id) {
    // 1. PULSE GLADIUS — Chunky stepped Roman diamond blade, blocky brass guard, octagonal pommel
    case 'iron_gladius': {
      const blade = buildSteppedBladeGeo([
        { y: -0.11, width: 0.145, thick: 0.056, fullerRatio: 0.48, edgeBright: '#f4fbff', coreDark: '#5b668c' },
        { y: -0.48, width: 0.132, thick: 0.050, fullerRatio: 0.50, edgeBright: '#ffffff', coreDark: '#64729e' },
        { y: -0.78, width: 0.142, thick: 0.044, fullerRatio: 0.58, edgeBright: '#ffffff', coreDark: '#7484b4' },
      ], -0.99);
      const gMain = box(0.27, 0.068, 0.105);
      const gStep = box(0.19, 0.036, 0.125);
      const { guardGeo, gripGeo } = makeStandardGrip({
        pommelStyle: 'oct',
        guardParts: [
          { geo: gMain, y: -0.095, topColor: '#ffe79e', botColor: '#91601b' },
          { geo: gStep, y: -0.125, topColor: '#fff0be', botColor: '#a87222' },
        ],
      });
      gMain.dispose(); gStep.dispose();
      const coreNode = new THREE.OctahedronGeometry(0.045, 0);
      const res = finalizeBundle(id, 'gladius', 'medium', [{ geo: blade }], guardGeo, gripGeo,
        [{ geo: coreNode, y: -0.10, z: 0.064, color: '#ffffff' }],
        [0, -0.10, 0.064], -0.99,
        { matcap: 'steel', bladeTex: 'weapon_steel', bladeTint: '#e6f4ff', coreTint: '#5d6b94', guardTint: '#ffc95c', guardMatcap: 'gold', energyTint: '#3ff0ff' });
      blade.dispose(); coreNode.dispose();
      return res;
    }

    // 2. CIRCUIT GLADIUS — Winged forward bus-gold guard, twin fuller vents, notched spine edge
    case 'steel_gladius': {
      const blade = buildSteppedBladeGeo([
        { y: -0.11, width: 0.165, thick: 0.062, fullerRatio: 0.42, edgeBright: '#e8fcff', coreDark: '#3c4b75' },
        { y: -0.26, width: 0.145, thick: 0.058, fullerRatio: 0.44, edgeBright: '#ffffff', coreDark: '#445787' },
        { y: -0.58, width: 0.158, thick: 0.052, fullerRatio: 0.48, edgeBright: '#ffffff', coreDark: '#51679e' },
        { y: -0.84, width: 0.168, thick: 0.044, fullerRatio: 0.56, edgeBright: '#ffffff', coreDark: '#6983bf' },
      ], -1.08);
      const gMain = box(0.31, 0.064, 0.115);
      const wing = box(0.11, 0.12, 0.085);
      const { guardGeo, gripGeo } = makeStandardGrip({
        pommelStyle: 'spike',
        guardParts: [
          { geo: gMain, y: -0.095, topColor: '#fff2ba', botColor: '#9c681c' },
          { geo: wing, x: 0.15, y: -0.13, rz: 0.36, topColor: '#fff2ba', botColor: '#8d5b16' },
          { geo: wing, x: -0.15, y: -0.13, rz: -0.36, topColor: '#fff2ba', botColor: '#8d5b16' },
        ],
      });
      gMain.dispose(); wing.dispose();
      const rail = box(0.026, 0.62, 0.068);
      const res = finalizeBundle(id, 'gladius', 'medium', [{ geo: blade }], guardGeo, gripGeo,
        [{ geo: rail, y: -0.48, color: '#a8f9ff' }],
        [0, -0.11, 0.066], -1.08,
        { matcap: 'steel', bladeTex: 'weapon_circuit', bladeTint: '#d8f8ff', coreTint: '#3e4c78', guardTint: '#ffd36b', guardMatcap: 'gold', energyTint: '#3ff0ff' });
      blade.dispose(); rail.dispose();
      return res;
    }

    // 3. ROOT GLADIUS — Broad leaf-flared sovereign spatha, royal eagle-wing crossguard, golden orb pommel
    case 'gilded_gladius': {
      const blade = buildSteppedBladeGeo([
        { y: -0.12, width: 0.175, thick: 0.066, fullerRatio: 0.45, edgeBright: '#fff6d8', coreDark: '#7a521b' },
        { y: -0.45, width: 0.148, thick: 0.058, fullerRatio: 0.46, edgeBright: '#fffbe6', coreDark: '#8c5e20' },
        { y: -0.82, width: 0.205, thick: 0.054, fullerRatio: 0.52, edgeBright: '#ffffff', coreDark: '#a8742a' },
      ], -1.16);
      const gCore = box(0.36, 0.072, 0.125);
      const gWing = cone(0.068, 0.19, 4);
      const collar = cyl(0.07, 0.09, 0.07, 6);
      const { guardGeo, gripGeo } = makeStandardGrip({
        pommelStyle: 'orb',
        guardParts: [
          { geo: gCore, y: -0.10, topColor: '#fff8d4', botColor: '#a36b18' },
          { geo: collar, y: -0.15, topColor: '#fff4c2', botColor: '#966118' },
          { geo: gWing, x: 0.18, y: -0.13, rz: -2.2, topColor: '#fff8d4', botColor: '#a36b18' },
          { geo: gWing, x: -0.18, y: -0.13, rz: 2.2, topColor: '#fff8d4', botColor: '#a36b18' },
        ],
      });
      gCore.dispose(); gWing.dispose(); collar.dispose();
      const spineGem = new THREE.OctahedronGeometry(0.048, 0);
      const fullerGlow = box(0.032, 0.68, 0.070);
      const res = finalizeBundle(id, 'gladius', 'medium', [{ geo: blade }], guardGeo, gripGeo,
        [
          { geo: spineGem, y: -0.11, z: 0.072, color: '#ffffff' },
          { geo: fullerGlow, y: -0.52, color: '#ffe48a' },
        ],
        [0, -0.11, 0.072], -1.16,
        { matcap: 'gold', bladeTex: 'weapon_gold', bladeTint: '#ffeaab', coreTint: '#875719', guardTint: '#ffe082', guardMatcap: 'gold', energyTint: '#ffc95c' });
      blade.dispose(); spineGem.dispose(); fullerGlow.dispose();
      return res;
    }

    // 4. V0.1 WIRE-BLADE — Twin split obsidian rails framing a glowing emerald wireframe lattice + data-cube pommel
    case 'proto_wire_blade': {
      const railL = buildSteppedBladeGeo([
        { y: -0.12, width: 0.056, thick: 0.052, offsetX: -0.068, edgeBright: '#b8ffdf', coreDark: '#1b2b34' },
        { y: -0.56, width: 0.054, thick: 0.046, offsetX: -0.068, edgeBright: '#d4ffec', coreDark: '#203842' },
        { y: -0.94, width: 0.058, thick: 0.040, offsetX: -0.042, edgeBright: '#ffffff', coreDark: '#2c545e' },
      ], -1.18);
      const railR = buildSteppedBladeGeo([
        { y: -0.12, width: 0.056, thick: 0.052, offsetX: 0.068, edgeBright: '#b8ffdf', coreDark: '#1b2b34' },
        { y: -0.56, width: 0.054, thick: 0.046, offsetX: 0.068, edgeBright: '#d4ffec', coreDark: '#203842' },
        { y: -0.94, width: 0.058, thick: 0.040, offsetX: 0.042, edgeBright: '#ffffff', coreDark: '#2c545e' },
      ], -1.18);
      const gMain = box(0.32, 0.065, 0.11);
      const gFork = box(0.055, 0.14, 0.09);
      const { guardGeo, gripGeo } = makeStandardGrip({
        pommelStyle: 'cube',
        guardParts: [
          { geo: gMain, y: -0.10, topColor: '#76ffb8', botColor: '#1d4d3e' },
          { geo: gFork, x: 0.14, y: -0.15, topColor: '#9effcc', botColor: '#1a4236' },
          { geo: gFork, x: -0.14, y: -0.15, topColor: '#9effcc', botColor: '#1a4236' },
        ],
      });
      gMain.dispose(); gFork.dispose();
      const wireBar = box(0.045, 0.84, 0.032);
      const rung = box(0.11, 0.025, 0.042);
      const eParts: PartSpec[] = [{ geo: wireBar, y: -0.58, color: '#9bffcc' }];
      for (const ry of [-0.26, -0.44, -0.62, -0.80]) {
        eParts.push({ geo: rung, y: ry, color: '#4dffa0' });
      }
      const res = finalizeBundle(id, 'gladius', 'medium',
        [{ geo: railL }, { geo: railR }],
        guardGeo, gripGeo, eParts,
        [0, -0.18, 0.05], -1.18,
        { matcap: 'obsidian', bladeTex: 'weapon_circuit', bladeTint: '#8dffcd', coreTint: '#162830', guardTint: '#4dffa0', guardMatcap: 'steel', energyTint: '#4dffa0', wireframeCore: true });
      railL.dispose(); railR.dispose(); wireBar.dispose(); rung.dispose();
      return res;
    }

    // 5. VECTOR SPEAR — Banded shaft, bronze butt-spike, chunky leaf-blade head + cross-lugs + pennant
    case 'recruit_spear': {
      const head = buildSteppedBladeGeo([
        { y: -1.14, width: 0.078, thick: 0.048, edgeBright: '#f4fbff', coreDark: '#566185' },
        { y: -1.30, width: 0.185, thick: 0.056, fullerRatio: 0.48, edgeBright: '#ffffff', coreDark: '#6977a3' },
        { y: -1.46, width: 0.125, thick: 0.044, fullerRatio: 0.55, edgeBright: '#ffffff', coreDark: '#7b8ab8' },
      ], -1.68);
      const lug = box(0.24, 0.052, 0.072);
      const socket = cyl(0.058, 0.044, 0.14, 6);
      const { guardGeo, gripGeo } = makeStandardGrip({
        shaftLength: 1.50,
        shaftRadius: 0.036,
        buttSpike: true,
        pommelStyle: 'spike',
        guardParts: [
          { geo: socket, y: -1.10, topColor: '#ffe79e', botColor: '#8d5d1a' },
          { geo: lug, y: -1.14, topColor: '#fff0be', botColor: '#9c681c' },
        ],
      });
      lug.dispose(); socket.dispose();
      const gem = new THREE.OctahedronGeometry(0.045, 0);
      const res = finalizeBundle(id, 'spear', 'medium', [{ geo: head }], guardGeo, gripGeo,
        [{ geo: gem, y: -1.14, z: 0.05, color: '#ffe599' }],
        [0, -1.14, 0.05], -1.68,
        { matcap: 'steel', bladeTex: 'weapon_steel', bladeTint: '#eef7ff', coreTint: '#566185', guardTint: '#ffc95c', guardMatcap: 'gold', energyTint: '#ffc95c' },
        { pennantAnchor: [0, -1.04, 0] });
      head.dispose(); gem.dispose();
      return res;
    }

    // 6. CONDUIT PIKE — Extended hex conduit shaft, heavy halberd wing cross-lugs, long stepped pike tip
    case 'legion_pike': {
      const head = buildSteppedBladeGeo([
        { y: -1.16, width: 0.095, thick: 0.054, edgeBright: '#e8fcff', coreDark: '#3f507a' },
        { y: -1.36, width: 0.17, thick: 0.056, fullerRatio: 0.42, edgeBright: '#ffffff', coreDark: '#52699e' },
        { y: -1.62, width: 0.088, thick: 0.042, fullerRatio: 0.55, edgeBright: '#ffffff', coreDark: '#6983bf' },
      ], -1.84);
      const axeWing = box(0.29, 0.095, 0.056);
      const socket = cyl(0.064, 0.048, 0.18, 6);
      const band = cyl(0.050, 0.050, 0.055, 6);
      const { guardGeo, gripGeo } = makeStandardGrip({
        shaftLength: 1.56,
        shaftRadius: 0.038,
        buttSpike: true,
        pommelStyle: 'spike',
        guardParts: [
          { geo: socket, y: -1.12, topColor: '#fff0be', botColor: '#915f18' },
          { geo: axeWing, y: -1.18, topColor: '#d9f8ff', botColor: '#4e6394' },
          { geo: band, y: -0.60, topColor: '#fff0be', botColor: '#915f18' },
        ],
      });
      axeWing.dispose(); socket.dispose(); band.dispose();
      const coil = cyl(0.056, 0.056, 0.08, 6);
      const res = finalizeBundle(id, 'spear', 'medium', [{ geo: head }], guardGeo, gripGeo,
        [{ geo: coil, y: -1.02, color: '#9cf6ff' }],
        [0, -1.02, 0.05], -1.84,
        { matcap: 'steel', bladeTex: 'weapon_circuit', bladeTint: '#dcf9ff', coreTint: '#3e5078', guardTint: '#ffc95c', guardMatcap: 'gold', energyTint: '#3ff0ff' },
        { pennantAnchor: [0, -0.94, 0] });
      head.dispose(); coil.dispose();
      return res;
    }

    // 7. ZERO-DAY LANCE — Fluted tournament jousting lance with wide sculpted vamplate cone & golden crown tip
    case 'champion_spear': {
      const head = buildSteppedBladeGeo([
        { y: -1.06, width: 0.145, thick: 0.068, edgeBright: '#fff6d8', coreDark: '#7d521a' },
        { y: -1.36, width: 0.195, thick: 0.064, fullerRatio: 0.45, edgeBright: '#fffbe8', coreDark: '#9e6c24' },
        { y: -1.66, width: 0.105, thick: 0.044, fullerRatio: 0.56, edgeBright: '#ffffff', coreDark: '#b88332' },
      ], -1.92);
      const vamplate = cone(0.20, 0.24, 8);
      const collar = cyl(0.072, 0.052, 0.16, 8);
      const { guardGeo, gripGeo } = makeStandardGrip({
        shaftLength: 1.48,
        shaftRadius: 0.042,
        buttSpike: true,
        pommelStyle: 'orb',
        guardParts: [
          { geo: vamplate, y: -0.14, rx: Math.PI, topColor: '#fff6d0', botColor: '#9c681c' },
          { geo: collar, y: -1.02, topColor: '#fff6d0', botColor: '#9c681c' },
        ],
      });
      vamplate.dispose(); collar.dispose();
      const spiral = box(0.036, 0.56, 0.072);
      const res = finalizeBundle(id, 'spear', 'heavy', [{ geo: head }], guardGeo, gripGeo,
        [{ geo: spiral, y: -1.36, color: '#ffe588' }],
        [0, -0.22, 0.10], -1.92,
        { matcap: 'gold', bladeTex: 'weapon_gold', bladeTint: '#ffecb5', coreTint: '#875719', guardTint: '#ffe082', guardMatcap: 'gold', energyTint: '#ffc95c' },
        { pennantAnchor: [0, -0.92, 0] });
      head.dispose(); spiral.dispose();
      return res;
    }

    // 8. ARC TRIDENT — Stepped crescent crossbar, tall center lance + angled outer prongs + live arc
    case 'iron_trident': {
      const midProng = buildSteppedBladeGeo([
        { y: -1.24, width: 0.095, thick: 0.046, edgeBright: '#e8fff4', coreDark: '#385c52' },
        { y: -1.48, width: 0.088, thick: 0.040, edgeBright: '#ffffff', coreDark: '#4a7a6c' },
      ], -1.72);
      const sideProng = buildSteppedBladeGeo([
        { y: -1.22, width: 0.072, thick: 0.038, edgeBright: '#e8fff4', coreDark: '#385c52' },
        { y: -1.40, width: 0.066, thick: 0.032, edgeBright: '#ffffff', coreDark: '#4a7a6c' },
      ], -1.56);
      const barCenter = box(0.38, 0.075, 0.078);
      const barStep = box(0.18, 0.095, 0.092);
      const elbow = box(0.075, 0.11, 0.068);
      const { guardGeo, gripGeo } = makeStandardGrip({
        shaftLength: 1.56,
        shaftRadius: 0.036,
        buttSpike: true,
        pommelStyle: 'spike',
        guardParts: [
          { geo: barCenter, y: -1.20, topColor: '#ffe79e', botColor: '#8d5d1a' },
          { geo: barStep, y: -1.18, topColor: '#fff0be', botColor: '#9c681c' },
          { geo: elbow, x: 0.17, y: -1.21, rz: -0.22, topColor: '#ffe79e', botColor: '#8d5d1a' },
          { geo: elbow, x: -0.17, y: -1.21, rz: 0.22, topColor: '#ffe79e', botColor: '#8d5d1a' },
        ],
      });
      barCenter.dispose(); barStep.dispose(); elbow.dispose();
      const capOrb = new THREE.OctahedronGeometry(0.052, 0);
      const res = finalizeBundle(id, 'trident', 'medium',
        [
          { geo: midProng },
          { geo: sideProng, x: -0.17, rz: -0.06 },
          { geo: sideProng, x: 0.17, rz: 0.06 },
        ],
        guardGeo, gripGeo,
        [{ geo: capOrb, y: -1.18, z: 0.06, color: '#9bffcc' }],
        [0, -1.18, 0.06], -1.72,
        { matcap: 'steel', bladeTex: 'weapon_circuit', bladeTint: '#d8fff0', coreTint: '#365e54', guardTint: '#ffc95c', guardMatcap: 'gold', energyTint: '#4dffa0' },
        { arcProngs: [[-0.19, -1.52, 0], [0.19, -1.52, 0]] });
      midProng.dispose(); sideProng.dispose(); capOrb.dispose();
      return res;
    }

    // 9. SURGE TRIDENT — Heavy barbed harpoon wings on outer prongs, capacitor coils, hooked crossbar
    case 'hunter_trident': {
      const midProng = buildSteppedBladeGeo([
        { y: -1.24, width: 0.115, thick: 0.054, edgeBright: '#e8fff4', coreDark: '#2f524c' },
        { y: -1.54, width: 0.105, thick: 0.044, edgeBright: '#ffffff', coreDark: '#417068' },
      ], -1.80);
      const sideProng = buildSteppedBladeGeo([
        { y: -1.22, width: 0.088, thick: 0.042, edgeBright: '#e8fff4', coreDark: '#2f524c' },
        { y: -1.44, width: 0.108, thick: 0.036, edgeBright: '#ffffff', coreDark: '#417068' },
      ], -1.62);
      const barb = cone(0.048, 0.13, 4);
      const bar = box(0.46, 0.088, 0.088);
      const collar = cyl(0.068, 0.050, 0.16, 6);
      const { guardGeo, gripGeo } = makeStandardGrip({
        shaftLength: 1.60,
        shaftRadius: 0.038,
        buttSpike: true,
        pommelStyle: 'ring',
        guardParts: [
          { geo: bar, y: -1.20, topColor: '#fff0be', botColor: '#8d5d1a' },
          { geo: collar, y: -1.14, topColor: '#fff0be', botColor: '#9c681c' },
        ],
      });
      bar.dispose(); collar.dispose();
      const coil = cyl(0.056, 0.056, 0.10, 6);
      const res = finalizeBundle(id, 'trident', 'medium',
        [
          { geo: midProng },
          { geo: sideProng, x: -0.20, rz: -0.09 },
          { geo: sideProng, x: 0.20, rz: 0.09 },
          { geo: barb, x: -0.24, y: -1.42, rz: -0.55, color: '#b4ffdf' },
          { geo: barb, x: 0.24, y: -1.42, rz: 0.55, color: '#b4ffdf' },
        ],
        guardGeo, gripGeo,
        [
          { geo: coil, x: -0.14, y: -1.20, color: '#8cffcb' },
          { geo: coil, x: 0.14, y: -1.20, color: '#8cffcb' },
        ],
        [0, -1.20, 0.065], -1.80,
        { matcap: 'steel', bladeTex: 'weapon_circuit', bladeTint: '#d8fff0', coreTint: '#2b524a', guardTint: '#ffd36b', guardMatcap: 'gold', energyTint: '#4dffa0' },
        { arcProngs: [[-0.22, -1.58, 0], [0.22, -1.58, 0]] });
      midProng.dispose(); sideProng.dispose(); barb.dispose(); coil.dispose();
      return res;
    }

    // 10. TWIN GLITCH-SICAS — Sweeping multi-segment Thracian curved hook blade, sloped knuckle guard, spiked pommel
    case 'twin_sica': {
      const blade = buildCurvedSicaGeo({
        length: 0.72,
        width: 0.135,
        thick: 0.052,
        curveZ: 0.22,
        serrated: false,
        coreDark: '#4d3c52',
        edgeBright: '#ffecec',
      });
      const gBar = box(0.14, 0.062, 0.17);
      const knuckle = box(0.065, 0.18, 0.042);
      const { guardGeo, gripGeo } = makeStandardGrip({
        pommelStyle: 'spike',
        guardParts: [
          { geo: gBar, y: -0.095, z: 0.02, topColor: '#ffe79e', botColor: '#8d5d1a' },
          { geo: knuckle, y: 0.0, z: 0.09, topColor: '#ffe79e', botColor: '#7a5218' },
        ],
      });
      gBar.dispose(); knuckle.dispose();
      const gem = new THREE.OctahedronGeometry(0.04, 0);
      const res = finalizeBundle(id, 'twinSica', 'light', [{ geo: blade }], guardGeo, gripGeo,
        [{ geo: gem, y: -0.10, z: 0.11, color: '#ff9ca8' }],
        [0, -0.10, 0.11], -0.92,
        { matcap: 'crimson', bladeTex: 'weapon_steel', bladeTint: '#ffdce0', coreTint: '#523446', guardTint: '#ffc95c', guardMatcap: 'gold', energyTint: '#ff6b6b' });
      blade.dispose(); gem.dispose();
      return res;
    }

    // 11. CRIMSON DAEMONS — Serrated demon-tooth butcher crescent, horned crimson guard, spiked pommel
    case 'crimson_sica': {
      const blade = buildCurvedSicaGeo({
        length: 0.80,
        width: 0.165,
        thick: 0.058,
        curveZ: 0.28,
        serrated: true,
        coreDark: '#2e1624',
        edgeBright: '#ffccd6',
      });
      const gBar = box(0.18, 0.072, 0.21);
      const horn = cone(0.048, 0.18, 4);
      const { guardGeo, gripGeo } = makeStandardGrip({
        pommelStyle: 'spike',
        guardParts: [
          { geo: gBar, y: -0.10, z: 0.02, topColor: '#ff7d96', botColor: '#5e1424' },
          { geo: horn, x: 0.07, y: -0.13, z: 0.12, rx: 1.9, rz: -0.35, topColor: '#ff96a8', botColor: '#5e1424' },
          { geo: horn, x: -0.07, y: -0.13, z: 0.12, rx: 1.9, rz: 0.35, topColor: '#ff96a8', botColor: '#5e1424' },
        ],
      });
      gBar.dispose(); horn.dispose();
      const edgeCore = box(0.022, 0.48, 0.04);
      const res = finalizeBundle(id, 'twinSica', 'light', [{ geo: blade }], guardGeo, gripGeo,
        [{ geo: edgeCore, y: -0.36, z: 0.05, rx: -0.22, color: '#ff5274' }],
        [0, -0.10, 0.12], -1.02,
        { matcap: 'crimson', bladeTex: 'weapon_obsidian', bladeTint: '#ff9cae', coreTint: '#2b1220', guardTint: '#ff4f6d', guardMatcap: 'crimson', energyTint: '#ff3b5c' });
      blade.dispose(); edgeCore.dispose();
      return res;
    }

    // 12. HEX MAUL — Thick banded haft, massive octagonal beveled anvil head, rear armor-piercer beak
    case 'iron_warhammer': {
      const headMain = cyl(0.175, 0.175, 0.50, 6);
      const cheek = cyl(0.19, 0.16, 0.07, 6);
      const beak = cone(0.082, 0.26, 4);
      const spike = cone(0.072, 0.22, 4);
      const band = box(0.38, 0.19, 0.22);
      const { guardGeo, gripGeo } = makeStandardGrip({
        shaftLength: 1.48,
        shaftRadius: 0.044,
        buttSpike: true,
        pommelStyle: 'oct',
        guardParts: [
          { geo: band, y: -1.24, topColor: '#fff0be', botColor: '#8d5d1a' },
        ],
      });
      const coreVent = cyl(0.10, 0.10, 0.38, 6);
      const res = finalizeBundle(id, 'warhammer', 'heavy',
        [
          { geo: headMain, y: -1.24, rx: Math.PI / 2, topColor: '#d0dcf4', botColor: '#4c5474' },
          { geo: cheek, y: -1.24, z: 0.27, rx: Math.PI / 2, color: '#eef5ff' },
          { geo: cheek, y: -1.24, z: -0.27, rx: -Math.PI / 2, color: '#9aa8cc' },
          { geo: beak, y: -1.24, z: -0.38, rx: -Math.PI / 2, color: '#dce6ff' },
          { geo: spike, y: -1.46, rx: Math.PI, color: '#f0f6ff' },
        ],
        guardGeo, gripGeo,
        [{ geo: coreVent, y: -1.24, rz: Math.PI / 2, color: '#ff9ce8' }],
        [0, -1.24, 0], -1.56,
        { matcap: 'steel', bladeTex: 'weapon_steel', bladeTint: '#dae6ff', coreTint: '#4b5578', guardTint: '#ffc95c', guardMatcap: 'gold', energyTint: '#ff4fd8' });
      headMain.dispose(); cheek.dispose(); beak.dispose(); spike.dispose(); band.dispose(); coreVent.dispose();
      return res;
    }

    // 13. PURGE CRUSHER — Colossal twin-flanged brutalizer head with 4 impact studs & heavy pickaxe claw
    case 'maul_breaker': {
      const headCore = box(0.34, 0.30, 0.56);
      const flange = box(0.40, 0.34, 0.14);
      const stud = cone(0.056, 0.11, 4);
      const claw = cone(0.095, 0.32, 4);
      const topSpk = cone(0.095, 0.28, 4);
      const clamp = box(0.42, 0.14, 0.28);
      const { guardGeo, gripGeo } = makeStandardGrip({
        shaftLength: 1.54,
        shaftRadius: 0.048,
        buttSpike: true,
        pommelStyle: 'spike',
        guardParts: [
          { geo: clamp, y: -1.26, topColor: '#ffe79e', botColor: '#8d5d1a' },
        ],
      });
      const bParts: PartSpec[] = [
        { geo: headCore, y: -1.26, topColor: '#b9c6e8', botColor: '#3c4362' },
        { geo: flange, y: -1.26, z: 0.22, topColor: '#eef5ff', botColor: '#5c668c' },
        { geo: flange, y: -1.26, z: -0.22, topColor: '#b9c6e8', botColor: '#485174' },
        { geo: claw, y: -1.26, z: -0.40, rx: -Math.PI / 2, color: '#e6eeff' },
        { geo: topSpk, y: -1.52, rx: Math.PI, color: '#ffffff' },
      ];
      for (const sx of [-0.09, 0.09]) {
        for (const sy of [-1.17, -1.35]) {
          bParts.push({ geo: stud, x: sx, y: sy, z: 0.32, rx: Math.PI / 2, color: '#ffffff' });
        }
      }
      const vent = box(0.38, 0.09, 0.38);
      const res = finalizeBundle(id, 'warhammer', 'heavy',
        bParts, guardGeo, gripGeo,
        [{ geo: vent, y: -1.26, color: '#ff8cf0' }],
        [0, -1.26, 0.18], -1.66,
        { matcap: 'steel', bladeTex: 'weapon_circuit', bladeTint: '#d8e4ff', coreTint: '#3e4666', guardTint: '#ffc95c', guardMatcap: 'gold', energyTint: '#ff4fd8' });
      headCore.dispose(); flange.dispose(); stud.dispose(); claw.dispose(); topSpk.dispose(); clamp.dispose(); vent.dispose();
      return res;
    }

    // 14. SYS-KILL HAMMER (obsidian_maul) — Twin monolithic volcanic obsidian anvil slabs clamped by bus-gold around a live plasma core chamber
    case 'obsidian_maul':
    default: {
      const anvil = box(0.40, 0.34, 0.24);
      const bevel = cone(0.22, 0.16, 4);
      const goldBracket = box(0.45, 0.38, 0.12);
      const goldRail = box(0.43, 0.075, 0.64);
      const topCrown = cone(0.11, 0.28, 4);
      const { guardGeo, gripGeo } = makeStandardGrip({
        shaftLength: 1.58,
        shaftRadius: 0.050,
        buttSpike: true,
        pommelStyle: 'ring',
        guardParts: [
          { geo: goldBracket, y: -1.26, topColor: '#fff6cc', botColor: '#9c681c' },
          { geo: goldRail, y: -1.08, topColor: '#fff6cc', botColor: '#9c681c' },
          { geo: goldRail, y: -1.44, topColor: '#fff6cc', botColor: '#9c681c' },
        ],
      });
      const coreChamber = new THREE.OctahedronGeometry(0.135, 0);
      const sideGlow = box(0.43, 0.15, 0.18);
      const res = finalizeBundle(id, 'warhammer', 'heavy',
        [
          { geo: anvil, y: -1.26, z: 0.21, topColor: '#c98aff', botColor: '#26143b' },
          { geo: anvil, y: -1.26, z: -0.21, topColor: '#a264e8', botColor: '#1f1030' },
          { geo: bevel, y: -1.26, z: 0.36, rx: Math.PI / 2, ry: Math.PI / 4, topColor: '#f0ccff', botColor: '#48246e' },
          { geo: bevel, y: -1.26, z: -0.36, rx: -Math.PI / 2, ry: Math.PI / 4, topColor: '#d096ff', botColor: '#341a52' },
          { geo: topCrown, y: -1.54, rx: Math.PI, color: '#f0c8ff' },
        ],
        guardGeo, gripGeo,
        [
          { geo: coreChamber, y: -1.26, color: '#ff9ef6' },
          { geo: sideGlow, y: -1.26, color: '#ff4fd8' },
        ],
        [0, -1.26, 0], -1.68,
        { matcap: 'obsidian', bladeTex: 'weapon_obsidian', bladeTint: '#d8b4ff', coreTint: '#26143a', guardTint: '#ffd36b', guardMatcap: 'gold', energyTint: '#ff4fd8' });
      anvil.dispose(); bevel.dispose(); goldBracket.dispose(); goldRail.dispose(); topCrown.dispose(); coreChamber.dispose(); sideGlow.dispose();
      return res;
    }
  }
}

function buildOffhandBundle(id: string): OffhandModelBundle {
  const cyl = (rt: number, rb: number, h: number, s = 10) => new THREE.CylinderGeometry(rt, rb, h, s);
  const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
  const cone = (r: number, h: number, s = 6) => new THREE.ConeGeometry(r, h, s);

  switch (id) {
    case 'tower_scutum': {
      const panel = buildCurvedScutumGeo(0.54, 0.90, 0.055, 0.14);
      const rimV = box(0.055, 0.92, 0.065);
      const rimH = buildCurvedScutumGeo(0.56, 0.068, 0.075, 0.14);
      const boss = cone(0.115, 0.11, 6);
      const bodyGeo = mergeColoredParts([{ geo: panel }]);
      const trimGeo = mergeColoredParts([
        { geo: rimV, x: 0.01, z: 0.26, topColor: '#fff2be', botColor: '#8d5d1a' },
        { geo: rimV, x: 0.01, z: -0.26, topColor: '#fff2be', botColor: '#8d5d1a' },
        { geo: rimH, x: 0.01, y: 0.44, topColor: '#fff2be', botColor: '#8d5d1a' },
        { geo: rimH, x: 0.01, y: -0.44, topColor: '#a87222', botColor: '#664010' },
        { geo: boss, x: 0.19, rz: -Math.PI / 2, topColor: '#fff6cc', botColor: '#9c681c' },
      ]);
      const comb = mergeColoredParts([{ geo: bodyGeo }, { geo: trimGeo }]);
      const outlineGeo = buildSmoothNormalOutlineGeo(comb);
      comb.dispose(); panel.dispose(); rimV.dispose(); rimH.dispose(); boss.dispose();
      return { id, visual: 'scutum', bodyGeo, trimGeo, outlineGeo, matcap: 'steel', bodyColor: '#6b84b8', trimColor: '#ffc95c' };
    }

    case 'gilded_scutum': {
      const panel = buildCurvedScutumGeo(0.62, 1.00, 0.062, 0.16);
      const rimV = box(0.062, 1.02, 0.072);
      const rimH = buildCurvedScutumGeo(0.64, 0.078, 0.085, 0.16);
      const crest = box(0.045, 0.68, 0.08);
      const boss = cone(0.135, 0.13, 6);
      const bodyGeo = mergeColoredParts([{ geo: panel }]);
      const trimGeo = mergeColoredParts([
        { geo: rimV, x: 0.01, z: 0.30, topColor: '#fff8d4', botColor: '#9c681c' },
        { geo: rimV, x: 0.01, z: -0.30, topColor: '#fff8d4', botColor: '#9c681c' },
        { geo: rimH, x: 0.01, y: 0.49, topColor: '#fff8d4', botColor: '#9c681c' },
        { geo: rimH, x: 0.01, y: -0.49, topColor: '#a87222', botColor: '#664010' },
        { geo: crest, x: 0.17, topColor: '#fff8d4', botColor: '#9c681c' },
        { geo: boss, x: 0.22, rz: -Math.PI / 2, topColor: '#fffad8', botColor: '#a87222' },
      ]);
      const comb = mergeColoredParts([{ geo: bodyGeo }, { geo: trimGeo }]);
      const outlineGeo = buildSmoothNormalOutlineGeo(comb);
      comb.dispose(); panel.dispose(); rimV.dispose(); rimH.dispose(); crest.dispose(); boss.dispose();
      return { id, visual: 'scutum', bodyGeo, trimGeo, outlineGeo, matcap: 'gold', bodyColor: '#d9a446', trimColor: '#ffe89c' };
    }

    case 'bronze_buckler': {
      const disc = cyl(0.34, 0.34, 0.055, 10);
      const rim = new THREE.TorusGeometry(0.32, 0.036, 5, 10);
      const boss = cone(0.11, 0.10, 6);
      const bodyGeo = mergeColoredParts([{ geo: disc, color: '#b4833e' }]);
      const trimGeo = mergeColoredParts([
        { geo: rim, y: -0.025, rx: Math.PI / 2, topColor: '#fff4c4', botColor: '#915f18' },
        { geo: boss, y: -0.06, rx: Math.PI, topColor: '#fff8d4', botColor: '#9c681c' },
      ]);
      const comb = mergeColoredParts([{ geo: bodyGeo }, { geo: trimGeo }]);
      const outlineGeo = buildSmoothNormalOutlineGeo(comb);
      comb.dispose(); disc.dispose(); rim.dispose(); boss.dispose();
      return { id, visual: 'buckler', bodyGeo, trimGeo, outlineGeo, matcap: 'gold', bodyColor: '#c99848', trimColor: '#ffe082' };
    }

    case 'gladiator_net': {
      const ico = new THREE.IcosahedronGeometry(0.22, 1);
      const weight = new THREE.OctahedronGeometry(0.055, 0);
      const bodyGeo = mergeColoredParts([{ geo: ico, color: '#4dffa0' }]);
      const trimGeo = mergeColoredParts([
        { geo: weight, x: 0.18, y: -0.14, color: '#ffc95c' },
        { geo: weight, x: -0.18, y: -0.14, color: '#ffc95c' },
        { geo: weight, z: 0.18, y: -0.14, color: '#ffc95c' },
      ]);
      const outlineGeo = buildSmoothNormalOutlineGeo(bodyGeo);
      ico.dispose(); weight.dispose();
      return { id, visual: 'net', bodyGeo, trimGeo, outlineGeo, matcap: 'steel', bodyColor: '#4dffa0', trimColor: '#ffc95c' };
    }

    case 'wooden_buckler':
    default: {
      const disc = cyl(0.30, 0.30, 0.052, 8);
      const rim = new THREE.TorusGeometry(0.285, 0.030, 4, 8);
      const boss = cone(0.095, 0.085, 6);
      const bodyGeo = mergeColoredParts([{ geo: disc, color: '#9c7852' }]);
      const trimGeo = mergeColoredParts([
        { geo: rim, y: -0.024, rx: Math.PI / 2, topColor: '#e4bc72', botColor: '#6e4c1d' },
        { geo: boss, y: -0.055, rx: Math.PI, topColor: '#fff0be', botColor: '#8d5d1a' },
      ]);
      const comb = mergeColoredParts([{ geo: bodyGeo }, { geo: trimGeo }]);
      const outlineGeo = buildSmoothNormalOutlineGeo(comb);
      comb.dispose(); disc.dispose(); rim.dispose(); boss.dispose();
      return { id, visual: 'buckler', bodyGeo, trimGeo, outlineGeo, matcap: 'steel', bodyColor: '#a8845c', trimColor: '#e0b86c' };
    }
  }
}

const weaponBundleCache = new Map<string, WeaponModelBundle>();
const offhandBundleCache = new Map<string, OffhandModelBundle>();

const FAMILY_DEFAULT_ID: Record<WeaponFamily, string> = {
  gladius: 'iron_gladius',
  spear: 'recruit_spear',
  trident: 'iron_trident',
  twinSica: 'twin_sica',
  warhammer: 'iron_warhammer',
};

const OFFHAND_DEFAULT_ID: Record<OffhandVisual, string> = {
  none: 'wooden_buckler',
  buckler: 'wooden_buckler',
  scutum: 'tower_scutum',
  net: 'gladiator_net',
};

export function resolveWeaponVisualId(weaponId?: string, family?: WeaponFamily): string {
  if (weaponId && WEAPONS.some((w) => w.id === weaponId)) return weaponId;
  return FAMILY_DEFAULT_ID[family ?? 'gladius'];
}

export function getWeaponModel(weaponId?: string, family?: WeaponFamily): WeaponModelBundle {
  const id = resolveWeaponVisualId(weaponId, family);
  let bundle = weaponBundleCache.get(id);
  if (!bundle) {
    bundle = buildWeaponBundle(id);
    weaponBundleCache.set(id, bundle);
  }
  return bundle;
}

export function resolveOffhandVisualId(offhandId?: string, visual?: OffhandVisual): string {
  if (offhandId === 'wooden_buckler' || offhandId === 'bronze_buckler' || offhandId === 'tower_scutum' || offhandId === 'gilded_scutum' || offhandId === 'gladiator_net') {
    return offhandId;
  }
  return OFFHAND_DEFAULT_ID[visual ?? 'buckler'];
}

export function getOffhandModel(offhandId?: string, visual?: OffhandVisual): OffhandModelBundle {
  const id = resolveOffhandVisualId(offhandId, visual);
  let bundle = offhandBundleCache.get(id);
  if (!bundle) {
    bundle = buildOffhandBundle(id);
    offhandBundleCache.set(id, bundle);
  }
  return bundle;
}

export function getWeaponGeometryStats(): { weaponCount: number; offhandCount: number; totalTriangles: number } {
  let totalVerts = 0;
  for (const w of WEAPONS) {
    const b = getWeaponModel(w.id, w.family);
    totalVerts += b.bladeGeo.getAttribute('position').count;
    totalVerts += b.guardGeo.getAttribute('position').count;
    totalVerts += b.gripGeo.getAttribute('position').count;
    if (b.energyGeo) totalVerts += b.energyGeo.getAttribute('position').count;
  }
  for (const oid of ['wooden_buckler', 'bronze_buckler', 'tower_scutum', 'gilded_scutum', 'gladiator_net']) {
    const ob = getOffhandModel(oid);
    totalVerts += ob.bodyGeo.getAttribute('position').count;
    totalVerts += ob.trimGeo.getAttribute('position').count;
  }
  return {
    weaponCount: weaponBundleCache.size,
    offhandCount: offhandBundleCache.size,
    totalTriangles: Math.round(totalVerts / 3),
  };
}
