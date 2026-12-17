import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { DEFAULT_WORLD_CONFIG } from '../config/provisional-defaults';
import {
  BASE_PLAYABLE_TARGET_SPEED_CAP_PX,
  DIFFICULTY_ORDER,
  DIFFICULTY_PRESETS,
  computeBalancedTargetSpeed,
  computeEffectiveMaxEscapes,
} from '../data/difficulty';
import { getLevelDefinition } from '../data/levels';
import { TARGET_CATALOG } from '../data/targets';
import { GameplayEngine } from '../systems/gameplay-engine';

describe('BlinkFireShot v1.2 M4 — Difficulty Presets, Target Visibility & Speed Balancing', () => {
  it('M4-DIFF-01: Presets scale target speed & escape allowance while keeping Normal at exact 1.0x / 0 baseline', () => {
    expect(DIFFICULTY_ORDER).toEqual(['easy', 'normal', 'hard']);
    expect(DIFFICULTY_PRESETS.normal.targetSpeedMultiplier).toBe(1.0);
    expect(DIFFICULTY_PRESETS.normal.campaignEscapeDelta).toBe(0);
    expect(DIFFICULTY_PRESETS.normal.survivalEscapeDelta).toBe(0);

    expect(DIFFICULTY_PRESETS.easy.targetSpeedMultiplier).toBe(0.85);
    expect(DIFFICULTY_PRESETS.hard.targetSpeedMultiplier).toBe(1.18);

    // Campaign escapes (base 5 -> Easy 7, Normal 5, Hard 4; lower bound 1)
    expect(computeEffectiveMaxEscapes(5, 'easy', false)).toBe(7);
    expect(computeEffectiveMaxEscapes(5, 'normal', false)).toBe(5);
    expect(computeEffectiveMaxEscapes(5, 'hard', false)).toBe(4);
    expect(computeEffectiveMaxEscapes(1, 'hard', false)).toBe(1);

    // Survival escapes (Rush 15 -> 18/15/12; Marathon 12 -> 15/12/9)
    expect(computeEffectiveMaxEscapes(15, 'easy', true)).toBe(18);
    expect(computeEffectiveMaxEscapes(15, 'normal', true)).toBe(15);
    expect(computeEffectiveMaxEscapes(15, 'hard', true)).toBe(12);
    expect(computeEffectiveMaxEscapes(12, 'easy', true)).toBe(15);
    expect(computeEffectiveMaxEscapes(12, 'normal', true)).toBe(12);
    expect(computeEffectiveMaxEscapes(12, 'hard', true)).toBe(9);
  });

  it('M4-BAL-01: Balanced speed enforces playable Normal ceiling (365 px/s) and consistent difficulty ratios', () => {
    const normalHighWave = computeBalancedTargetSpeed({
      speedMin: 260,
      speedMax: 340,
      rand: 0.9,
      groupMultiplier: 1.5, // raw would be 498 px/s without ceiling
      difficulty: 'normal',
    });
    expect(normalHighWave).toBe(BASE_PLAYABLE_TARGET_SPEED_CAP_PX);

    const easyHighWave = computeBalancedTargetSpeed({
      speedMin: 260,
      speedMax: 340,
      rand: 0.9,
      groupMultiplier: 1.5,
      difficulty: 'easy',
    });
    const hardHighWave = computeBalancedTargetSpeed({
      speedMin: 260,
      speedMax: 340,
      rand: 0.9,
      groupMultiplier: 1.5,
      difficulty: 'hard',
    });
    expect(easyHighWave).toBeCloseTo(BASE_PLAYABLE_TARGET_SPEED_CAP_PX * 0.85, 2);
    expect(hardHighWave).toBeCloseTo(BASE_PLAYABLE_TARGET_SPEED_CAP_PX * 1.18, 2);
  });

  it('M4-SCORE-01: Frozen scoring formula produces identical points across Easy, Normal, and Hard', () => {
    const scoresByDifficulty: Record<string, number> = {};

    for (const diff of DIFFICULTY_ORDER) {
      const engine = new GameplayEngine(['basic-blaster'], 'basic-blaster', DEFAULT_WORLD_CONFIG);
      engine.loadLevel(getLevelDefinition('animal-kingdom', 1), 'basic-blaster', diff);
      engine.startPlaying();

      const hud = engine.getHudSnapshot();
      expect(hud.difficulty).toBe(diff);
      expect(hud.maxEscapes).toBe(
        computeEffectiveMaxEscapes(
          getLevelDefinition('animal-kingdom', 1).objectives.maxEscapes,
          diff,
          false
        )
      );

      // Clear any random dynamic spawns and spawn identical static target directly ahead
      for (const existing of engine.targets.getActiveTargets()) {
        existing.active = false;
      }
      const spawned = engine.targets.spawnTarget('rabbit', 'top', 1);
      expect(spawned).not.toBeNull();
      spawned!.x = 640;
      spawned!.y = 240;
      spawned!.vx = 0;
      spawned!.vy = 0;

      // Single crisp direct hit
      engine.step(16, {
        moveDirection: 0,
        aimWorldX: 640,
        aimWorldY: 240,
        fireTriggered: true,
      });
      for (let i = 0; i < 40; i++) {
        engine.step(16, { moveDirection: 0, aimWorldX: 640, aimWorldY: 240 });
      }
      scoresByDifficulty[diff] = engine.getHudSnapshot().score;
    }

    expect(scoresByDifficulty.easy).toBeGreaterThan(0);
    expect(scoresByDifficulty.normal).toBe(scoresByDifficulty.easy);
    expect(scoresByDifficulty.hard).toBe(scoresByDifficulty.easy);
  });

  it('M4-VIS-01: All 33 targets in TARGET_CATALOG have dedicated vector illustrations, dark silhouette outlines, and multi-segment HP bar hooks', () => {
    const rootDir = path.resolve(import.meta.dirname, '../..');
    const texSrc = fs.readFileSync(path.join(rootDir, 'src/game/texture-generator.ts'), 'utf-8');
    const sceneSrc = fs.readFileSync(path.join(rootDir, 'src/game/BlinkFireShotScene.ts'), 'utf-8');

    expect(TARGET_CATALOG).toHaveLength(33);
    for (const def of TARGET_CATALOG) {
      expect(texSrc).toContain(`case '${def.targetId}':`);
    }

    // Silhouette outline & pooled 3-segment HP bars exist cleanly
    expect(texSrc).toContain('maskCanvas');
    expect(texSrc).toContain('rimRadius');
    expect(texSrc).toContain('#080E1A');
    expect(sceneSrc).toContain('hpSegments');
    expect(sceneSrc).toContain('hpBorder');
  });
});
