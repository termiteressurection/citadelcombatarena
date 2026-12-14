import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { makeCurvedBasicMaterial, patchCurvedMaterial } from '../art/curvature';
import { cloneTex, getPs1Texture, makePs1Material } from '../art/ps1Textures';
import { makeRelicMaterial } from '../art/relicMaterials';
import SpriteText from '../art/SpriteText';
import type { Circle } from './colliders';
import { CITY_TOWERS, STATIONS } from './layout';

/** Curving western Tiber Data-Canal center X as a function of Z (-178..178). */
export const tiberXAt = (z: number): number => -116 + Math.sin(z * 0.022) * 16;

export const PIAZZA_NAVONA = { x: -98, z: -96, rx: 26, rz: 46 } as const;
export const CIRCUS_MAXIMUS = { x: -48, z: 118, rx: 16, rz: 38 } as const;
export const ESQUILINO_PIAZZA = { x: 94, z: -92, r: 16 } as const;

export const AURELIAN_WALL_R = 186;

export interface PortaGate {
  id: string;
  name: string;
  x: number;
  z: number;
  yaw: number;
  color: string;
}

export const PORTA_GATES: readonly PortaGate[] = [
  { id: 'porta_flaminia', name: 'PORTA FLAMINIA · OVERCLOCK WAY', x: 0, z: -AURELIAN_WALL_R, yaw: 0, color: '#ff8a3d' },
  { id: 'porta_ostiensis', name: 'PORTA OSTIENSIS · DEAD-LINK WAY', x: 0, z: AURELIAN_WALL_R, yaw: Math.PI, color: '#4dffa0' },
  { id: 'porta_aurelia', name: 'PORTA AURELIA · COLD PARTITIONS', x: -AURELIAN_WALL_R, z: 0, yaw: Math.PI / 2, color: '#ffc95c' },
  { id: 'porta_appia', name: 'PORTA APPIA · CHROMA GLADE', x: AURELIAN_WALL_R, z: 0, yaw: -Math.PI / 2, color: '#ff4fd8' },
];

export interface AurelianWallSeg {
  x: number;
  z: number;
  yaw: number;
  len: number;
  tx: number;
  tz: number;
}

export const AURELIAN_WALL_SEGMENTS: AurelianWallSeg[] = (() => {
  const segCount = 48;
  const segLen = (Math.PI * 2 * AURELIAN_WALL_R) / segCount;
  const out: AurelianWallSeg[] = [];
  for (let i = 0; i < segCount; i++) {
    const ang = (i / segCount) * Math.PI * 2;
    const x = Math.cos(ang) * AURELIAN_WALL_R;
    const z = Math.sin(ang) * AURELIAN_WALL_R;
    // Leave 34m wide gateways on all 4 cardinal highways
    if (Math.abs(x) < 17 || Math.abs(z) < 17) continue;
    // Leave SE Via Appia Postern Gate open
    if (x > 100 && z > 100 && Math.abs(x - z) < 18) continue;
    out.push({
      x,
      z,
      yaw: -ang,
      len: segLen * 0.96,
      tx: -Math.sin(ang),
      tz: Math.cos(ang),
    });
  }
  return out;
})();

export const VIA_APPIA_COLUMNS: readonly { x: number; z: number; color: string }[] = (() => {
  const out: { x: number; z: number; color: string }[] = [];
  const ds = [46, 64, 82, 100, 118, 136, 154];
  for (let i = 0; i < ds.length; i++) {
    const d = ds[i];
    for (const side of [-1, 1] as const) {
      const cx = d + side * -6.7;
      const cz = d + side * 6.7;
      if (CITY_TOWERS.some((t) => Math.hypot(cx - t.x, cz - t.z) < 11)) continue;
      if (STATIONS.some((s) => Math.hypot(cx - s.pos[0], cz - s.pos[1]) < 10)) continue;
      out.push({ x: cx, z: cz, color: i % 2 === 0 ? '#ff4fd8' : '#3ff0ff' });
    }
  }
  return out;
})();

/** Returns true when (x, z) lies inside (or overhanging within 11m of) any signature Rome-Cache plaza, racing oval, diagonal avenue, or Tiber Data-Canal. */
export function isInsideRomanOpenSpace(x: number, z: number): boolean {
  if (Math.abs(z) < 184 && Math.abs(x - tiberXAt(z)) < 21) return true;

  const navDx = (x - PIAZZA_NAVONA.x) / (PIAZZA_NAVONA.rx + 11);
  const navDz = (z - PIAZZA_NAVONA.z) / (PIAZZA_NAVONA.rz + 11);
  if (navDx * navDx + navDz * navDz < 1.0) return true;

  const cmDx = (x - CIRCUS_MAXIMUS.x) / (CIRCUS_MAXIMUS.rx + 11);
  const cmDz = (z - CIRCUS_MAXIMUS.z) / (CIRCUS_MAXIMUS.rz + 11);
  if (cmDx * cmDx + cmDz * cmDz < 1.0) return true;

  if (x > 26 && z > 26 && Math.abs(x - z) < 25) return true;

  if (Math.hypot(x - ESQUILINO_PIAZZA.x, z - ESQUILINO_PIAZZA.z) < ESQUILINO_PIAZZA.r + 11) return true;

  return false;
}

/** Solid circular colliders for every Roman landmark, bridge pier, obelisk, Porta tower, and Aurelian wall battlement. */
export const ROMAN_LANDMARK_CIRCLES: Circle[] = [
  // Triumphal Arch of Cache flanking the northern Forum Boulevard (center corridor clear!)
  { x: -6.2, z: -18, r: 1.45 },
  { x: 6.2, z: -18, r: 1.45 },

  // Piazza Navona central Obelisk
  { x: PIAZZA_NAVONA.x, z: PIAZZA_NAVONA.z, r: 2.6 },

  // Circus Maximus central Spina & meta posts
  { x: CIRCUS_MAXIMUS.x, z: CIRCUS_MAXIMUS.z - 12, r: 1.8 },
  { x: CIRCUS_MAXIMUS.x, z: CIRCUS_MAXIMUS.z, r: 1.8 },
  { x: CIRCUS_MAXIMUS.x, z: CIRCUS_MAXIMUS.z + 12, r: 1.8 },

  // Esquilino Market Arch piers
  { x: ESQUILINO_PIAZZA.x - 6, z: ESQUILINO_PIAZZA.z, r: 1.2 },
  { x: ESQUILINO_PIAZZA.x + 6, z: ESQUILINO_PIAZZA.z, r: 1.2 },

  // Twin flanking Porta Gate towers (29m clear opening centered on each cardinal highway)
  ...PORTA_GATES.flatMap((g) => {
    const rx = Math.cos(g.yaw);
    const rz = -Math.sin(g.yaw);
    return [
      { x: g.x - rx * 14.5, z: g.z - rz * 14.5, r: 2.5 },
      { x: g.x + rx * 14.5, z: g.z + rz * 14.5, r: 2.5 },
    ];
  }),

  // Contiguous Aurelian Wall colliders (5 circles per segment = zero gaps)
  ...AURELIAN_WALL_SEGMENTS.flatMap((seg) =>
    [-0.38, -0.19, 0, 0.19, 0.38].map((t) => ({
      x: seg.x + seg.tx * seg.len * t,
      z: seg.z + seg.tz * seg.len * t,
      r: 2.6,
    })),
  ),

  // Via Appia diagonal colonnade shafts
  ...VIA_APPIA_COLUMNS.map((c) => ({ x: c.x, z: c.z, r: 0.95 })),
];

const TIBER_BRIDGES = [
  { z: 0, width: 18 },
  { z: -96, width: 12 },
  { z: 108, width: 12 },
] as const;

/** PS1 Cyberpunk-Roman 3D landmarks transforming Cache City into ROME-CACHE. */
export function RomanCacheLandmarks() {
  const obeliskOrb = useRef<THREE.Mesh>(null!);

  const mats = useMemo(() => {
    const waterTex = cloneTex(getPs1Texture('water'), 2, 18);
    const stoneTex = cloneTex(getPs1Texture('marble_silicon'), 2, 2);
    const brickTex = cloneTex(getPs1Texture('armor_plate'), 4, 2);
    return {
      stone: makeRelicMaterial({ color: '#c4d2ed', map: stoneTex, matcap: 'obsidian', matcapStrength: 0.38, emissive: '#0e1b38', emissiveIntensity: 0.26 }),
      darkStone: makeRelicMaterial({ color: '#242c4c', map: brickTex, matcap: 'obsidian', matcapStrength: 0.52, emissive: '#091229', emissiveIntensity: 0.24 }),
      marble: makeRelicMaterial({ color: '#dce6ff', map: stoneTex, matcap: 'steel', matcapStrength: 0.34, emissive: '#1f2d52', emissiveIntensity: 0.28 }),
      gold: makeRelicMaterial({ color: '#ffd880', map: getPs1Texture('armor_plate'), matcap: 'gold', matcapStrength: 0.82, emissive: '#785212', emissiveIntensity: 0.28 }),
      water: makePs1Material({ color: '#9cf6ff', map: waterTex, emissive: '#1ec4e8', emissiveIntensity: 0.65 }),
      cyan: makeCurvedBasicMaterial({ color: '#3ff0ff' }),
      mag: makeCurvedBasicMaterial({ color: '#ff4fd8' }),
      amber: makeCurvedBasicMaterial({ color: '#ff8a3d' }),
      emerald: makeCurvedBasicMaterial({ color: '#4dffa0' }),
      goldHolo: makeCurvedBasicMaterial({ color: '#ffd866' }),
      navonaFloor: patchCurvedMaterial(new THREE.MeshBasicMaterial({ color: '#181f40' })),
      appiaFloor: patchCurvedMaterial(new THREE.MeshBasicMaterial({ color: '#1b1a3d' })),
      waterTex,
    };
  }, []);

  const tiberSegments = useMemo(() => {
    const out: { x: number; z: number; yaw: number; len: number }[] = [];
    const steps = 28;
    const zStart = -176;
    const zEnd = 176;
    const dzStep = (zEnd - zStart) / steps;
    for (let i = 0; i < steps; i++) {
      const z0 = zStart + i * dzStep;
      const z1 = z0 + dzStep;
      const x0 = tiberXAt(z0);
      const x1 = tiberXAt(z1);
      out.push({
        x: (x0 + x1) * 0.5,
        z: (z0 + z1) * 0.5,
        yaw: -Math.atan2(x1 - x0, z1 - z0),
        len: Math.hypot(x1 - x0, z1 - z0) * 1.06,
      });
    }
    return out;
  }, []);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (mats.waterTex) {
      mats.waterTex.offset.y = -t * 0.55;
    }
    if (obeliskOrb.current) {
      obeliskOrb.current.rotation.y = t * 1.15;
      obeliskOrb.current.position.y = 17.6 + Math.sin(t * 2.1) * 0.38;
    }
  });

  const appiaLen = Math.hypot(174 - 32, 174 - 32);

  return (
    <group>
      {/* 1. TRIUMPHAL ARCH OF CACHE along Via dei Fori Imperiali (0, -18) */}
      <group position={[0, 0, -18]}>
        {([-6.2, 6.2] as const).map((px) => (
          <group key={`triumph-${px}`} position={[px, 0, 0]}>
            <mesh position={[0, 0.45, 0]} material={mats.darkStone}><boxGeometry args={[2.5, 0.9, 2.5]} /></mesh>
            <mesh position={[0, 4.6, 0]} material={mats.stone}><boxGeometry args={[2.0, 7.6, 2.0]} /></mesh>
            <mesh position={[0, 4.6, 1.06]} material={mats.gold}><boxGeometry args={[0.9, 6.4, 0.14]} /></mesh>
            <mesh position={[0, 4.6, -1.06]} material={mats.gold}><boxGeometry args={[0.9, 6.4, 0.14]} /></mesh>
            <mesh position={[0, 10.4, 0]} material={mats.goldHolo}><octahedronGeometry args={[0.48, 0]} /></mesh>
          </group>
        ))}
        {/* Monumental Arch Attic & Dual Neon Trim Rails */}
        <mesh position={[0, 8.95, 0]} material={mats.marble}><boxGeometry args={[15.4, 2.1, 2.55]} /></mesh>
        <mesh position={[0, 10.2, 0]} material={mats.gold}><boxGeometry args={[16.2, 0.55, 2.85]} /></mesh>
        <mesh position={[0, 8.95, 1.32]} material={mats.cyan}><boxGeometry args={[14.8, 0.16, 0.12]} /></mesh>
        <mesh position={[0, 8.95, -1.32]} material={mats.mag}><boxGeometry args={[14.8, 0.16, 0.12]} /></mesh>
        <SpriteText position={[0, 11.6, 0]} fontSize={0.44} hideWithin={5} fadeBeyond={55} maxWorldWidth={6.5} color="#ffd866" outlineWidth={0.04} outlineColor="#05030a">
          VIA DEI FORI IMPERIALI
        </SpriteText>
      </group>

      {/* 2. AURELIAN NEON RAMPARTS (r = 186m) & 4 PORTA GATES */}
      {AURELIAN_WALL_SEGMENTS.map((seg, i) => (
        <group key={`wall-${i}`} position={[seg.x, 0, seg.z]} rotation={[0, seg.yaw, 0]}>
          <mesh position={[0, 2.4, 0]} material={mats.darkStone} frustumCulled={false}>
            <boxGeometry args={[2.9, 4.8, seg.len]} />
          </mesh>
          <mesh position={[0, 4.95, 0]} material={i % 2 === 0 ? mats.goldHolo : mats.cyan} frustumCulled={false}>
            <boxGeometry args={[3.15, 0.28, seg.len]} />
          </mesh>
          <mesh position={[1.55, 2.5, 0]} material={mats.mag} frustumCulled={false}>
            <boxGeometry args={[0.14, 0.18, seg.len]} />
          </mesh>
        </group>
      ))}
      {PORTA_GATES.map((g) => (
        <group key={g.id} position={[g.x, 0, g.z]} rotation={[0, g.yaw, 0]}>
          {([-14.5, 14.5] as const).map((lx) => (
            <group key={`pt-${lx}`} position={[lx, 0, 0]}>
              <mesh position={[0, 6.2, 0]} material={mats.stone} frustumCulled={false}>
                <cylinderGeometry args={[2.1, 2.45, 12.4, 8]} />
              </mesh>
              <mesh position={[0, 12.7, 0]} material={mats.gold} frustumCulled={false}>
                <cylinderGeometry args={[2.4, 2.2, 0.7, 8]} />
              </mesh>
              <mesh position={[0, 14.2, 0]} material={mats.goldHolo} frustumCulled={false}>
                <octahedronGeometry args={[0.95, 0]} />
              </mesh>
            </group>
          ))}
          <mesh position={[0, 10.6, 0]} material={mats.marble} frustumCulled={false}>
            <boxGeometry args={[30.5, 2.2, 3.2]} />
          </mesh>
          <mesh position={[0, 9.45, 0]} material={mats.cyan} frustumCulled={false}>
            <boxGeometry args={[26.5, 0.24, 3.35]} />
          </mesh>
          <SpriteText position={[0, 14.0, 0]} fontSize={0.55} hideWithin={6} fadeBeyond={75} maxWorldWidth={8.5} color={g.color} outlineWidth={0.05} outlineColor="#05030a">
            {g.name}
          </SpriteText>
        </group>
      ))}

      {/* 3. WEST BANK TIBER DATA-CANAL + QUAYS + 3 SMOOTH BRIDGES */}
      {tiberSegments.map((seg, i) => (
        <group key={`tiber-${i}`} position={[seg.x, 0, seg.z]} rotation={[0, seg.yaw, 0]}>
          <mesh position={[0, 0.032, 0]} rotation={[-Math.PI / 2, 0, 0]} material={mats.water} frustumCulled={false}>
            <planeGeometry args={[14.5, seg.len, 2, 2]} />
          </mesh>
          <mesh position={[-7.6, 0.22, 0]} material={mats.stone} frustumCulled={false}>
            <boxGeometry args={[1.1, 0.44, seg.len]} />
          </mesh>
          <mesh position={[7.6, 0.22, 0]} material={mats.stone} frustumCulled={false}>
            <boxGeometry args={[1.1, 0.44, seg.len]} />
          </mesh>
          <mesh position={[-7.6, 0.47, 0]} material={mats.cyan} frustumCulled={false}>
            <boxGeometry args={[0.25, 0.08, seg.len]} />
          </mesh>
          <mesh position={[7.6, 0.47, 0]} material={mats.cyan} frustumCulled={false}>
            <boxGeometry args={[0.25, 0.08, seg.len]} />
          </mesh>
        </group>
      ))}
      {TIBER_BRIDGES.map((br) => {
        const bx = tiberXAt(br.z);
        return (
          <group key={`tbr-${br.z}`} position={[bx, 0, br.z]}>
            <mesh position={[0, 0.06, 0]} material={mats.marble} frustumCulled={false}>
              <boxGeometry args={[20.5, 0.12, br.width]} />
            </mesh>
            {([-br.width / 2 + 0.5, br.width / 2 - 0.5] as const).map((rz) => (
              <group key={`par-${rz}`} position={[0, 0.72, rz]}>
                <mesh material={mats.stone} frustumCulled={false}><boxGeometry args={[20.5, 1.2, 0.65]} /></mesh>
                <mesh position={[0, 0.65, 0]} material={mats.goldHolo} frustumCulled={false}><boxGeometry args={[20.5, 0.14, 0.72]} /></mesh>
              </group>
            ))}
          </group>
        );
      })}

      {/* 4. NW VAULT BAZAAR: PIAZZA NAVONA OVAL CIRCUS & 16m OBELISK (-98, -96) */}
      <group position={[PIAZZA_NAVONA.x, 0, PIAZZA_NAVONA.z]}>
        <mesh position={[0, 0.025, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={[1, PIAZZA_NAVONA.rz / PIAZZA_NAVONA.rx, 1]} material={mats.navonaFloor} frustumCulled={false}>
          <circleGeometry args={[PIAZZA_NAVONA.rx, 28]} />
        </mesh>
        <mesh position={[0, 0.05, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={[1, PIAZZA_NAVONA.rz / PIAZZA_NAVONA.rx, 1]} material={mats.goldHolo} frustumCulled={false}>
          <ringGeometry args={[PIAZZA_NAVONA.rx - 1.2, PIAZZA_NAVONA.rx, 28]} />
        </mesh>
        <mesh position={[0, 0.05, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={[1, PIAZZA_NAVONA.rz / PIAZZA_NAVONA.rx, 1]} material={mats.cyan} frustumCulled={false}>
          <ringGeometry args={[7.4, 8.2, 24]} />
        </mesh>
        {/* Central Obelisk */}
        <mesh position={[0, 1.2, 0]} material={mats.darkStone}><boxGeometry args={[4.4, 2.4, 4.4]} /></mesh>
        <mesh position={[0, 8.8, 0]} rotation={[0, Math.PI / 4, 0]} material={mats.marble}>
          <cylinderGeometry args={[0.38, 1.35, 13.5, 4]} />
        </mesh>
        <mesh position={[0, 16.0, 0]} rotation={[0, Math.PI / 4, 0]} material={mats.gold}>
          <coneGeometry args={[0.52, 1.3, 4]} />
        </mesh>
        <mesh ref={obeliskOrb} position={[0, 17.6, 0]} material={mats.goldHolo}>
          <octahedronGeometry args={[0.78, 0]} />
        </mesh>
        <SpriteText position={[0, 19.4, 0]} fontSize={0.5} hideWithin={5} fadeBeyond={60} maxWorldWidth={7} color="#ffc95c" outlineWidth={0.05} outlineColor="#05030a">
          PIAZZA NAVONA · VAULT CIRCUS
        </SpriteText>
      </group>

      {/* 5. SW STACK FORGE: CIRCUS MAXIMUS TRACK & METAE SPINA (-48, 118) */}
      <group position={[CIRCUS_MAXIMUS.x, 0, CIRCUS_MAXIMUS.z]}>
        <mesh position={[0, 0.025, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={[1, CIRCUS_MAXIMUS.rz / CIRCUS_MAXIMUS.rx, 1]} material={mats.navonaFloor} frustumCulled={false}>
          <circleGeometry args={[CIRCUS_MAXIMUS.rx, 26]} />
        </mesh>
        <mesh position={[0, 0.048, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={[1, CIRCUS_MAXIMUS.rz / CIRCUS_MAXIMUS.rx, 1]} material={mats.amber} frustumCulled={false}>
          <ringGeometry args={[CIRCUS_MAXIMUS.rx - 1.1, CIRCUS_MAXIMUS.rx, 26]} />
        </mesh>
        <mesh position={[0, 0.9, 0]} material={mats.darkStone}><boxGeometry args={[2.2, 1.8, 28]} /></mesh>
        {([-12, 0, 12] as const).map((sz) => (
          <group key={`meta-${sz}`} position={[0, 0, sz]}>
            <mesh position={[0, 3.2, 0]} material={mats.gold}><cylinderGeometry args={[0.55, 1.0, 6.4, 6]} /></mesh>
            <mesh position={[0, 6.9, 0]} material={mats.amber}><octahedronGeometry args={[0.68, 0]} /></mesh>
          </group>
        ))}
        <SpriteText position={[0, 9.2, 0]} fontSize={0.48} hideWithin={5} fadeBeyond={55} maxWorldWidth={6.8} color="#ff8a3d" outlineWidth={0.05} outlineColor="#05030a">
          CIRCUS MAXIMUS · STACK FORGE
        </SpriteText>
      </group>

      {/* 6. SE NEON PROMENADE: VIA APPIA DIAGONAL COLONNADE (32,32 -> 174,174) */}
      <group position={[103, 0, 103]} rotation={[0, Math.PI / 4, 0]}>
        <mesh position={[0, 0.024, 0]} rotation={[-Math.PI / 2, 0, 0]} material={mats.appiaFloor} frustumCulled={false}>
          <planeGeometry args={[14.5, appiaLen, 2, 24]} />
        </mesh>
        <mesh position={[-7.2, 0.045, 0]} material={mats.mag} frustumCulled={false}>
          <boxGeometry args={[0.25, 0.06, appiaLen]} />
        </mesh>
        <mesh position={[7.2, 0.045, 0]} material={mats.cyan} frustumCulled={false}>
          <boxGeometry args={[0.25, 0.06, appiaLen]} />
        </mesh>
      </group>
      {VIA_APPIA_COLUMNS.map((c, idx) => (
        <group key={`appia-col-${idx}`} position={[c.x, 0, c.z]}>
          <mesh position={[0, 0.3, 0]} material={mats.darkStone}><boxGeometry args={[1.6, 0.6, 1.6]} /></mesh>
          <mesh position={[0, 3.8, 0]} material={mats.marble}><cylinderGeometry args={[0.52, 0.64, 6.4, 8]} /></mesh>
          <mesh position={[0, 7.2, 0]} material={mats.gold}><boxGeometry args={[1.55, 0.48, 1.55]} /></mesh>
          <mesh position={[0, 8.0, 0]} material={idx % 2 === 0 ? mats.mag : mats.cyan}><octahedronGeometry args={[0.42, 0]} /></mesh>
        </group>
      ))}
      <SpriteText position={[103, 9.6, 103]} fontSize={0.48} hideWithin={5} fadeBeyond={55} maxWorldWidth={6.5} color="#ff4fd8" outlineWidth={0.05} outlineColor="#05030a">
        VIA APPIA · NEON PROMENADE
      </SpriteText>

      {/* 7. NE SWAP-ALLEYS: ESQUILINO MARKET ARCH (94, -92) */}
      <group position={[ESQUILINO_PIAZZA.x, 0, ESQUILINO_PIAZZA.z]}>
        <mesh position={[0, 0.025, 0]} rotation={[-Math.PI / 2, 0, 0]} material={mats.navonaFloor} frustumCulled={false}>
          <circleGeometry args={[ESQUILINO_PIAZZA.r, 20]} />
        </mesh>
        <mesh position={[0, 0.048, 0]} rotation={[-Math.PI / 2, 0, 0]} material={mats.emerald} frustumCulled={false}>
          <ringGeometry args={[ESQUILINO_PIAZZA.r - 0.9, ESQUILINO_PIAZZA.r, 20]} />
        </mesh>
        {([-6, 6] as const).map((ex) => (
          <mesh key={`esq-${ex}`} position={[ex, 3.6, 0]} material={mats.stone}>
            <boxGeometry args={[1.7, 7.2, 1.7]} />
          </mesh>
        ))}
        <mesh position={[0, 7.6, 0]} material={mats.marble}><boxGeometry args={[14.8, 1.4, 2.0]} /></mesh>
        <mesh position={[0, 8.45, 0]} material={mats.emerald}><boxGeometry args={[15.2, 0.25, 2.15]} /></mesh>
        <SpriteText position={[0, 10.0, 0]} fontSize={0.46} hideWithin={5} fadeBeyond={52} maxWorldWidth={6.4} color="#4dffa0" outlineWidth={0.05} outlineColor="#05030a">
          ESQUILINO · SWAP-ALLEYS
        </SpriteText>
      </group>
    </group>
  );
}
