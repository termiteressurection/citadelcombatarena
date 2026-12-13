import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { makeCurvedBasicMaterial, patchCurvedMaterial } from '../art/curvature';

function hash(seed: number, i: number, salt = 0): number {
  let h = (Math.imul(seed, 374761393) + Math.imul(i + 1, 668265263) + Math.imul(salt + 1, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

interface Piece {
  geo: THREE.BufferGeometry;
  matrix: THREE.Matrix4;
  color: string;
}

function mergePieces(pieces: Piece[]): THREE.BufferGeometry {
  const parts: { pos: Float32Array; norm: Float32Array; count: number; col: THREE.Color }[] = [];
  let total = 0;
  for (const p of pieces) {
    const g = p.geo.index ? p.geo.toNonIndexed() : p.geo.clone();
    g.applyMatrix4(p.matrix);
    g.computeVertexNormals();
    const pos = g.getAttribute('position') as THREE.BufferAttribute;
    const norm = g.getAttribute('normal') as THREE.BufferAttribute;
    parts.push({
      pos: pos.array as Float32Array,
      norm: norm.array as Float32Array,
      count: pos.count,
      col: new THREE.Color(p.color),
    });
    total += pos.count;
    if (p.geo.index || g !== p.geo) g.dispose();
  }
  const positions = new Float32Array(total * 3);
  const normals = new Float32Array(total * 3);
  const colors = new Float32Array(total * 3);
  let off = 0;
  for (const part of parts) {
    positions.set(part.pos, off * 3);
    normals.set(part.norm, off * 3);
    for (let i = 0; i < part.count; i++) {
      const idx = (off + i) * 3;
      colors[idx] = part.col.r;
      colors[idx + 1] = part.col.g;
      colors[idx + 2] = part.col.b;
    }
    off += part.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  out.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return out;
}

let cachedGeos: {
  citizenBody: THREE.BufferGeometry;
  citizenTrim: THREE.BufferGeometry;
  shuttleHull: THREE.BufferGeometry;
  shuttleGlow: THREE.BufferGeometry;
} | null = null;

function getCrowdGeos() {
  if (cachedGeos) return cachedGeos;
  const dummy = new THREE.Object3D();

  // File-Type Townsfolk Body (dark slate tunic/boots + faceted torso + pale visor head)
  const leg = new THREE.BoxGeometry(0.16, 0.62, 0.18);
  const torso = new THREE.CylinderGeometry(0.24, 0.3, 0.72, 6);
  const head = new THREE.DodecahedronGeometry(0.21, 0);
  const bodyPieces: Piece[] = [];
  for (const sx of [-0.12, 0.12]) {
    dummy.position.set(sx, 0.31, 0);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    bodyPieces.push({ geo: leg, matrix: dummy.matrix.clone(), color: '#1b2347' });
  }
  dummy.position.set(0, 0.96, 0);
  dummy.updateMatrix();
  bodyPieces.push({ geo: torso, matrix: dummy.matrix.clone(), color: '#27315c' });
  dummy.position.set(0, 1.54, 0.02);
  dummy.scale.set(0.95, 1.05, 1);
  dummy.updateMatrix();
  bodyPieces.push({ geo: head, matrix: dummy.matrix.clone(), color: '#dceeff' });
  leg.dispose();
  torso.dispose();
  head.dispose();

  // Faction-tinted File-Type Overlay (shoulder mantle + chest badge + floating file-tag crest overhead)
  const shoulder = new THREE.BoxGeometry(0.68, 0.16, 0.32);
  const crest = new THREE.OctahedronGeometry(0.16, 0);
  const trimPieces: Piece[] = [];
  dummy.position.set(0, 1.24, 0);
  dummy.rotation.set(0, 0, 0);
  dummy.scale.set(1, 1, 1);
  dummy.updateMatrix();
  trimPieces.push({ geo: shoulder, matrix: dummy.matrix.clone(), color: '#ffffff' });
  dummy.position.set(0, 2.02, 0);
  dummy.scale.set(0.85, 1.25, 0.55);
  dummy.updateMatrix();
  trimPieces.push({ geo: crest, matrix: dummy.matrix.clone(), color: '#ffffff' });
  shoulder.dispose();
  crest.dispose();

  // Sleek Hover-Shuttle / Data-Skiff Hull
  const mainHull = new THREE.BoxGeometry(1.15, 0.42, 3.2);
  const wing = new THREE.BoxGeometry(2.5, 0.14, 1.05);
  const cab = new THREE.ConeGeometry(0.46, 1.35, 4);
  const hullPieces: Piece[] = [];
  dummy.position.set(0, 0, 0);
  dummy.rotation.set(0, 0, 0);
  dummy.scale.set(1, 1, 1);
  dummy.updateMatrix();
  hullPieces.push({ geo: mainHull, matrix: dummy.matrix.clone(), color: '#1b2347' });
  dummy.position.set(0, -0.02, -0.25);
  dummy.updateMatrix();
  hullPieces.push({ geo: wing, matrix: dummy.matrix.clone(), color: '#2b3668' });
  dummy.position.set(0, 0.24, 0.85);
  dummy.rotation.set(Math.PI / 2, Math.PI / 4, 0);
  dummy.scale.set(1, 1, 0.65);
  dummy.updateMatrix();
  hullPieces.push({ geo: cab, matrix: dummy.matrix.clone(), color: '#9cf6ff' });
  mainHull.dispose();
  wing.dispose();
  cab.dispose();

  // Per-instance Glowing Engine Core + Side Neon Fins
  const engine = new THREE.BoxGeometry(0.85, 0.24, 0.45);
  const strip = new THREE.BoxGeometry(2.65, 0.12, 0.26);
  const glowPieces: Piece[] = [];
  dummy.position.set(0, 0, -1.65);
  dummy.rotation.set(0, 0, 0);
  dummy.scale.set(1, 1, 1);
  dummy.updateMatrix();
  glowPieces.push({ geo: engine, matrix: dummy.matrix.clone(), color: '#ffffff' });
  dummy.position.set(0, 0.04, -0.25);
  dummy.updateMatrix();
  glowPieces.push({ geo: strip, matrix: dummy.matrix.clone(), color: '#ffffff' });
  engine.dispose();
  strip.dispose();

  cachedGeos = {
    citizenBody: mergePieces(bodyPieces),
    citizenTrim: mergePieces(trimPieces),
    shuttleHull: mergePieces(hullPieces),
    shuttleGlow: mergePieces(glowPieces),
  };
  return cachedGeos;
}

interface CrowdAgent {
  mode: 'walk' | 'stand';
  ringR: number;
  ang: number;
  angSpeed: number;
  sx: number;
  sz: number;
  yaw: number;
  phase: number;
  scale: number;
  color: string;
}

export function CityCrowds({
  centerX,
  centerZ,
  radius,
  count,
  colors,
  seed,
  mode,
}: {
  centerX: number;
  centerZ: number;
  radius: number;
  count: number;
  colors: readonly string[];
  seed: number;
  mode: 'cache' | 'capital' | 'satellite';
}) {
  const geos = useMemo(getCrowdGeos, []);
  const bodyMat = useMemo(
    () => patchCurvedMaterial(new THREE.MeshLambertMaterial({ color: '#ffffff', vertexColors: true, flatShading: true })),
    [],
  );
  const trimMat = useMemo(
    () => makeCurvedBasicMaterial({ color: '#ffffff', vertexColors: true }),
    [],
  );

  const bodyRef = useRef<THREE.InstancedMesh>(null!);
  const trimRef = useRef<THREE.InstancedMesh>(null!);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const tmpCol = useMemo(() => new THREE.Color(), []);

  const agents = useMemo<CrowdAgent[]>(() => {
    const out: CrowdAgent[] = [];
    const safeMinR = mode === 'cache' ? 7.5 : mode === 'capital' ? 9 : 6;
    for (let i = 0; i < count; i++) {
      const r1 = hash(seed, i, 1);
      const r2 = hash(seed, i, 2);
      const r3 = hash(seed, i, 3);
      const r4 = hash(seed, i, 4);
      const isStand = i % 3 === 0;
      let sx = 0;
      let sz = 0;
      let ringR = safeMinR + r1 * (radius - safeMinR);
      const ang = r2 * Math.PI * 2;
      if (isStand) {
        // Cluster folks near plaza edges, market stalls, fountain perimeter, and arena gate approach
        const clusterAngle = (Math.floor(r1 * 8) / 8) * Math.PI * 2 + 0.18;
        const clusterDist = mode === 'cache'
          ? 12 + (i % 5) * 9.5
          : mode === 'capital'
            ? 14 + (i % 4) * 8.5
            : 8 + (i % 3) * 5.2;
        sx = centerX + Math.cos(clusterAngle) * clusterDist + (r3 - 0.5) * 4.5;
        sz = centerZ + Math.sin(clusterAngle) * clusterDist + (r4 - 0.5) * 4.5;
        if (mode === 'cache' && Math.abs(sx) < 5.5) sx += sx >= 0 ? 6.5 : -6.5;
      } else {
        if (mode === 'cache' && ringR < 10) ringR = 12 + r1 * 18;
        sx = centerX + Math.cos(ang) * ringR;
        sz = centerZ + Math.sin(ang) * ringR;
      }
      out.push({
        mode: isStand ? 'stand' : 'walk',
        ringR,
        ang,
        angSpeed: ((i % 2 === 0 ? 1 : -1) * (1.8 + r3 * 2.2)) / Math.max(8, ringR),
        sx,
        sz,
        yaw: r4 * Math.PI * 2,
        phase: i * 0.91,
        scale: 0.88 + r3 * 0.24,
        color: colors[i % colors.length],
      });
    }
    return out;
  }, [centerX, centerZ, radius, count, colors, seed, mode]);

  useFrame(({ clock }) => {
    const bMesh = bodyRef.current;
    const tMesh = trimRef.current;
    if (!bMesh || !tMesh) return;
    const t = clock.elapsedTime;
    bMesh.count = agents.length;
    tMesh.count = agents.length;

    for (let i = 0; i < agents.length; i++) {
      const a = agents[i];
      let wx = a.sx;
      let wz = a.sz;
      let yaw = a.yaw;
      let bobY = Math.abs(Math.sin(t * 2.4 + a.phase)) * 0.04;
      let tiltZ = 0;

      if (a.mode === 'walk') {
        const curAng = a.ang + t * a.angSpeed;
        wx = centerX + Math.cos(curAng) * a.ringR + Math.sin(t * 0.4 + a.phase) * 1.1;
        wz = centerZ + Math.sin(curAng) * a.ringR + Math.cos(t * 0.4 + a.phase) * 1.1;
        if (mode === 'cache' && Math.abs(wx - centerX) < 4.5 && Math.abs(wz - centerZ) < 62) {
          wx += wx >= centerX ? 4.8 : -4.8;
        }
        yaw = (a.angSpeed >= 0 ? -curAng : -curAng + Math.PI);
        bobY = Math.abs(Math.sin(t * 7.2 + a.phase)) * 0.1;
        tiltZ = Math.sin(t * 7.2 + a.phase) * 0.045;
      } else {
        yaw = a.yaw + Math.sin(t * 0.8 + a.phase) * 0.35;
      }

      dummy.position.set(wx, bobY, wz);
      dummy.rotation.set(0, yaw, tiltZ);
      dummy.scale.setScalar(a.scale);
      dummy.updateMatrix();
      bMesh.setMatrixAt(i, dummy.matrix);
      tMesh.setMatrixAt(i, dummy.matrix);
      tmpCol.set(a.color);
      tMesh.setColorAt(i, tmpCol);
    }
    bMesh.instanceMatrix.needsUpdate = true;
    tMesh.instanceMatrix.needsUpdate = true;
    if (tMesh.instanceColor) tMesh.instanceColor.needsUpdate = true;
  });

  return (
    <group>
      <instancedMesh ref={bodyRef} args={[geos.citizenBody, bodyMat, count]} count={0} frustumCulled={false} />
      <instancedMesh ref={trimRef} args={[geos.citizenTrim, trimMat, count]} count={0} frustumCulled={false} />
    </group>
  );
}

export function CitySkyTraffic({
  centerX,
  centerZ,
  radius,
  count,
  colors,
  seed,
}: {
  centerX: number;
  centerZ: number;
  radius: number;
  count: number;
  colors: readonly string[];
  seed: number;
}) {
  const geos = useMemo(getCrowdGeos, []);
  const hullMat = useMemo(
    () => patchCurvedMaterial(new THREE.MeshLambertMaterial({ color: '#ffffff', vertexColors: true, flatShading: true })),
    [],
  );
  const glowMat = useMemo(
    () => makeCurvedBasicMaterial({ color: '#ffffff', vertexColors: true }),
    [],
  );
  const hullRef = useRef<THREE.InstancedMesh>(null!);
  const glowRef = useRef<THREE.InstancedMesh>(null!);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const tmpCol = useMemo(() => new THREE.Color(), []);

  const crafts = useMemo(() => {
    return Array.from({ length: count }, (_, i) => {
      const r1 = hash(seed, i, 21);
      const r2 = hash(seed, i, 22);
      const r3 = hash(seed, i, 23);
      return {
        laneKind: i % 3, // 0 = N/S skyway, 1 = E/W skyway, 2 = orbital loop
        dir: i % 2 === 0 ? 1 : -1,
        laneOffset: (r1 - 0.5) * radius * 1.4,
        orbitR: radius * (0.35 + r1 * 0.65),
        alt: 18 + (i % 4) * 11 + r2 * 6,
        speed: 14 + r3 * 22,
        phase: r2 * 200,
        scale: 0.78 + r1 * 0.45,
        color: colors[i % colors.length],
      };
    });
  }, [count, radius, colors, seed]);

  useFrame(({ clock }) => {
    const hMesh = hullRef.current;
    const gMesh = glowRef.current;
    if (!hMesh || !gMesh) return;
    const t = clock.elapsedTime;
    const span = radius * 2.2;
    const halfSpan = span * 0.5;
    hMesh.count = crafts.length;
    gMesh.count = crafts.length;

    for (let i = 0; i < crafts.length; i++) {
      const c = crafts[i];
      let wx = centerX;
      let wz = centerZ;
      let yaw = 0;
      let roll = 0;

      if (c.laneKind === 0) {
        const prog = ((t * c.speed + c.phase) % span) - halfSpan;
        wx = centerX + c.laneOffset;
        wz = centerZ + prog * c.dir;
        yaw = c.dir > 0 ? 0 : Math.PI;
      } else if (c.laneKind === 1) {
        const prog = ((t * c.speed + c.phase) % span) - halfSpan;
        wx = centerX + prog * c.dir;
        wz = centerZ + c.laneOffset;
        yaw = c.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
      } else {
        const w = (c.speed / Math.max(18, c.orbitR)) * c.dir;
        const a = t * w + c.phase;
        wx = centerX + Math.cos(a) * c.orbitR;
        wz = centerZ + Math.sin(a) * c.orbitR;
        yaw = c.dir > 0 ? -a : -a + Math.PI;
        roll = c.dir * 0.24;
      }

      dummy.position.set(wx, c.alt + Math.sin(t * 1.4 + i) * 0.85, wz);
      dummy.rotation.set(0, yaw, roll);
      dummy.scale.setScalar(c.scale);
      dummy.updateMatrix();
      hMesh.setMatrixAt(i, dummy.matrix);
      gMesh.setMatrixAt(i, dummy.matrix);
      tmpCol.set(c.color);
      gMesh.setColorAt(i, tmpCol);
    }
    hMesh.instanceMatrix.needsUpdate = true;
    gMesh.instanceMatrix.needsUpdate = true;
    if (gMesh.instanceColor) gMesh.instanceColor.needsUpdate = true;
  });

  return (
    <group>
      <instancedMesh ref={hullRef} args={[geos.shuttleHull, hullMat, count]} count={0} frustumCulled={false} />
      <instancedMesh ref={glowRef} args={[geos.shuttleGlow, glowMat, count]} count={0} frustumCulled={false} />
    </group>
  );
}
