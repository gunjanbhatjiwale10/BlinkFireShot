import { useEffect, useRef, useState } from 'react';
import {
  Bomb,
  ChevronLeft,
  ChevronRight,
  Crosshair,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { getLevelDefinition } from '../../data/levels';
import { MODE_MAP } from '../../data/modes';
import { WEAPON_MAP, WEAPONS } from '../../data/weapons';
import { mountPhaserGame, type PhaserMountHandle } from '../../game/phaser-bootstrap';
import { gameStore, type AppStateSnapshot } from '../../state/game-store';
import { ACHIEVEMENTS } from '../../data/achievements';

interface GameplayScreenProps {
  state: AppStateSnapshot;
}

const FAILURE_REASON_LABELS: Record<string, string> = {
  escapes: 'Too many targets escaped past the boundary.',
  timeout: 'Level timer expired before reaching the target quota.',
  'ammo-exhausted': 'All ammunition and grenades were expended.',
  'targets-depleted': 'Not enough remaining targets to meet the required quota.',
};

export function GameplayScreen({ state }: GameplayScreenProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const phaserRef = useRef<PhaserMountHandle | null>(null);
  const [showTouchControls, setShowTouchControls] = useState<boolean>(() => {
    // Prefer CrazyGames SDK systemInfo.device.type when running inside CrazyGames
    if (state.platformDeviceType === 'mobile' || state.platformDeviceType === 'tablet') {
      return true;
    }
    if (state.sdkEnvironment === 'crazygames' && state.platformDeviceType === 'desktop') {
      return false;
    }
    if (typeof window === 'undefined') return false;
    const coarseNoHover =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(pointer: coarse) and (hover: none)').matches;
    const touchMobileViewport =
      typeof navigator !== 'undefined' &&
      navigator.maxTouchPoints > 0 &&
      Math.min(window.innerWidth, window.innerHeight) <= 900;
    return coarseNoHover || touchMobileViewport;
  });

  const showTouchControlsRef = useRef<boolean>(showTouchControls);
  showTouchControlsRef.current = showTouchControls;

  useEffect(() => {
    if (state.platformDeviceType === 'mobile' || state.platformDeviceType === 'tablet') {
      setShowTouchControls(true);
    } else if (state.sdkEnvironment === 'crazygames' && state.platformDeviceType === 'desktop') {
      setShowTouchControls(false);
    }
  }, [state.platformDeviceType, state.sdkEnvironment]);

  useEffect(() => {
    phaserRef.current?.syncLayout();
  }, [showTouchControls]);

  useEffect(() => {
    const parent = containerRef.current;
    if (!parent) return;

    const handle = mountPhaserGame({
      parent,
      engine: gameStore.engine,
      audio: gameStore.audio,
      mobileInput: gameStore.mobileInput,
      getSettings: () => gameStore.getSnapshot().save.settings,
      getTouchControlsVisible: () => showTouchControlsRef.current,
      onPauseToggle: () => gameStore.togglePause(),
      onHudSync: () => gameStore.syncHud(),
    });
    phaserRef.current = handle;

    gameStore.setFxListener((fx) => {
      handle.scene.handleFxEvent(fx);
    });

    return () => {
      gameStore.setFxListener(null);
      gameStore.mobileInput.leftHeld = false;
      gameStore.mobileInput.rightHeld = false;
      gameStore.mobileInput.fireHeld = false;
      handle.destroy();
      phaserRef.current = null;
    };
  }, []);

  const { hud, lastResult, save } = state;
  const mode = MODE_MAP[hud.modeId];
  const levelDef = getLevelDefinition(hud.modeId, hud.levelNumber);
  const activeWeapon = WEAPON_MAP[hud.weaponId];
  const isMuted = state.platformMuteAudio || (save.settings.sfxMuted && save.settings.musicMuted);

  const toggleAllAudio = () => {
    if (state.platformMuteAudio) return;
    const nextMuted = !(save.settings.sfxMuted && save.settings.musicMuted);
    gameStore.updateSettings({ musicMuted: nextMuted, sfxMuted: nextMuted });
  };

  return (
    <div className="relative h-full w-full bg-[#080E1A] overflow-hidden">
      {/* Full-Screen Edge-to-Edge Live Phaser 4 Canvas */}
      <div
        ref={containerRef}
        className="absolute inset-0 w-full h-full overflow-hidden [&>canvas]:block [&>canvas]:w-full [&>canvas]:h-full [&>canvas]:cursor-crosshair"
      />

      {/* Compact Unobtrusive Docked Top HUD Overlay */}
      <div className="absolute top-0 inset-x-0 bg-slate-950/78 backdrop-blur-xs border-b border-slate-800/70 px-3 sm:px-5 py-2 flex flex-wrap items-center justify-between gap-2 z-20">
        {/* Mode, Level & Objective */}
        <div className="flex items-center gap-4 text-xs sm:text-sm">
          <div>
            <span className="font-display font-bold text-slate-50">{mode.displayName}</span>
            <span className="text-slate-500 mx-1.5">·</span>
            <span className="font-mono font-semibold tabular-nums text-amber-400">
              L{hud.levelNumber}
            </span>
          </div>

          <div className="flex items-center gap-3 font-mono tabular-nums text-xs">
            <span className="text-emerald-400 font-semibold">
              Tagged {hud.targetsDestroyed}/{hud.requiredHits}
            </span>
            <span className={hud.targetsEscaped >= hud.maxEscapes ? 'text-red-400 font-semibold' : 'text-slate-300'}>
              Escaped {hud.targetsEscaped}/{hud.maxEscapes}
            </span>
            {hud.timeRemainingSec !== null && (
              <span className={hud.timeRemainingSec <= 10 ? 'text-red-400 font-bold' : 'text-slate-300'}>
                {Math.ceil(hud.timeRemainingSec)}s
              </span>
            )}
          </div>
        </div>

        {/* Score & Combo */}
        <div className="flex items-center gap-4 font-mono tabular-nums">
          <div className="text-right">
            <span className="text-xs text-slate-400 mr-1.5 font-sans">Score</span>
            <span className="text-base sm:text-lg font-bold text-slate-50">
              {hud.score.toLocaleString()}
            </span>
          </div>
          {hud.combo >= 2 && (
            <span className="text-xs font-bold text-amber-400">Combo x{hud.combo}</span>
          )}
        </div>

        {/* Ammo, Grenades & Separated Pause / Audio */}
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-3">
          <button
            type="button"
            onClick={() => {
              gameStore.mobileInput.reloadQueued = true;
            }}
            title="Reload (R)"
            className="px-2 sm:px-2.5 py-1.5 rounded-md bg-slate-900 border border-slate-700 hover:border-slate-500 text-[11px] sm:text-xs font-mono tabular-nums text-slate-100 flex items-center gap-1 sm:gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className={`w-3.5 h-3.5 ${hud.isReloading ? 'animate-spin text-sky-400' : 'text-amber-400'}`} />
            <span>
              {hud.isReloading
                ? `Reload ${Math.round(hud.reloadProgress * 100)}%`
                : `${hud.magazineAmmo}/${hud.magazineCapacity} (${hud.reserveAmmo})`}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              gameStore.mobileInput.grenadeQueued = true;
            }}
            disabled={hud.grenades <= 0 || hud.gameplayState !== 'Playing'}
            title="Throw Grenade (G)"
            className="px-2 sm:px-2.5 py-1.5 rounded-md bg-slate-900 border border-slate-700 hover:border-orange-500 disabled:opacity-45 text-[11px] sm:text-xs font-mono tabular-nums text-orange-300 flex items-center gap-1 sm:gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Bomb className="w-3.5 h-3.5" />
            <span>
              {hud.grenades}/{hud.maxGrenades}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setShowTouchControls((v) => !v)}
            className="inline-flex px-2 sm:px-2.5 py-1.5 rounded-md bg-slate-900 border border-slate-800 hover:border-slate-600 text-[11px] sm:text-xs text-slate-300 cursor-pointer whitespace-nowrap"
          >
            <span className="sm:hidden">{showTouchControls ? 'Pad: On' : 'Pad: Off'}</span>
            <span className="hidden sm:inline">{showTouchControls ? 'Hide Touch' : 'Touch Pad'}</span>
          </button>

          <button
            type="button"
            disabled={state.platformMuteAudio}
            onClick={toggleAllAudio}
            title={state.platformMuteAudio ? 'Audio muted by CrazyGames platform setting' : undefined}
            aria-label={
              state.platformMuteAudio
                ? 'Audio muted by platform setting'
                : isMuted
                ? 'Unmute audio'
                : 'Mute audio'
            }
            className={`p-1.5 sm:p-2 rounded-md bg-slate-900 border border-slate-800 text-slate-200 ${
              state.platformMuteAudio
                ? 'opacity-60 cursor-not-allowed'
                : 'hover:border-slate-600 cursor-pointer'
            }`}
          >
            {isMuted ? <VolumeX className="w-4 h-4 text-red-400" /> : <Volume2 className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={() => gameStore.togglePause()}
            aria-label="Pause game"
            className="px-2.5 sm:px-3 py-1.5 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-100 text-[11px] sm:text-xs font-semibold inline-flex items-center gap-1 sm:gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Pause className="w-3.5 h-3.5" />
            <span>Pause</span>
          </button>
        </div>
      </div>

      {/* Non-hue-only Below-Plane Aim Rejection Banner */}
      {hud.aimRejectedNotice && hud.gameplayState === 'Playing' && (
        <div
          role="status"
          className="pointer-events-none absolute top-22 sm:top-16 left-1/2 -translate-x-1/2 px-4 py-1.5 rounded-lg bg-red-950/90 border border-red-500/70 text-xs font-semibold text-red-100 shadow-lg z-20 whitespace-nowrap max-w-[92vw] truncate"
        >
          Shot Blocked — Aim above the horizontal rail line (upper 180° arc only)
        </div>
      )}

        {/* Mobile / Touch Controls Overlay (positioned cleanly at bottom edges) */}
        {showTouchControls && hud.gameplayState === 'Playing' && (
          <div className="pointer-events-none absolute inset-x-0 bottom-3 px-3 sm:px-6 flex items-end justify-between z-20">
            {/* Left/Right Rail Controls */}
            <div className="pointer-events-auto flex items-center gap-2.5">
              <button
                type="button"
                aria-label="Move gun left"
                onPointerDown={() => {
                  gameStore.mobileInput.leftHeld = true;
                }}
                onPointerUp={() => {
                  gameStore.mobileInput.leftHeld = false;
                }}
                onPointerLeave={() => {
                  gameStore.mobileInput.leftHeld = false;
                }}
                onPointerCancel={() => {
                  gameStore.mobileInput.leftHeld = false;
                }}
                className="w-14 h-14 rounded-xl bg-slate-900/85 active:bg-amber-400 active:text-slate-950 border border-slate-600 text-slate-100 flex items-center justify-center touch-none"
              >
                <ChevronLeft className="w-7 h-7" />
              </button>
              <button
                type="button"
                aria-label="Move gun right"
                onPointerDown={() => {
                  gameStore.mobileInput.rightHeld = true;
                }}
                onPointerUp={() => {
                  gameStore.mobileInput.rightHeld = false;
                }}
                onPointerLeave={() => {
                  gameStore.mobileInput.rightHeld = false;
                }}
                onPointerCancel={() => {
                  gameStore.mobileInput.rightHeld = false;
                }}
                className="w-14 h-14 rounded-xl bg-slate-900/85 active:bg-amber-400 active:text-slate-950 border border-slate-600 text-slate-100 flex items-center justify-center touch-none"
              >
                <ChevronRight className="w-7 h-7" />
              </button>
            </div>

            {/* Right Action Controls: Reload, Grenade, Shoot */}
            <div className="pointer-events-auto flex items-center gap-2.5">
              <button
                type="button"
                aria-label="Reload weapon"
                onPointerDown={() => {
                  gameStore.mobileInput.reloadQueued = true;
                }}
                className="w-12 h-12 rounded-xl bg-slate-900/85 active:bg-sky-400 active:text-slate-950 border border-slate-600 text-slate-100 flex items-center justify-center touch-none"
              >
                <RotateCcw className="w-5 h-5" />
              </button>
              <button
                type="button"
                aria-label="Throw grenade"
                disabled={hud.grenades <= 0}
                onPointerDown={() => {
                  gameStore.mobileInput.grenadeQueued = true;
                }}
                className="w-12 h-12 rounded-xl bg-orange-950/85 active:bg-orange-400 active:text-slate-950 disabled:opacity-40 border border-orange-500/70 text-orange-200 flex items-center justify-center touch-none"
              >
                <Bomb className="w-5 h-5" />
              </button>
              <button
                type="button"
                aria-label="Fire single projectile"
                onPointerDown={() => {
                  gameStore.mobileInput.fireQueued = true;
                  gameStore.mobileInput.fireHeld = true;
                }}
                onPointerUp={() => {
                  gameStore.mobileInput.fireHeld = false;
                }}
                onPointerLeave={() => {
                  gameStore.mobileInput.fireHeld = false;
                }}
                onPointerCancel={() => {
                  gameStore.mobileInput.fireHeld = false;
                }}
                className="w-16 h-16 rounded-2xl bg-amber-400 active:bg-amber-300 text-slate-950 font-bold flex flex-col items-center justify-center shadow-lg touch-none"
              >
                <Crosshair className="w-6 h-6" />
                <span className="text-[10px] font-bold">FIRE</span>
              </button>
            </div>
          </div>
        )}

        {/* READY STATE BRIEFING OVERLAY (Section 2.6 & 7.4: Objectives visible before play) */}
        {hud.gameplayState === 'Ready' && (
          <div className="absolute inset-0 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-2.5 sm:p-4 z-30 overflow-y-auto">
            <div className="w-full max-w-xl bg-slate-900 border border-slate-700 rounded-xl p-4 sm:p-5 shadow-2xl my-auto">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="font-display text-lg sm:text-2xl font-extrabold text-slate-50">
                  Level {levelDef.levelNumber} Briefing
                </h2>
                <p className="text-xs font-semibold text-amber-400">
                  {mode.displayName} · Band {levelDef.difficultyBand}: {levelDef.difficultyLabel}
                </p>
              </div>
              <p className="mt-1 text-xs sm:text-sm text-slate-300">{levelDef.balanceMetadata.notes}</p>

              <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs bg-slate-950/60 border border-slate-800 rounded-lg p-2.5 sm:p-3.5">
                <div>
                  <span className="text-slate-400">Objective</span>
                  <p className="mt-0.5 font-mono text-xs sm:text-sm font-bold text-emerald-400">
                    Tag {levelDef.objectives.requiredHits} Targets
                  </p>
                </div>
                <div>
                  <span className="text-slate-400">Failure Limits</span>
                  <p className="mt-0.5 font-mono text-xs sm:text-sm font-bold text-slate-100">
                    {levelDef.objectives.maxEscapes} Esc · {levelDef.objectives.timeLimitSec}s
                  </p>
                </div>
                <div>
                  <span className="text-slate-400">Resources</span>
                  <p className="mt-0.5 font-mono text-xs sm:text-sm font-semibold text-slate-200">
                    {levelDef.playerResources.ammoTotal} Ammo · {levelDef.playerResources.startingGrenades}G
                  </p>
                </div>
                <div>
                  <span className="text-slate-400">Weapon</span>
                  <p className="mt-0.5 text-xs sm:text-sm font-semibold text-amber-300">
                    {activeWeapon.displayName}
                  </p>
                </div>
              </div>

              <p className="mt-2.5 text-[11px] sm:text-xs text-slate-400 leading-snug">
                Move with <strong className="text-slate-200">A / D</strong> or{' '}
                <strong className="text-slate-200">Arrows</strong>. Aim above rail, click to fire 1 shot,{' '}
                <strong className="text-slate-200">R</strong> reload,{' '}
                <strong className="text-slate-200">G</strong> grenade,{' '}
                <strong className="text-slate-200">Esc / Space</strong> pause.
              </p>

              <div className="mt-3.5 flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => gameStore.navigate('levels')}
                  className="px-3.5 py-2 text-xs sm:text-sm font-medium text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 rounded-lg cursor-pointer"
                >
                  Back to Levels
                </button>
                <button
                  type="button"
                  onClick={() => gameStore.startActiveLevel()}
                  className="inline-flex items-center gap-2 px-5 py-2 text-xs sm:text-sm font-bold text-slate-950 bg-amber-400 hover:bg-amber-300 rounded-lg cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-current" />
                  Start Level {levelDef.levelNumber}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* PAUSE OVERLAY (Section 2.6 & Section 4 provisional weapon switch while paused) */}
        {hud.gameplayState === 'Paused' && (
          <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 z-30 overflow-y-auto">
            <div className="w-full max-w-md bg-slate-900 border border-slate-700 rounded-xl p-4 sm:p-6 shadow-2xl my-auto">
              <h2 className="font-display text-xl sm:text-2xl font-extrabold text-slate-50">Game Paused</h2>
              <p className="mt-1 text-xs text-slate-400">
                Simulation, spawning, and level timers are frozen.
              </p>

              {/* Weapon selector while paused (per provisional default) */}
              <div className="mt-5">
                <p className="text-xs font-semibold text-slate-300 mb-2">
                  Switch Equipped Weapon (Unlocked)
                </p>
                <div className="grid grid-cols-1 gap-1.5">
                  {WEAPONS.filter((w) => save.unlockedWeapons.includes(w.weaponId)).map((w) => {
                    const selected = hud.weaponId === w.weaponId;
                    return (
                      <button
                        key={w.weaponId}
                        type="button"
                        onClick={() => gameStore.selectWeapon(w.weaponId)}
                        className={`px-3 py-2 rounded-lg text-left text-xs flex items-center justify-between border cursor-pointer ${
                          selected
                            ? 'bg-amber-400/15 border-amber-400 text-amber-200 font-semibold'
                            : 'bg-slate-950/60 border-slate-800 text-slate-300 hover:border-slate-600'
                        }`}
                      >
                        <span>{w.displayName}</span>
                        <span className="font-mono tabular-nums text-[11px] text-slate-400">
                          Mag {w.magazineCapacity} · {w.fireIntervalMs}ms
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="mt-6 flex flex-col gap-2.5">
                <button
                  type="button"
                  onClick={() => gameStore.togglePause()}
                  className="w-full py-2.5 px-4 text-sm font-bold text-slate-950 bg-amber-400 hover:bg-amber-300 rounded-lg cursor-pointer"
                >
                  Resume
                </button>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => gameStore.restartCurrentLevel()}
                    className="py-2.5 px-4 text-sm font-semibold text-slate-100 bg-slate-800 hover:bg-slate-700 rounded-lg cursor-pointer"
                  >
                    Restart Level
                  </button>
                  <button
                    type="button"
                    onClick={() => gameStore.navigate('settings')}
                    className="py-2.5 px-4 text-sm font-semibold text-slate-100 bg-slate-800 hover:bg-slate-700 rounded-lg cursor-pointer"
                  >
                    Settings
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => gameStore.navigate('levels')}
                  className="w-full py-2 px-4 text-xs font-medium text-slate-400 hover:text-slate-200 cursor-pointer"
                >
                  Exit to Level Select
                </button>
              </div>
            </div>
          </div>
        )}

        {/* RESULTS OVERLAY (Section 8.3 complete reconciliation) */}
        {hud.gameplayState === 'Results' && lastResult && (
          <div className="absolute inset-0 bg-slate-950/85 backdrop-blur-xs flex items-center justify-center p-4 z-30 overflow-y-auto">
            <div className="w-full max-w-xl bg-slate-900 border border-slate-700 rounded-xl p-6 shadow-2xl my-auto">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold text-slate-400">
                    {mode.displayName} · Level {lastResult.levelNumber}
                  </p>
                  <h2
                    className={`mt-1 font-display text-3xl font-extrabold ${
                      lastResult.completed ? 'text-emerald-400' : 'text-red-400'
                    }`}
                  >
                    {lastResult.completed ? 'Level Complete' : 'Level Failed'}
                  </h2>
                  {!lastResult.completed && lastResult.failureReason && (
                    <p className="mt-1 text-sm text-red-200/90">
                      {FAILURE_REASON_LABELS[lastResult.failureReason]}
                    </p>
                  )}
                </div>

                <div className="text-right">
                  <p className="text-xs text-slate-400">Final Score</p>
                  <p className="font-mono text-3xl font-extrabold tabular-nums text-amber-400">
                    {lastResult.finalScore.toLocaleString()}
                  </p>
                  <p className="text-xs text-slate-400">
                    {lastResult.isNewPersonalBest
                      ? 'New Local Personal Best'
                      : `Best: ${Math.max(lastResult.previousBestScore, lastResult.finalScore).toLocaleString()}`}
                  </p>
                </div>
              </div>

              {/* Detailed Metrics Grid */}
              <div className="mt-5 grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                <div className="bg-slate-950/60 border border-slate-800 rounded-lg p-3">
                  <span className="text-slate-400">Shot Accuracy</span>
                  <p className="mt-1 font-mono text-base font-bold tabular-nums text-slate-50">
                    {lastResult.accuracyPercent.toFixed(1)}%
                  </p>
                </div>
                <div className="bg-slate-950/60 border border-slate-800 rounded-lg p-3">
                  <span className="text-slate-400">Shots / Hits / Miss</span>
                  <p className="mt-1 font-mono text-sm font-bold tabular-nums text-slate-100">
                    {lastResult.shotsFired} / {lastResult.individualShotHits} / {lastResult.misses}
                  </p>
                </div>
                <div className="bg-slate-950/60 border border-slate-800 rounded-lg p-3">
                  <span className="text-slate-400">Tagged / Escaped</span>
                  <p className="mt-1 font-mono text-sm font-bold tabular-nums text-slate-100">
                    {lastResult.targetsDestroyed} / {lastResult.targetsEscaped}
                  </p>
                </div>
                <div className="bg-slate-950/60 border border-slate-800 rounded-lg p-3">
                  <span className="text-slate-400">Duration</span>
                  <p className="mt-1 font-mono text-base font-bold tabular-nums text-slate-50">
                    {lastResult.durationSec.toFixed(1)}s
                  </p>
                </div>
              </div>

              {/* Score Breakdown & Grenade / Weapon Separation */}
              <div className="mt-4 bg-slate-950/50 border border-slate-800 rounded-lg p-4 text-xs space-y-1.5">
                <div className="flex justify-between text-slate-300">
                  <span>Base Hits + Target Bonus</span>
                  <span className="font-mono tabular-nums">
                    +{(lastResult.baseHitPoints + lastResult.targetBonusPoints).toLocaleString()}
                  </span>
                </div>
                <div className="flex justify-between text-slate-300">
                  <span>Combo Streak Bonus (Best x{lastResult.bestStreak})</span>
                  <span className="font-mono tabular-nums">
                    +{lastResult.comboBonusPoints.toLocaleString()}
                  </span>
                </div>
                <div className="flex justify-between text-slate-300">
                  <span>
                    Grenades ({lastResult.grenadesUsed} used · {lastResult.targetsAffectedByGrenades} tagged)
                  </span>
                  <span className="font-mono tabular-nums">
                    +{lastResult.grenadeScorePoints.toLocaleString()}
                  </span>
                </div>
                <div className="flex justify-between text-slate-300">
                  <span>Accuracy & Level Completion Bonuses</span>
                  <span className="font-mono tabular-nums">
                    +{(lastResult.accuracyBonusPoints + lastResult.completionBonusPoints).toLocaleString()}
                  </span>
                </div>
                <div className="pt-1.5 border-t border-slate-800 flex justify-between text-slate-400">
                  <span>Weapon Used: {WEAPON_MAP[lastResult.weaponUsed].displayName}</span>
                  <span>
                    {lastResult.grenadeRewardEarned > 0
                      ? `Reward: +${lastResult.grenadeRewardEarned} Grenade`
                      : 'Local Personal Record'}
                  </span>
                </div>
              </div>

              {/* Newly unlocked weapons / achievements */}
              {(lastResult.newlyUnlockedWeapons.length > 0 ||
                lastResult.newlyUnlockedAchievements.length > 0) && (
                <div className="mt-4 bg-emerald-950/40 border border-emerald-700/50 rounded-lg p-3.5 text-xs text-emerald-200 space-y-1">
                  {lastResult.newlyUnlockedWeapons.map((wId) => (
                    <p key={wId} className="font-semibold">
                      Weapon Unlocked: {WEAPON_MAP[wId].displayName}
                    </p>
                  ))}
                  {lastResult.newlyUnlockedAchievements.map((aId) => {
                    const def = ACHIEVEMENTS.find((a) => a.id === aId);
                    return (
                      <p key={aId} className="font-semibold">
                        Achievement Unlocked: {def?.title ?? aId}
                      </p>
                    );
                  })}
                </div>
              )}

              <div className="mt-6 flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => gameStore.navigate('menu')}
                    className="px-3.5 py-2.5 text-xs font-medium text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 rounded-lg cursor-pointer"
                  >
                    Main Menu
                  </button>
                  <button
                    type="button"
                    onClick={() => gameStore.restartCurrentLevel()}
                    className="px-4 py-2.5 text-sm font-semibold text-slate-100 bg-slate-800 hover:bg-slate-700 rounded-lg cursor-pointer"
                  >
                    Replay
                  </button>
                </div>

                {lastResult.completed && lastResult.levelNumber < 100 ? (
                  <button
                    type="button"
                    onClick={() => gameStore.playNextLevel()}
                    className="px-5 py-2.5 text-sm font-bold text-slate-950 bg-amber-400 hover:bg-amber-300 rounded-lg cursor-pointer"
                  >
                    Next Level ({lastResult.levelNumber + 1})
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => gameStore.navigate('levels')}
                    className="px-5 py-2.5 text-sm font-bold text-slate-950 bg-amber-400 hover:bg-amber-300 rounded-lg cursor-pointer"
                  >
                    Level Select
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
    </div>
  );
}
