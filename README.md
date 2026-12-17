# BlinkFireShot v1.2

BlinkFireShot is a responsive 2.5D HTML5 precision arcade shooter built with **React 19**, **TypeScript**, **Phaser 4.3**, **Tailwind CSS v4**, and **Vite 8**, packaged for standalone browsers and **CrazyGames Basic Launch** submission.

No backend servers, API keys, external font CDNs, external ad networks, or paid services are required.

## Core Gameplay Rules & Modes (v1.2)

- **Fixed Bottom Movement Rail**: The gun carriage moves strictly horizontally along a bounded rail at the bottom of the playfield (`railMinX`–`railMaxX`, fixed `railY`).
- **Independent Barrel & Upper 180° Firing Arc**: Aiming is calculated in responsive world coordinates and recalculated continuously as the carriage moves and viewports resize. Shots aimed below the horizontal plane through the gun firing origin are rejected with zero ammunition consumed.
- **Strict Single-Projectile Rule**: Every accepted normal firing action creates exactly one projectile with a unique shot ID and consumes one round of ammunition. One projectile can register at most one target hit.
- **360° Target Spawns with Lower-Origin Fairness**: Targets spawn from top, bottom, left, right, and diagonal directions. Lower-origin targets arc upward into the reachable upper firing region before becoming escapable threats.
- **Four Playable Arcade & Campaign Modes on One Shared Engine**:
  - **Animal Kingdom (`250` Levels · 5 Chapters × 50 Levels)**: *Green Forest*, *Savannah Adventure*, *Wild Jungle*, *Arctic Frontier*, *Animal Kingdom Finale* — all 17 Herbivore, Carnivore, and Omnivore targets.
  - **Fruit & Veggie World (`250` Levels · 5 Chapters × 50 Levels)**: *Sunny Orchard*, *Tropical Paradise*, *Vegetable Farm*, *Harvest Valley*, *Fantasy Garden Finale* — all 16 Fruit and Vegetable targets.
  - **Survival Rush (`5:00` Timed Mixed-Target Mode)**: 10 escalating difficulty waves across all 33 targets with a 15-escape base failure limit (`18` Easy / `15` Normal / `12` Hard), infinite reserve magazine reloads, and 2.5D Sunset Arena backdrop.
  - **Endless Marathon (Unlimited Endurance Mixed-Target Mode)**: Escalates every `45s` or `20` destroyed targets with capped fairness ceilings, `O(1)` memory-bounded event logs, 12-escape base limit (`15` Easy / `12` Normal / `9` Hard), and 2.5D Twilight Coliseum backdrop.
  - All `500` campaign levels remain labeled `pending-playtest` until manual human playtesting.
- **Difficulty Presets (`Easy`, `Normal`, `Hard`) & Target Readability**:
  - **Easy (`0.85x` speed, `+2` campaign / `+3` survival escapes)**, **Normal (`1.0x` v1.1 baseline, `365 px/s` speed cap)**, **Hard (`1.18x` speed, `-1` campaign / `-3` survival escapes)**.
  - Scoring formulas, weapon baseline stats, grenade rules, and achievement thresholds remain unchanged across all difficulty presets.
  - All 33 targets feature high-contrast `#080E1A` 8-way dark silhouette outlines, crisp custom canvas artwork, and pooled 3-segment HP bars.
- **Six Equally Balanced Weapons (4 Starting + 2 Achievement Unlocks)**:
  - **Available from Level 1**: *Basic Blaster*, *Double Barrel* (alternating barrels — strictly 1 projectile per click), *Rapid Shooter*, *Precision Blaster*.
  - **Achievement-Unlocked Mastery Weapons**: *Advanced Blaster* (**Sharp Shooter**: 25 unique completed campaign levels at ≥85% individual shooting accuracy) and *Elite Blaster* (**Master Marksman**: 100 unique completed campaign levels at ≥90% individual shooting accuracy).
  - All 6 weapons share an identical gameplay baseline (`projectileSpeed`, `fireIntervalMs`, `reloadDurationMs`, `magazineCapacity`, `aimStability`, `allowHoldRepeat: false`) with distinct barrel silhouettes, muzzle flashes, projectile trails, and synthesized audio profiles.
- **Limited-Radius Grenade System**: Crowd-control resource capped at 5 grenades, strictly bounded explosion radius, anti-exploit guards, and separate scoring excluded from individual shooting accuracy.
- **Single-Screen Full-Viewport Arcade Layout**: Launches directly into the full-viewport live Phaser 4 arena with a floating arcade menu and compact overlay modals (zero outer-page scrolling across desktop, tablet, and mobile viewports).

## Controls

### Desktop
- **Move Gun Left / Right**: `A` / `D` or `Left Arrow` / `Right Arrow`
- **Aim**: Mouse cursor (upper 180° arc above the rail plane)
- **Fire Single Projectile**: Left Mouse Click
- **Reload**: `R`
- **Throw Grenade**: `G`
- **Pause / Resume**: `Esc` or `Space`

### Mobile / Tablet (Touch & Motion Tilt)
- **Move Rail**: Dedicated on-screen Left / Right touch pads, optional Mobile Drag Rail, or optional **Mobile Motion Controls (Tilt)**:
  - Opt-in (`Touch` vs `Motion Tilt`) in **Settings** with iOS `requestPermission()`, secure-context gating, 1.5s iframe sensor heartbeat fallback, `0°/90°/180°/270°` orientation normalization, EMA smoothing, calibration zero (`Enable & Calibrate Tilt` / Pause `Re-Center Tilt`), sensitivity, deadzone, and axis inversion.
  - Moves **only** horizontally along the bottom rail; keyboard, touch pads, and drag rail override tilt immediately. All sensor processing stays 100% client-side.
- **Aim**: Touch upper playfield (upper 180° arc)
- **Fire / Reload / Grenade / Pause**: Dedicated separated touch action buttons

## Persistence, v0/v1/v2 → v3 Save Migration & CrazyGames SDK v3

### Strictly Separated Persistence
- **Standalone Browser Environment**: Uses browser `localStorage` with primary save (`blinkfireshot_save_v1_primary`), last-known-good backup (`blinkfireshot_save_v1_backup`), checksum verification, lossless schema migration (`v0` / `v1` / `v2` → `v3`), corruption recovery, and non-destructive error handling.
- **CrazyGames Environment**: Uses the **CrazyGames SDK v3 Data Module** (`blinkfireshot_save_v1`) as the sole authoritative store for both guest and logged-in players.
  - Upgrades legacy saves losslessly to v1.2 (`schemaVersion: 3`) while preserving campaign levels, Survival Rush / Endless Marathon records, scores, accuracy records, weapons, achievements, and settings (defaulting difficulty/motion controls safely when absent).
  - Classifies platform records explicitly into `EMPTY`, `VALID`, `CORRUPT`, `UNAVAILABLE`, and `ERROR`.
  - **Corrupt Save Protection**: A non-empty invalid platform record (`CORRUPT`) is preserved untouched, never overwritten automatically, and never replaced by stale LocalStorage data. Players can explicitly retry reading or initialize a fresh save in **Settings → Save Data**.
  - **One-Time Legacy Migration**: Runs only when the platform record is `EMPTY` and the one-time migration marker (`blinkfireshot_legacy_migrated_v1`) is absent.
  - **1 MB Storage Limit & Honest Sync Reporting**: Enforces the 1 MB per-game CrazyGames Data Module limit, debounces settings slider writes, flushes immediately at gameplay checkpoints, and performs zero routine parallel `localStorage` writes.
  - **Submission Requirement**: **Progress Save** must be enabled in the CrazyGames Developer Portal submission settings for logged-in account synchronization via the Data Module.

### CrazyGames HTML5 SDK v3 Lifecycle & Audio Recovery
- Official script (`https://sdk.crazygames.com/crazygames-sdk-v3.js`) is loaded in `index.html` before application code. Zero external font CDNs or third-party scripts are loaded.
- `CrazyGamesAdapter` deduplicates concurrent `SDK.init()` calls, awaits initialization with a 10-second safety ceiling, ignores late resolution/rejection after timeout, emits ordered `game.loadingStart()` / `game.loadingStop()` and idempotent `game.gameplayStart()` / `game.gameplayStop()`, and enforces platform `muteAudio`.
- `AudioManager` supports direct user-gesture unlock and automatic recovery from `suspended` and iOS Safari `interrupted` `AudioContext` states.

## Requirements & Build Commands

- **Node.js**: 20+ with canonical **`npm`** (`package-lock.json` is the sole lockfile)
- **Environment variables**: None required.

```bash
npm ci           # Clean deterministic install from package-lock.json
npm run dev      # Start local Vite dev server (http://localhost:3000)
npm run lint     # Run TypeScript type check (tsc --noEmit)
npm run test     # Run automated Vitest suite (59 tests across 7 suites)
npm run build    # Generate production build in dist/ with relative asset paths (base: './')
npm run preview  # Serve and preview the production dist/ bundle locally
```

## Release & Verification Documentation
- `RELEASE_NOTES.md` — v1.2, v1.1, and v1.0 release notes, build commands, and submission checklist.
- `docs/MODE_CONSOLIDATION_MAPPING.md` — Complete deterministic 500-level legacy-to-v1.1 mapping table.
- `docs/SAVE_MIGRATION_REPORT.md` — Schema v1 → v2 → v3 lossless upgrade rules and edge-case matrix.
- `docs/V12_M4_M7_RELEASE_REPORT.md` — Complete v1.2 release verification report, Chromium 5-viewport QA evidence, and external portal/device checklist.
- `docs/CRAZYGAMES_SUBMISSION_METADATA.md` — CrazyGames Developer Portal metadata, controls, cover artwork dimensions, and capture checklist.
- `submission-assets/covers/` — Landscape (`16:9`), portrait (`2:3`), and square (`1:1`) cover artwork exports (kept outside `dist/`).
