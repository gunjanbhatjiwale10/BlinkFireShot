# BlinkFireShot v1.2 — M4–M7 Release & Verification Report

**Release Version:** `1.2.0` (`APP_VERSION = '1.2.0'`, `CONFIG_VERSION = '1.2.0'`, `SAVE_SCHEMA_VERSION = 3`)  
**Status:** **`Standalone & Automated Verified — CrazyGames Host & Physical Mobile Hardware Verification Pending`**  
**Target Platform:** CrazyGames HTML5 (Basic Launch) & Standalone Modern Browsers  

---

## 1. Delivered Scope (M4 – M7 Collective Review)

### M4 — Easy / Normal / Hard Difficulty Presets + Target Visibility & Speed Balancing
- **Difficulty Presets (`src/data/difficulty.ts`, `src/config/validator.ts`, `src/systems/gameplay-engine.ts`)**:
  - **Easy**: `0.85×` target movement speed, `+2` campaign / `+3` survival escape allowance.
  - **Normal**: `1.00×` v1.1 baseline speed (capped at `BASE_PLAYABLE_TARGET_SPEED_CAP_PX = 365 px/s`), `0` escape adjustment.
  - **Hard**: `1.18×` target movement speed, `-1` campaign / `-3` survival escape allowance.
  - Preserves all frozen baseline rules: scoring formula, consecutive-clear bonuses, 6-weapon gameplay stats, grenade blast/eligibility rules, and achievement unlock thresholds are invariant across difficulty presets.
- **Target Visibility & 3-Segment HP Bars (`src/game/texture-generator.ts`, `src/systems/target-manager.ts`)**:
  - Every one of the `33` illustrated targets renders inside a circular medallion with an 8-way dark `#080E1A` silhouette outline for clean separation against forest, savannah, jungle, arctic, orchard, farm, sunset, and twilight backdrops.
  - Pooled 3-segment HP bars render cleanly for multi-HP targets without per-frame allocation spikes.

### M5 — Mobile Motion Controls (Horizontal Rail Tilt)
- **`MotionInputController` (`src/systems/motion-input-controller.ts`)**:
  - Enforces HTTPS/secure context validation, iOS `DeviceMotionEvent.requestPermission()` / `DeviceOrientationEvent.requestPermission()` on explicit user gesture, and a `1500 ms` sensor heartbeat fallback (`TouchFallback`) if no telemetry arrives (e.g., blocked cross-origin iframes or desktop hardware without IMUs).
  - Extracts lateral tilt via `accelerationIncludingGravity` primary vector with Euler gamma/beta fallback across normalized `0° / 90° / 180° / 270°` screen orientations, applies EMA smoothing, calibration zero offset, configurable sensitivity, deadzone, and axis inversion.
  - Runs 100% client-side with zero raw telemetry egress.
- **Scene & Store Wiring (`src/state/game-store.ts`, `src/game/BlinkFireShotScene.ts`, `src/game/phaser-bootstrap.ts`)**:
  - Strictly drives horizontal rail movement (`Keyboard / Touch Pads > Drag Rail > Motion Tilt` instant override priority).
  - Exposed in `SettingsScreen.tsx` (**Mobile Motion Controls** card with `Touch` vs `Motion Tilt`, sensitivity/deadzone sliders, live tilt meter, **Enable & Calibrate Tilt**, **Invert Axis**, and honest capability/fallback notice) plus a **Re-Center Tilt** action in `GameplayScreen.tsx`'s Pause modal.

### M6 — Save Schema v3 (`SaveDataV3`) & Lossless Migration
- **`src/persistence/save-schema.ts`, `src/persistence/migrations.ts`, `src/persistence/save-manager.ts`**:
  - Bumped `SAVE_SCHEMA_VERSION = 3` (`SaveDataV3`), preserving `SaveDataV2` / `SaveDataV1` compatibility type aliases.
  - Implemented lossless `v0 / v1 / v2 → v3` migration preserving campaign levels, `survivalRecords` (`survivalRush` and `endlessMarathon`), unlocked weapons, achievements, and aggregate statistics while validating & clamping `difficulty` and `motionControls` defaults.
  - Fixed `SaveManager.wasLegacySchemaRecord()` to compare against `SAVE_SCHEMA_VERSION` (`3`), preventing repeated migrations and ensuring single-pass in-place upgrades inside CrazyGames Data Module (`0` parallel `localStorage` writes, strict corrupt-record write lock, `< 1 MB` payload guard).

### M7 — Version Bump, Multi-Viewport Chromium QA & Release Packaging
- Synchronized `APP_VERSION`, `CONFIG_VERSION`, `package.json`, and `package-lock.json` to `1.2.0` and updated `metadata.json` / `index.html` while keeping `"name": "BlinkFireShot"` unchanged and preserving all `v1.0` and `v1.1` `.zip` archives untouched.
- Packaged clean distribution (`BlinkFireShot-v1.2-CrazyGames-Distribution.zip`) and source (`BlinkFireShot-v1.2-Release-Source.zip`) archives.

---

## 2. Verification Evidence (Strict Tier Separation)

### Tier 1 & Tier 2 — Static Check, Unit/Integration Tests & Production Build
- `npm run lint` (`tsc --noEmit`): **PASS** (`0` errors).
- `npm test` (`vitest run`): **PASS** — **59 / 59 tests passed** across 7 suites:
  - `src/tests/acceptance.test.ts` (32 tests)
  - `src/tests/v11-consolidation.test.ts` (5 tests)
  - `src/tests/v12-survival-rush.test.ts` (5 tests)
  - `src/tests/v12-endless-marathon.test.ts` (5 tests)
  - `src/tests/v12-difficulty-visibility.test.ts` (4 tests)
  - `src/tests/v12-motion-controls.test.ts` (4 tests)
  - `src/tests/v12-save-v3-migration.test.ts` (4 tests)
- `npm run build` (`vite build`): **PASS** (clean `dist/` output with `./assets/...` relative paths).

### Tier 3 — Headless Chromium Visual & Functional QA (`dist/` Bundle)
Screenshots saved under `qa-evidence/v1.2/`:
- `1920×1080` Desktop (`menu_desktop_1920x1080.png`): **PASS** (`scrollWidth: 1920 === 1920`, `scrollHeight: 1080 === 1080`, 4 mode cards + Easy/Normal/Hard visible, `0` console/page errors).
- `1366×768` Desktop (`menu_desktop_1366x768.png`): **PASS** (`1366 === 1366`, `768 === 768`, `0` errors).
- `1024×768` Tablet (`menu_tablet_1024x768.png`): **PASS** (`1024 === 1024`, `768 === 768`, `0` errors).
- `390×844` Mobile Portrait (`menu_mobile_portrait_390x844.png`): **PASS** (`390 === 390`, `844 === 844`, `0` errors).
- `844×390` Mobile Landscape (`menu_mobile_landscape_844x390.png`): **PASS** (`844 === 844`, `390 === 390`, `0` errors).
- **Interactive Flows Verified (`1366×768`)**:
  - **Settings (`settings_difficulty_motion.png`)**: Switched Difficulty to `Hard`, switched Control Mode to `Motion Tilt`, clicked `Enable & Calibrate Tilt`, verified `> 1500 ms` sensor probe fallback notice on headless non-IMU Chromium (`hasMotionCard: true`, `hasFallbackNotice: true`).
  - **Survival Rush (`gameplay_survival_rush.png`)**: Launched with `Hard` difficulty active and confirmed scaled limit (`Esc 0/12`) plus Pause overlay `Re-Center Tilt` + `Difficulty: Hard` controls.
  - **Endless Marathon (`gameplay_endless_marathon.png`)**: Launched and verified `Wave 1`, `Esc 0/12`, upward clock `00:00`.
  - **Animal Kingdom (`gameplay_animal_kingdom.png`)**: Launched Level 1 cleanly (`L1`, `Tag 0/6`, `75s`).

### Tier 4 — External Verification Gates Pending User / Host Execution
These cannot be simulated inside the local build container and remain required prior to public CrazyGames submission:
1. **Physical iOS Safari & Physical Android Chrome Hardware QA**: Verify physical accelerometer tilt responsiveness, iOS permission prompt UX, portrait/landscape orientation locking/remapping, and Safari audio interruption recovery on real phones.
2. **CrazyGames Developer Portal Preview / QA Tool**: Upload `BlinkFireShot-v1.2-CrazyGames-Distribution.zip` with **Progress Save** enabled to confirm cross-origin iframe `DeviceMotionEvent` policy handling and logged-in Data Module account synchronization.
3. **Manual Playtest Sign-Off**: All 500 campaign levels remain labeled `pending-playtest` until human playtest sign-off.
