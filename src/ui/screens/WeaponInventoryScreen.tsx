import { Check, Lock } from 'lucide-react';
import { WEAPONS } from '../../data/weapons';
import { gameStore, type AppStateSnapshot } from '../../state/game-store';

interface WeaponInventoryScreenProps {
  state: AppStateSnapshot;
}

function StatBar({
  label,
  value,
  max,
  display,
}: {
  label: string;
  value: number;
  max: number;
  display: string;
}) {
  const pct = Math.max(8, Math.min(100, Math.round((value / max) * 100)));
  return (
    <div>
      <div className="flex items-center justify-between text-[11px]">
        <span className="text-slate-400">{label}</span>
        <span className="font-mono tabular-nums text-slate-200">{display}</span>
      </div>
      <div className="mt-0.5 h-1 bg-slate-800 rounded-full overflow-hidden">
        <div className="h-full bg-amber-400 rounded-full" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

export function WeaponInventoryScreen({ state }: WeaponInventoryScreenProps) {
  const highestGlobal = state.save.highestGlobalLevelCompleted;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-display text-lg sm:text-xl font-extrabold text-slate-50">
          Weapon Inventory
        </h2>
        <p className="text-xs text-slate-400">
          1 projectile per input · Shared global unlocks (Highest cleared: L{highestGlobal})
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {WEAPONS.map((weapon) => {
          const isUnlocked = state.save.unlockedWeapons.includes(weapon.weaponId);
          const isSelected = state.save.selectedWeapon === weapon.weaponId;
          const cadenceScore = Math.max(0, 420 - weapon.fireIntervalMs);
          const reloadSpeedScore = Math.max(0, 1700 - weapon.reloadDurationMs);

          return (
            <div
              key={weapon.weaponId}
              className={`bg-slate-950/65 rounded-lg border p-3.5 flex flex-col justify-between transition-colors ${
                isSelected
                  ? 'border-amber-400'
                  : isUnlocked
                  ? 'border-slate-800 hover:border-slate-700'
                  : 'border-slate-800/60 opacity-85'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-display text-base font-bold text-slate-50 leading-tight">
                      {weapon.displayName}
                    </h3>
                    <p className="mt-0.5 text-[11px] text-slate-400">
                      {weapon.unlockLevel === 1
                        ? 'Starter Weapon'
                        : `Unlocks at Level ${weapon.unlockLevel}`}
                      {weapon.alternatingBarrels ? ' · Alt Barrels' : ''}
                      {weapon.allowHoldRepeat ? ' · Hold Repeat' : ''}
                    </p>
                  </div>
                  {isSelected ? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-400 shrink-0">
                      <Check className="w-3.5 h-3.5" />
                      Equipped
                    </span>
                  ) : !isUnlocked ? (
                    <Lock className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                  ) : null}
                </div>

                <p className="mt-2 text-xs text-slate-300 leading-snug">{weapon.description}</p>

                <div className="mt-2.5 space-y-1.5">
                  <StatBar
                    label="Velocity"
                    value={weapon.projectileSpeed}
                    max={1450}
                    display={`${weapon.projectileSpeed} px/s`}
                  />
                  <StatBar
                    label="Cadence"
                    value={cadenceScore}
                    max={250}
                    display={`${weapon.fireIntervalMs} ms`}
                  />
                  <StatBar
                    label="Magazine"
                    value={weapon.magazineCapacity}
                    max={22}
                    display={`${weapon.magazineCapacity} rds`}
                  />
                  <StatBar
                    label="Reload"
                    value={reloadSpeedScore}
                    max={800}
                    display={`${(weapon.reloadDurationMs / 1000).toFixed(2)}s`}
                  />
                  <StatBar
                    label="Stability"
                    value={weapon.aimStability * 100}
                    max={100}
                    display={`${Math.round(weapon.aimStability * 100)}%`}
                  />
                </div>
              </div>

              <div className="mt-3 pt-2.5 border-t border-slate-800">
                {isSelected ? (
                  <button
                    type="button"
                    disabled
                    className="w-full py-1.5 px-3 text-xs font-semibold text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-md cursor-default"
                  >
                    Currently Equipped
                  </button>
                ) : isUnlocked ? (
                  <button
                    type="button"
                    onClick={() => gameStore.selectWeapon(weapon.weaponId)}
                    className="w-full py-1.5 px-3 text-xs font-bold text-slate-950 bg-amber-400 hover:bg-amber-300 rounded-md transition-colors cursor-pointer"
                  >
                    Equip {weapon.displayName}
                  </button>
                ) : (
                  <div className="text-center py-1.5 px-2 text-[11px] font-medium text-slate-400 bg-slate-900/70 border border-slate-800 rounded-md">
                    Clear Level {weapon.unlockLevel} to unlock (Current: L{highestGlobal})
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
