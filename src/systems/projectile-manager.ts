import type { WeaponDefinition, WorldConfig } from '../config/types';

export interface ProjectileEntity {
  shotId: string;
  weaponId: WeaponDefinition['weaponId'];
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angleRad: number;
  radius: number;
  damage: number;
  hasHitTarget: boolean;
  colorHex: string;
  barrelSide: 'center' | 'left' | 'right';
}

/**
 * Section 2.3 & 11.2 — ProjectileManager
 * Uses an object pool. Guarantees each accepted shot creates strictly ONE projectile
 * and each projectile can register no more than ONE target hit.
 */
export class ProjectileManager {
  private readonly world: WorldConfig;
  private readonly pool: ProjectileEntity[] = [];
  private readonly activeBuffer: ProjectileEntity[] = [];

  constructor(world: WorldConfig, initialPoolSize = 48) {
    this.world = world;
    for (let i = 0; i < initialPoolSize; i++) {
      this.pool.push(this.createBlankEntity());
    }
  }

  private createBlankEntity(): ProjectileEntity {
    return {
      shotId: '',
      weaponId: 'basic-blaster',
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      angleRad: -Math.PI / 2,
      radius: 6,
      damage: 1,
      hasHitTarget: false,
      colorHex: '#F59E0B',
      barrelSide: 'center',
    };
  }

  public spawnSingleProjectile(params: {
    shotId: string;
    weapon: WeaponDefinition;
    originX: number;
    originY: number;
    dirX: number;
    dirY: number;
    angleRad: number;
    barrelSide: 'center' | 'left' | 'right';
  }): ProjectileEntity {
    let entity = this.pool.find((p) => !p.active);
    if (!entity) {
      entity = this.createBlankEntity();
      this.pool.push(entity);
    }

    // Offset slightly from muzzle tip along aim vector (+ slight lateral offset for alternating Double Barrel visual)
    const barrelLength = 42;
    const lateralOffset =
      params.barrelSide === 'left' ? -7 : params.barrelSide === 'right' ? 7 : 0;
    const perpX = -params.dirY;
    const perpY = params.dirX;

    entity.shotId = params.shotId;
    entity.weaponId = params.weapon.weaponId;
    entity.active = true;
    entity.x = params.originX + params.dirX * barrelLength + perpX * lateralOffset;
    entity.y = params.originY + params.dirY * barrelLength + perpY * lateralOffset;
    entity.vx = params.dirX * params.weapon.projectileSpeed;
    entity.vy = params.dirY * params.weapon.projectileSpeed;
    entity.angleRad = params.angleRad;
    entity.radius = 7;
    entity.damage = 1;
    entity.hasHitTarget = false;
    entity.colorHex = params.weapon.accentHex;
    entity.barrelSide = params.barrelSide;

    return entity;
  }

  public getActiveProjectiles(): ProjectileEntity[] {
    this.activeBuffer.length = 0;
    for (const p of this.pool) {
      if (p.active) {
        this.activeBuffer.push(p);
      }
    }
    return this.activeBuffer;
  }

  public getActiveCount(): number {
    let count = 0;
    for (const p of this.pool) {
      if (p.active) count++;
    }
    return count;
  }

  public getPoolSize(): number {
    return this.pool.length;
  }

  public update(dtSec: number): ProjectileEntity[] {
    const missed: ProjectileEntity[] = [];
    const margin = 40;

    for (const p of this.pool) {
      if (!p.active) continue;
      p.x += p.vx * dtSec;
      p.y += p.vy * dtSec;

      const outOfBounds =
        p.x < -margin ||
        p.x > this.world.width + margin ||
        p.y < -margin ||
        p.y > this.world.height + margin;

      if (outOfBounds) {
        p.active = false;
        if (!p.hasHitTarget) {
          missed.push(p);
        }
      }
    }

    return missed;
  }

  public deactivateProjectile(projectile: ProjectileEntity): void {
    projectile.active = false;
  }

  public clearAll(): void {
    for (const p of this.pool) {
      p.active = false;
      p.hasHitTarget = false;
      p.shotId = '';
    }
  }
}
