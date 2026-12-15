import { Award, Check, Lock, Sparkles } from 'lucide-react';
import { ACHIEVEMENT_MAP } from '../../data/achievements';
import { WEAPONS } from '../../data/weapons';
import { gameStore, type AppStateSnapshot } from '../../state/game-store';
import { WeaponArtwork } from '../components/WeaponArtwork';

interface WeaponInventoryScreenProps {
  state: AppStateSnapshot;
}

export function WeaponInventoryScreen({ state }: WeaponInventoryScreenProps) {
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h2 className="font-display text-lg sm:text-xl font-extrabold text-slate-50">
            Weapon Arsenal ({state.save.unlockedWeapons.length}/6 Unlocked)
          </h2>
          <p className="text-xs text-slate-400">
            4 starter blasters ready from Level 1 · 2 mastery blasters unlocked via accuracy
            achievements · Equal gameplay balance across both worlds
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {WEAPONS.map((weapon) => {
          const isUnlocked = state.save.unlockedWeapons.includes(weapon.weaponId);
          const isSelected = state.save.selectedWeapon === weapon.weaponId;
          const reqAch = weapon.unlockAchievementId
            ? ACHIEVEMENT_MAP[weapon.unlockAchievementId]
            : undefined;
          const achRec = reqAch
            ? state.save.achievements[reqAch.id] ?? { unlocked: false, progress: 0 }
            : undefined;
          const pct =
            reqAch && achRec
              ? Math.min(100, Math.round((achRec.progress / Math.max(1, reqAch.goal)) * 100))
              : 100;

          return (
            <div
              key={weapon.weaponId}
              className={`bg-slate-950/70 rounded-xl border p-3.5 flex flex-col justify-between transition-colors ${
                isSelected
                  ? 'border-amber-400 ring-1 ring-amber-400/35'
                  : isUnlocked
                  ? 'border-slate-800 hover:border-slate-600'
                  : 'border-slate-800/75'
              }`}
            >
              <div>
                {/* Header & Status */}
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-display text-base font-extrabold text-slate-50 leading-tight">
                      {weapon.displayName}
                    </h3>
                    <p className="mt-0.5 text-[11px] text-slate-400">
                      {weapon.unlockType === 'starter'
                        ? 'Starter · Available Level 1'
                        : reqAch
                        ? `Reward: ${reqAch.title}`
                        : 'Achievement Unlock'}
                    </p>
                  </div>
                  {isSelected ? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-300 shrink-0">
                      <Check className="w-3.5 h-3.5" />
                      Equipped
                    </span>
                  ) : isUnlocked ? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-400 shrink-0">
                      <Sparkles className="w-3 h-3" />
                      Ready
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-400 shrink-0">
                      <Lock className="w-3 h-3" />
                      Preview
                    </span>
                  )}
                </div>

                {/* Custom Cartoon SVG Weapon Illustration */}
                <div
                  className="mt-2.5 rounded-lg border border-slate-800/90 px-3 py-2 flex items-center justify-center relative overflow-hidden"
                  style={{
                    background: `radial-gradient(circle at 50% 50%, ${weapon.accentHex}24 0%, #0B1220 78%)`,
                  }}
                >
                  <WeaponArtwork
                    weaponId={weapon.weaponId}
                    locked={!isUnlocked}
                    className="w-full h-16"
                  />
                </div>

                <p className="mt-2 text-xs text-slate-300 leading-snug">{weapon.description}</p>

                {/* Style traits + fair balance disclosure */}
                <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[10px] font-mono text-slate-300">
                  <span className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-800">
                    1 Shot / Click
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-800">
                    Mag {weapon.magazineCapacity}
                  </span>
                  {weapon.alternatingBarrels && (
                    <span className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-800 text-orange-300">
                      Twin Barrels
                    </span>
                  )}
                  <span
                    className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-800"
                    style={{ color: weapon.accentHex }}
                  >
                    Custom FX & SFX
                  </span>
                </div>
              </div>

              {/* Action / Locked Progress Footer */}
              <div className="mt-3 pt-2.5 border-t border-slate-800">
                {isSelected ? (
                  <button
                    type="button"
                    disabled
                    className="w-full py-1.5 px-3 text-xs font-semibold text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-lg cursor-default"
                  >
                    Currently Equipped (Both Worlds)
                  </button>
                ) : isUnlocked ? (
                  <button
                    type="button"
                    onClick={() => gameStore.selectWeapon(weapon.weaponId)}
                    className="w-full py-1.5 px-3 text-xs font-bold text-slate-950 bg-amber-400 hover:bg-amber-300 rounded-lg transition-colors cursor-pointer"
                  >
                    Equip {weapon.displayName}
                  </button>
                ) : (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="inline-flex items-center gap-1 text-amber-300 font-semibold">
                        <Award className="w-3.5 h-3.5" />
                        {reqAch?.title ?? 'Achievement'}
                      </span>
                      <span className="font-mono tabular-nums text-slate-200">
                        {Math.round(achRec?.progress ?? 0)} / {reqAch?.goal ?? 0}
                      </span>
                    </div>
                    <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${Math.max(4, pct)}%`,
                          backgroundColor: weapon.accentHex,
                        }}
                      />
                    </div>
                    <p className="text-[10px] text-slate-400 leading-snug">
                      {weapon.unlockRequirementSummary}
                    </p>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
