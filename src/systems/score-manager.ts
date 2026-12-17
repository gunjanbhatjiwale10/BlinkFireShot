import { SCORING_CONFIG } from '../config/scoring-config';
import type {
  LevelDefinition,
  LevelResultSummary,
  ScoreEvent,
  SurvivalModeConfig,
  SurvivalResultSummary,
  WeaponId,
} from '../config/types';

/**
 * Section 8 — Idempotent Event-Based ScoreManager
 * Reconciles total score from unique event IDs.
 * Enforces: Individual shooting accuracy = (successful individual shots / total emitted shots) * 100.
 * Grenade-affected targets NEVER inflate individual shooting accuracy (BFS-021, BFS-027).
 */
const MAX_TRACKED_IDS = 1024;
const PRUNED_RETAINED_IDS = 512;
const MAX_RETAINED_SCORE_EVENTS = 200;

export class ScoreManager {
  private readonly processedEventIds = new Set<string>();
  private readonly processedShotIds = new Set<string>();
  private readonly processedGrenadeUseIds = new Set<string>();
  private readonly events: ScoreEvent[] = [];

  private baseHitPoints = 0;
  private targetBonusPoints = 0;
  private comboBonusPoints = 0;
  private grenadeScorePoints = 0;

  private shotsFired = 0;
  private individualShotHits = 0;
  private misses = 0;
  private targetsDestroyed = 0;
  private targetsEscaped = 0;
  private combo = 0;
  private bestStreak = 0;
  private grenadesUsed = 0;
  private targetsAffectedByGrenades = 0;
  private finalized = false;

  private addBoundedId(set: Set<string>, id: string): void {
    set.add(id);
    if (set.size > MAX_TRACKED_IDS) {
      let removeCount = set.size - PRUNED_RETAINED_IDS;
      for (const key of set) {
        if (removeCount <= 0) break;
        set.delete(key);
        removeCount -= 1;
      }
    }
  }

  private pushBoundedEvent(evt: ScoreEvent): void {
    this.events.push(evt);
    if (this.events.length > MAX_RETAINED_SCORE_EVENTS) {
      this.events.splice(0, this.events.length - MAX_RETAINED_SCORE_EVENTS);
    }
  }

  public getTrackedMemoryCounts(): {
    processedEventIds: number;
    processedShotIds: number;
    processedGrenadeUseIds: number;
    retainedEvents: number;
  } {
    return {
      processedEventIds: this.processedEventIds.size,
      processedShotIds: this.processedShotIds.size,
      processedGrenadeUseIds: this.processedGrenadeUseIds.size,
      retainedEvents: this.events.length,
    };
  }

  public reset(): void {
    this.processedEventIds.clear();
    this.processedShotIds.clear();
    this.processedGrenadeUseIds.clear();
    this.events.length = 0;
    this.baseHitPoints = 0;
    this.targetBonusPoints = 0;
    this.comboBonusPoints = 0;
    this.grenadeScorePoints = 0;
    this.shotsFired = 0;
    this.individualShotHits = 0;
    this.misses = 0;
    this.targetsDestroyed = 0;
    this.targetsEscaped = 0;
    this.combo = 0;
    this.bestStreak = 0;
    this.grenadesUsed = 0;
    this.targetsAffectedByGrenades = 0;
    this.finalized = false;
  }

  public recordShotEmitted(shotId: string): boolean {
    if (this.finalized || this.processedShotIds.has(shotId)) return false;
    this.addBoundedId(this.processedShotIds, shotId);
    this.shotsFired += 1;
    return true;
  }

  public recordShotHit(params: {
    shotId: string;
    targetId: string;
    pointValue: number;
    destroyed: boolean;
    timestampMs: number;
  }): { totalAwarded: number; comboTriggered: boolean; combo: number } {
    const eventId = `hit::${params.shotId}`;
    if (this.finalized || this.processedEventIds.has(eventId)) {
      return { totalAwarded: 0, comboTriggered: false, combo: this.combo };
    }

    this.addBoundedId(this.processedEventIds, eventId);
    this.individualShotHits += 1;
    this.combo += 1;
    if (this.combo > this.bestStreak) {
      this.bestStreak = this.combo;
    }
    if (params.destroyed) {
      this.targetsDestroyed += 1;
    }

    const base = SCORING_CONFIG.baseHitPoints;
    const targetPts = params.destroyed ? params.pointValue : Math.round(params.pointValue * 0.25);
    this.baseHitPoints += base;
    this.targetBonusPoints += targetPts;

    this.pushBoundedEvent({
      eventId,
      type: 'shot-hit',
      points: base + targetPts,
      targetId: params.targetId,
      shotId: params.shotId,
      timestampMs: params.timestampMs,
    });

    let comboBonus = 0;
    let comboTriggered = false;
    if (this.combo >= SCORING_CONFIG.comboStepThreshold) {
      const steps = this.combo - SCORING_CONFIG.comboStepThreshold + 1;
      comboBonus = Math.min(
        SCORING_CONFIG.maxComboBonusPerHit,
        steps * SCORING_CONFIG.comboBonusPerStep
      );
      this.comboBonusPoints += comboBonus;
      comboTriggered = this.combo % SCORING_CONFIG.comboStepThreshold === 0;
      this.pushBoundedEvent({
        eventId: `combo::${params.shotId}`,
        type: 'combo-bonus',
        points: comboBonus,
        shotId: params.shotId,
        timestampMs: params.timestampMs,
      });
    }

    return {
      totalAwarded: base + targetPts + comboBonus,
      comboTriggered,
      combo: this.combo,
    };
  }

  public recordShotMiss(shotId: string): boolean {
    const missKey = `miss::${shotId}`;
    if (this.finalized || this.processedEventIds.has(missKey)) return false;
    this.addBoundedId(this.processedEventIds, missKey);
    this.misses += 1;
    this.combo = 0;
    return true;
  }

  public recordGrenadeUsed(grenadeEventId: string): boolean {
    if (this.finalized || this.processedGrenadeUseIds.has(grenadeEventId)) return false;
    this.addBoundedId(this.processedGrenadeUseIds, grenadeEventId);
    this.grenadesUsed += 1;
    return true;
  }

  public recordGrenadeTargetAffected(params: {
    grenadeEventId: string;
    targetInstanceId: string;
    targetId: string;
    destroyed: boolean;
    scorePoints: number;
    timestampMs: number;
  }): boolean {
    const eventId = `grenade_hit::${params.grenadeEventId}::${params.targetInstanceId}`;
    if (this.finalized || this.processedEventIds.has(eventId)) return false;
    this.addBoundedId(this.processedEventIds, eventId);

    // Explicitly separate from individualShotHits / shotsFired!
    this.targetsAffectedByGrenades += 1;
    if (params.destroyed) {
      this.targetsDestroyed += 1;
    }
    this.grenadeScorePoints += params.scorePoints;
    this.pushBoundedEvent({
      eventId,
      type: 'grenade-hit',
      points: params.scorePoints,
      targetId: params.targetId,
      grenadeEventId: params.grenadeEventId,
      timestampMs: params.timestampMs,
    });
    return true;
  }

  public recordTargetEscaped(targetInstanceId: string): boolean {
    const escKey = `escape::${targetInstanceId}`;
    if (this.finalized || this.processedEventIds.has(escKey)) return false;
    this.addBoundedId(this.processedEventIds, escKey);
    this.targetsEscaped += 1;
    return true;
  }

  public getCurrentScore(): number {
    return (
      this.baseHitPoints +
      this.targetBonusPoints +
      this.comboBonusPoints +
      this.grenadeScorePoints
    );
  }

  public getAccuracyPercent(): number {
    if (this.shotsFired <= 0) return 0;
    return Math.round((this.individualShotHits / this.shotsFired) * 1000) / 10;
  }

  public getCombo(): number {
    return this.combo;
  }

  public getBestStreak(): number {
    return this.bestStreak;
  }

  public getTargetsDestroyed(): number {
    return this.targetsDestroyed;
  }

  public getTargetsEscaped(): number {
    return this.targetsEscaped;
  }

  public getShotsFired(): number {
    return this.shotsFired;
  }

  public getIndividualShotHits(): number {
    return this.individualShotHits;
  }

  public getMisses(): number {
    return this.misses;
  }

  public getGrenadesUsed(): number {
    return this.grenadesUsed;
  }

  public getTargetsAffectedByGrenades(): number {
    return this.targetsAffectedByGrenades;
  }

  public getEventLog(): readonly ScoreEvent[] {
    return this.events;
  }

  public finalizeLevel(params: {
    level: LevelDefinition;
    completed: boolean;
    failureReason?: LevelResultSummary['failureReason'];
    durationSec: number;
    weaponUsed: WeaponId;
    timestampMs: number;
  }): LevelResultSummary | null {
    if (this.finalized) return null;
    this.finalized = true;

    const accuracyPercent = this.getAccuracyPercent();
    let accuracyBonusPoints = 0;
    let completionBonusPoints = 0;

    if (params.completed) {
      completionBonusPoints = params.level.rewards.completionBonus;
      this.events.push({
        eventId: `complete::${params.level.levelId}`,
        type: 'completion-bonus',
        points: completionBonusPoints,
        timestampMs: params.timestampMs,
      });

      if (this.shotsFired > 0 && this.misses === 0 && this.individualShotHits > 0) {
        accuracyBonusPoints = SCORING_CONFIG.perfectRoundBonus;
      } else if (accuracyPercent >= SCORING_CONFIG.accuracyBonusHighThreshold) {
        accuracyBonusPoints = SCORING_CONFIG.accuracyBonusHighPoints;
      } else if (accuracyPercent >= SCORING_CONFIG.accuracyBonusMidThreshold) {
        accuracyBonusPoints = SCORING_CONFIG.accuracyBonusMidPoints;
      }

      if (accuracyBonusPoints > 0) {
        this.events.push({
          eventId: `accuracy::${params.level.levelId}`,
          type: 'accuracy-bonus',
          points: accuracyBonusPoints,
          timestampMs: params.timestampMs,
        });
      }
    }

    const finalScore =
      this.baseHitPoints +
      this.targetBonusPoints +
      this.comboBonusPoints +
      this.grenadeScorePoints +
      accuracyBonusPoints +
      completionBonusPoints;

    return {
      levelId: params.level.levelId,
      modeId: params.level.modeId,
      levelNumber: params.level.levelNumber,
      chapterNumber: params.level.chapterNumber,
      chapterName: params.level.chapterName,
      chapterLevelNumber: params.level.chapterLevelNumber,
      completed: params.completed,
      failureReason: params.failureReason,
      finalScore,
      baseHitPoints: this.baseHitPoints,
      targetBonusPoints: this.targetBonusPoints,
      comboBonusPoints: this.comboBonusPoints,
      accuracyBonusPoints,
      completionBonusPoints,
      grenadeScorePoints: this.grenadeScorePoints,
      durationSec: Math.round(params.durationSec * 10) / 10,
      targetsHit: this.individualShotHits + this.targetsAffectedByGrenades,
      targetsDestroyed: this.targetsDestroyed,
      targetsEscaped: this.targetsEscaped,
      shotsFired: this.shotsFired,
      individualShotHits: this.individualShotHits,
      misses: this.misses,
      accuracyPercent,
      bestStreak: this.bestStreak,
      grenadesUsed: this.grenadesUsed,
      targetsAffectedByGrenades: this.targetsAffectedByGrenades,
      weaponUsed: params.weaponUsed,
      grenadeRewardEarned: params.completed ? params.level.rewards.grenadeReward : 0,
      newlyUnlockedWeapons: [],
      newlyUnlockedAchievements: [],
      isNewPersonalBest: false,
      previousBestScore: 0,
    };
  }

  public finalizeSurvivalSession(params: {
    config: SurvivalModeConfig;
    completed: boolean;
    failureReason?: SurvivalResultSummary['failureReason'];
    durationSec: number;
    waveReached: number;
    weaponUsed: WeaponId;
    timestampMs: number;
  }): SurvivalResultSummary | null {
    if (this.finalized) return null;
    this.finalized = true;

    const accuracyPercent = this.getAccuracyPercent();
    const completionBonusPoints = params.completed ? params.config.completionBonusPoints : 0;
    if (completionBonusPoints > 0) {
      this.events.push({
        eventId: `complete::${params.config.modeId}`,
        type: 'completion-bonus',
        points: completionBonusPoints,
        timestampMs: params.timestampMs,
      });
    }

    const finalScore =
      this.baseHitPoints +
      this.targetBonusPoints +
      this.comboBonusPoints +
      this.grenadeScorePoints +
      completionBonusPoints;

    return {
      sessionKind:
        params.config.modeId === 'endless-marathon' ? 'endless-marathon' : 'survival-rush',
      modeId: params.config.modeId,
      displayName: params.config.displayName,
      completed: params.completed,
      failureReason: params.failureReason,
      finalScore,
      baseHitPoints: this.baseHitPoints,
      targetBonusPoints: this.targetBonusPoints,
      comboBonusPoints: this.comboBonusPoints,
      completionBonusPoints,
      grenadeScorePoints: this.grenadeScorePoints,
      durationSec: Math.round(params.durationSec * 10) / 10,
      waveReached: Math.max(1, params.waveReached),
      targetsHit: this.individualShotHits + this.targetsAffectedByGrenades,
      targetsDestroyed: this.targetsDestroyed,
      targetsEscaped: this.targetsEscaped,
      shotsFired: this.shotsFired,
      individualShotHits: this.individualShotHits,
      misses: this.misses,
      accuracyPercent,
      bestStreak: this.bestStreak,
      grenadesUsed: this.grenadesUsed,
      targetsAffectedByGrenades: this.targetsAffectedByGrenades,
      weaponUsed: params.weaponUsed,
      isNewPersonalBest: false,
      previousBestScore: 0,
    };
  }
}
