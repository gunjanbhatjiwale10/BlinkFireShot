import { useEffect, useRef, useState } from 'react';
import {
  Bomb,
  ChevronLeft,
  ChevronRight,
  Crosshair,
  Home,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { ACHIEVEMENTS } from '../../data/achievements';
import { getDifficultyPreset } from '../../data/difficulty';
import { getLevelDefinition } from '../../data/levels';
import { MODE_MAP } from '../../data/modes';
import { ENDLESS_MARATHON_CONFIG, SURVIVAL_RUSH_CONFIG } from '../../data/survival-modes';
import { WEAPON_MAP, WEAPONS } from '../../data/weapons';
import { mountPhaserGame, type PhaserMountHandle } from '../../game/phaser-bootstrap';
import { gameStore, type AppStateSnapshot } from '../../state/game-store';

interface GameplayScreenProps {
  state: AppStateSnapshot;
}

const FAILURE_REASON_LABELS: Record<string, string> = {
  escapes: 'Too many targets escaped past the boundary.',
  timeout: 'Level timer expired before reaching the target quota.',
  'ammo-exhausted': 'All ammunition and grenades were expended.',
  'targets-depleted': 'Not enough remaining targets to meet the required quota.',
};

function formatClock(totalSeconds: number): string {
  const clamped = Math.max(0, Math.ceil(totalSeconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

function formatElapsedClock(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(clamped / 3600);
  const mins = Math.floor((clamped % 3600) / 60);
  const secs = clamped % 60;
  if (hours > 0) {
    return `${hours.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}:${secs
      .toString()
      .padStart(2, '0')}`;
  }
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}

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
      getMotionMoveDirection: () => gameStore.motionController.getMoveDirection(),
      getSettings: () => gameStore.getSnapshot().save.settings,
      getTouchControlsVisible: () => showTouchControlsRef.current,
      onPauseToggle: () => {
        if (gameStore.getSnapshot().screen === 'gameplay') {
          gameStore.togglePause();
        }
      },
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

  const { hud, lastResult, lastSurvivalResult, save } = state;
  const isGameplayScreen = state.screen === 'gameplay';
  const isSurvivalSession = hud.sessionKind !== 'campaign';
  const isEndlessSession = hud.playModeId === 'endless-marathon';
  const activeSurvivalConfig = isEndlessSession ? ENDLESS_MARATHON_CONFIG : SURVIVAL_RUSH_CONFIG;
  const mode = MODE_MAP[hud.modeId];
  const levelDef = getLevelDefinition(hud.modeId, hud.levelNumber);
  const activeWeapon = WEAPON_MAP[hud.weaponId];
  const activeDifficulty = getDifficultyPreset(hud.difficulty);
  const isMuted = state.platformMuteAudio || (save.settings.sfxMuted && save.settings.musicMuted);

  // Saved personal best for the active level OR isolated Survival mode + live surpassing detection
  const savedLevelBest = isEndlessSession
    ? save.survivalRecords?.endlessMarathon.bestScore ?? 0
    : isSurvivalSession
    ? save.survivalRecords?.survivalRush.bestScore ?? 0
    : save.modes[hud.modeId].completedLevels[hud.levelNumber]?.bestScore ?? 0;
  const effectiveBest = Math.max(savedLevelBest, hud.score);
  const isBeatingBest = hud.score > 0 && hud.score > savedLevelBest;

  const toggleAllAudio = () => {
    if (state.platformMuteAudio) return;
    const nextMuted = !(save.settings.sfxMuted && save.settings.musicMuted);
    gameStore.updateSettings({ musicMuted: nextMuted, sfxMuted: nextMuted });
  };

  return (
    <div className="relative h-full w-full bg-[#080E1A] overflow-hidden">
      {/* Persistent Full-Screen Edge-to-Edge Live Phaser 4 Canvas */}
      <div
        ref={containerRef}
        className="absolute inset-0 w-full h-full overflow-hidden [&>canvas]:block [&>canvas]:w-full [&>canvas]:h-full [&>canvas]:cursor-crosshair"
      />

      {/* Compact Unobtrusive Docked Top HUD Overlay (Live Score, Best, Combo & Controls) */}
      {isGameplayScreen && (
        <div className="absolute top-0 inset-x-0 bg-slate-950/84 border-b border-slate-800/75 px-2.5 sm:px-4 py-1.5 sm:py-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 z-20">
          {/* Left: Menu + Mode/Level + Objectives */}
          <div className="flex items-center gap-2 sm:gap-3.5 text-xs">
            <button
              type="button"
              onClick={() => gameStore.navigate('menu')}
              aria-label="Open menu"
              title="Menu"
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-slate-900 border border-slate-800 hover:border-slate-600 text-slate-200 hover:text-white cursor-pointer whitespace-nowrap shrink-0"
            >
              <Home className="w-3.5 h-3.5" />
              <span className="hidden md:inline font-medium">Menu</span>
            </button>

            {isSurvivalSession ? (
              <button
                type="button"
                onClick={() => gameStore.navigate('modes')}
                title="Browse Worlds & Arcade Modes"
                className={`inline-flex items-center transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  isEndlessSession ? 'hover:text-violet-300' : 'hover:text-orange-300'
                }`}
              >
                <span className="font-display font-bold text-slate-50">{hud.modeDisplayName}</span>
                <span className="text-slate-500 mx-1">·</span>
                <span
                  className={`font-mono font-semibold tabular-nums ${
                    isEndlessSession ? 'text-violet-300' : 'text-orange-300'
                  }`}
                >
                  {isEndlessSession ? `Wave ${hud.waveNumber}` : `Wave ${hud.waveNumber}/10`}
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => gameStore.navigate('levels')}
                title="Browse chapters & levels"
                className="inline-flex items-center hover:text-amber-300 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <span className="font-display font-bold text-slate-50">{mode.displayName}</span>
                <span className="hidden lg:inline text-slate-400 mx-1">· Ch {hud.chapterNumber}</span>
                <span className="text-slate-500 mx-1">·</span>
                <span className="font-mono font-semibold tabular-nums text-amber-400">
                  L{hud.levelNumber}
                </span>
              </button>
            )}

            <div className="flex items-center gap-2 sm:gap-3 font-mono tabular-nums text-[11px] sm:text-xs">
              <span className="text-emerald-400 font-semibold whitespace-nowrap">
                {isSurvivalSession
                  ? `Tag ${hud.targetsDestroyed}`
                  : `Tag ${hud.targetsDestroyed}/${hud.requiredHits}`}
              </span>
              <span
                className={`whitespace-nowrap ${
                  hud.targetsEscaped >= hud.maxEscapes
                    ? 'text-red-400 font-semibold'
                    : 'text-slate-300'
                }`}
              >
                Esc {hud.targetsEscaped}/{hud.maxEscapes}
              </span>
              {hud.timeRemainingSec !== null ? (
                <span
                  className={`whitespace-nowrap ${
                    hud.timeRemainingSec <= 10
                      ? 'text-red-400 font-bold'
                      : isSurvivalSession && hud.timeRemainingSec <= 30
                      ? 'text-amber-300 font-bold'
                      : isSurvivalSession
                      ? 'text-orange-200 font-bold'
                      : 'text-slate-300'
                  }`}
                >
                  {isSurvivalSession
                    ? formatClock(hud.timeRemainingSec)
                    : `${Math.ceil(hud.timeRemainingSec)}s`}
                </span>
              ) : isSurvivalSession ? (
                <span className="whitespace-nowrap text-violet-200 font-bold">
                  {formatElapsedClock(hud.elapsedSec)}
                </span>
              ) : null}
            </div>
          </div>

          {/* Center: Live Score, Level Personal Best & Combo Multiplier */}
          <div className="flex items-center gap-2.5 sm:gap-4 font-mono tabular-nums text-xs">
            <div className="flex items-baseline gap-1.5 whitespace-nowrap">
              <span className="text-[11px] text-slate-400 font-sans">Score</span>
              <span className="text-sm sm:text-base font-bold text-slate-50">
                {hud.score.toLocaleString()}
              </span>
            </div>

            <span className="text-slate-700" aria-hidden="true">
              ·
            </span>

            <div className="flex items-baseline gap-1.5 whitespace-nowrap">
              <span
                className={`text-[11px] font-sans ${
                  isBeatingBest ? 'text-emerald-400 font-semibold' : 'text-slate-400'
                }`}
              >
                {isBeatingBest ? 'New Best' : 'Best'}
              </span>
              <span
                className={`text-xs sm:text-sm font-bold ${
                  isBeatingBest ? 'text-emerald-300' : 'text-amber-300'
                }`}
              >
                {effectiveBest.toLocaleString()}
              </span>
            </div>

            {hud.combo >= 2 && (
              <>
                <span className="text-slate-700" aria-hidden="true">
                  ·
                </span>
                <span className="text-xs font-bold text-amber-400 whitespace-nowrap">
                  Combo x{hud.combo}
                </span>
              </>
            )}
          </div>

          {/* Right: Ammo, Grenades, Touch Toggle, Audio & Pause */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => {
                gameStore.mobileInput.reloadQueued = true;
              }}
              title="Reload (R)"
              className="px-2 sm:px-2.5 py-1 rounded-md bg-slate-900 border border-slate-700 hover:border-slate-500 text-[11px] sm:text-xs font-mono tabular-nums text-slate-100 flex items-center gap-1 sm:gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <RotateCcw
                className={`w-3.5 h-3.5 ${
                  hud.isReloading ? 'animate-spin text-sky-400' : 'text-amber-400'
                }`}
              />
              <span>
                {hud.isReloading
                  ? `Reload ${Math.round(hud.reloadProgress * 100)}%`
                  : hud.infiniteReserveAmmo
                  ? `${hud.magazineAmmo}/${hud.magazineCapacity} (∞)`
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
              className="px-2 sm:px-2.5 py-1 rounded-md bg-slate-900 border border-slate-700 hover:border-orange-500 disabled:opacity-45 text-[11px] sm:text-xs font-mono tabular-nums text-orange-300 flex items-center gap-1 sm:gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Bomb className="w-3.5 h-3.5" />
              <span>
                {hud.grenades}/{hud.maxGrenades}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setShowTouchControls((v) => !v)}
              className="inline-flex px-2 py-1 rounded-md bg-slate-900 border border-slate-800 hover:border-slate-600 text-[11px] sm:text-xs text-slate-300 cursor-pointer whitespace-nowrap shrink-0"
            >
              <span className="sm:hidden">{showTouchControls ? 'Pad: On' : 'Pad: Off'}</span>
              <span className="hidden sm:inline">
                {showTouchControls ? 'Hide Touch' : 'Touch Pad'}
              </span>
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
              className={`p-1.5 rounded-md bg-slate-900 border border-slate-800 text-slate-200 shrink-0 ${
                state.platformMuteAudio
                  ? 'opacity-60 cursor-not-allowed'
                  : 'hover:border-slate-600 cursor-pointer'
              }`}
            >
              {isMuted ? (
                <VolumeX className="w-3.5 h-3.5 text-red-400" />
              ) : (
                <Volume2 className="w-3.5 h-3.5" />
              )}
            </button>

            <button
              type="button"
              onClick={() => gameStore.togglePause()}
              aria-label="Pause game"
              className="px-2.5 py-1 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-100 text-[11px] sm:text-xs font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Pause className="w-3.5 h-3.5" />
              <span>Pause</span>
            </button>
          </div>
        </div>
      )}

      {/* Non-hue-only Below-Plane Aim Rejection Banner */}
      {isGameplayScreen && hud.aimRejectedNotice && hud.gameplayState === 'Playing' && (
        <div
          role="status"
          className="pointer-events-none absolute top-22 sm:top-14 left-1/2 -translate-x-1/2 px-4 py-1.5 rounded-lg bg-red-950/90 border border-red-500/70 text-xs font-semibold text-red-100 shadow-lg z-20 whitespace-nowrap max-w-[92vw] truncate"
        >
          Shot Blocked — Aim above the horizontal rail line (upper 180° arc only)
        </div>
      )}

      {/* Mobile / Touch Controls Overlay (positioned cleanly on lower deck below rail) */}
      {isGameplayScreen && showTouchControls && hud.gameplayState === 'Playing' && (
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

      {/* READY STATE BRIEFING OVERLAY */}
      {isGameplayScreen && hud.gameplayState === 'Ready' && (
        <div className="absolute inset-0 bg-slate-950/76 flex items-center justify-center p-2.5 sm:p-4 z-30 overflow-y-auto">
          <div className="w-full max-w-xl bg-slate-900 border border-slate-700 rounded-xl p-4 sm:p-5 shadow-2xl my-auto">
            {isSurvivalSession ? (
              <>
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h2 className="font-display text-lg sm:text-2xl font-extrabold text-slate-50">
                    {activeSurvivalConfig.displayName} Briefing
                  </h2>
                  <p
                    className={`text-xs font-semibold ${
                      isEndlessSession ? 'text-violet-300' : 'text-orange-400'
                    }`}
                  >
                    {isEndlessSession
                      ? 'Unlimited Endurance · 45s or 20 Tags / Wave'
                      : '5:00 Timed Mixed-Target Challenge'}
                  </p>
                </div>
                <p className="mt-1 text-xs sm:text-sm text-slate-300">
                  {activeSurvivalConfig.description}
                </p>

                <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs bg-slate-950/60 border border-slate-800 rounded-lg p-2.5 sm:p-3">
                  <div>
                    <span className="text-slate-400">
                      {isEndlessSession ? 'Pacing' : 'Duration'}
                    </span>
                    <p
                      className={`mt-0.5 font-mono text-xs sm:text-sm font-bold ${
                        isEndlessSession ? 'text-violet-300' : 'text-orange-300'
                      }`}
                    >
                      {isEndlessSession ? 'Unlimited (45s / 20 Tags)' : '5:00 (10 Waves)'}
                    </p>
                  </div>
                  <div>
                    <span className="text-slate-400">Escape Limit</span>
                    <p className="mt-0.5 font-mono text-xs sm:text-sm font-bold text-slate-100">
                      Max {hud.maxEscapes} Escapes
                    </p>
                  </div>
                  <div>
                    <span className="text-slate-400">Resources</span>
                    <p className="mt-0.5 font-mono text-xs sm:text-sm font-semibold text-slate-200">
                      12 Mag (∞) · {activeSurvivalConfig.startingGrenades}G
                    </p>
                  </div>
                  <div>
                    <span className="text-slate-400">Best Score</span>
                    <p className="mt-0.5 font-mono text-xs sm:text-sm font-bold text-amber-300">
                      {savedLevelBest > 0 ? savedLevelBest.toLocaleString() : '—'}
                    </p>
                  </div>
                </div>

                <p className="mt-2.5 text-[11px] sm:text-xs text-slate-400 leading-snug">
                  Weapon: <strong className="text-slate-200">{activeWeapon.displayName}</strong> ·{' '}
                  Difficulty: <strong className="text-slate-200">{activeDifficulty.label}</strong> ·{' '}
                  {isEndlessSession ? (
                    <>
                      Waves escalate every <strong className="text-violet-300">45s or 20 tags</strong>.
                      Run ends at <strong className="text-slate-200">{hud.maxEscapes + 1} escapes</strong>.
                    </>
                  ) : (
                    <>
                      Surviving the full 5:00 awards{' '}
                      <strong className="text-emerald-400">+500 Rush Bonus</strong>.
                    </>
                  )}{' '}
                  Reload with <strong className="text-slate-200">R</strong> anytime.
                </p>

                <div className="mt-3.5 flex items-center justify-between gap-2.5">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => gameStore.navigate('menu')}
                      className="px-3 py-2 text-xs sm:text-sm font-medium text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 rounded-lg cursor-pointer whitespace-nowrap"
                    >
                      Menu
                    </button>
                    <button
                      type="button"
                      onClick={() => gameStore.navigate('modes')}
                      className="px-3 py-2 text-xs sm:text-sm font-medium text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 rounded-lg cursor-pointer whitespace-nowrap"
                    >
                      Modes
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => gameStore.startActiveLevel()}
                    className={`inline-flex items-center gap-2 px-5 py-2 text-xs sm:text-sm font-bold text-slate-950 rounded-lg cursor-pointer whitespace-nowrap ${
                      isEndlessSession
                        ? 'bg-violet-400 hover:bg-violet-300'
                        : 'bg-orange-400 hover:bg-orange-300'
                    }`}
                  >
                    <Play className="w-4 h-4 fill-current" />
                    Start {activeSurvivalConfig.displayName}
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h2 className="font-display text-lg sm:text-2xl font-extrabold text-slate-50">
                    Level {levelDef.levelNumber} Briefing
                  </h2>
                  <p className="text-xs font-semibold text-amber-400">
                    {mode.displayName} · Ch {levelDef.chapterNumber}: {levelDef.chapterName}
                  </p>
                </div>
                <p className="mt-1 text-xs sm:text-sm text-slate-300">
                  {levelDef.balanceMetadata.notes}
                </p>

                <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs bg-slate-950/60 border border-slate-800 rounded-lg p-2.5 sm:p-3">
                  <div>
                    <span className="text-slate-400">Objective</span>
                    <p className="mt-0.5 font-mono text-xs sm:text-sm font-bold text-emerald-400">
                      Tag {levelDef.objectives.requiredHits} Targets
                    </p>
                  </div>
                  <div>
                    <span className="text-slate-400">Failure Limits</span>
                    <p className="mt-0.5 font-mono text-xs sm:text-sm font-bold text-slate-100">
                      {hud.maxEscapes} Esc · {levelDef.objectives.timeLimitSec}s
                    </p>
                  </div>
                  <div>
                    <span className="text-slate-400">Resources</span>
                    <p className="mt-0.5 font-mono text-xs sm:text-sm font-semibold text-slate-200">
                      {levelDef.playerResources.ammoTotal} Ammo ·{' '}
                      {levelDef.playerResources.startingGrenades}G
                    </p>
                  </div>
                  <div>
                    <span className="text-slate-400">Level Best</span>
                    <p className="mt-0.5 font-mono text-xs sm:text-sm font-bold text-amber-300">
                      {savedLevelBest > 0 ? savedLevelBest.toLocaleString() : '—'}
                    </p>
                  </div>
                </div>

                <p className="mt-2.5 text-[11px] sm:text-xs text-slate-400 leading-snug">
                  Weapon: <strong className="text-slate-200">{activeWeapon.displayName}</strong> ·
                  Difficulty: <strong className="text-slate-200">{activeDifficulty.label}</strong> ·
                  Move <strong className="text-slate-200">A/D</strong> or Arrows · Aim above rail,
                  click to fire 1 shot · <strong className="text-slate-200">R</strong> reload ·{' '}
                  <strong className="text-slate-200">G</strong> grenade ·{' '}
                  <strong className="text-slate-200">Esc/Space</strong> pause.
                </p>

                <div className="mt-3.5 flex items-center justify-between gap-2.5">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => gameStore.navigate('menu')}
                      className="px-3 py-2 text-xs sm:text-sm font-medium text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 rounded-lg cursor-pointer whitespace-nowrap"
                    >
                      Menu
                    </button>
                    <button
                      type="button"
                      onClick={() => gameStore.navigate('levels')}
                      className="px-3 py-2 text-xs sm:text-sm font-medium text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 rounded-lg cursor-pointer whitespace-nowrap"
                    >
                      Levels
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => gameStore.startActiveLevel()}
                    className="inline-flex items-center gap-2 px-5 py-2 text-xs sm:text-sm font-bold text-slate-950 bg-amber-400 hover:bg-amber-300 rounded-lg cursor-pointer whitespace-nowrap"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    Start Level {levelDef.levelNumber}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* PAUSE OVERLAY */}
      {isGameplayScreen && hud.gameplayState === 'Paused' && (
        <div className="absolute inset-0 bg-slate-950/80 flex items-center justify-center p-2.5 sm:p-4 z-30 overflow-y-auto">
          <div className="w-full max-w-md bg-slate-900 border border-slate-700 rounded-xl p-4 sm:p-5 shadow-2xl my-auto">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="font-display text-xl sm:text-2xl font-extrabold text-slate-50">
                Game Paused
              </h2>
              <span className="font-mono text-xs tabular-nums text-amber-300">
                Score {hud.score.toLocaleString()}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-slate-400">
              Difficulty: <strong className="text-slate-200">{activeDifficulty.label}</strong> ·
              Simulation, spawning, and timers are frozen.
            </p>

            {/* Weapon selector while paused */}
            <div className="mt-3.5">
              <p className="text-xs font-semibold text-slate-300 mb-1.5">
                Switch Equipped Weapon ({save.unlockedWeapons.length}/6 Unlocked)
              </p>
              <div className="grid grid-cols-2 gap-1.5">
                {WEAPONS.filter((w) => save.unlockedWeapons.includes(w.weaponId)).map((w) => {
                  const selected = hud.weaponId === w.weaponId;
                  return (
                    <button
                      key={w.weaponId}
                      type="button"
                      onClick={() => gameStore.selectWeapon(w.weaponId)}
                      className={`px-2.5 py-1.5 rounded-lg text-left text-xs flex items-center justify-between gap-1.5 border cursor-pointer ${
                        selected
                          ? 'bg-amber-400/15 border-amber-400 text-amber-200 font-semibold'
                          : 'bg-slate-950/60 border-slate-800 text-slate-300 hover:border-slate-600'
                      }`}
                    >
                      <span className="truncate">{w.displayName}</span>
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: w.accentHex }}
                      />
                    </button>
                  );
                })}
              </div>
            </div>

            {save.settings.motionControls.controlMode === 'motion' && (
              <div className="mt-3 flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-slate-950/70 border border-slate-800 text-xs">
                <span className="text-slate-300 truncate">
                  Motion: {state.motionRuntime.status === 'active' ? 'Tilt Active' : 'Touch Fallback'}
                </span>
                <button
                  type="button"
                  onClick={() => gameStore.calibrateMotionTilt()}
                  className="px-2.5 py-1 text-xs font-bold bg-sky-400 hover:bg-sky-300 text-slate-950 rounded-md cursor-pointer shrink-0"
                >
                  Re-Center Tilt
                </button>
              </div>
            )}

            <div className="mt-4 flex flex-col gap-2">
              <button
                type="button"
                onClick={() => gameStore.togglePause()}
                className="w-full py-2 px-4 text-sm font-bold text-slate-950 bg-amber-400 hover:bg-amber-300 rounded-lg cursor-pointer"
              >
                Resume
              </button>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => gameStore.restartCurrentLevel()}
                  className="py-2 px-2 text-xs font-semibold text-slate-100 bg-slate-800 hover:bg-slate-700 rounded-lg cursor-pointer whitespace-nowrap"
                >
                  Restart
                </button>
                <button
                  type="button"
                  onClick={() => gameStore.navigate('settings')}
                  className="py-2 px-2 text-xs font-semibold text-slate-100 bg-slate-800 hover:bg-slate-700 rounded-lg cursor-pointer whitespace-nowrap"
                >
                  Settings
                </button>
                <button
                  type="button"
                  onClick={() => gameStore.navigate('menu')}
                  className="py-2 px-2 text-xs font-semibold text-slate-100 bg-slate-800 hover:bg-slate-700 rounded-lg cursor-pointer whitespace-nowrap"
                >
                  Menu
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SURVIVAL / MARATHON RESULTS OVERLAY */}
      {isGameplayScreen &&
        hud.gameplayState === 'Results' &&
        lastSurvivalResult &&
        (() => {
          const isEndlessResult = lastSurvivalResult.modeId === 'endless-marathon';
          return (
            <div className="absolute inset-0 bg-slate-950/84 flex items-center justify-center p-2.5 sm:p-4 z-30 overflow-y-auto">
              <div className="w-full max-w-xl bg-slate-900 border border-slate-700 rounded-xl p-4 sm:p-5 shadow-2xl my-auto">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p
                      className={`text-xs font-semibold ${
                        isEndlessResult ? 'text-violet-300' : 'text-orange-300'
                      }`}
                    >
                      {lastSurvivalResult.displayName} ·{' '}
                      {isEndlessResult
                        ? `Wave ${lastSurvivalResult.waveReached}`
                        : `Wave ${lastSurvivalResult.waveReached}/10`}
                    </p>
                    <h2
                      className={`mt-0.5 font-display text-2xl sm:text-3xl font-extrabold leading-tight ${
                        lastSurvivalResult.completed
                          ? 'text-emerald-400'
                          : isEndlessResult
                          ? 'text-violet-300'
                          : 'text-red-400'
                      }`}
                    >
                      {isEndlessResult
                        ? 'Endless Marathon Ended'
                        : lastSurvivalResult.completed
                        ? 'Survival Rush Complete!'
                        : 'Survival Rush Ended'}
                    </h2>
                    {!lastSurvivalResult.completed &&
                      lastSurvivalResult.failureReason === 'escapes' && (
                        <p className="mt-0.5 text-xs text-red-200/90">
                          {isEndlessResult
                            ? '13 targets escaped past the boundary.'
                            : 'More than 15 targets escaped before the 5:00 timer finished.'}
                        </p>
                      )}
                  </div>

                  <div className="text-right shrink-0">
                    <p className="text-[11px] text-slate-400">Final Score</p>
                    <p className="font-mono text-2xl sm:text-3xl font-extrabold tabular-nums text-amber-400 leading-none">
                      {lastSurvivalResult.finalScore.toLocaleString()}
                    </p>
                    <p className="mt-1 text-[11px] text-emerald-300 font-semibold">
                      {lastSurvivalResult.isNewPersonalBest
                        ? 'NEW PERSONAL BEST!'
                        : `Best: ${Math.max(
                            lastSurvivalResult.previousBestScore,
                            lastSurvivalResult.finalScore
                          ).toLocaleString()}`}
                    </p>
                  </div>
                </div>

                <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                  <div className="bg-slate-950/60 border border-slate-800 rounded-lg p-2.5">
                    <span className="text-slate-400">Shot Accuracy</span>
                    <p className="mt-0.5 font-mono text-sm font-bold tabular-nums text-slate-50">
                      {lastSurvivalResult.accuracyPercent.toFixed(1)}%
                    </p>
                  </div>
                  <div className="bg-slate-950/60 border border-slate-800 rounded-lg p-2.5">
                    <span className="text-slate-400">Shots / Hits / Miss</span>
                    <p className="mt-0.5 font-mono text-sm font-bold tabular-nums text-slate-100">
                      {lastSurvivalResult.shotsFired} / {lastSurvivalResult.individualShotHits} /{' '}
                      {lastSurvivalResult.misses}
                    </p>
                  </div>
                  <div className="bg-slate-950/60 border border-slate-800 rounded-lg p-2.5">
                    <span className="text-slate-400">Tagged / Escaped</span>
                    <p className="mt-0.5 font-mono text-sm font-bold tabular-nums text-slate-100">
                      {lastSurvivalResult.targetsDestroyed} / {lastSurvivalResult.targetsEscaped}
                    </p>
                  </div>
                  <div className="bg-slate-950/60 border border-slate-800 rounded-lg p-2.5">
                    <span className="text-slate-400">Time Survived</span>
                    <p
                      className={`mt-0.5 font-mono text-sm font-bold tabular-nums ${
                        isEndlessResult ? 'text-violet-300' : 'text-orange-300'
                      }`}
                    >
                      {isEndlessResult
                        ? formatElapsedClock(lastSurvivalResult.durationSec)
                        : formatClock(lastSurvivalResult.durationSec)}
                    </p>
                  </div>
                </div>

                <div className="mt-2.5 bg-slate-950/50 border border-slate-800 rounded-lg p-3 text-xs space-y-1">
                  <div className="flex justify-between text-slate-300">
                    <span>Base Hits + Target Bonus</span>
                    <span className="font-mono tabular-nums">
                      +
                      {(
                        lastSurvivalResult.baseHitPoints + lastSurvivalResult.targetBonusPoints
                      ).toLocaleString()}
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-300">
                    <span>Combo Streak Bonus (Best x{lastSurvivalResult.bestStreak})</span>
                    <span className="font-mono tabular-nums">
                      +{lastSurvivalResult.comboBonusPoints.toLocaleString()}
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-300">
                    <span>
                      Grenades ({lastSurvivalResult.grenadesUsed} used ·{' '}
                      {lastSurvivalResult.targetsAffectedByGrenades} tagged)
                    </span>
                    <span className="font-mono tabular-nums">
                      +{lastSurvivalResult.grenadeScorePoints.toLocaleString()}
                    </span>
                  </div>
                  {(!isEndlessResult || lastSurvivalResult.completionBonusPoints > 0) && (
                    <div className="flex justify-between text-slate-300">
                      <span>5:00 Rush Completion Bonus</span>
                      <span className="font-mono tabular-nums">
                        +{lastSurvivalResult.completionBonusPoints.toLocaleString()}
                      </span>
                    </div>
                  )}
                  <div className="pt-1 border-t border-slate-800 flex justify-between text-slate-400">
                    <span>Weapon: {WEAPON_MAP[lastSurvivalResult.weaponUsed].displayName}</span>
                    <span>
                      {isEndlessResult
                        ? 'Isolated Endless Marathon Record'
                        : 'Isolated Survival Rush Record'}
                    </span>
                  </div>
                </div>

                <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => gameStore.navigate('menu')}
                      className="px-3 py-2 text-xs font-medium text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 rounded-lg cursor-pointer whitespace-nowrap"
                    >
                      Main Menu
                    </button>
                    <button
                      type="button"
                      onClick={() => gameStore.navigate('statistics')}
                      className="px-3 py-2 text-xs font-medium text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 rounded-lg cursor-pointer whitespace-nowrap"
                    >
                      Scores
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => gameStore.launchSurvivalMode(lastSurvivalResult.modeId, true)}
                    className={`px-5 py-2 text-xs sm:text-sm font-bold text-slate-950 rounded-lg cursor-pointer whitespace-nowrap ${
                      isEndlessResult
                        ? 'bg-violet-400 hover:bg-violet-300'
                        : 'bg-orange-400 hover:bg-orange-300'
                    }`}
                  >
                    Play Again
                  </button>
                </div>
              </div>
            </div>
          );
        })()}

      {/* RESULTS OVERLAY (CAMPAIGN) */}
      {isGameplayScreen && hud.gameplayState === 'Results' && lastResult && (
        <div className="absolute inset-0 bg-slate-950/84 flex items-center justify-center p-2.5 sm:p-4 z-30 overflow-y-auto">
          <div className="w-full max-w-xl bg-slate-900 border border-slate-700 rounded-xl p-4 sm:p-5 shadow-2xl my-auto">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-slate-400">
                  {mode.displayName} · Ch {lastResult.chapterNumber}: {lastResult.chapterName} ·
                  Level {lastResult.levelNumber}
                </p>
                <h2
                  className={`mt-0.5 font-display text-2xl sm:text-3xl font-extrabold leading-tight ${
                    lastResult.completed ? 'text-emerald-400' : 'text-red-400'
                  }`}
                >
                  {lastResult.completed ? 'Level Complete' : 'Level Failed'}
                </h2>
                {!lastResult.completed && lastResult.failureReason && (
                  <p className="mt-0.5 text-xs text-red-200/90">
                    {FAILURE_REASON_LABELS[lastResult.failureReason]}
                  </p>
                )}
              </div>

              <div className="text-right shrink-0">
                <p className="text-[11px] text-slate-400">Final Score</p>
                <p className="font-mono text-2xl sm:text-3xl font-extrabold tabular-nums text-amber-400 leading-none">
                  {lastResult.finalScore.toLocaleString()}
                </p>
                <p className="mt-1 text-[11px] text-slate-400">
                  {lastResult.isNewPersonalBest
                    ? 'New Local Personal Best'
                    : `Best: ${Math.max(lastResult.previousBestScore, lastResult.finalScore).toLocaleString()}`}
                </p>
              </div>
            </div>

            {/* Compact Detailed Metrics Row */}
            <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
              <div className="bg-slate-950/60 border border-slate-800 rounded-lg p-2.5">
                <span className="text-slate-400">Shot Accuracy</span>
                <p className="mt-0.5 font-mono text-sm font-bold tabular-nums text-slate-50">
                  {lastResult.accuracyPercent.toFixed(1)}%
                </p>
              </div>
              <div className="bg-slate-950/60 border border-slate-800 rounded-lg p-2.5">
                <span className="text-slate-400">Shots / Hits / Miss</span>
                <p className="mt-0.5 font-mono text-sm font-bold tabular-nums text-slate-100">
                  {lastResult.shotsFired} / {lastResult.individualShotHits} / {lastResult.misses}
                </p>
              </div>
              <div className="bg-slate-950/60 border border-slate-800 rounded-lg p-2.5">
                <span className="text-slate-400">Tagged / Escaped</span>
                <p className="mt-0.5 font-mono text-sm font-bold tabular-nums text-slate-100">
                  {lastResult.targetsDestroyed} / {lastResult.targetsEscaped}
                </p>
              </div>
              <div className="bg-slate-950/60 border border-slate-800 rounded-lg p-2.5">
                <span className="text-slate-400">Duration</span>
                <p className="mt-0.5 font-mono text-sm font-bold tabular-nums text-slate-50">
                  {lastResult.durationSec.toFixed(1)}s
                </p>
              </div>
            </div>

            {/* Compact Score Breakdown & Grenade / Weapon Separation */}
            <div className="mt-2.5 bg-slate-950/50 border border-slate-800 rounded-lg p-3 text-xs space-y-1">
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
                  Grenades ({lastResult.grenadesUsed} used · {lastResult.targetsAffectedByGrenades}{' '}
                  tagged)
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
              <div className="pt-1 border-t border-slate-800 flex justify-between text-slate-400">
                <span>Weapon: {WEAPON_MAP[lastResult.weaponUsed].displayName}</span>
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
              <div className="mt-2.5 bg-emerald-950/40 border border-emerald-700/50 rounded-lg p-2.5 text-xs text-emerald-200 flex flex-wrap gap-x-4 gap-y-1">
                {lastResult.newlyUnlockedWeapons.map((wId) => (
                  <span key={wId} className="font-semibold">
                    Weapon Unlocked: {WEAPON_MAP[wId].displayName}
                  </span>
                ))}
                {lastResult.newlyUnlockedAchievements.map((aId) => {
                  const def = ACHIEVEMENTS.find((a) => a.id === aId);
                  return (
                    <span key={aId} className="font-semibold">
                      Achievement Unlocked: {def?.title ?? aId}
                    </span>
                  );
                })}
              </div>
            )}

            <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => gameStore.navigate('menu')}
                  className="px-3 py-2 text-xs font-medium text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 rounded-lg cursor-pointer whitespace-nowrap"
                >
                  Menu
                </button>
                <button
                  type="button"
                  onClick={() => gameStore.navigate('statistics')}
                  className="px-3 py-2 text-xs font-medium text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 rounded-lg cursor-pointer whitespace-nowrap"
                >
                  Scores
                </button>
                <button
                  type="button"
                  onClick={() => gameStore.restartCurrentLevel()}
                  className="px-4 py-2 text-xs sm:text-sm font-semibold text-slate-100 bg-slate-800 hover:bg-slate-700 rounded-lg cursor-pointer whitespace-nowrap"
                >
                  Replay
                </button>
              </div>

              {lastResult.completed && lastResult.levelNumber < 250 ? (
                <button
                  type="button"
                  onClick={() => gameStore.playNextLevel()}
                  className="px-5 py-2 text-xs sm:text-sm font-bold text-slate-950 bg-amber-400 hover:bg-amber-300 rounded-lg cursor-pointer whitespace-nowrap"
                >
                  Next Level ({lastResult.levelNumber + 1})
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => gameStore.navigate('levels')}
                  className="px-5 py-2 text-xs sm:text-sm font-bold text-slate-950 bg-amber-400 hover:bg-amber-300 rounded-lg cursor-pointer whitespace-nowrap"
                >
                  Levels
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
