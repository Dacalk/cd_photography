'use client'

import { useState } from 'react'

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg' | 'xl'
  variant?: 'dark' | 'light'
  className?: string
}

export default function BrandLogo({
  size = 'md',
  variant = 'dark',
  className = '',
}: BrandLogoProps) {
  const [hasError, setHasError] = useState(false)

  const heightClass =
    size === 'sm'
      ? 'h-8'
      : size === 'lg'
      ? 'h-12'
      : size === 'xl'
      ? 'h-20 sm:h-24'
      : 'h-11 sm:h-12'

  if (hasError) {
    return (
      <span
        className={`inline-flex ${heightClass} items-center px-1 text-sm font-semibold tracking-wider ${
          variant === 'light' ? 'text-amber-700' : 'text-amber-400'
        } ${className}`}
      >
        CD
      </span>
    )
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src="/logo.png"
      alt="Charitha Dissanayaka Photography"
      onError={() => setHasError(true)}
      className={`${heightClass} w-auto shrink-0 object-contain invert dark:invert-0 transition-[filter] duration-200 ${className}`}
    />
  )
}
