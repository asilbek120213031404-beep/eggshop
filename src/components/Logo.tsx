import { BRAND_NAME } from '../lib/brand'

// Shu belgi public/favicon.svg da ham bor
export function Logo() {
  return (
    <span className="flex items-center gap-2.5 text-lg font-semibold">
      <svg viewBox="0 0 32 32" className="size-8 shrink-0" aria-hidden>
        <rect width="32" height="32" rx="9" className="fill-brand" />
        <path d="M16 6c4 0 7.5 6.2 7.5 11.2a7.5 7.5 0 0 1-15 0C8.5 12.2 12 6 16 6Z" className="fill-on-brand" />
      </svg>
      <span>
        {BRAND_NAME}
        <span className="text-brand">.</span>
      </span>
    </span>
  )
}
