import { describe, expect, it } from 'vitest';
import { DEFAULT_WORLD_CONFIG } from '../config/provisional-defaults';
import type { LevelResultSummary, ModeId } from '../config/types';
import { validateConfigurations } from '../config/validator';
import {
  ALL_LEGACY_LEVEL_MAPPINGS,
  LEGACY_MODE_IDS,
  mapLegacyLevelToV2,
} from '../data/level-migration-map';
import { ALL_LEVELS, getChapterLevels, getLevelDefinition, LEVELS_BY_MODE } from '../data/levels';
import { CHAPTERS_BY_MODE, GAME_MODES } from '../data/modes';
import {
  ACHIEVEMENT_WEAPON_IDS,
  EQUAL_WEAPON_GAMEPLAY_BASELINE,
  STARTING_WEAPON_IDS,
  WEAPON_CATALOG,
} from '../data/weapons';
import { migrateSaveData } from '../persistence/migrations';
import {
  BACKUP_SAVE_KEY,
  PLATFORM_DATA_KEY,
  PRIMARY_SAVE_KEY,
  SaveManager,
  type StorageLike,
} from '../persistence/save-manager';
import { computeLegacyV1Checksum, createFreshSaveData } from '../persistence/save-schema';
import { CrazyGamesAdapter } from '../platform/crazygames-adapter';
import { GameStore } from '../state/game-store';
import { GameplayEngine } from '../systems/gameplay-engine';
import { ProgressionManager } from '../systems/progression-manager';

function createMemoryStorage(): StorageLike & { map: Map<string, string> } {
  const map = new Map<string, string>();
  return {
    map,
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => {
      map.set(k, v);
    },
    removeItem: (k) => {
      map.delete(k);
    },
  };
}

/** Builds a valid, checksum-signed v1.0 legacy save record (5 modes, 5 weapons). */
function buildValidLegacyV1Save(overrides?: {
  selectedWeapon?: string;
  unlockedWeapons?: string[];
  highestGlobalLevelCompleted?: number;
  modes?: Partial<
    Record<
      'herbivores' | 'carnivores' | 'omnivores' | 'fruits' | 'vegetables',
      {
        highestUnlockedLevel?: number;
        completedLevels?: Record<number, { bestScore: number; bestAccuracy: number; completions: number }>;
        stats?: Partial<{
          gamesPlayed: number;
          levelsCompleted: number;
          totalScore: number;
          totalHits: number;
          totalShots: number;
          totalGrenadesUsed: number;
          totalGrenadeTargets: number;
          bestStreak: number;
        }>;
      }
    >
  >;
  achievements?: Record<string, { unlocked: boolean; unlockedAt?: string; progress: number }>;
  totalScore?: number;
}): Record<string, unknown> {
  const emptyMode = () => ({
    highestUnlockedLevel: 1,
    completedLevels: {} as Record<number, { bestScore: number; bestAccuracy: number; completions: number }>,
    stats: {
      gamesPlayed: 0,
      levelsCompleted: 0,
      totalScore: 0,
      totalHits: 0,
      totalShots: 0,
      totalGrenadesUsed: 0,
      totalGrenadeTargets: 0,
      bestStreak: 0,
    },
  });

  const modes: Record<string, ReturnType<typeof emptyMode>> = {
    herbivores: emptyMode(),
    carnivores: emptyMode(),
    omnivores: emptyMode(),
    fruits: emptyMode(),
    vegetables: emptyMode(),
  };

  if (overrides?.modes) {
    for (const [mKey, patch] of Object.entries(overrides.modes)) {
      if (!patch) continue;
      modes[mKey] = {
        highestUnlockedLevel: patch.highestUnlockedLevel ?? 1,
        completedLevels: patch.completedLevels ?? {},
        stats: {
          ...modes[mKey].stats,
          ...(patch.stats ?? {}),
        },
      };
    }
  }

  const base: Record<string, unknown> = {
    schemaVersion: 1,
    savedAt: '2026-12-01T10:00:00.000Z',
    selectedWeapon: overrides?.selectedWeapon ?? 'basic-rifle',
    unlockedWeapons: overrides?.unlockedWeapons ?? ['basic-rifle'],
    highestGlobalLevelCompleted: overrides?.highestGlobalLevelCompleted ?? 0,
    modes,
    achievements: overrides?.achievements ?? {
      'first-target-hit': { unlocked: false, progress: 0 },
      'perfect-round': { unlocked: false, progress: 0 },
    },
    lifetimeStats: {
      totalScore: overrides?.totalScore ?? 0,
      totalShotsFired: 100,
      totalIndividualHits: 90,
      totalMisses: 10,
      totalTargetsDestroyed: 85,
      totalTargetsEscaped: 3,
      totalGrenadesUsed: 4,
      totalGrenadeTargetsAffected: 9,
      perfectRounds: 2,
      bestStreak: 12,
      bestAccuracy: 95,
      playTimeSec: 420,
    },
    settings: {
      musicVolume: 0.4,
      sfxVolume: 0.8,
      musicMuted: false,
      sfxMuted: false,
      aimSensitivity: 1.2,
      aimGuideEnabled: true,
      quality: 'high',
      mobileDragRail: true,
    },
  };

  return {
    ...base,
    checksum: computeLegacyV1Checksum(base),
  };
}

function makeLevelResult(
  modeId: ModeId,
  levelNumber: number,
  options?: Partial<LevelResultSummary>
): LevelResultSummary {
  const def = getLevelDefinition(modeId, levelNumber);
  return {
    levelId: def.levelId,
    modeId,
    levelNumber,
    chapterNumber: def.chapterNumber,
    chapterName: def.chapterName,
    chapterLevelNumber: def.chapterLevelNumber,
    completed: true,
    finalScore: 1500,
    baseHitPoints: 300,
    targetBonusPoints: 600,
    comboBonusPoints: 150,
    accuracyBonusPoints: 150,
    completionBonusPoints: 300,
    grenadeScorePoints: 0,
    durationSec: 22,
    targetsHit: 10,
    targetsDestroyed: 10,
    targetsEscaped: 0,
    shotsFired: 10,
    individualShotHits: 9,
    misses: 1,
    accuracyPercent: 90,
    bestStreak: 7,
    grenadesUsed: 0,
    targetsAffectedByGrenades: 0,
    weaponUsed: 'basic-blaster',
    grenadeRewardEarned: 0,
    newlyUnlockedWeapons: [],
    newlyUnlockedAchievements: [],
    isNewPersonalBest: false,
    previousBestScore: 0,
    ...options,
  };
}

describe('BlinkFireShot v1.1 — Two-Mode Consolidation, Six Weapons & Save Migration Suite', () => {
  // =========================================================================
  // 1. MODE & CHAPTER STRUCTURE TESTS
  // =========================================================================
  it('V11-MODES: Exactly 2 primary modes, 5 chapters/mode, 50 levels/chapter, 250/mode, 500 total unique IDs', () => {
    expect(GAME_MODES).toHaveLength(2);
    expect(GAME_MODES.map((m) => m.modeId)).toEqual(['animal-kingdom', 'fruit-veggie-world']);

    expect(CHAPTERS_BY_MODE['animal-kingdom'].map((c) => c.displayName)).toEqual([
      'Green Forest',
      'Savannah Adventure',
      'Wild Jungle',
      'Arctic Frontier',
      'Animal Kingdom Finale',
    ]);
    expect(CHAPTERS_BY_MODE['fruit-veggie-world'].map((c) => c.displayName)).toEqual([
      'Sunny Orchard',
      'Tropical Paradise',
      'Vegetable Farm',
      'Harvest Valley',
      'Fantasy Garden Finale',
    ]);

    expect(LEVELS_BY_MODE['animal-kingdom']).toHaveLength(250);
    expect(LEVELS_BY_MODE['fruit-veggie-world']).toHaveLength(250);
    expect(ALL_LEVELS).toHaveLength(500);

    const uniqueIds = new Set(ALL_LEVELS.map((l) => l.levelId));
    expect(uniqueIds.size).toBe(500);

    for (const mode of GAME_MODES) {
      for (const chNum of [1, 2, 3, 4, 5] as const) {
        const chLevels = getChapterLevels(mode.modeId, chNum);
        expect(chLevels).toHaveLength(50);
        expect(chLevels[0].chapterLevelNumber).toBe(1);
        expect(chLevels[49].chapterLevelNumber).toBe(50);
      }
    }

    // All 500 legacy level IDs have an explicit, valid v1.1 mapping (zero silent deletion)
    expect(ALL_LEGACY_LEVEL_MAPPINGS).toHaveLength(500);
    const legacyIdSet = new Set(ALL_LEGACY_LEVEL_MAPPINGS.map((m) => m.legacyLevelId));
    expect(legacyIdSet.size).toBe(500);
    for (const oldMode of LEGACY_MODE_IDS) {
      for (let lvl = 1; lvl <= 100; lvl++) {
        const mapped = mapLegacyLevelToV2(oldMode, lvl);
        expect(uniqueIds.has(mapped.newLevelId)).toBe(true);
      }
    }

    expect(validateConfigurations().valid).toBe(true);
  });

  // =========================================================================
  // 2. STARTING WEAPONS & EQUAL GAMEPLAY BEHAVIOR TESTS
  // =========================================================================
  it('V11-WEAPONS-STARTERS: 4 starting weapons available at Level 1 in both modes; all 6 share equal gameplay baseline', () => {
    const fresh = createFreshSaveData();
    expect(fresh.unlockedWeapons).toEqual([
      'basic-blaster',
      'double-barrel',
      'rapid-shooter',
      'precision-blaster',
    ]);
    expect(fresh.unlockedWeapons).not.toContain('advanced-blaster');
    expect(fresh.unlockedWeapons).not.toContain('elite-blaster');
    expect(STARTING_WEAPON_IDS).toHaveLength(4);
    expect(ACHIEVEMENT_WEAPON_IDS).toHaveLength(2);
    expect(WEAPON_CATALOG).toHaveLength(6);

    // Equal gameplay behavior baseline across all 6 weapons (visual/audio differentiation only)
    for (const w of WEAPON_CATALOG) {
      expect(w.projectileSpeed).toBe(EQUAL_WEAPON_GAMEPLAY_BASELINE.projectileSpeed);
      expect(w.fireIntervalMs).toBe(EQUAL_WEAPON_GAMEPLAY_BASELINE.fireIntervalMs);
      expect(w.reloadDurationMs).toBe(EQUAL_WEAPON_GAMEPLAY_BASELINE.reloadDurationMs);
      expect(w.magazineCapacity).toBe(EQUAL_WEAPON_GAMEPLAY_BASELINE.magazineCapacity);
      expect(w.aimStability).toBe(EQUAL_WEAPON_GAMEPLAY_BASELINE.aimStability);
      expect(w.allowHoldRepeat).toBe(false);
    }

    // All 4 starting weapons selectable & functional in both modes (1 projectile per click)
    const engine = new GameplayEngine(fresh.unlockedWeapons, fresh.selectedWeapon, DEFAULT_WORLD_CONFIG);
    for (const modeId of ['animal-kingdom', 'fruit-veggie-world'] as const) {
      for (const wId of STARTING_WEAPON_IDS) {
        engine.loadLevel(getLevelDefinition(modeId, 1));
        expect(engine.switchWeapon(wId)).toBe(true);
        expect(engine.weapons.getCurrentWeaponId()).toBe(wId);
        engine.startPlaying();
        engine.step(16, { moveDirection: 0, aimWorldX: 640, aimWorldY: 200, fireTriggered: true });
        expect(engine.projectiles.getActiveCount()).toBe(1);
        expect(engine.scoring.getShotsFired()).toBe(1);
      }
      // Locked achievement weapons cannot be selected prematurely
      engine.loadLevel(getLevelDefinition(modeId, 1));
      expect(engine.switchWeapon('advanced-blaster')).toBe(false);
      expect(engine.switchWeapon('elite-blaster')).toBe(false);
    }
  });

  // =========================================================================
  // 3. ACHIEVEMENT UNLOCK, DEDUPLICATION & ACCURACY RULES
  // =========================================================================
  it('V11-ACHIEVEMENTS: Sharp Shooter (25 unique >=85%) unlocks Advanced Blaster; Master Marksman (100 unique >=90%) unlocks Elite Blaster; replays, failed levels & grenade-only clears do not inflate count', () => {
    const prog = new ProgressionManager();
    let save = createFreshSaveData();

    // A. Failed levels with 100% accuracy MUST NOT count toward qualifying levels
    save = prog.applyLevelResult(
      save,
      makeLevelResult('animal-kingdom', 1, {
        completed: false,
        failureReason: 'timeout',
        shotsFired: 5,
        individualShotHits: 5,
        accuracyPercent: 100,
      })
    ).updatedSave;
    expect(save.qualifyingLevels85).toHaveLength(0);
    expect(save.qualifyingLevels90).toHaveLength(0);

    // B. Grenade-only completion (0 shots fired -> 0% shooting accuracy) MUST NOT qualify
    save = prog.applyLevelResult(
      save,
      makeLevelResult('animal-kingdom', 1, {
        completed: true,
        shotsFired: 0,
        individualShotHits: 0,
        misses: 0,
        grenadesUsed: 2,
        targetsAffectedByGrenades: 8,
        accuracyPercent: 0,
      })
    ).updatedSave;
    expect(save.qualifyingLevels85).toHaveLength(0);
    expect(save.qualifyingLevels90).toHaveLength(0);

    // C. Replaying the same level 30 times at 100% accuracy counts ONLY ONCE!
    for (let repeat = 0; repeat < 30; repeat++) {
      save = prog.applyLevelResult(
        save,
        makeLevelResult('animal-kingdom', 1, { accuracyPercent: 100 })
      ).updatedSave;
    }
    expect(save.qualifyingLevels85).toEqual(['animal-kingdom-001']);
    expect(save.qualifyingLevels90).toEqual(['animal-kingdom-001']);
    expect(save.unlockedWeapons).not.toContain('advanced-blaster');

    // D. Levels below 85% do not qualify
    save = prog.applyLevelResult(
      save,
      makeLevelResult('animal-kingdom', 2, { accuracyPercent: 84.9 })
    ).updatedSave;
    expect(save.qualifyingLevels85).toHaveLength(1);

    // E. Complete 24 more unique levels at 86% (total 25 unique >=85%, only 1 >=90%) -> unlocks Advanced Blaster ONLY
    let unlock25Outcome: ReturnType<ProgressionManager['applyLevelResult']> | null = null;
    for (let lvl = 2; lvl <= 25; lvl++) {
      unlock25Outcome = prog.applyLevelResult(
        save,
        makeLevelResult('animal-kingdom', lvl, { accuracyPercent: 86 })
      );
      save = unlock25Outcome.updatedSave;
    }
    expect(save.qualifyingLevels85).toHaveLength(25);
    expect(save.qualifyingLevels90).toHaveLength(1);
    expect(save.achievements['sharp-shooter'].unlocked).toBe(true);
    expect(save.unlockedWeapons).toContain('advanced-blaster');
    expect(unlock25Outcome!.enrichedResult.newlyUnlockedWeapons).toEqual(['advanced-blaster']);
    expect(save.unlockedWeapons).not.toContain('elite-blaster');

    // F. Completing another >=85% level MUST NOT trigger a duplicate Advanced Blaster unlock
    const dupCheck = prog.applyLevelResult(
      save,
      makeLevelResult('animal-kingdom', 26, { accuracyPercent: 88 })
    );
    save = dupCheck.updatedSave;
    expect(dupCheck.enrichedResult.newlyUnlockedWeapons).toEqual([]);
    expect(save.unlockedWeapons.filter((w) => w === 'advanced-blaster')).toHaveLength(1);

    // G. Complete 99 more unique levels across BOTH worlds at >=90% (total 100 unique >=90%) -> unlocks Elite Blaster!
    let unlock100Outcome: ReturnType<ProgressionManager['applyLevelResult']> | null = null;
    for (let lvl = 2; lvl <= 50; lvl++) {
      save = prog.applyLevelResult(
        save,
        makeLevelResult('animal-kingdom', lvl, { accuracyPercent: 92 })
      ).updatedSave;
    }
    // 50 unique in animal-kingdom now; add 50 unique in fruit-veggie-world -> reaches 100!
    for (let lvl = 1; lvl <= 50; lvl++) {
      unlock100Outcome = prog.applyLevelResult(
        save,
        makeLevelResult('fruit-veggie-world', lvl, { accuracyPercent: 95 })
      );
      save = unlock100Outcome.updatedSave;
    }

    expect(save.qualifyingLevels90).toHaveLength(100);
    expect(save.achievements['master-marksman'].unlocked).toBe(true);
    expect(save.unlockedWeapons).toContain('elite-blaster');
    expect(unlock100Outcome!.enrichedResult.newlyUnlockedWeapons).toEqual(['elite-blaster']);

    // H. Duplicate Elite Blaster unlock prevented on 101st qualifying level
    const dupElite = prog.applyLevelResult(
      save,
      makeLevelResult('fruit-veggie-world', 51, { accuracyPercent: 98 })
    );
    expect(dupElite.enrichedResult.newlyUnlockedWeapons).toEqual([]);
    expect(dupElite.updatedSave.unlockedWeapons.filter((w) => w === 'elite-blaster')).toHaveLength(1);
  });

  // =========================================================================
  // 4. SAVE MIGRATION MATRIX (v1 -> v2, LOCAL & CRAZYGAMES)
  // =========================================================================
  it('V11-MIGRATION-5MODES: Migrates existing 5-mode v1 save with partial progress, Finale overlap merge, weapons, achievements, and persists v2 cleanly across reload', async () => {
    const legacyV1 = buildValidLegacyV1Save({
      selectedWeapon: 'advanced-shooter',
      unlockedWeapons: ['basic-rifle', 'double-barrel', 'rapid-shooter', 'advanced-shooter'],
      highestGlobalLevelCompleted: 85,
      totalScore: 42500,
      modes: {
        herbivores: {
          highestUnlockedLevel: 86,
          completedLevels: {
            1: { bestScore: 1200, bestAccuracy: 92, completions: 2 },
            // Finale collision test: herbivores-081 maps to animal-kingdom-201 (paired with carnivores-051!)
            81: { bestScore: 3100, bestAccuracy: 88, completions: 2 },
          },
          stats: { gamesPlayed: 10, totalScore: 15000, totalHits: 120, totalShots: 130, bestStreak: 9 },
        },
        carnivores: {
          highestUnlockedLevel: 52,
          completedLevels: {
            // Maps to animal-kingdom-201 — should merge max score (4200), max acc (94), sum completions (5)!
            51: { bestScore: 4200, bestAccuracy: 94, completions: 3 },
          },
          stats: { gamesPlayed: 6, totalScore: 9500, totalHits: 80, totalShots: 88, bestStreak: 11 },
        },
        omnivores: {
          highestUnlockedLevel: 15,
          completedLevels: {
            10: { bestScore: 1800, bestAccuracy: 86, completions: 1 }, // maps to animal-kingdom-040
          },
          stats: { gamesPlayed: 4, totalScore: 5000, totalHits: 40, totalShots: 45, bestStreak: 6 },
        },
        fruits: {
          highestUnlockedLevel: 100,
          completedLevels: Object.fromEntries(
            Array.from({ length: 100 }, (_, i) => [
              i + 1,
              { bestScore: 2000 + i * 10, bestAccuracy: 91, completions: 1 },
            ])
          ),
          stats: { gamesPlayed: 100, totalScore: 250000, totalHits: 900, totalShots: 980, bestStreak: 15 },
        },
        vegetables: {
          highestUnlockedLevel: 12,
          completedLevels: {
            5: { bestScore: 1900, bestAccuracy: 82, completions: 1 }, // maps to fruit-veggie-world-105
          },
          stats: { gamesPlayed: 5, totalScore: 6000, totalHits: 50, totalShots: 60, bestStreak: 5 },
        },
      },
      achievements: {
        'first-target-hit': { unlocked: true, unlockedAt: '2026-11-20T12:00:00.000Z', progress: 1 },
        'perfect-round': { unlocked: true, unlockedAt: '2026-11-21T12:00:00.000Z', progress: 2 },
      },
    });

    const storage = createMemoryStorage();
    storage.setItem(PRIMARY_SAVE_KEY, JSON.stringify(legacyV1));

    const mgr = new SaveManager(storage);
    const load1 = await mgr.initializePersistence('standalone', null);
    expect(load1.migratedLegacySave).toBe(true);
    expect(load1.data.schemaVersion).toBe(3);

    // Weapons: 4 starters + preserved advanced-blaster (mapped from advanced-shooter); selectedWeapon mapped!
    expect(load1.data.selectedWeapon).toBe('advanced-blaster');
    expect(load1.data.unlockedWeapons).toContain('basic-blaster');
    expect(load1.data.unlockedWeapons).toContain('double-barrel');
    expect(load1.data.unlockedWeapons).toContain('rapid-shooter');
    expect(load1.data.unlockedWeapons).toContain('precision-blaster');
    expect(load1.data.unlockedWeapons).toContain('advanced-blaster');

    // Finale overlap merge (herbivores-081 + carnivores-051 -> animal-kingdom-201) without duplicate count
    const merged201 = load1.data.modes['animal-kingdom'].completedLevels[201];
    expect(merged201).toBeDefined();
    expect(merged201.bestScore).toBe(4200);
    expect(merged201.bestAccuracy).toBe(94);
    expect(merged201.completions).toBe(5);
    expect(load1.data.modes['animal-kingdom'].highestUnlockedLevel).toBeGreaterThanOrEqual(202);

    // Fully completed legacy fruits (1..100) + vegetables-005 (105) -> fruit-veggie-world has 101 unique cleared & unlocks Ch3!
    expect(Object.keys(load1.data.modes['fruit-veggie-world'].completedLevels)).toHaveLength(101);
    expect(load1.data.modes['fruit-veggie-world'].highestUnlockedLevel).toBeGreaterThanOrEqual(112);

    // Qualifying accuracy arrays seeded automatically from migrated completed levels -> unlocks Elite Blaster too since 100+ levels >=90%!
    expect(load1.data.qualifyingLevels90.length).toBeGreaterThanOrEqual(100);
    expect(load1.data.achievements['sharp-shooter'].unlocked).toBe(true);
    expect(load1.data.achievements['master-marksman'].unlocked).toBe(true);
    expect(load1.data.unlockedWeapons).toContain('elite-blaster');

    // Existing achievements preserved with original timestamps
    expect(load1.data.achievements['first-target-hit'].unlocked).toBe(true);
    expect(load1.data.achievements['first-target-hit'].unlockedAt).toBe('2026-11-20T12:00:00.000Z');
    expect(load1.data.achievements['perfect-round'].unlocked).toBe(true);

    // Original v1 record backed up safely & primary updated to v2; reloading reads v2 directly
    expect(storage.getItem(BACKUP_SAVE_KEY)).toBe(JSON.stringify(legacyV1));
    const mgrReload = new SaveManager(storage);
    const load2 = await mgrReload.initializePersistence('standalone', null);
    expect(load2.migratedLegacySave).toBe(false);
    expect(load2.data.schemaVersion).toBe(3);
    expect(load2.data.selectedWeapon).toBe('advanced-blaster');
  });

  it('V11-MIGRATION-CRAZYGAMES: Upgrades valid v1 save stored inside CrazyGames Data Module to v2 without overwriting with empty local data', async () => {
    const legacyV1 = buildValidLegacyV1Save({
      selectedWeapon: 'elite-rifle',
      unlockedWeapons: ['basic-rifle', 'double-barrel', 'rapid-shooter', 'advanced-shooter', 'elite-rifle'],
      highestGlobalLevelCompleted: 100,
      modes: {
        vegetables: {
          highestUnlockedLevel: 100,
          completedLevels: {
            100: { bestScore: 5500, bestAccuracy: 96, completions: 2 }, // maps to fruit-veggie-world-200 -> unlocks 201!
          },
        },
      },
    });

    const cgMap = new Map<string, string>();
    cgMap.set(PLATFORM_DATA_KEY, JSON.stringify(legacyV1));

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
    await cgAdapter.init();

    const localStorage = createMemoryStorage();
    const store = new GameStore({
      storage: localStorage,
      platform: cgAdapter,
      settingsSaveDebounceMs: 0,
    });
    await store.bootstrap();

    const snap = store.getSnapshot();
    expect(snap.save.schemaVersion).toBe(3);
    expect(snap.save.selectedWeapon).toBe('elite-blaster');
    expect(snap.save.unlockedWeapons).toContain('elite-blaster');
    expect(snap.save.modes['fruit-veggie-world'].completedLevels[200]?.bestScore).toBe(5500);
    expect(snap.save.modes['fruit-veggie-world'].highestUnlockedLevel).toBe(201);

    // Persisted upgraded v2 record back into CrazyGames Data Module, zero local writes
    const storedPlatform = JSON.parse(cgMap.get(PLATFORM_DATA_KEY) ?? '{}');
    expect(storedPlatform.schemaVersion).toBe(3);
    expect(localStorage.map.size).toBe(0);

    // Corrupt v1 record still rejected cleanly by migrateSaveData
    expect(migrateSaveData({ ...legacyV1, checksum: 'deadbeef' })).toBeNull();

    store.dispose();
  });
});
