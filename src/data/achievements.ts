import { SCORING_CONFIG } from '../config/scoring-config';
import type { AchievementDefinition } from '../config/types';

export const ACHIEVEMENTS: AchievementDefinition[] = [
  {
    id: 'first-target-hit',
    title: 'First Target Hit',
    description: 'Land your first successful individual projectile hit.',
    goal: 1,
    metricKey: 'totalHits',
  },
  {
    id: 'precision-shooter',
    title: 'Precision Shooter',
    description: `Complete a level with at least ${SCORING_CONFIG.precisionShooterAccuracyThreshold}% individual shooting accuracy.`,
    goal: SCORING_CONFIG.precisionShooterAccuracyThreshold,
    metricKey: 'bestAccuracy',
  },
  {
    id: 'perfect-round',
    title: 'Perfect Round',
    description: 'Complete a level with zero missed shots.',
    goal: 1,
    metricKey: 'perfectRounds',
  },
  {
    id: 'consecutive-hits',
    title: 'Consecutive Hits',
    description: `Reach a streak of ${SCORING_CONFIG.consecutiveHitsAchievementGoal} consecutive individual hits.`,
    goal: SCORING_CONFIG.consecutiveHitsAchievementGoal,
    metricKey: 'bestStreak',
  },
  {
    id: 'grenade-specialist',
    title: 'Grenade Specialist',
    description: `Tag ${SCORING_CONFIG.grenadeSpecialistGoal} eligible targets using limited-radius grenades.`,
    goal: SCORING_CONFIG.grenadeSpecialistGoal,
    metricKey: 'grenadeTargetsAffected',
  },
  {
    id: 'mode-master',
    title: 'Mode Master',
    description: `Complete ${SCORING_CONFIG.modeMasterLevelsGoal} levels in any single game mode.`,
    goal: SCORING_CONFIG.modeMasterLevelsGoal,
    metricKey: 'bestModeCompletedCount',
  },
  {
    id: 'level-50',
    title: 'Level 50 Veteran',
    description: 'Complete Level 50 in any mode campaign.',
    goal: 50,
    metricKey: 'highestLevelCompleted',
  },
  {
    id: 'level-100',
    title: 'Level 100 Legend',
    description: 'Complete the Level 100 challenge and earn the Elite Rifle milestone.',
    goal: 100,
    metricKey: 'highestLevelCompleted',
  },
];
