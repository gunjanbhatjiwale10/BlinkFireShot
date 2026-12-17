# BlinkFireShot v1.2 — M1 Architecture Design (Frozen Baseline Blueprint)

**Milestone:** M1 — Architecture Freeze  
**Baseline Verified:** `v1.1.0` (`SAVE_SCHEMA_VERSION = 2`)  
**Target Release:** `v1.2.0` (`SAVE_SCHEMA_VERSION = 3`, 4 Gameplay Modes + Optional Mobile Motion Controls)  
**Infrastructure Cost:** **₹0** new recurring expenditure (100% client-side HTML5)

---

## 1. Verified Current Application Architecture (`v1.1.0` Code Map)

Every path below was verified directly against `find src -type f`:

| Subsystem | Authoritative Source Files | Responsibilities |
|---|---|---|
| Entry Point & App Shell | `src/main.tsx`, `src/App.tsx`, `src/index.css` | Mounts React 19 root; `App.tsx` subscribes to `gameStore` via `useSyncExternalStore` and layers `GameplayScreen`, `MainMenuScreen`, `OverlayModal`, and `UnlockNotificationOverlay` over a full-viewport (`h-dvh w-screen overflow-hidden`) shell |
| Central State Store | `src/state/game-store.ts` | Orchestrates `GameplayEngine`, `SaveManager`, `ProgressionManager`, `AudioManager`, `CrazyGamesAdapter`, `MobileInputState`, modal navigation, and debounced/checkpoint persistence |
| Phaser 4.3 Runtime | `src/game/phaser-bootstrap.ts`, `src/game/BlinkFireShotScene.ts`, `src/game/texture-generator.ts` | Full-viewport `Phaser.Scale.RESIZE` canvas, `ResizeObserver` viewport sync, 10 illustrated 2.5D chapter backdrops, 6 weapon silhouettes/muzzle/projectile visuals, procedural target textures, pointer/keyboard input bridge |
| Core Headless Engine | `src/systems/gameplay-engine.ts` | Deterministic simulation loop (`step(rawDtMs, input)` with `maxDeltaMs` clamp), state machine (`Loading`, `Ready`, `Playing`, `Paused`, `LevelComplete`, `LevelFailed`, `Results`, `ErrorRecovery`), HUD snapshot generator |
| Rail, Aim & Combat | `src/systems/gun-controller.ts`, `src/systems/aim-controller.ts`, `src/systems/weapon-manager.ts`, `src/systems/projectile-manager.ts`, `src/systems/collision-resolver.ts`, `src/systems/grenade-manager.ts` | Bounded bottom horizontal rail (`railY`, `[railMinX, railMaxX]`), world-coordinate upper-180° arc validation, 1-shot/input & equal-baseline 6-weapon rules, pooled projectiles, idempotent 1-hit/projectile `CollisionResolver`, capped-5 limited-radius `GrenadeManager` |
| Target Spawning | `src/systems/target-manager.ts` | Pooled `TargetEntity` array (`activeBuffer` reuse), 360° spawn directions, lower-origin upward curve fairness (`enteredReachableZone`), wave queue execution |
| Scoring & Progression | `src/systems/score-manager.ts`, `src/systems/progression-manager.ts`, `src/config/scoring-config.ts` | Idempotent event-based `ScoreManager` (grenade impacts excluded from individual shooting accuracy), `ProgressionManager` (campaign level unlock + Sharp Shooter & Master Marksman deduplication) |
| Data & Validation | `src/config/types.ts`, `src/config/provisional-defaults.ts`, `src/config/validator.ts`, `src/data/modes.ts`, `src/data/levels.ts`, `src/data/targets.ts`, `src/data/weapons.ts`, `src/data/achievements.ts`, `src/data/grenades.ts`, `src/data/level-migration-map.ts` | 2 campaign modes, 10 chapters, 500 levels, 33 targets (`17` animal, `16` fruit/veggie), 6 weapons, 10 achievements, grenade config, startup validator |
| Persistence & Platform | `src/persistence/save-schema.ts`, `src/persistence/migrations.ts`, `src/persistence/save-manager.ts`, `src/platform/crazygames-adapter.ts` | FNV-1a checksum validation, `v0`/`v1` → `v2` migration, strict Standalone vs CrazyGames Data Module separation, corrupt-save write lock, 1 MB cap, SDK v3 init/timeout/mute/lifecycle guards |
| Audio | `src/audio/audio-manager.ts` | Web Audio procedural SFX & loopable music, 6 weapon shot profiles, unlock fanfare, gesture unlock, iOS Safari `interrupted` state recovery, tracked timer disposal |

---

## 2. Four-Mode Architecture (Shared Engine, Isolated Mode Policies)

### Mode Taxonomy
To guarantee **zero breakage** to existing campaign code (`ModeId = 'animal-kingdom' | 'fruit-veggie-world'`), v1.2 introduces a clean two-layer type hierarchy in `src/config/types.ts`:

```ts
/** Existing frozen campaign mode identifiers (unchanged — 250 levels each, 500 total). */
export type CampaignModeId = 'animal-kingdom' | 'fruit-veggie-world';

/** New v1.2 endless/timed arcade mode identifiers. */
export type ArcadeModeId = 'survival-rush' | 'endless-marathon';

/** Unified four-mode identifier across menus, engine, HUD, and analytics-free UI. */
export type PlayModeId = CampaignModeId | ArcadeModeId;

/** Backwards-compatible alias preserving all existing v1.1 campaign references. */
export type ModeId = CampaignModeId;
```

### Shared Engine Boundaries (`GameplayEngine`)
All four modes execute inside the **single existing `GameplayEngine`** (`src/systems/gameplay-engine.ts`), preserving:
- `GunController` (fixed bottom rail, horizontal clamp, optional motion velocity/position steering)
- `AimController` (world-space upper-180° arc validation)
- `WeaponManager` (4 starter + 2 achievement-unlocked equal-baseline weapons; strictly 1 projectile per input)
- `ProjectileManager` (object pool, single-shot IDs)
- `CollisionResolver` (idempotent max 1 hit per projectile)
- `GrenadeManager` (separate from weapons, max inventory 5, blast radius `140px`, replenishment cadence)
- `ScoreManager` (exact frozen base hit, target bonus, combo bonus, grenade score, and accuracy exclusion formulas)

### Mode-Specific Isolation Layer (`SessionDirector` Strategy)
Only the **session lifecycle, wave feeding, supply replenishment, and end-condition evaluation** vary by mode. These are encapsulated cleanly behind a lightweight strategy interface:

```ts
export type SessionKind = 'campaign' | 'survival-rush' | 'endless-marathon';

export interface ActiveSessionConfig {
  kind: SessionKind;
  playModeId: PlayModeId;
  /** Present only when kind === 'campaign'. */
  level?: LevelDefinition;
  /** Present only when kind !== 'campaign'. */
  survivalConfig?: SurvivalModeConfig;
}
```

| Responsibility | Campaign Modes (Modes 1 & 2 — Frozen) | Survival Rush (Mode 3 — M2) | Endless Marathon (Mode 4 — M3) |
|---|---|---|---|
| Entry Loader | `engine.loadLevel(level)` *(unchanged signature)* | `engine.loadSurvivalSession('survival-rush')` | `engine.loadSurvivalSession('endless-marathon')` |
| Target Pool | Curated mode/chapter pool (`targets.ts`) | All 33 targets (`TARGET_CATALOG`) via `SurvivalWaveDirector` | All 33 targets (`TARGET_CATALOG`) via `SurvivalWaveDirector` |
| Wave Spawning | Finite `level.targetGroups` queue in `TargetManager.loadLevel()` | Continuous procedural wave streaming via `TargetManager.enqueueDynamicSpawn()` | Continuous procedural wave streaming via `TargetManager.enqueueDynamicSpawn()` |
| Ammo / Supply Policy | Finite `level.playerResources.ammoTotal` | Magazine reloads (`12` rounds) with automatic reserve replenishment (infinite reserve or supply wave refills — never unfair ammo lock during 5-min run; reloads still required!) | Magazine reloads (`12` rounds) with automatic reserve replenishment per wave milestone; grenades replenished via existing hit-streak threshold (`<= 5` cap) |
| End / Failure Rules | Existing `evaluateLevelEnd()` (100% untouched) | **Completion:** Survive full `300s` (`5:00`) timer. **Failure:** Escapes exceed `maxEscapes` (`15`) before `300s`. | **Unlimited duration** (no timer win). **Failure:** Escapes exceed `maxEscapes` (`12`) — classic arcade survival elimination. |
| Result Callback | `onLevelEnd(summary: LevelResultSummary)` *(unchanged)* | `onSurvivalEnd(summary: SurvivalResultSummary)` *(isolated)* | `onSurvivalEnd(summary: SurvivalResultSummary)` *(isolated)* |
| Persistence Target | `save.modes[campaignModeId]` + campaign achievements | `save.survivalRecords.survivalRush` *(isolated)* | `save.survivalRecords.endlessMarathon` *(isolated)* |
| Visual Environment | 10 biome chapters (`BlinkFireShotScene`) | Dedicated **Sunset Arena / Festival Rush** dynamic 2.5D backdrop cycling subtle lighting accents each minute | Dedicated **Starlight Coliseum / Twilight Marathon** dynamic 2.5D backdrop shifting palette across intensity tiers |

---

## 3. Input Pipeline Architecture (Desktop + Touch + Optional Mobile Motion)

To integrate M4 motion controls without touching aiming, firing, or grenade rules:

```
  [Keyboard A/D/Arrows] ──┐
  [Touch Left/Right Pads] ─┼─► Input Priority Arbiter (BlinkFireShotScene) ─► EngineStepInput.moveDirection
  [Touch Drag Rail] ───────┤                                                   │
  [MotionInputController] ─┘ (only when enabled + calibrated + active)         ▼
                                                                       GunController.moveHorizontal()
  [Pointer / Touch Aim] ────────────────────────────────────────────────► AimController (upper 180° arc)
  [Mouse Click / Touch FIRE] ───────────────────────────────────────────► WeaponManager (1 shot / input)
  [Key G / Touch Grenade] ──────────────────────────────────────────────► GrenadeManager (max 5, radius 140)
```

- **Strict Priority Rule:** Active keyboard input or explicit touch Left/Right button press ALWAYS overrides motion tilt on that frame so touch fallback is instant and conflict-free.
- **No Aim/Fire Coupling:** Motion sensors ONLY drive horizontal rail movement (`moveDirection ∈ [-1, 1]`). Barrel aiming, single-projectile firing, reload, and grenade controls remain completely independent.

---

## 4. Exact Source Files Planned to Change Across M2–M4

### M2 — Survival Rush
- **New:** `src/data/survival-modes.ts` (shared data-driven config for Survival Rush & Endless Marathon), `src/systems/survival-wave-director.ts` (continuous mixed-target wave director & difficulty ramp), `src/tests/v12-survival-rush.test.ts`
- **Modified:** `src/config/types.ts` (add `ArcadeModeId`, `PlayModeId`, `SurvivalModeConfig`, `SurvivalResultSummary`, extended `ActiveHudSnapshot` fields), `src/systems/target-manager.ts` (add `configureDynamicMode()` & `enqueueDynamicSpawn()` reusing existing pool with zero changes to `loadLevel()`), `src/systems/score-manager.ts` (add `finalizeSurvivalSession()` reusing existing frozen scoring math), `src/systems/gameplay-engine.ts` (add `loadSurvivalSession()` & survival end-condition branch while keeping `evaluateLevelEnd()` untouched), `src/state/game-store.ts` (add `launchSurvivalMode()`, `handleSurvivalEnd()`), `src/game/BlinkFireShotScene.ts` (Survival Rush 2.5D environment theme), `src/ui/screens/MainMenuScreen.tsx`, `src/ui/screens/ModeSelectScreen.tsx`, `src/ui/screens/GameplayScreen.tsx` (Survival HUD + Results modal), `src/ui/screens/StatisticsScreen.tsx`

### M3 — Endless Marathon
- **New:** `src/tests/v12-endless-marathon.test.ts`
- **Modified:** `src/data/survival-modes.ts` (enable Endless Marathon tier table & scaling), `src/systems/survival-wave-director.ts` (unbounded wave escalation + long-session memory hygiene), `src/systems/score-manager.ts` (bounded event-log ring/summary trim for multi-hour sessions while keeping idempotency), `src/game/BlinkFireShotScene.ts` (Endless Marathon 2.5D twilight coliseum theme + tier palette shifts), `src/ui/screens/MainMenuScreen.tsx`, `src/ui/screens/ModeSelectScreen.tsx`, `src/ui/screens/GameplayScreen.tsx`, `src/ui/screens/StatisticsScreen.tsx`

### M4 — Mobile Motion Controls
- **New:** `src/systems/motion-input-controller.ts` (orientation remapper, gravity-vector/Euler fusion, calibration, deadzone, low-pass filter, iOS permission gate, 1.5s iframe sensor heartbeat probe), `src/tests/v12-motion-controls.test.ts`
- **Modified:** `src/config/types.ts` (`MotionControlSettings`, `MotionCapabilityState`), `src/persistence/save-schema.ts` & `src/persistence/migrations.ts` (`SaveDataV3` defaults), `src/state/game-store.ts` (motion enable/calibrate/permission actions & capability state), `src/game/BlinkFireShotScene.ts` (bridge `MotionInputController` into `moveDirection` with touch/keyboard priority override), `src/ui/screens/SettingsScreen.tsx` (Control Mode selector: Touch vs Motion, Calibrate button, sensitivity & deadzone sliders, live tilt indicator, honest fallback notice), `src/ui/screens/GameplayScreen.tsx` (compact Pause quick-recenter button & always-available touch fallback toggle)
