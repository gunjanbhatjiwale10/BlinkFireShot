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
  type StorageLike,
} from '../persistence/save-manager';
import { computeSaveChecksum, createFreshSaveData } from '../persistence/save-schema';
import {
  CrazyGamesAdapter,
  type CrazyGamesSettings,
} from '../platform/crazygames-adapter';
import { GameStore } from '../state/game-store';
import { GameplayEngine } from '../systems/gameplay-engine';
import { ProgressionManager } from '../systems/progression-manager';

interface SpyMemoryStorage extends StorageLike {
  readonly setCalls: Array<{ key: string; value: string }>;
  readonly removeCalls: string[];
  readonly map: Map<string, string>;
}

function createMemoryStorage(): SpyMemoryStorage {
  const map = new Map<string, string>();
  const setCalls: Array<{ key: string; value: string }> = [];
  const removeCalls: string[] = [];
  return {
    map,
    setCalls,
    removeCalls,
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => {
      setCalls.push({ key: k, value: v });
      map.set(k, v);
    },
    removeItem: (k) => {
      removeCalls.push(k);
      map.delete(k);
    },
  };
}

function signSaveRecord(save: ReturnType<typeof createFreshSaveData>) {
  const { checksum: _c, ...base } = save;
  save.checksum = computeSaveChecksum(base);
  return save;
}

describe('BlinkFireShot Release Readiness & Acceptance Test Suite', () => {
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

    // Advance 225ms while holding fire -> triggers 2nd individual shot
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
    expect(lowerTarget.vy).toBeLessThan(0);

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

    for (let i = 0; i < 12; i++) {
      engine.step(16, { moveDirection: 0, aimWorldX: 640, aimWorldY: 200, fireTriggered: true });
      for (let t = 0; t < 8; t++) engine.step(45, { moveDirection: 0 });
    }
    expect(engine.weapons.getMagazineAmmo()).toBe(0);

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

    const insideTarget = engine.targets.spawnTarget('apple', 'left', 1, 0.5)!;
    insideTarget.pathType = 'linear';
    insideTarget.x = 640; insideTarget.y = 260; insideTarget.vx = 0; insideTarget.vy = 0;
    const outsideTarget = engine.targets.spawnTarget('apple', 'left', 1, 0.5)!;
    outsideTarget.pathType = 'linear';
    outsideTarget.x = 640 + radius + 45; outsideTarget.y = 260; outsideTarget.vx = 0; outsideTarget.vy = 0;

    engine.step(16, {
      moveDirection: 0,
      aimWorldX: 640,
      aimWorldY: 260,
      grenadeTriggered: true,
    });
    expect(engine.grenades.getInventory()).toBe(startInv - 1);

    for (let i = 0; i < 15; i++) {
      engine.step(40, { moveDirection: 0 });
    }

    expect(insideTarget.resolved).toBe(true);
    expect(outsideTarget.resolved).toBe(false);
    expect(outsideTarget.active).toBe(true);

    expect(engine.scoring.getTargetsAffectedByGrenades()).toBe(1);
    expect(engine.scoring.getIndividualShotHits()).toBe(0);
    expect(engine.scoring.getShotsFired()).toBe(0);
    expect(engine.scoring.getAccuracyPercent()).toBe(0);
    expect(engine.scoring.getCurrentScore()).toBeGreaterThan(0);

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

    engine.resume();
    engine.step(10000, { moveDirection: 0 });
    expect(engine.getHudSnapshot().elapsedSec - elapsedBeforePause).toBeLessThanOrEqual(0.06);
  });

  it('P1-STANDALONE (BFS-030 & BFS-031): Standalone LocalStorage persists, migrates v0, recovers corrupt primary from backup, and handles reset', async () => {
    const storage = createMemoryStorage();
    const mgr = new SaveManager(storage);

    // Seed legacy v0 save and confirm explicit migration works
    storage.setItem(
      PRIMARY_SAVE_KEY,
      JSON.stringify({
        schemaVersion: 0,
        highestGlobalLevelCompleted: 14,
        unlockedWeapons: ['basic-rifle', 'double-barrel'],
        selectedWeapon: 'double-barrel',
        modes: { herbivores: { highestUnlockedLevel: 15 } },
      })
    );

    const migrated = await mgr.initializePersistence('standalone', null);
    expect(migrated.mode).toBe('standalone');
    expect(migrated.storageStatus).toBe('standalone-local');
    expect(migrated.data.schemaVersion).toBe(1);
    expect(migrated.data.highestGlobalLevelCompleted).toBe(14);
    expect(migrated.data.selectedWeapon).toBe('double-barrel');

    // Save twice so backup holds a valid copy
    migrated.data.lifetimeStats.totalScore = 5000;
    expect((await mgr.saveActive(migrated.data)).localSaved).toBe(true);
    migrated.data.lifetimeStats.totalScore = 9999;
    expect((await mgr.saveActive(migrated.data)).localSaved).toBe(true);

    // Corrupt primary record -> automatic backup recovery without erasing backup
    storage.setItem(PRIMARY_SAVE_KEY, '{corrupted_json!!!');
    const recovered = mgr.load();
    expect(recovered.recoveredFromBackup).toBe(true);
    expect(recovered.source).toBe('backup');
    expect(recovered.data.highestGlobalLevelCompleted).toBe(14);
    expect(storage.getItem(BACKUP_SAVE_KEY)).not.toBeNull();

    // Standalone Reset All Progress overwrites primary AND backup so old progress cannot return
    const resetRes = await mgr.resetActive();
    expect(resetRes.success).toBe(true);
    expect(resetRes.localSaved).toBe(true);
    const afterReset = mgr.load();
    expect(afterReset.data.highestGlobalLevelCompleted).toBe(0);
    expect(afterReset.data.unlockedWeapons).toEqual(['basic-rifle']);
  });

  it('P1-CRAZYGAMES-AUTHORITATIVE: Platform save is authoritative, ignores stale LocalStorage, and performs ZERO parallel LocalStorage writes', async () => {
    const localMem = createMemoryStorage();
    const cgDataMap = new Map<string, string>();

    const staleLocal = createFreshSaveData();
    staleLocal.highestGlobalLevelCompleted = 90;
    staleLocal.modes.herbivores.highestUnlockedLevel = 91;
    staleLocal.modes.herbivores.completedLevels[90] = { bestScore: 9999, bestAccuracy: 99, completions: 1 };
    signSaveRecord(staleLocal);
    localMem.setItem(PRIMARY_SAVE_KEY, JSON.stringify(staleLocal));

    const platformSave = createFreshSaveData();
    platformSave.highestGlobalLevelCompleted = 12;
    platformSave.unlockedWeapons = ['basic-rifle', 'double-barrel'];
    platformSave.selectedWeapon = 'double-barrel';
    platformSave.modes.fruits.highestUnlockedLevel = 13;
    platformSave.modes.fruits.completedLevels[12] = { bestScore: 3100, bestAccuracy: 91, completions: 1 };
    signSaveRecord(platformSave);
    cgDataMap.set(PLATFORM_DATA_KEY, JSON.stringify(platformSave));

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

    localMem.setCalls.length = 0; // Reset write spy after seeding

    const saveMgr = new SaveManager(localMem, cgAdapter);
    const loaded = await saveMgr.initializePersistence('crazygames', cgAdapter);

    // Must load authoritative platform save without merging stale local Herbivores L90 progress
    expect(loaded.mode).toBe('crazygames');
    expect(loaded.source).toBe('platform');
    expect(loaded.platformConfirmed).toBe(true);
    expect(loaded.storageStatus).toBe('crazygames-confirmed');
    expect(loaded.data.highestGlobalLevelCompleted).toBe(12);
    expect(loaded.data.modes.fruits.completedLevels[12]?.bestScore).toBe(3100);
    expect(loaded.data.modes.herbivores.completedLevels[90]).toBeUndefined();

    // Routine save in CrazyGames mode MUST write ONLY to Data Module and NEVER to LocalStorage
    loaded.data.lifetimeStats.totalScore = 4400;
    const writeRes = await saveMgr.saveActive(loaded.data);
    expect(writeRes.success).toBe(true);
    expect(writeRes.platformConfirmed).toBe(true);
    expect(writeRes.localSaved).toBe(false);
    expect(localMem.setCalls).toHaveLength(0);
    expect(JSON.parse(cgDataMap.get(PLATFORM_DATA_KEY)!).lifetimeStats.totalScore).toBe(4400);
  });

  it('P1-CRAZYGAMES-MIGRATION & FAILURE & RESET: Controlled one-time legacy migration, honest memory-only failure without LocalStorage fallback, and authoritative reset', async () => {
    const localMem = createMemoryStorage();
    const cgDataMap = new Map<string, string>();

    const legacySave = createFreshSaveData();
    legacySave.highestGlobalLevelCompleted = 18;
    legacySave.unlockedWeapons = ['basic-rifle', 'double-barrel'];
    legacySave.selectedWeapon = 'double-barrel';
    legacySave.modes.herbivores.highestUnlockedLevel = 19;
    legacySave.modes.herbivores.completedLevels[18] = { bestScore: 2850, bestAccuracy: 87, completions: 1 };
    signSaveRecord(legacySave);
    localMem.setItem(PRIMARY_SAVE_KEY, JSON.stringify(legacySave));
    localMem.setItem(BACKUP_SAVE_KEY, JSON.stringify(legacySave));
    localMem.setCalls.length = 0;

    // 1. Empty CrazyGames store + valid legacy save -> controlled one-time migration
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

    const saveMgr = new SaveManager(localMem, cgAdapter);
    const migrated = await saveMgr.initializePersistence('crazygames', cgAdapter);
    expect(migrated.source).toBe('migrated-legacy');
    expect(migrated.migratedLegacySave).toBe(true);
    expect(migrated.platformConfirmed).toBe(true);
    expect(migrated.storageStatus).toBe('crazygames-migrated');
    expect(migrated.data.highestGlobalLevelCompleted).toBe(18);
    expect(cgDataMap.has(PLATFORM_DATA_KEY)).toBe(true);
    expect(localMem.setCalls).toHaveLength(0);

    // 2. Data Module write failure -> memory-only with clear warning, ZERO LocalStorage fallback writes, never claims saved
    const failingAdapter = new CrazyGamesAdapter({
      environment: 'crazygames',
      init: async () => {},
      data: {
        getItem: () => {
          throw new Error('Platform read failure');
        },
        setItem: () => {
          throw new Error('Platform write timeout');
        },
      },
    });
    await failingAdapter.init();
    saveMgr.setPlatformDataProvider(failingAdapter);

    const failedWrite = await saveMgr.saveActive(migrated.data);
    expect(failedWrite.success).toBe(false);
    expect(failedWrite.platformConfirmed).toBe(false);
    expect(failedWrite.localSaved).toBe(false);
    expect(failedWrite.storageStatus).toBe('crazygames-error-memory-only');
    expect(failedWrite.warning).toBeTruthy();
    expect(localMem.setCalls).toHaveLength(0);

    // Failed reset reports honest failure
    const failedReset = await saveMgr.resetActive();
    expect(failedReset.success).toBe(false);
    expect(failedReset.platformConfirmed).toBe(false);
    expect(failedReset.warning).toBeTruthy();

    // 3. Successful CrazyGames reset confirms platform write AND clears legacy local keys so deleted progress cannot resurrect
    saveMgr.setPlatformDataProvider(cgAdapter);
    const okReset = await saveMgr.resetActive();
    expect(okReset.success).toBe(true);
    expect(okReset.platformConfirmed).toBe(true);
    expect(okReset.storageStatus).toBe('crazygames-confirmed');
    expect(localMem.getItem(PRIMARY_SAVE_KEY)).toBeNull();
    expect(localMem.getItem(BACKUP_SAVE_KEY)).toBeNull();

    // Reloading after reset returns clean level-1 save
    const reloaded = await saveMgr.initializePersistence('crazygames', cgAdapter);
    expect(reloaded.source).toBe('platform');
    expect(reloaded.data.highestGlobalLevelCompleted).toBe(0);
    expect(reloaded.data.unlockedWeapons).toEqual(['basic-rifle']);
  });

  it('P2-LIFECYCLE (BFS-032..036): Ordered SDK init -> loadingStart -> save load -> loadingStop, gameplayStart/Stop idempotency, mute priority & systemInfo', async () => {
    const callOrder: string[] = [];
    const listenerHolder: { fn: ((s: CrazyGamesSettings) => void) | null } = { fn: null };
    const cgDataMap = new Map<string, string>();

    const cgAdapter = new CrazyGamesAdapter({
      environment: 'crazygames',
      init: async () => {
        callOrder.push('sdk.init');
      },
      game: {
        settings: { muteAudio: true },
        loadingStart: () => callOrder.push('game.loadingStart'),
        loadingStop: () => callOrder.push('game.loadingStop'),
        gameplayStart: () => callOrder.push('game.gameplayStart'),
        gameplayStop: () => callOrder.push('game.gameplayStop'),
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
          device: { type: 'tablet' },
        }),
      },
      data: {
        getItem: async (k) => {
          callOrder.push('data.getItem');
          return cgDataMap.get(k) ?? null;
        },
        setItem: async (k, v) => {
          callOrder.push('data.setItem');
          cgDataMap.set(k, v);
        },
      },
    });

    const localMem = createMemoryStorage();
    const store = new GameStore({ storage: localMem, platform: cgAdapter });
    await store.bootstrap();

    // Verify exact mandatory lifecycle sequence: init -> loadingStart -> data load/init -> loadingStop
    expect(callOrder.indexOf('sdk.init')).toBe(0);
    expect(callOrder.indexOf('game.loadingStart')).toBe(1);
    expect(callOrder.indexOf('data.getItem')).toBeGreaterThan(callOrder.indexOf('game.loadingStart'));
    expect(callOrder.indexOf('game.loadingStop')).toBeGreaterThan(callOrder.indexOf('data.getItem'));

    // Duplicate loadingStart / loadingStop are ignored
    cgAdapter.notifyLoadingStart();
    cgAdapter.notifyLoadingStop();
    expect(callOrder.filter((c) => c === 'game.loadingStart')).toHaveLength(1);
    expect(callOrder.filter((c) => c === 'game.loadingStop')).toHaveLength(1);

    // Verify device info & strict platform mute priority
    expect(store.getSnapshot().platformDeviceType).toBe('tablet');
    expect(store.getSnapshot().platformMuteAudio).toBe(true);
    expect(store.audio.getState().effectiveMusicMuted).toBe(true);
    expect(store.audio.getState().effectiveSfxMuted).toBe(true);

    // User cannot unmute while platform muteAudio is active
    store.updateSettings({ musicMuted: false, sfxMuted: false });
    expect(store.audio.getState().effectiveMusicMuted).toBe(true);
    expect(store.audio.getState().effectiveSfxMuted).toBe(true);

    // When platform mute clears, user's own music/SFX settings restore independently
    store.updateSettings({ musicMuted: true });
    listenerHolder.fn?.({ muteAudio: false });
    expect(store.getSnapshot().platformMuteAudio).toBe(false);
    expect(store.audio.getState().effectiveMusicMuted).toBe(true);
    expect(store.audio.getState().effectiveSfxMuted).toBe(false);

    // Gameplay lifecycle idempotency: Play -> Pause -> Resume -> Navigate to menu
    store.launchLevel('herbivores', 1);
    store.startActiveLevel();
    store.togglePause(); // explicit pause emits gameplayStop
    store.togglePause(); // resume emits gameplayStart
    store.navigate('menu'); // leaving gameplay emits gameplayStop

    expect(callOrder.filter((c) => c === 'game.gameplayStart')).toHaveLength(2);
    expect(callOrder.filter((c) => c === 'game.gameplayStop')).toHaveLength(2);

    // Standalone / init-failure safety check
    const standalone = new CrazyGamesAdapter(null);
    expect(await standalone.init()).toBe('not-detected');
    expect(standalone.isCrazyGamesEnvironment()).toBe(false);
    expect(standalone.isDataModuleAvailable()).toBe(false);

    const broken = new CrazyGamesAdapter({
      environment: 'crazygames',
      init: () => Promise.reject(new Error('Network failure')),
    });
    expect(await broken.init()).toBe('failed');
    expect(broken.isCrazyGamesEnvironment()).toBe(false);
    expect(() => broken.notifyGameplayStart()).not.toThrow();

    // Audio standalone test
    const standaloneAudio = new AudioManager();
    standaloneAudio.applySettings({ musicVolume: 0.4, sfxVolume: 0.9, musicMuted: true, sfxMuted: false });
    expect(standaloneAudio.getState().effectiveMusicMuted).toBe(true);
    expect(standaloneAudio.getState().effectiveSfxMuted).toBe(false);

    store.dispose();
  });

  it('P5-VIEWPORTS (BFS-006): World-coordinate aiming & bottom rail remain mathematically exact across all 10 CrazyGames viewport sizes', () => {
    const viewports: Array<[number, number]> = [
      [907, 510],
      [1216, 684],
      [1077, 606],
      [821, 462],
      [1366, 768],
      [1920, 1080],
      [1536, 864],
      [1280, 720],
      [800, 450],
      [1080, 607],
    ];

    const worldW = DEFAULT_WORLD_CONFIG.width;
    const worldH = DEFAULT_WORLD_CONFIG.height;
    const engine = new GameplayEngine(['basic-rifle'], 'basic-rifle', DEFAULT_WORLD_CONFIG);
    engine.loadLevel(getLevelDefinition('herbivores', 1));
    engine.startPlaying();

    for (const [vpW, vpH] of viewports) {
      // Phaser Scale.FIT projection from client viewport -> logical world (1280x720)
      const scale = Math.min(vpW / worldW, vpH / worldH);
      const canvasW = worldW * scale;
      const canvasH = worldH * scale;
      const offsetX = (vpW - canvasW) / 2;
      const offsetY = (vpH - canvasH) / 2;

      const toWorld = (clientX: number, clientY: number) => ({
        x: (clientX - offsetX) / scale,
        y: (clientY - offsetY) / scale,
      });

      // Upper-left corner (10%, 15% of active canvas) must be valid upper arc
      const ul = toWorld(offsetX + canvasW * 0.1, offsetY + canvasH * 0.15);
      engine.aim.setAimWorldPoint(ul.x, ul.y);
      const aimUL = engine.aim.evaluate(engine.gun.firingOriginX, engine.gun.firingOriginY);
      expect(aimUL.isValidUpperArc).toBe(true);
      expect(aimUL.dirX).toBeLessThan(0);
      expect(aimUL.dirY).toBeLessThan(0);

      // Upper-right corner (90%, 15% of active canvas) must be valid upper arc
      const ur = toWorld(offsetX + canvasW * 0.9, offsetY + canvasH * 0.15);
      engine.aim.setAimWorldPoint(ur.x, ur.y);
      const aimUR = engine.aim.evaluate(engine.gun.firingOriginX, engine.gun.firingOriginY);
      expect(aimUR.isValidUpperArc).toBe(true);
      expect(aimUR.dirX).toBeGreaterThan(0);
      expect(aimUR.dirY).toBeLessThan(0);

      // Below-rail point (50%, 96% of active canvas) must ALWAYS be rejected across every viewport
      const below = toWorld(offsetX + canvasW * 0.5, offsetY + canvasH * 0.96);
      engine.aim.setAimWorldPoint(below.x, below.y);
      const aimBelow = engine.aim.evaluate(engine.gun.firingOriginX, engine.gun.firingOriginY);
      expect(aimBelow.isValidUpperArc).toBe(false);
    }
  });

  it('P5-REFRESH-RATES: Delta-time movement is invariant across 30Hz, 60Hz, 120Hz, and 144Hz simulation rates', () => {
    // 500ms is an exact integer frame multiple at 30Hz (15), 60Hz (30), 120Hz (60), and 144Hz (72)
    const fpsRates = [30, 60, 120, 144];
    const durationMs = 500;
    const gunPositions: number[] = [];
    const projYPositions: number[] = [];

    for (const fps of fpsRates) {
      const engine = new GameplayEngine(['basic-rifle'], 'basic-rifle', DEFAULT_WORLD_CONFIG);
      engine.loadLevel(getLevelDefinition('herbivores', 1));
      engine.startPlaying();

      const dt = 1000 / fps;
      const steps = Math.round(durationMs / dt);
      const fireStep = Math.round(steps / 2); // Fire at exact midpoint (250ms) so projectile travels 250ms

      for (let i = 0; i < steps; i++) {
        engine.step(dt, {
          moveDirection: 1,
          aimWorldX: engine.gun.x,
          aimWorldY: 100,
          fireTriggered: i === fireStep,
        });
      }

      gunPositions.push(engine.gun.x);
      const proj = engine.projectiles.getActiveProjectiles()[0];
      expect(proj).toBeDefined();
      projYPositions.push(proj.y);
    }

    // Gun final X across 30/60/120/144 Hz over identical 500ms must match to sub-pixel precision
    const minGunX = Math.min(...gunPositions);
    const maxGunX = Math.max(...gunPositions);
    expect(maxGunX - minGunX).toBeLessThan(0.01);

    // Projectile travel over identical 250ms flight across 30/60/120/144 Hz must match within 1 frame quantization
    const minProjY = Math.min(...projYPositions);
    const maxProjY = Math.max(...projYPositions);
    expect(maxProjY - minProjY).toBeLessThan(35);
  });

  it('P3-COMPLIANCE (BFS-039 & BFS-040): SDK script order, relative Vite base, no custom fullscreen, no external ads, and levels marked pending-playtest', () => {
    const rootDir = path.resolve(import.meta.dirname, '../..');
    const html = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf-8');
    const sdkIdx = html.indexOf('https://sdk.crazygames.com/crazygames-sdk-v3.js');
    const mainIdx = html.indexOf('/src/main.tsx');
    expect(sdkIdx).toBeGreaterThan(-1);
    expect(mainIdx).toBeGreaterThan(sdkIdx);

    const viteCfg = fs.readFileSync(path.join(rootDir, 'vite.config.ts'), 'utf-8');
    expect(viteCfg).toContain("base: './'");
    expect(viteCfg).toContain('publicDir: false');

    const settingsSrc = fs.readFileSync(
      path.join(rootDir, 'src/ui/screens/SettingsScreen.tsx'),
      'utf-8'
    );
    expect(settingsSrc).not.toContain('requestFullscreen');
    expect(settingsSrc).not.toContain('Toggle Fullscreen');

    const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf-8'));
    expect(pkg.name).toBe('blinkfireshot');
    expect(pkg.version).toBe('1.0.0');
    expect(pkg.dependencies.phaser).toBe('^4.3.0');

    // Every auto-generated level must remain marked pending-playtest (never falsely verified)
    for (const lvl of ALL_LEVELS) {
      expect(lvl.balanceMetadata.testStatus).toBe('pending-playtest');
    }
  });

  it('P4-REGRESSION: Representative levels (L1, L25, L50, L100) across all 5 modes run, tag targets, and complete cleanly', () => {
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

        let ticks = 0;
        while (engine.getState() === 'Playing' && ticks < 2500) {
          ticks += 1;

          if (engine.weapons.getMagazineAmmo() === 0 && !engine.weapons.getIsReloading()) {
            engine.weapons.startReload('Playing');
          }

          const activeTargets = engine.targets
            .getActiveTargets()
            .filter(
              (t) =>
                t.y < engine.gun.firingOriginY - 25 &&
                t.x > 40 &&
                t.x < DEFAULT_WORLD_CONFIG.width - 40
            );

          if (activeTargets.length > 0) {
            const target = activeTargets[0];
            engine.gun.setHorizontalPosition(target.x);
            const dist = Math.hypot(
              target.x - engine.gun.firingOriginX,
              target.y - engine.gun.firingOriginY
            );
            const flightSec = dist / engine.weapons.getCurrentWeapon().projectileSpeed;
            const aimX = Math.max(
              40,
              Math.min(DEFAULT_WORLD_CONFIG.width - 40, target.x + target.vx * flightSec)
            );
            const aimY = Math.min(
              engine.gun.firingOriginY - 20,
              Math.max(40, target.y + target.vy * flightSec)
            );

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
