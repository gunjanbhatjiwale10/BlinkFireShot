export type PlatformSdkState =
  | 'not-detected'
  | 'initializing'
  | 'ready'
  | 'failed'
  | 'timed-out'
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
  readonly initError: string | null;
  init(): Promise<PlatformSdkState>;
  notifyLoadingStart(): void;
  notifyLoadingStop(): void;
  notifyGameplayStart(): void;
  notifyGameplayStop(): void;
  notifyHappytime(): void;
  setMuteListener(cb: ((muted: boolean) => void) | null): void;
  dispose(): void;
}

export interface CrazyGamesAdapterOptions {
  /**
   * Safety ceiling for awaiting SDK.init() before falling back to standalone mode
   * so slow host/network handshakes succeed cleanly without ever hanging indefinitely.
   * Defaults to 10,000 ms (replaces the earlier overly aggressive 3,000 ms cap).
   */
  initTimeoutMs?: number;
}

const DEFAULT_SDK_INIT_TIMEOUT_MS = 10_000;

/**
 * Section 14 & RC1 P0/P1 — Hardened CrazyGames HTML5 SDK v3 Adapter
 * - Deduplicates concurrent/repeated init() calls (prevents duplicate SDK initialization).
 * - Uses a generous 10s safety ceiling (configurable for tests) with clean timer cleanup so slow
 *   valid SDK handshakes complete without false timeouts while still preventing infinite hangs.
 * - Guards loadingStart/loadingStop and gameplayStart/gameplayStop against duplicate/contradictory calls.
 * - Reads initial game.settings.muteAudio and subscribes to dynamic settings changes.
 * - Reads user.systemInfo / user.getSystemInfo() for desktop/mobile/tablet device classification.
 * - Exposes CrazyGames Data Module (LocalStorage-like API) without inventing SDK methods or claiming
 *   unverified cross-device cloud sync.
 */
export class CrazyGamesAdapter implements PlatformAdapter {
  private _state: PlatformSdkState = 'not-detected';
  private _environment: PlatformEnvironment = 'standalone';
  private _platformMuteAudio = false;
  private _systemInfo: PlatformSystemInfo = { deviceType: 'unknown' };
  private _initError: string | null = null;
  private sdk: CrazyGamesGlobalSDK | null = null;
  private initTimeoutMs: number;
  private initPromise: Promise<PlatformSdkState> | null = null;
  private loadingStarted = false;
  private loadingStopped = false;
  private gameplayActive = false;
  private onPlatformMuteChange: ((muted: boolean) => void) | null = null;
  private boundSettingsListener: ((settings: CrazyGamesSettings) => void) | null = null;

  constructor(injectedSdk?: CrazyGamesGlobalSDK | null, options?: CrazyGamesAdapterOptions) {
    if (injectedSdk !== undefined) {
      this.sdk = injectedSdk;
    } else if (typeof window !== 'undefined' && window.CrazyGames?.SDK) {
      this.sdk = window.CrazyGames.SDK;
    } else {
      this.sdk = null;
    }
    this.initTimeoutMs = Math.max(50, options?.initTimeoutMs ?? DEFAULT_SDK_INIT_TIMEOUT_MS);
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

  public get initError(): string | null {
    return this._initError;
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

  /**
   * Idempotent SDK initialization.
   * Subsequent or concurrent calls return the same initialization promise and never re-invoke SDK.init().
   */
  public init(): Promise<PlatformSdkState> {
    if (this.initPromise) {
      return this.initPromise;
    }
    this.initPromise = this.performInit();
    return this.initPromise;
  }

  private async performInit(): Promise<PlatformSdkState> {
    if (!this.sdk && typeof window !== 'undefined' && window.CrazyGames?.SDK) {
      this.sdk = window.CrazyGames.SDK;
    }

    if (!this.sdk) {
      this._state = 'not-detected';
      this._environment = 'standalone';
      this._initError = null;
      return this._state;
    }

    this._state = 'initializing';
    this._initError = null;

    let timeoutHandle: ReturnType<typeof setTimeout> | null = null;
    let timedOut = false;
    let settled = false;
    try {
      if (typeof this.sdk.init === 'function') {
        const timeoutErr = new Error(
          `CrazyGames SDK initialization timed out after ${this.initTimeoutMs}ms`
        );
        const initCall = Promise.resolve().then(() => this.sdk!.init!());
        // Swallow any late rejection if timeout wins the race so Node/browsers never emit UnhandledPromiseRejection
        initCall.catch(() => {});

        const timeoutPromise = new Promise<void>((_, reject) => {
          timeoutHandle = setTimeout(() => {
            timedOut = true;
            reject(timeoutErr);
          }, this.initTimeoutMs);
        });

        await Promise.race([initCall, timeoutPromise]);
        if (timeoutHandle !== null) {
          clearTimeout(timeoutHandle);
          timeoutHandle = null;
        }
      }

      // Guard against late resolution after timeout or prior settlement
      if (timedOut || settled) {
        return this._state;
      }

      this._environment = this.normalizeEnvironment(this.sdk.environment);

      if (this._environment === 'disabled') {
        settled = true;
        this._state = 'unavailable';
        return this._state;
      }

      // 1. Read initial platform muteAudio setting
      const initialMute = Boolean(this.sdk.game?.settings?.muteAudio);
      this._platformMuteAudio = initialMute;
      if (this.onPlatformMuteChange) {
        this.onPlatformMuteChange(initialMute);
      }

      // 2. Subscribe to subsequent platform settings changes (single registration)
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
        if (timedOut || settled) {
          return this._state;
        }
        this._systemInfo = this.normalizeSystemInfo(rawInfo);
      } catch {
        this._systemInfo = { deviceType: 'unknown' };
      }

      settled = true;
      this._state = 'ready';
    } catch (err) {
      if (timeoutHandle !== null) {
        clearTimeout(timeoutHandle);
        timeoutHandle = null;
      }
      if (settled) {
        return this._state;
      }
      settled = true;
      const message = err instanceof Error ? err.message : 'SDK initialization failed';
      this._initError = message;
      this._state = timedOut ? 'timed-out' : 'failed';
      this._environment = 'standalone';
    }

    return this._state;
  }

  /**
   * True when running in an active CrazyGames SDK environment ('crazygames' or QA 'local').
   * False in standalone browsers, disabled SDK environments, or when SDK init failed/timed out.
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
