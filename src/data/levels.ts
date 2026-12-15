import {
  CONFIG_VERSION,
  type LegacyModeId,
  type LevelDefinition,
  type LevelTargetGroup,
  type ModeId,
  type SpawnDirection,
  type TargetDefinition,
} from '../config/types';
import { getLegacySourcesForNewLevel, pad3 } from './level-migration-map';
import { getChapterForLevel, MODE_IDS } from './modes';
import { TARGETS_BY_LEGACY_CATEGORY, TARGETS_BY_MODE } from './targets';

const ALL_DIRECTIONS: SpawnDirection[] = [
  'top',
  'left',
  'right',
  'bottom',
  'top-left',
  'top-right',
  'bottom-left',
  'bottom-right',
];

const UPPER_SIDE_DIRECTIONS: SpawnDirection[] = ['top', 'left', 'right', 'top-left', 'top-right'];
const LOWER_DIRECTIONS: SpawnDirection[] = ['bottom', 'bottom-left', 'bottom-right'];

interface DifficultyBandSpec {
  band: number;
  label: string;
  minLevel: number;
  maxLevel: number;
  maxConcurrent: number;
  speedScale: number;
  intervalBaseMs: number;
  includeLowerEntries: boolean;
  timeLimitSec?: number;
}

/**
 * 8-band progressive difficulty curve scaled cleanly across 1..250 per mode
 * (preserving the original 1..100 pacing ratios and expanding into Finale chapters).
 */
const DIFFICULTY_BANDS_250: DifficultyBandSpec[] = [
  {
    band: 1,
    label: 'Warmup & Onboarding',
    minLevel: 1,
    maxLevel: 15,
    maxConcurrent: 3,
    speedScale: 0.84,
    intervalBaseMs: 1450,
    includeLowerEntries: false,
    timeLimitSec: 75,
  },
  {
    band: 2,
    label: 'Steady Pace',
    minLevel: 16,
    maxLevel: 40,
    maxConcurrent: 4,
    speedScale: 0.94,
    intervalBaseMs: 1220,
    includeLowerEntries: true,
    timeLimitSec: 80,
  },
  {
    band: 3,
    label: '360° Expansion',
    minLevel: 41,
    maxLevel: 75,
    maxConcurrent: 5,
    speedScale: 1.04,
    intervalBaseMs: 1060,
    includeLowerEntries: true,
    timeLimitSec: 82,
  },
  {
    band: 4,
    label: 'Tactical Waves',
    minLevel: 76,
    maxLevel: 115,
    maxConcurrent: 6,
    speedScale: 1.12,
    intervalBaseMs: 950,
    includeLowerEntries: true,
    timeLimitSec: 85,
  },
  {
    band: 5,
    label: 'Mixed Pressure',
    minLevel: 116,
    maxLevel: 155,
    maxConcurrent: 7,
    speedScale: 1.2,
    intervalBaseMs: 860,
    includeLowerEntries: true,
    timeLimitSec: 85,
  },
  {
    band: 6,
    label: 'High Tempo',
    minLevel: 156,
    maxLevel: 195,
    maxConcurrent: 8,
    speedScale: 1.28,
    intervalBaseMs: 770,
    includeLowerEntries: true,
    timeLimitSec: 85,
  },
  {
    band: 7,
    label: 'Expert Gauntlet',
    minLevel: 196,
    maxLevel: 230,
    maxConcurrent: 8,
    speedScale: 1.26,
    intervalBaseMs: 760,
    includeLowerEntries: true,
    timeLimitSec: 90,
  },
  {
    band: 8,
    label: 'Mastery Finale',
    minLevel: 231,
    maxLevel: 250,
    maxConcurrent: 8,
    speedScale: 1.32,
    intervalBaseMs: 720,
    includeLowerEntries: true,
    timeLimitSec: 92,
  },
];

function getBandForLevel(levelNumber: number): DifficultyBandSpec {
  return (
    DIFFICULTY_BANDS_250.find((b) => levelNumber >= b.minLevel && levelNumber <= b.maxLevel) ??
    DIFFICULTY_BANDS_250[DIFFICULTY_BANDS_250.length - 1]
  );
}

/** Deterministic pseudo-random helper so all 500 levels are 100% reproducible across sessions */
function seededHash(modeIndex: number, levelNumber: number, salt: number): number {
  let x = (modeIndex + 1) * 73856093 ^ levelNumber * 19349663 ^ salt * 83492791;
  x = ((x >>> 16) ^ x) * 0x45d9f3b;
  x = ((x >>> 16) ^ x) * 0x45d9f3b;
  x = (x >>> 16) ^ x;
  return (x >>> 0) / 4294967295;
}

/**
 * Resolves the curated target pool for each level from its consolidated legacy category sources,
 * preserving the thematic biome identity of each chapter and blending paired Finale waves.
 */
function resolveTargetPool(modeId: ModeId, levelNumber: number, legacyCategories: LegacyModeId[]): TargetDefinition[] {
  if (legacyCategories.length > 0) {
    const uniqueCats = Array.from(new Set(legacyCategories));
    const pooled = uniqueCats.flatMap((cat) => TARGETS_BY_LEGACY_CATEGORY[cat]);
    if (pooled.length > 0) {
      return pooled;
    }
  }
  // Fantasy Garden Finale (fruit-veggie-world 201..250) mixes all 16 Fruit & Veggie targets
  return TARGETS_BY_MODE[modeId];
}

function buildLevel(modeId: ModeId, modeIndex: number, levelNumber: number): LevelDefinition {
  const levelId = `${modeId}-${pad3(levelNumber)}`;
  const chapter = getChapterForLevel(modeId, levelNumber);
  const chapterLevelNumber = ((levelNumber - 1) % 50) + 1;
  const legacySources = getLegacySourcesForNewLevel(levelId);
  const legacySourceIds = legacySources.map((s) => s.legacyLevelId);
  const legacyCategories = legacySources.map((s) => s.legacyModeId);

  const band = getBandForLevel(levelNumber);
  const pool = resolveTargetPool(modeId, levelNumber, legacyCategories);

  // Subtle chapter-rhythm pacing so the start of each chapter feels welcoming yet builds to its L50 boss wave
  const chapterRamp = (chapterLevelNumber - 1) / 49; // 0..1 within chapter
  const modePaceOffset = modeId === 'animal-kingdom' ? 0.03 : 0.0;
  const speedMultiplier = Number(
    (band.speedScale + modePaceOffset + chapterRamp * 0.06).toFixed(2)
  );

  // Total targets required to complete scales smoothly from 6 (L1) to ~24 (L250)
  const requiredHits = Math.min(24, Math.max(6, Math.round(6 + (levelNumber - 1) * 0.072)));
  const extraBuffer = Math.max(3, Math.ceil(requiredHits * 0.35));
  const totalSpawnCount = requiredHits + extraBuffer;

  // Choose 2 to 4 target archetypes depending on level & chapter progression
  const groupCount = Math.min(
    pool.length,
    levelNumber <= 12 ? 2 : levelNumber <= 80 ? 3 : 4
  );

  const chosenTargets: TargetDefinition[] = [];
  for (let i = 0; i < groupCount; i++) {
    const pickIdx = Math.floor(seededHash(modeIndex, levelNumber, i + 7) * pool.length);
    let candidate = pool[pickIdx];
    let guard = 0;
    while (chosenTargets.includes(candidate) && guard < pool.length) {
      candidate = pool[(pickIdx + guard + 1) % pool.length];
      guard++;
    }
    chosenTargets.push(candidate);
  }

  const targetGroups: LevelTargetGroup[] = [];
  let remaining = totalSpawnCount;
  let totalHpPool = 0;

  for (let i = 0; i < chosenTargets.length; i++) {
    const target = chosenTargets[i];
    const count =
      i === chosenTargets.length - 1
        ? Math.max(1, remaining)
        : Math.max(1, Math.round(totalSpawnCount / chosenTargets.length));
    remaining = Math.max(0, remaining - count);
    totalHpPool += count * target.hitPoints;

    let directions: SpawnDirection[];
    if (!band.includeLowerEntries) {
      directions = UPPER_SIDE_DIRECTIONS;
    } else if (i === chosenTargets.length - 1 && levelNumber >= 16) {
      directions = [...UPPER_SIDE_DIRECTIONS, ...LOWER_DIRECTIONS];
    } else {
      directions = ALL_DIRECTIONS;
    }

    const jitter = Math.round((seededHash(modeIndex, levelNumber, i + 31) - 0.5) * 140);
    const intervalMs = Math.max(460, band.intervalBaseMs + jitter);

    targetGroups.push({
      targetId: target.targetId,
      count,
      directions,
      intervalMs,
      speedMultiplier,
    });
  }

  // Fair ammo allocation: at least 2.2x total HP pool + 14 buffer rounds
  const ammoTotal = Math.max(24, Math.ceil(totalHpPool * 2.25) + 14);
  const startingGrenades = levelNumber === 1 ? 2 : levelNumber % 5 === 0 ? 3 : 2;
  const maxEscapes = Math.max(5, Math.min(8, 8 - Math.floor((band.band - 1) / 2)));

  const provenanceNote =
    legacySourceIds.length > 0
      ? `Migrated from ${legacySourceIds.join(' + ')}`
      : `v1.1 Fantasy Garden Finale expansion`;

  return {
    levelId,
    modeId,
    levelNumber,
    chapterNumber: chapter.chapterNumber,
    chapterId: chapter.chapterId,
    chapterName: chapter.displayName,
    chapterLevelNumber,
    legacySourceIds,
    difficultyBand: band.band,
    difficultyLabel: band.label,
    maxConcurrentTargets: band.maxConcurrent,
    targetGroups,
    playerResources: {
      ammoTotal,
      startingGrenades,
    },
    objectives: {
      requiredHits,
      targetScore: requiredHits * 45 + levelNumber * 12,
      timeLimitSec: band.timeLimitSec,
      maxEscapes,
    },
    rewards: {
      completionBonus: 150 + levelNumber * 12,
      grenadeReward: levelNumber % 4 === 0 ? 1 : 0,
    },
    balanceMetadata: {
      version: CONFIG_VERSION,
      notes: `${chapter.displayName} L${chapterLevelNumber}/50 (${band.label}) — ${provenanceNote}`,
      testStatus: 'pending-playtest',
    },
    configurationVersion: CONFIG_VERSION,
  };
}

/** Complete 500-level data repository (250 per mode × 2 modes = 500 levels across 10 chapters). */
export const LEVELS_BY_MODE: Record<ModeId, LevelDefinition[]> = MODE_IDS.reduce(
  (acc, modeId, modeIdx) => {
    const modeLevels: LevelDefinition[] = [];
    for (let lvl = 1; lvl <= 250; lvl++) {
      modeLevels.push(buildLevel(modeId, modeIdx, lvl));
    }
    acc[modeId] = modeLevels;
    return acc;
  },
  {} as Record<ModeId, LevelDefinition[]>
);

export const ALL_LEVELS: LevelDefinition[] = MODE_IDS.flatMap((m) => LEVELS_BY_MODE[m]);

export function getLevelDefinition(modeId: ModeId, levelNumber: number): LevelDefinition {
  const safeNum = Math.max(1, Math.min(250, Math.floor(levelNumber)));
  return LEVELS_BY_MODE[modeId][safeNum - 1];
}

export function getChapterLevels(
  modeId: ModeId,
  chapterNumber: 1 | 2 | 3 | 4 | 5
): LevelDefinition[] {
  const startIdx = (chapterNumber - 1) * 50;
  return LEVELS_BY_MODE[modeId].slice(startIdx, startIdx + 50);
}
