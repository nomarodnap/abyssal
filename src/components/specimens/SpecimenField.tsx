import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  PointerSpotlightState,
  SonarContact,
  SonarContactId,
  TelemetryLock,
} from '../../domain/types';
import { SpecimenSvg } from './SpecimenSvg';

export interface SpecimenFieldProps {
  contacts: readonly SonarContact[];
  depthToProgress: (depthMeters: number) => number;
  currentDepthMeters: number;
  darknessFactor: number;
  spotlight: PointerSpotlightState;
  locks: readonly TelemetryLock[];
  loggedIds: ReadonlySet<SonarContactId>;
  reducedMotion: boolean;
  onSelectContact: (contactId: SonarContactId) => void;
  onRegisterTargetElements?: (map: ReadonlyMap<SonarContactId, HTMLElement>) => void;
}

interface ContactDynamicState {
  spotlightLit: number;
  driftX: number;
  driftY: number;
}

const DEFAULT_DYNAMIC_STATE: ContactDynamicState = {
  spotlightLit: 0,
  driftX: 0,
  driftY: 0,
};

const DRIFT_OUTER_RADIUS_PX = 260;

function clamp01(value: number): number {
  if (!Number.isFinite(value)) {
    return 0;
  }
  return Math.max(0, Math.min(1, value));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / Math.max(0.0001, edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function formatDepthMeters(depthMeters: number): string {
  return `${Math.round(depthMeters).toLocaleString('en-US')}m`;
}

function getContactSizeClass(contact: SonarContact): string {
  switch (contact.id) {
    case 'giant-squid':
    case 'giant-siphonophore':
      return 'w-52 sm:w-64 md:w-72';
    case 'bathythermograph-probe':
      return 'w-36 sm:w-44 md:w-52';
    case 'trieste-1960-marker':
    case 'black-smoker-vent':
      return 'w-44 sm:w-52 md:w-60';
    default:
      return 'w-44 sm:w-52 md:w-64';
  }
}

export function SpecimenField({
  contacts,
  depthToProgress,
  currentDepthMeters,
  darknessFactor,
  spotlight,
  locks,
  loggedIds,
  reducedMotion,
  onSelectContact,
  onRegisterTargetElements,
}: SpecimenFieldProps) {
  const elementMapRef = useRef<Map<SonarContactId, HTMLElement>>(new Map());
  const pointerRef = useRef<{ x: number; y: number; active: boolean }>({
    x: 0,
    y: 0,
    active: false,
  });
  const rafRef = useRef<number | null>(null);

  const [hoveredId, setHoveredId] = useState<SonarContactId | null>(null);
  const [focusedId, setFocusedId] = useState<SonarContactId | null>(null);
  const [dynamicStates, setDynamicStates] = useState<
    Partial<Record<SonarContactId, ContactDynamicState>>
  >({});

  const lockByContactId = useMemo(() => {
    const map = new Map<SonarContactId, TelemetryLock>();
    for (const lock of locks) {
      map.set(lock.contactId, lock);
    }
    return map;
  }, [locks]);

  // Publish registered DOM anchors to parent Sonar Engine for viewport hit-testing
  const contactIdsKey = useMemo(
    () => contacts.map((contact) => contact.id).join('|'),
    [contacts],
  );

  useEffect(() => {
    if (!onRegisterTargetElements) {
      return;
    }
    onRegisterTargetElements(new Map(elementMapRef.current));
    return () => {
      onRegisterTargetElements(new Map());
    };
  }, [onRegisterTargetElements, contactIdsKey]);

  const setContactElement = useCallback(
    (contactId: SonarContactId, node: HTMLElement | null) => {
      if (node) {
        elementMapRef.current.set(contactId, node);
      } else {
        elementMapRef.current.delete(contactId);
      }
    },
    [],
  );

  const recomputeMetrics = useCallback(() => {
    if (typeof window === 'undefined') {
      return;
    }
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    if (vw <= 0 || vh <= 0) {
      return;
    }

    const spotXPx = spotlight.xNormalized * vw;
    const spotYPx = spotlight.yNormalized * vh;
    const spotRadiusPx = Math.max(
      170,
      spotlight.radiusNormalized * Math.max(vw, vh),
    );
    const pointer = pointerRef.current;

    setDynamicStates((prev) => {
      let changed = false;
      const next: Partial<Record<SonarContactId, ContactDynamicState>> = { ...prev };

      for (const contact of contacts) {
        const el = elementMapRef.current.get(contact.id);
        let spotlightLit = 0;
        let driftX = 0;
        let driftY = 0;

        if (el) {
          const rect = el.getBoundingClientRect();
          const hasLayout = rect.width > 0 || rect.height > 0;
          const nearViewport = rect.bottom >= -320 && rect.top <= vh + 320;

          if (hasLayout && nearViewport) {
            const cx = rect.left + rect.width * 0.5;
            const cy = rect.top + rect.height * 0.5;

            if (spotlight.isOn && spotlight.intensity > 0.01) {
              const distToSpot = Math.hypot(cx - spotXPx, cy - spotYPx);
              const coneFalloff =
                1 - smoothstep(spotRadiusPx * 0.42, spotRadiusPx * 1.18, distToSpot);
              spotlightLit = clamp01(coneFalloff * spotlight.intensity);
            }

            // Bounded Organic Drift: Specimens gently yield to approaching fine pointer,
            // strictly capped at contact.maxDriftPx and stabilizing to 0px on hover/focus.
            const isStabilized = hoveredId === contact.id || focusedId === contact.id;
            if (
              contact.kind === 'specimen' &&
              !reducedMotion &&
              !isStabilized &&
              pointer.active
            ) {
              const vx = cx - pointer.x;
              const vy = cy - pointer.y;
              const dist = Math.hypot(vx, vy);
              const innerStabilizeRadius = Math.max(rect.width, rect.height) * 0.44;

              if (dist > innerStabilizeRadius && dist < DRIFT_OUTER_RADIUS_PX) {
                const proximity =
                  1 -
                  (dist - innerStabilizeRadius) /
                    Math.max(1, DRIFT_OUTER_RADIUS_PX - innerStabilizeRadius);
                // Smooth bell envelope: glides aside on approach, eases back as pointer commits
                const curve = Math.sin(proximity * Math.PI) * 0.88 + proximity * 0.12;
                const maxDrift = Math.max(0, Math.min(28, contact.maxDriftPx));
                const magnitude = Math.min(maxDrift, clamp01(curve) * maxDrift);
                driftX = (vx / dist) * magnitude;
                driftY = (vy / dist) * magnitude;
              }
            }
          }
        }

        const prevMetric = prev[contact.id] ?? DEFAULT_DYNAMIC_STATE;
        if (
          Math.abs(prevMetric.spotlightLit - spotlightLit) > 0.015 ||
          Math.abs(prevMetric.driftX - driftX) > 0.4 ||
          Math.abs(prevMetric.driftY - driftY) > 0.4
        ) {
          next[contact.id] = { spotlightLit, driftX, driftY };
          changed = true;
        }
      }

      return changed ? next : prev;
    });
  }, [contacts, focusedId, hoveredId, reducedMotion, spotlight]);

  // Recompute spotlight illumination & drift on scroll/depth, spotlight, or hover/focus changes
  useEffect(() => {
    recomputeMetrics();
  }, [recomputeMetrics, currentDepthMeters]);

  // Lightweight passive pointer & viewport listeners coalesced via rAF
  useEffect(() => {
    if (typeof window === 'undefined') {
      return;
    }

    const scheduleRecompute = () => {
      if (rafRef.current !== null) {
        return;
      }
      rafRef.current = window.requestAnimationFrame(() => {
        rafRef.current = null;
        recomputeMetrics();
      });
    };

    const handlePointerMove = (event: PointerEvent) => {
      if (event.pointerType === 'touch') {
        if (pointerRef.current.active) {
          pointerRef.current = { x: 0, y: 0, active: false };
          scheduleRecompute();
        }
        return;
      }
      pointerRef.current = { x: event.clientX, y: event.clientY, active: true };
      scheduleRecompute();
    };

    const handlePointerClear = () => {
      if (!pointerRef.current.active) {
        return;
      }
      pointerRef.current = { x: 0, y: 0, active: false };
      scheduleRecompute();
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('scroll', scheduleRecompute, { passive: true });
    window.addEventListener('blur', handlePointerClear);
    document.addEventListener('pointerleave', handlePointerClear);
    window.addEventListener('resize', scheduleRecompute, { passive: true });

    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('scroll', scheduleRecompute);
      window.removeEventListener('blur', handlePointerClear);
      document.removeEventListener('pointerleave', handlePointerClear);
      window.removeEventListener('resize', scheduleRecompute);
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [recomputeMetrics]);

  const clampedDarkness = clamp01(darknessFactor);
  const ambientLight = 1 - clampedDarkness;

  return (
    <div
      className="pointer-events-none absolute inset-0 overflow-x-clip"
      aria-label="Sonar Contacts across the Mariana Trench water column"
    >
      {contacts.map((contact) => {
        const progressPercent = clamp01(depthToProgress(contact.depthMeters)) * 100;
        const lock = lockByContactId.get(contact.id) ?? null;
        const isLocked = lock !== null;
        const isLogged = loggedIds.has(contact.id) || Boolean(lock?.isLogged);
        const isHovered = hoveredId === contact.id;
        const isFocused = focusedId === contact.id;
        const metric = dynamicStates[contact.id] ?? DEFAULT_DYNAMIC_STATE;

        // Smooth continuous visibility curves across [0, 1] darkness (zero step discontinuity):
        // - Specimens: fade smoothly toward 0.08 body etching in dark water while keeping faint
        //   bioluminescent cues (bioluminescentCueIntensity), blooming to 1.0 under Spotlight/Lock/Focus.
        // - Artifacts: fade smoothly across Twilight to 0.0 in dark water (>= 0.55) until revealed by
        //   Spotlight, Active Sonar Ping Telemetry Lock, or keyboard Focus.
        const activeReveal = clamp01(
          Math.max(metric.spotlightLit, isLocked ? 1 : 0, isFocused ? 0.95 : 0),
        );
        const revealStrength = clamp01(Math.max(ambientLight, activeReveal));

        let detailOpacity: number;
        let biolumOpacity: number;

        if (contact.kind === 'specimen') {
          const baseCue = Math.max(0.18, clamp01(contact.bioluminescentCueIntensity));
          const specimenAmbientDetail = 0.08 + 0.92 * ambientLight;
          const specimenAmbientBiolum = baseCue + (0.82 - baseCue) * ambientLight;
          detailOpacity = clamp01(Math.max(specimenAmbientDetail, activeReveal));
          biolumOpacity = clamp01(
            specimenAmbientBiolum + activeReveal * (1 - specimenAmbientBiolum),
          );
        } else {
          const artifactAmbient = 1 - smoothstep(0.05, 0.55, clampedDarkness);
          const artifactVisibility = clamp01(Math.max(artifactAmbient, activeReveal));
          detailOpacity = artifactVisibility;
          biolumOpacity = artifactVisibility;
        }

        const isArtifactShrouded =
          contact.kind === 'artifact' && detailOpacity < 0.08;

        const driftTransform =
          contact.kind === 'specimen' && !reducedMotion
            ? `translate3d(${metric.driftX.toFixed(1)}px, ${metric.driftY.toFixed(1)}px, 0)`
            : 'translate3d(0px, 0px, 0px)';

        const sizeClass = getContactSizeClass(contact);
        const depthLabel = formatDepthMeters(contact.depthMeters);
        const ariaLabel = `${contact.name}, ${
          contact.kind === 'specimen' ? 'Specimen' : 'Artifact'
        } at ${depthLabel}${isLogged ? ', logged in Submersible Log' : ''}. Open Submersible Log entry.`;

        const showHoverCaption =
          !isLocked && (isHovered || isFocused || (isLogged && revealStrength > 0.45));

        return (
          <div
            key={contact.id}
            ref={(node) => setContactElement(contact.id, node)}
            data-contact-anchor={contact.id}
            data-contact-kind={contact.kind}
            data-shrouded={isArtifactShrouded ? 'true' : 'false'}
            data-no-sonar="true"
            className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2"
            style={{
              top: `${progressPercent}%`,
              left: `${contact.horizontalPercent}%`,
              zIndex: isLocked ? 28 : isHovered || isFocused ? 24 : 16,
            }}
          >
            {/* Bounded Organic Drift container (compositor-only transform) */}
            <div
              style={{
                transform: driftTransform,
                transition: reducedMotion
                  ? 'none'
                  : 'transform 380ms cubic-bezier(0.22, 1, 0.36, 1)',
              }}
              className="relative flex flex-col items-center"
            >
              {/* Primary clickable Sonar Contact */}
              <button
                type="button"
                data-no-sonar="true"
                data-contact-id={contact.id}
                aria-label={ariaLabel}
                onMouseEnter={() => setHoveredId(contact.id)}
                onMouseLeave={() =>
                  setHoveredId((curr) => (curr === contact.id ? null : curr))
                }
                onFocus={() => setFocusedId(contact.id)}
                onBlur={() =>
                  setFocusedId((curr) => (curr === contact.id ? null : curr))
                }
                onPointerDown={(event) => {
                  event.stopPropagation();
                }}
                onClick={(event) => {
                  event.stopPropagation();
                  onSelectContact(contact.id);
                }}
                className={`group relative aspect-[320/220] rounded-xl border border-transparent bg-transparent p-1 transition-[border-color] duration-200 focus-visible:border-[#00F5D4] ${sizeClass} ${
                  isArtifactShrouded
                    ? 'pointer-events-none cursor-default'
                    : 'pointer-events-auto cursor-pointer'
                }`}
              >
                <SpecimenSvg
                  contact={contact}
                  variant="field"
                  reducedMotion={reducedMotion}
                  detailOpacity={detailOpacity}
                  biolumOpacity={biolumOpacity}
                  className={`h-full w-full ${
                    contact.kind === 'specimen' || !isArtifactShrouded
                      ? 'drop-shadow-[0_0_16px_rgba(0,245,212,0.14)]'
                      : ''
                  } ${
                    reducedMotion
                      ? ''
                      : 'transition-transform duration-300 group-hover:scale-[1.03]'
                  }`}
                />

                {/* Active Telemetry Lock targeting bracket overlay (decorative, non-interactive) */}
                {isLocked ? (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 rounded-lg"
                  >
                    {!reducedMotion ? (
                      <span className="animate-abyssal-sonar-ring absolute inset-2 rounded-full border border-[#00F5D4]/65" />
                    ) : null}
                    <span className="absolute top-0 left-0 h-4 w-4 border-t-2 border-l-2 border-[#00F5D4]" />
                    <span className="absolute top-0 right-0 h-4 w-4 border-t-2 border-r-2 border-[#00F5D4]" />
                    <span className="absolute bottom-0 left-0 h-4 w-4 border-b-2 border-l-2 border-[#00F5D4]" />
                    <span className="absolute right-0 bottom-0 h-4 w-4 border-r-2 border-b-2 border-[#00F5D4]" />
                  </span>
                ) : null}
              </button>

              {/* Clickable Telemetry Lock reticle readout when struck by Active Sonar Ping */}
              {lock ? (
                <button
                  type="button"
                  data-no-sonar="true"
                  data-telemetry-lock={contact.id}
                  onPointerDown={(event) => {
                    event.stopPropagation();
                  }}
                  onClick={(event) => {
                    event.stopPropagation();
                    onSelectContact(contact.id);
                  }}
                  aria-label={`Telemetry Lock: ${contact.name} at ${formatDepthMeters(
                    lock.depthMeters,
                  )}, ${lock.coordinates}${isLogged ? ', LOGGED' : ''}. Inspect Submersible Log.`}
                  className="obsidian-glass biolum-border-cyan pointer-events-auto mt-1.5 flex min-w-[204px] cursor-pointer flex-col gap-1 rounded-md px-3 py-2 text-left text-xs text-[#E6F1F5] transition-colors hover:border-[#00F5D4] hover:bg-[#081624]/95"
                >
                  <div className="flex items-center justify-between gap-2 font-mono text-[10px] tracking-[0.14em] uppercase">
                    <span className="inline-flex items-center gap-1.5 text-[#00F5D4]">
                      <svg
                        viewBox="0 0 12 12"
                        className="h-3 w-3 shrink-0"
                        aria-hidden="true"
                      >
                        <circle
                          cx="6"
                          cy="6"
                          r="4.2"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.2"
                        />
                        <circle cx="6" cy="6" r="1.4" fill="currentColor" />
                      </svg>
                      TELEMETRY LOCK
                    </span>
                    {isLogged ? (
                      <span className="inline-flex items-center gap-1 rounded border border-[#00F5D4]/60 bg-[#00F5D4]/15 px-1.5 py-0.5 font-mono text-[9px] font-semibold tracking-[0.12em] text-[#A8FFF2]">
                        <svg
                          viewBox="0 0 12 12"
                          className="h-2.5 w-2.5"
                          aria-hidden="true"
                        >
                          <path
                            d="M 2.2 6.2 L 4.8 8.8 L 9.8 3.2"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.6"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                        LOGGED
                      </span>
                    ) : null}
                  </div>

                  <div className="font-serif text-sm leading-tight font-medium text-[#F2FAFC]">
                    {contact.name}
                  </div>

                  <div className="flex items-center justify-between gap-3 font-mono text-[11px] text-[#9CC7D4] tabular-nums">
                    <span>{formatDepthMeters(lock.depthMeters)}</span>
                    <span>{lock.coordinates}</span>
                  </div>
                </button>
              ) : showHoverCaption && !isArtifactShrouded ? (
                /* Understated obsidian tag on hover/focus or already-logged illuminated contacts */
                <div
                  aria-hidden="true"
                  className="obsidian-glass-subtle pointer-events-none mt-1 flex items-center gap-2 rounded px-2.5 py-1 text-[11px] text-[#D7EDF2]"
                >
                  <span className="font-serif text-xs tracking-wide text-[#EFF9FB]">
                    {contact.name}
                  </span>
                  <span className="font-mono text-[10px] text-[#7FB8C7] tabular-nums">
                    {depthLabel}
                  </span>
                  {isLogged ? (
                    <span className="inline-flex items-center gap-1 rounded border border-[#00F5D4]/50 bg-[#00F5D4]/12 px-1.5 py-0.5 font-mono text-[9px] font-semibold tracking-[0.12em] text-[#9CFFF0]">
                      <svg
                        viewBox="0 0 12 12"
                        className="h-2.5 w-2.5"
                        aria-hidden="true"
                      >
                        <path
                          d="M 2.2 6.2 L 4.8 8.8 L 9.8 3.2"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.6"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                      LOGGED
                    </span>
                  ) : null}
                </div>
              ) : null}
            </div>
          </div>
        );
      })}
    </div>
  );
}
