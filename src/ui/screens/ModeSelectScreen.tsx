import { ArrowRight, Layers, Play } from 'lucide-react';
import { MODES } from '../../data/modes';
import { ENDLESS_MARATHON_CONFIG, SURVIVAL_RUSH_CONFIG } from '../../data/survival-modes';
import { getTargetsForMode, TARGET_CATALOG } from '../../data/targets';
import { gameStore, type AppStateSnapshot } from '../../state/game-store';
import { ModeBannerArtwork } from '../components/WeaponArtwork';

interface ModeSelectScreenProps {
  state: AppStateSnapshot;
}

export function ModeSelectScreen({ state }: ModeSelectScreenProps) {
  const rushRecord = state.save.survivalRecords?.survivalRush;
  const marathonRecord = state.save.survivalRecords?.endlessMarathon;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-display text-lg sm:text-xl font-extrabold text-slate-50">
          Choose Your World or Arcade Mode
        </h2>
        <p className="text-xs text-slate-400">
          2 campaign worlds (500 levels) · Survival Rush · Endless Marathon · Shared 6-weapon arsenal
        </p>
      </div>

      {/* Strictly 2 Primary Campaign World Cards */}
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

      {/* Two Arcade Modes: Survival Rush & Endless Marathon */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
        {/* Survival Rush */}
        <div className="bg-slate-950/75 border border-orange-500/35 rounded-xl overflow-hidden flex flex-col justify-between">
          <div>
            <div className="relative h-24 overflow-hidden">
              <ModeBannerArtwork modeId="survival-rush" className="w-full h-full" />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/92 via-slate-950/35 to-transparent" />
              <div className="absolute bottom-2 left-4 right-4 flex items-end justify-between gap-2">
                <div>
                  <p className="text-[11px] font-semibold text-orange-300">Timed Arcade Mode</p>
                  <h3 className="font-display text-lg font-extrabold text-white leading-tight">
                    {SURVIVAL_RUSH_CONFIG.displayName}
                  </h3>
                </div>
                <span className="font-mono text-xs font-bold text-orange-300">5:00 · Max 15 Esc</span>
              </div>
            </div>
            <div className="p-3.5 space-y-2.5">
              <p className="text-xs text-slate-300 leading-relaxed">
                {SURVIVAL_RUSH_CONFIG.description}
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-mono tabular-nums">
                <div className="bg-slate-900/80 border border-slate-800 rounded-lg px-2.5 py-1.5">
                  <span className="font-sans text-[10px] text-slate-400 block">Waves</span>
                  <span className="font-bold text-orange-300">10 (30s)</span>
                </div>
                <div className="bg-slate-900/80 border border-slate-800 rounded-lg px-2.5 py-1.5">
                  <span className="font-sans text-[10px] text-slate-400 block">Targets</span>
                  <span className="font-bold text-slate-100">{TARGET_CATALOG.length} Mixed</span>
                </div>
                <div className="bg-slate-900/80 border border-slate-800 rounded-lg px-2.5 py-1.5">
                  <span className="font-sans text-[10px] text-slate-400 block">Best Score</span>
                  <span className="font-bold text-amber-300">
                    {(rushRecord?.bestScore ?? 0) > 0
                      ? rushRecord!.bestScore.toLocaleString()
                      : '—'}
                  </span>
                </div>
                <div className="bg-slate-900/80 border border-slate-800 rounded-lg px-2.5 py-1.5">
                  <span className="font-sans text-[10px] text-slate-400 block">5:00 Clears</span>
                  <span className="font-bold text-emerald-400">
                    {rushRecord?.completions ?? 0}
                  </span>
                </div>
              </div>
            </div>
          </div>
          <div className="px-4 py-2.5 bg-slate-900/85 border-t border-slate-800 flex items-center justify-between gap-2">
            <span className="text-[11px] text-slate-400">Isolated Rush record · +500 Win Bonus</span>
            <button
              type="button"
              onClick={() => gameStore.launchSurvivalMode('survival-rush', false)}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-bold text-slate-950 bg-orange-400 hover:bg-orange-300 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>Play Survival Rush</span>
            </button>
          </div>
        </div>

        {/* Endless Marathon */}
        <div className="bg-slate-950/75 border border-violet-500/35 rounded-xl overflow-hidden flex flex-col justify-between">
          <div>
            <div className="relative h-24 overflow-hidden">
              <ModeBannerArtwork modeId="endless-marathon" className="w-full h-full" />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/92 via-slate-950/35 to-transparent" />
              <div className="absolute bottom-2 left-4 right-4 flex items-end justify-between gap-2">
                <div>
                  <p className="text-[11px] font-semibold text-violet-300">Endurance Arcade Mode</p>
                  <h3 className="font-display text-lg font-extrabold text-white leading-tight">
                    {ENDLESS_MARATHON_CONFIG.displayName}
                  </h3>
                </div>
                <span className="font-mono text-xs font-bold text-violet-300">Unlimited · Max 12 Esc</span>
              </div>
            </div>
            <div className="p-3.5 space-y-2.5">
              <p className="text-xs text-slate-300 leading-relaxed">
                {ENDLESS_MARATHON_CONFIG.description}
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-mono tabular-nums">
                <div className="bg-slate-900/80 border border-slate-800 rounded-lg px-2.5 py-1.5">
                  <span className="font-sans text-[10px] text-slate-400 block">Wave Ramp</span>
                  <span className="font-bold text-violet-300">45s / 20 Kills</span>
                </div>
                <div className="bg-slate-900/80 border border-slate-800 rounded-lg px-2.5 py-1.5">
                  <span className="font-sans text-[10px] text-slate-400 block">Targets</span>
                  <span className="font-bold text-slate-100">{TARGET_CATALOG.length} Mixed</span>
                </div>
                <div className="bg-slate-900/80 border border-slate-800 rounded-lg px-2.5 py-1.5">
                  <span className="font-sans text-[10px] text-slate-400 block">Best Score</span>
                  <span className="font-bold text-amber-300">
                    {(marathonRecord?.bestScore ?? 0) > 0
                      ? marathonRecord!.bestScore.toLocaleString()
                      : '—'}
                  </span>
                </div>
                <div className="bg-slate-900/80 border border-slate-800 rounded-lg px-2.5 py-1.5">
                  <span className="font-sans text-[10px] text-slate-400 block">Best Wave</span>
                  <span className="font-bold text-emerald-400">
                    {(marathonRecord?.bestWave ?? 0) > 0 ? `W${marathonRecord!.bestWave}` : '—'}
                  </span>
                </div>
              </div>
            </div>
          </div>
          <div className="px-4 py-2.5 bg-slate-900/85 border-t border-slate-800 flex items-center justify-between gap-2">
            <span className="text-[11px] text-slate-400">Isolated Marathon record · O(1) Memory</span>
            <button
              type="button"
              onClick={() => gameStore.launchSurvivalMode('endless-marathon', false)}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-bold text-white bg-violet-600 hover:bg-violet-500 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>Play Endless Marathon</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
