import { CONFIG_VERSION, type WeaponDefinition, type WeaponId } from '../config/types';

/**
 * Shared equal gameplay parameters across ALL 6 weapons (v1.1 Section 6).
 * Weapons differ strictly through artwork, silhouette, recoil animation,
 * muzzle flash, projectile trail appearance, and sound presentation —
 * never via damage, fire-rate, ammo, or accuracy advantages.
 */
export const EQUAL_WEAPON_GAMEPLAY_BASELINE = {
  projectileSpeed: 1050,
  fireIntervalMs: 260,
  reloadDurationMs: 1050,
  magazineCapacity: 12,
  aimStability: 0.98,
  allowHoldRepeat: false,
} as const;

export const STARTING_WEAPON_IDS: readonly WeaponId[] = [
  'basic-blaster',
  'double-barrel',
  'rapid-shooter',
  'precision-blaster',
] as const;

export const ACHIEVEMENT_WEAPON_IDS: readonly WeaponId[] = [
  'advanced-blaster',
  'elite-blaster',
] as const;

/**
 * BlinkFireShot v1.1 Six-Weapon Arsenal:
 * - 4 Starting Weapons available immediately from Level 1 in both modes
 * - 2 Achievement-Unlocked Weapons (Sharp Shooter -> Advanced Blaster, Master Marksman -> Elite Blaster)
 */
export const WEAPON_CATALOG: WeaponDefinition[] = [
  {
    weaponId: 'basic-blaster',
    displayName: 'Basic Blaster',
    description:
      'Classic arcade rail blaster with crisp amber muzzle burst and balanced brass-gold tracer.',
    unlockType: 'starter',
    unlockLevel: 1,
    unlockRequirementSummary: 'Available from Level 1',
    ...EQUAL_WEAPON_GAMEPLAY_BASELINE,
    alternatingBarrels: false,
    projectileAsset: 'proj_basic',
    muzzleFlashAsset: 'flash_basic',
    fireAudio: 'sfx_shoot_basic',
    reloadAudio: 'sfx_reload',
    accentHex: '#F59E0B',
    visualProfile: {
      silhouette: 'basic',
      bodyHex: '#334155',
      secondaryHex: '#FDE68A',
      muzzleFlashStyle: 'burst',
      trailStyle: 'classic',
      recoilKickPx: 7.5,
    },
    enabled: true,
    configurationVersion: CONFIG_VERSION,
  },
  {
    weaponId: 'double-barrel',
    displayName: 'Double Barrel',
    description:
      'Alternating twin-barrel launcher with punchy copper kickback and dual-streak spark trail. Fires strictly one shot per click.',
    unlockType: 'starter',
    unlockLevel: 1,
    unlockRequirementSummary: 'Available from Level 1',
    ...EQUAL_WEAPON_GAMEPLAY_BASELINE,
    alternatingBarrels: true,
    projectileAsset: 'proj_double',
    muzzleFlashAsset: 'flash_double',
    fireAudio: 'sfx_shoot_double',
    reloadAudio: 'sfx_reload',
    accentHex: '#F97316',
    visualProfile: {
      silhouette: 'double-barrel',
      bodyHex: '#44403C',
      secondaryHex: '#FDBA74',
      muzzleFlashStyle: 'twin-spark',
      trailStyle: 'twin-streak',
      recoilKickPx: 9.5,
    },
    enabled: true,
    configurationVersion: CONFIG_VERSION,
  },
  {
    weaponId: 'rapid-shooter',
    displayName: 'Rapid Shooter',
    description:
      'Compact vented arcade repeater with snappy emerald pulse ring and kinetic dashed tracer.',
    unlockType: 'starter',
    unlockLevel: 1,
    unlockRequirementSummary: 'Available from Level 1',
    ...EQUAL_WEAPON_GAMEPLAY_BASELINE,
    alternatingBarrels: false,
    projectileAsset: 'proj_rapid',
    muzzleFlashAsset: 'flash_rapid',
    fireAudio: 'sfx_shoot_rapid',
    reloadAudio: 'sfx_reload',
    accentHex: '#10B981',
    visualProfile: {
      silhouette: 'rapid',
      bodyHex: '#1E293B',
      secondaryHex: '#6EE7B7',
      muzzleFlashStyle: 'pulse-ring',
      trailStyle: 'dashed-bolt',
      recoilKickPx: 6,
    },
    enabled: true,
    configurationVersion: CONFIG_VERSION,
  },
  {
    weaponId: 'precision-blaster',
    displayName: 'Precision Blaster',
    description:
      'Sleek long-shroud marksman blaster with diamond-pin cyan flash and crisp needle-beam trail.',
    unlockType: 'starter',
    unlockLevel: 1,
    unlockRequirementSummary: 'Available from Level 1',
    ...EQUAL_WEAPON_GAMEPLAY_BASELINE,
    alternatingBarrels: false,
    projectileAsset: 'proj_precision',
    muzzleFlashAsset: 'flash_precision',
    fireAudio: 'sfx_shoot_precision',
    reloadAudio: 'sfx_reload',
    accentHex: '#38BDF8',
    visualProfile: {
      silhouette: 'precision',
      bodyHex: '#0F172A',
      secondaryHex: '#BAE6FD',
      muzzleFlashStyle: 'diamond-pin',
      trailStyle: 'needle-beam',
      recoilKickPx: 5.5,
    },
    enabled: true,
    configurationVersion: CONFIG_VERSION,
  },
  {
    weaponId: 'advanced-blaster',
    displayName: 'Advanced Blaster',
    description:
      'Neon-violet twin-fin plasma blaster with harmonic chime, star flash, and luminous energy ribbon.',
    unlockType: 'achievement',
    unlockLevel: 0,
    unlockAchievementId: 'sharp-shooter',
    unlockRequirementSummary: 'Unlock via Sharp Shooter (25 unique levels at ≥85% accuracy)',
    ...EQUAL_WEAPON_GAMEPLAY_BASELINE,
    alternatingBarrels: false,
    projectileAsset: 'proj_advanced',
    muzzleFlashAsset: 'flash_advanced',
    fireAudio: 'sfx_shoot_advanced',
    reloadAudio: 'sfx_reload',
    accentHex: '#A855F7',
    visualProfile: {
      silhouette: 'advanced',
      bodyHex: '#312E81',
      secondaryHex: '#E9D5FF',
      muzzleFlashStyle: 'plasma-star',
      trailStyle: 'energy-ribbon',
      recoilKickPx: 8,
    },
    enabled: true,
    configurationVersion: CONFIG_VERSION,
  },
  {
    weaponId: 'elite-blaster',
    displayName: 'Elite Blaster',
    description:
      'Championship gilded rail cannon with radiant solar flare, royal chime, and golden comet trail.',
    unlockType: 'achievement',
    unlockLevel: 0,
    unlockAchievementId: 'master-marksman',
    unlockRequirementSummary: 'Unlock via Master Marksman (100 unique levels at ≥90% accuracy)',
    ...EQUAL_WEAPON_GAMEPLAY_BASELINE,
    alternatingBarrels: false,
    projectileAsset: 'proj_elite',
    muzzleFlashAsset: 'flash_elite',
    fireAudio: 'sfx_shoot_elite',
    reloadAudio: 'sfx_reload',
    accentHex: '#FACC15',
    visualProfile: {
      silhouette: 'elite',
      bodyHex: '#422006',
      secondaryHex: '#FEF08A',
      muzzleFlashStyle: 'solar-flare',
      trailStyle: 'gilded-comet',
      recoilKickPx: 8.5,
    },
    enabled: true,
    configurationVersion: CONFIG_VERSION,
  },
];

export const WEAPON_MAP: Record<WeaponId, WeaponDefinition> = WEAPON_CATALOG.reduce(
  (acc, weapon) => {
    acc[weapon.weaponId] = weapon;
    return acc;
  },
  {} as Record<WeaponId, WeaponDefinition>
);

export const WEAPONS = WEAPON_CATALOG;

export function isStartingWeapon(weaponId: WeaponId): boolean {
  return (STARTING_WEAPON_IDS as readonly string[]).includes(weaponId);
}
