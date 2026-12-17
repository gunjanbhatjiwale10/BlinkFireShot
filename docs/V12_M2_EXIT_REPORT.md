# BlinkFireShot v1.2 — M2 Exit Report (Survival Rush)

**Milestone:** M2 — Survival Rush (5-Minute Timed Mixed-Target Mode)  
**Status:** PASS — Ready for M3 approval gate  
**Version Baseline Preserved:** `APP_VERSION = '1.1.0'`, `CONFIG_VERSION = '1.1.0'`, `SAVE_SCHEMA_VERSION = 2` (schema v3 remains reserved for M5; v1.2.0 tag bump reserved for M7)  
**Scope Held:** M3 (Endless Marathon), M4 (Motion Controls), M5–M7 were **not** started in this milestone.

---

## 1. Delivered Scope

- **Configuration & Types:**
  - `src/config/types.ts`: Added `CampaignModeId`, `ArcadeModeId`, `PlayModeId`, `SessionKind`, `SurvivalDifficultyTier`, `SurvivalModeConfig`, `SurvivalResultSummary`, `SurvivalModeRecord`, and `SurvivalRecordsMap` while preserving `ModeId = CampaignModeId`.
  - `src/data/survival-modes.ts`: Added `SURVIVAL_RUSH_CONFIG` (`300s` timed challenge, `maxEscapes: 15`, starting grenades `3` capped at `5`, `infiniteReserveAmmo: true`, `+500` Rush completion bonus, `30s` wave intervals across Waves 1–10, and 5 progressive difficulty tiers).
  - `src/config/validator.ts`: Enforced startup validation invariants for `SURVIVAL_RUSH_CONFIG`.
- **Shared Engine & Wave Director (Zero Duplicate Gameplay Engine):**
  - `src/systems/survival-wave-director.ts`: Draws mixed spawns across all 33 enabled targets (`17` Animal Kingdom + `16` Fruit & Veggie World), enforces 5 upper/side origins in Wave 1–2 before unlocking lower-origin entries (`includeLowerEntries`) in Phase 2 (`>= 60s`), and applies up to `-8%` spawn interval tightening (`>= 620 ms` floor) at `accuracyPercent > 85 && combo >= 8`.
  - `src/systems/target-manager.ts`: Added `configureDynamicMode()`, `setMaxConcurrent()`, and `enqueueDynamicSpawn()`.
  - `src/systems/weapon-manager.ts`: Added `infiniteReserve` support while strictly retaining the 12-round magazine, `1,050 ms` reload duration, and equal single-shot weapon baseline.
  - `src/systems/score-manager.ts`: Added `finalizeSurvivalSession()` reusing frozen base/target/combo/grenade scoring and accuracy exclusion.
  - `src/systems/gameplay-engine.ts`: Added `loadSurvivalSession('survival-rush')`, `evaluateSurvivalEnd()`, `completeSurvival()`, `wave-advance` FX events, and Survival HUD snapshot generation without modifying campaign `loadLevel()` or `evaluateLevelEnd()`.
- **Isolated Progression & Persistence:**
  - `src/persistence/save-schema.ts`, `src/persistence/save-manager.ts`, `src/systems/progression-manager.ts`: Added isolated `save.survivalRecords.survivalRush` tracking via `ProgressionManager.applySurvivalResult()`. Zero mutations to campaign `modes`, `highestGlobalLevelCompleted`, `qualifyingLevels85/90`, campaign `lifetimeStats`, `achievements`, or `unlockedWeapons`.
- **2.5D Visual Backdrop, Launcher, HUD & Results UI:**
  - `src/game/BlinkFireShotScene.ts`: Added Sunset Arena 2.5D backdrop across all 5 intensity phases, orange metallic turret accent rail, and `WAVE N` milestone callout.
  - `src/ui/components/WeaponArtwork.tsx`: Added `'survival-rush'` banner illustration.
  - `src/ui/screens/MainMenuScreen.tsx` & `src/ui/screens/ModeSelectScreen.tsx`: Added Survival Rush launcher cards, preview metrics strip, and `Play Survival Rush` CTA.
  - `src/ui/screens/GameplayScreen.tsx`: Updated Top HUD (`Survival Rush · Wave X/10`, `Tag N`, `Esc X/15`, `MM:SS` countdown, `12/12 (∞)` ammo, live Best), Ready briefing modal, and dedicated Survival Rush Results modal (`Play Again`, `Main Menu`, `Scores`).
  - `src/ui/screens/StatisticsScreen.tsx`: Added isolated **Survival & Arcade Records** section.

---

## 2. Verification Summary (Strict Evidence-Tier Separation)

### Tier 1 & Tier 2: Build & Automated Tests
- `npm run lint` (`tsc --noEmit`): **PASS** (0 errors).
- `npm test` (`vitest run`): **PASS** — **42 / 42 tests passed** across 3 files:
  - `src/tests/acceptance.test.ts`: **32 / 32 passed** (all RC1 campaign, weapon, grenade, persistence, SDK, and compliance checks preserved).
  - `src/tests/v11-consolidation.test.ts`: **5 / 5 passed**.
  - `src/tests/v12-survival-rush.test.ts`: **5 / 5 passed** covering config validation, mixed-target 33-archetype wave escalation, 12-round magazine/infinite reserve/grenade rules, `300s` `+500` completion vs `>15` escape failure, isolated progression records, Standalone LocalStorage checksum persistence, and CrazyGames Data Module persistence (`0` LocalStorage writes).
- `npm run build` (`vite build`): **PASS** (minified production bundle built cleanly).

### Tier 3: Standalone Headless Chromium Verification (`vite preview`)
- **Desktop (`1366×768`)**: Verified live Main Menu canvas + all 3 mode cards with zero outer scroll (`scrollWidth === 1366`, `scrollHeight === 768`), launched Survival Rush, observed `Survival Rush · Wave 1/10`, `Esc 0/15`, `12/12 (∞)`, fired projectile (`11/12 (∞)`), triggered reload (`Reload 0% -> 12/12 (∞)`), verified Pause -> Menu -> `Scores` (`Survival & Arcade Records`), and verified Campaign Level 1 (`Animal Kingdom · L1`) non-regression with **0 console errors** and **0 page errors**.
- **Tablet (`1024×768`) & Mobile Portrait (`390×844`)**: Verified zero viewport overflow (`1024×768`, `390×844`) and live Survival Rush mobile HUD rendering.

### Tiers Not Yet Executed (External / Reserved for M7)
- **CrazyGames Developer Portal Preview**: Not executed in this milestone (pending full v1.2 RC in M7).
- **Physical iOS / Android Hardware**: Not executed in this milestone (required in M4/M7).

---

## 3. Next Milestone Gate

M2 exit criteria are satisfied. **Holding at M2 Exit** awaiting approval to start **M3 — Endless Marathon**.
