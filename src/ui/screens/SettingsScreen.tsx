import { useState } from 'react';
import { Maximize2, Trash2, Volume2, VolumeX } from 'lucide-react';
import { gameStore, type AppStateSnapshot } from '../../state/game-store';

interface SettingsScreenProps {
  state: AppStateSnapshot;
}

export function SettingsScreen({ state }: SettingsScreenProps) {
  const { settings } = state.save;
  const [confirmReset, setConfirmReset] = useState(false);

  const toggleFullscreen = () => {
    if (typeof document === 'undefined') return;
    try {
      if (!document.fullscreenElement) {
        void document.documentElement.requestFullscreen?.();
      } else {
        void document.exitFullscreen?.();
      }
    } catch {
      // Ignore fullscreen restriction inside embedded iframes
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8">
      <div className="mb-6">
        <h1 className="font-display text-3xl font-extrabold text-slate-50">Settings</h1>
        <p className="mt-1.5 text-sm text-slate-400">
          Audio, aiming assistance, performance quality, and local save controls. All changes save
          automatically.
        </p>
      </div>

      <div className="space-y-6">
        {/* Audio Section */}
        <section className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-5">
          <h2 className="font-display text-lg font-bold text-slate-100">Audio</h2>

          <div className="space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div className="flex-1">
                <label htmlFor="music-vol" className="text-sm font-medium text-slate-200">
                  Music Volume ({Math.round(settings.musicVolume * 100)}%)
                </label>
                <input
                  id="music-vol"
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={settings.musicVolume}
                  onChange={(e) => gameStore.updateSettings({ musicVolume: Number(e.target.value) })}
                  className="mt-2 w-full accent-amber-400"
                />
              </div>
              <button
                type="button"
                onClick={() => gameStore.updateSettings({ musicMuted: !settings.musicMuted })}
                className={`px-3.5 py-2 text-xs font-semibold rounded-lg border inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                  settings.musicMuted
                    ? 'bg-red-950/50 border-red-700 text-red-200'
                    : 'bg-slate-800 border-slate-700 text-slate-200'
                }`}
              >
                {settings.musicMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                {settings.musicMuted ? 'Muted' : 'Active'}
              </button>
            </div>

            <div className="flex items-center justify-between gap-4 pt-3 border-t border-slate-800">
              <div className="flex-1">
                <label htmlFor="sfx-vol" className="text-sm font-medium text-slate-200">
                  Sound Effects Volume ({Math.round(settings.sfxVolume * 100)}%)
                </label>
                <input
                  id="sfx-vol"
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={settings.sfxVolume}
                  onChange={(e) => gameStore.updateSettings({ sfxVolume: Number(e.target.value) })}
                  className="mt-2 w-full accent-amber-400"
                />
              </div>
              <button
                type="button"
                onClick={() => gameStore.updateSettings({ sfxMuted: !settings.sfxMuted })}
                className={`px-3.5 py-2 text-xs font-semibold rounded-lg border inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                  settings.sfxMuted
                    ? 'bg-red-950/50 border-red-700 text-red-200'
                    : 'bg-slate-800 border-slate-700 text-slate-200'
                }`}
              >
                {settings.sfxMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                {settings.sfxMuted ? 'Muted' : 'Active'}
              </button>
            </div>
          </div>
        </section>

        {/* Controls & Display */}
        <section className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-5">
          <h2 className="font-display text-lg font-bold text-slate-100">Controls & Display</h2>

          <div>
            <label htmlFor="aim-sens" className="text-sm font-medium text-slate-200">
              Aim Sensitivity ({settings.aimSensitivity.toFixed(1)}x)
            </label>
            <input
              id="aim-sens"
              type="range"
              min={0.5}
              max={2.0}
              step={0.1}
              value={settings.aimSensitivity}
              onChange={(e) => gameStore.updateSettings({ aimSensitivity: Number(e.target.value) })}
              className="mt-2 w-full accent-amber-400"
            />
          </div>

          <div className="flex items-center justify-between pt-3 border-t border-slate-800">
            <div>
              <p className="text-sm font-medium text-slate-200">Aim Guide Line</p>
              <p className="text-xs text-slate-400">
                Display a subtle dotted aiming line from the barrel toward the reticle.
              </p>
            </div>
            <button
              type="button"
              onClick={() => gameStore.updateSettings({ aimGuideEnabled: !settings.aimGuideEnabled })}
              className={`px-4 py-2 text-xs font-semibold rounded-lg cursor-pointer ${
                settings.aimGuideEnabled
                  ? 'bg-amber-400 text-slate-950'
                  : 'bg-slate-800 text-slate-300'
              }`}
            >
              {settings.aimGuideEnabled ? 'Enabled' : 'Disabled'}
            </button>
          </div>

          <div className="flex items-center justify-between pt-3 border-t border-slate-800">
            <div>
              <p className="text-sm font-medium text-slate-200">Mobile Drag Rail</p>
              <p className="text-xs text-slate-400">
                Allow dragging directly along the bottom rail track on touch screens.
              </p>
            </div>
            <button
              type="button"
              onClick={() => gameStore.updateSettings({ mobileDragRail: !settings.mobileDragRail })}
              className={`px-4 py-2 text-xs font-semibold rounded-lg cursor-pointer ${
                settings.mobileDragRail
                  ? 'bg-amber-400 text-slate-950'
                  : 'bg-slate-800 text-slate-300'
              }`}
            >
              {settings.mobileDragRail ? 'Enabled' : 'Disabled'}
            </button>
          </div>

          <div className="flex items-center justify-between pt-3 border-t border-slate-800">
            <div>
              <p className="text-sm font-medium text-slate-200">Visual Effects Quality</p>
              <p className="text-xs text-slate-400">
                Lower quality caps simultaneous impact rings and score popups on low-power devices.
              </p>
            </div>
            <div className="flex items-center gap-1 p-1 bg-slate-950 rounded-lg border border-slate-800">
              {(['low', 'medium', 'high'] as const).map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => gameStore.updateSettings({ quality: q })}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md capitalize cursor-pointer ${
                    settings.quality === q
                      ? 'bg-amber-400 text-slate-950'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {q}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between pt-3 border-t border-slate-800">
            <div>
              <p className="text-sm font-medium text-slate-200">Fullscreen Mode</p>
              <p className="text-xs text-slate-400">Toggle browser fullscreen where supported.</p>
            </div>
            <button
              type="button"
              onClick={toggleFullscreen}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-100 rounded-lg cursor-pointer"
            >
              <Maximize2 className="w-3.5 h-3.5" />
              Toggle Fullscreen
            </button>
          </div>
        </section>

        {/* Save Data Management */}
        <section className="bg-slate-900 border border-slate-800 rounded-xl p-6">
          <h2 className="font-display text-lg font-bold text-slate-100">Local Save Data</h2>
          <p className="mt-1 text-xs text-slate-400">
            Platform adapter status: {state.sdkState === 'ready' ? 'CrazyGames Ready' : 'Standalone Browser Mode'}.
            Progress is saved locally with automatic backup recovery.
          </p>

          <div className="mt-4">
            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-red-300 bg-red-950/40 border border-red-800/60 hover:bg-red-950/70 rounded-lg cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                Reset All Local Progress
              </button>
            ) : (
              <div className="flex flex-wrap items-center gap-3 p-3.5 rounded-lg bg-red-950/40 border border-red-800/60">
                <span className="text-xs text-red-200">
                  Erase all completed levels, weapon unlocks, stats, and achievements?
                </span>
                <button
                  type="button"
                  onClick={() => {
                    gameStore.resetProgress();
                    setConfirmReset(false);
                  }}
                  className="px-3.5 py-1.5 text-xs font-bold bg-red-600 hover:bg-red-500 text-white rounded-md cursor-pointer"
                >
                  Confirm Reset
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="px-3.5 py-1.5 text-xs font-medium bg-slate-800 text-slate-200 rounded-md cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
