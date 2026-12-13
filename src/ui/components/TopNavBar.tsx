import type { AppStateSnapshot } from '../../state/game-store';
import { gameStore } from '../../state/game-store';
import type { ScreenId } from '../../config/types';

interface TopNavBarProps {
  state: AppStateSnapshot;
}

const NAV_ITEMS: Array<{ id: ScreenId; label: string }> = [
  { id: 'modes', label: 'Modes' },
  { id: 'weapons', label: 'Weapons' },
  { id: 'statistics', label: 'Statistics' },
  { id: 'achievements', label: 'Achievements' },
  { id: 'settings', label: 'Settings' },
];

export function TopNavBar({ state }: TopNavBarProps) {
  const handleQuickPlay = () => {
    const unlocked = state.save.modes[state.selectedMode].highestUnlockedLevel;
    gameStore.launchLevel(state.selectedMode, unlocked);
  };

  return (
    <header className="w-full border-b border-slate-800/90 bg-[#0B1220]/95 backdrop-blur-sm shrink-0">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4 sm:gap-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => gameStore.navigate('menu')}
          className="font-display text-xl font-extrabold tracking-tight text-slate-50 hover:text-amber-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-400 focus-visible:outline-offset-4 rounded"
        >
          BlinkFireShot
        </button>

        {/* Zone 2: Clean single-line navigation links */}
        <nav
          aria-label="Main navigation"
          className="hidden md:flex items-center gap-6 text-sm font-medium"
        >
          {NAV_ITEMS.map((item) => {
            const active =
              state.screen === item.id ||
              (item.id === 'modes' && state.screen === 'levels');
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => gameStore.navigate(item.id)}
                className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                  active
                    ? 'text-amber-400 border-amber-400'
                    : 'text-slate-300 border-transparent hover:text-white hover:border-slate-600'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single Primary Action */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={handleQuickPlay}
            className="px-4 py-2 text-sm font-semibold text-slate-950 bg-amber-400 hover:bg-amber-300 active:scale-[0.98] rounded-lg transition-all whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-300 focus-visible:outline-offset-2"
          >
            Play Now
          </button>
        </div>
      </div>

      {/* Compact mobile nav bar */}
      <nav
        aria-label="Mobile navigation"
        className="flex md:hidden items-center justify-between px-3 pb-2.5 gap-1 overflow-x-auto"
      >
        {NAV_ITEMS.map((item) => {
          const active =
            state.screen === item.id ||
            (item.id === 'modes' && state.screen === 'levels');
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => gameStore.navigate(item.id)}
              className={`px-2.5 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 ${
                active ? 'bg-slate-800 text-amber-400' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>
    </header>
  );
}
