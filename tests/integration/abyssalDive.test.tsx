import { StrictMode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { depthToProgress } from '../../src/domain';
import { App } from '../../src/App';

function setMatchMedia(reducedMotion: boolean) {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    configurable: true,
    value: (query: string): MediaQueryList => ({
      matches: query.includes('prefers-reduced-motion: reduce') ? reducedMotion : false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(() => false),
    }),
  });
}

describe('ABYSSAL Dive — Seam 6 Full Integration', () => {
  let scrollToSpy: ReturnType<typeof vi.fn>;
  let getContextSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    window.localStorage.clear();
    setMatchMedia(false);

    scrollToSpy = vi.fn((arg1?: number | ScrollToOptions, arg2?: number) => {
      const nextY =
        typeof arg1 === 'object' && arg1 !== null
          ? (arg1.top ?? 0)
          : typeof arg2 === 'number'
            ? arg2
            : 0;
      Object.defineProperty(window, 'scrollY', {
        writable: true,
        configurable: true,
        value: nextY,
      });
    });

    Object.defineProperty(window, 'scrollTo', {
      writable: true,
      configurable: true,
      value: scrollToSpy,
    });
    Object.defineProperty(window, 'scrollY', {
      writable: true,
      configurable: true,
      value: 0,
    });

    getContextSpy = vi
      .spyOn(HTMLCanvasElement.prototype, 'getContext')
      .mockReturnValue(null);
  });

  afterEach(() => {
    cleanup();
    getContextSpy.mockRestore();
    vi.restoreAllMocks();
  });

  it('renders the full HUD (ABYSSAL-IV, HYDROPHONE OFF, SPOTLIGHT [L] OFF, LOGGED 0 / 12, Altimeter, Trench Cross-Section Map) and BELOW THE LIGHT. Hero', () => {
    render(<App />);

    // Top telemetry HUD
    const banner = screen.getByRole('banner', { name: /submersible instrumentation/i });
    expect(within(banner).getByText('ABYSSAL-IV')).toBeInTheDocument();

    const hydrophoneButton = within(banner).getByRole('button', { name: /hydrophone/i });
    expect(hydrophoneButton).toHaveAttribute('aria-pressed', 'false');
    expect(hydrophoneButton).toHaveTextContent('OFF');

    const spotlightButton = within(banner).getByRole('button', { name: /spotlight \[l\]/i });
    expect(spotlightButton).toHaveAttribute('aria-pressed', 'false');
    expect(spotlightButton).toHaveTextContent('OFF');

    const loggedButton = within(banner).getByRole('button', { name: /logged 0 of 12/i });
    expect(loggedButton).toHaveTextContent('LOGGED 0 / 12');

    // Altimeter Rail at surface (0m)
    const altimeter = screen.getByRole('complementary', { name: /altimeter/i });
    expect(altimeter).toHaveTextContent('0m');
    expect(altimeter).toHaveTextContent('1.0 ATM');
    expect(altimeter).toHaveTextContent('24.0°C');
    expect(altimeter).toHaveTextContent('Sunlight');

    // Trench Cross-Section Map listing all 5 Ocean Zones with Sunlight active
    const trenchMap = screen.getByRole('navigation', { name: /trench cross-section map/i });
    expect(within(trenchMap).getByRole('button', { name: /sunlight/i })).toHaveAttribute(
      'aria-current',
      'location',
    );
    expect(within(trenchMap).getByRole('button', { name: /twilight/i })).toBeInTheDocument();
    expect(within(trenchMap).getByRole('button', { name: /midnight/i })).toBeInTheDocument();
    expect(within(trenchMap).getByRole('button', { name: /abyssal/i })).toBeInTheDocument();
    expect(within(trenchMap).getByRole('button', { name: /hadal/i })).toBeInTheDocument();

    // Hero opening
    expect(
      screen.getByRole('heading', { level: 1, name: 'BELOW THE LIGHT.' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/MARIANA TRENCH · 11°22'N 142°35'E · VESSEL: ABYSSAL-IV/i),
    ).toBeInTheDocument();

    // Ocean Canvas Stage mounted behind interactive layers
    expect(screen.getByTestId('ocean-webgl-canvas')).toBeInTheDocument();
    expect(screen.getByTestId('marine-snow-canvas')).toBeInTheDocument();
  });

  it('toggles Spotlight via [L] hotkey and HUD button, while ignoring [L] when Submersible Log is open or typing in an input', async () => {
    const user = userEvent.setup();
    render(<App />);

    const spotlightBtn = screen.getByRole('button', { name: /spotlight \[l\]/i });
    expect(spotlightBtn).toHaveAttribute('aria-pressed', 'false');
    expect(spotlightBtn).toHaveTextContent('OFF');

    // Pressing L toggles Spotlight ON
    await user.keyboard('l');
    expect(spotlightBtn).toHaveAttribute('aria-pressed', 'true');
    expect(spotlightBtn).toHaveTextContent('ON');

    // Pressing Shift+L toggles Spotlight back OFF
    await user.keyboard('L');
    expect(spotlightBtn).toHaveAttribute('aria-pressed', 'false');
    expect(spotlightBtn).toHaveTextContent('OFF');

    // Clicking HUD button toggles Spotlight ON
    await user.click(spotlightBtn);
    expect(spotlightBtn).toHaveAttribute('aria-pressed', 'true');
    expect(spotlightBtn).toHaveTextContent('ON');

    // Pressing L while typing inside an <input> is ignored
    const tempInput = document.createElement('input');
    document.body.appendChild(tempInput);
    tempInput.focus();
    fireEvent.keyDown(tempInput, { key: 'l' });
    expect(spotlightBtn).toHaveAttribute('aria-pressed', 'true');
    tempInput.remove();

    // Open Submersible Log for Moon Jellyfish — L hotkey must be ignored while open
    const moonJellyBtn = screen.getByRole('button', { name: /moon jellyfish/i });
    await user.click(moonJellyBtn);
    expect(document.querySelector('dialog[open]')).not.toBeNull();

    fireEvent.keyDown(window, { key: 'l' });
    expect(spotlightBtn).toHaveAttribute('aria-pressed', 'true');

    // Closing Submersible Log restores L hotkey
    const closeBtn = screen.getByRole('button', { name: /close submersible log/i });
    await user.click(closeBtn);
    expect(document.querySelector('dialog[open]')).toBeNull();

    await user.keyboard('l');
    expect(spotlightBtn).toHaveAttribute('aria-pressed', 'false');
    expect(spotlightBtn).toHaveTextContent('OFF');
  });

  it('dispatches Active Sonar Ping on open water to acquire a Telemetry Lock without misfiring on HUD or Sonar Contacts', async () => {
    vi.useFakeTimers();
    try {
      Object.defineProperty(window, 'innerWidth', {
        writable: true,
        configurable: true,
        value: 1280,
      });
      Object.defineProperty(window, 'innerHeight', {
        writable: true,
        configurable: true,
        value: 720,
      });

      const { container } = render(<App />);
      const diveRoot = container.querySelector('[data-abyssal-dive="true"]') as HTMLElement;
      expect(diveRoot).not.toBeNull();
      expect(diveRoot).toHaveAttribute('data-active-pings', '0');

      // Position Moon Jellyfish anchor inside viewport so expanding ping sweeps across it
      const moonAnchor = container.querySelector(
        '[data-contact-anchor="moon-jellyfish"]',
      ) as HTMLElement;
      expect(moonAnchor).not.toBeNull();
      vi.spyOn(moonAnchor, 'getBoundingClientRect').mockReturnValue({
        x: 320,
        y: 260,
        left: 320,
        top: 260,
        right: 500,
        bottom: 380,
        width: 180,
        height: 120,
        toJSON: () => ({}),
      });

      // Clicking HUD controls must NOT dispatch an Active Sonar Ping
      fireEvent.click(screen.getByRole('button', { name: /spotlight \[l\]/i }));
      fireEvent.click(screen.getByRole('complementary', { name: /altimeter/i }));
      fireEvent.click(screen.getByRole('navigation', { name: /trench cross-section map/i }));
      expect(diveRoot).toHaveAttribute('data-active-pings', '0');
      expect(screen.queryByRole('button', { name: /telemetry lock/i })).not.toBeInTheDocument();

      // Clicking a Sonar Contact directly opens its Submersible Log without misfiring Sonar
      fireEvent.click(screen.getByRole('button', { name: /moon jellyfish/i }));
      expect(diveRoot).toHaveAttribute('data-active-pings', '0');
      expect(document.querySelector('dialog[open]')).not.toBeNull();

      // Clicking open water while Submersible Log is open must be ignored
      fireEvent.click(diveRoot, { clientX: 520, clientY: 320, button: 0 });
      expect(diveRoot).toHaveAttribute('data-active-pings', '0');

      // Close Submersible Log, then click open water near Moon Jellyfish
      fireEvent.click(screen.getByRole('button', { name: /close submersible log/i }));
      expect(document.querySelector('dialog[open]')).toBeNull();

      // Advance past any cooldown and click open water
      act(() => {
        vi.advanceTimersByTime(400);
      });
      fireEvent.click(diveRoot, { clientX: 560, clientY: 320, button: 0 });
      expect(diveRoot).toHaveAttribute('data-active-pings', '1');

      // Advance animation frames so the expanding sonar ring intersects Moon Jellyfish
      act(() => {
        vi.advanceTimersByTime(500);
      });

      const lockReticle = screen.getByRole('button', {
        name: /Telemetry Lock: Moon Jellyfish at 85m, 11°22\.1'N 142°35\.2'E/i,
      });
      expect(lockReticle).toBeInTheDocument();
      expect(lockReticle).toHaveTextContent('LOGGED');

      // Clicking the Telemetry Lock reticle opens Moon Jellyfish's Submersible Log
      fireEvent.click(lockReticle);
      expect(document.querySelector('dialog[open]')).not.toBeNull();
      expect(
        screen.getByRole('heading', { name: 'Moon Jellyfish' }),
      ).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  it('opens Submersible Log with Anatomy Blueprint + callout pins on Specimen click, increments LOGGED 1 / 12, persists in localStorage across remount, and updates Touchdown Dive Summary', async () => {
    const user = userEvent.setup();
    const { unmount } = render(<App />);

    // Initial Touchdown summary shows 0 / 8 Specimens
    const touchdown = document.getElementById('touchdown-finale') as HTMLElement;
    expect(touchdown).not.toBeNull();
    expect(within(touchdown).getByRole('heading', { name: 'Specimens (0 / 8)' })).toBeInTheDocument();

    // Click Moon Jellyfish Specimen in the water column
    await user.click(screen.getByRole('button', { name: /Moon Jellyfish, Specimen at 85m/i }));

    // Submersible Log opens with Specimen details, custom SpecimenSvg Anatomy Blueprint, and callout pins
    const dialog = document.querySelector('dialog[open]') as HTMLDialogElement;
    expect(dialog).not.toBeNull();
    expect(within(dialog).getByRole('heading', { name: 'Moon Jellyfish' })).toBeInTheDocument();
    expect(within(dialog).getByText('Aurelia aurita')).toBeInTheDocument();
    expect(
      within(dialog).getByRole('img', { name: 'Moon Jellyfish Anatomy Blueprint' }),
    ).toBeInTheDocument();

    // Switch callout pin to Rhopalia Sensory Clubs
    const rhopaliaPin = within(dialog).getByRole('button', { name: /Rhopalia Sensory Clubs/i });
    expect(rhopaliaPin).toHaveAttribute('aria-pressed', 'false');
    await user.click(rhopaliaPin);
    expect(rhopaliaPin).toHaveAttribute('aria-pressed', 'true');
    expect(
      within(dialog).getByText(/Eight evenly spaced marginal balance organs/i),
    ).toBeInTheDocument();

    // Close Submersible Log
    await user.click(within(dialog).getByRole('button', { name: /close submersible log/i }));
    expect(document.querySelector('dialog[open]')).toBeNull();

    // HUD counter incremented to LOGGED 1 / 12 and Touchdown Dive Summary updated
    expect(screen.getByRole('button', { name: /logged 1 of 12/i })).toHaveTextContent(
      'LOGGED 1 / 12',
    );
    expect(within(touchdown).getByRole('heading', { name: 'Specimens (1 / 8)' })).toBeInTheDocument();
    expect(within(touchdown).getByRole('button', { name: /Moon Jellyfish/i })).toHaveTextContent(
      'LOGGED',
    );

    // Persisted in localStorage across full remount
    expect(window.localStorage.getItem('abyssal:dive-log:v1')).toContain('moon-jellyfish');

    unmount();
    render(<App />);

    expect(screen.getByRole('button', { name: /logged 1 of 12/i })).toHaveTextContent(
      'LOGGED 1 / 12',
    );
    const remountedTouchdown = document.getElementById('touchdown-finale') as HTMLElement;
    expect(
      within(remountedTouchdown).getByRole('heading', { name: 'Specimens (1 / 8)' }),
    ).toBeInTheDocument();

    // Logged entry in Touchdown can re-open its Submersible Log
    await user.click(within(remountedTouchdown).getByRole('button', { name: /Moon Jellyfish/i }));
    const reopenedDialog = document.querySelector('dialog[open]') as HTMLDialogElement;
    expect(reopenedDialog).not.toBeNull();
    expect(within(reopenedDialog).getByRole('heading', { name: 'Moon Jellyfish' })).toBeInTheDocument();
  });

  it('resets Dive Log back to 0 / 12, glides to Ocean Zones & Ascend to Surface cleanly, auto-engages Spotlight below 1,000m, and cancels glide on manual wheel input', async () => {
    const user = userEvent.setup();

    // Seed localStorage with one logged Specimen before mounting
    window.localStorage.setItem('abyssal:dive-log:v1', JSON.stringify(['moon-jellyfish']));
    setMatchMedia(true); // Reduced motion -> immediate deterministic scroll jump

    const { container, unmount } = render(<App />);

    // Give scroll container measurable height so scroll math uses realistic document distance
    const mainEl = container.querySelector('main') as HTMLElement;
    const scrollContainer = mainEl.parentElement as HTMLElement;
    Object.defineProperty(window, 'innerHeight', {
      writable: true,
      configurable: true,
      value: 800,
    });
    vi.spyOn(scrollContainer, 'getBoundingClientRect').mockReturnValue({
      x: 0,
      y: 0,
      left: 0,
      top: 0,
      right: 1280,
      bottom: 8000,
      width: 1280,
      height: 8000,
      toJSON: () => ({}),
    });
    Object.defineProperty(scrollContainer, 'offsetHeight', {
      configurable: true,
      value: 8000,
    });
    Object.defineProperty(document.documentElement, 'scrollHeight', {
      configurable: true,
      value: 8000,
    });

    // Starts with 1 / 12 from localStorage
    expect(screen.getByRole('button', { name: /logged 1 of 12/i })).toHaveTextContent(
      'LOGGED 1 / 12',
    );

    // Clicking Reset Dive Log resets HUD & Touchdown back to 0 / 12 and clears localStorage
    await user.click(screen.getByRole('button', { name: /reset dive log/i }));
    expect(screen.getByRole('button', { name: /logged 0 of 12/i })).toHaveTextContent(
      'LOGGED 0 / 12',
    );
    expect(window.localStorage.getItem('abyssal:dive-log:v1')).toBeNull();
    const touchdown = document.getElementById('touchdown-finale') as HTMLElement;
    expect(within(touchdown).getByRole('heading', { name: 'Specimens (0 / 8)' })).toBeInTheDocument();

    // Clicking Midnight on Trench Cross-Section Map dives cleanly past the 1,000m boundary
    // (+2px positive bias prevents integer rounding back into 999.9m Twilight) and auto-engages Spotlight
    const zoneLiveRegion = screen.getByTestId('ocean-zone-live-region');
    expect(zoneLiveRegion).toHaveAttribute('aria-live', 'polite');
    expect(zoneLiveRegion).toHaveTextContent('');

    const trenchMap = screen.getByRole('navigation', { name: /trench cross-section map/i });
    await user.click(within(trenchMap).getByRole('button', { name: /midnight/i }));

    expect(scrollToSpy).toHaveBeenCalled();
    const lastDiveY = window.scrollY;
    // Midnight starts at progress 0.36 of 7200px scrollable distance = 2592px, plus +2px boundary bias -> 2594px
    expect(lastDiveY).toBeGreaterThanOrEqual(2594);

    const diveRoot = container.querySelector('[data-abyssal-dive="true"]') as HTMLElement;
    expect(diveRoot).toHaveAttribute('data-ocean-zone', 'midnight');

    const altimeter = screen.getByRole('complementary', { name: /altimeter/i });
    expect(altimeter).toHaveTextContent('Midnight');
    expect(altimeter.textContent).toMatch(/1,00\d\s*m/);

    expect(zoneLiveRegion.textContent).toMatch(/Entered Midnight Zone, 1,00\d meters\./);

    const spotlightBtn = screen.getByRole('button', { name: /spotlight \[l\]/i });
    expect(spotlightBtn).toHaveAttribute('aria-pressed', 'true');
    expect(spotlightBtn).toHaveTextContent('ON');
    expect(spotlightBtn).toHaveTextContent('AUTO');

    // Clicking Ascend to Surface returns to 0m (Sunlight) and announces zone transition cleanly
    await user.click(screen.getByRole('button', { name: /ascend to surface/i }));
    expect(window.scrollY).toBe(0);
    expect(diveRoot).toHaveAttribute('data-ocean-zone', 'sunlight');
    expect(altimeter).toHaveTextContent('0m');
    expect(altimeter).toHaveTextContent('Sunlight');
    expect(zoneLiveRegion).toHaveTextContent('Entered Sunlight Zone, 0 meters.');
    expect(spotlightBtn).toHaveAttribute('aria-pressed', 'false');

    // Verify smooth GSAP camera glide starts and cancels gracefully on manual wheel input
    unmount();
    setMatchMedia(false);
    scrollToSpy.mockClear();

    const { container: smoothContainer } = render(<App />);
    const smoothScrollContainer = smoothContainer.querySelector('main')?.parentElement as HTMLElement;
    vi.spyOn(smoothScrollContainer, 'getBoundingClientRect').mockReturnValue({
      x: 0,
      y: 0,
      left: 0,
      top: 0,
      right: 1280,
      bottom: 8000,
      width: 1280,
      height: 8000,
      toJSON: () => ({}),
    });
    Object.defineProperty(smoothScrollContainer, 'offsetHeight', {
      configurable: true,
      value: 8000,
    });

    const smoothMap = screen.getByRole('navigation', { name: /trench cross-section map/i });
    await user.click(within(smoothMap).getByRole('button', { name: /hadal/i }));

    // Allow smooth GSAP glide to tick at least once before user wheel interruption
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 60));
    });
    expect(scrollToSpy).toHaveBeenCalled();

    // Simulate user manual wheel interruption mid-glide
    act(() => {
      fireEvent.wheel(window, { deltaY: -120 });
    });
    const callsAtInterrupt = scrollToSpy.mock.calls.length;

    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 120));
    });
    expect(scrollToSpy.mock.calls.length).toBe(callsAtInterrupt);
  });

  it('keeps Hydrophone muted by default and toggles ON/OFF cleanly under React StrictMode', async () => {
    const user = userEvent.setup();
    const audioParamStub = () => ({
      value: 0,
      setValueAtTime: vi.fn(),
      linearRampToValueAtTime: vi.fn(),
      exponentialRampToValueAtTime: vi.fn(),
      setTargetAtTime: vi.fn(),
      cancelScheduledValues: vi.fn(),
    });
    const nodeStub = () => ({
      connect: vi.fn(),
      disconnect: vi.fn(),
    });
    const createMockAudioContext = vi.fn(function MockAudioContext() {
      const ctx = {
        state: 'suspended' as AudioContextState,
        currentTime: 0,
        sampleRate: 48000,
        destination: nodeStub(),
        resume: vi.fn(async () => {
          ctx.state = 'running';
        }),
        suspend: vi.fn(async () => {
          ctx.state = 'suspended';
        }),
        close: vi.fn(async () => {
          ctx.state = 'closed';
        }),
        createGain: vi.fn(() => ({ ...nodeStub(), gain: audioParamStub() })),
        createBiquadFilter: vi.fn(() => ({
          ...nodeStub(),
          type: 'lowpass',
          frequency: audioParamStub(),
          Q: audioParamStub(),
        })),
        createOscillator: vi.fn(() => ({
          ...nodeStub(),
          type: 'sine',
          frequency: audioParamStub(),
          start: vi.fn(),
          stop: vi.fn(),
        })),
        createBuffer: vi.fn((_c: number, length: number) => ({
          getChannelData: () => new Float32Array(length),
        })),
        createBufferSource: vi.fn(() => ({
          ...nodeStub(),
          buffer: null,
          loop: false,
          start: vi.fn(),
          stop: vi.fn(),
        })),
        createDelay: vi.fn(() => ({ ...nodeStub(), delayTime: audioParamStub() })),
      };
      return ctx;
    });

    const originalAudioContext = window.AudioContext;
    Object.defineProperty(window, 'AudioContext', {
      configurable: true,
      writable: true,
      value: createMockAudioContext,
    });

    try {
      render(
        <StrictMode>
          <App />
        </StrictMode>,
      );

      // Strictly muted by default: AudioContext is NOT constructed before user opt-in
      expect(createMockAudioContext).not.toHaveBeenCalled();

      const hydrophoneBtn = screen.getByRole('button', { name: /hydrophone/i });
      expect(hydrophoneBtn).toHaveAttribute('aria-pressed', 'false');
      expect(hydrophoneBtn).toHaveTextContent('OFF');

      // Opt-in enables Hydrophone cleanly even after StrictMode double-mount
      await user.click(hydrophoneBtn);
      expect(createMockAudioContext).toHaveBeenCalledTimes(1);
      expect(hydrophoneBtn).toHaveAttribute('aria-pressed', 'true');
      expect(hydrophoneBtn).toHaveTextContent('ON');

      // Clicking again mutes Hydrophone cleanly
      await user.click(hydrophoneBtn);
      expect(hydrophoneBtn).toHaveAttribute('aria-pressed', 'false');
      expect(hydrophoneBtn).toHaveTextContent('OFF');
    } finally {
      Object.defineProperty(window, 'AudioContext', {
        configurable: true,
        writable: true,
        value: originalAudioContext,
      });
    }
  });

  it('positions Hadal contacts above Touchdown Finale without overlap, frames Trieste marker on Dive to 10,916m, and registers onScrubComplete to clear scrollVelocity', async () => {
    const user = userEvent.setup();
    setMatchMedia(false);

    const { container, unmount } = render(<App />);

    // 0-6,000m contacts stay 1:1 with canonical depthToProgress
    const moonAnchor = container.querySelector(
      '[data-contact-anchor="moon-jellyfish"]',
    ) as HTMLElement;
    const smokerAnchor = container.querySelector(
      '[data-contact-anchor="black-smoker-vent"]',
    ) as HTMLElement;
    expect(parseFloat(moonAnchor.style.top)).toBeCloseTo(depthToProgress(85) * 100, 3);
    expect(parseFloat(smokerAnchor.style.top)).toBeCloseTo(depthToProgress(5650) * 100, 3);

    // Hadal contacts map cleanly into open Hadal water [81.5%, 87.5%] above #touchdown-finale
    const snailfishAnchor = container.querySelector(
      '[data-contact-anchor="mariana-snailfish"]',
    ) as HTMLElement;
    const triesteAnchor = container.querySelector(
      '[data-contact-anchor="trieste-1960-marker"]',
    ) as HTMLElement;
    const snailfishTop = parseFloat(snailfishAnchor.style.top);
    const triesteTop = parseFloat(triesteAnchor.style.top);
    expect(snailfishTop).toBeGreaterThanOrEqual(81.5);
    expect(snailfishTop).toBeLessThan(triesteTop);
    expect(triesteTop).toBeLessThanOrEqual(87.5);

    // ScrollTrigger damped scrub registers onScrubComplete so stationary scrollVelocity resets to 0
    const activeTriggers = ScrollTrigger.getAll();
    expect(activeTriggers.length).toBeGreaterThan(0);
    expect(typeof activeTriggers[0]?.vars.onScrubComplete).toBe('function');

    // Clicking "Dive to 10,916m" under reduced motion frames trieste-1960-marker cleanly (not bottom edge 100%)
    unmount();
    setMatchMedia(true);
    scrollToSpy.mockClear();

    const { container: reducedContainer } = render(<App />);
    const scrollContainer = reducedContainer.querySelector('main')?.parentElement as HTMLElement;
    Object.defineProperty(window, 'innerHeight', {
      writable: true,
      configurable: true,
      value: 800,
    });
    vi.spyOn(scrollContainer, 'getBoundingClientRect').mockReturnValue({
      x: 0,
      y: 0,
      left: 0,
      top: 0,
      right: 1280,
      bottom: 8000,
      width: 1280,
      height: 8000,
      toJSON: () => ({}),
    });
    Object.defineProperty(scrollContainer, 'offsetHeight', {
      configurable: true,
      value: 8000,
    });

    const triesteInReduced = reducedContainer.querySelector(
      '[data-contact-anchor="trieste-1960-marker"]',
    ) as HTMLElement;
    // Simulate laid-out document offsetTop at ~87.4% of 8000px = 6992px
    Object.defineProperty(triesteInReduced, 'offsetTop', {
      configurable: true,
      value: 6992,
    });

    await user.click(screen.getByRole('button', { name: /Dive to 10,916m/i }));
    // Centers trieste-1960-marker in 800px viewport: 6992 - 400 = 6592px (cleanly above maxScroll 7200px)
    expect(window.scrollY).toBeGreaterThanOrEqual(6200);
    expect(window.scrollY).toBeLessThanOrEqual(6700);
  });
});
