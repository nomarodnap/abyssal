import { useId } from 'react';
import type { SonarContact } from '../../domain/types';

export type SpecimenSvgVariant = 'field' | 'blueprint';

export interface SpecimenSvgProps {
  contact: SonarContact;
  variant?: SpecimenSvgVariant;
  activeCalloutId?: string | null;
  reducedMotion?: boolean;
  /** Body / anatomical etching visibility in [0, 1] (used by SpecimenField under dark-zone Spotlight) */
  detailOpacity?: number;
  /** Bioluminescent emission visibility in [0, 1] (emits faint cues outside Spotlight for Specimens) */
  biolumOpacity?: number;
  className?: string;
}

interface PlateRenderContext {
  uid: string;
  accent: string;
  isBlueprint: boolean;
  animated: boolean;
  detailOpacity: number;
  biolumOpacity: number;
  opacityTransition: string;
}

const SVG_KEYFRAMES = `
@media (prefers-reduced-motion: no-preference) {
  .abyssal-svg-sway {
    transform-box: fill-box;
    transform-origin: center;
    animation: abyssal-svg-sway 5.4s ease-in-out infinite;
  }
  .abyssal-svg-pulse-slow {
    transform-box: fill-box;
    transform-origin: center;
    animation: abyssal-svg-pulse-slow 3.8s ease-in-out infinite;
  }
  .abyssal-svg-alarm-a {
    transform-box: fill-box;
    transform-origin: center;
    animation: abyssal-svg-alarm 1.6s ease-in-out infinite;
  }
  .abyssal-svg-alarm-b {
    transform-box: fill-box;
    transform-origin: center;
    animation: abyssal-svg-alarm 1.6s ease-in-out 0.4s infinite;
  }
  .abyssal-svg-alarm-c {
    transform-box: fill-box;
    transform-origin: center;
    animation: abyssal-svg-alarm 1.6s ease-in-out 0.8s infinite;
  }
  .abyssal-svg-alarm-d {
    transform-box: fill-box;
    transform-origin: center;
    animation: abyssal-svg-alarm 1.6s ease-in-out 1.2s infinite;
  }
  .abyssal-svg-plume {
    transform-box: fill-box;
    transform-origin: center bottom;
    animation: abyssal-svg-plume 5.2s ease-in-out infinite;
  }
  .abyssal-svg-beacon {
    transform-box: fill-box;
    transform-origin: center;
    animation: abyssal-svg-beacon 3.2s ease-in-out infinite;
  }
}
@keyframes abyssal-svg-sway {
  0%, 100% { transform: translateY(0px) rotate(0deg); }
  50% { transform: translateY(-3px) rotate(0.9deg); }
}
@keyframes abyssal-svg-pulse-slow {
  0%, 100% { opacity: 0.68; transform: scale(0.98); }
  50% { opacity: 1; transform: scale(1.03); }
}
@keyframes abyssal-svg-alarm {
  0%, 100% { opacity: 0.25; transform: scale(0.96); }
  45% { opacity: 1; transform: scale(1.05); }
}
@keyframes abyssal-svg-plume {
  0%, 100% { opacity: 0.55; transform: translateY(2px) scale(0.97); }
  50% { opacity: 0.88; transform: translateY(-5px) scale(1.04); }
}
@keyframes abyssal-svg-beacon {
  0%, 100% { opacity: 0.35; transform: scale(0.94); }
  50% { opacity: 1; transform: scale(1.08); }
}
`;

function renderBlueprintBackdrop(
  contact: SonarContact,
  uid: string,
  activeCalloutId: string | null | undefined,
) {
  const activeCallout = activeCalloutId
    ? contact.callouts.find((c) => c.id === activeCalloutId) ?? null
    : null;
  const cx = activeCallout ? (activeCallout.xPercent / 100) * 320 : null;
  const cy = activeCallout ? (activeCallout.yPercent / 100) * 220 : null;

  return (
    <g aria-hidden="true">
      <defs>
        <pattern
          id={`${uid}-bp-grid`}
          width="20"
          height="20"
          patternUnits="userSpaceOnUse"
        >
          <path
            d="M 20 0 L 0 0 0 20"
            fill="none"
            stroke="#64DFDF"
            strokeOpacity="0.11"
            strokeWidth="0.6"
          />
        </pattern>
      </defs>

      {/* Subtle bathymetric schematic grid */}
      <rect x="8" y="8" width="304" height="204" fill={`url(#${uid}-bp-grid)`} />

      {/* Outer registration border + corner L-brackets */}
      <rect
        x="8"
        y="8"
        width="304"
        height="204"
        fill="none"
        stroke="#00F5D4"
        strokeOpacity="0.22"
        strokeWidth="0.8"
      />
      <path
        d="M 8 22 L 8 8 L 22 8 M 298 8 L 312 8 L 312 22 M 8 198 L 8 212 L 22 212 M 298 212 L 312 212 L 312 198"
        fill="none"
        stroke="#00F5D4"
        strokeOpacity="0.65"
        strokeWidth="1.2"
      />

      {/* Orthogonal specimen datum axes */}
      <line
        x1="160"
        y1="14"
        x2="160"
        y2="206"
        stroke="#64DFDF"
        strokeOpacity="0.16"
        strokeWidth="0.7"
        strokeDasharray="3 4"
      />
      <line
        x1="14"
        y1="110"
        x2="306"
        y2="110"
        stroke="#64DFDF"
        strokeOpacity="0.16"
        strokeWidth="0.7"
        strokeDasharray="3 4"
      />

      {/* Bottom scale tick graduation */}
      {Array.from({ length: 13 }, (_, idx) => {
        const x = 32 + idx * 21.33;
        const major = idx % 3 === 0;
        return (
          <line
            key={idx}
            x1={x}
            y1={major ? 204 : 207}
            x2={x}
            y2={212}
            stroke="#64DFDF"
            strokeOpacity={major ? '0.45' : '0.24'}
            strokeWidth="0.8"
          />
        );
      })}

      {/* Active Anatomy Callout registration crosshairs */}
      {cx !== null && cy !== null && (
        <g>
          <line
            x1="12"
            y1={cy}
            x2="308"
            y2={cy}
            stroke="#00F5D4"
            strokeOpacity="0.34"
            strokeWidth="0.75"
            strokeDasharray="4 3"
          />
          <line
            x1={cx}
            y1="12"
            x2={cx}
            y2="208"
            stroke="#00F5D4"
            strokeOpacity="0.34"
            strokeWidth="0.75"
            strokeDasharray="4 3"
          />
          <circle
            cx={cx}
            cy={cy}
            r="14"
            fill="none"
            stroke="#00F5D4"
            strokeOpacity="0.58"
            strokeWidth="0.9"
            strokeDasharray="3 2"
          />
          <circle
            cx={cx}
            cy={cy}
            r="4.5"
            fill="none"
            stroke="#FFE5B4"
            strokeOpacity="0.9"
            strokeWidth="1"
          />
        </g>
      )}
    </g>
  );
}

/* 1. Moon Jellyfish (Aurelia aurita) */
function renderMoonJellyfish(ctx: PlateRenderContext) {
  const { uid, isBlueprint, animated, detailOpacity, biolumOpacity } = ctx;
  const strokeMain = isBlueprint ? '#B8F7F2' : '#96E6E6';
  return (
    <g className={animated ? 'abyssal-svg-sway' : undefined}>
      <defs>
        <radialGradient id={`${uid}-mj-bell`} cx="50%" cy="32%" r="65%">
          <stop offset="0%" stopColor="#E0FFFC" stopOpacity="0.48" />
          <stop offset="55%" stopColor="#64DFDF" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#0E4D64" stopOpacity="0.06" />
        </radialGradient>
        <radialGradient id={`${uid}-mj-glow`} cx="50%" cy="45%" r="52%">
          <stop offset="0%" stopColor="#64DFDF" stopOpacity="0.55" />
          <stop offset="100%" stopColor="#00F5D4" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Anatomical translucent saucer bell + oral arms */}
      <g style={{ opacity: detailOpacity, transition: ctx.opacityTransition }}>
        {/* Saucer bell dome */}
        <path
          d="M 78 102 C 78 44, 242 44, 242 102 C 234 114, 214 118, 198 113 C 186 118, 174 118, 160 115 C 146 118, 134 118, 122 113 C 106 118, 86 114, 78 102 Z"
          fill={`url(#${uid}-mj-bell)`}
          stroke={strokeMain}
          strokeOpacity={isBlueprint ? '0.85' : '0.7'}
          strokeWidth="1.35"
        />
        {/* Inner subumbrella vault */}
        <path
          d="M 94 101 C 104 64, 216 64, 226 101"
          fill="none"
          stroke={strokeMain}
          strokeOpacity="0.34"
          strokeWidth="0.9"
          strokeDasharray="2 3"
        />
        {/* Fine radial canals */}
        {[95, 112, 128, 144, 160, 176, 192, 208, 225].map((x, idx) => (
          <path
            key={idx}
            d={`M 160 72 Q ${(160 + x) / 2} 84, ${x} 106`}
            fill="none"
            stroke="#9CF6F6"
            strokeOpacity="0.28"
            strokeWidth="0.65"
          />
        ))}
        {/* Four ruffled oral arms */}
        <path
          d="M 146 109 C 138 132, 149 148, 138 170 C 133 180, 142 192, 136 202"
          fill="none"
          stroke="#B4F5F5"
          strokeOpacity="0.6"
          strokeWidth="2.1"
          strokeLinecap="round"
        />
        <path
          d="M 155 111 C 151 136, 161 154, 152 178 C 149 189, 155 198, 151 206"
          fill="none"
          stroke="#D4FCFC"
          strokeOpacity="0.7"
          strokeWidth="2.3"
          strokeLinecap="round"
        />
        <path
          d="M 167 111 C 173 136, 163 154, 172 178 C 175 189, 169 198, 173 205"
          fill="none"
          stroke="#D4FCFC"
          strokeOpacity="0.68"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <path
          d="M 176 109 C 185 132, 174 148, 185 170 C 190 180, 181 190, 186 200"
          fill="none"
          stroke="#B4F5F5"
          strokeOpacity="0.56"
          strokeWidth="1.9"
          strokeLinecap="round"
        />
        {/* Delicate marginal tentacles */}
        {[84, 96, 108, 120, 134, 188, 200, 212, 224, 236].map((x, idx) => (
          <path
            key={idx}
            d={`M ${x} 108 C ${x - 3} 132, ${x + 4} 152, ${x - 2} ${174 + (idx % 3) * 10}`}
            fill="none"
            stroke="#64DFDF"
            strokeOpacity="0.34"
            strokeWidth="0.7"
          />
        ))}
      </g>

      {/* Opalescent bioluminescent horseshoe gonads + bell rim */}
      <g
        className={animated ? 'abyssal-svg-pulse-slow' : undefined}
        style={{ opacity: biolumOpacity, transition: ctx.opacityTransition }}
      >
        <ellipse cx="160" cy="82" rx="48" ry="22" fill={`url(#${uid}-mj-glow)`} />
        {/* Four iconic Aurelia horseshoe gonads */}
        <path
          d="M 142 74 A 8.5 8.5 0 1 0 152 86"
          fill="none"
          stroke="#E5FFFE"
          strokeWidth="1.7"
          strokeLinecap="round"
        />
        <path
          d="M 178 74 A 8.5 8.5 0 1 1 168 86"
          fill="none"
          stroke="#E5FFFE"
          strokeWidth="1.7"
          strokeLinecap="round"
        />
        <path
          d="M 147 92 A 8 8 0 1 1 157 96"
          fill="none"
          stroke="#64DFDF"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <path
          d="M 173 92 A 8 8 0 1 0 163 96"
          fill="none"
          stroke="#64DFDF"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        {/* Scalloped bell rim highlight */}
        <path
          d="M 80 102 C 112 117, 208 117, 240 102"
          fill="none"
          stroke="#00F5D4"
          strokeOpacity="0.72"
          strokeWidth="1.15"
        />
      </g>
    </g>
  );
}

/* 2. Comb Jelly (Mnemiopsis leidyi) */
function renderCombJelly(ctx: PlateRenderContext) {
  const { uid, isBlueprint, animated, detailOpacity, biolumOpacity } = ctx;
  const combOffsets = [-42, -28, -14, -4, 4, 14, 28, 42];
  return (
    <g className={animated ? 'abyssal-svg-sway' : undefined}>
      <defs>
        <radialGradient id={`${uid}-cj-body`} cx="50%" cy="42%" r="58%">
          <stop offset="0%" stopColor="#9EFFF4" stopOpacity="0.22" />
          <stop offset="65%" stopColor="#071E3D" stopOpacity="0.3" />
          <stop offset="100%" stopColor="#00F5D4" stopOpacity="0.08" />
        </radialGradient>
        <linearGradient id={`${uid}-cj-irid`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#00F5D4" />
          <stop offset="38%" stopColor="#7DF9FF" />
          <stop offset="68%" stopColor="#FF2A85" />
          <stop offset="100%" stopColor="#00F5D4" />
        </linearGradient>
      </defs>

      {/* Translucent ctenophore body + bilateral oral lobes */}
      <g style={{ opacity: detailOpacity, transition: ctx.opacityTransition }}>
        {/* Main bell/body contour */}
        <path
          d="M 160 28 C 206 28, 224 72, 222 118 C 221 154, 205 186, 185 190 C 173 192, 168 176, 160 166 C 152 176, 147 192, 135 190 C 115 186, 99 154, 98 118 C 96 72, 114 28, 160 28 Z"
          fill={`url(#${uid}-cj-body)`}
          stroke="#9CECE6"
          strokeOpacity={isBlueprint ? '0.82' : '0.62'}
          strokeWidth="1.25"
        />
        {/* Inner oral lobes & stomodeum canal */}
        <path
          d="M 160 36 L 160 164"
          stroke="#72E5DC"
          strokeOpacity="0.34"
          strokeWidth="0.9"
          strokeDasharray="2 3"
        />
        <path
          d="M 142 54 C 152 78, 152 128, 142 162 M 178 54 C 168 78, 168 128, 178 162"
          fill="none"
          stroke="#8BECE6"
          strokeOpacity="0.3"
          strokeWidth="0.85"
        />
        {/* Apical statocyst organ */}
        <circle
          cx="160"
          cy="37"
          r="3.2"
          fill="none"
          stroke="#00F5D4"
          strokeOpacity="0.7"
          strokeWidth="0.9"
        />
      </g>

      {/* Eight iridescent comb rows (ctenes) refracting #00F5D4 & #FF2A85 */}
      <g
        className={animated ? 'abyssal-svg-pulse-slow' : undefined}
        style={{ opacity: biolumOpacity, transition: ctx.opacityTransition }}
      >
        {combOffsets.map((dx, rowIndex) => {
          const ctrlX = 160 + dx * 1.45;
          const endX = 160 + dx * 0.85;
          const d = `M ${160 + dx * 0.25} 36 Q ${ctrlX} 108, ${endX} 174`;
          const isCoralHighlight = rowIndex % 2 === 1;
          return (
            <g key={rowIndex}>
              <path
                d={d}
                fill="none"
                stroke={`url(#${uid}-cj-irid)`}
                strokeOpacity="0.85"
                strokeWidth={Math.abs(dx) < 20 ? '1.8' : '1.4'}
                strokeDasharray="3.5 3.5"
                strokeLinecap="round"
              />
              <path
                d={d}
                fill="none"
                stroke={isCoralHighlight ? '#FF2A85' : '#00F5D4'}
                strokeOpacity="0.32"
                strokeWidth="3.6"
                strokeDasharray="2 10"
                strokeLinecap="round"
              />
            </g>
          );
        })}
      </g>
    </g>
  );
}

/* 3. Vampire Squid (Vampyroteuthis infernalis) */
function renderVampireSquid(ctx: PlateRenderContext) {
  const { uid, isBlueprint, animated, detailOpacity, biolumOpacity } = ctx;
  return (
    <g className={animated ? 'abyssal-svg-sway' : undefined}>
      <defs>
        <radialGradient id={`${uid}-vs-mantle`} cx="50%" cy="35%" r="65%">
          <stop offset="0%" stopColor="#691E35" stopOpacity="0.88" />
          <stop offset="62%" stopColor="#2B0A18" stopOpacity="0.92" />
          <stop offset="100%" stopColor="#12050B" stopOpacity="0.96" />
        </radialGradient>
        <radialGradient id={`${uid}-vs-phot`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#00F5D4" stopOpacity="0.95" />
          <stop offset="100%" stopColor="#00F5D4" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Crimson-obsidian cloak, mantle, ear-like paddle fins, cirri-lined webbing */}
      <g style={{ opacity: detailOpacity, transition: ctx.opacityTransition }}>
        {/* Paddle-shaped lateral mantle fins */}
        <path
          d="M 134 52 C 110 38, 92 48, 99 66 C 105 79, 125 76, 137 68 Z"
          fill="#3C1021"
          stroke={isBlueprint ? '#D8A2B4' : '#94435E'}
          strokeWidth="1.15"
        />
        <path
          d="M 186 52 C 210 38, 228 48, 221 66 C 215 79, 195 76, 183 68 Z"
          fill="#3C1021"
          stroke={isBlueprint ? '#D8A2B4' : '#94435E'}
          strokeWidth="1.15"
        />
        {/* Gelatinous bell mantle */}
        <path
          d="M 160 28 C 186 28, 198 56, 195 88 C 194 99, 189 107, 184 112 L 136 112 C 131 107, 126 99, 125 88 C 122 56, 134 28, 160 28 Z"
          fill={`url(#${uid}-vs-mantle)`}
          stroke={isBlueprint ? '#E5B4C4' : '#A94F6D'}
          strokeWidth="1.25"
        />
        {/* Scientific mantle longitudinal etching lines */}
        <path
          d="M 145 42 C 143 66, 144 88, 146 106 M 160 34 L 160 108 M 175 42 C 177 66, 176 88, 174 106"
          fill="none"
          stroke="#C26E8A"
          strokeOpacity="0.28"
          strokeWidth="0.7"
        />
        {/* Webbed umbrella cloak */}
        <path
          d="M 134 108 C 106 124, 80 152, 74 182 C 95 174, 110 184, 122 192 C 136 181, 148 188, 160 196 C 172 188, 184 181, 198 192 C 210 184, 225 174, 246 182 C 240 152, 214 124, 186 108 Z"
          fill={`url(#${uid}-vs-mantle)`}
          stroke={isBlueprint ? '#E5B4C4' : '#9E4664'}
          strokeWidth="1.2"
        />
        {/* Eight arm ribs radiating across the cloak */}
        {[
          'M 138 112 Q 108 144, 78 180',
          'M 145 112 Q 124 148, 102 182',
          'M 152 112 Q 140 152, 126 190',
          'M 158 112 Q 156 154, 152 193',
          'M 162 112 Q 164 154, 168 193',
          'M 168 112 Q 180 152, 194 190',
          'M 175 112 Q 196 148, 218 182',
          'M 182 112 Q 212 144, 242 180',
        ].map((d, idx) => (
          <path
            key={idx}
            d={d}
            fill="none"
            stroke="#C9738F"
            strokeOpacity="0.46"
            strokeWidth="1"
          />
        ))}
        {/* Delicate fleshy cirri filaments along lower web rim */}
        {[92, 114, 138, 160, 182, 206, 228].map((x, idx) => (
          <path
            key={idx}
            d={`M ${x} 178 L ${x + (idx % 2 === 0 ? -2 : 2)} 188`}
            stroke="#DF94AC"
            strokeOpacity="0.55"
            strokeWidth="0.9"
            strokeLinecap="round"
          />
        ))}
        {/* Retractile sensory velar filaments */}
        <path
          d="M 127 116 C 102 118, 86 132, 72 128 M 193 116 C 218 118, 234 132, 248 128"
          fill="none"
          stroke="#64DFDF"
          strokeOpacity="0.5"
          strokeWidth="0.85"
          strokeDasharray="2 2"
        />
        {/* Anatomical optical capsule (scientific cross-section ring, non-cartoon) */}
        <circle
          cx="144"
          cy="100"
          r="5.2"
          fill="#061D29"
          stroke="#64DFDF"
          strokeOpacity="0.72"
          strokeWidth="1"
        />
        <circle
          cx="176"
          cy="100"
          r="5.2"
          fill="#061D29"
          stroke="#64DFDF"
          strokeOpacity="0.72"
          strokeWidth="1"
        />
      </g>

      {/* Bioluminescent mantle fin-base photophores & arm-tip organs */}
      <g
        className={animated ? 'abyssal-svg-pulse-slow' : undefined}
        style={{ opacity: biolumOpacity, transition: ctx.opacityTransition }}
      >
        {/* Fin-base paired composite photophores */}
        {[
          [139, 64, 5.5],
          [181, 64, 5.5],
          [160, 46, 4.2],
          [78, 180, 4.4],
          [102, 182, 3.8],
          [126, 190, 4.2],
          [160, 195, 4.4],
          [194, 190, 4.2],
          [218, 182, 3.8],
          [242, 180, 4.4],
        ].map(([cx, cy, r], idx) => (
          <g key={idx}>
            <circle cx={cx} cy={cy} r={r * 2.1} fill={`url(#${uid}-vs-phot)`} opacity="0.75" />
            <circle cx={cx} cy={cy} r={r * 0.48} fill="#E4FFFC" />
          </g>
        ))}
      </g>
    </g>
  );
}

/* 4. Humpback Anglerfish (Melanocetus johnsonii) */
function renderHumpbackAnglerfish(ctx: PlateRenderContext) {
  const { uid, isBlueprint, animated, detailOpacity, biolumOpacity } = ctx;
  return (
    <g className={animated ? 'abyssal-svg-sway' : undefined}>
      <defs>
        <radialGradient id={`${uid}-ha-body`} cx="45%" cy="48%" r="60%">
          <stop offset="0%" stopColor="#1B2838" stopOpacity="0.96" />
          <stop offset="68%" stopColor="#091019" stopOpacity="0.98" />
          <stop offset="100%" stopColor="#02050A" stopOpacity="1" />
        </radialGradient>
        <radialGradient id={`${uid}-ha-esca`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="1" />
          <stop offset="28%" stopColor="#00F5D4" stopOpacity="0.9" />
          <stop offset="65%" stopColor="#00F5D4" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#00F5D4" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Deep-sea obsidian silhouette + etched fin rays + translucent needle jaw */}
      <g style={{ opacity: detailOpacity, transition: ctx.opacityTransition }}>
        {/* Caudal tail fin with delicate etched rays */}
        <path
          d="M 224 114 C 246 92, 266 84, 276 86 C 272 104, 270 120, 276 140 C 264 142, 246 134, 224 124 Z"
          fill="#0B131E"
          stroke={isBlueprint ? '#98D4DC' : '#4E7282'}
          strokeWidth="1.05"
        />
        {[92, 102, 112, 122, 132].map((y, idx) => (
          <line
            key={idx}
            x1="226"
            y1="118"
            x2="271"
            y2={y}
            stroke="#6FA0B0"
            strokeOpacity="0.45"
            strokeWidth="0.7"
          />
        ))}
        {/* Dorsal & anal fin rays */}
        <path
          d="M 188 76 C 204 58, 222 60, 226 88"
          fill="none"
          stroke="#5C8494"
          strokeWidth="1"
        />
        <path
          d="M 190 158 C 206 172, 222 168, 224 142"
          fill="none"
          stroke="#5C8494"
          strokeWidth="1"
        />
        {/* Globular Melanocetus body + steeply upturned lower jaw */}
        <path
          d="M 96 108 C 102 74, 144 58, 186 72 C 212 80, 224 98, 228 118 C 224 142, 206 164, 174 169 C 138 174, 96 160, 82 138 C 77 130, 84 124, 96 124 L 136 132 C 122 122, 108 114, 96 108 Z"
          fill={`url(#${uid}-ha-body)`}
          stroke={isBlueprint ? '#9DE5EC' : '#4F7788'}
          strokeWidth="1.35"
        />
        {/* Scientific lateral line & dermal papillae etching */}
        <path
          d="M 122 92 C 150 86, 182 94, 212 114"
          fill="none"
          stroke="#64DFDF"
          strokeOpacity="0.28"
          strokeWidth="0.8"
          strokeDasharray="2 3"
        />
        <path
          d="M 130 150 C 158 156, 184 152, 206 138"
          fill="none"
          stroke="#64DFDF"
          strokeOpacity="0.22"
          strokeWidth="0.75"
          strokeDasharray="2 3"
        />
        {/* Pectoral fan fin */}
        <path
          d="M 156 122 C 172 116, 184 122, 182 134 C 174 139, 162 136, 156 128 Z"
          fill="#0F1B29"
          stroke="#5C8696"
          strokeOpacity="0.7"
          strokeWidth="0.9"
        />
        {/* Recessed optical organ (minimal scientific socket — NOT a cartoon eye) */}
        <circle
          cx="124"
          cy="94"
          r="3.2"
          fill="#02050A"
          stroke="#7FAAB8"
          strokeOpacity="0.65"
          strokeWidth="0.85"
        />
        {/* Long translucent hinged needle fangs along upper & upturned lower jaws */}
        {[
          'M 86 136 L 94 114',
          'M 94 138 L 103 116',
          'M 103 140 L 111 120',
          'M 113 141 L 120 124',
          'M 123 140 L 128 128',
          'M 97 109 L 94 123',
          'M 106 112 L 104 126',
          'M 116 116 L 114 128',
          'M 126 120 L 125 130',
        ].map((d, idx) => (
          <path
            key={idx}
            d={d}
            stroke="#D6F4F7"
            strokeOpacity="0.82"
            strokeWidth="1.15"
            strokeLinecap="round"
          />
        ))}
        {/* Arched dorsal illicium fishing stalk */}
        <path
          d="M 126 76 C 110 42, 74 42, 62 72 C 58 82, 58 92, 62 98"
          fill="none"
          stroke="#8ADCE2"
          strokeOpacity="0.72"
          strokeWidth="1.35"
          strokeLinecap="round"
        />
      </g>

      {/* Glowing #00F5D4 bioluminescent esca lure + faint filament corona */}
      <g
        className={animated ? 'abyssal-svg-pulse-slow' : undefined}
        style={{ opacity: biolumOpacity, transition: ctx.opacityTransition }}
      >
        <circle cx="62" cy="100" r="24" fill={`url(#${uid}-ha-esca)`} />
        <ellipse
          cx="62"
          cy="100"
          rx="5.5"
          ry="7"
          fill="#DDFEFB"
          stroke="#00F5D4"
          strokeWidth="1.1"
        />
        {/* Esca dermal filaments */}
        <path
          d="M 62 93 L 58 85 M 62 93 L 66 86 M 57 101 L 49 102 M 67 101 L 74 103"
          stroke="#00F5D4"
          strokeOpacity="0.85"
          strokeWidth="0.8"
          strokeLinecap="round"
        />
      </g>
    </g>
  );
}

/* 5. Giant Squid (Architeuthis dux) */
function renderGiantSquid(ctx: PlateRenderContext) {
  const { uid, isBlueprint, animated, detailOpacity, biolumOpacity } = ctx;
  return (
    <g className={animated ? 'abyssal-svg-sway' : undefined}>
      <defs>
        <linearGradient id={`${uid}-gs-mantle`} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#2B1222" stopOpacity="0.95" />
          <stop offset="55%" stopColor="#4F1C33" stopOpacity="0.88" />
          <stop offset="100%" stopColor="#1E0B17" stopOpacity="0.94" />
        </linearGradient>
      </defs>

      <g style={{ opacity: detailOpacity, transition: ctx.opacityTransition }}>
        {/* Terminal diamond lateral fins */}
        <path
          d="M 244 102 C 264 82, 286 92, 294 110 C 286 128, 264 138, 244 118 Z"
          fill="#3A1426"
          stroke={isBlueprint ? '#E0B2C4' : '#9B516E'}
          strokeWidth="1.15"
        />
        {/* Elongated torpedo mantle */}
        <path
          d="M 152 92 C 188 86, 232 92, 286 110 C 232 128, 188 134, 152 128 C 147 118, 147 102, 152 92 Z"
          fill={`url(#${uid}-gs-mantle)`}
          stroke={isBlueprint ? '#E4B8CA' : '#A45A76'}
          strokeWidth="1.25"
        />
        {/* Internal gladius pen axis etching */}
        <line
          x1="158"
          y1="110"
          x2="278"
          y2="110"
          stroke="#E09FB8"
          strokeOpacity="0.32"
          strokeWidth="0.8"
          strokeDasharray="4 3"
        />
        {/* Collar, siphon & cranial head */}
        <path
          d="M 122 96 C 134 92, 146 93, 152 96 L 152 124 C 146 127, 134 128, 122 124 Z"
          fill="#321120"
          stroke={isBlueprint ? '#E4B8CA' : '#9B526E'}
          strokeWidth="1.15"
        />
        {/* Enormous bathypelagic optical capsule (scientific etching) */}
        <circle
          cx="134"
          cy="108"
          r="8.2"
          fill="#06141F"
          stroke="#8BECE6"
          strokeOpacity="0.8"
          strokeWidth="1.1"
        />
        <circle
          cx="134"
          cy="108"
          r="4.2"
          fill="none"
          stroke="#00F5D4"
          strokeOpacity="0.55"
          strokeWidth="0.75"
        />
        {/* Eight muscular undulating arms */}
        {[
          'M 122 98 C 96 86, 74 78, 52 84',
          'M 122 102 C 94 94, 70 92, 46 98',
          'M 122 106 C 96 104, 72 104, 48 109',
          'M 122 114 C 96 118, 72 118, 48 117',
          'M 122 118 C 94 126, 70 130, 46 128',
          'M 122 122 C 96 136, 74 144, 54 140',
        ].map((d, idx) => (
          <path
            key={idx}
            d={d}
            fill="none"
            stroke={isBlueprint ? '#DBA4BA' : '#9B506D'}
            strokeWidth={idx === 2 || idx === 3 ? '2.2' : '1.55'}
            strokeLinecap="round"
          />
        ))}
        {/* Two elongated feeding tentacles + expanded serrated tentacular clubs */}
        <path
          d="M 122 109 C 90 96, 66 64, 34 62"
          fill="none"
          stroke="#C27491"
          strokeWidth="1.35"
          strokeLinecap="round"
        />
        <path
          d="M 34 62 C 26 57, 20 62, 24 68 C 28 71, 34 67, 38 64 Z"
          fill="#521F36"
          stroke="#D699B0"
          strokeWidth="0.95"
        />
        <path
          d="M 122 111 C 90 126, 66 158, 32 160"
          fill="none"
          stroke="#C27491"
          strokeWidth="1.35"
          strokeLinecap="round"
        />
        <path
          d="M 32 160 C 24 155, 18 160, 22 166 C 26 169, 32 165, 36 162 Z"
          fill="#521F36"
          stroke="#D699B0"
          strokeWidth="0.95"
        />
      </g>

      {/* Subtle pelagic rim bioluminescence & optical sheen */}
      <g
        className={animated ? 'abyssal-svg-pulse-slow' : undefined}
        style={{ opacity: biolumOpacity, transition: ctx.opacityTransition }}
      >
        <path
          d="M 156 93 C 194 88, 236 94, 282 110"
          fill="none"
          stroke="#00F5D4"
          strokeOpacity="0.68"
          strokeWidth="1.15"
        />
        <circle cx="134" cy="108" r="2.2" fill="#00F5D4" opacity="0.88" />
        <circle cx="29" cy="63" r="1.8" fill="#00F5D4" opacity="0.72" />
        <circle cx="27" cy="161" r="1.8" fill="#00F5D4" opacity="0.72" />
      </g>
    </g>
  );
}

/* 6. Giant Siphonophore (Praya dubia) */
function renderGiantSiphonophore(ctx: PlateRenderContext) {
  const { uid, isBlueprint, animated, detailOpacity, biolumOpacity } = ctx;
  const stemPath =
    'M 54 114 C 84 62, 128 62, 152 108 C 176 154, 214 156, 246 106 C 264 78, 282 84, 294 100';
  const zooidNodes: ReadonlyArray<[number, number]> = [
    [68, 94],
    [88, 76],
    [112, 74],
    [134, 88],
    [152, 108],
    [170, 130],
    [194, 144],
    [218, 138],
    [238, 118],
    [256, 94],
    [276, 88],
  ];

  return (
    <g className={animated ? 'abyssal-svg-sway' : undefined}>
      <defs>
        <radialGradient id={`${uid}-gsiph-node`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#FFD6E8" stopOpacity="1" />
          <stop offset="40%" stopColor="#FF2A85" stopOpacity="0.85" />
          <stop offset="100%" stopColor="#FF2A85" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Translucent twin nectophore bells + bract envelope + curtain tentacles */}
      <g style={{ opacity: detailOpacity, transition: ctx.opacityTransition }}>
        {/* Twin anterior swimming nectophores */}
        <ellipse
          cx="42"
          cy="108"
          rx="16"
          ry="11"
          fill="#260A19"
          fillOpacity="0.65"
          stroke={isBlueprint ? '#FFC2DC' : '#FF72B0'}
          strokeWidth="1.2"
        />
        <ellipse
          cx="46"
          cy="122"
          rx="14"
          ry="9.5"
          fill="#260A19"
          fillOpacity="0.55"
          stroke={isBlueprint ? '#FFC2DC' : '#FF72B0'}
          strokeWidth="1.1"
        />
        {/* Gelatinous colonial bract sheath */}
        <path
          d={stemPath}
          fill="none"
          stroke="#FF8CBE"
          strokeOpacity="0.22"
          strokeWidth="14"
          strokeLinecap="round"
        />
        {/* Delicate curtain of stinging tentilla descending from the siphosome */}
        {zooidNodes.map(([x, y], idx) => (
          <path
            key={idx}
            d={`M ${x} ${y + 3} C ${x - 3} ${y + 22}, ${x + 4} ${y + 38}, ${x - 2} ${y + 48 + (idx % 3) * 7}`}
            fill="none"
            stroke="#FF66AA"
            strokeOpacity="0.4"
            strokeWidth="0.75"
          />
        ))}
      </g>

      {/* Glowing #FF2A85 coral colonial stem & bioluminescent zooid chain */}
      <g
        className={animated ? 'abyssal-svg-pulse-slow' : undefined}
        style={{ opacity: biolumOpacity, transition: ctx.opacityTransition }}
      >
        <path
          d={stemPath}
          fill="none"
          stroke="#FF2A85"
          strokeOpacity="0.92"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <path
          d={stemPath}
          fill="none"
          stroke="#FFE2EF"
          strokeOpacity="0.72"
          strokeWidth="0.9"
          strokeDasharray="6 6"
          strokeLinecap="round"
        />
        {zooidNodes.map(([x, y], idx) => (
          <g key={idx}>
            <circle cx={x} cy={y} r="9" fill={`url(#${uid}-gsiph-node)`} opacity="0.82" />
            <circle cx={x} cy={y} r="2.2" fill={idx % 3 === 0 ? '#00F5D4' : '#FFF0F6'} />
          </g>
        ))}
      </g>
    </g>
  );
}

/* 7. Atolla Alarm Jellyfish (Atolla wyvillei) */
function renderAtollaAlarmJellyfish(ctx: PlateRenderContext) {
  const { uid, isBlueprint, animated, detailOpacity, biolumOpacity } = ctx;
  const ringSegments = Array.from({ length: 16 }, (_, idx) => {
    const angle = (idx / 16) * Math.PI * 2;
    return {
      cx: 160 + Math.cos(angle) * 44,
      cy: 96 + Math.sin(angle) * 26,
      quadrant: idx % 4,
    };
  });
  const alarmClasses = [
    'abyssal-svg-alarm-a',
    'abyssal-svg-alarm-b',
    'abyssal-svg-alarm-c',
    'abyssal-svg-alarm-d',
  ];

  return (
    <g className={animated ? 'abyssal-svg-sway' : undefined}>
      <defs>
        <radialGradient id={`${uid}-at-dome`} cx="50%" cy="44%" r="58%">
          <stop offset="0%" stopColor="#9A163C" stopOpacity="0.9" />
          <stop offset="65%" stopColor="#48091E" stopOpacity="0.94" />
          <stop offset="100%" stopColor="#1A030B" stopOpacity="0.98" />
        </radialGradient>
        <radialGradient id={`${uid}-at-flash`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#FFE6F1" stopOpacity="1" />
          <stop offset="35%" stopColor="#FF2A85" stopOpacity="0.9" />
          <stop offset="75%" stopColor="#00F5D4" stopOpacity="0.35" />
          <stop offset="100%" stopColor="#00F5D4" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Deep crimson coronal dome, scalloped lappets & single hypertrophied trailing tentacle */}
      <g style={{ opacity: detailOpacity, transition: ctx.opacityTransition }}>
        {/* Scalloped outer coronal lappet skirt */}
        <ellipse
          cx="160"
          cy="100"
          rx="62"
          ry="36"
          fill={`url(#${uid}-at-dome)`}
          stroke={isBlueprint ? '#F7A8C6' : '#B83260'}
          strokeWidth="1.25"
        />
        {/* Coronal furrow & central lens-like dome */}
        <ellipse
          cx="160"
          cy="94"
          rx="36"
          ry="21"
          fill="#630D28"
          stroke="#E86694"
          strokeOpacity="0.65"
          strokeWidth="1"
        />
        {/* Radial pedalia grooves */}
        {Array.from({ length: 12 }, (_, idx) => {
          const angle = (idx / 12) * Math.PI * 2;
          const x1 = 160 + Math.cos(angle) * 36;
          const y1 = 94 + Math.sin(angle) * 21;
          const x2 = 160 + Math.cos(angle) * 61;
          const y2 = 100 + Math.sin(angle) * 35;
          return (
            <line
              key={idx}
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke="#E25D8C"
              strokeOpacity="0.45"
              strokeWidth="0.85"
            />
          );
        })}
        {/* Short marginal tentacles */}
        {[114, 128, 142, 156, 172, 186, 202].map((x, idx) => (
          <path
            key={idx}
            d={`M ${x} 131 C ${x - 2} 145, ${x + 3} 154, ${x} 166`}
            fill="none"
            stroke="#C94571"
            strokeOpacity="0.58"
            strokeWidth="1"
          />
        ))}
        {/* Signature single hypertrophied trailing tentacle */}
        <path
          d="M 192 128 C 216 144, 198 168, 224 184 C 242 195, 258 198, 274 204"
          fill="none"
          stroke="#F07AA3"
          strokeOpacity="0.82"
          strokeWidth="1.75"
          strokeLinecap="round"
        />
      </g>

      {/* Coronal bioluminescent "burglar alarm" ring pulsing at <= 2Hz (0.625Hz, WCAG 2.3.1 safe) */}
      <g style={{ opacity: biolumOpacity, transition: ctx.opacityTransition }}>
        <ellipse
          cx="160"
          cy="96"
          rx="44"
          ry="26"
          fill="none"
          stroke="#FF2A85"
          strokeOpacity="0.5"
          strokeWidth="2.2"
        />
        {ringSegments.map((seg, idx) => (
          <g key={idx} className={animated ? alarmClasses[seg.quadrant] : undefined}>
            <circle cx={seg.cx} cy={seg.cy} r="9.5" fill={`url(#${uid}-at-flash)`} />
            <circle
              cx={seg.cx}
              cy={seg.cy}
              r="2.4"
              fill={idx % 2 === 0 ? '#00F5D4' : '#FFE6F1'}
            />
          </g>
        ))}
      </g>
    </g>
  );
}

/* 8. Mariana Snailfish (Pseudoliparis swirei) */
function renderMarianaSnailfish(ctx: PlateRenderContext) {
  const { uid, isBlueprint, animated, detailOpacity, biolumOpacity } = ctx;
  return (
    <g className={animated ? 'abyssal-svg-sway' : undefined}>
      <defs>
        <linearGradient id={`${uid}-ms-gel`} x1="0%" y1="30%" x2="100%" y2="70%">
          <stop offset="0%" stopColor="#D6F5F7" stopOpacity="0.42" />
          <stop offset="48%" stopColor="#7FD8E0" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#265A68" stopOpacity="0.08" />
        </linearGradient>
        <radialGradient id={`${uid}-ms-sheen`} cx="36%" cy="48%" r="48%">
          <stop offset="0%" stopColor="#C8FFF9" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#00F5D4" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Translucent scaleless gelatinous Hadal silhouette + subtle skeletal etching */}
      <g style={{ opacity: detailOpacity, transition: ctx.opacityTransition }}>
        {/* Sweeping translucent dorsal & anal fin ribbon tapering to filamentous tail */}
        <path
          d="M 116 74 C 156 58, 212 72, 276 108 C 216 144, 158 158, 114 140 C 122 122, 122 92, 116 74 Z"
          fill="#64DFDF"
          fillOpacity="0.1"
          stroke={isBlueprint ? '#B6EFF2' : '#7BC4CC'}
          strokeOpacity="0.58"
          strokeWidth="0.95"
        />
        {/* Bulbous gelatinous cephalic body tapering smoothly */}
        <path
          d="M 56 108 C 56 80, 92 70, 128 78 C 170 86, 224 98, 278 108 C 224 120, 170 134, 126 140 C 88 144, 56 134, 56 108 Z"
          fill={`url(#${uid}-ms-gel)`}
          stroke={isBlueprint ? '#D0F9FC' : '#96DCE2'}
          strokeOpacity="0.82"
          strokeWidth="1.25"
        />
        {/* Internal faintly visible open-skull neurocranium & vertebral axis (scientific anatomy) */}
        <path
          d="M 78 108 C 92 102, 116 104, 146 108 L 266 108"
          fill="none"
          stroke="#D4FAF8"
          strokeOpacity="0.42"
          strokeWidth="1"
          strokeDasharray="4 2"
        />
        {/* Subtle visceral cavity & gill arch etching */}
        <ellipse
          cx="104"
          cy="112"
          rx="18"
          ry="12"
          fill="#9EF4F0"
          fillOpacity="0.12"
          stroke="#A8ECEC"
          strokeOpacity="0.34"
          strokeWidth="0.8"
        />
        {/* Translucent fan-like pectoral fin */}
        <path
          d="M 102 120 C 118 134, 134 148, 144 150 C 134 134, 124 122, 110 116 Z"
          fill="#9CF4F4"
          fillOpacity="0.14"
          stroke="#9CE4E8"
          strokeOpacity="0.55"
          strokeWidth="0.85"
        />
        {/* Tiny sensory pores & subdued Hadal optical depression */}
        <circle
          cx="76"
          cy="101"
          r="2.2"
          fill="#071B24"
          stroke="#A6E6EC"
          strokeOpacity="0.6"
          strokeWidth="0.7"
        />
        <path
          d="M 62 118 C 70 120, 80 120, 88 118"
          fill="none"
          stroke="#9CE6EC"
          strokeOpacity="0.45"
          strokeWidth="0.8"
        />
      </g>

      {/* Pale translucent Hadal dermal sheen (faint pale-cyan contour visible in dark zones) */}
      <g
        className={animated ? 'abyssal-svg-pulse-slow' : undefined}
        style={{ opacity: biolumOpacity, transition: ctx.opacityTransition }}
      >
        <ellipse cx="118" cy="108" rx="68" ry="28" fill={`url(#${uid}-ms-sheen)`} />
        <path
          d="M 60 104 C 74 78, 118 74, 168 86"
          fill="none"
          stroke="#B4FFF8"
          strokeOpacity="0.65"
          strokeWidth="1.1"
        />
      </g>
    </g>
  );
}

/* 9. Dropped Bathythermograph Probe (Artifact) */
function renderBathythermographProbe(ctx: PlateRenderContext) {
  const { uid, isBlueprint, detailOpacity, biolumOpacity } = ctx;
  const strokeColor = isBlueprint ? '#BCEAEF' : '#8FB6C2';
  return (
    <g>
      <defs>
        <linearGradient id={`${uid}-bt-hull`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#3B4F5C" stopOpacity="0.92" />
          <stop offset="50%" stopColor="#1B2832" stopOpacity="0.96" />
          <stop offset="100%" stopColor="#0C141B" stopOpacity="0.98" />
        </linearGradient>
      </defs>

      <g style={{ opacity: detailOpacity, transition: ctx.opacityTransition }}>
        {/* Trailing spooled copper telemetry wire */}
        <path
          d="M 244 110 C 266 106, 276 118, 294 112"
          fill="none"
          stroke="#D2A679"
          strokeOpacity="0.65"
          strokeWidth="0.9"
          strokeDasharray="3 2"
        />
        {/* Cruciform stabilizing tail fins */}
        <path
          d="M 212 96 L 242 74 L 248 78 L 236 100 Z"
          fill="#1B2933"
          stroke={strokeColor}
          strokeWidth="1.1"
        />
        <path
          d="M 212 124 L 242 146 L 248 142 L 236 120 Z"
          fill="#1B2933"
          stroke={strokeColor}
          strokeWidth="1.1"
        />
        {/* Torpedo brass/titanium pressure casing */}
        <path
          d="M 64 110 C 64 96, 86 90, 114 90 L 222 94 L 244 103 L 244 117 L 222 126 L 114 130 C 86 130, 64 124, 64 110 Z"
          fill={`url(#${uid}-bt-hull)`}
          stroke={strokeColor}
          strokeWidth="1.35"
        />
        {/* Nose thermistor shroud & copper intake ring */}
        <path
          d="M 52 104 L 66 101 L 66 119 L 52 116 Z"
          fill="#5C442E"
          stroke="#FFE5B4"
          strokeOpacity="0.72"
          strokeWidth="1"
        />
        <line
          x1="44"
          y1="110"
          x2="52"
          y2="110"
          stroke="#FFE5B4"
          strokeOpacity="0.85"
          strokeWidth="1.4"
        />
        {/* Riveted calibration bands & longitudinal weld */}
        {[106, 152, 198].map((x) => (
          <line
            key={x}
            x1={x}
            y1="91"
            x2={x}
            y2="129"
            stroke="#A4CDD8"
            strokeOpacity="0.52"
            strokeWidth="1"
          />
        ))}
        <line
          x1="82"
          y1="110"
          x2="236"
          y2="110"
          stroke="#7DA5B2"
          strokeOpacity="0.34"
          strokeWidth="0.75"
          strokeDasharray="4 3"
        />
        {/* Pressure-foil smoked glass drum chamber */}
        <rect
          x="116"
          y="101"
          width="28"
          height="18"
          rx="2"
          fill="#07121A"
          stroke="#64DFDF"
          strokeOpacity="0.6"
          strokeWidth="0.85"
        />
        <path
          d="M 120 114 C 126 112, 132 106, 140 105"
          fill="none"
          stroke="#00F5D4"
          strokeOpacity="0.8"
          strokeWidth="0.9"
        />
      </g>

      {/* Subtle instrumentation glint (visible only when lit/locked) */}
      <g style={{ opacity: biolumOpacity, transition: ctx.opacityTransition }}>
        <circle cx="52" cy="110" r="2.2" fill="#FFE5B4" opacity="0.8" />
      </g>
    </g>
  );
}

/* 10. Lost Deep-Tow Sonar Array (Artifact) */
function renderDeepTowSonarArray(ctx: PlateRenderContext) {
  const { uid, isBlueprint, animated, detailOpacity, biolumOpacity } = ctx;
  const strokeColor = isBlueprint ? '#BCEAEF' : '#85ABB8';
  return (
    <g>
      <defs>
        <linearGradient id={`${uid}-dt-metal`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#2A3E4D" stopOpacity="0.95" />
          <stop offset="100%" stopColor="#0D161E" stopOpacity="0.98" />
        </linearGradient>
      </defs>

      <g style={{ opacity: detailOpacity, transition: ctx.opacityTransition }}>
        {/* Severed armored umbilical cable stub */}
        <path
          d="M 46 84 C 60 88, 72 96, 86 98"
          fill="none"
          stroke="#8BB4C0"
          strokeOpacity="0.7"
          strokeWidth="2"
          strokeDasharray="4 2"
        />
        {/* Outer titanium tubular sled frame */}
        <path
          d="M 76 74 L 244 74 L 258 92 L 244 146 L 76 146 L 62 128 Z"
          fill="none"
          stroke={strokeColor}
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <line
          x1="84"
          y1="74"
          x2="84"
          y2="146"
          stroke={strokeColor}
          strokeOpacity="0.65"
          strokeWidth="1.2"
        />
        <line
          x1="234"
          y1="74"
          x2="234"
          y2="146"
          stroke={strokeColor}
          strokeOpacity="0.65"
          strokeWidth="1.2"
        />
        {/* Central electronics titanium pressure cylinder */}
        <rect
          x="104"
          y="92"
          width="112"
          height="36"
          rx="6"
          fill={`url(#${uid}-dt-metal)`}
          stroke={strokeColor}
          strokeWidth="1.3"
        />
        {/* Twin side-scan acoustic transducer bars */}
        <rect
          x="96"
          y="78"
          width="128"
          height="9"
          rx="2"
          fill="#10202B"
          stroke="#64DFDF"
          strokeOpacity="0.62"
          strokeWidth="0.95"
        />
        <rect
          x="96"
          y="133"
          width="128"
          height="9"
          rx="2"
          fill="#10202B"
          stroke="#64DFDF"
          strokeOpacity="0.62"
          strokeWidth="0.95"
        />
        {/* Bulkhead pressure bolts & stabilizer tail vane */}
        <path
          d="M 244 92 L 274 84 L 274 136 L 244 128 Z"
          fill="#13202A"
          stroke={strokeColor}
          strokeWidth="1.1"
        />
        {[120, 144, 168, 192].map((x) => (
          <line
            key={x}
            x1={x}
            y1="96"
            x2={x}
            y2="124"
            stroke="#6FA0AE"
            strokeOpacity="0.38"
            strokeWidth="0.8"
          />
        ))}
      </g>

      {/* Dormant diagnostic transponder node */}
      <g
        className={animated ? 'abyssal-svg-beacon' : undefined}
        style={{ opacity: biolumOpacity, transition: ctx.opacityTransition }}
      >
        <circle cx="114" cy="110" r="3" fill="#00F5D4" opacity="0.85" />
        <circle
          cx="114"
          cy="110"
          r="7.5"
          fill="none"
          stroke="#00F5D4"
          strokeOpacity="0.45"
          strokeWidth="0.85"
        />
      </g>
    </g>
  );
}

/* 11. Black Smoker Hydrothermal Vent (Artifact) */
function renderBlackSmokerVent(ctx: PlateRenderContext) {
  const { uid, isBlueprint, animated, detailOpacity, biolumOpacity } = ctx;
  const strokeColor = isBlueprint ? '#D8BDC4' : '#7D6A70';
  return (
    <g>
      <defs>
        <linearGradient id={`${uid}-bs-chimney`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#2E262B" stopOpacity="0.96" />
          <stop offset="100%" stopColor="#0D0A0E" stopOpacity="0.99" />
        </linearGradient>
        <radialGradient id={`${uid}-bs-orifice`} cx="50%" cy="55%" r="55%">
          <stop offset="0%" stopColor="#FFE5B4" stopOpacity="0.95" />
          <stop offset="45%" stopColor="#FF2A85" stopOpacity="0.72" />
          <stop offset="100%" stopColor="#FF2A85" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${uid}-bs-plume`} x1="0%" y1="100%" x2="0%" y2="0%">
          <stop offset="0%" stopColor="#2A2029" stopOpacity="0.78" />
          <stop offset="65%" stopColor="#17161E" stopOpacity="0.42" />
          <stop offset="100%" stopColor="#0A0D14" stopOpacity="0" />
        </linearGradient>
      </defs>

      <g style={{ opacity: detailOpacity, transition: ctx.opacityTransition }}>
        {/* Rising dark mineral-rich hydrothermal plume */}
        <g className={animated ? 'abyssal-svg-plume' : undefined}>
          <path
            d="M 142 96 C 122 72, 134 44, 114 22 C 138 18, 178 18, 206 24 C 192 48, 198 74, 178 96 Z"
            fill={`url(#${uid}-bs-plume)`}
            stroke="#594F57"
            strokeOpacity="0.34"
            strokeWidth="0.9"
            strokeDasharray="3 3"
          />
          <path
            d="M 150 94 C 142 74, 152 54, 146 32 M 166 94 C 174 72, 166 52, 176 30"
            fill="none"
            stroke="#7B6B73"
            strokeOpacity="0.35"
            strokeWidth="0.85"
          />
        </g>

        {/* Terraced sulfide mineral chimney spires */}
        <path
          d="M 82 194 L 106 164 L 116 160 L 128 118 L 138 114 L 144 92 L 176 92 L 182 116 L 194 122 L 204 156 L 216 162 L 238 194 Z"
          fill={`url(#${uid}-bs-chimney)`}
          stroke={strokeColor}
          strokeWidth="1.35"
          strokeLinejoin="round"
        />
        {/* Secondary flanking chimney */}
        <path
          d="M 192 194 L 204 142 L 222 142 L 234 194 Z"
          fill="#191418"
          stroke={strokeColor}
          strokeWidth="1.1"
        />
        {/* Mineral terrace striations & fissure hatching */}
        <path
          d="M 134 122 L 186 122 M 120 146 L 198 146 M 104 170 L 218 170"
          stroke="#6A5A60"
          strokeOpacity="0.52"
          strokeWidth="0.9"
        />
        {/* Benthic basalt floor contour */}
        <path
          d="M 52 194 Q 160 186, 268 194"
          fill="none"
          stroke="#6C6268"
          strokeOpacity="0.65"
          strokeWidth="1.2"
        />
      </g>

      {/* Superheated hydrothermal mineral fissure glow (only visible when illuminated/locked) */}
      <g
        className={animated ? 'abyssal-svg-pulse-slow' : undefined}
        style={{ opacity: biolumOpacity, transition: ctx.opacityTransition }}
      >
        <ellipse cx="160" cy="94" rx="22" ry="11" fill={`url(#${uid}-bs-orifice)`} />
        <path
          d="M 152 94 L 156 108 L 164 104 L 168 94"
          fill="none"
          stroke="#FFE5B4"
          strokeOpacity="0.78"
          strokeWidth="1.1"
        />
      </g>
    </g>
  );
}

/* 12. Trieste 1960 Descent Marker (Artifact) */
function renderTriesteMarker(ctx: PlateRenderContext) {
  const { uid, isBlueprint, animated, detailOpacity, biolumOpacity } = ctx;
  const strokeColor = isBlueprint ? '#DDF3F5' : '#A9C8D2';
  return (
    <g>
      <defs>
        <linearGradient id={`${uid}-tr-plaque`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#263946" stopOpacity="0.96" />
          <stop offset="100%" stopColor="#0E1820" stopOpacity="0.98" />
        </linearGradient>
      </defs>

      <g style={{ opacity: detailOpacity, transition: ctx.opacityTransition }}>
        {/* Challenger Deep abyssal sediment line */}
        <path
          d="M 64 188 Q 160 181, 256 188"
          fill="none"
          stroke="#759AA6"
          strokeOpacity="0.55"
          strokeWidth="1.2"
        />
        {/* Weighted stainless tripod ballast frame */}
        <path
          d="M 160 144 L 106 186 M 160 144 L 214 186 M 160 144 L 160 185"
          stroke={strokeColor}
          strokeWidth="2.1"
          strokeLinecap="round"
        />
        <rect
          x="96"
          y="181"
          width="20"
          height="6"
          rx="1"
          fill="#1C2C36"
          stroke={strokeColor}
          strokeWidth="1"
        />
        <rect
          x="204"
          y="181"
          width="20"
          height="6"
          rx="1"
          fill="#1C2C36"
          stroke={strokeColor}
          strokeWidth="1"
        />
        <rect
          x="148"
          y="180"
          width="24"
          height="6"
          rx="1"
          fill="#1C2C36"
          stroke={strokeColor}
          strokeWidth="1"
        />
        {/* Commemorative bathymetric monument plaque */}
        <rect
          x="102"
          y="72"
          width="116"
          height="74"
          rx="3"
          fill={`url(#${uid}-tr-plaque)`}
          stroke={strokeColor}
          strokeWidth="1.45"
        />
        <rect
          x="108"
          y="78"
          width="104"
          height="62"
          fill="none"
          stroke="#FFE5B4"
          strokeOpacity="0.42"
          strokeWidth="0.8"
        />
        {/* Miniature bathyscaphe Trieste silhouette engraving on plaque */}
        <path
          d="M 124 98 L 196 98 L 188 106 L 132 106 Z"
          fill="#375161"
          stroke="#D4EFF2"
          strokeOpacity="0.72"
          strokeWidth="0.85"
        />
        <circle
          cx="160"
          cy="112"
          r="5.5"
          fill="#14232D"
          stroke="#FFE5B4"
          strokeOpacity="0.85"
          strokeWidth="1"
        />
        {/* Technical monument engraving lines ("1960 · 10,916 M") */}
        <text
          x="160"
          y="131"
          textAnchor="middle"
          fill="#E6F4F7"
          fillOpacity="0.88"
          fontSize="8.5"
          fontFamily="var(--font-mono), monospace"
          letterSpacing="1.6"
        >
          1960 · 10,916M
        </text>
        {/* Top acoustic transponder mast */}
        <line
          x1="160"
          y1="44"
          x2="160"
          y2="72"
          stroke={strokeColor}
          strokeWidth="1.6"
        />
        <circle
          cx="160"
          cy="41"
          r="5.5"
          fill="#11222C"
          stroke="#64DFDF"
          strokeWidth="1.15"
        />
      </g>

      {/* Subtle acoustic monument beacon glow (visible when lit/locked) */}
      <g
        className={animated ? 'abyssal-svg-beacon' : undefined}
        style={{ opacity: biolumOpacity, transition: ctx.opacityTransition }}
      >
        <circle cx="160" cy="41" r="2.6" fill="#00F5D4" />
        <circle
          cx="160"
          cy="41"
          r="11"
          fill="none"
          stroke="#00F5D4"
          strokeOpacity="0.55"
          strokeWidth="0.9"
        />
      </g>
    </g>
  );
}

function renderContactArtwork(contact: SonarContact, ctx: PlateRenderContext) {
  switch (contact.id) {
    case 'moon-jellyfish':
      return renderMoonJellyfish(ctx);
    case 'comb-jelly':
      return renderCombJelly(ctx);
    case 'vampire-squid':
      return renderVampireSquid(ctx);
    case 'humpback-anglerfish':
      return renderHumpbackAnglerfish(ctx);
    case 'giant-squid':
      return renderGiantSquid(ctx);
    case 'giant-siphonophore':
      return renderGiantSiphonophore(ctx);
    case 'atolla-alarm-jellyfish':
      return renderAtollaAlarmJellyfish(ctx);
    case 'mariana-snailfish':
      return renderMarianaSnailfish(ctx);
    case 'bathythermograph-probe':
      return renderBathythermographProbe(ctx);
    case 'deep-tow-sonar-array':
      return renderDeepTowSonarArray(ctx);
    case 'black-smoker-vent':
      return renderBlackSmokerVent(ctx);
    case 'trieste-1960-marker':
      return renderTriesteMarker(ctx);
    default: {
      const _exhaustive: never = contact;
      return _exhaustive;
    }
  }
}

export function SpecimenSvg({
  contact,
  variant = 'field',
  activeCalloutId = null,
  reducedMotion = false,
  detailOpacity = 1,
  biolumOpacity = 1,
  className,
}: SpecimenSvgProps) {
  const rawId = useId();
  const uid = rawId.replace(/[^a-zA-Z0-9_-]/g, '');
  const isBlueprint = variant === 'blueprint';
  const animated = !reducedMotion;

  const ctx: PlateRenderContext = {
    uid,
    accent: contact.accentHex,
    isBlueprint,
    animated,
    detailOpacity: isBlueprint ? 1 : detailOpacity,
    biolumOpacity: isBlueprint ? 1 : biolumOpacity,
    opacityTransition: animated ? 'opacity 260ms ease-out' : 'none',
  };

  return (
    <svg
      viewBox="0 0 320 220"
      role="img"
      aria-label={
        isBlueprint
          ? `${contact.name} Anatomy Blueprint`
          : `${contact.name} scientific plate`
      }
      className={className ?? 'h-full w-full select-none'}
      focusable="false"
    >
      <style>{SVG_KEYFRAMES}</style>
      {isBlueprint ? renderBlueprintBackdrop(contact, uid, activeCalloutId) : null}
      {renderContactArtwork(contact, ctx)}
    </svg>
  );
}
