import { useEffect, useState } from 'react';
import { Check, Lock, Play } from 'lucide-react';
import { DIFFICULTY_BANDS, LEVELS_BY_MODE } from '../../data/levels';
import { MODES, MODE_MAP } from '../../data/modes';
import { gameStore, type AppStateSnapshot } from '../../state/game-store';

interface LevelSelectScreenProps {
  state: AppStateSnapshot;
}

function getBandForLevel(levelNum: number): number {
  const found = DIFFICULTY_BANDS.find((b) => levelNum >= b.minLevel && levelNum <= b.maxLevel);
  return found ? found.band : 1;
}

export function LevelSelectScreen({ state }: LevelSelectScreenProps) {
  const mode = MODE_MAP[state.selectedMode];
  const modeRec = state.save.modes[state.selectedMode];
  const allLevels = LEVELS_BY_MODE[state.selectedMode];
  const [activeBand, setActiveBand] = useState<number>(() =>
    getBandForLevel(modeRec.highestUnlockedLevel)
  );

  useEffect(() => {
    setActiveBand(getBandForLevel(modeRec.highestUnlockedLevel));
  }, [state.selectedMode, modeRec.highestUnlockedLevel]);

  const filteredLevels =
    activeBand === 0
      ? allLevels
      : allLevels.filter((l) => l.difficultyBand === activeBand);

  const completedCount = Object.keys(modeRec.completedLevels).length;

  return (
    <div className="space-y-3">
      {/* Header + Mode Switcher + Play Next CTA */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div>
          <h2 className="font-display text-lg sm:text-xl font-extrabold text-slate-50">
            {mode.displayName} Campaign
          </h2>
          <p className="text-xs text-slate-400">
            {completedCount}/100 cleared · Next unlocked: Level {modeRec.highestUnlockedLevel}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-0.5 bg-slate-950/75 border border-slate-800 rounded-lg overflow-x-auto">
            {MODES.map((m) => (
              <button
                key={m.modeId}
                type="button"
                onClick={() => gameStore.selectMode(m.modeId)}
                className={`px-2 py-1 text-[11px] font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  m.modeId === state.selectedMode
                    ? 'bg-slate-800 text-amber-300'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {m.displayName}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => gameStore.launchLevel(mode.modeId, modeRec.highestUnlockedLevel)}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold text-slate-950 bg-amber-400 hover:bg-amber-300 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            Play L{modeRec.highestUnlockedLevel}
          </button>
        </div>
      </div>

      {/* Compact Difficulty Band Filter Tabs (Default to active band so grid fits in 1 screen) */}
      <div className="flex items-center gap-1 p-1 bg-slate-950/70 border border-slate-800 rounded-lg overflow-x-auto">
        {DIFFICULTY_BANDS.map((band) => (
          <button
            key={band.band}
            type="button"
            onClick={() => setActiveBand(band.band)}
            className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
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
        <button
          type="button"
          onClick={() => setActiveBand(0)}
          className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            activeBand === 0
              ? 'bg-amber-400 text-slate-950'
              : 'text-slate-300 hover:text-white hover:bg-slate-800'
          }`}
        >
          All (1–100)
        </button>
      </div>

      {/* Compact Level Grid */}
      <div className="grid grid-cols-3 sm:grid-cols-5 md:grid-cols-5 lg:grid-cols-10 gap-2">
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
              className={`relative p-2.5 rounded-lg border text-left transition-all flex flex-col justify-between min-h-[64px] ${
                !isUnlocked
                  ? 'bg-slate-950/35 border-slate-800/60 text-slate-600 cursor-not-allowed'
                  : isNext
                  ? 'bg-amber-500/15 border-amber-400 text-slate-50 hover:bg-amber-500/25 cursor-pointer'
                  : record
                  ? 'bg-slate-950/75 border-emerald-700/60 text-slate-100 hover:border-emerald-500 cursor-pointer'
                  : 'bg-slate-950/75 border-slate-700 text-slate-100 hover:border-amber-400 cursor-pointer'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-sm font-bold tabular-nums">
                  {lvl.levelNumber}
                </span>
                {!isUnlocked ? (
                  <Lock className="w-3 h-3 text-slate-600" />
                ) : record ? (
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                ) : null}
              </div>
              <div className="mt-1 text-[10px] font-mono tabular-nums">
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
