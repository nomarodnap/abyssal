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

/** Computes smooth depth-band opacity envelopes for each documentary plate */
function computePlateOpacities(state: OceanVisualState): Record<DocumentaryPlateId, number> {
  const d = state.depthMeters;
  const spotGain = state.spotlight.isOn ? clamp(state.spotlight.intensity, 0, 1) : 0;

  // 0m - 450m: Surface sunbeams plate fading through shallow Twilight
  const sunbeams =
    d <= 450
      ? (1 - smoothstep(140, 450, d)) * clamp(0.35 + state.causticIntensity * 0.45, 0, 0.68)
      : 0;

  // 900m - 6500m: Trench rock wall topography revealed strictly inside active tungsten Spotlight
  const trenchEnvelope =
    d >= 900 && d <= 6500
      ? smoothstep(900, 1350, d) * (1 - smoothstep(5750, 6500, d))
      : 0;
  const trenchWall = trenchEnvelope * spotGain * 0.82;

  // 4800m - 6400m: Abyssal Black Smoker hydrothermal vent revealed inside active Spotlight
  const ventEnvelope =
    d >= 4800 && d <= 6400
      ? smoothstep(4800, 5250, d) * (1 - smoothstep(5950, 6400, d))
      : 0;
  const hydrothermalVent = ventEnvelope * spotGain * 0.88;

  // 9600m - 11000m: Challenger Deep floor emerging in the Hadal zone (full beam + faint Touchdown floor silhouette)
  const floorEnvelope = d >= 9600 ? smoothstep(9600, 10450, d) : 0;
  const touchdownAmbient = smoothstep(10650, 10984, d) * 0.22;
  const challengerFloor = floorEnvelope * clamp(touchdownAmbient + spotGain * 0.84, 0, 0.92);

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
): string {
  const outer = clamp(ambientFloorAlpha, 0, 0.35).toFixed(3);
  const r = Math.max(Math.round(radiusPx), 96);
  return `radial-gradient(circle ${r}px at ${xPercent.toFixed(2)}% ${yPercent.toFixed(2)}%, rgba(0, 0, 0, 1) 0%, rgba(0, 0, 0, 0.84) 40%, rgba(0, 0, 0, 0.28) 72%, rgba(0, 0, 0, ${outer}) 100%)`;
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

  // Synchronize live 60fps documentary plate opacities & Spotlight radial masks directly to DOM
  const syncDocumentaryPlates = useCallback(
    (state: OceanVisualState, viewportWidth: number, viewportHeight: number) => {
      const opacities = computePlateOpacities(state);
      const minDim = Math.min(Math.max(viewportWidth, 320), Math.max(viewportHeight, 320));
      const xPct = clamp(state.spotlight.xNormalized, 0, 1) * 100;
      const yPct = clamp(state.spotlight.yNormalized, 0, 1) * 100;
      const spotRadiusPx = Math.max(state.spotlight.radiusNormalized, 0.08) * minDim * 1.48;

      const spotActive = state.spotlight.isOn && state.spotlight.intensity > 0.005;
      const strictSpotlightMask = buildSpotlightMask(xPct, yPct, spotRadiusPx, 0);
      const touchdownAmbient = smoothstep(10650, 10984, state.depthMeters) * 0.24;
      const challengerFloorMask = spotActive
        ? buildSpotlightMask(xPct, yPct, spotRadiusPx * 1.12, touchdownAmbient)
        : 'none';

      for (const plate of DOCUMENTARY_PLATES) {
        const el = plateLayerRefs.current[plate.id];
        if (!el) {
          continue;
        }
        const opacity = opacities[plate.id];
        el.style.opacity = opacity.toFixed(3);

        if (plate.spotlightMasked) {
          const maskValue =
            plate.id === 'challengerFloor' ? challengerFloorMask : strictSpotlightMask;
          el.style.maskImage = maskValue;
          el.style.setProperty('-webkit-mask-image', maskValue);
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
