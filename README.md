# BlinkFireShot v1.1

BlinkFireShot is a responsive 2.5D HTML5 precision arcade shooter built with **React 19**, **TypeScript**, **Phaser 4.3**, **Tailwind CSS v4**, and **Vite 8**, packaged for standalone browsers and **CrazyGames Basic Launch** submission.

No backend servers, API keys, external font CDNs, external ad networks, or paid services are required.

## Core Gameplay Rules

- **Fixed Bottom Movement Rail**: The gun carriage moves strictly horizontally along a bounded rail at the bottom of the playfield (`railMinX`–`railMaxX`, fixed `railY`).
- **Independent Barrel & Upper 180° Firing Arc**: Aiming is calculated in responsive world coordinates and recalculated continuously as the carriage moves and viewports resize. Shots aimed below the horizontal plane through the gun firing origin are rejected with zero ammunition consumed.
- **Strict Single-Projectile Rule**: Every accepted normal firing action creates exactly one projectile with a unique shot ID and consumes one round of ammunition. One projectile can register at most one target hit.
- **360° Target Spawns with Lower-Origin Fairness**: Targets spawn from top, bottom, left, right, and diagonal directions. Lower-origin targets arc upward into the reachable upper firing region before becoming escapable threats.
- **Two Consolidated Worlds, 10 Illustrated Chapters & 500 Data-Driven Levels**:
  - **Animal Kingdom** (`250` levels across 5 chapters of 50 levels: *Green Forest*, *Savannah Adventure*, *Wild Jungle*, *Arctic Frontier*, *Animal Kingdom Finale*) — consolidates all 17 Herbivore, Carnivore, and Omnivore targets.
  - **Fruit & Veggie World** (`250` levels across 5 chapters of 50 levels: *Sunny Orchard*, *Tropical Paradise*, *Vegetable Farm*, *Harvest Valley*, *Fantasy Garden Finale*) — consolidates all 16 Fruit and Vegetable targets.
  - All `500` levels run through one shared data-driven `GameplayEngine` and remain labeled `pending-playtest` until manual human playtesting.
- **Six Equally Balanced Weapons (4 Starting + 2 Achievement Unlocks)**:
  - **Available from Level 1 in Both Worlds**: *Basic Blaster*, *Double Barrel* (alternating barrels — strictly 1 projectile per click), *Rapid Shooter*, *Precision Blaster*.
  - **Achievement-Unlocked Mastery Weapons**: *Advanced Blaster* (**Sharp Shooter**: 25 unique completed levels at ≥85% individual shooting accuracy) and *Elite Blaster* (**Master Marksman**: 100 unique completed levels at ≥90% individual shooting accuracy).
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

### Mobile / Tablet
- **Move Rail**: Dedicated on-screen Left / Right controls (or optional Mobile Drag Rail in Settings)
- **Aim**: Touch upper playfield (upper 180° arc)
- **Fire / Reload / Grenade / Pause**: Dedicated separated touch action buttons

## Persistence, v1 → v2 Save Migration & CrazyGames SDK v3

### Strictly Separated Persistence
- **Standalone Browser Environment**: Uses browser `localStorage` with primary save (`blinkfireshot_save_v1_primary`), last-known-good backup (`blinkfireshot_save_v1_backup`), checksum verification, lossless schema migration (`v0` / `v1` → `v2`), corruption recovery, and non-destructive error handling.
- **CrazyGames Environment**: Uses the **CrazyGames SDK v3 Data Module** (`blinkfireshot_save_v1`) as the sole authoritative store for both guest and logged-in players.
  - Upgrades legacy v1.0 saves losslessly to v1.1 (`schemaVersion: 2`) while preserving level progress, highest unlocked frontiers, scores, accuracy records, weapons, achievements, and settings.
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
npm run test     # Run automated Vitest acceptance & v1.1 consolidation suite (37 tests)
npm run build    # Generate production build in dist/ with relative asset paths (base: './')
npm run preview  # Serve and preview the production dist/ bundle locally
```

## Release & Verification Documentation
- `RELEASE_NOTES.md` — v1.1 and v1.0 release notes, build commands, and submission checklist.
- `docs/MODE_CONSOLIDATION_MAPPING.md` — Complete deterministic 500-level legacy-to-v1.1 mapping table (300→250 paired Finale merge & 200→250 Fantasy Garden Finale expansion).
- `docs/SAVE_MIGRATION_REPORT.md` — Schema v1 → v2 lossless upgrade specification and edge-case matrix.
- `docs/V1_1_RELEASE_QA_REPORT.md` — Automated test results and real Chromium desktop/tablet/mobile visual QA evidence.
- `docs/CRAZYGAMES_SUBMISSION_METADATA.md` — CrazyGames Developer Portal metadata, controls, cover artwork dimensions, and capture checklist.
- `submission-assets/covers/` — Landscape (`16:9`), portrait (`2:3`), and square (`1:1`) cover artwork exports (kept outside `dist/`).
