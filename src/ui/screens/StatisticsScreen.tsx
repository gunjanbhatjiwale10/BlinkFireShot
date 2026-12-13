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
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
      <div className="mb-6">
        <h1 className="font-display text-3xl font-extrabold text-slate-50">
          Personal Statistics
        </h1>
        <p className="mt-1.5 text-sm text-slate-400">
          Lifetime and per-mode personal records stored locally in your browser. Individual shooting
          accuracy excludes grenade impacts.
        </p>
      </div>

      {/* Lifetime KPI Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 mb-8">
        {[
          { label: 'Total Score', value: lt.totalScore.toLocaleString() },
          { label: 'Shots Fired', value: lt.totalShotsFired.toLocaleString() },
          { label: 'Individual Hits', value: lt.totalIndividualHits.toLocaleString() },
          { label: 'Lifetime Accuracy', value: `${lifetimeAcc}%` },
          { label: 'Best Streak', value: `x${lt.bestStreak}` },
          { label: 'Grenade Tags', value: lt.totalGrenadeTargetsAffected.toLocaleString() },
        ].map((item) => (
          <div key={item.label} className="bg-slate-900 border border-slate-800 rounded-xl p-4">
            <p className="text-xs text-slate-400">{item.label}</p>
            <p className="mt-1 font-mono text-xl font-bold tabular-nums text-slate-50">
              {item.value}
            </p>
          </div>
        ))}
      </div>

      {/* Per-Mode Performance Table */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-800">
          <h2 className="font-display text-lg font-bold text-slate-100">Per-Mode Breakdown</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-950/60 text-xs text-slate-400 border-b border-slate-800">
              <tr>
                <th className="py-3 px-6 font-semibold">Mode</th>
                <th className="py-3 px-4 font-semibold">Cleared</th>
                <th className="py-3 px-4 font-semibold">Runs</th>
                <th className="py-3 px-4 font-semibold">Total Score</th>
                <th className="py-3 px-4 font-semibold">Accuracy</th>
                <th className="py-3 px-4 font-semibold">Best Streak</th>
                <th className="py-3 px-6 font-semibold">Grenades Used</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80 font-mono tabular-nums text-slate-200">
              {MODES.map((mode) => {
                const rec = state.save.modes[mode.modeId];
                const cleared = Object.keys(rec.completedLevels).length;
                const acc =
                  rec.stats.totalShots > 0
                    ? ((rec.stats.totalHits / rec.stats.totalShots) * 100).toFixed(1)
                    : '0.0';
                return (
                  <tr key={mode.modeId} className="hover:bg-slate-800/30">
                    <td className="py-3.5 px-6 font-sans font-semibold text-slate-100">
                      {mode.displayName}
                    </td>
                    <td className="py-3.5 px-4">{cleared} / 100</td>
                    <td className="py-3.5 px-4">{rec.stats.gamesPlayed}</td>
                    <td className="py-3.5 px-4">{rec.stats.totalScore.toLocaleString()}</td>
                    <td className="py-3.5 px-4">{acc}%</td>
                    <td className="py-3.5 px-4">x{rec.stats.bestStreak}</td>
                    <td className="py-3.5 px-6">{rec.stats.totalGrenadesUsed}</td>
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
