export interface AimState {
  targetWorldX: number;
  targetWorldY: number;
  angleRad: number;
  dirX: number;
  dirY: number;
  isValidUpperArc: boolean;
}

/**
 * Section 2.2 — World-Coordinate Aiming & Upper 180-Degree Firing Arc Validation
 * Permitted arc: upper 180 degrees relative to horizontal plane through gun firing origin (targetWorldY <= originY).
 * Any target point strictly below that plane (targetWorldY > originY) is rejected.
 */
export class AimController {
  private targetWorldX: number;
  private targetWorldY: number;
  private lastValidAngleRad = -Math.PI / 2;
  private lastValidDirX = 0;
  private lastValidDirY = -1;
  private isValidUpperArc = true;

  constructor(initialX: number, initialY: number) {
    this.targetWorldX = initialX;
    this.targetWorldY = initialY;
  }

  public setAimWorldPoint(worldX: number, worldY: number): void {
    if (!Number.isFinite(worldX) || !Number.isFinite(worldY)) return;
    this.targetWorldX = worldX;
    this.targetWorldY = worldY;
  }

  /**
   * Recalculate aim from current gun firing origin.
   * Must be called whenever base moves, pointer moves, or viewport resizes.
   */
  public evaluate(originX: number, originY: number): AimState {
    const dx = this.targetWorldX - originX;
    const dy = this.targetWorldY - originY;

    // Upper 180-degree check: in canvas world coords, Y increases downward.
    // Upper plane means dy <= 0 (including horizontal left/right plane).
    if (dy > 0) {
      this.isValidUpperArc = false;
      // Visually clamp barrel to nearest horizontal edge while marking shot invalid
      const clampedAngle = dx < 0 ? Math.PI : 0;
      return {
        targetWorldX: this.targetWorldX,
        targetWorldY: this.targetWorldY,
        angleRad: clampedAngle,
        dirX: dx < 0 ? -1 : 1,
        dirY: 0,
        isValidUpperArc: false,
      };
    }

    this.isValidUpperArc = true;
    const dist = Math.hypot(dx, dy);
    if (dist < 0.001) {
      this.lastValidAngleRad = -Math.PI / 2;
      this.lastValidDirX = 0;
      this.lastValidDirY = -1;
    } else {
      this.lastValidDirX = dx / dist;
      this.lastValidDirY = dy / dist;
      this.lastValidAngleRad = Math.atan2(this.lastValidDirY, this.lastValidDirX);
    }

    return {
      targetWorldX: this.targetWorldX,
      targetWorldY: this.targetWorldY,
      angleRad: this.lastValidAngleRad,
      dirX: this.lastValidDirX,
      dirY: this.lastValidDirY,
      isValidUpperArc: true,
    };
  }

  public getIsValidUpperArc(): boolean {
    return this.isValidUpperArc;
  }
}
