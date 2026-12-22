export function BrandLogo({ className = "h-9 w-9" }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="ck-hdr-bg" x1="6" y1="4" x2="58" y2="60" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#4F46E5" />
          <stop offset="55%" stopColor="#7C3AED" />
          <stop offset="100%" stopColor="#06B6D4" />
        </linearGradient>
        <linearGradient id="ck-hdr-ring" x1="16" y1="14" x2="48" y2="50" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.95" />
          <stop offset="100%" stopColor="#E0F2FE" stopOpacity="0.85" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill="url(#ck-hdr-bg)" />
      <rect x="4" y="4" width="56" height="56" rx="13" stroke="#FFFFFF" strokeOpacity="0.2" strokeWidth="1.5" />
      <path
        d="M20 22L32 15L44 22V38L32 49L20 38V22Z"
        stroke="url(#ck-hdr-ring)"
        strokeWidth="2.6"
        strokeLinejoin="round"
      />
      <path d="M32 15V31M32 31L21 37.5M32 31L43 37.5" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" />
      <circle cx="32" cy="15" r="3.4" fill="#38BDF8" stroke="#FFFFFF" strokeWidth="1.6" />
      <circle cx="20.5" cy="38" r="3" fill="#FFFFFF" />
      <circle cx="43.5" cy="38" r="3" fill="#FFFFFF" />
      <circle cx="32" cy="31" r="4.2" fill="#FFFFFF" />
      <circle cx="32" cy="31" r="1.8" fill="#4F46E5" />
    </svg>
  );
}
