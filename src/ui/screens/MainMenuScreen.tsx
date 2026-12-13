import { ArrowRight, BookOpen, Crosshair, ShieldCheck, Trophy } from 'lucide-react';
import { MODES } from '../../data/modes';
import { WEAPON_MAP } from '../../data/weapons';
import { gameStore, type AppStateSnapshot } from '../../state/game-store';

interface MainMenuScreenProps {
  state: AppStateSnapshot;
}

export function MainMenuScreen({ state }: MainMenuScreenProps) {
  const totalCompletedLevels = Object.values(state.save.modes).reduce(
    (sum, m) => sum + Object.keys(m.completedLevels).length,
    0
  );
  const unlockedAchCount = Object.values(state.save.achievements).filter((a) => a.unlocked).length;
  const activeWeapon = WEAPON_MAP[state.save.selectedWeapon];
  const nextLevelForSelected = state.save.modes[state.selectedMode].highestUnlockedLevel;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
      {state.saveWarning && (
        <div
          role="alert"
          className="mb-6 px-4 py-3 rounded-lg bg-amber-950/40 border border-amber-700/50 text-sm text-amber-200 flex flex-wrap items-center justify-between gap-3"
        >
          <span>{state.saveWarning}</span>
          {state.corruptPlatformSaveDetected && (
            <button
              type="button"
              onClick={() => gameStore.navigate('settings')}
              className="px-3 py-1.5 text-xs font-bold bg-amber-400 hover:bg-amber-300 text-slate-950 rounded-md cursor-pointer whitespace-nowrap"
            >
              Open Save Recovery
            </button>
          )}
        </div>
      )}

      {/* Hero Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-7 flex flex-col justify-between">
          <div>
            <p className="text-sm font-medium text-amber-400">
              Precision Arcade Shooter · Five Campaigns · 500 Configurable Levels
            </p>
            <h1 className="mt-3 font-display text-4xl sm:text-5xl font-extrabold tracking-tight text-slate-50 leading-tight text-balance">
              Master the Rail. Aim Above the Horizon. Make Every Shot Count.
            </h1>
            <p className="mt-4 text-base text-slate-300 leading-relaxed max-w-2xl">
              Slide horizontally along a fixed bottom rail, rotate your barrel freely across the
              upper 180-degree firing arc, and tag waves arriving from every direction. One trigger
              input fires exactly one projectile—rewarding timing, ammo discipline, and tactical
              grenade placement.
            </p>
          </div>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => gameStore.launchLevel(state.selectedMode, nextLevelForSelected)}
              className="inline-flex items-center gap-2 px-6 py-3.5 text-base font-bold text-slate-950 bg-amber-400 hover:bg-amber-300 active:scale-[0.98] rounded-lg transition-all cursor-pointer whitespace-nowrap"
            >
              <span>
                Play {MODES.find((m) => m.modeId === state.selectedMode)?.displayName} · Level{' '}
                {nextLevelForSelected}
              </span>
              <ArrowRight className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => gameStore.navigate('modes')}
              className="inline-flex items-center gap-2 px-5 py-3.5 text-sm font-semibold text-slate-100 bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              Choose Mode
            </button>

            <button
              type="button"
              onClick={() => gameStore.navigate('help')}
              className="inline-flex items-center gap-2 px-4 py-3.5 text-sm font-medium text-slate-300 hover:text-white transition-colors cursor-pointer whitespace-nowrap"
            >
              <BookOpen className="w-4 h-4" />
              How to Play
            </button>
          </div>
        </div>

        {/* Visual Firing Arc Schematic Panel */}
        <div className="lg:col-span-5 bg-slate-900 border border-slate-800 rounded-xl p-6 flex flex-col justify-between">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-100">
              Active Loadout & Firing Arc
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              Equipped: {activeWeapon.displayName} · Mag {activeWeapon.magazineCapacity} · Speed{' '}
              {activeWeapon.projectileSpeed}
            </p>
          </div>

          {/* Interactive-style clean SVG arena diagram */}
          <div className="my-5 rounded-lg bg-[#0F1E33] border border-slate-800 overflow-hidden">
            <svg viewBox="0 0 420 220" className="w-full h-44 block" role="img" aria-label="Upper 180-degree firing arc and bottom rail diagram">
              <defs>
                <linearGradient id="bfsSky" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#173254" />
                  <stop offset="100%" stopColor="#2A5476" />
                </linearGradient>
              </defs>
              <rect x="0" y="0" width="420" height="178" fill="url(#bfsSky)" />
              <rect x="0" y="178" width="420" height="42" fill="#1E293B" />
              {/* Upper 180 arc fan */}
              <path
                d="M 70 170 A 140 140 0 0 1 350 170 Z"
                fill="rgba(245, 158, 11, 0.11)"
                stroke="rgba(245, 158, 11, 0.45)"
                strokeWidth="1.5"
                strokeDasharray="5 4"
              />
              {/* Horizontal plane */}
              <line x1="20" y1="170" x2="400" y2="170" stroke="rgba(248, 250, 252, 0.35)" strokeWidth="1.5" strokeDasharray="4 4" />
              {/* Targets */}
              <circle cx="122" cy="76" r="14" fill="#F97316" stroke="#0F172A" strokeWidth="2.5" />
              <circle cx="298" cy="64" r="16" fill="#10B981" stroke="#0F172A" strokeWidth="2.5" />
              <circle cx="215" cy="96" r="12" fill="#EF4444" stroke="#0F172A" strokeWidth="2.5" />
              {/* Dotted aim vector */}
              <line x1="210" y1="170" x2="298" y2="64" stroke="#F59E0B" strokeWidth="2" strokeDasharray="4 4" />
              {/* Bottom bounded rail */}
              <rect x="36" y="180" width="348" height="10" rx="5" fill="#0F172A" stroke="#64748B" strokeWidth="1.5" />
              <rect x="34" y="176" width="8" height="18" rx="2" fill="#F59E0B" />
              <rect x="378" y="176" width="8" height="18" rx="2" fill="#F59E0B" />
              {/* Gun carriage & rotating barrel */}
              <line x1="210" y1="170" x2="236" y2="138" stroke="#E2E8F0" strokeWidth="6" strokeLinecap="round" />
              <rect x="184" y="174" width="52" height="16" rx="5" fill="#334155" stroke="#94A3B8" strokeWidth="2" />
              <circle cx="210" cy="170" r="10" fill="#0F172A" stroke="#F59E0B" strokeWidth="2.5" />
              {/* Labels */}
              <text x="210" y="34" textAnchor="middle" fill="#FDE68A" fontSize="11" fontWeight="600">
                UPPER 180° FIRING ARC
              </text>
              <text x="210" y="210" textAnchor="middle" fill="#94A3B8" fontSize="10">
                FIXED BOTTOM RAIL (A / D OR ARROWS)
              </text>
            </svg>
          </div>

          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Single-projectile rule enforced</span>
            <button
              type="button"
              onClick={() => gameStore.navigate('weapons')}
              className="text-amber-400 hover:text-amber-300 font-semibold cursor-pointer"
            >
              Change Weapon
            </button>
          </div>
        </div>
      </div>

      {/* 4-Column Summary Strip below hero */}
      <div className="mt-8 grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <p className="text-xs text-slate-400">Campaign Progress</p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-slate-50">
            {totalCompletedLevels} <span className="text-sm font-normal text-slate-500">/ 500</span>
          </p>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <p className="text-xs text-slate-400">Weapons Unlocked</p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-slate-50">
            {state.save.unlockedWeapons.length}{' '}
            <span className="text-sm font-normal text-slate-500">/ 5</span>
          </p>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <p className="text-xs text-slate-400">Personal Best Accuracy</p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-slate-50">
            {state.save.lifetimeStats.bestAccuracy.toFixed(1)}%
          </p>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <p className="text-xs text-slate-400">Achievements</p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-slate-50">
            {unlockedAchCount} <span className="text-sm font-normal text-slate-500">/ 8</span>
          </p>
        </div>
      </div>

      {/* Five Mode Quick Cards */}
      <section className="mt-10">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-display text-xl font-bold text-slate-100">Five Game Modes</h2>
          <button
            type="button"
            onClick={() => gameStore.navigate('modes')}
            className="text-sm font-medium text-amber-400 hover:text-amber-300 cursor-pointer"
          >
            View all details
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {MODES.map((mode) => {
            const rec = state.save.modes[mode.modeId];
            const completed = Object.keys(rec.completedLevels).length;
            return (
              <button
                key={mode.modeId}
                type="button"
                onClick={() => gameStore.selectMode(mode.modeId)}
                className="group text-left bg-slate-900 border border-slate-800 hover:border-slate-600 rounded-xl overflow-hidden transition-all cursor-pointer flex flex-col"
              >
                <div
                  className="h-16 w-full px-4 flex items-end pb-2.5"
                  style={{
                    background: `linear-gradient(135deg, ${mode.theme.skyTop}, ${mode.theme.skyBottom})`,
                  }}
                >
                  <span className="font-display text-lg font-bold text-white drop-shadow">
                    {mode.displayName}
                  </span>
                </div>
                <div className="p-4 flex-1 flex flex-col justify-between">
                  <p className="text-xs text-slate-400 leading-relaxed">{mode.subtitle}</p>
                  <div className="mt-4 pt-3 border-t border-slate-800 flex items-center justify-between text-xs">
                    <span className="font-mono tabular-nums text-slate-300">
                      {completed}/100
                    </span>
                    <span className="text-amber-400 group-hover:translate-x-0.5 transition-transform font-semibold">
                      Levels →
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Quiet Footer Info */}
      <footer className="mt-12 pt-6 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500">
        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <Crosshair className="w-3.5 h-3.5 text-slate-400" />
            1 Input = 1 Projectile
          </span>
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-slate-400" />
            Local Personal Records · Zero Monetization
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Trophy className="w-3.5 h-3.5 text-slate-400" />
            Standalone & CrazyGames Ready
          </span>
        </div>
        <span>BlinkFireShot · Provisional Build v1.0.0</span>
      </footer>
    </div>
  );
}
