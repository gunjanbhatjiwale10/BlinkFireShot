# BlinkFireShot — M0 Gameplay Regression Report

**Milestone:** M0 — Workstream E (Gameplay Regression)  
**Verification Date (UTC):** `2026-12-15`  
**Verification Sources:** Direct execution of M0 regression script via `npx tsx` (`6/6` targeted probes PASS) + clean-copy `npm test` (`37/37` Vitest tests PASS across `src/tests/acceptance.test.ts` and `src/tests/v11-consolidation.test.ts`).

---

## 1. Shooting Mechanics Verification

| Rule Verified | Executed Evidence | Status |
|---|---|---|
| One firing input produces exactly one projectile | M0 probe (`shotsFired=3`, `activeProj=3` across 3 inputs) + `BFS-007, BFS-008 & BFS-017` + `FINAL-WEAPONS-ALL-6` across all 6 weapons including Double Barrel (`alternatingBarrels: true`) | **PASS** |
| Multiple projectiles coexist after repeated firing | M0 probe fired 3 staggered shots spaced by cooldown (`260ms`) and verified `activeProj=3` simultaneously in flight | **PASS** |
| One projectile registers at most one target hit | `BFS-009 & BFS-010`: collision manager marks projectile consumed on first hit; duplicate hit callbacks cannot double-score | **PASS** |
| Below-plane firing (outside upper 180° arc) rejected | M0 probe aimed at `firingOriginY + 80` → `ammo=12/12`, `proj=0`; plus `BFS-003, BFS-004 & BFS-005` | **PASS** |
| Reload and ammunition behavior intact | `BFS-013 & BFS-014`: magazine exhaustion blocks firing (`empty-magazine`), reload restores magazine deterministically without exceeding total reserve | **PASS** |
| Horizontal bottom rail & 360° target spawns | `BFS-001 & BFS-002` (clamped rail Y & X bounds) + `BFS-011 & BFS-012` (all 8 spawn directions + lower-origin upward curve into reachable zone) | **PASS** |

---

## 2. Weapon Progression & Achievement Verification

| Rule Verified | Executed Evidence | Status |
|---|---|---|
| Four starter weapons available from Level 1 | `STARTING_WEAPON_IDS` = `['basic-blaster', 'double-barrel', 'rapid-shooter', 'precision-blaster']`; granted in `createFreshSaveData()` and immediately selectable in both worlds | **PASS** |
| Equal gameplay baseline across all 6 weapons | M0 probe & `validateConfigurations()` verified all `6` weapons match `EQUAL_WEAPON_GAMEPLAY_BASELINE` (`projectileSpeed=1050`, `fireIntervalMs=260`, `reloadDurationMs=1050`, `magazineCapacity=12`, `aimStability=0.98`, `allowHoldRepeat=false`) | **PASS** |
| Sharp Shooter unlocks Advanced Blaster | M0 probe + `v11-consolidation.test.ts`: unlocks `advanced-blaster` strictly at `25` unique completed levels with `>= 85%` individual shooting accuracy | **PASS** |
| Master Marksman unlocks Elite Blaster | M0 probe + `v11-consolidation.test.ts`: unlocks `elite-blaster` strictly at `100` unique completed levels with `>= 90%` individual shooting accuracy | **PASS** |
| Replay deduplication enforced | M0 probe replayed `animal-kingdom-001` `30` times at `95%` accuracy → `qualifyingLevels85.length === 1`, `advanced-blaster` remained locked | **PASS** |
| Weapon switching & persistence | `PRC-P1-5 & 8` verifies switch blocked during active `Playing`, permitted while `Paused`/`Ready`, and persisted across level transitions and saves | **PASS** |

---

## 3. Grenade System Verification

| Rule Verified | Executed Evidence | Status |
|---|---|---|
| Separate from the 6 weapons | Independent `GrenadeManager` & `GRENADE_CONFIG` (`src/data/grenades.ts`), never appears in `WEAPON_CATALOG` | **PASS** |
| Maximum inventory remains 5 | M0 probe `configureForLevel(99)` clamped inventory to `5` (`GRENADE_CONFIG.maximumInventory === 5`) + `FINAL-PROGRESSION-ACHIEVEMENTS-NO-DUP` | **PASS** |
| One activation consumes one grenade | M0 probe `deploy()` reduced inventory `5 → 4` | **PASS** |
| Blast radius & eligible-target isolation | `GRENADE_CONFIG.explosionRadius === 140`; `BFS-018..021 & BFS-027` confirms targets outside radius are unaffected and resistant targets honor `grenadeResistance` | **PASS** |
| Duplicate activation & duplicate scoring prevented | M0 probe confirmed immediate second `deploy()` blocked by cooldown (`dupBlocked=true`), duplicate `recordGrenadeUsed('g1')` returned `false`, and duplicate `recordGrenadeTargetAffected('g1', 't1')` returned `false` | **PASS** |
| Grenade kills excluded from shooting accuracy | M0 probe: `2` emitted shots, `1` individual hit, `2` grenade target hits → `accuracyPercent === 50%` (strictly `1/2`, unaffected by grenade kills) | **PASS** |

---

## 4. Scoring System Verification

| Rule Verified | Executed Evidence | Status |
|---|---|---|
| Base scoring formula preserved | `ScoreManager` awards `SCORING_CONFIG.baseHitPoints` (`25`) + target bonus (`pointValue` on destroy, `25%` on non-fatal hit) + combo bonus + accuracy & completion bonuses (`shotPts=45` for 20pt target kill) | **PASS** |
| Individual accuracy calculation intact | `Math.round((individualShotHits / shotsFired) * 1000) / 10`; strictly excludes grenade impacts | **PASS** |
| Combo & bonus rules preserved | Streak increments per unique shot hit, resets on miss (`recordShotMiss`), awards stepped combo bonus capped at `maxComboBonusPerHit` | **PASS** |
| Duplicate score registration prevented | `processedEventIds`, `processedShotIds`, and `processedGrenadeUseIds` sets rejected all duplicate shot and grenade scoring calls (`dupPts=0`) | **PASS** |

- **Verdict:** Workstream E **PASS**.
