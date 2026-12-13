# BlinkFireShot v1.0 — Release Notes

**Release Version**: `1.0.0` (Final Verification, QA & CrazyGames Submission Build)  
**Release Status**: **`Locally Verified — CrazyGames Host Verification Pending`**  
**Target Platform**: CrazyGames HTML5 (Basic Launch) & Standalone Modern Browsers  
**Technology Stack**: React 19, TypeScript 7, Phaser 4.3, Vite 8, Vitest 5, Tailwind CSS 4, CrazyGames HTML5 SDK v3

---

## 1. Summary of Changes in Final Verification Build (from v1.0 PRC)

### Hardening, Hygiene & Resource Management
- **Metadata Cleanup (`metadata.json`)**: Removed stale unused `"MAJOR_CAPABILITY_SERVER_SIDE_GEMINI_API"` capability so project metadata accurately reflects a pure client-side HTML5 arcade game with zero AI/backend dependencies.
- **Audio Timer Disposal (`src/audio/audio-manager.ts`)**: Tracked all delayed synthesized SFX `setTimeout` handles via `scheduleTone()` and cleared them on `dispose()` to eliminate orphaned post-teardown audio callbacks.
- **Per-Frame GC Reduction (`src/systems/target-manager.ts`, `src/systems/projectile-manager.ts`)**: Replaced per-frame `.filter()` array allocations in `getActiveTargets()` and `getActiveProjectiles()` with reusable internal buffers while preserving exact gameplay behavior.

### Verification, Stress Coverage & Documentation
- **Expanded Automated Acceptance Suite (`src/tests/acceptance.test.ts` — `30 / 30` passing)**:
  - Added `FINAL-WEAPONS-ALL-5` covering all 5 weapon unlock thresholds (`1, 10, 25, 50, 100`), zero extra projectiles on switch, persistence across transitions, and strict 1-input = 1-projectile enforcement across every weapon.
  - Added `FINAL-STRESS-CYCLES` executing 10 consecutive level transitions, 10 restart cycles, 10 pause/resume cycles (verifying exact balanced `gameplayStart`/`gameplayStop` counts), and a simulated 15-minute (`900,000 ms`) continuous engine loop.
  - Added `FINAL-PROGRESSION-ACHIEVEMENTS-NO-DUP` verifying zero unlocks on failed 0-hit rounds, single-trigger achievements (`first-target-hit`, `perfect-round`), no duplicate unlocks on replay, and grenade cap `<= 5`.
  - Added `FINAL-VIEWPORTS-6-CLASSES` validating geometry, rail bounds, and upper-180° firing across all 6 desktop/tablet/mobile viewport classes (`1920×1080`, `1366×768`, `1024×768`, `768×1024`, `390×844`, `844×390`) including portrait/landscape orientation switches.
  - Added `FINAL-METADATA-SECURITY` verifying clean `metadata.json` capabilities.
- **Exact CrazyGames Cover Exports (`submission-assets/covers/`)**: Exported and visually verified exact portal dimensions—`1920×1080` landscape, `800×1200` portrait, and `800×800` square—with original masters archived in `submission-assets/covers/masters/`.
- **Complete Verification Evidence Pack (`docs/`)**:
  - `docs/BUILD_VERIFICATION_REPORT.md`
  - `docs/CRAZYGAMES_SDK_VERIFICATION.md`
  - `docs/RUNTIME_QA_REPORT.md`
  - `docs/LEVEL_VALIDATION_TRACKER.md`
  - `docs/CRAZYGAMES_SUBMISSION_METADATA.md`
  - `docs/FINAL_RELEASE_READINESS.md`
- **Final Release Archives**:
  - `BlinkFireShot-v1.0-Release-Source.zip` (clean reproducible source with canonical `package-lock.json`; excludes `node_modules/`, `dist/`, `.git/`, `bun.lock`, temporary files, and archives)
  - `BlinkFireShot-v1.0-CrazyGames-Distribution.zip` (upload-ready `dist/` bundle with `index.html` at root and relative `./assets/...` paths)

*(Preserves all prior v1.0 PRC hardening: CrazyGames SDK v3 initialization timeout/race guards, `SDK.data` guest/logged-in saves with migration-marker verification, standalone LocalStorage fallback, AudioContext gesture/interruption recovery, zero external fonts, and zero custom fullscreen control.)*

---

## 2. Reproducible Build & Verification Commands

```bash
npm ci
npm run lint
npm run test
npm run build
npm run preview
```

---

## 3. Items Remaining Before CrazyGames Portal Submission

1. **Live CrazyGames Preview / QA Tool Validation**: Upload `BlinkFireShot-v1.0-CrazyGames-Distribution.zip` to the CrazyGames Developer Portal Preview with **Progress Save** enabled and complete `docs/CRAZYGAMES_SDK_VERIFICATION.md` Section 4.
2. **Real Browser & Physical Mobile QA**: Run `docs/RUNTIME_QA_REPORT.md` Section 3 across desktop browsers and physical iOS/Android devices (no browser binary or mobile hardware exists in this build container).
3. **Gameplay Screenshots & Preview Videos**: Capture real screenshots and mandatory silent `16:9` & `2:3` preview videos (`<= 20s`, `<= 50 MB`, no audio) directly from the running `dist/` build.
4. **Human Level Playtesting**: All 500 generated levels are **`Structurally validated` / `Not played`** (`balanceMetadata.testStatus = 'pending-playtest'`); execute the prioritized 135-level playtest queue in `docs/LEVEL_VALIDATION_TRACKER.md`.
5. **Product-Owner Sign-Off**: Trademark/domain clearance for provisional name `BlinkFireShot`, confirmation of non-lethal arcade-tag visuals, optional retouch of the subtle `180°` callout on the `800×800` square cover, and confirmation of provisional weapon/progression defaults.
