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
  SURVIVAL_RUSH_CONFIG,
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

describe('BlinkFireShot v1.2 M2 — Survival Rush Verification Suite', () => {
  it('M2-CFG-01: Survival Rush configuration satisfies frozen rules, 5 tiers, and version lock', () => {
    expect(APP_VERSION).toBe('1.2.0');
    expect(CONFIG_VERSION).toBe('1.2.0');
    expect(SAVE_SCHEMA_VERSION).toBe(3);

    expect(ACTIVE_SURVIVAL_MODES).toHaveLength(2);
    expect(getSurvivalModeConfig('survival-rush')).toEqual(SURVIVAL_RUSH_CONFIG);
    expect(getSurvivalModeConfig('endless-marathon')).toEqual(ENDLESS_MARATHON_CONFIG);

    expect(SURVIVAL_RUSH_CONFIG.durationLimitSec).toBe(300);
    expect(SURVIVAL_RUSH_CONFIG.maxEscapes).toBe(15);
    expect(SURVIVAL_RUSH_CONFIG.startingGrenades).toBe(3);
    expect(SURVIVAL_RUSH_CONFIG.startingGrenades).toBeLessThanOrEqual(5);
    expect(SURVIVAL_RUSH_CONFIG.infiniteReserveAmmo).toBe(true);
    expect(SURVIVAL_RUSH_CONFIG.completionBonusPoints).toBe(500);
    expect(SURVIVAL_RUSH_CONFIG.waveIntervalSec).toBe(30);
    expect(SURVIVAL_RUSH_CONFIG.tiers).toHaveLength(5);

    const validation = validateConfigurations();
    expect(validation.valid).toBe(true);
    expect(validation.summary.targetCount).toBe(33);
  });

  it('M2-DIR-01: SurvivalWaveDirector draws mixed Animal & Fruit/Veggie targets from all 33 approved archetypes and escalates waves/directions', () => {
    const engine = new GameplayEngine(['basic-blaster'], 'basic-blaster', DEFAULT_WORLD_CONFIG);
    expect(engine.loadSurvivalSession('survival-rush')).toBe(true);
    engine.targets.configureDynamicMode(4);

    const director = new SurvivalWaveDirector(SURVIVAL_RUSH_CONFIG);
    const seenModes = new Set<string>();
    const seenDirections = new Set<string>();
    const seenTargets = new Set<string>();

    // Phase 1 (<60s): upper & side directions only, maxTargetHp 1
    let stepRoll = 0;
    const randSpy = vi.spyOn(Math, 'random').mockImplementation(() => {
      stepRoll = (stepRoll + 0.031) % 0.999;
      return stepRoll;
    });

    try {
      for (let sec = 0; sec < 55; sec += 0.5) {
        const res = director.update(500, sec, { accuracyPercent: 70, combo: 2 }, engine.targets);
        expect(res.waveNumber).toBeLessThanOrEqual(2);
        const targetUpdate = engine.targets.update(50);
        expect(targetUpdate.escaped.length).toBeGreaterThanOrEqual(0);
        for (const t of engine.targets.getActiveTargets()) {
          seenModes.add(t.definition.modeId);
          seenDirections.add(t.direction);
          seenTargets.add(t.definition.targetId);
          expect(['top', 'left', 'right', 'top-left', 'top-right']).toContain(t.direction);
          t.active = false;
        }
      }

      // Phase 2+ (>=60s): unlocks lower-origin entries and escalates through Wave 10
      let reachedWave10 = false;
      for (let sec = 60; sec <= 295; sec += 1) {
        const res = director.update(1000, sec, { accuracyPercent: 90, combo: 10 }, engine.targets);
        if (res.waveNumber === 10) reachedWave10 = true;
        engine.targets.update(50);
        for (const t of engine.targets.getActiveTargets()) {
          seenModes.add(t.definition.modeId);
          seenDirections.add(t.direction);
          seenTargets.add(t.definition.targetId);
          t.active = false;
        }
      }

      expect(reachedWave10).toBe(true);
      expect(seenModes.has('animal-kingdom')).toBe(true);
      expect(seenModes.has('fruit-veggie-world')).toBe(true);
      expect(seenDirections.has('bottom')).toBe(true);
      expect(seenDirections.has('bottom-left')).toBe(true);
      expect(seenDirections.has('bottom-right')).toBe(true);
      expect(seenTargets.size).toBeGreaterThanOrEqual(20);
      expect(TARGET_CATALOG.filter((t) => t.enabled)).toHaveLength(33);
    } finally {
      randSpy.mockRestore();
    }
  });

  it('M2-ENG-01: Survival Rush enforces 12-round magazine + reload cycle with infinite reserve ammo, equal 1-shot baseline, and grenade rules', () => {
    const engine = new GameplayEngine(
      ['basic-blaster', 'double-barrel', 'rapid-shooter', 'precision-blaster'],
      'rapid-shooter',
      DEFAULT_WORLD_CONFIG
    );
    expect(engine.loadSurvivalSession('survival-rush')).toBe(true);
    expect(engine.getState()).toBe('Ready');
    expect(engine.getSessionKind()).toBe('survival-rush');
    expect(engine.weapons.isInfiniteReserve()).toBe(true);
    expect(engine.grenades.getInventory()).toBe(3);

    engine.startPlaying();
    expect(engine.getHudSnapshot().infiniteReserveAmmo).toBe(true);
    expect(engine.getHudSnapshot().timeRemainingSec).toBe(300);

    // Fire 12 shots -> magazine empties, infinite reserve requires manual/auto reload
    for (let i = 0; i < 12; i++) {
      engine.step(20, { moveDirection: 0, aimWorldX: 640, aimWorldY: 180, fireTriggered: true });
      for (let w = 0; w < 6; w++) {
        engine.step(40, { moveDirection: 0 });
      }
    }
    expect(engine.weapons.getMagazineAmmo()).toBe(0);

    // Next click triggers reload and blocks firing until reloadDurationMs (1050ms) elapses
    engine.step(20, { moveDirection: 0, aimWorldX: 640, aimWorldY: 180, fireTriggered: true });
    expect(engine.weapons.getIsReloading()).toBe(true);

    for (let t = 0; t < 24; t++) {
      engine.step(50, { moveDirection: 0 });
    }
    expect(engine.weapons.getIsReloading()).toBe(false);
    expect(engine.weapons.getMagazineAmmo()).toBe(12);
    expect(engine.getHudSnapshot().infiniteReserveAmmo).toBe(true);

    // Below-plane shots remain blocked without spending ammo
    const ammoBeforeRejected = engine.weapons.getMagazineAmmo();
    engine.step(16, {
      moveDirection: 0,
      aimWorldX: engine.gun.x + 20,
      aimWorldY: engine.gun.firingOriginY + 45,
      fireTriggered: true,
    });
    expect(engine.weapons.getMagazineAmmo()).toBe(ammoBeforeRejected);

    // Grenade hits add score without inflating shot accuracy
    engine.targets.clearAll();
    const apple = engine.targets.spawnTarget('apple', 'left', 1, 0.5)!;
    apple.pathType = 'linear';
    apple.x = 640;
    apple.y = 260;
    apple.vx = 0;
    apple.vy = 0;
    const shotsBeforeGrenade = engine.scoring.getShotsFired();
    const hitsBeforeGrenade = engine.scoring.getIndividualShotHits();

    engine.step(16, { moveDirection: 0, aimWorldX: 640, aimWorldY: 260, grenadeTriggered: true });
    for (let i = 0; i < 15; i++) {
      engine.step(40, { moveDirection: 0 });
    }

    expect(engine.grenades.getInventory()).toBe(2);
    expect(engine.scoring.getTargetsAffectedByGrenades()).toBe(1);
    expect(engine.scoring.getShotsFired()).toBe(shotsBeforeGrenade);
    expect(engine.scoring.getIndividualShotHits()).toBe(hitsBeforeGrenade);
  });

  it('M2-END-01: Surviving 300s awards +500 Rush bonus; exceeding 15 escapes ends Survival Rush as failed', () => {
    let completedSummary: SurvivalResultSummary | null = null;
    const winEngine = new GameplayEngine(['basic-blaster'], 'basic-blaster', DEFAULT_WORLD_CONFIG, {
      onSurvivalEnd: (s) => {
        completedSummary = s;
      },
    });
    winEngine.loadSurvivalSession('survival-rush');
    winEngine.startPlaying();

    // Advance 300 seconds in clamped steps while keeping escapes cleared
    for (let i = 0; i < 6010; i++) {
      winEngine.step(50, { moveDirection: 0 });
      for (const active of winEngine.targets.getActiveTargets()) {
        active.active = false;
      }
      if (winEngine.getState() === 'Results') break;
    }

    expect(completedSummary).not.toBeNull();
    expect(completedSummary!.completed).toBe(true);
    expect(completedSummary!.completionBonusPoints).toBe(500);
    expect(completedSummary!.finalScore).toBeGreaterThanOrEqual(500);
    expect(completedSummary!.waveReached).toBe(10);

    // Failure on > 15 escapes
    let failedSummary: SurvivalResultSummary | null = null;
    const failEngine = new GameplayEngine(['basic-blaster'], 'basic-blaster', DEFAULT_WORLD_CONFIG, {
      onSurvivalEnd: (s) => {
        failedSummary = s;
      },
    });
    failEngine.loadSurvivalSession('survival-rush');
    failEngine.startPlaying();

    for (let e = 0; e < 16; e++) {
      failEngine.scoring.recordTargetEscaped(`esc_${e}`);
    }
    failEngine.step(50, { moveDirection: 0 });

    expect(failedSummary).not.toBeNull();
    expect(failedSummary!.completed).toBe(false);
    expect(failedSummary!.failureReason).toBe('escapes');
    expect(failedSummary!.completionBonusPoints).toBe(0);
    expect(failedSummary!.targetsEscaped).toBe(16);
  });

  it('M2-PROG-01: Survival Rush records remain 100% isolated from campaign modes, qualifying accuracy levels, and weapon achievements', async () => {
    const prog = new ProgressionManager();
    const initial = createFreshSaveData();

    const rushSummary: SurvivalResultSummary = {
      sessionKind: 'survival-rush',
      modeId: 'survival-rush',
      displayName: 'Survival Rush',
      completed: true,
      finalScore: 4250,
      baseHitPoints: 1200,
      targetBonusPoints: 2100,
      comboBonusPoints: 350,
      completionBonusPoints: 500,
      grenadeScorePoints: 100,
      durationSec: 300,
      waveReached: 10,
      targetsHit: 42,
      targetsDestroyed: 40,
      targetsEscaped: 4,
      shotsFired: 45,
      individualShotHits: 41,
      misses: 4,
      accuracyPercent: 91.1,
      bestStreak: 14,
      grenadesUsed: 2,
      targetsAffectedByGrenades: 3,
      weaponUsed: 'precision-blaster',
      isNewPersonalBest: true,
      previousBestScore: 0,
    };

    const outcome = prog.applySurvivalResult(initial, rushSummary);
    const updated = outcome.updatedSave;

    // Survival record updated cleanly
    expect(updated.survivalRecords?.survivalRush.runsPlayed).toBe(1);
    expect(updated.survivalRecords?.survivalRush.completions).toBe(1);
    expect(updated.survivalRecords?.survivalRush.bestScore).toBe(4250);
    expect(updated.survivalRecords?.survivalRush.bestWave).toBe(10);
    expect(updated.survivalRecords?.endlessMarathon.runsPlayed).toBe(0);

    // Campaign state completely untouched
    expect(updated.highestGlobalLevelCompleted).toBe(0);
    expect(updated.qualifyingLevels85).toEqual([]);
    expect(updated.qualifyingLevels90).toEqual([]);
    expect(updated.unlockedWeapons).toEqual(initial.unlockedWeapons);
    expect(updated.modes).toEqual(initial.modes);
    expect(updated.lifetimeStats).toEqual(initial.lifetimeStats);
    expect(updated.achievements).toEqual(initial.achievements);

    // Verify Standalone SaveManager persistence round-trip
    const localMem = createMemoryStorage();
    const standaloneMgr = new SaveManager(localMem);
    await standaloneMgr.saveActive(updated);
    const reloadedStandalone = await standaloneMgr.initializePersistence('standalone', null);
    expect(reloadedStandalone.source).toBe('primary');
    expect(reloadedStandalone.data.survivalRecords?.survivalRush.bestScore).toBe(4250);
    expect(localMem.getItem(PRIMARY_SAVE_KEY)).not.toBeNull();

    // Verify CrazyGames Data Module round-trip with ZERO LocalStorage writes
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
    store.launchSurvivalMode('survival-rush', true);
    expect(store.getSnapshot().screen).toBe('gameplay');
    expect(store.getSnapshot().hud.sessionKind).toBe('survival-rush');

    store.togglePause();
    expect(store.getSnapshot().hud.gameplayState).toBe('Paused');
    expect(store.selectWeapon('double-barrel')).toBe(true);

    // Restart from pause keeps Survival Rush active (never falls back to campaign L1)
    store.restartCurrentLevel();
    expect(store.getSnapshot().hud.sessionKind).toBe('survival-rush');
    expect(store.getSnapshot().hud.gameplayState).toBe('Ready');

    // Triggering survival end flushes save directly to CrazyGames Data Module with 0 local writes
    store.startActiveLevel();
    for (let e = 0; e < 16; e++) {
      store.engine.scoring.recordTargetEscaped(`store_esc_${e}`);
    }
    store.engine.step(40, { moveDirection: 0 });

    expect(store.getSnapshot().hud.gameplayState).toBe('Results');
    expect(store.getSnapshot().lastSurvivalResult?.completed).toBe(false);
    expect(store.getSnapshot().save.survivalRecords?.survivalRush.runsPlayed).toBe(1);
    expect(cgMap.has(PLATFORM_DATA_KEY)).toBe(true);
    expect(cgMem.setCount).toBe(0);
    store.dispose();
  });
});
