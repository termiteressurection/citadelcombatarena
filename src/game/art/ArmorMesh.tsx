import { forwardRef, useImperativeHandle, useMemo } from 'react';
import * as THREE from 'three';
import type { BodyVisual, HelmVisual } from '../rpg/items';
import { getPs1Texture } from './ps1Textures';
import { makeCurvedBasicMaterial } from './curvature';
import {
  makeInkOutlineMaterial,
  makeRelicMaterial,
  type RelicMaterialUniforms,
} from './relicMaterials';
import { getBodyArmorModel, getHelmModel } from './armorModels';

export interface ArmorDynamicState {
  heat: number;
  telegraph: number;
  parryReady: number;
  riposte: number;
  hurt: number;
  wireframe?: boolean;
}

export interface ArmorMeshHandle {
  setDynamicState: (state: ArmorDynamicState) => void;
}

export const HelmMesh = forwardRef<ArmorMeshHandle, {
  visual: HelmVisual;
  accentColor?: string;
  gearColor?: string;
  visorColor?: string;
  upgradeGlow?: number;
  ps1Snap?: boolean;
  curved?: boolean;
  outlineWidth?: number;
}>(function HelmMesh(
  {
    visual,
    accentColor = '#ffc95c',
    gearColor = '#ff4fd8',
    visorColor = '#3ff0ff',
    upgradeGlow = 0,
    ps1Snap = false,
    curved = true,
    outlineWidth = 0.0075,
  },
  ref,
) {
  const bundle = useMemo(() => (visual === 'none' ? null : getHelmModel(visual)), [visual]);

  const mats = useMemo(() => {
    if (!bundle) return null;
    const plateTex = getPs1Texture(bundle.theme.plateTex);
    const bronzeTex = getPs1Texture('bronze');
    const plate = makeRelicMaterial({
      color: bundle.theme.plateTint,
      map: plateTex,
      matcap: bundle.theme.matcap,
      matcapStrength: 0.68 + upgradeGlow * 0.14,
      emissive: '#2c324a',
      emissiveIntensity: 0.10 + upgradeGlow * 0.10,
      heatColor: accentColor,
      vertexColors: true,
      ps1Snap,
      curved,
    });
    const trim = makeRelicMaterial({
      color: bundle.theme.trimTint,
      map: bronzeTex,
      matcap: bundle.theme.trimMatcap,
      matcapStrength: 0.74,
      emissive: '#472d0a',
      emissiveIntensity: 0.10 + upgradeGlow * 0.10,
      heatColor: '#ffe082',
      vertexColors: true,
      ps1Snap,
      curved,
    });
    const crest = makeRelicMaterial({
      color: gearColor || bundle.theme.accentTint,
      map: getPs1Texture('armor_cape'),
      matcap: 'crimson',
      matcapStrength: 0.42,
      emissive: gearColor || bundle.theme.accentTint,
      emissiveIntensity: 0.24 + upgradeGlow * 0.2,
      vertexColors: true,
      ps1Snap,
      curved,
    });
    const visor = makeCurvedBasicMaterial({ color: visorColor || bundle.theme.accentTint });
    const outline = makeInkOutlineMaterial({ color: '#36334c', width: outlineWidth, ps1Snap, curved });

    return {
      plate,
      trim,
      crest,
      visor,
      outline,
      basePlate: new THREE.Color(bundle.theme.plateTint),
      baseTrim: new THREE.Color(bundle.theme.trimTint),
      baseCrest: new THREE.Color(gearColor || bundle.theme.accentTint),
      baseVisor: new THREE.Color(visorColor || bundle.theme.accentTint),
      warn: new THREE.Color('#ff4433'),
      gold: new THREE.Color('#ffd866'),
      white: new THREE.Color('#ffffff'),
      proto: new THREE.Color('#4dffa0'),
    };
  }, [bundle, accentColor, gearColor, visorColor, upgradeGlow, ps1Snap, curved, outlineWidth]);

  useImperativeHandle(ref, () => ({
    setDynamicState: ({ heat, telegraph, parryReady, riposte, hurt, wireframe }) => {
      if (!mats) return;
      const wf = Boolean(wireframe);
      mats.plate.wireframe = wf;
      mats.trim.wireframe = wf;
      mats.crest.wireframe = wf;
      mats.outline.visible = !wf;

      const pu = mats.plate.userData.relicUniforms as RelicMaterialUniforms | undefined;
      const tu = mats.trim.userData.relicUniforms as RelicMaterialUniforms | undefined;
      if (wf) {
        mats.plate.color.copy(mats.proto);
        mats.plate.emissive.copy(mats.proto);
        mats.plate.emissiveIntensity = 0.72;
        if (pu) pu.uEdgeHeat.value = 0;
        if (tu) tu.uEdgeHeat.value = 0;
        return;
      }

      const hi = Math.max(parryReady, riposte);
      mats.plate.color.copy(mats.basePlate).lerp(mats.warn, telegraph * 0.4).lerp(mats.gold, hi * 0.35).lerp(mats.white, hurt * 0.75);
      mats.plate.emissiveIntensity = Math.max(0.16 + upgradeGlow * 0.12, telegraph * 0.45, hurt * 0.65);
      mats.trim.color.copy(mats.baseTrim).lerp(mats.gold, hi * 0.5).lerp(mats.white, hurt * 0.6);
      mats.crest.color.copy(mats.baseCrest).lerp(mats.warn, telegraph * 0.4).lerp(mats.white, hurt * 0.5);
      mats.visor.color.copy(telegraph > 0.15 ? mats.warn : hi > 0.15 ? mats.gold : mats.baseVisor);
      if (pu) pu.uEdgeHeat.value = Math.max(heat, hurt * 0.7, hi * 0.45);
      if (tu) tu.uEdgeHeat.value = Math.max(heat * 0.5, hi * 0.5);
    },
  }), [mats, upgradeGlow]);

  if (!bundle || !mats) return null;

  return (
    <group>
      <mesh geometry={bundle.plateGeo} material={mats.plate} castShadow />
      <mesh geometry={bundle.trimGeo} material={mats.trim} castShadow />
      {bundle.crestGeo && <mesh geometry={bundle.crestGeo} material={mats.crest} castShadow />}
      {bundle.visorGeo && <mesh geometry={bundle.visorGeo} material={mats.visor} />}
      <mesh geometry={bundle.outlineGeo} material={mats.outline} />
    </group>
  );
});

export const BodyArmorMesh = forwardRef<ArmorMeshHandle, {
  visual: BodyVisual;
  accentColor?: string;
  gearColor?: string;
  upgradeGlow?: number;
  ps1Snap?: boolean;
  curved?: boolean;
  outlineWidth?: number;
}>(function BodyArmorMesh(
  {
    visual,
    accentColor = '#ffc95c',
    gearColor = '#3ff0ff',
    upgradeGlow = 0,
    ps1Snap = false,
    curved = true,
    outlineWidth = 0.0085,
  },
  ref,
) {
  const bundle = useMemo(() => getBodyArmorModel(visual), [visual]);

  const mats = useMemo(() => {
    const plateTex = getPs1Texture(bundle.theme.plateTex);
    const bronzeTex = getPs1Texture('bronze');
    const plate = makeRelicMaterial({
      color: bundle.theme.plateTint,
      map: plateTex,
      matcap: bundle.theme.matcap,
      matcapStrength: 0.70 + upgradeGlow * 0.14,
      emissive: '#2c324a',
      emissiveIntensity: 0.10 + upgradeGlow * 0.10,
      heatColor: accentColor,
      vertexColors: true,
      ps1Snap,
      curved,
    });
    const trim = makeRelicMaterial({
      color: bundle.theme.trimTint,
      map: bronzeTex,
      matcap: bundle.theme.trimMatcap,
      matcapStrength: 0.76,
      emissive: '#4d320c',
      emissiveIntensity: 0.10 + upgradeGlow * 0.10,
      heatColor: '#ffe082',
      vertexColors: true,
      ps1Snap,
      curved,
    });
    const core = makeCurvedBasicMaterial({ color: gearColor || bundle.theme.accentTint });
    const outline = makeInkOutlineMaterial({ color: '#36334c', width: outlineWidth, ps1Snap, curved });

    return {
      plate,
      trim,
      core,
      outline,
      basePlate: new THREE.Color(bundle.theme.plateTint),
      baseTrim: new THREE.Color(bundle.theme.trimTint),
      baseCore: new THREE.Color(gearColor || bundle.theme.accentTint),
      warn: new THREE.Color('#ff4433'),
      gold: new THREE.Color('#ffd866'),
      white: new THREE.Color('#ffffff'),
      proto: new THREE.Color('#4dffa0'),
    };
  }, [bundle, accentColor, gearColor, upgradeGlow, ps1Snap, curved, outlineWidth]);

  useImperativeHandle(ref, () => ({
    setDynamicState: ({ heat, telegraph, parryReady, riposte, hurt, wireframe }) => {
      const wf = Boolean(wireframe);
      mats.plate.wireframe = wf;
      mats.trim.wireframe = wf;
      mats.outline.visible = !wf;

      const pu = mats.plate.userData.relicUniforms as RelicMaterialUniforms | undefined;
      const tu = mats.trim.userData.relicUniforms as RelicMaterialUniforms | undefined;
      if (wf) {
        mats.plate.color.copy(mats.proto);
        mats.plate.emissive.copy(mats.proto);
        mats.plate.emissiveIntensity = 0.72;
        if (pu) pu.uEdgeHeat.value = 0;
        if (tu) tu.uEdgeHeat.value = 0;
        return;
      }

      const hi = Math.max(parryReady, riposte);
      mats.plate.color.copy(mats.basePlate).lerp(mats.warn, telegraph * 0.4).lerp(mats.gold, hi * 0.35).lerp(mats.white, hurt * 0.75);
      mats.plate.emissiveIntensity = Math.max(0.16 + upgradeGlow * 0.12, telegraph * 0.45, hurt * 0.65);
      mats.trim.color.copy(mats.baseTrim).lerp(mats.gold, hi * 0.5).lerp(mats.white, hurt * 0.6);
      mats.core.color.copy(telegraph > 0.15 ? mats.warn : hi > 0.15 ? mats.gold : mats.baseCore);
      if (pu) pu.uEdgeHeat.value = Math.max(heat, hurt * 0.7, hi * 0.45);
      if (tu) tu.uEdgeHeat.value = Math.max(heat * 0.5, hi * 0.5);
    },
  }), [mats, upgradeGlow]);

  return (
    <group>
      <mesh geometry={bundle.plateGeo} material={mats.plate} castShadow />
      <mesh geometry={bundle.trimGeo} material={mats.trim} castShadow />
      {bundle.coreGeo && <mesh geometry={bundle.coreGeo} material={mats.core} />}
      <mesh geometry={bundle.outlineGeo} material={mats.outline} />
    </group>
  );
});
