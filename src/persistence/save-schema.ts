import {
  SAVE_SCHEMA_VERSION,
  type ModeId,
  type ModeProgressRecord,
  type MotionControlSettings,
  type PlayerSettings,
  type SaveDataV3,
  type SurvivalModeRecord,
  type SurvivalRecordsMap,
  type WeaponId,
} from '../config/types';
import { ACHIEVEMENT_CATALOG } from '../data/achievements';
import { DEFAULT_DIFFICULTY, DIFFICULTY_IDS } from '../data/difficulty';
import { MODE_IDS } from '../data/modes';
import { STARTING_WEAPON_IDS, WEAPON_MAP } from '../data/weapons';

export const DEFAULT_MOTION_CONTROL_SETTINGS: MotionControlSettings = {
  controlMode: 'touch',
  sensitivity: 1.2,
  deadzone: 0.08,
  invertAxis: false,
  calibrationOffsetDeg: 0,
};

export const DEFAULT_PLAYER_SETTINGS: PlayerSettings = {
  musicVolume: 0.35,
  sfxVolume: 0.7,
  musicMuted: false,
  sfxMuted: false,
  aimSensitivity: 1.0,
  aimGuideEnabled: true,
  quality: 'high',
  mobileDragRail: true,
  difficulty: DEFAULT_DIFFICULTY,
  motionControls: { ...DEFAULT_MOTION_CONTROL_SETTINGS },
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

export function createEmptySurvivalModeRecord(): SurvivalModeRecord {
  return {
    runsPlayed: 0,
    completions: 0,
    bestScore: 0,
    bestWave: 0,
    bestTargetsDestroyed: 0,
    bestAccuracy: 0,
    bestStreak: 0,
    longestDurationSec: 0,
    totalScore: 0,
    totalTargetsDestroyed: 0,
    totalPlayTimeSec: 0,
  };
}

export function createEmptySurvivalRecords(): SurvivalRecordsMap {
  return {
    survivalRush: createEmptySurvivalModeRecord(),
    endlessMarathon: createEmptySurvivalModeRecord(),
  };
}

/** Lightweight deterministic FNV-1a checksum to detect partial writes or save tampering */
export function computeSaveChecksum(payloadWithoutChecksum: Omit<SaveDataV3, 'checksum'>): string {
  const json = JSON.stringify(payloadWithoutChecksum);
  let hash = 2166136261;
  for (let i = 0; i < json.length; i++) {
    hash ^= json.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

/** Deterministic FNV-1a checksum helper for legacy v1/v2 validation during migration */
export function computeLegacyV1Checksum(objWithoutChecksum: Record<string, unknown>): string {
  const json = JSON.stringify(objWithoutChecksum);
  let hash = 2166136261;
  for (let i = 0; i < json.length; i++) {
    hash ^= json.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

export function createFreshSaveData(): SaveDataV3 {
  const modes = MODE_IDS.reduce((acc, modeId) => {
    acc[modeId] = createEmptyModeRecord();
    return acc;
  }, {} as Record<ModeId, ModeProgressRecord>);

  const achievements = ACHIEVEMENT_CATALOG.reduce((acc, ach) => {
    acc[ach.id] = { unlocked: false, progress: 0 };
    return acc;
  }, {} as SaveDataV3['achievements']);

  const base: Omit<SaveDataV3, 'checksum'> = {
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
    settings: {
      ...DEFAULT_PLAYER_SETTINGS,
      motionControls: { ...DEFAULT_MOTION_CONTROL_SETTINGS },
    },
    survivalRecords: createEmptySurvivalRecords(),
  };

  return {
    ...base,
    checksum: computeSaveChecksum(base),
  };
}

export function isValidSaveDataV3(candidate: unknown): candidate is SaveDataV3 {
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
  const settingsObj = obj.settings as Record<string, unknown>;
  if (
    typeof settingsObj.difficulty !== 'string' ||
    !DIFFICULTY_IDS.includes(settingsObj.difficulty as (typeof DIFFICULTY_IDS)[number])
  ) {
    return false;
  }
  const mc = settingsObj.motionControls as Record<string, unknown> | undefined;
  if (!mc || typeof mc !== 'object') return false;
  if (mc.controlMode !== 'touch' && mc.controlMode !== 'motion') return false;

  if (!obj.survivalRecords || typeof obj.survivalRecords !== 'object') return false;
  const sr = obj.survivalRecords as Record<string, unknown>;
  if (!sr.survivalRush || typeof sr.survivalRush !== 'object') return false;
  if (!sr.endlessMarathon || typeof sr.endlessMarathon !== 'object') return false;

  const { checksum, ...rest } = obj as unknown as SaveDataV3;
  const expected = computeSaveChecksum(rest);
  return checksum === expected;
}

/** Backwards-compatible export aliases */
export const isValidSaveDataV2 = isValidSaveDataV3;
export const isValidSaveDataV1 = isValidSaveDataV3;
