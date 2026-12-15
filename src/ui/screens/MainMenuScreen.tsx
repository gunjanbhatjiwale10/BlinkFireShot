import {
  Award,
  BarChart3,
  Crosshair,
  HelpCircle,
  Layers,
  Play,
  Settings,
  SlidersHorizontal,
} from 'lucide-react';
import { getLevelDefinition } from '../../data/levels';
import { getChapterForLevel, MODES, MODE_MAP } from '../../data/modes';
import { WEAPON_MAP } from '../../data/weapons';
import { gameStore, type AppStateSnapshot } from '../../state/game-store';
import { ModeBannerArtwork } from '../components/WeaponArtwork';

interface MainMenuScreenProps {
  state: AppStateSnapshot;
}

export function MainMenuScreen({ state }: MainMenuScreenProps) {
  const activeMode = MODE_MAP[state.selectedMode];
  const modeRec = state.save.modes[state.selectedMode];
  const nextLevelNum = modeRec.highestUnlockedLevel;
  const activeChapter = getChapterForLevel(state.selectedMode, nextLevelNum);
  const levelDef = getLevelDefinition(state.selectedMode, nextLevelNum);
  const savedLevelBest = modeRec.completedLevels[nextLevelNum]?.bestScore ?? 0;

  const totalCompletedLevels = Object.values(state.save.modes).reduce(
    (sum, m) => sum + Object.keys(m.completedLevels).length,
    0
  );
  const activeWeapon = WEAPON_MAP[state.save.selectedWeapon];

  return (
    <div className="absolute inset-0 z-30 bg-slate-950/55 flex items-center justify-center p-2 sm:p-4 overflow-hidden">
      <div className="w-full max-w-2xl bg-slate-900/95 border border-slate-700/85 rounded-xl p-3.5 sm:p-5 shadow-2xl flex flex-col gap-2.5 sm:gap-3.5 max-h-[95dvh] overflow-y-auto bfs-scroll">
        {/* Save Warning Banner (only shown if storage warning exists) */}
        {state.saveWarning && (
          <div
            role="alert"
            className="px-3 py-1.5 rounded-lg bg-amber-950/60 border border-amber-700/60 text-xs text-amber-200 flex flex-wrap items-center justify-between gap-2"
          >
            <span className="leading-snug">{state.saveWarning}</span>
            {state.corruptPlatformSaveDetected && (
              <button
                type="button"
                onClick={() => gameStore.navigate('settings')}
                className="px-2.5 py-1 text-xs font-bold bg-amber-400 hover:bg-amber-300 text-slate-950 rounded-md cursor-pointer whitespace-nowrap shrink-0"
              >
                Save Recovery
              </button>
            )}
          </div>
        )}

        {/* Header: Brand Wordmark + Score & Progress Line */}
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <div>
            <h1 className="font-display text-xl sm:text-2xl font-extrabold tracking-tight text-slate-50 leading-none">
              BlinkFireShot
            </h1>
            <p className="mt-1 text-xs text-slate-400">
              {activeMode.displayName} · Ch {activeChapter.chapterNumber}: {activeChapter.displayName}{' '}
              · {activeWeapon.displayName}
            </p>
          </div>

          <div className="flex items-center gap-2.5 font-mono tabular-nums text-xs text-slate-300">
            <span>
              <span className="font-sans text-slate-400 mr-1">Score</span>
              <strong className="text-slate-50">
                {state.save.lifetimeStats.totalScore.toLocaleString()}
              </strong>
            </span>
            <span className="text-slate-600" aria-hidden="true">
              ·
            </span>
            <span>
              <span className="font-sans text-slate-400 mr-1">Cleared</span>
              <strong className="text-slate-50">{totalCompletedLevels}/500</strong>
            </span>
            <span className="hidden sm:inline text-slate-600" aria-hidden="true">
              ·
            </span>
            <span className="hidden sm:inline">
              <span className="font-sans text-slate-400 mr-1">Arsenal</span>
              <strong className="text-amber-300">{state.save.unlockedWeapons.length}/6</strong>
            </span>
          </div>
        </div>

        {/* Two Primary World Cards Only (Animal Kingdom & Fruit & Veggie World) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {MODES.map((mode) => {
            const selected = mode.modeId === state.selectedMode;
            const rec = state.save.modes[mode.modeId];
            const cleared = Object.keys(rec.completedLevels).length;
            const currentChapter = getChapterForLevel(mode.modeId, rec.highestUnlockedLevel);

            return (
              <button
                key={mode.modeId}
                type="button"
                onClick={() => gameStore.previewMode(mode.modeId)}
                className={`group text-left rounded-xl overflow-hidden border transition-all cursor-pointer flex flex-col ${
                  selected
                    ? 'border-amber-400 ring-2 ring-amber-400/35 bg-slate-950/85'
                    : 'border-slate-700/80 hover:border-slate-500 bg-slate-950/65'
                }`}
              >
                <div className="relative h-20 sm:h-22 w-full overflow-hidden">
                  <ModeBannerArtwork modeId={mode.modeId} className="w-full h-full" />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/25 to-transparent" />
                  <div className="absolute bottom-2 left-3 right-3 flex items-end justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-display text-base font-extrabold text-white leading-tight truncate">
                        {mode.displayName}
                      </p>
                      <p className="text-[11px] text-slate-200/90 truncate">
                        Ch {currentChapter.chapterNumber}: {currentChapter.displayName}
                      </p>
                    </div>
                    <span className="font-mono text-xs font-bold tabular-nums text-amber-300 shrink-0">
                      {cleared}/250
                    </span>
                  </div>
                </div>
                <div className="px-3 py-1.5 flex items-center justify-between text-[11px] text-slate-300">
                  <span>5 Chapters · 50 Levels Each</span>
                  <span className={selected ? 'text-amber-300 font-semibold' : 'text-slate-400'}>
                    {selected ? 'Selected' : 'Select'}
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Compact Pre-Play Level Objective & Score Summary Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3 py-2 px-3 rounded-lg bg-slate-950/65 border border-slate-800/90 text-xs">
          <div>
            <span className="text-slate-400 block">Stage</span>
            <span className="font-mono font-bold tabular-nums text-amber-300">
              Ch {levelDef.chapterNumber} · L{levelDef.chapterLevelNumber}/50
            </span>
          </div>
          <div>
            <span className="text-slate-400 block">Objective</span>
            <span className="font-mono font-bold tabular-nums text-emerald-400">
              Tag {levelDef.objectives.requiredHits} · {levelDef.objectives.timeLimitSec}s
            </span>
          </div>
          <div>
            <span className="text-slate-400 block">Loadout</span>
            <span className="font-mono font-semibold tabular-nums text-slate-200">
              {levelDef.playerResources.ammoTotal} Ammo · {levelDef.playerResources.startingGrenades}G
            </span>
          </div>
          <div>
            <span className="text-slate-400 block">Level Best</span>
            <span className="font-mono font-bold tabular-nums text-slate-100">
              {savedLevelBest > 0 ? savedLevelBest.toLocaleString() : '—'}
            </span>
          </div>
        </div>

        {/* Primary Play CTA + Compact Rules Reminder */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <p className="text-[11px] sm:text-xs text-slate-400 leading-snug">
            Slide on bottom rail (<strong className="text-slate-200">A/D</strong> or pads), aim in
            upper 180° arc, <strong className="text-slate-200">1 shot per input</strong>.
          </p>

          <button
            type="button"
            onClick={() => gameStore.playFromMenu(state.selectedMode, nextLevelNum)}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2 text-sm font-bold text-slate-950 bg-amber-400 hover:bg-amber-300 active:scale-[0.98] rounded-lg transition-all cursor-pointer whitespace-nowrap shrink-0"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>
              {Object.keys(modeRec.completedLevels).length > 0 ? 'Continue' : 'Play'}{' '}
              {activeMode.displayName} · L{nextLevelNum}
            </span>
          </button>
        </div>

        {/* Clean Single-Row Modal Navigation Strip */}
        <div className="pt-2 border-t border-slate-800/90 flex flex-wrap items-center justify-center sm:justify-between gap-1">
          {[
            { id: 'modes' as const, label: 'Worlds', icon: SlidersHorizontal },
            { id: 'levels' as const, label: 'Chapters', icon: Layers },
            { id: 'weapons' as const, label: 'Weapons', icon: Crosshair },
            { id: 'statistics' as const, label: 'Scores', icon: BarChart3 },
            { id: 'achievements' as const, label: 'Awards', icon: Award },
            { id: 'settings' as const, label: 'Settings', icon: Settings },
            { id: 'help' as const, label: 'Help', icon: HelpCircle },
          ].map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => gameStore.navigate(id)}
              className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-slate-300 hover:text-amber-300 hover:bg-slate-800/70 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Icon className="w-3.5 h-3.5 text-slate-400" />
              <span>{label}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
