import { GRENADE_CONFIG } from '../data/grenades';
import { ALL_LEGACY_LEVEL_MAPPINGS } from '../data/level-migration-map';
import { ALL_LEVELS, LEVELS_BY_MODE } from '../data/levels';
import { CHAPTERS_BY_MODE, GAME_MODES, MODE_IDS } from '../data/modes';
import { TARGET_CATALOG, TARGET_MAP } from '../data/targets';
import { STARTING_WEAPON_IDS, WEAPON_CATALOG } from '../data/weapons';

export interface ConfigValidationResult {
  valid: boolean;
  errors: string[];
  summary: {
    modeCount: number;
    chapterCount: number;
    levelCount: number;
    targetCount: number;
    weaponCount: number;
  };
}

/**
 * Validates all BlinkFireShot v1.1 data definitions on startup before gameplay begins.
 */
export function validateConfigurations(): ConfigValidationResult {
  const errors: string[] = [];

  if (GAME_MODES.length !== 2) {
    errors.push(`Expected 2 primary game modes, found ${GAME_MODES.length}.`);
  }

  if (WEAPON_CATALOG.length !== 6) {
    errors.push(`Expected 6 weapons, found ${WEAPON_CATALOG.length}.`);
  }

  if (STARTING_WEAPON_IDS.length !== 4) {
    errors.push(`Expected 4 starting weapons, found ${STARTING_WEAPON_IDS.length}.`);
  }

  // Verify equal gameplay balance across all 6 weapons (visual/audio differentiation only)
  const baseline = WEAPON_CATALOG[0];
  for (const w of WEAPON_CATALOG) {
    if (
      w.projectileSpeed !== baseline.projectileSpeed ||
      w.fireIntervalMs !== baseline.fireIntervalMs ||
      w.reloadDurationMs !== baseline.reloadDurationMs ||
      w.magazineCapacity !== baseline.magazineCapacity ||
      w.aimStability !== baseline.aimStability ||
      w.allowHoldRepeat !== baseline.allowHoldRepeat
    ) {
      errors.push(`Weapon ${w.weaponId} violates equal gameplay behavior baseline.`);
    }
  }

  if (GRENADE_CONFIG.maximumInventory !== 5) {
    errors.push(`Grenade maximum inventory must be 5, found ${GRENADE_CONFIG.maximumInventory}.`);
  }

  if (ALL_LEVELS.length !== 500) {
    errors.push(`Expected 500 total levels, found ${ALL_LEVELS.length}.`);
  }

  if (ALL_LEGACY_LEVEL_MAPPINGS.length !== 500) {
    errors.push(
      `Expected 500 legacy level migration entries, found ${ALL_LEGACY_LEVEL_MAPPINGS.length}.`
    );
  }

  const seenLevelIds = new Set<string>();
  let totalChapters = 0;

  for (const modeId of MODE_IDS) {
    const chapters = CHAPTERS_BY_MODE[modeId] ?? [];
    totalChapters += chapters.length;
    if (chapters.length !== 5) {
      errors.push(`Mode ${modeId} expected 5 chapters, found ${chapters.length}.`);
    }

    const levels = LEVELS_BY_MODE[modeId];
    if (!levels || levels.length !== 250) {
      errors.push(`Mode ${modeId} expected 250 levels, found ${levels?.length ?? 0}.`);
      continue;
    }

    for (let i = 0; i < levels.length; i++) {
      const lvl = levels[i];
      if (seenLevelIds.has(lvl.levelId)) {
        errors.push(`Duplicate level ID detected: ${lvl.levelId}`);
      }
      seenLevelIds.add(lvl.levelId);

      if (lvl.levelNumber !== i + 1) {
        errors.push(`Level numbering gap in ${modeId} at index ${i}`);
      }

      const expectedChapter = Math.floor(i / 50) + 1;
      const expectedChapterLvl = (i % 50) + 1;
      if (lvl.chapterNumber !== expectedChapter || lvl.chapterLevelNumber !== expectedChapterLvl) {
        errors.push(
          `Level ${lvl.levelId} has mismatched chapter assignment (ch${lvl.chapterNumber} L${lvl.chapterLevelNumber}).`
        );
      }

      if (lvl.objectives.requiredHits <= 0) {
        errors.push(`Level ${lvl.levelId} has invalid requiredHits <= 0`);
      }

      const totalTargets = lvl.targetGroups.reduce((s, g) => s + g.count, 0);
      if (totalTargets < lvl.objectives.requiredHits) {
        errors.push(`Level ${lvl.levelId} spawns fewer targets than requiredHits.`);
      }

      for (const group of lvl.targetGroups) {
        if (!TARGET_MAP[group.targetId]) {
          errors.push(`Level ${lvl.levelId} references missing targetId "${group.targetId}".`);
        }
      }
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    summary: {
      modeCount: GAME_MODES.length,
      chapterCount: totalChapters,
      levelCount: ALL_LEVELS.length,
      targetCount: TARGET_CATALOG.length,
      weaponCount: WEAPON_CATALOG.length,
    },
  };
}
