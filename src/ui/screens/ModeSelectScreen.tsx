import { ArrowRight } from 'lucide-react';
import { MODES } from '../../data/modes';
import { getTargetsForMode } from '../../data/targets';
import { gameStore, type AppStateSnapshot } from '../../state/game-store';

interface ModeSelectScreenProps {
  state: AppStateSnapshot;
}

export function ModeSelectScreen({ state }: ModeSelectScreenProps) {
  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
      <div className="mb-6">
        <h1 className="font-display text-3xl font-extrabold text-slate-50">Select Game Mode</h1>
        <p className="mt-1.5 text-sm text-slate-400">
          Each mode has its own 100-level campaign and themed target catalogue. Weapon unlocks and
          achievements are shared globally across modes.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {MODES.map((mode) => {
          const rec = state.save.modes[mode.modeId];
          const completedCount = Object.keys(rec.completedLevels).length;
          const targets = getTargetsForMode(mode.modeId);

          return (
            <div
              key={mode.modeId}
              className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden flex flex-col justify-between"
            >
              <div>
                <div
                  className="px-6 py-5 flex items-end justify-between gap-4"
                  style={{
                    background: `linear-gradient(120deg, ${mode.theme.skyTop}, ${mode.theme.skyBottom})`,
                  }}
                >
                  <div>
                    <p className="text-xs font-medium text-white/80">{mode.subtitle}</p>
                    <h2 className="font-display text-2xl font-extrabold text-white">
                      {mode.displayName}
                    </h2>
                  </div>
                  <div className="text-right">
                    <p className="font-mono text-lg font-bold tabular-nums text-white">
                      {completedCount} / 100
                    </p>
                    <p className="text-xs text-white/80">Levels cleared</p>
                  </div>
                </div>

                {/* Rule disclosure per Section 3.1 */}
                <div className="p-6 space-y-3 text-sm">
                  <p className="text-slate-300">{mode.description}</p>

                  <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 text-xs">
                    <div>
                      <dt className="font-semibold text-slate-200">Objective</dt>
                      <dd className="mt-0.5 text-slate-400">{mode.objectiveSummary}</dd>
                    </div>
                    <div>
                      <dt className="font-semibold text-slate-200">End Condition</dt>
                      <dd className="mt-0.5 text-slate-400">{mode.endConditionSummary}</dd>
                    </div>
                    <div>
                      <dt className="font-semibold text-slate-200">Scoring</dt>
                      <dd className="mt-0.5 text-slate-400">{mode.scoringSummary}</dd>
                    </div>
                    <div>
                      <dt className="font-semibold text-slate-200">Special Mechanics</dt>
                      <dd className="mt-0.5 text-slate-400">{mode.specialMechanicSummary}</dd>
                    </div>
                  </dl>

                  <div className="pt-2 border-t border-slate-800 text-xs text-slate-400">
                    <span className="font-semibold text-slate-300">Targets ({targets.length}): </span>
                    {targets.map((t) => t.displayName).join(' · ')}
                  </div>
                </div>
              </div>

              <div className="px-6 py-4 bg-slate-950/50 border-t border-slate-800 flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => gameStore.selectMode(mode.modeId)}
                  className="text-sm font-medium text-slate-300 hover:text-white cursor-pointer"
                >
                  Browse 100 Levels
                </button>
                <button
                  type="button"
                  onClick={() => gameStore.launchLevel(mode.modeId, rec.highestUnlockedLevel)}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-slate-950 bg-amber-400 hover:bg-amber-300 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span>Play Level {rec.highestUnlockedLevel}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
