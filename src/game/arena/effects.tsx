import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { Atk } from './combat';
import { moveOf, type MoveMotion, type StyleId } from './styles';
import { makeCurvedBasicMaterial } from '../art/curvature';
import { evalEase } from '../art/gladiatorAnim';

interface Shard { x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number; max: number; s: number; color: THREE.Color }

/** Neon shatter: cheap ballistic shards drawn through one InstancedMesh. */
export class ShardPool {
  static readonly CAP = 900;
  private shards: Shard[] = [];
  private dummy = new THREE.Object3D();

  burst(x: number, y: number, z: number, n: number, speed: number, color: string, dirX = 0, dirZ = 0): void {
    const c = new THREE.Color(color);
    for (let i = 0; i < n; i++) {
      if (this.shards.length >= ShardPool.CAP) this.shards.shift();
      const a = Math.random() * Math.PI * 2, e = Math.random() * 0.9 + 0.1;
      const sp = speed * (0.4 + Math.random() * 0.8);
      this.shards.push({
        x, y, z,
        vx: Math.cos(a) * sp * e + dirX * speed * 0.5, vy: Math.random() * sp * 0.9 + 1.5, vz: Math.sin(a) * sp * e + dirZ * speed * 0.5,
        life: 0, max: 0.7 + Math.random() * 0.7, s: 0.055 + Math.random() * 0.09, color: Math.random() < 0.25 ? new THREE.Color('#ffffff') : c,
      });
    }
  }

  get count(): number { return this.shards.length; }

  update(dt: number, mesh: THREE.InstancedMesh): void {
    let w = 0;
    for (let i = 0; i < this.shards.length; i++) {
      const s = this.shards[i];
      s.life += dt;
      if (s.life >= s.max) continue;
      s.vy -= 16 * dt;
      s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt;
      if (s.y < 0.05) { s.y = 0.05; s.vy *= -0.4; s.vx *= 0.7; s.vz *= 0.7; }
      const k = 1 - s.life / s.max;
      this.dummy.position.set(s.x, s.y, s.z);
      this.dummy.rotation.set(s.life * 9, s.life * 7, 0);
      this.dummy.scale.setScalar(s.s * k * 1.45);
      this.dummy.updateMatrix();
      mesh.setMatrixAt(w, this.dummy.matrix);
      mesh.setColorAt(w, s.color);
      this.shards[w++] = s;
    }
    this.shards.length = w;
    mesh.count = w;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }
}

export type SlashKind = Atk | 'parry';

interface SlashSlot {
  active: boolean;
  x: number;
  y: number;
  z: number;
  yaw: number;
  kind: SlashKind;
  style: StyleId;
  motion?: MoveMotion;
  color: THREE.Color;
  life: number;
  max: number;
}

/** Builds a tapered crescent-wedge smear geometry (razor point at tail -> blazing edge at head). */
function buildTaperedCrescentGeo(rInnerBase: number, rOuterMax: number, sweepRad: number, segs = 22, isCore = false): THREE.BufferGeometry {
  const pos: number[] = [];
  const col: number[] = [];
  const cHeadOuter = new THREE.Color('#ffffff');
  const cMidOuter = new THREE.Color('#ffffff');
  const cTail = new THREE.Color('#8ea2d6');
  const cInner = new THREE.Color('#4a547d');

  const pt = (i: number, edge: 'in' | 'out') => {
    const t = i / segs; // 0 = tail, 1 = leading razor edge
    const ang = -sweepRad * 0.55 + t * sweepRad;
    const widthGrow = Math.pow(t, 0.45) * (1 - Math.pow(Math.max(0, t - 0.94) / 0.06, 2) * 0.35);
    const span = (rOuterMax - rInnerBase) * (isCore ? 0.42 : 1.0);
    const rOut = rInnerBase + 0.14 + (rOuterMax - (rInnerBase + 0.14)) * widthGrow;
    const rIn = isCore ? rOut - Math.max(0.08, span * widthGrow) : THREE.MathUtils.lerp(rOut - 0.04, rInnerBase, Math.pow(t, 0.35));
    const r = edge === 'out' ? rOut : rIn;
    const x = Math.sin(ang) * r;
    const z = Math.cos(ang) * r;
    const c = edge === 'out'
      ? cTail.clone().lerp(t > 0.52 ? cHeadOuter : cMidOuter, Math.pow(t, 0.38))
      : cTail.clone().lerp(cInner, 0.55);
    return { x, y: 0, z, c };
  };

  const pushTri = (a: ReturnType<typeof pt>, b: ReturnType<typeof pt>, c: ReturnType<typeof pt>) => {
    pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    col.push(a.c.r, a.c.g, a.c.b, b.c.r, b.c.g, b.c.b, c.c.r, c.c.g, c.c.b);
  };

  for (let i = 0; i < segs; i++) {
    const i0 = pt(i, 'in'), o0 = pt(i, 'out');
    const i1 = pt(i + 1, 'in'), o1 = pt(i + 1, 'out');
    pushTri(i0, o0, o1);
    pushTri(i0, o1, i1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

/** Curved neon blade ribbons and bash/parry shockwaves, pooled with zero per-frame allocations. */
export class SlashPool {
  static readonly CAP = 10;
  readonly slots: SlashSlot[] = Array.from({ length: SlashPool.CAP }, () => ({
    active: false, x: 0, y: 1.25, z: 0, yaw: 0, kind: 'light', style: 'murmillo', color: new THREE.Color('#ffffff'), life: 0, max: 0.18,
  }));

  spawn(x: number, z: number, yaw: number, kind: SlashKind, color: string, style: StyleId = 'murmillo', motion?: MoveMotion): void {
    let slot = this.slots.find((s) => !s.active);
    if (!slot) {
      slot = this.slots.reduce((a, b) => (a.life / a.max > b.life / b.max ? a : b));
    }
    slot.active = true;
    slot.x = x;
    slot.y = kind === 'bash' || kind === 'parry' ? 1.15 : 1.28;
    slot.z = z;
    slot.yaw = yaw;
    slot.kind = kind;
    slot.style = style;
    slot.motion = motion;
    slot.color.set(color);
    slot.life = 0;
    slot.max = kind === 'heavy' || kind === 'light3' ? 0.24 : kind === 'parry' ? 0.28 : 0.18;
  }

  update(dt: number): void {
    for (const s of this.slots) {
      if (!s.active) continue;
      s.life += dt;
      if (s.life >= s.max) s.active = false;
    }
  }
}

export function SlashRibbons({ pool }: { pool: SlashPool }) {
  const roots = useRef<(THREE.Group | null)[]>([]);
  const inkArcs = useRef<(THREE.Mesh | null)[]>([]);
  const arcs = useRef<(THREE.Mesh | null)[]>([]);
  const coreArcs = useRef<(THREE.Mesh | null)[]>([]);
  const arcs2 = useRef<(THREE.Mesh | null)[]>([]);
  const coreArcs2 = useRef<(THREE.Mesh | null)[]>([]);
  const rings = useRef<(THREE.Mesh | null)[]>([]);
  const lances = useRef<(THREE.Mesh | null)[]>([]);

  const { arcGeo, coreArcGeo, ringGeo, lanceGeo, inkMats, mats, coreMats } = useMemo(() => {
    const a = buildTaperedCrescentGeo(0.92, 2.52, 2.38, 22, false);
    const ca = buildTaperedCrescentGeo(1.38, 2.58, 2.15, 22, true);
    const r = new THREE.RingGeometry(0.45, 0.96, 24);
    r.rotateX(-Math.PI / 2);
    const l = new THREE.ConeGeometry(0.24, 2.8, 5);
    l.translate(0, 1.4, 0);
    l.rotateX(Math.PI / 2);
    const ims = Array.from({ length: SlashPool.CAP }, () => makeCurvedBasicMaterial({
      color: '#080612', transparent: true, opacity: 0,
      depthWrite: false, side: THREE.DoubleSide,
    }));
    const ms = Array.from({ length: SlashPool.CAP }, () => makeCurvedBasicMaterial({
      color: '#ffffff', transparent: true, opacity: 0, vertexColors: true,
      blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    }));
    const cms = Array.from({ length: SlashPool.CAP }, () => makeCurvedBasicMaterial({
      color: '#ffffff', transparent: true, opacity: 0, vertexColors: true,
      blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    }));
    return { arcGeo: a, coreArcGeo: ca, ringGeo: r, lanceGeo: l, inkMats: ims, mats: ms, coreMats: cms };
  }, []);

  useFrame(() => {
    for (let i = 0; i < SlashPool.CAP; i++) {
      const s = pool.slots[i];
      const root = roots.current[i];
      const ink = inkArcs.current[i];
      const arc = arcs.current[i];
      const core = coreArcs.current[i];
      const arc2 = arcs2.current[i];
      const core2 = coreArcs2.current[i];
      const ring = rings.current[i];
      const lance = lances.current[i];
      if (!root || !ink || !arc || !core || !arc2 || !core2 || !ring || !lance) continue;
      if (!s.active) {
        root.visible = false;
        continue;
      }
      root.visible = true;
      root.position.set(s.x, s.y, s.z);
      root.rotation.set(0, s.yaw, 0);

      const p = Math.min(1, s.life / s.max);
      const whip = evalEase('easeOutExpo', Math.min(1, p * 1.45));
      const fade = Math.pow(1 - p, 1.65);
      inkMats[i].opacity = fade * 0.56;
      const mat = mats[i];
      mat.color.copy(s.color);
      mat.opacity = fade * 0.96;
      coreMats[i].opacity = fade * 0.92;

      const motion = s.kind === 'parry' ? 'parry' : s.motion ?? moveOf(s.style, s.kind).motion;
      arc2.visible = false;
      core2.visible = false;

      if (motion === 'bash' || motion === 'parry' || motion === 'netThrow') {
        ink.visible = false;
        arc.visible = false;
        core.visible = false;
        lance.visible = false;
        ring.visible = true;
        const sc = s.kind === 'parry' ? 0.78 + whip * 3.15 : motion === 'netThrow' ? 0.92 + whip * 3.85 : 0.68 + whip * 2.15;
        ring.scale.setScalar(sc);
      } else if (motion === 'thrust') {
        ink.visible = false;
        arc.visible = false;
        core.visible = false;
        ring.visible = false;
        lance.visible = true;
        const heavyThrust = s.kind === 'heavy' || s.kind === 'light3';
        const fwdBoost = 0.65 + whip * (heavyThrust ? 1.25 : 0.72);
        lance.position.set(0, 0.04, 0.35 + whip * 0.92);
        lance.scale.set(heavyThrust ? 1.38 : 0.92, heavyThrust ? 1.38 : 0.92, fwdBoost * (s.kind === 'heavy' ? 1.45 : 1.0));
      } else {
        ink.visible = true;
        arc.visible = true;
        core.visible = true;
        ring.visible = motion === 'crush' && p > 0.14;
        lance.visible = motion === 'twinCross';
        arc.position.set(0, 0, 0);
        const stScale = s.style === 'executioner' ? 1.40 : s.style === 'dimachaerus' ? 0.96 : 1.0;

        if (motion === 'sweep') {
          arc.rotation.set(0, THREE.MathUtils.lerp(-0.98, 0.98, whip), 0.14);
          arc.scale.setScalar(1.38 * stScale);
        } else if (motion === 'crush' || motion === 'overhead') {
          arc.rotation.set(THREE.MathUtils.lerp(-0.56, 0.44, whip), 0, Math.PI / 2);
          arc.position.set(0, 0.20, 0);
          arc.scale.setScalar((motion === 'crush' ? 1.32 : 1.18) * stScale);
          if (ring.visible) ring.scale.setScalar(0.92 + whip * 2.8);
        } else if (motion === 'twinSlash') {
          arc.rotation.set(THREE.MathUtils.lerp(-0.52, 0.42, whip), 0, Math.PI / 2);
          arc.position.set(0.22, 0.18, 0);
          arc.scale.setScalar(1.16 * stScale);
          arc2.visible = true;
          core2.visible = true;
          arc2.rotation.copy(arc.rotation);
          arc2.position.set(-0.22, 0.18, 0);
          arc2.scale.copy(arc.scale);
        } else if (motion === 'twinCross') {
          arc.rotation.set(0, THREE.MathUtils.lerp(-0.72, 0.78, whip), 0.52);
          arc.scale.setScalar(1.22 * stScale);
          arc2.visible = true;
          core2.visible = true;
          arc2.rotation.set(0, THREE.MathUtils.lerp(0.72, -0.78, whip), -0.52);
          arc2.position.set(0, 0, 0);
          arc2.scale.copy(arc.scale);
          lance.position.set(0, 0.05, 0.34);
          lance.scale.set(1.2, 0.7, 0.8 + whip * 0.55);
        } else if (motion === 'backhand') {
          arc.rotation.set(0, THREE.MathUtils.lerp(0.68, -0.68, whip), -0.26);
          arc.scale.setScalar(1.06 * stScale);
        } else {
          arc.rotation.set(0, THREE.MathUtils.lerp(-0.68, 0.68, whip), 0.26);
          arc.scale.setScalar(1.04 * stScale);
        }
        ink.position.set(arc.position.x, arc.position.y - 0.012, arc.position.z);
        ink.rotation.copy(arc.rotation);
        ink.scale.copy(arc.scale).multiplyScalar(1.04);
        core.position.copy(arc.position);
        core.rotation.copy(arc.rotation);
        core.scale.copy(arc.scale);
        if (arc2.visible) {
          core2.position.copy(arc2.position);
          core2.rotation.copy(arc2.rotation);
          core2.scale.copy(arc2.scale);
        }
      }
    }
  });

  return (
    <group>
      {pool.slots.map((_, i) => (
        <group key={i} ref={(el) => { roots.current[i] = el; }} visible={false}>
          <mesh ref={(el) => { inkArcs.current[i] = el; }} geometry={arcGeo} material={inkMats[i]} />
          <mesh ref={(el) => { arcs.current[i] = el; }} geometry={arcGeo} material={mats[i]} />
          <mesh ref={(el) => { coreArcs.current[i] = el; }} geometry={coreArcGeo} material={coreMats[i]} />
          <mesh ref={(el) => { arcs2.current[i] = el; }} geometry={arcGeo} material={mats[i]} visible={false} />
          <mesh ref={(el) => { coreArcs2.current[i] = el; }} geometry={coreArcGeo} material={coreMats[i]} visible={false} />
          <mesh ref={(el) => { rings.current[i] = el; }} geometry={ringGeo} material={mats[i]} />
          <mesh ref={(el) => { lances.current[i] = el; }} geometry={lanceGeo} material={mats[i]} />
        </group>
      ))}
    </group>
  );
}

interface ImpactSlot {
  active: boolean;
  x: number;
  y: number;
  z: number;
  color: THREE.Color;
  heavy: boolean;
  life: number;
  max: number;
  decalLife: number;
  decalMax: number;
  rot: number;
}

function buildCrossStarGeo(): THREE.BufferGeometry {
  const pos: number[] = [];
  const col: number[] = [];
  const cCenter = new THREE.Color('#ffffff');
  const cTip = new THREE.Color('#ffd866');
  const pushTri = (a: [number, number, number], b: [number, number, number], c: [number, number, number], ca: THREE.Color, cb: THREE.Color, cc: THREE.Color) => {
    pos.push(...a, ...b, ...c);
    col.push(ca.r, ca.g, ca.b, cb.r, cb.g, cb.b, cc.r, cc.g, cc.b);
  };
  const arms: [number, number, number, number][] = [
    [0, 1.0, -0.14, 0.14],
    [1.0, 0, 0.14, -0.14],
    [0, -1.0, 0.14, 0.14],
    [-1.0, 0, -0.14, -0.14],
  ];
  for (const [tx, ty, sx, sy] of arms) {
    const tip: [number, number, number] = [tx, ty, 0];
    const p1: [number, number, number] = [sx, sy, 0];
    const p2: [number, number, number] = [-sx, -sy, 0];
    pushTri([0, 0, 0], p1, tip, cCenter, cCenter, cTip);
    pushTri([0, 0, 0], tip, p2, cCenter, cTip, cCenter);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}

/** Sector-Stamp Impact: crisp 4-point Cross-Star flash + Hex-Memory fracture ring + ground scorch decal. */
export class ImpactPool {
  static readonly CAP = 8;
  readonly slots: ImpactSlot[] = Array.from({ length: ImpactPool.CAP }, () => ({
    active: false, x: 0, y: 1.25, z: 0, color: new THREE.Color('#ffc95c'),
    heavy: false, life: 0, max: 0.24, decalLife: 0, decalMax: 2.4, rot: 0,
  }));

  spawn(x: number, y: number, z: number, color: string, heavy = false): void {
    let slot = this.slots.find((s) => !s.active);
    if (!slot) {
      slot = this.slots.reduce((a, b) => (a.life / a.max > b.life / b.max ? a : b));
    }
    slot.active = true;
    slot.x = x;
    slot.y = y;
    slot.z = z;
    slot.color.set(color);
    slot.heavy = heavy;
    slot.life = 0;
    slot.max = heavy ? 0.28 : 0.20;
    slot.decalLife = heavy ? 0 : 99;
    slot.decalMax = 2.4;
    slot.rot = Math.random() * Math.PI;
  }

  update(dt: number): void {
    for (const s of this.slots) {
      if (!s.active) continue;
      s.life += dt;
      s.decalLife += dt;
      if (s.life >= s.max && (!s.heavy || s.decalLife >= s.decalMax)) {
        s.active = false;
      }
    }
  }
}

export function ImpactFlashes({ pool }: { pool: ImpactPool }) {
  const starRefs = useRef<(THREE.Mesh | null)[]>([]);
  const ringRefs = useRef<(THREE.Mesh | null)[]>([]);
  const decalRefs = useRef<(THREE.Group | null)[]>([]);

  const { starGeo, ringGeo, scorchGeo, crackGeo, starMats, ringMats, scorchMats, crackMats } = useMemo(() => {
    const sg = buildCrossStarGeo();
    const rg = new THREE.RingGeometry(0.32, 0.56, 8);
    const sc = new THREE.CircleGeometry(0.68, 8);
    sc.rotateX(-Math.PI / 2);
    const cr = new THREE.RingGeometry(0.55, 0.78, 8);
    cr.rotateX(-Math.PI / 2);

    const sms = Array.from({ length: ImpactPool.CAP }, () => makeCurvedBasicMaterial({
      color: '#ffffff', transparent: true, opacity: 0, vertexColors: true,
      blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    }));
    const rms = Array.from({ length: ImpactPool.CAP }, () => makeCurvedBasicMaterial({
      color: '#ffc95c', transparent: true, opacity: 0,
      blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    }));
    const scms = Array.from({ length: ImpactPool.CAP }, () => makeCurvedBasicMaterial({
      color: '#06040c', transparent: true, opacity: 0, depthWrite: false,
    }));
    const crms = Array.from({ length: ImpactPool.CAP }, () => makeCurvedBasicMaterial({
      color: '#ffae33', transparent: true, opacity: 0,
      blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    }));
    return { starGeo: sg, ringGeo: rg, scorchGeo: sc, crackGeo: cr, starMats: sms, ringMats: rms, scorchMats: scms, crackMats: crms };
  }, []);

  useFrame(({ camera }) => {
    for (let i = 0; i < ImpactPool.CAP; i++) {
      const s = pool.slots[i];
      const star = starRefs.current[i];
      const ring = ringRefs.current[i];
      const decal = decalRefs.current[i];
      if (!star || !ring || !decal) continue;

      if (!s.active) {
        star.visible = false;
        ring.visible = false;
        decal.visible = false;
        continue;
      }

      const burstAlive = s.life < s.max;
      star.visible = burstAlive && s.life < s.max * 0.58;
      ring.visible = burstAlive;

      if (burstAlive) {
        const p = Math.min(1, s.life / s.max);
        const sp = Math.min(1, s.life / (s.max * 0.58));
        star.position.set(s.x, s.y, s.z);
        star.quaternion.copy(camera.quaternion);
        star.rotateZ(s.rot);
        const starSc = (s.heavy ? 1.15 : 0.72) * (0.45 + Math.sin(sp * Math.PI) * 0.85);
        star.scale.setScalar(starSc);
        starMats[i].color.copy(s.color).lerp(new THREE.Color('#ffffff'), 0.45);
        starMats[i].opacity = (1 - sp) * 0.98;

        ring.position.set(s.x, s.y, s.z);
        ring.quaternion.copy(camera.quaternion);
        ring.rotateZ(s.rot * 0.5);
        ring.scale.setScalar((s.heavy ? 1.0 : 0.65) + p * (s.heavy ? 2.5 : 1.5));
        ringMats[i].color.copy(s.color);
        ringMats[i].opacity = (1 - p) * (1 - p) * 0.92;
      }

      const decalAlive = s.heavy && s.decalLife < s.decalMax;
      decal.visible = decalAlive;
      if (decalAlive) {
        const dp = Math.min(1, s.decalLife / s.decalMax);
        const fade = dp < 0.25 ? 1 : 1 - (dp - 0.25) / 0.75;
        decal.position.set(s.x, 0.036, s.z);
        decal.rotation.set(0, s.rot, 0);
        scorchMats[i].opacity = fade * 0.72;
        crackMats[i].color.copy(s.color);
        crackMats[i].opacity = fade * 0.68;
      }
    }
  });

  return (
    <group>
      {pool.slots.map((_, i) => (
        <group key={i}>
          <mesh ref={(el) => { starRefs.current[i] = el; }} visible={false} geometry={starGeo} material={starMats[i]} />
          <mesh ref={(el) => { ringRefs.current[i] = el; }} visible={false} geometry={ringGeo} material={ringMats[i]} />
          <group ref={(el) => { decalRefs.current[i] = el; }} visible={false}>
            <mesh geometry={scorchGeo} material={scorchMats[i]} />
            <mesh position={[0, 0.004, 0]} geometry={crackGeo} material={crackMats[i]} />
          </group>
        </group>
      ))}
    </group>
  );
}

interface GhostSlot {
  active: boolean;
  x: number;
  z: number;
  yaw: number;
  color: THREE.Color;
  life: number;
  max: number;
  tiltX: number;
  tiltZ: number;
}

/** Fading stick-figure dash afterimages, pooled with zero allocations. */
export class GhostPool {
  static readonly CAP = 12;
  readonly slots: GhostSlot[] = Array.from({ length: GhostPool.CAP }, () => ({
    active: false, x: 0, z: 0, yaw: 0, color: new THREE.Color('#3ff0ff'), life: 0, max: 0.26, tiltX: 0, tiltZ: 0,
  }));

  spawn(x: number, z: number, yaw: number, color: string, tiltX: number, tiltZ: number): void {
    let slot = this.slots.find((s) => !s.active);
    if (!slot) {
      slot = this.slots.reduce((a, b) => (a.life / a.max > b.life / b.max ? a : b));
    }
    slot.active = true;
    slot.x = x;
    slot.z = z;
    slot.yaw = yaw;
    slot.color.set(color);
    slot.life = 0;
    slot.max = 0.26;
    slot.tiltX = tiltX;
    slot.tiltZ = tiltZ;
  }

  update(dt: number): void {
    for (const s of this.slots) {
      if (!s.active) continue;
      s.life += dt;
      if (s.life >= s.max) s.active = false;
    }
  }
}

export function DashGhosts({ pool }: { pool: GhostPool }) {
  const roots = useRef<(THREE.Group | null)[]>([]);

  const { headGeo, torsoGeo, limbGeo, mats } = useMemo(() => ({
    headGeo: new THREE.BoxGeometry(0.075, 0.2, 0.075),
    torsoGeo: new THREE.BoxGeometry(0.1, 0.56, 0.1),
    limbGeo: new THREE.BoxGeometry(0.08, 0.72, 0.08),
    mats: Array.from({ length: GhostPool.CAP }, () => makeCurvedBasicMaterial({
      color: '#3ff0ff', transparent: true, opacity: 0,
      blending: THREE.AdditiveBlending, depthWrite: false,
    })),
  }), []);

  useFrame(() => {
    for (let i = 0; i < GhostPool.CAP; i++) {
      const s = pool.slots[i];
      const g = roots.current[i];
      if (!g) continue;
      if (!s.active) {
        g.visible = false;
        continue;
      }
      g.visible = true;
      g.position.set(s.x, 0.72, s.z);
      g.rotation.order = 'YXZ';
      g.rotation.set(s.tiltX, s.yaw, s.tiltZ);
      const p = Math.min(1, s.life / s.max);
      mats[i].color.copy(s.color);
      mats[i].opacity = (1 - p) * 0.52;
    }
  });

  return (
    <group>
      {pool.slots.map((_, i) => (
        <group key={i} ref={(el) => { roots.current[i] = el; }} visible={false}>
          <mesh position={[0, 0.85, 0]} geometry={headGeo} material={mats[i]} />
          <mesh position={[0, 0.34, 0]} geometry={torsoGeo} material={mats[i]} />
          <mesh position={[0.11, -0.35, 0]} rotation={[-0.25, 0, 0]} geometry={limbGeo} material={mats[i]} />
          <mesh position={[-0.11, -0.35, 0]} rotation={[0.25, 0, 0]} geometry={limbGeo} material={mats[i]} />
          <mesh position={[0.24, 0.32, 0.12]} rotation={[-0.6, 0, 0.2]} geometry={limbGeo} material={mats[i]} />
          <mesh position={[-0.24, 0.32, 0.12]} rotation={[-0.6, 0, -0.2]} geometry={limbGeo} material={mats[i]} />
        </group>
      ))}
    </group>
  );
}
