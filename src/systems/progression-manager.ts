import type {
  LevelResultSummary,
  ModeId,
  SaveDataV2,
  SurvivalModeRecord,
  SurvivalResultSummary,
  WeaponId,
} from '../config/types';
import {
  ACHIEVEMENT_CATALOG,
  MASTER_MARKSMAN_ACCURACY_THRESHOLD,
  SHARP_SHOOTER_ACCURACY_THRESHOLD,
} from '../data/achievements';
import { pad3 } from '../data/level-migration-map';
import { STARTING_WEAPON_IDS } from '../data/weapons';
import { createEmptySurvivalRecords } from '../persistence/save-schema';

export interface ProgressionUpdateOutcome {
  updatedSave: SaveDataV2;
  enrichedResult: LevelResultSummary;
}

export interface SurvivalProgressionOutcome {
  updatedSave: SaveDataV2;
  enrichedResult: SurvivalResultSummary;
}

export function getCanonicalLevelKey(modeId: ModeId, levelNumber: number): string {
  return `${modeId}-${pad3(Math.max(1, Math.min(250, Math.floor(levelNumber))))}`;
}

/**
 * ProgressionManager (v1.1)
 * - Unlocks next level up to 250 within the active mode upon completion.
 * - Tracks deduplicated unique completed levels meeting >=85% (Sharp Shooter -> Advanced Blaster)
 *   and >=90% (Master Marksman -> Elite Blaster) individual shooting accuracy.
 * - Grenade hits are excluded from accuracy (already handled by ScoreManager's individual accuracy).
 * - Failed levels and replays of already-qualifying levels never duplicate achievement progress.
 * - Never awards duplicate weapon unlocks once a weapon is unlocked.
 */
export class ProgressionManager {
  public applyLevelResult(
    currentSave: SaveDataV2,
    result: LevelResultSummary
  ): ProgressionUpdateOutcome {
    const save: SaveDataV2 = structuredClone(currentSave);
    const modeRec = save.modes[result.modeId];
    const nowIso = new Date().toISOString();

    // Ensure all 4 starting weapons are always present
    for (const starter of STARTING_WEAPON_IDS) {
      if (!save.unlockedWeapons.includes(starter)) {
        save.unlockedWeapons.push(starter);
      }
    }

    // 1. Update per-mode & lifetime statistics
    modeRec.stats.gamesPlayed += 1;
    modeRec.stats.totalScore += result.finalScore;
    modeRec.stats.totalHits += result.individualShotHits;
    modeRec.stats.totalShots += result.shotsFired;
    modeRec.stats.totalGrenadesUsed += result.grenadesUsed;
    modeRec.stats.totalGrenadeTargets += result.targetsAffectedByGrenades;
    modeRec.stats.bestStreak = Math.max(modeRec.stats.bestStreak, result.bestStreak);

    save.lifetimeStats.totalScore += result.finalScore;
    save.lifetimeStats.totalShotsFired += result.shotsFired;
    save.lifetimeStats.totalIndividualHits += result.individualShotHits;
    save.lifetimeStats.totalMisses += result.misses;
    save.lifetimeStats.totalTargetsDestroyed += result.targetsDestroyed;
    save.lifetimeStats.totalTargetsEscaped += result.targetsEscaped;
    save.lifetimeStats.totalGrenadesUsed += result.grenadesUsed;
    save.lifetimeStats.totalGrenadeTargetsAffected += result.targetsAffectedByGrenades;
    save.lifetimeStats.bestStreak = Math.max(save.lifetimeStats.bestStreak, result.bestStreak);
    save.lifetimeStats.playTimeSec = Number(
      (save.lifetimeStats.playTimeSec + result.durationSec).toFixed(1)
    );

    const existingLvl = modeRec.completedLevels[result.levelNumber];
    const previousBestScore = existingLvl?.bestScore ?? 0;
    let isNewPersonalBest = false;

    const qualifying85 = new Set<string>(save.qualifyingLevels85 ?? []);
    const qualifying90 = new Set<string>(save.qualifyingLevels90 ?? []);

    // 2. Apply completion progress & deduplicated accuracy qualification (ONLY on completed levels!)
    if (result.completed) {
      if (result.shotsFired > 0) {
        save.lifetimeStats.bestAccuracy = Math.max(
          save.lifetimeStats.bestAccuracy,
          result.accuracyPercent
        );
      }

      if (result.misses === 0 && result.targetsEscaped === 0 && result.shotsFired > 0) {
        save.lifetimeStats.perfectRounds += 1;
      }

      isNewPersonalBest = result.finalScore > previousBestScore;
      modeRec.completedLevels[result.levelNumber] = {
        bestScore: Math.max(previousBestScore, result.finalScore),
        bestAccuracy: Math.max(existingLvl?.bestAccuracy ?? 0, result.accuracyPercent),
        completions: (existingLvl?.completions ?? 0) + 1,
      };
      modeRec.stats.levelsCompleted = Object.keys(modeRec.completedLevels).length;

      // Unlock next level in this mode (up to 250)
      const nextLevel = Math.min(250, result.levelNumber + 1);
      modeRec.highestUnlockedLevel = Math.max(modeRec.highestUnlockedLevel, nextLevel);

      save.highestGlobalLevelCompleted = Math.max(
        save.highestGlobalLevelCompleted,
        result.levelNumber
      );

      // Record unique level qualification for Sharp Shooter (>=85%) & Master Marksman (>=90%)
      // Strictly requires completed level AND at least 1 individual shot fired (grenade-only clears don't count!)
      if (result.shotsFired > 0) {
        const canonicalKey = getCanonicalLevelKey(result.modeId, result.levelNumber);
        if (result.accuracyPercent >= SHARP_SHOOTER_ACCURACY_THRESHOLD) {
          qualifying85.add(canonicalKey);
        }
        if (result.accuracyPercent >= MASTER_MARKSMAN_ACCURACY_THRESHOLD) {
          qualifying90.add(canonicalKey);
        }
      }
    }

    save.qualifyingLevels85 = Array.from(qualifying85).sort();
    save.qualifyingLevels90 = Array.from(qualifying90).sort();

    // 3. Evaluate achievements & achievement-gated weapon unlocks (preventing duplicates)
    const bestModeCompletedCount = Math.max(
      ...Object.values(save.modes).map((m) => Object.keys(m.completedLevels).length)
    );

    const metrics = {
      totalHits: save.lifetimeStats.totalIndividualHits,
      bestAccuracy: save.lifetimeStats.bestAccuracy,
      perfectRounds: save.lifetimeStats.perfectRounds,
      bestStreak: save.lifetimeStats.bestStreak,
      grenadeTargetsAffected: save.lifetimeStats.totalGrenadeTargetsAffected,
      bestModeCompletedCount,
      highestLevelCompleted: save.highestGlobalLevelCompleted,
      qualifyingLevels85Count: save.qualifyingLevels85.length,
      qualifyingLevels90Count: save.qualifyingLevels90.length,
    };

    const newlyUnlockedAchievements: string[] = [];
    const newlyUnlockedWeapons: WeaponId[] = [];

    for (const ach of ACHIEVEMENT_CATALOG) {
      const currentMetric = metrics[ach.metricKey];
      const existing = save.achievements[ach.id] ?? { unlocked: false, progress: 0 };
      const progress = Math.min(ach.goal, currentMetric);
      const justUnlocked = !existing.unlocked && currentMetric >= ach.goal;

      if (justUnlocked) {
        newlyUnlockedAchievements.push(ach.id);
      }

      const isNowUnlocked = existing.unlocked || justUnlocked;
      save.achievements[ach.id] = {
        unlocked: isNowUnlocked,
        unlockedAt: existing.unlockedAt ?? (justUnlocked ? nowIso : undefined),
        progress,
      };

      // Grant weapon reward strictly once when achievement is unlocked
      if (ach.rewardWeaponId && isNowUnlocked && !save.unlockedWeapons.includes(ach.rewardWeaponId)) {
        save.unlockedWeapons.push(ach.rewardWeaponId);
        newlyUnlockedWeapons.push(ach.rewardWeaponId);
      }
    }

    const enrichedResult: LevelResultSummary = {
      ...result,
      newlyUnlockedWeapons,
      newlyUnlockedAchievements,
      isNewPersonalBest,
      previousBestScore,
    };

    return { updatedSave: save, enrichedResult };
  }

  /**
   * Isolated survival progression update:
   * Updates ONLY save.survivalRecords.<survivalRush|endlessMarathon>.
   * Strictly NEVER mutates campaign modes, highestGlobalLevelCompleted,
   * qualifyingLevels85/90, campaign lifetimeStats, or campaign achievements.
   */
  public applySurvivalResult(
    currentSave: SaveDataV2,
    result: SurvivalResultSummary
  ): SurvivalProgressionOutcome {
    const save: SaveDataV2 = structuredClone(currentSave);
    if (!save.survivalRecords) {
      save.survivalRecords = createEmptySurvivalRecords();
    }

    const recordKey =
      result.modeId === 'endless-marathon' ? 'endlessMarathon' : 'survivalRush';
    const prev: SurvivalModeRecord = save.survivalRecords[recordKey];
    const previousBestScore = prev.bestScore;
    const isNewPersonalBest = result.finalScore > previousBestScore;

    save.survivalRecords[recordKey] = {
      runsPlayed: prev.runsPlayed + 1,
      completions: prev.completions + (result.completed ? 1 : 0),
      bestScore: Math.max(prev.bestScore, result.finalScore),
      bestWave: Math.max(prev.bestWave, result.waveReached),
      bestTargetsDestroyed: Math.max(prev.bestTargetsDestroyed, result.targetsDestroyed),
      bestAccuracy:
        result.shotsFired > 0
          ? Math.max(prev.bestAccuracy, result.accuracyPercent)
          : prev.bestAccuracy,
      bestStreak: Math.max(prev.bestStreak, result.bestStreak),
      longestDurationSec: Math.max(prev.longestDurationSec, result.durationSec),
      totalScore: prev.totalScore + result.finalScore,
      totalTargetsDestroyed: prev.totalTargetsDestroyed + result.targetsDestroyed,
      totalPlayTimeSec: Number((prev.totalPlayTimeSec + result.durationSec).toFixed(1)),
      lastPlayedAt: new Date().toISOString(),
    };

    return {
      updatedSave: save,
      enrichedResult: {
        ...result,
        isNewPersonalBest,
        previousBestScore,
      },
    };
  }
}
