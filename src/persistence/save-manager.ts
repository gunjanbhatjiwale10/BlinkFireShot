import { SAVE_SCHEMA_VERSION, type SaveDataV1 } from '../config/types';
import { MODES } from '../data/modes';
import { STARTING_WEAPON_IDS } from '../data/weapons';
import type { PlatformDataProvider } from '../platform/crazygames-adapter';
import { migrateSaveData } from './migrations';
import { computeSaveChecksum, createFreshSaveData } from './save-schema';

export const PRIMARY_SAVE_KEY = 'blinkfireshot_save_v1_primary';
export const BACKUP_SAVE_KEY = 'blinkfireshot_save_v1_backup';
export const PLATFORM_DATA_KEY = 'blinkfireshot_save_v1';
export const PLATFORM_MIGRATION_MARKER_KEY = 'blinkfireshot_legacy_migrated_v1';

/** Official CrazyGames Data Module per-game storage limit: 1 MB (1,048,576 bytes). */
export const MAX_PLATFORM_DATA_BYTES = 1024 * 1024;

export type PersistenceMode = 'standalone' | 'crazygames';

/** Explicit platform save inspection states (RC1 P0). */
export type PlatformSaveState = 'EMPTY' | 'VALID' | 'CORRUPT' | 'UNAVAILABLE' | 'ERROR';

/**
 * Honest Data Module synchronization status (RC1 P0).
 * CrazyGames SDK.data.setItem() is a LocalStorage-like API whose account cloud sync
 * occurs asynchronously in the background without client-side cloud confirmation.
 */
export type PlatformSyncStatus =
  | 'not-applicable'
  | 'accepted-local-api'
  | 'account-sync-verified'
  | 'save-failed'
  | 'sync-status-unknown';

export type SaveStorageStatus =
  | 'standalone-local'
  | 'standalone-memory-only'
  | 'crazygames-local-api-accepted'
  | 'crazygames-migrated-local-api'
  | 'crazygames-corrupt-protected'
  | 'crazygames-error-memory-only';

export type CorruptRecoveryAction = 'start-fresh' | 'retry-read';

export interface SaveDiagnosticEntry {
  timestamp: string;
  code:
    | 'PLATFORM_SAVE_CORRUPT'
    | 'PLATFORM_UNAVAILABLE'
    | 'PLATFORM_READ_ERROR'
    | 'PLATFORM_WRITE_ERROR'
    | 'PLATFORM_SIZE_LIMIT_EXCEEDED'
    | 'PLATFORM_WRITE_LOCKED_CORRUPT'
    | 'PLATFORM_MIGRATION_FAILED'
    | 'PLATFORM_MIGRATION_MARKER_FAILED'
    | 'PLATFORM_CORRUPT_RECOVERED'
    | 'STANDALONE_BACKUP_RECOVERED'
    | 'STANDALONE_STORAGE_ERROR';
  platformState: PlatformSaveState | null;
  detail: string;
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface SaveLoadOutcome {
  data: SaveDataV1;
  mode: PersistenceMode;
  platformSaveState: PlatformSaveState | null;
  syncStatus: PlatformSyncStatus;
  source: 'primary' | 'backup' | 'platform' | 'migrated-legacy' | 'fresh';
  recoveredFromBackup: boolean;
  migratedLegacySave: boolean;
  corruptPlatformSaveDetected: boolean;
  storageAvailable: boolean;
  storageStatus: SaveStorageStatus;
  /** True only when the CrazyGames Data Module local API accepted/read the record cleanly. */
  platformApiAccepted: boolean;
  warning?: string;
}

export interface SaveWriteOutcome {
  success: boolean;
  mode: PersistenceMode;
  localSaved: boolean;
  platformApiAccepted: boolean;
  syncStatus: PlatformSyncStatus;
  storageStatus: SaveStorageStatus;
  payloadBytes?: number;
  warning?: string;
}

export interface SaveResetOutcome {
  data: SaveDataV1;
  success: boolean;
  mode: PersistenceMode;
  localSaved: boolean;
  platformApiAccepted: boolean;
  syncStatus: PlatformSyncStatus;
  storageStatus: SaveStorageStatus;
  warning?: string;
}

function getUtf8ByteLength(value: string): number {
  if (typeof TextEncoder !== 'undefined') {
    return new TextEncoder().encode(value).length;
  }
  return value.length * 2;
}

function hasMeaningfulProgress(save: SaveDataV1): boolean {
  const totalCleared = MODES.reduce(
    (sum, m) => sum + Object.keys(save.modes[m.modeId].completedLevels).length,
    0
  );
  return (
    totalCleared > 0 ||
    save.highestGlobalLevelCompleted > 0 ||
    save.unlockedWeapons.length > STARTING_WEAPON_IDS.length ||
    save.selectedWeapon !== 'basic-blaster' ||
    save.qualifyingLevels85.length > 0 ||
    save.lifetimeStats.totalScore > 0 ||
    save.lifetimeStats.totalShotsFired > 0 ||
    (save.survivalRecords?.survivalRush.runsPlayed ?? 0) > 0 ||
    (save.survivalRecords?.endlessMarathon.runsPlayed ?? 0) > 0
  );
}

/**
 * Section 13 & RC1 P0 — Hardened, Strictly Separated Persistence Manager
 *
 * A. Standalone environment ('standalone'):
 *    - Browser LocalStorage is authoritative.
 *    - Preserves primary save, last-known-good backup, checksum validation,
 *      v0->v1 migrations, corruption recovery, and non-destructive failure handling.
 *
 * B. CrazyGames environment ('crazygames'):
 *    - CrazyGames Data Module is the SOLE authoritative store (guest & logged-in).
 *    - Distinguishes explicit platform save states: EMPTY, VALID, CORRUPT, UNAVAILABLE, ERROR.
 *    - Protects CORRUPT platform records: never overwrites automatically, never migrates stale
 *      LocalStorage over them, locks routine writes until explicit user recovery, and logs diagnostics.
 *    - Accurately distinguishes local Data Module API acceptance vs unknown async cloud account sync.
 *    - Enforces the 1 MB CrazyGames Data Module storage limit and performs zero parallel LocalStorage writes.
 */
export class SaveManager {
  private storage: StorageLike | null;
  private platformProvider: PlatformDataProvider | null = null;
  private activeMode: PersistenceMode = 'standalone';
  private lastKnownGood: SaveDataV1 | null = null;
  private lastWarning: string | null = null;
  private lastStorageStatus: SaveStorageStatus = 'standalone-local';
  private lastPlatformSaveState: PlatformSaveState | null = null;
  private lastSyncStatus: PlatformSyncStatus = 'not-applicable';
  private corruptPlatformRecordRaw: string | null = null;
  private platformWriteLockedByCorruptSave = false;
  private diagnostics: SaveDiagnosticEntry[] = [];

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

  public getPlatformSaveState(): PlatformSaveState | null {
    return this.lastPlatformSaveState;
  }

  public getSyncStatus(): PlatformSyncStatus {
    return this.lastSyncStatus;
  }

  public isCorruptPlatformSaveProtected(): boolean {
    return this.platformWriteLockedByCorruptSave;
  }

  public getPreservedCorruptPlatformRecord(): string | null {
    return this.corruptPlatformRecordRaw;
  }

  public getDiagnostics(): readonly SaveDiagnosticEntry[] {
    return this.diagnostics;
  }

  public getLastWarning(): string | null {
    return this.lastWarning;
  }

  private recordDiagnostic(
    code: SaveDiagnosticEntry['code'],
    platformState: PlatformSaveState | null,
    detail: string
  ): void {
    this.diagnostics.push({
      timestamp: new Date().toISOString(),
      code,
      platformState,
      detail,
    });
    if (this.diagnostics.length > 25) {
      this.diagnostics.shift();
    }
  }

  /**
   * Writes the one-time legacy migration marker and explicitly checks confirmation.
   * Primary platform saves remain valid even if the marker write fails, while the failure
   * is logged in diagnostics and surfaced as a non-fatal warning.
   */
  private async persistMigrationMarker(
    context: string
  ): Promise<{ confirmed: boolean; warning?: string }> {
    if (!this.platformProvider || !this.platformProvider.isDataModuleAvailable()) {
      const detail = `Migration marker write skipped (${context}): Data Module unavailable.`;
      this.recordDiagnostic('PLATFORM_MIGRATION_MARKER_FAILED', this.lastPlatformSaveState, detail);
      return { confirmed: false, warning: detail };
    }
    const markerRes = await this.platformProvider.saveData(PLATFORM_MIGRATION_MARKER_KEY, '1');
    if (markerRes.confirmed) {
      return { confirmed: true };
    }
    const warning = `Save data was accepted by CrazyGames Data Module, but writing the migration marker (${context}) failed. Your saved progress remains intact.`;
    this.recordDiagnostic(
      'PLATFORM_MIGRATION_MARKER_FAILED',
      'VALID',
      `${context}: ${markerRes.error ?? 'Migration marker write failed'}`
    );
    return { confirmed: false, warning };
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
      this.lastPlatformSaveState = null;
      this.lastSyncStatus = 'not-applicable';
      this.corruptPlatformRecordRaw = null;
      this.platformWriteLockedByCorruptSave = false;
      return this.load();
    }

    return this.loadCrazyGamesAuthoritative();
  }

  /**
   * Controlled CrazyGames Data Module initialization with explicit state classification:
   * EMPTY | VALID | CORRUPT | UNAVAILABLE | ERROR.
   */
  private async loadCrazyGamesAuthoritative(): Promise<SaveLoadOutcome> {
    this.corruptPlatformRecordRaw = null;
    this.platformWriteLockedByCorruptSave = false;

    // 1. UNAVAILABLE
    if (!this.platformProvider || !this.platformProvider.isDataModuleAvailable()) {
      const warn =
        'CrazyGames Data Module is unavailable. Gameplay continues in session memory only; progress is not being saved.';
      this.lastWarning = warn;
      this.lastPlatformSaveState = 'UNAVAILABLE';
      this.lastSyncStatus = 'sync-status-unknown';
      this.lastStorageStatus = 'crazygames-error-memory-only';
      this.recordDiagnostic('PLATFORM_UNAVAILABLE', 'UNAVAILABLE', warn);
      const fresh = this.lastKnownGood ?? createFreshSaveData();
      this.lastKnownGood = fresh;
      return {
        data: fresh,
        mode: 'crazygames',
        platformSaveState: 'UNAVAILABLE',
        syncStatus: 'sync-status-unknown',
        source: 'fresh',
        recoveredFromBackup: false,
        migratedLegacySave: false,
        corruptPlatformSaveDetected: false,
        storageAvailable: false,
        storageStatus: 'crazygames-error-memory-only',
        platformApiAccepted: false,
        warning: warn,
      };
    }

    // 2. Read authoritative platform record
    const platformRes = await this.platformProvider.loadData(PLATFORM_DATA_KEY);
    if (!platformRes.confirmed) {
      const warn =
        'Failed to read save data from CrazyGames Data Module. Gameplay continues in session memory only; progress is not saved.';
      this.lastWarning = warn;
      this.lastPlatformSaveState = 'ERROR';
      this.lastSyncStatus = 'sync-status-unknown';
      this.lastStorageStatus = 'crazygames-error-memory-only';
      this.recordDiagnostic(
        'PLATFORM_READ_ERROR',
        'ERROR',
        platformRes.error ?? 'Unknown Data Module read error'
      );
      const fallback = this.lastKnownGood ?? createFreshSaveData();
      this.lastKnownGood = fallback;
      return {
        data: fallback,
        mode: 'crazygames',
        platformSaveState: 'ERROR',
        syncStatus: 'sync-status-unknown',
        source: 'fresh',
        recoveredFromBackup: false,
        migratedLegacySave: false,
        corruptPlatformSaveDetected: false,
        storageAvailable: false,
        storageStatus: 'crazygames-error-memory-only',
        platformApiAccepted: false,
        warning: warn,
      };
    }

    const rawPlatformRecord = platformRes.data;
    const hasNonEmptyPlatformRecord =
      typeof rawPlatformRecord === 'string' && rawPlatformRecord.trim().length > 0;

    if (hasNonEmptyPlatformRecord) {
      const parsedPlatform = this.tryParseAndMigrate(rawPlatformRecord);
      if (parsedPlatform) {
        // 3. VALID — Authoritative platform save exists. Never reconcile or overwrite with stale LocalStorage.
        const wasLegacySchema = this.wasLegacySchemaRecord(rawPlatformRecord);
        let upgradeWarning: string | undefined;
        if (wasLegacySchema) {
          const upgradedSerialized = JSON.stringify(parsedPlatform);
          if (getUtf8ByteLength(upgradedSerialized) <= MAX_PLATFORM_DATA_BYTES) {
            const upgradeWrite = await this.platformProvider.saveData(
              PLATFORM_DATA_KEY,
              upgradedSerialized
            );
            if (!upgradeWrite.confirmed) {
              upgradeWarning =
                'Your v1.0 save was migrated in memory, but persisting the upgraded format to CrazyGames Data Module failed. Your previous record remains safe.';
            }
          }
        }
        this.lastKnownGood = parsedPlatform;
        this.lastWarning = upgradeWarning ?? null;
        this.lastPlatformSaveState = 'VALID';
        this.lastSyncStatus = upgradeWarning ? 'save-failed' : 'accepted-local-api';
        this.lastStorageStatus = 'crazygames-local-api-accepted';
        return {
          data: parsedPlatform,
          mode: 'crazygames',
          platformSaveState: 'VALID',
          syncStatus: this.lastSyncStatus,
          source: 'platform',
          recoveredFromBackup: false,
          migratedLegacySave: wasLegacySchema,
          corruptPlatformSaveDetected: false,
          storageAvailable: true,
          storageStatus: 'crazygames-local-api-accepted',
          platformApiAccepted: !upgradeWarning,
          warning: upgradeWarning,
        };
      }

      // 4. CORRUPT — Non-empty platform record failed validation!
      // Preserve the original record untouched, lock routine writes, do NOT overwrite or migrate legacy data over it.
      this.corruptPlatformRecordRaw = rawPlatformRecord;
      this.platformWriteLockedByCorruptSave = true;
      const warn =
        'Your CrazyGames save record appears damaged and has been preserved untouched. Playing now runs in temporary session memory until you retry reading or explicitly initialize a fresh save in Settings.';
      this.lastWarning = warn;
      this.lastPlatformSaveState = 'CORRUPT';
      this.lastSyncStatus = 'sync-status-unknown';
      this.lastStorageStatus = 'crazygames-corrupt-protected';
      this.recordDiagnostic(
        'PLATFORM_SAVE_CORRUPT',
        'CORRUPT',
        `Non-empty platform record (${getUtf8ByteLength(rawPlatformRecord)} bytes) failed schema/checksum validation; preserved untouched.`
      );
      const tempSession = createFreshSaveData();
      this.lastKnownGood = tempSession;
      return {
        data: tempSession,
        mode: 'crazygames',
        platformSaveState: 'CORRUPT',
        syncStatus: 'sync-status-unknown',
        source: 'fresh',
        recoveredFromBackup: false,
        migratedLegacySave: false,
        corruptPlatformSaveDetected: true,
        storageAvailable: false,
        storageStatus: 'crazygames-corrupt-protected',
        platformApiAccepted: false,
        warning: warn,
      };
    }

    // 5. EMPTY — No platform save exists yet.
    this.lastPlatformSaveState = 'EMPTY';

    // Check migration sentinel so legacy migration NEVER repeats once previously completed/reset
    const markerRes = await this.platformProvider.loadData(PLATFORM_MIGRATION_MARKER_KEY);
    const alreadyMigrated = markerRes.confirmed && markerRes.data === '1';

    if (!alreadyMigrated) {
      const legacySave = this.inspectLegacyStandaloneSaveReadOnly();
      if (legacySave && hasMeaningfulProgress(legacySave)) {
        const signedLegacy = this.signSave(legacySave);
        const serializedLegacy = JSON.stringify(signedLegacy);
        const byteLen = getUtf8ByteLength(serializedLegacy);

        if (byteLen > MAX_PLATFORM_DATA_BYTES) {
          const warn =
            'Legacy local save exceeds the 1 MB CrazyGames Data Module limit and could not be migrated. Legacy local data was left intact.';
          this.lastWarning = warn;
          this.lastSyncStatus = 'save-failed';
          this.lastStorageStatus = 'crazygames-error-memory-only';
          this.recordDiagnostic('PLATFORM_SIZE_LIMIT_EXCEEDED', 'EMPTY', warn);
          this.lastKnownGood = signedLegacy;
          return {
            data: signedLegacy,
            mode: 'crazygames',
            platformSaveState: 'EMPTY',
            syncStatus: 'save-failed',
            source: 'fresh',
            recoveredFromBackup: false,
            migratedLegacySave: false,
            corruptPlatformSaveDetected: false,
            storageAvailable: false,
            storageStatus: 'crazygames-error-memory-only',
            platformApiAccepted: false,
            warning: warn,
          };
        }

        const writeRes = await this.platformProvider.saveData(PLATFORM_DATA_KEY, serializedLegacy);
        this.lastKnownGood = signedLegacy;

        if (writeRes.confirmed) {
          // Record one-time migration marker and log/surface any marker write failure without losing primary save
          const markerOutcome = await this.persistMigrationMarker('legacy-migration');
          this.lastWarning = markerOutcome.warning ?? null;
          this.lastPlatformSaveState = 'VALID';
          this.lastSyncStatus = 'accepted-local-api';
          this.lastStorageStatus = 'crazygames-migrated-local-api';
          return {
            data: signedLegacy,
            mode: 'crazygames',
            platformSaveState: 'VALID',
            syncStatus: 'accepted-local-api',
            source: 'migrated-legacy',
            recoveredFromBackup: false,
            migratedLegacySave: true,
            corruptPlatformSaveDetected: false,
            storageAvailable: true,
            storageStatus: 'crazygames-migrated-local-api',
            platformApiAccepted: true,
            warning: markerOutcome.warning,
          };
        }

        // Migration write failed -> leave legacy local data completely intact, report honestly
        const warn =
          'Found legacy local progress, but writing it to CrazyGames Data Module failed. Your legacy local save was not altered; progress is active in session memory only.';
        this.lastWarning = warn;
        this.lastSyncStatus = 'save-failed';
        this.lastStorageStatus = 'crazygames-error-memory-only';
        this.recordDiagnostic(
          'PLATFORM_MIGRATION_FAILED',
          'EMPTY',
          writeRes.error ?? 'Migration write failed'
        );
        return {
          data: signedLegacy,
          mode: 'crazygames',
          platformSaveState: 'EMPTY',
          syncStatus: 'save-failed',
          source: 'fresh',
          recoveredFromBackup: false,
          migratedLegacySave: false,
          corruptPlatformSaveDetected: false,
          storageAvailable: false,
          storageStatus: 'crazygames-error-memory-only',
          platformApiAccepted: false,
          warning: warn,
        };
      }
    }

    // 6. EMPTY and no eligible legacy save -> initialize fresh save in platform Data Module
    const fresh = createFreshSaveData();
    const initWrite = await this.platformProvider.saveData(PLATFORM_DATA_KEY, JSON.stringify(fresh));
    this.lastKnownGood = fresh;

    if (initWrite.confirmed) {
      const markerOutcome = await this.persistMigrationMarker('fresh-init');
      this.lastWarning = markerOutcome.warning ?? null;
      this.lastPlatformSaveState = 'VALID';
      this.lastSyncStatus = 'accepted-local-api';
      this.lastStorageStatus = 'crazygames-local-api-accepted';
      return {
        data: fresh,
        mode: 'crazygames',
        platformSaveState: 'VALID',
        syncStatus: 'accepted-local-api',
        source: 'fresh',
        recoveredFromBackup: false,
        migratedLegacySave: false,
        corruptPlatformSaveDetected: false,
        storageAvailable: true,
        storageStatus: 'crazygames-local-api-accepted',
        platformApiAccepted: true,
        warning: markerOutcome.warning,
      };
    }

    const warn =
      'Unable to initialize save data in CrazyGames Data Module. Gameplay continues in session memory only; progress is not saved.';
    this.lastWarning = warn;
    this.lastSyncStatus = 'save-failed';
    this.lastStorageStatus = 'crazygames-error-memory-only';
    this.recordDiagnostic(
      'PLATFORM_WRITE_ERROR',
      'EMPTY',
      initWrite.error ?? 'Initial platform save write failed'
    );
    return {
      data: fresh,
      mode: 'crazygames',
      platformSaveState: 'EMPTY',
      syncStatus: 'save-failed',
      source: 'fresh',
      recoveredFromBackup: false,
      migratedLegacySave: false,
      corruptPlatformSaveDetected: false,
      storageAvailable: false,
      storageStatus: 'crazygames-error-memory-only',
      platformApiAccepted: false,
      warning: warn,
    };
  }

  /**
   * Explicit recovery flow for CORRUPT platform saves (RC1 P0).
   * - 'retry-read': re-reads CrazyGames Data Module without altering stored data.
   * - 'start-fresh': explicitly replaces the damaged platform record with a validated fresh save.
   */
  public async recoverCorruptPlatformSave(action: CorruptRecoveryAction): Promise<SaveLoadOutcome> {
    if (this.activeMode !== 'crazygames') {
      return this.load();
    }

    if (action === 'retry-read') {
      return this.loadCrazyGamesAuthoritative();
    }

    // Explicit user-confirmed overwrite with fresh save
    if (!this.platformProvider || !this.platformProvider.isDataModuleAvailable()) {
      const warn =
        'CrazyGames Data Module is unavailable. Corrupt save recovery could not be persisted.';
      this.lastWarning = warn;
      this.lastSyncStatus = 'save-failed';
      this.lastStorageStatus = 'crazygames-corrupt-protected';
      return {
        data: this.lastKnownGood ?? createFreshSaveData(),
        mode: 'crazygames',
        platformSaveState: 'UNAVAILABLE',
        syncStatus: 'save-failed',
        source: 'fresh',
        recoveredFromBackup: false,
        migratedLegacySave: false,
        corruptPlatformSaveDetected: true,
        storageAvailable: false,
        storageStatus: 'crazygames-corrupt-protected',
        platformApiAccepted: false,
        warning: warn,
      };
    }

    const fresh = createFreshSaveData();
    const writeRes = await this.platformProvider.saveData(PLATFORM_DATA_KEY, JSON.stringify(fresh));
    if (!writeRes.confirmed) {
      const warn =
        'Could not write a fresh save to CrazyGames Data Module. The damaged platform record remains protected.';
      this.lastWarning = warn;
      this.lastSyncStatus = 'save-failed';
      this.lastStorageStatus = 'crazygames-corrupt-protected';
      this.recordDiagnostic(
        'PLATFORM_WRITE_ERROR',
        'CORRUPT',
        writeRes.error ?? 'Corrupt recovery write failed'
      );
      return {
        data: this.lastKnownGood ?? fresh,
        mode: 'crazygames',
        platformSaveState: 'CORRUPT',
        syncStatus: 'save-failed',
        source: 'fresh',
        recoveredFromBackup: false,
        migratedLegacySave: false,
        corruptPlatformSaveDetected: true,
        storageAvailable: false,
        storageStatus: 'crazygames-corrupt-protected',
        platformApiAccepted: false,
        warning: warn,
      };
    }

    const markerOutcome = await this.persistMigrationMarker('corrupt-recovery');
    this.corruptPlatformRecordRaw = null;
    this.platformWriteLockedByCorruptSave = false;
    this.lastKnownGood = fresh;
    this.lastWarning = markerOutcome.warning ?? null;
    this.lastPlatformSaveState = 'VALID';
    this.lastSyncStatus = 'accepted-local-api';
    this.lastStorageStatus = 'crazygames-local-api-accepted';
    this.recordDiagnostic(
      'PLATFORM_CORRUPT_RECOVERED',
      'VALID',
      'User explicitly replaced corrupt platform save with a fresh validated save.'
    );

    return {
      data: fresh,
      mode: 'crazygames',
      platformSaveState: 'VALID',
      syncStatus: 'accepted-local-api',
      source: 'fresh',
      recoveredFromBackup: false,
      migratedLegacySave: false,
      corruptPlatformSaveDetected: false,
      storageAvailable: true,
      storageStatus: 'crazygames-local-api-accepted',
      platformApiAccepted: true,
      warning: markerOutcome.warning,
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
      this.recordDiagnostic('STANDALONE_STORAGE_ERROR', null, this.lastWarning);
      const fresh = createFreshSaveData();
      this.lastKnownGood = fresh;
      return {
        data: fresh,
        mode: 'standalone',
        platformSaveState: null,
        syncStatus: 'not-applicable',
        source: 'fresh',
        recoveredFromBackup: false,
        migratedLegacySave: false,
        corruptPlatformSaveDetected: false,
        storageAvailable: false,
        storageStatus: 'standalone-memory-only',
        platformApiAccepted: false,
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
      this.recordDiagnostic('STANDALONE_STORAGE_ERROR', null, this.lastWarning);
      const fallback = this.lastKnownGood ?? createFreshSaveData();
      return {
        data: fallback,
        mode: 'standalone',
        platformSaveState: null,
        syncStatus: 'not-applicable',
        source: 'fresh',
        recoveredFromBackup: false,
        migratedLegacySave: false,
        corruptPlatformSaveDetected: false,
        storageAvailable: false,
        storageStatus: 'standalone-memory-only',
        platformApiAccepted: false,
        warning: this.lastWarning,
      };
    }

    if (primaryRaw) {
      const parsedPrimary = this.tryParseAndMigrate(primaryRaw);
      if (parsedPrimary) {
        const wasLegacySchema = this.wasLegacySchemaRecord(primaryRaw);
        if (wasLegacySchema) {
          // Safely back up original pre-migration record before persisting upgraded v2 schema
          try {
            this.storage.setItem(BACKUP_SAVE_KEY, primaryRaw);
            this.storage.setItem(PRIMARY_SAVE_KEY, JSON.stringify(parsedPrimary));
          } catch {
            // Non-fatal: migrated save still active in memory and original save untouched
          }
        }
        this.lastKnownGood = parsedPrimary;
        this.lastWarning = null;
        this.lastStorageStatus = 'standalone-local';
        return {
          data: parsedPrimary,
          mode: 'standalone',
          platformSaveState: null,
          syncStatus: 'not-applicable',
          source: 'primary',
          recoveredFromBackup: false,
          migratedLegacySave: wasLegacySchema,
          corruptPlatformSaveDetected: false,
          storageAvailable: true,
          storageStatus: 'standalone-local',
          platformApiAccepted: false,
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
        this.recordDiagnostic('STANDALONE_BACKUP_RECOVERED', null, this.lastWarning);
        try {
          this.storage.setItem(PRIMARY_SAVE_KEY, JSON.stringify(parsedBackup));
        } catch {
          // Ignore heal failure; backup remains safe
        }
        return {
          data: parsedBackup,
          mode: 'standalone',
          platformSaveState: null,
          syncStatus: 'not-applicable',
          source: 'backup',
          recoveredFromBackup: true,
          migratedLegacySave: false,
          corruptPlatformSaveDetected: false,
          storageAvailable: true,
          storageStatus: 'standalone-local',
          platformApiAccepted: false,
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
      platformSaveState: null,
      syncStatus: 'not-applicable',
      source: 'fresh',
      recoveredFromBackup: false,
      migratedLegacySave: false,
      corruptPlatformSaveDetected: false,
      storageAvailable: true,
      storageStatus: 'standalone-local',
      platformApiAccepted: false,
      warning: this.lastWarning ?? undefined,
    };
  }

  /**
   * Authoritative write for the currently active persistence environment.
   * - Standalone: writes primary + last-known-good backup to LocalStorage.
   * - CrazyGames: writes ONLY to CrazyGames Data Module (enforces 1 MB cap, respects corrupt-save lock,
   *   never writes parallel LocalStorage, and honestly reports local Data Module API acceptance).
   */
  public async saveActive(data: SaveDataV1): Promise<SaveWriteOutcome> {
    if (this.activeMode === 'standalone') {
      return this.save(data);
    }

    const signed = this.signSave(data);
    this.lastKnownGood = signed;

    // Never silently overwrite a preserved corrupt platform record!
    if (this.platformWriteLockedByCorruptSave) {
      const warn =
        'Save blocked to protect your damaged CrazyGames record from accidental overwrite. Use Recovery in Settings to retry or start fresh.';
      this.lastWarning = warn;
      this.lastSyncStatus = 'sync-status-unknown';
      this.lastStorageStatus = 'crazygames-corrupt-protected';
      this.recordDiagnostic('PLATFORM_WRITE_LOCKED_CORRUPT', 'CORRUPT', warn);
      return {
        success: false,
        mode: 'crazygames',
        localSaved: false,
        platformApiAccepted: false,
        syncStatus: 'sync-status-unknown',
        storageStatus: 'crazygames-corrupt-protected',
        warning: warn,
      };
    }

    if (!this.platformProvider || !this.platformProvider.isDataModuleAvailable()) {
      const warn =
        'CrazyGames Data Module is unavailable. Progress is held in session memory only and has NOT been saved.';
      this.lastWarning = warn;
      this.lastPlatformSaveState = 'UNAVAILABLE';
      this.lastSyncStatus = 'save-failed';
      this.lastStorageStatus = 'crazygames-error-memory-only';
      this.recordDiagnostic('PLATFORM_UNAVAILABLE', 'UNAVAILABLE', warn);
      return {
        success: false,
        mode: 'crazygames',
        localSaved: false,
        platformApiAccepted: false,
        syncStatus: 'save-failed',
        storageStatus: 'crazygames-error-memory-only',
        warning: warn,
      };
    }

    const serialized = JSON.stringify(signed);
    const payloadBytes = getUtf8ByteLength(serialized);
    if (payloadBytes > MAX_PLATFORM_DATA_BYTES) {
      const warn = `Save data (${payloadBytes} bytes) exceeds the 1 MB CrazyGames Data Module storage limit and was not written.`;
      this.lastWarning = warn;
      this.lastSyncStatus = 'save-failed';
      this.lastStorageStatus = 'crazygames-error-memory-only';
      this.recordDiagnostic('PLATFORM_SIZE_LIMIT_EXCEEDED', this.lastPlatformSaveState, warn);
      return {
        success: false,
        mode: 'crazygames',
        localSaved: false,
        platformApiAccepted: false,
        syncStatus: 'save-failed',
        storageStatus: 'crazygames-error-memory-only',
        payloadBytes,
        warning: warn,
      };
    }

    const platformRes = await this.platformProvider.saveData(PLATFORM_DATA_KEY, serialized);

    if (platformRes.confirmed) {
      this.lastWarning = null;
      this.lastPlatformSaveState = 'VALID';
      this.lastSyncStatus = 'accepted-local-api';
      this.lastStorageStatus = 'crazygames-local-api-accepted';
      return {
        success: true,
        mode: 'crazygames',
        localSaved: false,
        platformApiAccepted: true,
        syncStatus: 'accepted-local-api',
        storageStatus: 'crazygames-local-api-accepted',
        payloadBytes,
      };
    }

    const warn =
      'Failed to save progress to CrazyGames Data Module. Gameplay continues in session memory only; your latest progress is not saved.';
    this.lastWarning = warn;
    this.lastSyncStatus = 'save-failed';
    this.lastStorageStatus = 'crazygames-error-memory-only';
    this.recordDiagnostic(
      'PLATFORM_WRITE_ERROR',
      this.lastPlatformSaveState,
      platformRes.error ?? 'Data Module setItem failed'
    );
    return {
      success: false,
      mode: 'crazygames',
      localSaved: false,
      platformApiAccepted: false,
      syncStatus: 'save-failed',
      storageStatus: 'crazygames-error-memory-only',
      payloadBytes,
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
        platformApiAccepted: false,
        syncStatus: 'not-applicable',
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
        platformApiAccepted: false,
        syncStatus: 'not-applicable',
        storageStatus: 'standalone-local',
        payloadBytes: getUtf8ByteLength(serialized),
      };
    } catch {
      this.lastWarning =
        'Unable to write save data (storage quota exceeded or restricted). Gameplay continues in session memory.';
      this.lastStorageStatus = 'standalone-memory-only';
      this.recordDiagnostic('STANDALONE_STORAGE_ERROR', null, this.lastWarning);
      return {
        success: false,
        mode: 'standalone',
        localSaved: false,
        platformApiAccepted: false,
        syncStatus: 'not-applicable',
        storageStatus: 'standalone-memory-only',
        warning: this.lastWarning,
      };
    }
  }

  /**
   * Authoritative Reset All Progress:
   * - Persists fresh save into the current authoritative store before reporting success.
   * - Clears backup / legacy standalone keys and sets migration marker so old progress cannot resurrect.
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
          platformApiAccepted: false,
          syncStatus: 'not-applicable',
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
          platformApiAccepted: false,
          syncStatus: 'not-applicable',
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
          platformApiAccepted: false,
          syncStatus: 'not-applicable',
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
      this.lastSyncStatus = 'save-failed';
      this.lastStorageStatus = 'crazygames-error-memory-only';
      return {
        data: fresh,
        success: false,
        mode: 'crazygames',
        localSaved: false,
        platformApiAccepted: false,
        syncStatus: 'save-failed',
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
      this.lastSyncStatus = 'save-failed';
      this.lastStorageStatus = this.platformWriteLockedByCorruptSave
        ? 'crazygames-corrupt-protected'
        : 'crazygames-error-memory-only';
      return {
        data: fresh,
        success: false,
        mode: 'crazygames',
        localSaved: false,
        platformApiAccepted: false,
        syncStatus: 'save-failed',
        storageStatus: this.lastStorageStatus,
        warning: warn,
      };
    }

    const markerOutcome = await this.persistMigrationMarker('reset-active');
    this.clearLegacyStandaloneKeysBestEffort();

    this.corruptPlatformRecordRaw = null;
    this.platformWriteLockedByCorruptSave = false;
    this.lastKnownGood = fresh;
    this.lastWarning = markerOutcome.warning ?? null;
    this.lastPlatformSaveState = 'VALID';
    this.lastSyncStatus = 'accepted-local-api';
    this.lastStorageStatus = 'crazygames-local-api-accepted';
    return {
      data: fresh,
      success: true,
      mode: 'crazygames',
      localSaved: false,
      platformApiAccepted: true,
      syncStatus: 'accepted-local-api',
      storageStatus: 'crazygames-local-api-accepted',
      warning: markerOutcome.warning,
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
    const { checksum: _ignored, ...rest } = data;
    const stampedBase: Omit<SaveDataV1, 'checksum'> = {
      ...rest,
      savedAt: new Date().toISOString(),
    };
    return {
      ...stampedBase,
      checksum: computeSaveChecksum(stampedBase),
    };
  }

  private wasLegacySchemaRecord(raw: string): boolean {
    try {
      const parsed = JSON.parse(raw) as { schemaVersion?: unknown };
      return parsed?.schemaVersion !== SAVE_SCHEMA_VERSION;
    } catch {
      return false;
    }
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
