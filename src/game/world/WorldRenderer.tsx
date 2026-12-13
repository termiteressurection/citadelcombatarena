import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import SpriteText from '../art/SpriteText';
import { Brazier } from '../art/Ps1Sky';
import { CITY_CURVE_RADIUS, curveDrop, makeCurvedBasicMaterial } from '../art/curvature';
import { cloneTex, getPs1Texture, makePs1Material } from '../art/ps1Textures';
import { useGame } from '../store';
import { BiomeWeather } from './BiomeWeather';
import { CAPITAL_OUTER_R, CitySearchlights, DenseCityDistrict, SATELLITE_OUTER_R } from './CityArchitecture';
import { CityCrowds, CitySkyTraffic } from './CityCrowds';
import { MemoryWoodsAndFlora } from './MemoryWoods';
import {
  biomeAt, CAPITALS, HIGHWAY_SEGMENTS, isGhostVillage, nearestColosseum, SATELLITES, settlementBuildings,
  settlementTerminals, type BiomeId, type ColosseumDef, type HighwaySegment, type Settlement,
} from './universe';

const BIOME_GRID_COLORS: Record<BiomeId, { color: string; emissive: string }> = {
  metropolis: { color: '#568ca8', emissive: '#0a1c2e' },
  bazaar: { color: '#9c7b4a', emissive: '#26160a' },
  vault: { color: '#7c72ad', emissive: '#161236' },
  frontier: { color: '#9c4b59', emissive: '#290a10' },
  kernel: { color: '#a89962', emissive: '#26200c' },
};

/** Endless R=200 curved TRON grid & abyss void that steps invisibly beneath the rider. */
export function InfiniteCurvedFloor({ playerPos }: { playerPos: React.MutableRefObject<THREE.Vector3> }) {
  const gridRef = useRef<THREE.Mesh>(null!);
  const abyssRef = useRef<THREE.Mesh>(null!);
  const tmpCol = useMemo(() => new THREE.Color(), []);
  const tmpEmi = useMemo(() => new THREE.Color(), []);

  const mats = useMemo(() => ({
    grid: makePs1Material({
      color: '#568ca8',
      map: cloneTex(getPs1Texture('grid'), 95, 95),
      emissive: '#0a1c2e',
      emissiveIntensity: 0.22,
    }),
    abyss: new THREE.MeshBasicMaterial({ color: '#03030a', fog: false }),
  }), []);

  useFrame((_, delta) => {
    const px = playerPos.current.x;
    const pz = playerPos.current.z;
    // Snap by 20u (= exact multiple of 4u grid tile) so grid lines never swim or pop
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
      <mesh ref={gridRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]} material={mats.grid} frustumCulled={false}>
        <planeGeometry args={[380, 380, 76, 76]} />
      </mesh>
    </group>
  );
}

/** Towering Hard-Light Sky Beacon pointing to whichever Capital Colosseum is currently closest. */
export function NearestColosseumBeacon({ playerPos }: { playerPos: React.MutableRefObject<THREE.Vector3> }) {
  const rootRef = useRef<THREE.Group>(null!);
  const ring1 = useRef<THREE.Mesh>(null!);
  const ring2 = useRef<THREE.Mesh>(null!);
  const ring3 = useRef<THREE.Mesh>(null!);

  const mats = useMemo(() => ({
    core: new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.78, fog: false, depthWrite: false }),
    aura: new THREE.MeshBasicMaterial({
      color: '#ff4fd8',
      transparent: true,
      opacity: 0.34,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      fog: false,
      depthWrite: false,
    }),
    ring: new THREE.MeshBasicMaterial({ color: '#ff4fd8', transparent: true, opacity: 0.85, side: THREE.DoubleSide, fog: false }),
  }), []);

  useFrame(({ clock }) => {
    const px = playerPos.current.x;
    const pz = playerPos.current.z;
    const { colosseum, dist } = nearestColosseum(px, pz);
    const isSov = useGame.getState().restoreProtocolState === 'sovereign';
    const beaconCol = isSov ? '#ffd866' : colosseum.color;

    mats.aura.color.set(beaconCol);
    mats.ring.color.set(beaconCol);

    if (rootRef.current) {
      const dx = colosseum.x - px;
      const dz = colosseum.z - pz;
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

interface SharedMats {
  hull: THREE.MeshLambertMaterial;
  hullDark: THREE.MeshLambertMaterial;
  gold: THREE.MeshLambertMaterial;
  holo: THREE.MeshLambertMaterial;
  crystal: THREE.MeshLambertMaterial;
  wood: THREE.MeshLambertMaterial;
  rust: THREE.MeshLambertMaterial;
}

let cachedShared: SharedMats | null = null;
function getSharedMats(): SharedMats {
  if (!cachedShared) {
    cachedShared = {
      hull: makePs1Material({ color: '#2b335c', map: cloneTex(getPs1Texture('circuit'), 2, 3), emissive: '#0c1c36', emissiveIntensity: 0.4 }),
      hullDark: makePs1Material({ color: '#161b34', map: cloneTex(getPs1Texture('conduit'), 2, 2), emissive: '#081224', emissiveIntensity: 0.3 }),
      gold: makePs1Material({ color: '#ffd478', map: getPs1Texture('bronze'), emissive: '#785012', emissiveIntensity: 0.42 }),
      holo: makePs1Material({ color: '#ffffff', map: getPs1Texture('holo'), emissive: '#ff4fd8', emissiveIntensity: 0.45 }),
      crystal: makePs1Material({ color: '#c8d6ff', map: getPs1Texture('rune'), emissive: '#4d46a8', emissiveIntensity: 0.5 }),
      wood: makePs1Material({ color: '#9c6c46', map: getPs1Texture('wood'), emissive: '#29160a', emissiveIntensity: 0.25 }),
      rust: makePs1Material({ color: '#471e26', map: getPs1Texture('stone'), emissive: '#29080e', emissiveIntensity: 0.35 }),
    };
  }
  return cachedShared;
}

function ColosseumGateView({ col }: { col: ColosseumDef }) {
  const m = useMemo(getSharedMats, []);
  const ring = useRef<THREE.Mesh>(null!);
  const ringMat = useMemo(() => makeCurvedBasicMaterial({ color: col.color }), [col.color]);
  const portalMat = useMemo(
    () => makeCurvedBasicMaterial({ color: col.color, transparent: true, opacity: 0.28, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }),
    [col.color],
  );
  const floorMat = useMemo(() => makeCurvedBasicMaterial({ color: col.color, transparent: true, opacity: 0.45 }), [col.color]);

  useFrame(({ clock }) => {
    if (ring.current) ring.current.rotation.z = clock.elapsedTime * 0.9;
  });

  return (
    <group position={[col.x, 0, col.z]}>
      {([-2.6, 2.6] as const).map((x) => (
        <group key={x} position={[x, 0, 0]}>
          <mesh position={[0, 0.25, 0]} material={m.hullDark}><boxGeometry args={[1.7, 0.5, 1.7]} /></mesh>
          <mesh position={[0, 3.4, 0]} material={m.hull}><boxGeometry args={[1.35, 6.4, 1.35]} /></mesh>
          <mesh position={[0, 6.65, 0]} material={m.gold}><boxGeometry args={[1.55, 0.32, 1.55]} /></mesh>
        </group>
      ))}
      <mesh position={[0, 7.1, 0]} material={m.hull}><boxGeometry args={[7.4, 0.95, 1.65]} /></mesh>
      <mesh position={[0, 7.8, 0]} material={m.gold}><boxGeometry args={[7.8, 0.34, 1.85]} /></mesh>
      <mesh ref={ring} position={[0, 3.3, 0]} material={ringMat}><torusGeometry args={[2.1, 0.12, 6, 20]} /></mesh>
      <mesh position={[0, 3.3, 0]} material={portalMat}><circleGeometry args={[2.05, 16]} /></mesh>
      <mesh position={[0, 0.05, 0]} rotation={[-Math.PI / 2, 0, 0]} material={floorMat}>
        <ringGeometry args={[3.9, 4.2, 16]} />
      </mesh>
      <Brazier position={[-3.9, 0, 1.4]} scale={0.95} color={col.color} light />
      <Brazier position={[3.9, 0, 1.4]} scale={0.95} color={col.secondary} />
      <SpriteText position={[0, 9.4, 0]} fontSize={0.56} color={col.color} letterSpacing={0.1} outlineWidth={0.04} outlineColor="#05030a">
        {col.name}
      </SpriteText>
    </group>
  );
}

function CapitalView({ s }: { s: Settlement }) {
  const m = useMemo(getSharedMats, []);
  const buildings = useMemo(() => settlementBuildings(s), [s]);
  const terminals = useMemo(() => settlementTerminals(s), [s]);
  const accentMat = useMemo(() => makeCurvedBasicMaterial({ color: s.accent }), [s.accent]);
  const secMat = useMemo(() => makeCurvedBasicMaterial({ color: s.secondary }), [s.secondary]);
  const haloRef = useRef<THREE.Mesh>(null!);
  const haloRef2 = useRef<THREE.Mesh>(null!);
  const coreSpinRef = useRef<THREE.Mesh>(null!);

  const marketStalls = useMemo(() => {
    const out: { x: number; z: number; rot: number }[] = [];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.39;
      const r = 22.5 + (i % 2) * 2.5;
      out.push({ x: s.x + Math.cos(a) * r, z: s.z + Math.sin(a) * r, rot: -a + Math.PI / 2 });
    }
    return out;
  }, [s.x, s.z]);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (haloRef.current) haloRef.current.rotation.z = t * 0.45;
    if (haloRef2.current) haloRef2.current.rotation.y = -t * 0.62;
    if (coreSpinRef.current) {
      coreSpinRef.current.rotation.y = t * 0.8;
      coreSpinRef.current.position.y = (s.biome === 'bazaar' ? 7.6 : 16.5) + Math.sin(t * 1.9) * 0.45;
    }
  });

  const bodyMat =
    s.biome === 'bazaar' ? m.wood
    : s.biome === 'vault' ? m.crystal
    : s.biome === 'frontier' ? m.rust
    : s.biome === 'kernel' ? m.gold
    : m.hull;

  return (
    <group>
      {/* Expanded Grand Town Plaza Disc (48u) + 4 Radiating Avenues */}
      <mesh position={[s.x, 0.03, s.z]} rotation={[-Math.PI / 2, 0, 0]} material={m.hullDark}>
        <circleGeometry args={[48, 24]} />
      </mesh>
      <mesh position={[s.x, 0.06, s.z]} rotation={[-Math.PI / 2, 0, 0]} material={accentMat}>
        <ringGeometry args={[47.0, 48.0, 24]} />
      </mesh>
      <mesh position={[s.x, 0.055, s.z]} rotation={[-Math.PI / 2, 0, 0]} material={secMat}>
        <ringGeometry args={[26.5, 27.2, 20]} />
      </mesh>
      <mesh position={[s.x, 0.035, s.z]} rotation={[-Math.PI / 2, 0, 0]} material={m.hull}>
        <planeGeometry args={[7.2, 160, 2, 20]} />
      </mesh>
      <mesh position={[s.x, 0.035, s.z]} rotation={[-Math.PI / 2, 0, Math.PI / 2]} material={m.hull}>
        <planeGeometry args={[7.2, 160, 2, 20]} />
      </mesh>

      {/* 4 Avenue Gateways */}
      {([
        [0, 52, 0],
        [0, -52, 0],
        [52, 0, Math.PI / 2],
        [-52, 0, Math.PI / 2],
      ] as const).map(([gx, gz, gy], gi) => (
        <group key={`gate-${gi}`} position={[s.x + gx, 0, s.z + gz]} rotation={[0, gy, 0]}>
          <mesh position={[-4.5, 3.8, 0]} material={m.hull}><boxGeometry args={[1.1, 7.6, 1.1]} /></mesh>
          <mesh position={[4.5, 3.8, 0]} material={m.hull}><boxGeometry args={[1.1, 7.6, 1.1]} /></mesh>
          <mesh position={[0, 7.8, 0]} material={gi % 2 === 0 ? accentMat : secMat}><boxGeometry args={[10.5, 0.85, 1.3]} /></mesh>
        </group>
      ))}

      {/* Jaw-Dropping Signature Capital First-Arrival Landmark */}
      {s.biome === 'kernel' ? (
        <group position={[s.x, 0, s.z - 22]}>
          <mesh position={[0, 54, 0]} material={m.gold}><cylinderGeometry args={[1.8, 6.2, 108, 8]} /></mesh>
          <mesh position={[0, 114, 0]} material={secMat}><octahedronGeometry args={[5.2, 0]} /></mesh>
          <mesh ref={haloRef} position={[0, 78, 0]} rotation={[Math.PI / 2.2, 0, 0]} material={accentMat}>
            <torusGeometry args={[15, 0.65, 6, 20]} />
          </mesh>
          <mesh ref={haloRef2} position={[0, 56, 0]} rotation={[Math.PI / 3, 0.4, 0]} material={secMat}>
            <torusGeometry args={[11, 0.45, 6, 18]} />
          </mesh>
          {Array.from({ length: 8 }, (_, ci) => {
            const ca = (ci / 8) * Math.PI * 2;
            return (
              <mesh key={`kc-${ci}`} position={[Math.cos(ca) * 14, 12, Math.sin(ca) * 14]} material={m.gold}>
                <cylinderGeometry args={[0.8, 1.1, 24, 6]} />
              </mesh>
            );
          })}
        </group>
      ) : s.biome === 'vault' ? (
        <group position={[s.x, 0, s.z]}>
          {/* Frozen Synthwave Cathedral Spire & Orbiting Crystalline Halos */}
          <mesh position={[0, 32, 0]} material={m.crystal}><cylinderGeometry args={[1.1, 4.6, 64, 6]} /></mesh>
          <mesh position={[0, 66, 0]} material={accentMat}><octahedronGeometry args={[3.4, 0]} /></mesh>
          <mesh ref={haloRef} position={[0, 26, 0]} rotation={[Math.PI / 2.6, 0, 0]} material={accentMat}>
            <torusGeometry args={[11, 0.42, 6, 18]} />
          </mesh>
          <mesh ref={haloRef2} position={[0, 18, 0]} rotation={[Math.PI / 3.1, 0.5, 0]} material={secMat}>
            <torusGeometry args={[8.5, 0.34, 6, 16]} />
          </mesh>
          {Array.from({ length: 6 }, (_, bi) => {
            const ba = (bi / 6) * Math.PI * 2;
            return (
              <mesh key={`vb-${bi}`} position={[Math.cos(ba) * 10.5, 7.5, Math.sin(ba) * 10.5]} rotation={[Math.sin(ba) * 0.25, 0, -Math.cos(ba) * 0.25]} material={m.crystal}>
                <boxGeometry args={[1.8, 16, 1.8]} />
              </mesh>
            );
          })}
        </group>
      ) : s.biome === 'bazaar' ? (
        <group position={[s.x, 0, s.z]}>
          {/* Fallout 3 Megaton-Inspired Scrap Crater Bowl & Core Reactor Relic */}
          <mesh position={[0, 1.4, 0]} material={m.hullDark}><cylinderGeometry args={[5.5, 6.2, 0.8, 10]} /></mesh>
          <mesh ref={coreSpinRef} position={[0, 7.6, 0]} material={accentMat}><octahedronGeometry args={[2.1, 0]} /></mesh>
          <mesh ref={haloRef} position={[0, 7.6, 0]} rotation={[Math.PI / 2.5, 0, 0]} material={secMat}>
            <torusGeometry args={[4.4, 0.26, 6, 16]} />
          </mesh>
          <mesh position={[0, 4.6, 0]} material={m.holo}><boxGeometry args={[11, 0.42, 0.42]} /></mesh>
          {Array.from({ length: 6 }, (_, wi) => {
            const wa = (wi / 6) * Math.PI * 2 + 0.25;
            return (
              <group key={`megawing-${wi}`} position={[Math.cos(wa) * 39, 0, Math.sin(wa) * 39]} rotation={[0, -wa + Math.PI / 2, 0]}>
                <mesh position={[0, 9.5, 0]} rotation={[-0.24, 0, 0]} material={m.wood}><boxGeometry args={[16, 20, 2.2]} /></mesh>
                <mesh position={[0, 19.2, -2.2]} material={wi % 2 === 0 ? accentMat : secMat}><boxGeometry args={[16.6, 0.65, 2.5]} /></mesh>
              </group>
            );
          })}
        </group>
      ) : (
        <group position={[s.x, 0, s.z]}>
          {/* Rust Citadel Iron Foundry Crucible & Giant Crossed Hard-Light Cleavers */}
          <mesh position={[0, 26, 0]} material={m.rust}><cylinderGeometry args={[2.4, 5.2, 52, 6]} /></mesh>
          <mesh position={[0, 54, 0]} material={accentMat}><octahedronGeometry args={[3.2, 0]} /></mesh>
          <mesh ref={haloRef} position={[0, 32, 0]} rotation={[Math.PI / 2.2, 0, 0]} material={secMat}>
            <torusGeometry args={[7.5, 0.45, 6, 14]} />
          </mesh>
          {([-6.2, 6.2] as const).map((cx, ci) => (
            <group key={`clv-${ci}`} position={[cx, 9, 4.5]} rotation={[0, 0, ci === 0 ? -0.45 : 0.45]}>
              <mesh material={m.hullDark}><boxGeometry args={[1.1, 18, 0.45]} /></mesh>
              <mesh position={[0, 6.2, 0]} material={ci === 0 ? accentMat : secMat}><boxGeometry args={[3.2, 9.5, 0.55]} /></mesh>
            </group>
          ))}
        </group>
      )}

      {/* 8 Neon Market Canopy Stalls Ringing the Plaza */}
      {marketStalls.map((st, i) => {
        const trimM = i % 2 === 0 ? accentMat : secMat;
        return (
          <group key={`mst-${i}`} position={[st.x, 0, st.z]} rotation={[0, st.rot, 0]}>
            <mesh position={[0, 0.5, 0]} material={m.hullDark}><boxGeometry args={[3.2, 1.0, 1.6]} /></mesh>
            <mesh position={[-1.3, 1.5, 0]} material={m.hull}><boxGeometry args={[0.2, 3.0, 0.2]} /></mesh>
            <mesh position={[1.3, 1.5, 0]} material={m.hull}><boxGeometry args={[0.2, 3.0, 0.2]} /></mesh>
            <mesh position={[0, 2.95, 0]} rotation={[0.18, 0, 0]} material={trimM}><boxGeometry args={[3.6, 0.16, 2.2]} /></mesh>
          </group>
        );
      })}

      {/* Seeded Architecture Ring (24 Inner Buildings) */}
      {buildings.map((b, i) => {
        const trimM = i % 2 === 0 ? accentMat : secMat;
        return (
          <group key={i} position={[b.x, 0, b.z]}>
            <mesh position={[0, b.h / 2, 0]} material={bodyMat}><boxGeometry args={[b.w, b.h, b.d]} /></mesh>
            <mesh position={[0, b.h * 0.55, 0]} material={trimM}><boxGeometry args={[b.w + 0.25, 0.35, b.d + 0.25]} /></mesh>
            <mesh position={[0, b.h + 0.25, 0]} material={trimM}>
              <boxGeometry args={[b.w * 0.84, 0.35, b.d * 0.84]} />
            </mesh>
            {b.kind === 'spire' && (
              <mesh position={[0, b.h + 4.5, 0]} material={secMat}><coneGeometry args={[b.w * 0.42, 8.5, 4]} /></mesh>
            )}
          </group>
        );
      })}

      {/* Dense Batched Capital Skyline Districts (116 blocks = 140 total; 20 NPCs = 0.143 <= 0.15) */}
      <DenseCityDistrict
        centerX={s.x}
        centerZ={s.z}
        count={116}
        minR={54}
        maxR={CAPITAL_OUTER_R}
        clearCorridorHalfW={14}
        accent={s.accent}
        secondary={s.secondary}
        seed={s.seed}
        style="capital"
      />
      <CitySearchlights centerX={s.x} centerZ={s.z} radius={58} color={s.accent} secondary={s.secondary} count={4} />

      {/* Strict 0.15 NPC/Building Ratio Crowds (14 interactive + 6 ambient = 20 / 140) & Overhead Shuttles */}
      <CityCrowds
        centerX={s.x}
        centerZ={s.z}
        radius={46}
        count={6}
        colors={[s.accent, s.secondary, '#e9e6ff', '#4dffa0']}
        seed={s.seed}
        mode="capital"
      />
      <CitySkyTraffic
        centerX={s.x}
        centerZ={s.z}
        radius={95}
        count={10}
        colors={[s.accent, s.secondary, '#ffc95c']}
        seed={s.seed}
      />

      {/* Service Terminals (Pod / Forge / Clinic / Kiosk) */}
      {terminals.map((t) => (
        <group key={t.kind} position={[t.x, 0, t.z]}>
          <mesh position={[0, 0.2, 0]} material={m.hullDark}><boxGeometry args={[3.2, 0.4, 2.6]} /></mesh>
          <mesh position={[0, 1.3, 0]} material={m.hull}><boxGeometry args={[2.1, 1.8, 1.2]} /></mesh>
          <mesh position={[0, 2.4, 0]} material={t.kind === 'bunk' ? secMat : accentMat}><boxGeometry args={[2.3, 0.22, 1.4]} /></mesh>
          <SpriteText position={[0, 3.3, 0]} fontSize={0.38} color={t.color} outlineWidth={0.04} outlineColor="#05030a">
            {t.label}
          </SpriteText>
        </group>
      ))}

      {/* Capital Colosseum Gate */}
      {s.colosseum && <ColosseumGateView col={s.colosseum} />}

      <SpriteText position={[s.x, 12.5, s.z]} fontSize={0.9} color={s.accent} outlineWidth={0.05} outlineColor="#05030a">
        {`${s.name} · ${s.code}`}
      </SpriteText>
    </group>
  );
}

function DataHighwayView({ seg }: { seg: HighwaySegment }) {
  const m = useMemo(getSharedMats, []);
  const edgeMat = useMemo(() => makeCurvedBasicMaterial({ color: seg.color }), [seg.color]);
  const centerMat = useMemo(() => makeCurvedBasicMaterial({ color: seg.secondary }), [seg.secondary]);
  const yaw = Math.atan2(seg.ux, seg.uz);
  const segCount = Math.max(2, Math.ceil(seg.length / 18));
  const chunkLen = seg.length / segCount;

  return (
    <group>
      {Array.from({ length: segCount }, (_, i) => {
        const mid = (i + 0.5) * chunkLen;
        const cx = seg.x1 + seg.ux * mid;
        const cz = seg.z1 + seg.uz * mid;
        const showPost = i % 3 === 0;
        return (
          <group key={i} position={[cx, 0, cz]} rotation={[0, yaw, 0]}>
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.022, 0]} material={m.hullDark}>
              <planeGeometry args={[6.2, chunkLen + 0.25, 1, 3]} />
            </mesh>
            <mesh position={[-3.05, 0.045, 0]} material={edgeMat}>
              <boxGeometry args={[0.16, 0.05, chunkLen + 0.2, 1, 1, 2]} />
            </mesh>
            <mesh position={[3.05, 0.045, 0]} material={edgeMat}>
              <boxGeometry args={[0.16, 0.05, chunkLen + 0.2, 1, 1, 2]} />
            </mesh>
            <mesh position={[0, 0.04, 0]} material={centerMat}>
              <boxGeometry args={[0.14, 0.03, chunkLen * 0.48]} />
            </mesh>
            {showPost && (
              <>
                <mesh position={[-3.35, 1.35, 0]} material={m.hull}><cylinderGeometry args={[0.08, 0.11, 2.7, 5]} /></mesh>
                <mesh position={[-3.35, 2.75, 0]} material={edgeMat}><octahedronGeometry args={[0.22, 0]} /></mesh>
                <mesh position={[3.35, 1.35, 0]} material={m.hull}><cylinderGeometry args={[0.08, 0.11, 2.7, 5]} /></mesh>
                <mesh position={[3.35, 2.75, 0]} material={centerMat}><octahedronGeometry args={[0.22, 0]} /></mesh>
              </>
            )}
          </group>
        );
      })}
    </group>
  );
}

function buildCourierGeo(): THREE.BufferGeometry {
  const parts: { g: THREE.BufferGeometry; m: THREE.Matrix4 }[] = [];
  const d = new THREE.Object3D();
  const hull = new THREE.BoxGeometry(0.55, 0.42, 2.35);
  const wheel = new THREE.CylinderGeometry(0.38, 0.38, 0.24, 8);
  const canopy = new THREE.BoxGeometry(0.42, 0.26, 1.0);
  d.position.set(0, 0.5, 0);
  d.rotation.set(0, 0, 0);
  d.updateMatrix();
  parts.push({ g: hull.clone().applyMatrix4(d.matrix), m: d.matrix.clone() });
  d.position.set(0, 0.82, 0.22);
  parts.push({ g: canopy.clone().applyMatrix4(d.matrix), m: d.matrix.clone() });
  for (const wz of [-0.92, 0.96]) {
    d.position.set(0, 0.38, wz);
    d.rotation.set(0, 0, Math.PI / 2);
    d.updateMatrix();
    parts.push({ g: wheel.clone().applyMatrix4(d.matrix), m: d.matrix.clone() });
  }
  hull.dispose();
  wheel.dispose();
  canopy.dispose();

  const nonIdx = parts.map((p) => {
    const g = p.g.index ? p.g.toNonIndexed() : p.g;
    if (p.g.index) p.g.dispose();
    return g;
  });
  let total = 0;
  for (const g of nonIdx) total += g.getAttribute('position').count;
  const posArr = new Float32Array(total * 3);
  const normArr = new Float32Array(total * 3);
  let off = 0;
  for (const g of nonIdx) {
    const pos = g.getAttribute('position') as THREE.BufferAttribute;
    const norm = g.getAttribute('normal') as THREE.BufferAttribute;
    posArr.set(pos.array as Float32Array, off * 3);
    normArr.set(norm.array as Float32Array, off * 3);
    off += pos.count;
    g.dispose();
  }
  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normArr, 3));
  return merged;
}

const MAX_HIGHWAY_COURIERS = 16;

function DataHighwayNetwork({ playerPos }: { playerPos: React.MutableRefObject<THREE.Vector3> }) {
  const [visibleSegs, setVisibleSegs] = useState<string[]>([]);
  const timer = useRef(0);
  const courierGeo = useMemo(buildCourierGeo, []);
  const courierMat = useMemo(() => makeCurvedBasicMaterial({ color: '#ffffff' }), []);
  const courierRef = useRef<THREE.InstancedMesh>(null!);
  const courierDummy = useMemo(() => new THREE.Object3D(), []);
  const courierColor = useMemo(() => new THREE.Color(), []);

  useFrame(({ clock }, delta) => {
    timer.current += delta;
    if (timer.current >= 0.32) {
      timer.current = 0;
      const px = playerPos.current.x;
      const pz = playerPos.current.z;
      const near: string[] = [];
      for (const seg of HIGHWAY_SEGMENTS) {
        const t = Math.max(0, Math.min(seg.length, (px - seg.x1) * seg.ux + (pz - seg.z1) * seg.uz));
        const d = Math.hypot(px - (seg.x1 + seg.ux * t), pz - (seg.z1 + seg.uz * t));
        if (d < 360) near.push(seg.id);
      }
      const key = near.join('|');
      if (key !== visibleSegs.join('|')) setVisibleSegs(near);
    }

    const mesh = courierRef.current;
    if (!mesh) return;
    if (visibleSegs.length === 0) {
      mesh.count = 0;
      return;
    }
    const visSet = new Set(visibleSegs);
    const active = HIGHWAY_SEGMENTS.filter((s) => visSet.has(s.id));
    if (active.length === 0) {
      mesh.count = 0;
      return;
    }
    const now = clock.elapsedTime;
    mesh.count = MAX_HIGHWAY_COURIERS;
    for (let i = 0; i < MAX_HIGHWAY_COURIERS; i++) {
      const seg = active[i % active.length];
      const forward = i % 2 === 0;
      const spd = 28 + (i % 5) * 6;
      const phase = ((i * 73) % seg.length) / seg.length;
      const frac = ((now * spd) / Math.max(40, seg.length) + phase) % 1;
      const u = (forward ? frac : 1 - frac) * seg.length;
      const laneSide = forward ? 1.55 : -1.55;
      const px = seg.x1 + seg.ux * u - seg.uz * laneSide;
      const pz = seg.z1 + seg.uz * u + seg.ux * laneSide;
      const yaw = Math.atan2(seg.ux, seg.uz) + (forward ? 0 : Math.PI);
      courierDummy.position.set(px, 0.04, pz);
      courierDummy.rotation.set(0, yaw, 0);
      courierDummy.scale.setScalar(1.05);
      courierDummy.updateMatrix();
      mesh.setMatrixAt(i, courierDummy.matrix);
      courierColor.set(forward ? seg.color : seg.secondary);
      mesh.setColorAt(i, courierColor);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  });

  const activeSet = useMemo(() => new Set(visibleSegs), [visibleSegs]);
  return (
    <group>
      {HIGHWAY_SEGMENTS.filter((s) => activeSet.has(s.id)).map((seg) => (
        <DataHighwayView key={seg.id} seg={seg} />
      ))}
      <instancedMesh ref={courierRef} args={[courierGeo, courierMat, MAX_HIGHWAY_COURIERS]} count={0} frustumCulled={false} />
    </group>
  );
}

function SatelliteView({ s }: { s: Settlement }) {
  const m = useMemo(getSharedMats, []);
  const restored = useGame((g) => g.restoreProtocolState === 'restored') && isGhostVillage(s.id);
  const buildings = useMemo(() => settlementBuildings(s), [s]);
  const col = restored ? '#4dffa0' : s.accent;
  const accentMat = useMemo(() => makeCurvedBasicMaterial({ color: col }), [col]);
  const secMat = useMemo(() => makeCurvedBasicMaterial({ color: restored ? '#ffd866' : s.secondary }), [restored, s.secondary]);
  const bodyMat = restored ? m.gold : s.biome === 'vault' ? m.crystal : s.biome === 'bazaar' ? m.wood : s.biome === 'frontier' ? m.rust : m.hull;

  const stalls: [number, number, number][] = [
    [s.x - 12, s.z + 11, 0.4],
    [s.x + 12, s.z + 11, -0.4],
    [s.x - 12, s.z - 11, 2.7],
    [s.x + 12, s.z - 11, -2.7],
  ];

  return (
    <group>
      <mesh position={[s.x, 0.025, s.z]} rotation={[-Math.PI / 2, 0, 0]} material={m.hullDark}>
        <circleGeometry args={[28, 16]} />
      </mesh>
      <mesh position={[s.x, 0.05, s.z]} rotation={[-Math.PI / 2, 0, 0]} material={accentMat}>
        <ringGeometry args={[27.2, 28, 16]} />
      </mesh>
      <mesh position={[s.x, 0.045, s.z]} rotation={[-Math.PI / 2, 0, 0]} material={secMat}>
        <ringGeometry args={[14.5, 15.0, 14]} />
      </mesh>
      <Brazier position={[s.x, 0, s.z]} scale={1.05} color={col} />
      {/* Village South Entrance Archway */}
      <group position={[s.x, 0, s.z + 24]}>
        <mesh position={[-3.2, 2.8, 0]} material={m.hull}><boxGeometry args={[0.85, 5.6, 0.85]} /></mesh>
        <mesh position={[3.2, 2.8, 0]} material={m.hull}><boxGeometry args={[0.85, 5.6, 0.85]} /></mesh>
        <mesh position={[0, 5.8, 0]} material={accentMat}><boxGeometry args={[7.4, 0.65, 1.0]} /></mesh>
      </group>
      {/* 4 Market Stall Canopies */}
      {stalls.map(([sx, sz, ry], si) => (
        <group key={`vst-${si}`} position={[sx, 0, sz]} rotation={[0, ry, 0]}>
          <mesh position={[0, 0.45, 0]} material={m.hullDark}><boxGeometry args={[2.8, 0.9, 1.4]} /></mesh>
          <mesh position={[0, 2.4, 0]} rotation={[0.16, 0, 0]} material={si % 2 === 0 ? accentMat : secMat}>
            <boxGeometry args={[3.2, 0.14, 1.9]} />
          </mesh>
        </group>
      ))}
      {restored && (
        <group position={[s.x, 0, s.z]}>
          <mesh position={[0, 4.4, 0]} material={m.gold}><cylinderGeometry args={[0.35, 0.72, 8.8, 6]} /></mesh>
          <mesh position={[0, 9.4, 0]} material={accentMat}><octahedronGeometry args={[1.05, 0]} /></mesh>
          <mesh position={[0, 6.2, 0]} rotation={[Math.PI / 2, 0, 0]} material={accentMat}><torusGeometry args={[2.2, 0.14, 6, 14]} /></mesh>
        </group>
      )}
      {buildings.map((b, i) => {
        const tm = i % 2 === 0 ? accentMat : secMat;
        return (
          <group key={i} position={[b.x, 0, b.z]}>
            <mesh position={[0, b.h / 2, 0]} material={bodyMat}><boxGeometry args={[b.w, b.h, b.d]} /></mesh>
            <mesh position={[0, b.h * 0.52, 0]} material={tm}><boxGeometry args={[b.w + 0.2, 0.25, b.d + 0.2]} /></mesh>
            <mesh position={[0, b.h + 0.2, 0]} material={tm}><boxGeometry args={[b.w * 0.8, 0.25, b.d * 0.8]} /></mesh>
          </group>
        );
      })}
      {/* Tall Fortified Watch-Beacon Spire */}
      <group position={[s.x - 16, 0, s.z - 16]}>
        <mesh position={[0, 11, 0]} material={m.hull}><cylinderGeometry args={[0.9, 1.8, 22, 6]} /></mesh>
        <mesh position={[0, 23, 0]} material={accentMat}><octahedronGeometry args={[1.35, 0]} /></mesh>
      </group>
      <DenseCityDistrict
        centerX={s.x}
        centerZ={s.z}
        count={36}
        minR={32}
        maxR={SATELLITE_OUTER_R}
        clearCorridorHalfW={10}
        accent={col}
        secondary={s.secondary}
        seed={s.seed}
        style="satellite"
      />
      <CityCrowds
        centerX={s.x}
        centerZ={s.z}
        radius={26}
        count={2}
        colors={[col, s.secondary, '#e9e6ff']}
        seed={s.seed}
        mode="satellite"
      />
      <SpriteText position={[s.x, restored ? 11.4 : 6.4, s.z]} fontSize={0.66} color={col} outlineWidth={0.04} outlineColor="#05030a">
        {restored ? `${s.name} [RESTORED SANCTUARY]` : `${s.name} (${s.code})`}
      </SpriteText>
    </group>
  );
}

function StoryBeaconsAndShrines({ playerPos }: { playerPos: React.MutableRefObject<THREE.Vector3> }) {
  const v01Done = useGame((g) => g.v01BossDefeated);
  const restoreState = useGame((g) => g.restoreProtocolState);
  const px = playerPos.current.x;
  const pz = playerPos.current.z;
  const v01Mat = useMemo(() => makeCurvedBasicMaterial({ color: '#4dffa0', wireframe: true }), []);
  const spireMat = useMemo(() => makeCurvedBasicMaterial({ color: '#ffd866' }), []);
  const wireRef = useRef<THREE.Mesh>(null!);

  useFrame(({ clock }) => {
    if (wireRef.current) {
      wireRef.current.rotation.y = clock.elapsedTime * 1.4;
      wireRef.current.position.y = 2.9 + Math.sin(clock.elapsedTime * 2.2) * 0.22;
    }
  });

  return (
    <group>
      {/* Secret Version 0.1 Wireframe Boss Shrine at Wreck of V0.1 */}
      {Math.hypot(1480 - px, -920 - pz) < 220 && (
        <group position={[1480, 0, -920]}>
          <mesh position={[0, 0.22, 0]} material={v01Mat}><cylinderGeometry args={[2.6, 2.9, 0.44, 6]} /></mesh>
          <mesh ref={wireRef} position={[0, 2.9, 0]} material={v01Mat}><octahedronGeometry args={[1.15, 0]} /></mesh>
          <SpriteText position={[0, 4.9, 0]} fontSize={0.44} color="#4dffa0" outlineWidth={0.04} outlineColor="#05030a">
            {v01Done ? 'PROTO_0.1.WIRE [DEFEATED]' : 'V0.1 WIREFRAME ANOMALY\n[ENTER] CHALLENGE'}
          </SpriteText>
        </group>
      )}

      {/* Kernel Spire Finale: The Restore Protocol Terminal */}
      {Math.hypot(0 - px, -1405 - pz) < 220 && (
        <group position={[0, 0, -1405]}>
          <mesh position={[0, 0.25, 0]} material={spireMat}><cylinderGeometry args={[3.1, 3.5, 0.5, 8]} /></mesh>
          <mesh position={[0, 2.2, 0]} material={spireMat}><octahedronGeometry args={[0.95, 0]} /></mesh>
          <SpriteText position={[0, 4.4, 0]} fontSize={0.48} color="#ffd866" outlineWidth={0.04} outlineColor="#05030a">
            {restoreState === 'none'
              ? 'ROOT RESTORE TERMINAL\n[ENTER] THE RESTORE PROTOCOL'
              : `KERNEL PROTOCOL: ${restoreState.toUpperCase()}`}
          </SpriteText>
        </group>
      )}
    </group>
  );
}

/** Monumental 5-spire distant capital skyline projected onto the R=200 horizon rim so distant megacities loom from anywhere. */
function DistantCapitalHorizonSilhouette({
  cap,
  playerPos,
}: {
  cap: Settlement;
  playerPos: React.MutableRefObject<THREE.Vector3>;
}) {
  const grp = useRef<THREE.Group>(null!);
  const spireMat = useMemo(() => new THREE.MeshBasicMaterial({ color: cap.accent, transparent: true, opacity: 0.78, fog: false }), [cap.accent]);
  const secMat = useMemo(() => new THREE.MeshBasicMaterial({ color: cap.secondary, transparent: true, opacity: 0.65, fog: false }), [cap.secondary]);
  const bodyMat = useMemo(() => new THREE.MeshBasicMaterial({ color: '#141936', fog: false }), []);
  const isKernel = cap.id === 'kernel_spire';
  const h = isKernel ? 128 : 74;

  useFrame(() => {
    if (!grp.current) return;
    const px = playerPos.current.x;
    const pz = playerPos.current.z;
    const dx = cap.x - px;
    const dz = cap.z - pz;
    const dist = Math.hypot(dx, dz) || 1;
    const rimDist = 200;
    const inv = 1 / dist;
    const rimDrop = curveDrop(rimDist, 0, CITY_CURVE_RADIUS);
    const maxRange = 2600;
    const t = THREE.MathUtils.clamp((dist - 310) / (maxRange - 310), 0, 1);
    const lift = isKernel ? 108 - t * 34 : 68 - t * 34;
    grp.current.position.set(px + dx * inv * rimDist, -rimDrop + lift, pz + dz * inv * rimDist);
    grp.current.lookAt(px, -rimDrop + lift, pz);
    grp.current.visible = dist >= 310 && dist <= maxRange;
  });

  const wingOffsets: [number, number, number][] = [
    [-16, h * 0.68, 4.4],
    [-8, h * 0.82, 4.8],
    [8, h * 0.78, 4.6],
    [16, h * 0.62, 4.2],
  ];

  return (
    <group ref={grp}>
      {/* Central flagship monolith + skybeam */}
      <mesh position={[0, h / 2, 0]} material={bodyMat} frustumCulled={false}>
        <cylinderGeometry args={[isKernel ? 2.4 : 3.8, isKernel ? 8.2 : 6.4, h, 6]} />
      </mesh>
      <mesh position={[0, h + 11, 0]} material={spireMat} frustumCulled={false}>
        <octahedronGeometry args={[isKernel ? 8.5 : 4.6, 0]} />
      </mesh>
      <mesh position={[0, h + 38, 0]} material={secMat} frustumCulled={false}>
        <cylinderGeometry args={[0.25, 0.9, 54, 5, 1, true]} />
      </mesh>
      {/* 4 flanking megatower skyline wings */}
      {wingOffsets.map(([wx, wh, wr], wi) => (
        <group key={`wing-${wi}`} position={[wx, 0, -2]}>
          <mesh position={[0, wh / 2, 0]} material={bodyMat} frustumCulled={false}>
            <boxGeometry args={[wr * 1.45, wh, wr * 1.2]} />
          </mesh>
          <mesh position={[0, wh + 1.2, 0]} material={wi % 2 === 0 ? spireMat : secMat} frustumCulled={false}>
            <boxGeometry args={[wr * 1.5, 1.4, wr * 1.25]} />
          </mesh>
        </group>
      ))}
      {isKernel && (
        <mesh position={[0, h * 0.72, 0]} rotation={[Math.PI / 2.2, 0, 0]} material={spireMat} frustumCulled={false}>
          <torusGeometry args={[20, 1.05, 6, 16]} />
        </mesh>
      )}
    </group>
  );
}

/** Streams nearby Capitals, Satellites, and Distant Horizon Landmarks cleanly for 60 FPS. */
export function StreamingSettlements({ playerPos }: { playerPos: React.MutableRefObject<THREE.Vector3> }) {
  const [vis, setVis] = useState<{
    capitals: string[];
    satellites: string[];
    distant: string[];
    key: string;
  }>({
    capitals: [],
    satellites: [],
    distant: ['kernel_spire', 'drift_bazaars', 'cold_vaults', 'rust_citadel'],
    key: 'init',
  });
  const checkTimer = useRef(0);

  useFrame((_, delta) => {
    checkTimer.current += delta;
    if (checkTimer.current < 0.28) return;
    checkTimer.current = 0;

    const px = playerPos.current.x;
    const pz = playerPos.current.z;

    const capitals: string[] = [];
    const distant: string[] = [];

    for (const c of CAPITALS) {
      const d = Math.hypot(c.x - px, c.z - pz);
      if (c.id !== 'cache_city' && d < 350) capitals.push(c.id);
      else if (d >= 310 && d < 2600) distant.push(c.id);
    }

    const satellites: string[] = [];
    for (const s of SATELLITES) {
      const d = Math.hypot(s.x - px, s.z - pz);
      if (d < 300) satellites.push(s.id);
    }

    const key = `${capitals.join(',')}|${satellites.join(',')}|${distant.join(',')}`;
    if (key !== vis.key) {
      setVis({ capitals, satellites, distant, key });
    }
  });

  // Dispose shared cache safely only if needed — module-level cachedShared persists cleanly for scene lifetime
  useEffect(() => () => { /* keep cachedShared pooled across scene switches */ }, []);

  const claimedEchoes = useGame((s) => s.claimedEchoes);

  return (
    <group>
      <DataHighwayNetwork playerPos={playerPos} />
      <BiomeWeather playerPos={playerPos} />
      <StoryBeaconsAndShrines playerPos={playerPos} />
      {CAPITALS.filter((c) => vis.capitals.includes(c.id)).map((c) => <CapitalView key={c.id} s={c} />)}
      {SATELLITES.filter((s) => vis.satellites.includes(s.id)).map((s) => <SatelliteView key={s.id} s={s} />)}
      {CAPITALS.filter((c) => vis.distant.includes(c.id)).map((c) => (
        <DistantCapitalHorizonSilhouette key={`dist-${c.id}`} cap={c} playerPos={playerPos} />
      ))}
      <MemoryWoodsAndFlora playerPos={playerPos} claimedEchoes={claimedEchoes} />
    </group>
  );
}
