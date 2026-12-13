import type { LevelResultSummary, SaveDataV1, WeaponId } from '../config/types';
import { ACHIEVEMENTS } from '../data/achievements';
import { WEAPONS } from '../data/weapons';

/**
 * Section 7.5 & 8.4 — ProgressionManager
 * Handles per-mode campaign completion, shared global weapon unlocks, personal bests,
 * lifetime/mode stats, and single-trigger achievements.
 */
export class ProgressionManager {
  public applyLevelResult(
    currentSave: SaveDataV1,
    result: LevelResultSummary
  ): { updatedSave: SaveDataV1; enrichedResult: LevelResultSummary } {
    // Deep clone save cleanly so mutations remain pure & predictable
    const next: SaveDataV1 = JSON.parse(JSON.stringify(currentSave));
    const modeRec = next.modes[result.modeId];

    // Update mode & lifetime stats
    modeRec.stats.gamesPlayed += 1;
    modeRec.stats.totalScore += result.finalScore;
    modeRec.stats.totalHits += result.individualShotHits;
    modeRec.stats.totalShots += result.shotsFired;
    modeRec.stats.totalGrenadesUsed += result.grenadesUsed;
    modeRec.stats.totalGrenadeTargets += result.targetsAffectedByGrenades;
    modeRec.stats.bestStreak = Math.max(modeRec.stats.bestStreak, result.bestStreak);

    next.lifetimeStats.totalScore += result.finalScore;
    next.lifetimeStats.totalShotsFired += result.shotsFired;
    next.lifetimeStats.totalIndividualHits += result.individualShotHits;
    next.lifetimeStats.totalMisses += result.misses;
    next.lifetimeStats.totalTargetsDestroyed += result.targetsDestroyed;
    next.lifetimeStats.totalTargetsEscaped += result.targetsEscaped;
    next.lifetimeStats.totalGrenadesUsed += result.grenadesUsed;
    next.lifetimeStats.totalGrenadeTargetsAffected += result.targetsAffectedByGrenades;
    next.lifetimeStats.bestStreak = Math.max(next.lifetimeStats.bestStreak, result.bestStreak);
    next.lifetimeStats.playTimeSec = Math.round(next.lifetimeStats.playTimeSec + result.durationSec);

    if (result.completed && result.shotsFired > 0) {
      next.lifetimeStats.bestAccuracy = Math.max(
        next.lifetimeStats.bestAccuracy,
        result.accuracyPercent
      );
      if (result.misses === 0 && result.individualShotHits > 0) {
        next.lifetimeStats.perfectRounds += 1;
      }
    }

    const prevRecord = modeRec.completedLevels[result.levelNumber];
    const previousBestScore = prevRecord?.bestScore ?? 0;
    let isNewPersonalBest = false;

    if (result.completed) {
      if (!prevRecord) {
        modeRec.stats.levelsCompleted += 1;
      }
      if (result.finalScore > previousBestScore) {
        isNewPersonalBest = true;
      }
      modeRec.completedLevels[result.levelNumber] = {
        bestScore: Math.max(previousBestScore, result.finalScore),
        bestAccuracy: Math.max(prevRecord?.bestAccuracy ?? 0, result.accuracyPercent),
        completions: (prevRecord?.completions ?? 0) + 1,
      };

      if (result.levelNumber < 100 && modeRec.highestUnlockedLevel <= result.levelNumber) {
        modeRec.highestUnlockedLevel = result.levelNumber + 1;
      }

      if (result.levelNumber > next.highestGlobalLevelCompleted) {
        next.highestGlobalLevelCompleted = result.levelNumber;
      }
    }

    // Evaluate shared global weapon unlocks
    const newlyUnlockedWeapons: WeaponId[] = [];
    for (const weapon of WEAPONS) {
      if (!weapon.enabled) continue;
      if (next.unlockedWeapons.includes(weapon.weaponId)) continue;
      const meetsThreshold =
        weapon.unlockLevel <= 1 || next.highestGlobalLevelCompleted >= weapon.unlockLevel;
      if (meetsThreshold) {
        next.unlockedWeapons.push(weapon.weaponId);
        newlyUnlockedWeapons.push(weapon.weaponId);
      }
    }

    // Evaluate achievements (trigger once)
    const bestModeCompletedCount = Math.max(
      ...Object.values(next.modes).map((m) => Object.keys(m.completedLevels).length)
    );

    const metrics: Record<string, number> = {
      totalHits: next.lifetimeStats.totalIndividualHits,
      bestAccuracy: next.lifetimeStats.bestAccuracy,
      perfectRounds: next.lifetimeStats.perfectRounds,
      bestStreak: next.lifetimeStats.bestStreak,
      grenadeTargetsAffected: next.lifetimeStats.totalGrenadeTargetsAffected,
      bestModeCompletedCount,
      highestLevelCompleted: next.highestGlobalLevelCompleted,
    };

    const newlyUnlockedAchievements: string[] = [];
    for (const ach of ACHIEVEMENTS) {
      const currentAch = next.achievements[ach.id] ?? { unlocked: false, progress: 0 };
      const metricValue = metrics[ach.metricKey] ?? 0;
      currentAch.progress = Math.min(ach.goal, metricValue);

      if (!currentAch.unlocked && metricValue >= ach.goal) {
        currentAch.unlocked = true;
        currentAch.unlockedAt = new Date().toISOString();
        newlyUnlockedAchievements.push(ach.id);
      }
      next.achievements[ach.id] = currentAch;
    }

    const enrichedResult: LevelResultSummary = {
      ...result,
      newlyUnlockedWeapons,
      newlyUnlockedAchievements,
      isNewPersonalBest,
      previousBestScore,
    };

    return {
      updatedSave: next,
      enrichedResult,
    };
  }
}
