# BlinkFireShot v1.0 (PRC — Production Release Candidate)

BlinkFireShot is a responsive 2D HTML5 precision arcade shooter built with **React 19**, **TypeScript**, **Phaser 4.3**, **Tailwind CSS v4**, and **Vite 8**, packaged for standalone browsers and **CrazyGames Basic Launch** submission.

No backend servers, API keys, external font CDNs, external ad networks, or paid services are required.

## Core Gameplay Rules

- **Fixed Bottom Movement Rail**: The gun carriage moves strictly horizontally along a bounded rail at the bottom of the playfield (`railMinX`–`railMaxX`, fixed `railY`).
- **Independent Barrel & Upper 180° Firing Arc**: Aiming is calculated in logical world coordinates (`1280×720`) and recalculated continuously as the carriage moves and viewports resize. Shots aimed below the horizontal plane through the gun firing origin are rejected with zero ammunition consumed.
- **Strict Single-Projectile Rule**: Every accepted normal firing action creates exactly one projectile with a unique shot ID and consumes one round of ammunition. One projectile can register at most one target hit.
- **360° Target Spawns with Lower-Origin Fairness**: Targets spawn from top, bottom, left, right, and diagonal directions. Lower-origin targets arc upward into the reachable upper firing region before becoming escapable threats.
- **Five Modes & 500 Data-Driven Levels**:
  - `Herbivores` (6 targets), `Carnivores` (6 targets), `Omnivores` (5 targets), `Fruits` (8 targets), `Vegetables` (8 targets)
  - 100 generated levels per mode (`500` total) loaded through one reusable level runner; generated levels remain labeled `pending-playtest` until manually playtested.
- **Five Progression Weapons**: Basic Rifle (Lv 1), Double Barrel (Lv 10, alternating barrels — strictly 1 projectile per shot), Rapid Shooter (Lv 25, hold-repeat fires separate 1-projectile events), Advanced Shooter (Lv 50), Elite Rifle (Lv 100).
- **Limited-Radius Grenade System**: Crowd-control resource capped at 5 grenades, strictly bounded explosion radius, anti-exploit guards, and separate scoring excluded from individual shooting accuracy.
- **Non-Lethal Arcade-Tag Presentation**: Provisional creative default using clean impact rings and floating score popups.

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

## Persistence & CrazyGames SDK v3 Integration

### Strictly Separated Persistence
- **Standalone Browser Environment**: Uses browser `localStorage` with primary save (`blinkfireshot_save_v1_primary`), last-known-good backup (`blinkfireshot_save_v1_backup`), checksum verification, schema migration (`v0` → `v1`), corruption recovery, and non-destructive error handling.
- **CrazyGames Environment**: Uses the **CrazyGames SDK v3 Data Module** (`blinkfireshot_save_v1`) as the sole authoritative store for both guest and logged-in players.
  - Classifies platform records explicitly into `EMPTY`, `VALID`, `CORRUPT`, `UNAVAILABLE`, and `ERROR`.
  - **Corrupt Save Protection**: A non-empty invalid platform record (`CORRUPT`) is preserved untouched, never overwritten automatically, and never replaced by stale LocalStorage data. Players can explicitly retry reading or initialize a fresh save in **Settings → Save Data**.
  - **One-Time Legacy Migration**: Runs only when the platform record is `EMPTY` and the one-time migration marker (`blinkfireshot_legacy_migrated_v1`) is absent; failed migrations never destroy legacy local data, and migration-marker write failures are logged in diagnostics and reported cleanly without losing the primary save.
  - **Honest Save-State Reporting & 1 MB Constraint**: Distinguishes local Data Module API acceptance (`SDK.data.setItem`) from asynchronous account cloud synchronization (which CrazyGames manages in the background without client-side cloud confirmation). Enforces the 1 MB per-game storage limit, debounces frequent settings slider edits, flushes immediately at level/weapon/reset checkpoints, and performs zero routine parallel `localStorage` writes.
  - **Submission Requirement**: **Progress Save** must be enabled in the CrazyGames Developer Portal submission settings for logged-in account synchronization via the Data Module.

### CrazyGames HTML5 SDK v3 Lifecycle & Audio Recovery
- Official script (`https://sdk.crazygames.com/crazygames-sdk-v3.js`) is loaded in `index.html` before application code. Zero external font CDNs or third-party scripts are loaded.
- `CrazyGamesAdapter` deduplicates concurrent/repeated `SDK.init()` calls, awaits initialization with a 10-second safety ceiling, ignores any late SDK resolution or rejection after timeout (zero state mutation, zero duplicate listeners, zero unhandled rejections), wraps startup in `game.loadingStart()` / `game.loadingStop()`, emits idempotent `game.gameplayStart()` / `game.gameplayStop()` on gameplay transitions (never on passive tab switching), enforces initial and dynamic `game.settings.muteAudio` over in-game unmute, and reads `user.systemInfo` (`desktop`, `mobile`, `tablet`).
- `AudioManager` supports direct user-gesture unlock (`pointerdown`/`touchstart`/`keydown`) and automatic recovery from `suspended` and iOS Safari `interrupted` `AudioContext` states.
- Zero custom fullscreen buttons, zero external ad networks, zero payment gateways, and zero paid services.

## Requirements & Build Commands

- **Node.js**: 20+ with canonical **`npm`** (`package-lock.json` is the sole lockfile)
- **Environment variables**: None required.

```bash
npm ci           # Clean deterministic install from package-lock.json
npm run dev      # Start local Vite dev server (http://localhost:3000)
npm run lint     # Run TypeScript type check (tsc --noEmit)
npm run test     # Run automated Vitest acceptance & regression suite (25 suites)
npm run build    # Generate production build in dist/ with relative asset paths (base: './')
npm run preview  # Serve and preview the production dist/ bundle locally
```

## Release & Submission Documentation
- `RELEASE_NOTES.md` — v1.0 PRC changes, build verification commands, known limitations, and operator checklist.
- `docs/CRAZYGAMES_SUBMISSION_METADATA.md` — CrazyGames Developer Portal metadata, controls, cover artwork dimensions, screenshot/video capture checklist, and legal/ownership status.
- `submission-assets/covers/` — Original landscape (`16:9`), portrait (`2:3`), and square (`1:1`) cover artwork masters (kept outside `dist/`).

## Provisional Decisions (Configurable Defaults)
- Target hit visuals default to non-lethal arcade-tag rings (`src/config/provisional-defaults.ts`).
- Weapon unlock thresholds (`1, 10, 25, 50, 100`) and shared global progression policy are configurable.
- Mid-level weapon switching is permitted only while Paused or Ready.
- All 500 generated level configs carry `testStatus: "pending-playtest"` until manual QA sign-off.
- Working title `BlinkFireShot` is provisional; trademark/domain clearance is outside code scope.
