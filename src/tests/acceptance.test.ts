import fs from 'fs';
import path from 'path';
import { describe, expect, it, vi } from 'vitest';
import { AudioManager } from '../audio/audio-manager';
import { DEFAULT_WORLD_CONFIG } from '../config/provisional-defaults';
import type { LevelResultSummary, ModeId, SpawnDirection } from '../config/types';
import { validateConfigurations } from '../config/validator';
import { ALL_LEVELS, getLevelDefinition } from '../data/levels';
import { MODES } from '../data/modes';
import { getTargetsForMode } from '../data/targets';
import {
  BACKUP_SAVE_KEY,
  PLATFORM_DATA_KEY,
  PRIMARY_SAVE_KEY,
  SaveManager,
  reconcileSaves,
  type StorageLike,
} from '../persistence/save-manager';
import { computeSaveChecksum, createFreshSaveData } from '../persistence/save-schema';
import {
  CrazyGamesAdapter,
  type CrazyGamesSettings,
} from '../platform/crazygames-adapter';
import { GameplayEngine } from '../systems/gameplay-engine';
import { ProgressionManager } from '../systems/progression-manager';

function createMemoryStorage(): StorageLike {
  const store = new Map<string, string>();
  return {
    getItem: (k) => store.get(k) ?? null,
    setItem: (k, v) => {
      store.set(k, v);
    },
    removeItem: (k) => {
      store.delete(k);
    },
  };
}

describe('BlinkFireShot Acceptance Test Suite (BFS-001 .. BFS-036)', () => {
  it('BFS-022 & BFS-025: All 5 modes and 500 levels pass strict configuration validation', () => {
    expect(MODES).toHaveLength(5);
    expect(ALL_LEVELS).toHaveLength(500);
    for (const mode of MODES) {
      expect(getTargetsForMode(mode.modeId).length).toBeGreaterThanOrEqual(5);
    }
    const validation = validateConfigurations();
    expect(validation.valid).toBe(true);
    expect(validation.errors).toEqual([]);
  });

  it('BFS-001 & BFS-002: Gun base moves horizontally along bottom rail and clamps at boundaries', () => {
    const engine = new GameplayEngine(['basic-rifle'], 'basic-rifle', DEFAULT_WORLD_CONFIG);
    engine.loadLevel(getLevelDefinition('herbivores', 1));
    engine.startPlaying();

    const startY = engine.gun.y;
    for (let i = 0; i < 60; i++) {
      engine.step(50, { moveDirection: -1 });
    }
    expect(engine.gun.x).toBe(DEFAULT_WORLD_CONFIG.railMinX);
    expect(engine.gun.y).toBe(startY);

    for (let i = 0; i < 120; i++) {
      engine.step(50, { moveDirection: 1 });
    }
    expect(engine.gun.x).toBe(DEFAULT_WORLD_CONFIG.railMaxX);
    expect(engine.gun.y).toBe(DEFAULT_WORLD_CONFIG.railY);
  });

  it('BFS-003, BFS-004 & BFS-005: Upper-left/upper-right aim work; below-plane shots are rejected with zero ammo consumed', () => {
    const engine = new GameplayEngine(['basic-rifle'], 'basic-rifle', DEFAULT_WORLD_CONFIG);
    engine.loadLevel(getLevelDefinition('herbivores', 1));
    engine.startPlaying();

    const initialAmmo = engine.weapons.getMagazineAmmo();

    // Below-plane aim (y > firingOriginY) -> rejected
    engine.step(16, {
      moveDirection: 0,
      aimWorldX: engine.gun.x + 40,
      aimWorldY: engine.gun.firingOriginY + 45,
      fireTriggered: true,
    });
    expect(engine.getAimState().isValidUpperArc).toBe(false);
    expect(engine.projectiles.getActiveCount()).toBe(0);
    expect(engine.weapons.getMagazineAmmo()).toBe(initialAmmo);
    expect(engine.scoring.getShotsFired()).toBe(0);

    // Upper-left aim -> accepted, projectile moves up-left
    engine.step(16, {
      moveDirection: 0,
      aimWorldX: 120,
      aimWorldY: 100,
      fireTriggered: true,
    });
    expect(engine.getAimState().isValidUpperArc).toBe(true);
    const active = engine.projectiles.getActiveProjectiles();
    expect(active).toHaveLength(1);
    expect(active[0].vx).toBeLessThan(0);
    expect(active[0].vy).toBeLessThan(0);

    // Cooldown wait then Upper-right aim -> accepted, projectile moves up-right
    for (let i = 0; i < 10; i++) engine.step(40, { moveDirection: 0 });
    engine.step(16, {
      moveDirection: 0,
      aimWorldX: 1180,
      aimWorldY: 110,
      fireTriggered: true,
    });
    const activeAfter = engine.projectiles.getActiveProjectiles();
    const latest = activeAfter[activeAfter.length - 1];
    expect(latest.vx).toBeGreaterThan(0);
    expect(latest.vy).toBeLessThan(0);
  });

  it('BFS-007, BFS-008 & BFS-017: One input = one projectile across all weapons including Double Barrel & Rapid Shooter', () => {
    // Double Barrel test
    const dbEngine = new GameplayEngine(['basic-rifle', 'double-barrel'], 'double-barrel');
    dbEngine.loadLevel(getLevelDefinition('fruits', 1), 'double-barrel');
    dbEngine.startPlaying();

    const beforeMag = dbEngine.weapons.getMagazineAmmo();
    dbEngine.step(16, { moveDirection: 0, aimWorldX: 640, aimWorldY: 200, fireTriggered: true });
    expect(dbEngine.projectiles.getActiveCount()).toBe(1);
    expect(dbEngine.weapons.getMagazineAmmo()).toBe(beforeMag - 1);
    expect(dbEngine.scoring.getShotsFired()).toBe(1);

    // Rapid Shooter hold-repeat test: each repeat is a separate 1-projectile event with its own ammo consumption
    const rsEngine = new GameplayEngine(['basic-rifle', 'rapid-shooter'], 'rapid-shooter');
    rsEngine.loadLevel(getLevelDefinition('fruits', 1), 'rapid-shooter');
    rsEngine.startPlaying();

    const rsMagStart = rsEngine.weapons.getMagazineAmmo();
    rsEngine.step(16, { moveDirection: 0, aimWorldX: 640, aimWorldY: 200, fireTriggered: true, fireHeld: true });
    expect(rsEngine.scoring.getShotsFired()).toBe(1);

    // Advance 200ms while holding fire -> triggers 2nd individual shot
    for (let i = 0; i < 5; i++) {
      rsEngine.step(45, { moveDirection: 0, aimWorldX: 640, aimWorldY: 200, fireHeld: true });
    }
    expect(rsEngine.scoring.getShotsFired()).toBe(2);
    expect(rsEngine.weapons.getMagazineAmmo()).toBe(rsMagStart - 2);
  });

  it('BFS-009 & BFS-010: One projectile registers at most one target hit and duplicate callbacks cannot double-score', () => {
    const engine = new GameplayEngine(['basic-rifle'], 'basic-rifle');
    engine.loadLevel(getLevelDefinition('herbivores', 1));
    engine.startPlaying();

    // Spawn two overlapping targets right at (640, 300)
    const t1 = engine.targets.spawnTarget('deer', 'left', 1, 0.5)!;
    const t2 = engine.targets.spawnTarget('deer', 'left', 1, 0.5)!;
    t1.x = 640; t1.y = 300; t1.vx = 0; t1.vy = 0;
    t2.x = 640; t2.y = 300; t2.vx = 0; t2.vy = 0;

    const proj = engine.projectiles.spawnSingleProjectile({
      shotId: 'shot_test_1',
      weapon: engine.weapons.getCurrentWeapon(),
      originX: 640,
      originY: 342,
      dirX: 0,
      dirY: -1,
      angleRad: -Math.PI / 2,
      barrelSide: 'center',
    });
    proj.x = 640;
    proj.y = 300;

    const hits = engine.collisions.resolveAll([proj], [t1, t2], engine.targets);
    expect(hits).toHaveLength(1);

    // Duplicate callback attempt with same shotId must yield zero score
    const firstAward = engine.scoring.recordShotHit({
      shotId: 'shot_test_1',
      targetId: 'deer',
      pointValue: 60,
      destroyed: true,
      timestampMs: 100,
    });
    const dupAward = engine.scoring.recordShotHit({
      shotId: 'shot_test_1',
      targetId: 'deer',
      pointValue: 60,
      destroyed: true,
      timestampMs: 100,
    });
    expect(firstAward.totalAwarded).toBeGreaterThan(0);
    expect(dupAward.totalAwarded).toBe(0);
  });

  it('BFS-011 & BFS-012: All 8 spawn directions handled and lower-origin targets arc upward into reachable zone', () => {
    const engine = new GameplayEngine(['basic-rifle'], 'basic-rifle');
    engine.loadLevel(getLevelDefinition('carnivores', 50));
    engine.startPlaying();

    const dirs: SpawnDirection[] = [
      'top', 'bottom', 'left', 'right', 'top-left', 'top-right', 'bottom-left', 'bottom-right',
    ];
    for (const d of dirs) {
      const t = engine.targets.spawnTarget('wolf', d, 1, 0.5);
      expect(t).not.toBeNull();
    }

    // Verify lower-origin fairness specifically
    engine.targets.clearAll();
    const lowerTarget = engine.targets.spawnTarget('fox', 'bottom', 1, 0.5)!;
    expect(lowerTarget.enteredReachableZone).toBe(false);
    expect(lowerTarget.vy).toBeLessThan(0); // Rising upward into upper firing arc!

    let reachedUpperArc = false;
    for (let i = 0; i < 80; i++) {
      const res = engine.targets.update(30);
      if (lowerTarget.enteredReachableZone && lowerTarget.y <= DEFAULT_WORLD_CONFIG.lowerEntryReachableY) {
        reachedUpperArc = true;
        break;
      }
      expect(res.escaped).toHaveLength(0);
    }
    expect(reachedUpperArc).toBe(true);
  });

  it('BFS-013 & BFS-014: Ammo exhaustion blocks fire and reload restores magazine deterministically', () => {
    const engine = new GameplayEngine(['basic-rifle'], 'basic-rifle');
    const lvl = getLevelDefinition('vegetables', 1);
    engine.loadLevel(lvl);
    engine.startPlaying();

    // Empty the 12-round magazine
    for (let i = 0; i < 12; i++) {
      engine.step(16, { moveDirection: 0, aimWorldX: 640, aimWorldY: 200, fireTriggered: true });
      for (let t = 0; t < 8; t++) engine.step(45, { moveDirection: 0 });
    }
    expect(engine.weapons.getMagazineAmmo()).toBe(0);

    // Explicit reload blocks firing while reloading
    const started = engine.weapons.startReload('Playing');
    expect(started).toBe(true);
    expect(engine.weapons.getIsReloading()).toBe(true);

    const blockedDuringReload = engine.weapons.attemptFire({
      gameplayState: 'Playing',
      isValidUpperArc: true,
      isHeldRepeat: false,
    });
    expect(blockedDuringReload.accepted).toBe(false);
    expect(blockedDuringReload.reason).toBe('reloading');

    // Advance past reload duration (1050ms)
    for (let t = 0; t < 25; t++) {
      engine.step(50, { moveDirection: 0 });
    }
    expect(engine.weapons.getIsReloading()).toBe(false);
    expect(engine.weapons.getMagazineAmmo()).toBe(12);
  });

  it('BFS-015 & BFS-016: Locked weapons cannot be selected and weapons unlock at progression thresholds', () => {
    const engine = new GameplayEngine(['basic-rifle'], 'basic-rifle');
    expect(engine.weapons.selectWeapon('elite-rifle')).toBe(false);
    expect(engine.weapons.getCurrentWeaponId()).toBe('basic-rifle');

    const prog = new ProgressionManager();
    const save = createFreshSaveData();
    const level10Result: LevelResultSummary = {
      levelId: 'herbivores-010',
      modeId: 'herbivores',
      levelNumber: 10,
      completed: true,
      finalScore: 1200,
      baseHitPoints: 250,
      targetBonusPoints: 500,
      comboBonusPoints: 100,
      accuracyBonusPoints: 100,
      completionBonusPoints: 250,
      grenadeScorePoints: 0,
      durationSec: 25,
      targetsHit: 10,
      targetsDestroyed: 10,
      targetsEscaped: 0,
      shotsFired: 12,
      individualShotHits: 10,
      misses: 2,
      accuracyPercent: 83.3,
      bestStreak: 6,
      grenadesUsed: 0,
      targetsAffectedByGrenades: 0,
      weaponUsed: 'basic-rifle',
      grenadeRewardEarned: 1,
      newlyUnlockedWeapons: [],
      newlyUnlockedAchievements: [],
      isNewPersonalBest: true,
      previousBestScore: 0,
    };

    const { updatedSave, enrichedResult } = prog.applyLevelResult(save, level10Result);
    expect(updatedSave.unlockedWeapons).toContain('double-barrel');
    expect(enrichedResult.newlyUnlockedWeapons).toContain('double-barrel');
    expect(updatedSave.unlockedWeapons).not.toContain('elite-rifle');
  });

  it('BFS-018, BFS-019, BFS-020, BFS-021 & BFS-027: Grenade radius isolation, non-negative inventory, and accuracy separation', () => {
    const engine = new GameplayEngine(['basic-rifle'], 'basic-rifle');
    engine.loadLevel(getLevelDefinition('fruits', 1));
    engine.startPlaying();

    const startInv = engine.grenades.getInventory();
    const radius = engine.grenades.getExplosionRadius();

    // Stationary target strictly inside radius vs stationary target strictly outside radius
    const insideTarget = engine.targets.spawnTarget('apple', 'left', 1, 0.5)!;
    insideTarget.pathType = 'linear';
    insideTarget.x = 640; insideTarget.y = 260; insideTarget.vx = 0; insideTarget.vy = 0;
    const outsideTarget = engine.targets.spawnTarget('apple', 'left', 1, 0.5)!;
    outsideTarget.pathType = 'linear';
    outsideTarget.x = 640 + radius + 45; outsideTarget.y = 260; outsideTarget.vx = 0; outsideTarget.vy = 0;

    // Throw grenade aimed at (640, 260)
    engine.step(16, {
      moveDirection: 0,
      aimWorldX: 640,
      aimWorldY: 260,
      grenadeTriggered: true,
    });
    expect(engine.grenades.getInventory()).toBe(startInv - 1);

    // Advance past detonationDelayMs (520ms)
    for (let i = 0; i < 15; i++) {
      engine.step(40, { moveDirection: 0 });
    }

    expect(insideTarget.resolved).toBe(true);
    expect(outsideTarget.resolved).toBe(false);
    expect(outsideTarget.active).toBe(true);

    // Grenade score is recorded, while individual shooting accuracy remains 0% (no shots fired)
    expect(engine.scoring.getTargetsAffectedByGrenades()).toBe(1);
    expect(engine.scoring.getIndividualShotHits()).toBe(0);
    expect(engine.scoring.getShotsFired()).toBe(0);
    expect(engine.scoring.getAccuracyPercent()).toBe(0);
    expect(engine.scoring.getCurrentScore()).toBeGreaterThan(0);

    // Exhaust grenades -> inventory never goes negative
    for (let attempt = 0; attempt < 10; attempt++) {
      engine.grenades.deploy({
        gameplayState: 'Playing',
        originX: 640,
        originY: 600,
        targetX: 640,
        targetY: 260,
      });
      engine.grenades.update(700, engine.targets);
    }
    expect(engine.grenades.getInventory()).toBeGreaterThanOrEqual(0);
  });

  it('BFS-028 & BFS-029: Pause freezes simulation/timers and delta clamping prevents time jumps', () => {
    const engine = new GameplayEngine(['basic-rifle'], 'basic-rifle');
    engine.loadLevel(getLevelDefinition('omnivores', 1));
    engine.startPlaying();

    engine.step(40, { moveDirection: 0 });
    const elapsedBeforePause = engine.getHudSnapshot().elapsedSec;

    engine.pause();
    expect(engine.getState()).toBe('Paused');
    engine.step(5000, { moveDirection: 1, fireTriggered: true });
    expect(engine.getHudSnapshot().elapsedSec).toBe(elapsedBeforePause);
    expect(engine.scoring.getShotsFired()).toBe(0);

    // Resume and pass huge tab-switch delta (10,000ms) -> clamped to maxDeltaMs (50ms)
    engine.resume();
    engine.step(10000, { moveDirection: 0 });
    expect(engine.getHudSnapshot().elapsedSec - elapsedBeforePause).toBeLessThanOrEqual(0.06);
  });

  it('BFS-030 & BFS-031: Local save persists and recovers cleanly from corrupted primary using backup', () => {
    const storage = createMemoryStorage();
    const mgr = new SaveManager(storage);
    const save = createFreshSaveData();
    save.highestGlobalLevelCompleted = 14;
    save.unlockedWeapons = ['basic-rifle', 'double-barrel'];
    save.selectedWeapon = 'double-barrel';

    expect(mgr.save(save).success).toBe(true);
    // Save a second time so backup is populated with valid data
    save.lifetimeStats.totalScore = 9999;
    expect(mgr.save(save).success).toBe(true);

    // Corrupt primary record
    storage.setItem(PRIMARY_SAVE_KEY, '{corrupted_json!!!');

    const recovered = mgr.load();
    expect(recovered.recoveredFromBackup).toBe(true);
    expect(recovered.source).toBe('backup');
    expect(recovered.data.highestGlobalLevelCompleted).toBe(14);
    expect(storage.getItem(BACKUP_SAVE_KEY)).not.toBeNull();
  });

  it('BFS-032, BFS-033 & BFS-034: CrazyGamesAdapter standalone fallback, init error safety, and honest data-save failure', async () => {
    // Missing SDK -> standalone
    const standalone = new CrazyGamesAdapter(null);
    expect(await standalone.init()).toBe('not-detected');
    expect(standalone.environment).toBe('standalone');
    expect(standalone.isDataModuleAvailable()).toBe(false);
    const cloudRes = await standalone.saveData('save', '{}');
    expect(cloudRes.confirmed).toBe(false);

    // Throwing SDK -> non-fatal failed state
    const broken = new CrazyGamesAdapter({
      environment: 'crazygames',
      init: () => Promise.reject(new Error('SDK network failure')),
      data: {
        setItem: () => Promise.reject(new Error('Quota error')),
      },
    });
    expect(await broken.init()).toBe('failed');
    expect(() => broken.notifyGameplayStart()).not.toThrow();
    const failedCloud = await broken.saveData('save', '{}');
    expect(failedCloud.confirmed).toBe(false);
  });

  it('BFS-036 & CG-P1: Music/SFX independence + CrazyGames initial and dynamic muteAudio priority + systemInfo + lifecycle events', async () => {
    const audio = new AudioManager();
    audio.applySettings({
      musicVolume: 0.5,
      sfxVolume: 0.8,
      musicMuted: true,
      sfxMuted: false,
    });
    expect(audio.getState().musicMuted).toBe(true);
    expect(audio.getState().sfxMuted).toBe(false);

    // Simulate CrazyGames SDK v3 with initial muteAudio=true, settings listener, systemInfo, lifecycle spies
    const listenerHolder: { fn: ((s: CrazyGamesSettings) => void) | null } = { fn: null };
    const gameplayStartSpy = vi.fn();
    const gameplayStopSpy = vi.fn();

    const adapter = new CrazyGamesAdapter({
      environment: 'crazygames',
      init: async () => {},
      game: {
        settings: { muteAudio: true },
        gameplayStart: gameplayStartSpy,
        gameplayStop: gameplayStopSpy,
        addSettingsChangeListener: (cb) => {
          listenerHolder.fn = cb;
        },
        removeSettingsChangeListener: () => {
          listenerHolder.fn = null;
        },
      },
      user: {
        getSystemInfo: async () => ({
          countryCode: 'US',
          applicationType: 'web',
          device: { type: 'mobile' },
        }),
      },
      data: {
        getItem: () => null,
        setItem: () => {},
      },
    });

    adapter.setMuteListener((muted) => audio.setPlatformMute(muted));
    expect(await adapter.init()).toBe('ready');
    expect(adapter.environment).toBe('crazygames');
    expect(adapter.systemInfo.deviceType).toBe('mobile');
    expect(adapter.platformMuteAudio).toBe(true);

    // Platform muteAudio overrides in-game unmute!
    audio.applySettings({
      musicVolume: 0.8,
      sfxVolume: 0.8,
      musicMuted: false,
      sfxMuted: false,
    });
    expect(audio.getState().effectiveMusicMuted).toBe(true);
    expect(audio.getState().effectiveSfxMuted).toBe(true);

    // Dynamic platform muteAudio change -> unmute restores player settings
    listenerHolder.fn?.({ muteAudio: false });
    expect(adapter.platformMuteAudio).toBe(false);
    expect(audio.getState().effectiveMusicMuted).toBe(false);
    expect(audio.getState().effectiveSfxMuted).toBe(false);

    // Lifecycle idempotency: repeated gameplayStart does not duplicate calls
    adapter.notifyGameplayStart();
    adapter.notifyGameplayStart();
    expect(gameplayStartSpy).toHaveBeenCalledTimes(1);
    adapter.notifyGameplayStop();
    adapter.notifyGameplayStop();
    expect(gameplayStopSpy).toHaveBeenCalledTimes(1);
    adapter.dispose();
  });

  it('CG-P2: SaveManager integrates CrazyGames Data Module, reconciles conflicts without data loss, and handles data-save failure honestly', async () => {
    const localStorageMem = createMemoryStorage();
    const cgDataMap = new Map<string, string>();

    const cgAdapter = new CrazyGamesAdapter({
      environment: 'crazygames',
      init: async () => {},
      data: {
        getItem: (k) => cgDataMap.get(k) ?? null,
        setItem: (k, v) => {
          cgDataMap.set(k, v);
        },
      },
    });
    await cgAdapter.init();

    // Create divergent local save (Herbivores L12 cleared) and platform save (Fruits L25 cleared + Rapid Shooter unlocked)
    const localSave = createFreshSaveData();
    localSave.highestGlobalLevelCompleted = 12;
    localSave.unlockedWeapons = ['basic-rifle', 'double-barrel'];
    localSave.modes.herbivores.highestUnlockedLevel = 13;
    localSave.modes.herbivores.completedLevels[12] = { bestScore: 2400, bestAccuracy: 88, completions: 1 };
    const { checksum: _c1, ...localBase } = localSave;
    localSave.checksum = computeSaveChecksum(localBase);

    const platformSave = createFreshSaveData();
    platformSave.highestGlobalLevelCompleted = 25;
    platformSave.unlockedWeapons = ['basic-rifle', 'double-barrel', 'rapid-shooter'];
    platformSave.modes.fruits.highestUnlockedLevel = 26;
    platformSave.modes.fruits.completedLevels[25] = { bestScore: 4100, bestAccuracy: 92, completions: 2 };
    const { checksum: _c2, ...platBase } = platformSave;
    platformSave.checksum = computeSaveChecksum(platBase);

    // Test direct reconciliation preserves BOTH campaigns and union of weapons
    const reconciled = reconcileSaves(localSave, platformSave);
    expect(reconciled.unlockedWeapons).toEqual(
      expect.arrayContaining(['basic-rifle', 'double-barrel', 'rapid-shooter'])
    );
    expect(reconciled.modes.herbivores.completedLevels[12]?.bestScore).toBe(2400);
    expect(reconciled.modes.fruits.completedLevels[25]?.bestScore).toBe(4100);
    expect(reconciled.highestGlobalLevelCompleted).toBe(25);

    // Test SaveManager end-to-end loadWithPlatformSync
    localStorageMem.setItem(PRIMARY_SAVE_KEY, JSON.stringify(localSave));
    cgDataMap.set(PLATFORM_DATA_KEY, JSON.stringify(platformSave));
    const saveMgr = new SaveManager(localStorageMem, cgAdapter);
    const loaded = await saveMgr.loadWithPlatformSync();
    expect(loaded.source).toBe('merged');
    expect(loaded.platformConfirmed).toBe(true);
    expect(loaded.storageStatus).toBe('crazygames-confirmed');
    expect(loaded.data.modes.herbivores.completedLevels[12]?.bestScore).toBe(2400);
    expect(loaded.data.modes.fruits.completedLevels[25]?.bestScore).toBe(4100);

    // Simulate CrazyGames Data Module write failure -> local backup succeeds, cloud sync NOT claimed
    const failingAdapter = new CrazyGamesAdapter({
      environment: 'crazygames',
      init: async () => {},
      data: {
        getItem: () => null,
        setItem: () => {
          throw new Error('Platform write timeout');
        },
      },
    });
    await failingAdapter.init();
    saveMgr.setPlatformDataProvider(failingAdapter);
    const writeRes = await saveMgr.saveWithPlatformSync(loaded.data);
    expect(writeRes.localSaved).toBe(true);
    expect(writeRes.platformConfirmed).toBe(false);
    expect(writeRes.storageStatus).toBe('crazygames-failed-local-fallback');
    expect(writeRes.warning).toBeTruthy();
  });

  it('CG-P3 & CG-P4: SDK script order in index.html, no custom fullscreen in SettingsScreen, and generated levels marked pending-playtest', () => {
    const rootDir = path.resolve(import.meta.dirname, '../..');
    const html = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf-8');
    const sdkIdx = html.indexOf('https://sdk.crazygames.com/crazygames-sdk-v3.js');
    const mainIdx = html.indexOf('/src/main.tsx');
    expect(sdkIdx).toBeGreaterThan(-1);
    expect(mainIdx).toBeGreaterThan(sdkIdx);

    const settingsSrc = fs.readFileSync(
      path.join(rootDir, 'src/ui/screens/SettingsScreen.tsx'),
      'utf-8'
    );
    expect(settingsSrc).not.toContain('requestFullscreen');
    expect(settingsSrc).not.toContain('Toggle Fullscreen');

    // Every auto-generated level must be marked pending-playtest (never falsely verified)
    for (const lvl of ALL_LEVELS) {
      expect(lvl.balanceMetadata.testStatus).toBe('pending-playtest');
    }
  });

  it('CG-P5: Representative levels across all 5 modes run, tag targets, and complete cleanly under desktop & mobile inputs', () => {
    const modes: ModeId[] = ['herbivores', 'carnivores', 'omnivores', 'fruits', 'vegetables'];
    const sampleLevels = [1, 25, 50, 100];

    for (const modeId of modes) {
      for (const lvlNum of sampleLevels) {
        let endedSummary: LevelResultSummary | null = null;
        const engine = new GameplayEngine(
          ['basic-rifle', 'double-barrel', 'rapid-shooter', 'advanced-shooter', 'elite-rifle'],
          'basic-rifle',
          DEFAULT_WORLD_CONFIG,
          {
            onLevelEnd: (s) => {
              endedSummary = s;
            },
          }
        );

        const lvl = getLevelDefinition(modeId, lvlNum);
        engine.loadLevel(lvl);
        expect(engine.getState()).toBe('Ready');
        engine.startPlaying();
        expect(engine.getState()).toBe('Playing');

        // Verify mobile rail drag clamps strictly on bottom rail
        engine.gun.setHorizontalPosition(-500);
        expect(engine.gun.x).toBe(DEFAULT_WORLD_CONFIG.railMinX);
        expect(engine.gun.y).toBe(DEFAULT_WORLD_CONFIG.railY);
        engine.gun.setHorizontalPosition(9999);
        expect(engine.gun.x).toBe(DEFAULT_WORLD_CONFIG.railMaxX);
        expect(engine.gun.y).toBe(DEFAULT_WORLD_CONFIG.railY);
        engine.gun.setHorizontalPosition(640);

        // Actively aim at and tag real spawned targets in the upper firing arc until level completes
        let ticks = 0;
        while (engine.getState() === 'Playing' && ticks < 2500) {
          ticks += 1;

          if (engine.weapons.getMagazineAmmo() === 0 && !engine.weapons.getIsReloading()) {
            engine.weapons.startReload('Playing');
          }

          const activeTargets = engine.targets
            .getActiveTargets()
            .filter((t) => t.y < engine.gun.firingOriginY - 25 && t.x > 40 && t.x < DEFAULT_WORLD_CONFIG.width - 40);

          if (activeTargets.length > 0) {
            // Prioritize the lowest/closest-to-escape reachable target and slide rail beneath it
            const target = activeTargets[0];
            engine.gun.setHorizontalPosition(target.x);
            // Predict brief travel lead based on projectile speed
            const dist = Math.hypot(
              target.x - engine.gun.firingOriginX,
              target.y - engine.gun.firingOriginY
            );
            const flightSec = dist / engine.weapons.getCurrentWeapon().projectileSpeed;
            const aimX = Math.max(40, Math.min(DEFAULT_WORLD_CONFIG.width - 40, target.x + target.vx * flightSec));
            const aimY = Math.min(engine.gun.firingOriginY - 20, Math.max(40, target.y + target.vy * flightSec));

            engine.step(35, {
              moveDirection: 0,
              aimWorldX: aimX,
              aimWorldY: aimY,
              fireTriggered: true,
            });
          } else {
            engine.step(35, { moveDirection: 0 });
          }
        }

        expect(endedSummary).not.toBeNull();
        expect(endedSummary!.completed).toBe(true);
        expect(endedSummary!.modeId).toBe(modeId);
        expect(endedSummary!.levelNumber).toBe(lvlNum);
      }
    }
  });
});

