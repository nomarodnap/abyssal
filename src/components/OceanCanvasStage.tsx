import type React from 'react';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { OceanVisualState } from '../domain/types';
import { createMarineSnowRenderer, type MarineSnowRenderer } from '../engine/marineSnow';
import { createOceanRenderer, type OceanRenderer } from '../engine/webglOcean';

export interface OceanCanvasStageProps {
  stateRef: React.MutableRefObject<OceanVisualState>;
  visualState: OceanVisualState;
}

type DocumentaryPlateId = 'sunbeams' | 'trenchWall' | 'hydrothermalVent' | 'challengerFloor';

interface DocumentaryPlateConfig {
  readonly id: DocumentaryPlateId;
  readonly src: string;
  readonly spotlightMasked: boolean;
  readonly blendMode: React.CSSProperties['mixBlendMode'];
  readonly objectPosition: string;
}

const DOCUMENTARY_PLATES: readonly DocumentaryPlateConfig[] = [
  {
    id: 'sunbeams',
    src: '/assets/surface-sunbeams.png',
    spotlightMasked: false,
    blendMode: 'screen',
    objectPosition: 'center top',
  },
  {
    id: 'trenchWall',
    src: '/assets/trench-wall-topography.png',
    spotlightMasked: true,
    blendMode: 'lighten',
    objectPosition: 'center center',
  },
  {
    id: 'hydrothermalVent',
    src: '/assets/hydrothermal-vent.png',
    spotlightMasked: true,
    blendMode: 'screen',
    objectPosition: 'center bottom',
  },
  {
    id: 'challengerFloor',
    src: '/assets/challenger-deep-floor.png',
    spotlightMasked: true,
    blendMode: 'lighten',
    objectPosition: 'center bottom',
  },
];

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  if (edge0 === edge1) {
    return x < edge0 ? 0 : 1;
  }
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function computePingEnvelope(progress: number): number {
  if (progress <= 0 || progress >= 1) {
    return 0;
  }
  const fadeIn = smoothstep(0, 0.08, progress);
  const fadeOut = 1 - smoothstep(0.58, 1, progress);
  return fadeIn * fadeOut;
}

function getMaxSonarRevealGain(state: OceanVisualState): number {
  let maxEnv = 0;
  const count = Math.min(state.activePings.length, 3);
  for (let i = 0; i < count; i++) {
    const ping = state.activePings[i];
    if (!ping) {
      continue;
    }
    maxEnv = Math.max(maxEnv, computePingEnvelope(ping.progress));
  }
  return maxEnv * 0.78;
}

/** Computes smooth depth-band opacity envelopes for each documentary plate */
function computePlateOpacities(state: OceanVisualState): Record<DocumentaryPlateId, number> {
  const d = state.depthMeters;
  const spotGain = state.spotlight.isOn ? clamp(state.spotlight.intensity, 0, 1) : 0;
  const sonarGain = getMaxSonarRevealGain(state);
  const darkRevealGain = Math.max(spotGain, sonarGain);

  // 0m - 450m: Surface sunbeams plate fading through shallow Twilight (capped <= 0.45 for Hero text contrast)
  const sunbeams =
    d <= 450
      ? (1 - smoothstep(140, 450, d)) * clamp(0.22 + state.causticIntensity * 0.23, 0, 0.45)
      : 0;

  // 900m - 6500m: Trench rock wall topography revealed inside active tungsten Spotlight or expanding Active Sonar Ping
  const trenchEnvelope =
    d >= 900 && d <= 6500
      ? smoothstep(900, 1350, d) * (1 - smoothstep(5750, 6500, d))
      : 0;
  const trenchWall = trenchEnvelope * darkRevealGain * 0.82;

  // 4800m - 6400m: Abyssal Black Smoker hydrothermal vent revealed inside active Spotlight or Active Sonar Ping
  const ventEnvelope =
    d >= 4800 && d <= 6400
      ? smoothstep(4800, 5250, d) * (1 - smoothstep(5950, 6400, d))
      : 0;
  const hydrothermalVent = ventEnvelope * darkRevealGain * 0.88;

  // 9600m - 11000m: Challenger Deep floor emerging in the Hadal zone (full beam/sonar + faint Touchdown floor silhouette)
  const floorEnvelope = d >= 9600 ? smoothstep(9600, 10450, d) : 0;
  const touchdownAmbient = smoothstep(10650, 10984, d) * 0.22;
  const challengerFloor =
    floorEnvelope * clamp(touchdownAmbient + Math.max(spotGain * 0.84, sonarGain * 0.72), 0, 0.92);

  return {
    sunbeams,
    trenchWall,
    hydrothermalVent,
    challengerFloor,
  };
}

function buildSpotlightMask(
  xPercent: number,
  yPercent: number,
  radiusPx: number,
  ambientFloorAlpha = 0,
  peakAlpha = 1,
): string {
  const peak = clamp(peakAlpha, 0, 1);
  const outer = clamp(ambientFloorAlpha, 0, 0.35).toFixed(3);
  const r = Math.max(Math.round(radiusPx), 96);
  return `radial-gradient(circle ${r}px at ${xPercent.toFixed(2)}% ${yPercent.toFixed(2)}%, rgba(0, 0, 0, ${peak.toFixed(3)}) 0%, rgba(0, 0, 0, ${(peak * 0.84).toFixed(3)}) 40%, rgba(0, 0, 0, ${(peak * 0.28).toFixed(3)}) 72%, rgba(0, 0, 0, ${outer}) 100%)`;
}

function buildSonarRingMask(
  originXPct: number,
  originYPct: number,
  radiusPx: number,
  ringAlpha: number,
): string {
  const peak = clamp(ringAlpha, 0, 1).toFixed(3);
  const trail = clamp(ringAlpha * 0.48, 0, 0.6).toFixed(3);
  const r = Math.max(Math.round(radiusPx), 10);
  const inner = Math.max(r - 88, 0);
  const mid = Math.max(r - 26, 0);
  const outer = r + 24;
  return `radial-gradient(circle at ${originXPct.toFixed(2)}% ${originYPct.toFixed(2)}%, rgba(0, 0, 0, 0) ${inner}px, rgba(0, 0, 0, ${trail}) ${mid}px, rgba(0, 0, 0, ${peak}) ${r}px, rgba(0, 0, 0, 0) ${outer}px)`;
}

export function OceanCanvasStage({ stateRef, visualState }: OceanCanvasStageProps): React.JSX.Element {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const oceanCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const snowCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const plateLayerRefs = useRef<Record<DocumentaryPlateId, HTMLDivElement | null>>({
    sunbeams: null,
    trenchWall: null,
    hydrothermalVent: null,
    challengerFloor: null,
  });

  const [failedPlates, setFailedPlates] = useState<Partial<Record<DocumentaryPlateId, boolean>>>({});

  const handlePlateError = useCallback((plateId: DocumentaryPlateId) => {
    setFailedPlates((prev) => (prev[plateId] ? prev : { ...prev, [plateId]: true }));
  }, []);

  // Synchronize live 60fps documentary plate opacities & Spotlight/Sonar radial masks directly to DOM
  const syncDocumentaryPlates = useCallback(
    (state: OceanVisualState, viewportWidth: number, viewportHeight: number) => {
      const opacities = computePlateOpacities(state);
      const safeW = Math.max(viewportWidth, 320);
      const safeH = Math.max(viewportHeight, 320);
      const minDim = Math.min(safeW, safeH);
      const pingMetric = Math.sqrt(safeW * safeH);

      const xPct = clamp(state.spotlight.xNormalized, 0, 1) * 100;
      const yPct = clamp(state.spotlight.yNormalized, 0, 1) * 100;
      const spotRadiusPx = Math.max(state.spotlight.radiusNormalized, 0.08) * minDim * 1.48;

      const spotGain = state.spotlight.isOn ? clamp(state.spotlight.intensity, 0, 1) : 0;
      const spotActive = spotGain > 0.005;
      const sonarGain = getMaxSonarRevealGain(state);
      const darkRevealGain = Math.max(spotGain, sonarGain, 0.001);

      const sonarRingMasks: string[] = [];
      const pingCount = Math.min(state.activePings.length, 3);
      for (let i = 0; i < pingCount; i++) {
        const ping = state.activePings[i];
        if (!ping) {
          continue;
        }
        const env = computePingEnvelope(ping.progress);
        if (env <= 0.01) {
          continue;
        }
        const pxPct = clamp(ping.originX, 0, 1) * 100;
        const pyPct = clamp(ping.originY, 0, 1) * 100;
        const ringRadiusPx = Math.max(ping.radiusNormalized * pingMetric, 10);
        const normalizedPeak = clamp((env * 0.78) / darkRevealGain, 0, 1);
        sonarRingMasks.push(buildSonarRingMask(pxPct, pyPct, ringRadiusPx, normalizedPeak));
      }

      const spotNormalizedPeak = spotActive ? clamp(spotGain / darkRevealGain, 0, 1) : 0;
      const strictSpotlightMask = buildSpotlightMask(xPct, yPct, spotRadiusPx, 0, spotNormalizedPeak);

      const topographyLayers: string[] = [];
      if (spotActive) {
        topographyLayers.push(strictSpotlightMask);
      }
      if (sonarRingMasks.length > 0) {
        topographyLayers.push(...sonarRingMasks);
      }
      const topographyMask =
        topographyLayers.length > 0 ? topographyLayers.join(', ') : strictSpotlightMask;

      const touchdownAmbient = smoothstep(10650, 10984, state.depthMeters) * 0.24;
      let challengerFloorMask = 'none';
      if (spotActive) {
        const baseFloorMask = buildSpotlightMask(
          xPct,
          yPct,
          spotRadiusPx * 1.12,
          touchdownAmbient,
          1,
        );
        challengerFloorMask =
          sonarRingMasks.length > 0 ? [baseFloorMask, ...sonarRingMasks].join(', ') : baseFloorMask;
      } else if (sonarRingMasks.length > 0) {
        const floorLayers: string[] = [];
        if (touchdownAmbient > 0.01) {
          const amb = touchdownAmbient.toFixed(3);
          floorLayers.push(`linear-gradient(rgba(0, 0, 0, ${amb}), rgba(0, 0, 0, ${amb}))`);
        }
        floorLayers.push(...sonarRingMasks);
        challengerFloorMask = floorLayers.join(', ');
      }

      for (const plate of DOCUMENTARY_PLATES) {
        const el = plateLayerRefs.current[plate.id];
        if (!el) {
          continue;
        }
        const opacity = opacities[plate.id];
        el.style.opacity = opacity.toFixed(3);

        if (plate.spotlightMasked) {
          const maskValue =
            plate.id === 'challengerFloor' ? challengerFloorMask : topographyMask;
          el.style.maskImage = maskValue;
          el.style.setProperty('-webkit-mask-image', maskValue);
          if (maskValue !== 'none') {
            el.style.setProperty('mask-composite', 'add');
            el.style.setProperty('-webkit-mask-composite', 'source-over');
          }
        }
      }
    },
    [],
  );

  const viewportSizeRef = useRef({ width: 1280, height: 720 });

  useEffect(() => {
    const oceanCanvas = oceanCanvasRef.current;
    const snowCanvas = snowCanvasRef.current;
    if (!oceanCanvas || !snowCanvas) {
      return;
    }

    const oceanRenderer: OceanRenderer = createOceanRenderer(oceanCanvas);
    const snowRenderer: MarineSnowRenderer = createMarineSnowRenderer(snowCanvas);

    const handleResize = (): void => {
      const rect = stageRef.current?.getBoundingClientRect();
      const viewportWidth = Math.max(Math.round(rect?.width || window.innerWidth || 1280), 1);
      const viewportHeight = Math.max(Math.round(rect?.height || window.innerHeight || 720), 1);
      viewportSizeRef.current = { width: viewportWidth, height: viewportHeight };
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      oceanRenderer.resize(viewportWidth, viewportHeight, dpr);
      snowRenderer.resize(viewportWidth, viewportHeight, dpr);
      syncDocumentaryPlates(stateRef.current, viewportWidth, viewportHeight);
    };

    handleResize();

    window.addEventListener('resize', handleResize, { passive: true });

    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && stageRef.current) {
      resizeObserver = new ResizeObserver(handleResize);
      resizeObserver.observe(stageRef.current);
    }

    // Immediate initial frame paint before first rAF tick
    const initialState = stateRef.current;
    oceanRenderer.render(initialState, 0);
    snowRenderer.updateAndRender(initialState, 0);
    syncDocumentaryPlates(
      initialState,
      viewportSizeRef.current.width,
      viewportSizeRef.current.height,
    );

    let rafId = 0;
    let lastFrameMs: number | null = null;

    const tick = (nowMs: number): void => {
      const dtSec = lastFrameMs === null ? 0 : Math.min(Math.max((nowMs - lastFrameMs) / 1000, 0), 0.1);
      lastFrameMs = nowMs;

      const currentState = stateRef.current;
      oceanRenderer.render(currentState, nowMs * 0.001);
      snowRenderer.updateAndRender(currentState, dtSec);
      syncDocumentaryPlates(
        currentState,
        viewportSizeRef.current.width,
        viewportSizeRef.current.height,
      );

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
      resizeObserver?.disconnect();
      oceanRenderer.dispose();
      snowRenderer.dispose();
    };
  }, [stateRef, syncDocumentaryPlates]);

  // Keep documentary plate layers in sync immediately when React visualState prop updates
  useEffect(() => {
    syncDocumentaryPlates(
      visualState,
      viewportSizeRef.current.width,
      viewportSizeRef.current.height,
    );
  }, [visualState, syncDocumentaryPlates]);

  return (
    <div
      ref={stageRef}
      aria-hidden="true"
      data-ocean-stage="true"
      className="fixed inset-0 z-0 pointer-events-none overflow-hidden select-none"
      style={{ backgroundColor: visualState.palette.primaryHex }}
    >
      {/* Layer 1: WebGL2 GLSL Ocean Shader (with automatic 2D Canvas fallback) */}
      <canvas
        ref={oceanCanvasRef}
        data-testid="ocean-webgl-canvas"
        className="absolute inset-0 block h-full w-full"
      />

      {/* Layer 2: Depth-blended local documentary photographic plates */}
      {DOCUMENTARY_PLATES.map((plate) => {
        if (failedPlates[plate.id]) {
          return null;
        }

        return (
          <div
            key={plate.id}
            ref={(node) => {
              plateLayerRefs.current[plate.id] = node;
            }}
            data-plate-id={plate.id}
            className="absolute inset-0 h-full w-full opacity-0"
            style={{
              mixBlendMode: plate.blendMode,
            }}
          >
            <img
              src={plate.src}
              alt=""
              aria-hidden="true"
              decoding="async"
              draggable={false}
              onError={() => handlePlateError(plate.id)}
              className="h-full w-full object-cover text-transparent"
              style={{ objectPosition: plate.objectPosition }}
            />
          </div>
        );
      })}

      {/* Layer 3: Foreground 2D Canvas rising marine snow particulates */}
      <canvas
        ref={snowCanvasRef}
        data-testid="marine-snow-canvas"
        className="absolute inset-0 block h-full w-full"
      />
    </div>
  );
}
