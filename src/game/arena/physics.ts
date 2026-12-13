import RAPIER from '@dimforge/rapier3d-compat';

export { RAPIER };
export const ARENA_RADIUS = 18;
export const STAGE_HALF_X = 11.5;
export const STAGE_HALF_Z = 5.6;
export const GROUP_WORLD = 0x0001;
export const GROUP_RAGDOLL = 0x0002;
/** membership in the high 16 bits, filter in the low 16 */
export const WORLD_GROUPS = (GROUP_WORLD << 16) | 0xffff;
export const RAGDOLL_GROUPS = (GROUP_RAGDOLL << 16) | GROUP_WORLD; // ragdolls hit the world, never each other

let ready: Promise<void> | null = null;
export function initPhysics(): Promise<void> {
  ready ??= RAPIER.init();
  return ready;
}

/** Floor plus 4 rectangular Shadow-Box arena walls so ragdolls & debris stay framed inside the pit. */
export function createArenaWorld(): RAPIER.World {
  const world = new RAPIER.World({ x: 0, y: -20, z: 0 });
  world.timestep = 1 / 60;
  world.createCollider(
    RAPIER.ColliderDesc.cuboid(120, 0.5, 120)
      .setTranslation(0, -0.5, 0)
      .setFriction(0.9)
      .setRestitution(0.15)
      .setCollisionGroups(WORLD_GROUPS),
  );

  // Left & Right shadow-box tunnel walls
  for (const sx of [-1, 1] as const) {
    world.createCollider(
      RAPIER.ColliderDesc.cuboid(0.6, 4.0, STAGE_HALF_Z + 1.4)
        .setTranslation(sx * (STAGE_HALF_X + 0.65), 3.0, 0)
        .setCollisionGroups(WORLD_GROUPS),
    );
  }
  // Back & Front invisible/solid containment walls for ragdolls & severed pieces
  for (const sz of [-1, 1] as const) {
    world.createCollider(
      RAPIER.ColliderDesc.cuboid(STAGE_HALF_X + 1.4, 4.0, 0.6)
        .setTranslation(0, 3.0, sz * (STAGE_HALF_Z + 0.65))
        .setCollisionGroups(WORLD_GROUPS),
    );
  }
  return world;
}
