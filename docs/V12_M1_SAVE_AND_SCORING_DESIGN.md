# BlinkFireShot v1.2 — M1 Save Migration & Scoring Isolation Design

**Milestone:** M1 — Architecture Freeze (Sections 6 & 7)  
**Save Schema Decision:** **`SAVE_SCHEMA_VERSION` Upgrade `2 → 3` IS REQUIRED** (because v1.2 introduces two new persisted structures: isolated survival/endless personal records and mobile motion-control settings).

---

## 1. Scoring & Progression Isolation Contract

### Frozen Campaign Scoring Formula (`ScoreManager`)
All four modes reuse `ScoreManager`'s exact base scoring math (`src/config/scoring-config.ts`):
- Base hit points: `25` per individual projectile hit
- Target value: `pointValue` on target destruction (`25%` rounded on non-fatal armor hit)
- Combo bonus: starts at streak `>= 3`, `+15` per step, capped at `+150` per hit; resets on shot miss
- Grenade scoring: `40` base per affected target (separate `grenadeScorePoints`); **strictly excluded** from `individualShotHits` and `accuracyPercent`
- Idempotency: `processedShotIds`, `processedEventIds`, and `processedGrenadeUseIds` prevent duplicate registration

### Strict Isolation Matrix (Campaign vs. Survival/Endless)

| Persisted / Progression Field | Campaign (`animal-kingdom` / `fruit-veggie-world`) | Survival Rush (`survival-rush`) | Endless Marathon (`endless-marathon`) |
|---|---|---|---|
| `save.modes['animal-kingdom']` / `save.modes['fruit-veggie-world']` | Updated on campaign level completion | **NEVER modified** | **NEVER modified** |
| `save.highestGlobalLevelCompleted` | Updated on campaign wins | **NEVER modified** | **NEVER modified** |
| `save.qualifyingLevels85` (Sharp Shooter → Advanced Blaster) | Updated only on unique campaign levels (`>= 85%`) | **NEVER modified** | **NEVER modified** |
| `save.qualifyingLevels90` (Master Marksman → Elite Blaster) | Updated only on unique campaign levels (`>= 90%`) | **NEVER modified** | **NEVER modified** |
| `save.survivalRecords.survivalRush` | **NEVER modified** | Updated via `ProgressionManager.applySurvivalResult()` | **NEVER modified** |
| `save.survivalRecords.endlessMarathon` | **NEVER modified** | **NEVER modified** | Updated via `ProgressionManager.applySurvivalResult()` |
| `save.lifetimeStats` | Updated (campaign totals) | Optional: keep campaign `lifetimeStats` untouched OR track `survivalRecords` completely independently — **Decision: Keep `survivalRecords` 100% separate so campaign stats & campaign achievements cannot be distorted by endless farming!** | **100% separate inside `save.survivalRecords`** |

> **Architectural Justification:** Keeping `survivalRecords` completely separate from `save.modes`, `save.qualifyingLevels85/90`, and campaign `save.lifetimeStats` guarantees that playing Survival Rush or Endless Marathon can **never** distort campaign statistics, accidentally trigger campaign achievements (like `perfect-round` or `world-conqueror`), or alter campaign progression.

---

## 2. Save Schema `v2 → v3` Assessment & Structure

### Why Schema v3 Is Necessary (Not Just a Version Bump)
Under Section 6 rules (*"Increment the schema version only when the persisted data structure requires it"*):
- `SaveDataV2` validates strictly against `isValidSaveDataV2()` with an FNV-1a checksum over the exact top-level schema.
- v1.2 requires persisting **two genuinely new data structures**:
  1. `survivalRecords`: Personal bests and run statistics for `survivalRush` and `endlessMarathon`.
  2. `settings.motionControls`: Control mode (`'touch' | 'motion'`), sensitivity, deadzone degrees, neutral tilt offset, and axis inversion preference.
- Therefore, incrementing `SAVE_SCHEMA_VERSION` from `2` → `3` with a deterministic, checksum-verified `v2 → v3` migration (alongside preserved `v0 → v3` and `v1 → v3` chains!) is cleanly required.

### Exact New Persisted Interfaces (`SaveDataV3`)

```ts
export interface SurvivalModeRecord {
  runsPlayed: number;
  completions: number;          // Rush 5:00 completions (0 for Marathon)
  bestScore: number;
  bestWave: number;
  bestTargetsDestroyed: number;
  bestAccuracy: number;         // Individual shooting accuracy (grenades excluded)
  bestStreak: number;
  longestDurationSec: number;
  totalScore: number;
  totalTargetsDestroyed: number;
  totalPlayTimeSec: number;
  lastPlayedAt?: string;
}

export interface MotionControlSettings {
  controlMode: 'touch' | 'motion'; // Default: 'touch' (safe universal default)
  sensitivity: number;             // 0.5 – 2.0 (default: 1.0)
  deadzoneDeg: number;             // 2 – 10 degrees (default: 4)
  neutralOffsetDeg: number;        // -35 – +35 degrees (default: 0)
  invertAxis: boolean;             // Default: false
}

export interface SaveDataV3 extends Omit<SaveDataV2, 'schemaVersion' | 'settings'> {
  schemaVersion: 3;
  survivalRecords: {
    survivalRush: SurvivalModeRecord;
    endlessMarathon: SurvivalModeRecord;
  };
  settings: PlayerSettings & {
    motionControls: MotionControlSettings;
  };
}
```

### Storage Size Budget Check (CrazyGames 1 MB Limit)
- Typical v1.1 `SaveDataV2` payload (500 completed levels): `~18–26 KB`
- Added v1.2 `survivalRecords` + `motionControls`: **`~0.45 KB`** (fixed size — does NOT grow with number of endless runs!)
- Total worst-case `SaveDataV3` payload: **`< 28 KB` (~2.7% of CrazyGames' `1,048,576`-byte limit)**.

---

## 3. Lossless Migration Chain (`v0 / v1 / v2 → v3`)

```
  [Raw Save JSON]
        │
        ├─ schemaVersion === 3 & isValidSaveDataV3() ─► Return as-is (idempotent no-op)
        │
        ├─ schemaVersion === 2 & isValidSaveDataV2() ─► migrateV2ToV3()
        │       • Preserves 100% of modes, levels, scores, weapons, achievements,
        │         qualifyingLevels85/90, lifetimeStats, and existing settings verbatim
        │       • Appends fresh empty survivalRecords + default motionControls ('touch')
        │       • Signs fresh FNV-1a checksum
        │
        ├─ schemaVersion === 1 & isValidLegacyV1()   ─► migrateV1ToV2() ─► migrateV2ToV3()
        │
        ├─ schemaVersion === 0                       ─► migrateV0ToV2() ─► migrateV2ToV3()
        │
        └─ Invalid / tampered / corrupt              ─► Return null (existing backup/CORRUPT lock protects data!)
```

### Failure & Safety Guarantees
- **Standalone LocalStorage:** Prior to overwriting `PRIMARY_SAVE_KEY` with upgraded `v3`, the previous valid `v2` (or `v1`) JSON is preserved in `BACKUP_SAVE_KEY`.
- **CrazyGames Data Module:** Valid `v1`/`v2` platform records upgrade cleanly in-place inside `SDK.data` without touching LocalStorage. If the upgrade write fails, the player continues in memory with migrated data and the previous platform record remains untouched. Corrupt records remain write-locked (`CORRUPT`).
- **Idempotency:** Running `migrateSaveData()` repeatedly on a `v3` save returns byte-identical data.

---

## 4. Client-Side Record Integrity Transparency (Zero-Cost Architecture)

Per Section 7:
- All personal bests (`survivalRecords`, campaign high scores) are stored client-side in LocalStorage (standalone) or CrazyGames Data Module (`SDK.data`) protected against accidental corruption and casual tampering by FNV-1a checksum verification.
- Client-side storage is **not** a server-verified competitive leaderboard and makes **no claim** of cryptographic anti-cheat. Adding tamper-proof global leaderboards would require server-side verification infrastructure outside the ₹0 recurring-cost mandate.
