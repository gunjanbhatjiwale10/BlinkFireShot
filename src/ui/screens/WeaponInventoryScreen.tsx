import { Check, Lock } from 'lucide-react';
import { WEAPONS } from '../../data/weapons';
import { gameStore, type AppStateSnapshot } from '../../state/game-store';

interface WeaponInventoryScreenProps {
  state: AppStateSnapshot;
}

function StatBar({ label, value, max, display }: { label: string; value: number; max: number; display: string }) {
  const pct = Math.max(8, Math.min(100, Math.round((value / max) * 100)));
  return (
    <div>
      <div className="flex items-center justify-between text-xs">
        <span className="text-slate-400">{label}</span>
        <span className="font-mono tabular-nums text-slate-200">{display}</span>
      </div>
      <div className="mt-1 h-1.5 bg-slate-800 rounded-full overflow-hidden">
        <div className="h-full bg-amber-400 rounded-full" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

export function WeaponInventoryScreen({ state }: WeaponInventoryScreenProps) {
  const highestGlobal = state.save.highestGlobalLevelCompleted;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
      <div className="mb-6">
        <h1 className="font-display text-3xl font-extrabold text-slate-50">Weapon Inventory</h1>
        <p className="mt-1.5 text-sm text-slate-400">
          Every weapon strictly follows the one-projectile-per-input rule. Unlocks progress globally
          across all five modes (Highest level completed: {highestGlobal}).
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {WEAPONS.map((weapon) => {
          const isUnlocked = state.save.unlockedWeapons.includes(weapon.weaponId);
          const isSelected = state.save.selectedWeapon === weapon.weaponId;
          // Higher fire cadence means lower interval
          const cadenceScore = Math.max(0, 420 - weapon.fireIntervalMs);
          const reloadSpeedScore = Math.max(0, 1700 - weapon.reloadDurationMs);

          return (
            <div
              key={weapon.weaponId}
              className={`bg-slate-900 rounded-xl border p-6 flex flex-col justify-between transition-colors ${
                isSelected
                  ? 'border-amber-400'
                  : isUnlocked
                  ? 'border-slate-800 hover:border-slate-700'
                  : 'border-slate-800/60 opacity-85'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="font-display text-xl font-bold text-slate-50">
                      {weapon.displayName}
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-400">
                      {weapon.unlockLevel === 1
                        ? 'Starter Weapon'
                        : `Unlocks at Level ${weapon.unlockLevel}`}
                      {weapon.alternatingBarrels ? ' · Alternating Barrels' : ''}
                      {weapon.allowHoldRepeat ? ' · Hold-to-Repeat' : ''}
                    </p>
                  </div>
                  {isSelected ? (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-400">
                      <Check className="w-4 h-4" />
                      Equipped
                    </span>
                  ) : !isUnlocked ? (
                    <Lock className="w-4 h-4 text-slate-500 shrink-0" />
                  ) : null}
                </div>

                <p className="mt-3 text-sm text-slate-300 leading-relaxed">{weapon.description}</p>

                <div className="mt-5 space-y-2.5">
                  <StatBar
                    label="Projectile Velocity"
                    value={weapon.projectileSpeed}
                    max={1450}
                    display={`${weapon.projectileSpeed} px/s`}
                  />
                  <StatBar
                    label="Fire Cadence"
                    value={cadenceScore}
                    max={250}
                    display={`${weapon.fireIntervalMs} ms`}
                  />
                  <StatBar
                    label="Magazine Capacity"
                    value={weapon.magazineCapacity}
                    max={22}
                    display={`${weapon.magazineCapacity} rds`}
                  />
                  <StatBar
                    label="Reload Speed"
                    value={reloadSpeedScore}
                    max={800}
                    display={`${(weapon.reloadDurationMs / 1000).toFixed(2)}s`}
                  />
                  <StatBar
                    label="Aim Stability"
                    value={weapon.aimStability * 100}
                    max={100}
                    display={`${Math.round(weapon.aimStability * 100)}%`}
                  />
                </div>
              </div>

              <div className="mt-6 pt-4 border-t border-slate-800">
                {isSelected ? (
                  <button
                    type="button"
                    disabled
                    className="w-full py-2.5 px-4 text-sm font-semibold text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-lg cursor-default"
                  >
                    Currently Equipped
                  </button>
                ) : isUnlocked ? (
                  <button
                    type="button"
                    onClick={() => gameStore.selectWeapon(weapon.weaponId)}
                    className="w-full py-2.5 px-4 text-sm font-semibold text-slate-950 bg-amber-400 hover:bg-amber-300 rounded-lg transition-colors cursor-pointer"
                  >
                    Equip {weapon.displayName}
                  </button>
                ) : (
                  <div className="text-center py-2.5 px-4 text-xs font-medium text-slate-400 bg-slate-950/60 border border-slate-800 rounded-lg">
                    Complete Level {weapon.unlockLevel} in any mode to unlock (Current: {highestGlobal})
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
