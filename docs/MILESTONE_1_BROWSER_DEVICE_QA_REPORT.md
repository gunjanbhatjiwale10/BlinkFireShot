# BlinkFireShot v1.0 — Milestone 1: Real Browser & Device QA Report

**Project**: BlinkFireShot  
**Milestone**: Milestone 1 — Real Browser & Device QA  
**QA Execution Date (UTC)**: `2026-12-13T18:42:23Z` – `2026-12-13T18:59:55Z`  
**QA Environment**: Debian GNU/Linux 12 (`bookworm`, `x86_64`), Node.js `v22.23.5`, npm `10.9.9`  
**Real Browser Tested**: `Google Chrome for Testing 155.0.8059.12` (Chromium Headless Shell with ANGLE/SwiftShader WebGL)  
**Browsers / Hardware NOT Available in Container**: Microsoft Edge, Apple Safari / WebKit, Physical iOS & Android Hardware (**NOT TESTED — explicitly recorded below**)

---

## 1. Source Baseline & Change Control Verification

Original baseline packages and dependency lockfiles were inspected, hashed, verified byte-for-byte against `dist/`, and **preserved completely untouched** (zero overwrites).

| Artifact | Baseline SHA-256 | Integrity Check |
|---|---|---|
| `package.json` | `193667bb44cfd3e8db2216a6713b5da800c5525d023a3ff761cd748e64a9c130` | Preserved unchanged |
| `package-lock.json` | `2bffa42c38956cdddd3ae94925028802d7d12a570ec567abcbfd04a348030039` | Preserved unchanged |
| `BlinkFireShot-v1.0-CrazyGames-Distribution.zip` *(original baseline)* | `70b6ca2211149266649e985077c4015686db8bdf24abaaf126c139b6afbec7d4` | Preserved untouched; verified 100% match to baseline `dist/` (`index.html`, `assets/index-CU2sl6Eg.css`, `assets/index-je7LVlwG.js`) |
| `BlinkFireShot-v1.0-Release-Source.zip` *(original baseline)* | `0d8fc2c9b690e87bf4a776cce42ae8431e704f5e4f8ffcb63fac2b5f3a401c82` | Preserved untouched |
| Source Revision (`git rev-parse HEAD`) | `NO_GIT_REPO` (standalone workspace without `.git` metadata) | Clean QA copy extracted to `/tmp/bfs_qa_m1_dist` |

---

## 2. Real Browser Test Matrix (Section 3)

### 2.1 Google Chrome for Testing `155.0.8059.12` (Linux x86_64) — **TESTED**

Executed against the extracted production distribution served over local HTTP (`127.0.0.1:4180` baseline, `127.0.0.1:4181` & `4182` post-fix), both with default network access and with `sdk.crazygames.com` blocked (offline standalone mode).

| Check | Result | Recorded Evidence |
|---|---|---|
| **Browser & Version** | `Google Chrome for Testing 155.0.8059.12` | Verified via binary `--version` and Playwright `browser.version()` |
| **Operating System** | Debian GNU/Linux 12 (`x86_64`) | `4.19.0-gvisor`, software SwiftShader WebGL |
| **Viewport Dimensions Tested** | `1920×1080`, `1366×768`, `1280×720`, `1024×768`, `768×1024`, `390×844`, `844×390` | Full desktop + Chromium mobile/tablet touch viewport emulation |
| **1. Game Loading (No Blank Screen)** | **PASS** | Loading screen transitioned cleanly to Main Menu in `562 ms`; zero blank frames (`qa-evidence/milestone-1/post-fix/01_desktop_1920x1080_menu.png`) |
| **2. All Production Assets Load** | **PASS** | All local assets (`index.html`, CSS, JS) returned HTTP `200`; zero 404s |
| **3. Broken Asset References** | **PASS** | `0` failed requests (`failedRequests: []`) |
| **4. External Network Requests** | **PASS** | Only `https://sdk.crazygames.com/crazygames-sdk-v3.js` requested externally; zero font CDNs, zero ads, zero external trackers |
| **5. JavaScript Exceptions / Console Errors** | **PASS** | `0` `pageerror` exceptions, `0` console errors, `0` console warnings across all runs |
| **6. Main Menu & Mode Selection** | **PASS** | All 5 modes (`Herbivores`, `Carnivores`, `Omnivores`, `Fruits`, `Vegetables`) rendered, navigated cleanly to 100-level grids (`Level 1` unlocked, `Level 2` locked), and all 5 launched Phaser 4 gameplay canvases without error |
| **7. Gameplay & Input Behavior** | **PASS** | `A`/`D` rail movement, upper-180° mouse aiming & single-projectile shooting (`12/12` → `11/12`), below-plane click rejection (`"Shot Blocked — Aim above the horizontal rail line"` + `"AIM ABOVE RAIL"` marker with zero ammo loss), `R` reload, `G` grenade (`2/5` → `1/5`), and touch `FIRE` button all verified (`qa-evidence/milestone-1/03_desktop_1920x1080_gameplay.png`, `03b_desktop_below_plane_reject.png`) |
| **8. Audio Behavior** | **PASS** | Web Audio `AudioContext` initialized cleanly (`state: "running"`, `sampleRate: 44100`), HUD Mute/Unmute toggle updated state immediately, and Settings mute persisted across browser reload |
| **9. Pause / Resume / Restart / Transitions** | **PASS** | `Escape` & HUD Pause froze timer (`44s` → `44s` over `1.5s`) and reload progress (`44%` → `44%`); `Resume` continued cleanly; `Restart Level` reset ammo (`12/12`), grenades (`2/5`), and timer (`45s`); mode/level transitions ran cleanly |
| **10. Game-Over (`Level Failed`) & Replay** | **PASS** | Reached `Level Failed` (`"Not enough remaining targets to meet the required quota."`, reconciled stats `Shots/Hits/Miss: 1/0/1`, `Tagged/Escaped: 0/4`, `Duration: 9.6s`) and verified `Replay` returned cleanly to `Level 1 Briefing` (`qa-evidence/milestone-1/post-fix/03_desktop_game_over.png`) |
| **11. Refresh Persistence (Standalone)** | **PASS** | With CrazyGames SDK blocked (`Storage mode: Local Browser Storage (Standalone)`), Settings mute wrote valid JSON to `blinkfireshot_save_v1_primary` and persisted intact after full `page.reload()` (`mutedPersistedInUi: true`, `primaryValidAfter: true`) |
| **12. Browser Back / Forward** | **PASS** | Navigating `about:blank` → app → `Back` → `Forward` restored the app cleanly with `0` exceptions and no unexpected reload |
| **13. Tab Switching (`visibilitychange`)** | **PASS** | Setting `document.hidden = true` + `visibilitychange` immediately auto-paused active gameplay (`Game Paused` visible); returning and clicking `Resume` restored active gameplay cleanly |
| **14. Performance Observations** | **Observed (Software WebGL)** | Under container CPU SwiftShader WebGL (no hardware GPU), measured `8.3 FPS` at `1829×1029` and `4.5–4.9 FPS` on mobile viewports. Because SwiftShader is CPU-bound software rendering, real GPU-accelerated FPS must still be measured on consumer desktop/mobile hardware. |

### 2.2 Browsers & Physical Devices NOT Tested (Unavailable in Container)

| Target | Status | Reason |
|---|---|---|
| **Microsoft Edge** (Windows / macOS) | **NOT TESTED** | Not installed in Linux container |
| **Apple Safari / WebKit** (macOS / iOS) | **NOT TESTED** | Not available on Linux container |
| **Physical iOS / Android Devices** | **NOT TESTED** | No physical mobile hardware attached (Chromium mobile/tablet viewport & touch emulation was executed instead) |

---

## 3. Reproducible Defects Found in Baseline & Verified Fixes

Real Chromium inspection of the baseline `BlinkFireShot-v1.0-CrazyGames-Distribution.zip` uncovered **3 real P1 responsive/layout defects** (zero gameplay, scoring, progression, SDK, or save defects were found). All 3 were fixed surgically across 2 files (`src/game/phaser-bootstrap.ts` and `src/ui/screens/GameplayScreen.tsx`) and re-verified in real Chromium:

| Defect ID | Severity | Baseline Defect & Screenshot Evidence | Root Cause | Surgical Fix Applied | Post-Fix Chromium Re-Verification |
|---|---|---|---|---|---|
| **M1-DEF-001** | **P1** | **Off-center Phaser canvas across all viewports**: Desktop `1920×1080` showed asymmetric pillar margins (`left 68px` vs `right 23px`); Tablet Portrait `768×1024` shifted canvas down (`y=466px`); Mobile Portrait `390×844` pushed canvas into lower half (`y=489px`); Mobile Landscape `844×390` shifted canvas far right (`left 229px` vs `right 76px`). Evidence: `qa-evidence/milestone-1/03_desktop_1920x1080_gameplay.png`, `vp_tablet_768x1024_gameplay.png`, `vp_mobile_390x844_gameplay.png`, `vp_mobile_844x390_gameplay.png`. | `phaser-bootstrap.ts` used `autoCenter: Phaser.Scale.CENTER_BOTH` (writing inline `margin-left`/`margin-top`) inside a Tailwind Flexbox `flex items-center justify-center` container in `GameplayScreen.tsx`, causing double-margin centering offset. | Set `autoCenter: Phaser.Scale.NO_CENTER` in `src/game/phaser-bootstrap.ts` while keeping `Phaser.Scale.FIT` centered cleanly by the Flexbox container. | **FIXED & VERIFIED**: Pixel-perfect symmetry across all 6 viewports + live orientation rotation: `1920×1080` (`45px/45px`), `1366×768` (`46px/46px`), `1024×768` (`71px/71px`), `768×1024` (`253px/253px`), `390×844` (`271px/271px`), `844×390` (`153px/153px`). Evidence: `qa-evidence/milestone-1/post-fix/02_desktop_1920x1080_gameplay_centered.png`, `vp_mobile_390x844_final.png`, `vp_mobile_844x390_fixed.png`. |
| **M1-DEF-002** | **P1** | **Level Briefing overlay clipped below bottom edge on Mobile Landscape (`844×390`)**: `Start Level 1` button bottom was at `417px > 390px` inside a non-scrollable overlay, making it clipped off-screen (`Pause` overlay also lacked `overflow-y-auto`). | `Ready` Briefing and `Paused` overlays in `GameplayScreen.tsx` lacked `overflow-y-auto`, and the 2×2 stat grid made the Briefing card taller than the `303px` canvas height on `844×390`. | Added `overflow-y-auto` + `my-auto` to both `Ready` and `Paused` overlays, switched Briefing stats to a 4-column row on `sm:+`, and tightened vertical padding in `src/ui/screens/GameplayScreen.tsx`. | **FIXED & VERIFIED**: On `844×390`, `Start Level 1` now renders at `y: 317..353` (`<= 390px`), fitting 100% inside the viewport without scrolling while remaining scroll-safe on shorter displays. Evidence: `qa-evidence/milestone-1/post-fix/04_mobile_844x390_briefing_final.png`. |
| **M1-DEF-003** | **P1** | **Touch controls unavailable & toggle hidden on Mobile Portrait (`390×844`)**: Emulated touch viewports did not auto-enable touch controls when CrazyGames SDK ran in `local` mode (`platformDeviceType: 'desktop'`), AND `hidden sm:inline-flex` hid the `"Touch Pad"` toggle button below `640px`. (Initial fix also revealed slight `Pause` clipping at `390px`, immediately resolved by wrapping and compact mobile button padding.) | `GameplayScreen.tsx` treated non-CrazyGames `local` `platformDeviceType === 'desktop'` as authoritative over touch detection and hid the manual toggle below `sm`. | Scoped authoritative `desktop` override strictly to `sdkEnvironment === 'crazygames'`, added `navigator.maxTouchPoints > 0 && Math.min(w, h) <= 900` fallback, exposed compact `Pad: On / Pad: Off` toggle on `< 640px`, and tightened mobile HUD button padding. | **FIXED & VERIFIED**: Touch controls auto-enabled on all 4 tablet/mobile viewports (`1024×768`, `768×1024`, `390×844`, `844×390`), touch `FIRE` verified firing single projectiles, and `Pause` right edge at `390×844` is `353px <= 390px` (`pauseClipped: false`, `overflowX: false`). Evidence: `qa-evidence/milestone-1/post-fix/vp_mobile_390x844_final.png`. |
| **M1-DEF-004** | **P1** | **Letterbox/pillarbox black bars on non-16:9 mobile, tablet, and desktop viewports**: `Phaser.Scale.FIT` locked gameplay to a fixed `1280×720` box, leaving large black bars on mobile portrait (`390×844`), tablet portrait (`768×1024`), tablet landscape (`1024×768`), and mobile landscape (`844×390`). | `phaser-bootstrap.ts` used fixed `1280×720` `Phaser.Scale.FIT` with a separate top HUD bar instead of adaptive full-screen viewport sizing. | Switched `phaser-bootstrap.ts` to `Phaser.Scale.RESIZE` (`100% × 100%`) with `ResizeObserver` + `syncLayout()`, added `GameplayEngine.resizeWorldForViewport()` adapting logical world aspect ratio and lower-deck touch clearance cleanly per device design (`src/systems/gameplay-engine.ts`, `gun-controller.ts`, `target-manager.ts`), updated `BlinkFireShotScene.ts` backdrop/camera resize sync, and docked a translucent HUD overlay in `GameplayScreen.tsx`. | **FIXED & VERIFIED**: Exact `100%` edge-to-edge full-screen gameplay (`canvasX: 0, canvasY: 0, canvasW === innerWidth, canvasH === innerHeight`, zero black bars, zero touch-button/rail overlap, live portrait ↔ landscape rotation verified) across all 6 viewports (`1920×1080`, `1366×768`, `1024×768`, `768×1024`, `390×844`, `844×390`). Evidence: `qa-evidence/milestone-1/fullscreen/*.png`. |
| **M1-DEF-005** | **P1** | **Multi-page scrolling across menus and secondary screens**: Landing page (`MainMenuScreen`) and secondary screens required vertical document scrolling and navigated away from the live game arena. | `App.tsx` mounted a separate scrollable web-style menu/page container instead of keeping the live game screen anchored as a single viewport stage. | Locked root viewport to `h-dvh w-screen overflow-hidden`, kept the full-screen Phaser 4 arena persistently mounted with preloaded `Ready` level on startup, replaced the scrollable menu with a compact zero-scroll floating arcade launch card (with live 5-mode arena preview), surfaced live `Score`, `Best` (with live `New Best` cue), and `Combo` in the docked top HUD, and moved `Modes`, `Levels`, `Weapons`, `Scores`, `Awards`, `Settings`, and `Help` into compact tabbed `OverlayModal` sheets over the game screen. | **FIXED & VERIFIED**: Zero outer page scroll (`docNoScroll: true`), `100%` full-screen canvas, unclipped floating menu (`cardScrolls: false`, `helpVisible: true`), zero-scroll `Scores` modal (`modalNeedsScroll: false`), and live `Score` + `Best` HUD verified in Chromium across all 6 viewports (`1920×1080`, `1366×768`, `1024×768`, `768×1024`, `390×844`, `844×390`). Evidence: `qa-evidence/milestone-1/single-screen/*.png`. |

---

## 4. Post-Fix Regression & Corrected Release Artifacts

All existing and added automated checks passed after the full-screen & single-screen live arcade updates:
- `npm run lint` (`tsc --noEmit`): **PASS** (`0` errors)
- `npm run test` (`vitest run`): **PASS** (`32 / 32` tests passed, including `FINAL-FULLSCREEN-ADAPTIVE-VIEWPORTS` and `FINAL-SINGLE-SCREEN-LIVE-STAGE`)
- `npm run build` (`vite build`): **PASS** (`1701` modules, minified production bundle `dist/assets/index-BHmOCJZy.js` `2,204.64 kB` / `594.08 kB` gzip)
- Original baseline archives (`BlinkFireShot-v1.0-CrazyGames-Distribution.zip` and `BlinkFireShot-v1.0-Release-Source.zip`) were **NOT overwritten**.
- Corrected Milestone 1 packages produced alongside the baseline:
  - `BlinkFireShot-v1.0-M1-Corrected-CrazyGames-Distribution.zip` (minified production build, extracted & HTTP `200` verified)
  - `BlinkFireShot-v1.0-M1-Corrected-Release-Source.zip` (clean source excluding `node_modules/`, `dist/`, `bun.lock`, `.git/`, and archives)

---

## 5. Remaining Milestone 1 External Verification Gates

To complete Milestone 1 sign-off across all target environments outside this Linux container, execute the corrected `BlinkFireShot-v1.0-M1-Corrected-CrazyGames-Distribution.zip` on:
1. **Microsoft Edge** (Windows / macOS) — confirm loading, WebGL FPS, audio, and save persistence.
2. **Apple Safari** (macOS & physical iOS Safari) — confirm WebGL rendering, safe-area layout, multi-touch rail + aim + fire, and iOS AudioContext unlock/interruption recovery.
3. **Physical Android Chrome** — confirm real GPU FPS, multi-touch ergonomics, and live portrait ↔ landscape rotation.
