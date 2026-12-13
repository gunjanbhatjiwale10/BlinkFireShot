# BlinkFireShot v1.0 — Build Verification Report

**Project**: BlinkFireShot  
**Release**: `v1.0.0` (Final Verification, QA & CrazyGames Submission Build)  
**Verification Date (UTC)**: `2026-12-13T18:15:24Z`  
**Build Environment**: Linux x86_64 container, Node.js + npm (canonical `package-lock.json`), Vite `v8.4.2`, TypeScript `7.0.2`, Vitest `5.1.2`  
**Release Status Label**: **`Locally Verified — CrazyGames Host Verification Pending`**

---

## 1. Executed Build & Verification Commands

All commands below were executed directly in the workspace root (`/app/applet`) after applying all final hardening fixes and expanded automated tests.

| # | Command | Result | Summary Output |
|---|---|---|---|
| 1 | `rm -rf node_modules dist && npm ci` | **PASS** | `added 61 packages, and audited 68 packages in 10s` — `found 0 vulnerabilities`. Reproducible install from canonical `package-lock.json`. |
| 2 | `npm run lint` (`tsc --noEmit`) | **PASS** | `0` TypeScript errors, `0` warnings. |
| 3 | `npm run test` (`vitest run`) | **PASS** | `Test Files 1 passed (1)` — `Tests 30 passed (30)` in `1.66s`. |
| 4 | `npm run build` (`vite build`) | **PASS** | `1701 modules transformed`, built in `1.65s`, relative `./assets/...` paths, zero source maps. |
| 5 | `npm audit --omit=dev` | **PASS** | `found 0 vulnerabilities` across production dependencies. |
| 6 | Local production preview & extracted ZIP HTTP probe | **PASS** | Extracted `BlinkFireShot-v1.0-CrazyGames-Distribution.zip` (`592,984 B`, 3 files) to `/tmp/bfs_dist_verify`; verified HTTP `200` for `/`, `/assets/index-je7LVlwG.js`, and `/assets/index-CU2sl6Eg.css`, SDK v3 script order, and zero dev/sourcemap files. |

---

## 2. Production Bundle Inventory (`dist/`)

The production build outputs strictly **3 files** (zero `.map` source maps, zero test files, zero dev assets, zero external font requests):

| File | Uncompressed Size | Gzipped Size | Role |
|---|---:|---:|---|
| `dist/index.html` | `1.24 kB` | `0.58 kB` | Entry HTML with official CrazyGames HTML5 SDK v3 `<script>` and relative `./assets/...` references |
| `dist/assets/index-CU2sl6Eg.css` | `40.00 kB` | `7.57 kB` | Tailwind CSS 4 compiled stylesheet (system font stack only) |
| `dist/assets/index-je7LVlwG.js` | `2,200.61 kB` | `593.29 kB` | Bundled React 19 + Phaser 4.3 + BlinkFireShot game code & data |
| **Total (`dist/`)** | **~2.24 MB** | **601.44 kB** | Well within CrazyGames HTML5 initial download limits |

Note: Vite emits a standard informational notice that the Phaser + React main chunk exceeds 500 kB (`2.20 MB` raw / `593.29 kB` gzipped). Because Phaser 4.3 accounts for the majority of the single-file runtime bundle and the total gzipped payload is `601.40 kB` (with all sprites and audio generated procedurally at zero asset-download cost), initial load size remains compact.

---

## 3. Defects Found & Fixed During Final Verification

| # | Area | Finding | Fix Applied | Re-Test Result |
|---|---|---|---|---|
| 1 | `metadata.json` | Contained unused template capability `"MAJOR_CAPABILITY_SERVER_SIDE_GEMINI_API"` despite BlinkFireShot making zero AI/Gemini calls. | Cleared `"majorCapabilities": []` in `metadata.json` and added automated test `FINAL-METADATA-SECURITY` to guard against regressions. | **PASS** |
| 2 | `src/audio/audio-manager.ts` | Delayed SFX `setTimeout` callbacks (`playReload`, `playGrenade`, `playLevelComplete`, `playLevelFail`) were not tracked or cleared on `dispose()`. | Routed all delayed SFX timers through `scheduleTone()` backed by a tracked `Set<ReturnType<typeof setTimeout>>` cleared on `dispose()`. | **PASS** |
| 3 | `src/systems/target-manager.ts` & `src/systems/projectile-manager.ts` | `getActiveTargets()` and `getActiveProjectiles()` allocated a fresh array via `.filter()` on every frame call. | Replaced per-frame `.filter()` allocations with reusable internal `activeBuffer` arrays while preserving behavior. | **PASS** |
| 4 | New test assertions (initial run: `27 passed, 3 failed`) | (a) `FINAL-WEAPONS-ALL-5` assumed zero mid-flight projectiles before reload/switch in loop iteration 2; (b) `FINAL-PROGRESSION-ACHIEVEMENTS-NO-DUP` checked `'first-hit'` instead of actual ID `'first-target-hit'`; (c) Container runtime auto-regenerated `bun.lock` between turns, failing `PRC-P1-5 & 8`. | Fixed test assertions to measure delta projectiles across switch and actual `'first-target-hit'` ID; removed `bun.lock` prior to verification and explicitly excluded `bun.lock` from `BlinkFireShot-v1.0-Release-Source.zip`. | **PASS (`30/30`)** |

### Container Runtime Lockfile Note
The Google AI Studio container environment may automatically regenerate a root `bun.lock` file between container sessions. `package-lock.json` is the sole authoritative lockfile for BlinkFireShot; `bun.lock` is explicitly excluded from `BlinkFireShot-v1.0-Release-Source.zip`, and operators building from a fresh extraction of the source archive will see only `package-lock.json`.

---

## 4. Static Security, Dependency & Asset Path Audit

- **Secrets & Keys**: Zero API keys, tokens, credentials, or `GEMINI_API_KEY` references in `src/`, `index.html`, `metadata.json`, or `vite.config.ts`.
- **External URLs**: Only `https://sdk.crazygames.com/crazygames-sdk-v3.js` in `index.html`. Zero external font CDNs, zero third-party ad SDKs, zero external analytics, zero backend endpoints.
- **Unsafe DOM / Script Patterns**: Zero uses of `dangerouslySetInnerHTML`, `innerHTML`, `eval`, `new Function`, or `document.write`.
- **Relative Asset Paths**: Confirmed `vite.config.ts` sets `base: './'` and `dist/index.html` references `./assets/index-je7LVlwG.js` and `./assets/index-CU2sl6Eg.css`.
- **Production Vulnerabilities**: `npm audit --omit=dev` reported `0` vulnerabilities.

---

## 5. Checks NOT Executed Due to Environment Limitations

The following build-runtime checks **could not be executed** in this Linux build container because no browser binary (`chromium`, `chrome`, `firefox`, `webkit`) or Playwright/Puppeteer runtime is installed:

- **NOT TESTED**: Real browser console error / warning inspection while launching `dist/`.
- **NOT TESTED**: Real browser DevTools Network tab verification (confirming zero failed requests / 404s during live gameplay).
- **NOT TESTED**: Real WebGL/Canvas rendering & Web Audio playback verification in Chromium, Firefox, Safari, iOS Safari, and Android Chrome.

These checks are tracked explicitly in `docs/RUNTIME_QA_REPORT.md` and `docs/FINAL_RELEASE_READINESS.md` and must be executed by a human operator before CrazyGames submission.
