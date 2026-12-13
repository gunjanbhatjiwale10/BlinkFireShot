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
import { getLevelDefinition } from '../data/levels';
import type { MobileInputState } from '../game/BlinkFireShotScene';
import {
  SaveManager,
  type PersistenceMode,
  type SaveResetOutcome,
  type SaveStorageStatus,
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
  sdkState: PlatformSdkState;
  sdkEnvironment: PlatformEnvironment;
  platformDeviceType: PlatformDeviceType;
  platformMuteAudio: boolean;
  save: SaveDataV1;
  selectedMode: ModeId;
  selectedLevelNumber: number;
  hud: ActiveHudSnapshot;
  lastResult: LevelResultSummary | null;
}

export interface GameStoreOptions {
  storage?: StorageLike | null;
  platform?: CrazyGamesAdapter;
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
  private initialized = false;
  private saveSequence = 0;
  /** Guards against sending gameplayStop merely on passive focus/tab visibility loss */
  private suppressNextStopNotification = false;

  constructor(options?: GameStoreOptions) {
    this.saveManager = new SaveManager(options?.storage);
    this.progression = new ProgressionManager();
    this.audio = new AudioManager();
    this.platform = options?.platform ?? new CrazyGamesAdapter();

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
      sdkState: this.platform.state,
      sdkEnvironment: this.platform.environment,
      platformDeviceType: this.platform.systemInfo.deviceType,
      platformMuteAudio: this.platform.platformMuteAudio,
      save: initialSave,
      selectedMode: 'herbivores',
      selectedLevelNumber: 1,
      hud: this.engine.getHudSnapshot(),
      lastResult: null,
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

  public async bootstrap(): Promise<void> {
    if (this.initialized) return;
    this.initialized = true;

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
    this.audio.applySettings(loadOutcome.data.settings);
    this.audio.setPlatformMute(this.platform.platformMuteAudio);
    this.engine.weapons.setUnlockedWeapons(loadOutcome.data.unlockedWeapons);
    this.engine.weapons.selectWeapon(loadOutcome.data.selectedWeapon);

    // 3. Emit loadingStop ONLY after SDK init and authoritative save load complete
    this.platform.notifyLoadingStop();

    this.snapshot = {
      ...this.snapshot,
      save: loadOutcome.data,
      saveWarning: loadOutcome.warning ?? null,
      saveStorageStatus: loadOutcome.storageStatus,
      persistenceMode: loadOutcome.mode,
      selectedLevelNumber: loadOutcome.data.modes[this.snapshot.selectedMode].highestUnlockedLevel,
      loadingProgress: 100,
      loadingLabel: 'Ready',
      screen: 'menu',
    };
    this.emitChange();

    // Freeze simulation safely when tab becomes hidden (BFS-029).
    // Intentionally NO window.blur listener: never emit gameplayStop merely on focus loss.
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', this.handleVisibilityChange);
    }
  }

  public dispose(): void {
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    }
    this.platform.dispose();
    this.audio.dispose();
  }

  private handleVisibilityChange = (): void => {
    if (document.hidden && this.engine.getState() === 'Playing') {
      // Freeze local timers & simulation without emitting a spurious focus-loss gameplayStop
      this.suppressNextStopNotification = true;
      this.engine.pause();
      this.emitChange();
    }
  };

  /**
   * Persist save strictly via the active authoritative persistence environment.
   * - Standalone -> browser LocalStorage (primary + backup)
   * - CrazyGames -> CrazyGames Data Module ONLY (no parallel LocalStorage write)
   */
  private persistSave(updatedSave: SaveDataV1): void {
    const seq = ++this.saveSequence;
    this.snapshot = {
      ...this.snapshot,
      save: updatedSave,
    };
    this.emitChange();

    void this.saveManager.saveActive(updatedSave).then((res) => {
      if (seq !== this.saveSequence) return;
      this.snapshot = {
        ...this.snapshot,
        saveWarning: res.warning ?? null,
        saveStorageStatus: res.storageStatus,
        persistenceMode: res.mode,
      };
      this.emitChange();
    });
  }

  public navigate(screen: ScreenId): void {
    this.audio.playUiClick();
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

  public selectMode(modeId: ModeId): void {
    this.audio.playUiClick();
    const highestUnlocked = this.snapshot.save.modes[modeId].highestUnlockedLevel;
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
    const nextNum = Math.min(100, this.snapshot.selectedLevelNumber + 1);
    const unlocked = this.snapshot.save.modes[modeId].highestUnlockedLevel;
    this.launchLevel(modeId, Math.min(unlocked, nextNum));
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
    this.persistSave(updatedSave);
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
    this.persistSave(updatedSave);
  }

  /**
   * Authoritative Reset All Progress:
   * Persists the reset into the active authoritative store BEFORE reporting success.
   */
  public async resetProgress(): Promise<SaveResetOutcome> {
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
      this.snapshot = {
        ...this.snapshot,
        save: fresh,
        selectedMode: 'herbivores',
        selectedLevelNumber: 1,
        lastResult: null,
        saveWarning: outcome.warning ?? null,
        saveStorageStatus: outcome.storageStatus,
        persistenceMode: outcome.mode,
      };
    } else {
      // CrazyGames reset write failed: report failure honestly without claiming progress was erased
      this.snapshot = {
        ...this.snapshot,
        saveWarning: outcome.warning ?? 'Failed to reset CrazyGames save data.',
        saveStorageStatus: outcome.storageStatus,
        persistenceMode: outcome.mode,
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
    this.snapshot = {
      ...this.snapshot,
      lastResult: enrichedResult,
    };
    this.persistSave(updatedSave);
  }
}

export const gameStore = new GameStore();
