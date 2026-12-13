import type { ModeId, SaveDataV1, WeaponId } from '../config/types';
import { WEAPON_MAP } from '../data/weapons';
import { computeSaveChecksum, createFreshSaveData, isValidSaveDataV1 } from './save-schema';

/**
 * Explicit save migration pipeline (Section 13.3).
 * Safely migrates legacy/v0 save objects into validated SaveDataV1 records.
 */
export function migrateSaveData(raw: unknown): SaveDataV1 | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;

  if (obj.schemaVersion === 1) {
    return isValidSaveDataV1(obj) ? obj : null;
  }

  // Legacy v0 migration support
  if (obj.schemaVersion === 0 || obj.schemaVersion === undefined) {
    const fresh = createFreshSaveData();

    if (typeof obj.selectedWeapon === 'string' && obj.selectedWeapon in WEAPON_MAP) {
      fresh.selectedWeapon = obj.selectedWeapon as WeaponId;
    }

    if (Array.isArray(obj.unlockedWeapons)) {
      const validUnlocked = obj.unlockedWeapons.filter(
        (w): w is WeaponId => typeof w === 'string' && w in WEAPON_MAP
      );
      if (!validUnlocked.includes('basic-rifle')) {
        validUnlocked.unshift('basic-rifle');
      }
      fresh.unlockedWeapons = Array.from(new Set(validUnlocked));
      if (!fresh.unlockedWeapons.includes(fresh.selectedWeapon)) {
        fresh.selectedWeapon = 'basic-rifle';
      }
    }

    if (typeof obj.highestGlobalLevelCompleted === 'number' && obj.highestGlobalLevelCompleted >= 0) {
      fresh.highestGlobalLevelCompleted = Math.min(100, Math.floor(obj.highestGlobalLevelCompleted));
    }

    if (obj.modes && typeof obj.modes === 'object') {
      const oldModes = obj.modes as Record<string, Record<string, unknown>>;
      for (const modeId of Object.keys(fresh.modes) as ModeId[]) {
        const oldRec = oldModes[modeId];
        if (oldRec && typeof oldRec.highestUnlockedLevel === 'number') {
          fresh.modes[modeId].highestUnlockedLevel = Math.max(
            1,
            Math.min(100, Math.floor(oldRec.highestUnlockedLevel))
          );
        }
      }
    }

    if (obj.settings && typeof obj.settings === 'object') {
      const s = obj.settings as Partial<SaveDataV1['settings']>;
      fresh.settings = {
        ...fresh.settings,
        musicVolume: typeof s.musicVolume === 'number' ? Math.max(0, Math.min(1, s.musicVolume)) : fresh.settings.musicVolume,
        sfxVolume: typeof s.sfxVolume === 'number' ? Math.max(0, Math.min(1, s.sfxVolume)) : fresh.settings.sfxVolume,
        musicMuted: typeof s.musicMuted === 'boolean' ? s.musicMuted : fresh.settings.musicMuted,
        sfxMuted: typeof s.sfxMuted === 'boolean' ? s.sfxMuted : fresh.settings.sfxMuted,
      };
    }

    const { checksum: _c, ...rest } = fresh;
    fresh.checksum = computeSaveChecksum(rest);
    return isValidSaveDataV1(fresh) ? fresh : null;
  }

  return null;
}
