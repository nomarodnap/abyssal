import type { HydrophoneController } from '../domain/types';

export interface HydrophoneControllerOptions {
  createAudioContext?: () => AudioContext | null;
}

const MAX_DEPTH_METERS = 11_000;
const DEEP_HULL_CREAK_THRESHOLD_METERS = 4000;
const HULL_CREAK_MIN_DELAY_MS = 4500;
const HULL_CREAK_DELAY_SPAN_MS = 5000;
const SURFACE_CUTOFF_HZ = 1100;
const CHALLENGER_CUTOFF_HZ = 140;
const SUB_HARMONIC_SURFACE_HZ = 54;
const SUB_HARMONIC_HADAL_HZ = 36;
const MASTER_ACTIVE_GAIN = 0.85;

function clampDepth(depthMeters: number): number {
  if (!Number.isFinite(depthMeters)) {
    return 0;
  }
  return Math.max(0, Math.min(MAX_DEPTH_METERS, depthMeters));
}

function depthToLowpassCutoffHz(depthMeters: number): number {
  const ratio = clampDepth(depthMeters) / MAX_DEPTH_METERS;
  return SURFACE_CUTOFF_HZ * Math.pow(CHALLENGER_CUTOFF_HZ / SURFACE_CUTOFF_HZ, ratio);
}

function depthToSubHarmonicHz(depthMeters: number): number {
  const ratio = clampDepth(depthMeters) / MAX_DEPTH_METERS;
  return (
    SUB_HARMONIC_SURFACE_HZ *
    Math.pow(SUB_HARMONIC_HADAL_HZ / SUB_HARMONIC_SURFACE_HZ, ratio)
  );
}

function defaultCreateAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') {
    return null;
  }
  const AudioCtx =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) {
    return null;
  }
  try {
    return new AudioCtx();
  } catch {
    return null;
  }
}

function createOceanNoiseBuffer(ctx: AudioContext): AudioBuffer {
  const sampleRate = ctx.sampleRate || 48000;
  const length = Math.max(1, Math.floor(sampleRate * 2));
  const buffer = ctx.createBuffer(1, length, sampleRate);
  const channel = buffer.getChannelData(0);

  // Smooth pink/brownian pelagic noise avoiding harsh high-frequency hiss
  let last = 0;
  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1;
    last = (last + 0.04 * white) / 1.04;
    channel[i] = Math.max(-1, Math.min(1, last * 2.8));
  }
  return buffer;
}

interface AmbientGraph {
  masterGain: GainNode;
  ambientGain: GainNode;
  ambientFilter: BiquadFilterNode;
  noiseSource: AudioBufferSourceNode;
  noiseGain: GainNode;
  subOsc: OscillatorNode;
  subGain: GainNode;
}

export function createHydrophoneController(
  options: HydrophoneControllerOptions = {},
): HydrophoneController {
  const createAudioContext = options.createAudioContext ?? defaultCreateAudioContext;

  let enabled = false;
  let disposed = false;
  let lifecycleGeneration = 0;
  let currentDepthMeters = 0;
  let audioContext: AudioContext | null = null;
  let graph: AmbientGraph | null = null;
  let creakTimer: ReturnType<typeof setTimeout> | null = null;

  function clearCreakTimer(): void {
    if (creakTimer !== null) {
      clearTimeout(creakTimer);
      creakTimer = null;
    }
  }

  function triggerHullCreak(): void {
    if (!enabled || !audioContext || !graph || currentDepthMeters <= DEEP_HULL_CREAK_THRESHOLD_METERS) {
      return;
    }

    const now = audioContext.currentTime;
    const pressureIntensity =
      (currentDepthMeters - DEEP_HULL_CREAK_THRESHOLD_METERS) /
      (MAX_DEPTH_METERS - DEEP_HULL_CREAK_THRESHOLD_METERS);
    const startFreq = 125 + Math.random() * 55;
    const endFreq = startFreq * (0.72 + Math.random() * 0.12);
    const duration = 0.95 + Math.random() * 0.5;

    const osc = audioContext.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(endFreq, now + duration);

    const bandpass = audioContext.createBiquadFilter();
    bandpass.type = 'bandpass';
    bandpass.frequency.setValueAtTime(290 + Math.random() * 140, now);
    bandpass.Q.setValueAtTime(7.5, now);

    const env = audioContext.createGain();
    const peakGain = 0.032 + pressureIntensity * 0.024;
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(peakGain, now + duration * 0.35);
    env.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(bandpass);
    bandpass.connect(env);
    env.connect(graph.masterGain);

    osc.start(now);
    osc.stop(now + duration + 0.04);
  }

  function syncHullCreaks(): void {
    if (!enabled || currentDepthMeters <= DEEP_HULL_CREAK_THRESHOLD_METERS) {
      clearCreakTimer();
      return;
    }
    if (creakTimer !== null) {
      return;
    }
    const delayMs =
      HULL_CREAK_MIN_DELAY_MS + Math.floor(Math.random() * HULL_CREAK_DELAY_SPAN_MS);
    creakTimer = setTimeout(() => {
      creakTimer = null;
      triggerHullCreak();
      syncHullCreaks();
    }, delayMs);
  }

  function ensureGraph(ctx: AudioContext): AmbientGraph {
    if (graph) {
      return graph;
    }

    const now = ctx.currentTime;

    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0, now);
    masterGain.connect(ctx.destination);

    const ambientGain = ctx.createGain();
    ambientGain.gain.setValueAtTime(0.6, now);
    ambientGain.connect(masterGain);

    const ambientFilter = ctx.createBiquadFilter();
    ambientFilter.type = 'lowpass';
    ambientFilter.Q.setValueAtTime(1.1, now);
    ambientFilter.frequency.setValueAtTime(depthToLowpassCutoffHz(currentDepthMeters), now);
    ambientFilter.connect(ambientGain);

    const noiseSource = ctx.createBufferSource();
    noiseSource.buffer = createOceanNoiseBuffer(ctx);
    noiseSource.loop = true;

    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(0.24, now);
    noiseSource.connect(noiseGain);
    noiseGain.connect(ambientFilter);
    noiseSource.start(now);

    const subOsc = ctx.createOscillator();
    subOsc.type = 'sine';
    subOsc.frequency.setValueAtTime(depthToSubHarmonicHz(currentDepthMeters), now);

    const subGain = ctx.createGain();
    subGain.gain.setValueAtTime(0.14, now);
    subOsc.connect(subGain);
    subGain.connect(ambientFilter);
    subOsc.start(now);

    graph = {
      masterGain,
      ambientGain,
      ambientFilter,
      noiseSource,
      noiseGain,
      subOsc,
      subGain,
    };

    return graph;
  }

  async function enable(): Promise<boolean> {
    if (disposed) {
      return false;
    }

    const requestId = ++lifecycleGeneration;

    if (!audioContext) {
      try {
        audioContext = createAudioContext();
      } catch {
        audioContext = null;
      }
    }

    const ctx = audioContext;
    if (!ctx) {
      enabled = false;
      return false;
    }

    try {
      if (ctx.state !== 'running' && typeof ctx.resume === 'function') {
        await ctx.resume();
      }
      if (
        disposed ||
        !audioContext ||
        audioContext !== ctx ||
        requestId !== lifecycleGeneration ||
        ctx.state === 'closed'
      ) {
        if (!disposed && ctx.state === 'running' && typeof ctx.suspend === 'function') {
          void Promise.resolve(ctx.suspend()).catch(() => {});
        }
        return false;
      }

      const activeGraph = ensureGraph(ctx);
      const now = ctx.currentTime;
      activeGraph.ambientFilter.frequency.setTargetAtTime(
        depthToLowpassCutoffHz(currentDepthMeters),
        now,
        0.08,
      );
      activeGraph.subOsc.frequency.setTargetAtTime(
        depthToSubHarmonicHz(currentDepthMeters),
        now,
        0.1,
      );
      activeGraph.masterGain.gain.cancelScheduledValues(now);
      activeGraph.masterGain.gain.setValueAtTime(activeGraph.masterGain.gain.value, now);
      activeGraph.masterGain.gain.linearRampToValueAtTime(MASTER_ACTIVE_GAIN, now + 0.08);
      enabled = true;
      syncHullCreaks();
      return true;
    } catch {
      enabled = false;
      clearCreakTimer();
      return false;
    }
  }

  function disable(): void {
    lifecycleGeneration += 1;
    enabled = false;
    clearCreakTimer();
    if (!audioContext) {
      return;
    }
    if (graph) {
      const now = audioContext.currentTime;
      graph.masterGain.gain.cancelScheduledValues(now);
      graph.masterGain.gain.setValueAtTime(graph.masterGain.gain.value, now);
      graph.masterGain.gain.linearRampToValueAtTime(0, now + 0.05);
    }
    if (audioContext.state === 'running' && typeof audioContext.suspend === 'function') {
      void Promise.resolve(audioContext.suspend()).catch(() => {});
    }
  }

  async function toggle(): Promise<boolean> {
    if (disposed) {
      return false;
    }
    if (enabled) {
      disable();
      return false;
    }
    return enable();
  }

  function setDepth(depthMeters: number): void {
    if (disposed) {
      return;
    }
    currentDepthMeters = clampDepth(depthMeters);
    syncHullCreaks();
    if (!audioContext || !graph) {
      return;
    }
    const now = audioContext.currentTime;
    graph.ambientFilter.frequency.setTargetAtTime(
      depthToLowpassCutoffHz(currentDepthMeters),
      now,
      0.12,
    );
    graph.subOsc.frequency.setTargetAtTime(
      depthToSubHarmonicHz(currentDepthMeters),
      now,
      0.16,
    );
  }

  function playSonarPing(depthMeters?: number): void {
    if (!enabled || !audioContext || !graph) {
      return;
    }

    const effectiveDepth = clampDepth(depthMeters ?? currentDepthMeters);
    const depthRatio = effectiveDepth / MAX_DEPTH_METERS;
    const now = audioContext.currentTime;

    const osc = audioContext.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1320, now);
    osc.frequency.exponentialRampToValueAtTime(1250 - depthRatio * 55, now + 0.22);

    const envGain = audioContext.createGain();
    envGain.gain.setValueAtTime(0.0001, now);
    envGain.gain.linearRampToValueAtTime(0.18, now + 0.012);
    envGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.78);

    const delayPrimary = audioContext.createDelay(1.0);
    delayPrimary.delayTime.setValueAtTime(0.26 + depthRatio * 0.14, now);

    const echoFilterPrimary = audioContext.createBiquadFilter();
    echoFilterPrimary.type = 'lowpass';
    echoFilterPrimary.frequency.setValueAtTime(1650 - depthRatio * 650, now);

    const echoGainPrimary = audioContext.createGain();
    echoGainPrimary.gain.setValueAtTime(0.36, now);

    const delaySecondary = audioContext.createDelay(1.0);
    delaySecondary.delayTime.setValueAtTime(0.32 + depthRatio * 0.16, now);

    const echoFilterSecondary = audioContext.createBiquadFilter();
    echoFilterSecondary.type = 'lowpass';
    echoFilterSecondary.frequency.setValueAtTime(1100 - depthRatio * 480, now);

    const echoGainSecondary = audioContext.createGain();
    echoGainSecondary.gain.setValueAtTime(0.15, now);

    osc.connect(envGain);
    envGain.connect(graph.masterGain);
    envGain.connect(delayPrimary);
    delayPrimary.connect(echoFilterPrimary);
    echoFilterPrimary.connect(echoGainPrimary);
    echoGainPrimary.connect(graph.masterGain);
    echoFilterPrimary.connect(delaySecondary);
    delaySecondary.connect(echoFilterSecondary);
    echoFilterSecondary.connect(echoGainSecondary);
    echoGainSecondary.connect(graph.masterGain);

    osc.start(now);
    osc.stop(now + 0.82);
  }

  function playTelemetryLock(): void {
    if (!enabled || !audioContext || !graph) {
      return;
    }

    const now = audioContext.currentTime;
    const notes = [
      { frequencyHz: 880, startOffset: 0, duration: 0.26, peakGain: 0.075 },
      { frequencyHz: 1320, startOffset: 0.065, duration: 0.34, peakGain: 0.065 },
    ];

    for (const note of notes) {
      const start = now + note.startOffset;
      const osc = audioContext.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(note.frequencyHz, start);

      const env = audioContext.createGain();
      env.gain.setValueAtTime(0.0001, start);
      env.gain.linearRampToValueAtTime(note.peakGain, start + 0.008);
      env.gain.exponentialRampToValueAtTime(0.0001, start + note.duration);

      osc.connect(env);
      env.connect(graph.masterGain);

      osc.start(start);
      osc.stop(start + note.duration + 0.02);
    }
  }

  function playUiClick(): void {
    if (!enabled || !audioContext || !graph) {
      return;
    }

    const now = audioContext.currentTime;
    const osc = audioContext.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1650, now);
    osc.frequency.exponentialRampToValueAtTime(820, now + 0.024);

    const env = audioContext.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.045, now + 0.003);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.032);

    osc.connect(env);
    env.connect(graph.masterGain);

    osc.start(now);
    osc.stop(now + 0.036);
  }

  function dispose(): void {
    if (disposed) {
      return;
    }
    lifecycleGeneration += 1;
    disposed = true;
    enabled = false;
    clearCreakTimer();

    if (graph) {
      try {
        graph.noiseSource.stop();
      } catch {
        // Ignore if source already stopped
      }
      try {
        graph.subOsc.stop();
      } catch {
        // Ignore if oscillator already stopped
      }
      try {
        graph.noiseSource.disconnect();
        graph.noiseGain.disconnect();
        graph.subOsc.disconnect();
        graph.subGain.disconnect();
        graph.ambientFilter.disconnect();
        graph.ambientGain.disconnect();
        graph.masterGain.disconnect();
      } catch {
        // Ignore disconnect errors on already-torn-down nodes
      }
      graph = null;
    }

    if (audioContext) {
      const ctxToClose = audioContext;
      audioContext = null;
      if (ctxToClose.state !== 'closed' && typeof ctxToClose.close === 'function') {
        void Promise.resolve(ctxToClose.close()).catch(() => {});
      }
    }
  }

  return {
    isEnabled: () => enabled,
    enable,
    disable,
    toggle,
    setDepth,
    playSonarPing,
    playTelemetryLock,
    playUiClick,
    dispose,
  };
}
