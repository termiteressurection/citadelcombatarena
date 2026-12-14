import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { makeCurvedBasicMaterial } from './curvature';
import { getPs1Texture } from './ps1Textures';
import { makeRelicMaterial } from './relicMaterials';

export interface CycleRenderState {
  active: boolean;
  x: number;
  z: number;
  yaw: number;
  lean: number;
  speed: number;
  turbo: boolean;
}

const TRAIL_CAP = 24;
const SEG_COUNT = TRAIL_CAP * 2; // twin left + right light ribbons

interface TrailSample {
  x: number;
  z: number;
  yaw: number;
  life: number;
}

export function LightCycle({
  stateRef,
  color = '#3ff0ff',
}: {
  stateRef: React.MutableRefObject<CycleRenderState>;
  color?: string;
}) {
  const bikeGroup = useRef<THREE.Group>(null!);
  const bodyTilt = useRef<THREE.Group>(null!);
  const handlebarRef = useRef<THREE.Group>(null!);
  const flameLRef = useRef<THREE.Mesh>(null!);
  const flameRRef = useRef<THREE.Mesh>(null!);
  const wheelF = useRef<THREE.Mesh>(null!);
  const wheelR = useRef<THREE.Mesh>(null!);
  const trailMesh = useRef<THREE.InstancedMesh>(null!);

  const mats = useMemo(() => ({
    hull: makeRelicMaterial({ color: '#566ca8', map: getPs1Texture('armor_plate'), matcap: 'steel', matcapStrength: 0.65, emissive: '#162c54', emissiveIntensity: 0.42 }),
    trim: makeCurvedBasicMaterial({ color }),
    accent: makeCurvedBasicMaterial({ color: '#ff4fd8' }),
    core: makeCurvedBasicMaterial({ color: '#e8fbff' }),
    hub: makeRelicMaterial({ color: '#ffd97a', map: getPs1Texture('armor_plate'), matcap: 'gold', matcapStrength: 0.85, emissive: '#6e470d', emissiveIntensity: 0.25 }),
    trail: makeCurvedBasicMaterial({ color, transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending, depthWrite: false }),
  }), [color]);

  const trail = useMemo(() => {
    const samples: TrailSample[] = Array.from({ length: TRAIL_CAP }, () => ({ x: 0, z: 0, yaw: 0, life: 0 }));
    return {
      samples,
      head: 0,
      lastX: 0,
      lastZ: 0,
      hasPrev: false,
      obj: new THREE.Object3D(),
    };
  }, []);

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05);
    const st = stateRef.current;

    if (bikeGroup.current) {
      bikeGroup.current.visible = st.active;
      if (st.active) {
        bikeGroup.current.position.set(st.x, 0, st.z);
        bikeGroup.current.rotation.y = st.yaw;
      }
    }
    if (bodyTilt.current && st.active) {
      const spd01 = THREE.MathUtils.clamp(st.speed / 56, 0, 1);
      const bob = Math.sin(clock.elapsedTime * (16 + spd01 * 22)) * (0.008 + spd01 * 0.014);
      const targetPitch = st.turbo ? -0.055 : st.speed > 4 ? -spd01 * 0.025 : 0.01;
      bodyTilt.current.position.y = bob;
      bodyTilt.current.rotation.x = THREE.MathUtils.lerp(bodyTilt.current.rotation.x, targetPitch, 1 - Math.exp(-10 * dt));
      bodyTilt.current.rotation.z = st.lean;
    }
    if (handlebarRef.current && st.active) {
      handlebarRef.current.rotation.y = THREE.MathUtils.lerp(
        handlebarRef.current.rotation.y,
        -st.lean * 0.45,
        1 - Math.exp(-14 * dt),
      );
    }
    for (const fRef of [flameLRef, flameRRef]) {
      if (!fRef.current || !st.active) continue;
      const spd01 = THREE.MathUtils.clamp(st.speed / 50, 0, 1);
      const showFlame = st.speed > 3 || st.turbo;
      fRef.current.visible = showFlame;
      if (showFlame) {
        const flicker = 0.85 + Math.sin(clock.elapsedTime * 48) * 0.22;
        const lenScale = (st.turbo ? 1.85 : 0.45 + spd01 * 0.9) * flicker;
        const radScale = st.turbo ? 1.25 : 0.72 + spd01 * 0.35;
        fRef.current.scale.set(radScale, lenScale, radScale);
      }
    }
    const spin = st.speed * dt * 1.45;
    if (wheelF.current && st.active) wheelF.current.rotation.x += spin;
    if (wheelR.current && st.active) wheelR.current.rotation.x += spin;

    // Update twin curved Hard-Light ribbon trail ring buffer
    const tm = trailMesh.current;
    if (!tm) return;

    if (st.active && st.speed > 4) {
      if (!trail.hasPrev) {
        trail.lastX = st.x;
        trail.lastZ = st.z;
        trail.hasPrev = true;
      } else if (Math.hypot(st.x - trail.lastX, st.z - trail.lastZ) >= 1.15) {
        const s = trail.samples[trail.head];
        s.x = st.x;
        s.z = st.z;
        s.yaw = st.yaw;
        s.life = st.turbo ? 1.1 : 0.85;
        trail.head = (trail.head + 1) % TRAIL_CAP;
        trail.lastX = st.x;
        trail.lastZ = st.z;
      }
    } else if (!st.active) {
      trail.hasPrev = false;
    }

    const o = trail.obj;
    let anyVisible = false;
    for (let i = 0; i < TRAIL_CAP; i++) {
      const s = trail.samples[i];
      if (s.life > 0) {
        s.life = Math.max(0, s.life - dt * 1.15);
      }
      const rx = Math.cos(s.yaw);
      const rz = -Math.sin(s.yaw);
      for (let side = 0; side < 2; side++) {
        const idx = i * 2 + side;
        if (s.life <= 0.02) {
          o.position.set(0, -100, 0);
          o.scale.set(0.001, 0.001, 0.001);
        } else {
          anyVisible = true;
          const lat = side === 0 ? -0.36 : 0.36;
          o.position.set(s.x + rx * lat, 0.28 * s.life, s.z + rz * lat);
          o.rotation.set(0, s.yaw, 0);
          o.scale.set(0.08, 0.44 * s.life, 1.35);
        }
        o.updateMatrix();
        tm.setMatrixAt(idx, o.matrix);
      }
    }
    tm.visible = anyVisible;
    if (anyVisible) tm.instanceMatrix.needsUpdate = true;
  });

  return (
    <group>
      <group ref={bikeGroup} visible={false}>
        <group ref={bodyTilt}>
          {/* Lower chassis keel */}
          <mesh position={[0, 0.44, 0]} material={mats.hull}>
            <boxGeometry args={[0.56, 0.36, 2.35]} />
          </mesh>
          {/* Upper angular fairing nose */}
          <mesh position={[0, 0.68, 0.42]} rotation={[0.24, 0, 0]} material={mats.hull}>
            <boxGeometry args={[0.52, 0.28, 1.15]} />
          </mesh>
          {/* Glowing front canopy visor */}
          <mesh position={[0, 0.82, 0.55]} rotation={[0.42, 0, 0]} material={mats.trim}>
            <boxGeometry args={[0.42, 0.14, 0.72]} />
          </mesh>
          {/* Steering clip-on handlebar assembly + twin illuminated grips */}
          <group ref={handlebarRef} position={[0, 0.84, 0.46]}>
            <mesh material={mats.hull}>
              <boxGeometry args={[0.58, 0.045, 0.06]} />
            </mesh>
            {([-0.31, 0.31] as const).map((gx) => (
              <mesh key={`grip-${gx}`} position={[gx, -0.02, -0.04]} rotation={[0.1, gx > 0 ? -0.22 : 0.22, Math.PI / 2]} material={mats.trim}>
                <cylinderGeometry args={[0.026, 0.026, 0.16, 6]} />
              </mesh>
            ))}
          </group>
          {/* Rear cowling stabilizer & dual booster pods */}
          <mesh position={[0, 0.78, -0.78]} rotation={[-0.25, 0, 0]} material={mats.hull}>
            <boxGeometry args={[0.58, 0.32, 0.75]} />
          </mesh>
          {/* Twin rearset footpegs for planted riding stance */}
          {([-0.31, 0.31] as const).map((px) => (
            <mesh key={`peg-${px}`} position={[px, 0.30, -0.20]} rotation={[0, 0, Math.PI / 2]} material={mats.core}>
              <cylinderGeometry args={[0.022, 0.022, 0.14, 6]} />
            </mesh>
          ))}
          {([-0.24, 0.24] as const).map((lx) => (
            <group key={lx}>
              <mesh position={[lx, 0.48, 0]} material={mats.trim}>
                <boxGeometry args={[0.09, 0.1, 2.2]} />
              </mesh>
              <mesh position={[lx, 0.62, -1.12]} material={mats.accent}>
                <boxGeometry args={[0.14, 0.14, 0.28]} />
              </mesh>
            </group>
          ))}
          {/* Dynamic turbo thruster flame cones */}
          <mesh ref={flameLRef} position={[-0.24, 0.62, -1.32]} rotation={[-Math.PI / 2, 0, 0]} visible={false} material={mats.trim}>
            <coneGeometry args={[0.09, 0.56, 6]} />
          </mesh>
          <mesh ref={flameRRef} position={[0.24, 0.62, -1.32]} rotation={[-Math.PI / 2, 0, 0]} visible={false} material={mats.trim}>
            <coneGeometry args={[0.09, 0.56, 6]} />
          </mesh>
          {/* Twin Octagonal Hard-Light Wheels */}
          <mesh ref={wheelF} position={[0, 0.42, 1.05]} rotation={[0, 0, Math.PI / 2]} material={mats.trim}>
            <cylinderGeometry args={[0.42, 0.42, 0.24, 8]} />
          </mesh>
          <mesh position={[0, 0.42, 1.05]} rotation={[0, 0, Math.PI / 2]} material={mats.hub}>
            <cylinderGeometry args={[0.2, 0.2, 0.26, 8]} />
          </mesh>
          <mesh ref={wheelR} position={[0, 0.42, -0.95]} rotation={[0, 0, Math.PI / 2]} material={mats.trim}>
            <cylinderGeometry args={[0.44, 0.44, 0.3, 8]} />
          </mesh>
          <mesh position={[0, 0.42, -0.95]} rotation={[0, 0, Math.PI / 2]} material={mats.hub}>
            <cylinderGeometry args={[0.22, 0.22, 0.32, 8]} />
          </mesh>
        </group>
      </group>

      <instancedMesh ref={trailMesh} args={[undefined, undefined, SEG_COUNT]} material={mats.trail} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
      </instancedMesh>
    </group>
  );
}
