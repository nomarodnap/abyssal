/**
 * Canonical domain contracts for the ABYSSAL Mariana Trench Expedition.
 * Terminology follows GLOSSARY.md and docs/SPEC.md strictly.
 */

/** Normalized [r, g, b] color channels in [0, 1] for WebGL2 shader uniforms. */
export type RgbTuple = readonly [number, number, number];

/** The five canonical pelagic Ocean Zones crossed during a Dive. */
export type OceanZoneId = 'sunlight' | 'twilight' | 'midnight' | 'abyssal' | 'hadal';

/** Ambient and bioluminescent color palette for a Depth or Ocean Zone. */
export interface DepthPalette {
  /** Primary water-column hex color (e.g. "#0E4D64") */
  readonly primaryHex: string;
  /** Secondary upper gradient or highlight hex color (e.g. "#64DFDF") */
  readonly secondaryHex: string;
  /** Bioluminescent or illumination accent hex color (e.g. "#00F5D4") */
  readonly accentHex: string;
  /** Normalized [r, g, b] in [0, 1] for primary WebGL2 ambient uniform */
  readonly primaryRgb: RgbTuple;
  /** Normalized [r, g, b] in [0, 1] for secondary WebGL2 gradient uniform */
  readonly secondaryRgb: RgbTuple;
  /** Normalized [r, g, b] in [0, 1] for accent WebGL2 lighting uniform */
  readonly accentRgb: RgbTuple;
}

/** Static oceanographic and piecewise scroll-budget definition of an Ocean Zone. */
export interface OceanZoneDefinition {
  readonly id: OceanZoneId;
  /** Canonical display name matching GLOSSARY.md (e.g. "Sunlight", "Hadal") */
  readonly name: string;
  /** Pelagic stratum classification (e.g. "Epipelagic Zone") */
  readonly scientificName: string;
  /** Concise atmospheric subtitle shown in zone transitions/markers */
  readonly subtitle: string;
  /** Shallow depth boundary in meters (inclusive) */
  readonly minDepthMeters: number;
  /** Deep depth boundary in meters */
  readonly maxDepthMeters: number;
  /** Piecewise normalized scroll start in [0, 1] */
  readonly startProgress: number;
  /** Piecewise normalized scroll end in [0, 1] */
  readonly endProgress: number;
  /** Canonical base palette for this Ocean Zone */
  readonly palette: DepthPalette;
}

/** Continuous oceanographic telemetry reported by the Altimeter during a Dive. */
export interface TelemetryReading {
  /** Normalized vertical Dive progress in [0, 1] */
  readonly progress: number;
  /** Current Depth below sea level in meters in [0, 11000] */
  readonly depthMeters: number;
  /** Hydrostatic pressure in atmospheres in [1, 1086] */
  readonly pressureAtm: number;
  /** Ambient water temperature in degrees Celsius in [1.2, 24] */
  readonly temperatureC: number;
  /** Active Ocean Zone ID */
  readonly zoneId: OceanZoneId;
  /** Active Ocean Zone display name */
  readonly zoneName: string;
  /** Ambient darkness attenuation in [0, 1] (0 in Sunlight, ramps 200-1000m, 1 at >=1000m) */
  readonly darknessFactor: number;
  /** True when Depth >= 1,000m and volumetric Spotlight auto-engages */
  readonly autoSpotlightZone: boolean;
  /** True within Challenger Deep Touchdown floor (10,984m - 11,000m) */
  readonly isTouchdown: boolean;
}

/** Category of discoverable deep-sea Sonar Contact. */
export type SonarContactKind = 'specimen' | 'artifact';

/** Canonical identifiers for the 8 deep-sea Specimens. */
export type SpecimenId =
  | 'moon-jellyfish'
  | 'comb-jelly'
  | 'vampire-squid'
  | 'humpback-anglerfish'
  | 'giant-squid'
  | 'giant-siphonophore'
  | 'atolla-alarm-jellyfish'
  | 'mariana-snailfish';

/** Canonical identifiers for the 4 sunken Artifacts. */
export type ArtifactId =
  | 'bathythermograph-probe'
  | 'deep-tow-sonar-array'
  | 'black-smoker-vent'
  | 'trieste-1960-marker';

/** Union identifier for all 12 discoverable Sonar Contacts. */
export type SonarContactId = SpecimenId | ArtifactId;

/** Interactive annotation pin inside a Submersible Log Anatomy Blueprint. */
export interface AnatomyCallout {
  readonly id: string;
  /** Concise biological adaptation or structural feature label */
  readonly label: string;
  /** Scientific or historical explanation revealed when the pin is selected */
  readonly detail: string;
  /** Pin X coordinate as percentage [0, 100] inside the Anatomy Blueprint viewbox */
  readonly xPercent: number;
  /** Pin Y coordinate as percentage [0, 100] inside the Anatomy Blueprint viewbox */
  readonly yPercent: number;
}

/** Shared base properties for any discoverable Sonar Contact. */
interface SonarContactBase {
  readonly name: string;
  readonly zoneId: OceanZoneId;
  /** Encounter Depth in meters along the water column */
  readonly depthMeters: number;
  /** Formatted Mariana Trench latitude/longitude readout */
  readonly coordinates: string;
  /** Horizontal staging position across the viewport [0, 100] avoiding HUD edges */
  readonly horizontalPercent: number;
  /** Signature bioluminescent or instrumentation accent hex color */
  readonly accentHex: string;
  /** Optional relative public asset path for supplemental art/plate imagery */
  readonly assetPath?: string;
  /** Editorial scientific or historical field note displayed in the Submersible Log */
  readonly fieldNote: string;
  /** Interactive callout pins (3-4 for Specimens, 2-3 for Artifacts) */
  readonly callouts: readonly AnatomyCallout[];
}

/** A living bioluminescent marine organism catalogued in the Submersible Log. */
export interface SpecimenContact extends SonarContactBase {
  readonly kind: 'specimen';
  readonly id: SpecimenId;
  /** Italicized Latin binomial (e.g. "Vampyroteuthis infernalis") */
  readonly scientificName: string;
  /** Shallowest typical habitat Depth in meters */
  readonly habitatMinDepthMeters: number;
  /** Deepest typical habitat Depth in meters */
  readonly habitatMaxDepthMeters: number;
  /** Formatted hydrostatic pressure tolerance spec (e.g. "60 – 120 ATM") */
  readonly pressureTolerance: string;
  /** Peak bioluminescent emission wavelength in nm, or null if non-bioluminescent */
  readonly bioluminescenceWavelengthNm: number | null;
  /** Human-readable optical/bioluminescent signature (e.g. "475 nm Electric Cyan") */
  readonly opticalSignature: string;
  /** Formatted anatomical size specification */
  readonly sizeSpec: string;
  /** Faint bioluminescent cue visibility outside Spotlight beam in [0, 1] */
  readonly bioluminescentCueIntensity: number;
  /** Bounded Organic Drift maximum displacement in pixels (~20-28px) */
  readonly maxDriftPx: number;
}

/** A non-living sunken relic, geological feature, or historical descent marker. */
export interface ArtifactContact extends SonarContactBase {
  readonly kind: 'artifact';
  readonly id: ArtifactId;
  /** Monospaced classification badge (e.g. "HISTORICAL MONUMENT") */
  readonly classificationTag: string;
  /** Origin or deployment year / geological epoch label */
  readonly originYear: string;
  /** Current physical or telemetry status (e.g. "In-situ Monument", "Signal Lost") */
  readonly statusSpec: string;
  /** Ambient hydrostatic pressure at resting Depth */
  readonly pressureEnvironment: string;
  /** Physical dimensions or scale readout */
  readonly dimensionsSpec: string;
}

/** Discriminated union of all 12 discoverable Sonar Contacts. */
export type SonarContact = SpecimenContact | ArtifactContact;

/** A single visitor-triggered Active Sonar Ping expanding through the water column. */
export interface ActiveSonarPing {
  readonly id: string;
  /** Normalized viewport X origin in [0, 1] */
  readonly originX: number;
  /** Normalized viewport Y origin in [0, 1] */
  readonly originY: number;
  /** Submersible Depth in meters when the ping was dispatched */
  readonly depthMeters: number;
  /** Dispatch timestamp in milliseconds */
  readonly startedAtMs: number;
  /** Total ring expansion duration in milliseconds */
  readonly durationMs: number;
  /** Normalized lifecycle progress in [0, 1] */
  readonly progress: number;
  /** Current wavefront radius in normalized viewport units */
  readonly radiusNormalized: number;
  /** Maximum wavefront radius in normalized viewport units */
  readonly maxRadiusNormalized: number;
}

/** Minimal screen-space contact descriptor passed into the pure Sonar Engine for hit-testing. */
export interface SonarTargetDescriptor {
  readonly contactId: SonarContactId;
  readonly kind: SonarContactKind;
  readonly name: string;
  readonly depthMeters: number;
  readonly coordinates: string;
  /** Normalized viewport X coordinate in [0, 1] */
  readonly xNormalized: number;
  /** Normalized viewport Y coordinate in [0, 1] */
  readonly yNormalized: number;
  /** Optional detection radius in normalized viewport units */
  readonly hitRadiusNormalized?: number;
  /** True if the contact is currently within or near the active viewport */
  readonly inViewport: boolean;
}

/** Transient targeting reticle (~5s) created when an Active Sonar Ping strikes a Sonar Contact. */
export interface TelemetryLock {
  readonly contactId: SonarContactId;
  readonly kind: SonarContactKind;
  readonly name: string;
  readonly depthMeters: number;
  readonly coordinates: string;
  /** Normalized viewport X coordinate in [0, 1] */
  readonly xNormalized: number;
  /** Normalized viewport Y coordinate in [0, 1] */
  readonly yNormalized: number;
  /** Timestamp in milliseconds when lock was acquired */
  readonly lockedAtMs: number;
  /** Timestamp in milliseconds when lock expires */
  readonly expiresAtMs: number;
  /** True if this Sonar Contact is already recorded in the Submersible Log */
  readonly isLogged: boolean;
}

/** Immutable snapshot of Active Sonar Pings and Telemetry Locks managed by the Sonar Engine. */
export interface SonarEngineState {
  readonly pings: readonly ActiveSonarPing[];
  readonly locks: readonly TelemetryLock[];
  readonly lastPingAtMs: number | null;
  readonly maxConcurrentPings: number;
  readonly cooldownMs: number;
  readonly lockDurationMs: number;
}

/** Persisted Submersible Log discovery state for the current Dive. */
export interface DiveLogState {
  readonly loggedIds: readonly SonarContactId[];
  readonly activeContactId: SonarContactId | null;
  readonly totalCount: number;
  readonly loggedCount: number;
  readonly loggedSpecimenCount: number;
  readonly totalSpecimenCount: number;
  readonly loggedArtifactCount: number;
  readonly totalArtifactCount: number;
}

/** State of the submersible's volumetric tungsten Spotlight beam. */
export interface PointerSpotlightState {
  /** Normalized viewport X coordinate of the Spotlight center in [0, 1] */
  readonly xNormalized: number;
  /** Normalized viewport Y coordinate of the Spotlight center in [0, 1] */
  readonly yNormalized: number;
  /** Whether the Spotlight beam is currently illuminated */
  readonly isOn: boolean;
  /** Explicit user toggle state via HUD or [L] key, or null when following Depth automation */
  readonly manualOverride: boolean | null;
  /** True when Depth >= 1,000m triggers automatic engagement */
  readonly autoEngaged: boolean;
  /** Effective beam intensity in [0, 1] */
  readonly intensity: number;
  /** Effective cone radius in normalized viewport units */
  readonly radiusNormalized: number;
  /** True when tracking touch drags or gentle autonomous touch sweep fallback */
  readonly isTouchSweepMode: boolean;
}

/** Unified frame-level visual state consumed by the WebGL2 shader and 2D Marine Snow canvases. */
export interface OceanVisualState {
  readonly depthMeters: number;
  readonly progress: number;
  readonly zoneId: OceanZoneId;
  readonly palette: DepthPalette;
  readonly darknessFactor: number;
  readonly causticIntensity: number;
  readonly marineSnowDensity: number;
  readonly spotlight: PointerSpotlightState;
  readonly activePings: readonly ActiveSonarPing[];
  readonly scrollVelocity: number;
  readonly reducedMotion: boolean;
}

/** Procedural Web Audio API Hydrophone soundscape controller (opt-in, muted by default). */
export interface HydrophoneController {
  isEnabled(): boolean;
  enable(): Promise<boolean>;
  disable(): void;
  toggle(): Promise<boolean>;
  setDepth(depthMeters: number): void;
  playSonarPing(depthMeters?: number): void;
  playTelemetryLock(): void;
  playUiClick(): void;
  dispose(): void;
}
