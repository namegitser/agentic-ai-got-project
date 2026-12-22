// Original line-drawn emblems for the court. Drawn for this project;
// no house sigils or show artwork.

type Props = { className?: string; title?: string };

function Svg({ className, title, children }: Props & { children: React.ReactNode }) {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
    >
      {title && <title>{title}</title>}
      {children}
    </svg>
  );
}

// The Tribunal: a balance hanging from a sword-like beam.
export function ScalesEmblem(p: Props) {
  return (
    <Svg {...p}>
      <path d="M24 6v34M17 42h14M24 6l-2 3h4z" />
      <path d="M9 13h30" />
      <path d="M12 13l-5 11h10zM36 13l-5 11h10z" />
      <path d="M7 24a5 3 0 0 0 10 0M31 24a5 3 0 0 0 10 0" />
    </Svg>
  );
}

// Defence: an upright sword.
export function SwordEmblem(p: Props) {
  return (
    <Svg {...p}>
      <path d="M24 4l3 5v22h-6V9z" />
      <path d="M15 31h18M24 34v7M21 44h6" />
      <circle cx="24" cy="42" r="0.5" />
    </Svg>
  );
}

// Prosecution: a broken crown.
export function CrownEmblem(p: Props) {
  return (
    <Svg {...p}>
      <path d="M8 34l-2-18 9 8 5-12 4 7" />
      <path d="M27 17l1-5 5 12 9-8-2 18z" />
      <path d="M8 34h32M9 39h30" />
    </Svg>
  );
}

// A throne built from a fan of blades, lit from behind by fire. An
// original drawing for this project, not a copy of any film prop.
const BLADE_COUNT = 23;
const BLADES = Array.from({ length: BLADE_COUNT }, (_, i) => {
  const t = i / (BLADE_COUNT - 1); // 0 … 1, left to right
  const angle = (-62 + t * 124) * (Math.PI / 180); // fan from -62° to +62°
  // Longer blades in the middle, with a little fixed unevenness.
  const length = 92 + 62 * Math.cos((t - 0.5) * Math.PI) + ((i * 37) % 11) - 5;
  return { angle, length, back: i % 2 === 0 };
});

function bladePath(angle: number, length: number, width: number) {
  const ox = 120;
  const oy = 196;
  const dx = Math.sin(angle);
  const dy = -Math.cos(angle);
  const px = -dy;
  const py = dx;
  const at = (r: number, side: number) =>
    `${(ox + dx * r + px * width * side).toFixed(1)},${(oy + dy * r + py * width * side).toFixed(1)}`;
  const tip = `${(ox + dx * length).toFixed(1)},${(oy + dy * length).toFixed(1)}`;
  const guard = [at(44, 2.6), at(44, -2.6)];
  return {
    blade: `M${at(46, 1)} L${at(length - 9, 1)} L${tip} L${at(length - 9, -1)} L${at(46, -1)} Z`,
    guard: `M${guard[0]} L${guard[1]}`,
    grip: `M${at(32, 0)} L${at(44, 0)}`,
  };
}

export function ThroneOfBlades({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 240 300" className={className} role="img" aria-label="A throne made of swords">
      <defs>
        <radialGradient id="throne-fire" cx="50%" cy="58%" r="55%">
          <stop offset="0%" stopColor="#e0702e" stopOpacity="0.55" />
          <stop offset="45%" stopColor="#8e2a22" stopOpacity="0.25" />
          <stop offset="100%" stopColor="#0f0d0b" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="throne-steel" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#c9d6dd" />
          <stop offset="55%" stopColor="#6f8796" />
          <stop offset="100%" stopColor="#2b333a" />
        </linearGradient>
        <linearGradient id="throne-iron" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#3a3228" />
          <stop offset="100%" stopColor="#120f0c" />
        </linearGradient>
        <linearGradient id="throne-stone" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#2a241d" />
          <stop offset="100%" stopColor="#0f0d0b" />
        </linearGradient>
      </defs>

      <ellipse cx="120" cy="170" rx="125" ry="135" fill="url(#throne-fire)" />

      {/* The fan of blades: back row first, then the front row. */}
      {[true, false].map((backRow) =>
        BLADES.filter((b) => b.back === backRow).map((b, i) => {
          const p = bladePath(b.angle, backRow ? b.length + 6 : b.length - 4, backRow ? 2.4 : 2.8);
          return (
            <g key={`${backRow}-${i}`} opacity={backRow ? 0.6 : 1}>
              <path d={p.blade} fill="url(#throne-steel)" stroke="#1a1e22" strokeWidth="0.6" />
              <path d={p.grip} stroke="#4a3a26" strokeWidth="2.2" strokeLinecap="round" />
              <path d={p.guard} stroke="#b48a4a" strokeWidth="1.6" strokeLinecap="round" />
            </g>
          );
        }),
      )}

      {/* Back plate, arms and seat. */}
      <path d="M92 128 L148 128 L156 206 L84 206 Z" fill="url(#throne-iron)" stroke="#5a4a36" strokeWidth="1" />
      <path d="M104 140 L136 140 L140 196 L100 196 Z" fill="none" stroke="#b48a4a" strokeOpacity="0.35" strokeWidth="0.8" />
      <path d="M64 182 h40 v14 h-44 z M136 182 h40 l4 14 h-44 z" fill="url(#throne-iron)" stroke="#5a4a36" strokeWidth="1" />
      <path d="M58 180 l-8 -10 M182 180 l8 -10" stroke="url(#throne-steel)" strokeWidth="3" strokeLinecap="round" />
      <path d="M78 204 h84 l6 18 h-96 z" fill="url(#throne-iron)" stroke="#6a5840" strokeWidth="1" />
      <path d="M72 222 h96 M84 222 v18 M156 222 v18" stroke="#5a4a36" strokeWidth="2" />

      {/* Steps. */}
      <path d="M60 240 h120 v12 H60 z" fill="url(#throne-stone)" stroke="#3a3125" />
      <path d="M44 252 h152 v13 H44 z" fill="url(#throne-stone)" stroke="#3a3125" />
      <path d="M26 265 h188 v14 H26 z" fill="url(#throne-stone)" stroke="#3a3125" />
      <path d="M26 279 h188" stroke="#b48a4a" strokeOpacity="0.4" />
    </svg>
  );
}

// Sparks rising from a fire. Pure CSS; still when the user asks for
// reduced motion. Positions are fixed so server and browser agree.
const EMBERS = Array.from({ length: 18 }, (_, i) => ({
  left: (i * 53) % 100,
  delay: ((i * 7) % 18) * 0.45,
  duration: 6 + ((i * 5) % 6),
  size: 2 + (i % 3),
}));

export function Embers({ className = "" }: { className?: string }) {
  return (
    <div aria-hidden className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}>
      {EMBERS.map((e, i) => (
        <span
          key={i}
          className="ember"
          style={{
            left: `${e.left}%`,
            width: e.size,
            height: e.size,
            animationDelay: `${e.delay}s`,
            animationDuration: `${e.duration}s`,
          }}
        />
      ))}
    </div>
  );
}

// A judge's wax seal, stamped with a letter.
export function Seal({ letter, tone }: { letter: string; tone: "blood" | "steel" | "ash" }) {
  const fill = tone === "blood" ? "var(--blood)" : tone === "steel" ? "#3d4d57" : "var(--iron-3)";
  const ring = tone === "blood" ? "var(--blood-bright)" : tone === "steel" ? "var(--steel)" : "var(--rule)";
  return (
    <svg viewBox="0 0 48 48" className="h-12 w-12 shrink-0" aria-hidden>
      <path
        d="M24 3c3 0 4 2 7 2.5s5-.5 7 1.5.5 4.5 2 7 3.5 3.5 3.5 6.5-2 4-2.5 7 1 5-1 7-4.5 1-7 2.5-3.5 3.5-6.5 3.5-4-2-7-2.5-5 .5-7-1.5-.5-4.5-2-7S3.5 27 3.5 24s2-4 2.5-7-1-5 1-7 4.5-1 7-2.5S21 3 24 3z"
        fill={fill}
        stroke={ring}
        strokeWidth={1}
      />
      <circle cx="24" cy="24" r="13" fill="none" stroke={ring} strokeWidth={0.75} opacity={0.7} />
      <text
        x="24"
        y="29.5"
        textAnchor="middle"
        fontFamily="var(--font-cinzel), serif"
        fontSize="16"
        fill="var(--parchment)"
      >
        {letter}
      </text>
    </svg>
  );
}
