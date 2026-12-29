/** The owner-selected PerfectEdu mark: open book, graduation cap, rising sun and upward arrow.
 *  A school's own logo is separate (SchoolMark). */
export default function BrandMark({ size = 44, boxed = true }) {
  return (
    <svg className="pe-logo" width={size} height={size} viewBox="0 0 64 64" role="img" aria-label="PerfectEdu logo">
      {boxed && <rect width="64" height="64" rx="14" fill="#ffffff" />}
      <defs>
        <linearGradient id="pe-arrow" x1="0" y1="1" x2="1" y2="0">
          <stop offset="0" stopColor="#0a7d8c" />
          <stop offset="1" stopColor="#f5821f" />
        </linearGradient>
      </defs>
      <path d="M20 24a12 12 0 0 1 24 0z" fill="#f5821f" />
      <g stroke="#f5821f" strokeWidth="3" strokeLinecap="round">
        <path d="M32 6v5" />
        <path d="M18 10l3 4" />
        <path d="M46 10l-3 4" />
        <path d="M12 20l5 2" />
        <path d="M52 20l-5 2" />
      </g>
      <path d="M32 20 54 29 32 38 10 29z" fill="#0b2f5e" />
      <path d="M20 33v8c0 3 5.4 6 12 6s12-3 12-6v-8l-12 5z" fill="#0b2f5e" />
      <path d="M44 31v9" stroke="#f5821f" strokeWidth="2.6" strokeLinecap="round" />
      <circle cx="44" cy="42" r="2.4" fill="#f5821f" />
      <path d="M32 50c-6-4-14-5-22-3v10c8-2 16-1 22 3 6-4 14-5 22-3V47c-8-2-16-1-22 3z" fill="#0a7d8c" />
      <path d="M32 50c-6-4-14-5-22-3v10c8-2 16-1 22 3z" fill="#0b2f5e" />
      <path d="M32 50v10" stroke="#ffffff" strokeWidth="2" />
      <path d="M8 58C24 54 44 40 54 16" fill="none" stroke="url(#pe-arrow)" strokeWidth="4" strokeLinecap="round" />
      <path d="M46 14h10v10l-6-4-4 4z" fill="#f5821f" transform="rotate(18 51 19)" />
    </svg>
  );
}
