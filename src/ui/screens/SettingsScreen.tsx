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
    <div className="space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-display text-lg sm:text-xl font-extrabold text-slate-50">Settings</h2>
        <p className="text-xs text-slate-400">
          Audio, controls, quality, and save management · Changes save automatically
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
        {/* Left Column: Audio + Controls & Display (No custom fullscreen per CrazyGames guidelines) */}
        <div className="space-y-3">
          <section className="bg-slate-950/65 border border-slate-800 rounded-lg p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-sm font-bold text-slate-100">Audio</h3>
              {state.platformMuteAudio && (
                <span className="text-[11px] font-semibold text-amber-300">
                  Muted by CrazyGames platform setting
                </span>
              )}
            </div>

            <div className="flex items-center justify-between gap-3">
              <div className="flex-1">
                <label htmlFor="music-vol" className="text-xs font-medium text-slate-200">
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
                  className="mt-1 w-full accent-amber-400"
                />
              </div>
              <button
                type="button"
                disabled={state.platformMuteAudio}
                onClick={() => gameStore.updateSettings({ musicMuted: !settings.musicMuted })}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md border inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                  state.platformMuteAudio
                    ? 'bg-red-950/50 border-red-700 text-red-200 opacity-75 cursor-not-allowed'
                    : settings.musicMuted
                    ? 'bg-red-950/50 border-red-700 text-red-200 cursor-pointer'
                    : 'bg-slate-800 border-slate-700 text-slate-200 cursor-pointer'
                }`}
              >
                {settings.musicMuted || state.platformMuteAudio ? (
                  <VolumeX className="w-3.5 h-3.5" />
                ) : (
                  <Volume2 className="w-3.5 h-3.5" />
                )}
                {state.platformMuteAudio
                  ? 'Platform Muted'
                  : settings.musicMuted
                  ? 'Muted'
                  : 'Active'}
              </button>
            </div>

            <div className="flex items-center justify-between gap-3 pt-2.5 border-t border-slate-800">
              <div className="flex-1">
                <label htmlFor="sfx-vol" className="text-xs font-medium text-slate-200">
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
                  className="mt-1 w-full accent-amber-400"
                />
              </div>
              <button
                type="button"
                disabled={state.platformMuteAudio}
                onClick={() => gameStore.updateSettings({ sfxMuted: !settings.sfxMuted })}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md border inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                  state.platformMuteAudio
                    ? 'bg-red-950/50 border-red-700 text-red-200 opacity-75 cursor-not-allowed'
                    : settings.sfxMuted
                    ? 'bg-red-950/50 border-red-700 text-red-200 cursor-pointer'
                    : 'bg-slate-800 border-slate-700 text-slate-200 cursor-pointer'
                }`}
              >
                {settings.sfxMuted || state.platformMuteAudio ? (
                  <VolumeX className="w-3.5 h-3.5" />
                ) : (
                  <Volume2 className="w-3.5 h-3.5" />
                )}
                {state.platformMuteAudio
                  ? 'Platform Muted'
                  : settings.sfxMuted
                  ? 'Muted'
                  : 'Active'}
              </button>
            </div>
          </section>

          <section className="bg-slate-950/65 border border-slate-800 rounded-lg p-3.5 space-y-3">
            <h3 className="font-display text-sm font-bold text-slate-100">Controls & Display</h3>

            <div>
              <label htmlFor="aim-sens" className="text-xs font-medium text-slate-200">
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
                className="mt-1 w-full accent-amber-400"
              />
            </div>

            <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-800">
              <div>
                <p className="text-xs font-medium text-slate-200">Aim Guide Line</p>
                <p className="text-[11px] text-slate-400">Dotted line from barrel to reticle</p>
              </div>
              <button
                type="button"
                onClick={() => gameStore.updateSettings({ aimGuideEnabled: !settings.aimGuideEnabled })}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer whitespace-nowrap shrink-0 ${
                  settings.aimGuideEnabled
                    ? 'bg-amber-400 text-slate-950'
                    : 'bg-slate-800 text-slate-300'
                }`}
              >
                {settings.aimGuideEnabled ? 'Enabled' : 'Disabled'}
              </button>
            </div>

            <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-800">
              <div>
                <p className="text-xs font-medium text-slate-200">Mobile Drag Rail</p>
                <p className="text-[11px] text-slate-400">Drag directly along bottom rail on touch</p>
              </div>
              <button
                type="button"
                onClick={() => gameStore.updateSettings({ mobileDragRail: !settings.mobileDragRail })}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer whitespace-nowrap shrink-0 ${
                  settings.mobileDragRail
                    ? 'bg-amber-400 text-slate-950'
                    : 'bg-slate-800 text-slate-300'
                }`}
              >
                {settings.mobileDragRail ? 'Enabled' : 'Disabled'}
              </button>
            </div>

            <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-800">
              <div>
                <p className="text-xs font-medium text-slate-200">Visual Effects Quality</p>
                <p className="text-[11px] text-slate-400">Caps simultaneous rings & popups</p>
              </div>
              <div className="flex items-center gap-1 p-0.5 bg-slate-900 rounded-md border border-slate-800 shrink-0">
                {(['low', 'medium', 'high'] as const).map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => gameStore.updateSettings({ quality: q })}
                    className={`px-2.5 py-1 text-xs font-semibold rounded capitalize cursor-pointer ${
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
        </div>

        {/* Right Column: Save Data, Corrupt Recovery & Authoritative Reset */}
        <section className="bg-slate-950/65 border border-slate-800 rounded-lg p-3.5 flex flex-col justify-between gap-3">
          <div className="space-y-2">
            <h3 className="font-display text-sm font-bold text-slate-100">Save Data</h3>
            <p className="text-xs text-slate-300 leading-relaxed">
              <span className="text-slate-400">Storage mode:</span>{' '}
              {STORAGE_STATUS_LABELS[state.saveStorageStatus]} · Environment: {state.sdkEnvironment}
            </p>
            <p className="text-xs text-slate-400 leading-relaxed">
              Sync status: {SYNC_STATUS_LABELS[state.platformSyncStatus]}
              {state.platformSaveState ? ` · Record state: ${state.platformSaveState}` : ''}
            </p>
            {state.saveWarning && (
              <p className="text-xs text-amber-300 leading-relaxed">{state.saveWarning}</p>
            )}
            {resetFeedback && (
              <p
                className={`text-xs font-medium ${
                  resetFeedback.ok ? 'text-emerald-300' : 'text-red-300'
                }`}
              >
                {resetFeedback.message}
              </p>
            )}

            {/* Explicit Corrupt Platform Save Recovery Panel (RC1 P0) */}
            {state.corruptPlatformSaveDetected && (
              <div className="mt-2 p-3 rounded-lg bg-amber-950/40 border border-amber-700/60 space-y-2">
                <p className="text-xs font-semibold text-amber-200">
                  Damaged CrazyGames Save Record Preserved
                </p>
                <p className="text-[11px] text-amber-100/85 leading-relaxed">
                  Your existing CrazyGames save failed validation and was NOT overwritten. You can
                  retry reading it or explicitly start a fresh validated save.
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={isRecovering}
                    onClick={() => void handleCorruptRecovery('retry-read')}
                    className="px-3 py-1.5 text-xs font-semibold bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-slate-100 rounded-md cursor-pointer"
                  >
                    {isRecovering ? 'Checking...' : 'Retry Reading Save'}
                  </button>
                  <button
                    type="button"
                    disabled={isRecovering}
                    onClick={() => void handleCorruptRecovery('start-fresh')}
                    className="px-3 py-1.5 text-xs font-bold bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 rounded-md cursor-pointer"
                  >
                    {isRecovering ? 'Recovering...' : 'Initialize Fresh Save'}
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="pt-3 border-t border-slate-800">
            {!confirmReset ? (
              <button
                type="button"
                disabled={isResetting}
                onClick={() => {
                  setResetFeedback(null);
                  setConfirmReset(true);
                }}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-red-300 bg-red-950/40 border border-red-800/60 hover:bg-red-950/70 disabled:opacity-50 rounded-lg cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Reset All Progress
              </button>
            ) : (
              <div className="flex flex-wrap items-center gap-2.5 p-3 rounded-lg bg-red-950/40 border border-red-800/60">
                <span className="text-xs text-red-200">
                  Erase all completed levels, weapon unlocks, stats, and achievements?
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={isResetting}
                    onClick={() => void handleConfirmReset()}
                    className="px-3 py-1.5 text-xs font-bold bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white rounded-md cursor-pointer"
                  >
                    {isResetting ? 'Resetting...' : 'Confirm Reset'}
                  </button>
                  <button
                    type="button"
                    disabled={isResetting}
                    onClick={() => setConfirmReset(false)}
                    className="px-3 py-1.5 text-xs font-medium bg-slate-800 text-slate-200 disabled:opacity-50 rounded-md cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
