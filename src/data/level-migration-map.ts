import type { LegacyModeId, LegacyWeaponId, ModeId, WeaponId } from '../config/types';

export interface LegacyLevelMappingEntry {
  legacyModeId: LegacyModeId;
  legacyLevelNumber: number; // 1..100
  legacyLevelId: string;
  newModeId: ModeId;
  chapterNumber: 1 | 2 | 3 | 4 | 5;
  chapterName: string;
  chapterLevelNumber: number; // 1..50
  newModeLevelNumber: number; // 1..250
  newLevelId: string;
  allocationType: '1-to-1-primary' | 'paired-finale-merge';
  notes: string;
}

export const LEGACY_MODE_IDS: readonly LegacyModeId[] = [
  'herbivores',
  'carnivores',
  'omnivores',
  'fruits',
  'vegetables',
] as const;

export const LEGACY_WEAPON_TO_V2: Record<LegacyWeaponId, WeaponId> = {
  'basic-rifle': 'basic-blaster',
  'double-barrel': 'double-barrel',
  'rapid-shooter': 'rapid-shooter',
  'advanced-shooter': 'advanced-blaster',
  'elite-rifle': 'elite-blaster',
};

export function mapLegacyWeaponToV2(weaponId: string): WeaponId | null {
  if (weaponId in LEGACY_WEAPON_TO_V2) {
    return LEGACY_WEAPON_TO_V2[weaponId as LegacyWeaponId];
  }
  if (
    weaponId === 'basic-blaster' ||
    weaponId === 'double-barrel' ||
    weaponId === 'rapid-shooter' ||
    weaponId === 'precision-blaster' ||
    weaponId === 'advanced-blaster' ||
    weaponId === 'elite-blaster'
  ) {
    return weaponId;
  }
  return null;
}

export function pad3(n: number): string {
  return String(n).padStart(3, '0');
}

function getChapterName(modeId: ModeId, chapterNumber: 1 | 2 | 3 | 4 | 5): string {
  if (modeId === 'animal-kingdom') {
    switch (chapterNumber) {
      case 1:
        return 'Green Forest';
      case 2:
        return 'Savannah Adventure';
      case 3:
        return 'Wild Jungle';
      case 4:
        return 'Arctic Frontier';
      case 5:
        return 'Animal Kingdom Finale';
    }
  }
  switch (chapterNumber) {
    case 1:
      return 'Sunny Orchard';
    case 2:
      return 'Tropical Paradise';
    case 3:
      return 'Vegetable Farm';
    case 4:
      return 'Harvest Valley';
    case 5:
      return 'Fantasy Garden Finale';
  }
}

/**
 * Deterministic, lossless v1.0 -> v1.1 level mapping for all 500 legacy levels.
 *
 * Resolves the 300->250 (Animal Kingdom) and 200->250 (Fruit & Veggie World) allocation conflict
 * explicitly without deleting or losing any legacy level configuration:
 *
 * Animal Kingdom (250 levels from 300 legacy animal levels):
 *   - Ch 1 Green Forest (1..50):         herbivores-001..030 (1..30) + omnivores-001..020 (31..50)
 *   - Ch 2 Savannah Adventure (51..100): herbivores-031..080 (51..100)
 *   - Ch 3 Wild Jungle (101..150):       omnivores-021..070 (101..150)
 *   - Ch 4 Arctic Frontier (151..200):   carnivores-001..050 (151..200)
 *   - Ch 5 Animal Kingdom Finale (201..250):
 *       primary: carnivores-051..100 (201..250)
 *       paired merge: herbivores-081..100 -> 201..220; omnivores-071..100 -> 221..250
 *
 * Fruit & Veggie World (250 levels from 200 legacy produce levels + 50 Finale levels):
 *   - Ch 1 Sunny Orchard (1..50):        fruits-001..050 (1..50)
 *   - Ch 2 Tropical Paradise (51..100):  fruits-051..100 (51..100)
 *   - Ch 3 Vegetable Farm (101..150):    vegetables-001..050 (101..150)
 *   - Ch 4 Harvest Valley (151..200):    vegetables-051..100 (151..200)
 *   - Ch 5 Fantasy Garden Finale (201..250): 50 newly allocated mixed Fruit + Vegetable Finale levels
 */
export function mapLegacyLevelToV2(
  legacyModeId: LegacyModeId,
  legacyLevelNumber: number
): LegacyLevelMappingEntry {
  const lvl = Math.max(1, Math.min(100, Math.floor(legacyLevelNumber)));
  const legacyLevelId = `${legacyModeId}-${pad3(lvl)}`;

  let newModeId: ModeId;
  let newModeLevelNumber: number;
  let allocationType: '1-to-1-primary' | 'paired-finale-merge' = '1-to-1-primary';
  let notes = 'Exact 1:1 legacy level preservation';

  if (legacyModeId === 'herbivores') {
    newModeId = 'animal-kingdom';
    if (lvl <= 30) {
      newModeLevelNumber = lvl;
      notes = 'Green Forest opening herbivore progression (1:1)';
    } else if (lvl <= 80) {
      newModeLevelNumber = 50 + (lvl - 30); // 51..100
      notes = 'Savannah Adventure mid-late herbivore progression (1:1)';
    } else {
      newModeLevelNumber = 200 + (lvl - 80); // 201..220
      allocationType = 'paired-finale-merge';
      notes = 'Paired into Animal Kingdom Finale with carnivores-051..070 to resolve 300->250 cap';
    }
  } else if (legacyModeId === 'omnivores') {
    newModeId = 'animal-kingdom';
    if (lvl <= 20) {
      newModeLevelNumber = 30 + lvl; // 31..50
      notes = 'Green Forest woodland omnivore progression (1:1)';
    } else if (lvl <= 70) {
      newModeLevelNumber = 100 + (lvl - 20); // 101..150
      notes = 'Wild Jungle omnivore progression (1:1)';
    } else {
      newModeLevelNumber = 220 + (lvl - 70); // 221..250
      allocationType = 'paired-finale-merge';
      notes = 'Paired into Animal Kingdom Finale with carnivores-071..100 to resolve 300->250 cap';
    }
  } else if (legacyModeId === 'carnivores') {
    newModeId = 'animal-kingdom';
    if (lvl <= 50) {
      newModeLevelNumber = 150 + lvl; // 151..200
      notes = 'Arctic Frontier predator progression (1:1)';
    } else {
      newModeLevelNumber = 200 + (lvl - 50); // 201..250
      notes = 'Animal Kingdom Finale primary predator backbone (paired with late herbivores/omnivores)';
    }
  } else if (legacyModeId === 'fruits') {
    newModeId = 'fruit-veggie-world';
    newModeLevelNumber = lvl; // 1..100
    notes =
      lvl <= 50
        ? 'Sunny Orchard early-mid fruit progression (1:1)'
        : 'Tropical Paradise late fruit progression (1:1)';
  } else {
    newModeId = 'fruit-veggie-world';
    newModeLevelNumber = 100 + lvl; // 101..200
    notes =
      lvl <= 50
        ? 'Vegetable Farm early-mid vegetable progression (1:1)'
        : 'Harvest Valley late vegetable progression (1:1)';
  }

  const chapterNumber = (Math.floor((newModeLevelNumber - 1) / 50) + 1) as 1 | 2 | 3 | 4 | 5;
  const chapterLevelNumber = ((newModeLevelNumber - 1) % 50) + 1;

  return {
    legacyModeId,
    legacyLevelNumber: lvl,
    legacyLevelId,
    newModeId,
    chapterNumber,
    chapterName: getChapterName(newModeId, chapterNumber),
    chapterLevelNumber,
    newModeLevelNumber,
    newLevelId: `${newModeId}-${pad3(newModeLevelNumber)}`,
    allocationType,
    notes,
  };
}

export const ALL_LEGACY_LEVEL_MAPPINGS: readonly LegacyLevelMappingEntry[] = LEGACY_MODE_IDS.flatMap(
  (legacyModeId) =>
    Array.from({ length: 100 }, (_, idx) => mapLegacyLevelToV2(legacyModeId, idx + 1))
);

/** Reverse lookup: which legacy level IDs feed into each v1.1 levelId */
export const LEGACY_SOURCES_BY_NEW_LEVEL_ID: Record<string, LegacyLevelMappingEntry[]> = (() => {
  const index: Record<string, LegacyLevelMappingEntry[]> = {};
  for (const entry of ALL_LEGACY_LEVEL_MAPPINGS) {
    if (!index[entry.newLevelId]) {
      index[entry.newLevelId] = [];
    }
    index[entry.newLevelId].push(entry);
  }
  return index;
})();

export function getLegacySourcesForNewLevel(newLevelId: string): LegacyLevelMappingEntry[] {
  return LEGACY_SOURCES_BY_NEW_LEVEL_ID[newLevelId] ?? [];
}
