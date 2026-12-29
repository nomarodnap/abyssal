import type { OceanZoneDefinition, TelemetryReading } from '../../domain/types';

export interface AltimeterRailProps {
  telemetry: TelemetryReading;
  zones?: readonly OceanZoneDefinition[];
}

interface AltimeterTick {
  readonly label: string;
  readonly progress: number;
}

const DEFAULT_ALTIMETER_TICKS: readonly AltimeterTick[] = [
  { label: '0m', progress: 0 },
  { label: '200m', progress: 0.16 },
  { label: '1,000m', progress: 0.36 },
  { label: '4,000m', progress: 0.62 },
  { label: '6,000m', progress: 0.8 },
  { label: '11,000m', progress: 1 },
];

const TRACK_TOP_Y = 8;
const TRACK_HEIGHT = 184;

function clampUnit(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

function formatDepth(depthMeters: number): string {
  return `${Math.round(depthMeters).toLocaleString('en-US')}m`;
}

function formatPressure(pressureAtm: number): string {
  if (pressureAtm < 10) {
    return `${pressureAtm.toFixed(1)} ATM`;
  }
  return `${Math.round(pressureAtm).toLocaleString('en-US')} ATM`;
}

function formatTemperature(temperatureC: number): string {
  return `${temperatureC.toFixed(1)}°C`;
}

function buildTicks(zones?: readonly OceanZoneDefinition[]): readonly AltimeterTick[] {
  if (!zones || zones.length === 0) {
    return DEFAULT_ALTIMETER_TICKS;
  }

  const ticks: AltimeterTick[] = zones.map((zone) => ({
    label: formatDepth(zone.minDepthMeters),
    progress: clampUnit(zone.startProgress),
  }));

  const deepest = zones[zones.length - 1];
  ticks.push({
    label: formatDepth(deepest.maxDepthMeters),
    progress: clampUnit(deepest.endProgress),
  });

  return ticks;
}

export function AltimeterRail({ telemetry, zones }: AltimeterRailProps) {
  const clampedProgress = clampUnit(telemetry.progress);
  const ticks = buildTicks(zones);
  const needleY = TRACK_TOP_Y + clampedProgress * TRACK_HEIGHT;

  return (
    <aside
      aria-label="Altimeter"
      data-no-sonar="true"
      className="fixed inset-x-3 bottom-3 z-20 flex flex-row items-center justify-between gap-2 rounded-lg border border-[#64DFDF]/20 bg-[rgba(4,9,16,0.84)] px-3 py-2 backdrop-blur-md md:inset-x-auto md:bottom-auto md:right-4 md:top-1/2 md:w-44 md:-translate-y-1/2 md:flex-col md:items-stretch md:gap-3 md:rounded-xl md:px-3.5 md:py-4"
    >
      {/* Desktop Header */}
      <div className="hidden items-center justify-between border-b border-[#64DFDF]/18 pb-2 md:flex">
        <span className="font-mono text-[10px] font-semibold tracking-[0.22em] text-[#8FB3C2]">
          ALTIMETER
        </span>
        <span className="font-mono text-[10px] tracking-[0.14em] text-[#00F5D4] uppercase">
          {telemetry.zoneName}
        </span>
      </div>

      {/* Live Readouts (shared single semantic DOM tree for mobile & desktop) */}
      <div className="flex flex-1 items-center justify-between gap-3 md:flex-col md:items-stretch md:gap-2.5">
        {/* Depth */}
        <div className="flex flex-col">
          <span className="font-mono text-[9px] tracking-[0.2em] text-[#8FB3C2] uppercase">
            DEPTH
          </span>
          <span className="font-mono text-sm font-semibold tracking-tight text-[#E6F1F5] tabular-nums md:text-lg">
            {formatDepth(telemetry.depthMeters)}
          </span>
        </div>

        {/* Pressure */}
        <div className="flex flex-col">
          <span className="font-mono text-[9px] tracking-[0.2em] text-[#8FB3C2] uppercase">
            PRESSURE
          </span>
          <span className="font-mono text-xs font-medium text-[#C5DDE6] tabular-nums md:text-sm">
            {formatPressure(telemetry.pressureAtm)}
          </span>
        </div>

        {/* Water Temperature */}
        <div className="flex flex-col">
          <span className="font-mono text-[9px] tracking-[0.2em] text-[#8FB3C2] uppercase">
            TEMP
          </span>
          <span className="font-mono text-xs font-medium text-[#C5DDE6] tabular-nums md:text-sm">
            {formatTemperature(telemetry.temperatureC)}
          </span>
        </div>

        {/* Active Ocean Zone on Mobile */}
        <div className="flex flex-col text-right md:hidden">
          <span className="font-mono text-[9px] tracking-[0.2em] text-[#8FB3C2] uppercase">
            ZONE
          </span>
          <span className="font-mono text-[11px] font-semibold tracking-[0.1em] text-[#00F5D4] uppercase">
            {telemetry.zoneName}
          </span>
        </div>
      </div>

      {/* Calibrated Vertical Altimeter Scale & Moving Depth Needle (Desktop) */}
      <div
        aria-hidden="true"
        className="hidden border-t border-[#64DFDF]/18 pt-2.5 md:block"
      >
        <svg
          viewBox="0 0 132 200"
          className="h-44 w-full overflow-visible"
          role="presentation"
        >
          {/* Vertical Spine */}
          <line
            x1="28"
            y1={TRACK_TOP_Y}
            x2="28"
            y2={TRACK_TOP_Y + TRACK_HEIGHT}
            stroke="rgba(100, 223, 223, 0.28)"
            strokeWidth="1"
          />

          {/* Active Depth Trail */}
          <line
            x1="28"
            y1={TRACK_TOP_Y}
            x2="28"
            y2={needleY}
            stroke="#00F5D4"
            strokeWidth="2"
          />

          {/* Fine Intermediate Graduation Ticks */}
          {Array.from({ length: 21 }, (_, idx) => {
            const y = TRACK_TOP_Y + (idx / 20) * TRACK_HEIGHT;
            return (
              <line
                key={idx}
                x1="22"
                y1={y}
                x2="28"
                y2={y}
                stroke="rgba(143, 179, 194, 0.3)"
                strokeWidth="0.75"
              />
            );
          })}

          {/* Calibrated Zone Boundary Ticks */}
          {ticks.map((tick) => {
            const y = TRACK_TOP_Y + tick.progress * TRACK_HEIGHT;
            return (
              <g key={`${tick.label}-${tick.progress}`}>
                <line
                  x1="18"
                  y1={y}
                  x2="34"
                  y2={y}
                  stroke="rgba(100, 223, 223, 0.55)"
                  strokeWidth="1"
                />
                <text
                  x="42"
                  y={y + 3}
                  fill="#8FB3C2"
                  fontSize="9"
                  fontFamily="var(--font-mono)"
                  className="tabular-nums"
                >
                  {tick.label}
                </text>
              </g>
            );
          })}

          {/* Moving Depth Needle */}
          <g
            data-testid="altimeter-needle"
            data-progress={clampedProgress.toFixed(3)}
            transform={`translate(0 ${needleY.toFixed(2)})`}
          >
            <polygon points="8,-4 17,0 8,4" fill="#00F5D4" />
            <line
              x1="17"
              y1="0"
              x2="38"
              y2="0"
              stroke="#00F5D4"
              strokeWidth="1.5"
            />
            <circle cx="28" cy="0" r="3" fill="#02050A" stroke="#00F5D4" strokeWidth="1.5" />
          </g>
        </svg>
      </div>
    </aside>
  );
}
