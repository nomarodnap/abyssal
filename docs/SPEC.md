# ABYSSAL — Expedition Specification

> **Canonical Domain Vocabulary**: All code, identifiers, UI copy, tests, and documentation MUST adhere to [GLOSSARY.md](../GLOSSARY.md) and the architectural decisions in [docs/adr/](adr/). All user-facing copy is English only.

---

## 1. Mission Overview

**ABYSSAL** is an interactive deep-sea oceanographic **Dive** descending vertically from the ocean surface (`0m`) to the floor of the Mariana Trench at Challenger Deep (`11,000m`) aboard research submersible `ABYSSAL-IV`.

- **Rendering Architecture** ([ADR-0001](adr/0001-hybrid-rendering-pipeline.md)): Hybrid three-layer pipeline:
  1. **WebGL2 GLSL Shader Canvas** — real-time surface water caustics, depth-reactive pelagic fog/gradient, volumetric tungsten **Spotlight** illumination, and **Active Sonar Ping** refraction ripples.
  2. **HTML5 2D Canvas** — ambient rising/drifting marine snow particulates scaled by **Depth** and **Ocean Zone**.
  3. **Interactive DOM / SVG Layer** — bioluminescent **Specimens**, sunken **Artifacts**, editorial typography, dual-edge telemetry HUD, **Telemetry Lock** reticles, and the **Submersible Log**.
- **Scroll Physics**: Native vertical document scroll coupled with GSAP `ScrollTrigger` damped scrubbing across the water column, plus GSAP damped camera glide when jumping between **Ocean Zones** or clicking `Ascend to Surface`.

---

## 2. Five Ocean Zones & Piecewise Non-Linear Depth Scale

Per [ADR-0002](adr/0002-piecewise-depth-scale.md), vertical scroll progress `p ∈ [0, 1]` maps to **Depth** (`0m → 11,000m`) via a piecewise non-linear scale so shallow pelagic strata remain spacious and explorable rather than compressed into the top 2% of scroll distance.

| Ocean Zone (`OceanZoneId`) | Depth Range | Scroll Budget (`startProgress → endProgress`) | Primary Ambient Palette | Bioluminescent / Lighting Accent |
| --- | --- | --- | --- | --- |
| **Sunlight** (`sunlight`) | `0m – 200m` | `0.00 – 0.16` (16%) | `#0E4D64` (deep teal) & `#64DFDF` (surface caustic cyan) | Natural solar shafts & surface caustics |
| **Twilight** (`twilight`) | `200m – 1,000m` | `0.16 – 0.36` (20%) | `#071E3D` (mesopelagic navy) | Electric cyan `#00F5D4`; darkness smoothly ramps toward blackout |
| **Midnight** (`midnight`) | `1,000m – 4,000m` | `0.36 – 0.62` (26%) | `#02050A` (bathypelagic ink) | Automatic tungsten **Spotlight** `#FFE5B4`; coral `#FF2A85` & cyan `#00F5D4` |
| **Abyssal** (`abyssal`) | `4,000m – 6,000m` | `0.62 – 0.80` (18%) | `#010306` (abyssal pitch) | Tungsten **Spotlight** `#FFE5B4`; Atolla crimson-coral `#FF2A85` & vent glow |
| **Hadal** (`hadal`) | `6,000m – 11,000m` | `0.80 – 1.00` (20%) | `#000000` (Challenger Deep void) | Tungsten **Spotlight** `#FFE5B4`; electric cyan `#00F5D4` telemetry |

### Bioluminescent & Instrumentation Palette Tokens
- **Electric Cyan** (`--color-biolum-cyan`): `#00F5D4` — sonar pulses, telemetry locks, primary pelagic bioluminescence.
- **Siphonophore Coral** (`--color-biolum-coral`): `#FF2A85` — deep-sea alarm bioluminescence, hydrothermal / red-spectrum cues.
- **Tungsten Spotlight** (`--color-spotlight-tungsten`): `#FFE5B4` — submersible radial illumination beam below `1,000m`.
- **Obsidian Glass** (`--color-obsidian-surface`): translucent dark obsidian (`rgba(4, 9, 16, 0.84)` with backdrop blur and crisp subtle cyan/slate hairlines) for HUD panels and the **Submersible Log**.

### Physical Telemetry Interpolation
The **Altimeter** continuously interpolates physically realistic oceanographic values from **Depth** (`d ∈ [0, 11000]`):
- **Depth**: `0m` → `11,000m` (integer meters, formatted with thousands separator, `tabular-nums`).
- **Hydrostatic Pressure**: `1.0 ATM` at `0m` → `1,086 ATM` at `11,000m` (continuous curve following sea-water hydrostatic pressure `~1 + d * 0.09864`, reaching `1,086 ATM` at `11,000m`).
- **Ambient Water Temperature**: `24.0°C` at `0m` → `1.2°C` at `11,000m` (thermocline decay: rapid cooling across `0–1,000m` from `24°C` down to `~4°C`, gradual cooling through Midnight/Abyssal down to `1.2°C` in the Hadal trench).

---

## 3. Core Visual & Interactive Experience

### 3.1 Hero Surface Opening (`0m`)
- Layered **WebGL2 animated water caustics**, **rising 2D Canvas marine snow**, and a **surface sunbeams plate**.
- Monumental centered editorial serif headline: **`BELOW THE LIGHT.`**
- Subtle monospaced expedition metadata line: `MARIANA TRENCH · 11°22'N 142°35'E · VESSEL: ABYSSAL-IV`.
- Uncluttered descent cue inviting the visitor to begin the **Dive**.

### 3.2 Dual-Edge Desktop HUD (Compact Bar on Mobile)
- **Top Bar**:
  - Vessel identifier: `ABYSSAL-IV`
  - **Hydrophone** toggle (`HYDROPHONE`, muted/off by default; visual icon + explicit `ON`/`OFF` text state)
  - **Spotlight** toggle (`SPOTLIGHT [L]`; visual icon + explicit `ON`/`OFF` state, indicates auto-engaged below `1,000m` while still toggleable)
  - Discovery counter: `LOGGED X / 12` (clicking may open or highlight dive log progress)
- **Left Edge — Trench Cross-Section Map** (Desktop; collapsed into compact zone switcher/bar on mobile):
  - Stylized bathymetric profile SVG of the Mariana Trench plotting all five **Ocean Zones** and current submersible depth marker.
  - Clickable zone dive markers triggering a GSAP damped camera glide to the target **Ocean Zone** (instant jump under `prefers-reduced-motion: reduce`).
- **Right Edge — Altimeter** (Desktop; integrated compact readout on mobile):
  - Live `tabular-nums` telemetry readouts: **Depth** (`0m → 11,000m`), Pressure (`1 ATM → 1,086 ATM`), Temperature (`24°C → 1.2°C`), plus active **Ocean Zone** label.

### 3.3 Volumetric Spotlight (`>= 1,000m` Auto-Engage)
- Ambient darkness ramps smoothly through the **Twilight** zone (`200m → 1,000m`).
- At `Depth >= 1,000m`, the water column reaches near-blackout and the volumetric tungsten (`#FFE5B4`) radial **Spotlight** engages automatically (unless manually toggled off by the user).
- **Visibility Contract**:
  - **Specimens** emit faint bioluminescent cues outside the **Spotlight** beam and reveal full anatomical detail inside the beam.
  - **Artifacts** and deep-sea topography remain shrouded in darkness outside the **Spotlight** beam until illuminated or pinged by **Active Sonar**.
- **Controls**: Toggleable anytime via the HUD `SPOTLIGHT [L]` control or keyboard shortcut `L` (ignored when typing inside inputs or when the **Submersible Log** dialog is open).
- **Touch / No-Hover Fallback**: On touch devices without a persistent pointer, the **Spotlight** tracks touch drags and performs a gentle autonomous sweep across the viewport when idle (disabled to centered soft illumination under `prefers-reduced-motion: reduce`).

### 3.4 Active Sonar Ping & Telemetry Lock
- Clicking or tapping open water (explicitly excluding HUD controls, **Sonar Contacts**, and open dialogs) dispatches an **Active Sonar Ping** at the pointer's normalized viewport coordinates and current **Depth**.
- **Limits**: Maximum `3` concurrent active pings, with an approximate `350ms` cooldown between dispatches.
- **Visuals**: Triggers a WebGL2 concentric refraction distortion wave paired with an expanding electric cyan (`#00F5D4`) acoustic ring.
- **Telemetry Lock**: When an expanding ping intersects a **Sonar Contact** currently within viewport range, it establishes a **Telemetry Lock** reticle lasting `~5,000ms` (`5s`) displaying the contact's **Depth** and geographic coordinates.
  - Clicking the reticle (or the contact itself) opens its **Submersible Log** entry.
  - Contacts already recorded in the **Submersible Log** display a `LOGGED` badge/indicator (paired with icon/text, never color alone).

### 3.5 Bounded Organic Drift (Specimens)
- **Specimens** exhibit subtle bioluminescent hover presence and **Bounded Organic Drift**: gentle displacement away from the approaching pointer capped at `20px–28px` maximum offset, smoothly stabilizing when directly hovered or focused so clicking/tapping remains effortless.
- Disabled cleanly under `prefers-reduced-motion: reduce`.

### 3.6 The 12 Sonar Contacts (8 Specimens + 4 Artifacts)

| # | ID (`SonarContactId`) | Name | Kind | Ocean Zone | Depth | Habitat / Depth Range | Coordinates |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | `moon-jellyfish` | Moon Jellyfish (*Aurelia aurita*) | Specimen | `sunlight` | `85m` | `0m – 200m` | `11°22.1'N 142°35.2'E` |
| 2 | `comb-jelly` | Comb Jelly (*Mnemiopsis leidyi*) | Specimen | `twilight` | `420m` | `150m – 900m` | `11°22.3'N 142°35.4'E` |
| 3 | `bathythermograph-probe` | Dropped Bathythermograph Probe | Artifact | `twilight` | `620m` | `620m` (fixed) | `11°22.4'N 142°35.1'E` |
| 4 | `vampire-squid` | Vampire Squid (*Vampyroteuthis infernalis*) | Specimen | `twilight` | `780m` | `600m – 1,200m` | `11°22.5'N 142°35.6'E` |
| 5 | `humpback-anglerfish` | Humpback Anglerfish (*Melanocetus johnsonii*) | Specimen | `midnight` | `1,650m` | `1,000m – 3,000m` | `11°22.7'N 142°35.3'E` |
| 6 | `giant-squid` | Giant Squid (*Architeuthis dux*) | Specimen | `midnight` | `2,350m` | `1,200m – 3,500m` | `11°22.8'N 142°35.8'E` |
| 7 | `deep-tow-sonar-array` | Lost Deep-Tow Sonar Array | Artifact | `midnight` | `2,750m` | `2,750m` (fixed) | `11°22.9'N 142°35.0'E` |
| 8 | `giant-siphonophore` | Giant Siphonophore (*Praya dubia*) | Specimen | `midnight` | `3,200m` | `1,000m – 4,000m` | `11°23.0'N 142°35.5'E` |
| 9 | `atolla-alarm-jellyfish` | Atolla Alarm Jellyfish (*Atolla wyvillei*) | Specimen | `abyssal` | `4,450m` | `3,500m – 5,500m` | `11°23.2'N 142°35.7'E` |
| 10 | `black-smoker-vent` | Black Smoker Hydrothermal Vent | Artifact | `abyssal` | `5,650m` | `5,650m` (fixed) | `11°23.4'N 142°35.2'E` |
| 11 | `mariana-snailfish` | Mariana Snailfish (*Pseudoliparis swirei*) | Specimen | `hadal` | `8,150m` | `6,800m – 8,200m` | `11°23.6'N 142°35.4'E` |
| 12 | `trieste-1960-marker` | Trieste 1960 Descent Marker | Artifact | `hadal` | `10,916m` | `10,916m` (fixed) | `11°22.4'N 142°35.5'E` |

### 3.7 Submersible Log Drawer
- Translucent obsidian modal drawer sliding from the right on desktop and presenting as a bottom sheet on mobile viewports.
- Built on native `<dialog closedby="any">` opened with `showModal()` (see Section 6 for mandatory Modern Web Guidance constraints & Safari fallback).
- Opening a **Sonar Contact** immediately marks its `id` as logged in `localStorage`.
- **Two Structured Templates**:
  1. **Specimen Entry**:
     - Editorial serif (`Cormorant Garamond`) common name + italicized Latin binomial.
     - Interactive **Anatomy Blueprint** SVG/plate with `3–4` focusable, clickable callout pins revealing biological adaptations.
     - **Habitat Depth Range** horizontal/vertical bar plotted against `0–11,000m` with current encounter depth marker.
     - Monospaced scientific telemetry specs: hydrostatic pressure tolerance, peak bioluminescence wavelength (nm) or optical adaptation, body size/length.
     - Editorial `Inter` field note.
  2. **Artifact Entry**:
     - Classification tag (e.g., `OCEANOGRAPHIC INSTRUMENT`, `SONAR HARDWARE`, `HYDROTHERMAL GEOLOGY`, `HISTORICAL MONUMENT`).
     - Interactive schematic (**Anatomy Blueprint**) with `2–3` focusable, clickable structural/historical callout pins.
     - Exact coordinates, **Depth**, recovery/origin year or status, and pressure environment.
     - Editorial `Inter` field note.
- Dismissible via `Esc`, backdrop click (light-dismiss), or explicit Close button.

### 3.8 Hydrophone (Procedural Web Audio API)
Per [ADR-0003](adr/0003-procedural-web-audio-soundscape.md):
- Strictly opt-in and **muted by default** (`isEnabled: false`). `AudioContext` is created/resumed only after explicit user interaction on the `HYDROPHONE` toggle.
- 100% procedural synthesis:
  - **Depth-filtered ambient ocean hum**: filtered noise + low sub-harmonic oscillator whose low-pass cutoff frequency darkens continuously as **Depth** descends (`0m → 11,000m`).
  - **Active Sonar Ping + Echo**: crisp sinusoidal/FM ping pulse followed by an attenuated delayed acoustic reflection.
  - **Telemetry Lock Chime**: subtle harmonic confirmation interval when a ping locks onto a **Sonar Contact**.
  - **Deep Hull Creaks (`> 4,000m`)**: sparse, organic metallic/structural pressure resonances triggered probabilistically in the Abyssal and Hadal zones.
  - **UI Micro-Click**: understated tactile tick for HUD controls and Anatomy Blueprint callout pins.

### 3.9 Touchdown Finale (`10,984m – 11,000m`)
- Arrives at the Challenger Deep abyssal plain floor (`10,984m–11,000m`).
- Displays the **Dive Summary** listing all 12 **Sonar Contacts** split cleanly between **Specimens** (`X / 8`) and **Artifacts** (`Y / 4`), with quick jump/re-inspect access for logged entries and unlogged sonar hints.
- Two primary actions:
  - `Reset Dive Log` — clears persisted `localStorage` logged IDs and resets counter to `0 / 12`.
  - `Ascend to Surface` — executes a smooth GSAP damped camera glide back to `0m` (instant scroll to top when `prefers-reduced-motion: reduce`).

---

## 4. Typography, Accessibility & Anti-Goals

### Typography
- **Editorial Display / Specimen Titles**: `Cormorant Garamond` (weights 400, 500, 600, regular & italic).
- **Telemetry / Coordinates / Readouts**: `JetBrains Mono` (weights 400, 500, 600) with mandatory `font-variant-numeric: tabular-nums` (`tabular-nums`) on all changing numeric values.
- **Field Notes & Body Copy**: `Inter` (weights 400, 500, 600).

### Accessibility
- Full keyboard navigation across all HUD toggles, **Trench Cross-Section Map** zone dive buttons, **Sonar Contacts**, **Telemetry Lock** reticles, **Anatomy Blueprint** callout pins, **Submersible Log** controls, and **Touchdown** buttons.
- Clear `:focus-visible` outlines with ≥ 3:1 contrast on dark obsidian backgrounds.
- Live telemetry announcements throttled/non-spammy; status toggles expose `aria-pressed` and explicit readable text (`ON`/`OFF`, `LOGGED`) so color is never the sole indicator.
- Comprehensive `prefers-reduced-motion` compliance (see Section 6).

### Anti-Goals (Explicitly Forbidden)
- No cartoonish bright-blue ocean gradients or clip-art bubbles.
- No smiling or cartoon-styled fish/creatures.
- No generic SaaS card grids, drop-shadow white boxes, or bright white panels inside dark zones.
- No distracting popups, unrequested auto-playing audio, or toast spam.

---

## 5. Pre-Agreed TDD Seams (6 Verification Boundaries)

Phase 1 workers MUST test-drive and expose clean module boundaries at these six seams, building exclusively against the shared contracts in `src/domain/types.ts`:

| # | Seam | Target Module(s) | Core Testable Behaviors |
| --- | --- | --- | --- |
| 1 | **`depth-scale`** | `src/domain/depthScale.ts` | Piecewise `progressToDepth` & `depthToProgress` round-trip monotonicity across all 5 zones; zone lookup at boundary depths (`0, 200, 1000, 4000, 6000, 11000`); physical telemetry (`1→1086 ATM`, `24→1.2°C`); darkness ramp (`200–1,000m`) and spotlight auto-engage threshold (`>= 1,000m`); palette interpolation. |
| 2 | **`sonar-engine`** | `src/domain/sonarEngine.ts` | Dispatching **Active Sonar Pings** enforces max 3 concurrent pings and ~350ms cooldown; expanding ring intersection detects **Sonar Contacts** within range; spawns `~5,000ms` **Telemetry Lock** with depth & coordinates; expires finished pings and stale locks deterministically via injected timestamps; reflects `isLogged`. |
| 3 | **`dive-log-store`** | `src/domain/diveLogStore.ts` | `localStorage` persistence of logged `SonarContactId`s; idempotent `recordContact`; derived totals (`loggedCount`, `specimenCount`, `artifactCount`, `totalCount = 12`); graceful fallback when `localStorage` throws or holds malformed JSON; `reset()` clears storage and notifies subscribers. |
| 4 | **`hydrophone-audio`** | `src/domain/hydrophoneAudio.ts` | Starts muted (`isEnabled === false`) without creating `AudioContext`; `enable()` creates/resumes context and wires depth low-pass filter; `setDepth()` updates cutoff frequency monotonically and gates deep hull creaks to `> 4,000m`; `playSonarPing`, `playTelemetryLock`, `playUiClick` no-op cleanly when muted; `disable()`/`dispose()` silences nodes cleanly. |
| 5 | **`SubmersibleLogDrawer`** | `src/components/SubmersibleLogDrawer.tsx` | Renders native `<dialog closedby="any">` opened via `showModal()`; displays Specimen template (common + Latin binomial, 3–4 interactive Anatomy Blueprint pins, Habitat Depth Range bar, pressure/wavelength/size specs, field note) vs Artifact template (classification tag, 2–3 schematic pins, coordinates/depth, field note); supports pin switching, Close button, Esc/cancel, and Safari light-dismiss fallback. |
| 6 | **`App` integration** | `src/App.tsx` | Full dive integration: HUD renders `ABYSSAL-IV`, `HYDROPHONE`, `SPOTLIGHT [L]`, `LOGGED X / 12`, Altimeter, and Trench Cross-Section Map; pressing `L` toggles spotlight; open-water click triggers Active Sonar Ping (while HUD/contact clicks do not); locking/clicking a contact opens Submersible Log and increments `LOGGED X / 12`; Touchdown displays Dive Summary, `Reset Dive Log`, and `Ascend to Surface`. |

---

## 6. Modern Web Guidance Constraints (Mandatory for Phase 1 UI Workers)

Synthesized from `modern-web-guidance` guides: `light-dismiss-a-dialog`, `dialog`, `motion`, `dark-mode`, and `color`.

### 6.1 Native Modal Dialog & Light-Dismiss (`SubmersibleLogDrawer`)
- **Native `<dialog>` + `showModal()`**: Always render the **Submersible Log** inside a native `<dialog closedby="any" aria-labelledby="...">` opened via `dialog.showModal()`. Do **not** add redundant `role="dialog"`, `aria-modal`, custom focus traps, manual `inert` toggling, or manual `Esc` keydown listeners—the browser handles top-layer promotion, inert page, focus trapping, `Esc`/mobile back dismissal, and returning focus to the invoking element.
- **Conditional Layout Display**: Never apply `display: flex` or `display: grid` unconditionally to `dialog` (which overrides the native closed state); always scope layout rules to `dialog[open]`.
- **Mandatory Safari Light-Dismiss Fallback**: Because `closedby="any"` lacks Safari support, feature-detect `'closedBy' in HTMLDialogElement.prototype`. When absent, listen to `pointerdown` and `pointerup` on the `<dialog>` and check whether *both* press and release coordinates lie outside `dialog.getBoundingClientRect()` before calling `dialog.close()` (do not rely solely on `event.target === dialog` so padding clicks or text-selection drags ending outside do not close accidentally).
- **Prevent Background Scroll Chaining**: Style `dialog:modal { overscroll-behavior: contain; }` and `dialog::backdrop { overflow: hidden; overscroll-behavior: contain; }`. Do **not** set `overflow: hidden` or `position: fixed` on `html`/`body` (which removes the root scrollbar and causes layout shift).
- **Explicit Close Control & Event Sync**: Always include a visible, accessible native `<button>` to close the drawer, and synchronize React state on the `<dialog>` `close` event (resetting `dialog.returnValue = ''`).

### 6.2 Motion, Performance & `prefers-reduced-motion`
- **Compositor-First Animation**: Animate `opacity` and `transform` (`translate`, `scale`) rather than layout-triggering properties (`top`, `left`, `width`, `height`).
- **Per-Rule Reduced Motion (No Global `0.01ms` Hack)**: Never declare `* { animation-duration: 0.01ms !important; }`. Instead:
  - Use `@media (prefers-reduced-motion: no-preference)` to opt in to motion when reduced motion should remain static (e.g., specimen idle sway, organic drift, continuous sonar pulse aura).
  - Use `@media (prefers-reduced-motion: reduce)` when reduced motion should dampen/slow parameters instead of removing them.
  - Keep non-motion transitions (`color`, `background-color`, `border-color`) active, and ensure every animated element ends in its visible final state (never stranded at `opacity: 0`).
- **JavaScript Motion Listeners**: All JS animation drivers (GSAP zone/ascent glides, WebGL2 caustic speed, 2D Canvas marine snow drift, touch spotlight sweep) MUST read `window.matchMedia('(prefers-reduced-motion: reduce)')` and subscribe to its `change` event.
- **Photosensitivity Guard (WCAG 2.3.1)**: Never exceed 3 flashes per second in any animation—including the Atolla Alarm Jellyfish bioluminescence and Active Sonar Ping ripples—regardless of reduced-motion preference.
- **Event Completion Safety**: Never hang UI teardown on `transitionend`/`animationend` if `element.getAnimations()` is empty under reduced motion.

### 6.3 Dark Color Scheme, Contrast & Forced Colors
- **Root Color Scheme**: Declare `<meta name="color-scheme" content="dark">` in `index.html` and `color-scheme: dark;` on `:root` so scrollbars, form controls, and initial viewport canvas match the dark deep-sea surface without white flash on load.
- **Scrollbars**: Use `scrollbar-color` with a `@supports not (scrollbar-color: auto)` legacy WebKit fallback; never animate or transition `scrollbar-color` (avoids WebKit flicker bug).
- **Accessible Contrast & Non-Color Cues**: Maintain at least `4.5:1` text contrast (`3:1` for large headings ≥24px / ≥18.66px bold and UI boundaries/focus indicators per WCAG 1.4.3 & 1.4.11). Never encode state solely with color (`LOGGED`, `ON`/`OFF`, active zone, and active pin states must combine shape/iconography/text).
- **Forced Colors Mode**: Ensure buttons, focus indicators, reticles, and panel borders remain legible under `@media (forced-colors: active)` via real `border`/`outline` fallbacks rather than relying solely on `box-shadow` or background gradients. Avoid `forced-color-adjust: none` for purely aesthetic reasons.
- **Color Mixing**: When generating tints/shades via `color-mix()`, use `in oklab` (never `in oklch` with neutrals, avoiding Chromium's low-chroma powerless-hue pink shift).
