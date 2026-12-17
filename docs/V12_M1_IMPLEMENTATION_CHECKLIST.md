# BlinkFireShot v1.2 — M1 Controlled Implementation Checklist (M2–M7)

**Milestone:** M1 — Architecture Freeze  
**Execution Policy:** Execute strictly one milestone at a time. Complete lint, tests, regression checks, and exit report before advancing to the next milestone. **Do NOT start M2 until M1 is approved.**

---

## M2 — Survival Rush (5-Minute Timed Mixed-Target Mode)

### Planned Files
- **Create:** `src/data/survival-modes.ts`, `src/systems/survival-wave-director.ts`, `src/tests/v12-survival-rush.test.ts`
- **Modify:** `src/config/types.ts`, `src/systems/target-manager.ts`, `src/systems/score-manager.ts`, `src/systems/gameplay-engine.ts`, `src/systems/progression-manager.ts`, `src/persistence/save-schema.ts`, `src/persistence/migrations.ts`, `src/state/game-store.ts`, `src/game/BlinkFireShotScene.ts`, `src/ui/screens/MainMenuScreen.tsx`, `src/ui/screens/ModeSelectScreen.tsx`, `src/ui/screens/GameplayScreen.tsx`, `src/ui/screens/StatisticsScreen.tsx`

### Checklist
- [x] Add `ArcadeModeId`, `PlayModeId`, `SurvivalModeConfig`, `SurvivalResultSummary`, and `SurvivalModeRecord` to `src/config/types.ts` (preserving `ModeId = CampaignModeId` alias).
- [x] Implement `SURVIVAL_RUSH_CONFIG` (`300s`, `maxEscapes: 15`, 5 difficulty phases, all 33 mixed targets) in `src/data/survival-modes.ts`.
- [x] Implement `SurvivalWaveDirector` in `src/systems/survival-wave-director.ts` feeding pooled `TargetManager.enqueueDynamicSpawn()`.
- [x] Extend `GameplayEngine` with `loadSurvivalSession('survival-rush')`, automatic magazine reserve replenishment, `300s` completion check, and `escapes > 15` failure check without altering `evaluateLevelEnd()`.
- [x] Add `ScoreManager.finalizeSurvivalSession()` reusing frozen base/combo/grenade scoring math and accuracy exclusion.
- [x] Add `ProgressionManager.applySurvivalResult()` updating ONLY `save.survivalRecords.survivalRush` (zero campaign mutations).
- [x] Add Survival Rush Sunset Arena 2.5D backdrop in `BlinkFireShotScene.ts`.
- [x] Add Survival Rush launcher, countdown HUD (`MM:SS`, Wave, Escapes `X/15`, Best), Survival Results modal (Restart + Main Menu), and Survival Records display in `StatisticsScreen.tsx`.
- [x] Run `npm run lint`, `npm test` (existing `37` + new M2 tests), `npm run build`, and headless Chromium visual QA on Survival Rush & both campaigns.

---

## M3 — Endless Marathon (Unlimited-Duration Mixed-Target Mode)

### Planned Files
- **Create:** `src/tests/v12-endless-marathon.test.ts`
- **Modify:** `src/data/survival-modes.ts`, `src/systems/survival-wave-director.ts`, `src/systems/score-manager.ts`, `src/systems/collision-resolver.ts`, `src/systems/gameplay-engine.ts`, `src/game/BlinkFireShotScene.ts`, `src/ui/screens/MainMenuScreen.tsx`, `src/ui/screens/ModeSelectScreen.tsx`, `src/ui/screens/GameplayScreen.tsx`, `src/ui/screens/StatisticsScreen.tsx`

### Checklist
- [x] Enable `ENDLESS_MARATHON_CONFIG` (`durationLimitSec: null`, `maxEscapes: 12`, wave scaling every `45s` or `20` kills, capped at `maxConcurrent: 9`, `spawnIntervalMs >= 560`, `speedMultiplier <= 1.42`).
- [x] Add bounded FIFO pruning windows to `ScoreManager` and `CollisionResolver` idempotency sets (`<= 1,024` retained recent IDs; `<= 200` retained recent `ScoreEvent` entries) for `O(1)` multi-hour memory footprint.
- [x] Add Endless Marathon Twilight Coliseum 2.5D backdrop with intensity tier shifts in `BlinkFireShotScene.ts`.
- [x] Wire Marathon launcher, upward elapsed clock (`MM:SS` / `HH:MM:SS`), wave indicator, Marathon Results modal (Restart + Main Menu), and Marathon personal records in `StatisticsScreen.tsx`.
- [x] Run simulated `30`-minute (`1,800,000 ms`) stress loop verifying bounded pools, bounded idempotency sets, and zero campaign or Survival Rush regression.
- [x] Run `npm run lint`, `npm test`, `npm run build`, and headless Chromium visual QA.

---

## M4 — Difficulty Presets, Target Visibility & Mobile Motion Controls

### Planned Files
- **Create:** `src/data/difficulty.ts`, `src/systems/motion-input-controller.ts`, `src/tests/v12-difficulty-visibility.test.ts`, `src/tests/v12-motion-controls.test.ts`
- **Modify:** `src/config/types.ts`, `src/config/validator.ts`, `src/game/texture-generator.ts`, `src/systems/target-manager.ts`, `src/systems/gameplay-engine.ts`, `src/persistence/save-schema.ts`, `src/persistence/migrations.ts`, `src/state/game-store.ts`, `src/game/phaser-bootstrap.ts`, `src/game/BlinkFireShotScene.ts`, `src/ui/screens/MainMenuScreen.tsx`, `src/ui/screens/SettingsScreen.tsx`, `src/ui/screens/GameplayScreen.tsx`, `src/ui/screens/HowToPlayScreen.tsx`

### Checklist
- [x] Implement `DIFFICULTY_PRESETS` (`Easy`, `Normal`, `Hard`) scaling only target speeds (`0.85x / 1.0x / 1.18x`, `365 px/s` Normal cap) and escape limits (`+2/0/-1` campaign, `+3/0/-3` survival) while preserving scoring, weapon baseline stats, grenade rules, and achievements.
- [x] Upgrade all 33 target illustrations with `#080E1A` 8-way silhouette outlines and pooled 3-segment HP bars.
- [x] Implement `MotionInputController` with secure-context check, user-gesture iOS `requestPermission()`, 1.5s sensor heartbeat probe, gravity-vector primary + Euler fallback axis extraction, normalized `0°/90°/180°/270°` orientation remapping, EMA smoothing, calibration offset, deadzone, sensitivity, and axis inversion.
- [x] Wire `MotionInputController` into `BlinkFireShotScene.ts` strictly as horizontal rail input with active keyboard/touch/drag override priority; keep aim, fire, reload, and grenade inputs 100% separate.
- [x] Add Difficulty selector (`MainMenuScreen.tsx`, `SettingsScreen.tsx`), Control Mode selector (`Touch` vs `Motion Tilt`), **Enable & Calibrate Tilt** button, sensitivity & deadzone sliders, live tilt preview meter, honest unsupported/blocked fallback message in `SettingsScreen.tsx`, and quick **Re-Center Tilt** button in Pause overlay.
- [x] Verify zero raw sensor data leaves the browser.
- [x] Execute Vitest unit suite covering difficulty scaling, 33 target outlines/HP bars, all motion orientations, permission denial, insecure context, and blocked-iframe heartbeat fallback (`8` new tests).
- [ ] **External Gate:** Test on physical iOS Safari, physical Android Chrome, and live CrazyGames Preview before marking physical motion control complete.

---

## M5/M6 — Save Schema v3 Migration & Full Regression

### Planned Files
- **Create:** `src/tests/v12-save-v3-migration.test.ts`
- **Modify:** `src/persistence/save-schema.ts`, `src/persistence/migrations.ts`, `src/persistence/save-manager.ts`, `src/config/validator.ts`

### Checklist
- [x] Finalize `SAVE_SCHEMA_VERSION = 3` (`SaveDataV3`) and full `v0 / v1 / v2 → v3` lossless migration chain (and update `SaveManager.wasLegacySchemaRecord` to check `SAVE_SCHEMA_VERSION`).
- [x] Validate fixtures: fresh v3, v1→v3, v2→v3, idempotent v3→v3, tampered checksum rejection, Standalone backup preservation, CrazyGames Data Module in-place upgrade (`0` LocalStorage writes), corrupt platform write-lock, and `< 1 MB` payload check.
- [x] Execute full regression suite covering all 4 modes, 500 campaign levels, 6 weapons, accuracy achievements, grenades, scoring, pause/reload/restart (`59/59` passing across 7 suites).

---

## M6/M7 — Visual Integration, Performance Polish & Release Candidate

### Checklist
- [x] Audit visual consistency across all 4 modes, floating arcade menu, Settings, Pause, and HUD readability across Desktop (`1920×1080`, `1366×768`), Tablet (`1024×768`), Mobile Portrait (`390×844`), and Mobile Landscape (`844×390`).
- [x] Verify zero outer viewport scrolling (`scrollWidth <= innerWidth`, `scrollHeight <= innerHeight`), capped FX tweens, zero hot-loop allocations, and stable long-session frame pacing.
- [x] Sync `APP_VERSION`, `CONFIG_VERSION`, `package.json`, `package-lock.json` to `1.2.0` (leaving all v1.0 & v1.1 archives untouched).
- [x] Run clean `npm run lint`, `npm test`, `npm run build` (`dist/` compiled cleanly).
- [x] Package `BlinkFireShot-v1.2-CrazyGames-Distribution.zip` and `BlinkFireShot-v1.2-Release-Source.zip` and verify standalone Chromium boot.
- [ ] **External Gate:** Execute live CrazyGames Developer Portal Preview QA (with **Progress Save** enabled and iframe sensor policy verification) and physical Android/iOS device QA.
- [x] Produce final v1.2 Release Verification Report (`docs/V12_M4_M7_RELEASE_REPORT.md`).
