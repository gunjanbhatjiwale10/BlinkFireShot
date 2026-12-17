import type {
  SpawnDirection,
  SurvivalDifficultyTier,
  SurvivalModeConfig,
  TargetDefinition,
} from '../config/types';
import { TARGET_CATALOG } from '../data/targets';
import type { TargetManager } from './target-manager';

const UPPER_AND_SIDE_DIRECTIONS: SpawnDirection[] = [
  'top',
  'left',
  'right',
  'top-left',
  'top-right',
];

const ALL_EIGHT_DIRECTIONS: SpawnDirection[] = [
  'top',
  'left',
  'right',
  'top-left',
  'top-right',
  'bottom',
  'bottom-left',
  'bottom-right',
];

export interface SurvivalDirectorUpdateOutcome {
  waveNumber: number;
  waveAdvanced: boolean;
  tierLabel: string;
}

/**
 * Feeds continuous mixed-target spawns (across all 33 Animal Kingdom + Fruit & Veggie targets)
 * into TargetManager's existing object pool without creating duplicate gameplay engines.
 */
export class SurvivalWaveDirector {
  private readonly config: SurvivalModeConfig;
  private readonly enabledCatalog: TargetDefinition[];
  private currentWave = 1;
  private dirCursor = 0;
  private spawnPumpAccumMs = 0;

  constructor(config: SurvivalModeConfig) {
    this.config = config;
    this.enabledCatalog = TARGET_CATALOG.filter((t) => t.enabled);
  }

  public reset(): void {
    this.currentWave = 1;
    this.dirCursor = 0;
    this.spawnPumpAccumMs = 0;
  }

  public getWaveNumber(): number {
    return this.currentWave;
  }

  public getTierForElapsed(elapsedSec: number, waveNumber = this.currentWave): SurvivalDifficultyTier {
    if (this.config.modeId === 'endless-marathon') {
      return this.getEndlessTierForWave(waveNumber, elapsedSec);
    }

    let selected = this.config.tiers[0];
    for (const tier of this.config.tiers) {
      if (elapsedSec >= tier.elapsedStartSec) {
        selected = tier;
      }
    }
    return selected;
  }

  public getEndlessTierForWave(waveNumber: number, elapsedSec = 0): SurvivalDifficultyTier {
    const w = Math.max(1, Math.floor(waveNumber));
    const maxConcurrent = Math.min(9, 4 + Math.floor((w - 1) / 2));
    const spawnIntervalMs = Math.max(560, Math.round(1150 * Math.pow(0.945, w - 1)));
    const speedMultiplier = Math.min(1.42, Number((0.95 + (w - 1) * 0.045).toFixed(2)));
    const includeLowerEntries = w >= 2;
    const maxTargetHp: 1 | 2 | 3 = w >= 3 ? 3 : w === 2 ? 2 : 1;
    const heavyTargetWeight =
      w < 3 ? 0 : Math.min(0.25, Number((0.05 + ((w - 3) / 9) * 0.2).toFixed(3)));

    const label =
      w >= 12
        ? 'Coliseum Peak'
        : w >= 9
        ? 'Marathon Apex'
        : w >= 5
        ? 'Starlight Gauntlet'
        : w >= 3
        ? 'Stamina Surge'
        : w === 2
        ? 'Twilight Shift'
        : 'Coliseum Opening';

    return {
      waveStart: w,
      elapsedStartSec: elapsedSec,
      label,
      maxConcurrent,
      spawnIntervalMs,
      speedMultiplier,
      includeLowerEntries,
      maxTargetHp,
      heavyTargetWeight,
    };
  }

  public update(
    dtMs: number,
    elapsedSec: number,
    playerStats: { accuracyPercent: number; combo: number; targetsDestroyed?: number },
    targetManager: TargetManager
  ): SurvivalDirectorUpdateOutcome {
    const timeWave = Math.floor(elapsedSec / this.config.waveIntervalSec) + 1;
    const computedWave =
      this.config.durationLimitSec !== null
        ? Math.min(
            Math.max(1, Math.ceil(this.config.durationLimitSec / this.config.waveIntervalSec)),
            timeWave
          )
        : Math.max(
            timeWave,
            Math.floor((playerStats.targetsDestroyed ?? 0) / 20) + 1
          );

    const waveAdvanced = computedWave > this.currentWave;
    this.currentWave = Math.max(this.currentWave, computedWave);

    const tier = this.getTierForElapsed(elapsedSec, this.currentWave);
    targetManager.setMaxConcurrent(tier.maxConcurrent);

    // Performance-responsive micro-pacing: up to -8% tighter spawn interval when accuracy > 85% and combo >= 8
    const minIntervalFloor = this.config.modeId === 'endless-marathon' ? 560 : 620;
    const highSkillActive = playerStats.accuracyPercent > 85 && playerStats.combo >= 8;
    const effectiveIntervalMs = highSkillActive
      ? Math.max(minIntervalFloor, Math.round(tier.spawnIntervalMs * 0.92))
      : tier.spawnIntervalMs;

    this.spawnPumpAccumMs -= dtMs;
    if (
      this.spawnPumpAccumMs <= 0 &&
      targetManager.getRemainingToSpawn() < 2 &&
      targetManager.getActiveCount() + targetManager.getRemainingToSpawn() <
        tier.maxConcurrent + 2
    ) {
      const targetDef = this.pickEligibleTarget(tier);
      const directions = tier.includeLowerEntries
        ? ALL_EIGHT_DIRECTIONS
        : UPPER_AND_SIDE_DIRECTIONS;
      const direction = directions[this.dirCursor % directions.length];
      this.dirCursor += 1;

      targetManager.enqueueDynamicSpawn({
        targetId: targetDef.targetId,
        direction,
        speedMultiplier: tier.speedMultiplier,
        delayMs: effectiveIntervalMs,
      });

      this.spawnPumpAccumMs = Math.max(180, Math.round(effectiveIntervalMs * 0.45));
    }

    return {
      waveNumber: this.currentWave,
      waveAdvanced,
      tierLabel: tier.label,
    };
  }

  private pickEligibleTarget(tier: SurvivalDifficultyTier): TargetDefinition {
    const candidates = this.enabledCatalog.filter((t) => t.hitPoints <= tier.maxTargetHp);
    const pool = candidates.length > 0 ? candidates : this.enabledCatalog;

    let totalWeight = 0;
    const weights = pool.map((t) => {
      let w = t.spawnWeight;
      if (t.hitPoints >= 3) {
        w = tier.heavyTargetWeight > 0 ? t.spawnWeight * (0.4 + tier.heavyTargetWeight * 2) : 0;
      }
      totalWeight += w;
      return w;
    });

    if (totalWeight <= 0) {
      return pool[0];
    }

    let roll = Math.random() * totalWeight;
    for (let i = 0; i < pool.length; i++) {
      roll -= weights[i];
      if (roll <= 0) {
        return pool[i];
      }
    }
    return pool[pool.length - 1];
  }
}
