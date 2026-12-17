# BlinkFireShot v1.2 — M0 Findings Correction Report

**Milestone:** M1 — Baseline Correction and Architecture Freeze (Section 3)  
**Execution Date (UTC):** `2026-12-15`  
**Verified Baseline Version:** `1.1.0` (`SAVE_SCHEMA_VERSION = 2`)

---

## 1. Issue-by-Issue Resolution Summary

| # | M0 Finding | Resolution Applied | Changed / Verified Files | Verification Evidence & Tier |
|---:|---|---|---|---|
| 1 | **Version Consistency (`1.0.0` vs `1.1.0`)**: `src/config/types.ts` declared `APP_VERSION = '1.1.0'` and `CONFIG_VERSION = '1.1.0'`, while `package.json`, `package-lock.json`, and an older assertion in `src/tests/acceptance.test.ts` still reported `1.0.0`. | Updated ONLY the root package version string `"1.0.0"` → `"1.1.0"` in `package.json` and `package-lock.json` (`version` and `packages[""].version`) with **zero dependency changes**. Updated `RC1-P2-COMPLIANCE` in `src/tests/acceptance.test.ts` to assert `pkg.version === APP_VERSION`, `pkgLock.version === APP_VERSION`, and `pkgLock.packages[''].version === APP_VERSION` so future version drift fails CI immediately. | `package.json`, `package-lock.json`, `src/tests/acceptance.test.ts` | **Automated Test Execution:** `npm run lint` (exit `0`), `npm test` (`37/37` PASS, exit `0`), `npm run build` (exit `0`). |
| 2 | **Documentation Path Correction (`collision-manager.ts` → `collision-resolver.ts`)**: `docs/M0_BASELINE_AUDIT.md` referenced `src/systems/collision-manager.ts` and `docs/M0_V12_ARCHITECTURE_FEASIBILITY.md` referenced `CollisionManager`, whereas the actual source file is `src/systems/collision-resolver.ts` exporting `CollisionResolver`. | Audited the entire `src/` tree (`find src -type f | sort`, `48` source files verified). Updated `docs/M0_BASELINE_AUDIT.md` to reference `src/systems/collision-resolver.ts` (plus explicitly added `src/main.tsx`, `src/index.css`, and `src/game/phaser-bootstrap.ts`) and updated `docs/M0_V12_ARCHITECTURE_FEASIBILITY.md` to reference `CollisionResolver`. | `docs/M0_BASELINE_AUDIT.md`, `docs/M0_V12_ARCHITECTURE_FEASIBILITY.md` | **Static Code Inspection:** `grep -rn 'CollisionManager\|collision-manager' docs/ src/` returned zero matches (excluding this historical note). |
| 3 | **Release Metadata Review (`MAJOR_CAPABILITY_SERVER_SIDE_GEMINI_API` in `metadata.json`)**: Needed confirmation whether this flag represents a real runtime dependency or an AI Studio host-environment capability marker. | Audited `package.json`, `index.html`, `vite.config.ts`, `src/`, and `dist/`. Confirmed **zero** `@google/genai` dependencies, **zero** backend routes, **zero** `fetch()`/`XMLHttpRequest`/`WebSocket` calls, and **zero** Gemini API usage. Confirmed `MAJOR_CAPABILITY_SERVER_SIDE_GEMINI_API` is strictly an AI Studio workspace capability marker required by the host build environment's metadata contract; therefore **retained intentionally** in `metadata.json` and documented transparently. | `metadata.json` (verified unchanged) | **Static Code Inspection** + prior Chromium network capture (`externalReqs` contained ONLY `https://sdk.crazygames.com/crazygames-sdk-v3.js`). |
| 4 | **Release Evidence Separation**: Automated tests, local headless browser runs, CrazyGames Developer Portal Preview tests, and physical mobile device tests must never be conflated. | Standardized explicit 5-tier evidence labeling across all M1 documents: (1) Static Code Inspection, (2) Automated Test Execution, (3) Local Browser / Headless Chromium Verification, (4) CrazyGames Developer Portal Preview Testing (*Not Yet Executed*), and (5) Physical Android/iOS Device Testing (*Not Yet Executed*). | All `docs/V12_M1_*.md` deliverables | **Static Document Audit:** Verified no planned or host-dependent check is represented as completed. |
| 5 | **Historical Release Archive Integrity**: Existing v1.0 and v1.1 source and distribution archives must remain untouched historical artifacts. | Verified byte counts and SHA-256 checksums of all `6` workspace `.zip` archives after M0 reconciliation edits; zero archives were modified, replaced, or deleted. | All 6 root `.zip` archives (verified unchanged) | **Hash Verification:** All 6 SHA-256 digests matched M0 baseline records exactly (`BlinkFireShot-v1.1-CrazyGames-Distribution.zip` = `458d7e5631068b35...`, `BlinkFireShot-v1.1-Release-Source.zip` = `8303626011abc9a8...`, plus all 4 v1.0 archives). |

---

## 2. Post-Correction Baseline Verification Run

Executed immediately after reconciling `package.json`, `package-lock.json`, `src/tests/acceptance.test.ts`, and M0 docs:

- `npm run lint` (`tsc --noEmit`): **PASS** (exit `0`, 0 errors)
- `npm test` (`vitest run`): **PASS** (`37 / 37` tests across `src/tests/acceptance.test.ts` [32] and `src/tests/v11-consolidation.test.ts` [5], exit `0`)
- `npm run build` (`vite build`): **PASS** (`1,704` modules transformed in `1.41s`, `dist/index.html` + relative `./assets/*`, exit `0`)
- **Zero gameplay, scoring, weapon, grenade, campaign, or UI behavior modified.**
