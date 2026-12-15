import { CheckCircle2, Lock } from 'lucide-react';
import { ACHIEVEMENTS } from '../../data/achievements';
import type { AppStateSnapshot } from '../../state/game-store';

interface AchievementsScreenProps {
  state: AppStateSnapshot;
}

export function AchievementsScreen({ state }: AchievementsScreenProps) {
  const unlockedCount = Object.values(state.save.achievements).filter((a) => a.unlocked).length;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-display text-lg sm:text-xl font-extrabold text-slate-50">
          Achievements
        </h2>
        <p className="text-xs text-slate-400">
          {unlockedCount} of {ACHIEVEMENTS.length} milestones unlocked across all campaigns
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {ACHIEVEMENTS.map((ach) => {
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
