import { CONFIG_VERSION, type ChapterDefinition, type ModeDefinition, type ModeId } from '../config/types';

export const ANIMAL_KINGDOM_CHAPTERS: ChapterDefinition[] = [
  {
    chapterId: 'animal-kingdom-ch1',
    modeId: 'animal-kingdom',
    chapterNumber: 1,
    displayName: 'Green Forest',
    subtitle: 'Sunlit pines, woodland meadows, and nimble forest grazers.',
    levelStart: 1,
    levelEnd: 50,
    levelCount: 50,
    theme: {
      skyTop: '#0B3B2E',
      skyBottom: '#2B8A6E',
      horizonColor: '#52B788',
      midgroundColor: '#1B5E44',
      groundColor: '#133A2A',
      railColor: '#1E293B',
      accentColor: '#34D399',
      atmosphereType: 'green-forest',
    },
  },
  {
    chapterId: 'animal-kingdom-ch2',
    modeId: 'animal-kingdom',
    chapterNumber: 2,
    displayName: 'Savannah Adventure',
    subtitle: 'Golden acacia horizons with soaring plains and bounding herds.',
    levelStart: 51,
    levelEnd: 100,
    levelCount: 50,
    theme: {
      skyTop: '#7C2D12',
      skyBottom: '#EA580C',
      horizonColor: '#FDBA74',
      midgroundColor: '#9A3412',
      groundColor: '#451A03',
      railColor: '#292524',
      accentColor: '#FBBF24',
      atmosphereType: 'savannah-adventure',
    },
  },
  {
    chapterId: 'animal-kingdom-ch3',
    modeId: 'animal-kingdom',
    chapterNumber: 3,
    displayName: 'Wild Jungle',
    subtitle: 'Emerald canopies, hanging vines, and agile omnivore climbers.',
    levelStart: 101,
    levelEnd: 150,
    levelCount: 50,
    theme: {
      skyTop: '#064E3B',
      skyBottom: '#0F766E',
      horizonColor: '#2DD4BF',
      midgroundColor: '#115E59',
      groundColor: '#042F2E',
      railColor: '#1E293B',
      accentColor: '#2DD4BF',
      atmosphereType: 'wild-jungle',
    },
  },
  {
    chapterId: 'animal-kingdom-ch4',
    modeId: 'animal-kingdom',
    chapterNumber: 4,
    displayName: 'Arctic Frontier',
    subtitle: 'Aurora skies, crystalline peaks, and fast-charging predators.',
    levelStart: 151,
    levelEnd: 200,
    levelCount: 50,
    theme: {
      skyTop: '#0F172A',
      skyBottom: '#1D4ED8',
      horizonColor: '#7DD3FC',
      midgroundColor: '#1E3A8A',
      groundColor: '#0C2444',
      railColor: '#1E293B',
      accentColor: '#38BDF8',
      atmosphereType: 'arctic-frontier',
    },
  },
  {
    chapterId: 'animal-kingdom-ch5',
    modeId: 'animal-kingdom',
    chapterNumber: 5,
    displayName: 'Animal Kingdom Finale',
    subtitle: 'Twilight canyon summit uniting every legendary wildlife wave.',
    levelStart: 201,
    levelEnd: 250,
    levelCount: 50,
    theme: {
      skyTop: '#311042',
      skyBottom: '#9D174D',
      horizonColor: '#F472B6',
      midgroundColor: '#581C87',
      groundColor: '#1E1B4B',
      railColor: '#27272A',
      accentColor: '#F43F5E',
      atmosphereType: 'animal-finale',
    },
  },
];

export const FRUIT_VEGGIE_CHAPTERS: ChapterDefinition[] = [
  {
    chapterId: 'fruit-veggie-world-ch1',
    modeId: 'fruit-veggie-world',
    chapterNumber: 1,
    displayName: 'Sunny Orchard',
    subtitle: 'Crisp blue skies, rolling apple hills, and bouncy orchard fruits.',
    levelStart: 1,
    levelEnd: 50,
    levelCount: 50,
    theme: {
      skyTop: '#0369A1',
      skyBottom: '#38BDF8',
      horizonColor: '#FDE047',
      midgroundColor: '#15803D',
      groundColor: '#14532D',
      railColor: '#1E293B',
      accentColor: '#FACC15',
      atmosphereType: 'sunny-orchard',
    },
  },
  {
    chapterId: 'fruit-veggie-world-ch2',
    modeId: 'fruit-veggie-world',
    chapterNumber: 2,
    displayName: 'Tropical Paradise',
    subtitle: 'Turquoise lagoon breeze, palm silhouettes, and exotic island waves.',
    levelStart: 51,
    levelEnd: 100,
    levelCount: 50,
    theme: {
      skyTop: '#0E7490',
      skyBottom: '#22D3EE',
      horizonColor: '#FDBA74',
      midgroundColor: '#0F766E',
      groundColor: '#134E4A',
      railColor: '#1E293B',
      accentColor: '#FB923C',
      atmosphereType: 'tropical-paradise',
    },
  },
  {
    chapterId: 'fruit-veggie-world-ch3',
    modeId: 'fruit-veggie-world',
    chapterNumber: 3,
    displayName: 'Vegetable Farm',
    subtitle: 'Bright red barns, furrowed fields, and sturdy garden vegetables.',
    levelStart: 101,
    levelEnd: 150,
    levelCount: 50,
    theme: {
      skyTop: '#1D4ED8',
      skyBottom: '#60A5FA',
      horizonColor: '#86EFAC',
      midgroundColor: '#166534',
      groundColor: '#365314',
      railColor: '#292524',
      accentColor: '#4ADE80',
      atmosphereType: 'vegetable-farm',
    },
  },
  {
    chapterId: 'fruit-veggie-world-ch4',
    modeId: 'fruit-veggie-world',
    chapterNumber: 4,
    displayName: 'Harvest Valley',
    subtitle: 'Warm amber sunset over golden wheat terraces and pumpkin patches.',
    levelStart: 151,
    levelEnd: 200,
    levelCount: 50,
    theme: {
      skyTop: '#9A3412',
      skyBottom: '#F59E0B',
      horizonColor: '#FDE68A',
      midgroundColor: '#B45309',
      groundColor: '#451A03',
      railColor: '#292524',
      accentColor: '#F59E0B',
      atmosphereType: 'harvest-valley',
    },
  },
  {
    chapterId: 'fruit-veggie-world-ch5',
    modeId: 'fruit-veggie-world',
    chapterNumber: 5,
    displayName: 'Fantasy Garden Finale',
    subtitle: 'Starlit botanical terraces blending fruits and veggies in rapid volleys.',
    levelStart: 201,
    levelEnd: 250,
    levelCount: 50,
    theme: {
      skyTop: '#1E1B4B',
      skyBottom: '#7C3AED',
      horizonColor: '#C4B5FD',
      midgroundColor: '#4C1D95',
      groundColor: '#2E1065',
      railColor: '#1E293B',
      accentColor: '#E879F9',
      atmosphereType: 'fantasy-garden-finale',
    },
  },
];

export const GAME_MODES: ModeDefinition[] = [
  {
    modeId: 'animal-kingdom',
    displayName: 'Animal Kingdom',
    subtitle: '250 Wildlife Levels · 5 Illustrated Chapters',
    description:
      'Journey through Green Forest, Savannah Adventure, Wild Jungle, Arctic Frontier, and the Animal Kingdom Finale across 250 handcrafted arcade stages.',
    objectiveSummary:
      'Tag the required number of wildlife targets per stage using precision rail shooting and limited-radius grenades.',
    endConditionSummary:
      'Complete by reaching the stage hit goal; fail if escapes exceed limit, time expires, or ammo runs dry.',
    scoringSummary:
      'Base hits + target point value + consecutive combo streak bonuses + individual accuracy & completion bonuses.',
    specialMechanicSummary:
      'Combines nimble herbivores, cunning omnivores, and agile multi-HP carnivores across 5 distinct biomes.',
    consolidatedLegacyModes: ['herbivores', 'carnivores', 'omnivores'],
    totalLevels: 250,
    chapters: ANIMAL_KINGDOM_CHAPTERS,
    theme: {
      skyTop: '#0B3B2E',
      skyBottom: '#2B8A6E',
      horizonColor: '#52B788',
      groundColor: '#133A2A',
      railColor: '#1E293B',
      accentColor: '#34D399',
      badgeText: '5 CHAPTERS · 250 LEVELS',
      atmosphereType: 'green-forest',
    },
    configurationVersion: CONFIG_VERSION,
  },
  {
    modeId: 'fruit-veggie-world',
    displayName: 'Fruit & Veggie World',
    subtitle: '250 Harvest Levels · 5 Illustrated Chapters',
    description:
      'Pop bouncing fruits and armored farm veggies across Sunny Orchard, Tropical Paradise, Vegetable Farm, Harvest Valley, and the Fantasy Garden Finale.',
    objectiveSummary:
      'Clear the required produce targets before they zip past the arena edges across 250 colorful stages.',
    endConditionSummary:
      'Clear the required hits to advance; exceeding escape caps, running out of time, or exhausting ammo ends the run.',
    scoringSummary:
      'Fast small fruits award high streak points; multi-hit pumpkins & melons reward sustained accuracy and blasts.',
    specialMechanicSummary:
      'Unites bouncing orchard fruits, curving tropical waves, armored vegetables, and mixed Fantasy Garden finales.',
    consolidatedLegacyModes: ['fruits', 'vegetables'],
    totalLevels: 250,
    chapters: FRUIT_VEGGIE_CHAPTERS,
    theme: {
      skyTop: '#0369A1',
      skyBottom: '#38BDF8',
      horizonColor: '#FDE047',
      groundColor: '#14532D',
      railColor: '#1E293B',
      accentColor: '#FACC15',
      badgeText: '5 CHAPTERS · 250 LEVELS',
      atmosphereType: 'sunny-orchard',
    },
    configurationVersion: CONFIG_VERSION,
  },
];

export const MODE_MAP: Record<ModeId, ModeDefinition> = GAME_MODES.reduce(
  (acc, mode) => {
    acc[mode.modeId] = mode;
    return acc;
  },
  {} as Record<ModeId, ModeDefinition>
);

export const MODES = GAME_MODES;
export const MODE_IDS: ModeId[] = GAME_MODES.map((m) => m.modeId);

export const CHAPTERS_BY_MODE: Record<ModeId, ChapterDefinition[]> = {
  'animal-kingdom': ANIMAL_KINGDOM_CHAPTERS,
  'fruit-veggie-world': FRUIT_VEGGIE_CHAPTERS,
};

export function getChapterForLevel(modeId: ModeId, levelNumber: number): ChapterDefinition {
  const safeLevel = Math.max(1, Math.min(250, Math.floor(levelNumber)));
  const chapters = CHAPTERS_BY_MODE[modeId];
  const idx = Math.min(chapters.length - 1, Math.floor((safeLevel - 1) / 50));
  return chapters[idx];
}

export function getChapterByNumber(
  modeId: ModeId,
  chapterNumber: 1 | 2 | 3 | 4 | 5
): ChapterDefinition {
  return CHAPTERS_BY_MODE[modeId][chapterNumber - 1];
}
