import type { OceanVisualState } from '../domain/types';

export interface MarineSnowRenderer {
  updateAndRender(state: OceanVisualState, dtSec: number): void;
  resize(width: number, height: number, dpr: number): void;
  dispose(): void;
}

interface MarineSnowParticle {
  x: number;
  y: number;
  /** Depth parallax plane in [0.22, 1.0]; larger = closer foreground mote */
  z: number;
  baseRadius: number;
  baseAlpha: number;
  /** Density activation threshold in [0, 1] for smooth depth-based sparsity */
  densityThreshold: number;
  driftPhase: number;
  driftFreq: number;
  driftAmp: number;
  /** 0 = micro-speck, 1 = elongated organic floccule, 2 = soft foreground bokeh */
  shapeKind: 0 | 1 | 2;
  tiltAngle: number;
}

const PARTICLE_POOL_SIZE = 165;
const MAX_DPR = 2;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function wrapUnit(value: number): number {
  const wrapped = value % 1;
  return wrapped < 0 ? wrapped + 1 : wrapped;
}

/** Deterministic PRNG (Mulberry32) so initial particulate distribution is balanced and repeatable */
function createSeededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createParticlePool(count: number): MarineSnowParticle[] {
  const rand = createSeededRandom(0xab755a1);
  const particles: MarineSnowParticle[] = [];

  for (let i = 0; i < count; i++) {
    const z = 0.22 + Math.pow(rand(), 1.35) * 0.78;
    const kindRoll = rand();
    const shapeKind: 0 | 1 | 2 = kindRoll < 0.62 ? 0 : kindRoll < 0.88 ? 1 : 2;

    particles.push({
      x: rand(),
      y: rand(),
      z,
      baseRadius: shapeKind === 2 ? 1.5 + z * 1.65 : 0.55 + z * 1.25,
      baseAlpha: 0.22 + z * 0.52,
      densityThreshold: i / count,
      driftPhase: rand() * Math.PI * 2,
      driftFreq: 0.35 + rand() * 0.55,
      driftAmp: (0.004 + rand() * 0.011) * (0.4 + z * 0.6),
      shapeKind,
      tiltAngle: rand() * Math.PI,
    });
  }

  return particles;
}

function getSafe2DContext(canvas: HTMLCanvasElement): CanvasRenderingContext2D | null {
  try {
    return canvas.getContext('2d');
  } catch {
    return null;
  }
}

export function createMarineSnowRenderer(canvas: HTMLCanvasElement): MarineSnowRenderer {
  let disposed = false;
  let logicalWidth = Math.max(canvas.clientWidth || canvas.width || 300, 1);
  let logicalHeight = Math.max(canvas.clientHeight || canvas.height || 150, 1);
  let currentDpr = 1;

  let ctx: CanvasRenderingContext2D | null = getSafe2DContext(canvas);
  const particles = createParticlePool(PARTICLE_POOL_SIZE);

  let elapsedSec = 0;
  let smoothedScrollVel = 0;

  const resize = (width: number, height: number, dpr: number): void => {
    if (disposed) {
      return;
    }
    logicalWidth = Math.max(Math.round(width), 1);
    logicalHeight = Math.max(Math.round(height), 1);
    currentDpr = clamp(Number.isFinite(dpr) ? dpr : 1, 1, MAX_DPR);

    const pixelWidth = Math.max(Math.round(logicalWidth * currentDpr), 1);
    const pixelHeight = Math.max(Math.round(logicalHeight * currentDpr), 1);

    if (canvas.width !== pixelWidth) {
      canvas.width = pixelWidth;
    }
    if (canvas.height !== pixelHeight) {
      canvas.height = pixelHeight;
    }

    if (ctx && typeof ctx.setTransform === 'function') {
      ctx.setTransform(currentDpr, 0, 0, currentDpr, 0, 0);
    }
  };

  const updateAndRender = (state: OceanVisualState, dtSec: number): void => {
    if (disposed) {
      return;
    }

    const safeDt = clamp(Number.isFinite(dtSec) ? dtSec : 0, 0, 0.1);
    const reduced = state.reducedMotion;

    if (!reduced) {
      elapsedSec += safeDt;
      const targetVel = clamp(
        Number.isFinite(state.scrollVelocity) ? state.scrollVelocity : 0,
        -4500,
        4500,
      );
      const smoothing = 1 - Math.exp(-safeDt * 8.5);
      smoothedScrollVel += (targetVel - smoothedScrollVel) * smoothing;
    } else {
      smoothedScrollVel = 0;
    }

    const normalizedScrollSpeed = reduced
      ? 0
      : Math.tanh((smoothedScrollVel / Math.max(logicalHeight, 420)) * 0.5) * 1.15;

    // Gentle upward ambient drift + stronger upward rise when descending (scrollVelocity > 0)
    const ambientRiseRate = reduced ? 0 : 0.015;

    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      if (!p) {
        continue;
      }
      if (!reduced) {
        const parallax = 0.28 + p.z * 0.92;
        p.y = wrapUnit(p.y - (ambientRiseRate + normalizedScrollSpeed) * parallax * safeDt);
        const lateralDelta =
          Math.cos(elapsedSec * p.driftFreq + p.driftPhase) * p.driftAmp * safeDt;
        p.x = wrapUnit(p.x + lateralDelta);
      }
    }

    if (!ctx) {
      return;
    }

    if (typeof ctx.setTransform === 'function') {
      ctx.setTransform(currentDpr, 0, 0, currentDpr, 0, 0);
    }
    ctx.clearRect(0, 0, logicalWidth, logicalHeight);

    const darkness = clamp(state.darknessFactor, 0, 1);
    const depthRatio = clamp(state.depthMeters / 11000, 0, 1);

    // Combine explicit marineSnowDensity with graceful abyssal silt minimum
    const targetDensity = clamp(
      Math.max(state.marineSnowDensity, lerp(0.85, 0.28, depthRatio)),
      0.16,
      1.0,
    );

    // Base water-column particulate color: sunlit turquoise specks -> twilight silver -> sparse abyssal silt
    const shallowBlend = 1 - clamp(state.depthMeters / 900, 0, 1);
    const baseR = lerp(136, Math.round(lerp(168, state.palette.secondaryRgb[0] * 255, 0.55)), shallowBlend);
    const baseG = lerp(152, Math.round(lerp(236, state.palette.secondaryRgb[1] * 255, 0.55)), shallowBlend);
    const baseB = lerp(164, Math.round(lerp(240, state.palette.secondaryRgb[2] * 255, 0.55)), shallowBlend);

    // Spotlight parameters synchronized with WebGL2 ocean shader (minDim radial metric)
    const minDim = Math.min(logicalWidth, logicalHeight);
    const spotActive = state.spotlight.isOn && state.spotlight.intensity > 0.005;
    const spotIntensity = spotActive ? clamp(state.spotlight.intensity, 0, 1) : 0;
    const spotX = state.spotlight.xNormalized * logicalWidth;
    const spotY = state.spotlight.yNormalized * logicalHeight;
    const spotRadiusPx = Math.max(state.spotlight.radiusNormalized, 0.08) * minDim;
    const spotInvRadius = 1 / Math.max(spotRadiusPx, 1);

    // Active sonar ping metric synchronized with WebGL2 ocean shader
    const pingMetric = Math.sqrt(logicalWidth * logicalHeight);
    const pingCount = Math.min(state.activePings.length, 3);

    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      if (!p) {
        continue;
      }

      // Smooth fade at density threshold so particles never pop abruptly while diving
      const densityAlpha = clamp((targetDensity - p.densityThreshold) * 6.5, 0, 1);
      if (densityAlpha <= 0.01) {
        continue;
      }

      const px = p.x * logicalWidth;
      const py = p.y * logicalHeight;

      // Spotlight tungsten (#FFE5B4 => 255, 229, 180) luminance catch
      let tungstenFactor = 0;
      if (spotActive) {
        const dx = px - spotX;
        const dy = py - spotY;
        const nd = Math.hypot(dx, dy) * spotInvRadius;
        if (nd < 1.65) {
          const cone = Math.exp(-nd * nd * 1.95);
          const edge = 1 - clamp((nd - 0.9) / 0.75, 0, 1);
          tungstenFactor = cone * edge * spotIntensity;
        }
      }

      // Subtle electric cyan (#00F5D4) shimmer along active sonar wavefronts
      let sonarBoost = 0;
      for (let k = 0; k < pingCount; k++) {
        const ping = state.activePings[k];
        if (!ping || ping.progress <= 0 || ping.progress >= 1) {
          continue;
        }
        const pdx = px - ping.originX * logicalWidth;
        const pdy = py - ping.originY * logicalHeight;
        const pDist = Math.hypot(pdx, pdy);
        const ringRadius = ping.radiusNormalized * pingMetric;
        const band = Math.abs(pDist - ringRadius);
        if (band < 28) {
          const env = (1 - ping.progress) * (1 - band / 28);
          sonarBoost = Math.max(sonarBoost, env * 0.85);
        }
      }

      // Outside Spotlight in dark zones, particles attenuate to faint abyssal silt
      const ambientVisibility = lerp(0.76, 0.11, darkness);
      const effectiveAlpha = clamp(
        p.baseAlpha *
          densityAlpha *
          (ambientVisibility + tungstenFactor * 0.92 + sonarBoost * 0.65),
        0,
        0.95,
      );

      if (effectiveAlpha < 0.015) {
        continue;
      }

      let r = lerp(baseR, 255, clamp(tungstenFactor * 1.15, 0, 1));
      let g = lerp(baseG, 229, clamp(tungstenFactor * 1.15, 0, 1));
      let b = lerp(baseB, 180, clamp(tungstenFactor * 1.15, 0, 1));

      if (sonarBoost > 0.02) {
        const cyanMix = clamp(sonarBoost * 0.85, 0, 1);
        r = lerp(r, 0, cyanMix);
        g = lerp(g, 245, cyanMix);
        b = lerp(b, 212, cyanMix);
      }

      // Slight size shrinkage in Hadal silt vs sunlit organic marine snow
      const radius = p.baseRadius * lerp(1.0, 0.72, depthRatio) * (1 + tungstenFactor * 0.18);
      ctx.fillStyle = `rgba(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)}, ${effectiveAlpha.toFixed(3)})`;

      if (p.shapeKind === 1) {
        // Subtle organic floccule / diatom sliver
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(p.tiltAngle + (reduced ? 0 : Math.sin(elapsedSec * 0.4 + p.driftPhase) * 0.25));
        ctx.beginPath();
        ctx.ellipse(0, 0, radius * 1.55, Math.max(radius * 0.55, 0.45), 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (p.shapeKind === 2) {
        // Soft foreground defocused particulate mote
        ctx.beginPath();
        ctx.arc(px, py, radius * 1.25, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(px, py, radius, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  };

  const dispose = (): void => {
    if (disposed) {
      return;
    }
    disposed = true;
    if (ctx) {
      ctx.clearRect(0, 0, logicalWidth, logicalHeight);
      ctx = null;
    }
  };

  return {
    updateAndRender,
    resize,
    dispose,
  };
}
