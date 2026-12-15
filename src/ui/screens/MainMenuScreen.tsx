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
import { MODES, MODE_MAP } from '../../data/modes';
import { WEAPON_MAP } from '../../data/weapons';
import { gameStore, type AppStateSnapshot } from '../../state/game-store';

interface MainMenuScreenProps {
  state: AppStateSnapshot;
}

export function MainMenuScreen({ state }: MainMenuScreenProps) {
  const activeMode = MODE_MAP[state.selectedMode];
  const modeRec = state.save.modes[state.selectedMode];
  const nextLevelNum = modeRec.highestUnlockedLevel;
  const levelDef = getLevelDefinition(state.selectedMode, nextLevelNum);
  const savedLevelBest = modeRec.completedLevels[nextLevelNum]?.bestScore ?? 0;

  const totalCompletedLevels = Object.values(state.save.modes).reduce(
    (sum, m) => sum + Object.keys(m.completedLevels).length,
    0
  );
  const activeWeapon = WEAPON_MAP[state.save.selectedWeapon];

  return (
    <div className="absolute inset-0 z-30 bg-slate-950/55 flex items-center justify-center p-2 sm:p-4 overflow-hidden">
      <div className="w-full max-w-2xl bg-slate-900/94 border border-slate-700/85 rounded-xl p-3.5 sm:p-5 shadow-2xl flex flex-col gap-2.5 sm:gap-3.5 max-h-[95dvh] overflow-y-auto bfs-scroll">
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

        {/* Header: Brand Wordmark + Unboxed Score & Progress Line */}
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <div>
            <h1 className="font-display text-xl sm:text-2xl font-extrabold tracking-tight text-slate-50 leading-none">
              BlinkFireShot
            </h1>
            <p className="mt-1 text-xs text-slate-400">
              {activeMode.displayName} · Level {nextLevelNum} · {activeWeapon.displayName}
            </p>
          </div>

          <div className="flex items-center gap-2.5 font-mono tabular-nums text-xs text-slate-300">
            <span>
              <span className="font-sans text-slate-400 mr-1">Total</span>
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
              <span className="font-sans text-slate-400 mr-1">Best Acc</span>
              <strong className="text-slate-50">
                {state.save.lifetimeStats.bestAccuracy.toFixed(0)}%
              </strong>
            </span>
          </div>
        </div>

        {/* Live-Preview 5-Mode Selector Strip (Untruncated on Mobile & 5-Col on sm+) */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-xs font-medium text-slate-400">Select Campaign Mode</span>
            <span className="text-xs text-slate-400 font-mono tabular-nums">
              {Object.keys(modeRec.completedLevels).length}/100 cleared
            </span>
          </div>
          <div className="flex flex-wrap sm:grid sm:grid-cols-5 gap-1.5">
            {MODES.map((mode) => {
              const selected = mode.modeId === state.selectedMode;
              return (
                <button
                  key={mode.modeId}
                  type="button"
                  onClick={() => gameStore.previewMode(mode.modeId)}
                  className={`flex-1 min-w-[30%] sm:min-w-0 px-2.5 py-1.5 sm:py-2 rounded-lg text-center text-xs font-semibold transition-all cursor-pointer border whitespace-nowrap ${
                    selected
                      ? 'bg-amber-400 text-slate-950 border-amber-300 shadow-sm'
                      : 'bg-slate-950/65 text-slate-200 border-slate-800 hover:border-slate-600 hover:text-white'
                  }`}
                >
                  {mode.displayName}
                </button>
              );
            })}
          </div>
        </div>

        {/* Compact Pre-Play Level Objective & Score Summary Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3 py-2 px-3 rounded-lg bg-slate-950/65 border border-slate-800/90 text-xs">
          <div>
            <span className="text-slate-400 block">Objective</span>
            <span className="font-mono font-bold tabular-nums text-emerald-400">
              Tag {levelDef.objectives.requiredHits}
            </span>
          </div>
          <div>
            <span className="text-slate-400 block">Limits</span>
            <span className="font-mono font-semibold tabular-nums text-slate-100">
              {levelDef.objectives.maxEscapes} Esc · {levelDef.objectives.timeLimitSec}s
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
            <span className="font-mono font-bold tabular-nums text-amber-300">
              {savedLevelBest > 0 ? savedLevelBest.toLocaleString() : '—'}
            </span>
          </div>
        </div>

        {/* Primary Play CTA + Compact Rules Reminder (Single Horizontal Row on sm+) */}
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
              Play {activeMode.displayName} · L{nextLevelNum}
            </span>
          </button>
        </div>

        {/* Clean Wrapping / Single-Row Compact Modal Navigation Strip (Zero Clipping) */}
        <div className="pt-2 border-t border-slate-800/90 flex flex-wrap items-center justify-center sm:justify-between gap-1">
          {[
            { id: 'modes' as const, label: 'Modes', icon: SlidersHorizontal },
            { id: 'levels' as const, label: 'Levels', icon: Layers },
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
