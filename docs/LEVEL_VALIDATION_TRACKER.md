# BlinkFireShot v1.0 — 500-Level Validation Tracker

**Project**: BlinkFireShot  
**Release**: `v1.0.0`  
**Total Levels**: `500` (`5` modes × `100` deterministic data-driven levels via `src/data/levels.ts`)  
**Configuration Version**: `1.0.0` (`balanceMetadata.testStatus = 'pending-playtest'`)  
**Audit Date (UTC)**: `2026-12-13T18:11:09Z`

> **Strict Classification Notice**: Automated schema, spawn-fairness, ammo-budget, and engine-load validation has passed for **all 500 levels**. However, **human gameplay testing has NOT yet been performed on any of the 500 levels**. Every level is therefore honestly classified below as **`Structurally validated` / `Not played`**—never "Balance approved" or "Playtested".

---

## 1. Classification Legend

| Status | Meaning |
|---|---|
| `Structurally validated` | Verified automatically by `validateAllConfigurations()` and Vitest acceptance suite (`BFS-011`, `BFS-012`, `BFS-022`–`BFS-025`): valid IDs, valid mode targets, `requiredHits <= totalSpawns - 2`, positive `ammoTotal` (`>= 1.9x` total target HP + 14 buffer), bounded concurrency (`<= 8`), reachable lower-origin arc routing, and valid reward/time bounds. |
| `Not played` | Not yet manually played by a human QA tester in a real browser. |
| `Playtested` | Manually played end-to-end by QA in a real browser (pass/fail recorded). |
| `Needs tuning` | Human QA identified pacing, ammo, escape-margin, or speed issues requiring data adjustment in `src/data/levels.ts`. |
| `Balance approved` | Playtested and signed off by QA and Product Owner. |

---

## 2. Whole-Campaign Summary (All 500 Levels)

| Mode | Mode ID | Target Catalogue Count | Levels | Structurally Validated | Not Played | Playtested | Needs Tuning | Balance Approved |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| **Herbivores** | `herbivores` | 6 (`deer`, `elephant`, `giraffe`, `zebra`, `rabbit`, `buffalo`) | 1–100 | **100** | **100** | 0 | 0 | 0 |
| **Carnivores** | `carnivores` | 6 (`lion`, `tiger`, `wolf`, `fox`, `crocodile`, `eagle`) | 1–100 | **100** | **100** | 0 | 0 | 0 |
| **Omnivores** | `omnivores` | 5 (`bear`, `monkey`, `raccoon`, `wild-boar`, `crow`) | 1–100 | **100** | **100** | 0 | 0 | 0 |
| **Fruits** | `fruits` | 8 (`apple`, `banana`, `orange`, `watermelon`, `pineapple`, `strawberry`, `grapes`, `mango`) | 1–100 | **100** | **100** | 0 | 0 | 0 |
| **Vegetables** | `vegetables` | 8 (`carrot`, `broccoli`, `tomato`, `cucumber`, `capsicum`, `corn`, `eggplant`, `potato`) | 1–100 | **100** | **100** | 0 | 0 | 0 |
| **TOTAL** | **5 Modes** | **33 Unique Targets** | **500** | **500** | **500** | **0** | **0** | **0** |

---

## 3. Difficulty Band Overview (Applies Across All 5 Modes)

| Band | Levels | Label | Design Intent | Spawn Directions | Max Concurrent | Structural Status | Playtest Status |
|---:|---|---|---|---|---:|---|---|
| 1 | `1–10` | Fundamentals | Teach movement, aiming, firing, reload, basic targets | L1–3: `top/left/right`; L4–10: +`top-left/top-right` | `2–3` | Structurally validated | **Not played** |
| 2 | `11–25` | Variety | Introduce directional movement & target variety | `top/left/right/top-left/top-right` | `3` | Structurally validated | **Not played** |
| 3 | `26–40` | Velocity | Increase speed & timing; introduce lower-diagonal arcs | +`bottom-left/bottom-right` | `4` | Structurally validated | **Not played** |
| 4 | `41–50` | Multi-Vector | Full 360° approach including direct lower-arc entries | All 8 directions (`top`..`bottom-right`) | `5` | Structurally validated | **Not played** |
| 5 | `51–70` | Density | Higher density & trajectory complexity within fair bounds | All 8 directions | `6` | Structurally validated | **Not played** |
| 6 | `71–85` | Tactical | Advanced combinations & ammo/grenade resource management | All 8 directions | `7` | Structurally validated | **Not played** |
| 7 | `86–99` | Gauntlet | High-pressure waves with readable telegraphs | All 8 directions | `8` | Structurally validated | **Not played** |
| 8 | `100` | Mastery 100 | Final challenge & proposed Elite Rifle unlock milestone | All 8 directions | `8` | Structurally validated | **Not played** |

---

## 4. Priority Human Playtest Queue (Required Sample Before Balance Sign-Off)

Prioritized QA validation covers **27 priority levels per mode (`135` priority levels total across 5 modes)**:
- **First 10 levels** (`L1–L10`) — onboarding curve & Basic Rifle / Double Barrel transition.
- **All weapon unlock milestones** (`L1` Basic Rifle, `L10` Double Barrel, `L25` Rapid Shooter, `L50` Advanced Shooter, `L100` Elite Rifle).
- **All difficulty band transitions** (`L11`, `L26`, `L41`, `L51`, `L71`, `L86`, `L100`).
- **Final 10 levels** (`L91–L100`) — peak concurrency (`8`), late-game speed multiplier (`1.479x–1.540x`), and fairness under pressure.

### Priority Levels Table (Replicated Identically Across All 5 Modes: `herbivores`, `carnivores`, `omnivores`, `fruits`, `vegetables`)

| Level # | Priority Tag | Band | Total Spawns | Req. Hits | Max Escapes | Max Conc. | Base Interval (ms) | Speed Mult | Start Grenades | Structural Status | Herbivores | Carnivores | Omnivores | Fruits | Vegetables |
|---:|---|---|---:|---:|---:|---:|---:|---:|---:|---|---|---|---|---|---|
| **1** | First 10 / Weapon Unlock (`Basic Rifle`) | 1 — Fundamentals | 10 | 6 | 5 | 2 | 1739 | `0.867` | 2 | Structurally validated | Not played | Not played | Not played | Not played | Not played |
| **2** | First 10 | 1 — Fundamentals | 10 | 7 | 5 | 2 | 1727 | `0.874` | 2 | Structurally validated | Not played | Not played | Not played | Not played | Not played |
| **3** | First 10 | 1 — Fundamentals | 11 | 7 | 5 | 2 | 1716 | `0.880` | 2 | Structurally validated | Not played | Not played | Not played | Not played | Not played |
| **4** | First 10 (Diagonals intro) | 1 — Fundamentals | 11 | 7 | 5 | 2 | 1704 | `0.887` | 2 | Structurally validated | Not played | Not played | Not played | Not played | Not played |
| **5** | First 10 (Conc. +1, Grenade reward) | 1 — Fundamentals | 11 | 7 | 5 | 3 | 1693 | `0.894` | 2 | Structurally validated | Not played | Not played | Not played | Not played | Not played |
| **6** | First 10 | 1 — Fundamentals | 12 | 8 | 5 | 3 | 1681 | `0.901` | 2 | Structurally validated | Not played | Not played | Not played | Not played | Not played |
| **7** | First 10 | 1 — Fundamentals | 12 | 8 | 5 | 3 | 1670 | `0.908` | 2 | Structurally validated | Not played | Not played | Not played | Not played | Not played |
| **8** | First 10 | 1 — Fundamentals | 12 | 8 | 5 | 3 | 1658 | `0.914` | 2 | Structurally validated | Not played | Not played | Not played | Not played | Not played |
| **9** | First 10 | 1 — Fundamentals | 13 | 8 | 5 | 3 | 1647 | `0.921` | 2 | Structurally validated | Not played | Not played | Not played | Not played | Not played |
| **10** | First 10 / Weapon Unlock (`Double Barrel`) | 1 — Fundamentals | 13 | 8 | 5 | 3 | 1635 | `0.928` | 2 | Structurally validated | Not played | Not played | Not played | Not played | Not played |
| **11** | Band Transition (`Band 2`) | 2 — Variety | 13 | 8 | 5 | 3 | 1624 | `0.935` | 2 | Structurally validated | Not played | Not played | Not played | Not played | Not played |
| **25** | Weapon Unlock (`Rapid Shooter`) | 2 — Variety | 19 | 12 | 7 | 3 | 1463 | `1.030` | 2 | Structurally validated | Not played | Not played | Not played | Not played | Not played |
| **26** | Band Transition (`Band 3` — Lower-diag intro) | 3 — Velocity | 19 | 14 | 5 | 4 | 1451 | `1.037` | 2 | Structurally validated | Not played | Not played | Not played | Not played | Not played |
| **41** | Band Transition (`Band 4` — Full 360° intro) | 4 — Multi-Vector | 24 | 17 | 7 | 5 | 1279 | `1.139` | 2 | Structurally validated | Not played | Not played | Not played | Not played | Not played |
| **50** | Weapon Unlock (`Advanced Shooter`) / Achievement | 4 — Multi-Vector | 28 | 20 | 8 | 5 | 1175 | `1.200` | 2 | Structurally validated | Not played | Not played | Not played | Not played | Not played |
| **51** | Band Transition (`Band 5` — 3 Start Grenades) | 5 — Density | 28 | 20 | 8 | 6 | 1164 | `1.207` | 3 | Structurally validated | Not played | Not played | Not played | Not played | Not played |
| **71** | Band Transition (`Band 6`) | 6 — Tactical | 35 | 27 | 8 | 7 | 934 | `1.343` | 3 | Structurally validated | Not played | Not played | Not played | Not played | Not played |
| **86** | Band Transition (`Band 7` — Max Conc. 8) | 7 — Gauntlet | 40 | 31 | 9 | 8 | 761 | `1.445` | 3 | Structurally validated | Not played | Not played | Not played | Not played | Not played |
| **91** | Final 10 | 7 — Gauntlet | 42 | 33 | 9 | 8 | 704 | `1.479` | 3 | Structurally validated | Not played | Not played | Not played | Not played | Not played |
| **92** | Final 10 | 7 — Gauntlet | 43 | 34 | 9 | 8 | 692 | `1.486` | 3 | Structurally validated | Not played | Not played | Not played | Not played | Not played |
| **93** | Final 10 | 7 — Gauntlet | 43 | 34 | 9 | 8 | 681 | `1.492` | 3 | Structurally validated | Not played | Not played | Not played | Not played | Not played |
| **94** | Final 10 | 7 — Gauntlet | 43 | 34 | 9 | 8 | 669 | `1.499` | 3 | Structurally validated | Not played | Not played | Not played | Not played | Not played |
| **95** | Final 10 (Grenade reward) | 7 — Gauntlet | 44 | 34 | 10 | 8 | 658 | `1.506` | 3 | Structurally validated | Not played | Not played | Not played | Not played | Not played |
| **96** | Final 10 | 7 — Gauntlet | 44 | 34 | 10 | 8 | 646 | `1.513` | 3 | Structurally validated | Not played | Not played | Not played | Not played | Not played |
| **97** | Final 10 | 7 — Gauntlet | 44 | 34 | 10 | 8 | 635 | `1.520` | 3 | Structurally validated | Not played | Not played | Not played | Not played | Not played |
| **98** | Final 10 | 7 — Gauntlet | 45 | 35 | 10 | 8 | 623 | `1.526` | 3 | Structurally validated | Not played | Not played | Not played | Not played | Not played |
| **99** | Final 10 | 7 — Gauntlet | 45 | 35 | 10 | 8 | 612 | `1.533` | 3 | Structurally validated | Not played | Not played | Not played | Not played | Not played |
| **100** | Final 10 / Band 8 / Weapon Unlock (`Elite Rifle`) | 8 — Mastery 100 | 46 | 36 | 10 | 8 | 600 | `1.540` | 3 | Structurally validated | Not played | Not played | Not played | Not played | Not played |

---

## 5. Remaining Mid-Campaign Levels (365 Levels Across 5 Modes)

All non-milestone intermediate levels (`L12–L24`, `L27–L40`, `L42–L49`, `L52–L70`, `L72–L85`, `L87–L90` across all 5 modes) are generated by the same deterministic `buildLevelDefinition()` pipeline in `src/data/levels.ts`, carry `balanceMetadata.testStatus = 'pending-playtest'`, and are currently classified as:

- **Structural Status**: `Structurally validated` (`365 / 365` passed automated configuration & reachability checks).
- **Playtest Status**: `Not played` (`0 / 365` manually playtested).

---

## 6. QA Recording Protocol

When human QA playtests a level, update the corresponding cell from `Not played` to `Playtested`, `Needs tuning`, or `Balance approved`, record observed ammo margin / escape count / completion time / lower-origin fairness notes, and update `balanceMetadata.testStatus` in `src/data/levels.ts` only after tuning and sign-off are complete.
