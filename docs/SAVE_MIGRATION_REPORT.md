# BlinkFireShot v1.1 — Save Data Migration Report (v1 → v2)

## 1. Overview

BlinkFireShot v1.1 upgrades the persisted save schema from `schemaVersion: 1` (5 modes × 100 levels, 5 level-unlocked weapons) to `schemaVersion: 2` (2 primary modes × 5 chapters × 50 levels = 500 total levels, 4 starting weapons + 2 achievement-unlocked weapons, and deduplicated accuracy-achievement progress tracking).

This migration pipeline is implemented in:
- `src/persistence/save-schema.ts`
- `src/persistence/migrations.ts`
- `src/persistence/save-manager.ts`
- `src/data/level-migration-map.ts`

## 2. Non-Negotiable Migration Guarantees

1. **Zero Silent Data Loss**: Existing v1.0 player saves (LocalStorage or CrazyGames Data Module) are never discarded or reset to Level 1.
2. **Idempotent Upgrade**: Running `migrateSaveData()` on an already-migrated `v2` save returns the validated `v2` save unchanged.
3. **Deduplicated Accuracy Progress**: Qualifying levels for **Sharp Shooter** (`>= 85%`) and **Master Marksman** (`>= 90%`) are stored as sorted, unique canonical level keys (`animal-kingdom-001`, `fruit-veggie-world-014`, etc.). Replaying an already-qualifying level never increments the count a second time.
4. **Corrupt Save Protection Preserved**: Damaged CrazyGames Data Module records remain write-locked and untouched until the player explicitly chooses Retry or Reset in Settings.
5. **CrazyGames Data Module Authoritativeness Preserved**: In CrazyGames environments, a valid v1 platform save is migrated directly into v2 and persisted back to `PLATFORM_DATA_KEY` (`blinkfireshot_save_v1`) without ever being overwritten by stale LocalStorage data.
6. **Payload Size Compliance**: All migrated saves remain compact (~2–18 KB JSON), well below the 1 MB CrazyGames Data Module limit.

## 3. Schema Changes (`SaveDataV1` → `SaveDataV2`)

| Field | v1.0 Schema | v1.1 Schema (`schemaVersion: 2`) | Migration Rule |
| --- | --- | --- | --- |
| `schemaVersion` | `1` | `2` | Upgraded to `2` after deterministic mapping & checksum recomputation. |
| `selectedWeapon` | `basic-rifle \| double-barrel \| rapid-shooter \| advanced-shooter \| elite-rifle` | `basic-blaster \| double-barrel \| rapid-shooter \| precision-blaster \| advanced-blaster \| elite-blaster` | Mapped via `LEGACY_WEAPON_TO_V2` (`basic-rifle → basic-blaster`, `advanced-shooter → advanced-blaster`, `elite-rifle → elite-blaster`). Falls back to `basic-blaster` if invalid/locked. |
| `unlockedWeapons` | Subset of 5 legacy weapons | Always includes 4 starting weapons (`basic-blaster`, `double-barrel`, `rapid-shooter`, `precision-blaster`) + earned `advanced-blaster` / `elite-blaster` | Preserves any previously unlocked `advanced-shooter` as `advanced-blaster` and `elite-rifle` as `elite-blaster`, while granting all 4 v1.1 starting weapons immediately. |
| `modes` | 5 keys: `herbivores`, `carnivores`, `omnivores`, `fruits`, `vegetables` (`1..100`) | 2 keys: `animal-kingdom`, `fruit-veggie-world` (`1..250`) | Every completed legacy level maps via `mapLegacyLevelToV2()`. Colliding Finale pairs merge via `max(bestScore)`, `max(bestAccuracy)`, `sum(completions)`. `highestUnlockedLevel` preserves the highest mapped frontier or `maxCompleted + 1` (capped at `250`). Mode stats aggregate cleanly across consolidated legacy modes. |
| `qualifyingLevels85` | *(did not exist)* | `string[]` (unique `${modeId}-${pad3(levelNumber)}`) | Seeded during migration from every migrated completed level with `bestAccuracy >= 85`. |
| `qualifyingLevels90` | *(did not exist)* | `string[]` (unique `${modeId}-${pad3(levelNumber)}`) | Seeded during migration from every migrated completed level with `bestAccuracy >= 90`. |
| `achievements` | 8 legacy achievements | Existing achievements + `sharp-shooter` (goal: 25) + `master-marksman` (goal: 100) | All existing unlocked achievement states and timestamps preserved; `sharp-shooter` & `master-marksman` progress initialized from `qualifyingLevels85.length` / `qualifyingLevels90.length`, granting weapon unlocks automatically if thresholds are already met! |
| `lifetimeStats` | Lifetime totals & bests | Identical structure | Preserved 1:1 without loss. |
| `settings` | Volume, mute, aim, quality, drag rail | Identical structure | Preserved 1:1 without loss. |
| `migratedFromLegacy` | *(did not exist)* | Compact audit metadata (`schemaVersion`, `migratedAt`, `legacyHighestGlobalLevel`, `legacyCompletedCount`, `legacyModesSummary`) | Records a lightweight provenance summary of the pre-migration v1 state without bloating the save payload. |

## 4. Weapon Mapping Table

| Legacy v1.0 Weapon ID | v1.1 Weapon ID | v1.1 Availability |
| --- | --- | --- |
| `basic-rifle` | `basic-blaster` | Starting Weapon (Level 1) |
| `double-barrel` | `double-barrel` | Starting Weapon (Level 1) |
| `rapid-shooter` | `rapid-shooter` | Starting Weapon (Level 1) |
| *(new)* | `precision-blaster` | Starting Weapon (Level 1) |
| `advanced-shooter` | `advanced-blaster` | Achievement Unlock (**Sharp Shooter**: 25 unique levels ≥ 85%) or preserved from v1 unlock |
| `elite-rifle` | `elite-blaster` | Achievement Unlock (**Master Marksman**: 100 unique levels ≥ 90%) or preserved from v1 unlock |

## 5. Edge Cases & Verification Coverage

All migration scenarios are verified by automated Vitest tests in `src/tests/acceptance.test.ts`:
1. Fresh v2 install (4 starting weapons unlocked, 2 modes initialized at Level 1, 0 qualifying levels).
2. Existing 5-mode v1 save with partial completion across all 5 legacy modes.
3. Fully completed legacy mode (`fruits` 1–100 → unlocks Vegetable Farm Level 101; `vegetables` 1–100 → unlocks Fantasy Garden Finale Level 201).
4. Overlapping Finale legacy levels (`carnivores-051` + `herbivores-081` → merged cleanly into `animal-kingdom-201` keeping max score, max accuracy, summed completions, zero duplicate counting).
5. Existing legacy weapon unlocks (`advanced-shooter`, `elite-rifle`) carried forward to `advanced-blaster`, `elite-blaster` + selected weapon mapped accurately.
6. Existing achievements preserved alongside newly seeded `sharp-shooter` and `master-marksman` progress.
7. Corrupt save detection & recovery (Standalone backup recovery + CrazyGames write-lock protection).
8. Failed write handling (honest warning surfaced, in-memory state remains playable, existing legacy data never corrupted).
9. Reload persistence after v1 → v2 migration (v2 persisted cleanly and reloads as `schemaVersion: 2`).
10. CrazyGames Data Module v1 → v2 upgrade (both direct v1 platform record upgrade and one-time legacy LocalStorage migration into an empty Data Module).
