import { GRENADE_CONFIG } from '../data/grenades';
import { ALL_LEVELS } from '../data/levels';
import { MODES } from '../data/modes';
import { TARGETS } from '../data/targets';
import { WEAPONS } from '../data/weapons';
import { DEFAULT_WORLD_CONFIG } from './provisional-defaults';
import type {
  GrenadeConfig,
  LevelDefinition,
  ModeDefinition,
  TargetDefinition,
  WeaponDefinition,
  WorldConfig,
} from './types';

export interface ConfigValidationResult {
  valid: boolean;
  errors: string[];
}

/**
 * Section 12.4 — Startup Configuration Validator
 * Rejects duplicate IDs, negative numeric bounds, broken references, invalid unlock levels,
 * and unbounded grenade radius without silently substituting arbitrary values.
 */
export function validateConfigurations(params?: {
  modes?: ModeDefinition[];
  targets?: TargetDefinition[];
  weapons?: WeaponDefinition[];
  grenade?: GrenadeConfig;
  levels?: LevelDefinition[];
  world?: WorldConfig;
}): ConfigValidationResult {
  const modes = params?.modes ?? MODES;
  const targets = params?.targets ?? TARGETS;
  const weapons = params?.weapons ?? WEAPONS;
  const grenade = params?.grenade ?? GRENADE_CONFIG;
  const levels = params?.levels ?? ALL_LEVELS;
  const world = params?.world ?? DEFAULT_WORLD_CONFIG;

  const errors: string[] = [];

  // 1. Modes
  const modeIds = new Set<string>();
  for (const mode of modes) {
    if (modeIds.has(mode.modeId)) {
      errors.push(`Duplicate modeId detected: ${mode.modeId}`);
    }
    modeIds.add(mode.modeId);
  }

  // 2. Targets
  const targetIds = new Set<string>();
  for (const target of targets) {
    if (targetIds.has(target.targetId)) {
      errors.push(`Duplicate targetId detected: ${target.targetId}`);
    }
    targetIds.add(target.targetId);

    if (!modeIds.has(target.modeId)) {
      errors.push(`Target "${target.targetId}" references unknown modeId "${target.modeId}"`);
    }
    if (target.hitPoints <= 0) {
      errors.push(`Target "${target.targetId}" has non-positive hitPoints: ${target.hitPoints}`);
    }
    if (target.collisionRadius <= 0) {
      errors.push(`Target "${target.targetId}" has non-positive collisionRadius: ${target.collisionRadius}`);
    }
    if (target.speedMin < 0 || target.speedMax < target.speedMin) {
      errors.push(`Target "${target.targetId}" has invalid speed range [${target.speedMin}, ${target.speedMax}]`);
    }
    if (target.spawnWeight <= 0) {
      errors.push(`Target "${target.targetId}" has non-positive spawnWeight: ${target.spawnWeight}`);
    }
    if (target.pointValue < 0) {
      errors.push(`Target "${target.targetId}" has negative pointValue: ${target.pointValue}`);
    }
  }

  // 3. Weapons
  const weaponIds = new Set<string>();
  for (const weapon of weapons) {
    if (weaponIds.has(weapon.weaponId)) {
      errors.push(`Duplicate weaponId detected: ${weapon.weaponId}`);
    }
    weaponIds.add(weapon.weaponId);

    if (weapon.unlockLevel < 1 || weapon.unlockLevel > 100) {
      errors.push(`Weapon "${weapon.weaponId}" has invalid unlockLevel: ${weapon.unlockLevel}`);
    }
    if (weapon.projectileSpeed <= 0) {
      errors.push(`Weapon "${weapon.weaponId}" has non-positive projectileSpeed: ${weapon.projectileSpeed}`);
    }
    if (weapon.fireIntervalMs <= 0) {
      errors.push(`Weapon "${weapon.weaponId}" has non-positive fireIntervalMs: ${weapon.fireIntervalMs}`);
    }
    if (weapon.reloadDurationMs <= 0) {
      errors.push(`Weapon "${weapon.weaponId}" has non-positive reloadDurationMs: ${weapon.reloadDurationMs}`);
    }
    if (weapon.magazineCapacity <= 0) {
      errors.push(`Weapon "${weapon.weaponId}" has non-positive magazineCapacity: ${weapon.magazineCapacity}`);
    }
    if (weapon.aimStability < 0 || weapon.aimStability > 1) {
      errors.push(`Weapon "${weapon.weaponId}" has aimStability outside [0, 1]: ${weapon.aimStability}`);
    }
  }

  // 4. Grenade config — must never be a full-screen clearing radius
  const maxAllowedGrenadeRadius = Math.min(world.width, world.height) * 0.35;
  if (grenade.maximumInventory < 1 || grenade.maximumInventory > 10) {
    errors.push(`Grenade maximumInventory out of bounds: ${grenade.maximumInventory}`);
  }
  if (grenade.explosionRadius <= 0 || grenade.explosionRadius > maxAllowedGrenadeRadius) {
    errors.push(
      `Grenade explosionRadius (${grenade.explosionRadius}) must be > 0 and <= ${maxAllowedGrenadeRadius} (non-screen-clearing)`
    );
  }
  if (grenade.detonationDelayMs < 0 || grenade.effectDurationMs <= 0) {
    errors.push(`Grenade timing configuration contains invalid values.`);
  }

  // 5. Levels
  const levelIds = new Set<string>();
  for (const level of levels) {
    if (levelIds.has(level.levelId)) {
      errors.push(`Duplicate levelId detected: ${level.levelId}`);
    }
    levelIds.add(level.levelId);

    if (!modeIds.has(level.modeId)) {
      errors.push(`Level "${level.levelId}" references unknown modeId "${level.modeId}"`);
    }
    if (level.maxConcurrentTargets <= 0 || level.maxConcurrentTargets > 12) {
      errors.push(`Level "${level.levelId}" has invalid maxConcurrentTargets: ${level.maxConcurrentTargets}`);
    }
    if (level.playerResources.ammoTotal <= 0) {
      errors.push(`Level "${level.levelId}" has non-positive ammoTotal.`);
    }
    if (
      level.playerResources.startingGrenades < 0 ||
      level.playerResources.startingGrenades > grenade.maximumInventory
    ) {
      errors.push(`Level "${level.levelId}" has startingGrenades outside [0, ${grenade.maximumInventory}].`);
    }
    if (level.objectives.requiredHits <= 0) {
      errors.push(`Level "${level.levelId}" has non-positive requiredHits.`);
    }

    let totalSpawned = 0;
    for (const group of level.targetGroups) {
      if (!targetIds.has(group.targetId)) {
        errors.push(`Level "${level.levelId}" references unknown targetId "${group.targetId}"`);
      }
      if (group.count <= 0) {
        errors.push(`Level "${level.levelId}" group "${group.targetId}" has non-positive count.`);
      }
      if (group.intervalMs <= 0) {
        errors.push(`Level "${level.levelId}" group "${group.targetId}" has non-positive intervalMs.`);
      }
      if (group.speedMultiplier <= 0) {
        errors.push(`Level "${level.levelId}" group "${group.targetId}" has non-positive speedMultiplier.`);
      }
      totalSpawned += group.count;
    }

    if (totalSpawned < level.objectives.requiredHits) {
      errors.push(
        `Level "${level.levelId}" spawns ${totalSpawned} targets but requires ${level.objectives.requiredHits} hits.`
      );
    }
  }

  // 6. World geometry
  if (world.railMinX < 0 || world.railMaxX > world.width || world.railMinX >= world.railMaxX) {
    errors.push(`World rail bounds [${world.railMinX}, ${world.railMaxX}] are invalid for width ${world.width}.`);
  }
  if (world.railY <= world.lowerEntryReachableY || world.railY >= world.height) {
    errors.push(`World railY (${world.railY}) or lowerEntryReachableY (${world.lowerEntryReachableY}) is invalid.`);
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}
