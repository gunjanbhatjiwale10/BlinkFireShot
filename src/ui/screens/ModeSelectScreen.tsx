import { ArrowRight, Layers } from 'lucide-react';
import { MODES } from '../../data/modes';
import { getTargetsForMode } from '../../data/targets';
import { gameStore, type AppStateSnapshot } from '../../state/game-store';
import { ModeBannerArtwork } from '../components/WeaponArtwork';

interface ModeSelectScreenProps {
  state: AppStateSnapshot;
}

export function ModeSelectScreen({ state }: ModeSelectScreenProps) {
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-display text-lg sm:text-xl font-extrabold text-slate-50">
          Choose Your World
        </h2>
        <p className="text-xs text-slate-400">
          2 primary worlds · 5 chapters each · 500 levels total · Shared 6-weapon arsenal
        </p>
      </div>

      {/* Strictly 2 Primary Mode Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
        {MODES.map((mode) => {
          const rec = state.save.modes[mode.modeId];
          const completedCount = Object.keys(rec.completedLevels).length;
          const pct = Math.round((completedCount / 250) * 100);
          const targets = getTargetsForMode(mode.modeId);

          return (
            <div
              key={mode.modeId}
              className="bg-slate-950/70 border border-slate-800 rounded-xl overflow-hidden flex flex-col justify-between"
            >
              <div>
                {/* Illustrated 2.5D Banner */}
                <div className="relative h-28 w-full overflow-hidden">
                  <ModeBannerArtwork modeId={mode.modeId} className="w-full h-full" />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/92 via-slate-950/35 to-transparent" />
                  <div className="absolute bottom-2.5 left-4 right-4 flex items-end justify-between gap-2">
                    <div>
                      <p className="text-[11px] font-semibold text-amber-300">{mode.subtitle}</p>
                      <h3 className="font-display text-xl font-extrabold text-white leading-tight">
                        {mode.displayName}
                      </h3>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-mono text-sm font-bold tabular-nums text-white">
                        {completedCount}/250
                      </p>
                      <p className="text-[10px] text-slate-300">{pct}% Cleared</p>
                    </div>
                  </div>
                </div>

                {/* Overall progress bar */}
                <div className="h-1.5 bg-slate-800">
                  <div
                    className="h-full transition-all"
                    style={{
                      width: `${Math.max(2, pct)}%`,
                      backgroundColor: mode.theme.accentColor,
                    }}
                  />
                </div>

                {/* 5 Chapter Progression Overview */}
                <div className="p-3.5 space-y-2.5">
                  <p className="text-xs text-slate-300 leading-relaxed">{mode.description}</p>

                  <div className="grid grid-cols-1 sm:grid-cols-5 gap-1.5">
                    {mode.chapters.map((ch) => {
                      let chCleared = 0;
                      for (let n = ch.levelStart; n <= ch.levelEnd; n++) {
                        if (rec.completedLevels[n]) chCleared += 1;
                      }
                      const unlocked = rec.highestUnlockedLevel >= ch.levelStart;
                      return (
                        <div
                          key={ch.chapterId}
                          className={`rounded-lg px-2 py-1.5 border text-left ${
                            unlocked
                              ? 'bg-slate-900/90 border-slate-700'
                              : 'bg-slate-950/40 border-slate-800/70 opacity-65'
                          }`}
                        >
                          <div className="flex items-center justify-between text-[10px] font-mono">
                            <span style={{ color: ch.theme.accentColor }}>Ch {ch.chapterNumber}</span>
                            <span className="text-slate-300">{chCleared}/50</span>
                          </div>
                          <p className="mt-0.5 text-[10.5px] font-semibold text-slate-100 leading-tight">
                            {ch.displayName}
                          </p>
                        </div>
                      );
                    })}
                  </div>

                  <p className="pt-1.5 border-t border-slate-800/90 text-[11px] text-slate-400 leading-snug">
                    <span className="font-semibold text-slate-200">Targets ({targets.length}): </span>
                    {targets.map((t) => t.displayName).join(' · ')}
                  </p>
                </div>
              </div>

              <div className="px-4 py-2.5 bg-slate-900/85 border-t border-slate-800 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => gameStore.selectMode(mode.modeId)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-200 hover:text-amber-300 cursor-pointer whitespace-nowrap"
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>Browse 5 Chapters</span>
                </button>
                <button
                  type="button"
                  onClick={() => gameStore.launchLevel(mode.modeId, rec.highestUnlockedLevel)}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-bold text-slate-950 bg-amber-400 hover:bg-amber-300 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span>
                    {completedCount > 0 ? 'Continue' : 'Play'} L{rec.highestUnlockedLevel}
                  </span>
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
