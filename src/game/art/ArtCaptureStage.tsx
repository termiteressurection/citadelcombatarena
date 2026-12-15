import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { Gladiator, type GladiatorHandle } from '../Gladiator';
import { ArenaRing, ArenaStands, ARENA_THEME, WeaponPropView } from '../Arena';
import { Armorer, Smith } from '../Stations';
import { CorinthianColumn, DoricColumn, IonicColumn } from './ClassicalColumns';
import { LightCycle, type CycleRenderState } from './LightCycle';
import { Brazier, Ps1Sky } from './Ps1Sky';
import SpriteText from './SpriteText';
import { BodyArmorMesh, HelmMesh } from './ArmorMesh';
import { WeaponMesh } from './WeaponMesh';
import { setCurvature } from './curvature';
import { ImpactFlashes, ImpactPool, ShardPool, SlashPool, SlashRibbons } from '../arena/effects';
import { resolveLoadout, WEAPONS, type BodyVisual, type HelmVisual } from '../rpg/items';
import { STATIONS } from '../world/layout';
import type { ArenaWeaponProp } from '../arena/combat';

export type CaptureMode =
  | 'closeup'
  | 'gameplay'
  | 'midswing'
  | 'impact'
  | 'dropped'
  | 'armory'
  | 'lineup'
  | 'armor_closeup'
  | 'armor_gameplay'
  | 'armor_armorer'
  | 'bones_world'
  | 'armor_lineup'
  | 'face_front'
  | 'face_profile';

export function resolveCaptureMode(): CaptureMode | null {
  if (typeof window === 'undefined') return null;
  const raw = new URLSearchParams(window.location.search).get('capture');
  if (
    raw === 'closeup' || raw === 'gameplay' || raw === 'midswing' ||
    raw === 'impact' || raw === 'dropped' || raw === 'armory' || raw === 'lineup' ||
    raw === 'armor_closeup' || raw === 'armor_gameplay' || raw === 'armor_armorer' ||
    raw === 'bones_world' || raw === 'armor_lineup' ||
    raw === 'face_front' || raw === 'face_profile'
  ) {
    return raw;
  }
  return null;
}

const CAMERA_PRESETS: Record<CaptureMode, { pos: [number, number, number]; look: [number, number, number]; fov: number }> = {
  closeup: { pos: [0.55, 1.32, 1.92], look: [-0.24, 0.92, 0.14], fov: 54 },
  gameplay: { pos: [0, 3.85, 11.4], look: [0, 1.35, 0], fov: 66 },
  midswing: { pos: [0.22, 2.55, 5.45], look: [-0.15, 1.25, 0], fov: 60 },
  impact: { pos: [0.12, 2.35, 4.85], look: [0.0, 1.25, 0], fov: 58 },
  dropped: { pos: [0.0, 1.65, 3.05], look: [0.0, 0.35, 0.0], fov: 54 },
  armory: { pos: [0.45, 2.15, 3.65], look: [0.40, 1.80, -0.2], fov: 56 },
  lineup: { pos: [0.0, 1.85, 7.6], look: [0.0, 1.35, 0.0], fov: 52 },
  armor_closeup: { pos: [0.58, 1.66, 1.82], look: [0.0, 1.44, 0.0], fov: 48 },
  armor_gameplay: { pos: [0, 3.45, 9.8], look: [0, 1.38, 0], fov: 60 },
  armor_armorer: { pos: [0.15, 2.05, 3.85], look: [0.10, 1.72, -0.10], fov: 54 },
  bones_world: { pos: [0.0, 2.8, 9.2], look: [0.0, 2.3, -1.0], fov: 54 },
  armor_lineup: { pos: [0.0, 1.15, 7.6], look: [0.0, 0.85, 0.0], fov: 50 },
  face_front: { pos: [0.0, 1.75, 0.72], look: [0.0, 1.71, 0.02], fov: 38 },
  face_profile: { pos: [0.72, 1.75, 0.02], look: [0.0, 1.71, 0.02], fov: 38 },
};

const STANDS_STUB = { shake: 0, fighters: [{ comboStep: 0 }], phase: 'fight' };

export function ArtCaptureStage({ mode }: { mode: CaptureMode }) {
  const { camera, gl } = useThree();
  const theme = ARENA_THEME.cache_city;
  const preset = CAMERA_PRESETS[mode];

  const heroLeft = useRef<GladiatorHandle>(null!);
  const heroRight = useRef<GladiatorHandle>(null!);
  const shardMesh = useRef<THREE.InstancedMesh>(null!);
  const frameCount = useRef(0);
  const shardSeeded = useRef(false);

  const shards = useMemo(() => new ShardPool(), []);
  const slashes = useMemo(() => new SlashPool(), []);
  const impacts = useMemo(() => new ImpactPool(), []);

  useEffect(() => {
    setCurvature(0, 0, 0);
    if (camera instanceof THREE.PerspectiveCamera) {
      camera.fov = preset.fov;
      camera.updateProjectionMatrix();
    }
    camera.position.set(...preset.pos);
    camera.lookAt(...preset.look);
  }, [camera, preset]);

  const gears = useMemo(() => ({
    gildedPlayer: resolveLoadout({
      weaponId: 'gilded_gladius', offhandId: 'tower_scutum', helmId: 'corinthian_gold',
      bodyId: 'champion_cuirass', capeId: 'imperial_mantle', coreId: 'volt_arc',
    }, { gilded_gladius: 4 }),
    steelPlayer: resolveLoadout({
      weaponId: 'steel_gladius', offhandId: 'tower_scutum', helmId: 'murmillo_galea',
      bodyId: 'bronze_manica', capeId: 'legion_cloak', coreId: 'volt_arc',
    }, { steel_gladius: 3 }),
    maulFoe: resolveLoadout({
      weaponId: 'obsidian_maul', offhandId: 'none', helmId: 'iron_cage',
      bodyId: 'spiked_iron', capeId: 'none', coreId: 'corrupt_bleed',
    }, { obsidian_maul: 4 }),
    sicaPlayer: resolveLoadout({
      weaponId: 'crimson_sica', offhandId: 'none', helmId: 'horned_mask',
      bodyId: 'retiarius_galerus', capeId: 'tattered_scarf', coreId: 'volt_arc',
    }, { crimson_sica: 3 }),
  }), []);

  const droppedProps: ArenaWeaponProp[] = useMemo(() => [
    {
      id: 1, x: -0.78, y: 0.16, z: 0.14, vx: 0, vy: 0, vz: 0,
      yaw: 0.55, spin: 0, style: 'murmillo', gear: gears.gildedPlayer,
      color: '#ffc95c', ownerId: 0, flying: false,
    },
    {
      id: 2, x: 0.78, y: 0.16, z: -0.08, vx: 0, vy: 0, vz: 0,
      yaw: -0.72, spin: 0, style: 'executioner', gear: gears.maulFoe,
      color: '#ff4fd8', ownerId: 1, flying: false,
    },
  ], [gears]);

  const smithStation = useMemo(() => STATIONS.find((s) => s.id === 'smith') ?? STATIONS[0], []);
  const armorerStation = useMemo(() => STATIONS.find((s) => s.id === 'armorer') ?? STATIONS[0], []);
  const staticOrigin = useRef(new THREE.Vector3(0, 0, 0));
  const cycleStub = useRef<CycleRenderState>({ active: true, x: 0, z: 2.3, yaw: 0.72, lean: -0.14, speed: 22, turbo: false });

  useFrame((_, delta) => {
    frameCount.current++;
    camera.position.set(...preset.pos);
    camera.lookAt(...preset.look);

    if (heroLeft.current) {
      const p = heroLeft.current.pose;
      p.stance = (mode === 'face_front' || mode === 'face_profile') ? 0 : 1;
      if (mode === 'closeup' || mode === 'armor_closeup') {
        p.state = 'idle';
        p.atk = null;
        p.block = 0.25;
        p.coreColor = gears.gildedPlayer.coreColor;
        p.riposte = 0.2;
      } else if (mode === 'gameplay' || mode === 'armor_gameplay') {
        p.state = 'idle';
        p.atk = null;
        p.block = 0.35;
        p.coreColor = gears.steelPlayer.coreColor;
      } else if (mode === 'midswing') {
        p.state = 'strike';
        p.atk = 'heavy';
        p.motion = 'sweep';
        p.progress = 0.52;
        p.coreColor = gears.gildedPlayer.coreColor;
        p.weaponHeat = 0.75;
        const sl = slashes.slots[0];
        sl.active = true;
        sl.x = -1.1; sl.y = 1.28; sl.z = 0;
        sl.yaw = Math.PI / 2;
        sl.kind = 'heavy'; sl.style = 'murmillo'; sl.motion = 'sweep';
        sl.color.set('#3ff0ff');
        sl.life = 0.075; sl.max = 0.24;
      } else if (mode === 'impact') {
        p.state = 'strike';
        p.atk = 'heavy';
        p.motion = 'sweep';
        p.progress = 0.92;
        p.riposte = 1;
        p.coreColor = gears.gildedPlayer.coreColor;
        p.weaponHeat = 1.0;
        const sl = slashes.slots[0];
        sl.active = true;
        sl.x = -0.75; sl.y = 1.28; sl.z = 0;
        sl.yaw = Math.PI / 2;
        sl.kind = 'heavy'; sl.style = 'murmillo'; sl.motion = 'sweep';
        sl.color.set('#ffc95c');
        sl.life = 0.11; sl.max = 0.24;
        if (!shardSeeded.current) {
          shardSeeded.current = true;
          shards.burst(0.35, 1.32, 0.05, 36, 9.0, '#ffc95c', 1, 0);
        }
        const imp = impacts.slots[0];
        imp.active = true;
        imp.x = 0.28; imp.y = 1.30; imp.z = 0.08;
        imp.color.set('#ffc95c');
        imp.heavy = true;
        imp.life = 0.045;
        imp.max = 0.28;
        imp.decalLife = 0.08;
        imp.decalMax = 2.4;
        imp.rot = 0.42;
        if (shardMesh.current) shards.update(0.016, shardMesh.current);
      }
    }
    if (mode === 'midswing' && shardMesh.current) {
      shardMesh.current.count = 0;
    }

    if (heroRight.current) {
      const p = heroRight.current.pose;
      p.stance = 1;
      if (mode === 'gameplay' || mode === 'armor_gameplay') {
        p.state = 'idle';
        p.atk = null;
        p.coreColor = gears.maulFoe.coreColor;
      } else if (mode === 'midswing') {
        p.state = 'idle';
        p.block = 0.6;
        p.coreColor = gears.maulFoe.coreColor;
      } else if (mode === 'impact') {
        p.state = 'stagger';
        p.hurt = 0.9;
        p.hitReaction = 'chest_recoil';
        p.hitReactionT = 0.34;
        p.coreColor = gears.maulFoe.coreColor;
      }
    }

    if (frameCount.current === 2 || frameCount.current % 10 === 0) {
      const mem = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory;
      const metrics = {
        mode,
        frame: frameCount.current,
        geometries: gl.info.memory.geometries,
        textures: gl.info.memory.textures,
        triangles: gl.info.render.triangles,
        calls: gl.info.render.calls,
        heapMB: mem ? Math.round((mem.usedJSHeapSize / (1024 * 1024)) * 10) / 10 : null,
        dtMs: Math.round(delta * 10000) / 10,
      };
      (window as unknown as { __captureMetrics?: typeof metrics }).__captureMetrics = metrics;
      document.documentElement.setAttribute('data-capture-metrics', JSON.stringify(metrics));
    }
  });

  if (mode === 'lineup') {
    const row1 = WEAPONS.slice(0, 7);
    const row2 = WEAPONS.slice(7);
    return (
      <>
        <color attach="background" args={['#383e5c']} />
        <hemisphereLight args={['#dcd6fa', '#665b78', 1.55]} />
        <directionalLight position={[6, 12, 10]} intensity={2.1} color="#fff2dc" />
        <directionalLight position={[-8, 6, -6]} intensity={0.95} color="#58e4ff" />
        {[row1, row2].map((row, ri) =>
          row.map((w, ci) => {
            const x = (ci - (row.length - 1) / 2) * 1.24;
            const y = ri === 0 ? 3.05 : 0.72;
            const rotY = w.family === 'twinSica' ? 0.92 : 0.38;
            return (
              <group key={w.id} position={[x, y, 0]}>
                <group rotation={[0.10, rotY, -0.16]}>
                  <WeaponMesh
                    weaponId={w.id}
                    family={w.family}
                    accentColor={w.color}
                    weaponTier={3}
                    curved={false}
                  />
                </group>
                <SpriteText
                  position={[0, -1.82, 0.1]}
                  fontSize={0.21}
                  maxWorldWidth={1.16}
                  color={w.color}
                  hideWithin={0}
                  fadeBeyond={40}
                >
                  {w.name}
                </SpriteText>
              </group>
            );
          }),
        )}
      </>
    );
  }

  if (mode === 'armory' || mode === 'armor_armorer') {
    return (
      <>
        <color attach="background" args={['#3b4260']} />
        <fog attach="fog" args={['#4f4870', 22, 80]} />
        <hemisphereLight args={['#dcd6fa', '#6e5c56', 1.48]} />
        <directionalLight position={[10, 18, 12]} intensity={1.9} color="#ffe8c8" />
        <directionalLight position={[-10, 8, -8]} intensity={0.95} color="#8ee4ff" />
        <Ps1Sky mood="city_cycle" />
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
          <planeGeometry args={[28, 28]} />
          <meshLambertMaterial color="#586280" />
        </mesh>
        <group position={[0, 0, 0]}>
          {mode === 'armor_armorer' ? <Armorer s={armorerStation} /> : <Smith s={smithStation} />}
        </group>
      </>
    );
  }

  if (mode === 'bones_world') {
    return (
      <>
        <color attach="background" args={['#383e5c']} />
        <fog attach="fog" args={['#4f4870', 22, 82]} />
        <hemisphereLight args={['#dcd6fa', '#6e5c56', 1.5]} />
        <directionalLight position={[14, 24, 14]} intensity={2.0} color="#ffe8c8" />
        <directionalLight position={[-12, 10, -10]} intensity={0.95} color="#78e4ff" />
        <Ps1Sky mood="city_cycle" />
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
          <planeGeometry args={[36, 36]} />
          <meshLambertMaterial color="#586280" />
        </mesh>
        <DoricColumn position={[-4.2, 0, -2.5]} scale={0.62} playerPos={staticOrigin} />
        <IonicColumn position={[0.0, 0, -3.2]} scale={0.62} playerPos={staticOrigin} />
        <CorinthianColumn position={[4.2, 0, -2.5]} scale={0.62} playerPos={staticOrigin} />
        <Brazier position={[-2.2, 0, 0.2]} scale={0.9} color="#3ff0ff" light />
        <Brazier position={[2.2, 0, 0.2]} scale={0.9} color="#ffc95c" light />
        <LightCycle stateRef={cycleStub} color="#3ff0ff" />
      </>
    );
  }

  if (mode === 'armor_lineup') {
    const helms: Array<{ v: HelmVisual; name: string; color: string }> = [
      { v: 'leather', name: 'Leather Cap', color: '#e6b87d' },
      { v: 'horned', name: 'Horned Iron', color: '#ff6b6b' },
      { v: 'galea', name: 'Galea', color: '#3ff0ff' },
      { v: 'cage', name: 'Iron Cage', color: '#ff4fd8' },
      { v: 'corinthian', name: 'Corinthian', color: '#ffd866' },
    ];
    const bodies: Array<{ v: BodyVisual; name: string; color: string }> = [
      { v: 'tunic', name: 'Tunic', color: '#e6b87d' },
      { v: 'galerus', name: 'Galerus', color: '#ff6b6b' },
      { v: 'manica', name: 'Manica', color: '#3ff0ff' },
      { v: 'spiked', name: 'Spiked Plate', color: '#ff4fd8' },
      { v: 'cuirass', name: 'Cuirass', color: '#ffd866' },
    ];
    return (
      <>
        <color attach="background" args={['#383e5c']} />
        <hemisphereLight args={['#dcd6fa', '#665b78', 1.55]} />
        <directionalLight position={[6, 12, 10]} intensity={2.1} color="#fff2dc" />
        <directionalLight position={[-8, 6, -6]} intensity={0.95} color="#58e4ff" />
        {helms.map((h, i) => {
          const x = (i - 2) * 1.9;
          return (
            <group key={h.v} position={[x, 1.72, 0]}>
              <group scale={[2.25, 2.25, 2.25]} rotation={[0.14, 0.42, 0]}>
                <HelmMesh visual={h.v} accentColor={h.color} curved={false} />
              </group>
              <SpriteText
                position={[0, -0.34, 0.1]}
                fontSize={0.21}
                maxWorldWidth={1.6}
                color={h.color}
                hideWithin={0}
                fadeBeyond={40}
              >
                {h.name}
              </SpriteText>
            </group>
          );
        })}
        {bodies.map((b, i) => {
          const x = (i - 2) * 1.9;
          return (
            <group key={b.v} position={[x, -0.32, 0]}>
              <group scale={[1.85, 1.85, 1.85]} rotation={[0.12, 0.36, 0]}>
                <mesh position={[0, 0.30, 0]}>
                  <cylinderGeometry args={[0.142, 0.112, 0.46, 8]} />
                  <meshLambertMaterial color="#252c48" />
                </mesh>
                <BodyArmorMesh visual={b.v} accentColor={b.color} curved={false} />
              </group>
              <SpriteText
                position={[0, -0.42, 0.1]}
                fontSize={0.21}
                maxWorldWidth={1.6}
                color={b.color}
                hideWithin={0}
                fadeBeyond={40}
              >
                {b.name}
              </SpriteText>
            </group>
          );
        })}
      </>
    );
  }

  if (mode === 'face_front' || mode === 'face_profile') {
    return (
      <>
        <color attach="background" args={['#464e70']} />
        <hemisphereLight args={['#e4e0ff', '#7d6c64', 1.55]} />
        <directionalLight position={[1.4, 2.2, 2.0]} intensity={2.1} color="#fff0d8" />
        <directionalLight position={[-1.5, 1.8, -1.2]} intensity={1.15} color="#9ae2ff" />
        <Gladiator
          ref={heroLeft}
          color="#5a7bb8"
          accent="#ffc95c"
          visorColor="#3ff0ff"
          hairKind="crop"
          hairColor="#523b30"
          skinColor="#ecd0b4"
          civilian
        />
      </>
    );
  }

  return (
    <>
      <color attach="background" args={[theme.bg]} />
      <fog attach="fog" args={[theme.fog, 28, 86]} />
      <hemisphereLight args={[theme.hemi, '#8c766a', 1.52]} />
      <directionalLight position={[18, 30, 14]} intensity={2.05} color={theme.key} />
      <directionalLight position={[-18, 14, -20]} intensity={0.98} color={theme.fill} />
      <Ps1Sky mood="arena" />
      <ArenaRing />
      <ArenaStands w={STANDS_STUB} accentColor={theme.brazier} />

      {(mode === 'closeup' || mode === 'armor_closeup') && (
        <group position={[0, 0, 0]} rotation={[0, 0.35, 0]}>
          <Gladiator
            ref={heroLeft}
            gear={gears.gildedPlayer.visuals}
            color="#4a74b8"
            accent="#ffc95c"
            visorColor="#3ff0ff"
            trailColor="#3ff0ff"
            upgradeGlow={0.75}
            weaponTier={gears.gildedPlayer.weaponTier}
            scale={gears.gildedPlayer.scale}
          />
        </group>
      )}

      {(mode === 'gameplay' || mode === 'armor_gameplay') && (
        <>
          <group position={[-2.2, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
            <Gladiator
              ref={heroLeft}
              gear={gears.steelPlayer.visuals}
              color="#3ff0ff"
              accent="#ffc95c"
              upgradeGlow={0.5}
              weaponTier={gears.steelPlayer.weaponTier}
              scale={gears.steelPlayer.scale}
            />
          </group>
          <group position={[2.2, 0, 0]} rotation={[0, -Math.PI / 2, 0]}>
            <Gladiator
              ref={heroRight}
              gear={gears.maulFoe.visuals}
              color="#ff4fd8"
              accent="#e9e6ff"
              upgradeGlow={0.6}
              weaponTier={gears.maulFoe.weaponTier}
              scale={1.22}
            />
          </group>
        </>
      )}

      {(mode === 'midswing' || mode === 'impact') && (
        <>
          <group position={[mode === 'impact' ? -0.75 : -1.1, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
            <Gladiator
              ref={heroLeft}
              gear={gears.gildedPlayer.visuals}
              color="#3ff0ff"
              accent="#ffc95c"
              trailColor="#3ff0ff"
              upgradeGlow={0.75}
              weaponTier={gears.gildedPlayer.weaponTier}
              scale={gears.gildedPlayer.scale}
            />
          </group>
          <group position={[mode === 'impact' ? 0.85 : 1.35, 0, 0]} rotation={[0, -Math.PI / 2, 0]}>
            <Gladiator
              ref={heroRight}
              gear={gears.maulFoe.visuals}
              color="#ff4fd8"
              accent="#e9e6ff"
              upgradeGlow={0.6}
              weaponTier={gears.maulFoe.weaponTier}
              scale={1.2}
            />
          </group>
          <SlashRibbons pool={slashes} />
          <ImpactFlashes pool={impacts} />
          <instancedMesh ref={shardMesh} args={[undefined, undefined, ShardPool.CAP]} frustumCulled={false}>
            <octahedronGeometry args={[1, 0]} />
            <meshBasicMaterial color="#ffffff" />
          </instancedMesh>
        </>
      )}

      {mode === 'dropped' && (
        <>
          {droppedProps.map((pr) => <WeaponPropView key={pr.id} prop={pr} />)}
        </>
      )}
    </>
  );
}
