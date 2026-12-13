# BlinkFireShot v1.0 PRC — CrazyGames Submission Metadata & Asset Checklist

> **Provisional Title Notice**: `BlinkFireShot` is a provisional working title. No trademark or domain clearance is claimed in this document.

---

## 1. Portal Listing Metadata

| Field | Value |
|---|---|
| **Title** | BlinkFireShot *(provisional working name)* |
| **Release Version** | `1.0.0` (v1.0 PRC) |
| **Launch Target** | CrazyGames Basic Launch |
| **Primary Category** | Arcade / Shooting |
| **Secondary Tags / Keywords** | `arcade`, `precision shooter`, `2d shooter`, `reflex`, `aiming`, `target practice`, `rail shooter`, `casual`, `single-player`, `levels` |
| **Primary Language** | English (`en`) |
| **Orientation Support** | Landscape primary (`16:9` base world `1280×720`, responsive `Phaser.Scale.FIT` across desktop & mobile viewports) |
| **Content Rating Target** | PEGI 12 appropriate — stylized non-lethal arcade-tag impact rings and score popups; no blood, gore, realistic violence, profanity, gambling, or user chat |
| **Monetization / Ads** | None (zero external ads, zero in-app purchases, zero payment gateways, zero paywalls) |
| **CrazyGames Developer Portal — Progress Save Toggle** | **REQUIRED: Enable "Progress Save"** in the CrazyGames Developer Portal submission form because BlinkFireShot uses the CrazyGames HTML5 SDK v3 Data Module (`SDK.data`) for guest and logged-in player saves. |

### Short Description (<= 160 characters)
Slide along the bottom rail, aim across the upper 180° firing arc, and make every single shot count across five modes, 500 levels, five weapons, and tactical grenades.

### Full Description
**BlinkFireShot** is a precision 2D HTML5 arcade shooter built around clean mechanics, readable waves, and disciplined aiming.

Control a horizontally moving turret locked to the bottom rail while rotating the barrel independently across the upper 180-degree firing arc. Targets enter from every direction—including lower-origin targets that arc cleanly upward into reachable space—challenging your reflexes, positioning, reload timing, and limited-radius grenade usage.

Every normal trigger input fires **exactly one projectile**, and each projectile registers at most **one hit**. Progress through **five themed modes**—Herbivores, Carnivores, Omnivores, Fruits, and Vegetables—each spanning **100 configurable levels** (500 levels total). Unlock five distinct progression weapons from the Basic Rifle to the Elite Rifle, track personal best scores and shooting accuracy, and unlock eight built-in achievements.

### Key Features
- **Strict Precision Rule**: 1 firing input = 1 projectile; max 1 hit per projectile.
- **Fixed Bottom Rail & Upper 180° Arc**: Move horizontally while aiming independently above the rail plane.
- **Five Themed Modes**: Herbivores, Carnivores, Omnivores, Fruits, and Vegetables.
- **500 Configurable Levels**: 100 progressively scaled levels per mode across 8 difficulty bands.
- **Five Progression Weapons**: Basic Rifle (L1), Double Barrel (L10), Rapid Shooter (L25), Advanced Shooter (L50), Elite Rifle (L100).
- **Tactical Limited-Radius Grenades**: Bounded crowd control kept separate from individual shooting accuracy.
- **Progress Persistence**: Uses CrazyGames Data Module when hosted on CrazyGames (with corrupt-save protection) and browser LocalStorage in standalone mode.

---

## 2. Controls Reference (For Portal Listing)

### Desktop Controls
- **Move Gun Left**: `A` or `Left Arrow`
- **Move Gun Right**: `D` or `Right Arrow`
- **Aim Barrel**: `Mouse Movement` (upper 180° arc above the rail plane)
- **Fire Single Projectile**: `Left Mouse Click`
- **Reload Weapon**: `R`
- **Deploy Grenade**: `G`
- **Pause / Resume**: `Escape` or `Space`

### Mobile / Touch Controls
- **Move Gun**: On-screen `Left` / `Right` buttons or optional drag along the bottom rail
- **Aim**: Touch anywhere in the upper 180° firing arc
- **Fire**: Dedicated `FIRE` button or tap in upper arc
- **Reload / Grenade / Pause**: Dedicated separated touch buttons (auto-enabled on touch-primary devices and CrazyGames mobile/tablet detection)

---

## 3. Cover Artwork Assets & Verified Portal Specifications

Verified against current CrazyGames Developer Portal cover requirements:
- **Landscape Cover**: `1920 × 1080` (`16:9`)
- **Portrait Cover**: `800 × 1200` (`2:3`)
- **Square Cover**: `800 × 800` (`1:1`)
- **Text Rule**: Only the game title (`BlinkFireShot`) should appear on covers; no promotional badges, slogans, or "Play Now" tags.

Original cover master assets included in the source package under `submission-assets/covers/` (kept strictly outside `dist/` so the runtime bundle remains lean):

| File | Current Master Size | Portal Target Size | Notes Before Portal Upload |
|---|---|---|---|
| `submission-assets/covers/blinkfireshot-cover-landscape-16x9.jpg` | `1376 × 768` (`577,777 B`) | `1920 × 1080` (`16:9`) | Upscale/export to exact `1920×1080` before upload; title-only text verified. |
| `submission-assets/covers/blinkfireshot-cover-portrait-2x3.jpg` | `848 × 1264` (`575,405 B`) | `800 × 1200` (`2:3`) | Resize/export to exact `800×1200` before upload; title-only text verified. |
| `submission-assets/covers/blinkfireshot-cover-square-1x1.jpg` | `1024 × 1024` (`640,984 B`) | `800 × 800` (`1:1`) | Resize/export to exact `800×800`; optionally retouch the subtle `180°` graphic callout if CrazyGames cover moderation requests strictly title-only lettering. |

---

## 4. Gameplay Screenshots & Preview Videos (Operator Capture Required)

Because the build environment has no headless browser or GPU display server installed, **real live-build screenshots and CrazyGames preview videos were NOT fabricated** and must be captured directly from the running `dist/` production build before final portal upload:

### Recommended Real Gameplay Screenshots (Capture from `npm run preview` or CrazyGames Preview Tool)
1. **Main Menu** (`1280×720` / `1920×1080`) — showing mode overview and firing arc diagram.
2. **Mode Selection / Level Selection** — showing the five themed campaigns and level progression grid.
3. **Active Gameplay — Herbivores / Carnivores** — showing bottom rail turret, upper 180° reticle, active targets, and non-lethal arcade-tag impact rings.
4. **Active Gameplay — Fruits / Vegetables + Grenade Blast** — showing variety of themes and bounded grenade blast radius.
5. **Weapon Inventory or Results Screen** — showing five unlockable weapons and reconciled score/accuracy breakdown.

### CrazyGames Preview Videos (Mandatory on Portal)
- **Landscape Video**: `1080p` (`16:9`), max `20 seconds`, max `50 MB`, **no audio**.
- **Portrait Video**: `1080p` (`2:3`), max `20 seconds`, max `50 MB`, **no audio**.

---

## 5. Legal, Originality & Privacy Checklist

| Item | Status | Notes |
|---|---|---|
| **Game Code & Mechanics** | Original | Custom TypeScript/React/Phaser 4.3 implementation created for BlinkFireShot. |
| **Visual Sprites & Effects** | Original Procedural | All 33 target textures and arcade-tag effects are generated procedurally on HTML5 Canvas at runtime (`src/game/texture-generator.ts`). Zero copied third-party artwork. |
| **Audio & Music** | Original Procedural | All SFX and background arcade pulse are synthesized procedurally via Web Audio API (`src/audio/audio-manager.ts`). Zero unlicensed audio files. |
| **Fonts** | System Native | Zero external font CDNs (Google Fonts removed in v1.0 PRC). Uses operating-system UI/monospace stacks only. |
| **Third-Party Libraries** | Open-Source Licensed | `react`, `react-dom`, `phaser` (MIT), `lucide-react` (ISC), `tailwindcss` (MIT), `vite` (MIT). |
| **External Network Calls** | CrazyGames SDK Only | `index.html` loads only the official `https://sdk.crazygames.com/crazygames-sdk-v3.js` script. Zero third-party analytics, ads, trackers, or font CDNs. |
| **Privacy & Player Data** | Minimal Local/Platform Save Only | Stores gameplay progression, local personal bests, achievements, and settings via CrazyGames Data Module (on CrazyGames) or browser LocalStorage (standalone). Collects no PII, emails, or external telemetry. |
| **Title Trademark Status** | **Provisional / Unchecked** | `BlinkFireShot` has **not** undergone legal trademark or domain clearance. Product owner must verify naming rights prior to commercial publication. |
