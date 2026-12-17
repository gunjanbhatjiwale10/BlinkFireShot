import Phaser from 'phaser';
import type { AudioManager } from '../audio/audio-manager';
import type { ModeId, PlayerSettings } from '../config/types';
import { getChapterForLevel } from '../data/modes';
import { WEAPON_MAP } from '../data/weapons';
import type { GameplayEngine, VisualEffectEvent } from '../systems/gameplay-engine';
import { registerTargetTextures } from './texture-generator';

export interface MobileInputState {
  leftHeld: boolean;
  rightHeld: boolean;
  fireQueued: boolean;
  fireHeld: boolean;
  reloadQueued: boolean;
  grenadeQueued: boolean;
}

interface FloatingPopup {
  text: Phaser.GameObjects.Text;
  vy: number;
  lifeMs: number;
  maxLifeMs: number;
}

interface RingEffect {
  x: number;
  y: number;
  startRadius: number;
  endRadius: number;
  color: number;
  elapsedMs: number;
  durationMs: number;
  fillAlpha: number;
}

interface TargetSpritePoolEntry {
  container: Phaser.GameObjects.Container;
  sprite: Phaser.GameObjects.Image;
  hpBg: Phaser.GameObjects.Rectangle;
  hpBorder: Phaser.GameObjects.Rectangle;
  hpSegments: Phaser.GameObjects.Rectangle[];
  lowerTag: Phaser.GameObjects.Triangle;
  assignedId: string | null;
}

/**
 * Section 11.1 — Real Phaser 4 (v4.3.0) Arcade Gameplay Scene
 * Renders mode backdrop, fixed bottom rail, stable gun body + rotating barrel,
 * upper 180-degree aiming plane & reticle, pooled targets, projectiles, grenades,
 * non-lethal arcade-tag impact rings, and floating score popups.
 */
export class BlinkFireShotScene extends Phaser.Scene {
  private engine!: GameplayEngine;
  private audio!: AudioManager;
  private mobileInput!: MobileInputState;
  private getMotionMoveDirection?: () => number;
  private getSettings!: () => PlayerSettings;
  private getTouchControlsVisible!: () => boolean;
  private onPauseToggle!: () => void;
  private onHudSync!: () => void;

  private bgGraphics!: Phaser.GameObjects.Graphics;
  private entityGraphics!: Phaser.GameObjects.Graphics;
  private gunGraphics!: Phaser.GameObjects.Graphics;
  private fxGraphics!: Phaser.GameObjects.Graphics;

  private targetSprites = new Map<string, TargetSpritePoolEntry>();
  private targetSpritePool: TargetSpritePoolEntry[] = [];
  private activeTargetIds = new Set<string>();
  private hexColorCache = new Map<string, number>();
  private popups: FloatingPopup[] = [];
  private rings: RingEffect[] = [];

  private getHexColor(hex: string): number {
    let cached = this.hexColorCache.get(hex);
    if (cached === undefined) {
      cached = Phaser.Display.Color.HexStringToColor(hex).color;
      this.hexColorCache.set(hex, cached);
    }
    return cached;
  }

  private currentBackdropKey: string | null = null;
  private pointerWorldX = 640;
  private pointerWorldY = 260;
  private mouseFireDown = false;
  private mouseFireQueued = false;
  private reloadQueued = false;
  private grenadeQueued = false;
  private recoilOffset = 0;
  private hudSyncAccumMs = 0;
  private dragRailActiveUntilMs = 0;

  private keys!: {
    leftA: Phaser.Input.Keyboard.Key;
    rightD: Phaser.Input.Keyboard.Key;
    leftArr: Phaser.Input.Keyboard.Key;
    rightArr: Phaser.Input.Keyboard.Key;
    keyR: Phaser.Input.Keyboard.Key;
    keyG: Phaser.Input.Keyboard.Key;
    keyEsc: Phaser.Input.Keyboard.Key;
    keySpace: Phaser.Input.Keyboard.Key;
  };

  constructor() {
    super({ key: 'BlinkFireShotScene' });
  }

  public bindRuntime(params: {
    engine: GameplayEngine;
    audio: AudioManager;
    mobileInput: MobileInputState;
    getMotionMoveDirection?: () => number;
    getSettings: () => PlayerSettings;
    getTouchControlsVisible: () => boolean;
    onPauseToggle: () => void;
    onHudSync: () => void;
  }): void {
    this.engine = params.engine;
    this.audio = params.audio;
    this.mobileInput = params.mobileInput;
    this.getMotionMoveDirection = params.getMotionMoveDirection;
    this.getSettings = params.getSettings;
    this.getTouchControlsVisible = params.getTouchControlsVisible;
    this.onPauseToggle = params.onPauseToggle;
    this.onHudSync = params.onHudSync;
  }

  public create(): void {
    registerTargetTextures(this);

    this.bgGraphics = this.add.graphics().setDepth(0);
    this.entityGraphics = this.add.graphics().setDepth(15);
    this.gunGraphics = this.add.graphics().setDepth(25);
    this.fxGraphics = this.add.graphics().setDepth(35);

    // Pre-allocate pooled target sprite containers (BFS-037 performance budget)
    for (let i = 0; i < 16; i++) {
      this.targetSpritePool.push(this.createTargetPoolEntry());
    }

    this.setupInputs();
    this.syncViewportLayout(this.scale.width, this.scale.height, true);
    this.scale.on(Phaser.Scale.Events.RESIZE, this.handleScaleResize, this);

    // Clean up listeners & pooled objects on scene shutdown/destroy (BFS-038)
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.cleanupScene, this);
    this.events.once(Phaser.Scenes.Events.DESTROY, this.cleanupScene, this);
  }

  private handleScaleResize(gameSize: Phaser.Structs.Size): void {
    this.syncViewportLayout(gameSize.width, gameSize.height, false);
  }

  public syncViewportLayout(viewW?: number, viewH?: number, resetPointer = false): void {
    if (!this.engine || !this.cameras?.main) return;
    const w = Math.max(240, Math.round(viewW ?? this.scale.width));
    const h = Math.max(240, Math.round(viewH ?? this.scale.height));
    const touchVisible = Boolean(this.getTouchControlsVisible?.());

    const prevW = this.engine.world.width || 1280;
    const prevH = this.engine.world.height || 720;
    this.engine.resizeWorldForViewport(w, h, touchVisible);

    const worldW = this.engine.world.width;
    const worldH = this.engine.world.height;

    const cam = this.cameras.main;
    cam.setViewport(0, 0, w, h);
    const zoom = Math.min(w / worldW, h / worldH);
    cam.setZoom(zoom);
    cam.centerOn(worldW / 2, worldH / 2);

    if (resetPointer) {
      this.pointerWorldX = worldW / 2;
      this.pointerWorldY = this.engine.world.railY * 0.45;
    } else {
      this.pointerWorldX = Math.max(0, Math.min(worldW, (this.pointerWorldX / prevW) * worldW));
      this.pointerWorldY = Math.max(0, Math.min(worldH, (this.pointerWorldY / prevH) * worldH));
    }

    if (this.bgGraphics) {
      const hud = this.engine.getHudSnapshot();
      if (hud.sessionKind !== 'campaign') {
        this.drawSurvivalBackdrop(hud.playModeId, hud.waveNumber);
      } else {
        const lvl = this.engine.getActiveLevel();
        this.drawBackdrop(lvl?.modeId ?? 'animal-kingdom', lvl?.levelNumber ?? 1);
      }
    }
  }

  private createTargetPoolEntry(): TargetSpritePoolEntry {
    const sprite = this.add.image(0, 0, 'target_deer').setOrigin(0.5, 0.5);
    const hpBg = this.add.rectangle(0, -44, 52, 10, 0x020617, 0.96).setOrigin(0.5, 0.5);
    const hpBorder = this.add.rectangle(0, -44, 52, 10, 0x000000, 0).setOrigin(0.5, 0.5);
    hpBorder.setStrokeStyle(1.5, 0xf8fafc, 0.72);
    const hpSegments = [
      this.add.rectangle(-16, -44, 14, 6, 0x10b981, 1).setOrigin(0.5, 0.5),
      this.add.rectangle(0, -44, 14, 6, 0x10b981, 1).setOrigin(0.5, 0.5),
      this.add.rectangle(16, -44, 14, 6, 0x10b981, 1).setOrigin(0.5, 0.5),
    ];
    const lowerTag = this.add
      .triangle(0, -56, 0, 8, 6, 0, 12, 8, 0xf59e0b, 0.95)
      .setOrigin(0.5, 0.5)
      .setVisible(false);

    const container = this.add.container(-200, -200, [
      sprite,
      hpBg,
      ...hpSegments,
      hpBorder,
      lowerTag,
    ]);
    container.setDepth(10);
    container.setVisible(false);
    return { container, sprite, hpBg, hpBorder, hpSegments, lowerTag, assignedId: null };
  }

  private setupInputs(): void {
    const kb = this.input.keyboard;
    if (kb) {
      this.keys = {
        leftA: kb.addKey(Phaser.Input.Keyboard.KeyCodes.A, false),
        rightD: kb.addKey(Phaser.Input.Keyboard.KeyCodes.D, false),
        leftArr: kb.addKey(Phaser.Input.Keyboard.KeyCodes.LEFT, false),
        rightArr: kb.addKey(Phaser.Input.Keyboard.KeyCodes.RIGHT, false),
        keyR: kb.addKey(Phaser.Input.Keyboard.KeyCodes.R, false),
        keyG: kb.addKey(Phaser.Input.Keyboard.KeyCodes.G, false),
        keyEsc: kb.addKey(Phaser.Input.Keyboard.KeyCodes.ESC, false),
        keySpace: kb.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE, false),
      };

      this.keys.keyR.on('down', () => {
        this.reloadQueued = true;
      });
      this.keys.keyG.on('down', () => {
        this.grenadeQueued = true;
      });
      this.keys.keyEsc.on('down', () => {
        this.onPauseToggle?.();
      });
      this.keys.keySpace.on('down', () => {
        this.onPauseToggle?.();
      });
    }

    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
      const worldPt = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
      this.pointerWorldX = worldPt.x;
      this.pointerWorldY = worldPt.y;

      // Optional mobile drag along rail when touching lower rail zone
      if (
        pointer.isDown &&
        this.getSettings?.().mobileDragRail &&
        worldPt.y >= this.engine.world.railY - 52
      ) {
        this.dragRailActiveUntilMs = Date.now() + 140;
        this.engine.gun.setHorizontalPosition(worldPt.x);
      }
    });

    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (pointer.button !== 0 && !pointer.wasTouch) return;
      const worldPt = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
      this.pointerWorldX = worldPt.x;
      this.pointerWorldY = worldPt.y;

      // If mobile drag rail is enabled and player touches near the rail, move gun instead of firing
      if (
        pointer.wasTouch &&
        this.getSettings?.().mobileDragRail &&
        worldPt.y >= this.engine.world.railY - 52
      ) {
        this.dragRailActiveUntilMs = Date.now() + 140;
        this.engine.gun.setHorizontalPosition(worldPt.x);
        return;
      }

      if (this.engine?.getState() === 'Playing') {
        this.mouseFireDown = true;
        this.mouseFireQueued = true;
      }
    });

    this.input.on('pointerup', () => {
      this.mouseFireDown = false;
      this.dragRailActiveUntilMs = 0;
    });
  }

  public handleFxEvent(fx: VisualEffectEvent): void {
    const quality = this.getSettings?.().quality ?? 'high';
    const maxRings = quality === 'low' ? 6 : quality === 'medium' ? 12 : 22;

    switch (fx.type) {
      case 'muzzle-flash': {
        const currentWeapon = this.engine.weapons.getCurrentWeapon();
        this.recoilOffset = currentWeapon.visualProfile.recoilKickPx;
        this.audio?.playShoot(currentWeapon.weaponId);
        if (this.rings.length < maxRings) {
          const flashStyle = currentWeapon.visualProfile.muzzleFlashStyle;
          const endRadius =
            flashStyle === 'solar-flare'
              ? 30
              : flashStyle === 'plasma-star'
              ? 26
              : flashStyle === 'twin-spark'
              ? 24
              : 20;
          this.rings.push({
            x: fx.x,
            y: fx.y,
            startRadius: 4,
            endRadius,
            color: this.getHexColor(fx.colorHex),
            elapsedMs: 0,
            durationMs: flashStyle === 'solar-flare' ? 145 : 110,
            fillAlpha: flashStyle === 'diamond-pin' ? 0.55 : 0.42,
          });
        }
        break;
      }
      case 'arcade-tag': {
        this.audio?.playHit(fx.combo);
        if (fx.combo >= 3 && fx.combo % 3 === 0) {
          this.audio?.playComboBonus();
        }
        if (this.rings.length < maxRings) {
          this.rings.push({
            x: fx.x,
            y: fx.y,
            startRadius: 10,
            endRadius: fx.destroyed ? 48 : 30,
            color: fx.destroyed ? 0x10b981 : 0xf59e0b,
            elapsedMs: 0,
            durationMs: fx.destroyed ? 260 : 180,
            fillAlpha: fx.destroyed ? 0.25 : 0.15,
          });
        }
        const label =
          fx.combo >= 3
            ? `+${fx.points}  x${fx.combo}`
            : fx.destroyed
            ? `+${fx.points}`
            : `TAG +${fx.points}`;
        this.spawnPopup(fx.x, fx.y - 16, label, fx.destroyed ? '#34D399' : '#FBBF24');
        break;
      }
      case 'miss-puff': {
        this.audio?.playMiss();
        break;
      }
      case 'aim-rejected': {
        this.audio?.playAimRejected();
        this.spawnPopup(fx.x, Math.min(fx.y, this.engine.world.railY - 24), 'AIM ABOVE RAIL', '#F87171');
        break;
      }
      case 'grenade-launch': {
        this.audio?.playGrenadeLaunch();
        break;
      }
      case 'grenade-blast': {
        this.audio?.playGrenadeDetonate();
        this.rings.push({
          x: fx.x,
          y: fx.y,
          startRadius: 18,
          endRadius: fx.radius,
          color: 0xf97316,
          elapsedMs: 0,
          durationMs: 380,
          fillAlpha: 0.28,
        });
        this.spawnPopup(
          fx.x,
          fx.y - 24,
          fx.affectedCount > 0 ? `BLAST x${fx.affectedCount}` : 'BLAST',
          '#FB923C'
        );
        break;
      }
      case 'grenade-replenish': {
        this.audio?.playComboBonus();
        this.spawnPopup(fx.x, fx.y, '+1 GRENADE', '#38BDF8');
        break;
      }
      case 'reload-start': {
        this.audio?.playReload();
        break;
      }
      case 'escape-alert': {
        this.spawnPopup(
          Math.max(90, Math.min(this.engine.world.width - 90, fx.x)),
          Math.max(80, Math.min(this.engine.world.railY - 60, fx.y)),
          'ESCAPED',
          '#FCA5A5'
        );
        break;
      }
      case 'wave-advance': {
        this.audio?.playComboBonus();
        const isMarathon = this.engine.getSessionKind() === 'endless-marathon';
        this.spawnPopup(
          this.engine.world.width * 0.5,
          Math.max(105, this.engine.world.height * 0.2),
          `WAVE ${fx.waveNumber} · ${fx.label.toUpperCase()}`,
          isMarathon ? '#C4B5FD' : '#FDBA74'
        );
        break;
      }
    }
  }

  private spawnPopup(x: number, y: number, text: string, color: string): void {
    const quality = this.getSettings?.().quality ?? 'high';
    const maxPopups = quality === 'low' ? 6 : 16;
    if (this.popups.length >= maxPopups) {
      const oldest = this.popups.shift();
      oldest?.text.destroy();
    }

    const obj = this.add
      .text(x, y, text, {
        fontFamily: 'system-ui, -apple-system, "Segoe UI", sans-serif',
        fontSize: '18px',
        fontStyle: 'bold',
        color,
        stroke: '#0B1220',
        strokeThickness: 4,
      })
      .setOrigin(0.5, 0.5)
      .setDepth(45);

    this.popups.push({
      text: obj,
      vy: -52,
      lifeMs: 0,
      maxLifeMs: 680,
    });
  }

  public update(_time: number, delta: number): void {
    if (!this.engine) return;

    const sessionKind = this.engine.getSessionKind();
    if (sessionKind !== 'campaign') {
      const survCfg = this.engine.getActiveSurvivalConfig();
      const waveNum = this.engine.getHudSnapshot().waveNumber;
      const backdropKey = `${sessionKind}-phase-${Math.ceil(waveNum / 2)}`;
      if (this.currentBackdropKey !== backdropKey) {
        this.drawSurvivalBackdrop(survCfg?.modeId ?? 'survival-rush', waveNum);
      }
    } else {
      const activeLvl = this.engine.getActiveLevel();
      const activeMode: ModeId = activeLvl?.modeId ?? 'animal-kingdom';
      const activeLevelNum = activeLvl?.levelNumber ?? 1;
      const activeChapterNum = activeLvl?.chapterNumber ?? 1;
      const backdropKey = `${activeMode}-ch${activeChapterNum}`;
      if (this.currentBackdropKey !== backdropKey) {
        this.drawBackdrop(activeMode, activeLevelNum);
      }
    }

    // Gather normalized movement + action inputs with priority override:
    // Keyboard / Touch Pads > Drag Rail > Mobile Motion Tilt
    const leftDown =
      Boolean(this.keys?.leftA?.isDown || this.keys?.leftArr?.isDown || this.mobileInput?.leftHeld);
    const rightDown =
      Boolean(this.keys?.rightD?.isDown || this.keys?.rightArr?.isDown || this.mobileInput?.rightHeld);
    const manualMoveDirection = (rightDown ? 1 : 0) - (leftDown ? 1 : 0);
    const dragRailActive = this.dragRailActiveUntilMs > Date.now();
    const motionMoveDirection =
      manualMoveDirection === 0 && !dragRailActive
        ? this.getMotionMoveDirection?.() ?? 0
        : 0;
    const moveDirection =
      manualMoveDirection !== 0 ? manualMoveDirection : motionMoveDirection;

    const fireTriggered = this.mouseFireQueued || Boolean(this.mobileInput?.fireQueued);
    const fireHeld = this.mouseFireDown || Boolean(this.mobileInput?.fireHeld);
    const reloadTriggered = this.reloadQueued || Boolean(this.mobileInput?.reloadQueued);
    const grenadeTriggered = this.grenadeQueued || Boolean(this.mobileInput?.grenadeQueued);

    this.mouseFireQueued = false;
    this.reloadQueued = false;
    this.grenadeQueued = false;
    if (this.mobileInput) {
      this.mobileInput.fireQueued = false;
      this.mobileInput.reloadQueued = false;
      this.mobileInput.grenadeQueued = false;
    }

    this.engine.step(delta, {
      moveDirection,
      aimWorldX: this.pointerWorldX,
      aimWorldY: this.pointerWorldY,
      fireTriggered,
      fireHeld,
      reloadTriggered,
      grenadeTriggered,
    });

    // Visual recoil decay (only while Playing)
    if (this.engine.getState() === 'Playing') {
      this.recoilOffset = Math.max(0, this.recoilOffset - delta * 0.06);
      this.updateEffects(Math.min(delta, this.engine.world.maxDeltaMs));
    }

    this.renderTargets();
    this.renderEntities();
    this.renderGunAndAim();
    this.renderRings();

    // Sync HUD at ~20Hz to keep React ultra-fast without per-frame overhead
    this.hudSyncAccumMs += delta;
    if (this.hudSyncAccumMs >= 50) {
      this.hudSyncAccumMs = 0;
      this.onHudSync?.();
    }
  }

  private drawBackdrop(modeId: ModeId, levelNumber: number): void {
    const chapter = getChapterForLevel(modeId, levelNumber);
    this.currentBackdropKey = `${modeId}-ch${chapter.chapterNumber}`;
    const theme = chapter.theme;
    const g = this.bgGraphics;
    const w = this.engine?.world.width ?? 1280;
    const h = this.engine?.world.height ?? 720;
    const railY = this.engine?.world.railY ?? 648;
    const originY = railY + (this.engine?.world.gunOriginOffsetY ?? -22);

    g.clear();

    // 1. Multi-stop 2.5D illustrated sky gradient
    const topColor = Phaser.Display.Color.HexStringToColor(theme.skyTop);
    const botColor = Phaser.Display.Color.HexStringToColor(theme.skyBottom);
    const steps = 18;
    const skyH = railY - 30;
    for (let i = 0; i < steps; i++) {
      const col = Phaser.Display.Color.Interpolate.ColorWithColor(topColor, botColor, steps - 1, i);
      const hex = Phaser.Display.Color.GetColor(col.r, col.g, col.b);
      g.fillStyle(hex, 1);
      g.fillRect(0, (skyH / steps) * i, w, skyH / steps + 2);
    }

    const horizonCol = this.getHexColor(theme.horizonColor);
    const midCol = this.getHexColor(theme.midgroundColor);
    const groundCol = this.getHexColor(theme.groundColor);
    const accentCol = this.getHexColor(theme.accentColor);

    // 2. Celestial accent (sun, twilight orb, or arctic aurora ribbons)
    const sunX = modeId === 'animal-kingdom' ? w * 0.78 : w * 0.22;
    const sunY = Math.max(118, Math.min(205, skyH * 0.24));
    if (theme.atmosphereType === 'arctic-frontier') {
      // Aurora ribbons
      g.fillStyle(0x38bdf8, 0.14);
      g.fillEllipse(w * 0.35, skyH * 0.22, w * 0.55, 70);
      g.fillStyle(0x34d399, 0.14);
      g.fillEllipse(w * 0.65, skyH * 0.28, w * 0.5, 62);
    } else if (
      theme.atmosphereType === 'fantasy-garden-finale' ||
      theme.atmosphereType === 'animal-finale'
    ) {
      // Starlight + radiant moon/sunset halo
      g.fillStyle(0xffffff, 0.35);
      for (let s = 0; s < 18; s++) {
        const sx = ((s * 173 + 47) % 100) * 0.01 * w;
        const sy = ((s * 97 + 19) % 45) * 0.01 * skyH + 24;
        g.fillCircle(sx, sy, s % 3 === 0 ? 2.4 : 1.5);
      }
      g.fillStyle(horizonCol, 0.26);
      g.fillCircle(sunX, sunY, 92);
      g.fillStyle(0xffffff, 0.2);
      g.fillCircle(sunX, sunY, 50);
    } else {
      g.fillStyle(horizonCol, 0.24);
      g.fillCircle(sunX, sunY, 88);
      g.fillStyle(0xffffff, 0.18);
      g.fillCircle(sunX, sunY, 48);
    }

    // Soft stylized clouds for daytime/sunset chapters
    if (
      theme.atmosphereType === 'sunny-orchard' ||
      theme.atmosphereType === 'tropical-paradise' ||
      theme.atmosphereType === 'vegetable-farm' ||
      theme.atmosphereType === 'green-forest'
    ) {
      g.fillStyle(0xffffff, 0.14);
      for (let c = 0; c < 4; c++) {
        const cx = ((c * 29 + 12) % 92) * 0.01 * w;
        const cy = 96 + (c % 2) * 44;
        g.fillEllipse(cx, cy, 118, 34);
        g.fillEllipse(cx + 34, cy - 10, 74, 28);
      }
    }

    // 3. Far layered 2.5D horizon silhouette
    const ridgeStep = Math.max(72, Math.round(w / 9));
    g.fillStyle(horizonCol, 0.34);
    g.beginPath();
    g.moveTo(0, railY - 36);
    for (let x = 0; x <= w + ridgeStep; x += ridgeStep) {
      const clampedX = Math.min(w, x);
      let ridge = Math.sin(clampedX * 0.0075 + chapter.chapterNumber) * 34 + 78;
      if (theme.atmosphereType === 'arctic-frontier' || theme.atmosphereType === 'animal-finale') {
        ridge = Math.round(x / ridgeStep) % 2 === 0 ? 128 : 68;
      } else if (theme.atmosphereType === 'savannah-adventure') {
        ridge = Math.round(x / ridgeStep) % 3 === 0 ? 94 : 62;
      }
      g.lineTo(clampedX, railY - ridge);
    }
    g.lineTo(w, railY);
    g.lineTo(0, railY);
    g.closePath();
    g.fillPath();

    // 4. Midground 2.5D biome landmarks (pines, acacias, palms, orchard trees, farm barns, peaks)
    g.fillStyle(midCol, 0.58);
    g.beginPath();
    g.moveTo(0, railY - 26);
    for (let x = 0; x <= w + 90; x += 90) {
      const cx = Math.min(w, x);
      const hill = Math.cos(cx * 0.01 + chapter.chapterNumber * 1.4) * 20 + 48;
      g.lineTo(cx, railY - hill);
    }
    g.lineTo(w, railY);
    g.lineTo(0, railY);
    g.closePath();
    g.fillPath();

    const landmarkCount = Math.max(5, Math.floor(w / 220));
    for (let i = 0; i < landmarkCount; i++) {
      const lx = ((i + 0.5) / landmarkCount) * w;
      const ly = railY - 36;
      if (theme.atmosphereType === 'green-forest') {
        // Layered pine silhouettes
        g.fillStyle(midCol, 0.8);
        g.fillTriangle(lx, ly - 74, lx - 28, ly, lx + 28, ly);
        g.fillTriangle(lx, ly - 94, lx - 20, ly - 32, lx + 20, ly - 32);
      } else if (theme.atmosphereType === 'savannah-adventure') {
        // Flat-top acacia trees
        g.fillStyle(midCol, 0.78);
        g.fillRect(lx - 4, ly - 52, 8, 52);
        g.fillEllipse(lx, ly - 54, 78, 22);
      } else if (theme.atmosphereType === 'wild-jungle') {
        // Broad jungle palms & hanging foliage
        g.fillStyle(midCol, 0.8);
        g.fillCircle(lx, ly - 32, 34);
        g.fillCircle(lx + 24, ly - 18, 26);
        g.fillStyle(accentCol, 0.18);
        g.fillRect(lx - 2, 0, 3, 72 + (i % 3) * 28);
      } else if (theme.atmosphereType === 'arctic-frontier') {
        // Crystalline glacial spires
        g.fillStyle(0xbae6fd, 0.28);
        g.fillTriangle(lx, ly - 88, lx - 36, ly, lx + 36, ly);
        g.fillStyle(0xffffff, 0.2);
        g.fillTriangle(lx, ly - 88, lx, ly, lx + 22, ly);
      } else if (theme.atmosphereType === 'sunny-orchard') {
        // Fruit orchard tree canopies with subtle fruit accents
        g.fillStyle(0x78350f, 0.65);
        g.fillRect(lx - 5, ly - 38, 10, 38);
        g.fillStyle(midCol, 0.85);
        g.fillCircle(lx, ly - 52, 30);
        g.fillStyle(0xfef08a, 0.5);
        g.fillCircle(lx - 10, ly - 56, 4);
        g.fillCircle(lx + 12, ly - 48, 4);
      } else if (theme.atmosphereType === 'tropical-paradise') {
        // Curved palm trunks + fronds
        g.fillStyle(0x78350f, 0.6);
        g.fillRect(lx - 4, ly - 64, 8, 64);
        g.fillStyle(midCol, 0.85);
        g.fillEllipse(lx - 20, ly - 64, 42, 12);
        g.fillEllipse(lx + 20, ly - 64, 42, 12);
        g.fillEllipse(lx, ly - 74, 38, 12);
      } else if (theme.atmosphereType === 'vegetable-farm' && i === 1) {
        // Iconic red cartoon farm barn silhouette
        g.fillStyle(0x991b1b, 0.78);
        g.fillRect(lx - 34, ly - 48, 68, 48);
        g.fillTriangle(lx - 40, ly - 48, lx, ly - 76, lx + 40, ly - 48);
        g.fillStyle(0xfef3c7, 0.55);
        g.fillRect(lx - 10, ly - 24, 20, 24);
      } else if (theme.atmosphereType === 'harvest-valley') {
        // Golden hay bales & sunset trees
        g.fillStyle(0xd97706, 0.65);
        g.fillRoundedRect(lx - 22, ly - 26, 44, 26, 8);
      } else if (
        theme.atmosphereType === 'fantasy-garden-finale' ||
        theme.atmosphereType === 'animal-finale'
      ) {
        // Illuminated botanical/canyon arches
        g.lineStyle(3, accentCol, 0.35);
        g.strokeCircle(lx, ly - 24, 34);
      }
    }

    // 5. Lower deck behind gun rail (extends cleanly to full bottom edge)
    g.fillStyle(groundCol, 0.95);
    g.fillRect(0, railY - 34, w, Math.max(80, h - (railY - 34) + 16));
    g.fillStyle(accentCol, 0.18);
    g.fillRect(0, railY - 34, w, 3);

    // 6. Upper 180-degree horizontal firing plane guideline
    g.lineStyle(1.5, 0xf8fafc, 0.22);
    for (let x = 28; x < w - 28; x += 22) {
      g.beginPath();
      g.moveTo(x, originY);
      g.lineTo(x + 11, originY);
      g.strokePath();
    }

    // 7. Metallic bounded movement rail
    const railMinX = this.engine?.world.railMinX ?? 96;
    const railMaxX = this.engine?.world.railMaxX ?? 1184;
    const railColor = this.getHexColor(theme.railColor);
    g.fillStyle(railColor, 1);
    g.fillRoundedRect(railMinX - 18, railY - 7, railMaxX - railMinX + 36, 18, 9);
    g.lineStyle(2, 0x94a3b8, 0.45);
    g.strokeRoundedRect(railMinX - 18, railY - 7, railMaxX - railMinX + 36, 18, 9);

    // Inner track groove
    g.fillStyle(0x0f172a, 0.72);
    g.fillRoundedRect(railMinX, railY - 2, railMaxX - railMinX, 6, 3);

    // Rail boundary stop bumpers
    g.fillStyle(accentCol, 0.92);
    g.fillRoundedRect(railMinX - 16, railY - 12, 10, 28, 3);
    g.fillRoundedRect(railMaxX + 6, railY - 12, 10, 28, 3);
  }

  /**
   * Dedicated 2.5D arcade backdrops for Survival Rush (Sunset Arena)
   * and Endless Marathon (Twilight Coliseum).
   */
  private drawSurvivalBackdrop(modeKey: string, waveNumber: number): void {
    if (modeKey === 'endless-marathon') {
      this.drawEndlessMarathonBackdrop(waveNumber);
      return;
    }

    const phase = Math.max(1, Math.min(5, Math.ceil(waveNumber / 2)));
    this.currentBackdropKey = `${modeKey}-phase-${phase}`;
    const g = this.bgGraphics;
    const w = this.engine?.world.width ?? 1280;
    const h = this.engine?.world.height ?? 720;
    const railY = this.engine?.world.railY ?? 648;
    const originY = railY + (this.engine?.world.gunOriginOffsetY ?? -22);

    g.clear();

    // Progressive Sunset Arena palette across the 5 timed phases
    const topPalette = ['#2A0F3B', '#3B1136', '#4C1D24', '#431407', '#2E1065'];
    const botPalette = ['#EA580C', '#F97316', '#DC2626', '#E11D48', '#F59E0B'];
    const topColor = Phaser.Display.Color.HexStringToColor(topPalette[phase - 1]);
    const botColor = Phaser.Display.Color.HexStringToColor(botPalette[phase - 1]);
    const steps = 18;
    const skyH = railY - 30;
    for (let i = 0; i < steps; i++) {
      const col = Phaser.Display.Color.Interpolate.ColorWithColor(topColor, botColor, steps - 1, i);
      g.fillStyle(Phaser.Display.Color.GetColor(col.r, col.g, col.b), 1);
      g.fillRect(0, (skyH / steps) * i, w, skyH / steps + 2);
    }

    // Setting festival sun & twilight stars
    const sunX = w * 0.5;
    const sunY = Math.max(130, Math.min(240, skyH * 0.34));
    g.fillStyle(0xfef08a, 0.16);
    g.fillCircle(sunX, sunY, 128);
    g.fillStyle(0xfdba74, 0.28);
    g.fillCircle(sunX, sunY, 84);
    g.fillStyle(0xfef9c3, 0.45);
    g.fillCircle(sunX, sunY, 46);

    g.fillStyle(0xffffff, 0.32);
    for (let s = 0; s < 16; s++) {
      const sx = ((s * 149 + 31) % 98) * 0.01 * w;
      const sy = ((s * 83 + 17) % 34) * 0.01 * skyH + 18;
      g.fillCircle(sx, sy, s % 3 === 0 ? 2.2 : 1.4);
    }

    // Far canyon mesas & stadium arches
    g.fillStyle(0x7c2d12, 0.46);
    g.beginPath();
    g.moveTo(0, railY - 32);
    const step = Math.max(76, Math.round(w / 10));
    for (let x = 0; x <= w + step; x += step) {
      const cx = Math.min(w, x);
      const ridge = Math.round(x / step) % 2 === 0 ? 96 : 64;
      g.lineTo(cx, railY - ridge);
    }
    g.lineTo(w, railY);
    g.lineTo(0, railY);
    g.closePath();
    g.fillPath();

    // Arena grandstand pillars & warm festival pennants
    g.fillStyle(0x431407, 0.72);
    g.fillRect(0, railY - 54, w, 24);
    const pillarCount = Math.max(6, Math.floor(w / 200));
    for (let i = 0; i < pillarCount; i++) {
      const px = ((i + 0.5) / pillarCount) * w;
      g.fillStyle(0x270e07, 0.85);
      g.fillRoundedRect(px - 10, railY - 94, 20, 64, 4);
      g.fillStyle(0xf97316, 0.82);
      g.fillCircle(px, railY - 96, 6);
    }

    // Lower deck behind gun rail
    g.fillStyle(0x1c1917, 0.96);
    g.fillRect(0, railY - 34, w, Math.max(80, h - (railY - 34) + 16));
    g.fillStyle(0xf97316, 0.35);
    g.fillRect(0, railY - 34, w, 3);

    // Upper 180-degree horizontal firing plane guideline
    g.lineStyle(1.5, 0xfef3c7, 0.25);
    for (let x = 28; x < w - 28; x += 22) {
      g.beginPath();
      g.moveTo(x, originY);
      g.lineTo(x + 11, originY);
      g.strokePath();
    }

    // Metallic Sunset Arena movement rail
    const railMinX = this.engine?.world.railMinX ?? 96;
    const railMaxX = this.engine?.world.railMaxX ?? 1184;
    g.fillStyle(0x334155, 1);
    g.fillRoundedRect(railMinX - 18, railY - 7, railMaxX - railMinX + 36, 18, 9);
    g.lineStyle(2, 0xfb923c, 0.55);
    g.strokeRoundedRect(railMinX - 18, railY - 7, railMaxX - railMinX + 36, 18, 9);
    g.fillStyle(0x0f172a, 0.78);
    g.fillRoundedRect(railMinX, railY - 2, railMaxX - railMinX, 6, 3);
    g.fillStyle(0xf97316, 0.95);
    g.fillRoundedRect(railMinX - 16, railY - 12, 10, 28, 3);
    g.fillRoundedRect(railMaxX + 6, railY - 12, 10, 28, 3);
  }

  /**
   * Dedicated Twilight Coliseum 2.5D illustrated backdrop for Endless Marathon.
   * Deep starlight-indigo palette shifts smoothly across escalating intensity tiers.
   */
  private drawEndlessMarathonBackdrop(waveNumber: number): void {
    const tier = Math.max(1, Math.min(6, Math.ceil(waveNumber / 2)));
    this.currentBackdropKey = `endless-marathon-phase-${tier}`;
    const g = this.bgGraphics;
    const w = this.engine?.world.width ?? 1280;
    const h = this.engine?.world.height ?? 720;
    const railY = this.engine?.world.railY ?? 648;
    const originY = railY + (this.engine?.world.gunOriginOffsetY ?? -22);

    g.clear();

    const topPalette = ['#090D24', '#0F1033', '#16103A', '#1E1142', '#261147', '#2E104E'];
    const botPalette = ['#312E81', '#4338CA', '#5B21B6', '#6D28D9', '#7E22CE', '#9333EA'];
    const topColor = Phaser.Display.Color.HexStringToColor(topPalette[tier - 1]);
    const botColor = Phaser.Display.Color.HexStringToColor(botPalette[tier - 1]);
    const steps = 18;
    const skyH = railY - 30;
    for (let i = 0; i < steps; i++) {
      const col = Phaser.Display.Color.Interpolate.ColorWithColor(topColor, botColor, steps - 1, i);
      g.fillStyle(Phaser.Display.Color.GetColor(col.r, col.g, col.b), 1);
      g.fillRect(0, (skyH / steps) * i, w, skyH / steps + 2);
    }

    // Starlight moon & constellation sparkles
    const moonX = w * 0.22;
    const moonY = Math.max(115, Math.min(210, skyH * 0.26));
    g.fillStyle(0xc4b5fd, 0.16);
    g.fillCircle(moonX, moonY, 108);
    g.fillStyle(0xddd6fe, 0.28);
    g.fillCircle(moonX, moonY, 66);
    g.fillStyle(0xf5f3ff, 0.58);
    g.fillCircle(moonX, moonY, 34);

    g.fillStyle(0xe0e7ff, 0.42);
    for (let s = 0; s < 26; s++) {
      const sx = ((s * 167 + 23) % 98) * 0.01 * w;
      const sy = ((s * 79 + 13) % 44) * 0.01 * skyH + 16;
      g.fillCircle(sx, sy, s % 4 === 0 ? 2.4 : 1.4);
    }

    // Distant twilight coliseum wall & classic amphitheater arches
    g.fillStyle(0x1e1b4b, 0.62);
    g.fillRect(0, railY - 108, w, 76);

    const archCount = Math.max(6, Math.floor(w / 140));
    const archSpan = w / archCount;
    for (let i = 0; i < archCount; i++) {
      const cx = (i + 0.5) * archSpan;
      g.fillStyle(0x0f172a, 0.72);
      g.fillRoundedRect(cx - 24, railY - 94, 48, 62, 22);
      g.lineStyle(2, 0x8b5cf6, 0.42);
      g.strokeRoundedRect(cx - 24, railY - 94, 48, 62, 22);
      // Warm torch brazier glow on pillars
      g.fillStyle(0xc084fc, 0.8);
      g.fillCircle(cx - archSpan * 0.5, railY - 106, 5);
    }

    // Lower deck behind gun rail
    g.fillStyle(0x0f172a, 0.97);
    g.fillRect(0, railY - 34, w, Math.max(80, h - (railY - 34) + 16));
    g.fillStyle(0x8b5cf6, 0.42);
    g.fillRect(0, railY - 34, w, 3);

    // Upper 180-degree horizontal firing plane guideline
    g.lineStyle(1.5, 0xe0e7ff, 0.25);
    for (let x = 28; x < w - 28; x += 22) {
      g.beginPath();
      g.moveTo(x, originY);
      g.lineTo(x + 11, originY);
      g.strokePath();
    }

    // Metallic Twilight Coliseum movement rail
    const railMinX = this.engine?.world.railMinX ?? 96;
    const railMaxX = this.engine?.world.railMaxX ?? 1184;
    g.fillStyle(0x312e81, 1);
    g.fillRoundedRect(railMinX - 18, railY - 7, railMaxX - railMinX + 36, 18, 9);
    g.lineStyle(2, 0xa78bfa, 0.6);
    g.strokeRoundedRect(railMinX - 18, railY - 7, railMaxX - railMinX + 36, 18, 9);
    g.fillStyle(0x0f172a, 0.8);
    g.fillRoundedRect(railMinX, railY - 2, railMaxX - railMinX, 6, 3);
    g.fillStyle(0x8b5cf6, 0.95);
    g.fillRoundedRect(railMinX - 16, railY - 12, 10, 28, 3);
    g.fillRoundedRect(railMaxX + 6, railY - 12, 10, 28, 3);
  }

  private renderTargets(): void {
    const activeTargets = this.engine.targets.getActiveTargets();
    const activeIds = this.activeTargetIds;
    activeIds.clear();

    for (const t of activeTargets) {
      activeIds.add(t.instanceId);
      let entry = this.targetSprites.get(t.instanceId);
      if (!entry) {
        entry = this.targetSpritePool.find((e) => e.assignedId === null) ?? this.createTargetPoolEntry();
        if (!this.targetSpritePool.includes(entry)) {
          this.targetSpritePool.push(entry);
        }
        entry.assignedId = t.instanceId;
        entry.sprite.setTexture(t.definition.assetKey);
        const scale = (t.radius * 2.25) / 96;
        entry.sprite.setScale(scale);
        entry.container.setVisible(true);
        this.targetSprites.set(t.instanceId, entry);
      }

      const bob = Math.sin(t.ageSec * 6.5 + t.wavePhase) * 3.5;
      entry.container.setPosition(t.x, t.y + bob);
      entry.sprite.setFlipX(t.facingLeft);

      // Subtle tilt based on vertical velocity
      entry.sprite.setRotation(Phaser.Math.Clamp(t.vy * 0.0005, -0.22, 0.22));

      if (t.hitFlashMs > 0) {
        entry.sprite.setTint(0xfef08a);
      } else {
        entry.sprite.clearTint();
      }

      // High-contrast dark-framed segmented HP bar positioned cleanly above target top edge
      const showHp = t.maxHp > 1;
      const barY = -Math.max(36, Math.round(t.radius * 1.12) + 8);
      entry.hpBg.setVisible(showHp);
      entry.hpBorder.setVisible(showHp);
      if (showHp) {
        const totalSegs = Math.min(3, Math.max(2, t.maxHp));
        const totalWidth = totalSegs === 2 ? 38 : 52;
        const segW = totalSegs === 2 ? 15 : 14;
        const gap = 3;
        const startX = -((totalSegs * segW + (totalSegs - 1) * gap) / 2) + segW / 2;
        const activeColor = t.hp === 1 ? 0xef4444 : t.hp < t.maxHp ? 0xf59e0b : 0x10b981;

        entry.hpBg.setPosition(0, barY);
        entry.hpBg.setSize(totalWidth, 10);
        entry.hpBorder.setPosition(0, barY);
        entry.hpBorder.setSize(totalWidth, 10);

        for (let i = 0; i < entry.hpSegments.length; i++) {
          const seg = entry.hpSegments[i];
          if (i < totalSegs) {
            seg.setVisible(true);
            seg.setPosition(startX + i * (segW + gap), barY);
            seg.setSize(segW, 6);
            seg.fillColor = i < t.hp ? activeColor : 0x1e293b;
          } else {
            seg.setVisible(false);
          }
        }
      } else {
        for (const seg of entry.hpSegments) {
          seg.setVisible(false);
        }
      }

      // Visual rising indicator while lower-origin target is entering upper arc
      entry.lowerTag.setPosition(0, showHp ? barY - 11 : barY);
      entry.lowerTag.setVisible(!t.enteredReachableZone);
    }

    // Recycle sprites for targets no longer active
    for (const [id, entry] of this.targetSprites.entries()) {
      if (!activeIds.has(id)) {
        entry.assignedId = null;
        entry.container.setVisible(false);
        this.targetSprites.delete(id);
      }
    }
  }

  private renderEntities(): void {
    const g = this.entityGraphics;
    g.clear();

    // 1. Projectiles — visually differentiated trails per weapon (identical hitbox & speed)
    for (const p of this.engine.projectiles.getActiveProjectiles()) {
      const col = this.getHexColor(p.colorHex);
      const weaponDef = WEAPON_MAP[p.weaponId];
      const trailStyle = weaponDef?.visualProfile.trailStyle ?? 'classic';
      const speed = Math.hypot(p.vx, p.vy) || 1;
      const nx = p.vx / speed;
      const ny = p.vy / speed;
      const px = -ny;
      const py = nx;

      if (trailStyle === 'twin-streak') {
        g.lineStyle(3, col, 0.55);
        g.beginPath();
        g.moveTo(p.x + px * 3, p.y + py * 3);
        g.lineTo(p.x - nx * 24 + px * 3, p.y - ny * 24 + py * 3);
        g.moveTo(p.x - px * 3, p.y - py * 3);
        g.lineTo(p.x - nx * 24 - px * 3, p.y - ny * 24 - py * 3);
        g.strokePath();
      } else if (trailStyle === 'dashed-bolt') {
        g.lineStyle(4, col, 0.65);
        g.beginPath();
        g.moveTo(p.x - nx * 4, p.y - ny * 4);
        g.lineTo(p.x - nx * 13, p.y - ny * 13);
        g.moveTo(p.x - nx * 18, p.y - ny * 18);
        g.lineTo(p.x - nx * 26, p.y - ny * 26);
        g.strokePath();
      } else if (trailStyle === 'needle-beam') {
        g.lineStyle(2.5, 0xe0f2fe, 0.8);
        g.beginPath();
        g.moveTo(p.x, p.y);
        g.lineTo(p.x - nx * 32, p.y - ny * 32);
        g.strokePath();
      } else if (trailStyle === 'energy-ribbon') {
        g.lineStyle(7, col, 0.35);
        g.beginPath();
        g.moveTo(p.x, p.y);
        g.lineTo(p.x - nx * 28, p.y - ny * 28);
        g.strokePath();
        g.lineStyle(2.5, 0xf3e8ff, 0.9);
        g.beginPath();
        g.moveTo(p.x, p.y);
        g.lineTo(p.x - nx * 22, p.y - ny * 22);
        g.strokePath();
      } else if (trailStyle === 'gilded-comet') {
        g.lineStyle(8, 0xfacc15, 0.38);
        g.beginPath();
        g.moveTo(p.x, p.y);
        g.lineTo(p.x - nx * 32, p.y - ny * 32);
        g.strokePath();
        g.lineStyle(3, 0xffffff, 0.95);
        g.beginPath();
        g.moveTo(p.x, p.y);
        g.lineTo(p.x - nx * 24, p.y - ny * 24);
        g.strokePath();
      } else {
        g.lineStyle(5, col, 0.48);
        g.beginPath();
        g.moveTo(p.x, p.y);
        g.lineTo(p.x - nx * 22, p.y - ny * 22);
        g.strokePath();
      }

      g.fillStyle(0xffffff, 1);
      g.fillCircle(p.x, p.y, p.radius * 0.72);
      g.lineStyle(2.5, col, 1);
      g.strokeCircle(p.x, p.y, p.radius);
    }

    // 2. Active lobbed grenades + preview blast radius circle
    for (const gr of this.engine.grenades.getActiveGrenades()) {
      const progress = Math.min(1, gr.elapsedMs / Math.max(1, gr.detonationDelayMs));
      // Target blast radius preview
      g.lineStyle(2, 0xf97316, 0.35 + progress * 0.5);
      g.strokeCircle(gr.targetX, gr.targetY, gr.radius);
      g.fillStyle(0xf97316, 0.08 + progress * 0.12);
      g.fillCircle(gr.targetX, gr.targetY, gr.radius * progress);

      // Grenade canister in flight
      g.fillStyle(0x1e293b, 1);
      g.fillCircle(gr.x, gr.y, 10);
      g.lineStyle(2.5, 0xf97316, 1);
      g.strokeCircle(gr.x, gr.y, 10);
      g.fillStyle(0xfacc15, 1);
      g.fillCircle(gr.x, gr.y - 3, 3);
    }
  }

  private renderGunAndAim(): void {
    const g = this.gunGraphics;
    g.clear();

    const gunX = this.engine.gun.x;
    const gunY = this.engine.gun.y;
    const originX = this.engine.gun.firingOriginX;
    const originY = this.engine.gun.firingOriginY;
    const aim = this.engine.getAimState();
    const weapon = this.engine.weapons.getCurrentWeapon();
    const accent = this.getHexColor(weapon.accentHex);

    // 1. Optional aim guide line & precision reticle (only when Playing or Ready)
    const showGuide = this.getSettings?.().aimGuideEnabled ?? true;
    const state = this.engine.getState();
    if (state === 'Playing' || state === 'Ready') {
      if (aim.isValidUpperArc) {
        if (showGuide) {
          g.lineStyle(1.5, accent, 0.32);
          const dist = Math.hypot(aim.targetWorldX - originX, aim.targetWorldY - originY);
          const steps = Math.min(18, Math.floor(dist / 26));
          for (let i = 2; i < steps; i += 2) {
            const d0 = i * 26;
            const d1 = Math.min(dist, (i + 1) * 26);
            g.beginPath();
            g.moveTo(originX + aim.dirX * d0, originY + aim.dirY * d0);
            g.lineTo(originX + aim.dirX * d1, originY + aim.dirY * d1);
            g.strokePath();
          }
        }

        // Crisp tactical reticle
        const rx = aim.targetWorldX;
        const ry = aim.targetWorldY;
        g.lineStyle(2, 0xf8fafc, 0.9);
        g.strokeCircle(rx, ry, 14);
        g.lineStyle(2, accent, 0.95);
        g.beginPath();
        g.moveTo(rx - 20, ry); g.lineTo(rx - 9, ry);
        g.moveTo(rx + 9, ry); g.lineTo(rx + 20, ry);
        g.moveTo(rx, ry - 20); g.lineTo(rx, ry - 9);
        g.moveTo(rx, ry + 9); g.lineTo(rx, ry + 20);
        g.strokePath();
      } else {
        // Non-hue-only visual feedback: crossed red circle below plane
        const rx = aim.targetWorldX;
        const ry = aim.targetWorldY;
        g.lineStyle(2.5, 0xef4444, 0.9);
        g.strokeCircle(rx, ry, 13);
        g.beginPath();
        g.moveTo(rx - 9, ry - 9); g.lineTo(rx + 9, ry + 9);
        g.moveTo(rx + 9, ry - 9); g.lineTo(rx - 9, ry + 9);
        g.strokePath();
      }
    }

    // 2. Rotating barrel (6 distinct weapon silhouettes; strictly visual differentiation)
    const cos = Math.cos(aim.angleRad);
    const sin = Math.sin(aim.angleRad);
    const px = -sin;
    const py = cos;
    const silhouette = weapon.visualProfile.silhouette;
    const bodyColor = this.getHexColor(weapon.visualProfile.bodyHex);
    const secondaryColor = this.getHexColor(weapon.visualProfile.secondaryHex);
    const len =
      silhouette === 'precision'
        ? 56
        : silhouette === 'elite' || silhouette === 'advanced'
        ? 54
        : silhouette === 'rapid'
        ? 42
        : 46;
    const kick = this.recoilOffset;

    const drawBarrelTube = (
      lateral: number,
      width: number,
      color: number,
      tubeLen = len,
      startOffset = 0
    ): void => {
      const sx = originX + px * lateral + cos * (startOffset - kick);
      const sy = originY + py * lateral + sin * (startOffset - kick);
      const ex = sx + cos * tubeLen;
      const ey = sy + sin * tubeLen;
      g.lineStyle(width + 4, 0x0f172a, 1);
      g.beginPath();
      g.moveTo(sx, sy);
      g.lineTo(ex, ey);
      g.strokePath();
      g.lineStyle(width, color, 1);
      g.beginPath();
      g.moveTo(sx, sy);
      g.lineTo(ex, ey);
      g.strokePath();
    };

    if (silhouette === 'double-barrel') {
      drawBarrelTube(-6.5, 6.5, 0xd6d3d1);
      drawBarrelTube(6.5, 6.5, 0xd6d3d1);
      drawBarrelTube(0, 4, accent, 22, 8);
    } else if (silhouette === 'rapid') {
      drawBarrelTube(0, 12, 0x64748b, 36);
      drawBarrelTube(0, 5, accent, 42);
      drawBarrelTube(-6, 3, secondaryColor, 26, 6);
      drawBarrelTube(6, 3, secondaryColor, 26, 6);
    } else if (silhouette === 'precision') {
      drawBarrelTube(0, 7, 0xe2e8f0, 56);
      drawBarrelTube(0, 3, accent, 58);
      drawBarrelTube(-7, 3, 0x38bdf8, 28, 12);
      drawBarrelTube(7, 3, 0x38bdf8, 28, 12);
    } else if (silhouette === 'advanced') {
      drawBarrelTube(-8, 4.5, accent, 38, 10);
      drawBarrelTube(8, 4.5, accent, 38, 10);
      drawBarrelTube(0, 9, 0xddd6fe, 52);
      drawBarrelTube(0, 3.5, 0x4c1d95, 50);
    } else if (silhouette === 'elite') {
      drawBarrelTube(-8.5, 4, 0xfef08a, 40, 8);
      drawBarrelTube(8.5, 4, 0xfef08a, 40, 8);
      drawBarrelTube(0, 10, 0xfacc15, 54);
      drawBarrelTube(0, 4, 0x422006, 52);
    } else {
      drawBarrelTube(0, 8.5, 0xe2e8f0);
      drawBarrelTube(0, 3.5, accent, 32, 6);
    }

    // 3. Visually stable gun carriage locked to bottom rail
    g.fillStyle(bodyColor, 1);
    g.fillRoundedRect(gunX - 36, gunY - 16, 72, 24, 8);
    g.lineStyle(2.5, secondaryColor, 0.78);
    g.strokeRoundedRect(gunX - 36, gunY - 16, 72, 24, 8);

    // Rail bogie rollers
    g.fillStyle(0x475569, 1);
    g.fillCircle(gunX - 22, gunY + 6, 6);
    g.fillCircle(gunX + 22, gunY + 6, 6);

    // Turret pivot housing
    g.fillStyle(0x0f172a, 1);
    g.fillCircle(originX, originY, 18);
    g.lineStyle(3, accent, 1);
    g.strokeCircle(originX, originY, 16);
    g.fillStyle(secondaryColor, 0.95);
    g.fillCircle(originX, originY, 5.5);

    // Reload progress arc right around the turret pivot
    if (this.engine.weapons.getIsReloading()) {
      const prog = this.engine.weapons.getReloadProgress();
      g.lineStyle(4, 0x38bdf8, 0.95);
      g.beginPath();
      g.arc(originX, originY, 24, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * prog);
      g.strokePath();
    }
  }

  private updateEffects(dtMs: number): void {
    const dtSec = dtMs / 1000;
    for (let i = this.rings.length - 1; i >= 0; i--) {
      this.rings[i].elapsedMs += dtMs;
      if (this.rings[i].elapsedMs >= this.rings[i].durationMs) {
        this.rings.splice(i, 1);
      }
    }

    for (let i = this.popups.length - 1; i >= 0; i--) {
      const p = this.popups[i];
      p.lifeMs += dtMs;
      p.text.y += p.vy * dtSec;
      const alpha = Math.max(0, 1 - p.lifeMs / p.maxLifeMs);
      p.text.setAlpha(alpha);
      if (p.lifeMs >= p.maxLifeMs) {
        p.text.destroy();
        this.popups.splice(i, 1);
      }
    }
  }

  private renderRings(): void {
    const g = this.fxGraphics;
    g.clear();
    for (const r of this.rings) {
      const t = Math.min(1, r.elapsedMs / r.durationMs);
      const radius = r.startRadius + (r.endRadius - r.startRadius) * t;
      const alpha = Math.max(0, 1 - t);
      g.lineStyle(3, r.color, alpha);
      g.strokeCircle(r.x, r.y, radius);
      if (r.fillAlpha > 0) {
        g.fillStyle(r.color, r.fillAlpha * alpha);
        g.fillCircle(r.x, r.y, radius);
      }
    }
  }

  private cleanupScene(): void {
    this.scale.off(Phaser.Scale.Events.RESIZE, this.handleScaleResize, this);
    this.input.removeAllListeners();
    if (this.keys) {
      this.keys.keyR.removeAllListeners();
      this.keys.keyG.removeAllListeners();
      this.keys.keyEsc.removeAllListeners();
      this.keys.keySpace.removeAllListeners();
    }
    for (const p of this.popups) {
      p.text.destroy();
    }
    this.popups.length = 0;
    this.rings.length = 0;
    this.targetSprites.clear();
    this.targetSpritePool.length = 0;
    this.activeTargetIds.clear();
    this.hexColorCache.clear();
  }
}
