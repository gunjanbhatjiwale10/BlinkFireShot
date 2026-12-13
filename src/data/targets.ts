import { CONFIG_VERSION, type ModeId, type TargetDefinition } from '../config/types';

function makeTarget(
  targetId: string,
  modeId: ModeId,
  displayName: string,
  hitPoints: number,
  collisionRadius: number,
  speedMin: number,
  speedMax: number,
  spawnWeight: number,
  pointValue: number,
  allowedPaths: TargetDefinition['allowedPaths'],
  grenadeResistance = 0,
  specialFlags: string[] = []
): TargetDefinition {
  return {
    targetId,
    modeId,
    displayName,
    assetKey: `target_${targetId}`,
    animationKey: `anim_${targetId}`,
    hitPoints,
    collisionRadius,
    speedMin,
    speedMax,
    spawnWeight,
    pointValue,
    allowedPaths,
    escapeRule: 'count-escape',
    grenadeResistance,
    specialFlags,
    enabled: true,
    configurationVersion: CONFIG_VERSION,
  };
}

export const TARGETS: TargetDefinition[] = [
  // Herbivores (6)
  makeTarget('deer', 'herbivores', 'Deer', 1, 30, 125, 195, 24, 60, ['linear', 'sine-wave', 'lower-rise-arc']),
  makeTarget('elephant', 'herbivores', 'Elephant', 3, 42, 75, 120, 10, 130, ['linear', 'lower-rise-arc'], 0.5, ['sturdy']),
  makeTarget('giraffe', 'herbivores', 'Giraffe', 2, 36, 95, 145, 15, 95, ['linear', 'sine-wave', 'lower-rise-arc']),
  makeTarget('zebra', 'herbivores', 'Zebra', 1, 31, 140, 215, 20, 75, ['linear', 'zigzag', 'lower-rise-arc']),
  makeTarget('rabbit', 'herbivores', 'Rabbit', 1, 24, 175, 255, 18, 90, ['sine-wave', 'zigzag', 'lower-rise-arc'], 0, ['agile']),
  makeTarget('buffalo', 'herbivores', 'Buffalo', 2, 38, 95, 145, 13, 110, ['linear', 'arc-dive', 'lower-rise-arc'], 0.5, ['sturdy']),

  // Carnivores (6)
  makeTarget('lion', 'carnivores', 'Lion', 2, 36, 120, 185, 16, 115, ['linear', 'arc-dive', 'lower-rise-arc'], 0.5, ['sturdy']),
  makeTarget('tiger', 'carnivores', 'Tiger', 2, 34, 140, 210, 16, 120, ['linear', 'zigzag', 'lower-rise-arc']),
  makeTarget('wolf', 'carnivores', 'Wolf', 1, 30, 155, 230, 22, 80, ['linear', 'sine-wave', 'lower-rise-arc']),
  makeTarget('fox', 'carnivores', 'Fox', 1, 26, 170, 250, 19, 95, ['sine-wave', 'zigzag', 'lower-rise-arc'], 0, ['agile']),
  makeTarget('crocodile', 'carnivores', 'Crocodile', 2, 37, 95, 150, 13, 105, ['linear', 'lower-rise-arc'], 0.5, ['armored']),
  makeTarget('eagle', 'carnivores', 'Eagle', 1, 28, 185, 265, 14, 110, ['arc-dive', 'sine-wave', 'lower-rise-arc'], 0, ['aerial']),

  // Omnivores (5)
  makeTarget('bear', 'omnivores', 'Bear', 3, 40, 85, 135, 14, 135, ['linear', 'lower-rise-arc'], 0.5, ['sturdy']),
  makeTarget('monkey', 'omnivores', 'Monkey', 1, 27, 165, 245, 24, 90, ['sine-wave', 'zigzag', 'lower-rise-arc'], 0, ['agile']),
  makeTarget('raccoon', 'omnivores', 'Raccoon', 1, 28, 140, 210, 22, 75, ['linear', 'zigzag', 'lower-rise-arc']),
  makeTarget('wild-boar', 'omnivores', 'Wild Boar', 2, 34, 125, 185, 18, 105, ['linear', 'arc-dive', 'lower-rise-arc'], 0.5, ['charging']),
  makeTarget('crow', 'omnivores', 'Crow', 1, 24, 180, 260, 22, 100, ['arc-dive', 'sine-wave', 'zigzag', 'lower-rise-arc'], 0, ['aerial']),

  // Fruits (8)
  makeTarget('apple', 'fruits', 'Apple', 1, 27, 130, 200, 18, 60, ['linear', 'sine-wave', 'lower-rise-arc']),
  makeTarget('banana', 'fruits', 'Banana', 1, 28, 145, 220, 15, 70, ['arc-dive', 'sine-wave', 'lower-rise-arc']),
  makeTarget('orange', 'fruits', 'Orange', 1, 28, 135, 205, 16, 65, ['linear', 'arc-dive', 'lower-rise-arc']),
  makeTarget('watermelon', 'fruits', 'Watermelon', 2, 38, 90, 145, 10, 115, ['linear', 'lower-rise-arc'], 0.5, ['sturdy']),
  makeTarget('pineapple', 'fruits', 'Pineapple', 2, 34, 105, 165, 11, 105, ['linear', 'sine-wave', 'lower-rise-arc']),
  makeTarget('strawberry', 'fruits', 'Strawberry', 1, 22, 175, 255, 10, 95, ['sine-wave', 'zigzag', 'lower-rise-arc'], 0, ['agile']),
  makeTarget('grapes', 'fruits', 'Grapes', 1, 26, 150, 225, 10, 85, ['zigzag', 'arc-dive', 'lower-rise-arc']),
  makeTarget('mango', 'fruits', 'Mango', 1, 29, 140, 215, 10, 80, ['linear', 'sine-wave', 'lower-rise-arc']),

  // Vegetables (8)
  makeTarget('carrot', 'vegetables', 'Carrot', 1, 27, 145, 220, 15, 65, ['linear', 'arc-dive', 'lower-rise-arc']),
  makeTarget('broccoli', 'vegetables', 'Broccoli', 1, 31, 120, 185, 14, 70, ['linear', 'sine-wave', 'lower-rise-arc']),
  makeTarget('tomato', 'vegetables', 'Tomato', 1, 26, 150, 225, 15, 75, ['sine-wave', 'zigzag', 'lower-rise-arc']),
  makeTarget('cucumber', 'vegetables', 'Cucumber', 1, 30, 135, 205, 12, 70, ['linear', 'arc-dive', 'lower-rise-arc']),
  makeTarget('capsicum', 'vegetables', 'Capsicum', 1, 28, 140, 210, 12, 80, ['sine-wave', 'lower-rise-arc']),
  makeTarget('corn', 'vegetables', 'Corn', 2, 33, 110, 170, 10, 100, ['linear', 'lower-rise-arc']),
  makeTarget('eggplant', 'vegetables', 'Eggplant', 2, 34, 100, 160, 10, 105, ['linear', 'arc-dive', 'lower-rise-arc'], 0.5, ['sturdy']),
  makeTarget('potato', 'vegetables', 'Potato', 1, 27, 135, 200, 12, 65, ['linear', 'zigzag', 'lower-rise-arc']),
];

export const TARGET_MAP: Record<string, TargetDefinition> = TARGETS.reduce(
  (acc, t) => {
    acc[t.targetId] = t;
    return acc;
  },
  {} as Record<string, TargetDefinition>
);

export function getTargetsForMode(modeId: ModeId): TargetDefinition[] {
  return TARGETS.filter((t) => t.modeId === modeId && t.enabled);
}
