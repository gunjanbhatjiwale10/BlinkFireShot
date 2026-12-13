# BlinkFireShot v1.0 PRC — Release Notes

**Release Version**: `1.0.0` (Production Release Candidate — v1.0 PRC)  
**Target Platform**: CrazyGames HTML5 (Basic Launch) & Standalone Modern Browsers  
**Technology Stack**: React 19, TypeScript 7, Phaser 4.3, Vite 8, Vitest 5, Tailwind CSS 4, CrazyGames HTML5 SDK v3

---

## 1. Summary of Changes in v1.0 PRC (from RC1)

### P0 — Persistence & SDK Hardening
- **Migration-Marker Write Verification (`src/persistence/save-manager.ts`)**: Added `persistMigrationMarker()` and `PLATFORM_MIGRATION_MARKER_FAILED` diagnostics across all four CrazyGames migration-marker write paths (legacy migration, fresh initialization, corrupt-save recovery, and authoritative reset). Primary platform saves remain intact and restart-safe while marker write failures are explicitly logged and surfaced as non-fatal warnings.
- **Late SDK Resolution / Rejection Guard (`src/platform/crazygames-adapter.ts`)**: Hardened `performInit()` with explicit `timedOut` and `settled` state guards plus rejection swallowing on the losing race branch. A late SDK resolution or rejection after initialization timeout can no longer mutate adapter state, attach duplicate settings listeners, alter mute state, or cause an `UnhandledPromiseRejection`.
- **Single Authoritative Package Manager**: Removed contradictory `bun.lock` so `npm` + `package-lock.json` is the sole canonical dependency lockfile. Verified clean deterministic install via `npm ci`.

### P1 — Audio, Dependencies, Cleanup & Regression Coverage
- **Mobile & Safari AudioContext Recovery (`src/audio/audio-manager.ts`, `src/state/game-store.ts`)**: Added `installGestureUnlock()`, `unlockFromUserGesture()`, and `recoverFromInterruption()` with `pointerdown`/`touchstart`/`keydown`, `AudioContext` `statechange`, and `visibilitychange` handling for `suspended` and iOS Safari `interrupted` states, with full listener cleanup in `dispose()`.
- **Zero External Font Dependencies (`index.html`, `src/index.css`, `src/game/BlinkFireShotScene.ts`)**: Removed external Google Fonts `<link>` tags and switched to local system geometric/sans/mono font stacks. Production `dist/` makes zero third-party network requests aside from the official CrazyGames HTML5 SDK v3 script.
- **Scene Teardown Hardening (`src/game/BlinkFireShotScene.ts`)**: Cleared `hexColorCache` and `activeTargetIds` during scene shutdown/destroy alongside existing input/key/popup/pool cleanup.
- **Expanded Automated Acceptance Suite (`src/tests/acceptance.test.ts`)**: Expanded from 21 to **25 automated test suites** covering migration-marker write failures, all 7 SDK initialization scenarios (immediate, slow, timeout, failure, late resolution/rejection after timeout, concurrent calls, repeated calls), AudioContext gesture/interruption recovery, explicit gameplay failure and weapon-switching rules, zero external fonts, and single canonical lockfile verification.

### P2 — Submission Materials & Release Packaging
- Added `docs/CRAZYGAMES_SUBMISSION_METADATA.md` with complete portal metadata, controls, verified cover specifications, screenshot/video capture instructions, **Progress Save** toggle requirement, and legal/ownership checklist.
- Generated original unified cover artwork masters in `submission-assets/covers/` (`16:9`, `2:3`, `1:1`) stored outside `dist/`.
- Packaged reproducible release archives:
  - `BlinkFireShot-v1.0-PRC-source.zip` (clean production source)
  - `BlinkFireShot-v1.0-PRC-dist.zip` (upload-ready `dist/` bundle with `index.html` at root)

---

## 2. Reproducible Build & Verification Commands

```bash
npm ci
npm run lint
npm run test
npm run build
npm run preview
```

---

## 3. Known Limitations & Items Requiring Operator Action Before Publication

1. **Live Browser & Physical Device QA Not Executed in Container**: This automated build environment has no headless Chromium/WebKit or physical mobile devices installed. Full interactive visual, audio, touch, console, network, and 10-viewport checks must be executed by QA in desktop and mobile browsers before release sign-off.
2. **CrazyGames Preview & QA Tool Validation Pending**: Upload `BlinkFireShot-v1.0-PRC-dist.zip` to the CrazyGames Developer Portal Preview / QA Tool to verify real host-environment SDK init, guest & logged-in Data Module persistence, platform mute toggling, and lifecycle event timing.
3. **Cover Art Exact Export & Gameplay Media Capture**:
   - Export the 3 cover masters in `submission-assets/covers/` to exact portal pixel targets (`1920×1080`, `800×1200`, `800×800`), optionally removing the subtle `180°` callout on the square cover.
   - Capture real gameplay screenshots and mandatory `16:9` + `2:3` silent preview videos (<= 20s, <= 50 MB) from the running `dist/` build.
4. **Generated Level QA Status**: All 500 generated level definitions accurately carry `testStatus: 'pending-playtest'` until human gameplay QA verifies balance across difficulty bands.
5. **Provisional Product Items**:
   - Title `BlinkFireShot` is provisional (trademark/domain clearance pending).
   - Non-lethal arcade-tag impact visuals remain active pending final product-owner sign-off.
   - Weapon unlock thresholds (`1 / 10 / 25 / 50 / 100`), paused-only mid-level weapon switching, and shared global weapon progression remain configurable defaults.
