interface PageLoaderProps {
  label?: string
}

export default function PageLoader({ label }: PageLoaderProps) {
  return (
    <div
      role="status"
      aria-label={label || 'Loading'}
      className="min-h-screen bg-stone-50 dark:bg-neutral-950 text-stone-900 dark:text-neutral-100 flex flex-col items-center justify-center gap-5 px-4"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/logo.png"
        alt="Charitha Dissanayaka Photography"
        className="h-11 sm:h-12 w-auto object-contain opacity-90 invert dark:invert-0 transition-[filter] duration-200"
      />
      <div className="studio-loader" />
      {label && (
        <p className="text-xs font-medium tracking-wider uppercase text-stone-500 dark:text-neutral-400">
          {label}
        </p>
      )}
    </div>
  )
}
