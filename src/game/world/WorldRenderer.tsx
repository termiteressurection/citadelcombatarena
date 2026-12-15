import { useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import SpriteText from '../art/SpriteText';
import { CITY_CURVE_RADIUS, curveDrop, makeCurvedBasicMaterial } from '../art/curvature';
import { cloneTex, getPs1Texture, makePs1Material } from '../art/ps1Textures';
import { Gladiator } from '../Gladiator';
import { gearFromStyle } from '../rpg/items';
import { useGame } from '../store';
import { BiomeWeather } from './BiomeWeather';
import { DERELICT_BOSSES, type DerelictBossDef } from './derelictBosses';
import { MemoryWoodsAndFlora } from './MemoryWoods';
import { biomeAt, CAPITALS, type BiomeId } from './universe';

const BIOME_GRID_COLORS: Record<BiomeId, { color: string; emissive: string }> = {
  metropolis: { color: '#929cb2', emissive: '#343b50' },
  bazaar: { color: '#c6af90', emissive: '#3f342b' },
  vault: { color: '#9692b4', emissive: '#35324a' },
  frontier: { color: '#b88688', emissive: '#402c30' },
  kernel: { color: '#c4b892', emissive: '#3e382b' },
};

/** Endless R=200 curved basalt courtyard grid & abyss void that steps beneath the rider. */
export function InfiniteCurvedFloor({ playerPos }: { playerPos: React.MutableRefObject<THREE.Vector3> }) {
  const gridRef = useRef<THREE.Mesh>(null!);
  const abyssRef = useRef<THREE.Mesh>(null!);
  const tmpCol = useMemo(() => new THREE.Color(), []);
  const tmpEmi = useMemo(() => new THREE.Color(), []);

  const mats = useMemo(() => ({
    grid: makePs1Material({
      color: '#929cb2',
      map: cloneTex(getPs1Texture('grid'), 95, 95),
      emissive: '#343b50',
      emissiveIntensity: 0.24,
    }),
    abyss: new THREE.MeshBasicMaterial({ color: '#424b66', fog: false }),
  }), []);

  useFrame((_, delta) => {
    const px = playerPos.current.x;
    const pz = playerPos.current.z;
    const sx = Math.round(px / 20) * 20;
    const sz = Math.round(pz / 20) * 20;
    if (gridRef.current) gridRef.current.position.set(sx, -0.02, sz);
    if (abyssRef.current) abyssRef.current.position.set(px, -68, pz);

    const b = biomeAt(px, pz);
    const pal = BIOME_GRID_COLORS[b];
    tmpCol.set(pal.color);
    tmpEmi.set(pal.emissive);
    const k = Math.min(1, delta * 3.5);
    mats.grid.color.lerp(tmpCol, k);
    mats.grid.emissive.lerp(tmpEmi, k);
  });

  return (
    <group>
      <mesh ref={abyssRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, -68, 0]} material={mats.abyss} frustumCulled={false}>
        <circleGeometry args={[560, 24]} />
      </mesh>
      <mesh ref={gridRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]} material={mats.grid} receiveShadow frustumCulled={false}>
        <planeGeometry args={[380, 380, 76, 76]} />
      </mesh>
    </group>
  );
}

/** Towering Hard-Light Sky Beacon pointing always back to Cache City's Purge Grid Colosseum. */
export function NearestColosseumBeacon({ playerPos }: { playerPos: React.MutableRefObject<THREE.Vector3> }) {
  const rootRef = useRef<THREE.Group>(null!);
  const ring1 = useRef<THREE.Mesh>(null!);
  const ring2 = useRef<THREE.Mesh>(null!);
  const ring3 = useRef<THREE.Mesh>(null!);
  const colosseum = CAPITALS[0].colosseum!;

  const mats = useMemo(() => ({
    core: new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.78, fog: false, depthWrite: false }),
    aura: new THREE.MeshBasicMaterial({
      color: colosseum.color,
      transparent: true,
      opacity: 0.34,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      fog: false,
      depthWrite: false,
    }),
    ring: new THREE.MeshBasicMaterial({ color: colosseum.color, transparent: true, opacity: 0.85, side: THREE.DoubleSide, fog: false }),
  }), [colosseum.color]);

  useFrame(({ clock }) => {
    const px = playerPos.current.x;
    const pz = playerPos.current.z;
    const dx = colosseum.x - px;
    const dz = colosseum.z - pz;
    const dist = Math.hypot(dx, dz);

    if (rootRef.current) {
      const horizonRim = 165;
      if (dist <= horizonRim) {
        const drop = curveDrop(dx, dz, CITY_CURVE_RADIUS);
        rootRef.current.position.set(colosseum.x, -drop, colosseum.z);
        rootRef.current.scale.set(1, 1, 1);
      } else {
        const inv = 1 / (dist || 1);
        const bx = px + dx * inv * horizonRim;
        const bz = pz + dz * inv * horizonRim;
        const rimDrop = curveDrop(horizonRim, 0, CITY_CURVE_RADIUS);
        rootRef.current.position.set(bx, -rimDrop - 20, bz);
        rootRef.current.scale.set(1.45, 1.35, 1.45);
      }
    }

    const t = clock.elapsedTime;
    if (ring1.current) {
      ring1.current.rotation.z = t * 1.1;
      ring1.current.position.y = 26 + ((t * 14) % 145);
    }
    if (ring2.current) {
      ring2.current.rotation.z = -t * 0.9;
      ring2.current.position.y = 26 + (((t * 14) + 52) % 145);
    }
    if (ring3.current) {
      ring3.current.rotation.z = t * 0.7;
      ring3.current.position.y = 26 + (((t * 14) + 104) % 145);
    }
  });

  return (
    <group ref={rootRef}>
      <mesh position={[0, 125, 0]} material={mats.core} frustumCulled={false}>
        <cylinderGeometry args={[0.38, 0.75, 250, 6, 1, true]} />
      </mesh>
      <mesh position={[0, 125, 0]} material={mats.aura} frustumCulled={false}>
        <cylinderGeometry args={[1.6, 3.1, 250, 8, 1, true]} />
      </mesh>
      <mesh ref={ring1} position={[0, 40, 0]} rotation={[Math.PI / 2, 0, 0]} material={mats.ring} frustumCulled={false}>
        <ringGeometry args={[2.6, 3.6, 8]} />
      </mesh>
      <mesh ref={ring2} position={[0, 90, 0]} rotation={[Math.PI / 2, 0, 0]} material={mats.ring} frustumCulled={false}>
        <ringGeometry args={[3.2, 4.3, 8]} />
      </mesh>
      <mesh ref={ring3} position={[0, 140, 0]} rotation={[Math.PI / 2, 0, 0]} material={mats.ring} frustumCulled={false}>
        <ringGeometry args={[2.2, 3.1, 8]} />
      </mesh>
    </group>
  );
}

function WildBossShrine({ boss, defeated }: { boss: DerelictBossDef; defeated: boolean }) {
  const gear = useMemo(() => gearFromStyle(boss.style), [boss.style]);
  const ringMat = useMemo(
    () => makeCurvedBasicMaterial({ color: defeated ? '#4dffa0' : boss.color, transparent: true, opacity: 0.72, side: THREE.DoubleSide }),
    [boss.color, defeated],
  );
  const plinthMat = useMemo(
    () => makeCurvedBasicMaterial({ color: '#4c5574' }),
    [],
  );
  const figRef = useRef<THREE.Group>(null!);
  const beaconRef = useRef<THREE.Mesh>(null!);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (figRef.current) {
      figRef.current.rotation.y = t * 0.45;
    }
    if (beaconRef.current) {
      beaconRef.current.rotation.y = -t * 1.1;
      beaconRef.current.position.y = 4.6 + Math.sin(t * 2) * 0.25;
    }
  });

  return (
    <group position={[boss.x, 0, boss.z]}>
      <mesh position={[0, 0.12, 0]} material={plinthMat}>
        <cylinderGeometry args={[3.4, 3.8, 0.24, 8]} />
      </mesh>
      <mesh position={[0, 0.05, 0]} rotation={[-Math.PI / 2, 0, 0]} material={ringMat}>
        <ringGeometry args={[4.4, 4.9, 16]} />
      </mesh>
      <mesh position={[0, 28, 0]} material={ringMat}>
        <cylinderGeometry args={[0.16, 0.28, 56, 6, 1, true]} />
      </mesh>
      <mesh ref={beaconRef} position={[0, 4.6, 0]} material={ringMat}>
        <octahedronGeometry args={[0.42, 0]} />
      </mesh>
      {!defeated && (
        <group ref={figRef} position={[0, 0.25, 0]}>
          <Gladiator style={boss.style} gear={gear.visuals} color={boss.color} accent="#ffd866" scale={1.22} />
        </group>
      )}
      <SpriteText
        position={[0, 3.6, 0]}
        fontSize={0.32}
        hideWithin={3}
        fadeBeyond={38}
        maxWorldWidth={3.8}
        color={defeated ? '#4dffa0' : boss.color}
        outlineWidth={0.04}
        outlineColor="#282d42"
      >
        {defeated ? `${boss.name} [DEFEATED]` : `${boss.name}\n[ENTER] WILD BOSS DUEL`}
      </SpriteText>
    </group>
  );
}

/** Streams ONLY the Derelict Drive wilderness, Weather, Memory Echoes, and the 4 Roaming Wild Boss Shrines outside Cache City. */
export function StreamingSettlements({ playerPos }: { playerPos: React.MutableRefObject<THREE.Vector3> }) {
  const claimedEchoes = useGame((s) => s.claimedEchoes);
  const defeatedBosses = useGame((s) => s.defeatedWildBosses);
  const [visBossIds, setVisBossIds] = useState<string[]>([]);
  const tickRef = useRef(0);

  useFrame((_, delta) => {
    tickRef.current += delta;
    if (tickRef.current < 0.35) return;
    tickRef.current = 0;
    const px = playerPos.current.x;
    const pz = playerPos.current.z;
    const next = DERELICT_BOSSES
      .filter((b) => Math.hypot(b.x - px, b.z - pz) < 260)
      .map((b) => b.id);
    if (next.join(',') !== visBossIds.join(',')) setVisBossIds(next);
  });

  return (
    <group>
      <BiomeWeather playerPos={playerPos} />
      {DERELICT_BOSSES.filter((b) => visBossIds.includes(b.id)).map((b) => (
        <WildBossShrine key={b.id} boss={b} defeated={defeatedBosses.includes(b.id)} />
      ))}
      <MemoryWoodsAndFlora playerPos={playerPos} claimedEchoes={claimedEchoes} />
    </group>
  );
}
