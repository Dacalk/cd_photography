interface CircularChevronProps {
  variant?: 'gold' | 'dark'
  className?: string
}

export default function CircularChevron({
  variant = 'dark',
  className = '',
}: CircularChevronProps) {
  const colorClass =
    variant === 'gold'
      ? 'bg-neutral-900 text-white'
      : 'bg-white/10 group-hover:bg-neutral-950 text-white'

  return (
    <span
      aria-hidden="true"
      className={`w-7 h-7 rounded-full inline-flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:translate-x-0.5 ${colorClass} ${className}`}
    >
      <svg
        viewBox="0 0 24 24"
        className="w-3.5 h-3.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="3.2"
        strokeLinecap="square"
        strokeLinejoin="miter"
      >
        <polyline points="9 6 15 12 9 18" />
      </svg>
    </span>
  )
}
