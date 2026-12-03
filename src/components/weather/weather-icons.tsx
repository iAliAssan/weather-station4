"use client";

/**
 * ============================================================
 * Weather illustration system
 * ------------------------------------------------------------
 * Two layers:
 *  • WeatherScene — the large hero illustration (layered SVG,
 *    soft gradients, per-layer CSS animations).
 *  • WeatherGlyph — compact static glyphs for forecast rows,
 *    hourly strips and tables.
 *
 * Animation rules (see globals.css .ws-* classes):
 *  - Rotations always use transform-box: fill-box so elements
 *    spin around their OWN centre (never around the viewBox
 *    origin — that was the "orbiting rays" bug).
 *  - Rain falls STRAIGHT DOWN (translateY only), starting at
 *    the cloud's bottom edge, fading out before the ground.
 *  - Every animated element stays inside the SVG viewBox, so
 *    animations can never create horizontal page overflow.
 *  - prefers-reduced-motion disables all of them.
 * ============================================================
 */
import type { CSSProperties } from "react";
import type { WeatherIconKey } from "@/lib/weather-codes";

/* ------------------------------------------------------------------ */
/* Shared building blocks                                              */
/* ------------------------------------------------------------------ */

type SvgProps = { className?: string; label?: string; style?: CSSProperties };

/** Warm gradient sun disc + glow + slowly spinning soft rays. */
function Sun({
  cx,
  cy,
  r = 30,
  rays = true,
}: {
  cx: number;
  cy: number;
  r?: number;
  rays?: boolean;
}) {
  return (
    <g transform={`translate(${cx} ${cy})`}>
      {/* breathing glow */}
      <circle
        className="ws-glow"
        r={r * 1.75}
        fill="url(#sc-sun-glow)"
      />
      {rays ? (
        <g className="ws-rays" stroke="#F0705C" strokeWidth={r * 0.11} strokeLinecap="round" opacity={0.65}>
          {Array.from({ length: 8 }).map((_, i) => (
            <line
              key={i}
              x1={0}
              y1={-r * 1.32}
              x2={0}
              y2={-r * 1.62}
              transform={`rotate(${i * 45})`}
            />
          ))}
        </g>
      ) : null}
      <circle r={r} fill="url(#sc-sun-core)" />
    </g>
  );
}

/** Crescent moon + glow. */
function Moon({ cx, cy, r = 26 }: { cx: number; cy: number; r?: number }) {
  const id = `sc-moonmask`;
  return (
    <g transform={`translate(${cx} ${cy})`}>
      <circle className="ws-glow" r={r * 1.8} fill="url(#sc-moon-glow)" />
      <mask id={id}>
        <rect x={-r * 2} y={-r * 2} width={r * 4} height={r * 4} fill="white" />
        <circle cx={r * 0.62} cy={-r * 0.42} r={r * 0.92} fill="black" />
      </mask>
      <circle r={r} fill="url(#sc-moon-core)" mask={`url(#${id})`} />
    </g>
  );
}

/** A twinkling 4-point star. */
function Star({ x, y, s = 1, delay = 0 }: { x: number; y: number; s?: number; delay?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path
        className="ws-star"
        style={{ animationDelay: `${delay}s` }}
        d="M0 -5.2 Q1.3 -1.3 5.2 0 Q1.3 1.3 0 5.2 Q-1.3 1.3 -5.2 0 Q-1.3 -1.3 0 -5.2 Z"
        fill="#F5E7B0"
      />
    </g>
  );
}

/**
 * Soft fluffy cloud — overlapping circles sharing one
 * userSpaceOnUse gradient, so the silhouette merges seamlessly.
 * (cx, cy) is the visual centre of the cloud.
 *
 * NOTE: the positioning transform lives on a WRAPPER <g>; the
 * animation class goes on the inner <g> which carries no transform
 * attribute — otherwise the CSS animation would override the SVG
 * transform attribute and snap the cloud to the viewBox origin.
 */
function Cloud({
  cx,
  cy,
  scale = 1,
  dark = false,
  behind = false,
  className = "ws-cloud-a",
}: {
  cx: number;
  cy: number;
  scale?: number;
  dark?: boolean;
  behind?: boolean;
  className?: string;
}) {
  return (
    <g transform={`translate(${cx} ${cy}) scale(${scale})`}>
      <g className={className} opacity={behind ? 0.75 : 1}>
        <g fill={dark ? "url(#sc-cloud-dark)" : "url(#sc-cloud-light)"}>
          <ellipse cx={0} cy={16} rx={46} ry={13} />
          <circle cx={-30} cy={8} r={17} />
          <circle cx={-6} cy={-10} r={23} />
          <circle cx={20} cy={-2} r={19} />
          <circle cx={36} cy={9} r={13} />
        </g>
        {/* soft shadow along the underside */}
        <ellipse
          cx={2}
          cy={24}
          rx={40}
          ry={9}
          fill={dark ? "#7E99BC" : "#8FB4D8"}
          opacity={behind ? 0.34 : 0.48}
        />
      </g>
    </g>
  );
}

/** A raindrop line — falls straight down from its start position.
 *  Solid stroke: an objectBoundingBox gradient on a zero-width
 *  bbox (a vertical line) is undefined in SVG and paints nothing. */
function Drop({
  x,
  y,
  len = 9,
  delay = 0,
  duration = 1.35,
}: {
  x: number;
  y: number;
  len?: number;
  delay?: number;
  duration?: number;
}) {
  return (
    <line
      className="ws-drop"
      style={{ animationDelay: `${delay}s`, animationDuration: `${duration}s` }}
      x1={x}
      y1={y}
      x2={x}
      y2={y + len}
      stroke="#4E9BDD"
      strokeWidth={4.2}
      strokeLinecap="round"
    />
  );
}

/** A snowflake — falls with a gentle sideways sway. */
function Flake({ x, y, delay = 0 }: { x: number; y: number; delay?: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <g
        className="ws-flake"
        style={{ animationDelay: `${delay}s` }}
        stroke="#8FBEE8"
        strokeWidth={2.4}
        strokeLinecap="round"
      >
        <path d="M0 -5.4 V5.4 M-4.7 -2.7 L4.7 2.7 M-4.7 2.7 L4.7 -2.7" />
      </g>
    </g>
  );
}

/** Drifting fog band — solid stroke (a gradient along a
 *  zero-height bbox would not paint — see Drop note). */
function FogBand({ y, half = 34, delay = 0 }: { y: number; half?: number; delay?: number }) {
  return (
    <line
      className="ws-fog"
      style={{ animationDelay: `${delay}s` }}
      x1={-half}
      y1={y}
      x2={half}
      y2={y}
      stroke="#A9C4DE"
      strokeWidth={8}
      strokeLinecap="round"
    />
  );
}

/** Lightning bolt — occasional subtle flash. */
function Bolt({ x, y, scale = 1 }: { x: number; y: number; scale?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <path
        className="ws-bolt"
        d="M7 0 L-5 24 H3 L-7 47 L15 18 H5 L12 0 Z"
        fill="url(#sc-bolt)"
        stroke="#FFD98A"
        strokeWidth={0.8}
        strokeLinejoin="round"
      />
    </g>
  );
}

/* ------------------------------------------------------------------ */
/* Definitions (one set of ids for scenes, separate for glyphs)        */
/* ------------------------------------------------------------------ */

function SceneDefs() {
  return (
    <defs>
      {/* Reference sun: coral-red gradient sphere (#F4442E → #E23E3E) */}
      <radialGradient id="sc-sun-core" cx="0.38" cy="0.34" r="0.9">
        <stop offset="0%" stopColor="#FFC3AC" />
        <stop offset="42%" stopColor="#F76E55" />
        <stop offset="100%" stopColor="#E23E3E" />
      </radialGradient>
      <radialGradient id="sc-sun-glow">
        <stop offset="0%" stopColor="#F76E55" stopOpacity={0.5} />
        <stop offset="60%" stopColor="#F0564A" stopOpacity={0.16} />
        <stop offset="100%" stopColor="#F0564A" stopOpacity={0} />
      </radialGradient>
      <radialGradient id="sc-moon-core">
        <stop offset="0%" stopColor="#FFF7DE" />
        <stop offset="100%" stopColor="#EFDFA4" />
      </radialGradient>
      <radialGradient id="sc-moon-glow">
        <stop offset="0%" stopColor="#F5E8BC" stopOpacity={0.4} />
        <stop offset="100%" stopColor="#F5E8BC" stopOpacity={0} />
      </radialGradient>
      <linearGradient id="sc-cloud-light" x1="0" y1="-34" x2="0" y2="29" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#FFFFFF" />
        <stop offset="62%" stopColor="#EFF5FB" />
        <stop offset="100%" stopColor="#C9DCEE" />
      </linearGradient>
      <linearGradient id="sc-cloud-dark" x1="0" y1="-34" x2="0" y2="29" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#F2F6FB" />
        <stop offset="100%" stopColor="#B7CBE2" />
      </linearGradient>
      <linearGradient id="sc-bolt" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#FFF4C8" />
        <stop offset="100%" stopColor="#FFC24D" />
      </linearGradient>
    </defs>
  );
}

/* ------------------------------------------------------------------ */
/* WeatherScene — hero illustration, viewBox 220 × 170                 */
/* ------------------------------------------------------------------ */

export function WeatherScene({ iconKey, label, className, style }: SvgProps & { iconKey: WeatherIconKey }) {
  return (
    <svg
      viewBox="0 0 220 170"
      className={className}
      style={style}
      role="img"
      aria-label={label}
      preserveAspectRatio="xMidYMid meet"
    >
      <SceneDefs />
      <SceneBody iconKey={iconKey} />
    </svg>
  );
}

function SceneBody({ iconKey }: { iconKey: WeatherIconKey }) {
  switch (iconKey) {
    case "clear-day":
      return (
        <g>
          <Sun cx={110} cy={78} r={34} />
        </g>
      );

    case "clear-night":
      return (
        <g>
          <Moon cx={108} cy={74} r={27} />
          <Star x={38} y={36} s={1.2} delay={0} />
          <Star x={176} y={30} s={0.9} delay={0.9} />
          <Star x={168} y={118} s={1.1} delay={1.7} />
          <Star x={46} y={124} s={0.8} delay={2.5} />
          <Star x={110} y={140} s={0.7} delay={0.5} />
          <Star x={78} y={20} s={0.6} delay={1.3} />
        </g>
      );

    case "partly-day":
      return (
        <g>
          {/* sun peeking from BEHIND the cloud (overlapping layers) */}
          <Sun cx={86} cy={52} r={25} />
          <Cloud cx={128} cy={94} scale={1} />
        </g>
      );

    case "partly-night":
      return (
        <g>
          <Moon cx={88} cy={50} r={22} />
          <Star x={32} y={102} s={0.8} delay={0.4} />
          <Star x={42} y={30} s={0.6} delay={1.6} />
          <Cloud cx={130} cy={96} scale={1} />
        </g>
      );

    case "cloudy":
      return (
        <g>
          <Cloud cx={86} cy={64} scale={1.02} />
          <Cloud cx={148} cy={86} scale={0.66} behind className="ws-cloud-b" />
        </g>
      );

    case "fog":
      return (
        <g>
          <Cloud cx={110} cy={52} scale={0.92} />
          <g transform="translate(110 0)">
            <FogBand y={106} half={50} delay={0} />
            <FogBand y={122} half={38} delay={1.6} />
            <FogBand y={138} half={44} delay={3.2} />
          </g>
        </g>
      );

    case "drizzle":
      return (
        <g>
          <Cloud cx={110} cy={62} />
          <g>
            <Drop x={84} y={100} len={7} delay={0} duration={1.8} />
            <Drop x={97} y={100} len={7} delay={0.45} duration={1.8} />
            <Drop x={110} y={100} len={7} delay={0.9} duration={1.8} />
            <Drop x={123} y={100} len={7} delay={1.35} duration={1.8} />
            <Drop x={136} y={100} len={7} delay={0.7} duration={1.8} />
          </g>
        </g>
      );

    case "rain":
      return (
        <g>
          <Cloud cx={110} cy={58} />
          <g>
            <Drop x={76} y={96} len={11} delay={0.1} />
            <Drop x={93} y={96} len={11} delay={0.75} />
            <Drop x={110} y={96} len={11} delay={0.35} />
            <Drop x={127} y={96} len={11} delay={1} />
            <Drop x={144} y={96} len={11} delay={0.55} />
            <Drop x={158} y={96} len={11} delay={0.2} />
          </g>
        </g>
      );

    case "showers":
      return (
        <g>
          <Sun cx={62} cy={42} r={18} />
          <Cloud cx={122} cy={64} dark />
          <g>
            <Drop x={80} y={102} len={14} delay={0} duration={1.15} />
            <Drop x={96} y={102} len={14} delay={0.4} duration={1.15} />
            <Drop x={112} y={102} len={14} delay={0.8} duration={1.15} />
            <Drop x={128} y={102} len={14} delay={0.2} duration={1.15} />
            <Drop x={144} y={102} len={14} delay={0.6} duration={1.15} />
            <Drop x={160} y={102} len={14} delay={1} duration={1.15} />
          </g>
        </g>
      );

    case "snow":
      return (
        <g>
          <Cloud cx={110} cy={58} />
          <Flake x={78} y={100} delay={0} />
          <Flake x={98} y={100} delay={1.1} />
          <Flake x={118} y={100} delay={2.2} />
          <Flake x={138} y={100} delay={0.6} />
          <Flake x={156} y={100} delay={1.7} />
        </g>
      );

    case "thunder":
      return (
        <g>
          <Cloud cx={110} cy={54} dark />
          <Bolt x={108} y={92} scale={0.95} />
          <Drop x={78} y={98} delay={0.5} />
          <Drop x={146} y={98} delay={0.9} />
          <Drop x={90} y={98} delay={1.1} />
        </g>
      );

    default:
      return <Cloud cx={110} cy={72} />;
  }
}

/* ------------------------------------------------------------------ */
/* WeatherGlyph — compact static glyph, viewBox 48 × 48                */
/* ------------------------------------------------------------------ */

function GlyphDefs() {
  return (
    <defs>
      <linearGradient id="gl-cloud" x1="0" y1="12" x2="0" y2="36" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#FFFFFF" />
        <stop offset="100%" stopColor="#C9DAEC" />
      </linearGradient>
      <linearGradient id="gl-cloud-dark" x1="0" y1="12" x2="0" y2="36" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#E8EFF7" />
        <stop offset="100%" stopColor="#B4C7DD" />
      </linearGradient>
      <radialGradient id="gl-sun" cx="0.38" cy="0.34" r="0.9">
        <stop offset="0%" stopColor="#FFC9B5" />
        <stop offset="45%" stopColor="#F76E55" />
        <stop offset="100%" stopColor="#E23E3E" />
      </radialGradient>
    </defs>
  );
}

const GLYPH_CLOUD_PATH =
  "M14 34a8 8 0 0 1 .7-15.9A11 11 0 0 1 35.5 20.5 7.5 7.5 0 0 1 34.6 34H14z";

function GlyphCloud({ dark = false }: { dark?: boolean }) {
  return (
    <path
      d={GLYPH_CLOUD_PATH}
      fill={dark ? "url(#gl-cloud-dark)" : "url(#gl-cloud)"}
    />
  );
}

function GlyphSun({ cx = 24, cy = 24, r = 10 }: { cx?: number; cy?: number; r?: number }) {
  return (
    <g transform={`translate(${cx} ${cy})`}>
      <g stroke="#F0705C" strokeWidth={2} strokeLinecap="round">
        {Array.from({ length: 8 }).map((_, i) => (
          <line key={i} x1={0} y1={-r - 2.5} x2={0} y2={-r - 6} transform={`rotate(${i * 45})`} />
        ))}
      </g>
      <circle r={r} fill="url(#gl-sun)" />
    </g>
  );
}

function GlyphMoon({ cx = 24, cy = 24, r = 11 }: { cx?: number; cy?: number; r?: number }) {
  return (
    <g transform={`translate(${cx} ${cy})`}>
      <mask id="gl-moonmask">
        <rect x={-r * 2} y={-r * 2} width={r * 4} height={r * 4} fill="white" />
        <circle cx={r * 0.62} cy={-r * 0.42} r={r * 0.92} fill="black" />
      </mask>
      <circle r={r} fill="#EDDCA3" mask="url(#gl-moonmask)" />
    </g>
  );
}

function GlyphDrops({ xs, y, len = 5 }: { xs: number[]; y: number; len?: number }) {
  return (
    <g stroke="#4C8FD6" strokeWidth={2.4} strokeLinecap="round">
      {xs.map((x) => (
        <line key={x} x1={x} y1={y} x2={x - 1.5} y2={y + len} />
      ))}
    </g>
  );
}

function GlyphBody({ iconKey }: { iconKey: WeatherIconKey }) {
  switch (iconKey) {
    case "clear-day":
      return <GlyphSun />;
    case "clear-night":
      return (
        <g>
          <GlyphMoon />
          <path
            d="M36 12 Q36.8 14.4 39.2 15.2 Q36.8 16 36 18.4 Q35.2 16 32.8 15.2 Q35.2 14.4 36 12 Z"
            fill="#EDDCA3"
          />
        </g>
      );
    case "partly-day":
      return (
        <g>
          <GlyphSun cx={31} cy={16} r={7.5} />
          <GlyphCloud />
        </g>
      );
    case "partly-night":
      return (
        <g>
          <GlyphMoon cx={31} cy={15} r={8} />
          <GlyphCloud />
        </g>
      );
    case "cloudy":
      return (
        <g>
          <path
            d="M20 22a6 6 0 0 1 .5-11.9A8 8 0 0 1 36 14.5 5.5 5.5 0 0 1 35.4 22H20z"
            fill="url(#gl-cloud-dark)"
            opacity={0.8}
          />
          <g transform="translate(-2 6)">
            <GlyphCloud />
          </g>
        </g>
      );
    case "fog":
      return (
        <g>
          <g transform="translate(0 -6)">
            <GlyphCloud />
          </g>
          <g stroke="#AECADF" strokeWidth={2.2} strokeLinecap="round">
            <line x1={14} y1={35} x2={34} y2={35} />
            <line x1={17} y1={41} x2={31} y2={41} />
          </g>
        </g>
      );
    case "drizzle":
      return (
        <g>
          <g transform="translate(0 -7)">
            <GlyphCloud />
          </g>
          <GlyphDrops xs={[18, 25, 32]} y={32} len={4} />
        </g>
      );
    case "rain":
      return (
        <g>
          <g transform="translate(0 -7)">
            <GlyphCloud />
          </g>
          <GlyphDrops xs={[17, 24, 31]} y={32} len={6} />
        </g>
      );
    case "showers":
      return (
        <g>
          <GlyphSun cx={34} cy={12} r={6} />
          <g transform="translate(-2 -3)">
            <GlyphCloud dark />
          </g>
          <GlyphDrops xs={[16, 23, 30]} y={34} len={7} />
        </g>
      );
    case "snow":
      return (
        <g>
          <g transform="translate(0 -7)">
            <GlyphCloud />
          </g>
          <g stroke="#9CC3E5" strokeWidth={1.6} strokeLinecap="round">
            <g transform="translate(18 34)">
              <path d="M0 -3 V3 M-2.6 -1.5 L2.6 1.5 M-2.6 1.5 L2.6 -1.5" />
            </g>
            <g transform="translate(25 37)">
              <path d="M0 -3 V3 M-2.6 -1.5 L2.6 1.5 M-2.6 1.5 L2.6 -1.5" />
            </g>
            <g transform="translate(32 34)">
              <path d="M0 -3 V3 M-2.6 -1.5 L2.6 1.5 M-2.6 1.5 L2.6 -1.5" />
            </g>
          </g>
        </g>
      );
    case "thunder":
      return (
        <g>
          <g transform="translate(0 -8)">
            <GlyphCloud dark />
          </g>
          <path
            d="M25 28 L19.5 38 H23.5 L20 46 L29 34 H24.5 L27.5 28 Z"
            fill="#FFC24D"
            stroke="#FFDD8A"
            strokeWidth={0.7}
            strokeLinejoin="round"
          />
        </g>
      );
    default:
      return <GlyphCloud />;
  }
}

export function WeatherGlyph({
  iconKey,
  className,
  label,
}: SvgProps & { iconKey: WeatherIconKey }) {
  return (
    <svg
      viewBox="0 0 48 48"
      className={className}
      aria-hidden={label ? undefined : true}
      role={label ? "img" : undefined}
      aria-label={label}
      focusable={false}
    >
      <GlyphDefs />
      <GlyphBody iconKey={iconKey} />
    </svg>
  );
}

/** Backwards-compatible alias used by a few pages. */
export const WeatherIcon = WeatherGlyph;
