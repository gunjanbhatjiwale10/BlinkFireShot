# BlinkFireShot v1.0 — Runtime QA, Stress & Viewport Verification Report

**Project**: BlinkFireShot  
**Release**: `v1.0.0`  
**Verification Date (UTC)**: `2026-12-13T18:11:09Z`  
**Automated Test Suite**: `30 / 30` passed (`vitest run`, `2.06s`)  
**Real Browser & Physical Device Testing**: **NOT EXECUTED** (No Chromium/Firefox/WebKit binary or physical iOS/Android hardware is available in this build container.)

---

## 1. Automated Verification Executed (Engine, Layout Logic, Cycles & Stress)

The following runtime behaviors were verified programmatically in `src/tests/acceptance.test.ts` against the actual `GameplayEngine`, `AudioManager`, `SaveManager`, `CrazyGamesAdapter`, and level/weapon/grenade data modules:

| Test Area | Automated Test ID(s) | Status | Verified Behavior |
|---|---|---|---|
| **Core Geometry & Firing Rules** | `BFS-001` – `BFS-006`, `BFS-007` – `BFS-010` | **PASS (Automated)** | Fixed bottom horizontal rail clamped to bounds; upper-left/upper-right world aim accurate; below-plane shots strictly rejected with zero projectile/ammo events; 1 input = 1 projectile; max 1 hit per projectile; duplicate collisions idempotent. |
| **All 5 Modes & 500 Levels** | `BFS-011`, `BFS-012`, `BFS-022` – `BFS-025` | **PASS (Automated)** | All 5 modes (`herbivores`, `carnivores`, `omnivores`, `fruits`, `vegetables`) and all 500 generated level definitions validate with valid target IDs, reachable upper-arc routing for lower-origin targets, positive ammo/time budgets, and bounded concurrency (`<= 8`). |
| **All 5 Weapons & Unlocks** | `BFS-013` – `BFS-017`, `FINAL-WEAPONS-ALL-5` | **PASS (Automated)** | Exact unlock thresholds (`Basic Rifle L1`, `Double Barrel L10`, `Rapid Shooter L25`, `Advanced Shooter L50`, `Elite Rifle L100`); locked weapons blocked; weapon switching creates zero extra projectiles and persists across transitions; every weapon enforces strict 1-input = 1-projectile (Double Barrel alternates barrels without dual-shot). |
| **Grenade System & Accuracy Separation** | `BFS-018` – `BFS-021`, `BFS-026`, `BFS-027` | **PASS (Automated)** | Inventory never goes negative and caps at `<= 5`; targets inside radius affected once, targets outside radius unaffected; no full-screen clear; grenade hits excluded from individual shooting accuracy (`successful individual shots / total emitted individual shots * 100`). |
| **Progression & Achievement Integrity** | `FINAL-PROGRESSION-ACHIEVEMENTS-NO-DUP` | **PASS (Automated)** | Failed 0-hit round unlocks zero achievements; valid completion unlocks `first-target-hit` / `perfect-round` once; replaying does not create duplicate achievements or corrupt best scores. |
| **6 Viewport Classes & Orientation Switches** | `FINAL-VIEWPORTS-6-CLASSES` | **PASS (Automated)** | Geometry, gun rail clamping, upper-arc aim acceptance, and below-plane shot rejection validated across `1920×1080`, `1366×768`, `1024×768`, `768×1024`, `390×844`, and `844×390` (including portrait ↔ landscape transitions). |
| **10x Transitions, 10x Restarts, 10x Pause/Resume** | `FINAL-STRESS-CYCLES` | **PASS (Automated)** | Executed 10 consecutive level transitions, 10 full restarts, and 10 pause/resume cycles; confirmed zero state leaks, reset timers/ammo/pools, and exact 10/10 balanced `gameplayStart`/`gameplayStop` pairs. |
| **Simulated 15-Minute Continuous Play** | `FINAL-STRESS-CYCLES` | **PASS (Automated)** | Simulated `900,000 ms` (`15 minutes`) of continuous engine stepping across active firing, spawning, and collisions; confirmed bounded active target/projectile pools (`<= maxConcurrentTargets`), zero `NaN` coordinates, and stable memory behavior. |
| **Audio Interruption & Disposal** | `BFS-036`, `PRC-P1-1`, `AudioManager` timer cleanup | **PASS (Automated)** | Independent music/SFX mute persistence; gesture unlock & recovery from `suspended`/`interrupted` AudioContext states; all scheduled SFX timers cleared on `dispose()`. |

---

## 2. Environment Limitations — Items NOT Tested Here

Because this build environment has no graphical display server, no installed browser (`chromium`, `chrome`, `firefox`, `safari`), and no physical mobile hardware, the following Section 4, 6, 7 & 8 runtime checks remain **NOT TESTED**:

1. **Real Desktop Browser Playthrough** (Chrome / Edge / Firefox / Safari): Live WebGL/Canvas rendering, mouse aiming latency, keyboard chorded movement (`A`/`D` + aim + click), live DevTools Console & Network inspection.
2. **Real Mobile & Tablet Hardware Playthrough** (iOS Safari / Android Chrome): Real multi-touch input (simultaneous rail movement + upper-arc aim/fire), safe-area insets / notches, mobile keyboard/gesture interference, iOS Safari audio unlock and call/lock-screen audio interruption recovery.
3. **Real Browser Memory & FPS Profiling**: Chrome DevTools Performance / Memory heap snapshots over a real 15-minute browser session to measure actual rendered FPS and GPU/Canvas memory footprint.
4. **Visual & Audio Aesthetic QA**: Human verification of procedural target readability across all 5 mode themes, arcade-tag impact clarity, grenade radius ring visibility, HUD contrast/overlap across all 6 viewport classes, and synthesized Web Audio volume/clipping balance.
5. **Gameplay Screenshot & Video Capture**: Capturing real live screenshots and silent `16:9` & `2:3` preview videos directly from the running `dist/` bundle.

---

## 3. Mandatory Manual Runtime QA Checklist (For Human Operator Before Submission)

Serve the extracted `BlinkFireShot-v1.0-CrazyGames-Distribution.zip` locally (or open in CrazyGames Preview) and complete every item below:

### A. Launch & Console Health
- [ ] Zero console errors or uncaught promise rejections from initial load through active play and results.
- [ ] Zero failed (404/500) network requests in DevTools Network tab; only `crazygames-sdk-v3.js` is requested externally.
- [ ] Loading screen transitions cleanly to Main Menu (both with SDK available and offline/standalone).

### B. Full Core Loop & Screens
- [ ] Navigate all screens: Main Menu → Mode Select → Level Select → Gameplay → Pause → Resume → Results → Next Level → Replay → Weapons → Achievements → Statistics → Settings → How to Play → Main Menu.
- [ ] Verify all 5 modes (`Herbivores`, `Carnivores`, `Omnivores`, `Fruits`, `Vegetables`) render distinct themed backgrounds and procedural target silhouettes clearly.
- [ ] Verify fixed bottom gun rail, independent barrel aim, upper 180° arc enforcement (clicks below rail produce no shot), single projectile per click, reload (`R`), and grenade (`G`) bounded blast ring.
- [ ] Verify non-lethal arcade-tag hit rings, score popups, and combo indicators are clearly readable without relying on color alone.
- [ ] Verify Results screen reconciles score, shots, hits, misses, accuracy (excluding grenade hits), grenades used, and personal best.

### C. Viewport & Device Matrix (6 Classes)
- [ ] **Desktop 16:9 (`1920×1080`)**: HUD, rail, aiming cursor, and modal dialogs clean with zero clipping.
- [ ] **Laptop 16:9 (`1366×768`)**: All HUD counters and Pause/Results actions fit without scrolling overlap.
- [ ] **Tablet Landscape (`1024×768`)**: Touch controls usable, separated from Pause button, gameplay unobstructed.
- [ ] **Tablet Portrait (`768×1024`)**: Canvas scales cleanly via `Phaser.Scale.FIT`; buttons reachable without overlap.
- [ ] **Mobile Portrait (`390×844` — physical iOS/Android)**: Safe-area padding respected; dedicated movement/fire/grenade/reload/pause touch buttons comfortable and non-overlapping.
- [ ] **Mobile Landscape (`844×390` — physical iOS/Android)**: Orientation switch mid-session recalculates rail and aiming coordinates without visual distortion or stuck inputs.

### D. Stability, Audio & Persistence
- [ ] Perform 10 consecutive level transitions, 10 level restarts, and 10 pause/resume cycles in a real browser; verify smooth FPS and zero duplicate timers or audio glitches.
- [ ] Play continuously for 15 minutes with Chrome DevTools Performance/Memory open; verify no steady JS heap leak or FPS collapse.
- [ ] Verify Music and SFX mute toggles operate independently, persist across reload, and recover audio after tab-switch / mobile screen lock.
- [ ] Refresh browser mid-progression and confirm completed levels, unlocked weapons, scores, achievements, and settings persist cleanly.
