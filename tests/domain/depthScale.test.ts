import { describe, expect, it } from 'vitest';
import {
  OCEAN_ZONES,
  depthToDarknessFactor,
  depthToPressureAtm,
  depthToProgress,
  depthToTemperatureC,
  getOceanZoneById,
  getOceanZoneForDepth,
  interpolateDepthPalette,
  progressToDepth,
  scrollProgressToTelemetry,
} from '../../src/domain/depthScale';

describe('depthScale — Ocean Zones & boundaries', () => {
  it('defines the five canonical Ocean Zones with exact scroll budgets and palettes from SPEC §2', () => {
    expect(OCEAN_ZONES).toHaveLength(5);

    expect(
      OCEAN_ZONES.map((zone) => ({
        id: zone.id,
        name: zone.name,
        minDepthMeters: zone.minDepthMeters,
        maxDepthMeters: zone.maxDepthMeters,
        startProgress: zone.startProgress,
        endProgress: zone.endProgress,
        primaryHex: zone.palette.primaryHex,
      })),
    ).toEqual([
      {
        id: 'sunlight',
        name: 'Sunlight',
        minDepthMeters: 0,
        maxDepthMeters: 200,
        startProgress: 0,
        endProgress: 0.16,
        primaryHex: '#0E4D64',
      },
      {
        id: 'twilight',
        name: 'Twilight',
        minDepthMeters: 200,
        maxDepthMeters: 1000,
        startProgress: 0.16,
        endProgress: 0.36,
        primaryHex: '#071E3D',
      },
      {
        id: 'midnight',
        name: 'Midnight',
        minDepthMeters: 1000,
        maxDepthMeters: 4000,
        startProgress: 0.36,
        endProgress: 0.62,
        primaryHex: '#02050A',
      },
      {
        id: 'abyssal',
        name: 'Abyssal',
        minDepthMeters: 4000,
        maxDepthMeters: 6000,
        startProgress: 0.62,
        endProgress: 0.8,
        primaryHex: '#010306',
      },
      {
        id: 'hadal',
        name: 'Hadal',
        minDepthMeters: 6000,
        maxDepthMeters: 11000,
        startProgress: 0.8,
        endProgress: 1,
        primaryHex: '#000000',
      },
    ]);

    const sunlight = getOceanZoneById('sunlight');
    expect(sunlight.palette.secondaryHex).toBe('#64DFDF');
    expect(sunlight.palette.primaryRgb[0]).toBeCloseTo(14 / 255, 5);
    expect(sunlight.palette.primaryRgb[1]).toBeCloseTo(77 / 255, 5);
    expect(sunlight.palette.primaryRgb[2]).toBeCloseTo(100 / 255, 5);
  });

  it('resolves the active Ocean Zone accurately at every depth boundary and clamps extremes', () => {
    expect(getOceanZoneForDepth(-50).id).toBe('sunlight');
    expect(getOceanZoneForDepth(0).id).toBe('sunlight');
    expect(getOceanZoneForDepth(199.9).id).toBe('sunlight');
    expect(getOceanZoneForDepth(200).id).toBe('twilight');
    expect(getOceanZoneForDepth(999.9).id).toBe('twilight');
    expect(getOceanZoneForDepth(1000).id).toBe('midnight');
    expect(getOceanZoneForDepth(3999.9).id).toBe('midnight');
    expect(getOceanZoneForDepth(4000).id).toBe('abyssal');
    expect(getOceanZoneForDepth(5999.9).id).toBe('abyssal');
    expect(getOceanZoneForDepth(6000).id).toBe('hadal');
    expect(getOceanZoneForDepth(11000).id).toBe('hadal');
    expect(getOceanZoneForDepth(15000).id).toBe('hadal');
  });
});

describe('depthScale — piecewise non-linear depth mapping', () => {
  it('maps scroll progress to exact Depth landmarks and midpoints across all 5 Ocean Zones', () => {
    expect(progressToDepth(0)).toBeCloseTo(0, 6);
    expect(progressToDepth(0.08)).toBeCloseTo(100, 6);
    expect(progressToDepth(0.16)).toBeCloseTo(200, 6);
    expect(progressToDepth(0.26)).toBeCloseTo(600, 6);
    expect(progressToDepth(0.36)).toBeCloseTo(1000, 6);
    expect(progressToDepth(0.49)).toBeCloseTo(2500, 6);
    expect(progressToDepth(0.62)).toBeCloseTo(4000, 6);
    expect(progressToDepth(0.71)).toBeCloseTo(5000, 6);
    expect(progressToDepth(0.8)).toBeCloseTo(6000, 6);
    expect(progressToDepth(0.9)).toBeCloseTo(8500, 6);
    expect(progressToDepth(1)).toBeCloseTo(11000, 6);
  });

  it('inverts Depth back to scroll progress accurately and stays strictly monotonic', () => {
    const landmarkDepths = [0, 85, 200, 420, 620, 780, 1000, 1650, 2350, 2750, 3200, 4000, 4450, 5650, 6000, 8150, 10916, 11000];
    let previousProgress = -1;

    for (const depth of landmarkDepths) {
      const progress = depthToProgress(depth);
      expect(progress).toBeGreaterThan(previousProgress);
      expect(progressToDepth(progress)).toBeCloseTo(depth, 5);
      previousProgress = progress;
    }

    let previousDepth = -1;
    for (let step = 0; step <= 100; step += 1) {
      const progress = step / 100;
      const depth = progressToDepth(progress);
      expect(depth).toBeGreaterThan(previousDepth);
      expect(depthToProgress(depth)).toBeCloseTo(progress, 6);
      previousDepth = depth;
    }
  });

  it('clamps out-of-range and non-finite inputs safely', () => {
    expect(progressToDepth(-0.5)).toBe(0);
    expect(progressToDepth(1.5)).toBe(11000);
    expect(progressToDepth(Number.NaN)).toBe(0);

    expect(depthToProgress(-100)).toBe(0);
    expect(depthToProgress(20000)).toBe(1);
    expect(depthToProgress(Number.NaN)).toBe(0);
  });
});

describe('depthScale — physical oceanographic telemetry & palette interpolation', () => {
  it('interpolates hydrostatic pressure from 1.0 ATM at surface to 1,086 ATM at Challenger Deep', () => {
    expect(depthToPressureAtm(0)).toBeCloseTo(1.0, 5);
    expect(depthToPressureAtm(1000)).toBeGreaterThan(95);
    expect(depthToPressureAtm(1000)).toBeLessThan(105);
    expect(depthToPressureAtm(11000)).toBeCloseTo(1086, 5);

    let prev = 0;
    for (const d of [0, 200, 1000, 4000, 6000, 8150, 10916, 11000]) {
      const pressure = depthToPressureAtm(d);
      expect(pressure).toBeGreaterThan(prev);
      prev = pressure;
    }
  });

  it('models thermocline water temperature cooling from 24.0°C to ~4°C at 1,000m and 1.2°C at 11,000m', () => {
    expect(depthToTemperatureC(0)).toBeCloseTo(24.0, 5);
    expect(depthToTemperatureC(1000)).toBeCloseTo(4.0, 1);
    expect(depthToTemperatureC(11000)).toBeCloseTo(1.2, 5);

    const dropInFirstKm = depthToTemperatureC(0) - depthToTemperatureC(1000);
    const dropInRemainingTenKm = depthToTemperatureC(1000) - depthToTemperatureC(11000);
    expect(dropInFirstKm).toBeGreaterThan(dropInRemainingTenKm * 5);

    let prev = 30;
    for (const d of [0, 100, 200, 500, 800, 1000, 2500, 4000, 6000, 8500, 11000]) {
      const temp = depthToTemperatureC(d);
      expect(temp).toBeLessThan(prev);
      prev = temp;
    }
  });

  it('keeps darkness at 0 in Sunlight, ramps smoothly 0 -> 1 across 200–1,000m, and saturates at 1 below 1,000m', () => {
    expect(depthToDarknessFactor(0)).toBe(0);
    expect(depthToDarknessFactor(120)).toBe(0);
    expect(depthToDarknessFactor(200)).toBe(0);

    const d400 = depthToDarknessFactor(400);
    const d600 = depthToDarknessFactor(600);
    const d800 = depthToDarknessFactor(800);
    expect(d400).toBeGreaterThan(0);
    expect(d600).toBeCloseTo(0.5, 4);
    expect(d800).toBeGreaterThan(d600);
    expect(d800).toBeLessThan(1);

    expect(depthToDarknessFactor(1000)).toBe(1);
    expect(depthToDarknessFactor(4000)).toBe(1);
    expect(depthToDarknessFactor(11000)).toBe(1);
  });

  it('interpolates continuous DepthPalette hex and normalized RGB channels from surface to Hadal void', () => {
    const surface = interpolateDepthPalette(0);
    expect(surface.primaryHex).toBe('#0E4D64');
    expect(surface.secondaryHex).toBe('#64DFDF');

    const midTwilight = interpolateDepthPalette(600);
    expect(midTwilight.primaryHex).toMatch(/^#[0-9A-F]{6}$/);
    expect(midTwilight.primaryRgb[2]).toBeLessThan(surface.primaryRgb[2]);
    expect(midTwilight.primaryRgb[2]).toBeGreaterThan(0);

    const midnight = interpolateDepthPalette(1000);
    expect(midnight.primaryHex).toBe('#02050A');

    const hadal = interpolateDepthPalette(11000);
    expect(hadal.primaryHex).toBe('#000000');
    expect(hadal.primaryRgb).toEqual([0, 0, 0]);
  });

  it('assembles a complete TelemetryReading including Spotlight auto-engage and Touchdown flags', () => {
    const surface = scrollProgressToTelemetry(0);
    expect(surface).toMatchObject({
      progress: 0,
      depthMeters: 0,
      zoneId: 'sunlight',
      zoneName: 'Sunlight',
      darknessFactor: 0,
      autoSpotlightZone: false,
      isTouchdown: false,
    });
    expect(surface.pressureAtm).toBeCloseTo(1.0, 5);
    expect(surface.temperatureC).toBeCloseTo(24.0, 5);

    const justAboveMidnight = scrollProgressToTelemetry(depthToProgress(999));
    expect(justAboveMidnight.zoneId).toBe('twilight');
    expect(justAboveMidnight.autoSpotlightZone).toBe(false);

    const atMidnight = scrollProgressToTelemetry(0.36);
    expect(atMidnight.depthMeters).toBeCloseTo(1000, 5);
    expect(atMidnight.zoneId).toBe('midnight');
    expect(atMidnight.zoneName).toBe('Midnight');
    expect(atMidnight.darknessFactor).toBe(1);
    expect(atMidnight.autoSpotlightZone).toBe(true);
    expect(atMidnight.isTouchdown).toBe(false);

    const beforeTouchdown = scrollProgressToTelemetry(depthToProgress(10980));
    expect(beforeTouchdown.isTouchdown).toBe(false);

    const touchdown = scrollProgressToTelemetry(1);
    expect(touchdown).toMatchObject({
      progress: 1,
      depthMeters: 11000,
      zoneId: 'hadal',
      zoneName: 'Hadal',
      darknessFactor: 1,
      autoSpotlightZone: true,
      isTouchdown: true,
    });
    expect(touchdown.pressureAtm).toBeCloseTo(1086, 5);
    expect(touchdown.temperatureC).toBeCloseTo(1.2, 5);
  });
});
