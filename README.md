# BlinkFireShot v1.0

BlinkFireShot is a responsive 2D HTML5 precision arcade shooter built with **React 19**, **TypeScript**, **Phaser 4.3**, **Tailwind CSS v4**, and **Vite 8**, engineered for standalone browser play and **CrazyGames Basic Launch** evaluation.

## Core Gameplay Rules

- **Fixed Bottom Movement Rail**: The gun carriage moves strictly horizontally along a bounded rail at the bottom of the playfield (`railMinX`–`railMaxX`, fixed `railY`).
- **Independent Barrel & Upper 180° Firing Arc**: Aiming is calculated in logical world coordinates (`1280×720`) and recalculated continuously as the carriage moves and viewports resize. Shots aimed below the horizontal plane through the gun firing origin are rejected with zero ammunition consumed.
- **Strict Single-Projectile Rule**: Every accepted normal firing action creates exactly one projectile with a unique shot ID and consumes one round of ammunition. One projectile can register at most one target hit.
- **360° Target Spawns with Lower-Origin Fairness**: Targets spawn from top, bottom, left, right, and diagonal directions. Lower-origin targets arc upward into the reachable upper firing region before becoming escapable threats.
- **Five Modes & 500 Data-Driven Levels**:
  - `Herbivores` (6 targets), `Carnivores` (6 targets), `Omnivores` (5 targets), `Fruits` (8 targets), `Vegetables` (8 targets)
  - 100 generated levels per mode (`500` total) loaded through one reusable level runner; generated levels are labeled `pending-playtest` until manually playtested.
- **Five Progression Weapons**: Basic Rifle (Lv 1), Double Barrel (Lv 10, alternating barrels — still strictly 1 projectile per shot), Rapid Shooter (Lv 25, hold-repeat fires individual 1-projectile events), Advanced Shooter (Lv 50), Elite Rifle (Lv 100).
- **Limited-Radius Grenade System**: Crowd-control resource capped at 5 grenades, strictly bounded explosion radius, anti-exploit guards, and separate scoring excluded from individual shooting accuracy.
- **Non-Lethal Arcade-Tag Presentation**: Provisional creative default using clean impact rings and floating score popups (no gore or graphic violence).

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

## Architecture & Platform Integration

### Strictly Separated Persistence
- **Standalone Browser Environment**: Uses browser `localStorage` with primary save (`blinkfireshot_save_v1_primary`), last-known-good backup (`blinkfireshot_save_v1_backup`), checksum verification, schema migration (`v0` → `v1`), corruption recovery, and non-destructive error handling.
- **CrazyGames Environment**: Uses the **CrazyGames SDK v3 Data Module** (`blinkfireshot_save_v1`) as the sole authoritative save store for both guest and logged-in players.
  - Performs **no** routine parallel `localStorage` writes and **no** stale local reconciliation over an existing platform save.
  - Performs a controlled **one-time migration** from a valid legacy standalone save only when no platform save exists, confirming the platform write before reporting success.
  - On Data Module read/write failure, keeps gameplay active in session memory with a visible warning and never claims progress was saved.

### CrazyGames HTML5 SDK v3 Lifecycle
- Official script (`https://sdk.crazygames.com/crazygames-sdk-v3.js`) is loaded in `index.html` before application code.
- `CrazyGamesAdapter` awaits `SDK.init()`, wraps startup initialization with `game.loadingStart()` / `game.loadingStop()`, emits idempotent `game.gameplayStart()` / `game.gameplayStop()` on actual gameplay state transitions (never on passive window focus loss), respects initial and dynamic `game.settings.muteAudio` with strict priority over in-game unmute, and reads `user.systemInfo` (`desktop`, `mobile`, `tablet`) for device-specific controls.
- No custom fullscreen button, no third-party ad networks, no paid APIs, and no external monetization.

## Development & Build Commands

```bash
npm install      # Install dependencies
npm run dev      # Start local Vite dev server (http://localhost:3000)
npm run lint     # Run TypeScript type check (tsc --noEmit)
npm run test     # Run automated Vitest acceptance & regression suite
npm run build    # Generate production build in dist/ with relative asset paths (base: './')
npm run preview  # Preview the production dist/ bundle locally
```

## Provisional Decisions (Configurable Defaults)
- Target hit visuals default to non-lethal arcade-tag rings (`src/config/provisional-defaults.ts`).
- Weapon unlock thresholds (`1, 10, 25, 50, 100`) and shared global progression policy are configurable.
- Mid-level weapon switching is permitted only while Paused or Ready.
- All 500 generated level configs carry `testStatus: "pending-playtest"` until manual QA sign-off.
- Working title `BlinkFireShot` is provisional; trademark/domain clearance is outside code scope.
