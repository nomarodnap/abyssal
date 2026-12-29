import React from 'react';
import { fireEvent, render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { ActiveSonarPing, OceanVisualState } from '../../src/domain/types';
import { OceanCanvasStage } from '../../src/components/OceanCanvasStage';
import { createMarineSnowRenderer } from '../../src/engine/marineSnow';
import { createOceanRenderer } from '../../src/engine/webglOcean';

function createMockVisualState(overrides: Partial<OceanVisualState> = {}): OceanVisualState {
  const defaultPing: ActiveSonarPing = {
    id: 'ping-1',
    originX: 0.45,
    originY: 0.52,
    depthMeters: 1650,
    startedAtMs: 1000,
    durationMs: 2200,
    progress: 0.35,
    radiusNormalized: 0.42,
    maxRadiusNormalized: 1.2,
  };

  return {
    depthMeters: 85,
    progress: 0.06,
    zoneId: 'sunlight',
    palette: {
      primaryHex: '#0E4D64',
      secondaryHex: '#64DFDF',
      accentHex: '#00F5D4',
      primaryRgb: [0.055, 0.302, 0.392],
      secondaryRgb: [0.392, 0.875, 0.875],
      accentRgb: [0, 0.961, 0.831],
    },
    darknessFactor: 0,
    causticIntensity: 0.92,
    marineSnowDensity: 0.85,
    spotlight: {
      xNormalized: 0.5,
      yNormalized: 0.5,
      isOn: false,
      manualOverride: null,
      autoEngaged: false,
      intensity: 0,
      radiusNormalized: 0.28,
      isTouchSweepMode: false,
    },
    activePings: [defaultPing],
    scrollVelocity: 0,
    reducedMotion: false,
    ...overrides,
  };
}

interface Mock2DRecorder {
  ctx: CanvasRenderingContext2D;
  fillStyles: string[];
  strokeStyles: string[];
  arcCalls: Array<{ x: number; y: number; r: number }>;
  translateCalls: Array<{ x: number; y: number }>;
  clearRectCalls: number;
  fillRectCalls: number;
  setTransformCalls: number;
}

function createMock2DContext(): Mock2DRecorder {
  const fillStyles: string[] = [];
  const strokeStyles: string[] = [];
  const arcCalls: Array<{ x: number; y: number; r: number }> = [];
  const translateCalls: Array<{ x: number; y: number }> = [];

  const recorder: Omit<Mock2DRecorder, 'ctx'> = {
    fillStyles,
    strokeStyles,
    arcCalls,
    translateCalls,
    clearRectCalls: 0,
    fillRectCalls: 0,
    setTransformCalls: 0,
  };

  let currentFill: string | CanvasGradient | CanvasPattern = '';
  let currentStroke: string | CanvasGradient | CanvasPattern = '';

  const gradientStub = {
    addColorStop: vi.fn(),
  } as unknown as CanvasGradient;

  const ctxMock = {
    get fillStyle() {
      return currentFill;
    },
    set fillStyle(val: string | CanvasGradient | CanvasPattern) {
      currentFill = val;
      if (typeof val === 'string') {
        fillStyles.push(val);
      }
    },
    get strokeStyle() {
      return currentStroke;
    },
    set strokeStyle(val: string | CanvasGradient | CanvasPattern) {
      currentStroke = val;
      if (typeof val === 'string') {
        strokeStyles.push(val);
      }
    },
    lineWidth: 1,
    globalCompositeOperation: 'source-over',
    setTransform: vi.fn(() => {
      recorder.setTransformCalls += 1;
    }),
    clearRect: vi.fn(() => {
      recorder.clearRectCalls += 1;
    }),
    fillRect: vi.fn(() => {
      recorder.fillRectCalls += 1;
    }),
    createLinearGradient: vi.fn(() => gradientStub),
    createRadialGradient: vi.fn(() => gradientStub),
    beginPath: vi.fn(),
    arc: vi.fn((x: number, y: number, r: number) => {
      arcCalls.push({ x, y, r });
    }),
    ellipse: vi.fn(),
    fill: vi.fn(),
    stroke: vi.fn(),
    save: vi.fn(),
    restore: vi.fn(),
    translate: vi.fn((x: number, y: number) => {
      translateCalls.push({ x, y });
    }),
    rotate: vi.fn(),
  } as unknown as CanvasRenderingContext2D;

  return {
    ctx: ctxMock,
    get fillStyles() {
      return recorder.fillStyles;
    },
    get strokeStyles() {
      return recorder.strokeStyles;
    },
    get arcCalls() {
      return recorder.arcCalls;
    },
    get translateCalls() {
      return recorder.translateCalls;
    },
    get clearRectCalls() {
      return recorder.clearRectCalls;
    },
    get fillRectCalls() {
      return recorder.fillRectCalls;
    },
    get setTransformCalls() {
      return recorder.setTransformCalls;
    },
  };
}

function createFakeWebGL2Context(options: { failCompile?: boolean } = {}) {
  const { failCompile = false } = options;
  const uniforms = new Map<string, WebGLUniformLocation>();
  const gl = {
    VERTEX_SHADER: 0x8b31,
    FRAGMENT_SHADER: 0x8b30,
    COMPILE_STATUS: 0x8b81,
    LINK_STATUS: 0x8b82,
    TRIANGLES: 0x0004,
    createShader: vi.fn((type: number) => ({ type }) as unknown as WebGLShader),
    shaderSource: vi.fn(),
    compileShader: vi.fn(),
    getShaderParameter: vi.fn(() => !failCompile),
    deleteShader: vi.fn(),
    createProgram: vi.fn(() => ({ id: 'prog' }) as unknown as WebGLProgram),
    attachShader: vi.fn(),
    linkProgram: vi.fn(),
    getProgramParameter: vi.fn(() => true),
    deleteProgram: vi.fn(),
    createVertexArray: vi.fn(() => ({ id: 'vao' }) as unknown as WebGLVertexArrayObject),
    bindVertexArray: vi.fn(),
    deleteVertexArray: vi.fn(),
    getUniformLocation: vi.fn((_program: WebGLProgram, name: string) => {
      const loc = { name } as unknown as WebGLUniformLocation;
      uniforms.set(name, loc);
      return loc;
    }),
    viewport: vi.fn(),
    useProgram: vi.fn(),
    uniform1f: vi.fn(),
    uniform2f: vi.fn(),
    uniform3f: vi.fn(),
    uniform1fv: vi.fn(),
    uniform2fv: vi.fn(),
    drawArrays: vi.fn(),
  };

  return { gl: gl as unknown as WebGL2RenderingContext, spies: gl, uniforms };
}

describe('createOceanRenderer', () => {
  it('gracefully falls back in jsdom when WebGL2 is unavailable without throwing', () => {
    const canvas = document.createElement('canvas');
    const renderer = createOceanRenderer(canvas);

    expect(renderer.isWebGL2()).toBe(false);

    const state = createMockVisualState();
    expect(() => renderer.resize(1280, 720, 2)).not.toThrow();
    expect(canvas.width).toBe(2560);
    expect(canvas.height).toBe(1440);

    // DPR is clamped to <= 2
    renderer.resize(800, 600, 4);
    expect(canvas.width).toBe(1600);
    expect(canvas.height).toBe(1200);

    expect(() => renderer.render(state, 1.25)).not.toThrow();
    expect(() => renderer.dispose()).not.toThrow();

    // Post-dispose calls remain safe no-ops
    expect(() => renderer.resize(500, 500, 1)).not.toThrow();
    expect(() => renderer.render(state, 2.5)).not.toThrow();
  });

  it('renders pelagic gradient, tungsten spotlight, and electric cyan sonar rings on 2D fallback', () => {
    const canvas = document.createElement('canvas');
    const mock2d = createMock2DContext();

    vi.spyOn(canvas, 'getContext').mockImplementation((contextId: string) => {
      if (contextId === 'webgl2') return null;
      if (contextId === '2d') return mock2d.ctx;
      return null;
    });

    const renderer = createOceanRenderer(canvas);
    expect(renderer.isWebGL2()).toBe(false);

    const deepState = createMockVisualState({
      depthMeters: 2350,
      zoneId: 'midnight',
      darknessFactor: 1,
      causticIntensity: 0,
      spotlight: {
        xNormalized: 0.6,
        yNormalized: 0.4,
        isOn: true,
        manualOverride: null,
        autoEngaged: true,
        intensity: 1,
        radiusNormalized: 0.3,
        isTouchSweepMode: false,
      },
    });

    renderer.resize(1000, 600, 1.5);
    renderer.render(deepState, 0.5);
    renderer.render({ ...deepState, reducedMotion: true }, 1.0);

    expect(mock2d.fillRectCalls).toBeGreaterThanOrEqual(4);
    // Electric cyan (#00F5D4 => rgb(0, 245, 212)) Active Sonar Ping rings drawn
    expect(mock2d.strokeStyles.some((s) => s.includes('0, 245, 212'))).toBe(true);
    expect(mock2d.arcCalls.length).toBeGreaterThanOrEqual(2);

    renderer.dispose();
    const fillsAfterDispose = mock2d.fillRectCalls;
    renderer.render(deepState, 2.0);
    expect(mock2d.fillRectCalls).toBe(fillsAfterDispose);
  });

  it('falls back cleanly to 2D Canvas when WebGL2 shader compilation fails', () => {
    const canvas = document.createElement('canvas');
    const { gl, spies } = createFakeWebGL2Context({ failCompile: true });
    const mock2d = createMock2DContext();

    vi.spyOn(canvas, 'getContext').mockImplementation((contextId: string) => {
      if (contextId === 'webgl2') return gl;
      if (contextId === '2d') return mock2d.ctx;
      return null;
    });

    const renderer = createOceanRenderer(canvas);
    expect(renderer.isWebGL2()).toBe(false);
    expect(spies.deleteShader).toHaveBeenCalled();

    renderer.resize(640, 480, 1);
    renderer.render(createMockVisualState(), 0.2);
    expect(mock2d.fillRectCalls).toBeGreaterThan(0);

    renderer.dispose();
  });

  it('uses WebGL2 fullscreen triangle pipeline and uploads uniforms when WebGL2 is available', () => {
    const canvas = document.createElement('canvas');
    const { gl, spies, uniforms } = createFakeWebGL2Context();

    vi.spyOn(canvas, 'getContext').mockImplementation((contextId: string) => {
      if (contextId === 'webgl2') return gl;
      return null;
    });

    const renderer = createOceanRenderer(canvas);
    expect(renderer.isWebGL2()).toBe(true);

    renderer.resize(1440, 900, 2);
    renderer.render(
      createMockVisualState({
        depthMeters: 4450,
        zoneId: 'abyssal',
        darknessFactor: 1,
        causticIntensity: 0,
        spotlight: {
          xNormalized: 0.35,
          yNormalized: 0.65,
          isOn: true,
          manualOverride: null,
          autoEngaged: true,
          intensity: 0.95,
          radiusNormalized: 0.28,
          isTouchSweepMode: false,
        },
      }),
      3.2,
    );

    expect(spies.useProgram).toHaveBeenCalled();
    expect(spies.uniform2f).toHaveBeenCalledWith(uniforms.get('uSpotlightPos'), 0.35, 0.65);
    expect(spies.uniform1f).toHaveBeenCalledWith(uniforms.get('uSpotlightIntensity'), 0.95);
    expect(spies.uniform2fv).toHaveBeenCalledWith(
      uniforms.get('uPingOrigins'),
      expect.any(Float32Array),
    );
    expect(spies.uniform1fv).toHaveBeenCalledWith(
      uniforms.get('uPingRadii'),
      expect.any(Float32Array),
    );
    expect(spies.uniform1fv).toHaveBeenCalledWith(
      uniforms.get('uPingProgress'),
      expect.any(Float32Array),
    );
    expect(spies.drawArrays).toHaveBeenCalledWith(spies.TRIANGLES, 0, 3);

    renderer.dispose();
    expect(renderer.isWebGL2()).toBe(false);
    expect(spies.deleteVertexArray).toHaveBeenCalled();
    expect(spies.deleteProgram).toHaveBeenCalled();
    expect(spies.deleteShader).toHaveBeenCalledTimes(2);
  });
});

describe('createMarineSnowRenderer', () => {
  it('handles missing 2D context gracefully in bare jsdom', () => {
    const canvas = document.createElement('canvas');
    const renderer = createMarineSnowRenderer(canvas);

    const state = createMockVisualState();
    expect(() => renderer.resize(1024, 768, 2)).not.toThrow();
    expect(canvas.width).toBe(2048);
    expect(canvas.height).toBe(1536);

    expect(() => renderer.updateAndRender(state, 0.016)).not.toThrow();
    expect(() => renderer.updateAndRender({ ...state, reducedMotion: true }, 0.016)).not.toThrow();
    expect(() => renderer.dispose()).not.toThrow();
    expect(() => renderer.updateAndRender(state, 0.016)).not.toThrow();
  });

  it('animates rising parallax particulates under normal motion and catches tungsten spotlight illumination', () => {
    const canvas = document.createElement('canvas');
    const mock2d = createMock2DContext();
    vi.spyOn(canvas, 'getContext').mockReturnValue(mock2d.ctx);

    const renderer = createMarineSnowRenderer(canvas);
    renderer.resize(1000, 800, 1);

    const divingState = createMockVisualState({
      depthMeters: 1800,
      zoneId: 'midnight',
      darknessFactor: 1,
      causticIntensity: 0,
      marineSnowDensity: 0.7,
      scrollVelocity: 1200,
      spotlight: {
        xNormalized: 0.5,
        yNormalized: 0.5,
        isOn: true,
        manualOverride: null,
        autoEngaged: true,
        intensity: 1,
        radiusNormalized: 0.35,
        isTouchSweepMode: false,
      },
      reducedMotion: false,
    });

    renderer.updateAndRender(divingState, 0.05);
    const frame1Arcs = [...mock2d.arcCalls];
    expect(frame1Arcs.length).toBeGreaterThan(20);

    // Warm tungsten (#FFE5B4 => rgb(255, 229, 180)) illuminated motes inside Spotlight cone
    const hasWarmTungstenMote = mock2d.fillStyles.some((style) => {
      const match = /rgba\((\d+),\s*(\d+),\s*(\d+),/.exec(style);
      if (!match) return false;
      const r = Number(match[1]);
      const g = Number(match[2]);
      const b = Number(match[3]);
      return r >= 220 && g >= 200 && b <= 200;
    });
    expect(hasWarmTungstenMote).toBe(true);

    mock2d.arcCalls.length = 0;
    renderer.updateAndRender(divingState, 0.05);
    const frame2Arcs = [...mock2d.arcCalls];
    expect(frame2Arcs.length).toBeGreaterThan(20);

    // Compare rising displacement in fully illuminated Sunlight water where every active particle stays visible
    const sunlitDivingState = createMockVisualState({
      depthMeters: 40,
      zoneId: 'sunlight',
      darknessFactor: 0,
      marineSnowDensity: 0.9,
      scrollVelocity: 1400,
      reducedMotion: false,
    });
    mock2d.arcCalls.length = 0;
    renderer.updateAndRender(sunlitDivingState, 0.05);
    const sunlitFrame1 = [...mock2d.arcCalls];

    mock2d.arcCalls.length = 0;
    renderer.updateAndRender(sunlitDivingState, 0.05);
    const sunlitFrame2 = [...mock2d.arcCalls];

    expect(sunlitFrame2.length).toBe(sunlitFrame1.length);

    // Particles should rise upward (y decreases, accounting for top wrap-around) during downward Dive
    const roseUpwardCount = sunlitFrame1.filter((pt, idx) => {
      const next = sunlitFrame2[idx];
      if (!next) return false;
      const dy = next.y - pt.y;
      return dy < -0.5 || dy > 600;
    }).length;
    expect(roseUpwardCount).toBeGreaterThan(sunlitFrame1.length * 0.9);

    renderer.dispose();
    const clearsAfterDispose = mock2d.clearRectCalls;
    renderer.updateAndRender(divingState, 0.05);
    expect(mock2d.clearRectCalls).toBe(clearsAfterDispose);
  });

  it('keeps marine snow calm and stationary when reducedMotion is true', () => {
    const canvas = document.createElement('canvas');
    const mock2d = createMock2DContext();
    vi.spyOn(canvas, 'getContext').mockReturnValue(mock2d.ctx);

    const renderer = createMarineSnowRenderer(canvas);
    renderer.resize(1000, 800, 1);

    const reducedState = createMockVisualState({
      scrollVelocity: 1800,
      reducedMotion: true,
    });

    renderer.updateAndRender(reducedState, 0.05);
    const frame1Arcs = [...mock2d.arcCalls];
    expect(frame1Arcs.length).toBeGreaterThan(20);

    mock2d.arcCalls.length = 0;
    renderer.updateAndRender(reducedState, 0.05);
    const frame2Arcs = [...mock2d.arcCalls];

    expect(frame2Arcs.length).toBe(frame1Arcs.length);
    for (let i = 0; i < frame1Arcs.length; i++) {
      expect(frame2Arcs[i]?.x).toBeCloseTo(frame1Arcs[i]?.x ?? 0, 5);
      expect(frame2Arcs[i]?.y).toBeCloseTo(frame1Arcs[i]?.y ?? 0, 5);
    }

    renderer.dispose();
  });
});

describe('OceanCanvasStage', () => {
  it('renders decorative non-interactive stage canvases and removes plates cleanly on image error', () => {
    const visualState = createMockVisualState({
      depthMeters: 2200,
      zoneId: 'midnight',
      darknessFactor: 1,
      causticIntensity: 0,
      spotlight: {
        xNormalized: 0.45,
        yNormalized: 0.55,
        isOn: true,
        manualOverride: null,
        autoEngaged: true,
        intensity: 1,
        radiusNormalized: 0.3,
        isTouchSweepMode: false,
      },
    });
    const stateRef = { current: visualState };

    const { container, getByTestId } = render(
      React.createElement(OceanCanvasStage, { stateRef, visualState }),
    );

    const stage = container.querySelector('[data-ocean-stage="true"]');
    expect(stage).not.toBeNull();
    expect(stage?.getAttribute('aria-hidden')).toBe('true');
    expect(stage?.className).toContain('pointer-events-none');

    expect(getByTestId('ocean-webgl-canvas')).toBeInTheDocument();
    expect(getByTestId('marine-snow-canvas')).toBeInTheDocument();

    // Trench wall plate should be visible inside Spotlight at 2200m and masked by radial cone
    const trenchPlate = container.querySelector('[data-plate-id="trenchWall"]') as HTMLElement;
    expect(trenchPlate).not.toBeNull();
    expect(Number(trenchPlate.style.opacity)).toBeGreaterThan(0.5);
    expect(trenchPlate.style.maskImage).toContain('radial-gradient');

    // Triggering onError on an asset image removes the broken plate cleanly
    const trenchImg = trenchPlate.querySelector('img');
    expect(trenchImg).not.toBeNull();
    if (trenchImg) {
      fireEvent.error(trenchImg);
    }
    expect(container.querySelector('[data-plate-id="trenchWall"]')).toBeNull();
  });

  it('blends documentary plates by Depth and hides dark-zone rock walls/vents when Spotlight is off', () => {
    const surfaceState = createMockVisualState({
      depthMeters: 40,
      zoneId: 'sunlight',
      darknessFactor: 0,
      causticIntensity: 0.95,
    });
    const stateRef = { current: surfaceState };
    const { container, rerender } = render(
      React.createElement(OceanCanvasStage, { stateRef, visualState: surfaceState }),
    );

    const sunbeams = container.querySelector('[data-plate-id="sunbeams"]') as HTMLElement;
    const trench = container.querySelector('[data-plate-id="trenchWall"]') as HTMLElement;
    const vent = container.querySelector('[data-plate-id="hydrothermalVent"]') as HTMLElement;
    const floor = container.querySelector('[data-plate-id="challengerFloor"]') as HTMLElement;

    expect(sunbeams.className).toContain('opacity-0');
    expect(trench.className).toContain('opacity-0');
    expect(vent.className).toContain('opacity-0');
    expect(floor.className).toContain('opacity-0');

    expect(Number(sunbeams.style.opacity)).toBeGreaterThan(0.35);
    expect(Number(sunbeams.style.opacity)).toBeLessThanOrEqual(0.46);
    expect(Number(trench.style.opacity)).toBe(0);
    expect(Number(vent.style.opacity)).toBe(0);
    expect(Number(floor.style.opacity)).toBe(0);

    // Abyssal hydrothermal vent depth (5650m) with Spotlight OFF & no Active Sonar Ping -> shrouded in darkness
    const darkAbyssalOff = createMockVisualState({
      depthMeters: 5650,
      zoneId: 'abyssal',
      darknessFactor: 1,
      causticIntensity: 0,
      activePings: [],
      spotlight: {
        xNormalized: 0.5,
        yNormalized: 0.5,
        isOn: false,
        manualOverride: false,
        autoEngaged: true,
        intensity: 0,
        radiusNormalized: 0.3,
        isTouchSweepMode: false,
      },
    });
    stateRef.current = darkAbyssalOff;
    rerender(React.createElement(OceanCanvasStage, { stateRef, visualState: darkAbyssalOff }));
    expect(Number(sunbeams.style.opacity)).toBe(0);
    expect(Number(trench.style.opacity)).toBe(0);
    expect(Number(vent.style.opacity)).toBe(0);

    // Abyssal hydrothermal vent depth (5650m) with Spotlight ON -> revealed inside radial beam
    const darkAbyssalOn = {
      ...darkAbyssalOff,
      spotlight: { ...darkAbyssalOff.spotlight, isOn: true, intensity: 1 },
    };
    stateRef.current = darkAbyssalOn;
    rerender(React.createElement(OceanCanvasStage, { stateRef, visualState: darkAbyssalOn }));
    expect(Number(vent.style.opacity)).toBeGreaterThan(0.5);
    expect(vent.style.maskImage).toContain('radial-gradient');

    // Challenger Deep Touchdown (10990m) with Spotlight OFF & no ping -> subtle ambient floor without ghost spotlight mask
    const touchdownOffState = createMockVisualState({
      depthMeters: 10990,
      zoneId: 'hadal',
      darknessFactor: 1,
      causticIntensity: 0,
      activePings: [],
      spotlight: {
        xNormalized: 0.25,
        yNormalized: 0.3,
        isOn: false,
        manualOverride: false,
        autoEngaged: true,
        intensity: 0,
        radiusNormalized: 0.32,
        isTouchSweepMode: false,
      },
    });
    stateRef.current = touchdownOffState;
    rerender(React.createElement(OceanCanvasStage, { stateRef, visualState: touchdownOffState }));
    expect(Number(floor.style.opacity)).toBeGreaterThan(0);
    expect(Number(floor.style.opacity)).toBeLessThan(0.35);
    expect(floor.style.maskImage).toBe('none');

    // Challenger Deep Touchdown (10990m) with Spotlight ON -> floor plate illuminates under radial cone
    const touchdownOnState = {
      ...touchdownOffState,
      spotlight: { ...touchdownOffState.spotlight, isOn: true, manualOverride: null, intensity: 1 },
    };
    stateRef.current = touchdownOnState;
    rerender(React.createElement(OceanCanvasStage, { stateRef, visualState: touchdownOnState }));
    expect(Number(floor.style.opacity)).toBeGreaterThan(0.5);
    expect(floor.style.maskImage).toContain('radial-gradient');
  });

  it('reveals hidden trenchWall and hydrothermalVent contours along an Active Sonar Ping wavefront when Spotlight is OFF', () => {
    const midnightOffNoPing = createMockVisualState({
      depthMeters: 2400,
      zoneId: 'midnight',
      darknessFactor: 1,
      causticIntensity: 0,
      activePings: [],
      spotlight: {
        xNormalized: 0.1,
        yNormalized: 0.1,
        isOn: false,
        manualOverride: false,
        autoEngaged: true,
        intensity: 0,
        radiusNormalized: 0.3,
        isTouchSweepMode: false,
      },
    });
    const stateRef = { current: midnightOffNoPing };
    const { container, rerender } = render(
      React.createElement(OceanCanvasStage, { stateRef, visualState: midnightOffNoPing }),
    );

    const trench = container.querySelector('[data-plate-id="trenchWall"]') as HTMLElement;
    const vent = container.querySelector('[data-plate-id="hydrothermalVent"]') as HTMLElement;

    expect(Number(trench.style.opacity)).toBe(0);
    expect(Number(vent.style.opacity)).toBe(0);

    // Firing an Active Sonar Ping at (0.72, 0.64) reveals trenchWall along the expanding wavefront ring
    const sonarPing: ActiveSonarPing = {
      id: 'sonar-reveal-1',
      originX: 0.72,
      originY: 0.64,
      depthMeters: 2400,
      startedAtMs: 500,
      durationMs: 2200,
      progress: 0.32,
      radiusNormalized: 0.38,
      maxRadiusNormalized: 1.2,
    };
    const midnightOffWithPing = { ...midnightOffNoPing, activePings: [sonarPing] };
    stateRef.current = midnightOffWithPing;
    rerender(
      React.createElement(OceanCanvasStage, { stateRef, visualState: midnightOffWithPing }),
    );

    expect(Number(trench.style.opacity)).toBeGreaterThan(0.4);
    expect(trench.style.maskImage).toContain('radial-gradient');
    expect(trench.style.maskImage).toContain('72.00% 64.00%');
    // Must not contain a ghost Spotlight circle centered at cursor (10%, 10%)
    expect(trench.style.maskImage).not.toContain('10.00% 10.00%');

    // Same sonar wavefront reveals Abyssal hydrothermal vent contours at 5650m with Spotlight OFF
    const abyssalOffWithPing = {
      ...midnightOffWithPing,
      depthMeters: 5650,
      zoneId: 'abyssal' as const,
    };
    stateRef.current = abyssalOffWithPing;
    rerender(
      React.createElement(OceanCanvasStage, { stateRef, visualState: abyssalOffWithPing }),
    );
    expect(Number(vent.style.opacity)).toBeGreaterThan(0.4);
    expect(vent.style.maskImage).toContain('72.00% 64.00%');

    // Once the ping completes (progress >= 1), topography returns cleanly to darkness
    const expiredPing: ActiveSonarPing = { ...sonarPing, progress: 1 };
    const abyssalPingExpired = { ...abyssalOffWithPing, activePings: [expiredPing] };
    stateRef.current = abyssalPingExpired;
    rerender(
      React.createElement(OceanCanvasStage, { stateRef, visualState: abyssalPingExpired }),
    );
    expect(Number(trench.style.opacity)).toBe(0);
    expect(Number(vent.style.opacity)).toBe(0);
  });
});
