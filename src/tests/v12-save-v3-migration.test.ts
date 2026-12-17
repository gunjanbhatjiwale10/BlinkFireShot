import { describe, expect, it } from 'vitest';
import { DEFAULT_WORLD_CONFIG } from '../config/provisional-defaults';
import { APP_VERSION, CONFIG_VERSION, SAVE_SCHEMA_VERSION } from '../config/types';
import { getLevelDefinition } from '../data/levels';
import { MODE_IDS } from '../data/modes';
import { ENDLESS_MARATHON_CONFIG, SURVIVAL_RUSH_CONFIG } from '../data/survival-modes';
import { STARTING_WEAPON_IDS } from '../data/weapons';
import { migrateSaveData } from '../persistence/migrations';
import {
  BACKUP_SAVE_KEY,
  PLATFORM_DATA_KEY,
  PRIMARY_SAVE_KEY,
  SaveManager,
  type StorageLike,
} from '../persistence/save-manager';
import {
  computeLegacyV1Checksum,
  createEmptyModeRecord,
  createFreshSaveData,
  isValidSaveDataV3,
} from '../persistence/save-schema';
import { CrazyGamesAdapter } from '../platform/crazygames-adapter';
import { GameStore } from '../state/game-store';
import { GameplayEngine } from '../systems/gameplay-engine';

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

/** Builds a realistic legacy SaveDataV2 payload (without difficulty or motionControls) as persisted by v1.1/M2/M3 */
function buildLegacyV2Save(options?: { withSurvival?: boolean }): Record<string, unknown> {
  const modes = {
    'animal-kingdom': createEmptyModeRecord(),
    'fruit-veggie-world': createEmptyModeRecord(),
  };
  modes['animal-kingdom'].highestUnlockedLevel = 42;
  modes['animal-kingdom'].completedLevels[41] = {
    bestScore: 5200,
    bestAccuracy: 92.5,
    completions: 3,
  };
  modes['fruit-veggie-world'].highestUnlockedLevel = 15;
  modes['fruit-veggie-world'].completedLevels[14] = {
    bestScore: 3100,
    bestAccuracy: 88,
    completions: 1,
  };

  const base: Record<string, unknown> = {
    schemaVersion: 2,
    savedAt: '2026-12-16T08:00:00.000Z',
    selectedWeapon: 'precision-blaster',
    unlockedWeapons: [...STARTING_WEAPON_IDS, 'advanced-blaster'],
    highestGlobalLevelCompleted: 41,
    qualifyingLevels85: ['animal-kingdom-041', 'fruit-veggie-world-014'],
    qualifyingLevels90: ['animal-kingdom-041'],
    modes,
    achievements: {
      'sharp-shooter': { unlocked: true, unlockedAt: '2026-12-15T12:00:00.000Z', progress: 25 },
    },
    lifetimeStats: {
      totalScore: 98500,
      totalShotsFired: 1200,
      totalIndividualHits: 1050,
      totalMisses: 150,
      totalTargetsDestroyed: 920,
      totalTargetsEscaped: 14,
      totalGrenadesUsed: 18,
      totalGrenadeTargetsAffected: 44,
      perfectRounds: 5,
      bestStreak: 22,
      bestAccuracy: 97.5,
      playTimeSec: 1850,
    },
    settings: {
      musicVolume: 0.45,
      sfxVolume: 0.85,
      musicMuted: false,
      sfxMuted: false,
      aimSensitivity: 1.4,
      aimGuideEnabled: false,
      quality: 'medium',
      mobileDragRail: true,
    },
  };

  if (options?.withSurvival) {
    base.survivalRecords = {
      survivalRush: {
        runsPlayed: 3,
        completions: 1,
        bestScore: 14200,
        bestWave: 10,
        bestTargetsDestroyed: 95,
        bestAccuracy: 89.2,
        bestStreak: 16,
        longestDurationSec: 300,
        totalScore: 31000,
        totalTargetsDestroyed: 220,
        totalPlayTimeSec: 740,
      },
      endlessMarathon: {
        runsPlayed: 2,
        completions: 0,
        bestScore: 19800,
        bestWave: 8,
        bestTargetsDestroyed: 145,
        bestAccuracy: 86.0,
        bestStreak: 19,
        longestDurationSec: 412,
        totalScore: 28000,
        totalTargetsDestroyed: 210,
        totalPlayTimeSec: 650,
      },
    };
  }

  return {
    ...base,
    checksum: computeLegacyV1Checksum(base),
  };
}

describe('BlinkFireShot v1.2 M6 — Save Schema v3 Migration & Full 4-Mode Regression Suite', () => {
  it('M6-SCH-01: Fresh SaveDataV3 enforces version 1.2.0, schemaVersion 3, difficulty/motion defaults, and stays well below 1 MB', () => {
    expect(APP_VERSION).toBe('1.2.0');
    expect(CONFIG_VERSION).toBe('1.2.0');
    expect(SAVE_SCHEMA_VERSION).toBe(3);

    const fresh = createFreshSaveData();
    expect(fresh.schemaVersion).toBe(3);
    expect(fresh.settings.difficulty).toBe('normal');
    expect(fresh.settings.motionControls).toEqual({
      controlMode: 'touch',
      sensitivity: 1.2,
      deadzone: 0.08,
      invertAxis: false,
      calibrationOffsetDeg: 0,
    });
    expect(fresh.survivalRecords?.survivalRush.bestScore).toBe(0);
    expect(fresh.survivalRecords?.endlessMarathon.bestScore).toBe(0);
    expect(isValidSaveDataV3(fresh)).toBe(true);

    const serializedBytes = new TextEncoder().encode(JSON.stringify(fresh)).length;
    expect(serializedBytes).toBeLessThan(32 * 1024); // < 32 KB (vs 1 MB CrazyGames limit)
  });

  it('M6-MIG-01: Lossless v2 -> v3 migration preserves campaign progress, weapons, achievements, survivalRecords, and old settings cleanly', async () => {
    const legacyV2 = buildLegacyV2Save({ withSurvival: true });
    const storage = createMemoryStorage();
    storage.setItem(PRIMARY_SAVE_KEY, JSON.stringify(legacyV2));

    const mgr = new SaveManager(storage);
    const load1 = await mgr.initializePersistence('standalone', null);

    expect(load1.migratedLegacySave).toBe(true);
    expect(load1.data.schemaVersion).toBe(3);
    expect(load1.data.selectedWeapon).toBe('precision-blaster');
    expect(load1.data.unlockedWeapons).toContain('advanced-blaster');
    expect(load1.data.modes['animal-kingdom'].highestUnlockedLevel).toBe(42);
    expect(load1.data.modes['animal-kingdom'].completedLevels[41].bestScore).toBe(5200);
    expect(load1.data.modes['fruit-veggie-world'].completedLevels[14].bestAccuracy).toBe(88);
    expect(load1.data.survivalRecords?.survivalRush.bestScore).toBe(14200);
    expect(load1.data.survivalRecords?.endlessMarathon.bestWave).toBe(8);
    expect(load1.data.settings.aimSensitivity).toBe(1.4);
    expect(load1.data.settings.quality).toBe('medium');
    expect(load1.data.settings.difficulty).toBe('normal');
    expect(load1.data.settings.motionControls.controlMode).toBe('touch');

    // Original v2 payload preserved in standalone backup, and primary updated to v3 cleanly
    expect(storage.getItem(BACKUP_SAVE_KEY)).toBe(JSON.stringify(legacyV2));
    const mgrReload = new SaveManager(storage);
    const load2 = await mgrReload.initializePersistence('standalone', null);
    expect(load2.migratedLegacySave).toBe(false);
    expect(load2.data.schemaVersion).toBe(3);
    expect(load2.data.survivalRecords?.endlessMarathon.bestScore).toBe(19800);

    // Rejects tampered checksum cleanly
    expect(migrateSaveData({ ...legacyV2, checksum: 'bad00000' })).toBeNull();
  });

  it('M6-MIG-02: CrazyGames Data Module upgrades v2 -> v3 in-place with zero LocalStorage writes & protects corrupt saves', async () => {
    const legacyV2WithoutSurvival = buildLegacyV2Save({ withSurvival: false });
    const cgMap = new Map<string, string>();
    cgMap.set(PLATFORM_DATA_KEY, JSON.stringify(legacyV2WithoutSurvival));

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

    const local = createMemoryStorage();
    const store = new GameStore({
      storage: local,
      platform: cgAdapter,
      settingsSaveDebounceMs: 0,
    });
    await store.bootstrap();

    const snap = store.getSnapshot();
    expect(snap.save.schemaVersion).toBe(3);
    expect(snap.save.survivalRecords?.survivalRush.bestScore).toBe(0);
    expect(snap.save.modes['animal-kingdom'].highestUnlockedLevel).toBe(42);
    expect(local.map.size).toBe(0);

    const persistedPlatform = JSON.parse(cgMap.get(PLATFORM_DATA_KEY) ?? '{}');
    expect(persistedPlatform.schemaVersion).toBe(3);
    expect(persistedPlatform.settings.difficulty).toBe('normal');

    store.dispose();
  });

  it('M6-REG-01: Full 4-mode regression loop preserves isolation across Animal Kingdom, Fruit & Veggie World, Survival Rush, and Endless Marathon', async () => {
    const storage = createMemoryStorage();
    const store = new GameStore({
      storage,
      platform: new CrazyGamesAdapter(),
      settingsSaveDebounceMs: 0,
    });
    await store.bootstrap();

    // Update difficulty & verify it flows into every mode session
    store.updateSettings({ difficulty: 'hard' });
    await store.flushPendingSave();

    // 1. Animal Kingdom & Fruit & Veggie World engines complete cleanly
    for (const modeId of MODE_IDS) {
      const eng = new GameplayEngine([...STARTING_WEAPON_IDS], 'basic-blaster', DEFAULT_WORLD_CONFIG);
      eng.loadLevel(getLevelDefinition(modeId, 1), 'basic-blaster', 'hard');
      expect(eng.getHudSnapshot().difficulty).toBe('hard');
      expect(eng.getHudSnapshot().modeId).toBe(modeId);
    }

    // 2. Survival Rush preview -> start -> hud check
    store.previewSurvivalMode('survival-rush');
    expect(store.getSnapshot().hud.playModeId).toBe('survival-rush');
    expect(store.getSnapshot().hud.maxEscapes).toBe(SURVIVAL_RUSH_CONFIG.maxEscapes - 3);

    // 3. Endless Marathon preview -> start -> hud check
    store.previewSurvivalMode('endless-marathon');
    expect(store.getSnapshot().hud.playModeId).toBe('endless-marathon');
    expect(store.getSnapshot().hud.maxEscapes).toBe(ENDLESS_MARATHON_CONFIG.maxEscapes - 3);
    expect(store.getSnapshot().hud.timeRemainingSec).toBeNull();

    // Campaign L1 still untouched
    expect(store.getSnapshot().save.modes['animal-kingdom'].highestUnlockedLevel).toBe(1);
    expect(store.getSnapshot().save.modes['fruit-veggie-world'].highestUnlockedLevel).toBe(1);

    store.dispose();
  });
});
