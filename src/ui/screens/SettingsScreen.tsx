import { useState } from 'react';
import { Trash2, Volume2, VolumeX } from 'lucide-react';
import { gameStore, type AppStateSnapshot } from '../../state/game-store';

interface SettingsScreenProps {
  state: AppStateSnapshot;
}

const STORAGE_STATUS_LABELS: Record<AppStateSnapshot['saveStorageStatus'], string> = {
  'standalone-local': 'Local Browser Storage (Standalone)',
  'standalone-memory-only': 'Session Memory Only (Browser storage unavailable)',
  'crazygames-local-api-accepted':
    'CrazyGames Data Module (Accepted by Local API; account sync handled asynchronously by CrazyGames)',
  'crazygames-migrated-local-api':
    'CrazyGames Data Module (Migrated from Legacy Local Save; accepted by Local API)',
  'crazygames-corrupt-protected':
    'CrazyGames Save Protected (Damaged platform record preserved untouched — session memory only)',
  'crazygames-error-memory-only': 'Session Memory Only (CrazyGames Data Module Error — Not Saved)',
};

const SYNC_STATUS_LABELS: Record<AppStateSnapshot['platformSyncStatus'], string> = {
  'not-applicable': 'Standalone browser persistence',
  'accepted-local-api': 'Saved to Data Module local API (cloud account sync status unknown client-side)',
  'account-sync-verified': 'Synchronized to CrazyGames account',
  'save-failed': 'Save operation failed',
  'sync-status-unknown': 'Synchronization status unknown',
};

export function SettingsScreen({ state }: SettingsScreenProps) {
  const { settings } = state.save;
  const [confirmReset, setConfirmReset] = useState(false);
  const [isResetting, setIsResetting] = useState(false);
  const [isRecovering, setIsRecovering] = useState(false);
  const [resetFeedback, setResetFeedback] = useState<{ ok: boolean; message: string } | null>(null);

  const handleConfirmReset = async () => {
    setIsResetting(true);
    setResetFeedback(null);
    const res = await gameStore.resetProgress();
    setIsResetting(false);
    setConfirmReset(false);
    if (res.success) {
      setResetFeedback({
        ok: true,
        message:
          res.mode === 'crazygames'
            ? 'All progress has been reset and accepted by the CrazyGames Data Module local API.'
            : 'All progress has been reset and saved to browser storage.',
      });
    } else {
      setResetFeedback({
        ok: false,
        message: res.warning ?? 'Progress reset could not be persisted.',
      });
    }
  };

  const handleCorruptRecovery = async (action: 'retry-read' | 'start-fresh') => {
    setIsRecovering(true);
    setResetFeedback(null);
    const outcome = await gameStore.recoverCorruptPlatformSave(action);
    setIsRecovering(false);
    if (!outcome.corruptPlatformSaveDetected && outcome.platformApiAccepted) {
      setResetFeedback({
        ok: true,
        message:
          action === 'retry-read'
            ? 'Platform save read succeeded and valid progress was restored.'
            : 'Fresh validated save written to the CrazyGames Data Module local API.',
      });
    } else {
      setResetFeedback({
        ok: false,
        message: outcome.warning ?? 'Corrupt save recovery could not be completed.',
      });
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8">
      <div className="mb-6">
        <h1 className="font-display text-3xl font-extrabold text-slate-50">Settings</h1>
        <p className="mt-1.5 text-sm text-slate-400">
          Audio, aiming assistance, performance quality, and save management. Changes save
          automatically.
        </p>
      </div>

      <div className="space-y-6">
        {/* Audio Section */}
        <section className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-lg font-bold text-slate-100">Audio</h2>
            {state.platformMuteAudio && (
              <span className="text-xs font-semibold text-amber-300">
                Muted by CrazyGames platform setting (cannot unmute here while platform mute is active)
              </span>
            )}
          </div>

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
                disabled={state.platformMuteAudio}
                onClick={() => gameStore.updateSettings({ musicMuted: !settings.musicMuted })}
                className={`px-3.5 py-2 text-xs font-semibold rounded-lg border inline-flex items-center gap-1.5 whitespace-nowrap ${
                  state.platformMuteAudio
                    ? 'bg-red-950/50 border-red-700 text-red-200 opacity-75 cursor-not-allowed'
                    : settings.musicMuted
                    ? 'bg-red-950/50 border-red-700 text-red-200 cursor-pointer'
                    : 'bg-slate-800 border-slate-700 text-slate-200 cursor-pointer'
                }`}
              >
                {settings.musicMuted || state.platformMuteAudio ? (
                  <VolumeX className="w-4 h-4" />
                ) : (
                  <Volume2 className="w-4 h-4" />
                )}
                {state.platformMuteAudio
                  ? 'Platform Muted'
                  : settings.musicMuted
                  ? 'Muted'
                  : 'Active'}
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
                disabled={state.platformMuteAudio}
                onClick={() => gameStore.updateSettings({ sfxMuted: !settings.sfxMuted })}
                className={`px-3.5 py-2 text-xs font-semibold rounded-lg border inline-flex items-center gap-1.5 whitespace-nowrap ${
                  state.platformMuteAudio
                    ? 'bg-red-950/50 border-red-700 text-red-200 opacity-75 cursor-not-allowed'
                    : settings.sfxMuted
                    ? 'bg-red-950/50 border-red-700 text-red-200 cursor-pointer'
                    : 'bg-slate-800 border-slate-700 text-slate-200 cursor-pointer'
                }`}
              >
                {settings.sfxMuted || state.platformMuteAudio ? (
                  <VolumeX className="w-4 h-4" />
                ) : (
                  <Volume2 className="w-4 h-4" />
                )}
                {state.platformMuteAudio
                  ? 'Platform Muted'
                  : settings.sfxMuted
                  ? 'Muted'
                  : 'Active'}
              </button>
            </div>
          </div>
        </section>

        {/* Controls & Display (No custom fullscreen control per CrazyGames guidelines) */}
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
        </section>

        {/* Save Data Management */}
        <section className="bg-slate-900 border border-slate-800 rounded-xl p-6">
          <h2 className="font-display text-lg font-bold text-slate-100">Save Data</h2>
          <p className="mt-1 text-xs text-slate-400">
            Storage mode: {STORAGE_STATUS_LABELS[state.saveStorageStatus]} · Environment:{' '}
            {state.sdkEnvironment}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Sync status: {SYNC_STATUS_LABELS[state.platformSyncStatus]}
            {state.platformSaveState ? ` · Record state: ${state.platformSaveState}` : ''}
          </p>
          {state.saveWarning && (
            <p className="mt-2 text-xs text-amber-300">{state.saveWarning}</p>
          )}
          {resetFeedback && (
            <p
              className={`mt-2 text-xs font-medium ${
                resetFeedback.ok ? 'text-emerald-300' : 'text-red-300'
              }`}
            >
              {resetFeedback.message}
            </p>
          )}

          {/* Explicit Corrupt Platform Save Recovery Panel (RC1 P0) */}
          {state.corruptPlatformSaveDetected && (
            <div className="mt-4 p-4 rounded-lg bg-amber-950/40 border border-amber-700/60 space-y-3">
              <p className="text-xs font-semibold text-amber-200">
                Damaged CrazyGames Save Record Preserved
              </p>
              <p className="text-xs text-amber-100/85 leading-relaxed">
                Your existing CrazyGames save failed validation and was NOT overwritten. You can
                retry reading it or explicitly start a fresh validated save.
              </p>
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  disabled={isRecovering}
                  onClick={() => void handleCorruptRecovery('retry-read')}
                  className="px-3.5 py-1.5 text-xs font-semibold bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-slate-100 rounded-md cursor-pointer"
                >
                  {isRecovering ? 'Checking...' : 'Retry Reading Save'}
                </button>
                <button
                  type="button"
                  disabled={isRecovering}
                  onClick={() => void handleCorruptRecovery('start-fresh')}
                  className="px-3.5 py-1.5 text-xs font-bold bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 rounded-md cursor-pointer"
                >
                  {isRecovering ? 'Recovering...' : 'Initialize Fresh Save'}
                </button>
              </div>
            </div>
          )}

          <div className="mt-4">
            {!confirmReset ? (
              <button
                type="button"
                disabled={isResetting}
                onClick={() => {
                  setResetFeedback(null);
                  setConfirmReset(true);
                }}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-red-300 bg-red-950/40 border border-red-800/60 hover:bg-red-950/70 disabled:opacity-50 rounded-lg cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                Reset All Progress
              </button>
            ) : (
              <div className="flex flex-wrap items-center gap-3 p-3.5 rounded-lg bg-red-950/40 border border-red-800/60">
                <span className="text-xs text-red-200">
                  Erase all completed levels, weapon unlocks, stats, and achievements?
                </span>
                <button
                  type="button"
                  disabled={isResetting}
                  onClick={() => void handleConfirmReset()}
                  className="px-3.5 py-1.5 text-xs font-bold bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white rounded-md cursor-pointer"
                >
                  {isResetting ? 'Resetting...' : 'Confirm Reset'}
                </button>
                <button
                  type="button"
                  disabled={isResetting}
                  onClick={() => setConfirmReset(false)}
                  className="px-3.5 py-1.5 text-xs font-medium bg-slate-800 text-slate-200 disabled:opacity-50 rounded-md cursor-pointer"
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
