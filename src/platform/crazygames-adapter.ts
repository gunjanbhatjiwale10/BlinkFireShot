export type PlatformSdkState =
  | 'not-detected'
  | 'initializing'
  | 'ready'
  | 'failed'
  | 'unavailable';

export type PlatformEnvironment = 'crazygames' | 'local' | 'disabled' | 'standalone';

export type PlatformDeviceType = 'desktop' | 'mobile' | 'tablet' | 'unknown';

export interface PlatformSystemInfo {
  deviceType: PlatformDeviceType;
  applicationType?: string;
  countryCode?: string;
}

export interface PlatformCloudResult<T = unknown> {
  supported: boolean;
  confirmed: boolean;
  data?: T;
  error?: string;
}

export interface CrazyGamesSettings {
  muteAudio?: boolean;
  disableChat?: boolean;
}

export interface CrazyGamesSystemInfoRaw {
  countryCode?: string;
  applicationType?: string;
  device?: {
    type?: 'desktop' | 'mobile' | 'tablet' | string;
  };
}

export interface CrazyGamesGlobalSDK {
  environment?: 'crazygames' | 'local' | 'disabled' | string;
  init?: () => Promise<void> | void;
  game?: {
    settings?: CrazyGamesSettings;
    loadingStart?: () => void;
    loadingStop?: () => void;
    gameplayStart?: () => void;
    gameplayStop?: () => void;
    happytime?: () => void;
    addSettingsChangeListener?: (cb: (settings: CrazyGamesSettings) => void) => void;
    removeSettingsChangeListener?: (cb: (settings: CrazyGamesSettings) => void) => void;
  };
  user?: {
    systemInfo?: CrazyGamesSystemInfoRaw;
    getSystemInfo?: () => Promise<CrazyGamesSystemInfoRaw> | CrazyGamesSystemInfoRaw;
  };
  data?: {
    getItem?: (key: string) => Promise<string | null> | string | null;
    setItem?: (key: string, value: string) => Promise<void> | void;
    removeItem?: (key: string) => Promise<void> | void;
  };
}

declare global {
  interface Window {
    CrazyGames?: {
      SDK?: CrazyGamesGlobalSDK;
    };
  }
}

export interface PlatformDataProvider {
  isCrazyGamesEnvironment(): boolean;
  isDataModuleAvailable(): boolean;
  saveData(key: string, payload: string): Promise<PlatformCloudResult>;
  loadData(key: string): Promise<PlatformCloudResult<string>>;
  removeData(key: string): Promise<PlatformCloudResult>;
}

export interface PlatformAdapter extends PlatformDataProvider {
  readonly state: PlatformSdkState;
  readonly environment: PlatformEnvironment;
  readonly platformMuteAudio: boolean;
  readonly systemInfo: PlatformSystemInfo;
  init(): Promise<PlatformSdkState>;
  notifyLoadingStart(): void;
  notifyLoadingStop(): void;
  notifyGameplayStart(): void;
  notifyGameplayStop(): void;
  notifyHappytime(): void;
  setMuteListener(cb: ((muted: boolean) => void) | null): void;
  dispose(): void;
}

/**
 * Section 14 & CrazyGames SDK v3 Release-Hardened Adapter
 * - Loads safely behind an adapter interface; core game runs 100% standalone if SDK is absent or fails.
 * - Guards loadingStart/loadingStop and gameplayStart/gameplayStop against duplicate or contradictory calls.
 * - Reads initial game.settings.muteAudio and subscribes to subsequent settings changes.
 * - Reads user.systemInfo / user.getSystemInfo() for desktop/mobile/tablet device classification.
 * - Exposes CrazyGames Data Module (guest + logged-in) without ever falsely claiming save success.
 * - Contains zero external ad networks, payment flows, or unapproved monetization.
 */
export class CrazyGamesAdapter implements PlatformAdapter {
  private _state: PlatformSdkState = 'not-detected';
  private _environment: PlatformEnvironment = 'standalone';
  private _platformMuteAudio = false;
  private _systemInfo: PlatformSystemInfo = { deviceType: 'unknown' };
  private sdk: CrazyGamesGlobalSDK | null = null;
  private loadingStarted = false;
  private loadingStopped = false;
  private gameplayActive = false;
  private onPlatformMuteChange: ((muted: boolean) => void) | null = null;
  private boundSettingsListener: ((settings: CrazyGamesSettings) => void) | null = null;

  constructor(injectedSdk?: CrazyGamesGlobalSDK | null) {
    if (injectedSdk !== undefined) {
      this.sdk = injectedSdk;
    } else if (typeof window !== 'undefined' && window.CrazyGames?.SDK) {
      this.sdk = window.CrazyGames.SDK;
    } else {
      this.sdk = null;
    }
  }

  public get state(): PlatformSdkState {
    return this._state;
  }

  public get environment(): PlatformEnvironment {
    return this._environment;
  }

  public get platformMuteAudio(): boolean {
    return this._platformMuteAudio;
  }

  public get systemInfo(): PlatformSystemInfo {
    return this._systemInfo;
  }

  public setMuteListener(cb: ((muted: boolean) => void) | null): void {
    this.onPlatformMuteChange = cb;
    if (cb && this._state === 'ready') {
      cb(this._platformMuteAudio);
    }
  }

  private normalizeEnvironment(raw?: string): PlatformEnvironment {
    if (raw === 'crazygames' || raw === 'local' || raw === 'disabled') {
      return raw;
    }
    return 'standalone';
  }

  private normalizeSystemInfo(raw?: CrazyGamesSystemInfoRaw | null): PlatformSystemInfo {
    if (!raw || typeof raw !== 'object') {
      return { deviceType: 'unknown' };
    }
    const rawType = raw.device?.type;
    const deviceType: PlatformDeviceType =
      rawType === 'desktop' || rawType === 'mobile' || rawType === 'tablet'
        ? rawType
        : 'unknown';
    return {
      deviceType,
      applicationType: typeof raw.applicationType === 'string' ? raw.applicationType : undefined,
      countryCode: typeof raw.countryCode === 'string' ? raw.countryCode : undefined,
    };
  }

  public async init(): Promise<PlatformSdkState> {
    // Re-check global window in case script loaded asynchronously before bootstrap
    if (!this.sdk && typeof window !== 'undefined' && window.CrazyGames?.SDK) {
      this.sdk = window.CrazyGames.SDK;
    }

    if (!this.sdk) {
      this._state = 'not-detected';
      this._environment = 'standalone';
      return this._state;
    }

    this._state = 'initializing';
    try {
      if (typeof this.sdk.init === 'function') {
        await Promise.race([
          Promise.resolve(this.sdk.init()),
          new Promise<void>((_, reject) =>
            setTimeout(() => reject(new Error('SDK initialization timeout')), 3000)
          ),
        ]);
      }

      this._environment = this.normalizeEnvironment(this.sdk.environment);

      if (this._environment === 'disabled') {
        this._state = 'unavailable';
        return this._state;
      }

      // 1. Read initial platform muteAudio setting
      const initialMute = Boolean(this.sdk.game?.settings?.muteAudio);
      this._platformMuteAudio = initialMute;
      if (this.onPlatformMuteChange) {
        this.onPlatformMuteChange(initialMute);
      }

      // 2. Subscribe to subsequent platform settings changes (prevent duplicate listener registration)
      if (
        !this.boundSettingsListener &&
        typeof this.sdk.game?.addSettingsChangeListener === 'function'
      ) {
        this.boundSettingsListener = (settings: CrazyGamesSettings) => {
          if (typeof settings?.muteAudio === 'boolean') {
            this._platformMuteAudio = settings.muteAudio;
            this.onPlatformMuteChange?.(settings.muteAudio);
          }
        };
        this.sdk.game.addSettingsChangeListener(this.boundSettingsListener);
      }

      // 3. Read CrazyGames systemInfo for accurate device-type detection
      try {
        let rawInfo: CrazyGamesSystemInfoRaw | undefined = this.sdk.user?.systemInfo;
        if (!rawInfo && typeof this.sdk.user?.getSystemInfo === 'function') {
          rawInfo = await Promise.resolve(this.sdk.user.getSystemInfo());
        }
        this._systemInfo = this.normalizeSystemInfo(rawInfo);
      } catch {
        this._systemInfo = { deviceType: 'unknown' };
      }

      this._state = 'ready';
    } catch {
      // Initialization failure must never crash or block standalone gameplay
      this._state = 'failed';
      this._environment = 'standalone';
    }
    return this._state;
  }

  /**
   * True when running in an active CrazyGames SDK environment ('crazygames' or QA 'local').
   * False in standalone browsers, disabled SDK environments, or when SDK init failed.
   */
  public isCrazyGamesEnvironment(): boolean {
    return (
      this._state === 'ready' &&
      (this._environment === 'crazygames' || this._environment === 'local')
    );
  }

  public isDataModuleAvailable(): boolean {
    if (!this.isCrazyGamesEnvironment()) return false;
    return (
      typeof this.sdk?.data?.getItem === 'function' &&
      typeof this.sdk?.data?.setItem === 'function'
    );
  }

  public notifyLoadingStart(): void {
    if (this.loadingStarted || this.loadingStopped) return;
    if (this._state !== 'ready') return;
    this.loadingStarted = true;
    try {
      this.sdk?.game?.loadingStart?.();
    } catch {
      // Non-fatal
    }
  }

  public notifyLoadingStop(): void {
    if (this.loadingStopped) return;
    if (this._state !== 'ready') return;
    // Never emit loadingStop unless loadingStart was issued cleanly
    if (!this.loadingStarted) return;
    this.loadingStopped = true;
    try {
      this.sdk?.game?.loadingStop?.();
    } catch {
      // Non-fatal
    }
  }

  public notifyGameplayStart(): void {
    if (this.gameplayActive) return;
    this.gameplayActive = true;
    if (this._state !== 'ready') return;
    try {
      this.sdk?.game?.gameplayStart?.();
    } catch {
      // Non-fatal
    }
  }

  public notifyGameplayStop(): void {
    if (!this.gameplayActive) return;
    this.gameplayActive = false;
    if (this._state !== 'ready') return;
    try {
      this.sdk?.game?.gameplayStop?.();
    } catch {
      // Non-fatal
    }
  }

  public notifyHappytime(): void {
    if (this._state !== 'ready') return;
    try {
      this.sdk?.game?.happytime?.();
    } catch {
      // Non-fatal
    }
  }

  public async saveData(key: string, payload: string): Promise<PlatformCloudResult> {
    if (!this.isDataModuleAvailable()) {
      return { supported: false, confirmed: false, error: 'CrazyGames Data Module unavailable' };
    }
    try {
      await Promise.resolve(this.sdk!.data!.setItem!(key, payload));
      return { supported: true, confirmed: true };
    } catch (err) {
      return {
        supported: true,
        confirmed: false,
        error: err instanceof Error ? err.message : 'CrazyGames data save failed',
      };
    }
  }

  public async loadData(key: string): Promise<PlatformCloudResult<string>> {
    if (!this.isDataModuleAvailable()) {
      return { supported: false, confirmed: false, error: 'CrazyGames Data Module unavailable' };
    }
    try {
      const value = await Promise.resolve(this.sdk!.data!.getItem!(key));
      return {
        supported: true,
        confirmed: true,
        data: typeof value === 'string' ? value : undefined,
      };
    } catch (err) {
      return {
        supported: true,
        confirmed: false,
        error: err instanceof Error ? err.message : 'CrazyGames data load failed',
      };
    }
  }

  public async removeData(key: string): Promise<PlatformCloudResult> {
    if (!this.isDataModuleAvailable() || typeof this.sdk?.data?.removeItem !== 'function') {
      return { supported: false, confirmed: false, error: 'CrazyGames Data Module unavailable' };
    }
    try {
      await Promise.resolve(this.sdk.data.removeItem(key));
      return { supported: true, confirmed: true };
    } catch (err) {
      return {
        supported: true,
        confirmed: false,
        error: err instanceof Error ? err.message : 'CrazyGames data remove failed',
      };
    }
  }

  public dispose(): void {
    if (
      this.boundSettingsListener &&
      typeof this.sdk?.game?.removeSettingsChangeListener === 'function'
    ) {
      try {
        this.sdk.game.removeSettingsChangeListener(this.boundSettingsListener);
      } catch {
        // Non-fatal
      }
    }
    this.boundSettingsListener = null;
  }
}
