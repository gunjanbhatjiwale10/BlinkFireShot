import type { SaveDataV1 } from '../config/types';
import { migrateSaveData } from './migrations';
import { computeSaveChecksum, createFreshSaveData } from './save-schema';

export const PRIMARY_SAVE_KEY = 'blinkfireshot_save_v1_primary';
export const BACKUP_SAVE_KEY = 'blinkfireshot_save_v1_backup';

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface SaveLoadOutcome {
  data: SaveDataV1;
  source: 'primary' | 'backup' | 'fresh';
  recoveredFromBackup: boolean;
  storageAvailable: boolean;
  warning?: string;
}

export interface SaveWriteOutcome {
  success: boolean;
  warning?: string;
}

/**
 * Section 13 — Versioned Local Persistence & Save Recovery Manager
 * Uses LocalStorage with a primary + last-known-good backup copy and checksum validation.
 * Never overwrites a valid backup with empty defaults after a corrupt primary read or transient error.
 */
export class SaveManager {
  private storage: StorageLike | null;
  private lastKnownGood: SaveDataV1 | null = null;
  private lastWarning: string | null = null;

  constructor(storage?: StorageLike | null) {
    if (storage !== undefined) {
      this.storage = storage;
    } else {
      this.storage = this.resolveBrowserStorage();
    }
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

  public load(): SaveLoadOutcome {
    if (!this.storage) {
      this.lastWarning = 'Browser storage is unavailable (private browsing or restricted). Progress will remain active for this session only.';
      const fresh = createFreshSaveData();
      this.lastKnownGood = fresh;
      return {
        data: fresh,
        source: 'fresh',
        recoveredFromBackup: false,
        storageAvailable: false,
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
      this.lastWarning = 'Temporary storage read error. Preserving existing storage without overwriting.';
      const fallback = this.lastKnownGood ?? createFreshSaveData();
      return {
        data: fallback,
        source: 'fresh',
        recoveredFromBackup: false,
        storageAvailable: false,
        warning: this.lastWarning,
      };
    }

    // Try primary first
    if (primaryRaw) {
      const parsedPrimary = this.tryParseAndMigrate(primaryRaw);
      if (parsedPrimary) {
        this.lastKnownGood = parsedPrimary;
        this.lastWarning = null;
        return {
          data: parsedPrimary,
          source: 'primary',
          recoveredFromBackup: false,
          storageAvailable: true,
        };
      }
    }

    // Primary missing or corrupt -> attempt backup recovery (NEVER erase valid backup)
    if (backupRaw) {
      const parsedBackup = this.tryParseAndMigrate(backupRaw);
      if (parsedBackup) {
        this.lastKnownGood = parsedBackup;
        this.lastWarning = 'Primary save file was corrupted and restored automatically from your last-known-good backup.';
        // Heal primary from valid backup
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
          warning: this.lastWarning,
        };
      }
    }

    // Both missing or unreadable -> start fresh, but DO NOT wipe storage if primaryRaw existed and was corrupt
    const fresh = createFreshSaveData();
    this.lastKnownGood = fresh;
    if (primaryRaw || backupRaw) {
      this.lastWarning = 'Saved data could not be validated. Started a clean session without erasing raw backup records.';
    } else {
      this.lastWarning = null;
    }
    return {
      data: fresh,
      source: 'fresh',
      recoveredFromBackup: false,
      storageAvailable: true,
      warning: this.lastWarning ?? undefined,
    };
  }

  public save(data: SaveDataV1): SaveWriteOutcome {
    const stampedBase: Omit<SaveDataV1, 'checksum'> = {
      ...data,
      savedAt: new Date().toISOString(),
    };
    const signed: SaveDataV1 = {
      ...stampedBase,
      checksum: computeSaveChecksum(stampedBase),
    };

    if (!this.storage) {
      this.lastWarning = 'Local storage is unavailable. Progress cannot persist after closing this tab.';
      this.lastKnownGood = signed;
      return { success: false, warning: this.lastWarning };
    }

    try {
      const serialized = JSON.stringify(signed);
      // Step 1: Copy existing valid primary to backup before writing new primary
      const existingPrimary = this.storage.getItem(PRIMARY_SAVE_KEY);
      if (existingPrimary && this.tryParseAndMigrate(existingPrimary)) {
        this.storage.setItem(BACKUP_SAVE_KEY, existingPrimary);
      }

      // Step 2: Write primary
      this.storage.setItem(PRIMARY_SAVE_KEY, serialized);

      // Step 3: Ensure backup exists if this is the first save
      if (!this.storage.getItem(BACKUP_SAVE_KEY)) {
        this.storage.setItem(BACKUP_SAVE_KEY, serialized);
      }

      this.lastKnownGood = signed;
      this.lastWarning = null;
      return { success: true };
    } catch {
      this.lastWarning = 'Unable to write save data (storage quota exceeded or restricted). Gameplay continues safely.';
      return { success: false, warning: this.lastWarning };
    }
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

  private tryParseAndMigrate(raw: string): SaveDataV1 | null {
    try {
      const parsed = JSON.parse(raw);
      return migrateSaveData(parsed);
    } catch {
      return null;
    }
  }
}
