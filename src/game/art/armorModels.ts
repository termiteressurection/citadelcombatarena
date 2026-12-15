import * as THREE from 'three';
import type { BodyVisual, HelmVisual } from '../rpg/items';
import { buildLoftGeo, type LoftRing } from './ps1Character';
import { buildSmoothNormalOutlineGeo, type MatcapKind } from './relicMaterials';
import type { Ps1TexKind } from './ps1Textures';

export interface ArmorTheme {
  plateTex: Ps1TexKind;
  matcap: MatcapKind;
  plateTint: string;
  trimMatcap: MatcapKind;
  trimTint: string;
  accentTint: string;
}

export interface HelmModelBundle {
  visual: HelmVisual;
  plateGeo: THREE.BufferGeometry;
  trimGeo: THREE.BufferGeometry;
  visorGeo: THREE.BufferGeometry | null;
  crestGeo: THREE.BufferGeometry | null;
  outlineGeo: THREE.BufferGeometry;
  theme: ArmorTheme;
}

export interface BodyArmorModelBundle {
  visual: BodyVisual;
  plateGeo: THREE.BufferGeometry;
  trimGeo: THREE.BufferGeometry;
  coreGeo: THREE.BufferGeometry | null;
  outlineGeo: THREE.BufferGeometry;
  theme: ArmorTheme;
}

export interface LimbArmorGeos {
  kneeGreaveGeo: THREE.BufferGeometry;
  kneeGreaveOutline: THREE.BufferGeometry;
  vambraceGeo: THREE.BufferGeometry;
  vambraceOutline: THREE.BufferGeometry;
  capeClaspGeo: THREE.BufferGeometry;
  capeClaspOutline: THREE.BufferGeometry;
  mantleTailGeo: THREE.BufferGeometry;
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
    cBot.set(part.botColor ?? part.color ?? '#9aa4c2');

    for (let i = 0; i < pAttr.count; i++) {
      outPos.push(pAttr.getX(i), pAttr.getY(i), pAttr.getZ(i));
      outNorm.push(nAttr.getX(i), nAttr.getY(i), nAttr.getZ(i));
      outUv.push(uAttr ? uAttr.getX(i) : 0.5, uAttr ? uAttr.getY(i) : 0.5);
      if (part.topColor || part.botColor) {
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

/** Builds a curved Roman arched plume/fin crest sweeping cleanly from brow over crown down to nape. */
function buildSweptCrestGeo(thickness: number, height: number, arcRadius: number): THREE.BufferGeometry {
  const segs = 7;
  const pos: number[] = [];
  const uv: number[] = [];
  const col: number[] = [];
  const ht = thickness * 0.5;
  const cTop = new THREE.Color('#ffffff');
  const cBase = new THREE.Color('#707ba0');

  const pt = (i: number, side: number, outer: number) => {
    const k = i / segs; // 0 = forehead front -> 1 = nape back
    const ang = THREE.MathUtils.lerp(0.68, -1.68, k);
    const r = arcRadius + outer * height * (0.75 + Math.sin(k * Math.PI) * 0.35);
    const y = 0.21 + Math.cos(ang) * r;
    const z = -0.01 + Math.sin(ang) * r;
    const x = side * ht * (outer === 1 ? 0.55 : 1.0);
    const c = outer === 1 ? cTop : cBase;
    return { x, y, z, u: k, v: outer, c };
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

  for (let i = 0; i < segs; i++) {
    // +X flank
    pushQuad(pt(i, 1, 0), pt(i + 1, 1, 0), pt(i + 1, 1, 1), pt(i, 1, 1));
    // -X flank
    pushQuad(pt(i + 1, -1, 0), pt(i, -1, 0), pt(i, -1, 1), pt(i + 1, -1, 1));
    // Top ridge
    pushQuad(pt(i, 1, 1), pt(i + 1, 1, 1), pt(i + 1, -1, 1), pt(i, -1, 1));
    // Inner base
    pushQuad(pt(i + 1, 1, 0), pt(i, 1, 0), pt(i, -1, 0), pt(i + 1, -1, 0));
  }
  pushQuad(pt(0, -1, 0), pt(0, 1, 0), pt(0, 1, 1), pt(0, -1, 1));
  pushQuad(pt(segs, 1, 0), pt(segs, -1, 0), pt(segs, -1, 1), pt(segs, 1, 1));

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

/** Builds a curved 3-lame layered Roman pauldron shell centered at shoulder joint [±side, y, z]. */
function buildLayeredPauldron(side: 1 | -1, scale = 1): PartSpec[] {
  const parts: PartSpec[] = [];
  const cap = new THREE.CylinderGeometry(0.115 * scale, 0.135 * scale, 0.08 * scale, 6);
  const lame = new THREE.CylinderGeometry(0.105 * scale, 0.118 * scale, 0.075 * scale, 6);
  const rim = new THREE.BoxGeometry(0.04 * scale, 0.05 * scale, 0.21 * scale);

  parts.push({
    geo: cap,
    x: side * 0.235,
    y: 0.51,
    z: 0,
    rz: side * -0.45,
    topColor: '#ffffff',
    botColor: '#8d99be',
  });
  parts.push({
    geo: lame,
    x: side * 0.258,
    y: 0.44,
    z: 0,
    rz: side * -0.35,
    topColor: '#dce6ff',
    botColor: '#6f7ca6',
  });
  parts.push({
    geo: lame,
    x: side * 0.272,
    y: 0.37,
    z: 0,
    rz: side * -0.25,
    topColor: '#c4d0f0',
    botColor: '#5c688f',
  });
  parts.push({
    geo: rim,
    x: side * 0.28,
    y: 0.54,
    z: 0,
    rz: side * -0.45,
    topColor: '#fff4c4',
    botColor: '#8d5d1a',
  });

  cap.dispose();
  lame.dispose();
  rim.dispose();
  return parts;
}

function buildHelmBundle(visual: HelmVisual): HelmModelBundle {
  const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
  const cyl = (rt: number, rb: number, h: number, s = 8) => new THREE.CylinderGeometry(rt, rb, h, s);
  const cone = (r: number, h: number, s = 4) => new THREE.ConeGeometry(r, h, s);

  switch (visual) {
    case 'leather': {
      // Quilted gladiator leather skullcap + stitched ear flaps + iron brow plate
      const dome = buildLoftGeo([
        { y: 0.16, rx: 0.096, rz: 0.104, oz: 0.002 },
        { y: 0.23, rx: 0.102, rz: 0.108, oz: 0.000 },
        { y: 0.295, rx: 0.088, rz: 0.096, oz: -0.008 },
        { y: 0.332, rx: 0.048, rz: 0.056, oz: -0.012 },
      ], 8);
      const ear = box(0.036, 0.11, 0.095);
      const brow = box(0.165, 0.046, 0.048);
      const seam = box(0.044, 0.04, 0.21);
      const plateGeo = mergeColoredParts([
        { geo: dome, topColor: '#f2ccb0', botColor: '#966b52' },
        { geo: ear, x: 0.094, y: 0.15, z: -0.01, rz: 0.12, color: '#bd9175' },
        { geo: ear, x: -0.094, y: 0.15, z: -0.01, rz: -0.12, color: '#bd9175' },
      ]);
      const trimGeo = mergeColoredParts([
        { geo: brow, y: 0.20, z: 0.106, topColor: '#ffe9a8', botColor: '#8d5d1a' },
        { geo: seam, y: 0.32, z: -0.005, topColor: '#ffe082', botColor: '#8d5d1a' },
      ]);
      const comb = mergeColoredParts([{ geo: plateGeo }, { geo: trimGeo }]);
      const outlineGeo = buildSmoothNormalOutlineGeo(comb);
      comb.dispose(); dome.dispose(); ear.dispose(); brow.dispose(); seam.dispose();
      return {
        visual,
        plateGeo,
        trimGeo,
        visorGeo: null,
        crestGeo: null,
        outlineGeo,
        theme: { plateTex: 'armor_leather', matcap: 'gold', plateTint: '#c48c62', trimMatcap: 'gold', trimTint: '#dfb76a', accentTint: '#e8b95c' },
      };
    }

    case 'horned': {
      // Sharp angular battle-mask over brow/jaw + sweeping curved forged horns in brass sockets
      const crown = buildLoftGeo([
        { y: 0.16, rx: 0.098, rz: 0.106, oz: 0.002 },
        { y: 0.23, rx: 0.104, rz: 0.110, oz: 0.002, sculpt: (_, c) => ({ dz: c > 0.6 ? 0.022 : 0 }) },
        { y: 0.30, rx: 0.088, rz: 0.096, oz: -0.008 },
        { y: 0.335, rx: 0.048, rz: 0.056, oz: -0.012 },
      ], 8);
      const mask = box(0.185, 0.11, 0.068);
      const jaw = box(0.145, 0.068, 0.072);
      const socket = cyl(0.044, 0.052, 0.055, 6);
      const hornA = cyl(0.028, 0.042, 0.16, 6);
      const hornB = cone(0.030, 0.18, 5);
      const slit = box(0.048, 0.016, 0.018);

      const plateGeo = mergeColoredParts([
        { geo: crown, topColor: '#dfe6fa', botColor: '#4c567a' },
        { geo: mask, y: 0.18, z: 0.100, topColor: '#eef5ff', botColor: '#626f99' },
        { geo: jaw, y: 0.095, z: 0.096, topColor: '#b5c2e4', botColor: '#424b6e' },
      ]);
      const trimGeo = mergeColoredParts([
        { geo: socket, x: 0.095, y: 0.25, z: 0.035, rz: -0.78, topColor: '#fff0be', botColor: '#8d5d1a' },
        { geo: socket, x: -0.095, y: 0.25, z: 0.035, rz: 0.78, topColor: '#fff0be', botColor: '#8d5d1a' },
        { geo: hornA, x: 0.145, y: 0.30, z: 0.04, rz: -0.82, topColor: '#ffe4c4', botColor: '#5c2638' },
        { geo: hornA, x: -0.145, y: 0.30, z: 0.04, rz: 0.82, topColor: '#ffe4c4', botColor: '#5c2638' },
        { geo: hornB, x: 0.195, y: 0.40, z: 0.065, rx: 0.25, rz: -0.28, topColor: '#fff2e4', botColor: '#8c3c4c' },
        { geo: hornB, x: -0.195, y: 0.40, z: 0.065, rx: 0.25, rz: 0.28, topColor: '#fff2e4', botColor: '#8c3c4c' },
      ]);
      const visorGeo = mergeColoredParts([
        { geo: slit, x: 0.042, y: 0.175, z: 0.134, rz: 0.14, color: '#ffffff' },
        { geo: slit, x: -0.042, y: 0.175, z: 0.134, rz: -0.14, color: '#ffffff' },
      ]);
      const comb = mergeColoredParts([{ geo: plateGeo }, { geo: trimGeo }]);
      const outlineGeo = buildSmoothNormalOutlineGeo(comb);
      comb.dispose(); crown.dispose(); mask.dispose(); jaw.dispose(); socket.dispose(); hornA.dispose(); hornB.dispose(); slit.dispose();
      return {
        visual,
        plateGeo,
        trimGeo,
        visorGeo,
        crestGeo: null,
        outlineGeo,
        theme: { plateTex: 'armor_plate', matcap: 'obsidian', plateTint: '#687394', trimMatcap: 'crimson', trimTint: '#b83c48', accentTint: '#d94c5c' },
      };
    }

    case 'galea': {
      // Roman Murmillo helm: domed bowl + flared neck guard + angled cheek plates + dark visor + swept crest
      const bowl = buildLoftGeo([
        { y: 0.15, rx: 0.104, rz: 0.112, oz: -0.002, sculpt: (_, c) => ({ dz: c < -0.35 ? -0.045 : 0 }) },
        { y: 0.21, rx: 0.106, rz: 0.114, oz: 0.002 },
        { y: 0.29, rx: 0.092, rz: 0.100, oz: -0.006 },
        { y: 0.338, rx: 0.052, rz: 0.060, oz: -0.010 },
      ], 8);
      const cheek = box(0.036, 0.13, 0.095);
      const brow = box(0.20, 0.044, 0.06);
      const neckGuard = box(0.22, 0.032, 0.12);
      const crestFin = buildSweptCrestGeo(0.054, 0.145, 0.155);
      const slit = box(0.095, 0.018, 0.02);

      const plateGeo = mergeColoredParts([
        { geo: bowl, topColor: '#eef6ff', botColor: '#56648f' },
        { geo: cheek, x: 0.094, y: 0.12, z: 0.048, ry: 0.22, topColor: '#dfeaff', botColor: '#4e5b82' },
        { geo: cheek, x: -0.094, y: 0.12, z: 0.048, ry: -0.22, topColor: '#dfeaff', botColor: '#4e5b82' },
        { geo: neckGuard, y: 0.135, z: -0.105, rx: 0.38, topColor: '#cfdcf7', botColor: '#455175' },
      ]);
      const trimGeo = mergeColoredParts([
        { geo: brow, y: 0.205, z: 0.102, topColor: '#fff4c4', botColor: '#8d5d1a' },
      ]);
      const visorGeo = mergeColoredParts([
        { geo: slit, y: 0.170, z: 0.120, color: '#ffffff' },
      ]);
      const comb = mergeColoredParts([{ geo: plateGeo }, { geo: trimGeo }, { geo: crestFin }]);
      const outlineGeo = buildSmoothNormalOutlineGeo(comb);
      comb.dispose(); bowl.dispose(); cheek.dispose(); brow.dispose(); neckGuard.dispose(); slit.dispose();
      return {
        visual,
        plateGeo,
        trimGeo,
        visorGeo,
        crestGeo: crestFin,
        outlineGeo,
        theme: { plateTex: 'armor_plate', matcap: 'steel', plateTint: '#b4bfd6', trimMatcap: 'gold', trimTint: '#dfb76a', accentTint: '#5cb4c2' },
      };
    }

    case 'cage': {
      // Heavy executioner hexagonal vault great-helm with 5 vertical iron grille bars & crown spike
      const shell = buildLoftGeo([
        { y: 0.06, rx: 0.118, rz: 0.122, oz: 0.002 },
        { y: 0.18, rx: 0.124, rz: 0.128, oz: 0.002 },
        { y: 0.30, rx: 0.112, rz: 0.116, oz: -0.004 },
        { y: 0.355, rx: 0.068, rz: 0.072, oz: -0.008 },
      ], 6);
      const collar = cyl(0.128, 0.145, 0.06, 6);
      const browBand = box(0.24, 0.044, 0.08);
      const bar = box(0.022, 0.14, 0.036);
      const crown = cone(0.078, 0.18, 6);
      const slit = box(0.14, 0.022, 0.02);

      const pParts: PartSpec[] = [
        { geo: shell, topColor: '#d0daf2', botColor: '#3e4666' },
      ];
      for (const bx of [-0.072, -0.036, 0, 0.036, 0.072]) {
        pParts.push({ geo: bar, x: bx, y: 0.145, z: 0.124, topColor: '#eef5ff', botColor: '#4c5678' });
      }
      const plateGeo = mergeColoredParts(pParts);
      const trimGeo = mergeColoredParts([
        { geo: collar, y: 0.05, topColor: '#fff0be', botColor: '#8d5d1a' },
        { geo: browBand, y: 0.22, z: 0.095, topColor: '#fff0be', botColor: '#8d5d1a' },
        { geo: crown, y: 0.42, z: -0.005, topColor: '#ff96e0', botColor: '#4e286e' },
      ]);
      const visorGeo = mergeColoredParts([
        { geo: slit, y: 0.165, z: 0.118, color: '#ffffff' },
      ]);
      const comb = mergeColoredParts([{ geo: plateGeo }, { geo: trimGeo }]);
      const outlineGeo = buildSmoothNormalOutlineGeo(comb);
      comb.dispose(); shell.dispose(); collar.dispose(); browBand.dispose(); bar.dispose(); crown.dispose(); slit.dispose();
      return {
        visual,
        plateGeo,
        trimGeo,
        visorGeo,
        crestGeo: null,
        outlineGeo,
        theme: { plateTex: 'armor_plate', matcap: 'obsidian', plateTint: '#687394', trimMatcap: 'gold', trimTint: '#dfb76a', accentTint: '#b83c48' },
      };
    }

    case 'corinthian':
    default: {
      // Regal Corinthian sovereign dome + swept cheek guards + T-nasal + Bus-Gold brow + tall imperial plume
      const bowl = buildLoftGeo([
        { y: 0.14, rx: 0.105, rz: 0.115, oz: -0.002, sculpt: (_, c) => ({ dz: c < -0.35 ? -0.042 : 0 }) },
        { y: 0.22, rx: 0.110, rz: 0.118, oz: 0.002 },
        { y: 0.30, rx: 0.095, rz: 0.104, oz: -0.006 },
        { y: 0.348, rx: 0.054, rz: 0.062, oz: -0.010 },
      ], 8);
      const cheek = box(0.042, 0.15, 0.11);
      const nasal = box(0.032, 0.11, 0.042);
      const diadem = box(0.21, 0.048, 0.065);
      const crestPlume = buildSweptCrestGeo(0.062, 0.195, 0.165);
      const eye = box(0.034, 0.016, 0.02);

      const plateGeo = mergeColoredParts([
        { geo: bowl, topColor: '#fff6d4', botColor: '#915f18' },
        { geo: cheek, x: 0.088, y: 0.115, z: 0.058, ry: 0.28, topColor: '#ffefc2', botColor: '#7d5012' },
        { geo: cheek, x: -0.088, y: 0.115, z: 0.058, ry: -0.28, topColor: '#ffefc2', botColor: '#7d5012' },
        { geo: nasal, y: 0.165, z: 0.116, topColor: '#fff8d8', botColor: '#a8701a' },
      ]);
      const trimGeo = mergeColoredParts([
        { geo: diadem, y: 0.22, z: 0.102, topColor: '#fffbe6', botColor: '#a36b18' },
      ]);
      const visorGeo = mergeColoredParts([
        { geo: eye, x: 0.038, y: 0.172, z: 0.118, color: '#ffffff' },
        { geo: eye, x: -0.038, y: 0.172, z: 0.118, color: '#ffffff' },
      ]);
      const comb = mergeColoredParts([{ geo: plateGeo }, { geo: trimGeo }, { geo: crestPlume }]);
      const outlineGeo = buildSmoothNormalOutlineGeo(comb);
      comb.dispose(); bowl.dispose(); cheek.dispose(); nasal.dispose(); diadem.dispose(); eye.dispose();
      return {
        visual,
        plateGeo,
        trimGeo,
        visorGeo,
        crestGeo: crestPlume,
        outlineGeo,
        theme: { plateTex: 'armor_plate', matcap: 'gold', plateTint: '#dfb76a', trimMatcap: 'gold', trimTint: '#ecd08c', accentTint: '#c94c5c' },
      };
    }
  }
}

function buildBodyArmorBundle(visual: BodyVisual): BodyArmorModelBundle {
  const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
  const cyl = (rt: number, rb: number, h: number, s = 8) => new THREE.CylinderGeometry(rt, rb, h, s);
  const cone = (r: number, h: number, s = 4) => new THREE.ConeGeometry(r, h, s);

  switch (visual) {
    case 'tunic': {
      // Leather & brass combat harness: diagonal strap + forged chest buckle + shoulder pads
      const strap = box(0.068, 0.48, 0.255);
      const buckle = box(0.095, 0.095, 0.042);
      const pad = box(0.11, 0.048, 0.14);
      const plateGeo = mergeColoredParts([
        { geo: strap, y: 0.30, z: 0.008, rz: 0.56, topColor: '#f2ccb0', botColor: '#966b52' },
        { geo: pad, x: 0.19, y: 0.51, rz: -0.22, topColor: '#e0b396', botColor: '#875f49' },
        { geo: pad, x: -0.19, y: 0.51, rz: 0.22, topColor: '#e0b396', botColor: '#875f49' },
      ]);
      const trimGeo = mergeColoredParts([
        { geo: buckle, y: 0.31, z: 0.132, ry: 0, rz: Math.PI / 4, topColor: '#fff2ba', botColor: '#8d5d1a' },
      ]);
      const comb = mergeColoredParts([{ geo: plateGeo }, { geo: trimGeo }]);
      const outlineGeo = buildSmoothNormalOutlineGeo(comb);
      comb.dispose(); strap.dispose(); buckle.dispose(); pad.dispose();
      return {
        visual,
        plateGeo,
        trimGeo,
        coreGeo: null,
        outlineGeo,
        theme: { plateTex: 'armor_leather', matcap: 'gold', plateTint: '#c48c62', trimMatcap: 'gold', trimTint: '#dfb76a', accentTint: '#e8b95c' },
      };
    }

    case 'galerus': {
      // Asymmetric Retiarius deflector shield-wall on left shoulder + diagonal baldric + segmented manica
      const wall = box(0.068, 0.42, 0.30);
      const wallTop = box(0.088, 0.09, 0.32);
      const baldric = box(0.065, 0.50, 0.26);
      const lame = cyl(0.095, 0.11, 0.075, 6);
      const vent = box(0.036, 0.28, 0.14);

      const plateGeo = mergeColoredParts([
        { geo: wall, x: 0.255, y: 0.59, rz: -0.24, topColor: '#eef5ff', botColor: '#5c6a94' },
        { geo: lame, x: 0.235, y: 0.44, rz: -0.25, topColor: '#dce6ff', botColor: '#4c577a' },
        { geo: lame, x: 0.245, y: 0.37, rz: -0.20, topColor: '#c4d0f0', botColor: '#414b6b' },
      ]);
      const trimGeo = mergeColoredParts([
        { geo: wallTop, x: 0.285, y: 0.77, rz: -0.24, topColor: '#fff6cc', botColor: '#915f18' },
        { geo: baldric, y: 0.30, z: 0.01, rz: 0.56, topColor: '#ffe79e', botColor: '#8d5d1a' },
      ]);
      const coreGeo = mergeColoredParts([
        { geo: vent, x: 0.278, y: 0.59, rz: -0.24, color: '#ffffff' },
      ]);
      const comb = mergeColoredParts([{ geo: plateGeo }, { geo: trimGeo }]);
      const outlineGeo = buildSmoothNormalOutlineGeo(comb);
      comb.dispose(); wall.dispose(); wallTop.dispose(); baldric.dispose(); lame.dispose(); vent.dispose();
      return {
        visual,
        plateGeo,
        trimGeo,
        coreGeo,
        outlineGeo,
        theme: { plateTex: 'armor_plate', matcap: 'steel', plateTint: '#a6b5d4', trimMatcap: 'gold', trimTint: '#dfb76a', accentTint: '#5cb4c2' },
      };
    }

    case 'manica': {
      // Roman lorica segmentata: 3 stepped horizontal chest bands + layered 3-lame pauldrons + gorget (clear of chest mesh)
      const chest = buildLoftGeo([
        { y: 0.12, rx: 0.184, rz: 0.138 },
        { y: 0.24, rx: 0.214, rz: 0.154 },
        { y: 0.38, rx: 0.236, rz: 0.166 },
        { y: 0.48, rx: 0.228, rz: 0.146 },
      ], 8);
      const lameRing = cyl(0.244, 0.232, 0.044, 8);
      const gorget = cyl(0.105, 0.138, 0.068, 8);
      const clasp = box(0.09, 0.048, 0.33);
      const pParts: PartSpec[] = [
        { geo: chest, topColor: '#eef5ff', botColor: '#5c6a94' },
        ...buildLayeredPauldron(1, 1.05),
        ...buildLayeredPauldron(-1, 0.85),
      ];
      const plateGeo = mergeColoredParts(pParts);
      const trimGeo = mergeColoredParts([
        { geo: gorget, y: 0.515, sz: 0.78, topColor: '#fff4c4', botColor: '#8d5d1a' },
        { geo: lameRing, y: 0.22, sz: 0.72, topColor: '#ffe9a8', botColor: '#8d5d1a' },
        { geo: lameRing, y: 0.34, sz: 0.72, topColor: '#ffe9a8', botColor: '#8d5d1a' },
        { geo: clasp, y: 0.45, rz: 0, topColor: '#fff4c4', botColor: '#8d5d1a' },
      ]);
      const comb = mergeColoredParts([{ geo: plateGeo }, { geo: trimGeo }]);
      const outlineGeo = buildSmoothNormalOutlineGeo(comb);
      comb.dispose(); chest.dispose(); lameRing.dispose(); gorget.dispose(); clasp.dispose();
      return {
        visual,
        plateGeo,
        trimGeo,
        coreGeo: null,
        outlineGeo,
        theme: { plateTex: 'armor_plate', matcap: 'steel', plateTint: '#b4bfd6', trimMatcap: 'gold', trimTint: '#dfb76a', accentTint: '#5cb4c2' },
      };
    }

    case 'spiked': {
      // Heavy obsidian-and-iron brutalizer carapace: huge hex shoulder bunkers + flanged spikes + core sternum slab
      const chestSlab = buildLoftGeo([
        { y: 0.10, rx: 0.192, rz: 0.142 },
        { y: 0.26, rx: 0.224, rz: 0.160 },
        { y: 0.44, rx: 0.244, rz: 0.172 },
        { y: 0.50, rx: 0.232, rz: 0.150 },
      ], 6);
      const bunker = cyl(0.155, 0.185, 0.18, 6);
      const spike = cone(0.068, 0.25, 4);
      const bracket = box(0.20, 0.06, 0.28);
      const gorget = cyl(0.12, 0.16, 0.08, 6);
      const coreVent = new THREE.OctahedronGeometry(0.068, 0);

      const plateGeo = mergeColoredParts([
        { geo: chestSlab, topColor: '#cad4f2', botColor: '#3c4362' },
        { geo: bunker, x: 0.275, y: 0.50, rz: -0.35, topColor: '#dce6ff', botColor: '#3f4769' },
        { geo: bunker, x: -0.275, y: 0.50, rz: 0.35, topColor: '#dce6ff', botColor: '#3f4769' },
      ]);
      const trimGeo = mergeColoredParts([
        { geo: gorget, y: 0.525, sz: 0.80, topColor: '#ffe79e', botColor: '#7a4f16' },
        { geo: bracket, x: 0.28, y: 0.52, rz: -0.35, topColor: '#fff0be', botColor: '#7a4f16' },
        { geo: bracket, x: -0.28, y: 0.52, rz: 0.35, topColor: '#fff0be', botColor: '#7a4f16' },
        { geo: spike, x: 0.34, y: 0.68, rz: -0.38, topColor: '#ff9ce8', botColor: '#4e2466' },
        { geo: spike, x: -0.34, y: 0.68, rz: 0.38, topColor: '#ff9ce8', botColor: '#4e2466' },
        { geo: spike, x: 0.38, y: 0.54, rz: -1.15, topColor: '#ff9ce8', botColor: '#4e2466' },
        { geo: spike, x: -0.38, y: 0.54, rz: 1.15, topColor: '#ff9ce8', botColor: '#4e2466' },
      ]);
      const coreGeo = mergeColoredParts([
        { geo: coreVent, y: 0.34, z: 0.145, color: '#ffffff' },
      ]);
      const comb = mergeColoredParts([{ geo: plateGeo }, { geo: trimGeo }]);
      const outlineGeo = buildSmoothNormalOutlineGeo(comb);
      comb.dispose(); chestSlab.dispose(); bunker.dispose(); spike.dispose(); bracket.dispose(); gorget.dispose(); coreVent.dispose();
      return {
        visual,
        plateGeo,
        trimGeo,
        coreGeo,
        outlineGeo,
        theme: { plateTex: 'armor_plate', matcap: 'obsidian', plateTint: '#687394', trimMatcap: 'gold', trimTint: '#dfb76a', accentTint: '#b83c48' },
      };
    }

    case 'cuirass':
    default: {
      // Sovereign Roman musculata cuirass: sculpted chestplate + eagle-wing Bus-Gold pauldrons + tassets + chest jewel
      const torsoShell = buildLoftGeo([
        { y: 0.12, rx: 0.184, rz: 0.136 },
        { y: 0.25, rx: 0.214, rz: 0.152, sculpt: (_, c) => ({ dz: c > 0.5 ? 0.018 : 0 }) },
        { y: 0.39, rx: 0.236, rz: 0.164, sculpt: (_, c) => ({ dz: c > 0.45 ? 0.024 : 0 }) },
        { y: 0.49, rx: 0.226, rz: 0.144 },
      ], 8);
      const wing = box(0.15, 0.048, 0.21);
      const gorget = cyl(0.112, 0.152, 0.085, 8);
      const pecRidge = box(0.24, 0.042, 0.048);
      const tasset = box(0.11, 0.14, 0.036);
      const jewel = new THREE.OctahedronGeometry(0.056, 0);

      const plateGeo = mergeColoredParts([
        { geo: torsoShell, topColor: '#fff6d4', botColor: '#8d5d1a' },
        ...buildLayeredPauldron(1, 1.12),
        ...buildLayeredPauldron(-1, 1.12),
      ]);
      const trimGeo = mergeColoredParts([
        { geo: gorget, y: 0.525, sz: 0.78, topColor: '#fffbe6', botColor: '#a36b18' },
        { geo: wing, x: 0.245, y: 0.535, rz: -0.34, topColor: '#fffbe6', botColor: '#a36b18' },
        { geo: wing, x: -0.245, y: 0.535, rz: 0.34, topColor: '#fffbe6', botColor: '#a36b18' },
        { geo: pecRidge, y: 0.39, z: 0.145, topColor: '#fffbe6', botColor: '#9c681c' },
        { geo: tasset, x: 0.10, y: 0.06, z: 0.115, rx: -0.18, topColor: '#fff4c4', botColor: '#8d5d1a' },
        { geo: tasset, x: -0.10, y: 0.06, z: 0.115, rx: -0.18, topColor: '#fff4c4', botColor: '#8d5d1a' },
      ]);
      const coreGeo = mergeColoredParts([
        { geo: jewel, y: 0.39, z: 0.172, color: '#ffffff' },
      ]);
      const comb = mergeColoredParts([{ geo: plateGeo }, { geo: trimGeo }]);
      const outlineGeo = buildSmoothNormalOutlineGeo(comb);
      comb.dispose(); torsoShell.dispose(); wing.dispose(); gorget.dispose(); pecRidge.dispose(); tasset.dispose(); jewel.dispose();
      return {
        visual,
        plateGeo,
        trimGeo,
        coreGeo,
        outlineGeo,
        theme: { plateTex: 'armor_plate', matcap: 'gold', plateTint: '#dfb76a', trimMatcap: 'gold', trimTint: '#ecd08c', accentTint: '#5cb4c2' },
      };
    }
  }
}

const helmCache = new Map<HelmVisual, HelmModelBundle>();
const bodyCache = new Map<BodyVisual, BodyArmorModelBundle>();
let limbCache: LimbArmorGeos | null = null;

export function getHelmModel(visual: HelmVisual): HelmModelBundle {
  const key = visual === 'none' ? 'leather' : visual;
  let b = helmCache.get(key);
  if (!b) {
    b = buildHelmBundle(key);
    helmCache.set(key, b);
  }
  return b;
}

export function getBodyArmorModel(visual: BodyVisual): BodyArmorModelBundle {
  let b = bodyCache.get(visual);
  if (!b) {
    b = buildBodyArmorBundle(visual);
    bodyCache.set(visual, b);
  }
  return b;
}

export function getLimbArmorGeos(): LimbArmorGeos {
  if (limbCache) return limbCache;
  const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
  const cyl = (rt: number, rb: number, h: number, s = 6) => new THREE.CylinderGeometry(rt, rb, h, s);

  const kneeCouter = cyl(0.056, 0.052, 0.088, 6);
  const shinPlate = box(0.082, 0.28, 0.036);
  const shinRidge = box(0.032, 0.29, 0.044);
  const kneeGreaveGeo = mergeColoredParts([
    { geo: kneeCouter, y: 0.015, z: 0.058, rx: Math.PI / 2, topColor: '#fff4c4', botColor: '#8d5d1a' },
    { geo: shinPlate, y: -0.18, z: 0.058, topColor: '#eef5ff', botColor: '#5c6a94' },
    { geo: shinRidge, y: -0.18, z: 0.068, topColor: '#fff4c4', botColor: '#9c681c' },
  ]);

  const vamMain = cyl(0.066, 0.054, 0.16, 6);
  const vamFin = box(0.024, 0.17, 0.038);
  const vambraceGeo = mergeColoredParts([
    { geo: vamMain, y: -0.17, z: 0.008, topColor: '#eef5ff', botColor: '#5c6a94' },
    { geo: vamFin, y: -0.17, z: -0.056, topColor: '#fff4c4', botColor: '#9c681c' },
  ]);

  const clasp = cyl(0.044, 0.044, 0.032, 6);
  const bar = box(0.32, 0.032, 0.048);
  const capeClaspGeo = mergeColoredParts([
    { geo: bar, y: 0.55, z: -0.09, topColor: '#fff4c4', botColor: '#8d5d1a' },
    { geo: clasp, x: 0.14, y: 0.555, z: -0.085, rx: Math.PI / 2, topColor: '#fffbe6', botColor: '#a36b18' },
    { geo: clasp, x: -0.14, y: 0.555, z: -0.085, rx: Math.PI / 2, topColor: '#fffbe6', botColor: '#a36b18' },
  ]);

  // Swallowtail mantle tail segment (double-triangle notched banner bottom)
  const mantleTailGeo = new THREE.BufferGeometry();
  const verts = new Float32Array([
    -0.23, 0, 0,   0.23, 0, 0,   0.0, -0.22, -0.02,
    -0.23, 0, 0,   0.0, -0.22, -0.02,   -0.28, -0.40, -0.04,
    0.23, 0, 0,   0.28, -0.40, -0.04,   0.0, -0.22, -0.02,
  ]);
  const uvs = new Float32Array([
    0, 0.34, 1, 0.34, 0.5, 0.15,
    0, 0.34, 0.5, 0.15, 0, 0,
    1, 0.34, 1, 0, 0.5, 0.15,
  ]);
  mantleTailGeo.setAttribute('position', new THREE.BufferAttribute(verts, 3));
  mantleTailGeo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  mantleTailGeo.computeVertexNormals();

  kneeCouter.dispose(); shinPlate.dispose(); shinRidge.dispose();
  vamMain.dispose(); vamFin.dispose(); clasp.dispose(); bar.dispose();

  limbCache = {
    kneeGreaveGeo,
    kneeGreaveOutline: buildSmoothNormalOutlineGeo(kneeGreaveGeo),
    vambraceGeo,
    vambraceOutline: buildSmoothNormalOutlineGeo(vambraceGeo),
    capeClaspGeo,
    capeClaspOutline: buildSmoothNormalOutlineGeo(capeClaspGeo),
    mantleTailGeo,
  };
  return limbCache;
}

export function getArmorGeometryStats(): { helmCount: number; bodyCount: number; totalTriangles: number } {
  let totalVerts = 0;
  for (const hv of ['leather', 'horned', 'galea', 'cage', 'corinthian'] as HelmVisual[]) {
    const h = getHelmModel(hv);
    totalVerts += h.plateGeo.getAttribute('position').count + h.trimGeo.getAttribute('position').count;
    if (h.crestGeo) totalVerts += h.crestGeo.getAttribute('position').count;
  }
  for (const bv of ['tunic', 'galerus', 'manica', 'spiked', 'cuirass'] as BodyVisual[]) {
    const b = getBodyArmorModel(bv);
    totalVerts += b.plateGeo.getAttribute('position').count + b.trimGeo.getAttribute('position').count;
  }
  return {
    helmCount: helmCache.size,
    bodyCount: bodyCache.size,
    totalTriangles: Math.round(totalVerts / 3),
  };
}
