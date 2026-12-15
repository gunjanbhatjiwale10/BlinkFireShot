# BlinkFireShot — M0 Build Verification Report

**Milestone:** M0 — Workstream B (Clean Dependency Installation & Build)  
**Verification Date (UTC):** `2026-12-15`  
**Isolated Working Copy Path:** `/tmp/bfs-m0-clean` (copied directly from current source excluding `node_modules/`, `dist/`, `.git/`, `.aistudio/`, `qa-evidence/`, `bun.lock`, and `*.zip`; removed after verification)

---

## 1. Environment & Toolchain Versions

| Tool | Exact Command | Observed Output |
|---|---|---|
| Node.js | `node -v` | `v22.24.0` |
| npm | `npm -v` | `10.9.9` |
| Lockfile | `package-lock.json` | `lockfileVersion: 3` (`23,861` bytes, canonical sole lockfile) |

---

## 2. Exact Clean-Copy Execution Log

| Step | Exact Command | Exit Code | Key Output & Timing |
|---|---|---:|---|
| 1. Clean Install | `npm --prefix /tmp/bfs-m0-clean ci --no-audit --no-fund` | `0` | `added 61 packages in 16s` (zero peer/resolution errors; lockfile valid) |
| 2. TypeScript Check | `npm --prefix /tmp/bfs-m0-clean run lint` (`tsc --noEmit`) | `0` | Zero TypeScript errors or warnings |
| 3. Automated Tests | `npm --prefix /tmp/bfs-m0-clean test` (`vitest run`) | `0` | `2 passed (2)` test files, **`37 passed (37)`** tests in `1.96s` (`src/tests/acceptance.test.ts`: `32/32`, `src/tests/v11-consolidation.test.ts`: `5/5`) |
| 4. Production Build | `npm --prefix /tmp/bfs-m0-clean run build` (`vite build`) | `0` | `vite v8.4.2`, `1704 modules transformed`, built in `1.38s` |

---

## 3. Clean Production Build Output (`dist/`)

| Output File | Raw Size | Gzip Size | Notes |
|---|---:|---:|---|
| `dist/index.html` | `1,353` bytes (`1.35 kB`) | `0.61 kB` | Uses relative `./assets/...` paths (`base: './'`) and loads CrazyGames SDK v3 before app bundle |
| `dist/assets/index-Cc68sRvY.css` | `49,264` bytes (`49.26 kB`) | `8.73 kB` | Compiled Tailwind CSS v4 bundle; zero external font imports |
| `dist/assets/index-DL8DpZ7v.js` | `2,263,902` bytes (`2,263.90 kB`) | `604.95 kB` | Minified React 19 + Phaser 4.3 + game engine bundle |

### Non-Blocking Build Advisory
- Vite emitted its standard chunk-size advisory (`Some chunks are larger than 500 kB after minification`) because Phaser 4.3 is bundled inside the main JS chunk (`~605 kB` gzipped). This is normal for a Phaser HTML5 game and well within CrazyGames Basic Launch size limits. Optional manual vendor chunk splitting (`phaser` vs app code) may be considered during v1.2 optimization if desired, with zero recurring cost.

---

## 4. Lockfile Hygiene Observation
- In the AI Studio container workspace, container tooling occasionally generates a stray `bun.lock` file when platform build tasks run. Removing `bun.lock` restores single-lockfile compliance (`package-lock.json` only), which is actively enforced by test `PRC-P1-5 & 8` in `src/tests/acceptance.test.ts`.
- **Verdict:** Workstream B **PASS** — clean installation, strict type checking, full automated test execution, and production compilation are 100% reproducible with exit code `0`.
