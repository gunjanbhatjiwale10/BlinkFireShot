import { Award, Check, Sparkles, X } from 'lucide-react';
import { ACHIEVEMENT_MAP } from '../../data/achievements';
import { WEAPON_MAP } from '../../data/weapons';
import { gameStore, type AppStateSnapshot } from '../../state/game-store';
import { WeaponArtwork } from './WeaponArtwork';

interface UnlockNotificationOverlayProps {
  state: AppStateSnapshot;
}

/**
 * Celebratory Achievement Notification + Weapon Reveal Animation overlay.
 * Triggered once when Sharp Shooter unlocks Advanced Blaster or Master Marksman unlocks Elite Blaster.
 */
export function UnlockNotificationOverlay({ state }: UnlockNotificationOverlayProps) {
  const current = state.pendingWeaponReveals[0];
  if (!current) return null;

  const weapon = WEAPON_MAP[current.weaponId];
  const achievement = ACHIEVEMENT_MAP[current.achievementId];
  const isEquipped = state.save.selectedWeapon === weapon.weaponId;

  const handleEquipAndContinue = () => {
    gameStore.selectWeapon(weapon.weaponId);
    gameStore.dismissWeaponReveal();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Weapon Unlocked: ${weapon.displayName}`}
      className="fixed inset-0 z-50 bg-slate-950/78 flex items-center justify-center p-3 sm:p-5"
    >
      <div className="relative w-full max-w-md bg-slate-900 border-2 border-amber-400/90 rounded-2xl p-5 shadow-2xl overflow-hidden animate-[fadeIn_220ms_ease-out]">
        {/* Top celebratory shimmer bar */}
        <div
          className="absolute inset-x-0 top-0 h-1.5"
          style={{
            background: `linear-gradient(90deg, ${weapon.accentHex}, #FDE047, ${weapon.accentHex})`,
          }}
        />

        <button
          type="button"
          onClick={() => gameStore.dismissWeaponReveal()}
          aria-label="Close weapon reveal"
          className="absolute top-3.5 right-3.5 p-1.5 rounded-lg bg-slate-800/90 hover:bg-slate-700 text-slate-300 hover:text-white cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Achievement header */}
        <div className="flex items-center gap-2 text-amber-300 text-xs font-bold uppercase tracking-wider">
          <Award className="w-4 h-4 shrink-0" />
          <span>Achievement Unlocked · {achievement?.title ?? 'Milestone'}</span>
        </div>

        <h2 className="mt-1.5 font-display text-2xl sm:text-3xl font-extrabold text-slate-50 leading-tight">
          {weapon.displayName}
        </h2>
        <p className="mt-1 text-xs text-slate-300 leading-relaxed">{weapon.description}</p>

        {/* Animated Weapon Showcase Stage */}
        <div
          className="mt-4 rounded-xl border border-slate-700/80 p-4 flex flex-col items-center justify-center relative overflow-hidden"
          style={{
            background: `radial-gradient(circle at 50% 45%, ${weapon.accentHex}33 0%, #0F172A 72%)`,
          }}
        >
          <div className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-300 mb-2">
            <Sparkles className="w-3.5 h-3.5" />
            <span>New Weapon Ready in Both Modes</span>
          </div>
          <WeaponArtwork weaponId={weapon.weaponId} className="w-full max-w-[260px] h-20" />
        </div>

        <p className="mt-3 text-[11px] text-slate-400 text-center">
          Balanced arcade stats · Custom silhouette, muzzle flash, projectile trail & sound signature
        </p>

        <div className="mt-4 flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => gameStore.dismissWeaponReveal()}
            className="flex-1 py-2.5 px-3 text-xs font-semibold text-slate-200 bg-slate-800 hover:bg-slate-700 rounded-lg cursor-pointer"
          >
            Keep Current
          </button>
          <button
            type="button"
            onClick={handleEquipAndContinue}
            className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-4 text-xs font-bold text-slate-950 bg-amber-400 hover:bg-amber-300 rounded-lg cursor-pointer"
          >
            <Check className="w-4 h-4" />
            <span>{isEquipped ? 'Equipped!' : `Equip ${weapon.displayName}`}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
