/** Pictures for empty screens. They use the theme's colours, so they follow light and dark mode. */
function Illustration({ children }: { children: React.ReactNode }) {
  return (
    <svg viewBox="0 0 240 160" fill="none" aria-hidden="true" strokeLinecap="round" className="h-32 w-48 text-primary">
      {children}
    </svg>
  )
}

const TICKET = "M8 0H132A8 8 0 0 1 140 8V27A9 9 0 0 0 140 45V64A8 8 0 0 1 132 72H8A8 8 0 0 1 0 64V45A9 9 0 0 0 0 27V8A8 8 0 0 1 8 0Z"
const SHOULDERS = "M-32 34V26A30 30 0 0 1 32 26V34A6 6 0 0 1 26 40H-26A6 6 0 0 1 -32 34Z"

export function NoProjectsIllustration() {
  return (
    <Illustration>
      <g fill="currentColor">
        <rect x="24" y="20" width="56" height="68" rx="8" />
        <rect x="24" y="96" width="56" height="44" rx="8" opacity=".18" />
        <rect x="92" y="20" width="56" height="40" rx="8" opacity=".38" />
      </g>
      <path d="M36 36h28M36 48h18" className="stroke-primary-foreground" strokeWidth="4" />
      <g stroke="currentColor" strokeWidth="2" strokeDasharray="6 5" opacity=".7">
        <rect x="92" y="68" width="56" height="72" rx="8" />
        <rect x="160" y="20" width="56" height="120" rx="8" />
      </g>
      <path d="M188 70v20M178 80h20" stroke="currentColor" strokeWidth="4" />
    </Illustration>
  )
}

export function NoTicketsIllustration() {
  return (
    <Illustration>
      <path d={TICKET} fill="currentColor" opacity=".38" transform="rotate(-9 120 68) translate(50 32)" />
      <g transform="rotate(4 120 90) translate(50 54)">
        <path d={TICKET} fill="currentColor" />
        <path d="M26 26h50M26 42h30" className="stroke-primary-foreground" strokeWidth="4" />
        <circle cx="112" cy="36" r="9" className="stroke-primary-foreground" strokeWidth="4" />
      </g>
    </Illustration>
  )
}

export function NoTeamIllustration() {
  return (
    <Illustration>
      {/* Leaves a gap around the person in front, whatever colour is behind the picture */}
      <mask id="no-team-gap" maskUnits="userSpaceOnUse" x="0" y="0" width="240" height="160">
        <rect width="240" height="160" fill="white" />
        <path d={SHOULDERS} fill="black" stroke="black" strokeWidth="10" transform="translate(120 88) scale(1.15)" />
      </mask>
      <g fill="currentColor">
        <g opacity=".38" mask="url(#no-team-gap)">
          {[66, 174].map((x) => (
            <g key={x} transform={`translate(${x} 92) scale(.9)`}>
              <circle cy="-26" r="18" />
              <path d={SHOULDERS} />
            </g>
          ))}
        </g>
        <g transform="translate(120 88) scale(1.15)">
          <circle cy="-26" r="15" />
          <path d={SHOULDERS} />
        </g>
      </g>
    </Illustration>
  )
}

export function NoResultsIllustration() {
  return (
    <Illustration>
      <g fill="currentColor">
        <rect x="28" y="28" width="130" height="28" rx="8" opacity=".18" />
        <rect x="28" y="66" width="130" height="28" rx="8" opacity=".38" />
        <rect x="28" y="104" width="130" height="28" rx="8" opacity=".18" />
      </g>
      <path d="M42 42h46M42 80h60M42 118h36" stroke="currentColor" strokeWidth="4" opacity=".7" />
      <path d="M178 108l26 26" stroke="currentColor" strokeWidth="12" />
      <circle cx="154" cy="84" r="32" className="fill-popover" stroke="currentColor" strokeWidth="8" />
    </Illustration>
  )
}
