import type { WorldConfig } from '../config/types';

/**
 * Section 2.1 — Fixed Gun Base and Bounded Horizontal Movement Rail
 * Enforces: base permanently fixed at world.railY; horizontal movement clamped to [railMinX, railMaxX].
 */
export class GunController {
  private readonly world: WorldConfig;
  private _x: number;
  private readonly _y: number;

  constructor(world: WorldConfig) {
    this.world = world;
    this._x = (world.railMinX + world.railMaxX) / 2;
    this._y = world.railY;
  }

  public get x(): number {
    return this._x;
  }

  /** Permanently locked to bottom rail Y — cannot move into upper gameplay area */
  public get y(): number {
    return this._y;
  }

  public get firingOriginX(): number {
    return this._x;
  }

  public get firingOriginY(): number {
    return this._y + this.world.gunOriginOffsetY;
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
