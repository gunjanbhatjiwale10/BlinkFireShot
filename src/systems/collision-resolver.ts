import type { ProjectileEntity } from './projectile-manager';
import type { TargetEntity, TargetManager } from './target-manager';

export interface CollisionHitRecord {
  shotId: string;
  targetInstanceId: string;
  targetId: string;
  x: number;
  y: number;
  destroyed: boolean;
  pointValue: number;
  remainingHp: number;
}

/**
 * Section 2.3 & 11.2 — Idempotent CollisionResolver
 * Guarantees:
 *  - One projectile can register NO MORE THAN ONE target hit (BFS-009)
 *  - Repeated collision callbacks for the same shotId cannot award duplicate score (BFS-010)
 */
const MAX_TRACKED_COLLISION_SHOTS = 1024;
const PRUNED_COLLISION_SHOTS = 512;

export class CollisionResolver {
  private readonly processedShotIds = new Set<string>();

  public reset(): void {
    this.processedShotIds.clear();
  }

  public getTrackedShotIdCount(): number {
    return this.processedShotIds.size;
  }

  private trackShotId(shotId: string): void {
    this.processedShotIds.add(shotId);
    if (this.processedShotIds.size > MAX_TRACKED_COLLISION_SHOTS) {
      let removeCount = this.processedShotIds.size - PRUNED_COLLISION_SHOTS;
      for (const key of this.processedShotIds) {
        if (removeCount <= 0) break;
        this.processedShotIds.delete(key);
        removeCount -= 1;
      }
    }
  }

  public resolveProjectileTargetCollision(
    projectile: ProjectileEntity,
    target: TargetEntity,
    targetManager: TargetManager
  ): CollisionHitRecord | null {
    if (!projectile.active || projectile.hasHitTarget) return null;
    if (!target.active || target.resolved) return null;
    if (this.processedShotIds.has(projectile.shotId)) return null;

    const dx = projectile.x - target.x;
    const dy = projectile.y - target.y;
    const hitDist = projectile.radius + target.radius;

    if (dx * dx + dy * dy > hitDist * hitDist) {
      return null;
    }

    // Lock shotId and projectile BEFORE mutating target to ensure strict idempotency
    this.trackShotId(projectile.shotId);
    projectile.hasHitTarget = true;
    projectile.active = false;

    const outcome = targetManager.applyDamage(target, projectile.damage);
    if (!outcome.damaged) return null;

    return {
      shotId: projectile.shotId,
      targetInstanceId: target.instanceId,
      targetId: target.targetId,
      x: target.x,
      y: target.y,
      destroyed: outcome.destroyed,
      pointValue: target.definition.pointValue,
      remainingHp: target.hp,
    };
  }

  public resolveAll(
    projectiles: ProjectileEntity[],
    targets: TargetEntity[],
    targetManager: TargetManager
  ): CollisionHitRecord[] {
    const hits: CollisionHitRecord[] = [];
    for (const p of projectiles) {
      if (!p.active || p.hasHitTarget) continue;
      for (const t of targets) {
        if (!t.active || t.resolved) continue;
        const hit = this.resolveProjectileTargetCollision(p, t, targetManager);
        if (hit) {
          hits.push(hit);
          // Break inner loop immediately: ONE projectile can hit at most ONE target
          break;
        }
      }
    }
    return hits;
  }
}
