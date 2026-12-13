import type { GameplayState, WeaponDefinition, WeaponId } from '../config/types';
import { WEAPON_MAP } from '../data/weapons';

export interface FireAttemptResult {
  accepted: boolean;
  reason?:
    | 'not-playing'
    | 'below-plane'
    | 'reloading'
    | 'cooldown'
    | 'empty-magazine'
    | 'no-ammo'
    | 'hold-not-allowed';
  shotId?: string;
  weapon?: WeaponDefinition;
  barrelSide?: 'center' | 'left' | 'right';
}

/**
 * Section 5 — WeaponManager
 * Enforces:
 *  - Unlock validation before selection
 *  - Strictly ONE projectile & ONE ammo consumption per accepted fire action
 *  - Alternating visual barrel on Double Barrel without multi-projectile violation
 *  - Explicit deterministic reload blocking fire until finished
 */
export class WeaponManager {
  private unlockedWeapons: Set<WeaponId>;
  private currentWeaponId: WeaponId = 'basic-rifle';
  private magazineAmmo = 0;
  private reserveAmmo = 0;
  private cooldownMs = 0;
  private isReloading = false;
  private reloadRemainingMs = 0;
  private barrelToggle = false;
  private shotSequence = 0;

  constructor(unlockedWeapons: WeaponId[], initialWeapon: WeaponId = 'basic-rifle') {
    this.unlockedWeapons = new Set<WeaponId>(unlockedWeapons);
    this.unlockedWeapons.add('basic-rifle');
    if (this.unlockedWeapons.has(initialWeapon)) {
      this.currentWeaponId = initialWeapon;
    }
  }

  public setUnlockedWeapons(unlocked: WeaponId[]): void {
    this.unlockedWeapons = new Set<WeaponId>(unlocked);
    this.unlockedWeapons.add('basic-rifle');
    if (!this.unlockedWeapons.has(this.currentWeaponId)) {
      this.currentWeaponId = 'basic-rifle';
    }
  }

  public isWeaponUnlocked(weaponId: WeaponId): boolean {
    return this.unlockedWeapons.has(weaponId);
  }

  public getCurrentWeapon(): WeaponDefinition {
    return WEAPON_MAP[this.currentWeaponId];
  }

  public getCurrentWeaponId(): WeaponId {
    return this.currentWeaponId;
  }

  public selectWeapon(weaponId: WeaponId): boolean {
    if (!this.unlockedWeapons.has(weaponId)) {
      return false;
    }
    const def = WEAPON_MAP[weaponId];
    if (!def || !def.enabled) {
      return false;
    }
    const totalAvailable = this.magazineAmmo + this.reserveAmmo;
    this.currentWeaponId = weaponId;
    this.isReloading = false;
    this.reloadRemainingMs = 0;
    this.cooldownMs = 0;
    // Redistribute existing level ammo fairly into new magazine capacity
    if (totalAvailable > 0) {
      this.magazineAmmo = Math.min(def.magazineCapacity, totalAvailable);
      this.reserveAmmo = Math.max(0, totalAvailable - this.magazineAmmo);
    }
    return true;
  }

  public configureForLevel(totalAmmo: number): void {
    const def = this.getCurrentWeapon();
    const safeTotal = Math.max(0, Math.floor(totalAmmo));
    this.magazineAmmo = Math.min(def.magazineCapacity, safeTotal);
    this.reserveAmmo = Math.max(0, safeTotal - this.magazineAmmo);
    this.cooldownMs = 0;
    this.isReloading = false;
    this.reloadRemainingMs = 0;
    this.barrelToggle = false;
  }

  public getMagazineAmmo(): number {
    return this.magazineAmmo;
  }

  public getReserveAmmo(): number {
    return this.reserveAmmo;
  }

  public getTotalRemainingAmmo(): number {
    return this.magazineAmmo + this.reserveAmmo;
  }

  public getIsReloading(): boolean {
    return this.isReloading;
  }

  public getReloadProgress(): number {
    if (!this.isReloading) return 0;
    const def = this.getCurrentWeapon();
    if (def.reloadDurationMs <= 0) return 1;
    return Math.max(0, Math.min(1, 1 - this.reloadRemainingMs / def.reloadDurationMs));
  }

  public update(dtMs: number): { reloadCompleted: boolean } {
    if (dtMs <= 0) return { reloadCompleted: false };
    if (this.cooldownMs > 0) {
      this.cooldownMs = Math.max(0, this.cooldownMs - dtMs);
    }

    let reloadCompleted = false;
    if (this.isReloading) {
      this.reloadRemainingMs = Math.max(0, this.reloadRemainingMs - dtMs);
      if (this.reloadRemainingMs <= 0) {
        const def = this.getCurrentWeapon();
        const needed = Math.max(0, def.magazineCapacity - this.magazineAmmo);
        const transferred = Math.min(needed, this.reserveAmmo);
        this.magazineAmmo += transferred;
        this.reserveAmmo -= transferred;
        this.isReloading = false;
        this.reloadRemainingMs = 0;
        reloadCompleted = true;
      }
    }

    return { reloadCompleted };
  }

  public startReload(gameplayState: GameplayState): boolean {
    if (gameplayState !== 'Playing') return false;
    if (this.isReloading) return false;
    const def = this.getCurrentWeapon();
    if (this.magazineAmmo >= def.magazineCapacity) return false;
    if (this.reserveAmmo <= 0) return false;

    this.isReloading = true;
    this.reloadRemainingMs = def.reloadDurationMs;
    return true;
  }

  public attemptFire(params: {
    gameplayState: GameplayState;
    isValidUpperArc: boolean;
    isHeldRepeat: boolean;
  }): FireAttemptResult {
    if (params.gameplayState !== 'Playing') {
      return { accepted: false, reason: 'not-playing' };
    }
    if (!params.isValidUpperArc) {
      return { accepted: false, reason: 'below-plane' };
    }

    const def = this.getCurrentWeapon();
    if (params.isHeldRepeat && !def.allowHoldRepeat) {
      return { accepted: false, reason: 'hold-not-allowed' };
    }
    if (this.isReloading) {
      return { accepted: false, reason: 'reloading' };
    }
    if (this.cooldownMs > 0) {
      return { accepted: false, reason: 'cooldown' };
    }
    if (this.magazineAmmo <= 0) {
      if (this.reserveAmmo <= 0) {
        return { accepted: false, reason: 'no-ammo' };
      }
      return { accepted: false, reason: 'empty-magazine' };
    }

    // Consume strictly ONE round per accepted fire action
    this.magazineAmmo = Math.max(0, this.magazineAmmo - 1);
    this.cooldownMs = def.fireIntervalMs;
    this.shotSequence += 1;
    const shotId = `shot_${this.shotSequence}_${def.weaponId}`;

    let barrelSide: 'center' | 'left' | 'right' = 'center';
    if (def.alternatingBarrels) {
      barrelSide = this.barrelToggle ? 'right' : 'left';
      this.barrelToggle = !this.barrelToggle;
    }

    return {
      accepted: true,
      shotId,
      weapon: def,
      barrelSide,
    };
  }
}
