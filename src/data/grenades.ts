import { PROVISIONAL_DEFAULTS } from '../config/provisional-defaults';
import { SCORING_CONFIG } from '../config/scoring-config';
import { CONFIG_VERSION, type GrenadeConfig } from '../config/types';

export const GRENADE_CONFIG: GrenadeConfig = {
  maximumInventory: PROVISIONAL_DEFAULTS.grenadeMaxInventory,
  defaultStartingInventory: 2,
  replenishmentHitThreshold: PROVISIONAL_DEFAULTS.grenadeReplenishmentHitThreshold,
  detonationDelayMs: 520,
  explosionRadius: PROVISIONAL_DEFAULTS.grenadeExplosionRadiusPx,
  effectDurationMs: 420,
  baseDamage: 2,
  scorePerAffectedTarget: SCORING_CONFIG.grenadeBaseScorePerTarget,
  cooldownMs: 650,
  visualEffect: 'fx_grenade_blast',
  audioEffect: 'sfx_grenade_detonate',
  configurationVersion: CONFIG_VERSION,
};
