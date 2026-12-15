import { useEffect, useState } from 'react';
import { Check, Lock, Play } from 'lucide-react';
import { getChapterLevels } from '../../data/levels';
import { getChapterForLevel, MODES, MODE_MAP } from '../../data/modes';
import { gameStore, type AppStateSnapshot } from '../../state/game-store';

interface LevelSelectScreenProps {
  state: AppStateSnapshot;
}

export function LevelSelectScreen({ state }: LevelSelectScreenProps) {
  const mode = MODE_MAP[state.selectedMode];
  const modeRec = state.save.modes[state.selectedMode];
  const defaultChapter = getChapterForLevel(
    state.selectedMode,
    modeRec.highestUnlockedLevel
  ).chapterNumber;

  const [activeChapterNum, setActiveChapterNum] = useState<1 | 2 | 3 | 4 | 5>(defaultChapter);

  useEffect(() => {
    setActiveChapterNum(
      getChapterForLevel(state.selectedMode, modeRec.highestUnlockedLevel).chapterNumber
    );
  }, [state.selectedMode, modeRec.highestUnlockedLevel]);

  const activeChapter = mode.chapters[activeChapterNum - 1];
  const chapterLevels = getChapterLevels(state.selectedMode, activeChapterNum);
  const completedInMode = Object.keys(modeRec.completedLevels).length;

  let completedInChapter = 0;
  for (let n = activeChapter.levelStart; n <= activeChapter.levelEnd; n++) {
    if (modeRec.completedLevels[n]) completedInChapter += 1;
  }

  return (
    <div className="space-y-3">
      {/* Header + 2-World Toggle + Play Next CTA */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div>
          <h2 className="font-display text-lg sm:text-xl font-extrabold text-slate-50">
            {mode.displayName} — Chapters & Levels
          </h2>
          <p className="text-xs text-slate-400">
            World Progress: <strong className="text-slate-200">{completedInMode}/250</strong> · Next
            unlocked: Level {modeRec.highestUnlockedLevel}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-0.5 bg-slate-950/80 border border-slate-800 rounded-lg">
            {MODES.map((m) => (
              <button
                key={m.modeId}
                type="button"
                onClick={() => gameStore.selectMode(m.modeId)}
                className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  m.modeId === state.selectedMode
                    ? 'bg-amber-400 text-slate-950'
                    : 'text-slate-300 hover:text-white'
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

      {/* 5 Chapter Selector Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
        {mode.chapters.map((ch) => {
          let chCleared = 0;
          for (let n = ch.levelStart; n <= ch.levelEnd; n++) {
            if (modeRec.completedLevels[n]) chCleared += 1;
          }
          const isSelected = ch.chapterNumber === activeChapterNum;
          const isUnlocked = modeRec.highestUnlockedLevel >= ch.levelStart;
          const isComplete = chCleared === 50;

          return (
            <button
              key={ch.chapterId}
              type="button"
              onClick={() => setActiveChapterNum(ch.chapterNumber)}
              className={`rounded-lg border p-2 text-left transition-all cursor-pointer relative overflow-hidden ${
                isSelected
                  ? 'bg-slate-900 border-amber-400 ring-1 ring-amber-400/40'
                  : isUnlocked
                  ? 'bg-slate-950/70 border-slate-800 hover:border-slate-600'
                  : 'bg-slate-950/40 border-slate-800/70 opacity-75 hover:opacity-100'
              }`}
            >
              <div
                className="absolute inset-x-0 top-0 h-1"
                style={{ backgroundColor: ch.theme.accentColor }}
              />
              <div className="flex items-center justify-between text-[10px] font-mono mt-0.5">
                <span className="font-bold" style={{ color: ch.theme.accentColor }}>
                  CH {ch.chapterNumber}
                </span>
                <span className="text-slate-300">
                  {chCleared}/50
                </span>
              </div>
              <p className="mt-0.5 text-xs font-bold text-slate-100 leading-tight truncate">
                {ch.displayName}
              </p>
              <div className="mt-1 flex items-center justify-between text-[10px] text-slate-400">
                <span>
                  L{ch.levelStart}–{ch.levelEnd}
                </span>
                {isComplete ? (
                  <Check className="w-3 h-3 text-emerald-400" />
                ) : !isUnlocked ? (
                  <Lock className="w-3 h-3 text-slate-500" />
                ) : null}
              </div>
            </button>
          );
        })}
      </div>

      {/* Active Chapter Banner Strip */}
      <div
        className="rounded-lg border border-slate-800 px-3.5 py-2 flex flex-wrap items-center justify-between gap-2"
        style={{
          background: `linear-gradient(100deg, ${activeChapter.theme.skyTop}dd, ${activeChapter.theme.skyBottom}99)`,
        }}
      >
        <div>
          <p className="font-display text-sm font-extrabold text-white">
            Chapter {activeChapter.chapterNumber}: {activeChapter.displayName}
          </p>
          <p className="text-[11px] text-white/85">{activeChapter.subtitle}</p>
        </div>
        <span className="font-mono text-xs font-bold text-white bg-slate-950/45 px-2.5 py-1 rounded-md">
          {completedInChapter} / 50 Cleared
        </span>
      </div>

      {/* 50-Level Chapter Grid */}
      <div className="grid grid-cols-5 sm:grid-cols-10 gap-1.5">
        {chapterLevels.map((lvl) => {
          const isUnlocked = lvl.levelNumber <= modeRec.highestUnlockedLevel;
          const record = modeRec.completedLevels[lvl.levelNumber];
          const isNext = lvl.levelNumber === modeRec.highestUnlockedLevel;

          return (
            <button
              key={lvl.levelId}
              type="button"
              disabled={!isUnlocked}
              onClick={() => gameStore.launchLevel(mode.modeId, lvl.levelNumber)}
              aria-label={`Chapter ${lvl.chapterNumber} Level ${lvl.chapterLevelNumber} (World Level ${lvl.levelNumber})${isUnlocked ? '' : ' locked'}`}
              className={`relative p-2 rounded-lg border text-left transition-all flex flex-col justify-between min-h-[58px] ${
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
                <span className="font-mono text-xs font-bold tabular-nums">
                  {lvl.levelNumber}
                </span>
                {!isUnlocked ? (
                  <Lock className="w-3 h-3 text-slate-600" />
                ) : record ? (
                  <Check className="w-3 h-3 text-emerald-400" />
                ) : null}
              </div>
              <div className="mt-0.5 text-[10px] font-mono tabular-nums truncate">
                {record ? (
                  <span className="text-emerald-300">{record.bestAccuracy.toFixed(0)}%</span>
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
