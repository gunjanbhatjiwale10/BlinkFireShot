import type { AchievementDefinition } from '../config/types';

export const SHARP_SHOOTER_ACCURACY_THRESHOLD = 85;
export const SHARP_SHOOTER_LEVEL_GOAL = 25;

export const MASTER_MARKSMAN_ACCURACY_THRESHOLD = 90;
export const MASTER_MARKSMAN_LEVEL_GOAL = 100;

export const ACHIEVEMENT_CATALOG: AchievementDefinition[] = [
  {
    id: 'sharp-shooter',
    title: 'Sharp Shooter',
    description: 'Complete 25 unique levels with at least 85% individual shooting accuracy. Unlocks Advanced Blaster.',
    goal: SHARP_SHOOTER_LEVEL_GOAL,
    rewardWeaponId: 'advanced-blaster',
    featured: true,
    metricKey: 'qualifyingLevels85Count',
  },
  {
    id: 'master-marksman',
    title: 'Master Marksman',
    description: 'Complete 100 unique levels with at least 90% individual shooting accuracy. Unlocks Elite Blaster.',
    goal: MASTER_MARKSMAN_LEVEL_GOAL,
    rewardWeaponId: 'elite-blaster',
    featured: true,
    metricKey: 'qualifyingLevels90Count',
  },
  {
    id: 'first-target-hit',
    title: 'First Tag',
    description: 'Land your very first precision projectile hit on any target.',
    goal: 1,
    metricKey: 'totalHits',
  },
  {
    id: 'sharpshooter-90',
    title: 'Precision Ace',
    description: 'Complete a level with at least 90% individual shooting accuracy.',
    goal: 90,
    metricKey: 'bestAccuracy',
  },
  {
    id: 'perfect-round',
    title: 'Flawless Run',
    description: 'Complete any level with zero missed shots and zero escaped targets.',
    goal: 1,
    metricKey: 'perfectRounds',
  },
  {
    id: 'combo-streak-10',
    title: 'Hot Streak',
    description: 'Reach a consecutive hit combo streak of 10 or more.',
    goal: 10,
    metricKey: 'bestStreak',
  },
  {
    id: 'grenade-tactician',
    title: 'Blast Tactician',
    description: 'Affect 25 targets cumulatively using limited-radius grenades.',
    goal: 25,
    metricKey: 'grenadeTargetsAffected',
  },
  {
    id: 'chapter-master',
    title: 'Chapter Champion',
    description: 'Complete 50 levels in a single game mode to clear a full chapter.',
    goal: 50,
    metricKey: 'bestModeCompletedCount',
  },
  {
    id: 'century-victor',
    title: 'Century Victor',
    description: 'Reach and complete Level 100 in any mode.',
    goal: 100,
    metricKey: 'highestLevelCompleted',
  },
  {
    id: 'mode-master',
    title: 'World Conqueror',
    description: 'Complete all 250 levels across all 5 chapters in any mode.',
    goal: 250,
    metricKey: 'bestModeCompletedCount',
  },
];

export const ACHIEVEMENTS = ACHIEVEMENT_CATALOG;

export const ACHIEVEMENT_MAP: Record<string, AchievementDefinition> = ACHIEVEMENT_CATALOG.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<string, AchievementDefinition>
);
