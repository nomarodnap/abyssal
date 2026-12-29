import type { ActiveSonarPing, OceanVisualState } from '../domain/types';

export interface OceanRenderer {
  render(state: OceanVisualState, timeSec: number): void;
  resize(width: number, height: number, dpr: number): void;
  isWebGL2(): boolean;
  dispose(): void;
}

const MAX_SONAR_PINGS = 3;
const MAX_DPR = 2;

const VERTEX_SHADER_SOURCE = `#version 300 es
precision highp float;

out vec2 vUv;

void main() {
  vec2 pos = vec2(
    (gl_VertexID == 1) ? 3.0 : -1.0,
    (gl_VertexID == 2) ? 3.0 : -1.0
  );
  vUv = 0.5 * (pos + 1.0);
  gl_Position = vec4(pos, 0.0, 1.0);
}
`;

const FRAGMENT_SHADER_SOURCE = `#version 300 es
precision highp float;

in vec2 vUv;
out vec4 fragColor;

uniform vec2 uResolution;
uniform float uTime;
uniform float uDepthMeters;
uniform float uDarknessFactor;
uniform float uCausticIntensity;
uniform float uReducedMotion;

uniform vec3 uPrimaryRgb;
uniform vec3 uSecondaryRgb;
uniform vec3 uAccentRgb;

uniform vec2 uSpotlightPos;
uniform float uSpotlightIntensity;
uniform float uSpotlightRadius;

uniform vec2 uPingOrigins[3];
uniform float uPingRadii[3];
uniform float uPingProgress[3];

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

vec2 hash22(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.xx + p3.yz) * p3.zy);
}

float valueNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash12(i);
  float b = hash12(i + vec2(1.0, 0.0));
  float c = hash12(i + vec2(0.0, 1.0));
  float d = hash12(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float fbm(vec2 p) {
  float value = 0.0;
  float amp = 0.5;
  mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
  for (int i = 0; i < 4; i++) {
    value += amp * valueNoise(p);
    p = rot * p * 2.04 + vec2(17.1, 31.7);
    amp *= 0.5;
  }
  return value;
}

/* Voronoi cellular ridge network for natural optical water caustics */
float voronoiCaustic(vec2 uv, float t) {
  vec2 n = floor(uv);
  vec2 f = fract(uv);
  float d1 = 8.0;
  float d2 = 8.0;

  for (int j = -1; j <= 1; j++) {
    for (int i = -1; i <= 1; i++) {
      vec2 g = vec2(float(i), float(j));
      vec2 seed = hash22(n + g);
      vec2 offset = 0.5 + 0.42 * sin(t * 0.85 + 6.2831853 * seed);
      vec2 diff = g + offset - f;
      float d = length(diff);
      if (d < d1) {
        d2 = d1;
        d1 = d;
      } else if (d < d2) {
        d2 = d;
      }
    }
  }

  float edge = d2 - d1;
  return 1.0 - smoothstep(0.0, 0.2, edge);
}

/* Safe division-free dual-domain wave interference caustic layer */
float harmonicCaustic(vec2 uv, float t) {
  vec2 p = mod(uv * 6.2831853, 6.2831853) - 250.0;
  vec2 i = p;
  float c = 1.0;
  float inten = 0.0052;

  for (int n = 0; n < 4; n++) {
    float tn = t * (1.0 - (3.1 / float(n + 1)));
    i = p + vec2(
      cos(tn - i.x) + sin(tn + i.y),
      sin(tn - i.y) + cos(tn + i.x)
    );
    float sinA = sin(i.x + tn);
    float cosB = cos(i.y + tn);
    vec2 denom = vec2(p.x * inten * cosB, p.y * inten * sinA);
    c += abs(sinA * cosB) / max(length(denom), 1e-4);
  }

  c /= 4.0;
  c = 1.16 - pow(max(c, 0.0), 1.38);
  return clamp(pow(abs(c), 7.2), 0.0, 1.0);
}

float layeredCaustics(vec2 uv, float t) {
  mat2 tilt = mat2(0.866, 0.5, -0.5, 0.866);
  float v1 = voronoiCaustic(uv * 5.2 + vec2(t * 0.08, -t * 0.05), t * 0.72);
  float v2 = voronoiCaustic((tilt * uv) * 7.8 + vec2(-t * 0.06, t * 0.09), t * 0.58 + 2.3);
  float h1 = harmonicCaustic(uv * 0.92 + vec2(0.0, -t * 0.02), t * 0.42);
  float ridges = pow(max(v1 * 0.62 + v2 * 0.52, 0.0), 1.65);
  return clamp(ridges * 0.65 + h1 * 0.55, 0.0, 1.35);
}

/* Interleaved gradient noise for subtle anti-banding micro-grain */
float interleavedGradientNoise(vec2 fragCoord) {
  return fract(52.9829189 * fract(dot(fragCoord, vec2(0.06711056, 0.00583715))));
}

void main() {
  vec2 res = max(uResolution, vec2(1.0));
  float aspect = res.x / res.y;
  float minDim = min(res.x, res.y);
  float pingMetric = sqrt(res.x * res.y);

  // Convert GL UV (0 bottom, 1 top) to DOM normalized screen UV (0 top, 1 bottom)
  vec2 screenUv = vec2(vUv.x, 1.0 - vUv.y);

  // Accumulate up to 3 concurrent Active Sonar Ping optical refractions & luminous rings
  vec2 totalRefract = vec2(0.0);
  vec3 sonarGlow = vec3(0.0);
  vec3 sonarCyan = vec3(0.0, 0.961, 0.831); // #00F5D4 Electric Cyan
  vec3 sonarCore = vec3(0.66, 1.0, 0.96);

  for (int i = 0; i < 3; i++) {
    float p = uPingProgress[i];
    if (p <= 0.0001 || p >= 0.9999) {
      continue;
    }

    vec2 pingDelta = (screenUv - uPingOrigins[i]) * (res / max(pingMetric, 1.0));
    float dist = length(pingDelta);
    vec2 dir = dist > 1e-4 ? (pingDelta / dist) : vec2(0.0);
    float ringDist = dist - uPingRadii[i];

    // Smooth single-pulse fade envelope (WCAG 2.3.1 compliant, zero strobe)
    float env = smoothstep(0.0, 0.07, p) * (1.0 - smoothstep(0.58, 1.0, p));

    // Optical refraction along expanding acoustic wavefront
    float refractStrength = mix(0.015, 0.002, uReducedMotion) * env;
    float waveBand = exp(-pow(ringDist / 0.028, 2.0));
    float refractProfile = waveBand * sin(ringDist * 88.0);
    totalRefract += dir * (refractProfile * refractStrength);

    // Crisp leading electric cyan acoustic ring + soft harmonic halo
    float primaryRing = exp(-pow(ringDist / 0.0044, 2.0));
    float harmonicRing = exp(-pow((ringDist + 0.022) / 0.0095, 2.0)) * 0.28;
    float trailingHalo = smoothstep(-0.085, 0.0, ringDist) * smoothstep(0.016, -0.002, ringDist) * 0.30;

    vec3 ringColor = sonarCyan * (primaryRing * 0.92 + harmonicRing + trailingHalo)
                   + sonarCore * (primaryRing * 0.26);
    sonarGlow += ringColor * env;
  }

  vec2 warpedUv = clamp(screenUv + totalRefract, 0.0, 1.0);
  vec2 aspectUv = vec2((warpedUv.x - 0.5) * aspect + 0.5, warpedUv.y);

  // (a) Continuous depth-reactive pelagic background gradient (deepened epipelagic teal for >=4.5:1 Hero contrast)
  float verticalCurve = pow(clamp(warpedUv.y, 0.0, 1.0), 0.78);
  vec3 shallowSurface = mix(uPrimaryRgb * 0.88, uSecondaryRgb * 0.42, 0.24);
  vec3 topWater = mix(shallowSurface, uPrimaryRgb * 0.92, clamp(uDarknessFactor * 0.92, 0.0, 1.0));
  vec3 deepWater = uPrimaryRgb * mix(0.54, 0.38, uDarknessFactor);
  vec3 color = mix(topWater, deepWater, verticalCurve);

  // Subtle organic pelagic water column density variation
  float waterDrift = fbm(aspectUv * 2.4 + vec2(uTime * 0.025, -uTime * 0.035));
  color += (uPrimaryRgb * 0.18 + uSecondaryRgb * 0.04) * (waterDrift - 0.48) * (1.0 - uDarknessFactor * 0.72);

  // Subtle volumetric downward sunbeam shafts near surface (0m - ~500m)
  float surfacePresence = (1.0 - smoothstep(0.0, 520.0, uDepthMeters)) * clamp(uCausticIntensity * 1.15, 0.0, 1.0);
  if (surfacePresence > 0.002) {
    float rayX = (warpedUv.x - 0.5) * aspect * 1.12 - warpedUv.y * 0.24;
    float r1 = 0.5 + 0.5 * sin(rayX * 10.5 + uTime * 0.26);
    float r2 = 0.5 + 0.5 * sin(rayX * 19.0 - uTime * 0.19 + 1.4);
    float rNoise = valueNoise(vec2(rayX * 4.5 + uTime * 0.07, warpedUv.y * 1.4 - uTime * 0.05));
    float shafts = pow(clamp(r1 * 0.55 + r2 * 0.35 + rNoise * 0.32, 0.0, 1.0), 3.0);
    float shaftFade = pow(1.0 - warpedUv.y, 1.55) * (1.0 - smoothstep(0.0, 0.95, abs(warpedUv.x - 0.5) * 1.6));
    vec3 sunTint = mix(uSecondaryRgb, vec3(0.76, 0.96, 0.96), 0.38);
    color += sunTint * shafts * shaftFade * surfacePresence * 0.18;
  }

  // (b) Real-time animated water caustics (strongest at 0m, fading through Twilight, 0 below 1000m)
  float causticStrength = clamp(uCausticIntensity, 0.0, 1.0);
  if (causticStrength > 0.002) {
    float depthAtten = pow(1.0 - warpedUv.y * 0.84, 1.6);
    vec2 cUv = aspectUv * 1.05;
    // Delicate surface chromatic dispersion on bright filaments
    float disp = 0.0038 * causticStrength * (1.0 - warpedUv.y * 0.6);
    float cR = layeredCaustics(cUv + vec2(disp, 0.0), uTime);
    float cG = layeredCaustics(cUv, uTime);
    float cB = layeredCaustics(cUv - vec2(disp, disp * 0.5), uTime);
    vec3 causticField = vec3(cR, cG, cB);
    vec3 causticTint = mix(uSecondaryRgb, vec3(0.72, 0.99, 0.98), 0.45);
    color += causticField * causticTint * depthAtten * causticStrength * 0.26;
  }

  // (c) Pitch-dark abyssal veil driven by darknessFactor
  float abyssalVeil = smoothstep(0.0, 1.0, clamp(uDarknessFactor, 0.0, 1.0));
  vec3 pitchFloor = uPrimaryRgb * mix(0.32, 0.08, smoothstep(4000.0, 10500.0, uDepthMeters));
  color = mix(color, pitchFloor, abyssalVeil * 0.72);

  // Volumetric Tungsten Spotlight (#FFE5B4) with suspended micro-dust scattering
  if (uSpotlightIntensity > 0.001) {
    vec2 spotDelta = (warpedUv - uSpotlightPos) * (res / max(minDim, 1.0));
    float spotDist = length(spotDelta);
    float radius = max(uSpotlightRadius, 0.08);
    float nd = spotDist / radius;

    float coreCone = exp(-nd * nd * 2.1);
    float penumbra = exp(-nd * nd * 0.58) * 0.44;
    float edgeFade = 1.0 - smoothstep(0.92, 1.85, nd);
    float beamEnvelope = (coreCone + penumbra) * edgeFade;

    // Subtle volumetric water-column dust scattering inside beam
    float dustCoarse = fbm(aspectUv * 4.8 + vec2(uTime * 0.035, -uTime * 0.075));
    float dustFine = valueNoise(aspectUv * 15.0 + vec2(-uTime * 0.055, -uTime * 0.11));
    float turbidity = 0.78 + 0.24 * dustCoarse + 0.10 * (dustFine - 0.5);

    // Warm tungsten core (#FFE5B4) cooling slightly to pelagic mist at outer fringe
    vec3 tungstenCore = vec3(1.0, 0.898, 0.706);
    vec3 scatterEdge = vec3(0.42, 0.56, 0.54);
    vec3 beamTint = mix(scatterEdge, tungstenCore, clamp(coreCone * 1.15, 0.0, 1.0));

    float darkBoost = mix(0.42, 1.0, abyssalVeil);
    float effectiveIntensity = clamp(uSpotlightIntensity, 0.0, 1.0) * darkBoost;

    // Lift local water backscatter slightly inside beam while keeping exterior pitch dark
    vec3 waterBackscatter = mix(vec3(0.032, 0.062, 0.088), vec3(0.068, 0.062, 0.052), coreCone);
    color += waterBackscatter * penumbra * edgeFade * effectiveIntensity * 0.58;
    color += beamTint * beamEnvelope * turbidity * effectiveIntensity * 0.28;
  }

  // (d) Add Active Sonar Ping electric cyan waves + subtle bioluminescent tint
  color += sonarGlow;
  // Subtle harmonic sheen along refracted wave edges
  float refractMag = length(totalRefract);
  if (refractMag > 0.0005) {
    color += mix(sonarCyan, uAccentRgb, 0.25) * clamp(refractMag * 12.0, 0.0, 0.22);
  }

  // Submersible hemisphere viewport atmospheric vignette
  vec2 centered = screenUv - 0.5;
  float radialDist = length(centered * vec2(1.08, 1.0));
  float vignette = 1.0 - smoothstep(0.36, 0.96, radialDist) * mix(0.32, 0.56, abyssalVeil);
  color *= vignette;

  // (e) Subtle oceanic micro-grain to eliminate 8-bit dark-zone banding while keeping pure void deep
  float luma = dot(color, vec3(0.299, 0.587, 0.114));
  float grain = interleavedGradientNoise(gl_FragCoord.xy + fract(uTime * 0.25) * 64.0) - 0.5;
  float grainAmp = mix(0.006, 0.012, abyssalVeil) * (0.18 + 0.82 * smoothstep(0.0, 0.018, luma));
  color += vec3(grain * grainAmp);

  fragColor = vec4(clamp(color, 0.0, 1.0), 1.0);
}
`;

interface UniformLocations {
  uResolution: WebGLUniformLocation | null;
  uTime: WebGLUniformLocation | null;
  uDepthMeters: WebGLUniformLocation | null;
  uDarknessFactor: WebGLUniformLocation | null;
  uCausticIntensity: WebGLUniformLocation | null;
  uReducedMotion: WebGLUniformLocation | null;
  uPrimaryRgb: WebGLUniformLocation | null;
  uSecondaryRgb: WebGLUniformLocation | null;
  uAccentRgb: WebGLUniformLocation | null;
  uSpotlightPos: WebGLUniformLocation | null;
  uSpotlightIntensity: WebGLUniformLocation | null;
  uSpotlightRadius: WebGLUniformLocation | null;
  uPingOrigins: WebGLUniformLocation | null;
  uPingRadii: WebGLUniformLocation | null;
  uPingProgress: WebGLUniformLocation | null;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function compileShader(
  gl: WebGL2RenderingContext,
  type: number,
  source: string,
): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) {
    return null;
  }
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

function initWebGL2Pipeline(canvas: HTMLCanvasElement): {
  gl: WebGL2RenderingContext;
  program: WebGLProgram;
  vertexShader: WebGLShader;
  fragmentShader: WebGLShader;
  vao: WebGLVertexArrayObject | null;
  uniforms: UniformLocations;
} | null {
  let gl: WebGL2RenderingContext | null = null;
  try {
    gl = canvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: false,
    });
  } catch {
    return null;
  }

  if (!gl) {
    return null;
  }

  const vertexShader = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER_SOURCE);
  if (!vertexShader) {
    return null;
  }

  const fragmentShader = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER_SOURCE);
  if (!fragmentShader) {
    gl.deleteShader(vertexShader);
    return null;
  }

  const program = gl.createProgram();
  if (!program) {
    gl.deleteShader(vertexShader);
    gl.deleteShader(fragmentShader);
    return null;
  }

  gl.attachShader(program, vertexShader);
  gl.attachShader(program, fragmentShader);
  gl.linkProgram(program);

  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    gl.deleteShader(vertexShader);
    gl.deleteShader(fragmentShader);
    return null;
  }

  const vao = gl.createVertexArray();

  const uniforms: UniformLocations = {
    uResolution: gl.getUniformLocation(program, 'uResolution'),
    uTime: gl.getUniformLocation(program, 'uTime'),
    uDepthMeters: gl.getUniformLocation(program, 'uDepthMeters'),
    uDarknessFactor: gl.getUniformLocation(program, 'uDarknessFactor'),
    uCausticIntensity: gl.getUniformLocation(program, 'uCausticIntensity'),
    uReducedMotion: gl.getUniformLocation(program, 'uReducedMotion'),
    uPrimaryRgb: gl.getUniformLocation(program, 'uPrimaryRgb'),
    uSecondaryRgb: gl.getUniformLocation(program, 'uSecondaryRgb'),
    uAccentRgb: gl.getUniformLocation(program, 'uAccentRgb'),
    uSpotlightPos: gl.getUniformLocation(program, 'uSpotlightPos'),
    uSpotlightIntensity: gl.getUniformLocation(program, 'uSpotlightIntensity'),
    uSpotlightRadius: gl.getUniformLocation(program, 'uSpotlightRadius'),
    uPingOrigins:
      gl.getUniformLocation(program, 'uPingOrigins') ??
      gl.getUniformLocation(program, 'uPingOrigins[0]'),
    uPingRadii:
      gl.getUniformLocation(program, 'uPingRadii') ??
      gl.getUniformLocation(program, 'uPingRadii[0]'),
    uPingProgress:
      gl.getUniformLocation(program, 'uPingProgress') ??
      gl.getUniformLocation(program, 'uPingProgress[0]'),
  };

  return { gl, program, vertexShader, fragmentShader, vao, uniforms };
}

function getSafe2DContext(canvas: HTMLCanvasElement): CanvasRenderingContext2D | null {
  try {
    return canvas.getContext('2d');
  } catch {
    return null;
  }
}

function render2DFallback(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  state: OceanVisualState,
  simTimeSec: number,
): void {
  const safeW = Math.max(width, 1);
  const safeH = Math.max(height, 1);
  const darkness = clamp(state.darknessFactor, 0, 1);

  // 1. Pelagic vertical gradient (deep epipelagic teal top stop for >=4.5:1 Hero contrast)
  const grad = ctx.createLinearGradient(0, 0, 0, safeH);
  grad.addColorStop(0, state.palette.primaryHex);
  grad.addColorStop(0.55, darkness < 0.35 ? '#072C3D' : state.palette.primaryHex);
  grad.addColorStop(1, '#010306');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, safeW, safeH);

  // 2. Surface caustic shimmer ribbons when shallow (restrained highlight without cyan washout)
  const caustic = clamp(state.causticIntensity, 0, 1);
  if (caustic > 0.02) {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const bandCount = 5;
    for (let i = 0; i < bandCount; i++) {
      const phase = simTimeSec * 0.4 + i * 1.35;
      const cx = safeW * (0.15 + (i / bandCount) * 0.72 + Math.sin(phase) * 0.04);
      const cy = safeH * (0.12 + (i % 3) * 0.14);
      const radius = Math.max(safeW, safeH) * 0.22;
      const shimmer = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
      shimmer.addColorStop(0, `rgba(100, 223, 223, ${(caustic * 0.11).toFixed(3)})`);
      shimmer.addColorStop(1, 'rgba(100, 223, 223, 0)');
      ctx.fillStyle = shimmer;
      ctx.fillRect(0, 0, safeW, safeH);
    }
    ctx.restore();
  }

  // 3. Pitch-dark abyssal veil
  if (darkness > 0.01) {
    ctx.fillStyle = `rgba(1, 3, 6, ${(darkness * 0.88).toFixed(3)})`;
    ctx.fillRect(0, 0, safeW, safeH);
  }

  // 4. Volumetric Tungsten Spotlight (#FFE5B4)
  const spotlightIntensity = state.spotlight.isOn
    ? clamp(state.spotlight.intensity, 0, 1)
    : 0;
  if (spotlightIntensity > 0.005) {
    const sx = state.spotlight.xNormalized * safeW;
    const sy = state.spotlight.yNormalized * safeH;
    const minDim = Math.min(safeW, safeH);
    const radiusPx = Math.max(state.spotlight.radiusNormalized, 0.08) * minDim * 1.45;
    const cone = ctx.createRadialGradient(sx, sy, 0, sx, sy, radiusPx);
    const peakAlpha = (0.34 * spotlightIntensity * (0.45 + 0.55 * darkness)).toFixed(3);
    const midAlpha = (0.14 * spotlightIntensity * (0.45 + 0.55 * darkness)).toFixed(3);
    cone.addColorStop(0, `rgba(255, 229, 180, ${peakAlpha})`);
    cone.addColorStop(0.45, `rgba(210, 200, 175, ${midAlpha})`);
    cone.addColorStop(1, 'rgba(255, 229, 180, 0)');
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.fillStyle = cone;
    ctx.fillRect(0, 0, safeW, safeH);
    ctx.restore();
  }

  // 5. Up to 3 concurrent Active Sonar Ping rings (#00F5D4)
  const pingMetric = Math.sqrt(safeW * safeH);
  const count = Math.min(state.activePings.length, MAX_SONAR_PINGS);
  for (let i = 0; i < count; i++) {
    const ping: ActiveSonarPing | undefined = state.activePings[i];
    if (!ping || ping.progress <= 0 || ping.progress >= 1) {
      continue;
    }
    const px = ping.originX * safeW;
    const py = ping.originY * safeH;
    const radiusPx = Math.max(ping.radiusNormalized * pingMetric, 1);
    const fadeIn = Math.min(ping.progress / 0.08, 1);
    const fadeOut = 1 - clamp((ping.progress - 0.55) / 0.45, 0, 1);
    const alpha = fadeIn * fadeOut;

    ctx.save();
    ctx.beginPath();
    ctx.arc(px, py, radiusPx, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(0, 245, 212, ${(alpha * 0.85).toFixed(3)})`;
    ctx.lineWidth = 2.2;
    ctx.stroke();

    if (radiusPx > 14) {
      ctx.beginPath();
      ctx.arc(px, py, radiusPx - 10, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(0, 245, 212, ${(alpha * 0.25).toFixed(3)})`;
      ctx.lineWidth = 6;
      ctx.stroke();
    }
    ctx.restore();
  }
}

export function createOceanRenderer(canvas: HTMLCanvasElement): OceanRenderer {
  let disposed = false;
  let contextLost = false;
  let logicalWidth = Math.max(canvas.clientWidth || canvas.width || 300, 1);
  let logicalHeight = Math.max(canvas.clientHeight || canvas.height || 150, 1);
  let currentDpr = 1;

  let lastTimeSec: number | null = null;
  let simTimeSec = 0;

  // Reusable typed uniform buffers (zero per-frame allocations)
  const pingOriginsBuf = new Float32Array(MAX_SONAR_PINGS * 2);
  const pingRadiiBuf = new Float32Array(MAX_SONAR_PINGS);
  const pingProgressBuf = new Float32Array(MAX_SONAR_PINGS);

  let glResources = initWebGL2Pipeline(canvas);
  let fallbackCtx2d: CanvasRenderingContext2D | null = glResources
    ? null
    : getSafe2DContext(canvas);

  const handleContextLost = (event: Event): void => {
    event.preventDefault();
    contextLost = true;
    glResources = null;
  };

  canvas.addEventListener('webglcontextlost', handleContextLost);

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

    if (glResources && !contextLost) {
      glResources.gl.viewport(0, 0, pixelWidth, pixelHeight);
    } else if (fallbackCtx2d && typeof fallbackCtx2d.setTransform === 'function') {
      fallbackCtx2d.setTransform(currentDpr, 0, 0, currentDpr, 0, 0);
    }
  };

  const render = (state: OceanVisualState, timeSec: number): void => {
    if (disposed) {
      return;
    }

    const safeTime = Number.isFinite(timeSec) ? timeSec : 0;
    if (lastTimeSec === null) {
      lastTimeSec = safeTime;
    }
    const rawDt = clamp(safeTime - lastTimeSec, 0, 0.1);
    lastTimeSec = safeTime;
    simTimeSec += state.reducedMotion ? rawDt * 0.06 : rawDt;

    if (glResources && !contextLost) {
      const { gl, program, vao, uniforms } = glResources;
      const pixelWidth = Math.max(canvas.width, 1);
      const pixelHeight = Math.max(canvas.height, 1);

      gl.viewport(0, 0, pixelWidth, pixelHeight);
      gl.useProgram(program);

      gl.uniform2f(uniforms.uResolution, pixelWidth, pixelHeight);
      gl.uniform1f(uniforms.uTime, simTimeSec);
      gl.uniform1f(uniforms.uDepthMeters, state.depthMeters);
      gl.uniform1f(uniforms.uDarknessFactor, clamp(state.darknessFactor, 0, 1));
      gl.uniform1f(uniforms.uCausticIntensity, clamp(state.causticIntensity, 0, 1));
      gl.uniform1f(uniforms.uReducedMotion, state.reducedMotion ? 1.0 : 0.0);

      gl.uniform3f(
        uniforms.uPrimaryRgb,
        state.palette.primaryRgb[0],
        state.palette.primaryRgb[1],
        state.palette.primaryRgb[2],
      );
      gl.uniform3f(
        uniforms.uSecondaryRgb,
        state.palette.secondaryRgb[0],
        state.palette.secondaryRgb[1],
        state.palette.secondaryRgb[2],
      );
      gl.uniform3f(
        uniforms.uAccentRgb,
        state.palette.accentRgb[0],
        state.palette.accentRgb[1],
        state.palette.accentRgb[2],
      );

      const spotlightIntensity = state.spotlight.isOn
        ? clamp(state.spotlight.intensity, 0, 1)
        : 0;
      gl.uniform2f(
        uniforms.uSpotlightPos,
        state.spotlight.xNormalized,
        state.spotlight.yNormalized,
      );
      gl.uniform1f(uniforms.uSpotlightIntensity, spotlightIntensity);
      gl.uniform1f(uniforms.uSpotlightRadius, state.spotlight.radiusNormalized);

      pingOriginsBuf.fill(0);
      pingRadiiBuf.fill(0);
      pingProgressBuf.fill(0);

      const pingCount = Math.min(state.activePings.length, MAX_SONAR_PINGS);
      for (let i = 0; i < pingCount; i++) {
        const ping = state.activePings[i];
        if (!ping) {
          continue;
        }
        pingOriginsBuf[i * 2] = ping.originX;
        pingOriginsBuf[i * 2 + 1] = ping.originY;
        pingRadiiBuf[i] = ping.radiusNormalized;
        pingProgressBuf[i] = clamp(ping.progress, 0, 1);
      }

      gl.uniform2fv(uniforms.uPingOrigins, pingOriginsBuf);
      gl.uniform1fv(uniforms.uPingRadii, pingRadiiBuf);
      gl.uniform1fv(uniforms.uPingProgress, pingProgressBuf);

      gl.bindVertexArray(vao);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindVertexArray(null);
      return;
    }

    if (fallbackCtx2d) {
      if (typeof fallbackCtx2d.setTransform === 'function') {
        fallbackCtx2d.setTransform(currentDpr, 0, 0, currentDpr, 0, 0);
      }
      render2DFallback(fallbackCtx2d, logicalWidth, logicalHeight, state, simTimeSec);
    }
  };

  const isWebGL2 = (): boolean => !disposed && !contextLost && glResources !== null;

  const dispose = (): void => {
    if (disposed) {
      return;
    }
    disposed = true;
    canvas.removeEventListener('webglcontextlost', handleContextLost);

    if (glResources) {
      const { gl, program, vertexShader, fragmentShader, vao } = glResources;
      gl.bindVertexArray(null);
      gl.useProgram(null);
      if (vao) {
        gl.deleteVertexArray(vao);
      }
      gl.deleteProgram(program);
      gl.deleteShader(vertexShader);
      gl.deleteShader(fragmentShader);
      glResources = null;
    }

    fallbackCtx2d = null;
  };

  return {
    render,
    resize,
    isWebGL2,
    dispose,
  };
}
