import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Check, Crosshair, X } from 'lucide-react';
import type { SonarContact } from '../domain/types';

export interface SubmersibleLogDrawerProps {
  contact: SonarContact | null;
  currentDepthMeters: number;
  isLogged: boolean;
  onClose: () => void;
  renderBlueprint?: (contact: SonarContact, activeCalloutId: string | null) => ReactNode;
  onCalloutSelect?: (calloutId: string) => void;
}

const MAX_TRENCH_DEPTH_METERS = 11000;

function formatDepth(depthMeters: number): string {
  return `${Math.round(depthMeters).toLocaleString('en-US')}m`;
}

function clampPercent(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(100, Math.max(0, value));
}

function isPointOutsideRect(rect: DOMRect, clientX: number, clientY: number): boolean {
  return (
    clientX < rect.left ||
    clientX > rect.right ||
    clientY < rect.top ||
    clientY > rect.bottom
  );
}

function supportsNativeClosedBy(): boolean {
  return (
    typeof HTMLDialogElement !== 'undefined' &&
    'closedBy' in HTMLDialogElement.prototype
  );
}

function DefaultAnatomyBlueprint({ contact }: { contact: SonarContact }) {
  return (
    <svg
      data-testid="default-anatomy-blueprint"
      viewBox="0 0 360 220"
      className="h-full w-full"
      role="img"
      aria-label={`${contact.name} Anatomy Blueprint schematic`}
    >
      {/* Blueprint drafting grid */}
      <defs>
        <pattern
          id="abyssal-blueprint-grid"
          width="24"
          height="24"
          patternUnits="userSpaceOnUse"
        >
          <path
            d="M 24 0 L 0 0 0 24"
            fill="none"
            stroke="rgba(100, 223, 223, 0.1)"
            strokeWidth="0.75"
          />
        </pattern>
      </defs>
      <rect width="360" height="220" fill="#030912" />
      <rect width="360" height="220" fill="url(#abyssal-blueprint-grid)" />

      {/* Concentric Sonar Reference Rings */}
      <circle
        cx="180"
        cy="110"
        r="74"
        fill="none"
        stroke="rgba(100, 223, 223, 0.18)"
        strokeDasharray="3 4"
        strokeWidth="1"
      />
      <circle
        cx="180"
        cy="110"
        r="44"
        fill="none"
        stroke={contact.accentHex}
        strokeOpacity="0.35"
        strokeWidth="1"
      />
      <line
        x1="40"
        y1="110"
        x2="320"
        y2="110"
        stroke="rgba(100, 223, 223, 0.14)"
        strokeWidth="0.8"
      />
      <line
        x1="180"
        y1="18"
        x2="180"
        y2="202"
        stroke="rgba(100, 223, 223, 0.14)"
        strokeWidth="0.8"
      />

      {/* Minimalist Pelagic / Structural Outline */}
      {contact.kind === 'specimen' ? (
        <g stroke={contact.accentHex} strokeOpacity="0.65" fill="none" strokeWidth="1.4">
          <ellipse cx="180" cy="110" rx="64" ry="34" />
          <ellipse cx="180" cy="110" rx="36" ry="18" strokeDasharray="2 3" />
          <path d="M 116 110 C 94 96, 86 124, 68 110" />
          <path d="M 244 110 C 266 96, 274 124, 292 110" />
        </g>
      ) : (
        <g stroke={contact.accentHex} strokeOpacity="0.65" fill="none" strokeWidth="1.4">
          <polygon points="180,58 242,110 180,162 118,110" />
          <rect x="148" y="84" width="64" height="52" strokeDasharray="3 3" />
        </g>
      )}
    </svg>
  );
}

export function SubmersibleLogDrawer({
  contact,
  currentDepthMeters,
  isLogged,
  onClose,
  renderBlueprint,
  onCalloutSelect,
}: SubmersibleLogDrawerProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const contactRef = useRef<SonarContact | null>(contact);
  const onCloseRef = useRef(onClose);
  const pointerDownOutsideRef = useRef(false);
  const titleId = useId();
  const [activeCalloutId, setActiveCalloutId] = useState<string | null>(
    contact?.callouts[0]?.id ?? null,
  );

  contactRef.current = contact;
  onCloseRef.current = onClose;

  // Reset selected callout when switching contacts
  useEffect(() => {
    setActiveCalloutId(contact?.callouts[0]?.id ?? null);
  }, [contact?.id]);

  // Synchronize native <dialog> top-layer state with controlled contact prop
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (contact !== null) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
      dialog.returnValue = '';
    }
  }, [contact]);

  // Safari light-dismiss fallback when native closedby="any" is unsupported
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (supportsNativeClosedBy() || !dialog.open) {
        pointerDownOutsideRef.current = false;
        return;
      }
      if (typeof event.button === 'number' && event.button !== 0) {
        pointerDownOutsideRef.current = false;
        return;
      }
      pointerDownOutsideRef.current = isPointOutsideRect(
        dialog.getBoundingClientRect(),
        event.clientX,
        event.clientY,
      );
    };

    const handlePointerUp = (event: PointerEvent) => {
      const startedOutside = pointerDownOutsideRef.current;
      pointerDownOutsideRef.current = false;

      if (!startedOutside || supportsNativeClosedBy() || !dialog.open) {
        return;
      }
      if (
        isPointOutsideRect(
          dialog.getBoundingClientRect(),
          event.clientX,
          event.clientY,
        )
      ) {
        dialog.close();
      }
    };

    const handlePointerCancel = () => {
      pointerDownOutsideRef.current = false;
    };

    dialog.addEventListener('pointerdown', handlePointerDown);
    dialog.addEventListener('pointerup', handlePointerUp);
    dialog.addEventListener('pointercancel', handlePointerCancel);

    return () => {
      dialog.removeEventListener('pointerdown', handlePointerDown);
      dialog.removeEventListener('pointerup', handlePointerUp);
      dialog.removeEventListener('pointercancel', handlePointerCancel);
    };
  }, []);

  const handleNativeClose = () => {
    const dialog = dialogRef.current;
    if (dialog) {
      dialog.returnValue = '';
    }
    if (contactRef.current !== null) {
      onCloseRef.current();
    }
  };

  const handleCloseClick = () => {
    const dialog = dialogRef.current;
    if (dialog && dialog.open) {
      dialog.close();
    }
  };

  const handleSelectCallout = (calloutId: string) => {
    setActiveCalloutId(calloutId);
    onCalloutSelect?.(calloutId);
  };

  const resolvedCallout =
    contact?.callouts.find((c) => c.id === activeCalloutId) ??
    contact?.callouts[0] ??
    null;

  const hasDistinctDiveDepth =
    contact !== null &&
    Math.round(currentDepthMeters) !== Math.round(contact.depthMeters);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      data-no-sonar="true"
      onClose={handleNativeClose}
      {...({ closedby: 'any' } as Record<string, string>)}
      className="submersible-log-dialog fixed inset-x-0 bottom-0 top-auto m-0 max-h-[88dvh] w-full max-w-none overflow-hidden rounded-t-2xl border border-[#64DFDF]/25 bg-[var(--color-obsidian-surface)] p-0 text-[#E6F1F5] backdrop-blur-md open:flex open:flex-col md:inset-y-0 md:left-auto md:right-0 md:top-0 md:h-dvh md:max-h-dvh md:w-full md:max-w-lg md:rounded-none md:rounded-l-2xl md:border-y-0 md:border-r-0"
    >
      {contact !== null && (
        <div className="flex h-full flex-col overflow-hidden">
          {/* Header */}
          <header className="flex items-start justify-between gap-4 border-b border-[#64DFDF]/18 px-5 py-4 sm:px-6">
            <div className="min-w-0">
              <div className="mb-2 flex flex-wrap items-center gap-1.5 font-mono text-[10px] tracking-[0.16em] uppercase">
                {contact.kind === 'specimen' ? (
                  <span className="rounded border border-[#00F5D4]/45 bg-[#00F5D4]/10 px-1.5 py-0.5 font-semibold text-[#00F5D4]">
                    SPECIMEN
                  </span>
                ) : (
                  <>
                    <span className="rounded border border-[#FFE5B4]/45 bg-[#FFE5B4]/10 px-1.5 py-0.5 font-semibold text-[#FFE5B4]">
                      ARTIFACT
                    </span>
                    <span className="rounded border border-[#64DFDF]/35 bg-[rgba(6,13,23,0.8)] px-1.5 py-0.5 text-[#B4D5E2]">
                      {contact.classificationTag}
                    </span>
                  </>
                )}
                {isLogged && (
                  <span className="inline-flex items-center gap-1 rounded border border-[#64DFDF]/45 bg-[#64DFDF]/12 px-1.5 py-0.5 font-semibold text-[#E6F1F5]">
                    <Check className="h-3 w-3 text-[#00F5D4]" aria-hidden="true" />
                    LOGGED
                  </span>
                )}
              </div>

              <h2
                id={titleId}
                className="font-serif text-3xl leading-tight font-medium text-[#F1F8FA] sm:text-4xl"
              >
                {contact.name}
              </h2>

              {contact.kind === 'specimen' && (
                <p className="mt-0.5 font-serif text-base italic text-[#9AC5D4]">
                  {contact.scientificName}
                </p>
              )}
            </div>

            <button
              type="button"
              data-no-sonar="true"
              onClick={handleCloseClick}
              aria-label="Close Submersible Log"
              className="inline-flex shrink-0 items-center gap-1.5 rounded border border-[#64DFDF]/30 bg-[rgba(6,13,23,0.75)] px-2.5 py-1.5 font-mono text-[10px] tracking-[0.16em] text-[#C5DDE6] uppercase transition-colors hover:border-[#00F5D4]/70 hover:text-[#E6F1F5]"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Close</span>
            </button>
          </header>

          {/* Scrollable Submersible Log Body */}
          <div className="flex-1 space-y-6 overflow-y-auto px-5 py-5 sm:px-6">
            {/* Interactive Anatomy Blueprint */}
            <section aria-label="Anatomy Blueprint">
              <div className="mb-2 flex items-center justify-between font-mono text-[10px] tracking-[0.2em] text-[#8FB3C2] uppercase">
                <span className="inline-flex items-center gap-1.5">
                  <Crosshair className="h-3.5 w-3.5 text-[#00F5D4]" aria-hidden="true" />
                  ANATOMY BLUEPRINT
                </span>
                <span>{contact.callouts.length} CALLOUTS</span>
              </div>

              <div className="relative aspect-[16/10] w-full overflow-hidden rounded-lg border border-[#64DFDF]/25 bg-[#030912]">
                {renderBlueprint ? (
                  renderBlueprint(contact, resolvedCallout?.id ?? null)
                ) : (
                  <DefaultAnatomyBlueprint contact={contact} />
                )}

                {/* Focusable Clickable Callout Pins */}
                {contact.callouts.map((callout, idx) => {
                  const isActive = resolvedCallout?.id === callout.id;
                  const pinNumber = String(idx + 1).padStart(2, '0');
                  return (
                    <button
                      key={callout.id}
                      type="button"
                      data-no-sonar="true"
                      aria-pressed={isActive}
                      aria-label={`${pinNumber} ${callout.label}`}
                      onClick={() => handleSelectCallout(callout.id)}
                      style={{
                        left: `${clampPercent(callout.xPercent)}%`,
                        top: `${clampPercent(callout.yPercent)}%`,
                      }}
                      className={`absolute -translate-x-1/2 -translate-y-1/2 inline-flex h-7 w-7 items-center justify-center font-mono text-[10px] font-semibold transition-colors ${
                        isActive
                          ? 'rotate-45 rounded-xs border-2 border-[#00F5D4] bg-[#00F5D4]/25 text-[#F1F8FA]'
                          : 'rounded-full border border-[#64DFDF]/65 bg-[rgba(4,9,16,0.86)] text-[#C5DDE6] hover:border-[#00F5D4] hover:text-[#F1F8FA]'
                      }`}
                    >
                      <span className={isActive ? '-rotate-45' : ''}>{pinNumber}</span>
                    </button>
                  );
                })}
              </div>

              {/* Active Callout Detail Readout */}
              {resolvedCallout && (
                <div className="mt-3 rounded-lg border border-[#64DFDF]/20 bg-[rgba(6,13,23,0.72)] px-4 py-3">
                  <p className="font-mono text-[11px] font-semibold tracking-[0.14em] text-[#00F5D4] uppercase">
                    {resolvedCallout.label}
                  </p>
                  <p className="mt-1 font-sans text-sm leading-relaxed text-[#CFE2EA]">
                    {resolvedCallout.detail}
                  </p>
                </div>
              )}
            </section>

            {/* Specimen vs Artifact Telemetry */}
            {contact.kind === 'specimen' ? (
              <>
                <section
                  aria-label="Habitat Depth Range"
                  className="rounded-lg border border-[#64DFDF]/20 bg-[rgba(6,13,23,0.62)] p-4"
                >
                  <div className="flex items-center justify-between font-mono text-[10px] tracking-[0.18em] uppercase">
                    <span className="text-[#8FB3C2]">HABITAT DEPTH RANGE</span>
                    <span className="font-semibold text-[#E6F1F5] tabular-nums">
                      {formatDepth(contact.habitatMinDepthMeters)} –{' '}
                      {formatDepth(contact.habitatMaxDepthMeters)}
                    </span>
                  </div>

                  {/* 0-11,000m Depth Bar */}
                  <div className="relative mt-3 h-3 w-full rounded-full border border-[#64DFDF]/25 bg-[#02050A]">
                    <div
                      data-testid="habitat-depth-range-fill"
                      className="absolute top-0 bottom-0 rounded-full border border-[#00F5D4] bg-[#00F5D4]/45"
                      style={{
                        left: `${clampPercent(
                          (contact.habitatMinDepthMeters / MAX_TRENCH_DEPTH_METERS) * 100,
                        )}%`,
                        width: `${Math.max(
                          2,
                          clampPercent(
                            ((contact.habitatMaxDepthMeters -
                              contact.habitatMinDepthMeters) /
                              MAX_TRENCH_DEPTH_METERS) *
                              100,
                          ),
                        )}%`,
                      }}
                    />
                    {/* Secondary Live Dive Depth Indicator (when vessel depth differs from encounter depth) */}
                    {hasDistinctDiveDepth && (
                      <div
                        data-testid="habitat-current-depth-marker"
                        title={`Live Dive Depth: ${formatDepth(currentDepthMeters)}`}
                        style={{
                          left: `${clampPercent(
                            (currentDepthMeters / MAX_TRENCH_DEPTH_METERS) * 100,
                          )}%`,
                        }}
                        className="absolute -top-0.5 bottom-[-2px] w-1 -translate-x-1/2 rounded-full border border-[#64DFDF] bg-[#64DFDF]/80"
                      />
                    )}
                    {/* Primary Specimen Encounter Depth Marker */}
                    <div
                      data-testid="habitat-encounter-depth-marker"
                      title={`Encounter Depth: ${formatDepth(contact.depthMeters)}`}
                      style={{
                        left: `${clampPercent(
                          (contact.depthMeters / MAX_TRENCH_DEPTH_METERS) * 100,
                        )}%`,
                      }}
                      className="absolute -top-1 bottom-[-4px] w-1.5 -translate-x-1/2 rounded-full border border-[#FFE5B4] bg-[#FFE5B4]"
                    />
                  </div>

                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] text-[#8FB3C2] tabular-nums">
                    <span>0m</span>
                    <span className="flex flex-wrap items-center justify-center gap-x-3 gap-y-0.5">
                      <span className="text-[#FFE5B4]">
                        Encounter Depth: {formatDepth(contact.depthMeters)}
                      </span>
                      {hasDistinctDiveDepth && (
                        <span className="text-[#9AC5D4]">
                          Dive: {formatDepth(currentDepthMeters)}
                        </span>
                      )}
                    </span>
                    <span>11,000m</span>
                  </div>
                </section>

                {/* Specimen Scientific Telemetry Specs */}
                <section aria-label="Specimen Telemetry Specifications">
                  <dl className="grid grid-cols-2 gap-3 font-mono">
                    <div className="rounded border border-[#64DFDF]/18 bg-[rgba(6,13,23,0.62)] p-3">
                      <dt className="text-[9px] tracking-[0.18em] text-[#8FB3C2] uppercase">
                        PRESSURE TOLERANCE
                      </dt>
                      <dd className="mt-1 text-xs font-medium text-[#E6F1F5] tabular-nums">
                        {contact.pressureTolerance}
                      </dd>
                    </div>
                    <div className="rounded border border-[#64DFDF]/18 bg-[rgba(6,13,23,0.62)] p-3">
                      <dt className="text-[9px] tracking-[0.18em] text-[#8FB3C2] uppercase">
                        OPTICAL SIGNATURE
                      </dt>
                      <dd className="mt-1 text-xs font-medium text-[#E6F1F5]">
                        {contact.opticalSignature}
                      </dd>
                    </div>
                    <div className="rounded border border-[#64DFDF]/18 bg-[rgba(6,13,23,0.62)] p-3">
                      <dt className="text-[9px] tracking-[0.18em] text-[#8FB3C2] uppercase">
                        SIZE / SCALE
                      </dt>
                      <dd className="mt-1 text-xs font-medium text-[#E6F1F5] tabular-nums">
                        {contact.sizeSpec}
                      </dd>
                    </div>
                    <div className="rounded border border-[#64DFDF]/18 bg-[rgba(6,13,23,0.62)] p-3">
                      <dt className="text-[9px] tracking-[0.18em] text-[#8FB3C2] uppercase">
                        ENCOUNTER DEPTH
                      </dt>
                      <dd className="mt-1 text-xs font-medium text-[#E6F1F5] tabular-nums">
                        {formatDepth(contact.depthMeters)}
                      </dd>
                    </div>
                    <div className="col-span-2 rounded border border-[#64DFDF]/18 bg-[rgba(6,13,23,0.62)] p-3">
                      <dt className="text-[9px] tracking-[0.18em] text-[#8FB3C2] uppercase">
                        COORDINATES
                      </dt>
                      <dd className="mt-1 text-xs font-medium text-[#E6F1F5] tabular-nums">
                        {contact.coordinates}
                      </dd>
                    </div>
                  </dl>
                </section>
              </>
            ) : (
              <section aria-label="Artifact Telemetry Specifications">
                <dl className="grid grid-cols-2 gap-3 font-mono">
                  <div className="rounded border border-[#64DFDF]/18 bg-[rgba(6,13,23,0.62)] p-3">
                    <dt className="text-[9px] tracking-[0.18em] text-[#8FB3C2] uppercase">
                      ORIGIN / EPOCH
                    </dt>
                    <dd className="mt-1 text-xs font-medium text-[#E6F1F5] tabular-nums">
                      {contact.originYear}
                    </dd>
                  </div>
                  <div className="rounded border border-[#64DFDF]/18 bg-[rgba(6,13,23,0.62)] p-3">
                    <dt className="text-[9px] tracking-[0.18em] text-[#8FB3C2] uppercase">
                      STATUS
                    </dt>
                    <dd className="mt-1 text-xs font-medium text-[#E6F1F5]">
                      {contact.statusSpec}
                    </dd>
                  </div>
                  <div className="rounded border border-[#64DFDF]/18 bg-[rgba(6,13,23,0.62)] p-3">
                    <dt className="text-[9px] tracking-[0.18em] text-[#8FB3C2] uppercase">
                      PRESSURE ENVIRONMENT
                    </dt>
                    <dd className="mt-1 text-xs font-medium text-[#E6F1F5] tabular-nums">
                      {contact.pressureEnvironment}
                    </dd>
                  </div>
                  <div className="rounded border border-[#64DFDF]/18 bg-[rgba(6,13,23,0.62)] p-3">
                    <dt className="text-[9px] tracking-[0.18em] text-[#8FB3C2] uppercase">
                      DIMENSIONS
                    </dt>
                    <dd className="mt-1 text-xs font-medium text-[#E6F1F5] tabular-nums">
                      {contact.dimensionsSpec}
                    </dd>
                  </div>
                  <div className="rounded border border-[#64DFDF]/18 bg-[rgba(6,13,23,0.62)] p-3">
                    <dt className="text-[9px] tracking-[0.18em] text-[#8FB3C2] uppercase">
                      RESTING DEPTH
                    </dt>
                    <dd className="mt-1 text-xs font-medium text-[#E6F1F5] tabular-nums">
                      {formatDepth(contact.depthMeters)}
                    </dd>
                  </div>
                  <div className="rounded border border-[#64DFDF]/18 bg-[rgba(6,13,23,0.62)] p-3">
                    <dt className="text-[9px] tracking-[0.18em] text-[#8FB3C2] uppercase">
                      COORDINATES
                    </dt>
                    <dd className="mt-1 text-xs font-medium text-[#E6F1F5] tabular-nums">
                      {contact.coordinates}
                    </dd>
                  </div>
                </dl>
              </section>
            )}

            {/* Editorial Field Note */}
            <section
              aria-label="Field Note"
              className="border-t border-[#64DFDF]/18 pt-4"
            >
              <h3 className="font-mono text-[10px] tracking-[0.2em] text-[#8FB3C2] uppercase">
                EXPEDITION FIELD NOTE
              </h3>
              <p className="mt-2 font-sans text-sm leading-relaxed text-[#D4E6EE]">
                {contact.fieldNote}
              </p>
            </section>
          </div>
        </div>
      )}
    </dialog>
  );
}
