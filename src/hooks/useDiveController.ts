import type React from 'react';
import { useCallback, useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  SONAR_CONTACTS,
  createSonarEngineState,
  depthToProgress,
  getOceanZoneById,
  interpolateDepthPalette,
  scrollProgressToTelemetry,
  stepSonarState,
  triggerSonarPing,
  type HydrophoneController,
  type OceanVisualState,
  type OceanZoneId,
  type PointerSpotlightState,
  type SonarContactId,
  type SonarEngineState,
  type SonarTargetDescriptor,
  type TelemetryLock,
  type TelemetryReading,
} from '../domain';
import { createHydrophoneController } from '../engine/hydrophoneAudio';

gsap.registerPlugin(ScrollTrigger);

const DEFAULT_SPOTLIGHT_X = 0.5;
const DEFAULT_SPOTLIGHT_Y = 0.48;
const DEFAULT_SPOTLIGHT_RADIUS = 0.28;
const TOUCH_IDLE_SWEEP_DELAY_MS = 1800;
const NO_SONAR_SELECTOR = '[data-no-sonar="true"], dialog, button, a, input, [role="button"]';
const HADAL_START_PROGRESS = 0.8;
const HADAL_FIELD_MIN_PROGRESS = 0.815;
const HADAL_FIELD_MAX_PROGRESS = 0.875;

/**
 * Keeps 0–6,000m (Sunlight through Abyssal) 1:1 with canonical depthToProgress(),
 * and maps Hadal contact anchors (6,000–11,000m) into the open Hadal water column
 * [0.815, 0.875] cleanly above #touchdown-finale so deep contacts never overlap Touchdown controls.
 */
export function mapContactDepthToFieldProgress(depthMeters: number): number {
  const raw = depthToProgress(depthMeters);
  if (raw <= HADAL_START_PROGRESS) {
    return raw;
  }
  const hadalFraction = (raw - HADAL_START_PROGRESS) / (1 - HADAL_START_PROGRESS);
  return (
    HADAL_FIELD_MIN_PROGRESS +
    hadalFraction * (HADAL_FIELD_MAX_PROGRESS - HADAL_FIELD_MIN_PROGRESS)
  );
}

function collectSonarTargets(
  targetElements: ReadonlyMap<SonarContactId, HTMLElement>,
): SonarTargetDescriptor[] {
  if (typeof window === 'undefined' || targetElements.size === 0) {
    return [];
  }
  const vw = Math.max(window.innerWidth || 1280, 1);
  const vh = Math.max(window.innerHeight || 720, 1);
  const targets: SonarTargetDescriptor[] = [];

  for (const contact of SONAR_CONTACTS) {
    const el = targetElements.get(contact.id);
    if (!el) {
      continue;
    }
    const rect = el.getBoundingClientRect();
    const hasSize = rect.width > 0 || rect.height > 0;
    const inViewport =
      hasSize &&
      rect.bottom >= -48 &&
      rect.top <= vh + 48 &&
      rect.right >= -48 &&
      rect.left <= vw + 48;
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    const hitRadiusNormalized = clamp(
      Math.hypot(rect.width, rect.height) / (2 * Math.max(vw, vh)),
      0.06,
      0.18,
    );

    targets.push({
      contactId: contact.id,
      kind: contact.kind,
      name: contact.name,
      depthMeters: contact.depthMeters,
      coordinates: contact.coordinates,
      xNormalized: clamp(cx / vw, 0, 1),
      yNormalized: clamp(cy / vh, 0, 1),
      hitRadiusNormalized,
      inViewport,
    });
  }

  return targets;
}

function didLocksChange(
  prevLocks: readonly TelemetryLock[],
  nextLocks: readonly TelemetryLock[],
): boolean {
  if (prevLocks.length !== nextLocks.length) {
    return true;
  }
  for (let i = 0; i < prevLocks.length; i += 1) {
    const prev = prevLocks[i];
    const next = nextLocks[i];
    if (
      prev.contactId !== next.contactId ||
      prev.isLogged !== next.isLogged
    ) {
      return true;
    }
  }
  return false;
}

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

function getElementDocumentTop(element: HTMLElement): number {
  let top = 0;
  let curr: HTMLElement | null = element;
  while (curr) {
    top += curr.offsetTop;
    curr = curr.offsetParent instanceof HTMLElement ? curr.offsetParent : null;
  }
  return Math.max(0, top);
}

function getScrollTrackMetrics(container: HTMLElement | null): {
  startY: number;
  maxScroll: number;
} {
  if (typeof window === 'undefined') {
    return { startY: 0, maxScroll: 0 };
  }
  const viewportHeight = Math.max(window.innerHeight || 720, 1);
  if (container) {
    const startY = getElementDocumentTop(container);
    const rect = container.getBoundingClientRect();
    const containerHeight = Math.max(rect.height, container.offsetHeight);
    const maxScroll = Math.max(0, containerHeight - viewportHeight);
    if (maxScroll > 0) {
      return { startY, maxScroll };
    }
  }
  const docHeight = document.documentElement?.scrollHeight ?? 0;
  return {
    startY: 0,
    maxScroll: Math.max(0, docHeight - viewportHeight),
  };
}

function safeScrollToY(y: number): void {
  if (typeof window === 'undefined' || typeof window.scrollTo !== 'function') {
    return;
  }
  window.scrollTo(0, Math.max(0, y));
}

function nowMs(): number {
  if (typeof performance !== 'undefined' && typeof performance.now === 'function') {
    return performance.now();
  }
  return Date.now();
}

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  const tag = target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
    return true;
  }
  return target.isContentEditable || target.closest('[contenteditable="true"]') !== null;
}

function computeSpotlightFlags(
  autoSpotlightZone: boolean,
  manualOverride: boolean | null,
): Pick<PointerSpotlightState, 'isOn' | 'autoEngaged' | 'intensity' | 'manualOverride'> {
  const normalizedOverride =
    manualOverride !== null && manualOverride === autoSpotlightZone ? null : manualOverride;
  const isOn = normalizedOverride !== null ? normalizedOverride : autoSpotlightZone;
  const autoEngaged = autoSpotlightZone && isOn && normalizedOverride !== false;
  return {
    isOn,
    autoEngaged,
    intensity: isOn ? 1 : 0,
    manualOverride: normalizedOverride,
  };
}

export function depthToCausticIntensity(depthMeters: number): number {
  if (depthMeters <= 0) return 1;
  if (depthMeters >= 1000) return 0;
  return Math.pow(1 - depthMeters / 1000, 1.65);
}

export function depthToMarineSnowDensity(depthMeters: number): number {
  const ratio = clamp(depthMeters / 11000, 0, 1);
  return clamp(0.92 - 0.64 * Math.pow(ratio, 0.72), 0.28, 0.92);
}

function readReducedMotionPreference(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function readCoarsePointerPreference(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(hover: none) and (pointer: coarse)').matches;
}

function buildVisualState(
  telemetry: TelemetryReading,
  spotlight: PointerSpotlightState,
  sonarState: SonarEngineState,
  scrollVelocity: number,
  reducedMotion: boolean,
): OceanVisualState {
  return {
    depthMeters: telemetry.depthMeters,
    progress: telemetry.progress,
    zoneId: telemetry.zoneId,
    palette: interpolateDepthPalette(telemetry.depthMeters),
    darknessFactor: telemetry.darknessFactor,
    causticIntensity: depthToCausticIntensity(telemetry.depthMeters),
    marineSnowDensity: depthToMarineSnowDensity(telemetry.depthMeters),
    spotlight,
    activePings: sonarState.pings,
    scrollVelocity,
    reducedMotion,
  };
}

export interface UseDiveControllerOptions {
  readonly scrollContainerRef: React.RefObject<HTMLElement | null>;
  readonly loggedIds: ReadonlySet<SonarContactId>;
  readonly isLogOpen: boolean;
}

export interface UseDiveControllerResult {
  readonly telemetry: TelemetryReading;
  readonly visualState: OceanVisualState;
  readonly visualStateRef: React.MutableRefObject<OceanVisualState>;
  readonly spotlight: PointerSpotlightState;
  readonly sonarState: SonarEngineState;
  readonly reducedMotion: boolean;
  readonly hydrophoneEnabled: boolean;
  readonly toggleHydrophone: () => Promise<boolean>;
  readonly toggleSpotlight: () => void;
  readonly playUiClick: () => void;
  readonly handleOpenWaterClick: (event: React.MouseEvent<HTMLElement>) => void;
  readonly registerTargetElements: (map: ReadonlyMap<SonarContactId, HTMLElement>) => void;
  readonly diveToZone: (zoneId: OceanZoneId) => void;
  readonly diveToDepth: (depthMeters: number) => void;
  readonly jumpToTouchdown: () => void;
  readonly ascendToSurface: () => void;
}

export function useDiveController({
  scrollContainerRef,
  loggedIds,
  isLogOpen,
}: UseDiveControllerOptions): UseDiveControllerResult {
  const [reducedMotion, setReducedMotion] = useState<boolean>(readReducedMotionPreference);
  const [telemetry, setTelemetry] = useState<TelemetryReading>(() => scrollProgressToTelemetry(0));
  const [spotlight, setSpotlight] = useState<PointerSpotlightState>(() => ({
    xNormalized: DEFAULT_SPOTLIGHT_X,
    yNormalized: DEFAULT_SPOTLIGHT_Y,
    isOn: false,
    manualOverride: null,
    autoEngaged: false,
    intensity: 0,
    radiusNormalized: DEFAULT_SPOTLIGHT_RADIUS,
    isTouchSweepMode: readCoarsePointerPreference(),
  }));
  const [sonarState, setSonarState] = useState<SonarEngineState>(() => createSonarEngineState());
  const [hydrophoneEnabled, setHydrophoneEnabled] = useState<boolean>(false);

  const hydrophoneRef = useRef<HydrophoneController | null>(null);
  const telemetryRef = useRef<TelemetryReading>(telemetry);
  const spotlightRef = useRef<PointerSpotlightState>(spotlight);
  const sonarStateRef = useRef<SonarEngineState>(sonarState);
  const loggedIdsRef = useRef<ReadonlySet<SonarContactId>>(loggedIds);
  const targetElementsRef = useRef<ReadonlyMap<SonarContactId, HTMLElement>>(new Map());
  const sonarRafRef = useRef<number | null>(null);
  const activeGlideRef = useRef<gsap.core.Tween | null>(null);
  const reducedMotionRef = useRef<boolean>(reducedMotion);
  const isLogOpenRef = useRef<boolean>(isLogOpen);
  const pointerTargetRef = useRef<{ x: number; y: number }>({
    x: DEFAULT_SPOTLIGHT_X,
    y: DEFAULT_SPOTLIGHT_Y,
  });
  const lastTouchAtMsRef = useRef<number>(0);

  isLogOpenRef.current = isLogOpen;
  reducedMotionRef.current = reducedMotion;
  loggedIdsRef.current = loggedIds;

  const [visualState, setVisualState] = useState<OceanVisualState>(() =>
    buildVisualState(telemetry, spotlight, sonarState, 0, reducedMotion),
  );
  const visualStateRef = useRef<OceanVisualState>(visualState);

  const commitSpotlight = useCallback(
    (nextSpotlight: PointerSpotlightState, syncReactState = true) => {
      spotlightRef.current = nextSpotlight;
      visualStateRef.current = {
        ...visualStateRef.current,
        spotlight: nextSpotlight,
      };
      if (syncReactState) {
        setSpotlight(nextSpotlight);
      }
    },
    [],
  );

  useEffect(() => {
    telemetryRef.current = telemetry;
    const nextVisual = buildVisualState(
      telemetry,
      spotlightRef.current,
      sonarStateRef.current,
      visualStateRef.current.scrollVelocity,
      reducedMotion,
    );
    visualStateRef.current = nextVisual;
    setVisualState(nextVisual);
  }, [telemetry, spotlight, sonarState, reducedMotion]);

  // Keep active Telemetry Lock `isLogged` badges immediately in sync when Dive Log changes
  useEffect(() => {
    const curr = sonarStateRef.current;
    if (curr.locks.length === 0) {
      return;
    }
    let changed = false;
    const updatedLocks = curr.locks.map((lock) => {
      const nextIsLogged = loggedIds.has(lock.contactId);
      if (nextIsLogged !== lock.isLogged) {
        changed = true;
        return { ...lock, isLogged: nextIsLogged };
      }
      return lock;
    });
    if (changed) {
      const nextState: SonarEngineState = { ...curr, locks: updatedLocks };
      sonarStateRef.current = nextState;
      setSonarState(nextState);
    }
  }, [loggedIds]);

  // Dynamically track prefers-reduced-motion media query
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const handleChange = (event: MediaQueryListEvent) => {
      reducedMotionRef.current = event.matches;
      setReducedMotion(event.matches);
    };

    setReducedMotion(mediaQuery.matches);
    if (typeof mediaQuery.addEventListener === 'function') {
      mediaQuery.addEventListener('change', handleChange);
      return () => mediaQuery.removeEventListener('change', handleChange);
    }
    mediaQuery.addListener(handleChange);
    return () => mediaQuery.removeListener(handleChange);
  }, []);

  // Create Hydrophone controller on mount (StrictMode-safe) and dispose cleanly on unmount
  useEffect(() => {
    const hydrophone = createHydrophoneController();
    hydrophone.setDepth(telemetryRef.current.depthMeters);
    hydrophoneRef.current = hydrophone;
    return () => {
      hydrophone.dispose();
      if (hydrophoneRef.current === hydrophone) {
        hydrophoneRef.current = null;
      }
      setHydrophoneEnabled(false);
    };
  }, []);

  // Sync Hydrophone depth continuously as Dive descends/ascends
  useEffect(() => {
    hydrophoneRef.current?.setDepth(telemetry.depthMeters);
  }, [telemetry.depthMeters]);

  const applyScrollProgress = useCallback(
    (progress: number, velocity: number) => {
      const clamped = clamp(progress, 0, 1);
      const progressChanged = Math.abs(clamped - telemetryRef.current.progress) >= 0.0001;
      const velocityChanged =
        Math.abs(velocity - visualStateRef.current.scrollVelocity) >= 0.5 ||
        (velocity === 0 && visualStateRef.current.scrollVelocity !== 0);

      if (!progressChanged && !velocityChanged) {
        return;
      }

      const nextTelemetry = progressChanged
        ? scrollProgressToTelemetry(clamped)
        : telemetryRef.current;
      telemetryRef.current = nextTelemetry;

      const currSpot = spotlightRef.current;
      const flags = computeSpotlightFlags(
        nextTelemetry.autoSpotlightZone,
        currSpot.manualOverride,
      );
      const spotChanged =
        flags.isOn !== currSpot.isOn ||
        flags.autoEngaged !== currSpot.autoEngaged ||
        flags.manualOverride !== currSpot.manualOverride;

      const nextSpot = spotChanged ? { ...currSpot, ...flags } : currSpot;
      if (spotChanged) {
        spotlightRef.current = nextSpot;
        setSpotlight(nextSpot);
      }

      visualStateRef.current = buildVisualState(
        nextTelemetry,
        nextSpot,
        sonarStateRef.current,
        velocity,
        reducedMotionRef.current,
      );

      if (progressChanged) {
        setTelemetry(nextTelemetry);
      }
    },
    [],
  );

  // GSAP ScrollTrigger damped scrubbing across expedition scroll container
  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container || typeof window === 'undefined') {
      return;
    }

    if (reducedMotion) {
      const trigger = ScrollTrigger.create({
        trigger: container,
        start: 'top top',
        end: 'bottom bottom',
        invalidateOnRefresh: true,
        onUpdate: (self) => {
          applyScrollProgress(self.progress, 0);
        },
      });
      if (trigger.progress > 0) {
        applyScrollProgress(trigger.progress, 0);
      }
      return () => {
        trigger.kill();
      };
    }

    const scrubProxy = { progress: telemetryRef.current.progress };
    let scrubTrigger: ScrollTrigger | null = null;
    const tween = gsap.fromTo(
      scrubProxy,
      { progress: 0 },
      {
        progress: 1,
        ease: 'none',
        scrollTrigger: {
          trigger: container,
          start: 'top top',
          end: 'bottom bottom',
          scrub: 0.6,
          invalidateOnRefresh: true,
          onUpdate: (self) => {
            scrubTrigger = self;
          },
          onScrubComplete: () => {
            applyScrollProgress(scrubProxy.progress, 0);
          },
        },
        onUpdate: () => {
          const velocity = scrubTrigger ? scrubTrigger.getVelocity() : 0;
          applyScrollProgress(scrubProxy.progress, velocity);
        },
      },
    );
    scrubTrigger = tween.scrollTrigger ?? scrubTrigger;

    return () => {
      tween.scrollTrigger?.kill();
      tween.kill();
    };
  }, [scrollContainerRef, reducedMotion, applyScrollProgress]);

  const toggleHydrophone = useCallback(async () => {
    const hydrophone = hydrophoneRef.current;
    if (!hydrophone) {
      return false;
    }
    const next = await hydrophone.toggle();
    setHydrophoneEnabled(next);
    if (next) {
      hydrophone.playUiClick();
    }
    return next;
  }, []);

  const playUiClick = useCallback(() => {
    hydrophoneRef.current?.playUiClick();
  }, []);

  const toggleSpotlight = useCallback(() => {
    const curr = spotlightRef.current;
    const autoZone = telemetryRef.current.autoSpotlightZone;
    const nextIsOn = !curr.isOn;
    const nextOverride = nextIsOn === autoZone ? null : nextIsOn;
    const flags = computeSpotlightFlags(autoZone, nextOverride);
    commitSpotlight({ ...curr, ...flags }, true);
    hydrophoneRef.current?.playUiClick();
  }, [commitSpotlight]);

  // Global [L] hotkey for Spotlight (ignored in inputs/textareas or while Submersible Log is open)
  useEffect(() => {
    if (typeof window === 'undefined') {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.repeat || event.ctrlKey || event.metaKey || event.altKey) {
        return;
      }
      if (event.key !== 'l' && event.key !== 'L') {
        return;
      }
      if (isLogOpenRef.current || document.querySelector('dialog[open]') !== null) {
        return;
      }
      if (isEditableElement(event.target)) {
        return;
      }
      event.preventDefault();
      toggleSpotlight();
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [toggleSpotlight]);

  // Smooth Spotlight desktop pointer tracking & touch drag / autonomous sweep fallback
  useEffect(() => {
    if (typeof window === 'undefined') {
      return;
    }

    let rafId: number | null = null;
    let lastReactSyncX = spotlightRef.current.xNormalized;
    let lastReactSyncY = spotlightRef.current.yNormalized;

    const stepSpotlightLoop = (frameTimeMs: number) => {
      rafId = null;
      const curr = spotlightRef.current;
      const reduced = reducedMotionRef.current;
      let targetX = pointerTargetRef.current.x;
      let targetY = pointerTargetRef.current.y;
      let shouldContinue = false;

      if (curr.isTouchSweepMode && curr.isOn) {
        const idleMs = nowMs() - lastTouchAtMsRef.current;
        if (idleMs >= TOUCH_IDLE_SWEEP_DELAY_MS) {
          if (reduced) {
            targetX = DEFAULT_SPOTLIGHT_X;
            targetY = DEFAULT_SPOTLIGHT_Y;
          } else {
            const t = frameTimeMs * 0.001;
            targetX = clamp(DEFAULT_SPOTLIGHT_X + 0.24 * Math.sin(t * 0.42), 0.14, 0.86);
            targetY = clamp(DEFAULT_SPOTLIGHT_Y + 0.16 * Math.sin(t * 0.27), 0.18, 0.82);
            shouldContinue = true;
          }
        } else {
          shouldContinue = true;
        }
      }

      const dx = targetX - curr.xNormalized;
      const dy = targetY - curr.yNormalized;
      const distance = Math.hypot(dx, dy);

      if (distance > 0.0015) {
        const factor = reduced ? 1 : 0.22;
        const nextX = reduced ? targetX : curr.xNormalized + dx * factor;
        const nextY = reduced ? targetY : curr.yNormalized + dy * factor;
        const movedSinceReactSync = Math.hypot(
          nextX - lastReactSyncX,
          nextY - lastReactSyncY,
        );
        const shouldSyncReact = movedSinceReactSync > 0.012 || distance <= 0.005;
        if (shouldSyncReact) {
          lastReactSyncX = nextX;
          lastReactSyncY = nextY;
        }
        commitSpotlight(
          {
            ...curr,
            xNormalized: nextX,
            yNormalized: nextY,
          },
          shouldSyncReact,
        );
        if (!reduced && distance > 0.003) {
          shouldContinue = true;
        }
      }

      if (shouldContinue) {
        rafId = window.requestAnimationFrame(stepSpotlightLoop);
      }
    };

    const ensureLoop = () => {
      if (rafId === null) {
        rafId = window.requestAnimationFrame(stepSpotlightLoop);
      }
    };

    const updateTargetFromClient = (clientX: number, clientY: number, isTouch: boolean) => {
      const vw = Math.max(window.innerWidth || 1280, 1);
      const vh = Math.max(window.innerHeight || 720, 1);
      pointerTargetRef.current = {
        x: clamp(clientX / vw, 0, 1),
        y: clamp(clientY / vh, 0, 1),
      };

      const curr = spotlightRef.current;
      if (isTouch) {
        lastTouchAtMsRef.current = nowMs();
        if (!curr.isTouchSweepMode) {
          commitSpotlight({ ...curr, isTouchSweepMode: true }, true);
        }
      } else if (curr.isTouchSweepMode) {
        commitSpotlight({ ...curr, isTouchSweepMode: false }, true);
      }

      ensureLoop();
    };

    const handlePointerMove = (event: PointerEvent) => {
      updateTargetFromClient(event.clientX, event.clientY, event.pointerType === 'touch');
    };

    const handlePointerDown = (event: PointerEvent) => {
      if (event.pointerType === 'touch') {
        updateTargetFromClient(event.clientX, event.clientY, true);
      }
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerdown', handlePointerDown, { passive: true });

    if (spotlightRef.current.isTouchSweepMode && spotlightRef.current.isOn) {
      ensureLoop();
    }

    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerdown', handlePointerDown);
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, [commitSpotlight, spotlight.isOn, spotlight.isTouchSweepMode, reducedMotion]);

  const stepSonarLoop = useCallback(() => {
    sonarRafRef.current = null;
    const prev = sonarStateRef.current;
    if (prev.pings.length === 0 && prev.locks.length === 0) {
      return;
    }

    const targets = collectSonarTargets(targetElementsRef.current);
    const viewportWidth =
      typeof window !== 'undefined' && window.innerWidth > 0 ? window.innerWidth : undefined;
    const viewportHeight =
      typeof window !== 'undefined' && window.innerHeight > 0 ? window.innerHeight : undefined;
    const stepInput: Parameters<typeof stepSonarState>[1] & {
      readonly viewportWidth?: number;
      readonly viewportHeight?: number;
    } = {
      nowMs: nowMs(),
      targets,
      loggedIds: loggedIdsRef.current,
      viewportWidth,
      viewportHeight,
    };
    const { state: nextState, newlyLocked } = stepSonarState(prev, stepInput);

    for (let i = 0; i < newlyLocked.length; i += 1) {
      hydrophoneRef.current?.playTelemetryLock();
    }

    sonarStateRef.current = nextState;
    visualStateRef.current = {
      ...visualStateRef.current,
      activePings: nextState.pings,
    };

    const pingCountChanged = prev.pings.length !== nextState.pings.length;
    const locksChanged = newlyLocked.length > 0 || didLocksChange(prev.locks, nextState.locks);
    if (pingCountChanged || locksChanged) {
      setSonarState(nextState);
    }

    if (
      typeof window !== 'undefined' &&
      (nextState.pings.length > 0 || nextState.locks.length > 0)
    ) {
      sonarRafRef.current = window.requestAnimationFrame(stepSonarLoop);
    }
  }, []);

  const ensureSonarLoop = useCallback(() => {
    if (typeof window === 'undefined' || sonarRafRef.current !== null) {
      return;
    }
    sonarRafRef.current = window.requestAnimationFrame(stepSonarLoop);
  }, [stepSonarLoop]);

  useEffect(() => {
    return () => {
      if (sonarRafRef.current !== null && typeof window !== 'undefined') {
        window.cancelAnimationFrame(sonarRafRef.current);
        sonarRafRef.current = null;
      }
    };
  }, []);

  const handleOpenWaterClick = useCallback(
    (event: React.MouseEvent<HTMLElement>) => {
      if (event.button !== 0) {
        return;
      }
      if (isLogOpenRef.current || document.querySelector('dialog[open]') !== null) {
        return;
      }
      const target = event.target instanceof Element ? event.target : null;
      if (target?.closest(NO_SONAR_SELECTOR)) {
        return;
      }

      const vw = Math.max(window.innerWidth || 1280, 1);
      const vh = Math.max(window.innerHeight || 720, 1);
      const originX = clamp(event.clientX / vw, 0, 1);
      const originY = clamp(event.clientY / vh, 0, 1);
      const currentDepth = telemetryRef.current.depthMeters;

      const result = triggerSonarPing(sonarStateRef.current, {
        originX,
        originY,
        depthMeters: currentDepth,
        nowMs: nowMs(),
      });

      if (!result.dispatched) {
        return;
      }

      sonarStateRef.current = result.state;
      visualStateRef.current = {
        ...visualStateRef.current,
        activePings: result.state.pings,
      };
      setSonarState(result.state);
      hydrophoneRef.current?.playSonarPing(currentDepth);
      ensureSonarLoop();
    },
    [ensureSonarLoop],
  );

  const registerTargetElements = useCallback(
    (map: ReadonlyMap<SonarContactId, HTMLElement>) => {
      targetElementsRef.current = map;
    },
    [],
  );

  const cancelActiveGlide = useCallback(() => {
    if (activeGlideRef.current) {
      activeGlideRef.current.kill();
      activeGlideRef.current = null;
    }
  }, []);

  // Cancel any active GSAP camera glide gracefully if the visitor scrolls manually mid-glide
  useEffect(() => {
    if (typeof window === 'undefined') {
      return;
    }
    const handleManualInterrupt = () => {
      cancelActiveGlide();
    };
    window.addEventListener('wheel', handleManualInterrupt, { passive: true });
    window.addEventListener('touchstart', handleManualInterrupt, { passive: true });
    return () => {
      window.removeEventListener('wheel', handleManualInterrupt);
      window.removeEventListener('touchstart', handleManualInterrupt);
      cancelActiveGlide();
    };
  }, [cancelActiveGlide]);

  const glideToProgress = useCallback(
    (targetProgress: number, boundaryBiasPx = 0) => {
      const clampedTarget = clamp(targetProgress, 0, 1);
      cancelActiveGlide();
      hydrophoneRef.current?.playUiClick();

      const { startY, maxScroll } = getScrollTrackMetrics(scrollContainerRef.current);
      const targetOffsetY =
        clampedTarget <= 0
          ? 0
          : Math.min(maxScroll, Math.ceil(clampedTarget * maxScroll) + boundaryBiasPx);
      const targetY = startY + targetOffsetY;
      const effectiveProgress =
        maxScroll > 0 ? clamp(targetOffsetY / maxScroll, 0, 1) : clampedTarget;

      if (reducedMotionRef.current) {
        safeScrollToY(targetY);
        ScrollTrigger.update();
        applyScrollProgress(effectiveProgress, 0);
        return;
      }

      if (maxScroll <= 0) {
        safeScrollToY(0);
        const progressProxy = { progress: telemetryRef.current.progress };
        activeGlideRef.current = gsap.to(progressProxy, {
          progress: clampedTarget,
          duration: 0.45,
          ease: 'power3.inOut',
          overwrite: true,
          onUpdate: () => {
            applyScrollProgress(progressProxy.progress, 0);
          },
          onComplete: () => {
            activeGlideRef.current = null;
          },
        });
        return;
      }

      const currentY = window.scrollY;
      const deltaFraction = Math.abs(targetY - currentY) / maxScroll;
      const duration = clamp(0.6 + deltaFraction * 1.15, 0.55, 1.75);
      const glideProxy = { y: currentY };

      activeGlideRef.current = gsap.to(glideProxy, {
        y: targetY,
        duration,
        ease: 'power3.inOut',
        overwrite: true,
        onUpdate: () => {
          safeScrollToY(glideProxy.y);
          ScrollTrigger.update();
        },
        onComplete: () => {
          activeGlideRef.current = null;
          ScrollTrigger.update();
        },
      });
    },
    [applyScrollProgress, cancelActiveGlide, scrollContainerRef],
  );

  const diveToZone = useCallback(
    (zoneId: OceanZoneId) => {
      const zone = getOceanZoneById(zoneId);
      // Add a tiny +2px positive bias for non-surface zones so integer scrollTo rounding
      // never falls 0.5px shallow into the previous zone (e.g., 999.9m Twilight instead of 1,000m+ Midnight).
      glideToProgress(zone.startProgress, zone.startProgress > 0 ? 2 : 0);
    },
    [glideToProgress],
  );

  const diveToDepth = useCallback(
    (depthMeters: number) => {
      const matchingContact = SONAR_CONTACTS.find(
        (contact) => contact.depthMeters === depthMeters,
      );
      if (matchingContact) {
        const targetEl = targetElementsRef.current.get(matchingContact.id);
        const { startY, maxScroll } = getScrollTrackMetrics(scrollContainerRef.current);
        if (targetEl && maxScroll > 0 && typeof window !== 'undefined') {
          const anchorDocY = getElementDocumentTop(targetEl);
          if (anchorDocY > 0) {
            const viewportHeight = Math.max(window.innerHeight || 720, 1);
            const centeredY = clamp(
              anchorDocY - viewportHeight * 0.5,
              startY,
              startY + maxScroll,
            );
            glideToProgress((centeredY - startY) / maxScroll);
            return;
          }
        }
        glideToProgress(mapContactDepthToFieldProgress(depthMeters));
        return;
      }
      glideToProgress(depthToProgress(depthMeters));
    },
    [glideToProgress, scrollContainerRef],
  );

  const jumpToTouchdown = useCallback(() => {
    glideToProgress(1);
  }, [glideToProgress]);

  const ascendToSurface = useCallback(() => {
    glideToProgress(0);
  }, [glideToProgress]);

  return {
    telemetry,
    visualState,
    visualStateRef,
    spotlight,
    sonarState,
    reducedMotion,
    hydrophoneEnabled,
    toggleHydrophone,
    toggleSpotlight,
    playUiClick,
    handleOpenWaterClick,
    registerTargetElements,
    diveToZone,
    diveToDepth,
    jumpToTouchdown,
    ascendToSurface,
  };
}
