import type { GameplayState, WeaponDefinition, WeaponId } from '../config/types';
import { STARTING_WEAPON_IDS, WEAPON_MAP } from '../data/weapons';

export interface FireAttemptResult {
  accepted: boolean;
  reason?:
    | 'not-playing'
    | 'below-plane'
    | 'cooldown'
    | 'reloading'
    | 'empty-magazine'
    | 'hold-not-allowed';
  shotId?: string;
  barrelSide?: 'center' | 'left' | 'right';
  weapon?: WeaponDefinition;
}

/**
 * WeaponManager (v1.1)
 * Guarantees strictly 1 projectile per accepted shooting input across all 6 weapons,
 * including Double Barrel (visual alternating barrels only).
 * All 4 starting weapons are always available from Level 1 in both modes.
 */
export class WeaponManager {
  private unlockedWeapons: Set<WeaponId>;
  private selectedWeaponId: WeaponId;
  private magazineAmmo = 12;
  private reserveAmmo = 40;
  private cooldownMs = 0;
  private isReloading = false;
  private reloadTimerMs = 0;
  private shotSequence = 0;
  private nextBarrelLeft = true;
  private infiniteReserve = false;

  constructor(
    unlocked: WeaponId[] = [...STARTING_WEAPON_IDS],
    selected: WeaponId = 'basic-blaster'
  ) {
    this.unlockedWeapons = new Set<WeaponId>([...STARTING_WEAPON_IDS, ...unlocked]);
    this.selectedWeaponId = this.unlockedWeapons.has(selected) ? selected : 'basic-blaster';
  }

  public setUnlockedWeapons(unlocked: WeaponId[]): void {
    this.unlockedWeapons = new Set<WeaponId>([...STARTING_WEAPON_IDS, ...unlocked]);
    if (!this.unlockedWeapons.has(this.selectedWeaponId)) {
      this.selectedWeaponId = 'basic-blaster';
    }
  }

  public isUnlocked(weaponId: WeaponId): boolean {
    return this.unlockedWeapons.has(weaponId);
  }

  public getUnlockedWeapons(): WeaponId[] {
    return Array.from(this.unlockedWeapons);
  }

  public getCurrentWeapon(): WeaponDefinition {
    return WEAPON_MAP[this.selectedWeaponId];
  }

  public getCurrentWeaponId(): WeaponId {
    return this.selectedWeaponId;
  }

  public selectWeapon(weaponId: WeaponId): boolean {
    if (!this.unlockedWeapons.has(weaponId) || !WEAPON_MAP[weaponId]?.enabled) {
      return false;
    }
    this.selectedWeaponId = weaponId;
    const def = WEAPON_MAP[weaponId];
    if (this.magazineAmmo > def.magazineCapacity) {
      const overflow = this.magazineAmmo - def.magazineCapacity;
      this.magazineAmmo = def.magazineCapacity;
      if (!this.infiniteReserve) {
        this.reserveAmmo += overflow;
      }
    }
    return true;
  }

  public configureForLevel(
    totalAmmo: number,
    options?: { infiniteReserve?: boolean }
  ): void {
    const def = this.getCurrentWeapon();
    this.infiniteReserve = Boolean(options?.infiniteReserve);
    if (this.infiniteReserve) {
      this.magazineAmmo = def.magazineCapacity;
      this.reserveAmmo = 999;
    } else {
      const safeTotal = Math.max(def.magazineCapacity, totalAmmo);
      this.magazineAmmo = Math.min(def.magazineCapacity, safeTotal);
      this.reserveAmmo = Math.max(0, safeTotal - this.magazineAmmo);
    }
    this.cooldownMs = 0;
    this.isReloading = false;
    this.reloadTimerMs = 0;
    this.nextBarrelLeft = true;
  }

  public isInfiniteReserve(): boolean {
    return this.infiniteReserve;
  }

  public update(dtMs: number): { reloadCompleted: boolean } {
    let reloadCompleted = false;
    if (this.cooldownMs > 0) {
      this.cooldownMs = Math.max(0, this.cooldownMs - dtMs);
    }
    if (this.isReloading) {
      this.reloadTimerMs -= dtMs;
      if (this.reloadTimerMs <= 0) {
        this.finishReload();
        reloadCompleted = true;
      }
    }
    return { reloadCompleted };
  }

  public startReload(gameplayState: GameplayState): boolean {
    if (gameplayState !== 'Playing') return false;
    const def = this.getCurrentWeapon();
    if (this.isReloading) return false;
    if (this.magazineAmmo >= def.magazineCapacity) return false;
    if (!this.infiniteReserve && this.reserveAmmo <= 0) return false;

    this.isReloading = true;
    this.reloadTimerMs = def.reloadDurationMs;
    return true;
  }

  private finishReload(): void {
    const def = this.getCurrentWeapon();
    if (this.infiniteReserve) {
      this.magazineAmmo = def.magazineCapacity;
      this.reserveAmmo = 999;
    } else {
      const needed = Math.max(0, def.magazineCapacity - this.magazineAmmo);
      const loaded = Math.min(needed, this.reserveAmmo);
      this.magazineAmmo += loaded;
      this.reserveAmmo -= loaded;
    }
    this.isReloading = false;
    this.reloadTimerMs = 0;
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
      return { accepted: false, reason: 'empty-magazine' };
    }

    this.magazineAmmo -= 1;
    this.cooldownMs = def.fireIntervalMs;
    this.shotSequence += 1;

    let barrelSide: 'center' | 'left' | 'right' = 'center';
    if (def.alternatingBarrels) {
      barrelSide = this.nextBarrelLeft ? 'left' : 'right';
      this.nextBarrelLeft = !this.nextBarrelLeft;
    }

    return {
      accepted: true,
      shotId: `shot_${this.shotSequence}`,
      barrelSide,
      weapon: def,
    };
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
    return Math.max(0, Math.min(1, 1 - this.reloadTimerMs / def.reloadDurationMs));
  }
}
