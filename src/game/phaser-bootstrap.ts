import Phaser from 'phaser';
import type { AudioManager } from '../audio/audio-manager';
import type { PlayerSettings } from '../config/types';
import type { GameplayEngine } from '../systems/gameplay-engine';
import { BlinkFireShotScene, type MobileInputState } from './BlinkFireShotScene';

export interface PhaserMountHandle {
  game: Phaser.Game;
  scene: BlinkFireShotScene;
  destroy: () => void;
}

export function mountPhaserGame(params: {
  parent: HTMLElement;
  engine: GameplayEngine;
  audio: AudioManager;
  mobileInput: MobileInputState;
  getSettings: () => PlayerSettings;
  onPauseToggle: () => void;
  onHudSync: () => void;
}): PhaserMountHandle {
  const scene = new BlinkFireShotScene();
  scene.bindRuntime({
    engine: params.engine,
    audio: params.audio,
    mobileInput: params.mobileInput,
    getSettings: params.getSettings,
    onPauseToggle: params.onPauseToggle,
    onHudSync: params.onHudSync,
  });

  const config: Phaser.Types.Core.GameConfig = {
    type: Phaser.AUTO,
    parent: params.parent,
    width: params.engine.world.width,
    height: params.engine.world.height,
    backgroundColor: '#0B1220',
    antialias: true,
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH,
      width: params.engine.world.width,
      height: params.engine.world.height,
    },
    input: {
      activePointers: 3, // Multi-touch support for simultaneous mobile movement + aiming + fire
    },
    scene: [scene],
  };

  const game = new Phaser.Game(config);

  const handleResize = () => {
    if (game && game.scale) {
      game.scale.refresh();
    }
  };
  window.addEventListener('resize', handleResize);

  return {
    game,
    scene,
    destroy: () => {
      window.removeEventListener('resize', handleResize);
      game.destroy(true);
    },
  };
}
