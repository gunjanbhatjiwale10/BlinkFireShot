import {
  CONFIG_VERSION,
  type LevelDefinition,
  type LevelTargetGroup,
  type ModeId,
  type SpawnDirection,
} from '../config/types';
import { MODES } from './modes';
import { getTargetsForMode } from './targets';

export interface DifficultyBandMeta {
  band: number;
  minLevel: number;
  maxLevel: number;
  label: string;
  intent: string;
}

export const DIFFICULTY_BANDS: DifficultyBandMeta[] = [
  { band: 1, minLevel: 1, maxLevel: 10, label: 'Fundamentals', intent: 'Teach movement, aiming, firing, reload, and basic target behaviour.' },
  { band: 2, minLevel: 11, maxLevel: 25, label: 'Variety', intent: 'Introduce directional movement and controlled target variety.' },
  { band: 3, minLevel: 26, maxLevel: 40, label: 'Velocity', intent: 'Increase speed and require better timing.' },
  { band: 4, minLevel: 41, maxLevel: 50, label: 'Multi-Vector', intent: 'Introduce multiple approach directions including lower-arc entries.' },
  { band: 5, minLevel: 51, maxLevel: 70, label: 'Density', intent: 'Increase density and trajectory complexity without creating unavoidable situations.' },
  { band: 6, minLevel: 71, maxLevel: 85, label: 'Tactical', intent: 'Advanced combinations and ammunition/grenade resource management.' },
  { band: 7, minLevel: 86, maxLevel: 99, label: 'Gauntlet', intent: 'High-pressure challenges with readable telegraphs.' },
  { band: 8, minLevel: 100, maxLevel: 100, label: 'Mastery 100', intent: 'Final challenge and proposed Elite Rifle unlock milestone.' },
];

export function getDifficultyBand(levelNumber: number): DifficultyBandMeta {
  const found = DIFFICULTY_BANDS.find(
    (b) => levelNumber >= b.minLevel && levelNumber <= b.maxLevel
  );
  return found ?? DIFFICULTY_BANDS[0];
}

function getDirectionsForBand(band: number, levelNumber: number): SpawnDirection[] {
  switch (band) {
    case 1:
      return levelNumber <= 3
        ? ['top', 'left', 'right']
        : ['top', 'left', 'right', 'top-left', 'top-right'];
    case 2:
      return ['top', 'left', 'right', 'top-left', 'top-right'];
    case 3:
      return ['top', 'left', 'right', 'top-left', 'top-right', 'bottom-left', 'bottom-right'];
    case 4:
    case 5:
    case 6:
    case 7:
    case 8:
      return [
        'top',
        'left',
        'right',
        'top-left',
        'top-right',
        'bottom',
        'bottom-left',
        'bottom-right',
      ];
    default:
      return ['top', 'left', 'right'];
  }
}

/**
 * Deterministic data generator producing all 100 configurable levels per mode (500 total)
 * without creating 500 bespoke scenes (Section 7.1 & Appendix B).
 */
function buildLevelDefinition(modeId: ModeId, levelNumber: number): LevelDefinition {
  const bandMeta = getDifficultyBand(levelNumber);
  const modeTargets = getTargetsForMode(modeId);
  const padded = String(levelNumber).padStart(3, '0');
  const levelId = `${modeId}-${padded}`;

  // Determine how many distinct target types appear in this level
  const poolLimit = Math.min(
    modeTargets.length,
    bandMeta.band === 1
      ? Math.min(2 + Math.floor((levelNumber - 1) / 3), modeTargets.length)
      : bandMeta.band === 2
      ? Math.min(4, modeTargets.length)
      : modeTargets.length
  );

  // Rotate starting slice slightly per level for variety while keeping level 1 friendly
  const activePool = modeTargets.slice(0, poolLimit);
  const directions = getDirectionsForBand(bandMeta.band, levelNumber);

  // Total targets spawned in level scales smoothly from 10 (L1) to 46 (L100)
  const totalSpawnCount = Math.min(48, 10 + Math.floor(levelNumber * 0.36));
  // Required destroyed targets scales smoothly and always remains comfortably <= totalSpawnCount
  const requiredRatio = bandMeta.band <= 2 ? 0.65 : bandMeta.band <= 5 ? 0.72 : 0.78;
  const requiredHits = Math.max(6, Math.min(totalSpawnCount - 2, Math.round(totalSpawnCount * requiredRatio)));

  // Max escapes allows fair margin while rising in pressure at higher bands
  const maxEscapes = Math.max(
    3,
    Math.min(10, Math.max(totalSpawnCount - requiredHits, bandMeta.band <= 2 ? 5 : bandMeta.band <= 5 ? 4 : 3))
  );

  // Concurrency respects device performance and player response limits (cap at 8)
  const maxConcurrentTargets = Math.min(
    8,
    2 + Math.floor((bandMeta.band - 1) * 0.85) + (levelNumber >= 5 ? 1 : 0)
  );

  // Spawn interval & speed multiplier scale cleanly without unfair spikes
  const baseIntervalMs = Math.max(580, 1750 - levelNumber * 11.5);
  const speedMultiplier = Number((0.86 + levelNumber * 0.0068).toFixed(3));

  // Distribute totalSpawnCount across 1..3 target groups deterministically
  const groupCount = Math.min(activePool.length, bandMeta.band <= 1 ? 2 : 3);
  const targetGroups: LevelTargetGroup[] = [];
  let remaining = totalSpawnCount;
  let estimatedTotalHp = 0;

  for (let g = 0; g < groupCount; g++) {
    const targetIndex = (levelNumber - 1 + g) % activePool.length;
    const target = activePool[targetIndex];
    const count =
      g === groupCount - 1
        ? remaining
        : Math.max(2, Math.floor(totalSpawnCount / groupCount));
    remaining -= count;
    estimatedTotalHp += count * target.hitPoints;

    targetGroups.push({
      targetId: target.targetId,
      count,
      directions,
      intervalMs: Math.round(baseIntervalMs + g * 180),
      speedMultiplier,
    });
  }

  // Generous yet meaningful ammo budget: always enough to finish even with missed shots
  const ammoTotal = Math.max(28, Math.ceil(estimatedTotalHp * 1.9 + 14));

  // Starting grenades scale cleanly within [1, 3]
  const startingGrenades = levelNumber === 1 ? 2 : bandMeta.band >= 5 ? 3 : 2;

  // Time limit scales generously with spawn duration + buffer
  const estimatedRunSec = Math.ceil((totalSpawnCount * baseIntervalMs) / 1000 / Math.max(1.2, maxConcurrentTargets * 0.45));
  const timeLimitSec = Math.max(45, Math.min(135, estimatedRunSec + 28));

  const completionBonus = 150 + levelNumber * 12;
  const grenadeReward = levelNumber % 5 === 0 || levelNumber === 100 ? 1 : 0;

  return {
    levelId,
    modeId,
    levelNumber,
    difficultyBand: bandMeta.band,
    difficultyLabel: bandMeta.label,
    maxConcurrentTargets,
    targetGroups,
    playerResources: {
      ammoTotal,
      startingGrenades,
    },
    objectives: {
      requiredHits,
      maxEscapes,
      timeLimitSec,
    },
    rewards: {
      completionBonus,
      grenadeReward,
    },
    balanceMetadata: {
      version: CONFIG_VERSION,
      notes: bandMeta.intent,
      testStatus: 'pending-playtest',
    },
    configurationVersion: CONFIG_VERSION,
  };
}

export const LEVELS_BY_MODE: Record<ModeId, LevelDefinition[]> = MODES.reduce(
  (acc, mode) => {
    const list: LevelDefinition[] = [];
    for (let lvl = 1; lvl <= 100; lvl++) {
      list.push(buildLevelDefinition(mode.modeId, lvl));
    }
    acc[mode.modeId] = list;
    return acc;
  },
  {} as Record<ModeId, LevelDefinition[]>
);

export const ALL_LEVELS: LevelDefinition[] = MODES.flatMap((m) => LEVELS_BY_MODE[m.modeId]);

export function getLevelDefinition(modeId: ModeId, levelNumber: number): LevelDefinition {
  const clamped = Math.max(1, Math.min(100, Math.floor(levelNumber)));
  return LEVELS_BY_MODE[modeId][clamped - 1];
}
