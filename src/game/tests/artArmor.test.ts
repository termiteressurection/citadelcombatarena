import { describe, expect, it } from 'vitest';
import type * as THREE from 'three';
import type { BodyVisual, HelmVisual } from '../rpg/items';
import {
  getArmorGeometryStats,
  getBodyArmorModel,
  getHelmModel,
  getLimbArmorGeos,
} from '../art/armorModels';
import { getPs1Texture } from '../art/ps1Textures';

const HELM_VISUALS: HelmVisual[] = ['leather', 'horned', 'galea', 'cage', 'corinthian'];
const BODY_VISUALS: BodyVisual[] = ['tunic', 'galerus', 'manica', 'spiked', 'cuirass'];

function expectValidColoredGeo(geo: THREE.BufferGeometry, minVerts = 12) {
  const pos = geo.getAttribute('position');
  const norm = geo.getAttribute('normal');
  const col = geo.getAttribute('color');
  expect(pos).toBeDefined();
  expect(norm).toBeDefined();
  expect(col).toBeDefined();
  expect(pos.count).toBeGreaterThanOrEqual(minVerts);
  expect(norm.count).toBe(pos.count);
  expect(col.count).toBe(pos.count);
  for (let i = 0; i < pos.count; i++) {
    expect(Number.isFinite(pos.getX(i))).toBe(true);
    expect(Number.isFinite(pos.getY(i))).toBe(true);
    expect(Number.isFinite(pos.getZ(i))).toBe(true);
  }
}

function expectValidOutlineGeo(geo: THREE.BufferGeometry, minVerts = 12) {
  const pos = geo.getAttribute('position');
  const outNorm = geo.getAttribute('aOutlineNormal');
  expect(pos).toBeDefined();
  expect(outNorm).toBeDefined();
  expect(pos.count).toBeGreaterThanOrEqual(minVerts);
  expect(outNorm.count).toBe(pos.count);
}

function bboxSignature(geo: THREE.BufferGeometry): string {
  geo.computeBoundingBox();
  const bb = geo.boundingBox!;
  return `${Math.round((bb.max.x - bb.min.x) * 100)}x${Math.round((bb.max.y - bb.min.y) * 100)}x${Math.round((bb.max.z - bb.min.z) * 100)}`;
}

describe('Compiled Carapace armor & Silicon Rome art pipeline', () => {
  it('builds cached valid geometries for all 5 HelmVisual variants', () => {
    const dims = new Set<string>();
    for (const v of HELM_VISUALS) {
      const bundle = getHelmModel(v);
      expect(bundle.visual).toBe(v);
      expect(getHelmModel(v)).toBe(bundle);
      expectValidColoredGeo(bundle.plateGeo);
      expectValidColoredGeo(bundle.trimGeo);
      expectValidOutlineGeo(bundle.outlineGeo);
      dims.add(bboxSignature(bundle.plateGeo));
    }
    expect(dims.size).toBe(5);
  });

  it('builds distinct cached geometries for all 5 BodyVisual variants', () => {
    const dims = new Set<string>();
    for (const v of BODY_VISUALS) {
      const bundle = getBodyArmorModel(v);
      expect(bundle.visual).toBe(v);
      expect(getBodyArmorModel(v)).toBe(bundle);
      expectValidColoredGeo(bundle.plateGeo);
      expectValidColoredGeo(bundle.trimGeo);
      expectValidOutlineGeo(bundle.outlineGeo);
      dims.add(bboxSignature(bundle.plateGeo));
    }
    expect(dims.size).toBe(5);
    expect(bboxSignature(getBodyArmorModel('tunic').plateGeo)).not.toBe(
      bboxSignature(getBodyArmorModel('galerus').plateGeo),
    );
    expect(bboxSignature(getBodyArmorModel('galerus').plateGeo)).not.toBe(
      bboxSignature(getBodyArmorModel('cuirass').plateGeo),
    );
  });

  it('builds valid shared limb armor and swallowtail mantle geometries', () => {
    const limbs = getLimbArmorGeos();
    expect(getLimbArmorGeos()).toBe(limbs);
    expectValidColoredGeo(limbs.kneeGreaveGeo);
    expectValidOutlineGeo(limbs.kneeGreaveOutline);
    expectValidColoredGeo(limbs.vambraceGeo);
    expectValidOutlineGeo(limbs.vambraceOutline);
    expectValidColoredGeo(limbs.capeClaspGeo);
    expectValidOutlineGeo(limbs.capeClaspOutline);

    const mantlePos = limbs.mantleTailGeo.getAttribute('position');
    expect(mantlePos).toBeDefined();
    expect(mantlePos.count).toBeGreaterThanOrEqual(9);
  });

  it('keeps total cached armor geometry within the low-poly triangle budget', () => {
    const stats = getArmorGeometryStats();
    expect(stats.helmCount).toBe(5);
    expect(stats.bodyCount).toBe(5);
    expect(stats.totalTriangles).toBeGreaterThan(200);
    expect(stats.totalTriangles).toBeLessThan(12000);
  });

  it('keeps armor & Silicon-Marble procedural texture lookups Node-safe', () => {
    for (const kind of ['armor_plate', 'armor_leather', 'armor_cape', 'marble_silicon'] as const) {
      expect(getPs1Texture(kind)).toBeNull();
    }
  });
});
