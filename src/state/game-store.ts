import { AudioManager } from '../audio/audio-manager';
import { DEFAULT_WORLD_CONFIG } from '../config/provisional-defaults';
import type {
  ActiveHudSnapshot,
  LevelResultSummary,
  ModeId,
  PlayerSettings,
  SaveDataV1,
  ScreenId,
  WeaponId,
} from '../config/types';
import { validateConfigurations } from '../config/validator';
import { ACHIEVEMENT_CATALOG } from '../data/achievements';
import { getLevelDefinition } from '../data/levels';
import type { MobileInputState } from '../game/BlinkFireShotScene';
import {
  SaveManager,
  type CorruptRecoveryAction,
  type PersistenceMode,
  type PlatformSaveState,
  type PlatformSyncStatus,
  type SaveLoadOutcome,
  type SaveResetOutcome,
  type SaveStorageStatus,
  type SaveWriteOutcome,
  type StorageLike,
} from '../persistence/save-manager';
import { createFreshSaveData } from '../persistence/save-schema';
import {
  CrazyGamesAdapter,
  type PlatformDeviceType,
  type PlatformEnvironment,
  type PlatformSdkState,
} from '../platform/crazygames-adapter';
import { GameplayEngine, type VisualEffectEvent } from '../systems/gameplay-engine';
import { ProgressionManager } from '../systems/progression-manager';

export interface AppStateSnapshot {
  screen: ScreenId;
  loadingProgress: number;
  loadingLabel: string;
  configErrors: string[];
  saveWarning: string | null;
  saveStorageStatus: SaveStorageStatus;
  persistenceMode: PersistenceMode;
  platformSaveState: PlatformSaveState | null;
  platformSyncStatus: PlatformSyncStatus;
  corruptPlatformSaveDetected: boolean;
  sdkState: PlatformSdkState;
  sdkEnvironment: PlatformEnvironment;
  platformDeviceType: PlatformDeviceType;
  platformMuteAudio: boolean;
  save: SaveDataV1;
  selectedMode: ModeId;
  selectedLevelNumber: number;
  hud: ActiveHudSnapshot;
  lastResult: LevelResultSummary | null;
  pendingWeaponReveals: Array<{ weaponId: WeaponId; achievementId: string }>;
}

export interface GameStoreOptions {
  storage?: StorageLike | null;
  platform?: CrazyGamesAdapter;
  /** Debounce delay for frequent settings updates (default 400ms; set 0 in tests if needed). */
  settingsSaveDebounceMs?: number;
}

type Listener = () => void;

/**
 * Single source of truth connecting GameplayEngine, SaveManager, ProgressionManager,
 * AudioManager, CrazyGamesAdapter, and React UI screens.
 */
export class GameStore {
  public readonly saveManager: SaveManager;
  public readonly progression: ProgressionManager;
  public readonly audio: AudioManager;
  public readonly platform: CrazyGamesAdapter;
  public readonly engine: GameplayEngine;
  public readonly mobileInput: MobileInputState = {
    leftHeld: false,
    rightHeld: false,
    fireQueued: false,
    fireHeld: false,
    reloadQueued: false,
    grenadeQueued: false,
  };

  private listeners = new Set<Listener>();
  private fxListener: ((fx: VisualEffectEvent) => void) | null = null;
  private snapshot: AppStateSnapshot;
  private bootstrapPromise: Promise<void> | null = null;
  private saveSequence = 0;
  private settingsSaveDebounceMs: number;
  private pendingDebouncedSave: SaveDataV1 | null = null;
  private debounceTimer: ReturnType<typeof setTimeout> | null = null;
  /** Guards against sending gameplayStop merely on passive focus/tab visibility loss */
  private suppressNextStopNotification = false;
  /** Tracks whether closing an overlay modal returns to the floating menu or gameplay stage */
  private modalReturnScreen: 'menu' | 'gameplay' = 'menu';

  constructor(options?: GameStoreOptions) {
    this.saveManager = new SaveManager(options?.storage);
    this.progression = new ProgressionManager();
    this.audio = new AudioManager();
    this.platform = options?.platform ?? new CrazyGamesAdapter();
    this.settingsSaveDebounceMs = Math.max(0, options?.settingsSaveDebounceMs ?? 400);

    // Start with clean in-memory defaults until bootstrap() determines the authoritative persistence environment
    const initialSave = createFreshSaveData();
    this.audio.applySettings(initialSave.settings);

    this.engine = new GameplayEngine(
      initialSave.unlockedWeapons,
      initialSave.selectedWeapon,
      DEFAULT_WORLD_CONFIG
    );

    this.engine.setCallbacks({
      onLevelEnd: (summary) => this.handleLevelEnd(summary),
      onStateChange: (state) => {
        if (state === 'Playing') {
          this.suppressNextStopNotification = false;
          this.platform.notifyGameplayStart();
          this.audio.startMusic();
        } else if (state === 'Paused' || state === 'Results' || state === 'ErrorRecovery') {
          if (state === 'Paused') {
            this.audio.stopMusic();
          }
          if (this.suppressNextStopNotification) {
            this.suppressNextStopNotification = false;
          } else {
            this.platform.notifyGameplayStop();
          }
        }
        this.emitChange();
      },
      onFxEvent: (fx) => {
        this.fxListener?.(fx);
      },
    });

    this.snapshot = {
      screen: 'loading',
      loadingProgress: 10,
      loadingLabel: 'Validating configuration...',
      configErrors: [],
      saveWarning: null,
      saveStorageStatus: 'standalone-local',
      persistenceMode: 'standalone',
      platformSaveState: null,
      platformSyncStatus: 'not-applicable',
      corruptPlatformSaveDetected: false,
      sdkState: this.platform.state,
      sdkEnvironment: this.platform.environment,
      platformDeviceType: this.platform.systemInfo.deviceType,
      platformMuteAudio: this.platform.platformMuteAudio,
      save: initialSave,
      selectedMode: 'animal-kingdom',
      selectedLevelNumber: 1,
      hud: this.engine.getHudSnapshot(),
      lastResult: null,
      pendingWeaponReveals: [],
    };
  }

  public setFxListener(cb: ((fx: VisualEffectEvent) => void) | null): void {
    this.fxListener = cb;
  }

  public subscribe = (listener: Listener): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  public getSnapshot = (): AppStateSnapshot => {
    return this.snapshot;
  };

  private emitChange(): void {
    this.snapshot = {
      ...this.snapshot,
      sdkState: this.platform.state,
      sdkEnvironment: this.platform.environment,
      platformDeviceType: this.platform.systemInfo.deviceType,
      platformMuteAudio: this.platform.platformMuteAudio,
      persistenceMode: this.saveManager.getPersistenceMode(),
      saveStorageStatus: this.saveManager.getStorageStatus(),
      platformSaveState: this.saveManager.getPlatformSaveState(),
      platformSyncStatus: this.saveManager.getSyncStatus(),
      corruptPlatformSaveDetected: this.saveManager.isCorruptPlatformSaveProtected(),
      hud: this.engine.getHudSnapshot(),
    };
    for (const listener of this.listeners) {
      listener();
    }
  }

  public syncHud(): void {
    this.snapshot = {
      ...this.snapshot,
      hud: this.engine.getHudSnapshot(),
    };
    for (const listener of this.listeners) {
      listener();
    }
  }

  /** Idempotent startup bootstrap: concurrent or repeated calls return the same initialization promise. */
  public bootstrap(): Promise<void> {
    if (this.bootstrapPromise) {
      return this.bootstrapPromise;
    }
    this.bootstrapPromise = this.performBootstrap();
    return this.bootstrapPromise;
  }

  private async performBootstrap(): Promise<void> {
    this.snapshot = {
      ...this.snapshot,
      loadingProgress: 25,
      loadingLabel: 'Checking 500 level configurations...',
    };
    this.emitChange();

    const validation = validateConfigurations();
    if (!validation.valid) {
      this.snapshot = {
        ...this.snapshot,
        loadingProgress: 100,
        loadingLabel: 'Configuration error detected.',
        configErrors: validation.errors,
      };
      this.engine.enterErrorRecovery(validation.errors[0] ?? 'Invalid game configuration.');
      this.emitChange();
      return;
    }

    this.snapshot = {
      ...this.snapshot,
      loadingProgress: 50,
      loadingLabel: 'Initializing CrazyGames SDK...',
    };
    this.emitChange();

    // Wire mute listener BEFORE init so initial muteAudio and future changes are always respected
    this.platform.setMuteListener((muted) => {
      this.audio.setPlatformMute(muted);
      this.emitChange();
    });

    // 1. Await CrazyGames SDK initialization before starting loading lifecycle & persistence resolution
    await this.platform.init();
    this.platform.notifyLoadingStart();
    this.audio.setPlatformMute(this.platform.platformMuteAudio);

    const mode: PersistenceMode = this.platform.isCrazyGamesEnvironment()
      ? 'crazygames'
      : 'standalone';

    this.snapshot = {
      ...this.snapshot,
      loadingProgress: 80,
      loadingLabel:
        mode === 'crazygames'
          ? 'Loading CrazyGames save data...'
          : 'Loading local browser save...',
    };
    this.emitChange();

    // 2. Initialize strictly separated authoritative persistence store
    const loadOutcome = await this.saveManager.initializePersistence(mode, this.platform);
    this.applyLoadedSave(loadOutcome);

    // Preload active level in Ready state so the live full-screen arena renders immediately behind the floating menu
    const preloadMode = this.snapshot.selectedMode;
    const preloadLevel = this.snapshot.save.modes[preloadMode].highestUnlockedLevel;
    this.engine.loadLevel(
      getLevelDefinition(preloadMode, preloadLevel),
      this.snapshot.save.selectedWeapon
    );

    // 3. Emit loadingStop ONLY after SDK init and authoritative save load complete
    this.platform.notifyLoadingStop();

    this.snapshot = {
      ...this.snapshot,
      loadingProgress: 100,
      loadingLabel: 'Ready',
      screen: 'menu',
    };
    this.emitChange();

    // Enable mobile/Safari user-gesture audio unlock and interruption recovery
    this.audio.installGestureUnlock();

    // Freeze simulation safely when tab becomes hidden (BFS-029) and flush any pending debounced settings save.
    // Intentionally NO window.blur listener: never emit gameplayStop merely on focus loss.
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', this.handleVisibilityChange);
    }
    if (typeof window !== 'undefined') {
      window.addEventListener('pagehide', this.handlePageHide);
    }
  }

  private applyLoadedSave(loadOutcome: SaveLoadOutcome): void {
    this.audio.applySettings(loadOutcome.data.settings);
    this.audio.setPlatformMute(this.platform.platformMuteAudio);
    this.engine.weapons.setUnlockedWeapons(loadOutcome.data.unlockedWeapons);
    this.engine.weapons.selectWeapon(loadOutcome.data.selectedWeapon);
    this.snapshot = {
      ...this.snapshot,
      save: loadOutcome.data,
      saveWarning: loadOutcome.warning ?? null,
      saveStorageStatus: loadOutcome.storageStatus,
      persistenceMode: loadOutcome.mode,
      platformSaveState: loadOutcome.platformSaveState,
      platformSyncStatus: loadOutcome.syncStatus,
      corruptPlatformSaveDetected: loadOutcome.corruptPlatformSaveDetected,
      selectedLevelNumber: loadOutcome.data.modes[this.snapshot.selectedMode].highestUnlockedLevel,
    };
  }

  public dispose(): void {
    this.clearPendingDebounce();
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    }
    if (typeof window !== 'undefined') {
      window.removeEventListener('pagehide', this.handlePageHide);
    }
    this.platform.dispose();
    this.audio.dispose();
  }

  private handleVisibilityChange = (): void => {
    if (document.hidden) {
      void this.flushPendingSave();
      if (this.engine.getState() === 'Playing') {
        // Freeze local timers & simulation without emitting a spurious focus-loss gameplayStop
        this.suppressNextStopNotification = true;
        this.engine.pause();
        this.emitChange();
      }
    } else {
      this.audio.recoverFromInterruption();
    }
  };

  private handlePageHide = (): void => {
    void this.flushPendingSave();
  };

  private clearPendingDebounce(): void {
    if (this.debounceTimer !== null) {
      clearTimeout(this.debounceTimer);
      this.debounceTimer = null;
    }
  }

  /**
   * Persist save strictly via the active authoritative persistence environment.
   * - Critical checkpoints (level end, weapon select) flush immediately.
   * - Frequent settings edits (slider drags) can debounce to avoid excessive Data Module writes.
   */
  private persistSave(updatedSave: SaveDataV1, options?: { debounce?: boolean }): void {
    this.snapshot = {
      ...this.snapshot,
      save: updatedSave,
    };
    this.emitChange();

    if (options?.debounce && this.settingsSaveDebounceMs > 0) {
      this.pendingDebouncedSave = updatedSave;
      this.clearPendingDebounce();
      this.debounceTimer = setTimeout(() => {
        this.debounceTimer = null;
        void this.flushPendingSave();
      }, this.settingsSaveDebounceMs);
      return;
    }

    // Immediate checkpoint write supersedes any queued debounced settings write
    this.clearPendingDebounce();
    this.pendingDebouncedSave = null;
    void this.executeSaveWrite(updatedSave);
  }

  /** Flushes any pending debounced settings save immediately. */
  public async flushPendingSave(): Promise<SaveWriteOutcome | null> {
    this.clearPendingDebounce();
    if (!this.pendingDebouncedSave) {
      return null;
    }
    const payload = this.pendingDebouncedSave;
    this.pendingDebouncedSave = null;
    return this.executeSaveWrite(payload);
  }

  private async executeSaveWrite(updatedSave: SaveDataV1): Promise<SaveWriteOutcome> {
    const seq = ++this.saveSequence;
    const res = await this.saveManager.saveActive(updatedSave);
    if (seq === this.saveSequence) {
      this.snapshot = {
        ...this.snapshot,
        saveWarning: res.warning ?? null,
        saveStorageStatus: res.storageStatus,
        persistenceMode: res.mode,
        platformSyncStatus: res.syncStatus,
      };
      this.emitChange();
    }
    return res;
  }

  /** Explicit user recovery action for CORRUPT CrazyGames platform saves (RC1 P0). */
  public async recoverCorruptPlatformSave(action: CorruptRecoveryAction): Promise<SaveLoadOutcome> {
    this.clearPendingDebounce();
    this.pendingDebouncedSave = null;
    const outcome = await this.saveManager.recoverCorruptPlatformSave(action);
    this.applyLoadedSave(outcome);
    this.emitChange();
    return outcome;
  }

  public navigate(screen: ScreenId): void {
    this.audio.playUiClick();
    if (this.snapshot.screen === 'menu' || this.snapshot.screen === 'gameplay') {
      if (screen !== 'menu' && screen !== 'gameplay' && screen !== 'loading') {
        this.modalReturnScreen = this.snapshot.screen;
      }
    }
    if (screen !== 'gameplay') {
      this.suppressNextStopNotification = false;
      this.platform.notifyGameplayStop();
      this.audio.stopMusic();
      if (this.engine.getState() === 'Playing') {
        this.engine.pause();
      }
    }
    this.snapshot = {
      ...this.snapshot,
      screen,
    };
    this.emitChange();
  }

  /** Closes any open overlay modal and returns to either the floating menu or active gameplay stage. */
  public closeModal(): void {
    this.navigate(this.modalReturnScreen);
  }

  /** Switches the active mode and preloads its highest unlocked level in Ready state for instant live arena preview. */
  public previewMode(modeId: ModeId): void {
    this.audio.playUiClick();
    const highestUnlocked = this.snapshot.save.modes[modeId].highestUnlockedLevel;
    const levelDef = getLevelDefinition(modeId, highestUnlocked);
    this.platform.notifyGameplayStop();
    this.audio.stopMusic();
    this.engine.weapons.setUnlockedWeapons(this.snapshot.save.unlockedWeapons);
    this.engine.loadLevel(levelDef, this.snapshot.save.selectedWeapon);

    this.snapshot = {
      ...this.snapshot,
      selectedMode: modeId,
      selectedLevelNumber: highestUnlocked,
      lastResult: null,
    };
    this.emitChange();
  }

  /** One-click launch from the floating arcade menu: loads and immediately starts the selected level. */
  public playFromMenu(modeId?: ModeId, levelNumber?: number): void {
    const targetMode = modeId ?? this.snapshot.selectedMode;
    const modeRec = this.snapshot.save.modes[targetMode];
    const targetLevel = Math.max(
      1,
      Math.min(modeRec.highestUnlockedLevel, levelNumber ?? modeRec.highestUnlockedLevel)
    );
    const levelDef = getLevelDefinition(targetMode, targetLevel);

    this.audio.playUiClick();
    this.engine.weapons.setUnlockedWeapons(this.snapshot.save.unlockedWeapons);
    this.engine.loadLevel(levelDef, this.snapshot.save.selectedWeapon);
    this.modalReturnScreen = 'gameplay';

    this.snapshot = {
      ...this.snapshot,
      selectedMode: targetMode,
      selectedLevelNumber: targetLevel,
      lastResult: null,
      screen: 'gameplay',
    };
    this.engine.startPlaying();
    this.emitChange();
  }

  public selectMode(modeId: ModeId): void {
    this.audio.playUiClick();
    const highestUnlocked = this.snapshot.save.modes[modeId].highestUnlockedLevel;
    const levelDef = getLevelDefinition(modeId, highestUnlocked);
    this.engine.weapons.setUnlockedWeapons(this.snapshot.save.unlockedWeapons);
    this.engine.loadLevel(levelDef, this.snapshot.save.selectedWeapon);
    this.snapshot = {
      ...this.snapshot,
      selectedMode: modeId,
      selectedLevelNumber: highestUnlocked,
      screen: 'levels',
    };
    this.emitChange();
  }

  public launchLevel(modeId: ModeId, levelNumber: number): void {
    const modeRec = this.snapshot.save.modes[modeId];
    const safeLevel = Math.max(1, Math.min(modeRec.highestUnlockedLevel, levelNumber));
    const levelDef = getLevelDefinition(modeId, safeLevel);

    this.audio.playUiClick();
    this.platform.notifyGameplayStop();
    this.engine.weapons.setUnlockedWeapons(this.snapshot.save.unlockedWeapons);
    this.engine.loadLevel(levelDef, this.snapshot.save.selectedWeapon);
    this.modalReturnScreen = 'gameplay';

    this.snapshot = {
      ...this.snapshot,
      selectedMode: modeId,
      selectedLevelNumber: safeLevel,
      lastResult: null,
      screen: 'gameplay',
    };
    this.emitChange();
  }

  public startActiveLevel(): void {
    this.audio.playUiClick();
    this.engine.startPlaying();
    this.emitChange();
  }

  public togglePause(): void {
    const st = this.engine.getState();
    if (st === 'Playing') {
      this.audio.playUiClick();
      this.suppressNextStopNotification = false;
      this.engine.pause();
      this.emitChange();
    } else if (st === 'Paused') {
      this.audio.playUiClick();
      this.engine.resume();
      this.emitChange();
    }
  }

  public restartCurrentLevel(): void {
    this.launchLevel(this.snapshot.selectedMode, this.snapshot.selectedLevelNumber);
  }

  public playNextLevel(): void {
    const modeId = this.snapshot.selectedMode;
    const nextNum = Math.min(250, this.snapshot.selectedLevelNumber + 1);
    const unlocked = this.snapshot.save.modes[modeId].highestUnlockedLevel;
    this.launchLevel(modeId, Math.min(unlocked, nextNum));
  }

  public dismissWeaponReveal(): void {
    if (this.snapshot.pendingWeaponReveals.length === 0) return;
    this.audio.playUiClick();
    this.snapshot = {
      ...this.snapshot,
      pendingWeaponReveals: this.snapshot.pendingWeaponReveals.slice(1),
    };
    this.emitChange();
  }

  public selectWeapon(weaponId: WeaponId): boolean {
    if (!this.snapshot.save.unlockedWeapons.includes(weaponId)) {
      return false;
    }

    // Enforce provisional rule: when inside gameplay, only allow switching while Paused or Ready
    if (this.snapshot.screen === 'gameplay' && this.engine.getState() === 'Playing') {
      return false;
    }

    const ok = this.engine.switchWeapon(weaponId);
    if (!ok) return false;

    this.audio.playUiClick();
    const updatedSave: SaveDataV1 = {
      ...this.snapshot.save,
      selectedWeapon: weaponId,
    };
    this.persistSave(updatedSave, { debounce: false });
    return true;
  }

  public updateSettings(patch: Partial<PlayerSettings>): void {
    // Platform mute strictly overrides in-game unmute requests
    const sanitizedPatch: Partial<PlayerSettings> = { ...patch };
    if (this.platform.platformMuteAudio) {
      if (sanitizedPatch.musicMuted === false) {
        delete sanitizedPatch.musicMuted;
      }
      if (sanitizedPatch.sfxMuted === false) {
        delete sanitizedPatch.sfxMuted;
      }
    }

    const nextSettings: PlayerSettings = {
      ...this.snapshot.save.settings,
      ...sanitizedPatch,
    };
    this.audio.applySettings(nextSettings);
    this.audio.setPlatformMute(this.platform.platformMuteAudio);
    const updatedSave: SaveDataV1 = {
      ...this.snapshot.save,
      settings: nextSettings,
    };
    // Debounce frequent settings slider updates to avoid excessive Data Module writes
    this.persistSave(updatedSave, { debounce: true });
  }

  /**
   * Authoritative Reset All Progress:
   * Persists the reset into the active authoritative store BEFORE reporting success.
   */
  public async resetProgress(): Promise<SaveResetOutcome> {
    this.clearPendingDebounce();
    this.pendingDebouncedSave = null;
    const seq = ++this.saveSequence;
    const outcome = await this.saveManager.resetActive();

    if (seq !== this.saveSequence) {
      return outcome;
    }

    if (outcome.success || outcome.mode === 'standalone') {
      const fresh = outcome.data;
      this.audio.applySettings(fresh.settings);
      this.audio.setPlatformMute(this.platform.platformMuteAudio);
      this.engine.weapons.setUnlockedWeapons(fresh.unlockedWeapons);
      this.engine.weapons.selectWeapon(fresh.selectedWeapon);
      this.engine.loadLevel(getLevelDefinition('animal-kingdom', 1), fresh.selectedWeapon);
      this.snapshot = {
        ...this.snapshot,
        save: fresh,
        selectedMode: 'animal-kingdom',
        selectedLevelNumber: 1,
        lastResult: null,
        pendingWeaponReveals: [],
        saveWarning: outcome.warning ?? null,
        saveStorageStatus: outcome.storageStatus,
        persistenceMode: outcome.mode,
        platformSyncStatus: outcome.syncStatus,
      };
    } else {
      // CrazyGames reset write failed: report failure honestly without claiming progress was erased
      this.snapshot = {
        ...this.snapshot,
        saveWarning: outcome.warning ?? 'Failed to reset CrazyGames save data.',
        saveStorageStatus: outcome.storageStatus,
        persistenceMode: outcome.mode,
        platformSyncStatus: outcome.syncStatus,
      };
    }
    this.emitChange();
    return outcome;
  }

  private handleLevelEnd(summary: LevelResultSummary): void {
    if (summary.completed) {
      this.audio.playLevelComplete();
      this.platform.notifyHappytime();
    } else {
      this.audio.playLevelFail();
    }

    const { updatedSave, enrichedResult } = this.progression.applyLevelResult(
      this.snapshot.save,
      summary
    );

    this.engine.weapons.setUnlockedWeapons(updatedSave.unlockedWeapons);

    const newReveals: Array<{ weaponId: WeaponId; achievementId: string }> = [];
    for (const unlockedWeaponId of enrichedResult.newlyUnlockedWeapons) {
      const ach = ACHIEVEMENT_CATALOG.find((a) => a.rewardWeaponId === unlockedWeaponId);
      newReveals.push({
        weaponId: unlockedWeaponId,
        achievementId: ach?.id ?? 'sharp-shooter',
      });
    }
    if (newReveals.length > 0) {
      this.audio.playWeaponUnlock();
    }

    this.snapshot = {
      ...this.snapshot,
      lastResult: enrichedResult,
      pendingWeaponReveals: [...this.snapshot.pendingWeaponReveals, ...newReveals],
    };
    // Level completion/failure is a critical checkpoint -> flush immediately
    this.persistSave(updatedSave, { debounce: false });
  }
}

export const gameStore = new GameStore();
