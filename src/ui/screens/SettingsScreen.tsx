import { useState } from 'react';
import { Compass, RotateCcw, Smartphone, Trash2, Volume2, VolumeX } from 'lucide-react';
import { DIFFICULTY_ORDER, DIFFICULTY_PRESETS, getDifficultyPreset } from '../../data/difficulty';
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
  const { motionControls } = settings;
  const { motionRuntime } = state;
  const activeDifficulty = getDifficultyPreset(settings.difficulty);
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

          <section className="bg-slate-950/65 border border-slate-800 rounded-lg p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-sm font-bold text-slate-100">Gameplay Difficulty</h3>
              <span className="text-[11px] font-mono text-amber-300 font-semibold">
                {activeDifficulty.label} · {Math.round(activeDifficulty.targetSpeedMultiplier * 100)}% Speed
              </span>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {DIFFICULTY_ORDER.map((diffId) => {
                const preset = DIFFICULTY_PRESETS[diffId];
                const active = settings.difficulty === diffId;
                return (
                  <button
                    key={diffId}
                    type="button"
                    onClick={() => gameStore.updateSettings({ difficulty: diffId })}
                    className={`px-2.5 py-2 rounded-lg border text-left transition-all cursor-pointer ${
                      active
                        ? 'bg-amber-400/15 border-amber-400 text-amber-200'
                        : 'bg-slate-900/80 border-slate-800 text-slate-300 hover:border-slate-600'
                    }`}
                  >
                    <p className="text-xs font-bold">{preset.label}</p>
                    <p className="text-[10px] text-slate-400 leading-tight mt-0.5">
                      {diffId === 'easy'
                        ? '-15% speed · +2/+3 esc'
                        : diffId === 'hard'
                        ? '+18% speed · -1/-3 esc'
                        : '100% v1.1 baseline'}
                    </p>
                  </button>
                );
              })}
            </div>
            <p className="text-[11px] text-slate-400 leading-snug">
              Adjusts target movement speed and escape limits only. Scoring math, weapon power, and
              achievements stay unchanged.
            </p>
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

        {/* Right Column: Mobile Motion Controls + Save Data */}
        <div className="space-y-3">
          <section className="bg-slate-950/65 border border-slate-800 rounded-lg p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-sm font-bold text-slate-100 inline-flex items-center gap-1.5">
                <Smartphone className="w-4 h-4 text-sky-400" />
                <span>Mobile Motion Controls</span>
              </h3>
              <div className="flex items-center gap-1 p-0.5 bg-slate-900 rounded-md border border-slate-800 shrink-0">
                {(
                  [
                    { id: 'touch', label: 'Touch' },
                    { id: 'motion', label: 'Motion Tilt' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => void gameStore.setMotionControlMode(opt.id)}
                    className={`px-2.5 py-1 text-xs font-semibold rounded cursor-pointer ${
                      motionControls.controlMode === opt.id
                        ? 'bg-sky-400 text-slate-950'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div
              role="status"
              className={`px-2.5 py-1.5 rounded-md border text-[11px] leading-snug ${
                motionRuntime.status === 'active'
                  ? 'bg-emerald-950/40 border-emerald-700/60 text-emerald-200'
                  : motionControls.controlMode === 'motion' && motionRuntime.isFallbackActive
                  ? 'bg-amber-950/40 border-amber-700/60 text-amber-200'
                  : 'bg-slate-900/70 border-slate-800 text-slate-300'
              }`}
            >
              {motionRuntime.statusMessage}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label htmlFor="motion-sens" className="text-xs font-medium text-slate-200">
                  Tilt Sensitivity ({motionControls.sensitivity.toFixed(1)}x)
                </label>
                <input
                  id="motion-sens"
                  type="range"
                  min={0.5}
                  max={2.5}
                  step={0.1}
                  value={motionControls.sensitivity}
                  onChange={(e) =>
                    gameStore.updateSettings({
                      motionControls: {
                        ...motionControls,
                        sensitivity: Number(e.target.value),
                      },
                    })
                  }
                  className="mt-1 w-full accent-sky-400"
                />
              </div>
              <div>
                <label htmlFor="motion-dz" className="text-xs font-medium text-slate-200">
                  Tilt Deadzone ({Math.round(motionControls.deadzone * 100)}%)
                </label>
                <input
                  id="motion-dz"
                  type="range"
                  min={0.02}
                  max={0.25}
                  step={0.01}
                  value={motionControls.deadzone}
                  onChange={(e) =>
                    gameStore.updateSettings({
                      motionControls: {
                        ...motionControls,
                        deadzone: Number(e.target.value),
                      },
                    })
                  }
                  className="mt-1 w-full accent-sky-400"
                />
              </div>
            </div>

            {/* Live Horizontal Tilt Meter */}
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px] text-slate-400 font-mono tabular-nums">
                <span>Left (-100%)</span>
                <span>
                  Tilt {Math.round(motionRuntime.tiltNorm * 100)}% · Zero{' '}
                  {motionControls.calibrationOffsetDeg.toFixed(1)}°
                </span>
                <span>Right (+100%)</span>
              </div>
              <div className="relative h-2.5 w-full rounded bg-slate-900 border border-slate-800 overflow-hidden">
                <div className="absolute left-1/2 top-0 bottom-0 w-0.5 bg-slate-500/80 -translate-x-1/2 z-10" />
                <div
                  className="absolute top-0 bottom-0 bg-sky-400 transition-all duration-75"
                  style={{
                    left:
                      motionRuntime.tiltNorm >= 0
                        ? '50%'
                        : `${50 + motionRuntime.tiltNorm * 50}%`,
                    width: `${Math.abs(motionRuntime.tiltNorm) * 50}%`,
                  }}
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={() => void gameStore.enableAndCalibrateMotion()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-sky-400 hover:bg-sky-300 text-slate-950 rounded-md cursor-pointer"
              >
                <Compass className="w-3.5 h-3.5" />
                <span>
                  {motionRuntime.status === 'active'
                    ? 'Calibrate Neutral Tilt'
                    : 'Enable & Calibrate Tilt'}
                </span>
              </button>

              <button
                type="button"
                onClick={() =>
                  gameStore.updateSettings({
                    motionControls: {
                      ...motionControls,
                      invertAxis: !motionControls.invertAxis,
                    },
                  })
                }
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md border cursor-pointer ${
                  motionControls.invertAxis
                    ? 'bg-sky-400/20 border-sky-400 text-sky-200'
                    : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-slate-500'
                }`}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Invert Axis: {motionControls.invertAxis ? 'On' : 'Off'}</span>
              </button>
            </div>
            <p className="text-[11px] text-slate-400 leading-snug">
              Tilt moves only horizontally along the bottom rail. Touch pads, drag rail, and keys
              always override tilt instantly.
            </p>
          </section>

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
    </div>
  );
}
