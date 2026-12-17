import fs from 'fs';
import path from 'path';
import { describe, expect, it, vi } from 'vitest';
import { AudioManager } from '../audio/audio-manager';
import { DEFAULT_WORLD_CONFIG } from '../config/provisional-defaults';
import {
  APP_VERSION,
  SAVE_SCHEMA_VERSION,
  type LevelResultSummary,
  type ModeId,
  type SpawnDirection,
} from '../config/types';
import { validateConfigurations } from '../config/validator';
import { ALL_LEVELS, getLevelDefinition } from '../data/levels';
import { MODES } from '../data/modes';
import { getTargetsForMode } from '../data/targets';
import {
  BACKUP_SAVE_KEY,
  MAX_PLATFORM_DATA_BYTES,
  PLATFORM_DATA_KEY,
  PLATFORM_MIGRATION_MARKER_KEY,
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

describe('BlinkFireShot RC1 Verification & Acceptance Suite', () => {
  it('BFS-022 & BFS-025: Both consolidated worlds, 10 chapters, and 500 levels pass strict configuration validation', () => {
    expect(MODES).toHaveLength(2);
    expect(ALL_LEVELS).toHaveLength(500);
    for (const mode of MODES) {
      expect(mode.chapters).toHaveLength(5);
      expect(getTargetsForMode(mode.modeId).length).toBeGreaterThanOrEqual(16);
    }
    const validation = validateConfigurations();
    expect(validation.valid).toBe(true);
    expect(validation.errors).toEqual([]);
  });

  it('BFS-001 & BFS-002: Gun base moves horizontally along bottom rail and clamps at boundaries', () => {
    const engine = new GameplayEngine(['basic-blaster'], 'basic-blaster', DEFAULT_WORLD_CONFIG);
    engine.loadLevel(getLevelDefinition('animal-kingdom', 1));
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
    const engine = new GameplayEngine(['basic-blaster'], 'basic-blaster', DEFAULT_WORLD_CONFIG);
    engine.loadLevel(getLevelDefinition('animal-kingdom', 1));
    engine.startPlaying();

    const initialAmmo = engine.weapons.getMagazineAmmo();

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
    const dbEngine = new GameplayEngine(['basic-blaster', 'double-barrel'], 'double-barrel');
    dbEngine.loadLevel(getLevelDefinition('fruit-veggie-world', 1), 'double-barrel');
    dbEngine.startPlaying();

    const beforeMag = dbEngine.weapons.getMagazineAmmo();
    dbEngine.step(16, { moveDirection: 0, aimWorldX: 640, aimWorldY: 200, fireTriggered: true });
    expect(dbEngine.projectiles.getActiveCount()).toBe(1);
    expect(dbEngine.weapons.getMagazineAmmo()).toBe(beforeMag - 1);
    expect(dbEngine.scoring.getShotsFired()).toBe(1);

    const rsEngine = new GameplayEngine(['basic-blaster', 'rapid-shooter'], 'rapid-shooter');
    rsEngine.loadLevel(getLevelDefinition('fruit-veggie-world', 1), 'rapid-shooter');
    rsEngine.startPlaying();

    const rsMagStart = rsEngine.weapons.getMagazineAmmo();
    rsEngine.step(16, { moveDirection: 0, aimWorldX: 640, aimWorldY: 200, fireTriggered: true, fireHeld: true });
    expect(rsEngine.scoring.getShotsFired()).toBe(1);

    // Equal gameplay baseline: holding fire without new click does NOT auto-fire extra projectiles
    for (let i = 0; i < 5; i++) {
      rsEngine.step(60, { moveDirection: 0, aimWorldX: 640, aimWorldY: 200, fireHeld: true });
    }
    expect(rsEngine.scoring.getShotsFired()).toBe(1);
    rsEngine.step(16, { moveDirection: 0, aimWorldX: 640, aimWorldY: 200, fireTriggered: true });
    expect(rsEngine.scoring.getShotsFired()).toBe(2);
    expect(rsEngine.weapons.getMagazineAmmo()).toBe(rsMagStart - 2);
  });

  it('BFS-009 & BFS-010: One projectile registers at most one target hit and duplicate callbacks cannot double-score', () => {
    const engine = new GameplayEngine(['basic-blaster'], 'basic-blaster');
    engine.loadLevel(getLevelDefinition('animal-kingdom', 1));
    engine.startPlaying();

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
    const engine = new GameplayEngine(['basic-blaster'], 'basic-blaster');
    engine.loadLevel(getLevelDefinition('animal-kingdom', 155));
    engine.startPlaying();

    const dirs: SpawnDirection[] = [
      'top', 'bottom', 'left', 'right', 'top-left', 'top-right', 'bottom-left', 'bottom-right',
    ];
    for (const d of dirs) {
      const t = engine.targets.spawnTarget('wolf', d, 1, 0.5);
      expect(t).not.toBeNull();
    }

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
    const engine = new GameplayEngine(['basic-blaster'], 'basic-blaster');
    const lvl = getLevelDefinition('fruit-veggie-world', 101);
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

  it('BFS-015 & BFS-016: Locked weapons cannot be selected and achievement weapons unlock via Sharp Shooter', () => {
    const engine = new GameplayEngine(
      ['basic-blaster', 'double-barrel', 'rapid-shooter', 'precision-blaster'],
      'basic-blaster'
    );
    expect(engine.weapons.selectWeapon('elite-blaster')).toBe(false);
    expect(engine.weapons.selectWeapon('advanced-blaster')).toBe(false);
    expect(engine.weapons.getCurrentWeaponId()).toBe('basic-blaster');

    const prog = new ProgressionManager();
    let save = createFreshSaveData();
    let lastOutcome = null as ReturnType<ProgressionManager['applyLevelResult']> | null;
    for (let lvl = 1; lvl <= 25; lvl++) {
      const res: LevelResultSummary = {
        levelId: `animal-kingdom-${String(lvl).padStart(3, '0')}`,
        modeId: 'animal-kingdom',
        levelNumber: lvl,
        chapterNumber: 1,
        chapterName: 'Green Forest',
        chapterLevelNumber: lvl,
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
        shotsFired: 11,
        individualShotHits: 10,
        misses: 1,
        accuracyPercent: 90.9,
        bestStreak: 6,
        grenadesUsed: 0,
        targetsAffectedByGrenades: 0,
        weaponUsed: 'basic-blaster',
        grenadeRewardEarned: 1,
        newlyUnlockedWeapons: [],
        newlyUnlockedAchievements: [],
        isNewPersonalBest: true,
        previousBestScore: 0,
      };
      lastOutcome = prog.applyLevelResult(save, res);
      save = lastOutcome.updatedSave;
    }

    expect(save.unlockedWeapons).toContain('advanced-blaster');
    expect(lastOutcome?.enrichedResult.newlyUnlockedWeapons).toContain('advanced-blaster');
    expect(save.unlockedWeapons).not.toContain('elite-blaster');
  });

  it('BFS-018..021 & BFS-027: Grenade radius isolation, non-negative inventory, and accuracy separation', () => {
    const engine = new GameplayEngine(['basic-blaster'], 'basic-blaster');
    engine.loadLevel(getLevelDefinition('fruit-veggie-world', 1));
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
    const engine = new GameplayEngine(['basic-blaster'], 'basic-blaster');
    engine.loadLevel(getLevelDefinition('animal-kingdom', 105));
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

  // =========================================================================
  // RC1 PRIORITY P0 — PERSISTENCE HARDENING (ALL 12 REQUIRED SCENARIOS)
  // =========================================================================

  it('RC1-P0-1, 2, 9 & 12: Empty platform save, valid platform save precedence, zero LocalStorage writes, and refresh persistence', async () => {
    const localMem = createMemoryStorage();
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

    // 1. EMPTY platform save with no legacy data -> initializes fresh save in Data Module, 0 LocalStorage writes
    const mgr1 = new SaveManager(localMem, cgAdapter);
    const emptyRes = await mgr1.initializePersistence('crazygames', cgAdapter);
    expect(emptyRes.platformSaveState).toBe('VALID');
    expect(emptyRes.source).toBe('fresh');
    expect(emptyRes.platformApiAccepted).toBe(true);
    expect(emptyRes.syncStatus).toBe('accepted-local-api');
    expect(localMem.setCalls).toHaveLength(0);
    expect(cgDataMap.has(PLATFORM_DATA_KEY)).toBe(true);
    expect(cgDataMap.get(PLATFORM_MIGRATION_MARKER_KEY)).toBe('1');

    // Save updated progress & simulate full browser refresh (brand new SaveManager instance)
    emptyRes.data.highestGlobalLevelCompleted = 22;
    emptyRes.data.selectedWeapon = 'double-barrel';
    emptyRes.data.modes['fruit-veggie-world'].highestUnlockedLevel = 23;
    emptyRes.data.modes['fruit-veggie-world'].completedLevels[22] = { bestScore: 3400, bestAccuracy: 94, completions: 1 };

    const writeRes = await mgr1.saveActive(emptyRes.data);
    expect(writeRes.success).toBe(true);
    expect(writeRes.platformApiAccepted).toBe(true);
    expect(writeRes.syncStatus).toBe('accepted-local-api'); // Never claims unverified cloud sync!
    expect(writeRes.localSaved).toBe(false);
    expect(localMem.setCalls).toHaveLength(0);

    // Seed stale LocalStorage with conflicting L90 progress to verify platform precedence
    const staleLocal = createFreshSaveData();
    staleLocal.highestGlobalLevelCompleted = 90;
    staleLocal.modes['animal-kingdom'].highestUnlockedLevel = 91;
    staleLocal.modes['animal-kingdom'].completedLevels[90] = { bestScore: 9999, bestAccuracy: 99, completions: 1 };
    signSaveRecord(staleLocal);
    localMem.setItem(PRIMARY_SAVE_KEY, JSON.stringify(staleLocal));
    localMem.setCalls.length = 0;

    // 2, 9 & 12. Browser refresh -> loads VALID authoritative platform save, ignores stale LocalStorage
    const mgrAfterRefresh = new SaveManager(localMem, cgAdapter);
    const reloaded = await mgrAfterRefresh.initializePersistence('crazygames', cgAdapter);
    expect(reloaded.platformSaveState).toBe('VALID');
    expect(reloaded.source).toBe('platform');
    expect(reloaded.data.highestGlobalLevelCompleted).toBe(22);
    expect(reloaded.data.selectedWeapon).toBe('double-barrel');
    expect(reloaded.data.modes['fruit-veggie-world'].completedLevels[22]?.bestScore).toBe(3400);
    expect(reloaded.data.modes['animal-kingdom'].completedLevels[90]).toBeUndefined();
    expect(localMem.setCalls).toHaveLength(0);
  });

  it('RC1-P0-3 & 11: Corrupt platform save is preserved untouched, blocks routine overwrite & stale migration, logs diagnostics, and supports explicit recovery', async () => {
    const localMem = createMemoryStorage();
    const cgDataMap = new Map<string, string>();

    // Seed valid legacy local save AND a corrupt non-empty platform record
    const legacy = createFreshSaveData();
    legacy.highestGlobalLevelCompleted = 40;
    signSaveRecord(legacy);
    localMem.setItem(PRIMARY_SAVE_KEY, JSON.stringify(legacy));
    localMem.setCalls.length = 0;

    const corruptPayload = '{"schemaVersion":1,"selectedWeapon":"basic-rifle","checksum":"BAD_CHECKSUM"}';
    cgDataMap.set(PLATFORM_DATA_KEY, corruptPayload);

    const setItemSpy = vi.fn((k: string, v: string) => {
      cgDataMap.set(k, v);
    });

    const cgAdapter = new CrazyGamesAdapter({
      environment: 'crazygames',
      init: async () => {},
      data: {
        getItem: (k) => cgDataMap.get(k) ?? null,
        setItem: setItemSpy,
      },
    });
    await cgAdapter.init();

    const mgr = new SaveManager(localMem, cgAdapter);
    const outcome = await mgr.initializePersistence('crazygames', cgAdapter);

    // Must classify explicitly as CORRUPT — NOT EMPTY!
    expect(outcome.platformSaveState).toBe('CORRUPT');
    expect(outcome.corruptPlatformSaveDetected).toBe(true);
    expect(outcome.storageStatus).toBe('crazygames-corrupt-protected');
    expect(outcome.syncStatus).toBe('sync-status-unknown');
    expect(outcome.platformApiAccepted).toBe(false);
    expect(outcome.migratedLegacySave).toBe(false);

    // Original corrupt platform record MUST remain completely untouched (0 platform setItem calls, 0 LocalStorage writes)
    expect(setItemSpy).not.toHaveBeenCalled();
    expect(cgDataMap.get(PLATFORM_DATA_KEY)).toBe(corruptPayload);
    expect(mgr.getPreservedCorruptPlatformRecord()).toBe(corruptPayload);
    expect(localMem.setCalls).toHaveLength(0);

    // Diagnostics recorded the corrupt event
    expect(mgr.getDiagnostics().some((d) => d.code === 'PLATFORM_SAVE_CORRUPT')).toBe(true);

    // Routine saveActive() MUST be blocked to prevent silently overwriting the damaged record
    const blockedWrite = await mgr.saveActive(outcome.data);
    expect(blockedWrite.success).toBe(false);
    expect(blockedWrite.storageStatus).toBe('crazygames-corrupt-protected');
    expect(setItemSpy).not.toHaveBeenCalled();
    expect(cgDataMap.get(PLATFORM_DATA_KEY)).toBe(corruptPayload);

    // Explicit Recovery Option A: retry-read succeeds if underlying platform data is later valid
    const validRecord = createFreshSaveData();
    validRecord.highestGlobalLevelCompleted = 17;
    signSaveRecord(validRecord);
    cgDataMap.set(PLATFORM_DATA_KEY, JSON.stringify(validRecord));
    const retryRes = await mgr.recoverCorruptPlatformSave('retry-read');
    expect(retryRes.platformSaveState).toBe('VALID');
    expect(retryRes.corruptPlatformSaveDetected).toBe(false);
    expect(retryRes.data.highestGlobalLevelCompleted).toBe(17);

    // Explicit Recovery Option B: start-fresh replaces damaged record when user explicitly confirms
    cgDataMap.set(PLATFORM_DATA_KEY, '{truncated_json!!!');
    const corruptAgain = await mgr.initializePersistence('crazygames', cgAdapter);
    expect(corruptAgain.platformSaveState).toBe('CORRUPT');

    const freshRes = await mgr.recoverCorruptPlatformSave('start-fresh');
    expect(freshRes.platformSaveState).toBe('VALID');
    expect(freshRes.corruptPlatformSaveDetected).toBe(false);
    expect(freshRes.platformApiAccepted).toBe(true);
    expect(mgr.getDiagnostics().some((d) => d.code === 'PLATFORM_CORRUPT_RECOVERED')).toBe(true);

    // Subsequent saves now succeed cleanly
    const postRecoveryWrite = await mgr.saveActive(freshRes.data);
    expect(postRecoveryWrite.success).toBe(true);
    expect(postRecoveryWrite.syncStatus).toBe('accepted-local-api');
  });

  it('RC1-P0-4, 5 & 6: Unavailable Data Module, failed read, failed write, and 1 MB storage limit keep session functional without LocalStorage fallback', async () => {
    const localMem = createMemoryStorage();

    // 4. UNAVAILABLE Data Module
    const noDataAdapter = new CrazyGamesAdapter({
      environment: 'crazygames',
      init: async () => {},
    });
    await noDataAdapter.init();
    const mgr = new SaveManager(localMem, noDataAdapter);
    const unavailRes = await mgr.initializePersistence('crazygames', noDataAdapter);
    expect(unavailRes.platformSaveState).toBe('UNAVAILABLE');
    expect(unavailRes.syncStatus).toBe('sync-status-unknown');
    expect(unavailRes.platformApiAccepted).toBe(false);
    expect(localMem.setCalls).toHaveLength(0);

    // 5. ERROR on platform read
    const readFailAdapter = new CrazyGamesAdapter({
      environment: 'crazygames',
      init: async () => {},
      data: {
        getItem: () => {
          throw new Error('Data Module read interrupted');
        },
        setItem: () => {},
      },
    });
    await readFailAdapter.init();
    const readErrRes = await mgr.initializePersistence('crazygames', readFailAdapter);
    expect(readErrRes.platformSaveState).toBe('ERROR');
    expect(readErrRes.syncStatus).toBe('sync-status-unknown');
    expect(readErrRes.platformApiAccepted).toBe(false);
    expect(localMem.setCalls).toHaveLength(0);

    // 6. Failed platform write -> honest save-failed, ZERO LocalStorage fallback
    const writeFailAdapter = new CrazyGamesAdapter({
      environment: 'crazygames',
      init: async () => {},
      data: {
        getItem: () => null,
        setItem: () => {
          throw new Error('Storage quota or API failure');
        },
      },
    });
    await writeFailAdapter.init();
    mgr.setPlatformDataProvider(writeFailAdapter);
    const writeFailRes = await mgr.saveActive(readErrRes.data);
    expect(writeFailRes.success).toBe(false);
    expect(writeFailRes.platformApiAccepted).toBe(false);
    expect(writeFailRes.syncStatus).toBe('save-failed');
    expect(writeFailRes.localSaved).toBe(false);
    expect(localMem.setCalls).toHaveLength(0);

    // Enforce 1 MB CrazyGames Data Module constraint
    const okAdapter = new CrazyGamesAdapter({
      environment: 'crazygames',
      init: async () => {},
      data: {
        getItem: () => null,
        setItem: () => {},
      },
    });
    await okAdapter.init();
    await mgr.initializePersistence('crazygames', okAdapter);
    const oversized = createFreshSaveData();
    // Attach >1 MB string into savedAt to simulate oversized payload safely
    oversized.savedAt = 'X'.repeat(MAX_PLATFORM_DATA_BYTES + 100);
    // Bypass timestamp stamping in signSave by inspecting via saveActive with huge custom achievement note
    (oversized.achievements as Record<string, { unlocked: boolean; progress: number; unlockedAt?: string }>)['first-hit'] = {
      unlocked: true,
      progress: 1,
      unlockedAt: 'A'.repeat(MAX_PLATFORM_DATA_BYTES + 50),
    };
    const sizeErr = await mgr.saveActive(oversized);
    expect(sizeErr.success).toBe(false);
    expect(sizeErr.syncStatus).toBe('save-failed');
    expect(sizeErr.payloadBytes).toBeGreaterThan(MAX_PLATFORM_DATA_BYTES);
    expect(mgr.getDiagnostics().some((d) => d.code === 'PLATFORM_SIZE_LIMIT_EXCEEDED')).toBe(true);
  });

  it('RC1-P0-7, 8 & 10: One-time legacy migration, failed migration preserves legacy data, repeated migration prevention, and authoritative reset', async () => {
    const localMem = createMemoryStorage();
    const cgDataMap = new Map<string, string>();

    const legacy = createFreshSaveData();
    legacy.highestGlobalLevelCompleted = 19;
    legacy.selectedWeapon = 'double-barrel';
    legacy.modes['animal-kingdom'].highestUnlockedLevel = 20;
    legacy.modes['animal-kingdom'].completedLevels[19] = { bestScore: 3150, bestAccuracy: 89, completions: 1 };
    signSaveRecord(legacy);
    const legacySerialized = JSON.stringify(legacy);
    localMem.setItem(PRIMARY_SAVE_KEY, legacySerialized);
    localMem.setCalls.length = 0;

    // 7a. Failed migration MUST NOT destroy legacy local data
    const failingMigAdapter = new CrazyGamesAdapter({
      environment: 'crazygames',
      init: async () => {},
      data: {
        getItem: () => null,
        setItem: () => {
          throw new Error('Migration write failed');
        },
      },
    });
    await failingMigAdapter.init();
    const mgr = new SaveManager(localMem, failingMigAdapter);
    const failedMig = await mgr.initializePersistence('crazygames', failingMigAdapter);
    expect(failedMig.migratedLegacySave).toBe(false);
    expect(failedMig.syncStatus).toBe('save-failed');
    expect(localMem.getItem(PRIMARY_SAVE_KEY)).toBe(legacySerialized);

    // 7b. Successful one-time migration writes once and sets migration marker
    const okAdapter = new CrazyGamesAdapter({
      environment: 'crazygames',
      init: async () => {},
      data: {
        getItem: (k) => cgDataMap.get(k) ?? null,
        setItem: (k, v) => {
          cgDataMap.set(k, v);
        },
      },
    });
    await okAdapter.init();
    const migrated = await mgr.initializePersistence('crazygames', okAdapter);
    expect(migrated.migratedLegacySave).toBe(true);
    expect(migrated.source).toBe('migrated-legacy');
    expect(migrated.data.highestGlobalLevelCompleted).toBe(19);
    expect(cgDataMap.get(PLATFORM_MIGRATION_MARKER_KEY)).toBe('1');

    // 8. Repeated migration prevention: even if platform save key is deleted while marker remains, stale local NEVER re-migrates
    cgDataMap.delete(PLATFORM_DATA_KEY);
    const mgr2 = new SaveManager(localMem, okAdapter);
    const secondBoot = await mgr2.initializePersistence('crazygames', okAdapter);
    expect(secondBoot.migratedLegacySave).toBe(false);
    expect(secondBoot.data.highestGlobalLevelCompleted).toBe(0);

    // 10. Authoritative Reset All Progress: clears legacy keys, confirms Data Module write, and handles failed reset honestly
    const resetFailMgr = new SaveManager(localMem, failingMigAdapter);
    await resetFailMgr.initializePersistence('crazygames', failingMigAdapter);
    const failedReset = await resetFailMgr.resetActive();
    expect(failedReset.success).toBe(false);
    expect(failedReset.syncStatus).toBe('save-failed');

    const okReset = await mgr2.resetActive();
    expect(okReset.success).toBe(true);
    expect(okReset.platformApiAccepted).toBe(true);
    expect(localMem.getItem(PRIMARY_SAVE_KEY)).toBeNull();
    expect(localMem.getItem(BACKUP_SAVE_KEY)).toBeNull();
  });

  it('RC1-P0-STANDALONE & DEBOUNCING: Standalone backup recovery, v0 migration, and GameStore settings debounce vs checkpoint flush', async () => {
    const storage = createMemoryStorage();
    const mgr = new SaveManager(storage);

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
    expect(migrated.data.schemaVersion).toBe(SAVE_SCHEMA_VERSION);
    expect(migrated.data.highestGlobalLevelCompleted).toBe(14);

    await mgr.saveActive(migrated.data);
    migrated.data.lifetimeStats.totalScore = 9999;
    await mgr.saveActive(migrated.data);

    storage.setItem(PRIMARY_SAVE_KEY, '{corrupted_json!!!');
    const recovered = mgr.load();
    expect(recovered.recoveredFromBackup).toBe(true);
    expect(recovered.source).toBe('backup');
    expect(recovered.data.highestGlobalLevelCompleted).toBe(14);
    expect(storage.getItem(BACKUP_SAVE_KEY)).not.toBeNull();

    // Debouncing test on GameStore in CrazyGames mode: 5 rapid slider drags -> 1 flushed write!
    const cgDataMap = new Map<string, string>();
    const setItemSpy = vi.fn((k: string, v: string) => {
      cgDataMap.set(k, v);
    });
    const cgAdapter = new CrazyGamesAdapter({
      environment: 'crazygames',
      init: async () => {},
      data: {
        getItem: (k) => cgDataMap.get(k) ?? null,
        setItem: setItemSpy,
      },
    });
    const store = new GameStore({
      storage: createMemoryStorage(),
      platform: cgAdapter,
      settingsSaveDebounceMs: 250,
    });
    await store.bootstrap();
    setItemSpy.mockClear();

    store.updateSettings({ musicVolume: 0.2 });
    store.updateSettings({ musicVolume: 0.4 });
    store.updateSettings({ musicVolume: 0.6 });
    store.updateSettings({ musicVolume: 0.8 });
    store.updateSettings({ musicVolume: 0.9 });

    // Before debounce expires, zero writes have fired
    expect(setItemSpy).toHaveBeenCalledTimes(0);
    // Explicit flush writes exactly once with the final value 0.9
    await store.flushPendingSave();
    expect(setItemSpy).toHaveBeenCalledTimes(1);
    expect(JSON.parse(cgDataMap.get(PLATFORM_DATA_KEY)!).settings.musicVolume).toBe(0.9);
    store.dispose();
  });

  // =========================================================================
  // RC1 PRIORITY P0/P1 — SDK TIMEOUT, DUPLICATE INIT, LIFECYCLE & AUDIO
  // =========================================================================

  it('RC1-P0-SDK-INIT: Handles slow valid init, deduplicates concurrent init(), handles timeout safely without hanging, and supports disabled/unavailable SDK', async () => {
    // 1. Slow valid init + duplicate concurrent init() prevention
    const slowInitSpy = vi.fn(
      () => new Promise<void>((resolve) => setTimeout(resolve, 120))
    );
    const slowAdapter = new CrazyGamesAdapter(
      {
        environment: 'crazygames',
        init: slowInitSpy,
        data: { getItem: () => null, setItem: () => {} },
      },
      { initTimeoutMs: 500 }
    );

    const [s1, s2] = await Promise.all([slowAdapter.init(), slowAdapter.init()]);
    expect(s1).toBe('ready');
    expect(s2).toBe('ready');
    expect(slowInitSpy).toHaveBeenCalledTimes(1); // Duplicate init prevented!

    // 2. Truly unresponsive SDK times out cleanly and preserves standalone playability
    const hangingAdapter = new CrazyGamesAdapter(
      {
        environment: 'crazygames',
        init: () => new Promise<void>(() => {}), // never resolves
      },
      { initTimeoutMs: 60 }
    );
    const timedOutState = await hangingAdapter.init();
    expect(timedOutState).toBe('timed-out');
    expect(hangingAdapter.environment).toBe('standalone');
    expect(hangingAdapter.isCrazyGamesEnvironment()).toBe(false);
    expect(hangingAdapter.initError).toContain('timed out');

    // 3. Disabled SDK environment resolves as unavailable -> standalone
    const disabledAdapter = new CrazyGamesAdapter({
      environment: 'disabled',
      init: async () => {},
    });
    expect(await disabledAdapter.init()).toBe('unavailable');
    expect(disabledAdapter.isCrazyGamesEnvironment()).toBe(false);

    // 4. Missing SDK -> not-detected -> standalone
    const missingAdapter = new CrazyGamesAdapter(null);
    expect(await missingAdapter.init()).toBe('not-detected');
    expect(missingAdapter.isCrazyGamesEnvironment()).toBe(false);
  });

  it('RC1-P1-LIFECYCLE & AUDIO (BFS-032..036): Ordered loading lifecycle, gameplayStart/Stop idempotency, platform mute priority, user restore, and device systemInfo', async () => {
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

    const store = new GameStore({
      storage: createMemoryStorage(),
      platform: cgAdapter,
      settingsSaveDebounceMs: 0,
    });
    // Concurrent duplicate bootstrap calls execute once cleanly
    await Promise.all([store.bootstrap(), store.bootstrap()]);

    expect(callOrder.indexOf('sdk.init')).toBe(0);
    expect(callOrder.indexOf('game.loadingStart')).toBe(1);
    expect(callOrder.indexOf('data.getItem')).toBeGreaterThan(callOrder.indexOf('game.loadingStart'));
    expect(callOrder.indexOf('game.loadingStop')).toBeGreaterThan(callOrder.indexOf('data.getItem'));

    cgAdapter.notifyLoadingStart();
    cgAdapter.notifyLoadingStop();
    expect(callOrder.filter((c) => c === 'game.loadingStart')).toHaveLength(1);
    expect(callOrder.filter((c) => c === 'game.loadingStop')).toHaveLength(1);

    // Device info & strict platform mute priority
    expect(store.getSnapshot().platformDeviceType).toBe('tablet');
    expect(store.getSnapshot().platformMuteAudio).toBe(true);
    expect(store.audio.getState().effectiveMusicMuted).toBe(true);
    expect(store.audio.getState().effectiveSfxMuted).toBe(true);

    // User cannot bypass platform mute
    store.updateSettings({ musicMuted: false, sfxMuted: false });
    expect(store.audio.getState().effectiveMusicMuted).toBe(true);
    expect(store.audio.getState().effectiveSfxMuted).toBe(true);

    // Separate Music/SFX preferences restored when platform mute clears
    store.updateSettings({ musicMuted: true });
    listenerHolder.fn?.({ muteAudio: false });
    expect(store.getSnapshot().platformMuteAudio).toBe(false);
    expect(store.audio.getState().effectiveMusicMuted).toBe(true);
    expect(store.audio.getState().effectiveSfxMuted).toBe(false);

    // Gameplay lifecycle idempotency: Play -> Pause -> Resume -> Exit
    store.launchLevel('animal-kingdom', 1);
    store.startActiveLevel();
    store.togglePause();
    store.togglePause();
    store.navigate('menu');

    expect(callOrder.filter((c) => c === 'game.gameplayStart')).toHaveLength(2);
    expect(callOrder.filter((c) => c === 'game.gameplayStop')).toHaveLength(2);

    const standaloneAudio = new AudioManager();
    standaloneAudio.applySettings({ musicVolume: 0.4, sfxVolume: 0.9, musicMuted: true, sfxMuted: false });
    expect(standaloneAudio.getState().effectiveMusicMuted).toBe(true);
    expect(standaloneAudio.getState().effectiveSfxMuted).toBe(false);

    store.dispose();
  });

  // =========================================================================
  // RC1 PRIORITY P1 — RESPONSIVE VIEWPORTS, REFRESH RATES & COMPLIANCE
  // =========================================================================

  it('RC1-P1-VIEWPORTS (BFS-006): World-coordinate aiming & bottom rail remain mathematically exact across all target viewports', () => {
    const viewports: Array<[number, number]> = [
      [1920, 1080],
      [1536, 864],
      [1366, 768],
      [1280, 720],
      [1216, 684],
      [1080, 607],
      [1077, 606],
      [907, 510],
      [821, 462],
      [800, 450],
    ];

    const worldW = DEFAULT_WORLD_CONFIG.width;
    const worldH = DEFAULT_WORLD_CONFIG.height;
    const engine = new GameplayEngine(['basic-blaster'], 'basic-blaster', DEFAULT_WORLD_CONFIG);
    engine.loadLevel(getLevelDefinition('animal-kingdom', 1));
    engine.startPlaying();

    for (const [vpW, vpH] of viewports) {
      const scale = Math.min(vpW / worldW, vpH / worldH);
      const canvasW = worldW * scale;
      const canvasH = worldH * scale;
      const offsetX = (vpW - canvasW) / 2;
      const offsetY = (vpH - canvasH) / 2;

      const toWorld = (clientX: number, clientY: number) => ({
        x: (clientX - offsetX) / scale,
        y: (clientY - offsetY) / scale,
      });

      const ul = toWorld(offsetX + canvasW * 0.1, offsetY + canvasH * 0.15);
      engine.aim.setAimWorldPoint(ul.x, ul.y);
      const aimUL = engine.aim.evaluate(engine.gun.firingOriginX, engine.gun.firingOriginY);
      expect(aimUL.isValidUpperArc).toBe(true);
      expect(aimUL.dirX).toBeLessThan(0);
      expect(aimUL.dirY).toBeLessThan(0);

      const ur = toWorld(offsetX + canvasW * 0.9, offsetY + canvasH * 0.15);
      engine.aim.setAimWorldPoint(ur.x, ur.y);
      const aimUR = engine.aim.evaluate(engine.gun.firingOriginX, engine.gun.firingOriginY);
      expect(aimUR.isValidUpperArc).toBe(true);
      expect(aimUR.dirX).toBeGreaterThan(0);
      expect(aimUR.dirY).toBeLessThan(0);

      const below = toWorld(offsetX + canvasW * 0.5, offsetY + canvasH * 0.96);
      engine.aim.setAimWorldPoint(below.x, below.y);
      const aimBelow = engine.aim.evaluate(engine.gun.firingOriginX, engine.gun.firingOriginY);
      expect(aimBelow.isValidUpperArc).toBe(false);
    }
  });

  it('RC1-P1-REFRESH-RATES: Delta-time movement is invariant across 30Hz, 60Hz, 120Hz, and 144Hz simulation rates', () => {
    const fpsRates = [30, 60, 120, 144];
    const durationMs = 500;
    const gunPositions: number[] = [];
    const projYPositions: number[] = [];

    for (const fps of fpsRates) {
      const engine = new GameplayEngine(['basic-blaster'], 'basic-blaster', DEFAULT_WORLD_CONFIG);
      engine.loadLevel(getLevelDefinition('animal-kingdom', 1));
      engine.startPlaying();

      const dt = 1000 / fps;
      const steps = Math.round(durationMs / dt);
      const fireStep = Math.round(steps / 2);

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

    expect(Math.max(...gunPositions) - Math.min(...gunPositions)).toBeLessThan(0.01);
    expect(Math.max(...projYPositions) - Math.min(...projYPositions)).toBeLessThan(35);
  });

  it('RC1-P2-COMPLIANCE (BFS-039 & BFS-040): SDK script order, relative Vite base, no custom fullscreen, clean metadata/env, and levels marked pending-playtest', () => {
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

    const envExample = fs.readFileSync(path.join(rootDir, '.env.example'), 'utf-8');
    expect(envExample).not.toContain('GEMINI_API_KEY');

    const readme = fs.readFileSync(path.join(rootDir, 'README.md'), 'utf-8');
    expect(readme).toContain('Progress Save');

    const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf-8'));
    const pkgLock = JSON.parse(fs.readFileSync(path.join(rootDir, 'package-lock.json'), 'utf-8'));
    expect(pkg.name).toBe('blinkfireshot');
    expect(pkg.version).toBe(APP_VERSION);
    expect(pkgLock.version).toBe(APP_VERSION);
    expect(pkgLock.packages[''].version).toBe(APP_VERSION);
    expect(pkg.dependencies.phaser).toBe('^4.3.0');

    for (const lvl of ALL_LEVELS) {
      expect(lvl.balanceMetadata.testStatus).toBe('pending-playtest');
    }
  });

  it('RC1-P1-REGRESSION: Representative levels across all 10 chapters in both modes run, tag targets, and complete cleanly', () => {
    const modes: ModeId[] = ['animal-kingdom', 'fruit-veggie-world'];
    const sampleLevels = [1, 51, 101, 151, 201, 250];

    for (const modeId of modes) {
      for (const lvlNum of sampleLevels) {
        let endedSummary: LevelResultSummary | null = null;
        const engine = new GameplayEngine(
          [
            'basic-blaster',
            'double-barrel',
            'rapid-shooter',
            'precision-blaster',
            'advanced-blaster',
            'elite-blaster',
          ],
          'basic-blaster',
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

  // =========================================================================
  // v1.0 PRC — FINAL HARDENING TESTS (SECTIONS 3.1, 3.3, 4, 5, 6.3, 8)
  // =========================================================================

  it('PRC-P0-3.1: Migration-marker write failures are logged & reported cleanly without losing primary save or breaking restart recovery', async () => {
    const localMem = createMemoryStorage();
    const cgDataMap = new Map<string, string>();

    const legacy = createFreshSaveData();
    legacy.highestGlobalLevelCompleted = 12;
    legacy.selectedWeapon = 'double-barrel';
    legacy.modes['animal-kingdom'].highestUnlockedLevel = 13;
    legacy.modes['animal-kingdom'].completedLevels[12] = { bestScore: 2200, bestAccuracy: 88, completions: 1 };
    signSaveRecord(legacy);
    localMem.setItem(PRIMARY_SAVE_KEY, JSON.stringify(legacy));
    localMem.setCalls.length = 0;

    // Platform adapter where primary save writes succeed, but migration-marker writes fail
    const markerFailAdapter = new CrazyGamesAdapter({
      environment: 'crazygames',
      init: async () => {},
      data: {
        getItem: (k) => cgDataMap.get(k) ?? null,
        setItem: (k, v) => {
          if (k === PLATFORM_MIGRATION_MARKER_KEY) {
            throw new Error('Marker write quota/transient failure');
          }
          cgDataMap.set(k, v);
        },
      },
    });
    await markerFailAdapter.init();

    // 1. Legacy migration succeeds for primary save while logging & warning on marker write failure
    const mgr = new SaveManager(localMem, markerFailAdapter);
    const migRes = await mgr.initializePersistence('crazygames', markerFailAdapter);
    expect(migRes.platformSaveState).toBe('VALID');
    expect(migRes.migratedLegacySave).toBe(true);
    expect(migRes.platformApiAccepted).toBe(true);
    expect(migRes.warning).toContain('migration marker');
    expect(mgr.getDiagnostics().some((d) => d.code === 'PLATFORM_MIGRATION_MARKER_FAILED')).toBe(true);

    // 2. Restart mid-operation / reload: because primary save is now VALID, restart loads platform save cleanly without re-migrating
    const mgrAfterRestart = new SaveManager(localMem, markerFailAdapter);
    const reloadRes = await mgrAfterRestart.initializePersistence('crazygames', markerFailAdapter);
    expect(reloadRes.platformSaveState).toBe('VALID');
    expect(reloadRes.source).toBe('platform');
    expect(reloadRes.migratedLegacySave).toBe(false);
    expect(reloadRes.data.highestGlobalLevelCompleted).toBe(12);
    expect(localMem.setCalls).toHaveLength(0);

    // 3. Corrupt recovery start-fresh + resetActive both log marker write failure while keeping primary write valid
    cgDataMap.set(PLATFORM_DATA_KEY, '{corrupt_record');
    const corruptCheck = await mgrAfterRestart.initializePersistence('crazygames', markerFailAdapter);
    expect(corruptCheck.platformSaveState).toBe('CORRUPT');

    const recovered = await mgrAfterRestart.recoverCorruptPlatformSave('start-fresh');
    expect(recovered.platformSaveState).toBe('VALID');
    expect(recovered.platformApiAccepted).toBe(true);
    expect(recovered.warning).toContain('migration marker');
    expect(
      mgrAfterRestart.getDiagnostics().some((d) => d.code === 'PLATFORM_MIGRATION_MARKER_FAILED')
    ).toBe(true);

    const resetOutcome = await mgrAfterRestart.resetActive();
    expect(resetOutcome.success).toBe(true);
    expect(resetOutcome.platformApiAccepted).toBe(true);
    expect(resetOutcome.warning).toContain('migration marker');
  });

  it('PRC-P0-3.3: All 7 SDK initialization scenarios including late resolution & late rejection after timeout', async () => {
    // 1. Immediate initialization
    const immInit = vi.fn(() => {});
    const immAdapter = new CrazyGamesAdapter({
      environment: 'crazygames',
      init: immInit,
      game: { settings: { muteAudio: false } },
    });
    expect(await immAdapter.init()).toBe('ready');
    expect(immAdapter.isCrazyGamesEnvironment()).toBe(true);
    expect(immInit).toHaveBeenCalledTimes(1);

    // 2. Slow initialization (within timeout ceiling)
    const slowAdapter = new CrazyGamesAdapter(
      {
        environment: 'crazygames',
        init: () => new Promise<void>((resolve) => setTimeout(resolve, 60)),
      },
      { initTimeoutMs: 300 }
    );
    expect(await slowAdapter.init()).toBe('ready');

    // 3. Initialization timeout (never resolves)
    const timeoutAdapter = new CrazyGamesAdapter(
      {
        environment: 'crazygames',
        init: () => new Promise<void>(() => {}),
      },
      { initTimeoutMs: 55 }
    );
    expect(await timeoutAdapter.init()).toBe('timed-out');
    expect(timeoutAdapter.environment).toBe('standalone');

    // 4. Initialization failure (rejects with error)
    const failAdapter = new CrazyGamesAdapter({
      environment: 'crazygames',
      init: async () => {
        throw new Error('SDK bootstrap failed');
      },
    });
    expect(await failAdapter.init()).toBe('failed');
    expect(failAdapter.environment).toBe('standalone');
    expect(failAdapter.isCrazyGamesEnvironment()).toBe(false);
    expect(failAdapter.initError).toContain('SDK bootstrap failed');

    // 5a. Late resolution AFTER timeout MUST NOT mutate state, attach listeners, or trigger mute callbacks
    let resolveLate!: () => void;
    const lateAddSettingsListener = vi.fn();
    const lateMuteCallback = vi.fn();
    const lateLoadingStart = vi.fn();
    const lateGameplayStart = vi.fn();

    const lateResolveAdapter = new CrazyGamesAdapter(
      {
        environment: 'crazygames',
        init: () =>
          new Promise<void>((resolve) => {
            resolveLate = resolve;
          }),
        game: {
          settings: { muteAudio: true },
          addSettingsChangeListener: lateAddSettingsListener,
          loadingStart: lateLoadingStart,
          gameplayStart: lateGameplayStart,
        },
      },
      { initTimeoutMs: 55 }
    );
    lateResolveAdapter.setMuteListener(lateMuteCallback);

    const lateTimeoutState = await lateResolveAdapter.init();
    expect(lateTimeoutState).toBe('timed-out');
    expect(lateResolveAdapter.environment).toBe('standalone');

    // Now resolve the SDK late AFTER timeout has already settled!
    resolveLate();
    await new Promise((r) => setTimeout(r, 30));

    expect(lateResolveAdapter.state).toBe('timed-out');
    expect(lateResolveAdapter.environment).toBe('standalone');
    expect(lateResolveAdapter.isCrazyGamesEnvironment()).toBe(false);
    expect(lateResolveAdapter.platformMuteAudio).toBe(false);
    expect(lateAddSettingsListener).not.toHaveBeenCalled();
    expect(lateMuteCallback).not.toHaveBeenCalled();

    // Lifecycle calls remain safe no-ops after timeout
    lateResolveAdapter.notifyLoadingStart();
    lateResolveAdapter.notifyGameplayStart();
    expect(lateLoadingStart).not.toHaveBeenCalled();
    expect(lateGameplayStart).not.toHaveBeenCalled();

    // 5b. Late rejection AFTER timeout MUST NOT trigger UnhandledPromiseRejection or overwrite timed-out state
    let rejectLate!: (err: Error) => void;
    const lateRejectAdapter = new CrazyGamesAdapter(
      {
        environment: 'crazygames',
        init: () =>
          new Promise<void>((_, reject) => {
            rejectLate = reject;
          }),
      },
      { initTimeoutMs: 55 }
    );
    expect(await lateRejectAdapter.init()).toBe('timed-out');
    rejectLate(new Error('Late network drop'));
    await new Promise((r) => setTimeout(r, 30));
    expect(lateRejectAdapter.state).toBe('timed-out');
    expect(lateRejectAdapter.environment).toBe('standalone');

    // 6. Concurrent initialization calls -> single SDK.init invocation
    const concInit = vi.fn(() => new Promise<void>((resolve) => setTimeout(resolve, 40)));
    const concAdapter = new CrazyGamesAdapter({ environment: 'crazygames', init: concInit });
    const concResults = await Promise.all([
      concAdapter.init(),
      concAdapter.init(),
      concAdapter.init(),
    ]);
    expect(concResults).toEqual(['ready', 'ready', 'ready']);
    expect(concInit).toHaveBeenCalledTimes(1);

    // 7. Repeated sequential initialization calls -> single SDK.init invocation
    expect(await concAdapter.init()).toBe('ready');
    expect(await concAdapter.init()).toBe('ready');
    expect(concInit).toHaveBeenCalledTimes(1);
  });

  it('PRC-P1-6.3: AudioManager supports mobile/Safari direct user-gesture unlock and AudioContext interruption recovery', async () => {
    const stateListeners: Array<() => void> = [];
    const resumeSpy = vi.fn(async function (this: { state: string }) {
      this.state = 'running';
      for (const fn of stateListeners) fn();
    });
    const closeSpy = vi.fn(async () => {});

    class MockAudioContext {
      public state: string = 'suspended';
      public currentTime = 0;
      public destination = {};
      public resume = resumeSpy;
      public close = closeSpy;
      public addEventListener = vi.fn((evt: string, fn: () => void) => {
        if (evt === 'statechange') stateListeners.push(fn);
      });
      public removeEventListener = vi.fn();
      public createOscillator = vi.fn(() => ({
        type: 'sine',
        frequency: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() },
        connect: vi.fn(),
        start: vi.fn(),
        stop: vi.fn(),
      }));
      public createGain = vi.fn(() => ({
        gain: {
          setValueAtTime: vi.fn(),
          linearRampToValueAtTime: vi.fn(),
          exponentialRampToValueAtTime: vi.fn(),
        },
        connect: vi.fn(),
      }));
    }

    const windowEvents = new Map<string, Set<() => void>>();
    const mockWindow = {
      AudioContext: MockAudioContext,
      addEventListener: vi.fn((evt: string, fn: () => void) => {
        if (!windowEvents.has(evt)) windowEvents.set(evt, new Set());
        windowEvents.get(evt)!.add(fn);
      }),
      removeEventListener: vi.fn((evt: string, fn: () => void) => {
        windowEvents.get(evt)?.delete(fn);
      }),
      setInterval: globalThis.setInterval,
      clearInterval: globalThis.clearInterval,
    };

    const prevWindow = (globalThis as Record<string, unknown>).window;
    (globalThis as Record<string, unknown>).window = mockWindow;

    try {
      const audio = new AudioManager();
      expect(audio.getAudioContextState()).toBe('uninitialized');

      audio.installGestureUnlock();
      expect(mockWindow.addEventListener).toHaveBeenCalledWith(
        'pointerdown',
        expect.any(Function),
        { passive: true }
      );
      expect(mockWindow.addEventListener).toHaveBeenCalledWith(
        'touchstart',
        expect.any(Function),
        { passive: true }
      );

      // Direct user gesture creates and resumes suspended AudioContext
      audio.unlockFromUserGesture();
      expect(resumeSpy).toHaveBeenCalled();
      expect(audio.getAudioContextState()).toBe('running');

      // Simulate iOS Safari 'interrupted' statechange and recovery
      const internalCtx = (audio as unknown as { ctx: { state: string } }).ctx;
      internalCtx.state = 'interrupted';
      for (const fn of stateListeners) fn();
      expect(audio.getAudioContextState()).toBe('interrupted');

      resumeSpy.mockClear();
      audio.recoverFromInterruption();
      expect(resumeSpy).toHaveBeenCalledTimes(1);
      expect(audio.getAudioContextState()).toBe('running');

      audio.dispose();
      expect(closeSpy).toHaveBeenCalledTimes(1);
      expect(audio.getAudioContextState()).toBe('uninitialized');
    } finally {
      if (prevWindow === undefined) {
        delete (globalThis as Record<string, unknown>).window;
      } else {
        (globalThis as Record<string, unknown>).window = prevWindow;
      }
    }
  });

  it('PRC-P1-5 & 8: Explicit failure paths, paused-only weapon switch guard, zero external fonts, and single canonical lockfile', () => {
    // 1. Explicit escape failure triggers exactly once
    let endCount = 0;
    let lastSummary: LevelResultSummary | null = null;
    const engine = new GameplayEngine(['basic-blaster', 'double-barrel'], 'basic-blaster', DEFAULT_WORLD_CONFIG, {
      onLevelEnd: (s) => {
        endCount += 1;
        lastSummary = s;
      },
    });
    const lvl1 = getLevelDefinition('animal-kingdom', 1);
    engine.loadLevel(lvl1);
    engine.startPlaying();

    // Weapon switch blocked during active Playing, allowed while Paused
    expect(engine.switchWeapon('double-barrel')).toBe(false);
    engine.pause();
    expect(engine.switchWeapon('double-barrel')).toBe(true);
    expect(engine.weapons.getCurrentWeaponId()).toBe('double-barrel');
    engine.resume();

    // Advance timer past level timeLimitSec to verify explicit timeout failure fires once
    const maxSteps = Math.ceil(((lvl1.objectives.timeLimitSec ?? 90) * 1000) / 45) + 5;
    for (let i = 0; i < maxSteps && engine.getState() === 'Playing'; i++) {
      engine.step(45, { moveDirection: 0 });
    }
    expect(engine.getState()).toBe('Results');
    expect(endCount).toBe(1);
    expect(lastSummary).not.toBeNull();
    expect(lastSummary!.completed).toBe(false);
    expect(lastSummary!.failureReason).toBeDefined();

    // Additional steps after level end never fire duplicate end callbacks
    engine.step(45, { moveDirection: 0, fireTriggered: true, grenadeTriggered: true });
    expect(endCount).toBe(1);

    // 2. Build hygiene: single canonical lockfile (package-lock.json only, no bun.lock) & zero external fonts
    const rootDir = path.resolve(import.meta.dirname, '../..');
    expect(fs.existsSync(path.join(rootDir, 'package-lock.json'))).toBe(true);
    expect(fs.existsSync(path.join(rootDir, 'bun.lock'))).toBe(false);

    const html = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf-8');
    expect(html).not.toContain('fonts.googleapis.com');
    expect(html).not.toContain('fonts.gstatic.com');
    expect(html).toContain('https://sdk.crazygames.com/crazygames-sdk-v3.js');
  });

  // =========================================================================
  // FINAL VERIFICATION SUITE — SECTIONS 4, 6, 7 & 10
  // =========================================================================

  it('FINAL-WEAPONS-ALL-6: 4 starting weapons are available immediately, 2 unlock via accuracy achievements, and all 6 enforce 1-input = 1-projectile', () => {
    const prog = new ProgressionManager();
    let save = createFreshSaveData();

    // Fresh account has all 4 starting weapons immediately
    expect(save.unlockedWeapons).toEqual([
      'basic-blaster',
      'double-barrel',
      'rapid-shooter',
      'precision-blaster',
    ]);

    const makeWin = (levelNumber: number, accuracyPercent: number): LevelResultSummary => ({
      levelId: `animal-kingdom-${String(levelNumber).padStart(3, '0')}`,
      modeId: 'animal-kingdom',
      levelNumber,
      chapterNumber: (Math.floor((levelNumber - 1) / 50) + 1) as 1 | 2 | 3 | 4 | 5,
      chapterName: 'Green Forest',
      chapterLevelNumber: ((levelNumber - 1) % 50) + 1,
      completed: true,
      finalScore: 1500,
      baseHitPoints: 250,
      targetBonusPoints: 600,
      comboBonusPoints: 150,
      accuracyBonusPoints: 200,
      completionBonusPoints: 300,
      grenadeScorePoints: 0,
      durationSec: 20,
      targetsHit: 10,
      targetsDestroyed: 10,
      targetsEscaped: 0,
      shotsFired: 10,
      individualShotHits: 10,
      misses: 0,
      accuracyPercent,
      bestStreak: 10,
      grenadesUsed: 0,
      targetsAffectedByGrenades: 0,
      weaponUsed: 'basic-blaster',
      grenadeRewardEarned: 1,
      newlyUnlockedWeapons: [],
      newlyUnlockedAchievements: [],
      isNewPersonalBest: true,
      previousBestScore: 0,
    });

    // 25 unique levels >=85% -> unlocks advanced-blaster via Sharp Shooter
    for (let i = 1; i <= 25; i++) {
      save = prog.applyLevelResult(save, makeWin(i, 92)).updatedSave;
    }
    expect(save.unlockedWeapons).toContain('advanced-blaster');
    expect(save.unlockedWeapons).not.toContain('elite-blaster');

    // 100 unique levels >=90% -> unlocks elite-blaster via Master Marksman
    for (let i = 26; i <= 100; i++) {
      save = prog.applyLevelResult(save, makeWin(i, 92)).updatedSave;
    }
    expect(save.unlockedWeapons).toEqual([
      'basic-blaster',
      'double-barrel',
      'rapid-shooter',
      'precision-blaster',
      'advanced-blaster',
      'elite-blaster',
    ]);

    // Every weapon fires strictly 1 projectile per input and switching while paused emits 0 extra projectiles
    const allWeapons = [
      'basic-blaster',
      'double-barrel',
      'rapid-shooter',
      'precision-blaster',
      'advanced-blaster',
      'elite-blaster',
    ] as const;

    const engine = new GameplayEngine([...allWeapons], 'basic-blaster');
    engine.loadLevel(getLevelDefinition('fruit-veggie-world', 1), 'basic-blaster');

    for (const wId of allWeapons) {
      const activeBeforeSwitch = engine.projectiles.getActiveCount();
      expect(engine.switchWeapon(wId)).toBe(true);
      expect(engine.projectiles.getActiveCount()).toBe(activeBeforeSwitch);
      engine.loadLevel(getLevelDefinition('fruit-veggie-world', 1), wId);
      engine.startPlaying();
      const magBefore = engine.weapons.getMagazineAmmo();
      engine.step(16, { moveDirection: 0, aimWorldX: 640, aimWorldY: 200, fireTriggered: true });
      expect(engine.projectiles.getActiveCount()).toBe(1);
      expect(engine.weapons.getMagazineAmmo()).toBe(magBefore - 1);
      expect(engine.scoring.getShotsFired()).toBe(1);
      engine.pause();
    }

    // Selected weapon persists across level transition
    engine.loadLevel(getLevelDefinition('animal-kingdom', 2));
    expect(engine.weapons.getCurrentWeaponId()).toBe('elite-blaster');
  });

  it('FINAL-STRESS-CYCLES: 10 level transitions, 10 restart cycles, 10 pause/resume cycles, and 15-minute continuous engine loop maintain bounded resources', async () => {
    let startCalls = 0;
    let stopCalls = 0;
    const cgAdapter = new CrazyGamesAdapter({
      environment: 'crazygames',
      init: async () => {},
      game: {
        gameplayStart: () => {
          startCalls += 1;
        },
        gameplayStop: () => {
          stopCalls += 1;
        },
      },
      data: {
        getItem: () => null,
        setItem: () => {},
      },
    });
    const store = new GameStore({
      storage: createMemoryStorage(),
      platform: cgAdapter,
      settingsSaveDebounceMs: 0,
    });
    await store.bootstrap();

    // Unlock L1..L10 for consecutive transition checks
    const snapshot = store.getSnapshot();
    snapshot.save.modes['animal-kingdom'].highestUnlockedLevel = 10;

    // 10 consecutive level transitions
    for (let lvl = 1; lvl <= 10; lvl++) {
      store.launchLevel('animal-kingdom', lvl);
      expect(store.getSnapshot().selectedLevelNumber).toBe(lvl);
      expect(store.engine.getState()).toBe('Ready');
      store.startActiveLevel();
      expect(store.engine.getState()).toBe('Playing');
    }

    // 10 restart cycles
    for (let r = 0; r < 10; r++) {
      store.restartCurrentLevel();
      expect(store.engine.getState()).toBe('Ready');
      store.startActiveLevel();
      expect(store.engine.getState()).toBe('Playing');
    }

    // 10 pause/resume cycles -> exact balanced gameplayStart / gameplayStop counts
    const startsBeforePauseLoop = startCalls;
    const stopsBeforePauseLoop = stopCalls;
    for (let p = 0; p < 10; p++) {
      store.togglePause();
      expect(store.engine.getState()).toBe('Paused');
      store.togglePause();
      expect(store.engine.getState()).toBe('Playing');
    }
    expect(stopCalls - stopsBeforePauseLoop).toBe(10);
    expect(startCalls - startsBeforePauseLoop).toBe(10);

    // 15-minute (900,000 ms) continuous engine simulation across repeated rounds -> bounded pools, zero NaN
    const engine = new GameplayEngine(['basic-blaster'], 'basic-blaster', DEFAULT_WORLD_CONFIG);
    let totalSimMs = 0;
    let levelIdx = 1;
    let maxActiveTargets = 0;
    let maxActiveProjectiles = 0;

    engine.loadLevel(getLevelDefinition('animal-kingdom', levelIdx));
    engine.startPlaying();

    while (totalSimMs < 900_000) {
      if (engine.getState() !== 'Playing') {
        levelIdx = (levelIdx % 25) + 1;
        engine.loadLevel(getLevelDefinition('animal-kingdom', levelIdx));
        engine.startPlaying();
      }
      if (engine.weapons.getMagazineAmmo() === 0 && !engine.weapons.getIsReloading()) {
        engine.weapons.startReload('Playing');
      }
      const targets = engine.targets.getActiveTargets();
      const target = targets[0];
      engine.step(50, {
        moveDirection: (totalSimMs / 50) % 40 < 20 ? 1 : -1,
        aimWorldX: target ? target.x : 640,
        aimWorldY: target ? Math.min(engine.gun.firingOriginY - 30, Math.max(60, target.y)) : 200,
        fireTriggered: Boolean(target) && totalSimMs % 300 === 0,
      });
      maxActiveTargets = Math.max(maxActiveTargets, engine.targets.getActiveCount());
      maxActiveProjectiles = Math.max(maxActiveProjectiles, engine.projectiles.getActiveCount());
      expect(Number.isNaN(engine.gun.x)).toBe(false);
      expect(Number.isNaN(engine.gun.y)).toBe(false);
      totalSimMs += 50;
    }

    expect(maxActiveTargets).toBeLessThanOrEqual(12);
    expect(maxActiveProjectiles).toBeLessThanOrEqual(24);
    store.dispose();
  });

  it('FINAL-PROGRESSION-ACHIEVEMENTS-NO-DUP: Achievements unlock once only when satisfied and grenade inventory never exceeds 5', () => {
    const prog = new ProgressionManager();
    const fresh = createFreshSaveData();

    // Failed round with 0 hits unlocks zero achievements
    const zeroHitFail: LevelResultSummary = {
      levelId: 'animal-kingdom-001',
      modeId: 'animal-kingdom',
      levelNumber: 1,
      chapterNumber: 1,
      chapterName: 'Green Forest',
      chapterLevelNumber: 1,
      completed: false,
      failureReason: 'timeout',
      finalScore: 0,
      baseHitPoints: 0,
      targetBonusPoints: 0,
      comboBonusPoints: 0,
      accuracyBonusPoints: 0,
      completionBonusPoints: 0,
      grenadeScorePoints: 0,
      durationSec: 60,
      targetsHit: 0,
      targetsDestroyed: 0,
      targetsEscaped: 0,
      shotsFired: 5,
      individualShotHits: 0,
      misses: 5,
      accuracyPercent: 0,
      bestStreak: 0,
      grenadesUsed: 0,
      targetsAffectedByGrenades: 0,
      weaponUsed: 'basic-blaster',
      grenadeRewardEarned: 0,
      newlyUnlockedWeapons: [],
      newlyUnlockedAchievements: [],
      isNewPersonalBest: false,
      previousBestScore: 0,
    };
    const r0 = prog.applyLevelResult(fresh, zeroHitFail);
    expect(r0.enrichedResult.newlyUnlockedAchievements).toEqual([]);
    expect(r0.updatedSave.modes['animal-kingdom'].highestUnlockedLevel).toBe(1);

    // Perfect first win unlocks first-target-hit & perfect-round once; replaying does not re-unlock them
    const firstWin: LevelResultSummary = {
      ...zeroHitFail,
      completed: true,
      failureReason: undefined,
      finalScore: 1100,
      targetsHit: 6,
      targetsDestroyed: 6,
      shotsFired: 6,
      individualShotHits: 6,
      misses: 0,
      accuracyPercent: 100,
      bestStreak: 6,
    };
    const r1 = prog.applyLevelResult(r0.updatedSave, firstWin);
    expect(r1.enrichedResult.newlyUnlockedAchievements).toContain('first-target-hit');
    expect(r1.enrichedResult.newlyUnlockedAchievements).toContain('perfect-round');

    const r2 = prog.applyLevelResult(r1.updatedSave, firstWin);
    expect(r2.enrichedResult.newlyUnlockedAchievements).not.toContain('first-target-hit');
    expect(r2.enrichedResult.newlyUnlockedAchievements).not.toContain('perfect-round');
    expect(r2.updatedSave.modes['animal-kingdom'].stats.levelsCompleted).toBe(1);

    // Grenade inventory never exceeds configured max (5) even after repeated hit milestones
    const engine = new GameplayEngine(['basic-blaster'], 'basic-blaster');
    engine.loadLevel(getLevelDefinition('animal-kingdom', 1));
    for (let i = 0; i < 200; i++) {
      engine.grenades.registerIndividualHitForReplenishment();
    }
    expect(engine.grenades.getInventory()).toBeLessThanOrEqual(5);
  });

  it('FINAL-VIEWPORTS-6-CLASSES: Desktop, laptop, tablet (L/P), and mobile (P/L) orientation switches preserve exact rail & aiming geometry', () => {
    const deviceViewports: Array<[string, number, number]> = [
      ['Desktop', 1920, 1080],
      ['Laptop', 1366, 768],
      ['Tablet Landscape', 1024, 768],
      ['Tablet Portrait', 768, 1024],
      ['Mobile Portrait', 390, 844],
      ['Mobile Landscape', 844, 390],
    ];
    const worldW = DEFAULT_WORLD_CONFIG.width;
    const worldH = DEFAULT_WORLD_CONFIG.height;
    const engine = new GameplayEngine(['basic-blaster'], 'basic-blaster', DEFAULT_WORLD_CONFIG);
    engine.loadLevel(getLevelDefinition('animal-kingdom', 1));
    engine.startPlaying();

    for (const [_label, vpW, vpH] of deviceViewports) {
      const scale = Math.min(vpW / worldW, vpH / worldH);
      const canvasW = worldW * scale;
      const canvasH = worldH * scale;
      expect(canvasW).toBeLessThanOrEqual(vpW + 0.01);
      expect(canvasH).toBeLessThanOrEqual(vpH + 0.01);
      expect(Math.abs(canvasW / canvasH - worldW / worldH)).toBeLessThan(0.001);

      const offsetX = (vpW - canvasW) / 2;
      const offsetY = (vpH - canvasH) / 2;
      const toWorld = (cx: number, cy: number) => ({
        x: (cx - offsetX) / scale,
        y: (cy - offsetY) / scale,
      });

      // Upper-center aim works in both portrait and landscape orientations
      const upper = toWorld(offsetX + canvasW * 0.5, offsetY + canvasH * 0.25);
      engine.aim.setAimWorldPoint(upper.x, upper.y);
      expect(engine.aim.evaluate(engine.gun.firingOriginX, engine.gun.firingOriginY).isValidUpperArc).toBe(true);

      // Below-rail aim rejected in all orientations
      const lower = toWorld(offsetX + canvasW * 0.5, offsetY + canvasH * 0.97);
      engine.aim.setAimWorldPoint(lower.x, lower.y);
      expect(engine.aim.evaluate(engine.gun.firingOriginX, engine.gun.firingOriginY).isValidUpperArc).toBe(false);
    }
  });

  it('FINAL-FULLSCREEN-ADAPTIVE-VIEWPORTS: resizeWorldForViewport adapts world aspect ratio edge-to-edge across desktop, tablet, and mobile while preserving rail, touch clearance, and upper-180° aim', () => {
    const viewports: Array<[string, number, number, boolean]> = [
      ['Desktop 1920x1080', 1920, 1080, false],
      ['Laptop 1366x768', 1366, 768, false],
      ['Tablet Landscape 1024x768', 1024, 768, true],
      ['Tablet Portrait 768x1024', 768, 1024, true],
      ['Mobile Portrait 390x844', 390, 844, true],
      ['Mobile Landscape 844x390', 844, 390, true],
    ];
    const baseSnapshot = { ...DEFAULT_WORLD_CONFIG };
    const engine = new GameplayEngine(['basic-blaster'], 'basic-blaster', DEFAULT_WORLD_CONFIG);
    engine.loadLevel(getLevelDefinition('animal-kingdom', 1));
    engine.startPlaying();

    for (const [_label, vpW, vpH, touchVisible] of viewports) {
      const { width, height } = engine.resizeWorldForViewport(vpW, vpH, touchVisible);
      // Aspect ratio matches full-screen viewport without letterbox/pillarbox bars
      expect(Math.abs(width / height - vpW / vpH)).toBeLessThan(0.015);
      // Gun remains clamped on the bottom rail
      expect(engine.gun.x).toBeGreaterThanOrEqual(engine.world.railMinX);
      expect(engine.gun.x).toBeLessThanOrEqual(engine.world.railMaxX);
      expect(engine.gun.y).toBe(engine.world.railY);
      // Touch viewports reserve clean lower-deck clearance below the rail
      if (touchVisible) {
        expect(height - engine.world.railY).toBeGreaterThanOrEqual(120);
      }
      // Upper-180° aim accepted, below-rail aim rejected
      engine.aim.setAimWorldPoint(width * 0.5, height * 0.2);
      expect(engine.aim.evaluate(engine.gun.firingOriginX, engine.gun.firingOriginY).isValidUpperArc).toBe(true);
      engine.aim.setAimWorldPoint(width * 0.5, engine.world.railY + 30);
      expect(engine.aim.evaluate(engine.gun.firingOriginX, engine.gun.firingOriginY).isValidUpperArc).toBe(false);
    }

    // Shared DEFAULT_WORLD_CONFIG must never be mutated by per-instance resize
    expect(DEFAULT_WORLD_CONFIG).toEqual(baseSnapshot);
  });

  it('FINAL-SINGLE-SCREEN-LIVE-STAGE: bootstrap preloads Ready arena without premature gameplayStart, previewMode switches theme live, playFromMenu starts in 1 click, and overlay modals pause & return cleanly', async () => {
    const startSpy = vi.fn();
    const stopSpy = vi.fn();
    const cgAdapter = new CrazyGamesAdapter({
      environment: 'crazygames',
      init: async () => {},
      game: {
        gameplayStart: startSpy,
        gameplayStop: stopSpy,
        loadingStart: () => {},
        loadingStop: () => {},
      },
      data: {
        getItem: () => null,
        setItem: () => {},
      },
    });
    const store = new GameStore({
      storage: createMemoryStorage(),
      platform: cgAdapter,
      settingsSaveDebounceMs: 0,
    });

    await store.bootstrap();
    // Live arena is preloaded in Ready state behind the floating menu; gameplayStart MUST NOT fire yet
    expect(store.getSnapshot().screen).toBe('menu');
    expect(store.engine.getState()).toBe('Ready');
    expect(store.engine.getActiveLevel()?.modeId).toBe('animal-kingdom');
    expect(startSpy).toHaveBeenCalledTimes(0);

    // Switching mode in floating menu updates live arena immediately while staying in menu + Ready
    store.previewMode('fruit-veggie-world');
    expect(store.getSnapshot().screen).toBe('menu');
    expect(store.getSnapshot().selectedMode).toBe('fruit-veggie-world');
    expect(store.engine.getActiveLevel()?.modeId).toBe('fruit-veggie-world');
    expect(store.engine.getState()).toBe('Ready');
    expect(startSpy).toHaveBeenCalledTimes(0);

    // Opening a modal from menu and closing returns to menu
    store.navigate('statistics');
    expect(store.getSnapshot().screen).toBe('statistics');
    store.closeModal();
    expect(store.getSnapshot().screen).toBe('menu');

    // One-click playFromMenu enters gameplay & starts simulation immediately
    store.playFromMenu();
    expect(store.getSnapshot().screen).toBe('gameplay');
    expect(store.engine.getState()).toBe('Playing');
    expect(startSpy).toHaveBeenCalledTimes(1);

    // Opening an overlay modal during active gameplay pauses simulation, emits gameplayStop, and closeModal returns to gameplay
    store.navigate('settings');
    expect(store.getSnapshot().screen).toBe('settings');
    expect(store.engine.getState()).toBe('Paused');
    expect(stopSpy).toHaveBeenCalledTimes(1);
    store.closeModal();
    expect(store.getSnapshot().screen).toBe('gameplay');
    expect(store.engine.getState()).toBe('Paused');

    store.dispose();
  });

  it('FINAL-METADATA-SECURITY: metadata.json is synced with v1.1 product metadata and contains zero hardcoded secrets', () => {
    const rootDir = path.resolve(import.meta.dirname, '../..');
    const meta = JSON.parse(fs.readFileSync(path.join(rootDir, 'metadata.json'), 'utf-8'));
    expect(meta.name).toBe('BlinkFireShot');
    expect(meta.description).toContain('Animal Kingdom');
    expect(meta.description).toContain('Fruit & Veggie World');
    expect(JSON.stringify(meta)).not.toMatch(/AIza|sk-|ghp_/);
  });
});
