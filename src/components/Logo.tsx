/** The mark: an N made of three cards. Two stand, and the foil one is being dealt between them. Same drawing as public/favicon.svg. */
export function Logo({ size = 28 }: { size?: number }) {
  return (
    <svg className="logo" width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <defs>
        <linearGradient id="logo-foil" x1="14" y1="6" x2="50" y2="58" gradientUnits="userSpaceOnUse">
          <stop stopColor="var(--ti-1)" /><stop offset=".38" stopColor="var(--ti-2)" /><stop offset=".7" stopColor="var(--ti-3)" /><stop offset="1" stopColor="var(--ti-4)" />
        </linearGradient>
      </defs>
      <rect x="7" y="8" width="16" height="48" rx="4.5" fill="var(--ink-headline)" />
      <rect x="41" y="8" width="16" height="48" rx="4.5" fill="var(--ink-headline)" />
      <rect className="logo__dealt" x="23.5" y="3" width="17" height="58" rx="4.5" transform="rotate(-31 32 32)" fill="url(#logo-foil)" stroke="var(--bg-void)" strokeWidth="4" />
    </svg>
  )
}
