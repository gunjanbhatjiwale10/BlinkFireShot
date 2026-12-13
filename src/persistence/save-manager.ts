import type { SaveDataV1 } from '../config/types';
import { MODES } from '../data/modes';
import type { PlatformDataProvider } from '../platform/crazygames-adapter';
import { migrateSaveData } from './migrations';
import { computeSaveChecksum, createFreshSaveData } from './save-schema';

export const PRIMARY_SAVE_KEY = 'blinkfireshot_save_v1_primary';
export const BACKUP_SAVE_KEY = 'blinkfireshot_save_v1_backup';
export const PLATFORM_DATA_KEY = 'blinkfireshot_save_v1';

export type PersistenceMode = 'standalone' | 'crazygames';

export type SaveStorageStatus =
  | 'standalone-local'
  | 'standalone-memory-only'
  | 'crazygames-confirmed'
  | 'crazygames-migrated'
  | 'crazygames-error-memory-only';

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface SaveLoadOutcome {
  data: SaveDataV1;
  mode: PersistenceMode;
  source: 'primary' | 'backup' | 'platform' | 'migrated-legacy' | 'fresh';
  recoveredFromBackup: boolean;
  migratedLegacySave: boolean;
  storageAvailable: boolean;
  storageStatus: SaveStorageStatus;
  platformConfirmed: boolean;
  warning?: string;
}

export interface SaveWriteOutcome {
  success: boolean;
  mode: PersistenceMode;
  localSaved: boolean;
  platformConfirmed: boolean;
  storageStatus: SaveStorageStatus;
  warning?: string;
}

export interface SaveResetOutcome {
  data: SaveDataV1;
  success: boolean;
  mode: PersistenceMode;
  localSaved: boolean;
  platformConfirmed: boolean;
  storageStatus: SaveStorageStatus;
  warning?: string;
}

function hasMeaningfulProgress(save: SaveDataV1): boolean {
  const totalCleared = MODES.reduce(
    (sum, m) => sum + Object.keys(save.modes[m.modeId].completedLevels).length,
    0
  );
  return (
    totalCleared > 0 ||
    save.highestGlobalLevelCompleted > 0 ||
    save.unlockedWeapons.length > 1 ||
    save.lifetimeStats.totalScore > 0 ||
    save.lifetimeStats.totalShotsFired > 0
  );
}

/**
 * Section 13 & Priority 1 — Strictly Separated Persistence Architecture
 *
 * A. Standalone environment ('standalone'):
 *    - Browser LocalStorage is authoritative.
 *    - Preserves primary save, last-known-good backup, checksum validation,
 *      save migrations, corruption recovery, and non-destructive failure handling.
 *
 * B. CrazyGames environment ('crazygames'):
 *    - CrazyGames Data Module is the SOLE authoritative save store (guest & logged-in).
 *    - Performs NO routine parallel LocalStorage writes.
 *    - Performs NO reconciliation of stale LocalStorage against an existing authoritative platform save.
 *    - Performs controlled one-time migration ONLY if no platform save exists and a valid legacy local save has progress.
 *    - If Data Module read/write fails, keeps session functional in memory with a clear warning,
 *      never claims progress is saved, and never silently creates a competing LocalStorage store.
 */
export class SaveManager {
  private storage: StorageLike | null;
  private platformProvider: PlatformDataProvider | null = null;
  private activeMode: PersistenceMode = 'standalone';
  private lastKnownGood: SaveDataV1 | null = null;
  private lastWarning: string | null = null;
  private lastStorageStatus: SaveStorageStatus = 'standalone-local';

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

  public getPersistenceMode(): PersistenceMode {
    return this.activeMode;
  }

  public getStorageStatus(): SaveStorageStatus {
    return this.lastStorageStatus;
  }

  public getLastWarning(): string | null {
    return this.lastWarning;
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

  /**
   * Authoritative startup persistence loader.
   * Call AFTER CrazyGames SDK initialization has settled so the persistence environment is known.
   */
  public async initializePersistence(
    mode: PersistenceMode,
    provider?: PlatformDataProvider | null
  ): Promise<SaveLoadOutcome> {
    this.activeMode = mode;
    if (provider !== undefined) {
      this.platformProvider = provider;
    }

    if (mode === 'standalone') {
      return this.load();
    }

    // CrazyGames authoritative environment
    return this.loadCrazyGamesAuthoritative();
  }

  /**
   * Controlled CrazyGames Data Module initialization & one-time legacy migration.
   * Never reconciles stale LocalStorage against an existing authoritative platform save.
   * Never falls back to writing LocalStorage if the Data Module is unavailable or fails.
   */
  private async loadCrazyGamesAuthoritative(): Promise<SaveLoadOutcome> {
    if (!this.platformProvider || !this.platformProvider.isDataModuleAvailable()) {
      const warn =
        'CrazyGames Data Module is unavailable. Gameplay remains active in session memory only; progress is not being saved.';
      this.lastWarning = warn;
      this.lastStorageStatus = 'crazygames-error-memory-only';
      const fresh = this.lastKnownGood ?? createFreshSaveData();
      this.lastKnownGood = fresh;
      return {
        data: fresh,
        mode: 'crazygames',
        source: 'fresh',
        recoveredFromBackup: false,
        migratedLegacySave: false,
        storageAvailable: false,
        storageStatus: 'crazygames-error-memory-only',
        platformConfirmed: false,
        warning: warn,
      };
    }

    // Step 3: Read the authoritative platform save
    const platformRes = await this.platformProvider.loadData(PLATFORM_DATA_KEY);
    if (!platformRes.confirmed) {
      const warn =
        'Could not load save data from CrazyGames Data Module. Gameplay continues in session memory only; progress is not saved.';
      this.lastWarning = warn;
      this.lastStorageStatus = 'crazygames-error-memory-only';
      const fallback = this.lastKnownGood ?? createFreshSaveData();
      this.lastKnownGood = fallback;
      return {
        data: fallback,
        mode: 'crazygames',
        source: 'fresh',
        recoveredFromBackup: false,
        migratedLegacySave: false,
        storageAvailable: false,
        storageStatus: 'crazygames-error-memory-only',
        platformConfirmed: false,
        warning: warn,
      };
    }

    // Step 4: If a valid platform save exists, load it as authoritative (NEVER overwrite or reconcile with stale LocalStorage)
    const parsedPlatform = platformRes.data ? this.tryParseAndMigrate(platformRes.data) : null;
    if (parsedPlatform) {
      this.lastKnownGood = parsedPlatform;
      this.lastWarning = null;
      this.lastStorageStatus = 'crazygames-confirmed';
      return {
        data: parsedPlatform,
        mode: 'crazygames',
        source: 'platform',
        recoveredFromBackup: false,
        migratedLegacySave: false,
        storageAvailable: true,
        storageStatus: 'crazygames-confirmed',
        platformConfirmed: true,
      };
    }

    // Step 5: No valid platform save exists -> inspect read-only for valid legacy standalone save
    const legacySave = this.inspectLegacyStandaloneSaveReadOnly();
    if (legacySave && hasMeaningfulProgress(legacySave)) {
      // Step 6 & 7: Migrate legacy progress once into platform Data Module & confirm write before reporting success
      const signedLegacy = this.signSave(legacySave);
      const writeRes = await this.platformProvider.saveData(
        PLATFORM_DATA_KEY,
        JSON.stringify(signedLegacy)
      );

      this.lastKnownGood = signedLegacy;
      if (writeRes.confirmed) {
        this.lastWarning = null;
        this.lastStorageStatus = 'crazygames-migrated';
        return {
          data: signedLegacy,
          mode: 'crazygames',
          source: 'migrated-legacy',
          recoveredFromBackup: false,
          migratedLegacySave: true,
          storageAvailable: true,
          storageStatus: 'crazygames-migrated',
          platformConfirmed: true,
        };
      }

      const warn =
        'Found legacy local progress, but migrating it to CrazyGames Data Module failed. Progress is active in session memory only and is not saved to CrazyGames.';
      this.lastWarning = warn;
      this.lastStorageStatus = 'crazygames-error-memory-only';
      return {
        data: signedLegacy,
        mode: 'crazygames',
        source: 'fresh',
        recoveredFromBackup: false,
        migratedLegacySave: false,
        storageAvailable: false,
        storageStatus: 'crazygames-error-memory-only',
        platformConfirmed: false,
        warning: warn,
      };
    }

    // Step 8: No platform save and no legacy save -> create a fresh save in the platform store
    const fresh = createFreshSaveData();
    const initWrite = await this.platformProvider.saveData(
      PLATFORM_DATA_KEY,
      JSON.stringify(fresh)
    );
    this.lastKnownGood = fresh;

    if (initWrite.confirmed) {
      this.lastWarning = null;
      this.lastStorageStatus = 'crazygames-confirmed';
      return {
        data: fresh,
        mode: 'crazygames',
        source: 'fresh',
        recoveredFromBackup: false,
        migratedLegacySave: false,
        storageAvailable: true,
        storageStatus: 'crazygames-confirmed',
        platformConfirmed: true,
      };
    }

    const warn =
      'Unable to initialize save data in CrazyGames Data Module. Gameplay continues in session memory only; progress is not saved.';
    this.lastWarning = warn;
    this.lastStorageStatus = 'crazygames-error-memory-only';
    return {
      data: fresh,
      mode: 'crazygames',
      source: 'fresh',
      recoveredFromBackup: false,
      migratedLegacySave: false,
      storageAvailable: false,
      storageStatus: 'crazygames-error-memory-only',
      platformConfirmed: false,
      warning: warn,
    };
  }

  /** Read-only check of browser LocalStorage for one-time legacy standalone migration */
  private inspectLegacyStandaloneSaveReadOnly(): SaveDataV1 | null {
    if (!this.storage) return null;
    try {
      const primaryRaw = this.storage.getItem(PRIMARY_SAVE_KEY);
      if (primaryRaw) {
        const parsed = this.tryParseAndMigrate(primaryRaw);
        if (parsed) return parsed;
      }
      const backupRaw = this.storage.getItem(BACKUP_SAVE_KEY);
      if (backupRaw) {
        const parsed = this.tryParseAndMigrate(backupRaw);
        if (parsed) return parsed;
      }
    } catch {
      return null;
    }
    return null;
  }

  /** Standalone LocalStorage load with backup recovery, migrations, and corruption protection */
  public load(): SaveLoadOutcome {
    this.activeMode = 'standalone';

    if (!this.storage) {
      this.lastWarning =
        'Browser storage is unavailable (private browsing or restricted). Progress will remain active for this session only.';
      this.lastStorageStatus = 'standalone-memory-only';
      const fresh = createFreshSaveData();
      this.lastKnownGood = fresh;
      return {
        data: fresh,
        mode: 'standalone',
        source: 'fresh',
        recoveredFromBackup: false,
        migratedLegacySave: false,
        storageAvailable: false,
        storageStatus: 'standalone-memory-only',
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
        'Temporary browser storage read error. Existing save data was not overwritten.';
      this.lastStorageStatus = 'standalone-memory-only';
      const fallback = this.lastKnownGood ?? createFreshSaveData();
      return {
        data: fallback,
        mode: 'standalone',
        source: 'fresh',
        recoveredFromBackup: false,
        migratedLegacySave: false,
        storageAvailable: false,
        storageStatus: 'standalone-memory-only',
        platformConfirmed: false,
        warning: this.lastWarning,
      };
    }

    if (primaryRaw) {
      const parsedPrimary = this.tryParseAndMigrate(primaryRaw);
      if (parsedPrimary) {
        this.lastKnownGood = parsedPrimary;
        this.lastWarning = null;
        this.lastStorageStatus = 'standalone-local';
        return {
          data: parsedPrimary,
          mode: 'standalone',
          source: 'primary',
          recoveredFromBackup: false,
          migratedLegacySave: false,
          storageAvailable: true,
          storageStatus: 'standalone-local',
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
        this.lastStorageStatus = 'standalone-local';
        try {
          this.storage.setItem(PRIMARY_SAVE_KEY, JSON.stringify(parsedBackup));
        } catch {
          // Ignore heal failure; backup remains safe
        }
        return {
          data: parsedBackup,
          mode: 'standalone',
          source: 'backup',
          recoveredFromBackup: true,
          migratedLegacySave: false,
          storageAvailable: true,
          storageStatus: 'standalone-local',
          platformConfirmed: false,
          warning: this.lastWarning,
        };
      }
    }

    const fresh = createFreshSaveData();
    this.lastKnownGood = fresh;
    this.lastStorageStatus = 'standalone-local';
    if (primaryRaw || backupRaw) {
      this.lastWarning =
        'Saved data could not be validated. Started a clean session without erasing raw backup records.';
    } else {
      this.lastWarning = null;
    }
    return {
      data: fresh,
      mode: 'standalone',
      source: 'fresh',
      recoveredFromBackup: false,
      migratedLegacySave: false,
      storageAvailable: true,
      storageStatus: 'standalone-local',
      platformConfirmed: false,
      warning: this.lastWarning ?? undefined,
    };
  }

  /**
   * Authoritative write for the currently active persistence environment.
   * - Standalone: writes primary + last-known-good backup to LocalStorage.
   * - CrazyGames: writes ONLY to CrazyGames Data Module (NO parallel LocalStorage write, NO LocalStorage fallback).
   */
  public async saveActive(data: SaveDataV1): Promise<SaveWriteOutcome> {
    if (this.activeMode === 'standalone') {
      return this.save(data);
    }

    const signed = this.signSave(data);
    this.lastKnownGood = signed;

    if (!this.platformProvider || !this.platformProvider.isDataModuleAvailable()) {
      const warn =
        'CrazyGames Data Module is unavailable. Progress is held in session memory only and has NOT been saved.';
      this.lastWarning = warn;
      this.lastStorageStatus = 'crazygames-error-memory-only';
      return {
        success: false,
        mode: 'crazygames',
        localSaved: false,
        platformConfirmed: false,
        storageStatus: 'crazygames-error-memory-only',
        warning: warn,
      };
    }

    const platformRes = await this.platformProvider.saveData(
      PLATFORM_DATA_KEY,
      JSON.stringify(signed)
    );

    if (platformRes.confirmed) {
      this.lastWarning = null;
      this.lastStorageStatus = 'crazygames-confirmed';
      return {
        success: true,
        mode: 'crazygames',
        localSaved: false,
        platformConfirmed: true,
        storageStatus: 'crazygames-confirmed',
      };
    }

    const warn =
      'Failed to save progress to CrazyGames Data Module. Gameplay continues in session memory only; your latest progress is not saved.';
    this.lastWarning = warn;
    this.lastStorageStatus = 'crazygames-error-memory-only';
    return {
      success: false,
      mode: 'crazygames',
      localSaved: false,
      platformConfirmed: false,
      storageStatus: 'crazygames-error-memory-only',
      warning: warn,
    };
  }

  /** Synchronous standalone LocalStorage write with atomic-style backup preservation */
  public save(data: SaveDataV1): SaveWriteOutcome {
    const signed = this.signSave(data);

    if (!this.storage) {
      this.lastWarning =
        'Local storage is unavailable. Progress cannot persist after closing this tab.';
      this.lastStorageStatus = 'standalone-memory-only';
      this.lastKnownGood = signed;
      return {
        success: false,
        mode: 'standalone',
        localSaved: false,
        platformConfirmed: false,
        storageStatus: 'standalone-memory-only',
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
      this.lastStorageStatus = 'standalone-local';
      return {
        success: true,
        mode: 'standalone',
        localSaved: true,
        platformConfirmed: false,
        storageStatus: 'standalone-local',
      };
    } catch {
      this.lastWarning =
        'Unable to write save data (storage quota exceeded or restricted). Gameplay continues in session memory.';
      this.lastStorageStatus = 'standalone-memory-only';
      return {
        success: false,
        mode: 'standalone',
        localSaved: false,
        platformConfirmed: false,
        storageStatus: 'standalone-memory-only',
        warning: this.lastWarning,
      };
    }
  }

  /**
   * Authoritative Reset All Progress:
   * - Persists fresh save into the current authoritative store before reporting success.
   * - Clears backup / legacy standalone keys so deleted progress cannot resurrect on reload.
   * - Reports storage failures honestly without claiming reset was persisted.
   */
  public async resetActive(): Promise<SaveResetOutcome> {
    const fresh = createFreshSaveData();

    if (this.activeMode === 'standalone') {
      if (!this.storage) {
        const warn =
          'Browser storage is unavailable. Active session was reset in memory, but persistent storage could not be updated.';
        this.lastKnownGood = fresh;
        this.lastWarning = warn;
        this.lastStorageStatus = 'standalone-memory-only';
        return {
          data: fresh,
          success: false,
          mode: 'standalone',
          localSaved: false,
          platformConfirmed: false,
          storageStatus: 'standalone-memory-only',
          warning: warn,
        };
      }

      try {
        const serialized = JSON.stringify(fresh);
        this.storage.setItem(PRIMARY_SAVE_KEY, serialized);
        this.storage.setItem(BACKUP_SAVE_KEY, serialized);
        this.lastKnownGood = fresh;
        this.lastWarning = null;
        this.lastStorageStatus = 'standalone-local';
        return {
          data: fresh,
          success: true,
          mode: 'standalone',
          localSaved: true,
          platformConfirmed: false,
          storageStatus: 'standalone-local',
        };
      } catch {
        const warn =
          'Could not persist progress reset to browser storage. Active session was reset in memory only.';
        this.lastKnownGood = fresh;
        this.lastWarning = warn;
        this.lastStorageStatus = 'standalone-memory-only';
        return {
          data: fresh,
          success: false,
          mode: 'standalone',
          localSaved: false,
          platformConfirmed: false,
          storageStatus: 'standalone-memory-only',
          warning: warn,
        };
      }
    }

    // CrazyGames authoritative reset
    if (!this.platformProvider || !this.platformProvider.isDataModuleAvailable()) {
      const warn =
        'CrazyGames Data Module is unavailable. Progress could not be reset in CrazyGames storage.';
      this.lastWarning = warn;
      this.lastStorageStatus = 'crazygames-error-memory-only';
      return {
        data: fresh,
        success: false,
        mode: 'crazygames',
        localSaved: false,
        platformConfirmed: false,
        storageStatus: 'crazygames-error-memory-only',
        warning: warn,
      };
    }

    const platformRes = await this.platformProvider.saveData(
      PLATFORM_DATA_KEY,
      JSON.stringify(fresh)
    );

    if (!platformRes.confirmed) {
      const warn =
        'Failed to persist reset to CrazyGames Data Module. Previous platform save may still exist on reload.';
      this.lastWarning = warn;
      this.lastStorageStatus = 'crazygames-error-memory-only';
      return {
        data: fresh,
        success: false,
        mode: 'crazygames',
        localSaved: false,
        platformConfirmed: false,
        storageStatus: 'crazygames-error-memory-only',
        warning: warn,
      };
    }

    // Remove any stale legacy standalone keys so deleted progress can never re-migrate
    this.clearLegacyStandaloneKeysBestEffort();

    this.lastKnownGood = fresh;
    this.lastWarning = null;
    this.lastStorageStatus = 'crazygames-confirmed';
    return {
      data: fresh,
      success: true,
      mode: 'crazygames',
      localSaved: false,
      platformConfirmed: true,
      storageStatus: 'crazygames-confirmed',
    };
  }

  private clearLegacyStandaloneKeysBestEffort(): void {
    if (!this.storage) return;
    try {
      this.storage.removeItem(PRIMARY_SAVE_KEY);
      this.storage.removeItem(BACKUP_SAVE_KEY);
    } catch {
      // Non-fatal
    }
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
