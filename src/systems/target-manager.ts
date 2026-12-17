import type {
  DifficultySetting,
  LevelDefinition,
  MovementPathType,
  SpawnDirection,
  TargetDefinition,
  WorldConfig,
} from '../config/types';
import { computeBalancedTargetSpeed } from '../data/difficulty';
import { TARGET_MAP } from '../data/targets';

export interface TargetEntity {
  instanceId: string;
  targetId: string;
  definition: TargetDefinition;
  active: boolean;
  resolved: boolean;
  hp: number;
  maxHp: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  baseSpeed: number;
  radius: number;
  direction: SpawnDirection;
  pathType: MovementPathType;
  ageSec: number;
  waveAmplitude: number;
  waveFrequency: number;
  wavePhase: number;
  /** Lower-origin targets must enter the upper reachable firing region before escape/threat applies (BFS-012) */
  enteredReachableZone: boolean;
  facingLeft: boolean;
  hitFlashMs: number;
}

interface ScheduledSpawn {
  targetId: string;
  direction: SpawnDirection;
  speedMultiplier: number;
  delayMs: number;
}

/**
 * Section 2.4, 2.5 & 11.2 — TargetManager
 * Handles pooled targets, 360-degree spawn directions, lower-origin fairness routing into upper firing arc,
 * wave schedule execution, concurrency limits, and idempotent escape lifecycle.
 */
export class TargetManager {
  private readonly world: WorldConfig;
  private readonly pool: TargetEntity[] = [];
  private readonly activeBuffer: TargetEntity[] = [];
  private spawnQueue: ScheduledSpawn[] = [];
  private spawnTimerMs = 0;
  private maxConcurrent = 4;
  private difficulty: DifficultySetting = 'normal';
  private instanceSeq = 0;
  private totalScheduled = 0;
  private spawnedCount = 0;

  constructor(world: WorldConfig, initialPoolSize = 24) {
    this.world = world;
    for (let i = 0; i < initialPoolSize; i++) {
      this.pool.push(this.createBlankEntity());
    }
  }

  private createBlankEntity(): TargetEntity {
    const fallbackDef = Object.values(TARGET_MAP)[0];
    return {
      instanceId: '',
      targetId: fallbackDef.targetId,
      definition: fallbackDef,
      active: false,
      resolved: false,
      hp: 1,
      maxHp: 1,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      baseSpeed: 120,
      radius: 28,
      direction: 'left',
      pathType: 'linear',
      ageSec: 0,
      waveAmplitude: 0,
      waveFrequency: 2,
      wavePhase: 0,
      enteredReachableZone: true,
      facingLeft: false,
      hitFlashMs: 0,
    };
  }

  public loadLevel(level: LevelDefinition): void {
    this.clearAll();
    this.maxConcurrent = level.maxConcurrentTargets;
    this.spawnQueue = [];
    this.spawnTimerMs = 450; // Prompt first spawn
    this.spawnedCount = 0;
    this.totalScheduled = 0;

    // Interleave target groups cleanly so waves feel dynamic and fair
    const buckets = level.targetGroups.map((group) => ({
      group,
      remaining: group.count,
      dirIdx: 0,
    }));

    let hasMore = true;
    while (hasMore) {
      hasMore = false;
      for (const bucket of buckets) {
        if (bucket.remaining > 0) {
          hasMore = true;
          const dir =
            bucket.group.directions[bucket.dirIdx % bucket.group.directions.length];
          bucket.dirIdx += 1;
          bucket.remaining -= 1;
          this.spawnQueue.push({
            targetId: bucket.group.targetId,
            direction: dir,
            speedMultiplier: bucket.group.speedMultiplier,
            delayMs: bucket.group.intervalMs,
          });
        }
      }
    }

    this.totalScheduled = this.spawnQueue.length;
  }

  public configureDynamicMode(maxConcurrent: number): void {
    this.clearAll();
    this.maxConcurrent = Math.max(1, maxConcurrent);
    this.spawnQueue = [];
    this.spawnTimerMs = 450;
    this.spawnedCount = 0;
    this.totalScheduled = 0;
  }

  public setMaxConcurrent(maxConcurrent: number): void {
    this.maxConcurrent = Math.max(1, maxConcurrent);
  }

  public setDifficulty(difficulty: DifficultySetting): void {
    this.difficulty = difficulty;
  }

  public getDifficulty(): DifficultySetting {
    return this.difficulty;
  }

  public enqueueDynamicSpawn(req: {
    targetId: string;
    direction: SpawnDirection;
    speedMultiplier: number;
    delayMs: number;
  }): boolean {
    if (this.spawnQueue.length >= 4) return false;
    this.spawnQueue.push({
      targetId: req.targetId,
      direction: req.direction,
      speedMultiplier: req.speedMultiplier,
      delayMs: req.delayMs,
    });
    this.totalScheduled += 1;
    return true;
  }

  public getRemainingToSpawn(): number {
    return this.spawnQueue.length;
  }

  public getTotalScheduled(): number {
    return this.totalScheduled;
  }

  public getSpawnedCount(): number {
    return this.spawnedCount;
  }

  public getActiveTargets(): TargetEntity[] {
    this.activeBuffer.length = 0;
    for (const t of this.pool) {
      if (t.active && !t.resolved) {
        this.activeBuffer.push(t);
      }
    }
    return this.activeBuffer;
  }

  public getActiveCount(): number {
    let count = 0;
    for (const t of this.pool) {
      if (t.active && !t.resolved) count++;
    }
    return count;
  }

  public getPoolSize(): number {
    return this.pool.length;
  }

  /**
   * Explicitly spawn a target from any 360-degree origin.
   * Lower-origin spawns ('bottom', 'bottom-left', 'bottom-right') ALWAYS route upward into
   * the upper reachable firing region (y <= world.lowerEntryReachableY) before threat/escape applies.
   */
  public spawnTarget(
    targetId: string,
    direction: SpawnDirection,
    speedMultiplier = 1,
    deterministicSeed?: number
  ): TargetEntity | null {
    const def = TARGET_MAP[targetId];
    if (!def || !def.enabled) return null;

    let entity = this.pool.find((t) => !t.active);
    if (!entity) {
      entity = this.createBlankEntity();
      this.pool.push(entity);
    }

    const rand = deterministicSeed !== undefined ? deterministicSeed : Math.random();
    const speed = computeBalancedTargetSpeed({
      speedMin: def.speedMin,
      speedMax: def.speedMax,
      rand,
      groupMultiplier: speedMultiplier,
      difficulty: this.difficulty,
    });
    const r = def.collisionRadius;
    const w = this.world.width;
    const safeUpperMaxY = Math.min(this.world.lowerEntryReachableY, this.world.railY - 170);
    const topSafeY = Math.min(115, Math.max(84, this.world.height * 0.11));
    const topBandY = topSafeY + rand * Math.max(80, safeUpperMaxY - topSafeY);

    let x = 0;
    let y = 0;
    let vx = 0;
    let vy = 0;
    let pathType: MovementPathType =
      def.allowedPaths[Math.floor(rand * def.allowedPaths.length)] ?? 'linear';
    let enteredReachableZone = true;

    const isLowerOrigin =
      direction === 'bottom' || direction === 'bottom-left' || direction === 'bottom-right';
    const sidePad = Math.min(120, Math.round(w * 0.12));
    const bottomPad = Math.min(180, Math.round(w * 0.16));
    const upperTargetYMin = topSafeY + 25;
    const upperTargetYSpan = Math.max(110, safeUpperMaxY - upperTargetYMin - 40);

    switch (direction) {
      case 'left': {
        x = -r;
        y = topBandY;
        vx = speed;
        vy = (rand - 0.5) * speed * 0.22;
        break;
      }
      case 'right': {
        x = w + r;
        y = topBandY;
        vx = -speed;
        vy = (rand - 0.5) * speed * 0.22;
        break;
      }
      case 'top': {
        x = sidePad + rand * Math.max(80, w - sidePad * 2);
        y = -r;
        const driftX = (w / 2 - x) * 0.35 + (rand - 0.5) * Math.min(160, w * 0.18);
        const len = Math.hypot(driftX, speed);
        vx = (driftX / len) * speed;
        vy = (speed / len) * speed * 0.85;
        break;
      }
      case 'top-left': {
        x = -r;
        y = topSafeY + rand * 100;
        vx = speed * 0.84;
        vy = speed * 0.42;
        break;
      }
      case 'top-right': {
        x = w + r;
        y = topSafeY + rand * 100;
        vx = -speed * 0.84;
        vy = speed * 0.42;
        break;
      }
      case 'bottom': {
        // Spawn near bottom edge, launch visibly UPWARD into reachable upper arc before threat/escape
        x = bottomPad + rand * Math.max(80, w - bottomPad * 2);
        y = this.world.railY - 18;
        const aimUpperX = bottomPad + rand * Math.max(80, w - bottomPad * 2);
        const aimUpperY = upperTargetYMin + rand * upperTargetYSpan;
        const dx = aimUpperX - x;
        const dy = aimUpperY - y;
        const len = Math.hypot(dx, dy);
        vx = (dx / len) * speed;
        vy = (dy / len) * speed;
        pathType = 'lower-rise-arc';
        enteredReachableZone = false;
        break;
      }
      case 'bottom-left': {
        x = -r;
        y = this.world.railY - 40;
        const aimUpperX = w * 0.52 + rand * (w * 0.24);
        const aimUpperY = upperTargetYMin + rand * upperTargetYSpan;
        const dx = aimUpperX - x;
        const dy = aimUpperY - y;
        const len = Math.hypot(dx, dy);
        vx = (dx / len) * speed;
        vy = (dy / len) * speed;
        pathType = 'lower-rise-arc';
        enteredReachableZone = false;
        break;
      }
      case 'bottom-right': {
        x = w + r;
        y = this.world.railY - 40;
        const aimUpperX = w * 0.48 - rand * (w * 0.24);
        const aimUpperY = upperTargetYMin + rand * upperTargetYSpan;
        const dx = aimUpperX - x;
        const dy = aimUpperY - y;
        const len = Math.hypot(dx, dy);
        vx = (dx / len) * speed;
        vy = (dy / len) * speed;
        pathType = 'lower-rise-arc';
        enteredReachableZone = false;
        break;
      }
    }

    this.instanceSeq += 1;
    this.spawnedCount += 1;

    entity.instanceId = `tgt_${this.instanceSeq}_${def.targetId}`;
    entity.targetId = def.targetId;
    entity.definition = def;
    entity.active = true;
    entity.resolved = false;
    entity.hp = def.hitPoints;
    entity.maxHp = def.hitPoints;
    entity.x = x;
    entity.y = y;
    entity.vx = vx;
    entity.vy = vy;
    entity.baseSpeed = speed;
    entity.radius = def.collisionRadius;
    entity.direction = direction;
    entity.pathType = isLowerOrigin ? 'lower-rise-arc' : pathType;
    entity.ageSec = 0;
    entity.waveAmplitude = pathType === 'sine-wave' ? 62 : pathType === 'zigzag' ? 88 : 0;
    entity.waveFrequency = pathType === 'zigzag' ? 2.6 : 2.1;
    entity.wavePhase = rand * Math.PI * 2;
    entity.enteredReachableZone = enteredReachableZone;
    entity.facingLeft = vx < 0;
    entity.hitFlashMs = 0;

    return entity;
  }

  public update(dtMs: number): { spawned: TargetEntity[]; escaped: TargetEntity[] } {
    const dtSec = dtMs / 1000;
    const spawned: TargetEntity[] = [];
    const escaped: TargetEntity[] = [];

    // 1. Spawn scheduling respecting maxConcurrentTargets
    if (this.spawnQueue.length > 0 && this.getActiveCount() < this.maxConcurrent) {
      this.spawnTimerMs -= dtMs;
      if (this.spawnTimerMs <= 0) {
        const next = this.spawnQueue.shift()!;
        const entity = this.spawnTarget(next.targetId, next.direction, next.speedMultiplier);
        if (entity) spawned.push(entity);
        // Scale delay slightly so arena never feels empty when active count is 0
        this.spawnTimerMs = this.getActiveCount() <= 1 ? Math.min(600, next.delayMs) : next.delayMs;
      }
    }

    // 2. Movement & escape boundary evaluation
    const escapeBottomY = this.world.railY - 38;
    const outMargin = 72;

    for (const t of this.pool) {
      if (!t.active || t.resolved) continue;

      t.ageSec += dtSec;
      if (t.hitFlashMs > 0) {
        t.hitFlashMs = Math.max(0, t.hitFlashMs - dtMs);
      }

      if (t.pathType === 'lower-rise-arc') {
        // Rise into upper reachable firing zone, then arc gracefully across the sky
        t.x += t.vx * dtSec;
        t.y += t.vy * dtSec;
        if (!t.enteredReachableZone && t.y <= this.world.lowerEntryReachableY) {
          t.enteredReachableZone = true;
        }
        // Gentle gravity curve after reaching upper height so lower-origin targets cross the firing zone cleanly
        if (t.enteredReachableZone) {
          t.vy += 88 * dtSec;
        }
      } else if (t.pathType === 'sine-wave') {
        t.x += t.vx * dtSec;
        t.y += (t.vy + Math.sin(t.ageSec * t.waveFrequency + t.wavePhase) * t.waveAmplitude) * dtSec;
      } else if (t.pathType === 'zigzag') {
        t.x += t.vx * dtSec;
        const tri = Math.asin(Math.sin(t.ageSec * t.waveFrequency + t.wavePhase)) * (2 / Math.PI);
        t.y += (t.vy + tri * t.waveAmplitude) * dtSec;
      } else if (t.pathType === 'arc-dive') {
        t.x += t.vx * dtSec;
        t.vy += 45 * dtSec;
        t.y += t.vy * dtSec;
      } else {
        t.x += t.vx * dtSec;
        t.y += t.vy * dtSec;
      }

      // Keep top-spawned/side-spawned targets from dipping above top edge prematurely
      if (t.ageSec > 0.4 && t.y < 36 && t.vy < 0 && t.pathType !== 'lower-rise-arc') {
        t.vy = Math.abs(t.vy) * 0.6;
      }

      t.facingLeft = t.vx < 0;

      // Escape evaluation — lower-origin targets cannot escape before entering reachable zone
      if (!t.enteredReachableZone) {
        continue;
      }

      const crossedLeft = t.vx < 0 && t.x < -outMargin;
      const crossedRight = t.vx > 0 && t.x > this.world.width + outMargin;
      const crossedBottom = t.vy > 0 && t.y > escapeBottomY;
      const crossedTopExit = t.vy < 0 && t.ageSec > 1.5 && t.y < -outMargin;

      if (crossedLeft || crossedRight || crossedBottom || crossedTopExit) {
        t.resolved = true;
        t.active = false;
        escaped.push(t);
      }
    }

    return { spawned, escaped };
  }

  public applyDamage(target: TargetEntity, amount: number): { damaged: boolean; destroyed: boolean } {
    if (!target.active || target.resolved || amount <= 0) {
      return { damaged: false, destroyed: false };
    }
    target.hp = Math.max(0, target.hp - amount);
    target.hitFlashMs = 140;
    if (target.hp <= 0) {
      target.resolved = true;
      target.active = false;
      return { damaged: true, destroyed: true };
    }
    return { damaged: true, destroyed: false };
  }

  public clearAll(): void {
    this.spawnQueue = [];
    for (const t of this.pool) {
      t.active = false;
      t.resolved = false;
      t.instanceId = '';
    }
  }
}
