# BlinkFireShot v1.2 — M3 Exit Report (Endless Marathon)

**Milestone:** M3 — Endless Marathon (Unlimited-Duration Mixed-Target Mode)  
**Status:** PASS — Holding at M3 Exit awaiting M4 approval  
**Version Baseline Preserved:** `APP_VERSION = '1.1.0'`, `CONFIG_VERSION = '1.1.0'`, `SAVE_SCHEMA_VERSION = 2` (schema v3 remains reserved for M6; `1.2.0` tag bump reserved for M7)  
**Scope Held:** Easy/Normal/Hard Difficulty & Target Visibility/Speed Balancing (M4), Mobile Motion Controls (M5), Save Schema v3 Migration (M6), and Release Candidate Packaging (M7) were **not** started in this milestone.

---

## 1. Delivered Scope

- **Configuration & Startup Validation:**
  - `src/data/survival-modes.ts`: Enabled `ENDLESS_MARATHON_CONFIG` (`durationLimitSec: null`, `maxEscapes: 12`, `waveIntervalSec: 45`, `startingGrenades: 3` capped at `5`, `infiniteReserveAmmo: true`, `completionBonusPoints: 0`, accent `#8B5CF6`) and registered `'endless-marathon'` alongside `'survival-rush'` in `ACTIVE_SURVIVAL_MODES` & `SURVIVAL_MODE_MAP`.
  - `src/config/validator.ts`: Enforced startup validation invariants for `ENDLESS_MARATHON_CONFIG`.
- **Dual-Trigger Wave Director & Capped Fairness Scaling:**
  - `src/systems/survival-wave-director.ts`: Added `getEndlessTierForWave()` and dual-trigger wave scaling (`Math.max(Math.floor(elapsedSec / 45) + 1, Math.floor((targetsDestroyed ?? 0) / 20) + 1)`). Unlocks lower-origin 360-degree spawns from Wave 2 onward (`includeLowerEntries`), scales `maxTargetHp` (`1 -> 2 -> 3`) and `heavyTargetWeight` (`0 -> 0.25`), and enforces fairness ceilings (`maxConcurrent <= 9`, `spawnIntervalMs >= 560`, `speedMultiplier <= 1.42`).
  - `src/systems/gameplay-engine.ts`: Passes cumulative `targetsDestroyed` into `survivalDirector.update()`.
- **Bounded `O(1)` Long-Session Memory Safeguards:**
  - `src/systems/collision-resolver.ts`: Added FIFO `O(1)` pruning (`MAX_TRACKED_COLLISION_SHOTS = 1024`, `PRUNED_COLLISION_SHOTS = 512`) + `getTrackedShotIdCount()`.
  - `src/systems/score-manager.ts`: Added FIFO `O(1)` pruning (`MAX_TRACKED_IDS = 1024`, `PRUNED_RETAINED_IDS = 512`, `MAX_RETAINED_SCORE_EVENTS = 200`) across `processedEventIds`, `processedShotIds`, `processedGrenadeUseIds`, and retained `ScoreEvent` log while keeping all cumulative shot, hit, miss, escape, and score counters exact; added `getTrackedMemoryCounts()`.
  - `src/systems/target-manager.ts` & `src/systems/projectile-manager.ts`: Added read-only `getPoolSize()` accessors for pool verification.
- **2.5D Twilight Coliseum Backdrop, Launcher, HUD, Results & Isolated Records:**
  - `src/game/BlinkFireShotScene.ts`: Added animated **Twilight Coliseum** 2.5D backdrop across 6 intensity tiers (`drawEndlessMarathonBackdrop`), coliseum arches, torch braziers, upper 180-degree firing plane dashed marker, `#8B5CF6` metallic turret rail, and violet `#C4B5FD` `WAVE N` milestone callout.
  - `src/ui/components/WeaponArtwork.tsx`: Added `'endless-marathon'` twilight coliseum illustration to `ModeBannerArtwork`.
  - `src/ui/screens/MainMenuScreen.tsx` & `src/ui/screens/ModeSelectScreen.tsx`: Exposed **Endless Marathon** alongside **Survival Rush** below the 2 primary campaign world cards with personal best display, format metrics (`Unlimited · 45s/20 Kills`, `Max 12 Escapes`), and `Play Endless Marathon` CTA.
  - `src/ui/screens/GameplayScreen.tsx`: Added upward elapsed clock (`formatElapsedClock`: `MM:SS` and `HH:MM:SS` at `>= 3600s`), uncapped `Wave {N}`, `Esc {N}/12`, isolated `endlessMarathon.bestScore` personal-best lookup, dedicated `Endless Marathon Briefing`, and `Endless Marathon Ended` results summary (`"13 targets escaped past the boundary."` + dynamic `Play Again`).
  - `src/ui/screens/StatisticsScreen.tsx`: Added the **Endless Marathon** row cleanly into **Survival & Arcade Records**.

---

## 2. Verification Summary (Strict Evidence-Tier Separation)

### Tier 1 & Tier 2: Build & Automated Tests
- `npm run lint` (`tsc --noEmit`): **PASS** (`0` errors).
- `npm test` (`vitest run`): **PASS** — **47 / 47 tests passed** across 4 test files:
  - `src/tests/acceptance.test.ts`: **32 / 32 passed** (all RC1 campaign, weapon, grenade, persistence, SDK, and compliance checks preserved).
  - `src/tests/v11-consolidation.test.ts`: **5 / 5 passed**.
  - `src/tests/v12-survival-rush.test.ts`: **5 / 5 passed** (made `M2-ENG-01` grenade target fixture deterministic).
  - `src/tests/v12-endless-marathon.test.ts`: **5 / 5 passed**, covering config validation, 45s/20-kill dual-trigger escalation & Wave 50 fairness ceilings, null `timeRemainingSec` + upward `elapsedSec` + `> 12` escape termination, isolated `survivalRecords.endlessMarathon` & CrazyGames Data Module round-trip (`0` LocalStorage writes), and `M3-STRESS-01` (simulated `30`-minute / `1,800,000 ms` session across `36,000` ticks @ `50 ms`, confirming `targets.getPoolSize() === 24`, `projectiles.getPoolSize() <= 48`, all `Set` sizes `<= 1,024`, `events.length <= 200`, and exact shot accounting).
- `npm run build` (`vite build`): **PASS** (`dist/assets/index-*.js` compiled cleanly).

### Tier 3: Standalone Headless Chromium Verification (`vite preview`)
- **Desktop (`1366×768`), Tablet (`1024×768`), Mobile Portrait (`390×844`)**: Verified all 4 mode cards render on Main Menu with zero outer scroll (`scrollWidth === innerWidth`, `scrollHeight === innerHeight`).
- **Endless Marathon E2E**: Verified **Worlds** -> **Endless Marathon Briefing** (`Max 12 Escapes`, `Unlimited (45s / 20 Tags)`) -> `Wave 1` uncapped HUD -> `Esc 0/12` -> `MM:SS` upward clock -> firing drops magazine to `11/12 (∞)` -> reload returns `12/12 (∞)` -> Pause overlay -> Menu -> **Scores** (`Endless Marathon` row in `Survival & Arcade Records`).
- **Non-Regression**: Verified **Survival Rush** (`Wave 1/10`, `Esc 0/15`) and **Animal Kingdom Level 1** (`L1`) launch cleanly with **0 console errors** and **0 page errors**.

### Tiers Not Yet Executed (External / Reserved for M7)
- **CrazyGames Developer Portal Preview**: Not executed in this milestone (pending full v1.2 RC in M7).
- **Physical iOS / Android Hardware**: Not executed in this milestone (required in M5/M7).

---

## 3. Next Milestone Gate

M3 exit criteria are satisfied. **Holding at M3 Exit** awaiting approval to start **M4 (Easy / Normal / Hard Difficulty Settings, Target Visibility Silhouette + HP Bar, & Speed Balancing)**.
