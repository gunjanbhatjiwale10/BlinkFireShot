import { Award, CheckCircle2, Lock, Sparkles } from 'lucide-react';
import { ACHIEVEMENTS } from '../../data/achievements';
import { WEAPON_MAP } from '../../data/weapons';
import type { AppStateSnapshot } from '../../state/game-store';
import { WeaponArtwork } from '../components/WeaponArtwork';

interface AchievementsScreenProps {
  state: AppStateSnapshot;
}

export function AchievementsScreen({ state }: AchievementsScreenProps) {
  const unlockedCount = ACHIEVEMENTS.filter((a) => state.save.achievements[a.id]?.unlocked).length;
  const weaponAchievements = ACHIEVEMENTS.filter((a) => a.rewardWeaponId);
  const standardAchievements = ACHIEVEMENTS.filter((a) => !a.rewardWeaponId);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-display text-lg sm:text-xl font-extrabold text-slate-50">
          Achievements & Weapon Unlocks
        </h2>
        <p className="text-xs text-slate-400">
          {unlockedCount} of {ACHIEVEMENTS.length} milestones unlocked · Unique completed levels
          count once (grenade hits excluded from accuracy)
        </p>
      </div>

      {/* Featured Weapon-Reward Achievements (Sharp Shooter & Master Marksman) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {weaponAchievements.map((ach) => {
          const rec = state.save.achievements[ach.id] ?? { unlocked: false, progress: 0 };
          const pct = Math.min(100, Math.round((rec.progress / Math.max(1, ach.goal)) * 100));
          const rewardWeapon = ach.rewardWeaponId ? WEAPON_MAP[ach.rewardWeaponId] : undefined;

          return (
            <div
              key={ach.id}
              className={`rounded-xl border p-3.5 flex flex-col justify-between gap-3 ${
                rec.unlocked
                  ? 'bg-emerald-950/30 border-emerald-500/70'
                  : 'bg-slate-950/75 border-amber-500/40'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-300">
                    <Award className="w-3.5 h-3.5" />
                    <span>Weapon Unlock Milestone</span>
                  </div>
                  <h3 className="mt-0.5 font-display text-base font-extrabold text-slate-50">
                    {ach.title}
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-300 leading-snug">{ach.description}</p>
                </div>

                {rec.unlocked ? (
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-400 shrink-0">
                    <CheckCircle2 className="w-4 h-4" />
                    Unlocked
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-400 shrink-0">
                    <Lock className="w-3.5 h-3.5" />
                    In Progress
                  </span>
                )}
              </div>

              {rewardWeapon && (
                <div className="rounded-lg bg-slate-900/90 border border-slate-800 px-3 py-2 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                      <Sparkles className="w-3 h-3 text-amber-300" />
                      Reward Weapon
                    </p>
                    <p
                      className="font-display text-sm font-extrabold leading-tight"
                      style={{ color: rewardWeapon.accentHex }}
                    >
                      {rewardWeapon.displayName}
                    </p>
                  </div>
                  <WeaponArtwork
                    weaponId={rewardWeapon.weaponId}
                    locked={!rec.unlocked}
                    className="w-32 h-11 shrink-0"
                  />
                </div>
              )}

              <div>
                <div className="flex justify-between text-xs font-mono tabular-nums text-slate-300 mb-1">
                  <span>
                    {Math.round(rec.progress)} / {ach.goal} Unique Levels
                  </span>
                  <span className="font-bold text-amber-300">{pct}%</span>
                </div>
                <div className="h-2 bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{
                      width: `${Math.max(rec.progress > 0 ? 4 : 0, pct)}%`,
                      backgroundColor: rec.unlocked
                        ? '#34D399'
                        : rewardWeapon?.accentHex ?? '#FBBF24',
                    }}
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Standard Arcade Milestones */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {standardAchievements.map((ach) => {
          const rec = state.save.achievements[ach.id] ?? { unlocked: false, progress: 0 };
          const pct = Math.min(100, Math.round((rec.progress / Math.max(1, ach.goal)) * 100));

          return (
            <div
              key={ach.id}
              className={`bg-slate-950/65 border rounded-lg p-3 flex flex-col justify-between ${
                rec.unlocked ? 'border-emerald-700/70' : 'border-slate-800'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-display text-sm font-bold text-slate-100 leading-tight">
                    {ach.title}
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-400">{ach.description}</p>
                </div>
                {rec.unlocked ? (
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-400 shrink-0">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Unlocked
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 shrink-0">
                    <Lock className="w-3.5 h-3.5" />
                    Locked
                  </span>
                )}
              </div>

              <div className="mt-2.5">
                <div className="flex justify-between text-[11px] font-mono tabular-nums text-slate-400 mb-1">
                  <span>
                    {Math.round(rec.progress)} / {ach.goal}
                  </span>
                  <span>{pct}%</span>
                </div>
                <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      rec.unlocked ? 'bg-emerald-400' : 'bg-amber-400'
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
