import type { ArcadeModeId, SurvivalModeConfig } from '../config/types';

/**
 * BlinkFireShot v1.2 — Survival & Arcade Mode Configurations
 * M2 activates Survival Rush (5-minute timed mixed-target mode across all 33 targets).
 * Endless Marathon is scheduled for M3.
 */
export const SURVIVAL_RUSH_CONFIG: SurvivalModeConfig = {
  modeId: 'survival-rush',
  displayName: 'Survival Rush',
  subtitle: '5-Minute Timed Mixed-Target Rush',
  description:
    'Hold the line for 5 full minutes against waves drawn from all 33 Animal Kingdom and Fruit & Veggie World targets. Keep escapes at 15 or fewer.',
  durationLimitSec: 300,
  maxEscapes: 15,
  startingGrenades: 3,
  infiniteReserveAmmo: true,
  completionBonusPoints: 500,
  waveIntervalSec: 30,
  backdropTheme: 'survival-rush-sunset',
  accentColor: '#F97316',
  tiers: [
    {
      waveStart: 1,
      elapsedStartSec: 0,
      label: 'Warmup Rush',
      maxConcurrent: 4,
      spawnIntervalMs: 1150,
      speedMultiplier: 0.95,
      includeLowerEntries: false,
      maxTargetHp: 1,
      heavyTargetWeight: 0,
    },
    {
      waveStart: 3,
      elapsedStartSec: 60,
      label: 'Crosswind Surge',
      maxConcurrent: 5,
      spawnIntervalMs: 980,
      speedMultiplier: 1.05,
      includeLowerEntries: true,
      maxTargetHp: 2,
      heavyTargetWeight: 0,
    },
    {
      waveStart: 5,
      elapsedStartSec: 120,
      label: 'Mixed Stampede',
      maxConcurrent: 6,
      spawnIntervalMs: 860,
      speedMultiplier: 1.14,
      includeLowerEntries: true,
      maxTargetHp: 3,
      heavyTargetWeight: 0.14,
    },
    {
      waveStart: 7,
      elapsedStartSec: 180,
      label: 'Overdrive',
      maxConcurrent: 7,
      spawnIntervalMs: 760,
      speedMultiplier: 1.22,
      includeLowerEntries: true,
      maxTargetHp: 3,
      heavyTargetWeight: 0.22,
    },
    {
      waveStart: 9,
      elapsedStartSec: 240,
      label: 'Final Minute Frenzy',
      maxConcurrent: 8,
      spawnIntervalMs: 680,
      speedMultiplier: 1.3,
      includeLowerEntries: true,
      maxTargetHp: 3,
      heavyTargetWeight: 0.28,
    },
  ],
};

export const ENDLESS_MARATHON_CONFIG: SurvivalModeConfig = {
  modeId: 'endless-marathon',
  displayName: 'Endless Marathon',
  subtitle: 'Unlimited Endurance Mixed-Target Arena',
  description:
    'Outlast unlimited escalating waves drawn from all 33 targets. Intensity rises every 45s or 20 tags—session ends when 13 targets escape.',
  durationLimitSec: null,
  maxEscapes: 12,
  startingGrenades: 3,
  infiniteReserveAmmo: true,
  completionBonusPoints: 0,
  waveIntervalSec: 45,
  backdropTheme: 'endless-marathon-coliseum',
  accentColor: '#8B5CF6',
  tiers: [
    {
      waveStart: 1,
      elapsedStartSec: 0,
      label: 'Coliseum Opening',
      maxConcurrent: 4,
      spawnIntervalMs: 1150,
      speedMultiplier: 0.95,
      includeLowerEntries: false,
      maxTargetHp: 1,
      heavyTargetWeight: 0,
    },
    {
      waveStart: 2,
      elapsedStartSec: 45,
      label: 'Twilight Shift',
      maxConcurrent: 4,
      spawnIntervalMs: 1087,
      speedMultiplier: 1.0,
      includeLowerEntries: true,
      maxTargetHp: 2,
      heavyTargetWeight: 0,
    },
    {
      waveStart: 3,
      elapsedStartSec: 90,
      label: 'Stamina Surge',
      maxConcurrent: 5,
      spawnIntervalMs: 1027,
      speedMultiplier: 1.04,
      includeLowerEntries: true,
      maxTargetHp: 3,
      heavyTargetWeight: 0.05,
    },
    {
      waveStart: 5,
      elapsedStartSec: 180,
      label: 'Starlight Gauntlet',
      maxConcurrent: 6,
      spawnIntervalMs: 917,
      speedMultiplier: 1.13,
      includeLowerEntries: true,
      maxTargetHp: 3,
      heavyTargetWeight: 0.1,
    },
    {
      waveStart: 9,
      elapsedStartSec: 360,
      label: 'Marathon Apex',
      maxConcurrent: 8,
      spawnIntervalMs: 731,
      speedMultiplier: 1.31,
      includeLowerEntries: true,
      maxTargetHp: 3,
      heavyTargetWeight: 0.2,
    },
  ],
};

export const ACTIVE_SURVIVAL_MODES: SurvivalModeConfig[] = [
  SURVIVAL_RUSH_CONFIG,
  ENDLESS_MARATHON_CONFIG,
];

export const SURVIVAL_MODE_MAP: Partial<Record<ArcadeModeId, SurvivalModeConfig>> = {
  'survival-rush': SURVIVAL_RUSH_CONFIG,
  'endless-marathon': ENDLESS_MARATHON_CONFIG,
};

export function getSurvivalModeConfig(modeId: ArcadeModeId): SurvivalModeConfig | null {
  return SURVIVAL_MODE_MAP[modeId] ?? null;
}
