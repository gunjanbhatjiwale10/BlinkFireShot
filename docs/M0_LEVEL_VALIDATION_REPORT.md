# BlinkFireShot — M0 Level Validation Report

**Milestone:** M0 — Workstream C (Campaign and Level Validation)  
**Verification Date (UTC):** `2026-12-15`  
**Verification Method:** Direct TypeScript execution via `npx tsx` importing `validateConfigurations()`, `GAME_MODES`, `ALL_LEVELS`, `LEVELS_BY_MODE`, `getLevelDefinition()`, `getChapterForLevel()`, `TARGET_CATALOG`, and `ALL_LEGACY_LEVEL_MAPPINGS`.

---

## 1. Machine-Verifiable Summary

```json
{
  "validatorResult": {
    "valid": true,
    "errors": [],
    "summary": {
      "modeCount": 2,
      "chapterCount": 10,
      "levelCount": 500,
      "targetCount": 33,
      "weaponCount": 6
    }
  },
  "totalModes": 2,
  "modeIds": ["animal-kingdom", "fruit-veggie-world"],
  "totalLevels": 500,
  "uniqueLevelIds": 500,
  "targetsByMode": {
    "animal-kingdom": 17,
    "fruit-veggie-world": 16
  },
  "legacyMappingEntries": 500,
  "uniqueLegacyLevelIds": 500,
  "unreachableOrMismatchedLevels": 0,
  "invalidObjectiveOrResourceLevels": 0
}
```

---

## 2. Campaign A — Animal Kingdom (`animal-kingdom`)

- **Total Levels:** `250` (contiguous `1..250`: `true`)
- **Total Chapters:** `5` (`50` levels per chapter)
- **Target Pool:** `17` wildlife archetypes (`6` Herbivores + `6` Carnivores + `5` Omnivores)

| Ch # | Chapter Name | Level Range | Count | Range Valid | All Targets Valid | Target Categories Present | Legacy Source Count | Playtest Status |
|---:|---|---|---:|:---:|:---:|---|---:|---|
| 1 | Green Forest | `1–50` | `50` | `true` | `true` | `herbivores, omnivores` | `50` (`herbivores-001..030` + `omnivores-001..020`) | `50` `pending-playtest` |
| 2 | Savannah Adventure | `51–100` | `50` | `true` | `true` | `herbivores` | `50` (`herbivores-031..080`) | `50` `pending-playtest` |
| 3 | Wild Jungle | `101–150` | `50` | `true` | `true` | `omnivores` | `50` (`omnivores-021..070`) | `50` `pending-playtest` |
| 4 | Arctic Frontier | `151–200` | `50` | `true` | `true` | `carnivores` | `50` (`carnivores-001..050`) | `50` `pending-playtest` |
| 5 | Animal Kingdom Finale | `201–250` | `50` | `true` | `true` | `carnivores, herbivores, omnivores` | `100` (`carnivores-051..100` paired with `herbivores-081..100` & `omnivores-071..100`) | `50` `pending-playtest` |
| **Total** | **5 Chapters** | **`1–250`** | **`250`** | **`true`** | **`true`** | **All 3 legacy animal categories** | **`300` legacy levels preserved** | **`250` `pending-playtest`** |

---

## 3. Campaign B — Fruit & Veggie World (`fruit-veggie-world`)

- **Total Levels:** `250` (contiguous `1..250`: `true`)
- **Total Chapters:** `5` (`50` levels per chapter)
- **Target Pool:** `16` harvest archetypes (`8` Fruits + `8` Vegetables)

| Ch # | Chapter Name | Level Range | Count | Range Valid | All Targets Valid | Target Categories Present | Legacy Source Count | Playtest Status |
|---:|---|---|---:|:---:|:---:|---|---:|---|
| 1 | Sunny Orchard | `1–50` | `50` | `true` | `true` | `fruits` | `50` (`fruits-001..050`) | `50` `pending-playtest` |
| 2 | Tropical Paradise | `51–100` | `50` | `true` | `true` | `fruits` | `50` (`fruits-051..100`) | `50` `pending-playtest` |
| 3 | Vegetable Farm | `101–150` | `50` | `true` | `true` | `vegetables` | `50` (`vegetables-001..050`) | `50` `pending-playtest` |
| 4 | Harvest Valley | `151–200` | `50` | `true` | `true` | `vegetables` | `50` (`vegetables-051..100`) | `50` `pending-playtest` |
| 5 | Fantasy Garden Finale | `201–250` | `50` | `true` | `true` | `fruits, vegetables` | `0` (`50` newly allocated mixed Finale levels) | `50` `pending-playtest` |
| **Total** | **5 Chapters** | **`1–250`** | **`250`** | **`true`** | **`true`** | **Both legacy harvest categories** | **`200` legacy + `50` Finale expansion** | **`250` `pending-playtest`** |

---

## 4. Integrity & Reachability Checks

- **Duplicate or missing level IDs:** `0` (`500` unique IDs: `animal-kingdom-001..250` and `fruit-veggie-world-001..250`).
- **Invalid chapter references:** `0` (`getChapterForLevel(modeId, n)` matches `level.chapterId` and `level.chapterNumber` for all `500` levels).
- **Unreachable campaign levels:** `0` (every level `1..250` is retrievable via `getLevelDefinition()` and unlocks sequentially as prior levels complete).
- **Invalid objectives or resource bounds:** `0` (`requiredHits >= 1`, `ammoTotal >= requiredHits`, `startingGrenades <= 5` on all `500` levels).
- **Human Playtest Status Transparency:** All `500` generated levels accurately retain `balanceMetadata.testStatus = 'pending-playtest'` until human playtesting is recorded.
- **Verdict:** Workstream C **PASS**.
