import {
  SAVE_SCHEMA_VERSION,
  type ModeId,
  type ModeProgressRecord,
  type PlayerSettings,
  type SaveDataV1,
  type WeaponId,
} from '../config/types';
import { ACHIEVEMENTS } from '../data/achievements';
import { MODES } from '../data/modes';
import { WEAPON_MAP } from '../data/weapons';

export function createDefaultSettings(): PlayerSettings {
  return {
    musicVolume: 0.35,
    sfxVolume: 0.7,
    musicMuted: false,
    sfxMuted: false,
    aimSensitivity: 1.0,
    aimGuideEnabled: true,
    quality: 'high',
    mobileDragRail: false,
  };
}

export function createDefaultModeProgress(): ModeProgressRecord {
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

export function computeSaveChecksum(data: Omit<SaveDataV1, 'checksum'>): string {
  const payload = JSON.stringify({
    v: data.schemaVersion,
    w: data.selectedWeapon,
    uw: data.unlockedWeapons,
    hl: data.highestGlobalLevelCompleted,
    ts: data.lifetimeStats.totalScore,
    th: data.lifetimeStats.totalIndividualHits,
  });
  let hash = 5381;
  for (let i = 0; i < payload.length; i++) {
    hash = ((hash << 5) + hash + payload.charCodeAt(i)) >>> 0;
  }
  return hash.toString(16).padStart(8, '0');
}

export function createFreshSaveData(): SaveDataV1 {
  const modes = {} as Record<ModeId, ModeProgressRecord>;
  for (const mode of MODES) {
    modes[mode.modeId] = createDefaultModeProgress();
  }

  const achievements: SaveDataV1['achievements'] = {};
  for (const ach of ACHIEVEMENTS) {
    achievements[ach.id] = { unlocked: false, progress: 0 };
  }

  const base: Omit<SaveDataV1, 'checksum'> = {
    schemaVersion: SAVE_SCHEMA_VERSION,
    savedAt: new Date().toISOString(),
    selectedWeapon: 'basic-rifle',
    unlockedWeapons: ['basic-rifle'],
    highestGlobalLevelCompleted: 0,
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
    settings: createDefaultSettings(),
  };

  return {
    ...base,
    checksum: computeSaveChecksum(base),
  };
}

export function isValidSaveDataV1(candidate: unknown): candidate is SaveDataV1 {
  if (!candidate || typeof candidate !== 'object') return false;
  const obj = candidate as Record<string, unknown>;
  if (obj.schemaVersion !== SAVE_SCHEMA_VERSION) return false;
  if (typeof obj.selectedWeapon !== 'string' || !(obj.selectedWeapon in WEAPON_MAP)) return false;
  if (!Array.isArray(obj.unlockedWeapons) || obj.unlockedWeapons.length === 0) return false;
  for (const w of obj.unlockedWeapons) {
    if (typeof w !== 'string' || !(w in WEAPON_MAP)) return false;
  }
  if (!obj.unlockedWeapons.includes(obj.selectedWeapon as WeaponId)) return false;
  if (typeof obj.highestGlobalLevelCompleted !== 'number' || obj.highestGlobalLevelCompleted < 0) {
    return false;
  }
  if (!obj.modes || typeof obj.modes !== 'object') return false;
  const modesObj = obj.modes as Record<string, unknown>;
  for (const mode of MODES) {
    const rec = modesObj[mode.modeId] as Record<string, unknown> | undefined;
    if (!rec || typeof rec.highestUnlockedLevel !== 'number') return false;
    if (rec.highestUnlockedLevel < 1 || rec.highestUnlockedLevel > 100) return false;
  }
  if (!obj.lifetimeStats || typeof obj.lifetimeStats !== 'object') return false;
  if (!obj.settings || typeof obj.settings !== 'object') return false;

  // Verify checksum integrity
  if (typeof obj.checksum !== 'string') return false;
  const { checksum, ...rest } = obj as unknown as SaveDataV1;
  const expected = computeSaveChecksum(rest);
  if (checksum !== expected) return false;

  return true;
}
