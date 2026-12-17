# BlinkFireShot — Release Notes

## v1.2.0 — 4-Mode Arcade Evolution, Difficulty Presets, Target Visibility & Mobile Motion Controls

**Release Version**: `1.2.0`  
**Release Status**: **`Standalone & Automated Verified — CrazyGames Host & Physical Mobile Hardware Verification Pending`**  
**Target Platform**: CrazyGames HTML5 (Basic Launch) & Standalone Modern Browsers  
**Technology Stack**: React 19, TypeScript, Phaser 4.3, Vite 8, Vitest 5, Tailwind CSS 4, CrazyGames HTML5 SDK v3

### 1. New Features & Gameplay Polish (`v1.2.0`)
- **Two New Infinite/Timed Arcade Modes Alongside All 500 Campaign Levels**:
  - **Survival Rush (5:00 Timed Mixed-Target Mode)**: 10 waves escalating across all 33 target archetypes in an animated 2.5D Sunset Arena (`15` base escape limit, infinite reserve reloads, isolated personal records).
  - **Endless Marathon (Unlimited Endurance Mode)**: Escalates every `45s` or `20` destroyed targets in an animated 2.5D Twilight Coliseum with capped fairness ceilings, `O(1)` memory-bounded event/idempotency logs, `12` base escape limit, and `HH:MM:SS` upward clock.
- **Difficulty Presets (`Easy`, `Normal`, `Hard`) & Target Readability**:
  - Scales **only** target movement speeds (`0.85x` Easy / `1.0x` Normal capped at `365 px/s` / `1.18x` Hard) and escape limits (`+2/0/-1` campaign, `+3/0/-3` survival) while leaving scoring math, weapon baseline parameters, grenade behavior, and achievement thresholds untouched.
  - Upgraded all 33 targets with `#080E1A` 8-way dark silhouette outlines, custom canvas artwork, and pooled 3-segment HP bars.
- **Mobile Motion Controls (Horizontal Tilt Steering)**:
  - Added opt-in `MotionInputController` (`src/systems/motion-input-controller.ts`) with secure-context checks, user-gesture iOS `requestPermission()`, `1500 ms` sensor heartbeat fallback (for blocked CrazyGames iframes or sensorless desktops), gravity-vector + Euler orientation extraction across `0°/90°/180°/270°`, EMA smoothing, calibration zero, deadzone, sensitivity, and axis inversion.
  - Strictly horizontal rail steering with instant override priority (`Keyboard / Touch Pads > Drag Rail > Motion Tilt`) and zero sensor network transmission.
- **Lossless Save Schema Migration (`v0 / v1 / v2` → `v3`)**:
  - Bumped `SAVE_SCHEMA_VERSION = 3` (`SaveDataV3`) persisting `difficulty` and `motionControls` alongside full campaign, survival/marathon, achievement, and weapon state across both Standalone `localStorage` and CrazyGames Data Module (`0` parallel `localStorage` writes).

### 2. Verification & Release Packaging (`v1.2.0`)
- **Automated Verification**: `npm run lint` (`tsc --noEmit`), `npm run test` (`59 / 59` passing across 7 Vitest suites), and `npm run build` all pass cleanly.
- **Headless Chromium Visual QA (`dist/` bundle)**: Verified desktop (`1920×1080`, `1366×768`), tablet (`1024×768`), mobile portrait (`390×844`), and mobile landscape (`844×390`) with zero console errors, zero page errors, and zero outer viewport scrolling (`qa-evidence/v1.2/`, `docs/V12_M4_M7_RELEASE_REPORT.md`).
- **Release Archives**:
  - `BlinkFireShot-v1.2-CrazyGames-Distribution.zip` (upload-ready `dist/` bundle with `index.html` at root and relative `./assets/...` paths)
  - `BlinkFireShot-v1.2-Release-Source.zip` (clean reproducible source with canonical `package-lock.json`)
  - All prior `v1.0` and `v1.1` archives remain preserved untouched.

---

## v1.1.0 — Two-Mode Consolidation & Achievement-Based Weapon Progression

**Release Version**: `1.1.0`  
**Release Status**: **`Locally Verified — CrazyGames Host Verification Pending`**  
**Target Platform**: CrazyGames HTML5 (Basic Launch) & Standalone Modern Browsers  
**Technology Stack**: React 19, TypeScript, Phaser 4.3, Vite 8, Vitest 5, Tailwind CSS 4, CrazyGames HTML5 SDK v3

### 1. Product Structure & Gameplay Progression Updates
- **Two Consolidated Primary Worlds (500 Levels Preserved on One Shared Engine)**:
  - **Animal Kingdom (250 Levels · 5 Chapters × 50 Levels)**: Consolidates legacy *Herbivores*, *Carnivores*, and *Omnivores* across *Green Forest*, *Savannah Adventure*, *Wild Jungle*, *Arctic Frontier*, and *Animal Kingdom Finale* (paired Finale waves preserve every legacy level with zero silent deletions).
  - **Fruit & Veggie World (250 Levels · 5 Chapters × 50 Levels)**: Consolidates legacy *Fruits* and *Vegetables* across *Sunny Orchard*, *Tropical Paradise*, *Vegetable Farm*, *Harvest Valley*, and *Fantasy Garden Finale* (50 mixed Fruit + Vegetable Finale levels).
  - Documented every single legacy-to-v1.1 level ID mapping in `docs/MODE_CONSOLIDATION_MAPPING.md`.
- **Six Equally Balanced Weapons (4 Starting + 2 Accuracy-Achievement Unlocks)**:
  - **Available from Level 1 in Both Worlds**: *Basic Blaster*, *Double Barrel*, *Rapid Shooter*, and *Precision Blaster*.
  - **Achievement-Unlocked Mastery Weapons**: *Advanced Blaster* (**Sharp Shooter**: 25 unique completed levels at ≥85% individual shooting accuracy) and *Elite Blaster* (**Master Marksman**: 100 unique completed levels at ≥90% individual shooting accuracy).
  - Enforced strictly equal gameplay baseline across all 6 weapons (`1` projectile per input, max `1` hit per projectile, identical speed/fireInterval/reload/magazine/stability) differentiated by bespoke barrel silhouettes, muzzle flashes, projectile trails, and synthesized weapon audio.
  - Added replay deduplication, strict grenade accuracy exclusion, and a celebratory Achievement Notification + Weapon Reveal overlay with one-click **Equip Now**.
- **Lossless Save Schema Migration (`v1` → `v2`)**:
  - Added deterministic `v0`/`v1` → `v2` upgrade in `src/persistence/migrations.ts` and `src/persistence/save-manager.ts` covering both standalone LocalStorage (with backup preservation) and CrazyGames Data Module (preserving corrupt-save protection and the 1 MB limit).
  - Documented complete migration rules and edge cases in `docs/SAVE_MIGRATION_REPORT.md`.
- **Visual & Responsive Arcade Polish**:
  - Painted 10 distinct 2.5D illustrated chapter environments in `BlinkFireShotScene.ts` (5 biomes per world).
  - Redesigned the single-screen live-arena floating menu, Worlds selector (2 primary world cards only), Chapters & Levels browser (5 chapters × 50 levels), 6-weapon Arsenal with custom SVG illustrations and locked previews, and Achievements screen highlighting Sharp Shooter & Master Marksman.

### 2. Verification & Release Packaging (`v1.1.0`)
- **Automated Verification**: `npm run lint` (`tsc --noEmit`), `npm run test` (`37 / 37` passing across `src/tests/acceptance.test.ts` and `src/tests/v11-consolidation.test.ts`), and `npm run build` all pass cleanly.
- **Real Chromium Headless Visual QA**: Verified built `dist/` bundle across desktop (`1920×1080`), tablet (`1024×768`), mobile portrait (`390×844`), and mobile landscape (`844×390`) with zero page errors and zero outer viewport scrolling (`qa-evidence/v1.1/`, summarized in `docs/V1_1_RELEASE_QA_REPORT.md`).
- **Release Archives**:
  - `BlinkFireShot-v1.1-CrazyGames-Distribution.zip` (upload-ready `dist/` bundle with `index.html` at root and relative `./assets/...` paths)
  - `BlinkFireShot-v1.1-Release-Source.zip` (clean reproducible source with canonical `package-lock.json`)
  - All prior v1.0 baseline archives remain preserved untouched.

---

## v1.0.0 — Final Verification, QA & CrazyGames Submission Build (Baseline History)

### Hardening, Hygiene & Resource Management
- **Audio Timer Disposal (`src/audio/audio-manager.ts`)**: Tracked all delayed synthesized SFX `setTimeout` handles via `scheduleTone()` and cleared them on `dispose()`.
- **Per-Frame GC Reduction (`src/systems/target-manager.ts`, `src/systems/projectile-manager.ts`)**: Replaced per-frame `.filter()` allocations with reusable internal buffers.
- **Exact CrazyGames Cover Exports (`submission-assets/covers/`)**: Exported `1920×1080` landscape, `800×1200` portrait, and `800×800` square covers.
- **Core CrazyGames SDK v3 Hardening**: Initialization timeout/race guards, `SDK.data` guest/logged-in saves with migration-marker verification, standalone LocalStorage fallback, AudioContext gesture/interruption recovery, zero external fonts, and zero custom fullscreen controls.

---

## Reproducible Build & Verification Commands

```bash
npm ci
npm run lint
npm run test
npm run build
npm run preview
```

## Items Remaining Before CrazyGames Portal Submission

1. **Live CrazyGames Preview / QA Tool Validation**: Upload `BlinkFireShot-v1.1-CrazyGames-Distribution.zip` to the CrazyGames Developer Portal Preview with **Progress Save** enabled and complete `docs/CRAZYGAMES_SDK_VERIFICATION.md` Section 4.
2. **Physical Mobile Device QA**: Confirm touch ergonomics and Safari/Chrome audio behavior on physical iOS and Android devices.
3. **Gameplay Screenshots & Preview Videos**: Capture final marketing screenshots and mandatory silent `16:9` & `2:3` preview videos (`<= 20s`, `<= 50 MB`, no audio) directly from the running v1.1 `dist/` build.
4. **Human Level Playtesting**: All 500 generated levels carry `balanceMetadata.testStatus = 'pending-playtest'` until human playtesting sign-off.
