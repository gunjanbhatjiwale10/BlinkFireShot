export const APP_VERSION = '1.2.0';
export const CONFIG_VERSION = '1.2.0';
export const SAVE_SCHEMA_VERSION = 3;

export type CampaignModeId = 'animal-kingdom' | 'fruit-veggie-world';

export type ArcadeModeId = 'survival-rush' | 'endless-marathon';

export type PlayModeId = CampaignModeId | ArcadeModeId;

/** Frozen backwards-compatible alias preserving all v1.1 campaign references. */
export type ModeId = CampaignModeId;

export type SessionKind = 'campaign' | 'survival-rush' | 'endless-marathon';

export type LegacyModeId =
  | 'herbivores'
  | 'carnivores'
  | 'omnivores'
  | 'fruits'
  | 'vegetables';

export type WeaponId =
  | 'basic-blaster'
  | 'double-barrel'
  | 'rapid-shooter'
  | 'precision-blaster'
  | 'advanced-blaster'
  | 'elite-blaster';

export type LegacyWeaponId =
  | 'basic-rifle'
  | 'double-barrel'
  | 'rapid-shooter'
  | 'advanced-shooter'
  | 'elite-rifle';

export type ChapterAtmosphereType =
  | 'green-forest'
  | 'savannah-adventure'
  | 'wild-jungle'
  | 'arctic-frontier'
  | 'animal-finale'
  | 'sunny-orchard'
  | 'tropical-paradise'
  | 'vegetable-farm'
  | 'harvest-valley'
  | 'fantasy-garden-finale';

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

export interface ChapterTheme {
  skyTop: string;
  skyBottom: string;
  horizonColor: string;
  midgroundColor: string;
  groundColor: string;
  railColor: string;
  accentColor: string;
  atmosphereType: ChapterAtmosphereType;
}

export interface ChapterDefinition {
  chapterId: string;
  modeId: ModeId;
  chapterNumber: 1 | 2 | 3 | 4 | 5;
  displayName: string;
  subtitle: string;
  levelStart: number; // 1, 51, 101, 151, 201
  levelEnd: number; // 50, 100, 150, 200, 250
  levelCount: number; // 50
  theme: ChapterTheme;
}

export interface ModeTheme {
  skyTop: string;
  skyBottom: string;
  horizonColor: string;
  groundColor: string;
  railColor: string;
  accentColor: string;
  badgeText: string;
  atmosphereType: ChapterAtmosphereType;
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
  consolidatedLegacyModes: LegacyModeId[];
  totalLevels: number; // 250
  chapters: ChapterDefinition[];
  theme: ModeTheme;
  configurationVersion: string;
}

export interface TargetDefinition {
  targetId: string;
  modeId: ModeId;
  legacyCategory: LegacyModeId;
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

export type WeaponUnlockType = 'starter' | 'achievement';

export interface WeaponVisualProfile {
  silhouette: 'basic' | 'double-barrel' | 'rapid' | 'precision' | 'advanced' | 'elite';
  bodyHex: string;
  secondaryHex: string;
  muzzleFlashStyle: 'burst' | 'twin-spark' | 'pulse-ring' | 'diamond-pin' | 'plasma-star' | 'solar-flare';
  trailStyle: 'classic' | 'twin-streak' | 'dashed-bolt' | 'needle-beam' | 'energy-ribbon' | 'gilded-comet';
  recoilKickPx: number;
}

export interface WeaponDefinition {
  weaponId: WeaponId;
  displayName: string;
  description: string;
  unlockType: WeaponUnlockType;
  unlockLevel: number; // 1 for starters, 0 when achievement-gated
  unlockAchievementId?: string;
  unlockRequirementSummary: string;
  /** Equal gameplay baseline parameters across all 6 weapons (visual/audio differentiation only). */
  projectileSpeed: number;
  fireIntervalMs: number;
  reloadDurationMs: number;
  magazineCapacity: number;
  aimStability: number; // 0..1
  alternatingBarrels: boolean;
  allowHoldRepeat: boolean;
  projectileAsset: string;
  muzzleFlashAsset: string;
  fireAudio: string;
  reloadAudio: string;
  accentHex: string;
  visualProfile: WeaponVisualProfile;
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
  levelNumber: number; // 1..250
  chapterNumber: 1 | 2 | 3 | 4 | 5;
  chapterId: string;
  chapterName: string;
  chapterLevelNumber: number; // 1..50
  legacySourceIds: string[];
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
  chapterNumber: 1 | 2 | 3 | 4 | 5;
  chapterName: string;
  chapterLevelNumber: number;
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

export interface SurvivalDifficultyTier {
  waveStart: number;
  elapsedStartSec: number;
  label: string;
  maxConcurrent: number;
  spawnIntervalMs: number;
  speedMultiplier: number;
  includeLowerEntries: boolean;
  maxTargetHp: 1 | 2 | 3;
  heavyTargetWeight: number;
}

export interface SurvivalModeConfig {
  modeId: ArcadeModeId;
  displayName: string;
  subtitle: string;
  description: string;
  durationLimitSec: number | null;
  maxEscapes: number;
  startingGrenades: number;
  infiniteReserveAmmo: boolean;
  completionBonusPoints: number;
  waveIntervalSec: number;
  backdropTheme: 'survival-rush-sunset' | 'endless-marathon-coliseum';
  accentColor: string;
  tiers: SurvivalDifficultyTier[];
}

export interface SurvivalResultSummary {
  sessionKind: 'survival-rush' | 'endless-marathon';
  modeId: ArcadeModeId;
  displayName: string;
  completed: boolean;
  failureReason?: 'escapes';
  finalScore: number;
  baseHitPoints: number;
  targetBonusPoints: number;
  comboBonusPoints: number;
  completionBonusPoints: number;
  grenadeScorePoints: number;
  durationSec: number;
  waveReached: number;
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
  isNewPersonalBest: boolean;
  previousBestScore: number;
}

export interface SurvivalModeRecord {
  runsPlayed: number;
  completions: number;
  bestScore: number;
  bestWave: number;
  bestTargetsDestroyed: number;
  bestAccuracy: number;
  bestStreak: number;
  longestDurationSec: number;
  totalScore: number;
  totalTargetsDestroyed: number;
  totalPlayTimeSec: number;
  lastPlayedAt?: string;
}

export interface SurvivalRecordsMap {
  survivalRush: SurvivalModeRecord;
  endlessMarathon: SurvivalModeRecord;
}

export interface AchievementDefinition {
  id: string;
  title: string;
  description: string;
  goal: number;
  rewardWeaponId?: WeaponId;
  featured?: boolean;
  metricKey:
    | 'totalHits'
    | 'bestAccuracy'
    | 'perfectRounds'
    | 'bestStreak'
    | 'grenadeTargetsAffected'
    | 'bestModeCompletedCount'
    | 'highestLevelCompleted'
    | 'qualifyingLevels85Count'
    | 'qualifyingLevels90Count';
}

export type DifficultySetting = 'easy' | 'normal' | 'hard';

export interface DifficultyPreset {
  id: DifficultySetting;
  label: string;
  description: string;
  targetSpeedMultiplier: number;
  campaignEscapeDelta: number;
  survivalEscapeDelta: number;
}

export type ControlInputMode = 'touch' | 'motion';

export interface MotionControlSettings {
  controlMode: ControlInputMode;
  sensitivity: number; // 0.5..2.5
  deadzone: number; // 0.02..0.25
  invertAxis: boolean;
  calibrationOffsetDeg: number; // -45..45
}

export type MotionCapabilityStatus =
  | 'unprobed'
  | 'detecting'
  | 'active'
  | 'permission-required'
  | 'permission-denied'
  | 'blocked-by-environment'
  | 'unsupported';

export interface MotionRuntimeSnapshot {
  status: MotionCapabilityStatus;
  tiltNorm: number; // -1..1
  rawAxisDeg: number;
  orientationDeg: 0 | 90 | 180 | 270;
  isFallbackActive: boolean;
  statusMessage: string;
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
  difficulty: DifficultySetting;
  motionControls: MotionControlSettings;
}

export interface ModeProgressRecord {
  highestUnlockedLevel: number; // 1..250
  completedLevels: Record<
    number,
    {
      bestScore: number;
      bestAccuracy: number;
      completions: number;
    }
  >;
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

export interface LegacyMigrationAudit {
  fromSchemaVersion: number;
  migratedAt: string;
  legacyHighestGlobalLevel: number;
  legacyCompletedCount: number;
  legacyModesSummary: Record<string, number>;
}

export interface SaveDataV3 {
  schemaVersion: 3;
  savedAt: string;
  checksum: string;
  selectedWeapon: WeaponId;
  unlockedWeapons: WeaponId[];
  highestGlobalLevelCompleted: number;
  /** Deduplicated canonical level keys ("<modeId>-<001..250>") completed with >=85% individual shooting accuracy */
  qualifyingLevels85: string[];
  /** Deduplicated canonical level keys ("<modeId>-<001..250>") completed with >=90% individual shooting accuracy */
  qualifyingLevels90: string[];
  modes: Record<ModeId, ModeProgressRecord>;
  achievements: Record<
    string,
    {
      unlocked: boolean;
      unlockedAt?: string;
      progress: number;
    }
  >;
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
  survivalRecords?: SurvivalRecordsMap;
  migratedFromLegacy?: LegacyMigrationAudit;
}

/** Backwards-compatible aliases kept for internal module ergonomics while enforcing schemaVersion: 3 */
export type SaveDataV2 = SaveDataV3;
export type SaveDataV1 = SaveDataV3;

export interface ActiveHudSnapshot {
  gameplayState: GameplayState;
  sessionKind: SessionKind;
  playModeId: PlayModeId;
  modeDisplayName: string;
  difficulty: DifficultySetting;
  waveNumber: number;
  infiniteReserveAmmo: boolean;
  modeId: ModeId;
  levelNumber: number;
  levelId: string;
  chapterNumber: 1 | 2 | 3 | 4 | 5;
  chapterName: string;
  chapterLevelNumber: number;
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
