# BlinkFireShot v1.1 — Release QA & Visual Verification Report

**Release Version**: `1.1.0`  
**Verification Date**: 2026-12-15  
**Target Build**: Production Vite bundle (`dist/`) + Vitest automated suite

---

## 1. Automated Verification Summary

| Check | Command | Result |
|---|---|---|
| TypeScript strict typecheck | `npm run lint` (`tsc --noEmit`) | **PASS** (0 errors) |
| Acceptance & regression suite (`src/tests/acceptance.test.ts`) | `npm run test` | **PASS** (`32 / 32` tests) |
| v1.1 Consolidation & progression suite (`src/tests/v11-consolidation.test.ts`) | `npm run test` | **PASS** (`5 / 5` tests) |
| Production bundle build | `npm run build` | **PASS** (`dist/index.html` + relative `./assets/...`) |
| Single canonical lockfile check | `package-lock.json` present, `bun.lock` absent | **PASS** |

### Key v1.1 Defects Caught & Remediated During QA
1. **Save Checksum Signing (`src/persistence/save-manager.ts`)**: `signSave()` previously spread an existing `checksum` property before recomputing the FNV-1a checksum, causing reloaded records to fail `isValidSaveDataV2()`. Fixed by destructuring out `checksum` before signing.
2. **Manual/Empty-Magazine Reload Parity (`src/systems/weapon-manager.ts`)**: Removed premature auto-reload inside `attemptFire()` so empty-magazine shots properly trigger `GameplayEngine` reload FX and deterministic `startReload()` behavior.
3. **Chapter 5 Finale Pacing Under Equal-Baseline Weapons (`src/data/levels.ts`)**: Tuned Band 7–8 concurrency (`8`), speed scale (`1.26`–`1.32`), and minimum `maxEscapes` (`5`) so Level 250 is challenging yet fairly completable with any of the 6 equal-baseline v1.1 weapons.
4. **World Card Chapter Name Wrapping (`src/ui/screens/ModeSelectScreen.tsx`)**: Replaced `truncate` with clean multi-line wrapping so all 10 chapter names display in full without ellipsis clipping.
5. **Instant Modal Tab Highlighting (`src/ui/components/OverlayModal.tsx`)**: Aligned modal tab labels (`Worlds`, `Chapters`, `Weapons`, `Scores`, `Awards`, `Settings`, `Help`) with the floating arcade menu and removed transition lag on tab switches.

---

## 2. Real Headless Chromium Browser & Viewport Verification

Executed against the built production `dist/` bundle using headless Chromium (`chrome-headless-shell`, WebGL/SwiftShader) with zero uncaught page errors and zero outer viewport scroll overflow across every tested class:

| Viewport Class | Resolution | Screen / State Verified | Outer Overflow (`X` / `Y`) | Screenshot Artifact |
|---|---|---|---|---|
| Desktop Widescreen | `1920×1080` | Floating Menu (2 World Cards only) | `false / false` | `qa-evidence/v1.1/desktop_menu.png` |
| Desktop Widescreen | `1920×1080` | Worlds Modal (10 chapter names readable) | `false / false` | `qa-evidence/v1.1/desktop_worlds.png` |
| Desktop Widescreen | `1920×1080` | Chapters & Levels Modal (5 chapters × 50 levels) | `false / false` | `qa-evidence/v1.1/desktop_chapters.png` |
| Desktop Widescreen | `1920×1080` | Weapons Modal (4 starters ready + 2 locked previews; equipped Double Barrel) | `false / false` | `qa-evidence/v1.1/desktop_weapons.png` |
| Desktop Widescreen | `1920×1080` | Awards Modal (Sharp Shooter & Master Marksman featured) | `false / false` | `qa-evidence/v1.1/desktop_achievements.png` |
| Desktop Widescreen | `1920×1080` | Active Gameplay — Animal Kingdom (Ch 1 Green Forest + Double Barrel shot) | `false / false` | `qa-evidence/v1.1/desktop_gameplay_ak.png` |
| Desktop Widescreen | `1920×1080` | Active Gameplay — Fruit & Veggie World (Ch 1 Sunny Orchard) | `false / false` | `qa-evidence/v1.1/desktop_gameplay_fv.png` |
| Tablet Landscape | `1024×768` | Floating Menu over live 2.5D arena | `false / false` | `qa-evidence/v1.1/tablet_menu.png` |
| Mobile Portrait | `390×844` | Stacked 2-world Floating Menu | `false / false` | `qa-evidence/v1.1/mobile_portrait_menu.png` |
| Mobile Landscape | `844×390` | Active Gameplay with dedicated touch pads & rail clearance | `false / false` | `qa-evidence/v1.1/mobile_landscape_gameplay.png` |

---

## 3. Distribution Packages Verified

- `BlinkFireShot-v1.1-CrazyGames-Distribution.zip` — Production `dist/` bundle with root `index.html` and relative `./assets/...` paths.
- `BlinkFireShot-v1.1-Release-Source.zip` — Clean reproducible source archive containing `package-lock.json`, `src/`, `docs/`, `public/`, and `submission-assets/` (excluding `node_modules/`, `dist/`, `.git/`, `bun.lock`, `.zip` archives, and `qa-evidence/`).
