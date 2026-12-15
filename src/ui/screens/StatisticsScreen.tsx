import { MODES } from '../../data/modes';
import type { AppStateSnapshot } from '../../state/game-store';

interface StatisticsScreenProps {
  state: AppStateSnapshot;
}

export function StatisticsScreen({ state }: StatisticsScreenProps) {
  const lt = state.save.lifetimeStats;
  const lifetimeAcc =
    lt.totalShotsFired > 0
      ? ((lt.totalIndividualHits / lt.totalShotsFired) * 100).toFixed(1)
      : '0.0';

  return (
    <div className="space-y-3.5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-display text-lg sm:text-xl font-extrabold text-slate-50">
          Scores & Personal Statistics
        </h2>
        <p className="text-xs text-slate-400">
          Personal records · Individual accuracy excludes grenade impacts
        </p>
      </div>

      {/* Compact 6-Column Lifetime KPI Row */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
        {[
          { label: 'Total Score', value: lt.totalScore.toLocaleString() },
          { label: 'Shots Fired', value: lt.totalShotsFired.toLocaleString() },
          { label: 'Individual Hits', value: lt.totalIndividualHits.toLocaleString() },
          { label: 'Lifetime Acc', value: `${lifetimeAcc}%` },
          { label: 'Best Streak', value: `x${lt.bestStreak}` },
          { label: 'Grenade Tags', value: lt.totalGrenadeTargetsAffected.toLocaleString() },
        ].map((item) => (
          <div
            key={item.label}
            className="bg-slate-950/65 border border-slate-800 rounded-lg px-3 py-2.5"
          >
            <p className="text-[11px] text-slate-400">{item.label}</p>
            <p className="mt-0.5 font-mono text-base sm:text-lg font-bold tabular-nums text-slate-50">
              {item.value}
            </p>
          </div>
        ))}
      </div>

      {/* Compact Per-Mode Breakdown Table */}
      <div className="bg-slate-950/65 border border-slate-800 rounded-lg overflow-hidden">
        <div className="px-4 py-2.5 border-b border-slate-800">
          <h3 className="font-display text-sm font-bold text-slate-100">Per-Mode Records</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-900/80 text-[11px] text-slate-400 border-b border-slate-800">
              <tr>
                <th className="py-2 px-4 font-semibold">Mode</th>
                <th className="py-2 px-3 font-semibold">Cleared</th>
                <th className="py-2 px-3 font-semibold">Runs</th>
                <th className="py-2 px-3 font-semibold">Total Score</th>
                <th className="py-2 px-3 font-semibold">Best Level Score</th>
                <th className="py-2 px-3 font-semibold">Accuracy</th>
                <th className="py-2 px-3 font-semibold">Streak</th>
                <th className="py-2 px-4 font-semibold">Grenades</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80 font-mono tabular-nums text-slate-200">
              {MODES.map((mode) => {
                const rec = state.save.modes[mode.modeId];
                const cleared = Object.keys(rec.completedLevels).length;
                const bestLevelScore = Object.values(rec.completedLevels).reduce(
                  (max, l) => Math.max(max, l.bestScore),
                  0
                );
                const acc =
                  rec.stats.totalShots > 0
                    ? ((rec.stats.totalHits / rec.stats.totalShots) * 100).toFixed(1)
                    : '0.0';
                return (
                  <tr key={mode.modeId} className="hover:bg-slate-800/30">
                    <td className="py-2 px-4 font-sans font-semibold text-slate-100">
                      {mode.displayName}
                    </td>
                    <td className="py-2 px-3">{cleared}/250</td>
                    <td className="py-2 px-3">{rec.stats.gamesPlayed}</td>
                    <td className="py-2 px-3 text-amber-300 font-semibold">
                      {rec.stats.totalScore.toLocaleString()}
                    </td>
                    <td className="py-2 px-3">
                      {bestLevelScore > 0 ? bestLevelScore.toLocaleString() : '—'}
                    </td>
                    <td className="py-2 px-3">{acc}%</td>
                    <td className="py-2 px-3">x{rec.stats.bestStreak}</td>
                    <td className="py-2 px-4">{rec.stats.totalGrenadesUsed}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
