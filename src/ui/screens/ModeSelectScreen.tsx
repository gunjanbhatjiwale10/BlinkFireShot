import { ArrowRight } from 'lucide-react';
import { MODES } from '../../data/modes';
import { getTargetsForMode } from '../../data/targets';
import { gameStore, type AppStateSnapshot } from '../../state/game-store';

interface ModeSelectScreenProps {
  state: AppStateSnapshot;
}

export function ModeSelectScreen({ state }: ModeSelectScreenProps) {
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-display text-lg sm:text-xl font-extrabold text-slate-50">
          Select Game Mode
        </h2>
        <p className="text-xs text-slate-400">
          5 campaigns · 100 levels each · Shared weapon unlocks & awards
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        {MODES.map((mode) => {
          const rec = state.save.modes[mode.modeId];
          const completedCount = Object.keys(rec.completedLevels).length;
          const targets = getTargetsForMode(mode.modeId);

          return (
            <div
              key={mode.modeId}
              className="bg-slate-950/65 border border-slate-800 rounded-lg overflow-hidden flex flex-col justify-between"
            >
              <div>
                <div
                  className="px-3.5 py-2.5 flex items-end justify-between gap-2"
                  style={{
                    background: `linear-gradient(120deg, ${mode.theme.skyTop}, ${mode.theme.skyBottom})`,
                  }}
                >
                  <div className="min-w-0">
                    <p className="text-[11px] font-medium text-white/85 truncate">{mode.subtitle}</p>
                    <h3 className="font-display text-base font-extrabold text-white leading-tight">
                      {mode.displayName}
                    </h3>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-mono text-xs font-bold tabular-nums text-white">
                      {completedCount}/100
                    </p>
                    <p className="text-[10px] text-white/80">Cleared</p>
                  </div>
                </div>

                {/* Rule disclosure per Section 3.1 */}
                <div className="p-3 space-y-2 text-[11px]">
                  <dl className="grid grid-cols-2 gap-x-2.5 gap-y-1.5">
                    <div>
                      <dt className="font-semibold text-slate-200">Objective</dt>
                      <dd className="text-slate-400 leading-snug">{mode.objectiveSummary}</dd>
                    </div>
                    <div>
                      <dt className="font-semibold text-slate-200">End Condition</dt>
                      <dd className="text-slate-400 leading-snug">{mode.endConditionSummary}</dd>
                    </div>
                    <div>
                      <dt className="font-semibold text-slate-200">Scoring</dt>
                      <dd className="text-slate-400 leading-snug">{mode.scoringSummary}</dd>
                    </div>
                    <div>
                      <dt className="font-semibold text-slate-200">Special</dt>
                      <dd className="text-slate-400 leading-snug">{mode.specialMechanicSummary}</dd>
                    </div>
                  </dl>

                  <p className="pt-1.5 border-t border-slate-800/90 text-slate-400 leading-snug">
                    <span className="font-semibold text-slate-300">Targets ({targets.length}): </span>
                    {targets.map((t) => t.displayName).join(' · ')}
                  </p>
                </div>
              </div>

              <div className="px-3 py-2 bg-slate-900/80 border-t border-slate-800 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => gameStore.selectMode(mode.modeId)}
                  className="text-xs font-medium text-slate-300 hover:text-white cursor-pointer whitespace-nowrap"
                >
                  100 Levels
                </button>
                <button
                  type="button"
                  onClick={() => gameStore.launchLevel(mode.modeId, rec.highestUnlockedLevel)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-slate-950 bg-amber-400 hover:bg-amber-300 rounded-md transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span>Play L{rec.highestUnlockedLevel}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
