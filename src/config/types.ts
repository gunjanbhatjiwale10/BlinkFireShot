export const APP_VERSION = '1.0.0';
export const CONFIG_VERSION = '1.0.0';
export const SAVE_SCHEMA_VERSION = 1;

export type ModeId = 'herbivores' | 'carnivores' | 'omnivores' | 'fruits' | 'vegetables';

export type WeaponId =
  | 'basic-rifle'
  | 'double-barrel'
  | 'rapid-shooter'
  | 'advanced-shooter'
  | 'elite-rifle';

export type SpawnDirection =
  | 'top'
  | 'left'
  | 'right'
  | 'bottom'
  | 'top-left'
  | 'top-right'
  | 'bottom-left'
  | 'bottom-right';

export type MovementPathType =
  | 'linear'
  | 'sine-wave'
  | 'arc-dive'
  | 'lower-rise-arc'
  | 'zigzag';

export type GameplayState =
  | 'Loading'
  | 'Ready'
  | 'Playing'
  | 'Paused'
  | 'LevelComplete'
  | 'LevelFailed'
  | 'Results'
  | 'ErrorRecovery';

export type ScreenId =
  | 'loading'
  | 'menu'
  | 'modes'
  | 'levels'
  | 'weapons'
  | 'gameplay'
  | 'statistics'
  | 'achievements'
  | 'settings'
  | 'help';

export interface WorldConfig {
  width: number;
  height: number;
  railY: number;
  railMinX: number;
  railMaxX: number;
  gunOriginOffsetY: number;
  gunMoveSpeed: number;
  maxDeltaMs: number;
  lowerEntryReachableY: number;
}

export interface ModeTheme {
  skyTop: string;
  skyBottom: string;
  horizonColor: string;
  groundColor: string;
  railColor: string;
  accentColor: string;
  badgeText: string;
  atmosphereType: 'savanna' | 'canyon' | 'woodland' | 'orchard' | 'garden';
}

export interface ModeDefinition {
  modeId: ModeId;
  displayName: string;
  subtitle: string;
  description: string;
  objectiveSummary: string;
  endConditionSummary: string;
  scoringSummary: string;
  specialMechanicSummary: string;
  theme: ModeTheme;
  configurationVersion: string;
}

export interface TargetDefinition {
  targetId: string;
  modeId: ModeId;
  displayName: string;
  assetKey: string;
  animationKey: string;
  hitPoints: number;
  collisionRadius: number;
  speedMin: number;
  speedMax: number;
  spawnWeight: number;
  pointValue: number;
  allowedPaths: MovementPathType[];
  escapeRule: 'count-escape' | 'no-escape-penalty';
  grenadeResistance: number; // 0 = full damage (2), 0.5 = half damage (1)
  specialFlags: string[];
  enabled: boolean;
  configurationVersion: string;
}

export interface WeaponDefinition {
  weaponId: WeaponId;
  displayName: string;
  description: string;
  unlockLevel: number;
  projectileSpeed: number;
  fireIntervalMs: number;
  reloadDurationMs: number;
  magazineCapacity: number;
  aimStability: number; // 0..1 (1 = rock solid reticle / zero drift)
  alternatingBarrels: boolean;
  allowHoldRepeat: boolean;
  projectileAsset: string;
  muzzleFlashAsset: string;
  fireAudio: string;
  reloadAudio: string;
  accentHex: string;
  enabled: boolean;
  configurationVersion: string;
}

export interface GrenadeConfig {
  maximumInventory: number;
  defaultStartingInventory: number;
  replenishmentHitThreshold: number;
  detonationDelayMs: number;
  explosionRadius: number;
  effectDurationMs: number;
  baseDamage: number;
  scorePerAffectedTarget: number;
  cooldownMs: number;
  visualEffect: string;
  audioEffect: string;
  configurationVersion: string;
}

export interface LevelTargetGroup {
  targetId: string;
  count: number;
  directions: SpawnDirection[];
  intervalMs: number;
  speedMultiplier: number;
}

export interface LevelObjectives {
  requiredHits: number;
  targetScore?: number;
  timeLimitSec?: number;
  maxEscapes: number;
}

export interface LevelRewards {
  completionBonus: number;
  grenadeReward: number;
}

export interface LevelDefinition {
  levelId: string;
  modeId: ModeId;
  levelNumber: number; // 1..100
  difficultyBand: number; // 1..8
  difficultyLabel: string;
  maxConcurrentTargets: number;
  targetGroups: LevelTargetGroup[];
  playerResources: {
    ammoTotal: number;
    startingGrenades: number;
  };
  objectives: LevelObjectives;
  rewards: LevelRewards;
  balanceMetadata: {
    version: string;
    notes: string;
    testStatus: 'generated' | 'pending-playtest' | 'qa-verified';
  };
  configurationVersion: string;
}

export interface ScoreEvent {
  eventId: string;
  type: 'shot-hit' | 'grenade-hit' | 'combo-bonus' | 'accuracy-bonus' | 'completion-bonus';
  points: number;
  targetId?: string;
  shotId?: string;
  grenadeEventId?: string;
  timestampMs: number;
}

export interface LevelResultSummary {
  levelId: string;
  modeId: ModeId;
  levelNumber: number;
  completed: boolean;
  failureReason?: 'escapes' | 'timeout' | 'ammo-exhausted' | 'targets-depleted';
  finalScore: number;
  baseHitPoints: number;
  targetBonusPoints: number;
  comboBonusPoints: number;
  accuracyBonusPoints: number;
  completionBonusPoints: number;
  grenadeScorePoints: number;
  durationSec: number;
  targetsHit: number;
  targetsDestroyed: number;
  targetsEscaped: number;
  shotsFired: number;
  individualShotHits: number;
  misses: number;
  accuracyPercent: number;
  bestStreak: number;
  grenadesUsed: number;
  targetsAffectedByGrenades: number;
  weaponUsed: WeaponId;
  grenadeRewardEarned: number;
  newlyUnlockedWeapons: WeaponId[];
  newlyUnlockedAchievements: string[];
  isNewPersonalBest: boolean;
  previousBestScore: number;
}

export interface AchievementDefinition {
  id: string;
  title: string;
  description: string;
  goal: number;
  metricKey:
    | 'totalHits'
    | 'bestAccuracy'
    | 'perfectRounds'
    | 'bestStreak'
    | 'grenadeTargetsAffected'
    | 'bestModeCompletedCount'
    | 'highestLevelCompleted';
}

export interface PlayerSettings {
  musicVolume: number; // 0..1
  sfxVolume: number; // 0..1
  musicMuted: boolean;
  sfxMuted: boolean;
  aimSensitivity: number; // 0.5..2.0
  aimGuideEnabled: boolean;
  quality: 'high' | 'medium' | 'low';
  mobileDragRail: boolean;
}

export interface ModeProgressRecord {
  highestUnlockedLevel: number; // 1..100
  completedLevels: Record<number, {
    bestScore: number;
    bestAccuracy: number;
    completions: number;
  }>;
  stats: {
    gamesPlayed: number;
    levelsCompleted: number;
    totalScore: number;
    totalHits: number;
    totalShots: number;
    totalGrenadesUsed: number;
    totalGrenadeTargets: number;
    bestStreak: number;
  };
}

export interface SaveDataV1 {
  schemaVersion: 1;
  savedAt: string;
  checksum: string;
  selectedWeapon: WeaponId;
  unlockedWeapons: WeaponId[];
  highestGlobalLevelCompleted: number;
  modes: Record<ModeId, ModeProgressRecord>;
  achievements: Record<string, {
    unlocked: boolean;
    unlockedAt?: string;
    progress: number;
  }>;
  lifetimeStats: {
    totalScore: number;
    totalShotsFired: number;
    totalIndividualHits: number;
    totalMisses: number;
    totalTargetsDestroyed: number;
    totalTargetsEscaped: number;
    totalGrenadesUsed: number;
    totalGrenadeTargetsAffected: number;
    perfectRounds: number;
    bestStreak: number;
    bestAccuracy: number;
    playTimeSec: number;
  };
  settings: PlayerSettings;
}

export interface ActiveHudSnapshot {
  gameplayState: GameplayState;
  modeId: ModeId;
  levelNumber: number;
  levelId: string;
  score: number;
  combo: number;
  bestStreak: number;
  targetsDestroyed: number;
  requiredHits: number;
  targetsEscaped: number;
  maxEscapes: number;
  magazineAmmo: number;
  magazineCapacity: number;
  reserveAmmo: number;
  isReloading: boolean;
  reloadProgress: number; // 0..1
  grenades: number;
  maxGrenades: number;
  grenadeReplenishProgress: number; // hits toward next grenade
  grenadeReplenishThreshold: number;
  timeRemainingSec: number | null;
  elapsedSec: number;
  weaponId: WeaponId;
  shotsFired: number;
  individualHits: number;
  accuracyPercent: number;
  aimRejectedNotice: boolean;
  errorMessage?: string;
}
