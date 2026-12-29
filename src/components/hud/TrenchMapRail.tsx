import type {
  OceanZoneDefinition,
  OceanZoneId,
  TelemetryReading,
} from '../../domain/types';

export interface TrenchMapRailProps {
  zones: readonly OceanZoneDefinition[];
  telemetry: TelemetryReading;
  onDiveToZone: (zoneId: OceanZoneId) => void;
}

const PROFILE_TOP = 10;
const PROFILE_HEIGHT = 180;

function clampUnit(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

function formatDepthBoundary(depthMeters: number): string {
  return `${Math.round(depthMeters).toLocaleString('en-US')}m`;
}

export function TrenchMapRail({
  zones,
  telemetry,
  onDiveToZone,
}: TrenchMapRailProps) {
  const clampedProgress = clampUnit(telemetry.progress);
  const submersibleY = PROFILE_TOP + clampedProgress * PROFILE_HEIGHT;

  return (
    <nav
      aria-label="Trench Cross-Section Map"
      data-no-sonar="true"
      className="fixed inset-x-3 top-[5.5rem] z-20 flex flex-row items-center gap-1 overflow-x-auto rounded-lg border border-[#64DFDF]/20 bg-[rgba(4,9,16,0.84)] px-1.5 py-1.5 backdrop-blur-md [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:top-16 md:inset-x-auto md:left-4 md:top-1/2 md:w-52 md:-translate-y-1/2 md:flex-col md:items-stretch md:gap-2.5 md:overflow-visible md:rounded-xl md:px-3 md:py-3.5"
    >
      {/* Desktop Header */}
      <div className="hidden items-center justify-between border-b border-[#64DFDF]/18 pb-2 md:flex">
        <span className="font-mono text-[10px] font-semibold tracking-[0.2em] text-[#8FB3C2]">
          TRENCH MAP
        </span>
        <span className="font-mono text-[9px] tracking-[0.16em] text-[#64DFDF]/80">
          11,000m
        </span>
      </div>

      {/* Bathymetric Cross-Section Profile SVG (Desktop) */}
      <div aria-hidden="true" className="hidden md:block">
        <svg
          viewBox="0 0 168 200"
          className="h-36 w-full overflow-visible"
          role="presentation"
        >
          <defs>
            <linearGradient id="mariana-trench-water" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0E4D64" stopOpacity="0.65" />
              <stop offset="22%" stopColor="#071E3D" stopOpacity="0.72" />
              <stop offset="55%" stopColor="#02050A" stopOpacity="0.88" />
              <stop offset="100%" stopColor="#000000" stopOpacity="0.96" />
            </linearGradient>
          </defs>

          {/* Pelagic Water Column Silhouette */}
          <path
            d="M 8 10 L 160 10 L 152 44 L 134 86 L 116 132 L 96 178 L 84 190 L 72 178 L 52 132 L 34 86 L 16 44 Z"
            fill="url(#mariana-trench-water)"
            stroke="rgba(100, 223, 223, 0.24)"
            strokeWidth="1"
          />

          {/* Left & Right Bathymetric Canyon Ridges */}
          <path
            d="M 4 10 L 16 44 L 34 86 L 52 132 L 72 178 L 84 190 L 96 178 L 116 132 L 134 86 L 152 44 L 164 10"
            fill="none"
            stroke="rgba(143, 179, 194, 0.55)"
            strokeWidth="1.25"
          />

          {/* Ocean Zone Strata Horizontal Hairlines */}
          {zones.map((zone) => {
            const y = PROFILE_TOP + clampUnit(zone.startProgress) * PROFILE_HEIGHT;
            const isZoneActive = zone.id === telemetry.zoneId;
            return (
              <line
                key={zone.id}
                x1="8"
                y1={y}
                x2="160"
                y2={y}
                stroke={
                  isZoneActive
                    ? 'rgba(0, 245, 212, 0.7)'
                    : 'rgba(100, 223, 223, 0.18)'
                }
                strokeDasharray={isZoneActive ? undefined : '2 3'}
                strokeWidth={isZoneActive ? '1.2' : '0.8'}
              />
            );
          })}

          {/* Challenger Deep Floor Marker */}
          <line
            x1="66"
            y1="190"
            x2="102"
            y2="190"
            stroke="#00F5D4"
            strokeWidth="1.25"
          />

          {/* Live Submersible Indicator */}
          <g
            data-testid="trench-submersible-marker"
            data-progress={clampedProgress.toFixed(3)}
            transform={`translate(0 ${submersibleY.toFixed(2)})`}
          >
            <line
              x1="12"
              y1="0"
              x2="156"
              y2="0"
              stroke="rgba(0, 245, 212, 0.45)"
              strokeWidth="1"
            />
            <circle
              cx="84"
              cy="0"
              r="5.5"
              fill="rgba(0, 245, 212, 0.16)"
              stroke="#00F5D4"
              strokeWidth="1.2"
            />
            <polygon points="84,-3 87,0 84,3 81,0" fill="#00F5D4" />
          </g>
        </svg>
      </div>

      {/* Clickable Ocean Zone Markers (Single Semantic List: horizontal on mobile, vertical on desktop) */}
      <ul className="flex flex-1 flex-row items-center justify-between gap-1 md:flex-col md:items-stretch md:gap-1">
        {zones.map((zone) => {
          const isActive = zone.id === telemetry.zoneId;
          return (
            <li key={zone.id} className="shrink-0 md:w-full">
              <button
                type="button"
                data-no-sonar="true"
                aria-current={isActive ? 'location' : undefined}
                onClick={() => onDiveToZone(zone.id)}
                className={`group flex w-full items-center justify-between gap-1 rounded border px-1.5 py-1 text-left font-mono text-[10px] tracking-[0.1em] transition-colors md:gap-1.5 md:px-2.5 md:py-1.5 md:tracking-[0.12em] ${
                  isActive
                    ? 'border-[#00F5D4]/65 bg-[#00F5D4]/12 text-[#E6F1F5]'
                    : 'border-transparent bg-transparent text-[#96B6C5] hover:border-[#64DFDF]/35 hover:bg-[rgba(12,24,38,0.6)] hover:text-[#E6F1F5]'
                }`}
              >
                <span className="flex items-center gap-1.5">
                  {/* Non-color geometric shape indicator: solid diamond when active, hollow circle when inactive */}
                  <span aria-hidden="true" className="inline-flex h-2.5 w-2.5 items-center justify-center">
                    {isActive ? (
                      <span className="h-2 w-2 rotate-45 border border-[#00F5D4] bg-[#00F5D4]" />
                    ) : (
                      <span className="h-1.5 w-1.5 rounded-full border border-[#8FB3C2]/70" />
                    )}
                  </span>
                  <span className={isActive ? 'font-semibold text-[#E6F1F5]' : ''}>
                    {zone.name}
                  </span>
                  {isActive && (
                    <span className="sr-only"> (current Ocean Zone)</span>
                  )}
                </span>
                <span className="hidden text-[9px] text-[#8FB3C2] tabular-nums md:inline">
                  {formatDepthBoundary(zone.minDepthMeters)}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
