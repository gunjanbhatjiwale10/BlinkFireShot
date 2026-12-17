import { afterEach, describe, expect, it, vi } from 'vitest';
import type { MotionCapabilityStatus, MotionControlSettings } from '../config/types';
import { CrazyGamesAdapter } from '../platform/crazygames-adapter';
import { GameStore } from '../state/game-store';
import {
  MOTION_HEARTBEAT_TIMEOUT_MS,
  MotionInputController,
  extractTiltDegreesFromEuler,
  extractTiltDegreesFromGravity,
  mapTiltAngleToMoveDirection,
  normalizeScreenOrientation,
  type MotionHostEnvironment,
} from '../systems/motion-input-controller';

function createDefaultMotionSettings(
  overrides?: Partial<MotionControlSettings>
): MotionControlSettings {
  return {
    controlMode: 'motion',
    sensitivity: 1.2,
    deadzone: 0.08,
    invertAxis: false,
    calibrationOffsetDeg: 0,
    ...overrides,
  };
}

function createFakeMotionHost(overrides?: Partial<MotionHostEnvironment>) {
  const listeners: Record<'devicemotion' | 'deviceorientation', Set<(evt: Event) => void>> = {
    devicemotion: new Set(),
    deviceorientation: new Set(),
  };

  let orientation = 0;

  const host: MotionHostEnvironment = {
    isSecureContext: true,
    getOrientationDeg: () => orientation,
    hasDeviceMotion: true,
    hasDeviceOrientation: true,
    addEventListener: (type, fn) => listeners[type].add(fn),
    removeEventListener: (type, fn) => listeners[type].delete(fn),
    setTimer: (fn, ms) => setTimeout(fn, ms),
    clearTimer: (id) => clearTimeout(id),
    ...overrides,
  };

  const emitMotion = (acc: { x?: number | null; y?: number | null; z?: number | null }) => {
    const evt = { accelerationIncludingGravity: acc } as unknown as Event;
    for (const fn of listeners.devicemotion) fn(evt);
  };

  const emitOrientation = (euler: { beta?: number | null; gamma?: number | null }) => {
    const evt = euler as unknown as Event;
    for (const fn of listeners.deviceorientation) fn(evt);
  };

  const setOrientation = (deg: number) => {
    orientation = deg;
  };

  return { host, listeners, emitMotion, emitOrientation, setOrientation };
}

describe('BlinkFireShot v1.2 M5 — Mobile Motion Controls Suite', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('M5-MATH-01: Orientation normalization and gravity/Euler axis extraction remap 0/90/180/270 correctly', () => {
    expect(normalizeScreenOrientation(0)).toBe(0);
    expect(normalizeScreenOrientation(90)).toBe(90);
    expect(normalizeScreenOrientation(-90)).toBe(270);
    expect(normalizeScreenOrientation(450)).toBe(90);
    expect(normalizeScreenOrientation(null)).toBe(0);

    // Portrait 0deg: tilting right gives +x gravity -> +deg
    const gPortrait = extractTiltDegreesFromGravity({ x: 4.9, y: 8.5, z: 0 }, 0);
    expect(gPortrait).toBeGreaterThan(25);
    expect(gPortrait).toBeLessThan(35);

    // Landscape 90deg: horizontal axis shifts to -y
    const gLand90 = extractTiltDegreesFromGravity({ x: 0, y: -4.9, z: 0 }, 90);
    expect(gLand90).toBeCloseTo(gPortrait!, 4);

    // Euler fallback
    expect(extractTiltDegreesFromEuler({ gamma: 20, beta: 5 }, 0)).toBe(20);
    expect(extractTiltDegreesFromEuler({ gamma: 20, beta: 15 }, 90)).toBe(15);
    expect(extractTiltDegreesFromEuler({ gamma: 20, beta: 15 }, 180)).toBe(-20);
    expect(extractTiltDegreesFromEuler({ gamma: 20, beta: 15 }, 270)).toBe(-15);
  });

  it('M5-MAP-01: Deadzone, sensitivity, axis inversion, zero calibration, and EMA smoothing work deterministically', () => {
    // Inside deadzone -> 0
    const dead = mapTiltAngleToMoveDirection({
      rawDeg: 1.0,
      calibrationOffsetDeg: 0,
      deadzone: 0.1,
      sensitivity: 1.0,
      invertAxis: false,
      prevNormalized: 0,
      emaAlpha: 1.0,
    });
    expect(dead).toBe(0);

    // Calibrated offset shifts neutral point cleanly
    const neutralWithOffset = mapTiltAngleToMoveDirection({
      rawDeg: 18,
      calibrationOffsetDeg: 18,
      deadzone: 0.08,
      sensitivity: 1.2,
      invertAxis: false,
      prevNormalized: 0,
      emaAlpha: 1.0,
    });
    expect(neutralWithOffset).toBe(0);

    // Positive tilt -> positive velocity; invertAxis -> negative velocity
    const right = mapTiltAngleToMoveDirection({
      rawDeg: 25,
      calibrationOffsetDeg: 0,
      deadzone: 0.08,
      sensitivity: 1.2,
      invertAxis: false,
      prevNormalized: 0,
      emaAlpha: 1.0,
    });
    const inverted = mapTiltAngleToMoveDirection({
      rawDeg: 25,
      calibrationOffsetDeg: 0,
      deadzone: 0.08,
      sensitivity: 1.2,
      invertAxis: true,
      prevNormalized: 0,
      emaAlpha: 1.0,
    });
    expect(right).toBeGreaterThan(0.8);
    expect(inverted).toBeCloseTo(-right, 5);
  });

  it('M5-CAP-01: Handles insecure context, unsupported hardware, iOS permission flow, and 1500ms iframe silent fallback cleanly', async () => {
    vi.useFakeTimers();

    // 1. Insecure HTTP context -> blocked-by-environment + Touch fallback
    const insecure = createFakeMotionHost({ isSecureContext: false });
    const insecureCtrl = new MotionInputController(createDefaultMotionSettings(), insecure.host);
    const insecureStatus = await insecureCtrl.requestPermissionAndStart();
    expect(insecureStatus).toBe('blocked-by-environment');
    expect(insecureCtrl.getMoveDirection()).toBe(0);
    expect(insecureCtrl.getSnapshot().isFallbackActive).toBe(true);
    insecureCtrl.dispose();

    // 2. Hardware missing -> unsupported
    const noSensors = createFakeMotionHost({
      hasDeviceMotion: false,
      hasDeviceOrientation: false,
    });
    const noSensorCtrl = new MotionInputController(createDefaultMotionSettings(), noSensors.host);
    noSensorCtrl.start();
    expect(noSensorCtrl.getSnapshot().status).toBe('unsupported');
    expect(noSensorCtrl.getMoveDirection()).toBe(0);
    noSensorCtrl.dispose();

    // 3. iOS permission denied -> permission-denied
    const iosDenied = createFakeMotionHost({
      requestMotionPermission: vi.fn(async () => 'denied' as const),
    });
    const iosCtrl = new MotionInputController(createDefaultMotionSettings(), iosDenied.host);
    iosCtrl.start();
    expect(iosCtrl.getSnapshot().status).toBe('permission-required');
    const deniedRes = await iosCtrl.requestPermissionAndStart();
    expect(deniedRes).toBe('permission-denied');
    expect(iosCtrl.getMoveDirection()).toBe(0);
    iosCtrl.dispose();

    // 4. CrazyGames iframe permission policy blocks sensor events silently -> 1500ms heartbeat triggers fallback
    const silentFrame = createFakeMotionHost();
    const frameCtrl = new MotionInputController(createDefaultMotionSettings(), silentFrame.host);
    frameCtrl.start();
    expect(frameCtrl.getSnapshot().status).toBe('detecting');
    expect(frameCtrl.getMoveDirection()).toBe(0);

    await vi.advanceTimersByTimeAsync(MOTION_HEARTBEAT_TIMEOUT_MS + 25);
    expect(frameCtrl.getSnapshot().status).toBe('blocked-by-environment');
    expect(frameCtrl.getSnapshot().isFallbackActive).toBe(true);
    expect(silentFrame.listeners.devicemotion.size).toBe(0);
    frameCtrl.dispose();
  });

  it('M5-CTRL-01: Live gravity signal activates tilt, calibrates neutral zero cleanly, and integrates with GameStore', async () => {
    const fake = createFakeMotionHost({
      requestMotionPermission: vi.fn(async () => 'granted' as const),
    });
    const cgAdapter = new CrazyGamesAdapter();
    await cgAdapter.init();

    const store = new GameStore({
      storage: null,
      platform: cgAdapter,
      motionHost: fake.host,
      settingsSaveDebounceMs: 0,
    });
    await store.bootstrap();

    // Starts in Touch mode cleanly
    expect(store.getSnapshot().save.settings.motionControls.controlMode).toBe('touch');
    expect(store.motionController.getMoveDirection()).toBe(0);

    // Enable motion via UI action
    const status: MotionCapabilityStatus = await store.setMotionControlMode('motion');
    expect(status).toBe('detecting');

    // Feed gravity reading tilted right (~20 deg)
    for (let i = 0; i < 6; i++) {
      fake.emitMotion({ x: 3.35, y: 9.2, z: 0 });
    }
    expect(store.getSnapshot().motionRuntime.status).toBe('active');
    expect(store.motionController.getMoveDirection()).toBeGreaterThan(0.5);

    // Calibrate current posture as zero -> neutralizes movement immediately and persists offset
    const zeroOffset = store.calibrateMotionTilt();
    expect(zeroOffset).toBeGreaterThan(15);
    expect(store.motionController.getMoveDirection()).toBe(0);
    expect(store.getSnapshot().save.settings.motionControls.calibrationOffsetDeg).toBe(zeroOffset);

    // Switch back to Touch mode -> zero move direction & stops listening
    await store.setMotionControlMode('touch');
    expect(store.motionController.getMoveDirection()).toBe(0);
    expect(fake.listeners.devicemotion.size).toBe(0);

    store.dispose();
  });
});
