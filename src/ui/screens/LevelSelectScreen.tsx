import { useState } from 'react';
import { ArrowLeft, Check, Lock, Play } from 'lucide-react';
import { DIFFICULTY_BANDS, LEVELS_BY_MODE } from '../../data/levels';
import { MODE_MAP } from '../../data/modes';
import { gameStore, type AppStateSnapshot } from '../../state/game-store';

interface LevelSelectScreenProps {
  state: AppStateSnapshot;
}

export function LevelSelectScreen({ state }: LevelSelectScreenProps) {
  const mode = MODE_MAP[state.selectedMode];
  const modeRec = state.save.modes[state.selectedMode];
  const allLevels = LEVELS_BY_MODE[state.selectedMode];
  const [activeBand, setActiveBand] = useState<number>(0); // 0 = All 1..100

  const filteredLevels =
    activeBand === 0
      ? allLevels
      : allLevels.filter((l) => l.difficultyBand === activeBand);

  const completedCount = Object.keys(modeRec.completedLevels).length;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div>
          <button
            type="button"
            onClick={() => gameStore.navigate('modes')}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-slate-200 mb-2 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            All Modes
          </button>
          <h1 className="font-display text-3xl font-extrabold text-slate-50">
            {mode.displayName} Campaign
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            {mode.subtitle} · {completedCount} / 100 levels cleared · Next unlocked: Level{' '}
            {modeRec.highestUnlockedLevel}
          </p>
        </div>

        <button
          type="button"
          onClick={() => gameStore.launchLevel(mode.modeId, modeRec.highestUnlockedLevel)}
          className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-bold text-slate-950 bg-amber-400 hover:bg-amber-300 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
        >
          <Play className="w-4 h-4 fill-current" />
          Play Next Level ({modeRec.highestUnlockedLevel})
        </button>
      </div>

      {/* Interactive Difficulty Band Filter Tabs */}
      <div className="flex items-center gap-1.5 p-1 bg-slate-900 border border-slate-800 rounded-lg overflow-x-auto mb-6">
        <button
          type="button"
          onClick={() => setActiveBand(0)}
          className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            activeBand === 0
              ? 'bg-amber-400 text-slate-950'
              : 'text-slate-300 hover:text-white hover:bg-slate-800'
          }`}
        >
          All (1–100)
        </button>
        {DIFFICULTY_BANDS.map((band) => (
          <button
            key={band.band}
            type="button"
            onClick={() => setActiveBand(band.band)}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeBand === band.band
                ? 'bg-amber-400 text-slate-950'
                : 'text-slate-300 hover:text-white hover:bg-slate-800'
            }`}
          >
            {band.minLevel === band.maxLevel
              ? `L${band.minLevel}`
              : `L${band.minLevel}–${band.maxLevel}`}{' '}
            · {band.label}
          </button>
        ))}
      </div>

      {/* Level Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-10 gap-2.5">
        {filteredLevels.map((lvl) => {
          const isUnlocked = lvl.levelNumber <= modeRec.highestUnlockedLevel;
          const record = modeRec.completedLevels[lvl.levelNumber];
          const isNext = lvl.levelNumber === modeRec.highestUnlockedLevel;

          return (
            <button
              key={lvl.levelId}
              type="button"
              disabled={!isUnlocked}
              onClick={() => gameStore.launchLevel(mode.modeId, lvl.levelNumber)}
              aria-label={`Level ${lvl.levelNumber}${isUnlocked ? '' : ' locked'}`}
              className={`relative p-3 rounded-lg border text-left transition-all flex flex-col justify-between min-h-[82px] ${
                !isUnlocked
                  ? 'bg-slate-900/40 border-slate-800/60 text-slate-600 cursor-not-allowed'
                  : isNext
                  ? 'bg-amber-500/15 border-amber-400 text-slate-50 hover:bg-amber-500/25 cursor-pointer'
                  : record
                  ? 'bg-slate-900 border-emerald-700/60 text-slate-100 hover:border-emerald-500 cursor-pointer'
                  : 'bg-slate-900 border-slate-700 text-slate-100 hover:border-amber-400 cursor-pointer'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-base font-bold tabular-nums">
                  {lvl.levelNumber}
                </span>
                {!isUnlocked ? (
                  <Lock className="w-3.5 h-3.5 text-slate-600" />
                ) : record ? (
                  <Check className="w-4 h-4 text-emerald-400" />
                ) : null}
              </div>
              <div className="mt-2 text-[11px] font-mono tabular-nums">
                {record ? (
                  <span className="text-emerald-300">{record.bestScore.toLocaleString()}</span>
                ) : isNext ? (
                  <span className="text-amber-300 font-sans font-semibold">Next</span>
                ) : isUnlocked ? (
                  <span className="text-slate-400">Open</span>
                ) : (
                  <span className="text-slate-600">Locked</span>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
