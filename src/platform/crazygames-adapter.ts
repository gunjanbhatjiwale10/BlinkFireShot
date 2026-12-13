export type PlatformSdkState =
  | 'not-detected'
  | 'initializing'
  | 'ready'
  | 'failed'
  | 'unavailable';

export interface PlatformCloudResult<T = unknown> {
  supported: boolean;
  confirmed: boolean;
  data?: T;
  error?: string;
}

export interface CrazyGamesGlobalSDK {
  init?: () => Promise<void> | void;
  game?: {
    loadingStart?: () => void;
    loadingStop?: () => void;
    gameplayStart?: () => void;
    gameplayStop?: () => void;
    happytime?: () => void;
    addSettingsChangeListener?: (cb: (settings: { muteAudio?: boolean }) => void) => void;
  };
  data?: {
    getItem?: (key: string) => Promise<string | null> | string | null;
    setItem?: (key: string, value: string) => Promise<void> | void;
  };
}

declare global {
  interface Window {
    CrazyGames?: {
      SDK?: CrazyGamesGlobalSDK;
    };
  }
}

export interface PlatformAdapter {
  readonly state: PlatformSdkState;
  init(): Promise<PlatformSdkState>;
  notifyLoadingStart(): void;
  notifyLoadingStop(): void;
  notifyGameplayStart(): void;
  notifyGameplayStop(): void;
  notifyHappytime(): void;
  saveCloud(key: string, payload: string): Promise<PlatformCloudResult>;
  loadCloud(key: string): Promise<PlatformCloudResult<string>>;
}

/**
 * Section 14 — CrazyGames SDK Adapter
 * Keeps core gameplay 100% playable standalone when SDK is absent or errors.
 * Never triggers unapproved ads, monetization, or fake cloud-sync confirmation.
 */
export class CrazyGamesAdapter implements PlatformAdapter {
  private _state: PlatformSdkState = 'not-detected';
  private sdk: CrazyGamesGlobalSDK | null = null;
  private gameplayActive = false;
  private onPlatformMuteChange?: (muted: boolean) => void;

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

  public setMuteListener(cb: (muted: boolean) => void): void {
    this.onPlatformMuteChange = cb;
  }

  public async init(): Promise<PlatformSdkState> {
    if (!this.sdk) {
      this._state = 'not-detected';
      return this._state;
    }

    this._state = 'initializing';
    try {
      if (typeof this.sdk.init === 'function') {
        await Promise.race([
          Promise.resolve(this.sdk.init()),
          new Promise<void>((_, reject) =>
            setTimeout(() => reject(new Error('SDK initialization timeout')), 2500)
          ),
        ]);
      }

      if (typeof this.sdk.game?.addSettingsChangeListener === 'function') {
        this.sdk.game.addSettingsChangeListener((settings) => {
          if (typeof settings?.muteAudio === 'boolean' && this.onPlatformMuteChange) {
            this.onPlatformMuteChange(settings.muteAudio);
          }
        });
      }

      this._state = 'ready';
    } catch {
      // Section 14.3: Initialization failed -> keep game playable, log non-sensitive diagnostic
      this._state = 'failed';
    }
    return this._state;
  }

  public notifyLoadingStart(): void {
    if (this._state !== 'ready' && this._state !== 'initializing') return;
    try {
      this.sdk?.game?.loadingStart?.();
    } catch {
      // Non-fatal
    }
  }

  public notifyLoadingStop(): void {
    if (this._state !== 'ready') return;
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

  public async saveCloud(key: string, payload: string): Promise<PlatformCloudResult> {
    if (this._state !== 'ready' || typeof this.sdk?.data?.setItem !== 'function') {
      return { supported: false, confirmed: false };
    }
    try {
      await Promise.resolve(this.sdk.data.setItem(key, payload));
      return { supported: true, confirmed: true };
    } catch (err) {
      return {
        supported: true,
        confirmed: false,
        error: err instanceof Error ? err.message : 'Cloud save failed',
      };
    }
  }

  public async loadCloud(key: string): Promise<PlatformCloudResult<string>> {
    if (this._state !== 'ready' || typeof this.sdk?.data?.getItem !== 'function') {
      return { supported: false, confirmed: false };
    }
    try {
      const value = await Promise.resolve(this.sdk.data.getItem(key));
      return { supported: true, confirmed: true, data: value ?? undefined };
    } catch (err) {
      return {
        supported: true,
        confirmed: false,
        error: err instanceof Error ? err.message : 'Cloud load failed',
      };
    }
  }
}
