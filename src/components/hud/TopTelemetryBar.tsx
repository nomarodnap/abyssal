import { Compass, Radio, Sun, Volume2, VolumeX } from 'lucide-react';

export interface TopTelemetryBarProps {
  hydrophoneEnabled: boolean;
  onToggleHydrophone: () => void;
  spotlightOn: boolean;
  spotlightAutoEngaged: boolean;
  onToggleSpotlight: () => void;
  loggedCount: number;
  totalCount: number;
  onJumpToTouchdown: () => void;
}

export function TopTelemetryBar({
  hydrophoneEnabled,
  onToggleHydrophone,
  spotlightOn,
  spotlightAutoEngaged,
  onToggleSpotlight,
  loggedCount,
  totalCount,
  onJumpToTouchdown,
}: TopTelemetryBarProps) {
  return (
    <header
      data-no-sonar="true"
      aria-label="Submersible instrumentation"
      className="fixed inset-x-0 top-0 z-30 border-b border-[#64DFDF]/20 bg-[rgba(4,9,16,0.84)] backdrop-blur-md"
    >
      <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-x-2 gap-y-1.5 px-3 py-2 sm:flex-nowrap sm:px-5 sm:py-2.5">
        {/* Vessel Identifier */}
        <div className="order-1 flex min-w-0 items-center gap-2 font-mono text-[11px] tracking-[0.22em] text-[#E6F1F5] sm:gap-2.5 sm:text-xs">
          <span
            aria-hidden="true"
            className="inline-flex h-2 w-2 shrink-0 rounded-full border border-[#00F5D4] bg-[#00F5D4]/80"
          />
          <span className="truncate font-semibold">ABYSSAL-IV</span>
          <span
            aria-hidden="true"
            className="hidden h-3.5 w-px bg-[#64DFDF]/25 lg:inline-block"
          />
          <span className="hidden text-[10px] tracking-[0.18em] text-[#8FB3C2] lg:inline">
            MARIANA TRENCH
          </span>
        </div>

        {/* Instrumentation Toggles (Dedicated row 2 on <640px, inline right on >=640px) */}
        <div
          data-no-sonar="true"
          className="order-3 flex w-full items-center justify-between gap-1.5 sm:order-2 sm:ml-auto sm:w-auto sm:justify-end sm:gap-2.5"
        >
          {/* Hydrophone Toggle */}
          <button
            type="button"
            data-no-sonar="true"
            aria-pressed={hydrophoneEnabled}
            onClick={onToggleHydrophone}
            className={`inline-flex items-center gap-1 rounded border px-2 py-1 font-mono text-[10px] tracking-[0.12em] whitespace-nowrap transition-colors sm:gap-1.5 sm:px-2.5 sm:py-1.5 sm:text-[11px] sm:tracking-[0.14em] ${
              hydrophoneEnabled
                ? 'border-[#00F5D4]/65 bg-[#00F5D4]/12 text-[#E6F1F5]'
                : 'border-[#64DFDF]/22 bg-[rgba(6,13,23,0.72)] text-[#A5C3D1] hover:border-[#64DFDF]/45 hover:text-[#E6F1F5]'
            }`}
          >
            {hydrophoneEnabled ? (
              <Volume2 className="h-3.5 w-3.5 shrink-0 text-[#00F5D4]" aria-hidden="true" />
            ) : (
              <VolumeX className="h-3.5 w-3.5 shrink-0 text-[#8FB3C2]" aria-hidden="true" />
            )}
            <span>HYDROPHONE</span>
            <span
              className={`rounded-sm border px-1 py-px text-[9px] font-semibold tracking-[0.12em] ${
                hydrophoneEnabled
                  ? 'border-[#00F5D4]/60 bg-[#00F5D4]/20 text-[#00F5D4]'
                  : 'border-[#8FB3C2]/30 text-[#9FBCCB]'
              }`}
            >
              {hydrophoneEnabled ? 'ON' : 'OFF'}
            </span>
          </button>

          {/* Spotlight Toggle */}
          <button
            type="button"
            data-no-sonar="true"
            aria-pressed={spotlightOn}
            onClick={onToggleSpotlight}
            className={`inline-flex items-center gap-1 rounded border px-2 py-1 font-mono text-[10px] tracking-[0.12em] whitespace-nowrap transition-colors sm:gap-1.5 sm:px-2.5 sm:py-1.5 sm:text-[11px] sm:tracking-[0.14em] ${
              spotlightOn
                ? 'border-[#FFE5B4]/65 bg-[#FFE5B4]/12 text-[#FFE5B4]'
                : 'border-[#64DFDF]/22 bg-[rgba(6,13,23,0.72)] text-[#A5C3D1] hover:border-[#64DFDF]/45 hover:text-[#E6F1F5]'
            }`}
          >
            {spotlightOn ? (
              <Sun className="h-3.5 w-3.5 shrink-0 text-[#FFE5B4]" aria-hidden="true" />
            ) : (
              <Radio className="h-3.5 w-3.5 shrink-0 text-[#8FB3C2]" aria-hidden="true" />
            )}
            <span>SPOTLIGHT [L]</span>
            <span
              className={`rounded-sm border px-1 py-px text-[9px] font-semibold tracking-[0.12em] ${
                spotlightOn
                  ? 'border-[#FFE5B4]/60 bg-[#FFE5B4]/20 text-[#FFE5B4]'
                  : 'border-[#8FB3C2]/30 text-[#9FBCCB]'
              }`}
            >
              {spotlightOn ? 'ON' : 'OFF'}
            </span>
            {spotlightAutoEngaged && (
              <span
                title="Spotlight auto-engaged below 1,000m"
                className="rounded-sm border border-[#FFE5B4]/40 bg-[#FFE5B4]/10 px-1 py-px text-[9px] tracking-[0.12em] text-[#FFE5B4]"
              >
                AUTO
              </span>
            )}
          </button>
        </div>

        {/* Logged Counter / Jump to Touchdown (Row 1 right on <640px, trailing on >=640px) */}
        <button
          type="button"
          data-no-sonar="true"
          onClick={onJumpToTouchdown}
          aria-label={`Logged ${loggedCount} of ${totalCount} Sonar Contacts. Jump to Touchdown Dive Summary`}
          className="order-2 inline-flex shrink-0 items-center gap-1.5 rounded border border-[#64DFDF]/30 bg-[rgba(6,13,23,0.78)] px-2 py-1 font-mono text-[10px] tracking-[0.12em] whitespace-nowrap text-[#E6F1F5] tabular-nums transition-colors hover:border-[#00F5D4]/65 hover:text-[#00F5D4] sm:order-3 sm:px-2.5 sm:py-1.5 sm:text-[11px] sm:tracking-[0.14em]"
        >
          <Compass className="h-3.5 w-3.5 shrink-0 text-[#00F5D4]" aria-hidden="true" />
          <span>
            LOGGED {loggedCount} / {totalCount}
          </span>
        </button>
      </div>
    </header>
  );
}
