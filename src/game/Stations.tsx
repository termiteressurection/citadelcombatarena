import { useMemo, useRef, type JSX } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import SpriteText from './art/SpriteText';
import { Brazier } from './art/Ps1Sky';
import { BodyArmorMesh, HelmMesh } from './art/ArmorMesh';
import { OffhandMesh, WeaponMesh } from './art/WeaponMesh';
import { makeCurvedBasicMaterial } from './art/curvature';
import { cloneTex, getPs1Texture, makePs1Material } from './art/ps1Textures';
import { makeRelicMaterial } from './art/relicMaterials';
import { STATIONS, type Station } from './world/layout';

interface StationMats {
  hull: THREE.Material;
  hullDark: THREE.MeshLambertMaterial;
  circuit: THREE.MeshLambertMaterial;
  conduit: THREE.MeshLambertMaterial;
  chrome: THREE.Material;
  holo: THREE.MeshLambertMaterial;
  banner: THREE.MeshLambertMaterial;
  grid: THREE.MeshLambertMaterial;
  gold: THREE.Material;
}

let cachedMats: StationMats | null = null;
function getMats(): StationMats {
  if (!cachedMats) {
    cachedMats = {
      hull: makeRelicMaterial({ color: '#e0e4ee', map: cloneTex(getPs1Texture('marble_silicon'), 2, 2), matcap: 'obsidian', matcapStrength: 0.30, emissive: '#30364c', emissiveIntensity: 0.26 }),
      hullDark: makePs1Material({ color: '#48506c', map: cloneTex(getPs1Texture('armor_plate'), 2, 2), emissive: '#282e42', emissiveIntensity: 0.22 }),
      circuit: makePs1Material({ color: '#6072a0', map: cloneTex(getPs1Texture('circuit'), 2, 2), emissive: '#2e4464', emissiveIntensity: 0.36 }),
      conduit: makePs1Material({ color: '#566284', map: cloneTex(getPs1Texture('armor_plate'), 2, 1), emissive: '#283652', emissiveIntensity: 0.30 }),
      chrome: makeRelicMaterial({ color: '#b8cae8', map: getPs1Texture('armor_plate'), matcap: 'steel', matcapStrength: 0.68, emissive: '#2c3854', emissiveIntensity: 0.22 }),
      holo: makePs1Material({ color: '#ffffff', map: getPs1Texture('holo'), emissive: '#ff4fd8', emissiveIntensity: 0.35 }),
      banner: makePs1Material({ color: '#ffffff', map: getPs1Texture('armor_cape'), side: THREE.DoubleSide, emissive: '#2d466e', emissiveIntensity: 0.35 }),
      grid: makePs1Material({ color: '#4a5c78', map: cloneTex(getPs1Texture('grid'), 4, 4), emissive: '#264458', emissiveIntensity: 0.30 }),
      gold: makeRelicMaterial({ color: '#ffd478', map: getPs1Texture('armor_plate'), matcap: 'gold', matcapStrength: 0.72, emissive: '#6e4a18', emissiveIntensity: 0.24 }),
    };
  }
  return cachedMats;
}

function NeonStrip({ position, args, color }: { position: [number, number, number]; args: [number, number, number]; color: string }) {
  const mat = useMemo(() => makeCurvedBasicMaterial({ color }), [color]);
  return (
    <mesh position={position} material={mat}>
      <boxGeometry args={args} />
    </mesh>
  );
}

export function Locker({ s }: { s: Station }) {
  const m = useMemo(getMats, []);
  return (
    <group>
      <mesh position={[0, 0.18, 0]} material={m.hullDark}><boxGeometry args={[3.8, 0.36, 2.6]} /></mesh>
      <mesh position={[0, 1.2, -0.3]} material={m.circuit}><boxGeometry args={[2.9, 1.8, 1.1]} /></mesh>
      <mesh position={[-1.4, 1.6, 0]} material={m.conduit}><boxGeometry args={[0.18, 2.6, 0.18]} /></mesh>
      <mesh position={[1.4, 1.6, 0]} material={m.conduit}><boxGeometry args={[0.18, 2.6, 0.18]} /></mesh>
      <mesh position={[0, 2.95, 0]} material={m.gold}><boxGeometry args={[3.3, 0.28, 1.4]} /></mesh>
      <group position={[-0.75, 1.55, 0.34]} rotation={[Math.PI / 2, 0, Math.PI / 2]}>
        <OffhandMesh offhandId="tower_scutum" visual="scutum" accentColor="#ffc95c" />
      </group>
      <group position={[0.68, 2.28, 0.32]} rotation={[0.06, -0.25, 0]}>
        <WeaponMesh weaponId="steel_gladius" accentColor="#3ff0ff" coreColor="#3ff0ff" weaponTier={3} />
      </group>
      <NeonStrip position={[0, 0.45, 0.55]} args={[1.1, 0.1, 0.5]} color={s.color} />
    </group>
  );
}

export function Smith({ s }: { s: Station }) {
  const m = useMemo(getMats, []);
  return (
    <group>
      <mesh position={[0, 0.16, 0]} material={m.hullDark}><boxGeometry args={[4.6, 0.32, 3.0]} /></mesh>
      <mesh position={[0, 0.65, -0.2]} material={m.hull}><boxGeometry args={[3.4, 0.75, 1.3]} /></mesh>
      {([[-1.95, -1.1], [1.95, -1.1], [-1.95, 1.1], [1.95, 1.1]] as const).map(([x, z], i) => (
        <mesh key={i} position={[x, 2.0, z]} material={m.conduit}><boxGeometry args={[0.2, 3.4, 0.2]} /></mesh>
      ))}
      <mesh position={[0, 3.9, 0]} rotation={[0, Math.PI / 4, 0]} material={m.circuit}><coneGeometry args={[3.4, 1.3, 4]} /></mesh>
      {/* Forged Iron Anvil + Glowing Heating Blade */}
      <mesh position={[-1.05, 0.56, 0.92]} material={m.chrome}><boxGeometry args={[0.78, 0.52, 0.48]} /></mesh>
      <group position={[-1.02, 0.92, 0.96]} rotation={[Math.PI / 2, 0.28, -0.85]}>
        <WeaponMesh weaponId="gilded_gladius" accentColor="#ffc95c" coreColor="#ffae33" weaponTier={4} staticHeat={0.85} />
      </group>
      <NeonStrip position={[0, 1.08, -0.15]} args={[2.6, 0.10, 0.45]} color={s.color} />
      {/* Sculpted Forged-Iron Weapon Rack Displaying Heroic Tiers */}
      <mesh position={[0.45, 2.02, -0.12]} material={m.hullDark}><boxGeometry args={[2.75, 0.14, 0.24]} /></mesh>
      <mesh position={[0.45, 1.24, -0.12]} material={m.hullDark}><boxGeometry args={[2.75, 0.12, 0.22]} /></mesh>
      <mesh position={[-0.86, 1.85, -0.12]} material={m.gold}><boxGeometry args={[0.14, 1.75, 0.24]} /></mesh>
      <mesh position={[1.76, 1.85, -0.12]} material={m.gold}><boxGeometry args={[0.14, 1.75, 0.24]} /></mesh>
      <group position={[-0.38, 2.48, 0.08]} rotation={[0.08, 0.24, -0.05]}>
        <WeaponMesh weaponId="obsidian_maul" accentColor="#ff4fd8" coreColor="#ff4fd8" weaponTier={4} />
      </group>
      <group position={[0.26, 2.38, 0.08]} rotation={[0.08, 0.18, 0.04]}>
        <WeaponMesh weaponId="gilded_gladius" accentColor="#ffc95c" coreColor="#ffc95c" weaponTier={4} />
      </group>
      <group position={[0.84, 2.46, 0.08]} rotation={[0.08, -0.18, 0.03]}>
        <WeaponMesh weaponId="crimson_sica" accentColor="#ff3b5c" coreColor="#ff3b5c" weaponTier={3} />
      </group>
      <group position={[1.38, 2.74, 0.08]} rotation={[0.08, -0.26, 0]}>
        <WeaponMesh weaponId="hunter_trident" accentColor="#4dffa0" coreColor="#4dffa0" weaponTier={3} />
      </group>
      <pointLight position={[0.35, 2.25, 1.35]} color="#ffbe73" intensity={11} distance={10} decay={1.4} />
      <Brazier position={[-1.5, 0, 1.2]} scale={0.72} color={s.color} light />
    </group>
  );
}

export function Armorer({ s }: { s: Station }) {
  const m = useMemo(getMats, []);
  return (
    <group>
      <mesh position={[0, 0.16, 0]} material={m.hull}><boxGeometry args={[4.6, 0.32, 3.0]} /></mesh>
      <mesh position={[0, 0.65, -0.2]} material={m.conduit}><boxGeometry args={[3.7, 0.78, 1.4]} /></mesh>
      {([-1.95, 1.95] as const).map((x) =>
        ([-1.1, 1.1] as const).map((z) => (
          <mesh key={`${x},${z}`} position={[x, 2.0, z]} material={m.hull}><cylinderGeometry args={[0.13, 0.16, 3.4, 8]} /></mesh>
        )),
      )}
      <mesh position={[0, 3.7, 0]} material={m.hullDark}><boxGeometry args={[4.6, 0.45, 2.8]} /></mesh>
      <mesh position={[0, 4.2, 0]} rotation={[0, Math.PI / 4, 0]} material={m.gold}><coneGeometry args={[3.1, 1.0, 4]} /></mesh>
      {/* Left mannequin: Praetorian Corinthian + Muscle Cuirass */}
      <group position={[-1.18, 1.04, 0.06]} rotation={[0, 0.18, 0]} scale={[1.22, 1.22, 1.22]}>
        <mesh position={[0, 0.38, 0]} material={m.hullDark}><cylinderGeometry args={[0.045, 0.065, 0.78, 6]} /></mesh>
        <mesh position={[0, 0.03, 0]} material={m.gold}><cylinderGeometry args={[0.18, 0.22, 0.06, 8]} /></mesh>
        <group position={[0, 0.12, 0]}>
          <BodyArmorMesh visual="cuirass" upgradeGlow={0.85} accentColor="#ffc95c" curved={false} />
        </group>
        <group position={[0, 0.68, 0]}>
          <HelmMesh visual="corinthian" upgradeGlow={0.85} accentColor="#ffc95c" gearColor="#ff3b5c" curved={false} />
        </group>
      </group>
      {/* Center mannequin: Murmillo Galea + Lorica Manica */}
      <group position={[-0.14, 1.04, 0.04]} rotation={[0, -0.06, 0]} scale={[1.18, 1.18, 1.18]}>
        <mesh position={[0, 0.38, 0]} material={m.hullDark}><cylinderGeometry args={[0.045, 0.065, 0.78, 6]} /></mesh>
        <mesh position={[0, 0.03, 0]} material={m.chrome}><cylinderGeometry args={[0.18, 0.22, 0.06, 8]} /></mesh>
        <group position={[0, 0.12, 0]}>
          <BodyArmorMesh visual="manica" upgradeGlow={0.45} accentColor="#3ff0ff" curved={false} />
        </group>
        <group position={[0, 0.68, 0]}>
          <HelmMesh visual="galea" upgradeGlow={0.45} accentColor="#3ff0ff" gearColor="#3ff0ff" curved={false} />
        </group>
      </group>
      <group position={[0.78, 1.72, 0.24]} rotation={[0, -Math.PI / 2, 0]}>
        <OffhandMesh offhandId="gilded_scutum" visual="scutum" accentColor="#ffc95c" curved={false} />
      </group>
      <group position={[1.40, 1.56, 0.28]} rotation={[Math.PI / 2, 0, -0.22]}>
        <OffhandMesh offhandId="bronze_buckler" visual="buckler" accentColor="#ffc95c" curved={false} />
      </group>
      <NeonStrip position={[0, 0.72, 0.52]} args={[1.4, 0.07, 0.14]} color={s.color} />
      <pointLight position={[0, 2.3, 0.7]} color={s.color} intensity={7} distance={12} decay={1.6} />
    </group>
  );
}

function Apothecary({ s }: { s: Station }) {
  const m = useMemo(getMats, []);
  const orbMat = useMemo(() => makeCurvedBasicMaterial({ color: s.color }), [s.color]);
  return (
    <group>
      <mesh position={[0, 0.16, 0]} material={m.hullDark}><boxGeometry args={[4.2, 0.32, 2.8]} /></mesh>
      <mesh position={[0, 0.68, 0]} material={m.circuit}><boxGeometry args={[3.4, 0.84, 1.4]} /></mesh>
      {([-1.6, 1.6] as const).map((x) => (
        <mesh key={x} position={[x, 1.95, -0.6]} material={m.conduit}><boxGeometry args={[0.18, 3.2, 0.18]} /></mesh>
      ))}
      <mesh position={[0, 3.5, 0]} rotation={[0.15, 0, 0]} material={m.holo}><boxGeometry args={[4.2, 0.32, 2.4]} /></mesh>
      {([-0.9, -0.45, 0] as const).map((x) => (
        <mesh key={x} position={[x, 1.32, 0.2]} material={orbMat}><octahedronGeometry args={[0.18, 0]} /></mesh>
      ))}
      <mesh position={[0.85, 1.24, 0.2]} material={m.gold}><cylinderGeometry args={[0.38, 0.3, 0.25, 6]} /></mesh>
      <pointLight position={[0, 2.0, 0.6]} color={s.color} intensity={8} distance={12} decay={1.6} />
    </group>
  );
}

function Wall({ s }: { s: Station }) {
  const m = useMemo(getMats, []);
  return (
    <group>
      <mesh position={[0, 0.18, 0]} material={m.hullDark}><boxGeometry args={[6.8, 0.36, 1.6]} /></mesh>
      <mesh position={[0, 2.05, 0]} material={m.circuit}><boxGeometry args={[5.6, 3.4, 0.44]} /></mesh>
      <mesh position={[-3.05, 2.05, 0]} material={m.conduit}><boxGeometry args={[0.6, 3.6, 0.65]} /></mesh>
      <mesh position={[3.05, 2.05, 0]} material={m.conduit}><boxGeometry args={[0.6, 3.6, 0.65]} /></mesh>
      <mesh position={[0, 3.95, 0]} material={m.gold}><boxGeometry args={[6.8, 0.35, 0.8]} /></mesh>
      <mesh position={[0, 4.45, 0]} rotation={[0, Math.PI / 4, 0]} material={m.hull}><coneGeometry args={[1.4, 0.7, 4]} /></mesh>
      <NeonStrip position={[0, 2.05, 0.25]} args={[4.8, 0.12, 0.05]} color={s.color} />
      <Brazier position={[-3.7, 0, 0.9]} scale={0.75} color={s.color} />
      <Brazier position={[3.7, 0, 0.9]} scale={0.75} color={s.color} />
    </group>
  );
}

function Gate({ s }: { s: Station }) {
  const m = useMemo(getMats, []);
  const ring = useRef<THREE.Mesh>(null!);
  const ringMat = useMemo(() => makeCurvedBasicMaterial({ color: s.color }), [s.color]);
  const portalMat = useMemo(
    () => makeCurvedBasicMaterial({ color: s.color, transparent: true, opacity: 0.24, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }),
    [s.color],
  );
  useFrame(({ clock }) => { if (ring.current) ring.current.rotation.z = clock.elapsedTime * 0.9; });
  return (
    <group>
      {([-2.6, 2.6] as const).map((x) => (
        <group key={x} position={[x, 0, 0]}>
          <mesh position={[0, 0.25, 0]} material={m.hullDark}><boxGeometry args={[1.7, 0.5, 1.7]} /></mesh>
          <mesh position={[0, 3.4, 0]} material={m.circuit}><boxGeometry args={[1.35, 6.4, 1.35]} /></mesh>
          <mesh position={[0, 6.65, 0]} material={m.gold}><boxGeometry args={[1.55, 0.32, 1.55]} /></mesh>
          <mesh position={[0, 3.6, 0.72]} material={m.banner}><boxGeometry args={[0.9, 2.8, 0.06]} /></mesh>
        </group>
      ))}
      <mesh position={[0, 7.1, 0]} material={m.hull}><boxGeometry args={[7.4, 0.95, 1.65]} /></mesh>
      <mesh position={[0, 7.8, 0]} material={m.gold}><boxGeometry args={[7.8, 0.34, 1.85]} /></mesh>
      <mesh position={[0, 8.35, 0]} rotation={[0, Math.PI / 4, 0]} material={m.holo}><coneGeometry args={[2.3, 0.95, 4]} /></mesh>
      <mesh ref={ring} position={[0, 3.3, 0]} material={ringMat}><torusGeometry args={[2.1, 0.11, 6, 20]} /></mesh>
      <mesh position={[0, 3.3, 0]} material={portalMat}><circleGeometry args={[2.05, 16]} /></mesh>
      <Brazier position={[-3.9, 0, 1.4]} scale={0.95} color={s.color} light />
      <Brazier position={[3.9, 0, 1.4]} scale={0.95} color={s.color} />
    </group>
  );
}

const BODY: Partial<Record<Station['id'], (p: { s: Station }) => JSX.Element>> = {
  locker: Locker,
  apothecary: Apothecary,
  smith: Smith,
  armorer: Armorer,
  wall: Wall,
  gate: Gate,
};

const DISPLAY_LABEL: Partial<Record<Station['id'], string>> = {
  smith: 'STACK FORGE',
  armorer: 'VAULT ARMORY',
  wall: 'PRISM ATELIER',
  locker: 'GEAR LOCKER',
  apothecary: 'RESTORE KIOSK',
  gate: 'PURGE ARENA GATE',
};

export function Stations() {
  const ringMats = useMemo(() => {
    const map = new Map<string, THREE.MeshBasicMaterial>();
    for (const s of STATIONS) map.set(s.id, makeCurvedBasicMaterial({ color: s.color, transparent: true, opacity: 0.42 }));
    return map;
  }, []);

  return (
    <group>
      {STATIONS.map((s) => {
        const Body = BODY[s.id];
        if (!Body) return null;
        const title = DISPLAY_LABEL[s.id] ?? s.label;
        return (
          <group key={s.id} position={[s.pos[0], 0, s.pos[1]]}>
            <Body s={s} />
            <mesh position={[0, 0.04, 0]} rotation={[-Math.PI / 2, 0, 0]} material={ringMats.get(s.id)}>
              <ringGeometry args={[3.9, 4.15, 16]} />
            </mesh>
            <SpriteText
              position={[0, s.id === 'gate' ? 9.0 : 5.0, 0]}
              fontSize={s.id === 'gate' ? 0.44 : 0.32}
              hideWithin={3.2}
              fadeBeyond={22}
              maxWorldWidth={3.4}
              color={s.color}
              outlineWidth={0.04}
              outlineColor="#282d42"
              letterSpacing={0.08}
            >
              {title}
            </SpriteText>
          </group>
        );
      })}
    </group>
  );
}
