import type { AppStateSnapshot } from '../../state/game-store';
import { gameStore } from '../../state/game-store';

interface LoadingScreenProps {
  state: AppStateSnapshot;
}

export function LoadingScreen({ state }: LoadingScreenProps) {
  const hasErrors = state.configErrors.length > 0;

  return (
    <div className="min-h-full w-full flex items-center justify-center p-6 bg-[#0B1220]">
      <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-xl p-8 text-center">
        <h1 className="font-display text-3xl font-extrabold tracking-tight text-slate-50">
          BlinkFireShot
        </h1>
        <p className="mt-2 text-sm text-slate-400">{state.loadingLabel}</p>

        {!hasErrors ? (
          <div className="mt-6">
            <div className="w-full h-2.5 bg-slate-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-amber-400 transition-all duration-200"
                style={{ width: `${state.loadingProgress}%` }}
              />
            </div>
            <p className="mt-2 text-xs font-mono tabular-nums text-slate-400">
              {state.loadingProgress}%
            </p>
          </div>
        ) : (
          <div className="mt-6 text-left bg-red-950/40 border border-red-800/60 rounded-lg p-4">
            <p className="text-sm font-semibold text-red-300">Configuration Validation Failed</p>
            <ul className="mt-2 space-y-1 text-xs text-red-200/90 list-disc pl-4">
              {state.configErrors.slice(0, 5).map((err, i) => (
                <li key={i}>{err}</li>
              ))}
            </ul>
            <button
              type="button"
              onClick={() => gameStore.navigate('menu')}
              className="mt-4 w-full py-2.5 px-4 text-sm font-semibold bg-slate-800 hover:bg-slate-700 text-slate-100 rounded-lg cursor-pointer"
            >
              Continue to Recovery Menu
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
