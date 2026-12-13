import type { WeaponId, WorldConfig } from './types';

/**
 * Section 4 — Product-Owner Decisions and Provisional Defaults
 * Every unresolved product decision is explicitly configured here with a documented default
 * so it can be tuned or updated later without architectural rewrites.
 */
export const PROVISIONAL_DEFAULTS = {
  /** Blocking creative decision: non-lethal clear arcade tag/impact visual until PO confirms lethal vs capture */
  targetHitPresentation: 'arcade-tag' as 'arcade-tag' | 'capture-ring',

  /** Lower-origin targets arc smoothly into upper reachable firing zone before threat/escape eligibility */
  lowerOriginRouting: {
    enabled: true,
    safeReachableYRatio: 0.62,
    graceDistancePx: 140,
  },

  /** Weapon unlock level thresholds (proposed) */
  weaponUnlockLevels: {
    'basic-rifle': 1,
    'double-barrel': 10,
    'rapid-shooter': 25,
    'advanced-shooter': 50,
    'elite-rifle': 100,
  } as Record<WeaponId, number>,

  /** Shared global player level across mode campaigns (proposed) */
  weaponProgressionPolicy: 'shared-global' as 'shared-global' | 'per-mode',

  /** Allow weapon switching only while paused or between levels (proposed) */
  weaponSwitchingPolicy: 'paused-or-between-levels' as 'paused-or-between-levels' | 'live',

  /** Grenade system provisional limits */
  grenadeMaxInventory: 5,
  grenadeReplenishmentHitThreshold: 12,
  grenadeExplosionRadiusPx: 140,

  /** Accuracy denominator: only actually emitted shots consume ammo and count */
  onlyEmittedShotsCountInAccuracy: true,

  /** Explicit level failure rules — never arbitrary hidden failure */
  failOnMaxEscapes: true,
  failOnTimerExpiry: true,
  failOnAmmoExhaustion: true,
} as const;

export const DEFAULT_WORLD_CONFIG: WorldConfig = {
  width: 1280,
  height: 720,
  railY: 648,
  railMinX: 96,
  railMaxX: 1184,
  gunOriginOffsetY: -22,
  gunMoveSpeed: 540,
  maxDeltaMs: 50,
  lowerEntryReachableY: 430,
};
