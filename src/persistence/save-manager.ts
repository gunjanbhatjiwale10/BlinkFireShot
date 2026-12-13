import type { ModeId, SaveDataV1, WeaponId } from '../config/types';
import { ACHIEVEMENTS } from '../data/achievements';
import { MODES } from '../data/modes';
import type { PlatformDataProvider } from '../platform/crazygames-adapter';
import { migrateSaveData } from './migrations';
import { computeSaveChecksum, createFreshSaveData } from './save-schema';

export const PRIMARY_SAVE_KEY = 'blinkfireshot_save_v1_primary';
export const BACKUP_SAVE_KEY = 'blinkfireshot_save_v1_backup';
export const PLATFORM_DATA_KEY = 'blinkfireshot_save_v1';

export type SaveStorageStatus =
  | 'local-only'
  | 'crazygames-confirmed'
  | 'crazygames-failed-local-fallback'
  | 'memory-only';

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface SaveLoadOutcome {
  data: SaveDataV1;
  source: 'primary' | 'backup' | 'platform' | 'merged' | 'fresh';
  recoveredFromBackup: boolean;
  storageAvailable: boolean;
  storageStatus: SaveStorageStatus;
  platformConfirmed: boolean;
  warning?: string;
}

export interface SaveWriteOutcome {
  success: boolean;
  localSaved: boolean;
  platformConfirmed: boolean;
  storageStatus: SaveStorageStatus;
  warning?: string;
}

function getProgressionWeight(save: SaveDataV1): number {
  const totalCleared = MODES.reduce(
    (sum, m) => sum + Object.keys(save.modes[m.modeId].completedLevels).length,
    0
  );
  return (
    totalCleared * 10000 +
    save.highestGlobalLevelCompleted * 500 +
    save.unlockedWeapons.length * 250 +
    save.lifetimeStats.totalScore
  );
}

/**
 * Safe, non-destructive conflict resolution between local browser save and CrazyGames Data Module save.
 * Never drops unlocked weapons, cleared levels, personal best scores, or unlocked achievements.
 */
export function reconcileSaves(localSave: SaveDataV1, platformSave: SaveDataV1): SaveDataV1 {
  const localWeight = getProgressionWeight(localSave);
  const platformWeight = getProgressionWeight(platformSave);
  const localTs = Date.parse(localSave.savedAt) || 0;
  const platformTs = Date.parse(platformSave.savedAt) || 0;

  // Prefer settings & active weapon from the newer or higher-progress record
  const primary =
    platformWeight > localWeight
      ? platformSave
      : localWeight > platformWeight
      ? localSave
      : platformTs >= localTs
      ? platformSave
      : localSave;

  const unlockedWeapons = Array.from(
    new Set<WeaponId>([...localSave.unlockedWeapons, ...platformSave.unlockedWeapons])
  );
  const selectedWeapon: WeaponId = unlockedWeapons.includes(primary.selectedWeapon)
    ? primary.selectedWeapon
    : 'basic-rifle';

  const modes = {} as SaveDataV1['modes'];
  for (const mode of MODES) {
    const id: ModeId = mode.modeId;
    const lm = localSave.modes[id];
    const pm = platformSave.modes[id];

    const completedLevels: SaveDataV1['modes'][ModeId]['completedLevels'] = {};
    const allLevelKeys = new Set<number>([
      ...Object.keys(lm.completedLevels).map(Number),
      ...Object.keys(pm.completedLevels).map(Number),
    ]);
    for (const lvl of allLevelKeys) {
      const lr = lm.completedLevels[lvl];
      const pr = pm.completedLevels[lvl];
      if (lr && pr) {
        completedLevels[lvl] = {
          bestScore: Math.max(lr.bestScore, pr.bestScore),
          bestAccuracy: Math.max(lr.bestAccuracy, pr.bestAccuracy),
          completions: Math.max(lr.completions, pr.completions),
        };
      } else if (lr || pr) {
        completedLevels[lvl] = { ...(lr ?? pr)! };
      }
    }

    modes[id] = {
      highestUnlockedLevel: Math.max(lm.highestUnlockedLevel, pm.highestUnlockedLevel),
      completedLevels,
      stats: {
        gamesPlayed: Math.max(lm.stats.gamesPlayed, pm.stats.gamesPlayed),
        levelsCompleted: Object.keys(completedLevels).length,
        totalScore: Math.max(lm.stats.totalScore, pm.stats.totalScore),
        totalHits: Math.max(lm.stats.totalHits, pm.stats.totalHits),
        totalShots: Math.max(lm.stats.totalShots, pm.stats.totalShots),
        totalGrenadesUsed: Math.max(lm.stats.totalGrenadesUsed, pm.stats.totalGrenadesUsed),
        totalGrenadeTargets: Math.max(lm.stats.totalGrenadeTargets, pm.stats.totalGrenadeTargets),
        bestStreak: Math.max(lm.stats.bestStreak, pm.stats.bestStreak),
      },
    };
  }

  const achievements: SaveDataV1['achievements'] = {};
  for (const ach of ACHIEVEMENTS) {
    const la = localSave.achievements[ach.id] ?? { unlocked: false, progress: 0 };
    const pa = platformSave.achievements[ach.id] ?? { unlocked: false, progress: 0 };
    achievements[ach.id] = {
      unlocked: la.unlocked || pa.unlocked,
      unlockedAt: la.unlockedAt ?? pa.unlockedAt,
      progress: Math.max(la.progress, pa.progress),
    };
  }

  const base: Omit<SaveDataV1, 'checksum'> = {
    schemaVersion: 1,
    savedAt: new Date(Math.max(localTs, platformTs, Date.now())).toISOString(),
    selectedWeapon,
    unlockedWeapons,
    highestGlobalLevelCompleted: Math.max(
      localSave.highestGlobalLevelCompleted,
      platformSave.highestGlobalLevelCompleted
    ),
    modes,
    achievements,
    lifetimeStats: {
      totalScore: Math.max(localSave.lifetimeStats.totalScore, platformSave.lifetimeStats.totalScore),
      totalShotsFired: Math.max(
        localSave.lifetimeStats.totalShotsFired,
        platformSave.lifetimeStats.totalShotsFired
      ),
      totalIndividualHits: Math.max(
        localSave.lifetimeStats.totalIndividualHits,
        platformSave.lifetimeStats.totalIndividualHits
      ),
      totalMisses: Math.max(localSave.lifetimeStats.totalMisses, platformSave.lifetimeStats.totalMisses),
      totalTargetsDestroyed: Math.max(
        localSave.lifetimeStats.totalTargetsDestroyed,
        platformSave.lifetimeStats.totalTargetsDestroyed
      ),
      totalTargetsEscaped: Math.max(
        localSave.lifetimeStats.totalTargetsEscaped,
        platformSave.lifetimeStats.totalTargetsEscaped
      ),
      totalGrenadesUsed: Math.max(
        localSave.lifetimeStats.totalGrenadesUsed,
        platformSave.lifetimeStats.totalGrenadesUsed
      ),
      totalGrenadeTargetsAffected: Math.max(
        localSave.lifetimeStats.totalGrenadeTargetsAffected,
        platformSave.lifetimeStats.totalGrenadeTargetsAffected
      ),
      perfectRounds: Math.max(
        localSave.lifetimeStats.perfectRounds,
        platformSave.lifetimeStats.perfectRounds
      ),
      bestStreak: Math.max(localSave.lifetimeStats.bestStreak, platformSave.lifetimeStats.bestStreak),
      bestAccuracy: Math.max(
        localSave.lifetimeStats.bestAccuracy,
        platformSave.lifetimeStats.bestAccuracy
      ),
      playTimeSec: Math.max(localSave.lifetimeStats.playTimeSec, platformSave.lifetimeStats.playTimeSec),
    },
    settings: { ...primary.settings },
  };

  return {
    ...base,
    checksum: computeSaveChecksum(base),
  };
}

/**
 * Section 13 & Priority 2 — Versioned Local Persistence + CrazyGames Data Module Sync
 * - Uses CrazyGames Data Module (guest & logged-in) when running on CrazyGames.
 * - Retains LocalStorage primary + last-known-good backup for standalone fallback and recovery.
 * - Safely migrates & reconciles conflicts without losing existing player progression.
 * - Never claims cloud-save success unless the platform Data Module explicitly confirms it.
 */
export class SaveManager {
  private storage: StorageLike | null;
  private platformProvider: PlatformDataProvider | null = null;
  private lastKnownGood: SaveDataV1 | null = null;
  private lastWarning: string | null = null;
  private lastStorageStatus: SaveStorageStatus = 'local-only';

  constructor(storage?: StorageLike | null, platformProvider?: PlatformDataProvider | null) {
    if (storage !== undefined) {
      this.storage = storage;
    } else {
      this.storage = this.resolveBrowserStorage();
    }
    this.platformProvider = platformProvider ?? null;
  }

  public setPlatformDataProvider(provider: PlatformDataProvider | null): void {
    this.platformProvider = provider;
  }

  public getStorageStatus(): SaveStorageStatus {
    return this.lastStorageStatus;
  }

  private resolveBrowserStorage(): StorageLike | null {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        const probeKey = '__bfs_storage_probe__';
        window.localStorage.setItem(probeKey, '1');
        window.localStorage.removeItem(probeKey);
        return window.localStorage;
      }
    } catch {
      return null;
    }
    return null;
  }

  public getLastWarning(): string | null {
    return this.lastWarning;
  }

  /** Synchronous local load with backup recovery (standalone + pre-SDK bootstrap) */
  public load(): SaveLoadOutcome {
    if (!this.storage) {
      this.lastWarning =
        'Browser storage is unavailable (private browsing or restricted). Progress will remain active for this session only.';
      this.lastStorageStatus = 'memory-only';
      const fresh = createFreshSaveData();
      this.lastKnownGood = fresh;
      return {
        data: fresh,
        source: 'fresh',
        recoveredFromBackup: false,
        storageAvailable: false,
        storageStatus: 'memory-only',
        platformConfirmed: false,
        warning: this.lastWarning,
      };
    }

    let primaryRaw: string | null = null;
    let backupRaw: string | null = null;
    let readError = false;

    try {
      primaryRaw = this.storage.getItem(PRIMARY_SAVE_KEY);
      backupRaw = this.storage.getItem(BACKUP_SAVE_KEY);
    } catch {
      readError = true;
    }

    if (readError) {
      this.lastWarning =
        'Temporary storage read error. Preserving existing storage without overwriting.';
      this.lastStorageStatus = 'memory-only';
      const fallback = this.lastKnownGood ?? createFreshSaveData();
      return {
        data: fallback,
        source: 'fresh',
        recoveredFromBackup: false,
        storageAvailable: false,
        storageStatus: 'memory-only',
        platformConfirmed: false,
        warning: this.lastWarning,
      };
    }

    if (primaryRaw) {
      const parsedPrimary = this.tryParseAndMigrate(primaryRaw);
      if (parsedPrimary) {
        this.lastKnownGood = parsedPrimary;
        this.lastWarning = null;
        this.lastStorageStatus = 'local-only';
        return {
          data: parsedPrimary,
          source: 'primary',
          recoveredFromBackup: false,
          storageAvailable: true,
          storageStatus: 'local-only',
          platformConfirmed: false,
        };
      }
    }

    // Primary missing or corrupt -> attempt backup recovery (NEVER erase valid backup)
    if (backupRaw) {
      const parsedBackup = this.tryParseAndMigrate(backupRaw);
      if (parsedBackup) {
        this.lastKnownGood = parsedBackup;
        this.lastWarning =
          'Primary save file was corrupted and restored automatically from your last-known-good backup.';
        this.lastStorageStatus = 'local-only';
        try {
          this.storage.setItem(PRIMARY_SAVE_KEY, JSON.stringify(parsedBackup));
        } catch {
          // Ignore heal failure; backup remains safe
        }
        return {
          data: parsedBackup,
          source: 'backup',
          recoveredFromBackup: true,
          storageAvailable: true,
          storageStatus: 'local-only',
          platformConfirmed: false,
          warning: this.lastWarning,
        };
      }
    }

    const fresh = createFreshSaveData();
    this.lastKnownGood = fresh;
    this.lastStorageStatus = 'local-only';
    if (primaryRaw || backupRaw) {
      this.lastWarning =
        'Saved data could not be validated. Started a clean session without erasing raw backup records.';
    } else {
      this.lastWarning = null;
    }
    return {
      data: fresh,
      source: 'fresh',
      recoveredFromBackup: false,
      storageAvailable: true,
      storageStatus: 'local-only',
      platformConfirmed: false,
      warning: this.lastWarning ?? undefined,
    };
  }

  /**
   * Async load integrating CrazyGames Data Module (guest & logged-in) with LocalStorage fallback
   * and non-destructive conflict reconciliation.
   */
  public async loadWithPlatformSync(): Promise<SaveLoadOutcome> {
    const localOutcome = this.load();

    if (!this.platformProvider || !this.platformProvider.isDataModuleAvailable()) {
      return localOutcome;
    }

    const platformRes = await this.platformProvider.loadData(PLATFORM_DATA_KEY);
    if (!platformRes.confirmed) {
      const warn =
        'CrazyGames Data Module could not be reached. Using local browser save without cloud sync.';
      this.lastWarning = warn;
      this.lastStorageStatus = 'crazygames-failed-local-fallback';
      return {
        ...localOutcome,
        storageStatus: 'crazygames-failed-local-fallback',
        platformConfirmed: false,
        warning: warn,
      };
    }

    const parsedPlatform = platformRes.data
      ? this.tryParseAndMigrate(platformRes.data)
      : null;

    if (!parsedPlatform) {
      // No valid save stored on CrazyGames yet
      if (localOutcome.source !== 'fresh' && getProgressionWeight(localOutcome.data) > 0) {
        // Migrate existing local progression up to CrazyGames Data Module safely
        const pushRes = await this.saveWithPlatformSync(localOutcome.data);
        return {
          ...localOutcome,
          storageStatus: pushRes.storageStatus,
          platformConfirmed: pushRes.platformConfirmed,
          warning: pushRes.warning,
        };
      }
      this.lastStorageStatus = 'crazygames-confirmed';
      this.lastWarning = localOutcome.warning ?? null;
      return {
        ...localOutcome,
        storageStatus: 'crazygames-confirmed',
        platformConfirmed: true,
      };
    }

    // Platform save exists!
    if (localOutcome.source === 'fresh') {
      this.save(parsedPlatform);
      this.lastKnownGood = parsedPlatform;
      this.lastStorageStatus = 'crazygames-confirmed';
      this.lastWarning = null;
      return {
        data: parsedPlatform,
        source: 'platform',
        recoveredFromBackup: false,
        storageAvailable: localOutcome.storageAvailable,
        storageStatus: 'crazygames-confirmed',
        platformConfirmed: true,
      };
    }

    // Both local and platform saves exist -> non-destructive reconciliation
    const merged = reconcileSaves(localOutcome.data, parsedPlatform);
    const syncRes = await this.saveWithPlatformSync(merged);
    return {
      data: merged,
      source: 'merged',
      recoveredFromBackup: localOutcome.recoveredFromBackup,
      storageAvailable: localOutcome.storageAvailable,
      storageStatus: syncRes.storageStatus,
      platformConfirmed: syncRes.platformConfirmed,
      warning: syncRes.warning,
    };
  }

  /** Synchronous local write with atomic-style backup preservation */
  public save(data: SaveDataV1): SaveWriteOutcome {
    const signed = this.signSave(data);

    if (!this.storage) {
      this.lastWarning =
        'Local storage is unavailable. Progress cannot persist after closing this tab.';
      this.lastStorageStatus = 'memory-only';
      this.lastKnownGood = signed;
      return {
        success: false,
        localSaved: false,
        platformConfirmed: false,
        storageStatus: 'memory-only',
        warning: this.lastWarning,
      };
    }

    try {
      const serialized = JSON.stringify(signed);
      const existingPrimary = this.storage.getItem(PRIMARY_SAVE_KEY);
      if (existingPrimary && this.tryParseAndMigrate(existingPrimary)) {
        this.storage.setItem(BACKUP_SAVE_KEY, existingPrimary);
      }

      this.storage.setItem(PRIMARY_SAVE_KEY, serialized);

      if (!this.storage.getItem(BACKUP_SAVE_KEY)) {
        this.storage.setItem(BACKUP_SAVE_KEY, serialized);
      }

      this.lastKnownGood = signed;
      this.lastWarning = null;
      this.lastStorageStatus = 'local-only';
      return {
        success: true,
        localSaved: true,
        platformConfirmed: false,
        storageStatus: 'local-only',
      };
    } catch {
      this.lastWarning =
        'Unable to write save data (storage quota exceeded or restricted). Gameplay continues safely.';
      this.lastStorageStatus = 'memory-only';
      return {
        success: false,
        localSaved: false,
        platformConfirmed: false,
        storageStatus: 'memory-only',
        warning: this.lastWarning,
      };
    }
  }

  /**
   * Async write that persists to LocalStorage AND CrazyGames Data Module when available.
   * Never claims cloud-save confirmation unless CrazyGames Data Module explicitly confirms success.
   */
  public async saveWithPlatformSync(data: SaveDataV1): Promise<SaveWriteOutcome> {
    const signed = this.signSave(data);
    const localResult = this.save(signed);

    if (!this.platformProvider || !this.platformProvider.isDataModuleAvailable()) {
      return localResult;
    }

    const serialized = JSON.stringify(signed);
    const platformRes = await this.platformProvider.saveData(PLATFORM_DATA_KEY, serialized);

    if (platformRes.confirmed) {
      this.lastStorageStatus = 'crazygames-confirmed';
      this.lastWarning = null;
      return {
        success: true,
        localSaved: localResult.localSaved,
        platformConfirmed: true,
        storageStatus: 'crazygames-confirmed',
      };
    }

    const warn = localResult.localSaved
      ? 'Platform data save failed; your progress was preserved locally in browser storage.'
      : 'Both platform and local storage writes failed. Progress remains active for this session.';
    this.lastWarning = warn;
    this.lastStorageStatus = localResult.localSaved
      ? 'crazygames-failed-local-fallback'
      : 'memory-only';

    return {
      success: localResult.localSaved,
      localSaved: localResult.localSaved,
      platformConfirmed: false,
      storageStatus: this.lastStorageStatus,
      warning: warn,
    };
  }

  public resetAllProgress(): SaveDataV1 {
    const fresh = createFreshSaveData();
    if (this.storage) {
      try {
        const serialized = JSON.stringify(fresh);
        this.storage.setItem(PRIMARY_SAVE_KEY, serialized);
        this.storage.setItem(BACKUP_SAVE_KEY, serialized);
      } catch {
        this.lastWarning = 'Storage reset encountered a write restriction.';
      }
    }
    this.lastKnownGood = fresh;
    return fresh;
  }

  public async resetAllProgressWithPlatformSync(): Promise<{ data: SaveDataV1; outcome: SaveWriteOutcome }> {
    const fresh = this.resetAllProgress();
    const outcome = await this.saveWithPlatformSync(fresh);
    return { data: fresh, outcome };
  }

  private signSave(data: SaveDataV1): SaveDataV1 {
    const stampedBase: Omit<SaveDataV1, 'checksum'> = {
      ...data,
      savedAt: new Date().toISOString(),
    };
    return {
      ...stampedBase,
      checksum: computeSaveChecksum(stampedBase),
    };
  }

  private tryParseAndMigrate(raw: string): SaveDataV1 | null {
    try {
      const parsed = JSON.parse(raw);
      return migrateSaveData(parsed);
    } catch {
      return null;
    }
  }
}
