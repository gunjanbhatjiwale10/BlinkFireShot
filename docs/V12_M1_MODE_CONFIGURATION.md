# BlinkFireShot v1.2 — M1 Mode Configuration Specification

**Milestone:** M1 — Architecture Freeze  
**Scope:** Data-driven configuration specifications for all four modes (Modes 1–2 frozen; Modes 3–4 defined prior to M2/M3 implementation).

---

## 1. Frozen Campaign Modes (Modes 1 & 2 — Zero Changes)

| Mode | Mode ID | Chapters | Levels | Target Pool | Engine Path | Status |
|---|---|---:|---:|---|---|---|
| **Mode 1: Animal Kingdom** | `animal-kingdom` | `5` (50 each) | `250` | 17 wildlife targets (`6` herbivores, `6` carnivores, `5` omnivores) | `engine.loadLevel(level)` | **FROZEN (v1.1)** |
| **Mode 2: Fruit & Veggie World** | `fruit-veggie-world` | `5` (50 each) | `250` | 16 harvest targets (`8` fruits, `8` vegetables) | `engine.loadLevel(level)` | **FROZEN (v1.1)** |

Campaign target stats, level definitions (`src/data/levels.ts`), difficulty bands, weapons, grenades, achievements, and scoring remain completely untouched.

---

## 2. Mode 3 — Survival Rush Configuration Specification (`survival-rush`)

### Core Parameters
- **Session Kind:** `'survival-rush'`
- **Duration:** Exactly **`300` seconds (5:00)** countdown timer (`durationLimitSec: 300`).
- **Target Pool:** Full mixed pool of all **33 approved targets** (`17` Animal Kingdom + `16` Fruit & Veggie World from `TARGET_CATALOG`).
- **Weapons & Grenades:** Player enters with their currently equipped unlocked weapon (any of the 6 equal-baseline weapons; switching allowed while Paused/Ready). Starting grenades = `3` (capped strictly at `5`; replenished via existing hit-streak rule `replenishmentHitThreshold = 12`).
- **Ammunition Policy:** Standard `12`-round magazine and `1,050 ms` reload cadence preserved identically to campaign; reserve ammo is replenished automatically (`infiniteReserve: true` or auto-top-up at magazine reload) so tactical reloads remain meaningful without creating unwinnable dry-out over a 5-minute timed session.
- **Escape Limit (Failure Condition):** `maxEscapes: 15`. If `targetsEscaped > 15` before `300s` elapse, session ends immediately as **Survival Failed (`failureReason: 'escapes'`)**.
- **Completion Condition:** Surviving until `elapsedSec >= 300` with `targetsEscaped <= 15` ends the session cleanly as **Survival Completed (`completed: true`)** and awards a **Rush Completion Bonus (`+500` pts)** inside the isolated survival summary.

### 5-Minute Wave & Difficulty Curve (Data-Driven Tiers)
| Minute / Wave Phase | Elapsed Window | Max Concurrent Targets | Spawn Interval (ms) | Speed Multiplier | Eligible Target HP Tiers | Directions Allowed |
|---|---|---:|---:|---:|---|---|
| **Phase 1 — Warmup Rush** | `0:00 – 0:59` (Waves 1–2) | `4` | `1,150 ms` | `0.95×` | 1-HP mixed animals/fruits/veggies | Upper & sides (`5` dirs) |
| **Phase 2 — Crosswind Surge** | `1:00 – 1:59` (Waves 3–4) | `5` | `980 ms` | `1.05×` | 1-HP + 2-HP mixed targets | All `8` directions (incl. lower upward curves) |
| **Phase 3 — Mixed Stampede** | `2:00 – 2:59` (Waves 5–6) | `6` | `860 ms` | `1.14×` | 1-HP, 2-HP, occasional 3-HP heavy | All `8` directions |
| **Phase 4 — Overdrive** | `3:00 – 3:59` (Waves 7–8) | `7` | `760 ms` | `1.22×` | Full 33-target catalog | All `8` directions |
| **Phase 5 — Final Minute Frenzy** | `4:00 – 5:00` (Waves 9–10) | `8` | `680 ms` | `1.30×` | Full 33-target catalog (armored mix) | All `8` directions |

- **Performance-Responsive Micro-Pacing:** If player accuracy exceeds `85%` AND combo `>= 8`, spawn interval tightens smoothly by up to `-8%` (clamped at `>= 620 ms`) to reward skilled play with higher score density without creating impossible overwhelm.
- **Wave Transitions:** Every `30s` increments `waveNumber` (`1..10`) and emits a lightweight non-blocking HUD callout (`Wave N`) + subtle audio chime.
- **HUD Presentation:** Top bar displays `Survival Rush · Wave N`, prominent `MM:SS` countdown timer (amber pulse under `0:30`), `Escapes X/15`, live `Score`, `Combo`, `Best` (Survival Rush personal best), `Ammo 12/∞`, `Grenades X/5`, Pause & Menu.
- **End-of-Run Options:** Dedicated **Survival Results** overlay displaying Completion/Elimination banner, Final Score (with `NEW BEST!` badge), Survival Time, Waves Cleared, Targets Tagged, Individual Accuracy (grenades excluded), Best Streak, plus one-click **Play Again (Restart)** and **Main Menu** actions.

---

## 3. Mode 4 — Endless Marathon Configuration Specification (`endless-marathon`)

### Core Parameters
- **Session Kind:** `'endless-marathon'`
- **Duration:** **Unlimited** (`durationLimitSec: null`). Elapsed clock counts upward (`MM:SS`, then `HH:MM:SS` past 60 minutes).
- **Target Pool:** All **33 approved targets** across animals, fruits, and vegetables.
- **Weapons & Grenades:** Player's equipped unlocked weapon; standard `12`-round magazine & `1,050 ms` reload preserved with automatic reserve replenishment; starting grenades = `3`, strict cap `5`, replenished via existing `12`-hit streak threshold.
- **Failure Condition:** Explicit arcade survival elimination: **`targetsEscaped > 12`** (`maxEscapes: 12`). When the 13th target escapes, the session terminates cleanly (`completed: false`, `failureReason: 'escapes'`), finalizes personal records (every Marathon run that beats a personal best updates `endlessMarathon` records cleanly!), and presents the Marathon Results modal.

### Progressive Endless Scaling Formula (Bounded & Fair for Equal-Baseline Weapons)
Every `45` seconds (or `20` destroyed targets, whichever comes first) advances `waveNumber` (`1, 2, 3, ...`):

| Parameter | Wave 1 Baseline | Scaling Formula per Wave (`w >= 1`) | Hard Ceiling (Fairness Cap) |
|---|---:|---|---|
| `maxConcurrentTargets` | `4` | `Math.min(9, 4 + Math.floor((w - 1) / 2))` | **`9`** (never exceeds pool capacity or equal-weapon fire budget) |
| `spawnIntervalMs` | `1,150 ms` | `Math.max(560, Math.round(1150 * Math.pow(0.945, w - 1)))` | **`560 ms`** floor |
| `speedMultiplier` | `0.95×` | `Math.min(1.42, Number((0.95 + (w - 1) * 0.045).toFixed(2)))` | **`1.42×`** cap |
| Heavy Target Weight (`3-HP`) | `0%` (W1–W2) | Linear ramp `5% → 25%` from Wave 3 to Wave 12 | **`25%`** cap |
| Lower-Origin 360° Spawns | Disabled on Wave 1 | Enabled from Wave 2 onward (`all 8 directions`) | All `8` directions |

### Long-Session Performance & Memory Safeguards (Mandatory for M3)
To guarantee zero memory leaks or frame-rate degradation over 30–60+ minute sessions:
1. **Fixed Object Pools:** `TargetManager` (`poolSize = 24`) and `ProjectileManager` (`poolSize = 48`) recycle entities in place; zero per-frame object allocations in hot loops.
2. **Bounded Idempotency Sets (`ScoreManager` & `CollisionResolver`):** In campaign levels (< 3 minutes), `processedShotIds` and `processedEventIds` stay tiny (`< 500` entries). For unlimited Marathon sessions, `ScoreManager` and `CollisionResolver` will enforce a bounded FIFO pruning window (e.g., retain the most recent `512` IDs once a set exceeds `1,024` entries, and retain only the last `200` `ScoreEvent` log entries while keeping aggregate counters exact), guaranteeing `O(1)` memory over multi-hour runs while preserving duplicate-callback immunity for all live projectiles/targets.
3. **Phaser FX Pool / Cap:** `BlinkFireShotScene` caps simultaneous floating score popups / impact rings (`<= 24` active tweens) and destroys completed particles deterministically.
4. **Delta-Time & Pause Safety:** Existing `maxDeltaMs` clamping (`50 ms`) and `Paused` freeze ensure tab switches or long pauses never spawn burst target waves.

---

## 4. Proposed TypeScript Mode Configuration Interface (`src/data/survival-modes.ts`)

```ts
export interface SurvivalDifficultyTier {
  waveStart: number;
  elapsedStartSec: number;
  label: string;
  maxConcurrent: number;
  spawnIntervalMs: number;
  speedMultiplier: number;
  includeLowerEntries: boolean;
  maxTargetHp: 1 | 2 | 3;
  heavyTargetWeight: number;
}

export interface SurvivalModeConfig {
  modeId: ArcadeModeId;
  displayName: string;
  subtitle: string;
  description: string;
  durationLimitSec: number | null; // 300 for Survival Rush, null for Endless Marathon
  maxEscapes: number;              // 15 for Survival Rush, 12 for Endless Marathon
  startingGrenades: number;        // 3 (clamped <= 5)
  infiniteReserveAmmo: boolean;    // true (magazine reload of 12 rounds still enforced)
  completionBonusPoints: number;   // 500 for Survival Rush, 0 for Endless Marathon
  waveIntervalSec: number;         // 30 for Survival Rush, 45 for Endless Marathon
  backdropTheme: 'survival-rush-sunset' | 'endless-marathon-coliseum';
  accentColor: string;
  tiers: SurvivalDifficultyTier[];
}
```
