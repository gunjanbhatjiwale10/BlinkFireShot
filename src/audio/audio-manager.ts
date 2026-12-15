import type { PlayerSettings, WeaponId } from '../config/types';

/**
 * Section 10.3 — Procedural Web Audio API AudioManager
 * Independent music and SFX controls, throttled repeated effects, and safe failure fallback.
 */
export class AudioManager {
  private ctx: AudioContext | null = null;
  private musicVolume = 0.35;
  private sfxVolume = 0.7;
  private musicMuted = false;
  private sfxMuted = false;
  private platformMuted = false;
  private lastPlayedAt = new Map<string, number>();
  private musicIntervalId: number | null = null;
  private musicStep = 0;
  private isPlayingMusic = false;
  private gestureUnlockInstalled = false;
  private contextStateListenerAttached = false;
  private needsGestureRecovery = false;
  private readonly pendingTimers = new Set<ReturnType<typeof setTimeout>>();

  private scheduleTone(delayMs: number, fn: () => void): void {
    const handle = setTimeout(() => {
      this.pendingTimers.delete(handle);
      fn();
    }, delayMs);
    this.pendingTimers.add(handle);
  }

  private readonly handleUserGesture = (): void => {
    this.unlockFromUserGesture();
  };

  private readonly handleVisibilityChange = (): void => {
    if (typeof document !== 'undefined' && !document.hidden) {
      this.recoverFromInterruption();
    }
  };

  private readonly handleContextStateChange = (): void => {
    if (!this.ctx) return;
    const state = this.ctx.state as string;
    if (state === 'suspended' || state === 'interrupted') {
      this.needsGestureRecovery = true;
    } else if (state === 'running') {
      this.needsGestureRecovery = false;
    }
  };

  /**
   * Installs lightweight user-gesture and visibility listeners so iOS Safari and mobile browsers
   * can directly unlock and recover the Web Audio context after autoplay blocks or OS interruptions.
   */
  public installGestureUnlock(): void {
    if (this.gestureUnlockInstalled || typeof window === 'undefined') return;
    this.gestureUnlockInstalled = true;
    window.addEventListener('pointerdown', this.handleUserGesture, { passive: true });
    window.addEventListener('touchstart', this.handleUserGesture, { passive: true });
    window.addEventListener('keydown', this.handleUserGesture, { passive: true });
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', this.handleVisibilityChange);
    }
  }

  /** Direct user-gesture audio unlock/resume path (safe for Safari and mobile browsers). */
  public unlockFromUserGesture(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const state = ctx.state as string;
    if (state === 'suspended' || state === 'interrupted' || this.needsGestureRecovery) {
      try {
        void ctx.resume().then(() => {
          this.needsGestureRecovery = false;
        }).catch(() => {});
      } catch {
        // Non-fatal
      }
    }
  }

  /** Attempts non-blocking recovery after an OS audio interruption or foreground return. */
  public recoverFromInterruption(): void {
    if (!this.ctx) return;
    const state = this.ctx.state as string;
    if (state === 'suspended' || state === 'interrupted') {
      this.needsGestureRecovery = true;
      try {
        void this.ctx.resume().then(() => {
          this.needsGestureRecovery = false;
        }).catch(() => {});
      } catch {
        // Will retry on next direct user gesture
      }
    }
  }

  public getAudioContextState(): AudioContextState | 'interrupted' | 'uninitialized' {
    if (!this.ctx) return 'uninitialized';
    return this.ctx.state as AudioContextState | 'interrupted';
  }

  public applySettings(settings: Pick<PlayerSettings, 'musicVolume' | 'sfxVolume' | 'musicMuted' | 'sfxMuted'>): void {
    this.musicVolume = Math.max(0, Math.min(1, settings.musicVolume));
    this.sfxVolume = Math.max(0, Math.min(1, settings.sfxVolume));
    this.musicMuted = settings.musicMuted;
    this.sfxMuted = settings.sfxMuted;

    if (this.isEffectivelyMusicMuted() || this.musicVolume <= 0.001) {
      this.stopMusicLoop();
    } else if (this.isPlayingMusic && this.musicIntervalId === null) {
      this.startMusicLoop();
    }
  }

  /** CrazyGames platform muteAudio overrides in-game unmute without overwriting saved player preferences */
  public setPlatformMute(muted: boolean): void {
    this.platformMuted = muted;
    if (this.isEffectivelyMusicMuted() || this.musicVolume <= 0.001) {
      this.stopMusicLoop();
    } else if (this.isPlayingMusic && this.musicIntervalId === null) {
      this.startMusicLoop();
    }
  }

  public isEffectivelyMusicMuted(): boolean {
    return this.platformMuted || this.musicMuted;
  }

  public isEffectivelySfxMuted(): boolean {
    return this.platformMuted || this.sfxMuted;
  }

  public getState(): {
    musicVolume: number;
    sfxVolume: number;
    musicMuted: boolean;
    sfxMuted: boolean;
    platformMuted: boolean;
    effectiveMusicMuted: boolean;
    effectiveSfxMuted: boolean;
  } {
    return {
      musicVolume: this.musicVolume,
      sfxVolume: this.sfxVolume,
      musicMuted: this.musicMuted,
      sfxMuted: this.sfxMuted,
      platformMuted: this.platformMuted,
      effectiveMusicMuted: this.isEffectivelyMusicMuted(),
      effectiveSfxMuted: this.isEffectivelySfxMuted(),
    };
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    try {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
        if (typeof this.ctx.addEventListener === 'function' && !this.contextStateListenerAttached) {
          this.ctx.addEventListener('statechange', this.handleContextStateChange);
          this.contextStateListenerAttached = true;
        }
      }
      const state = this.ctx.state as string;
      if (state === 'suspended' || state === 'interrupted') {
        void this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  private canPlay(key: string, throttleMs: number): boolean {
    const now = performance.now();
    const prev = this.lastPlayedAt.get(key) ?? 0;
    if (now - prev < throttleMs) return false;
    this.lastPlayedAt.set(key, now);
    return true;
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    durationSec: number,
    type: OscillatorType,
    gainScale: number,
    isMusic = false
  ): void {
    const muted = isMusic ? this.isEffectivelyMusicMuted() : this.isEffectivelySfxMuted();
    const vol = isMusic ? this.musicVolume : this.sfxVolume;
    if (muted || vol <= 0.001) return;

    const ctx = this.ensureContext();
    if (!ctx) return;

    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freqStart, now);
      if (freqEnd !== freqStart) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + durationSec);
      }

      const peak = Math.min(0.45, vol * gainScale);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(peak, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + durationSec + 0.02);
    } catch {
      // Never block gameplay on audio failure
    }
  }

  public startMusic(): void {
    this.isPlayingMusic = true;
    if (!this.isEffectivelyMusicMuted() && this.musicVolume > 0.001) {
      this.startMusicLoop();
    }
  }

  public stopMusic(): void {
    this.isPlayingMusic = false;
    this.stopMusicLoop();
  }

  private startMusicLoop(): void {
    if (typeof window === 'undefined' || this.musicIntervalId !== null) return;
    // Calm rhythmic arcade pulse (pentatonic arpeggio)
    const notes = [220, 261.63, 329.63, 293.66, 220, 329.63, 392.0, 329.63];
    this.musicIntervalId = window.setInterval(() => {
      if (this.isEffectivelyMusicMuted() || !this.isPlayingMusic) return;
      const freq = notes[this.musicStep % notes.length];
      this.musicStep++;
      this.playTone(freq, freq * 0.995, 0.22, 'triangle', 0.14, true);
    }, 360);
  }

  private stopMusicLoop(): void {
    if (this.musicIntervalId !== null && typeof window !== 'undefined') {
      window.clearInterval(this.musicIntervalId);
      this.musicIntervalId = null;
    }
  }

  public playShoot(weaponId: WeaponId): void {
    if (!this.canPlay('shoot', 55)) return;
    switch (weaponId) {
      case 'basic-blaster':
        this.playTone(540, 145, 0.09, 'triangle', 0.34);
        break;
      case 'double-barrel':
        this.playTone(410, 92, 0.12, 'sawtooth', 0.32);
        this.playTone(230, 75, 0.1, 'triangle', 0.2);
        break;
      case 'rapid-shooter':
        this.playTone(720, 230, 0.07, 'square', 0.22);
        break;
      case 'precision-blaster':
        this.playTone(1040, 320, 0.08, 'sine', 0.28);
        this.playTone(520, 210, 0.06, 'triangle', 0.18);
        break;
      case 'advanced-blaster':
        this.playTone(840, 220, 0.095, 'sine', 0.33);
        this.playTone(420, 130, 0.085, 'triangle', 0.22);
        break;
      case 'elite-blaster':
        this.playTone(960, 260, 0.11, 'triangle', 0.34);
        this.playTone(480, 150, 0.095, 'sine', 0.25);
        this.scheduleTone(28, () => this.playTone(1280, 760, 0.06, 'sine', 0.16));
        break;
    }
  }

  public playWeaponUnlock(): void {
    if (!this.canPlay('weapon-unlock', 300)) return;
    const fanfare = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    fanfare.forEach((n, idx) => {
      this.scheduleTone(idx * 85, () => {
        this.playTone(n, n * 1.015, 0.22, 'triangle', 0.32);
        this.playTone(n * 0.5, n * 0.505, 0.18, 'sine', 0.18);
      });
    });
  }

  public playReload(): void {
    if (!this.canPlay('reload', 200)) return;
    this.playTone(260, 360, 0.08, 'square', 0.16);
    this.scheduleTone(140, () => this.playTone(420, 580, 0.09, 'triangle', 0.2));
  }

  public playHit(combo: number): void {
    if (!this.canPlay('hit', 45)) return;
    const pitchBoost = Math.min(280, combo * 22);
    this.playTone(520 + pitchBoost, 780 + pitchBoost, 0.09, 'sine', 0.32);
  }

  public playMiss(): void {
    if (!this.canPlay('miss', 120)) return;
    this.playTone(170, 110, 0.11, 'sine', 0.18);
  }

  public playAimRejected(): void {
    if (!this.canPlay('aim-reject', 180)) return;
    this.playTone(150, 130, 0.08, 'sawtooth', 0.14);
  }

  public playGrenadeLaunch(): void {
    if (!this.canPlay('grenade-launch', 200)) return;
    this.playTone(220, 520, 0.18, 'sine', 0.26);
  }

  public playGrenadeDetonate(): void {
    if (!this.canPlay('grenade-boom', 200)) return;
    this.playTone(140, 42, 0.32, 'sawtooth', 0.42);
    this.playTone(260, 65, 0.25, 'triangle', 0.3);
  }

  public playComboBonus(): void {
    if (!this.canPlay('combo', 160)) return;
    this.playTone(660, 880, 0.1, 'triangle', 0.24);
    this.scheduleTone(85, () => this.playTone(880, 1174, 0.12, 'triangle', 0.24));
  }

  public playLevelComplete(): void {
    if (!this.canPlay('level-complete', 300)) return;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.scheduleTone(idx * 95, () => this.playTone(n, n * 1.01, 0.18, 'triangle', 0.3));
    });
  }

  public playLevelFail(): void {
    if (!this.canPlay('level-fail', 300)) return;
    const notes = [392, 349.23, 311.13, 261.63];
    notes.forEach((n, idx) => {
      this.scheduleTone(idx * 115, () => this.playTone(n, n * 0.98, 0.2, 'sawtooth', 0.22));
    });
  }

  public playUiClick(): void {
    if (!this.canPlay('ui', 40)) return;
    this.playTone(540, 620, 0.045, 'sine', 0.14);
  }

  public dispose(): void {
    this.stopMusic();
    for (const handle of this.pendingTimers) {
      clearTimeout(handle);
    }
    this.pendingTimers.clear();
    if (this.gestureUnlockInstalled && typeof window !== 'undefined') {
      window.removeEventListener('pointerdown', this.handleUserGesture);
      window.removeEventListener('touchstart', this.handleUserGesture);
      window.removeEventListener('keydown', this.handleUserGesture);
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', this.handleVisibilityChange);
      }
      this.gestureUnlockInstalled = false;
    }
    if (this.ctx) {
      if (typeof this.ctx.removeEventListener === 'function' && this.contextStateListenerAttached) {
        this.ctx.removeEventListener('statechange', this.handleContextStateChange);
      }
      this.contextStateListenerAttached = false;
      void this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
