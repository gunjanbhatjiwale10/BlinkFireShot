import type { GameplayState, GrenadeConfig, WorldConfig } from '../config/types';
import type { TargetEntity, TargetManager } from './target-manager';

export interface ActiveGrenadeEntity {
  grenadeEventId: string;
  active: boolean;
  startX: number;
  startY: number;
  targetX: number;
  targetY: number;
  x: number;
  y: number;
  elapsedMs: number;
  detonationDelayMs: number;
  radius: number;
}

export interface GrenadeDetonationResult {
  grenadeEventId: string;
  x: number;
  y: number;
  radius: number;
  affectedTargets: Array<{
    targetInstanceId: string;
    targetId: string;
    x: number;
    y: number;
    destroyed: boolean;
    damageApplied: number;
    scorePoints: number;
  }>;
}

/**
 * Section 6 — GrenadeManager
 * Limited crowd-control resource:
 *  - Inventory clamped [0, maximumInventory], never negative
 *  - Anti-exploit cooldown & state guard
 *  - Limited explosion radius (never screen-clearing)
 *  - Affects each eligible target inside radius at most ONCE per grenadeEventId
 */
export class GrenadeManager {
  private readonly config: GrenadeConfig;
  private readonly world: WorldConfig;
  private inventory = 0;
  private cooldownMs = 0;
  private hitsTowardReplenish = 0;
  private eventSeq = 0;
  private readonly activeGrenades: ActiveGrenadeEntity[] = [];
  private readonly appliedPairs = new Set<string>();

  constructor(config: GrenadeConfig, world: WorldConfig) {
    this.config = config;
    this.world = world;
  }

  public configureForLevel(startingInventory: number): void {
    this.inventory = Math.max(
      0,
      Math.min(this.config.maximumInventory, Math.floor(startingInventory))
    );
    this.cooldownMs = 0;
    this.hitsTowardReplenish = 0;
    this.activeGrenades.length = 0;
    this.appliedPairs.clear();
  }

  public getInventory(): number {
    return this.inventory;
  }

  public getMaxInventory(): number {
    return this.config.maximumInventory;
  }

  public getExplosionRadius(): number {
    return this.config.explosionRadius;
  }

  public getReplenishProgress(): { current: number; threshold: number } {
    return {
      current: this.hitsTowardReplenish,
      threshold: this.config.replenishmentHitThreshold,
    };
  }

  public getActiveGrenades(): readonly ActiveGrenadeEntity[] {
    return this.activeGrenades;
  }

  public registerIndividualHitForReplenishment(): boolean {
    if (this.config.replenishmentHitThreshold <= 0) return false;
    this.hitsTowardReplenish += 1;
    if (this.hitsTowardReplenish >= this.config.replenishmentHitThreshold) {
      this.hitsTowardReplenish = 0;
      if (this.inventory < this.config.maximumInventory) {
        this.inventory += 1;
        return true;
      }
    }
    return false;
  }

  public deploy(params: {
    gameplayState: GameplayState;
    originX: number;
    originY: number;
    targetX: number;
    targetY: number;
  }): { accepted: boolean; grenade?: ActiveGrenadeEntity; reason?: string } {
    if (params.gameplayState !== 'Playing') {
      return { accepted: false, reason: 'not-playing' };
    }
    if (this.cooldownMs > 0) {
      return { accepted: false, reason: 'cooldown' };
    }
    if (this.inventory <= 0) {
      return { accepted: false, reason: 'empty' };
    }

    // Clamp target point into upper playable area so grenade never detonates below rail
    const clampedX = Math.max(48, Math.min(this.world.width - 48, params.targetX));
    const clampedY = Math.max(56, Math.min(params.originY - 24, params.targetY));

    // Consume strictly ONE grenade; prevent negative inventory
    this.inventory = Math.max(0, this.inventory - 1);
    this.cooldownMs = this.config.cooldownMs;
    this.eventSeq += 1;

    const grenade: ActiveGrenadeEntity = {
      grenadeEventId: `grenade_${this.eventSeq}`,
      active: true,
      startX: params.originX,
      startY: params.originY,
      targetX: clampedX,
      targetY: clampedY,
      x: params.originX,
      y: params.originY,
      elapsedMs: 0,
      detonationDelayMs: this.config.detonationDelayMs,
      radius: this.config.explosionRadius,
    };

    this.activeGrenades.push(grenade);
    return { accepted: true, grenade };
  }

  public update(dtMs: number, targetManager: TargetManager): GrenadeDetonationResult[] {
    if (dtMs <= 0) return [];
    if (this.cooldownMs > 0) {
      this.cooldownMs = Math.max(0, this.cooldownMs - dtMs);
    }

    const detonations: GrenadeDetonationResult[] = [];

    for (let i = this.activeGrenades.length - 1; i >= 0; i--) {
      const g = this.activeGrenades[i];
      if (!g.active) {
        this.activeGrenades.splice(i, 1);
        continue;
      }

      g.elapsedMs += dtMs;
      const t = g.detonationDelayMs <= 0 ? 1 : Math.min(1, g.elapsedMs / g.detonationDelayMs);
      // Parabolic lob arc visual interpolation
      const arcLift = Math.sin(t * Math.PI) * 65;
      g.x = g.startX + (g.targetX - g.startX) * t;
      g.y = g.startY + (g.targetY - g.startY) * t - arcLift;

      if (t >= 1) {
        g.active = false;
        this.activeGrenades.splice(i, 1);
        const result = this.detonate(g, targetManager);
        detonations.push(result);
      }
    }

    return detonations;
  }

  private detonate(
    grenade: ActiveGrenadeEntity,
    targetManager: TargetManager
  ): GrenadeDetonationResult {
    const affectedTargets: GrenadeDetonationResult['affectedTargets'] = [];
    const activeTargets = targetManager.getActiveTargets();

    for (const target of activeTargets) {
      if (!target.active || target.resolved) continue;

      const pairKey = `${grenade.grenadeEventId}::${target.instanceId}`;
      if (this.appliedPairs.has(pairKey)) continue;

      const dist = Math.hypot(target.x - grenade.targetX, target.y - grenade.targetY);
      // Strictly inside configured radius (edge-to-center check for fair crisp boundary)
      if (dist <= grenade.radius) {
        this.appliedPairs.add(pairKey);
        const damage = Math.max(
          1,
          Math.round(this.config.baseDamage * (1 - target.definition.grenadeResistance))
        );
        const outcome = targetManager.applyDamage(target, damage);
        if (outcome.damaged) {
          affectedTargets.push({
            targetInstanceId: target.instanceId,
            targetId: target.targetId,
            x: target.x,
            y: target.y,
            destroyed: outcome.destroyed,
            damageApplied: damage,
            scorePoints: this.config.scorePerAffectedTarget,
          });
        }
      }
    }

    return {
      grenadeEventId: grenade.grenadeEventId,
      x: grenade.targetX,
      y: grenade.targetY,
      radius: grenade.radius,
      affectedTargets,
    };
  }

  public clearAll(): void {
    this.activeGrenades.length = 0;
    this.appliedPairs.clear();
    this.cooldownMs = 0;
  }
}
