import { forwardRef, useImperativeHandle, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { OffhandVisual, WeaponFamily } from '../rpg/items';
import { getPs1Texture } from './ps1Textures';
import { makeCurvedBasicMaterial } from './curvature';
import {
  makeInkOutlineMaterial,
  makeRelicMaterial,
  RELIC_UNIFORMS,
  type RelicMaterialUniforms,
} from './relicMaterials';
import { getOffhandModel, getWeaponModel } from './weaponModels';

export interface WeaponDynamicState {
  heat: number;
  telegraph: number;
  riposte: number;
  coreColor?: string | null;
  wireframe?: boolean;
}

export interface WeaponMeshHandle {
  setDynamicState: (state: WeaponDynamicState) => void;
}

const PENNANT_GEO = (() => {
  const g = new THREE.BufferGeometry();
  const verts = new Float32Array([
    0, 0.04, 0,   0.28, -0.02, 0.01,   0.04, -0.14, 0,
    0.28, -0.02, 0.01,   0.42, -0.16, -0.02,   0.04, -0.14, 0,
  ]);
  const uvs = new Float32Array([0, 1, 0.6, 0.9, 0.1, 0, 0.6, 0.9, 1, 0.1, 0.1, 0]);
  g.setAttribute('position', new THREE.BufferAttribute(verts, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  g.computeVertexNormals();
  return g;
})();

export const WeaponMesh = forwardRef<WeaponMeshHandle, {
  weaponId?: string;
  family?: WeaponFamily;
  accentColor?: string;
  coreColor?: string | null;
  upgradeGlow?: number;
  weaponTier?: number;
  ps1Snap?: boolean;
  curved?: boolean;
  outlineWidth?: number;
  staticHeat?: number;
}>(function WeaponMesh(
  {
    weaponId,
    family,
    accentColor,
    coreColor = null,
    upgradeGlow = 0,
    weaponTier = 1,
    ps1Snap = false,
    curved = true,
    outlineWidth = 0.0095,
    staticHeat = 0,
  },
  ref,
) {
  const bundle = useMemo(() => getWeaponModel(weaponId, family), [weaponId, family]);
  const tierBoost = Math.max(upgradeGlow, Math.max(0, weaponTier - 1) / 4);
  const energyHex = coreColor || accentColor || bundle.theme.energyTint;

  const coreGemRef = useRef<THREE.Mesh>(null!);
  const pennantRef = useRef<THREE.Mesh>(null!);
  const arcRef = useRef<THREE.Mesh>(null!);

  const mats = useMemo(() => {
    const bladeTex = getPs1Texture(bundle.theme.bladeTex);
    const bronzeTex = getPs1Texture('bronze');
    const gripTex = getPs1Texture('weapon_grip');
    const blade = makeRelicMaterial({
      color: bundle.theme.bladeTint,
      map: bladeTex,
      matcap: bundle.theme.matcap,
      matcapStrength: 0.76 + tierBoost * 0.16,
      emissive: energyHex,
      emissiveIntensity: 0.04 + tierBoost * 0.14,
      heatColor: coreColor || '#ffae33',
      flowStrength: tierBoost > 0.25 ? 0.12 + tierBoost * 0.18 : 0.04,
      vertexColors: true,
      ps1Snap,
      curved,
    });
    const guard = makeRelicMaterial({
      color: bundle.theme.guardTint,
      map: bronzeTex,
      matcap: bundle.theme.guardMatcap,
      matcapStrength: 0.72,
      emissive: '#382208',
      emissiveIntensity: 0.06 + tierBoost * 0.08,
      heatColor: '#ffe082',
      vertexColors: true,
      ps1Snap,
      curved,
    });
    const grip = makeRelicMaterial({
      color: '#f5e8de',
      map: gripTex,
      matcap: 'steel',
      matcapStrength: 0.32,
      emissive: '#342b47',
      emissiveIntensity: 0.30,
      vertexColors: true,
      ps1Snap,
      curved,
    });
    const energy = makeCurvedBasicMaterial({
      color: energyHex,
      wireframe: Boolean(bundle.theme.wireframeCore),
    });
    const pennant = makeCurvedBasicMaterial({
      color: energyHex,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9,
    });
    const outline = makeInkOutlineMaterial({
      color: '#36334c',
      width: outlineWidth,
      ps1Snap,
      curved,
    });
    return {
      blade,
      guard,
      grip,
      energy,
      pennant,
      outline,
      baseBladeCol: new THREE.Color(bundle.theme.bladeTint),
      baseEnergyCol: new THREE.Color(energyHex),
      warnCol: new THREE.Color('#ff4433'),
      goldCol: new THREE.Color('#ffd866'),
      protoCol: new THREE.Color('#4dffa0'),
    };
  }, [bundle, energyHex, coreColor, tierBoost, ps1Snap, curved, outlineWidth]);

  useImperativeHandle(ref, () => ({
    setDynamicState: ({ heat, telegraph, riposte, coreColor: dynCore, wireframe }) => {
      const wf = Boolean(wireframe);
      mats.blade.wireframe = wf;
      mats.guard.wireframe = wf;
      mats.grip.wireframe = wf;

      const ru = mats.blade.userData.relicUniforms as RelicMaterialUniforms | undefined;
      const gu = mats.guard.userData.relicUniforms as RelicMaterialUniforms | undefined;
      if (wf) {
        mats.blade.color.copy(mats.protoCol);
        mats.blade.emissive.copy(mats.protoCol);
        mats.blade.emissiveIntensity = 0.75;
        if (ru) ru.uEdgeHeat.value = 0;
        return;
      }

      const activeEnergy = dynCore || energyHex;
      mats.baseEnergyCol.set(activeEnergy);
      mats.blade.color.copy(mats.baseBladeCol).lerp(mats.warnCol, telegraph * 0.45).lerp(mats.goldCol, riposte * 0.45);
      mats.blade.emissive.copy(telegraph > 0.1 ? mats.warnCol : riposte > 0.1 ? mats.goldCol : mats.baseEnergyCol);
      mats.blade.emissiveIntensity = Math.max(
        0.04 + tierBoost * 0.14 + telegraph * 0.45,
        riposte * 0.55,
      );
      if (ru) {
        ru.uEdgeHeat.value = Math.max(staticHeat, heat, riposte * 0.65);
        ru.uHeatColor.value.copy(riposte > 0.2 ? mats.goldCol : dynCore ? mats.baseEnergyCol : new THREE.Color('#ffae33'));
      }
      if (gu) {
        gu.uEdgeHeat.value = Math.max(staticHeat, heat) * 0.45;
      }
      mats.energy.color.copy(telegraph > 0.15 ? mats.warnCol : riposte > 0.15 ? mats.goldCol : mats.baseEnergyCol);
      mats.pennant.color.copy(mats.energy.color);
      if (coreGemRef.current) {
        coreGemRef.current.visible = Boolean(dynCore || coreColor || tierBoost > 0.2);
      }
    },
  }), [mats, energyHex, coreColor, tierBoost, staticHeat]);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    RELIC_UNIFORMS.uRelicTime.value = t;
    const ru = mats.blade.userData.relicUniforms as RelicMaterialUniforms | undefined;
    if (staticHeat > 0 && ru && ru.uEdgeHeat.value < staticHeat) {
      ru.uEdgeHeat.value = staticHeat;
    }
    if (coreGemRef.current && coreGemRef.current.visible) {
      coreGemRef.current.rotation.y = t * 4.2;
      const pulse = 0.92 + Math.sin(t * 7.5) * 0.14;
      coreGemRef.current.scale.setScalar(pulse);
    }
    if (pennantRef.current) {
      pennantRef.current.rotation.y = Math.sin(t * 9.5) * 0.34;
      pennantRef.current.rotation.z = Math.cos(t * 7.2) * 0.14;
    }
    if (arcRef.current) {
      const flicker = Math.sin(t * 38) * 0.5 + 0.5;
      arcRef.current.scale.set(1, 0.6 + flicker * 1.1, 0.6 + flicker * 1.1);
      arcRef.current.rotation.x = t * 18;
    }
  });

  const arcMid = useMemo(() => {
    if (!bundle.arcProngs) return null;
    const [a, b] = bundle.arcProngs;
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
    const len = Math.hypot(dx, dy, dz);
    return {
      pos: [(a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5, (a[2] + b[2]) * 0.5] as [number, number, number],
      len,
    };
  }, [bundle]);

  return (
    <group>
      <mesh geometry={bundle.bladeGeo} material={mats.blade} />
      <mesh geometry={bundle.guardGeo} material={mats.guard} />
      <mesh geometry={bundle.gripGeo} material={mats.grip} />
      {bundle.energyGeo && <mesh geometry={bundle.energyGeo} material={mats.energy} />}
      <mesh geometry={bundle.outlineGeo} material={mats.outline} />

      <mesh
        ref={coreGemRef}
        position={bundle.coreAnchor}
        visible={Boolean(coreColor || tierBoost > 0.2)}
        material={mats.energy}
      >
        <octahedronGeometry args={[0.048, 0]} />
      </mesh>

      {bundle.pennantAnchor && (
        <mesh
          ref={pennantRef}
          position={bundle.pennantAnchor}
          geometry={PENNANT_GEO}
          material={mats.pennant}
        />
      )}

      {arcMid && (
        <mesh
          ref={arcRef}
          position={arcMid.pos}
          rotation={[0, 0, Math.PI / 2]}
          material={mats.energy}
        >
          <cylinderGeometry args={[0.009, 0.009, arcMid.len, 4]} />
        </mesh>
      )}
    </group>
  );
});

export const OffhandMesh = forwardRef<{ setDynamicState: (opts: { telegraph: number; parryReady: number; hurt: number; wireframe?: boolean }) => void }, {
  offhandId?: string;
  visual: OffhandVisual;
  accentColor?: string;
  ps1Snap?: boolean;
  curved?: boolean;
  outlineWidth?: number;
}>(function OffhandMesh(
  {
    offhandId,
    visual,
    accentColor = '#ffc95c',
    ps1Snap = false,
    curved = true,
    outlineWidth = 0.0095,
  },
  ref,
) {
  const bundle = useMemo(() => getOffhandModel(offhandId, visual), [offhandId, visual]);

  const mats = useMemo(() => {
    const shieldTex = getPs1Texture('shield_boss');
    const bronzeTex = getPs1Texture('bronze');
    const body = visual === 'net'
      ? makeCurvedBasicMaterial({ color: '#4dffa0', wireframe: true, transparent: true, opacity: 0.88 })
      : makeRelicMaterial({
        color: bundle.bodyColor,
        map: shieldTex,
        matcap: bundle.matcap,
        matcapStrength: 0.65,
        emissive: '#1d2b4d',
        emissiveIntensity: 0.32,
        vertexColors: true,
        ps1Snap,
        curved,
      });
    const trim = makeRelicMaterial({
      color: accentColor || bundle.trimColor,
      map: bronzeTex,
      matcap: 'gold',
      matcapStrength: 0.72,
      emissive: '#6e4914',
      emissiveIntensity: 0.22,
      vertexColors: true,
      ps1Snap,
      curved,
    });
    const outline = makeInkOutlineMaterial({
      color: '#36334c',
      width: outlineWidth,
      ps1Snap,
      curved,
    });
    return {
      body,
      trim,
      outline,
      baseBody: new THREE.Color(bundle.bodyColor),
      baseTrim: new THREE.Color(accentColor || bundle.trimColor),
      gold: new THREE.Color('#ffd866'),
      warn: new THREE.Color('#ff4433'),
      white: new THREE.Color('#ffffff'),
    };
  }, [bundle, visual, accentColor, ps1Snap, curved, outlineWidth]);

  useImperativeHandle(ref, () => ({
    setDynamicState: ({ telegraph, parryReady, hurt, wireframe }) => {
      const wf = Boolean(wireframe);
      if (mats.body instanceof THREE.MeshLambertMaterial) {
        mats.body.wireframe = wf;
        mats.body.color.copy(mats.baseBody).lerp(mats.warn, telegraph * 0.4).lerp(mats.gold, parryReady * 0.55).lerp(mats.white, hurt * 0.7);
      }
      mats.trim.wireframe = wf;
      mats.trim.color.copy(mats.baseTrim).lerp(mats.gold, parryReady * 0.65).lerp(mats.white, hurt * 0.6);
      mats.trim.emissiveIntensity = Math.max(0.22, parryReady * 0.95);
    },
  }), [mats]);

  return (
    <group>
      <mesh geometry={bundle.bodyGeo} material={mats.body} />
      <mesh geometry={bundle.trimGeo} material={mats.trim} />
      {visual !== 'net' && <mesh geometry={bundle.outlineGeo} material={mats.outline} />}
    </group>
  );
});
