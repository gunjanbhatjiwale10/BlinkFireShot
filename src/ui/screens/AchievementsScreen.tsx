import { CheckCircle2, Lock } from 'lucide-react';
import { ACHIEVEMENTS } from '../../data/achievements';
import type { AppStateSnapshot } from '../../state/game-store';

interface AchievementsScreenProps {
  state: AppStateSnapshot;
}

export function AchievementsScreen({ state }: AchievementsScreenProps) {
  const unlockedCount = Object.values(state.save.achievements).filter((a) => a.unlocked).length;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
      <div className="mb-6">
        <h1 className="font-display text-3xl font-extrabold text-slate-50">Achievements</h1>
        <p className="mt-1.5 text-sm text-slate-400">
          {unlockedCount} of {ACHIEVEMENTS.length} milestones unlocked across all campaigns.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {ACHIEVEMENTS.map((ach) => {
          const rec = state.save.achievements[ach.id] ?? { unlocked: false, progress: 0 };
          const pct = Math.min(100, Math.round((rec.progress / Math.max(1, ach.goal)) * 100));

          return (
            <div
              key={ach.id}
              className={`bg-slate-900 border rounded-xl p-5 flex flex-col justify-between ${
                rec.unlocked ? 'border-emerald-700/70' : 'border-slate-800'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-display text-lg font-bold text-slate-100">{ach.title}</h2>
                  <p className="mt-1 text-sm text-slate-400">{ach.description}</p>
                </div>
                {rec.unlocked ? (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-400 shrink-0">
                    <CheckCircle2 className="w-4 h-4" />
                    Unlocked
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 shrink-0">
                    <Lock className="w-4 h-4" />
                    Locked
                  </span>
                )}
              </div>

              <div className="mt-4">
                <div className="flex justify-between text-xs font-mono tabular-nums text-slate-400 mb-1.5">
                  <span>
                    Progress: {Math.round(rec.progress)} / {ach.goal}
                  </span>
                  <span>{pct}%</span>
                </div>
                <div className="h-2 bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full ${rec.unlocked ? 'bg-emerald-400' : 'bg-amber-400'}`}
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
