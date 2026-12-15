import {
  SAVE_SCHEMA_VERSION,
  type ModeId,
  type ModeProgressRecord,
  type PlayerSettings,
  type SaveDataV2,
  type WeaponId,
} from '../config/types';
import { ACHIEVEMENT_CATALOG } from '../data/achievements';
import { MODE_IDS } from '../data/modes';
import { STARTING_WEAPON_IDS, WEAPON_MAP } from '../data/weapons';

export const DEFAULT_PLAYER_SETTINGS: PlayerSettings = {
  musicVolume: 0.35,
  sfxVolume: 0.7,
  musicMuted: false,
  sfxMuted: false,
  aimSensitivity: 1.0,
  aimGuideEnabled: true,
  quality: 'high',
  mobileDragRail: true,
};

export function createEmptyModeRecord(): ModeProgressRecord {
  return {
    highestUnlockedLevel: 1,
    completedLevels: {},
    stats: {
      gamesPlayed: 0,
      levelsCompleted: 0,
      totalScore: 0,
      totalHits: 0,
      totalShots: 0,
      totalGrenadesUsed: 0,
      totalGrenadeTargets: 0,
      bestStreak: 0,
    },
  };
}

/** Lightweight deterministic FNV-1a checksum to detect partial writes or save tampering */
export function computeSaveChecksum(payloadWithoutChecksum: Omit<SaveDataV2, 'checksum'>): string {
  const json = JSON.stringify(payloadWithoutChecksum);
  let hash = 2166136261;
  for (let i = 0; i < json.length; i++) {
    hash ^= json.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

/** Deterministic FNV-1a checksum helper for legacy v1 validation during migration */
export function computeLegacyV1Checksum(objWithoutChecksum: Record<string, unknown>): string {
  const json = JSON.stringify(objWithoutChecksum);
  let hash = 2166136261;
  for (let i = 0; i < json.length; i++) {
    hash ^= json.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

export function createFreshSaveData(): SaveDataV2 {
  const modes = MODE_IDS.reduce((acc, modeId) => {
    acc[modeId] = createEmptyModeRecord();
    return acc;
  }, {} as Record<ModeId, ModeProgressRecord>);

  const achievements = ACHIEVEMENT_CATALOG.reduce((acc, ach) => {
    acc[ach.id] = { unlocked: false, progress: 0 };
    return acc;
  }, {} as SaveDataV2['achievements']);

  const base: Omit<SaveDataV2, 'checksum'> = {
    schemaVersion: SAVE_SCHEMA_VERSION,
    savedAt: new Date().toISOString(),
    selectedWeapon: 'basic-blaster',
    unlockedWeapons: [...STARTING_WEAPON_IDS],
    highestGlobalLevelCompleted: 0,
    qualifyingLevels85: [],
    qualifyingLevels90: [],
    modes,
    achievements,
    lifetimeStats: {
      totalScore: 0,
      totalShotsFired: 0,
      totalIndividualHits: 0,
      totalMisses: 0,
      totalTargetsDestroyed: 0,
      totalTargetsEscaped: 0,
      totalGrenadesUsed: 0,
      totalGrenadeTargetsAffected: 0,
      perfectRounds: 0,
      bestStreak: 0,
      bestAccuracy: 0,
      playTimeSec: 0,
    },
    settings: { ...DEFAULT_PLAYER_SETTINGS },
  };

  return {
    ...base,
    checksum: computeSaveChecksum(base),
  };
}

export function isValidSaveDataV2(candidate: unknown): candidate is SaveDataV2 {
  if (!candidate || typeof candidate !== 'object') return false;
  const obj = candidate as Record<string, unknown>;
  if (obj.schemaVersion !== SAVE_SCHEMA_VERSION) return false;
  if (typeof obj.checksum !== 'string' || obj.checksum.length !== 8) return false;
  if (typeof obj.selectedWeapon !== 'string' || !(obj.selectedWeapon in WEAPON_MAP)) return false;
  if (!Array.isArray(obj.unlockedWeapons) || obj.unlockedWeapons.length === 0) return false;
  if (!Array.isArray(obj.qualifyingLevels85) || !Array.isArray(obj.qualifyingLevels90)) {
    return false;
  }

  for (const w of obj.unlockedWeapons) {
    if (typeof w !== 'string' || !(w in WEAPON_MAP)) return false;
  }

  // Ensure all 4 starting weapons are present
  for (const starter of STARTING_WEAPON_IDS) {
    if (!obj.unlockedWeapons.includes(starter)) return false;
  }

  if (!obj.unlockedWeapons.includes(obj.selectedWeapon as WeaponId)) {
    return false;
  }

  if (!obj.modes || typeof obj.modes !== 'object') return false;
  const modes = obj.modes as Record<string, unknown>;
  for (const modeId of MODE_IDS) {
    const rec = modes[modeId] as Record<string, unknown> | undefined;
    if (!rec || typeof rec !== 'object') return false;
    if (
      typeof rec.highestUnlockedLevel !== 'number' ||
      rec.highestUnlockedLevel < 1 ||
      rec.highestUnlockedLevel > 250
    ) {
      return false;
    }
    if (!rec.completedLevels || typeof rec.completedLevels !== 'object') return false;
  }

  if (!obj.lifetimeStats || typeof obj.lifetimeStats !== 'object') return false;
  if (!obj.settings || typeof obj.settings !== 'object') return false;

  const { checksum, ...rest } = obj as unknown as SaveDataV2;
  const expected = computeSaveChecksum(rest);
  return checksum === expected;
}

/** Backwards-compatible export alias */
export const isValidSaveDataV1 = isValidSaveDataV2;
