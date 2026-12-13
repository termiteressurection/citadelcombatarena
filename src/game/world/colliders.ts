export interface Circle { x: number; z: number; r: number }
export interface BoxCollider { minX: number; maxX: number; minZ: number; maxZ: number }
export interface Bounds { minX: number; maxX: number; minZ: number; maxZ: number }
export interface Point { x: number; z: number }

/** Push a circle (centre p, radius) out of every solid circle. Mutates p. */
export function resolveCircles(p: Point, radius: number, solids: readonly Circle[]): void {
  for (const c of solids) {
    const dx = p.x - c.x;
    const dz = p.z - c.z;
    const min = radius + c.r;
    const d2 = dx * dx + dz * dz;
    if (d2 >= min * min) continue;
    const d = Math.sqrt(d2) || 1e-6;
    p.x = c.x + (dx / d) * min;
    p.z = c.z + (dz / d) * min;
  }
}

/** Push a circle (centre p, radius) out of every solid axis-aligned box. Mutates p; returns true if pushed. */
export function resolveBoxes(p: Point, radius: number, boxes: readonly BoxCollider[]): boolean {
  let collided = false;
  for (const b of boxes) {
    if (p.x >= b.minX && p.x <= b.maxX && p.z >= b.minZ && p.z <= b.maxZ) {
      collided = true;
      const dLeft = p.x - b.minX;
      const dRight = b.maxX - p.x;
      const dFront = p.z - b.minZ;
      const dBack = b.maxZ - p.z;
      const m = Math.min(dLeft, dRight, dFront, dBack);
      if (m === dLeft) p.x = b.minX - radius;
      else if (m === dRight) p.x = b.maxX + radius;
      else if (m === dFront) p.z = b.minZ - radius;
      else p.z = b.maxZ + radius;
      continue;
    }
    const cx = Math.max(b.minX, Math.min(b.maxX, p.x));
    const cz = Math.max(b.minZ, Math.min(b.maxZ, p.z));
    const dx = p.x - cx;
    const dz = p.z - cz;
    const d2 = dx * dx + dz * dz;
    if (d2 >= radius * radius) continue;
    collided = true;
    const d = Math.sqrt(d2) || 1e-6;
    p.x = cx + (dx / d) * radius;
    p.z = cz + (dz / d) * radius;
  }
  return collided;
}

export function isFreeOfBoxes(x: number, z: number, margin: number, boxes: readonly BoxCollider[]): boolean {
  for (const b of boxes) {
    if (x >= b.minX - margin && x <= b.maxX + margin && z >= b.minZ - margin && z <= b.maxZ + margin) {
      return false;
    }
  }
  return true;
}

export function clampBounds(p: Point, radius: number, b: Bounds): void {
  p.x = Math.min(b.maxX - radius, Math.max(b.minX + radius, p.x));
  p.z = Math.min(b.maxZ - radius, Math.max(b.minZ + radius, p.z));
}

export function isFree(x: number, z: number, margin: number, solids: readonly Circle[], b: Bounds): boolean {
  if (x < b.minX + margin || x > b.maxX - margin || z < b.minZ + margin || z > b.maxZ - margin) return false;
  return solids.every((c) => Math.hypot(x - c.x, z - c.z) > c.r + margin);
}
