import type {
  DifficultySetting,
  LegacyModeId,
  ModeId,
  SaveDataV3,
  WeaponId,
} from '../config/types';
import {
  ACHIEVEMENT_CATALOG,
  MASTER_MARKSMAN_ACCURACY_THRESHOLD,
  SHARP_SHOOTER_ACCURACY_THRESHOLD,
} from '../data/achievements';
import { DEFAULT_DIFFICULTY, DIFFICULTY_IDS } from '../data/difficulty';
import {
  LEGACY_MODE_IDS,
  mapLegacyLevelToV2,
  mapLegacyWeaponToV2,
  pad3,
} from '../data/level-migration-map';
import { MODE_IDS } from '../data/modes';
import { STARTING_WEAPON_IDS, WEAPON_MAP } from '../data/weapons';
import {
  DEFAULT_MOTION_CONTROL_SETTINGS,
  computeLegacyV1Checksum,
  computeSaveChecksum,
  createEmptySurvivalModeRecord,
  createEmptySurvivalRecords,
  createFreshSaveData,
  isValidSaveDataV3,
} from './save-schema';

const LEGACY_WEAPON_IDS = new Set([
  'basic-rifle',
  'double-barrel',
  'rapid-shooter',
  'advanced-shooter',
  'elite-rifle',
]);

function isValidLegacyV1Object(obj: Record<string, unknown>): boolean {
  if (obj.schemaVersion !== 1) return false;
  if (typeof obj.checksum !== 'string' || obj.checksum.length !== 8) return false;
  if (typeof obj.selectedWeapon !== 'string' || !LEGACY_WEAPON_IDS.has(obj.selectedWeapon)) {
    return false;
  }
  if (!Array.isArray(obj.unlockedWeapons) || obj.unlockedWeapons.length === 0) return false;
  if (!obj.modes || typeof obj.modes !== 'object') return false;
  const modes = obj.modes as Record<string, unknown>;
  for (const legacyMode of LEGACY_MODE_IDS) {
    const rec = modes[legacyMode] as Record<string, unknown> | undefined;
    if (!rec || typeof rec !== 'object') return false;
    if (
      typeof rec.highestUnlockedLevel !== 'number' ||
      rec.highestUnlockedLevel < 1 ||
      rec.highestUnlockedLevel > 100
    ) {
      return false;
    }
    if (!rec.completedLevels || typeof rec.completedLevels !== 'object') return false;
  }
  if (!obj.lifetimeStats || typeof obj.lifetimeStats !== 'object') return false;
  if (!obj.settings || typeof obj.settings !== 'object') return false;

  const { checksum, ...rest } = obj;
  const expected = computeLegacyV1Checksum(rest);
  return checksum === expected;
}

function isValidLegacyV2Object(obj: Record<string, unknown>): boolean {
  if (obj.schemaVersion !== 2) return false;
  if (typeof obj.checksum !== 'string' || obj.checksum.length !== 8) return false;
  if (typeof obj.selectedWeapon !== 'string' || !(obj.selectedWeapon in WEAPON_MAP)) return false;
  if (!Array.isArray(obj.unlockedWeapons) || obj.unlockedWeapons.length === 0) return false;
  if (!Array.isArray(obj.qualifyingLevels85) || !Array.isArray(obj.qualifyingLevels90)) {
    return false;
  }

  for (const w of obj.unlockedWeapons) {
    if (typeof w !== 'string' || !(w in WEAPON_MAP)) return false;
  }
  for (const starter of STARTING_WEAPON_IDS) {
    if (!obj.unlockedWeapons.includes(starter)) return false;
  }
  if (!obj.unlockedWeapons.includes(obj.selectedWeapon as WeaponId)) {
    return false;
  }

  if (!obj.modes || typeof obj.modes !== 'object') return false;
  const modes = obj.modes as Record<string, unknown>;
  for (const modeId of MODE_IDS) {
    const rec = modes[modeId] as Record<string, unknown> | undefined;
    if (!rec || typeof rec !== 'object') return false;
    if (
      typeof rec.highestUnlockedLevel !== 'number' ||
      rec.highestUnlockedLevel < 1 ||
      rec.highestUnlockedLevel > 250
    ) {
      return false;
    }
    if (!rec.completedLevels || typeof rec.completedLevels !== 'object') return false;
  }

  if (!obj.lifetimeStats || typeof obj.lifetimeStats !== 'object') return false;
  if (!obj.settings || typeof obj.settings !== 'object') return false;

  const { checksum, ...rest } = obj;
  const expected = computeLegacyV1Checksum(rest);
  return checksum === expected;
}

function clampNumber(value: unknown, min: number, max: number, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.max(min, Math.min(max, value));
}

function migrateSettings(
  fresh: SaveDataV3,
  rawSettings: unknown
): SaveDataV3['settings'] {
  if (!rawSettings || typeof rawSettings !== 'object') return fresh.settings;
  const s = rawSettings as Partial<SaveDataV3['settings']>;
  const quality =
    s.quality === 'high' || s.quality === 'medium' || s.quality === 'low'
      ? s.quality
      : fresh.settings.quality;
  const difficulty: DifficultySetting =
    typeof s.difficulty === 'string' && DIFFICULTY_IDS.includes(s.difficulty as DifficultySetting)
      ? (s.difficulty as DifficultySetting)
      : DEFAULT_DIFFICULTY;

  const rawMc = (s.motionControls ?? {}) as Partial<SaveDataV3['settings']['motionControls']>;
  const motionControls: SaveDataV3['settings']['motionControls'] = {
    controlMode: rawMc.controlMode === 'motion' ? 'motion' : 'touch',
    sensitivity: clampNumber(
      rawMc.sensitivity,
      0.5,
      2.5,
      DEFAULT_MOTION_CONTROL_SETTINGS.sensitivity
    ),
    deadzone: clampNumber(
      rawMc.deadzone,
      0.02,
      0.25,
      DEFAULT_MOTION_CONTROL_SETTINGS.deadzone
    ),
    invertAxis:
      typeof rawMc.invertAxis === 'boolean'
        ? rawMc.invertAxis
        : DEFAULT_MOTION_CONTROL_SETTINGS.invertAxis,
    calibrationOffsetDeg: clampNumber(
      rawMc.calibrationOffsetDeg,
      -45,
      45,
      DEFAULT_MOTION_CONTROL_SETTINGS.calibrationOffsetDeg
    ),
  };

  return {
    musicVolume: clampNumber(s.musicVolume, 0, 1, fresh.settings.musicVolume),
    sfxVolume: clampNumber(s.sfxVolume, 0, 1, fresh.settings.sfxVolume),
    musicMuted: typeof s.musicMuted === 'boolean' ? s.musicMuted : fresh.settings.musicMuted,
    sfxMuted: typeof s.sfxMuted === 'boolean' ? s.sfxMuted : fresh.settings.sfxMuted,
    aimSensitivity: clampNumber(s.aimSensitivity, 0.5, 2.0, fresh.settings.aimSensitivity),
    aimGuideEnabled:
      typeof s.aimGuideEnabled === 'boolean' ? s.aimGuideEnabled : fresh.settings.aimGuideEnabled,
    quality,
    mobileDragRail:
      typeof s.mobileDragRail === 'boolean' ? s.mobileDragRail : fresh.settings.mobileDragRail,
    difficulty,
    motionControls,
  };
}

/**
 * Lossless SaveDataV2 -> SaveDataV3 migration (BlinkFireShot v1.2).
 * Preserves 100% of campaign levels, unlocks, qualifying accuracy levels, achievements,
 * lifetime stats, and any existing Survival Rush / Endless Marathon records while upgrading settings.
 */
function migrateV2ToV3(obj: Record<string, unknown>): SaveDataV3 | null {
  if (!isValidLegacyV2Object(obj)) return null;

  const fresh = createFreshSaveData();
  const v2 = obj as unknown as Omit<SaveDataV3, 'schemaVersion' | 'settings'> & {
    schemaVersion: 2;
    settings?: unknown;
  };

  const rawSurvival = (v2.survivalRecords ?? {}) as Partial<NonNullable<SaveDataV3['survivalRecords']>>;
  const survivalRecords = createEmptySurvivalRecords();
  if (rawSurvival.survivalRush && typeof rawSurvival.survivalRush === 'object') {
    survivalRecords.survivalRush = {
      ...createEmptySurvivalModeRecord(),
      ...rawSurvival.survivalRush,
    };
  }
  if (rawSurvival.endlessMarathon && typeof rawSurvival.endlessMarathon === 'object') {
    survivalRecords.endlessMarathon = {
      ...createEmptySurvivalModeRecord(),
      ...rawSurvival.endlessMarathon,
    };
  }

  const migratedBase: Omit<SaveDataV3, 'checksum'> = {
    schemaVersion: 3,
    savedAt: typeof v2.savedAt === 'string' ? v2.savedAt : fresh.savedAt,
    selectedWeapon: v2.selectedWeapon,
    unlockedWeapons: [...v2.unlockedWeapons],
    highestGlobalLevelCompleted: Math.max(0, Math.min(250, v2.highestGlobalLevelCompleted ?? 0)),
    qualifyingLevels85: [...v2.qualifyingLevels85],
    qualifyingLevels90: [...v2.qualifyingLevels90],
    modes: structuredClone(v2.modes),
    achievements: structuredClone(v2.achievements ?? fresh.achievements),
    lifetimeStats: structuredClone(v2.lifetimeStats),
    settings: migrateSettings(fresh, v2.settings),
    survivalRecords,
    ...(v2.migratedFromLegacy ? { migratedFromLegacy: structuredClone(v2.migratedFromLegacy) } : {}),
  };

  const upgraded: SaveDataV3 = {
    ...migratedBase,
    checksum: computeSaveChecksum(migratedBase),
  };

  return isValidSaveDataV3(upgraded) ? upgraded : null;
}

/**
 * Lossless SaveDataV1 -> SaveDataV3 migration (BlinkFireShot v1.0 -> v1.2).
 * Preserves all 5 legacy modes, weapon unlocks, achievements, stats, and settings cleanly.
 */
function migrateV1ToV3(obj: Record<string, unknown>): SaveDataV3 | null {
  if (!isValidLegacyV1Object(obj)) return null;

  const fresh = createFreshSaveData();
  const nowIso = new Date().toISOString();

  // 1. Weapons: always grant all 4 starting weapons + preserve legacy unlocked achievement weapons
  const unlockedSet = new Set<WeaponId>([...STARTING_WEAPON_IDS]);
  if (Array.isArray(obj.unlockedWeapons)) {
    for (const rawWeapon of obj.unlockedWeapons) {
      if (typeof rawWeapon === 'string') {
        const mapped = mapLegacyWeaponToV2(rawWeapon);
        if (mapped && mapped in WEAPON_MAP) {
          unlockedSet.add(mapped);
        }
      }
    }
  }
  const mappedSelected =
    typeof obj.selectedWeapon === 'string' ? mapLegacyWeaponToV2(obj.selectedWeapon) : null;
  fresh.unlockedWeapons = Array.from(unlockedSet);
  fresh.selectedWeapon =
    mappedSelected && unlockedSet.has(mappedSelected) ? mappedSelected : 'basic-blaster';

  // 2. Modes & Levels: map all 5 legacy modes into animal-kingdom & fruit-veggie-world
  const legacyModes = obj.modes as Record<string, Record<string, unknown>>;
  const legacyModesSummary: Record<string, number> = {};
  let legacyCompletedCount = 0;

  const qualifying85 = new Set<string>();
  const qualifying90 = new Set<string>();

  for (const legacyModeId of LEGACY_MODE_IDS) {
    const rec = legacyModes[legacyModeId];
    if (!rec) continue;

    const targetModeId: ModeId =
      legacyModeId === 'fruits' || legacyModeId === 'vegetables'
        ? 'fruit-veggie-world'
        : 'animal-kingdom';
    const destMode = fresh.modes[targetModeId];

    // Map completed levels deterministically
    const completedRaw = (rec.completedLevels ?? {}) as Record<
      string,
      { bestScore?: number; bestAccuracy?: number; completions?: number }
    >;
    let modeCompletedCounter = 0;
    let maxMappedCompletedInLegacyMode = 0;

    for (const [lvlKey, stats] of Object.entries(completedRaw)) {
      const legacyLvlNum = Number(lvlKey);
      if (!Number.isInteger(legacyLvlNum) || legacyLvlNum < 1 || legacyLvlNum > 100) continue;
      if (!stats || typeof stats !== 'object') continue;

      modeCompletedCounter += 1;
      legacyCompletedCount += 1;

      const mapped = mapLegacyLevelToV2(legacyModeId as LegacyModeId, legacyLvlNum);
      const newNum = mapped.newModeLevelNumber;
      maxMappedCompletedInLegacyMode = Math.max(maxMappedCompletedInLegacyMode, newNum);

      const bestScore = Math.max(0, Math.floor(stats.bestScore ?? 0));
      const bestAccuracy = Math.max(0, Math.min(100, Number(stats.bestAccuracy ?? 0)));
      const completions = Math.max(1, Math.floor(stats.completions ?? 1));

      const existing = destMode.completedLevels[newNum];
      if (existing) {
        destMode.completedLevels[newNum] = {
          bestScore: Math.max(existing.bestScore, bestScore),
          bestAccuracy: Math.max(existing.bestAccuracy, bestAccuracy),
          completions: existing.completions + completions,
        };
      } else {
        destMode.completedLevels[newNum] = {
          bestScore,
          bestAccuracy,
          completions,
        };
      }
    }

    legacyModesSummary[legacyModeId] = modeCompletedCounter;

    // Preserve player's unlocked level frontier without ever regressing to Level 1
    const legacyHighestUnlocked = Math.max(
      1,
      Math.min(100, Math.floor(Number(rec.highestUnlockedLevel ?? 1)))
    );
    if (legacyHighestUnlocked > 1) {
      const mappedFrontier = mapLegacyLevelToV2(
        legacyModeId as LegacyModeId,
        legacyHighestUnlocked
      ).newModeLevelNumber;
      destMode.highestUnlockedLevel = Math.max(destMode.highestUnlockedLevel, mappedFrontier);
    }
    if (maxMappedCompletedInLegacyMode > 0) {
      destMode.highestUnlockedLevel = Math.max(
        destMode.highestUnlockedLevel,
        Math.min(250, maxMappedCompletedInLegacyMode + 1)
      );
    }

    // Aggregate per-mode stats cleanly
    const oldStats = (rec.stats ?? {}) as Record<string, number>;
    destMode.stats.gamesPlayed += Math.max(0, Math.floor(oldStats.gamesPlayed ?? 0));
    destMode.stats.totalScore += Math.max(0, Math.floor(oldStats.totalScore ?? 0));
    destMode.stats.totalHits += Math.max(0, Math.floor(oldStats.totalHits ?? 0));
    destMode.stats.totalShots += Math.max(0, Math.floor(oldStats.totalShots ?? 0));
    destMode.stats.totalGrenadesUsed += Math.max(0, Math.floor(oldStats.totalGrenadesUsed ?? 0));
    destMode.stats.totalGrenadeTargets += Math.max(0, Math.floor(oldStats.totalGrenadeTargets ?? 0));
    destMode.stats.bestStreak = Math.max(
      destMode.stats.bestStreak,
      Math.max(0, Math.floor(oldStats.bestStreak ?? 0))
    );
  }

  // Recompute deduplicated completed counts, global highest completed, and qualifying accuracy levels
  let globalHighestCompleted = 0;
  for (const modeId of MODE_IDS) {
    const destMode = fresh.modes[modeId];
    const completedEntries = Object.entries(destMode.completedLevels);
    destMode.stats.levelsCompleted = completedEntries.length;

    for (const [numStr, rec] of completedEntries) {
      const lvlNum = Number(numStr);
      globalHighestCompleted = Math.max(globalHighestCompleted, lvlNum);
      const canonicalKey = `${modeId}-${pad3(lvlNum)}`;
      if (rec.bestAccuracy >= SHARP_SHOOTER_ACCURACY_THRESHOLD) {
        qualifying85.add(canonicalKey);
      }
      if (rec.bestAccuracy >= MASTER_MARKSMAN_ACCURACY_THRESHOLD) {
        qualifying90.add(canonicalKey);
      }
    }
  }

  fresh.highestGlobalLevelCompleted = Math.max(
    globalHighestCompleted,
    Math.min(250, Math.max(0, Math.floor(Number(obj.highestGlobalLevelCompleted ?? 0))))
  );
  fresh.qualifyingLevels85 = Array.from(qualifying85).sort();
  fresh.qualifyingLevels90 = Array.from(qualifying90).sort();

  // 3. Lifetime stats
  const ls = (obj.lifetimeStats ?? {}) as Partial<SaveDataV3['lifetimeStats']>;
  fresh.lifetimeStats = {
    totalScore: Math.max(0, Math.floor(ls.totalScore ?? 0)),
    totalShotsFired: Math.max(0, Math.floor(ls.totalShotsFired ?? 0)),
    totalIndividualHits: Math.max(0, Math.floor(ls.totalIndividualHits ?? 0)),
    totalMisses: Math.max(0, Math.floor(ls.totalMisses ?? 0)),
    totalTargetsDestroyed: Math.max(0, Math.floor(ls.totalTargetsDestroyed ?? 0)),
    totalTargetsEscaped: Math.max(0, Math.floor(ls.totalTargetsEscaped ?? 0)),
    totalGrenadesUsed: Math.max(0, Math.floor(ls.totalGrenadesUsed ?? 0)),
    totalGrenadeTargetsAffected: Math.max(0, Math.floor(ls.totalGrenadeTargetsAffected ?? 0)),
    perfectRounds: Math.max(0, Math.floor(ls.perfectRounds ?? 0)),
    bestStreak: Math.max(0, Math.floor(ls.bestStreak ?? 0)),
    bestAccuracy: Math.max(0, Math.min(100, Number(ls.bestAccuracy ?? 0))),
    playTimeSec: Math.max(0, Number(ls.playTimeSec ?? 0)),
  };

  // 4. Achievements: preserve every previously unlocked achievement + seed v1.1/v1.2 achievements
  const oldAchievements = (obj.achievements ?? {}) as Record<
    string,
    { unlocked?: boolean; unlockedAt?: string; progress?: number }
  >;

  const bestModeCompletedCount = Math.max(
    ...MODE_IDS.map((m) => Object.keys(fresh.modes[m].completedLevels).length)
  );
  const metrics = {
    totalHits: fresh.lifetimeStats.totalIndividualHits,
    bestAccuracy: fresh.lifetimeStats.bestAccuracy,
    perfectRounds: fresh.lifetimeStats.perfectRounds,
    bestStreak: fresh.lifetimeStats.bestStreak,
    grenadeTargetsAffected: fresh.lifetimeStats.totalGrenadeTargetsAffected,
    bestModeCompletedCount,
    highestLevelCompleted: fresh.highestGlobalLevelCompleted,
    qualifyingLevels85Count: fresh.qualifyingLevels85.length,
    qualifyingLevels90Count: fresh.qualifyingLevels90.length,
  };

  const legacyAchAlias: Record<string, string> = {
    'level-100': 'century-victor',
  };

  for (const ach of ACHIEVEMENT_CATALOG) {
    const legacyKey = Object.entries(legacyAchAlias).find(([, v]) => v === ach.id)?.[0];
    const prev = oldAchievements[ach.id] ?? (legacyKey ? oldAchievements[legacyKey] : undefined);
    const currentMetric = metrics[ach.metricKey];
    const unlocked = Boolean(prev?.unlocked) || currentMetric >= ach.goal;
    fresh.achievements[ach.id] = {
      unlocked,
      unlockedAt: prev?.unlockedAt ?? (unlocked ? nowIso : undefined),
      progress: Math.min(ach.goal, Math.max(prev?.progress ?? 0, currentMetric)),
    };

    if (ach.rewardWeaponId && unlocked && !fresh.unlockedWeapons.includes(ach.rewardWeaponId)) {
      fresh.unlockedWeapons.push(ach.rewardWeaponId);
    }
  }

  // 5. Settings & Migration provenance
  fresh.settings = migrateSettings(fresh, obj.settings);
  fresh.savedAt = typeof obj.savedAt === 'string' ? obj.savedAt : nowIso;
  fresh.migratedFromLegacy = {
    fromSchemaVersion: 1,
    migratedAt: nowIso,
    legacyHighestGlobalLevel: Math.max(0, Math.floor(Number(obj.highestGlobalLevelCompleted ?? 0))),
    legacyCompletedCount,
    legacyModesSummary,
  };

  const { checksum: _c, ...rest } = fresh;
  fresh.checksum = computeSaveChecksum(rest);
  return isValidSaveDataV3(fresh) ? fresh : null;
}

/**
 * Legacy v0 migration support directly to SaveDataV3.
 */
function migrateV0ToV3(obj: Record<string, unknown>): SaveDataV3 | null {
  const fresh = createFreshSaveData();
  const nowIso = new Date().toISOString();

  const unlockedSet = new Set<WeaponId>([...STARTING_WEAPON_IDS]);
  if (Array.isArray(obj.unlockedWeapons)) {
    for (const rawW of obj.unlockedWeapons) {
      if (typeof rawW === 'string') {
        const mapped = mapLegacyWeaponToV2(rawW);
        if (mapped) unlockedSet.add(mapped);
      }
    }
  }
  fresh.unlockedWeapons = Array.from(unlockedSet);

  if (typeof obj.selectedWeapon === 'string') {
    const mappedSel = mapLegacyWeaponToV2(obj.selectedWeapon);
    if (mappedSel && unlockedSet.has(mappedSel)) {
      fresh.selectedWeapon = mappedSel;
    }
  }

  if (typeof obj.highestGlobalLevelCompleted === 'number' && obj.highestGlobalLevelCompleted >= 0) {
    fresh.highestGlobalLevelCompleted = Math.min(250, Math.floor(obj.highestGlobalLevelCompleted));
  }

  if (obj.modes && typeof obj.modes === 'object') {
    const oldModes = obj.modes as Record<string, Record<string, unknown>>;
    for (const legacyModeId of LEGACY_MODE_IDS) {
      const oldRec = oldModes[legacyModeId];
      if (oldRec && typeof oldRec.highestUnlockedLevel === 'number') {
        const mapped = mapLegacyLevelToV2(legacyModeId, oldRec.highestUnlockedLevel);
        fresh.modes[mapped.newModeId].highestUnlockedLevel = Math.max(
          fresh.modes[mapped.newModeId].highestUnlockedLevel,
          mapped.newModeLevelNumber
        );
      }
    }
    for (const modeId of MODE_IDS) {
      const oldRec = oldModes[modeId];
      if (oldRec && typeof oldRec.highestUnlockedLevel === 'number') {
        fresh.modes[modeId].highestUnlockedLevel = Math.max(
          fresh.modes[modeId].highestUnlockedLevel,
          Math.max(1, Math.min(250, Math.floor(oldRec.highestUnlockedLevel)))
        );
      }
    }
  }

  fresh.settings = migrateSettings(fresh, obj.settings);
  fresh.migratedFromLegacy = {
    fromSchemaVersion: 0,
    migratedAt: nowIso,
    legacyHighestGlobalLevel: fresh.highestGlobalLevelCompleted,
    legacyCompletedCount: 0,
    legacyModesSummary: {},
  };

  const { checksum: _c, ...rest } = fresh;
  fresh.checksum = computeSaveChecksum(rest);
  return isValidSaveDataV3(fresh) ? fresh : null;
}

/**
 * Explicit save migration pipeline (BlinkFireShot v1.2).
 * Safely validates v3 records or deterministically migrates legacy v0/v1/v2 save objects into SaveDataV3.
 */
export function migrateSaveData(raw: unknown): SaveDataV3 | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;

  if (obj.schemaVersion === 3) {
    return isValidSaveDataV3(obj) ? obj : null;
  }

  if (obj.schemaVersion === 2) {
    return migrateV2ToV3(obj);
  }

  if (obj.schemaVersion === 1) {
    return migrateV1ToV3(obj);
  }

  if (obj.schemaVersion === 0 || obj.schemaVersion === undefined) {
    return migrateV0ToV3(obj);
  }

  return null;
}
