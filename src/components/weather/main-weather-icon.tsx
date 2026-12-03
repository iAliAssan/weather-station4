/**
 * ============================================================
 * MainWeatherIcon — the large hero condition icon
 * ------------------------------------------------------------
 * A refined, flat-filled professional icon set in the style of
 * the MGC "Weather Icons" collection (Figma community file
 * 1266650798229888389 — Color texture / Flat line / Flat filled,
 * CC BY 4.0): clean geometric silhouettes, subtle two-tone
 * shading, no cartoonish fluff, no heavy animation.
 *
 * • Uses the site's existing palette (coral sun #F76E55/#E23E3E,
 *   navy ink, cloud blues) so it stays consistent with the
 *   Weatherly design system.
 * • viewBox 220 × 170 — identical to the previous illustration,
 *   so the hero layout and sizing are preserved exactly.
 * • Only the large hero icon uses this component; all smaller
 *   icons elsewhere keep their existing WeatherGlyph set.
 * ============================================================
 */
import type { WeatherIconKey } from "@/lib/weather-codes";

type Props = {
  iconKey: WeatherIconKey;
  label: string;
  className?: string;
};

/* ------------------------------------------------------------------ */
/* Shared palette                                                      */
/* ------------------------------------------------------------------ */

const SUN_CORE = ["#FFD9B0", "#F9836B", "#E85543"];
const SUN_RAY = "#F0705C";
const RAIN = "#4E9BDD";
const SNOW = "#8FBEE8";
const BOLT_TOP = "#FFE29A";
const BOLT_BOTTOM = "#FFB020";

/** Flat cloud silhouette — union of arcs with a flat bottom edge. */
function CloudShape({ tone = "light" }: { tone?: "light" | "dark" }) {
  const id = `mwi-cloud-${tone}`;
  const clipId = `mwi-clip-${tone}`;
  return (
    <>
      <defs>
        <linearGradient id={id} x1="0" y1="34" x2="0" y2="112" gradientUnits="userSpaceOnUse">
          {tone === "light" ? (
            <>
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="100%" stopColor="#DFEAF6" />
            </>
          ) : (
            <>
              <stop offset="0%" stopColor="#EDF3FA" />
              <stop offset="100%" stopColor="#C6D8EA" />
            </>
          )}
        </linearGradient>
        <clipPath id={clipId}>
          <CloudPath />
        </clipPath>
      </defs>
      <g>
        <CloudPath fill={`url(#${id})`} />
        {/* subtle two-tone underside band (MGC flat-filled style) */}
        <rect
          x="40"
          y="95"
          width="140"
          height="20"
          clipPath={`url(#${clipId})`}
          fill={tone === "light" ? "#C9DBEC" : "#AFCAE1"}
          opacity={0.85}
        />
      </g>
    </>
  );
}

function CloudPath({ fill }: { fill?: string }) {
  return (
    <path
      fill={fill}
      d={[
        "M58 112a14 14 0 0 1-2.7-27.7",
        "A24 24 0 0 1 86 62.2",
        "A34 34 0 0 1 120 38",
        "a34 34 0 0 1 34 34",
        "v.3",
        "A22 22 0 0 1 172 94",
        "a18 18 0 0 1-12 18z",
      ].join(" ")}
    />
  );
}

/** Professional sun disc + clean rounded rays. */
function SunDisc({
  cx,
  cy,
  r,
  rayLen = 16,
  rays = true,
}: {
  cx: number;
  cy: number;
  r: number;
  rayLen?: number;
  rays?: boolean;
}) {
  const gid = `mwi-sun-${cx}-${cy}`;
  return (
    <g transform={`translate(${cx} ${cy})`}>
      <defs>
        <radialGradient id={gid} cx="0.36" cy="0.32" r="0.95">
          <stop offset="0%" stopColor={SUN_CORE[0]} />
          <stop offset="55%" stopColor={SUN_CORE[1]} />
          <stop offset="100%" stopColor={SUN_CORE[2]} />
        </radialGradient>
      </defs>
      {rays ? (
        <g stroke={SUN_RAY} strokeWidth={r * 0.16} strokeLinecap="round" opacity={0.9}>
          {Array.from({ length: 8 }).map((_, i) => (
            <line
              key={i}
              x1={0}
              y1={-(r * 1.28)}
              x2={0}
              y2={-(r * 1.28 + rayLen)}
              transform={`rotate(${i * 45})`}
            />
          ))}
        </g>
      ) : null}
      <circle r={r} fill={`url(#${gid})`} />
    </g>
  );
}

/** Crescent moon — clean mask cut, soft cream gradient. */
function MoonDisc({ cx, cy, r }: { cx: number; cy: number; r: number }) {
  const gid = "mwi-moon";
  const mid = "mwi-moon-cut";
  return (
    <g transform={`translate(${cx} ${cy})`}>
      <defs>
        <linearGradient id={gid} x1="-r" y1="-r" x2="r" y2="r" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F8EDC8" />
          <stop offset="100%" stopColor="#E3CE8F" />
        </linearGradient>
        <mask id={mid}>
          <rect x={-r * 1.6} y={-r * 1.6} width={r * 3.2} height={r * 3.2} fill="white" />
          <circle cx={r * 0.58} cy={-r * 0.5} r={r * 0.86} fill="black" />
        </mask>
      </defs>
      <circle r={r} fill={`url(#${gid})`} mask={`url(#${mid})`} />
    </g>
  );
}

/** Small four-point sparkle star. */
function Spark({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <path
      transform={`translate(${x} ${y}) scale(${s})`}
      d="M0 -6 Q1.5 -1.5 6 0 Q1.5 1.5 0 6 Q-1.5 1.5 -6 0 Q-1.5 -1.5 0 -6 Z"
      fill="#E9DCA8"
    />
  );
}

/** Slightly angled raindrop strokes (Meteocons-like clean look). */
function RainDrops({
  xs,
  y,
  len = 16,
}: {
  xs: number[];
  y: number;
  len?: number;
}) {
  return (
    <g stroke={RAIN} strokeWidth={5} strokeLinecap="round">
      {xs.map((x, i) => (
        <line key={x} x1={x} y1={y + (i % 2) * 6} x2={x - 5} y2={y + (i % 2) * 6 + len} />
      ))}
    </g>
  );
}

/** Six-spoke snowflake mark. */
function FlakeMark({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g
      transform={`translate(${x} ${y}) scale(${s})`}
      stroke={SNOW}
      strokeWidth={2.6}
      strokeLinecap="round"
    >
      <path d="M0 -6 V6 M-5.2 -3 L5.2 3 M-5.2 3 L5.2 -3" />
    </g>
  );
}

/* ------------------------------------------------------------------ */
/* Variants                                                            */
/* ------------------------------------------------------------------ */

function IconBody({ iconKey }: { iconKey: WeatherIconKey }) {
  switch (iconKey) {
    case "clear-day":
      return <SunDisc cx={110} cy={82} r={36} rayLen={18} />;

    case "clear-night":
      return (
        <g>
          <MoonDisc cx={112} cy={78} r={38} />
          <Spark x={52} y={40} s={1.15} />
          <Spark x={172} y={62} s={0.85} />
          <Spark x={60} y={124} s={0.7} />
        </g>
      );

    case "partly-day":
      return (
        <g>
          <SunDisc cx={74} cy={48} r={24} rayLen={12} />
          <g transform="translate(14 18)">
            <CloudShape />
          </g>
        </g>
      );

    case "partly-night":
      return (
        <g>
          <MoonDisc cx={76} cy={46} r={26} />
          <Spark x={40} y={98} s={0.75} />
          <g transform="translate(14 18)">
            <CloudShape />
          </g>
        </g>
      );

    case "cloudy":
      return (
        <g>
          <g transform="translate(48 -2) scale(0.8)" opacity={0.6}>
            <CloudShape tone="dark" />
          </g>
          <CloudShape />
        </g>
      );

    case "fog":
      return (
        <g>
          <g transform="translate(0 -12)">
            <CloudShape />
          </g>
          <g stroke="#A9C4DE" strokeWidth={6} strokeLinecap="round">
            <line x1={62} y1={112} x2={158} y2={112} />
            <line x1={76} y1={128} x2={144} y2={128} />
            <line x1={66} y1={144} x2={152} y2={144} />
          </g>
        </g>
      );

    case "drizzle":
      return (
        <g>
          <CloudShape />
          <RainDrops xs={[80, 106, 132]} y={118} len={11} />
        </g>
      );

    case "rain":
      return (
        <g>
          <CloudShape tone="dark" />
          <RainDrops xs={[76, 100, 124, 148]} y={116} len={18} />
        </g>
      );

    case "showers":
      return (
        <g>
          <SunDisc cx={62} cy={40} r={20} rayLen={10} />
          <g transform="translate(8 6)">
            <CloudShape tone="dark" />
          </g>
          <RainDrops xs={[78, 104, 130, 154]} y={118} len={16} />
        </g>
      );

    case "snow":
      return (
        <g>
          <CloudShape />
          <FlakeMark x={80} y={126} s={1} />
          <FlakeMark x={110} y={136} s={1.2} />
          <FlakeMark x={140} y={126} s={1} />
        </g>
      );

    case "thunder":
      return (
        <g>
          <CloudShape tone="dark" />
          <path
            d="M126 104 L98 143 L112 143 L102 168 L140 124 L125 124 Z"
            fill={BOLT_BOTTOM}
            stroke={BOLT_TOP}
            strokeWidth={1.6}
            strokeLinejoin="round"
          />
        </g>
      );

    default:
      return <CloudShape />;
  }
}

export function MainWeatherIcon({ iconKey, label, className }: Props) {
  return (
    <svg
      viewBox="0 0 220 170"
      className={className}
      role="img"
      aria-label={label}
      preserveAspectRatio="xMidYMid meet"
    >
      <IconBody iconKey={iconKey} />
    </svg>
  );
}
