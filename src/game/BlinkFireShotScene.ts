import Phaser from 'phaser';
import type { AudioManager } from '../audio/audio-manager';
import type { ModeId, PlayerSettings } from '../config/types';
import { MODE_MAP } from '../data/modes';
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
  hpFill: Phaser.GameObjects.Rectangle;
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

  private currentBackdropMode: ModeId | null = null;
  private pointerWorldX = 640;
  private pointerWorldY = 260;
  private mouseFireDown = false;
  private mouseFireQueued = false;
  private reloadQueued = false;
  private grenadeQueued = false;
  private recoilOffset = 0;
  private hudSyncAccumMs = 0;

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
    getSettings: () => PlayerSettings;
    getTouchControlsVisible: () => boolean;
    onPauseToggle: () => void;
    onHudSync: () => void;
  }): void {
    this.engine = params.engine;
    this.audio = params.audio;
    this.mobileInput = params.mobileInput;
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
      this.drawBackdrop(this.engine.getActiveLevel()?.modeId ?? 'herbivores');
    }
  }

  private createTargetPoolEntry(): TargetSpritePoolEntry {
    const sprite = this.add.image(0, 0, 'target_deer').setOrigin(0.5, 0.5);
    const hpBg = this.add.rectangle(0, -40, 44, 6, 0x0f172a, 0.85).setOrigin(0.5, 0.5);
    const hpFill = this.add.rectangle(-21, -40, 42, 4, 0x10b981, 1).setOrigin(0, 0.5);
    const lowerTag = this.add
      .triangle(0, -50, 0, 8, 6, 0, 12, 8, 0xf59e0b, 0.9)
      .setOrigin(0.5, 0.5)
      .setVisible(false);

    const container = this.add.container(-200, -200, [sprite, hpBg, hpFill, lowerTag]);
    container.setDepth(10);
    container.setVisible(false);
    return { container, sprite, hpBg, hpFill, lowerTag, assignedId: null };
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
    });
  }

  public handleFxEvent(fx: VisualEffectEvent): void {
    const quality = this.getSettings?.().quality ?? 'high';
    const maxRings = quality === 'low' ? 6 : quality === 'medium' ? 12 : 22;

    switch (fx.type) {
      case 'muzzle-flash': {
        this.recoilOffset = 8;
        this.audio?.playShoot(this.engine.weapons.getCurrentWeaponId());
        if (this.rings.length < maxRings) {
          this.rings.push({
            x: fx.x,
            y: fx.y,
            startRadius: 4,
            endRadius: 22,
            color: this.getHexColor(fx.colorHex),
            elapsedMs: 0,
            durationMs: 110,
            fillAlpha: 0.45,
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

    const activeMode = this.engine.getActiveLevel()?.modeId ?? 'herbivores';
    if (this.currentBackdropMode !== activeMode) {
      this.drawBackdrop(activeMode);
    }

    // Gather normalized movement + action inputs
    const leftDown =
      Boolean(this.keys?.leftA?.isDown || this.keys?.leftArr?.isDown || this.mobileInput?.leftHeld);
    const rightDown =
      Boolean(this.keys?.rightD?.isDown || this.keys?.rightArr?.isDown || this.mobileInput?.rightHeld);
    const moveDirection = (rightDown ? 1 : 0) - (leftDown ? 1 : 0);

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

  private drawBackdrop(modeId: ModeId): void {
    this.currentBackdropMode = modeId;
    const mode = MODE_MAP[modeId];
    const g = this.bgGraphics;
    const w = this.engine?.world.width ?? 1280;
    const h = this.engine?.world.height ?? 720;
    const railY = this.engine?.world.railY ?? 648;
    const originY = railY + (this.engine?.world.gunOriginOffsetY ?? -22);

    g.clear();

    // Sky gradient bands
    const topColor = Phaser.Display.Color.HexStringToColor(mode.theme.skyTop);
    const botColor = Phaser.Display.Color.HexStringToColor(mode.theme.skyBottom);
    const steps = 16;
    const skyH = railY - 36;
    for (let i = 0; i < steps; i++) {
      const t = i / (steps - 1);
      const col = Phaser.Display.Color.Interpolate.ColorWithColor(topColor, botColor, steps - 1, i);
      const hex = Phaser.Display.Color.GetColor(col.r, col.g, col.b);
      g.fillStyle(hex, 1);
      g.fillRect(0, (skyH / steps) * i, w, skyH / steps + 2);
      void t;
    }

    // Subtle atmospheric sun/moon glow
    const horizonCol = Phaser.Display.Color.HexStringToColor(mode.theme.horizonColor).color;
    const sunY = Math.max(125, Math.min(210, skyH * 0.24));
    g.fillStyle(horizonCol, 0.22);
    g.fillCircle(w * 0.78, sunY, 86);
    g.fillStyle(0xffffff, 0.14);
    g.fillCircle(w * 0.78, sunY, 48);

    // Distant silhouette layer matching mode theme
    const groundCol = Phaser.Display.Color.HexStringToColor(mode.theme.groundColor).color;
    const ridgeStep = Math.max(80, Math.round(w / 8));
    g.fillStyle(horizonCol, 0.35);
    g.beginPath();
    g.moveTo(0, railY - 40);
    for (let x = 0; x <= w + ridgeStep; x += ridgeStep) {
      const clampedX = Math.min(w, x);
      const ridge =
        mode.theme.atmosphereType === 'canyon'
          ? (Math.round(x / ridgeStep) % 2 === 0 ? 110 : 70)
          : Math.sin(clampedX * 0.008) * 34 + 68;
      g.lineTo(clampedX, railY - ridge);
    }
    g.lineTo(w, railY);
    g.lineTo(0, railY);
    g.closePath();
    g.fillPath();

    // Lower deck behind gun rail (extends cleanly to full bottom edge on portrait & landscape)
    g.fillStyle(groundCol, 0.92);
    g.fillRect(0, railY - 34, w, Math.max(80, h - (railY - 34) + 16));

    // Upper 180-degree horizontal firing plane guideline (subtle clear visual boundary)
    g.lineStyle(1.5, 0xf8fafc, 0.22);
    for (let x = 28; x < w - 28; x += 22) {
      g.beginPath();
      g.moveTo(x, originY);
      g.lineTo(x + 11, originY);
      g.strokePath();
    }

    // Metallic bounded movement rail
    const railMinX = this.engine?.world.railMinX ?? 96;
    const railMaxX = this.engine?.world.railMaxX ?? 1184;
    const railColor = Phaser.Display.Color.HexStringToColor(mode.theme.railColor).color;
    g.fillStyle(railColor, 1);
    g.fillRoundedRect(railMinX - 18, railY - 7, railMaxX - railMinX + 36, 18, 9);
    g.lineStyle(2, 0x94a3b8, 0.45);
    g.strokeRoundedRect(railMinX - 18, railY - 7, railMaxX - railMinX + 36, 18, 9);

    // Inner track groove
    g.fillStyle(0x0f172a, 0.7);
    g.fillRoundedRect(railMinX, railY - 2, railMaxX - railMinX, 6, 3);

    // Rail boundary stop bumpers
    g.fillStyle(0xf59e0b, 0.9);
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

      // Show HP bar for multi-hit targets
      const showHp = t.maxHp > 1;
      entry.hpBg.setVisible(showHp);
      entry.hpFill.setVisible(showHp);
      if (showHp) {
        const pct = Math.max(0, t.hp / t.maxHp);
        entry.hpFill.width = 42 * pct;
        entry.hpFill.fillColor = pct > 0.5 ? 0x10b981 : 0xf59e0b;
      }

      // Visual rising indicator while lower-origin target is entering upper arc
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

    // 1. Projectiles
    for (const p of this.engine.projectiles.getActiveProjectiles()) {
      const col = this.getHexColor(p.colorHex);
      // Sleek directional tracer tail
      const tailLen = 22;
      const speed = Math.hypot(p.vx, p.vy) || 1;
      const nx = p.vx / speed;
      const ny = p.vy / speed;

      g.lineStyle(5, col, 0.45);
      g.beginPath();
      g.moveTo(p.x, p.y);
      g.lineTo(p.x - nx * tailLen, p.y - ny * tailLen);
      g.strokePath();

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

    // 2. Rotating barrel (drawn beneath turret cap, kicks back subtly on recoil without deforming body)
    const cos = Math.cos(aim.angleRad);
    const sin = Math.sin(aim.angleRad);
    const px = -sin;
    const py = cos;
    const len = weapon.weaponId === 'advanced-shooter' || weapon.weaponId === 'elite-rifle' ? 54 : 44;
    const kick = this.recoilOffset;

    const drawBarrelTube = (lateral: number, width: number, color: number): void => {
      const sx = originX + px * lateral - cos * kick;
      const sy = originY + py * lateral - sin * kick;
      const ex = sx + cos * len;
      const ey = sy + sin * len;
      g.lineStyle(width + 4, 0x0f172a, 1);
      g.beginPath(); g.moveTo(sx, sy); g.lineTo(ex, ey); g.strokePath();
      g.lineStyle(width, color, 1);
      g.beginPath(); g.moveTo(sx, sy); g.lineTo(ex, ey); g.strokePath();
    };

    if (weapon.alternatingBarrels) {
      drawBarrelTube(-6, 6, 0xcbd5e1);
      drawBarrelTube(6, 6, 0xcbd5e1);
    } else if (weapon.weaponId === 'rapid-shooter') {
      drawBarrelTube(0, 10, 0x94a3b8);
      drawBarrelTube(0, 4, accent);
    } else if (weapon.weaponId === 'elite-rifle') {
      drawBarrelTube(0, 9, 0xfef08a);
      drawBarrelTube(0, 3.5, 0x0f172a);
    } else {
      drawBarrelTube(0, 8, 0xe2e8f0);
    }

    // 3. Visually stable gun carriage locked to bottom rail
    g.fillStyle(0x1e293b, 1);
    g.fillRoundedRect(gunX - 36, gunY - 16, 72, 24, 8);
    g.lineStyle(2.5, 0x94a3b8, 0.8);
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
    g.fillStyle(accent, 0.95);
    g.fillCircle(originX, originY, 5);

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
