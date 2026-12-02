/** SpendTap-Logo: Fingertipp-Welle auf Münze – eigenes Motiv. */
export function Logo({ size = 64 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 512 512" aria-label="SpendTap Logo" role="img">
      <defs>
        <linearGradient id="st-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#3ddc97" />
          <stop offset="1" stopColor="#0f9f6e" />
        </linearGradient>
      </defs>
      <rect width="512" height="512" rx="114" fill="url(#st-bg)" />
      <circle cx="256" cy="256" r="150" fill="none" stroke="#06210f" strokeOpacity=".18" strokeWidth="22" />
      <circle cx="256" cy="256" r="98" fill="none" stroke="#06210f" strokeOpacity=".32" strokeWidth="22" />
      <circle cx="256" cy="256" r="64" fill="#06210f" />
      <path d="M283 236c0-14-12-22-27-22s-27 8-27 21c0 30 56 20 56 49 0 14-13 23-29 23s-29-9-29-23" fill="none" stroke="#3ddc97" strokeWidth="12" strokeLinecap="round" />
    </svg>
  )
}
