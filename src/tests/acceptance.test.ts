import { describe, expect, it } from 'vitest';
import { AudioManager } from '../audio/audio-manager';
import { DEFAULT_WORLD_CONFIG } from '../config/provisional-defaults';
import type { LevelResultSummary, SpawnDirection } from '../config/types';
import { validateConfigurations } from '../config/validator';
import { ALL_LEVELS, getLevelDefinition } from '../data/levels';
import { MODES } from '../data/modes';
import { getTargetsForMode } from '../data/targets';
import { BACKUP_SAVE_KEY, PRIMARY_SAVE_KEY, SaveManager, type StorageLike } from '../persistence/save-manager';
import { createFreshSaveData } from '../persistence/save-schema';
import { CrazyGamesAdapter } from '../platform/crazygames-adapter';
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

  it('BFS-032, BFS-033 & BFS-034: CrazyGamesAdapter standalone fallback, init error safety, and honest cloud failure', async () => {
    // Missing SDK -> standalone
    const standalone = new CrazyGamesAdapter(null);
    expect(await standalone.init()).toBe('not-detected');
    const cloudRes = await standalone.saveCloud('save', '{}');
    expect(cloudRes.confirmed).toBe(false);

    // Throwing SDK -> non-fatal failed state
    const broken = new CrazyGamesAdapter({
      init: () => Promise.reject(new Error('SDK network failure')),
      data: {
        setItem: () => Promise.reject(new Error('Quota error')),
      },
    });
    expect(await broken.init()).toBe('failed');
    expect(() => broken.notifyGameplayStart()).not.toThrow();
    const failedCloud = await broken.saveCloud('save', '{}');
    expect(failedCloud.confirmed).toBe(false);
  });

  it('BFS-036: Music and SFX mute settings operate independently', () => {
    const audio = new AudioManager();
    audio.applySettings({
      musicVolume: 0.5,
      sfxVolume: 0.8,
      musicMuted: true,
      sfxMuted: false,
    });
    const st = audio.getState();
    expect(st.musicMuted).toBe(true);
    expect(st.sfxMuted).toBe(false);
  });
});
