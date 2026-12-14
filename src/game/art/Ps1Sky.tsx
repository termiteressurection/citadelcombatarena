import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { makeCurvedBasicMaterial } from './curvature';
import { getPs1Texture, makePs1Material } from './ps1Textures';
import { makeRelicMaterial } from './relicMaterials';

export type SkyMood = 'ludus' | 'arena' | 'town_morning' | 'town_dusk' | 'city_cycle' | 'city_purge';

/** Quantized low-poly PS1 TRON megacity sky dome with digital processor disc & optional distant skyline spires. */
export function Ps1Sky({
  mood = 'city_cycle',
  playerPosRef,
  openWorld = false,
}: {
  mood?: SkyMood;
  playerPosRef?: React.MutableRefObject<THREE.Vector3>;
  openWorld?: boolean;
}) {
  const skyGroup = useRef<THREE.Group>(null!);
  const skyGeo = useMemo(() => {
    const geo = new THREE.SphereGeometry(openWorld ? 460 : 320, 20, 10);
    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const isMorning = mood === 'town_morning';
    const isPurge = mood === 'city_purge';
    const isCity = mood === 'city_cycle' || isPurge;

    const zenith = new THREE.Color(isMorning ? '#263669' : isCity ? '#0c0b22' : '#121028');
    const mid = new THREE.Color(
      isMorning ? '#5f74b3' : isPurge ? '#361454' : isCity ? '#162862' : mood === 'arena' ? '#321c4a' : '#261e4c',
    );
    const horizon = new THREE.Color(
      isMorning ? '#e69f73' : isPurge ? '#b42468' : isCity ? '#207ca3' : mood === 'arena' ? '#7a3b3d' : '#432e6e',
    );
    const tmp = new THREE.Color();

    const rScale = openWorld ? 460 : 320;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      const t = THREE.MathUtils.clamp(y / rScale, 0, 1);
      const q = Math.floor(t * 7) / 7;
      if (q < 0.35) tmp.copy(horizon).lerp(mid, q / 0.35);
      else tmp.copy(mid).lerp(zenith, (q - 0.35) / 0.65);
      colors[i * 3] = tmp.r;
      colors[i * 3 + 1] = tmp.g;
      colors[i * 3 + 2] = tmp.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return geo;
  }, [mood, openWorld]);

  useFrame(() => {
    if (skyGroup.current && playerPosRef) {
      skyGroup.current.position.set(playerPosRef.current.x, 0, playerPosRef.current.z);
    }
  });

  const isMorning = mood === 'town_morning';
  const isPurge = mood === 'city_purge';
  const isCity = mood === 'city_cycle' || isPurge;

  const silColor = isPurge ? '#1f0e33' : isCity ? '#111c3d' : mood === 'arena' ? '#24132b' : '#1b1436';
  const rimColor = isPurge ? '#ff4fd8' : isCity ? '#3ff0ff' : '#a78bfa';
  const coreColor = isMorning ? '#ffe9a6' : isPurge ? '#ff6b8b' : isCity ? '#8cf6ff' : '#f4ecd2';
  const haloColor = isPurge ? '#ff4fd8' : isCity ? '#3ff0ff' : '#ffc95c';

  const towers = useMemo(() => {
    const items: { x: number; z: number; ry: number; h: number; w: number; spire: boolean }[] = [];
    const N = 32;
    const R = 185;
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2;
      items.push({
        x: Math.cos(a) * R,
        z: Math.sin(a) * R,
        ry: -a + Math.PI / 2,
        h: 22 + ((i * 19) % 44),
        w: 14 + ((i * 7) % 10),
        spire: i % 3 === 0,
      });
    }
    return items;
  }, []);

  const mountainRim = useMemo(() => {
    const items: { x: number; z: number; ry: number; h: number; w: number; d: number; col: string; spire: boolean }[] = [];
    const N = 36;
    const R = 370;
    const cols = ['#3ff0ff', '#ff4fd8', '#ffc95c', '#a78bfa'];
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2;
      items.push({
        x: Math.cos(a) * R,
        z: Math.sin(a) * R,
        ry: -a + Math.PI / 2 + ((i % 3) - 1) * 0.22,
        h: 36 + ((i * 23) % 72),
        w: 28 + ((i * 11) % 24),
        d: 18 + ((i * 7) % 14),
        col: cols[i % cols.length],
        spire: i % 2 === 0,
      });
    }
    return items;
  }, []);

  return (
    <group ref={skyGroup}>
      <mesh geometry={skyGeo} frustumCulled={false}>
        <meshBasicMaterial vertexColors side={THREE.BackSide} fog={false} />
      </mesh>

      {/* Pixelated Digital Processor Sun / System Core */}
      <group position={isPurge ? [-62, 108, -280] : [58, 114, -280]}>
        <mesh>
          <octahedronGeometry args={[16, 0]} />
          <meshBasicMaterial color={coreColor} fog={false} />
        </mesh>
        <mesh rotation={[0.25, 0.25, 0]}>
          <ringGeometry args={[20, 25, 8]} />
          <meshBasicMaterial color={haloColor} transparent opacity={0.46} side={THREE.DoubleSide} fog={false} />
        </mesh>
        <mesh rotation={[-0.2, 0.6, 0]}>
          <ringGeometry args={[28, 30, 12]} />
          <meshBasicMaterial color={rimColor} transparent opacity={0.22} side={THREE.DoubleSide} fog={false} />
        </mesh>
      </group>

      {/* 360° Distant Cyber-Mountain & Derelict Motherboard Horizon Rim (openWorld) */}
      {openWorld && (
        <group>
          {mountainRim.map((m, i) => (
            <group key={`mt-${i}`} position={[m.x, -42, m.z]} rotation={[0, m.ry, 0]}>
              <mesh position={[0, m.h * 0.42, 0]} frustumCulled={false}>
                <coneGeometry args={[m.w * 0.78, m.h, 5]} />
                <meshBasicMaterial color={silColor} fog={false} />
              </mesh>
              <mesh position={[m.w * 0.28, m.h * 0.28, 4]} frustumCulled={false}>
                <boxGeometry args={[m.w * 0.46, m.h * 0.62, m.d * 0.55]} />
                <meshBasicMaterial color={silColor} fog={false} />
              </mesh>
              <mesh position={[0, m.h * 0.88, 0]} frustumCulled={false}>
                <octahedronGeometry args={[m.spire ? 2.4 : 1.5, 0]} />
                <meshBasicMaterial color={m.col} transparent opacity={0.72} fog={false} />
              </mesh>
              {m.spire && (
                <mesh position={[m.w * 0.28, m.h * 0.61, 4]} frustumCulled={false}>
                  <boxGeometry args={[m.w * 0.42, 0.75, m.d * 0.52]} />
                  <meshBasicMaterial color={m.col} transparent opacity={0.68} fog={false} />
                </mesh>
              )}
            </group>
          ))}
        </group>
      )}

      {/* Distant Night City Megatower Skyline Ring (arena / close backdrop only) */}
      {!openWorld && (
        <group>
          {towers.map((s, i) => (
            <group key={i} position={[s.x, -26, s.z]} rotation={[0, s.ry, 0]}>
              <mesh position={[0, s.h / 2, 0]}>
                <boxGeometry args={[s.w, s.h, 6]} />
                <meshBasicMaterial color={silColor} fog={false} />
              </mesh>
              <mesh position={[0, s.h - 2, 3.05]}>
                <boxGeometry args={[s.w * 0.72, 0.9, 0.3]} />
                <meshBasicMaterial color={i % 2 === 0 ? rimColor : '#ffc95c'} fog={false} />
              </mesh>
              {s.spire && (
                <mesh position={[0, s.h + 8, 0]}>
                  <cylinderGeometry args={[0.15, 0.6, 16, 4]} />
                  <meshBasicMaterial color={rimColor} fog={false} />
                </mesh>
              )}
            </group>
          ))}
        </group>
      )}
    </group>
  );
}

/** Glowing PS1 Neon Plasma Pylon replacing ancient braziers, automatically conforming to horizon curvature. */
export function Brazier({
  position,
  scale = 1,
  light = false,
  color = '#3ff0ff',
}: {
  position: [number, number, number];
  scale?: number;
  light?: boolean;
  color?: string;
}) {
  const f1 = useRef<THREE.Mesh>(null!);
  const f2 = useRef<THREE.Mesh>(null!);
  const f3 = useRef<THREE.Mesh>(null!);
  const pt = useRef<THREE.PointLight>(null!);

  const mats = useMemo(() => ({
    stone: makeRelicMaterial({ color: '#b6c5e6', map: getPs1Texture('marble_silicon'), matcap: 'obsidian', matcapStrength: 0.48, emissive: '#0c1528', emissiveIntensity: 0.2 }),
    bronze: makeRelicMaterial({ color: '#ffd67a', map: getPs1Texture('armor_plate'), matcap: 'gold', matcapStrength: 0.82, emissive: '#6e450c', emissiveIntensity: 0.25 }),
    coal: makePs1Material({ color: '#16384d', emissive: color, emissiveIntensity: 0.95 }),
    flameOuter: makeCurvedBasicMaterial({ color }),
    flameMid: makeCurvedBasicMaterial({ color: color === '#3ff0ff' ? '#ff4fd8' : '#ffc95c' }),
    flameCore: makeCurvedBasicMaterial({ color: '#ffffff' }),
  }), [color]);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime + position[0] * 0.37 + position[2] * 0.21;
    const flick = 0.88 + Math.sin(t * 14) * 0.1 + Math.cos(t * 23) * 0.08;
    if (f1.current) { f1.current.scale.set(1, flick, 1); f1.current.rotation.y = t * 1.4; }
    if (f2.current) { f2.current.scale.set(1, 0.92 + Math.cos(t * 19) * 0.14, 1); f2.current.rotation.y = -t * 1.9; }
    if (f3.current) { f3.current.scale.set(1, 0.9 + Math.sin(t * 27) * 0.16, 1); }
    if (pt.current) pt.current.intensity = 18 * flick;
  });

  return (
    <group position={position} scale={scale}>
      <mesh position={[0, 0.42, 0]} material={mats.stone}>
        <cylinderGeometry args={[0.38, 0.56, 0.84, 4]} />
      </mesh>
      <mesh position={[0, 0.94, 0]} material={mats.bronze}>
        <cylinderGeometry args={[0.62, 0.34, 0.36, 4]} />
      </mesh>
      <mesh position={[0, 1.12, 0]} material={mats.coal}>
        <cylinderGeometry args={[0.46, 0.44, 0.1, 4]} />
      </mesh>
      <mesh ref={f1} position={[0, 1.56, 0]} material={mats.flameOuter}>
        <octahedronGeometry args={[0.38, 0]} />
      </mesh>
      <mesh ref={f2} position={[0.04, 1.5, -0.04]} material={mats.flameMid}>
        <octahedronGeometry args={[0.24, 0]} />
      </mesh>
      <mesh ref={f3} position={[-0.03, 1.42, 0.04]} material={mats.flameCore}>
        <octahedronGeometry args={[0.14, 0]} />
      </mesh>
      {light && <pointLight ref={pt} position={[0, 2.2, 0]} color={color} intensity={18} distance={28} decay={1.4} />}
    </group>
  );
}
