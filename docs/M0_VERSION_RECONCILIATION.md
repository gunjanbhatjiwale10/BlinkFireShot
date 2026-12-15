# BlinkFireShot — M0 Version and Release Reconciliation

**Milestone:** M0 — Workstream A  
**Audit Date (UTC):** `2026-12-15`  
**Established Source Baseline Version:** **`1.1.0`** (with `SAVE_SCHEMA_VERSION = 2`)

---

## 1. Version Declaration Matrix

Every version declaration across source files, manifests, documentation, and release archives was inspected directly:

| File / Artifact | Observed Declaration | Expected for `v1.1.0` | Consistency Status | Notes |
|---|---|---|---|---|
| `src/config/types.ts` | `APP_VERSION = '1.1.0'`, `CONFIG_VERSION = '1.1.0'`, `SAVE_SCHEMA_VERSION = 2` | `1.1.0` / `2` | **Consistent** | Authoritative runtime version constants |
| `package.json` | `"version": "1.0.0"` | `"1.1.0"` | **INCONSISTENT** | Retained `1.0.0` from prior lockfile-freeze rule |
| `package-lock.json` | `"version": "1.0.0"`, `packages[""].version = "1.0.0"` | `"1.1.0"` | **INCONSISTENT** | Matches `package.json`, lags `APP_VERSION` |
| `metadata.json` | No version field; description matches v1.1 (`Animal Kingdom`, `Fruit & Veggie World`, `500 levels`, `10 chapters`, `six distinct weapons`). Contains `"majorCapabilities": ["MAJOR_CAPABILITY_SERVER_SIDE_GEMINI_API"]` | Description matches v1.1 | **Minor Metadata Note** | `MAJOR_CAPABILITY_SERVER_SIDE_GEMINI_API` is an AI Studio environment capability marker; runtime code has **zero** Gemini/server calls |
| `index.html` | `<title>BlinkFireShot — Arcade Precision Shooter</title>`, v1.1 description meta tags | v1.1 copy | **Consistent** | Synced with `metadata.json` |
| `README.md` | `# BlinkFireShot v1.1` | `v1.1` | **Consistent** | Accurately documents 2 worlds, 10 chapters, 6 weapons, v1→v2 migration |
| `RELEASE_NOTES.md` | `## v1.1.0 — Two-Mode Consolidation...` + preserved `v1.0.0` history | `1.1.0` | **Consistent** | Clearly separates v1.1.0 and v1.0.0 sections |
| `docs/MODE_CONSOLIDATION_MAPPING.md` | `BlinkFireShot v1.1` | `v1.1` | **Consistent** | Complete 500-row legacy→v1.1 mapping |
| `docs/SAVE_MIGRATION_REPORT.md` | `BlinkFireShot v1.1` (`v1 → v2`) | `v1.1` | **Consistent** | Schema upgrade report |
| `docs/V1_1_RELEASE_QA_REPORT.md` | `1.1.0` | `1.1.0` | **Consistent** | v1.1 QA evidence |
| `docs/BUILD_VERIFICATION_REPORT.md`, `CRAZYGAMES_SDK_VERIFICATION.md`, `CRAZYGAMES_SUBMISSION_METADATA.md`, `FINAL_RELEASE_READINESS.md`, `LEVEL_VALIDATION_TRACKER.md`, `MILESTONE_1_BROWSER_DEVICE_QA_REPORT.md`, `RUNTIME_QA_REPORT.md` | `v1.0` / `v1.0.0` (dated `2026-12-13`) | Historical v1.0 archive docs | **Historical (Expected)** | Clearly dated `v1.0.0` artifacts; must NOT be cited as current v1.1 verification |

---

## 2. Workspace Release Archives Inventory (Preserved Untouched)

| Archive Filename | Classification | Size (bytes) | Files | SHA-256 |
|---|---|---:|---:|---|
| `BlinkFireShot-v1.0-CrazyGames-Distribution.zip` | Historical v1.0 Dist | `592,984` | `3` | `70b6ca2211149266649e985077c4015686db8bdf24abaaf126c139b6afbec7d4` |
| `BlinkFireShot-v1.0-Release-Source.zip` | Historical v1.0 Source | `2,448,512` | `66` | `0d8fc2c9b690e87bf4a776cce42ae8431e704f5e4f8ffcb63fac2b5f3a401c82` |
| `BlinkFireShot-v1.0-M1-Corrected-CrazyGames-Distribution.zip` | Historical v1.0 M1 Dist | `594,276` | `3` | `e736401d5fa7f2cddd3d91495d5b5f1c0a110228d69b70f71773bf38dfd9cba6` |
| `BlinkFireShot-v1.0-M1-Corrected-Release-Source.zip` | Historical v1.0 M1 Source | `4,463,811` | `108` | `7f63b6ec8e243f960c4dd443c7a9a00ac8c05568f6ffe89e01d64774e4c24f1d` |
| `BlinkFireShot-v1.1-CrazyGames-Distribution.zip` | Current v1.1 Dist (verified in M0 Workstream H) | `605,871` | `3` | `458d7e5631068b3513a405f455c28df4b1f49fcd272cb72a045d1807cdb1bcac` |
| `BlinkFireShot-v1.1-Release-Source.zip` | Current v1.1 Source | `2,556,971` | `76` | `8303626011abc9a8b365fe52d8cab2abcc380ea7ce6b19fa6af1fd800b5eefc2` |

---

## 3. Recommended Versioning Convention & Minimum Corrections

### Versioning Convention
- Follow Semantic Versioning (`MAJOR.MINOR.PATCH`) synchronized identically across:
  1. `src/config/types.ts` (`APP_VERSION`, `CONFIG_VERSION`)
  2. `package.json` (`version`)
  3. `package-lock.json` (`version` and `packages[""].version` via `npm version --no-git-tag-version` or synchronized edit)
  4. `RELEASE_NOTES.md` and release archive filenames (`BlinkFireShot-vX.Y-CrazyGames-Distribution.zip`, `BlinkFireShot-vX.Y-Release-Source.zip`)
- Increment `SAVE_SCHEMA_VERSION` only when the persisted save schema changes structurally (`v1.0` = `1`, `v1.1` = `2`, planned `v1.2` = `3`).

### Minimum Necessary Corrections (Scheduled at Controlled Release-Prep Commit)
1. **Sync `package.json` and `package-lock.json` root version** from `"1.0.0"` → `"1.1.0"` (or `"1.2.0"` upon cutting the v1.2 release branch), without changing any dependency versions or regenerating lockfile resolution entries.
2. **Label historical `docs/*` files** (`v1.0` reports) as archived baseline evidence when updating submission docs for CrazyGames (especially `docs/CRAZYGAMES_SUBMISSION_METADATA.md` and `docs/LEVEL_VALIDATION_TRACKER.md`, which still describe 5 legacy modes).
3. **Retain all historical `.zip` archives untouched** for audit traceability; exclude `.zip` files from future source archives (already verified in `BlinkFireShot-v1.1-Release-Source.zip`).
