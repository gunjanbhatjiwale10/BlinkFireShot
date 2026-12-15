# BlinkFireShot — M0 Save Migration Verification

**Milestone:** M0 — Workstream D (Legacy Save Migration Verification)  
**Verification Date (UTC):** `2026-12-15`  
**Modules Audited:** `src/persistence/save-schema.ts`, `src/persistence/migrations.ts`, `src/persistence/save-manager.ts`, `src/data/level-migration-map.ts`  
**Verification Method:** Executed `8` isolated in-memory fixture tests via `npx tsx` (zero modification to real browser/user storage) plus `src/tests/v11-consolidation.test.ts` and `src/tests/acceptance.test.ts`.

---

## 1. Fixture Test Matrix & Executed Results

| # | Migration / Edge-Case Fixture | Verified Assertions | Observed Output | Status |
|---:|---|---|---|---|
| 1 | Fresh v2 player save (`createFreshSaveData()`) | `schemaVersion === 2`, valid FNV-1a checksum (`isValidSaveDataV2`), `4` starting weapons granted (`basic-blaster`, `double-barrel`, `rapid-shooter`, `precision-blaster`) | `schema=2, weapons=basic-blaster,double-barrel,rapid-shooter,precision-blaster` | **PASS** |
| 2 | Full 5-mode v1 save with Finale collision (`herbivores-081` + `carnivores-051` → `animal-kingdom-201`), legacy weapons (`advanced-shooter`, `elite-rifle`), stats, achievements, settings | Collision merges `max(bestScore)=3100`, `max(bestAccuracy)=95`, `sum(completions)=4`; `selectedWeapon` maps to `advanced-blaster`; all `6` weapons unlocked; `animal-kingdom` unlocked frontier `222`, `fruit-veggie-world` frontier `140`; settings & achievements preserved; qualifying counts seeded (`q85=6`, `q90=4`) | `ak201={"bestScore":3100,"bestAccuracy":95,"completions":4}, akUnlock=222, fvUnlock=140, q85=6, q90=4` | **PASS** |
| 3 | Repeated migration idempotency (`v2 → v2`) | Re-running `migrateSaveData()` on an already migrated v2 save produces byte-identical JSON with zero duplicated completions or inflated stats | `identical=true` | **PASS** |
| 4 | Tampered v1 checksum (`highestGlobalLevelCompleted` altered without re-signing) | `computeLegacyV1Checksum()` catches tampering and returns `null` rather than loading forged/corrupted progress | `result=null` | **PASS** |
| 5 | Malformed / null / primitive / unknown schema inputs (`null`, `'bad'`, `{schemaVersion: 99}`, `{schemaVersion: 1, checksum: 'bad'}`) | All invalid payloads safely rejected (`null`) with zero thrown exceptions | `all 4 malformed inputs returned null` | **PASS** |
| 6 | Legacy `v0` unversioned fallback save | Migrates cleanly to valid `v2` preserving `double-barrel`, `sfxVolume: 0.4`, and granting all `4` starter weapons | `schema=2, weapon=double-barrel` | **PASS** |
| 7 | CrazyGames Data Module in-place `v1 → v2` upgrade | Upgrades valid platform v1 save to signed v2 inside `SDK.data`, sets `migratedLegacySave=true`, performs **0** writes to LocalStorage | `state=VALID, migrated=true, persistedSchema=2, localWrites=0` | **PASS** |
| 8 | Standalone LocalStorage `v1 → v2` upgrade with backup safety | Upgrades `PRIMARY_SAVE_KEY` to `schemaVersion: 2` while preserving the original `schemaVersion: 1` record in `BACKUP_SAVE_KEY` | `source=primary, primarySchema=2, backupSchema=1` | **PASS** |

---

## 2. Requirements Checklist Verification

| Requirement | Verified Behavior | Result |
|---|---|---|
| All 5 legacy modes map to 2 consolidated modes | `herbivores`, `carnivores`, `omnivores` → `animal-kingdom`; `fruits`, `vegetables` → `fruit-veggie-world` (`500/500` unique legacy IDs mapped) | **PASS** |
| Legacy completed levels preserved | Every completed legacy level maps deterministically via `mapLegacyLevelToV2()` | **PASS** |
| Best scores & accuracy preserved on merge | Colliding Animal Kingdom Finale slots keep `Math.max(bestScore)`, `Math.max(bestAccuracy)`, and summed `completions` | **PASS** |
| Highest unlocked progress preserved | Frontier computed from mapped legacy `highestUnlockedLevel` and `maxCompleted + 1`, clamped `[1, 250]`, never reset to Level 1 | **PASS** |
| Legacy weapon unlocks mapped & 4 starters granted | `basic-rifle → basic-blaster`, `advanced-shooter → advanced-blaster`, `elite-rifle → elite-blaster`, plus all `4` starter weapons always present | **PASS** |
| Achievements, stats & settings preserved | Lifetime stats, aggregated mode stats, unlocked achievements, and all 8 `PlayerSettings` fields carried forward verbatim | **PASS** |
| Corrupt saves handled safely | Invalid JSON or checksum mismatch rejected; in CrazyGames mode, corrupt platform records are locked (`CORRUPT`), preserved untouched, and never overwritten automatically | **PASS** |
| Repeated migration safe | Valid v2 saves short-circuit cleanly with zero mutation | **PASS** |

- **Verdict:** Workstream D **PASS**.
