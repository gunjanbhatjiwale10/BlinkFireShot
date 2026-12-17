# BlinkFireShot v1.2 — M1 Mobile Motion Control Feasibility & Platform Constraints

**Milestone:** M1 — Architecture Freeze (Section 5)  
**Feasibility Status:** **`CONDITIONAL`** (Technically feasible at ₹0 cost on modern HTTPS mobile browsers; conditional on host iframe Permissions-Policy in CrazyGames and mandatory physical iOS/Android verification in M4/M7).

---

## 1. Platform & Browser Constraint Audit

**Core Rule:** Never assume `typeof window.DeviceOrientationEvent !== 'undefined'` means working motion sensors. Desktop browsers and restricted cross-origin iframes frequently expose the constructor while firing zero events or `null` orientation values.

| Constraint | Technical Reality | Required Handling in M4 (`MotionInputController`) |
|---|---|---|
| **1. Secure Context (HTTPS)** | Modern iOS Safari and Android Chrome only deliver `DeviceOrientationEvent` / `DeviceMotionEvent` inside HTTPS secure contexts (`window.isSecureContext === true`). Plain HTTP LAN previews silently withhold sensor events. | Check `window.isSecureContext` before attempting sensor enable; if `false`, report `'unsupported-insecure-context'` and remain on Touch controls with an informative message. |
| **2. iOS 13+ Explicit Permission Gate** | Safari / WebKit on iOS/iPadOS requires calling `DeviceOrientationEvent.requestPermission()` (and/or `DeviceMotionEvent.requestPermission()`) **synchronously inside a direct user gesture** (`click`/`touchend`). Calling it on page load rejects immediately. | Never request permission on boot. Provide an explicit **"Enable Motion Controls"** button in Settings (and optional quick toggle) that invokes `requestPermission()` inside the click handler and handles `'granted'`, `'denied'`, and thrown errors cleanly. |
| **3. CrazyGames Iframe Embedding & Permissions-Policy** | Inside CrazyGames, the game runs inside a cross-origin `<iframe>`. Chromium/Safari Permissions Policy blocks `accelerometer` and `gyroscope` inside cross-origin iframes **unless** the host iframe explicitly includes `allow="accelerometer; gyroscope"` (or matching `Permissions-Policy` HTTP header). | **1.5-second Sensor Heartbeat Probe:** After attaching listeners, wait up to `1,500 ms` for at least one event containing finite non-null numeric tilt data. If no valid sample arrives, classify state as `'iframe-blocked-or-no-sensor'`, detach listeners, automatically revert active control to `'touch'`, and display a clear, non-intrusive notice. **Must be verified live inside CrazyGames Preview during M4/M7.** |
| **4. Android vs. iOS Orientation Angle APIs** | Modern Android Chrome and iOS 16.4+ expose `screen.orientation.angle` (`0`, `90`, `180`, `270`). Older iOS Safari builds exposed deprecated `window.orientation` (`0`, `90`, `-90`, `180`), where `-90` corresponds to `270`. Also, `gamma` / `beta` axis signs can invert across `90°` vs `270°` landscape orientations. | Implement `getNormalizedScreenAngle(): 0 | 90 | 180 | 270` normalizing both `screen.orientation?.angle` and legacy `window.orientation` (`((angle % 360) + 360) % 360`). Listen to both `screen.orientation.change` and `window.resize` with a `100 ms` settle debounce. |
| **5. Gimbal-Lock / Steep-Pitch Flip** | When a player holds a phone near-vertical (`beta ≈ 80°–100°`) in portrait mode, raw Euler `gamma` suffers from gimbal lock and sudden `±90°` sign flips. | **Primary Sensor Strategy:** Read `DeviceMotionEvent.accelerationIncludingGravity` `(ax, ay, az)` when finite and non-null, projecting the gravity vector onto the screen's horizontal right axis via `getNormalizedScreenAngle()` — this is mathematically **gimbal-lock free**! Fall back to clamped Euler `DeviceOrientationEvent` `(beta, gamma)` when gravity acceleration is unavailable. |
| **6. Privacy & Zero-Telemetry Rule** | Motion sensors can be abused for fingerprinting if sent off-device. | **Zero transmission:** Raw sensor events exist exclusively inside transient in-memory floats in `MotionInputController`; zero sensor values are ever logged to network, analytics, or external endpoints. |

---

## 2. Orientation-Aware Axis Remapping Math

Given screen angle `θ ∈ {0, 90, 180, 270}`:

### A. Primary: Gravity-Vector Lateral Tilt (Gimbal-Free)
Let `(gx, gy)` be `accelerationIncludingGravity.x` and `.y` normalized by `g = 9.81 m/s²` (note: iOS Safari negates `accelerationIncludingGravity` axes relative to Android Chrome; M4 will include a platform sign normalizer + user-accessible **Invert Axis** toggle):
- `θ = 0°` (Portrait Upright): lateral axis = `gx`
- `θ = 180°` (Portrait Upside-Down): lateral axis = `-gx`
- `θ = 90°` (Landscape Left — home/USB right): lateral axis = `-gy`
- `θ = 270°` (Landscape Right — home/USB left): lateral axis = `+gy`
- Effective tilt angle in degrees: `tiltDeg = asin(clamp(lateral / g, -1, 1)) * (180 / Math.PI)`

### B. Fallback: Euler `DeviceOrientationEvent` `(beta, gamma)`
- `θ = 0°`: `tiltDeg = clamp(gamma, -45, 45)`
- `θ = 180°`: `tiltDeg = clamp(-gamma, -45, 45)`
- `θ = 90°`: `tiltDeg = clamp(beta, -45, 45)`
- `θ = 270°`: `tiltDeg = clamp(-beta, -45, 45)`

---

## 3. Signal Conditioning, Calibration & Rail Steering Pipeline

```
  Raw tiltDeg ──► Subtract neutralOffsetDeg (calibration)
                         │
                         ▼
                  Apply invertAxis (-1 if inverted)
                         │
                         ▼
                  Low-pass EMA filter (alpha = 0.25) ──► smooths hand jitter
                         │
                         ▼
                  Apply deadzoneDeg (default 4°, range 2°–10°)
                  if |filtered| <= deadzoneDeg → output = 0
                  else remap [deadzoneDeg .. maxTiltDeg] → [0 .. 1]
                         │
                         ▼
                  Scale by sensitivity (0.5× – 2.0×) and clamp [-1, +1]
                         │
                         ▼
                  Feed GunController.moveHorizontal(steer, dtSec)
```

- **Calibration (`calibrateNeutral()`):** Captures the current filtered raw tilt angle (clamped to `[-35°, +35°]`) as `neutralOffsetDeg`. Triggered from Settings ("Calibrate Tilt Now") OR a 1-tap **"Re-Center Tilt"** button in the Pause overlay, AND automatically re-zeroed softly on portrait ↔ landscape rotation.
- **Separate Controls Guarantee:** Motion steers **horizontal gun rail movement ONLY**. Aiming (touch upper arena), firing (FIRE button or tap), reload (`R` / reload button), and grenade (`G` / grenade button) remain completely separate.
- **Unconditional Touch Fallback:**
  - Default `controlMode` is `'touch'`.
  - Switching back to `'touch'` is always 1 tap in Settings or Pause.
  - Even while `'motion'` is active, touching the Left/Right rail pads or desktop `A`/`D` keys immediately overrides motion steering on that frame with zero conflict.

---

## 4. Verification Honesty Boundary

- **Automated Unit Tests (M4):** Can deterministically verify orientation angle remapping (`0°/90°/180°/270°`), deadzone filtering, calibration offset, sensitivity scaling, permission denial handling, and 1.5s heartbeat fallback using mocked browser events.
- **Real Physical Device & CrazyGames Preview Verification (M4/M7 Gate):** Motion controls **cannot** be declared "verified complete" until tested on:
  1. Physical **iOS Safari** (iPhone/iPad) — verifying HTTPS permission dialog, portrait & both landscape orientations, and axis sign parity.
  2. Physical **Android Chrome** — verifying sensor responsiveness, orientation change remapping, and deadzone comfort.
  3. Live **CrazyGames Developer Portal Preview** — verifying whether the host iframe allows `accelerometer`/`gyroscope` or triggers graceful automatic touch fallback.
