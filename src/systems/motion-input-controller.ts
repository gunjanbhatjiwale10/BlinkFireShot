import type {
  MotionCapabilityStatus,
  MotionControlSettings,
  MotionRuntimeSnapshot,
} from '../config/types';

export const MOTION_HEARTBEAT_TIMEOUT_MS = 1500;
export const DEFAULT_EMA_ALPHA = 0.28;
export const BASE_FULL_TILT_DEG = 28;

export interface MotionHostEnvironment {
  isSecureContext: boolean;
  getOrientationDeg: () => number;
  hasDeviceMotion: boolean;
  hasDeviceOrientation: boolean;
  requestMotionPermission?: () => Promise<'granted' | 'denied'>;
  requestOrientationPermission?: () => Promise<'granted' | 'denied'>;
  addEventListener: (type: 'devicemotion' | 'deviceorientation', fn: (evt: Event) => void) => void;
  removeEventListener: (type: 'devicemotion' | 'deviceorientation', fn: (evt: Event) => void) => void;
  setTimer: (fn: () => void, ms: number) => ReturnType<typeof setTimeout>;
  clearTimer: (id: ReturnType<typeof setTimeout>) => void;
}

export function normalizeScreenOrientation(angle?: number | null): 0 | 90 | 180 | 270 {
  if (typeof angle !== 'number' || !Number.isFinite(angle)) return 0;
  const wrapped = ((Math.round(angle / 90) * 90) % 360 + 360) % 360;
  if (wrapped === 90 || wrapped === 180 || wrapped === 270) {
    return wrapped;
  }
  return 0;
}

/**
 * Extracts horizontal tilt degrees (-90..+90) from gravity-inclusive acceleration,
 * remapping device axes across portrait/landscape orientations cleanly.
 */
export function extractTiltDegreesFromGravity(
  acc: { x?: number | null; y?: number | null; z?: number | null } | null | undefined,
  orientationDeg: 0 | 90 | 180 | 270
): number | null {
  if (!acc || typeof acc.x !== 'number' || typeof acc.y !== 'number') return null;
  if (!Number.isFinite(acc.x) || !Number.isFinite(acc.y)) return null;

  let lateralG = acc.x;
  if (orientationDeg === 90) lateralG = -acc.y;
  else if (orientationDeg === 180) lateralG = -acc.x;
  else if (orientationDeg === 270) lateralG = acc.y;

  const ratio = Math.max(-1, Math.min(1, lateralG / 9.80665));
  return (Math.asin(ratio) * 180) / Math.PI;
}

/**
 * Extracts horizontal tilt degrees (-90..+90) from Euler orientation fallback (gamma/beta),
 * remapped cleanly across 0/90/180/270 degree orientations.
 */
export function extractTiltDegreesFromEuler(
  orient: { beta?: number | null; gamma?: number | null } | null | undefined,
  orientationDeg: 0 | 90 | 180 | 270
): number | null {
  if (!orient) return null;
  const gamma = typeof orient.gamma === 'number' && Number.isFinite(orient.gamma) ? orient.gamma : null;
  const beta = typeof orient.beta === 'number' && Number.isFinite(orient.beta) ? orient.beta : null;

  let axisDeg: number | null = null;
  if (orientationDeg === 0) axisDeg = gamma;
  else if (orientationDeg === 90) axisDeg = beta;
  else if (orientationDeg === 180) axisDeg = gamma !== null ? -gamma : null;
  else axisDeg = beta !== null ? -beta : null;

  if (axisDeg === null) return null;
  return Math.max(-90, Math.min(90, axisDeg));
}

export function mapTiltAngleToMoveDirection(params: {
  rawDeg: number;
  calibrationOffsetDeg: number;
  deadzone: number;
  sensitivity: number;
  invertAxis: boolean;
  prevNormalized: number;
  emaAlpha?: number;
}): number {
  const safeSens = Math.max(0.5, Math.min(2.5, params.sensitivity));
  const safeDeadzone = Math.max(0.02, Math.min(0.35, params.deadzone));
  const alpha = Math.max(0.05, Math.min(1, params.emaAlpha ?? DEFAULT_EMA_ALPHA));

  const shifted = Math.max(-90, Math.min(90, params.rawDeg - params.calibrationOffsetDeg));
  const maxDeflection = BASE_FULL_TILT_DEG / safeSens;
  const rawNorm = Math.max(-1, Math.min(1, shifted / maxDeflection));
  const absNorm = Math.abs(rawNorm);

  let afterDeadzone = 0;
  if (absNorm > safeDeadzone) {
    const scaled = (absNorm - safeDeadzone) / (1 - safeDeadzone);
    afterDeadzone = Math.sign(rawNorm) * Math.max(0, Math.min(1, scaled));
  }

  if (params.invertAxis) {
    afterDeadzone = -afterDeadzone;
  }

  const smoothed = params.prevNormalized + alpha * (afterDeadzone - params.prevNormalized);
  return Math.abs(smoothed) < 0.005 && afterDeadzone === 0 ? 0 : Math.max(-1, Math.min(1, smoothed));
}

function createDefaultBrowserHost(): MotionHostEnvironment {
  if (typeof window === 'undefined') {
    return {
      isSecureContext: false,
      getOrientationDeg: () => 0,
      hasDeviceMotion: false,
      hasDeviceOrientation: false,
      addEventListener: () => {},
      removeEventListener: () => {},
      setTimer: (fn, ms) => setTimeout(fn, ms),
      clearTimer: (id) => clearTimeout(id),
    };
  }

  const dm = (window as unknown as { DeviceMotionEvent?: { requestPermission?: () => Promise<'granted' | 'denied'> } }).DeviceMotionEvent;
  const doEvt = (window as unknown as { DeviceOrientationEvent?: { requestPermission?: () => Promise<'granted' | 'denied'> } }).DeviceOrientationEvent;

  return {
    isSecureContext: Boolean(window.isSecureContext),
    getOrientationDeg: () => {
      const scrAngle = window.screen?.orientation?.angle;
      if (typeof scrAngle === 'number') return scrAngle;
      const winOrient = (window as unknown as { orientation?: number }).orientation;
      return typeof winOrient === 'number' ? winOrient : 0;
    },
    hasDeviceMotion: typeof dm !== 'undefined',
    hasDeviceOrientation: typeof doEvt !== 'undefined',
    requestMotionPermission: typeof dm?.requestPermission === 'function' ? () => dm.requestPermission!() : undefined,
    requestOrientationPermission:
      typeof doEvt?.requestPermission === 'function' ? () => doEvt.requestPermission!() : undefined,
    addEventListener: (type, fn) => window.addEventListener(type, fn),
    removeEventListener: (type, fn) => window.removeEventListener(type, fn),
    setTimer: (fn, ms) => setTimeout(fn, ms),
    clearTimer: (id) => clearTimeout(id),
  };
}

/**
 * M5 — Mobile Motion Controls Controller
 * Strictly client-side (zero raw sensor telemetry transmitted).
 * Handles secure context checks, iOS permission gesture requests, 1.5s heartbeat probe,
 * gravity-primary / Euler-fallback axis extraction, orientation remapping, calibration & EMA smoothing.
 */
export class MotionInputController {
  private readonly host: MotionHostEnvironment;
  private settings: MotionControlSettings;
  private status: MotionCapabilityStatus = 'unprobed';
  private permissionGranted = false;
  private isListening = false;
  private hasGravityReading = false;
  private rawAxisDeg = 0;
  private tiltNorm = 0;
  private orientationDeg: 0 | 90 | 180 | 270 = 0;
  private statusMessage = 'Touch controls active';
  private heartbeatTimer: ReturnType<typeof setTimeout> | null = null;
  private listeners = new Set<() => void>();

  private readonly handleMotion = (evt: Event): void => {
    const dm = evt as DeviceMotionEvent;
    this.orientationDeg = normalizeScreenOrientation(this.host.getOrientationDeg());
    const deg = extractTiltDegreesFromGravity(dm.accelerationIncludingGravity, this.orientationDeg);
    if (deg === null) return;
    this.hasGravityReading = true;
    this.consumeRawTiltReading(deg);
  };

  private readonly handleOrientation = (evt: Event): void => {
    if (this.hasGravityReading) return;
    const doEvt = evt as DeviceOrientationEvent;
    this.orientationDeg = normalizeScreenOrientation(this.host.getOrientationDeg());
    const deg = extractTiltDegreesFromEuler(doEvt, this.orientationDeg);
    if (deg === null) return;
    this.consumeRawTiltReading(deg);
  };

  constructor(
    initialSettings: MotionControlSettings,
    host: MotionHostEnvironment = createDefaultBrowserHost()
  ) {
    this.settings = { ...initialSettings };
    this.host = host;
    this.orientationDeg = normalizeScreenOrientation(this.host.getOrientationDeg());
  }

  public subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(): void {
    for (const l of this.listeners) {
      l();
    }
  }

  public getSnapshot(): MotionRuntimeSnapshot {
    const isFallbackActive =
      this.settings.controlMode !== 'motion' || this.status !== 'active';
    return {
      status: this.status,
      tiltNorm: this.tiltNorm,
      rawAxisDeg: Math.round(this.rawAxisDeg * 10) / 10,
      orientationDeg: this.orientationDeg,
      isFallbackActive,
      statusMessage: this.statusMessage,
    };
  }

  public getMoveDirection(): number {
    if (this.settings.controlMode !== 'motion' || this.status !== 'active') {
      return 0;
    }
    return this.tiltNorm;
  }

  public updateSettings(next: MotionControlSettings): void {
    const modeChanged = this.settings.controlMode !== next.controlMode;
    this.settings = { ...next };

    if (this.settings.controlMode !== 'motion') {
      this.stop();
      this.status = 'unprobed';
      this.tiltNorm = 0;
      this.statusMessage = 'Touch controls active';
      this.emit();
      return;
    }

    if (modeChanged || !this.isListening) {
      this.start();
    } else {
      this.recomputeNormalized();
      this.emit();
    }
  }

  public async requestPermissionAndStart(): Promise<MotionCapabilityStatus> {
    if (!this.host.isSecureContext) {
      this.stop();
      this.status = 'blocked-by-environment';
      this.statusMessage = 'HTTPS / secure context required for motion sensors — Touch fallback active.';
      this.emit();
      return this.status;
    }

    try {
      if (this.host.requestMotionPermission) {
        const res = await this.host.requestMotionPermission();
        if (res !== 'granted') {
          this.permissionGranted = false;
          this.status = 'permission-denied';
          this.statusMessage = 'Motion sensor permission denied — Touch fallback active.';
          this.emit();
          return this.status;
        }
      } else if (this.host.requestOrientationPermission) {
        const res = await this.host.requestOrientationPermission();
        if (res !== 'granted') {
          this.permissionGranted = false;
          this.status = 'permission-denied';
          this.statusMessage = 'Orientation permission denied — Touch fallback active.';
          this.emit();
          return this.status;
        }
      }
      this.permissionGranted = true;
      this.start();
      return this.status;
    } catch {
      this.permissionGranted = false;
      this.status = 'permission-denied';
      this.statusMessage = 'Unable to acquire motion permission — Touch fallback active.';
      this.emit();
      return this.status;
    }
  }

  public start(): void {
    if (this.settings.controlMode !== 'motion') return;

    if (!this.host.isSecureContext) {
      this.stop();
      this.status = 'blocked-by-environment';
      this.statusMessage = 'Motion sensors require HTTPS — Touch fallback active.';
      this.emit();
      return;
    }

    if (!this.host.hasDeviceMotion && !this.host.hasDeviceOrientation) {
      this.stop();
      this.status = 'unsupported';
      this.statusMessage = 'No accelerometer or gyroscope detected on this device — using Touch.';
      this.emit();
      return;
    }

    const needsPrompt =
      Boolean(this.host.requestMotionPermission || this.host.requestOrientationPermission) &&
      !this.permissionGranted;
    if (needsPrompt) {
      this.stop();
      this.status = 'permission-required';
      this.statusMessage = 'Tap "Enable & Calibrate Tilt" to grant browser motion permission.';
      this.emit();
      return;
    }

    this.attachAndProbe();
  }

  private attachAndProbe(): void {
    this.stop();
    this.isListening = true;
    this.hasGravityReading = false;
    this.status = 'detecting';
    this.statusMessage = 'Checking device motion sensor signal...';
    this.orientationDeg = normalizeScreenOrientation(this.host.getOrientationDeg());

    this.host.addEventListener('devicemotion', this.handleMotion);
    this.host.addEventListener('deviceorientation', this.handleOrientation);

    this.heartbeatTimer = this.host.setTimer(() => {
      this.heartbeatTimer = null;
      if (this.status === 'detecting') {
        this.stop();
        this.status = 'blocked-by-environment';
        this.tiltNorm = 0;
        this.statusMessage =
          'Motion sensors unavailable or blocked by iframe policy — Touch controls remain active.';
        this.emit();
      }
    }, MOTION_HEARTBEAT_TIMEOUT_MS);

    this.emit();
  }

  private consumeRawTiltReading(deg: number): void {
    if (this.heartbeatTimer !== null) {
      this.host.clearTimer(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    this.rawAxisDeg = deg;
    if (this.status !== 'active') {
      this.status = 'active';
      this.statusMessage = `Motion tilt active (${this.orientationDeg}° orientation locked).`;
    }
    this.recomputeNormalized();
    this.emit();
  }

  private recomputeNormalized(): void {
    this.tiltNorm = mapTiltAngleToMoveDirection({
      rawDeg: this.rawAxisDeg,
      calibrationOffsetDeg: this.settings.calibrationOffsetDeg,
      deadzone: this.settings.deadzone,
      sensitivity: this.settings.sensitivity,
      invertAxis: this.settings.invertAxis,
      prevNormalized: this.tiltNorm,
    });
  }

  public calibrateZero(): number {
    const offset = Math.max(-45, Math.min(45, Math.round(this.rawAxisDeg * 10) / 10));
    this.settings = { ...this.settings, calibrationOffsetDeg: offset };
    this.tiltNorm = 0;
    this.emit();
    return offset;
  }

  public stop(): void {
    if (this.heartbeatTimer !== null) {
      this.host.clearTimer(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    if (this.isListening) {
      this.host.removeEventListener('devicemotion', this.handleMotion);
      this.host.removeEventListener('deviceorientation', this.handleOrientation);
      this.isListening = false;
    }
  }

  public dispose(): void {
    this.stop();
    this.listeners.clear();
  }
}
