import { useEffect, type ReactNode } from 'react';
import { X } from 'lucide-react';
import type { ScreenId } from '../../config/types';
import { gameStore, type AppStateSnapshot } from '../../state/game-store';

interface OverlayModalProps {
  state: AppStateSnapshot;
  children: ReactNode;
}

const MODAL_TABS: Array<{ id: ScreenId; label: string }> = [
  { id: 'modes', label: 'Modes' },
  { id: 'levels', label: 'Levels' },
  { id: 'weapons', label: 'Weapons' },
  { id: 'statistics', label: 'Scores' },
  { id: 'achievements', label: 'Awards' },
  { id: 'settings', label: 'Settings' },
  { id: 'help', label: 'Help' },
];

export function OverlayModal({ state, children }: OverlayModalProps) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        gameStore.closeModal();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Game menu overlay"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          gameStore.closeModal();
        }
      }}
      className="absolute inset-0 z-40 bg-slate-950/76 flex items-center justify-center p-2 sm:p-4"
    >
      <div className="w-full max-w-5xl max-h-[90dvh] sm:max-h-[86dvh] bg-slate-900/96 border border-slate-700/90 rounded-xl shadow-2xl flex flex-col overflow-hidden">
        {/* Compact Single-Row Tab & Close Header */}
        <div className="shrink-0 px-3 sm:px-5 py-2.5 bg-slate-950/80 border-b border-slate-800 flex items-center justify-between gap-2">
          <nav
            aria-label="Overlay sections"
            className="flex items-center gap-1 sm:gap-2 overflow-x-auto no-scrollbar"
          >
            {MODAL_TABS.map((tab) => {
              const active = state.screen === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => gameStore.navigate(tab.id)}
                  className={`px-2.5 sm:px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-amber-400 text-slate-950'
                      : 'text-slate-300 hover:text-white hover:bg-slate-800/80'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={() => gameStore.closeModal()}
            aria-label="Close overlay"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
            <span className="hidden sm:inline">Close</span>
          </button>
        </div>

        {/* Bounded Modal Content (Outer Screen Never Scrolls) */}
        <div className="flex-1 min-h-0 overflow-y-auto bfs-scroll p-3.5 sm:p-5">{children}</div>
      </div>
    </div>
  );
}
