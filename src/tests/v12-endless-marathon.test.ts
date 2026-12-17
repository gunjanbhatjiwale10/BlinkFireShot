import { describe, expect, it, vi } from 'vitest';
import { DEFAULT_WORLD_CONFIG } from '../config/provisional-defaults';
import {
  APP_VERSION,
  CONFIG_VERSION,
  SAVE_SCHEMA_VERSION,
  type SurvivalResultSummary,
} from '../config/types';
import { validateConfigurations } from '../config/validator';
import {
  ACTIVE_SURVIVAL_MODES,
  ENDLESS_MARATHON_CONFIG,
  getSurvivalModeConfig,
} from '../data/survival-modes';
import { TARGET_CATALOG } from '../data/targets';
import {
  PLATFORM_DATA_KEY,
  PRIMARY_SAVE_KEY,
  SaveManager,
  type StorageLike,
} from '../persistence/save-manager';
import { createFreshSaveData } from '../persistence/save-schema';
import { CrazyGamesAdapter } from '../platform/crazygames-adapter';
import { GameStore } from '../state/game-store';
import { GameplayEngine } from '../systems/gameplay-engine';
import { ProgressionManager } from '../systems/progression-manager';
import { SurvivalWaveDirector } from '../systems/survival-wave-director';

function createMemoryStorage(): StorageLike & { map: Map<string, string>; setCount: number } {
  const map = new Map<string, string>();
  const store: StorageLike & { map: Map<string, string>; setCount: number } = {
    map,
    setCount: 0,
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => {
      store.setCount += 1;
      map.set(k, v);
    },
    removeItem: (k) => {
      map.delete(k);
    },
  };
  return store;
}

describe('BlinkFireShot v1.2 M3 — Endless Marathon Verification Suite', () => {
  it('M3-CFG-01: Endless Marathon config enforces unlimited duration, 12 max escapes, 45s wave interval, and version lock', () => {
    expect(APP_VERSION).toBe('1.2.0');
    expect(CONFIG_VERSION).toBe('1.2.0');
    expect(SAVE_SCHEMA_VERSION).toBe(3);

    expect(ACTIVE_SURVIVAL_MODES.map((m) => m.modeId)).toEqual([
      'survival-rush',
      'endless-marathon',
    ]);
    expect(getSurvivalModeConfig('endless-marathon')).toEqual(ENDLESS_MARATHON_CONFIG);

    expect(ENDLESS_MARATHON_CONFIG.durationLimitSec).toBeNull();
    expect(ENDLESS_MARATHON_CONFIG.maxEscapes).toBe(12);
    expect(ENDLESS_MARATHON_CONFIG.waveIntervalSec).toBe(45);
    expect(ENDLESS_MARATHON_CONFIG.startingGrenades).toBe(3);
    expect(ENDLESS_MARATHON_CONFIG.startingGrenades).toBeLessThanOrEqual(5);
    expect(ENDLESS_MARATHON_CONFIG.infiniteReserveAmmo).toBe(true);
    expect(ENDLESS_MARATHON_CONFIG.completionBonusPoints).toBe(0);

    const validation = validateConfigurations();
    expect(validation.valid).toBe(true);
    expect(validation.summary.targetCount).toBe(33);
  });

  it('M3-DIR-01: Endless Marathon escalates every 45s or 20 kills, enables 360-degree spawns at Wave 2, and respects capped fairness ceilings', () => {
    const engine = new GameplayEngine(['basic-blaster'], 'basic-blaster', DEFAULT_WORLD_CONFIG);
    engine.loadSurvivalSession('endless-marathon');
    engine.targets.configureDynamicMode(4);

    const director = new SurvivalWaveDirector(ENDLESS_MARATHON_CONFIG);
    const seenModes = new Set<string>();
    const wave1Directions = new Set<string>();
    const wave2PlusDirections = new Set<string>();

    let stepRoll = 0;
    const randSpy = vi.spyOn(Math, 'random').mockImplementation(() => {
      stepRoll = (stepRoll + 0.037) % 0.999;
      return stepRoll;
    });

    try {
      // Wave 1 (<45s and <20 kills): upper & side origins only
      for (let sec = 0; sec < 40; sec += 0.5) {
        const res = director.update(
          500,
          sec,
          { accuracyPercent: 75, combo: 3, targetsDestroyed: 5 },
          engine.targets
        );
        expect(res.waveNumber).toBe(1);
        engine.targets.update(50);
        for (const t of engine.targets.getActiveTargets()) {
          seenModes.add(t.definition.modeId);
          wave1Directions.add(t.direction);
          expect(['top', 'left', 'right', 'top-left', 'top-right']).toContain(t.direction);
          t.active = false;
        }
      }

      // Kill-driven escalation at elapsed=10s: 20 kills -> Wave 2, 40 kills -> Wave 3
      const killWave2 = director.update(
        250,
        10,
        { accuracyPercent: 88, combo: 9, targetsDestroyed: 20 },
        engine.targets
      );
      expect(killWave2.waveNumber).toBe(2);
      expect(killWave2.waveAdvanced).toBe(true);

      const killWave3 = director.update(
        250,
        12,
        { accuracyPercent: 90, combo: 12, targetsDestroyed: 40 },
        engine.targets
      );
      expect(killWave3.waveNumber).toBe(3);

      // Time-driven escalation across Waves 2..15 unlocks all 8 directions & mixed catalog
      for (let sec = 46; sec <= 680; sec += 1) {
        director.update(
          1000,
          sec,
          { accuracyPercent: 85, combo: 8, targetsDestroyed: 40 },
          engine.targets
        );
        engine.targets.update(50);
        for (const t of engine.targets.getActiveTargets()) {
          seenModes.add(t.definition.modeId);
          wave2PlusDirections.add(t.direction);
          t.active = false;
        }
      }

      expect(director.getWaveNumber()).toBeGreaterThanOrEqual(16);
      expect(seenModes.has('animal-kingdom')).toBe(true);
      expect(seenModes.has('fruit-veggie-world')).toBe(true);
      expect(wave2PlusDirections.has('bottom')).toBe(true);
      expect(wave2PlusDirections.has('bottom-left')).toBe(true);
      expect(wave2PlusDirections.has('bottom-right')).toBe(true);
      expect(TARGET_CATALOG.filter((t) => t.enabled)).toHaveLength(33);

      // Fairness ceilings hold even at extreme Wave 50
      const extremeTier = director.getEndlessTierForWave(50, 2250);
      expect(extremeTier.maxConcurrent).toBeLessThanOrEqual(9);
      expect(extremeTier.spawnIntervalMs).toBeGreaterThanOrEqual(560);
      expect(extremeTier.speedMultiplier).toBeLessThanOrEqual(1.42);
      expect(extremeTier.heavyTargetWeight).toBeLessThanOrEqual(0.25);
      expect(extremeTier.maxTargetHp).toBe(3);
      expect(extremeTier.includeLowerEntries).toBe(true);
    } finally {
      randSpy.mockRestore();
    }
  });

  it('M3-ENG-01: Endless Marathon runs upward elapsed timer with null timeRemainingSec, 12-round mag + infinite reserve, and ends strictly above 12 escapes', () => {
    let endedSummary: SurvivalResultSummary | null = null;
    const engine = new GameplayEngine(
      ['basic-blaster', 'double-barrel', 'rapid-shooter', 'precision-blaster'],
      'precision-blaster',
      DEFAULT_WORLD_CONFIG,
      {
        onSurvivalEnd: (s) => {
          endedSummary = s;
        },
      }
    );

    expect(engine.loadSurvivalSession('endless-marathon')).toBe(true);
    expect(engine.getState()).toBe('Ready');
    expect(engine.getSessionKind()).toBe('endless-marathon');
    expect(engine.weapons.isInfiniteReserve()).toBe(true);
    expect(engine.grenades.getInventory()).toBe(3);

    engine.startPlaying();
    const initialHud = engine.getHudSnapshot();
    expect(initialHud.playModeId).toBe('endless-marathon');
    expect(initialHud.timeRemainingSec).toBeNull();
    expect(initialHud.maxEscapes).toBe(12);
    expect(initialHud.infiniteReserveAmmo).toBe(true);

    // Advance 92 seconds without exceeding escapes: elapsedSec counts up, timeRemainingSec remains null
    for (let i = 0; i < 1840; i++) {
      engine.step(50, { moveDirection: 0 });
      for (const active of engine.targets.getActiveTargets()) {
        active.active = false;
      }
    }
    expect(engine.getState()).toBe('Playing');
    const midHud = engine.getHudSnapshot();
    expect(midHud.timeRemainingSec).toBeNull();
    expect(midHud.elapsedSec).toBeGreaterThanOrEqual(92);
    expect(midHud.waveNumber).toBeGreaterThanOrEqual(3);

    // 12 escapes do NOT trigger failure yet; 13th escape triggers failureReason: 'escapes'
    for (let e = 0; e < 12; e++) {
      engine.scoring.recordTargetEscaped(`m3_esc_${e}`);
    }
    engine.step(50, { moveDirection: 0 });
    expect(engine.getState()).toBe('Playing');
    expect(endedSummary).toBeNull();

    engine.scoring.recordTargetEscaped('m3_esc_12');
    engine.step(50, { moveDirection: 0 });

    expect(engine.getState()).toBe('Results');
    expect(endedSummary).not.toBeNull();
    expect(endedSummary!.modeId).toBe('endless-marathon');
    expect(endedSummary!.sessionKind).toBe('endless-marathon');
    expect(endedSummary!.completed).toBe(false);
    expect(endedSummary!.failureReason).toBe('escapes');
    expect(endedSummary!.completionBonusPoints).toBe(0);
    expect(endedSummary!.targetsEscaped).toBe(13);
    expect(endedSummary!.waveReached).toBeGreaterThanOrEqual(3);
  });

  it('M3-PROG-01: Endless Marathon records persist in isolated survivalRecords.endlessMarathon and zero-touch campaign / Survival Rush / CrazyGames storage precedence', async () => {
    const prog = new ProgressionManager();
    const initial = createFreshSaveData();

    const marathonSummary: SurvivalResultSummary = {
      sessionKind: 'endless-marathon',
      modeId: 'endless-marathon',
      displayName: 'Endless Marathon',
      completed: false,
      failureReason: 'escapes',
      finalScore: 9850,
      baseHitPoints: 2400,
      targetBonusPoints: 5800,
      comboBonusPoints: 1400,
      completionBonusPoints: 0,
      grenadeScorePoints: 250,
      durationSec: 418.4,
      waveReached: 10,
      targetsHit: 92,
      targetsDestroyed: 88,
      targetsEscaped: 13,
      shotsFired: 100,
      individualShotHits: 89,
      misses: 11,
      accuracyPercent: 89.0,
      bestStreak: 22,
      grenadesUsed: 3,
      targetsAffectedByGrenades: 5,
      weaponUsed: 'rapid-shooter',
      isNewPersonalBest: true,
      previousBestScore: 0,
    };

    const outcome = prog.applySurvivalResult(initial, marathonSummary);
    const updated = outcome.updatedSave;

    expect(updated.survivalRecords?.endlessMarathon.runsPlayed).toBe(1);
    expect(updated.survivalRecords?.endlessMarathon.bestScore).toBe(9850);
    expect(updated.survivalRecords?.endlessMarathon.bestWave).toBe(10);
    expect(updated.survivalRecords?.endlessMarathon.longestDurationSec).toBe(418.4);
    expect(updated.survivalRecords?.endlessMarathon.bestAccuracy).toBe(89.0);
    expect(updated.survivalRecords?.endlessMarathon.totalTargetsDestroyed).toBe(88);
    expect(updated.survivalRecords?.survivalRush.runsPlayed).toBe(0);

    // Campaign & achievement isolation
    expect(updated.highestGlobalLevelCompleted).toBe(0);
    expect(updated.qualifyingLevels85).toEqual([]);
    expect(updated.qualifyingLevels90).toEqual([]);
    expect(updated.unlockedWeapons).toEqual(initial.unlockedWeapons);
    expect(updated.modes).toEqual(initial.modes);
    expect(updated.lifetimeStats).toEqual(initial.lifetimeStats);
    expect(updated.achievements).toEqual(initial.achievements);

    // Standalone SaveManager round-trip
    const localMem = createMemoryStorage();
    const standaloneMgr = new SaveManager(localMem);
    await standaloneMgr.saveActive(updated);
    const reloadedStandalone = await standaloneMgr.initializePersistence('standalone', null);
    expect(reloadedStandalone.source).toBe('primary');
    expect(reloadedStandalone.data.survivalRecords?.endlessMarathon.bestScore).toBe(9850);
    expect(localMem.getItem(PRIMARY_SAVE_KEY)).not.toBeNull();

    // CrazyGames Data Module round-trip with 0 LocalStorage writes
    const cgMem = createMemoryStorage();
    const cgMap = new Map<string, string>();
    const cgAdapter = new CrazyGamesAdapter({
      environment: 'crazygames',
      init: async () => {},
      data: {
        getItem: (k) => cgMap.get(k) ?? null,
        setItem: (k, v) => {
          cgMap.set(k, v);
        },
      },
    });
    const store = new GameStore({
      storage: cgMem,
      platform: cgAdapter,
      settingsSaveDebounceMs: 0,
    });
    await store.bootstrap();
    store.launchSurvivalMode('endless-marathon', true);
    expect(store.getSnapshot().screen).toBe('gameplay');
    expect(store.getSnapshot().hud.playModeId).toBe('endless-marathon');
    expect(store.getSnapshot().hud.timeRemainingSec).toBeNull();

    store.togglePause();
    store.restartCurrentLevel();
    expect(store.getSnapshot().hud.playModeId).toBe('endless-marathon');
    expect(store.getSnapshot().hud.gameplayState).toBe('Ready');

    store.startActiveLevel();
    for (let e = 0; e < 13; e++) {
      store.engine.scoring.recordTargetEscaped(`store_m3_esc_${e}`);
    }
    store.engine.step(40, { moveDirection: 0 });

    expect(store.getSnapshot().hud.gameplayState).toBe('Results');
    expect(store.getSnapshot().lastSurvivalResult?.modeId).toBe('endless-marathon');
    expect(store.getSnapshot().save.survivalRecords?.endlessMarathon.runsPlayed).toBe(1);
    expect(cgMap.has(PLATFORM_DATA_KEY)).toBe(true);
    expect(cgMem.setCount).toBe(0);
    store.dispose();
  });

  it('M3-STRESS-01: 30-minute simulated session (36,000 frames @ 50ms) preserves bounded O(1) pools, tracking Sets, and exact cumulative stats', () => {
    const engine = new GameplayEngine(['basic-blaster'], 'basic-blaster', DEFAULT_WORLD_CONFIG);
    engine.loadSurvivalSession('endless-marathon');
    engine.startPlaying();

    // Deterministic simulation across 1,800,000 ms (30 minutes)
    const totalFrames = 36_000;
    const dtMs = 50;

    for (let frame = 0; frame < totalFrames; frame++) {
      // Aim directly at an active target in upper zone when available so hits, destroys, combo, misses,
      // reloads, and grenade replenishments all exercise hot paths cleanly over 30 minutes
      const actives = engine.targets.getActiveTargets();
      let aimX = frame % 2 === 0 ? 640 : 420;
      let aimY = 220;
      let shouldFire = false;
      let shouldReload = false;
      let shouldGrenade = false;

      if (actives.length > 0) {
        // Keep active targets from triggering the 13-escape cap while letting realistic spawn/recycle churn occur
        for (const t of actives) {
          if (t.y < 0 || t.y > engine.world.railY - 45) {
            t.active = false;
          }
        }
        const live = engine.targets.getActiveTargets();
        if (live.length > 0) {
          const target = live[0];
          if (target.y < engine.gun.firingOriginY - 25) {
            aimX = target.x;
            aimY = target.y;
            shouldFire = frame % 6 === 0;
          }
        }
      } else if (frame % 15 === 0) {
        // Periodic upper-plane miss shot
        shouldFire = true;
      }

      if (engine.weapons.getMagazineAmmo() === 0 && !engine.weapons.getIsReloading()) {
        shouldReload = true;
      }
      if (frame > 0 && frame % 1200 === 0 && engine.grenades.getInventory() > 0 && actives.length > 0) {
        shouldGrenade = true;
        aimX = actives[0].x;
        aimY = Math.min(actives[0].y, engine.gun.firingOriginY - 40);
      }

      engine.step(dtMs, {
        moveDirection: frame % 80 < 40 ? 1 : -1,
        aimWorldX: aimX,
        aimWorldY: aimY,
        fireTriggered: shouldFire,
        reloadTriggered: shouldReload,
        grenadeTriggered: shouldGrenade,
      });

      // Keep escapes below elimination threshold in this longevity stress run
      for (const active of engine.targets.getActiveTargets()) {
        if (
          active.enteredReachableZone &&
          (active.x < 10 || active.x > engine.world.width - 10 || active.y > engine.world.railY - 60)
        ) {
          active.active = false;
        }
      }
    }

    expect(engine.getState()).toBe('Playing');
    const hud = engine.getHudSnapshot();
    expect(hud.elapsedSec).toBeCloseTo(1800, 0);
    expect(hud.timeRemainingSec).toBeNull();
    expect(hud.waveNumber).toBeGreaterThanOrEqual(41);

    // Bounded pools & O(1) memory limits
    expect(engine.targets.getPoolSize()).toBe(24);
    expect(engine.projectiles.getPoolSize()).toBeLessThanOrEqual(48);

    const mem = engine.scoring.getTrackedMemoryCounts();
    expect(mem.processedEventIds).toBeLessThanOrEqual(1024);
    expect(mem.processedShotIds).toBeLessThanOrEqual(1024);
    expect(mem.processedGrenadeUseIds).toBeLessThanOrEqual(1024);
    expect(mem.retainedEvents).toBeLessThanOrEqual(200);
    expect(engine.collisions.getTrackedShotIdCount()).toBeLessThanOrEqual(1024);

    // Cumulative shot accounting remains exact well beyond the 1,024-ID pruning threshold
    expect(engine.scoring.getShotsFired()).toBeGreaterThan(1500);
    expect(
      engine.scoring.getIndividualShotHits() +
        engine.scoring.getMisses() +
        engine.projectiles.getActiveCount()
    ).toBe(engine.scoring.getShotsFired());
    expect(engine.scoring.getCurrentScore()).toBeGreaterThan(0);
    expect(engine.scoring.getTargetsDestroyed()).toBeGreaterThan(100);
  });
});
