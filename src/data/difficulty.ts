import type { DifficultyPreset, DifficultySetting } from '../config/types';

/**
 * BlinkFireShot v1.2 — M4 Difficulty Presets & Speed Balancing
 * Preserves Normal at the exact v1.1/M2/M3 baseline (1.0x speed, 0 escape delta).
 * Scoring formulas, weapon baseline stats, and achievement thresholds remain untouched.
 */
export const DIFFICULTY_PRESETS: Record<DifficultySetting, DifficultyPreset> = {
  easy: {
    id: 'easy',
    label: 'Easy',
    description: '15% slower targets · extra escape allowance',
    targetSpeedMultiplier: 0.85,
    campaignEscapeDelta: 2,
    survivalEscapeDelta: 3,
  },
  normal: {
    id: 'normal',
    label: 'Normal',
    description: 'Standard arcade speed & escape limits',
    targetSpeedMultiplier: 1.0,
    campaignEscapeDelta: 0,
    survivalEscapeDelta: 0,
  },
  hard: {
    id: 'hard',
    label: 'Hard',
    description: '18% faster targets · tighter escape limits',
    targetSpeedMultiplier: 1.18,
    campaignEscapeDelta: -1,
    survivalEscapeDelta: -3,
  },
};

export const DIFFICULTY_ORDER: DifficultySetting[] = ['easy', 'normal', 'hard'];
export const DIFFICULTY_IDS: DifficultySetting[] = DIFFICULTY_ORDER;
export const DEFAULT_DIFFICULTY: DifficultySetting = 'normal';

/**
 * Playable speed ceiling at Normal difficulty so late-chapter or high-wave multipliers
 * never push small fast targets beyond human reaction/12-round reload windows.
 */
export const BASE_PLAYABLE_TARGET_SPEED_CAP_PX = 365;

export function getDifficultyPreset(setting?: DifficultySetting): DifficultyPreset {
  if (setting && setting in DIFFICULTY_PRESETS) {
    return DIFFICULTY_PRESETS[setting];
  }
  return DIFFICULTY_PRESETS.normal;
}

export function computeEffectiveMaxEscapes(
  baseMaxEscapes: number,
  difficulty: DifficultySetting,
  isSurvival: boolean
): number {
  const preset = getDifficultyPreset(difficulty);
  const delta = isSurvival ? preset.survivalEscapeDelta : preset.campaignEscapeDelta;
  const minAllowed = isSurvival ? 5 : 1;
  return Math.max(minAllowed, baseMaxEscapes + delta);
}

export function computeBalancedTargetSpeed(params: {
  speedMin: number;
  speedMax: number;
  rand: number;
  groupMultiplier: number;
  difficulty: DifficultySetting;
}): number {
  const baseSpeed = params.speedMin + (params.speedMax - params.speedMin) * params.rand;
  const preset = getDifficultyPreset(params.difficulty);
  const cappedNormalSpeed = Math.min(
    BASE_PLAYABLE_TARGET_SPEED_CAP_PX,
    baseSpeed * params.groupMultiplier
  );
  return Math.round(cappedNormalSpeed * preset.targetSpeedMultiplier * 100) / 100;
}
