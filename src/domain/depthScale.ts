import type {
  DepthPalette,
  OceanZoneDefinition,
  OceanZoneId,
  RgbTuple,
  TelemetryReading,
} from './types';

export const MAX_DEPTH_METERS = 11000;
export const AUTO_SPOTLIGHT_DEPTH_METERS = 1000;
export const TOUCHDOWN_START_DEPTH_METERS = 10984;

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) {
    if (value === Infinity) return max;
    return min;
  }
  if (value < min) return min;
  if (value > max) return max;
  return value;
}

function hexToRgbTuple(hex: string): RgbTuple {
  const normalized = hex.replace('#', '');
  const r = Number.parseInt(normalized.slice(0, 2), 16) / 255;
  const g = Number.parseInt(normalized.slice(2, 4), 16) / 255;
  const b = Number.parseInt(normalized.slice(4, 6), 16) / 255;
  return [r, g, b];
}

function rgbTupleToHex(rgb: RgbTuple): string {
  const toHex = (channel: number): string =>
    Math.round(clamp(channel, 0, 1) * 255)
      .toString(16)
      .padStart(2, '0')
      .toUpperCase();
  return `#${toHex(rgb[0])}${toHex(rgb[1])}${toHex(rgb[2])}`;
}

function lerpRgbTuple(a: RgbTuple, b: RgbTuple, t: number): RgbTuple {
  return [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
  ];
}

function smoothstep(t: number): number {
  const x = clamp(t, 0, 1);
  return x * x * (3 - 2 * x);
}

function createPalette(
  primaryHex: string,
  secondaryHex: string,
  accentHex: string,
): DepthPalette {
  return {
    primaryHex,
    secondaryHex,
    accentHex,
    primaryRgb: hexToRgbTuple(primaryHex),
    secondaryRgb: hexToRgbTuple(secondaryHex),
    accentRgb: hexToRgbTuple(accentHex),
  };
}

export const OCEAN_ZONES: readonly OceanZoneDefinition[] = [
  {
    id: 'sunlight',
    name: 'Sunlight',
    scientificName: 'Epipelagic Zone',
    subtitle: 'Solar caustics pierce the upper water column',
    minDepthMeters: 0,
    maxDepthMeters: 200,
    startProgress: 0.0,
    endProgress: 0.16,
    palette: createPalette('#0E4D64', '#64DFDF', '#00F5D4'),
  },
  {
    id: 'twilight',
    name: 'Twilight',
    scientificName: 'Mesopelagic Zone',
    subtitle: 'Fading solar wavelengths yield to pelagic bioluminescence',
    minDepthMeters: 200,
    maxDepthMeters: 1000,
    startProgress: 0.16,
    endProgress: 0.36,
    palette: createPalette('#071E3D', '#0E4D64', '#00F5D4'),
  },
  {
    id: 'midnight',
    name: 'Midnight',
    scientificName: 'Bathypelagic Zone',
    subtitle: 'Perpetual blackout illuminated only by tungsten Spotlight and bioluminescence',
    minDepthMeters: 1000,
    maxDepthMeters: 4000,
    startProgress: 0.36,
    endProgress: 0.62,
    palette: createPalette('#02050A', '#071E3D', '#FFE5B4'),
  },
  {
    id: 'abyssal',
    name: 'Abyssal',
    scientificName: 'Abyssopelagic Zone',
    subtitle: 'Crushing abyssal plains and superheated hydrothermal vents',
    minDepthMeters: 4000,
    maxDepthMeters: 6000,
    startProgress: 0.62,
    endProgress: 0.8,
    palette: createPalette('#010306', '#02050A', '#FF2A85'),
  },
  {
    id: 'hadal',
    name: 'Hadal',
    scientificName: 'Hadalpelagic Zone',
    subtitle: 'The Challenger Deep trench floor at the limits of marine pressure',
    minDepthMeters: 6000,
    maxDepthMeters: 11000,
    startProgress: 0.8,
    endProgress: 1.0,
    palette: createPalette('#000000', '#010306', '#00F5D4'),
  },
] as const;

const OCEAN_ZONE_BY_ID: Record<OceanZoneId, OceanZoneDefinition> = {
  sunlight: OCEAN_ZONES[0],
  twilight: OCEAN_ZONES[1],
  midnight: OCEAN_ZONES[2],
  abyssal: OCEAN_ZONES[3],
  hadal: OCEAN_ZONES[4],
};

export function getOceanZoneById(id: OceanZoneId): OceanZoneDefinition {
  return OCEAN_ZONE_BY_ID[id];
}

export function getOceanZoneForDepth(depthMeters: number): OceanZoneDefinition {
  const depth = clamp(depthMeters, 0, MAX_DEPTH_METERS);
  for (let i = 0; i < OCEAN_ZONES.length - 1; i += 1) {
    const zone = OCEAN_ZONES[i];
    if (depth < zone.maxDepthMeters) {
      return zone;
    }
  }
  return OCEAN_ZONES[OCEAN_ZONES.length - 1];
}

export function progressToDepth(progress: number): number {
  const p = clamp(progress, 0, 1);
  if (p === 0) return 0;
  if (p === 1) return MAX_DEPTH_METERS;

  for (const zone of OCEAN_ZONES) {
    if (p === zone.endProgress) {
      return zone.maxDepthMeters;
    }
    if (p < zone.endProgress) {
      const span = zone.endProgress - zone.startProgress;
      const localT = (p - zone.startProgress) / span;
      return zone.minDepthMeters + localT * (zone.maxDepthMeters - zone.minDepthMeters);
    }
  }

  return MAX_DEPTH_METERS;
}

export function depthToProgress(depthMeters: number): number {
  const depth = clamp(depthMeters, 0, MAX_DEPTH_METERS);
  if (depth === 0) return 0;
  if (depth === MAX_DEPTH_METERS) return 1;

  for (const zone of OCEAN_ZONES) {
    if (depth === zone.maxDepthMeters) {
      return zone.endProgress;
    }
    if (depth < zone.maxDepthMeters) {
      const depthSpan = zone.maxDepthMeters - zone.minDepthMeters;
      const localT = (depth - zone.minDepthMeters) / depthSpan;
      return zone.startProgress + localT * (zone.endProgress - zone.startProgress);
    }
  }

  return 1;
}

export function depthToPressureAtm(depthMeters: number): number {
  const depth = clamp(depthMeters, 0, MAX_DEPTH_METERS);
  return 1.0 + (depth / MAX_DEPTH_METERS) * 1085.0;
}

export function depthToTemperatureC(depthMeters: number): number {
  const depth = clamp(depthMeters, 0, MAX_DEPTH_METERS);
  if (depth <= 1000) {
    const t = depth / 1000;
    return 4.0 + 20.0 * (1 - smoothstep(t));
  }
  const deepT = (depth - 1000) / (MAX_DEPTH_METERS - 1000);
  return 1.2 + 2.8 * Math.pow(1 - deepT, 1.8);
}

export function depthToDarknessFactor(depthMeters: number): number {
  const depth = clamp(depthMeters, 0, MAX_DEPTH_METERS);
  if (depth <= 200) return 0;
  if (depth >= AUTO_SPOTLIGHT_DEPTH_METERS) return 1;
  return smoothstep((depth - 200) / (AUTO_SPOTLIGHT_DEPTH_METERS - 200));
}

export function interpolateDepthPalette(depthMeters: number): DepthPalette {
  const depth = clamp(depthMeters, 0, MAX_DEPTH_METERS);

  for (let i = 0; i < OCEAN_ZONES.length; i += 1) {
    const current = OCEAN_ZONES[i];
    const isLast = i === OCEAN_ZONES.length - 1;
    if (isLast || depth < current.maxDepthMeters) {
      if (isLast) {
        return current.palette;
      }
      const next = OCEAN_ZONES[i + 1];
      const t = clamp(
        (depth - current.minDepthMeters) / (current.maxDepthMeters - current.minDepthMeters),
        0,
        1,
      );
      if (t === 0) {
        return current.palette;
      }
      const primaryRgb = lerpRgbTuple(current.palette.primaryRgb, next.palette.primaryRgb, t);
      const secondaryRgb = lerpRgbTuple(current.palette.secondaryRgb, next.palette.secondaryRgb, t);
      const accentRgb = lerpRgbTuple(current.palette.accentRgb, next.palette.accentRgb, t);
      return {
        primaryHex: rgbTupleToHex(primaryRgb),
        secondaryHex: rgbTupleToHex(secondaryRgb),
        accentHex: rgbTupleToHex(accentRgb),
        primaryRgb,
        secondaryRgb,
        accentRgb,
      };
    }
  }

  return OCEAN_ZONES[OCEAN_ZONES.length - 1].palette;
}

export function scrollProgressToTelemetry(progress: number): TelemetryReading {
  const clampedProgress = clamp(progress, 0, 1);
  const depthMeters = progressToDepth(clampedProgress);
  const zone = getOceanZoneForDepth(depthMeters);

  return {
    progress: clampedProgress,
    depthMeters,
    pressureAtm: depthToPressureAtm(depthMeters),
    temperatureC: depthToTemperatureC(depthMeters),
    zoneId: zone.id,
    zoneName: zone.name,
    darknessFactor: depthToDarknessFactor(depthMeters),
    autoSpotlightZone: depthMeters >= AUTO_SPOTLIGHT_DEPTH_METERS,
    isTouchdown: depthMeters >= TOUCHDOWN_START_DEPTH_METERS,
  };
}
