import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type {
  OceanZoneDefinition,
  SonarContact,
  SonarContactId,
  TelemetryReading,
} from '../../src/domain/types';
import { TopTelemetryBar } from '../../src/components/hud/TopTelemetryBar';
import { AltimeterRail } from '../../src/components/hud/AltimeterRail';
import { TrenchMapRail } from '../../src/components/hud/TrenchMapRail';
import { ExpeditionSections } from '../../src/components/ExpeditionSections';

const ZONES_FIXTURE: readonly OceanZoneDefinition[] = [
  {
    id: 'sunlight',
    name: 'Sunlight',
    scientificName: 'Epipelagic Zone',
    subtitle: 'Solar caustics pierce the warm upper pelagic drift.',
    minDepthMeters: 0,
    maxDepthMeters: 200,
    startProgress: 0,
    endProgress: 0.16,
    palette: {
      primaryHex: '#0E4D64',
      secondaryHex: '#64DFDF',
      accentHex: '#64DFDF',
      primaryRgb: [0.055, 0.302, 0.392],
      secondaryRgb: [0.392, 0.875, 0.875],
      accentRgb: [0.392, 0.875, 0.875],
    },
  },
  {
    id: 'twilight',
    name: 'Twilight',
    scientificName: 'Mesopelagic Zone',
    subtitle: 'Residual blue wavelengths fade into stealth bioluminescence.',
    minDepthMeters: 200,
    maxDepthMeters: 1000,
    startProgress: 0.16,
    endProgress: 0.36,
    palette: {
      primaryHex: '#071E3D',
      secondaryHex: '#0E4D64',
      accentHex: '#00F5D4',
      primaryRgb: [0.027, 0.118, 0.239],
      secondaryRgb: [0.055, 0.302, 0.392],
      accentRgb: [0, 0.961, 0.831],
    },
  },
  {
    id: 'midnight',
    name: 'Midnight',
    scientificName: 'Bathypelagic Zone',
    subtitle: 'Perpetual darkness illuminated only by living light and tungsten Spotlight.',
    minDepthMeters: 1000,
    maxDepthMeters: 4000,
    startProgress: 0.36,
    endProgress: 0.62,
    palette: {
      primaryHex: '#02050A',
      secondaryHex: '#071E3D',
      accentHex: '#FFE5B4',
      primaryRgb: [0.008, 0.02, 0.039],
      secondaryRgb: [0.027, 0.118, 0.239],
      accentRgb: [1, 0.898, 0.706],
    },
  },
  {
    id: 'abyssal',
    name: 'Abyssal',
    scientificName: 'Abyssopelagic Zone',
    subtitle: 'Crushing pressure above hydrothermal fissures and crimson alarm displays.',
    minDepthMeters: 4000,
    maxDepthMeters: 6000,
    startProgress: 0.62,
    endProgress: 0.8,
    palette: {
      primaryHex: '#010306',
      secondaryHex: '#02050A',
      accentHex: '#FF2A85',
      primaryRgb: [0.004, 0.012, 0.024],
      secondaryRgb: [0.008, 0.02, 0.039],
      accentRgb: [1, 0.165, 0.522],
    },
  },
  {
    id: 'hadal',
    name: 'Hadal',
    scientificName: 'Hadalpelagic Zone',
    subtitle: 'The narrow trench throat plunging to Challenger Deep.',
    minDepthMeters: 6000,
    maxDepthMeters: 11000,
    startProgress: 0.8,
    endProgress: 1,
    palette: {
      primaryHex: '#000000',
      secondaryHex: '#010306',
      accentHex: '#00F5D4',
      primaryRgb: [0, 0, 0],
      secondaryRgb: [0.004, 0.012, 0.024],
      accentRgb: [0, 0.961, 0.831],
    },
  },
];

const CONTACTS_FIXTURE: readonly SonarContact[] = [
  {
    kind: 'specimen',
    id: 'moon-jellyfish',
    name: 'Moon Jellyfish',
    scientificName: 'Aurelia aurita',
    zoneId: 'sunlight',
    depthMeters: 85,
    coordinates: "11°22.1'N 142°35.2'E",
    horizontalPercent: 34,
    accentHex: '#64DFDF',
    habitatMinDepthMeters: 0,
    habitatMaxDepthMeters: 200,
    pressureTolerance: '1 – 21 ATM',
    bioluminescenceWavelengthNm: null,
    opticalSignature: 'Translucent Caustic Refraction',
    sizeSpec: '25 – 40 cm bell diameter',
    bioluminescentCueIntensity: 0.5,
    maxDriftPx: 22,
    fieldNote: 'Translucent epipelagic medusa drifting through sunlit thermoclines.',
    callouts: [
      { id: 'c1', label: 'Bell Margin', detail: 'Rhythmic pulsation.', xPercent: 50, yPercent: 30 },
    ],
  },
  {
    kind: 'specimen',
    id: 'comb-jelly',
    name: 'Comb Jelly',
    scientificName: 'Mnemiopsis leidyi',
    zoneId: 'twilight',
    depthMeters: 420,
    coordinates: "11°22.3'N 142°35.4'E",
    horizontalPercent: 62,
    accentHex: '#00F5D4',
    habitatMinDepthMeters: 150,
    habitatMaxDepthMeters: 900,
    pressureTolerance: '16 – 90 ATM',
    bioluminescenceWavelengthNm: 485,
    opticalSignature: '485 nm Ciliary Rainbow & Cyan Flash',
    sizeSpec: '10 cm body length',
    bioluminescentCueIntensity: 0.65,
    maxDriftPx: 24,
    fieldNote: 'Eight comb rows scatter ambient light while emitting blue-green flashes.',
    callouts: [
      { id: 'c1', label: 'Ctenes', detail: 'Beating ciliary plates.', xPercent: 50, yPercent: 50 },
    ],
  },
  {
    kind: 'specimen',
    id: 'vampire-squid',
    name: 'Vampire Squid',
    scientificName: 'Vampyroteuthis infernalis',
    zoneId: 'twilight',
    depthMeters: 780,
    coordinates: "11°22.5'N 142°35.6'E",
    horizontalPercent: 45,
    accentHex: '#00F5D4',
    habitatMinDepthMeters: 600,
    habitatMaxDepthMeters: 1200,
    pressureTolerance: '60 – 120 ATM',
    bioluminescenceWavelengthNm: 475,
    opticalSignature: '475 nm Photophore Plumes',
    sizeSpec: '30 cm mantle',
    bioluminescentCueIntensity: 0.72,
    maxDriftPx: 24,
    fieldNote: 'Detritivore cephalopod adapted to low-oxygen twilight strata.',
    callouts: [
      { id: 'c1', label: 'Filaments', detail: 'Harvest marine snow.', xPercent: 50, yPercent: 50 },
    ],
  },
  {
    kind: 'specimen',
    id: 'humpback-anglerfish',
    name: 'Humpback Anglerfish',
    scientificName: 'Melanocetus johnsonii',
    zoneId: 'midnight',
    depthMeters: 1650,
    coordinates: "11°22.7'N 142°35.3'E",
    horizontalPercent: 68,
    accentHex: '#00F5D4',
    habitatMinDepthMeters: 1000,
    habitatMaxDepthMeters: 3000,
    pressureTolerance: '100 – 300 ATM',
    bioluminescenceWavelengthNm: 470,
    opticalSignature: '470 nm Symbiotic Esca Lure',
    sizeSpec: '18 cm female',
    bioluminescentCueIntensity: 0.8,
    maxDriftPx: 20,
    fieldNote: 'Symbiotic luminous bacteria illuminate a dorsal esca lure in midnight pitch.',
    callouts: [
      { id: 'c1', label: 'Esca', detail: 'Bioluminescent bacterial lure.', xPercent: 30, yPercent: 30 },
    ],
  },
  {
    kind: 'specimen',
    id: 'giant-squid',
    name: 'Giant Squid',
    scientificName: 'Architeuthis dux',
    zoneId: 'midnight',
    depthMeters: 2350,
    coordinates: "11°22.8'N 142°35.8'E",
    horizontalPercent: 40,
    accentHex: '#00F5D4',
    habitatMinDepthMeters: 1200,
    habitatMaxDepthMeters: 3500,
    pressureTolerance: '120 – 350 ATM',
    bioluminescenceWavelengthNm: null,
    opticalSignature: '27 cm Low-Light Camera Eyes',
    sizeSpec: '10 – 13m total length',
    bioluminescentCueIntensity: 0.45,
    maxDriftPx: 26,
    fieldNote: 'Massive optical receptors detect distant bioluminescent disturbances.',
    callouts: [
      { id: 'c1', label: 'Ocular Orbit', detail: 'Largest biological optical receptors documented.', xPercent: 55, yPercent: 45 },
    ],
  },
  {
    kind: 'specimen',
    id: 'giant-siphonophore',
    name: 'Giant Siphonophore',
    scientificName: 'Praya dubia',
    zoneId: 'midnight',
    depthMeters: 3200,
    coordinates: "11°23.0'N 142°35.5'E",
    horizontalPercent: 58,
    accentHex: '#00F5D4',
    habitatMinDepthMeters: 1000,
    habitatMaxDepthMeters: 4000,
    pressureTolerance: '100 – 400 ATM',
    bioluminescenceWavelengthNm: 472,
    opticalSignature: '472 nm Colonial Bioluminescent Chain',
    sizeSpec: 'Up to 40m colony',
    bioluminescentCueIntensity: 0.78,
    maxDriftPx: 24,
    fieldNote: 'Drifting colonial organism trailing a luminous curtain of zooids.',
    callouts: [
      { id: 'c1', label: 'Nectophores', detail: 'Coordinated swimming bells.', xPercent: 40, yPercent: 40 },
    ],
  },
  {
    kind: 'specimen',
    id: 'atolla-alarm-jellyfish',
    name: 'Atolla Alarm Jellyfish',
    scientificName: 'Atolla wyvillei',
    zoneId: 'abyssal',
    depthMeters: 4450,
    coordinates: "11°23.2'N 142°35.7'E",
    horizontalPercent: 52,
    accentHex: '#FF2A85',
    habitatMinDepthMeters: 3500,
    habitatMaxDepthMeters: 5500,
    pressureTolerance: '350 – 550 ATM',
    bioluminescenceWavelengthNm: 470,
    opticalSignature: 'Crimson Bell & Burglar-Alarm Ring',
    sizeSpec: '15 cm coronal bell',
    bioluminescentCueIntensity: 0.85,
    maxDriftPx: 24,
    fieldNote: 'Deploys rotating bioluminescent burglar-alarm waves when disturbed.',
    callouts: [
      { id: 'c1', label: 'Coronal Groove', detail: 'Rotating alarm light ring.', xPercent: 50, yPercent: 50 },
    ],
  },
  {
    kind: 'specimen',
    id: 'mariana-snailfish',
    name: 'Mariana Snailfish',
    scientificName: 'Pseudoliparis swirei',
    zoneId: 'hadal',
    depthMeters: 8150,
    coordinates: "11°23.6'N 142°35.4'E",
    horizontalPercent: 48,
    accentHex: '#00F5D4',
    habitatMinDepthMeters: 6800,
    habitatMaxDepthMeters: 8200,
    pressureTolerance: '680 – 815 ATM',
    bioluminescenceWavelengthNm: null,
    opticalSignature: 'Translucent Gelatinous Tissue',
    sizeSpec: '28 cm length',
    bioluminescentCueIntensity: 0.4,
    maxDriftPx: 22,
    fieldNote: 'Deepest documented hadal vertebrate Specimen, stabilized by high cellular TMAO.',
    callouts: [
      { id: 'c1', label: 'Open Cranium', detail: 'Flexible cartilaginous skull.', xPercent: 45, yPercent: 45 },
    ],
  },
  {
    kind: 'artifact',
    id: 'bathythermograph-probe',
    name: 'Dropped Bathythermograph Probe',
    classificationTag: 'OCEANOGRAPHIC INSTRUMENT',
    zoneId: 'twilight',
    depthMeters: 620,
    coordinates: "11°22.4'N 142°35.1'E",
    horizontalPercent: 32,
    accentHex: '#FFE5B4',
    originYear: '1974',
    statusSpec: 'Expended Probe',
    pressureEnvironment: '62 ATM',
    dimensionsSpec: '42 cm brass-and-steel torpedo',
    fieldNote: 'Expendable thermal profiler resting along the twilight thermocline slope.',
    callouts: [
      { id: 'a1', label: 'Copper Spool', detail: 'Snapped telemetry wire.', xPercent: 50, yPercent: 50 },
    ],
  },
  {
    kind: 'artifact',
    id: 'deep-tow-sonar-array',
    name: 'Lost Deep-Tow Sonar Array',
    classificationTag: 'SONAR HARDWARE',
    zoneId: 'midnight',
    depthMeters: 2750,
    coordinates: "11°22.9'N 142°35.0'E",
    horizontalPercent: 36,
    accentHex: '#FFE5B4',
    originYear: '1998',
    statusSpec: 'Signal Lost',
    pressureEnvironment: '272 ATM',
    dimensionsSpec: '2.4m titanium sled',
    fieldNote: 'Severed side-scan bathymetry sled suspended on an abyssal sediment ledge.',
    callouts: [
      { id: 'a1', label: 'Transducer Array', detail: 'Acoustic ceramic elements.', xPercent: 50, yPercent: 50 },
    ],
  },
  {
    kind: 'artifact',
    id: 'black-smoker-vent',
    name: 'Black Smoker Hydrothermal Vent',
    classificationTag: 'HYDROTHERMAL GEOLOGY',
    zoneId: 'abyssal',
    depthMeters: 5650,
    coordinates: "11°23.4'N 142°35.2'E",
    horizontalPercent: 60,
    accentHex: '#FF2A85',
    originYear: 'Active Holocene Vent',
    statusSpec: '380°C Superheated Plume',
    pressureEnvironment: '558 ATM',
    dimensionsSpec: '9.5m sulfide chimney',
    fieldNote: 'Polymetallic sulfide spire venting mineral-rich fluid into freezing abyssal water.',
    callouts: [
      { id: 'a1', label: 'Orifice', detail: 'Superheated sulfide plume.', xPercent: 50, yPercent: 25 },
    ],
  },
  {
    kind: 'artifact',
    id: 'trieste-1960-marker',
    name: 'Trieste 1960 Descent Marker',
    classificationTag: 'HISTORICAL MONUMENT',
    zoneId: 'hadal',
    depthMeters: 10916,
    coordinates: "11°22.4'N 142°35.5'E",
    horizontalPercent: 50,
    accentHex: '#FFE5B4',
    originYear: '1960',
    statusSpec: 'In-situ Monument',
    pressureEnvironment: '1,078 ATM',
    dimensionsSpec: '1.2m × 0.8m titanium plaque',
    fieldNote: 'Commemorates the historic 1960 crewed descent of bathyscaphe Trieste.',
    callouts: [
      { id: 'a1', label: 'Titanium Seal', detail: 'Engraved mission plaque.', xPercent: 50, yPercent: 50 },
    ],
  },
];

const SURFACE_TELEMETRY: TelemetryReading = {
  progress: 0,
  depthMeters: 0,
  pressureAtm: 1.0,
  temperatureC: 24.0,
  zoneId: 'sunlight',
  zoneName: 'Sunlight',
  darknessFactor: 0,
  autoSpotlightZone: false,
  isTouchdown: false,
};

const HADAL_TELEMETRY: TelemetryReading = {
  progress: 1,
  depthMeters: 11000,
  pressureAtm: 1086,
  temperatureC: 1.2,
  zoneId: 'hadal',
  zoneName: 'Hadal',
  darknessFactor: 1,
  autoSpotlightZone: true,
  isTouchdown: true,
};

describe('TopTelemetryBar', () => {
  it('renders ABYSSAL-IV, HYDROPHONE/SPOTLIGHT toggles with explicit ON/OFF + AUTO text, LOGGED counter, and invokes callbacks', async () => {
    const user = userEvent.setup();
    const onToggleHydrophone = vi.fn();
    const onToggleSpotlight = vi.fn();
    const onJumpToTouchdown = vi.fn();

    const { rerender } = render(
      <TopTelemetryBar
        hydrophoneEnabled={false}
        onToggleHydrophone={onToggleHydrophone}
        spotlightOn={false}
        spotlightAutoEngaged={false}
        onToggleSpotlight={onToggleSpotlight}
        loggedCount={3}
        totalCount={12}
        onJumpToTouchdown={onJumpToTouchdown}
      />,
    );

    const header = screen.getByRole('banner');
    expect(header).toHaveAttribute('data-no-sonar', 'true');
    expect(screen.getByText('ABYSSAL-IV')).toBeInTheDocument();

    const hydrophoneBtn = screen.getByRole('button', { name: /hydrophone/i });
    expect(hydrophoneBtn).toHaveAttribute('aria-pressed', 'false');
    expect(hydrophoneBtn).toHaveAttribute('data-no-sonar', 'true');
    expect(hydrophoneBtn).toHaveTextContent('OFF');

    const spotlightBtn = screen.getByRole('button', { name: /spotlight \[l\]/i });
    expect(spotlightBtn).toHaveAttribute('aria-pressed', 'false');
    expect(spotlightBtn).toHaveTextContent('OFF');
    expect(spotlightBtn).not.toHaveTextContent('AUTO');

    const loggedBtn = screen.getByRole('button', { name: /logged 3 of 12/i });
    expect(loggedBtn).toHaveTextContent('LOGGED 3 / 12');

    await user.click(hydrophoneBtn);
    await user.click(spotlightBtn);
    await user.click(loggedBtn);

    expect(onToggleHydrophone).toHaveBeenCalledTimes(1);
    expect(onToggleSpotlight).toHaveBeenCalledTimes(1);
    expect(onJumpToTouchdown).toHaveBeenCalledTimes(1);

    // Verify ON states and AUTO hint when below 1,000m
    rerender(
      <TopTelemetryBar
        hydrophoneEnabled={true}
        onToggleHydrophone={onToggleHydrophone}
        spotlightOn={true}
        spotlightAutoEngaged={true}
        onToggleSpotlight={onToggleSpotlight}
        loggedCount={12}
        totalCount={12}
        onJumpToTouchdown={onJumpToTouchdown}
      />,
    );

    expect(screen.getByRole('button', { name: /hydrophone/i })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByRole('button', { name: /hydrophone/i })).toHaveTextContent('ON');

    const activeSpotlight = screen.getByRole('button', { name: /spotlight \[l\]/i });
    expect(activeSpotlight).toHaveAttribute('aria-pressed', 'true');
    expect(activeSpotlight).toHaveTextContent('ON');
    expect(activeSpotlight).toHaveTextContent('AUTO');
  });
});

describe('AltimeterRail', () => {
  it('displays calibrated tabular-nums Depth, Pressure, Temp, active Ocean Zone, and moving depth needle across the Dive', () => {
    const { rerender } = render(
      <AltimeterRail telemetry={SURFACE_TELEMETRY} zones={ZONES_FIXTURE} />,
    );

    const altimeter = screen.getByRole('complementary', { name: /altimeter/i });
    expect(altimeter).toHaveAttribute('data-no-sonar', 'true');
    expect(altimeter).toHaveTextContent('0m');
    expect(altimeter).toHaveTextContent('1.0 ATM');
    expect(altimeter).toHaveTextContent('24.0°C');
    expect(altimeter).toHaveTextContent('Sunlight');
    expect(screen.getByTestId('altimeter-needle')).toHaveAttribute('data-progress', '0.000');

    rerender(<AltimeterRail telemetry={HADAL_TELEMETRY} zones={ZONES_FIXTURE} />);

    expect(altimeter).toHaveTextContent('11,000m');
    expect(altimeter).toHaveTextContent('1,086 ATM');
    expect(altimeter).toHaveTextContent('1.2°C');
    expect(altimeter).toHaveTextContent('Hadal');
    expect(screen.getByTestId('altimeter-needle')).toHaveAttribute('data-progress', '1.000');
  });
});

describe('TrenchMapRail', () => {
  it('plots all 5 Ocean Zones, marks active zone with aria-current="location", updates submersible marker, and invokes onDiveToZone', async () => {
    const user = userEvent.setup();
    const onDiveToZone = vi.fn();

    render(
      <TrenchMapRail
        zones={ZONES_FIXTURE}
        telemetry={{
          ...SURFACE_TELEMETRY,
          progress: 0.48,
          depthMeters: 2200,
          zoneId: 'midnight',
          zoneName: 'Midnight',
        }}
        onDiveToZone={onDiveToZone}
      />,
    );

    const nav = screen.getByRole('navigation', { name: /trench cross-section map/i });
    expect(nav).toHaveAttribute('data-no-sonar', 'true');
    // Mobile top clearance prevents overlap with 2-row TopTelemetryBar at <640px and hides raw native scrollbar
    expect(nav.className).toContain('top-[5.5rem]');
    expect(nav.className).toContain('sm:top-16');
    expect(nav.className).toContain('[scrollbar-width:none]');
    expect(screen.getByTestId('trench-submersible-marker')).toHaveAttribute(
      'data-progress',
      '0.480',
    );

    const midnightBtn = screen.getByRole('button', { name: /midnight/i });
    expect(midnightBtn).toHaveAttribute('aria-current', 'location');

    const sunlightBtn = screen.getByRole('button', { name: /sunlight/i });
    expect(sunlightBtn).not.toHaveAttribute('aria-current');

    const hadalBtn = screen.getByRole('button', { name: /hadal/i });
    await user.click(hadalBtn);

    expect(onDiveToZone).toHaveBeenCalledWith('hadal');
  });
});

describe('ExpeditionSections', () => {
  it('renders Hero, 5 Ocean Zone editorial markers with 1,000m Spotlight notice, and interactive Touchdown Dive Summary', async () => {
    const user = userEvent.setup();
    const onInspectContact = vi.fn();
    const onDiveToDepth = vi.fn();
    const onResetDiveLog = vi.fn();
    const onAscendToSurface = vi.fn();

    const loggedIds: readonly SonarContactId[] = [
      'moon-jellyfish',
      'vampire-squid',
      'trieste-1960-marker',
    ];

    render(
      <ExpeditionSections
        zones={ZONES_FIXTURE}
        contacts={CONTACTS_FIXTURE}
        loggedIds={loggedIds}
        telemetry={HADAL_TELEMETRY}
        onInspectContact={onInspectContact}
        onDiveToDepth={onDiveToDepth}
        onResetDiveLog={onResetDiveLog}
        onAscendToSurface={onAscendToSurface}
      />,
    );

    // Outer scroll column lets open-water clicks reach Active Sonar Ping stage
    const main = screen.getByRole('main');
    expect(main.className).toContain('pointer-events-none');

    // Hero (0m)
    expect(screen.getByRole('heading', { level: 1, name: 'BELOW THE LIGHT.' })).toBeInTheDocument();
    expect(
      screen.getByText(/MARIANA TRENCH · 11°22'N 142°35'E · VESSEL: ABYSSAL-IV/i),
    ).toBeInTheDocument();
    expect(screen.getByText(/SCROLL TO BEGIN DIVE/i)).toBeInTheDocument();
    expect(screen.getByText(/ACTIVE SONAR PING/i)).toBeInTheDocument();

    // All 5 Ocean Zone editorial markers + Midnight 1,000m notice
    for (const zone of ZONES_FIXTURE) {
      expect(screen.getByRole('heading', { name: `${zone.name} Zone` })).toBeInTheDocument();
    }
    expect(
      screen.getByText(/1,000m · Daylight has vanished — tungsten Spotlight engages automatically/i),
    ).toBeInTheDocument();

    // Touchdown Finale split counts, tabular-nums current depth, and concise unlogged labels
    expect(screen.getByRole('heading', { name: /Challenger Deep Floor/i })).toBeInTheDocument();
    const touchdownDepth = screen.getByTestId('touchdown-current-depth');
    expect(touchdownDepth).toHaveTextContent('11,000m');
    expect(touchdownDepth.className).toContain('font-mono');
    expect(touchdownDepth.className).toContain('tabular-nums');
    expect(screen.getByText('UNLOGGED · 1,650m')).toBeInTheDocument();
    expect(screen.getByText('UNLOGGED · 5,650m')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Specimens (2 / 8)' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Artifacts (1 / 4)' })).toBeInTheDocument();

    // Clicking a logged Specimen opens its Submersible Log via onInspectContact
    await user.click(screen.getByRole('button', { name: /Vampire Squid/i }));
    expect(onInspectContact).toHaveBeenCalledWith('vampire-squid');

    // Clicking a logged Artifact opens its Submersible Log via onInspectContact
    await user.click(screen.getByRole('button', { name: /Trieste 1960 Descent Marker/i }));
    expect(onInspectContact).toHaveBeenCalledWith('trieste-1960-marker');

    // Clicking an unlogged contact dives to its Depth via onDiveToDepth
    await user.click(screen.getByRole('button', { name: /Dive to 1,650m/i }));
    expect(onDiveToDepth).toHaveBeenCalledWith(1650);

    await user.click(screen.getByRole('button', { name: /Dive to 5,650m/i }));
    expect(onDiveToDepth).toHaveBeenCalledWith(5650);

    // Primary Touchdown actions
    const resetBtn = screen.getByRole('button', { name: /Reset Dive Log/i });
    const ascendBtn = screen.getByRole('button', { name: /Ascend to Surface/i });
    expect(resetBtn).toHaveAttribute('data-no-sonar', 'true');
    expect(ascendBtn).toHaveAttribute('data-no-sonar', 'true');

    await user.click(resetBtn);
    await user.click(ascendBtn);

    expect(onResetDiveLog).toHaveBeenCalledTimes(1);
    expect(onAscendToSurface).toHaveBeenCalledTimes(1);
  });
});
