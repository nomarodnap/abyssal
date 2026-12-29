import { ArrowUp, Check, ChevronDown, Compass, RotateCcw, Sun } from 'lucide-react';
import type {
  OceanZoneDefinition,
  SonarContact,
  SonarContactId,
  TelemetryReading,
} from '../domain/types';

export interface ExpeditionSectionsProps {
  zones: readonly OceanZoneDefinition[];
  contacts: readonly SonarContact[];
  loggedIds: readonly SonarContactId[];
  telemetry: TelemetryReading;
  onInspectContact: (contactId: SonarContactId) => void;
  onDiveToDepth: (depthMeters: number) => void;
  onResetDiveLog: () => void;
  onAscendToSurface: () => void;
}

const TOTAL_SCROLL_VH = 900;

function formatDepth(depthMeters: number): string {
  return `${Math.round(depthMeters).toLocaleString('en-US')}m`;
}

export function ExpeditionSections({
  zones,
  contacts,
  loggedIds,
  telemetry,
  onInspectContact,
  onDiveToDepth,
  onResetDiveLog,
  onAscendToSurface,
}: ExpeditionSectionsProps) {
  const loggedSet = new Set<SonarContactId>(loggedIds);
  const specimens = contacts.filter((c) => c.kind === 'specimen');
  const artifacts = contacts.filter((c) => c.kind === 'artifact');
  const loggedSpecimenCount = specimens.filter((c) => loggedSet.has(c.id)).length;
  const loggedArtifactCount = artifacts.filter((c) => loggedSet.has(c.id)).length;
  const totalLoggedCount = loggedSpecimenCount + loggedArtifactCount;

  return (
    <main className="pointer-events-none relative z-10 flex min-h-[900vh] flex-col">
      {zones.map((zone, index) => {
        const budgetFraction = Math.max(0.1, zone.endProgress - zone.startProgress);
        const sectionVh = Math.round(budgetFraction * TOTAL_SCROLL_VH);
        const isFirstZone = index === 0;
        const isLastZone = index === zones.length - 1;
        const isMidnightThreshold = zone.id === 'midnight';

        return (
          <section
            key={zone.id}
            id={`ocean-zone-${zone.id}`}
            data-zone-id={zone.id}
            data-start-progress={zone.startProgress.toFixed(2)}
            aria-label={`${zone.name} Ocean Zone`}
            style={{ minHeight: `${sectionVh}vh` }}
            className="relative flex flex-col justify-between px-4 sm:px-8 md:px-60"
          >
            {/* Hero Opening at Surface (0m) */}
            {isFirstZone ? (
              <div className="flex min-h-[100dvh] flex-col items-center justify-center pb-24 pt-36 text-center md:py-24">
                <div
                  data-testid="hero-scrim"
                  style={{
                    background:
                      'radial-gradient(ellipse at center, rgba(2,10,18,0.68) 0%, rgba(2,10,18,0.34) 55%, transparent 82%)',
                  }}
                  className="flex max-w-3xl flex-col items-center rounded-3xl px-6 py-10 sm:px-12 sm:py-12"
                >
                  <p className="mb-5 font-mono text-[11px] tracking-[0.26em] text-[#D9EFF5] uppercase sm:text-xs">
                    MARIANA TRENCH · 11°22&apos;N 142°35&apos;E · VESSEL: ABYSSAL-IV
                  </p>

                  <h1 className="font-serif text-5xl font-medium tracking-[0.06em] text-[#F4FAFC] sm:text-7xl md:text-8xl">
                    BELOW THE LIGHT.
                  </h1>

                  <p className="mt-6 max-w-xl font-sans text-sm leading-relaxed text-[#D9EFF5] sm:text-base">
                    A vertical oceanographic Dive from sunlit epipelagic currents to the
                    hadal floor of Challenger Deep at 11,000 meters.
                  </p>

                  {/* Understated Scroll Cue & Active Sonar Ping Hint */}
                  <div className="mt-14 flex flex-col items-center gap-3 font-mono text-[11px] tracking-[0.22em] text-[#D9EFF5] uppercase">
                    <span>SCROLL TO BEGIN DIVE</span>
                    <ChevronDown
                      aria-hidden="true"
                      className="h-4 w-4 text-[#00F5D4] animate-abyssal-breathe"
                    />
                    <span className="mt-2 rounded-full border border-[#64DFDF]/35 bg-[rgba(4,9,16,0.72)] px-3.5 py-1 text-[10px] tracking-[0.18em] text-[#D9EFF5]">
                      CLICK OPEN WATER TO DISPATCH ACTIVE SONAR PING
                    </span>
                  </div>
                </div>
              </div>
            ) : null}

            {/* Ocean Zone Editorial Marker */}
            <div
              className={`mx-auto w-full max-w-2xl ${
                isFirstZone ? 'pb-16 pt-8' : 'pt-24 sm:pt-32'
              }`}
            >
              <div className="border-l border-[#64DFDF]/35 pl-5">
                <p className="font-mono text-[11px] tracking-[0.22em] text-[#00F5D4] uppercase tabular-nums">
                  {formatDepth(zone.minDepthMeters)} – {formatDepth(zone.maxDepthMeters)} ·{' '}
                  {zone.scientificName}
                </p>
                <h2 className="mt-2 font-serif text-3xl font-medium tracking-[0.03em] text-[#EEF7FA] sm:text-4xl">
                  {zone.name} Zone
                </h2>
                <p className="mt-2 max-w-lg font-sans text-sm leading-relaxed text-[#A8C5D1]">
                  {zone.subtitle}
                </p>

                {/* 1,000m Midnight Threshold Spotlight Auto-Engage Notice */}
                {isMidnightThreshold && (
                  <div className="mt-4 inline-flex items-center gap-2 rounded border border-[#FFE5B4]/35 bg-[rgba(4,9,16,0.78)] px-3 py-1.5 font-mono text-[11px] tracking-[0.14em] text-[#FFE5B4]">
                    <Sun className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>
                      1,000m · Daylight has vanished — tungsten Spotlight engages
                      automatically.
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Touchdown Finale at Challenger Deep Floor (10,984m–11,000m) */}
            {isLastZone && (
              <div
                id="touchdown-finale"
                aria-label="Touchdown Dive Summary"
                data-no-sonar="true"
                className="pointer-events-auto mx-auto mt-auto w-full max-w-4xl pb-24 pt-28 md:pb-16"
              >
                <div className="rounded-xl border border-[#64DFDF]/25 bg-[rgba(4,9,16,0.84)] p-6 backdrop-blur-md sm:p-8">
                  {/* Arrival Header */}
                  <div className="border-b border-[#64DFDF]/18 pb-6">
                    <p className="font-mono text-[11px] tracking-[0.24em] text-[#00F5D4] uppercase tabular-nums">
                      TOUCHDOWN · CHALLENGER DEEP · 10,984m – 11,000m
                    </p>
                    <div className="mt-2 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                      <div>
                        <h2 className="font-serif text-4xl font-medium tracking-[0.03em] text-[#F1F8FA] sm:text-5xl">
                          Challenger Deep Floor
                        </h2>
                        <p className="mt-1.5 font-sans text-sm text-[#A8C5D1]">
                          Submersible ABYSSAL-IV resting on the Mariana Trench hadal plain.
                          Current Depth:{' '}
                          <span
                            data-testid="touchdown-current-depth"
                            className="font-mono tabular-nums text-[#E4F4F8]"
                          >
                            {formatDepth(telemetry.depthMeters)}
                          </span>
                          .
                        </p>
                      </div>
                      <div className="font-mono text-xs tracking-[0.18em] text-[#E6F1F5] tabular-nums">
                        <span className="text-[#8FB3C2]">DIVE COVERAGE: </span>
                        <span className="font-semibold text-[#00F5D4]">
                          {totalLoggedCount} / {contacts.length}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Dive Summary Split: Specimens & Artifacts */}
                  <div className="mt-6 grid grid-cols-1 gap-8 md:grid-cols-2">
                    {/* Specimens Column */}
                    <div>
                      <div className="mb-3 flex items-center justify-between border-b border-[#64DFDF]/18 pb-2">
                        <h3 className="font-mono text-xs font-semibold tracking-[0.2em] text-[#E6F1F5] uppercase tabular-nums">
                          Specimens ({loggedSpecimenCount} / {specimens.length})
                        </h3>
                        <span className="font-mono text-[10px] tracking-[0.16em] text-[#8FB3C2]">
                          BIOTA
                        </span>
                      </div>
                      <ul className="divide-y divide-[#64DFDF]/12">
                        {specimens.map((contact) => {
                          const isLogged = loggedSet.has(contact.id);
                          return (
                            <li key={contact.id} className="py-2">
                              {isLogged ? (
                                <button
                                  type="button"
                                  data-no-sonar="true"
                                  onClick={() => onInspectContact(contact.id)}
                                  className="flex w-full items-center justify-between gap-3 rounded px-2 py-1.5 text-left transition-colors hover:bg-[#00F5D4]/10"
                                >
                                  <div className="min-w-0">
                                    <span className="block truncate font-serif text-lg text-[#F1F8FA]">
                                      {contact.name}
                                    </span>
                                    <span className="block truncate font-serif text-xs italic text-[#93B6C4]">
                                      {contact.scientificName}
                                    </span>
                                  </div>
                                  <div className="flex shrink-0 items-center gap-2 font-mono text-[10px] tracking-[0.12em] tabular-nums">
                                    <span className="text-[#8FB3C2]">
                                      {formatDepth(contact.depthMeters)}
                                    </span>
                                    <span className="inline-flex items-center gap-1 rounded border border-[#00F5D4]/55 bg-[#00F5D4]/12 px-1.5 py-0.5 font-semibold text-[#00F5D4]">
                                      <Check className="h-3 w-3" aria-hidden="true" />
                                      LOGGED
                                    </span>
                                  </div>
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  data-no-sonar="true"
                                  onClick={() => onDiveToDepth(contact.depthMeters)}
                                  className="flex w-full items-center justify-between gap-3 rounded px-2 py-1.5 text-left text-[#8CA9B6] transition-colors hover:bg-[#64DFDF]/8 hover:text-[#D9ECF2]"
                                >
                                  <div className="min-w-0">
                                    <span className="block font-mono text-xs tracking-[0.12em] uppercase">
                                      Specimen Signal
                                    </span>
                                    <span className="block font-mono text-[10px] tracking-[0.12em] text-[#8CA9B6] uppercase tabular-nums">
                                      UNLOGGED · {formatDepth(contact.depthMeters)}
                                    </span>
                                  </div>
                                  <span className="inline-flex shrink-0 items-center gap-1 rounded border border-[#64DFDF]/25 px-2 py-0.5 font-mono text-[10px] tracking-[0.12em] text-[#9AC0CE] tabular-nums">
                                    <Compass className="h-3 w-3" aria-hidden="true" />
                                    Dive to {formatDepth(contact.depthMeters)}
                                  </span>
                                </button>
                              )}
                            </li>
                          );
                        })}
                      </ul>
                    </div>

                    {/* Artifacts Column */}
                    <div>
                      <div className="mb-3 flex items-center justify-between border-b border-[#64DFDF]/18 pb-2">
                        <h3 className="font-mono text-xs font-semibold tracking-[0.2em] text-[#E6F1F5] uppercase tabular-nums">
                          Artifacts ({loggedArtifactCount} / {artifacts.length})
                        </h3>
                        <span className="font-mono text-[10px] tracking-[0.16em] text-[#8FB3C2]">
                          RELICS
                        </span>
                      </div>
                      <ul className="divide-y divide-[#64DFDF]/12">
                        {artifacts.map((contact) => {
                          const isLogged = loggedSet.has(contact.id);
                          return (
                            <li key={contact.id} className="py-2">
                              {isLogged ? (
                                <button
                                  type="button"
                                  data-no-sonar="true"
                                  onClick={() => onInspectContact(contact.id)}
                                  className="flex w-full items-center justify-between gap-3 rounded px-2 py-1.5 text-left transition-colors hover:bg-[#FFE5B4]/10"
                                >
                                  <div className="min-w-0">
                                    <span className="block truncate font-serif text-lg text-[#F1F8FA]">
                                      {contact.name}
                                    </span>
                                    <span className="block truncate font-mono text-[10px] tracking-[0.14em] text-[#93B6C4] uppercase">
                                      {contact.classificationTag}
                                    </span>
                                  </div>
                                  <div className="flex shrink-0 items-center gap-2 font-mono text-[10px] tracking-[0.12em] tabular-nums">
                                    <span className="text-[#8FB3C2]">
                                      {formatDepth(contact.depthMeters)}
                                    </span>
                                    <span className="inline-flex items-center gap-1 rounded border border-[#FFE5B4]/55 bg-[#FFE5B4]/12 px-1.5 py-0.5 font-semibold text-[#FFE5B4]">
                                      <Check className="h-3 w-3" aria-hidden="true" />
                                      LOGGED
                                    </span>
                                  </div>
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  data-no-sonar="true"
                                  onClick={() => onDiveToDepth(contact.depthMeters)}
                                  className="flex w-full items-center justify-between gap-3 rounded px-2 py-1.5 text-left text-[#8CA9B6] transition-colors hover:bg-[#64DFDF]/8 hover:text-[#D9ECF2]"
                                >
                                  <div className="min-w-0">
                                    <span className="block font-mono text-xs tracking-[0.12em] uppercase">
                                      Artifact Contact
                                    </span>
                                    <span className="block font-mono text-[10px] tracking-[0.12em] text-[#8CA9B6] uppercase tabular-nums">
                                      UNLOGGED · {formatDepth(contact.depthMeters)}
                                    </span>
                                  </div>
                                  <span className="inline-flex shrink-0 items-center gap-1 rounded border border-[#64DFDF]/25 px-2 py-0.5 font-mono text-[10px] tracking-[0.12em] text-[#9AC0CE] tabular-nums">
                                    <Compass className="h-3 w-3" aria-hidden="true" />
                                    Dive to {formatDepth(contact.depthMeters)}
                                  </span>
                                </button>
                              )}
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  </div>

                  {/* Primary Touchdown Actions */}
                  <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-[#64DFDF]/18 pt-6">
                    <button
                      type="button"
                      data-no-sonar="true"
                      onClick={onResetDiveLog}
                      className="inline-flex items-center gap-2 rounded border border-[#FF2A85]/45 bg-[#FF2A85]/10 px-4 py-2 font-mono text-xs tracking-[0.16em] text-[#FFD3E5] uppercase transition-colors hover:border-[#FF2A85]/80 hover:bg-[#FF2A85]/20"
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Reset Dive Log</span>
                    </button>

                    <button
                      type="button"
                      data-no-sonar="true"
                      onClick={onAscendToSurface}
                      className="inline-flex items-center gap-2 rounded border border-[#00F5D4]/60 bg-[#00F5D4]/14 px-5 py-2 font-mono text-xs font-semibold tracking-[0.16em] text-[#E6F1F5] uppercase transition-colors hover:bg-[#00F5D4]/24"
                    >
                      <ArrowUp className="h-3.5 w-3.5 text-[#00F5D4]" aria-hidden="true" />
                      <span>Ascend to Surface</span>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </section>
        );
      })}
    </main>
  );
}
