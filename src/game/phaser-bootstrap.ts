import Phaser from 'phaser';
import type { AudioManager } from '../audio/audio-manager';
import type { PlayerSettings } from '../config/types';
import type { GameplayEngine } from '../systems/gameplay-engine';
import { BlinkFireShotScene, type MobileInputState } from './BlinkFireShotScene';

export interface PhaserMountHandle {
  game: Phaser.Game;
  scene: BlinkFireShotScene;
  syncLayout: () => void;
  destroy: () => void;
}

export function mountPhaserGame(params: {
  parent: HTMLElement;
  engine: GameplayEngine;
  audio: AudioManager;
  mobileInput: MobileInputState;
  getMotionMoveDirection?: () => number;
  getSettings: () => PlayerSettings;
  getTouchControlsVisible: () => boolean;
  onPauseToggle: () => void;
  onHudSync: () => void;
}): PhaserMountHandle {
  const initialW = Math.max(320, params.parent.clientWidth || window.innerWidth || 1280);
  const initialH = Math.max(240, params.parent.clientHeight || window.innerHeight || 720);

  // Pre-sync logical world dimensions before scene creation so initial frame fills 100% of screen
  params.engine.resizeWorldForViewport(initialW, initialH, params.getTouchControlsVisible());

  const scene = new BlinkFireShotScene();
  scene.bindRuntime({
    engine: params.engine,
    audio: params.audio,
    mobileInput: params.mobileInput,
    getMotionMoveDirection: params.getMotionMoveDirection,
    getSettings: params.getSettings,
    getTouchControlsVisible: params.getTouchControlsVisible,
    onPauseToggle: params.onPauseToggle,
    onHudSync: params.onHudSync,
  });

  const config: Phaser.Types.Core.GameConfig = {
    type: Phaser.AUTO,
    parent: params.parent,
    width: initialW,
    height: initialH,
    backgroundColor: '#0B1220',
    antialias: true,
    scale: {
      mode: Phaser.Scale.RESIZE,
      autoCenter: Phaser.Scale.NO_CENTER,
      width: '100%',
      height: '100%',
    },
    input: {
      activePointers: 3, // Multi-touch support for simultaneous mobile movement + aiming + fire
    },
    scene: [scene],
  };

  const game = new Phaser.Game(config);

  const syncLayout = () => {
    const w = Math.max(240, params.parent.clientWidth || window.innerWidth || initialW);
    const h = Math.max(240, params.parent.clientHeight || window.innerHeight || initialH);
    if (game && game.scale) {
      if (game.scale.width !== w || game.scale.height !== h) {
        game.scale.resize(w, h);
      }
      scene.syncViewportLayout(w, h);
    }
  };

  window.addEventListener('resize', syncLayout);
  let resizeObserver: ResizeObserver | null = null;
  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(() => {
      syncLayout();
    });
    resizeObserver.observe(params.parent);
  }

  return {
    game,
    scene,
    syncLayout,
    destroy: () => {
      window.removeEventListener('resize', syncLayout);
      resizeObserver?.disconnect();
      game.destroy(true);
    },
  };
}
