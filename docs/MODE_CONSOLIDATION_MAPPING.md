# BlinkFireShot v1.1 — Mode Consolidation & 500-Level Migration Mapping

## 1. Executive Summary

BlinkFireShot v1.1 consolidates the 5 legacy v1.0 modes (`herbivores`, `carnivores`, `omnivores`, `fruits`, `vegetables` — 100 levels each, 500 total) into **2 primary modes** (`animal-kingdom` and `fruit-veggie-world`), each organized into **5 illustrated chapters × 50 levels = 250 levels per mode (500 levels total)**.

- **Shared Gameplay Engine**: Both modes execute through the single shared `GameplayEngine` and data-driven level architecture.
- **Zero Silent Deletion**: Every single one of the 500 legacy level IDs is explicitly mapped and preserved.
- **Target Catalog Preserved**: All 33 targets (17 animal targets + 16 fruit/veggie targets) retain their exact HP, collision radius, speed range, point value, movement paths, and sprite textures.

## 2. Explicit Resolution of the 300→250 and 200→250 Allocation Conflict

Legacy v1.0 allocated **300 levels** across the three animal modes (`herbivores` 100 + `carnivores` 100 + `omnivores` 100) and **200 levels** across the two produce modes (`fruits` 100 + `vegetables` 100), whereas v1.1 specifies **250 levels** for Animal Kingdom and **250 levels** for Fruit & Veggie World.

### Animal Kingdom (300 Legacy Levels → 250 Levels)
| Chapter | New Level Range | Legacy Primary Source (1:1) | Paired Finale Merge (Resolves 50 Surplus) |
| --- | --- | --- | --- |
| Ch 1: Green Forest | `animal-kingdom-001` .. `animal-kingdom-050` | `herbivores-001..030` (L1–30), `omnivores-001..020` (L31–50) | — |
| Ch 2: Savannah Adventure | `animal-kingdom-051` .. `animal-kingdom-100` | `herbivores-031..080` (L51–100) | — |
| Ch 3: Wild Jungle | `animal-kingdom-101` .. `animal-kingdom-150` | `omnivores-021..070` (L101–150) | — |
| Ch 4: Arctic Frontier | `animal-kingdom-151` .. `animal-kingdom-200` | `carnivores-001..050` (L151–200) | — |
| Ch 5: Animal Kingdom Finale | `animal-kingdom-201` .. `animal-kingdom-250` | `carnivores-051..100` (L201–250) | `herbivores-081..100` → L201–220; `omnivores-071..100` → L221–250 (blended target pools + max-score/max-accuracy save merge) |

### Fruit & Veggie World (200 Legacy Levels → 250 Levels)
| Chapter | New Level Range | Legacy Primary Source (1:1) | Expansion Notes |
| --- | --- | --- | --- |
| Ch 1: Sunny Orchard | `fruit-veggie-world-001` .. `fruit-veggie-world-050` | `fruits-001..050` (L1–50) | Exact 1:1 preservation |
| Ch 2: Tropical Paradise | `fruit-veggie-world-051` .. `fruit-veggie-world-100` | `fruits-051..100` (L51–100) | Exact 1:1 preservation |
| Ch 3: Vegetable Farm | `fruit-veggie-world-101` .. `fruit-veggie-world-150` | `vegetables-001..050` (L101–150) | Exact 1:1 preservation |
| Ch 4: Harvest Valley | `fruit-veggie-world-151` .. `fruit-veggie-world-200` | `vegetables-051..100` (L151–200) | Exact 1:1 preservation |
| Ch 5: Fantasy Garden Finale | `fruit-veggie-world-201` .. `fruit-veggie-world-250` | *(50 newly allocated mixed Finale levels)* | Combines all 16 Fruit + Vegetable targets using shared deterministic difficulty & fairness curves |

## 3. Target Category Consolidation

- **Animal Kingdom** (`animal-kingdom`): consolidates `herbivores`, `carnivores`, `omnivores` across 5 chapters (Green Forest, Savannah Adventure, Wild Jungle, Arctic Frontier, Animal Kingdom Finale).
- **Fruit & Veggie World** (`fruit-veggie-world`): consolidates `fruits`, `vegetables` across 5 chapters (Sunny Orchard, Tropical Paradise, Vegetable Farm, Harvest Valley, Fantasy Garden Finale).

## 4. Complete 500-Level Legacy → v1.1 Mapping Tables

### Legacy Mode: `herbivores` (100 levels)

| Legacy Level ID | New Mode | Chapter | Ch. Level | New Level ID | Allocation Type |
| --- | --- | --- | --- | --- | --- |
| `herbivores-001` | `animal-kingdom` | Ch 1: Green Forest | 1/50 | `animal-kingdom-001` | 1-to-1-primary |
| `herbivores-002` | `animal-kingdom` | Ch 1: Green Forest | 2/50 | `animal-kingdom-002` | 1-to-1-primary |
| `herbivores-003` | `animal-kingdom` | Ch 1: Green Forest | 3/50 | `animal-kingdom-003` | 1-to-1-primary |
| `herbivores-004` | `animal-kingdom` | Ch 1: Green Forest | 4/50 | `animal-kingdom-004` | 1-to-1-primary |
| `herbivores-005` | `animal-kingdom` | Ch 1: Green Forest | 5/50 | `animal-kingdom-005` | 1-to-1-primary |
| `herbivores-006` | `animal-kingdom` | Ch 1: Green Forest | 6/50 | `animal-kingdom-006` | 1-to-1-primary |
| `herbivores-007` | `animal-kingdom` | Ch 1: Green Forest | 7/50 | `animal-kingdom-007` | 1-to-1-primary |
| `herbivores-008` | `animal-kingdom` | Ch 1: Green Forest | 8/50 | `animal-kingdom-008` | 1-to-1-primary |
| `herbivores-009` | `animal-kingdom` | Ch 1: Green Forest | 9/50 | `animal-kingdom-009` | 1-to-1-primary |
| `herbivores-010` | `animal-kingdom` | Ch 1: Green Forest | 10/50 | `animal-kingdom-010` | 1-to-1-primary |
| `herbivores-011` | `animal-kingdom` | Ch 1: Green Forest | 11/50 | `animal-kingdom-011` | 1-to-1-primary |
| `herbivores-012` | `animal-kingdom` | Ch 1: Green Forest | 12/50 | `animal-kingdom-012` | 1-to-1-primary |
| `herbivores-013` | `animal-kingdom` | Ch 1: Green Forest | 13/50 | `animal-kingdom-013` | 1-to-1-primary |
| `herbivores-014` | `animal-kingdom` | Ch 1: Green Forest | 14/50 | `animal-kingdom-014` | 1-to-1-primary |
| `herbivores-015` | `animal-kingdom` | Ch 1: Green Forest | 15/50 | `animal-kingdom-015` | 1-to-1-primary |
| `herbivores-016` | `animal-kingdom` | Ch 1: Green Forest | 16/50 | `animal-kingdom-016` | 1-to-1-primary |
| `herbivores-017` | `animal-kingdom` | Ch 1: Green Forest | 17/50 | `animal-kingdom-017` | 1-to-1-primary |
| `herbivores-018` | `animal-kingdom` | Ch 1: Green Forest | 18/50 | `animal-kingdom-018` | 1-to-1-primary |
| `herbivores-019` | `animal-kingdom` | Ch 1: Green Forest | 19/50 | `animal-kingdom-019` | 1-to-1-primary |
| `herbivores-020` | `animal-kingdom` | Ch 1: Green Forest | 20/50 | `animal-kingdom-020` | 1-to-1-primary |
| `herbivores-021` | `animal-kingdom` | Ch 1: Green Forest | 21/50 | `animal-kingdom-021` | 1-to-1-primary |
| `herbivores-022` | `animal-kingdom` | Ch 1: Green Forest | 22/50 | `animal-kingdom-022` | 1-to-1-primary |
| `herbivores-023` | `animal-kingdom` | Ch 1: Green Forest | 23/50 | `animal-kingdom-023` | 1-to-1-primary |
| `herbivores-024` | `animal-kingdom` | Ch 1: Green Forest | 24/50 | `animal-kingdom-024` | 1-to-1-primary |
| `herbivores-025` | `animal-kingdom` | Ch 1: Green Forest | 25/50 | `animal-kingdom-025` | 1-to-1-primary |
| `herbivores-026` | `animal-kingdom` | Ch 1: Green Forest | 26/50 | `animal-kingdom-026` | 1-to-1-primary |
| `herbivores-027` | `animal-kingdom` | Ch 1: Green Forest | 27/50 | `animal-kingdom-027` | 1-to-1-primary |
| `herbivores-028` | `animal-kingdom` | Ch 1: Green Forest | 28/50 | `animal-kingdom-028` | 1-to-1-primary |
| `herbivores-029` | `animal-kingdom` | Ch 1: Green Forest | 29/50 | `animal-kingdom-029` | 1-to-1-primary |
| `herbivores-030` | `animal-kingdom` | Ch 1: Green Forest | 30/50 | `animal-kingdom-030` | 1-to-1-primary |
| `herbivores-031` | `animal-kingdom` | Ch 2: Savannah Adventure | 1/50 | `animal-kingdom-051` | 1-to-1-primary |
| `herbivores-032` | `animal-kingdom` | Ch 2: Savannah Adventure | 2/50 | `animal-kingdom-052` | 1-to-1-primary |
| `herbivores-033` | `animal-kingdom` | Ch 2: Savannah Adventure | 3/50 | `animal-kingdom-053` | 1-to-1-primary |
| `herbivores-034` | `animal-kingdom` | Ch 2: Savannah Adventure | 4/50 | `animal-kingdom-054` | 1-to-1-primary |
| `herbivores-035` | `animal-kingdom` | Ch 2: Savannah Adventure | 5/50 | `animal-kingdom-055` | 1-to-1-primary |
| `herbivores-036` | `animal-kingdom` | Ch 2: Savannah Adventure | 6/50 | `animal-kingdom-056` | 1-to-1-primary |
| `herbivores-037` | `animal-kingdom` | Ch 2: Savannah Adventure | 7/50 | `animal-kingdom-057` | 1-to-1-primary |
| `herbivores-038` | `animal-kingdom` | Ch 2: Savannah Adventure | 8/50 | `animal-kingdom-058` | 1-to-1-primary |
| `herbivores-039` | `animal-kingdom` | Ch 2: Savannah Adventure | 9/50 | `animal-kingdom-059` | 1-to-1-primary |
| `herbivores-040` | `animal-kingdom` | Ch 2: Savannah Adventure | 10/50 | `animal-kingdom-060` | 1-to-1-primary |
| `herbivores-041` | `animal-kingdom` | Ch 2: Savannah Adventure | 11/50 | `animal-kingdom-061` | 1-to-1-primary |
| `herbivores-042` | `animal-kingdom` | Ch 2: Savannah Adventure | 12/50 | `animal-kingdom-062` | 1-to-1-primary |
| `herbivores-043` | `animal-kingdom` | Ch 2: Savannah Adventure | 13/50 | `animal-kingdom-063` | 1-to-1-primary |
| `herbivores-044` | `animal-kingdom` | Ch 2: Savannah Adventure | 14/50 | `animal-kingdom-064` | 1-to-1-primary |
| `herbivores-045` | `animal-kingdom` | Ch 2: Savannah Adventure | 15/50 | `animal-kingdom-065` | 1-to-1-primary |
| `herbivores-046` | `animal-kingdom` | Ch 2: Savannah Adventure | 16/50 | `animal-kingdom-066` | 1-to-1-primary |
| `herbivores-047` | `animal-kingdom` | Ch 2: Savannah Adventure | 17/50 | `animal-kingdom-067` | 1-to-1-primary |
| `herbivores-048` | `animal-kingdom` | Ch 2: Savannah Adventure | 18/50 | `animal-kingdom-068` | 1-to-1-primary |
| `herbivores-049` | `animal-kingdom` | Ch 2: Savannah Adventure | 19/50 | `animal-kingdom-069` | 1-to-1-primary |
| `herbivores-050` | `animal-kingdom` | Ch 2: Savannah Adventure | 20/50 | `animal-kingdom-070` | 1-to-1-primary |
| `herbivores-051` | `animal-kingdom` | Ch 2: Savannah Adventure | 21/50 | `animal-kingdom-071` | 1-to-1-primary |
| `herbivores-052` | `animal-kingdom` | Ch 2: Savannah Adventure | 22/50 | `animal-kingdom-072` | 1-to-1-primary |
| `herbivores-053` | `animal-kingdom` | Ch 2: Savannah Adventure | 23/50 | `animal-kingdom-073` | 1-to-1-primary |
| `herbivores-054` | `animal-kingdom` | Ch 2: Savannah Adventure | 24/50 | `animal-kingdom-074` | 1-to-1-primary |
| `herbivores-055` | `animal-kingdom` | Ch 2: Savannah Adventure | 25/50 | `animal-kingdom-075` | 1-to-1-primary |
| `herbivores-056` | `animal-kingdom` | Ch 2: Savannah Adventure | 26/50 | `animal-kingdom-076` | 1-to-1-primary |
| `herbivores-057` | `animal-kingdom` | Ch 2: Savannah Adventure | 27/50 | `animal-kingdom-077` | 1-to-1-primary |
| `herbivores-058` | `animal-kingdom` | Ch 2: Savannah Adventure | 28/50 | `animal-kingdom-078` | 1-to-1-primary |
| `herbivores-059` | `animal-kingdom` | Ch 2: Savannah Adventure | 29/50 | `animal-kingdom-079` | 1-to-1-primary |
| `herbivores-060` | `animal-kingdom` | Ch 2: Savannah Adventure | 30/50 | `animal-kingdom-080` | 1-to-1-primary |
| `herbivores-061` | `animal-kingdom` | Ch 2: Savannah Adventure | 31/50 | `animal-kingdom-081` | 1-to-1-primary |
| `herbivores-062` | `animal-kingdom` | Ch 2: Savannah Adventure | 32/50 | `animal-kingdom-082` | 1-to-1-primary |
| `herbivores-063` | `animal-kingdom` | Ch 2: Savannah Adventure | 33/50 | `animal-kingdom-083` | 1-to-1-primary |
| `herbivores-064` | `animal-kingdom` | Ch 2: Savannah Adventure | 34/50 | `animal-kingdom-084` | 1-to-1-primary |
| `herbivores-065` | `animal-kingdom` | Ch 2: Savannah Adventure | 35/50 | `animal-kingdom-085` | 1-to-1-primary |
| `herbivores-066` | `animal-kingdom` | Ch 2: Savannah Adventure | 36/50 | `animal-kingdom-086` | 1-to-1-primary |
| `herbivores-067` | `animal-kingdom` | Ch 2: Savannah Adventure | 37/50 | `animal-kingdom-087` | 1-to-1-primary |
| `herbivores-068` | `animal-kingdom` | Ch 2: Savannah Adventure | 38/50 | `animal-kingdom-088` | 1-to-1-primary |
| `herbivores-069` | `animal-kingdom` | Ch 2: Savannah Adventure | 39/50 | `animal-kingdom-089` | 1-to-1-primary |
| `herbivores-070` | `animal-kingdom` | Ch 2: Savannah Adventure | 40/50 | `animal-kingdom-090` | 1-to-1-primary |
| `herbivores-071` | `animal-kingdom` | Ch 2: Savannah Adventure | 41/50 | `animal-kingdom-091` | 1-to-1-primary |
| `herbivores-072` | `animal-kingdom` | Ch 2: Savannah Adventure | 42/50 | `animal-kingdom-092` | 1-to-1-primary |
| `herbivores-073` | `animal-kingdom` | Ch 2: Savannah Adventure | 43/50 | `animal-kingdom-093` | 1-to-1-primary |
| `herbivores-074` | `animal-kingdom` | Ch 2: Savannah Adventure | 44/50 | `animal-kingdom-094` | 1-to-1-primary |
| `herbivores-075` | `animal-kingdom` | Ch 2: Savannah Adventure | 45/50 | `animal-kingdom-095` | 1-to-1-primary |
| `herbivores-076` | `animal-kingdom` | Ch 2: Savannah Adventure | 46/50 | `animal-kingdom-096` | 1-to-1-primary |
| `herbivores-077` | `animal-kingdom` | Ch 2: Savannah Adventure | 47/50 | `animal-kingdom-097` | 1-to-1-primary |
| `herbivores-078` | `animal-kingdom` | Ch 2: Savannah Adventure | 48/50 | `animal-kingdom-098` | 1-to-1-primary |
| `herbivores-079` | `animal-kingdom` | Ch 2: Savannah Adventure | 49/50 | `animal-kingdom-099` | 1-to-1-primary |
| `herbivores-080` | `animal-kingdom` | Ch 2: Savannah Adventure | 50/50 | `animal-kingdom-100` | 1-to-1-primary |
| `herbivores-081` | `animal-kingdom` | Ch 5: Animal Kingdom Finale | 1/50 | `animal-kingdom-201` | paired-finale-merge |
| `herbivores-082` | `animal-kingdom` | Ch 5: Animal Kingdom Finale | 2/50 | `animal-kingdom-202` | paired-finale-merge |
| `herbivores-083` | `animal-kingdom` | Ch 5: Animal Kingdom Finale | 3/50 | `animal-kingdom-203` | paired-finale-merge |
| `herbivores-084` | `animal-kingdom` | Ch 5: Animal Kingdom Finale | 4/50 | `animal-kingdom-204` | paired-finale-merge |
| `herbivores-085` | `animal-kingdom` | Ch 5: Animal Kingdom Finale | 5/50 | `animal-kingdom-205` | paired-finale-merge |
| `herbivores-086` | `animal-kingdom` | Ch 5: Animal Kingdom Finale | 6/50 | `animal-kingdom-206` | paired-finale-merge |
| `herbivores-087` | `animal-kingdom` | Ch 5: Animal Kingdom Finale | 7/50 | `animal-kingdom-207` | paired-finale-merge |
| `herbivores-088` | `animal-kingdom` | Ch 5: Animal Kingdom Finale | 8/50 | `animal-kingdom-208` | paired-finale-merge |
| `herbivores-089` | `animal-kingdom` | Ch 5: Animal Kingdom Finale | 9/50 | `animal-kingdom-209` | paired-finale-merge |
| `herbivores-090` | `animal-kingdom` | Ch 5: Animal Kingdom Finale | 10/50 | `animal-kingdom-210` | paired-finale-merge |
| `herbivores-091` | `animal-kingdom` | Ch 5: Animal Kingdom Finale | 11/50 | `animal-kingdom-211` | paired-finale-merge |
| `herbivores-092` | `animal-kingdom` | Ch 5: Animal Kingdom Finale | 12/50 | `animal-kingdom-212` | paired-finale-merge |
| `herbivores-093` | `animal-kingdom` | Ch 5: Animal Kingdom Finale | 13/50 | `animal-kingdom-213` | paired-finale-merge |
| `herbivores-094` | `animal-kingdom` | Ch 5: Animal Kingdom Finale | 14/50 | `animal-kingdom-214` | paired-finale-merge |
| `herbivores-095` | `animal-kingdom` | Ch 5: Animal Kingdom Finale | 15/50 | `animal-kingdom-215` | paired-finale-merge |
| `herbivores-096` | `animal-kingdom` | Ch 5: Animal Kingdom Finale | 16/50 | `animal-kingdom-216` | paired-finale-merge |
| `herbivores-097` | `animal-kingdom` | Ch 5: Animal Kingdom Finale | 17/50 | `animal-kingdom-217` | paired-finale-merge |
| `herbivores-098` | `animal-kingdom` | Ch 5: Animal Kingdom Finale | 18/50 | `animal-kingdom-218` | paired-finale-merge |
| `herbivores-099` | `animal-kingdom` | Ch 5: Animal Kingdom Finale | 19/50 | `animal-kingdom-219` | paired-finale-merge |
| `herbivores-100` | `animal-kingdom` | Ch 5: Animal Kingdom Finale | 20/50 | `animal-kingdom-220` | paired-finale-merge |

### Legacy Mode: `carnivores` (100 levels)

| Legacy Level ID | New Mode | Chapter | Ch. Level | New Level ID | Allocation Type |
| --- | --- | --- | --- | --- | --- |
| `carnivores-001` | `animal-kingdom` | Ch 4: Arctic Frontier | 1/50 | `animal-kingdom-151` | 1-to-1-primary |
| `carnivores-002` | `animal-kingdom` | Ch 4: Arctic Frontier | 2/50 | `animal-kingdom-152` | 1-to-1-primary |
| `carnivores-003` | `animal-kingdom` | Ch 4: Arctic Frontier | 3/50 | `animal-kingdom-153` | 1-to-1-primary |
| `carnivores-004` | `animal-kingdom` | Ch 4: Arctic Frontier | 4/50 | `animal-kingdom-154` | 1-to-1-primary |
| `carnivores-005` | `animal-kingdom` | Ch 4: Arctic Frontier | 5/50 | `animal-kingdom-155` | 1-to-1-primary |
| `carnivores-006` | `animal-kingdom` | Ch 4: Arctic Frontier | 6/50 | `animal-kingdom-156` | 1-to-1-primary |
| `carnivores-007` | `animal-kingdom` | Ch 4: Arctic Frontier | 7/50 | `animal-kingdom-157` | 1-to-1-primary |
| `carnivores-008` | `animal-kingdom` | Ch 4: Arctic Frontier | 8/50 | `animal-kingdom-158` | 1-to-1-primary |
| `carnivores-009` | `animal-kingdom` | Ch 4: Arctic Frontier | 9/50 | `animal-kingdom-159` | 1-to-1-primary |
| `carnivores-010` | `animal-kingdom` | Ch 4: Arctic Frontier | 10/50 | `animal-kingdom-160` | 1-to-1-primary |
| `carnivores-011` | `animal-kingdom` | Ch 4: Arctic Frontier | 11/50 | `animal-kingdom-161` | 1-to-1-primary |
| `carnivores-012` | `animal-kingdom` | Ch 4: Arctic Frontier | 12/50 | `animal-kingdom-162` | 1-to-1-primary |
| `carnivores-013` | `animal-kingdom` | Ch 4: Arctic Frontier | 13/50 | `animal-kingdom-163` | 1-to-1-primary |
| `carnivores-014` | `animal-kingdom` | Ch 4: Arctic Frontier | 14/50 | `animal-kingdom-164` | 1-to-1-primary |
| `carnivores-015` | `animal-kingdom` | Ch 4: Arctic Frontier | 15/50 | `animal-kingdom-165` | 1-to-1-primary |
| `carnivores-016` | `animal-kingdom` | Ch 4: Arctic Frontier | 16/50 | `animal-kingdom-166` | 1-to-1-primary |
| `carnivores-017` | `animal-kingdom` | Ch 4: Arctic Frontier | 17/50 | `animal-kingdom-167` | 1-to-1-primary |
| `carnivores-018` | `animal-kingdom` | Ch 4: Arctic Frontier | 18/50 | `animal-kingdom-168` | 1-to-1-primary |
| `carnivores-019` | `animal-kingdom` | Ch 4: Arctic Frontier | 19/50 | `animal-kingdom-169` | 1-to-1-primary |
| `carnivores-020` | `animal-kingdom` | Ch 4: Arctic Frontier | 20/50 | `animal-kingdom-170` | 1-to-1-primary |
| `carnivores-021` | `animal-kingdom` | Ch 4: Arctic Frontier | 21/50 | `animal-kingdom-171` | 1-to-1-primary |
| `carnivores-022` | `animal-kingdom` | Ch 4: Arctic Frontier | 22/50 | `animal-kingdom-172` | 1-to-1-primary |
| `carnivores-023` | `animal-kingdom` | Ch 4: Arctic Frontier | 23/50 | `animal-kingdom-173` | 1-to-1-primary |
| `carnivores-024` | `animal-kingdom` | Ch 4: Arctic Frontier | 24/50 | `animal-kingdom-174` | 1-to-1-primary |
| `carnivores-025` | `animal-kingdom` | Ch 4: Arctic Frontier | 25/50 | `animal-kingdom-175` | 1-to-1-primary |
| `carnivores-026` | `animal-kingdom` | Ch 4: Arctic Frontier | 26/50 | `animal-kingdom-176` | 1-to-1-primary |
| `carnivores-027` | `animal-kingdom` | Ch 4: Arctic Frontier | 27/50 | `animal-kingdom-177` | 1-to-1-primary |
| `carnivores-028` | `animal-kingdom` | Ch 4: Arctic Frontier | 28/50 | `animal-kingdom-178` | 1-to-1-primary |
| `carnivores-029` | `animal-kingdom` | Ch 4: Arctic Frontier | 29/50 | `animal-kingdom-179` | 1-to-1-primary |
| `carnivores-030` | `animal-kingdom` | Ch 4: Arctic Frontier | 30/50 | `animal-kingdom-180` | 1-to-1-primary |
| `carnivores-031` | `animal-kingdom` | Ch 4: Arctic Frontier | 31/50 | `animal-kingdom-181` | 1-to-1-primary |
| `carnivores-032` | `animal-kingdom` | Ch 4: Arctic Frontier | 32/50 | `animal-kingdom-182` | 1-to-1-primary |
| `carnivores-033` | `animal-kingdom` | Ch 4: Arctic Frontier | 33/50 | `animal-kingdom-183` | 1-to-1-primary |
| `carnivores-034` | `animal-kingdom` | Ch 4: Arctic Frontier | 34/50 | `animal-kingdom-184` | 1-to-1-primary |
| `carnivores-035` | `animal-kingdom` | Ch 4: Arctic Frontier | 35/50 | `animal-kingdom-185` | 1-to-1-primary |
| `carnivores-036` | `animal-kingdom` | Ch 4: Arctic Frontier | 36/50 | `animal-kingdom-186` | 1-to-1-primary |
| `carnivores-037` | `animal-kingdom` | Ch 4: Arctic Frontier | 37/50 | `animal-kingdom-187` | 1-to-1-primary |
| `carnivores-038` | `animal-kingdom` | Ch 4: Arctic Frontier | 38/50 | `animal-kingdom-188` | 1-to-1-primary |
| `carnivores-039` | `animal-kingdom` | Ch 4: Arctic Frontier | 39/50 | `animal-kingdom-189` | 1-to-1-primary |
| `carnivores-040` | `animal-kingdom` | Ch 4: Arctic Frontier | 40/50 | `animal-kingdom-190` | 1-to-1-primary |
| `carnivores-041` | `animal-kingdom` | Ch 4: Arctic Frontier | 41/50 | `animal-kingdom-191` | 1-to-1-primary |
| `carnivores-042` | `animal-kingdom` | Ch 4: Arctic Frontier | 42/50 | `animal-kingdom-192` | 1-to-1-primary |
| `carnivores-043` | `animal-kingdom` | Ch 4: Arctic Frontier | 43/50 | `animal-kingdom-193` | 1-to-1-primary |
| `carnivores-044` | `animal-kingdom` | Ch 4: Arctic Frontier | 44/50 | `animal-kingdom-194` | 1-to-1-primary |
| `carnivores-045` | `animal-kingdom` | Ch 4: Arctic Frontier | 45/50 | `animal-kingdom-195` | 1-to-1-primary |
| `carnivores-046` | `animal-kingdom` | Ch 4: Arctic Frontier | 46/50 | `animal-kingdom-196` | 1-to-1-primary |
| `carnivores-047` | `animal-kingdom` | Ch 4: Arctic Frontier | 47/50 | `animal-kingdom-197` | 1-to-1-primary |
| `carnivores-048` | `animal-kingdom` | Ch 4: Arctic Frontier | 48/50 | `animal-kingdom-198` | 1-to-1-primary |
| `carnivores-049` | `animal-kingdom` | Ch 4: Arctic Frontier | 49/50 | `animal-kingdom-199` | 1-to-1-primary |
| `carnivores-050` | `animal-kingdom` | Ch 4: Arctic Frontier | 50/50 | `animal-kingdom-200` | 1-to-1-primary |
| `carnivores-051` | `animal-kingdom` | Ch 5: Animal Kingdom Finale | 1/50 | `animal-kingdom-201` | 1-to-1-primary |
| `carnivores-052` | `animal-kingdom` | Ch 5: Animal Kingdom Finale | 2/50 | `animal-kingdom-202` | 1-to-1-primary |
| `carnivores-053` | `animal-kingdom` | Ch 5: Animal Kingdom Finale | 3/50 | `animal-kingdom-203` | 1-to-1-primary |
| `carnivores-054` | `animal-kingdom` | Ch 5: Animal Kingdom Finale | 4/50 | `animal-kingdom-204` | 1-to-1-primary |
| `carnivores-055` | `animal-kingdom` | Ch 5: Animal Kingdom Finale | 5/50 | `animal-kingdom-205` | 1-to-1-primary |
| `carnivores-056` | `animal-kingdom` | Ch 5: Animal Kingdom Finale | 6/50 | `animal-kingdom-206` | 1-to-1-primary |
| `carnivores-057` | `animal-kingdom` | Ch 5: Animal Kingdom Finale | 7/50 | `animal-kingdom-207` | 1-to-1-primary |
| `carnivores-058` | `animal-kingdom` | Ch 5: Animal Kingdom Finale | 8/50 | `animal-kingdom-208` | 1-to-1-primary |
| `carnivores-059` | `animal-kingdom` | Ch 5: Animal Kingdom Finale | 9/50 | `animal-kingdom-209` | 1-to-1-primary |
| `carnivores-060` | `animal-kingdom` | Ch 5: Animal Kingdom Finale | 10/50 | `animal-kingdom-210` | 1-to-1-primary |
| `carnivores-061` | `animal-kingdom` | Ch 5: Animal Kingdom Finale | 11/50 | `animal-kingdom-211` | 1-to-1-primary |
| `carnivores-062` | `animal-kingdom` | Ch 5: Animal Kingdom Finale | 12/50 | `animal-kingdom-212` | 1-to-1-primary |
| `carnivores-063` | `animal-kingdom` | Ch 5: Animal Kingdom Finale | 13/50 | `animal-kingdom-213` | 1-to-1-primary |
| `carnivores-064` | `animal-kingdom` | Ch 5: Animal Kingdom Finale | 14/50 | `animal-kingdom-214` | 1-to-1-primary |
| `carnivores-065` | `animal-kingdom` | Ch 5: Animal Kingdom Finale | 15/50 | `animal-kingdom-215` | 1-to-1-primary |
| `carnivores-066` | `animal-kingdom` | Ch 5: Animal Kingdom Finale | 16/50 | `animal-kingdom-216` | 1-to-1-primary |
| `carnivores-067` | `animal-kingdom` | Ch 5: Animal Kingdom Finale | 17/50 | `animal-kingdom-217` | 1-to-1-primary |
| `carnivores-068` | `animal-kingdom` | Ch 5: Animal Kingdom Finale | 18/50 | `animal-kingdom-218` | 1-to-1-primary |
| `carnivores-069` | `animal-kingdom` | Ch 5: Animal Kingdom Finale | 19/50 | `animal-kingdom-219` | 1-to-1-primary |
| `carnivores-070` | `animal-kingdom` | Ch 5: Animal Kingdom Finale | 20/50 | `animal-kingdom-220` | 1-to-1-primary |
| `carnivores-071` | `animal-kingdom` | Ch 5: Animal Kingdom Finale | 21/50 | `animal-kingdom-221` | 1-to-1-primary |
| `carnivores-072` | `animal-kingdom` | Ch 5: Animal Kingdom Finale | 22/50 | `animal-kingdom-222` | 1-to-1-primary |
| `carnivores-073` | `animal-kingdom` | Ch 5: Animal Kingdom Finale | 23/50 | `animal-kingdom-223` | 1-to-1-primary |
| `carnivores-074` | `animal-kingdom` | Ch 5: Animal Kingdom Finale | 24/50 | `animal-kingdom-224` | 1-to-1-primary |
| `carnivores-075` | `animal-kingdom` | Ch 5: Animal Kingdom Finale | 25/50 | `animal-kingdom-225` | 1-to-1-primary |
| `carnivores-076` | `animal-kingdom` | Ch 5: Animal Kingdom Finale | 26/50 | `animal-kingdom-226` | 1-to-1-primary |
| `carnivores-077` | `animal-kingdom` | Ch 5: Animal Kingdom Finale | 27/50 | `animal-kingdom-227` | 1-to-1-primary |
| `carnivores-078` | `animal-kingdom` | Ch 5: Animal Kingdom Finale | 28/50 | `animal-kingdom-228` | 1-to-1-primary |
| `carnivores-079` | `animal-kingdom` | Ch 5: Animal Kingdom Finale | 29/50 | `animal-kingdom-229` | 1-to-1-primary |
| `carnivores-080` | `animal-kingdom` | Ch 5: Animal Kingdom Finale | 30/50 | `animal-kingdom-230` | 1-to-1-primary |
| `carnivores-081` | `animal-kingdom` | Ch 5: Animal Kingdom Finale | 31/50 | `animal-kingdom-231` | 1-to-1-primary |
| `carnivores-082` | `animal-kingdom` | Ch 5: Animal Kingdom Finale | 32/50 | `animal-kingdom-232` | 1-to-1-primary |
| `carnivores-083` | `animal-kingdom` | Ch 5: Animal Kingdom Finale | 33/50 | `animal-kingdom-233` | 1-to-1-primary |
| `carnivores-084` | `animal-kingdom` | Ch 5: Animal Kingdom Finale | 34/50 | `animal-kingdom-234` | 1-to-1-primary |
| `carnivores-085` | `animal-kingdom` | Ch 5: Animal Kingdom Finale | 35/50 | `animal-kingdom-235` | 1-to-1-primary |
| `carnivores-086` | `animal-kingdom` | Ch 5: Animal Kingdom Finale | 36/50 | `animal-kingdom-236` | 1-to-1-primary |
| `carnivores-087` | `animal-kingdom` | Ch 5: Animal Kingdom Finale | 37/50 | `animal-kingdom-237` | 1-to-1-primary |
| `carnivores-088` | `animal-kingdom` | Ch 5: Animal Kingdom Finale | 38/50 | `animal-kingdom-238` | 1-to-1-primary |
| `carnivores-089` | `animal-kingdom` | Ch 5: Animal Kingdom Finale | 39/50 | `animal-kingdom-239` | 1-to-1-primary |
| `carnivores-090` | `animal-kingdom` | Ch 5: Animal Kingdom Finale | 40/50 | `animal-kingdom-240` | 1-to-1-primary |
| `carnivores-091` | `animal-kingdom` | Ch 5: Animal Kingdom Finale | 41/50 | `animal-kingdom-241` | 1-to-1-primary |
| `carnivores-092` | `animal-kingdom` | Ch 5: Animal Kingdom Finale | 42/50 | `animal-kingdom-242` | 1-to-1-primary |
| `carnivores-093` | `animal-kingdom` | Ch 5: Animal Kingdom Finale | 43/50 | `animal-kingdom-243` | 1-to-1-primary |
| `carnivores-094` | `animal-kingdom` | Ch 5: Animal Kingdom Finale | 44/50 | `animal-kingdom-244` | 1-to-1-primary |
| `carnivores-095` | `animal-kingdom` | Ch 5: Animal Kingdom Finale | 45/50 | `animal-kingdom-245` | 1-to-1-primary |
| `carnivores-096` | `animal-kingdom` | Ch 5: Animal Kingdom Finale | 46/50 | `animal-kingdom-246` | 1-to-1-primary |
| `carnivores-097` | `animal-kingdom` | Ch 5: Animal Kingdom Finale | 47/50 | `animal-kingdom-247` | 1-to-1-primary |
| `carnivores-098` | `animal-kingdom` | Ch 5: Animal Kingdom Finale | 48/50 | `animal-kingdom-248` | 1-to-1-primary |
| `carnivores-099` | `animal-kingdom` | Ch 5: Animal Kingdom Finale | 49/50 | `animal-kingdom-249` | 1-to-1-primary |
| `carnivores-100` | `animal-kingdom` | Ch 5: Animal Kingdom Finale | 50/50 | `animal-kingdom-250` | 1-to-1-primary |

### Legacy Mode: `omnivores` (100 levels)

| Legacy Level ID | New Mode | Chapter | Ch. Level | New Level ID | Allocation Type |
| --- | --- | --- | --- | --- | --- |
| `omnivores-001` | `animal-kingdom` | Ch 1: Green Forest | 31/50 | `animal-kingdom-031` | 1-to-1-primary |
| `omnivores-002` | `animal-kingdom` | Ch 1: Green Forest | 32/50 | `animal-kingdom-032` | 1-to-1-primary |
| `omnivores-003` | `animal-kingdom` | Ch 1: Green Forest | 33/50 | `animal-kingdom-033` | 1-to-1-primary |
| `omnivores-004` | `animal-kingdom` | Ch 1: Green Forest | 34/50 | `animal-kingdom-034` | 1-to-1-primary |
| `omnivores-005` | `animal-kingdom` | Ch 1: Green Forest | 35/50 | `animal-kingdom-035` | 1-to-1-primary |
| `omnivores-006` | `animal-kingdom` | Ch 1: Green Forest | 36/50 | `animal-kingdom-036` | 1-to-1-primary |
| `omnivores-007` | `animal-kingdom` | Ch 1: Green Forest | 37/50 | `animal-kingdom-037` | 1-to-1-primary |
| `omnivores-008` | `animal-kingdom` | Ch 1: Green Forest | 38/50 | `animal-kingdom-038` | 1-to-1-primary |
| `omnivores-009` | `animal-kingdom` | Ch 1: Green Forest | 39/50 | `animal-kingdom-039` | 1-to-1-primary |
| `omnivores-010` | `animal-kingdom` | Ch 1: Green Forest | 40/50 | `animal-kingdom-040` | 1-to-1-primary |
| `omnivores-011` | `animal-kingdom` | Ch 1: Green Forest | 41/50 | `animal-kingdom-041` | 1-to-1-primary |
| `omnivores-012` | `animal-kingdom` | Ch 1: Green Forest | 42/50 | `animal-kingdom-042` | 1-to-1-primary |
| `omnivores-013` | `animal-kingdom` | Ch 1: Green Forest | 43/50 | `animal-kingdom-043` | 1-to-1-primary |
| `omnivores-014` | `animal-kingdom` | Ch 1: Green Forest | 44/50 | `animal-kingdom-044` | 1-to-1-primary |
| `omnivores-015` | `animal-kingdom` | Ch 1: Green Forest | 45/50 | `animal-kingdom-045` | 1-to-1-primary |
| `omnivores-016` | `animal-kingdom` | Ch 1: Green Forest | 46/50 | `animal-kingdom-046` | 1-to-1-primary |
| `omnivores-017` | `animal-kingdom` | Ch 1: Green Forest | 47/50 | `animal-kingdom-047` | 1-to-1-primary |
| `omnivores-018` | `animal-kingdom` | Ch 1: Green Forest | 48/50 | `animal-kingdom-048` | 1-to-1-primary |
| `omnivores-019` | `animal-kingdom` | Ch 1: Green Forest | 49/50 | `animal-kingdom-049` | 1-to-1-primary |
| `omnivores-020` | `animal-kingdom` | Ch 1: Green Forest | 50/50 | `animal-kingdom-050` | 1-to-1-primary |
| `omnivores-021` | `animal-kingdom` | Ch 3: Wild Jungle | 1/50 | `animal-kingdom-101` | 1-to-1-primary |
| `omnivores-022` | `animal-kingdom` | Ch 3: Wild Jungle | 2/50 | `animal-kingdom-102` | 1-to-1-primary |
| `omnivores-023` | `animal-kingdom` | Ch 3: Wild Jungle | 3/50 | `animal-kingdom-103` | 1-to-1-primary |
| `omnivores-024` | `animal-kingdom` | Ch 3: Wild Jungle | 4/50 | `animal-kingdom-104` | 1-to-1-primary |
| `omnivores-025` | `animal-kingdom` | Ch 3: Wild Jungle | 5/50 | `animal-kingdom-105` | 1-to-1-primary |
| `omnivores-026` | `animal-kingdom` | Ch 3: Wild Jungle | 6/50 | `animal-kingdom-106` | 1-to-1-primary |
| `omnivores-027` | `animal-kingdom` | Ch 3: Wild Jungle | 7/50 | `animal-kingdom-107` | 1-to-1-primary |
| `omnivores-028` | `animal-kingdom` | Ch 3: Wild Jungle | 8/50 | `animal-kingdom-108` | 1-to-1-primary |
| `omnivores-029` | `animal-kingdom` | Ch 3: Wild Jungle | 9/50 | `animal-kingdom-109` | 1-to-1-primary |
| `omnivores-030` | `animal-kingdom` | Ch 3: Wild Jungle | 10/50 | `animal-kingdom-110` | 1-to-1-primary |
| `omnivores-031` | `animal-kingdom` | Ch 3: Wild Jungle | 11/50 | `animal-kingdom-111` | 1-to-1-primary |
| `omnivores-032` | `animal-kingdom` | Ch 3: Wild Jungle | 12/50 | `animal-kingdom-112` | 1-to-1-primary |
| `omnivores-033` | `animal-kingdom` | Ch 3: Wild Jungle | 13/50 | `animal-kingdom-113` | 1-to-1-primary |
| `omnivores-034` | `animal-kingdom` | Ch 3: Wild Jungle | 14/50 | `animal-kingdom-114` | 1-to-1-primary |
| `omnivores-035` | `animal-kingdom` | Ch 3: Wild Jungle | 15/50 | `animal-kingdom-115` | 1-to-1-primary |
| `omnivores-036` | `animal-kingdom` | Ch 3: Wild Jungle | 16/50 | `animal-kingdom-116` | 1-to-1-primary |
| `omnivores-037` | `animal-kingdom` | Ch 3: Wild Jungle | 17/50 | `animal-kingdom-117` | 1-to-1-primary |
| `omnivores-038` | `animal-kingdom` | Ch 3: Wild Jungle | 18/50 | `animal-kingdom-118` | 1-to-1-primary |
| `omnivores-039` | `animal-kingdom` | Ch 3: Wild Jungle | 19/50 | `animal-kingdom-119` | 1-to-1-primary |
| `omnivores-040` | `animal-kingdom` | Ch 3: Wild Jungle | 20/50 | `animal-kingdom-120` | 1-to-1-primary |
| `omnivores-041` | `animal-kingdom` | Ch 3: Wild Jungle | 21/50 | `animal-kingdom-121` | 1-to-1-primary |
| `omnivores-042` | `animal-kingdom` | Ch 3: Wild Jungle | 22/50 | `animal-kingdom-122` | 1-to-1-primary |
| `omnivores-043` | `animal-kingdom` | Ch 3: Wild Jungle | 23/50 | `animal-kingdom-123` | 1-to-1-primary |
| `omnivores-044` | `animal-kingdom` | Ch 3: Wild Jungle | 24/50 | `animal-kingdom-124` | 1-to-1-primary |
| `omnivores-045` | `animal-kingdom` | Ch 3: Wild Jungle | 25/50 | `animal-kingdom-125` | 1-to-1-primary |
| `omnivores-046` | `animal-kingdom` | Ch 3: Wild Jungle | 26/50 | `animal-kingdom-126` | 1-to-1-primary |
| `omnivores-047` | `animal-kingdom` | Ch 3: Wild Jungle | 27/50 | `animal-kingdom-127` | 1-to-1-primary |
| `omnivores-048` | `animal-kingdom` | Ch 3: Wild Jungle | 28/50 | `animal-kingdom-128` | 1-to-1-primary |
| `omnivores-049` | `animal-kingdom` | Ch 3: Wild Jungle | 29/50 | `animal-kingdom-129` | 1-to-1-primary |
| `omnivores-050` | `animal-kingdom` | Ch 3: Wild Jungle | 30/50 | `animal-kingdom-130` | 1-to-1-primary |
| `omnivores-051` | `animal-kingdom` | Ch 3: Wild Jungle | 31/50 | `animal-kingdom-131` | 1-to-1-primary |
| `omnivores-052` | `animal-kingdom` | Ch 3: Wild Jungle | 32/50 | `animal-kingdom-132` | 1-to-1-primary |
| `omnivores-053` | `animal-kingdom` | Ch 3: Wild Jungle | 33/50 | `animal-kingdom-133` | 1-to-1-primary |
| `omnivores-054` | `animal-kingdom` | Ch 3: Wild Jungle | 34/50 | `animal-kingdom-134` | 1-to-1-primary |
| `omnivores-055` | `animal-kingdom` | Ch 3: Wild Jungle | 35/50 | `animal-kingdom-135` | 1-to-1-primary |
| `omnivores-056` | `animal-kingdom` | Ch 3: Wild Jungle | 36/50 | `animal-kingdom-136` | 1-to-1-primary |
| `omnivores-057` | `animal-kingdom` | Ch 3: Wild Jungle | 37/50 | `animal-kingdom-137` | 1-to-1-primary |
| `omnivores-058` | `animal-kingdom` | Ch 3: Wild Jungle | 38/50 | `animal-kingdom-138` | 1-to-1-primary |
| `omnivores-059` | `animal-kingdom` | Ch 3: Wild Jungle | 39/50 | `animal-kingdom-139` | 1-to-1-primary |
| `omnivores-060` | `animal-kingdom` | Ch 3: Wild Jungle | 40/50 | `animal-kingdom-140` | 1-to-1-primary |
| `omnivores-061` | `animal-kingdom` | Ch 3: Wild Jungle | 41/50 | `animal-kingdom-141` | 1-to-1-primary |
| `omnivores-062` | `animal-kingdom` | Ch 3: Wild Jungle | 42/50 | `animal-kingdom-142` | 1-to-1-primary |
| `omnivores-063` | `animal-kingdom` | Ch 3: Wild Jungle | 43/50 | `animal-kingdom-143` | 1-to-1-primary |
| `omnivores-064` | `animal-kingdom` | Ch 3: Wild Jungle | 44/50 | `animal-kingdom-144` | 1-to-1-primary |
| `omnivores-065` | `animal-kingdom` | Ch 3: Wild Jungle | 45/50 | `animal-kingdom-145` | 1-to-1-primary |
| `omnivores-066` | `animal-kingdom` | Ch 3: Wild Jungle | 46/50 | `animal-kingdom-146` | 1-to-1-primary |
| `omnivores-067` | `animal-kingdom` | Ch 3: Wild Jungle | 47/50 | `animal-kingdom-147` | 1-to-1-primary |
| `omnivores-068` | `animal-kingdom` | Ch 3: Wild Jungle | 48/50 | `animal-kingdom-148` | 1-to-1-primary |
| `omnivores-069` | `animal-kingdom` | Ch 3: Wild Jungle | 49/50 | `animal-kingdom-149` | 1-to-1-primary |
| `omnivores-070` | `animal-kingdom` | Ch 3: Wild Jungle | 50/50 | `animal-kingdom-150` | 1-to-1-primary |
| `omnivores-071` | `animal-kingdom` | Ch 5: Animal Kingdom Finale | 21/50 | `animal-kingdom-221` | paired-finale-merge |
| `omnivores-072` | `animal-kingdom` | Ch 5: Animal Kingdom Finale | 22/50 | `animal-kingdom-222` | paired-finale-merge |
| `omnivores-073` | `animal-kingdom` | Ch 5: Animal Kingdom Finale | 23/50 | `animal-kingdom-223` | paired-finale-merge |
| `omnivores-074` | `animal-kingdom` | Ch 5: Animal Kingdom Finale | 24/50 | `animal-kingdom-224` | paired-finale-merge |
| `omnivores-075` | `animal-kingdom` | Ch 5: Animal Kingdom Finale | 25/50 | `animal-kingdom-225` | paired-finale-merge |
| `omnivores-076` | `animal-kingdom` | Ch 5: Animal Kingdom Finale | 26/50 | `animal-kingdom-226` | paired-finale-merge |
| `omnivores-077` | `animal-kingdom` | Ch 5: Animal Kingdom Finale | 27/50 | `animal-kingdom-227` | paired-finale-merge |
| `omnivores-078` | `animal-kingdom` | Ch 5: Animal Kingdom Finale | 28/50 | `animal-kingdom-228` | paired-finale-merge |
| `omnivores-079` | `animal-kingdom` | Ch 5: Animal Kingdom Finale | 29/50 | `animal-kingdom-229` | paired-finale-merge |
| `omnivores-080` | `animal-kingdom` | Ch 5: Animal Kingdom Finale | 30/50 | `animal-kingdom-230` | paired-finale-merge |
| `omnivores-081` | `animal-kingdom` | Ch 5: Animal Kingdom Finale | 31/50 | `animal-kingdom-231` | paired-finale-merge |
| `omnivores-082` | `animal-kingdom` | Ch 5: Animal Kingdom Finale | 32/50 | `animal-kingdom-232` | paired-finale-merge |
| `omnivores-083` | `animal-kingdom` | Ch 5: Animal Kingdom Finale | 33/50 | `animal-kingdom-233` | paired-finale-merge |
| `omnivores-084` | `animal-kingdom` | Ch 5: Animal Kingdom Finale | 34/50 | `animal-kingdom-234` | paired-finale-merge |
| `omnivores-085` | `animal-kingdom` | Ch 5: Animal Kingdom Finale | 35/50 | `animal-kingdom-235` | paired-finale-merge |
| `omnivores-086` | `animal-kingdom` | Ch 5: Animal Kingdom Finale | 36/50 | `animal-kingdom-236` | paired-finale-merge |
| `omnivores-087` | `animal-kingdom` | Ch 5: Animal Kingdom Finale | 37/50 | `animal-kingdom-237` | paired-finale-merge |
| `omnivores-088` | `animal-kingdom` | Ch 5: Animal Kingdom Finale | 38/50 | `animal-kingdom-238` | paired-finale-merge |
| `omnivores-089` | `animal-kingdom` | Ch 5: Animal Kingdom Finale | 39/50 | `animal-kingdom-239` | paired-finale-merge |
| `omnivores-090` | `animal-kingdom` | Ch 5: Animal Kingdom Finale | 40/50 | `animal-kingdom-240` | paired-finale-merge |
| `omnivores-091` | `animal-kingdom` | Ch 5: Animal Kingdom Finale | 41/50 | `animal-kingdom-241` | paired-finale-merge |
| `omnivores-092` | `animal-kingdom` | Ch 5: Animal Kingdom Finale | 42/50 | `animal-kingdom-242` | paired-finale-merge |
| `omnivores-093` | `animal-kingdom` | Ch 5: Animal Kingdom Finale | 43/50 | `animal-kingdom-243` | paired-finale-merge |
| `omnivores-094` | `animal-kingdom` | Ch 5: Animal Kingdom Finale | 44/50 | `animal-kingdom-244` | paired-finale-merge |
| `omnivores-095` | `animal-kingdom` | Ch 5: Animal Kingdom Finale | 45/50 | `animal-kingdom-245` | paired-finale-merge |
| `omnivores-096` | `animal-kingdom` | Ch 5: Animal Kingdom Finale | 46/50 | `animal-kingdom-246` | paired-finale-merge |
| `omnivores-097` | `animal-kingdom` | Ch 5: Animal Kingdom Finale | 47/50 | `animal-kingdom-247` | paired-finale-merge |
| `omnivores-098` | `animal-kingdom` | Ch 5: Animal Kingdom Finale | 48/50 | `animal-kingdom-248` | paired-finale-merge |
| `omnivores-099` | `animal-kingdom` | Ch 5: Animal Kingdom Finale | 49/50 | `animal-kingdom-249` | paired-finale-merge |
| `omnivores-100` | `animal-kingdom` | Ch 5: Animal Kingdom Finale | 50/50 | `animal-kingdom-250` | paired-finale-merge |

### Legacy Mode: `fruits` (100 levels)

| Legacy Level ID | New Mode | Chapter | Ch. Level | New Level ID | Allocation Type |
| --- | --- | --- | --- | --- | --- |
| `fruits-001` | `fruit-veggie-world` | Ch 1: Sunny Orchard | 1/50 | `fruit-veggie-world-001` | 1-to-1-primary |
| `fruits-002` | `fruit-veggie-world` | Ch 1: Sunny Orchard | 2/50 | `fruit-veggie-world-002` | 1-to-1-primary |
| `fruits-003` | `fruit-veggie-world` | Ch 1: Sunny Orchard | 3/50 | `fruit-veggie-world-003` | 1-to-1-primary |
| `fruits-004` | `fruit-veggie-world` | Ch 1: Sunny Orchard | 4/50 | `fruit-veggie-world-004` | 1-to-1-primary |
| `fruits-005` | `fruit-veggie-world` | Ch 1: Sunny Orchard | 5/50 | `fruit-veggie-world-005` | 1-to-1-primary |
| `fruits-006` | `fruit-veggie-world` | Ch 1: Sunny Orchard | 6/50 | `fruit-veggie-world-006` | 1-to-1-primary |
| `fruits-007` | `fruit-veggie-world` | Ch 1: Sunny Orchard | 7/50 | `fruit-veggie-world-007` | 1-to-1-primary |
| `fruits-008` | `fruit-veggie-world` | Ch 1: Sunny Orchard | 8/50 | `fruit-veggie-world-008` | 1-to-1-primary |
| `fruits-009` | `fruit-veggie-world` | Ch 1: Sunny Orchard | 9/50 | `fruit-veggie-world-009` | 1-to-1-primary |
| `fruits-010` | `fruit-veggie-world` | Ch 1: Sunny Orchard | 10/50 | `fruit-veggie-world-010` | 1-to-1-primary |
| `fruits-011` | `fruit-veggie-world` | Ch 1: Sunny Orchard | 11/50 | `fruit-veggie-world-011` | 1-to-1-primary |
| `fruits-012` | `fruit-veggie-world` | Ch 1: Sunny Orchard | 12/50 | `fruit-veggie-world-012` | 1-to-1-primary |
| `fruits-013` | `fruit-veggie-world` | Ch 1: Sunny Orchard | 13/50 | `fruit-veggie-world-013` | 1-to-1-primary |
| `fruits-014` | `fruit-veggie-world` | Ch 1: Sunny Orchard | 14/50 | `fruit-veggie-world-014` | 1-to-1-primary |
| `fruits-015` | `fruit-veggie-world` | Ch 1: Sunny Orchard | 15/50 | `fruit-veggie-world-015` | 1-to-1-primary |
| `fruits-016` | `fruit-veggie-world` | Ch 1: Sunny Orchard | 16/50 | `fruit-veggie-world-016` | 1-to-1-primary |
| `fruits-017` | `fruit-veggie-world` | Ch 1: Sunny Orchard | 17/50 | `fruit-veggie-world-017` | 1-to-1-primary |
| `fruits-018` | `fruit-veggie-world` | Ch 1: Sunny Orchard | 18/50 | `fruit-veggie-world-018` | 1-to-1-primary |
| `fruits-019` | `fruit-veggie-world` | Ch 1: Sunny Orchard | 19/50 | `fruit-veggie-world-019` | 1-to-1-primary |
| `fruits-020` | `fruit-veggie-world` | Ch 1: Sunny Orchard | 20/50 | `fruit-veggie-world-020` | 1-to-1-primary |
| `fruits-021` | `fruit-veggie-world` | Ch 1: Sunny Orchard | 21/50 | `fruit-veggie-world-021` | 1-to-1-primary |
| `fruits-022` | `fruit-veggie-world` | Ch 1: Sunny Orchard | 22/50 | `fruit-veggie-world-022` | 1-to-1-primary |
| `fruits-023` | `fruit-veggie-world` | Ch 1: Sunny Orchard | 23/50 | `fruit-veggie-world-023` | 1-to-1-primary |
| `fruits-024` | `fruit-veggie-world` | Ch 1: Sunny Orchard | 24/50 | `fruit-veggie-world-024` | 1-to-1-primary |
| `fruits-025` | `fruit-veggie-world` | Ch 1: Sunny Orchard | 25/50 | `fruit-veggie-world-025` | 1-to-1-primary |
| `fruits-026` | `fruit-veggie-world` | Ch 1: Sunny Orchard | 26/50 | `fruit-veggie-world-026` | 1-to-1-primary |
| `fruits-027` | `fruit-veggie-world` | Ch 1: Sunny Orchard | 27/50 | `fruit-veggie-world-027` | 1-to-1-primary |
| `fruits-028` | `fruit-veggie-world` | Ch 1: Sunny Orchard | 28/50 | `fruit-veggie-world-028` | 1-to-1-primary |
| `fruits-029` | `fruit-veggie-world` | Ch 1: Sunny Orchard | 29/50 | `fruit-veggie-world-029` | 1-to-1-primary |
| `fruits-030` | `fruit-veggie-world` | Ch 1: Sunny Orchard | 30/50 | `fruit-veggie-world-030` | 1-to-1-primary |
| `fruits-031` | `fruit-veggie-world` | Ch 1: Sunny Orchard | 31/50 | `fruit-veggie-world-031` | 1-to-1-primary |
| `fruits-032` | `fruit-veggie-world` | Ch 1: Sunny Orchard | 32/50 | `fruit-veggie-world-032` | 1-to-1-primary |
| `fruits-033` | `fruit-veggie-world` | Ch 1: Sunny Orchard | 33/50 | `fruit-veggie-world-033` | 1-to-1-primary |
| `fruits-034` | `fruit-veggie-world` | Ch 1: Sunny Orchard | 34/50 | `fruit-veggie-world-034` | 1-to-1-primary |
| `fruits-035` | `fruit-veggie-world` | Ch 1: Sunny Orchard | 35/50 | `fruit-veggie-world-035` | 1-to-1-primary |
| `fruits-036` | `fruit-veggie-world` | Ch 1: Sunny Orchard | 36/50 | `fruit-veggie-world-036` | 1-to-1-primary |
| `fruits-037` | `fruit-veggie-world` | Ch 1: Sunny Orchard | 37/50 | `fruit-veggie-world-037` | 1-to-1-primary |
| `fruits-038` | `fruit-veggie-world` | Ch 1: Sunny Orchard | 38/50 | `fruit-veggie-world-038` | 1-to-1-primary |
| `fruits-039` | `fruit-veggie-world` | Ch 1: Sunny Orchard | 39/50 | `fruit-veggie-world-039` | 1-to-1-primary |
| `fruits-040` | `fruit-veggie-world` | Ch 1: Sunny Orchard | 40/50 | `fruit-veggie-world-040` | 1-to-1-primary |
| `fruits-041` | `fruit-veggie-world` | Ch 1: Sunny Orchard | 41/50 | `fruit-veggie-world-041` | 1-to-1-primary |
| `fruits-042` | `fruit-veggie-world` | Ch 1: Sunny Orchard | 42/50 | `fruit-veggie-world-042` | 1-to-1-primary |
| `fruits-043` | `fruit-veggie-world` | Ch 1: Sunny Orchard | 43/50 | `fruit-veggie-world-043` | 1-to-1-primary |
| `fruits-044` | `fruit-veggie-world` | Ch 1: Sunny Orchard | 44/50 | `fruit-veggie-world-044` | 1-to-1-primary |
| `fruits-045` | `fruit-veggie-world` | Ch 1: Sunny Orchard | 45/50 | `fruit-veggie-world-045` | 1-to-1-primary |
| `fruits-046` | `fruit-veggie-world` | Ch 1: Sunny Orchard | 46/50 | `fruit-veggie-world-046` | 1-to-1-primary |
| `fruits-047` | `fruit-veggie-world` | Ch 1: Sunny Orchard | 47/50 | `fruit-veggie-world-047` | 1-to-1-primary |
| `fruits-048` | `fruit-veggie-world` | Ch 1: Sunny Orchard | 48/50 | `fruit-veggie-world-048` | 1-to-1-primary |
| `fruits-049` | `fruit-veggie-world` | Ch 1: Sunny Orchard | 49/50 | `fruit-veggie-world-049` | 1-to-1-primary |
| `fruits-050` | `fruit-veggie-world` | Ch 1: Sunny Orchard | 50/50 | `fruit-veggie-world-050` | 1-to-1-primary |
| `fruits-051` | `fruit-veggie-world` | Ch 2: Tropical Paradise | 1/50 | `fruit-veggie-world-051` | 1-to-1-primary |
| `fruits-052` | `fruit-veggie-world` | Ch 2: Tropical Paradise | 2/50 | `fruit-veggie-world-052` | 1-to-1-primary |
| `fruits-053` | `fruit-veggie-world` | Ch 2: Tropical Paradise | 3/50 | `fruit-veggie-world-053` | 1-to-1-primary |
| `fruits-054` | `fruit-veggie-world` | Ch 2: Tropical Paradise | 4/50 | `fruit-veggie-world-054` | 1-to-1-primary |
| `fruits-055` | `fruit-veggie-world` | Ch 2: Tropical Paradise | 5/50 | `fruit-veggie-world-055` | 1-to-1-primary |
| `fruits-056` | `fruit-veggie-world` | Ch 2: Tropical Paradise | 6/50 | `fruit-veggie-world-056` | 1-to-1-primary |
| `fruits-057` | `fruit-veggie-world` | Ch 2: Tropical Paradise | 7/50 | `fruit-veggie-world-057` | 1-to-1-primary |
| `fruits-058` | `fruit-veggie-world` | Ch 2: Tropical Paradise | 8/50 | `fruit-veggie-world-058` | 1-to-1-primary |
| `fruits-059` | `fruit-veggie-world` | Ch 2: Tropical Paradise | 9/50 | `fruit-veggie-world-059` | 1-to-1-primary |
| `fruits-060` | `fruit-veggie-world` | Ch 2: Tropical Paradise | 10/50 | `fruit-veggie-world-060` | 1-to-1-primary |
| `fruits-061` | `fruit-veggie-world` | Ch 2: Tropical Paradise | 11/50 | `fruit-veggie-world-061` | 1-to-1-primary |
| `fruits-062` | `fruit-veggie-world` | Ch 2: Tropical Paradise | 12/50 | `fruit-veggie-world-062` | 1-to-1-primary |
| `fruits-063` | `fruit-veggie-world` | Ch 2: Tropical Paradise | 13/50 | `fruit-veggie-world-063` | 1-to-1-primary |
| `fruits-064` | `fruit-veggie-world` | Ch 2: Tropical Paradise | 14/50 | `fruit-veggie-world-064` | 1-to-1-primary |
| `fruits-065` | `fruit-veggie-world` | Ch 2: Tropical Paradise | 15/50 | `fruit-veggie-world-065` | 1-to-1-primary |
| `fruits-066` | `fruit-veggie-world` | Ch 2: Tropical Paradise | 16/50 | `fruit-veggie-world-066` | 1-to-1-primary |
| `fruits-067` | `fruit-veggie-world` | Ch 2: Tropical Paradise | 17/50 | `fruit-veggie-world-067` | 1-to-1-primary |
| `fruits-068` | `fruit-veggie-world` | Ch 2: Tropical Paradise | 18/50 | `fruit-veggie-world-068` | 1-to-1-primary |
| `fruits-069` | `fruit-veggie-world` | Ch 2: Tropical Paradise | 19/50 | `fruit-veggie-world-069` | 1-to-1-primary |
| `fruits-070` | `fruit-veggie-world` | Ch 2: Tropical Paradise | 20/50 | `fruit-veggie-world-070` | 1-to-1-primary |
| `fruits-071` | `fruit-veggie-world` | Ch 2: Tropical Paradise | 21/50 | `fruit-veggie-world-071` | 1-to-1-primary |
| `fruits-072` | `fruit-veggie-world` | Ch 2: Tropical Paradise | 22/50 | `fruit-veggie-world-072` | 1-to-1-primary |
| `fruits-073` | `fruit-veggie-world` | Ch 2: Tropical Paradise | 23/50 | `fruit-veggie-world-073` | 1-to-1-primary |
| `fruits-074` | `fruit-veggie-world` | Ch 2: Tropical Paradise | 24/50 | `fruit-veggie-world-074` | 1-to-1-primary |
| `fruits-075` | `fruit-veggie-world` | Ch 2: Tropical Paradise | 25/50 | `fruit-veggie-world-075` | 1-to-1-primary |
| `fruits-076` | `fruit-veggie-world` | Ch 2: Tropical Paradise | 26/50 | `fruit-veggie-world-076` | 1-to-1-primary |
| `fruits-077` | `fruit-veggie-world` | Ch 2: Tropical Paradise | 27/50 | `fruit-veggie-world-077` | 1-to-1-primary |
| `fruits-078` | `fruit-veggie-world` | Ch 2: Tropical Paradise | 28/50 | `fruit-veggie-world-078` | 1-to-1-primary |
| `fruits-079` | `fruit-veggie-world` | Ch 2: Tropical Paradise | 29/50 | `fruit-veggie-world-079` | 1-to-1-primary |
| `fruits-080` | `fruit-veggie-world` | Ch 2: Tropical Paradise | 30/50 | `fruit-veggie-world-080` | 1-to-1-primary |
| `fruits-081` | `fruit-veggie-world` | Ch 2: Tropical Paradise | 31/50 | `fruit-veggie-world-081` | 1-to-1-primary |
| `fruits-082` | `fruit-veggie-world` | Ch 2: Tropical Paradise | 32/50 | `fruit-veggie-world-082` | 1-to-1-primary |
| `fruits-083` | `fruit-veggie-world` | Ch 2: Tropical Paradise | 33/50 | `fruit-veggie-world-083` | 1-to-1-primary |
| `fruits-084` | `fruit-veggie-world` | Ch 2: Tropical Paradise | 34/50 | `fruit-veggie-world-084` | 1-to-1-primary |
| `fruits-085` | `fruit-veggie-world` | Ch 2: Tropical Paradise | 35/50 | `fruit-veggie-world-085` | 1-to-1-primary |
| `fruits-086` | `fruit-veggie-world` | Ch 2: Tropical Paradise | 36/50 | `fruit-veggie-world-086` | 1-to-1-primary |
| `fruits-087` | `fruit-veggie-world` | Ch 2: Tropical Paradise | 37/50 | `fruit-veggie-world-087` | 1-to-1-primary |
| `fruits-088` | `fruit-veggie-world` | Ch 2: Tropical Paradise | 38/50 | `fruit-veggie-world-088` | 1-to-1-primary |
| `fruits-089` | `fruit-veggie-world` | Ch 2: Tropical Paradise | 39/50 | `fruit-veggie-world-089` | 1-to-1-primary |
| `fruits-090` | `fruit-veggie-world` | Ch 2: Tropical Paradise | 40/50 | `fruit-veggie-world-090` | 1-to-1-primary |
| `fruits-091` | `fruit-veggie-world` | Ch 2: Tropical Paradise | 41/50 | `fruit-veggie-world-091` | 1-to-1-primary |
| `fruits-092` | `fruit-veggie-world` | Ch 2: Tropical Paradise | 42/50 | `fruit-veggie-world-092` | 1-to-1-primary |
| `fruits-093` | `fruit-veggie-world` | Ch 2: Tropical Paradise | 43/50 | `fruit-veggie-world-093` | 1-to-1-primary |
| `fruits-094` | `fruit-veggie-world` | Ch 2: Tropical Paradise | 44/50 | `fruit-veggie-world-094` | 1-to-1-primary |
| `fruits-095` | `fruit-veggie-world` | Ch 2: Tropical Paradise | 45/50 | `fruit-veggie-world-095` | 1-to-1-primary |
| `fruits-096` | `fruit-veggie-world` | Ch 2: Tropical Paradise | 46/50 | `fruit-veggie-world-096` | 1-to-1-primary |
| `fruits-097` | `fruit-veggie-world` | Ch 2: Tropical Paradise | 47/50 | `fruit-veggie-world-097` | 1-to-1-primary |
| `fruits-098` | `fruit-veggie-world` | Ch 2: Tropical Paradise | 48/50 | `fruit-veggie-world-098` | 1-to-1-primary |
| `fruits-099` | `fruit-veggie-world` | Ch 2: Tropical Paradise | 49/50 | `fruit-veggie-world-099` | 1-to-1-primary |
| `fruits-100` | `fruit-veggie-world` | Ch 2: Tropical Paradise | 50/50 | `fruit-veggie-world-100` | 1-to-1-primary |

### Legacy Mode: `vegetables` (100 levels)

| Legacy Level ID | New Mode | Chapter | Ch. Level | New Level ID | Allocation Type |
| --- | --- | --- | --- | --- | --- |
| `vegetables-001` | `fruit-veggie-world` | Ch 3: Vegetable Farm | 1/50 | `fruit-veggie-world-101` | 1-to-1-primary |
| `vegetables-002` | `fruit-veggie-world` | Ch 3: Vegetable Farm | 2/50 | `fruit-veggie-world-102` | 1-to-1-primary |
| `vegetables-003` | `fruit-veggie-world` | Ch 3: Vegetable Farm | 3/50 | `fruit-veggie-world-103` | 1-to-1-primary |
| `vegetables-004` | `fruit-veggie-world` | Ch 3: Vegetable Farm | 4/50 | `fruit-veggie-world-104` | 1-to-1-primary |
| `vegetables-005` | `fruit-veggie-world` | Ch 3: Vegetable Farm | 5/50 | `fruit-veggie-world-105` | 1-to-1-primary |
| `vegetables-006` | `fruit-veggie-world` | Ch 3: Vegetable Farm | 6/50 | `fruit-veggie-world-106` | 1-to-1-primary |
| `vegetables-007` | `fruit-veggie-world` | Ch 3: Vegetable Farm | 7/50 | `fruit-veggie-world-107` | 1-to-1-primary |
| `vegetables-008` | `fruit-veggie-world` | Ch 3: Vegetable Farm | 8/50 | `fruit-veggie-world-108` | 1-to-1-primary |
| `vegetables-009` | `fruit-veggie-world` | Ch 3: Vegetable Farm | 9/50 | `fruit-veggie-world-109` | 1-to-1-primary |
| `vegetables-010` | `fruit-veggie-world` | Ch 3: Vegetable Farm | 10/50 | `fruit-veggie-world-110` | 1-to-1-primary |
| `vegetables-011` | `fruit-veggie-world` | Ch 3: Vegetable Farm | 11/50 | `fruit-veggie-world-111` | 1-to-1-primary |
| `vegetables-012` | `fruit-veggie-world` | Ch 3: Vegetable Farm | 12/50 | `fruit-veggie-world-112` | 1-to-1-primary |
| `vegetables-013` | `fruit-veggie-world` | Ch 3: Vegetable Farm | 13/50 | `fruit-veggie-world-113` | 1-to-1-primary |
| `vegetables-014` | `fruit-veggie-world` | Ch 3: Vegetable Farm | 14/50 | `fruit-veggie-world-114` | 1-to-1-primary |
| `vegetables-015` | `fruit-veggie-world` | Ch 3: Vegetable Farm | 15/50 | `fruit-veggie-world-115` | 1-to-1-primary |
| `vegetables-016` | `fruit-veggie-world` | Ch 3: Vegetable Farm | 16/50 | `fruit-veggie-world-116` | 1-to-1-primary |
| `vegetables-017` | `fruit-veggie-world` | Ch 3: Vegetable Farm | 17/50 | `fruit-veggie-world-117` | 1-to-1-primary |
| `vegetables-018` | `fruit-veggie-world` | Ch 3: Vegetable Farm | 18/50 | `fruit-veggie-world-118` | 1-to-1-primary |
| `vegetables-019` | `fruit-veggie-world` | Ch 3: Vegetable Farm | 19/50 | `fruit-veggie-world-119` | 1-to-1-primary |
| `vegetables-020` | `fruit-veggie-world` | Ch 3: Vegetable Farm | 20/50 | `fruit-veggie-world-120` | 1-to-1-primary |
| `vegetables-021` | `fruit-veggie-world` | Ch 3: Vegetable Farm | 21/50 | `fruit-veggie-world-121` | 1-to-1-primary |
| `vegetables-022` | `fruit-veggie-world` | Ch 3: Vegetable Farm | 22/50 | `fruit-veggie-world-122` | 1-to-1-primary |
| `vegetables-023` | `fruit-veggie-world` | Ch 3: Vegetable Farm | 23/50 | `fruit-veggie-world-123` | 1-to-1-primary |
| `vegetables-024` | `fruit-veggie-world` | Ch 3: Vegetable Farm | 24/50 | `fruit-veggie-world-124` | 1-to-1-primary |
| `vegetables-025` | `fruit-veggie-world` | Ch 3: Vegetable Farm | 25/50 | `fruit-veggie-world-125` | 1-to-1-primary |
| `vegetables-026` | `fruit-veggie-world` | Ch 3: Vegetable Farm | 26/50 | `fruit-veggie-world-126` | 1-to-1-primary |
| `vegetables-027` | `fruit-veggie-world` | Ch 3: Vegetable Farm | 27/50 | `fruit-veggie-world-127` | 1-to-1-primary |
| `vegetables-028` | `fruit-veggie-world` | Ch 3: Vegetable Farm | 28/50 | `fruit-veggie-world-128` | 1-to-1-primary |
| `vegetables-029` | `fruit-veggie-world` | Ch 3: Vegetable Farm | 29/50 | `fruit-veggie-world-129` | 1-to-1-primary |
| `vegetables-030` | `fruit-veggie-world` | Ch 3: Vegetable Farm | 30/50 | `fruit-veggie-world-130` | 1-to-1-primary |
| `vegetables-031` | `fruit-veggie-world` | Ch 3: Vegetable Farm | 31/50 | `fruit-veggie-world-131` | 1-to-1-primary |
| `vegetables-032` | `fruit-veggie-world` | Ch 3: Vegetable Farm | 32/50 | `fruit-veggie-world-132` | 1-to-1-primary |
| `vegetables-033` | `fruit-veggie-world` | Ch 3: Vegetable Farm | 33/50 | `fruit-veggie-world-133` | 1-to-1-primary |
| `vegetables-034` | `fruit-veggie-world` | Ch 3: Vegetable Farm | 34/50 | `fruit-veggie-world-134` | 1-to-1-primary |
| `vegetables-035` | `fruit-veggie-world` | Ch 3: Vegetable Farm | 35/50 | `fruit-veggie-world-135` | 1-to-1-primary |
| `vegetables-036` | `fruit-veggie-world` | Ch 3: Vegetable Farm | 36/50 | `fruit-veggie-world-136` | 1-to-1-primary |
| `vegetables-037` | `fruit-veggie-world` | Ch 3: Vegetable Farm | 37/50 | `fruit-veggie-world-137` | 1-to-1-primary |
| `vegetables-038` | `fruit-veggie-world` | Ch 3: Vegetable Farm | 38/50 | `fruit-veggie-world-138` | 1-to-1-primary |
| `vegetables-039` | `fruit-veggie-world` | Ch 3: Vegetable Farm | 39/50 | `fruit-veggie-world-139` | 1-to-1-primary |
| `vegetables-040` | `fruit-veggie-world` | Ch 3: Vegetable Farm | 40/50 | `fruit-veggie-world-140` | 1-to-1-primary |
| `vegetables-041` | `fruit-veggie-world` | Ch 3: Vegetable Farm | 41/50 | `fruit-veggie-world-141` | 1-to-1-primary |
| `vegetables-042` | `fruit-veggie-world` | Ch 3: Vegetable Farm | 42/50 | `fruit-veggie-world-142` | 1-to-1-primary |
| `vegetables-043` | `fruit-veggie-world` | Ch 3: Vegetable Farm | 43/50 | `fruit-veggie-world-143` | 1-to-1-primary |
| `vegetables-044` | `fruit-veggie-world` | Ch 3: Vegetable Farm | 44/50 | `fruit-veggie-world-144` | 1-to-1-primary |
| `vegetables-045` | `fruit-veggie-world` | Ch 3: Vegetable Farm | 45/50 | `fruit-veggie-world-145` | 1-to-1-primary |
| `vegetables-046` | `fruit-veggie-world` | Ch 3: Vegetable Farm | 46/50 | `fruit-veggie-world-146` | 1-to-1-primary |
| `vegetables-047` | `fruit-veggie-world` | Ch 3: Vegetable Farm | 47/50 | `fruit-veggie-world-147` | 1-to-1-primary |
| `vegetables-048` | `fruit-veggie-world` | Ch 3: Vegetable Farm | 48/50 | `fruit-veggie-world-148` | 1-to-1-primary |
| `vegetables-049` | `fruit-veggie-world` | Ch 3: Vegetable Farm | 49/50 | `fruit-veggie-world-149` | 1-to-1-primary |
| `vegetables-050` | `fruit-veggie-world` | Ch 3: Vegetable Farm | 50/50 | `fruit-veggie-world-150` | 1-to-1-primary |
| `vegetables-051` | `fruit-veggie-world` | Ch 4: Harvest Valley | 1/50 | `fruit-veggie-world-151` | 1-to-1-primary |
| `vegetables-052` | `fruit-veggie-world` | Ch 4: Harvest Valley | 2/50 | `fruit-veggie-world-152` | 1-to-1-primary |
| `vegetables-053` | `fruit-veggie-world` | Ch 4: Harvest Valley | 3/50 | `fruit-veggie-world-153` | 1-to-1-primary |
| `vegetables-054` | `fruit-veggie-world` | Ch 4: Harvest Valley | 4/50 | `fruit-veggie-world-154` | 1-to-1-primary |
| `vegetables-055` | `fruit-veggie-world` | Ch 4: Harvest Valley | 5/50 | `fruit-veggie-world-155` | 1-to-1-primary |
| `vegetables-056` | `fruit-veggie-world` | Ch 4: Harvest Valley | 6/50 | `fruit-veggie-world-156` | 1-to-1-primary |
| `vegetables-057` | `fruit-veggie-world` | Ch 4: Harvest Valley | 7/50 | `fruit-veggie-world-157` | 1-to-1-primary |
| `vegetables-058` | `fruit-veggie-world` | Ch 4: Harvest Valley | 8/50 | `fruit-veggie-world-158` | 1-to-1-primary |
| `vegetables-059` | `fruit-veggie-world` | Ch 4: Harvest Valley | 9/50 | `fruit-veggie-world-159` | 1-to-1-primary |
| `vegetables-060` | `fruit-veggie-world` | Ch 4: Harvest Valley | 10/50 | `fruit-veggie-world-160` | 1-to-1-primary |
| `vegetables-061` | `fruit-veggie-world` | Ch 4: Harvest Valley | 11/50 | `fruit-veggie-world-161` | 1-to-1-primary |
| `vegetables-062` | `fruit-veggie-world` | Ch 4: Harvest Valley | 12/50 | `fruit-veggie-world-162` | 1-to-1-primary |
| `vegetables-063` | `fruit-veggie-world` | Ch 4: Harvest Valley | 13/50 | `fruit-veggie-world-163` | 1-to-1-primary |
| `vegetables-064` | `fruit-veggie-world` | Ch 4: Harvest Valley | 14/50 | `fruit-veggie-world-164` | 1-to-1-primary |
| `vegetables-065` | `fruit-veggie-world` | Ch 4: Harvest Valley | 15/50 | `fruit-veggie-world-165` | 1-to-1-primary |
| `vegetables-066` | `fruit-veggie-world` | Ch 4: Harvest Valley | 16/50 | `fruit-veggie-world-166` | 1-to-1-primary |
| `vegetables-067` | `fruit-veggie-world` | Ch 4: Harvest Valley | 17/50 | `fruit-veggie-world-167` | 1-to-1-primary |
| `vegetables-068` | `fruit-veggie-world` | Ch 4: Harvest Valley | 18/50 | `fruit-veggie-world-168` | 1-to-1-primary |
| `vegetables-069` | `fruit-veggie-world` | Ch 4: Harvest Valley | 19/50 | `fruit-veggie-world-169` | 1-to-1-primary |
| `vegetables-070` | `fruit-veggie-world` | Ch 4: Harvest Valley | 20/50 | `fruit-veggie-world-170` | 1-to-1-primary |
| `vegetables-071` | `fruit-veggie-world` | Ch 4: Harvest Valley | 21/50 | `fruit-veggie-world-171` | 1-to-1-primary |
| `vegetables-072` | `fruit-veggie-world` | Ch 4: Harvest Valley | 22/50 | `fruit-veggie-world-172` | 1-to-1-primary |
| `vegetables-073` | `fruit-veggie-world` | Ch 4: Harvest Valley | 23/50 | `fruit-veggie-world-173` | 1-to-1-primary |
| `vegetables-074` | `fruit-veggie-world` | Ch 4: Harvest Valley | 24/50 | `fruit-veggie-world-174` | 1-to-1-primary |
| `vegetables-075` | `fruit-veggie-world` | Ch 4: Harvest Valley | 25/50 | `fruit-veggie-world-175` | 1-to-1-primary |
| `vegetables-076` | `fruit-veggie-world` | Ch 4: Harvest Valley | 26/50 | `fruit-veggie-world-176` | 1-to-1-primary |
| `vegetables-077` | `fruit-veggie-world` | Ch 4: Harvest Valley | 27/50 | `fruit-veggie-world-177` | 1-to-1-primary |
| `vegetables-078` | `fruit-veggie-world` | Ch 4: Harvest Valley | 28/50 | `fruit-veggie-world-178` | 1-to-1-primary |
| `vegetables-079` | `fruit-veggie-world` | Ch 4: Harvest Valley | 29/50 | `fruit-veggie-world-179` | 1-to-1-primary |
| `vegetables-080` | `fruit-veggie-world` | Ch 4: Harvest Valley | 30/50 | `fruit-veggie-world-180` | 1-to-1-primary |
| `vegetables-081` | `fruit-veggie-world` | Ch 4: Harvest Valley | 31/50 | `fruit-veggie-world-181` | 1-to-1-primary |
| `vegetables-082` | `fruit-veggie-world` | Ch 4: Harvest Valley | 32/50 | `fruit-veggie-world-182` | 1-to-1-primary |
| `vegetables-083` | `fruit-veggie-world` | Ch 4: Harvest Valley | 33/50 | `fruit-veggie-world-183` | 1-to-1-primary |
| `vegetables-084` | `fruit-veggie-world` | Ch 4: Harvest Valley | 34/50 | `fruit-veggie-world-184` | 1-to-1-primary |
| `vegetables-085` | `fruit-veggie-world` | Ch 4: Harvest Valley | 35/50 | `fruit-veggie-world-185` | 1-to-1-primary |
| `vegetables-086` | `fruit-veggie-world` | Ch 4: Harvest Valley | 36/50 | `fruit-veggie-world-186` | 1-to-1-primary |
| `vegetables-087` | `fruit-veggie-world` | Ch 4: Harvest Valley | 37/50 | `fruit-veggie-world-187` | 1-to-1-primary |
| `vegetables-088` | `fruit-veggie-world` | Ch 4: Harvest Valley | 38/50 | `fruit-veggie-world-188` | 1-to-1-primary |
| `vegetables-089` | `fruit-veggie-world` | Ch 4: Harvest Valley | 39/50 | `fruit-veggie-world-189` | 1-to-1-primary |
| `vegetables-090` | `fruit-veggie-world` | Ch 4: Harvest Valley | 40/50 | `fruit-veggie-world-190` | 1-to-1-primary |
| `vegetables-091` | `fruit-veggie-world` | Ch 4: Harvest Valley | 41/50 | `fruit-veggie-world-191` | 1-to-1-primary |
| `vegetables-092` | `fruit-veggie-world` | Ch 4: Harvest Valley | 42/50 | `fruit-veggie-world-192` | 1-to-1-primary |
| `vegetables-093` | `fruit-veggie-world` | Ch 4: Harvest Valley | 43/50 | `fruit-veggie-world-193` | 1-to-1-primary |
| `vegetables-094` | `fruit-veggie-world` | Ch 4: Harvest Valley | 44/50 | `fruit-veggie-world-194` | 1-to-1-primary |
| `vegetables-095` | `fruit-veggie-world` | Ch 4: Harvest Valley | 45/50 | `fruit-veggie-world-195` | 1-to-1-primary |
| `vegetables-096` | `fruit-veggie-world` | Ch 4: Harvest Valley | 46/50 | `fruit-veggie-world-196` | 1-to-1-primary |
| `vegetables-097` | `fruit-veggie-world` | Ch 4: Harvest Valley | 47/50 | `fruit-veggie-world-197` | 1-to-1-primary |
| `vegetables-098` | `fruit-veggie-world` | Ch 4: Harvest Valley | 48/50 | `fruit-veggie-world-198` | 1-to-1-primary |
| `vegetables-099` | `fruit-veggie-world` | Ch 4: Harvest Valley | 49/50 | `fruit-veggie-world-199` | 1-to-1-primary |
| `vegetables-100` | `fruit-veggie-world` | Ch 4: Harvest Valley | 50/50 | `fruit-veggie-world-200` | 1-to-1-primary |

### Newly Allocated Chapter 5 Expansion: `fruit-veggie-world` Fantasy Garden Finale (50 levels)

| New Level ID | Chapter | Ch. Level | Difficulty Band | Required Hits | Ammo |
| --- | --- | --- | --- | --- | --- |
| `fruit-veggie-world-201` | Ch 5: Fantasy Garden Finale | 1/50 | Band 7 (Expert Gauntlet) | 20 | 104 |
| `fruit-veggie-world-202` | Ch 5: Fantasy Garden Finale | 2/50 | Band 7 (Expert Gauntlet) | 20 | 91 |
| `fruit-veggie-world-203` | Ch 5: Fantasy Garden Finale | 3/50 | Band 7 (Expert Gauntlet) | 21 | 111 |
| `fruit-veggie-world-204` | Ch 5: Fantasy Garden Finale | 4/50 | Band 7 (Expert Gauntlet) | 21 | 129 |
| `fruit-veggie-world-205` | Ch 5: Fantasy Garden Finale | 5/50 | Band 7 (Expert Gauntlet) | 21 | 113 |
| `fruit-veggie-world-206` | Ch 5: Fantasy Garden Finale | 6/50 | Band 7 (Expert Gauntlet) | 21 | 127 |
| `fruit-veggie-world-207` | Ch 5: Fantasy Garden Finale | 7/50 | Band 7 (Expert Gauntlet) | 21 | 80 |
| `fruit-veggie-world-208` | Ch 5: Fantasy Garden Finale | 8/50 | Band 7 (Expert Gauntlet) | 21 | 95 |
| `fruit-veggie-world-209` | Ch 5: Fantasy Garden Finale | 9/50 | Band 7 (Expert Gauntlet) | 21 | 111 |
| `fruit-veggie-world-210` | Ch 5: Fantasy Garden Finale | 10/50 | Band 7 (Expert Gauntlet) | 21 | 111 |
| `fruit-veggie-world-211` | Ch 5: Fantasy Garden Finale | 11/50 | Band 7 (Expert Gauntlet) | 21 | 113 |
| `fruit-veggie-world-212` | Ch 5: Fantasy Garden Finale | 12/50 | Band 7 (Expert Gauntlet) | 21 | 80 |
| `fruit-veggie-world-213` | Ch 5: Fantasy Garden Finale | 13/50 | Band 7 (Expert Gauntlet) | 21 | 131 |
| `fruit-veggie-world-214` | Ch 5: Fantasy Garden Finale | 14/50 | Band 7 (Expert Gauntlet) | 21 | 129 |
| `fruit-veggie-world-215` | Ch 5: Fantasy Garden Finale | 15/50 | Band 7 (Expert Gauntlet) | 21 | 95 |
| `fruit-veggie-world-216` | Ch 5: Fantasy Garden Finale | 16/50 | Band 7 (Expert Gauntlet) | 21 | 111 |
| `fruit-veggie-world-217` | Ch 5: Fantasy Garden Finale | 17/50 | Band 7 (Expert Gauntlet) | 22 | 100 |
| `fruit-veggie-world-218` | Ch 5: Fantasy Garden Finale | 18/50 | Band 7 (Expert Gauntlet) | 22 | 100 |
| `fruit-veggie-world-219` | Ch 5: Fantasy Garden Finale | 19/50 | Band 7 (Expert Gauntlet) | 22 | 167 |
| `fruit-veggie-world-220` | Ch 5: Fantasy Garden Finale | 20/50 | Band 7 (Expert Gauntlet) | 22 | 118 |
| `fruit-veggie-world-221` | Ch 5: Fantasy Garden Finale | 21/50 | Band 7 (Expert Gauntlet) | 22 | 113 |
| `fruit-veggie-world-222` | Ch 5: Fantasy Garden Finale | 22/50 | Band 7 (Expert Gauntlet) | 22 | 113 |
| `fruit-veggie-world-223` | Ch 5: Fantasy Garden Finale | 23/50 | Band 7 (Expert Gauntlet) | 22 | 82 |
| `fruit-veggie-world-224` | Ch 5: Fantasy Garden Finale | 24/50 | Band 7 (Expert Gauntlet) | 22 | 100 |
| `fruit-veggie-world-225` | Ch 5: Fantasy Garden Finale | 25/50 | Band 7 (Expert Gauntlet) | 22 | 100 |
| `fruit-veggie-world-226` | Ch 5: Fantasy Garden Finale | 26/50 | Band 7 (Expert Gauntlet) | 22 | 136 |
| `fruit-veggie-world-227` | Ch 5: Fantasy Garden Finale | 27/50 | Band 7 (Expert Gauntlet) | 22 | 100 |
| `fruit-veggie-world-228` | Ch 5: Fantasy Garden Finale | 28/50 | Band 7 (Expert Gauntlet) | 22 | 113 |
| `fruit-veggie-world-229` | Ch 5: Fantasy Garden Finale | 29/50 | Band 7 (Expert Gauntlet) | 22 | 100 |
| `fruit-veggie-world-230` | Ch 5: Fantasy Garden Finale | 30/50 | Band 7 (Expert Gauntlet) | 22 | 118 |
| `fruit-veggie-world-231` | Ch 5: Fantasy Garden Finale | 31/50 | Band 8 (Mastery Finale) | 23 | 104 |
| `fruit-veggie-world-232` | Ch 5: Fantasy Garden Finale | 32/50 | Band 8 (Mastery Finale) | 23 | 140 |
| `fruit-veggie-world-233` | Ch 5: Fantasy Garden Finale | 33/50 | Band 8 (Mastery Finale) | 23 | 122 |
| `fruit-veggie-world-234` | Ch 5: Fantasy Garden Finale | 34/50 | Band 8 (Mastery Finale) | 23 | 104 |
| `fruit-veggie-world-235` | Ch 5: Fantasy Garden Finale | 35/50 | Band 8 (Mastery Finale) | 23 | 140 |
| `fruit-veggie-world-236` | Ch 5: Fantasy Garden Finale | 36/50 | Band 8 (Mastery Finale) | 23 | 104 |
| `fruit-veggie-world-237` | Ch 5: Fantasy Garden Finale | 37/50 | Band 8 (Mastery Finale) | 23 | 140 |
| `fruit-veggie-world-238` | Ch 5: Fantasy Garden Finale | 38/50 | Band 8 (Mastery Finale) | 23 | 122 |
| `fruit-veggie-world-239` | Ch 5: Fantasy Garden Finale | 39/50 | Band 8 (Mastery Finale) | 23 | 122 |
| `fruit-veggie-world-240` | Ch 5: Fantasy Garden Finale | 40/50 | Band 8 (Mastery Finale) | 23 | 104 |
| `fruit-veggie-world-241` | Ch 5: Fantasy Garden Finale | 41/50 | Band 8 (Mastery Finale) | 23 | 158 |
| `fruit-veggie-world-242` | Ch 5: Fantasy Garden Finale | 42/50 | Band 8 (Mastery Finale) | 23 | 104 |
| `fruit-veggie-world-243` | Ch 5: Fantasy Garden Finale | 43/50 | Band 8 (Mastery Finale) | 23 | 122 |
| `fruit-veggie-world-244` | Ch 5: Fantasy Garden Finale | 44/50 | Band 8 (Mastery Finale) | 23 | 122 |
| `fruit-veggie-world-245` | Ch 5: Fantasy Garden Finale | 45/50 | Band 8 (Mastery Finale) | 24 | 127 |
| `fruit-veggie-world-246` | Ch 5: Fantasy Garden Finale | 46/50 | Band 8 (Mastery Finale) | 24 | 109 |
| `fruit-veggie-world-247` | Ch 5: Fantasy Garden Finale | 47/50 | Band 8 (Mastery Finale) | 24 | 125 |
| `fruit-veggie-world-248` | Ch 5: Fantasy Garden Finale | 48/50 | Band 8 (Mastery Finale) | 24 | 109 |
| `fruit-veggie-world-249` | Ch 5: Fantasy Garden Finale | 49/50 | Band 8 (Mastery Finale) | 24 | 107 |
| `fruit-veggie-world-250` | Ch 5: Fantasy Garden Finale | 50/50 | Band 8 (Mastery Finale) | 24 | 107 |
