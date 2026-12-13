import type { WorldConfig } from '../config/types';

/**
 * Section 2.1 — Fixed Gun Base and Bounded Horizontal Movement Rail
 * Enforces: base permanently fixed at world.railY; horizontal movement clamped to [railMinX, railMaxX].
 */
export class GunController {
  private readonly world: WorldConfig;
  private _x: number;

  constructor(world: WorldConfig) {
    this.world = world;
    this._x = (world.railMinX + world.railMaxX) / 2;
  }

  public get x(): number {
    return this._x;
  }

  /** Permanently locked to bottom rail Y — cannot move into upper gameplay area */
  public get y(): number {
    return this.world.railY;
  }

  public get firingOriginX(): number {
    return this._x;
  }

  public get firingOriginY(): number {
    return this.world.railY + this.world.gunOriginOffsetY;
  }

  public get railMinX(): number {
    return this.world.railMinX;
  }

  public get railMaxX(): number {
    return this.world.railMaxX;
  }

  public reset(): void {
    this._x = (this.world.railMinX + this.world.railMaxX) / 2;
  }

  /** Preserve relative horizontal position along rail after responsive world resize */
  public syncToWorldBounds(prevMinX: number, prevMaxX: number): void {
    const prevSpan = Math.max(1, prevMaxX - prevMinX);
    const ratio = Math.max(0, Math.min(1, (this._x - prevMinX) / prevSpan));
    this._x = this.world.railMinX + ratio * (this.world.railMaxX - this.world.railMinX);
  }

  /** Move along horizontal rail. Any vertical input is structurally impossible/ignored. */
  public moveHorizontal(direction: number, dtSec: number): void {
    if (direction === 0 || dtSec <= 0) return;
    const clampedDir = Math.max(-1, Math.min(1, direction));
    const nextX = this._x + clampedDir * this.world.gunMoveSpeed * dtSec;
    this._x = Math.max(this.world.railMinX, Math.min(this.world.railMaxX, nextX));
  }

  /** Direct horizontal positioning (e.g. mobile drag along rail), clamped strictly to rail bounds. */
  public setHorizontalPosition(worldX: number): void {
    if (!Number.isFinite(worldX)) return;
    this._x = Math.max(this.world.railMinX, Math.min(this.world.railMaxX, worldX));
  }
}
