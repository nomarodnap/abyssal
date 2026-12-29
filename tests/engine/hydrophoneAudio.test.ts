import { describe, expect, it, vi } from 'vitest';
import { createHydrophoneController } from '../../src/engine/hydrophoneAudio';

interface ScheduledParamChange {
  method: 'setValueAtTime' | 'linearRampToValueAtTime' | 'exponentialRampToValueAtTime' | 'setTargetAtTime';
  value: number;
  time: number;
  timeConstant?: number;
}

class FakeAudioParam {
  value: number;
  readonly scheduled: ScheduledParamChange[] = [];
  cancelledAt: number[] = [];

  constructor(initialValue: number) {
    this.value = initialValue;
  }

  setValueAtTime(value: number, startTime: number): FakeAudioParam {
    this.value = value;
    this.scheduled.push({ method: 'setValueAtTime', value, time: startTime });
    return this;
  }

  linearRampToValueAtTime(value: number, endTime: number): FakeAudioParam {
    this.value = value;
    this.scheduled.push({ method: 'linearRampToValueAtTime', value, time: endTime });
    return this;
  }

  exponentialRampToValueAtTime(value: number, endTime: number): FakeAudioParam {
    this.value = value;
    this.scheduled.push({ method: 'exponentialRampToValueAtTime', value, time: endTime });
    return this;
  }

  setTargetAtTime(target: number, startTime: number, timeConstant: number): FakeAudioParam {
    this.value = target;
    this.scheduled.push({ method: 'setTargetAtTime', value: target, time: startTime, timeConstant });
    return this;
  }

  cancelScheduledValues(cancelTime: number): FakeAudioParam {
    this.cancelledAt.push(cancelTime);
    return this;
  }
}

class FakeAudioNode {
  readonly connections: unknown[] = [];
  disconnected = false;

  connect<T>(destination: T): T {
    this.connections.push(destination);
    return destination;
  }

  disconnect(): void {
    this.disconnected = true;
    this.connections.length = 0;
  }
}

class FakeGainNode extends FakeAudioNode {
  readonly gain = new FakeAudioParam(1);
}

class FakeBiquadFilterNode extends FakeAudioNode {
  type: BiquadFilterType = 'lowpass';
  readonly frequency = new FakeAudioParam(350);
  readonly Q = new FakeAudioParam(1);
}

class FakeOscillatorNode extends FakeAudioNode {
  type: OscillatorType = 'sine';
  readonly frequency = new FakeAudioParam(440);
  started = false;
  stopped = false;
  startTime: number | null = null;
  stopTime: number | null = null;
  onended: (() => void) | null = null;

  start(when = 0): void {
    this.started = true;
    this.startTime = when;
  }

  stop(when = 0): void {
    this.stopped = true;
    this.stopTime = when;
    this.onended?.();
  }
}

class FakeAudioBuffer {
  readonly numberOfChannels: number;
  readonly length: number;
  readonly sampleRate: number;
  private readonly channels: Float32Array[];

  constructor(numberOfChannels: number, length: number, sampleRate: number) {
    this.numberOfChannels = numberOfChannels;
    this.length = length;
    this.sampleRate = sampleRate;
    this.channels = Array.from({ length: numberOfChannels }, () => new Float32Array(length));
  }

  getChannelData(channel: number): Float32Array {
    return this.channels[channel];
  }
}

class FakeAudioBufferSourceNode extends FakeAudioNode {
  buffer: FakeAudioBuffer | null = null;
  loop = false;
  started = false;
  stopped = false;

  start(_when = 0): void {
    this.started = true;
  }

  stop(_when = 0): void {
    this.stopped = true;
  }
}

class FakeDelayNode extends FakeAudioNode {
  readonly delayTime = new FakeAudioParam(0);
}

function createFakeAudioContext(options?: { failResume?: boolean }) {
  const destination = { kind: 'destination' };
  const gains: FakeGainNode[] = [];
  const filters: FakeBiquadFilterNode[] = [];
  const oscillators: FakeOscillatorNode[] = [];
  const bufferSources: FakeAudioBufferSourceNode[] = [];
  const delays: FakeDelayNode[] = [];
  const buffers: FakeAudioBuffer[] = [];

  const ctx = {
    state: 'suspended' as AudioContextState,
    currentTime: 0,
    sampleRate: 48000,
    destination,
    gains,
    filters,
    oscillators,
    bufferSources,
    delays,
    buffers,
    createGain: vi.fn(() => {
      const node = new FakeGainNode();
      gains.push(node);
      return node;
    }),
    createBiquadFilter: vi.fn(() => {
      const node = new FakeBiquadFilterNode();
      filters.push(node);
      return node;
    }),
    createOscillator: vi.fn(() => {
      const node = new FakeOscillatorNode();
      oscillators.push(node);
      return node;
    }),
    createBuffer: vi.fn((channels: number, length: number, sampleRate: number) => {
      const buf = new FakeAudioBuffer(channels, length, sampleRate);
      buffers.push(buf);
      return buf;
    }),
    createBufferSource: vi.fn(() => {
      const node = new FakeAudioBufferSourceNode();
      bufferSources.push(node);
      return node;
    }),
    createDelay: vi.fn((_maxDelayTime?: number) => {
      const node = new FakeDelayNode();
      delays.push(node);
      return node;
    }),
    resume: vi.fn(async () => {
      if (options?.failResume) {
        throw new Error('Resume blocked by autoplay policy');
      }
      ctx.state = 'running';
    }),
    suspend: vi.fn(async () => {
      ctx.state = 'suspended';
    }),
    close: vi.fn(async () => {
      ctx.state = 'closed';
    }),
  };

  return ctx;
}

describe('HydrophoneController (Seam 4)', () => {
  it('starts muted by default without creating an AudioContext and degrades gracefully when unavailable', async () => {
    const createAudioContext = vi.fn(() => null);
    const controller = createHydrophoneController({ createAudioContext });

    expect(controller.isEnabled()).toBe(false);
    expect(createAudioContext).not.toHaveBeenCalled();

    const enabled = await controller.enable();
    expect(enabled).toBe(false);
    expect(controller.isEnabled()).toBe(false);
    expect(createAudioContext).toHaveBeenCalledTimes(1);

    const throwingFactory = vi.fn(() => {
      throw new Error('AudioContext blocked');
    });
    const fallbackController = createHydrophoneController({
      createAudioContext: throwingFactory,
    });
    await expect(fallbackController.toggle()).resolves.toBe(false);
    expect(fallbackController.isEnabled()).toBe(false);
  });

  it('lazily creates and resumes AudioContext on enable, wires ambient ocean hum, and silences on disable/toggle', async () => {
    const fakeCtx = createFakeAudioContext();
    const createAudioContext = vi.fn(() => fakeCtx as unknown as AudioContext);
    const controller = createHydrophoneController({ createAudioContext });

    expect(createAudioContext).not.toHaveBeenCalled();

    const enabled = await controller.enable();
    expect(enabled).toBe(true);
    expect(controller.isEnabled()).toBe(true);
    expect(createAudioContext).toHaveBeenCalledTimes(1);
    expect(fakeCtx.resume).toHaveBeenCalledTimes(1);
    expect(fakeCtx.state).toBe('running');

    // Ambient ocean hum uses a looping noise buffer + sub-harmonic oscillator through a lowpass filter
    expect(fakeCtx.bufferSources).toHaveLength(1);
    expect(fakeCtx.bufferSources[0].loop).toBe(true);
    expect(fakeCtx.bufferSources[0].started).toBe(true);
    expect(fakeCtx.oscillators).toHaveLength(1);
    expect(fakeCtx.oscillators[0].started).toBe(true);
    expect(fakeCtx.filters.some((f) => f.type === 'lowpass')).toBe(true);

    // Master gain feeds destination with non-zero audible level when enabled
    const masterGain = fakeCtx.gains.find((g) => g.connections.includes(fakeCtx.destination));
    expect(masterGain).toBeDefined();
    expect(masterGain!.gain.value).toBeGreaterThan(0);

    // Toggling off silences master gain and suspends context
    const afterDisable = await controller.toggle();
    expect(afterDisable).toBe(false);
    expect(controller.isEnabled()).toBe(false);
    expect(masterGain!.gain.value).toBe(0);
    expect(fakeCtx.suspend).toHaveBeenCalledTimes(1);

    // Re-enabling reuses the existing AudioContext rather than constructing a new one
    const reEnabled = await controller.toggle();
    expect(reEnabled).toBe(true);
    expect(controller.isEnabled()).toBe(true);
    expect(createAudioContext).toHaveBeenCalledTimes(1);
    expect(masterGain!.gain.value).toBeGreaterThan(0);

    // Resume failure degrades gracefully to muted
    const blockedCtx = createFakeAudioContext({ failResume: true });
    const blockedController = createHydrophoneController({
      createAudioContext: () => blockedCtx as unknown as AudioContext,
    });
    await expect(blockedController.enable()).resolves.toBe(false);
    expect(blockedController.isEnabled()).toBe(false);
  });

  it('monotonically lowers the ambient low-pass filter cutoff as Depth descends from 0m to 11,000m', async () => {
    const fakeCtx = createFakeAudioContext();
    const createAudioContext = vi.fn(() => fakeCtx as unknown as AudioContext);
    const controller = createHydrophoneController({ createAudioContext });

    // Setting depth before enable must not create AudioContext, yet applies once enabled
    controller.setDepth(6000);
    expect(createAudioContext).not.toHaveBeenCalled();

    await controller.enable();
    const lowpass = fakeCtx.filters.find((f) => f.type === 'lowpass');
    expect(lowpass).toBeDefined();
    const initial6000Hz = lowpass!.frequency.value;
    expect(initial6000Hz).toBeGreaterThan(200);
    expect(initial6000Hz).toBeLessThan(600);

    const sampleDepths = [0, 200, 1000, 4000, 6000, 11000];
    const observedCutoffs: number[] = [];
    for (const depth of sampleDepths) {
      controller.setDepth(depth);
      observedCutoffs.push(lowpass!.frequency.value);
    }

    // Surface ~1100Hz, Challenger Deep ~140Hz, strictly decreasing across all Ocean Zones
    expect(observedCutoffs[0]).toBeCloseTo(1100, 0);
    expect(observedCutoffs[observedCutoffs.length - 1]).toBeCloseTo(140, 0);
    for (let i = 1; i < observedCutoffs.length; i++) {
      expect(observedCutoffs[i]).toBeLessThan(observedCutoffs[i - 1]);
    }

    // Clamps negative and beyond-trench depths cleanly
    controller.setDepth(-500);
    expect(lowpass!.frequency.value).toBeCloseTo(1100, 0);
    controller.setDepth(20000);
    expect(lowpass!.frequency.value).toBeCloseTo(140, 0);
  });

  it('no-ops sonar ping, telemetry lock, and UI click when muted, and synthesizes acoustic cues when enabled', async () => {
    const fakeCtx = createFakeAudioContext();
    const createAudioContext = vi.fn(() => fakeCtx as unknown as AudioContext);
    const controller = createHydrophoneController({ createAudioContext });

    // Muted before enable -> must not construct AudioContext or throw
    controller.playSonarPing(1200);
    controller.playTelemetryLock();
    controller.playUiClick();
    expect(createAudioContext).not.toHaveBeenCalled();

    await controller.enable();
    const baselineOscCount = fakeCtx.oscillators.length;
    const baselineDelayCount = fakeCtx.delays.length;

    // Active Sonar Ping: ~1320Hz resonant ping with downward glide + attenuated delay echo
    controller.playSonarPing(2400);
    expect(fakeCtx.oscillators.length).toBeGreaterThan(baselineOscCount);
    expect(fakeCtx.delays.length).toBeGreaterThan(baselineDelayCount);
    const pingOsc = fakeCtx.oscillators[baselineOscCount];
    expect(pingOsc.started).toBe(true);
    expect(pingOsc.stopped).toBe(true);
    const pingInitialFreq = pingOsc.frequency.scheduled[0]?.value ?? pingOsc.frequency.value;
    expect(pingInitialFreq).toBeGreaterThanOrEqual(1280);
    expect(pingInitialFreq).toBeLessThanOrEqual(1360);
    expect(pingOsc.frequency.value).toBeLessThan(pingInitialFreq);

    // Telemetry Lock: crystalline harmonic interval (two staggered tones)
    const beforeLockOscCount = fakeCtx.oscillators.length;
    controller.playTelemetryLock();
    const lockOscs = fakeCtx.oscillators.slice(beforeLockOscCount);
    expect(lockOscs.length).toBeGreaterThanOrEqual(2);
    expect(lockOscs[0].started).toBe(true);
    expect(lockOscs[1].started).toBe(true);
    expect(lockOscs[1].startTime!).toBeGreaterThan(lockOscs[0].startTime!);

    // UI Click: crisp short instrumentation tick (< 80ms)
    const beforeClickOscCount = fakeCtx.oscillators.length;
    controller.playUiClick();
    const clickOscs = fakeCtx.oscillators.slice(beforeClickOscCount);
    expect(clickOscs).toHaveLength(1);
    expect(clickOscs[0].started).toBe(true);
    expect(clickOscs[0].stopped).toBe(true);
    expect(clickOscs[0].stopTime! - clickOscs[0].startTime!).toBeLessThan(0.08);

    // After disable, all sound triggers become no-ops again
    controller.disable();
    const oscCountWhenMuted = fakeCtx.oscillators.length;
    const delayCountWhenMuted = fakeCtx.delays.length;
    controller.playSonarPing(3000);
    controller.playTelemetryLock();
    controller.playUiClick();
    expect(fakeCtx.oscillators.length).toBe(oscCountWhenMuted);
    expect(fakeCtx.delays.length).toBe(delayCountWhenMuted);
  });

  it('gates deep hull pressure creaks strictly to Depth > 4,000m when enabled and cancels them on shallowing or disable', async () => {
    vi.useFakeTimers();
    try {
      const fakeCtx = createFakeAudioContext();
      const controller = createHydrophoneController({
        createAudioContext: () => fakeCtx as unknown as AudioContext,
      });

      await controller.enable();
      const baselineOscCount = fakeCtx.oscillators.length;

      // At or below 4,000m boundary -> never schedules hull creaks
      controller.setDepth(4000);
      vi.advanceTimersByTime(20_000);
      expect(fakeCtx.oscillators.length).toBe(baselineOscCount);

      // Descending below 4,000m -> schedules sparse metallic hull creaks
      controller.setDepth(4800);
      vi.advanceTimersByTime(12_000);
      expect(fakeCtx.oscillators.length).toBeGreaterThan(baselineOscCount);
      expect(fakeCtx.filters.some((f) => f.type === 'bandpass')).toBe(true);

      // Shallowing back to <= 4,000m cancels future hull creaks cleanly
      controller.setDepth(3500);
      const countAfterShallowing = fakeCtx.oscillators.length;
      vi.advanceTimersByTime(20_000);
      expect(fakeCtx.oscillators.length).toBe(countAfterShallowing);

      // Descending again then disabling cancels scheduled creaks cleanly
      controller.setDepth(8500);
      controller.disable();
      const countAfterDisable = fakeCtx.oscillators.length;
      vi.advanceTimersByTime(20_000);
      expect(fakeCtx.oscillators.length).toBe(countAfterDisable);
    } finally {
      vi.useRealTimers();
    }
  });

  it('cleanly stops ambient sources, cancels deep creaks, closes AudioContext, and guards post-dispose calls', async () => {
    vi.useFakeTimers();
    try {
      const fakeCtx = createFakeAudioContext();
      const createAudioContext = vi.fn(() => fakeCtx as unknown as AudioContext);
      const controller = createHydrophoneController({ createAudioContext });

      controller.setDepth(9000);
      await controller.enable();

      controller.dispose();

      expect(controller.isEnabled()).toBe(false);
      expect(fakeCtx.bufferSources[0].stopped).toBe(true);
      expect(fakeCtx.oscillators[0].stopped).toBe(true);
      expect(fakeCtx.close).toHaveBeenCalledTimes(1);
      expect(fakeCtx.state).toBe('closed');

      const oscCountAfterDispose = fakeCtx.oscillators.length;
      vi.advanceTimersByTime(20_000);
      expect(fakeCtx.oscillators.length).toBe(oscCountAfterDispose);

      // Post-dispose calls are safe no-ops and do not construct a new AudioContext
      await expect(controller.enable()).resolves.toBe(false);
      await expect(controller.toggle()).resolves.toBe(false);
      expect(createAudioContext).toHaveBeenCalledTimes(1);
      expect(() => {
        controller.setDepth(5000);
        controller.playSonarPing(5000);
        controller.playTelemetryLock();
        controller.playUiClick();
        controller.disable();
        controller.dispose();
      }).not.toThrow();
    } finally {
      vi.useRealTimers();
    }
  });

  it('aborts graph creation and stays disabled if dispose() is called during an in-flight resume()', async () => {
    let resolveResume!: () => void;
    const fakeCtx = createFakeAudioContext();
    fakeCtx.resume.mockImplementationOnce(
      () =>
        new Promise<void>((resolve) => {
          resolveResume = () => {
            fakeCtx.state = 'running';
            resolve();
          };
        }),
    );

    const controller = createHydrophoneController({
      createAudioContext: () => fakeCtx as unknown as AudioContext,
    });

    const enablePromise = controller.enable();
    controller.dispose();
    resolveResume();

    await expect(enablePromise).resolves.toBe(false);
    expect(controller.isEnabled()).toBe(false);
    expect(fakeCtx.bufferSources).toHaveLength(0);
    expect(fakeCtx.oscillators).toHaveLength(0);
    expect(fakeCtx.gains).toHaveLength(0);
    expect(fakeCtx.filters).toHaveLength(0);

    // Also aborts cleanly if disable() is called while resume() is in-flight
    let resolveDisableRace!: () => void;
    const disableRaceCtx = createFakeAudioContext();
    disableRaceCtx.resume.mockImplementationOnce(
      () =>
        new Promise<void>((resolve) => {
          resolveDisableRace = () => {
            disableRaceCtx.state = 'running';
            resolve();
          };
        }),
    );
    const disableRaceController = createHydrophoneController({
      createAudioContext: () => disableRaceCtx as unknown as AudioContext,
    });
    const enableDisablePromise = disableRaceController.enable();
    disableRaceController.disable();
    resolveDisableRace();

    await expect(enableDisablePromise).resolves.toBe(false);
    expect(disableRaceController.isEnabled()).toBe(false);
    expect(disableRaceCtx.bufferSources).toHaveLength(0);
  });
});
