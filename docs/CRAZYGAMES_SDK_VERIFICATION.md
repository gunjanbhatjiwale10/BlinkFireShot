# BlinkFireShot v1.0 — CrazyGames SDK v3 & Data Module Verification Report

**Project**: BlinkFireShot  
**Release**: `v1.0.0`  
**Verification Date (UTC)**: `2026-12-13T18:11:09Z`  
**SDK Version Integrated**: Official CrazyGames HTML5 SDK v3 (`https://sdk.crazygames.com/crazygames-sdk-v3.js`)  
**Live Host Verification Status**: **PENDING — CrazyGames Preview / QA Tool is not accessible from this build container.**

> **Honesty Notice**: All checks marked **PASS (Automated Mock SDK)** below were verified by Vitest automated tests against a mock `window.CrazyGames.SDK` v3 surface in `src/tests/acceptance.test.ts`. **No live CrazyGames Preview, CrazyGames QA Tool, or real CrazyGames portal host session has been executed yet.** Live host verification is a mandatory operator gate before submitting to CrazyGames.

---

## 1. Portal Prerequisite (Mandatory)

- **CrazyGames Developer Portal Setting**: Enable the **"Progress Save"** toggle in the CrazyGames Developer Portal submission form. BlinkFireShot relies on `window.CrazyGames.SDK.data` (`getItem` / `setItem` / `removeItem`) for both guest and logged-in player saves when hosted on CrazyGames.

---

## 2. Verification Matrix (Section 5 Requirements)

| # | Requirement | Implementation Reference | Automated Verification (Mock SDK v3) | Live CrazyGames Preview / Host Verification |
|---|---|---|---|---|
| 1 | Official SDK v3 `<script>` loads before application bundle | `index.html` (`<script src="https://sdk.crazygames.com/crazygames-sdk-v3.js"></script>` before module script) | **PASS** (`index.html` & `dist/index.html` verified) | **NOT TESTED** (CrazyGames Preview inaccessible) |
| 2 | `SDK.init()` awaited during startup with safe timeout fallback | `src/platform/crazygames-adapter.ts` (`performInit()`, `INIT_TIMEOUT_MS = 2500`, `timedOut`/`settled` race guards) | **PASS** (`PRC-P0-3`: immediate, slow, timeout, failure, late resolve/reject, concurrent, repeated calls) | **NOT TESTED** |
| 3 | Loading lifecycle notifications (`loadingStart` / `loadingStop`) | `CrazyGamesAdapter.loadingStart()` / `loadingStop()` called cleanly during boot | **PASS** (verified in adapter lifecycle tests) | **NOT TESTED** |
| 4 | `gameplayStart()` fires on real active gameplay entry | `src/state/game-store.ts` + `CrazyGamesAdapter.gameplayStart()` (idempotent guard `gameplayActive`) | **PASS** (`BFS-028/029`, `FINAL-STRESS-CYCLES`: 10x pause/resume verified) | **NOT TESTED** |
| 5 | `gameplayStop()` fires on pause, level complete, level failed, menu exit, hidden tab | `src/state/game-store.ts` + `CrazyGamesAdapter.gameplayStop()` | **PASS** (`BFS-028/029`, `FINAL-STRESS-CYCLES`) | **NOT TESTED** |
| 6 | Window `blur` alone does NOT emit `gameplayStop()` | `src/App.tsx` (listens to `document.visibilitychange`, does not bind `gameplayStop` to `window.blur`) | **PASS** (code audit & lifecycle tests) | **NOT TESTED** |
| 7 | `gameplayStart()` / `gameplayStop()` remain strictly balanced | `CrazyGamesAdapter` tracks `gameplayActive` boolean to prevent duplicate consecutive emissions | **PASS** (`FINAL-STRESS-CYCLES`: exact 10/10 paired transitions) | **NOT TESTED** |
| 8 | Initial `settings.muteAudio` applied before gameplay audio starts | `CrazyGamesAdapter.applyPlatformMute()` reads `sdk.game.settings.muteAudio` at init | **PASS** (`CG-SDK-MUTE`) | **NOT TESTED** |
| 9 | Subsequent `muteAudio` changes via `addSettingsChangeListener` respected immediately | `CrazyGamesAdapter.subscribeSettings()` + `GameStore` audio sync; unsubscribed on `dispose()` | **PASS** (`CG-SDK-MUTE`) | **NOT TESTED** |
| 10 | CrazyGames Data Module (`SDK.data`) used for guest & logged-in saves on CrazyGames | `src/persistence/save-manager.ts` (`CrazyGamesDataStorage` active when `sdk.data` available) | **PASS** (`CG-SAVE-AUTH`, `PRC-P0-1/2`) | **NOT TESTED** (guest + logged-in + refresh/re-login required on Preview) |
| 11 | Standalone browser uses LocalStorage without claiming CrazyGames cloud save | `src/persistence/save-manager.ts` (`LocalStorageBackend` when SDK unavailable; `storageMode: 'local'`) | **PASS** (`BFS-030`, `BFS-032`) | **NOT TESTED** (standalone browser refresh test recommended) |
| 12 | Corrupt save recovery & backup protection | `SaveManager` preserves backup, refuses silent empty overwrite, surfaces warning on marker write failure | **PASS** (`BFS-031`, `PRC-P0-1/2`) | **NOT TESTED** |
| 13 | One-time legacy LocalStorage migration with marker verification | `SaveManager.persistMigrationMarker()` + `PLATFORM_MIGRATION_MARKER_FAILED` warning handling | **PASS** (`PRC-P0-1/2`) | **NOT TESTED** |
| 14 | Failed `SDK.data` write never claims cloud-save success | `SaveManager` returns explicit `ok: false` and error diagnostics when `SDK.data.setItem` throws | **PASS** (`BFS-034`, `CG-SAVE-AUTH`) | **NOT TESTED** |
| 15 | System / device info (`sdk.game.systemInfo`) used safely for touch controls | `CrazyGamesAdapter.getSystemInfo()` + responsive fallback when unavailable | **PASS** (`CG-SYSINFO`) | **NOT TESTED** |

---

## 3. Compliance Verification (Zero Unapproved Services)

- **No custom fullscreen button**: Verified removed from `SettingsScreen` (`src/ui/screens/SettingsScreen.tsx`).
- **No external ads / monetization**: Zero ad calls, zero third-party ad networks, zero payment gateways, zero paywalls.
- **No invented SDK methods**: Only official CrazyGames HTML5 SDK v3 APIs are referenced (`SDK.init`, `SDK.game.loadingStart`, `SDK.game.loadingStop`, `SDK.game.gameplayStart`, `SDK.game.gameplayStop`, `SDK.game.settings`, `SDK.game.addSettingsChangeListener`, `SDK.game.removeSettingsChangeListener`, `SDK.game.systemInfo`, `SDK.data.getItem`, `SDK.data.setItem`, `SDK.data.removeItem`).
- **Graceful offline / standalone degradation**: When `window.CrazyGames` is absent or `SDK.init()` throws/times out, the game completes loading cleanly in standalone LocalStorage mode with zero crashes.

---

## 4. Mandatory CrazyGames Preview / QA Tool Operator Checklist

Before clicking **Submit** on the CrazyGames Developer Portal, upload `BlinkFireShot-v1.0-CrazyGames-Distribution.zip` to the **CrazyGames QA Tool / Preview** and confirm every item below:

- [ ] **SDK Load & Init**: Open DevTools Console & QA Tool panel; verify `SDK.init()` completes with zero uncaught errors.
- [ ] **Loading Events**: Confirm `loadingStart` and `loadingStop` register cleanly during initial boot.
- [ ] **Gameplay Lifecycle**: Start Level 1 (`gameplayStart`), pause (`gameplayStop`), resume (`gameplayStart`), complete/fail level (`gameplayStop`), return to menu (no extra `gameplayStop`).
- [ ] **Window Focus**: Click outside the game iframe (causing `window.blur` while tab remains visible); verify `gameplayStop` is **not** fired prematurely.
- [ ] **Tab Hidden**: Switch browser tab (`document.hidden === true`); verify gameplay pauses cleanly and emits `gameplayStop`, then remains safely paused on return.
- [ ] **Platform Mute Toggle**: Toggle CrazyGames host mute button before starting a level and mid-level; confirm all SFX and music mute/unmute immediately without altering the user's saved preferences destructively.
- [ ] **Guest Progress Save**: Complete Level 1 as a guest on CrazyGames Preview, hard-refresh the page, and verify Level 1 completion, score, and settings persist via `SDK.data`.
- [ ] **Logged-In Progress Save**: Sign into a CrazyGames account in Preview, advance progression, refresh / reopen in a second browser session, and verify cloud persistence via `SDK.data`.
- [ ] **Reset Progress**: Use Settings → Reset Progress on CrazyGames Preview, refresh, and verify reset persists without reviving stale LocalStorage progress.
- [ ] **Mobile / Tablet Emulation**: Open CrazyGames Preview on mobile/tablet viewport; confirm `systemInfo.device.type` activates touch controls cleanly and no custom fullscreen button appears.
