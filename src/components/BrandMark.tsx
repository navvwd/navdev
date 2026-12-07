import { cn } from '../lib/cn'

/** NAVDEV monogram — overlapping D and N, after the brand logo (public/logo.png). Uses currentColor so it follows the theme. */
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={cn('shrink-0', className)} aria-hidden>
      <path
        fillRule="evenodd"
        opacity="0.42"
        fill="currentColor"
        d="M8 6h22c15 0 26 11 26 26S45 58 30 58H8V6Zm9 8v36h13c10 0 17-7.5 17-18s-7-18-17-18H17Z"
      />
      <path opacity="0.85" fill="currentColor" d="M18 13h7.5L46 39V13h7.5v45H47L25.5 31.5V58H18V13Z" />
    </svg>
  )
}
