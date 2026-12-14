import { describe, expect, it } from 'vitest';
import { OFFHANDS, resolveLoadout, WEAPONS } from '../rpg/items';
import {
  getOffhandModel,
  getWeaponGeometryStats,
  getWeaponModel,
  resolveOffhandVisualId,
  resolveWeaponVisualId,
} from '../art/weaponModels';

describe('Relic Forge weapon & offhand art pipeline', () => {
  it('resolves distinct, valid sculpted bundles for all 14 weapons', () => {
    expect(WEAPONS).toHaveLength(14);
    const seen = new Set<string>();
    const sizes = new Set<string>();

    for (const w of WEAPONS) {
      const id = resolveWeaponVisualId(w.id, w.family);
      expect(id).toBe(w.id);
      const b = getWeaponModel(w.id, w.family);
      expect(b.id).toBe(w.id);
      expect(b.family).toBe(w.family);
      expect(seen.has(b.id)).toBe(false);
      seen.add(b.id);

      const pos = b.bladeGeo.getAttribute('position');
      const norm = b.bladeGeo.getAttribute('normal');
      const col = b.bladeGeo.getAttribute('color');
      const outPos = b.outlineGeo.getAttribute('position');
      const outNorm = b.outlineGeo.getAttribute('aOutlineNormal');

      expect(pos.count).toBeGreaterThan(12);
      expect(norm.count).toBe(pos.count);
      expect(col.count).toBe(pos.count);
      expect(outPos.count).toBeGreaterThan(12);
      expect(outNorm.count).toBe(outPos.count);

      for (let i = 0; i < pos.count; i++) {
        expect(Number.isFinite(pos.getX(i))).toBe(true);
        expect(Number.isFinite(pos.getY(i))).toBe(true);
        expect(Number.isFinite(pos.getZ(i))).toBe(true);
      }

      expect(b.coreAnchor).toHaveLength(3);
      expect(b.tipY).toBeLessThan(-0.8);

      b.bladeGeo.computeBoundingBox();
      const bb = b.bladeGeo.boundingBox!;
      const sig = `${Math.round((bb.max.x - bb.min.x) * 100)}x${Math.round((bb.max.y - bb.min.y) * 100)}x${Math.round((bb.max.z - bb.min.z) * 100)}:${b.theme.bladeTex}`;
      sizes.add(sig);
    }

    expect(sizes.size).toBe(14);
  });

  it('resolves valid sculpted bundles for all offhands', () => {
    for (const o of OFFHANDS) {
      const id = resolveOffhandVisualId(o.id, o.visual);
      const b = getOffhandModel(o.id, o.visual);
      expect(b.id).toBe(id);
      expect(b.bodyGeo.getAttribute('position').count).toBeGreaterThan(12);
      expect(b.trimGeo.getAttribute('position').count).toBeGreaterThan(12);
      expect(b.outlineGeo.getAttribute('aOutlineNormal').count).toBe(b.outlineGeo.getAttribute('position').count);
    }
  });

  it('propagates weaponId and offhandId through resolveLoadout', () => {
    for (const w of WEAPONS) {
      const resolved = resolveLoadout({
        weaponId: w.id,
        offhandId: 'gilded_scutum',
        helmId: 'corinthian_gold',
        bodyId: 'champion_cuirass',
        capeId: 'imperial_mantle',
        coreId: 'volt_arc',
      });
      expect(resolved.visuals.weaponId).toBe(w.id);
      expect(resolved.visuals.offhandId).toBe(w.twoHanded ? 'none' : 'gilded_scutum');
    }
  });

  it('keeps total weapon & offhand geometry triangle footprint compact', () => {
    const stats = getWeaponGeometryStats();
    expect(stats.weaponCount).toBe(14);
    expect(stats.offhandCount).toBe(5);
    expect(stats.totalTriangles).toBeGreaterThan(1000);
    expect(stats.totalTriangles).toBeLessThan(12000);
  });
});
