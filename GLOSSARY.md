# ABYSSAL

The domain language for the ABYSSAL deep-sea oceanographic expedition descending from the ocean surface to the floor of the Mariana Trench.

## Language

### Expedition & Environment

**Dive**:
A visitor's continuous vertical descent from the ocean surface (`0m`) to Challenger Deep (`11,000m`).
_Avoid_: Session, scroll journey, trip, playthrough

**Depth**:
The vertical distance below sea level in meters (`0m` to `11,000m`) that governs ambient light, hydrostatic pressure, water temperature, and habitat presence during a **Dive**.
_Avoid_: Scroll position, elevation, altitude, progress

**Ocean Zone**:
One of the five canonical pelagic depth strata crossed during a **Dive**: Sunlight (`0–200m`), Twilight (`200–1,000m`), Midnight (`1,000–4,000m`), Abyssal (`4,000–6,000m`), and Hadal (`6,000–11,000m`).
_Avoid_: Section, layer, biome, band, stage

**Touchdown**:
The culminating arrival on the Challenger Deep floor (`10,984m–11,000m`) that closes a **Dive** with its expedition summary and ascent return.
_Avoid_: Footer, end screen, finale modal

### Discoveries & Records

**Sonar Contact**:
Any discoverable deep-sea entity within an **Ocean Zone**—either a **Specimen** or an **Artifact**—that responds to an **Active Sonar Ping** and can be recorded in the **Submersible Log**.
_Avoid_: Target, POI, hotspot, item, card

**Specimen**:
A living bioluminescent marine organism inhabiting a specific **Depth** range and catalogued with an **Anatomy Blueprint** in the **Submersible Log**.
_Avoid_: Creature, fish, monster, animal, character

**Artifact**:
A non-living sunken relic, historical descent marker, or geological feature hidden within the darker **Ocean Zones** and recorded in the **Submersible Log**.
_Avoid_: Object, prop, wreck, coordinate, landmark

**Submersible Log**:
The scientific field record presenting biological or historical entries and an **Anatomy Blueprint** for each inspected **Specimen** or **Artifact**, alongside overall discovery coverage for the current **Dive**.
_Avoid_: Drawer, modal, popup, encyclopedia, codex

**Anatomy Blueprint**:
The annotated visual schematic inside a **Submersible Log** entry identifying key biological adaptations of a **Specimen** or structural features of an **Artifact**.
_Avoid_: Diagram, illustration, wireframe, cutaway

### Submersible Instrumentation & Sensing

**Altimeter**:
The primary vertical telemetry readout reporting live **Depth**, atmospheric pressure (`ATM`), and ambient water temperature (`°C`) throughout a **Dive**.
_Avoid_: Depth bar, ruler, gauge, sidebar

**Trench Cross-Section Map**:
The bathymetric profile of the Mariana Trench plotting all five **Ocean Zones** for rapid navigation during a **Dive**.
_Avoid_: Minimap, table of contents, nav rail, depth chart

**Spotlight**:
The submersible's tungsten radial illumination beam that engages automatically below `1,000m` to reveal deep-sea topography, **Artifacts**, and full **Specimen** detail.
_Avoid_: Flashlight, cursor light, lamp, beam

**Active Sonar Ping**:
A visitor-triggered acoustic pulse radiating across the water column to detect hidden **Sonar Contacts** even outside the **Spotlight**.
_Avoid_: Click ripple, radar pulse, scan wave

**Telemetry Lock**:
A transient targeting reticle showing **Depth** and coordinates over a **Sonar Contact** struck by an **Active Sonar Ping**, clickable to open its **Submersible Log** entry.
_Avoid_: Pin, tooltip, marker, badge

**Hydrophone**:
The opt-in underwater acoustic feed synthesizing depth-reactive ambient ocean pressure, **Active Sonar Ping** echoes, and **Telemetry Lock** cues.
_Avoid_: Audio player, BGM, sound effect, mute button
