import { DEFAULT_WORLD_CONFIG, PROVISIONAL_DEFAULTS } from '../config/provisional-defaults';
import type {
  ActiveHudSnapshot,
  ArcadeModeId,
  DifficultySetting,
  GameplayState,
  LevelDefinition,
  LevelResultSummary,
  SessionKind,
  SurvivalModeConfig,
  SurvivalResultSummary,
  WeaponId,
  WorldConfig,
} from '../config/types';
import { computeEffectiveMaxEscapes } from '../data/difficulty';
import { GRENADE_CONFIG } from '../data/grenades';
import { getSurvivalModeConfig } from '../data/survival-modes';
import { STARTING_WEAPON_IDS } from '../data/weapons';
import { AimController, type AimState } from './aim-controller';
import { CollisionResolver } from './collision-resolver';
import { GrenadeManager } from './grenade-manager';
import { GunController } from './gun-controller';
import { ProjectileManager } from './projectile-manager';
import { ScoreManager } from './score-manager';
import { SurvivalWaveDirector } from './survival-wave-director';
import { TargetManager } from './target-manager';
import { WeaponManager } from './weapon-manager';

export type VisualEffectEvent =
  | { type: 'muzzle-flash'; x: number; y: number; angleRad: number; colorHex: string }
  | { type: 'arcade-tag'; x: number; y: number; points: number; destroyed: boolean; targetName: string; combo: number }
  | { type: 'miss-puff'; x: number; y: number }
  | { type: 'aim-rejected'; x: number; y: number }
  | { type: 'grenade-launch'; x: number; y: number; targetX: number; targetY: number }
  | { type: 'grenade-blast'; x: number; y: number; radius: number; affectedCount: number }
  | { type: 'grenade-replenish'; x: number; y: number }
  | { type: 'reload-start'; durationMs: number }
  | { type: 'reload-complete' }
  | { type: 'escape-alert'; x: number; y: number }
  | { type: 'wave-advance'; waveNumber: number; label: string };

export interface EngineStepInput {
  moveDirection: number; // -1, 0, +1
  aimWorldX?: number;
  aimWorldY?: number;
  fireTriggered?: boolean; // Single press / click
  fireHeld?: boolean; // Continuous hold
  reloadTriggered?: boolean;
  grenadeTriggered?: boolean;
}

export interface GameplayEngineCallbacks {
  onLevelEnd?: (summary: LevelResultSummary) => void;
  onSurvivalEnd?: (summary: SurvivalResultSummary) => void;
  onStateChange?: (state: GameplayState) => void;
  onFxEvent?: (fx: VisualEffectEvent) => void;
}

/**
 * Core deterministic BlinkFireShot gameplay engine.
 * Completely decoupled from Phaser rendering so all rules, geometry, collisions,
 * grenades, scoring, and state transitions are testable and single-source-of-truth.
 */
export class GameplayEngine {
  public readonly world: WorldConfig;
  public readonly gun: GunController;
  public readonly aim: AimController;
  public readonly weapons: WeaponManager;
  public readonly projectiles: ProjectileManager;
  public readonly targets: TargetManager;
  public readonly collisions: CollisionResolver;
  public readonly grenades: GrenadeManager;
  public readonly scoring: ScoreManager;

  private state: GameplayState = 'Loading';
  private activeSessionKind: SessionKind = 'campaign';
  private activeLevel: LevelDefinition | null = null;
  private activeSurvivalConfig: SurvivalModeConfig | null = null;
  private survivalDirector: SurvivalWaveDirector | null = null;
  private survivalWaveNumber = 1;
  private difficulty: DifficultySetting = 'normal';
  private elapsedMs = 0;
  private aimRejectedNoticeMs = 0;
  private errorMessage: string | undefined;
  private callbacks: GameplayEngineCallbacks;
  private levelEndProcessed = false;
  private currentAimState: AimState;

  constructor(
    unlockedWeapons: WeaponId[] = [...STARTING_WEAPON_IDS],
    selectedWeapon: WeaponId = 'basic-blaster',
    world: WorldConfig = DEFAULT_WORLD_CONFIG,
    callbacks: GameplayEngineCallbacks = {}
  ) {
    this.world = { ...world };
    this.callbacks = callbacks;
    this.gun = new GunController(this.world);
    this.aim = new AimController(this.world.width / 2, this.world.height * 0.35);
    this.weapons = new WeaponManager(unlockedWeapons, selectedWeapon);
    this.projectiles = new ProjectileManager(this.world);
    this.targets = new TargetManager(this.world);
    this.collisions = new CollisionResolver();
    this.grenades = new GrenadeManager(GRENADE_CONFIG, this.world);
    this.scoring = new ScoreManager();
    this.currentAimState = this.aim.evaluate(this.gun.firingOriginX, this.gun.firingOriginY);
  }

  /**
   * Adapt logical world dimensions to match the exact aspect ratio of desktop, tablet, or mobile
   * viewports so gameplay renders full-screen edge-to-edge with zero black letterbox/pillarbox bars
   * while preserving fixed bottom rail, upper-180° firing arc, and readable target/turret proportions.
   */
  public resizeWorldForViewport(
    viewportWidth: number,
    viewportHeight: number,
    touchControlsVisible: boolean
  ): { width: number; height: number } {
    const safeW = Math.max(240, viewportWidth);
    const safeH = Math.max(240, viewportHeight);
    const isPortrait = safeH > safeW;

    let nextW: number;
    let nextH: number;
    if (isPortrait) {
      nextW = safeW <= 540 ? 640 : 760;
      nextH = Math.max(680, Math.round(nextW * (safeH / safeW)));
    } else {
      nextH = 720;
      nextW = Math.max(720, Math.min(2048, Math.round(nextH * (safeW / safeH))));
    }

    const prevMinX = this.world.railMinX;
    const prevMaxX = this.world.railMaxX;

    const railPadX = isPortrait
      ? Math.max(48, Math.round(nextW * 0.08))
      : Math.max(64, Math.round(nextW * 0.075));

    // Keep gun rail cleanly positioned at bottom deck, clearing touch buttons on all touch viewports
    const bottomDeckOffset = isPortrait
      ? touchControlsVisible
        ? safeW <= 540
          ? 200
          : 150
        : 92
      : touchControlsVisible
      ? safeH <= 500
        ? 168
        : 124
      : 72;

    this.world.width = nextW;
    this.world.height = nextH;
    this.world.railMinX = railPadX;
    this.world.railMaxX = Math.max(railPadX + 120, nextW - railPadX);
    this.world.railY = Math.max(nextH * 0.65, nextH - bottomDeckOffset);
    this.world.lowerEntryReachableY = Math.round(
      this.world.railY * PROVISIONAL_DEFAULTS.lowerOriginRouting.safeReachableYRatio
    );

    this.gun.syncToWorldBounds(prevMinX, prevMaxX);
    this.currentAimState = this.aim.evaluate(this.gun.firingOriginX, this.gun.firingOriginY);

    return { width: nextW, height: nextH };
  }

  public setCallbacks(callbacks: GameplayEngineCallbacks): void {
    this.callbacks = callbacks;
  }

  public getState(): GameplayState {
    return this.state;
  }

  public getActiveLevel(): LevelDefinition | null {
    return this.activeLevel;
  }

  public getActiveSurvivalConfig(): SurvivalModeConfig | null {
    return this.activeSurvivalConfig;
  }

  public getSessionKind(): SessionKind {
    return this.activeSessionKind;
  }

  public getAimState(): AimState {
    return this.currentAimState;
  }

  public setDifficulty(difficulty: DifficultySetting): void {
    this.difficulty = difficulty;
    this.targets.setDifficulty(difficulty);
  }

  public getDifficulty(): DifficultySetting {
    return this.difficulty;
  }

  public getEffectiveMaxEscapes(): number {
    if (this.activeSurvivalConfig) {
      return computeEffectiveMaxEscapes(this.activeSurvivalConfig.maxEscapes, this.difficulty, true);
    }
    if (this.activeLevel) {
      return computeEffectiveMaxEscapes(this.activeLevel.objectives.maxEscapes, this.difficulty, false);
    }
    return computeEffectiveMaxEscapes(5, this.difficulty, false);
  }

  private transitionState(next: GameplayState): void {
    if (this.state === next) return;
    this.state = next;
    this.callbacks.onStateChange?.(next);
  }

  private emitFx(fx: VisualEffectEvent): void {
    this.callbacks.onFxEvent?.(fx);
  }

  public loadLevel(
    level: LevelDefinition,
    selectedWeapon?: WeaponId,
    difficulty?: DifficultySetting
  ): void {
    if (difficulty) {
      this.setDifficulty(difficulty);
    }
    this.activeSessionKind = 'campaign';
    this.activeLevel = level;
    this.activeSurvivalConfig = null;
    this.survivalDirector = null;
    this.survivalWaveNumber = 1;
    this.levelEndProcessed = false;
    this.elapsedMs = 0;
    this.aimRejectedNoticeMs = 0;
    this.errorMessage = undefined;

    if (selectedWeapon) {
      this.weapons.selectWeapon(selectedWeapon);
    }

    this.gun.reset();
    this.aim.setAimWorldPoint(this.world.width / 2, this.world.height * 0.35);
    this.currentAimState = this.aim.evaluate(this.gun.firingOriginX, this.gun.firingOriginY);

    this.weapons.configureForLevel(level.playerResources.ammoTotal, { infiniteReserve: false });
    this.projectiles.clearAll();
    this.targets.setDifficulty(this.difficulty);
    this.targets.loadLevel(level);
    this.collisions.reset();
    this.grenades.configureForLevel(level.playerResources.startingGrenades);
    this.scoring.reset();

    this.transitionState('Ready');
  }

  public loadSurvivalSession(
    modeId: ArcadeModeId,
    selectedWeapon?: WeaponId,
    difficulty?: DifficultySetting
  ): boolean {
    const config = getSurvivalModeConfig(modeId);
    if (!config) {
      return false;
    }

    if (difficulty) {
      this.setDifficulty(difficulty);
    }
    this.activeSessionKind = modeId === 'endless-marathon' ? 'endless-marathon' : 'survival-rush';
    this.activeLevel = null;
    this.activeSurvivalConfig = config;
    this.survivalDirector = new SurvivalWaveDirector(config);
    this.survivalWaveNumber = 1;
    this.levelEndProcessed = false;
    this.elapsedMs = 0;
    this.aimRejectedNoticeMs = 0;
    this.errorMessage = undefined;

    if (selectedWeapon) {
      this.weapons.selectWeapon(selectedWeapon);
    }

    this.gun.reset();
    this.aim.setAimWorldPoint(this.world.width / 2, this.world.height * 0.35);
    this.currentAimState = this.aim.evaluate(this.gun.firingOriginX, this.gun.firingOriginY);

    this.weapons.configureForLevel(0, { infiniteReserve: config.infiniteReserveAmmo });
    this.projectiles.clearAll();
    this.targets.setDifficulty(this.difficulty);
    this.targets.configureDynamicMode(config.tiers[0].maxConcurrent);
    this.collisions.reset();
    this.grenades.configureForLevel(config.startingGrenades);
    this.scoring.reset();

    this.transitionState('Ready');
    return true;
  }

  public startPlaying(): boolean {
    if (this.state !== 'Ready' || (!this.activeLevel && !this.activeSurvivalConfig)) return false;
    this.transitionState('Playing');
    return true;
  }

  public pause(): boolean {
    if (this.state !== 'Playing') return false;
    this.transitionState('Paused');
    return true;
  }

  public resume(): boolean {
    if (this.state !== 'Paused') return false;
    this.transitionState('Playing');
    return true;
  }

  public enterErrorRecovery(message: string): void {
    this.errorMessage = message;
    this.transitionState('ErrorRecovery');
  }

  /**
   * Section 4 provisional rule: weapon switching allowed while Paused or Ready (between levels),
   * or live if configuration permits.
   */
  public switchWeapon(weaponId: WeaponId): boolean {
    if (
      PROVISIONAL_DEFAULTS.weaponSwitchingPolicy === 'paused-or-between-levels' &&
      this.state === 'Playing'
    ) {
      return false;
    }
    return this.weapons.selectWeapon(weaponId);
  }

  /**
   * Advance simulation by rawDtMs.
   * Clamps delta to world.maxDeltaMs (Section 11.5) to prevent tab-switch teleporting.
   * Completely freezes simulation when state !== 'Playing'.
   */
  public step(rawDtMs: number, input: EngineStepInput): void {
    if (input.aimWorldX !== undefined && input.aimWorldY !== undefined) {
      this.aim.setAimWorldPoint(input.aimWorldX, input.aimWorldY);
    }

    if (this.state !== 'Playing' || (!this.activeLevel && !this.activeSurvivalConfig)) {
      // Keep aim evaluation synced cleanly for visual barrel preview in Ready only; freeze in Paused
      if (this.state === 'Ready') {
        this.currentAimState = this.aim.evaluate(this.gun.firingOriginX, this.gun.firingOriginY);
      }
      return;
    }

    const dtMs = Math.max(0, Math.min(this.world.maxDeltaMs, rawDtMs));
    const dtSec = dtMs / 1000;
    this.elapsedMs += dtMs;

    if (this.aimRejectedNoticeMs > 0) {
      this.aimRejectedNoticeMs = Math.max(0, this.aimRejectedNoticeMs - dtMs);
    }

    // 1. Horizontal rail movement (simultaneous with aiming/firing)
    if (input.moveDirection !== 0) {
      this.gun.moveHorizontal(input.moveDirection, dtSec);
    }

    // 2. Recalculate world-coordinate aim & upper 180-deg validation
    this.currentAimState = this.aim.evaluate(this.gun.firingOriginX, this.gun.firingOriginY);

    // 3. Weapon timers & reload
    const weaponUpdate = this.weapons.update(dtMs);
    if (weaponUpdate.reloadCompleted) {
      this.emitFx({ type: 'reload-complete' });
    }

    if (input.reloadTriggered) {
      const started = this.weapons.startReload(this.state);
      if (started) {
        this.emitFx({ type: 'reload-start', durationMs: this.weapons.getCurrentWeapon().reloadDurationMs });
      }
    }

    // 4. Fire handling (strictly 1 projectile per accepted action)
    if (input.fireTriggered || input.fireHeld) {
      const attempt = this.weapons.attemptFire({
        gameplayState: this.state,
        isValidUpperArc: this.currentAimState.isValidUpperArc,
        isHeldRepeat: !input.fireTriggered && Boolean(input.fireHeld),
      });

      if (attempt.accepted && attempt.shotId && attempt.weapon) {
        this.scoring.recordShotEmitted(attempt.shotId);
        const proj = this.projectiles.spawnSingleProjectile({
          shotId: attempt.shotId,
          weapon: attempt.weapon,
          originX: this.gun.firingOriginX,
          originY: this.gun.firingOriginY,
          dirX: this.currentAimState.dirX,
          dirY: this.currentAimState.dirY,
          angleRad: this.currentAimState.angleRad,
          barrelSide: attempt.barrelSide ?? 'center',
        });
        this.emitFx({
          type: 'muzzle-flash',
          x: proj.x,
          y: proj.y,
          angleRad: proj.angleRad,
          colorHex: proj.colorHex,
        });
      } else if (attempt.reason === 'below-plane' && input.fireTriggered) {
        this.aimRejectedNoticeMs = 750;
        this.emitFx({
          type: 'aim-rejected',
          x: this.currentAimState.targetWorldX,
          y: this.currentAimState.targetWorldY,
        });
      } else if (attempt.reason === 'empty-magazine' && input.fireTriggered) {
        const started = this.weapons.startReload(this.state);
        if (started) {
          this.emitFx({ type: 'reload-start', durationMs: this.weapons.getCurrentWeapon().reloadDurationMs });
        }
      }
    }

    // 5. Grenade deployment
    if (input.grenadeTriggered) {
      const deployResult = this.grenades.deploy({
        gameplayState: this.state,
        originX: this.gun.firingOriginX,
        originY: this.gun.firingOriginY,
        targetX: this.currentAimState.targetWorldX,
        targetY: this.currentAimState.isValidUpperArc
          ? this.currentAimState.targetWorldY
          : this.gun.firingOriginY - 180,
      });

      if (deployResult.accepted && deployResult.grenade) {
        this.scoring.recordGrenadeUsed(deployResult.grenade.grenadeEventId);
        this.emitFx({
          type: 'grenade-launch',
          x: deployResult.grenade.startX,
          y: deployResult.grenade.startY,
          targetX: deployResult.grenade.targetX,
          targetY: deployResult.grenade.targetY,
        });
      }
    }

    // 6. Update projectiles & record misses
    const missedProjectiles = this.projectiles.update(dtSec);
    for (const missed of missedProjectiles) {
      this.scoring.recordShotMiss(missed.shotId);
      this.emitFx({ type: 'miss-puff', x: missed.x, y: missed.y });
    }

    // 6.5 Feed dynamic mixed-target waves when playing Survival Rush or Endless Marathon
    if (this.activeSurvivalConfig && this.survivalDirector) {
      const directorOutcome = this.survivalDirector.update(
        dtMs,
        this.elapsedMs / 1000,
        {
          accuracyPercent: this.scoring.getAccuracyPercent(),
          combo: this.scoring.getCombo(),
          targetsDestroyed: this.scoring.getTargetsDestroyed(),
        },
        this.targets
      );
      this.survivalWaveNumber = directorOutcome.waveNumber;
      if (directorOutcome.waveAdvanced) {
        this.emitFx({
          type: 'wave-advance',
          waveNumber: directorOutcome.waveNumber,
          label: directorOutcome.tierLabel,
        });
      }
    }

    // 7. Update targets & record escapes
    const targetUpdate = this.targets.update(dtMs);
    for (const escaped of targetUpdate.escaped) {
      if (escaped.definition.escapeRule === 'count-escape') {
        this.scoring.recordTargetEscaped(escaped.instanceId);
        this.emitFx({ type: 'escape-alert', x: escaped.x, y: escaped.y });
      }
    }

    // 8. Resolve projectile-target collisions (idempotent 1-hit-per-projectile)
    const hits = this.collisions.resolveAll(
      this.projectiles.getActiveProjectiles(),
      this.targets.getActiveTargets(),
      this.targets
    );
    for (const hit of hits) {
      const scoreOutcome = this.scoring.recordShotHit({
        shotId: hit.shotId,
        targetId: hit.targetId,
        pointValue: hit.pointValue,
        destroyed: hit.destroyed,
        timestampMs: this.elapsedMs,
      });
      this.emitFx({
        type: 'arcade-tag',
        x: hit.x,
        y: hit.y,
        points: scoreOutcome.totalAwarded,
        destroyed: hit.destroyed,
        targetName: hit.targetId,
        combo: scoreOutcome.combo,
      });

      const replenished = this.grenades.registerIndividualHitForReplenishment();
      if (replenished) {
        this.emitFx({
          type: 'grenade-replenish',
          x: this.gun.x,
          y: this.gun.firingOriginY - 36,
        });
      }
    }

    // 9. Update active grenades & apply radius effects
    const detonations = this.grenades.update(dtMs, this.targets);
    for (const blast of detonations) {
      for (const affected of blast.affectedTargets) {
        this.scoring.recordGrenadeTargetAffected({
          grenadeEventId: blast.grenadeEventId,
          targetInstanceId: affected.targetInstanceId,
          targetId: affected.targetId,
          destroyed: affected.destroyed,
          scorePoints: affected.scorePoints,
          timestampMs: this.elapsedMs,
        });
        this.emitFx({
          type: 'arcade-tag',
          x: affected.x,
          y: affected.y,
          points: affected.scorePoints,
          destroyed: affected.destroyed,
          targetName: affected.targetId,
          combo: 0,
        });
      }
      this.emitFx({
        type: 'grenade-blast',
        x: blast.x,
        y: blast.y,
        radius: blast.radius,
        affectedCount: blast.affectedTargets.length,
      });
    }

    // 10. Evaluate explicit completion / failure conditions by active session kind
    if (this.activeSessionKind === 'campaign') {
      this.evaluateLevelEnd();
    } else {
      this.evaluateSurvivalEnd();
    }
  }

  private evaluateLevelEnd(): void {
    if (this.levelEndProcessed || !this.activeLevel) return;
    const lvl = this.activeLevel;
    const destroyed = this.scoring.getTargetsDestroyed();
    const escaped = this.scoring.getTargetsEscaped();

    // Completion check
    if (destroyed >= lvl.objectives.requiredHits) {
      this.completeLevel(true);
      return;
    }

    // Failure checks (explicit & transparent)
    const maxEscapes = this.getEffectiveMaxEscapes();
    if (PROVISIONAL_DEFAULTS.failOnMaxEscapes && escaped > maxEscapes) {
      this.completeLevel(false, 'escapes');
      return;
    }

    if (
      PROVISIONAL_DEFAULTS.failOnTimerExpiry &&
      lvl.objectives.timeLimitSec !== undefined &&
      this.elapsedMs / 1000 >= lvl.objectives.timeLimitSec
    ) {
      this.completeLevel(false, 'timeout');
      return;
    }

    // Check if remaining spawnable + active targets cannot possibly reach requiredHits
    const remainingPossibleTargets =
      this.targets.getRemainingToSpawn() + this.targets.getActiveCount();
    if (destroyed + remainingPossibleTargets < lvl.objectives.requiredHits) {
      this.completeLevel(false, 'targets-depleted');
      return;
    }

    // Check ammo exhaustion only when zero ammo, zero active projectiles, zero grenades & zero active grenades
    if (
      PROVISIONAL_DEFAULTS.failOnAmmoExhaustion &&
      this.weapons.getTotalRemainingAmmo() === 0 &&
      this.projectiles.getActiveCount() === 0 &&
      this.grenades.getInventory() === 0 &&
      this.grenades.getActiveGrenades().length === 0
    ) {
      this.completeLevel(false, 'ammo-exhausted');
      return;
    }
  }

  private completeLevel(
    completed: boolean,
    failureReason?: LevelResultSummary['failureReason']
  ): void {
    if (this.levelEndProcessed || !this.activeLevel) return;
    this.levelEndProcessed = true;

    this.transitionState(completed ? 'LevelComplete' : 'LevelFailed');
    const summary = this.scoring.finalizeLevel({
      level: this.activeLevel,
      completed,
      failureReason,
      durationSec: this.elapsedMs / 1000,
      weaponUsed: this.weapons.getCurrentWeaponId(),
      timestampMs: this.elapsedMs,
    });

    this.transitionState('Results');
    if (summary) {
      this.callbacks.onLevelEnd?.(summary);
    }
  }

  private evaluateSurvivalEnd(): void {
    if (this.levelEndProcessed || !this.activeSurvivalConfig) return;
    const cfg = this.activeSurvivalConfig;
    const escaped = this.scoring.getTargetsEscaped();

    if (escaped > this.getEffectiveMaxEscapes()) {
      this.completeSurvival(false, 'escapes');
      return;
    }

    if (cfg.durationLimitSec !== null && this.elapsedMs / 1000 >= cfg.durationLimitSec) {
      this.completeSurvival(true);
    }
  }

  private completeSurvival(
    completed: boolean,
    failureReason?: SurvivalResultSummary['failureReason']
  ): void {
    if (this.levelEndProcessed || !this.activeSurvivalConfig) return;
    this.levelEndProcessed = true;

    this.transitionState(completed ? 'LevelComplete' : 'LevelFailed');
    const summary = this.scoring.finalizeSurvivalSession({
      config: this.activeSurvivalConfig,
      completed,
      failureReason,
      durationSec: this.elapsedMs / 1000,
      waveReached: this.survivalWaveNumber,
      weaponUsed: this.weapons.getCurrentWeaponId(),
      timestampMs: this.elapsedMs,
    });

    this.transitionState('Results');
    if (summary) {
      this.callbacks.onSurvivalEnd?.(summary);
    }
  }

  public getHudSnapshot(): ActiveHudSnapshot {
    const lvl = this.activeLevel;
    const surv = this.activeSurvivalConfig;
    const weapon = this.weapons.getCurrentWeapon();
    const replenish = this.grenades.getReplenishProgress();
    const elapsedSec = this.elapsedMs / 1000;

    if (surv) {
      const timeRemainingSec =
        surv.durationLimitSec !== null ? Math.max(0, surv.durationLimitSec - elapsedSec) : null;
      return {
        gameplayState: this.state,
        sessionKind: this.activeSessionKind,
        playModeId: surv.modeId,
        modeDisplayName: surv.displayName,
        difficulty: this.difficulty,
        waveNumber: this.survivalWaveNumber,
        infiniteReserveAmmo: surv.infiniteReserveAmmo,
        modeId: lvl?.modeId ?? 'animal-kingdom',
        levelNumber: this.survivalWaveNumber,
        levelId: surv.modeId,
        chapterNumber: 1,
        chapterName: surv.subtitle,
        chapterLevelNumber: this.survivalWaveNumber,
        score: this.scoring.getCurrentScore(),
        combo: this.scoring.getCombo(),
        bestStreak: this.scoring.getBestStreak(),
        targetsDestroyed: this.scoring.getTargetsDestroyed(),
        requiredHits: 0,
        targetsEscaped: this.scoring.getTargetsEscaped(),
        maxEscapes: this.getEffectiveMaxEscapes(),
        magazineAmmo: this.weapons.getMagazineAmmo(),
        magazineCapacity: weapon.magazineCapacity,
        reserveAmmo: this.weapons.getReserveAmmo(),
        isReloading: this.weapons.getIsReloading(),
        reloadProgress: this.weapons.getReloadProgress(),
        grenades: this.grenades.getInventory(),
        maxGrenades: this.grenades.getMaxInventory(),
        grenadeReplenishProgress: replenish.current,
        grenadeReplenishThreshold: replenish.threshold,
        timeRemainingSec,
        elapsedSec,
        weaponId: weapon.weaponId,
        shotsFired: this.scoring.getShotsFired(),
        individualHits: this.scoring.getIndividualShotHits(),
        accuracyPercent: this.scoring.getAccuracyPercent(),
        aimRejectedNotice: this.aimRejectedNoticeMs > 0,
        errorMessage: this.errorMessage,
      };
    }

    const timeLimitSec = lvl?.objectives.timeLimitSec ?? null;
    const timeRemainingSec =
      timeLimitSec !== null ? Math.max(0, timeLimitSec - elapsedSec) : null;

    return {
      gameplayState: this.state,
      sessionKind: 'campaign',
      playModeId: lvl?.modeId ?? 'animal-kingdom',
      modeDisplayName:
        lvl?.modeId === 'fruit-veggie-world' ? 'Fruit & Veggie World' : 'Animal Kingdom',
      difficulty: this.difficulty,
      waveNumber: lvl?.levelNumber ?? 1,
      infiniteReserveAmmo: false,
      modeId: lvl?.modeId ?? 'animal-kingdom',
      levelNumber: lvl?.levelNumber ?? 1,
      levelId: lvl?.levelId ?? 'animal-kingdom-001',
      chapterNumber: lvl?.chapterNumber ?? 1,
      chapterName: lvl?.chapterName ?? 'Green Forest',
      chapterLevelNumber: lvl?.chapterLevelNumber ?? 1,
      score: this.scoring.getCurrentScore(),
      combo: this.scoring.getCombo(),
      bestStreak: this.scoring.getBestStreak(),
      targetsDestroyed: this.scoring.getTargetsDestroyed(),
      requiredHits: lvl?.objectives.requiredHits ?? 6,
      targetsEscaped: this.scoring.getTargetsEscaped(),
      maxEscapes: this.getEffectiveMaxEscapes(),
      magazineAmmo: this.weapons.getMagazineAmmo(),
      magazineCapacity: weapon.magazineCapacity,
      reserveAmmo: this.weapons.getReserveAmmo(),
      isReloading: this.weapons.getIsReloading(),
      reloadProgress: this.weapons.getReloadProgress(),
      grenades: this.grenades.getInventory(),
      maxGrenades: this.grenades.getMaxInventory(),
      grenadeReplenishProgress: replenish.current,
      grenadeReplenishThreshold: replenish.threshold,
      timeRemainingSec,
      elapsedSec,
      weaponId: weapon.weaponId,
      shotsFired: this.scoring.getShotsFired(),
      individualHits: this.scoring.getIndividualShotHits(),
      accuracyPercent: this.scoring.getAccuracyPercent(),
      aimRejectedNotice: this.aimRejectedNoticeMs > 0,
      errorMessage: this.errorMessage,
    };
  }
}
